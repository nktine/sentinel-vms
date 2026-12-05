"""Stockage SQLite de SENTINEL : caméras, incidents, médias, réglages et journal technique."""
import copy
import hashlib
import hmac
import json
import logging
import os
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

DATA = Path(os.getenv("SENTINEL_DATA", "/data"))
LIVE = DATA / "live"
RECORDINGS = DATA / "recordings"
EVENT_MEDIA = DATA / "events"
VAULT = DATA / "vault"           # coffre-fort : jamais purgé automatiquement
DB = DATA / "sentinel.db"
# Dossier partagé avec Home Assistant (map: media) : pièces jointes de l'analyse IA et images des notifications.
HA_MEDIA = Path(os.getenv("SENTINEL_HA_MEDIA", "/media")) / "sentinel"

log = logging.getLogger("sentinel.store")

MAIN_PATH = "/cam/realmonitor?channel=1&subtype=0&unicast=true&proto=Onvif"
SUB_PATH = "/cam/realmonitor?channel=1&subtype=1&unicast=true&proto=Onvif"
# Reolink : flux principal et secondaire en H.264 (RTSP à activer dans l'appli Reolink si besoin)
REOLINK_MAIN_PATH = "/h264Preview_01_main"
REOLINK_SUB_PATH = "/h264Preview_01_sub"


def is_reolink(c):
    """Caméra Reolink : reconnue à ses chemins RTSP ou à son association Home Assistant."""
    path = f"{c.get('rtsp_path') or ''} {c.get('sub_path') or ''}".lower()
    return "preview_" in path or (c.get("ha_map") or {}).get("brand") == "reolink"

DEFAULT_CAMERAS = []  # aucune caméra imposée : chacun ajoute les siennes (Réglages → Caméras)
LEGACY_CAMERA_IDS = {"rex3d", "cruiser2"}  # identifiants des toutes premières versions (migration)

# Correspondance caméra → entités Home Assistant (intégration Imou). Toutes les clés sont facultatives.
DEFAULT_HA = {
    "prefix": "",          # préfixe des entités de la caméra dans Home Assistant, ex. « camera_entree »
    "brand": "",           # imou | reolink
    "motion": "",          # binary_sensor de mouvement / détection humaine
    "privacy": "",         # switch du mode vie privée (on = image masquée)
    "ptz": {"up": "", "down": "", "left": "", "right": ""},
    "presets": "",         # select des positions enregistrées
    "night_vision": "",    # select de la vision nocturne
    "storage": "",         # sensor du remplissage de la carte SD (%)
    "status": "",          # sensor d'état de la caméra
    "reboot": "",          # button de redémarrage
    "time_sync": "",       # button de synchronisation de l'heure
    "siren": "",           # siren manuelle de la caméra
    "ptz_stop": "",        # button d'arrêt PTZ (Reolink : les flèches tournent jusqu'à l'arrêt)
    "guard": "",           # button « aller au point de garde » (Reolink)
    "switches": [],        # switches supplémentaires (détections, sirène, projecteur, WDR…)
}

DEFAULT_SETTINGS = {
    "retention_days": 7,           # archives continues
    "incident_retention_days": 30, # détections, clips et analyses
    "incident_gap_seconds": 90,    # deux mouvements plus proches sont regroupés
    "clip_seconds": 20,
    "clip_quality": "hd",          # hd (pleine définition) | sd (léger)
    "sd_alert_percent": 85,
    "analysis": {
        "mode": "absence_or_night",  # always | absence_or_night | off
        "engines": [],               # choisis dans Réglages → Détection et IA (ou par « Tout configurer »)
        "images": 3,
    },
    "presence": {"people": [], "guest_entity": "", "alarm_entity": ""},
    "notify": {"services": [], "mode": "absence_night_alert"},  # always | absence_night_alert | off
    "tv": {"media_player": "", "remote": "", "command": "", "source_match": ""},
    "shortcuts": [],
    # go2rtc de Home Assistant : direct instantané (WebRTC) et une seule connexion à chaque caméra
    "go2rtc": {"rtsp_base": "rtsp://homeassistant:8554/", "restream": True},
    # Enregistreur Imou (NVR) pour la relecture de ses enregistrements
    "nvr": {"ip": "", "port": 554, "username": "admin", "password": ""},
    "privacy": {
        "auto": False,
        "cameras": [],
        "night_watch": True,
        "phones": [],
        "tv_off_minutes": 15,
        "when": "all",          # all : masquer quand tout le monde est là ; any : dès qu'une personne est là
        "night_entity": "",     # interrupteur « mode nuit caméra » : force la surveillance de nuit
    },
    # automatismes gérés par SENTINEL (à la place des automatisations Home Assistant équivalentes)
    "automations": {"detection": True, "night_reset": False},
    # mode vigilance : à la maison, caméras actives, analyse et notification à chaque détection
    "vigilance": False,
    "theme": "dark",                # dark | light | auto
    # stockage : dossier des enregistrements et copie distante (S3, SFTP)
    "storage": {
        # auto : disque USB branché sur Home Assistant en priorité, puis la carte SD du Pi, sinon le secours (« fallback »)
        # folder : le dossier « path » ; local : le disque de Home Assistant (avec rotation)
        "target": "",               # "" = auto (ou folder si un dossier a déjà été choisi)
        "fallback": "camera_sd",    # ni disque USB ni carte SD du Pi : camera_sd (pause, rien sur le SSD) | local
        "min_free_percent": 10,     # rotation : on efface les plus anciens enregistrements sous ce seuil d'espace libre
        "sd_overwrite": True,       # cartes SD Reolink : écraser les plus anciens enregistrements quand la carte est pleine
        "path": "",                 # dossier sous /media (partage réseau monté par Home Assistant), mode folder
        "motion_pre": 10,           # enregistrement sur mouvement : secondes gardées avant
        "motion_post": 30,          #   et après chaque détection
        "remote": {"type": "none", "url": "", "username": "", "password": "", "region": "us-east-1",
                   "what": "events", "retention_days": 30},
    },
}


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


@contextmanager
def db():
    con = sqlite3.connect(DB, timeout=15)
    con.row_factory = sqlite3.Row
    try:
        yield con
        con.commit()
    except Exception:
        con.rollback()
        raise
    finally:
        con.close()


def _columns(con, table):
    return {r["name"] for r in con.execute(f"PRAGMA table_info({table})")}


def init():
    for folder in (DATA, LIVE, RECORDINGS, EVENT_MEDIA, VAULT):
        folder.mkdir(parents=True, exist_ok=True)
    try:
        os.chmod(DATA, 0o700)
    except OSError:
        pass
    with db() as con:
        con.execute("""CREATE TABLE IF NOT EXISTS cameras(
            id TEXT PRIMARY KEY, name TEXT NOT NULL, location TEXT DEFAULT '',
            ip TEXT DEFAULT '', port INTEGER DEFAULT 554, username TEXT DEFAULT '',
            password TEXT DEFAULT '', rtsp_path TEXT DEFAULT '/cam/realmonitor?channel=1&subtype=0&unicast=true&proto=Onvif',
            enabled INTEGER DEFAULT 0, auto_record INTEGER DEFAULT 0, created_at TEXT, updated_at TEXT)""")
        cols = _columns(con, "cameras")
        for name, ddl in (
            ("sub_path", f"TEXT DEFAULT '{SUB_PATH}'"),
            ("codec", "TEXT DEFAULT ''"),
            ("sub_codec", "TEXT DEFAULT ''"),
            ("ha", "TEXT DEFAULT '{}'"),
            ("color", "TEXT DEFAULT ''"),
            ("decor", "TEXT DEFAULT ''"),
            ("preload_sd", "INTEGER DEFAULT 0"),
            ("privacy_local", "INTEGER DEFAULT 0"),
            ("sort", "INTEGER DEFAULT 0"),
            ("go2rtc_hd", "TEXT DEFAULT ''"),
            ("go2rtc_sd", "TEXT DEFAULT ''"),
            ("nvr_channel", "INTEGER DEFAULT 0"),
            ("record_mode", "TEXT DEFAULT ''"),      # continuous | motion | off ('' = d'après auto_record)
            ("detect", "TEXT DEFAULT '{}'"),         # détection SENTINEL : zones, masques, lignes, sensibilité
        ):
            if name not in cols:
                con.execute(f"ALTER TABLE cameras ADD COLUMN {name} {ddl}")
        con.execute("""CREATE TABLE IF NOT EXISTS events(
            id INTEGER PRIMARY KEY AUTOINCREMENT, camera_id TEXT, kind TEXT NOT NULL,
            message TEXT NOT NULL, created_at TEXT NOT NULL)""")
        con.execute("CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL)")
        con.execute("""CREATE TABLE IF NOT EXISTS event_media(event_id INTEGER PRIMARY KEY, snapshot TEXT,
            clip TEXT, category TEXT, analysis TEXT)""")
        con.execute("""CREATE TABLE IF NOT EXISTS incidents(
            id INTEGER PRIMARY KEY AUTOINCREMENT, camera_id TEXT NOT NULL, started_at TEXT NOT NULL,
            ended_at TEXT, last_motion_at TEXT, category TEXT DEFAULT 'mouvement', level TEXT DEFAULT 'info',
            summary TEXT DEFAULT '', analysis TEXT DEFAULT '', engine TEXT DEFAULT '', source TEXT DEFAULT 'motion',
            analysis_state TEXT DEFAULT 'none')""")
        con.execute("CREATE INDEX IF NOT EXISTS incidents_cam_start ON incidents(camera_id, started_at)")
        con.execute("""CREATE TABLE IF NOT EXISTS incident_media(
            id INTEGER PRIMARY KEY AUTOINCREMENT, incident_id INTEGER NOT NULL, kind TEXT NOT NULL,
            file TEXT NOT NULL, created_at TEXT NOT NULL, duration REAL DEFAULT 0)""")
        con.execute("CREATE INDEX IF NOT EXISTS media_incident ON incident_media(incident_id)")
        con.execute("""CREATE TABLE IF NOT EXISTS uploads(
            file TEXT PRIMARY KEY, remote TEXT NOT NULL, kind TEXT DEFAULT 'segment', uploaded_at TEXT NOT NULL)""")
        con.execute("""CREATE TABLE IF NOT EXISTS vault(
            id INTEGER PRIMARY KEY AUTOINCREMENT, camera_id TEXT, title TEXT DEFAULT '', note TEXT DEFAULT '',
            kind TEXT DEFAULT 'extrait', file TEXT NOT NULL, thumb TEXT DEFAULT '', started_at TEXT, ended_at TEXT,
            duration REAL DEFAULT 0, size INTEGER DEFAULT 0, created_at TEXT NOT NULL)""")
        for i, (cid, name, location) in enumerate(DEFAULT_CAMERAS):
            con.execute("INSERT OR IGNORE INTO cameras(id,name,location,created_at,updated_at,sort) VALUES(?,?,?,?,?,?)",
                        (cid, name, location, now(), now(), i))
        con.execute("INSERT OR IGNORE INTO settings(key,value) VALUES('retention_days','7')")
        _migrate_legacy_event_media(con)
    _migrate_legacy_json()
    if DB.exists():
        os.chmod(DB, 0o600)


def _migrate_legacy_event_media(con):
    """Les captures de la 0.3.x deviennent des incidents de catégorie « capture »."""
    if con.execute("SELECT value FROM settings WHERE key='migrated_event_media'").fetchone():
        return
    rows = con.execute("""SELECT e.id,e.camera_id,e.created_at,m.snapshot,m.clip FROM events e
        JOIN event_media m ON m.event_id=e.id""").fetchall()
    for r in rows:
        if not r["camera_id"]:
            continue
        cur = con.execute("""INSERT INTO incidents(camera_id,started_at,ended_at,category,level,summary,source)
            VALUES(?,?,?,?,?,?,?)""", (r["camera_id"], r["created_at"], r["created_at"], "capture", "info",
                                       "Capture manuelle", "manual"))
        for kind, f in (("snapshot", r["snapshot"]), ("clip", r["clip"])):
            if f:
                con.execute("INSERT INTO incident_media(incident_id,kind,file,created_at) VALUES(?,?,?,?)",
                            (cur.lastrowid, kind, Path(f).name, r["created_at"]))
        con.execute("DELETE FROM event_media WHERE event_id=?", (r["id"],))
    con.execute("INSERT OR REPLACE INTO settings(key,value) VALUES('migrated_event_media','1')")


def _migrate_legacy_json():
    legacy = DATA / "sentinel.json"
    if not legacy.exists():
        return
    try:
        old = json.loads(legacy.read_text())
        with db() as con:
            for cam in old.get("cameras", []):
                if cam.get("id") in LEGACY_CAMERA_IDS:
                    con.execute("""UPDATE cameras SET name=?,location=?,ip=?,username=?,password=?,enabled=?,updated_at=?
                        WHERE id=?""", (cam.get("name", ""), cam.get("location", ""), cam.get("ip", ""),
                                        cam.get("username", ""), cam.get("password", ""),
                                        int(bool(cam.get("enabled"))), now(), cam["id"]))
    except Exception:
        log.warning("Legacy settings migration skipped")
    else:
        legacy.rename(DATA / "sentinel.json.migrated")


# ---------- journal technique ----------
def event(kind, message, camera_id=None):
    with db() as con:
        con.execute("INSERT INTO events(camera_id,kind,message,created_at) VALUES(?,?,?,?)",
                    (camera_id, kind, message, now()))
        con.execute("DELETE FROM events WHERE id < (SELECT MAX(id) - 2000 FROM events)")


# ---------- caméras ----------
def _merge(base, extra):
    out = copy.deepcopy(base)
    for k, v in (extra or {}).items():
        if isinstance(v, dict) and isinstance(out.get(k), dict):
            out[k] = _merge(out[k], v)
        else:
            out[k] = v
    return out


def camera_ha(c):
    try:
        raw = json.loads(c.get("ha") or "{}")
    except (TypeError, ValueError):
        raw = {}
    return _merge(DEFAULT_HA, raw)


def cameras():
    with db() as con:
        rows = [dict(r) for r in con.execute("SELECT * FROM cameras ORDER BY sort, rowid")]
    for r in rows:
        r["ha_map"] = camera_ha(r)
    return rows


def camera(camera_id):
    return next((c for c in cameras() if c["id"] == camera_id), None)


def configured(c):
    """Caméra joignable : identifiants RTSP complets, ou flux go2rtc de Home Assistant (le mot de passe reste
    alors uniquement dans go2rtc.yaml)."""
    if c.get("ip") and c.get("username") and c.get("password"):
        return True
    return bool(c.get("go2rtc_hd") or c.get("go2rtc_sd"))


def update_camera(camera_id, fields):
    allowed = {"name", "location", "ip", "port", "username", "password", "rtsp_path", "sub_path", "enabled",
               "auto_record", "ha", "color", "decor", "preload_sd", "codec", "sub_codec", "privacy_local", "sort",
               "go2rtc_hd", "go2rtc_sd", "nvr_channel", "record_mode", "detect"}
    fields = {k: v for k, v in fields.items() if k in allowed}
    if not fields:
        return
    fields["updated_at"] = now()
    sets = ",".join(f"{k}=?" for k in fields)
    with db() as con:
        con.execute(f"UPDATE cameras SET {sets} WHERE id=?", (*fields.values(), camera_id))
    os.chmod(DB, 0o600)


def add_camera(camera_id, name):
    with db() as con:
        n = con.execute("SELECT COUNT(*) FROM cameras").fetchone()[0]
        con.execute("INSERT INTO cameras(id,name,created_at,updated_at,sort) VALUES(?,?,?,?,?)",
                    (camera_id, name, now(), now(), n))


def delete_camera(camera_id):
    with db() as con:
        con.execute("DELETE FROM cameras WHERE id=?", (camera_id,))


# ---------- réglages ----------
def settings():
    with db() as con:
        row = con.execute("SELECT value FROM settings WHERE key='config'").fetchone()
        legacy = con.execute("SELECT value FROM settings WHERE key='retention_days'").fetchone()
    try:
        cfg = json.loads(row["value"]) if row else {}
    except ValueError:
        cfg = {}
    if not row and legacy:
        cfg["retention_days"] = int(legacy["value"])
    return _merge(DEFAULT_SETTINGS, cfg)


def save_settings(cfg):
    merged = _merge(DEFAULT_SETTINGS, cfg)
    with db() as con:
        con.execute("INSERT OR REPLACE INTO settings(key,value) VALUES('config',?)", (json.dumps(merged),))
        con.execute("INSERT OR REPLACE INTO settings(key,value) VALUES('retention_days',?)",
                    (str(merged["retention_days"]),))
    return merged


# ---------- incidents ----------
def incident_dict(row, media):
    d = dict(row)
    try:
        d["analysis"] = json.loads(d.get("analysis") or "{}") if d.get("analysis") else None
    except ValueError:
        d["analysis"] = None
    d["media"] = [dict(m) for m in media]
    return d


def incidents(camera_id="", category="", level="", day_start=None, day_end=None, limit=200, ids=None):
    q, args = "SELECT * FROM incidents WHERE 1=1", []
    if camera_id:
        q += " AND camera_id=?"; args.append(camera_id)
    if category:
        q += " AND category=?"; args.append(category)
    if level:
        q += " AND level=?"; args.append(level)
    if day_start:
        q += " AND started_at>=?"; args.append(day_start)
    if day_end:
        q += " AND started_at<?"; args.append(day_end)
    if ids is not None:
        if not ids:
            return []
        q += f" AND id IN ({','.join('?' * len(ids))})"; args.extend(ids)
    q += " ORDER BY started_at DESC LIMIT ?"
    args.append(max(1, min(int(limit), 2000)))
    with db() as con:
        rows = con.execute(q, args).fetchall()
        out = []
        for r in rows:
            media = con.execute("SELECT * FROM incident_media WHERE incident_id=? ORDER BY id", (r["id"],)).fetchall()
            out.append(incident_dict(r, media))
    return out


def incident(incident_id):
    res = incidents(ids=[int(incident_id)], limit=1)
    return res[0] if res else None


def create_incident(camera_id, category="mouvement", level="info", summary="", source="motion", at=None):
    at = at or now()
    with db() as con:
        cur = con.execute("""INSERT INTO incidents(camera_id,started_at,ended_at,last_motion_at,category,level,summary,source)
            VALUES(?,?,?,?,?,?,?,?)""", (camera_id, at, at, at, category, level, summary, source))
        return cur.lastrowid


def update_incident(incident_id, **fields):
    if "analysis" in fields and not isinstance(fields["analysis"], str):
        fields["analysis"] = json.dumps(fields["analysis"], ensure_ascii=False)
    sets = ",".join(f"{k}=?" for k in fields)
    with db() as con:
        con.execute(f"UPDATE incidents SET {sets} WHERE id=?", (*fields.values(), incident_id))


def add_media(incident_id, kind, file, duration=0):
    with db() as con:
        con.execute("INSERT INTO incident_media(incident_id,kind,file,created_at,duration) VALUES(?,?,?,?,?)",
                    (incident_id, kind, Path(file).name, now(), duration))


def _unlink_media(name):
    target = (EVENT_MEDIA / Path(name).name).resolve()
    if target.parent == EVENT_MEDIA.resolve():
        target.unlink(missing_ok=True)
        return 1
    return 0


def delete_incidents(ids):
    removed = 0
    with db() as con:
        for iid in ids:
            for m in con.execute("SELECT file FROM incident_media WHERE incident_id=?", (iid,)).fetchall():
                removed += _unlink_media(m["file"])
            con.execute("DELETE FROM incident_media WHERE incident_id=?", (iid,))
            con.execute("DELETE FROM incidents WHERE id=?", (iid,))
    return removed


def purge_incidents(days):
    cutoff = datetime.fromtimestamp(datetime.now(timezone.utc).timestamp() - days * 86400, timezone.utc)
    with db() as con:
        ids = [r["id"] for r in con.execute("SELECT id FROM incidents WHERE started_at<?",
                                             (cutoff.isoformat(timespec="seconds"),))]
    if ids:
        delete_incidents(ids)
    return len(ids)


# ---------- coffre-fort ----------
def _vault_path(name):
    target = (VAULT / Path(name).name).resolve()
    return target if target.parent == VAULT.resolve() else None


def vault_items():
    with db() as con:
        return [dict(r) for r in con.execute("SELECT * FROM vault ORDER BY started_at DESC, id DESC")]


def vault_item(item_id):
    with db() as con:
        r = con.execute("SELECT * FROM vault WHERE id=?", (int(item_id),)).fetchone()
    return dict(r) if r else None


def add_vault(camera_id, file, kind="extrait", title="", note="", thumb="", started_at=None, ended_at=None, duration=0):
    target = _vault_path(file)
    size = target.stat().st_size if target and target.exists() else 0
    with db() as con:
        cur = con.execute("""INSERT INTO vault(camera_id,title,note,kind,file,thumb,started_at,ended_at,duration,size,created_at)
            VALUES(?,?,?,?,?,?,?,?,?,?,?)""", (camera_id, title[:120], note[:1000], kind, Path(file).name, Path(thumb).name if thumb else "",
                                             started_at or now(), ended_at or started_at or now(), float(duration or 0), size, now()))
        return cur.lastrowid


def update_vault(item_id, **fields):
    fields = {k: str(v)[: (120 if k == "title" else 1000)] for k, v in fields.items() if k in ("title", "note") and v is not None}
    if not fields:
        return
    sets = ",".join(f"{k}=?" for k in fields)
    with db() as con:
        con.execute(f"UPDATE vault SET {sets} WHERE id=?", (*fields.values(), int(item_id)))


def delete_vault(item_id):
    item = vault_item(item_id)
    if not item:
        return False
    for name in (item["file"], item["thumb"]):
        t = _vault_path(name) if name else None
        if t:
            t.unlink(missing_ok=True)
    with db() as con:
        con.execute("DELETE FROM vault WHERE id=?", (int(item_id),))
    return True


def vault_usage():
    files = [f for f in VAULT.glob("*") if f.is_file()] if VAULT.exists() else []
    return {"count": len(vault_items()), "bytes": sum(f.stat().st_size for f in files)}


def vault_pin_hash():
    with db() as con:
        r = con.execute("SELECT value FROM settings WHERE key='vault_pin'").fetchone()
    return r["value"] if r else ""


def set_vault_pin(pin):
    """Code du coffre-fort (4 à 8 chiffres), stocké salé et haché ; vide = coffre sans code."""
    with db() as con:
        if not pin:
            con.execute("DELETE FROM settings WHERE key='vault_pin'")
            return
        salt = secrets.token_hex(8)
        digest = hashlib.pbkdf2_hmac("sha256", pin.encode(), salt.encode(), 120000).hex()
        con.execute("INSERT OR REPLACE INTO settings(key,value) VALUES('vault_pin',?)", (f"{salt}${digest}",))


def check_vault_pin(pin):
    stored = vault_pin_hash()
    if not stored:
        return True
    salt, _, digest = stored.partition("$")
    test = hashlib.pbkdf2_hmac("sha256", str(pin or "").encode(), salt.encode(), 120000).hex()
    return hmac.compare_digest(test, digest)


# ---------- emplacement des enregistrements ----------
_ROOT = {"target": None, "at": 0.0}
MEDIA = Path(os.getenv("SENTINEL_MEDIA", "/media"))
# Systèmes de fichiers d'un disque branché (les partages réseau CIFS/NFS se choisissent comme « dossier »).
DISK_FS = {"ext4", "ext3", "ext2", "vfat", "exfat", "ntfs", "ntfs3", "fuseblk", "btrfs", "xfs", "f2fs", "hfsplus"}
NET_FS = {"cifs", "smb3", "smbfs", "nfs", "nfs4", "fuse.sshfs"}


def _mounts():
    """Points de montage → (périphérique, système de fichiers), lus dans /proc/self/mounts."""
    out = {}
    try:
        for line in Path("/proc/self/mounts").read_text().splitlines():
            parts = line.split()
            if len(parts) >= 3:
                out[parts[1].replace("\\040", " ")] = (parts[0], parts[2])
    except OSError:
        pass
    return out


def _writable(p):
    try:
        p.mkdir(parents=True, exist_ok=True)
        test = p / ".sentinel_write_test"
        test.write_text("ok")
        test.unlink()
        return True
    except OSError:
        return False


def usb_disks():
    """Disques branchés sur Home Assistant (USB…), montés automatiquement sous /media/<nom> : un dossier de /media
    qui est sur un autre périphérique que /media et que le disque de SENTINEL, hors partages réseau."""
    import shutil as _sh
    out = []
    try:
        base_dev, data_dev = MEDIA.stat().st_dev, DATA.stat().st_dev
        entries = sorted(MEDIA.iterdir()) if MEDIA.is_dir() else []
    except OSError:
        return out
    mounts = _mounts()
    for d in entries:
        try:
            if not d.is_dir() or d.name.startswith(".") or d == HA_MEDIA:
                continue
            dev = d.stat().st_dev
        except OSError:
            continue
        if dev in (base_dev, data_dev):
            continue
        source, fs = mounts.get(str(d), ("", ""))
        if fs in NET_FS or (fs and fs not in DISK_FS) or "mmcblk" in os.path.realpath(source or "/"):
            continue
        try:
            u = _sh.disk_usage(d)
        except OSError:
            continue
        out.append({"path": str(d), "label": d.name, "fs": fs or "?", "device": source,
                    "total": u.total, "free": u.free})
    known = {o["device"] for o in out}
    out += [d for d in usb_block_disks() if d["device"] not in known]
    return sorted(out, key=lambda x: -x["free"])


# ---------- disque USB monté par SENTINEL ----------
# Home Assistant OS ne monte pas les disques USB : SENTINEL les monte lui-même sous /mnt/sentinel-usb/<nom>
# (config.yaml : devices /dev/sdX, privilège SYS_ADMIN). Jamais le disque de Home Assistant ni une partition système.
USB_MOUNT = Path(os.getenv("SENTINEL_USB_MOUNT", "/mnt/sentinel-usb"))
USB_STATE = {}       # périphérique → {"error", "failed_at", "label", "fs"}
USB_RETRY = 600      # après un échec de montage, nouvel essai 10 min plus tard
MOUNT_FS = {"ntfs": "ntfs3"}  # pilote noyau (Home Assistant OS 8 et plus)


def _usb_mount_point(dev, label):
    name = "".join(ch if ch.isalnum() or ch in "-_" else "_" for ch in (label or Path(dev).name))[:40]
    return USB_MOUNT / (name or Path(dev).name)


def _mount_usb(dev, fs, mp):
    import subprocess
    mp.mkdir(parents=True, exist_ok=True)
    kind = MOUNT_FS.get(fs, fs)
    opts = "rw,noatime" + (",uid=0,gid=0,umask=077,utf8" if fs in ("vfat", "exfat") else "")
    attempts = [opts] + ([opts + ",force"] if kind == "ntfs3" else [])  # NTFS mal démonté (Windows) : on force
    err = ""
    for o in attempts:
        try:
            r = subprocess.run(["mount", "-t", kind, "-o", o, dev, str(mp)], capture_output=True, text=True, timeout=45)
        except subprocess.TimeoutExpired:
            return "le montage ne répond pas (système de fichiers abîmé ?)"
        except OSError as exc:
            return f"montage impossible ({exc})"
        if r.returncode == 0:
            return ""
        err = (r.stderr or "montage refusé").strip()[:160]
    return err + (" (système de fichiers abîmé ?)" if kind == "ntfs3" else "")


def _disk_of(dev):
    """/dev/sda5 → sda (disque entier), d'après /sys."""
    name = Path(dev).name
    try:
        real = Path("/sys/class/block", name).resolve()
        if (real / "partition").exists():
            return real.parent.name
    except OSError:
        pass
    return name


def _disk_size(disk):
    try:
        return int(Path("/sys/class/block", disk, "size").read_text()) * 512
    except (OSError, ValueError):
        return 0


def _ha_disk():
    """Disque entier qui porte les données de Home Assistant (jamais formaté)."""
    try:
        st = DATA.stat().st_dev
        node = Path(f"/sys/dev/block/{os.major(st)}:{os.minor(st)}").resolve()
        return node.parent.name if (node / "partition").exists() else node.name
    except OSError:
        return ""


def usb_problems():
    """Disques USB vus mais inutilisables (montage refusé, abîmé…) : proposés au formatage dans Réglages → Stockage."""
    out = []
    for dev, st in sorted(USB_STATE.items()):
        if st.get("error") and os.path.exists(dev):
            disk = _disk_of(dev)
            out.append({"device": dev, "disk": disk, "label": st.get("label") or "", "fs": st.get("fs") or "",
                        "error": st["error"], "size": _disk_size(disk)})
    return out


FORMAT_STATE = {"busy": False}


def format_usb(disk):
    """Efface tout le disque USB et le formate en ext4 (étiquette SENTINEL). Renvoie un message, lève ValueError."""
    import re
    import subprocess
    if not re.fullmatch(r"sd[a-z]", disk or "") or not os.path.exists(f"/dev/{disk}"):
        raise ValueError("Disque inconnu")
    if disk == _ha_disk():
        raise ValueError("C'est le disque de Home Assistant : refusé")
    if FORMAT_STATE["busy"]:
        raise ValueError("Formatage déjà en cours")
    FORMAT_STATE["busy"] = True
    try:
        for mp, (src, _fs) in _mounts().items():
            if Path(os.path.realpath(src)).name.startswith(disk):
                if not mp.startswith(str(USB_MOUNT) + "/"):
                    raise ValueError(f"Une partition de ce disque est utilisée ailleurs ({mp}) : refusé")
                _umount(Path(mp))
        dev = f"/dev/{disk}"
        steps = [["dd", "if=/dev/zero", f"of={dev}", "bs=1M", "count=16", "conv=fsync"],
                 ["mkfs.ext4", "-F", "-q", "-L", "SENTINEL", "-m", "0", "-T", "largefile", dev]]
        for cmd in steps:
            r = subprocess.run(cmd, capture_output=True, text=True, timeout=600)
            if r.returncode != 0:
                raise ValueError(f"{cmd[0]} : {(r.stderr or 'échec').strip()[:200]}")
        subprocess.run(["blockdev", "--rereadpt", dev], capture_output=True, timeout=30)
        for k in [k for k in USB_STATE if Path(k).name.startswith(disk)]:
            USB_STATE.pop(k, None)
        reset_root()
        event("storage_changed", f"Disque USB {disk} formaté pour SENTINEL (ext4)")
        log.info("Disque USB %s formaté en ext4", dev)
        return "Disque formaté. SENTINEL va l'utiliser dans quelques secondes."
    finally:
        FORMAT_STATE["busy"] = False


def usb_block_disks():
    """Disques USB (/dev/sdX) visibles par SENTINEL : montés au besoin, renvoyés au format de usb_disks()."""
    import glob
    import shutil as _sh
    import time as _t
    out = []
    mounts = _mounts()
    by_source = {}
    for mp, (src, _fs) in mounts.items():
        if mp.startswith(str(USB_MOUNT) + "/"):
            by_source[os.path.realpath(src)] = Path(mp)
    # disques débranchés : démontage
    for src, mp in list(by_source.items()):
        if not os.path.exists(src):
            try:
                _umount(mp)
            except Exception:
                pass
            by_source.pop(src)
            event("storage_changed", f"Disque USB retiré ({Path(src).name})")
    try:
        data_dev = DATA.stat().st_dev
    except OSError:
        data_dev = None
    for dev in sorted(glob.glob("/dev/sd[a-z]") + glob.glob("/dev/sd[a-z][0-9]*")):
        real = os.path.realpath(dev)
        try:
            if data_dev is not None and os.stat(dev).st_rdev == data_dev:
                continue  # disque de Home Assistant
        except OSError:
            continue
        mp = by_source.get(real)
        info = {}
        if mp is None:
            st = USB_STATE.get(dev) or {}
            if st.get("failed_at") and _t.time() - st["failed_at"] < USB_RETRY:
                continue
            info = _blkid(dev)
            label, fs = info.get("LABEL", ""), info.get("TYPE", "")
            if fs and fs not in DISK_FS:
                continue
            if not fs or fs not in DISK_FS or label.lower().startswith(SYSTEM_LABELS):
                continue
            mp = _usb_mount_point(dev, label)
            if os.path.ismount(mp):
                continue
            err = _mount_usb(dev, fs, mp)
            if err:
                first = not st.get("error")
                USB_STATE[dev] = {"error": err, "failed_at": _t.time(), "label": label, "fs": fs}
                log.warning("Disque USB %s (%s) : %s", dev, fs, err)
                if first:
                    event("storage_error", f"Disque USB {label or Path(dev).name} ({fs}) non monté : {err}")
                try:
                    mp.rmdir()
                except OSError:
                    pass
                continue
            if not _healthy(mp / "sentinel"):
                _umount(mp)
                USB_STATE[dev] = {"error": "disque en lecture seule ou illisible", "failed_at": _t.time(),
                                  "label": label, "fs": fs}
                event("storage_error", f"Disque USB {label or Path(dev).name} : lecture seule ou illisible")
                continue
            USB_STATE[dev] = {"error": "", "failed_at": 0.0, "label": label, "fs": fs}
            log.info("Disque USB monté : %s (%s, %s) sur %s", dev, label or "sans nom", fs, mp)
        st = USB_STATE.get(dev) or {}
        try:
            u = _sh.disk_usage(mp)
        except OSError:
            continue
        out.append({"path": str(mp), "label": st.get("label") or mp.name, "fs": st.get("fs") or "?",
                    "device": real, "total": u.total, "free": u.free})
    return out


# ---------- carte SD du Raspberry Pi ----------
# Home Assistant ne monte pas la carte SD du lecteur intégré au Pi : SENTINEL la monte lui-même (config.yaml :
# devices /dev/mmcblk0p1, privilège SYS_ADMIN). Jamais la carte de démarrage de Home Assistant (étiquettes hassos-*).
PI_SD_MOUNT = Path(os.getenv("SENTINEL_PI_SD_MOUNT", "/mnt/sentinel-sd"))
PI_SD_STATE = {"device": "", "label": "", "fs": "", "error": "", "failed_at": 0.0}
PI_SD_RETRY = 3600  # après une erreur de lecture / écriture, la carte est laissée de côté 1 h


def _healthy(root):
    """Le dossier se lit et s'écrit (une carte abîmée ou contrefaite renvoie des erreurs d'entrée / sortie)."""
    try:
        os.listdir(root)
    except FileNotFoundError:
        pass
    except OSError:
        return False
    return _writable(root)


def _umount(path):
    import subprocess
    r = subprocess.run(["umount", str(path)], capture_output=True, timeout=20)
    if r.returncode != 0:
        subprocess.run(["umount", "-l", str(path)], capture_output=True, timeout=20)


def pi_sd_failed(reason):
    """Erreur sur la carte SD du Pi : on la démonte et on la laisse de côté un moment (pas de remontage en boucle)."""
    import time as _t
    if os.path.ismount(PI_SD_MOUNT):
        try:
            _umount(PI_SD_MOUNT)
        except Exception:
            pass
    first = not PI_SD_STATE.get("failed_at")
    PI_SD_STATE.update(error=reason, failed_at=_t.time())
    reset_root()
    if first:
        event("storage_error", f"Carte SD du Raspberry Pi en erreur ({reason}) : laissée de côté. Vérifiez-la ou "
                               "remplacez-la (une carte contrefaite annonce plus de capacité qu'elle n'en a).")
    log.warning("Carte SD du Pi en erreur : %s", reason)


def count_archives():
    n = 0
    for root in rec_roots():
        try:
            n += sum(1 for _ in root.rglob("*.mp4"))
        except OSError:
            continue
    return n
SYSTEM_LABELS = ("hassos", "config", "boot")


def _blkid(dev):
    import subprocess
    try:
        out = subprocess.run(["blkid", dev], capture_output=True, text=True, timeout=5).stdout
    except (OSError, subprocess.SubprocessError):
        return {}
    info = {}
    for part in out.split()[1:]:
        if "=" in part:
            k, v = part.split("=", 1)
            info[k.upper()] = v.strip('"')
    return info


def pi_sd_card():
    """Monte la carte SD du Pi (si présente et utilisable) et renvoie son dossier, sinon None."""
    import glob
    import subprocess
    import time as _t
    devs = sorted(glob.glob("/dev/mmcblk[0-9]p[0-9]*"))
    if not devs:
        PI_SD_STATE.update(device="", error="Aucune carte SD dans le Pi", failed_at=0.0)
        return None
    if PI_SD_STATE.get("failed_at") and _t.time() - PI_SD_STATE["failed_at"] < PI_SD_RETRY:
        return None
    if os.path.ismount(PI_SD_MOUNT):
        if _healthy(PI_SD_MOUNT / "sentinel"):
            return PI_SD_MOUNT
        pi_sd_failed("erreur de lecture / écriture")
        return None
    for dev in devs:
        info = _blkid(dev)
        label, fs = info.get("LABEL", ""), info.get("TYPE", "")
        if label.lower().startswith(SYSTEM_LABELS) or fs in ("squashfs", "erofs", "swap", ""):
            continue
        try:
            if os.stat(dev).st_rdev == DATA.stat().st_dev:
                continue  # disque de Home Assistant
        except OSError:
            continue
        PI_SD_MOUNT.mkdir(parents=True, exist_ok=True)
        opts = "rw,noatime" + (",uid=0,gid=0,umask=077,utf8" if fs in ("vfat", "exfat") else "")
        r = subprocess.run(["mount", "-t", fs, "-o", opts, dev, str(PI_SD_MOUNT)], capture_output=True, text=True, timeout=20)
        if r.returncode != 0:
            PI_SD_STATE.update(device=dev, label=label, fs=fs, error=(r.stderr or "montage refusé").strip()[:160])
            log.warning("Carte SD du Pi %s : %s", dev, PI_SD_STATE["error"])
            continue
        if _healthy(PI_SD_MOUNT / "sentinel"):
            PI_SD_STATE.update(device=dev, label=label, fs=fs, error="", failed_at=0.0)
            log.info("Carte SD du Pi montée : %s (%s, %s)", dev, label or "sans nom", fs)
            return PI_SD_MOUNT
        _umount(PI_SD_MOUNT)
        PI_SD_STATE.update(device=dev, label=label, fs=fs)
        pi_sd_failed("carte illisible ou en lecture seule")
        return None
    return None


def storage_target_cfg(st=None):
    st = st if st is not None else (settings().get("storage") or {})
    target = st.get("target") or ("folder" if st.get("path") else "auto")
    return target if target in ("auto", "folder", "local") else "auto"


def rec_target(force=False):
    """Où enregistrer maintenant : {kind, root, label, reason}.
    kind = usb (disque branché) | folder (dossier ou partage réseau) | local (disque de Home Assistant)
         | pi_sd (carte SD du Raspberry Pi) | camera_sd (pas d'enregistrement SENTINEL : seules les cartes SD des
         caméras enregistrent)."""
    import time as _t
    if not force and _ROOT["target"] is not None and _t.monotonic() - _ROOT["at"] < 30:
        return _ROOT["target"]
    st = settings().get("storage") or {}
    target, reason = storage_target_cfg(st), ""
    res = None
    if target == "local":
        res = {"kind": "local", "root": RECORDINGS, "label": "Disque de Home Assistant"}
    elif target == "folder" and st.get("path"):
        p = Path(st["path"])
        try:
            inside = p.resolve().is_relative_to(MEDIA.resolve())
        except OSError:
            inside = False
        if inside and _writable(p):
            res = {"kind": "folder", "root": p, "label": str(p)}
        else:
            reason = f"Dossier indisponible ({st['path']})"
            log.warning("Dossier d'enregistrement indisponible (%s) : passage au secours", st["path"])
    else:
        for d in usb_disks():
            root = Path(d["path"]) / "sentinel"
            if _writable(root):
                res = {"kind": "usb", "root": root, "label": f"Disque {d['label']}"}
                break
        if not res:
            sd = pi_sd_card()
            if sd:
                res = {"kind": "pi_sd", "root": sd / "sentinel",
                       "label": f"Carte SD du Raspberry Pi ({PI_SD_STATE['label'] or PI_SD_STATE['device']})",
                       }
        if not res:
            reason = "Ni disque USB ni carte SD utilisable dans le Pi" + (f" ({PI_SD_STATE['error']})" if PI_SD_STATE.get("error") else "")
    if not res:
        if st.get("fallback") == "local":
            res = {"kind": "local", "root": RECORDINGS, "label": "Disque de Home Assistant"}
        else:
            res = {"kind": "camera_sd", "root": None, "label": "Enregistrement en pause (aucun support)"}
    res["reason"] = reason
    prev = _ROOT["target"]
    if prev is not None and (prev["kind"], prev["root"]) != (res["kind"], res["root"]):
        event("storage_changed", f"Enregistrement : {res['label']}" + (f" ({reason})" if reason else ""))
    _ROOT.update(target=res, at=_t.monotonic())
    return res


def rec_root():
    """Dossier où lire / ranger les enregistrements SENTINEL (le disque de SENTINEL s'il n'y en a pas d'autre)."""
    return rec_target()["root"] or RECORDINGS


def reset_root():
    _ROOT["target"] = None
    _ROOT["at"] = 0.0


def record_mode(c):
    m = (c.get("record_mode") or "").strip()
    if m in ("continuous", "motion", "off"):
        return m
    return "continuous" if c.get("auto_record") else "off"


def detect_cfg(c):
    try:
        d = json.loads(c.get("detect") or "{}")
    except ValueError:
        d = {}
    base = {"enabled": False, "sensitivity": 50, "min_area": 2, "zones": [], "masks": [], "lines": []}
    base.update({k: v for k, v in d.items() if k in base})
    return base


def uploaded(file):
    with db() as con:
        return con.execute("SELECT remote FROM uploads WHERE file=?", (file,)).fetchone() is not None


def mark_uploaded(file, remote, kind="segment"):
    with db() as con:
        con.execute("INSERT OR REPLACE INTO uploads(file,remote,kind,uploaded_at) VALUES(?,?,?,?)", (file, remote, kind, now()))


def uploads_older_than(days):
    cutoff = datetime.fromtimestamp(datetime.now(timezone.utc).timestamp() - days * 86400, timezone.utc).isoformat(timespec="seconds")
    with db() as con:
        return [dict(r) for r in con.execute("SELECT * FROM uploads WHERE uploaded_at<?", (cutoff,))]


def forget_upload(file):
    with db() as con:
        con.execute("DELETE FROM uploads WHERE file=?", (file,))


def upload_stats():
    with db() as con:
        r = con.execute("SELECT COUNT(*) n, MAX(uploaded_at) last FROM uploads").fetchone()
    return {"count": r["n"], "last": r["last"]}


def rec_roots():
    """Dossier actuel des enregistrements, puis les autres emplacements connus (archives d'avant un changement)."""
    out = [rec_root()]
    for d in usb_disks():
        p = Path(d["path"]) / "sentinel"
        if p not in out and p.is_dir():
            out.append(p)
    p = PI_SD_MOUNT / "sentinel"
    try:
        if p not in out and os.path.ismount(PI_SD_MOUNT) and p.is_dir():
            out.append(p)
    except OSError:
        pass
    if RECORDINGS not in out:
        out.append(RECORDINGS)
    return out


def archive_files(camera_id):
    """Fichiers d'enregistrement d'une caméra, tous emplacements confondus, par ordre chronologique."""
    seen, files = set(), []
    for root in rec_roots():
        folder = root / camera_id
        try:
            if folder.is_dir():
                for f in folder.glob("*.mp4"):
                    if f.name not in seen:
                        seen.add(f.name)
                        files.append(f)
        except OSError as exc:
            if root.is_relative_to(PI_SD_MOUNT):
                pi_sd_failed(type(exc).__name__)
    return sorted(files, key=lambda f: f.name)


def find_archive(camera_id, filename):
    if Path(filename).name != filename or not filename.endswith(".mp4"):
        return None
    for root in rec_roots():
        folder = (root / camera_id).resolve()
        target = (folder / filename).resolve()
        if target.parent == folder and target.is_file():
            return target
    return None

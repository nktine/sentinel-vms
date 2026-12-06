"""Stockage SENTINEL : enregistrement sur mouvement (on ne garde que les passages utiles), copie distante
vers S3 (Amazon, MinIO, Backblaze, Wasabi…) ou SFTP (NAS, serveur), et rétention de la copie distante.

Les partages réseau (SMB, NFS) se montent dans Home Assistant (Paramètres → Système → Stockage, usage
« Média ») : SENTINEL y enregistre directement en choisissant un dossier sous /media (voir store.rec_root).
La copie distante utilise curl ; les identifiants lui sont passés sur l'entrée standard, jamais en argument.
"""
import asyncio
import logging
import shutil
import time
from datetime import datetime, timedelta, timezone
from urllib.parse import quote, unquote, urlsplit

from . import store

log = logging.getLogger("sentinel.storage")
SYNC = {"busy": False, "last_ok": None, "last_error": "", "pending": 0}
TYPES = ("s3", "sftp")


def curl_ok():
    return shutil.which("curl") is not None


def remote_cfg():
    return ((store.settings().get("storage") or {}).get("remote")) or {}


def remote_enabled(r=None):
    r = r if r is not None else remote_cfg()
    return r.get("type") in TYPES and bool(r.get("url"))


def remote_url(r, rel=""):
    base = (r.get("url") or "").rstrip("/")
    return base + "/" + "/".join(quote(p) for p in rel.split("/") if p) if rel else base + "/"


def curl_config(r):
    """Configuration curl lue sur l'entrée standard (-K -) : le mot de passe n'apparaît pas dans la liste des processus."""
    if not (r.get("username") or r.get("password")):
        return ""
    user = f"{r.get('username', '')}:{r.get('password', '')}".replace("\\", "\\\\").replace('"', '\\"')
    return f'user = "{user}"\n'


def curl_args(r, action, rel="", local=None):
    t = r.get("type")
    args = ["curl", "-sS", "--fail", "--connect-timeout", "15", "--max-time", "600", "-K", "-"]
    if t == "s3":
        args += ["--aws-sigv4", f"aws:amz:{r.get('region') or 'us-east-1'}:s3"]
    elif t == "sftp":
        args += ["--insecure", "--ftp-create-dirs"]  # empreinte de l'hôte non vérifiée : à réserver au réseau local
    url = remote_url(r, rel)
    if action == "put":
        return args + ["-T", str(local), url]
    if action == "delete":
        if t == "s3":
            return args + ["-X", "DELETE", url]
        parts = urlsplit(url)
        root = f"{parts.scheme}://{parts.netloc}/"
        path = unquote(parts.path).replace('"', "")
        return args + ["-Q", f'rm "{path}"', root]
    raise ValueError(action)


async def _curl(r, args):
    if not curl_ok():
        return False, "curl absent"
    proc = await asyncio.create_subprocess_exec(*args, stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.DEVNULL,
                                                stderr=asyncio.subprocess.PIPE)
    try:
        _, err = await asyncio.wait_for(proc.communicate(curl_config(r).encode()), timeout=620)
    except asyncio.TimeoutError:
        proc.kill()
        await proc.wait()
        return False, "délai dépassé"
    return proc.returncode == 0, err.decode("utf-8", "replace").strip()[-240:]


def _closed(f, now=None):
    """Fichier terminé : plus modifié depuis 20 s et assez gros."""
    try:
        st = f.stat()
    except OSError:
        return False
    return (now or time.time()) - st.st_mtime > 20 and st.st_size > 20000


def pending_items(r, limit=400):
    """Fichiers à copier : (chemin distant, fichier local, nature)."""
    out = []
    now = time.time()
    if r.get("what") == "all":
        for c in store.cameras():
            for f in store.archive_files(c["id"]):
                if _closed(f, now):
                    out.append((f"{c['id']}/{f.name}", f, "segment"))
    for f in sorted(store.EVENT_MEDIA.glob("*")) if store.EVENT_MEDIA.exists() else []:
        if f.suffix in (".mp4", ".jpg") and _closed(f, now):
            out.append((f"evenements/{f.name}", f, "event"))
    for f in sorted(store.VAULT.glob("*")) if store.VAULT.exists() else []:
        if f.suffix in (".mp4", ".jpg") and _closed(f, now):
            out.append((f"coffre-fort/{f.name}", f, "vault"))
    todo = [x for x in out if not store.uploaded(x[0])]
    return todo[:limit]


async def remote_sync(max_files=20):
    r = remote_cfg()
    if not remote_enabled(r) or SYNC["busy"]:
        return
    SYNC["busy"] = True
    try:
        items = pending_items(r)
        SYNC["pending"] = len(items)
        for rel, path, kind in items[:max_files]:
            ok, err = await _curl(r, curl_args(r, "put", rel, path))
            if not ok:
                SYNC["last_error"] = err or "échec de la copie"
                log.warning("Copie distante %s : %s", rel, SYNC["last_error"])
                break
            store.mark_uploaded(rel, r["type"], kind)
            SYNC.update(last_ok=store.now(), last_error="")
            SYNC["pending"] = max(0, SYNC["pending"] - 1)
        days = int(r.get("retention_days") or 30)
        for u in store.uploads_older_than(days)[:50]:
            if u["file"].startswith("coffre-fort/"):
                continue  # le coffre-fort n'est jamais effacé automatiquement
            ok, err = await _curl(r, curl_args(r, "delete", u["file"]))
            if ok or "404" in err or "No such file" in err:
                store.forget_upload(u["file"])
    except Exception:
        log.exception("remote sync")
    finally:
        SYNC["busy"] = False


async def test_remote(r):
    """Écrit puis efface un petit fichier sur la destination : renvoie (ok, message)."""
    if not curl_ok():
        return False, "curl n'est pas disponible dans l'application."
    if not remote_enabled(r):
        return False, "Choisissez un type (S3 ou SFTP) et une adresse."
    tmp = store.DATA / "sentinel-test.txt"
    tmp.write_text(f"SENTINEL {store.now()}\n")
    try:
        ok, err = await _curl(r, curl_args(r, "put", "sentinel-test.txt", tmp))
        if not ok:
            return False, f"Écriture refusée : {err or 'erreur inconnue'}"
        ok, err = await _curl(r, curl_args(r, "delete", "sentinel-test.txt"))
        return True, "Écriture et suppression réussies." if ok else f"Écriture réussie, mais suppression refusée : {err}"
    finally:
        tmp.unlink(missing_ok=True)


# ---------------------------------------------------------------- enregistrement sur mouvement
def motion_windows(camera_id, pre, post, since):
    wins = []
    for i in store.incidents(camera_id=camera_id, day_start=since.isoformat(timespec="seconds"), limit=2000):
        try:
            a = datetime.fromisoformat(i["started_at"]).timestamp() - pre
            b = datetime.fromisoformat(i.get("ended_at") or i["started_at"]).timestamp() + post
        except (TypeError, ValueError):
            continue
        wins.append((a, b))
    return wins


def prune_motion(recording_start, now=None):
    """Mode « sur mouvement » : efface les segments terminés qui ne recoupent aucune détection (± marges)."""
    now = now or time.time()
    st = store.settings().get("storage") or {}
    pre, post = int(st.get("motion_pre", 10)), int(st.get("motion_post", 30))
    removed = 0
    for c in store.cameras():
        if store.record_mode(c) != "motion":
            continue
        since = datetime.now(timezone.utc) - timedelta(hours=30)
        wins = motion_windows(c["id"], pre, post, since)
        for f in store.archive_files(c["id"]):
            start = recording_start(f)
            if not start:
                continue
            try:
                mtime = f.stat().st_mtime
            except OSError:
                continue
            if now - mtime < max(180, post + 60):
                continue  # trop récent : une détection peut encore arriver
            a, b = start.timestamp(), max(start.timestamp() + 1, mtime)
            if not any(w0 < b and w1 > a for w0, w1 in wins):
                f.unlink(missing_ok=True)
                removed += 1
    return removed


# ---------------------------------------------------------------- rotation : écraser les plus anciens
HA_DISK_MIN_FREE = 20  # disque de Home Assistant : toujours au moins 20 % libres, quel que soit le réglage
ROTATION = {"last": None, "removed": 0, "freed": 0}
KEEP_RECENT = 6 * 3600  # la rotation ne touche jamais aux 6 dernières heures


def on_ha_disk(root):
    try:
        return root.stat().st_dev == store.DATA.stat().st_dev
    except OSError:
        return False


def ha_disk_too_full(root):
    """Disque de Home Assistant sous le seuil même après rotation, ou SSD trop usé : SENTINEL suspend son
    enregistrement sur ce disque."""
    if root is None or not on_ha_disk(root):
        return False
    if ssd_worn():
        return True
    try:
        u = shutil.disk_usage(root)
    except OSError:
        return False
    return u.free < min_free_bytes(root, u.total)


WEAR_ALERT = 80  # usure du SSD de Home Assistant (%) au-delà de laquelle SENTINEL n'y enregistre plus


def check_ssd_wear():
    """Alerte (une fois) quand le SSD de Home Assistant s'use : SENTINEL arrête alors d'y enregistrer."""
    from . import ha
    w = ha.disk_wear()
    if w is not None and w >= WEAR_ALERT and not ROTATION.get("wear_alerted"):
        ROTATION["wear_alerted"] = True
        store.event("storage_error", f"Disque de Home Assistant usé à {w:.0f} % : SENTINEL n'y enregistre plus. "
                                     "Branchez un disque USB et prévoyez de remplacer le SSD.")
    return w


def ssd_worn():
    from . import ha
    w = ha.disk_wear()
    return w is not None and w >= WEAR_ALERT


def min_free_bytes(root, total):
    st = store.settings().get("storage") or {}
    pct = max(3, min(50, int(st.get("min_free_percent") or 10)))
    if on_ha_disk(root):
        pct = max(pct, HA_DISK_MIN_FREE)
    return max(total * pct / 100, 2 * 1024 ** 3 if total > 40 * 1024 ** 3 else 0)


def enforce_space(root, now=None):
    """Quand l'espace libre passe sous le seuil, efface les plus anciens segments (toutes caméras confondues)
    jusqu'à repasser au-dessus, avec une petite marge : le disque se remplit puis tourne en boucle.
    Le coffre-fort et les détections ne sont pas dans ce dossier : ils ne sont jamais touchés ici."""
    if root is None or not root.is_dir():
        return 0
    try:
        u = shutil.disk_usage(root)
    except OSError:
        return 0
    floor = min_free_bytes(root, u.total)
    if u.free >= floor:
        return 0
    goal = floor + u.total * 0.03
    now = now or time.time()
    files = []
    for f in root.glob("*/*.mp4"):
        try:
            st = f.stat()
        except OSError:
            continue
        if now - st.st_mtime > KEEP_RECENT:  # on garde toujours les dernières heures (et le segment en cours)
            files.append((f.name, st.st_size, f))
    files.sort(key=lambda x: x[0])  # nom = date de début : du plus ancien au plus récent
    free, removed, freed = u.free, 0, 0
    for _, size, f in files:
        if free >= goal:
            break
        try:
            f.unlink()
        except OSError:
            continue
        free += size
        freed += size
        removed += 1
    if removed:
        ROTATION.update(last=store.now(), removed=ROTATION["removed"] + removed, freed=ROTATION["freed"] + freed)
        store.event("storage_rotation", f"Stockage presque plein ({root}) : {removed} ancien(s) enregistrement(s) "
                                        f"effacé(s), {freed / 1e9:.1f} Go libérés")
        log.info("Rotation %s : %d fichiers, %.1f Go", root, removed, freed / 1e9)
    elif free < floor:
        log.warning("Stockage %s presque plein et rien d'ancien à effacer", root)
    return removed


def enforce_all():
    total = 0
    for root in store.rec_roots():
        try:
            total += enforce_space(root)
        except OSError as exc:
            log.warning("Rotation %s : %s", root, exc)
            if root.is_relative_to(store.PI_SD_MOUNT):
                store.pi_sd_failed(type(exc).__name__)
    return total


# ---------------------------------------------------------------- cartes SD Reolink : écrasement automatique
SD_STATE = {}  # caméra → {"overwrite": True|False|None, "message", "checked"}


def _reolink_call(base, ctx, cmd, param=None, token=None):
    import json as _json
    import urllib.request
    url = f"{base}/api.cgi?cmd={cmd}" + (f"&token={token}" if token else "")
    body = _json.dumps([{"cmd": cmd, "action": 0, "param": param or {}}]).encode()
    req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=8, context=ctx) as r:
        res = _json.loads(r.read().decode("utf-8", "replace"))[0]
    if res.get("code") != 0:
        raise RuntimeError(((res.get("error") or {}).get("detail")) or f"{cmd} refusé")
    return res.get("value") or {}


def reolink_sd_overwrite(c, enable=True):
    """Lit (et active si besoin) l'option « Écraser » de l'enregistrement sur carte SD d'une caméra Reolink,
    par l'API locale de la caméra. Renvoie (état, message)."""
    import ssl
    if not (c.get("ip") and c.get("username") and c.get("password")):
        return None, "Adresse ou identifiants de la caméra manquants"
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE  # certificat auto-signé de la caméra, réseau local
    last = "caméra injoignable"
    for base in (f"https://{c['ip']}", f"http://{c['ip']}"):
        token = None
        try:
            v = _reolink_call(base, ctx, "Login", {"User": {"Version": "0", "userName": c["username"], "password": c["password"]}})
            token = v["Token"]["name"]
            for get, put in (("GetRecV20", "SetRecV20"), ("GetRec", "SetRec")):
                try:
                    rec = _reolink_call(base, ctx, get, {"channel": 0}, token).get("Rec")
                except Exception:
                    continue
                if not isinstance(rec, dict):
                    continue
                if int(rec.get("overwrite", 0)) == 1:
                    return True, "Écrasement automatique actif"
                if not enable:
                    return False, "Écrasement automatique désactivé sur la caméra"
                rec["overwrite"] = 1
                rec.setdefault("channel", 0)
                _reolink_call(base, ctx, put, {"Rec": rec}, token)
                store.event("sd_overwrite", f"Carte SD : écrasement automatique activé sur {c['name']}", c["id"])
                return True, "Écrasement automatique activé par SENTINEL"
            return None, "Réglage d'enregistrement illisible sur cette caméra"
        except Exception as exc:
            last = str(exc)[:160] or type(exc).__name__
        finally:
            if token:
                try:
                    _reolink_call(base, ctx, "Logout", {}, token)
                except Exception:
                    pass
    return None, last


async def check_sd_overwrite():
    st = store.settings().get("storage") or {}
    for c in store.cameras():
        if not (c.get("enabled") and store.is_reolink(c)):
            continue
        ok, msg = await asyncio.to_thread(reolink_sd_overwrite, c, bool(st.get("sd_overwrite", True)))
        SD_STATE[c["id"]] = {"overwrite": ok, "message": msg, "checked": store.now(), "name": c["name"]}


# ---------------------------------------------------------------- archives lisibles par le navigateur
# Les segments sont écrits en MP4 fragmenté (lisible même si l'enregistrement est coupé net), mais sans index :
# pour s'y placer, le navigateur doit parcourir le fichier morceau par morceau, une requête à chaque fois. À travers
# l'ingress de Home Assistant, cela prend plusieurs minutes et l'écran reste noir. Une fois un segment terminé,
# on le réécrit (copie sans réencodage) en MP4 classique avec l'index au début : la lecture démarre aussitôt.
FINALIZE = {"busy": False, "done": 0, "failed": set()}


def is_fragmented(path):
    try:
        with open(path, "rb") as fh:
            head = fh.read(65536)
    except OSError:
        return False
    return b"mvex" in head or (b"moof" in head and b"stco" not in head)


def finalize_segments(limit=6, settle=45):
    """Réécrit au plus `limit` segments terminés (plus récents d'abord) ; garde leur date de modification, qui
    sert d'heure de fin dans la relecture."""
    import os
    import subprocess
    if FINALIZE["busy"] or not shutil.which("ffmpeg"):
        return 0
    FINALIZE["busy"] = True
    done = 0
    try:
        now = time.time()
        todo = []
        for c in store.cameras():
            files = store.archive_files(c["id"])
            if files:  # restes d'une réécriture interrompue
                for old in files[0].parent.glob(".*.mp4.part"):
                    try:
                        if now - old.stat().st_mtime > 600:
                            old.unlink()
                    except OSError:
                        pass
            for i, f in enumerate(files):
                try:
                    st = f.stat()
                except OSError:
                    continue
                # le dernier segment est peut-être encore en cours d'écriture : seulement s'il ne bouge plus depuis 10 min
                if (i == len(files) - 1 and now - st.st_mtime < 600) or now - st.st_mtime < settle or st.st_size == 0 or str(f) in FINALIZE["failed"]:
                    continue
                todo.append((f.name, f, st))
        todo.sort(key=lambda x: x[0], reverse=True)  # les plus récents d'abord : ce sont ceux qu'on relit
        for _, f, st in todo:
            if done >= limit:
                break
            if not is_fragmented(f):
                continue
            tmp = f.with_name("." + f.name + ".part")
            cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(f), "-map", "0:v:0", "-c", "copy",
                   "-movflags", "+faststart", "-f", "mp4", str(tmp)]
            if shutil.which("nice"):
                cmd = ["nice", "-n", "15"] + cmd
            try:
                r = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, timeout=300)
                ok = r.returncode == 0 and tmp.exists() and tmp.stat().st_size > 0
                if ok and f.exists():  # pas effacé entre-temps (rotation, mode mouvement)
                    os.utime(tmp, (st.st_atime, st.st_mtime))
                    os.replace(tmp, f)
                    done += 1
                else:
                    FINALIZE["failed"].add(str(f))
                    log.warning("Segment %s non réécrit : %s", f.name, (r.stderr or b"").decode("utf-8", "replace")[-200:])
            except (OSError, subprocess.TimeoutExpired) as exc:
                FINALIZE["failed"].add(str(f))
                log.warning("Segment %s non réécrit : %s", f.name, type(exc).__name__)
            finally:
                try:
                    tmp.unlink(missing_ok=True)
                except OSError:
                    pass
        FINALIZE["done"] += done
    finally:
        FINALIZE["busy"] = False
    return done

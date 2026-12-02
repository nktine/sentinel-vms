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

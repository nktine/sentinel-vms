"""Moteur SENTINEL : flux en direct, enregistrement, détections, clips, analyse IA, notifications,
vie privée automatique, pilotage TV et maintenance."""
import asyncio
import json
import logging
import os
import re
import shutil
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import quote

from . import ha, motion, storage, store

log = logging.getLogger("sentinel.engine")

PROCESSES = {}           # clé → asyncio.subprocess.Process
LIVE_SEEN = {}           # (caméra, qualité) → dernier accès (monotonic)
LIVE_IDLE_SECONDS = 45
LOCK = asyncio.Lock()
MOTION = {}              # caméra → {"state": "on"/"off", "incident": id, "busy": bool}
PRIVACY_OVERRIDE = {}    # caméra → état de la règle au moment où l'utilisateur a levé le masque
PRIVACY_SEEN = {}        # caméra → dernier état de vie privée connu de SENTINEL (pour repérer un changement manuel)
CATEGORIES = ["personne", "animal", "vehicule", "livraison", "mouvement", "capture", "manuel", "autre"]
LEVELS = ["info", "attention", "alerte"]


# ---------------------------------------------------------------- utilitaires
def ffmpeg_ok():
    return shutil.which("ffmpeg") is not None and shutil.which("ffprobe") is not None


def rtsp_url(c, sub=False):
    user = quote(c["username"] or "", safe="")
    password = quote(c["password"] or "", safe="")
    auth = f"{user}:{password}@" if user or password else ""
    path = (c.get("sub_path") if sub else c.get("rtsp_path")) or c.get("rtsp_path") or "/"
    if not path.startswith("/"):
        path = "/" + path
    return f"rtsp://{auth}{c['ip']}:{int(c['port'])}{path}"


RESTREAM_OK = {"ok": False, "checked": 0.0}


async def check_restream():
    """Vérifie que le relais RTSP go2rtc répond (sinon on garde la connexion directe aux caméras)."""
    from urllib.parse import urlparse
    g = store.settings()["go2rtc"]
    if not g.get("restream") or not g.get("rtsp_base"):
        RESTREAM_OK.update(ok=False, checked=time.monotonic())
        return False
    u = urlparse(g["rtsp_base"])
    try:
        _, w = await asyncio.wait_for(asyncio.open_connection(u.hostname, u.port or 554), timeout=2)
        w.close()
        ok = True
    except (OSError, asyncio.TimeoutError):
        ok = False
    if ok != RESTREAM_OK["ok"]:
        store.event("restream", "Relais go2rtc " + ("disponible" if ok else "injoignable : connexion directe aux caméras"))
    RESTREAM_OK.update(ok=ok, checked=time.monotonic())
    return ok


def capture_url(c, hd=True):
    """Source pour l'enregistrement, les clips et les images : le relais go2rtc de Home Assistant s'il est
    configuré (aucune connexion supplémentaire à la caméra), sinon la caméra directement."""
    g = store.settings()["go2rtc"]
    name = (c.get("go2rtc_hd") if hd else (c.get("go2rtc_sd") or c.get("go2rtc_hd"))) or ""
    if g.get("restream") and name and g.get("rtsp_base") and RESTREAM_OK["ok"]:
        return g["rtsp_base"].rstrip("/") + "/" + quote(name)
    return rtsp_url(c, sub=not hd and bool(c.get("sub_path")))


def playback_urls(c, source, at, hevc_ok=True):
    """Variantes d'URL de relecture Dahua/Imou (carte SD de la caméra ou enregistreur), de la plus courante à la plus rare."""
    if store.is_reolink(c) and (source == "camera" or not int(c.get("nvr_channel") or 0)):
        raise RuntimeError("Les caméras Reolink ne proposent pas la relecture RTSP de leur carte SD : utilisez les "
                           "archives SENTINEL (activez l'enregistrement continu de la caméra).")
    local = at.astimezone(local_tz())
    start = local.strftime("%Y_%m_%d_%H_%M_%S")
    end = (local + timedelta(hours=3)).strftime("%Y_%m_%d_%H_%M_%S")
    if source == "nvr":
        n = store.settings()["nvr"]
        if not n.get("ip"):
            raise RuntimeError("Renseignez l'adresse de l'enregistreur Imou dans Réglages → Stockage.")
        host = f"{quote(n.get('username') or '', safe='')}:{quote(n.get('password') or '', safe='')}@{n['ip']}:{int(n.get('port') or 554)}"
        ch = int(c.get("nvr_channel") or 0) or 1
    else:
        host = f"{quote(c['username'] or '', safe='')}:{quote(c['password'] or '', safe='')}@{c['ip']}:{int(c['port'])}"
        ch = 1
    base = f"rtsp://{host}/cam/playback?channel={ch}"
    main = [f"{base}&starttime={start}&endtime={end}", f"{base}&subtype=0&starttime={start}&endtime={end}", f"{base}&starttime={start}"]
    sub = [f"{base}&subtype=1&starttime={start}&endtime={end}"]
    # navigateur sans H.265 : on tente d'abord le flux secondaire (souvent en H.264, plus léger)
    return sub + main if not hevc_ok else main + sub


def _clean(text):
    return re.sub(r"rtsp://[^@\s/]+@", "rtsp://***@", text or "")


def explain_playback(err, source, c):
    who = "L'enregistreur" if source == "nvr" else "La caméra"
    e = err.lower()
    if "401" in e or "unauthorized" in e:
        return f"{who} refuse les identifiants : vérifiez " + ("ceux de l'enregistreur (Réglages → Stockage)." if source == "nvr" else "le code de sécurité de la caméra.")
    if "connection refused" in e or "timed out" in e or "no route" in e or "timeout" in e:
        return f"{who} ne répond pas en RTSP sur le port 554."
    if "404" in e or "not found" in e or "454" in e or "400" in e or "bad request" in e or "461" in e:
        return f"{who} n'a pas d'enregistrement à cet instant" + (" sur cette voie (vérifiez la voie de la caméra dans Réglages → Caméras)." if source == "nvr" else ", ou ne propose pas la relecture RTSP de sa carte SD.")
    return f"{who} n'a renvoyé aucune vidéo pour cet instant." + (f" ({err[-160:]})" if err else "")


async def playback_codec(url):
    try:
        rc, out = await run(["ffprobe", "-v", "error", "-rtsp_transport", "tcp", "-timeout", "8000000", "-select_streams", "v:0",
                             "-show_entries", "stream=codec_name", "-of", "csv=p=0", "-i", url], 12)
    except asyncio.TimeoutError:
        return ""
    return out.decode("utf-8", "replace").strip().splitlines()[0] if rc == 0 and out.strip() else ""


async def start_playback(c, source, at, hevc_ok=True):
    key = f"pb:{c['id']}"
    outdir = store.LIVE / c["id"] / "pb"
    outdir.mkdir(parents=True, exist_ok=True)
    playlist = outdir / "index.m3u8"
    errlog = outdir / "ffmpeg.log"
    last = ""
    for url in playback_urls(c, source, at, hevc_ok):
        codec = await playback_codec(url) or (c.get("codec") if source == "camera" else "")
        hevc = codec in ("hevc", "h265")
        async with LOCK:
            await stop_process(key)
            for f in outdir.glob("*"):
                if f.is_file():
                    f.unlink(missing_ok=True)
            args = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-rtsp_transport", "tcp", "-timeout", "10000000",
                    "-i", url, "-map", "0:v:0", "-an"]
            if hevc and not hevc_ok:
                # le navigateur ne lit pas le H.265 : conversion en H.264 720p (léger pour le serveur)
                args += ["-c:v", "libx264", "-preset", "ultrafast", "-tune", "zerolatency", "-vf", "scale=-2:720,fps=15",
                         "-g", "30", "-pix_fmt", "yuv420p"]
            else:
                args += ["-c:v", "copy"] + (["-tag:v", "hvc1"] if hevc else [])
            args += ["-f", "hls", "-hls_time", "2", "-hls_list_size", "0", "-hls_segment_type", "fmp4",
                     "-hls_fmp4_init_filename", "init.mp4", "-hls_flags", "append_list+omit_endlist+independent_segments",
                     "-hls_segment_filename", str(outdir / "seg_%06d.m4s"), str(playlist)]
            await start_process(key, args, stderr_path=errlog)
        touch_live(c["id"], "pb")
        for _ in range(100 if hevc and not hevc_ok else 60):
            if playlist.exists() and playlist.stat().st_size > 0:
                return f"media/live/{quote(c['id'])}/pb/index.m3u8"
            if not running(key):
                break
            await asyncio.sleep(0.25)
        await stop_process(key)
        try:
            last = _clean(errlog.read_text(errors="replace").strip().splitlines()[-1])
        except (OSError, IndexError):
            last = last or ""
        log.warning("Relecture %s %s : %s", source, c["id"], last or "aucune image")
        if "401" in last or "unauthorized" in last.lower() or "refused" in last.lower():
            break
    store.event("playback_failed", f"Relecture impossible ({'enregistreur' if source == 'nvr' else 'carte SD'}) : {last or 'aucune image'}", c["id"])
    raise RuntimeError(explain_playback(last, source, c))


async def start_reolink_playback(c, at, hevc_ok=True, browser_direct=False):
    """Relecture de la carte SD d'une caméra Reolink, via l'intégration Reolink de Home Assistant (la caméra ne
    propose pas la relecture RTSP). Lit l'enregistrement qui couvre l'instant demandé, ou le suivant de la journée.
    Renvoie (url HLS, début réel de la lecture, début de l'enregistrement suivant ou None)."""
    tz = local_tz()
    t = at.astimezone(tz)
    try:
        files = await ha.reolink_sd_files(c, t.date(), tz)
    except ha.HAError as exc:
        raise RuntimeError(str(exc))
    pick = next((f for f in files if f["start"] <= t < f["end"]), None) or next((f for f in files if f["start"] > t), None)
    if not pick:
        raise RuntimeError("Aucun enregistrement sur la carte SD de la caméra à partir de cet instant "
                           "(réglez l'enregistrement continu dans l'appli Reolink pour couvrir toute la journée).")
    offset = max(0.0, (t - pick["start"]).total_seconds())
    later = [f for f in files if f["start"] >= pick["end"] - timedelta(seconds=2) and f is not pick]
    nxt = later[0]["start"] if later else None
    hevc = (c.get("codec") or "") in ("hevc", "h265")
    if browser_direct and (hevc_ok or not hevc):
        # Home Assistant fournit déjà un flux HLS de l'enregistrement (/api/reolink/hls/…) : le navigateur le lit
        # directement, sans passer par FFmpeg sur le Pi. Le début renvoyé est celui du fichier ; le navigateur
        # se place ensuite à `offset` secondes.
        try:
            url, mime = await ha.resolve_media(pick["id"])
        except ha.HAError as exc:
            raise RuntimeError(str(exc))
        if "mpegurl" in mime.lower() or url.split("?", 1)[0].endswith(".m3u8"):
            return {"url": url, "start": pick["start"], "next": nxt, "offset": offset, "direct": True}
    try:
        sources = await ha.media_sources(pick["id"])
    except ha.HAError as exc:
        raise RuntimeError(str(exc))
    key = f"pb:{c['id']}"
    outdir = store.LIVE / c["id"] / "pb"
    outdir.mkdir(parents=True, exist_ok=True)
    playlist = outdir / "index.m3u8"
    errlog = outdir / "ffmpeg.log"
    last = ""
    errors = []
    for src, header in sources:
        async with LOCK:
            await stop_process(key)
            for f in outdir.glob("*"):
                if f.is_file():
                    f.unlink(missing_ok=True)
            args = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-rw_timeout", "15000000"]
            if header:
                args += ["-headers", header]
            if offset > 1:
                args += ["-ss", f"{offset:.1f}"]
            args += ["-i", src, "-map", "0:v:0", "-an"]
            if hevc and not hevc_ok:
                args += ["-c:v", "libx264", "-preset", "ultrafast", "-tune", "zerolatency", "-vf", "scale=-2:720,fps=15",
                         "-g", "30", "-pix_fmt", "yuv420p"]
            else:
                args += ["-c:v", "copy"] + (["-tag:v", "hvc1"] if hevc else [])
            args += ["-f", "hls", "-hls_time", "2", "-hls_list_size", "0", "-hls_segment_type", "fmp4", "-hls_playlist_type", "event",
                     "-hls_fmp4_init_filename", "init.mp4", "-hls_flags", "independent_segments",
                     "-hls_segment_filename", str(outdir / "seg_%06d.m4s"), str(playlist)]
            await start_process(key, args, stderr_path=errlog)
        touch_live(c["id"], "pb")
        for _ in range(120):
            if playlist.exists() and playlist.stat().st_size > 0:
                start = pick["start"] + timedelta(seconds=offset if offset > 1 else 0)
                return {"url": f"media/live/{quote(c['id'])}/pb/index.m3u8", "start": start, "next": nxt, "offset": 0,
                        "direct": False}
            if not running(key):
                break
            await asyncio.sleep(0.25)
        await stop_process(key)
        try:
            last = errlog.read_text(errors="replace").strip().splitlines()[-1]
        except (OSError, IndexError):
            last = last or ""
        last = re.sub(r"authSig=[^&\s]+", "authSig=***", last.replace(ha.TOKEN, "***") if ha.TOKEN else last)
        if last:
            errors.append(last)
    last = " / ".join(dict.fromkeys(errors)) or last  # toutes les erreurs, pas seulement la dernière tentative
    last = last.replace(ha.TOKEN, "***") if ha.TOKEN else last
    log.warning("Relecture carte SD Reolink %s : %s", c["id"], last or "aucune image")
    store.event("playback_failed", f"Relecture impossible (carte SD via Home Assistant) : {last or 'aucune image'}", c["id"])
    raise RuntimeError("La carte SD n'a renvoyé aucune vidéo pour cet instant." + (f" ({last[-160:]})" if last else ""))


def is_masked(c):
    ent = c["ha_map"].get("privacy")
    if ent and ha.state(ent):
        return ha.value(ent) == "on"
    return bool(c.get("privacy_local"))


def running(key):
    p = PROCESSES.get(key)
    return p is not None and p.returncode is None


async def stop_process(key):
    proc = PROCESSES.pop(key, None)
    if proc and proc.returncode is None:
        proc.terminate()
        try:
            await asyncio.wait_for(proc.wait(), timeout=4)
        except asyncio.TimeoutError:
            proc.kill()
            await proc.wait()


async def start_process(key, args, stderr_path=None):
    await stop_process(key)
    err = open(stderr_path, "wb") if stderr_path else asyncio.subprocess.DEVNULL
    try:
        proc = await asyncio.create_subprocess_exec(*args, stdout=asyncio.subprocess.DEVNULL, stderr=err)
    finally:
        if stderr_path:
            err.close()
    PROCESSES[key] = proc
    return proc


async def run(args, timeout, with_err=False):
    proc = await asyncio.create_subprocess_exec(*args, stdout=asyncio.subprocess.PIPE,
                                                stderr=asyncio.subprocess.PIPE if with_err else asyncio.subprocess.DEVNULL)
    try:
        out, err = await asyncio.wait_for(proc.communicate(), timeout=timeout)
    except asyncio.TimeoutError:
        proc.kill()
        await proc.wait()
        raise
    return (proc.returncode, out, err or b"") if with_err else (proc.returncode, out)


def probe_url(c, sub=False):
    """Test de connexion : par le relais go2rtc quand il est configuré (aucune connexion de plus à la caméra ;
    les Reolink en acceptent peu), sinon directement sur la caméra."""
    g = store.settings()["go2rtc"]
    name = c.get("go2rtc_sd") if sub else c.get("go2rtc_hd")
    if name and g.get("rtsp_base") and (RESTREAM_OK["ok"] or not c.get("password")):
        return g["rtsp_base"].rstrip("/") + "/" + quote(name)
    return rtsp_url(c, sub)


async def probe(c, sub=False, timeout=8):
    rc, out = await run(["ffprobe", "-v", "error", "-rtsp_transport", "tcp", "-select_streams", "v:0",
                         "-show_entries", "stream=codec_name,width,height", "-of", "json",
                         "-i", probe_url(c, sub)], timeout)
    if rc != 0:
        return None
    stream = (json.loads(out.decode("utf-8", "replace")).get("streams") or [{}])[0]
    info = {"codec": stream.get("codec_name") or "", "width": stream.get("width"), "height": stream.get("height")}
    store.update_camera(c["id"], {"sub_codec" if sub else "codec": info["codec"]})
    return info


# ---------------------------------------------------------------- direct
def live_dir(camera_id, quality):
    return store.LIVE / camera_id / quality


def touch_live(camera_id, quality):
    LIVE_SEEN[(camera_id, quality)] = time.monotonic()


async def start_live(c, quality):
    """Démarre (ou réutilise) le flux HLS d'une caméra. Une seule session HD par caméra."""
    quality = "sd" if quality == "sd" else "hd"
    key = f"live:{c['id']}:{quality}"
    playlist = live_dir(c["id"], quality) / "index.m3u8"
    touch_live(c["id"], quality)
    async with LOCK:
        if not running(key):
            outdir = live_dir(c["id"], quality)
            outdir.mkdir(parents=True, exist_ok=True)
            for f in outdir.glob("*"):
                if f.is_file():
                    f.unlink(missing_ok=True)
            sub = quality == "sd" and bool(c.get("sub_path"))
            codec = (c.get("sub_codec") if sub else c.get("codec")) or ""
            args = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-fflags", "nobuffer",
                    "-rtsp_transport", "tcp", "-i", capture_url(c, hd=not sub),
                    "-map", "0:v:0", "-an", "-c:v", "copy"]
            if codec in ("hevc", "h265"):
                args += ["-tag:v", "hvc1"]  # lecture H.265 dans Safari / Chrome (MSE)
            args += ["-f", "hls", "-hls_time", "1", "-hls_list_size", "6",
                     "-hls_segment_type", "fmp4", "-hls_fmp4_init_filename", "init.mp4",
                     "-hls_flags", "delete_segments+append_list+omit_endlist+independent_segments",
                     "-hls_segment_filename", str(outdir / "seg_%06d.m4s"), str(playlist)]
            await start_process(key, args)
            store.event("stream_started", f"Flux {quality.upper()} démarré : {c['name']}", c["id"])
    # attendre la première liste de lecture pour une première image rapide
    for _ in range(60):
        if playlist.exists() and playlist.stat().st_size > 0:
            return f"media/live/{quote(c['id'])}/{quality}/index.m3u8"
        if not running(key):
            break
        await asyncio.sleep(0.25)
    await stop_live(c["id"], quality)
    raise RuntimeError(connection_hint(c))


def connection_hint(c):
    """Explication lisible quand une caméra ne répond pas."""
    if int(c.get("port") or 554) == 37777:
        return "Le port 37777 est celui de l'appli Imou : le flux vidéo utilise le port RTSP 554 (Réglages → Caméras)."
    ent = c["ha_map"].get("privacy")
    if ent and ha.value(ent) == "on":
        return "La caméra est en mode confidentialité : levez le masque pour voir l'image."
    if store.is_reolink(c):
        return ("La caméra Reolink ne répond pas en RTSP. Vérifiez son adresse IP, son mot de passe (dans go2rtc.yaml "
                "si elle passe par go2rtc) et que le RTSP est activé (appli Reolink → Réglages → Réseau → Avancé → Ports).")
    return ("La caméra ne répond pas en RTSP. Vérifiez l'adresse IP, le code de sécurité Imou "
            "(mot de passe) et que la caméra est allumée.")


async def stop_live(camera_id, quality=None):
    for q in ([quality] if quality else ["hd", "sd"]):
        await stop_process(f"live:{camera_id}:{q}")
        LIVE_SEEN.pop((camera_id, q), None)


async def reap_live():
    cams = {c["id"]: c for c in store.cameras()}
    for key in [k for k in PROCESSES if k.startswith("pb:")]:
        cid = key.split(":", 1)[1]
        if time.monotonic() - LIVE_SEEN.get((cid, "pb"), 0) > LIVE_IDLE_SECONDS:
            await stop_process(key)
    for key in [k for k in PROCESSES if k.startswith("live:")]:
        _, cid, q = key.split(":")
        c = cams.get(cid)
        keep = c and q == "sd" and c.get("preload_sd") and c.get("enabled") and not is_masked(c)
        idle = time.monotonic() - LIVE_SEEN.get((cid, q), 0) > LIVE_IDLE_SECONDS
        if not c or (c and is_masked(c)) or (idle and not keep):
            await stop_live(cid, q)
    for c in cams.values():  # préchauffage des flux SD
        if c.get("preload_sd") and c.get("enabled") and store.configured(c) and not is_masked(c) \
                and not running(f"live:{c['id']}:sd"):
            try:
                await start_live(c, "sd")
            except Exception as exc:
                log.debug("preload failed %s: %s", c["id"], exc)


# ---------------------------------------------------------------- enregistrement continu
async def start_recording(c, quiet=False):
    if not ffmpeg_ok():
        return
    root = store.rec_target()["root"]
    if root is None:
        return  # pas de disque : ce sont les cartes SD des caméras qui enregistrent
    try:
        await asyncio.to_thread(storage.enforce_space, root)
        outdir = root / c["id"]
        outdir.mkdir(parents=True, exist_ok=True)
    except OSError as exc:
        if root.is_relative_to(store.PI_SD_MOUNT):
            store.pi_sd_failed(type(exc).__name__)
        raise
    args = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-rtsp_transport", "tcp", "-i", capture_url(c, hd=True),
            "-map", "0:v:0", "-an", "-c:v", "copy", "-f", "segment",
            "-segment_time", "60" if store.record_mode(c) == "motion" else "300",
            "-segment_atclocktime", "1", "-reset_timestamps", "1", "-strftime", "1",
            "-segment_format", "mp4", "-segment_format_options", "movflags=+frag_keyframe+empty_moov+default_base_moof",
            str(outdir / "%Y-%m-%d_%H-%M-%S.mp4")]
    await start_process("record:" + c["id"], args)
    REC_MODE[c["id"]] = store.record_mode(c)
    REC_ROOT[c["id"]] = root
    if not quiet:
        store.event("recording_started", f"Enregistrement continu actif : {c['name']}", c["id"])


REC_RETRY = {}  # caméra → {"fails", "next", "started"} : nouvelles tentatives espacées si la caméra ne répond pas
REC_MODE = {}   # caméra → mode avec lequel l'enregistrement tourne (continu : segments de 5 min, mouvement : 1 min)
HA_DISK_FULL = {"on": False}
REC_ROOT = {}   # caméra → dossier où l'enregistrement écrit (disque USB, dossier, disque local)


async def reconcile_recordings():
    now_m = time.monotonic()
    root = (await asyncio.to_thread(store.rec_target))["root"]
    if root is not None and await asyncio.to_thread(storage.ha_disk_too_full, root):
        if not HA_DISK_FULL["on"]:
            store.event("recording_stopped", "Disque de Home Assistant presque plein ou usé : enregistrement continu "
                                             "suspendu sur ce disque")
        HA_DISK_FULL["on"] = True
        root = None
    else:
        HA_DISK_FULL["on"] = False
    for c in store.cameras():
        key = "record:" + c["id"]
        mode = store.record_mode(c)
        want = c["enabled"] and mode != "off" and store.configured(c) and not is_masked(c) and root is not None
        if want and running(key) and (REC_MODE.get(c["id"]) not in (None, mode) or REC_ROOT.get(c["id"]) not in (None, root)):
            await stop_process(key)  # le mode ou le disque a changé : on relance au bon endroit
        r = REC_RETRY.setdefault(c["id"], {"fails": 0, "next": 0.0, "started": 0.0})
        if want and running(key):
            if r["fails"] and now_m - r["started"] > 120:
                r["fails"] = 0
                store.event("recording_started", f"Enregistrement continu rétabli : {c['name']}", c["id"])
            continue
        if want:
            if r["started"]:  # il tournait et s'est arrêté
                r["fails"] = r["fails"] + 1 if now_m - r["started"] < 120 else 0
                r["started"] = 0.0
                r["next"] = now_m + (min(600, 15 * 2 ** min(r["fails"], 6)) if r["fails"] else 0)
                if r["fails"] == 1:
                    store.event("recording_stopped", f"Enregistrement interrompu : {c['name']} ne répond pas, nouvelles tentatives espacées (jusqu'à 10 min)", c["id"])
            if now_m < r["next"]:
                continue
            try:
                await start_recording(c, quiet=r["fails"] > 0)
                r["started"] = now_m
            except Exception as exc:
                log.warning("Recording start failed for %s: %s", c["id"], type(exc).__name__)
        elif key in PROCESSES:
            await stop_process(key)
            REC_RETRY.pop(c["id"], None)


# ---------------------------------------------------------------- captures et clips
def _source(c):
    """Entrée ffmpeg pour une capture : le flux SD local s'il tourne déjà (pas de connexion de plus
    à la caméra, et ~2 s d'images avant le mouvement), sinon le sous-flux RTSP."""
    playlist = live_dir(c["id"], "sd") / "index.m3u8"
    if running(f"live:{c['id']}:sd") and playlist.exists():
        return ["-live_start_index", "-3", "-i", str(playlist)]
    return ["-rtsp_transport", "tcp", "-i", capture_url(c, hd=False)]


async def capture_frames(c, count=3, spacing=1.5, hd=False):
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S_%f")
    pattern = store.EVENT_MEDIA / f"{c['id']}_{stamp}_%d.jpg"
    src = ["-rtsp_transport", "tcp", "-i", capture_url(c, hd=True)] if hd else _source(c)
    args = ["ffmpeg", "-hide_banner", "-loglevel", "error", *src, "-an",
            "-vf", f"fps=1/{spacing}", "-frames:v", str(count), "-q:v", "3", "-y", str(pattern)]
    try:
        await run(args, timeout=12 + count * spacing)
    except asyncio.TimeoutError:
        pass
    files = [store.EVENT_MEDIA / f"{c['id']}_{stamp}_{i}.jpg" for i in range(1, count + 1)]
    return [f.name for f in files if f.exists() and f.stat().st_size > 1000]


def _source_hd(c):
    """Flux HD : la session HD locale si elle tourne déjà, sinon le flux principal RTSP."""
    playlist = live_dir(c["id"], "hd") / "index.m3u8"
    if running(f"live:{c['id']}:hd") and playlist.exists():
        return ["-live_start_index", "-3", "-i", str(playlist)]
    return ["-rtsp_transport", "tcp", "-i", capture_url(c, hd=True)]


async def record_clip(c, seconds, hd=None):
    if hd is None:
        hd = store.settings().get("clip_quality", "hd") == "hd"
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    target = store.EVENT_MEDIA / f"{c['id']}_{stamp}.mp4"
    args = ["ffmpeg", "-hide_banner", "-loglevel", "error", *(_source_hd(c) if hd else _source(c)), "-map", "0:v:0", "-an",
            "-c:v", "copy", "-t", str(seconds), "-movflags", "+faststart", "-y", str(target)]
    codec = c.get("codec") if hd else (c.get("sub_codec") or c.get("codec"))
    if codec in ("hevc", "h265"):
        args[-2:-2] = ["-tag:v", "hvc1"]
    try:
        await run(args, timeout=seconds + 25)
    except asyncio.TimeoutError:
        pass
    if target.exists() and target.stat().st_size > 10000:
        return target.name
    target.unlink(missing_ok=True)
    if hd:  # repli sur le flux léger si la caméra refuse une connexion HD de plus
        return await record_clip(c, seconds, hd=False)
    return None


# ---------------------------------------------------------------- contexte et analyse IA
def presence_context(cfg):
    people = [p for p in cfg["presence"]["people"] if ha.valid_entity(p)]
    home = [ha.friendly(p) for p in people if ha.value(p) in ("home", "on")]
    guest = cfg["presence"]["guest_entity"]
    alarm = cfg["presence"]["alarm_entity"]
    sun = ha.value("sun.sun")
    return {
        "people_known": bool(people),
        "home": home,
        "absent": bool(people) and not home,
        "all_home": bool(people) and len(home) == len(people),
        "guests": ha.value(guest) == "on" if guest else False,
        "alarm": ha.value(alarm) if alarm else None,
        "night": sun == "below_horizon" if sun else (datetime.now().hour >= 22 or datetime.now().hour < 7),
    }


def should_analyse(cfg, ctx):
    if cfg.get("vigilance"):
        return True
    mode = cfg["analysis"]["mode"]
    if mode == "always":
        return True
    if mode == "off":
        return False
    return ctx["absent"] or ctx["night"] or (ctx["alarm"] not in (None, "disarmed"))


STRUCTURE = {
    "personne": {"description": "Une personne est-elle visible ?", "required": True, "selector": {"boolean": {}}},
    "nombre": {"description": "Nombre de personnes visibles", "required": True,
               "selector": {"number": {"min": 0, "max": 20, "mode": "box"}}},
    "categorie": {"description": "Catégorie principale", "required": True,
                  "selector": {"select": {"options": ["personne", "animal", "vehicule", "livraison", "mouvement", "autre"]}}},
    "action": {"description": "Ce que fait le sujet principal, en quelques mots", "required": True, "selector": {"text": {}}},
    "visage": {"description": "Un visage est-il visible ?", "required": True, "selector": {"boolean": {}}},
    "objets": {"description": "Objets notables (colis, sac, outil…), séparés par des virgules", "selector": {"text": {}}},
    "niveau": {"description": "info = normal, attention = inhabituel, alerte = intrusion ou danger probable",
               "required": True, "selector": {"select": {"options": LEVELS}}},
    "raison": {"description": "Pourquoi ce niveau, en une phrase", "required": True, "selector": {"text": {}}},
    "description": {"description": "Résumé de 15 mots maximum", "required": True, "selector": {"text": {}}},
    "detail": {"description": "Description détaillée de 2 à 4 phrases", "required": True, "selector": {"text": {}}},
    # signalement : sert à la recherche (« personne avec un pull bleu »)
    "signalement": {"description": "Pour chaque personne visible, une ligne : vêtement du haut et sa couleur, "
                                   "bas et couleur, chaussures, couvre-chef, lunettes, sac ou objet porté, corpulence, "
                                   "cheveux. Ex. « pull bleu marine à capuche, jean noir, baskets blanches, casquette "
                                   "rouge, sac à dos ». Vide si personne.", "selector": {"text": {}}},
    "vehicule": {"description": "Véhicules visibles : type, couleur, marque ou logo lisible (ex. « camionnette "
                                "blanche La Poste »). Vide sinon.", "selector": {"text": {}}},
    "couleurs_fiables": {"description": "Les couleurs sont-elles fiables ? Faux pour une image infrarouge "
                                        "noir et blanc (vision de nuit).", "selector": {"boolean": {}}},
}
SEARCH_FIELDS = ("signalement", "vehicule", "couleurs_fiables")


def _instructions(c, ctx, at=None):
    if at:
        return " ".join([
            f"Tu décris a posteriori une détection de la caméra « {c['name']} »"
            f" ({c.get('location') or 'emplacement non précisé'}), du {at.strftime('%d/%m/%Y à %H:%M')}.",
            f"Décor habituel de la scène : {c['decor']}." if c.get("decor") else "",
            "Réponds en français, de façon factuelle, sans inventer de détail. Le signalement des personnes",
            "(vêtements et couleurs) et des véhicules doit être précis : il sert à retrouver cette détection par une recherche.",
        ])
    when = datetime.now().strftime("%A %d %B %Y, %H:%M")
    parts = [
        f"Tu analyses une détection de la caméra « {c['name']} » ({c.get('location') or 'emplacement non précisé'}).",
        f"Date et heure : {when}. {'Il fait nuit.' if ctx['night'] else 'Il fait jour.'}",
        ("Personne n'est à la maison." if ctx["absent"] else
         f"À la maison : {', '.join(ctx['home'])}." if ctx["home"] else "Présence inconnue."),
        "Des invités sont attendus ou présents." if ctx["guests"] else "",
        f"État de l'alarme : {ctx['alarm']}." if ctx["alarm"] else "",
        f"Décor habituel de la scène : {c['decor']}." if c.get("decor") else "",
        "Les images sont prises à environ 1,5 seconde d'intervalle. Réponds en français, de façon factuelle,",
        "sans inventer de détail. Les occupants qui vivent ici et se comportent normalement relèvent du niveau info.",
        "Le signalement des personnes (vêtements et couleurs) et des véhicules doit être précis : il sert à",
        "retrouver plus tard cette détection par une recherche.",
    ]
    return " ".join(p for p in parts if p)


def _to_ha_media(files):
    """Copie les images dans /media/sentinel pour les transmettre à l'IA (media-source)."""
    out = []
    try:
        (store.HA_MEDIA / "ia").mkdir(parents=True, exist_ok=True)
        for f in files:
            dst = store.HA_MEDIA / "ia" / f
            shutil.copyfile(store.EVENT_MEDIA / f, dst)
            out.append({"media_content_id": f"media-source://media_source/local/sentinel/ia/{f}",
                        "media_content_type": "image/jpeg"})
    except OSError as exc:
        log.warning("Copie vers /media impossible : %s", exc)
    return out


def _cleanup_ha_media(files):
    for f in files:
        (store.HA_MEDIA / "ia" / f).unlink(missing_ok=True)


async def analyse(incident_id, reindex=False):
    """Analyse IA d'un incident. reindex=True : complète seulement le signalement (recherche) d'une ancienne
    détection, à partir de ses captures, sans toucher à son niveau, sa catégorie ni son résumé."""
    inc = store.incident(incident_id)
    if not inc:
        return None
    c = store.camera(inc["camera_id"])
    cfg = store.settings()
    if not c or (is_masked(c) and not reindex):
        return None
    images = [m["file"] for m in inc["media"] if m["kind"] == "snapshot"][: max(1, int(cfg["analysis"]["images"]))]
    if reindex:
        images = [f for f in images if (store.EVENT_MEDIA / f).exists()]
        if not images or not ha.available():
            return None
    if not images:
        images = await capture_frames(c, count=int(cfg["analysis"]["images"]))
        for f in images:
            store.add_media(incident_id, "snapshot", f)
    if not images or not ha.available():
        store.update_incident(incident_id, analysis_state="unavailable")
        return None
    if not reindex:
        store.update_incident(incident_id, analysis_state="running")
    await ha.refresh_states()
    ctx = presence_context(cfg)
    at = datetime.fromisoformat(inc["started_at"]).astimezone(local_tz()) if reindex else None
    attachments = _to_ha_media(images)
    if not attachments:
        if not reindex:
            store.update_incident(incident_id, analysis_state="failed")
        return None
    started = time.monotonic()
    result, engine = None, ""
    try:
        for ent in [e for e in cfg["analysis"]["engines"] if ha.valid_entity(e, {"ai_task"})]:
            try:
                resp = await ha.call("ai_task", "generate_data", {
                    "task_name": f"SENTINEL {c['name']}", "entity_id": ent,
                    "instructions": _instructions(c, ctx, at), "structure": STRUCTURE, "attachments": attachments,
                }, response=True, timeout=45)
                data = (resp or {}).get("data") if isinstance(resp, dict) else None
                if isinstance(data, dict) and data.get("description"):
                    result, engine = data, ent
                    break
            except ha.HAError as exc:
                log.warning("Analyse IA (%s) : %s", ent, exc)
    finally:
        _cleanup_ha_media(images)
    if not result:
        if not reindex:
            store.update_incident(incident_id, analysis_state="failed")
        return None
    if reindex:
        merged = dict(inc.get("analysis") or {})
        if not merged:  # détection jamais analysée : on garde tout, sauf le niveau
            merged = {k: v for k, v in result.items() if k not in ("niveau", "raison")}
        merged.update({k: result.get(k, "") for k in SEARCH_FIELDS})
        merged["indexe_le"] = store.now()
        store.update_incident(incident_id, analysis=merged, analysis_state="done",
                              **({} if inc.get("analysis") else {"engine": engine,
                                 "summary": str(result.get("description", ""))[:200] or inc.get("summary", "")}))
        return merged
    category = result.get("categorie") if result.get("categorie") in CATEGORIES else "mouvement"
    if result.get("personne") and category in ("mouvement", "autre"):
        category = "personne"
    level = result.get("niveau") if result.get("niveau") in LEVELS else "info"
    result["duree_s"] = round(time.monotonic() - started, 1)
    result["images"] = len(images)
    store.update_incident(incident_id, analysis=result, engine=engine, category=category, level=level,
                          summary=str(result.get("description", ""))[:200], analysis_state="done")
    return result


# ---------------------------------------------------------------- notifications
async def notify(incident_id, ctx):
    cfg = store.settings()
    mode = cfg["notify"]["mode"]
    services = [s for s in cfg["notify"]["services"] if ha.valid_entity(s, {"notify"})]
    inc = store.incident(incident_id)
    if (mode == "off" and not cfg.get("vigilance")) or not services or not inc:
        return
    level = inc["level"]
    if mode != "always" and not cfg.get("vigilance") and not (ctx["absent"] or ctx["night"] or level == "alerte"):
        return
    c = store.camera(inc["camera_id"]) or {"name": inc["camera_id"]}
    a = inc.get("analysis") or {}
    n = a.get("nombre") or 0
    title = ("🚨 Alerte" if level == "alerte" else f"⚠️ {n} personne{'s' if n > 1 else ''}" if n else "Mouvement") \
        + f" · {c['name']}"
    message = a.get("detail") or inc.get("summary") or "Mouvement détecté."
    if level == "alerte" and a.get("raison"):
        message += f" ({a['raison']})"
    data = {"tag": f"sentinel-{inc['camera_id']}", "group": "sentinel"}
    snap = next((m["file"] for m in inc["media"] if m["kind"] == "snapshot"), None)
    if snap:
        try:
            (store.HA_MEDIA / "notifications").mkdir(parents=True, exist_ok=True)
            shutil.copyfile(store.EVENT_MEDIA / snap, store.HA_MEDIA / "notifications" / snap)
            data["image"] = f"/media/local/sentinel/notifications/{snap}"
        except OSError:
            pass
    if level == "alerte":
        data["push"] = {"interruption-level": "time-sensitive"}
    for s in services:
        try:
            await ha.call("notify", s.split(".", 1)[1], {"title": title, "message": message, "data": data})
        except ha.HAError as exc:
            log.warning("Notification %s : %s", s, exc)


# ---------------------------------------------------------------- détections
async def handle_motion(c, summary=None):
    """Nouveau mouvement : regroupe dans l'incident en cours ou en ouvre un, capture, clip, IA, notification.
    summary : texte de SENTINEL (détection intégrée : « Passage : Portail »…), sinon « Mouvement détecté »."""
    st = MOTION.setdefault(c["id"], {})
    if st.get("busy"):
        if st.get("incident"):
            store.update_incident(st["incident"], last_motion_at=store.now(), ended_at=store.now())
            if summary and summary.startswith("Passage"):
                inc = store.incident(st["incident"])
                if inc and inc["analysis_state"] == "none":
                    store.update_incident(st["incident"], summary=summary)
        return
    st["busy"] = True
    try:
        cfg = store.settings()
        gap = int(cfg["incident_gap_seconds"])
        last = store.incidents(camera_id=c["id"], limit=1)
        reuse = None
        if last and last[0]["source"] == "motion" and last[0].get("last_motion_at"):
            age = datetime.now(timezone.utc) - datetime.fromisoformat(last[0]["last_motion_at"])
            if age.total_seconds() <= gap:
                reuse = last[0]["id"]
        motion_ent = c["ha_map"].get("motion") or ""
        category = "personne" if any(w in motion_ent for w in ("human", "humain", "personne")) else "mouvement"
        iid = reuse or store.create_incident(c["id"], category=category, summary=summary or "Mouvement détecté")
        if reuse and summary and summary.startswith("Passage") and (store.incident(reuse) or {}).get("analysis_state") == "none":
            store.update_incident(reuse, summary=summary)
        st["incident"] = iid
        store.update_incident(iid, last_motion_at=store.now(), ended_at=store.now())
        frames_task = asyncio.create_task(capture_frames(c, count=int(cfg["analysis"]["images"])))
        clip_task = asyncio.create_task(record_clip(c, int(cfg["clip_seconds"])))
        frames = await frames_task
        for f in frames:
            store.add_media(iid, "snapshot", f)
        await ha.refresh_states()
        ctx = presence_context(cfg)
        inc = store.incident(iid)
        if cfg["automations"]["detection"] and (not reuse or (inc and inc["analysis_state"] in ("none", "failed", "unavailable"))):
            if should_analyse(cfg, ctx):
                await analyse(iid)
            if not reuse:
                await notify(iid, ctx)
        clip = await clip_task
        if clip:
            store.add_media(iid, "clip", clip, duration=int(cfg["clip_seconds"]))
        store.update_incident(iid, ended_at=store.now())
    except Exception:
        log.exception("Motion handling failed for %s", c["id"])
    finally:
        st["busy"] = False


async def manual_clip(c, seconds=30):
    iid = store.create_incident(c["id"], category="manuel", summary="Enregistrement manuel", source="manual")
    frames = await capture_frames(c, count=1)
    for f in frames:
        store.add_media(iid, "snapshot", f)
    clip = await record_clip(c, seconds)
    if clip:
        store.add_media(iid, "clip", clip, duration=seconds)
    store.update_incident(iid, ended_at=store.now())
    return iid


async def _detect_motion(c, summary):
    if not is_masked(c) and c["enabled"]:
        await handle_motion(c, summary)


async def _detect_state(c, active):
    """Publie l'état de la détection intégrée dans Home Assistant (binary_sensor.sentinel_<caméra>_mouvement),
    pour s'en servir dans des automatisations. Sans effet si Home Assistant n'est pas joignable."""
    if not ha.available():
        return
    ent = "binary_sensor.sentinel_" + re.sub(r"[^a-z0-9_]", "_", c["id"].lower()) + "_mouvement"
    try:
        await ha.request("POST", "/states/" + ent, {"state": "on" if active else "off", "attributes": {
            "friendly_name": f"SENTINEL {c['name']} mouvement", "device_class": "motion"}})
    except ha.HAError:
        pass


motion.ON_MOTION = _detect_motion
motion.ON_STATE = _detect_state


async def reconcile_detection():
    wanted = {}
    for c in store.cameras():
        if c["enabled"] and store.configured(c) and store.detect_cfg(c)["enabled"] and not is_masked(c):
            wanted[c["id"]] = capture_url(c, hd=False)
    await motion.reconcile(wanted)


FRAME_CACHE = {}  # caméra → (monotonic, octets jpeg)


async def grab_frame(c):
    """Une image JPEG de la caméra (pour dessiner les zones), gardée 20 s."""
    hit = FRAME_CACHE.get(c["id"])
    if hit and time.monotonic() - hit[0] < 20:
        return hit[1]
    args = ["ffmpeg", "-hide_banner", "-loglevel", "error", *_source(c), "-an", "-frames:v", "1",
            "-vf", "scale=960:-2", "-q:v", "4", "-f", "image2", "-c:v", "mjpeg", "pipe:1"]
    proc = await asyncio.create_subprocess_exec(*args, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.DEVNULL)
    try:
        out, _ = await asyncio.wait_for(proc.communicate(), 15)
    except asyncio.TimeoutError:
        proc.kill()
        return None
    if len(out) < 1000:
        return None
    FRAME_CACHE[c["id"]] = (time.monotonic(), out)
    return out


async def watch_motion():
    for c in store.cameras():
        ent = c["ha_map"].get("motion")
        if not ent or not c["enabled"] or not store.configured(c):
            continue
        cur = ha.value(ent)
        st = MOTION.setdefault(c["id"], {})
        prev = st.get("state")
        st["state"] = cur
        if prev is not None and prev != "on" and cur == "on" and not is_masked(c):
            asyncio.create_task(handle_motion(c))


# ---------------------------------------------------------------- vie privée automatique
def privacy_rule(cfg):
    """Masque quand tous les occupants sont présents, sauf en veille de nuit (tous présents, téléphones en
    charge, soleil couché, TV éteinte depuis N minutes) : la caméra surveille alors pendant le sommeil."""
    p = cfg["privacy"]
    ctx = presence_context(cfg)
    if cfg.get("vigilance"):
        return False  # mode vigilance : les caméras surveillent même quand on est là
    if not ctx["people_known"]:
        return None
    night_ent = p.get("night_entity") or ""
    if night_ent and ha.value(night_ent) == "on":
        return False  # « mode nuit caméra » forcé : la caméra surveille
    someone = bool(ctx["home"]) or ctx["guests"]
    present = someone if p.get("when") == "any" else ctx["all_home"]
    night_watch = False
    if p["night_watch"] and ctx["all_home"]:
        phones = [e for e in p["phones"] if ha.valid_entity(e)]
        charging = bool(phones) and all(str(ha.value(e, "")).lower() in ("on", "charging", "true", "en charge", "full")
                                        for e in phones)
        sun_down = ha.value("sun.sun") == "below_horizon"
        tv = cfg["tv"]["media_player"]
        tv_off = True
        if tv and ha.state(tv):
            s = ha.state(tv)
            changed = datetime.fromisoformat(s["last_changed"].replace("Z", "+00:00"))
            tv_off = s["state"] in ("off", "unavailable", "standby") and \
                (datetime.now(timezone.utc) - changed).total_seconds() >= 60 * int(p["tv_off_minutes"])
        night_watch = charging and sun_down and tv_off
    return present and not night_watch


SUN = {"state": None}


async def night_reset():
    """Fin du mode nuit au lever du soleil : remet l'interrupteur « mode nuit caméra » à off."""
    cfg = store.settings()
    cur = ha.value("sun.sun")
    prev, SUN["state"] = SUN["state"], cur
    ent = cfg["privacy"].get("night_entity") or ""
    if not (cfg["automations"]["night_reset"] and ent and prev == "below_horizon" and cur == "above_horizon"):
        return
    if ha.value(ent) == "on" and ha.valid_entity(ent, {"input_boolean", "switch"}):
        await ha.call(ent.split(".", 1)[0], "turn_off", {"entity_id": ent})
        store.event("night_reset", f"Lever du soleil : {ha.friendly(ent)} désactivé")


async def set_privacy(c, masked):
    ent = c["ha_map"].get("privacy")
    if ent and ha.valid_entity(ent, {"switch", "input_boolean"}):
        await ha.call(ent.split(".", 1)[0], "turn_on" if masked else "turn_off", {"entity_id": ent})
    else:
        store.update_camera(c["id"], {"privacy_local": int(masked)})
    if masked:
        await stop_live(c["id"])
    store.event("privacy", ("Vie privée activée" if masked else "Vie privée levée") + f" : {c['name']}", c["id"])


async def apply_privacy():
    cfg = store.settings()
    vig = bool(cfg.get("vigilance"))
    if not cfg["privacy"]["auto"] and not vig:
        return
    want = privacy_rule(cfg)
    if want is None:
        return
    targets = cfg["privacy"]["cameras"] or ([c["id"] for c in store.cameras() if c["ha_map"].get("privacy")] if vig else [])
    for c in store.cameras():
        if c["id"] not in targets:
            continue
        cur = is_masked(c)
        seen = PRIVACY_SEEN.get(c["id"])
        PRIVACY_SEEN[c["id"]] = cur
        if seen is not None and cur != seen and cur != want and c["id"] not in PRIVACY_OVERRIDE:
            # changé à la main (interrupteur, appli de la caméra…) : on respecte ce choix jusqu'au prochain changement de situation
            PRIVACY_OVERRIDE[c["id"]] = want
            store.event("privacy_manual", f"Vie privée changée à la main : {c['name']} (respectée jusqu'au prochain changement de situation)", c["id"])
            continue
        if c["id"] in PRIVACY_OVERRIDE:
            if PRIVACY_OVERRIDE[c["id"]] == want:
                continue  # l'utilisateur a choisi, on attend un changement de situation
            PRIVACY_OVERRIDE.pop(c["id"], None)
        if cur != want:
            try:
                await set_privacy(c, want)
                PRIVACY_SEEN[c["id"]] = want
            except ha.HAError as exc:
                log.warning("Vie privée %s : %s", c["id"], exc)


async def reveal(c):
    """« Afficher l'image » : lève le masque jusqu'au prochain changement de situation."""
    cfg = store.settings()
    if cfg["privacy"]["auto"]:
        PRIVACY_OVERRIDE[c["id"]] = privacy_rule(cfg)
    await set_privacy(c, False)


# ---------------------------------------------------------------- TV
async def show_on_tv():
    cfg = store.settings()["tv"]
    mp, remote, command = cfg["media_player"], cfg["remote"], cfg["command"]
    if not (ha.valid_entity(remote, {"remote"}) and command):
        raise ha.HAError("Configurez la télécommande et la commande d'entrée dans les réglages TV.")
    await ha.refresh_states(0)
    if mp and ha.value(mp) in ("off", "standby", None):
        await ha.call("media_player", "turn_on", {"entity_id": mp})
        await asyncio.sleep(4)
    for attempt in range(2):
        await ha.call("remote", "send_command", {"entity_id": remote, "command": command})
        await asyncio.sleep(3)
        await ha.refresh_states(0)
        source = str((ha.state(mp) or {}).get("attributes", {}).get("source", "")) if mp else ""
        if not mp or not cfg["source_match"] or cfg["source_match"].lower() in source.lower():
            return {"ok": True, "attempts": attempt + 1, "source": source}
    return {"ok": False, "attempts": 2, "source": source}


# ---------------------------------------------------------------- boucles de fond
async def fast_loop():
    """Toutes les 2 s : états HA, mouvements."""
    while True:
        try:
            if ha.available():
                await ha.refresh_states(1.5)
                await watch_motion()
        except Exception:
            log.exception("fast loop")
        await asyncio.sleep(2)


async def slow_loop():
    """Toutes les 15 s : vie privée, flux inactifs, enregistrement, rétention."""
    tick = 0
    while True:
        try:
            if time.monotonic() - RESTREAM_OK["checked"] > 300:
                await check_restream()
            if ha.available():
                await apply_privacy()
                await night_reset()
            await reap_live()
            await reconcile_recordings()
            await reconcile_detection()
            if tick % 4 == 0:  # ~1 min
                await asyncio.to_thread(storage.prune_motion, recording_start)
                await asyncio.to_thread(storage.enforce_all)
            if tick % 2 == 1 and not storage.FINALIZE["busy"]:  # ~30 s, en arrière-plan : segments terminés → MP4 indexé
                asyncio.create_task(asyncio.to_thread(storage.finalize_segments))
            if tick % 1440 == 3:  # ~6 h : cartes SD Reolink en écrasement automatique
                asyncio.create_task(storage.check_sd_overwrite())
            if tick % 240 == 5:  # ~1 h : usure du SSD de Home Assistant
                await asyncio.to_thread(storage.check_ssd_wear)
            if tick % 8 == 2:  # ~2 min
                asyncio.create_task(storage.remote_sync())
            if tick % 20 == 0:  # ~5 min
                cfg = store.settings()
                # 0 jour = garder jusqu'à ce que le disque soit plein (la rotation efface alors les plus anciens) ;
                # les anciens enregistrements restés sur le disque de Home Assistant partent au bout de 7 jours.
                days = int(cfg["retention_days"])
                active = store.rec_target()["root"]
                for root in store.rec_roots():
                    d = days if days > 0 else (0 if root == active or root != store.RECORDINGS else 7)
                    cutoff = time.time() - d * 86400 if d else None
                    try:
                        for f in root.rglob("*.mp4"):
                            try:
                                st = f.stat()
                            except OSError:
                                continue
                            if (cutoff and st.st_mtime < cutoff) or (st.st_size == 0 and st.st_mtime < time.time() - 600):
                                f.unlink(missing_ok=True)
                    except OSError as exc:
                        log.warning("Rétention %s : %s", root, exc)
                        if root.is_relative_to(store.PI_SD_MOUNT):
                            store.pi_sd_failed(type(exc).__name__)
                store.purge_incidents(int(cfg["incident_retention_days"]))
                for f in EXPORTS.glob("*.mp4") if EXPORTS.exists() else []:
                    if f.stat().st_mtime < time.time() - 86400:
                        f.unlink(missing_ok=True)
                for f in (store.HA_MEDIA / "notifications").glob("*.jpg") if (store.HA_MEDIA / "notifications").exists() else []:
                    if f.stat().st_mtime < time.time() - 7 * 86400:
                        f.unlink(missing_ok=True)
            for key, proc in list(PROCESSES.items()):
                if proc.returncode is not None:
                    PROCESSES.pop(key, None)
                    if key.startswith("record:"):
                        store.event("recording_stopped", "Le processus d'enregistrement s'est arrêté", key.split(":", 1)[1])
        except Exception:
            log.exception("slow loop")
        tick += 1
        await asyncio.sleep(15)


async def shutdown():
    for cid in list(motion.DETECTORS):
        await motion.stop(cid)
    for key in list(PROCESSES):
        await stop_process(key)


def disk():
    """Espace du support où SENTINEL enregistre réellement (disque USB, dossier, carte SD du Pi…),
    et non celui du disque de Home Assistant."""
    t = store.rec_target()
    root = t.get("root") or store.DATA
    try:
        u = shutil.disk_usage(root)
    except OSError:
        u = shutil.disk_usage(store.DATA)
        t = {"kind": "local", "label": "Disque de Home Assistant"}
    return {"total": u.total, "used": u.used, "free": u.free, "percent": round(u.used / u.total * 100, 1) if u.total else 0,
            "kind": t.get("kind") or "", "label": t.get("label") or ""}


def local_tz():
    return datetime.now().astimezone().tzinfo


def recording_start(path: Path):
    try:
        return datetime.strptime(path.stem, "%Y-%m-%d_%H-%M-%S").replace(tzinfo=local_tz())
    except ValueError:
        return None



# ---------------------------------------------------------------- coffre-fort
def archive_segments(camera_id):
    """Segments d'enregistrement continu d'une caméra : [(début, fin, chemin)] triés."""
    out = []
    for f in store.archive_files(camera_id):
        start = recording_start(f)
        if not start:
            continue
        st = f.stat()
        if st.st_size < 50000:
            continue
        end = max(start.timestamp() + 1, min(st.st_mtime, start.timestamp() + 300))
        out.append((start.timestamp(), end, f))
    return out


async def _vault_thumb(video, name, at=1.0):
    thumb = store.VAULT / name
    try:
        await run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-ss", str(at), "-i", str(video), "-frames:v", "1",
                   "-vf", "scale=480:-2", "-q:v", "4", "-y", str(thumb)], timeout=30)
    except asyncio.TimeoutError:
        return ""
    return thumb.name if thumb.exists() else ""


async def extract_range(c, start, end, folder, prefix=""):
    """Copie une plage de l'enregistrement (archives SENTINEL) dans un MP4, sans réencodage.
    Renvoie (fichier, début réel, fin réelle, durée)."""
    a, b = start.timestamp(), end.timestamp()
    segs = [s for s in archive_segments(c["id"]) if s[1] > a and s[0] < b]
    if not segs:
        raise RuntimeError("Aucune archive SENTINEL sur cette plage.")
    folder.mkdir(parents=True, exist_ok=True)
    stamp = datetime.fromtimestamp(max(a, segs[0][0])).strftime("%Y%m%d_%H%M%S")
    base = f"{prefix}{c['id']}_{stamp}_{int(time.time()) % 100000}"
    target = folder / f"{base}.mp4"
    listing = folder / f"{base}.txt"
    listing.write_text("".join(f"file '{s[2].as_posix()}'\n" for s in segs))
    offset = max(0.0, a - segs[0][0])
    length = min(b, segs[-1][1]) - max(a, segs[0][0])
    args = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(listing),
            "-ss", f"{offset:.2f}", "-t", f"{max(1.0, length):.2f}", "-map", "0:v:0", "-an", "-c", "copy",
            "-movflags", "+faststart", "-y", str(target)]
    if (c.get("codec") or "") in ("hevc", "h265"):
        args[-2:-2] = ["-tag:v", "hvc1"]
    try:
        rc, _, err = await run(args, timeout=300, with_err=True)
    except asyncio.TimeoutError:
        rc, err = 1, b"timeout"
    finally:
        listing.unlink(missing_ok=True)
    if rc != 0 or not target.exists() or target.stat().st_size < 10000:
        target.unlink(missing_ok=True)
        log.warning("extract failed %s: %s", c["id"], _clean(err.decode("utf-8", "replace"))[-300:])
        raise RuntimeError("Extraction impossible depuis les archives.")
    real_start = datetime.fromtimestamp(max(a, segs[0][0]), local_tz())
    real_end = datetime.fromtimestamp(min(b, segs[-1][1]), local_tz())
    return target, real_start, real_end, length


async def vault_extract(c, start, end, title=""):
    """Copie une plage de l'enregistrement continu dans le coffre-fort, sans réencodage."""
    target, real_start, real_end, length = await extract_range(c, start, end, store.VAULT)
    thumb = await _vault_thumb(target, target.stem + ".jpg")
    iid = store.add_vault(c["id"], target.name, "extrait", title or f"{c['name']} · {real_start.strftime('%d/%m %H:%M')}",
                          thumb=thumb, started_at=real_start.isoformat(timespec="seconds"),
                          ended_at=real_end.isoformat(timespec="seconds"), duration=length)
    store.event("vault_added", f"Coffre-fort : extrait de {int(length)} s ({c['name']})", c["id"])
    return iid


EXPORTS = store.DATA / "exports"


async def export_range(c, start, end):
    """Export MP4 téléchargeable (gardé 24 h)."""
    target, real_start, real_end, length = await extract_range(c, start, end, EXPORTS)
    store.event("export", f"Export de {int(length)} s : {c['name']}", c["id"])
    return target, real_start, length


def vault_from_incident(incident, title=""):
    """Copie le clip (ou la meilleure image) d'une détection dans le coffre-fort."""
    clip = next((m for m in incident["media"] if m["kind"] == "clip"), None)
    snap = next((m for m in incident["media"] if m["kind"] == "snapshot"), None)
    src = clip or snap
    if not src:
        raise RuntimeError("Cette détection n'a ni clip ni image.")
    store.VAULT.mkdir(parents=True, exist_ok=True)
    base = f"{incident['camera_id']}_det{incident['id']}_{int(time.time()) % 100000}"
    ext = Path(src["file"]).suffix or ".jpg"
    target = store.VAULT / f"{base}{ext}"
    shutil.copyfile(store.EVENT_MEDIA / Path(src["file"]).name, target)
    thumb = ""
    if snap:
        thumb = f"{base}_t.jpg"
        shutil.copyfile(store.EVENT_MEDIA / Path(snap["file"]).name, store.VAULT / thumb)
    label = incident.get("summary") or incident.get("category") or "Détection"
    iid = store.add_vault(incident["camera_id"], target.name, "detection" if clip else "image", title or label,
                          note=(incident.get("analysis") or {}).get("detail", "") if isinstance(incident.get("analysis"), dict) else "",
                          thumb=thumb, started_at=incident["started_at"], ended_at=incident.get("ended_at") or incident["started_at"],
                          duration=float(clip.get("duration") or 0) if clip else 0)
    store.event("vault_added", f"Coffre-fort : détection #{incident['id']}", incident["camera_id"])
    return iid

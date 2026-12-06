"""SENTINEL VMS – API web (FastAPI) servie via l'Ingress Home Assistant."""
import asyncio
import json
import logging
import os
import re
import secrets
import shutil
import time
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Literal
from urllib.parse import quote

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

from . import engine, ha, motion, onvif, search, storage, store

# Fuseau horaire du système hôte (s6-overlay ne le transmet pas toujours) : noms des archives, jours, frise.
if ha.container_env("TZ") and not os.getenv("TZ"):
    os.environ["TZ"] = ha.container_env("TZ")
if hasattr(time, "tzset"):
    time.tzset()

VERSION = os.getenv("SENTINEL_VERSION") or "1.4.5"  # BUILD_VERSION fourni par Home Assistant à la construction
BASE = Path(__file__).resolve().parent
logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO").upper())
log = logging.getLogger("sentinel")
store.init()
ID_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{0,31}$")


def install_card():
    """Copie la carte Lovelace dans /config/www/sentinel (map: homeassistant_config) pour /local/sentinel/."""
    src = BASE / "lovelace" / "sentinel-vms-card.js"
    root = Path(os.getenv("SENTINEL_HA_CONFIG", "/homeassistant"))
    if not root.is_dir():
        return
    try:
        dst = root / "www" / "sentinel"
        dst.mkdir(parents=True, exist_ok=True)
        (dst / src.name).write_bytes(src.read_bytes())
        log.info("Carte Lovelace installée : /local/sentinel/%s", src.name)
    except OSError as exc:
        log.warning("Carte Lovelace non installée : %s", exc)


@asynccontextmanager
async def lifespan(app):
    store.init()
    install_card()
    tasks = [asyncio.create_task(engine.fast_loop()), asyncio.create_task(engine.slow_loop())]
    yield
    for t in tasks:
        t.cancel()
    await engine.shutdown()


app = FastAPI(title="SENTINEL VMS", docs_url=None, redoc_url=None, lifespan=lifespan)


# ---------------------------------------------------------------- mode invités
def guest_mode():
    ent = store.settings()["presence"]["guest_entity"]
    return bool(ent) and ha.value(ent) == "on"


def owner_only():
    if guest_mode():
        raise HTTPException(403, "Fonction indisponible en mode invités.")


@app.middleware("http")
async def guard_media(request: Request, call_next):
    path = request.url.path
    if guest_mode() and ("/media/recordings/" in path or "/media/events/" in path):
        return JSONResponse({"detail": "Fonction indisponible en mode invités."}, status_code=403)
    response = await call_next(request)
    if "/api/" in path:
        response.headers["Cache-Control"] = "no-store"
    return response


app.mount("/assets", StaticFiles(directory=str(BASE / "assets")), name="assets")
app.mount("/media/live", StaticFiles(directory=str(store.LIVE)), name="live-media")
app.mount("/media/events", StaticFiles(directory=str(store.EVENT_MEDIA)), name="event-media")


# ---------------------------------------------------------------- modèles
def _entity_or_empty(v, domains=None):
    v = (v or "").strip()
    if v and not ha.valid_entity(v, domains):
        raise ValueError(f"Entité Home Assistant invalide : {v}")
    return v


class PTZMap(BaseModel):
    up: str = ""
    down: str = ""
    left: str = ""
    right: str = ""

    @field_validator("up", "down", "left", "right")
    @classmethod
    def v(cls, x):
        return _entity_or_empty(x, {"button", "script"})


class HAMap(BaseModel):
    prefix: str = Field(default="", max_length=80)
    brand: Literal["", "imou", "reolink"] = ""
    motion: str = ""
    privacy: str = ""
    ptz: PTZMap = PTZMap()
    presets: str = ""
    night_vision: str = ""
    storage: str = ""
    status: str = ""
    reboot: str = ""
    time_sync: str = ""
    siren: str = ""
    ptz_stop: str = ""
    guard: str = ""
    switches: list[str] = Field(default_factory=list, max_length=40)

    @field_validator("motion", "privacy", "presets", "night_vision", "storage", "status", "reboot", "time_sync", "siren",
                     "ptz_stop", "guard")
    @classmethod
    def v(cls, x):
        return _entity_or_empty(x)

    @field_validator("switches")
    @classmethod
    def vs(cls, xs):
        return [_entity_or_empty(x) for x in xs if x]


class CameraUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    location: str = Field(default="", max_length=60)
    ip: str = Field(default="", max_length=100)
    port: int = Field(default=554, ge=1, le=65535)
    username: str = Field(default="", max_length=100)
    password: str = Field(default="", max_length=200)
    rtsp_path: str = Field(default=store.MAIN_PATH, max_length=500)
    sub_path: str = Field(default=store.SUB_PATH, max_length=500)
    enabled: bool = False
    auto_record: bool = False
    preload_sd: bool = False
    color: str = Field(default="", max_length=20)
    decor: str = Field(default="", max_length=400)
    go2rtc_hd: str = Field(default="", max_length=80, pattern=r"^[A-Za-z0-9_.-]*$")
    go2rtc_sd: str = Field(default="", max_length=80, pattern=r"^[A-Za-z0-9_.-]*$")
    nvr_channel: int = Field(default=0, ge=0, le=64)
    record_mode: Literal["continuous", "motion", "off", ""] = ""
    ha: HAMap = HAMap()

    @field_validator("port")
    @classmethod
    def validate_port(cls, value):
        if value == 37777:
            raise ValueError("37777 est le port de l'appli Imou : le flux vidéo RTSP utilise le port 554")
        return value

    @field_validator("ip")
    @classmethod
    def validate_ip_or_host(cls, value):
        value = value.strip()
        if value and not re.fullmatch(r"[A-Za-z0-9.-]{1,100}", value):
            raise ValueError("Adresse IP ou nom d'hôte invalide")
        return value

    @field_validator("rtsp_path", "sub_path")
    @classmethod
    def validate_path(cls, value):
        value = value.strip()
        if not value:
            return value
        if not value.startswith("/"):
            value = "/" + value
        if "\r" in value or "\n" in value:
            raise ValueError("Chemin RTSP invalide")
        return value

    @field_validator("color")
    @classmethod
    def validate_color(cls, value):
        if value and not re.fullmatch(r"#[0-9a-fA-F]{3,8}", value):
            raise ValueError("Couleur invalide")
        return value


class NewCamera(BaseModel):
    id: str
    name: str = Field(min_length=1, max_length=60)

    @field_validator("id")
    @classmethod
    def v(cls, x):
        if not ID_RE.match(x):
            raise ValueError("Identifiant : minuscules, chiffres, - ou _")
        return x


class AnalysisCfg(BaseModel):
    mode: Literal["always", "absence_or_night", "off"] = "absence_or_night"
    engines: list[str] = Field(default_factory=list, max_length=5)
    images: int = Field(default=3, ge=1, le=5)

    @field_validator("engines")
    @classmethod
    def v(cls, xs):
        return [_entity_or_empty(x, {"ai_task"}) for x in xs if x]


class PresenceCfg(BaseModel):
    people: list[str] = Field(default_factory=list, max_length=10)
    guest_entity: str = ""
    alarm_entity: str = ""

    @field_validator("people")
    @classmethod
    def vp(cls, xs):
        return [_entity_or_empty(x, {"person", "device_tracker", "binary_sensor", "input_boolean"}) for x in xs if x]

    @field_validator("guest_entity", "alarm_entity")
    @classmethod
    def v(cls, x):
        return _entity_or_empty(x)


class NotifyCfg(BaseModel):
    services: list[str] = Field(default_factory=list, max_length=10)
    mode: Literal["always", "absence_night_alert", "off"] = "absence_night_alert"

    @field_validator("services")
    @classmethod
    def v(cls, xs):
        return [_entity_or_empty(x if x.startswith("notify.") else "notify." + x, {"notify"}) for x in xs if x]


class TVCfg(BaseModel):
    media_player: str = ""
    remote: str = ""
    command: str = Field(default="", max_length=80)
    source_match: str = Field(default="", max_length=40)

    @field_validator("media_player", "remote")
    @classmethod
    def v(cls, x):
        return _entity_or_empty(x)


class PrivacyCfg(BaseModel):
    auto: bool = False
    cameras: list[str] = Field(default_factory=list)
    night_watch: bool = True
    phones: list[str] = Field(default_factory=list, max_length=10)
    tv_off_minutes: int = Field(default=15, ge=0, le=240)
    when: Literal["all", "any"] = "all"
    night_entity: str = ""

    @field_validator("phones")
    @classmethod
    def v(cls, xs):
        return [_entity_or_empty(x) for x in xs if x]

    @field_validator("night_entity")
    @classmethod
    def vn(cls, x):
        return _entity_or_empty(x, {"input_boolean", "switch"})


class AutomationsCfg(BaseModel):
    detection: bool = True
    night_reset: bool = False


class Go2rtcCfg(BaseModel):
    rtsp_base: str = Field(default="rtsp://homeassistant:8554/", max_length=200, pattern=r"^(rtsp://[A-Za-z0-9.:_/-]+)?$")
    restream: bool = True


class NvrCfg(BaseModel):
    ip: str = Field(default="", max_length=100, pattern=r"^[A-Za-z0-9.-]*$")
    port: int = Field(default=554, ge=1, le=65535)
    username: str = Field(default="admin", max_length=100)
    password: str = Field(default="", max_length=200)


class RemoteCfg(BaseModel):
    type: Literal["none", "s3", "sftp"] = "none"
    url: str = Field(default="", max_length=300)
    username: str = Field(default="", max_length=200)
    password: str = Field(default="", max_length=300)
    region: str = Field(default="us-east-1", max_length=40, pattern=r"^[A-Za-z0-9-]*$")
    what: Literal["events", "all"] = "events"
    retention_days: int = Field(default=30, ge=1, le=3650)

    @field_validator("url")
    @classmethod
    def vu(cls, v):
        v = (v or "").strip()
        if v and not re.match(r"^(https?|sftp)://[^\s\"']+$", v):
            raise ValueError("Adresse de destination invalide (https://… pour S3, sftp://… pour SFTP)")
        return v


class StorageCfg(BaseModel):
    target: Literal["", "auto", "folder", "local"] = ""
    fallback: Literal["camera_sd", "local"] = "camera_sd"
    min_free_percent: int = Field(default=10, ge=3, le=50)
    sd_overwrite: bool = True
    path: str = Field(default="", max_length=200)
    motion_pre: int = Field(default=10, ge=0, le=120)
    motion_post: int = Field(default=30, ge=5, le=600)
    remote: RemoteCfg = RemoteCfg()

    @field_validator("path")
    @classmethod
    def vp(cls, v):
        v = (v or "").strip().rstrip("/")
        if v and (not v.startswith("/media/") or ".." in v or not re.fullmatch(r"[A-Za-z0-9_./ -]+", v)):
            raise ValueError("Le dossier d'enregistrement doit être sous /media (ex. /media/nas/sentinel)")
        return v


class SettingsModel(BaseModel):
    retention_days: int = Field(default=7, ge=0, le=365)
    incident_retention_days: int = Field(default=30, ge=1, le=365)
    incident_gap_seconds: int = Field(default=90, ge=10, le=900)
    clip_seconds: int = Field(default=20, ge=5, le=120)
    clip_quality: Literal["hd", "sd"] = "hd"
    sd_alert_percent: int = Field(default=85, ge=50, le=100)
    analysis: AnalysisCfg = AnalysisCfg()
    presence: PresenceCfg = PresenceCfg()
    notify: NotifyCfg = NotifyCfg()
    tv: TVCfg = TVCfg()
    shortcuts: list[str] = Field(default_factory=list, max_length=24)
    privacy: PrivacyCfg = PrivacyCfg()
    go2rtc: Go2rtcCfg = Go2rtcCfg()
    nvr: NvrCfg = NvrCfg()
    automations: AutomationsCfg = AutomationsCfg()
    vigilance: bool = False
    theme: Literal["dark", "light", "auto"] = "dark"
    storage: StorageCfg = StorageCfg()

    @field_validator("shortcuts")
    @classmethod
    def v(cls, xs):
        return [_entity_or_empty(x) for x in xs if x]


class PTZCommand(BaseModel):
    direction: Literal["up", "down", "left", "right"]
    steps: int = Field(default=1, ge=1, le=6)


class Option(BaseModel):
    option: str = Field(min_length=1, max_length=120)


class EntityCommand(BaseModel):
    entity_id: str
    option: str | None = Field(default=None, max_length=120)


class PrivacyCommand(BaseModel):
    masked: bool


class ClipCommand(BaseModel):
    seconds: int = Field(default=30, ge=5, le=120)


# ---------------------------------------------------------------- aides
def cam_or_404(camera_id):
    c = store.camera(camera_id)
    if not c:
        raise HTTPException(404, "Caméra inconnue")
    return c


def require_ready(c):
    if not c["enabled"] or not store.configured(c):
        raise HTTPException(400, "Activez et configurez la caméra (IP, identifiant et mot de passe).")
    if engine.is_masked(c):
        raise HTTPException(423, "Caméra en mode vie privée.")
    if not engine.ffmpeg_ok():
        raise HTTPException(503, "FFmpeg n'est pas installé.")


def ha_error(exc):
    raise HTTPException(502, str(exc))


def motion_info(c):
    s = ha.state(c["ha_map"].get("motion"))
    if not s:
        return None
    return {"on": s["state"] == "on", "last_changed": s.get("last_changed")}


def public_camera(c):
    out = {k: c.get(k) for k in ("id", "name", "location", "ip", "port", "username", "rtsp_path", "sub_path",
                                 "color", "decor", "codec", "sub_codec")}
    out.update({
        "enabled": bool(c.get("enabled")), "auto_record": bool(c.get("auto_record")),
        "preload_sd": bool(c.get("preload_sd")),
        "record_mode": store.record_mode(c), "detect": store.detect_cfg(c),
        "password_configured": bool(c.get("password")), "configured": store.configured(c),
        "ha": c["ha_map"], "masked": engine.is_masked(c), "motion": motion_info(c),
        "live": {q: engine.running(f"live:{c['id']}:{q}") for q in ("hd", "sd")},
        "recording": engine.running("record:" + c["id"]),
        "ptz": all(c["ha_map"]["ptz"].values()),
        "go2rtc": {"hd": c.get("go2rtc_hd") or "", "sd": c.get("go2rtc_sd") or ""},
        "nvr_channel": int(c.get("nvr_channel") or 0),
        "brand": "reolink" if store.is_reolink(c) else "imou",
        "detections": detection_info(c),
    })
    return out


DETECT = [("personne", r"personne|person|human|humain|people"), ("animal", r"animal|pet|chat|chien"),
          ("vehicule", r"vehicule|vehicle|voiture|car_"), ("pleurs", r"pleurs|cry|bebe|baby"),
          ("visage", r"visage|face"), ("colis", r"colis|package|livraison")]
DETECT_LABEL = {"personne": "Personne", "animal": "Animal", "vehicule": "Véhicule", "pleurs": "Pleurs", "visage": "Visage", "colis": "Colis"}


def detection_entities(c):
    """Capteurs de détection IA de la caméra (Reolink, Imou) : [(type, entité)] hors capteur de mouvement."""
    prefix = (c["ha_map"].get("prefix") or "").lower()
    if not prefix:
        return []
    out = []
    for e in sorted(ha._states):
        if not e.startswith("binary_sensor.") or prefix not in e or e == c["ha_map"].get("motion"):
            continue
        kind = next((k for k, rx in DETECT if re.search(rx, e.split(".", 1)[1])), None)
        if kind and not any(k == kind for k, _ in out):
            out.append((kind, e))
    return out


def detection_info(c):
    res = []
    for kind, e in detection_entities(c):
        s = ha.state(e) or {}
        res.append({"kind": kind, "label": DETECT_LABEL[kind], "entity_id": e, "on": s.get("state") == "on",
                    "last_changed": s.get("last_changed")})
    return res


def media_url(m):
    return f"media/events/{m['file']}"


def public_incident(i):
    i = dict(i)
    i["media"] = [{**m, "url": media_url(m)} for m in i["media"]]
    return i


def day_bounds(day):
    try:
        d = datetime.strptime(day, "%Y-%m-%d").replace(tzinfo=engine.local_tz())
    except ValueError:
        raise HTTPException(400, "Jour invalide (AAAA-MM-JJ)")
    start = d.astimezone(timezone.utc)
    return start.isoformat(timespec="seconds"), (start + timedelta(days=1)).isoformat(timespec="seconds"), d


def shortcut_info(e):
    s = ha.state(e)
    return {"entity_id": e, "name": ha.friendly(e), "state": s["state"] if s else "unavailable",
            "domain": e.split(".", 1)[0], "icon": (s or {}).get("attributes", {}).get("icon")}


# ---------------------------------------------------------------- pages
@app.get("/", response_class=HTMLResponse)
def home():
    # numéro de version dans les adresses des fichiers : chaque mise à jour recharge l'interface (pas de cache périmé)
    return HTMLResponse((BASE / "index.html").read_text().replace("__VERSION__", VERSION),
                        headers={"Cache-Control": "no-cache"})


@app.get("/manifest.webmanifest")
def pwa_manifest():
    return FileResponse(BASE / "manifest.webmanifest", media_type="application/manifest+json")


@app.get("/lovelace/sentinel-vms-card.js")
def lovelace_card():
    return FileResponse(BASE / "lovelace" / "sentinel-vms-card.js", media_type="application/javascript")


@app.get("/sw.js")
def pwa_service_worker():
    return Response((BASE / "sw.js").read_text().replace("__VERSION__", VERSION), media_type="application/javascript",
                    headers={"Cache-Control": "no-cache", "Service-Worker-Allowed": "./"})


# ---------------------------------------------------------------- état général
@app.get("/api/health")
def health():
    return {"ok": True, "ffmpeg": engine.ffmpeg_ok(), "database": store.DB.exists(), "home_assistant": ha.available()}


@app.get("/api/status")
def status():
    cams = store.cameras()
    return {"application": "SENTINEL VMS", "version": VERSION, "state": "running", "camera_count": len(cams),
            "configured_count": sum(1 for c in cams if store.configured(c)),
            "live_count": sum(1 for k in engine.PROCESSES if k.startswith("live:") and engine.running(k)),
            "recording_count": sum(1 for c in cams if engine.running("record:" + c["id"])),
            "archive_count": store.count_archives(),
            "ffmpeg": engine.ffmpeg_ok(), "home_assistant": ha.available(), "guest": guest_mode(),
            "disk": engine.disk(), "disk_wear": ha.disk_wear(), "vault": store.vault_usage()}


@app.get("/api/dashboard")
async def dashboard():
    await ha.refresh_states()
    cfg = store.settings()
    guest = guest_mode()
    recent = [public_incident(i) for i in store.incidents(limit=12)]
    return {"version": VERSION, "guest": guest, "home_assistant": ha.available(),
            "cameras": [public_camera(c) for c in store.cameras()],
            "incidents": [] if guest else recent,
            "shortcuts": [] if guest else [shortcut_info(e) for e in cfg["shortcuts"]],
            "tv": bool(cfg["tv"]["remote"]), "server_time": store.now(), "vigilance": bool(cfg.get("vigilance")), "theme": cfg.get("theme") or "dark"}


# ---------------------------------------------------------------- caméras
@app.get("/api/cameras")
async def cameras():
    await ha.refresh_states()
    return [public_camera(c) for c in store.cameras()]


@app.post("/api/cameras")
def add_camera(data: NewCamera):
    owner_only()
    if store.camera(data.id):
        raise HTTPException(409, "Cet identifiant existe déjà")
    store.add_camera(data.id, data.name)
    store.event("camera_added", f"Caméra ajoutée : {data.name}", data.id)
    return {"ok": True}


@app.delete("/api/cameras/{camera_id}")
async def delete_camera(camera_id: str, confirm: bool = False):
    owner_only()
    c = cam_or_404(camera_id)
    if not confirm:
        raise HTTPException(400, "Confirmation requise")
    await engine.stop_live(camera_id)
    await engine.stop_process("record:" + camera_id)
    store.delete_camera(camera_id)
    store.event("camera_deleted", f"Caméra supprimée : {c['name']}")
    return {"ok": True}


@app.put("/api/cameras/{camera_id}")
async def update_camera(camera_id: str, update: CameraUpdate):
    owner_only()
    old = cam_or_404(camera_id)
    item = update.model_dump()
    if not item["password"]:
        item["password"] = old["password"]
    item["ha"] = json.dumps(item["ha"])
    if item["record_mode"]:
        item["auto_record"] = item["record_mode"] != "off"
    else:
        item["record_mode"] = old.get("record_mode") or ""  # formulaire sans le champ : on garde le mode choisi
    for k in ("enabled", "auto_record", "preload_sd"):
        item[k] = int(item[k])
    restream_changed = (old.get("go2rtc_hd") or "") != item["go2rtc_hd"]
    stream_changed = any(str(old.get(k)) != str(item[k]) for k in ("ip", "port", "username", "password", "rtsp_path", "sub_path"))
    if stream_changed:
        item["codec"] = ""
        item["sub_codec"] = ""
    store.update_camera(camera_id, item)
    if stream_changed or restream_changed or not item["enabled"]:
        await engine.stop_live(camera_id)
        await engine.stop_process("record:" + camera_id)
    store.event("camera_updated", f"Configuration mise à jour : {item['name']}", camera_id)
    return {"ok": True, "camera": public_camera(store.camera(camera_id))}


@app.post("/api/cameras/{camera_id}/test")
async def test_camera(camera_id: str):
    owner_only()
    c = cam_or_404(camera_id)
    if not store.configured(c):
        raise HTTPException(400, "Renseignez l'adresse, l'identifiant et le mot de passe (ou un flux go2rtc) avant le test.")
    if not engine.ffmpeg_ok():
        raise HTTPException(503, "FFmpeg / ffprobe n'est pas installé.")
    try:
        main = await engine.probe(c, timeout=10)
        sub = await engine.probe(c, sub=True, timeout=10) if c.get("sub_path") else None
    except asyncio.TimeoutError:
        store.event("camera_test_timeout", f"Délai dépassé lors du test : {c['name']}", camera_id)
        raise HTTPException(504, engine.connection_hint(c))
    if not main:
        store.event("camera_test_failed", f"Échec du test de connexion : {c['name']}", camera_id)
        raise HTTPException(502, engine.connection_hint(c))
    store.event("camera_test_ok", f"Connexion RTSP validée : {c['name']}", camera_id)
    return {"ok": True, **main, "sub": sub}


# ---------------------------------------------------------------- recherche réseau (ONVIF) et ajout rapide
class DiscoverReq(BaseModel):
    subnet: str = Field("", max_length=24)


class QuickAdd(BaseModel):
    ip: str = Field(min_length=7, max_length=15)
    name: str = Field(min_length=1, max_length=60)
    username: str = Field("", max_length=64)
    password: str = Field("", max_length=128)
    onvif_port: int | None = None
    brand: str = Field("", max_length=20)
    rtsp_port: int = 554
    record_mode: Literal["continuous", "motion", "off"] = "continuous"

    @field_validator("ip")
    @classmethod
    def _ip(cls, v):
        import ipaddress
        ip = ipaddress.ip_address(v)
        if not ip.is_private:
            raise ValueError("Adresse du réseau local attendue")
        return str(ip)


DISCOVERY = {"running": False}


@app.post("/api/discover")
async def discover(req: DiscoverReq):
    owner_only()
    if DISCOVERY["running"]:
        raise HTTPException(409, "Recherche déjà en cours")
    DISCOVERY["running"] = True
    try:
        cams = store.cameras()
        return await onvif.discover(req.subnet.strip() or None, [c["ip"] for c in cams], {c["ip"] for c in cams if c["ip"]})
    finally:
        DISCOVERY["running"] = False


@app.post("/api/discover/add")
async def discover_add(req: QuickAdd):
    owner_only()
    try:
        found = await onvif.resolve(req.ip, req.username, req.password, req.onvif_port, req.brand, req.rtsp_port)
    except PermissionError as exc:
        raise HTTPException(401, str(exc))
    if not found["rtsp_path"]:
        raise HTTPException(422, "Adresse du flux introuvable : ajoutez la caméra puis indiquez son chemin RTSP dans « Réglages avancés de connexion ».")
    import unicodedata
    plain = unicodedata.normalize("NFKD", req.name.lower()).encode("ascii", "ignore").decode()
    base = re.sub(r"[^a-z0-9]+", "-", plain).strip("-")[:24] or "camera"
    cid, n = base, 2
    while store.camera(cid):
        cid, n = f"{base}-{n}", n + 1
    store.add_camera(cid, req.name)
    store.update_camera(cid, {"ip": req.ip, "port": found["port"], "username": req.username, "password": req.password,
                              "rtsp_path": found["rtsp_path"], "sub_path": found["sub_path"],
                              "record_mode": req.record_mode, "auto_record": int(req.record_mode != "off"), "enabled": 1})
    store.event("camera_added", f"Caméra ajoutée depuis le réseau : {req.name}", cid)
    c = store.camera(cid)
    info = None
    if engine.ffmpeg_ok():
        try:
            info = await engine.probe(c, timeout=10)
        except asyncio.TimeoutError:
            info = None
    return {"ok": True, "id": cid, "source": found["source"], "profiles": found["profiles"], "stream": info,
            "message": "Flux vérifié" if info else engine.connection_hint(c)}


# ---------------------------------------------------------------- direct
@app.post("/api/cameras/{camera_id}/live")
async def live_start(camera_id: str, quality: Literal["hd", "sd"] = "sd"):
    c = cam_or_404(camera_id)
    require_ready(c)
    try:
        url = await engine.start_live(c, quality)
    except RuntimeError as exc:
        raise HTTPException(502, str(exc))
    c = store.camera(camera_id)
    return {"ok": True, "url": url, "quality": quality,
            "codec": c.get("sub_codec" if quality == "sd" and c.get("sub_path") else "codec") or ""}


@app.post("/api/cameras/{camera_id}/live/start")  # compatibilité 0.3.x
async def live_start_legacy(camera_id: str):
    return await live_start(camera_id, "hd")


@app.post("/api/cameras/{camera_id}/live/keepalive")
def live_keepalive(camera_id: str, quality: Literal["hd", "sd"] = "sd"):
    engine.touch_live(camera_id, quality)
    return {"ok": True, "running": engine.running(f"live:{camera_id}:{quality}")}


@app.post("/api/cameras/{camera_id}/live/stop")
async def live_stop(camera_id: str, quality: Literal["hd", "sd"] | None = None):
    await engine.stop_live(camera_id, quality)
    return {"ok": True}


# ---------------------------------------------------------------- pilotage
@app.get("/api/cameras/{camera_id}/controls")
async def controls(camera_id: str):
    c = cam_or_404(camera_id)
    await ha.refresh_states()
    m = c["ha_map"]

    def sel(e):
        s = ha.state(e)
        return {"entity_id": e, "name": ha.friendly(e), "state": s["state"],
                "options": s.get("attributes", {}).get("options", [])} if s else None

    guest = guest_mode()
    return {
        "ptz": all(m["ptz"].values()) and all(ha.state(e) for e in m["ptz"].values()),
        "presets": sel(m["presets"]) if m["presets"] else None,
        "night_vision": None if guest else (sel(m["night_vision"]) if m["night_vision"] else None),
        "switches": [] if guest else [
            {"entity_id": e, "name": ha.friendly(e), "state": ha.value(e, "unavailable")} for e in m["switches"]],
        "privacy": {"entity_id": m["privacy"], "masked": engine.is_masked(c)},
        "siren": None if guest or not m.get("siren") else {"entity_id": m["siren"], "state": ha.value(m["siren"], "unavailable")},
        "motion": motion_info(c),
        "guest": guest,
    }


def _camera_entities(c):
    m = c["ha_map"]
    return {m["presets"], m["night_vision"], m["privacy"], m.get("siren", ""), m.get("ptz_stop", ""), m.get("guard", ""),
            *m["switches"], *m["ptz"].values()} - {""}


@app.post("/api/cameras/{camera_id}/ptz")
async def ptz(camera_id: str, cmd: PTZCommand):
    c = cam_or_404(camera_id)
    ent = c["ha_map"]["ptz"].get(cmd.direction)
    if not ent:
        raise HTTPException(400, "Orientation non configurée pour cette caméra.")
    stop = c["ha_map"].get("ptz_stop")
    try:
        if stop:
            # Reolink : la flèche lance un mouvement continu, interrompu par « arrêt PTZ »
            await ha.call("button", "press", {"entity_id": ent})
            await asyncio.sleep(0.4 * cmd.steps)
            await ha.call("button", "press", {"entity_id": stop})
            return {"ok": True}
        for i in range(cmd.steps):
            await ha.call(ent.split(".", 1)[0], "press" if ent.startswith("button.") else "turn_on", {"entity_id": ent})
            if i < cmd.steps - 1:
                await asyncio.sleep(0.45)
    except ha.HAError as exc:
        ha_error(exc)
    return {"ok": True}


@app.post("/api/cameras/{camera_id}/ptz/stop")
async def ptz_stop(camera_id: str):
    c = cam_or_404(camera_id)
    stop = c["ha_map"].get("ptz_stop")
    if stop:
        try:
            await ha.call("button", "press", {"entity_id": stop})
        except ha.HAError as exc:
            ha_error(exc)
    return {"ok": True}


GUARD = "Point de garde"


@app.post("/api/cameras/{camera_id}/preset")
async def preset(camera_id: str, opt: Option):
    c = cam_or_404(camera_id)
    ent = c["ha_map"]["presets"]
    if opt.option == GUARD and c["ha_map"].get("guard"):
        try:
            await ha.call("button", "press", {"entity_id": c["ha_map"]["guard"]})
        except ha.HAError as exc:
            ha_error(exc)
        return {"ok": True}
    if not ent:
        raise HTTPException(400, "Positions non configurées.")
    try:
        await ha.call("select", "select_option", {"entity_id": ent, "option": opt.option})
    except ha.HAError as exc:
        ha_error(exc)
    return {"ok": True}


@app.post("/api/cameras/{camera_id}/entity")
async def camera_entity(camera_id: str, cmd: EntityCommand):
    owner_only()
    c = cam_or_404(camera_id)
    if cmd.entity_id not in _camera_entities(c):
        raise HTTPException(403, "Entité non associée à cette caméra.")
    try:
        if cmd.option is not None:
            await ha.call("select", "select_option", {"entity_id": cmd.entity_id, "option": cmd.option})
        else:
            await ha.toggle(cmd.entity_id)
    except ha.HAError as exc:
        ha_error(exc)
    await ha.refresh_states(0)
    return {"ok": True, "state": ha.value(cmd.entity_id)}


@app.post("/api/cameras/{camera_id}/privacy")
async def privacy(camera_id: str, cmd: PrivacyCommand):
    owner_only()
    c = cam_or_404(camera_id)
    try:
        if cmd.masked:
            await engine.set_privacy(c, True)
        else:
            await engine.reveal(c)
    except ha.HAError as exc:
        ha_error(exc)
    await ha.refresh_states(0)
    return {"ok": True, "masked": engine.is_masked(store.camera(camera_id))}


@app.post("/api/cameras/{camera_id}/snapshot")
async def snapshot(camera_id: str):
    c = cam_or_404(camera_id)
    require_ready(c)
    files = await engine.capture_frames(c, count=1, hd=True)
    if not files:
        raise HTTPException(502, "Capture impossible : vérifiez le flux RTSP.")
    iid = store.create_incident(camera_id, category="capture", summary="Capture manuelle", source="manual")
    store.add_media(iid, "snapshot", files[0])
    return {"ok": True, "incident_id": iid, "event_id": iid, "image": f"media/events/{files[0]}"}


# ---------------------------------------------------------------- détection intégrée (zones, masques, lignes)
Point = list[float]


class Polygon(BaseModel):
    name: str = Field("", max_length=40)
    points: list[Point] = Field(default_factory=list, max_length=24)

    @field_validator("points")
    @classmethod
    def _pts(cls, v):
        return [[min(1.0, max(0.0, float(p[0]))), min(1.0, max(0.0, float(p[1])))] for p in v if len(p) == 2]


class Tripwire(BaseModel):
    name: str = Field("", max_length=40)
    a: Point
    b: Point
    dir: Literal["both", "ab", "ba"] = "both"

    @field_validator("a", "b")
    @classmethod
    def _pt(cls, v):
        if len(v) != 2:
            raise ValueError("point attendu : [x, y]")
        return [min(1.0, max(0.0, float(v[0]))), min(1.0, max(0.0, float(v[1])))]


class DetectCfg(BaseModel):
    enabled: bool = False
    sensitivity: int = Field(50, ge=0, le=100)
    min_area: float = Field(2, ge=0.2, le=50)
    zones: list[Polygon] = Field(default_factory=list, max_length=8)
    masks: list[Polygon] = Field(default_factory=list, max_length=8)
    lines: list[Tripwire] = Field(default_factory=list, max_length=6)


@app.get("/api/cameras/{camera_id}/detect")
async def get_detect(camera_id: str):
    c = cam_or_404(camera_id)
    return {"config": store.detect_cfg(c), "status": motion.status(camera_id)}


@app.put("/api/cameras/{camera_id}/detect")
async def put_detect(camera_id: str, cfg: DetectCfg):
    owner_only()
    cam_or_404(camera_id)
    store.update_camera(camera_id, {"detect": json.dumps(cfg.model_dump())})
    await engine.reconcile_detection()
    return {"ok": True, "config": store.detect_cfg(store.camera(camera_id))}


@app.get("/api/cameras/{camera_id}/frame.jpg")
async def camera_frame(camera_id: str):
    c = cam_or_404(camera_id)
    require_ready(c)
    if engine.is_masked(c):
        raise HTTPException(409, "Vie privée active : l'image est masquée.")
    data = await engine.grab_frame(c)
    if not data:
        raise HTTPException(502, "Image indisponible : vérifiez le flux de la caméra.")
    return Response(data, media_type="image/jpeg", headers={"Cache-Control": "no-store"})


@app.post("/api/cameras/{camera_id}/record")
async def record(camera_id: str, cmd: ClipCommand):
    c = cam_or_404(camera_id)
    require_ready(c)
    asyncio.create_task(engine.manual_clip(c, cmd.seconds))
    return {"ok": True, "seconds": cmd.seconds}


# ---------------------------------------------------------------- maintenance
@app.get("/api/cameras/{camera_id}/maintenance")
async def maintenance(camera_id: str):
    owner_only()
    c = cam_or_404(camera_id)
    await ha.refresh_states()
    m = c["ha_map"]
    cfg = store.settings()
    storage = ha.value(m["storage"]) if m["storage"] else None
    try:
        storage = float(storage) if storage not in (None, "unknown", "unavailable") else None
    except ValueError:
        storage = None
    status_val = ha.value(m["status"]) if m["status"] else None
    online = status_val not in (None, "unavailable", "unknown", "offline", "hors ligne") if m["status"] else None
    return {
        "camera": c["id"], "name": c["name"], "online": online, "status": status_val,
        "storage_percent": storage, "storage_alert": storage is not None and storage >= cfg["sd_alert_percent"],
        "codec": c.get("codec") or "", "sub_codec": c.get("sub_codec") or "",
        "time_sync": bool(m["time_sync"] and ha.state(m["time_sync"])),
        "reboot": bool(m["reboot"] and ha.state(m["reboot"])),
        "recording": engine.running("record:" + c["id"]), "masked": engine.is_masked(c),
    }


@app.post("/api/cameras/{camera_id}/maintenance/{action}")
async def maintenance_action(camera_id: str, action: Literal["probe", "time_sync", "reboot"], confirm: bool = False):
    owner_only()
    c = cam_or_404(camera_id)
    if action == "probe":
        if engine.is_masked(c):
            raise HTTPException(423, "Caméra en vie privée : pas de flux à analyser.")
        try:
            main = await engine.probe(c)
            sub = await engine.probe(c, sub=True) if c.get("sub_path") else None
        except asyncio.TimeoutError:
            raise HTTPException(504, "Flux HD injoignable")
        if not main:
            raise HTTPException(502, "Flux HD injoignable")
        return {"ok": True, "codec": main["codec"], "width": main["width"], "height": main["height"], "sub": sub}
    ent = c["ha_map"][action]
    if not ent:
        raise HTTPException(400, "Action non configurée pour cette caméra.")
    if action == "reboot" and not confirm:
        raise HTTPException(400, "Confirmation requise")
    try:
        await ha.call("button", "press", {"entity_id": ent})
    except ha.HAError as exc:
        ha_error(exc)
    store.event(action, ("Redémarrage demandé" if action == "reboot" else "Heure synchronisée") + f" : {c['name']}", camera_id)
    return {"ok": True}


# ---------------------------------------------------------------- incidents
@app.get("/api/incidents")
def list_incidents(camera_id: str = "", category: str = "", level: str = "", day: str = "", limit: int = 200):
    if guest_mode():
        return []
    start = end = None
    if day:
        start, end, _ = day_bounds(day)
    return [public_incident(i) for i in store.incidents(camera_id, category, level, start, end, limit)]


@app.get("/api/incidents/{incident_id}")
def get_incident(incident_id: int):
    owner_only()
    i = store.incident(incident_id)
    if not i:
        raise HTTPException(404, "Événement introuvable")
    return public_incident(i)


@app.post("/api/incidents/{incident_id}/analyze")
async def reanalyse(incident_id: int):
    owner_only()
    if not store.incident(incident_id):
        raise HTTPException(404, "Événement introuvable")
    if not ha.available():
        raise HTTPException(503, "Home Assistant indisponible pour l'analyse IA.")
    result = await engine.analyse(incident_id)
    if not result:
        raise HTTPException(502, "Analyse impossible (moteurs IA indisponibles ou caméra en vie privée).")
    return public_incident(store.incident(incident_id))


@app.delete("/api/incidents/{incident_id}")
def delete_incident(incident_id: int, confirm: bool = False):
    owner_only()
    if not confirm:
        raise HTTPException(400, "Confirmation requise")
    if not store.incident(incident_id):
        raise HTTPException(404, "Événement introuvable")
    files = store.delete_incidents([incident_id])
    return {"ok": True, "deleted": 1, "files": files}


@app.delete("/api/incidents")
def delete_incidents(day: str, camera_id: str = "", confirm: bool = False):
    owner_only()
    if not confirm:
        raise HTTPException(400, "Confirmation requise")
    start, end, _ = day_bounds(day)
    ids = [i["id"] for i in store.incidents(camera_id=camera_id, day_start=start, day_end=end, limit=2000)]
    files = store.delete_incidents(ids)
    store.event("incidents_deleted", f"{len(ids)} événement(s) supprimé(s) le {day}", camera_id or None)
    return {"ok": True, "deleted": len(ids), "files": files}


# ---------------------------------------------------------------- recherche IA
@app.get("/api/search")
async def search_incidents(q: str, camera_id: str = "", days: int = 0):
    owner_only()
    q = q.strip()[:200]
    if not q:
        raise HTTPException(400, "Recherche vide")
    r = await search.run(q, camera_id, days or None)
    r["results"] = [public_incident(i) for i in r["results"]]
    r["reindex"] = dict(search.REINDEX)
    return r


class ReindexBody(BaseModel):
    days: int = Field(30, ge=1, le=365)
    camera_id: str = ""
    limit: int = Field(300, ge=1, le=2000)


@app.get("/api/search/index")
def search_index_status(days: int = 0, camera_id: str = ""):
    owner_only()
    return {**search.REINDEX, "pending": len(search.to_reindex(days or None, camera_id))}


@app.post("/api/search/index")
async def search_index(body: ReindexBody):
    owner_only()
    if search.REINDEX["running"]:
        return {**search.REINDEX, "pending": 0}
    if not ha.available():
        raise HTTPException(503, "Home Assistant indisponible pour l'analyse IA.")
    if not [e for e in store.settings()["analysis"]["engines"] if ha.valid_entity(e, {"ai_task"})]:
        raise HTTPException(400, "Aucun moteur IA choisi (Réglages → Détection et IA).")
    ids = search.to_reindex(body.days, body.camera_id)[: body.limit]
    if ids:
        search.TASK = asyncio.create_task(search.reindex(ids))
    return {**search.REINDEX, "total": len(ids), "running": bool(ids)}


@app.delete("/api/search/index")
def search_index_stop():
    owner_only()
    search.REINDEX["running"] = False
    return dict(search.REINDEX)


# ---------------------------------------------------------------- relecture
def _segments(camera_id):
    out = []
    for f in store.archive_files(camera_id):
        start = engine.recording_start(f)
        if not start:
            continue
        st = f.stat()
        if st.st_size < 50000:
            continue
        end = max(start.timestamp() + 1, min(st.st_mtime, start.timestamp() + 300))
        out.append({"name": f.name, "start": start.isoformat(), "end": datetime.fromtimestamp(end, start.tzinfo).isoformat(),
                    "size": st.st_size, "url": f"api/replay/file/{camera_id}/{f.name}"})
    return out


@app.get("/api/replay/sd-thumb")
async def replay_sd_thumb(camera_id: str, day: str, i: int):
    """Vignette d'un enregistrement de la carte SD Reolink (fournie par Home Assistant 2026.12 et plus)."""
    owner_only()
    c = cam_or_404(camera_id)
    _, _, d = day_bounds(day)
    try:
        files = await ha.reolink_sd_files(c, d.date(), engine.local_tz())
        if not 0 <= i < len(files) or not files[i].get("thumb"):
            raise HTTPException(404, "Pas de vignette")
        data, ctype = await asyncio.to_thread(ha.fetch_thumbnail, files[i]["thumb"])
    except ha.HAError as exc:
        raise HTTPException(502, str(exc))
    if not ctype.startswith("image/"):
        raise HTTPException(502, "Vignette invalide")
    return Response(data, media_type=ctype, headers={"Cache-Control": "private, max-age=86400"})


@app.get("/api/replay")
async def replay(camera_id: str, day: str):
    owner_only()
    c = cam_or_404(camera_id)
    start, end, d = day_bounds(day)
    lo, hi = d, d + timedelta(days=1)
    segs = [s for s in _segments(camera_id)
            if datetime.fromisoformat(s["end"]) > lo and datetime.fromisoformat(s["start"]) < hi]
    incs = [{"id": i["id"], "start": i["started_at"], "end": i["ended_at"], "category": i["category"],
             "level": i["level"], "summary": i["summary"]}
            for i in store.incidents(camera_id=camera_id, day_start=start, day_end=end, limit=2000)]
    sd = None
    if store.is_reolink(c) and ha.available():
        # enregistrements présents sur la carte SD de la caméra (frise de la source « Carte SD »)
        try:
            files = await ha.reolink_sd_files(c, d.date(), engine.local_tz())
            sd = [{"start": f["start"].isoformat(), "end": f["end"].isoformat(),
                   "thumb": f"api/replay/sd-thumb?camera_id={quote(camera_id)}&day={quote(day)}&i={n}" if f.get("thumb") else ""}
                  for n, f in enumerate(files)]
        except ha.HAError as exc:
            log.info("Carte SD %s illisible via Home Assistant : %s", camera_id, exc)
    return {"day": day, "camera_id": camera_id, "segments": segs, "incidents": incs, "sd_segments": sd}


@app.get("/api/replay/file/{camera_id}/{filename}")
def replay_file(camera_id: str, filename: str, request: Request):
    """Sert une archive avec prise en charge des plages d'octets ; un segment encore en cours d'écriture
    est servi jusqu'à sa taille au moment de la demande (sinon le navigateur refuse la lecture)."""
    owner_only()
    if camera_id not in {c["id"] for c in store.cameras()}:
        raise HTTPException(400, "Archive invalide")
    target = store.find_archive(camera_id, filename)
    if not target:
        raise HTTPException(404, "Archive introuvable")
    return ranged_file(target, request)


def ranged_file(target, request, media_type="video/mp4"):
    """Sert un fichier avec prise en charge des plages d'octets (lecture et déplacement dans les vidéos)."""
    size = target.stat().st_size
    start, end = 0, size - 1
    rng = request.headers.get("range", "")
    m = re.match(r"bytes=(\d*)-(\d*)", rng)
    if m:
        if m.group(1):
            start = int(m.group(1))
            if m.group(2):
                end = min(int(m.group(2)), size - 1)
        elif m.group(2):
            start = max(0, size - int(m.group(2)))
    if start > end:
        return Response(status_code=416, headers={"Content-Range": f"bytes */{size}"})
    length = end - start + 1

    def chunks():
        with open(target, "rb") as fh:
            fh.seek(start)
            left = length
            while left > 0:
                data = fh.read(min(1 << 20, left))
                if not data:
                    break
                left -= len(data)
                yield data

    headers = {"Accept-Ranges": "bytes", "Content-Length": str(length), "Cache-Control": "no-store"}
    if m:
        headers["Content-Range"] = f"bytes {start}-{end}/{size}"
    return StreamingResponse(chunks(), status_code=206 if m else 200, media_type=media_type, headers=headers)


class RemotePlayback(BaseModel):
    camera_id: str
    at: str
    source: Literal["camera", "nvr"] = "camera"
    hevc: bool = True  # le navigateur sait-il lire le H.265 ?
    ha_origin: bool = False  # page ouverte dans Home Assistant : le navigateur peut lire les flux de Home Assistant


@app.post("/api/replay/remote")
async def replay_remote(req: RemotePlayback):
    """Relecture depuis la carte SD de la caméra ou l'enregistreur Imou, à partir d'un instant."""
    owner_only()
    c = cam_or_404(req.camera_id)
    try:
        at = datetime.fromisoformat(req.at.replace("Z", "+00:00"))
    except ValueError:
        raise HTTPException(400, "Horodatage invalide")
    if at.tzinfo is None:
        at = at.replace(tzinfo=engine.local_tz())
    if req.source == "camera" and store.is_reolink(c):
        # carte SD Reolink : relue via l'intégration Reolink de Home Assistant
        try:
            r = await engine.start_reolink_playback(c, at, req.hevc, browser_direct=req.ha_origin)
        except RuntimeError as exc:
            raise HTTPException(404, str(exc))
        return {"ok": True, "url": r["url"], "start": r["start"].isoformat(), "offset": r["offset"], "direct": r["direct"],
                "next": r["next"].isoformat() if r["next"] else None}
    if req.source == "camera" and not store.configured(c):
        raise HTTPException(400, "Caméra non configurée.")
    try:
        url = await engine.start_playback(c, req.source, at, req.hevc)
    except RuntimeError as exc:
        raise HTTPException(404, str(exc))
    return {"ok": True, "url": url, "start": at.isoformat()}


@app.get("/api/replay/diagnose")
async def replay_diagnose(camera_id: str, source: Literal["camera", "nvr"] = "nvr", minutes: int = 30):
    """Diagnostic de la relecture : teste le direct et la relecture de la source, et renvoie les réponses
    RTSP (sans mot de passe)."""
    owner_only()
    c = cam_or_404(camera_id)
    at = datetime.now(timezone.utc) - timedelta(minutes=minutes)
    try:
        urls = engine.playback_urls(c, source, at)
    except RuntimeError as exc:
        raise HTTPException(400, str(exc))
    live = urls[0].split("/cam/playback")[0] + "/cam/realmonitor?channel=" + urls[0].split("channel=")[1].split("&")[0] + "&subtype=1"
    results = []
    for label, url in [("direct", live)] + [(f"relecture {i + 1}", u) for i, u in enumerate(urls)]:
        try:
            rc, out, err = await engine.run(["ffprobe", "-v", "debug", "-rtsp_transport", "tcp", "-timeout", "8000000",
                                             "-show_entries", "stream=codec_name,width,height", "-of", "json", "-i", url], 15, with_err=True)
        except asyncio.TimeoutError:
            results.append({"test": label, "ok": False, "log": ["délai dépassé"]})
            continue
        lines = [engine._clean(x) for x in err.decode("utf-8", "replace").splitlines()
                 if re.search(r"RTSP/1|line=|Content|WWW-Auth|error|Error|Invalid|method|SDP|a=|m=|Server", x)]
        results.append({"test": label, "ok": rc == 0, "streams": out.decode("utf-8", "replace")[-200:], "log": lines[-40:]})
    return {"camera": camera_id, "source": source, "results": results}


@app.post("/api/replay/remote/keepalive")
def replay_remote_keepalive(camera_id: str):
    engine.touch_live(camera_id, "pb")
    return {"ok": True}


@app.post("/api/replay/remote/stop")
async def replay_remote_stop(camera_id: str):
    await engine.stop_process(f"pb:{camera_id}")
    return {"ok": True}


@app.get("/api/replay/locate")
def replay_locate(camera_id: str, at: str):
    owner_only()
    cam_or_404(camera_id)
    try:
        t = datetime.fromisoformat(at.replace("Z", "+00:00"))
    except ValueError:
        raise HTTPException(400, "Horodatage invalide")
    if t.tzinfo is None:
        t = t.replace(tzinfo=engine.local_tz())
    for s in _segments(camera_id):
        a, b = datetime.fromisoformat(s["start"]), datetime.fromisoformat(s["end"])
        if a <= t <= b:
            return {**s, "offset": max(0.0, (t - a).total_seconds())}
    raise HTTPException(404, "Aucun enregistrement continu à cet instant.")


@app.get("/api/recordings")
def recordings(camera_id: str = ""):
    owner_only()
    result = []
    for c in store.cameras():
        if camera_id and c["id"] != camera_id:
            continue
        for s in _segments(c["id"]):
            result.append({"name": s["name"], "camera_id": c["id"], "size": s["size"], "created": s["start"], "url": s["url"]})
    return sorted(result, key=lambda x: x["created"], reverse=True)


@app.delete("/api/recordings/{camera_id}/{filename}")
def delete_recording(camera_id: str, filename: str):
    owner_only()
    if camera_id not in {c["id"] for c in store.cameras()}:
        raise HTTPException(400, "Archive invalide")
    target = store.find_archive(camera_id, filename)
    if not target:
        raise HTTPException(404, "Archive introuvable")
    target.unlink()
    store.event("recording_deleted", f"Archive supprimée : {filename}", camera_id)
    return {"ok": True}


# ---------------------------------------------------------------- activité (frise de relecture)
@app.get("/api/replay/activity")
async def replay_activity(camera_id: str, day: str):
    """Plages de mouvement et de détections IA de la journée, d'après l'historique de Home Assistant."""
    owner_only()
    c = cam_or_404(camera_id)
    start, end, d = day_bounds(day)
    await ha.refresh_states()
    ents = {}
    if c["ha_map"].get("motion"):
        ents[c["ha_map"]["motion"]] = "mouvement"
    for kind, e in detection_entities(c):
        ents[e] = kind
    out = {"day": day, "camera_id": camera_id, "lanes": {}}
    if not ents or not ha.available():
        return out
    stop = min(datetime.fromisoformat(end), datetime.now(timezone.utc))
    path = (f"/history/period/{quote(start)}?end_time={quote(stop.isoformat(timespec='seconds'))}"
            f"&filter_entity_id={','.join(ents)}&minimal_response&no_attributes&significant_changes_only=0")
    try:
        data = await ha.request("GET", path, timeout=20) or []
    except ha.HAError:
        return out
    for series in data:
        if not series:
            continue
        ent = series[0].get("entity_id")
        kind = ents.get(ent)
        if not kind:
            continue
        spans, on_at = [], None
        for x in series:
            t = x.get("last_changed") or x.get("last_updated")
            if not t:
                continue
            if x.get("state") == "on" and on_at is None:
                on_at = t
            elif x.get("state") != "on" and on_at is not None:
                spans.append([on_at, t]); on_at = None
        if on_at is not None:
            spans.append([on_at, stop.isoformat(timespec="seconds")])
        out["lanes"][kind] = spans
    return out


# ---------------------------------------------------------------- exports
class ExportReq(BaseModel):
    camera_id: str
    start: str
    end: str


@app.post("/api/export")
async def export(body: ExportReq):
    owner_only()
    c = cam_or_404(body.camera_id)
    a, b = _vault_time(body.start), _vault_time(body.end)
    if b <= a:
        raise HTTPException(400, "La fin doit être après le début.")
    if (b - a).total_seconds() > 4 * 3600:
        raise HTTPException(400, "Quatre heures au maximum par export.")
    try:
        target, real_start, length = await engine.export_range(c, a, b)
    except RuntimeError as exc:
        raise HTTPException(404, str(exc))
    name = f"{c['name']}_{real_start.strftime('%Y-%m-%d_%H-%M-%S')}.mp4".replace(" ", "_")
    return {"ok": True, "url": f"api/export/file/{target.name}?name={quote(name)}", "duration": length, "size": target.stat().st_size}


@app.get("/api/export/file/{filename}")
def export_file(filename: str, name: str = ""):
    owner_only()
    if Path(filename).name != filename or not filename.endswith(".mp4"):
        raise HTTPException(400, "Fichier invalide")
    target = (engine.EXPORTS / filename).resolve()
    if target.parent != engine.EXPORTS.resolve() or not target.is_file():
        raise HTTPException(404, "Export expiré : relancez-le.")
    safe = re.sub(r"[^A-Za-z0-9_.-]", "_", name or filename)[:120] or filename
    return FileResponse(target, media_type="video/mp4", filename=safe)


# ---------------------------------------------------------------- stockage
def _media_folders():
    """Dossiers proposés pour l'enregistrement : /media et ses sous-dossiers (dont les partages réseau)."""
    out = []
    base = Path("/media")
    if base.is_dir():
        for d in sorted(base.iterdir()):
            if d.is_dir() and not d.name.startswith("."):
                out.append(str(d))
                try:
                    out += [str(x) for x in sorted(d.iterdir()) if x.is_dir() and not x.name.startswith(".")][:12]
                except OSError:
                    pass
    return out[:60]


@app.get("/api/storage")
def storage_status():
    owner_only()
    t = store.rec_target(force=True)
    root = t["root"]
    cfg = store.settings()["storage"]
    disk = None
    if root is not None:
        try:
            u = shutil.disk_usage(root)
            disk = {"total": u.total, "free": u.free, "percent": round(u.used / u.total * 100, 1) if u.total else 0,
                    "min_free": storage.min_free_bytes(root, u.total)}
        except OSError:
            disk = None
    return {"root": str(root) if root else "", "kind": t["kind"], "label": t["label"], "reason": t.get("reason", ""),
            "target": store.storage_target_cfg(cfg), "usb": store.usb_disks(), "usb_problems": store.usb_problems(),
            "formatting": store.FORMAT_STATE["busy"], "pi_sd": store.PI_SD_STATE, "rotation": storage.ROTATION,
            "sd": list(storage.SD_STATE.values()),
            "wanted": cfg.get("path") or "", "fallback": bool(t.get("reason")),
            "disk": disk, "folders": _media_folders(), "curl": storage.curl_ok(),
            "remote": {**{k: v for k, v in storage.SYNC.items() if k != "busy"}, "busy": storage.SYNC["busy"], **store.upload_stats()}}


@app.post("/api/storage/format")
async def storage_format(data: dict):
    """Efface et formate en ext4 un disque USB (confirmation « EFFACER » obligatoire)."""
    owner_only()
    if (data.get("confirm") or "").strip().upper() != "EFFACER":
        raise HTTPException(400, "Tapez EFFACER pour confirmer")
    try:
        msg = await asyncio.to_thread(store.format_usb, data.get("disk") or "")
    except ValueError as exc:
        raise HTTPException(400, str(exc))
    return {"message": msg}


@app.post("/api/storage/test")
async def storage_test(data: dict):
    """Teste une destination distante avec les valeurs du formulaire (mot de passe vide = celui enregistré)."""
    owner_only()
    cur = store.settings()["storage"]["remote"]
    r = {**cur, **{k: v for k, v in (data or {}).items() if k in ("type", "url", "username", "password", "region") and v not in (None, "")}}
    try:
        r = RemoteCfg(**r).model_dump()
    except Exception as exc:
        raise HTTPException(422, str(exc)[:300])
    ok, msg = await storage.test_remote(r)
    return {"ok": ok, "message": msg}


@app.post("/api/storage/sd-check")
async def storage_sd_check():
    """Vérifie tout de suite l'écrasement automatique des cartes SD Reolink (et l'active si demandé)."""
    owner_only()
    await storage.check_sd_overwrite()
    return {"ok": True, "sd": list(storage.SD_STATE.values())}


@app.post("/api/storage/sync")
async def storage_sync():
    owner_only()
    asyncio.create_task(storage.remote_sync(max_files=50))
    return {"ok": True}


# ---------------------------------------------------------------- mode vigilance
class Vigilance(BaseModel):
    on: bool


@app.post("/api/vigilance")
async def vigilance(body: Vigilance):
    """À la maison mais en alerte : caméras actives, analyse et notification à chaque détection."""
    owner_only()
    cfg = store.settings()
    cfg["vigilance"] = body.on
    store.save_settings(cfg)
    engine.PRIVACY_OVERRIDE.clear()
    store.event("vigilance", "Mode vigilance " + ("activé : caméras actives, notifications à chaque détection" if body.on else "désactivé"))
    if ha.available():
        await engine.apply_privacy()
    return {"ok": True, "vigilance": body.on}


# ---------------------------------------------------------------- automatisations Home Assistant en double
AUTO_ROLES = [
    ("privacy", r"vie.?priv|confidential|privacy"),
    ("night_reset", r"mode.?nuit|night.?mode"),
    ("clips", r"clip"),
    ("detection", r"analyse|detection|ia_|_ia$|notification"),
]


def _norm(text):
    t = (text or "").lower()
    for a, b in (("é", "e"), ("è", "e"), ("ê", "e"), ("à", "a"), ("ç", "c")):
        t = t.replace(a, b)
    return t


def ha_duplicates():
    """Automatisations Home Assistant qui font déjà ce que SENTINEL sait faire (caméras uniquement)."""
    out = []
    for e, st in sorted(ha._states.items()):
        if not e.startswith("automation."):
            continue
        name = (st.get("attributes") or {}).get("friendly_name") or e
        text = _norm(e + " " + name)
        if not re.search(r"cam|camera|video", text) or re.search(r"nettoyage|purge|cleanup|codec|flux|go2rtc", text):
            continue
        role = next((r for r, rx in AUTO_ROLES if re.search(rx, text)), None)
        if not role:
            continue
        out.append({"entity_id": e, "name": name, "role": role, "on": st.get("state") == "on",
                    "last_triggered": (st.get("attributes") or {}).get("last_triggered")})
    return out


class AutoToggle(BaseModel):
    entity_ids: list[str] = Field(default_factory=list, max_length=30)
    enable: bool = False


@app.get("/api/automations")
async def automations():
    owner_only()
    await ha.refresh_states(0)
    cfg = store.settings()
    return {"sentinel": cfg["automations"], "privacy_auto": cfg["privacy"]["auto"], "ha": ha_duplicates()}


@app.post("/api/automations/ha")
async def automations_toggle(body: AutoToggle):
    """Met en pause (ou réactive) des automatisations Home Assistant en double, uniquement parmi celles détectées."""
    owner_only()
    await ha.refresh_states(0)
    allowed = {a["entity_id"] for a in ha_duplicates()}
    ids = [e for e in body.entity_ids if e in allowed]
    if not ids:
        raise HTTPException(400, "Aucune automatisation reconnue.")
    try:
        await ha.call("automation", "turn_on" if body.enable else "turn_off", {"entity_id": ids})
    except ha.HAError as exc:
        ha_error(exc)
    names = ", ".join(ha.friendly(e) for e in ids)
    store.event("ha_automations", ("Réactivées" if body.enable else "Mises en pause") + f" dans Home Assistant : {names}")
    return {"ok": True, "count": len(ids)}


# ---------------------------------------------------------------- coffre-fort
VAULT_TOKENS = {}  # jeton → expiration (monotonic)
VAULT_TTL = 15 * 60


def vault_guard(token=""):
    owner_only()
    if not store.vault_pin_hash():
        return
    now_m = time.monotonic()
    for k in [k for k, v in VAULT_TOKENS.items() if v < now_m]:
        VAULT_TOKENS.pop(k, None)
    if token not in VAULT_TOKENS:
        raise HTTPException(401, "Coffre-fort verrouillé : saisissez votre code.")
    VAULT_TOKENS[token] = now_m + VAULT_TTL


def public_vault(item, token=""):
    k = f"?k={token}" if token else ""
    out = dict(item)
    out["url"] = f"api/vault/file/{item['id']}{k}"
    out["thumb_url"] = f"api/vault/file/{item['id']}{k}{'&' if k else '?'}thumb=1" if item.get("thumb") else ""
    out["is_video"] = item["file"].endswith(".mp4")
    return out


class VaultPin(BaseModel):
    pin: str = Field(default="", max_length=8)


class VaultNewPin(BaseModel):
    current: str = Field(default="", max_length=8)
    pin: str = Field(default="", max_length=8)


class VaultExtract(BaseModel):
    camera_id: str
    start: str
    end: str
    title: str = Field(default="", max_length=120)


class VaultEdit(BaseModel):
    title: str | None = Field(default=None, max_length=120)
    note: str | None = Field(default=None, max_length=1000)


def _vault_time(v):
    try:
        t = datetime.fromisoformat(v.replace("Z", "+00:00"))
    except ValueError:
        raise HTTPException(400, "Horodatage invalide")
    return t if t.tzinfo else t.replace(tzinfo=engine.local_tz())


@app.get("/api/vault/status")
def vault_status():
    owner_only()
    return {"locked": bool(store.vault_pin_hash()), **store.vault_usage()}


@app.post("/api/vault/unlock")
def vault_unlock(body: VaultPin):
    owner_only()
    if not store.check_vault_pin(body.pin):
        store.event("vault_denied", "Coffre-fort : code erroné")
        time.sleep(1)  # ralentit les essais
        raise HTTPException(403, "Code incorrect")
    token = secrets.token_urlsafe(18)
    VAULT_TOKENS[token] = time.monotonic() + VAULT_TTL
    return {"ok": True, "token": token, "ttl": VAULT_TTL}


@app.post("/api/vault/pin")
def vault_pin(body: VaultNewPin):
    owner_only()
    if not store.check_vault_pin(body.current):
        raise HTTPException(403, "Code actuel incorrect")
    if body.pin and not re.fullmatch(r"\d{4,8}", body.pin):
        raise HTTPException(400, "Le code doit faire 4 à 8 chiffres.")
    store.set_vault_pin(body.pin)
    VAULT_TOKENS.clear()
    store.event("vault_pin", "Code du coffre-fort " + ("modifié" if body.pin else "retiré"))
    return {"ok": True, "locked": bool(body.pin)}


@app.get("/api/vault")
def vault_list(request: Request):
    tok = request.headers.get("x-vault-token", "")
    vault_guard(tok)
    return {"items": [public_vault(i, tok) for i in store.vault_items()], **store.vault_usage()}


@app.post("/api/vault/extract")
async def vault_extract(body: VaultExtract, request: Request):
    vault_guard(request.headers.get("x-vault-token", ""))
    c = cam_or_404(body.camera_id)
    a, b = _vault_time(body.start), _vault_time(body.end)
    if b <= a:
        raise HTTPException(400, "La fin doit être après le début.")
    if (b - a).total_seconds() > 3600:
        raise HTTPException(400, "Une heure au maximum par extrait.")
    try:
        iid = await engine.vault_extract(c, a, b, body.title.strip())
    except RuntimeError as exc:
        raise HTTPException(404, str(exc))
    return {"ok": True, "id": iid}


@app.post("/api/vault/incident/{incident_id}")
def vault_incident(incident_id: int, request: Request):
    vault_guard(request.headers.get("x-vault-token", ""))
    inc = store.incident(incident_id)
    if not inc:
        raise HTTPException(404, "Événement introuvable")
    try:
        iid = engine.vault_from_incident(inc)
    except (RuntimeError, OSError) as exc:
        raise HTTPException(404, str(exc))
    return {"ok": True, "id": iid}


@app.patch("/api/vault/{item_id}")
def vault_edit(item_id: int, body: VaultEdit, request: Request):
    vault_guard(request.headers.get("x-vault-token", ""))
    if not store.vault_item(item_id):
        raise HTTPException(404, "Élément introuvable")
    store.update_vault(item_id, title=body.title, note=body.note)
    return {"ok": True}


@app.delete("/api/vault/{item_id}")
def vault_delete(item_id: int, request: Request, confirm: bool = False):
    vault_guard(request.headers.get("x-vault-token", ""))
    if not confirm:
        raise HTTPException(400, "Confirmation requise")
    item = store.vault_item(item_id)
    if not item or not store.delete_vault(item_id):
        raise HTTPException(404, "Élément introuvable")
    store.event("vault_deleted", f"Coffre-fort : « {item['title']} » supprimé", item["camera_id"])
    return {"ok": True}


@app.get("/api/vault/file/{item_id}")
def vault_file(item_id: int, request: Request, k: str = "", thumb: bool = False, download: bool = False):
    vault_guard(k or request.headers.get("x-vault-token", ""))
    item = store.vault_item(item_id)
    if not item:
        raise HTTPException(404, "Élément introuvable")
    target = store._vault_path(item["thumb"] if thumb else item["file"])
    if not target or not target.is_file():
        raise HTTPException(404, "Fichier introuvable")
    if download:
        return FileResponse(target, filename=f"{item['camera_id']}_{target.name}")
    if target.suffix == ".jpg":
        return FileResponse(target, media_type="image/jpeg", headers={"Cache-Control": "private, max-age=3600"})
    return ranged_file(target, request)


# ---------------------------------------------------------------- réglages et Home Assistant
def public_settings(cfg):
    cfg = json.loads(json.dumps(cfg))
    cfg["nvr"]["password_configured"] = bool(cfg["nvr"].get("password"))
    cfg["nvr"]["password"] = ""
    rem = cfg.get("storage", {}).get("remote", {})
    rem["password_configured"] = bool(rem.get("password"))
    rem["password"] = ""
    return cfg


@app.get("/api/settings")
def get_settings():
    return public_settings(store.settings())


@app.put("/api/settings")
def put_settings(data: dict):
    owner_only()
    cfg = store.settings()
    if isinstance(data.get("nvr"), dict) and not data["nvr"].get("password"):
        data["nvr"].pop("password", None)  # champ vide = conserver le mot de passe enregistré
    rem = (data.get("storage") or {}).get("remote") if isinstance(data.get("storage"), dict) else None
    if isinstance(rem, dict):
        rem.pop("password_configured", None)
        if not rem.get("password"):
            rem.pop("password", None)
    merged = store._merge(cfg, data)
    try:
        valid = SettingsModel(**merged).model_dump()
    except Exception as exc:
        raise HTTPException(422, str(exc)[:400])
    saved = store.save_settings(valid)
    store.reset_root()
    store.event("settings_updated", "Réglages mis à jour")
    return {"ok": True, "settings": public_settings(saved)}


@app.get("/api/ha/discover")
async def ha_discover(prefix: str):
    owner_only()
    await ha.refresh_states(0)
    return await ha.discover(prefix)


CAPS = [("ptz", "Orientation"), ("presets", "Positions"), ("privacy", "Confidentialité"), ("motion", "Mouvement"), ("siren", "Sirène"),
        ("night_vision", "Vision nocturne"), ("storage", "Carte SD"), ("reboot", "Redémarrage"), ("time_sync", "Heure")]


def capabilities(m):
    out = [{"key": k, "label": label, "ok": bool(all(m["ptz"].values()) if k == "ptz" else m.get(k))} for k, label in CAPS]
    out.append({"key": "switches", "label": f"{len(m.get('switches', []))} réglages", "ok": bool(m.get("switches"))})
    return out


def _words(text):
    return {w for w in re.split(r"[^a-z0-9]+", (text or "").lower().replace("é", "e").replace("è", "e")) if len(w) > 2}


@app.get("/api/setup/devices")
async def setup_devices():
    """Caméras Imou et Reolink de Home Assistant, avec leur correspondance et la caméra SENTINEL la plus probable."""
    owner_only()
    if not ha.available():
        raise HTTPException(503, "Home Assistant n'est pas connecté à SENTINEL.")
    await ha.refresh_states(0)
    devices = await ha.imou_devices()
    cams = store.cameras()
    out = []
    for d in devices:
        m = ha.mapping_for(d)
        words = _words(d["name"]) | _words(d["keyword"])
        guess = next((c["id"] for c in cams if words & (_words(c["name"]) | _words(c["location"]))), "")
        out.append({"id": d["id"], "name": d["name"], "keyword": d["keyword"], "brand": d.get("brand", "imou"), "mapping": m,
                    "capabilities": capabilities(m), "camera_guess": guess})
    return out


def _names(entities):
    return [{"entity_id": e, "name": ha.friendly(e), "state": ha.value(e)} for e in entities]


def go2rtc_streams():
    """Noms des flux déclarés dans /config/go2rtc.yaml (intégration WebRTC / go2rtc)."""
    path = Path(os.getenv("SENTINEL_HA_CONFIG", "/homeassistant")) / "go2rtc.yaml"
    names, inside = [], False
    try:
        lines = path.read_text(encoding="utf-8").splitlines()
    except OSError:
        return names
    for line in lines:
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        if not line.startswith(" "):
            inside = line.split(":", 1)[0].strip() == "streams"
            continue
        if inside:
            m = re.match(r"^  ([A-Za-z0-9_.-]+):", line)
            if m:
                names.append(m.group(1))
    return names


@app.get("/api/setup/go2rtc")
def setup_go2rtc():
    """Flux go2rtc disponibles et proposition pour chaque caméra (HD / SD)."""
    owner_only()
    names = go2rtc_streams()
    out = {}
    for c in store.cameras():
        words = _words(c["name"]) | _words(c["location"]) | _words(c["ha_map"].get("prefix"))
        words |= {w[:4] for w in words if len(w) >= 4}
        cand = [n for n in names if any(w in n.lower() or n.lower().startswith(w[:4]) for w in words)]
        hd = next((n for n in cand if re.search(r"(_hd|_main|4k)$", n)), next((n for n in cand if not n.endswith("_sd")), ""))
        sd = next((n for n in cand if n.endswith("_sd") or n.endswith("_sub")), "")
        out[c["id"]] = {"hd": hd, "sd": sd}
    return {"streams": names, "cameras": out}


@app.get("/api/setup/pickers")
async def setup_pickers():
    """Listes de choix pour les réglages (au lieu de saisir des identifiants à la main)."""
    owner_only()
    await ha.refresh_states(0)
    by = lambda *doms: sorted((e for e in ha._states if e.split(".", 1)[0] in doms), key=lambda e: ha.friendly(e).lower())
    notify = []
    try:
        for d in await ha.request("GET", "/services") or []:
            if d.get("domain") == "notify":
                notify = sorted(f"notify.{s}" for s in d.get("services", {}) if s.startswith("mobile_app_"))
    except ha.HAError:
        pass
    phones = [e for e in by("binary_sensor", "sensor") if re.search(r"charg|battery_state|etat_de_la_batterie", e)]
    return {
        "people": _names(by("person") + [e for e in by("binary_sensor") if re.search(r"present|presence", e)]),
        "engines": _names(by("ai_task")),
        "notify": [{"entity_id": n, "name": n.replace("notify.mobile_app_", "").replace("_", " ").title(), "state": ""} for n in notify],
        "guest": _names(by("input_boolean", "switch")),
        "alarm": _names(by("alarm_control_panel")),
        "media_player": _names(by("media_player")),
        "remote": _names(by("remote")),
        "phones": _names(phones),
        "shortcuts": _names(by("switch", "light", "input_boolean", "siren", "alarm_control_panel", "scene", "script", "lock", "cover", "fan")),
    }


@app.get("/api/setup/suggest")
async def setup_suggest():
    """Réglages recommandés, déduits de Home Assistant (rien n'est enregistré)."""
    owner_only()
    p = await setup_pickers()
    ids = lambda key: [x["entity_id"] for x in p[key]]
    people = [x["entity_id"] for x in p["people"] if x["state"] not in ("unknown", "unavailable", None)]
    engines = sorted(ids("engines"), key=lambda e: (0 if "claude" in e else 1, e))
    guest = next((e for e in ids("guest") if "invit" in e or "guest" in e), "")
    tv = next((e for e in ids("media_player") if re.search(r"tv|tele", e) and e.replace("media_player.", "remote.") in ids("remote")), "")
    return {
        "analysis": {"engines": engines},
        "presence": {"people": people, "guest_entity": guest, "alarm_entity": (ids("alarm") or [""])[0]},
        "notify": {"services": ids("notify")},
        "tv": {"media_player": tv, "remote": tv.replace("media_player.", "remote.") if tv else ""},
        "privacy": {"phones": [e for e in ids("phones") if "binary_sensor." in e][:4]},
    }


@app.get("/api/ha/entities")
async def ha_entities(domain: str = ""):
    owner_only()
    await ha.refresh_states()
    domains = {d for d in domain.split(",") if d}
    return [{"entity_id": e, "name": ha.friendly(e), "state": s["state"]}
            for e, s in sorted(ha._states.items()) if not domains or e.split(".", 1)[0] in domains][:3000]


@app.get("/api/ha/services")
async def ha_services(domain: str = "notify"):
    owner_only()
    try:
        data = await ha.request("GET", "/services")
    except ha.HAError as exc:
        ha_error(exc)
    for d in data or []:
        if d.get("domain") == domain:
            return sorted(f"{domain}.{s}" for s in d.get("services", {}))
    return []


@app.post("/api/tv/show")
async def tv_show():
    try:
        return await engine.show_on_tv()
    except ha.HAError as exc:
        ha_error(exc)


@app.get("/api/shortcuts")
async def shortcuts():
    if guest_mode():
        return []
    await ha.refresh_states()
    return [shortcut_info(e) for e in store.settings()["shortcuts"]]


@app.post("/api/shortcuts/toggle")
async def shortcut_toggle(cmd: EntityCommand):
    owner_only()
    if cmd.entity_id not in store.settings()["shortcuts"]:
        raise HTTPException(403, "Raccourci inconnu")
    try:
        await ha.toggle(cmd.entity_id)
    except ha.HAError as exc:
        ha_error(exc)
    await ha.refresh_states(0)
    return shortcut_info(cmd.entity_id)


# ---------------------------------------------------------------- journal technique
@app.get("/api/journal")
def journal(limit: int = 200):
    owner_only()
    with store.db() as con:
        return [dict(r) for r in con.execute("SELECT * FROM events ORDER BY id DESC LIMIT ?", (min(max(limit, 1), 1000),))]


@app.get("/api/events")  # compatibilité 0.3.x
def events(limit: int = 100):
    return journal(limit)

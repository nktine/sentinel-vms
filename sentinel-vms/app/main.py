import asyncio, json, logging, os, re, sqlite3, time
from contextlib import asynccontextmanager, contextmanager
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, IPvAnyAddress, field_validator

BASE = Path("/app/app")
DATA = Path("/data")
LIVE = DATA / "live"
RECORDINGS = DATA / "recordings"
EVENT_MEDIA = DATA / "events"
DB = DATA / "sentinel.db"
for folder in (DATA, LIVE, RECORDINGS, EVENT_MEDIA):
    folder.mkdir(parents=True, exist_ok=True)
os.chmod(DATA, 0o700)
logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
log = logging.getLogger("sentinel")
PROCESSES = {}
LOCK = asyncio.Lock()

DEFAULT_CAMERAS = [
    ("rex3d", "IMOU Rex 3D", "Intérieur"),
    ("cruiser2", "IMOU Cruiser 2", "Extérieur"),
]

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

def init_db():
    with db() as con:
        con.execute("""CREATE TABLE IF NOT EXISTS cameras(
            id TEXT PRIMARY KEY, name TEXT NOT NULL, location TEXT DEFAULT '',
            ip TEXT DEFAULT '', port INTEGER DEFAULT 554, username TEXT DEFAULT '',
            password TEXT DEFAULT '', rtsp_path TEXT DEFAULT '/cam/realmonitor?channel=1&subtype=0&unicast=true&proto=Onvif',
            enabled INTEGER DEFAULT 0, auto_record INTEGER DEFAULT 0, created_at TEXT, updated_at TEXT)""")
        con.execute("""CREATE TABLE IF NOT EXISTS events(
            id INTEGER PRIMARY KEY AUTOINCREMENT, camera_id TEXT, kind TEXT NOT NULL,
            message TEXT NOT NULL, created_at TEXT NOT NULL)""")
        con.execute("""CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL)""")
        con.execute("""CREATE TABLE IF NOT EXISTS event_media(event_id INTEGER PRIMARY KEY, snapshot TEXT, clip TEXT, category TEXT, analysis TEXT)""")
        for cid, name, location in DEFAULT_CAMERAS:
            con.execute("INSERT OR IGNORE INTO cameras(id,name,location,created_at,updated_at) VALUES(?,?,?,?,?)",
                        (cid, name, location, now(), now()))
        con.execute("INSERT OR IGNORE INTO settings(key,value) VALUES('retention_days','7')")
    # Importer les éventuels réglages JSON de la version initiale.
    legacy = DATA / "sentinel.json"
    if legacy.exists():
        try:
            old = json.loads(legacy.read_text())
            with db() as con:
                for cam in old.get("cameras", []):
                    if cam.get("id") in {x[0] for x in DEFAULT_CAMERAS}:
                        con.execute("""UPDATE cameras SET name=?,location=?,ip=?,username=?,password=?,enabled=?,updated_at=?
                            WHERE id=?""", (cam.get("name",""),cam.get("location",""),cam.get("ip",""),
                            cam.get("username",""),cam.get("password",""),int(bool(cam.get("enabled"))),now(),cam["id"]))
        except Exception:
            log.warning("Legacy settings migration skipped")
        else:
            legacy.rename(DATA / "sentinel.json.migrated")
    if DB.exists():
        os.chmod(DB, 0o600)

def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")

def event(kind, message, camera_id=None):
    with db() as con:
        con.execute("INSERT INTO events(camera_id,kind,message,created_at) VALUES(?,?,?,?)",
                    (camera_id, kind, message, now()))

def camera_rows():
    with db() as con:
        return [dict(r) for r in con.execute("SELECT * FROM cameras ORDER BY rowid")]

def public_camera(c):
    return {k: c[k] for k in ("id","name","location","ip","port","username","rtsp_path","enabled","auto_record")} | {
        "password_configured": bool(c.get("password")), "configured": bool(c.get("ip") and c.get("username") and c.get("password"))
    }

def rtsp_url(c):
    user = quote(c["username"] or "", safe="")
    password = quote(c["password"] or "", safe="")
    auth = f"{user}:{password}@" if user or password else ""
    path = c["rtsp_path"] or "/"
    if not path.startswith("/"):
        path = "/" + path
    return f"rtsp://{auth}{c['ip']}:{int(c['port'])}{path}"

def ffmpeg_ok():
    return os.system("command -v ffmpeg >/dev/null 2>&1") == 0

async def stop_process(key):
    proc = PROCESSES.pop(key, None)
    if proc and proc.returncode is None:
        proc.terminate()
        try:
            await asyncio.wait_for(proc.wait(), timeout=4)
        except asyncio.TimeoutError:
            proc.kill()
            await proc.wait()

async def start_process(key, args):
    await stop_process(key)
    proc = await asyncio.create_subprocess_exec(*args, stdout=asyncio.subprocess.DEVNULL,
                                                stderr=asyncio.subprocess.DEVNULL)
    PROCESSES[key] = proc
    return proc

async def start_live(camera_id):
    async with LOCK:
        c = next((x for x in camera_rows() if x["id"] == camera_id), None)
        if not c:
            raise HTTPException(404, "Caméra inconnue")
        if not c["enabled"] or not c["ip"] or not c["username"] or not c["password"]:
            raise HTTPException(400, "Activez et configurez la caméra (IP, identifiant et mot de passe).")
        if not ffmpeg_ok():
            raise HTTPException(503, "FFmpeg n'est pas installé dans cette version.")
        outdir = LIVE / camera_id
        outdir.mkdir(parents=True, exist_ok=True)
        for f in outdir.glob("*"):
            if f.is_file():
                f.unlink(missing_ok=True)
        args = ["ffmpeg","-hide_banner","-loglevel","error","-rtsp_transport","tcp","-i",rtsp_url(c),
                "-map","0:v:0","-an","-c:v","copy","-f","hls","-hls_time","2","-hls_list_size","8",
                "-hls_flags","delete_segments+append_list+omit_endlist",
                "-hls_segment_filename",str(outdir/"seg_%06d.ts"),str(outdir/"index.m3u8")]
        proc = await start_process("live:"+camera_id, args)
        event("stream_started", f"Flux en direct demandé pour {c['name']}", camera_id)
        return proc

async def start_recording(camera_id):
    async with LOCK:
        c = next((x for x in camera_rows() if x["id"] == camera_id), None)
        if not c or not c["enabled"] or not c["auto_record"] or not c["ip"] or not c["password"]:
            return
        if not ffmpeg_ok():
            return
        outdir = RECORDINGS / camera_id
        outdir.mkdir(parents=True, exist_ok=True)
        pattern = str(outdir / "%Y-%m-%d_%H-%M-%S.mp4")
        args = ["ffmpeg","-hide_banner","-loglevel","error","-rtsp_transport","tcp","-i",rtsp_url(c),
                "-map","0:v:0","-an","-c:v","copy","-f","segment","-segment_time","300",
                "-segment_atclocktime","1","-reset_timestamps","1","-strftime","1","-segment_format","mp4",pattern]
        proc = await start_process("record:"+camera_id, args)
        event("recording_started", f"Enregistrement automatique activé pour {c['name']}", camera_id)

async def reconcile_recordings():
    for c in camera_rows():
        key = "record:"+c["id"]
        proc = PROCESSES.get(key)
        if c["enabled"] and c["auto_record"] and c["ip"] and c["password"]:
            if proc is None or proc.returncode is not None:
                try:
                    await start_recording(c["id"])
                except Exception as exc:
                    log.warning("Recording start failed for %s: %s", c["id"], type(exc).__name__)
        elif proc:
            await stop_process(key)

async def maintenance():
    while True:
        try:
            await reconcile_recordings()
            with db() as con:
                days = int(con.execute("SELECT value FROM settings WHERE key='retention_days'").fetchone()[0])
            cutoff = time.time() - days * 86400
            for f in RECORDINGS.rglob("*.mp4"):
                if f.stat().st_mtime < cutoff:
                    f.unlink(missing_ok=True)
            for key, proc in list(PROCESSES.items()):
                if proc.returncode is not None:
                    PROCESSES.pop(key, None)
                    if key.startswith("record:"):
                        event("recording_stopped", "Le processus d'enregistrement s'est arrêté", key.split(":",1)[1])
        except Exception:
            log.exception("Maintenance error")
        await asyncio.sleep(20)

@asynccontextmanager
async def lifespan(app):
    init_db()
    task = asyncio.create_task(maintenance())
    yield
    task.cancel()
    for key in list(PROCESSES):
        await stop_process(key)

app = FastAPI(title="SENTINEL VMS", docs_url=None, redoc_url=None, lifespan=lifespan)
app.mount("/assets", StaticFiles(directory=str(BASE/"assets")), name="assets")
app.mount("/media/live", StaticFiles(directory=str(LIVE)), name="live-media")
app.mount("/media/recordings", StaticFiles(directory=str(RECORDINGS)), name="recording-media")
app.mount("/media/events", StaticFiles(directory=str(EVENT_MEDIA)), name="event-media")

class CameraUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    location: str = Field(default="", max_length=60)
    ip: str = Field(default="", max_length=100)
    port: int = Field(default=554, ge=1, le=65535)
    username: str = Field(default="", max_length=100)
    password: str = Field(default="", max_length=200)
    rtsp_path: str = Field(default="/cam/realmonitor?channel=1&subtype=0&unicast=true&proto=Onvif", max_length=500)
    enabled: bool = False
    auto_record: bool = False

    @field_validator("ip")
    @classmethod
    def validate_ip_or_host(cls, value):
        value = value.strip()
        if value and not re.fullmatch(r"[A-Za-z0-9.-]{1,100}", value):
            raise ValueError("Adresse IP ou nom d'hôte invalide")
        return value

    @field_validator("rtsp_path")
    @classmethod
    def validate_path(cls, value):
        value = value.strip()
        if not value.startswith("/"):
            value = "/" + value
        if "\r" in value or "\n" in value:
            raise ValueError("Chemin RTSP invalide")
        return value

class SettingsUpdate(BaseModel):
    retention_days: int = Field(ge=1, le=90)

@app.get("/", response_class=HTMLResponse)
def home():
    return (BASE/"index.html").read_text()

@app.get("/api/status")
def status():
    cams = camera_rows()
    live = sum(1 for c in cams if (p:=PROCESSES.get("live:"+c["id"])) and p.returncode is None)
    rec = sum(1 for c in cams if (p:=PROCESSES.get("record:"+c["id"])) and p.returncode is None)
    count = sum(1 for _ in RECORDINGS.rglob("*.mp4"))
    return {"application":"SENTINEL VMS","version":"0.3.2","state":"running","camera_count":len(cams),
            "configured_count":sum(1 for c in cams if c["ip"] and c["username"] and c["password"]),
            "live_count":live,"recording_count":rec,"archive_count":count,"ffmpeg":ffmpeg_ok()}

@app.get("/api/cameras")
def cameras():
    return [public_camera(c) for c in camera_rows()]

@app.put("/api/cameras/{camera_id}")
async def update_camera(camera_id: str, update: CameraUpdate):
    cams = camera_rows()
    old = next((c for c in cams if c["id"] == camera_id), None)
    if not old:
        raise HTTPException(404, "Caméra inconnue")
    item = update.model_dump()
    if not item["password"]:
        item["password"] = old["password"]
    with db() as con:
        con.execute("""UPDATE cameras SET name=?,location=?,ip=?,port=?,username=?,password=?,rtsp_path=?,
            enabled=?,auto_record=?,updated_at=? WHERE id=?""",
            (item["name"],item["location"],item["ip"],item["port"],item["username"],item["password"],
             item["rtsp_path"],int(item["enabled"]),int(item["auto_record"]),now(),camera_id))
    os.chmod(DB, 0o600)
    await stop_process("live:"+camera_id)
    await stop_process("record:"+camera_id)
    event("camera_updated", f"Configuration mise à jour : {item['name']}", camera_id)
    return {"ok":True,"camera":public_camera(next(c for c in camera_rows() if c["id"]==camera_id))}


@app.post("/api/cameras/{camera_id}/test")
async def test_camera(camera_id: str):
    c = next((x for x in camera_rows() if x["id"] == camera_id), None)
    if not c:
        raise HTTPException(404, "Caméra inconnue")
    if not c["ip"] or not c["username"] or not c["password"]:
        raise HTTPException(400, "Renseignez l'adresse, l'identifiant et le mot de passe avant le test.")
    if not ffmpeg_ok():
        raise HTTPException(503, "FFmpeg / ffprobe n'est pas installé.")
    try:
        proc = await asyncio.create_subprocess_exec(
            "ffprobe","-v","error","-rtsp_transport","tcp","-select_streams","v:0",
            "-show_entries","stream=codec_name,width,height","-of","json","-read_intervals","%+3",
            "-i",rtsp_url(c),stdout=asyncio.subprocess.PIPE,stderr=asyncio.subprocess.DEVNULL)
        stdout, _ = await asyncio.wait_for(proc.communicate(), timeout=10)
        if proc.returncode != 0:
            event("camera_test_failed", f"Échec du test de connexion : {c['name']}", camera_id)
            raise HTTPException(502, "Connexion RTSP impossible. Vérifiez l'adresse, les identifiants, le chemin RTSP et le réseau.")
        info = json.loads(stdout.decode("utf-8", errors="replace"))
        stream = (info.get("streams") or [{}])[0]
        event("camera_test_ok", f"Connexion RTSP validée : {c['name']}", camera_id)
        return {"ok":True,"codec":stream.get("codec_name","inconnu"),"width":stream.get("width"),"height":stream.get("height")}
    except asyncio.TimeoutError:
        event("camera_test_timeout", f"Délai dépassé lors du test : {c['name']}", camera_id)
        raise HTTPException(504, "La caméra ne répond pas dans le délai imparti.")

@app.post("/api/cameras/{camera_id}/live/start")
async def live_start(camera_id: str):
    await start_live(camera_id)
    return {"ok":True,"message":"Démarrage du flux demandé"}

@app.post("/api/cameras/{camera_id}/live/stop")
async def live_stop(camera_id: str):
    await stop_process("live:"+camera_id)
    return {"ok":True}

@app.get("/api/recordings")
def recordings(camera_id: str = ""):
    result=[]
    for f in RECORDINGS.rglob("*.mp4"):
        if camera_id and f.parent.name != camera_id:
            continue
        result.append({"name":f.name,"camera_id":f.parent.name,"size":f.stat().st_size,
                       "created":datetime.fromtimestamp(f.stat().st_mtime,timezone.utc).isoformat(),
                       "url":f"/media/recordings/{f.parent.name}/{f.name}"})
    return sorted(result,key=lambda x:x["created"],reverse=True)

@app.get("/api/events")
def events(limit: int = 100):
    with db() as con:
        return [dict(r) for r in con.execute("""SELECT e.*,m.snapshot,m.clip,m.category,m.analysis FROM events e LEFT JOIN event_media m ON m.event_id=e.id ORDER BY e.id DESC LIMIT ?""",(min(max(limit,1),500),))]

@app.delete("/api/events/{event_id}")
def delete_event(event_id: int, confirm: bool = False):
    if not confirm:
        raise HTTPException(400, "Confirmation requise")
    with db() as con:
        row=con.execute("SELECT snapshot,clip FROM event_media WHERE event_id=?",(event_id,)).fetchone()
        if not con.execute("SELECT 1 FROM events WHERE id=?",(event_id,)).fetchone():
            raise HTTPException(404, "Evenement introuvable")
        if row:
            for field in ("snapshot","clip"):
                if row[field]:
                    target=(EVENT_MEDIA/Path(row[field]).name).resolve()
                    if target.parent == EVENT_MEDIA.resolve(): target.unlink(missing_ok=True)
        con.execute("DELETE FROM event_media WHERE event_id=?",(event_id,))
        con.execute("DELETE FROM events WHERE id=?",(event_id,))
    return {"ok":True,"deleted":event_id}
@app.get("/api/settings")
def settings():
    with db() as con:
        return {"retention_days":int(con.execute("SELECT value FROM settings WHERE key='retention_days'").fetchone()[0])}

@app.put("/api/settings")
def update_settings(data: SettingsUpdate):
    with db() as con:
        con.execute("UPDATE settings SET value=? WHERE key='retention_days'",(str(data.retention_days),))
    event("settings_updated",f"Rétention des archives : {data.retention_days} jours")
    return {"ok":True}

@app.get("/api/health")
def health():
    return {"ok":True,"ffmpeg":ffmpeg_ok(),"database":DB.exists()}

@app.get("/api/cameras/{camera_id}/health")
async def camera_health(camera_id: str):
    c = next((x for x in camera_rows() if x["id"] == camera_id), None)
    if not c:
        raise HTTPException(404, "Caméra inconnue")
    if not c["enabled"] or not c["ip"] or not c["username"] or not c["password"]:
        return {"online": False, "configured": False}
    try:
        proc = await asyncio.create_subprocess_exec(
            "ffprobe", "-v", "error", "-rtsp_transport", "tcp", "-select_streams", "v:0",
            "-show_entries", "stream=codec_name,width,height", "-of", "json", "-read_intervals", "%+2",
            "-i", rtsp_url(c), stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.DEVNULL)
        out, _ = await asyncio.wait_for(proc.communicate(), timeout=7)
        if proc.returncode:
            return {"online": False, "configured": True}
        stream = (json.loads(out.decode("utf-8", errors="replace")).get("streams") or [{}])[0]
        return {"online": True, "configured": True, "codec": stream.get("codec_name"),
                "width": stream.get("width"), "height": stream.get("height")}
    except asyncio.TimeoutError:
        return {"online": False, "configured": True, "timeout": True}

@app.post("/api/cameras/{camera_id}/snapshot")
async def camera_snapshot(camera_id: str):
    c = next((x for x in camera_rows() if x["id"] == camera_id), None)
    if not c:
        raise HTTPException(404, "Caméra inconnue")
    if not c["enabled"] or not c["ip"] or not c["username"] or not c["password"]:
        raise HTTPException(400, "Caméra non configurée ou désactivée.")
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S_%f")
    filename = f"{camera_id}_{stamp}.jpg"
    target = EVENT_MEDIA / filename
    try:
        proc = await asyncio.create_subprocess_exec(
            "ffmpeg", "-hide_banner", "-loglevel", "error", "-rtsp_transport", "tcp",
            "-i", rtsp_url(c), "-frames:v", "1", "-q:v", "2", "-y", str(target),
            stdout=asyncio.subprocess.DEVNULL, stderr=asyncio.subprocess.DEVNULL)
        await asyncio.wait_for(proc.wait(), timeout=12)
        if proc.returncode or not target.exists() or target.stat().st_size < 1000:
            target.unlink(missing_ok=True)
            raise HTTPException(502, "Capture impossible : vérifiez le flux RTSP.")
    except asyncio.TimeoutError:
        target.unlink(missing_ok=True)
        raise HTTPException(504, "Délai dépassé pendant la capture.")
    with db() as con:
        cur = con.execute("INSERT INTO events(camera_id,kind,message,created_at) VALUES(?,?,?,?)",
                          (camera_id, "snapshot", f"Capture : {c['name']}", now()))
        event_id = cur.lastrowid
        con.execute("INSERT INTO event_media(event_id,snapshot,category,analysis) VALUES(?,?,?,?)",(event_id,filename,"manual",""))
    return {"ok": True, "event_id": event_id, "image": f"media/events/{filename}"}

@app.delete("/api/recordings/{camera_id}/{filename}")
def delete_recording(camera_id: str, filename: str):
    if camera_id not in {c["id"] for c in camera_rows()} or Path(filename).name != filename or not filename.endswith(".mp4"):
        raise HTTPException(400, "Archive invalide")
    folder = (RECORDINGS / camera_id).resolve()
    target = (folder / filename).resolve()
    if target.parent != folder or not target.is_file():
        raise HTTPException(404, "Archive introuvable")
    target.unlink()
    event("recording_deleted", f"Archive supprimée : {filename}", camera_id)
    return {"ok": True}

@app.get("/manifest.webmanifest")
def pwa_manifest():
    return FileResponse(BASE / "manifest.webmanifest", media_type="application/manifest+json")

@app.get("/sw.js")
def pwa_service_worker():
    return FileResponse(BASE / "sw.js", media_type="application/javascript",
                        headers={"Cache-Control":"no-cache","Service-Worker-Allowed":"./"})

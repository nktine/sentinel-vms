from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from pathlib import Path
import json, os

DATA = Path("/data")
DATA.mkdir(parents=True, exist_ok=True)
CONFIG = DATA / "sentinel.json"
DEFAULT = {
    "cameras": [
        {"id": "rex3d", "name": "IMOU Rex 3D", "location": "Intérieur", "ip": "", "username": "", "password": "", "enabled": False},
        {"id": "cruiser2", "name": "IMOU Cruiser 2", "location": "Extérieur", "ip": "", "username": "", "password": "", "enabled": False}
    ]
}

def load_config():
    if CONFIG.exists():
        try:
            data = json.loads(CONFIG.read_text())
            if isinstance(data, dict) and isinstance(data.get("cameras"), list):
                return data
        except Exception:
            pass
    return DEFAULT.copy()

def save_config(data):
    CONFIG.write_text(json.dumps(data, indent=2))

app = FastAPI(title="SENTINEL VMS", docs_url=None, redoc_url=None)
app.mount("/assets", StaticFiles(directory="/app/app/assets"), name="assets")

class CameraUpdate(BaseModel):
    name: str = Field(max_length=60)
    location: str = Field(default="", max_length=60)
    ip: str = Field(default="", max_length=100)
    username: str = Field(default="", max_length=100)
    password: str = Field(default="", max_length=200)
    enabled: bool = False

@app.get("/", response_class=HTMLResponse)
def home():
    return Path("/app/app/index.html").read_text()

@app.get("/api/status")
def status():
    cfg = load_config()
    return {"application": "SENTINEL VMS", "version": "0.1.0", "state": "running",
            "camera_count": len(cfg["cameras"]), "configured_count": sum(1 for c in cfg["cameras"] if c.get("ip")),
            "video_engine": "not_configured", "recording": "not_available"}

@app.get("/api/cameras")
def cameras():
    # Do not return camera passwords to the browser.
    return [{**{k:v for k,v in c.items() if k != "password"}, "password_configured": bool(c.get("password"))} for c in load_config()["cameras"]]

@app.put("/api/cameras/{camera_id}")
def update_camera(camera_id: str, update: CameraUpdate):
    cfg = load_config()
    for i, camera in enumerate(cfg["cameras"]):
        if camera["id"] == camera_id:
            item = update.model_dump()
            if not item["password"]:
                item["password"] = camera.get("password", "")
            item["id"] = camera_id
            cfg["cameras"][i] = item
            save_config(cfg)
            return {"ok": True, "camera": {k:v for k,v in item.items() if k != "password"}}
    raise HTTPException(status_code=404, detail="Caméra inconnue")

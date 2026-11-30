"""Pont vers Home Assistant via l'API du Supervisor (homeassistant_api: true).

Toutes les commandes Imou (PTZ, positions, réglages, vie privée, maintenance), l'analyse IA (ai_task),
les notifications, la TV et les raccourcis passent par ici. Aucun identifiant n'est exposé au navigateur.
"""
import asyncio
import json
import logging
import os
import re
import time
import urllib.error
import urllib.request

log = logging.getLogger("sentinel.ha")

TOKEN = os.getenv("SUPERVISOR_TOKEN", "")
BASE = os.getenv("SENTINEL_HA_URL", "http://supervisor/core/api").rstrip("/")
ENTITY_RE = re.compile(r"^[a-z_]+\.[a-z0-9_]+$")

_states = {}
_states_at = 0.0
_lock = asyncio.Lock()


class HAError(Exception):
    pass


def available():
    return bool(TOKEN)


def valid_entity(entity_id, domains=None):
    if not isinstance(entity_id, str) or not ENTITY_RE.match(entity_id):
        return False
    return not domains or entity_id.split(".", 1)[0] in domains


def _request(method, path, body=None, timeout=15):
    if not TOKEN:
        raise HAError("Home Assistant n'est pas joignable (API non autorisée pour l'application).")
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method,
                                 headers={"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read()
    except urllib.error.HTTPError as exc:
        detail = ""
        try:
            detail = exc.read().decode("utf-8", "replace")[:300]
        except Exception:
            pass
        raise HAError(f"Home Assistant a refusé la demande ({exc.code}) {detail}".strip()) from None
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise HAError(f"Home Assistant injoignable : {type(exc).__name__}") from None
    return json.loads(raw) if raw else None


async def request(method, path, body=None, timeout=15):
    return await asyncio.to_thread(_request, method, path, body, timeout)


async def refresh_states(max_age=1.5):
    """Met en cache tous les états (un seul appel pour tout le monde)."""
    global _states, _states_at
    if not TOKEN:
        return _states
    async with _lock:
        if time.monotonic() - _states_at < max_age:
            return _states
        try:
            data = await request("GET", "/states", timeout=10)
            _states = {s["entity_id"]: s for s in data or []}
            _states_at = time.monotonic()
        except HAError as exc:
            log.debug("states refresh failed: %s", exc)
    return _states


def state(entity_id):
    return _states.get(entity_id) if entity_id else None


def value(entity_id, default=None):
    s = state(entity_id)
    return s["state"] if s else default


def friendly(entity_id):
    s = state(entity_id)
    return (s or {}).get("attributes", {}).get("friendly_name") or entity_id


async def call(domain, service, data=None, response=False, timeout=20):
    path = f"/services/{domain}/{service}" + ("?return_response" if response else "")
    result = await request("POST", path, data or {}, timeout=timeout)
    global _states_at
    _states_at = 0  # forcer la relecture des états après une commande
    if response and isinstance(result, dict):
        return result.get("service_response", result)
    return result


async def toggle(entity_id):
    domain = entity_id.split(".", 1)[0]
    cur = value(entity_id)
    if domain == "button":
        return await call("button", "press", {"entity_id": entity_id})
    if domain == "scene" or domain == "script":
        return await call(domain, "turn_on", {"entity_id": entity_id})
    if domain == "alarm_control_panel":
        service = "alarm_disarm" if cur and cur != "disarmed" else "alarm_arm_away"
        return await call(domain, service, {"entity_id": entity_id})
    if domain == "lock":
        return await call(domain, "unlock" if cur == "locked" else "lock", {"entity_id": entity_id})
    return await call("homeassistant", "toggle", {"entity_id": entity_id})


def discover(prefix):
    """Propose une correspondance d'entités Imou à partir d'un préfixe (ex. « salon_rex_3d »)."""
    prefix = (prefix or "").strip().lower()
    if not prefix:
        return {"entities": [], "mapping": {}}
    ents = sorted(e for e in _states if e.split(".", 1)[1].startswith(prefix))

    def find(domain, *words):
        for w in words:
            for e in ents:
                if e.startswith(domain + ".") and w in e.split(".", 1)[1][len(prefix):]:
                    return e
        return ""

    mapping = {
        "prefix": prefix,
        "motion": find("binary_sensor", "human", "humain", "personne", "motion", "mouvement"),
        "privacy": find("switch", "privacy", "prive", "vie_privee", "mode_prive", "close_camera"),
        "ptz": {
            "up": find("button", "ptz_haut", "ptz_up", "_up"),
            "down": find("button", "ptz_bas", "ptz_down", "_down"),
            "left": find("button", "ptz_gauche", "ptz_left", "_left"),
            "right": find("button", "ptz_droite", "ptz_right", "_right"),
        },
        "presets": find("select", "collection_point", "preset", "position"),
        "night_vision": find("select", "night", "nocturne", "vision"),
        "storage": find("sensor", "stockage", "storage", "sd_card", "carte_sd"),
        "status": find("sensor", "etat", "status", "state"),
        "reboot": find("button", "redemarrer", "reboot", "restart"),
        "time_sync": find("button", "date_and_time", "synchro", "time"),
    }
    used = {v for v in mapping.values() if isinstance(v, str)} | set(mapping["ptz"].values())
    mapping["switches"] = [e for e in ents if e.startswith("switch.") and e not in used]
    return {"entities": [{"entity_id": e, "name": friendly(e), "state": value(e)} for e in ents], "mapping": mapping}

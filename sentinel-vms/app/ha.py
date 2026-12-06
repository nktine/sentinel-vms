"""Pont vers Home Assistant via l'API du Supervisor (homeassistant_api: true).

Toutes les commandes des caméras Imou et Reolink (PTZ, positions, réglages, vie privée, maintenance), l'analyse IA (ai_task),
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

def container_env(name):
    """Variable d'environnement du conteneur, y compris quand s6-overlay ne la transmet pas."""
    if os.getenv(name):
        return os.getenv(name)
    for folder in ("/run/s6/container_environment", "/var/run/s6/container_environment"):
        try:
            value = open(os.path.join(folder, name), encoding="utf-8").read().strip()
        except OSError:
            continue
        if value:
            return value
    return ""


def _token():
    """Jeton du Supervisor. Avec s6-overlay, l'environnement du conteneur n'est pas toujours transmis à la
    commande : on le relit alors dans /run/s6/container_environment."""
    for name in ("SUPERVISOR_TOKEN", "HASSIO_TOKEN"):
        if os.getenv(name):
            return os.getenv(name)
        for folder in ("/run/s6/container_environment", "/var/run/s6/container_environment"):
            try:
                value = open(os.path.join(folder, name), encoding="utf-8").read().strip()
            except OSError:
                continue
            if value:
                return value
    return ""


TOKEN = _token()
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


async def template(tpl, timeout=15):
    """Rend un modèle Jinja côté Home Assistant (accès aux appareils et intégrations)."""
    if not TOKEN:
        raise HAError("Home Assistant n'est pas joignable.")
    def _do():
        req = urllib.request.Request(BASE + "/template", data=json.dumps({"template": tpl}).encode(), method="POST",
                                     headers={"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as exc:
            raise HAError(f"Modèle refusé ({exc.code})") from None
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            raise HAError(f"Home Assistant injoignable : {type(exc).__name__}") from None
    return await asyncio.to_thread(_do)


# Motifs des entités des intégrations Imou (Imou Life, Imou cloud, Dahua locale « LC ») et Reolink.
ANCHORS = ("_ptz_haut", "_ptz_up", "_go_to_collection_point", "_mode_confidentialite", "_privacy", "_mode_vision_nocturne",
           "_night_vision", "_redemarrer", "_restart_device", "_stockage_utilise", "_arret_ptz", "_ptz_stop", "_mode_jour_nuit",
           "_day_night")
ROLES = {
    "privacy": ("switch", ("mode_confidentialite", "confidentialite", "privacy", "vie_privee", "mode_prive", "close_camera")),
    "presets": ("select", ("collection_point", "prereglage", "preset")),
    "night_vision": ("select", ("vision_nocturne", "night_vision", "nightvision", "mode_jour_nuit", "day_night")),
    "storage": ("sensor", ("stockage_utilise", "storage_used", "sd_card", "stockage")),
    "status": ("sensor", ("_etat", "_status", "_state")),
    "reboot": ("button", ("redemarrer", "restart", "reboot")),
    "time_sync": ("button", ("date_and_time", "synchroniser", "sync_time")),
    "motion": ("binary_sensor", ("motion_alarm", "human", "personne", "motion", "mouvement")),
    "siren": ("siren", ("sirene", "siren")),
    # Reolink : un appui sur une flèche lance le mouvement, « arrêt PTZ » l'interrompt
    "ptz_stop": ("button", ("arret_ptz", "ptz_stop")),
    "guard": ("button", ("aller_au_point_de_garde", "guard_go_to", "go_to_guard")),
}
PTZ = {"up": ("ptz_haut", "ptz_up"), "down": ("ptz_bas", "ptz_down"), "left": ("ptz_gauche", "ptz_left"), "right": ("ptz_droite", "ptz_right")}
# Interrupteurs Imou utiles dans l'interface (dans cet ordre), les autres restent disponibles en mode avancé.
USEFUL_SWITCHES = ("suivi_automatique", "auto_track", "detection_de_personne", "human", "detection_de_mouvement", "motion_detect", "pet_detection", "animal",
                   "alarme_de_bruit_anormal", "abnormal", "alarm_linked_siren", "alarm_linked_white_light", "lumiere_blanche",
                   "white_light", "spotlight", "suivi_intelligent", "smart_track", "wide_dynamic_range", "wdr", "flip_image",
                   "voyant", "indicator", "enregistrement_audio", "audio", "prompt_sound",
                   # Reolink
                   "lumieres_infrarouges", "infra_red", "point_de_garde", "guard_return",
                   "enregistrer", "record", "sirene_lors_de", "siren_on_event")
# Interrupteurs Reolink sans intérêt dans SENTINEL (notifications de l'appli Reolink, e-mail, FTP).
HIDDEN_SWITCHES = ("e_mail", "email", "ftp", "notifications_push", "push_notif")


def _anchor_prefix(anchor):
    stem = anchor.split(".", 1)[1]
    for a in ANCHORS:
        if stem.endswith(a):
            return stem[: -len(a)]
    return ""


async def imou_devices():
    """Liste les caméras (Imou, Reolink) vues par Home Assistant : [{id, name, keyword, brand, entities}]."""
    anchors = sorted(e for e in _states if any(e.endswith(a) or (a + "_") in e for a in ANCHORS))
    if not anchors:
        return []
    tpl = ("{% set ns = namespace(out=[]) %}{% for e in " + json.dumps(anchors) + " %}{% set d = device_id(e) %}"
           "{% if d %}{% set ns.out = ns.out + [[e, d, device_attr(d, 'name_by_user') or device_attr(d, 'name') or '', device_entities(d),"
           " device_attr(d, 'manufacturer') or '']] %}"
           "{% endif %}{% endfor %}{{ ns.out | tojson }}")
    try:
        rows = json.loads(await template(tpl))
    except (HAError, ValueError):
        rows = [[e, e.split(".", 1)[1].split("_")[0], e.split(".", 1)[1].split("_")[0], [], ""] for e in anchors]
    devices = {}
    for row in rows:
        anchor, dev, name, ents = row[:4]
        maker = row[4] if len(row) > 4 else ""
        d = devices.setdefault(dev, {"id": dev, "name": name or dev, "entities": set(), "anchors": [], "maker": maker})
        # entités désactivées (sans état) ignorées : elles ne sont pas pilotables
        d["entities"].update(e for e in (ents or [anchor]) if e in _states)
        d["entities"].add(anchor)
        d["anchors"].append(anchor)
    out = []
    for d in devices.values():
        stems = [e.split(".", 1)[1] for e in d["entities"]]
        prefixes = [p for p in (_anchor_prefix(a) for a in d["anchors"]) if p]
        keyword = (max(set(prefixes), key=prefixes.count) if prefixes else "") \
            or os.path.commonprefix(stems).rstrip("_") or d["name"].lower().replace(" ", "_")
        brand = "reolink" if "reolink" in (d["maker"] or "").lower() or any("_arret_ptz" in e for e in d["entities"]) else "imou"
        out.append({"id": d["id"], "name": d["name"], "keyword": keyword, "brand": brand, "entities": sorted(d["entities"])})
    return sorted(out, key=lambda x: x["name"].lower())


def _pick(entities, domain, words):
    for w in words:
        for e in entities:
            if e.startswith(domain + ".") and w in e.split(".", 1)[1]:
                return e
    return ""


def mapping_for(device):
    """Correspondance complète d'un appareil Imou ; le capteur de mouvement et le réglage de l'heure
    viennent parfois d'un autre appareil (intégration locale) : on les cherche par mot-clé."""
    ents = device["entities"]
    kw = device["keyword"]
    related = [e for e in _states if kw and kw in e.split(".", 1)[1]]
    m = {"prefix": kw, "brand": device.get("brand", "imou"), "ptz": {k: _pick(ents, "button", w) for k, w in PTZ.items()},
         "switches": []}
    for role, (domain, words) in ROLES.items():
        m[role] = _pick(ents, domain, words) or (_pick(related, domain, words) if role in ("motion", "time_sync", "siren") else "")
    if any(w in (m.get("status") or "") for w in ("jour_nuit", "day_night")):
        m["status"] = ""  # Reolink : « état jour/nuit » n'est pas l'état de la caméra
    used = {v for v in m.values() if isinstance(v, str)}
    switches = [e for e in ents if e.startswith("switch.") and e not in used and value(e) not in (None, "unknown", "unavailable")
                and not any(h in e for h in HIDDEN_SWITCHES)]
    rank = lambda e: next((i for i, w in enumerate(USEFUL_SWITCHES) if w in e), 99)
    m["switches"] = sorted(switches, key=rank)
    return m


async def discover(prefix):
    """Compatibilité : correspondance à partir d'un mot-clé ou d'un identifiant d'appareil."""
    prefix = (prefix or "").strip().lower()
    devices = await imou_devices()
    dev = next((d for d in devices if d["id"] == prefix or d["keyword"] == prefix), None) \
        or next((d for d in devices if prefix and prefix in d["keyword"]), None)
    if not dev:
        return {"entities": [], "mapping": {}, "devices": devices}
    return {"entities": [{"entity_id": e, "name": friendly(e), "state": value(e)} for e in dev["entities"]],
            "mapping": mapping_for(dev), "device": dev, "devices": devices}


# ---------------------------------------------------------------- WebSocket et carte SD Reolink
WS_URL = os.getenv("SENTINEL_HA_WS", "ws://supervisor/core/websocket")
CORE_URL = os.getenv("SENTINEL_HA_CORE", "http://supervisor/core").rstrip("/")


async def ws_command(payload, timeout=25):
    """Commande WebSocket de Home Assistant (navigation et lecture des médias, absentes de l'API REST)."""
    if not TOKEN:
        raise HAError("Home Assistant n'est pas joignable (API non autorisée pour l'application).")
    try:
        import websockets
    except ImportError:
        raise HAError("Module websockets absent : mettez SENTINEL à jour.") from None
    try:
        async with asyncio.timeout(timeout):
            async with websockets.connect(WS_URL, max_size=None, open_timeout=10) as ws:
                await ws.recv()  # auth_required
                await ws.send(json.dumps({"type": "auth", "access_token": TOKEN}))
                if json.loads(await ws.recv()).get("type") != "auth_ok":
                    raise HAError("Home Assistant a refusé la connexion WebSocket.")
                await ws.send(json.dumps({"id": 1, **payload}))
                while True:
                    msg = json.loads(await ws.recv())
                    if msg.get("id") == 1 and msg.get("type") == "result":
                        if not msg.get("success"):
                            raise HAError((msg.get("error") or {}).get("message") or "Demande refusée")
                        return msg.get("result")
    except HAError:
        raise
    except Exception as exc:  # connexion coupée, délai dépassé…
        raise HAError(f"Home Assistant injoignable (WebSocket) : {type(exc).__name__}") from None


_reolink_targets = {}
_sd_cache = {}


async def reolink_target(c):
    """(entrée d'intégration Reolink, voie) de la caméra, d'après ses entités Home Assistant."""
    ents = [e for e in (c.get("ha_map") or {}).values() if isinstance(e, str) and valid_entity(e)]
    if not ents:
        raise HAError("Associez d'abord la caméra à son appareil Home Assistant (Réglages → Caméras).")
    key = c["id"] + "|" + ",".join(sorted(ents))
    if key in _reolink_targets:
        return _reolink_targets[key]
    tpl = ("{% for e in " + json.dumps(ents) + " %}{% set i = config_entry_id(e) %}"
           "{% if i and config_entry_attr(i, 'domain') == 'reolink' %}{{ i }}{% break %}{% endif %}{% endfor %}")
    entry = (await template(tpl)).strip()
    if not entry:
        raise HAError("Aucune intégration Reolink trouvée pour cette caméra dans Home Assistant.")
    ch = int(c.get("nvr_channel") or 0)
    target = (entry, ch - 1 if ch > 0 else 0)
    _reolink_targets[key] = target
    return target


def _sd_time(s, tz):
    from datetime import datetime
    return datetime.strptime(s, "%Y%m%d%H%M%S").replace(tzinfo=tz)


async def reolink_sd_files(c, day, tz, stream="main"):
    """Enregistrements de la carte SD d'une caméra Reolink pour un jour (via l'intégration Reolink de Home Assistant),
    triés par heure : [{"id", "start", "end"}]."""
    import time as _t
    entry, ch = await reolink_target(c)
    key = (entry, ch, stream, day.isoformat())
    hit = _sd_cache.get(key)
    from datetime import date as _date
    ttl = 60 if day >= _date.today() else 3600
    if hit and _t.monotonic() - hit[0] < ttl:
        return hit[1]
    mid = f"media-source://reolink/DAY|{entry}|{ch}|{stream}|{day.year}|{day.month}|{day.day}"
    try:
        res = await ws_command({"type": "media_source/browse_media", "media_content_id": mid})
    except HAError as exc:
        if "injoignable" in str(exc) or "refusé" in str(exc):
            raise
        res = {}  # pas d'enregistrement ce jour
    files = []
    for item in (res or {}).get("children") or []:
        ident = (item.get("media_content_id") or "").split("reolink/", 1)[-1].split("|", 6)
        if len(ident) != 7 or ident[0] != "FILE":
            continue
        try:
            files.append({"id": item["media_content_id"], "start": _sd_time(ident[5], tz), "end": _sd_time(ident[6], tz),
                          "thumb": item.get("thumbnail") or ""})  # vignette fournie depuis Home Assistant 2026.12
        except ValueError:
            continue
    files.sort(key=lambda f: f["start"])
    _sd_cache[key] = (_t.monotonic(), files)
    return files


async def resolve_media(media_content_id):
    """(adresse relative à Home Assistant, type MIME) d'un média, telle que le navigateur peut la lire."""
    res = await ws_command({"type": "media_source/resolve_media", "media_content_id": media_content_id})
    url = (res or {}).get("url") or ""
    if not url.startswith("/"):
        raise HAError("Lien de lecture inattendu renvoyé par Home Assistant.")
    return url, (res or {}).get("mime_type") or ""


async def media_sources(media_content_id):
    """Adresses internes d'un média Home Assistant, de la plus sûre à la plus simple : [(url, en-tête ou "")].
    1) via le proxy du Supervisor avec le jeton de l'application ; 2) directement sur Home Assistant avec le lien signé."""
    res = await ws_command({"type": "media_source/resolve_media", "media_content_id": media_content_id})
    url = (res or {}).get("url") or ""
    if not url.startswith("/"):
        raise HAError("Lien de lecture inattendu renvoyé par Home Assistant.")
    path = url.split("?", 1)[0]
    direct = os.getenv("SENTINEL_HA_DIRECT", "http://homeassistant:8123").rstrip("/")
    return [(CORE_URL + path, auth_header()), (direct + url, "")]


_DISK = {"at": 0.0, "value": None}


def disk_wear():
    """Usure du disque de Home Assistant en % (Supervisor, /host/info → disk_life_time), ou None si inconnue.
    Mise en cache 1 h."""
    import time as _t
    if _t.monotonic() - _DISK["at"] < 3600 and _DISK["at"]:
        return _DISK["value"]
    value = None
    try:
        req = urllib.request.Request(os.getenv("SENTINEL_SUPERVISOR", "http://supervisor") + "/host/info",
                                     headers={"Authorization": f"Bearer {TOKEN}"})
        with urllib.request.urlopen(req, timeout=8) as r:
            v = (json.loads(r.read().decode()).get("data") or {}).get("disk_life_time")
        value = float(v) if v is not None else None
    except (urllib.error.URLError, TimeoutError, OSError, ValueError):
        value = None
    _DISK.update(at=_t.monotonic(), value=value)
    return value


def fetch_thumbnail(url, timeout=10):
    """Vignette d'un média Home Assistant (adresse relative /api/…) : via le proxy du Supervisor avec le jeton
    de l'application, puis directement sur Home Assistant (lien signé). Renvoie (octets, type)."""
    if not url.startswith("/api/"):
        raise HAError("Vignette inattendue")
    direct = os.getenv("SENTINEL_HA_DIRECT", "http://homeassistant:8123").rstrip("/")
    last = None
    for full, auth in ((CORE_URL + url, True), (direct + url, False)):
        req = urllib.request.Request(full, headers={"Authorization": f"Bearer {TOKEN}"} if auth and TOKEN else {})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                data = r.read(2_000_000)
                return data, r.headers.get("Content-Type") or "image/jpeg"
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            last = exc
    raise HAError(f"Vignette indisponible : {type(last).__name__}")


def auth_header():
    return f"Authorization: Bearer {TOKEN}\r\n"

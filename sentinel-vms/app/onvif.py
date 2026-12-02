"""Recherche des caméras sur le réseau local et lecture ONVIF de leurs flux.

L'application tourne dans un conteneur sans accès au multicast : on interroge donc directement chaque
adresse du réseau (/24) sur les ports habituels des caméras (RTSP 554, web 80/8000/8080, ONVIF 2020 des
Tapo). Pour chaque appareil qui répond en ONVIF, on lit sa marque et son modèle ; avec l'identifiant et
le mot de passe de la caméra, on récupère les adresses RTSP exactes du flux principal et du sous-flux.
"""
import asyncio
import base64
import hashlib
import ipaddress
import os
import re
import secrets
import urllib.error
import urllib.request
from datetime import datetime, timezone
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET

RTSP_PORTS = (554, 8554)
WEB_PORTS = (80, 8000, 8080, 2020)
SOAP_PATHS = ("/onvif/device_service", "/onvif/device_service/")

# Adresses RTSP habituelles quand la caméra ne parle pas ONVIF (ou sans mot de passe)
BRANDS = {
    "reolink": ("/h264Preview_01_main", "/h264Preview_01_sub"),
    "imou": ("/cam/realmonitor?channel=1&subtype=0", "/cam/realmonitor?channel=1&subtype=1"),
    "dahua": ("/cam/realmonitor?channel=1&subtype=0", "/cam/realmonitor?channel=1&subtype=1"),
    "hikvision": ("/Streaming/Channels/101", "/Streaming/Channels/102"),
    "tapo": ("/stream1", "/stream2"),
    "tp-link": ("/stream1", "/stream2"),
    "axis": ("/axis-media/media.amp", "/axis-media/media.amp?resolution=640x360"),
    "uniview": ("/unicast/c1/s0/live", "/unicast/c1/s1/live"),
    "amcrest": ("/cam/realmonitor?channel=1&subtype=0", "/cam/realmonitor?channel=1&subtype=1"),
    "foscam": ("/videoMain", "/videoSub"),
    "ezviz": ("/h264/ch1/main/av_stream", "/h264/ch1/sub/av_stream"),
}

NS = {"s": "http://www.w3.org/2003/05/soap-envelope",
      "tds": "http://www.onvif.org/ver10/device/wsdl",
      "trt": "http://www.onvif.org/ver10/media/wsdl",
      "tt": "http://www.onvif.org/ver10/schema"}


# ---------------------------------------------------------------- réseau à parcourir
def _supervisor_networks():
    """Réseaux IPv4 de la machine Home Assistant (API Supervisor), ex. 192.168.1.0/24."""
    token = os.getenv("SUPERVISOR_TOKEN") or os.getenv("HASSIO_TOKEN")
    if not token:
        return []
    req = urllib.request.Request("http://supervisor/network/info", headers={"Authorization": f"Bearer {token}"})
    try:
        import json
        with urllib.request.urlopen(req, timeout=5) as r:
            data = json.loads(r.read())["data"]
    except (urllib.error.URLError, OSError, ValueError, KeyError):
        return []
    nets = []
    for itf in data.get("interfaces", []):
        if not itf.get("connected") or not itf.get("ipv4"):
            continue
        for addr in itf["ipv4"].get("address") or []:
            try:
                net = ipaddress.ip_interface(addr).network
            except ValueError:
                continue
            if net.is_private and not net.is_loopback and not str(net).startswith("172.30."):
                nets.append(net)
    return nets


def networks(extra=None, camera_ips=()):
    """/24 à parcourir : celui demandé, sinon ceux de Home Assistant et des caméras déjà connues."""
    out = []
    candidates = []
    if extra:
        candidates.append(extra)
    else:
        candidates += [str(n) for n in _supervisor_networks()]
        candidates += [f"{ip}/24" for ip in camera_ips if ip]
    for c in candidates:
        try:
            c = c.strip()
            itf = ipaddress.ip_interface(c if "/" in c else c + "/24")
        except ValueError:
            continue
        net = itf.network
        if net.version != 4 or not net.is_private:
            continue
        if net.prefixlen < 24:  # on reste raisonnable : le /24 autour de l'adresse donnée
            net = ipaddress.ip_network(f"{itf.ip}/24", strict=False)
        if net not in out:
            out.append(net)
    return out[:4]


async def _open(ip, port, timeout):
    try:
        _, w = await asyncio.wait_for(asyncio.open_connection(str(ip), port), timeout)
        w.close()
        return True
    except (OSError, asyncio.TimeoutError):
        return False


async def scan(nets, timeout=0.7, limit=200):
    """{ip: [ports ouverts]} pour chaque hôte qui a un port caméra ouvert."""
    sem = asyncio.Semaphore(limit)
    found = {}

    async def probe(ip, port):
        async with sem:
            if await _open(ip, port, timeout):
                found.setdefault(str(ip), []).append(port)

    jobs = [probe(ip, p) for net in nets for ip in net.hosts() for p in (*RTSP_PORTS, *WEB_PORTS)]
    await asyncio.gather(*jobs)
    return {ip: sorted(ps) for ip, ps in sorted(found.items(), key=lambda x: ipaddress.ip_address(x[0]))}


# ---------------------------------------------------------------- ONVIF (SOAP)
def _security(user, password):
    """En-tête WS-Security UsernameToken (mot de passe condensé, jamais envoyé en clair)."""
    nonce = secrets.token_bytes(16)
    created = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")
    digest = base64.b64encode(hashlib.sha1(nonce + created.encode() + password.encode()).digest()).decode()
    return ('<s:Header><Security s:mustUnderstand="1" xmlns="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd">'
            f'<UsernameToken><Username>{_x(user)}</Username>'
            '<Password Type="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-username-token-profile-1.0#PasswordDigest">'
            f'{digest}</Password><Nonce EncodingType="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-soap-message-security-1.0#Base64Binary">'
            f'{base64.b64encode(nonce).decode()}</Nonce>'
            f'<Created xmlns="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-utility-1.0.xsd">{created}</Created>'
            '</UsernameToken></Security></s:Header>')


def _x(v):
    return (v or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def _soap(url, body, user=None, password=None, timeout=4):
    head = _security(user, password) if user else ""
    env = (f'<?xml version="1.0" encoding="UTF-8"?><s:Envelope xmlns:s="{NS["s"]}" xmlns:tds="{NS["tds"]}" '
           f'xmlns:trt="{NS["trt"]}" xmlns:tt="{NS["tt"]}">{head}<s:Body>{body}</s:Body></s:Envelope>')
    req = urllib.request.Request(url, data=env.encode(), method="POST",
                                 headers={"Content-Type": "application/soap+xml; charset=utf-8"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            raw = r.read(400_000)
    except urllib.error.HTTPError as exc:
        raw = exc.read(100_000)
        if exc.code in (401, 403) or b"NotAuthorized" in raw:
            raise PermissionError("Identifiant ou mot de passe refusé par la caméra") from None
        if b"Envelope" not in raw:
            raise OSError(f"HTTP {exc.code}") from None
    root = ET.fromstring(raw)
    fault = root.find(".//s:Fault", NS)
    if fault is not None:
        text = " ".join(t.strip() for t in fault.itertext() if t.strip())
        if re.search(r"NotAuthorized|not authorized|Sender not Authorized|authority", text, re.I):
            raise PermissionError("Identifiant ou mot de passe refusé par la caméra")
        raise OSError(text[:160])
    return root


def _first_soap(ip, port, body, user=None, password=None):
    last = None
    for path in SOAP_PATHS:
        try:
            return f"http://{ip}:{port}{path}", _soap(f"http://{ip}:{port}{path}", body, user, password)
        except PermissionError:
            raise
        except (OSError, ET.ParseError, ValueError) as exc:
            last = exc
    raise OSError(str(last) if last else "pas de réponse ONVIF")


def _text(root, path):
    el = root.find(path, NS)
    return el.text.strip() if el is not None and el.text else ""


def identify(ip, ports):
    """Appareil ONVIF ? → {"onvif_port", "device_url", "maker", "model"} (marque et modèle si la caméra
    les donne sans mot de passe, ce que font beaucoup de modèles)."""
    for port in [p for p in (80, 8000, 2020, 8080) if p in ports]:
        try:
            url, _ = _first_soap(ip, port, "<tds:GetSystemDateAndTime/>")
        except (OSError, PermissionError):
            continue
        info = {"onvif_port": port, "device_url": url, "maker": "", "model": ""}
        try:
            _, r = _first_soap(ip, port, "<tds:GetDeviceInformation/>")
            info["maker"], info["model"] = _text(r, ".//tds:Manufacturer"), _text(r, ".//tds:Model")
        except (OSError, PermissionError):
            pass
        return info
    return None


def guess_brand(maker="", model="", ports=()):
    s = f"{maker} {model}".lower()
    for b in BRANDS:
        if b in s:
            return b
    if 2020 in ports:
        return "tapo"
    return ""


def streams(device_url, user, password):
    """Adresses RTSP des profils ONVIF (du plus grand au plus petit) : [{"name", "width", "height", "uri"}]."""
    r = _soap(device_url, '<tds:GetCapabilities><tds:Category>Media</tds:Category></tds:GetCapabilities>', user, password)
    media = _text(r, ".//tt:Media/tt:XAddr") or device_url
    # certaines caméras annoncent leur adresse interne : on garde l'hôte joint réellement
    m, d = urlsplit(media), urlsplit(device_url)
    if m.hostname != d.hostname:
        media = f"{d.scheme}://{d.netloc}{m.path or '/onvif/media_service'}"
    profiles = _soap(media, "<trt:GetProfiles/>", user, password).findall(".//trt:Profiles", NS)
    out = []
    for p in profiles[:6]:
        token = p.get("token")
        w = p.find(".//tt:VideoEncoderConfiguration/tt:Resolution/tt:Width", NS)
        h = p.find(".//tt:VideoEncoderConfiguration/tt:Resolution/tt:Height", NS)
        enc = _text(p, ".//tt:VideoEncoderConfiguration/tt:Encoding")
        body = ('<trt:GetStreamUri><trt:StreamSetup><tt:Stream>RTP-Unicast</tt:Stream><tt:Transport><tt:Protocol>RTSP</tt:Protocol>'
                f'</tt:Transport></trt:StreamSetup><trt:ProfileToken>{_x(token)}</trt:ProfileToken></trt:GetStreamUri>')
        try:
            uri = _text(_soap(media, body, user, password), ".//tt:Uri")
        except (OSError, ET.ParseError):
            continue
        if uri:
            out.append({"name": _text(p, "tt:Name") or token, "width": int(w.text) if w is not None else 0,
                        "height": int(h.text) if h is not None else 0, "codec": enc, "uri": uri})
    out.sort(key=lambda s: -(s["width"] * s["height"]))
    return out


def split_rtsp(uri, ip):
    """rtsp://hôte:port/chemin?x → (port, "/chemin?x"), sans identifiants éventuels."""
    u = urlsplit(uri)
    path = u.path or "/"
    if u.query:
        path += "?" + u.query
    return (u.port or 554), path


async def discover(subnet=None, camera_ips=(), known=()):
    nets = await asyncio.to_thread(networks, subnet, camera_ips)
    if not nets:
        return {"networks": [], "devices": [], "hint": "Réseau introuvable : indiquez-le, par exemple 192.168.1.0/24."}
    hosts = await scan(nets)
    devices = []

    async def one(ip, ports):
        info = await asyncio.to_thread(identify, ip, ports) if any(p in ports for p in WEB_PORTS) else None
        if not info and not any(p in ports for p in RTSP_PORTS):
            return
        brand = guess_brand(info["maker"], info["model"], ports) if info else guess_brand(ports=ports)
        devices.append({"ip": ip, "ports": ports, "onvif": bool(info), "onvif_port": info["onvif_port"] if info else None,
                        "maker": info["maker"] if info else "", "model": info["model"] if info else "",
                        "brand": brand, "rtsp_port": next((p for p in RTSP_PORTS if p in ports), 554),
                        "known": ip in known})

    await asyncio.gather(*[one(ip, ps) for ip, ps in hosts.items()])
    devices.sort(key=lambda d: (d["known"], not d["onvif"], ipaddress.ip_address(d["ip"])))
    return {"networks": [str(n) for n in nets], "devices": devices}


async def resolve(ip, user, password, onvif_port=None, brand="", rtsp_port=554):
    """Adresses du flux principal et du sous-flux : par ONVIF si possible, sinon d'après la marque."""
    if onvif_port:
        try:
            url, _ = await asyncio.to_thread(_first_soap, ip, onvif_port, "<tds:GetSystemDateAndTime/>")
            found = await asyncio.to_thread(streams, url, user, password)
            if found:
                port, main = split_rtsp(found[0]["uri"], ip)
                sub = split_rtsp(found[-1]["uri"], ip)[1] if len(found) > 1 else ""
                return {"port": port, "rtsp_path": main, "sub_path": sub, "source": "onvif",
                        "profiles": [{k: s[k] for k in ("name", "width", "height", "codec")} for s in found]}
        except PermissionError:
            raise
        except (OSError, ET.ParseError, ValueError):
            pass
    if brand in BRANDS:
        main, sub = BRANDS[brand]
        return {"port": rtsp_port, "rtsp_path": main, "sub_path": sub, "source": "brand", "profiles": []}
    return {"port": rtsp_port, "rtsp_path": "", "sub_path": "", "source": "none", "profiles": []}

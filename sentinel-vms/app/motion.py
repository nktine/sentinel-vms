"""Détection de mouvement de SENTINEL, sans capteur Home Assistant.

ffmpeg lit le sous-flux de la caméra (ou le relais go2rtc) et nous envoie 5 petites images grises par
seconde (64 x 36). On compare chaque image à un fond qui s'adapte lentement (lumière, nuages), en
ignorant les masques de confidentialité et, si des zones sont dessinées, tout ce qui est en dehors.
Un mouvement est retenu quand assez de points changent sur deux images de suite. Les lignes de passage
suivent le centre de la partie qui bouge : quand il franchit une ligne, l'incident le dit.

Tout est en Python pur (2 304 points par image) : pas de bibliothèque à installer, très peu de CPU.
"""
import asyncio
import logging
import time

from . import store

log = logging.getLogger("sentinel.motion")

W, H, FPS = 64, 36, 5
FRAME = W * H
COOLDOWN = 8        # secondes de calme avant de repasser à « aucun mouvement »
WARMUP = 10         # images pour apprendre le fond au démarrage

DETECTORS = {}      # caméra → {"proc", "task", "sig", "level", "active", "last", "since", "line"}
ON_MOTION = None    # rappel fourni par engine : async (camera, summary) → None
ON_STATE = None     # rappel : async (camera, active: bool) → None (entité Home Assistant)


# ---------------------------------------------------------------- géométrie
def _inside(x, y, poly):
    """Point dans un polygone (coordonnées 0..1), méthode du rayon."""
    n, hit = len(poly), False
    j = n - 1
    for i in range(n):
        xi, yi = poly[i]
        xj, yj = poly[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / ((yj - yi) or 1e-9) + xi:
            hit = not hit
        j = i
    return hit


def build_mask(cfg):
    """Liste des points (indices) à surveiller : dans une zone (ou partout s'il n'y en a pas), hors masques."""
    zones = [z["points"] for z in cfg.get("zones", []) if len(z.get("points", [])) >= 3]
    masks = [m["points"] for m in cfg.get("masks", []) if len(m.get("points", [])) >= 3]
    keep = []
    for idx in range(FRAME):
        x, y = (idx % W + 0.5) / W, (idx // W + 0.5) / H
        if zones and not any(_inside(x, y, z) for z in zones):
            continue
        if any(_inside(x, y, m) for m in masks):
            continue
        keep.append(idx)
    return keep


def _side(p, a, b):
    return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])


def crossed(p0, p1, line):
    """Le centre du mouvement est-il passé d'un côté à l'autre de la ligne, entre ses deux extrémités ?
    Renvoie « ab », « ba » ou None (ab = de la gauche vers la droite en allant de A vers B)."""
    a, b = line["a"], line["b"]
    s0, s1 = _side(p0, a, b), _side(p1, a, b)
    if s0 == 0 or s1 == 0 or (s0 > 0) == (s1 > 0):
        return None
    # le segment parcouru doit aussi couper le segment de la ligne
    t0, t1 = _side(a, p0, p1), _side(b, p0, p1)
    if (t0 > 0) == (t1 > 0):
        return None
    return "ab" if s0 > 0 else "ba"


def threshold(sensitivity):
    """Écart de gris (0..255) à partir duquel un point « bouge » : 0 % → 48, 50 % → 28, 100 % → 8."""
    s = max(0, min(100, int(sensitivity)))
    return round(48 - s * 0.4) if s <= 50 else round(28 - (s - 50) * 0.4)


class Analyzer:
    """Compare les images au fond et décide s'il y a mouvement. Séparé du processus pour être testé."""

    def __init__(self, cfg):
        self.cfg = cfg
        self.keep = build_mask(cfg)
        self.bg = None
        self.n = 0
        self.hits = 0
        self.centre = None
        self.level = 0.0

    def feed(self, frame):
        """Une image (octets) → (mouvement: bool, centre (x, y) ou None, niveau 0..100)."""
        self.n += 1
        if self.bg is None:
            self.bg = [float(v) for v in frame]
            return False, None, 0.0
        thr = threshold(self.cfg.get("sensitivity", 50))
        bg, keep = self.bg, self.keep
        changed, sx, sy = 0, 0, 0
        # rapide : on ne compte que les points surveillés
        for idx in keep:
            if abs(frame[idx] - bg[idx]) > thr:
                changed += 1
                sx += idx % W
                sy += idx // W
        # le fond suit lentement la scène (plus vite au démarrage), sans absorber le mouvement en cours
        rate = 0.25 if self.n < WARMUP else 0.03
        for idx in range(FRAME):
            bg[idx] += (frame[idx] - bg[idx]) * rate
        area = 100.0 * changed / max(1, len(keep))
        self.level = round(area, 1)
        if self.n < WARMUP:
            return False, None, self.level
        min_area = float(self.cfg.get("min_area", 2))
        moving = area >= min_area
        self.hits = self.hits + 1 if moving else 0
        centre = ((sx / changed + 0.5) / W, (sy / changed + 0.5) / H) if changed else None
        # changement brutal de toute l'image (lumière, infrarouge) : ce n'est pas un mouvement
        if area > 85:
            self.bg = [float(v) for v in frame]
            self.hits = 0
            return False, None, self.level
        return self.hits >= 2, centre, self.level

    def crossings(self, centre):
        """Lignes franchies depuis l'image précédente avec mouvement."""
        out = []
        if centre and self.centre:
            for ln in self.cfg.get("lines", []):
                if not ln.get("a") or not ln.get("b"):
                    continue
                way = crossed(self.centre, centre, ln)
                if way and ln.get("dir", "both") in ("both", way):
                    out.append(ln.get("name") or "Ligne")
        self.centre = centre
        return out


# ---------------------------------------------------------------- processus
def _signature(c, url):
    cfg = store.detect_cfg(c)
    return repr((url, cfg))


async def _reader(cid, proc, analyzer):
    st = DETECTORS[cid]
    try:
        while True:
            frame = await proc.stdout.readexactly(FRAME)
            moving, centre, level = analyzer.feed(frame)
            st["level"], st["frames"] = level, st.get("frames", 0) + 1
            lines = analyzer.crossings(centre if moving else None)
            now = time.monotonic()
            if moving:
                st["last"] = now
                c = store.camera(cid)
                if lines and c and ON_MOTION:
                    st["line"] = lines[0]
                    asyncio.create_task(ON_MOTION(c, "Passage : " + ", ".join(lines)))
                if not st["active"]:
                    st["active"], st["since"] = True, now
                    if c and ON_MOTION and not lines:
                        asyncio.create_task(ON_MOTION(c, "Mouvement détecté"))
                    if c and ON_STATE:
                        asyncio.create_task(ON_STATE(c, True))
            elif st["active"] and now - st.get("last", 0) > COOLDOWN:
                st["active"] = False
                c = store.camera(cid)
                if c and ON_STATE:
                    asyncio.create_task(ON_STATE(c, False))
    except (asyncio.IncompleteReadError, ConnectionError):
        pass
    except asyncio.CancelledError:
        raise
    except Exception:
        log.exception("Détection %s", cid)


async def start(c, url):
    cid = c["id"]
    await stop(cid)
    src = ["-rtsp_transport", "tcp", "-i", url] if url.startswith("rtsp") else ["-re", "-i", url]
    args = ["ffmpeg", "-hide_banner", "-loglevel", "error", *src, "-an",
            "-vf", f"fps={FPS},scale={W}:{H},format=gray", "-f", "rawvideo", "pipe:1"]
    proc = await asyncio.create_subprocess_exec(*args, stdout=asyncio.subprocess.PIPE,
                                                stderr=asyncio.subprocess.DEVNULL, stdin=asyncio.subprocess.DEVNULL)
    analyzer = Analyzer(store.detect_cfg(c))
    DETECTORS[cid] = {"proc": proc, "sig": _signature(c, url), "level": 0.0, "active": False,
                      "started": time.monotonic(), "frames": 0}
    DETECTORS[cid]["task"] = asyncio.create_task(_reader(cid, proc, analyzer))


async def stop(cid):
    st = DETECTORS.pop(cid, None)
    if not st:
        return
    if st.get("task"):
        st["task"].cancel()
    proc = st.get("proc")
    if proc and proc.returncode is None:
        try:
            proc.terminate()
            await asyncio.wait_for(proc.wait(), 5)
        except (asyncio.TimeoutError, ProcessLookupError):
            try:
                proc.kill()
            except ProcessLookupError:
                pass
    if st.get("active"):
        c = store.camera(cid)
        if c and ON_STATE:
            asyncio.create_task(ON_STATE(c, False))


RETRY = {}  # caméra → prochaine tentative (monotonic), si ffmpeg s'arrête tout seul


async def reconcile(wanted):
    """wanted : {caméra: url} pour les caméras à surveiller (activée, hors vie privée)."""
    for cid in list(DETECTORS):
        st = DETECTORS[cid]
        dead = st["proc"].returncode is not None
        if cid not in wanted or dead or st["sig"] != _signature(store.camera(cid) or {}, wanted.get(cid)):
            await stop(cid)
            if dead:
                RETRY[cid] = time.monotonic() + 60
    for cid, url in wanted.items():
        if cid in DETECTORS or RETRY.get(cid, 0) > time.monotonic():
            continue
        c = store.camera(cid)
        if c:
            await start(c, url)


def status(cid):
    st = DETECTORS.get(cid)
    if not st:
        return {"running": False, "active": False, "level": 0}
    return {"running": st["proc"].returncode is None, "active": st["active"], "level": st["level"],
            "frames": st.get("frames", 0), "line": st.get("line")}

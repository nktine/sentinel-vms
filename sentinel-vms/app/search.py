"""Recherche IA dans les détections : « personne avec un pull bleu hier soir sur le jardin ».

Rien de lourd sur la machine : chaque détection analysée garde un signalement texte (vêtements, couleurs,
véhicules) écrit par l'IA choisie dans les Réglages. Une recherche est d'abord traduite en filtres par cette
même IA (groupes de mots et synonymes, caméra, période), puis comparée localement à ces signalements.
Sans IA joignable, la phrase est découpée en mots-clés.
"""
import asyncio
import logging
import re
import unicodedata
from datetime import datetime, timedelta, timezone

from . import engine, ha, store

log = logging.getLogger("sentinel.search")

STOP = set("""a au aux avec ce cet cette ces chez dans de des du elle en et il ils je la le les leur lui ma mes
mon ne ni nous on ou par pas pour qu que qui sa se ses son sur ta te tes ton tu un une vos votre vous y
quelqu quelqu'un personne personnes gens homme femme montre moi trouve cherche recherche voir
ete est sont etait avait porte portant portait habille habillee""".split())
COLORS = set("""blanc blanche noir noire gris grise bleu bleue marine rouge vert verte jaune orange rose violet
violette marron beige kaki bordeaux turquoise dore doree argent argente fonce claire clair""".split())


def norm(text):
    text = unicodedata.normalize("NFD", str(text or "").lower())
    return "".join(ch for ch in text if unicodedata.category(ch) != "Mn")


def _stem(word):
    """Forme de base grossière (pluriel / féminin) pour comparer « bleue » et « bleu », « pulls » et « pull »."""
    w = norm(word).strip("'’- ")
    for suf in ("es", "s", "e", "x"):
        if len(w) > 3 and w.endswith(suf):
            return w[: -len(suf)]
    return w


def _words(text):
    return re.findall(r"[a-z0-9]+", norm(text))


def incident_text(inc, cam_name=""):
    a = inc.get("analysis") or {}
    parts = [inc.get("summary"), a.get("description"), a.get("detail"), a.get("action"), a.get("objets"),
             a.get("signalement"), a.get("vehicule"), a.get("categorie"), inc.get("category")]
    return " . ".join(str(p) for p in parts if p)


def indexed(inc):
    a = inc.get("analysis") or {}
    return "signalement" in a or "vehicule" in a


# ------------------------------------------------------------------ interprétation de la phrase
def _parse_groups(text):
    """« pull|sweat|gilet ; bleu|marine » → [[pull, sweat, gilet], [bleu, marine]]."""
    groups = []
    for g in re.split(r"[;\n]", text or ""):
        terms = [t.strip() for t in re.split(r"[|,/]", g) if t.strip()]
        terms = [t for t in terms if _words(t)]
        if terms:
            groups.append(terms)
    return groups[:6]


def _local_period(q, now):
    nq = norm(q)
    day = now.replace(hour=0, minute=0, second=0, microsecond=0)
    if "avant-hier" in nq or "avant hier" in nq:
        return day - timedelta(days=2), day - timedelta(days=1)
    if "hier" in nq:
        return day - timedelta(days=1), day
    if "aujourd" in nq or "ce matin" in nq or "cet apres" in nq:
        return day, day + timedelta(days=1)
    if "cette nuit" in nq:
        return day - timedelta(hours=4), day + timedelta(hours=8)
    if "ce soir" in nq:
        return day + timedelta(hours=17), day + timedelta(days=1)
    if "semaine" in nq:
        return now - timedelta(days=7), None
    return None, None


def local_interpret(q, cams):
    now = datetime.now(engine.local_tz())
    start, end = _local_period(q, now)
    nq = norm(q)
    cam = next((c["id"] for c in cams if norm(c["name"]) and norm(c["name"]) in nq), "")
    skip = STOP | {"hier", "aujourd", "hui", "soir", "matin", "nuit", "semaine", "avant", "camera"}
    skip |= {w for c in cams for w in _words(c["name"])}
    groups = [[w] for w in _words(q) if w not in skip and len(w) > 1]
    return {"groups": groups, "camera_id": cam, "start": start, "end": end, "source": "mots-clés"}


INTERPRET = {
    "groupes": {"description": "Ce qu'il faut retrouver dans le signalement, en groupes séparés par « ; ». "
                               "Chaque groupe = une idée avec ses synonymes séparés par « | », au singulier masculin. "
                               "Ex. « personne avec un pull bleu » → « pull|sweat|sweatshirt|gilet|hoodie ; bleu|marine ». "
                               "N'inclus pas « personne », la caméra ni la période.",
                "required": True, "selector": {"text": {}}},
    "camera": {"description": "Identifiant de la caméra demandée, vide si aucune", "selector": {"text": {}}},
    "debut": {"description": "Début de la période demandée, format AAAA-MM-JJTHH:MM, vide si aucune", "selector": {"text": {}}},
    "fin": {"description": "Fin de la période demandée, format AAAA-MM-JJTHH:MM, vide si aucune", "selector": {"text": {}}},
    "categorie": {"description": "Catégorie si la phrase en impose une, sinon vide",
                  "selector": {"select": {"options": ["", "personne", "animal", "vehicule", "livraison"]}}},
}


def _dt(v, tz):
    if not v:
        return None
    try:
        d = datetime.fromisoformat(str(v).strip())
    except ValueError:
        return None
    return d if d.tzinfo else d.replace(tzinfo=tz)


async def interpret(q, cams):
    cfg = store.settings()
    engines = [e for e in cfg["analysis"]["engines"] if ha.valid_entity(e, {"ai_task"})]
    if not engines or not ha.available():
        return local_interpret(q, cams)
    tz = engine.local_tz()
    now = datetime.now(tz)
    cam_list = ", ".join(f"{c['id']} = « {c['name']} »" + (f" ({c['location']})" if c.get("location") else "") for c in cams)
    instructions = (f"Traduis une recherche dans les détections d'une application de vidéosurveillance en filtres. "
                    f"Nous sommes le {now.strftime('%A %d/%m/%Y, %H:%M')}. Caméras : {cam_list or 'aucune'}. "
                    f"« Ce soir » = 17h-minuit, « cette nuit » = la nuit dernière 20h-8h si on est le matin. "
                    f"Recherche : « {q} »")
    for ent in engines:
        try:
            resp = await ha.call("ai_task", "generate_data", {
                "task_name": "SENTINEL recherche", "entity_id": ent, "instructions": instructions, "structure": INTERPRET,
            }, response=True, timeout=25)
            data = (resp or {}).get("data") if isinstance(resp, dict) else None
            if not isinstance(data, dict):
                continue
            ids = {c["id"] for c in cams}
            cam = str(data.get("camera") or "").strip()
            return {"groups": _parse_groups(data.get("groupes")), "camera_id": cam if cam in ids else "",
                    "start": _dt(data.get("debut"), tz), "end": _dt(data.get("fin"), tz),
                    "category": data.get("categorie") if data.get("categorie") in engine.CATEGORIES else "",
                    "source": "IA"}
        except ha.HAError as exc:
            log.warning("Recherche IA (%s) : %s", ent, exc)
    return local_interpret(q, cams)


# ------------------------------------------------------------------ comparaison
def _term_in(term, stems, text):
    tw = [_stem(w) for w in _words(term)]
    if not tw:
        return False
    if len(tw) > 1:  # expression : « bleu marine », « sac a dos »
        return " ".join(tw) in " ".join(stems) or norm(term) in text
    t = tw[0]
    return any(s == t or (len(t) >= 4 and s.startswith(t)) for s in stems)


def score(inc, groups, cam_name=""):
    """3 : tout dans la même phrase du signalement (« pull bleu ») ; 2 : tout présent mais réparti ;
    1 : une partie seulement ; 0 : rien."""
    if not groups:
        return 2
    text = norm(incident_text(inc, cam_name))
    stems = [_stem(w) for w in _words(text)]
    hits = [any(_term_in(t, stems, text) for t in g) for g in groups]
    if not any(hits):
        return 0
    if not all(hits):
        return 1 if sum(hits) >= max(1, len(groups) - 1) and len(groups) > 1 else 0
    for seg in re.split(r"[.;,\n]| et | avec ", text):
        st = [_stem(w) for w in _words(seg)]
        if all(any(_term_in(t, st, seg) for t in g) for g in groups):
            return 3
    return 2


COLOR_STEMS = {_stem(c) for c in COLORS}


def _color_group(g):
    return bool(g) and all(_stem(w) in COLOR_STEMS for t in g for w in _words(t))


async def run(q, camera_id="", days=None):
    cams = store.cameras()
    names = {c["id"]: c["name"] for c in cams}
    it = await interpret(q, cams)
    cam = camera_id or it.get("camera_id") or ""
    cfg = store.settings()
    days = days or int(cfg.get("incident_retention_days") or 30)
    start = it.get("start") or (datetime.now(timezone.utc) - timedelta(days=days))
    end = it.get("end")
    rows = store.incidents(camera_id=cam, category=it.get("category") or "",
                           day_start=start.astimezone(timezone.utc).isoformat(timespec="seconds"),
                           day_end=end.astimezone(timezone.utc).isoformat(timespec="seconds") if end else None,
                           limit=2000)
    groups = it["groups"]
    has_color = any(_color_group(g) for g in groups)
    results = []
    for inc in rows:
        if not inc.get("analysis") and not groups:
            continue
        s = score(inc, groups, names.get(inc["camera_id"], ""))
        if s:
            a = inc.get("analysis") or {}
            inc["match"] = {"score": s, "partial": s == 1,
                            "night": has_color and a.get("couleurs_fiables") is False}
            results.append(inc)
    results.sort(key=lambda i: (i["match"]["score"], i["started_at"]), reverse=True)
    analysed = [i for i in rows if i.get("analysis")]
    return {
        "query": q,
        "interpretation": {
            "source": it.get("source"),
            "groups": groups,
            "camera_id": cam, "camera": names.get(cam, ""),
            "start": start.isoformat(timespec="minutes"), "end": end.isoformat(timespec="minutes") if end else None,
            "category": it.get("category") or "",
        },
        "results": results[:300],
        "scanned": len(rows),
        "not_indexed": sum(1 for i in rows if not indexed(i) and _has_snapshot(i)),
        "not_analysed": len(rows) - len(analysed),
    }


# ------------------------------------------------------------------ indexation des anciennes détections
def _has_snapshot(inc):
    return any(m["kind"] == "snapshot" and (store.EVENT_MEDIA / m["file"]).exists() for m in inc["media"])


REINDEX = {"running": False, "done": 0, "total": 0, "failed": 0, "started_at": None}


def to_reindex(days=None, camera_id=""):
    days = days or int(store.settings().get("incident_retention_days") or 30)
    start = (datetime.now(timezone.utc) - timedelta(days=days)).isoformat(timespec="seconds")
    out = []
    for inc in store.incidents(camera_id=camera_id, day_start=start, limit=2000):
        if indexed(inc):
            continue
        if _has_snapshot(inc):
            out.append(inc["id"])
    return out


async def reindex(ids):
    REINDEX.update(running=True, done=0, failed=0, total=len(ids), started_at=store.now())
    store.event("search_index", f"Recherche IA : analyse de {len(ids)} ancienne(s) détection(s)")
    try:
        for iid in ids:
            if not REINDEX["running"]:
                break
            try:
                ok = await engine.analyse(iid, reindex=True)
            except Exception:
                log.exception("Indexation %s", iid)
                ok = None
            REINDEX["done"] += 1
            if not ok:
                REINDEX["failed"] += 1
            await asyncio.sleep(0.5)  # ménage le Pi et l'IA
    finally:
        REINDEX["running"] = False
        store.event("search_index", f"Recherche IA : {REINDEX['done'] - REINDEX['failed']} détection(s) indexée(s)"
                    + (f", {REINDEX['failed']} échec(s)" if REINDEX["failed"] else ""))

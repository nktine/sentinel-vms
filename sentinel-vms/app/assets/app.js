/* SENTINEL VMS 1.0.0 – interface web (direct, événements, relecture, maintenance, réglages). */
"use strict";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const PALETTE = ["#5ff0ff", "#34d399", "#a78bfa", "#fbbf24", "#f472b6", "#60a5fa"];
const CAT = { personne: "Personne", animal: "Animal", vehicule: "Véhicule", livraison: "Livraison", mouvement: "Mouvement", capture: "Capture", manuel: "Manuel", autre: "Autre" };
const LEVEL = { info: "Info", attention: "Attention", alerte: "Alerte" };
const NV = { off: "Désactivée", on: "Activée", auto: "Auto", smart: "Intelligente", intelligent: "Intelligente", color: "Couleur", colorful: "Couleur", fullcolor: "Couleur", full_color: "Couleur", infrared: "Infrarouge", ir: "Infrarouge", black_white: "Noir & blanc", "black&white": "Noir & blanc" };
const ICON = {
  cam: '<svg viewBox="0 0 24 24"><path d="M4 6h11a2 2 0 0 1 2 2v1.5l3.4-2.3a1 1 0 0 1 1.6.8v8a1 1 0 0 1-1.6.8L17 14.5V16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"/></svg>',
  eyeoff: '<svg viewBox="0 0 24 24"><path d="M2.8 4.2 4.2 2.8l17 17-1.4 1.4-3.3-3.3A10.6 10.6 0 0 1 12 19C6.5 19 2.7 14.6 1.5 12a13 13 0 0 1 4.1-5L2.8 4.2zM12 5c5.5 0 9.3 4.4 10.5 7a13 13 0 0 1-3 4.1l-3.1-3.1A4.5 4.5 0 0 0 11 7.6L8.7 5.4C9.7 5.1 10.8 5 12 5z"/></svg>',
  eye: '<svg viewBox="0 0 24 24"><path d="M12 5c5.5 0 9.3 4.4 10.5 7-1.2 2.6-5 7-10.5 7S2.7 14.6 1.5 12C2.7 9.4 6.5 5 12 5zm0 3.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z"/></svg>',
  expand: '<svg viewBox="0 0 24 24"><path d="M4 4h6v2H7.4l3.3 3.3-1.4 1.4L6 7.4V10H4zm10 0h6v6h-2V7.4l-3.3 3.3-1.4-1.4L16.6 6H14zM9.3 13.3l1.4 1.4L7.4 18H10v2H4v-6h2v2.6zm5.4 0L18 16.6V14h2v6h-6v-2h2.6l-3.3-3.3z"/></svg>',
  shrink: '<svg viewBox="0 0 24 24"><path d="M9 3h2v8H3V9h4.6L2.3 3.7l1.4-1.4L9 7.6zm6 0v4.6l5.3-5.3 1.4 1.4L16.4 9H21v2h-8V3zM3 13h8v8H9v-4.6l-5.3 5.3-1.4-1.4L7.6 15H3zm10 0h8v2h-4.6l5.3 5.3-1.4 1.4-5.3-5.3V21h-2z"/></svg>',
  shot: '<svg viewBox="0 0 24 24"><path d="M9 3h6l1.5 2H20a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h3.5zm3 4.5a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/></svg>',
  rec: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.5"/></svg>',
  replay: '<svg viewBox="0 0 24 24"><path d="M12 4a8 8 0 1 1-7.7 10h2.1A6 6 0 1 0 8 7.5L10.5 10H3V2.5l2.6 2.6A8 8 0 0 1 12 4zm-1 4h2v4.6l3.2 1.9-1 1.7L11 13.7z"/></svg>',
  full: '<svg viewBox="0 0 24 24"><path d="M3 3h7v2H5v5H3zm11 0h7v7h-2V5h-5zM3 14h2v5h5v2H3zm16 0h2v7h-7v-2h5z"/></svg>',
  aim: '<svg viewBox="0 0 24 24"><path d="M11 2h2v3.1A7 7 0 0 1 18.9 11H22v2h-3.1A7 7 0 0 1 13 18.9V22h-2v-3.1A7 7 0 0 1 5.1 13H2v-2h3.1A7 7 0 0 1 11 5.1zm1 5a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4z"/></svg>',
  zin: '<svg viewBox="0 0 24 24"><path d="M10 3a7 7 0 0 1 5.6 11.2l5.6 5.6-1.4 1.4-5.6-5.6A7 7 0 1 1 10 3zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm-1 2h2v2h2v2h-2v2H9v-2H7V9h2z"/></svg>',
  zout: '<svg viewBox="0 0 24 24"><path d="M10 3a7 7 0 0 1 5.6 11.2l5.6 5.6-1.4 1.4-5.6-5.6A7 7 0 1 1 10 3zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM7 9h6v2H7z"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 0 1 7 7c0 5-7 13-7 13S5 14 5 9a7 7 0 0 1 7-7zm0 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="m12 7 7 7-1.4 1.4L12 9.8l-5.6 5.6L5 14z"/></svg>',
  tv: '<svg viewBox="0 0 24 24"><path d="M3 5h18a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-7v2h3v2H7v-2h3v-2H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm1 2v9h16V7z"/></svg>',
  bolt: '<svg viewBox="0 0 24 24"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M9 3h6l1 2h4v2H4V5h4zm-3 6h12l-1 12H7z"/></svg>',
};

const S = {
  view: "live", quality: localStorage.getItem("sentinel.quality") || "auto", filter: localStorage.getItem("sentinel.filter") || "all",
  sel: localStorage.getItem("sentinel.sel") || null, solo: !!localStorage.getItem("sentinel.solo"), wall: !!localStorage.getItem("sentinel.wall"), dash: null, tiles: new Map(), controls: {}, events: [], lb: -1, lbMode: "image", lbImg: 0,
  settings: null, stab: "cameras", replay: { cam: "", day: "", data: null, seg: -1, speed: 1, view: null }, guest: false,
};

// ---------------------------------------------------------------- outils
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const hms = (d) => `${hm(d)}:${pad(d.getSeconds())}`;
function ago(t) { const s = Math.max(0, (Date.now() - new Date(t).getTime()) / 1000); if (s < 60) return "à l'instant"; if (s < 3600) return `il y a ${Math.round(s / 60)} min`; if (s < 86400) return `il y a ${Math.round(s / 3600)} h`; return `il y a ${Math.round(s / 86400)} j`; }
function dur(a, b) { const s = Math.max(0, Math.round((new Date(b) - new Date(a)) / 1000)); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${pad(s % 60)}`; }
function toast(msg, ms = 2800) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), ms); }
// Adresse de l'application figée au chargement : les appels restent dans le chemin d'ingress de Home Assistant.
const BASE = new URL(".", location.href);
// Perte de connexion avec SENTINEL (application redémarrée, session Home Assistant expirée…) : on prévient
// puis on recharge la page pour obtenir une nouvelle session, au plus une fois par minute.
const LINK = { fails: 0 };
function linkLost() {
  LINK.fails++;
  if (LINK.fails < 3) return;
  toast("Connexion à SENTINEL perdue : reconnexion…", 4000);
  let last = 0; try { last = +sessionStorage.getItem("sentinel.reconnect") || 0; } catch { /* stockage indisponible */ }
  if (Date.now() - last < 60000) return;
  try { sessionStorage.setItem("sentinel.reconnect", String(Date.now())); } catch { /* stockage indisponible */ }
  setTimeout(() => { try { window.top.location.reload(); } catch { location.reload(); } }, 1500);
}
async function api(path, opts = {}) {
  let r;
  try { r = await fetch(new URL(path, BASE), { ...opts, headers: { "Content-Type": "application/json", ...(opts.headers || {}) } }); }
  catch (e) { linkLost(); throw new Error("SENTINEL ne répond pas"); }
  let d = null; try { d = await r.json(); } catch { /* vide */ }
  // 401/404/502 sans réponse JSON : ce n'est pas SENTINEL qui répond, mais Home Assistant (lien d'ingress périmé).
  if (!r.ok && d === null && [401, 403, 404, 502, 503].includes(r.status)) { linkLost(); throw new Error("Connexion à SENTINEL perdue"); }
  LINK.fails = 0;
  d = d || {};
  if (!r.ok) throw new Error(typeof d.detail === "string" ? d.detail : (d.detail && d.detail[0] && d.detail[0].msg) || "La requête a échoué");
  return d;
}
const post = (p, body) => api(p, { method: "POST", body: JSON.stringify(body || {}) });
const camColor = (c, i) => c.color || PALETTE[(i ?? S.dash?.cameras.findIndex((x) => x.id === c.id) ?? 0) % PALETTE.length];
const camById = (id) => (S.dash?.cameras || []).find((c) => c.id === id);
/** Bouton à double appui pour toute action définitive. */
function armed(btn, label, fn, ms = 3500) {
  if (!btn.classList.contains("armed")) {
    btn.classList.add("armed"); btn.dataset.label = btn.dataset.label || btn.innerHTML; btn.innerHTML = label;
    setTimeout(() => { if (btn.isConnected && btn.classList.contains("armed")) { btn.classList.remove("armed"); btn.innerHTML = btn.dataset.label; } }, ms);
    return;
  }
  btn.classList.remove("armed"); btn.innerHTML = btn.dataset.label; fn();
}
const inField = (e) => { const a = e.composedPath()[0]; return a && (a.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(a.tagName)); };

// ---------------------------------------------------------------- navigation
const TITLES = { live: "Direct", events: "Événements", replay: "Relecture", vault: "Coffre-fort", maintenance: "Maintenance", settings: "Réglages" };
// écran allumé pendant le direct et la relecture (tablette, téléphone)
let WAKE = null;
async function keepAwake() {
  const want = (S.view === "live" || S.view === "replay") && !document.hidden;
  try {
    if (want && !WAKE && navigator.wakeLock) { WAKE = await navigator.wakeLock.request("screen"); WAKE.addEventListener("release", () => { WAKE = null; }); }
    else if (!want && WAKE) { await WAKE.release(); WAKE = null; }
  } catch { WAKE = null; }
}
document.addEventListener("visibilitychange", keepAwake);
function go(view) {
  if (S.guest && view !== "live") view = "live";
  S.view = view;
  $$(".view").forEach((v) => v.classList.toggle("hidden", v.id !== "view-" + view));
  $$(".nav").forEach((n) => n.classList.toggle("active", n.dataset.view === view));
  $("#heading").textContent = TITLES[view];
  keepAwake();
  $("#livePill").classList.toggle("hidden", view !== "live");
  $("#vigBtn").classList.toggle("hidden", view !== "live");
  $("#qualitySeg").classList.toggle("hidden", view !== "live");
  $("#layoutSeg").classList.toggle("hidden", view !== "live");
  $("#camFilter").classList.toggle("hidden", view !== "live");
  if (view !== "live") { stopAllStreams(); document.body.classList.remove("wall"); $("#wallBar").classList.add("hidden"); } else renderLive();
  if (view !== "replay" && S.replay.data) { stopReverse(); $("#rVideo").pause(); if (S.replay.remote) post(`api/replay/remote/stop?camera_id=${encodeURIComponent(S.replay.cam)}`).catch(() => {}); clearInterval(S.replay.ka); }
  if (view === "events") loadEvents();
  if (view === "replay") openReplay();
  if (view === "maintenance") loadMaintenance();
  if (view === "vault") loadVault();
  if (view === "settings") loadSettings();
  history.replaceState(null, "", "#" + view);
}

// ---------------------------------------------------------------- tableau de bord
async function refresh() {
  try {
    const d = await api("api/dashboard");
    const first = !S.dash;
    S.dash = d; S.guest = d.guest;
    document.body.classList.toggle("guest", d.guest);
    $("#guestPill").classList.toggle("hidden", !d.guest);
    $("#haDot").classList.toggle("on", d.home_assistant);
    $("#version").textContent = d.version;
    if (first && d.theme && !localStorage.getItem("sentinel.theme")) applyTheme(d.theme);
    $("#tvBtn").classList.add("hidden");
    $("#vigBtn").classList.toggle("on", !!d.vigilance); $("#vigBar").classList.toggle("hidden", !d.vigilance);
    renderFilter();
    if (S.view === "live") { first ? renderLive() : updateLive(); renderRecent(); renderShortcuts(); }
    const todo = [];
    if (!d.home_assistant) todo.push("Home Assistant n'est pas connecté : redémarrez l'application.");
    const notConf = d.cameras.filter((c) => !c.configured); if (notConf.length) todo.push(`${notConf.map((c) => c.name).join(", ")} : adresse IP et code de sécurité à renseigner.`);
    const noHa = d.home_assistant ? d.cameras.filter((c) => c.configured && !c.ha.prefix) : []; if (noHa.length) todo.push(`${noHa.map((c) => c.name).join(", ")} : à associer à Home Assistant (orientation, mouvement…).`);
    $("#setupHint").classList.toggle("hidden", !todo.length);
    $("#setupHintText").textContent = todo.join(" ");
    if (first && location.hash.slice(1) in TITLES) go(location.hash.slice(1));
  } catch (e) { $("#haDot").classList.remove("on"); }
}

function renderFilter() {
  const cams = S.dash.cameras;
  const html = `<button data-filter="all" class="${S.filter === "all" ? "on" : ""}">Toutes</button>` +
    cams.map((c, i) => `<button data-filter="${esc(c.id)}" class="${S.filter === c.id ? "on" : ""}"><i style="background:${camColor(c, i)}"></i>${esc(c.name)}</button>`).join("");
  if ($("#camFilter").innerHTML !== html) $("#camFilter").innerHTML = html;
  $$("#qualitySeg button").forEach((b) => b.classList.toggle("on", b.dataset.quality === S.quality));
}

function shownCams() {
  const cams = S.dash?.cameras || [];
  if (S.wall) return S.filter === "all" ? cams : cams.filter((c) => c.id === S.filter);
  if (S.solo && S.sel && cams.find((c) => c.id === S.sel)) return cams.filter((c) => c.id === S.sel);
  return S.filter === "all" ? cams : cams.filter((c) => c.id === S.filter);
}
function wantedQuality(single) { return S.quality === "auto" ? (single ? "hd" : "sd") : S.quality; }

// ---------------------------------------------------------------- Home Assistant direct (instantané)
/** L'application tourne dans Home Assistant (Ingress) : on réutilise sa connexion pour les commandes et go2rtc. */
function haHass() {
  try { let w = window; for (let i = 0; i < 4 && w.parent && w.parent !== w; i++) { w = w.parent; const h = w.document.querySelector("home-assistant"); if (h && h.hass) return h.hass; } } catch { /* autre origine */ }
  return null;
}
const haState = (e) => (e && haHass()?.states[e]) || null;
/** Le navigateur décode-t-il le H.265 ? (souvent non sur PC Windows / Linux sans accélération) */
const HEVC_OK = !!(window.MediaSource && ["hvc1.1.6.L153.B0", "hvc1.1.6.L150.90", "hev1.1.6.L150.90"].some((x) => MediaSource.isTypeSupported(`video/mp4; codecs="${x}"`)));
let rtcReady = null;
function go2rtcReady() {
  if (!rtcReady) rtcReady = (async () => { if (!haHass()) return false; try { await import("/webrtc/webrtc-camera.js"); return !!customElements.get("webrtc-camera"); } catch { return false; } })();
  return rtcReady;
}
async function haSvc(domain, service, data, fallback) {
  const h = haHass();
  try { if (h) { await h.callService(domain, service, data); return true; } if (fallback) { await fallback(); return true; } }
  catch (e) { toast(e.message || "Commande refusée"); return false; }
  toast("Commande indisponible"); return false;
}
let ptzStopT = null;
/** Reolink : une flèche lance un mouvement continu jusqu'à « arrêt PTZ ». hold = arrêt envoyé au relâchement. */
async function ptz(id, dir, steps = 1, hold = false) {
  const c = camById(id); const ent = c?.ha?.ptz?.[dir]; if (!ent) return;
  const stop = c.ha.ptz_stop;
  if (stop && haHass()) {
    clearTimeout(ptzStopT); await haSvc("button", "press", { entity_id: ent });
    if (!hold) await new Promise((z) => { ptzStopT = setTimeout(async () => { await haSvc("button", "press", { entity_id: stop }); z(); }, 400 * steps); });
    return;
  }
  if (stop && hold) { try { await post(`api/cameras/${encodeURIComponent(id)}/ptz`, { direction: dir, steps: 6 }); } catch (e) { toast(e.message); } return; }
  if (haHass()) { for (let i = 0; i < steps; i++) { await haSvc("button", "press", { entity_id: ent }); if (i < steps - 1) await new Promise((z) => setTimeout(z, 450)); } return; }
  try { await post(`api/cameras/${encodeURIComponent(id)}/ptz`, { direction: dir, steps }); } catch (e) { toast(e.message); }
}
const toggleEnt = (c, ent) => haSvc(ent.split(".")[0] === "siren" ? "siren" : "homeassistant", ent.split(".")[0] === "siren" ? (haState(ent)?.state === "on" ? "turn_off" : "turn_on") : "toggle", { entity_id: ent }, () => post(`api/cameras/${encodeURIComponent(c.id)}/entity`, { entity_id: ent }));
const selectOpt = (c, ent, option) => haSvc("select", "select_option", { entity_id: ent, option }, () => post(`api/cameras/${encodeURIComponent(c.id)}/entity`, { entity_id: ent, option }));
function isMasked(c) { const s = haState(c.ha?.privacy); return s ? s.state === "on" : c.masked; }

// ---------------------------------------------------------------- direct : mosaïque
function renderLive() {
  if (!S.dash) return;
  const all = S.dash.cameras;
  if (!S.sel || !all.find((c) => c.id === S.sel)) S.sel = (all.find((c) => c.configured && !isMasked(c)) || all[0] || {}).id || null;
  const cams = shownCams();
  const single = cams.length === 1;
  const box = $("#mosaic");
  for (const [id, t] of S.tiles) if (!cams.find((c) => c.id === id)) { destroyTile(t); S.tiles.delete(id); }
  box.className = "mosaic" + (single ? " single" : "");
  document.body.classList.toggle("wall", !!S.wall && S.view === "live"); $("#wallBar").classList.toggle("hidden", !(S.wall && S.view === "live"));
  if (S.wall) { const n = Math.max(1, cams.length); const cols = n <= 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4; box.style.setProperty("--cols", cols); box.style.setProperty("--rows", Math.ceil(n / cols)); }
  if (!cams.length) { box.innerHTML = `<div class="empty"><b style="color:var(--text);font-size:15px">Aucune caméra pour l'instant</b><br><span>Ajoutez vos caméras (Imou, Reolink ou toute caméra RTSP) : SENTINEL reprend ce qui existe déjà dans Home Assistant.</span><br><br>${S.guest ? "" : '<button class="btn primary" data-goto-settings>Ajouter une caméra</button>'}</div>`; renderDock(); return; }
  [...box.children].forEach((ch) => { if (!ch.classList.contains("tile")) ch.remove(); });
  cams.forEach((c) => { let t = S.tiles.get(c.id); if (!t) { t = buildTile(c); S.tiles.set(c.id, t); } box.appendChild(t.el); t.single = single; syncTile(t, c); });
  $$("#layoutSeg button").forEach((b) => b.classList.toggle("on", b.dataset.layout === (S.wall ? "wall" : S.solo ? "solo" : "grid")));
  renderDock(true);
}

function buildTile(c) {
  const el = document.createElement("div");
  el.className = "tile"; el.dataset.cam = c.id;
  el.innerHTML = `
    <div class="vid"><video muted autoplay playsinline></video></div>
    <div class="cross hidden"></div>
    <div class="ov tl"><span class="chip"><span class="ld"></span><b class="nm"></b></span><span class="chip q"></span><span class="chip zl hidden"></span></div>
    <div class="ov tr"><span class="chip mot"><i></i><span></span></span></div>
    <div class="ov bl dets"></div>
    <div class="state hidden"></div>`;
  const t = { el, cam: c.id, video: $("video", el), hls: null, rtc: null, q: null, z: { s: 1, x: 0, y: 0 }, aim: false, ka: null, starting: false };
  el.addEventListener("click", (e) => onTileClick(e, t));
  el.addEventListener("dblclick", (e) => { if (e.target.closest(".state")) return; S.sel = c.id; S.solo = !S.solo; localStorage.setItem("sentinel.solo", S.solo ? "1" : ""); renderLive(); });
  bindGestures(t);
  return t;
}

function syncTile(t, c) {
  const el = t.el;
  const i = S.dash.cameras.findIndex((x) => x.id === c.id);
  el.style.setProperty("--c", camColor(c, i));
  el.classList.toggle("sel", c.id === S.sel && shownCams().length > 1);
  $(".nm", el).textContent = c.name;
  const ms = haState(c.ha?.motion); const m = ms ? { on: ms.state === "on", last_changed: ms.last_changed } : c.motion; const mot = $(".mot", el);
  if (m) { mot.classList.toggle("on", m.on); $("span", mot).textContent = m.on ? "Mouvement" : ago(m.last_changed); }
  el.classList.toggle("motion", !!(m && m.on));
  const dets = (c.detections || []).map((x) => { const s = haState(x.entity_id); return s ? { ...x, on: s.state === "on", last_changed: s.last_changed } : x; });
  const dhtml = dets.filter((x) => x.on || Date.now() - new Date(x.last_changed) < 120000).map((x) => `<span class="chip det ${x.on ? "on" : ""} k-${esc(x.kind)}" title="${esc(x.label)} ${x.on ? "en cours" : ago(x.last_changed)}"><i></i>${esc(x.label)}${x.on ? "" : ` <small>${esc(ago(x.last_changed))}</small>`}</span>`).join("");
  const dbox = $(".dets", el); if (dbox && dbox.dataset.h !== dhtml) { dbox.dataset.h = dhtml; dbox.innerHTML = dhtml; }
  const st = $(".state", el);
  const masked = isMasked(c);
  let msg = "";
  if (!c.configured || !c.enabled) msg = `${ICON.cam}<b>${esc(c.name)} n'est pas configurée</b><span>Renseignez son adresse et son code de sécurité.</span><button class="btn owner" data-act="configure">Configurer</button>`;
  else if (masked) msg = `${ICON.eyeoff}<b>Confidentialité activée</b><span>La caméra est tournée : ni image, ni analyse.</span><button class="btn primary owner" data-act="reveal">${ICON.eye} Afficher l'image</button>`;
  $$(".q", el).forEach((x) => x.classList.toggle("hidden", !!msg));
  mot.classList.toggle("hidden", !m || !!msg);
  if (dbox) dbox.classList.toggle("hidden", !!msg);
  if (msg) { if (st.dataset.msg !== msg) { st.innerHTML = msg; st.dataset.msg = msg; } st.dataset.kind = "block"; st.classList.remove("hidden"); if (t.q) stopStream(t); return; }
  if (st.dataset.kind === "block") { st.classList.add("hidden"); st.dataset.msg = ""; st.dataset.kind = ""; t.q = null; }
  const q = wantedQuality(t.single);
  if (t.q !== q && t.q !== "error" && !t.starting) startStream(t, c, q);
}

function updateLive() {
  if (S.view !== "live") return;
  const cams = shownCams();
  if (cams.length !== S.tiles.size || cams.some((c) => !S.tiles.has(c.id))) return renderLive();
  cams.forEach((c) => syncTile(S.tiles.get(c.id), c));
  renderDock();
}

function showState(t, html, err) { const st = $(".state", t.el); st.innerHTML = html; st.dataset.msg = html; st.dataset.err = err ? "1" : ""; st.dataset.kind = ""; st.classList.remove("hidden"); }
function hideState(t) { const st = $(".state", t.el); st.classList.add("hidden"); st.dataset.msg = ""; st.dataset.err = ""; }

/** Direct : go2rtc (WebRTC / MSE, quasi instantané) quand l'application est ouverte dans Home Assistant, sinon HLS. */
async function startStream(t, c, q) {
  stopStream(t);
  t.starting = true; t.q = q;
  $(".q", t.el).textContent = q.toUpperCase();
  showState(t, '<div class="spinner"></div><span>Connexion…</span>');
  try {
    const useSd = q === "sd" || t.forceSd; // HD en H.265 illisible ici : on garde le flux léger
    const name = useSd ? (c.go2rtc?.sd || c.go2rtc?.hd) : (c.go2rtc?.hd || c.go2rtc?.sd);
    if (name && await go2rtcReady()) {
      if (t.q !== q || !t.el.isConnected) return;
      const hevc = /hevc|h265/.test((name === c.go2rtc?.hd ? c.codec : c.sub_codec) || "") || (t.transcode === "known");
      const url = t.transcode ? `ffmpeg:${name}#video=h264` : name; // H.265 converti par go2rtc si le navigateur ne le lit pas
      const el = document.createElement("webrtc-camera");
      el.setConfig({ url, mode: hevc && !t.transcode ? "mse,hls" : "webrtc,mse,hls", ui: false, muted: true, background: true,
        style: "video{object-fit:contain;background:#000}.header,.mode,.status,.shortcuts{display:none!important}" });
      el.hass = haHass();
      const vid = $(".vid", t.el); vid.innerHTML = ""; vid.appendChild(el);
      t.rtc = el; t.video = el; applyZoom(t);
      $(".q", t.el).textContent = (t.forceSd && q === "hd" ? "SD" : q.toUpperCase()) + " · TEMPS RÉEL";
      if (t.forceSd && q === "hd") $(".q", t.el).title = "Ce navigateur ne lit pas le H.265 de la HD : flux léger affiché";
      const t0 = Date.now();
      t.ka = setInterval(() => {
        const v = el.video;
        if (v && v.videoWidth && v.readyState >= 2) { hideState(t); }
        else if (Date.now() - t0 > (t.transcode ? 15000 : 7000) && !$(".state", t.el).classList.contains("hidden")) {
          clearInterval(t.ka);
          if (!HEVC_OK && !useSd && c.go2rtc?.sd && !t.forceSd) { el.remove(); t.rtc = null; t.forceSd = true; t.starting = false; toast(`${c.name} : HD en H.265 non lisible par ce navigateur, flux léger affiché`); return startStream(t, c, q); }
          if (!t.transcode && !HEVC_OK) { el.remove(); t.rtc = null; t.transcode = true; t.starting = false; return startStream(t, c, q); }
          el.remove(); t.rtc = null; startHls(t, c, q);
        }
      }, 300);
      return;
    }
    await startHls(t, c, q);
  } catch (e) { streamError(t, c, e.message); }
  finally { t.starting = false; }
}
async function startHls(t, c, q) {
  if (t.rtc) { t.rtc.remove(); t.rtc = null; }
  const vid = $(".vid", t.el); if (!$("video", vid)) { vid.innerHTML = "<video muted autoplay playsinline></video>"; }
  t.video = $("video", vid); applyZoom(t);
  $(".q", t.el).textContent = q.toUpperCase();
  try {
    const r = await post(`api/cameras/${encodeURIComponent(c.id)}/live?quality=${q}`);
    if (t.q !== q || !t.el.isConnected) return;
    const v = t.video;
    if (window.Hls && Hls.isSupported()) {
      const h = new Hls({ lowLatencyMode: true, liveSyncDurationCount: 2, liveMaxLatencyDurationCount: 5, maxBufferLength: 6, backBufferLength: 10 });
      t.hls = h; h.loadSource(r.url); h.attachMedia(v);
      h.on(Hls.Events.ERROR, (_, d) => { if (!d.fatal) return; if (d.type === Hls.ErrorTypes.NETWORK_ERROR && (t.retries = (t.retries || 0) + 1) < 4) { setTimeout(() => h.startLoad(), 800); return; } streamError(t, c, "Flux vidéo indisponible"); });
    } else if (v.canPlayType("application/vnd.apple.mpegurl")) v.src = r.url;
    else return streamError(t, c, "Lecture vidéo non prise en charge par ce navigateur");
    v.onplaying = () => { hideState(t); t.retries = 0; };
    v.play().catch(() => {});
    clearInterval(t.ka);
    t.ka = setInterval(() => post(`api/cameras/${encodeURIComponent(c.id)}/live/keepalive?quality=${q}`).catch(() => {}), 15000);
  } catch (e) { streamError(t, c, e.message); }
}
function streamError(t, c, msg) {
  stopStream(t); t.q = "error";
  showState(t, `${ICON.cam}<b>${esc(msg)}</b><span style="display:flex;gap:8px"><button class="btn" data-act="retry">Réessayer</button><button class="btn owner" data-act="configure">Réglages</button></span>`, true);
}
function stopStream(t) {
  clearInterval(t.ka); t.ka = null;
  if (t.hls) { try { t.hls.destroy(); } catch { /* */ } t.hls = null; }
  if (t.rtc) { try { t.rtc.remove(); } catch { /* */ } t.rtc = null; }
  const vid = $(".vid", t.el);
  if (!$("video", vid)) vid.innerHTML = "<video muted autoplay playsinline></video>";
  t.video = $("video", vid);
  t.video.removeAttribute("src"); try { t.video.load(); } catch { /* */ }
  t.q = null;
}
function destroyTile(t) { stopStream(t); t.el.remove(); }
function stopAllStreams() { for (const t of S.tiles.values()) destroyTile(t); S.tiles.clear(); }

async function loadControls(id) {
  try { S.controls[id] = await api(`api/cameras/${encodeURIComponent(id)}/controls`); if (S.sel === id) renderDock(true); } catch { /* */ }
}

async function onTileClick(e, t) {
  const b = e.target.closest("[data-act]");
  const c = camById(t.cam); if (!c) return;
  if (!b) { if (S.sel !== c.id) { S.sel = c.id; $$(".tile").forEach((x) => x.classList.toggle("sel", x.dataset.cam === c.id && shownCams().length > 1)); renderDock(true); } return; }
  e.stopPropagation();
  const a = b.dataset.act;
  if (a === "retry") { t.q = null; return syncTile(t, c); }
  if (a === "configure") { S.stab = "cameras"; return go("settings"); }
  if (a === "reveal") return reveal(c);
}
function toggleFull(el) { if (document.fullscreenElement) document.exitFullscreen(); else (el.requestFullscreen || el.webkitRequestFullscreen || (() => {})).call(el); }
async function reveal(c) {
  if (c.ha?.privacy && haHass()) { await haSvc("switch", "turn_off", { entity_id: c.ha.privacy }); toast("Image affichée"); setTimeout(refresh, 600); return; }
  try { await post(`api/cameras/${encodeURIComponent(c.id)}/privacy`, { masked: false }); toast("Image affichée"); refresh(); } catch (e) { toast(e.message); }
}
async function mask(c) {
  if (c.ha?.privacy && haHass()) { await haSvc("switch", "turn_on", { entity_id: c.ha.privacy }); toast("Confidentialité activée"); setTimeout(refresh, 600); return; }
  try { await post(`api/cameras/${encodeURIComponent(c.id)}/privacy`, { masked: true }); toast("Confidentialité activée"); refresh(); } catch (e) { toast(e.message); }
}
async function snapshot(c) { toast("Capture…"); try { await post(`api/cameras/${encodeURIComponent(c.id)}/snapshot`); toast("Capture enregistrée dans les événements"); refresh(); } catch (e) { toast(e.message); } }
async function recordClip(c) { try { await post(`api/cameras/${encodeURIComponent(c.id)}/record`, { seconds: 30 }); toast("Enregistrement de 30 s lancé"); } catch (e) { toast(e.message); } }
async function showTv() { toast("Bascule de la TV…"); try { const r = await post("api/tv/show"); toast(r.ok ? "La TV affiche l'enregistreur" : "La TV n'a pas confirmé la source"); } catch (e) { toast(e.message); } }

// ---------------------------------------------------------------- zoom, déplacement, visée
function applyZoom(t) {
  const z = t.z; if (t.video) { t.video.style.transformOrigin = "0 0"; t.video.style.transform = `translate(${z.x}px,${z.y}px) scale(${z.s})`; }
  const l = $(".zl", t.el); if (l) { l.classList.toggle("hidden", z.s < 1.01); l.textContent = z.s.toFixed(1) + "×"; }
  // mini-carte : zone visible de l'image quand on a zoomé
  const vid = $(".vid", t.el); if (!vid) return;
  let mm = $(".minimap", vid);
  if (z.s < 1.01) { if (mm) mm.classList.add("hidden"); return; }
  if (!mm) { mm = document.createElement("div"); mm.className = "minimap"; mm.innerHTML = "<i></i>"; vid.appendChild(mm); }
  const r = vid.getBoundingClientRect(); if (!r.width) return;
  mm.classList.remove("hidden"); mm.style.aspectRatio = `${r.width} / ${r.height}`;
  const box = $("i", mm);
  box.style.left = `${(-z.x / (r.width * z.s)) * 100}%`; box.style.top = `${(-z.y / (r.height * z.s)) * 100}%`;
  box.style.width = `${100 / z.s}%`; box.style.height = `${100 / z.s}%`;
}
function clampZoom(t) { const r = $(".vid", t.el).getBoundingClientRect(); const z = t.z; z.x = Math.min(0, Math.max(r.width * (1 - z.s), z.x)); z.y = Math.min(0, Math.max(r.height * (1 - z.s), z.y)); }
function zoomAt(t, ns, cx, cy) { ns = Math.max(1, Math.min(6, ns)); const r = $(".vid", t.el).getBoundingClientRect(); const z = t.z; const px = cx - r.left, py = cy - r.top; z.x = px - (px - z.x) * ns / z.s; z.y = py - (py - z.y) * ns / z.s; z.s = ns; clampZoom(t); applyZoom(t); }
function zoomCenter(t, f) { const r = $(".vid", t.el).getBoundingClientRect(); zoomAt(t, t.z.s * f, r.left + r.width / 2, r.top + r.height / 2); }
function resetZoom(t) { t.z = { s: 1, x: 0, y: 0 }; applyZoom(t); }
function setAim(t, on) { t.aim = on; $(".vid", t.el).classList.toggle("aim", on); $(".cross", t.el).classList.toggle("hidden", !on); t.el.classList.toggle("aiming", on); renderDock(true); }
function bindGestures(t) {
  const vid = $(".vid", t.el); const pts = new Map(); let pinch = null, drag = null, moved = false;
  vid.addEventListener("wheel", (e) => { e.preventDefault(); zoomAt(t, t.z.s * (e.deltaY < 0 ? 1.18 : 1 / 1.18), e.clientX, e.clientY); }, { passive: false });
  vid.addEventListener("pointerdown", (e) => {
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = false;
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: t.z.s }; drag = null; }
    else if (t.z.s > 1.01 && !t.aim) { drag = { x: e.clientX, y: e.clientY, zx: t.z.x, zy: t.z.y }; vid.classList.add("drag"); }
    try { vid.setPointerCapture(e.pointerId); } catch { /* */ }
  });
  vid.addEventListener("pointermove", (e) => {
    if (!pts.has(e.pointerId)) return; const p0 = pts.get(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (Math.hypot(e.clientX - p0.x, e.clientY - p0.y) > 2) moved = true;
    if (pinch && pts.size === 2) { const [a, b] = [...pts.values()]; zoomAt(t, pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2); }
    else if (drag) { t.z.x = drag.zx + e.clientX - drag.x; t.z.y = drag.zy + e.clientY - drag.y; clampZoom(t); applyZoom(t); }
  });
  const end = (e) => {
    const was = pts.get(e.pointerId); pts.delete(e.pointerId); vid.classList.remove("drag");
    if (pts.size < 2) pinch = null; if (!pts.size) drag = null;
    if (!was || moved || e.type === "pointercancel") return;
    if (t.aim) aimAt(t, e.clientX, e.clientY);
  };
  vid.addEventListener("pointerup", end); vid.addEventListener("pointercancel", end);
}
async function aimAt(t, cx, cy) {
  const c = camById(t.cam); if (!c?.ptz || t.aiming) return;
  const vid = $(".vid", t.el); const r = vid.getBoundingClientRect(); const z = t.z;
  const dx = ((cx - r.left - z.x) / z.s / r.width) - 0.5, dy = ((cy - r.top - z.y) / z.s / r.height) - 0.5;
  const rp = document.createElement("div"); rp.className = "ripple"; rp.style.left = cx - r.left + "px"; rp.style.top = cy - r.top + "px"; t.el.appendChild(rp); setTimeout(() => rp.remove(), 950);
  const nx = Math.min(4, Math.round(Math.abs(dx) / 0.12)), ny = Math.min(3, Math.round(Math.abs(dy) / 0.14));
  if (!nx && !ny) return toast("Déjà centré");
  t.aiming = true;
  if (nx) await ptz(c.id, dx > 0 ? "right" : "left", nx);
  if (ny) await ptz(c.id, dy > 0 ? "down" : "up", ny);
  t.aiming = false;
}

// ---------------------------------------------------------------- dock de contrôle (toujours visible)
const GUARD = "Point de garde";
const SW = [
  [/suivi_automatique|auto_track/, "Suivi auto", "track", 1], [/lumieres_infrarouges|infra_red/, "Infrarouge la nuit", "bulb", 0],
  [/auto_retour_au_point_de_garde|guard_return/, "Retour au point de garde", "track", 0], [/enregistrer_l_audio|record_audio/, "Audio", "sound", 0],
  [/sirene_lors_de|siren_on_event/, "Sirène sur alerte", "siren", 0], [/_enregistrer$|_record$/, "Enregistrement carte SD", "motion", 0],
  [/lumiere_blanche|white_light$|spotlight/, "Lumière", "bulb", 1], [/detection_de_personne|human/, "Détection personne", "person", 1],
  [/suivi_intelligent|smart_track/, "Suivi auto", "track", 1], [/detection_de_mouvement|motion_detect/, "Détection mouvement", "motion", 1],
  [/alarm_linked_siren/, "Sirène sur alerte", "siren", 0], [/alarm_linked_white_light/, "Lumière sur alerte", "bulb", 0],
  [/pet_detection|animal/, "Détection animaux", "pet", 0], [/bruit_anormal|abnormal/, "Bruit anormal", "sound", 0],
  [/wide_dynamic_range|wdr/, "WDR (contre-jour)", "wdr", 0], [/flip_image/, "Image retournée", "flip", 0],
  [/voyant|indicator/, "Voyant", "led", 0], [/enregistrement_audio|audio/, "Audio", "sound", 0], [/prompt_sound/, "Sons d'annonce", "sound", 0],
];
const QI = {
  privacy: '<svg viewBox="0 0 24 24"><path d="M2.8 4.2 4.2 2.8l17 17-1.4 1.4-3.3-3.3A10.6 10.6 0 0 1 12 19C6.5 19 2.7 14.6 1.5 12a13 13 0 0 1 4.1-5L2.8 4.2zM12 5c5.5 0 9.3 4.4 10.5 7a13 13 0 0 1-3 4.1l-3.1-3.1A4.5 4.5 0 0 0 11 7.6L8.7 5.4C9.7 5.1 10.8 5 12 5z"/></svg>',
  bulb: '<svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 0 1 4 12.7V17a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1v-2.3A7 7 0 0 1 12 2zM9 20h6v1a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1z"/></svg>',
  siren: '<svg viewBox="0 0 24 24"><path d="M12 5a6 6 0 0 1 6 6v6H6v-6a6 6 0 0 1 6-6zM4 19h16v2H4zM11 1h2v3h-2zM3.5 4.9l1.4-1.4 2.1 2.1-1.4 1.4zM17 5.6l2.1-2.1 1.4 1.4-2.1 2.1z"/></svg>',
  person: '<svg viewBox="0 0 24 24"><path d="M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 10c4.4 0 8 2 8 4.5V21H4v-2.5C4 16 7.6 14 12 14z"/></svg>',
  track: '<svg viewBox="0 0 24 24"><path d="M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM3 3h5v2H5v3H3zm13 0h5v5h-2V5h-3zM3 16h2v3h3v2H3zm16 0h2v5h-5v-2h3z"/></svg>',
  motion: '<svg viewBox="0 0 24 24"><path d="M13.5 5.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM9.8 8.9 7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3A7.3 7.3 0 0 0 19 13v-2a5 5 0 0 1-4.3-2.4l-1-1.6a2 2 0 0 0-2.5-.8L6 8.3V13h2V9.6z"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9z"/></svg>',
};
function dockSignature(c) {
  const ents = [c.ha?.privacy, c.ha?.siren, c.ha?.night_vision, c.ha?.presets, c.ha?.motion, ...(c.ha?.switches || [])].filter(Boolean);
  return c.id + "|" + ents.map((e) => (haState(e) || {}).state).join(",") + "|" + JSON.stringify(S.controls[c.id] || "").length + "|" + !!S.tiles.get(c.id)?.aim + S.solo;
}
function entState(c, ent) {
  const s = haState(ent); if (s) return s.state;
  const ctl = S.controls[c.id]; if (!ctl) return undefined;
  if (ctl.privacy?.entity_id === ent) return ctl.privacy.masked ? "on" : "off";
  if (ctl.siren?.entity_id === ent) return ctl.siren.state;
  return (ctl.switches || []).find((x) => x.entity_id === ent)?.state;
}
function renderDock(force) {
  const dock = $("#dock"); if (!dock) return;
  const c = camById(S.sel);
  if (!c) { dock.innerHTML = '<div class="empty">Sélectionnez une caméra.</div>'; return; }
  if (!haHass() && !S.controls[c.id] && c.ha?.prefix && !S.controls["_" + c.id]) { S.controls["_" + c.id] = 1; loadControls(c.id); }
  const sig = dockSignature(c);
  if (!force && dock.dataset.sig === sig) return;
  dock.dataset.sig = sig;
  const masked = isMasked(c); const guest = S.guest; const t = S.tiles.get(c.id);
  const ms = haState(c.ha?.motion); const moving = ms ? ms.state === "on" : c.motion?.on;
  const presets = ((haState(c.ha?.presets)?.attributes?.options) || S.controls[c.id]?.presets?.options || []).filter((o) => !/^select_|^none$/i.test(o));
  if (c.ha?.guard) presets.unshift(GUARD);
  const nvE = c.ha?.night_vision; const nvS = haState(nvE) || (S.controls[c.id]?.night_vision ? { state: S.controls[c.id].night_vision.state, attributes: { options: S.controls[c.id].night_vision.options } } : null);
  const quick = [];
  if (c.ha?.privacy) quick.push({ ent: c.ha.privacy, label: "Confidentialité", icon: "privacy", on: masked, kind: "privacy" });
  const sws = (c.ha?.switches || []).map((e) => { const m = SW.find(([re]) => re.test(e)); return { ent: e, label: m ? m[1] : (haState(e)?.attributes?.friendly_name || e).replace(c.name, "").trim(), icon: m ? m[2] : "motion", prim: m ? m[3] : 0 }; });
  sws.filter((x) => x.prim).forEach((x) => quick.push({ ...x, on: entState(c, x.ent) === "on" }));
  if (c.ha?.siren) quick.push({ ent: c.ha.siren, label: "Sirène", icon: "siren", on: entState(c, c.ha.siren) === "on", kind: "siren" });
  const more = sws.filter((x) => !x.prim);
  const st = !c.configured ? ["warn", "À configurer"] : masked ? ["warn", "Confidentialité"] : moving ? ["bad", "Mouvement"] : ["good", "En direct"];
  dock.innerHTML = `
    <div class="dk-head"><i style="background:${camColor(c)}"></i><div><b>${esc(c.name)}</b><small>${esc(c.location || "")}${c.codec ? " · " + esc(c.codec.toUpperCase()) : ""}</small></div><span class="pill ${st[0]}">${st[1]}</span></div>
    ${masked && !guest ? `<button class="btn primary wide" data-dk="reveal">${ICON.eye} Afficher l'image</button>` : ""}
    ${c.ptz && !masked ? `<div class="dk-sec"><h3>Orientation</h3><div class="joywrap">
        <div class="joy"><button data-ptz="up" class="j-up" title="Haut (↑)">${ICON.up}</button><button data-ptz="left" class="j-left" title="Gauche (←)">${ICON.up}</button><button data-ptz="right" class="j-right" title="Droite (→)">${ICON.up}</button><button data-ptz="down" class="j-down" title="Bas (↓)">${ICON.up}</button>
        <button class="j-mid ${t?.aim ? "on" : ""}" data-dk="aim" title="Viser : touchez un point de l'image (V)">${ICON.aim}</button></div>
        <div class="zcol"><button data-dk="zin" title="Zoom +">${ICON.zin}</button><button data-dk="zreset" title="Zoom 1×">1×</button><button data-dk="zout" title="Zoom −">${ICON.zout}</button></div></div>
        <div class="dk-hint">Maintenez une flèche pour un déplacement continu.</div></div>` : ""}
    ${c.ptz && !masked ? `<div class="dk-sec"><h3>Positions</h3>${presets.length ? `<div class="pills">${presets.map((o) => `<button data-preset="${esc(o)}">${ICON.pin}${esc(o)}</button>`).join("")}</div>` : `<div class="dk-hint">Aucune position enregistrée. Créez-en dans l'appli ${c.brand === "reolink" ? "Reolink (Réglages → PTZ → Préréglages)" : "de la caméra"} : elles apparaîtront ici.</div>`}</div>` : ""}
    ${!guest && quick.length ? `<div class="dk-sec"><h3>Contrôles</h3><div class="qgrid">${quick.map((x) => `<button class="qt ${x.on ? "on" : ""} ${x.kind === "siren" ? "danger" : ""}" data-qt="${esc(x.ent)}" data-kind="${x.kind || ""}">${QI[x.icon] || QI.motion}<b>${esc(x.label)}</b><small>${x.kind === "privacy" ? (x.on ? "Activée" : "Désactivée") : x.on ? "Activé" : "Désactivé"}</small></button>`).join("")}</div></div>` : ""}
    ${!guest && nvS && !masked ? `<div class="dk-sec"><h3>Vision nocturne</h3><div class="seg nv">${(nvS.attributes.options || []).map((o) => `<button data-nv="${esc(o)}" class="${o === nvS.state ? "on" : ""}">${esc(NV[String(o).toLowerCase()] || o)}</button>`).join("")}</div></div>` : ""}
    <div class="dk-sec"><h3>Actions</h3><div class="actions">
      ${!guest ? `<button class="btn" data-dk="shot" ${masked ? "disabled" : ""}>${ICON.shot} Capture</button><button class="btn" data-dk="rec" ${masked ? "disabled" : ""}>${ICON.rec} Clip 30 s</button><button class="btn" data-dk="replay">${ICON.replay} Relecture</button>` : ""}
      <button class="btn" data-dk="full" ${masked ? "disabled" : ""}>${ICON.full} Plein écran</button><button class="btn" data-dk="solo">${S.solo ? ICON.shrink + " Mosaïque" : ICON.expand + " Seule"}</button>
      </div></div>
    ${!guest && more.length ? `<details class="dk-more"><summary>Plus de réglages (${more.length})</summary><div class="toggles">${more.map((x) => `<div class="tg"><span>${esc(x.label)}</span><button class="switch ${entState(c, x.ent) === "on" ? "on" : ""}" data-qt="${esc(x.ent)}"></button></div>`).join("")}</div></details>` : ""}`;
  if (S.dockMoreOpen) { const d = $(".dk-more", dock); if (d) d.open = true; }
}
// maintien des flèches PTZ : un pas toutes les 600 ms (Imou) ou mouvement continu jusqu'au relâchement (Reolink)
let ptzHold = null; let ptzHeld = null;
document.addEventListener("pointerdown", (e) => {
  const b = e.target.closest("#dock [data-ptz]"); if (!b) return;
  const id = S.sel; const dir = b.dataset.ptz; b.classList.add("press");
  if (camById(id)?.ha?.ptz_stop) { ptzHeld = id; ptz(id, dir, 1, true); return; }
  ptz(id, dir); clearInterval(ptzHold); ptzHold = setInterval(() => ptz(id, dir), 600);
});
["pointerup", "pointercancel", "pointerleave"].forEach((ev) => document.addEventListener(ev, () => {
  clearInterval(ptzHold); ptzHold = null; $$("#dock .press").forEach((x) => x.classList.remove("press"));
  if (ptzHeld) { const c = camById(ptzHeld); ptzHeld = null; if (c?.ha?.ptz_stop) haSvc("button", "press", { entity_id: c.ha.ptz_stop }, () => post(`api/cameras/${encodeURIComponent(c.id)}/ptz/stop`)); }
}));
document.addEventListener("toggle", (e) => { if (e.target.classList?.contains("dk-more")) S.dockMoreOpen = e.target.open; }, true);
document.addEventListener("click", async (e) => {
  const dock = e.target.closest("#dock"); if (!dock) return;
  const c = camById(S.sel); if (!c) return;
  const b = e.target.closest("button"); if (!b || b.dataset.ptz) return;
  const t = S.tiles.get(c.id);
  if (b.dataset.preset) {
    $$("[data-preset]", dock).forEach((x) => x.classList.toggle("on", x === b));
    if (b.dataset.preset === GUARD && c.ha.guard) await haSvc("button", "press", { entity_id: c.ha.guard }, () => post(`api/cameras/${encodeURIComponent(c.id)}/preset`, { option: GUARD }));
    else await selectOpt(c, c.ha.presets, b.dataset.preset);
    return toast("Direction : " + b.dataset.preset);
  }
  if (b.dataset.nv) { $$("[data-nv]", dock).forEach((x) => x.classList.toggle("on", x === b)); return selectOpt(c, c.ha.night_vision, b.dataset.nv); }
  if (b.dataset.qt) {
    const ent = b.dataset.qt; const kind = b.dataset.kind;
    const run = async () => { b.classList.toggle("on"); if (await toggleEnt(c, ent)) setTimeout(() => { renderDock(true); if (kind === "privacy") refresh(); }, 700); else b.classList.toggle("on"); };
    if (kind === "siren" && !b.classList.contains("on")) return armed(b, `${QI.siren}<b>Touchez encore</b><small>pour déclencher</small>`, run);
    return run();
  }
  const a = b.dataset.dk;
  if (a === "reveal") reveal(c);
  if (a === "aim" && t) setAim(t, !t.aim);
  if (a === "zin" && t) zoomCenter(t, 1.4);
  if (a === "zout" && t) zoomCenter(t, 1 / 1.4);
  if (a === "zreset" && t) resetZoom(t);
  if (a === "shot") snapshot(c);
  if (a === "rec") recordClip(c);
  if (a === "replay") replayAt(c.id, new Date(Date.now() - 30000));
  if (a === "tv") showTv();
  if (a === "full" && t) toggleFull(t.el);
  if (a === "solo") { S.solo = !S.solo; localStorage.setItem("sentinel.solo", S.solo ? "1" : ""); renderLive(); }
});
setInterval(() => { if (S.view === "live" && !document.hidden && haHass()) { renderDock(); for (const t of S.tiles.values()) { const c = camById(t.cam); if (c) syncTile(t, c); } } }, 1000);

// ---------------------------------------------------------------- détections et raccourcis (direct)
function cardHtml(i, idx) {
  const c = camById(i.camera_id) || { id: i.camera_id, name: i.camera_id };
  const snap = i.media.find((m) => m.kind === "snapshot"); const clip = i.media.find((m) => m.kind === "clip");
  const d = new Date(i.started_at);
  const text = i.summary || (i.analysis_state === "running" ? "Analyse en cours…" : "");
  return `<div class="card" data-inc="${idx}">
    <div class="thumb" style="${snap ? `background-image:url('${esc(snap.url)}')` : ""}">
      <span class="cat badge ${esc(i.category)}">${esc(CAT[i.category] || i.category)}</span>
      ${i.match ? (i.match.night ? '<span class="match night" title="Image de nuit : couleurs non fiables">☾ Couleurs incertaines</span>' : i.match.score >= 3 ? '<span class="match">✦ Correspond</span>' : i.match.score === 2 ? '<span class="match possible">Possible</span>' : '<span class="match partial">Partiel</span>') : ""}
      ${clip ? `<span class="dur chip">▶ ${Math.round(clip.duration || 0)} s</span>` : ""}
      <span class="when">${hm(d)}</span>
      <span class="cam" style="--c:${camColor(c)}"><i></i>${esc(c.name)}</span>
    </div>
    <div class="body">${i.analysis ? `<small>✦ ANALYSE IA <span class="lvl ${esc(i.level)}"></span></small>` : ""}<p>${esc(text || "Aucune analyse")}</p></div></div>`;
}
function renderRecent() {
  const list = S.dash.incidents || [];
  const key = list.map((i) => i.id + i.analysis_state + i.media.length).join();
  if ($("#recentStrip").dataset.key === key) return;
  $("#recentStrip").dataset.key = key;
  $("#recentStrip").innerHTML = list.length ? list.map(cardHtml).join("") : '<div class="empty">Aucune détection récente.</div>';
}
function renderShortcuts() {
  const list = S.dash.shortcuts || [];
  $("#shortcutBlock").classList.toggle("hidden", !list.length);
  const label = (s) => ({ on: "Activé", off: "Désactivé", disarmed: "Désarmée", armed_away: "Armée (absence)", armed_home: "Armée (présence)", armed_night: "Armée (nuit)", triggered: "Déclenchée", unavailable: "Indisponible", locked: "Verrouillé", unlocked: "Déverrouillé" }[s] || s);
  const on = (s) => ["on", "armed_away", "armed_home", "armed_night", "triggered", "locked", "open", "playing"].includes(s);
  const html = list.map((s) => `<button class="sc ${on(s.state) ? "on" : ""}" data-sc="${esc(s.entity_id)}"><span class="ic">${s.domain === "alarm_control_panel" ? ICON.bolt : s.domain === "siren" ? ICON.bolt : s.domain.includes("camera") ? ICON.cam : ICON.bolt}</span><span><b>${esc(s.name)}</b><small>${esc(label(s.state))}</small></span></button>`).join("");
  if ($("#shortcuts").innerHTML !== html) $("#shortcuts").innerHTML = html;
}
$("#shortcuts").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-sc]"); if (!b) return;
  const ent = b.dataset.sc;
  const go2 = async () => { try { await post("api/shortcuts/toggle", { entity_id: ent }); refresh(); } catch (er) { toast(er.message); } };
  if (/^(siren|alarm_control_panel|lock)\./.test(ent)) return armed(b, "<span><b>Touchez encore pour confirmer</b></span>", go2);
  go2();
});
$("#recentStrip").addEventListener("click", (e) => { const c = e.target.closest("[data-inc]"); if (!c) return; S.events = S.dash.incidents; openLb(+c.dataset.inc); });

// ---------------------------------------------------------------- événements
function fillCamSelect(sel, withAll) {
  const cams = S.dash?.cameras || [];
  const cur = sel.value;
  sel.innerHTML = (withAll ? '<option value="">Toutes les caméras</option>' : "") + cams.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("");
  if (cur) sel.value = cur;
}
async function loadEvents() {
  if (AIS.q) return aiSearch(AIS.q);
  fillCamSelect($("#fCam"), true);
  if (!$("#fDay").value) $("#fDay").value = ymd(new Date());
  const q = new URLSearchParams({ camera_id: $("#fCam").value, category: $("#fCat").value, level: $("#fLevel").value, day: $("#fDay").value, limit: 500 });
  try {
    S.events = await api("api/incidents?" + q);
    $("#eventCards").innerHTML = S.events.length ? S.events.map(cardHtml).join("") : '<div class="empty">Aucun événement pour ces filtres.</div>';
    const n = S.events.length; const camName = $("#fCam").value ? ` (${camById($("#fCam").value)?.name || ""})` : "";
    const btn = $("#bulkDelete"); btn.classList.remove("armed"); delete btn.dataset.label;
    btn.innerHTML = n ? `${ICON.trash} Supprimer les ${n} événement${n > 1 ? "s" : ""} du jour${esc(camName)}` : "";
  } catch (e) { toast(e.message); }
}
["#fCam", "#fCat", "#fLevel", "#fDay"].forEach((s) => $(s).addEventListener("change", loadEvents));
$("#eventCards").addEventListener("click", (e) => { const c = e.target.closest("[data-inc]"); if (c) openLb(+c.dataset.inc); });
$("#bulkDelete").addEventListener("click", (e) => {
  const b = e.currentTarget;
  armed(b, `${ICON.trash} Touchez encore : suppression définitive`, async () => {
    b.disabled = true;
    try { const q = new URLSearchParams({ day: $("#fDay").value, camera_id: $("#fCam").value, confirm: true }); const r = await api("api/incidents?" + q, { method: "DELETE" }); toast(`${r.deleted} événement(s) supprimé(s)`); } catch (er) { toast(er.message); }
    b.disabled = false; loadEvents(); refresh();
  }, 4000);
});

// ---------------------------------------------------------------- recherche IA
const AIS = { q: "", poll: null };
function fmtSpan(it) {
  const o = { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" };
  if (!it.end) return `depuis ${new Date(it.start).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}`;
  return `${new Date(it.start).toLocaleString("fr-FR", o)} → ${new Date(it.end).toLocaleString("fr-FR", o)}`;
}
async function aiSearch(q) {
  AIS.q = q; document.body.classList.add("searching"); $("#aiClear").classList.remove("hidden");
  $("#aiInfo").classList.remove("hidden"); $("#aiInfo").innerHTML = '<span class="chip q">✦ Recherche en cours…</span>';
  $("#eventCards").innerHTML = ""; $("#bulkDelete").innerHTML = "";
  try {
    const r = await api("api/search?" + new URLSearchParams({ q }));
    if (AIS.q !== q) return;
    S.events = r.results;
    const it = r.interpretation; const good = r.results.filter((i) => i.match.score >= 2).length;
    const terms = it.groups.map((g) => `<span class="chip">${esc(g.slice(0, 4).join(" · "))}</span>`).join("");
    let note = "";
    if (r.reindex.running) note = `<div class="note">Analyse des anciennes détections : ${r.reindex.done}/${r.reindex.total}… <button class="btn" type="button" data-ai="stop">Arrêter</button></div>`;
    else if (r.not_indexed) note = `<div class="note">${r.not_indexed} détection${r.not_indexed > 1 ? "s" : ""} de cette période n'${r.not_indexed > 1 ? "ont" : "a"} pas encore de signalement (vêtements, couleurs) : elles ne peuvent pas ressortir. <button class="btn" type="button" data-ai="index">✦ Les analyser (${r.not_indexed} appel${r.not_indexed > 1 ? "s" : ""} IA)</button></div>`;
    $("#aiInfo").innerHTML = `<span class="chip q">✦ ${good} résultat${good > 1 ? "s" : ""}${r.results.length > good ? ` + ${r.results.length - good} partiel${r.results.length - good > 1 ? "s" : ""}` : ""}</span>${terms}`
      + (it.camera ? `<span class="chip">${ICON.cam.replace("<svg", '<svg width="13" height="13" fill="currentColor"')} ${esc(it.camera)}</span>` : "")
      + `<span class="chip">${esc(fmtSpan(it))}</span>` + (it.category ? `<span class="chip">${esc(CAT[it.category] || it.category)}</span>` : "")
      + `<span title="${it.source === "IA" ? "Phrase comprise par l'IA" : "IA indisponible : recherche par mots-clés"}">${it.source === "IA" ? "" : "· mots-clés"}</span>` + note;
    $("#eventCards").innerHTML = r.results.length ? r.results.map(cardHtml).join("")
      : `<div class="empty">Aucune détection ne correspond${r.scanned ? ` (${r.scanned} détection${r.scanned > 1 ? "s" : ""} parcourue${r.scanned > 1 ? "s" : ""})` : " : aucune détection sur cette période"}.</div>`;
    if (r.reindex.running) watchIndex();
  } catch (e) { $("#aiInfo").innerHTML = `<span class="chip">${esc(e.message)}</span>`; }
}
function clearAiSearch() {
  AIS.q = ""; $("#aiQ").value = ""; document.body.classList.remove("searching");
  $("#aiClear").classList.add("hidden"); $("#aiInfo").classList.add("hidden"); $("#aiInfo").innerHTML = "";
  loadEvents();
}
function watchIndex() {
  clearInterval(AIS.poll);
  AIS.poll = setInterval(async () => {
    try {
      const st = await api("api/search/index");
      const n = $("#aiInfo .note"); if (n && st.running) n.firstChild.textContent = `Analyse des anciennes détections : ${st.done}/${st.total}… `;
      if (!st.running) { clearInterval(AIS.poll); toast(`${st.done - st.failed} détection(s) analysée(s)`); if (AIS.q && S.view === "events") aiSearch(AIS.q); }
    } catch { clearInterval(AIS.poll); }
  }, 3000);
}
$("#aiSearch").addEventListener("submit", (e) => { e.preventDefault(); const q = $("#aiQ").value.trim(); q ? aiSearch(q) : clearAiSearch(); $("#aiQ").blur(); });
$("#aiClear").addEventListener("click", clearAiSearch);
$("#aiInfo").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-ai]"); if (!b) return;
  b.disabled = true;
  try {
    if (b.dataset.ai === "stop") { await api("api/search/index", { method: "DELETE" }); toast("Analyse arrêtée"); return; }
    const r = await post("api/search/index", {});
    if (!r.running) { toast("Rien à analyser"); return; }
    toast(`Analyse de ${r.total} détection(s) lancée`); b.closest(".note").innerHTML = `Analyse des anciennes détections : 0/${r.total}… <button class="btn" type="button" data-ai="stop">Arrêter</button>`; watchIndex();
  } catch (er) { toast(er.message); b.disabled = false; }
});

// ---------------------------------------------------------------- visionneuse
function openLb(idx) { S.lb = idx; S.lbMode = "image"; S.lbImg = 0; renderLb(); $("#lightbox").classList.remove("hidden"); }
function closeLb() { $("#lightbox").classList.add("hidden"); $("#lightbox").innerHTML = ""; S.lb = -1; }
function renderLb() {
  const i = S.events[S.lb]; if (!i) return closeLb();
  const c = camById(i.camera_id) || { name: i.camera_id };
  const snaps = i.media.filter((m) => m.kind === "snapshot"); const clip = i.media.find((m) => m.kind === "clip");
  if (S.lbMode === "clip" && !clip) S.lbMode = "image";
  const img = snaps[S.lbImg] || snaps[0];
  const a = i.analysis; const d = new Date(i.started_at);
  const media = S.lbMode === "clip" ? `<video src="${esc(clip.url)}" controls autoplay playsinline></video>` : img ? `<img src="${esc(img.url)}" alt="">` : '<div class="muted">Pas d\'image</div>';
  $("#lightbox").innerHTML = `<div class="lbx">
    <div class="stage">
      <button class="tb close" data-lb="close" title="Fermer (Échap)">✕</button>
      ${S.lb > 0 ? '<button class="nav-arrow l" data-lb="prev">‹</button>' : ""}${S.lb < S.events.length - 1 ? '<button class="nav-arrow r" data-lb="next">›</button>' : ""}
      <div class="media">${media}</div>
      ${S.lbMode === "image" && snaps.length > 1 ? `<div class="thumbs">${snaps.map((s, k) => `<img src="${esc(s.url)}" data-img="${k}" class="${k === S.lbImg ? "on" : ""}">`).join("")}</div>` : ""}
      <div class="switcher"><div class="seg"><button data-lb="image" class="${S.lbMode === "image" ? "on" : ""}">Image</button>${clip ? `<button data-lb="clip" class="${S.lbMode === "clip" ? "on" : ""}">Clip HD</button>` : ""}</div></div>
    </div>
    <aside>
      <span class="badge ${esc(i.category)}" style="align-self:flex-start">${esc(CAT[i.category] || i.category)}</span>
      <div class="t">${hms(d)}</div>
      <div class="meta"><span class="chip" style="--c:${camColor(c)}"><span class="lvl" style="background:var(--c)"></span>${esc(c.name)}</span><span>${d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}</span><span>${S.lb + 1} / ${S.events.length}</span>${i.ended_at ? `<span>· ${dur(i.started_at, i.ended_at)}</span>` : ""}</div>
      ${a ? `<div class="ia"><small>✦ ANALYSE IA · <span class="lvl ${esc(i.level)}"></span> ${esc(LEVEL[i.level] || i.level)}</small>${esc(a.detail || a.description || "")}
        <dl>${a.nombre != null ? `<dt>Personnes</dt><dd>${esc(a.nombre)}</dd>` : ""}${a.action ? `<dt>Action</dt><dd>${esc(a.action)}</dd>` : ""}${a.visage != null ? `<dt>Visage</dt><dd>${a.visage ? "visible" : "non visible"}</dd>` : ""}${a.objets ? `<dt>Objets</dt><dd>${esc(a.objets)}</dd>` : ""}${a.raison ? `<dt>Raison</dt><dd>${esc(a.raison)}</dd>` : ""}<dt>Moteur</dt><dd>${esc((i.engine || "").replace("ai_task.", ""))}${a.duree_s ? ` · ${esc(a.duree_s)} s · ${esc(a.images)} images` : ""}</dd></dl></div>`
        : `<div class="ia"><small>✦ ANALYSE IA</small>${i.analysis_state === "running" ? "Analyse en cours…" : i.analysis_state === "failed" ? "L'analyse a échoué." : "Pas encore analysé."}</div>`}
      <div class="acts owner">
        <button class="btn" data-lb="analyze">✦ Réanalyser</button>
        <button class="btn" data-lb="replay">${ICON.replay} Relecture à cet instant</button>
        ${clip ? `<a class="btn" href="${esc(clip.url)}" download>⬇ Télécharger le clip</a>` : ""}
        ${img ? `<a class="btn" href="${esc(img.url)}" target="_blank" rel="noopener">Image HD ↗</a>` : ""}
        <button class="btn" data-lb="vault">🔒 Mettre au coffre-fort</button>
        <button class="btn danger" data-lb="delete">${ICON.trash} Supprimer</button>
      </div>
      <small class="muted">← → pour naviguer · Échap pour fermer</small>
    </aside></div>`;
}
$("#lightbox").addEventListener("click", async (e) => {
  if (e.target.id === "lightbox") return closeLb();
  const im = e.target.closest("[data-img]"); if (im) { S.lbImg = +im.dataset.img; return renderLb(); }
  const b = e.target.closest("[data-lb]"); if (!b) return;
  const a = b.dataset.lb; const i = S.events[S.lb];
  if (a === "close") return closeLb();
  if (a === "prev" || a === "next") { S.lb += a === "next" ? 1 : -1; S.lbImg = 0; return renderLb(); }
  if (a === "image" || a === "clip") { S.lbMode = a; return renderLb(); }
  if (a === "analyze") { b.disabled = true; b.textContent = "Analyse…"; try { S.events[S.lb] = await post(`api/incidents/${i.id}/analyze`); toast("Analyse terminée"); } catch (er) { toast(er.message); } return renderLb(); }
  if (a === "vault") { b.disabled = true; try { await vaultApi(`api/vault/incident/${i.id}`, { method: "POST" }); toast("Détection mise au coffre-fort"); } catch (er) { toast(er.message); } b.disabled = false; return; }
  if (a === "replay") { closeLb(); return replayAt(i.camera_id, new Date(new Date(i.started_at).getTime() - 5000)); }
  if (a === "delete") return armed(b, `${ICON.trash} Touchez encore pour supprimer`, async () => {
    try { await api(`api/incidents/${i.id}?confirm=true`, { method: "DELETE" }); toast("Événement supprimé"); S.events.splice(S.lb, 1); if (S.lb >= S.events.length) S.lb = S.events.length - 1; S.events.length ? renderLb() : closeLb(); if (S.view === "events") loadEvents(); refresh(); } catch (er) { toast(er.message); }
  });
});

// ---------------------------------------------------------------- relecture (NVR pro)
const SRC = { local: "Archives SENTINEL", camera: "Carte SD" };
const SPEEDS = [0.5, 1, 2, 4, 8, 16];
const ZOOMS = [["24 h", 864e5], ["6 h", 216e5], ["1 h", 36e5], ["15 min", 9e5]];
const R = () => S.replay;
async function openReplay() {
  if (!S.dash?.cameras?.length) await refresh(); // caméras pas encore chargées : sinon la frise resterait vide
  fillCamSelect($("#rCam"), false);

  if (R().cam) $("#rCam").value = R().cam; else R().cam = $("#rCam").value;
  if (!R().day) R().day = ymd(new Date());
  R().src = R().src || "local"; R().speed = R().speed || 1;
  $("#rDay").value = R().day;
  if (!$("#rTime").value) { const d = new Date(Date.now() - 300000); $("#rTime").value = `${pad(d.getHours())}:${pad(d.getMinutes())}:00`; }
  if (!R().view) R().view = { s: dayStart().getTime(), e: dayStart().getTime() + 864e5 };
  renderSrc(); renderSpeed(); renderZoom();
  await loadReplay();
  if (R().sync) syncLoad();
  if (R().at) { const at = R().at; R().at = null; centerOn(at.getTime()); seekTo(at); }
}
function renderSrc() { $("#rSrc").innerHTML = Object.entries(SRC).map(([k, l]) => `<button data-src="${k}" class="${R().src === k ? "on" : ""}">${l}</button>`).join(""); }
function renderSpeed() { $("#rSpeed").innerHTML = SPEEDS.map((x) => `<button data-speed="${x}" class="${R().speed === x ? "on" : ""}">${x === 0.5 ? "½" : x}×</button>`).join(""); }
function renderZoom() { const span = R().view ? R().view.e - R().view.s : 864e5; $("#rZoom").innerHTML = ZOOMS.map(([l, ms]) => `<button data-zoom="${ms}" class="${Math.abs(span - ms) < 1000 ? "on" : ""}">${l}</button>`).join(""); }
function replayAt(cam, when) { S.replay.cam = cam; S.replay.day = ymd(when); S.replay.at = when; S.replay.view = null; go("replay"); }
async function loadReplay() {
  if (!R().cam) return;
  try { R().data = await api(`api/replay?camera_id=${encodeURIComponent(R().cam)}&day=${R().day}`); } catch (e) { toast(e.message); R().data = { segments: [], incidents: [] }; }
  R().act = null;
  const key = R().cam + R().day;
  api(`api/replay/activity?camera_id=${encodeURIComponent(R().cam)}&day=${R().day}`).then((a) => { if (R().cam + R().day === key) { R().act = a.lanes || {}; renderTimeline(); } }).catch(() => {});

  renderTimeline(); renderEvents();
}
const dayStart = () => new Date(R().day + "T00:00:00");
const pct = (d) => { const v = R().view; return (new Date(d).getTime() - v.s) / (v.e - v.s) * 100; };
const clampPct = (x) => Math.max(0, Math.min(100, x));
function setView(s, e) {
  const d0 = dayStart().getTime(), d1 = d0 + 864e5, span = Math.max(3e5, Math.min(864e5, e - s));
  s = Math.max(d0, Math.min(d1 - span, s)); R().view = { s, e: s + span };
  renderTimeline(); renderZoom();
}
function centerOn(ms, span) { const v = R().view || { s: 0, e: 864e5 }; span = span || (v.e - v.s); setView(ms - span / 2, ms + span / 2); }
function tickStep(span) { return span > 432e5 ? 108e5 : span > 108e5 ? 36e5 : span > 36e5 ? 18e5 : span > 18e5 ? 6e5 : span > 6e5 ? 12e4 : 6e4; }
function renderTimeline() {
  const d = R().data; if (!d || !R().view) return;
  const v = R().view, remote = R().src !== "local", tr = $("#tlTrack");
  const now = Date.now(), endPct = clampPct(pct(Math.min(now, v.e)));
  const bar = (a, b, cls) => { const l = clampPct(pct(a)), r = clampPct(pct(b)); return r > l ? `<div class="tl-seg ${cls}" style="left:${l}%;width:${Math.max(0.15, r - l)}%"></div>` : ""; };
  tr.innerHTML = (remote ? (Array.isArray(d.sd_segments) ? d.sd_segments.map((s) => bar(s.start, s.end, "remote sd")).join("") : endPct > 0 ? `<div class="tl-seg remote" style="left:0;width:${endPct}%"></div>` : "") : d.segments.map((s) => bar(s.start, s.end, "")).join("")) +
    d.incidents.filter((i) => { const p = pct(i.start); return p >= 0 && p <= 100; })
      .map((i) => `<div class="tl-mk ${esc(i.level)}" data-at="${esc(i.start)}" title="${hm(new Date(i.start))} · ${esc(CAT[i.category] || i.category)}${i.summary ? " · " + esc(i.summary) : ""}" style="left:${pct(i.start)}%"></div>`).join("");
  const lanes = R().act || {}; const actBar = (a, b, cls) => { const l = clampPct(pct(a)), r = clampPct(pct(b)); return r > l || (l > 0 && l < 100) ? `<div class="act ${cls}" style="left:${l}%;width:${Math.max(0.35, r - l)}%"></div>` : ""; };
  $("#tlAct").innerHTML = `<div class="act-row m">${(lanes.mouvement || []).map(([a, b]) => actBar(a, b, "mouvement")).join("")}</div>` +
    `<div class="act-row d">${Object.entries(lanes).filter(([k]) => k !== "mouvement").flatMap(([k, xs]) => xs.map(([a, b]) => actBar(a, b, k === "personne" ? "personne" : "autre k-" + k))).join("")}</div>`;
  const step = tickStep(v.e - v.s); const first = Math.ceil(v.s / step) * step; const ticks = [];
  for (let t = first; t <= v.e; t += step) ticks.push(t);
  $("#tlHours").innerHTML = ticks.map((t) => `<span style="left:${pct(t)}%">${hm(new Date(t))}</span>`).join("");
  $("#rRange").textContent = `${hm(new Date(v.s))} – ${v.e - dayStart().getTime() >= 864e5 ? "24:00" : hm(new Date(v.e))}`;
  const mins = d.segments.reduce((a, s) => a + (new Date(s.end) - new Date(s.start)) / 60000, 0);
  const c = camById(R().cam);
  $("#rInfo").textContent = remote ? `${SRC[R().src]}${Array.isArray(d.sd_segments) ? ` · ${d.sd_segments.length} enregistrement(s) sur la carte` : ""} · ${d.incidents.length} événement(s)`
    : d.segments.length ? `${Math.round(mins)} min archivées · ${d.incidents.length} événement(s)` : `Pas d'archive SENTINEL ce jour${c && isMasked(c) ? " (confidentialité)" : ""} : choisissez « Carte SD »`;
  updateCursor();
}
function renderEvents() {
  const list = [...(R().data?.incidents || [])].sort((a, b) => new Date(a.start) - new Date(b.start));
  $("#rEvents").innerHTML = list.length ? list.map((i) => `<button class="ev-row" data-at="${esc(i.start)}" data-id="${i.id}"><span class="lvl ${esc(i.level)}"></span><b>${hms(new Date(i.start))}</b><span class="badge ${esc(i.category)}">${esc(CAT[i.category] || i.category)}</span><small>${esc(i.summary || "")}</small></button>`).join("") : '<div class="muted">Aucun événement ce jour.</div>';
}
function updateCursor() {
  const t = replayNow(); const cur = $("#tlCursor");
  if (!t || !R().view) { cur.style.display = "none"; return; }
  const p = pct(t);
  if (p < 0 || p > 100) { if (!$("#rVideo").paused || R().revT) { centerOn(t.getTime()); } cur.style.display = "none"; return; }
  cur.style.display = "block"; cur.style.left = `calc(14px + (100% - 28px) * ${p / 100})`;
  $$("#rEvents .ev-row").forEach((b) => b.classList.toggle("on", Math.abs(new Date(b.dataset.at) - t) < 30000));
}
async function remotePlay(when, keepReverse) {
  if (R().busy) return; R().busy = true;
  const v = $("#rVideo"); if (!keepReverse) stopReverse();
  $("#rEmpty").classList.remove("hidden"); $("#rEmpty").textContent = "Recherche de l'enregistrement…";
  try {
    const r = await post("api/replay/remote", { camera_id: R().cam, at: new Date(when).toISOString(), source: R().src, hevc: HEVC_OK,
                                                ha_origin: location.pathname.includes("/api/hassio_ingress/") });
    R().remote = { start: new Date(r.start).getTime(), cam: R().cam, next: r.next ? new Date(r.next) : null };
    if (R().hls) { R().hls.destroy(); R().hls = null; }
    const off = +r.offset || 0; // flux HLS de Home Assistant : il commence au début du fichier, on se place à l'instant voulu
    if (window.Hls && Hls.isSupported()) { const h = new Hls({ maxBufferLength: 120, maxMaxBufferLength: 300, startPosition: off > 1 ? off : -1 }); R().hls = h; h.loadSource(r.url); h.attachMedia(v); }
    else { v.src = r.url; if (off > 1) v.addEventListener("loadedmetadata", () => { v.currentTime = off; }, { once: true }); }
    v.dataset.src = ""; R().seg = -1;
    v.onplaying = () => $("#rEmpty").classList.add("hidden");
    // carte SD Reolink : un fichier par enregistrement, on enchaîne sur le suivant à la fin
    v.onended = () => { const n = R().remote && R().remote.next; if (n && R().src !== "local" && !R().revT) remotePlay(n); };
    v.playbackRate = R().speed; if (keepReverse) v.onloadedmetadata = () => { v.currentTime = Math.max(0, (v.duration || 60) - 1); }; else v.play().catch(() => {});
    clearInterval(R().ka); R().ka = setInterval(() => post(`api/replay/remote/keepalive?camera_id=${encodeURIComponent(R().cam)}`).catch(() => {}), 15000);
  } catch (e) { $("#rEmpty").textContent = e.message; stopReverse(); }
  finally { R().busy = false; }
}
function seekTo(when) {
  const d = R().data; if (!d) return;
  const t = new Date(when);
  if (ymd(t) !== R().day) { R().day = ymd(t); $("#rDay").value = R().day; R().view = null; return openReplay().then(() => seekTo(t)); }
  $("#rTime").value = `${pad(t.getHours())}:${pad(t.getMinutes())}:${pad(t.getSeconds())}`;
  if (R().src !== "local") return remotePlay(t);
  if (R().hls) { R().hls.destroy(); R().hls = null; }
  const k = d.segments.findIndex((s) => new Date(s.start) <= t && t <= new Date(s.end));
  if (k < 0) {
    const nxt = d.segments.findIndex((s) => new Date(s.start) > t);
    if (nxt >= 0 && new Date(d.segments[nxt].start) - t < 600000) return playSeg(nxt, 0);
    return toast("Aucune archive SENTINEL à cet instant : essayez « Carte SD »");
  }
  playSeg(k, (t - new Date(d.segments[k].start)) / 1000);
}
function playSeg(k, offset, keepPaused) {
  const s = R().data.segments[k]; if (!s) return;
  const v = $("#rVideo"); R().seg = k; R().remote = null; $("#rEmpty").classList.add("hidden");
  const go2 = () => { v.currentTime = Math.max(0, Math.min(offset || 0, (v.duration || 1e9) - 0.1)); v.playbackRate = R().speed; if (!keepPaused && !R().revT) v.play().catch(() => {}); };
  if (v.dataset.src !== s.url) { v.dataset.src = s.url; v.src = s.url; v.onloadedmetadata = go2; } else go2();
}
function replayNow() {
  const v = $("#rVideo");
  if (R().remote) return new Date(R().remote.start + v.currentTime * 1000);
  const s = R().data?.segments[R().seg]; return s ? new Date(new Date(s.start).getTime() + v.currentTime * 1000) : null;
}
/** Déplacement relatif : dans la mémoire tampon si possible, sinon nouvelle recherche. */
function seekRel(sec) {
  const v = $("#rVideo"); const now = replayNow(); if (!now) return;
  const target = v.currentTime + sec;
  if (R().remote) {
    if (R().busy) return;
    const b = v.buffered; for (let i = 0; i < b.length; i++) if (target >= b.start(i) && target <= b.end(i)) { v.currentTime = target; return; }
    // lecture arrière : on recharge la minute précédente puis on continue à reculer
    if (R().revT) return remotePlay(new Date(now.getTime() - 60000 * Math.max(1, R().speed / 2)), true);
    return remotePlay(new Date(now.getTime() + sec * 1000));
  }
  if (target >= 0 && target < (v.duration || 0) - 0.05) { v.currentTime = target; return; }
  const abs = new Date(now.getTime() + sec * 1000);
  const d = R().data; const k = d.segments.findIndex((s) => new Date(s.start) <= abs && abs <= new Date(s.end));
  if (k >= 0) return playSeg(k, (abs - new Date(d.segments[k].start)) / 1000, v.paused);
  if (sec < 0 && R().seg > 0) return playSeg(R().seg - 1, 1e9, v.paused);
}
function stopReverse() { clearInterval(R().revT); R().revT = null; $('[data-t="rev"]').classList.remove("on"); speedBadge(); }
function toggleReverse() {
  if (R().revT) return stopReverse();
  const v = $("#rVideo"); if (!replayNow()) return toast("Lancez d'abord une lecture");
  v.pause(); $('[data-t="rev"]').classList.add("on");
  R().revT = setInterval(() => seekRel(-0.25 * R().speed), 250);
  speedBadge();
}
function speedBadge() {
  const b = $("#rSpeedBadge"); const sp = R().speed; const rev = !!R().revT;
  b.classList.toggle("hidden", sp === 1 && !rev); b.textContent = `${rev ? "◀ " : ""}${sp === 0.5 ? "½" : sp}×`;
  $('[data-t="play"]').textContent = $("#rVideo").paused ? "▶" : "⏸";
}
function setSpeed(x) {
  R().speed = x; const v = $("#rVideo"); v.playbackRate = x; renderSpeed(); speedBadge();
  if (R().remote && x > 4) toast("Carte SD : au-delà de 4×, la lecture peut marquer des pauses le temps de charger");
}
function jumpEvent(dir) {
  const now = replayNow() || new Date(dir > 0 ? dayStart() : Date.now());
  const list = (R().data?.incidents || []).map((i) => new Date(i.start)).sort((a, b) => a - b);
  const t = dir > 0 ? list.find((x) => x - now > 6000) : [...list].reverse().find((x) => now - x > 6000);
  if (!t) return toast(dir > 0 ? "Pas d'événement suivant" : "Pas d'événement précédent");
  centerOn(t.getTime()); seekTo(new Date(t.getTime() - 5000));
}
function saveFrame() {
  const v = $("#rVideo"); if (!v.videoWidth) return toast("Aucune image affichée");
  const cv = document.createElement("canvas"); cv.width = v.videoWidth; cv.height = v.videoHeight; cv.getContext("2d").drawImage(v, 0, 0);
  const t = replayNow() || new Date(); const a = document.createElement("a");
  a.download = `${R().cam}_${ymd(t)}_${pad(t.getHours())}-${pad(t.getMinutes())}-${pad(t.getSeconds())}.jpg`;
  a.href = cv.toDataURL("image/jpeg", 0.92); a.click(); toast("Image enregistrée");
}
$("#rVideo").addEventListener("timeupdate", () => {
  const t = replayNow(); if (!t) return;
  $("#rClock").textContent = hms(t); $("#rDate").textContent = t.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
  updateCursor();
});
["play", "pause"].forEach((ev) => $("#rVideo").addEventListener(ev, speedBadge));
$("#rVideo").addEventListener("ended", () => { if (!R().remote && R().seg + 1 < (R().data?.segments.length || 0)) playSeg(R().seg + 1, 0); });
$("#rVideo").addEventListener("click", () => { const v = $("#rVideo"); if (R().revT) stopReverse(); v.paused ? v.play().catch(() => {}) : v.pause(); });
$("#transport").addEventListener("click", (e) => {
  const b = e.target.closest("[data-t]"); const sp = e.target.closest("[data-speed]");
  if (sp) return setSpeed(Number(sp.dataset.speed));
  if (!b) return;
  const v = $("#rVideo"); const a = b.dataset.t;
  if (a === "play") { if (R().revT) stopReverse(); if (!replayNow()) return goToInput(); v.paused ? v.play().catch(() => {}) : v.pause(); }
  if (a === "back30") seekRel(-30); if (a === "back10") seekRel(-10); if (a === "fwd10") seekRel(10); if (a === "fwd30") seekRel(30);
  if (a === "frameBack") { stopReverse(); v.pause(); seekRel(-1 / 25); }
  if (a === "frameFwd") { stopReverse(); v.pause(); seekRel(1 / 25); }
  if (a === "rev") toggleReverse();
  if (a === "prevEvt") jumpEvent(-1); if (a === "nextEvt") jumpEvent(1);
  if (a === "shot") saveFrame();
  if (a === "full") toggleFull($("#rStage"));
  if (a === "sync") return toggleSync();
  if (a === "vault") return vaultDialog();
  if (a === "dl") return vaultDialog(true);
});
// ---------------------------------------------------------------- relecture synchronisée (autres caméras en vignettes)
const SY = { cams: [], data: {}, timer: null };
async function toggleSync(force) {
  const on = force ?? !R().sync;
  R().sync = on; $('[data-t="sync"]').classList.toggle("on", on); $("#rSync").classList.toggle("hidden", !on); $("#rStage").classList.toggle("synced", on);
  clearInterval(SY.timer); SY.timer = null;
  if (!on) { $("#rSync").innerHTML = ""; return; }
  if (R().src !== "local") toast("Synchronisation : archives SENTINEL uniquement");
  await syncLoad();
  SY.timer = setInterval(syncTick, 400);
}
async function syncLoad() {
  SY.cams = (S.dash?.cameras || []).filter((c) => c.id !== R().cam).slice(0, 4);
  const day = R().day;
  $("#rSync").innerHTML = SY.cams.length ? SY.cams.map((c) => `<button class="sv" data-sv="${esc(c.id)}" title="Afficher ${esc(c.name)} en grand"><video muted playsinline preload="auto"></video><span class="svname" style="--c:${camColor(c)}"><i></i>${esc(c.name)}</span><span class="svnone">Pas d'archive</span></button>`).join("") : '<div class="svempty">Une seule caméra</div>';
  await Promise.all(SY.cams.map(async (c) => { try { SY.data[c.id + day] = await api(`api/replay?camera_id=${encodeURIComponent(c.id)}&day=${day}`); } catch { SY.data[c.id + day] = { segments: [] }; } }));
  syncTick();
}
function syncTick() {
  if (!R().sync) return;
  const main = $("#rVideo"); const t = replayNow(); const local = R().src === "local";
  SY.cams.forEach((c) => {
    const box = $(`#rSync [data-sv="${CSS.escape(c.id)}"]`); if (!box) return; const v = $("video", box);
    const segs = (SY.data[c.id + R().day] || {}).segments || [];
    const s = t && local ? segs.find((x) => new Date(x.start) <= t && t <= new Date(x.end)) : null;
    box.classList.toggle("none", !s);
    if (!s) { if (!v.paused) v.pause(); return; }
    const off = (t - new Date(s.start)) / 1000;
    if (v.dataset.src !== s.url) { v.dataset.src = s.url; v.src = s.url; v.onloadedmetadata = () => { v.currentTime = Math.min(off, (v.duration || 1e9) - 0.1); }; return; }
    if (v.readyState < 1) return;
    if (Math.abs(v.currentTime - off) > 0.7 * Math.max(1, main.playbackRate)) v.currentTime = Math.min(off, (v.duration || 1e9) - 0.1);
    v.playbackRate = main.playbackRate;
    if (main.paused || R().revT) { if (!v.paused) v.pause(); } else if (v.paused) v.play().catch(() => {});
  });
}
$("#rSync").addEventListener("click", (e) => {
  const b = e.target.closest("[data-sv]"); if (!b) return; e.stopPropagation();
  const t = replayNow(); R().cam = b.dataset.sv; $("#rCam").value = R().cam;
  loadReplay().then(() => { if (t) seekTo(t); if (R().sync) syncLoad(); });
});
$("#rZoom").addEventListener("click", (e) => { const b = e.target.closest("[data-zoom]"); if (!b) return; const t = replayNow(); const v = R().view; centerOn(t ? t.getTime() : (v.s + v.e) / 2, Number(b.dataset.zoom)); });
// frise : clic = lecture, glisser = déplacement, molette = zoom, survol = heure
(() => {
  const tl = $("#timeline"); let drag = null;
  const timeAt = (x) => { const r = $("#tlTrack").getBoundingClientRect(); const f = Math.max(0, Math.min(1, (x - r.left) / r.width)); const v = R().view; return v.s + f * (v.e - v.s); };
  tl.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, s: R().view.s, e: R().view.e, moved: false }; try { tl.setPointerCapture(e.pointerId); } catch { /* */ } });
  tl.addEventListener("pointermove", (e) => {
    const hv = $("#tlHover"); const r = tl.getBoundingClientRect();
    hv.classList.remove("hidden"); hv.style.left = `${e.clientX - r.left}px`;
    const at = timeAt(e.clientX); const sd = R().src !== "local" && Array.isArray(R().data?.sd_segments)
      ? R().data.sd_segments.find((x) => x.thumb && new Date(x.start).getTime() <= at && at <= new Date(x.end).getTime()) : null;
    hv.textContent = hms(new Date(at));
    let th = $("#tlThumb"); if (!th) { th = document.createElement("div"); th.id = "tlThumb"; th.className = "tl-thumb hidden"; document.body.appendChild(th); }
    if (sd && !drag) {
      if (th.dataset.src !== sd.thumb) { th.dataset.src = sd.thumb; th.innerHTML = `<img src="${esc(sd.thumb)}" alt="" onerror="this.parentNode.classList.add('hidden')">`; }
      th.classList.remove("hidden"); th.style.left = `${e.clientX}px`; th.style.top = `${r.top - 8}px`;
    } else th.classList.add("hidden");
    if (!drag) return;
    const dx = e.clientX - drag.x; if (Math.abs(dx) > 4) drag.moved = true;
    if (drag.moved) { const w = $("#tlTrack").getBoundingClientRect().width; const dt = -dx / w * (drag.e - drag.s); setView(drag.s + dt, drag.e + dt); }
  });
  tl.addEventListener("pointerleave", () => { $("#tlHover").classList.add("hidden"); $("#tlThumb")?.classList.add("hidden"); });
  tl.addEventListener("pointerup", (e) => {
    const d = drag; drag = null; if (!d || d.moved) return;
    const mk = e.target.closest("[data-at]");
    if (mk) return seekTo(new Date(new Date(mk.dataset.at).getTime() - 5000));
    seekTo(new Date(timeAt(e.clientX)));
  });
  tl.addEventListener("wheel", (e) => {
    e.preventDefault(); const at = timeAt(e.clientX); const v = R().view; const f = e.deltaY < 0 ? 0.7 : 1 / 0.7;
    setView(at - (at - v.s) * f, at + (v.e - at) * f);
  }, { passive: false });
})();
$("#rEvents").addEventListener("click", (e) => { const b = e.target.closest("[data-at]"); if (!b) return; const t = new Date(b.dataset.at); centerOn(t.getTime()); seekTo(new Date(t.getTime() - 5000)); });
$("#rEvents").addEventListener("dblclick", async (e) => {
  const b = e.target.closest("[data-id]"); if (!b) return;
  S.events = await api(`api/incidents?camera_id=${encodeURIComponent(R().cam)}&day=${R().day}`).catch(() => []);
  const idx = S.events.findIndex((x) => String(x.id) === b.dataset.id); if (idx >= 0) openLb(idx);
});
$("#rSrc").addEventListener("click", (e) => { const b = e.target.closest("[data-src]"); if (!b) return; R().src = b.dataset.src; R().userSrc = true; renderSrc(); renderTimeline(); const t = replayNow(); if (t) seekTo(t); });
$("#rCam").addEventListener("change", () => { const t = replayNow(); R().cam = $("#rCam").value; loadReplay().then(() => { if (t) seekTo(t); if (R().sync) syncLoad(); }); });
function goToInput() {
  const day = $("#rDay").value || ymd(new Date()); const time = $("#rTime").value || "12:00:00";
  const t = new Date(`${day}T${time.length === 5 ? time + ":00" : time}`);
  if (isNaN(t)) return toast("Date ou heure invalide");
  if (t > new Date()) return toast("Cet instant est dans le futur");
  if (day !== R().day) { R().day = day; R().view = null; return openReplay().then(() => { centerOn(t.getTime(), 36e5); seekTo(t); }); }
  centerOn(t.getTime(), Math.min(R().view.e - R().view.s, 36e5)); seekTo(t);
}
$("#rGo").addEventListener("click", goToInput);
$("#rTime").addEventListener("keydown", (e) => { if (e.key === "Enter") goToInput(); });
$("#rDay").addEventListener("change", () => { R().day = $("#rDay").value; R().view = null; openReplay(); });
const shiftDay = (n) => { const d = dayStart(); d.setDate(d.getDate() + n); if (d > new Date()) return; R().day = ymd(d); $("#rDay").value = R().day; R().view = null; openReplay(); };
$("#rPrev").addEventListener("click", () => shiftDay(-1));
$("#rNext").addEventListener("click", () => shiftDay(1));
function replayKeys(e) {
  const v = $("#rVideo"); const k = e.key;
  if (k === " " || k.toLowerCase() === "k") { if (R().revT) stopReverse(); else if (!replayNow()) goToInput(); else v.paused ? v.play().catch(() => {}) : v.pause(); return true; }
  if (k.toLowerCase() === "l") { stopReverse(); const i = SPEEDS.indexOf(R().speed); if (!v.paused && i < SPEEDS.length - 1) setSpeed(SPEEDS[i + 1]); v.play().catch(() => {}); return true; }
  if (k.toLowerCase() === "j") { if (R().revT) { const i = SPEEDS.indexOf(R().speed); if (i < SPEEDS.length - 1) setSpeed(SPEEDS[i + 1]); } else toggleReverse(); return true; }
  if (k === ",") { stopReverse(); v.pause(); seekRel(-1 / 25); return true; }
  if (k === ".") { stopReverse(); v.pause(); seekRel(1 / 25); return true; }
  if (k.toLowerCase() === "f") { toggleFull($("#rStage")); return true; }
  if (k.toLowerCase() === "m") { toggleSync(); return true; }
  if (!["ArrowLeft", "ArrowRight"].includes(k)) return false;
  if (e.shiftKey) jumpEvent(k === "ArrowRight" ? 1 : -1); else seekRel(k === "ArrowRight" ? 10 : -10);
  return true;
}

// ---------------------------------------------------------------- coffre-fort
const V = { token: sessionStorage.getItem("sentinel.vault") || "", items: [], locked: false };
const KIND = { extrait: "Extrait", detection: "Détection", image: "Image" };
const fmtSize = (b) => b > 1e9 ? (b / 1e9).toFixed(1) + " Go" : Math.max(1, Math.round(b / 1e6)) + " Mo";
const fmtDur = (s) => { s = Math.round(s || 0); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? " " + pad(s % 60) : ""}`; };
function modal(html, cls = "") {
  closeModal();
  const m = document.createElement("div"); m.className = "modal " + cls; m.id = "modal";
  m.innerHTML = `<div class="mbox">${html}</div>`;
  m.addEventListener("click", (e) => { if (e.target === m || e.target.closest("[data-mclose]")) closeModal(); });
  document.body.appendChild(m); return m;
}
function closeModal() { const m = $("#modal"); if (m) { $$("video", m).forEach((v) => v.pause()); m.remove(); } }
async function vaultApi(path, opts = {}) {
  try { return await api(path, { ...opts, headers: { ...(opts.headers || {}), "X-Vault-Token": V.token } }); }
  catch (e) {
    if (/verrouillé/i.test(e.message)) { V.token = ""; sessionStorage.removeItem("sentinel.vault"); if (await askPin()) return vaultApi(path, opts); }
    throw e;
  }
}
/** Pavé numérique du code : résout true une fois le coffre déverrouillé. */
function pinPad(box, done) {
  let code = "";
  const draw = (err) => {
    box.innerHTML = `<div class="pinpad"><div class="lockic">🔒</div><b>Coffre-fort verrouillé</b><span class="muted">Saisissez votre code</span>
      <div class="dots ${err ? "err" : ""}">${[0, 1, 2, 3, 4, 5, 6, 7].slice(0, Math.max(4, code.length)).map((i) => `<i class="${i < code.length ? "on" : ""}"></i>`).join("")}</div>
      <div class="keys">${["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "OK"].map((k) => `<button type="button" data-k="${k}" class="${k === "OK" ? "ok" : ""}">${k}</button>`).join("")}</div></div>`;
  };
  const submit = async () => {
    if (code.length < 4) return;
    try { const r = await post("api/vault/unlock", { pin: code }); V.token = r.token; sessionStorage.setItem("sentinel.vault", r.token); done(true); }
    catch (e) { code = ""; draw(true); toast(e.message); }
  };
  box.onclick = (e) => { const k = e.target.closest("[data-k]")?.dataset.k; if (!k) return; if (k === "⌫") code = code.slice(0, -1); else if (k === "OK") return submit(); else if (code.length < 8) code += k; draw(); if (code.length === 8) submit(); };
  box.onkeydown = null; draw();
  const kb = (e) => { if (!box.isConnected) return document.removeEventListener("keydown", kb); if (/^\d$/.test(e.key) && code.length < 8) { code += e.key; draw(); } else if (e.key === "Backspace") { code = code.slice(0, -1); draw(); } else if (e.key === "Enter") submit(); else return; e.preventDefault(); e.stopPropagation(); };
  document.addEventListener("keydown", kb, true);
}
function askPin() {
  return new Promise((res) => { const m = modal('<button class="tb close" data-mclose>✕</button><div class="pinbox"></div>', "small"); let ok = false; pinPad($(".pinbox", m), () => { ok = true; closeModal(); res(true); }); const obs = new MutationObserver(() => { if (!m.isConnected) { obs.disconnect(); if (!ok) res(false); } }); obs.observe(document.body, { childList: true }); });
}
async function loadVault() {
  const body = $("#vaultBody");
  try { const st = await api("api/vault/status"); V.locked = st.locked; } catch (e) { body.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  $("#vaultLock").classList.toggle("hidden", !V.locked);
  if (V.locked && !V.token) { $("#vaultSum").innerHTML = ""; body.innerHTML = '<div class="pinbox inline"></div>'; return pinPad($(".pinbox", body), () => loadVault()); }
  try { const r = await api("api/vault", { headers: { "X-Vault-Token": V.token } }); V.items = r.items; renderVault(r); }
  catch (e) { if (/verrouillé/i.test(e.message)) { V.token = ""; sessionStorage.removeItem("sentinel.vault"); return loadVault(); } body.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}
function renderVault(r) {
  $("#vaultSum").innerHTML = `<b>${r.count}</b> élément${r.count > 1 ? "s" : ""} protégé${r.count > 1 ? "s" : ""}<span class="muted"> · ${fmtSize(r.bytes)} · jamais effacés automatiquement</span>`;
  if (!V.items.length) { $("#vaultBody").innerHTML = '<div class="empty"><b>Le coffre-fort est vide</b><br>Dans <b>Relecture</b>, touchez 🔒 pour y copier un passage ; dans une <b>détection</b>, touchez « Mettre au coffre-fort ». Ces vidéos ne sont jamais purgées par la durée de conservation.</div>'; return; }
  const days = {};
  V.items.forEach((x) => { const d = new Date(x.started_at); (days[ymd(d)] = days[ymd(d)] || []).push(x); });
  $("#vaultBody").innerHTML = Object.entries(days).map(([d, xs]) => `<h3 class="vday">${((x) => x[0].toUpperCase() + x.slice(1))(new Date(d + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }))}</h3>
    <div class="vgrid">${xs.map((x) => { const c = camById(x.camera_id) || { name: x.camera_id }; const t = new Date(x.started_at); return `<button class="vcard" data-vid="${x.id}">
      <div class="vthumb" style="${x.thumb_url ? `background-image:url('${esc(x.thumb_url)}')` : ""}"><span class="badge ${x.kind === "extrait" ? "capture" : "personne"}">${esc(KIND[x.kind] || x.kind)}</span>${x.duration ? `<span class="dur chip">${fmtDur(x.duration)}</span>` : ""}<span class="vplay">${x.is_video ? "▶" : "🖼"}</span></div>
      <div class="vbody"><b>${esc(x.title || "Sans titre")}</b><small><i style="background:${camColor(c)}"></i>${esc(c.name)} · ${hm(t)}${x.ended_at && x.ended_at !== x.started_at ? " – " + hm(new Date(x.ended_at)) : ""} · ${fmtSize(x.size)}</small></div></button>`; }).join("")}</div>`).join("");
}
function openVaultItem(id) {
  const x = V.items.find((i) => i.id === id); if (!x) return;
  const c = camById(x.camera_id) || { name: x.camera_id }; const t = new Date(x.started_at);
  const dl = x.url + (x.url.includes("?") ? "&" : "?") + "download=1";
  const m = modal(`<button class="tb close" data-mclose>✕</button>
    <div class="vview"><div class="vmedia">${x.is_video ? `<video src="${esc(x.url)}" controls autoplay playsinline></video>` : `<img src="${esc(x.url)}" alt="">`}</div>
    <aside><span class="badge ${x.kind === "extrait" ? "capture" : "personne"}" style="align-self:flex-start">${esc(KIND[x.kind] || x.kind)}</span>
      <div class="meta"><span class="chip" style="--c:${camColor(c)}"><span class="lvl" style="background:var(--c)"></span>${esc(c.name)}</span><span>${t.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} · ${hms(t)}</span>${x.duration ? `<span>· ${fmtDur(x.duration)}</span>` : ""}</div>
      <label class="field"><span>Titre</span><input id="vTitle" value="${esc(x.title)}" maxlength="120"></label>
      <label class="field"><span>Note</span><textarea id="vNote" rows="3" maxlength="1000" placeholder="Contexte, plainte, assurance…">${esc(x.note || "")}</textarea></label>
      <div class="acts"><button class="btn primary" data-va="save">Enregistrer</button><a class="btn" href="${esc(dl)}" download>⬇ Télécharger</a>${x.is_video && camById(x.camera_id) ? '<button class="btn" data-va="replay">Relecture à cet instant</button>' : ""}<button class="btn danger" data-va="del">${ICON.trash} Supprimer du coffre</button></div>
    </aside></div>`, "wide");
  m.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-va]"); if (!b) return;
    if (b.dataset.va === "save") { try { await vaultApi(`api/vault/${x.id}`, { method: "PATCH", body: JSON.stringify({ title: $("#vTitle").value, note: $("#vNote").value }) }); toast("Enregistré"); closeModal(); loadVault(); } catch (er) { toast(er.message); } }
    if (b.dataset.va === "replay") { closeModal(); replayAt(x.camera_id, t); }
    if (b.dataset.va === "del") armed(b, "Touchez encore : suppression définitive", async () => { try { await vaultApi(`api/vault/${x.id}?confirm=true`, { method: "DELETE" }); toast("Supprimé du coffre-fort"); closeModal(); loadVault(); } catch (er) { toast(er.message); } }, 4000);
  });
}
function vaultDialog(download) {
  const now = replayNow();
  const base = now || new Date(`${R().day}T${($("#rTime").value || "12:00:00").padEnd(8, ":00").slice(0, 8)}`);
  const a = new Date(base.getTime() - 30000), b = new Date(Math.min(Date.now(), base.getTime() + 90000));
  const c = camById(R().cam) || { name: R().cam };
  const m = modal(`<button class="tb close" data-mclose>✕</button><form class="vform" id="vaultForm"><h2>${download ? "⬇ Exporter ce passage" : "🔒 Mettre au coffre-fort"}</h2>
    <p class="muted">${esc(c.name)} · ${dayStart().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}. Le passage est copié depuis les archives SENTINEL, sans perte de qualité : téléchargez-le en MP4 ou mettez-le au coffre-fort (jamais effacé automatiquement).${R().src !== "local" ? "<br><b>La plage doit être couverte par l'enregistrement continu de SENTINEL.</b>" : ""}</p>
    <div class="vrange"><label class="field"><span>Début</span><input type="time" step="1" name="a" value="${hms(a)}" required></label><span>→</span><label class="field"><span>Fin</span><input type="time" step="1" name="b" value="${hms(b)}" required></label></div>
    <div class="pills vquick">${[[-30, 90, "−30 s / +1 min 30"], [-60, 240, "−1 / +4 min"], [-300, 300, "± 5 min"], [-900, 900, "± 15 min"]].map(([x, y, l]) => `<button type="button" data-q="${x},${y}">${l}</button>`).join("")}</div>
    <label class="field"><span>Titre</span><input name="title" maxlength="120" placeholder="${esc(c.name)} · ${hm(base)}"></label>
    <div class="foot"><button type="button" class="btn" data-mclose>Annuler</button><button class="btn ${download ? "primary" : ""}" value="export">⬇ Télécharger le MP4</button><button class="btn ${download ? "" : "primary"}" value="vault">🔒 Coffre-fort</button></div></form>`, "small");
  const f = $("#vaultForm", m);
  m.addEventListener("click", (e) => { const q = e.target.closest("[data-q]"); if (!q) return; const [x, y] = q.dataset.q.split(",").map(Number); f.elements.a.value = hms(new Date(base.getTime() + x * 1000)); f.elements.b.value = hms(new Date(Math.min(Date.now(), base.getTime() + y * 1000))); });
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const at = (v) => new Date(`${R().day}T${v.length === 5 ? v + ":00" : v}`);
    const s0 = at(f.elements.a.value), s1 = at(f.elements.b.value);
    if (!(s1 > s0)) return toast("La fin doit être après le début");
    const btn = e.submitter && e.submitter.value ? e.submitter : $('button[value="vault"]', f); const label = btn.textContent; btn.disabled = true; btn.textContent = "Extraction…";
    try {
      if (btn.value === "export") {
        const r = await post("api/export", { camera_id: R().cam, start: s0.toISOString(), end: s1.toISOString() });
        const a = document.createElement("a"); a.href = r.url; a.download = ""; document.body.appendChild(a); a.click(); a.remove();
        closeModal(); toast(`Export prêt : ${fmtDur(r.duration)}, ${fmtSize(r.size)}`);
      } else { await vaultApi("api/vault/extract", { method: "POST", body: JSON.stringify({ camera_id: R().cam, start: s0.toISOString(), end: s1.toISOString(), title: f.elements.title.value }) }); closeModal(); toast("Passage mis au coffre-fort"); }
    } catch (er) { toast(er.message); btn.disabled = false; btn.textContent = label; }
  });
}
$("#vaultBody").addEventListener("click", (e) => { const c = e.target.closest("[data-vid]"); if (c) openVaultItem(+c.dataset.vid); });
$("#vaultLock").addEventListener("click", () => { V.token = ""; sessionStorage.removeItem("sentinel.vault"); toast("Coffre-fort verrouillé"); loadVault(); });

// ---------------------------------------------------------------- recherche des caméras (ONVIF)
const BRAND = { reolink: "Reolink", imou: "Imou", dahua: "Dahua", hikvision: "Hikvision", tapo: "TP-Link Tapo", "tp-link": "TP-Link", axis: "Axis", uniview: "Uniview", amcrest: "Amcrest", foscam: "Foscam", ezviz: "EZVIZ" };
function discoverDialog() {
  const m = modal(`<button class="tb close" data-mclose>✕</button><div class="disc"><h2>⌕ Caméras du réseau</h2>
    <p class="muted">SENTINEL interroge chaque adresse de votre réseau local (ports RTSP et ONVIF). Comptez 5 à 15 secondes.</p>
    <form class="disc-go" id="discGo"><label class="field"><span>Réseau</span><input name="subnet" placeholder="Automatique (ex. 192.168.1.0/24)" maxlength="24"></label><button class="btn primary">Lancer la recherche</button></form>
    <div id="discList"></div></div>`, "wide disc-modal");
  const list = $("#discList", m); let found = [];
  const render = () => {
    if (!found.length) { list.innerHTML = '<div class="empty">Aucune caméra trouvée. Vérifiez qu\'elle est branchée sur le même réseau, ou indiquez le réseau ci-dessus.</div>'; return; }
    list.innerHTML = `<div class="dgrid">${found.map((d, i) => `<div class="dcard ${d.known ? "known" : ""}" data-di="${i}">
      <div class="dhead"><span class="dico">📷</span><div><b>${esc(d.maker || BRAND[d.brand] || "Caméra IP")}${d.model ? " · " + esc(d.model) : ""}</b><small>${esc(d.ip)} · ports ${d.ports.join(", ")}</small></div>
        ${d.onvif ? '<span class="pill good">ONVIF</span>' : '<span class="pill">RTSP</span>'}</div>
      ${d.known ? '<div class="muted">Déjà dans SENTINEL</div>' : `<form class="dadd" data-dadd="${i}">
        <div class="form">${fld("Nom", "name", BRAND[d.brand] ? BRAND[d.brand] + " " + d.ip.split(".").pop() : "Caméra " + d.ip.split(".").pop(), {})}${fld("Identifiant de la caméra", "username", d.brand === "reolink" || d.brand === "imou" || d.brand === "dahua" || d.brand === "hikvision" ? "admin" : "", {})}${fld("Mot de passe", "password", "", { type: "password" })}
        <label class="field"><span>Enregistrement</span><select name="record_mode"><option value="continuous">Continu</option><option value="motion">Sur mouvement</option><option value="off">Désactivé</option></select></label></div>
        ${!d.onvif && !BRAND[d.brand] ? `<label class="field"><span>Marque</span><select name="brand"><option value="">Je ne sais pas</option>${Object.entries(BRAND).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></label>` : ""}
        <div class="foot"><small class="muted">${d.onvif ? "Les flux seront lus par ONVIF." : BRAND[d.brand] ? "Adresse des flux " + BRAND[d.brand] + " habituelle." : "Choisissez la marque pour l'adresse des flux."}</small><span class="spacer"></span><button class="btn primary">＋ Ajouter</button></div></form>`}</div>`).join("")}</div>`;
  };
  $("#discGo", m).addEventListener("submit", async (e) => {
    e.preventDefault(); const b = $("button", e.target); b.disabled = true; b.textContent = "Recherche…";
    list.innerHTML = '<div class="disc-wait"><span class="spin"></span>Recherche sur le réseau…</div>';
    try { const r = await post("api/discover", { subnet: e.target.elements.subnet.value.trim() }); found = r.devices || []; if (!e.target.elements.subnet.value && r.networks?.length) e.target.elements.subnet.placeholder = "Automatique : " + r.networks.join(", "); if (r.hint) toast(r.hint); render(); }
    catch (er) { list.innerHTML = `<div class="empty">${esc(er.message)}</div>`; }
    b.disabled = false; b.textContent = "Relancer la recherche";
  });
  list.addEventListener("submit", async (e) => {
    const f = e.target.closest("[data-dadd]"); if (!f) return; e.preventDefault();
    const d = found[+f.dataset.dadd]; const b = $("button.primary", f); b.disabled = true; b.textContent = "Ajout…";
    const v = Object.fromEntries(new FormData(f));
    try {
      const r = await post("api/discover/add", { ip: d.ip, name: v.name, username: v.username, password: v.password, record_mode: v.record_mode, onvif_port: d.onvif_port, brand: v.brand || d.brand, rtsp_port: d.rtsp_port });
      d.known = true; render(); toast(r.stream ? `${v.name} ajoutée · ${r.stream.width}×${r.stream.height} ${String(r.stream.codec || "").toUpperCase()}` : `${v.name} ajoutée. ${r.message}`, 6000);
      await refresh(); if (S.view === "settings") renderSettings();
    } catch (er) { toast(er.message); b.disabled = false; b.textContent = "＋ Ajouter"; }
  });
  $("#discGo", m).requestSubmit();
}

// ---------------------------------------------------------------- détection intégrée : zones, masques, lignes de passage
const DK = { zones: ["Zone", "zone"], masks: ["Masque", "mask"], lines: ["Ligne", "line"] };
function detectSummary(c) {
  const d = c.detect || { enabled: false, zones: [], masks: [], lines: [] };
  const parts = [d.zones.length ? `${d.zones.length} zone${d.zones.length > 1 ? "s" : ""}` : "toute l'image", d.masks.length ? `${d.masks.length} masque${d.masks.length > 1 ? "s" : ""}` : "", d.lines.length ? `${d.lines.length} ligne${d.lines.length > 1 ? "s" : ""} de passage` : ""].filter(Boolean).join(" · ");
  return `<div class="detsum"><span class="dot ${d.enabled ? "on" : ""}"></span><div><b>${d.enabled ? "Active" : "Désactivée"}</b><small>${d.enabled ? esc(parts) + ` · sensibilité ${d.sensitivity} %` : "Sans capteur Home Assistant : SENTINEL analyse lui-même l'image. Dessinez des zones, des masques et des lignes de passage."}</small></div><button type="button" class="btn" data-detedit>✎ Zones et lignes</button></div>`;
}
async function detectEditor(id) {
  const c = camById(id) || { id, name: id };
  let cfg; try { cfg = (await api(`api/cameras/${encodeURIComponent(id)}/detect`)).config; } catch (e) { return toast(e.message); }
  cfg = JSON.parse(JSON.stringify(cfg));
  const D = { tool: "zones", draft: [], sel: null };
  const m = modal(`<button class="tb close" data-mclose>✕</button><div class="deted">
    <div class="dleft"><div class="dtools">${Object.entries(DK).map(([k, [l]]) => `<button type="button" data-tool="${k}">${l}</button>`).join("")}<span class="dhelp" id="dHelp"></span></div>
      <div class="dstage" id="dStage"><img id="dImg" alt=""><div class="dwait" id="dWait">Image de la caméra…</div><svg id="dSvg" viewBox="0 0 1000 1000" preserveAspectRatio="none"></svg><div class="dlabels" id="dLabels"></div></div>
      <div class="dbar"><button type="button" class="btn" data-d="undo">↶ Point</button><button type="button" class="btn" data-d="close">✓ Terminer la forme</button><span class="spacer"></span><button type="button" class="btn" data-d="reload">⟳ Image</button></div></div>
    <aside class="dright"><h2>${esc(c.name)} · détection</h2>
      <label class="opt"><span><b>Détection SENTINEL</b><small>Analyse 5 images/s en basse définition, sans capteur.</small></span><input type="checkbox" id="dOn" ${cfg.enabled ? "checked" : ""}><i class="switch-ui"></i></label>
      <label class="field"><span>Sensibilité <b id="dSensV">${cfg.sensitivity} %</b></span><input type="range" id="dSens" min="0" max="100" value="${cfg.sensitivity}"></label>
      <label class="field"><span>Surface minimale <b id="dAreaV">${cfg.min_area} %</b></span><input type="range" id="dArea" min="0.5" max="20" step="0.5" value="${cfg.min_area}"></label>
      <div class="dmeter"><span>Activité</span><div class="bar"><i id="dLvl"></i><em id="dMin"></em></div><b id="dState">—</b></div>
      <div class="dlist" id="dList"></div>
      <div class="foot"><button type="button" class="btn" data-mclose>Annuler</button><button type="button" class="btn primary" data-d="save">Enregistrer</button></div>
    </aside></div>`, "wide");
  const svg = $("#dSvg", m), img = $("#dImg", m);
  const loadImg = () => { $("#dWait", m).textContent = "Image de la caméra…"; $("#dWait", m).classList.remove("hidden"); img.src = `api/cameras/${encodeURIComponent(id)}/frame.jpg?t=${Date.now()}`; };
  img.onload = () => { $("#dWait", m).classList.add("hidden"); $("#dStage", m).style.aspectRatio = `${img.naturalWidth} / ${img.naturalHeight}`; };
  img.onerror = () => { $("#dWait", m).textContent = "Image indisponible (caméra hors ligne ou vie privée) : vous pouvez dessiner quand même."; };
  loadImg();
  const P = (p) => `${p[0] * 1000},${p[1] * 1000}`;
  const HELP = { zones: "Cliquez pour poser les coins de la zone surveillée, puis « Terminer ». Sans zone, toute l'image est surveillée.", masks: "Les masques sont ignorés : arbre, route, écran, fenêtre du voisin…", lines: "Deux clics : point A puis point B. Un passage est signalé quand quelque chose traverse la ligne." };
  const draw = () => {
    $$("[data-tool]", m).forEach((b) => b.classList.toggle("on", b.dataset.tool === D.tool)); $("#dHelp", m).textContent = HELP[D.tool];
    let h = "", lab = ""; const L = (p, t, cls = "") => { lab += `<span class="${cls}${p[1] < 0.08 && !cls.startsWith("pt") ? " below" : ""}" style="left:${p[0] * 100}%;top:${p[1] * 100}%">${t}</span>`; };
    ["masks", "zones"].forEach((k) => cfg[k].forEach((z, i) => { h += `<polygon class="d${DK[k][1]} ${D.sel === k + i ? "sel" : ""}" points="${z.points.map(P).join(" ")}"/>`; L(z.points[0], esc(z.name || DK[k][0] + " " + (i + 1)), DK[k][1]); }));
    cfg.lines.forEach((l, i) => { const mx = (l.a[0] + l.b[0]) * 500, my = (l.a[1] + l.b[1]) * 500; const nx = -(l.b[1] - l.a[1]), ny = l.b[0] - l.a[0]; const n = Math.hypot(nx, ny) || 1;
      const arr = (sgn) => `<path class="darr" d="M${mx},${my} l${sgn * nx / n * 50},${sgn * ny / n * 50}"/>`;
      h += `<line class="dline ${D.sel === "lines" + i ? "sel" : ""}" x1="${l.a[0] * 1000}" y1="${l.a[1] * 1000}" x2="${l.b[0] * 1000}" y2="${l.b[1] * 1000}"/>${l.dir !== "ba" ? arr(-1) : ""}${l.dir !== "ab" ? arr(1) : ""}`; L(l.a, "A · " + esc(l.name || "Ligne " + (i + 1)), "line"); L(l.b, "B", "line"); });
    if (D.draft.length) h += `<polyline class="ddraft d${DK[D.tool][1]}" points="${D.draft.map(P).join(" ")}"/>` + D.draft.map((p, i) => { L(p, "", "pt" + (i === 0 ? " first" : "")); return ""; }).join("");
    cfg.lines.forEach((l) => { L(l.a, "", "pt end"); L(l.b, "", "pt end"); });
    svg.innerHTML = h; $("#dLabels", m).innerHTML = lab;
    const row = (k, x, i) => `<div class="drow ${D.sel === k + i ? "sel" : ""}" data-sel="${k}${i}"><i class="d${DK[k][1]}"></i><input data-name="${k},${i}" value="${esc(x.name || "")}" placeholder="${DK[k][0]} ${i + 1}" maxlength="40">${k === "lines" ? `<select data-dir="${i}"><option value="both" ${x.dir === "both" ? "selected" : ""}>A⇄B</option><option value="ab" ${x.dir === "ab" ? "selected" : ""}>Sens ①</option><option value="ba" ${x.dir === "ba" ? "selected" : ""}>Sens ②</option></select>` : ""}<button type="button" class="tb" data-ddel="${k},${i}" title="Supprimer">${ICON.trash}</button></div>`;
    const all = ["zones", "masks", "lines"].flatMap((k) => cfg[k].map((x, i) => row(k, x, i)));
    $("#dList", m).innerHTML = all.length ? all.join("") : '<p class="muted">Aucune forme : toute l\'image est surveillée.</p>';
    $("#dMin", m).style.left = Math.min(100, cfg.min_area * 2) + "%";
  };
  const finish = () => {
    if (D.tool === "lines") return;
    if (D.draft.length < 3) return toast("Au moins 3 points pour une zone ou un masque");
    if (cfg[D.tool].length >= 8) return toast("8 formes au maximum");
    cfg[D.tool].push({ name: "", points: D.draft }); D.draft = []; draw();
  };
  $("#dStage", m).addEventListener("click", (e) => {
    const r = svg.getBoundingClientRect(); const p = [+((e.clientX - r.left) / r.width).toFixed(4), +((e.clientY - r.top) / r.height).toFixed(4)];
    if (p[0] < 0 || p[0] > 1 || p[1] < 0 || p[1] > 1) return;
    if (D.tool !== "lines" && D.draft.length >= 3 && Math.hypot((p[0] - D.draft[0][0]) * r.width, (p[1] - D.draft[0][1]) * r.height) < 18) return finish();
    D.draft.push(p);
    if (D.tool === "lines" && D.draft.length === 2) { if (cfg.lines.length >= 6) toast("6 lignes au maximum"); else cfg.lines.push({ name: "", a: D.draft[0], b: D.draft[1], dir: "both" }); D.draft = []; }
    draw();
  });
  $("#dStage", m).addEventListener("dblclick", (e) => { e.preventDefault(); if (D.draft.length > 3) D.draft.pop(); finish(); });
  m.addEventListener("input", (e) => {
    if (e.target.id === "dSens") { cfg.sensitivity = +e.target.value; $("#dSensV", m).textContent = cfg.sensitivity + " %"; }
    if (e.target.id === "dArea") { cfg.min_area = +e.target.value; $("#dAreaV", m).textContent = cfg.min_area + " %"; draw(); }
    if (e.target.id === "dOn") cfg.enabled = e.target.checked;
    if (e.target.dataset.name) { const [k, i] = e.target.dataset.name.split(","); cfg[k][+i].name = e.target.value; }
    if (e.target.dataset.dir) { cfg.lines[+e.target.dataset.dir].dir = e.target.value; draw(); }
  });
  m.addEventListener("click", async (e) => {
    const t = e.target.closest("[data-tool]"); if (t) { D.tool = t.dataset.tool; D.draft = []; return draw(); }
    const dl = e.target.closest("[data-ddel]"); if (dl) { const [k, i] = dl.dataset.ddel.split(","); cfg[k].splice(+i, 1); D.sel = null; return draw(); }
    const sl = e.target.closest("[data-sel]"); if (sl && !e.target.closest("input,select")) { D.sel = D.sel === sl.dataset.sel ? null : sl.dataset.sel; return draw(); }
    const b = e.target.closest("[data-d]"); if (!b) return;
    if (b.dataset.d === "undo") { D.draft.pop(); draw(); }
    if (b.dataset.d === "close") finish();
    if (b.dataset.d === "reload") loadImg();
    if (b.dataset.d === "save") {
      if (D.draft.length >= 3 && D.tool !== "lines") finish();
      b.disabled = true;
      try { const r = await api(`api/cameras/${encodeURIComponent(id)}/detect`, { method: "PUT", body: JSON.stringify(cfg) }); if (c.detect !== undefined) c.detect = r.config; toast(cfg.enabled ? "Détection enregistrée et active" : "Détection enregistrée"); closeModal(); await refresh(); renderSettings(); }
      catch (er) { toast(er.message); b.disabled = false; }
    }
  });
  draw();
  const poll = async () => {
    if (!m.isConnected) return;
    try { const st = (await api(`api/cameras/${encodeURIComponent(id)}/detect`)).status;
      $("#dLvl", m).style.width = Math.min(100, st.level * 2) + "%"; $("#dLvl", m).classList.toggle("hot", st.active);
      $("#dState", m).textContent = !st.running ? (cfg.enabled ? "Démarrage…" : "Arrêtée") : st.active ? "Mouvement" : "Calme";
    } catch { /* ignoré */ }
    setTimeout(poll, 1000);
  };
  poll();
}

// ---------------------------------------------------------------- maintenance
async function loadMaintenance() {
  const cams = S.dash?.cameras || [];
  const grid = $("#maintGrid");
  grid.innerHTML = cams.map((c) => `<div class="panel" data-mcam="${esc(c.id)}"><h3 style="color:${camColor(c)}">${esc(c.name)}</h3><div class="muted">Chargement…</div></div>`).join("");
  cams.forEach(async (c) => {
    const box = $(`[data-mcam="${CSS.escape(c.id)}"]`);
    try {
      const m = await api(`api/cameras/${encodeURIComponent(c.id)}/maintenance`);
      const codec = m.codec ? (/264/.test(m.codec) ? ["good", "H.264"] : /hevc|265/.test(m.codec) ? ["warn", "H.265"] : ["", m.codec]) : ["", "à vérifier"];
      box.innerHTML = `<h3 style="color:${camColor(c)}">${esc(c.name)}</h3>
        <div class="row"><span class="k">État</span><span class="pill ${m.online === false ? "bad" : m.online ? "good" : ""}">${m.online == null ? (c.configured ? "Configurée" : "Non configurée") : m.online ? "En ligne · " + esc(m.status) : "Hors ligne"}</span></div>
        <div class="row"><span class="k">Carte SD</span><div class="bar ${m.storage_alert ? "alert" : ""}"><i style="width:${m.storage_percent ?? 0}%"></i></div><span>${m.storage_percent == null ? "—" : Math.round(m.storage_percent) + " %"}${m.storage_alert ? " ⚠" : ""}</span></div>
        <div class="row"><span class="k">Codec du flux HD</span><span class="pill ${codec[0]}">${esc(codec[1])}</span></div>
        <div class="row"><span class="k">Flux SD</span><span>${esc(m.sub_codec || "—")}</span></div>
        <div class="row"><span class="k">Enregistrement continu</span><span class="pill ${m.recording ? "good" : ""}">${m.recording ? "Actif" : "Arrêté"}</span></div>
        <div class="row"><span class="k">Vie privée</span><span>${m.masked ? "Masquée" : "Visible"}</span></div>
        <div class="foot"><button class="btn" data-maint="probe">Vérifier le codec</button>${m.time_sync ? '<button class="btn" data-maint="time_sync">Synchroniser l\'heure</button>' : ""}${m.reboot ? '<button class="btn danger" data-maint="reboot">Redémarrer</button>' : ""}</div>`;
    } catch (e) { box.innerHTML = `<h3>${esc(c.name)}</h3><div class="muted">${esc(e.message)}</div>`; }
  });
  try {
    const s = await api("api/status");
    const gb = (b) => (b / 1e9).toFixed(1) + " Go";
    $("#serverInfo").innerHTML = `
      <div class="row"><span class="k">Version</span><span>${esc(s.version)}</span></div>
      <div class="row"><span class="k">Home Assistant</span><span class="pill ${s.home_assistant ? "good" : "bad"}">${s.home_assistant ? "Connecté" : "Non connecté"}</span></div>
      <div class="row"><span class="k">FFmpeg</span><span class="pill ${s.ffmpeg ? "good" : "bad"}">${s.ffmpeg ? "Disponible" : "Absent"}</span></div>
      <div class="row"><span class="k">Flux en direct</span><span>${s.live_count}</span></div>
      <div class="row"><span class="k">Enregistrements actifs</span><span>${s.recording_count}</span></div>
      <div class="row"><span class="k">Stockage${s.disk.label ? ` · ${esc(s.disk.label)}` : ""}</span><div class="bar ${s.disk.percent > 90 ? "alert" : ""}"><i style="width:${s.disk.percent}%"></i></div><span>${gb(s.disk.free)} libres</span></div>
      <div class="row"><span class="k">Usure du SSD</span>${s.disk_wear == null ? "<span>—</span>" : `<div class="bar ${s.disk_wear >= 80 ? "alert" : ""}"><i style="width:${Math.min(100, s.disk_wear)}%"></i></div><span>${Math.round(s.disk_wear)} %${s.disk_wear >= 80 ? " ⚠" : ""}</span>`}</div>
      <div class="row"><span class="k">Segments archivés</span><span>${s.archive_count}</span></div>`;
    const j = await api("api/journal?limit=150");
    $("#journal").innerHTML = j.map((x) => `<div><time>${new Date(x.created_at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</time><span>${esc(x.message)}</span></div>`).join("") || '<div class="muted">Journal vide.</div>';
  } catch (e) { toast(e.message); }
}
$("#maintGrid").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-maint]"); if (!b) return;
  const id = b.closest("[data-mcam]").dataset.mcam; const a = b.dataset.maint;
  const run = async () => {
    b.disabled = true;
    try { const r = await post(`api/cameras/${encodeURIComponent(id)}/maintenance/${a}${a === "reboot" ? "?confirm=true" : ""}`); toast(a === "probe" ? `Flux HD : ${r.codec.toUpperCase()} ${r.width}×${r.height}` : a === "reboot" ? "Redémarrage demandé" : "Heure synchronisée"); } catch (er) { toast(er.message); }
    b.disabled = false; if (a === "probe") loadMaintenance();
  };
  if (a === "reboot") return armed(b, "Touchez encore", run); run();
});

// ---------------------------------------------------------------- réglages (guidés)
const SETUP = { devices: null, pickers: null, go2rtc: null, test: {} };
async function loadSettings() {
  try { S.settings = await api("api/settings"); } catch (e) { return toast(e.message); }
  $$("#settingsTabs button").forEach((b) => b.classList.toggle("on", b.dataset.stab === S.stab));
  renderSettings();
  if (S.dash?.home_assistant) {
    const [d, p, g] = await Promise.all([api("api/setup/devices").catch(() => []), api("api/setup/pickers").catch(() => null), api("api/setup/go2rtc").catch(() => null)]);
    SETUP.devices = d; SETUP.pickers = p; SETUP.go2rtc = g; renderSettings();
  }
}
$("#settingsTabs").addEventListener("click", (e) => { const b = e.target.closest("[data-stab]"); if (!b) return; S.stab = b.dataset.stab; $$("#settingsTabs button").forEach((x) => x.classList.toggle("on", x === b)); renderSettings(); });
const fld = (label, name, value, o = {}) => `<label class="field ${o.full ? "full" : ""}"><span>${label}</span>${o.area ? `<textarea name="${name}" rows="${o.rows || 2}" placeholder="${esc(o.ph || "")}">${esc(value)}</textarea>` : `<input name="${name}" value="${esc(value ?? "")}" type="${o.type || "text"}" placeholder="${esc(o.ph || "")}" ${o.attrs || ""} autocomplete="off">`}${o.hint ? `<small class="hint">${o.hint}</small>` : ""}</label>`;
const hidden = (name, value) => `<input type="hidden" name="${name}" value="${esc(value ?? "")}">`;
const toggle = (title, desc, name, on) => `<label class="opt"><span><b>${title}</b><small>${desc}</small></span><input type="checkbox" name="${name}" ${on ? "checked" : ""}><i class="switch-ui"></i></label>`;
function single(label, name, value, items, hint) {
  const known = (items || []).some((x) => x.entity_id === value);
  return `<label class="field"><span>${label}</span><select name="${name}"><option value="">— Aucun —</option>${value && !known ? `<option value="${esc(value)}" selected>${esc(value)}</option>` : ""}${(items || []).map((x) => `<option value="${esc(x.entity_id)}" ${x.entity_id === value ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>${hint ? `<small class="hint">${hint}</small>` : ""}</label>`;
}
function multi(label, name, values, items, hint) {
  const all = [...(items || [])]; (values || []).forEach((v) => { if (!all.some((x) => x.entity_id === v)) all.push({ entity_id: v, name: v }); });
  return `<div class="field full"><span>${label}</span><div class="choices" data-multi="${name}">${all.length ? all.map((x) => `<label class="choice"><input type="checkbox" value="${esc(x.entity_id)}" ${(values || []).includes(x.entity_id) ? "checked" : ""}><span>${esc(x.name)}${x.state && !/^\d{4}-/.test(x.state) ? `<em>${esc(stateLabel(x.state))}</em>` : ""}</span></label>`).join("") : '<span class="muted">Rien trouvé dans Home Assistant.</span>'}</div>${hint ? `<small class="hint">${hint}</small>` : ""}</div>`;
}
const radios = (name, value, opts) => `<div class="radios">${opts.map(([v, t, d]) => `<label class="radio ${v === value ? "on" : ""}"><input type="radio" name="${name}" value="${v}" ${v === value ? "checked" : ""}><b>${t}</b><small>${d}</small></label>`).join("")}</div>`;
const stateLabel = (s) => ({ home: "à la maison", not_home: "absent", on: "allumé", off: "éteint", unknown: "inconnu", unavailable: "indisponible", disarmed: "désarmée", playing: "en lecture", idle: "inactif" }[s] || s);
const step = (n, title, desc) => `<div class="step"><span class="num">${n}</span><div><h4>${title}</h4>${desc ? `<p>${desc}</p>` : ""}</div></div>`;

function capsHtml(m) {
  const caps = [["ptz", "Orientation", m && Object.values(m.ptz || {}).every(Boolean)], ["presets", "Positions", m?.presets], ["privacy", "Confidentialité", m?.privacy], ["motion", "Mouvement", m?.motion], ["siren", "Sirène", m?.siren], ["night_vision", "Vision nocturne", m?.night_vision], ["storage", "Carte SD", m?.storage], ["reboot", "Redémarrage", m?.reboot], ["time_sync", "Heure", m?.time_sync]];
  return caps.map(([, l, ok]) => `<span class="cap ${ok ? "ok" : ""}">${ok ? "✓" : "–"} ${l}</span>`).join("") + `<span class="cap ${m?.switches?.length ? "ok" : ""}">${m?.switches?.length || 0} réglages</span>`;
}
function streamSel(label, name, value, suggested) {
  const names = SETUP.go2rtc?.streams || [];
  const opts = [...new Set([...(value ? [value] : []), ...names])];
  return `<label class="field"><span>${label}</span><select name="${name}"><option value="">— Aucun (lecture plus lente) —</option>${opts.map((n) => `<option value="${esc(n)}" ${n === value ? "selected" : ""}>${esc(n)}${!value && n === suggested ? " (suggéré)" : ""}</option>`).join("")}</select><small class="hint">Image instantanée et une seule connexion à la caméra.</small></label>`;
}
function cameraForm(c, i) {
  const t = SETUP.test[c.id];
  const devs = SETUP.devices || [];
  const cur = devs.find((d) => d.keyword === c.ha.prefix) || null;
  const status = t ? (t.ok ? ["good", "Connectée"] : ["bad", "Pas de connexion"]) : c.configured ? (c.codec ? ["good", "Connectée"] : ["", "Configurée"]) : ["warn", "À configurer"];
  const haOk = S.dash?.home_assistant;
  return `<form class="panel cam-form" data-camform="${esc(c.id)}" style="--c:${camColor(c, i)}">
    <div class="head"><h2><i></i>${esc(c.name)}</h2><div class="pills"><span class="pill ${status[0]}">${status[1]}</span>${c.codec ? `<span class="pill">${esc(c.codec.toUpperCase())}${c.sub_codec ? " · SD " + esc(c.sub_codec.toUpperCase()) : ""}</span>` : ""}</div></div>

    ${step(1, "Connexion à la caméra", c.brand === "reolink" ? "Caméra Reolink : si elle passe par go2rtc (étape 2), le mot de passe n'est utile que dans go2rtc.yaml ; sinon c'est celui de la caméra dans l'appli Reolink." : "L'adresse IP se trouve dans l'appli Imou (Appareil → Paramètres → Infos réseau). Le mot de passe est le <b>code de sécurité</b> à 6 caractères imprimé sous la caméra.")}
    <div class="form">
      ${fld("Nom", "name", c.name)}${fld("Pièce", "location", c.location, { ph: "Salon, terrasse…" })}
      ${fld("Adresse IP", "ip", c.ip, { ph: "192.168.1.50" })}
      ${fld(c.brand === "reolink" ? "Mot de passe" : "Code de sécurité", "password", "", { type: "password", ph: c.password_configured ? "•••••• (enregistré)" : "ABC123", attrs: 'autocomplete="new-password"' })}
    </div>
    <details class="adv"><summary>Réglages avancés de connexion</summary><div class="form">
      ${fld("Identifiant", "username", c.username || "admin", { hint: "admin sur les caméras Imou et Reolink" })}${fld("Port RTSP", "port", c.port || 554, { type: "number", hint: "554 (et non 37777, réservé à l'appli Imou)" })}${hidden("ha.brand", c.ha.brand || "")}
      ${fld("Flux principal (HD)", "rtsp_path", c.rtsp_path, { full: true })}${fld("Sous-flux (SD)", "sub_path", c.sub_path, { full: true, hint: "Laissez vide pour utiliser le flux HD partout." })}
    </div></details>
    <div class="testline">${t ? `<span class="pill ${t.ok ? "good" : "bad"}">${t.ok ? "✓" : "✕"}</span><span>${esc(t.msg)}</span>` : '<span class="muted">Enregistrez puis testez la connexion.</span>'}<span class="spacer"></span><button type="button" class="btn" data-test>Tester la connexion</button></div>

    ${step(2, "Pilotage depuis Home Assistant", "Choisissez la caméra correspondante (Imou ou Reolink) : orientation, positions, confidentialité, détection et réglages sont associés automatiquement.")}
    ${haOk ? `<div class="form"><label class="field full"><span>Caméra dans Home Assistant</span><select data-device><option value="">— Aucune —</option>${devs.map((d) => `<option value="${esc(d.id)}" ${cur && cur.id === d.id ? "selected" : ""}>${esc(d.name)}${d.brand === "reolink" ? " · Reolink" : ""}${d.camera_guess === c.id && !cur ? " (suggérée)" : ""}</option>`).join("")}</select></label></div>
      <div class="caps">${capsHtml(c.ha.prefix ? c.ha : null)}</div>` : '<div class="empty">Home Assistant n\'est pas connecté à SENTINEL : redémarrez l\'application, puis revenez ici.</div>'}
    <div class="form" style="margin-top:14px">
      ${streamSel("Flux temps réel HD (go2rtc)", "go2rtc_hd", c.go2rtc?.hd, SETUP.go2rtc?.cameras?.[c.id]?.hd)}
      ${streamSel("Flux temps réel léger (go2rtc)", "go2rtc_sd", c.go2rtc?.sd, SETUP.go2rtc?.cameras?.[c.id]?.sd)}

    </div>
    <details class="adv"><summary>Modifier les entités une par une</summary><div class="form">
      ${fld("Mot-clé", "ha.prefix", c.ha.prefix)}${fld("Mouvement", "ha.motion", c.ha.motion)}${fld("Confidentialité", "ha.privacy", c.ha.privacy)}
      ${fld("PTZ haut", "ha.ptz.up", c.ha.ptz.up)}${fld("PTZ bas", "ha.ptz.down", c.ha.ptz.down)}${fld("PTZ gauche", "ha.ptz.left", c.ha.ptz.left)}${fld("PTZ droite", "ha.ptz.right", c.ha.ptz.right)}
      ${fld("Positions", "ha.presets", c.ha.presets)}${fld("Vision nocturne", "ha.night_vision", c.ha.night_vision)}${fld("Carte SD", "ha.storage", c.ha.storage)}${fld("État", "ha.status", c.ha.status)}
      ${fld("Redémarrer", "ha.reboot", c.ha.reboot)}${fld("Heure", "ha.time_sync", c.ha.time_sync)}${fld("Sirène", "ha.siren", c.ha.siren || "")}${fld("Arrêt PTZ (Reolink)", "ha.ptz_stop", c.ha.ptz_stop || "")}${fld("Point de garde (Reolink)", "ha.guard", c.ha.guard || "")}${fld("Réglages affichés", "ha.switches", list(c.ha.switches), { full: true, area: true })}
    </div></details>

    ${step(3, "Options", "")}
    <div class="opts">
      ${toggle("Caméra active", "Affichée en direct et surveillée.", "enabled", c.enabled)}
            ${toggle("Image instantanée", "Garde le flux léger ouvert pour un affichage immédiat.", "preload_sd", c.preload_sd)}

    </div>
    <div class="sub">Enregistrement</div>
    ${radios("record_mode", c.record_mode || (c.auto_record ? "continuous" : "off"), [["continuous", "Continu", "24 h/24, relecture de n'importe quel instant."], ["motion", "Sur mouvement", "Seulement autour des détections : beaucoup moins de place."], ["off", "Désactivé", "Pas d'archive (les détections gardent leur clip)."]])}
    <div class="sub">Détection de mouvement SENTINEL</div>
    ${detectSummary(c)}
    <div class="form" style="margin-top:12px">${fld("Ce que voit la caméra d'habitude (aide l'analyse IA)", "decor", c.decor, { full: true, area: true, ph: "Ex. canapé gris, baie vitrée sur la terrasse, chat roux" })}${fld("Couleur", "color", c.color || camColor(c, i), { type: "color" })}</div>
    <div class="foot"><button type="button" class="btn danger" data-delcam>Supprimer</button><span class="spacer"></span><button class="btn primary">Enregistrer</button></div>
  </form>`;
}
function renderSettings() {
  const s = S.settings; const cams = S.dash?.cameras || []; const body = $("#settingsBody"); const P = SETUP.pickers || {};
  const haOk = S.dash?.home_assistant;
  const banner = haOk ? `<div class="assist"><div><b>Configuration automatique</b><span>SENTINEL associe vos caméras Imou et Reolink et remplit les réglages depuis Home Assistant. Vous pourrez tout ajuster ensuite.</span></div><button class="btn primary" data-autoconf>✦ Tout configurer</button></div>`
    : `<div class="assist warn"><div><b>Home Assistant non connecté</b><span>Redémarrez l'application SENTINEL (Paramètres → Applications → SENTINEL → Redémarrer) pour activer le pilotage, les détections et l'IA.</span></div></div>`;
  if (S.stab === "cameras") {
    body.innerHTML = banner + cams.map(cameraForm).join("") + `<div class="panel findcam"><div><b>Trouver les caméras du réseau</b><small>Recherche ONVIF et RTSP sur votre réseau local, puis ajout en quelques clics : SENTINEL lit lui-même l'adresse des flux.</small></div><button type="button" class="btn primary" data-discover>⌕ Rechercher</button></div><form class="panel" id="addCam"><div class="sub" style="margin-top:0">Ajouter une caméra à la main</div><div class="form">${fld("Identifiant court", "id", "", { ph: "garage", hint: "minuscules, sans espace" })}${fld("Nom", "name", "", { ph: "Garage" })}</div><div class="foot"><button class="btn primary">Ajouter</button></div></form>`;
    return;
  }
  const a = s.analysis, p = s.presence, n = s.notify, tv = s.tv, pv = s.privacy;
  let html = "";
  if (S.stab === "detection") html = `${step(1, "Quand analyser une détection avec l'IA ?", "")}
      ${radios("analysis.mode", a.mode, [["absence_or_night", "Absence, nuit ou alarme", "Recommandé : pas d'analyse quand vous êtes là en journée."], ["always", "Toujours", "Chaque mouvement est décrit par l'IA."], ["off", "Jamais", "Seulement avec « Réanalyser »."]])}
      ${multi("Moteurs IA (le premier coché est utilisé, les suivants servent de secours)", "analysis.engines", a.engines, P.engines)}
      ${step(2, "Quand vous prévenir ?", "")}
      ${radios("notify.mode", n.mode, [["absence_night_alert", "Absence, nuit ou alerte", "Recommandé."], ["always", "À chaque détection", "Beaucoup de notifications."], ["off", "Jamais", ""]])}
      ${multi("Téléphones à notifier", "notify.services", n.services, P.notify)}
      ${step(3, "Clips", "")}
      ${radios("clip_quality", s.clip_quality || "hd", [["hd", "Clips en HD", "Pleine définition (recommandé)."], ["sd", "Clips légers", "Moins de stockage, image moins nette."]])}
      <div class="form">${fld("Durée d'un clip (secondes)", "clip_seconds", s.clip_seconds, { type: "number" })}${fld("Regrouper les mouvements espacés de moins de (secondes)", "incident_gap_seconds", s.incident_gap_seconds, { type: "number" })}${fld("Images envoyées à l'IA", "analysis.images", a.images, { type: "number", attrs: 'min="1" max="5"' })}</div>`;
  if (S.stab === "home") html = `${step(1, "Qui habite ici ?", "Sert à savoir si la maison est vide.")}
      ${multi("Occupants", "presence.people", p.people, P.people)}
      <div class="form">${single("Mode invités", "presence.guest_entity", p.guest_entity, P.guest, "Allumé = accès limité au direct.")}${single("Alarme", "presence.alarm_entity", p.alarm_entity, P.alarm)}</div>


      ${step(2, "Raccourcis de la vue Direct", "")}
      <div class="field full">${hidden("shortcuts", list(s.shortcuts))}<div class="taglist" id="scTags">${s.shortcuts.map((e) => `<span class="tag">${esc((P.shortcuts || []).find((x) => x.entity_id === e)?.name || (S.dash?.shortcuts || []).find((x) => x.entity_id === e)?.name || e)}<button type="button" data-untag="${esc(e)}">✕</button></span>`).join("") || '<span class="muted">Aucun raccourci.</span>'}</div>
      <div style="display:flex;gap:8px;margin-top:8px"><select id="scAdd" style="flex:1"><option value="">Ajouter un raccourci…</option>${(P.shortcuts || []).filter((x) => !s.shortcuts.includes(x.entity_id)).map((x) => `<option value="${esc(x.entity_id)}">${esc(x.name)}</option>`).join("")}</select></div></div>`;
  if (S.stab === "automations") {
    if (!S.autos) { api("api/automations").then((r) => { S.autos = r; if (S.stab === "automations") renderSettings(); }).catch((e) => { S.autos = { ha: [], err: e.message }; renderSettings(); }); }
    const A = S.autos || { ha: [] }; const au = s.automations || { detection: true, night_reset: false };
    const dups = (roles) => (A.ha || []).filter((x) => roles.includes(x.role));
    const dupHtml = (roles, active) => { const xs = dups(roles); if (!S.autos) return '<div class="muted autoline">Recherche des automatisations Home Assistant…</div>';
      if (!xs.length) return `<div class="muted autoline">${active ? "✓ SENTINEL s'en charge : aucune automatisation à créer dans Home Assistant." : "Activez « Assurée par SENTINEL » : rien à créer dans Home Assistant."}</div>`;
      const on = xs.filter((x) => x.on && x.role !== "clips");
      return `<div class="hadups"><div class="hadh"><b>Dans Home Assistant</b>${active && on.length ? `<button type="button" class="btn danger" data-hapause="${roles.join(",")}">${on.length > 1 ? `Mettre en pause les ${on.length} en double` : "Mettre en pause le doublon"}</button>` : ""}</div>
        ${active && on.length ? `<div class="assist warn"><div><b>Doublon</b><span>SENTINEL et Home Assistant feraient la même chose : mettez en pause la version Home Assistant.</span></div></div>` : ""}
        ${xs.map((x) => `<div class="harow"><span class="pill ${x.on ? "good" : ""}">${x.on ? "Active" : "En pause"}</span><span class="han">${esc(x.name)}${x.role === "clips" ? '<small>clips utilisés par d\'autres cartes : à garder si besoin</small>' : ""}</span><button type="button" class="btn" data-hatoggle="${esc(x.entity_id)}" data-enable="${x.on ? "" : "1"}">${x.on ? "Mettre en pause" : "Réactiver"}</button></div>`).join("")}</div>`; };
    const amode = { always: "à chaque détection", absence_or_night: "en absence, la nuit ou alarme armée", off: "jamais" }[s.analysis.mode];
    const nmode = { always: "à chaque détection", absence_night_alert: "en absence, la nuit ou sur alerte", off: "jamais" }[s.notify.mode];
    html = `<div class="autocard vigcard">${step("🛡", "Mode vigilance", "À la maison mais en alerte : les caméras restent actives même si vous êtes là, chaque détection est analysée par l'IA et vous êtes notifié à chaque fois. Aussi disponible d'un toucher dans Direct (bouton Vigilance).")}
        <div class="opts">${toggle("Vigilance active", "Désactivez-la quand vous n'en avez plus besoin : la vie privée reprend alors son cours normal.", "vigilance", !!s.vigilance)}</div></div>
      <p class="muted">SENTINEL peut assurer lui-même ces automatismes, avec vos réglages. Si la même automatisation existe dans Home Assistant, mettez-la en pause pour éviter les doublons (elle reste réactivable ici).</p>
      <div class="autocard">${step("📷", "Détection, analyse IA et notification", `Sur chaque mouvement : images et clip, analyse IA ${esc(amode)}, notification ${esc(nmode)}.`)}
        <div class="opts">${toggle("Assurée par SENTINEL", "Analyse et notification des détections des caméras.", "automations.detection", au.detection)}</div>
        <div class="foot" style="justify-content:flex-start;margin-top:10px"><button type="button" class="btn" data-stabgo="detection">Régler l'IA et les notifications</button></div>
        ${dupHtml(["detection", "clips"], au.detection)}</div>
      <div class="autocard">${step("🌅", "Fin du mode nuit au lever du soleil", "Remet l'interrupteur « mode nuit caméra » à off quand le soleil se lève.")}
        <div class="opts">${toggle("Assurée par SENTINEL", "Au lever du soleil, le mode nuit caméra se désactive.", "automations.night_reset", au.night_reset)}</div>
        <div class="form" style="margin-top:12px">${single("Interrupteur « mode nuit caméra »", "privacy.night_entity", pv.night_entity, P.guest, "Allumé = caméras actives la nuit, même si vous êtes là.")}</div>
        ${!pv.night_entity ? `<div class="assist" style="margin-top:12px"><div><b>Pas encore d'interrupteur ?</b><span>SENTINEL peut le créer dans Home Assistant (une entrée « Mode nuit caméra »), à placer ensuite sur votre tableau de bord ou dans une automatisation.</span></div><button type="button" class="btn primary" data-mknight>Créer l'interrupteur</button></div>` : ""}
        ${dupHtml(["night_reset"], au.night_reset)}</div>
      <div class="autocard">${step("🙈", "Vie privée", "Masque les caméras quand vous êtes là ; les réactive en absence, la nuit quand tout le monde dort, ou en mode nuit caméra.")}
        <div class="opts">${toggle("Assurée par SENTINEL", "Vie privée automatique des caméras choisies.", "privacy.auto", pv.auto)}${toggle("Veille de nuit", "Tout le monde est là, téléphones en charge, soleil couché, TV éteinte : les caméras surveillent.", "privacy.night_watch", pv.night_watch)}</div>
        <div class="sub">Masquer quand…</div>
        ${radios("privacy.when", pv.when || "all", [["any", "Quelqu'un est à la maison", "Un occupant ou des invités suffisent."], ["all", "Tout le monde est à la maison", "Tous les occupants présents."]])}
        ${multi("Caméras concernées", "privacy.cameras", pv.cameras, cams.map((c) => ({ entity_id: c.id, name: c.name })))}
        ${multi("Charge des téléphones (veille de nuit)", "privacy.phones", pv.phones, P.phones)}
        <div class="form">${single("TV (veille de nuit)", "tv.media_player", s.tv.media_player, P.media_player)}${fld("TV éteinte depuis au moins (minutes)", "privacy.tv_off_minutes", pv.tv_off_minutes, { type: "number" })}</div>
        <p class="muted" style="margin:10px 0 0;font-size:12px">Les occupants se choisissent dans « Maison et raccourcis ». Le mode nuit caméra est l'interrupteur choisi plus haut.</p>
        ${dupHtml(["privacy"], pv.auto)}</div>`;
  }
  if (S.stab === "storage") {
    if (!S.stor) api("api/storage").then((x) => { S.stor = x; if (S.stab === "storage") renderSettings(); }).catch(() => { S.stor = { folders: [] }; });
    const X = S.stor || { folders: [], remote: {} }; const st = s.storage || { remote: {} }; const rm = st.remote || {};
    const gb = (b) => (b / 1e9).toFixed(b > 1e11 ? 0 : 1) + " Go";
    const folders = [["", "— choisir —"], ...X.folders.map((f) => [f, f])];
    if (st.path && !X.folders.includes(st.path)) folders.push([st.path, st.path]);
    const target = X.target || st.target || (st.path ? "folder" : "auto");
    const kindTxt = { usb: "Disque USB", pi_sd: "Carte SD du Raspberry Pi", folder: "Dossier / partage réseau", local: "Disque de Home Assistant", camera_sd: "Cartes SD des caméras" };
    const usb = X.usb || [];
    const now = X.kind ? `<div class="assist ${X.kind === "camera_sd" || X.fallback ? "warn" : ""}" style="margin:0 0 12px"><div><b>En service : ${esc(X.label || kindTxt[X.kind] || "")}</b><span>${
      X.kind === "camera_sd" ? `${esc(X.reason || "")} : enregistrement continu en pause, rien n'est écrit sur le disque de Home Assistant (les cartes SD des caméras, elles, continuent). Les détections et le coffre-fort restent gardés.`
      : `${esc(X.root)}${X.disk ? ` · ${gb(X.disk.free)} libres sur ${gb(X.disk.total)} · rotation sous ${gb(X.disk.min_free)} libres` : ""}${X.reason ? ` · ${esc(X.reason)}` : ""}`}</span></div></div>` : "";
    const probs = (X.usb_problems || []).filter((d, i, all) => all.findIndex((e) => e.disk === d.disk) === i);
    const probRows = probs.map((d) => `<div class="testline"><span class="pill bad">!</span><span><b>Disque USB ${esc(d.disk)}</b>${d.size ? ` · ${gb(d.size)}` : ""}${d.fs ? ` · ${esc(d.fs)}` : ""} · ${esc(d.error)}</span><span class="spacer"></span><button type="button" class="btn" data-usbformat="${esc(d.disk)}" ${X.formatting ? "disabled" : ""}>${X.formatting ? "Formatage…" : "Préparer pour SENTINEL (efface tout)"}</button></div>`).join("");
    const sdRows = (X.sd || []).map((d) => `<div class="testline"><span class="pill ${d.overwrite ? "good" : d.overwrite === false ? "bad" : ""}">${d.overwrite ? "✓" : d.overwrite === false ? "✕" : "?"}</span><span><b>${esc(d.name)}</b> · ${esc(d.message)}</span></div>`).join("");
    html = `${step(1, "Où enregistrer", "En automatique : le disque dur USB branché sur Home Assistant en priorité, sinon la carte SD insérée dans le Raspberry Pi (montée par SENTINEL), sinon le secours choisi. Dans tous les cas, les plus anciennes vidéos sont écrasées quand le support est presque plein.")}
      ${now}
      ${probRows}
      ${radios("storage.target", target, [["auto", "Automatique", `${usb.length ? `Disque USB : ${usb.map((d) => `${esc(d.label)} (${gb(d.free)} libres)`).join(", ")}` : "Aucun disque USB"} · ${X.pi_sd?.device && !X.pi_sd.error ? `carte SD du Pi : ${esc(X.pi_sd.label || X.pi_sd.device)}` : "carte SD du Pi : " + esc(X.pi_sd?.error || "non utilisée")}`], ["folder", "Dossier choisi", "Partage réseau (NAS en SMB/NFS) ajouté dans Home Assistant, usage « Média »."], ["local", "Disque de Home Assistant", "Déconseillé : partage le disque du système (20 % toujours gardés libres)."]])}
      <div class="sub">Ni disque USB ni carte SD dans le Pi</div>
      ${radios("storage.fallback", st.fallback || "camera_sd", [["camera_sd", "Pause", "Rien sur le disque de Home Assistant ; les caméras gardent leur propre carte SD."], ["local", "Disque de Home Assistant", "Avec rotation, 20 % toujours gardés libres."]])}
      <div class="form" style="margin-top:12px"><label class="field"><span>Dossier (mode « Dossier choisi »)</span><select name="storage.path">${folders.map(([v, l]) => `<option value="${esc(v)}" ${v === (st.path || "") ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
        ${fld("Garder les enregistrements (jours)", "retention_days", s.retention_days, { type: "number", attrs: 'min="0" max="365"', hint: "0 = jusqu'à ce que le disque soit plein" })}
        ${fld("Espace libre minimum (%)", "storage.min_free_percent", st.min_free_percent ?? 10, { type: "number", attrs: 'min="3" max="50"', hint: "En dessous, les plus anciennes vidéos sont écrasées" })}
        ${fld("Garder les détections et clips (jours)", "incident_retention_days", s.incident_retention_days, { type: "number", attrs: 'min="1" max="365"' })}</div>
      ${X.rotation?.last ? `<p class="muted" style="margin:10px 0 0;font-size:12px">Dernière rotation ${esc(ago(X.rotation.last))} · ${X.rotation.removed} vidéo(s) écrasée(s) depuis le démarrage.</p>` : ""}
      ${step(2, "Enregistrement sur mouvement", "Pour les caméras réglées « Sur mouvement » (Réglages → Caméras) : secondes gardées autour de chaque détection.")}
      <div class="form">${fld("Secondes avant", "storage.motion_pre", st.motion_pre ?? 10, { type: "number", attrs: 'min="0" max="120"' })}${fld("Secondes après", "storage.motion_post", st.motion_post ?? 30, { type: "number", attrs: 'min="5" max="600"' })}</div>
      ${step(3, "Copie distante", "Une copie hors de la maison, en cas de vol ou de panne : S3 (Amazon, Backblaze, Wasabi, MinIO…) ou SFTP (NAS, serveur).")}
      ${radios("storage.remote.type", rm.type || "none", [["none", "Aucune", "Tout reste dans la maison."], ["s3", "S3", "Adresse du bucket : https://s3.eu-west-3.amazonaws.com/mon-bucket/dossier"], ["sftp", "SFTP", "Adresse : sftp://nas.local/volume1/sentinel"]])}
      <div class="form remote-fields">${fld("Adresse", "storage.remote.url", rm.url, { full: true, ph: "https://… ou sftp://…" })}
        ${fld("Identifiant (clé d'accès S3)", "storage.remote.username", rm.username)}${fld("Mot de passe (clé secrète S3)", "storage.remote.password", "", { type: "password", ph: rm.password_configured ? "•••••• (enregistré)" : "", attrs: 'autocomplete="new-password"' })}
        ${fld("Région S3", "storage.remote.region", rm.region || "us-east-1")}${fld("Garder la copie distante (jours)", "storage.remote.retention_days", rm.retention_days ?? 30, { type: "number", attrs: 'min="1" max="3650"' })}</div>
      <div class="sub">Que copier ?</div>
      ${radios("storage.remote.what", rm.what || "events", [["events", "Détections et coffre-fort", "Clips, images et vidéos protégées : peu de données."], ["all", "Tout", "Aussi l'enregistrement continu : prévoir une bonne connexion."]])}
      <div class="testline">${X.remote?.last_error ? `<span class="pill bad">✕</span><span>${esc(X.remote.last_error)}</span>` : X.remote?.last_ok ? `<span class="pill good">✓</span><span>Dernière copie ${esc(ago(X.remote.last_ok))} · ${X.remote.count || 0} fichier(s) copiés${X.remote.pending ? ` · ${X.remote.pending} en attente` : ""}</span>` : '<span class="muted">Enregistrez, puis testez la destination.</span>'}<span class="spacer"></span><button type="button" class="btn" data-rtest>Tester</button><button type="button" class="btn" data-rsync>Copier maintenant</button></div>
      ${step(4, "Carte SD des caméras", "Les cartes SD servent de secours et de relecture. SENTINEL vérifie toutes les 6 h que les caméras Reolink écrasent les plus anciens enregistrements quand la carte est pleine (adresse et identifiants de la caméra nécessaires).")}
      <div class="opts">${toggle("Écrasement automatique des cartes SD", "Activé sur la caméra si besoin, par son API locale.", "storage.sd_overwrite", st.sd_overwrite !== false)}</div>
      ${sdRows}<div class="testline"><span class="spacer"></span><button type="button" class="btn" data-sdcheck>Vérifier maintenant</button></div>
      <div class="form">${fld("Alerte carte SD au-delà de (%)", "sd_alert_percent", s.sd_alert_percent, { type: "number", attrs: 'min="50" max="100"' })}</div>
      ${step(5, "Relais go2rtc", "Enregistrement, clips et analyses passent par go2rtc de Home Assistant : une seule connexion à chaque caméra.")}
      <div class="opts">${toggle("Utiliser le relais go2rtc", "Recommandé avec les caméras qui acceptent peu de connexions.", "go2rtc.restream", s.go2rtc.restream)}</div>
      <div class="form" style="margin-top:12px">${fld("Adresse du relais", "go2rtc.rtsp_base", s.go2rtc.rtsp_base)}</div>`;
  }
  body.innerHTML = banner + `<form class="panel" id="globalForm">${html}<div class="foot"><button class="btn primary">Enregistrer</button></div></form>`;
  if (S.stab === "storage") renderVaultPinForm(body);
}
async function renderVaultPinForm(body) {
  let st = { locked: false, count: 0, bytes: 0 }; try { st = await api("api/vault/status"); } catch { /* */ }
  const f = document.createElement("form"); f.className = "panel"; f.id = "vaultPinForm"; f.style.marginTop = "16px";
  f.innerHTML = `${step("🔒", "Code du coffre-fort", `${st.count} élément(s) · ${fmtSize(st.bytes)}. Les vidéos du coffre-fort ne sont jamais purgées. ${st.locked ? "Un code protège actuellement le coffre." : "Aucun code : le coffre s'ouvre directement."}`)}
    <div class="form">${st.locked ? fld("Code actuel", "current", "", { type: "password", attrs: 'inputmode="numeric" pattern="[0-9]*" autocomplete="off"' }) : ""}
    ${fld(st.locked ? "Nouveau code (vide = retirer le code)" : "Nouveau code", "pin", "", { type: "password", attrs: 'inputmode="numeric" pattern="[0-9]{4,8}" autocomplete="new-password"', hint: "4 à 8 chiffres" })}
    ${fld("Confirmer", "pin2", "", { type: "password", attrs: 'inputmode="numeric" pattern="[0-9]*" autocomplete="new-password"' })}</div>
    <div class="foot"><button class="btn primary">${st.locked ? "Changer le code" : "Protéger par un code"}</button></div>`;
  body.appendChild(f);
}
function setPath(o, path, v) { const k = path.split("."); let x = o; while (k.length > 1) { const p = k.shift(); x[p] = x[p] || {}; x = x[p]; } x[k[0]] = v; }
const LISTS = new Set(["shortcuts", "ha.switches"]);
const NUMS = new Set(["storage.min_free_percent", "storage.motion_pre", "storage.motion_post", "storage.remote.retention_days", "port", "nvr_channel", "nvr.port", "analysis.images", "incident_gap_seconds", "clip_seconds", "retention_days", "incident_retention_days", "sd_alert_percent", "privacy.tv_off_minutes"]);
function formData(f) {
  const out = {};
  $$("input,select,textarea", f).forEach((el) => {
    if (!el.name || el.closest("[data-multi]") || (el.type === "radio" && !el.checked)) return;
    let v = el.type === "checkbox" ? el.checked : el.value;
    if (LISTS.has(el.name)) v = splitList(v); else if (NUMS.has(el.name)) v = Number(v);
    setPath(out, el.name, v);
  });
  $$("[data-multi]", f).forEach((g) => setPath(out, g.dataset.multi, $$("input:checked", g).map((x) => x.value)));
  return out;
}
const list = (v) => (v || []).join(", ");
const splitList = (v) => String(v || "").split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
const REOLINK_PATHS = ["/h264Preview_01_main", "/h264Preview_01_sub"];
function applyMapping(f, m) {
  ["prefix", "brand", "motion", "privacy", "presets", "night_vision", "storage", "status", "reboot", "time_sync", "siren", "ptz_stop", "guard"].forEach((k) => { if (f.elements["ha." + k]) f.elements["ha." + k].value = m[k] || ""; });
  if (m.brand === "reolink" && /realmonitor/.test(f.elements.rtsp_path.value || "/cam/realmonitor")) { f.elements.rtsp_path.value = REOLINK_PATHS[0]; f.elements.sub_path.value = REOLINK_PATHS[1]; }
  ["up", "down", "left", "right"].forEach((k) => { f.elements["ha.ptz." + k].value = (m.ptz || {})[k] || ""; });
  f.elements["ha.switches"].value = (m.switches || []).join(", ");
  const caps = $(".caps", f); if (caps) caps.innerHTML = capsHtml(m.prefix ? m : null);
}
async function saveCamera(f) { return api(`api/cameras/${encodeURIComponent(f.dataset.camform)}`, { method: "PUT", body: JSON.stringify(formData(f)) }); }
async function testCamera(id, btn) {
  if (btn) { btn.disabled = true; btn.textContent = "Test en cours…"; }
  try { const r = await post(`api/cameras/${encodeURIComponent(id)}/test`); SETUP.test[id] = { ok: true, msg: `Image reçue : ${String(r.codec).toUpperCase()} ${r.width}×${r.height}${r.sub ? ` · flux léger ${r.sub.width}×${r.sub.height}` : ""}` }; }
  catch (er) { SETUP.test[id] = { ok: false, msg: er.message }; }
  await refresh(); renderSettings();
}
$("#settingsBody").addEventListener("change", (e) => {
  const f = e.target.closest("[data-camform]");
  if (f && e.target.matches("[data-device]")) {
    const d = (SETUP.devices || []).find((x) => x.id === e.target.value);
    applyMapping(f, d ? d.mapping : { ptz: {}, switches: [] });
    toast(d ? `${d.name} associée — pensez à enregistrer` : "Association retirée");
  }
  if (e.target.matches('input[type="radio"]')) $$(`input[name="${e.target.name}"]`).forEach((r) => r.closest(".radio").classList.toggle("on", r.checked));
  if (e.target.id === "scAdd" && e.target.value) {
    const h = $('input[name="shortcuts"]'); const cur = splitList(h.value); cur.push(e.target.value); h.value = cur.join(", ");
    S.settings.shortcuts = cur; renderSettings();
  }
});
$("#settingsBody").addEventListener("submit", async (e) => {
  e.preventDefault(); const f = e.target;
  try {
    if (f.id === "addCam") { const d = formData(f); await post("api/cameras", d); toast("Caméra ajoutée"); await refresh(); return renderSettings(); }
    if (f.dataset.camform) { await saveCamera(f); toast("Caméra enregistrée"); S.controls = {}; await refresh(); return testCamera(f.dataset.camform); }
    if (f.id === "vaultPinForm") {
      const pin = f.elements.pin.value; if (pin !== f.elements.pin2.value) return toast("Les deux codes ne correspondent pas");
      if (pin && !/^\d{4,8}$/.test(pin)) return toast("Le code doit faire 4 à 8 chiffres");
      await post("api/vault/pin", { current: f.elements.current?.value || "", pin }); V.token = ""; sessionStorage.removeItem("sentinel.vault");
      toast(pin ? "Code du coffre-fort enregistré" : "Code du coffre-fort retiré"); return renderSettings();
    }
    if (f.id === "globalForm") { const r = await api("api/settings", { method: "PUT", body: JSON.stringify(formData(f)) }); S.settings = r.settings; toast("Réglages enregistrés"); S.autos = null; S.stor = null; refresh(); renderSettings(); }
  } catch (er) { toast(er.message); }
});
$("#settingsBody").addEventListener("click", async (e) => {
  const rt = e.target.closest("[data-rtest]");
  const uf = e.target.closest("[data-usbformat]");
  if (uf) {
    const disk = uf.dataset.usbformat;
    const c = prompt(`Tout le contenu du disque USB ${disk} sera effacé définitivement, puis le disque sera formaté pour SENTINEL (ext4).\n\nTapez EFFACER pour confirmer :`);
    if ((c || "").trim().toUpperCase() !== "EFFACER") { toast("Formatage annulé"); return; }
    uf.disabled = true; uf.textContent = "Formatage…";
    try { const r = await post("api/storage/format", { disk, confirm: "EFFACER" }); toast(r.message, 5000); } catch (er) { toast(er.message, 6000); }
    S.stor = null; renderSettings(); return;
  }
  if (rt) { const f = $("#globalForm"); const d = formData(f).storage?.remote || {}; rt.disabled = true; rt.textContent = "Test…"; try { const r = await post("api/storage/test", d); toast(r.message); } catch (er) { toast(er.message); } rt.disabled = false; rt.textContent = "Tester"; return; }
  const sdc = e.target.closest("[data-sdcheck]");
  if (sdc) { sdc.disabled = true; sdc.textContent = "Vérification…"; try { const r = await post("api/storage/sd-check"); S.stor = { ...(S.stor || {}), sd: r.sd }; toast(r.sd.length ? "Cartes SD vérifiées" : "Aucune caméra Reolink"); renderSettings(); } catch (er) { toast(er.message); sdc.disabled = false; sdc.textContent = "Vérifier maintenant"; } return; }
  if (e.target.closest("[data-rsync]")) { try { await post("api/storage/sync"); toast("Copie lancée"); setTimeout(() => { S.stor = null; renderSettings(); }, 4000); } catch (er) { toast(er.message); } return; }
  const mk = e.target.closest("[data-mknight]");
  if (mk) {
    const h = haHass(); if (!h) return toast("Ouvrez SENTINEL depuis Home Assistant pour créer l'interrupteur");
    mk.disabled = true;
    try {
      const r = await h.callWS({ type: "input_boolean/create", name: "Mode nuit caméra", icon: "mdi:weather-night" });
      const ent = "input_boolean." + (r.id || "mode_nuit_camera");
      const saved = await api("api/settings", { method: "PUT", body: JSON.stringify({ privacy: { night_entity: ent }, automations: { night_reset: true } }) });
      S.settings = saved.settings; SETUP.pickers = await api("api/setup/pickers").catch(() => SETUP.pickers); toast("Interrupteur « Mode nuit caméra » créé et associé"); renderSettings();
    } catch (er) { toast(er.message || "Création impossible (compte administrateur requis)"); mk.disabled = false; }
    return;
  }
  const sg = e.target.closest("[data-stabgo]"); if (sg) { S.stab = sg.dataset.stabgo; $$("#settingsTabs button").forEach((x) => x.classList.toggle("on", x.dataset.stab === S.stab)); return renderSettings(); }
  const hp = e.target.closest("[data-hapause]"); const ht = e.target.closest("[data-hatoggle]");
  if (hp || ht) {
    const roles = hp ? hp.dataset.hapause.split(",") : null;
    const ids = hp ? (S.autos?.ha || []).filter((x) => roles.includes(x.role) && x.on && x.role !== "clips").map((x) => x.entity_id) : [ht.dataset.hatoggle];
    const enable = ht ? !!ht.dataset.enable : false;
    const run = async () => { try { const r = await post("api/automations/ha", { entity_ids: ids, enable }); toast(`${r.count} automatisation(s) ${enable ? "réactivée(s)" : "mise(s) en pause"} dans Home Assistant`); } catch (er) { toast(er.message); } S.autos = null; renderSettings(); };
    if (!enable) return armed(hp || ht, "Touchez encore pour mettre en pause", run);
    return run();
  }
  const un = e.target.closest("[data-untag]");
  if (un) { S.settings.shortcuts = S.settings.shortcuts.filter((x) => x !== un.dataset.untag); return renderSettings(); }
  if (e.target.closest("[data-autoconf]")) return autoConfigure(e.target.closest("[data-autoconf]"));
  if (e.target.closest("[data-discover]")) return discoverDialog();
  const f = e.target.closest("[data-camform]"); if (!f) return;
  const id = f.dataset.camform;
  const tb = e.target.closest("[data-test]");
  if (tb) { try { await saveCamera(f); } catch (er) { SETUP.test[id] = { ok: false, msg: er.message }; return renderSettings(); } return testCamera(id, tb); }
  if (e.target.closest("[data-detedit]")) return detectEditor(id);
  const del = e.target.closest("[data-delcam]");
  if (del) armed(del, "Touchez encore : supprimer", async () => { try { await api(`api/cameras/${encodeURIComponent(id)}?confirm=true`, { method: "DELETE" }); toast("Caméra supprimée"); await refresh(); renderSettings(); } catch (er) { toast(er.message); } });
});
async function autoConfigure(btn) {
  btn.disabled = true; btn.textContent = "Configuration…";
  const done = [];
  try {
    const sug = await api("api/setup/suggest");
    const cur = S.settings;
    const fill = (a, b) => (a && a.length ? a : b);
    const patch = {
      analysis: { engines: fill(cur.analysis.engines.filter((e) => (SETUP.pickers?.engines || []).some((x) => x.entity_id === e)), sug.analysis.engines) },
      presence: { people: fill(cur.presence.people, sug.presence.people), guest_entity: cur.presence.guest_entity || sug.presence.guest_entity, alarm_entity: cur.presence.alarm_entity || sug.presence.alarm_entity },
      notify: { services: fill(cur.notify.services, sug.notify.services) },
      tv: { media_player: cur.tv.media_player || sug.tv.media_player, remote: cur.tv.remote || sug.tv.remote },
    };
    S.settings = (await api("api/settings", { method: "PUT", body: JSON.stringify(patch) })).settings;
    done.push("réglages de la maison et de l'IA");
    for (const c of S.dash.cameras) {
      const d = (SETUP.devices || []).find((x) => x.camera_guess === c.id);
      const g = SETUP.go2rtc?.cameras?.[c.id] || {};
      const needG = (!c.go2rtc?.hd && g.hd) || (!c.go2rtc?.sd && g.sd);
      if (!d && !needG) continue;
      const reo = d?.brand === "reolink" && /realmonitor/.test(c.rtsp_path || "/cam/realmonitor");
      const body = { go2rtc_hd: c.go2rtc?.hd || g.hd || "", go2rtc_sd: c.go2rtc?.sd || g.sd || "", nvr_channel: reo ? 0 : c.nvr_channel || 0, name: c.name, location: c.location || "", ip: c.ip, port: c.port === 37777 ? 554 : c.port, username: c.username || "admin", password: "", rtsp_path: reo ? REOLINK_PATHS[0] : c.rtsp_path, sub_path: reo ? REOLINK_PATHS[1] : c.sub_path, enabled: c.enabled, auto_record: c.auto_record, preload_sd: c.preload_sd, color: c.color || "", decor: c.decor || "", ha: d ? d.mapping : c.ha };
      await api(`api/cameras/${encodeURIComponent(c.id)}`, { method: "PUT", body: JSON.stringify(body) });
      done.push(`${c.name}${d ? " ↔ " + d.name : ""}${needG ? " (temps réel)" : ""}`);
    }
    toast("Configuré : " + done.join(", "));
  } catch (er) { toast(er.message); }
  S.controls = {}; await refresh(); await loadSettings();
}

// ---------------------------------------------------------------- en-tête, clavier, cycle de vie
document.addEventListener("click", (e) => {
  const n = e.target.closest("[data-view]"); if (n && !n.closest(".tile")) go(n.dataset.view);
  if (e.target.closest("[data-goto-settings]")) { S.stab = "cameras"; go("settings"); }
  const lay = e.target.closest("[data-layout]"); if (lay) setLayout(lay.dataset.layout);
  const q = e.target.closest("[data-quality]"); if (q) { S.quality = q.dataset.quality; localStorage.setItem("sentinel.quality", S.quality); renderFilter(); for (const t of S.tiles.values()) t.q = null; updateLive(); }
  const f = e.target.closest("[data-filter]"); if (f) { S.filter = f.dataset.filter; S.solo = false; if (f.dataset.filter !== "all") S.sel = f.dataset.filter; localStorage.setItem("sentinel.filter", S.filter); renderFilter(); renderLive(); }
});
$("#tvBtn").addEventListener("click", showTv);
function setLayout(l) {
  S.wall = l === "wall"; S.solo = l === "solo";
  localStorage.setItem("sentinel.solo", S.solo ? "1" : ""); localStorage.setItem("sentinel.wall", S.wall ? "1" : "");
  if (S.wall && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
  if (!S.wall && document.fullscreenElement) document.exitFullscreen().catch(() => {});
  renderLive();
}
$("#wallExit").addEventListener("click", () => setLayout("grid"));
setInterval(() => { const c = $("#wallClock"); if (c) c.textContent = hms(new Date()); }, 1000);
// thème : sombre, clair ou automatique (selon le système)
const THEMES = ["dark", "light", "auto"];
const THEME_LABEL = { dark: "Thème sombre", light: "Thème clair", auto: "Thème automatique (selon l'appareil)" };
function applyTheme(t) {
  S.theme = THEMES.includes(t) ? t : "dark"; localStorage.setItem("sentinel.theme", S.theme);
  const light = S.theme === "light" || (S.theme === "auto" && window.matchMedia && matchMedia("(prefers-color-scheme: light)").matches);
  document.body.classList.toggle("light", light);
  $("#themeBtn").title = THEME_LABEL[S.theme] + " · toucher pour changer";
  $("#themeBtn").innerHTML = S.theme === "light" ? '<svg viewBox="0 0 24 24"><path d="M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm-1-6h2v3h-2zm0 19h2v3h-2zM1 11h3v2H1zm19 0h3v2h-3zM4.2 5.6l1.4-1.4 2.1 2.1-1.4 1.4zm12.1 12.1 1.4-1.4 2.1 2.1-1.4 1.4zM4.2 18.4l2.1-2.1 1.4 1.4-2.1 2.1zM16.3 6.3l2.1-2.1 1.4 1.4-2.1 2.1z"/></svg>'
    : S.theme === "auto" ? '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 2v16a8 8 0 0 0 0-16z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9z"/></svg>';
}
applyTheme(localStorage.getItem("sentinel.theme") || "dark");
if (window.matchMedia) matchMedia("(prefers-color-scheme: light)").addEventListener?.("change", () => { if (S.theme === "auto") applyTheme("auto"); });
$("#themeBtn").addEventListener("click", async () => {
  const t = THEMES[(THEMES.indexOf(S.theme) + 1) % THEMES.length]; applyTheme(t); toast(THEME_LABEL[t]);
  try { await api("api/settings", { method: "PUT", body: JSON.stringify({ theme: t }) }); } catch { /* préférence gardée sur cet appareil */ }
});
async function setVigilance(on) {
  try { await post("api/vigilance", { on }); toast(on ? "Mode vigilance activé : notification à chaque détection" : "Mode vigilance désactivé"); if (S.settings) S.settings.vigilance = on; await refresh(); if (S.view === "settings") renderSettings(); }
  catch (e) { toast(e.message); }
}
$("#vigBtn").addEventListener("click", () => setVigilance(!S.dash?.vigilance));
$("#vigBar").addEventListener("click", (e) => { if (e.target.closest("[data-vig]")) setVigilance(false); });
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || inField(e)) return;
  if ($("#modal")) { if (e.key === "Escape") closeModal(); return; }
  if (S.lb >= 0) { if (e.key === "Escape") closeLb(); if (e.key === "ArrowRight" && S.lb < S.events.length - 1) { S.lb++; S.lbImg = 0; renderLb(); } if (e.key === "ArrowLeft" && S.lb > 0) { S.lb--; S.lbImg = 0; renderLb(); } return; }
  if (S.view === "replay" && replayKeys(e)) return e.preventDefault();
  const nav = { d: "live", e: "events", r: "replay", c: "vault", m: "maintenance" }[e.key.toLowerCase()];
  if (nav && !S.guest) { e.preventDefault(); go(nav); return; }
  if (S.view !== "live") return;
  const cams = shownCams(); const id = S.sel || cams[0]?.id; const t = id && S.tiles.get(id); const c = id && camById(id);
  if (!t) return;
  let done = true;
  if (e.key === "Escape" && S.wall) setLayout("grid");
  else if (e.key.toLowerCase() === "w") setLayout(S.wall ? "grid" : "wall");
  else if (e.key === "Escape" && S.solo) { S.solo = false; localStorage.setItem("sentinel.solo", ""); renderLive(); }
  else if (c.ptz && { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" }[e.key]) ptz(c.id, { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" }[e.key]);
  else if (e.key === "+" || e.key === "=") zoomCenter(t, 1.4);
  else if (e.key === "-") zoomCenter(t, 1 / 1.4);
  else if (e.key === "0") resetZoom(t);
  else if (e.key.toLowerCase() === "v" && c.ptz) setAim(t, !t.aim);
  else if (e.key.toLowerCase() === "f") toggleFull(t.el);
  else done = false;
  if (done) e.preventDefault();
});
document.addEventListener("visibilitychange", () => { if (document.hidden) { if (S.view === "live") stopAllStreams(); } else if (S.view === "live") renderLive(); });
setInterval(() => { $("#clock").textContent = hm(new Date()); }, 1000);
$("#clock").textContent = hm(new Date());
setInterval(() => { if (!document.hidden) refresh(); }, 3000);
setInterval(() => { if (S.view === "live" && S.sel && !haHass() && !document.hidden) loadControls(S.sel); }, 10000);
window.addEventListener("beforeunload", () => { if (S.sel) localStorage.setItem("sentinel.sel", S.sel); });
refresh();

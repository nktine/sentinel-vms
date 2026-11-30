/* SENTINEL VMS 0.4.0 – interface web (direct, événements, relecture, maintenance, réglages). */
"use strict";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const PALETTE = ["#5ff0ff", "#34d399", "#a78bfa", "#fbbf24", "#f472b6", "#60a5fa"];
const CAT = { personne: "Personne", animal: "Animal", vehicule: "Véhicule", livraison: "Livraison", mouvement: "Mouvement", capture: "Capture", manuel: "Manuel", autre: "Autre" };
const LEVEL = { info: "Info", attention: "Attention", alerte: "Alerte" };
const NV = { off: "Désactivée", on: "Activée", auto: "Auto", smart: "Intelligente", intelligent: "Intelligente", color: "Couleur", colorful: "Couleur", fullcolor: "Couleur", full_color: "Couleur", infrared: "Infrarouge", ir: "Infrarouge", black_white: "Noir & blanc" };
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
  focus: null, dash: null, tiles: new Map(), controls: {}, events: [], lb: -1, lbMode: "image", lbImg: 0,
  settings: null, stab: "cameras", replay: { cam: "", day: "", data: null, seg: -1 }, guest: false,
};

// ---------------------------------------------------------------- outils
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const hms = (d) => `${hm(d)}:${pad(d.getSeconds())}`;
function ago(t) { const s = Math.max(0, (Date.now() - new Date(t).getTime()) / 1000); if (s < 60) return "à l'instant"; if (s < 3600) return `il y a ${Math.round(s / 60)} min`; if (s < 86400) return `il y a ${Math.round(s / 3600)} h`; return `il y a ${Math.round(s / 86400)} j`; }
function dur(a, b) { const s = Math.max(0, Math.round((new Date(b) - new Date(a)) / 1000)); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${pad(s % 60)}`; }
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2800); }
async function api(path, opts = {}) {
  const r = await fetch(path, { ...opts, headers: { "Content-Type": "application/json", ...(opts.headers || {}) } });
  let d = {}; try { d = await r.json(); } catch { /* vide */ }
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
const TITLES = { live: "Direct", events: "Événements", replay: "Relecture", maintenance: "Maintenance", settings: "Réglages" };
function go(view) {
  if (S.guest && view !== "live") view = "live";
  S.view = view;
  $$(".view").forEach((v) => v.classList.toggle("hidden", v.id !== "view-" + view));
  $$(".nav").forEach((n) => n.classList.toggle("active", n.dataset.view === view));
  $("#heading").textContent = TITLES[view];
  $("#livePill").classList.toggle("hidden", view !== "live");
  $("#qualitySeg").classList.toggle("hidden", view !== "live");
  $("#camFilter").classList.toggle("hidden", view !== "live");
  if (view !== "live") stopAllStreams(); else renderLive();
  if (view === "events") loadEvents();
  if (view === "replay") openReplay();
  if (view === "maintenance") loadMaintenance();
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
    $("#tvBtn").classList.toggle("hidden", !d.tv);
    renderFilter();
    if (S.view === "live") { first ? renderLive() : updateLive(); renderRecent(); renderShortcuts(); }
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
  if (S.focus) return cams.filter((c) => c.id === S.focus);
  return S.filter === "all" ? cams : cams.filter((c) => c.id === S.filter);
}
function wantedQuality(single) { return S.quality === "auto" ? (single ? "hd" : "sd") : S.quality; }

// ---------------------------------------------------------------- direct : tuiles
function renderLive() {
  if (!S.dash) return;
  const cams = shownCams();
  const single = cams.length === 1;
  const box = $("#mosaic");
  // retirer les tuiles qui ne sont plus affichées
  for (const [id, t] of S.tiles) if (!cams.find((c) => c.id === id)) { destroyTile(t); S.tiles.delete(id); }
  box.className = "mosaic" + (single ? " single" : "");
  box.innerHTML = "";
  if (!cams.length) { box.innerHTML = '<div class="empty">Aucune caméra. Ajoutez-en une dans Réglages.</div>'; return; }
  let host = box;
  if (S.focus) {
    const wrap = document.createElement("div"); wrap.className = "focus";
    const side = document.createElement("div"); side.className = "side"; side.id = "side";
    box.appendChild(wrap); wrap.appendChild(document.createElement("div")); wrap.appendChild(side);
    host = wrap.firstChild;
  }
  cams.forEach((c) => {
    let t = S.tiles.get(c.id);
    if (!t) { t = buildTile(c); S.tiles.set(c.id, t); }
    host.appendChild(t.el);
    t.single = single;
    syncTile(t, c);
  });
  if (S.focus) renderSide();
}

function buildTile(c) {
  const el = document.createElement("div");
  el.className = "tile"; el.dataset.cam = c.id;
  el.innerHTML = `
    <div class="vid"><video muted autoplay playsinline></video></div>
    <div class="cross hidden"></div>
    <div class="ov tl"><span class="chip"><span class="ld"></span><b class="nm"></b></span><span class="chip q"></span></div>
    <div class="ov tr"><span class="chip mot"><i></i><span></span></span><button class="tb" data-act="focus" title="Agrandir">${ICON.expand}</button></div>
    <div class="ov ml tools">
      <button class="tb" data-act="aim" title="Viser : touchez un point de l'image (V)">${ICON.aim}</button>
      <button class="tb" data-act="zin" title="Zoom avant (+)">${ICON.zin}</button>
      <button class="tb" data-act="zout" title="Zoom arrière (−)">${ICON.zout}</button>
      <button class="tb hidden" data-act="zreset" title="Zoom 1× (0)"><span class="zoomlbl">1×</span></button>
    </div>
    <div class="ov mr presets"></div>
    <div class="ov br">
      <button class="tb owner" data-act="shot" title="Capture">${ICON.shot}</button>
      <button class="tb owner" data-act="rec" title="Enregistrer 30 s">${ICON.rec}</button>
      <button class="tb owner" data-act="replay" title="Relecture à l'instant">${ICON.replay}</button>
      <button class="tb" data-act="full" title="Plein écran (F)">${ICON.full}</button>
    </div>
    <div class="state hidden"></div>`;
  const t = { el, cam: c.id, video: $("video", el), hls: null, q: null, z: { s: 1, x: 0, y: 0 }, aim: false, ka: null, starting: false };
  el.addEventListener("click", (e) => onTileClick(e, t));
  bindGestures(t);
  return t;
}

function syncTile(t, c) {
  const el = t.el;
  const i = S.dash.cameras.findIndex((x) => x.id === c.id);
  el.style.setProperty("--c", camColor(c, i));
  $(".nm", el).textContent = c.name;
  $('[data-act="focus"]', el).innerHTML = S.focus ? ICON.shrink : ICON.expand;
  $('[data-act="focus"]', el).title = S.focus ? "Revenir à la mosaïque (Échap)" : "Agrandir";
  $('[data-act="aim"]', el).classList.toggle("hidden", !c.ptz);
  // mouvement
  const m = c.motion; const mot = $(".mot", el);
  mot.classList.toggle("hidden", !m);
  if (m) { mot.classList.toggle("on", m.on); $("span", mot).textContent = m.on ? "Mouvement" : ago(m.last_changed); mot.title = m.on ? "Mouvement en cours" : "Dernier mouvement"; }
  el.classList.toggle("motion", !!(m && m.on));
  // état
  const st = $(".state", el);
  let msg = "";
  if (!c.configured || !c.enabled) msg = `${ICON.cam}<b>${esc(c.name)} n'est pas configurée</b><span>Renseignez son adresse et ses identifiants.</span><button class="btn owner" data-act="configure">Configurer</button>`;
  else if (c.masked) msg = `${ICON.eyeoff}<b>Mode vie privée actif</b><span>L'image n'est ni affichée ni analysée.</span><button class="btn primary owner" data-act="reveal">${ICON.eye} Afficher l'image</button>`;
  el.classList.toggle("blocked", !!msg);
  $$(".tools,.presets,.br,.q", el).forEach((x) => x.classList.toggle("hidden", !!msg));
  mot.classList.toggle("hidden", !m || !!msg);
  if (msg) { if (st.dataset.msg !== msg) { st.innerHTML = msg; st.dataset.msg = msg; } st.dataset.kind = "block"; st.classList.remove("hidden"); if (t.q) stopStream(t); return; }
  if (st.dataset.kind === "block") { st.classList.add("hidden"); st.dataset.msg = ""; st.dataset.kind = ""; t.q = null; }
  presetsFor(t, c);
  const q = wantedQuality(t.single);
  if (t.q !== q && t.q !== "error" && !t.starting) startStream(t, c, q);
}

function updateLive() {
  if (S.view !== "live") return;
  const cams = shownCams();
  if (cams.length !== S.tiles.size || cams.some((c) => !S.tiles.has(c.id))) return renderLive();
  cams.forEach((c) => syncTile(S.tiles.get(c.id), c));
  if (S.focus) updateSideState();
}

function showState(t, html, err) { const st = $(".state", t.el); st.innerHTML = html; st.dataset.msg = html; st.dataset.err = err ? "1" : ""; st.dataset.kind = ""; st.classList.remove("hidden"); }
function hideState(t) { const st = $(".state", t.el); st.classList.add("hidden"); st.dataset.msg = ""; st.dataset.err = ""; }

async function startStream(t, c, q) {
  stopStream(t);
  t.starting = true; t.q = q;
  $(".q", t.el).textContent = q.toUpperCase();
  showState(t, '<div class="spinner"></div><span>Connexion au flux…</span>');
  try {
    const r = await post(`api/cameras/${encodeURIComponent(c.id)}/live?quality=${q}`);
    if (t.q !== q || !t.el.isConnected) return;
    const hevc = /hevc|h265/.test(r.codec || "");
    const v = t.video;
    if (v.canPlayType("application/vnd.apple.mpegurl")) { v.src = r.url; }
    else if (window.Hls && Hls.isSupported()) {
      if (hevc && window.MediaSource && !MediaSource.isTypeSupported('video/mp4; codecs="hvc1.1.6.L153.B0"')) {
        if (q === "hd" && c.sub_path) { toast(`${c.name} : H.265 non pris en charge ici, passage en SD`); t.starting = false; return startStream(t, c, "sd"); }
      }
      const h = new Hls({ lowLatencyMode: true, liveSyncDurationCount: 2, liveMaxLatencyDurationCount: 5, maxBufferLength: 6, backBufferLength: 10 });
      t.hls = h; h.loadSource(r.url); h.attachMedia(v);
      h.on(Hls.Events.ERROR, (_, d) => {
        if (!d.fatal) return;
        if (d.type === Hls.ErrorTypes.NETWORK_ERROR && (t.retries = (t.retries || 0) + 1) < 4) { setTimeout(() => h.startLoad(), 800); return; }
        streamError(t, c, "Flux vidéo indisponible");
      });
    } else { streamError(t, c, "Lecture HLS non prise en charge par ce navigateur"); return; }
    v.onplaying = () => { hideState(t); t.retries = 0; };
    v.play().catch(() => {});
    t.ka = setInterval(() => post(`api/cameras/${encodeURIComponent(c.id)}/live/keepalive?quality=${q}`).catch(() => {}), 15000);
  } catch (e) { streamError(t, c, e.message); }
  finally { t.starting = false; }
}
function streamError(t, c, msg) {
  stopStream(t); t.q = "error";
  showState(t, `${ICON.cam}<b>${esc(msg)}</b><button class="btn" data-act="retry">Réessayer</button>`, true);
}
function stopStream(t) {
  clearInterval(t.ka); t.ka = null;
  if (t.hls) { try { t.hls.destroy(); } catch { /* */ } t.hls = null; }
  t.video.removeAttribute("src"); try { t.video.load(); } catch { /* */ }
  t.q = null;
}
function destroyTile(t) { stopStream(t); t.el.remove(); }
function stopAllStreams() { for (const t of S.tiles.values()) destroyTile(t); S.tiles.clear(); }

function presetsFor(t, c) {
  const box = $(".presets", t.el);
  const ctl = S.controls[c.id];
  const opts = (ctl?.presets?.options || []).filter((o) => !/^select_|^none$|^aucun/i.test(o));
  const html = opts.map((o) => `<span class="chip" data-preset="${esc(o)}">${ICON.pin}${esc(o)}</span>`).join("");
  if (box.innerHTML !== html) box.innerHTML = html;
  if (!ctl && c.ha?.presets && !S.controls["_" + c.id]) { S.controls["_" + c.id] = 1; loadControls(c.id); }
}
async function loadControls(id) {
  try { S.controls[id] = await api(`api/cameras/${encodeURIComponent(id)}/controls`); const t = S.tiles.get(id); const c = camById(id); if (t && c) presetsFor(t, c); if (S.focus === id) renderSide(); } catch { /* */ }
}

async function onTileClick(e, t) {
  const b = e.target.closest("[data-act],[data-preset]"); if (!b) return;
  e.stopPropagation();
  const c = camById(t.cam); if (!c) return;
  if (b.dataset.preset) { post(`api/cameras/${encodeURIComponent(c.id)}/preset`, { option: b.dataset.preset }).then(() => toast("Direction : " + b.dataset.preset)).catch((er) => toast(er.message)); return; }
  const a = b.dataset.act;
  if (a === "focus") { S.focus = S.focus ? null : c.id; if (S.focus) loadControls(c.id); return renderLive(); }
  if (a === "aim") return setAim(t, !t.aim);
  if (a === "zin") return zoomCenter(t, 1.4);
  if (a === "zout") return zoomCenter(t, 1 / 1.4);
  if (a === "zreset") return resetZoom(t);
  if (a === "full") return toggleFull(t.el);
  if (a === "retry") { t.q = null; return syncTile(t, c); }
  if (a === "configure") { S.stab = "cameras"; return go("settings"); }
  if (a === "reveal") return reveal(c);
  if (a === "shot") return snapshot(c);
  if (a === "rec") return recordClip(c);
  if (a === "replay") return replayAt(c.id, new Date(Date.now() - 30000));
}
function toggleFull(el) { if (document.fullscreenElement) document.exitFullscreen(); else (el.requestFullscreen || el.webkitRequestFullscreen || (() => {})).call(el); }
async function reveal(c) { try { await post(`api/cameras/${encodeURIComponent(c.id)}/privacy`, { masked: false }); toast("Image affichée"); refresh(); } catch (e) { toast(e.message); } }
async function mask(c) { try { await post(`api/cameras/${encodeURIComponent(c.id)}/privacy`, { masked: true }); toast("Vie privée activée"); refresh(); } catch (e) { toast(e.message); } }
async function snapshot(c) { toast("Capture…"); try { const r = await post(`api/cameras/${encodeURIComponent(c.id)}/snapshot`); toast("Capture enregistrée dans les événements"); refresh(); return r; } catch (e) { toast(e.message); } }
async function recordClip(c) { try { await post(`api/cameras/${encodeURIComponent(c.id)}/record`, { seconds: 30 }); toast("Enregistrement de 30 s lancé"); } catch (e) { toast(e.message); } }
async function showTv() { toast("Bascule de la TV…"); try { const r = await post("api/tv/show"); toast(r.ok ? "La TV affiche l'enregistreur" : "La TV n'a pas confirmé la source"); } catch (e) { toast(e.message); } }

// ---------------------------------------------------------------- zoom, déplacement, visée
function applyZoom(t) {
  const z = t.z; t.video.style.transform = `translate(${z.x}px,${z.y}px) scale(${z.s})`;
  const r = $('[data-act="zreset"]', t.el); r.classList.toggle("hidden", z.s < 1.01); $(".zoomlbl", r).textContent = z.s.toFixed(1) + "×";
}
function clampZoom(t) { const r = $(".vid", t.el).getBoundingClientRect(); const z = t.z; z.x = Math.min(0, Math.max(r.width * (1 - z.s), z.x)); z.y = Math.min(0, Math.max(r.height * (1 - z.s), z.y)); }
function zoomAt(t, ns, cx, cy) { ns = Math.max(1, Math.min(6, ns)); const r = $(".vid", t.el).getBoundingClientRect(); const z = t.z; const px = cx - r.left, py = cy - r.top; z.x = px - (px - z.x) * ns / z.s; z.y = py - (py - z.y) * ns / z.s; z.s = ns; clampZoom(t); applyZoom(t); }
function zoomCenter(t, f) { const r = $(".vid", t.el).getBoundingClientRect(); zoomAt(t, t.z.s * f, r.left + r.width / 2, r.top + r.height / 2); }
function resetZoom(t) { t.z = { s: 1, x: 0, y: 0 }; applyZoom(t); }
function setAim(t, on) { t.aim = on; $(".vid", t.el).classList.toggle("aim", on); $(".cross", t.el).classList.toggle("hidden", !on); $('[data-act="aim"]', t.el).classList.toggle("on", on); t.el.classList.toggle("aiming", on); }
function bindGestures(t) {
  const vid = $(".vid", t.el); const pts = new Map(); let pinch = null, drag = null, lastTap = 0, moved = false;
  vid.addEventListener("wheel", (e) => { e.preventDefault(); zoomAt(t, t.z.s * (e.deltaY < 0 ? 1.18 : 1 / 1.18), e.clientX, e.clientY); }, { passive: false });
  vid.addEventListener("pointerdown", (e) => {
    t.el.classList.add("act"); clearTimeout(t.actT); t.actT = setTimeout(() => t.el.classList.remove("act"), 4500);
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
    if (t.aim) return aimAt(t, e.clientX, e.clientY);
    const now = Date.now();
    if (now - lastTap < 320) { lastTap = 0; if (t.z.s > 1.01) resetZoom(t); else zoomAt(t, 2.5, e.clientX, e.clientY); } else lastTap = now;
  };
  vid.addEventListener("pointerup", end); vid.addEventListener("pointercancel", end);
  vid.addEventListener("dblclick", (e) => e.preventDefault());
}
async function aimAt(t, cx, cy) {
  const c = camById(t.cam); if (!c?.ptz || t.aiming) return;
  const vid = $(".vid", t.el); const r = vid.getBoundingClientRect(); const z = t.z;
  const dx = ((cx - r.left - z.x) / z.s / r.width) - 0.5, dy = ((cy - r.top - z.y) / z.s / r.height) - 0.5;
  const rp = document.createElement("div"); rp.className = "ripple"; rp.style.left = cx - r.left + "px"; rp.style.top = cy - r.top + "px"; t.el.appendChild(rp); setTimeout(() => rp.remove(), 950);
  const nx = Math.min(4, Math.round(Math.abs(dx) / 0.12)), ny = Math.min(3, Math.round(Math.abs(dy) / 0.14));
  if (!nx && !ny) return toast("Déjà centré");
  t.aiming = true;
  try {
    if (nx) await post(`api/cameras/${encodeURIComponent(c.id)}/ptz`, { direction: dx > 0 ? "right" : "left", steps: nx });
    if (ny) await post(`api/cameras/${encodeURIComponent(c.id)}/ptz`, { direction: dy > 0 ? "down" : "up", steps: ny });
  } catch (e) { toast(e.message); }
  t.aiming = false;
}
async function ptz(id, dir, steps = 1) { try { await post(`api/cameras/${encodeURIComponent(id)}/ptz`, { direction: dir, steps }); } catch (e) { toast(e.message); } }

// ---------------------------------------------------------------- panneau latéral (caméra agrandie)
function renderSide() {
  const side = $("#side"); if (!side) return;
  const c = camById(S.focus); if (!c) return;
  const ctl = S.controls[c.id] || {};
  const nv = ctl.night_vision;
  side.innerHTML = `
    ${c.ptz ? `<div><h3>Orientation</h3><div class="pad">
      <span></span><button data-ptz="up" title="Haut (↑)">${ICON.up}</button><span></span>
      <button data-ptz="left" title="Gauche (←)" style="transform:rotate(-90deg)">${ICON.up}</button><button class="c" data-side="aim">Viser</button><button data-ptz="right" title="Droite (→)" style="transform:rotate(90deg)">${ICON.up}</button>
      <span></span><button data-ptz="down" title="Bas (↓)" style="transform:rotate(180deg)">${ICON.up}</button><span></span></div></div>` : ""}
    ${(ctl.presets?.options || []).length ? `<div><h3>Positions</h3><div class="pills">${ctl.presets.options.filter((o) => !/^select_|^none$/i.test(o)).map((o) => `<button data-preset="${esc(o)}" class="${o === ctl.presets.state ? "on" : ""}">${esc(o)}</button>`).join("")}</div></div>` : ""}
    <div class="owner"><h3>Actions</h3><div class="actions">
      <button class="btn" data-side="shot">${ICON.shot} Capture</button><button class="btn" data-side="rec">${ICON.rec} 30 s</button>
      <button class="btn" data-side="replay">${ICON.replay} Relecture</button>${S.dash.tv ? `<button class="btn" data-side="tv">${ICON.tv} TV</button>` : ""}
      <button class="btn" data-side="mask">${ICON.eyeoff} Masquer</button><button class="btn" data-side="maint">Maintenance</button></div></div>
    ${nv ? `<div class="owner"><h3>Vision nocturne</h3><div class="pills">${nv.options.map((o) => `<button data-nv="${esc(o)}" class="${o === nv.state ? "on" : ""}">${esc(NV[String(o).toLowerCase()] || o)}</button>`).join("")}</div></div>` : ""}
    ${(ctl.switches || []).length ? `<div class="owner"><h3>Réglages Imou</h3><div class="toggles">${ctl.switches.map((s) => `<div class="tg"><span>${esc(s.name.replace(c.name, "").trim() || s.name)}</span><button class="switch ${s.state === "on" ? "on" : ""}" data-sw="${esc(s.entity_id)}" ${s.state === "unavailable" ? "disabled" : ""}></button></div>`).join("")}</div></div>` : ""}
    ${!c.ha?.prefix && !c.ptz ? `<div class="empty owner">Associez les entités Imou de Home Assistant à cette caméra (Réglages → Caméras) pour piloter l'orientation et les réglages.</div>` : ""}`;
}
function updateSideState() { /* l'état des interrupteurs est relu périodiquement */ }
document.addEventListener("click", async (e) => {
  const side = e.target.closest("#side"); if (!side) return;
  const c = camById(S.focus); if (!c) return;
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.ptz) return ptz(c.id, b.dataset.ptz);
  if (b.dataset.preset) { $$("[data-preset]", side).forEach((x) => x.classList.toggle("on", x === b)); return post(`api/cameras/${encodeURIComponent(c.id)}/preset`, { option: b.dataset.preset }).catch((er) => toast(er.message)); }
  if (b.dataset.nv) { $$("[data-nv]", side).forEach((x) => x.classList.toggle("on", x === b)); return post(`api/cameras/${encodeURIComponent(c.id)}/entity`, { entity_id: S.controls[c.id].night_vision.entity_id, option: b.dataset.nv }).catch((er) => toast(er.message)); }
  if (b.dataset.sw) { b.classList.toggle("on"); try { const r = await post(`api/cameras/${encodeURIComponent(c.id)}/entity`, { entity_id: b.dataset.sw }); b.classList.toggle("on", r.state === "on"); } catch (er) { b.classList.toggle("on"); toast(er.message); } return; }
  const a = b.dataset.side;
  if (a === "aim") { const t = S.tiles.get(c.id); if (t) setAim(t, !t.aim); }
  if (a === "shot") snapshot(c);
  if (a === "rec") recordClip(c);
  if (a === "replay") replayAt(c.id, new Date(Date.now() - 30000));
  if (a === "tv") showTv();
  if (a === "mask") mask(c);
  if (a === "maint") go("maintenance");
});

// ---------------------------------------------------------------- détections et raccourcis (direct)
function cardHtml(i, idx) {
  const c = camById(i.camera_id) || { id: i.camera_id, name: i.camera_id };
  const snap = i.media.find((m) => m.kind === "snapshot"); const clip = i.media.find((m) => m.kind === "clip");
  const d = new Date(i.started_at);
  const text = i.summary || (i.analysis_state === "running" ? "Analyse en cours…" : "");
  return `<div class="card" data-inc="${idx}">
    <div class="thumb" style="${snap ? `background-image:url('${esc(snap.url)}')` : ""}">
      <span class="cat badge ${esc(i.category)}">${esc(CAT[i.category] || i.category)}</span>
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
  if (a === "replay") { closeLb(); return replayAt(i.camera_id, new Date(new Date(i.started_at).getTime() - 5000)); }
  if (a === "delete") return armed(b, `${ICON.trash} Touchez encore pour supprimer`, async () => {
    try { await api(`api/incidents/${i.id}?confirm=true`, { method: "DELETE" }); toast("Événement supprimé"); S.events.splice(S.lb, 1); if (S.lb >= S.events.length) S.lb = S.events.length - 1; S.events.length ? renderLb() : closeLb(); if (S.view === "events") loadEvents(); refresh(); } catch (er) { toast(er.message); }
  });
});

// ---------------------------------------------------------------- relecture
async function openReplay() {
  fillCamSelect($("#rCam"), false);
  if (S.replay.cam) $("#rCam").value = S.replay.cam; else S.replay.cam = $("#rCam").value;
  if (!S.replay.day) S.replay.day = ymd(new Date());
  $("#rDay").value = S.replay.day;
  renderHours();
  await loadReplay();
  if (S.replay.at) { seekTo(S.replay.at); S.replay.at = null; }
}
function replayAt(cam, when) { S.replay.cam = cam; S.replay.day = ymd(when); S.replay.at = when; go("replay"); }
async function loadReplay() {
  if (!S.replay.cam) return;
  try { S.replay.data = await api(`api/replay?camera_id=${encodeURIComponent(S.replay.cam)}&day=${S.replay.day}`); } catch (e) { toast(e.message); S.replay.data = { segments: [], incidents: [] }; }
  renderTimeline();
}
const dayStart = () => new Date(S.replay.day + "T00:00:00");
const pct = (d) => Math.max(0, Math.min(100, (new Date(d) - dayStart()) / 864e5 * 100));
function renderHours() { $("#tlHours").innerHTML = Array.from({ length: 9 }, (_, k) => `<span style="left:${k * 12.5}%">${pad(k * 3)}:00</span>`).join(""); }
function renderTimeline() {
  const d = S.replay.data; const tr = $("#tlTrack");
  tr.innerHTML = d.segments.map((s) => `<div class="tl-seg" style="left:${pct(s.start)}%;width:${Math.max(0.08, pct(s.end) - pct(s.start))}%"></div>`).join("") +
    d.incidents.map((i) => `<div class="tl-mk ${esc(i.level)}" data-at="${esc(i.start)}" title="${hm(new Date(i.start))} · ${esc(CAT[i.category] || i.category)}${i.summary ? " · " + esc(i.summary) : ""}" style="left:${pct(i.start)}%"></div>`).join("");
  const mins = d.segments.reduce((a, s) => a + (new Date(s.end) - new Date(s.start)) / 60000, 0);
  $("#rInfo").textContent = d.segments.length ? `${Math.round(mins)} min enregistrées · ${d.incidents.length} événement(s)` : `Aucun enregistrement continu ce jour · ${d.incidents.length} événement(s)`;
}
function seekTo(when) {
  const d = S.replay.data; if (!d) return;
  const t = new Date(when);
  const k = d.segments.findIndex((s) => new Date(s.start) <= t && t <= new Date(s.end));
  if (k < 0) {
    const inc = d.incidents.find((i) => Math.abs(new Date(i.start) - t) < 120000);
    if (inc) { S.events = []; api(`api/incidents?camera_id=${encodeURIComponent(S.replay.cam)}&day=${S.replay.day}`).then((l) => { S.events = l; const idx = l.findIndex((x) => x.id === inc.id); if (idx >= 0) openLb(idx); }); return toast("Pas d'enregistrement continu ici : ouverture de l'événement"); }
    return toast("Aucun enregistrement à cet instant");
  }
  playSeg(k, (t - new Date(d.segments[k].start)) / 1000);
}
function playSeg(k, offset) {
  const s = S.replay.data.segments[k]; if (!s) return;
  const v = $("#rVideo"); S.replay.seg = k; $("#rEmpty").classList.add("hidden");
  const go2 = () => { v.currentTime = Math.max(0, offset || 0); v.play().catch(() => {}); };
  if (v.dataset.src !== s.url) { v.dataset.src = s.url; v.src = s.url; v.onloadedmetadata = go2; } else go2();
}
$("#rVideo").addEventListener("timeupdate", () => {
  const s = S.replay.data?.segments[S.replay.seg]; if (!s) return;
  const t = new Date(new Date(s.start).getTime() + $("#rVideo").currentTime * 1000);
  $("#rClock").textContent = hms(t);
  const cur = $("#tlCursor"); cur.style.display = "block"; cur.style.left = `calc(14px + (100% - 28px) * ${pct(t) / 100})`;
});
$("#rVideo").addEventListener("ended", () => { if (S.replay.seg + 1 < (S.replay.data?.segments.length || 0)) playSeg(S.replay.seg + 1, 0); });
$("#timeline").addEventListener("click", (e) => {
  const mk = e.target.closest("[data-at]");
  if (mk) return seekTo(new Date(new Date(mk.dataset.at).getTime() - 5000));
  const r = $("#tlTrack").getBoundingClientRect(); const f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  seekTo(new Date(dayStart().getTime() + f * 864e5));
});
$("#rCam").addEventListener("change", () => { S.replay.cam = $("#rCam").value; loadReplay(); });
$("#rDay").addEventListener("change", () => { S.replay.day = $("#rDay").value; loadReplay(); });
const shiftDay = (n) => { const d = dayStart(); d.setDate(d.getDate() + n); S.replay.day = ymd(d); $("#rDay").value = S.replay.day; loadReplay(); };
$("#rPrev").addEventListener("click", () => shiftDay(-1));
$("#rNext").addEventListener("click", () => shiftDay(1));
function replayKeys(e) {
  const v = $("#rVideo"); const s = S.replay.data?.segments[S.replay.seg];
  if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return false;
  if (e.shiftKey) {
    const now = s ? new Date(new Date(s.start).getTime() + v.currentTime * 1000) : dayStart();
    const list = (S.replay.data?.incidents || []).map((i) => new Date(i.start)).sort((a, b) => a - b);
    const t = e.key === "ArrowRight" ? list.find((x) => x - now > 6000) : list.reverse().find((x) => now - x > 6000);
    if (t) seekTo(new Date(t.getTime() - 5000));
  } else if (s) v.currentTime = Math.max(0, v.currentTime + (e.key === "ArrowRight" ? 10 : -10));
  return true;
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
      <div class="row"><span class="k">Stockage</span><div class="bar ${s.disk.percent > 90 ? "alert" : ""}"><i style="width:${s.disk.percent}%"></i></div><span>${gb(s.disk.free)} libres</span></div>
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

// ---------------------------------------------------------------- réglages
let entitiesLoaded = false;
async function loadSettings() {
  try { S.settings = await api("api/settings"); } catch (e) { return toast(e.message); }
  if (!entitiesLoaded) api("api/ha/entities").then((l) => { entitiesLoaded = true; $("#entityList").innerHTML = l.map((x) => `<option value="${esc(x.entity_id)}">${esc(x.name)}</option>`).join(""); }).catch(() => {});
  $$("#settingsTabs button").forEach((b) => b.classList.toggle("on", b.dataset.stab === S.stab));
  renderSettings();
}
$("#settingsTabs").addEventListener("click", (e) => { const b = e.target.closest("[data-stab]"); if (!b) return; S.stab = b.dataset.stab; $$("#settingsTabs button").forEach((x) => x.classList.toggle("on", x === b)); renderSettings(); });
const fld = (label, name, value, o = {}) => `<label class="field ${o.full ? "full" : ""}"><span>${label}${o.hint ? ` <span class="hint">${o.hint}</span>` : ""}</span>${o.area ? `<textarea name="${name}" rows="${o.rows || 2}" placeholder="${esc(o.ph || "")}">${esc(value)}</textarea>` : `<input name="${name}" value="${esc(value ?? "")}" type="${o.type || "text"}" ${o.list ? 'list="entityList"' : ""} placeholder="${esc(o.ph || "")}" ${o.attrs || ""} autocomplete="off">`}</label>`;
const sel = (label, name, value, opts) => `<label class="field"><span>${label}</span><select name="${name}">${opts.map(([v, l]) => `<option value="${v}" ${String(v) === String(value) ? "selected" : ""}>${l}</option>`).join("")}</select></label>`;
const chk = (label, name, on) => `<label class="check"><input type="checkbox" name="${name}" ${on ? "checked" : ""}>${label}</label>`;
const list = (v) => (v || []).join(", ");
const splitList = (v) => String(v || "").split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
function renderSettings() {
  const s = S.settings; const cams = S.dash?.cameras || []; const body = $("#settingsBody");
  if (S.stab === "cameras") {
    body.innerHTML = cams.map((c, i) => `<form class="panel cam-form" data-camform="${esc(c.id)}" style="--c:${camColor(c, i)}">
      <div class="head"><h2><i></i>${esc(c.name)} <span class="muted" style="font-weight:500">· ${esc(c.id)}</span></h2><div class="pills"><span class="pill ${c.configured ? "good" : ""}">${c.configured ? "Configurée" : "À configurer"}</span>${c.codec ? `<span class="pill">${esc(c.codec.toUpperCase())}</span>` : ""}</div></div>
      <div class="form">
        ${fld("Nom", "name", c.name)}${fld("Emplacement", "location", c.location)}${fld("Couleur", "color", c.color || camColor(c, i), { type: "color" })}
        ${fld("Adresse IP / hôte", "ip", c.ip, { ph: "192.168.1.50" })}${fld("Port RTSP", "port", c.port || 554, { type: "number" })}
        ${fld("Identifiant", "username", c.username)}${fld("Mot de passe", "password", "", { type: "password", ph: c.password_configured ? "Enregistré — vide pour conserver" : "Mot de passe RTSP", attrs: 'autocomplete="new-password"' })}
        ${fld("Flux principal (HD)", "rtsp_path", c.rtsp_path, { full: true })}${fld("Sous-flux (SD)", "sub_path", c.sub_path, { full: true, hint: "vide = utiliser le flux HD" })}
        ${fld("Décor habituel (aide l'IA)", "decor", c.decor, { full: true, area: true, ph: "Ex. canapé gris, baie vitrée sur la terrasse, chat roux" })}
      </div>
      <div class="pills" style="margin-top:14px;gap:18px">${chk("Caméra active", "enabled", c.enabled)}${chk("Enregistrement continu", "auto_record", c.auto_record)}${chk("Préchauffer le flux SD", "preload_sd", c.preload_sd)}</div>
      <div class="sub">Entités Home Assistant (intégration Imou)</div>
      <div class="form">
        <label class="field"><span>Préfixe des entités</span><div style="display:flex;gap:6px"><input name="ha.prefix" value="${esc(c.ha.prefix)}" placeholder="salon_rex_3d" style="flex:1"><button type="button" class="btn" data-discover>Détecter</button></div></label>
        ${fld("Mouvement / détection humaine", "ha.motion", c.ha.motion, { list: 1 })}${fld("Vie privée (switch)", "ha.privacy", c.ha.privacy, { list: 1 })}
        ${fld("PTZ haut", "ha.ptz.up", c.ha.ptz.up, { list: 1 })}${fld("PTZ bas", "ha.ptz.down", c.ha.ptz.down, { list: 1 })}${fld("PTZ gauche", "ha.ptz.left", c.ha.ptz.left, { list: 1 })}${fld("PTZ droite", "ha.ptz.right", c.ha.ptz.right, { list: 1 })}
        ${fld("Positions enregistrées", "ha.presets", c.ha.presets, { list: 1 })}${fld("Vision nocturne", "ha.night_vision", c.ha.night_vision, { list: 1 })}
        ${fld("Carte SD (%)", "ha.storage", c.ha.storage, { list: 1 })}${fld("État", "ha.status", c.ha.status, { list: 1 })}
        ${fld("Redémarrer", "ha.reboot", c.ha.reboot, { list: 1 })}${fld("Synchroniser l'heure", "ha.time_sync", c.ha.time_sync, { list: 1 })}
        ${fld("Réglages affichés (switches)", "ha.switches", list(c.ha.switches), { full: true, area: true, hint: "séparés par des virgules" })}
      </div>
      <div class="foot"><button type="button" class="btn danger" data-delcam>Supprimer la caméra</button><span class="spacer"></span><button type="button" class="btn" data-test>Tester la connexion</button><button class="btn primary">Enregistrer</button></div>
    </form>`).join("") + `<form class="panel" id="addCam"><div class="sub" style="margin-top:0">Ajouter une caméra</div><div class="form">${fld("Identifiant", "id", "", { ph: "garage" })}${fld("Nom", "name", "", { ph: "Garage" })}</div><div class="foot"><button class="btn primary">Ajouter</button></div></form>`;
    return;
  }
  const a = s.analysis, p = s.presence, n = s.notify, tv = s.tv, pv = s.privacy;
  let html = "";
  if (S.stab === "detection") html = `<div class="sub" style="margin-top:0">Analyse IA</div><div class="form">
      ${sel("Quand analyser", "analysis.mode", a.mode, [["absence_or_night", "En absence, la nuit ou alarme armée"], ["always", "À chaque détection"], ["off", "Jamais (manuel uniquement)"]])}
      ${fld("Images par analyse", "analysis.images", a.images, { type: "number", attrs: 'min="1" max="5"' })}
      ${fld("Moteurs IA, par ordre de priorité", "analysis.engines", list(a.engines), { full: true, hint: "entités ai_task, le suivant sert de secours", list: 1 })}</div>
    <div class="sub">Regroupement et clips</div><div class="form">
      ${fld("Regrouper les mouvements espacés de moins de (s)", "incident_gap_seconds", s.incident_gap_seconds, { type: "number" })}
      ${fld("Durée d'un clip (s)", "clip_seconds", s.clip_seconds, { type: "number" })}</div>
    <div class="sub">Notifications</div><div class="form">
      ${sel("Quand notifier", "notify.mode", n.mode, [["absence_night_alert", "En absence, la nuit ou en cas d'alerte"], ["always", "À chaque détection"], ["off", "Jamais"]])}
      ${fld("Services de notification", "notify.services", list(n.services), { full: true, hint: "ex. notify.mobile_app_iphone" })}</div>`;
  if (S.stab === "home") html = `<div class="sub" style="margin-top:0">Présence</div><div class="form">
      ${fld("Occupants (person.*)", "presence.people", list(p.people), { full: true, list: 1 })}
      ${fld("Mode invités", "presence.guest_entity", p.guest_entity, { list: 1, hint: "allumé = accès restreint" })}${fld("Alarme", "presence.alarm_entity", p.alarm_entity, { list: 1 })}</div>
    <div class="sub">TV du salon (enregistreur)</div><div class="form">
      ${fld("Lecteur multimédia de la TV", "tv.media_player", tv.media_player, { list: 1 })}${fld("Télécommande", "tv.remote", tv.remote, { list: 1 })}
      ${fld("Commande d'entrée", "tv.command", tv.command)}${fld("Source attendue contient", "tv.source_match", tv.source_match)}</div>
    <div class="sub">Raccourcis de la vue Direct</div><div class="form">
      ${fld("Entités", "shortcuts", list(s.shortcuts), { full: true, area: true, rows: 3, hint: "switch, light, input_boolean, siren, alarm_control_panel, scene, script…" })}</div>`;
  if (S.stab === "privacy") html = `<div class="sub" style="margin-top:0">Vie privée automatique</div>
    <p class="muted">Les caméras choisies sont masquées quand tous les occupants sont à la maison. En veille de nuit (tous présents, téléphones en charge, soleil couché, TV éteinte depuis le délai choisi), elles redeviennent actives pour surveiller pendant le sommeil. « Afficher l'image » lève le masque jusqu'au prochain changement de situation. Laissez désactivé si une automatisation Home Assistant gère déjà la vie privée.</p>
    <div class="pills" style="gap:18px;margin:10px 0 14px">${chk("Activer la vie privée automatique", "privacy.auto", pv.auto)}${chk("Veille de nuit", "privacy.night_watch", pv.night_watch)}</div>
    <div class="pills" style="gap:18px;margin-bottom:14px">${cams.map((c) => chk(esc(c.name), "privacy.cam." + c.id, pv.cameras.includes(c.id))).join("")}</div>
    <div class="form">${fld("Capteurs de charge des téléphones", "privacy.phones", list(pv.phones), { full: true, list: 1 })}${fld("TV éteinte depuis (min)", "privacy.tv_off_minutes", pv.tv_off_minutes, { type: "number" })}</div>`;
  if (S.stab === "storage") html = `<div class="form">
      ${fld("Conserver l'enregistrement continu (jours)", "retention_days", s.retention_days, { type: "number", attrs: 'min="1" max="90"' })}
      ${fld("Conserver les événements et clips (jours)", "incident_retention_days", s.incident_retention_days, { type: "number", attrs: 'min="1" max="365"' })}
      ${fld("Alerte carte SD au-delà de (%)", "sd_alert_percent", s.sd_alert_percent, { type: "number", attrs: 'min="50" max="100"' })}</div>`;
  body.innerHTML = `<form class="panel" id="globalForm">${html}<div class="foot"><button class="btn primary">Enregistrer</button></div></form>`;
}
function setPath(o, path, v) { const k = path.split("."); let x = o; while (k.length > 1) { const p = k.shift(); x[p] = x[p] || {}; x = x[p]; } x[k[0]] = v; }
const LISTS = new Set(["analysis.engines", "notify.services", "presence.people", "shortcuts", "privacy.phones", "ha.switches"]);
const NUMS = new Set(["port", "analysis.images", "incident_gap_seconds", "clip_seconds", "retention_days", "incident_retention_days", "sd_alert_percent", "privacy.tv_off_minutes"]);
function formData(f) {
  const out = {};
  $$("input,select,textarea", f).forEach((el) => {
    if (!el.name || el.name.startsWith("privacy.cam.")) return;
    let v = el.type === "checkbox" ? el.checked : el.value;
    if (LISTS.has(el.name)) v = splitList(v); else if (NUMS.has(el.name)) v = Number(v);
    setPath(out, el.name, v);
  });
  const pc = $$('[name^="privacy.cam."]', f); if (pc.length) setPath(out, "privacy.cameras", pc.filter((x) => x.checked).map((x) => x.name.slice(12)));
  return out;
}
$("#settingsBody").addEventListener("submit", async (e) => {
  e.preventDefault(); const f = e.target;
  try {
    if (f.id === "addCam") { const d = formData(f); await post("api/cameras", d); toast("Caméra ajoutée"); await refresh(); return renderSettings(); }
    if (f.dataset.camform) { await api(`api/cameras/${encodeURIComponent(f.dataset.camform)}`, { method: "PUT", body: JSON.stringify(formData(f)) }); toast("Caméra enregistrée"); S.controls = {}; await refresh(); return renderSettings(); }
    if (f.id === "globalForm") { const r = await api("api/settings", { method: "PUT", body: JSON.stringify(formData(f)) }); S.settings = r.settings; toast("Réglages enregistrés"); refresh(); }
  } catch (er) { toast(er.message); }
});
$("#settingsBody").addEventListener("click", async (e) => {
  const f = e.target.closest("[data-camform]"); if (!f) return;
  const id = f.dataset.camform;
  if (e.target.closest("[data-discover]")) {
    const prefix = f.elements["ha.prefix"].value.trim(); if (!prefix) return toast("Saisissez le préfixe des entités Imou");
    try {
      const r = await api("api/ha/discover?prefix=" + encodeURIComponent(prefix)); const m = r.mapping;
      ["motion", "privacy", "presets", "night_vision", "storage", "status", "reboot", "time_sync"].forEach((k) => { if (m[k]) f.elements["ha." + k].value = m[k]; });
      ["up", "down", "left", "right"].forEach((k) => { if (m.ptz[k]) f.elements["ha.ptz." + k].value = m.ptz[k]; });
      f.elements["ha.switches"].value = m.switches.join(", ");
      toast(`${r.entities.length} entités trouvées — vérifiez puis enregistrez`);
    } catch (er) { toast(er.message); }
  }
  if (e.target.closest("[data-test]")) {
    try { await api(`api/cameras/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(formData(f)) }); const r = await post(`api/cameras/${encodeURIComponent(id)}/test`); toast(`Connexion OK · ${String(r.codec).toUpperCase()} ${r.width}×${r.height}${r.sub ? ` · SD ${String(r.sub.codec).toUpperCase()} ${r.sub.width}×${r.sub.height}` : ""}`); await refresh(); renderSettings(); } catch (er) { toast(er.message); }
  }
  const del = e.target.closest("[data-delcam]");
  if (del) armed(del, "Touchez encore : supprimer", async () => { try { await api(`api/cameras/${encodeURIComponent(id)}?confirm=true`, { method: "DELETE" }); toast("Caméra supprimée"); await refresh(); renderSettings(); } catch (er) { toast(er.message); } });
});

// ---------------------------------------------------------------- en-tête, clavier, cycle de vie
document.addEventListener("click", (e) => {
  const n = e.target.closest("[data-view]"); if (n && !n.closest(".tile")) go(n.dataset.view);
  const q = e.target.closest("[data-quality]"); if (q) { S.quality = q.dataset.quality; localStorage.setItem("sentinel.quality", S.quality); renderFilter(); for (const t of S.tiles.values()) t.q = null; updateLive(); }
  const f = e.target.closest("[data-filter]"); if (f) { S.filter = f.dataset.filter; S.focus = null; localStorage.setItem("sentinel.filter", S.filter); renderFilter(); renderLive(); }
});
$("#tvBtn").addEventListener("click", showTv);
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || inField(e)) return;
  if (S.lb >= 0) { if (e.key === "Escape") closeLb(); if (e.key === "ArrowRight" && S.lb < S.events.length - 1) { S.lb++; S.lbImg = 0; renderLb(); } if (e.key === "ArrowLeft" && S.lb > 0) { S.lb--; S.lbImg = 0; renderLb(); } return; }
  if (S.view === "replay" && replayKeys(e)) return e.preventDefault();
  const nav = { d: "live", e: "events", r: "replay", m: "maintenance" }[e.key.toLowerCase()];
  if (nav && !S.guest) { e.preventDefault(); go(nav); return; }
  if (S.view !== "live") return;
  const cams = shownCams(); const id = S.focus || (cams.length === 1 ? cams[0].id : null) || cams[0]?.id; const t = id && S.tiles.get(id); const c = id && camById(id);
  if (!t) return;
  let done = true;
  if (e.key === "Escape" && S.focus) { S.focus = null; renderLive(); }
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
setInterval(() => { if (S.focus && !document.hidden) loadControls(S.focus); }, 10000);
refresh();

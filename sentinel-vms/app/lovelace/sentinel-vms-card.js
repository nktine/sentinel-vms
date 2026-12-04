/* SENTINEL VMS – carte Lovelace premium (1.0.0)
 *
 *   type: custom:sentinel-vms-card
 *   mode: app                 # app (défaut) : l'application complète avec son menu ; compact : carte résumée
 *   height: 100vh             # mode app : hauteur (défaut : toute la hauteur disponible)
 *   title: Caméras            # facultatif
 *   addon: sentinel_vms       # fin du slug de l'application (par défaut sentinel_vms)
 *   cameras: [entree, jardin] # facultatif : caméras affichées et ordre
 *   quality: sd               # sd (léger, par défaut) | hd
 *   show_events: true         # dernières détections avec analyse IA
 *   show_shortcuts: true      # raccourcis définis dans SENTINEL
 *
 * La carte parle à SENTINEL par l'Ingress Home Assistant : il faut un compte administrateur.
 */
(() => {
  const VERSION = "1.0.0";
  const HLS_SRC = "https://cdn.jsdelivr.net/npm/hls.js@1.5.20/dist/hls.min.js";
  const PALETTE = ["#5ff0ff", "#34d399", "#a78bfa", "#fbbf24", "#f472b6", "#60a5fa"];
  const CAT = { personne: "Personne", animal: "Animal", vehicule: "Véhicule", livraison: "Livraison", mouvement: "Mouvement", capture: "Capture", manuel: "Manuel", autre: "Autre" };
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = (n) => String(n).padStart(2, "0");
  const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const ago = (t) => { const s = Math.max(0, (Date.now() - new Date(t)) / 1000); return s < 60 ? "à l'instant" : s < 3600 ? `il y a ${Math.round(s / 60)} min` : s < 86400 ? `il y a ${Math.round(s / 3600)} h` : `il y a ${Math.round(s / 86400)} j`; };
  const I = {
    eye: '<svg viewBox="0 0 24 24"><path d="M12 5c5.5 0 9.3 4.4 10.5 7-1.2 2.6-5 7-10.5 7S2.7 14.6 1.5 12C2.7 9.4 6.5 5 12 5zm0 3.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z"/></svg>',
    eyeoff: '<svg viewBox="0 0 24 24"><path d="M2.8 4.2 4.2 2.8l17 17-1.4 1.4-3.3-3.3A10.6 10.6 0 0 1 12 19C6.5 19 2.7 14.6 1.5 12a13 13 0 0 1 4.1-5L2.8 4.2zM12 5c5.5 0 9.3 4.4 10.5 7a13 13 0 0 1-3 4.1l-3.1-3.1A4.5 4.5 0 0 0 11 7.6L8.7 5.4C9.7 5.1 10.8 5 12 5z"/></svg>',
    open: '<svg viewBox="0 0 24 24"><path d="M14 3h7v7h-2V6.4l-9.3 9.3-1.4-1.4L17.6 5H14zM5 5h6v2H5v12h12v-6h2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/></svg>',
    tv: '<svg viewBox="0 0 24 24"><path d="M3 5h18a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-7v2h3v2H7v-2h3v-2H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm1 2v9h16V7z"/></svg>',
    shot: '<svg viewBox="0 0 24 24"><path d="M9 3h6l1.5 2H20a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h3.5zm3 4.5a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/></svg>',
    up: '<svg viewBox="0 0 24 24"><path d="m12 7 7 7-1.4 1.4L12 9.8l-5.6 5.6L5 14z"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="m6.4 5 5.6 5.6L17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6l5.6-5.6L5 6.4z"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M9 3h6l1 2h4v2H4V5h4zm-3 6h12l-1 12H7z"/></svg>',
    bolt: '<svg viewBox="0 0 24 24"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>',
  };

  let hlsPromise = null;
  const loadHls = () => hlsPromise || (hlsPromise = window.Hls ? Promise.resolve(window.Hls) : new Promise((ok, ko) => {
    const s = document.createElement("script"); s.src = HLS_SRC; s.onload = () => ok(window.Hls); s.onerror = ko; document.head.appendChild(s);
  }));

  const CSS = `
  [hidden]{display:none!important}
  :host{--c1:#5ff0ff;--c2:#3d7bff;--bg:#0a1120;--glass:rgba(10,14,24,.62);--line:rgba(255,255,255,.09);--muted:#8a98ae;display:block}
  ha-card{display:block;overflow:hidden;border-radius:24px;background:radial-gradient(700px 300px at 90% -20%,rgba(61,123,255,.22),transparent 60%),linear-gradient(180deg,#0d1628,#080e1a);color:#e8eef8;border:1px solid var(--line);box-shadow:0 18px 40px rgba(0,0,0,.35)}
  svg{width:18px;height:18px;fill:currentColor}
  .hd{display:flex;align-items:center;gap:10px;padding:16px 18px 12px}
  .logo{width:34px;height:34px;border-radius:11px;display:grid;place-items:center;background:linear-gradient(140deg,var(--c1),var(--c2));color:#04111c;font:800 15px system-ui;box-shadow:0 6px 18px rgba(61,123,255,.4)}
  .ttl{flex:1;min-width:0}.ttl b{display:block;font:700 15px system-ui;letter-spacing:.01em}.ttl small{color:var(--muted);font-size:12px}
  .live{display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:999px;font:700 10px system-ui;letter-spacing:.14em;background:rgba(255,84,112,.12);color:#ff8aa0;border:1px solid rgba(255,84,112,.3)}
  .live i{width:6px;height:6px;border-radius:50%;background:#ff5470;animation:p 1.4s infinite}
  @keyframes p{50%{opacity:.3}}
  .ib{width:36px;height:36px;border-radius:12px;border:1px solid var(--line);background:rgba(255,255,255,.05);color:inherit;display:grid;place-items:center;cursor:pointer}
  .ib:hover{background:rgba(255,255,255,.1)}
  .grid{display:grid;gap:10px;padding:0 12px}
  .tile{position:relative;aspect-ratio:16/9;border-radius:18px;overflow:hidden;background:#03060c;box-shadow:0 0 0 1px var(--line);cursor:pointer;transition:box-shadow .35s}
  .tile.mot{box-shadow:0 0 0 2px var(--c),0 0 28px var(--c)}
  .tile video{width:100%;height:100%;object-fit:cover;background:#000;display:block}
  .chip{position:absolute;display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 10px;border-radius:999px;background:var(--glass);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.12);font:600 11.5px system-ui;white-space:nowrap;z-index:2}
  .chip.n{left:10px;top:10px}.chip.n i{width:7px;height:7px;border-radius:50%;background:var(--c)}
  .chip.m{right:10px;top:10px}.chip.m i{width:7px;height:7px;border-radius:50%;background:#5d6a80}
  .chip.m.on{border-color:var(--c)}.chip.m.on i{background:var(--c);box-shadow:0 0 8px var(--c);animation:p 1s infinite}
  .st{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;color:var(--muted);font-size:12.5px;text-align:center;background:radial-gradient(circle at 50% 40%,rgba(61,123,255,.14),transparent 60%),#070c16;z-index:1}
  .st svg{width:30px;height:30px;opacity:.6}.st b{color:#e8eef8;font-size:13px}
  .spin{width:26px;height:26px;border-radius:50%;border:3px solid rgba(255,255,255,.1);border-top-color:var(--c1);animation:s .8s linear infinite}@keyframes s{to{transform:rotate(360deg)}}
  .btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:34px;padding:0 12px;border-radius:11px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:inherit;font:600 12.5px system-ui;cursor:pointer}
  .btn.pri{background:linear-gradient(140deg,var(--c1),var(--c2));color:#04111c;border:0}
  .btn.dan{border-color:rgba(255,84,112,.45);color:#ffb3c0}.btn.armed{background:#ff5470;color:#fff;border-color:transparent}
  .sec{padding:14px 12px 0}.sec h4{margin:0 6px 8px;font:700 10.5px system-ui;letter-spacing:.16em;text-transform:uppercase;color:var(--muted);display:flex;justify-content:space-between}
  .strip{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(160px,230px);gap:8px;overflow-x:auto;padding-bottom:4px;scrollbar-width:none}
  .ev{border-radius:14px;overflow:hidden;background:rgba(255,255,255,.04);border:1px solid var(--line);cursor:pointer}
  .ev .th{position:relative;aspect-ratio:16/9;background:#05080f center/cover}
  .ev .th:after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,transparent 40%,rgba(0,0,0,.75))}
  .ev .th b{position:absolute;left:8px;bottom:5px;z-index:1;font:800 15px system-ui}
  .ev .th span{position:absolute;left:6px;top:6px;z-index:1;padding:2px 7px;border-radius:999px;font:700 10px system-ui;background:rgba(255,84,112,.88)}
  .ev .th span.animal{background:rgba(251,191,36,.92);color:#1a1200}.ev .th span.vehicule{background:rgba(61,123,255,.92)}.ev .th span.mouvement,.ev .th span.autre{background:rgba(120,130,150,.9)}.ev .th span.capture,.ev .th span.manuel{background:rgba(95,240,255,.9);color:#04111c}.ev .th span.livraison{background:rgba(52,211,153,.92);color:#04140d}
  .ev .lv{position:absolute;right:8px;bottom:9px;z-index:1;width:8px;height:8px;border-radius:50%;background:#34d399}.ev .lv.attention{background:#fbbf24}.ev .lv.alerte{background:#ff5470;box-shadow:0 0 8px #ff5470}
  .ev p{margin:7px 9px 9px;padding:0;line-height:1.35;font-size:11.5px;color:#cdd6e4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
  .scs{display:flex;gap:8px;flex-wrap:wrap}
  .sc{display:flex;align-items:center;gap:8px;padding:8px 12px 8px 8px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid var(--line);color:inherit;cursor:pointer;font:600 12px system-ui;text-align:left}
  .sc i{width:28px;height:28px;border-radius:9px;display:grid;place-items:center;background:rgba(255,255,255,.07)}
  .sc.on i{background:linear-gradient(140deg,var(--c1),var(--c2));color:#04111c}
  .sc small{display:block;color:var(--muted);font-weight:500;font-size:10.5px}
  .foot{height:14px}
  .msg{padding:20px;color:var(--muted);text-align:center;font-size:13px}
  .modal{position:fixed;inset:0;z-index:9999;color:#e8eef8;font-family:system-ui,sans-serif;background:rgba(3,6,12,.86);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;padding:16px}
  .box{width:min(1100px,100%);max-height:100%;overflow:auto;border-radius:22px;background:#0d1628;border:1px solid rgba(255,255,255,.12);box-shadow:0 30px 80px rgba(0,0,0,.6)}
  .box .stage{position:relative;background:#000;aspect-ratio:16/9}
  .box .stage video,.box .stage img{width:100%;height:100%;object-fit:contain;display:block}
  .box .x{position:absolute;right:12px;top:12px;z-index:3}
  .box .bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:14px}
  .box .bar .sp{flex:1}
  .pad{display:grid;grid-template-columns:repeat(3,40px);grid-template-rows:repeat(3,40px);gap:5px}
  .pad button{border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);color:inherit;display:grid;place-items:center;cursor:pointer}
  .pills{display:flex;gap:6px;flex-wrap:wrap}.pills button{border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:#cdd6e4;border-radius:999px;padding:6px 11px;font:600 11.5px system-ui;cursor:pointer}
  .ia{margin:0 14px 14px;padding:12px;border-radius:14px;background:linear-gradient(160deg,rgba(95,240,255,.08),rgba(61,123,255,.06));border:1px solid rgba(95,240,255,.2);font-size:13px;line-height:1.5}
  .ia small{display:block;font:700 10px system-ui;letter-spacing:.14em;color:var(--c1);margin-bottom:4px}
  .toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:10000;padding:10px 16px;border-radius:12px;background:rgba(14,22,38,.96);border:1px solid rgba(255,255,255,.12);color:#e8eef8;font:500 13px system-ui}
  `;

  class SentinelVmsCard extends HTMLElement {
    static getStubConfig() { return { mode: "compact", title: "Caméras", quality: "sd", show_events: true, show_shortcuts: true }; }
    static getConfigElement() { return document.createElement("sentinel-vms-card-editor"); }
    setConfig(config) {
      this._config = { addon: "sentinel_vms", mode: "app", quality: "sd", show_events: true, show_shortcuts: true, ...config };
      this._tiles = new Map();
      if (!this.shadowRoot) { this.attachShadow({ mode: "open" }); }
      this._render();
    }
    set hass(h) { const first = !this._hass; this._hass = h; if (first) this._connect(); }
    getCardSize() { return 7; }
    getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }

    connectedCallback() { this._visible = true; if (this._base) this._loop(); }
    disconnectedCallback() { this._visible = false; clearTimeout(this._timer); for (const t of (this._tiles || new Map()).values()) this._stop(t); this._tiles = new Map(); this._built = false; }

    _render() {
      const c = this._config;
      if (c.mode === "app") {
        this.shadowRoot.innerHTML = `<style>${CSS}
          .app{position:relative;height:${esc(c.height || "calc(100vh - var(--header-height, 56px) - 16px)")};min-height:520px;border-radius:24px;overflow:hidden;background:#070d18;border:1px solid var(--line)}
          .app iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#070d18}
          .app .msg{position:absolute;inset:0;display:grid;place-items:center}</style>
          <ha-card class="app"><div class="msg" id="sub">Ouverture de SENTINEL…</div><div class="grid" id="grid" hidden></div></ha-card>`;
        this._built = false;
        return;
      }
      this.shadowRoot.innerHTML = `<style>${CSS}</style><ha-card>
        <div class="hd"><div class="logo">S</div><div class="ttl"><b>${esc(c.title || "SENTINEL")}</b><small id="sub">Connexion…</small></div><span class="live"><i></i>LIVE</span>
        <button class="ib" id="tv" title="Afficher l'enregistreur sur la TV" hidden>${I.tv}</button><button class="ib" id="open" title="Ouvrir SENTINEL">${I.open}</button></div>
        <div class="grid" id="grid"></div>
        <div class="sec" id="evs" hidden><h4><span>Dernières détections</span></h4><div class="strip" id="strip"></div></div>
        <div class="sec" id="scs" hidden><h4><span>Raccourcis</span></h4><div class="scs" id="sclist"></div></div>
        <div class="foot"></div></ha-card>`;
      const r = this.shadowRoot;
      r.getElementById("open").onclick = () => this._openApp();
      r.getElementById("tv").onclick = () => this._post("api/tv/show").then((x) => this._toast(x.ok ? "La TV affiche l'enregistreur" : "La TV n'a pas confirmé la source")).catch((e) => this._toast(e.message));
      r.getElementById("grid").onclick = (e) => this._gridClick(e);
      r.getElementById("strip").onclick = (e) => { const el = e.target.closest("[data-i]"); if (el) this._openEvent(+el.dataset.i); };
      r.getElementById("sclist").onclick = (e) => { const el = e.target.closest("[data-sc]"); if (el) this._post("api/shortcuts/toggle", { entity_id: el.dataset.sc }).then(() => this._refresh()).catch((er) => this._toast(er.message)); };
      this._built = false;
    }

    // ---------- connexion via l'Ingress (session renouvelée toutes les 5 min)
    async _connect() {
      try {
        // Home Assistant 2026.12 : supervisor/ingress/* fonctionne aussi pour les comptes non administrateurs
        // (panneau SENTINEL visible de tous) ; supervisor/api (administrateurs) reste en secours.
        const panel = Object.values(this._hass.panels || {}).find((p) => {
          const sl = p && p.config && p.config.ingress;
          return sl && (sl === this._config.addon || sl.endsWith("_" + this._config.addon));
        });
        let info = null;
        if (panel) {
          try { info = await this._hass.callWS({ type: "supervisor/ingress/info", slug: panel.config.ingress }); this._newApi = true; }
          catch { info = null; }
        }
        if (!info) {
          const list = await this._hass.callWS({ type: "supervisor/api", endpoint: "/addons", method: "get" });
          const addons = list.addons || list;
          const a = addons.find((x) => x.slug === this._config.addon || x.slug.endsWith("_" + this._config.addon));
          if (!a) throw new Error("Application SENTINEL introuvable");
          info = await this._hass.callWS({ type: "supervisor/api", endpoint: `/addons/${a.slug}/info`, method: "get" });
          this._newApi = false;
        }
        this._slug = info.slug;
        if (info.state !== "started") throw new Error("SENTINEL est arrêtée");
        this._base = info.ingress_url.endsWith("/") ? info.ingress_url : info.ingress_url + "/";
        await this._session();
        clearInterval(this._sessT); this._sessT = setInterval(() => this._keepSession().catch(() => {}), 300000);
        this._loop();
      } catch (e) {
        const admin = this._hass.user && this._hass.user.is_admin;
        const msg = admin ? e.message || "Connexion impossible" : "SENTINEL n'est pas accessible à ce compte : affichez son panneau à tous les utilisateurs (Paramètres → Applications → SENTINEL).";
        this.shadowRoot.getElementById("sub").textContent = this._config.mode === "app" ? msg : "Indisponible";
        this.shadowRoot.getElementById("grid").innerHTML = `<div class="msg">${esc(msg)}</div>`;
        clearTimeout(this._retry); this._retry = setTimeout(() => this._connect(), 30000);
      }
    }
    async _session() {
      const s = this._newApi
        ? await this._hass.callWS({ type: "supervisor/ingress/session", slug: this._slug })
        : await this._hass.callWS({ type: "supervisor/api", endpoint: "/ingress/session", method: "post" });
      this._sess = s.session;
      document.cookie = `ingress_session=${s.session};path=/api/hassio_ingress/;SameSite=Strict${location.protocol === "https:" ? ";Secure" : ""}`;
    }
    async _keepSession() {
      if (this._newApi && this._sess) {
        try { await this._hass.callWS({ type: "supervisor/ingress/validate_session", session: this._sess }); return; } catch { /* nouvelle session */ }
      }
      await this._session();
    }
    async _api(path, opts = {}) {
      const r = await fetch(this._base + path, { credentials: "same-origin", ...opts, headers: { "Content-Type": "application/json", ...(opts.headers || {}) } });
      let d = {}; try { d = await r.json(); } catch { /* */ }
      if (r.status === 401) { await this._session(); }
      if (!r.ok) throw new Error(typeof d.detail === "string" ? d.detail : "Requête refusée");
      return d;
    }
    _post(path, body) { return this._api(path, { method: "POST", body: JSON.stringify(body || {}) }); }
    _toast(m) { const t = document.createElement("div"); t.className = "toast"; t.textContent = m; this.shadowRoot.appendChild(t); setTimeout(() => t.remove(), 2600); }
    _openApp() { if (!this._slug) return; history.pushState(null, "", `/hassio/ingress/${this._slug}`); window.dispatchEvent(new CustomEvent("location-changed")); }

    async _loop() {
      if (this._config.mode === "app") return this._mountApp();
      clearTimeout(this._timer);
      if (!this._visible) return;
      if (!document.hidden) await this._refresh();
      this._timer = setTimeout(() => this._loop(), 3000);
    }
    _mountApp() {
      const card = this.shadowRoot.querySelector("ha-card"); if (!card || card.querySelector("iframe")) return;
      const f = document.createElement("iframe");
      f.src = this._base + "#" + (this._config.view || "live");
      f.allow = "fullscreen; autoplay";
      f.setAttribute("allowfullscreen", "");
      card.appendChild(f);
      const m = card.querySelector(".msg"); if (m) f.onload = () => m.remove();
    }
    async _refresh() {
      try { this._d = await this._api("api/dashboard"); } catch (e) { this.shadowRoot.getElementById("sub").textContent = e.message; return; }
      const d = this._d; const c = this._config; const r = this.shadowRoot;
      let cams = d.cameras;
      if (Array.isArray(c.cameras) && c.cameras.length) cams = c.cameras.map((id) => cams.find((x) => x.id === id)).filter(Boolean);
      this._cams = cams;
      const moving = cams.filter((x) => x.motion && x.motion.on).length;
      r.getElementById("sub").textContent = d.guest ? "Mode invités" : moving ? `${moving} caméra${moving > 1 ? "s" : ""} en mouvement` : `${cams.length} caméra${cams.length > 1 ? "s" : ""} · tout est calme`;
      r.getElementById("tv").hidden = !d.tv || d.guest;
      const grid = r.getElementById("grid");
      grid.style.gridTemplateColumns = `repeat(${c.columns || (cams.length > 1 ? 2 : 1)},minmax(0,1fr))`;
      if (!this._built || grid.children.length !== cams.length) { grid.innerHTML = ""; for (const t of this._tiles.values()) this._stop(t); this._tiles = new Map(); cams.forEach((cam) => grid.appendChild(this._tile(cam))); this._built = true; }
      cams.forEach((cam, i) => this._sync(this._tiles.get(cam.id), cam, i));
      // détections
      const ev = r.getElementById("evs"); const evs = (d.incidents || []).filter((x) => cams.find((k) => k.id === x.camera_id)).slice(0, 8);
      ev.hidden = !c.show_events || !evs.length;
      const key = evs.map((x) => x.id + x.analysis_state).join();
      if (r.getElementById("strip").dataset.k !== key) {
        r.getElementById("strip").dataset.k = key; this._evs = evs;
        r.getElementById("strip").innerHTML = evs.map((x, i) => { const s = x.media.find((m) => m.kind === "snapshot"); return `<div class="ev" data-i="${i}"><div class="th" style="${s ? `background-image:url('${this._base}${esc(s.url)}')` : ""}"><span class="${esc(x.category)}">${esc(CAT[x.category] || x.category)}</span><b>${hm(new Date(x.started_at))}</b><i class="lv ${esc(x.level)}"></i></div><p>${esc(x.summary || "Mouvement détecté")}</p></div>`; }).join("");
      }
      const sc = r.getElementById("scs"); sc.hidden = !c.show_shortcuts || !(d.shortcuts || []).length;
      const on = (s) => ["on", "armed_away", "armed_home", "armed_night", "triggered", "locked"].includes(s);
      const lbl = (s) => ({ on: "Activé", off: "Désactivé", disarmed: "Désarmée", armed_away: "Armée", armed_home: "Armée (présence)", armed_night: "Armée (nuit)", unavailable: "Indisponible" }[s] || s);
      const html = (d.shortcuts || []).map((s) => `<button class="sc ${on(s.state) ? "on" : ""}" data-sc="${esc(s.entity_id)}"><i>${I.bolt}</i><span>${esc(s.name)}<small>${esc(lbl(s.state))}</small></span></button>`).join("");
      if (r.getElementById("sclist").innerHTML !== html) r.getElementById("sclist").innerHTML = html;
    }

    // ---------- tuiles
    _tile(cam) {
      const el = document.createElement("div"); el.className = "tile"; el.dataset.cam = cam.id;
      el.innerHTML = `<video muted autoplay playsinline></video><span class="chip n"><i></i><b></b></span><span class="chip m"><i></i><span></span></span><div class="st"><div class="spin"></div></div>`;
      const t = { el, cam: cam.id, video: el.querySelector("video"), hls: null, q: null };
      this._tiles.set(cam.id, t); return el;
    }
    _sync(t, cam, i) {
      if (!t) return;
      const el = t.el; el.style.setProperty("--c", cam.color || PALETTE[i % PALETTE.length]);
      el.querySelector(".n b").textContent = cam.name;
      const m = cam.motion; const mc = el.querySelector(".m");
      mc.hidden = !m || cam.masked; if (m) { mc.classList.toggle("on", m.on); mc.querySelector("span").textContent = m.on ? "Mouvement" : ago(m.last_changed); }
      el.classList.toggle("mot", !!(m && m.on && !cam.masked));
      const st = el.querySelector(".st");
      if (!cam.configured || !cam.enabled) { this._stop(t); st.hidden = false; st.innerHTML = `<b>${esc(cam.name)}</b>À configurer dans SENTINEL`; return; }
      if (cam.masked) { this._stop(t); st.hidden = false; st.dataset.k = "mask"; st.innerHTML = `${I.eyeoff}<b>Vie privée active</b>${this._d.guest ? "" : `<button class="btn pri" data-reveal="${esc(cam.id)}">${I.eye} Afficher l'image</button>`}`; return; }
      if (st.dataset.k === "mask") { st.dataset.k = ""; st.innerHTML = '<div class="spin"></div>'; }
      if (!t.q) this._start(t, cam, this._config.quality === "hd" ? "hd" : "sd");
    }
    async _start(t, cam, q, video) {
      t.q = q; const v = video || t.video;
      try {
        const r = await this._post(`api/cameras/${encodeURIComponent(cam.id)}/live?quality=${q}`);
        const url = this._base + r.url;
        const Hls = await loadHls().catch(() => null);
        if (!(Hls && Hls.isSupported()) && v.canPlayType("application/vnd.apple.mpegurl")) v.src = url;
        else { const h = new Hls({ lowLatencyMode: true, liveSyncDurationCount: 2, maxBufferLength: 6, xhrSetup: (x) => { x.withCredentials = true; } }); h.loadSource(url); h.attachMedia(v); h.on(Hls.Events.ERROR, (_, d) => { if (d.fatal) { h.destroy(); t.q = null; } }); if (video) t.mh = h; else t.hls = h; }
        v.onplaying = () => { const st = t.el.querySelector(".st"); if (!video && st.dataset.k !== "mask") st.hidden = true; };
        v.play().catch(() => {});
        const ka = setInterval(() => this._post(`api/cameras/${encodeURIComponent(cam.id)}/live/keepalive?quality=${q}`).catch(() => {}), 15000);
        if (video) t.mka = ka; else t.ka = ka;
      } catch (e) { if (!video) { t.q = null; const st = t.el.querySelector(".st"); st.hidden = false; st.innerHTML = `<b>${esc(e.message)}</b>`; } else this._toast(e.message); }
    }
    _stop(t) { clearInterval(t.ka); if (t.hls) { try { t.hls.destroy(); } catch { /* */ } t.hls = null; } t.video.removeAttribute("src"); t.q = null; }

    _gridClick(e) {
      const rv = e.target.closest("[data-reveal]");
      if (rv) { e.stopPropagation(); return this._post(`api/cameras/${encodeURIComponent(rv.dataset.reveal)}/privacy`, { masked: false }).then(() => this._refresh()).catch((er) => this._toast(er.message)); }
      const tile = e.target.closest(".tile"); if (!tile) return;
      const cam = this._cams.find((c) => c.id === tile.dataset.cam); if (!cam || cam.masked || !cam.configured) return;
      this._openCamera(cam);
    }

    // ---------- caméra agrandie : HD, orientation, positions, actions
    async _openCamera(cam) {
      const m = document.createElement("div"); m.className = "modal";
      m.innerHTML = `<div class="box"><div class="stage"><button class="ib x" data-x>${I.close}</button><video muted autoplay playsinline controls></video></div>
        <div class="bar"><b style="font:700 15px system-ui">${esc(cam.name)}</b><span class="sp"></span><div class="pills" id="pr"></div>
        ${cam.ptz ? `<div class="pad"><span></span><button data-p="up">${I.up}</button><span></span><button data-p="left" style="transform:rotate(-90deg)">${I.up}</button><span></span><button data-p="right" style="transform:rotate(90deg)">${I.up}</button><span></span><button data-p="down" style="transform:rotate(180deg)">${I.up}</button><span></span></div>` : ""}
        ${this._d.guest ? "" : `<button class="btn" data-a="shot">${I.shot} Capture</button><button class="btn" data-a="mask">${I.eyeoff} Masquer</button>`}</div></div>`;
      this.shadowRoot.appendChild(m);
      const t = this._tiles.get(cam.id); const v = m.querySelector("video");
      this._start(t, cam, "hd", v);
      const close = () => { clearInterval(t.mka); if (t.mh) { t.mh.destroy(); t.mh = null; } m.remove(); };
      try { const ctl = await this._api(`api/cameras/${encodeURIComponent(cam.id)}/controls`); const o = (ctl.presets?.options || []).filter((x) => !/^select_|^none$/i.test(x)); m.querySelector("#pr").innerHTML = o.map((x) => `<button data-pre="${esc(x)}">${esc(x)}</button>`).join(""); } catch { /* */ }
      m.onclick = (e) => {
        if (e.target === m || e.target.closest("[data-x]")) return close();
        const p = e.target.closest("[data-p]"); if (p) return this._post(`api/cameras/${encodeURIComponent(cam.id)}/ptz`, { direction: p.dataset.p, steps: 1 }).catch((er) => this._toast(er.message));
        const pr = e.target.closest("[data-pre]"); if (pr) return this._post(`api/cameras/${encodeURIComponent(cam.id)}/preset`, { option: pr.dataset.pre }).then(() => this._toast("Direction : " + pr.dataset.pre)).catch((er) => this._toast(er.message));
        const a = e.target.closest("[data-a]");
        if (a && a.dataset.a === "shot") this._post(`api/cameras/${encodeURIComponent(cam.id)}/snapshot`).then(() => this._toast("Capture enregistrée")).catch((er) => this._toast(er.message));
        if (a && a.dataset.a === "mask") this._post(`api/cameras/${encodeURIComponent(cam.id)}/privacy`, { masked: true }).then(() => { close(); this._refresh(); }).catch((er) => this._toast(er.message));
      };
    }

    // ---------- détection : image / clip, analyse IA, suppression
    _openEvent(i) {
      const x = this._evs[i]; if (!x) return;
      const snap = x.media.find((mm) => mm.kind === "snapshot"); const clip = x.media.find((mm) => mm.kind === "clip");
      const a = x.analysis || {};
      const m = document.createElement("div"); m.className = "modal";
      m.innerHTML = `<div class="box"><div class="stage"><button class="ib x" data-x>${I.close}</button>${clip ? `<video src="${this._base}${esc(clip.url)}" controls autoplay muted playsinline></video>` : snap ? `<img src="${this._base}${esc(snap.url)}">` : ""}</div>
        <div class="bar"><b style="font:800 22px system-ui">${hm(new Date(x.started_at))}</b><span class="btn" style="cursor:default">${esc(CAT[x.category] || x.category)}</span><span class="sp"></span>${this._d.guest ? "" : `<button class="btn dan" data-del>${I.trash} Supprimer</button>`}</div>
        <div class="ia"><small>✦ ANALYSE IA</small>${esc(a.detail || x.summary || "Pas d'analyse pour cet événement.")}</div></div>`;
      this.shadowRoot.appendChild(m);
      m.onclick = (e) => {
        if (e.target === m || e.target.closest("[data-x]")) return m.remove();
        const d = e.target.closest("[data-del]"); if (!d) return;
        if (!d.classList.contains("armed")) { d.classList.add("armed"); d.innerHTML = `${I.trash} Touchez encore`; setTimeout(() => { if (d.isConnected) { d.classList.remove("armed"); d.innerHTML = `${I.trash} Supprimer`; } }, 3500); return; }
        this._api(`api/incidents/${x.id}?confirm=true`, { method: "DELETE" }).then(() => { this._toast("Événement supprimé"); m.remove(); this._refresh(); }).catch((er) => this._toast(er.message));
      };
    }
  }

  if (!customElements.get("sentinel-vms-card")) customElements.define("sentinel-vms-card", SentinelVmsCard);

  /** Éditeur visuel (Ajouter une carte → SENTINEL VMS) : aucun YAML à écrire. */
  class SentinelVmsCardEditor extends HTMLElement {
    setConfig(config) { this._config = { ...config }; this._draw(); }
    set hass(h) { this._hass = h; if (this._form) this._form.hass = h; else this._draw(); }
    _schema() {
      const app = (this._config.mode || "app") === "app";
      return [
        { name: "mode", selector: { select: { mode: "box", options: [{ value: "compact", label: "Carte : direct, détections, raccourcis" }, { value: "app", label: "Application complète (menu, relecture, coffre-fort)" }] } } },
        { name: "title", selector: { text: {} } },
        ...(app ? [{ name: "height", selector: { text: {} } }] : [
          { name: "quality", selector: { select: { mode: "dropdown", options: [{ value: "sd", label: "Légère (SD, recommandé)" }, { value: "hd", label: "Haute définition (HD)" }] } } },
          { name: "cameras", selector: { text: { multiple: true } } },
          { type: "grid", name: "", schema: [{ name: "show_events", selector: { boolean: {} } }, { name: "show_shortcuts", selector: { boolean: {} } }] },
        ]),
      ];
    }
    _draw() {
      if (!this._hass || !this._config) return;
      if (!this._form) {
        this._form = document.createElement("ha-form");
        this._form.computeLabel = (x) => ({ mode: "Affichage", title: "Titre", height: "Hauteur (ex. 100vh, 720px)", quality: "Qualité du direct", cameras: "Caméras affichées (identifiants SENTINEL, vide = toutes)", show_events: "Dernières détections", show_shortcuts: "Raccourcis" }[x.name] || x.name);
        this._form.addEventListener("value-changed", (e) => {
          const cfg = { ...e.detail.value };
          Object.keys(cfg).forEach((k) => { if (cfg[k] === "" || (Array.isArray(cfg[k]) && !cfg[k].length)) delete cfg[k]; });
          this._config = cfg; this._form.schema = this._schema();
          this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: cfg }, bubbles: true, composed: true }));
        });
        this.appendChild(this._form);
      }
      this._form.hass = this._hass; this._form.data = { mode: "app", ...this._config }; this._form.schema = this._schema();
    }
  }
  if (!customElements.get("sentinel-vms-card-editor")) customElements.define("sentinel-vms-card-editor", SentinelVmsCardEditor);
  window.customCards = window.customCards || [];
  if (!window.customCards.find((c) => c.type === "sentinel-vms-card"))
    window.customCards.push({ type: "sentinel-vms-card", name: "SENTINEL VMS", description: "Vidéosurveillance SENTINEL : caméras en direct, détections IA, raccourcis, ou l'application complète", preview: true, documentationURL: "https://github.com/nktine/sentinel-vms" });
  console.info(`%c SENTINEL VMS %c carte ${VERSION} `, "background:#3d7bff;color:#fff;font-weight:700;border-radius:4px 0 0 4px", "background:#0b1424;color:#5ff0ff;border-radius:0 4px 4px 0");
})();

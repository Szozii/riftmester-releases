/* RiftMester 3.0 – cinematic réteg (rm3.js). Nem nyúl az app.js-hez, az adatkezeléshez és az üzleti logikához; a szinkron nem írja felül.
   Csak a meglévő DOM-szerződésekre épül: osztályok (.hero, .ch-tile, .tier-row ...), data-pick / data-fav attribútumok (az app saját, delegált
   kattintáskezelői intézik), és az app saját API-ja (/api/static, /api/settings, /api/tierlist). Ha valami hiányzik, a rész csendben kimarad.
   Modulok: 1) hős-banner rétegek  2) hőskártyák  3) Tier List sávok / Meta toplista  4) üres állapotok (Build, Kedvencek).
   Mozgás: csak transform/opacity; prefers-reduced-motion és fx-off/fx-lite esetén a folyamatos animációk állnak. */
(function () {
  "use strict";
  const doc = document, body = doc.body;
  const $ = (s, r = doc) => r.querySelector(s), $$ = (s, r = doc) => Array.prototype.slice.call(r.querySelectorAll(s));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const lang = () => { try { if (window.RM_WEB && RM_WEB.lang) return RM_WEB.lang() === "en" ? "en" : "hu"; } catch (e) { /* */ } return (doc.documentElement.lang || "hu").slice(0, 2) === "en" ? "en" : "hu"; };
  const fmt = (n) => Number(n || 0).toLocaleString(lang() === "en" ? "en-US" : "hu-HU");
  const wrCls = (w) => (w >= 52 ? "g" : w >= 49 ? "m" : "b");   // ugyanaz a küszöb, mint az app.js-ben
  const TX = {
    hu: { view: "Nézet", bands: "Sávok", list: "Lista", sort: "Rendezés", games: "Meccsek", wr: "Nyerési ráta", heroes: "hős", avg: "átl. WR", matches: "meccs",
      note: "A népszerűséget a lejátszott meccsek száma adja. Pick- és ban-ráta nem érhető el, ezért nem szerepel.", strongest: "Legerősebb S-szintű hősök", popular: "Legnépszerűbb hősök",
      sugB: "Egy kattintás megnyitja a hős buildjét (Solo/Duo adat).", sugF: "A szív ikonnal kedvencnek jelölheted őket, a kártyára kattintva megnyílik a build.",
      cur: "Legutóbbi", atk: "Támadás", def: "Védelem", mag: "Varázs", dif: "Nehézség", tierNote: "Az S–D besorolás a forrásadatból származik." },
    en: { view: "View", bands: "Tiers", list: "List", sort: "Sort", games: "Games", wr: "Win rate", heroes: "champs", avg: "avg WR", matches: "games",
      note: "Popularity is the number of games played. Pick and ban rates are not available, so they are not shown.", strongest: "Strongest S-tier champions", popular: "Most popular champions",
      sugB: "One click opens the champion's build (Solo/Duo data).", sugF: "Use the heart to favourite them; click a card to open the build.",
      cur: "Last viewed", atk: "Attack", def: "Defense", mag: "Magic", dif: "Difficulty", tierNote: "The S–D tiers come from the source data." },
  };
  const tx = (k) => TX[lang()][k];
  const RMQ = matchMedia("(prefers-reduced-motion: reduce)");
  let raf = 0; const queue = new Set();   // több, különböző feladat is sorba állhat egy képkockára (egy közös foglalat elnyelte a másikat)
  const later = (fn) => { queue.add(fn); if (raf) return; raf = requestAnimationFrame(() => { raf = 0; const fns = Array.from(queue); queue.clear(); fns.forEach((f) => { try { f(); } catch (e) { if (window.console) console.error("rm3:", e); } }); }); };   // egy hibás feladat ne nyelje el a sorban utána következőket

  /* ---------------------------------------------------------------- adatok (az app saját API-ján át; a webes shim cache-eli) */
  const api = (p) => (window.RM_WEB && RM_WEB.api ? RM_WEB.api(p) : fetch(p).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }));
  let STATIC = null, TIER = null, TIERMAP = {}, pS = null, pT = null;
  const getStatic = () => pS || (pS = api("/api/static").then((d) => (STATIC = (d && d.champions) || {})).catch(() => (STATIC = {})));
  const getTier = () => pT || (pT = (async () => {
    try {
      const s = await api("/api/settings"); const rank = (s && s.default_rank) || "emerald_plus";
      const d = await api("/api/tierlist?mode=solo&rank=" + encodeURIComponent(rank) + "&role=auto");
      TIER = (d && d.list) || [];
    } catch (e) { TIER = []; }
    TIERMAP = {}; TIER.forEach((x) => { TIERMAP[x.key] = x; }); return TIER;
  })());
  const ddBase = () => { const i = $("#champList img, .ch-tile img, .tr-img"); const m = i && /^(.*?)\/cdn\//.exec(i.src || ""); return m ? m[1] : "https://ddragon.leagueoflegends.com"; };
  const artFor = (id) => ddBase() + "/cdn/img/champion/loading/" + id + "_0.jpg";
  const idFromSrc = (src) => { const m = /\/champion\/([\w.]+)\.png/.exec(src || ""); return m ? m[1] : ""; };

  /* képbetöltés: a háttérkép csak a látótér közelében kerül a --art változóba. A kártyarácsnál (akár 173 elem) NEM kártyánként figyelünk:
     12 kártyás csoportonként egyetlen őr-elemet (kb. 15 megfigyelt elem 173 helyett), mert a kártyánkénti IntersectionObserver
     minden képkockán számolt, és ez a görgetés p95 képkockaidejét megduplázta (profilozással igazolva). */
  const setArt = (el) => { if (el && el.dataset.art && !el.style.getPropertyValue("--art")) el.style.setProperty("--art", 'url("' + el.dataset.art + '")'); };
  const GROUP = 12;
  const io = "IntersectionObserver" in window ? new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return; io.unobserve(e.target); (e.target.__grp || []).forEach(setArt);
  }), { rootMargin: "400px" }) : null;
  const lazyArt = (el) => setArt(el);   // kis darabszám (dobogó, javaslatkártyák): azonnal
  function lazyGrid(arts) {
    if (!io) { arts.forEach(setArt); return; }
    for (let i = 0; i < arts.length; i += GROUP) { const a = arts[i]; a.__grp = arts.slice(Math.max(0, i - GROUP), i + 2 * GROUP); io.observe(a); }   // az őr betölti az előző és a következő csoportot is (ugrásos görgetésnél sem marad üres kártya)
  }

  /* ================================================================ 1) HŐS-BANNER: rétegek, mélység, fény */
  function initHero() {
    const hero = $("#hero"), img = $("#heroImg");
    if (!hero || !img || hero.dataset.rm3) return; hero.dataset.rm3 = "1";
    let sparks = ""; for (let i = 0; i < 14; i++) {
      const x = (7 + ((i * 53) % 86)), s = 2 + (i % 3), d = 7 + ((i * 5) % 7), dl = -((i * 1.7) % d), o = (.45 + (i % 4) * .13).toFixed(2), dx = ((i % 2) ? 1 : -1) * (14 + (i % 5) * 9);
      sparks += '<b style="--x:' + x + '%;--s:' + s + 'px;--d:' + d + 's;--dl:' + dl.toFixed(1) + 's;--o:' + o + ';--dx:' + dx + 'px"></b>';
    }
    img.insertAdjacentHTML("afterend", '<i class="rm-grid" aria-hidden="true"></i><i class="rm-fog" aria-hidden="true"></i><i class="rm-sparks" aria-hidden="true">' + sparks + '</i><i class="rm-light" aria-hidden="true"></i>');
    hero.insertAdjacentHTML("beforeend", '<svg class="rm-rune" viewBox="0 0 200 200" aria-hidden="true"><g fill="none" stroke="currentColor"><circle cx="100" cy="100" r="96" stroke-width="1" stroke-dasharray="1 7"/><circle cx="100" cy="100" r="84" stroke-width="1.4" stroke-dasharray="46 10 4 10"/><circle cx="100" cy="100" r="70" stroke-width=".8"/><path d="M100 8v14M100 178v14M8 100h14M178 100h14" stroke-width="2"/><path d="M100 30l7 7-7 7-7-7zM100 156l7 7-7 7-7-7z" stroke-width="1.2"/></g></svg>');
    // a folyamatos banner-animációk szünetelnek, ha a banner nem látszik (másik oldal, legörgetve)
    if ("IntersectionObserver" in window) new IntersectionObserver((es) => hero.classList.toggle("rm-off", !es[es.length - 1].isIntersecting)).observe(hero);
    const sync = () => hero.classList.toggle("rm-empty", !/url\(/.test(img.style.backgroundImage || ""));
    new MutationObserver(sync).observe(img, { attributes: true, attributeFilter: ["style"] }); sync();
    let q = 0, le = null;
    hero.addEventListener("pointermove", (e) => {
      if (RMQ.matches) return; le = e; if (q) return;
      q = requestAnimationFrame(() => { q = 0; const r = hero.getBoundingClientRect(); hero.style.setProperty("--lx", ((le.clientX - r.left) / r.width * 100).toFixed(1) + "%"); hero.style.setProperty("--ly", ((le.clientY - r.top) / r.height * 100).toFixed(1) + "%"); });
    }, { passive: true });
  }

  /* ================================================================ 2) HŐSKÁRTYÁK (Champions, Kedvencek) */
  let TAGTXT = null;
  const tagMap = () => { if (TAGTXT) return TAGTXT; const m = {}; $$("[data-tag]").forEach((c) => { m[c.dataset.tag] = c.textContent.trim(); }); if (Object.keys(m).length > 2) TAGTXT = m; return m; };
  const lastChamp = () => { try { return localStorage.getItem("rm_last_champ"); } catch (e) { return null; } };
  function enhanceTiles() {
    const tiles = $$(".ch-tile:not([data-rm])"); if (!tiles.length) return;
    const arts = [];
    if (!STATIC || !TIER) { Promise.all([getStatic(), getTier()]).then(() => later(enhanceTiles)); return; }   // adat nélkül nem jelöljük késznek: az alap kártyastílus addig is működik
    const tm = tagMap(), last = lastChamp();
    tiles.forEach((tile) => {
      const key = tile.dataset.pick, im = $("img", tile), sd = STATIC && STATIC[key], tr = TIERMAP[key];
      tile.dataset.rm = "1";
      const id = (sd && sd.id) || idFromSrc(im && im.src);
      const nm = $(".nm", tile);
      const tags = ((sd && sd.tags) || []).slice(0, 2).map((t) => "<em>" + esc(tm[t] || t) + "</em>").join("");
      const inf = sd && sd.info, bars = inf ? [["atk", "attack"], ["def", "defense"], ["mag", "magic"], ["dif", "difficulty"]].map((p) =>
        '<span class="rm-bar" title="' + tx(p[0]) + " " + inf[p[1]] + '/10"><b>' + tx(p[0]) + '</b><i style="--v:' + inf[p[1]] * 10 + '%"></i></span>').join("") : "";
      const stat = tr ? '<div class="rm-stat"><b class="' + wrCls(tr.wr) + '">' + tr.wr.toFixed(1) + "%</b><span>" + fmt(tr.games) + " " + tx("matches") + "</span></div>" : "";
      const badge = tr ? '<span class="rm-tier t-' + esc(tr.tier) + '">' + esc(tr.tier) + "</span>" : "";
      const flag = last && String(last) === String(key) ? '<i class="rm-flag">' + tx("cur") + "</i>" : "";
      tile.insertAdjacentHTML("afterbegin", '<i class="rm-art"' + (id ? ' data-art="' + artFor(id) + '"' : "") + "></i>" + badge + flag);
      const info = doc.createElement("div"); info.className = "rm-info";
      if (nm) info.appendChild(nm);
      info.insertAdjacentHTML("beforeend", (sd && sd.title ? "<small>" + esc(sd.title) + "</small>" : "") + stat + '<div class="rm-more">' + (tags ? '<div class="rm-tags">' + tags + "</div>" : "") + bars + "</div>");
      tile.appendChild(info);
      const art = $(".rm-art", tile); if (art && art.dataset.art) arts.push(art);
      tile.classList.toggle("rm-current", !!flag);
    });
    lazyGrid(arts);
  }

  /* ================================================================ 3) TIER LIST (sávok) / META (népszerűségi toplista) */
  const VIEW = (() => { try { return Object.assign({ layout: "bands", sort: "games" }, JSON.parse(localStorage.getItem("rm3_view") || "{}")); } catch (e) { return { layout: "bands", sort: "games" }; } })();
  const saveView = () => { try { localStorage.setItem("rm3_view", JSON.stringify(VIEW)); } catch (e) { /* privát mód */ } };
  // szerepnevek: az app sorai/tooltipjei "Support / Középső / Alsó (ADC)" szavakat használnak, a szűrők "Támogató / Közép / ADC"-t; az oldalon látható szűrő-feliratokhoz igazítjuk
  const ROLE_RX = [["support", /^(support|támogat)/i], ["adc", /(adc|alsó|bot)/i], ["jungle", /(dzsungel|jungle)/i], ["mid", /(közép|mid)/i], ["top", /(felső|top)/i]];
  const roleLabel = (box, txt) => { const k = (ROLE_RX.find((r) => r[1].test(txt)) || [])[0]; const c = k && $('[data-trole="' + k + '"]', box); return c ? c.textContent.trim() : txt; };
  const scrape = (box) => $$(".tier-row", box).map((r) => ({
    key: r.dataset.pick, icon: ($(".tr-img", r) || {}).src || "", name: ($(".tr-name", r) || {}).textContent || "", tier: (($(".tr-tier", r) || {}).textContent || "B").trim(),
    role: roleLabel(box, (($(".tr-role", r) || {}).textContent || "").trim()), wr: parseFloat(($(".tr-wr", r) || {}).textContent) || 0, games: parseInt((($(".tr-games b", r) || {}).textContent || "0").replace(/\D/g, ""), 10) || 0, el: r,
  }));
  const chipHtml = (x, i) => '<button class="rm-chip ' + wrCls(x.wr) + '" data-pick="' + esc(x.key) + '" data-sub="' + esc(x.role) + " · " + fmt(x.games) + " " + tx("matches") + '"' + (i < 40 ? ' style="--i:' + i + '"' : "") + ">" +
    '<img src="' + esc(x.icon) + '" alt="" loading="lazy"><b>' + esc(x.name) + "</b><span>" + x.wr.toFixed(1) + "%</span></button>";
  function bandsHtml(items) {
    let i = 0; const order = ["S", "A", "B", "C", "D"]; items.forEach((x) => { if (order.indexOf(x.tier) < 0) order.push(x.tier); });
    return '<div class="rm-bands">' + order.map((T) => {
      const g = items.filter((x) => x.tier === T).sort((a, b) => b.wr - a.wr || b.games - a.games); if (!g.length) return "";
      const avg = g.reduce((s, x) => s + x.wr, 0) / g.length;
      return '<section class="rm-band t-' + esc(T) + '"><header><span class="rm-hex">' + esc(T) + "</span><div><b>" + g.length + " " + tx("heroes") + "</b><small>" + tx("avg") + " " + avg.toFixed(1) + "%</small></div></header>" +
        '<div class="rm-chips">' + g.map((x) => chipHtml(x, i++)).join("") + "</div></section>";
    }).join("") + '<p class="rm-note">' + tx("tierNote") + "</p></div>";
  }
  function metaHtml(items, sort) {
    const L = items.slice().sort(sort === "wr" ? (a, b) => b.wr - a.wr || b.games - a.games : (a, b) => b.games - a.games || b.wr - a.wr);
    const max = Math.max.apply(null, L.map((x) => x.games).concat(1)), top = L.slice(0, 3), pod = [top[1], top[0], top[2]];
    const cls = ["p2", "p1", "p3"], rank = [2, 1, 3];
    const podium = '<div class="rm-podium">' + pod.map((x, k) => !x ? "" :
      '<button class="rm-pod ' + cls[k] + '" data-pick="' + esc(x.key) + '"><i class="rm-art" data-art="' + artFor(idFromSrc(x.icon)) + '"></i><span class="rm-rank">' + rank[k] + "</span>" +
      '<div class="rm-pod-in"><b>' + esc(x.name) + "</b><small>" + esc(x.role) + "</small><strong>" + (sort === "wr" ? x.wr.toFixed(1) + "%" : fmt(x.games)) + "<em>" + (sort === "wr" ? fmt(x.games) + " " + tx("matches") : tx("matches")) + "</em></strong>" +
      '<span class="rm-pill ' + wrCls(x.wr) + '">' + (sort === "wr" ? "" : x.wr.toFixed(1) + "%") + "</span></div></button>").join("") + "</div>";
    const rows = L.slice(3).map((x, i) => '<button class="rm-mrow" data-pick="' + esc(x.key) + '"><span class="n">' + (i + 4) + '</span><img src="' + esc(x.icon) + '" alt="" loading="lazy"><b>' + esc(x.name) + "</b><small>" + esc(x.role) +
      '</small><span class="bar"><i style="width:' + Math.max(2, Math.round(100 * x.games / max)) + '%"></i><em>' + fmt(x.games) + '</em></span><strong class="' + wrCls(x.wr) + '">' + x.wr.toFixed(1) + "%</strong></button>").join("");
    return '<div class="rm-meta">' + podium + '<div class="rm-mrows">' + rows + '</div><p class="rm-note">' + tx("note") + "</p></div>";
  }
  function viewBar(kind) {
    const on = (a, b) => (a === b ? " on" : "");
    return '<div class="ch-chips rm-viewbar"><span class="sort-lbl">' + (kind === "meta" ? tx("sort") : tx("view")) + ":</span>" + (kind === "meta"
      ? '<button class="ch-chip sm' + on(VIEW.sort, "games") + '" data-rmsort="games">' + tx("games") + '</button><button class="ch-chip sm' + on(VIEW.sort, "wr") + '" data-rmsort="wr">' + tx("wr") + "</button>"
      : '<button class="ch-chip sm' + on(VIEW.layout, "bands") + '" data-rmview="bands">' + tx("bands") + '</button><button class="ch-chip sm' + on(VIEW.layout, "list") + '" data-rmview="list">' + tx("list") + "</button>") + "</div>";
  }
  const kindOf = (box) => (box.id === "metaContent" ? "meta" : "tier");
  function renderView(box) {
    const bodyEl = $(".tier-body", box), list = bodyEl && $(".tier-list", bodyEl); if (!list) return;
    const kind = kindOf(box), items = box.__rm || (box.__rm = scrape(box)); if (!items.length) return;
    $$(".rm-view", bodyEl).forEach((n) => n.remove());
    bodyEl.classList.remove("rm-hide-orig");
    if (kind === "meta") { bodyEl.insertAdjacentHTML("afterbegin", '<div class="rm-view">' + metaHtml(items, VIEW.sort) + "</div>"); bodyEl.classList.add("rm-hide-orig"); }
    else if (VIEW.layout === "bands") { bodyEl.insertAdjacentHTML("afterbegin", '<div class="rm-view">' + bandsHtml(items) + "</div>"); bodyEl.classList.add("rm-hide-orig"); }
    else { // lista: az app saját sorai, a közös S.tierSort állapottól függetlenül nyerési ráta szerint rendezve
      items.slice().sort((a, b) => b.wr - a.wr || b.games - a.games).forEach((x, i) => { list.appendChild(x.el); const n = $(".tr-no", x.el); if (n) n.textContent = i + 1; });
    }
    $$("[data-art]", bodyEl).forEach(lazyArt);
  }
  function processTier(box) {
    const bodyEl = $(".tier-body", box), list = bodyEl && $(".tier-list", bodyEl); if (!list) return;
    if (!$(".rm-viewbar", box)) { const chips = $$(".ch-chips", box); const anchor = chips[chips.length - 1]; if (anchor) anchor.insertAdjacentHTML("afterend", viewBar(kindOf(box))); }
    if (list.dataset.rm) return; list.dataset.rm = "1"; box.__rm = null;
    box.classList.add("rm-" + kindOf(box)); renderView(box); fixRoles(box);
  }
  // az eredeti sorok (Lista nézet) szerepnevét is egységesítjük
  const fixRoles = (box) => $$(".tier-row .tr-role", box).forEach((el) => { const t = roleLabel(box, el.textContent.trim()); if (t !== el.textContent.trim()) el.textContent = t; });
  doc.addEventListener("click", (e) => {
    const v = e.target.closest("[data-rmview]"), s = e.target.closest("[data-rmsort]");
    const t = v || s; if (!t) return; const box = t.closest("#tierContent, #metaContent"); if (!box) return;
    if (v) VIEW.layout = v.dataset.rmview; else VIEW.sort = s.dataset.rmsort; saveView();
    $$("[data-rmview],[data-rmsort]", box).forEach((b) => b.classList.toggle("on", b === t)); renderView(box);
  });

  /* ================================================================ 4) ÜRES ÁLLAPOTOK */
  const sugCard = (x, mode) => '<div class="rm-sug-card" ' + (mode === "fav" ? 'data-pick="' + esc(x.key) + '"' : 'data-rmpick="' + esc(x.key) + '" role="button" tabindex="0"') + '><i class="rm-art" data-art="' + artFor(x.id) + '"></i>' +
    (mode === "fav" ? '<span class="fav-heart" data-fav="' + esc(x.key) + '" title="♥"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 21C5 16 3 11.5 3 8.5 3 5.5 5.5 4 8 4c1.7 0 3.1.9 4 2.3C12.9 4.9 14.3 4 16 4c2.5 0 5 1.5 5 4.5 0 3-2 7.5-9 12.5z"/></svg></span>' : "") +
    '<span class="rm-tier t-' + esc(x.tier) + '">' + esc(x.tier) + '</span><div class="rm-info"><span class="nm">' + esc(x.name) + '</span><div class="rm-stat"><b class="' + wrCls(x.wr) + '">' + x.wr.toFixed(1) + '%</b><span title="' + fmt(x.games) + " " + tx("matches") + '">' + fmt(x.games) + "</span></div></div></div>";
  const sugHtml = (title, hint, cards) => '<section class="rm-sug"><h3>' + esc(title) + "</h3><p>" + esc(hint) + '</p><div class="rm-sug-row">' + cards + "</div></section>";
  function pickByKey(key) {   // a meglévő felületen át: Champions oldal → a csempe saját (delegált) kattintáskezelője
    const nav = $('.nav-btn[data-page="champions"]'); if (!nav) return; nav.click();
    const tile = $('#champContent .ch-tile[data-pick="' + key + '"]'); if (tile) tile.click();
  }
  function emptyBuild() {
    const ph = $("#placeholder.is-empty"); if (!ph || ph.querySelector(".rm-sug") || ph.dataset.rmBusy) return; ph.dataset.rmBusy = "1";
    getTier().then((list) => {
      delete ph.dataset.rmBusy; if (!ph.isConnected || ph.querySelector(".rm-sug")) return;
      const top = list.filter((x) => x.tier === "S").sort((a, b) => b.wr - a.wr).slice(0, 6); if (!top.length) return;
      ph.insertAdjacentHTML("beforeend", sugHtml(tx("strongest"), tx("sugB"), top.map((x) => sugCard(x, "build")).join(""))); $$("[data-art]", ph).forEach(lazyArt);
    });
  }
  function emptyFav() {
    const fc = $("#favContent"), soon = fc && $(".soon", fc); if (!soon || $(".rm-sug", fc) || fc.dataset.rmBusy) return; fc.dataset.rmBusy = "1";
    getTier().then((list) => {
      delete fc.dataset.rmBusy; const s2 = $(".soon", fc); if (!s2 || $(".rm-sug", fc)) return;
      const top = list.slice().sort((a, b) => b.games - a.games).slice(0, 6); if (!top.length) return;
      s2.insertAdjacentHTML("afterend", sugHtml(tx("popular"), tx("sugF"), top.map((x) => sugCard(x, "fav")).join(""))); $$("[data-art]", fc).forEach(lazyArt);
    });
  }
  doc.addEventListener("click", (e) => { const c = e.target.closest("[data-rmpick]"); if (c) pickByKey(c.dataset.rmpick); });
  doc.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("[data-rmpick]")) { e.preventDefault(); pickByKey(e.target.dataset.rmpick); } });

  /* mobil alsó sáv: az aktív elem automatikusan a sáv közepére görget, ha a sáv szűkebb a tartalmánál (keskeny telefon, Kedvencek/Beállítások) */
  const bar = $(".sidebar");
  if (bar) new MutationObserver(() => later(() => {
    if (bar.scrollWidth <= bar.clientWidth + 1) return; const on = $(".nav-btn.on", bar); if (!on) return;
    if (on.offsetLeft >= bar.scrollLeft && on.offsetLeft + on.offsetWidth <= bar.scrollLeft + bar.clientWidth) return;   // már teljesen látszik
    bar.scrollTo({ left: Math.max(0, on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2), behavior: RMQ.matches ? "auto" : "smooth" });
  })).observe(bar, { subtree: true, attributes: true, attributeFilter: ["class"] });

  /* ================================================================ összekötés */
  function tick() { initHero(); enhanceTiles(); const t = $("#tierContent"), m = $("#metaContent"); if (t) processTier(t); if (m) processTier(m); emptyBuild(); emptyFav(); }
  const root = $(".appmain") || body;
  new MutationObserver(() => later(tick)).observe(root, { childList: true, subtree: true });
  getStatic(); getTier(); tick();
})();

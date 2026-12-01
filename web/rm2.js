/* RiftMester 2.0 – kis kiegészítő (rm2.js). Nem nyúl az adatkezeléshez és az üzleti logikához.
   HUD-keret, üres állapotok, champion-csempe tilt, beállítás-szekciók tisztítása. Függőségei: a DOM-azonosítók/osztályok (docs/RIFTMESTER-UI.md), JS-függvény nem. */
(function () {
  "use strict";
  const hero = document.getElementById("hero");
  if (hero && !hero.querySelector(".rm-hud")) {
    const h = document.createElement("i");
    h.className = "rm-hud"; h.setAttribute("aria-hidden", "true");
    hero.appendChild(h);
  }
  // mobil alsó sáv: a jobb oldali elhalványítás eltűnik, ha a végére értünk (jelzi, hogy görgethető)
  const sb = document.querySelector(".sidebar");
  if (sb) {
    const upd = () => sb.classList.toggle("rm-end", sb.scrollLeft + sb.clientWidth >= sb.scrollWidth - 4);
    sb.addEventListener("scroll", upd, { passive: true }); addEventListener("resize", upd); upd();
  }
  // üres állapot (nincs kiválasztott hős): cinematic kártya + két gomb a meglévő oldalakra. Az app.js-hez nem nyúl.
  const ph = document.getElementById("placeholder"), pt = document.getElementById("placeholderText");
  if (ph && pt) {
    const sync = () => {
      const sp = ph.querySelector(".spinner");
      const empty = !!sp && sp.style.display === "none" && !pt.querySelector(".err");
      ph.classList.toggle("is-empty", empty);
      if (empty && !ph.querySelector(".rm-cta")) pt.insertAdjacentHTML("afterend",
        '<div class="rm-cta"><button type="button" data-go="tierlist">Tier List</button><button type="button" data-go="champions">Champions</button></div>');
    };
    new MutationObserver(sync).observe(ph, { subtree: true, childList: true, attributes: true, characterData: true });
    sync();
  }
  // beállítások: a webes nézetben a web.css elrejti az appfüggő sorokat; az így üressé vált szekciót (csak cím) is elrejtjük
  const sbody = document.getElementById("settingsBody");
  if (sbody) {
    const prune = () => sbody.querySelectorAll(".set-sec").forEach((sec) => {
      sec.classList.remove("rm-empty");
      if (getComputedStyle(sec).display === "none") return;  // a web.css már elrejtette
      const any = [...sec.children].some((c) => c.tagName !== "H3" && getComputedStyle(c).display !== "none");
      sec.classList.toggle("rm-empty", !any);
    });
    new MutationObserver(prune).observe(sbody, { childList: true });
    new MutationObserver(prune).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    prune();
  }
  // champion csempe: 3D tilt + fényfolt. Csak finom mutatóeszközön, mozgáscsökkentés/fx-off/lite nélkül; egyszerre egy elem, rAF-fal.
  const FINE = matchMedia("(hover: hover) and (pointer: fine)"), RM = matchMedia("(prefers-reduced-motion: reduce)");
  let cur = null, q = 0, last = null;
  const tiltOk = () => FINE.matches && !RM.matches && !document.hidden && !document.body.classList.contains("fx-off") && !document.body.classList.contains("fx-lite");
  const untilt = () => { if (cur) { cur.classList.remove("rm-tilt"); ["--rx", "--ry", "--gx", "--gy"].forEach((v) => cur.style.removeProperty(v)); } cur = null; };
  document.addEventListener("pointermove", (e) => {
    if (!tiltOk()) { untilt(); return; }
    last = e; if (q) return;
    q = requestAnimationFrame(() => {
      q = 0; const t = last.target.closest && last.target.closest(".ch-tile");
      if (t !== cur) { untilt(); cur = t; if (t) t.classList.add("rm-tilt"); }
      if (!t) return;
      const r = t.getBoundingClientRect(), x = (last.clientX - r.left) / r.width, y = (last.clientY - r.top) / r.height;
      t.style.setProperty("--rx", ((.5 - y) * 12).toFixed(2) + "deg"); t.style.setProperty("--ry", ((x - .5) * 14).toFixed(2) + "deg");
      t.style.setProperty("--gx", (x * 100).toFixed(0) + "%"); t.style.setProperty("--gy", (y * 100).toFixed(0) + "%");
    });
  }, { passive: true });
  document.addEventListener("pointerleave", untilt); addEventListener("blur", untilt);
  // kedvencek üres állapota: gomb a Champions oldalra (a szív ikonnal itt lehet hozzáadni)
  const fc = document.getElementById("favContent");
  if (fc) {
    const favCta = () => { const em = fc.querySelector(".empty, .soon"); if (em && !em.querySelector(".rm-cta")) em.insertAdjacentHTML("beforeend", '<div class="rm-cta"><button type="button" data-go="champions">Champions</button></div>'); };
    new MutationObserver(favCta).observe(fc, { childList: true, subtree: true }); favCta();
  }
  // data-go gombok: a meglévő oldalsáv-gombot kattintják meg, így nem függnek az app belső (a lefordított asztali buildben átnevezett) függvényeitől
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-go]");
    const nav = b && document.querySelector('.nav-btn[data-page="' + b.dataset.go + '"]');
    if (nav) nav.click();
  });
})();

// Une page de lecture : repère latéral, blocs à ouvrir, figures chargées à l'approche, formules ajustées.
import { BLOCS, garder } from "./place.js";
import { brancher, ouvrirVers } from "./preuve.js";
import { composer, image, repos } from "./maths.js";

const main = document.getElementById("contenu");
const ancre = CSS.supports("overflow-anchor", "auto"), tenir = ancre ? f => f() : garder; // le navigateur garde lui-même la place de ce qu'on lit ; Safari ne sait pas le faire

export function lancer(importer) {
  brancher(main);
  main.querySelectorAll(".source code").forEach(c => { c.innerHTML = c.innerHTML.replace(/[/_]/g, "$&<wbr>"); }); // un chemin se coupe après « / » ou « _ »

  // Le repère latéral suit la lecture.
  const liens = [...document.querySelectorAll(".repere a")].map(a => ({ a, el: document.getElementById(decodeURIComponent(a.hash.slice(1))) })).filter(x => x.el);
  if (liens.length) {
    let ici = null, prevu = 0;
    const situer = () => {
      prevu = 0; const bas = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
      let c = null; for (const x of liens) if (x.el.getBoundingClientRect().top <= Math.min(180, innerHeight / 4)) c = x;
      if (bas) c = liens.filter(x => x.el.getBoundingClientRect().top < innerHeight).pop() || c;
      if (c === ici) return; ici?.a.removeAttribute("aria-current"); ici = c; c?.a.setAttribute("aria-current", "true");
      const cote = document.querySelector(".repere"), y = c && c.a.offsetTop; if (!c) cote.scrollTop = 0; else if (y < cote.scrollTop + 20 || y > cote.scrollTop + cote.clientHeight - 40) cote.scrollTop = y - cote.clientHeight / 2; // une longue liste défile dans sa colonne
    };
    addEventListener("scroll", () => { prevu ||= requestAnimationFrame(situer); }, { passive: true }); addEventListener("resize", situer); situer();
  }

  // Schémas et figures : à l'approche de l'écran, puis le reste quand la machine est au repos. Rien ne bouge sous les yeux.
  const attente = new Set(main.querySelectorAll("[data-schema],[data-fig]"));
  const charger = async el => {
    if (!attente.delete(el)) return;
    try { const m = await importer(el.dataset.schema ? "./theme/visionneuse.js" : "./figures/index.js"); tenir(el.dataset.schema ? () => m.monter(el) : await m.prendre(el)); }
    catch (e) { console.warn("figure non chargée", el.dataset.schema || el.dataset.fig, e); } // reste sa légende
  };
  const obs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { obs.unobserve(e.target); charger(e.target); } }), { rootMargin: "900px" });
  const vues0 = location.hash ? [] : [...attente].filter(e => e.getBoundingClientRect().top < innerHeight); // celle que l'on voit en arrivant passe avant tout le reste
  const premiere = vues0.length && Promise.race([Promise.all(vues0.map(charger)), new Promise(r => setTimeout(r, 1500))]);
  attente.forEach(e => obs.observe(e));
  const chargees = new Promise(r => (document.readyState === "complete" ? r() : addEventListener("load", r))).then(async () => { // le module peut finir après « load »
    await new Promise(r => setTimeout(r, 400)); while (attente.size) { await repos(); const [el] = attente; if (el) await charger(el); }
  });

  // Arrivé par un lien vers une section ou une démonstration : elle s'ouvre. Page rechargée : on retrouve le bloc qu'on lisait.
  // L'endroit reste en place pendant que les formules, les polices et les figures du dessus se posent. Le premier geste du lecteur rend la main.
  const visee = ouvrirVers(decodeURIComponent(location.hash.slice(1))), blocs = [...main.querySelectorAll(BLOCS)], cle = "lu " + location.pathname, nouvelle = performance.getEntriesByType("navigation")[0]?.type === "navigate";
  if (visee?.matches("details")) visee.open = true;
  let caler = null;
  if (nouvelle) caler = visee && (() => visee.scrollIntoView({ block: "start", behavior: "instant" }));
  else try { const [i, y] = JSON.parse(sessionStorage.getItem(cle)), b = blocs[i]; caler = b && (() => { const r = b.getBoundingClientRect(), d = r.top - Math.max(y, innerHeight / 3 - r.height); if (Math.abs(d) >= 1) scrollBy({ top: d, behavior: "instant" }); }); } catch {}
  if (caler) {
    const garde = new ResizeObserver(caler), gestes = ["wheel", "touchstart", "pointerdown", "keydown", "hashchange", "blur"];
    const lacher = () => { garde.disconnect(); removeEventListener("load", caler); gestes.forEach(g => removeEventListener(g, lacher, true)); };
    garde.observe(main); caler(); addEventListener("load", caler); gestes.forEach(g => addEventListener(g, lacher, { capture: true, passive: true })); setTimeout(lacher, 12000);
  }
  addEventListener("pagehide", () => { const i = scrollY > 4 ? blocs.findIndex(b => b.getBoundingClientRect().bottom > innerHeight / 3) : -1; try { i < 0 ? sessionStorage.removeItem(cle) : sessionStorage.setItem(cle, JSON.stringify([i, blocs[i].getBoundingClientRect().top])); } catch {} });
  addEventListener("hashchange", () => { const el = ouvrirVers(decodeURIComponent(location.hash.slice(1))); if (el?.matches("details")) el.open = true; });

  // Une formule trop large rétrécit un peu avant de défiler. Repliée ou loin de l'écran, elle n'a pas de largeur : l'observateur attend qu'elle en ait une.
  // On lit tout, puis on écrit tout : une seule mise en page par lot.
  let vues = new WeakMap(); const px = e => parseFloat(getComputedStyle(e).fontSize);
  const place = d => { const p = d.closest("p"); return p?.querySelectorAll(":scope>.math.display").length > 1 ? p.clientWidth : d.clientWidth; }; // deux formules sur une ligne : c'est la ligne qui compte
  const ajuster = D => {
    const N = D.map(d => [d, place(d)]).filter(([d, W]) => W && vues.get(d) !== W);
    for (const [d, W] of N) { vues.set(d, W); if (d.style.fontSize) d.style.fontSize = ""; }
    N.map(([d, W]) => [d, W / d.scrollWidth]).filter(([, k]) => k < 0.995).map(([d, k]) => [d, Math.max(px(d.parentElement) * 0.78, px(d) * k * 0.985)]).forEach(([d, t]) => { d.style.fontSize = t + "px"; });
  };
  const oeil = new ResizeObserver(es => ajuster(es.map(e => e.target)));
  // Un cadre dont les formules ne tiennent pas sur une ligne se resserre autour de la plus longue.
  const cadres = [...main.querySelectorAll(".cle>p")].filter(p => p.querySelectorAll(":scope>.math.display").length > 1);
  const serrer = P => { P.forEach(p => { p.style.display = ""; }); P.filter(({ firstElementChild: a, lastElementChild: b }) => b.offsetTop && a.offsetTop + a.offsetHeight <= b.offsetTop).forEach(p => { p.style.display = "block"; }); };
  const cadre = new ResizeObserver(es => requestAnimationFrame(() => serrer(es.map(e => e.target))));
  const revoir = (o, L) => L.forEach(e => { o.unobserve(e); o.observe(e); }); // redonne la taille de chacun, dès qu'il est affiché
  if (cadres.length) { let l = 0; new ResizeObserver(([{ contentRect: r }]) => { if (r.width !== l) { l = r.width; revoir(cadre, cadres); } }).observe(main); }
  // Les formules, sans bloquer la page.
  const composees = composer({ dabord: premiere, tenir, apres: m => { const d = m.querySelector(".katex-display"); if (d) oeil.observe(d); } });
  if (window.katex) clearTimeout(window.formulesBrutes); // sans KaTeX, le LaTeX finit par se montrer
  // Les polices d'une formule arrivent avec elle : quand il en vient une nouvelle, on remesure.
  document.fonts?.addEventListener("loadingdone", () => { vues = new WeakMap(); revoir(oeil, main.querySelectorAll(".katex-display")); revoir(cadre, cadres); });

  // Un bloc loin de l'écran n'est ni mis en page ni peint : le navigateur lui suppose une hauteur (hauteurs.css). Quand tout est là,
  // chacun est affiché une fois, un par un et au repos : sa vraie hauteur est retenue, et l'ascenseur devient juste.
  Promise.all([composees, chargees]).then(async () => {
    for (const b of main.querySelectorAll(`${BLOCS},.corps>*`)) if (getComputedStyle(b).contentVisibility === "auto" && !b.parentElement.closest("details:not([open])")) {
      await repos(); Object.assign(b.style, { contentVisibility: "visible", contain: "content" }); await image(); await image(); Object.assign(b.style, { contentVisibility: "", contain: "" });
    }
  });
}

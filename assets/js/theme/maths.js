// Les formules, composées par KaTeX en petits lots, un par image : le défilement passe toujours entre deux.
// Celles de l'écran d'abord, puis le reste du texte, puis les blocs repliés. En attendant, une formule garde une place à peu près juste et reste invisible (site.css).
import { coller } from "./ponctuation.js";
import { BLOCS } from "./place.js";

const LOT = 12; // ms de travail d'affilée, puis la main revient au navigateur
// Attendues avant de composer le reste, avec celles du texte qui servent plus bas (d'Alegreya Sans, la partie grecque) : une police qui arrive remet en page tout ce qui est déjà posé.
const POLICES = [...["Main", "Math", "AMS", "Caligraphic", "Size1", "Size2", "Size3", "Size4"].map(p => "1em KaTeX_" + p), "italic 1em Literata", "1em Spline Sans Mono", "italic 1em Spline Sans Mono", ...[400, 500, 700].map(g => g + " 1em Alegreya Sans")];
const canal = new MessageChannel(), suites = []; canal.port1.onmessage = () => suites.splice(0).forEach(f => f());
/** Juste après la prochaine image. Onglet caché : il n'y en a pas, l'horloge prend le relais. */
export const image = () => new Promise(r => { const f = () => { cancelAnimationFrame(a); clearTimeout(h); suites.push(r); canal.port2.postMessage(0); }, a = requestAnimationFrame(f), h = setTimeout(f, 250); });
export const repos = () => new Promise(r => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 400 }) : setTimeout(r, 30)));

/** Compose les formules de la page, et rend la main quand il n'en reste plus. apres(m) : appelé pour chacune, une fois composée ; tenir(f) : exécute f sans déplacer ce qu'on lit ; dabord : une promesse à laisser passer devant, la première figure. */
export async function composer({ apres = () => {}, tenir = f => f(), dabord } = {}) {
  const reste = new Set(document.querySelectorAll(".math")), blocs = new Map(), voulues = new Set(); if (!reste.size || !window.katex) return;
  reste.forEach(m => { const b = m.closest(BLOCS) || document.body; blocs.has(b) ? blocs.get(b).push(m) : blocs.set(b, [m]); });
  const une = m => {
    voulues.delete(m); if (!reste.delete(m)) return;
    try { window.katex.render(m.textContent, m, { displayMode: m.classList.contains("display"), throwOnError: false }); coller(m); apres(m); } catch (e) { console.warn("formule", e); } // une formule fautive n'arrête pas les autres
    m.classList.add("la");
  };
  const lot = liste => { const fin = performance.now() + LOT; for (const m of liste) { une(m); if (performance.now() > fin) return; } };
  // l'écran et ses abords passent devant, y compris un bloc qui vient de s'ouvrir
  const proches = new Set(), oeil = new IntersectionObserver(es => es.forEach(e => (e.isIntersecting ? proches.add(e.target) : proches.delete(e.target))), { rootMargin: "700px 0px" });
  const plie = m => m.closest("details:not([open])"), pressees = () => [...voulues, ...[...proches].flatMap(b => blocs.get(b)).filter(m => reste.has(m) && !plie(m))];
  const sous = el => [...el.querySelectorAll(".math")].filter(m => reste.has(m));

  // un bloc que l'on va ouvrir est composé avant : au survol du titre, sinon au clic
  const titre = e => e.target.closest?.("summary"), bloc = s => s?.parentElement.querySelector(".corps");
  for (const g of ["pointerover", "focusin"]) document.addEventListener(g, e => { const c = bloc(titre(e)); if (c && !c.parentElement.open) sous(c).forEach(m => voulues.add(m)); }, { passive: true });
  document.addEventListener("click", e => { const s = titre(e), c = bloc(s); if (c && !s.parentElement.open) { const M = sous(c); M.forEach(m => voulues.add(m)); lot(M); } }, true);
  addEventListener("beforeprint", () => [...reste].forEach(une));

  const vus = [...blocs.keys()].filter(b => { const r = b.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }).flatMap(b => blocs.get(b));
  vus.filter(m => { const r = m.getBoundingClientRect(); return r.width && r.top < innerHeight && r.bottom > 0; }).forEach(une); // ce que l'on voit déjà
  blocs.forEach((_, b) => oeil.observe(b));
  await dabord; await Promise.race([Promise.all(POLICES.map(p => document.fonts.load(p, p.endsWith("Sans") ? "ε" : "a"))).catch(() => {}), new Promise(r => setTimeout(r, 800))]);
  const B = [...blocs.keys()], debut = Math.max(0, B.findIndex(b => b.getBoundingClientRect().bottom > 0)), ordre = [...B.slice(debut), ...B.slice(0, debut)].flatMap(b => blocs.get(b)); // à partir de l'endroit où l'on est, puis le début
  const vider = async (liste, attendre) => { for (;;) { liste = liste.filter(m => reste.has(m)); if (!liste.length) return; await (pressees().length ? image() : attendre()); tenir(() => lot([...pressees(), ...liste])); } };
  await vider(ordre.filter(m => !plie(m)), image); await vider(ordre, repos); oeil.disconnect();
}

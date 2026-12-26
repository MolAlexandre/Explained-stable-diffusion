// Les blocs à ouvrir (<details>). Un lien ou une adresse qui en vise un l'ouvre ; un bouton ouvre toutes les démonstrations.
import { garder } from "./place.js";
const plis = racine => [...racine.querySelectorAll("details.preuve,details.aparte")];

/** Ouvre ce qu'il faut pour que #id soit lisible. Un énoncé visé par un lien .demo ouvre la démonstration qui le suit. */
export function ouvrirVers(id, { demo = false } = {}) {
  const el = id && document.getElementById(id); if (!el) return null;
  for (let d = el.closest("details"); d; d = d.parentElement.closest("details")) d.open = true;
  if (demo && !el.matches("details")) { let s = el.nextElementSibling; while (s && !s.matches("details.preuve,.proposition,.lemme,.definition,h2,h3,section")) s = s.nextElementSibling; if (s?.matches("details")) s.open = true; }
  return el;
}
export function brancher(main) {
  main.addEventListener("click", e => {
    const a = e.target.closest('a[href^="#"]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    ouvrirVers(decodeURIComponent(a.hash.slice(1)), { demo: a.matches(".demo") }); // le navigateur y va ensuite de lui-même
  });
  const P = plis(main).filter(d => d.matches(".preuve")), boutons = document.querySelectorAll(".ouvrir-preuves");
  if (P.length) {
    const tous = () => P.every(d => d.open), dire = () => boutons.forEach(b => { b.textContent = tous() ? "Refermer les démonstrations" : P.length > 1 ? `Ouvrir les ${P.length} démonstrations` : "Ouvrir la démonstration"; });
    boutons.forEach(b => { b.hidden = false; b.addEventListener("click", () => { const o = !tous(); garder(() => P.forEach(d => { d.open = o; })); dire(); }); });
    P.forEach(d => d.addEventListener("toggle", dire)); dire();
  }
  main.querySelectorAll("button[data-preuves]").forEach(b => { // le fil d'une seule démonstration, en plusieurs blocs
    const F = b.dataset.preuves.split(" ").map(id => document.getElementById(id)).filter(Boolean), tous = () => F.every(d => d.open), dire = () => { b.textContent = tous() ? "Replier la démonstration" : b.dataset.dit; };
    b.hidden = !F.length; b.addEventListener("click", () => { const o = !tous(); garder(() => F.forEach(d => { d.open = o; })); dire(); }); F.forEach(d => d.addEventListener("toggle", dire)); dire();
  });
  let fermes = [];
  addEventListener("beforeprint", () => { fermes = [...document.querySelectorAll("details:not([open])")]; fermes.forEach(d => { d.open = true; }); });
  addEventListener("afterprint", () => { fermes.forEach(d => { d.open = false; }); fermes = []; });
}

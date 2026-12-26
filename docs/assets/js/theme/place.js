// Garder sa place : ce qu'on lit ne bouge pas quand la page change de hauteur au-dessus.
const racine = document.documentElement, HAUT = 60;
/** Les blocs de la page : tout ce qui est posé directement dans une section. Loin de l'écran, leur contenu n'est pas mis en page (hauteurs.css) : on ne mesure que les blocs, puis l'intérieur de celui qu'on lit. */
export const BLOCS = ":is(#contenu,#contenu section)>:not(section)";
const LIGNES = "p,li,tr,summary,.extrait,figure";

/** L'élément lu : le plus petit qui coupe la ligne au tiers de l'écran, sinon le plus proche. */
function viser() {
  const y0 = innerHeight / 3; let mieux = null, score = 1e9;
  const parmi = liste => { for (const el of liste) {
    const r = el.getBoundingClientRect(); if (!r.height) continue;
    const s = r.top <= y0 && r.bottom >= y0 ? r.height / 1e4 : 1 + Math.min(Math.abs(r.top - y0), Math.abs(r.bottom - y0));
    if (s < score) { score = s; mieux = { el, y: r.top }; }
  } };
  parmi(document.querySelectorAll(BLOCS)); if (mieux) parmi(mieux.el.querySelectorAll(LIGNES));
  return mieux;
}
/** Agit, puis remet à la même hauteur ce qui était lu. Si cela vient d'être refermé, c'est le titre du bloc qui prend la place. */
export function garder(agir) {
  const a = scrollY > 4 ? viser() : null; racine.classList.add("geste"); agir();
  if (a) {
    let el = a.el, y = a.y;
    for (let d = el.closest("details:not([open])"); d; d = d.parentElement.closest("details:not([open])")) if (el !== d.firstElementChild) { el = d.firstElementChild; y = Math.max(HAUT, Math.min(a.y, innerHeight / 3)); }
    const d = el.getBoundingClientRect().top - y; if (Math.abs(d) >= 0.5) scrollBy({ top: d, behavior: "instant" });
  }
  requestAnimationFrame(() => requestAnimationFrame(() => racine.classList.remove("geste")));
}

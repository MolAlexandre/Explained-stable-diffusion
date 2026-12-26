// Chargé partout. L'accueil n'a besoin que du thème ; le reste est dans theme/page.js.
import { SVG_CSS } from "./blocs.js";

document.head.prepend(Object.assign(document.createElement("style"), { textContent: SVG_CSS })); // avant site.css, qui peut donc ajuster

document.querySelector(".theme").addEventListener("click", () => {
  const r = document.documentElement, sombre = r.dataset.theme ? r.dataset.theme === "dark" : matchMedia("(prefers-color-scheme:dark)").matches;
  r.dataset.theme = sombre ? "light" : "dark";
  try { localStorage.setItem("theme", r.dataset.theme); } catch {}
  dispatchEvent(new Event("themechange"));
});

// Une requête refusée ne doit pas priver la page de ses schémas. Le navigateur retient l'échec d'un module à son adresse :
// on réessaie sous une autre, et pour un module de base on recharge la page, une seule fois (voir relancer, dans le gabarit).
const pause = ms => new Promise(r => setTimeout(r, ms));
export const importer = async (u, base) => {
  for (let n = 0; n < 4; n++) { try { return await import(n ? `${u}?r=${n}` : u); } catch (e) { if (n === 3 && !base) throw e; } await pause(300 * 2 ** n); }
  window.relancer?.(new URL(u, import.meta.url).href); return new Promise(() => {}); // le texte reste lisible en attendant
};
if (!document.body.classList.contains("accueil")) importer("./theme/page.js", true).then(m => m.lancer(importer));

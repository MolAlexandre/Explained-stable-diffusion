// Les dix-sept dessins du site, un par idée. Une description → une chaîne SVG, sans DOM : la carte est prérendue dans Node.
// Une seule main : mêmes traits (jamais mis à l'échelle), même image (un pic, son lac, un soleil : calculée par tools/relief.py), mêmes couleurs que les schémas-blocs.
//   blanc bordé d'encre : une donnée ; bleu : convolution ; orange : attention ; violet : condition ; vert d'eau : résolution ;
//   vert : linéaire ; rouge : parti de zéro ; hachures : gelé.
// Rien n'est inventé à la main : le bruit est gaussien, les niveaux viennent du schedule linéaire de DDPM, le score est exact.
import { A, alea, normale, epsEtoile, melange, tirer, voile } from "./figures/monde.js";
import { ASTRE, MONT } from "./vignettes-image.js";

/* ---------- le trait ---------- */
const r2 = v => Math.round(v * 100) / 100;
const tr = (d, c = "ink", l = 1.3, plus = "") => `<path d="${d}" stroke="var(--${c})" stroke-width="${l}" vector-effect="non-scaling-stroke"${plus}/>`;
const plein = (d, c, plus = "") => `<path d="${d}" fill="var(--${c})"${plus}/>`;
const boite = (x, y, w, h, f, b, r = 2.5, plus = "") => `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" rx="${r}" fill="var(--${f})" stroke="var(--${b})" stroke-width="1.3" vector-effect="non-scaling-stroke"${plus}/>`;
const lueur = (k, a) => (a > 0.01 ? ` style="fill:color-mix(in srgb,var(--${k}-b) ${r2(a * 62)}%,var(--${k}-f))"` : ""); // un bloc s'éclaire quand l'information y passe
const bloc = (x, y, w, h, k, r = 2.5, plus = "", a = 0) => boite(x, y, w, h, k + "-f", k + "-b", r, plus + lueur(k, a));
const rond = (x, y, r, f, b, l = 1.3) => `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(r)}" fill="var(--${f})"${b ? ` stroke="var(--${b})" stroke-width="${l}" vector-effect="non-scaling-stroke"` : ""}/>`;
const groupe = (o, s) => (o <= 0.004 ? "" : o >= 0.996 ? s : `<g opacity="${r2(o)}">${s}</g>`);
const bille = (x, y, r = 3.2, c = "ink") => (r > 0.3 ? rond(x, y, r, c, "surface", 1.2) : ""); // ce qui circule
const pointe = (x, y, dx, dy, c = "ink", a = 5) => { const n = Math.hypot(dx, dy) || 1, u = dx / n, v = dy / n, b = a * 0.46; return plein(`M${r2(x)} ${r2(y)}L${r2(x - u * a - v * b)} ${r2(y - v * a + u * b)}L${r2(x - u * a + v * b)} ${r2(y - v * a - u * b)}Z`, c); };
/** Une ligne brisée, puis sa pointe. */
const fleche = (P, c = "ink", l = 1.3, plus = "") => { const [x, y] = P.at(-1), [a, b] = P.at(-2), n = Math.hypot(x - a, y - b) || 1; return tr("M" + P.map((q, i) => (i === P.length - 1 ? [x - ((x - a) / n) * 4, y - ((y - b) / n) * 4] : q).map(r2).join(" ")).join("L"), c, l, plus) + pointe(x, y, x - a, y - b, c); };
/** Une flèche courbe de a vers b, qui passe par la hauteur haut, tracée jusqu'à la fraction u. En tirets, elle va vers l'image. */
const arcVers = (a, b, haut, c, u = 1, tirets) => {
  if (u < 0.03) return ""; const m = [(a[0] + b[0]) / 2, haut], v = (p, q) => [mel(p[0], q[0], u), mel(p[1], q[1], u)], p = v(a, m), q = v(m, b), e = v(p, q), n = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, x = (q[0] - p[0]) / n, y = (q[1] - p[1]) / n;
  return tr(`M${a.map(r2).join(" ")}Q${p.map(r2).join(" ")} ${r2(e[0] - 4 * x)} ${r2(e[1] - 4 * y)}`, c, 1.6, tirets ? ` stroke-dasharray="4 3.4"` : "") + pointe(e[0], e[1], x, y, c, 6);
};
/** Un groupe toujours présent, même invisible : les images qui suivent gardent leur rang, donc ne clignotent pas. */
const voir = (o, s) => `<g opacity="${r2(o)}">${s}</g>`;
/** La place d'une image qui n'est pas encore là. */
const vide = (x, y, S) => `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(S)}" height="${r2(S)}" rx="1" stroke="var(--axis)" stroke-dasharray="3 3.4" vector-effect="non-scaling-stroke"/>`;
/** Hachures d'un quadrilatère droit : bord gauche de y0 à y1, bord droit de z0 à z1. C'est la marque de « gelé ». */
const hachures = (x, w, y0, y1, z0, z1, c, e = 5) => {
  let d = ""; const dedans = (X, Y) => { const u = (X - x) / w; return u >= 0 && u <= 1 && Y >= y0 + (z0 - y0) * u && Y <= y1 + (z1 - y1) * u; }, H = Math.max(y1, z1), B = Math.min(y0, z0);
  for (let s = x + B; s < x + w + H; s += e) { let a = null, b = null; for (let X = x; X <= x + w + 1e-6; X += 0.1) if (dedans(X, s - X)) { a ??= X; b = X; } if (a !== null && b - a > 0.3) d += `M${r2(a)} ${r2(s - a)}L${r2(b)} ${r2(s - b)}`; }
  return tr(d, c, 1, ` opacity=".55"`);
};
const trapeze = (x, w, a, b, k, gele, vif = 0) => { const m = 44; return `<path d="M${x} ${m - a / 2}L${x + w} ${m - b / 2}V${m + b / 2}L${x} ${m + a / 2}Z" fill="var(--${k}-f)" stroke="var(--${k}-b)" stroke-width="1.3" vector-effect="non-scaling-stroke"${lueur(k, vif)}/>` + (gele ? hachures(x, w, m - a / 2, m + a / 2, m - b / 2, m + b / 2, k + "-b") : ""); };

/* ---------- les mots ----------
   Un seul groupe par dessin, masqué par défaut (attribut display) : seule la fiche dépliée le rétablit, en CSS. */
const lettres = s => { // « x_t », « p_{t} » : indices ; « x^ », « ε~ » : accent posé sur la lettre (les polices placent mal l'accent combinant)
  let o = "", bas = false;
  for (const [, ind, acc, c] of s.matchAll(/_(\{[^}]*\}|.)|([\^~])|([^_^~]+)/gu)) {
    if (ind) { o += `<tspan dy=".26em" font-size="72%">${ind.replace(/[{}]/g, "")}</tspan>`; bas = true; }
    else if (acc) o += `<tspan dx="-.5em">${acc === "^" ? "ˆ" : "˜"}</tspan>`;
    else { o += `<tspan${bas ? ' dy="-.187em"' : ""}>${c}</tspan>`; bas = false; }
  }
  return o;
};
const mot = (x, y, s, c = "soft", a = "middle", o = 1) => (o < 0.02 ? "" : `<text x="${r2(x)}" y="${r2(y)}" fill="var(--${c})"${a === "middle" ? "" : ` text-anchor="${a}"`}${o < 1 ? ` opacity="${r2(o)}"` : ""}>${lettres(s)}</text>`);
const mots = (L, t = 5.6) => `<g class="mots" display="none" font-family="var(--ui,sans-serif)" font-size="${t}" font-weight="500" text-anchor="middle" style="font-size-adjust:.5">${L.join("")}</g>`;
const cache = (x, y, w, h) => `<rect class="cache" x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--surface)"/>`; // efface des flèches entières sous une étiquette

/* ---------- l'image ---------- */
const NIV = 12, encre = l => `color-mix(in srgb,var(--ink) ${Math.round((l / NIV) * 92)}%,var(--surface))`;
const pose = (n, x, y, S, plus = "") => `<image href="assets/img/v-${n}.webp" x="${r2(x)}" y="${r2(y)}" width="${r2(S)}" height="${r2(S)}" preserveAspectRatio="none"${plus}/>`;
const PIXELS = ` style="image-rendering:pixelated"`;
/** Une image, son bruit, son cadre. n : le nom du fichier, ou rien pour le gris moyen ; o : l'opacité du bruit ; b et l : la couleur et l'épaisseur du cadre. */
const photo = (x, y, S, { n = "x", o = 0, e = "e", b = "ink", l = 1.3 } = {}) => `<g>${n ? pose(n, x, y, S, n === "z" ? PIXELS : "") : `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(S)}" height="${r2(S)}" fill="#808080"/>`}${o > 0.004 ? pose(e, x, y, S, `${PIXELS} opacity="${r2(o)}"`) : ""}<rect x="${r2(x)}" y="${r2(y)}" width="${r2(S)}" height="${r2(S)}" rx="1" stroke="var(--${b})" stroke-width="${l}" vector-effect="non-scaling-stroke"/></g>`;
/** Un carré vide, bordé d'encre. */
const cerne = (x, y, S) => `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(S)}" height="${r2(S)}" rx="1" stroke="var(--ink)" stroke-width="1.3" vector-effect="non-scaling-stroke"/>`;
/** Le patch k de l'image coupée en 4×4, centré en 0. */
const patch = (k, c) => `<svg x="${-c / 2}" y="${-c / 2}" width="${c}" height="${c}" viewBox="${k % 4} ${k >> 2} 1 1" style="width:${c}px;height:${c}px">${pose("x", 0, 0, 4)}</svg><rect x="${-c / 2}" y="${-c / 2}" width="${c}" height="${c}" rx="1" stroke="var(--ink)" vector-effect="non-scaling-stroke"/>`;
/** Un latent : quatre canaux, l'un derrière l'autre. */
const latent = (x, y, S, d = 2.6, o = 0) => { let s = ""; for (let k = 3; k > 0; k--) s += boite(x + k * d, y - k * d, S, S, "surface", "ink", 0.6); return s + photo(x, y, S, { n: "z", e: "ez", o }); };

/** Les niveaux intermédiaires du U-Net, calculés par la figure « niveaux » de la page 3 : l'image bruitée en moyennes de 2×2 puis 4×4 pixels, et la même restaurée en 16×16. */
const MOYENNES = {
  "u16": "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAMAAAAoLQ9TAAAAYFBMVEXU37jZzKim3MOmx7Tav6fAvqyuv6qNvbXGr7vJn7WrqJ+um7eUrKGKnZx2oXtbmX+/jrKgiHiPioeJfJJxj4NzhIVVjYRZgICTbHh3Z2ldZXg1Zm6DT3FgU3Q5UF43NGWxgiQXAAAAxklEQVR42g2OSxKEIBBDWz4C3YD2AAoieP9bDoss8pKqBEgLEkLqTWgjyUoQxiApuTnY1ZIAQZYUbNZa7e2uLAjhitfasYZ9w1OBsWEc7rS7A6U2cICptS8jsgxEi0F+x5iM7LmViKsz23fMERlTbe32APec7bly4ZMXqQy+vJhrRkmhlJIr+BBNSoGNT5FiGvC7rvbEVn/xLuGKD/TZ+nsdR8grmHeCb8zZB7e4fH88Al6j9/pyjSNFQxoo92+Y9YPNmkL6A3zBDxSsRecJAAAAAElFTkSuQmCC",
  "u8": "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAMAAADz0U65AAAAYFBMVEXI3L3e0qjYy6azzdTD0pPJxsLKvrGxu8bVsMXEuKe7s6uun62dmHaBqZmBm6B/mZmfk5aKkYONgnh2jIB6gJVvhZNhgGtxfXeRcXV4bGhtbHpibHRLWmRTVWw/SmskRmCyqP2fAAAARUlEQVR42gXBBw6AIBAEwJVTOlwIIl3//0tnQESA1ARy8jI4NdQoxhohMPfyvucDT6/JptoQuaRQ8sC3duW5GfEdzd/B/WlNA8aqpNhAAAAAAElFTkSuQmCC",
  "d16": "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAMAAAAoLQ9TAAAAYFBMVEXN1ri70sbRyq64ydDRw67SvbrCwbmywM3Fsbivs7GrpqSsnamco56CoJeUl4V6lpCdiICJh4l/jYl+g350i4Vph4l2gIRrgYGBdndxcH1hdHZeanFfZG5JYW5RVnA6UWo06O51AAAAu0lEQVR42iXMSZaFIAxA0ZR0Nhj6AIK6/13+eOoN7+CBMcII8QcAWutVCBCGUx+AVkr/gwJQWgMsi1QMx7FpqXb5gVJgttAdk14XubDAEfoc2e5fm5QLUH+euyGi9wEtw5zPfc/k0bdGkU/XnLPXhLiHlJr3kGtLlSLaHRNR8uA4ihHPM+aYqUMupZaSwulKyZUqvC8/r5qdq2OM4hiYZkuuXGPU00Isz3t33iORO48NbLnfQQw+OLsd6w8ZSA74L/KKuQAAAABJRU5ErkJggg==" };

/* ---------- le U, le même partout : hauteur ∝ résolution, largeur ∝ canaux ---------- */
const U = (x, y, e, { gele, moitie, vif = [0, 0, 0, 0, 0] } = {}) => {
  // moitié « copie » : la descente et le fond, en miroir, bord droit en x
  const X = moitie ? (a, w) => [x - (a + w) * e, w * e] : (a, w) => [x + a * e, w * e], N = [[0, 6, 0, 28], [12, 12, 36, 14], [40, 24, 57, 7]];
  const b = (a, w, h, k, c, v = 0) => { const [p, q] = X(a, w), Y = y + h * e, H = k * e; return bloc(p, Y, q, H, c, 1.6, "", v) + (gele ? hachures(p, q, Y, Y + H, Y, Y + H, c + "-b", 4) : ""); };
  let s = ""; const v = (a, h, c, k) => { const p = X(a, 0)[0], q = X(c, 0)[0]; return tr(`M${r2(p)} ${r2(y + h * e)}V${r2(y + k * e)}H${r2(q)}`, "res-b", 1.3); };
  s += v(3, 28, 12, 46.5) + v(18, 50, 40, 60.5); if (!moitie) s += v(101, 28, 92, 46.5) + v(86, 50, 64, 60.5);
  if (!moitie) s += fleche([[x + 9 * e, y + 14 * e], [x + 95.5 * e, y + 14 * e]], "soft", 1.1) + fleche([[x + 27 * e, y + 41 * e], [x + 77.5 * e, y + 41 * e]], "soft", 1.1);
  s += N.map(([a, w, h, k], i) => b(a, w, h, k, i === 2 ? "attn" : "conv", vif[i])).join("");
  return moitie ? s : s + b(98, 6, 0, 28, "conv", vif[4]) + b(80, 12, 36, 14, "conv", vif[3]);
};

/* ---------- le temps des animations ---------- */
const doux = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
const entre = (p, a, b) => doux((p - a) / (b - a));
const mel = (a, b, u) => a + (b - a) * u;
const souple = u => mel(u, doux(u), 0.75); // un trajet long : départ et arrivée adoucis, sans arrêt au milieu
const cloche = (d, l = 0.7) => doux(1 - Math.abs(d) / l);
/** Le point à la fraction u d'une ligne brisée. */
const sur = (P, u) => { const L = P.slice(1).map((q, i) => Math.hypot(q[0] - P[i][0], q[1] - P[i][1])); let d = Math.max(0, Math.min(1, u)) * L.reduce((a, b) => a + b, 0); for (let i = 0; i < L.length; i++) { if (d <= L[i] || i === L.length - 1) { const f = L[i] ? Math.min(1, d / L[i]) : 0; return [mel(P[i][0], P[i + 1][0], f), mel(P[i][1], P[i + 1][1], f)]; } d -= L[i]; } };
/** À l'instant T, la position sur une suite d'étapes : une par unité de temps, avec un léger temps d'arrêt à chaque bloc. */
const etapes = (E, T) => { const k = Math.max(0, Math.min(E.length - 1, Math.floor(T))); return sur(E[k], doux((T - k) * 1.15)); };
/** Un cadre qui reste, un contenu qui apparaît. */
const ecran = (x, y, S, o, quoi) => boite(x, y, S, S, "surface", "ink", 1) + `<g opacity="${r2(o)}">${photo(x, y, S, quoi)}</g>`;

/* ---------- les dix-sept ---------- */
const memo = {}, une = (k, f) => (memo[k] ??= f());
// Page 4 : le second latent (v-x2 réduite à 12×12 cases, couleurs mélangées comme v-z) et les écarts de la grande figure de LPIPS, en pixels puis en features, pour la version lissée puis décalée.
const Z2 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAwAAAAMCAIAAADZF8uwAAABoElEQVR42gXBPW/TQBgA4PfuvbPjuE1iEkrUqmFAglaqEEMVKlgR4ifwfxgZGFgZ2FiYkSoxlE5VqYSKaIMQoKJ81HLs2rET22ffB89DzPQVGAqKgmSgECSDmoPkoDkoAkABFau1JhJAI5EkLWWnIWXWpsKC2irzPmM5s1KqtK40+ZsuJkXy/uf30XL8Q5xjP5JF7+TwybejZ6awaeLjZRh0gPwLirnvhim5+MWDcGHvfO3dh1YXjKJsUsRhbjjlbw7DwApnpfP2xYMvR+5wX9x++Ho0rppiGx89PcDMm0Zmo8XefZJ3W82+4yKv57794TNkCzsmEfZuPf94mu/gZhTax2cZ1e54QuO64pxwhChozE3CrnycFjJb0usEgeDoSo3iwIpXOm+87O1uedUGW0O2feDrpeawzvG8zAAIEKVirjNqbBx4NhjOGl2xh85CrVzPGdyhw6537Js1zvba7sVMhKlq9wq8N3wsFN4U9e8sH7T4TJQr0PveOlBiM/wjl01PMtJingsZM47NbyppjFwm5mQhNjuk4uWW1zi7Fv8BfOzWIzOWqAYAAAAASUVORK5CYII=";
const ECARTS = [["data:image/webp;base64,UklGRngAAABXRUJQVlA4TGwAAAAvD8ADEDcgFkzm/wSdxGwN9EQkdByMIklS1Otge/YELAo4/LMAEkD+TaCFiP4LCRKsLsFHFHXTJgQQyJuioIYNw9rPBnu21suW4QpLKMKkcpLMo9CRdFLcNP/Ci3Li3WMJsphOnE+qlbLqBwM=", "data:image/webp;base64,UklGRqQAAABXRUJQVlA4TJcAAAAvD8ADEH8gFkzm/4SdwmwN9EQkdBy4rbVtTT5kge/PAuRLIK0rnUvr0DozUDuUPoBbywgcWp2DBWiZIaL/CX8UkQMACCQbaQ8BVI+1flX1ypnbbb52PN/Kp3O9hOFnbexsauLPkSaq2VWIIppAkUKDIgIhCRryiIg8YypjyHOECjGM6PEIkcCr/eBVmkpqtu17GLNB9+4AAA=="], ["data:image/webp;base64,UklGRqwAAABXRUJQVlA4TJ8AAAAvD8ADEG8gFkzm/2Qdw2wN9CNEssPDaQQAiIIu8D8Bnt+6W8QlvWvCpb9HAyawAXQCjgkYLaL/UUdoEKFJmuCGVAsmWVSyULBY6Fel3ZgBCiJEbs2AAec4Yrp3biN388i7T3Qk+cfHDV/H/Mfptp/WdWOdBltjMAqNy2nnb8zxOj37Oj06Xo43a1bzk98h8+06KufO+iNoQA/Zjb6dHAYA", "data:image/webp;base64,UklGRlgAAABXRUJQVlA4TEsAAAAvD8ADECcwj7M10BMR8IgIBrXtBBETcCHBZgEXwf6xmB0i+j8ByzlDHxJvRgZD1nZWpTERqa2NyXcg1s/NuIxYuIitzaerzTyWNgEA"]];
const href = (u, x, y, S, plus = "") => `<image href="${u}" x="${r2(x)}" y="${r2(y)}" width="${r2(S)}" height="${r2(S)}" preserveAspectRatio="none"${plus}/>`;
const D = {
  // Le haut de la grande figure de la page 1 : une image connue, puis le même bruit à trois niveaux. Chaque flèche orange est tracée, et l'état suivant apparaît.
  bruiter: { ms: 6000, dessin(p) {
    const T = [0, 100, 250, 1000], S = [40, 30, 30, 40], X = [4, 61.3, 108.7, 156], y = 49, la = k => (p < 0.18 ? 1 - entre(p, 0.08, 0.18) : entre(p, 0.2 + 0.2 * k, 0.32 + 0.2 * k)), va = k => (p < 0.18 ? 1 : entre(p, 0.14 + 0.2 * k, 0.26 + 0.2 * k));
    const s = T.map((t, k) => (k ? vide(X[k], y - S[k] / 2, S[k]) : "") + voir(k ? la(k) : 1, photo(X[k], y - S[k] / 2, S[k], { o: voile(t) }))).join("");
    const f = [0, 1, 2].map(k => voir(p < 0.18 ? la(k + 1) : 1, arcVers([X[k] + 0.74 * S[k], y - S[k] / 2 - 3], [X[k + 1] + 0.26 * S[k + 1], y - S[k + 1] / 2 - 3], 11, "s2", va(k + 1)))).join("");
    return s + f + mots(T.map((t, k) => mot(X[k] + S[k] / 2, 77.5, ["x_0", "x_{100}", "x_{250}", "x_T"][k], "ink")));
  } },
  // Une transition du modèle, comme la grande figure : x_t, moins le bruit prédit (en bleu : le réseau), plus un peu de bruit, donne l'état suivant, qui revient à l'entrée. Trois transitions, de t = 1000 à l’image, qui retirent chacune à peu près autant de bruit.
  apprendre: { ms: 7600, dessin(p) {
    const S = 34, y = 13, X = [4, 57, 110, 162], T = [1000, 250, 120, 0], repos = p < 0.09 ? 1 : p < 0.15 ? 1 - entre(p, 0.09, 0.15) : entre(p, 0.94, 1), k = Math.max(0, Math.min(2.999, ((p - 0.15) / 0.79) * 3)), i = Math.floor(k), u = k - i, der = i === 2;
    const suite = der ? 0 : entre(u, 0.84, 1), vu = (a, b) => entre(u, a, b) * (1 - suite), m = (a, b) => mel(a, b, repos); // au repos : la transition du milieu
    const etat = (x, t, o) => voir(o, photo(x, y, S, { n: "x2", o: voile(t) }));
    const s = vide(X[2], y, S) + vide(X[3], y, S) + etat(X[0], T[i], 1) + etat(X[0], T[i + 1], suite) + etat(X[0], T[1], repos) +
      boite(X[1] - 3, y - 3, S + 6, S + 6, "conv-f", "conv-b", 3, lueur("conv", (1 - repos) * cloche((u - 0.12) / 0.16))) + voir(m(vu(0.12, 0.3), 1), photo(X[1], y, S, { n: "", o: 1, b: "conv-b", l: 1 })) +
      voir(m(der ? 0 : vu(0.34, 0.5), 1), photo(X[2], y, S, { n: "", o: 0.5 })) + etat(X[3], T[i + 1], vu(0.58, 0.78) * (1 - repos)) + etat(X[3], T[2], repos);
    const h = y + S / 2, b = y + S, signes = tr(`M${X[0] + S + 4.5} ${h}h8`, "ink", 1.6) + tr(`M97.5 ${h}h8M101.5 ${h - 4}v8`, "ink", 1.6) + fleche([[147.5, h], [159, h]], "ink", 1.5);
    const boucle = fleche([[X[3] + S / 2, b + 4], [X[3] + S / 2, 72], [X[0] + S / 2, 72], [X[0] + S / 2, b + 4]], "s3", 1.6, ` stroke-dasharray="4 3.4"`);
    return s + signes + boucle + mots([mot(X[0] + S / 2 + 4, b + 8.5, "x_t", "ink", "start"), mot(74, b + 9.5, "ε_θ(x_t, t)", "conv-t"), mot(127, b + 8.5, "σ_t z", "ink"), mot(X[3] + S / 2 - 4, b + 8.5, "x_{t−1}", "ink", "end"), mot(100, 80, "et l’on recommence, jusqu’à x_0")]);
  } },
  // À coût égal, comme la grande figure de la page 2 : même bruit x_T, même réseau, 10, 15 puis 20 évaluations. DDIM saute 50 timesteps à chaque évaluation et atteint l'image ; DDPM n'en est qu'à x_980.
  ddim: { ms: 6400, dessin(p) {
    const S = 27, X = [55, 111, 167], Y = [9, 53], T = [[500, 250, 0], [990, 985, 980]], y0 = 44.5, la = c => (p < 0.18 ? 1 - entre(p, 0.08, 0.18) : entre(p, 0.3 + 0.2 * c, 0.42 + 0.2 * c)), va = c => (p < 0.18 ? 1 : entre(p, 0.2 + 0.2 * c, 0.34 + 0.2 * c));
    let s = photo(4, y0 - S / 2, S, { n: "x2", o: voile(1000) });
    Y.forEach((y, l) => X.forEach((x, c) => {
      const m = y + S / 2, de = c ? [X[c - 1] + S + 3, m] : [4 + S + 3, y0 + (l ? 6 : -6)];
      s += vide(x, y, S) + voir(la(c), photo(x, y, S, { n: "x2", o: voile(T[l][c]) })) + voir(p < 0.18 ? la(c) : 1, arcVers(de, [x - 3, m], c ? m : m + (l ? 3 : -3), "s3", va(c), true));
    }));
    return s + mots([mot(4 + S / 2, y0 + S / 2 + 7, "x_T", "ink"), mot(41, 18, "DDIM", "ink"), mot(41, 76, "DDPM", "ink"), ...Y.flatMap((y, l) => X.map((x, c) => mot(x + S / 2, y + S + 6.4, `x_{${T[l][c]}}`)))]);
  } },
  // La grande figure de la page, réduite : le champ du score à fort puis à faible bruit, et trois points qui le suivent (solution de dx̄/dν = ε*, débruiteur exact des données en spirale).
  score: { ms: 6000, dessin(p) {
    const M = melange.spirale, S = 68, E = S / 5.6, Y0 = 44, X0 = [41, 159], G = 6, K = 90, n0 = 1.6, n1 = 0.076, e = [0, 0], nu = u => n0 * (n1 / n0) ** u;
    const eps = (x, y, n) => { const a = 1 / Math.sqrt(1 + n * n); epsEtoile(M, a * x, a * y, a * a, e); return e; };
    const D = une("Dn", () => { const P = tirer(M, 64, 3), z = normale(alea(8)); return Array.from({ length: 64 }, (_, i) => [P[2 * i], P[2 * i + 1], z(), z()]); });
    const C = une("Cn", () => [[-0.45, 2.3], [2.3, 0.6], [-1.6, -1.95]].map(([x, y]) => { const c = [[x, y]]; for (let k = 0; k < K; k++) { const n = nu(k / K), m = nu((k + 0.5) / K), r = nu((k + 1) / K); let g = [...eps(x, y, n)]; g = [...eps(x + (m - n) * g[0], y + (m - n) * g[1], m)]; x += (r - n) * g[0]; y += (r - n) * g[1]; c.push([x, y]); } return c; }));
    const cadre = (cx, u, pts) => {
      const n = nu(u), X = v => cx + v * E, Y = v => Y0 - v * E, pas = S / G, H = S / 2; let nuage = "", d = "", tt = "";
      for (const [a, b, c, f] of D) { const x = X(a + n * c), y = Y(b + n * f); if (Math.abs(x - cx) < H - 1 && Math.abs(y - Y0) < H - 1) nuage += `M${r2(x - 0.9)} ${r2(y)}a.9.9 0 1 0 1.8 0a.9.9 0 1 0-1.8 0`; }
      for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) { const gx = cx - H + (i + 0.5) * pas, gy = Y0 - H + (j + 0.5) * pas; eps((gx - cx) / E, (Y0 - gy) / E, n); const vx = -n * e[0] * E, vy = n * e[1] * E, q = Math.hypot(vx, vy) || 1, L = 7.4 * (1 - Math.exp(-q / 6)); if (L < 2) continue; const ux = vx / q, uy = vy / q, x1 = gx + (ux * L) / 2, y1 = gy + (uy * L) / 2; d += `M${r2(gx - (ux * L) / 2)} ${r2(gy - (uy * L) / 2)}L${r2(x1)} ${r2(y1)}`; tt += `M${r2(x1 + ux * 1.2)} ${r2(y1 + uy * 1.2)}L${r2(x1 - ux * 1.4 - uy * 1.3)} ${r2(y1 - uy * 1.4 + ux * 1.3)}L${r2(x1 - ux * 1.4 + uy * 1.3)} ${r2(y1 - uy * 1.4 - ux * 1.3)}Z`; }
      const k = u * K, m = Math.min(K - 1, Math.floor(k)), f = k - m; let ch = "", b = "";
      C.forEach((c, i) => { const z = [mel(c[m][0], c[m + 1][0], f), mel(c[m][1], c[m + 1][1], f)]; if (u > 0) ch += "M" + [...c.slice(0, m + 1).filter((_, q) => q % 6 === 0), z].map(v => r2(X(v[0])) + " " + r2(Y(v[1]))).join("L"); b += i ? rond(X(z[0]), Y(z[1]), 2.1, "s3", "surface", 1) : ""; });
      const z = [mel(C[0][m][0], C[0][m + 1][0], f), mel(C[0][m][1], C[0][m + 1][1], f)];
      return plein(nuage, "conv-b", ' opacity=".5"') + tr(d, "ink", 0.9, ' opacity=".6"') + plein(tt, "ink", ' opacity=".6"') + (ch ? tr(ch, "s3", 1.6, ' stroke-dasharray="3 2.4"') : "") + groupe(pts, b + rond(X(z[0]), Y(z[1]), 3.1, "marque", "cerne", 1.2)) + `<rect x="${cx - H}" y="${Y0 - H}" width="${S}" height="${S}" rx="1.5" stroke="var(--axis)" vector-effect="non-scaling-stroke"/>`;
    };
    const u = p < 0.12 || p > 0.86 ? 1 : p < 0.22 ? 0 : souple((p - 0.22) / 0.64), vis = p < 0.12 ? 1 - entre(p, 0.05, 0.12) : entre(p, 0.12, 0.2);
    return cadre(X0[0], 0, 1) + tr("M82 44H112", "s3", 1.6, ' stroke-dasharray="3 2.4"') + pointe(117.5, 44, 1, 0, "s3") + groupe(vis, cadre(X0[1], u, 1)) + mots([mot(41, 6.5, "bruit fort"), mot(159, 6.5, "bruit faible"), mot(100, 37, "ODE")]);
  } },
  // La grande figure du U-Net, en petit. À gauche, l'image bruitée est moyennée : sa composition apparaît. À droite, la résolution est restaurée, le détail venant des skips.
  unet: { ms: 6400, dessin(p) {
    const f = p < 0.1 ? 1 - entre(p, 0.02, 0.1) : 0, v = (a, b) => (p < 0.02 ? 1 : p < 0.1 ? f : entre(p, a, b)), C = [21, 62, 100, 138, 179], Y = [27, 53, 71], R = [15.5, 10, 6.5], voile0 = voile(150);
    const mini = (k, x, y, r, o) => boite(x - r, y - r, 2 * r, 2 * r, "surface", "axis", 1) + groupe(o, `<image href="data:image/png;base64,${MOYENNES[k]}" x="${r2(x - r)}" y="${r2(y - r)}" width="${r2(2 * r)}" height="${r2(2 * r)}" preserveAspectRatio="none"${PIXELS}/>` + cerne(x - r, y - r, 2 * r));
    const L = [[[C[0], 45], [C[0], Y[1]], [49, Y[1]]], [[C[1], 65], [C[1], Y[2]], [90.5, Y[2]]], [[109, Y[2]], [C[3], Y[2]], [C[3], 66]], [[150.5, Y[1]], [C[4], Y[1]], [C[4], 45.5]]], S = [[[39.5, Y[0]], [160.5, Y[0]]], [[74.5, Y[1]], [125.5, Y[1]]]];
    const T = [[0.12, 0.26], [0.26, 0.4], [0.44, 0.58], [0.66, 0.8]], U2 = [[0.66, 0.82], [0.44, 0.6]], passe = (P, [a, b]) => (p > a && p < b ? bille(...sur(P, souple((p - a) / (b - a))), 2.7) : "");
    return photo(C[0] - R[0], Y[0] - R[0], 31, { o: voile0 }) + mini("u16", C[1], Y[1], R[1], v(0.24, 0.29)) + mini("u8", C[2], Y[2], R[2], v(0.38, 0.43)) + mini("d16", C[3], Y[1], R[1], v(0.58, 0.63)) + ecran(C[4] - R[0], Y[0] - R[0], 31, v(0.8, 0.86), { n: "", o: 1 }) +
      L.map(P => fleche(P, "conv-b", 1.4)).join("") + S.map(P => fleche(P, "conv", 1.4, ` stroke-dasharray="3.5 3"`)).join("") + L.map((P, i) => passe(P, T[i])).join("") + S.map((P, i) => passe(P, U2[i])).join("") +
      mots([mot(C[0], 8.6, "x_t", "ink"), mot(C[4], 8.6, "ε_θ", "ink"), mot(100, 23.2, "skip : le détail"), mot(100, 84.4, "le contexte")]);
  } },
  // La grande figure du DiT, en petit. Une ligne est un token : l'attention mélange les lignes, le MLP les traite une par une, et la condition module chaque bloc.
  dit: { ms: 6800, dessin(p) {
    const c = 11.4, g = 2, G = 3 * c + 2 * g, w = 8, B = [62, 94, 126], y0 = 11, k = 6.4, yT = i => y0 + (i + 0.5) * k, yg = y0 + (9 * k - G) / 2, f = p < 0.1 ? 1 - entre(p, 0.02, 0.1) : 0, v = (a, b) => (p < 0.02 ? 1 : p < 0.1 ? f : entre(p, a, b));
    const grille = (x, bruit) => Array.from({ length: 9 }, (_, i) => `<svg x="${r2(x + (i % 3) * (c + g))}" y="${r2(yg + Math.floor(i / 3) * (c + g))}" width="${c}" height="${c}" viewBox="${i % 3} ${Math.floor(i / 3)} 1 1" style="width:${c}px;height:${c}px">${bruit ? `<rect width="3" height="3" fill="#808080"/>${pose("e", 0, 0, 3, PIXELS)}` : pose("x", 0, 0, 3) + pose("e", 0, 0, 3, `${PIXELS} opacity="${r2(voile(150))}"`)}</svg>` + cerne(x + (i % 3) * (c + g), yg + Math.floor(i / 3) * (c + g), c)).join("");
    const X = p < 0.1 ? 152 : mel(48, 152, Math.max(0, Math.min(1, (p - 0.22) / 0.52))), fil = (a, b) => Array.from({ length: 9 }, (_, i) => `M${a} ${r2(yT(i))}H${r2(b)}`).join("");
    let s = grille(4, false) + groupe(v(0.76, 0.84), grille(196 - G, true)) + tr(`M62 80H${B[2] + 9}`, "cond-b", 1.4);
    B.forEach((x, i) => { const d = (X - x) / w, a = p < 0.1 ? 0 : cloche(d - 0.5, 1.2), m = p < 0.1 ? 0 : cloche(d - 1.7, 1.2); s += fleche([[x + 9, 80], [x + 9, 72]], "cond-b", 1.4) + bloc(x, y0 - 2, w, 9 * k + 4, "attn", 1.6, "", a) + bloc(x + w + 2, y0 - 2, w, 9 * k + 4, "lin", 1.6, "", m); });
    s += tr(fil(48, 152), "axis", 0.8) + (p >= 0.1 ? tr(fil(48, X), "ink", 1) : groupe(f, tr(fil(48, 152), "ink", 1)));
    B.forEach(x => { const o = p < 0.1 ? f : entre(X, x + 1, x + w); s += groupe(o, tr(Array.from({ length: 9 }, (_, i) => `M${x + 0.6} ${r2(yT(i))}L${x + w - 0.6} ${r2(yT(4))}`).join(""), "attn-t", 0.9)); });
    return s + mots([mot(4 + G / 2, yg - 4, "z_t", "ink"), mot(196 - G / 2, yg - 4, "ε_θ", "ink"), mot(4 + G / 2, yg + G + 8, "patchs"), mot(66, 6, "attention", "attn-t"), mot(135, 6, "MLP", "lin-t"), mot(102, 87, "t + classe", "cond-t")]);
  } },
  // La grande figure en petit : l'image est encodée, son latent bruité, un nouveau latent débruité puis décodé. Les latents sont dessinés plus grands qu'à l'échelle.
  vae: { ms: 7000, dessin(p) {
    const S = 34, L = 13, y = 44, y0 = y - S / 2, X = [55, 92.5, 130], fin = p < 0.1 ? 1 - entre(p, 0.03, 0.09) : 0, o = (a, d = 0.07) => Math.max(fin, entre(p, a, a + d)), lat = (x, quoi) => { let s = ""; for (let k = 3; k > 0; k--) s += boite(x + k * 1.8, y - L / 2 - k * 1.8, L, L, "surface", "ink", 0.6); return s + quoi; };
    const saut = (a, b, u, c, plus = "") => { if (u < 0.03) return ""; const h = 12, q = [mel(a, (a + b) / 2, u), mel(30, h, u)], r = [mel((a + b) / 2, b, u), mel(h, 30, u)], e = [mel(q[0], r[0], u), mel(q[1], r[1], u)], n = Math.hypot(e[0] - q[0], e[1] - q[1]) || 1, v = [(e[0] - q[0]) / n, (e[1] - q[1]) / n]; return tr(`M${a} 30Q${r2(q[0])} ${r2(q[1])} ${r2(e[0] - 3 * v[0])} ${r2(e[1] - 3 * v[1])}`, c, 1.5, plus) + pointe(e[0], e[1], v[0], v[1], c); };
    let s = photo(3, y0, S) + trapeze(40, 11, S, L + 4, "conv", false, cloche((p - 0.17) / 0.07, 1)) + groupe(o(0.19), lat(X[0], photo(X[0], y - L / 2, L, { n: "z" })));
    s += saut(X[0] + 9, X[1] + 5, Math.max(fin, entre(p, 0.28, 0.42)), "s2") + groupe(o(0.36), lat(X[1], photo(X[1], y - L / 2, L, { n: "z", e: "ez", o: voile(1000 * Math.max(fin, entre(p, 0.32, 0.48))) })));
    s += saut(X[1] + 11, X[2] + 6, Math.max(fin, entre(p, 0.52, 0.68)), "s3", ` stroke-dasharray="3 2.4"`) + groupe(o(0.62), lat(X[2], href(Z2, X[2], y - L / 2, L, PIXELS) + groupe(voile(500) * (1 - Math.max(fin, entre(p, 0.64, 0.76))), pose("ez", X[2], y - L / 2, L, PIXELS)) + `<rect x="${X[2]}" y="${y - L / 2}" width="${L}" height="${L}" rx="1" stroke="var(--ink)" stroke-width="1.3" vector-effect="non-scaling-stroke"/>`));
    s += trapeze(150, 11, L + 4, S, "conv", false, cloche((p - 0.8) / 0.07, 1)) + boite(164, y0, S, S, "surface", "axis", 1) + groupe(o(0.85), photo(164, y0, S, { n: "x2" }));
    return s + mots([mot(20, 70, "x", "ink"), mot(45.5, 70, "ℰ", "conv-t"), mot(X[0] + 7, 62, "z_0", "ink", "middle", o(0.19)), mot(X[1] + 7, 62, "z_T", "ink", "middle", o(0.36)), mot(X[2] + 7, 62, "z_0", "ink", "middle", o(0.62)), mot(155.5, 70, "𝒟", "conv-t"), mot(181, 70, "nouvelle image", "ink", "middle", o(0.85))], 5.2);
  } },
  // Deux versions de l'image, lissée et décalée de trois pixels, et leurs écarts à l'original. Le cadre jaune marque la plus proche : la lissée en pixels, la décalée en features.
  // Les quatre cartes sont celles de la grande figure (figures/latent.js), moyennées sur 16×16 cases.
  lpips: { ms: 7000, dessin(p) {
    const S = 31, Y = [6, 50], X = [56, 108, 160], fin = p < 0.1 ? 1 - entre(p, 0.03, 0.09) : 0, o = (a, d = 0.07) => Math.max(fin, entre(p, a, a + d));
    const carte = (i, j) => { const x = X[j + 1], y = Y[i], a = 0.32 + 0.3 * j + 0.09 * i, m = i === j ? o(0.32 + 0.3 * j + 0.17) : 0; return groupe(o(a), href(ECARTS[j][i], x, y, S) + `<rect x="${x}" y="${y}" width="${S}" height="${S}" rx="1" stroke="var(--ink)" stroke-width="1.3" vector-effect="non-scaling-stroke"/>`) + groupe(m, `<rect x="${x - 2.6}" y="${y - 2.6}" width="${S + 5.2}" height="${S + 5.2}" rx="2.4" stroke="var(--marque)" stroke-width="3" vector-effect="non-scaling-stroke"/>`); };
    return photo(6, 28.5, S) + groupe(o(0.14), photo(X[0], Y[0], S, { n: "f" })) + groupe(o(0.2), photo(X[0], Y[1], S)) + [0, 1].flatMap(j => [0, 1].map(i => carte(i, j))).join("") +
      mots([mot(21.5, 67, "x", "ink"), mot(X[0] + S / 2, 45.6, "lissée", "ink", "middle", o(0.14)), mot(X[0] + S / 2, 87.3, "décalée", "ink", "middle", o(0.2)), mot(X[1] + S / 2, 45.6, "écart de pixels", "ink", "middle", o(0.32)), mot(X[2] + S / 2, 45.6, "de features", "ink", "middle", o(0.62))], 5);
  } },
  // Une fenêtre de 70 pixels sur 256, une case de la carte. L'image est lissée en bas à droite ; une case est d'autant plus foncée que sa fenêtre a perdu sa texture.
  patchgan: { ms: 6400, dessin(p) {
    const n = 64, m = 10, S = 60, F = (70 / 256) * S, q = S / m, x0 = 8, y0 = 14, g0 = 132, net = (x, y) => 1 - doux((0.52 - Math.hypot(((x + 0.5) / n - 0.95) / 1.1, (y + 0.5) / n - 0.72)) / 0.1 + 0.5), D = k => (24 * k - 15) / 256; // le masque de tools/vignettes.py ; un logit sur trois
    const N = une("notes", () => Float64Array.from({ length: m * m }, (_, k) => { let s = 0, c = 0; const a = Math.round(D(k % m) * n), b = Math.round(D(Math.floor(k / m)) * n); for (let y = Math.max(0, b); y < Math.min(n, b + 17.5); y++) for (let x = Math.max(0, a); x < Math.min(n, a + 17.5); x++) { s += net(x, y); c++; } return 0.08 + 0.84 * (1 - s / c); }));
    const R = [[2, 3], [7, 2], [7, 6], [2, 7]], k = p * 4, i = Math.floor(k) % 4, u = entre(k % 1, 0.45, 1), [a, b] = [0, 1].map(d => mel(R[i][d], R[(i + 1) % 4][d], u)), fx = x0 + D(a) * S, fy = y0 + D(b) * S, gx = g0 + a * q, gy = y0 + b * q;
    const cadre = (x, y, w, l) => [["cerne", l + 2.4], ["marque", l]].map(([c, e]) => `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(w)}" rx="1" stroke="var(--${c})" stroke-width="${e}" vector-effect="non-scaling-stroke"/>`).join(""), cone = `M${r2(fx + F)} ${r2(fy)}L${r2(gx)} ${r2(gy)}M${r2(fx + F)} ${r2(fy + F)}L${r2(gx)} ${r2(gy + q)}`;
    return photo(x0, y0, S, { n: "m", l: 1 }) + une("grille", () => [...N].map((v, h) => `<rect x="${r2(g0 + (h % m) * q + 0.4)}" y="${r2(y0 + Math.floor(h / m) * q + 0.4)}" width="${r2(q - 0.8)}" height="${r2(q - 0.8)}" rx=".8" style="fill:${encre(Math.round(v * NIV))}"/>`).join("")) + tr(cone, "surface", 3.2) + tr(cone, "ink", 1) + [44, 36, 28, 22, 22].map((h, c) => bloc(84 + c * 6.4, 44 - h / 2, 4.4, h, "conv", 1.2, "", cloche((k % 1) * 9 - c, 1.5))).join("") + cadre(fx, fy, F, 1.8) + cadre(gx, gy, q, 1.5) +
      mots([mot(x0 + S / 2, 10, "image"), mot(98.6, 16, "D", "conv-t"), mot(g0 + S / 2, 10, "un logit par patch")]);
  } },
  // Une position de l'image interroge cinq tokens : « un soleil sur la montagne ». À droite, ce qu'elle reçoit : la moyenne des valeurs, partagée selon les poids.
  "attention-croisee": { ms: 6000, dessin(p) {
    const n = 6, S = 62, c = S / n, x0 = 7, y0 = 13, G = [ASTRE.map(v => Math.min(1, v / 0.42)), MONT], X = 101, arrets = [[4, 1], [2, 2], [1, 4]], T = [22, 72, 34, 14, 92]; // la part d'astre et de montagne de chaque case ; la teinte de chaque valeur
    const poids = ([i, j]) => { const a = G[0][j * n + i], m = G[1][j * n + i], o = [0.25, 2.7 * a, 0.1, 0.15, 2.5 * m * (1 - 0.75 * a)].map(Math.exp), z = o.reduce((s, v) => s + v); return o.map(v => v / z); };
    const k = p * 3, i = Math.floor(k) % 3, u = entre(k % 1, 0.5, 1), P0 = arrets[i], P1 = arrets[(i + 1) % 3], a = mel(P0[0], P1[0], u), b = mel(P0[1], P1[1], u), w0 = poids(P0), w1 = poids(P1), W = w0.map((v, h) => mel(v, w1[h], u)), cx = x0 + (a + 1) * c, cy = y0 + (b + 0.5) * c, Y = h => 18 + h * 13;
    let l = "", m = "", o = "", d = 0; W.forEach((w, h) => { l += tr(`M${r2(cx)} ${r2(cy)}C${r2(mel(cx, X, 0.55))} ${r2(cy)} ${r2(mel(cx, X, 0.5))} ${Y(h)} ${X - 1.5} ${Y(h)}`, "attn", r2(0.8 + 4.6 * w), ` opacity="${r2(0.3 + 0.7 * w)}"`); m += boite(X, Y(h) - 4.2, 46, 8.4, "cond-f", "cond-b", 4.2) + tr(`M${X + 48} ${Y(h)}L181 ${r2(mel(Y(h), 44, 0.5))}`, "axis", 0.9); o += `<rect x="183" y="${r2(13 + 62 * d)}" width="11" height="${r2(62 * w)}" style="fill:color-mix(in srgb,var(--cond-b) ${T[h]}%,var(--surface))"/>`; d += w; });
    const r = (f, q) => `<rect x="${r2(x0 + a * c)}" y="${r2(y0 + b * c)}" width="${r2(c)}" height="${r2(c)}" rx="1" stroke="${f}" stroke-width="${q}" vector-effect="non-scaling-stroke"/>`;
    return photo(x0, y0, S, { b: "axis", l: 1 }) + l + r("var(--ink)", 4) + r("#f4e04d", 1.8) + m + o + `<rect x="183" y="13" width="11" height="62" rx="1" stroke="var(--ink)" stroke-width="1.3" vector-effect="non-scaling-stroke"/>` + mots([...["un", "soleil", "sur", "la", "montagne"].map((v, h) => mot(X + 23, Y(h) + 1.9, v, "cond-t")), mot(38, 82, "Q"), mot(X + 23, 82, "K, V"), mot(188, 82, "AV")]);
  } },
  // ε̃ = ε_∅ + w (ε_c − ε_∅), avec le débruiteur exact des deux croissants : chaque flèche retire à x_t un bruit prédit. La troisième glisse sur la droite des deux premières.
  guidage: { ms: 5200, dessin(p) {
    const E = 41, X = v => 103 + v * E, Y = v => 39.4 - v * E, q = [-2.1, -0.72], F = une("cfg", () => { const M = melange.classes, K = [0, 1].map(k => M.filter(m => m.c === k).map(m => ({ ...m, p: 2 * m.p }))), e = [0, 0], h = Math.SQRT1_2, bout = D => { epsEtoile(D, h * q[0], h * q[1], 0.5, e); return [q[0] - e[0], q[1] - e[1]]; }; return { v: bout(M), c: bout(K[1]), d: K.map((D, k) => { const P = tirer(D, 80, 5 + k); return tr(Array.from({ length: 80 }, (_, i) => `M${r2(X(P[2 * i]))} ${r2(Y(P[2 * i + 1]))}h0`).join(""), k ? "cond-b" : "axis", 2.2, ` stroke-linecap="round" opacity="${k ? 0.6 : 0.85}"`); }).join("") }; });
    const w = p < 0.12 ? 3 : p < 0.36 ? mel(3, 1, doux((p - 0.12) / 0.24)) : p < 0.72 ? mel(1, 4, doux((p - 0.36) / 0.36)) : mel(4, 3, doux((p - 0.72) / 0.2)), en = k => [0, 1].map(i => F.v[i] + k * (F.c[i] - F.v[i])), O = [X(q[0]), Y(q[1])], pt = k => { const [a, b] = en(k); return [X(a), Y(b)]; }, [V, C, G, Z] = [0, 1, w, 4.2].map(pt);
    return F.d + tr(`M${V.map(r2).join(" ")}L${Z.map(r2).join(" ")}`, "ink", 1, ` stroke-dasharray="2.5 3"`) + fleche([O, V], "norm-b", 1.6) + fleche([O, C], "cond-b", 1.6) + fleche([O, G], "ink", 2.1) + rond(...O, 3.2, "marque", "cerne") + mots([mot(O[0], 79.5, "x_t", "ink"), mot(V[0] - 3, V[1] - 4, "ε_∅", "norm-t"), mot(C[0] + 9, C[1] - 2, "ε_c", "cond-t"), mot(G[0] - 6, G[1] + 6.6, "w = " + w.toFixed(1).replace(".", ","), "ink", "end")]);
  } },
  // En haut un bloc gelé, en bas sa copie, qui lit aussi des contours. Premier passage : les deux zero convolutions sont nulles, la copie ne change rien.
  // Elles s'ouvrent, et au second passage la condition atteint la sortie : l'image suit les contours.
  controlnet: { ms: 7000, dessin(p) {
    const a = 21, b = 66, ouv = p < 0.1 ? 1 - entre(p, 0.02, 0.09) : entre(p, 0.4, 0.55), un = p > 0.1 && p < 0.44, deux = p > 0.54 && p < 0.97, t = un ? ((p - 0.1) / 0.3) * 4 : deux ? ((p - 0.54) / 0.36) * 4 : -9;
    const zero = x => rond(x, b, 3.9, "surface", "zero", 1.6) + (ouv > 0.02 ? rond(x, b, 3.2 * ouv, "zero-b") : ""), plus = (x, y) => rond(x, y, 4, "surface", "ink") + tr(`M${x - 2.2} ${y}h4.4M${x} ${y - 2.2}v4.4`, "ink", 1.2), va = (P, u0, l) => (t > u0 && t < u0 + l ? bille(...sur(P, doux((t - u0) / l)), 2.6) : "");
    const img = p < 0.1 ? 1 - entre(p, 0.04, 0.1) : entre(p, 0.88, 0.96), sans = p < 0.1 ? 0 : entre(p, 0.36, 0.42) * (1 - entre(p, 0.86, 0.92));
    return fleche([[29, a], [72.5, a]]) + fleche([[53, a], [53, b - 5]]) + fleche([[29, b], [36, b]]) + fleche([[43, b], [47.5, b]]) + fleche([[57, b], [72.5, b]]) + fleche([[112, a], [139.5, a]]) + fleche([[112, b], [121.5, b]]) + fleche([[130, b], [145, b], [145, a + 5.5]]) + fleche([[149, a], [156.5, a]]) +
      photo(5, a - 12, 24, { o: voile(330) }) + photo(5, b - 12, 24, { n: "c" }) + bloc(74, a - 11, 38, 22, "conv") + hachures(74, 38, a - 11, a + 11, a - 11, a + 11, "conv-b", 4) + bloc(74, b - 11, 38, 22, "conv", 2.5, "", deux ? cloche(t - 2.1) : un ? cloche(t - 1.8) : 0) + zero(39.5) + zero(126) + plus(53, b) + plus(145, a) +
      va([[29, a], [72, a]], 0, 1.1) + va([[112, a], [157, a]], 1.6, 1.5) + va([[53, a], [53, b], [72, b]], 0.5, 1.2) + va([[112, b], [126, b]], 2.1, 0.7) + (deux ? va([[29, b], [39.5, b], [72, b]], 0.4, 1.3) + va([[126, b], [145, b], [145, a], [157, a]], 2.8, 1.2) : va([[29, b], [39.5, b]], 0.4, 0.6)) +
      boite(158, a - 14, 37, 37, "surface", "axis", 1, ` stroke-dasharray="3 3"`) + groupe(sans, photo(158, a - 14, 37, { n: "x2" })) + groupe(img, photo(158, a - 14, 37)) + mots([mot(93, a + 2, "gelé", "conv-t"), mot(93, b + 2, "copie", "conv-t"), mot(39.5, b - 7, "0", "zero-t", "middle", 1 - ouv), mot(126, b - 7, "zero conv", "zero-t"), mot(17, 84.5, "contours", "ink"), mot(176.5, 51, "image générée", "ink")]);
  } },
  // Le trajet complet, comme la grande figure de la page : le texte et le décodeur une fois, le U-Net en boucle sur le latent. Le premier pas se voit, les autres passent en accéléré.
  sd: { ms: 7000, vue: 420, dessin(p) {
    const S = 64, c = 53, X = [121, 194, 243], w = 26, y = c - w / 2, q = 0.44;
    const n = p < 0.12 ? 1 : p < 0.36 ? 0 : Math.min(1, (p - 0.36) / 0.4), t = 1000 - 980 * n, net = p < 0.14 ? 0 : p < 0.36 ? cloche((p - 0.27) / 0.05) : p < 0.76 ? 0.7 : 0, vu = p < 0.12 ? 1 - entre(p, 0.05, 0.11) : entre(p, 0.84, 0.93), sort = p < 0.12 ? 1 : mel(0.35, 1, entre(p, 0.76, 0.8)), dedans = p < 0.12 ? 1 : entre(p, 0.2, 0.24), dehors = p < 0.12 ? 1 : entre(p, 0.3, 0.35);
    let s = [[8, 12], [22, 26], [8, 26], [36, 12]].map(([x, l], k) => bloc(x, k < 2 ? 4 : 13.5, l, 7, "cond", 3.5)).join("") + fleche([[52, 12.5], [61, 12.5]]) + trapeze2(63, 13, 1, 24, "cond", p > 0.12 ? cloche((p - 0.15) / 0.05) : 0) + fleche([[78, 12.5], [87, 12.5]], "cond-b");
    s += [0, 1, 2, 3, 4, 5].map(k => bloc(89.5 + 5 * k, 6, 3.8, 13, "cond", 1)).join("") + tr(`M121 12.5H${X[1] - 3}Q${X[1]} 12.5 ${X[1]} 15.5V${c - 50 * q - 5}`, "cond-b") + pointe(X[1], c - 50 * q - 2, 0, 1, "cond-b");
    s += latent(10, c - 13, 24, 2.2, 1) + `<rect x="111" y="24.5" width="172" height="61" rx="3" stroke="var(--axis)" stroke-width="1.3" vector-effect="non-scaling-stroke"/>` + fleche([[42, c], [X[0] - 2, c]]);
    s += groupe(dedans, latent(X[0], y, w, 2, p < 0.36 && p > 0.12 ? 1 : voile(t))) + fleche([[X[0] + w + 8, c], [X[1] - 44 * q - 2, c]]) + [-1, 1].map(k => `<path d="M${r2(X[1] + 44 * k * q)} ${r2(c - 50 * q)}L${r2(X[1] + 4 * k * q)} ${r2(c - 24 * q)}V${r2(c + 24 * q)}L${r2(X[1] + 44 * k * q)} ${r2(c + 50 * q)}Z" fill="var(--conv-f)" stroke="var(--conv-b)" stroke-width="1.3" stroke-linejoin="round" vector-effect="non-scaling-stroke"${lueur("conv", net)}/>`).join("") + fleche([[X[1] + 44 * q + 2, c], [X[2] - 2, c]]) + groupe(dehors, latent(X[2], y, w, 2, p < 0.12 ? 0 : voile(t - 20)));
    s += tr(`M${X[2] + 13} ${y + w + 3}V78Q${X[2] + 13} 81 ${X[2] + 10} 81H${X[0] + 16}Q${X[0] + 13} 81 ${X[0] + 13} 78V${y + w + 7}`, "s3", 1.3, ` stroke-dasharray="4 3"`) + pointe(X[0] + 13, y + w + 2.5, 0, -1, "s3");
    s += groupe(sort, fleche([[285, c], [301, c]]) + trapeze(303, 24, 24, S, "conv", true, p > 0.12 ? cloche((p - 0.82) / 0.05) : 0).replace(/^/, `<g transform="translate(0 ${c - 44})">`) + "</g>") + groupe(sort, fleche([[329, c], [341, c]]));
    return s + boite(344, c - 32, S, S, "surface", "axis", 1) + `<g opacity="${r2(vu)}">${photo(344, c - 32, S)}</g>` + mots([mot(29, 28.5, "texte", "cond-t"), mot(70, 32, "CLIP", "cond-t"), mot(25, 76, "z_T", "ink"), cache(X[1] - 11, 78, 22, 6), mot(X[1], 83.3, "U-Net", "ink"), mot(X[0] + 4, 32, "50 pas", "soft"), mot(X[2] + 14, 32, p > 0.12 && p < 0.76 ? "z_r" : "z_0", "ink"), mot(315, 20, "VAE", "conv-t")], 6.5);
  } },
  // Les trois changements : les blocs transformer (orange) quittent la plus haute résolution pour les basses ; chaque token est lu par deux encodeurs ; le cadrage de l'image devient une condition.
  sdxl: { ms: 6600, dessin(p) {
    const va = p > 0.08, u = (d, f) => (va ? entre(p, d, f) : 1), L = [[null, 0], [1, 2], [1, 10], [1, null], [0, null]], hb = 11.5, dy = 15.8, y0 = 6.5; let s = "";
    L.forEach((l, i) => l.forEach((d, m) => { if (d === null) return; const y = y0 + i * dy, x = m ? 33 : 5; s += groupe(m ? u(0.14, 0.2) : 1, bloc(x, y, 7.5, hb, "conv", 1.2)); for (let k = 0; k < d; k++) s += groupe(m ? u(0.2 + 0.018 * k, 0.24 + 0.018 * k) : 1, bloc(x + 9.3 + 4.5 * k, y, 3.2, hb, "attn", 1)); }));
    for (let i = 0; i < 4; i++) s += bloc(101 + 7 * i, y0, 5, 27, "cond", 1.2) + groupe(u(0.46 + 0.02 * i, 0.52 + 0.02 * i), bloc(101 + 7 * i, y0 + 29, 5, 45, "cond", 1.2, "", 0.7));
    const H = 36, l = H * 1.52, x = 141, y = 13, q = 0.39 * H * (va ? entre(p, 0.68, 0.8) : 1), o = u(0.62, 0.66), gris = (a, b) => (b > 0.1 ? `<rect x="${r2(a)}" y="${y}" width="${r2(b)}" height="${H}" fill="var(--surface)" fill-opacity=".7"/>` : "");
    s += `<svg x="${x}" y="${y}" width="${r2(l)}" height="${H}" viewBox="0 0 1 ${r2(1 / 1.52)}" preserveAspectRatio="none" style="width:${r2(l)}px;height:${H}px">${pose("x", 0, 0, 1)}</svg>` + groupe(o, gris(x, q) + gris(x + q + H, l - q - H) + `<rect x="${r2(x + q)}" y="${y}" width="${H}" height="${H}" stroke="var(--ink)" stroke-width="1.8" vector-effect="non-scaling-stroke"/>`);
    for (let k = 0; k < 6; k++) s += groupe(u(0.8 + 0.015 * k, 0.84 + 0.015 * k), bloc(x + 3 + 8.6 * k, 65, 6, 10, "cond", 1.2));
    return s + groupe(u(0.78, 0.82), fleche([[x + l / 2, 51.5], [x + l / 2, 62.5]], "cond-b")) + mots([mot(12, 86, "SD 1.5"), mot(56, 86, "SDXL", "ink"), mot(114, 86, "768 + 1280", "cond-t"), mot(x + l / 2, 83, "cadrage", "cond-t")]);
  } },
  // À gauche, l'entraînement : un segment par couple (donnée, bruit), et ils se croisent. À droite, l'ODE de la vitesse marginale exacte, du bruit aux données : des courbes qui ne se croisent pas.
  flot: { ms: 6000, dessin(p) {
    const M = [[.55, -1.15, .24], [.45, 1.15, .24]], V = 2.5, y = x => r2(42 - (x / V) * 33), xa = t => r2(17 + 68 * t), xb = t => r2(115 + 68 * t);
    const u = (x, t) => { let q = 0, s = 0; for (const [w, m, e] of M) { const v = ((1 - t) * e) ** 2 + t * t, d = x - (1 - t) * m, k = (w * Math.exp((-d * d) / (2 * v))) / Math.sqrt(v); q += k; s += k * ((t * d) / v - m - ((1 - t) * e * e * d) / v); } return s / q; };
    const S = une("S15", () => { const r = alea(5), z = normale(r); return Array.from({ length: 11 }, (_, k) => [M[k % 2][1] + M[k % 2][2] * z(), Math.max(-2.2, Math.min(2.2, z()))]); });
    const C = une("C15", () => [-2.1, -1.3, -.6, .42, 1.2, 2.1].map(x => { const c = [x]; for (let i = 0; i < 60; i++) { const t = 1 - i / 60, a = u(x, t); x -= (a + u(x - a / 60, t - 1 / 60)) / 120; c.push(x); } return c; }));
    const a = p < 0.08 ? 1 : p > 0.92 ? entre(p, 0.92, 0.99) : 0, w = Math.max(a, entre(p, 0.12, 0.42)), k = 60 * (a > 0 ? 1 : souple(Math.max(0, Math.min(1, (p - 0.46) / 0.42)))), m = Math.floor(k);
    // les deux lois, en bleu, de part et d'autre de chaque dessin
    const loi = (X, t, sens) => { let d = `M${X} ${y(-V)}`, mx = 0; const q = x => M.reduce((r, [w, n, e]) => { const v = ((1 - t) * e) ** 2 + t * t; return r + (w * Math.exp(-((x - (1 - t) * n) ** 2) / (2 * v))) / Math.sqrt(v); }, 0); for (let i = 0; i <= 50; i++) mx = Math.max(mx, q(-V + i * V / 25)); for (let i = 0; i <= 50; i++) { const x = -V + (i * V) / 25; d += `L${r2(X + (sens * 10 * q(x)) / mx)} ${y(x)}`; } return `<path d="${d}L${X} ${y(V)}Z" fill="var(--conv-f)" stroke="var(--conv-b)" stroke-width="1" vector-effect="non-scaling-stroke"/>`; };
    let s = une("L15", () => loi(17, 0, -1) + loi(85, 1, 1) + loi(115, 0, -1) + loi(183, 1, 1)) + S.map(([x0, e], i) => { const f = Math.max(0, Math.min(1, w * 1.5 - i * .05)); return f < .01 ? "" : tr(`M${xa(0)} ${y(x0)}L${xa(f)} ${y(mel(x0, e, f))}`, "s2", i ? 1.2 : 2, i ? ` opacity=".6"` : ""); }).join("");
    if (k > .3) s += C.map((c, i) => { const P = c.slice(0, m + 1).map((x, n) => `${xb(1 - n / 60)} ${y(x)}`), z = m < 60 ? mel(c[m], c[m + 1], k - m) : c[60]; P.push(`${xb(1 - k / 60)} ${y(z)}`); return tr("M" + P.join("L"), "s3", i === 3 ? 2 : 1.4, ` stroke-dasharray="3.4 2.4"`) + rond(xb(1 - k / 60), y(z), i === 3 ? 3.2 : 1.9, i === 3 ? "marque" : "s3", i === 3 ? "cerne" : "surface", 1); }).join("");
    return s + mots([mot(17, 85, "x_0", "ink"), mot(85, 85, "ε", "ink"), mot(115, 85, "x_0", "ink"), mot(183, 85, "ε", "ink"), mot(51, 85, "entraînement"), mot(149, 85, "génération")]);
  } },
  // La matrice de la joint attention. Une ligne lit, une colonne est lue. En clair, les lignes de l'image, qui existaient dans le U-Net ; en foncé, celles du texte.
  mmdit: { ms: 6600, dessin(p) {
    const c = 9.6, L = 2, N = 4, n = L + N, x0 = 73, y0 = 21, T = n * c, B = L * c, Q = [3, 5, 6, 13];
    const jeton = k => (k < L ? bloc(-3.9, -3.9, 7.8, 7.8, "cond", 1.5) : patch(Q[k - L], 7.8)), pose1 = (k, x, y) => `<g transform="translate(${r2(x)} ${r2(y)})">${une("J" + k, () => jeton(k))}</g>`;
    const r = p < 0.1 || p > 0.94 ? -1 : ((p - 0.14) / 0.66) * n, ordre = [2, 3, 4, 5, 0, 1], vu = k => (r < 0 ? 1 : entre(r, ordre.indexOf(k), ordre.indexOf(k) + 0.9)), repos = p < 0.1 ? 1 : p > 0.94 ? 1 : 0, ici = r >= 0 && r < n ? ordre[Math.floor(r)] : 4;
    let s = ""; for (let k = 0; k < n; k++) s += pose1(k, x0 - 6.2, y0 + (k + .5) * c) + pose1(k, x0 + (k + .5) * c, y0 - 6.2) + groupe(vu(k), `<rect x="${x0}" y="${r2(y0 + k * c)}" width="${r2(T)}" height="${c}" ${k < L ? `style="fill:color-mix(in srgb,var(--attn-b) 62%,var(--attn-f))"` : `fill="var(--attn-f)"`}/>`);
    let d = ""; for (let k = 1; k < n; k++) d += `M${r2(x0 + k * c)} ${y0}v${r2(T)}M${x0} ${r2(y0 + k * c)}h${r2(T)}`;
    s += tr(d, "surface", .8, ` opacity=".6"`) + `<rect x="${x0}" y="${y0}" width="${r2(T)}" height="${r2(T)}" stroke="var(--attn-b)" stroke-width="1.3" vector-effect="non-scaling-stroke"/>` + tr(`M${r2(x0 + B)} ${y0}v${r2(T)}M${x0} ${r2(y0 + B)}h${r2(T)}`, "attn-b", 1.3);
    s += [["cerne", 3.2], ["marque", 1.7]].map(([k, l]) => `<rect x="${r2(x0 - 11)}" y="${r2(y0 + ici * c)}" width="${r2(T + 11)}" height="${c}" rx="1" stroke="var(--${k})" stroke-width="${l}" vector-effect="non-scaling-stroke"/>`).join("");
    const mots3 = x => [0, 1, 2].map(k => bloc(x + 10.5 * k, y0 + B / 2 - 4.5, 9, 9, "cond", 1.8)).join(""), sortie = r < 0 ? 1 : entre(p, 0.82, 0.92), yi = y0 + B + (N * c) / 2;
    s += mots3(6) + photo(6, yi - 15, 30, { o: voile(150) }) + fleche([[40, y0 + B / 2], [57, y0 + B / 2]]) + fleche([[40, yi], [57, yi]]) + fleche([[x0 + T + 4, y0 + B / 2], [x0 + T + 21, y0 + B / 2]]) + fleche([[x0 + T + 4, yi], [x0 + T + 21, yi]]) + groupe(sortie, mots3(161) + photo(161, yi - 15, 30, { o: voile(150) }));
    return s + mots([mot(21, 13, "texte", "cond-t"), mot(21, 85.5, "image", "ink"), mot(x0 + T / 2, 85.5, "joint attention", "attn-t")]);
  } },
  // Quatre images d'une même matinée : le soleil monte. Le token jaune lit d'abord son image (orange), puis la même position dans les autres images (violet).
  video: { ms: 5600, dessin(p) {
    const F = 4, n = 4, S = 41, e = 8, c = S / n, f0 = 1, q0 = 5, y0 = 31, X = f => 6 + f * (S + e), esp = 1 - entre(p, 0.4, 0.5) + entre(p, 0.92, 1), tps = p < 0.5 ? 1 - entre(p, 0.06, 0.14) : entre(p, 0.42, 0.52);
    let s = "", l = ""; const cy = y0 + (Math.floor(q0 / n) + 0.5) * c, cx = f => X(f) + ((q0 % n) + 0.5) * c;
    for (let f = 0; f < F; f++) {
      s += photo(X(f), y0, S, { n: ["h0", "h1", "h2", "x"][f], b: "axis", l: 1 });
      for (let k = 0; k < n * n; k++) { if ((f === f0) === (k === q0) || (f !== f0 && k !== q0)) continue; const t = f !== f0; s += `<rect x="${r2(X(f) + (k % n) * c)}" y="${r2(y0 + Math.floor(k / n) * c)}" width="${c}" height="${c}" fill="var(--${t ? "cond" : "attn"})" opacity="${r2(t ? tps * 0.62 : esp * 0.46)}"/>`; }
      s += tr([1, 2, 3].map(k => `M${r2(X(f) + k * c)} ${y0}v${S}M${X(f)} ${r2(y0 + k * c)}h${S}`).join(""), "surface", 1.1);
    }
    const haut = r2(cy - c / 2 - 1.5); for (const f of [0, 2, 3]) { const d = Math.abs(f - f0), my = haut - 18 - 15 * (d - 1), mx = (cx(f0) + cx(f)) / 2; l += tr(`M${r2(cx(f0))} ${haut}Q${r2(mx)} ${r2(my)} ${r2(cx(f))} ${haut}`, "cond", 1.6) + pointe(cx(f), haut, cx(f) - mx, haut - my, "cond", 5.5); }
    for (const [k, w] of [["cerne", 4.4], ["marque", 2.4]]) s += `<rect x="${r2(X(f0) + (q0 % n) * c)}" y="${r2(y0 + Math.floor(q0 / n) * c)}" width="${c}" height="${c}" rx="1" stroke="var(--${k})" stroke-width="${w}" vector-effect="non-scaling-stroke"/>`;
    return s + groupe(tps, l) + mots([mot(X(f0) + S / 2, 80, "attention spatiale", "attn-t", "middle", esp), mot(100, 9, "attention temporelle", "cond-t", "middle", tps)]);
  } },
};

/* ---------- une forme ---------- */
function trapeze2(x, w, y0, y1, k, vif = 0) { const d = 6; return `<path d="M${x} ${y0}L${x + w} ${y0 + d}V${y1 - d}L${x} ${y1}Z" fill="var(--${k}-f)" stroke="var(--${k}-b)" stroke-width="1.3" vector-effect="non-scaling-stroke"${lueur(k, vif)}/>` + hachures(x, w, y0, y1, y0 + d, y1 - d, k + "-b"); }

export const animees = new Set(Object.keys(D).filter(k => D[k].ms));
/** Le dessin au repos : une chaîne SVG complète, sans fond ni taille. */
export function vignette(id) {
  const d = D[id]; if (!d) { console.error("vignette inconnue :", id); return ""; }
  return `<svg class="vignette v-${id}" viewBox="0 0 ${d.vue || 200} 88" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d.dessin(0)}</svg>`;
}
/* Un seul moteur par <svg>. Deux grandeurs : p, l'instant de la boucle ; m, la part de repos (0 : on joue, 1 : au repos).
   Démarrer ou arrêter ne fait que changer la cible : la vitesse et m y vont en douceur, donc rien ne saute, même si l'on revient pendant le retour.
   Entre les deux, fondu croisé exact (plus-lighter) : ce qui est commun aux deux images ne bouge ni ne pâlit. */
const moteurs = new WeakMap(), RETOUR = 350, NS = "http://www.w3.org/2000/svg";
/* Un dessin remplace le précédent en gardant les éléments déjà en place : une <image> recréée à chaque pas pourrait clignoter. */
let atelier; const poser = (el, html) => { atelier ??= document.implementation.createHTMLDocument("").createElementNS(NS, "svg"); atelier.innerHTML = html; accorder(el, atelier); };
const accorder = (a, b) => {
  let x = a.firstChild, y = b.firstChild;
  while (y) {
    const suite = y.nextSibling, apres = x?.nextSibling;
    if (!x) a.append(y); else if (x.nodeName !== y.nodeName) x.replaceWith(y); else if (y.nodeType === 3) { if (x.data !== y.data) x.data = y.data; }
    else { for (const { name, value } of y.attributes) if (x.getAttribute(name) !== value) x.setAttribute(name, value); for (const { name } of [...x.attributes]) if (!y.hasAttribute(name)) x.removeAttribute(name); accorder(x, y); }
    x = apres; y = suite;
  }
  while (x) { const apres = x.nextSibling; x.remove(); x = apres; }
};
function moteur(svg, id) {
  const d = D[id], M = { p: +svg.dataset.p || 0, m: +svg.dataset.m || 0, v: 0, joue: false, n: 0 }; let der = 0, cout = 0, saute = false, A = null, B = null, pose = null; // pose : le dessin en place, pour ne pas le refaire quand rien n'a bougé
  if (!svg.dataset.p) M.m = 0;
  const peindre = () => {
    if (M.m <= 0) { if (A) { svg.replaceChildren(...A.childNodes); A = B = pose = null; } const s = d.dessin(M.p); if (s !== pose) poser(svg, (pose = s)); return; }
    pose = null;
    if (!A?.isConnected) { [A, B] = [0, 1].map(() => { const g = document.createElementNS(NS, "g"); g.style.mixBlendMode = "plus-lighter"; return g; }); A.append(...svg.childNodes); svg.append(A, B); poser(B, d.dessin(0)); svg.style.isolation = "isolate"; }
    const o = doux(M.m); poser(A, d.dessin(M.p)); A.style.opacity = 1 - o; B.style.opacity = o;
  };
  const tour = t => {
    const dt = der ? Math.min(50, t - der) : 16; der = t;
    M.v += Math.max(-dt / RETOUR, Math.min(dt / 450, (M.joue ? 1 : 0) - M.v)); M.v = Math.max(0, Math.min(1, M.v));
    M.p = (M.p + (dt * doux(M.v)) / d.ms) % 1; M.m = Math.max(0, Math.min(1, M.m + (M.joue ? -dt : dt) / RETOUR));
    if (!svg.isConnected || (!M.joue && M.m >= 1)) { M.n = 0; der = 0; M.p = M.m = M.v = 0; if (B?.isConnected) svg.replaceChildren(...B.childNodes); A = B = pose = null; poser(svg, d.dessin(0)); svg.style.isolation = ""; delete svg.dataset.p; delete svg.dataset.m; return; }
    saute = cout > 7 && !saute; // machine lente : une image sur deux
    if (!saute) { const a = performance.now(); peindre(); cout += (performance.now() - a - cout) * 0.1; svg.dataset.p = r2(M.p * 100) / 100; svg.dataset.m = r2(M.m); }
    M.n = requestAnimationFrame(tour);
  };
  return Object.assign(M, { va(joue) { M.joue = joue; if (joue && !M.n) M.n = requestAnimationFrame(tour); } });
}
/** Anime un <svg> produit par vignette(id), à partir de ce qu'il montre (le repos, ou l'instant d'un dessin cloné en route). Rend stop(), qui le ramène au repos en 350 ms. */
export function animer(svg, id) {
  if (!D[id]?.ms || !svg || matchMedia("(prefers-reduced-motion:reduce)").matches) return () => {};
  let M = moteurs.get(svg); if (!M) moteurs.set(svg, (M = moteur(svg, id)));
  const tour = (M.tour = {}); M.va(true);
  return () => { if (M.tour === tour) M.va(false); };
}
/** L'instant p (0 à 1) de la boucle, pour les planches de contrôle. */
export const instant = (id, p) => D[id].dessin(p);

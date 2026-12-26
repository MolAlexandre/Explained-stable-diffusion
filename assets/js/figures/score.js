// Le score et la probability flow ODE : trois niveaux de bruit, le même champ exact, les mêmes points.
import { h } from "./graphe.js";
import { abar, alea, normale, melange, tirer, epsEtoile } from "./monde.js";
import { arc, el, entre, film, mel, mot, r2, tex, texte } from "./forward.js";

/* Les états sont divisés par √ᾱ_t : x̄ = x_0 + ν ε, avec ν = √((1−ᾱ_t)/ᾱ_t). L'ODE y est dx̄/dν = ε*(x_t, t), donc un point avance exactement
   dans la direction du score, et les trois dessins ont la même échelle. Le débruiteur est celui de la distribution en spirale, sans réseau. */
const M = melange.spirale, e = [0, 0], niveau = t => { const a = t < 1 ? 1 - 1e-6 : abar.lineaire[t - 1]; return Math.sqrt((1 - a) / a); };
const bruit = (x, y, nu) => { const a = 1 / Math.sqrt(1 + nu * nu); epsEtoile(M, a * x, a * y, a * a, e); return e; };
/** La solution de l'ODE depuis (x, y), de n0 à n1 : Runge-Kutta d'ordre 4, pas réguliers en log ν. Rend [ν, x, y] à chaque pas. */
function suivre(x, y, n0, n1, K) {
  const L = [[n0, x, y]], q = Math.log(n1 / n0) / K, f = (l, u, v) => { const n = n0 * Math.exp(l), b = bruit(u, v, n); return [n * b[0], n * b[1]]; };
  for (let k = 0; k < K; k++) {
    const l = k * q, a = f(l, x, y), b = f(l + q / 2, x + (q / 2) * a[0], y + (q / 2) * a[1]), c = f(l + q / 2, x + (q / 2) * b[0], y + (q / 2) * b[1]), d = f(l + q, x + q * c[0], y + q * c[1]);
    x += (q / 6) * (a[0] + 2 * b[0] + 2 * c[0] + d[0]); y += (q / 6) * (a[1] + 2 * b[1] + 2 * c[1] + d[1]); L.push([n0 * Math.exp(l + q), x, y]);
  }
  return L;
}

export function score(cadre) {
  const dit = h("div", "ch-dit", `<p class="ch-score"><b>Score</b> ${tex(String.raw`\nabla\log q_t(x)`)}, estimé par le réseau</p><p class="ch-retour"><b>Probability flow ODE</b>, du bruit à l’image</p>`), hote = h("div"); cadre.append(dit, hote);
  const N = 260, P0 = tirer(M, N, 3), z = normale(alea(8)), B = Float64Array.from({ length: 2 * N }, () => z()), T = [350, 120, 20], NU = T.map(niveau), fin = NU[2], K = 240;
  const D = [[-.45, 2.5], [2.45, .6], [-2.3, .95], [-1.6, -1.95], [1.1, -2.35]].map(([x, y]) => suivre(x, y, NU[0], fin, K)); // le premier est le point suivi
  const rang = nu => Math.max(0, Math.min(K, (Math.log(nu / NU[0]) / Math.log(fin / NU[0])) * K)), ici = (c, nu) => { const k = rang(nu), i = Math.min(K - 1, Math.floor(k)), f = k - i; return [mel(c[i][1], c[i + 1][1], f), mel(c[i][2], c[i + 1][2], f)]; };
  let mode, image = () => {}, vu = 0;
  const batir = () => {
    const etroit = hote.clientWidth < 600; if (mode === etroit) return; mode = etroit; hote.replaceChildren();
    const S = etroit ? [0, 2] : [0, 1, 2], n = S.length, [L, R, X, y0, H, V, G, F] = etroit ? [420, 95, [97, 323], 97, 240, 2.8, 9, 16.5] : [1000, 148, [150, 500, 850], 150, 354, 2.8, 12, 17], u = R / V, pas = (2 * R) / G;
    const s = el(hote, "svg", { class: "f-dessin", viewBox: `0 0 ${L} ${H}`, role: "img", "aria-label": "Le score à trois niveaux de bruit. À fort bruit, les flèches pointent vers la moyenne des données\u00a0; à faible bruit, vers la donnée la plus proche. Cinq points partis du bruit suivent ces flèches et arrivent sur les données." });
    const defs = el(s, "defs"), E = S.map((k, i) => {
      const id = `sc-${etroit ? "e" : "l"}${i}`; el(el(defs, "clipPath", { id }), "rect", { x: X[i] - R, y: y0 - R, width: 2 * R, height: 2 * R, rx: 3 });
      const v = el(s, "rect", { x: X[i] - R, y: y0 - R, width: 2 * R, height: 2 * R, rx: 3, fill: "none", stroke: "var(--axis)", "stroke-width": 1.4, "stroke-dasharray": "4 5" }), g = el(s, "g", { "clip-path": `url(#${id})` });
      const nuage = el(g, "path", { stroke: "var(--conv-b)", "stroke-width": etroit ? 3 : 4, "stroke-linecap": "round", opacity: .75, fill: "none" }), champ = el(g, "path", { stroke: "var(--ink)", "stroke-width": etroit ? 1 : 1.25, fill: "none", opacity: .62 }), pointes = el(g, "path", { fill: "var(--ink)", opacity: .62 });
      const che = D.map((_, j) => el(g, "path", { stroke: "var(--s3)", "stroke-width": j ? 1.9 : 2.8, "stroke-dasharray": "5 4", fill: "none" })), pts = D.map((_, j) => el(g, "circle", { r: (j ? 3.6 : 5.8) * (etroit ? .8 : 1), fill: `var(--${j ? "s3" : "marque"})`, stroke: `var(--${j ? "surface" : "cerne"})`, "stroke-width": 1.5 }));
      const noms = [texte(s, X[i], y0 + R + F + 8, `t = ${T[k]}`, F + 3), mot(s, X[i], y0 + R + 2 * F + 13, (etroit ? ["vers la moyenne", "", "vers les données proches"] : ["bruit fort\u00a0: vers la moyenne des données", "bruit moyen", "bruit faible\u00a0: vers les données proches"])[k], F)];
      const bord = el(s, "rect", { x: X[i] - R, y: y0 - R, width: 2 * R, height: 2 * R, rx: 3, fill: "none", stroke: "var(--axis)", "stroke-width": 1.2 });
      const lieu = (a, b) => [r2(X[i] + u * a), r2(y0 - u * b)];
      return (nu, voir, fleches, points) => { // l'état du dessin au niveau de bruit nu
        [g, bord].forEach(q => q.setAttribute("opacity", r2(voir))); v.setAttribute("opacity", 1 - voir); noms.forEach(m => m.setAttribute("opacity", r2(.35 + .65 * voir))); if (voir < .01) return;
        nuage.setAttribute("d", [...Array(N).keys()].map(j => `M${lieu(P0[2 * j] + nu * B[2 * j], P0[2 * j + 1] + nu * B[2 * j + 1])}h0`).join("")); let d = "", q = "";
        for (let a = 0; a < G; a++) for (let b = 0; b < G; b++) {
          const px = X[i] - R + (a + .5) * pas, py = y0 - R + (b + .5) * pas, w = bruit((px - X[i]) / u, (y0 - py) / u, nu), dx = -nu * w[0] * u, dy = nu * w[1] * u, m = Math.hypot(dx, dy) || 1, l = fleches * pas * .84 * (1 - Math.exp(-m / (.55 * pas))); if (l < 1.6) continue;
          const ux = dx / m, uy = dy / m, x1 = px + (ux * l) / 2, y1 = py + (uy * l) / 2, t = Math.min(etroit ? 3.6 : 4.6, .5 * l); d += `M${r2(px - (ux * l) / 2)} ${r2(py - (uy * l) / 2)}L${r2(x1 - t * .6 * ux)} ${r2(y1 - t * .6 * uy)}`; q += `M${r2(x1)} ${r2(y1)}L${r2(x1 - t * ux - t * .5 * uy)} ${r2(y1 - t * uy + t * .5 * ux)}L${r2(x1 - t * ux + t * .5 * uy)} ${r2(y1 - t * uy - t * .5 * ux)}Z`;
        }
        champ.setAttribute("d", d || "M0 0"); pointes.setAttribute("d", q || "M0 0"); const kk = Math.floor(rang(Math.max(fin, nu)));
        D.forEach((c, j) => { const o = ici(c, Math.max(fin, nu)), [cx, cy] = lieu(...o); che[j].setAttribute("d", "M" + [...c.slice(0, kk + 1).filter((_, i) => i % 3 === 0).map(p => lieu(p[1], p[2])), [cx, cy]].join("L")); pts[j].setAttribute("cx", cx); pts[j].setAttribute("cy", cy); pts[j].setAttribute("opacity", r2(points)); });
      };
    });
    const fl = S.slice(1).map((_, i) => arc(s, [X[i] + R + 7, y0], [X[i + 1] - R - 7, y0], y0, "s3", { "stroke-dasharray": "5 4" }));
    image = p => {
      vu = p; E[0](NU[0], entre(p, 0, .05), entre(p, .04, .16), entre(p, .17, .22));
      const d = i => .24 + ((i - 1) * .74) / (n - 1), w = .74 / (n - 1); // chaque dessin suivant : la flèche, puis le bruit qui baisse en continu
      for (let i = 1; i < n; i++) { const a = NU[S[i - 1]], b = Math.max(fin, NU[S[i]]), q = entre(p, d(i) + .26 * w, d(i) + .96 * w); fl[i - 1](entre(p, d(i), d(i) + .14 * w)); E[i](a * (b / a) ** q, entre(p, d(i) + .12 * w, d(i) + .22 * w), 1, 1); }
    };
    image(vu);
  };
  batir(); new ResizeObserver(batir).observe(hote); film(cadre, 7000, p => image(p));
}

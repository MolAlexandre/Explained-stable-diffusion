// DDIM en deux figures : à coût égal, où en est chaque sampler ; et les trajectoires des deux, en une dimension.
import { h } from "./graphe.js";
import { abar, alea, normale } from "./monde.js";
import { A, arc, el, entre, film, img, mel, mot, r2, texte, tex, tuile } from "./forward.js";

/** Même bruit x_T, même réseau, même nombre d'évaluations. Une colonne est un nombre d'évaluations, pas un timestep. Vingt évaluations : cinquante timesteps chacune pour DDIM, un seul pour DDPM. */
export function sauts(cadre) {
  const hote = h("div"); cadre.append(hote); let mode, image = () => {}, ici = 0;
  const batir = () => {
    const e = hote.clientWidth < 600; if (mode === e) return; mode = e; hote.replaceChildren();
    const C = e ? [[10, 500, 990], [20, 0, 980]] : [[10, 500, 990], [15, 250, 985], [20, 0, 980]], [L, H, X0, X, Y, R, R0, F, N] = e ? [420, 368, 48, [216, 358], [108, 278], 44, 38, 19, 16] : [1000, 464, 96, [410, 650, 890], [128, 348], 66, 72, 22, 17], y0 = (Y[0] + Y[1]) / 2, n = C.length;
    const s = el(hote, "svg", { class: "f-dessin", viewBox: `0 0 ${L} ${H}`, role: "img", "aria-label": "DDIM et DDPM partent du même bruit x_T. Après 20 évaluations du réseau, DDIM a atteint l’image x_0, alors que DDPM n’en est qu’à x_980." });
    const xT = tuile(s, "x2", true); xT(X0, y0, R0, 1000); texte(s, X0, y0 + R0 + F + 2, "x_T", F); mot(s, X0, y0 - R0 - (e ? 24 : 28), "même bruit,", N); mot(s, X0, y0 - R0 - 8, "même réseau", N);
    const gros = (x, y, t, d) => { const m = mot(s, x, y, "", N, "ink"); m.setAttribute("text-anchor", "start"); m.innerHTML = `<tspan font-weight="700">${t}</tspan><tspan fill="var(--soft)">\u00a0: ${d}</tspan>`; };
    const xL = X[0] - R; gros(xL, Y[0] - R - 12, "DDIM", "50 timesteps par évaluation"); gros(xL, Y[1] - R - 12, "DDPM", "1 timestep par évaluation");
    const tetes = C.map(([k], c) => mot(s, X[c], e ? 14 : 18, `${k} évaluations${c || e ? "" : " du réseau"}`, N, "ink"));
    const E = C.map(([, a, b], c) => [a, b].map((t, l) => {
      el(s, "rect", { x: X[c] - R, y: Y[l] - R, width: 2 * R, height: 2 * R, rx: 2, fill: "none", stroke: "var(--axis)", "stroke-width": 1.4, "stroke-dasharray": "4 5" });
      const i = tuile(s, "x2", true), nom = texte(s, X[c], Y[l] + R + F, `x_{${t}}`, F); return o => { i(X[c], Y[l], R, t, o); nom.setAttribute("opacity", r2(.35 + .65 * o)); };
    }));
    const fl = Y.map((y, l) => C.map((_, c) => c ? arc(s, [X[c - 1] + R + 7, y], [X[c] - R - 7, y], y, "s3", { "stroke-dasharray": "5 4" }) : arc(s, [X0 + R0 + 7, y0 + (l ? 16 : -16)], [X[0] - R - 7, y], l ? y + (e ? 6 : 14) : y - (e ? 6 : 14), "s3", { "stroke-dasharray": "5 4" })));
    const notes = [mot(s, X[n - 1], Y[0] + R + F + N + 4, "image générée", N, "ink"), mot(s, X[n - 1], Y[1] + R + F + N + 4, "encore 980 évaluations", N, "ink")]; if (e) notes[1].setAttribute("x", X[1] - 22);
    image = p => {
      ici = p; const d = c => .06 + (c * .8) / n; // chaque colonne prend la même durée : la flèche, puis l'image
      C.forEach((_, c) => { const a = entre(p, d(c), d(c) + .42 / n), b = entre(p, d(c) + .4 / n, d(c) + .7 / n); fl.forEach(f => f[c](a)); E[c].forEach(f => f(b)); tetes[c].setAttribute("opacity", r2(.35 + .65 * a)); });
      notes.forEach(m => m.setAttribute("opacity", r2(entre(p, .88, .96))));
    };
    image(ici);
  };
  batir(); new ResizeObserver(batir).observe(hote); film(cadre, 6000, p => image(p));
}

/** Un mélange de deux gaussiennes en une dimension, le débruiteur exact, et le même x_T : une génération par DDIM, trois par DDPM. En fond, la densité de q(x_t), la même dans les deux panneaux. */
export function lisse(cadre) {
  const M = [[.55, -1.15, .22], [.45, 1.15, .22]], g = (x, m, v) => Math.exp(-((x - m) ** 2) / (2 * v)) / Math.sqrt(2 * Math.PI * v), V = 2.7, ab = t => (t < 1 ? 1 : abar.lineaire[t - 1]);
  const eps = (x, a) => { let q = 0, z = 0; for (const [w, m, e] of M) { const v = a * e * e + 1 - a, k = w * g(x, Math.sqrt(a) * m, v); q += k; z += (k * Math.sqrt(1 - a) * (x - Math.sqrt(a) * m)) / v; } return z / q; };
  const chemin = (x, eta, graine) => { const z = normale(alea(graine)), c = [x]; for (let t = 1000; t > 0; t--) { const a = ab(t), b = ab(t - 1), e = eps(x, a), s2 = eta * ((1 - b) / (1 - a)) * (1 - a / b); x = Math.sqrt(b) * ((x - Math.sqrt(1 - a) * e) / Math.sqrt(a)) + Math.sqrt(Math.max(0, 1 - b - s2)) * e + Math.sqrt(s2) * z(); c.push(x); } return c; };
  const c = document.createElement("canvas"); c.width = 250; c.height = 135; const k = c.getContext("2d"), d = k.createImageData(250, 135); for (let i = 0; i < 250; i++) { const a = ab(Math.round(1000 * (1 - i / 249))); let col = [], mx = 0; for (let j = 0; j < 135; j++) { const x = V - (2 * V * j) / 134, q = M.reduce((s, [w, m, e]) => s + w * g(x, Math.sqrt(a) * m, a * e * e + 1 - a), 0); col.push(q); mx = Math.max(mx, q); } col.forEach((q, j) => { const o = 4 * (j * 250 + i); d.data[o] = 91; d.data[o + 1] = 143; d.data[o + 2] = 208; d.data[o + 3] = 150 * (q / mx) ** .8; }); } k.putImageData(d, 0, 0); const fond = c.toDataURL();
  const W = cadre.clientWidth < 860 ? 400 : 470, B = 216, deux = h("div", "deux-pan"); cadre.append(deux);
  for (const [nom, note, f, eta, S] of [["DDIM", "trois générations, une trajectoire", "\\sigma=0", 0, [1]], ["DDPM", "trois générations, trois trajectoires", "\\sigma^2=\\tilde\\beta_t", 1, [3, 4, 10]]]) {
    const p = h("div", "", `<p class="tr-nom"><b>${nom}</b>${tex(f)}<i>${note}</i></p>`), s = el(p, "svg", { class: "f-dessin", viewBox: `0 0 ${W} ${B + 27}`, role: "img", "aria-label": `${nom} : ${note}, à partir du même x_T` }); deux.append(p);
    const X = i => r2(24 + (i / 1000) * (W - 48)), Y = x => r2(B / 2 - (x / V) * (B / 2)); el(s, "image", { x: 24, y: 0, width: W - 48, height: B, href: fond, preserveAspectRatio: "none" });
    for (const g0 of S) { const c = chemin(.28, eta, g0); let D = ""; for (let i = 0; i <= 1000; i += 4) D += `${D ? "L" : "M"}${X(i)} ${Y(c[i])}`; el(s, "path", { d: D, fill: "none", stroke: "var(--ink)", "stroke-width": 1.7, "stroke-linejoin": "round" }); el(s, "circle", { cx: X(1000), cy: Y(c[1000]), r: 4.6, fill: "var(--s3)", stroke: "var(--surface)", "stroke-width": 1.4 }); }
    el(s, "circle", { cx: X(0), cy: Y(.28), r: 5.6, fill: "var(--marque)", stroke: "var(--cerne)", "stroke-width": 1.6 }); texte(s, 30, B + 21, "x_T", 19); texte(s, W - 28, B + 21, "x_0", 19); mot(s, W / 2, B + 20, "t, de 1000 à 0", 16);
  }
}

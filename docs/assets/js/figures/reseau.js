// Le réseau en deux figures : pourquoi le U-Net change de résolution et garde des skips ; le DiT, une suite de tokens et des blocs identiques.
import { h } from "./graphe.js";
import { alea, normale } from "./monde.js";
import { A, el, entre, film, img, mel, mot, r2, texte } from "./forward.js";

const charger = nom => new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = non; i.src = img(nom); });
/** L'image de référence en n×n pixels, trois canaux de −1 à 1, et un bruit gaussien de même taille. */
const donnees = async (n, graine) => {
  const i = await charger("x"), c = document.createElement("canvas"); c.width = c.height = n; const k = c.getContext("2d", { willReadFrequently: true }); k.imageSmoothingQuality = "high";
  k.drawImage(i, 0, 0, n, n); const d = k.getImageData(0, 0, n, n).data, z = normale(alea(graine)), x0 = new Float64Array(3 * n * n), e = Float64Array.from({ length: 3 * n * n }, () => z());
  for (let p = 0; p < n * n; p++) for (let q = 0; q < 3; q++) x0[3 * p + q] = d[4 * p + q] / 127.5 - 1; return [x0, e];
};
/** Un tableau n×n×3 devient une image, une valeur par pixel ; k est l'échelle du contraste. */
const peindre = (v, n, k = 1) => { const c = document.createElement("canvas"); c.width = c.height = n; const x = c.getContext("2d"), d = x.createImageData(n, n); for (let p = 0; p < n * n; p++) { for (let q = 0; q < 3; q++) d.data[4 * p + q] = 127.5 * (1 + k * v[3 * p + q]); d.data[4 * p + 3] = 255; } x.putImageData(d, 0, 0); return c.toDataURL(); };
const moyenne = (v, n) => { const m = n / 2, o = new Float64Array(3 * m * m); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) o[3 * ((j >> 1) * m + (i >> 1)) + q] += v[3 * (j * n + i) + q] / 4; return o; };
const agrandir = (v, m) => { const n = 2 * m, o = new Float64Array(3 * n * n), b = u => Math.max(0, Math.min(m - 1, u)); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i - .5) / 2, y = (j - .5) / 2, i0 = Math.floor(x), j0 = Math.floor(y), a = x - i0, c = y - j0; for (let q = 0; q < 3; q++) { const V = (J, I) => v[3 * (b(J) * m + b(I)) + q]; o[3 * (j * n + i) + q] = (1 - c) * ((1 - a) * V(j0, i0) + a * V(j0, i0 + 1)) + c * ((1 - a) * V(j0 + 1, i0) + a * V(j0 + 1, i0 + 1)); } } return o; };
const image = (parent, x, y, R, href) => { const g = el(parent, "g"); el(g, "image", { x: x - R, y: y - R, width: 2 * R, height: 2 * R, href, preserveAspectRatio: "none", style: "image-rendering:pixelated" }); el(g, "rect", { x: x - R, y: y - R, width: 2 * R, height: 2 * R, rx: 1.5, fill: "none", stroke: "var(--ink)", "stroke-width": 1.4 }); return g; };
const vide = (parent, x, y, R) => el(parent, "rect", { x: x - R, y: y - R, width: 2 * R, height: 2 * R, rx: 2, fill: "none", stroke: "var(--axis)", "stroke-width": 1.4, "stroke-dasharray": "4 5" });
/** Une ligne brisée fléchée. La fonction rendue la trace jusqu'à la fraction u. */
const trajet = (parent, P, c, plus = {}) => {
  const g = el(parent, "g"), t = el(g, "path", { stroke: `var(--${c})`, "stroke-width": 2.2, fill: "none", "stroke-linejoin": "round", ...plus }), f = el(g, "path", { fill: `var(--${c})` }), L = P.slice(1).map((q, i) => Math.hypot(q[0] - P[i][0], q[1] - P[i][1])), S = L.reduce((a, b) => a + b, 0);
  return u => { g.setAttribute("opacity", u < .02 ? 0 : 1); if (u < .02) return; let d = u * S, i = 0; while (i < L.length - 1 && d > L[i]) d -= L[i++]; const [a, b] = [P[i], P[i + 1]], x = (b[0] - a[0]) / L[i], y = (b[1] - a[1]) / L[i], e = [a[0] + x * d, a[1] + y * d], r = Math.min(d, 8);
    t.setAttribute("d", "M" + [...P.slice(0, i + 1), [e[0] - r * x, e[1] - r * y]].map(q => q.map(r2).join(" ")).join("L")); f.setAttribute("d", `M${e.map(r2)}L${r2(e[0] - 11 * x - 5 * y)} ${r2(e[1] - 11 * y + 5 * x)}L${r2(e[0] - 11 * x + 5 * y)} ${r2(e[1] - 11 * y - 5 * x)}Z`); };
};
const gauche = m => { m.setAttribute("text-anchor", "start"); return m; }, droite = m => { m.setAttribute("text-anchor", "end"); return m; }, gras = m => { m.setAttribute("font-weight", 700); return m; };
/** Une région de l'image, cernée de jaune : les deux couleurs sont fixes, car elle est posée sur l'image. */
const cerne = (g, x, y, c) => { for (const [stroke, l] of [["#17211c", 4.6], ["#f4e04d", 2.4]]) el(g, "rect", { x: r2(x - 1), y: r2(y - 1), width: r2(c + 2), height: r2(c + 2), rx: 1, fill: "none", stroke, "stroke-width": l }); };

/** Le U-Net réduit à des moyennes. À gauche, x_t moyenné par 2×2 ; à droite, la résolution restaurée, le détail venant des skips. Un poids par niveau, celui des moindres carrés, dose ce détail. La même région de 4×4 pixels est cernée partout. */
export async function niveaux(cadre) {
  const n = 32, t = 150, a = Math.sqrt(A(t)), s0 = Math.sqrt(1 - A(t)), [x0, e] = await donnees(n, 5), xt = x0.map((v, i) => a * v + s0 * e[i]), u0 = x0.map(v => a * v);
  const m1 = moyenne(xt, n), m2 = moyenne(m1, n / 2), poids = (but, fond, fin) => { let p = 0, q = 0; fin.forEach((v, i) => { p += (but[i] - fond[i]) * (v - fond[i]); q += (v - fond[i]) ** 2; }); return p / q; };
  const joindre = (but, fond, fin) => { const w = poids(but, fond, fin); return fond.map((v, i) => v + w * (fin[i] - v)); }, d1 = joindre(moyenne(u0, n), agrandir(m2, 8), m1), d0 = joindre(u0, agrandir(d1, 16), xt), eps = xt.map((v, i) => (v - d0[i]) / s0);
  const [I0, I1, I2, J1, J0] = [peindre(xt, 32, .8), peindre(m1, 16, .8), peindre(m2, 8, .8 / a), peindre(d1, 16, .8 / a), peindre(eps, 32, .38)], hote = h("div"); cadre.append(hote); let mode, dessin = () => {}, ici = 0;
  const batir = () => {
    const f = hote.clientWidth < 600; if (mode === f) return; mode = f; hote.replaceChildren();
    const [L, H, X1, X2, X3, Y1, Y2, Y3, R1, R2, R3, F, N] = f ? [420, 392, 58, 128, 210, 88, 226, 336, 54, 38, 27, 19, 16] : [1000, 478, 92, 306, 500, 112, 286, 412, 78, 54, 36, 22, 17], g = L - X1, k = L - X2; // les deux colonnes de droite, en miroir
    const s = el(hote, "svg", { class: "f-dessin", viewBox: `0 0 ${L} ${H}`, role: "img", "aria-label": "Le U-Net\u00a0: à gauche, la résolution de l’image bruitée baisse de 32×32 à 8×8 et sa composition apparaît\u00a0; à droite, la résolution est restaurée jusqu’au bruit prédit. Des skip connections transmettent le détail à chaque niveau." });
    for (const [x, y, r] of [[X2, Y2, R2], [X3, Y3, R3], [k, Y2, R2], [g, Y1, R1]]) vide(s, x, y, r);
    const T = [image(s, X1, Y1, R1, I0), image(s, X2, Y2, R2, I1), image(s, X3, Y3, R3, I2), image(s, k, Y2, R2, J1), image(s, g, Y1, R1, J0)], cj = (gr, x, y, r, m) => { const c = (2 * r) / m, u = m / 8; cerne(gr, x - r + 6 * u * c, y - r + u * c, u * c); };
    [[X1, Y1, R1, 32], [X2, Y2, R2, 16], [X3, Y3, R3, 8], [k, Y2, R2, 16], [g, Y1, R1, 32]].forEach((q, i) => cj(T[i], ...q));
    const q = 9, C = [trajet(s, [[X1, Y1 + R1 + q], [X1, Y2], [X2 - R2 - q, Y2]], "conv-b"), trajet(s, [[X2, Y2 + R2 + q], [X2, Y3], [X3 - R3 - q, Y3]], "conv-b"), trajet(s, [[X3 + R3 + q, Y3], [k, Y3], [k, Y2 + R2 + q]], "conv-b"), trajet(s, [[k + R2 + q, Y2], [g, Y2], [g, Y1 + R1 + q]], "conv-b")];
    const K = [trajet(s, [[X1 + R1 + q, Y1], [g - R1 - q, Y1]], "conv", { "stroke-dasharray": "5 4" }), trajet(s, [[X2 + R2 + q, Y2], [k - R2 - q, Y2]], "conv", { "stroke-dasharray": "5 4" })];
    texte(s, X1, Y1 - R1 - 10, "x_t", F); texte(s, g, Y1 - R1 - 10, "ε_θ(x_t, t)", F); const M = [];
    const dire = (i, ...m) => m.forEach(z => M.push([i, z])); dire(0, gras(mot(s, L / 2, Y1 - 32, "skip connection", N, "ink")), mot(s, L / 2, Y1 - 12, "le détail, au pixel près", N));
    dire(1, gauche(mot(s, X1 + 10, Y2 - 12, f ? "" : "réduire la résolution", N))); dire(2, mot(s, L / 2, Y3 + R3 + N + 5, f ? "8×8\u00a0: le contexte" : "8×8\u00a0: le contexte, une valeur par région de 4×4 pixels", N)); dire(3, droite(mot(s, g - 10, Y2 - 12, f ? "" : "la restaurer", N)));
    dire(4, mot(s, L / 2, Y2 - 12, "16×16", N));
    dessin = p => {
      ici = p; const P = (a, b) => entre(p, a, b); T[0].setAttribute("opacity", 1); [[1, .14], [2, .32], [3, .6], [4, .88]].forEach(([i, d]) => T[i].setAttribute("opacity", r2(P(d, d + .07))));
      C[0](P(.05, .15)); C[1](P(.23, .33)); C[2](P(.41, .51)); C[3](P(.7, .8)); K[1](P(.51, .6)); K[0](P(.77, .88));
      const o = [P(.77, .84), P(.05, .12), P(.38, .45), P(.7, .77), P(.51, .58)]; M.forEach(([i, z]) => z.setAttribute("opacity", r2(o[i])));
    };
    dessin(ici);
  };
  batir(); new ResizeObserver(batir).observe(hote); film(cadre, 6800, p => dessin(p));
}

/** Le DiT, lu de gauche à droite. Une ligne est un token : elle traverse les blocs, tous identiques. L'attention mélange les lignes, le MLP les traite une par une, et c, tiré du timestep et de la classe, module chaque bloc. */
export async function patchs(cadre) {
  const n = 64, t = 150, a = Math.sqrt(A(t)), s0 = Math.sqrt(1 - A(t)), [x0, e] = await donnees(n, 9), Z = peindre(x0.map((v, i) => a * v + s0 * e[i]), n, .8), E = peindre(e, n, .38), Q = 16, suivi = 6, hote = h("div"); cadre.append(hote); let mode, dessin = () => {}, ici = 0;
  const batir = () => {
    const f = hote.clientWidth < 600; if (mode === f) return; mode = f; hote.replaceChildren();
    // c, g : côté d'un patch dans la grille, et l'écart ; q, k : côté d'un token dans la suite, et son pas ; w : largeur d'une couche ; B : bords gauches des blocs
    const [L, H, c, g, q, k, y0, Xs, w, B, F, N] = f ? [420, 300, 17, 2.4, 8.5, 11, 50, 102, 13, [131, 187, 243], 19, 16] : [1000, 398, 33, 4, 13, 16.6, 50, 232, 27, [298, 402, 506, 610], 22, 17];
    const G = 4 * c + 3 * g, Xi = f ? 3 : 20, Xo = L - Xi - G, Xt = L - Xs, yT = i => y0 + (i + .5) * k, haut = y0 - 8, bas = y0 + Q * k + 8, yg = (haut + bas - G) / 2, yc = bas + (f ? 34 : 40), p2 = w * 2 + 5;
    const s = el(hote, "svg", { class: "f-dessin", viewBox: `0 0 ${L} ${H}`, role: "img", "aria-label": "Le DiT\u00a0: le latent bruité est coupé en seize patchs, qui deviennent une suite de seize tokens. Des blocs identiques, attention puis MLP, la traitent, modulés par un vecteur c tiré du timestep et de la classe. Les tokens de sortie redonnent le bruit prédit." });
    const lieu = (X, i) => [X + (i % 4) * (c + g) + c / 2, yg + (i >> 2) * (c + g) + c / 2];
    const morceau = (href, i) => { const m = el(s, "g"), v = el(m, "svg", { x: -.5, y: -.5, width: 1, height: 1, viewBox: `${i % 4} ${i >> 2} 1 1`, preserveAspectRatio: "none" }); el(v, "image", { width: 4, height: 4, href, style: "image-rendering:pixelated", preserveAspectRatio: "none" }); el(m, "rect", { x: -.5, y: -.5, width: 1, height: 1, fill: "none", stroke: i === suivi ? "#17211c" : "var(--ink)", "stroke-width": i === suivi ? 4.6 : 1.1, "vector-effect": "non-scaling-stroke" }); if (i === suivi) el(m, "rect", { x: -.5, y: -.5, width: 1, height: 1, fill: "none", stroke: "#f4e04d", "stroke-width": 2.6, "vector-effect": "non-scaling-stroke" }); return (x, y, z, o = 1) => { m.setAttribute("transform", `translate(${r2(x)} ${r2(y)}) scale(${r2(z)})`); m.setAttribute("opacity", r2(o)); }; };
    for (const X of [Xi, Xo]) for (let i = 0; i < Q; i++) { const [x, y] = lieu(X, i); el(s, "rect", { x: x - c / 2, y: y - c / 2, width: c, height: c, rx: 1, fill: "none", stroke: "var(--axis)", "stroke-width": 1.1, "stroke-dasharray": "3 4" }); }
    // les blocs, puis les lignes par-dessus
    const V = B.map(x => { const m = el(s, "g"); el(m, "rect", { x: x - 6, y: haut, width: p2 + 12, height: bas - haut, rx: 4, fill: "none", stroke: "var(--axis)", "stroke-width": 1.2 }); return ["attn", "lin"].map((o, j) => el(m, "rect", { x: x + j * (w + 5), y: haut + 6, width: w, height: bas - haut - 12, rx: 2.5, fill: `var(--${o}-f)`, stroke: `var(--${o}-b)`, "stroke-width": 1.4 })); });
    const x1 = Xs + q / 2 + 5, x2 = Xt - q / 2 - 5, fils = [...Array(Q).keys()].map(i => { const v = i === suivi; return [el(s, "path", { stroke: "var(--ink)", "stroke-width": v ? 4.6 : 1, opacity: v ? 1 : .5 }), v && el(s, "path", { stroke: "#f4e04d", "stroke-width": 2.6 })].filter(Boolean); });
    const melange = B.map(x => { const m = el(s, "g"), u = x + 1, v = x + w - 1; for (let i = 0; i < Q; i++) el(m, "path", { d: `M${u} ${r2(yT(i))}L${v} ${r2(yT(suivi))}`, stroke: "var(--attn-t)", "stroke-width": 1.1, fill: "none" }); return m; });
    const points = B.map(x => { const m = el(s, "g"); for (let i = 0; i < Q; i++) el(m, "circle", { cx: r2(x + w + 5 + w / 2), cy: r2(yT(i)), r: f ? 1.9 : 2.8, fill: "var(--lin-t)" }); return m; });
    // la condition
    const yb = yc, cond = el(s, "g"), xc = f ? 98 : 214, tige = el(cond, "path", { fill: "none", stroke: "var(--cond-b)", "stroke-width": 2, d: `M${xc} ${yb}H${B.at(-1) + p2 / 2}` }), fl = B.map(x => trajet(s, [[x + p2 / 2, yb], [x + p2 / 2, bas + 3]], "cond-b", { "stroke-width": 2 }));
    const m1 = el(cond, "rect", { x: xc - (f ? 88 : 178), y: yb - 14, width: f ? 88 : 178, height: 28, rx: 4, fill: "var(--cond-f)", stroke: "var(--cond-b)", "stroke-width": 1.4 }); m1.after(tige); mot(cond, xc - (f ? 44 : 89), yb + 5, f ? "t + classe" : "timestep t + classe y", N, "cond-t");
    const dit = mot(s, (B[0] + B.at(-1) + p2) / 2 + (f ? 14 : 0), yb + (f ? 21 : 24), f ? "échelle, décalage, porte" : "échelle γ, décalage β et porte α de chaque couche", N);
    texte(s, Xi + G / 2, yg - 12, "z_t", F); texte(s, Xo + G / 2, yg - 12, f ? "ε_θ" : "ε_θ(z_t, t, y)", F); mot(s, Xi + G / 2, yg + G + N + 5, "patchs", N); mot(s, Xo + G / 2, yg + G + N + 5, f ? "bruit" : "bruit prédit", N); mot(s, f ? Xs + 2 : Xs, haut - 10, f ? "" : "tokens", N); 
    const n1 = droite(mot(s, B[0] + w, haut - 10, "attention", N, "attn-t")), n2 = gauche(mot(s, B[0] + w + 5, haut - 10, "MLP", N, "lin-t")), n3 = mot(s, f ? (B[1] + B[2] + p2) / 2 + 16 : (B[2] + B[3] + p2) / 2, haut - 10, f ? "× L blocs" : "L blocs identiques", N, "ink");
    const pose = href => [...Array(Q).keys()].map(i => morceau(href, i)), [P0, P, S, S1] = [pose(Z), pose(Z), pose(E), pose(E)], vol = (m, i, X, Y, u, o) => { const [x, y] = lieu(X, i); m(mel(x, Y, u), mel(y, yT(i), u), mel(c, q, u), o); }; // la grille reste en place, une copie rejoint la suite
    for (let i = 0; i < Q; i++) vol(P0[i], i, Xi, Xs, 0, 1); const va = [trajet(s, [[Xi + G + (f ? 3 : 9), yg + G / 2], [Xs - q / 2 - (f ? 2 : 8), yg + G / 2]], "ink", { "stroke-width": 1.7 }), trajet(s, [[Xt + q / 2 + (f ? 2 : 8), yg + G / 2], [Xo - (f ? 3 : 9), yg + G / 2]], "ink", { "stroke-width": 1.7 })];
    const O = [...Array(Q).keys()].filter(i => i !== suivi).concat(suivi); O.forEach(i => { for (const m of [...fils[i]]) m.parentNode.insertBefore(m, melange[0]); });
    const X = p => mel(x1, x2, Math.max(0, Math.min(1, (p - .36) / .4)));
    dessin = p => {
      ici = p; const r = p >= 1; for (let i = 0; i < Q; i++) { const u = entre(p, .04 + i * .012, .14 + i * .012), v = entre(p, .8 + i * .006, .9 + i * .006), o = entre(p, .75, .79); vol(P[i], i, Xi, Xs, u, u > .01 ? 1 : 0); vol(S[i], i, Xo, Xt, 1, o); vol(S1[i], i, Xo, Xt, 1 - v, v > .01 ? 1 : 0); } va[0](entre(p, .02, .1)); va[1](entre(p, .8, .88));
      cond.setAttribute("opacity", r2(entre(p, .3, .36))); dit.setAttribute("opacity", r2(entre(p, .36, .42))); const x = X(p);
      fils.forEach(L => L.forEach(m => m.setAttribute("d", x > x1 + 1 ? `M${r2(x1)} ${r2(yT(fils.indexOf(L)))}H${r2(x)}` : "M0 0")));
      B.forEach((b, i) => { const d = (x - b) / (w + 5), on = r ? 0 : Math.max(0, 1 - Math.abs(d - .5) / 1.1), on2 = r ? 0 : Math.max(0, 1 - Math.abs(d - 1.5) / 1.1); [[on, "attn"], [on2, "lin"]].forEach(([o, c], j) => { V[i][j].style.fill = o > .02 ? `color-mix(in srgb,var(--${c}-b) ${Math.round(55 * o)}%,var(--${c}-f))` : ""; }); melange[i].setAttribute("opacity", r2(Math.max(0, Math.min(1, d * 2)))); points[i].setAttribute("opacity", r2(Math.max(0, Math.min(1, (d - 1) * 2)))); fl[i](entre(p, .31 + i * .02, .38 + i * .02)); });
      n1.setAttribute("opacity", r2(entre(p, .4, .45))); n2.setAttribute("opacity", r2(entre(p, .43, .48))); n3.setAttribute("opacity", r2(entre(p, .6, .66)));
    };
    dessin(ici);
  };
  batir(); new ResizeObserver(batir).observe(hote); film(cadre, 7000, p => dessin(p));
}

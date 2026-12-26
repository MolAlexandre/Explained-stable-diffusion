// Le contrôle en trois figures : une position qui interroge les tokens, l'extrapolation du CFG, et un bloc gelé avec sa copie.
import { coul, curseur, fr, h, lecture, legende, reglages, toile } from "./graphe.js";
import { echantillonner, epsEtoile, melange, tirer } from "./monde.js";
import { el, entre, film, img, mel, mot, r2, tex, texte, tuile } from "./forward.js";
import { ASTRE, MONT } from "../vignettes-image.js";

/** Une flèche droite de a vers b, tracée jusqu'à la fraction u. */
const fleche = (parent, a, b, c, l = 2, plus = {}) => {
  const g = el(parent, "g"), t = el(g, "path", { stroke: `var(--${c})`, "stroke-width": l, fill: "none", ...plus }), f = el(g, "path", { fill: `var(--${c})` });
  const poser = (p, q, o = 1) => { const n = Math.hypot(q[0] - p[0], q[1] - p[1]), k = 6 + 2 * l; g.setAttribute("opacity", n < k ? 0 : r2(o)); if (n < k) return; const x = (q[0] - p[0]) / n, y = (q[1] - p[1]) / n, w = k * .46; t.setAttribute("d", `M${p.map(r2)}L${r2(q[0] - .7 * k * x)} ${r2(q[1] - .7 * k * y)}`); f.setAttribute("d", `M${q.map(r2)}L${r2(q[0] - k * x - w * y)} ${r2(q[1] - k * y + w * x)}L${r2(q[0] - k * x + w * y)} ${r2(q[1] - k * y - w * x)}Z`); };
  return Object.assign((u, o = 1) => poser(a, [mel(a[0], b[0], u), mel(a[1], b[1], u)], u < .02 ? 0 : o), { poser });
};
/** Un mot lisible par-dessus un dessin : il porte un contour de la couleur du fond. */
const HALO = { stroke: "var(--surface)", "stroke-width": 5, "stroke-linejoin": "round", "paint-order": "stroke" };
const dire = (parent, x, y, s, t, c = "ink", a = "start", gras = 400) => { const e = mot(parent, x, y, s, t, c); e.setAttribute("text-anchor", a); e.setAttribute("font-weight", gras); for (const k in HALO) e.setAttribute(k, HALO[k]); return e; };
/** La figure est redessinée quand on passe de l'écran large au téléphone. */
const monter = (cadre, ms, batir) => { const hote = h("div"); cadre.append(hote); let mode, image = () => {}, ici = 0; const faire = () => { const e = hote.clientWidth < 600; if (mode === e) return; mode = e; hote.replaceChildren(); const f = batir(hote, e); image = p => { ici = p; f(p); }; image(ici); }; faire(); new ResizeObserver(faire).observe(hote); film(cadre, ms, p => image(p)); };
const TEINTE = [22, 72, 34, 14, 92]; // la nuance de chaque v_j

/** Une position de l'image interroge les tokens du prompt : à chaque arrêt, ses poids, puis la moyenne des valeurs. Les poids viennent d'une règle simple (ce que contient la case), pas d'un réseau : la légende le dit. */
export function croisee(cadre) {
  cadre.append(h("div", "ct-dit", `<p>${tex(String.raw`\text{sortie}_i=\textstyle\sum_jA_{ij}\,v_j`)}</p><p>${tex(String.raw`A_{ij}=\mathrm{softmax}_j\big(q_i^\top k_j/\sqrt d\big)`)}</p>`));
  const mots = ["un", "soleil", "sur", "la", "montagne"], n = 6, part = [ASTRE.map(v => Math.min(1, v / .42)), MONT], arrets = [[2, 2], [1, 4], [4, 1]];
  const poids = ([i, j]) => { const a = part[0][j * n + i], m = part[1][j * n + i], o = [.25, 2.7 * a, .1, .15, 2.5 * m * (1 - .75 * a)].map(Math.exp), z = o.reduce((s, v) => s + v); return o.map(v => v / z); };
  monter(cadre, 7000, (hote, e) => {
    const [L, H, S, x0, y0, xm, wm, xb, wb, ys, pas, hp, F, N] = e ? [420, 346, 176, 4, 34, 244, 88, 344, 72, 50, 37, 25, 19, 16] : [1000, 368, 300, 8, 44, 460, 116, 600, 170, 74, 60, 34, 22, 17], c = S / n;
    const s = el(hote, "svg", { class: "f-dessin", viewBox: `0 0 ${L} ${H}`, role: "img", "aria-label": "Une position de l’image calcule un poids pour chaque token du prompt, puis reçoit la moyenne des valeurs des tokens, pondérée par ces poids. La position du soleil lit surtout le token « soleil »." });
    el(s, "image", { x: x0, y: y0, width: S, height: S, href: img("x") }); el(s, "path", { d: [1, 2, 3, 4, 5].map(k => `M${x0 + k * c} ${y0}v${S}M${x0} ${y0 + k * c}h${S}`).join(""), stroke: "var(--surface)", "stroke-width": 1, opacity: .55 }); el(s, "rect", { x: x0, y: y0, width: S, height: S, rx: 2, fill: "none", stroke: "var(--ink)", "stroke-width": 1.4 });
    const Y = j => ys + j * pas, G = el(s, "g"), liens = mots.map(() => el(G, "path", { fill: "none", stroke: "var(--attn-b)", "stroke-linecap": "round" }));
    const bord = el(s, "rect", { width: c, height: c, rx: 2, fill: "none", stroke: "var(--cerne)", "stroke-width": 6.5 }), cel = el(s, "rect", { width: c, height: c, rx: 2, fill: "none", stroke: "var(--marque)", "stroke-width": 3.2 }), qi = texte(s, 0, 0, "q_i", F + 1, "cerne", { ...HALO, stroke: "#fafcf9" }); // posé sur l'image : les mêmes couleurs dans les deux thèmes
    mots.forEach((m, j) => { el(s, "rect", { x: xm, y: Y(j) - hp / 2, width: wm, height: hp, rx: hp / 2, fill: "var(--cond-f)", stroke: "var(--cond-b)", "stroke-width": 1.4 }); mot(s, xm + wm / 2, Y(j) + N * .32, m, N, "cond-t"); el(s, "path", { d: `M${xb} ${Y(j) - hp / 2}v${hp}`, stroke: "var(--axis)", "stroke-width": 1.4 }); });
    const barres = mots.map((_, j) => el(s, "rect", { x: xb, y: Y(j) - hp * .3, height: hp * .6, width: 0, fill: "var(--attn-b)" }));
    mot(s, x0 + S / 2, y0 - 12, e ? "features de l’image" : "les features de l’image, une par position", N); mot(s, xm + wm / 2, y0 - 12, e ? "tokens" : "les tokens du prompt", N); mot(s, xb + (e ? wb / 2 : wb / 2), y0 - 12, "poids", N);
    texte(s, xm + wm / 2, Y(4) + hp / 2 + F + 3, "k_j", F); texte(s, xb + wb / 2, Y(4) + hp / 2 + F + 3, "A_{ij}", F);
    // la sortie : une barre partagée selon les poids, chaque part à la teinte de sa valeur
    const [ox, oy, ol, oh] = e ? [40, 286, 340, 30] : [900, ys - hp / 2, 46, 4 * pas + hp], parts = TEINTE.map(t => el(s, "rect", { style: `fill:color-mix(in srgb,var(--cond-b) ${t}%,var(--surface))` })), cadreS = el(s, "rect", { x: ox, y: oy, width: ol, height: oh, rx: 2, fill: "none", stroke: "var(--ink)", "stroke-width": 1.5 });
    if (!e) mots.forEach((_, j) => el(s, "rect", { x: 806, y: Y(j) - hp / 2, width: 24, height: hp, rx: 2, stroke: "var(--cond-b)", "stroke-width": 1.2, style: `fill:color-mix(in srgb,var(--cond-b) ${TEINTE[j]}%,var(--surface))` }));
    const sortie = (x, y) => { texte(s, x, y, "", F).innerHTML = `sortie<tspan dy=".22em" font-size="72%" font-family="KaTeX_Math,serif" font-style="italic">i</tspan>`; }; // en romain, comme dans la formule
    if (!e) { mot(s, 818, y0 - 12, "valeurs", N); texte(s, 818, Y(4) + hp / 2 + F + 3, "v_j", F); mot(s, ox + ol / 2, y0 - 12, "moyenne", N); sortie(ox + ol / 2, oy + oh + F + 3); for (const j of [0, 1, 2, 3, 4]) el(s, "path", { d: `M834 ${Y(j)}L${ox - 6} ${mel(Y(j), oy + oh / 2, .5)}`, stroke: "var(--axis)", "stroke-width": 1.2 }); }
    else { mot(s, ox + ol / 2, oy - 9, "sortie\u00a0: la moyenne des valeurs, pondérée", N); sortie(ox + ol / 2, oy + oh + F + 1); }
    return p => {
      const pose = u => (u < .42 ? [0, 0, 0] : u < .6 ? [0, 1, entre(u, .42, .52)] : u < .72 ? [0, 1, 1] : [1, 2, entre(u, .72, .82)]), [a, b, u] = pose(p), P = arrets[a], Q = arrets[b], w0 = poids(P), w1 = poids(Q), W = w0.map((v, j) => mel(v, w1[j], u)), i = mel(P[0], Q[0], u), k = mel(P[1], Q[1], u), X = x0 + i * c, Z = y0 + k * c;
      const vuq = entre(p, .03, .09), vul = entre(p, .1, .2), vub = entre(p, .18, .28), vus = entre(p, .28, .38);
      for (const r of [bord, cel]) { r.setAttribute("x", r2(X)); r.setAttribute("y", r2(Z)); r.setAttribute("opacity", r2(vuq)); } qi.setAttribute("x", r2(X - F * .75)); qi.setAttribute("y", r2(Z + c / 2 + F * .3)); qi.setAttribute("opacity", r2(vuq));
      liens.forEach((t, j) => { const x1 = X + c + 2, y1 = Z + c / 2, x2 = mel(x1, xm - 5, vul), y2 = mel(y1, Y(j), vul); t.setAttribute("d", `M${r2(x1)} ${r2(y1)}C${r2(mel(x1, x2, .5))} ${r2(y1)} ${r2(mel(x1, x2, .5))} ${r2(y2)} ${r2(x2)} ${r2(y2)}`); t.setAttribute("stroke-width", r2((e ? .8 : 1.1) + (e ? 7 : 12) * W[j])); t.setAttribute("opacity", r2(vul && .35 + .6 * W[j])); });
      barres.forEach((r, j) => r.setAttribute("width", r2(wb * W[j] * vub)));
      let d = 0; parts.forEach((r, j) => { const f = W[j] * vus; if (e) { r.setAttribute("x", r2(ox + ol * d)); r.setAttribute("y", oy); r.setAttribute("width", r2(ol * f)); r.setAttribute("height", oh); } else { r.setAttribute("x", ox); r.setAttribute("y", r2(oy + oh * d)); r.setAttribute("width", ol); r.setAttribute("height", r2(oh * f)); } d += f; }); cadreS.setAttribute("opacity", r2(.35 + .65 * vus));
    };
  });
}

/** Le CFG sur un seul état. Données : deux croissants, celui de la condition en violet. Chaque flèche retire de l'état un bruit prédit par le débruiteur exact : −ν ε, à l'échelle. La troisième glisse sur la droite des deux premières quand w augmente. */
export function extrapoler(cadre) {
  const M = melange.classes, un = k => M.filter(m => m.c === k).map(m => ({ ...m, p: 2 * m.p })), x = [-2.1, -.72], nu = 1, W = 3, A = 1 / (1 + nu * nu), a = Math.sqrt(A), o = [0, 0];
  const bout = D => { epsEtoile(D, a * x[0], a * x[1], A, o); return [x[0] - nu * o[0], x[1] - nu * o[1]]; }, V = bout(M), C = bout(un(1)), en = w => [0, 1].map(i => V[i] + w * (C[i] - V[i])), P = [0, 1].map(k => tirer(un(k), 230, 5 + k));
  cadre.append(h("div", "ct-dit", `<p>${tex(String.raw`\tilde\varepsilon=\varepsilon_\varnothing+w\,(\varepsilon_c-\varepsilon_\varnothing)`)}</p><p class="legende"><span><i class="point" style="background:var(--cond-b)"></i>images qui suivent la condition</span><span><i class="point" style="background:var(--norm)"></i>autres images</span></p>`));
  monter(cadre, 6500, (hote, e) => {
    const [L, H, E, cx, cy, N, R] = e ? [420, 262, 96, 212, 122, 16, 5] : [1000, 440, 212, 506, 206, 17, 7.5], pt = q => [cx + E * q[0], cy - E * q[1]];
    const s = el(hote, "svg", { class: "f-dessin", viewBox: `0 0 ${L} ${H}`, role: "img", "aria-label": "Depuis un même état, le réseau donne deux prédictions, sans et avec la condition. Le CFG prolonge la droite qui va de la première à la seconde, d’un facteur w." });
    P.forEach((q, k) => el(s, "path", { d: Array.from({ length: q.length / 2 }, (_, i) => `M${pt([q[2 * i], q[2 * i + 1]]).map(r2)}h0`).join(""), stroke: `var(--${k ? "cond-b" : "norm"})`, "stroke-width": e ? 3 : 4.4, "stroke-linecap": "round", opacity: k ? .75 : .5 }));
    const X = pt(x), v = pt(V), c = pt(C), n = Math.hypot(c[0] - v[0], c[1] - v[1]), ux = (c[0] - v[0]) / n, uy = (c[1] - v[1]) / n, bout4 = pt(en(4.25));
    const droite = el(s, "path", { stroke: "var(--ink)", "stroke-width": 1.4, "stroke-dasharray": "4 5", fill: "none" }), crans = [0, 1, 2, 3, 4].map(w => { const [a, b] = pt(en(w)), d = e ? 5 : 8, g = el(s, "g"); el(g, "path", { d: `M${r2(a - d * uy)} ${r2(b + d * ux)}L${r2(a + d * uy)} ${r2(b - d * ux)}`, stroke: "var(--ink)", "stroke-width": 1.4 }); if (w > 1) dire(g, a - (e ? 14 : 22) * uy * -1, b - (e ? 14 : 22) * ux + N * .3, String(w), N, "soft", "middle"); return g; });
    const fv = fleche(s, X, v, "norm-b", e ? 2 : 3), fc = fleche(s, X, c, "cond-b", e ? 2 : 3), fg = fleche(s, X, X, "ink", e ? 2.4 : 3.8);
    el(s, "circle", { cx: X[0], cy: X[1], r: R, fill: "var(--marque)", stroke: "var(--cerne)", "stroke-width": 1.7 }); texte(s, X[0], X[1] + (e ? 23 : 32), "x_t", e ? 19 : 22, "ink", HALO);
    const lv = el(s, "g"), lc = el(s, "g"), lg = el(s, "g"), nom = (g, x, y, f, t, c) => { const m = dire(g, x, y, "", N, c, "start", 500); m.innerHTML = `<tspan font-family="KaTeX_Math,serif" font-style="italic" font-size="${N * 1.32}">ε</tspan><tspan dy=".22em" font-family="KaTeX_Main,serif" font-size="${N * .95}"${f === "c" ? ' font-style="italic"' : ""}>${f}</tspan><tspan dy="-.2em" dx=".35em">${t}</tspan>`; return m; };
    // chaque nom longe sa flèche, à gauche du nuage : au-dessus pour la première, au-dessous pour la deuxième
    if (e) { nom(lv, 2, v[1] - 2, "∅", "sans condition", "norm-t"); nom(lc, 66, X[1] - 7, "c", "avec", "cond-t"); } else { nom(lv, 104, v[1] + 2, "∅", "sans la condition, w = 0", "norm-t"); nom(lc, 214, X[1] - 12, "c", "avec la condition, w = 1", "cond-t"); }
    const tg = dire(lg, 0, 0, "", N, "ink", "end", 700);
    if (!e) dire(s, X[0] - 40, H - 14, "Chaque flèche retire de l’état un bruit prédit\u00a0; sa pointe est l’image estimée.", N, "soft");
    return p => {
      fv(entre(p, .06, .2)); lv.setAttribute("opacity", r2(entre(p, .16, .24))); fc(entre(p, .24, .38)); lc.setAttribute("opacity", r2(entre(p, .34, .42)));
      const d = entre(p, .44, .54), w = p < .56 ? 1 : p < .74 ? mel(1, 4, entre(p, .56, .74)) : mel(4, W, entre(p, .78, .9)), q = pt(en(w)), o = entre(p, .54, .58); droite.setAttribute("d", `M${v.map(r2)}L${[0, 1].map(i => r2(mel(v[i], bout4[i], d)))}`); crans.forEach((g, k) => g.setAttribute("opacity", r2(entre(d, k / 5, k / 5 + .2))));
      fg.poser(X, q, o); const t = `guidé, w = ${w.toFixed(1).replace(".", ",").replace(",0", "")}`, bas = Math.max(0, (X[1] - q[1]) / (q[0] - X[0])), [tx, ty] = e ? [q[0] - 8, q[1] + 20 + 70 * bas] : [q[0] - 16, q[1] + 32 + 120 * bas]; tg.setAttribute("x", r2(tx)); tg.setAttribute("y", r2(ty)); tg.textContent = t; lg.setAttribute("opacity", r2(o));
    };
  });
}

/** Un bloc du modèle, gelé, et sa copie. Au départ, les deux zero convolutions coupent la copie ; après l'entraînement, la condition passe. */
export function greffe(cadre) {
  const dit = h("div", "ct-dit deux", `<p><b>Au départ</b>, ${tex("Z_1=Z_2=0")} : ${tex("y_c=F(x;\\Theta)")}, le modèle d’origine</p><p><b>Après l’entraînement</b>, ${tex("y_c")} dépend de la condition ${tex("c")}</p>`); cadre.append(dit); const [dA, dB] = dit.children;
  monter(cadre, 7000, (hote, e) => {
    const g = e ? { L: 420, H: 446, R: 38, F: 19, N: 16, x: [92, 52], c: [328, 52], bg: [30, 172, 124, 70], bc: [266, 214, 124, 70], z1: [328, 128], p1: [328, 172], z2: [328, 322], p2: [92, 322], y: [92, 398] }
      : { L: 1000, H: 412, R: 58, F: 22, N: 17, x: [66, 92], c: [66, 300], bg: [356, 50, 190, 84], bc: [356, 258, 190, 84], z1: [186, 300], p1: [276, 300], z2: [646, 300], p2: [736, 92], y: [934, 92] };
    const { L, H, R, F, N } = g, s = el(hote, "svg", { class: "f-dessin", viewBox: `0 0 ${L} ${H}`, role: "img", "aria-label": "En haut, un bloc gelé du modèle. En bas, sa copie entraînée, qui reçoit aussi la condition. Deux zero convolutions, nulles au départ, relient la condition à la copie et la copie au modèle." });
    const defs = el(s, "defs"), m = el(defs, "pattern", { id: e ? "ct-gel-e" : "ct-gel", width: 9, height: 9, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }); el(m, "path", { d: "M0 0V9", stroke: "var(--conv-b)", "stroke-width": 1.6, opacity: .55 });
    const mil = b => [b[0] + b[2] / 2, b[1] + b[3] / 2], bd = (b, c) => (e ? (c ? [mil(b)[0], b[1] + b[3]] : [mil(b)[0], b[1]]) : c ? [b[0] + b[2], mil(b)[1]] : [b[0], mil(b)[1]]), r = e ? 14 : 16, dec = (a, d) => (e ? [a[0], a[1] + d] : [a[0] + d, a[1]]);
    // les chemins, dans l'ordre du calcul ; `haut` : le modèle gelé
    const E = { x1: [dec(g.x, R + 5), dec(bd(g.bg), -3)], x2: e ? [[g.x[0], g.x[1] + R + 26], [g.p1[0] - 62, g.x[1] + R + 26], [g.p1[0] - 62, g.p1[1]], [g.p1[0] - r - 3, g.p1[1]]] : [[g.p1[0], g.x[1]], [g.p1[0], g.p1[1] - r - 3]], c1: [dec(g.c, R + 5), dec(g.z1, -r - 3)], c2: [dec(g.z1, r + 3), dec(g.p1, -r - 3)], c3: [dec(g.p1, r + 2), dec(bd(g.bc), -3)], h1: [bd(g.bc, 1), dec(g.z2, -r - 3)], h2: e ? [[g.z2[0] - r - 3, g.z2[1]], [g.p2[0] + r + 3, g.p2[1]]] : [[g.z2[0] + r + 3, g.z2[1]], [g.p2[0], g.z2[1]], [g.p2[0], g.p2[1] + r + 3]], y1: [bd(g.bg, 1), dec(g.p2, -r - 3)], y2: [dec(g.p2, r + 3), dec(g.y, -R - 6)] };
    const chemin = (P, c, l) => { const a = P.at(-2), b = P.at(-1), n = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / n, (b[1] - a[1]) / n], q = el(s, "g"); el(q, "path", { d: "M" + [...P.slice(0, -1), [b[0] - 8 * u[0], b[1] - 8 * u[1]]].map(v => v.map(r2).join(" ")).join("L"), fill: "none", stroke: `var(--${c})`, "stroke-width": l, "stroke-linejoin": "round" }); el(q, "path", { d: `M${b.map(r2)}L${r2(b[0] - 11 * u[0] - 5 * u[1])} ${r2(b[1] - 11 * u[1] + 5 * u[0])}L${r2(b[0] - 11 * u[0] + 5 * u[1])} ${r2(b[1] - 11 * u[1] - 5 * u[0])}Z`, fill: `var(--${c})` }); return q; };
    const T = {}; for (const k in E) { chemin(E[k], "axis", 1.7); T[k] = chemin(E[k], "ink", 2.3); }
    const bloc = (b, gele, haut, bas) => { const q = el(s, "rect", { x: b[0], y: b[1], width: b[2], height: b[3], rx: 5, fill: "var(--conv-f)", stroke: "var(--conv-b)", "stroke-width": 1.7 }), [x, y] = mil(b); if (gele) el(s, "rect", { x: b[0], y: b[1], width: b[2], height: b[3], rx: 5, fill: `url(#${e ? "ct-gel-e" : "ct-gel"})` }); const t = texte(s, x, y + (e ? -3 : -4), haut, F, "conv-t", { ...HALO, stroke: "var(--conv-f)", "stroke-width": 7 }), v = mot(s, x, y + N * 1.4, bas, N, "conv-t"); for (const k of ["stroke-width", "stroke-linejoin", "paint-order"]) v.setAttribute(k, HALO[k]); v.setAttribute("stroke", "var(--conv-f)"); return q; };
    bloc(g.bg, 1, "F(· ; Θ)", "bloc gelé"); bloc(g.bc, 0, "F(· ; Θ_c)", "copie entraînée");
    const plus = q => { el(s, "circle", { cx: q[0], cy: q[1], r, fill: "var(--surface)", stroke: "var(--ink)", "stroke-width": 1.7 }); el(s, "path", { d: `M${q[0] - r * .5} ${q[1]}h${r}M${q[0]} ${q[1] - r * .5}v${r}`, stroke: "var(--ink)", "stroke-width": 1.8 }); }; plus(g.p1); plus(g.p2);
    const zero = (q, nom, cote) => { el(s, "circle", { cx: q[0], cy: q[1], r, fill: "var(--surface)" }); const f = el(s, "circle", { cx: q[0], cy: q[1], r, fill: "var(--zero-f)", stroke: "var(--zero-b)", "stroke-width": 2 }), t = texte(s, q[0], q[1] + F * .33, "0", F, "zero-t"), [tx, ty] = e ? [q[0] + cote * (r + 16), q[1] + F * .3] : [q[0], q[1] + r + F + 3]; texte(s, tx, ty, nom, F, "zero-t", HALO); return u => { f.setAttribute("fill-opacity", r2(u)); t.textContent = u > .5 ? "≠0" : "0"; t.setAttribute("font-size", u > .5 ? F * (e ? .84 : .78) : F); }; };
    const z1 = zero(g.z1, "Z_1", 1), z2 = zero(g.z2, "Z_2", 1); mot(s, e ? 210 : g.z2[0], e ? g.z2[1] - 12 : g.z2[1] - r - 12, "zero convolution", N, "zero-t");
    tuile(s, "x2", true)(...g.x, R, 330); el(s, "image", { x: g.c[0] - R, y: g.c[1] - R, width: 2 * R, height: 2 * R, href: img("c") }); el(s, "rect", { x: g.c[0] - R, y: g.c[1] - R, width: 2 * R, height: 2 * R, rx: 1.5, fill: "none", stroke: "var(--ink)", "stroke-width": 1.4 });
    if (e) { texte(s, g.x[0] - R - 14, g.x[1] + 6, "x", F + 2); texte(s, g.c[0] + R + 14, g.c[1] + 6, "c", F + 2); mot(s, g.c[0] - R - 42, g.c[1] + 5, "condition", N); } else { texte(s, g.x[0], g.x[1] + R + F + 2, "x", F + 1); texte(s, g.c[0], g.c[1] + R + F, "c", F + 1); mot(s, g.c[0], g.c[1] + R + F + N + 5, "condition", N); }
    texte(s, ...(e ? [g.p2[0] + 24, g.p2[1] + 31] : [mel(g.p2[0], g.y[0] - R, .52), g.y[1] - 14]), "y_c", F + 1);
    el(s, "rect", { x: g.y[0] - R, y: g.y[1] - R, width: 2 * R, height: 2 * R, rx: 2, fill: "none", stroke: "var(--axis)", "stroke-width": 1.4, "stroke-dasharray": "4 5" }); const i0 = tuile(s, "x2", true), i1 = tuile(s, "x"), n1 = e ? dire(s, g.y[0] + R + 14, g.y[1] - 4, "", N, "ink") : mot(s, g.y[0], g.y[1] + R + N + 8, "", N, "ink"), n2 = e ? dire(s, g.y[0] + R + 14, g.y[1] + N * 1.3 - 4, "", N, "soft") : mot(s, g.y[0], g.y[1] + R + 2.3 * N + 8, "", N);
    const allume = (k, o) => T[k].setAttribute("opacity", r2(o));
    return p => {
      const ouv = entre(p, .46, .58), B = p > .5, q = B ? (p - .58) / .4 : p / .42, au = (a, b) => entre(q, a, b), clos = 1 - ouv;
      // chaque passage : x traverse le bloc gelé, c et x traversent la copie ; au premier, tout s'arrête aux zero convolutions
      const garde = B ? 1 : clos; allume("x1", au(0, .14) * garde); allume("y1", au(.2, .34) * garde); allume("x2", au(0, .2) * garde); allume("c1", au(.02, .16) * garde); allume("c2", B ? au(.16, .28) : 0); allume("c3", au(.26, .4) * garde); allume("h1", au(.46, .58) * garde); allume("h2", B ? au(.58, .74) : 0); allume("y2", (B ? au(.74, .84) : au(.4, .56)) * garde);
      z1(ouv); z2(ouv);
      const oa = B ? 1 - au(.82, .94) : entre(q, .56, .72), ob = B ? au(.84, 1) : 0; i0(...g.y, R, 0, B && ob > .98 ? 0 : oa); i1(...g.y, R, 0, ob); n1.textContent = oa > .5 || ob > .5 ? "image générée" : ""; n2.textContent = ob > .5 ? "elle suit les contours" : oa > .5 ? "sans contrôle" : "";
      dA.style.opacity = r2(mel(mel(1, .4, ouv), 1, entre(p, .96, 1))); dB.style.opacity = r2(mel(.35, 1, ouv));
    };
  });
}

/** L'effet de w : les mêmes bruits, générés à w = 1 puis guidés. Un point est hors de la zone des vraies données si la densité de la classe y est plus faible que pour 99 % d'entre elles. */
export function guidage(cadre) {
  const M = melange.classes, [M0, M1] = [0, 1].map(k => M.filter(m => m.c === k).map(m => ({ ...m, p: 2 * m.p }))), n = 420, c0 = tirer(M0, 450, 5), c1 = tirer(M1, 500, 6), a = [0, 0], b = [0, 0];
  const faits = new Map(), calculer = w => echantillonner({ eps: (x, y, A, o) => { epsEtoile(M, x, y, A, a); epsEtoile(M1, x, y, A, b); o[0] = a[0] + w * (b[0] - a[0]); o[1] = a[1] + w * (b[1] - a[1]); return o; }, n, pas: 60, eta: 0, graine: 5 });
  const gen = w => { if (!faits.has(w)) faits.set(w, calculer(w)); return faits.get(w); }; // chaque w n'est calculé qu'une fois, et d'avance, au repos, quand la figure arrive à l'écran : le curseur répond tout de suite
  const avance = () => { for (let v = 0; v <= 10; v += .5) if (!faits.has(v)) return requestIdleCallback(d => { if (d.timeRemaining() > 15) gen(v); avance(); }); };
  if (window.requestIdleCallback) new IntersectionObserver((e, o) => { if (e.at(-1).isIntersecting) { o.disconnect(); avance(); } }).observe(cadre);
  const dens = (x, y) => M1.reduce((s, m) => s + (m.p / (m.s * m.s)) * Math.exp(-((x - m.x) ** 2 + (y - m.y) ** 2) / (2 * m.s * m.s)), 0), ref = tirer(M1, 4000, 9), seuil = Float64Array.from({ length: 4000 }, (_, i) => dens(ref[2 * i], ref[2 * i + 1])).sort()[40];
  const bilan = S => { let mx = 0, my = 0, v = 0, bon = 0, hors = 0; for (let i = 0; i < n; i++) { mx += S[2 * i] / n; my += S[2 * i + 1] / n; } for (let i = 0; i < n; i++) { const x = S[2 * i], y = S[2 * i + 1]; v += ((x - mx) ** 2 + (y - my) ** 2) / n; hors += dens(x, y) < seuil; bon += M.reduce((q, m) => ((x - m.x) ** 2 + (y - m.y) ** 2 < (x - q.x) ** 2 + (y - q.y) ** 2 ? m : q)).c; } return { bon: Math.round((100 * bon) / n), disp: Math.sqrt(v), hors: Math.round((100 * hors) / n) }; };
  let w = 4, S = gen(w); const S1 = gen(1), B1 = bilan(S1), vue = (W, H) => { const e = W / 4.6; return [v => W / 2 + v * e, v => H / 2 - v * e]; };
  curseur(reglages(cadre), "guidance scale w", { min: 0, max: 10, val: w, pas: .5 }, v => { w = v; S = gen(w); maj(); });
  const duo = h("div", "duo"), nuage = (x, P, X, Y, c, r, al) => { x.globalAlpha = al; x.fillStyle = coul(c); x.beginPath(); for (let i = 0; i < P.length; i += 2) { const u = X(P[i]), v = Y(P[i + 1]); x.moveTo(u + r, v); x.arc(u, v, r, 0, 7); } x.fill(); x.globalAlpha = 1; }, fond = (x, X, Y) => { nuage(x, c0, X, Y, "axis", 1.7, .75); nuage(x, c1, X, Y, "cond-b", 1.9, .95); }; cadre.append(duo);
  const colonne = t => { const d = h("div"); d.append(h("h4", "", t)); duo.append(d); return d; };
  toile(colonne("Sans CFG, w = 1"), 1.68, (x, W, H) => { const [X, Y] = vue(W, H); fond(x, X, Y); nuage(x, S1, X, Y, "s1", 2.3, .9); }, "", "Points générés à w = 1");
  const droite = colonne(""), titre = droite.firstChild, d2 = toile(droite, 1.68, (x, W, H) => { const [X, Y] = vue(W, H); fond(x, X, Y); x.strokeStyle = coul("s1"); x.lineWidth = 1; x.globalAlpha = .28; x.beginPath(); for (let i = 0; i < n; i++) { x.moveTo(X(S1[2 * i]), Y(S1[2 * i + 1])); x.lineTo(X(S[2 * i]), Y(S[2 * i + 1])); } x.stroke(); nuage(x, S, X, Y, "s1", 2.3, .9); }, "", "Les mêmes points, guidés");
  legende(cadre, [["cond-b", "vraies données qui suivent la condition", 1], ["axis", "autres données", 1], ["s1", "points générés, et leur déplacement depuis w = 1", 1]]);
  const p = lecture(cadre), dit = B => (B.hors >= 3 ? "Les points se concentrent <b>et sortent de la distribution des données</b>." : w > 1 ? "Les points s’éloignent de l’autre classe, et leur dispersion diminue." : "La condition n’est suivie qu’en partie.");
  function maj() { titre.textContent = "Même bruit, w = " + fr(w); d2(); const B = bilan(S); p.innerHTML = w === 0 ? `w = 0\u00a0: la condition est ignorée, <b>${B.bon} %</b> des points sont dans la classe demandée.` : w === 1 ? `w = 1\u00a0: le modèle conditionnel. <b>${B.bon} %</b> des points sont dans la classe demandée.` : `Classe demandée\u00a0: <b>${B1.bon} % → ${B.bon} %</b>. Dispersion\u00a0: <b>${fr(B1.disp)} → ${fr(B.disp)}</b>. Points hors de la zone des vraies données\u00a0: <b>${B1.hors} % → ${B.hors} %</b>. ${dit(B)}`; }
  maj();
}

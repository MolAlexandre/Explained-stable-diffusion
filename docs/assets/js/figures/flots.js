// Rectified flow, joint attention, attention factorisée : la grande figure de chaque idée de la page 7, et le schéma d'Euler.
import { courbes, curseur, fr, h, lecture, reglages } from "./graphe.js";
import { alea, normale, voile } from "./monde.js";
import { A, arc, el, entre, film, img, mel, mot, r2, tex, texte } from "./forward.js";

/* ---------- le rectified flow, en une dimension ----------
   Données : un mélange de deux gaussiennes. La loi de x_t et la vitesse marginale u_t(x) = E[ε − x_0 | x_t = x] sont donc exactes. */
const M = [[.55, -1.15, .24], [.45, 1.15, .24]], V = 2.7;
const gauss = (x, m, v) => Math.exp(-((x - m) ** 2) / (2 * v)) / Math.sqrt(2 * Math.PI * v);
const densite = (x, t) => M.reduce((s, [w, m, e]) => s + w * gauss(x, (1 - t) * m, ((1 - t) * e) ** 2 + t * t), 0);
const vitesseMarginale = (x, t) => { let q = 0, u = 0; for (const [w, m, e] of M) { const v = ((1 - t) * e) ** 2 + t * t, k = w * gauss(x, (1 - t) * m, v), d = x - (1 - t) * m; q += k; u += k * ((t * d) / v - m - ((1 - t) * e * e * d) / v); } return u / q; };
/** La trajectoire de l'ODE entre deux instants, par Runge-Kutta d'ordre 4. */
const trajectoire = (x, t0, t1, n = 240) => { const c = [[t0, x]], d = (t1 - t0) / n; for (let i = 0; i < n; i++) { const t = t0 + i * d, a = vitesseMarginale(x, t), b = vitesseMarginale(x + (d / 2) * a, t + d / 2), e = vitesseMarginale(x + (d / 2) * b, t + d / 2), f = vitesseMarginale(x + d * e, t + d); x += (d / 6) * (a + 2 * b + 2 * e + f); c.push([t + d, x]); } return c; };
const euler = (x, n) => { const c = [[1, x]]; for (let i = 0; i < n; i++) { const t = 1 - i / n; x -= vitesseMarginale(x, t) / n; c.push([1 - (i + 1) / n, x]); } return c; };
let nappe; /** La densité de x_t, de t = 0 à gauche à t = 1 à droite, en bleu ; chaque instant est ramené à son maximum. */
const fond = () => nappe ??= (() => { const L = 200, H = 135, c = document.createElement("canvas"); c.width = L; c.height = H; const k = c.getContext("2d"), d = k.createImageData(L, H); for (let i = 0; i < L; i++) { const col = Array.from({ length: H }, (_, j) => densite(V - (2 * V * j) / (H - 1), i / (L - 1))), mx = Math.max(...col); col.forEach((q, j) => { const o = 4 * (j * L + i); d.data[o] = 91; d.data[o + 1] = 143; d.data[o + 2] = 208; d.data[o + 3] = 135 * (q / mx) ** .8; }); } k.putImageData(d, 0, 0); return c.toDataURL(); })();
/** Un repère (t, x) : t de 0 à 1 vers la droite, x vers le haut, et la densité de x_t en fond. */
const repere = (hote, L, H, dit, bas = 26) => { const s = el(hote, "svg", { class: "f-dessin", viewBox: `0 0 ${L} ${H + bas}`, role: "img", "aria-label": dit }), g = 16; el(s, "image", { x: g, y: 0, width: L - 2 * g, height: H, href: fond(), preserveAspectRatio: "none" }); return { s, X: t => r2(g + t * (L - 2 * g)), Y: x => r2(H / 2 - (x / V) * (H / 2)) }; };
/** Le tracé d'une suite de points (t, x) jusqu'à la fraction u, et son dernier point. */
const jusque = (c, u) => { const k = u * (c.length - 1), i = Math.min(c.length - 2, Math.floor(k)), f = k - i, b = [mel(c[i][0], c[i + 1][0], f), mel(c[i][1], c[i + 1][1], f)]; return [[...c.slice(0, i + 1), b], b]; };
const trace = (P, X, Y) => "M" + P.map(([t, x]) => `${X(t)} ${Y(x)}`).join("L");

/** Trois dessins : un segment par couple ; en un point, la moyenne des vitesses ; l'ODE qui suit cette moyenne. Le point jaune du deuxième est sur la trajectoire suivie du troisième. */
export function vitesse(cadre) {
  const z = normale(alea(5)), u = alea(12), tirage = () => { const k = u() < M[0][0] ? 0 : 1; return M[k][1] + M[k][2] * z(); };
  const couples = Array.from({ length: 40 }, () => [tirage(), z()]).filter(([, e]) => Math.abs(e) < 2.3).slice(0, 15), suivi = couples.findIndex(([x, e]) => x < -.8 && e > .9), C = [couples[suivi], ...couples.filter((_, i) => i !== suivi)];
  const ts = .52, depart = .42, moi = trajectoire(depart, 1, 0), [t0, xs] = moi.find(([t]) => t <= ts + 1e-9), us = vitesseMarginale(xs, t0);
  // les couples qui passent par (t0, xs) : x_0 est tirée de sa loi sachant x_t = xs, puis ε s'en déduit
  const poids = M.map(([w, m, e]) => { const v = ((1 - t0) * e) ** 2 + t0 * t0; return [w * gauss(xs, (1 - t0) * m, v), m + ((1 - t0) * e * e * (xs - (1 - t0) * m)) / v, Math.sqrt((e * e * t0 * t0) / v)]; }), S = poids[0][0] + poids[1][0];
  const faisceau = Array.from({ length: 12 }, (_, i) => { const p = poids[(i + .5) / 12 < poids[0][0] / S ? 0 : 1], x0 = p[1] + p[2] * z(); return [x0, (xs - (1 - t0) * x0) / t0]; });
  const autres = [-2.1, -1.35, -.75, -.15, 1.05, 1.7, 2.3].map(x => trajectoire(x, 1, 0));
  const trois = h("div", "fl-trois"); cadre.append(trois); let mode, image = () => {}, ici = 0;
  const batir = () => {
    const e = trois.clientWidth < 600; if (mode === e) return; mode = e; trois.replaceChildren();
    const [L, H, F, N] = e ? [420, 172, 19, 16] : [312, 232, 19, 17];
    const P = [["1. Un couple, un segment", String.raw`x_t=(1-t)\,x_0+t\,\varepsilon`, "Des segments relient chacun une donnée à un bruit, et se croisent."], ["2. En un point, la moyenne", String.raw`u_t(x)=\mathbb E[\,\varepsilon-x_0\mid x_t=x\,]`, "Plusieurs segments passent par le même point\u00a0; la flèche bleue est la moyenne de leurs vitesses."], ["3. Suivre cette moyenne", String.raw`\dot x=u_t(x),\ \text{de }t=1\text{ à }0`, "Les trajectoires de l’ODE partent du bruit, s’incurvent, ne se croisent pas et arrivent sur les données."]].map(([nom, f, dit]) => {
      const d = h("div", "", `<p class="tr-nom"><b>${nom}</b>${tex(f)}</p>`); trois.append(d); const R = repere(d, L, H, dit, F + 11); texte(R.s, 18, H + F, "x_0", F); texte(R.s, L - 17, H + F, "ε", F); mot(R.s, L / 2, H + F - 2, "t, de 0 à 1", N); return R;
    }), [a, b, c] = P;
    const seg = (R, [x0, x1], plus) => { const p = el(R.s, "path", { fill: "none", stroke: "var(--s2)", ...plus }); return (u0, u1) => p.setAttribute("d", u1 - u0 < .005 ? "" : `M${R.X(u0)} ${R.Y(mel(x0, x1, u0))}L${R.X(u1)} ${R.Y(mel(x0, x1, u1))}`); };
    const pt = (R, t, x, couleur = "marque", r = 5.8) => el(R.s, "circle", { cx: R.X(t), cy: R.Y(x), r, fill: `var(--${couleur})`, stroke: couleur === "marque" ? "var(--cerne)" : "var(--surface)", "stroke-width": couleur === "marque" ? 1.6 : 1.3 });
    // 1
    const S1 = C.slice(1).map(q => seg(a, q, { "stroke-width": 1.4, opacity: .5 })), fort = seg(a, C[0], { "stroke-width": 2.8 }), b0 = pt(a, 0, C[0][0], "s2", 4.6), b1 = pt(a, 1, C[0][1], "s2", 4.6), bille = pt(a, 0, C[0][0]), nx = texte(a.s, 0, 0, "x_t", F);
    // 2 : la vitesse est une pente ; la flèche avance de 0,3 en t
    const S2 = faisceau.map(q => seg(b, q, { "stroke-width": 1.5, opacity: .6 })), long = .3, fleche = R => arc(R.s, [R.X(t0), R.Y(xs)], [R.X(t0 + long), R.Y(xs + long * us)], (R.Y(xs) + R.Y(xs + long * us)) / 2, "s1", { "stroke-width": 3.4 }), f2 = fleche(b), p2 = pt(b, t0, xs), nu = texte(b.s, b.X(t0 + long) + 6, b.Y(xs + long * us) + (us > 0 ? -34 : 44), "u_t(x)", F, "conv-t"), nx2 = texte(b.s, b.X(t0) - 3, b.Y(xs) + (us > 0 ? 24 : -13), "x", F);
    // 3
    const S3 = [...autres, moi].map((q, i, T) => { const k = i === T.length - 1, p = el(c.s, "path", { fill: "none", stroke: "var(--s3)", "stroke-width": k ? 3 : 1.9, "stroke-dasharray": "5 4" }), bout = pt(c, 1, q[0][1], "s3", k ? 5 : 4); return v => { const [Q, z] = jusque(q, v); p.setAttribute("d", v < .005 ? "" : trace(Q, c.X, c.Y)); bout.setAttribute("cx", c.X(z[0])); bout.setAttribute("cy", c.Y(z[1])); }; }), f3 = fleche(c), p3 = pt(c, t0, xs);
    const voir = (n, o) => n.setAttribute("opacity", r2(o)), blocs = [...trois.children];
    image = p => {
      ici = p; const m = entre(p, .02, .2), t = p >= 1 ? .5 : mel(0, 1, m) - .5 * entre(p, .2, .27); // le point parcourt son segment, puis revient au milieu
      fort(0, m); b1.setAttribute("opacity", m > .98 ? 1 : 0); bille.setAttribute("cx", a.X(t)); bille.setAttribute("cy", a.Y(mel(C[0][0], C[0][1], t))); nx.setAttribute("x", a.X(t) + 17); nx.setAttribute("y", a.Y(mel(C[0][0], C[0][1], t)) + 21); voir(nx, entre(p, .22, .27)); S1.forEach((f, i) => f(0, entre(p, .1 + i * .008, .2 + i * .008)));
      voir(blocs[1], entre(p, .28, .34)); S2.forEach((f, i) => { const u = entre(p, .36 + i * .009, .47 + i * .009); f(t0 * (1 - u), t0 + (1 - t0) * u); }); const g = entre(p, .56, .62); f2(g); voir(nu, g); voir(p2, entre(p, .32, .36)); voir(nx2, entre(p, .32, .36));
      voir(blocs[2], entre(p, .62, .67)); const w = (Math.max(0, Math.min(1, (p - .68) / .28))); S3.forEach(f => f(w)); const o = entre(w, 1 - t0, 1 - t0 + .08); f3(o); voir(p3, o);
    };
    image(ici);
  };
  batir(); new ResizeObserver(batir).observe(trois); film(cadre, 7000, p => image(p));
}

/** Le schéma d'Euler avec 1, 4 et 8 pas, contre les trajectoires exactes, depuis les mêmes bruits ; puis un pas après un reflow. En dimension 1, l'ODE conserve l'ordre des points : les nouveaux segments ne se croisent pas, et sont donc les trajectoires du second modèle. */
export function eulerPas(cadre) {
  const D = [-2.1, -1.35, -.6, .42, 1.05, 1.9], exact = D.map(x => trajectoire(x, 1, 0)), g = h("div", "fl-quatre"); cadre.append(g);
  for (const [n, reflow] of [[1], [4], [8], [1, true]]) {
    const d = h("div", "", `<p class="tr-nom"><b>${n} pas${reflow ? " après reflow" : ""}</b></p>`); g.append(d); const { s, X, Y } = repere(d, 236, 168, `${n} pas d’Euler${reflow ? " après un reflow" : ""}\u00a0: ${reflow ? "chaque segment relie un bruit à sa donnée, sans croiser les autres" : n === 1 ? "tous les points arrivent sur la moyenne des données" : "les lignes brisées s’écartent des trajectoires exactes, d’autant moins que les pas sont nombreux"}`, 27);
    const droit = exact.map(c => [c[0], c.at(-1)]); (reflow ? [] : exact).forEach(c => el(s, "path", { d: trace(c, X, Y), fill: "none", stroke: "var(--s3)", "stroke-width": 1.8, "stroke-dasharray": "5 4" }));
    D.forEach((x, k) => { const c = reflow ? droit[k] : euler(x, n); el(s, "path", { d: trace(c, X, Y), fill: "none", stroke: "var(--ink)", "stroke-width": 1.5 }); c.forEach(([t, y], i) => el(s, "circle", { cx: X(t), cy: Y(y), r: i === n ? 3.9 : 2.7, fill: i === n ? "var(--marque)" : "var(--ink)", stroke: i === n ? "var(--cerne)" : "none", "stroke-width": 1.3 })); });
    texte(s, 18, 188, "x_0", 19.5); texte(s, 219, 188, "ε", 19.5);
  }
}

/** Densité des timesteps tirés à l'entraînement : logit-normale (m = 0, s = 1), puis décalage k. */
export function pasSd3(cadre) {
  let k = 3; const r = reglages(cadre), X = Array.from({ length: 199 }, (_, i) => (i + 1) / 200); curseur(r, "décalage k", { min: 1, max: 6, val: k, pas: .5 }, v => { k = v; maj(); });
  const ln = u => { const l = Math.log(u / (1 - u)); return Math.exp(-(l * l) / 2) / (Math.sqrt(2 * Math.PI) * u * (1 - u)); }, sig = l => 1 / (1 + Math.exp(-l));
  const y = k => X.map(t => { const c = k - (k - 1) * t; return ln(t / c) * (k / c ** 2); }), base = y(1), z = h("div"); cadre.append(z);
  const S = () => [{ nom: "logit-normale décalée", court: "décalée", y: y(k), c: "var(--s1)" }, { nom: "logit-normale, k = 1", court: "k = 1", y: base, c: "var(--s2)" }, { nom: "uniforme", y: X.map(() => 1), c: "var(--norm)" }];
  const g = courbes(z, { titre: "Densité de t à l’entraînement", x: X, xl: "t (0\u00a0: image, 1\u00a0: bruit)", xnom: "t =", yl: "densité", h: 260, dom: [0, 4], series: S() }), p = lecture(cadre);
  function maj() { g.maj({ series: S() }); p.innerHTML = k > 1 ? `Avec k = ${fr(k)}, la médiane de t passe de 0,5 à <b>${fr(k / (1 + k))}</b>, et la moitié des tirages tombe entre ${fr(sig(Math.log(k) - .6745))} et ${fr(sig(Math.log(k) + .6745))}.` : `Sans décalage, la moitié des tirages tombe entre <b>${fr(sig(-.6745))}</b> et <b>${fr(sig(.6745))}</b>, contre 0,25 et 0,75 pour la loi uniforme.`; } maj();
}

/* ---------- la joint attention ---------- */
/** Un morceau carré de l'image, de côté c, centré en 0 : le patch q d'une grille n × n, bruité à l'instant t. */
const patch = (parent, nom, q, n, c, t = 0) => { const g = el(parent, "g"), v = el(g, "svg", { x: -c / 2, y: -c / 2, width: c, height: c, viewBox: `${q % n} ${Math.floor(q / n)} 1 1` }); el(v, "image", { width: n, height: n, href: img(nom) }); if (t) el(v, "image", { width: n, height: n, href: img("e64"), style: "image-rendering:pixelated", opacity: r2(voile(t)) }); el(g, "rect", { x: -c / 2, y: -c / 2, width: c, height: c, rx: 1.5, fill: "none", stroke: "var(--ink)", "stroke-width": 1 }); return g; };
const place = (g, x, y) => { g.setAttribute("transform", `translate(${r2(x)} ${r2(y)})`); return g; };
const lignes = (s, x, y, T, t, c, gras) => T.map((m, i) => { const e = mot(s, x, y + (i - (T.length - 1) / 2) * t * 1.22 + t * .35, m, t, c); if (i === 0 && gras) e.setAttribute("font-weight", 700); return e; });

/** La matrice d'attention sur les L + N tokens réunis. Une ligne est un token qui lit, une colonne un token lu. Les lignes de l'image existaient déjà dans le U-Net, celles du texte sont nouvelles. */
export function joint(cadre) {
  const dit = h("div", "ch-dit fl-dit", `<p><b>Joint attention</b> ${tex(String.raw`A=\mathrm{softmax}\big(QK^\top/\sqrt{d_k}\,\big)`)}</p><p class="fl-sans">une ligne\u00a0: un token qui lit\u00a0; une colonne\u00a0: un token lu</p>`), hote = h("div"); cadre.append(dit, hote);
  const mots = ["un", "pic", "et", "son", "lac"], L = mots.length, n = 3, N = n * n, t = 150, moi = L + 6; let mode, image = () => {}, ici = 0;
  const batir = () => {
    const e = hote.clientWidth < 600; if (mode === e) return; mode = e; hote.replaceChildren();
    const [W, H, c, x0, y0, F] = e ? [420, 500, 24, 74, 158, 16] : [1000, 408, 25, 322, 50, 17], B = L * c, I = N * c, T = B + I, yT = y0 + B / 2, yI = y0 + B + I / 2;
    const s = el(hote, "svg", { class: "f-dessin", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Les tokens du texte et ceux de l’image forment une seule séquence. Dans la matrice d’attention, l’image lit l’image et le texte, comme dans le U-Net, et le texte lit aussi le texte et l’image." });
    const jeton = (parent, k, taille) => { if (k >= L) return patch(parent, "x", k - L, n, taille, t); const g = el(parent, "g"); el(g, "rect", { x: -taille / 2, y: -taille / 2, width: taille, height: taille, rx: 2.5, fill: "var(--cond-f)", stroke: "var(--cond-b)", "stroke-width": 1.2 }); return g; };
    // les deux entrées
    const ent = [el(s, "g"), el(s, "g")], fin = e ? [] : [el(s, "g"), el(s, "g")], phrase = (g, x, y, lar, haut, gap) => { let q = x; mots.forEach((m, i) => { const w = lar[i]; el(g, "rect", { x: q, y: y - haut / 2, width: w, height: haut, rx: 3, fill: "var(--cond-f)", stroke: "var(--cond-b)", "stroke-width": 1.3 }); mot(g, q + w / 2, y + F * .33, m, F, "cond-t"); q += w + gap; }); };
    const grille = (g, x, y, p) => { for (let k = 0; k < N; k++) place(patch(g, "x", k, n, p, t), x + ((k % n) + .5) * (p + 3), y + (Math.floor(k / n) + .5) * (p + 3)); };
    const lar = [30, 34, 27, 35, 34];
    if (e) { phrase(ent[0], 14, 62, lar, 27, 3); lignes(ent[0], 100, 30, ["texte"], F, "ink", 1); grille(ent[1], 268, 26, 30); lignes(ent[1], 317, 14, ["image bruitée"], F, "ink", 1); }
    else {
      phrase(ent[0], 8, yT, lar, 27, 3); lignes(ent[0], 94, yT - 30, ["texte"], F, "ink", 1); grille(ent[1], 40, yI - 58, 35); lignes(ent[1], 97, yI - 73, ["image bruitée"], F, "ink", 1);
      phrase(fin[0], 806, yT, lar, 27, 3); lignes(fin[0], 892, yT - 30, ["texte mis à jour"], F, "ink", 1); grille(fin[1], 835, yI - 58, 35); lignes(fin[1], 892, yI - 73, ["image mise à jour"], F, "ink", 1);
    }
    // des poids propres à chaque flux, avant et après
    const boite = (x, y, T) => { const g = el(s, "g"); el(g, "rect", { x: x - 38, y: y - 27, width: 76, height: 54, rx: 4, fill: "var(--lin-f)", stroke: "var(--lin-b)", "stroke-width": 1.5 }); lignes(g, x, y, T, 16.5, "lin-t", 1); return g; }, fl = (a, b, y, o = {}) => arc(s, [a, y], [b, y], y, "ink", { "stroke-width": 1.8, ...o });
    const W1 = e ? [] : [boite(236, yT, ["Q, K, V", "du texte"]), boite(236, yI, ["Q, K, V", "de l’image"])], W2 = e ? [] : [boite(730, yT, ["MLP", "du texte"]), boite(730, yI, ["MLP", "de l’image"])];
    const F1 = e ? [] : [fl(180, 195, yT), fl(158, 195, yI)], F2 = e ? [] : [fl(277, 292, yT), fl(277, 292, yI)], F3 = e ? [] : [fl(x0 + T + 5, 689, yT), fl(x0 + T + 5, 689, yI)], F4 = e ? [] : [fl(771, 801, yT), fl(771, 830, yI)];
    // la matrice : quatre blocs, puis les traits entre les tokens
    const bl = [["neuf", x0, y0, B, B, ["le texte", "lit le texte", "nouveau"]], ["neuf", x0 + B, y0, I, B, ["le texte lit l’image", "nouveau"]], ["", x0, y0 + B, B, I, ["l’image", "lit le texte", "cross-attention", "du U-Net"]], ["", x0 + B, y0 + B, I, I, ["l’image lit l’image", "self-attention du U-Net"]]];
    const G = bl.map(([neuf, x, y, w, k]) => el(s, "rect", { x, y, width: w, height: k, style: `fill:${neuf ? "color-mix(in srgb,var(--attn-b) 62%,var(--attn-f))" : "var(--attn-f)"}` }));
    let d = ""; for (let k = 1; k < L + N; k++) d += `M${x0 + k * c} ${y0}V${y0 + T}M${x0} ${y0 + k * c}H${x0 + T}`; el(s, "path", { d, stroke: "var(--surface)", "stroke-width": 1, opacity: .55 }); el(s, "path", { d: `M${x0} ${y0}h${T}v${T}h${-T}ZM${x0 + B} ${y0}v${T}M${x0} ${y0 + B}h${T}`, fill: "none", stroke: "var(--attn-b)", "stroke-width": 1.8 });
    const tetes = [...Array(L + N).keys()].map(k => [place(jeton(s, k, c - 4), x0 - c / 2 - 3, y0 + (k + .5) * c), place(jeton(s, k, c - 4), x0 + (k + .5) * c, y0 - c / 2 - 3)]);
    const noms = bl.map(([, x, y, w, k, T], i) => { const g = el(s, "g"); lignes(g, x + w / 2, i > 1 ? y + 2.75 * c : y + k / 2, T, e ? 16 : 17, "attn-t", 0).forEach((m, j) => { if (j < (i === 0 || i === 2 ? 2 : 1)) m.setAttribute("font-weight", 700); }); return g; });
    const rang = el(s, "rect", { x: x0 - c - 3, y: y0 + moi * c, width: T + c + 3, height: c, rx: 2, fill: "none", stroke: "var(--cerne)", "stroke-width": 4.6 }), rang2 = el(s, "rect", { x: x0 - c - 3, y: y0 + moi * c, width: T + c + 3, height: c, rx: 2, fill: "none", stroke: "var(--marque)", "stroke-width": 2.4 });
    const voir = (g, o) => g.setAttribute("opacity", r2(o));
    image = p => {
      ici = p; ent.forEach((g, i) => voir(g, entre(p, .01 + i * .04, .08 + i * .04))); W1.forEach(g => voir(g, entre(p, .13, .18))); F1.forEach(f => f(entre(p, .12, .17))); F2.forEach(f => f(entre(p, .18, .23)));
      tetes.forEach(([a, b], k) => { const o = entre(p, .2 + k * .006, .25 + k * .006); voir(a, o); voir(b, o); });
      const D = [.6, .68, .46, .36]; G.forEach((g, i) => voir(g, entre(p, D[i], D[i] + .07))); noms.forEach((g, i) => voir(g, entre(p, D[i] + .03, D[i] + .08)));
      for (const g of [rang, rang2]) voir(g, entre(p, .79, .84)); W2.forEach(g => voir(g, entre(p, .86, .9))); F3.forEach(f => f(entre(p, .84, .89))); F4.forEach(f => f(entre(p, .89, .92))); fin.forEach(g => voir(g, entre(p, .91, .97)));
    };
    image(ici);
  };
  batir(); new ResizeObserver(batir).observe(hote); film(cadre, 7000, p => image(p));
}

/* ---------- l'attention factorisée ---------- */
/** Quatre images d'un lever de soleil. Le token jaune lit d'abord son image, puis la même position dans les autres. Le token noir ne lui parvient qu'à travers un troisième. */
export function espaceTemps(cadre) {
  const dit = h("div", "ch-dit fl-dit", `<p><b>Attention spatiale</b>, entre les ${tex("P")} tokens d’une image</p><p class="fl-temps"><b>Attention temporelle</b>, entre les ${tex("F")} tokens d’une position</p>`), hote = h("div"); cadre.append(dit, hote);
  const R = ["h0", "h1", "h2", "x"], n = 4, f0 = 1, q0 = 5, f1 = 3, q1 = 11; let mode, image = () => {}, ici = 0;
  const batir = () => {
    const e = hote.clientWidth < 600; if (mode === e) return; mode = e; hote.replaceChildren();
    const [W, H, S, X, Y, F, haut] = e ? [420, 466, 168, [24, 228, 24, 228], [44, 44, 270, 270], 16, 25] : [1000, 316, 212, [16, 268, 520, 772], [50, 50, 50, 50], 17, 26], c = S / n;
    const s = el(hote, "svg", { class: "f-dessin", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Quatre images d’une vidéo, découpées en patchs. Le token suivi lit tous les tokens de sa propre image, puis ceux de même position dans les autres images." });
    const coin = (f, q) => [X[f] + (q % n) * c, Y[f] + Math.floor(q / n) * c], mil = (f, q) => coin(f, q).map(v => v + c / 2), voir = (g, o) => g.setAttribute("opacity", r2(o));
    const I = R.map((nom, f) => { const g = el(s, "g"); el(g, "image", { x: X[f], y: Y[f], width: S, height: S, href: img(nom) }); let d = ""; for (let k = 1; k < n; k++) d += `M${X[f] + k * c} ${Y[f]}v${S}M${X[f]} ${Y[f] + k * c}h${S}`; el(g, "path", { d, stroke: "var(--surface)", "stroke-width": 2.4 }); el(g, "rect", { x: X[f], y: Y[f], width: S, height: S, rx: 2, fill: "none", stroke: "var(--ink)", "stroke-width": 1.4 }); mot(g, X[f] + S * (e ? .68 : .5), Y[f] + S + F + 5, `image ${f + 1}`, F, "ink"); return g; });
    const teinte = (f, q, k) => { const [x, y] = coin(f, q); return el(s, "rect", { x: x + 1.2, y: y + 1.2, width: c - 2.4, height: c - 2.4, fill: `var(--${k})`, "fill-opacity": k === "attn" ? .42 : .56, stroke: `var(--${k})`, "stroke-width": 1.6 }); };
    const E = [...Array(n * n).keys()].filter(q => q !== q0).map(q => [q, teinte(f0, q, "attn")]), Z = [0, 2, 3].map(f => teinte(f, q0, "cond"));
    // les liens dans le temps passent au-dessus des images ; sur téléphone, d'une rangée à l'autre
    const [mx, my] = mil(f0, q0), lien = (f, plus = {}) => { const [x, y] = mil(f, q0), v = Math.abs(y - my) < 1; return arc(s, [mx, my - c / 2 - 2], v ? [x, y - c / 2 - 2] : [x + (x < mx ? c / 2 + 3 : 0), y - (x < mx ? 0 : c / 2 + 3)], v ? Math.min(my, y) - c / 2 - (e ? 40 : 34 + 46 * (Math.abs(f - f0) - 1)) : (my + y) / 2, "cond", { "stroke-width": 2.6, ...plus }); };
    const A3 = [0, 2, 3].map(f => lien(f)), cadreT = (f, q, k, l) => { const [x, y] = coin(f, q); return el(s, "rect", { x, y, width: c, height: c, rx: 2, fill: "none", stroke: `var(--${k})`, "stroke-width": l }); };
    const g1 = [cadreT(f0, q0, "cerne", 6.4), cadreT(f0, q0, "marque", 3.4)];
    // un token d'une autre position et d'un autre instant : le token violet l'a lu dans le bloc spatial, et le jaune lit ensuite le violet
    const g2 = cadreT(f1, q1, "ink", 3.4), [ax, ay] = mil(f1, q1), [bx, by] = mil(f1, q0), saut = arc(s, [bx + c / 2 + 3, by], [ax - c * .1, ay - c / 2 - 3], by - c * .1, "ink", { "stroke-width": 2.6 });
    const N = e ? [] : [mot(s, X[f0] + S / 2, H - 6, "1. lire son image", F, "attn-t"), mot(s, (X[2] + X[3] + S) / 2, H - 6, "2. lire la même position aux autres instants", F, "cond-t")]; N.forEach(m => m.setAttribute("font-weight", 700));
    image = p => {
      ici = p; I.forEach((g, f) => voir(g, entre(p, .01 + f * .035, .07 + f * .035))); g1.forEach(g => voir(g, entre(p, .17, .21)));
      E.forEach(([q, g]) => { const r = Math.hypot((q % n) - (q0 % n), Math.floor(q / n) - Math.floor(q0 / n)); voir(g, entre(p, .22 + .05 * r, .28 + .05 * r)); });
      A3.forEach((f, i) => f(entre(p, .5 + i * .035, .6 + i * .035))); Z.forEach((g, i) => voir(g, entre(p, .58 + i * .035, .63 + i * .035))); voir(g2, entre(p, .8, .84)); saut(entre(p, .85, .93)); N.forEach((m, i) => voir(m, i ? entre(p, .62, .68) : entre(p, .3, .36)));
    };
    image(ici);
  };
  batir(); new ResizeObserver(batir).observe(hote); film(cadre, 6500, p => image(p));
}

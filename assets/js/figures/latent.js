// Le latent, LPIPS et PatchGAN : les trois grandes figures de la page. Tout est calculé sur les images du site ; aucune n'est la sortie d'un modèle.
import { h } from "./graphe.js";
import { arc, el, entre, film, img, mot, r2, tex, texte } from "./forward.js";
import { alea, normale, voile } from "./monde.js";

const charger = nom => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = img(nom); });
/** Les pixels d'une image, moyennés sur n×n cases, entre 0 et 1. */
const cases = async (nom, n) => {
  const i = await charger(nom), N = i.naturalWidth, c = document.createElement("canvas"); c.width = c.height = N; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(i, 0, 0);
  const d = x.getImageData(0, 0, N, N).data, P = new Float32Array(3 * n * n), nb = new Float32Array(n * n);
  for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) { const k = Math.floor((v * n) / N) * n + Math.floor((u * n) / N); nb[k]++; for (let q = 0; q < 3; q++) P[3 * k + q] += d[4 * (v * N + u) + q] / 255; }
  return P.map((v, k) => v / nb[Math.floor(k / 3)]);
};
/** Une image n×n décrite par pixel(k) → [r, v, b, a], de 0 à 255. */
const peindre = (n, pixel) => { const c = document.createElement("canvas"); c.width = c.height = n; const x = c.getContext("2d"), d = x.createImageData(n, n); for (let k = 0; k < n * n; k++) d.data.set(pixel(k), 4 * k); x.putImageData(d, 0, 0); return c.toDataURL(); };
const cadreVide = (s, x, y, R) => el(s, "rect", { x: x - R, y: y - R, width: 2 * R, height: 2 * R, rx: 2, fill: "none", stroke: "var(--axis)", "stroke-width": 1.4, "stroke-dasharray": "4 5" });
const vignetteImage = (parent, x, y, R, href, plus = {}) => { const g = el(parent, "g"), a = { x: x - R, y: y - R, width: 2 * R, height: 2 * R }; const i = el(g, "image", { ...a, preserveAspectRatio: "none", ...(href ? { href } : {}), ...plus }); el(g, "rect", { ...a, rx: 1.5, fill: "none", stroke: "var(--ink)", "stroke-width": 1.4 }); return Object.assign(g, { image: i }); };
const voir = (e, o) => e.setAttribute("opacity", r2(o));
const gras = (s, x, y, t, taille, c = "ink", ancre = "middle") => { const m = mot(s, x, y, t, taille, c); m.setAttribute("font-weight", 700); m.setAttribute("text-anchor", ancre); return m; };
/** Un réseau en trapèze, sa hauteur suit la résolution. Rend la fonction qui règle son éclairage. */
const trapeze = (s, x, l, y, a, b, nom, taille) => { const t = el(s, "path", { d: `M${x} ${y - a}L${x + l} ${y - b}V${y + b}L${x} ${y + a}Z`, fill: "var(--conv-f)", stroke: "var(--conv-b)", "stroke-width": 1.6, "stroke-linejoin": "round" }), m = el(s, "text", { x: x + l / 2, y: y + taille * .34, "text-anchor": "middle", "font-size": taille, "font-family": "KaTeX_Caligraphic,cursive", fill: "var(--conv-t)" }); m.textContent = nom; return v => { t.style.fill = v > .01 ? `color-mix(in srgb,var(--conv-b) ${Math.round(48 * v)}%,var(--conv-f))` : ""; }; };
const eclair = (p, a, b) => entre(p, a, a + (b - a) * .3) * (1 - entre(p, a + (b - a) * .7, b));

/** Compresser, diffuser dans le latent, décoder. Une seule rangée : l'image, son latent, le bruit, un nouveau latent, une nouvelle image. */
export function latent(cadre) {
  cadre.append(h("div", "ch-dit", `<p><b>Forward process</b>, dans le latent ${tex(String.raw`z_t=\sqrt{\bar\alpha_t}\,z_0+\sqrt{1-\bar\alpha_t}\,\varepsilon`)}</p><p class="ch-retour"><b>Reverse process</b>, appris ${tex(String.raw`\varepsilon_\theta(z_t,t)`)}</p>`));
  const hote = h("div"), n = 12, M = [[1.5, -.5, .5], [-.7, 1.3, .5], [.4, .9, -1.3]]; cadre.append(hote); let mode, image = () => {}, ici = 0, Z = [null, null];
  // Un latent schématisé : l'image réduite à 12×12 cases, ses couleurs mélangées (le même calcul que v-z.webp dans tools/vignettes.py).
  const schema = async nom => { const P = await cases(nom, n), m = [0, 1, 2].map(q => { let s = 0; for (let k = 0; k < n * n; k++) s += P[3 * k + q]; return s / (n * n); }); return peindre(n, k => { const q = m.map((v, i) => P[3 * k + i] - v); return [...M.map(l => 255 * Math.max(0, Math.min(1, .52 + 1.15 * (l[0] * q[0] + l[1] * q[1] + l[2] * q[2])))), 255]; }); };
  const batir = () => {
    const e = hote.clientWidth < 600; if (mode === e) return; mode = e; hote.replaceChildren();
    const [L, H, F, N, R, r, d] = e ? [420, 398, 19, 16, 46, 23, 3.4] : [1000, 308, 22, 17, 72, 32, 5]; // R et r : demi-côtés de l'image et du latent ; d : décalage des quatre canaux
    const y = e ? 96 : 158, y2 = e ? 296 : y, G = e ? { x: 52, E: [108, 34], z: 178, T: 352, w: 178, D: [142, -34], v: 52 } : { x: 88, E: [178, 62], z: 296, T: 490, w: 684, D: [760, 62], v: 912 }, yT = e ? (y + y2) / 2 : y;
    const s = el(hote, "svg", { class: "f-dessin", viewBox: `0 0 ${L} ${H}`, role: "img", "aria-label": "Une image 3×512×512 est encodée en un latent 4×64×64. Le latent est bruité jusqu’à z_T, puis débruité. Le décodeur transforme le nouveau latent en une image 3×512×512." });
    if (!e) { el(s, "rect", { x: 246, y: 52, width: 502, height: 226, rx: 6, fill: "var(--paper)", stroke: "var(--line)" }); [["1. Compresser", G.x + 60], ["2. Diffuser dans le latent", 497], ["3. Décoder", G.v - 60]].forEach(([t, x]) => gras(s, x, 32, t, N + 1)); }
    else [["Entraînement", y - R - 20], ["Génération", y2 - R - 20]].forEach(([t, v]) => gras(s, 6, v, t, N + 1, "ink", "start"));
    const enc = trapeze(s, G.E[0], G.E[1], y, R, r + 2, "E", e ? 24 : 34), dec = trapeze(s, G.D[0], G.D[1], y2, r + 2, R, "D", e ? 24 : 34);
    const pile = (x, y, i, miroir) => {
      cadreVide(s, x, y, r); const g = el(s, "g"); for (const k of [3, 2, 1]) el(g, "rect", { x: x - r + k * d, y: y - r - k * d, width: 2 * r, height: 2 * r, rx: 1.5, fill: "var(--surface)", stroke: "var(--ink)", "stroke-width": 1.2 });
      const net = vignetteImage(g, x, y, r, Z[i], { style: "image-rendering:pixelated", "data-z": i }), b = el(net, "image", { x: x - r, y: y - r, width: 2 * r, height: 2 * r, href: img("ez"), style: "image-rendering:pixelated", ...(miroir ? { transform: `translate(${2 * x} 0) scale(-1 1)` } : {}) }); net.append(net.querySelector("rect"));
      return (t, o) => { voir(g, o); voir(b, t < 1 ? 0 : voile(t)); };
    };
    vignetteImage(s, G.x, y, R, img("x")); cadreVide(s, G.v, y2, R); const sortie = vignetteImage(s, G.v, y2, R, img("x2")), z0 = pile(G.z, y, 0), zT = pile(G.T, yT, 0), w0 = pile(G.w, y2, 1), c = 3 * d;
    const trait = (a, b, y) => { const v = b > a ? 1 : -1; el(s, "path", { d: `M${a} ${y}H${b - 7 * v}`, stroke: "var(--ink)", "stroke-width": 1.9, fill: "none" }); el(s, "path", { d: `M${b} ${y}l${-10 * v} -5v10Z`, fill: "var(--ink)" }); };
    if (e) { trait(G.x + R + 1, G.E[0] - 2, y); trait(G.E[0] + G.E[1] + 1, G.z - r - 3, y); trait(G.w - r - 1, G.D[0] + 2, y2); trait(G.D[0] + G.D[1] - 1, G.v + R + 3, y2); } else { trait(G.x + R + 1, G.E[0] - 2, y); trait(G.E[0] + G.E[1] + 1, G.z - r - 3, y); trait(G.w + r + c + 1, G.D[0] - 2, y); trait(G.D[0] + G.D[1] + 1, G.v - R - 3, y); }
    const aller = e ? arc(s, [G.z + r + c + 6, y - 6], [G.T, yT - r - c - 7], y - 18, "s2") : arc(s, [G.z + 26, y - r - c - 7], [G.T - 26, y - r - c - 7], y - r - 62, "s2"), retour = e ? arc(s, [G.T, yT + r + 8], [G.w + r + c + 7, y2 + 4], y2 + 22, "s3", { "stroke-dasharray": "5 4" }) : arc(s, [G.T + 26, y - r - c - 7], [G.w - 26, y - r - c - 7], y - r - 62, "s3", { "stroke-dasharray": "5 4" });
    const sous = (x, y, nom, dim, val, ancre = "middle") => { const g = el(s, "g"); texte(g, x, y + F, nom, F, "ink", { "text-anchor": ancre }); const a = mot(g, x, y + F + N + 5, dim, N, "ink"), b = val ? mot(g, x, y + F + 2 * N + 8, val, N) : null; for (const m of [a, b]) m?.setAttribute("text-anchor", ancre); return g; };
    sous(G.x, y + R + 5, "x", "3×512×512", "786\u00a0432 valeurs"); const t0 = sous(e ? G.z + 8 : G.z, y + r + (e ? 6 : 12), "z_0", "4×64×64", "16\u00a0384 valeurs"), tT = e ? texte(s, G.T - r - 12, yT + 6, "z_T", F, "ink", { "text-anchor": "end" }) : sous(G.T, y + r + 12, "z_T", "bruit gaussien"), tw = e ? texte(s, G.w + 4, y2 + r + F + 5, "z_0", F) : sous(G.w, y + r + 12, "z_0", "nouveau latent"), tv = sous(G.v, y2 + R + 5, "D(z_0)", e ? "nouvelle image" : "3×512×512", e ? "" : "nouvelle image"); tv.querySelector("tspan").setAttribute("style", "font-family:KaTeX_Caligraphic,cursive;font-style:normal");
    if (!e) { mot(s, G.E[0] + G.E[1] / 2, y + R + 22, "côté ÷ 8", N); mot(s, G.D[0] + G.D[1] / 2, y + R + 22, "côté × 8", N); }
    image = p => {
      ici = p; enc(eclair(p, .03, .17)); dec(eclair(p, .78, .92)); const a = entre(p, .11, .19), b = entre(p, .3, .42), c = entre(p, .64, .74), v = entre(p, .87, .96);
      z0(0, a); voir(t0, a); aller(entre(p, .21, .37)); zT(1000 * entre(p, .28, .44), b); voir(tT, b); retour(entre(p, .5, .68)); w0(500 * (1 - entre(p, .64, .78)), c); voir(tw, c); voir(sortie, v); voir(tv, v);
    };
    image(ici);
  };
  batir(); new ResizeObserver(batir).observe(hote); film(cadre, 6800, p => image(p));
  [["x", 0], ["x2", 1]].forEach(([nom, i]) => schema(nom).then(u => { Z[i] = u; hote.querySelectorAll(`[data-z="${i}"]`).forEach(m => m.setAttribute("href", u)); }));
}

/* Deux distances. N : côté de l'image ; la version lissée est une convolution gaussienne, la version décalée une translation.
   Les features sont celles d'un banc de 12 filtres de Gabor (trois échelles, quatre orientations), à la place de VGG16 : module de la réponse, moyenné localement, puis la formule de LPIPS à une couche, avec des poids égaux à 1. */
const N = 160, noyau = (s, r) => { const g = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * s * s))), t = g.reduce((a, b) => a + b); return g.map(v => v / t); };
/** Convolution séparable à bords répétés : gx en ligne, puis gy en colonne, avec une partie réelle et une partie imaginaire. */
const separable = (I, gx, gy) => {
  const r = (gx[0].length - 1) / 2, n = N * N, A = new Float32Array(n), B = new Float32Array(n), C = new Float32Array(n), D = new Float32Array(n), dans = v => (v < 0 ? 0 : v >= N ? N - 1 : v);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let a = 0, b = 0; for (let k = -r; k <= r; k++) { const v = I[y * N + dans(x - k)]; a += v * gx[0][k + r]; b += v * gx[1][k + r]; } A[y * N + x] = a; B[y * N + x] = b; }
  for (let y = 0; y < N; y++) for (let k = -r; k <= r; k++) { const l = dans(y - k) * N, c = gy[0][k + r], e = gy[1][k + r]; for (let x = 0; x < N; x++) { C[y * N + x] += A[l + x] * c - B[l + x] * e; D[y * N + x] += A[l + x] * e + B[l + x] * c; } }
  return [C, D];
};
const lisser = (I, s) => { const g = noyau(s, Math.ceil(4 * s)), z = g.map(() => 0); return separable(I, [g, z], [g, z])[0]; };
const souffle = () => new Promise(ok => setTimeout(ok, 0)); // rend la main entre deux filtres : la page reste fluide
async function features(P) {
  const G = Float32Array.from({ length: N * N }, (_, k) => (P[3 * k] + P[3 * k + 1] + P[3 * k + 2]) / 3), V = [];
  for (const [f, s] of [[.3, 1.4], [.18, 2.4], [.1, 4]]) {
    const r = Math.ceil(2.5 * s), g = noyau(s, r), z = g.map(() => 0), bas = separable(G, [g, z], [g, z])[0];
    for (let o = 0; o < 4; o++) {
      const [cx, cy] = [Math.cos, Math.sin].map(t => { const w = 2 * Math.PI * f * t((Math.PI * o) / 4); return [g.map((v, i) => v * Math.cos(w * (i - r))), g.map((v, i) => v * Math.sin(w * (i - r)))]; }), t = [cx, cy].map(c => c.map(l => l.reduce((a, b) => a + b))), re = t[0][0] * t[1][0] - t[0][1] * t[1][1], im = t[0][0] * t[1][1] + t[0][1] * t[1][0];
      const [a, b] = separable(G, cx, cy); V.push(lisser(a.map((v, k) => Math.hypot(v - re * bas[k], b[k] - im * bas[k])), 4)); await souffle(); // la réponse moyenne est retirée : un aplat ne répond pas
    }
  }
  for (let k = 0; k < N * N; k++) { const l = Math.sqrt(V.reduce((s, v) => s + v[k] ** 2, 0)) + 1e-10; V.forEach(v => { v[k] /= l; }); }
  return V;
}
let calcul; const mesures = () => (calcul ??= (async () => {
  const X = await cases("x", N), canal = c => Float32Array.from({ length: N * N }, (_, k) => X[3 * k + c]), L = [0, 1, 2].map(c => lisser(canal(c), 2)), A = [Float32Array.from(X, (_, k) => L[k % 3][Math.floor(k / 3)]), Float32Array.from(X, (_, k) => { const i = Math.floor(k / 3), x = i % N; return X[3 * (i - Math.min(3, x)) + (k % 3)]; })];
  const F = await features(X), cartes = [], voirImage = P => peindre(N, k => [255 * P[3 * k], 255 * P[3 * k + 1], 255 * P[3 * k + 2], 255]);
  for (const P of A) { const Q = await features(P); cartes.push([Float32Array.from({ length: N * N }, (_, k) => ((X[3 * k] - P[3 * k]) ** 2 + (X[3 * k + 1] - P[3 * k + 1]) ** 2 + (X[3 * k + 2] - P[3 * k + 2]) ** 2) / 3), Float32Array.from({ length: N * N }, (_, k) => F.reduce((s, f, c) => s + (f[k] - Q[c][k]) ** 2, 0))]); }
  const d = cartes.map(l => l.map(c => c.reduce((a, b) => a + b) / c.length)), haut = [0, 1].map(j => { const t = Float32Array.from([...cartes[0][j], ...cartes[1][j]]).sort(); return t[Math.floor(.985 * t.length)]; });
  return { d, images: [X, ...A].map(voirImage), cartes: cartes.map(l => l.map((c, j) => peindre(N, k => [91, 143, 208, 255 * Math.min(1, c[k] / haut[j]) ** .7]))) };
})());
const deuxChiffres = v => v.toLocaleString("fr-FR", { maximumSignificantDigits: 2 });
/** La même image, lissée ou décalée. Pixel à pixel, la version lissée est la plus proche ; dans l'espace des features, c'est l'autre. */
export function distances(cadre) {
  const hote = h("div"); cadre.append(hote); let mode, image = () => {}, ici = 0, R = null;
  const batir = () => {
    const e = hote.clientWidth < 600; if (mode === e) return; mode = e; hote.replaceChildren();
    const [L, H, r, F, T] = e ? [420, 478, 50, 16, 16] : [1000, 390, 70, 17, 17], C = e ? [54, 198, 344] : [340, 588, 846], Y = e ? [232, 402] : [130, 312], X = e ? [54, 58, 46] : [84, 221, 70];
    const s = el(hote, "svg", { class: "f-dessin", viewBox: `0 0 ${L} ${H}`, role: "img", "aria-label": "Une image est comparée à sa version lissée et à sa version décalée. L’écart entre pixels est plus faible pour la version lissée, l’écart entre features pour la version décalée." });
    const href = (i, k) => R?.[i]?.[k]; const org = vignetteImage(s, X[0], X[1], X[2], R?.images[0], { "data-i": "0" }); texte(org, e ? X[0] + X[2] + 16 : X[0], e ? X[1] + 6 : X[1] + X[2] + 26, "x", F + 5); mot(org, e ? X[0] + X[2] + 26 : X[0], e ? X[1] + 5 : X[1] + X[2] + 48, "l’original", T).setAttribute("text-anchor", e ? "start" : "middle");
    const tete = (x, y, t, f, plus) => { const g = el(s, "g"); gras(g, x, y, t, F); const m = el(g, "text", { x, y: y + 24, "text-anchor": "middle", "font-size": F + 1, "font-family": "KaTeX_Main,serif", fill: "var(--ink)" }); m.innerHTML = f; return g; };
    const it = c => `<tspan font-family="KaTeX_Math,serif" font-style="italic">${c}</tspan>`, y0 = e ? 134 : 24, xh = `<tspan font-family="KaTeX_Main,serif">${it("x")}<tspan dx="-.52em" dy="-.06em">ˆ</tspan><tspan dy=".06em"></tspan></tspan>`;
    const t1 = tete(C[1] + (e ? 0 : 34), y0, "Écart entre pixels", `(${it("x")} − ${xh})²`), t2 = tete(C[2] + (e ? 0 : 34), y0, "Écart entre features", `‖${it("φ")}(${it("x")}) − ${it("φ")}(${xh})‖²`);
    const lignes = [["lissée", "détails perdus"], ["décalée", "de 3 pixels"]].map(([nom, note], i) => {
      const a = vignetteImage(s, C[0], Y[i], r, R?.images[i + 1], { "data-i": i + 1 }), etiq = el(a, "g"); const m = gras(etiq, C[0], Y[i] + r + T + 4, nom, T + .5); if (!e) { m.setAttribute("x", C[0] - r - 12); m.setAttribute("y", Y[i]); m.setAttribute("text-anchor", "end"); mot(etiq, C[0] - r - 12, Y[i] + T + 4, note, T).setAttribute("text-anchor", "end"); }
      const cartes = [1, 2].map(j => {
        const g = el(s, "g"), x = C[j], pres = (j === 1) === (i === 0), v = el(g, "rect", { x: x - r, y: Y[i] - r, width: 2 * r, height: 2 * r, fill: "var(--surface)" }), c = vignetteImage(g, x, Y[i], r, R?.cartes[i][j - 1], { "data-c": `${i}${j - 1}` }), n = el(s, "g"), nx = e ? x : x + r + 46, ny = e ? Y[i] + r + T + 5 : Y[i] + 4, w = e ? 58 : 66;
        if (pres) el(n, "rect", { x: nx - w / 2, y: ny - F - 1, width: w, height: F + 9, rx: 3, fill: "var(--marque)" }); const m = gras(n, nx, ny, R ? deuxChiffres(R.d[i][j - 1]) : "", F + 1); m.setAttribute("data-d", `${i}${j - 1}`); if (pres) m.setAttribute("fill", "#17211c"); else m.setAttribute("font-weight", 400);
        return [g, n];
      });
      return [a, cartes];
    });
    image = p => {
      ici = p; lignes.forEach(([a], i) => voir(a, entre(p, .06 + .08 * i, .14 + .08 * i))); voir(t1, entre(p, .26, .33)); voir(t2, entre(p, .6, .67));
      lignes.forEach(([, c], i) => c.forEach(([g, n], j) => { const d = .3 + .34 * j + .09 * i; voir(g, entre(p, d, d + .09)); voir(n, entre(p, d + .07, d + .14)); }));
    };
    image(ici);
  };
  batir(); new ResizeObserver(batir).observe(hote); film(cadre, 7000, p => image(p));
  mesures().then(r => { R = r; hote.querySelectorAll("[data-i]").forEach(m => m.setAttribute("href", r.images[m.dataset.i])); hote.querySelectorAll("[data-c]").forEach(m => m.setAttribute("href", r.cartes[m.dataset.c[0]][m.dataset.c[1]])); hote.querySelectorAll("[data-d]").forEach(m => { m.textContent = deuxChiffres(r.d[m.dataset.d[0]][m.dataset.d[1]]); }); }).catch(e => console.error("distances", e));
}

/* Trois images de mêmes basses fréquences, de textures tirées au hasard, et leur moyenne. basse : l'image convoluée par une gaussienne ; la texture est un bruit lissé, dont l'écart-type en chaque point est celui des détails retirés.
   L'espérance des tirages est donc exactement la basse fréquence. Les écarts sont moyennés sur les trois couples de tirages. */
const TROIS = [3, 8, 21]; let tirages; const melange = () => (tirages ??= (async () => {
  const X = await cases("x", N), n = N * N, canal = c => Float32Array.from({ length: n }, (_, k) => X[3 * k + c]), basse = [0, 1, 2].map(c => lisser(canal(c), 3)), gris = Float32Array.from({ length: n }, (_, k) => (X[3 * k] + X[3 * k + 1] + X[3 * k + 2]) / 3), bg = lisser(gris, 3), ecart = lisser(gris.map((v, k) => (v - bg[k]) ** 2), 5).map(v => Math.min(.16, Math.sqrt(v)));
  const T = TROIS.map(g => { const z = normale(alea(g)), b = lisser(Float32Array.from({ length: n }, () => z()), .8), e = Math.sqrt(b.reduce((s, v) => s + v * v, 0) / n); return b.map((v, k) => (v / e) * ecart[k]); });
  const images = [...T.map(t => Float32Array.from({ length: 3 * n }, (_, k) => basse[k % 3][Math.floor(k / 3)] + t[Math.floor(k / 3)])), Float32Array.from({ length: 3 * n }, (_, k) => basse[k % 3][Math.floor(k / 3)])], F = []; for (const P of images) F.push(await features(P));
  const pixels = (P, Q) => P.reduce((s, v, k) => s + (v - Q[k]) ** 2, 0) / P.length, feat = (A, B) => A.reduce((s, f, c) => s + f.reduce((q, v, k) => q + (v - B[c][k]) ** 2, 0), 0) / n, moy = (f, G, l) => l.reduce((s, [i, j]) => s + f(G[i], G[j]), 0) / l.length, V = moy(pixels, images, [[0, 3], [1, 3], [2, 3]]);
  return { images: images.map(P => peindre(N, k => [0, 1, 2].map(c => 255 * Math.max(0, Math.min(1, P[3 * k + c]))).concat(255))), d: [[pixels(images[0], images[1]) / V, pixels(images[0], images[2]) / V, pixels(images[0], images[3]) / V], [feat(F[0], F[1]), feat(F[0], F[2]), feat(F[0], F[3])]] };
})());
/** La moyenne des textures plausibles : la plus proche entre pixels, la plus éloignée entre features. */
export function textures(cadre) {
  const hote = h("div"); cadre.append(hote); let mode, image = () => {}, ici = 0, R = null;
  const ecrire = () => { if (R) { hote.querySelectorAll("[data-i]").forEach(m => m.setAttribute("href", R.images[m.dataset.i])); hote.querySelectorAll("[data-d]").forEach(m => { const [j, i] = m.dataset.d; m.textContent = deuxChiffres(R.d[j][i]) + (j === "0" ? " V" : ""); }); } };
  const batir = () => {
    const e = hote.clientWidth < 600; if (mode === e) return; mode = e; hote.replaceChildren();
    const [L, H, r, F, T] = e ? [420, 288, 45, 18, 15] : [1000, 332, 76, 21, 17], C = e ? [48, 156, 262, 370] : [252, 452, 652, 880], y = e ? 72 : 112, y1 = y + r + (e ? 72 : 76), y2 = y1 + (e ? 58 : 46);
    const s = el(hote, "svg", { class: "f-dessin", viewBox: `0 0 ${L} ${H}`, role: "img", "aria-label": "Trois images de mêmes basses fréquences et de textures différentes, puis leur moyenne, lissée. Entre pixels, la moyenne est la plus proche de la première image ; entre features, c’est la plus éloignée." });
    const V = C.map((x, i) => { const g = vignetteImage(s, x, y, r, R?.images[i], { "data-i": i }); texte(g, x, y + r + F + 3, "xxxm"[i], F).insertAdjacentHTML("beforeend", i % 3 ? `<tspan dy="-.4em" font-size=".72em">${"′".repeat(i)}</tspan>` : ""); return g; });
    gras(s, (C[0] + C[2]) / 2, y - r - 14, e ? "trois images plausibles" : "trois images également plausibles", T); const tm = gras(s, C[3], y - r - 14, "la moyenne", T);
    const lignes = [["Écart à x entre pixels", y1], ["Écart à x entre features", y2]].map(([t, v], j) => {
      const g = el(s, "g"); const m = gras(g, e ? 4 : 160, e ? v - 24 : v, t, T, "ink", e ? "start" : "end"); if (!e) { m.innerHTML = `<tspan x="160">Écart à x</tspan><tspan font-weight="400" x="160" dy="${T + 2}">${j ? "entre features" : "entre pixels"}</tspan>`; m.setAttribute("y", v - 9); }
      const n = [1, 2, 3].map(i => { const q = el(s, "g"), w = e ? 58 : 74, pres = j ? i < 3 : i === 3; if (pres) el(q, "rect", { x: C[i] - w / 2, y: v - F + 1, width: w, height: F + 6, rx: 3, fill: "var(--marque)" }); const m = gras(q, C[i], v, "", F - 3); m.setAttribute("data-d", `${j}${i - 1}`); if (pres) m.setAttribute("fill", "#17211c"); else m.setAttribute("font-weight", 400); return q; });
      return [g, n];
    });
    ecrire(); image = p => {
      ici = p; V.forEach((g, i) => voir(g, entre(p, .04 + .09 * i + (i === 3 ? .04 : 0), .12 + .09 * i + (i === 3 ? .04 : 0)))); voir(tm, entre(p, .35, .43));
      lignes.forEach(([g, n], j) => { voir(g, entre(p, .48 + .24 * j, .54 + .24 * j)); n.forEach((q, i) => voir(q, entre(p, .52 + .24 * j + .04 * i, .58 + .24 * j + .04 * i))); });
    };
    image(ici);
  };
  batir(); new ResizeObserver(batir).observe(hote); film(cadre, 6000, p => image(p)); melange().then(r => { R = r; ecrire(); }).catch(e => console.error("textures", e));
}

/* Le discriminateur de Stable Diffusion sur une image 256×256 : 30×30 logits, chacun sur un patch de 70 pixels, un tous les 8 pixels, le premier commençant à −23.
   La teinte d'une case est la part lissée de son patch, comptée sur le masque de v-m.webp (tools/vignettes.py). Ce n'est pas la sortie d'un réseau. */
const part = (() => { let S; return (i, j) => {
  const n = 256, T = n + 1, lisse = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  if (!S) { S = new Float64Array(T * T); for (let y = 1; y <= n; y++) for (let x = 1, l = 0; x <= n; x++) { l += lisse((.52 - Math.hypot(((x - .5) / n - .95) / 1.1, (y - .5) / n - .72)) / .1 + .5); S[y * T + x] = S[(y - 1) * T + x] + l; } }
  const B = k => [Math.max(0, 8 * k - 23), Math.min(n, 8 * k + 47)], [a, b] = B(i), [c, d] = B(j); return (S[d * T + b] - S[c * T + b] - S[d * T + a] + S[c * T + a]) / ((b - a) * (d - c));
}; })();
/** Un logit par patch : une fenêtre de l'image, une case de la carte. */
export function logits(cadre) {
  const hote = h("div"); cadre.append(hote); let mode, image = () => {}, ici = 0; const m = 30, P = [[6, 9], [22, 20]], carte = peindre(m, k => [255, 255, 255, 255 * (.06 + .82 * part(k % m, Math.floor(k / m)))]);
  const batir = () => {
    const e = hote.clientWidth < 600; if (mode === e) return; mode = e; hote.replaceChildren();
    const [L, H, F, T] = e ? [420, 270, 19, 16] : [1000, 366, 22, 17], S = e ? 176 : 268, Q = e ? 138 : 210, I = e ? [4, 34] : [30, 36], G = e ? [278, 53] : [742, 65], u = S / 256, q = Q / m, f = 70 * u;
    const s = el(hote, "svg", { class: "f-dessin", viewBox: `0 0 ${L} ${H}`, role: "img", "aria-label": "Le discriminateur rend une carte de 30 par 30 logits. Chacun ne dépend que d’un patch de 70 pixels de l’image\u00a0; les patchs lissés, en bas à droite, y sont repérés." });
    const y1 = I[1] - 12, y2 = I[1] + S + T + 6; // les trois noms sur une ligne, les trois tailles sur une autre
    const id = `patchs-${e ? "e" : "l"}`, defs = el(s, "defs"), ma = el(defs, "mask", { id, maskUnits: "userSpaceOnUse", x: G[0], y: G[1], width: Q, height: Q }); el(ma, "image", { x: G[0], y: G[1], width: Q, height: Q, href: carte, style: "image-rendering:pixelated" }); const cl = el(defs, "clipPath", { id: id + "c" }), volet = el(cl, "rect", { x: G[0], y: G[1], width: 0, height: Q });
    const im = el(s, "g"); el(im, "image", { x: I[0], y: I[1], width: S, height: S, href: img("m") }); el(im, "rect", { x: I[0], y: I[1], width: S, height: S, rx: 1.5, fill: "none", stroke: "var(--ink)", "stroke-width": 1.4 });
    gras(s, I[0] + S / 2, y1, "image", T); mot(s, I[0] + S / 2, y2, e ? "256×256" : "256×256, lissée en bas à droite", T);
    el(s, "rect", { x: G[0], y: G[1], width: Q, height: Q, fill: "none", stroke: "var(--axis)", "stroke-width": 1.4, "stroke-dasharray": "4 5" });
    const toutes = el(s, "g", { "clip-path": `url(#${id}c)` }); el(toutes, "rect", { x: G[0], y: G[1], width: Q, height: Q, fill: "var(--norm-f)" }); el(toutes, "rect", { x: G[0], y: G[1], width: Q, height: Q, fill: "var(--ink)", mask: `url(#${id})` }); let gr = ""; for (let k = 0; k <= m; k++) gr += `M${G[0] + k * q} ${G[1]}v${Q}M${G[0]} ${G[1] + k * q}h${Q}`; el(toutes, "path", { d: gr, stroke: "var(--surface)", "stroke-width": e ? .7 : 1.1 });
    const tg = gras(s, G[0] + Q / 2, y1, "un logit par patch", T), td = el(s, "g"); mot(td, G[0] + Q / 2, y2, "30×30 logits", T); [["norm-f", "patch net"], ["ink", "patch lissé"]].forEach(([c, t], k) => { const x = G[0] + Q / 2 + (k ? 14 : -92) - (e ? 28 : 0), y = y2 + T + 9; el(td, "rect", { x, y: y - 12, width: 13, height: 13, rx: 1.5, fill: `var(--${c})`, opacity: k ? .88 : 1, stroke: "var(--axis)" }); mot(td, x + 19, y, t, T).setAttribute("text-anchor", "start"); });
    const cone = el(s, "g"), fil = [["surface", 4.5], ["ink", 1.3]].map(([c, w]) => el(cone, "path", { stroke: `var(--${c})`, "stroke-width": w, fill: "none" }));
    // le réseau, traversé par le cône : cinq convolutions, la résolution baisse
    const D = e ? [202, 122, 56, 54, 26] : [452, 170, 130, 92, 46], B = [...Array(5).keys()].map(k => { const w = D[2] / 5 - (e ? 3 : 5), a = D[3] + ((D[4] - D[3]) * Math.min(k, 3)) / 3; return el(s, "rect", { x: D[0] + k * (D[2] / 5), y: D[1] - a, width: w, height: 2 * a, rx: 2, fill: "var(--conv-f)", stroke: "var(--conv-b)", "stroke-width": 1.5 }); });
    gras(s, D[0] + D[2] / 2 - 2, y1, "discriminateur", T); mot(s, D[0] + D[2] / 2 - 2, y2, e ? "5 convolutions" : "5 convolutions 4×4", T);
    const carre = (w, c, l) => el(s, "rect", { width: w, height: w, rx: 1.5, fill: "none", stroke: `var(--${c})`, "stroke-width": l }), fen = [carre(f, "cerne", 6), carre(f, "marque", 3)], case0 = el(s, "g"), k0 = Math.max(q, 9), cc = [el(case0, "rect", { width: k0, height: k0, fill: "var(--norm-f)" }), el(case0, "rect", { width: k0, height: k0, fill: "var(--ink)" }), el(case0, "rect", { width: k0, height: k0, rx: 1, fill: "none", stroke: "var(--cerne)", "stroke-width": 4.5 }), el(case0, "rect", { width: k0, height: k0, rx: 1, fill: "none", stroke: "var(--marque)", "stroke-width": 2.2 })];
    const t70 = gras(s, 0, 0, "70×70", T, "cerne");
    image = p => {
      ici = p; const v = entre(p, .3, .48), i = P[0][0] + (P[1][0] - P[0][0]) * v, j = P[0][1] + (P[1][1] - P[0][1]) * v, x = I[0] + (8 * i - 23) * u, y = I[1] + (8 * j - 23) * u, gx = G[0] + (i + .5) * q - k0 / 2, gy = G[1] + (j + .5) * q - k0 / 2, a = entre(p, .04, .1), b = entre(p, .16, .24);
      for (const r of fen) { r.setAttribute("x", r2(x)); r.setAttribute("y", r2(y)); voir(r, a); } t70.setAttribute("x", r2(x + f / 2)); t70.setAttribute("y", r2(y - 8)); t70.setAttribute("style", "paint-order:stroke;stroke:#fafcf9;stroke-width:4px;stroke-linejoin:round"); voir(t70, a);
      const bout = entre(p, .08, .2), va = (x0, y0, x1, y1) => `M${r2(x0)} ${r2(y0)}L${r2(x0 + (x1 - x0) * bout)} ${r2(y0 + (y1 - y0) * bout)}`; fil.forEach(l => l.setAttribute("d", va(x + f, y, gx, gy) + va(x + f, y + f, gx, gy + k0))); voir(cone, bout > .02 ? 1 : 0);
      for (const r of cc) { r.setAttribute("x", r2(gx)); r.setAttribute("y", r2(gy)); } cc[1].setAttribute("opacity", r2(.06 + .82 * part(Math.round(i), Math.round(j)))); voir(case0, b);
      B.forEach((r, k) => { const c = Math.max(0, 1 - Math.abs((bout * 7 - 1.5 - k) / 1.4)) * (bout < 1 ? 1 : 0); r.style.fill = c > .01 ? `color-mix(in srgb,var(--conv-b) ${Math.round(48 * c)}%,var(--conv-f))` : ""; });
      volet.setAttribute("width", r2(Q * entre(p, .56, .86))); voir(td, entre(p, .8, .9)); voir(tg, b);
    };
    image(ici);
  };
  batir(); new ResizeObserver(batir).observe(hote); film(cadre, 6500, p => image(p));
}

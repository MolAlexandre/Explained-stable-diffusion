// Forward et reverse process : la chaîne et sa distribution, le choix des coefficients, et une transition du modèle.
import { h, calme } from "./graphe.js";
import { A, alea, normale, melange, tirer, voile } from "./monde.js";

const NS = "http://www.w3.org/2000/svg", r2 = v => Math.round(v * 100) / 100, mel = (a, b, u) => a + (b - a) * u, doux = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }, entre = (p, a, b) => doux((p - a) / (b - a));
const el = (parent, nom, attr = {}) => { const e = document.createElementNS(NS, nom); for (const k in attr) e.setAttribute(k, attr[k]); parent.append(e); return e; };
const tex = s => (window.katex ? window.katex.renderToString(s, { throwOnError: false }) : `<code>${s}</code>`);
const img = nom => new URL(`../../img/v-${nom}.webp`, import.meta.url).href;
/** Une formule courte dans un dessin, avec les polices de KaTeX : « q(x_{100}) ». */
const maths = s => { let o = "", bas = false; for (const [, ind, c] of s.matchAll(/_(\{[^}]*\}|.)|([^_])/gu)) { const t = ind ? ind.replace(/[{}]/g, "") : c, f = [...t].map(v => (v === "𝒩" ? `<tspan font-family="KaTeX_Caligraphic,cursive">N</tspan>` : /[a-zA-Zθεμσ]/.test(v) ? `<tspan font-family="KaTeX_Math,serif" font-style="italic">${v}</tspan>` : v)).join(""); if (ind) { o += `<tspan dy=".22em" font-size="72%">${f}</tspan>`; bas = true; } else { o += bas ? `<tspan dy="-.158em">${f}</tspan>` : f; bas = false; } } return o; };
const texte = (parent, x, y, s, t = 21, c = "ink", plus = {}) => { const e = el(parent, "text", { x, y, "text-anchor": "middle", "font-size": t, "font-family": "KaTeX_Main,serif", fill: `var(--${c})`, ...plus }); e.innerHTML = maths(s); return e; };
const mot = (parent, x, y, s, t = 15, c = "soft") => { const e = el(parent, "text", { x, y, "text-anchor": "middle", "font-size": t, fill: `var(--${c})`, "font-family": "var(--ui)" }); e.textContent = s; return e; };
/** Une flèche courbe de a vers b, qui passe par la hauteur haut. La fonction rendue la trace jusqu'à la fraction u, avec l'opacité o. */
const arc = (parent, a, b, haut, c, plus = {}) => {
  const g = el(parent, "g"), m = [(a[0] + b[0]) / 2, haut], t = el(g, "path", { stroke: `var(--${c})`, "stroke-width": 2.2, fill: "none", ...plus }), f = el(g, "path", { fill: `var(--${c})` }), mi = (p, q, u) => [mel(p[0], q[0], u), mel(p[1], q[1], u)];
  return (u, o = 1) => {
    g.setAttribute("opacity", u < .02 ? 0 : r2(o)); if (u < .02) return; const p = mi(a, m, u), q = mi(m, b, u), e = mi(p, q, u), n = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, x = (q[0] - p[0]) / n, y = (q[1] - p[1]) / n;
    t.setAttribute("d", `M${a.map(r2)}Q${p.map(r2)} ${r2(e[0] - 7 * x)} ${r2(e[1] - 7 * y)}`); f.setAttribute("d", `M${e.map(r2)}L${r2(e[0] - 11 * x - 5 * y)} ${r2(e[1] - 11 * y + 5 * x)}L${r2(e[0] - 11 * x + 5 * y)} ${r2(e[1] - 11 * y - 5 * x)}Z`);
  };
};
/** Une image, son bruit par-dessus, son cadre, dans un carré de côté 100 centré en 0. */
const tuile = (parent, nom = "x", miroir = false) => { const g = el(parent, "g"), i = { x: -50, y: -50, width: 100, height: 100 }; el(g, "image", { ...i, href: img(nom) }); const b = el(g, "image", { ...i, href: img("e64"), style: "image-rendering:pixelated", ...(miroir ? { transform: "scale(-1 1)" } : {}) }); el(g, "rect", { ...i, rx: 1.5, fill: "none", stroke: "var(--ink)", "stroke-width": 1.4, "vector-effect": "non-scaling-stroke" }); return (x, y, r, t, o = 1) => { g.setAttribute("transform", `translate(${r2(x)} ${r2(y)}) scale(${r2(r / 50)})`); g.setAttribute("opacity", r2(o)); b.setAttribute("opacity", t < 1 ? 0 : r2(voile(t))); }; };

/** Joue image(p), p de 0 à 1, une fois quand la figure arrive à l'écran, puis à la demande. La figure se fige sur p = 1. */
function film(cadre, ms, image, debut = 0) {
  if (calme.matches) return image(1);
  image(debut); const b = h("button", "lien revoir", "Revoir l’animation"); b.type = "button"; cadre.append(b); let id = 0, u = -1, der = 0, vu = false; // u < 0 : pas encore jouée
  const tour = t => { u += Math.min(50, t - (der || t)) / ms; der = t; image(Math.min(1, u)); id = u < 1 ? requestAnimationFrame(tour) : 0; }, va = () => { cancelAnimationFrame(id); der = 0; id = vu && u >= 0 && u < 1 ? requestAnimationFrame(tour) : 0; }; // hors de l'écran, plus rien ne tourne
  b.onclick = () => { u = 0; va(); }; new IntersectionObserver(e => { const { isIntersecting, intersectionRatio } = e.at(-1); if (isIntersecting !== vu) { vu = isIntersecting; va(); } if (vu && u < 0 && intersectionRatio > .45) { u = 0; va(); } }, { threshold: [0, .5] }).observe(cadre);
  addEventListener("beforeprint", () => { cancelAnimationFrame(id); image(u = 1); }); // sur le papier, la figure est complète
}

/** La chaîne. À l'aller, on part d'une image connue et chaque état apparaît après le précédent. Au retour, on part d'un nouveau bruit : l'image de gauche reste inconnue jusqu'à la fin, et c'en est une autre. */
export function chaine(cadre) {
  const dit = h("div", "ch-dit", `<p class="ch-aller"><b>Forward process</b>, fixé à l’avance ${tex(String.raw`q(x_t\mid x_{t-1})=\mathcal N\big(\sqrt{1-\beta_t}\,x_{t-1},\ \beta_tI\big)`)}</p><p class="ch-retour"><b>Reverse process</b>, appris ${tex(String.raw`p_\theta(x_{t-1}\mid x_t)`)}</p>`), hote = h("div"); cadre.append(dit, hote);
  const N = 240, K = .42, P0 = tirer(melange.spirale, N, 3), z = normale(alea(8)), B = Float64Array.from({ length: 2 * N }, () => z()); // K : un écart-type, en part du demi-côté de l'image
  const proche = (x, y, u, v) => [...Array(N).keys()].reduce((a, k) => { const d = i => Math.hypot(P0[2 * i] - x, P0[2 * i + 1] - y) + .4 * Math.hypot(B[2 * i] - u, B[2 * i + 1] - v); return d(k) < d(a) ? k : a; }, 0), moi = [proche(-.15, 1.05, .9, -.7), proche(1.2, -.5, -.9, .8)];
  let mode, image = () => {}, ici = 0;
  const batir = () => {
    const etroit = hote.clientWidth < 600; if (mode === etroit) return; mode = etroit;
    const T = etroit ? [0, 250, 1000] : [0, 100, 250, 500, 1000], n = T.length, [L, X, R, yI, yC, H, F] = etroit ? [420, [60, 210, 360], [58, 44, 58], 98, 290, 392, 19] : [1000, [84, 302, 500, 698, 916], [80, 56, 56, 56, 80], 118, 352, 470, 22], grand = Math.max(...R);
    hote.replaceChildren(); const s = el(hote, "svg", { class: "f-dessin", viewBox: `0 0 ${L} ${H}`, role: "img", "aria-label": "À l’aller, une image connue x0 devient peu à peu du bruit, jusqu’à xT, et la distribution des données devient une gaussienne. Au retour, on part d’un bruit et une nouvelle image apparaît, de xT à x0." });
    const E = T.map((t, i) => {
      const g = el(s, "g"), v = el(g, "rect", { x: X[i] - R[i], y: yI - R[i], width: 2 * R[i], height: 2 * R[i], rx: 2, fill: "none", stroke: "var(--axis)", "stroke-width": 1.4, "stroke-dasharray": "4 5" }), q = i ? null : texte(g, X[0], yI + 13, "?", 40, "axis");
      const a = tuile(s), b = tuile(s, "x2", true), d = el(s, "g"), u = Math.sqrt(A(t)), w = Math.sqrt(1 - A(t)), k = R[i] * K, lieu = j => [r2(X[i] + k * (u * P0[2 * j] + w * B[2 * j])), r2(yC - k * (u * P0[2 * j + 1] + w * B[2 * j + 1]))];
      for (const c of [1, 2]) el(s, "circle", { cx: X[i], cy: yC, r: c * k, fill: "none", stroke: "var(--axis)", "stroke-dasharray": "3 4", opacity: i === n - 1 ? 1 : .45 });
      el(d, "path", { d: [...Array(N).keys()].map(j => `M${lieu(j)}h0`).join(""), stroke: "var(--conv-b)", "stroke-width": etroit ? 2.4 : 2.9, "stroke-linecap": "round", fill: "none" });
      const pt = moi.map(j => { const [cx, cy] = lieu(j); return el(s, "circle", { cx, cy, r: etroit ? 4.6 : 5.6, fill: "var(--marque)", stroke: "var(--cerne)", "stroke-width": 1.6 }); });
      texte(s, X[i], yI + R[i] + F + 4, i === n - 1 ? "x_T" : `x_{${t}}`, F + 2); texte(s, X[i], yC + grand * 1.13 + F + 4, i === n - 1 ? "q(x_T) ≈ 𝒩(0, I)" : `q(x_{${t}})`, F - 3);
      return (oa, ob, nu) => { a(X[i], yI, R[i], t, oa); b(X[i], yI, R[i], t, ob); v.setAttribute("opacity", 1 - Math.max(oa, ob)); q?.setAttribute("opacity", 1 - Math.max(oa, ob)); d.setAttribute("opacity", r2(nu)); pt[0].setAttribute("opacity", r2(oa)); pt[1].setAttribute("opacity", r2(ob)); };
    });
    const D = [...Array(n - 1).keys()], aller = D.map(i => arc(s, [X[i] + .5 * R[i], yI - R[i] - 7], [X[i + 1] - .5 * R[i + 1], yI - R[i + 1] - 7], yI - grand - 30, "s2")), retour = D.map(i => arc(s, [X[i + 1] - .62 * R[i + 1], yI + R[i + 1] + 8], [X[i] + .62 * R[i], yI + R[i] + 8], yI + grand + 34, "s3", { "stroke-dasharray": "5 4" }));
    const [dA, dR] = dit.children, pas = .4 / (n - 1), a0 = i => .04 + i * pas, r0 = i => .55 + (n - 2 - i) * pas; // l'aller de 0,04 à 0,44, le retour de 0,55 à 0,95
    image = p => {
      ici = p; const tourne = entre(p, .48, .53), fin = entre(p, .96, 1);
      E.forEach((f, i) => { const oa = i ? entre(p, a0(i - 1) + .5 * pas, a0(i - 1) + .95 * pas) : 1; const ob = i === n - 1 ? tourne : entre(p, r0(i) + .5 * pas, r0(i) + .95 * pas); f(oa * (1 - tourne), ob, Math.min(1, oa * (1 - tourne) + ob)); });
      aller.forEach((f, i) => f(entre(p, a0(i), a0(i) + .55 * pas), mel(mel(1, .22, tourne), 1, fin))); retour.forEach((f, i) => f(entre(p, r0(i), r0(i) + .55 * pas)));
      dA.style.opacity = mel(mel(1, .35, tourne), 1, fin); dR.style.opacity = mel(.35, 1, tourne);
    };
    image(ici);
  };
  batir(); new ResizeObserver(batir).observe(hote); film(cadre, 6500, p => image(p));
}

/** La même transition x ← a·x + b·ε, répétée, sur une distribution en une dimension : une ligne par réglage, le nombre de transitions de gauche à droite. Les densités sont exactes, un mélange de gaussiennes le reste. */
export function transitions(cadre) {
  let M = [[.34, -1.25, .2], [.42, .35, .28], [.24, 1.45, .13]]; const mo = M.reduce((t, [w, m]) => t + w * m, 0), ec = Math.sqrt(M.reduce((t, [w, m, e]) => t + w * ((m - mo) ** 2 + e * e), 0)); M = M.map(([w, m, e]) => [w, (m - mo) / ec, e / ec]); // données centrées, de variance 1
  const K = [0, 1, 10, 50, 200], C = 124, k0 = 13.2, y0 = 74, table = h("div", "tr-table", `<div class="tr-tete"><span></span><p>${K.map((k, i) => `<span>${i ? k : "données"}</span>`).join("")}</p><span></span></div>`), fr1 = v => (Math.abs(v - 1) < .005 ? "1" : v.toFixed(v < 1.1 ? 2 : v < 2 ? 1 : 0).replace(".", ",")); cadre.append(table);
  const cas = [["Sans atténuation", "a=1,\\ b=0{,}2", 1, .2, "La variance augmente sans fin.", k => k >= 50 && "zero"], ["Bruit trop fort", "a=0{,}3,\\ b=0{,}95", .3, Math.sqrt(1 - .09), "Les données disparaissent dès la première transition.", k => k === 1 && "zero"], ["Le choix de DDPM", "a=\\sqrt{0{,}98},\\ b=\\sqrt{0{,}02}", Math.sqrt(.98), Math.sqrt(.02), "La gaussienne est atteinte, progressivement.", k => k === 200 && "res"]];
  cas.forEach(([nom, f, a, b, dit, teinte], c) => {
    const l = h("div", c === 2 ? "tr-ligne bon" : "tr-ligne", `<p class="tr-nom"><b>${nom}</b>${tex(f)}</p>`), s = el(l, "svg", { class: "f-dessin", viewBox: `0 0 ${5 * C} 100`, role: "img", "aria-label": `${nom} : ${dit}` });
    K.forEach((k, i) => {
      const ak = a ** k, vb = a === 1 ? k * b * b : (b * b * (1 - ak * ak)) / (1 - a * a), cx = (i + .5) * C, X = v => r2(cx + v * k0), t = teinte(k) || "conv"; let D = "", G = "";
      for (let v = -4.1; v <= 4.11; v += .04) { let q = 0; for (const [w, m, e] of M) { const S = ak * ak * e * e + vb; q += (w * Math.exp(-((v - ak * m) ** 2) / (2 * S))) / Math.sqrt(2 * Math.PI * S); } D += `${D ? "L" : "M"}${X(v)} ${r2(y0 - 84 * q)}`; G += `${G ? "L" : "M"}${X(v)} ${r2(y0 - (84 * Math.exp(-v * v / 2)) / Math.sqrt(2 * Math.PI))}`; }
      el(s, "path", { d: `${D}L${X(4.1)} ${y0}L${X(-4.1)} ${y0}Z`, fill: `var(--${t}-f)` }); el(s, "path", { d: D, fill: "none", stroke: `var(--${t}-b)`, "stroke-width": 1.8 }); if (i) el(s, "path", { d: G, fill: "none", stroke: "var(--ink)", "stroke-width": 1.2, "stroke-dasharray": "3 3", opacity: .75 });
      mot(s, cx, 94, "", 15, t === "conv" ? "soft" : `${t}-t`).innerHTML = `<tspan class="long">variance</tspan><tspan class="court">var.</tspan> ${fr1(ak * ak + vb)}`; // sa taille suit la largeur du dessin (site.css)
    });
    l.append(h("p", "tr-dit", `<b>${c === 2 ? "✓" : "✗"}</b> ${dit}`)); table.append(l);
  });
}

/** Une transition du modèle, lue comme l'équation : x_t, moins le bruit prédit, plus le bruit ajouté, donne x_{t−1}, qui devient x_t. La première se joue lentement, les quatre suivantes vite. */
export function retour(cadre) {
  const dit = h("div", "ch-dit", `<p class="ch-retour"><b>Reverse process</b>, appris ${tex(String.raw`p_\theta(x_{t-1}\mid x_t)`)}</p>`), hote = h("div"); cadre.append(dit, hote);
  let mode, image = () => {}, ici = 0;
  const batir = () => {
    const e = hote.clientWidth < 600; if (mode === e) return; mode = e; hote.replaceChildren();
    const [L, H, X, y, R, yR, G, F, N, O] = e ? [420, 232, [43, 153, 263, 373], 106, 33, 24, .44, 19, 16, 9] : [1000, 338, [96, 365, 635, 904], 160, 78, 36, .66, 22, 17, 17]; // R demi-côté, yR hauteur du réseau, G sa taille, F et N les deux tailles de texte, O le demi-signe
    const s = el(hote, "svg", { class: "f-dessin", viewBox: `0 0 ${L} ${H}`, role: "img", "aria-label": "x_t, moins une partie du bruit prédit par le réseau, plus un peu de bruit, donne x_{t−1}, qui devient l’entrée de la transition suivante, jusqu’à x_0." });
    const trait = (d, c = "ink", plus = {}) => el(s, "path", { d, fill: "none", stroke: `var(--${c})`, "stroke-width": c === "ink" ? 1.9 : 2.2, "stroke-linejoin": "round", ...plus }), pointe = (x, y, ax, ay, c = "ink") => el(s, "path", { d: `M${x} ${y}L${x - 11 * ax - 5 * ay} ${y - 11 * ay + 5 * ax}L${x - 11 * ax + 5 * ay} ${y - 11 * ay - 5 * ax}Z`, fill: `var(--${c})` });
    const mi = k => (X[k] + X[k + 1]) / 2, bas = k => y + R + F * k, haut = y - R - 6;
    trait(`M${X[0]} ${haut}V${yR}H${mi(0) - 46 * G - 5}M${mi(0) + 46 * G + 5} ${yR}H${X[1]}V${haut - 9}`); pointe(X[1], haut, 0, 1);
    const reseau = el(s, "path", { d: [-1, 1].map(k => `M${mi(0) + 44 * k * G} ${yR - 50 * G}L${mi(0) + 4 * k * G} ${yR - 24 * G}V${yR + 24 * G}L${mi(0) + 44 * k * G} ${yR + 50 * G}Z`).join(""), fill: "var(--conv-f)", stroke: "var(--conv-b)", "stroke-width": 1.6, "stroke-linejoin": "round" }); mot(s, mi(0), yR + 50 * G + N + 1, "réseau", N, "ink");
    trait(`M${mi(0) - O} ${y}h${2 * O}M${mi(1) - O} ${y}h${2 * O}M${mi(1)} ${y - O}v${2 * O}`, "ink", { "stroke-width": e ? 2 : 2.6 }); trait(`M${X[2] + R + 8} ${y}H${X[3] - R - 16}`); pointe(X[3] - R - 7, y, 1, 0);
    for (const k of [1, 2, 3]) el(s, "rect", { x: X[k] - R, y: y - R, width: 2 * R, height: 2 * R, rx: 2, fill: "none", stroke: "var(--axis)", "stroke-width": 1.4, "stroke-dasharray": "4 5" });
    const zero = texte(s, X[2], y + 12, "0", e ? 28 : 40, "ink"), [tx, te, tz, ty] = [tuile(s, "x2", true), tuile(s, "x2", true), tuile(s), tuile(s, "x2", true)];
    ["x_t", "ε_θ(x_t, t)", "σ_t z", "x_{t−1}"].forEach((t, k) => texte(s, X[k], bas(1) + 4, t, F)); const note = (k, t) => mot(s, X[k], bas(1) + 4 + N * 1.25, t, N), n1 = note(0, ""), n3 = note(2, ""), n4 = note(3, ""); note(1, "bruit prédit");
    const yb = bas(1) + N * 1.25 + 12, yl = H - (e ? 12 : 16); trait(`M${X[3]} ${yb}V${yl}H${X[0]}V${yb + 9}`, "s3", { "stroke-dasharray": "5 4" }); pointe(X[0], yb, 0, -1, "s3"); el(s, "rect", { x: L / 2 - N * 7.6, y: yl - 10, width: N * 15.2, height: 20, fill: "var(--surface)" }); mot(s, L / 2, yl + 5, "et l’on recommence, jusqu’à x₀", N + .5, "ink");
    // Trois temps : la première transition, de x_1000 à x_999, terme par terme ; les suivantes en accéléré, où chaque image de l'animation est une vraie transition, de t à t − 1 ; la dernière, de x_1 à x_0, sans bruit ajouté.
    image = p => {
      ici = p; const A = .36, B = .78, file = p >= A && p < B, der = p >= B, u = file ? 1 : der ? (p - B) / (1 - B) : p / A, voir = (a, b) => entre(u, a, b);
      const t = file ? Math.max(2, Math.round(2 + 997 * (1 - (p - A) / (B - A)) ** 1.5)) : der ? 1 : 1000, vu = file ? 1 : voir(.6, .8);
      tx(X[0], y, R, t); te(X[1], y, R, 1000, file || der ? 1 : voir(.16, .3)); tz(X[2], y, R, 1000, der ? .5 * (1 - voir(.05, .3)) : file ? .5 : .5 * voir(.4, .54)); zero.setAttribute("opacity", der ? r2(voir(.25, .45)) : 0); ty(X[3], y, R, t - 1, vu);
      reseau.style.fill = file || (u > .04 && u < .22) ? "color-mix(in srgb,var(--conv-b) 45%,var(--conv-f))" : ""; n1.textContent = `t = ${t}`; n3.textContent = der ? "aucun bruit" : "bruit ajouté"; n4.textContent = vu < .3 ? "" : der ? (e ? "image générée" : "t = 0\u00a0: image générée") : `t = ${t - 1}`;
    };
    image(ici);
  };
  batir(); new ResizeObserver(batir).observe(hote); film(cadre, 8500, p => image(p));
}
export { A, arc, el, entre, film, img, mel, mot, r2, tex, texte, tuile };

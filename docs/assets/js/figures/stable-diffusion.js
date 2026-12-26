// Stable Diffusion et SDXL : le trajet du prompt à l'image, et les trois changements de SDXL.
import { h } from "./graphe.js";
import { abar } from "./monde.js";
import { el, entre, film, img, mel, mot, r2, texte } from "./forward.js";

const G = (s, plus = {}) => el(s, "g", plus), voir = (g, o) => g.setAttribute("opacity", r2(Math.max(0, Math.min(1, o))));
const dire = (s, x, y, t, taille, c = "ink", plus = {}) => { const m = mot(s, x, y, t, taille, c); for (const k in plus) m.setAttribute(k, plus[k]); return m; };
/** Une ligne brisée aux coins arrondis, puis sa pointe. */
const fleche = (s, P, c = "ink", plus = {}) => {
  const g = G(s), n = P.length, [x, y] = P[n - 1], [a, b] = P[n - 2], d = Math.hypot(x - a, y - b) || 1, u = (x - a) / d, v = (y - b) / d, Q = [...P.slice(0, -1), [x - 7 * u, y - 7 * v]]; let D = `M${Q[0].map(r2)}`;
  for (let i = 1; i < n; i++) { if (i === n - 1) { D += `L${Q[i].map(r2)}`; break; } const vers = (p, q, r) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [p[0] + ((q[0] - p[0]) * r) / l, p[1] + ((q[1] - p[1]) * r) / l].map(r2); }; D += `L${vers(Q[i], Q[i - 1], 8)}Q${Q[i].map(r2)} ${vers(Q[i], Q[i + 1], 8)}`; }
  el(g, "path", { d: D, fill: "none", stroke: `var(--${c})`, "stroke-width": 2, ...plus }); el(g, "path", { d: `M${r2(x)} ${r2(y)}L${r2(x - 11 * u - 5 * v)} ${r2(y - 11 * v + 5 * u)}L${r2(x - 11 * u + 5 * v)} ${r2(y - 11 * v - 5 * u)}Z`, fill: `var(--${c})` }); return g;
};
/** Redessine à la bonne mise en page (étroite sous 600 px) et joue l'animation. dessin(svg, étroit) rend image(p). */
const poser = (cadre, ms, tailles, alt, dessin) => {
  const hote = h("div"); cadre.append(hote); let mode, image = () => {}, ici = 0;
  const batir = () => { const e = hote.clientWidth < 600; if (mode === e) return; mode = e; hote.replaceChildren(); image = dessin(el(hote, "svg", { class: "f-dessin", viewBox: `0 0 ${tailles[+e].join(" ")}`, role: "img", "aria-label": alt }), e); image(ici); };
  batir(); new ResizeObserver(batir).observe(hote); film(cadre, ms, p => image((ici = p)));
};
/** Un latent, en fausses couleurs : quatre canaux l'un derrière l'autre, et son bruit au timestep t du schedule de Stable Diffusion. */
const latent = parent => {
  const g = G(parent), c = { x: -50, y: -50, width: 100, height: 100 }, cadre = { fill: "var(--surface)", stroke: "var(--ink)", "stroke-width": 1.3, "vector-effect": "non-scaling-stroke", rx: 1.5 };
  for (const k of [3, 2, 1]) el(g, "rect", { ...c, x: -50 + 7 * k, y: -50 - 7 * k, ...cadre }); el(g, "image", { ...c, href: img("z"), style: "image-rendering:pixelated" }); const b = el(g, "image", { ...c, href: img("ez"), style: "image-rendering:pixelated" }); el(g, "rect", { ...c, ...cadre, fill: "none" });
  return (x, y, r, t, o = 1) => { const a = t < 1 ? 1 : abar.sd[Math.min(999, Math.round(t) - 1)], q = Math.sqrt((1 - a) / a) / .6; g.setAttribute("transform", `translate(${x} ${y}) scale(${r2(r / 50)})`); voir(g, o); b.setAttribute("opacity", t > 999 ? 1 : r2(q / (1 + q))); }; // même dosage que les images de la page 1
};
const trapeze = (s, x, y, w, a, b, c) => el(s, "path", { d: `M${x - w / 2} ${y - a}L${x + w / 2} ${y - b}V${y + b}L${x - w / 2} ${y + a}Z`, fill: `var(--${c}-f)`, stroke: `var(--${c}-b)`, "stroke-width": 1.7, "stroke-linejoin": "round" });
const lueur = (e, c, u) => { e.style.fill = u > .02 ? `color-mix(in srgb,var(--${c}-b) ${Math.round(48 * Math.min(1, u))}%,var(--${c}-f))` : ""; };

/** Du prompt et du bruit à l'image. Ce qui est dans le cadre est répété cinquante fois ; le reste n'est évalué qu'une fois. La première itération se joue lentement, les quarante-neuf autres en accéléré. */
export function sdTrajet(cadre) {
  poser(cadre, 7000, [[1000, 386], [420, 530]], "Le prompt passe une fois par le text encoder. Un latent de bruit entre dans une boucle de 50 pas, où le U-Net lit le texte et retire du bruit. Le latent obtenu passe une fois par le décodeur du VAE, qui rend l’image.", (s, e) => {
    const [N, F, r, y, X, yT, f] = e ? [16, 19, 39, 216, [66, 210, 350], 44, [8, 124, 404, 216]] : [17, 22, 48, 246, [292, 474, 656], 46, [208, 144, 532, 232]], P = e ? [84, 226, 356] : [112, 300, 474], k = e ? .82 : 1; // X : les trois pièces de la boucle ; P : prompt, text encoder, contexte ; f : le cadre
    // le texte
    const gp = G(s); el(gp, "rect", { x: P[0] - (e ? 76 : 94), y: yT - 27, width: e ? 152 : 188, height: 54, rx: 4, fill: "var(--surface)", stroke: "var(--ink)", "stroke-width": 1.5 }); dire(gp, P[0], yT - 4, "« un sommet enneigé", N, "ink", { "font-weight": 500 }); dire(gp, P[0], yT + 16, "au bord d’un lac »", N, "ink", { "font-weight": 500 });
    const f1 = fleche(s, [[P[0] + (e ? 78 : 97), yT], [P[1] - 40 * k - 4, yT]]), gt = G(s), clip = trapeze(gt, P[1], yT, 76 * k, 34, 19, "cond"); dire(gt, P[1], yT + (e ? 50 : 53), "text encoder", N, "ink");
    const f2 = fleche(s, [[P[1] + 40 * k + 3, yT], [P[2] - 60 * k, yT]], "cond-b"), gc = G(s); for (let i = 0; i < 8; i++) el(gc, "rect", { x: P[2] - 54 * k + i * 13.8 * k, y: yT - 20, width: 10.6 * k, height: 40, rx: 2, fill: "var(--cond-f)", stroke: "var(--cond-b)", "stroke-width": 1.3 });
    dire(gc, e ? P[2] - 7 : P[2] + 66, e ? yT + 50 : yT - 2, "contexte c", N, "ink", { "text-anchor": e ? "end" : "start" }); if (!e) dire(gc, P[2] + 66, yT + 18, "77 tokens", N, "soft", { "text-anchor": "start" });
    const un = e ? [] : [dire(s, P[1], yT + 73, "une fois\u00a0: moins de 0,1 %", N, "soft")];
    // la boucle
    const gb = G(s); el(gb, "rect", { x: f[0], y: f[1], width: f[2], height: f[3], rx: 5, fill: "color-mix(in srgb,var(--ink) 3.5%,var(--surface))", stroke: "var(--axis)", "stroke-width": 1.3 });
    dire(gb, f[0] + 12, f[1] + 22, e ? "50 pas" : "50 pas, à 64×64", N, "ink", { "text-anchor": "start", "font-weight": 700 }); const pas = dire(gb, f[0] + f[2] - 12, f[1] + 22, "", N, "soft", { "text-anchor": "end" });
    const cases = [0, 2].map(i => el(s, "rect", { x: X[i] - r, y: y - r, width: 2 * r, height: 2 * r, rx: 2, fill: "none", stroke: "var(--axis)", "stroke-width": 1.4, "stroke-dasharray": "4 5" }));
    const f3 = e ? fleche(s, [[P[2], yT + 24], [P[2], 108], [X[1], 108], [X[1], y - 50]], "cond-b") : fleche(s, [[X[1], yT + 24], [X[1], y - 60]], "cond-b"), q = e ? .92 : 1.1;
    const net = el(s, "path", { d: [-1, 1].map(k => `M${X[1] + 44 * k * q} ${y - 50 * q}L${X[1] + 4 * k * q} ${y - 24 * q}V${y + 24 * q}L${X[1] + 44 * k * q} ${y + 50 * q}Z`).join(""), fill: "var(--conv-f)", stroke: "var(--conv-b)", "stroke-width": 1.7, "stroke-linejoin": "round" }); dire(s, X[1], y + 50 * q + N + 3, "U‑Net", N, "ink");
    const g1 = fleche(s, [[X[0] + r + (e ? 9 : 14), y], [X[1] - 44 * q - 3, y]]), g2 = fleche(s, [[X[1] + 44 * q + 4, y], [X[2] - r - 4, y]]);
    const yr = f[1] + f[3] - (e ? 34 : 32), retour = fleche(s, [[X[2], y + r + F + 13], [X[2], yr], [X[0], yr], [X[0], y + r + F + 13]], "s3", { "stroke-dasharray": "5 4" });
    const cout = dire(s, f[0] + f[2] / 2, f[1] + f[3] - 11, e ? "2 évaluations par pas\u00a0: 97 % du calcul" : "deux évaluations du U‑Net par pas\u00a0: 97 % du calcul", N, "soft");
    const dedans = latent(s), dehors = latent(s), nom = [0, 2].map(i => texte(s, X[i], y + r + F, i ? "z_r" : "z_t", F));
    // le bruit de départ, puis l'image
    const zT = e ? null : latent(s), gz = G(s), fz = e ? null : fleche(s, [[94 + 62, y], [X[0] - r - 4, y]]); if (!e) { texte(gz, 94, y + 48 + F, "z_T ~ 𝒩(0, I)", F - 2); }
    const [xd, yd, xi, R] = e ? [262, 442, 112, 66] : [806, y, 924, 66], f4 = e ? fleche(s, [[X[2], f[1] + f[3] + 4], [X[2], yd], [xd + 34, yd]]) : fleche(s, [[f[0] + f[2] + 4, y], [xd - 31, y]]), gd = G(s), dec = e ? trapeze(gd, xd, yd, 56, 60, 22, "conv") : trapeze(gd, xd, yd, 54, 22, 60, "conv");
    dire(gd, xd, yd + 60 + N + 2, "décodeur", N, "ink"); const un2 = [dire(s, e ? xd + 42 : xd, yd + 60 + N * (e ? .95 : 2.2) + 2, "une fois\u00a0: 3 %", N, "soft", e ? { "text-anchor": "start" } : {})], f5 = e ? fleche(s, [[xd - 31, yd], [xi + R + 5, yd]]) : fleche(s, [[xd + 30, y], [xi - R - 4, y]]);
    el(s, "rect", { x: xi - R, y: yd - R, width: 2 * R, height: 2 * R, rx: 2, fill: "none", stroke: "var(--axis)", "stroke-width": 1.4, "stroke-dasharray": "4 5" }); const gi = G(s); el(gi, "image", { x: xi - R, y: yd - R, width: 2 * R, height: 2 * R, href: img("x") }); el(gi, "rect", { x: xi - R, y: yd - R, width: 2 * R, height: 2 * R, rx: 2, fill: "none", stroke: "var(--ink)", "stroke-width": 1.6 }); if (!e) dire(s, xi, yd - R - 10, "image, 512×512", N, "ink");
    return p => {
      const lent = entre(p, .24, .4) , vite = Math.max(0, Math.min(1, (p - .42) / .32)), n = p < .42 ? 1 : 1 + Math.round(49 * vite), fini = entre(p, .74, .78), t = 1000 - 20 * (n - 1), brille = p < .42 ? entre(p, .25, .29) * (1 - entre(p, .32, .36)) : p < .74 ? .75 : 0; // n : le pas en cours, t : le timestep à son entrée
      voir(gp, entre(p, 0, .04)); voir(f1, entre(p, .04, .07)); voir(gt, entre(p, .06, .09)); lueur(clip, "cond", entre(p, .08, .11) * (1 - entre(p, .13, .17))); voir(f2, entre(p, .11, .14)); voir(gc, entre(p, .13, .16)); voir(f3, entre(p, .16, .2));
      voir(gb, 1); if (zT) { zT(94, y, 44, 1000, entre(p, .1, .15)); voir(gz, entre(p, .1, .15)); voir(fz, entre(p, .15, .18)); }
      dedans(X[0], y, r, t, entre(p, .18, .22)); voir(g1, entre(p, .22, .25)); lueur(net, "conv", brille); voir(g2, entre(p, .3, .33)); dehors(X[2], y, r, t - 20, p < .42 ? entre(p, .33, .37) : 1); voir(retour, entre(p, .38, .42));
      cases.forEach((c, i) => voir(c, 1 - (i ? lent : entre(p, .18, .22)))); pas.textContent = p < .2 ? "" : `pas ${n}`; nom[0].style.opacity = entre(p, .18, .22); nom[1].style.opacity = entre(p, .33, .37);
      if (nom[1].dataset.f !== String(fini > .5)) { nom[1].dataset.f = fini > .5; const z = texte(s, X[2], y + r + F, fini > .5 ? "z_0" : "z_r", F); nom[1].replaceChildren(...z.childNodes); z.remove(); }
      voir(f4, entre(p, .76, .8)); voir(gd, mel(.35, 1, entre(p, .76, .8))); lueur(dec, "conv", entre(p, .8, .83) * (1 - entre(p, .86, .9))); voir(f5, entre(p, .84, .87)); voir(gi, entre(p, .86, .92)); [...un, cout, ...un2].forEach(m => voir(m, entre(p, .92, .98)));
    };
  });
}

/** Les trois changements de SDXL : la place de l'attention, le contexte, et ce que le réseau sait du cadrage. */
export function sdxlChangements(cadre) {
  poser(cadre, 7000, [[1000, 372], [420, 1066]], "À gauche, les blocs transformer de SD 1.5 et de SDXL à chaque résolution. Au centre, le contexte, avec deux text encoders. À droite, une image d’entraînement recadrée et les six nombres qui la décrivent.", (s, e) => {
    const N = 17, D = e ? [[0, 0], [0, 392], [0, 706]] : [[0, 0], [452, 0], [716, 0]], [a, b, c] = D.map(([x, y]) => G(s, { transform: `translate(${x} ${y})` })), dit = (g, x, y, t, k = "ink", plus = {}, n = N) => dire(g, x, y, t, n, k, { "text-anchor": "start", ...plus });
    if (!e) for (const x of [436, 700]) el(s, "path", { d: `M${x} 8V364`, stroke: "var(--line)", "stroke-width": 1.2 }); else for (const y of [374, 688]) el(s, "path", { d: `M0 ${y}H420`, stroke: "var(--line)", "stroke-width": 1.2 });
    const titre = (g, n, t) => dit(g, 0, 20, `${n}. ${t}`, "ink", { "font-weight": 700 });
    // 1. un ResBlock et ses blocs transformer, à chaque résolution
    titre(a, 1, "L’attention, aux basses résolutions"); const T = [[128, null, 0], [64, 1, 2], [32, 1, 10], [16, 1, null], [8, 0, null]], y0 = 74, dy = 52, barres = [[], []], X = e ? [152, 236] : [156, 246], res = [[], []];
    const tetes = ["SD 1.5", "SDXL"].map((t, m) => dit(a, X[m], 50, t, "ink", { "font-weight": 500 }));
    T.forEach(([R, ...L], i) => { const y = y0 + i * dy; dit(a, 0, y + 17, `${R}×${R}`, "ink"); dit(a, 0, y + 34, `${(R * R).toLocaleString("fr-FR").replace(/\s/g, "\u00a0")} positions`, "soft");
      L.forEach((d, m) => { if (d === null) return; res[m].push(el(a, "rect", { x: X[m], y: y + 2, width: 24, height: 36, rx: 2.5, fill: "var(--conv-f)", stroke: "var(--conv-b)", "stroke-width": 1.4 })); for (let k = 0; k < d; k++) barres[m].push([i, el(a, "rect", { x: X[m] + 29 + 13.6 * k, y: y + 2, width: 10, height: 36, rx: 2.5, fill: "var(--attn-f)", stroke: "var(--attn-b)", "stroke-width": 1.4 })]); }); });
    const na = dit(a, 0, 356, "En 32×32, 256 fois moins de paires qu’en 128×128.", "soft");
    // 2. le contexte : chaque token, vu par un encodeur, puis par deux
    titre(b, 2, "Deux text encoders"); const H = [72, 120], w = e ? 26 : 15, pas = w + 6, seg = [[], []], yb = 62; for (let i = 0; i < 6; i++) [0, 1].forEach(m => seg[m].push(el(b, "rect", { x: i * pas, y: m ? yb + H[0] + 4 : yb, width: w, height: H[m], rx: 2.5, fill: m ? "color-mix(in srgb,var(--cond-b) 42%,var(--cond-f))" : "var(--cond-f)", stroke: "var(--cond-b)", "stroke-width": 1.4 }))); const xl = 6 * pas + 6;
    const nb = [[yb + 30, "CLIP ViT‑L", "768"], [yb + H[0] + 58, "OpenCLIP", "ViT‑bigG, 1280"]].map(([y, t, u]) => { const g = G(b); dit(g, xl, y, t); dit(g, xl, y + 19, u, "soft"); return g; }), tk = dit(b, 0, yb + 218, "77 tokens", "ink"), nc = e ? dit(b, xl, yb + 178 + 40, "Chaque token\u00a0: 2048 valeurs.", "soft") : dit(b, 0, 356, "Chaque token\u00a0: 2048 valeurs.", "soft");
    // 3. une image de 800×1216, ramenée à 1024 de haut (donc 1556 de large), puis recadrée en 1024×1024 à partir de la colonne 400
    titre(c, 3, "Le cadrage en condition"); const h0 = e ? 160 : 132, l0 = (h0 * 1556) / 1024, yc = 44, q = (400 / 1024) * h0, gi = G(c); el(gi, "image", { x: 0, y: yc, width: r2(l0), height: h0, href: img("x"), preserveAspectRatio: "xMidYMin slice" }); el(gi, "rect", { x: 0, y: yc, width: r2(l0), height: h0, fill: "none", stroke: "var(--axis)", "stroke-width": 1.4 });
    const voileG = el(c, "rect", { y: yc, x: 0, height: h0, fill: "var(--surface)", "fill-opacity": .72 }), voileD = el(c, "rect", { y: yc, height: h0, fill: "var(--surface)", "fill-opacity": .72 }), fen = el(c, "rect", { y: yc, width: h0, height: h0, fill: "none", stroke: "var(--ink)", "stroke-width": 2.6 });
    const yl = yc + h0 + (e ? 32 : 30), L = [["taille d’origine", "800, 1216"], ["coin du recadrage", "0, 400"], ["taille visée", "1024, 1024"]].map(([t, v], i) => { const g = G(c); dit(g, 0, yl + i * (N + 9), t); dit(g, e ? 170 : 148, yl + i * (N + 9), `(${v})`, "ink", { "font-weight": i === 1 ? 700 : 400 }); return g; });
    const fc = fleche(c, [[8, yl + 2.55 * (N + 9)], [8, yl + 3.75 * (N + 9)]], "cond-b"), nd = dit(c, 24, yl + 3.35 * (N + 9), "ajoutés au timestep", "ink"), ne = dit(c, 0, e ? yl + 4.75 * (N + 9) : 356, "Le réseau sait ce qui a été coupé.", "soft");
    return p => {
      const u = (i, n, d, f) => entre(p, d + ((f - d) * i) / n, d + ((f - d) * (i + 1.6)) / n);
      voir(a, entre(p, 0, .04)); tetes.forEach((t, m) => voir(t, m ? entre(p, .12, .16) : 1)); res[0].forEach(r => voir(r, entre(p, .02, .07))); barres[0].forEach(([, r]) => voir(r, entre(p, .05, .1))); res[1].forEach(r => voir(r, entre(p, .13, .18))); barres[1].forEach(([, r], i) => voir(r, u(i, 12, .18, .36))); voir(na, entre(p, .36, .41));
      voir(b, entre(p, .41, .45)); seg[0].forEach(r => voir(r, entre(p, .43, .47))); voir(nb[0], entre(p, .44, .48)); seg[1].forEach((r, i) => voir(r, u(i, 6, .5, .58))); voir(nb[1], entre(p, .54, .59)); voir(tk, 1); voir(nc, entre(p, .59, .63));
      voir(c, entre(p, .63, .67)); const o = entre(p, .69, .73), x = q * entre(p, .73, .8); [fen, voileG, voileD].forEach(r => voir(r, o)); fen.setAttribute("x", r2(x)); voileG.setAttribute("width", r2(x)); voileD.setAttribute("x", r2(x + h0)); voileD.setAttribute("width", r2(l0 - x - h0));
      voir(L[0], entre(p, .67, .7)); voir(L[1], entre(p, .8, .84)); voir(L[2], entre(p, .84, .87)); voir(fc, entre(p, .88, .92)); voir(nd, entre(p, .88, .92)); voir(ne, entre(p, .94, .98));
    };
  });
}

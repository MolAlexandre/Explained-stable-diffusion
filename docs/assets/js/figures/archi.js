import { curseur, choix, reglages, lecture, toile, coul, rvb, melange2, police, animer, h, fr, bouton } from "./graphe.js";
import { alea } from "./monde.js";

const ent = new Intl.NumberFormat("fr-FR");

// Encodage sinusoïdal du timestep, dim 128 comme dans le repo
export function temps(cadre) {
  const D = 128, half = D / 2, f = Float64Array.from({ length: half }, (_, i) => Math.exp((-Math.log(10000) * i) / (half - 1)));
  const val = (t, i) => (i < half ? Math.sin(t * f[i]) : Math.cos(t * f[i - half])), proche = d => f.reduce((s, q) => s + Math.cos(d * q), 0) / half; let t = 300;
  const r = reglages(cadre); curseur(r, "t", { min: 0, max: 999, val: t }, v => { t = v; maj(); });
  cadre.append(h("h4", "", "Le time embedding\u00a0: 128 valeurs par timestep"));
  const d = toile(cadre, W => (W > 520 ? 3.4 : 1.9), (x, W, H) => {
    const w = 334, im = new ImageData(w, D), A = rvb("s1"), M = rvb("surface"), B = rvb("s2"), bas = H - 20, g = 8, C = W - 26 - g;
    for (let j = 0; j < D; j++) for (let k = 0; k < w; k++) { const v = val(k * 3, j), c = melange2(M, v < 0 ? A : B, Math.abs(v)); im.data.set([...c, 255], (j * w + k) * 4); }
    const c = document.createElement("canvas"); c.width = w; c.height = D; c.getContext("2d").putImageData(im, 0, 0);
    x.imageSmoothingEnabled = false; x.drawImage(c, 0, 0, C, bas);
    for (let j = 0; j < D; j++) { const v = val(t, j); x.fillStyle = `rgb(${melange2(M, v < 0 ? A : B, Math.abs(v))})`; x.fillRect(C + g, (j / D) * bas, 26, bas / D + .6); } // le code du pas choisi, à part
    const X = (t / 999) * C; x.strokeStyle = coul("ink"); x.lineWidth = 2; x.beginPath(); x.moveTo(X, 0); x.lineTo(X, bas); x.stroke();
    x.fillStyle = coul("soft"); police(x, 12); x.fillText("t = 0", 0, H - 4); x.textAlign = "right"; x.fillText("t = 999", C, H - 4); x.fillText("emb", W, H - 4); x.textAlign = "left";
  }, "", "Valeurs des 128 composantes du time embedding pour les mille timesteps");
  cadre.append(h("div", "legende", `<span><i style="background:var(--s1);border:0"></i>−1</span><span><i style="background:var(--s2);border:0"></i>+1</span><span>moitié haute\u00a0: sinus, moitié basse\u00a0: cosinus</span>`));
  const p = lecture(cadre);
  function maj() { d(); p.innerHTML = `La bande de droite est l’embedding de <b>t = ${t}</b>. Similarité cosinus avec le timestep voisin\u00a0: <b>${fr(proche(1))}</b>. À un écart de 10\u00a0: ${fr(Math.round(proche(10) * 100) / 100)}. À 500\u00a0: ${fr(Math.round(proche(500) * 100) / 100)}.`; } maj();
}


// VQ-VAE : le vecteur de l'encodeur est remplacé par son plus proche voisin
export function codebook(cadre) {
  const r = alea(12), C = Array.from({ length: 18 }, () => [.08 + .84 * r(), .1 + .8 * r()]); let e = [.46, .42], hist = 0;
  const proche = q => C.reduce((b, c, i) => { const d = (c[0] - q[0]) ** 2 * 3.2 + (c[1] - q[1]) ** 2; return d < b[1] ? [i, d] : b; }, [0, 9])[0];
  const R = reglages(cadre); bouton(R, "Un pas d’entraînement", () => { const k = proche(e), c = C[k], d = [c[0] - e[0], c[1] - e[1]]; C[k] = [c[0] - d[0] * .3, c[1] - d[1] * .3]; e = [e[0] + d[0] * .3 * .25, e[1] + d[1] * .3 * .25]; hist++; maj(); });
  let W1 = 1, H1 = 1;
  const d = toile(cadre, W => (W > 520 ? 2.6 : 1.35), (x, W, H) => {
    W1 = W; H1 = H; const k = proche(e), P = c => [c[0] * W, c[1] * H];
    const g = 4; for (let i = 0; i < W; i += g) for (let j = 0; j < H; j += g) if (proche([(i + g / 2) / W, (j + g / 2) / H]) === k) { x.fillStyle = coul("cond-f"); x.fillRect(i, j, g, g); }
    C.forEach((c, i) => { const [a, b] = P(c); x.fillStyle = i === k ? coul("cond") : coul("cond-b"); x.beginPath(); x.arc(a, b, i === k ? 9 : 6, 0, 7); x.fill(); });
    const [a, b] = P(e), [u, v] = P(C[k]); x.strokeStyle = coul("ink"); x.lineWidth = 2; x.setLineDash([5, 4]); x.beginPath(); x.moveTo(a, b); x.lineTo(u, v); x.stroke(); x.setLineDash([]);
    x.fillStyle = coul("s2"); x.beginPath(); x.arc(a, b, 9, 0, 7); x.fill(); x.strokeStyle = coul("surface"); x.lineWidth = 2; x.stroke();
    x.fillStyle = coul("ink"); police(x, 14, 600); const h = (t, X, Y, dy) => { x.textAlign = X > W - 130 ? "right" : "left"; x.fillText(t, X + (X > W - 130 ? -14 : 14), Y + dy); }; h("zₑ, sortie de l’encodeur", a, b, b < v ? -8 : 18); h("e" + String(k).replace(/\d/g, c => "₀₁₂₃₄₅₆₇₈₉"[c]) + ", choisi", u, v, b < v ? 18 : -8);
  });
  d.c.style.touchAction = "none"; d.c.style.cursor = "grab"; d.c.tabIndex = 0; d.c.setAttribute("role", "img"); d.c.setAttribute("aria-label", "Vecteur de l’encodeur à déplacer avec la souris ou les flèches");
  const bouge = v => { const b = d.c.getBoundingClientRect(); e = [Math.max(.02, Math.min(.98, (v.clientX - b.left) / b.width)), Math.max(.04, Math.min(.96, (v.clientY - b.top) / b.height))]; maj(); };
  d.c.addEventListener("pointerdown", v => { d.c.setPointerCapture(v.pointerId); bouge(v); }); d.c.addEventListener("pointermove", v => { if (v.buttons) bouge(v); });
  d.c.addEventListener("keydown", v => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[v.key]; if (m) { v.preventDefault(); e = [Math.max(.02, Math.min(.98, e[0] + m[0] * .02)), Math.max(.04, Math.min(.96, e[1] + m[1] * .03))]; maj(); } });
  const p = lecture(cadre); function maj() { d(); p.innerHTML = hist ? `Après ${hist} pas\u00a0: la perte de <b>codebook</b> déplace e vers zₑ, la perte de <b>commitment</b> (β = 0,25) déplace zₑ vers e, quatre fois moins.` : "Déplace le point orange. Toute la zone violette est quantifiée par <b>le même vecteur</b>\u00a0: le décodeur ne reçoit que lui."; } maj();
}

// DiT, tableau 4 de l'article : 12 modèles, 400 000 pas, ImageNet 256, sans guidance. [modèle, patch, Gflops, M params, FID]
const DIT = [["S", 8, .36, 33, 153.6], ["S", 4, 1.41, 33, 100.41], ["S", 2, 6.06, 33, 68.4], ["B", 8, 1.42, 131, 122.74], ["B", 4, 5.56, 130, 68.38], ["B", 2, 23.01, 130, 43.47], ["L", 8, 5.01, 459, 118.87], ["L", 4, 19.7, 458, 45.64], ["L", 2, 80.71, 458, 23.33], ["XL", 8, 7.39, 676, 106.41], ["XL", 4, 29.05, 675, 43.01], ["XL", 2, 118.64, 675, 19.47]];
// corrélation de Pearson entre le log d'une colonne (2 : calcul, 3 : paramètres) et la FID
const lien = k => { const x = DIT.map(d => Math.log(d[k])), y = DIT.map(d => d[4]), m = v => v.reduce((s, q) => s + q, 0) / v.length, a = m(x), b = m(y), S = (u, v) => u.reduce((s, q, i) => s + q * v[i], 0), p = x.map(v => v - a), q = y.map(v => v - b); return (S(p, q) / Math.sqrt(S(p, p) * S(q, q))).toFixed(2).replace(".", ",").replace("-", "−"); };
export function gflops(cadre) {
  const C = { 8: "var(--s1)", 4: "var(--s2)", 2: "var(--s3)" }, r = reglages(cadre); let axe = 2, part = 0, stop = () => {}; // part : 0 = rangés par calcul, 1 = rangés par paramètres
  choix(r, [[2, "Calcul (Gflops)"], [3, "Paramètres (millions)"]], 2, v => { if (v === axe) return; stop(); axe = v; const d = part; stop = animer(cadre, 700, u => { const e = u * u * (3 - 2 * u); part = d + (v - 2 - d) * e; dessin(); }); }, "Axe horizontal");
  const g = h("div", "graphe"), zone = h("div", "g-zone"), bulle = h("div", "g-bulle"); bulle.hidden = true; const titre = h("h4", "", "FID des douze modèles, plus bas = mieux");
  g.append(titre, h("div", "legende", [8, 4, 2].map(p => `<span><i class="point" style="background:${C[p]}"></i>patch ${p}×${p}</span>`).join("")), zone); zone.append(bulle); cadre.append(g);
  const p = lecture(cadre), t = h("details", "donnees", `<summary>Voir les valeurs</summary><table><thead><tr><th>Modèle</th><th>Gflops</th><th>Paramètres (M)</th><th>FID</th></tr></thead><tbody>${DIT.map(d => `<tr><td>${d[0]}/${d[1]}</td><td>${fr(d[2])}</td><td>${d[3]}</td><td>${d[4].toLocaleString("fr-FR")}</td></tr>`).join("")}</tbody></table>`); cadre.append(t);
  let svg, W = 0;
  function dessin() {
    W = Math.max(280, zone.clientWidth); const H = 340, m = { l: 40, r: 22, t: 26, b: 42 }, dom = axe === 2 ? [.25, 200] : [20, 1000], tk = axe === 2 ? [1, 10, 100] : [30, 100, 300, 1000];
    const L = W - m.l - m.r, X = v => m.l + (Math.log(v / dom[0]) / Math.log(dom[1] / dom[0])) * L, place = d => m.l + ((1 - part) * Math.log(d[2] / .25) / Math.log(800) + part * Math.log(d[3] / 20) / Math.log(50)) * L, Y = v => H - m.b - (v / 170) * (H - m.t - m.b); let s = "";
    for (const v of [0, 50, 100, 150]) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--${v ? "grid" : "axis"})"/><text x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
    for (const v of tk) s += `<text x="${X(v)}" y="${H - m.b + 18}" text-anchor="middle">${fr(v)}</text>`;
    s += `<text x="0" y="12">FID</text><text x="${W - m.r}" y="${H - 6}" text-anchor="end">${axe === 2 ? "Gflops par image" : "millions de paramètres"}, échelle log</text>`;
    DIT.forEach((d, i) => { const x = place(d), y = Y(d[4]), haut = part < .5 && ["S2", "L8", "B2", "L2"].includes(d[0] + d[1]), gauche = part < .5 && ["B4", "L4"].includes(d[0] + d[1]); s += `<circle cx="${x}" cy="${y}" r="6" fill="${C[d[1]]}" stroke="var(--surface)" stroke-width="2"/><text class="nom" x="${x + (haut ? 0 : gauche ? -10 : 10)}" y="${y + (haut ? -11 : 4)}"${haut ? ' text-anchor="middle"' : gauche ? ' text-anchor="end"' : ""}>${d[0]}</text><circle data-i="${i}" cx="${x}" cy="${y}" r="16" fill="transparent"/>`; });
    svg?.remove(); svg = h("div", "", `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="FID des douze modèles DiT">${s}</svg>`); zone.prepend(svg);
    p.innerHTML = axe === 2 ? `Corrélation entre la FID et le log du calcul\u00a0: <b>${lien(2)}</b>. Le lien n’est pas parfait\u00a0: vers 5 Gflops, B/4 est à 68 et L/8 à 119.` : `Mêmes points, corrélation <b>${lien(3)}</b>. Les trois XL ont la même taille, et une FID qui va de <b>106</b> à <b>19</b>.`;
  }
  zone.addEventListener("pointermove", e => { const i = e.target.dataset?.i; if (i == null) { bulle.hidden = true; return; } const d = DIT[i], b = zone.getBoundingClientRect(), x = e.clientX - b.left; bulle.innerHTML = `<b>DiT-${d[0]}/${d[1]}</b><span>FID<em>${d[4].toLocaleString("fr-FR")}</em></span><span>Gflops<em>${fr(d[2])}</em></span><span>Paramètres<em>${d[3]} M</em></span>`; bulle.hidden = false; bulle.style.left = (x + 170 > W ? x - bulle.offsetWidth - 14 : x + 14) + "px"; });
  zone.addEventListener("pointerleave", () => { bulle.hidden = true; });
  new ResizeObserver(() => requestAnimationFrame(() => { if (zone.clientWidth && Math.abs(zone.clientWidth - W) > 1) dessin(); })).observe(zone); dessin();
}

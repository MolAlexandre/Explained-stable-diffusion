import { choix, bouton, reglages, lecture, toile, coul, rvb, melange2, police, h } from "./graphe.js";

const ent = new Intl.NumberFormat("fr-FR"), un = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }), deux = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });

/* Le discriminateur de pix2pix : n convolutions 4×4 de pas 2, puis deux de pas 1, marge 1 partout.
   n = 3 est celui de Stable Diffusion et de stable_diffusion/autoencoder/discriminator.py. */
const juge = n => { const c = [1, ...Array.from({ length: n + 1 }, (_, i) => 64 * Math.min(8, 2 ** i)), 1]; return c.slice(1).map((sortie, i) => ({ k: 4, s: i < n ? 2 : 1, p: 1, entree: c[i], sortie, norme: i > 0 && i < c.length - 2 })); };
/** Champ réceptif r, écart e entre deux fenêtres, début d de la première (en pixels de l'image, négatif dans la marge). */
export const champ = L => L.reduce(({ r, e, d }, c) => ({ r: r + (c.k - 1) * e, e: e * c.s, d: d - c.p * e }), { r: 1, e: 1, d: 0 });
export const notes = (L, n) => L.reduce((m, c) => Math.floor((m + 2 * c.p - c.k) / c.s) + 1, n);
const poids = L => L.reduce((t, c) => t + c.k * c.k * c.entree * c.sortie + (c.norme ? 2 * c.sortie : c.sortie), 0);

// L'image des vignettes en 256×256, la même dont la montagne a été lissée, comme par un décodeur qui hésite, et le masque de la montagne (tools/vignettes.py).
const N = 256, pixels = nom => new Promise((ok, ko) => { const i = new Image(); i.onload = () => { const c = document.createElement("canvas"); c.width = c.height = N; const x = c.getContext("2d"); x.drawImage(i, 0, 0, N, N); ok(x.getImageData(0, 0, N, N).data); }; i.onerror = ko; i.src = new URL(`../../img/v-${nom}.webp`, import.meta.url); });
const [NET, FLOU, MONT] = await Promise.all(["x", "l", "n"].map(pixels));
const cumul = () => { const S = new Float64Array((N + 1) * (N + 1)); for (let j = 1; j <= N; j++) for (let i = 1, l = 0; i <= N; i++) { l += MONT[4 * ((j - 1) * N + i - 1)] > 127; S[j * (N + 1) + i] = S[(j - 1) * (N + 1) + i] + l; } return S; };
const reduire = (V, n) => { const f = N / n, R = new Uint8ClampedArray(4 * n * n).fill(255); for (let k = 0; k < n * n; k++) for (let c = 0; c < 3; c++) { let s = 0; for (let b = 0; b < f; b++) for (let a = 0; a < f; a++) s += V[4 * ((Math.floor(k / n) * f + b) * N + (k % n) * f + a) + c]; R[4 * k + c] = s / (f * f); } return R; };

export function patchganFenetre(cadre) {
  const S2 = cumul(), tailles = V => ({ 32: reduire(V, 32), 128: reduire(V, 128), 256: V }), images = tailles(NET), lisses = tailles(FLOU);
  let prof = 3, n = 256, coupe = false, lisse = true, sel = [18, 17], L, C, m, geo;
  const r = reglages(cadre), titre = (t, ...a) => { const d = h("div", "pg-choix"); d.append(h("span", "", t)); r.append(d); choix(d, ...a); };
  titre("Taille du patch", [[1, "16"], [2, "34"], [3, "70 px"]], prof, v => regler(v, n), "Champ réceptif d’un logit");
  titre("Image", [[32, "32"], [128, "128"], [256, "256 px"]], n, v => regler(prof, v), "Taille de l’image");
  titre("Modification", [["lisse", "montagne lissée"], ["coupe", "moitiés échangées"], ["rien", "aucune"]], "lisse", v => { coupe = v === "coupe"; lisse = v === "lisse"; maj(); }, "Modification de l’image");

  const borne = v => Math.max(0, Math.min(m - 1, Math.round(v))), debut = i => C.d + i * C.e;
  // Une fenêtre voit-elle les mêmes pixels qu'avant l'échange ? Oui si elle tient, en largeur, dans une seule moitié (le haut et le bas ne bougent pas).
  const intacte = i => { const a = debut(i), z = a + C.r; return (a >= 0 && z <= n / 2) || (a >= n / 2 && z <= n); };
  // Part lissée d'une fenêtre, comptée sur ses pixels dans l'image.
  const manque = (i, j) => { const f = N / n, B = k => [Math.max(0, debut(k)), Math.min(n, debut(k) + C.r)].map(v => Math.round(v * f)), [x0, x1] = B(i), [y0, y1] = B(j), T = N + 1, a = (x1 - x0) * (y1 - y0); return a > 0 ? (S2[y1 * T + x1] - S2[y0 * T + x1] - S2[y1 * T + x0] + S2[y0 * T + x0]) / a : 0; };
  function regler(p, t) {
    const vise = C ? sel.map(i => (debut(i) + C.r / 2) / n) : null; prof = p; n = t; L = juge(p); C = champ(L); m = notes(L, n);
    if (vise) sel = vise.map(v => borne((v * n - C.r / 2 - C.d) / C.e)); maj();
  }
  const peinture = document.createElement("canvas"), px = peinture.getContext("2d");
  const d = toile(cadre, W => (W > 520 ? 2.12 : 0.53), (x, W, H) => {
    const large = W > 520, S = large ? (W - 0.13 * W) / 2 : Math.min(W, (H - 62) / 2), h0 = 20, marge = 24, u = S / (n + 2 * marge), G = large ? [W - S, h0] : [(W - S) / 2, h0 + S + 26], I = large ? [0, h0] : [(W - S) / 2, h0], q = (S * n) / (n + 2 * marge) / m, o = S * marge / (n + 2 * marge);
    geo = { S, u, marge, I, G: [G[0] + o, G[1] + o], q };
    const A = (lisse ? lisses : images)[n], im = new ImageData(n, n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = 4 * (j * n + (coupe ? (i + n / 2) % n : i)); im.data.set(A.subarray(k, k + 4), 4 * (j * n + i)); }
    peinture.width = peinture.height = n; px.putImageData(im, 0, 0);
    // la marge de zéros, puis l'image
    x.fillStyle = coul("grid"); x.fillRect(I[0], I[1], S, S); x.imageSmoothingEnabled = n * u * devicePixelRatio < 2.5 * n && n > 32; x.drawImage(peinture, I[0] + marge * u, I[1] + marge * u, n * u, n * u);
    // les notes
    const e = q > 5 ? 1 : q > 3 ? 0.5 : 0, claire = coul("norm-f"), sombre = coul("soft");
    const c0 = rvb("norm-f"), c1 = rvb("ink");
    if (lisse) for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { x.fillStyle = `rgb(${melange2(c0, c1, 0.85 * manque(i, j)).map(Math.round)})`; x.fillRect(geo.G[0] + i * q + e / 2, geo.G[1] + j * q + e / 2, q - e + (e ? 0 : 0.4), q - e + (e ? 0 : 0.4)); }
    else for (let i = 0; i < m; i++) { x.fillStyle = coupe && !intacte(i) ? sombre : claire; if (e) for (let j = 0; j < m; j++) x.fillRect(geo.G[0] + i * q + e / 2, geo.G[1] + j * q + e / 2, q - e, q - e); else x.fillRect(geo.G[0] + i * q, geo.G[1], q + 0.4, q * m); }
    // la fenêtre, la note, et ce qui les relie
    const fx = I[0] + (debut(sel[0]) + marge) * u, fy = I[1] + (debut(sel[1]) + marge) * u, F = C.r * u, k = Math.max(q, 5), gx = geo.G[0] + (sel[0] + 0.5) * q - k / 2, gy = geo.G[1] + (sel[1] + 0.5) * q - k / 2;
    const liens = large ? [[fx + F, fy, gx, gy], [fx + F, fy + F, gx, gy + k]] : [[fx, fy + F, gx, gy], [fx + F, fy + F, gx + k, gy]];
    for (const [c, l] of [["surface", 4], ["ink", 1.2]]) { x.strokeStyle = coul(c); x.lineWidth = l; x.beginPath(); for (const [a, b, c2, d2] of liens) { x.moveTo(a, b); x.lineTo(c2, d2); } x.stroke(); x.lineWidth = l === 4 ? 5 : 2; x.strokeRect(fx, fy, F, F); x.strokeRect(gx, gy, k, k); }
    x.fillStyle = coul("soft"); police(x, 13.5); x.fillText(`image, ${n} × ${n}`, I[0], I[1] - 7); x.fillText(`logits, ${m} × ${m}`, large ? geo.G[0] : G[0], large ? G[1] - 7 : G[1] + o - 7);
  }, "pg-toile");
  const c = d.c; c.tabIndex = 0; c.setAttribute("role", "application"); c.setAttribute("aria-label", "Image et carte de logits du discriminateur. Les flèches déplacent le logit choisi.");
  const vers = v => { const b = c.getBoundingClientRect(), X = v.clientX - b.left, Y = v.clientY - b.top, { I, G, S, u, marge, q } = geo, dansNotes = G[0] - 14 <= X && G[1] - 14 <= Y; sel = dansNotes ? [borne((X - G[0]) / q - 0.5), borne((Y - G[1]) / q - 0.5)] : [borne(((X - I[0]) / u - marge - C.r / 2 - C.d) / C.e), borne(((Y - I[1]) / u - marge - C.r / 2 - C.d) / C.e)]; maj(); };
  c.addEventListener("pointerdown", v => { c.setPointerCapture(v.pointerId); vers(v); }); c.addEventListener("pointermove", v => { if (v.buttons) vers(v); });
  c.addEventListener("keydown", v => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[v.key]; if (!k) return; v.preventDefault(); const saut = v.shiftKey ? 5 : 1; sel = sel.map((s, i) => borne(s + k[i] * saut)); maj(); });
  const leg = h("div", "legende", `<span><i style="background:var(--norm-f);border:0"></i>patch dont les pixels sont les mêmes qu’avant l’échange</span><span><i style="background:var(--soft);border:0"></i>patch qui contient la jonction ou un bord déplacé</span>`); cadre.append(leg);
  const leg2 = h("div", "legende", `<span><i style="background:var(--norm-f);border:0"></i>texture présente</span><span><i style="background:var(--ink);border:0"></i>texture manquante</span>`); cadre.append(leg2);
  const p = lecture(cadre);
  function maj() {
    d(); leg.hidden = !coupe; leg2.hidden = !lisse;
    const dans = i => Math.max(0, Math.min(n, debut(i) + C.r) - Math.max(0, debut(i))), vu = dans(sel[0]) * dans(sel[1]), hors = 1 - vu / C.r ** 2, part = vu / (n * n);
    let ok = 0; for (let i = 0; i < m; i++) ok += intacte(i);
    const qui = `Discriminateur à <b>${L.length} convolutions</b>${prof === 3 ? ", celui de mon repo et de Stable Diffusion" : ""}, ${deux.format(poids(L) / 1e6)} M de poids quelle que soit l’image. `;
    p.innerHTML = coupe
      ? `La composition est fausse, mais <b>${ok ? un.format((100 * ok) / m) + " %" : "aucun"}</b> des ${ent.format(m * m)} patchs ${ok ? "contiennent exactement les mêmes pixels qu’avant : leurs logits ne changent pas. " : "ne contient les mêmes pixels qu’avant : chacun inclut la jonction ou un bord. "}` + (ok ? prof === 1 ? "Avec un patch aussi petit, le discriminateur n’évalue que la <b>texture</b>." : "Seuls les autres peuvent détecter la <b>jonction</b>." : "Ce discriminateur évalue la <b>composition</b>.")
      : qui + `Il rend <b>${m} × ${m} = ${ent.format(m * m)} logits</b>. Chacun ne dépend que d’un patch de <b>${C.r} × ${C.r} pixels</b>, un tous les ${C.e} pixels. Celui-ci couvre ${part > 0.9995 ? "<b>toute l’image</b>" : `<b>${un.format(100 * part)} %</b> de l’image`}` + (hors > 0.001 ? `, et ${un.format(100 * hors)} % du patch est hors de l’image, où les convolutions lisent des zéros (padding).` : ".") + (C.r > n ? " Le discriminateur évalue donc l’image entière." : "") + (lisse ? ` <b>${un.format(100 * manque(...sel))} %</b> de ce patch est lissé.` : "");
  }
  regler(prof, n);
}

const st = document.createElement("style");
st.textContent = `.pg-choix{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 12px}.pg-choix .choix{gap:0 14px}.fig .pg-toile{cursor:crosshair;touch-action:pan-y}`;
document.head.append(st);

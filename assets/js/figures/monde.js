// Maths partagées : schedules, débruiteur optimal exact sur un mélange de gaussiennes, échantillonneurs.
const T = 1000;
export const alea = g => () => { g |= 0; g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const normale = r => { let s = null; return () => { if (s !== null) { const v = s; s = null; return v; } const u = Math.sqrt(-2 * Math.log(1 - r())), a = 2 * Math.PI * r(); s = u * Math.sin(a); return u * Math.cos(a); }; };

const cumul = b => { const a = new Float64Array(T); let p = 1; b.forEach((v, i) => { p *= 1 - v; a[i] = p; }); return a; };
const plage = f => Float64Array.from({ length: T }, (_, i) => f(i / (T - 1), i));
export const betas = {
  constant: plage(() => 0.01),
  lineaire: plage(u => 1e-4 + u * (0.02 - 1e-4)),
  sd: plage(u => (Math.sqrt(0.00085) + u * (Math.sqrt(0.012) - Math.sqrt(0.00085))) ** 2),
  cosinus: (() => { const f = t => Math.cos(((t / T + 0.008) / 1.008) * Math.PI / 2) ** 2; return plage((_, i) => Math.min(0.999, 1 - f(i + 1) / f(i))); })(),
};
export const abar = Object.fromEntries(Object.entries(betas).map(([k, b]) => [k, cumul(b)]));
/** ᾱ_t du schedule linéaire, avec ᾱ_0 = 1. */
export const A = t => (t < 1 ? 1 : abar.lineaire[Math.min(999, Math.round(t) - 1)]);
/** Le bruit est posé sur l'image avec l'opacité o. Au contraste près, c'est x_t = √ᾱ x_0 + √(1−ᾱ) ε : o/(1−o) = √((1−ᾱ)/ᾱ) / 0,6, car l'image de bruit a un écart-type de 0,3 et x_0 va de −1 à 1. */
export const dose = R => R / 0.6 / (1 + R / 0.6), voile = t => dose(Math.sqrt((1 - A(t)) / A(t)));

// Données : mélange de gaussiennes isotropes { p, x, y, s, c }
export const melange = {
  spirale: Array.from({ length: 26 }, (_, i) => { const a = 0.9 + i * 0.27, r = 0.28 + i * 0.058; return { p: 1 / 26, x: r * Math.cos(a), y: r * Math.sin(a), s: 0.055, c: 0 }; }),
  classes: [
    ...Array.from({ length: 7 }, (_, i) => { const a = Math.PI * (0.12 + i * 0.127); return { p: 0.5 / 7, x: 1.05 * Math.cos(a) - 0.3, y: 1.05 * Math.sin(a) - 0.45, s: 0.2, c: 0 }; }),
    ...Array.from({ length: 7 }, (_, i) => { const a = Math.PI * (1.12 + i * 0.127); return { p: 0.5 / 7, x: 1.05 * Math.cos(a) + 0.3, y: 1.05 * Math.sin(a) + 0.45, s: 0.2, c: 1 }; }),
  ],
};
export function tirer(M, n, g = 1) {
  const r = alea(g), z = normale(r), o = new Float64Array(2 * n);
  for (let i = 0; i < n; i++) { let u = r(), k = 0; while (k < M.length - 1 && (u -= M[k].p) > 0) k++; o[2 * i] = M[k].x + M[k].s * z(); o[2 * i + 1] = M[k].y + M[k].s * z(); }
  return o;
}
// ε*(x,t) = E[ε | x_t] : ce que prédirait un réseau parfait
const pose = (M, ab) => { const a = Math.sqrt(ab), v0 = 1 - ab, V = M.map(m => ab * m.s * m.s + v0); return { ab, sv: Math.sqrt(v0), V, X: M.map(m => a * m.x), Y: M.map(m => a * m.y), C: M.map((m, i) => Math.log(m.p) - Math.log(V[i])), L: M.map(() => 0) }; };
const poses = new WeakMap(); // ce qui ne dépend que de t, gardé d'un point à l'autre
export function epsEtoile(M, x, y, ab, out) {
  let q = poses.get(M); if (q?.ab !== ab) poses.set(M, (q = pose(M, ab)));
  const { X, Y, V, C, L, sv } = q, n = V.length; let best = -Infinity, W = 0, ex = 0, ey = 0;
  for (let i = 0; i < n; i++) { const dx = x - X[i], dy = y - Y[i], l = C[i] - (dx * dx + dy * dy) / (2 * V[i]); L[i] = l; if (l > best) best = l; }
  for (let i = 0; i < n; i++) { const d = L[i] - best; if (d < -28) continue; const w = Math.exp(d); if (w < 1e-12) continue; W += w; ex += (w * sv * (x - X[i])) / V[i]; ey += (w * sv * (y - Y[i])) / V[i]; }
  out[0] = ex / W; out[1] = ey / W; return out;
}

const sousSuite = n => Array.from({ length: n }, (_, i) => Math.round(((i + 1) * T) / n) - 1); // indices croissants, dernier = T-1
// Un seul échantillonneur : η=0 → DDIM, η=1 → DDPM
export function echantillonner({ eps, n, pas, eta, graine = 7 }) {
  const A = abar.lineaire, tau = sousSuite(pas), z = normale(alea(graine)), X = Float64Array.from({ length: 2 * n }, () => z()), bruit = normale(alea(graine + 99)), e = [0, 0];
  for (let k = pas - 1; k >= 0; k--) {
    const at = A[tau[k]], ap = k ? A[tau[k - 1]] : 1, sig = k ? eta * Math.sqrt(((1 - ap) / (1 - at)) * (1 - at / ap)) : 0;
    const d = Math.sqrt(Math.max(0, 1 - ap - sig * sig)), ra = Math.sqrt(at), rb = Math.sqrt(1 - at), rp = Math.sqrt(ap);
    for (let i = 0; i < n; i++) {
      const x = X[2 * i], y = X[2 * i + 1]; eps(x, y, at, e);
      X[2 * i] = (rp * (x - rb * e[0])) / ra + d * e[0] + (sig ? sig * bruit() : 0);
      X[2 * i + 1] = (rp * (y - rb * e[1])) / ra + d * e[1] + (sig ? sig * bruit() : 0);
    }
  }
  return X;
}

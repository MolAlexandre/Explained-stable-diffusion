// L'image de fond, à un niveau de bruit t entre 0 (nette) et 1000 (bruit pur) :
//   x_t = √(1−σ_t²) · x_0 + σ_t · ε, avec σ_t = (t/1000)^2,4, sur les trois canaux de couleur.
//   Le bruit ε est tiré une fois et ne change plus : quand t descend, on suit le chemin de DDIM pour un modèle parfait qui n'aurait vu que cette image.
//   Ce schedule n'est pas celui de DDPM. Il fait gagner le signal tôt : à t = 650 (350 pas depuis le bruit), σ = 0,36 et l'image est formée ;
//   le reste du trajet n'enlève plus que le grain.
// Usage : <canvas class="bruit" data-t="430" data-depuis="560" data-duree="1200" aria-hidden="true"></canvas>, peint tout seul.
//   Dans le même parent, [data-bruit-t] reçoit la valeur de t, input[type=range][data-bruit-regle] la commande, [data-bruit-rejouer] relance.
// Le paysage est calculé (tools/relief.py), pas photographié. Il a deux versions, jour et nuit, choisies selon le papier.
const T = 1000;
export const sigma = t => (Math.min(T, Math.max(0, t)) / T) ** 2.4;

const NB = 1 << 19; let eps;
const tirer = () => { // des gaussiennes de graine fixe, lues dans la table inverse de leur fonction de répartition : dix fois plus vite que Box et Muller
  const table = new Uint8Array(65536), p = Array.from({ length: 256 }, (_, l) => Math.exp(-(((l - 127.5) / 32) ** 2) / 2)), S = p.reduce((a, b) => a + b); // un écart-type vaut 32 niveaux, soit ±4 écarts-types
  for (let l = 0, c = 0, i = 0; l < 256; l++) { c += p[l]; const n = Math.round((c / S) * 65536); while (i < n) table[i++] = l; }
  let s = 20201219; eps = new Uint8Array(NB); for (let i = 0; i < NB; i += 2) { s = (s + 0x6d2b79f5) | 0; let r = Math.imul(s ^ (s >>> 15), 1 | s); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; r ^= r >>> 14; eps[i] = table[r & 65535]; eps[i + 1] = table[r >>> 16]; }
};
const calme = matchMedia("(prefers-reduced-motion:reduce)");
const images = {}, chercher = async nom => { for (let n = 0; ; n++) try { const r = await fetch(new URL(`../img/${nom}.webp${n ? "?r=" + n : ""}`, import.meta.url)); if (!r.ok) throw new Error(nom); return await r.blob(); } catch (e) { if (n > 2) { images[nom] = null; throw e; } await new Promise(r => setTimeout(r, 400 * (n + 1))); } };
const charger = async nom => createImageBitmap(await (images[nom] ||= chercher(nom))); // décodée hors du fil principal, à chaque recadrage : on ne garde que le fichier
const rvb = c => { const x = document.createElement("canvas").getContext("2d"); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return x.getImageData(0, 0, 1, 1).data; };
const SOMBRE = { m: [48, 59, 68], e: 72 }, CLAIR = { m: [176, 180, 178], e: 84 }; // la couleur moyenne autour de laquelle l'image est centrée, et l'écart-type du bruit

// Le calcul se fait sur la carte graphique, à la résolution de l'écran : une texture pour x_0, une pour ε.
const SOMMETS = "attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }";
const POINTS = `precision highp float; uniform sampler2D x0, eps; uniform vec2 taille; uniform vec3 m; uniform float a, s, grain;
float n(vec2 q){ return (texture2D(eps, (q + .5) / vec2(1024., 512.)).r * 255. - 127.5) / 32.; }
void main(){ vec2 c = vec2(gl_FragCoord.x, taille.y - gl_FragCoord.y), q = floor(c / grain);
  vec3 b = .8 * n(q) + .6 * vec3(n(q + vec2(281., 102.)), n(q + vec2(481., 219.)), n(q + vec2(145., 342.))); // un bruit en partie commun aux trois canaux : coloré, sans être criard
  gl_FragColor = vec4(m + a * (texture2D(x0, c / taille).rgb - m) + s * b, 1.); }`;
const monter = gl => {
  const P = gl.createProgram(); for (const [g, c] of [[gl.VERTEX_SHADER, SOMMETS], [gl.FRAGMENT_SHADER, POINTS]]) { const o = gl.createShader(g); gl.shaderSource(o, c); gl.compileShader(o); gl.attachShader(P, o); }
  gl.linkProgram(P); gl.useProgram(P); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const p = gl.getAttribLocation(P, "p"); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  const texture = (i, bord) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [q, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, bord], [gl.TEXTURE_WRAP_T, bord]]) gl.texParameteri(gl.TEXTURE_2D, q, v); };
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); texture(1, gl.REPEAT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 1024, 512, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, eps); texture(0, gl.CLAMP_TO_EDGE);
  const u = Object.fromEntries(["x0", "eps", "taille", "m", "a", "s", "grain"].map(n => [n, gl.getUniformLocation(P, n)])); gl.uniform1i(u.x0, 0); gl.uniform1i(u.eps, 1); return u;
};

export function bruit(toile, { t = +toile.dataset.t || 0, depuis = +(toile.dataset.depuis ?? t), duree = +(toile.dataset.duree || 1200) } = {}) {
  const hote = toile.parentElement, dit = hote.querySelector("[data-bruit-t]"), regle = hote.querySelector("[data-bruit-regle]"), gl = toile.getContext("webgl", { alpha: false, antialias: false }), simple = gl ? null : toile.getContext("2d");
  const cadre2 = document.createElement("canvas"), ctx = cadre2.getContext("2d"); let u, L, H, nuit, ici = calme.matches ? t : depuis, cadre = 0, vu = true; // cadre2 : x_0, l'image recadrée à la résolution de l'écran
  if (!eps) tirer();
  if (gl) { u = monter(gl); toile.addEventListener("webglcontextlost", e => e.preventDefault()); toile.addEventListener("webglcontextrestored", () => { u = monter(gl); L = 0; recadrer(); }); }
  const peindre = () => {
    if (!L) return; const S = sigma(ici), { m, e } = nuit ? SOMBRE : CLAIR;
    if (gl) { gl.viewport(0, 0, L, H); gl.uniform2f(u.taille, L, H); gl.uniform1f(u.grain, Math.max(1, Math.round(L / toile.clientWidth)) * +(toile.dataset.grain || 1)); gl.uniform3f(u.m, m[0] / 255, m[1] / 255, m[2] / 255); gl.uniform1f(u.a, Math.sqrt(1 - S * S)); gl.uniform1f(u.s, (S * e) / 255); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    else simple.drawImage(cadre2, 0, 0); // sans carte graphique : l'image nette, sans animation
    if (dit) dit.textContent = Math.round(ici); if (regle && document.activeElement !== regle) regle.value = Math.round(ici);
  };
  const cadrer = async () => { // data-zone : les sommets se calent sur la marge basse de cet élément, laissée libre par le texte. data-bande : l'image étroite des pages, posée en haut
    const papier = getComputedStyle(toile).getPropertyValue("--paper").trim() || "#edf1ec", n = rvb(papier)[0] < 128, im = await charger(("bande" in toile.dataset ? "bande-" : "fond-") + (n ? "sombre" : "clair"));
    const d = Math.min(2, devicePixelRatio || 1, 3840 / (toile.clientWidth || 1)), l = Math.round(toile.clientWidth * d), h = Math.round(toile.clientHeight * d); if (!l || !h || (l === L && h === H && n === nuit)) return im.close();
    toile.width = cadre2.width = L = l; toile.height = cadre2.height = H = h; nuit = n; const vue = toile.dataset.zone ? parseFloat(getComputedStyle(hote.querySelector(toile.dataset.zone)).paddingBottom) * d : 0;
    const k = Math.max(l / im.width, vue ? (1.32 * vue) / im.height : h / im.height), w = im.width * k, g = im.height * k;
    ctx.fillStyle = papier; ctx.fillRect(0, 0, l, h); ctx.imageSmoothingQuality = "high";
    ctx.drawImage(im, (l - w) * (+(toile.dataset.x ?? 0.5)), vue ? h - vue - 0.15 * g : "bande" in toile.dataset ? 0 : h - g, w, g); im.close();
    if (gl) { gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, cadre2); cadre2.width = 0; } // la texture suffit
    peindre();
  };
  const aller = (but, ms = 900) => new Promise(fini => {
    cancelAnimationFrame(cadre); but = Math.min(T, Math.max(0, but)); const de = ici;
    if (calme.matches || ms <= 0 || de === but) { ici = but; peindre(); return fini(); }
    let t0; const pas = n => { t0 ??= n; const p = vu ? Math.min(1, (n - t0) / ms) : 1, q = 1 - (1 - p) ** 1.5; ici = de + (but - de) * q; peindre(); if (p < 1) cadre = requestAnimationFrame(pas); else fini(); };
    cadre = requestAnimationFrame(pas);
  });
  const recadrer = () => cadrer().catch(() => {}); // sans image, il reste le papier
  addEventListener("themechange", recadrer); matchMedia("(prefers-color-scheme:dark)").addEventListener("change", recadrer);
  const pret = cadrer().then(() => { toile.classList.add("pret"); if (ici !== t) aller(t, duree); }).catch(() => {});
  new ResizeObserver(recadrer).observe(toile); new IntersectionObserver(e => { vu = e.at(-1).isIntersecting; }).observe(toile); // hors de l'écran, l'animation va droit à sa fin
  regle?.addEventListener("input", () => { cancelAnimationFrame(cadre); ici = +regle.value; peindre(); });
  hote.querySelector("[data-bruit-rejouer]")?.addEventListener("click", () => { cancelAnimationFrame(cadre); ici = T; peindre(); aller(t, duree); });
  return { aller, pret, get t() { return ici; } };
}
// Sur l'accueil, l'image est le sujet : elle part tout de suite. Dans une page, le bandeau est un décor : il attend que le texte et la première figure soient là.
const tous = () => document.querySelectorAll("canvas.bruit").forEach(c => bruit(c));
if (document.body.classList.contains("accueil")) tous(); else if (window.requestIdleCallback) requestIdleCallback(tous, { timeout: 2500 }); else setTimeout(tous, 600);

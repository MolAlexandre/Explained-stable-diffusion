const T = "dit/DiT.py", B = "dit/dit_block.py", P = "dit/patch_embedding.py";
export const dit = {
  id: "dit", title: "Diffusion Transformer", w: 1140, h: 380,
  nodes: {
    z: ["data", 60, 110, 84, 50, "z_t", "4×8×8", { info: { o: "B×4×8×8", r: "Latent bruité issu du VAE." } }],
    p: ["conv", 192, 110, 124, 60, "Patchify", "Conv p×p, pas p", { to: "patchify", info: { i: "4×8×8", o: "64×256", r: "Découpe le latent en patchs et projette chacun en un token de dimension D = 256.", c: P + "#36-76" } }],
    a: ["op", 300, 110, 32, 32, "+", "", { info: { c: T + "#52-53", r: "L’attention est équivariante par permutation : sans cet ajout, la position des patchs serait perdue." } }],
    pe: ["cond", 300, 35, 170, 38, "position sin-cos 2D", "", { fs: 13, info: { c: P + "#5-33", r: "Fixe, non apprise : une moitié des dimensions code la ligne du patch, l’autre sa colonne.", o: "1×64×256" } }],
    b: ["attn", 500, 110, 250, 96, "DiTBlock", "4 blocs · 256 dim · 8 têtes", { stack: 3, to: "ditblock", info: { i: "64×256", o: "64×256", r: "La forme N×D reste constante : ni changement de résolution, ni skip connection. Le calcul se règle par la profondeur, la dimension D et la taille des patchs.", c: T + "#37-40" } }],
    f: ["lin", 745, 110, 140, 60, "Couche finale", "adaLN · Linear", { to: "ditfinal", info: { i: "64×256", o: "64×(p·p·4)", r: "Chaque token est projeté vers les p·p·4 valeurs de son patch.", c: P + "#101-116" } }],
    u: ["norm", 900, 110, 110, 60, "Unpatchify", "", { info: { i: "64×4", o: "4×8×8", r: "Replace les patchs dans la grille : on retrouve la forme du latent.", c: P + "#119-134" } }],
    e: ["data", 1050, 110, 84, 50, "ε̂", "4×8×8", { info: { o: "B×4×8×8", r: "Le bruit prédit, de même forme que le latent." } }],
    t: ["cond", 60, 240, 70, 40, "t", ""], te: ["cond", 200, 240, 140, 52, "Sinusoïdes · MLP", "→ 256", { info: { c: "dit/time_embedding.py#29-43", r: "Le même encodage que dans le U-Net, suivi d’un MLP." } }],
    y: ["cond", 60, 325, 70, 40, "y", "", { info: { r: "La classe, masquée 10 % du temps pour le CFG." } }], ye: ["cond", 200, 325, 140, 52, "Embedding", "10 × 256", { info: { c: T + "#34-35", r: "Un vecteur appris par classe." } }],
    s: ["op", 330, 240, 32, 32, "+", "", { info: { c: T + "#45-50", r: "Les embeddings du timestep et de la classe sont additionnés." } }],
    c: ["cond", 500, 240, 110, 46, "c", "256", { info: { o: "B×256", r: "Le vecteur de condition. Il n’entre pas dans la séquence : il module les normalisations de chaque bloc." } }],
  },
  edges: ["z>p", "p>a", { p: "pe>a", k: "cond" }, "a>b", "b>f", "f>u", "u>e", { p: "t>te", k: "cond" }, { p: "te>s", k: "cond" }, { p: "y>ye", k: "cond" }, { p: "ye:r>s:b", k: "cond" }, { p: "s>c", k: "cond" }, { p: "c>b", k: "cond" }, { p: "c:r>f:b", k: "cond" }],
};
export const patchify = {
  id: "patchify", title: "Patchify", w: 860, h: 130,
  nodes: {
    z: ["data", 60, 64, 90, 50, "z_t", "4×8×8", { info: { o: "B×4×8×8", r: "Le latent bruité." } }],
    c: ["conv", 230, 64, 150, 58, "Conv p×p", "pas p, 4 → 256", { info: { c: P + "#60-65", r: "Noyau et pas égaux : les patchs ne se recouvrent pas. C’est la même couche linéaire appliquée à chacun.", o: "256×8×8 pour p = 1" } }],
    f: ["norm", 410, 64, 130, 58, "Aplatir", "256×64", { info: { c: P + "#70", r: "La grille de patchs devient une séquence." } }],
    t: ["norm", 580, 64, 130, 58, "Transposer", "64×256", { info: { c: P + "#71", r: "Format attendu par l’attention : (N, D)." } }],
    o: ["data", 760, 64, 110, 50, "tokens", "N×D = 64×256", { info: { m: "N=\\frac{H}{p}\\cdot\\frac{W}{p}", r: "Diviser p par deux multiplie N par quatre." } }],
  },
  edges: ["z>c", "c>f", "f>t", "t>o"],
};
const ditB = (o = {}) => ({
  x: ["data", 60, 90, 76, 46, "h", "N×D", { info: { o: "B×N×D", r: "Les tokens." } }],
  n1: ["norm", 165, 90, 74, 48, "LN", "sans γ, β", { info: { c: B + "#8", r: "LayerNorm sans échelle ni décalage appris (elementwise_affine=False) : ils sont prédits à partir de c." } }],
  m1: ["cond", 268, 90, 92, 48, "×(1+γ_1)", "+ β_1", { info: { c: B + "#31", m: "\\tilde h=(1+\\gamma_1)\\,\\mathrm{LN}(h)+\\beta_1", r: "L’échelle et le décalage prédits, un par dimension, identiques pour tous les tokens." } }],
  at: ["attn", 390, 90, 116, 56, "Self-attn", "multi-têtes", { info: { c: B + "#32", r: "Self-attention entre les N tokens, quelle que soit leur distance.", m: "O(N^2D)" } }],
  g1: ["zero", 500, 90, 64, 44, "×α_1", "", { info: { c: B + "#33", r: "La porte, nulle à l’initialisation : la branche est annulée et le bloc est l’identité.", m: "\\alpha_1=0\\ \\text{à l’initialisation}" } }],
  a1: ["op", 575, 90, 30, 30, "+", "", { info: { c: B + "#33", r: "Connexion résiduelle." } }],
  n2: ["norm", 655, 90, 60, 48, "LN", ""],
  m2: ["cond", 750, 90, 92, 48, "×(1+γ_2)", "+ β_2", { info: { c: B + "#35", r: "Seconde modulation." } }],
  ml: ["lin", 865, 90, 100, 56, "MLP", "D → 4D → D", { info: { c: B + "#13-17", r: "Linear, GELU, Linear, appliqués à chaque token séparément." } }],
  g2: ["zero", 965, 90, 64, 44, "×α_2", "", { info: { c: B + "#37", r: "Seconde porte, elle aussi nulle à l’initialisation." } }],
  a2: ["op", 1035, 90, 30, 30, "+"], y: ["data", 1105, 90, 60, 46, "h'", "N×D"],
});
export const ditblock = {
  id: "ditblock", title: "DiTBlock avec adaLN-Zero", w: 1150, h: 300,
  nodes: { ...ditB(),
    c: ["cond", 60, 240, 76, 46, "c", "D", { info: { r: "La somme des embeddings du timestep et de la classe." } }],
    ad: ["lin", 230, 240, 180, 56, "SiLU · Linear", "D → 6D, init. à 0", { info: { c: B + "#19-25", r: "Prédit les six vecteurs de modulation. Poids et biais sont initialisés à zéro : γ = β = α = 0.", m: "(\\gamma_1,\\beta_1,\\alpha_1,\\gamma_2,\\beta_2,\\alpha_2)=W\\,\\mathrm{SiLU}(c)" } }],
  },
  edges: ["x>n1", "n1>m1", "m1>at", "at>g1", "g1>a1", "a1>n2", "n2>m2", "m2>ml", "ml>g2", "g2>a2", "a2>y",
    { p: "x:t>a1:t", via: [[null, 28], [575, null]], k: "skip" }, { p: "a1:t+8>a2:t", via: [[null, 28], [1035, null]], k: "skip" },
    { p: "c>ad", k: "cond" }, { p: "ad:t+38>m1:b", k: "cond" }, { p: "ad:r>g1:b", k: "cond" }, { p: "ad:r>m2:b", k: "cond" }, { p: "ad:r>g2:b", k: "cond" }],
};
export const ditfinal = {
  id: "ditfinal", title: "Couche finale", w: 900, h: 220,
  nodes: {
    x: ["data", 60, 70, 84, 46, "tokens", "N×D"], n: ["norm", 185, 70, 80, 48, "LN", ""],
    m: ["cond", 310, 70, 100, 48, "×(1+γ) + β", "", { fs: 13, info: { c: P + "#116-117", r: "Une dernière LayerNorm, modulée par c." } }],
    l: ["zero", 470, 70, 150, 56, "Linear", "D → p·p·4, init. à 0", { info: { c: P + "#102-112", r: "Initialisée à zéro : la première prédiction est ε̂ = 0, l’espérance du bruit." } }],
    r: ["norm", 650, 70, 140, 56, "Unpatchify", "view · permute", { info: { c: P + "#119-134", r: "De (B, Gh, Gw, p, p, C) vers (B, C, H, W), par permutation des axes." } }],
    o: ["data", 810, 70, 100, 46, "ε̂", "4×8×8"],
    c: ["cond", 60, 175, 84, 42, "c", ""], a: ["lin", 230, 175, 160, 48, "SiLU · Linear", "D → 2D", { info: { c: P + "#104-107", r: "Seulement γ et β : pas de porte ici." } }],
  },
  edges: ["x>n", "n>m", "m>l", "l>r", "r>o", { p: "c>a", k: "cond" }, { p: "a:r>m:b", k: "cond" }],
};

// Le même bloc quatre fois : seul le trajet de la condition change
const variantes = () => {
  const N = {}, E = [], Y = [92, 282, 472, 662];
  const ligne = (i, L) => { let av = null; for (const [id, ...n] of L) { const k = id + i; N[k] = [n[0], n[1], Y[i], ...n.slice(2)]; if (av) E.push(`${av}>${k}`); av = k; } };
  const saut = (i, a, b, xb) => E.push({ p: `${a}${i}:t>${b}${i}:t`, via: [[null, Y[i] - 44], [xb, null]], k: "skip" });
  const op = (id, x) => [id, "op", x, 30, 30, "+"], ln = (id, x) => [id, "norm", x, 50, 44, "LN", ""];
  // in-context
  ligne(0, [["x", "data", 60, 84, 46, "x", "N tokens"], ["k", "op", 170, 34, 34, "‖", "", { neuf: false, info: { r: "Deux tokens sont ajoutés à la séquence : l’un pour le timestep, l’autre pour la classe.", o: "(N+2)×D" } }], ln("a", 255), ["at", "attn", 385, 130, 52, "Self-attn", "N + 2 tokens", { info: { r: "Le bloc est celui d’un ViT. Les tokens d’image lisent la condition par la self-attention." } }], op("p", 505), ln("b", 640), ["m", "lin", 770, 110, 52, "MLP", ""], op("q", 880), ["y", "data", 1020, 130, 46, "x'", "on retire t et y à la fin"]]);
  N.c0 = ["cond", 170, Y[0] + 72, 110, 34, "[ t ; y ]", ""]; E.push({ p: "c0>k0", k: "cond" }); saut(0, "k", "p", 505); saut(0, "p", "q", 880);
  // cross-attention
  ligne(1, [["x", "data", 60, 84, 46, "x", "N tokens"], ln("a", 160), ["at", "attn", 275, 110, 52, "Self-attn", ""], op("p", 375), ln("e", 455), ["ca", "attn", 580, 120, 52, "Cross-attn", "x ← [ t ; y ]", { info: { r: "Une couche d’attention de plus par bloc, environ 15 % de calcul supplémentaire." } }], op("r", 690), ln("b", 765), ["m", "lin", 865, 90, 52, "MLP", ""], op("q", 955), ["y", "data", 1045, 84, 46, "x'", ""]]);
  N.c1 = ["cond", 580, Y[1] + 72, 110, 34, "[ t ; y ]", ""]; E.push({ p: "c1>ca1", k: "cond", l: "K, V" }); saut(1, "x", "p", 375); saut(1, "p", "r", 690); saut(1, "r", "q", 955);
  // adaLN et adaLN-Zero
  for (const [i, z] of [[2, false], [3, true]]) {
    ligne(i, [["x", "data", 60, 84, 46, "x", "N tokens"], ["a", "cond", 200, 110, 48, "LN modulée", "γ_1, β_1"], ["at", "attn", 340, 110, 52, "Self-attn", ""], ...(z ? [["g", "zero", 445, 60, 40, "×α_1", "", { info: { r: "Nulle à l’initialisation : la branche est annulée et le bloc est l’identité." } }]] : []), op("p", 520), ["b", "cond", 660, 110, 48, "LN modulée", "γ_2, β_2"], ["m", "lin", 790, 90, 52, "MLP", ""], ...(z ? [["h", "zero", 880, 60, 40, "×α_2", ""]] : []), op("q", 955), ["y", "data", 1045, 84, 46, "x'", ""]]);
    N["c" + i] = ["cond", 60, Y[i] + 72, 84, 34, "t + y", ""]; N["w" + i] = ["lin", 200, Y[i] + 72, 130, 36, "SiLU · Linear", "", { info: { r: z ? "Six vecteurs par bloc, produits par une couche initialisée à zéro." : "Quatre vecteurs par bloc.", m: z ? "D\\to6D" : "D\\to4D" } }];
    E.push({ p: `c${i}>w${i}`, k: "cond" }, { p: `w${i}>a${i}`, k: "cond" }, { p: `w${i}:r>b${i}:b`, k: "cond" }); if (z) E.push({ p: `w${i}:r>g${i}:b`, k: "cond" }, { p: `w${i}:r>h${i}:b`, k: "cond" });
    saut(i, "x", "p", 520); saut(i, "p", "q", 955);
  }
  return { nodes: N, edges: E };
};
export const ditVariantes = {
  id: "dit-variantes", title: "Quatre façons d’injecter la condition dans un bloc", w: 1110, h: 768,
  groups: ["1 · In-context : la condition devient deux tokens de plus", "2 · Cross-attention : une couche dédiée lit la condition", "3 · adaLN : la condition module les normalisations", "4 · adaLN-Zero : elle pondère aussi chaque branche résiduelle"].map((t, i) => ({ x: 6, y: 8 + i * 190, w: 1098, h: 182, t, low: false })),
  ...variantes(),
};

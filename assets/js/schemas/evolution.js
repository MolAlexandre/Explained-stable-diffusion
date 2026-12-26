// De SD 1.5 à FLUX. Dimensions vérifiées dans les configs officielles et les papiers.
const R = "ResNet block : convolutions, reçoit le timestep embedding.", TR = "Bloc transformer : self-attention, cross-attention au texte, MLP.";

/** Dessine un U-Net étage par étage, une barre par bloc : on voit où se trouve le calcul. */
function bars({ id, title, levels, mid, w = 1160, note, ctx }) {
  const nodes = {}, edges = [], notes = [], rowH = 92, top = 62;
  const stripe = 9, gap = 2, rw = 34, cx = w / 2 + 40;
  const tw = d => (d ? d * (stripe + gap) + 4 : 0);
  let id2 = 0;
  const put = (x, y, h, depth, lv) => {
    const n = "r" + id2++;
    nodes[n] = ["conv", x + rw / 2, y, rw, h, "Res", "", { fs: 11.5, info: { r: R, o: lv.shape } }];
    let px = x + rw + 3;
    for (let k = 0; k < depth; k++) { nodes["t" + id2++] = ["attn", px + stripe / 2, y, stripe, h, "", "", { r: 2, info: { r: TR, o: lv.shape + ", contexte " + ctx } }]; px += stripe + gap; }
    return n;
  };
  const blockW = d => rw + 3 + tw(d);
  const maxInner = levels.length - 1;
  levels.forEach((lv, i) => {
    const y = top + i * rowH, h = 52, inner = 96 + (maxInner - i) * 26;
    const encW = 2 * blockW(lv.d) + 6, decW = 3 * blockW(lv.d) + 12;
    const midW = mid && i === maxInner ? 2 * rw + tw(mid.d) + 14 : 0;
    const half = Math.max(inner, midW / 2 + 34);
    let x = cx - 60 - half - encW; lv.x0 = x;
    for (let k = 0; k < 2; k++) { put(x, y, h, lv.d, lv); x += blockW(lv.d) + 6; }
    lv.x1 = x - 6;
    x = cx - 60 + half; lv.x2 = x;
    for (let k = 0; k < 3; k++) { put(x, y, h, lv.d, lv); x += blockW(lv.d) + 6; }
    lv.x3 = x - 6;
    notes.push({ x: 16, y: y - 4, a: "start", t: lv.res, c: "strong" }, { x: 16, y: y + 14, a: "start", t: lv.ch });
    nodes["L" + i] = ["op", lv.x1 + 2, y, 1, 1, "", "", {}]; nodes["K" + i] = ["op", lv.x2 - 2, y, 1, 1, "", "", {}];
    if (i < maxInner) edges.push({ p: `L${i}:r>K${i}:l`, k: "skip" });
  });
  const y = top + maxInner * rowH, last = levels[maxInner];
  const mw = 2 * rw + tw(mid.d) + 10, x = cx - 60 - mw / 2;
  nodes.m1 = ["conv", x + rw / 2, y, rw, 52, "Res", "", { fs: 11.5, info: { r: "Bottleneck. " + R } }];
  let px = x + rw + 3;
  for (let k = 0; k < mid.d; k++) { nodes["mt" + k] = ["attn", px + stripe / 2, y, stripe, 52, "", "", { info: { r: "Bottleneck. " + TR } }]; px += stripe + gap; }
  nodes.m2 = ["conv", px + 2 + rw / 2, y, rw, 52, "Res", "", { fs: 11.5 }];
  edges.push(`L${maxInner}:r>m1:l`, `m2:r>K${maxInner}:l`);
  for (let i = 0; i < maxInner; i++) {
    const a = levels[i], b = levels[i + 1], yy = top + i * rowH + rowH / 2;
    const xa = Math.min(a.x1, b.x1) - 40, xb = Math.max(a.x2, b.x2) + 40;
    nodes["D" + i] = ["res", Math.max(xa, Math.max(a.x0, b.x0) + 22), yy, 44, 20, "↓2", "", { fs: 11.5 }];
    nodes["U" + i] = ["res", Math.min(xb, Math.min(a.x3, b.x3) - 22), yy, 44, 20, "↑2", "", { fs: 11.5 }];
  }
  notes.push({ x: cx - 60, y: top + levels.length * rowH - 14, t: note });
  return { id, title, brut: true, w, h: top + levels.length * rowH + 4, nodes, edges, notes };
}

export const sd15 = bars({
  id: "sd15", title: "Le U-Net de Stable Diffusion 1.5", ctx: "77×768", mid: { d: 1 },
  levels: [{ res: "64×64", ch: "320 canaux", d: 1, shape: "320×64×64" }, { res: "32×32", ch: "640 canaux", d: 1, shape: "640×32×32" }, { res: "16×16", ch: "1280 canaux", d: 1, shape: "1280×16×16" }, { res: "8×8", ch: "1280 canaux", d: 0, shape: "1280×8×8" }],
  note: "Une barre orange : un bloc transformer. Un pointillé : trois skip connections, non dessinées en 8×8.",
});
export const sdxl = bars({
  id: "sdxl", title: "Le U-Net de SDXL", ctx: "77×2048", mid: { d: 10 },
  levels: [{ res: "128×128", ch: "320 canaux", d: 0, shape: "320×128×128" }, { res: "64×64", ch: "640 canaux", d: 2, shape: "640×64×64" }, { res: "32×32", ch: "1280 canaux", d: 10, shape: "1280×32×32" }],
  note: "Un pointillé représente trois skip connections ; celles de la résolution 32×32 ne sont pas dessinées.",
});
export const sdxlCond = {
  id: "sdxl-cond", title: "Le conditionnement de SDXL", w: 1120, h: 440,
  groups: [{ x: 10, y: 10, w: 1100, h: 196, t: "Le contexte, lu par la cross-attention" }, { x: 10, y: 222, w: 1100, h: 206, t: "Le vecteur global, ajouté au timestep : texte poolé et micro-conditioning" }],
  nodes: {
    p: ["data", 82, 105, 100, 46, "prompt", ""],
    c1: ["cond", 270, 70, 180, 50, "CLIP ViT-L", "77×768", { frozen: true, info: { c: "stable_diffusion/sdxl/sdxl.py#37", r: "Le text encoder de SD 1.5." } }],
    c2: ["cond", 270, 150, 180, 50, "OpenCLIP ViT-bigG", "77×1280", { frozen: true, neuf: true, info: { c: "stable_diffusion/sdxl/sdxl.py#38", r: "Un second text encoder, plus grand. Comme pour CLIP ViT-L, on lit l’avant-dernière couche." } }],
    cc: ["op", 460, 90, 34, 34, "‖", "", { info: { c: "stable_diffusion/sdxl/sdxl.py#39", r: "Concaténation token par token : 768 + 1280 = 2048 valeurs." } }],
    ctx: ["cond", 600, 90, 130, 50, "contexte", "77×2048", { info: { r: "Fournit les clés et les valeurs de chaque cross-attention." } }],
    ca: ["attn", 900, 90, 250, 60, "Cross-attention", "K, V dans chaque transformer", { to: "spatialtr", info: { r: "Le même mécanisme que dans SD 1.5, avec des embeddings de dimension 2048 au lieu de 768." } }],
    pool: ["cond", 600, 165, 130, 46, "vecteur poolé", "1280", { neuf: true, info: { c: "stable_diffusion/sdxl/sdxl.py#38", r: "La sortie d’OpenCLIP au token de fin : un seul vecteur pour tout le prompt." } }],
    s1: ["data", 130, 268, 200, 34, "taille d’origine (h, w)", "", { fs: 13, info: { c: "stable_diffusion/sdxl/micro_conditioning.py#32-38", r: "Taille de l’image avant redimensionnement. Le réseau associe le flou aux petites tailles ; à la génération, on en demande une grande.", m: "c_{size}" } }],
    s2: ["data", 130, 322, 200, 34, "coin du recadrage (y, x)", "", { fs: 13, info: { c: "stable_diffusion/sdxl/micro_conditioning.py#40-46", r: "Position de la fenêtre découpée dans l’image. À la génération, (0, 0) demande un sujet non coupé.", m: "c_{crop}" } }],
    s3: ["data", 130, 376, 200, 34, "taille cible (h, w)", "", { fs: 13, info: { c: "stable_diffusion/sdxl/micro_conditioning.py#48-49", r: "Taille du batch courant, pour l’entraînement à plusieurs formats d’image.", m: "c_{ar}" } }],
    f: ["cond", 370, 322, 170, 60, "Sinusoïdes", "6 nombres × 256 = 1536", { info: { c: "stable_diffusion/sdxl/micro_conditioning.py#14-16", r: "Chaque nombre est encodé comme un timestep." } }],
    c3: ["op", 600, 322, 34, 34, "‖", "", { info: { c: "stable_diffusion/sdxl/sdxl.py#43", r: "1280 + 1536 = 2816 valeurs, le adm_in_channels de la configuration officielle." } }],
    mlp: ["lin", 745, 322, 120, 56, "MLP", "2816 → 1280"], a: ["op", 870, 322, 34, 34, "+", ""], t: ["cond", 870, 392, 100, 38, "t_{emb}", ""],
    rb: ["conv", 1010, 322, 150, 60, "Tous les ResNet blocks", "", { fs: 13 }],
  },
  edges: [{ p: "p:r>c1:l", k: "cond" }, { p: "p:r>c2:l", k: "cond" }, { p: "c1:r>cc:l", k: "cond" }, { p: "c2:r-8>cc:b", k: "cond" }, { p: "cc>ctx", k: "cond" }, { p: "ctx>ca", k: "cond" }, { p: "c2:r+15>pool:l", k: "cond" }, { p: "pool>c3", k: "cond" },
    { p: "s1:r>f:l-14", k: "cond" }, { p: "s2:r>f:l", k: "cond" }, { p: "s3:r>f:l+14", k: "cond" }, { p: "f>c3", k: "cond" }, { p: "c3>mlp", k: "cond" }, { p: "mlp>a", k: "cond" }, { p: "t>a", k: "cond" }, { p: "a>rb", k: "cond" }],
};
export const sd3 = {
  id: "sd3", title: "Stable Diffusion 3 : MM-DiT", w: 1160, h: 520,
  nodes: {
    p: ["data", 62, 90, 84, 46, "prompt", ""],
    c1: ["cond", 205, 40, 140, 40, "CLIP L/14", "", { frozen: true, info: { o: "77×768 et poolé 768", r: "Gelé." } }], c2: ["cond", 205, 90, 140, 40, "OpenCLIP bigG", "", { frozen: true, info: { o: "77×1280 et poolé 1280", r: "Gelé." } }],
    c3: ["cond", 205, 140, 140, 40, "T5-XXL", "", { frozen: true, neuf: true, info: { o: "77×4096", r: "Modèle de langue, entraîné sur du texte seul. Il améliore surtout le texte écrit dans l’image. Optionnel à la génération." } }],
    j: ["norm", 380, 90, 130, 60, "Assembler", "154×4096", { info: { r: "Les deux CLIP sont concaténés (77×2048), complétés par des zéros jusqu’à 4096, puis mis bout à bout avec T5." } }],
    ct: ["lin", 540, 90, 100, 50, "Linear", "→ 64·d", { info: { c: "mmdit/mmdit.py#38", r: "Projette chaque token à la largeur du modèle, 64 fois sa profondeur d." } }],
    b: ["attn", 740, 190, 190, 130, "MM-DiT Block", "× d  (24 ou 38)\njoint attention", { stack: 3, neuf: true, to: "mmdit", info: { c: "mmdit/mmdit.py#59-63", r: "Deux flux de tokens, texte et image, aux poids séparés, réunis par une joint attention.", m: "d=38:\\ 8\\text{ Md de paramètres}" } }],
    z: ["data", 62, 290, 92, 50, "z_t", "16×128×128", { neuf: true, info: { r: "Le VAE a 16 canaux au lieu de 4 : le PSNR de reconstruction passe de 25,1 à 28,6 dB." } }],
    pa: ["conv", 205, 290, 130, 56, "Patchify 2×2", "4096 tokens", { to: "patchify", info: { c: "mmdit/mmdit.py#37", r: "Comme DiT avec p = 2 : 64×64 tokens de 64 valeurs." } }],
    pl: ["op", 330, 290, 32, 32, "+", ""], pe: ["cond", 330, 365, 160, 38, "position sin-cos 2D", "", { fs: 13 }],
    f: ["lin", 925, 290, 110, 56, "adaLN · Linear", "", { fs: 13, to: "ditfinal" }], u: ["norm", 1015, 210, 110, 44, "Unpatchify", ""],
    v: ["data", 1085, 110, 104, 52, "v̂", "vitesse", { neuf: true, info: { c: "rectified_flow/flow.py#35-42", r: "Le réseau prédit la vitesse de l’interpolation linéaire entre donnée et bruit, au lieu du bruit.", m: "v=\\varepsilon-x_0" } }],
    t: ["cond", 110, 424, 80, 40, "t", ""], po: ["cond", 110, 484, 160, 48, "CLIP poolés", "768 + 1280 = 2048"],
    mt: ["lin", 290, 424, 140, 44, "Sinus · MLP", "→ 64·d", { info: { c: "mmdit/mmdit.py#78", r: "Le timestep et le texte poolé passent chacun par un MLP, qui les amène à la même dimension avant la somme." } }], mp: ["lin", 290, 484, 140, 44, "MLP", "2048 → 64·d"],
    s: ["op", 440, 454, 32, 32, "+", ""], y: ["cond", 740, 454, 110, 46, "y", "modulation", { info: { c: "mmdit/mmdit.py#78", r: "Fournit les paramètres d’adaLN-Zero des deux flux et de la couche finale." } }],
  },
  edges: [{ p: "p:r>c1:l", k: "cond" }, { p: "p:r>c2:l", k: "cond" }, { p: "p:r>c3:l", k: "cond" }, { p: "c1:r>j:l-14", k: "cond" }, { p: "c2>j", k: "cond" }, { p: "c3:r>j:l+14", k: "cond" }, { p: "j>ct", k: "cond" }, { p: "ct:r>b:l-32", k: "cond", l: "flux texte", at: [582, 150] },
    "z>pa", "pa>pl", { p: "pe>pl", k: "cond" }, { p: "pl:r>b:l+32", m: 560, l: "flux image", at: [612, 215] }, { p: "b:r+32>f:t", l: "" }, { p: "f:r>u:b" }, { p: "u:r>v:b" }, { p: "t>mt", k: "cond" }, { p: "po>mp", k: "cond" }, { p: "mt:r>s:t", k: "cond" }, { p: "mp:r>s:b", k: "cond" }, { p: "s>y", k: "cond" }, { p: "y>b", k: "cond" }, { p: "y:r>f:b", k: "cond" }],
};
export const mmdit = {
  id: "mmdit", title: "MM-DiT Block : deux flux, une attention", w: 1130, h: 400,
  groups: [{ x: 10, y: 0, w: 1110, h: 122, t: "flux texte, poids propres" }, { x: 10, y: 278, w: 1110, h: 122, t: "flux image, poids propres", low: true }],
  nodes: Object.fromEntries([["c", 70, "c"], ["x", 330, "x"]].flatMap(([k, y, t]) => [
    [k + "0", ["data", 60, y, 70, 44, t, "", { info: { r: k === "c" ? "Tokens du texte (154)." : "Tokens de l’image (4096)." } }]],
    [k + "1", ["cond", 180, y, 116, 48, "LN · (1+γ)·+β", "", { fs: 12.5, badge: "y", info: { c: "mmdit/mmdit_block.py#67-68", r: "LayerNorm modulée par y, comme dans DiT." } }]],
    [k + "2", ["lin", 320, y, 100, 48, "Linear", "→ Q, K, V", { info: { c: "mmdit/mmdit_block.py#69-71", r: "Chaque modalité a ses propres projections, car texte et image suivent des distributions différentes. Avec la QK-norm, Q et K sont normalisés ici." } }]],
    [k + "3", ["lin", 660, y, 90, 44, "Linear ×α", "", { fs: 13, badge: "y", info: { c: "mmdit/mmdit_block.py#58-64", r: "Projection de sortie, multipliée par une porte α calculée à partir de y. Dans mon repo, elle est initialisée à zéro, comme dans DiT." } }]],
    [k + "4", ["op", 750, y, 28, 28, "+", ""]],
    [k + "5", ["lin", 890, y, 160, 52, "LN · mod · MLP ×α", "", { fs: 13, badge: "y", info: { c: "mmdit/mmdit_block.py#77", r: "MLP séparé, avec sa modulation et sa porte." } }]],
    [k + "6", ["op", 1015, y, 28, 28, "+", ""]], [k + "7", ["data", 1080, y, 56, 44, t + "'", "", { info: { r: k === "c" ? "Le dernier bloc n’a pas cette sortie : seuls les tokens d’image sont décodés." : "Vers le bloc suivant." } }]],
  ]).concat([
    ["cat", ["op", 400, 200, 34, 34, "‖", "", { info: { c: "mmdit/mmdit_block.py#94-96", r: "Concaténation sur la séquence : 154 + 4096 tokens." } }]],
    ["att", ["attn", 520, 200, 150, 66, "Joint attention", "154 + 4096 tokens", { info: { c: "mmdit/mmdit_block.py#97", r: "Une seule attention sur les deux séquences : chaque token d’image lit le texte, et chaque token de texte lit l’image.", m: "\\mathrm{softmax}\\!\\Big(\\tfrac{[Q_c;Q_x][K_c;K_x]^\\top}{\\sqrt{d_k}}\\Big)[V_c;V_x]" } }]],
    ["sp", ["norm", 660, 200, 84, 40, "Séparer", "", { info: { c: "mmdit/mmdit_block.py#98", r: "Redécoupe la sortie en tokens de texte et tokens d’image." } }]],
    ["y", ["cond", 180, 200, 130, 44, "y", "t + CLIP poolés", { info: { r: "Six vecteurs par flux : échelle, décalage et porte, pour l’attention puis pour le MLP." } }]],
  ])),
  marks: [{ x: 836, y: 200, t: "y" }], notes: [{ x: 852, y: 205, a: "start", t: "bloc modulé par y" }],
  edges: ["c0>c1", "c1>c2", { p: "c2:r>cat:t" }, { p: "x2:r>cat:b" }, "x0>x1", "x1>x2", "cat>att", "att>sp", "sp>c3", "sp>x3", "c3>c4", "x3>x4", "c4>c5", "x4>x5", "c5>c6", "x5>x6", "c6>c7", "x6>x7", { p: "y>c1", k: "cond" }, { p: "y>x1", k: "cond" },
    { p: "c0:t>c4:t", via: [[null, 36], [750, null]], k: "skip" }, { p: "x0:b>x4:b", via: [[null, 366], [750, null]], k: "skip" }, { p: "c4:t+6>c6:t", via: [[null, 36], [1015, null]], k: "skip" }, { p: "x4:b+6>x6:b", via: [[null, 366], [1015, null]], k: "skip" }],
};
export const flux = {
  id: "flux", title: "FLUX.1 : double-stream, puis single-stream", w: 1160, h: 430,
  marks: [{ x: 582, y: 350, t: "v" }], notes: [{ x: 598, y: 355, a: "start", t: "bloc modulé par vec" }],
  nodes: {
    t5: ["cond", 85, 60, 130, 48, "T5-XXL", "N×4096", { frozen: true, info: { r: "Fournit seul la séquence de texte. CLIP ne contribue qu’au vecteur global." } }], l1: ["lin", 250, 60, 110, 48, "Linear", "→ 3072"],
    z: ["data", 85, 170, 110, 50, "z_t", "16×128×128", { info: { r: "VAE à 16 canaux." } }], pk: ["conv", 250, 170, 130, 54, "Patchify 2×2", "4096×64 → 3072", { info: { r: "16 canaux × 4 pixels = 64 valeurs par token, puis une projection linéaire." } }],
    d: ["attn", 455, 115, 170, 130, "Double-stream", "19 blocs\npoids séparés", { stack: 2, to: "mmdit", badge: "v", info: { c: "mmdit/mmdit_block.py#81-102", r: "Le MM-DiT Block de SD3, avec deux ajouts : QK-norm partout et positions RoPE sur Q et K." } }],
    cat: ["op", 610, 115, 34, 34, "‖", "", { info: { c: "mmdit/mmdit.py#91-96", r: "Texte et image deviennent une seule séquence." } }],
    s: ["attn", 755, 115, 170, 130, "Single-stream", "38 blocs\npoids partagés", { stack: 4, neuf: true, to: "fluxsingle", badge: "v", info: { c: "mmdit/single_block.py#6-42", r: "Un seul jeu de poids pour les deux modalités ; attention et MLP calculés en parallèle." } }],
    cut: ["norm", 915, 115, 80, 54, "Garder\nl'image", "", { fs: 12.5 }], f: ["lin", 1015, 115, 84, 54, "adaLN\nLinear", "", { fs: 12.5, to: "ditfinal", badge: "v" }],
    un: ["norm", 1110, 115, 80, 54, "Unpatchify\n2×2", "", { fs: 12.5, info: { r: "L’inverse du patchify : 4096 tokens de 64 valeurs redeviennent 16×128×128." } }], v: ["data", 1110, 215, 80, 46, "v̂", "vitesse"],
    rope: ["cond", 605, 262, 170, 40, "RoPE (16, 56, 56)", "", { fs: 13, neuf: true, info: { c: "mmdit/rope.py#17-42", r: "Rotation des requêtes et des clés selon la position, dans tous les blocs : 16 dimensions pour un axe libre, 56 pour la ligne, 56 pour la colonne." } }],
    t: ["cond", 85, 276, 110, 40, "t", ""], g: ["cond", 85, 336, 130, 46, "guidance w", "distillée", { neuf: true, info: { r: "Dans FLUX.1-dev, l’échelle de guidance est une entrée du réseau : une évaluation par pas au lieu de deux." } }], cl: ["cond", 85, 398, 130, 46, "CLIP poolé", "768"],
    mt: ["lin", 240, 276, 100, 40, "Sinus · MLP", "", { fs: 13 }], mg: ["lin", 240, 336, 100, 40, "Sinus · MLP", "", { fs: 13 }], mc: ["lin", 240, 398, 100, 40, "MLP", "", { fs: 13 }],
    sm: ["op", 355, 336, 34, 34, "+", ""], vec: ["cond", 470, 336, 100, 46, "vec", "3072", { info: { r: "Vecteur global : somme des embeddings du timestep, de la guidance et du texte poolé. Il module chaque bloc." } }],
  },
  edges: [{ p: "t5>l1", k: "cond" }, { p: "l1:r>d:l-30", k: "cond" }, "z>pk", { p: "pk:r>d:l+30" }, "d>cat", "cat>s", "s>cut", "cut>f", "f>un", "un>v",
    { p: "rope:l>d:b+30", k: "cond" }, { p: "rope:r>s:b-30", k: "cond" }, { p: "t>mt", k: "cond" }, { p: "g>mg", k: "cond" }, { p: "cl>mc", k: "cond" },
    { p: "mt:r>sm:t", k: "cond" }, { p: "mg>sm", k: "cond" }, { p: "mc:r>sm:b", k: "cond" }, { p: "sm>vec", k: "cond" }],
};
export const fluxsingle = {
  id: "fluxsingle", title: "Bloc single-stream : attention et MLP en parallèle", w: 1060, h: 270,
  nodes: {
    x: ["data", 60, 110, 80, 46, "[texte; image]", "", { w: 110, fs: 12.5 }], n: ["cond", 200, 110, 116, 48, "LN · (1+γ)·+β", "", { fs: 12.5 }],
    l1: ["lin", 345, 110, 120, 60, "Linear", "3072 → 21504", { info: { c: "mmdit/single_block.py#18", r: "Une seule couche produit Q, K, V et l’entrée du MLP : 3·3072 + 4·3072 = 21504.", m: "7\\times3072=21504" } }],
    a: ["attn", 520, 60, 130, 52, "Attention", "QK-norm · RoPE"], m: ["norm", 520, 160, 130, 52, "GELU", "branche MLP"],
    c: ["op", 650, 110, 34, 34, "‖", ""], l2: ["lin", 765, 110, 120, 60, "Linear", "15360 → 3072", { info: { c: "mmdit/single_block.py#22", m: "5\\times3072=15360", r: "Fusionne les deux branches." } }],
    g: ["cond", 885, 110, 60, 44, "×α", "", { info: { c: "mmdit/single_block.py#24-30", r: "Une porte par canal, calculée depuis vec." } }], p: ["op", 950, 110, 30, 30, "+", ""], y: ["data", 1015, 110, 56, 46, "x'", ""], v: ["cond", 200, 225, 90, 42, "vec", ""],
  },
  edges: ["x>n", "n>l1", { p: "l1:r>a:l" }, { p: "l1:r>m:l" }, { p: "a:r>c:t" }, { p: "m:r>c:b" }, "c>l2", "l2>g", "g>p", "p>y", { p: "v>n", k: "cond" }, { p: "v:r>g:b", k: "cond" }, { p: "x:t>p:t", via: [[null, 20], [950, null]], k: "skip" }],
};

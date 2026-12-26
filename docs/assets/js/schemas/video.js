export const latte = {
  id: "latte", title: "Un DiT pour la vidéo : attention factorisée", w: 1220, h: 330,
  groups: [{ x: 440, y: 12, w: 500, h: 200, t: "répété N/2 fois" }],
  nodes: {
    v: ["data", 58, 125, 98, 56, "vidéo", "F×3×H×W", { stack: 3, info: { o: "F images", r: "Un clip de F images." } }],
    e: ["conv", 180, 125, 96, 74, "Encodeur", "image par image", { trap: 0.9, frozen: true, fs: 13, info: { r: "Le VAE d’images, appliqué à chaque image séparément." } }],
    p: ["conv", 305, 125, 100, 60, "Patchify", "F×P×D", { to: "patchify", info: { c: "video/latte.py#66", r: "P tokens par image, F images." } }],
    pe: ["cond", 395, 255, 150, 46, "position spatiale", "sin-cos 2D", { info: { c: "video/latte.py#66", r: "Position embedding des patchs, identique pour toutes les images." } }],
    pt: ["cond", 685, 50, 180, 44, "position temporelle", "sin-cos 1D, une seule fois", { info: { c: "video/latte.py#76-77", r: "Numéro de l’image, ajouté une seule fois, avant le premier bloc temporel. Sans lui, l’attention temporelle ignorerait l’ordre des images." } }],
    a2: ["op", 685, 125, 30, 30, "+", ""],
    a: ["op", 395, 125, 30, 30, "+", ""],
    s: ["attn", 555, 125, 190, 84, "Bloc spatial", "B·F séquences de P tokens", { to: "ditblock", info: { c: "video/latte.py#72", o: "(B·F)×P×D", r: "Un bloc DiT dont l’attention relie les patchs d’une même image. Les images sont dans la dimension de batch.", m: "O(F\\,P^2)" } }],
    t: ["attn", 820, 125, 190, 84, "Bloc temporel", "B·P séquences de F tokens", { to: "ditblock", info: { c: "video/latte.py#74-80", o: "(B·P)×F×D", r: "Un bloc DiT dont l’attention relie les tokens de même position dans les F images. Les positions sont dans la dimension de batch.", m: "O(P\\,F^2)" } }],
    f: ["lin", 1010, 125, 90, 60, "Couche\nfinale", "", { to: "ditfinal" }], o: ["data", 1142, 125, 98, 52, "ε̂", "F×4×h×w", { stack: 2 }],
    c: ["cond", 685, 270, 130, 46, "c = t + y", "adaLN-Zero", { info: { c: "video/latte.py#59-64", r: "Le même conditionnement que DiT, dans les deux types de blocs." } }],
  },
  edges: ["v>e", "e>p", "p>a", { p: "pe>a", k: "cond" }, "a>s", "s>a2", { p: "pt>a2", k: "cond" }, "a2>t", "t>f", "f>o", { p: "c:t-30>s:b", k: "cond" }, { p: "c:t+30>t:b", k: "cond" }],
};

const S = (x, y, t = "Spatial", o = {}) => ["attn", x, y, 104, 46, t, "", { info: { r: "Attention entre les tokens d’une même image.", o: "(B·F)×P×D" }, ...o }];
const T = (x, y, t = "Temporel", o = {}) => ["cond", x, y, 104, 46, t, "", { info: { r: "Attention entre les tokens de même position, d’une image à l’autre.", o: "(B·P)×F×D" }, ...o }];
const ent = y => ["data", 60, y, 84, 44, "tokens", "F×P×D"], sor = (x, y) => ["data", x, y, 60, 44, "→", ""];
export const latteVariantes = {
  id: "latte-variantes", title: "Quatre façons d’assembler l’espace et le temps", w: 1060, h: 590,
  groups: [{ x: 6, y: 8, w: 1048, h: 120, t: "1 · Alternée : un bloc spatial, puis un bloc temporel" }, { x: 6, y: 140, w: 1048, h: 120, t: "2 · Fusion tardive : tous les blocs spatiaux, puis tous les temporels" }, { x: 6, y: 272, w: 1048, h: 130, t: "3 · Dans chaque bloc : deux attentions successives, un seul MLP" }, { x: 6, y: 414, w: 1048, h: 168, t: "4 · En parallèle : la moitié des têtes pour chaque attention" }],
  nodes: {
    a0: ent(82), a1: S(200, 82), a2: T(330, 82), a3: S(460, 82), a4: T(590, 82), a5: ["op", 700, 82, 40, 40, "…"], a6: S(810, 82), a7: T(940, 82),
    b0: ent(214), b1: S(200, 214), b2: S(330, 214), b3: ["op", 435, 214, 40, 40, "…"], b4: S(540, 214), b5: T(680, 214), b6: ["op", 785, 214, 40, 40, "…"], b7: T(890, 214),
    c0: ent(348), c1: ["norm", 170, 348, 60, 40, "LN·c", "", { info: { r: "Trois branches résiduelles, chacune avec son échelle, son décalage et sa porte." } }], c2: S(280, 348, "Attn spatiale", { fs: 13 }), c3: ["op", 372, 348, 28, 28, "+"], c4: ["norm", 440, 348, 60, 40, "LN·c", ""], c5: T(550, 348, "Attn tempo.", { fs: 13 }), c6: ["op", 642, 348, 28, 28, "+"], c7: ["norm", 710, 348, 60, 40, "LN·c", ""], c8: ["lin", 810, 348, 90, 46, "MLP", ""], c9: ["op", 895, 348, 28, 28, "+"], ca: sor(985, 348),
    d0: ent(502), d1: ["norm", 170, 502, 60, 40, "LN·c", ""], d2: S(330, 466, "½ têtes : S", { fs: 13 }), d3: T(330, 538, "½ têtes : T", { fs: 13 }), d4: ["norm", 490, 502, 100, 46, "Fusion", "", { info: { r: "Combine les sorties des deux attentions. Chacune ne dispose que de la moitié des têtes." } }], d5: ["op", 590, 502, 28, 28, "+"], d6: ["norm", 670, 502, 60, 40, "LN·c", ""], d7: ["lin", 780, 502, 90, 46, "MLP", ""], d8: ["op", 875, 502, 28, 28, "+"], d9: sor(960, 502),
  },
  edges: ["a0>a1", "a1>a2", "a2>a3", "a3>a4", "a4>a5", "a5>a6", "a6>a7", "b0>b1", "b1>b2", "b2>b3", "b3>b4", "b4>b5", "b5>b6", "b6>b7",
    "c0>c1", "c1>c2", "c2>c3", "c3>c4", "c4>c5", "c5>c6", "c6>c7", "c7>c8", "c8>c9", "c9>ca",
    { p: "c0:t>c3:t", via: [[null, 310], [372, null]], k: "skip" }, { p: "c3:t>c6:t", via: [[null, 310], [642, null]], k: "skip" }, { p: "c6:t>c9:t", via: [[null, 310], [895, null]], k: "skip" },
    "d0>d1", { p: "d1:r>d2:l" }, { p: "d1:r>d3:l" }, { p: "d2:r>d4:l-8" }, { p: "d3:r>d4:l+8" }, "d4>d5", "d5>d6", "d6>d7", "d7>d8", "d8>d9",
    { p: "d5:t>d8:t", via: [[null, 462], [875, null]], k: "skip" }, { p: "d0:b>d5:b", via: [[null, 571], [590, null]], k: "skip" }],
};
export const svd = {
  id: "svd", title: "Stable Video Diffusion : des couches temporelles dans un U-Net d’images", w: 1060, h: 440,
  groups: [{ x: 8, y: 8, w: 1044, h: 176, t: "Le ResNet block devient un ResNet block vidéo" }, { x: 8, y: 200, w: 1044, h: 176, t: "Le transformer devient un transformer vidéo" }],
  nodes: {
    a0: ["data", 90, 125, 110, 50, "h", "(B·F)×C×H×W", { info: { c: "video/temporal_layers.py#130-133", r: "Les F images sont dans la dimension de batch : les couches spatiales les traitent séparément, comme avant." } }],
    a1: ["conv", 280, 125, 150, 60, "ResNet block 2D", "chaque image seule", { to: "sd-resblock", info: { r: "Le ResNet block de Stable Diffusion, préentraîné sur des images." } }],
    a2: ["conv", 550, 125, 170, 60, "ResNet block 3×1×1", "chaque position, dans le temps", { neuf: true, info: { c: "video/temporal_layers.py#20-50", r: "Convolution 3D de noyau 3×1×1 : elle combine une position avec la même position dans l’image précédente et la suivante." } }],
    a3: ["op", 760, 125, 36, 36, "α", "", { info: { c: "video/temporal_layers.py#9-17", r: "Combinaison des deux sorties par un scalaire appris, un par bloc. Pour une image isolée, α = 1 : seule la branche spatiale compte.", m: "\\alpha\\,h_{espace}+(1-\\alpha)\\,h_{temps},\\quad\\alpha=\\mathrm{sigmoid}(w)" } }],
    a4: ["data", 940, 125, 110, 50, "h'", "(B·F)×C×H×W"],
    b0: ["data", 90, 317, 110, 50, "h", "(B·F)×HW×C"], b1: ["attn", 280, 317, 150, 60, "Transformer", "H·W tokens", { to: "spatialtr", info: { r: "Le transformer de Stable Diffusion : attention entre les positions d’une même image, puis cross-attention." } }],
    b5: ["op", 420, 317, 30, 30, "+", ""], bp: ["cond", 420, 420, 170, 36, "numéro de l’image", "", { fs: 13, info: { c: "video/temporal_layers.py#57-62", r: "Encodé par sinusoïdes et MLP, comme le timestep. Sans lui, l’attention temporelle ignorerait l’ordre des images." } }],
    b2: ["attn", 560, 317, 170, 60, "Transformer", "F tokens par position", { neuf: true, info: { c: "video/temporal_layers.py#53-89", r: "Attention entre les F tokens de même position." } }],
    b3: ["op", 760, 317, 36, 36, "α", "", { info: { c: "video/temporal_layers.py#9-17", r: "Le même mélange, avec son propre scalaire." } }], b4: ["data", 940, 317, 110, 50, "h'", "(B·F)×HW×C"],
  },
  edges: ["a0>a1", "a1>a2", "a2>a3", "a3>a4", { p: "a1:t>a3:t", via: [[null, 60], [760, null]], k: "skip" }, "b0>b1", "b1>b5", { p: "bp>b5", k: "cond" }, "b5>b2", "b2>b3", "b3>b4", { p: "b1:t>b3:t", via: [[null, 252], [760, null]], k: "skip" }],
};

const C = "stable_diffusion/conditional/u_net_cond.py", L = "stable_diffusion/conditional/latent_diffusion_cond.py";
export const conditionner = {
  id: "conditionner", title: "Trois façons de conditionner un U-Net", w: 1120, h: 560,
  groups: [{ x: 10, y: 10, w: 1100, h: 168, t: "1 · Vecteur global (classe) : ajouté au time embedding" }, { x: 10, y: 194, w: 1100, h: 168, t: "2 · Carte alignée (contours) : concaténée à l’entrée" }, { x: 10, y: 378, w: 1100, h: 172, t: "3 · Séquence (texte) : lue par cross-attention" }],
  nodes: {
    y1: ["data", 80, 105, 96, 46, "classe y", "0 … 9", { info: { r: "Un entier." } }],
    e1: ["cond", 255, 105, 180, 56, "Embedding·SiLU·Linear", "10 → 128", { info: { c: C + "#5-15", o: "B×128", r: "Un vecteur appris par classe, projeté à la dimension de t_{emb}." } }],
    m1: ["op", 420, 105, 34, 34, "×", "", { info: { c: C + "#98-101", r: "1 − masque : à l’entraînement, le vecteur est mis à zéro avec une probabilité de 0,1. Le réseau apprend ainsi aussi la prédiction sans condition." } }],
    a1: ["op", 560, 105, 34, 34, "+", "", { info: { m: "t_{emb}\\leftarrow t_{emb}+y_{emb}", c: C + "#101", r: "La condition s’ajoute au time embedding, déjà transmis à tous les blocs." } }],
    t1: ["cond", 560, 45, 90, 32, "t_{emb}", ""],
    u1: ["conv", 840, 105, 260, 60, "Tous les ResNet blocks", "décalage par canal", { to: "resblock", info: { r: "Une condition globale : la même modulation à toutes les positions." } }],
    y2: ["data", 80, 289, 96, 46, "contours", "K×H×W", { info: { r: "Contours de Canny, masque de segmentation, carte de profondeur.", c: "stable_diffusion/utils/filters.py#4-12" } }],
    e2: ["conv", 255, 289, 150, 56, "Conv 1×1", "K → N canaux", { info: { c: C + "#47", r: "Réduit la condition à quelques canaux." } }],
    c2: ["op", 420, 289, 34, 34, "‖", "", { info: { c: C + "#105-108", r: "Concaténation sur les canaux avant la première convolution." } }],
    z2: ["data", 420, 229, 90, 32, "x_t", ""],
    i2: ["conv", 590, 289, 150, 56, "Conv 3×3", "C + N → 64", { info: { c: C + "#48", r: "Seule cette couche change de nombre de canaux d’entrée." } }],
    u2: ["conv", 840, 289, 260, 60, "Suite du U-Net", "inchangée", { to: "unet", info: { r: "Une condition spatiale, alignée position par position avec l’état bruité." } }],
    y3: ["data", 80, 480, 96, 46, "prompt", "texte", { info: { r: "Une séquence de longueur variable, sans correspondance spatiale avec l’image." } }],
    e3: ["cond", 255, 480, 150, 56, "CLIP", "77×768", { frozen: true, info: { c: "stable_diffusion/text/clip_text.py#41-71", r: "Encodeur gelé." } }],
    q3: ["data", 590, 418, 180, 34, "features du U-Net  (Q)", "", { fs: 13 }],
    k3: ["attn", 590, 480, 190, 60, "Cross-attention", "Q: image · K, V: texte", { to: "spatialtr", info: { c: "stable_diffusion/utils/attention.py#26-33", r: "Chaque position reçoit une moyenne des valeurs du texte, pondérée par son affinité avec chaque token.", m: "\\mathrm{softmax}\\!\\Big(\\tfrac{Q_{img}K_{txt}^\\top}{\\sqrt d}\\Big)V_{txt}" } }],
    u3: ["conv", 840, 480, 260, 60, "Étages à transformer", "après le ResNet block", { to: "sd15", info: { r: "Chaque région lit des tokens différents. SD 1.5 n’a pas de transformer dans ses étages à 8×8, SDXL n’en a pas à sa plus haute résolution." } }],
  },
  edges: ["y1>e1", { p: "e1>m1", k: "cond" }, { p: "m1>a1", k: "cond" }, { p: "t1>a1", k: "cond" }, { p: "a1>u1", k: "cond" }, "y2>e2", "e2>c2", "z2>c2", "c2>i2", "i2>u2", "y3>e3", { p: "e3:r>k3:l", k: "cond", l: "K, V", at: [410, 473] }, "q3>k3", "k3>u3"],
};
export const spatialtr = {
  id: "spatialtr", title: "Bloc transformer, avec cross-attention", w: 1130, h: 300,
  groups: [{ x: 190, y: 50, w: 742, h: 160, t: "bloc transformer, répété selon la version" }],
  nodes: {
    x: ["data", 50, 140, 76, 46, "h", "C×H×W", { info: { r: "Les features en sortie du ResNet block précédent." } }],
    pi: ["lin", 142, 140, 70, 52, "Entrée", "GN·proj", { info: { c: "stable_diffusion/text2img/spatial_transformer.py#51-52", r: "GroupNorm, projection, puis aplatissement en HW tokens. La projection est une Conv 1×1 dans SD 1.x, une couche linéaire dans SD 2 et SDXL." } }],
    n1: ["norm", 222, 140, 40, 46, "LN", ""], sa: ["attn", 312, 140, 108, 56, "Self-attn", "image ↔ image", { to: "attnblock", info: { c: "stable_diffusion/text2img/spatial_transformer.py#31", r: "Relie toutes les positions de l’image entre elles.", m: "Q,K,V\\leftarrow h" } }],
    a1: ["op", 398, 140, 28, 28, "+"], n2: ["norm", 454, 140, 40, 46, "LN", ""],
    ca: ["attn", 552, 140, 122, 56, "Cross-attn", "image ← texte", { to: "sd-croisee", info: { c: "stable_diffusion/text2img/spatial_transformer.py#32", r: "Q vient de l’image, K et V du texte. La sortie a la forme de l’image, quelle que soit la longueur du prompt.", m: "Q\\leftarrow h,\\quad K,V\\leftarrow \\tau_\\theta(y)" } }],
    a2: ["op", 646, 140, 28, 28, "+"], n3: ["norm", 702, 140, 40, 46, "LN", ""],
    ff: ["lin", 796, 140, 110, 56, "FeedForward", "GEGLU ×4", { to: "geglu", info: { c: "stable_diffusion/text2img/spatial_transformer.py#33", r: "Un MLP à porte (GEGLU), appliqué à chaque position séparément." } }],
    a3: ["op", 888, 140, 28, 28, "+"],
    po: ["zero", 972, 140, 60, 52, "Sortie", "proj", { info: { c: "stable_diffusion/text2img/spatial_transformer.py#44-47", r: "Projection initialisée à zéro, puis retour à la forme C×H×W : au départ, le bloc est l’identité." } }],
    a4: ["op", 1034, 140, 28, 28, "+"], y: ["data", 1092, 140, 60, 46, "h'", ""],
    ctx: ["cond", 552, 262, 180, 50, "contexte texte", "77×768", { info: { c: "stable_diffusion/text2img/spatial_transformer.py#30", r: "La sortie du text encoder. Elle est la même pour tous les blocs et tous les timesteps." } }],
  },
  edges: ["x>pi", "pi>n1", "n1>sa", "sa>a1", "a1>n2", "n2>ca", "ca>a2", "a2>n3", "n3>ff", "ff>a3", "a3>po", "po>a4", "a4>y", { p: "ctx>ca", k: "cond", l: "K, V" },
    { p: "pi:t>a1:t", via: [[null, 92], [398, null]], k: "skip" }, { p: "a1:t+6>a2:t", via: [[null, 92], [646, null]], k: "skip" }, { p: "a2:t+6>a3:t", via: [[null, 92], [888, null]], k: "skip" }, { p: "x:t>a4:t", via: [[null, 28], [1034, null]], k: "skip" }],
};
export const cfg = {
  id: "cfg", title: "Classifier-free guidance", w: 1000, h: 290,
  nodes: {
    z: ["data", 60, 145, 84, 46, "z_t", "", { info: { r: "L’état courant, dupliqué sur la dimension du batch.", c: L + "#74" } }],
    yc: ["cond", 230, 45, 110, 40, "condition c", "", { info: { r: "Première moitié du batch : la condition.", c: L + "#55" } }],
    yn: ["cond", 230, 245, 110, 40, "∅", "", { info: { r: "Seconde moitié du batch : la condition absente, ∅.", c: L + "#56-57" } }],
    u1: ["conv", 400, 100, 150, 56, "U-Net  ε_θ", "conditionnel", { info: { r: "Les deux évaluations se font en un seul batch doublé.", c: L + "#71-81" } }],
    u2: ["conv", 400, 190, 150, 56, "U-Net  ε_θ", "non conditionnel", { info: { r: "Les mêmes poids : à l’entraînement, la condition est effacée dans 10 % des exemples.", c: L + "#26-31" } }],
    ec: ["data", 560, 100, 70, 40, "ε_c", ""], eu: ["data", 560, 190, 70, 40, "ε_∅", ""],
    g: ["norm", 745, 145, 210, 70, "ε_∅ + w (ε_c − ε_∅)", "extrapolation si w > 1", { info: { r: "La différence des deux prédictions donne la direction de la condition. À w > 1, on extrapole au-delà de ε_c.", m: "\\tilde\\varepsilon=\\varepsilon_\\varnothing+w\\,(\\varepsilon_c-\\varepsilon_\\varnothing)", c: L + "#83" } }],
    o: ["data", 930, 145, 84, 46, "ε guidé", "", { info: { r: "Remplace la prédiction du réseau dans le sampler, DDPM ou DDIM." } }],
  },
  edges: [{ p: "z:r>u1:l" }, { p: "z:r>u2:l" }, { p: "yc:r>u1:t", k: "cond" }, { p: "yn:r>u2:b", k: "cond" }, "u1>ec", "u2>eu", { p: "ec:r>g:l-12" }, { p: "eu:r>g:l+12" }, "g>o"],
};

export const inpaint = {
  id: "inpaint", title: "Inpainting sans réentraînement", w: 1080, h: 330,
  groups: [{ x: 150, y: 12, w: 740, h: 276, t: "répété à chaque pas t" }],
  nodes: {
    x0: ["data", 70, 220, 100, 50, "z_0 connu", "image d’origine", { fs: 13, info: { r: "Le latent de l’image à compléter." } }],
    zt: ["data", 210, 95, 84, 46, "z_t", "", { info: { r: "Le latent courant, encore bruité partout." } }],
    u: ["conv", 370, 95, 140, 60, "U-Net + pas DDPM", "z_t → z_{t−1}", { fs: 13, info: { r: "Le modèle d’origine, non réentraîné. Il prédit l’état suivant pour toute l’image." } }],
    q: ["norm", 370, 220, 160, 60, "Bruiter au niveau t−1", "un seul tirage", { fs: 13, info: { r: "La région connue est bruitée au même niveau que l’état prédit.", m: "z_{t-1}^{connu}=\\sqrt{\\bar\\alpha_{t-1}}z_0+\\sqrt{1-\\bar\\alpha_{t-1}}\\varepsilon" } }],
    m1: ["op", 545, 95, 36, 36, "×"], m2: ["op", 545, 220, 36, 36, "×"],
    a: ["cond", 655, 48, 120, 34, "m : à remplir", "", { fs: 13 }], b: ["cond", 660, 266, 130, 34, "1 − m : connu", "", { fs: 13 }],
    s: ["op", 710, 157, 34, 34, "+"], z1: ["data", 820, 157, 100, 46, "z_{t−1}", "mélangé", { info: { r: "Les deux régions ont le même niveau de bruit : l’état reste une entrée valide pour le pas suivant." } }],
    o: ["data", 985, 157, 130, 50, "z_0 complété", "puis décodeur", { fs: 13 }],
  },
  edges: ["x0>q", "zt>u", "u>m1", "q>m2", { p: "a:l>m1:t", k: "cond" }, { p: "b:l>m2:b", k: "cond" }, { p: "m1:r>s:t" }, { p: "m2:r>s:b" }, "s>z1", "z1>o", { p: "z1:t>zt:t", via: [[null, 30], [210, null]], k: "loop", back: true, l: "t ← t − 1", at: [400, 24] }],
};

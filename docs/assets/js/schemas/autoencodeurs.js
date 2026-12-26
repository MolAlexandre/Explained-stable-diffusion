const V = "stable_diffusion/autoencoder/vae.py", Q = "stable_diffusion/autoencoder/vqvae.py";
export const vae = {
  id: "vae", title: "Le VAE de mon repo", w: 1160, h: 400,
  groups: [{ x: 10, y: 12, w: 822, h: 160, t: "Encodeur · 1,40 M paramètres" }, { x: 10, y: 226, w: 822, h: 162, t: "Décodeur · 1,47 M paramètres", low: true }],
  nodes: {
    x: ["data", 66, 98, 84, 48, "x", "1×32×32", { info: { o: "B×1×32×32", r: "Image dans [−1, 1]." } }],
    c0: ["conv", 178, 98, 92, 52, "Conv 3×3", "32×32×32", { info: { c: V + "#16", i: "1×32×32", o: "32×32×32", r: "Entrée." } }],
    d0: ["conv", 304, 98, 116, 60, "DownBlock", "64×16×16", { to: "vae-etages", trap: 0.9, info: { c: V + "#18-27", i: "32×32×32", o: "64×16×16", r: "Un ResNet block, puis une réduction de résolution, sans timestep ni skip connection." } }],
    d1: ["conv", 436, 98, 106, 50, "DownBlock", "128×8×8", { to: "vae-etages", trap: 0.9, info: { c: V + "#18-27", i: "64×16×16", o: "128×8×8", r: "Seconde réduction : la résolution est divisée par 4 au total." } }],
    b0: ["attn", 566, 98, 110, 50, "Bottleneck", "128×8×8", { info: { c: V + "#29", r: "Un ResNet block, une self-attention, un ResNet block." } }],
    c1: ["conv", 732, 98, 150, 52, "GN·SiLU·Conv", "128 → 2×4", { info: { c: V + "#31-32", o: "8×8×8", r: "Produit huit canaux : quatre pour μ, quatre pour log σ², tous deux de la forme du latent." } }],
    mu: ["data", 920, 60, 92, 42, "μ", "4×8×8", { info: { o: "4×8×8", r: "La moyenne de q(z|x). En inférence, z = μ.", c: V + "#46" } }],
    lv: ["data", 920, 136, 92, 42, "log σ^2", "4×8×8", { info: { o: "4×8×8", r: "La log-variance, sans contrainte de signe. Bornée dans [−30, 20] pour la stabilité numérique.", c: V + "#46-47" } }],
    s: ["op", 1040, 98, 36, 36, "∼", "", { info: { r: "L’échantillonnage de z, reparamétrisé : l’aléa est isolé dans ε, et le gradient atteint μ et σ.", m: "z=\\mu+\\sigma\\odot\\varepsilon", c: V + "#102-110" } }],
    eps: ["data", 1120, 98, 50, 36, "ε", "", { info: { r: "Un bruit N(0, I), indépendant des paramètres." } }],
    z: ["data", 1040, 306, 96, 50, "z", "4×8×8", { info: { o: "B×4×8×8", r: "Échantillonné par reparamétrisation, z = μ + σ ⊙ ε : 256 valeurs au lieu de 1024. C’est l’espace dans lequel opère la diffusion." } }],
    c2: ["conv", 760, 306, 100, 52, "Conv 3×3", "128×8×8", { info: { c: V + "#60", r: "Passe de 4 à 128 canaux." } }],
    b1: ["attn", 628, 306, 110, 50, "Bottleneck", "128×8×8", { info: { c: V + "#62", r: "Symétrique de l’encodeur." } }],
    u0: ["conv", 492, 306, 110, 50, "UpBlock", "64×16×16", { to: "vae-etages", trap: 0.9, info: { c: V + "#64-76", r: "Trois ResNet blocks par étage, contre un dans l’encodeur." } }],
    u1: ["conv", 352, 306, 116, 60, "UpBlock", "32×32×32", { to: "vae-etages", trap: 0.9, info: { c: V + "#64-76", r: "Sans skip connection : à la génération, l’encodeur n’est pas évalué, et le décodeur ne dispose que de z." } }],
    c3: ["conv", 208, 306, 130, 52, "GN·SiLU·Conv", "32 → 1", { info: { c: V + "#78-79", r: "Retour aux pixels." } }],
    xh: ["data", 66, 306, 84, 48, "x̂", "1×32×32", { info: { o: "B×1×32×32", r: "La reconstruction." } }],
  },
  edges: ["x>c0", "c0>d0", "d0>d1", "d1>b0", "b0>c1", { p: "c1:r>mu:l" }, { p: "c1:r>lv:l" }, { p: "mu:r>s:t" }, { p: "lv:r>s:l", m: 990 }, "eps>s", "s>z", "z>c2", "c2>b1", "b1>u0", "u0>u1", "u1>c3", "c3>xh"],
};
export const vaeEtages = {
  id: "vae-etages", title: "Les étages du VAE", w: 1000, h: 300,
  groups: [{ x: 10, y: 10, w: 980, h: 132, t: "DownBlock : un ResNet block, puis la réduction de résolution" }, { x: 10, y: 158, w: 980, h: 132, t: "UpBlock : l’agrandissement, puis trois ResNet blocks" }],
  nodes: {
    a0: ["data", 90, 88, 100, 46, "x", "C_{in}×H×W"], a1: ["conv", 300, 88, 170, 52, "ResNet block", "C_{in} → C_{out}", { info: { r: "Le bloc du U-Net, sans time embedding.", c: V + "#18-27" } }],
    a2: ["res", 540, 88, 150, 52, "↓2  Conv 4×4", "pas 2"], a3: ["data", 770, 88, 130, 46, "sortie", "C_{out}×H/2×W/2", { info: { r: "La seule sortie. Aucune skip connection ne va vers le décodeur : toute l’information passe par le latent." } }],
    b0: ["data", 90, 236, 100, 46, "h", "C_{in}×H×W"], b1: ["res", 260, 236, 150, 52, "↑2  ConvT 4×4", "pas 2"],
    b2: ["conv", 430, 236, 116, 52, "ResNet block", "", { info: { r: "Trois ResNet blocks par étage dans le décodeur, un seul dans l’encodeur.", c: V + "#64-76" } }], b3: ["conv", 570, 236, 116, 52, "ResNet block", ""], b4: ["conv", 710, 236, 116, 52, "ResNet block", ""],
    b5: ["data", 870, 236, 130, 46, "sortie", "C_{out}×2H×2W"],
  },
  edges: ["a0>a1", "a1>a2", "a2>a3", "b0>b1", "b1>b2", "b2>b3", "b3>b4", "b4>b5"],
};
export const vqvae = {
  id: "vqvae", title: "La quantification vectorielle", w: 1080, h: 330,
  nodes: {
    x: ["data", 56, 100, 76, 48, "x", "1×32×32", { info: { r: "Image." } }],
    e: ["conv", 180, 100, 110, 74, "Encodeur", "↓8", { trap: 0.9, info: { c: Q + "#47", r: "L’encodeur du VAE avec trois réductions au lieu de deux. Sa sortie est déterministe : ni μ, ni σ.", o: "4×4×4" } }],
    pq: ["conv", 318, 100, 96, 52, "Conv 1×1", "pré-quant", { info: { c: Q + "#50", r: "Aligne les canaux sur la dimension du codebook." } }],
    ze: ["data", 440, 100, 84, 48, "z_e", "4×4×4", { info: { o: "B×4×4×4", r: "16 vecteurs continus de dimension 4 par image." } }],
    nn: ["norm", 610, 100, 170, 66, "Plus proche voisin", "argmin_k ‖z_e − e_k‖", { info: { c: Q + "#18-22", r: "Chaque vecteur z_e est remplacé par le vecteur le plus proche du codebook, indépendamment de sa position.", m: "k^\\star=\\arg\\min_k\\lVert z_e-e_k\\rVert_2" } }],
    cb: ["lin", 610, 235, 190, 62, "Codebook", "8192 vecteurs de dim. 4", { stack: 2, info: { c: Q + "#13", o: "8192×4", r: "Une table de 8192 vecteurs appris. L’indice de chacun se code sur 13 bits." } }],
    zq: ["data", 780, 100, 84, 48, "z_q", "4×4×4", { info: { r: "Le latent quantifié : chaque position contient un vecteur du codebook.", c: Q + "#28" } }],
    pp: ["conv", 892, 100, 84, 52, "Conv 1×1", "post-quant", { info: { c: Q + "#51", r: "Retour aux canaux du décodeur." } }],
    d: ["conv", 1010, 100, 90, 74, "Décodeur", "↑8", { trap: -0.9, info: { c: Q + "#48", r: "Même décodeur que le VAE." } }],
  },
  edges: ["x>e", "e>pq", "pq>ze", "ze>nn", "cb>nn", "nn>zq", "zq>pp", "pp>d",
    { p: "zq:t>ze:t", via: [[null, 28], [440, null]], k: "loop", back: true, l: "gradient recopié tel quel (straight-through)", at: [610, 21] }],
  notes: [{ x: 120, y: 226, a: "start", t: "argmin n’a pas de gradient. On écrit donc" }, { x: 120, y: 248, a: "start", t: "z_q = z_e + (z_q − z_e).detach()", c: "strong" }, { x: 120, y: 270, a: "start", t: "forward : z_q ; backward : l’identité." }],
};
export const aeTrain = {
  id: "ae-train", title: "Entraîner l’autoencodeur : deux pas en alternance", w: 1100, h: 620,
  groups: [{ x: 8, y: 8, w: 1084, h: 432, t: "1 · Entraîner l’autoencodeur, discriminateur gelé" }, { x: 8, y: 456, w: 1084, h: 156, t: "2 · Entraîner le discriminateur, reconstruction détachée" }],
  nodes: {
    x: ["data", 70, 150, 84, 48, "x", "réelle", { info: { r: "Image d’origine." } }],
    ae: ["conv", 215, 240, 150, 70, "Autoencodeur", "VAE ou VQ-VAE", { to: "vae", info: { r: "Le réseau entraîné à ce pas.", c: V + "#91-117" } }],
    xh: ["data", 380, 240, 96, 48, "x̂", "reconstruite", { info: { r: "La reconstruction." } }],
    l1: ["norm", 620, 90, 220, 52, "Pixels", "|x − x̂|", { info: { r: "La perte L1. Son minimiseur est la médiane conditionnelle : des bords plus francs qu’avec la L2, mais pas de texture.", m: "\\lVert x-\\hat x\\rVert_1", c: "stable_diffusion/train_vae.py#65" } }],
    lp: ["conv", 620, 180, 220, 58, "LPIPS", "distance dans les features de VGG16", { to: "lpips", frozen: true, info: { r: "Une distance entre features de VGG16, dont les poids sont gelés. Elle pénalise la perte de texture.", c: "stable_diffusion/autoencoder/lpips.py#57-97" } }],
    gan: ["conv", 620, 280, 220, 58, "Discriminateur", "logits de x̂, par patch", { to: "patchgan", frozen: true, info: { r: "Gelé pendant ce pas : son gradient traverse x̂ et n’entraîne que l’autoencodeur. Activé après disc_start pas, quand la reconstruction est déjà correcte.", c: "stable_diffusion/train_vae.py#69-72" } }],
    reg: ["norm", 620, 380, 220, 58, "Régularisation du latent", "KL (VAE) · codebook (VQ-VAE)", { info: { r: "La KL pour le VAE, de poids 10⁻⁶ : elle borne l’amplitude du latent sans lui imposer une loi N(0, I). Pour le VQ-VAE, les pertes de codebook et de commitment.", m: "\\mathcal L_{KL}=-\\tfrac12\\textstyle\\sum(1+\\log\\sigma^2-\\mu^2-\\sigma^2)", c: "config.yaml#75-80" } }],
    sum: ["op", 865, 235, 36, 36, "Σ", "", { info: { r: "Somme pondérée, poids dans config.yaml.", c: "config.yaml#75-80" } }],
    L: ["loss", 1000, 235, 140, 50, "ℒ autoenc.", "", { info: { r: "Son propre optimiseur, qui ne touche pas au discriminateur.", c: "stable_diffusion/train_vae.py#39-40" } }],
    r2: ["data", 215, 512, 150, 40, "x", "", { info: { r: "Cette fois l’image réelle entre aussi dans le discriminateur." } }], f2: ["data", 215, 576, 150, 40, "x̂, sans gradient", "", { fs: 13, info: { r: "Détachée du graphe : ce pas ne modifie pas l’autoencodeur.", m: "\\mathrm{sg}(\\hat x)" } }],
    d2: ["conv", 620, 544, 220, 58, "Discriminateur PatchGAN", "un logit par patch", { to: "patchgan", info: { r: "Il apprend à classer x comme réelle et x̂ comme reconstruite, patch par patch.", c: "stable_diffusion/train_vae.py#81-93" } }],
    l2: ["loss", 1000, 544, 140, 50, "ℒ discr.", ""],
  },
  edges: [{ p: "x:b>ae:l" }, "ae>xh", { p: "x:t>l1:l", via: [[null, 78], [500, 78], [500, 90]] }, { p: "xh:t>l1:l+12", via: [[380, 102]] }, { p: "x:r>lp:l-14", m: 440 }, { p: "xh:r>lp:l+14", m: 470 }, { p: "xh:r>gan:l", m: 470 }, { p: "ae:b>reg:l", l: "μ, σ^2 ou z_e, z_q", at: [370, 373] },
    { p: "l1:r>sum:t", l: "1", at: [775, 83] }, { p: "lp:r>sum:l", l: "1", at: [775, 173], m: 800 }, { p: "gan:r>sum:l", l: "0,5 ou adaptatif", at: [800, 298], m: 800 }, { p: "reg:r>sum:b", l: "10^{−6} ou 1", at: [795, 373] }, "sum>L",
    { p: "r2:r>d2:l-12" }, { p: "f2:r>d2:l+12" }, { p: "d2>l2", l: "x : réelle, x̂ : reconstruite" }],
};
export const lpips = {
  id: "lpips", title: "LPIPS : une distance entre features", w: 1080, h: 330,
  nodes: {
    x: ["data", 56, 60, 70, 44, "x", "", { info: { r: "Image réelle, répétée sur 3 canaux si elle est en niveaux de gris." } }],
    xh: ["data", 56, 150, 70, 44, "x̂", "", { info: { r: "Image reconstruite." } }],
    sc: ["norm", 180, 105, 110, 60, "Normaliser", "stats ImageNet", { info: { c: "stable_diffusion/autoencoder/lpips.py#5-12", r: "Les statistiques d’ImageNet, sur lesquelles VGG16 a été entraîné." } }],
    ...Object.fromEntries([64, 128, 256, 512, 512].flatMap((c, i) => [
      ["v" + i, ["conv", 320 + i * 128, 105, 88, 104 - i * 13, "VGG " + (i + 1), c + " canaux", { frozen: true, info: { o: c + " canaux", c: "stable_diffusion/autoencoder/lpips.py#25-50", r: i ? "Tranche " + (i + 1) + " de VGG16. Le champ réceptif s’élargit avec la profondeur." : "VGG16 gelé, dont on relève cinq couches. Les deux images sont évaluées séparément, avec les mêmes poids." } }]],
      ["d" + i, ["norm", 320 + i * 128, 225, 104, 52, "Écart²", "pondéré par canal", { info: { c: "stable_diffusion/autoencoder/lpips.py#83-88", r: "Les vecteurs de features sont normalisés sur les canaux, puis comparés. L’écart au carré est pondéré par canal (Conv 1×1), puis moyenné sur les positions.", m: "w_\\ell\\cdot\\Big(\\tfrac{f_\\ell}{\\lVert f_\\ell\\rVert}-\\tfrac{\\hat f_\\ell}{\\lVert\\hat f_\\ell\\rVert}\\Big)^2" } }]]])),
    s: ["op", 940, 225, 36, 36, "Σ", "", { info: { r: "La somme des cinq écarts : bords et textures fines dans les premières couches, parties d’objets dans les dernières." } }],
    o: ["loss", 1028, 225, 76, 44, "LPIPS", "", { info: { r: "La somme des cinq écarts : bords et textures fines dans les premières couches, parties d’objets dans les dernières." } }],
  },
  edges: [{ p: "x:r>sc:l-12" }, { p: "xh:r>sc:l+12" }, "sc>v0", "v0>v1", "v1>v2", "v2>v3", "v3>v4", ...[0, 1, 2, 3, 4].map(i => `v${i}>d${i}`), "s>o",
    ...[0, 1, 2, 3, 4].map(i => ({ p: `d${i}:b>s:b`, via: [[null, 285], [940, null]] }))],
};
export const patchgan = {
  id: "patchgan", title: "PatchGAN : un logit par patch", w: 1000, h: 230,
  nodes: {
    x: ["data", 55, 105, 76, 100, "x ou x̂", "1×32×32", { info: { r: "Image réelle ou reconstruite." } }],
    ...Object.fromEntries([[64, "16×16", "s2", 90], [128, "8×8", "s2", 74], [256, "4×4", "s2", 60], [512, "3×3", "s1", 54]].map(([c, r, s, h], i) => ["c" + i, ["conv", 195 + i * 150, 105, 116, h, "Conv 4×4 " + s, `${c}×${r}`, { info: { o: `${c}×${r}`, c: "stable_diffusion/autoencoder/discriminator.py#13-25", r: i ? "Conv, BatchNorm, LeakyReLU(0,2)." : "Conv et LeakyReLU, sans normalisation sur la première couche." } }]])),
    o: ["conv", 785, 105, 100, 50, "Conv 4×4 s1", "1×2×2", { info: { c: "stable_diffusion/autoencoder/discriminator.py#27-29", r: "Pas de sigmoïde : la sortie est une carte de logits." } }],
    l: ["data", 920, 105, 100, 50, "logits", "un par patch", { info: { r: "Chaque logit a un champ réceptif de 70 pixels. Sur une image de 32×32, il couvre donc l’image entière." } }],
  },
  edges: ["x>c0", "c0>c1", "c1>c2", "c2>c3", "c3>o", "o>l"],
  notes: [{ x: 490, y: 200, t: "Chaque logit ne dépend que d’un patch : le discriminateur évalue la texture, pas la composition" }],
};

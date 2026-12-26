// DDPM / DDIM et U-Net, avec les dimensions de config.yaml (channels 64-128-256, image 1×32×32).
export const ddpmTrain = {
  id: "ddpm-train", title: "DDPM : une itération d’entraînement", w: 1000, h: 300,
  nodes: {
    x0: ["data", 70, 70, 96, 44, "x_0", "image propre", { info: { o: "B×1×32×32", r: "Une image du dataset, ramenée dans [−1, 1].", c: "dataset.py#9-19" } }],
    t: ["cond", 70, 170, 96, 40, "t", "~ U{0…T−1}", { info: { o: "B", r: "Un timestep tiré uniformément pour chaque image : un batch couvre des niveaux de bruit très différents.", c: "ddpm/diffusion.py#17" } }],
    eps: ["data", 70, 246, 96, 44, "ε", "~ N(0, I)", { info: { o: "B×1×32×32", r: "Le bruit ajouté, qui est aussi la cible de la régression.", m: "\\varepsilon\\sim\\mathcal N(0,I)", c: "ddpm/diffusion.py#18" } }],
    qs: ["norm", 275, 110, 176, 66, "q_sample", "√ᾱ_t x_0 + √(1−ᾱ_t) ε", { info: { i: "x_0, t, ε", o: "B×1×32×32", r: "Calcule x_t en un tirage par la forme fermée, sans parcourir la chaîne. Aucun paramètre appris.", m: "x_t=\\sqrt{\\bar\\alpha_t}\\,x_0+\\sqrt{1-\\bar\\alpha_t}\\,\\varepsilon", c: "ddpm/noise_scheduler.py#26-31" } }],
    xt: ["data", 440, 110, 70, 44, "x_t", "", { info: { o: "B×1×32×32", r: "L’image bruitée au niveau t." } }],
    unet: ["conv", 590, 110, 150, 84, "U-Net  ε_θ", "7,68 M paramètres", { to: "unet", info: { i: "B×1×32×32, t", o: "B×1×32×32", r: "Le seul composant appris. Il prédit le bruit contenu dans x_t, connaissant le timestep.", m: "\\hat\\varepsilon=\\varepsilon_\\theta(x_t,t)", c: "ddpm/u_net.py#130-202" } }],
    eh: ["data", 740, 110, 70, 44, "ε̂", "", { info: { o: "B×1×32×32", r: "Le bruit prédit, de la même forme que l’entrée." } }],
    loss: ["loss", 890, 170, 140, 50, "MSE", "‖ε − ε̂‖^2", { info: { r: "La perte simplifiée de DDPM. C’est l’ELBO, une fois retiré le facteur qui pondère chaque timestep.", m: "\\mathcal L_{simple}=\\mathbb E\\,\\lVert\\varepsilon-\\varepsilon_\\theta(x_t,t)\\rVert^2", c: "ddpm/diffusion.py#21" } }],
  },
  edges: ["x0>qs:l-15", { p: "t:r>qs:l+15", k: "cond" }, { p: "eps:r>qs:b", }, "qs>xt", "xt>unet", { p: "t:r>unet:b", k: "cond" }, "unet>eh", "eh:r>loss:t", { p: "eps:r>loss:b" }],
};

export const ddpmSample = {
  id: "ddpm-sample", title: "DDPM : la boucle d’échantillonnage", w: 1000, h: 312,
  groups: [{ x: 160, y: 20, w: 690, h: 242, t: "répété pour t = T−1 … 0" }],
  nodes: {
    xT: ["data", 75, 127, 96, 44, "x_T", "~ N(0, I)", { info: { o: "B×1×32×32", r: "Le bruit initial. Avec les bruits z ajoutés ensuite, c’est la seule source d’aléa de la génération.", c: "ddpm/diffusion.py#26" } }],
    unet: ["conv", 260, 127, 140, 74, "U-Net  ε_θ", "prédit ε̂", { to: "unet", info: { i: "x_t, t", o: "ε̂", r: "Le même réseau, évalué T = 1000 fois : c’est l’essentiel du coût de DDPM.", c: "ddpm/diffusion.py#31" } }],
    mean: ["norm", 460, 127, 176, 74, "p_mean", "x_t moins une\nfraction de ε̂", { info: { r: "Moyenne de p_θ(x_{t−1} | x_t) : celle du posterior, où le bruit ε est remplacé par sa prédiction.", m: "\\mu_\\theta=\\tfrac{1}{\\sqrt{\\alpha_t}}\\Big(x_t-\\tfrac{\\beta_t}{\\sqrt{1-\\bar\\alpha_t}}\\varepsilon_\\theta\\Big)", c: "ddpm/noise_scheduler.py#34-37" } }],
    add: ["op", 610, 127, 32, 32, "+", "", { info: { r: "On échantillonne la gaussienne en ajoutant σ_t z à la moyenne, sauf à la dernière itération (t = 0 dans le code).", m: "x_{t-1}=\\mu_\\theta+\\sigma_t z", c: "ddpm/diffusion.py#33-40" } }],
    z: ["data", 610, 217, 120, 44, "σ_t z", "z ~ N(0, I)", { info: { r: "Un bruit indépendant, d’écart-type √β̃_t.", m: "\\tilde\\beta_t=\\beta_t\\frac{1-\\bar\\alpha_{t-1}}{1-\\bar\\alpha_t}", c: "ddpm/noise_scheduler.py#24" } }],
    xp: ["data", 760, 127, 90, 44, "x_{t−1}", "un peu moins bruité", { w: 110, info: { r: "La sortie devient l’entrée de l’itération suivante." } }],
    x0: ["data", 930, 127, 96, 44, "x_0", "image générée", { info: { o: "B×1×32×32", r: "Ramenée de [−1, 1] à [0, 1] pour l’affichage.", c: "ddpm/diffusion.py#42" } }],
  },
  edges: ["xT>unet", { p: "xT:t>mean:t", via: [[null, 64], [460, null]], k: "skip", l: "x_t et t", at: [300, 58] }, "unet>mean", "mean>add", { p: "z:t>add:b" }, "add>xp", "xp>x0", { p: "xp:b>unet:b", via: [[null, 284], [260, null]], k: "loop", back: true, l: "x_{t−1} devient x_t", at: [430, 278] }],
};

export const ddimFamille = {
  id: "ddim-famille", title: "Deux processus, les mêmes lois q(x_t | x_0)", w: 1000, h: 400,
  groups: [{ x: 10, y: 10, w: 980, h: 130, t: "DDPM, markovien : chaque état ne dépend que du précédent" }, { x: 10, y: 160, w: 980, h: 230, t: "DDIM, non markovien : x_T d’abord, puis chaque état sachant x_0 et l’état plus bruité" }],
  nodes: {
    ...Object.fromEntries([0, 1, 2, 3, 4].map(i => ["a" + i, ["data", 100 + i * 200, 88, 78, 42, ["x_0", "x_1", "x_2", "…", "x_T"][i], "", i === 3 ? { ghost: true } : { info: { r: "Une transition du forward process. Leur composition donne la marginale q(x_t | x_0).", m: "q(x_t|x_{t-1})=\\mathcal N(\\sqrt{\\alpha_t}x_{t-1},\\beta_tI)" } }]])),
    ...Object.fromEntries([0, 1, 2, 3, 4].map(i => ["b" + i, ["data", 100 + i * 200, 330, 78, 42, ["x_0", "x_1", "x_2", "…", "x_T"][i], "", i === 3 ? { ghost: true } : { info: { r: i === 4 ? "Échantillonné en premier, directement à partir de x_0." : i ? "Dépend de x_0 et de l’état plus bruité. Sa marginale q(x_t | x_0) est la même que dans DDPM." : "L’image, dont dépendent tous les états.", m: "q_\\sigma(x_{t-1}|x_t,x_0)" } }]])),
  },
  edges: ["a0>a1", "a1>a2", "a2>a3", "a3>a4", "b4>b3", "b3>b2", "b2>b1",
    { p: "b0:t-20>b4:t", via: [[null, 206], [900, null]], k: "cond", l: "q(x_T | x_0), en un tirage", at: [500, 200] }, { p: "b0:t>b2:t", via: [[null, 232], [500, null]], k: "cond" }, { p: "b0:t+20>b1:t", via: [[null, 258], [300, null]], k: "cond" }],
};

const D = "ddpm/u_net.py";
export const unet = {
  id: "unet", title: "Le U-Net de mon repo", w: 1100, h: 540,
  nodes: {
    x: ["data", 58, 110, 84, 48, "x_t", "1×32×32", { info: { o: "B×1×32×32", r: "Image bruitée (MNIST redimensionné en 32×32)." } }],
    init: ["conv", 172, 110, 104, 56, "Conv 3×3", "64×32×32", { info: { i: "1×32×32", o: "64×32×32", r: "Passe des pixels à 64 cartes de features, sans changer la résolution.", c: D + "#148" } }],
    d0: ["conv", 316, 110, 136, 66, "DownBlock 1", "128×32×32", { to: "downblock", badge: "t", info: { i: "64×32×32", o: "128×16×16, plus un skip 128×32×32", r: "Un ResNet block (64 → 128 canaux), une attention facultative, puis la réduction. La skip connection est prélevée avant la réduction.", c: D + "#63-86" } }],
    ds0: ["res", 316, 192, 116, 34, "↓2  Conv 4×4", "", { info: { i: "128×32×32", o: "128×16×16", r: "Convolution de pas 2 : la réduction de résolution est apprise, contrairement à un max-pooling.", c: D + "#76" } }],
    d1: ["conv", 436, 278, 136, 66, "DownBlock 2", "256×16×16", { to: "downblock", badge: "t", info: { i: "128×16×16", o: "256×8×8, plus un skip 256×16×16", r: "Le même bloc, à une résolution divisée par deux et avec deux fois plus de canaux.", c: D + "#63-86" } }],
    ds1: ["res", 436, 360, 116, 34, "↓2  Conv 4×4", "", { info: { i: "256×16×16", o: "256×8×8", c: D + "#76", r: "Seconde réduction, avant le bottleneck." } }],
    mid: ["attn", 566, 452, 176, 66, "Bottleneck", "256×8×8", { to: "bottleneck", badge: "t", info: { i: "256×8×8", o: "256×8×8", r: "Un ResNet block, une self-attention, un ResNet block. À 8×8, l’attention ne porte que sur 64 tokens : c’est là qu’elle coûte le moins.", c: D + "#88-99" } }],
    us0: ["res", 696, 360, 124, 34, "↑2  ConvT 4×4", "", { info: { i: "256×8×8", o: "256×16×16", r: "Convolution transposée de pas 2.", c: D + "#106" } }],
    u0: ["conv", 696, 278, 136, 66, "UpBlock 1", "128×16×16", { to: "upblock", badge: "t", info: { i: "256×16×16 concaténé au skip 256×16×16", o: "128×16×16", r: "La skip connection apporte les hautes fréquences perdues par la réduction. Après concaténation, le ResNet block passe de 512 à 128 canaux.", c: D + "#101-128" } }],
    us1: ["res", 816, 192, 124, 34, "↑2  ConvT 4×4", "", { info: { i: "128×16×16", o: "128×32×32", c: D + "#106", r: "Retour à la résolution de départ." } }],
    u1: ["conv", 816, 110, 136, 66, "UpBlock 2", "64×32×32", { to: "upblock", badge: "t", info: { i: "128×32×32 concaténé au skip 128×32×32", o: "64×32×32", r: "Le même bloc, à la résolution de l’entrée. Il reçoit la skip connection du DownBlock 1.", c: D + "#197-200" } }],
    out: ["conv", 948, 110, 96, 56, "GN·SiLU\nConv 3×3", "", { info: { i: "64×32×32", o: "1×32×32", r: "Projection finale vers le nombre de canaux de l’image.", c: D + "#178-182" } }],
    eps: ["data", 1046, 110, 72, 48, "ε̂", "1×32×32", { info: { o: "B×1×32×32", r: "Le bruit prédit : même forme que l’entrée." } }],
    t: ["cond", 58, 452, 60, 40, "t", "", { info: { o: "B", r: "L’instant de diffusion, un entier." } }],
    temb: ["cond", 208, 452, 164, 56, "Time embedding", "128 valeurs", { to: "time-emb", info: { i: "t", o: "B×128", r: "Encode le niveau de bruit en un vecteur, transmis à tous les ResNet blocks.", c: D + "#141-146" } }],
  },
  edges: ["x>init", "init>d0", "d0>ds0", { p: "ds0:b>d1:l" }, "d1>ds1", { p: "ds1:b>mid:l" }, { p: "mid:r>us0:b" }, "us0>u0", { p: "u0:r>us1:b" }, "us1>u1", "u1>out", "out>eps", "t>temb",
    { p: "d0:r>u1:l", k: "skip", l: "skip 128×32×32" }, { p: "d1:r>u0:l", k: "skip", l: "skip 256×16×16" }],
  notes: [{ x: 126, y: 505, t: "injecté dans chaque bloc marqué", a: "start" }],
  marks: [{ x: 112, y: 501 }],
};

export const timeEmb = {
  id: "time-emb", title: "Le time embedding", w: 820, h: 130,
  nodes: {
    t: ["cond", 50, 62, 60, 42, "t", "B", { info: { o: "B", r: "Un entier entre 0 et 999." } }],
    sin: ["cond", 205, 62, 170, 56, "Sinusoïdes", "sin(ω_i t), cos(ω_i t)", { info: { i: "B", o: "B×128", r: "64 fréquences, en progression géométrique de 1 à 1/10000. Les plus élevées distinguent t et t+1, les plus basses situent t dans l’intervalle.", m: "\\omega_i=10000^{-i/(d/2-1)}", c: D + "#5-15" } }],
    l1: ["lin", 375, 62, 100, 56, "Linear", "128 → 512", { info: { i: "B×128", o: "B×512", r: "Élargit ×4.", c: D + "#143" } }],
    act: ["norm", 482, 62, 64, 56, "SiLU", "", { info: { r: "x · sigmoïde(x)", c: D + "#144" } }],
    l2: ["lin", 590, 62, 100, 56, "Linear", "512 → 128", { info: { i: "B×512", o: "B×128", c: D + "#145", r: "Revient à la dimension de l’embedding." } }],
    o: ["cond", 740, 62, 96, 46, "t_{emb}", "B×128", { info: { o: "B×128", r: "Transmis à chaque ResNet block, qui le projette à son nombre de canaux." } }],
  },
  edges: ["t>sin", "sin>l1", "l1>act", "act>l2", "l2>o"],
};

export const resblock = {
  id: "resblock", title: "ResNet block", w: 1060, h: 330,
  nodes: {
    x: ["data", 60, 150, 84, 46, "x", "C_{in}×H×W", { info: { o: "B×C_{in}×H×W", r: "Les features entrantes." } }],
    n1: ["norm", 178, 150, 92, 46, "GroupNorm", "", { info: { r: "Normalise par groupes de canaux (8 groupes). Indépendant de la taille du batch, contrairement à BatchNorm.", c: D + "#23" } }],
    a1: ["norm", 270, 150, 60, 46, "SiLU", "", { info: { r: "Activation lisse : x · sigmoïde(x).", c: D + "#24" } }],
    c1: ["conv", 372, 150, 104, 52, "Conv 3×3", "C_{in} → C_{out}", { info: { i: "B×C_{in}×H×W", o: "B×C_{out}×H×W", r: "C’est ici que le nombre de canaux change.", c: D + "#25" } }],
    add1: ["op", 478, 150, 32, 32, "+", "", { info: { r: "Le timestep ajoute à chaque canal une valeur, la même pour tous les pixels : un décalage additif des features.", m: "h\\leftarrow h+\\mathrm{Linear}(\\mathrm{SiLU}(t_{emb}))[:,:,\\mathrm{None},\\mathrm{None}]", c: D + "#45" } }],
    n2: ["norm", 580, 150, 92, 46, "GroupNorm", "", { info: { c: D + "#34", r: "Seconde normalisation, après l’ajout du timestep." } }],
    a2: ["norm", 672, 150, 60, 46, "SiLU", "", { info: { c: D + "#35", r: "Seconde activation." } }],
    c2: ["conv", 774, 150, 104, 52, "Conv 3×3", "C_{out} → C_{out}", { info: { c: D + "#36", r: "Seconde convolution, à largeur constante." } }],
    add2: ["op", 886, 150, 32, 32, "+", "", { info: { r: "L’entrée x, éventuellement projetée, est ajoutée à la sortie des convolutions.", m: "y=F(x,t)+W_{1\\times1}\\,x", c: D + "#47" } }],
    y: ["data", 990, 150, 90, 46, "y", "C_{out}×H×W", { info: { o: "B×C_{out}×H×W", r: "Sortie du bloc, même résolution." } }],
    res: ["conv", 478, 45, 210, 40, "Conv 1×1 ou identité", "", { info: { r: "Le bloc n’apprend qu’une correction de x, et le gradient atteint x sans traverser les convolutions. Conv 1×1 si C_{in} ≠ C_{out}, identité sinon.", c: D + "#40" } }],
    te: ["cond", 60, 275, 84, 46, "t_{emb}", "128", { info: { o: "B×128", r: "Le time embedding, commun à tous les blocs." } }],
    ta: ["norm", 195, 275, 60, 46, "SiLU", "", { info: { c: D + "#29", r: "Activation avant projection." } }],
    tl: ["lin", 330, 275, 120, 52, "Linear", "128 → C_{out}", { info: { i: "B×128", o: "B×C_{out}", r: "Une projection propre à chaque bloc : une valeur par canal.", c: D + "#28-31" } }],
  },
  edges: ["x>n1", "n1>a1", "a1>c1", "c1>add1", "add1>n2", "n2>a2", "a2>c2", "c2>add2", "add2>y",
    { p: "x:t>res:l", k: "skip" }, { p: "res:r>add2:t", k: "skip" }, { p: "te>ta", k: "cond" }, { p: "ta>tl", k: "cond" }, { p: "tl:r>add1:b", k: "cond", l: "C_{out}×1×1", at: [430, 268] }],
};

export const attnblock = {
  id: "attnblock", title: "Bloc d’attention sur une image", w: 1150, h: 300,
  nodes: {
    x: ["data", 60, 165, 84, 46, "x", "C×H×W", { info: { o: "B×C×H×W", r: "Les features, C canaux sur une grille H×W." } }],
    n: ["norm", 175, 165, 92, 46, "GroupNorm", "", { info: { c: D + "#52", r: "Pré-normalisation." } }],
    r1: ["norm", 300, 165, 112, 52, "Aplatir", "HW × C", { info: { i: "B×C×H×W", o: "B×HW×C", r: "Chaque position devient un token de dimension C.", c: D + "#58" } }],
    q: ["lin", 430, 95, 78, 40, "Q", "", { info: { m: "Q=hW_Q", r: "Une requête par token." } }],
    k: ["lin", 430, 165, 78, 40, "K", "", { info: { m: "K=hW_K", r: "Une clé par token, comparée à toutes les requêtes." } }],
    v: ["lin", 430, 235, 78, 40, "V", "", { info: { m: "V=hW_V", r: "Une valeur par token : ce sont elles que l’on moyenne." } }],
    s: ["attn", 582, 130, 150, 56, "softmax", "QK^T / √d, 4 têtes", { info: { o: "B×têtes×HW×HW", r: "Un poids pour chaque paire de tokens. d est la dimension d’une tête, un quart des canaux. Le coût en (HW)² impose de placer l’attention aux basses résolutions.", m: "A=\\mathrm{softmax}\\!\\left(QK^\\top/\\sqrt d\\right)" } }],
    m: ["op", 712, 165, 32, 32, "×", "", { info: { r: "Moyenne des valeurs, pondérée par A.", m: "h=A\\,V" } }],
    wo: ["lin", 795, 165, 70, 40, "W_O", "", { info: { r: "Concatène les sorties des 4 têtes et les combine linéairement.", c: D + "#53" } }],
    r2: ["norm", 905, 165, 112, 52, "Reformer", "C × H × W", { info: { c: D + "#60", r: "Retour au format image." } }],
    add: ["op", 1002, 165, 32, 32, "+", "", { info: { c: D + "#61", r: "Connexion résiduelle." } }],
    y: ["data", 1090, 165, 84, 46, "y", "C×H×W", { info: { o: "B×C×H×W", r: "Même forme que l’entrée." } }],
  },
  edges: ["x>n", "n>r1", { p: "r1:r>q:l" }, "r1>k", { p: "r1:r>v:l" }, { p: "q:r>s:l-10" }, { p: "k:r>s:l+12" }, { p: "s:r>m:t" }, { p: "v:r>m:b" }, "m>wo", "wo>r2", "r2>add", "add>y", { p: "x:t>add:t", via: [[null, 35], [1002, null]], k: "skip" }],
};

export const downblock = {
  id: "downblock", title: "DownBlock", w: 860, h: 230,
  nodes: {
    x: ["data", 60, 145, 84, 46, "x", "C_{in}×H×W", { info: { r: "Sortie de l’étage précédent." } }],
    r: ["conv", 215, 145, 150, 60, "ResNet block", "C_{in} → C_{out}", { to: "resblock", badge: "t", info: { r: "num_layers blocs à la suite (1 dans ma config). Seul le premier change le nombre de canaux.", c: D + "#67-73" } }],
    a: ["attn", 400, 145, 130, 60, "Attention", "si has_attn", { to: "attnblock", info: { r: "Optionnelle, étage par étage, via has_attn dans config.yaml. Désactivée par défaut sur MNIST.", c: D + "#75" } }],
    d: ["res", 600, 145, 130, 60, "↓2  Conv 4×4", "pas 2", { info: { i: "C_{out}×H×W", o: "C_{out}×H/2×W/2", r: "Réduction de résolution apprise.", c: D + "#76" } }],
    y: ["data", 780, 145, 110, 46, "sortie", "C_{out}×H/2×W/2", { info: { r: "Vers le bloc suivant de l’encodeur." } }],
    s: ["data", 780, 45, 110, 46, "skip", "C_{out}×H×W", { info: { r: "Prélevée avant la réduction, transmise à l’UpBlock de même résolution.", c: D + "#83" } }],
  },
  edges: ["x>r", "r>a", "a>d", "d>y", { p: "a:t>s:l", k: "skip" }],
};
export const upblock = {
  id: "upblock", title: "UpBlock", w: 860, h: 230,
  nodes: {
    x: ["data", 62, 145, 96, 46, "x", "C_{in}×H/2×W/2", { info: { r: "Sortie du bloc précédent, à une résolution deux fois plus basse." } }],
    u: ["res", 215, 145, 130, 60, "↑2  ConvT 4×4", "pas 2", { info: { i: "C_{in}×H/2×W/2", o: "C_{in}×H×W", r: "Convolution transposée apprise.", c: D + "#106" } }],
    s: ["data", 62, 45, 96, 46, "skip", "C_{in}×H×W", { info: { r: "Les features du DownBlock de même résolution." } }],
    c: ["op", 335, 145, 34, 34, "‖", "", { info: { o: "2C_{in}×H×W", r: "Concaténation sur les canaux : la convolution suivante apprend des poids distincts pour chaque source.", c: D + "#123" } }],
    r: ["conv", 470, 145, 150, 60, "ResNet block", "2C_{in} → C_{out}", { to: "resblock", badge: "t", info: { r: "Combine les deux sources et réduit le nombre de canaux.", c: D + "#109-116" } }],
    a: ["attn", 640, 145, 116, 60, "Attention", "si has_attn", { to: "attnblock", info: { c: D + "#118", r: "Facultative, comme dans l’encodeur." } }],
    y: ["data", 790, 145, 96, 46, "sortie", "C_{out}×H×W", { info: { r: "Vers le bloc suivant du décodeur." } }],
  },
  edges: ["x>u", "u>c", { p: "s:r>c:t", k: "skip" }, "c>r", "r>a", "a>y"],
};
export const bottleneck = {
  id: "bottleneck", title: "Bottleneck", w: 780, h: 130,
  nodes: {
    x: ["data", 60, 68, 84, 46, "x", "256×8×8", { info: { r: "Les features à la plus basse résolution." } }],
    r1: ["conv", 210, 68, 140, 56, "ResNet block", "256 → 256", { to: "resblock", badge: "t", info: { c: D + "#91", r: "Premier ResNet block, à largeur constante." } }],
    a: ["attn", 385, 68, 130, 56, "Attention", "64 tokens", { to: "attnblock", info: { c: D + "#92", r: "8×8 = 64 tokens : la matrice d’attention n’a que 64×64 coefficients." } }],
    r2: ["conv", 560, 68, 140, 56, "ResNet block", "256 → 256", { to: "resblock", badge: "t", info: { c: D + "#93", r: "Second ResNet block, à largeur constante." } }],
    y: ["data", 715, 68, 84, 46, "y", "256×8×8", { info: { r: "Vers le décodeur." } }],
  },
  edges: ["x>r1", "r1>a", "a>r2", "r2>y"],
};

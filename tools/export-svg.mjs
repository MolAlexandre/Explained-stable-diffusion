// Exporte les schémas du README en SVG autonomes, en anglais, en clair et en sombre.
//   node tools/export-svg.mjs <dossier de sortie>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { render, SVG_CSS } from "../assets/js/blocs.js";
import { schemas } from "../assets/js/schemas/index.js";

const EN = {
  "Entraîner l'autoencodeur : deux pas en alternance": "Training the autoencoder: two alternating steps", "1 · Entraîner l'autoencodeur, discriminateur gelé": "1 · Train the autoencoder, discriminator frozen", "2 · Entraîner le discriminateur, reconstruction détachée": "2 · Train the discriminator, reconstruction detached",
  "Discriminateur": "Discriminator", "x̂ passe-t-elle pour vraie ?": "does x̂ look real?", "μ, σ^2 ou z_e, z_q": "μ, σ^2 or z_e, z_q", "0,5 ou adaptatif": "0.5 or adaptive", "x̂, sans gradient": "x̂, no gradient", "un verdict par région": "one verdict per region",
  "x : réelle, x̂ : reconstruite": "x: real, x̂: reconstructed", "logits de x̂, par patch": "logits of x̂, per patch", "un logit par patch": "one logit per patch", "ℒ discr.": "ℒ disc.", "reçoit le timestep t": "receives the timestep t", "QK^T / √d, 4 têtes": "QK^T / √d, 4 heads",
  "image propre": "clean image", "7,68 M paramètres": "7.68 M parameters", "DDPM : une itération d'entraînement": "DDPM: one training step", "Embedding temporel": "Time embedding", "128 valeurs": "128 values",
  "injecté dans chaque bloc marqué": "injected into every marked block", "Le U-Net de mon repo": "U-Net", "Conv 1×1 ou identité": "Conv 1×1 or identity",
  "Encodeur · 1,40 M paramètres": "Encoder · 1.40 M parameters", "Décodeur · 1,47 M paramètres": "Decoder · 1.47 M parameters", "Le VAE de mon repo": "VAE", "Encodeur": "Encoder", "Décodeur": "Decoder", "pré-quant": "pre-quant", "Plus proche voisin": "Nearest neighbour",
  "8192 vecteurs de dim. 4": "8192 vectors of dim. 4", "gradient recopié tel quel (straight-through)": "gradient copied through (straight-through)", "argmin n'a pas de gradient. On écrit donc": "argmin has no gradient, so we write", "forward : z_q ; backward : l'identité.": "z_q forward, identity backward.", "La quantification vectorielle": "Vector quantization",
  "réelle": "real", "Autoencodeur": "Autoencoder", "VAE ou VQ-VAE": "VAE or VQ-VAE", "reconstruite": "reconstructed", "Pixels": "Pixels", "distance dans les features de VGG16": "distance in VGG16 features", "Discriminateur PatchGAN": "PatchGAN discriminator", "vrai ou faux, patch par patch": "real or fake, patch by patch", "Régularisation du latent": "Latent regularization", "ℒ autoenc.": "ℒ autoenc.", "Entraîner l'autoencodeur : quatre forces": "Autoencoder training losses", "0,5": "0.5", "10^{−6} ou 1": "10^{−6} or 1",
  "contours": "edges", "Encodeur\nde condition": "Hint\nencoder", "copie": "copy", "U-Net de base · 7,68 M paramètres, gelés": "Base U-Net · 7.68 M parameters, frozen", "Branche ControlNet · 5,92 M paramètres, entraînés": "ControlNet branch · 5.92 M parameters, trained", "skip corrigé": "corrected skip", "z_t, par une copie de la Conv 3×3": "z_t, through a copy of Conv 3×3", "ControlNet : une copie entraînable branchée sur un U-Net gelé": "ControlNet",
  "position sin-cos 2D": "2D sin-cos position", "4 blocs · 256 dim · 8 têtes": "4 blocks · 256 dim · 8 heads", "Couche finale": "Final layer", "Sinusoïdes · MLP": "Sinusoids · MLP", "sans γ, β": "no γ, β", "multi-têtes": "multi-head", "D → 6D, init. à 0": "D → 6D, zero init", "DiTBlock avec adaLN-Zero": "DiTBlock with adaLN-Zero",
  "classe y": "class y", "conditionnel": "conditional", "non conditionnel": "unconditional", "extrapolation si w > 1": "extrapolation if w > 1", "guidé": "guided", "Classifier-free guidance": "Classifier-free guidance", "Bloc d'attention sur une image": "Attention block", "Aplatir": "Flatten", "Reformer": "Reshape", "bruit": "noise",
  "CFG sans classifieur": "Classifier-free guidance", "ε guidé": "guided ε",
};
// Schémas aux tailles des vrais modèles sur le site : dans le README, celles de config.yaml.
// id : nom du fichier | nœud : [titre, sous-titre, options] | groups, notes, l (étiquettes des flèches), dans l'ordre du schéma
const REPO = {
  "sd-vue": { id: "text2img", title: "From prompt to image", groups: ["50 steps"], l: ["K, V of the cross-attention", "z_{t−1}"], nodes: {
    p: ["“a handwritten three”", "and the empty prompt"], tok: ["Tokenizer", "16 tokens"], clip: ["Text encoder", "CLIP-style, 3.2 M", { frozen: false }], ctx: ["context", "2×16×256"],
    z: ["z_T", "4×8×8"], U: ["U-Net", "34.9 M, two passes"], g: ["CFG", "w = 4"], s: ["Sampler", "DDIM"], z0: ["z_0", "4×8×8"], D: ["Decoder", "VAE, ↑4"], x: ["image", "1×32×32"] } },
  spatialtr: { id: "spatial-transformer", title: "Transformer block of the text-conditioned U-Net", groups: ["transformer block, repeated depth times"], l: ["K, V"], nodes: {
    pi: ["Input", "GN·proj"], ca: ["Cross-attn", "image ← text"], po: ["Output", "proj"], ctx: ["text context", "16×256"] } },
  "sdxl-cond": { id: "sdxl", title: "SDXL conditioning", groups: ["What the image shows", "How it is framed: micro-conditioning"], nodes: {
    c1: ["Text encoder 1", "16×256", { frozen: false }], c2: ["Text encoder 2", "16×384", { frozen: false }], ctx: ["context", "16×640"], ca: ["Cross-attention", "K, V in every transformer"], pool: ["pooled vector", "384"],
    s1: ["original size (h, w)"], s2: ["crop corner (y, x)"], s3: ["target size (h, w)"], f: ["Sinusoids", "6 numbers × 256 = 1536"], mlp: ["MLP", "1920 → 512"], rb: ["Every ResBlock"] } },
  mmdit: { title: "MM-DiT block", groups: ["text stream, its own weights", "image stream, its own weights"], notes: ["block modulated by y"], nodes: {
    att: ["Joint attention", "16 + 64 tokens"], sp: ["Split"], y: ["y", "t + pooled text"] } },
  fluxsingle: { id: "single-block", title: "Single-stream block", nodes: { x: ["[text; image]"], l1: ["Linear", "384 → 2688"], m: ["GELU", "MLP branch"], l2: ["Linear", "1920 → 384"], v: ["y"] } },
  latte: { title: "Latte: factorized space-time attention", groups: ["repeated 6 times"], nodes: {
    v: ["video", "16×1×64×64"], e: ["Encoder", "frame by frame"], p: ["Patchify", "16×64×384"], pe: ["where in the frame", "2D sin-cos"], pt: ["when in the video", "1D sin-cos, first round only"],
    s: ["Spatial block", "B·16 sequences of 64 tokens"], t: ["Temporal block", "B·64 sequences of 16 tokens"], f: ["Final\nlayer"], o: ["ε̂", "16×4×16×16"] } },
  svd: { id: "temporal-layers", title: "Temporal layers on an image U-Net", groups: ["The ResBlock becomes a video ResBlock", "Attention becomes video attention"], nodes: {
    a0: ["h", "(B·F)×C×H×W"], a1: ["ResNetBlock", "each frame alone", { frozen: true }], a2: ["ResBlock 3×1×1", "each pixel through time"], a4: ["h'", "(B·F)×C×H×W"],
    b0: ["h", "(B·F)×HW×C"], b1: ["Attention", "H·W tokens", { frozen: true }], bp: ["frame index"], b2: ["Transformer", "F tokens per position"], b4: ["h'", "(B·F)×HW×C"] } },
};
const FR = /[àâçéèêëîïôûùœ]|\b(une?|des?|les?|dans|sans|avec|ou|par|bruit|classe|gelé)\b/i, manque = new Set();
const tr = s => { if (typeof s !== "string" || !s) return s; if (s in EN) return EN[s]; const r = s.replace(/(\d),(\d)/g, "$1.$2"); if (FR.test(r)) manque.add(s); return r; };
const anglais = s => ({ ...s, title: tr(s.title), nodes: Object.fromEntries(Object.entries(s.nodes).map(([k, n]) => [k, [...n.slice(0, 5), tr(n[5]), tr(n[6]), n[7]]])), groups: s.groups?.map(g => ({ ...g, t: tr(g.t) })), notes: s.notes?.map(t => ({ ...t, t: tr(t.t) })), edges: s.edges.map(e => (typeof e === "string" ? e : { ...e, l: tr(e.l) })) });
const repo = id => {
  const s = Object.values(schemas).find(s => s.id === id), m = REPO[id]; let i = 0;
  return anglais({ ...s, id: m.id ?? id, title: m.title, groups: s.groups?.map((g, k) => ({ ...g, t: m.groups[k] })), notes: s.notes?.map((t, k) => ({ ...t, t: m.notes[k] })),
    edges: s.edges.map(e => (e.l && m.l ? { ...e, l: m.l[i++] } : e)),
    nodes: Object.fromEntries(Object.entries(s.nodes).map(([k, n]) => { const [t, u, o] = m.nodes[k] ?? [n[5], n[6]]; return [k, [...n.slice(0, 5), t, u, { ...n[7], ...o }]]; })) });
};

// Deux schémas propres au README : la carte du repo, et la diffusion latente telle qu'elle y est codée.
const carte = {
  id: "overview", title: "How the modules build on each other", w: 1060, h: 520,
  groups: [{ x: 190, y: 14, w: 230, h: 492, t: "building blocks" }, { x: 460, y: 14, w: 270, h: 492, t: "generative models" }, { x: 770, y: 14, w: 280, h: 492, t: "training, sampling, control" }],
  nodes: {
    d: ["data", 85, 155, 130, 50, "Images", "MNIST 32×32"], cap: ["data", 85, 315, 130, 50, "Captions", "from the labels"],
    un: ["conv", 305, 105, 180, 56, "U-Net", "ddpm/"], ae: ["res", 305, 205, 180, 56, "VAE · VQ-VAE", "stable_diffusion/"], te: ["lin", 305, 315, 180, 56, "Text encoder", "stable_diffusion/text/"], dt: ["attn", 305, 430, 180, 56, "DiT block", "dit/"],
    dp: ["conv", 595, 70, 210, 56, "DDPM", "pixel space"], ld: ["conv", 595, 150, 210, 56, "Latent diffusion", "class or image"], ti: ["conv", 595, 230, 210, 56, "Text to image · SDXL", "cross-attention"],
    mm: ["attn", 595, 310, 210, 56, "MM-DiT", "text, SD3 and FLUX style"], ltd: ["attn", 595, 390, 210, 56, "Latent DiT", "class"], vi: ["attn", 595, 470, 210, 56, "Video", "Latte, temporal layers"],
    cn: ["zero", 910, 110, 220, 56, "ControlNet", "Canny edges"], lo: ["zero", 910, 230, 220, 56, "LoRA", "a style from 64 images"], rf: ["norm", 910, 350, 220, 56, "Rectified flow", "predicts v instead of ε"], sa: ["norm", 910, 455, 220, 74, "Samplers", "DDIM, SDE, ODE, DPM-Solver++\nfor any model that predicts ε"],
  },
  edges: [{ p: "d:r>un:l" }, { p: "d:r>ae:l" }, "cap>te", { p: "un:r>dp:l" }, { p: "un:r>ld:l-12" }, { p: "ae:r>ld:l+12" }, { p: "ae:r>ti:l-12" }, { p: "te:r>ti:l+12" }, { p: "te:r>mm:l-12" }, { p: "dt:r>mm:l+12" }, { p: "dt:r>ltd:l" }, { p: "dt:r>vi:l" },
    { p: "dp:r>cn:l-12" }, { p: "ld:r>cn:l+12" }, "ti>lo", { p: "mm:r>rf:l-12" }, { p: "ltd:r>rf:l+12" }],
};
const ldm = {
  id: "ldm", title: "Latent diffusion", w: 1080, h: 360,
  groups: [{ x: 10, y: 14, w: 250, h: 330, t: "pixel space" }, { x: 276, y: 14, w: 560, h: 330, t: "latent space" }, { x: 852, y: 14, w: 218, h: 330, t: "conditioning" }],
  nodes: {
    x: ["data", 66, 110, 84, 50, "x", "1×32×32"], E: ["conv", 192, 110, 104, 86, "Encoder", "frozen", { trap: 0.9, frozen: true }], z: ["data", 340, 110, 84, 50, "z_0", "4×4×4"],
    q: ["norm", 510, 110, 170, 58, "q_sample", "√ᾱ_t z_0 + √(1−ᾱ_t) ε"], zt: ["data", 740, 110, 84, 50, "z_t", "4×4×4"],
    U: ["conv", 610, 260, 230, 80, "U-Net  ε_θ", "same network as DDPM, 4 channels"], zh: ["data", 370, 260, 84, 50, "ẑ_0", "4×4×4"],
    D: ["conv", 192, 260, 104, 86, "Decoder", "frozen", { trap: -0.9, frozen: true }], xh: ["data", 66, 260, 84, 50, "x̂", "1×32×32"],
    t: ["cond", 960, 90, 170, 50, "time t", "added to every block"], y: ["cond", 960, 180, 170, 50, "class y", "added to the time"], c: ["cond", 960, 270, 170, 50, "image c", "concatenated to z_t"],
  },
  edges: ["x>E", "E>z", "z>q", "q>zt", { p: "zt:b>U:t", via: [[null, 180], [610, 180]] }, "U>zh", "zh>D", "D>xh", { p: "t:l>U:r-22", k: "cond", m: 846 }, { p: "y:l>U:r", k: "cond", m: 846 }, { p: "c:l>U:r+22", k: "cond", m: 846 }],
};

const css = readFileSync(new URL("../assets/css/palette.css", import.meta.url), "utf8");
const bloc = re => css.match(re)[1];
const themes = { light: bloc(/^:root\{([^}]*)\}/m), dark: bloc(/^:root\[data-theme=dark\]\{([^}]*)\}/m) };
const sortie = process.argv[2]; mkdirSync(sortie, { recursive: true });
const liste = [carte, ldm, ...["ddpm-train", "unet", "resblock", "attnblock", "vae", "vqvae", "ae-train", "controlnet", "dit", "ditblock", "cfg"].map(k => anglais(schemas[k])), ...Object.keys(REPO).map(repo)];
for (const [t, vars] of Object.entries(themes)) {
  const v = Object.fromEntries(vars.split(";").filter(x => x.startsWith("--")).map(x => x.split(":")));
  const style = SVG_CSS.replace(/var\((--[\w-]+)(?:,([^()]*(?:\([^()]*\))?[^()]*))?\)/g, (_, k, d) => v[k] ?? d ?? "currentColor").replace(/\s*\n\s*/g, "");
  for (const s of liste) writeFileSync(`${sortie}/${s.id}-${t}.svg`, render(s, { size: true, bg: true, style, lang: "en" }));
}
if (manque.size) { console.error("à traduire :", [...manque]); process.exit(1); }
console.log(liste.length, "schémas exportés, en deux thèmes, dans", sortie);

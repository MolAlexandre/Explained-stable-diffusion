# Les images des vignettes, dérivées de la scène « lac » de relief.py (essais/image/lac.npz).
#   python tools/vignettes.py   →  assets/img/v-*.webp et assets/js/vignettes-image.js
# x : l'image ; f : la même, lissée, comme une reconstruction L2 ; m : lissée seulement en bas à droite ; c : ses contours ; h0 à h2 : trois instants plus tôt ;
# l et n : la montagne lissée et son masque, pour la figure du PatchGAN ; e : un bruit gaussien de 32×32 cases ; z et ez : une réduction de l'image à 12×12 cases et son bruit. z illustre un latent, ce n'est pas la sortie d'un VAE.
import numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import gaussian_filter as G, maximum_filter, sobel
d = np.load("essais/image/lac.npz"); I = d["images"].astype(float) / 255; n = I.shape[1]; g = np.random.default_rng(5)
def vif(a): m = a.mean(-1, keepdims=True); a = m + (a - m) * 1.22; return np.clip(.5 + (a - .5) * 1.10 + .012, 0, 1)   # un peu plus franc : l'image se lit à 30 pixels
def ecrire(nom, a, t=None, **k):
    i = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)); i = i.resize((t, t), Image.LANCZOS) if t else i; i = i.filter(ImageFilter.UnsharpMask(1, 45, 0)) if t and t >= 160 else i
    i.save(f"assets/img/v-{nom}.webp", **(k or dict(quality=84, method=6)))
flou = lambda a, s: np.stack([G(a[..., c], s * n) for c in range(3)], -1)
I = np.stack([vif(a) for a in I]); x = I[3]; f = flou(x, .030); v, u = np.mgrid[0:n, 0:n] / n
lisse = lambda t: (t := np.clip(t, 0, 1)) * t * (3 - 2 * t); masque = lisse((.52 - np.hypot((u - .95) / 1.1, v - .72)) / .10 + .5)
ecrire("x", x, 320); ecrire("f", f, 160); ecrire("m", x + (f - x) * masque[..., None], 320)
for k in range(3): ecrire(f"h{k}", I[k], 160)
ax, ay, ar = d["astre"]; astre = (np.hypot(u - ax, v - ay) < ar).astype(float); mont = np.asarray(Image.fromarray(d["mont"] * 255).resize((n, n))) / 255.
bord = lambda a, s: np.hypot(sobel(G(a, s * n), 0), sobel(G(a, s * n), 1)); t = bord(x.mean(-1), .016); c = (t > np.quantile(t[: int(.64 * n)], .90)) & (v < .64) & (G(mont, .01 * n) > .97)
c = c | (bord(mont, .003) > .9) | (bord(astre, .003) > .9); ecrire("c", np.repeat(G(maximum_filter(c.astype(float), int(.012 * n)), .003 * n)[..., None], 3, -1), 160)
M = (mont > .5).astype(float); poids = G(M, .035 * n) + 1e-6; ecrire("l", np.where(M[..., None] > 0, flou(x * M[..., None], .035) / poids[..., None], x), 256)    # la figure du PatchGAN : seule la montagne est lissée
Image.fromarray((M * 255).astype(np.uint8)).resize((256, 256), Image.NEAREST).save("assets/img/v-n.webp", lossless=True)                                            # et son masque
def bruit(m): return np.clip(.5 + .30 * (.9 * g.normal(size=(m, m, 1)) + .436 * g.normal(size=(m, m, 3))), 0, 1)              # ε autour du gris, écart-type 0,30, en partie commun aux trois canaux
fond = np.asarray(Image.open("assets/img/fond-clair.webp").convert("RGB").crop((1150, 120, 1810, 780)).resize((320, 320), Image.LANCZOS)) / 255; ecrire("x2", np.clip((fond - .5) * 1.12 + .455, 0, 1))    # une seconde image, prise dans celle de l'accueil
ecrire("e", bruit(32), lossless=True); ecrire("e64", bruit(64), lossless=True); ecrire("ez", bruit(12), lossless=True)
p = np.asarray(Image.fromarray((x * 255).astype(np.uint8)).resize((12, 12), Image.BOX)) / 255; q = p - p.mean((0, 1)); M = np.array([[1.5, -.5, .5], [-.7, 1.3, .5], [.4, .9, -1.3]]); ecrire("z", np.clip(.52 + 1.15 * q @ M.T, 0, 1), lossless=True)
# ce que les dessins calculent vraiment : la part d'astre et de montagne de chaque case de la cross-attention
part = lambda a: [round(float(r.mean()), 2) for l in np.array_split(a, 6) for r in np.array_split(l, 6, 1)]
open("assets/js/vignettes-image.js", "w", encoding="utf8", newline="\n").write("// Écrit par tools/vignettes.py : les images des vignettes, en nombres.\n" + "".join(f"export const {k} = [{','.join(map(str, w))}];\n" for k, w in (("ASTRE", part(astre)), ("MONT", part(mont)))))

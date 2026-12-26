# Le paysage de l'accueil : un relief en trois dimensions, érodé, éclairé et rendu en perspective. Tout est calculé, à graine fixe.
#   python tools/relief.py terrain <scène> <cache>      le champ d'altitude
#   python tools/relief.py lumiere <scène> <cache>      pentes, ombres portées, ciel visible
#   python tools/relief.py rendu <scène> <cache> [ss]   ss = 2 : suréchantillonné ; ss = 0.5 : essai, dans essais/image
# Deux scènes. « fond » : le massif de l'accueil, assets/img/fond-clair.webp et fond-sombre.webp. « lac » : l'image des vignettes, essais/image/lac.npz (voir tools/vignettes.py).
import os, sys, numpy as np, torch, torch.nn.functional as F
from PIL import Image
os.makedirs("essais/image", exist_ok=True); torch.manual_seed(0); quoi, scene, cache = sys.argv[1:4]; LAC = scene == "lac"
R = torch.rand(256, 256, 3, generator=torch.Generator().manual_seed(12))
lisse = lambda a, b, x: (t := ((x - a) / (b - a)).clamp(0, 1)) * t * (3 - 2 * t)

# --- le terrain, en mètres : x vers la droite, z vers le fond, la caméra en x = z = 0
def perlin(x, z):                                                 # bruit de gradient
    i, j = x.floor(), z.floor(); u, v = x - i, z - j; i, j = i.long(), j.long(); a, b = u**3 * (u * (6 * u - 15) + 10), v**3 * (v * (6 * v - 15) + 10)
    def g(di, dj): t = R[(j + dj) % 256, (i + di) % 256, 0] * 6.28318; return torch.cos(t) * (u - di) + torch.sin(t) * (v - dj)
    return ((g(0, 0) * (1 - a) + g(1, 0) * a) * (1 - b) + (g(0, 1) * (1 - a) + g(1, 1) * a) * b) * 1.5
def fbm(x, z, n, g=.5):
    s, a = 0, 1.
    for k in range(n): s = s + a * perlin(x * 2**k + 17.3 * k, z * 2**k - 9.1 * k); a *= g
    return s
def pente(h, d): gx = F.pad(h[None, None], (1, 1, 1, 1), mode="replicate")[0, 0]; return (gx[1:-1, 2:] - gx[1:-1, :-2]) / (2 * d), (gx[2:, 1:-1] - gx[:-2, 1:-1]) / (2 * d)
def ravines(h, X, Z, d, onde, creux):                              # des rides de période « onde », alignées sur la ligne de plus grande pente : crêtes vives, fonds arrondis
    gx, gz = pente(h, d); s = torch.sqrt(gx * gx + gz * gz) + 1e-6; dx, dz = -gz / s, gx / s; px, pz = X / onde, Z / onde; i, j = px.floor(), pz.floor(); val = tot = 0
    for a in range(-1, 3):
        for b in range(-1, 3):
            r = R[(j.long() + b) % 256, (i.long() + a) % 256]; u, v = px - i - a + r[..., 0] * .8 - .4, pz - j - b + r[..., 1] * .8 - .4
            w = torch.exp(-2.2 * (u * u + v * v)); val = val + w * torch.cos(6.28318 * (u * dx + v * dz)); tot = tot + w
    v = val / tot; return h + creux * lisse(.12, .75, s) * (1 - 2 * torch.sqrt(((1 - v) / 2).clamp(0, 1)))
def eboulis(h, d, talus, n):                                      # ce qui dépasse la pente d'équilibre glisse vers le bas
    for _ in range(n):
        dv = 0
        for ax in (0, 1):
            e = h.narrow(ax, 1, h.shape[ax] - 1) - h.narrow(ax, 0, h.shape[ax] - 1); f = .22 * (e - e.clamp(-talus * d, talus * d)); v = torch.zeros_like(h)
            v.narrow(ax, 1, h.shape[ax] - 1).sub_(f); v.narrow(ax, 0, h.shape[ax] - 1).add_(f); dv = dv + v
        h = h + dv
    return h
def grille(x0, x1, z0, z1, d): return torch.meshgrid(torch.arange(z0, z1, d), torch.arange(x0, x1, d), indexing="ij")[::-1]
def terrain(boite, d, pics, socle, lac=False):
    X, Z = grille(*boite, d * 4); q = 1 / 2600; wx, wz = X + 420 * fbm(X * q * 1.7 + 5, Z * q * 1.7, 4), Z + 420 * fbm(X * q * 1.7 - 40, Z * q * 1.7 + 9, 4)
    h = socle * (.5 + fbm(wx * q, wz * q, 4))
    for x, z, alt, rayon, k in pics:                               # chaque sommet : une pyramide aux arêtes marquées, déformée par le bruit
        u, v = wx - x, wz - z; r = torch.sqrt(u * u + v * v); t = torch.atan2(v, u); r = r * (1 + .17 * torch.cos(k * t + x) + .08 * torch.cos((2 * k + 1) * t + z)); c = (1 - r / rayon).clamp(0)
        h = torch.logaddexp(h / 60, alt * (c**1.22) / 60) * 60
    if lac: h = h - 420 * (1 - lisse(2500, 3900, Z + .5 * wx.abs() + 260 * fbm(X / 900, Z / 900, 3)))    # la cuvette du lac : l'eau est à l'altitude 0
    onde, creux = 1150., 135.
    for e, dd in enumerate((d * 4, d * 2, d)):
        if e: X, Z = grille(*boite, dd); h = F.interpolate(h[None, None], size=X.shape, mode="bicubic", align_corners=False)[0, 0]
        for _ in range((2, 2, 1)[e]): h = ravines(h, X, Z, dd, onde, creux); onde *= .5; creux *= .43
        h = eboulis(h, dd, (.86, .95, 1.10)[e], (90, 40, 12)[e])
    gx, gz = pente(h, d); raide = lisse(.45, 1.1, torch.sqrt(gx * gx + gz * gz))
    return h + raide * 4 * (1 - 2 * fbm(X / 90, Z / 90, 4, .55).abs())     # le grain de la roche, sur les parois seulement
PRES, LOIN = ((-3300., 3300., 1500., 9800.) if LAC else (-6600., 6600., 900., 9800.)), ((-8000., 8000., 9800., 20000.) if LAC else (-18000., 18000., 9800., 24000.))
if quoi == "terrain" and LAC:
    n = terrain(PRES, 3.3, [(-60, 5600, 2280, 2420, 3), (-1750, 6300, 900, 1500, 5), (1750, 6500, 1060, 1700, 4), (-1500, 3900, 420, 1100, 5), (1500, 3700, 330, 1000, 4)], 190, True)
    l = terrain(LOIN, 9., [(-4200, 14000, 1300, 3200, 5), (0, 15500, 1200, 3300, 4), (4300, 14500, 1450, 3400, 5)], 300); torch.save((n, l), cache); print(n.shape, l.shape, float(n.max())); sys.exit()
if quoi == "terrain":
    n = terrain(PRES, 3.3, [(-90, 6000, 1560, 2700, 5), (1450, 6500, 1120, 1900, 4), (-1900, 6700, 1080, 2000, 5), (3300, 6100, 1010, 1900, 5), (-3900, 5600, 1060, 2000, 4), (5300, 6600, 1180, 2100, 5), (-5600, 7200, 1150, 2200, 4),
                            (-2500, 3500, 560, 1500, 4), (2300, 3300, 520, 1500, 5), (300, 3000, 330, 1300, 4)], 250)
    g = np.random.default_rng(4); l = terrain(LOIN, 9., [(x + g.uniform(-500, 500), g.uniform(12500, 20000), g.uniform(1000, 1650), g.uniform(2600, 4000), 4 + i % 2) for i, x in enumerate(range(-16500, 17000, 1700))], 300)
    torch.save((n, l), cache); print(n.shape, l.shape, float(n.max()), float(l.max())); sys.exit()

# --- la lumière sur le terrain
def decale(h, dx, dz):                                             # h(x + dx, z + dz), en mailles
    H, W = h.shape; i, j = int(np.floor(dx)), int(np.floor(dz)); a, b = dx - i, dz - j
    p = lambda i, j: F.pad(h[None, None], (0, 0, 0, 0)).roll((-j, -i), (2, 3))[0, 0]
    return (p(i, j) * (1 - a) + p(i + 1, j) * a) * (1 - b) + (p(i, j + 1) * (1 - a) + p(i + 1, j + 1) * a) * b
def ombre(h, d, az, el, portee=4200):                              # l'altitude de l'ombre portée, par doublements successifs
    ux, uz, t = np.cos(az), -np.sin(az), np.tan(el); s = h; pas = 1.
    while pas * d < portee: s = torch.maximum(s, decale(s, ux * pas, uz * pas) - pas * d * t); pas *= 2
    return s
def flou(h, k):
    q = max(1, k // 6); g = F.avg_pool2d(h[None, None], q, ceil_mode=True); m = max(1, round(k / q))
    for f in ((1, 2 * m + 1), (2 * m + 1, 1)) * 2: g = F.avg_pool2d(F.pad(g, (f[1] // 2, f[1] // 2, f[0] // 2, f[0] // 2), mode="replicate"), f, 1)
    return F.interpolate(g, size=h.shape, mode="bilinear", align_corners=False)[0, 0]
AZ, EL = np.radians(14), np.radians(20)                            # le soleil : à droite, un peu vers la caméra, bas
S = torch.tensor([np.cos(EL) * np.cos(AZ), np.sin(EL), -np.cos(EL) * np.sin(AZ)], dtype=torch.float32)
def cartes(h, d):
    gx, gz = pente(h, d); jour = 0
    for a, e in ((-1.6, -1), (1.6, -.3), (0, .4), (-.8, 1.2), (.8, 2)): jour = jour + lisse(-5, 1, h - ombre(h, d, AZ + np.radians(a), EL + np.radians(e))) / 5
    ciel = 1.
    for m, p in ((25, .30), (80, .32), (260, .36)): ciel = ciel * (1 - p * torch.tanh((flou(h, max(1, int(m / d))) - h) / (m * .30)).clamp(-.35, 1))
    creux = (flou(h, max(1, int(35 / d))) - h) / 10
    return torch.stack([h, gx, gz, jour, ciel, creux])[None]

if quoi == "lumiere": n, l = torch.load(cache, weights_only=True); torch.save((cartes(n, 3.3), cartes(l, 9.)), cache + ".lum"); sys.exit()
n, l = torch.load(cache + ".lum", weights_only=True); ss = float(sys.argv[4]) if len(sys.argv) > 4 else 1.
C = {"n": (n, PRES), "l": (l, LOIN)}
def lire(c, x, z, k=None):
    m, b = C[c]; m = m if k is None else m[:, k:k + 1]; g = torch.stack([(x - b[0]) / (b[1] - b[0]) * 2 - 1, (z - b[2]) / (b[3] - b[2]) * 2 - 1], -1)[None]
    return F.grid_sample(m, g, mode="bilinear", padding_mode="border", align_corners=False)[0]
W, H = (int(640 * ss),) * 2 if LAC else (int(2880 * ss), int(960 * ss)); foc, cx, hz, cam = (1.52 * H, .47 * W, .640 * H, 40.) if LAC else (1850. * ss, .497 * W, .445 * H, 760.)
zs = torch.cat([torch.logspace(np.log10(950), np.log10(9780), 3200), torch.logspace(np.log10(9830), np.log10(23500), 1100)]); NP = 3200
def rayons(c0, c1):                                                # pour chaque pixel, la première distance où le relief dépasse le rayon
    a = (torch.arange(c0, c1) + .5 - cx) / foc; x = a[:, None] * zs; Zm = zs.expand_as(x)
    h = torch.cat([lire("n", x[:, :NP], Zm[:, :NP], 0)[0], lire("l", x[:, NP:], Zm[:, NP:], 0)[0]], 1); e = (h - cam) / zs; m = e.cummax(1).values.contiguous()
    v = ((hz - (torch.arange(H) + .5)) / foc).expand(c1 - c0, H).contiguous(); i = torch.searchsorted(m, v); vu = i < len(zs); i = i.clamp(1, len(zs) - 1)
    ea, eb = e.gather(1, i - 1), e.gather(1, i); t = ((v - ea) / (eb - ea).clamp(min=1e-7)).clamp(0, 1); z = zs[i - 1] + t * (zs[i] - zs[i - 1]); return a[:, None] * z, z, vu
lin = lambda c: torch.tensor([(int(c[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)])
AUBE = dict(papier="#edf1ec", soleil=torch.tensor([1., .69, .42]) * 4.1, ciel=torch.tensor([.40, .60, .95]) * .66, rebond=.10, voile=lin("#c9d9e2"), chaud=lin("#f6ddb4"), haut=lin("#cfdfe6"), bas=lin("#f3e6cd"), astre=lin("#f4e04d") * 1.02, expo=.92, brume=1.)
NUIT = dict(papier="#111714", soleil=torch.tensor([.66, .82, 1.]) * .95, ciel=torch.tensor([.24, .42, .78]) * .10, rebond=.03, voile=lin("#1e3242"), chaud=lin("#46514f"), haut=lin("#14202a"), bas=lin("#22343f"), astre=lin("#f5ebb0"), expo=1.25, brume=.8)
AX, AY, AR = (.80 * W, .235 * H, .068 * W) if LAC else (.588 * W, .287 * H, .0198 * W)
def peindre(T, c0, c1, x, z, vu):
    pres = z < 9800; M = torch.where(pres, lire("n", x, z), lire("l", x, z)); h, gx, gz, jour, ciel, creux = M
    b1, b2, b3 = fbm(x / 420, z / 420, 4), fbm(x / 37, z / 37, 4, .6), fbm(x / 7, z / 7, 3, .6); pt = torch.sqrt(gx * gx + gz * gz); fin = torch.exp(-z / 9000)
    neige = lisse(-.10, .10, (h - 430 - 190 * b1) / 1000 + .09 * b2 + .12 * creux.clamp(-1, 1) - (pt - .92).clamp(0) * 1.05)
    r = (1 - .72 * neige) * fin; bx, bz = r * (.85 * (fbm(x / 37 + .04, z / 37, 4, .6) - b2) / 1.48 * 9 + .35 * b3), r * (.85 * (fbm(x / 37, z / 37 + .04, 4, .6) - b2) / 1.48 * 9 - .35 * b3)
    nx, nz = -(gx + bx * .55), -(gz + bz * .55); q = 1 / torch.sqrt(1 + nx * nx + nz * nz); lam = ((nx * S[0] + S[1] + nz * S[2]) * q).clamp(0)
    m = lambda a, b, k: a + (b - a) * k[..., None]
    roche = m(lin("#3b3d42"), lin("#6c6b6c"), (.5 + .55 * b1 + .5 * b2).clamp(0, 1)); sol = m(lin("#1d2f2b"), lin("#46584a"), (.45 + .8 * b1 + .35 * b2 + .4 * b3).clamp(0, 1))
    alb = m(roche, sol, lisse(.95, .55, pt + .15 * b2) * lisse(820, 480, h + 160 * b1)); alb = m(alb, torch.tensor([.86, .89, .93]), neige)
    lum = lam * jour; c = alb * (lum[..., None] * T["soleil"] + ((.35 + .65 * q) * ciel)[..., None] * T["ciel"] + T["rebond"] * (nx * -S[0] * q).clamp(0)[..., None] * torch.tensor([1., .85, .7]))
    y = torch.arange(H) + .5; X = (torch.arange(c0, c1) + .5)[:, None].expand(c1 - c0, H); Y = y.expand(c1 - c0, H); d = torch.sqrt(((X - AX) * .55)**2 + (Y - AY)**2) / H
    lueur = torch.exp(-(d / .20)**1.5); air = m(T["voile"].expand(c.shape), T["chaud"], (lueur * .85).clamp(0, 1))
    k = 1 - torch.exp(-((z - 2500).clamp(0) / 21000)**1.15 * T["brume"]); fond = 1 - torch.exp(-T["brume"] * (z / 5200) * torch.exp(-(h - 90) / 135) * (.85 + .5 * b1)); c = m(c, air, (1 - (1 - k) * (1 - fond.clamp(0, .93))))
    g = lisse(.05 * H, .46 * H, Y); fd = m(m(lin(T["papier"]).expand(c.shape), T["haut"], g * .9), T["bas"], lisse(.24 * H, .47 * H, Y) * .8); fd = m(fd, T["chaud"], lueur * .9)
    fd = m(fd, T["astre"], ((AR - torch.sqrt((X - AX)**2 + (Y - AY)**2)) / ss + .5).clamp(0, 1))
    c = c * T["expo"]; c = (c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14)).clamp(0, 1) * .5 + (c / (1 + c * .22)).clamp(0, 1) * .5; return m(fd, c, vu.float())
def lac():                                                         # quatre heures du matin au même endroit : l'astre monte. La dernière est l'image des vignettes
    global AX, AY
    T = dict(AUBE, papier="#a8c8dc", haut=lin("#bcd6e2"), bas=lin("#f4dcb6"), chaud=lin("#f8dca6"), voile=lin("#bfd3e0"), brume=.55); x, z, vu = rayons(0, W); eau = int(round(.655 * H)); rep = []
    for ax, ay in ((.93, .50), (.90, .41), (.86, .32), (.80, .235)):
        AX, AY = ax * W, ay * H; c = peindre(T, 0, W, x, z, vu).transpose(0, 1).clone(); Y = torch.arange(eau, H); q = (Y - eau).float() / H; X = torch.arange(W).float()
        ride = fbm(X[None] / W * 5 + 3, (1 / (q + .02))[:, None] * 1.3, 3); i = (2 * eau - 1 - Y[:, None] + ride * q[:, None] * .16 * H).round().long().clamp(0, eau - 1); j = (X[None] + ride * q[:, None] * .05 * W).round().long().clamp(0, W - 1)
        c[eau:] = c[i, j] * torch.tensor([.62, .72, .78]) + lin("#1f4a5c") * (.10 + .35 * q[:, None, None]); c[eau - max(1, int(2 * ss)):eau + max(1, int(ss))] *= .45; rep.append(c)
    a = torch.stack(rep).permute(0, 3, 1, 2); a = F.avg_pool2d(a, int(ss)) if ss > 1 else a; a = a.permute(0, 2, 3, 1).clamp(0, 1)**(1 / 2.2)
    m = (vu.transpose(0, 1) & (torch.arange(H)[:, None] < eau)).float(); np.savez_compressed("essais/image/lac.npz", images=(a.numpy() * 255 + .5).astype(np.uint8), mont=m.numpy()[::max(1, int(ss)), ::max(1, int(ss))].astype(np.uint8), astre=np.array([AX / W, AY / H, AR / W]))
if LAC: lac(); sys.exit()
res = {k: [] for k in ("clair", "sombre")}; P = 720
for c0 in range(0, W, P):
    x, z, vu = rayons(c0, min(W, c0 + P))
    for k, T in (("clair", AUBE), ("sombre", NUIT)): res[k].append(peindre(T, c0, min(W, c0 + P), x, z, vu).transpose(0, 1))
for k, T in (("clair", AUBE), ("sombre", NUIT)):
    a = torch.cat(res[k], 1)[None].permute(0, 3, 1, 2); a = F.avg_pool2d(a, int(ss))[0].permute(1, 2, 0) if ss > 1 else a[0].permute(1, 2, 0); a = a.clamp(0, 1)**(1 / 2.2)
    f = a; Y = (torch.arange(len(a)) + .5)[:, None, None] / len(a); pap = lin(T["papier"])**(1 / 2.2)
    f = f + (pap - f) * lisse(.13, .02, Y); f = f + (pap - f) * lisse(.90, .995, Y)
    Image.fromarray((f.numpy() * 255 + .5).astype(np.uint8)).save(f"assets/img/fond-{k}.webp" if ss >= 1 else f"essais/image/{k}.png", **(dict(quality=75, method=6) if ss >= 1 else {}))
    if ss >= 1: Image.fromarray((f.numpy() * 255 + .5).astype(np.uint8)).crop((0, 163, 2880, 803)).resize((1920, 427), Image.LANCZOS).save(f"assets/img/bande-{k}.webp", quality=55, method=6)   # le bandeau des pages : les sommets seulement

# Diffusion

Mes notes sur les modèles de diffusion : les maths, les architectures en schémas-blocs et le code, de DDPM à Stable Diffusion, puis SDXL, SD3, FLUX et la vidéo.

**Le site : <https://molalexandre.github.io/Explained-stable-diffusion/>**

L'accueil est une carte : 7 questions, 17 idées. Un clic sur une idée ouvre sa fiche (le problème, l'idée, ce qu'on y gagne), un second ouvre sa page.

| Page | Idées |
|---|---|
| 1. DDPM | Forward process, Reverse process |
| 2. Échantillonner | DDIM, Score |
| 3. Réseau | U-Net, DiT |
| 4. Latent | VAE et VQ-VAE, LPIPS, PatchGAN |
| 5. Contrôle | Cross-attention, Guidance (CFG), ControlNet |
| 6. Stable Diffusion | Stable Diffusion, SDXL |
| 7. Et depuis | Rectified flow, SD3 et FLUX, Vidéo |

Le code commenté vient de [diffusion_models](https://github.com/MolAlexandre/diffusion_models), en sous-module dans `_code/`. Il est figé sur un commit, pour que les extraits et les numéros de ligne restent justes.

## Compiler

Il faut [Quarto](https://quarto.org) 1.8 et Node 20.

```bash
git clone --recurse-submodules https://github.com/MolAlexandre/Explained-stable-diffusion.git
cd Explained-stable-diffusion
quarto render
python -m http.server -d docs
```

Le site compilé est dans `docs/`.

## Organisation

- `*.qmd` : l'accueil et les sept pages.
- `assets/js/plan.js` : le plan du site, lu par la carte, l'en-tête et les pages.
- `assets/js/vignettes.js` : les 17 dessins animés de la carte.
- `assets/js/schemas/` : les schémas-blocs, décrits en données ; `assets/js/blocs.js` les met en page.
- `assets/js/figures/` : les figures interactives, calculées dans la page.
- `assets/js/bruit.js` : le débruitage de l'image d'accueil.
- `_extensions/blocs/` : les raccourcis Quarto (`schema`, `zoom`, `figure`, `code`, `image`) et la typographie.
- `tools/` : la carte, les images, et la place de ce qui n'est pas encore affiché (`hauteurs.mjs`, à relancer quand une figure change de taille).

## Les images

Rien n'est photographié : les paysages sont des reliefs calculés, érodés puis éclairés, à graine fixe. Il faut Python avec `numpy`, `scipy`, `torch` et `pillow`.

```bash
# scène « fond » (accueil) ou « lac » (vignettes)
python tools/relief.py terrain lac lac.pt
python tools/relief.py lumiere lac lac.pt
python tools/relief.py rendu lac lac.pt 2
python tools/vignettes.py
```

## Ajouter une idée

1. une ligne dans `assets/js/plan.js` ;
2. un dessin dans `assets/js/vignettes.js` ;
3. une section `## Nom {#id n="18"}` dans la page ;
4. `node tools/carte.mjs`, qui réécrit la carte dans `index.qmd`, puis `quarto render`.

## Après avoir ajouté ou redimensionné une figure

La place de chaque figure est réservée avant qu'elle soit dessinée, pour que la page ne bouge pas en s'ouvrant. Ces hauteurs se mesurent dans le site compilé, avec [Playwright](https://playwright.dev) :

```bash
quarto render
node tools/hauteurs.mjs
cp -r assets docs/
```

## Ce qui vient d'ailleurs

- `assets/katex/` : [KaTeX](https://katex.org) 0.19.1, licence MIT. Les formules sont composées par `assets/js/theme/maths.js`, par petits lots, celles de l'écran d'abord.
- `assets/fonts/` : Averia Serif Libre, Literata, Alegreya Sans et Spline Sans Mono, licence OFL.

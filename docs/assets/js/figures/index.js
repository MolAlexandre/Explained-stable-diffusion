// Une figure = une fonction (cadre) => void, chargée seulement quand elle approche de l'écran.
// Un fichier par page ou par sujet : le nom de la figure, puis le module qui la contient.
const ou = {
  chaine: "forward", transitions: "forward", retour: "forward", schedules: "ddpm", generation: "ddpm",
  sauts: "ddim", lisse: "ddim", score: "score",
  niveaux: "reseau", patchs: "reseau", temps: "archi", gflops: "archi",
  latent: "latent", distances: "latent", textures: "latent", logits: "latent", codebook: "archi", "patchgan-fenetre": "patchgan",
  croisee: "controle", extrapoler: "controle", guidage: "controle", greffe: "controle",
  "sd-trajet": "stable-diffusion", "sdxl-changements": "stable-diffusion",
  vitesse: "flots", "euler-pas": "flots", joint: "flots", "espace-temps": "flots", "pas-sd3": "flots",
};
/** Charge ce qu'il faut pour la figure, et rend la fonction qui la dessine. */
export async function prendre(fig) {
  const n = fig.dataset.fig; if (!ou[n]) throw new Error("figure inconnue : " + n);
  const m = await import(`./${ou[n]}.js`); return () => m[n.replace(/-(\w)/g, (_, c) => c.toUpperCase())](fig.querySelector(".cadre"), fig);
}

import { courbes, curseur, choix, reglages, lecture, h, fr, lecteur } from "./graphe.js";
import { abar, betas } from "./monde.js";

const pct = v => (v > 0 && v < 5e-4 ? "moins de 0,1 %" : fr(Math.round(v * 1000) / 10) + " %");
const planche = nom => { const base = new URL("../../img/", import.meta.url), im = new Image(); return Promise.all([fetch(base + nom + ".json").then(r => r.json()), new Promise((ok, non) => { im.onload = () => ok(im); im.onerror = non; im.src = base + nom + ".png"; })]); };
const absente = cadre => cadre.append(h("p", "lecture-val", "Les images de cette figure n’ont pas pu être chargées."));

const X = Array.from({ length: 200 }, (_, i) => (i + 1) * 5), en = f => X.map(t => f(t - 1));
export function schedules(cadre) {
  const r = reglages(cadre), z = h("div"), p = h("p", "lecture-val"); let v = "signal";
  const N = { constant: "constant 0,01", lineaire: "linéaire (DDPM, mon repo)", cosinus: "cosinus", sd: "racine linéaire (SD)" }, C = { constant: "var(--norm)", lineaire: "var(--s1)", cosinus: "var(--s2)", sd: "var(--s3)" };
  const F = {
    signal: { yl: "ᾱ", titre: "Part de signal restante ᾱ<sub>t</sub>", dom: [0, 1], f: a => i => a[i], dit: `À mi-parcours, il reste <b>${pct(abar.cosinus[499])}</b> de signal en cosinus, ${pct(abar.lineaire[499])} en linéaire, ${pct(abar.constant[499])} avec un β constant.` },
    snr: { yl: "log₁₀ SNR", titre: "Rapport signal sur bruit, log₁₀ ᾱ/(1−ᾱ)", dom: [-6, 4], f: a => i => Math.log10(a[i] / (1 - a[i])), dit: `Au dernier pas, √ᾱ vaut <b>${fr(Math.sqrt(abar.sd[999]))}</b> pour Stable Diffusion et ${fr(Math.sqrt(abar.lineaire[999]))} pour DDPM\u00a0: le premier n’atteint jamais le bruit pur.` },
  };
  const conf = () => { const q = F[v]; p.innerHTML = q.dit; return { titre: q.titre, yl: q.yl, dom: q.dom, series: Object.keys(N).map(k => ({ nom: N[k], court: k === "sd" ? "SD" : k, y: en(q.f(abar[k], betas[k])), c: C[k] })) }; };
  choix(r, [["signal", "Signal ᾱ"], ["snr", "Signal / bruit"]], v, x => { v = x; g.maj(conf()); }, "Grandeur"); cadre.append(z);
  const g = courbes(z, { x: X, xl: "pas t", xnom: "t =", h: 300, ...conf() }); cadre.append(p);
}

// Une vraie génération, enregistrée puis rejouée. Bande de 2 lignes : x_t puis x̂0.
export function generation(cadre) {
  planche("generation").then(([d, im]) => {
    const r = reglages(cadre), n = d.t.length; let k = d.t.indexOf(400);
    const film = lecteur(r, cadre, "Lancer la génération", 6000, u => { k = Math.round(u * (n - 1)); c.val = k; maj(); });
    const c = curseur(r, "débruitage", { min: 0, max: n - 1, val: k, fmt: i => "t = " + d.t[i] }, v => { film.arret(); k = v; maj(); });
    const duo = h("div", "duo"); cadre.append(duo);
    const vue = (titre, l, alt) => { const b = h("div"), cv = h("canvas", "pix"), P = d.cote; cv.width = P * d.nb; cv.height = P * d.lignes; cv.setAttribute("role", "img"); cv.setAttribute("aria-label", alt); b.append(h("h4", "", titre), cv); duo.append(b); return () => cv.getContext("2d").drawImage(im, k * P * d.nb, l * P * d.lignes, P * d.nb, P * d.lignes, 0, 0, P * d.nb, P * d.lignes); };
    const a = vue("x<sub>t</sub>, l’état courant", 0, "Douze images bruitées"), b = vue("x̂₀, l’image estimée à partir du bruit prédit", 1, "Les douze estimations de l’image finale"), p = lecture(cadre); p.setAttribute("aria-live", "off");
    function maj() {
      a(); b(); const t = d.t[k], A = d.signal[k];
      p.innerHTML = `À t = ${t}, x<sub>t</sub> contient <b>${pct(A)}</b> de signal, et x̂₀ est à <b>${fr(d.ecart[k])}</b> de l’image finale (écart quadratique moyen, pixels entre −1 et 1). ` + (t > 760 ? "L’estimation est dominée par l’erreur du réseau, divisée ici par √ᾱ<sub>t</sub> = " + fr(Math.sqrt(abar.lineaire[t])) + "." : t > 330 ? "L’estimation est une moyenne floue de plusieurs images possibles. Le premier chiffre ressemble à un 9, et sera un 7." : t > 130 ? "La classe de chaque chiffre est fixée, les traits se précisent." : "Seuls les détails changent encore.");
    }
    maj();
  }).catch(e => { console.error(e); absente(cadre); });
}

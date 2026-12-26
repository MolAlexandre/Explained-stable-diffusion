// Écrit la carte dans index.qmd, entre <!-- carte:debut --> et <!-- carte:fin -->, à partir de plan.js et de vignettes.js.
// À relancer après tout changement de l'un des deux : node tools/carte.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { pages } from "../assets/js/plan.js";

const typo = s => s.replace(/'/g, "’").replace(/ ([?!;:])/g, "\u00a0$1").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/[^ ]+-on(?= )/g, '<span class="uni">$&</span>');
let dessine = () => ""; // tant que les dessins manquent, leur place reste vide
try { dessine = (await import("../assets/js/vignettes.js")).vignette; } catch (e) { console.warn("vignettes.js illisible, places vides :", e.message); }
const empreinte = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); }; // la même dans carte.js

const vignette = (p, i) => {
  let svg = ""; try { svg = (dessine(i.id) || "").replace(/\n\s*/g, " "); } catch (e) { console.warn(i.id, e.message); }
  return `<li${i.l > 1 ? ` class="double"` : ""}><a class="vignette ${i.etat}" href="${p.id}.html#${i.id}" data-idee="${i.id}">` +
    `<span class="tete-v"><b class="num">${i.n}</b><span class="nom">${typo(i.nom)}</span></span>` +
    `<span class="dessin" data-v="${empreinte(svg)}">${svg}</span><span class="phrase">${typo(i.phrase)}</span></a></li>`;
};
const zone = p => `<section class="zone" data-page="${p.id}" style="--l:${p.idees.reduce((n, i) => n + i.l, 0)}">
<h2><a href="${p.id}.html"><span class="q">${p.n}.</span> <span class="question">${typo(p.question)}</span></a></h2>
<ol start="${p.idees[0].n}">
${p.idees.map(i => vignette(p, i)).join("\n")}
</ol>
</section>`;

const f = fileURLToPath(new URL("../index.qmd", import.meta.url)), avant = readFileSync(f, "utf8");
const [a, b] = ["<!-- carte:debut -->", "<!-- carte:fin -->"], i = avant.indexOf(a), j = avant.indexOf(b);
if (i < 0 || j < i) throw new Error("repères absents de index.qmd");
const n = pages.flatMap(p => p.idees).length;
const html = `<nav class="carte" id="carte" aria-label="La carte : ${pages.length} questions, ${n} idées">\n<div class="planche">\n${pages.map(zone).join("\n")}\n</div>\n</nav>`;
const apres = avant.slice(0, i + a.length) + "\n" + html + "\n" + avant.slice(j);
if (apres !== avant) writeFileSync(f, apres);
console.log(`carte : ${pages.length} zones, ${n} idées, ${(html.length / 1024).toFixed(1)} Ko${apres === avant ? " (inchangée)" : ""}`);

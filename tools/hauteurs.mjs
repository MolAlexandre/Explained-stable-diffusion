// Mesure le site compilé et écrit assets/css/hauteurs.css : la place de ce qui n'est pas encore affiché.
//   Une figure ou un schéma pas encore dessiné garde sa hauteur exacte. Un bloc loin de l'écran n'est ni mis en page ni peint : il garde la hauteur moyenne de sa sorte.
//   quarto render, puis node tools/hauteurs.mjs, puis cp -r assets docs/. À relancer quand une figure est ajoutée ou change de taille.
// Il faut Playwright, installé pour Node.
import { createServer } from "node:http";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright"), ici = fileURLToPath(new URL("..", import.meta.url)), docs = join(ici, "docs");
const type = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".json": "application/json", ".woff2": "font/woff2" };
const s = createServer((q, r) => { try { const f = join(docs, decodeURIComponent(q.url.split("?")[0])), d = readFileSync(f); r.writeHead(200, { "content-type": type[extname(f)] || "application/octet-stream" }).end(d); } catch { r.writeHead(404).end(); } });
await new Promise(ok => s.listen(0, ok)); const base = `http://localhost:${s.address().port}/`, nav = await chromium.launch(), M = {}, S = {};
const SORTES = ["p", "ul", "ol", "div", "figure", "details", ".pourquoi", ".cle", ".calcul", ".cote", ".preuve"], BLOCS = ":where(#contenu section,.corps)>:is(p,ul,ol,div,figure,details:not([open])):not(.sous-titre)";
for (const [k, width] of [["large", 1280], ["etroit", 390]]) {
  const p = await nav.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  for (const f of readdirSync(docs).filter(f => f.endsWith(".html") && f !== "index.html")) {
    await p.goto(base + f, { waitUntil: "load" }); await p.addStyleTag({ content: "*{content-visibility:visible!important}" }); // tout est affiché, donc mesuré
    await p.evaluate(async () => { document.querySelectorAll("details").forEach(d => { d.open = true; }); for (let n = 0; n < 200 && [...document.querySelectorAll("[data-fig] .cadre,[data-schema] .cadre")].some(c => !c.childElementCount); n++) { scrollTo(0, (n / 40) % 1 * document.documentElement.scrollHeight); await new Promise(r => setTimeout(r, 100)); } await document.fonts.ready; await new Promise(r => setTimeout(r, 1200)); });
    for (const [k2, h] of await p.evaluate(([B, L]) => { document.querySelectorAll("details:not(.cadre *)").forEach(d => { d.open = false; }); return [...document.querySelectorAll(B)].map(e => [L.findLast(s => e.matches(s)), e.getBoundingClientRect().height]); }, [BLOCS, SORTES])) if (h) ((S[k2] ||= {})[k] ||= []).push(h);
    for (const [sel, l, h] of await p.evaluate(() => { document.querySelectorAll("details:not(.cadre *)").forEach(d => { d.open = true; }); const W = document.getElementById("contenu").clientWidth; return [...document.querySelectorAll("[data-fig],[data-schema]")].map(e => { const c = e.querySelector(".cadre"), b = c.getBoundingClientRect(); return [e.dataset.fig ? `[data-fig=${e.dataset.fig}]` : `[data-schema=${e.dataset.schema}]${e.classList.contains("zoom") ? ".zoom" : ""}`, W, c.childElementCount ? b.height : 0]; }); })) if (h) (M[sel] ||= {})[k] ??= Math.round((h / l) * 1000) / 10;
  }
  await p.close();
}
await nav.close(); s.close();
const bloc = k => Object.entries(M).filter(([, v]) => v[k]).map(([sel, v]) => `${sel} .cadre:empty{min-height:${v[k]}cqw}`).join("\n");
const sorte = k => SORTES.filter(s => S[s]?.[k]).map(s => `:where(#contenu section,.corps)>${s}{contain-intrinsic-height:auto ${Math.round(S[s][k].reduce((a, b) => a + b) / S[s][k].length)}px}`).join("\n");
writeFileSync(join(ici, "assets/css/hauteurs.css"), `/* Écrit par tools/hauteurs.mjs : la place de ce qui n'est pas encore affiché. */

/* Un bloc loin de l'écran n'est ni mis en page ni peint, dans une section ou dans une démonstration ouverte. En attendant, il a la hauteur moyenne de sa sorte, puis la sienne dès qu'il a été affiché une fois (theme/page.js).
   Il contient ses marges : le dernier élément d'une liste ou d'un énoncé perd la sienne, qui se confondait avec celle du bloc. */
@supports (content-visibility:auto) and (overflow-anchor:auto){
.js ${BLOCS}{content-visibility:auto;overflow-clip-margin:12px}
.js :where(#contenu section:not(.retenir),.corps)>:is(ul,ol)>li:last-child,.js :is(.definition,.proposition,.lemme)>:last-child,.js :is(.definition,.proposition,.lemme)>:last-child>li:last-child,.js :is(.definition,.proposition,.lemme)>:last-child>li:last-child>:last-child{margin-bottom:0}
${sorte("large")}
@media (max-width:699px){
${sorte("etroit")}
}
}

/* Une formule, ce sont cent éléments superposés : isolée, elle est peinte une fois, pas à chaque image du défilement. */
.math{isolation:isolate}

/* Une figure pas encore dessinée : sa hauteur, en part de la largeur de la colonne. */
${bloc("large")}
@container contenu (max-width:600px){
${bloc("etroit")}
}
`);
console.log(Object.keys(M).length, "figures mesurées,", Object.values(S).reduce((n, v) => n + v.large.length, 0), "blocs");

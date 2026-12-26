// Planche-contact de tous les schémas : node tools/apercu.mjs fichier.html [id,id…]
import { readFileSync, writeFileSync } from "node:fs";
import { render, SVG_CSS } from "../assets/js/blocs.js";
import { schemas } from "../assets/js/schemas/index.js";
const [out, only, theme = "light"] = process.argv.slice(2);
const ids = only && only !== "all" ? only.split(",") : Object.keys(schemas);
writeFileSync(out, `<!doctype html><html data-theme=${theme}><meta charset=utf8><style>${readFileSync(new URL("../assets/css/palette.css", import.meta.url), "utf8")}body{background:var(--paper);color:var(--ink);font:14px "Segoe UI";margin:16px}${SVG_CSS}
section{background:var(--surface);margin:0 0 20px;padding:8px}</style>` +
  ids.map(i => `<section><b>${i}</b><div style="max-width:${schemas[i].w}px">${render(schemas[i], { interactive: true })}</div></section>`).join(""));
console.log(ids.length, "schémas");

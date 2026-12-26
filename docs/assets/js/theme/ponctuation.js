// Une virgule ne commence jamais une ligne. Chrome coupe après une formule KaTeX malgré le caractère de liaison :
// on fait entrer la ponctuation dans le dernier morceau insécable de la formule. À appeler pour chaque formule, une fois composée.
export function coller(m) {
  if (!m.classList.contains("inline")) return;
  const t = m.nextSibling, base = m.querySelector(".katex-html")?.lastElementChild; if (!base || t?.nodeType !== 3) return;
  const x = t.data.match(/^\u2060?([.,;)\u2026]+|\u00a0[:;?!])/); if (!x) return;
  const s = document.createElement("span"); s.className = "ponct"; s.textContent = x[1]; base.append(s); t.data = t.data.slice(x[0].length);
}

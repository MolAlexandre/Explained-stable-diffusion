// Petit traceur de courbes SVG : axes, survol, légende, table des valeurs. Redessiné à la largeur réelle.
const NS = "http://www.w3.org/2000/svg";
export const h = (t, c, html) => { const e = document.createElement(t); if (c) e.className = c; if (html != null) e.innerHTML = html; return e; };
const s = (t, a = {}, txt) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; return e; };
let nf; const trois = v => (nf ??= new Intl.NumberFormat("fr-FR", { maximumSignificantDigits: 3 })).format(v); // créé au premier nombre : il coûte cher
export const fr = v => {
  if (!isFinite(v)) return "∞";
  const a = Math.abs(v);
  if (a && (a < 1e-3 || a >= 1e7)) { const e = Math.floor(Math.log10(a)), m = v / 10 ** e; return `${Math.abs(m - 1) < 1e-6 ? "" : trois(m).replace("-", "−") + "·"}10${String(e).replace(/[-\d]/g, c => "⁻⁰¹²³⁴⁵⁶⁷⁸⁹"["-0123456789".indexOf(c)])}`; }
  return trois(v).replace("-", "−");
};
const pas = (a, b, n) => { const r = (b - a) / n, p = 10 ** Math.floor(Math.log10(r)), q = r / p; return p * (q < 1.5 ? 1 : q < 3.5 ? 2 : q < 7.5 ? 5 : 10); };
const ticks = (a, b, n) => { const d = pas(a, b, n), o = []; for (let v = Math.ceil(a / d - 1e-9) * d; v <= b + d * 1e-6; v += d) o.push(Math.abs(v) < d * 1e-6 ? 0 : v); return o; };

/* o = { titre, x:[...], series:[{nom,court,y,c}], xl, xnom, yl, dom:[a,b], h } */
export function courbes(el, o) {
  el.classList.add("graphe");
  const titre = o.titre ? h("h4", "", o.titre) : null, leg = h("div", "legende"), zone = h("div", "g-zone"), bulle = h("div", "g-bulle");
  const table = h("details", "donnees", "<summary>Voir les valeurs</summary>");
  if (titre) el.append(titre);
  el.append(leg, zone, table); zone.append(bulle); bulle.hidden = true;
  let et = o, svg, g = {};
  const dessin = () => {
    const W = Math.max(280, zone.clientWidth), H = et.h || 260, m = { l: 54, r: 14, t: 24, b: 42 };
    const vals = et.series.flatMap(q => q.y).filter(isFinite);
    let [a, b] = et.dom || [Math.min(...vals), Math.max(...vals)];
    if (!et.dom) { if (a > 0 && a < b * 0.4) a = 0; b += (b - a) * 0.05; }
    const x0 = et.x[0], x1 = et.x[et.x.length - 1];
    const X = v => m.l + ((v - x0) / (x1 - x0)) * (W - m.l - m.r), Y = v => H - m.b - ((v - a) / (b - a)) * (H - m.t - m.b);
    svg?.remove();
    svg = s("svg", { viewBox: `0 0 ${W} ${H}`, height: H, role: "img", "aria-label": ((et.titre || "") + " : " + et.series.map(q => q.nom).join(", ")).replace(/<[^>]+>/g, "") });
    for (const v of ticks(a, b, 5)) {
      svg.append(s("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), stroke: "var(--grid)" }));
      svg.append(s("text", { x: m.l - 8, y: Y(v) + 4, "text-anchor": "end" }, fr(v)));
    }
    for (const v of ticks(x0, x1, W < 420 ? 4 : 6)) svg.append(s("text", { x: X(v), y: H - m.b + 18, "text-anchor": "middle" }, fr(v)));
    svg.append(s("line", { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, stroke: "var(--axis)" }));
    svg.append(s("text", { x: W - m.r, y: H - 6, "text-anchor": "end" }, et.xl || ""));
    svg.append(s("text", { x: 0, y: 12 }, et.yl || ""));
    et.series.forEach(q => {
      let d = "", leve = true;
      q.y.forEach((v, i) => {
        if (!isFinite(v)) { leve = true; return; }
        d += (leve ? "M" : "L") + X(et.x[i]).toFixed(1) + " " + Math.max(m.t - 6, Math.min(H - m.b, Y(v))).toFixed(1); leve = false;
      });
      svg.append(s("path", { d, fill: "none", stroke: q.c, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }));
    });
    g = { X, Y, W, H, m, vise: s("line", { y1: m.t - 6, y2: H - m.b, stroke: "var(--axis)", visibility: "hidden" }), ronds: et.series.map(q => s("circle", { r: 4.5, fill: q.c, stroke: "var(--surface)", "stroke-width": 2, visibility: "hidden" })) };
    svg.append(g.vise, ...g.ronds); zone.prepend(svg);
    leg.hidden = et.series.length < 2;
    leg.innerHTML = et.series.map(q => `<span><i class="trait" style="background:${q.c}"></i><bdi>${q.nom}</bdi></span>`).join("");
  };
  const survol = e => {
    const r = zone.getBoundingClientRect(), px = e.clientX - r.left;
    let k = 0, best = 1e9; et.x.forEach((v, i) => { const d = Math.abs(g.X(v) - px); if (d < best) { best = d; k = i; } });
    const cx = g.X(et.x[k]); g.vise.setAttribute("x1", cx); g.vise.setAttribute("x2", cx); g.vise.setAttribute("visibility", "visible");
    et.series.forEach((q, i) => { const v = q.y[k], ok = isFinite(v); g.ronds[i].setAttribute("visibility", ok ? "visible" : "hidden"); if (ok) { g.ronds[i].setAttribute("cx", cx); g.ronds[i].setAttribute("cy", Math.max(g.m.t - 6, Math.min(g.H - g.m.b, g.Y(v)))); } });
    bulle.innerHTML = `<b>${et.xnom || et.xl || "x"} ${fr(et.x[k])}</b>` + et.series.map(q => `<span><i class="trait" style="background:${q.c}"></i><bdi>${q.court || q.nom}</bdi><em>${fr(q.y[k])}</em></span>`).join("");
    bulle.hidden = false;
    const w = bulle.offsetWidth; bulle.style.left = Math.max(0, cx + 14 + w > g.W ? cx - w - 14 : cx + 14) + "px";
  };
  const quitte = () => { bulle.hidden = true; g.vise?.setAttribute("visibility", "hidden"); g.ronds?.forEach(r => r.setAttribute("visibility", "hidden")); };
  zone.addEventListener("pointermove", survol); zone.addEventListener("pointerdown", survol); zone.addEventListener("pointerleave", quitte);
  table.addEventListener("toggle", () => {
    if (!table.open) return;
    table.querySelector("table")?.remove();
    const n = et.x.length, saut = Math.max(1, Math.ceil(n / 12)), ix = []; for (let i = 0; i < n; i += saut) ix.push(i); if (ix.at(-1) !== n - 1) ix.push(n - 1);
    table.append(h("table", "", `<thead><tr><th>${et.xl || "x"}</th>${et.series.map(q => `<th>${q.nom}</th>`).join("")}</tr></thead><tbody>${ix.map(i => `<tr><td>${fr(et.x[i])}</td>${et.series.map(q => `<td>${fr(q.y[i])}</td>`).join("")}</tr>`).join("")}</tbody>`));
  });
  new ResizeObserver(() => requestAnimationFrame(() => { if (zone.clientWidth && Math.abs(zone.clientWidth - (g.W || 0)) > 1) dessin(); })).observe(zone);
  dessin();
  return { maj(n) { et = { ...et, ...n }; if (titre && n.titre) titre.innerHTML = n.titre; if (table.open) table.open = false; dessin(); } };
}

// Contrôles
export function curseur(boite, nom, { min, max, val, pas: p = 1, fmt = fr }, cb) {
  const l = h("label", "", `<span>${nom}</span>`), i = h("input"), o = h("output");
  Object.assign(i, { type: "range", min, max, step: p, value: val });
  const maj = () => { o.textContent = fmt(+i.value); i.setAttribute("aria-valuetext", o.textContent); };
  i.addEventListener("input", () => { maj(); cb(+i.value); }); maj();
  l.append(i, o); boite.append(l);
  return { get val() { return +i.value; }, set val(v) { i.value = v; maj(); }, el: l, input: i };
}
export function choix(boite, options, actif, cb, nom) {
  const d = h("div", "choix"); d.setAttribute("role", "group"); if (nom) d.setAttribute("aria-label", nom);
  options.forEach(([v, t]) => { const b = h("button", "", t); b.type = "button"; b.setAttribute("aria-pressed", v === actif); b.onclick = () => { [...d.children].forEach(x => x.setAttribute("aria-pressed", x === b)); cb(v); }; d.append(b); });
  boite.append(d); return d;
}
export const bouton = (boite, t, cb) => { const b = h("button", "bouton", t); b.type = "button"; b.onclick = cb; boite.append(b); return b; };
export const reglages = c => { const r = h("div", "regles"); c.append(r); return r; };
export const lecture = c => { const p = h("p", "lecture-val"); p.setAttribute("aria-live", "polite"); c.append(p); return p; };

// Canevas net, redessiné au changement de taille ou de thème
export function toile(boite, ratio, dessiner, classe = "", alt) {
  const c = h("canvas", classe), ctx = c.getContext("2d"); boite.append(c);
  if (alt) { c.setAttribute("role", "img"); c.setAttribute("aria-label", alt); }
  let W = 0, H = 0;
  const peindre = () => { if (W) { ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); ctx.clearRect(0, 0, W, H); dessiner(ctx, W, H); } };
  const mesure = () => { const w = c.clientWidth; if (!w || w === W) return; W = w; H = w / (typeof ratio === "function" ? ratio(w) : ratio); c.width = Math.round(W * devicePixelRatio); c.height = Math.round(H * devicePixelRatio); c.style.height = H + "px"; peindre(); };
  new ResizeObserver(() => requestAnimationFrame(mesure)).observe(c); // au cadre suivant, sinon la hauteur posée ici relance l'observateur
  addEventListener("themechange", peindre); matchMedia("(prefers-color-scheme:dark)").addEventListener("change", peindre);
  return Object.assign(peindre, { c });
}
export const coul = n => getComputedStyle(document.documentElement).getPropertyValue("--" + n).trim();
// Couleur d'une variable CSS en [r, v, b], quelle que soit son écriture (hex, oklch, color-mix...)
let goutte;
export const rvb = n => { goutte ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true }); goutte.clearRect(0, 0, 1, 1); goutte.fillStyle = coul(n); goutte.fillRect(0, 0, 1, 1); return [...goutte.getImageData(0, 0, 1, 1).data.slice(0, 3)]; };
export const melange2 = (a, b, u) => a.map((v, i) => Math.round(v + (b[i] - v) * u));
// Police de la page dans un canevas
export const police = (c, px, gras = 400) => { c.font = `${gras} ${px}px ${coul("ui") || getComputedStyle(c.canvas).fontFamily}`; };

// Mouvement : seulement sur demande, une seule fois, en pause hors de l'écran, sauté si le lecteur préfère moins d'animations.
export const calme = matchMedia("(prefers-reduced-motion:reduce)");
export function animer(cadre, ms, image, fin = () => {}) {
  if (calme.matches) { image(1); fin(); return () => {}; }
  let id = 0, u = 0, der = 0, fini = false;
  const stop = () => { fini = true; cancelAnimationFrame(id); o.disconnect(); };
  const tour = t => { u = Math.min(1, u + (der ? Math.max(0, t - der) : 0) / ms); der = t; image(u); if (u < 1) id = requestAnimationFrame(tour); else { stop(); fin(); } };
  const o = new IntersectionObserver(e => { cancelAnimationFrame(id); der = 0; if (!fini && e.at(-1).isIntersecting) id = requestAnimationFrame(tour); }); o.observe(cadre); // hors de l'écran, plus rien ne tourne
  return stop;
}
// Bouton lecture et pause. image(u) dessine l'instant u, de 0 à 1.
export function lecteur(boite, cadre, nom, ms, image) {
  let stop = null, u = 1;
  const arret = () => { stop?.(); stop = null; b.textContent = u > 0 && u < 1 ? "Reprendre" : nom; };
  const b = bouton(boite, nom, () => {
    if (stop) return arret();
    const d = u < 1 ? u : 0; b.textContent = "Pause";
    stop = animer(cadre, ms * (1 - d), v => { u = d + (1 - d) * v; image(u); }, () => { stop = null; u = 1; b.textContent = nom; });
    if (calme.matches) stop = null;
  });
  b.style.minWidth = "9.5em"; b.style.textAlign = "center"; b.style.boxSizing = "border-box";
  return { arret() { u = 1; arret(); } };
}
export const legende = (boite, L) => boite.append(h("div", "legende", L.map(([c, t, p]) => `<span><i class="${p ? "point" : "trait"}" style="background:var(--${c})"></i><bdi>${t}</bdi></span>`).join("")));

// Quelques règles propres aux figures, pour qu'elles tiennent debout dans n'importe quel habillage
const st = document.createElement("style");
st.textContent = `.fig .regles label>*{white-space:nowrap}.fig .regles input{min-width:0;flex-shrink:1}.fig .regles label{max-width:100%}`;
document.head.append(st);

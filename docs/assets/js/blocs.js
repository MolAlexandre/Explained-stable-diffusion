// Moteur de schémas-blocs. Une description JS → une chaîne SVG.
// Aucune dépendance au DOM : le même code sert au site et à l'export pour les README.

export const KINDS = {
  data: "Tenseur / donnée",
  conv: "Convolution",
  norm: "Normalisation / activation",
  attn: "Attention",
  lin: "Linéaire / MLP",
  res: "Changement de résolution",
  cond: "Conditionnement",
  zero: "Initialisé à zéro",
  op: "Opération",
  loss: "Fonction de perte",
};

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// « x_t » est un indice, « q_sample » un identifiant : au-delà d'un caractère il faut des accolades.
const isMark = (s, i) => (s[i] === "_" || s[i] === "^") && i > 0 && s[i - 1] !== " " && i + 1 < s.length &&
  (s[i + 1] === "{" || !/[A-Za-z]/.test(s[i + 2] || "") || !/[A-Za-z]/.test(s[i + 1]));

/** Le même balisage, en HTML. */
export function richHtml(s) {
  let out = "", i = 0;
  while (i < s.length) {
    if (isMark(s, i)) {
      const tag = s[i] === "_" ? "sub" : "sup";
      const body = s[i + 1] === "{" ? s.slice(i + 2, s.indexOf("}", i)) : s[i + 1];
      i += s[i + 1] === "{" ? body.length + 3 : 2;
      out += `<${tag}>${esc(body)}</${tag}>`;
    } else out += esc(s[i++]);
  }
  return out;
}

/** Mini-balisage : x_t, x_{t-1}, z^2 → indices et exposants. */
export function rich(s) {
  let out = "", i = 0, back = 0, chapeau = "";
  const dx = () => { const d = chapeau; chapeau = ""; return d; };
  const flush = () => { if (back) { const d = -back; back = 0; return dx() + ` dy="${d}"`; } return dx(); };
  let buf = "";
  const push = () => { if (buf) { out += `<tspan${flush()}>${esc(buf)}</tspan>`; buf = ""; } };
  while (i < s.length) {
    const c = s[i];
    if (isMark(s, i)) {
      push();
      let body;
      if (s[i + 1] === "{") { const j = s.indexOf("}", i); body = s.slice(i + 2, j); i = j + 1; }
      else { body = s[i + 1]; i += 2; }
      const d = c === "_" ? 3.5 : -4.5;
      out += `<tspan${dx()} dy="${d - back}" font-size="76%">${esc(body)}</tspan>`;
      back = d;
    } else if (s[i + 1] === "\u0302") { // chapeau dessiné à part : les polices placent mal l'accent combinant
      push();
      out += `<tspan${flush()}>${esc(c)}</tspan><tspan dx="-.53em">ˆ</tspan>`; chapeau = ' dx=".17em"'; i += 2;
    } else { buf += c; i++; }
  }
  push();
  return out;
}
export const plain = s => richHtml(String(s ?? "")).replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

const DEF = { op: [30, 30], data: [92, 40] };

function norm(id, n) {
  const [k, x, y, w, h, t = "", s = "", o = {}] = n;
  const d = DEF[k] || [130, 40];
  return { id, k, x, y, w: w || d[0], h: h || d[1], t, s, ...o };
}

const port = (n, side, off = 0) => ({
  l: [n.x - n.w / 2, n.y + off, -1, 0], r: [n.x + n.w / 2, n.y + off, 1, 0],
  t: [n.x + off, n.y - n.h / 2, 0, -1], b: [n.x + off, n.y + n.h / 2, 0, 1],
}[side]);

function parseEnd(e) {
  const m = /^([\w-]+)(?::([lrtb])([+-]\d+)?)?$/.exec(e.trim());
  if (!m) throw new Error("extrémité illisible : " + e);
  return { id: m[1], side: m[2], off: +(m[3] || 0) };
}

function autoSides(a, b) {
  const gx = Math.abs(a.x - b.x) - (a.w + b.w) / 2, gy = Math.abs(a.y - b.y) - (a.h + b.h) / 2;
  if (gx >= gy) return a.x < b.x ? ["r", "l"] : ["l", "r"];
  return a.y < b.y ? ["b", "t"] : ["t", "b"];
}

function route(p, q, e) {
  const [x1, y1, dx1] = p, [x2, y2, dx2] = q;
  const P = [[x1, y1]];
  if (e.via) {
    // points de passage : null garde la coordonnée courante, ce qui force l'orthogonalité
    let [cx, cy] = [x1, y1];
    for (const [vx, vy] of e.via) { cx = vx ?? cx; cy = vy ?? cy; P.push([cx, cy]); }
  } else if (dx1 && dx2) {
    if (Math.abs(y1 - y2) > 0.5) { const m = e.m != null ? e.m : (x1 + x2) / 2; P.push([m, y1], [m, y2]); }
  } else if (!dx1 && !dx2) {
    if (Math.abs(x1 - x2) > 0.5) { const m = e.m != null ? e.m : (y1 + y2) / 2; P.push([x1, m], [x2, m]); }
  } else if (dx1) P.push([x2, y1]);
  else P.push([x1, y2]);
  P.push([x2, y2]);
  return P.filter((v, i) => !i || v[0] !== P[i - 1][0] || v[1] !== P[i - 1][1]);
}

function rounded(P, r = 9) {
  let d = `M${P[0][0]} ${P[0][1]}`;
  for (let i = 1; i < P.length - 1; i++) {
    const [a, b, c] = [P[i - 1], P[i], P[i + 1]];
    const la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const q = Math.min(r, la / 2, lc / 2);
    d += `L${b[0] - ((b[0] - a[0]) / la) * q} ${b[1] - ((b[1] - a[1]) / la) * q}`;
    d += `Q${b[0]} ${b[1]} ${b[0] + ((c[0] - b[0]) / lc) * q} ${b[1] + ((c[1] - b[1]) / lc) * q}`;
  }
  const [z, y] = [P[P.length - 1], P[P.length - 2]];
  const L = Math.hypot(z[0] - y[0], z[1] - y[1]) || 1, ux = (z[0] - y[0]) / L, uy = (z[1] - y[1]) / L;
  d += `L${z[0] - ux * 5} ${z[1] - uy * 5}`;
  const a = 8, b = 3.8;
  const head = `M${z[0]} ${z[1]}L${z[0] - ux * a - uy * b} ${z[1] - uy * a + ux * b}L${z[0] - ux * a + uy * b} ${z[1] - uy * a - ux * b}Z`;
  return { d, head };
}

// Largeur approchée d'un texte, sans DOM : assez juste pour dimensionner une boîte.
const TL = { t: 16.5, s: 13.6, l: 13.6 };
const large = (txt, px, gras) => {
  let w = 0; const t = String(txt).replace(/[_^]\{([^}]*)\}/g, "$1").replace(/[_^](?=\S)/g, "");
  for (const c of t) w += /[ilj.,:;'|!·]/.test(c) ? 0.28 : /[mwMW—]/.test(c) ? 0.86 : /[A-Z×ΣΔ→←−+=]/.test(c) ? 0.66 : c === " " ? 0.26 : /\u0302/.test(c) ? 0 : 0.55;
  return w * px * (gras ? 1.03 : 0.99);
};
const fsT = n => (n.fs ? Math.max(n.fs + 2, 14.5) : TL.t);
function taille(n) {
  if (n.k === "op") { if (n.w > 1) { n.w = n.h = Math.max(n.w, 32); } return; }
  if (n.rot) return;
  const T = String(n.t).split("\n"), S = n.s ? String(n.s).split("\n") : [];
  n.w = Math.max(n.w * 0.9, 18 + Math.max(...T.map(x => large(x, fsT(n), true)), ...S.map(x => large(x, TL.s))));
  n.h = Math.max(n.h, 14 + T.length * fsT(n) * 1.18 + S.length * 17);
}
/** Met en page : agrandit les boîtes à leur texte, écarte ce qui se touche, resserre les vides, rogne les marges. */
function agencer(spec, N, E) {
  const L = Object.values(N), avant = Object.fromEntries(L.map(n => [n.id, { w: n.w, h: n.h }]));
  L.forEach(taille);
  const groupes = (spec.groups || []).map(g => ({ ...g, dans: L.filter(n => n.x > g.x && n.x < g.x + g.w && n.y > g.y && n.y < g.y + g.h).map(n => n.id) }));
  const etiq = E.filter(e => e.l && !e.at && !e.via);
  const axe = (c, d, autre, ad) => {
    const cuts = [], M = v => cuts.reduce((q, [at, k]) => (v > at ? q + k : q), v), tri = [...L].sort((a, b) => a[c] - b[c]);
    for (let j = 0; j < tri.length; j++) for (let i = 0; i < j; i++) {
      const a = tri[i], b = tri[j]; if (b[c] - a[c] < 1) continue;
      const marge = c === "x" ? 4 : 0;
      if (Math.abs(a[autre] - b[autre]) >= (a[ad] + b[ad]) / 2 + marge) continue;
      const jeu0 = b[c] - a[c] - (avant[a.id][d] + avant[b.id][d]) / 2;
      let jeu = Math.max(c === "x" ? 14 : 10, Math.min(jeu0, c === "x" ? 26 : 20));
      if (c === "x") { const e = etiq.find(e => (e.a === a.id && e.b === b.id) || (e.a === b.id && e.b === a.id)); if (e) jeu = Math.max(jeu, large(e.l, TL.l) + 26); }
      const manque = (a[d] + b[d]) / 2 + jeu + (c === "x" ? 5 * (a.stack || 0) : 5 * (b.stack || 0)) - (M(b[c]) - M(a[c]));
      if (manque > 0.5) cuts.push([(a[c] + b[c]) / 2, manque]);
    }
    // zones occupées, dans les nouvelles coordonnées
    const occ = L.map(n => [M(n[c]) - n[d] / 2 - 2, M(n[c]) + n[d] / 2 + 2 + (c === "x" ? 5 * (n.stack || 0) : 0)]);
    for (const g of groupes) { const a = M(g[c]), b = M(g[c] + g[d]); occ.push([a - 6, a + (c === "y" && g.t ? 26 : 8)], [b - 8, b + 6]); if (c === "x" && g.t) occ.push([a, a + large(g.t, 14.5, true) + 24]); }
    for (const e of E) { for (const v of e.via || []) { const q = v[c === "x" ? 0 : 1]; if (q != null) occ.push([M(q) - 9, M(q) + 9]); } if (e.at && e.l) { const q = M(e.at[c === "x" ? 0 : 1]), k = c === "x" ? large(e.l, TL.l) / 2 + 4 : 10; occ.push([q - k, q + k]); } if (e.m != null) occ.push([M(e.m) - 6, M(e.m) + 6]); }
    if (c === "x") for (const e of etiq) { const q = (M(N[e.a].x) + M(N[e.b].x)) / 2, k = large(e.l, TL.l) / 2 + 6; occ.push([q - k, q + k]); }
    for (const t of spec.notes || []) { const q = M(t[c]); if (c === "y") occ.push([q - 16, q + 8]); else { const k = large(t.t, 14.5, true), a = t.a === "start" ? q : t.a === "end" ? q - k : q - k / 2; occ.push([a, a + k]); } }
    for (const m of spec.marks || []) occ.push([M(m[c]) - 11, M(m[c]) + 11]);
    occ.sort((a, b) => a[0] - b[0]);
    const vides = []; let fin = occ[0][1]; const maxi = c === "x" ? 34 : 30;
    for (const [a, b] of occ) { if (a - fin > maxi) vides.push([fin, a, a - fin - maxi]); fin = Math.max(fin, b); }
    return v => { const u = M(v); let q = u; for (const [a, b, k] of vides) q -= u >= b ? k : u > a ? ((u - a) / (b - a)) * k : 0; return q; };
  };
  const X = axe("x", "w", "y", "h"), Y = axe("y", "h", "x", "w");
  for (const n of L) { n.x = X(n.x); n.y = Y(n.y); }
  for (const e of E) { if (e.via) e.via = e.via.map(([a, b]) => [a == null ? null : X(a), b == null ? null : Y(b)]); if (e.at) e.at = [X(e.at[0]), Y(e.at[1])]; if (e.m != null) e.m = null; }
  const notes = (spec.notes || []).map(t => ({ ...t, x: X(t.x), y: Y(t.y) })), marks = (spec.marks || []).map(m => ({ ...m, x: X(m.x), y: Y(m.y) }));
  for (const g of groupes) {
    let a = X(g.x), b = X(g.x + g.w), c = Y(g.y), d = Y(g.y + g.h);
    for (const id of g.dans) { const n = N[id]; a = Math.min(a, n.x - n.w / 2 - 12); b = Math.max(b, n.x + n.w / 2 + 12 + 5 * (n.stack || 0)); c = Math.min(c, n.y - n.h / 2 - 12 - 5 * (n.stack || 0)); d = Math.max(d, n.y + n.h / 2 + 12); }
    if (g.t) b = Math.max(b, a + large(g.t, 14.5, true) + 26);
    Object.assign(g, { x: a, y: c, w: b - a, h: d - c });
  }
  // groupes empilés de même colonne : mêmes bords
  if (groupes.length > 1) for (const g of groupes) for (const q of groupes) if (Math.abs(g.x - q.x) < 40 && (spec.groups[groupes.indexOf(g)].w === spec.groups[groupes.indexOf(q)].w)) { const b = Math.max(g.x + g.w, q.x + q.w), a = Math.min(g.x, q.x); g.x = q.x = a; g.w = q.w = b - a; }
  return { groupes, notes, marks };
}

const memo = new Map();
/** Met une description à plat : nœuds, arêtes résolues et profondeur (ordre du passage avant). */
export function compile(spec, { brut = false } = {}) {
  brut ||= !!spec.brut;
  const cle = spec.id + brut; if (memo.has(cle) && memo.get(cle).spec === spec) return memo.get(cle);
  const N = {};
  for (const [id, n] of Object.entries(spec.nodes)) N[id] = norm(id, n);
  const plats = (spec.edges || []).map(raw => { const e = typeof raw === "string" ? { p: raw } : { ...raw }, [a, b] = e.p.split(">").map(parseEnd); if (!N[a.id] || !N[b.id]) throw new Error(`${spec.id}: arête inconnue ${e.p}`); return { ...e, a: a.id, b: b.id }; });
  const page = brut ? { groupes: spec.groups || [], notes: spec.notes || [], marks: spec.marks || [] } : agencer(spec, N, plats);
  const E = plats.map((e, i) => {
    const [a, b] = e.p.split(">").map(parseEnd);
    const A = N[a.id], B = N[b.id];
    const [sa, sb] = autoSides(A, B);
    const pts = route(port(A, a.side || sa, a.off), port(B, b.side || sb, b.off), e);
    return { ...e, i, a: a.id, b: b.id, pts, ...rounded(pts, e.r) };
  });
  const depth = Object.fromEntries(Object.keys(N).map(k => [k, 0]));
  for (let it = 0, moved = true; moved && it < 80; it++) {
    moved = false;
    for (const e of E) if (!e.back && depth[e.b] < depth[e.a] + 1) { depth[e.b] = depth[e.a] + 1; moved = true; }
  }
  let box = [0, 0, spec.w, spec.h];
  if (!brut) {
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9; const met = (x0, x1, y0, y1) => { a = Math.min(a, x0); b = Math.max(b, x1); c = Math.min(c, y0); d = Math.max(d, y1); };
    for (const n of Object.values(N)) { const k = 5 * (n.stack || 0); met(n.x - n.w / 2 - (n.badge || n.neuf ? 8 : 0), n.x + n.w / 2 + k + (n.to ? 9 : 0), n.y - n.h / 2 - k - (n.to || n.badge || n.neuf ? 9 : 0), n.y + n.h / 2); }
    for (const g of page.groupes) met(g.x, g.x + g.w, g.y, g.y + g.h);
    for (const e of E) { for (const [x, y] of e.pts) met(x, x, y, y); if (e.l && e.at) { const k = large(e.l, TL.l) / 2; met(e.at[0] - k, e.at[0] + k, e.at[1] - 13, e.at[1] + 4); } }
    for (const t of page.notes) { const k = large(t.t, 14.5, true), x = t.a === "start" ? t.x : t.a === "end" ? t.x - k : t.x - k / 2; met(x, x + k, t.y - 14, t.y + 5); }
    for (const m of page.marks) met(m.x - 10, m.x + 10, m.y - 10, m.y + 10);
    box = [a - 14, c - 14, b - a + 28, d - c + 28].map(v => Math.round(v * 10) / 10);
  }
  const sortie = { N, E, depth, box, ...page, spec };
  memo.set(cle, sortie);
  return sortie;
}

function drawNode(n, o, num) {
  const x = n.x - n.w / 2, y = n.y - n.h / 2;
  const cls = ["n", o.focus && o.focus !== n.id && "loin", o.focus === n.id && "cible", "k-" + n.k, n.frozen && "frozen", n.to && "open", n.neuf && "neuf", n.ghost && "ghost"].filter(Boolean).join(" ");
  let g = "";
  if (n.k === "op" && n.w <= 1) return "";
  if (n.k === "op") {
    g += `<circle class="f" cx="${n.x}" cy="${n.y}" r="${n.w / 2}"/><text class="t" x="${n.x}" y="${n.y}" dy=".35em">${rich(n.t)}</text>`;
    if (num) g += `<g class="num"><circle cx="${x}" cy="${y + n.h}" r="9.5"/><text x="${x}" y="${y + n.h}" dy=".34em">${num}</text></g>`;
  } else {
    if (n.stack) for (let i = n.stack; i > 0; i--) g += `<rect class="f pile" x="${x + i * 5}" y="${y - i * 5}" width="${n.w}" height="${n.h}" rx="6"/>`;
    const slope = n.trap ? n.h * 0.2 * n.trap : 0;
    if (n.trap) {
      const l = Math.max(0, -slope), r = Math.max(0, slope);
      g += `<path class="f" stroke-linejoin="round" d="M${x} ${y + l}L${x + n.w} ${y + r}L${x + n.w} ${y + n.h - r}L${x} ${y + n.h - l}Z"/>`;
      if (n.frozen) g += `<path class="hatch" d="M${x} ${y + l}L${x + n.w} ${y + r}L${x + n.w} ${y + n.h - r}L${x} ${y + n.h - l}Z"/>`;
    } else {
      const rx = n.k === "data" ? 3 : n.k === "loss" ? n.h / 2 : 6;
      g += `<rect class="f" x="${x}" y="${y}" width="${n.w}" height="${n.h}" rx="${rx}"/>`;
      if (n.frozen) g += `<rect class="hatch" x="${x}" y="${y}" width="${n.w}" height="${n.h}" rx="${rx}"/>`;
    }
    const lines = String(n.t).split("\n"), subs = n.s ? String(n.s).split("\n") : [];
    const lh = fsT(n) * 1.18, sh = 17;
    const H = lines.length * lh + subs.length * sh;
    const tr = n.rot ? ` transform="rotate(-90 ${n.x} ${n.y})"` : "";
    let cy = n.y - H / 2;
    g += `<g${tr}>`;
    for (const l of lines) { g += `<text class="t" x="${n.x}" y="${cy + lh * 0.76}"${n.fs ? ` style="font-size:${fsT(n)}px"` : ""}>${rich(l)}</text>`; cy += lh; }
    for (const l of subs) { g += `<text class="s" x="${n.x}" y="${cy + sh * 0.74}">${rich(l)}</text>`; cy += sh; }
    g += "</g>";
    if (n.to && o.interactive) g += `<g class="plus"><circle cx="${x + n.w}" cy="${y}" r="8"/><path d="M${x + n.w - 3.6} ${y}h7.2M${x + n.w} ${y - 3.6}v7.2"/></g>`;
    if (n.badge) g += [...n.badge].map((b, i) => `<g class="badge"><circle cx="${x + 2 + 20 * i}" cy="${y + 2}" r="9"/><text x="${x + 2 + 20 * i}" y="${y + 2}" dy=".34em">${esc(b)}</text></g>`).join("");
    if (num) g += `<g class="num"><circle cx="${x}" cy="${y + n.h}" r="9.5"/><text x="${x}" y="${y + n.h}" dy=".34em">${num}</text></g>`;
    if (n.neuf) { const x0 = x + 20 * (n.badge || "").length; g += `<g class="tag"><rect x="${x0 - 6}" y="${y - 11}" width="62" height="19" rx="9.5"/><text x="${x0 + 25}" y="${y + 2.8}">${o.lang === "en" ? "new" : "nouveau"}</text></g>`; }
  }
  const act = o.interactive && (n.info || n.to);
  return `<g class="${cls}" data-id="${n.id}"${act ? ` tabindex="0" role="button" aria-label="${esc(plain(n.t).replace(/\n/g, " "))}"` : ""}>${g}</g>`;
}

export function render(spec, o = {}) {
  const { N, E, depth, box, groupes, notes, marks } = compile(spec, o);
  const pid = `h-${spec.id}${o.suffix || ""}`;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" class="bloc-svg" viewBox="${box.join(" ")}" role="${o.interactive ? "group" : "img"}" aria-label="${esc(spec.title)}"${o.size ? ` width="${box[2]}" height="${box[3]}"` : ""}>`;
  if (o.style) s += `<style>${o.style}</style>`;
  if (o.bg) s += `<rect class="bg" x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" rx="10"/>`;
  s += `<defs><pattern id="${pid}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V7" class="hl"/></pattern></defs>`;
  for (const g of groupes) {
    s += `<g class="grp ${g.k ? "g-" + g.k : ""}"><rect x="${g.x}" y="${g.y}" width="${g.w}" height="${g.h}" rx="10"/>`;
    if (g.t) s += `<text x="${g.x + (g.end ? g.w - 12 : 12)}" y="${g.low ? g.y + g.h - 10 : g.y + 18}"${g.end ? ' text-anchor="end"' : ""}>${rich(g.t)}</text>`;
    s += "</g>";
  }
  for (const e of E) {
    s += `<g class="e ${e.k ? "e-" + e.k : ""}" data-i="${e.i}" data-d="${depth[e.a]}"><path class="w" d="${e.d}"/><path class="h" d="${e.head}"/>`;
    if (e.l) {
      // étiquette au milieu du plus long segment, ou à la position donnée
      let [lx, ly] = e.at || [0, 0];
      if (!e.at) {
        let best = -1;
        for (let i = 1; i < e.pts.length; i++) {
          const [a, b] = [e.pts[i - 1], e.pts[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (L > best) { best = L; lx = (a[0] + b[0]) / 2; ly = (a[1] + b[1]) / 2 - (a[1] === b[1] ? 7 : 0); if (a[0] === b[0]) lx += 8; e.v = a[0] === b[0]; }
        }
      }
      s += `<text class="l" x="${lx}" y="${ly}"${e.v || e.start ? ' text-anchor="start"' : ""}${e.v ? ' dy=".35em"' : ""}>${rich(e.l)}</text>`;
    }
    s += "</g>";
  }
  const rangs = o.num || {};
  for (const n of Object.values(N)) s += drawNode(n, o, rangs[n.id]);
  for (const m of marks) s += `<g class="badge"><circle cx="${m.x}" cy="${m.y}" r="9"/><text x="${m.x}" y="${m.y}" dy=".34em">${esc(m.t || "t")}</text></g>`;
  for (const t of notes) s += `<text class="note ${t.c || ""}" x="${t.x}" y="${t.y}" text-anchor="${t.a || "middle"}">${rich(t.t)}</text>`;
  s += "</svg>";
  return s.replaceAll('class="hatch"', `class="hatch" fill="url(#${pid})"`);
}

export const usedKinds = spec => {
  const k = new Set(Object.values(spec.nodes).map(n => n[0]));
  return Object.keys(KINDS).filter(x => k.has(x));
};
export const hasFrozen = spec => Object.values(spec.nodes).some(n => n[7]?.frozen);

/** Styles communs, injectés tels quels dans les SVG exportés. */
export const SVG_CSS = `
.bloc-svg{font-family:var(--ui,"Segoe UI",Helvetica,Arial,sans-serif)}
.bloc-svg text{text-anchor:middle;fill:var(--ink)}
.bloc-svg .bg{fill:var(--surface)}
.bloc-svg .t{font-size:16.5px;font-weight:600}
.bloc-svg .s{font-size:13.6px;fill:var(--soft);font-weight:450}
.bloc-svg .f{stroke-width:1.25}
.bloc-svg .hl{stroke:var(--ink);stroke-opacity:.16;stroke-width:2}
.bloc-svg .hatch{stroke:none}
.bloc-svg .k-data .f{fill:var(--surface);stroke:var(--ink)}
.bloc-svg .k-op .f{fill:var(--surface);stroke:var(--ink)}
.bloc-svg .k-op .t{font-size:19px;font-weight:500}
.bloc-svg .k-loss .f{fill:var(--ink);stroke:var(--ink)}
.bloc-svg .k-loss .t{fill:var(--surface)}
.bloc-svg .k-loss .s{fill:var(--surface);opacity:.75}
${["conv", "attn", "res", "lin", "cond", "zero", "norm"].map(k => `.bloc-svg .k-${k} .f{fill:var(--${k}-f);stroke:var(--${k}-b)}.bloc-svg .k-${k} .t{fill:var(--${k}-t)}`).join("\n")}
.bloc-svg .ghost{opacity:.45}
.bloc-svg .e .w{fill:none;stroke:var(--ink);stroke-width:1.6;stroke-linejoin:round}
.bloc-svg .e .h{fill:var(--ink)}
.bloc-svg .e .l{font-size:13.6px;fill:var(--soft)}
.bloc-svg .e-cond .w{stroke:var(--cond)}.bloc-svg .e-cond .h{fill:var(--cond)}
.bloc-svg .e-skip .w{stroke:var(--conv);stroke-dasharray:5 4}.bloc-svg .e-skip .h{fill:var(--conv)}
.bloc-svg .e-zero .w{stroke:var(--zero)}.bloc-svg .e-zero .h{fill:var(--zero)}
.bloc-svg .e-soft .w{stroke:var(--axis)}.bloc-svg .e-soft .h{fill:var(--axis)}
.bloc-svg .e-loop .w{stroke:var(--soft);stroke-dasharray:2 4;stroke-linecap:round}.bloc-svg .e-loop .h{fill:var(--soft)}
.bloc-svg .grp rect{fill:var(--paper);stroke:var(--line);stroke-width:1.2}
.bloc-svg .grp text{text-anchor:start;font-size:14.5px;font-weight:620;fill:var(--ink)}
.bloc-svg .grp text[text-anchor=end]{text-anchor:end}
.bloc-svg .l[text-anchor=start]{text-anchor:start}
.bloc-svg .note{font-size:14.5px;fill:var(--soft)}
.bloc-svg .note[text-anchor=start]{text-anchor:start}.bloc-svg .note[text-anchor=end]{text-anchor:end}
.bloc-svg .note.strong{font-weight:650;fill:var(--ink);font-size:15px}
.bloc-svg .badge circle{fill:var(--cond)}
.bloc-svg .badge text{fill:var(--surface);font-size:12.5px;font-weight:700}
.bloc-svg .num circle{fill:var(--ink)}
.bloc-svg .num text{fill:var(--surface);font-size:12.5px;font-weight:700}
.bloc-svg .tag rect{fill:var(--ink)}
.bloc-svg .tag text{fill:var(--surface);font-size:12px;font-weight:600}
`;

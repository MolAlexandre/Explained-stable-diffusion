// La carte de l'accueil. Le HTML vient de tools/carte.mjs et suffit sans ce script : chaque vignette est un lien vers sa section.
// Ici : 1. regarder une idée éclaire ce qu'il faut connaître avant ; 2. un clic fait avancer la caméra jusqu'à sa fiche ;
// 3. la fiche ouvre la page. L'adresse suit (#carte=patchgan) et le bouton retour recule d'un niveau.
import { idees, idee, pages } from "./plan.js";

import("./bruit.js").catch(() => new Promise(r => setTimeout(r, 800)).then(() => import("./bruit.js?r=1"))).catch(e => console.warn("fond absent", e.message)); // se peint tout seul

const carte = document.querySelector(".carte"), planche = carte.querySelector(".planche"), $ = (s, e = document) => e.querySelector(s);
const large = matchMedia("(min-width:1000px)"), calme = matchMedia("(prefers-reduced-motion:reduce)");
const typo = s => s.replace(/'/g, "’").replace(/ ([?!;:])/g, "\u00a0$1").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/[^ ]+-on(?= )/g, '<span class="uni">$&</span>');
const vig = Object.fromEntries([...planche.querySelectorAll("a.vignette")].map(v => [v.dataset.idee, v]));
const passages = [...document.querySelectorAll(".passage")];

// ——— Les dessins : déjà dans la page. S'ils ont changé depuis, on prend les nouveaux.
let dessins = {}; const empreinte = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
const chercher = async (u, n = 0) => { try { return await import(n ? `${u}?r=${n}` : u); } catch (e) { if (n > 2) throw e; await new Promise(r => setTimeout(r, 400 * 2 ** n)); return chercher(u, n + 1); } }; // un module refusé se redemande sous une autre adresse
const prets = chercher("./vignettes.js").then(m => { dessins = m;
  for (const id in vig) { const d = $(".dessin", vig[id]), s = m.vignette(id).replace(/\n\s*/g, " "); if (d.dataset.v !== empreinte(s)) { d.innerHTML = s; d.dataset.v = empreinte(s); } } }).catch(e => console.warn("dessins absents", e.message));
const animer = (hote, id) => { const s = $("svg", hote); if (!s || calme.matches || !dessins.animees?.has?.(id)) return null; try { return dessins.animer(s, id) || null; } catch (e) { console.warn(id, e); return null; } };

// ——— Ce que j'ai déjà ouvert : une petite coche.
let vues; try { vues = new Set(JSON.parse(localStorage.getItem("idees-vues") || "[]")); } catch { vues = new Set(); }
const cocher = id => { const v = vig[id]; if (!v.classList.contains("vue")) { v.classList.add("vue"); v.insertAdjacentHTML("beforeend", '<span class="lu">, déjà ouverte</span>'); } };
const retenir = id => { cocher(id); if (vues.has(id)) return; vues.add(id); try { localStorage.setItem("idees-vues", JSON.stringify([...vues])); } catch {} };
vues.forEach(id => vig[id] ? cocher(id) : vues.delete(id));

// ——— La caméra : planche → écran, x ↦ x·s + (cam.x, cam.y). Le reste de la carte se mesure à travers elle.
let cam = { x: 0, y: 0, s: 1 }, actif = null, fiches = [], cadre = 0, enVol = false;
const dans = (r, ref) => ({ x: (r.left - ref.left) / cam.s, y: (r.top - ref.top) / cam.s, w: r.width / cam.s, h: r.height / cam.s });
const place = el => dans(el.getBoundingClientRect(), planche.getBoundingClientRect()); // en coordonnées de la planche

// ——— 1. Regarder : l'idée, et les traits vers celles qu'il faut connaître avant.
const traits = document.createElementNS("http://www.w3.org/2000/svg", "svg");
traits.setAttribute("class", "liens-carte"); traits.setAttribute("aria-hidden", "true"); planche.append(traits);
let vive = null, attente = 0, stopSurvol = null;

const arrondi = (P, r = 7) => { // une ligne à angles droits, coins arrondis, pointe au bout
  P = P.filter((p, i) => !i || Math.abs(p[0] - P[i - 1][0]) + Math.abs(p[1] - P[i - 1][1]) > .5);
  let d = `M${P[0]}`; const n = P.length - 1, u = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, l]; };
  for (let i = 1; i < n; i++) { const [ax, ay, al] = u(P[i], P[i - 1]), [bx, by, bl] = u(P[i], P[i + 1]), q = Math.min(r, al / 2, bl / 2); d += `L${P[i][0] + ax * q} ${P[i][1] + ay * q}Q${P[i]} ${P[i][0] + bx * q} ${P[i][1] + by * q}`; }
  const [x, y] = P[n], [ux, uy, l] = u(P[n - 1], P[n]), court = n === 1 && l < 18, a = court ? 6.5 : 8, b = court ? 3 : 3.6; // entre deux voisines : une pointe, sans rond
  return `<path d="${d}L${x - ux * 5} ${y - uy * 5}"/><path class="plein" d="M${x} ${y}L${x - ux * a - uy * b} ${y - uy * a + ux * b}L${x - ux * a + uy * b} ${y - uy * a - ux * b}z"/>` + (court ? "" : `<circle class="plein" cx="${P[0][0]}" cy="${P[0][1]}" r="2.6"/>`);
};
function geometrie() { // les couloirs : entre les rangs, entre les zones. Les traits ne passent que là, jamais sur un mot.
  const c = {}, rangs = [];
  for (const p of pages) {
    const z = $(`.zone[data-page="${p.id}"]`, planche), r = place(z), fin = place($(".question", z));
    (rangs[p.rang] ||= []).push(r);
    p.idees.forEach((i, k) => { c[i.id] = { ...place(vig[i.id]), rang: p.rang, z: r, titre: fin.x + fin.w + 10, premier: !k, dernier: k === p.idees.length - 1 }; });
  }
  const sous = k => rangs[k + 1] ? (rangs[k][0].y + rangs[k][0].h + rangs[k + 1][0].y) / 2 : rangs[k][0].y + rangs[k][0].h + 8;
  const couloirs = k => [rangs[k][0].x - 9, ...rangs[k].slice(1).map((r, i) => (rangs[k][i].x + rangs[k][i].w + r.x) / 2), rangs[k].at(-1).x + rangs[k].at(-1).w + 9];
  return { c, sous, couloirs };
}
function chemin(a, b, G) {
  const A = G.c[a], B = G.c[b], cx = A.x + A.w / 2, mi = B.y + B.h / 2;
  if (A.rang === B.rang) {
    const entre = Object.values(G.c).some(v => v.rang === A.rang && v.x > A.x + 1 && v.x < B.x - 1);
    if (!entre) return [[A.x + A.w, mi], [B.x, mi]];
    const y = G.sous(A.rang), bx = B.x + B.w / 2; return [[cx, A.y + A.h], [cx, y], [bx, y], [bx, B.y + B.h]];
  }
  const P = [[cx, A.y + A.h], [cx, G.sous(A.rang)]], bas = G.sous(B.rang - 1);
  const haut = Math.max(B.titre, B.x + B.w / 2), parHaut = haut <= B.x + B.w - 14; // assez de place après le titre de la zone ?
  const cote = B.premier || !B.dernier ? -1 : 1, ex = parHaut ? haut : cote < 0 ? B.z.x - 9 : B.z.x + B.z.w + 9;
  for (let k = A.rang + 1; k < B.rang; k++) { const x0 = P.at(-1)[0], v = G.couloirs(k).sort((p, q) => Math.abs(p - x0) + Math.abs(p - ex) - Math.abs(q - x0) - Math.abs(q - ex))[0]; P.push([v, G.sous(k - 1)], [v, G.sous(k)]); }
  P.push([ex, bas]);
  return parHaut ? [...P, [ex, B.y]] : [...P, [ex, mi], [cote < 0 ? B.x : B.x + B.w, mi]];
}
// Les traits se dessinent, puis s'effacent en fondu ; ceux d'avant s'en vont pendant que les nouveaux arrivent.
function tracer(html) {
  for (const g of traits.children) { g.classList.remove("la"); setTimeout(() => g.remove(), 420); }
  if (!html) return; const g = document.createElementNS("http://www.w3.org/2000/svg", "g"); g.innerHTML = html; traits.append(g);
  g.querySelectorAll("path:not(.plein)").forEach(p => { const l = p.getTotalLength(); p.style.setProperty("--l", l); });
  g.getBoundingClientRect(); g.classList.add("la");
}
function eclairer(id) {
  clearTimeout(attente); if (id === vive || actif || enVol) return;
  eteindre(true); poserTous(); vive = id; const i = idee(id), v = vig[id];
  passages.forEach(p => p.classList.toggle("vive", p.dataset.idee === id));
  v.classList.add("vive"); v.closest(".zone").classList.add("la");
  if (!large.matches) return;
  i.avant.forEach(a => { vig[a].classList.add("requise"); vig[a].closest(".zone").classList.add("la"); });
  const G = geometrie(); tracer(i.avant.map(a => arrondi(chemin(a, id, G))).join(""));
  planche.classList.add("regarde");
  attente = setTimeout(() => { if (vive === id && !actif) stopSurvol = animer(v, id); }, 160);
}
function eteindre(relais) {
  clearTimeout(attente); stopSurvol?.(); stopSurvol = null; if (!vive) return;
  vig[vive].classList.remove("vive"); planche.querySelectorAll(".requise,.la").forEach(e => e.classList.remove("requise", "la"));
  passages.forEach(p => p.classList.remove("vive")); vive = null; if (relais !== true) { planche.classList.remove("regarde"); tracer(""); }
}
// après un vol de retour : l'idée sous le pointeur, ou celle que le clavier vient de quitter
const regarder = () => { const v = $("a.vignette:hover", planche) || (document.activeElement.matches("a.vignette:focus-visible") && document.activeElement); if (v) eclairer(v.dataset.idee); };
let retard = 0; const bientot = (f, ms) => { clearTimeout(retard); retard = setTimeout(f, ms); };
const survol = (id, ms) => id === vive ? clearTimeout(retard) : bientot(() => eclairer(id), ms);
planche.addEventListener("pointerover", e => { if (e.pointerType === "touch") return; const v = e.target.closest("a.vignette"); if (v) survol(v.dataset.idee, vive ? 80 : 70); else if (vive) bientot(eteindre, 260); });
planche.addEventListener("pointerleave", () => bientot(eteindre, 260));
planche.addEventListener("focusin", e => { const v = e.target.closest("a.vignette"); if (v?.matches(":focus-visible")) { clearTimeout(retard); eclairer(v.dataset.idee); } });
planche.addEventListener("focusout", () => bientot(eteindre, 60));
for (const p of passages) {
  p.addEventListener("pointerenter", e => e.pointerType !== "touch" && survol(p.dataset.idee, 40)); p.addEventListener("pointerleave", () => bientot(eteindre, 160));
  p.addEventListener("focus", () => p.matches(":focus-visible") && survol(p.dataset.idee, 0)); p.addEventListener("blur", () => bientot(eteindre, 60));
}

// ——— Au repos, la carte vit doucement : quelques dessins visibles jouent à tour de rôle, dans l'ordre du cours.
// Dès qu'on regarde une idée, les autres se posent.
const enVue = new Set(), jouent = new Map(); let tour = 0;
const poserTous = () => { for (const [, f] of jouent) f(); jouent.clear(); };
const oeil = new IntersectionObserver(es => es.forEach(e => { const id = e.target.dataset.idee; if (e.isIntersecting) enVue.add(id); else { enVue.delete(id); jouent.get(id)?.(); jouent.delete(id); } }), { threshold: .7 });
Object.values(vig).forEach(v => oeil.observe(v));
function battre() {
  if (calme.matches || actif || enVol || vive || document.hidden) return poserTous();
  if (jouent.size >= (large.matches ? 3 : 2)) return;
  for (let k = 0; k < idees.length; k++) { const id = idees[(tour + k) % idees.length].id; if (!enVue.has(id) || jouent.has(id)) continue;
    const stop = animer(vig[id], id); if (!stop) continue; tour = (tour + k + 1) % idees.length;
    const fin = setTimeout(() => { jouent.get(id)?.(); jouent.delete(id); }, 6400); jouent.set(id, () => { clearTimeout(fin); stop(); }); return; }
}
prets.then(() => setTimeout(() => setInterval(battre, 1300), 2600)); // après le débruitage de l'image

// ——— 2. La fiche.
const formule = el => { if (el && window.katex) window.katex.render(el.dataset.tex, el, { displayMode: false, throwOnError: false }); };
const formules = () => { document.querySelectorAll(".fiche-idee .formule:empty").forEach(formule); document.querySelectorAll(".math:not(.la)").forEach(m => { window.katex.render(m.textContent, m, { throwOnError: false }); m.classList.add("la"); }); };
// KaTeX ne sert ici qu'aux fiches et au tableau de révision : il arrive quand la page est au repos, ou au premier clic.
let katex = null; const composer = () => katex ||= new Promise((ok, non) => { const ici = u => new URL(`../katex/${u}`, import.meta.url).href;
  document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: ici("katex.min.css") }), Object.assign(document.createElement("script"), { src: ici("katex.min.js"), onload: ok, onerror: non })); }).then(formules, () => { katex = null; document.documentElement.classList.add("brut"); });
const auRepos = () => (window.requestIdleCallback ? requestIdleCallback(composer, { timeout: 2500 }) : setTimeout(composer, 3000));
if (document.readyState === "complete") auRepos(); else addEventListener("load", auRepos);
function ecrire(id) {
  const i = idee(id), p = pages.find(p => p.id === i.page), k = idees.findIndex(x => x.id === id), [av, ap] = [idees[k - 1], idees[k + 1]];
  const dit = `<dl class="dit"><div><dt>Le problème</dt><dd>${typo(i.probleme)}</dd></div><div><dt>L’idée</dt><dd>${typo(i.idee)}</dd></div><div><dt>Ce qu’on y gagne</dt><dd>${typo(i.gain)}</dd></div></dl>`;
  const requis = i.avant.length ? `<p class="avant">Il faut avoir vu : ${i.avant.map(a => `<a href="#carte=${a}" data-va="${a}">${typo(idee(a).nom)}</a>`).join(", ")}</p>` : "";
  const tex = i.tex ? `<div class="formule" data-tex="${i.tex.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"></div>` : "", ouvre = `<a class="ouvrir" href="${i.adresse}">Ouvrir la page</a>`;
  const f = document.createElement("article"); f.className = "fiche-idee"; f.dataset.id = id;
  if (large.matches) {
    const vb = $("svg", vig[id])?.viewBox.baseVal, etire = vb && vb.width / vb.height > 3;
    f.setAttribute("aria-labelledby", "titre-idee"); f.classList.toggle("f-large", !!etire);
    const saut = (x, sens) => x ? `<button type="button" data-va="${x.id}">${sens < 0 ? "← " : ""}<span class="lu">${sens < 0 ? "Idée précédente" : "Idée suivante"} : </span>${typo(x.nom)}${sens > 0 ? " →" : ""}</button>` : "<span></span>";
    f.innerHTML = `<header class="f-tete"><p class="f-zone">${p.n}. <a href="${p.id}.html">${typo(p.question)}</a></p><button type="button" data-recule>Revenir à la carte</button>` +
      `<h3 id="titre-idee" tabindex="-1"><b class="num"><span class="lu">Idée </span>${i.n}</b><span>${typo(i.nom)}</span><span class="phrase">${typo(i.phrase)}</span></h3></header>` +
      `<div class="f-gauche"><div class="dessin"></div>${tex}${requis}</div>${dit}<footer class="f-pied">${saut(av, -1)}${ouvre}${saut(ap, 1)}</footer><div class="cadre-f"></div>`;
  } else {
    f.id = "fiche-" + id; f.setAttribute("aria-label", i.nom);
    f.innerHTML = `<div class="f-dedans"><div><div class="dessin"></div>${dit}${tex}${requis}<footer class="f-pied">${ouvre}<button type="button" data-recule>Refermer</button></footer></div></div>`;
  }
  const s = $("svg", vig[id]); if (s) $(".dessin", f).append(s.cloneNode(true));
  composer(); formule($(".formule", f)); return f;
}

// Au large, la fiche est attachée à la planche par son dessin : le même, exactement superposé à celui de la vignette.
// q = 0 : repliée dans la vignette ; q = 1 : dépliée. La caméra et les fiches bougent dans la même image.
const melange = (a, b, p) => a + (b - a) * p;
const relatif = (e, r) => { const b = e.getBoundingClientRect(); return { x: b.left - r.left, y: b.top - r.top, w: b.width, h: b.height }; };
const image = e => $(".dessin svg", e) || $(".dessin", e);
function monter(id) {
  const el = ecrire(id); carte.append(el);
  const r = el.getBoundingClientRect(), c = carte.getBoundingClientRect(), v = vig[id];
  const f = { id, el, q: 0, bord: $(".cadre-f", el), s: relatif(image(el), r), h: r.height, x: Math.round((c.width - r.width) / 2), y: Math.round((c.height - r.height) / 2), v: place(v), d: place(image(v)) };
  const k = f.s.w / f.d.w; f.clip = [f.s.y + (f.v.y - f.d.y) * k, r.width - (f.s.x + (f.v.x + f.v.w - f.d.x) * k), r.height - (f.s.y + (f.v.y + f.v.h - f.d.y) * k), f.s.x + (f.v.x - f.d.x) * k];
  fiches.push(f); return f;
}
const origine = () => { const c = carte.getBoundingClientRect(), p = getComputedStyle(carte); return { x: parseFloat(p.paddingLeft), y: parseFloat(p.paddingTop), l: c.width, h: c.height }; };
const visee = (f, o) => { const s = f.s.w / f.d.w; return { s, x: f.x + f.s.x - o.x - s * f.d.x, y: f.y + f.s.y - o.y - s * f.d.y }; };
function peindre(o) {
  planche.style.transform = cam.s === 1 && !cam.x && !cam.y ? "" : `translate(${cam.x}px,${cam.y}px) scale(${cam.s})`;
  for (const f of fiches) {
    const k = f.pose ? 1 : (cam.s * f.d.w) / f.s.w, x = f.pose ? f.x : o.x + cam.x + cam.s * f.d.x - k * f.s.x, y = f.pose ? f.y : o.y + cam.y + cam.s * f.d.y - k * f.s.y, e = f.el.style;
    e.transform = `translate(${x}px,${y}px)` + (k === 1 ? "" : ` scale(${k})`); e.opacity = Math.min(1, f.q / .28);
    const c = f.clip.map(v => melange(v, 0, f.q)); e.clipPath = f.pose ? "" : `inset(${c.map(v => v - 1 + "px").join(" ")})`;
    f.bord.style.cssText = f.pose ? "" : `inset:${c.map(v => v + "px").join(" ")};border-width:${Math.min(3, 1 / k)}px`;
  }
}
// Le dessin d'une fiche ouverte joue en boucle, tant qu'il est à l'écran.
const jouer = f => { const d = $(".dessin", f.el); let arret = null; const o = new IntersectionObserver(e => { arret?.(); arret = e.at(-1).isIntersecting ? animer(d, f.id) : null; }); o.observe(d); return () => { o.disconnect(); arret?.(); }; };
const deposer = f => { f.stop?.(); f.el.remove(); fiches = fiches.filter(x => x !== f); };
const allure = t => { const u = t ** .74; return u * u * (3 - 2 * u); }; // part vite, se pose doucement

function voler(id, vol) {
  cancelAnimationFrame(cadre); let but = null; for (const f of fiches) { f.stop?.(); f.stop = null; f.pose = false; f.el.inert = f.id !== id; if (f.id === id) but = f; }
  if (id && !but) but = monter(id); const o = origine(); // après : une seule mise en page
  if (but && carte.lastElementChild !== but.el) carte.append(but.el); // au-dessus de celle qu'on quitte
  const A = { ...cam }, B = but ? visee(but, o) : { x: 0, y: 0, s: 1 }, qs = fiches.map(f => [f, f.q, f === but ? 1 : 0]);
  // si la fiche dépasse de l'écran, la page glisse en même temps jusqu'à la centrer (la carte entière y est alors aussi)
  const y0 = scrollY, haut = y0 + carte.getBoundingClientRect().top + (but?.y || 0), marge = Math.max(8, (innerHeight - (but?.h || 0)) / 2);
  const y1 = !but || (haut - 8 >= y0 && haut + but.h + 8 <= y0 + innerHeight) ? y0 : Math.max(0, haut - marge);
  // d'une fiche à une autre éloignée, on recule un peu en route pour voir où l'on va
  const m = c => [(o.l / 2 - o.x - c.x) / c.s, (o.h / 2 - o.y - c.y) / c.s], [ma, mb] = [m(A), m(B)], loin = Math.hypot(ma[0] - mb[0], ma[1] - mb[1]) * Math.min(A.s, B.s) / o.l;
  const creux = A.s > 1.2 && B.s > 1.2 ? Math.min(1.1, Math.max(0, loin - .55) * .7) : 0, D = !vol || calme.matches ? 0 : 450 + 240 * Math.min(1, creux);
  const poser = p => {
    if (!creux || p >= 1) cam = p >= 1 ? B : { x: melange(A.x, B.x, p), y: melange(A.y, B.y, p), s: melange(A.s, B.s, p) };
    else { const s = melange(A.s, B.s, p) / (1 + creux * 4 * p * (1 - p)), x = melange(ma[0], mb[0], p), y = melange(ma[1], mb[1], p); cam = { s, x: o.l / 2 - o.x - s * x, y: o.h / 2 - o.y - s * y }; }
    for (const [f, a, b] of qs) f.q = melange(a, b, p);
    if (y1 !== y0) scrollTo({ top: melange(y0, y1, p), behavior: "instant" });
    if (but) but.pose = p >= 1; peindre(o);
  };
  const fini = () => { enVol = false; planche.inert = !!but; fiches.filter(f => f !== but).forEach(deposer); poser(1); if (but) prets.then(() => { if (actif === id && fiches.includes(but) && !but.stop) but.stop = jouer(but); }); else regarder(); };
  enVol = true; if (!D) return fini();
  let t0; const pas = n => { t0 ??= n; const t = (n - t0) / D; if (t >= 1) return fini(); poser(allure(t)); cadre = requestAnimationFrame(pas); };
  poser(0); cadre = requestAnimationFrame(pas);
}

// En liste, la fiche s'ouvre sous sa rangée, et la rangée ne bouge pas sous le doigt.
function deplier(id, precedent) {
  const li = id && vig[id].closest("li"), ref = li || vig[precedent].closest("li"), y = ref.getBoundingClientRect().top;
  for (const f of fiches) { f.stop?.(); f.el.parentElement.remove(); vig[f.id].setAttribute("aria-expanded", "false"); vig[f.id].removeAttribute("aria-controls"); } fiches = [];
  scrollBy({ top: ref.getBoundingClientRect().top - y, behavior: "instant" });
  if (!id) return;
  const el = ecrire(id), hote = document.createElement("li"); hote.className = "li-fiche"; hote.append(el); li.after(hote);
  const f = { id, el }; fiches = [f]; vig[id].setAttribute("aria-expanded", "true"); vig[id].setAttribute("aria-controls", el.id);
  el.offsetHeight; el.classList.add("depliee");
  const t = li.getBoundingClientRect().top; if (t < 56 || t > innerHeight * .6) scrollBy({ top: t - 64, behavior: calme.matches ? "instant" : "smooth" });
  prets.then(() => { if (actif === id && !f.stop) f.stop = jouer(f); });
}

// ——— L'état : une seule entrée, qui suit l'adresse.
const annonce = Object.assign(document.createElement("p"), { className: "lu" }); annonce.setAttribute("aria-live", "polite"); carte.after(annonce);
const lire = () => { const m = /^#carte=([\w-]+)$/.exec(location.hash); return m && idee(m[1]) ? m[1] : null; };
function montrer(id, vol = true) {
  if (id === actif) return; const precedent = actif; clearTimeout(retard); eteindre(); poserTous(); actif = id;
  if (id) retenir(id);
  if (large.matches) {
    carte.classList.toggle("ouverte", !!id); if (!id) planche.inert = false; voler(id, vol); // inerte à la fin du vol : c'est tout un style à refaire
    if (id) $("h3", fiches.find(f => f.id === id).el).focus({ preventScroll: true }); else vig[precedent].focus({ preventScroll: true });
  } else { deplier(id, precedent); vig[id || precedent].focus({ preventScroll: true }); }
  annonce.textContent = id ? "" : "Retour à la carte.";
}
const adresse = id => location.pathname + location.search + (id ? "#carte=" + id : "");
function ouvrir(id) {
  if (id === actif) return;
  if (actif) history.replaceState(history.state, "", adresse(id)); else { history.scrollRestoration = "manual"; history.pushState({ carte: 1 }, "", adresse(id)); }
  montrer(id);
}
function reculer() { if (!actif) return; if (history.state?.carte) history.back(); else { history.replaceState(null, "", adresse()); montrer(null); } }
addEventListener("popstate", () => { montrer(lire()); if (!actif) history.scrollRestoration = "auto"; });

const simple = e => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button);
for (const id in vig) {
  vig[id].setAttribute("role", "button"); vig[id].setAttribute("aria-expanded", "false");
  vig[id].addEventListener("keydown", e => { if (e.key === " ") { e.preventDefault(); vig[id].click(); } });
}
passages.forEach(p => p.addEventListener("click", e => { if (!simple(e)) return; e.preventDefault(); ouvrir(p.dataset.idee); }));
carte.addEventListener("click", e => {
  const v = e.target.closest("a.vignette"); if (v) { if (simple(e)) { e.preventDefault(); v.dataset.idee === actif ? reculer() : ouvrir(v.dataset.idee); } return; }
  const va = e.target.closest("[data-va]"); if (va && simple(e)) { e.preventDefault(); return ouvrir(va.dataset.va); }
  if (e.target.closest("[data-recule]") || (actif && large.matches && !e.target.closest(".fiche-idee"))) reculer();
});
document.addEventListener("keydown", e => {
  if (e.defaultPrevented || document.querySelector(":popover-open") || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.target.closest?.("input,textarea,select,summary")) return;
  if (e.key === "Escape" && actif) { e.preventDefault(); return reculer(); }
  const sens = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!sens) return;
  const ici = actif || document.activeElement?.closest("a.vignette")?.dataset.idee, k = idees.findIndex(i => i.id === ici), suivante = k < 0 ? null : idees[k + sens];
  if (!suivante) return; e.preventDefault(); if (actif) ouvrir(suivante.id); else vig[suivante.id].focus();
});

// La fenêtre change de taille : tout se remet en place, sans vol.
let taille = carte.clientWidth;
const replacer = () => { const id = actif; cancelAnimationFrame(cadre); fiches.forEach(f => { f.stop?.(); (f.el.closest(".li-fiche") || f.el).remove(); }); fiches = []; cam = { x: 0, y: 0, s: 1 }; planche.style.transform = ""; if (id) { actif = null; montrer(id, false); } };
new ResizeObserver(() => { if (carte.clientWidth !== taille) { taille = carte.clientWidth; if (actif) replacer(); } }).observe(carte);
large.addEventListener("change", () => { eteindre(); planche.inert = false; carte.classList.remove("ouverte"); for (const id in vig) vig[id].setAttribute("aria-expanded", "false"); replacer(); });

// Arrivée par un lien : #carte=patchgan ouvre la fiche, #carte=latent montre la zone.
const depart = () => {
  const id = lire(), p = pages.find(p => location.hash === "#carte=" + p.id);
  if (id) { history.scrollRestoration = "manual"; montrer(id, false); }
  else if (p || location.hash === "#carte") { carte.scrollIntoView({ behavior: "instant" }); if (p) $(`.zone[data-page="${p.id}"] h2 a`).focus({ preventScroll: true }); }
};
document.fonts.ready.then(depart);

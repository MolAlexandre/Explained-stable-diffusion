// Visionneuse de schémas : titre et légende au-dessus, la feuille (60 % de l'écran au plus), les étapes, puis le bloc choisi.
// Moteur et données : ../blocs.js, ../schemas/.
import { render, compile, usedKinds, hasFrozen, KINDS, richHtml as riche } from "../blocs.js";
import { schemas } from "../schemas/index.js";
import { etapes } from "../schemas/etapes.js";

const REF = document.documentElement.dataset.ref || "";
const calme = matchMedia("(prefers-reduced-motion:reduce)");
const h = (t, c, html) => { const e = document.createElement(t); if (c) e.className = c; if (html != null) e.innerHTML = html; return e; };
const tex = m => (window.katex ? window.katex.renderToString(m, { throwOnError: false }) : `<code>${m}</code>`);
const btn = (c, t) => { const b = h("button", c, t); b.type = "button"; return b; };
const richHtml = s => riche(String(s).replace(/ ([:;?!»])/g, "\u00a0$1").replace(/« /g, "«\u00a0").replace(/(\S) = (\S)/g, "$1\u00a0=\u00a0$2")); // la ponctuation ne part jamais seule à la ligne
const MIN = 0.81, MAX = 1; // échelles : à 0,81 le plus petit texte (13,6) fait encore 11 px
let serie = 0;

export function monter(fig) {
  const cadre = fig.querySelector(".cadre"), cap = fig.querySelector("figcaption"), pile = [fig.dataset.schema];
  const tete = h("div", "sch-tete"), texte = h("div", "texte"), fil = h("div", "fil"), cote = h("div", "sch-cote"), lire = btn("lien", "Suivre le calcul");
  const corps = h("div", "sch-corps"), vue = h("div", "sch-vue"), info = h("div", "sch-info"), liste = h("ol", "etapes"), mots = h("details", "sch-mots", "<summary></summary>"), pied = h("div", "sch-pied");
  info.setAttribute("aria-live", "polite"); info.hidden = true;
  texte.append(fil); if (cap) texte.append(cap);
  const mini = fig.dataset.parent && miniature(fig); if (mini) { cote.append(mini); fig.classList.add("avec-mini"); }
  cote.append(lire); tete.append(texte, cote); mots.append(liste); corps.append(vue, mots); cadre.append(tete, corps, info, pied);
  let arret = null, choisi = null;

  // La légende ne présente que les couleurs nouvelles : celles d'un schéma précédent de la page sont déjà connues.
  const tous = [...document.querySelectorAll("[data-schema]")], rang = tous.indexOf(fig);
  const connues = new Set(tous.slice(0, rang).flatMap(f => usedKinds(schemas[f.dataset.schema])));
  const legende = spec => {
    const k = usedKinds(spec).filter(x => !["op", "loss", "data"].includes(x) && (pile.length > 1 || !connues.has(x)));
    const mode = rang === 0 ? `<p>Un clic sur un bloc donne ses dimensions et son code${Object.values(spec.nodes).some(n => n[7]?.to) ? ", le <b>+</b> l'ouvre" : ""}.</p>` : "";
    const gel = hasFrozen(spec) ? '<span><i class="hachure"></i>Poids gelés</span>' : "";
    pied.innerHTML = (k.length || gel ? `<div class="legende">${k.map(x => `<span><i style="background:var(--${x}-f);border-color:var(--${x}-b)"></i>${KINDS[x]}</span>`).join("")}${gel}</div>` : "") + mode;
    pied.hidden = !pied.innerHTML;
  };
  // les blocs clés, expliqués dans l'ordre de lecture, sans rien avoir à cliquer
  const lister = (spec, N, num) => {
    const ids = Object.keys(num); mots.hidden = !ids.length; liste.innerHTML = "";
    if (mots.hidden) return; mots.firstElementChild.textContent = ids.length > 1 ? `Les ${ids.length} étapes, en mots` : "L'étape, en mots";
    liste.style.setProperty("--cols", ids.length === 2 ? 2 : ids.length % 4 === 0 || ids.length === 7 ? 4 : 3);
    for (const id of ids) {
      const n = N[id], li = h("li", "", `<b>${richHtml(String(etapes[spec.id][id] || n.t).replace(/\n/g, " "))}</b> ${richHtml(n.info?.r || "")}`), g = () => vue.querySelector(`.n[data-id="${id}"]`);
      li.addEventListener("pointerenter", () => g()?.classList.add("vise")); li.addEventListener("pointerleave", () => g()?.classList.remove("vise")); liste.append(li);
    }
  };
  const fermer = rendre => { if (rendre) choisi?.focus({ preventScroll: true }); info.hidden = true; choisi?.classList.remove("sel"); choisi = null; };
  const montrer = n => {
    info.hidden = false; const i = n.info || {};
    const formes = [i.i && `entrée ${i.i}`, i.o && `sortie ${i.o}`].filter(Boolean).map(richHtml).join("<br>");
    info.innerHTML = `<div><h4>${richHtml(String(n.t).replace(/\n/g, " ") || "Bloc transformer")}<small>${n.to ? "" : KINDS[n.k] || ""}</small></h4><p>${richHtml(i.r || "")}</p></div><div class="droite">${formes ? `<p class="formes">${formes.replace(/\\ /g, " ")}</p>` : ""}${i.m ? `<div class="formule">${tex(i.m)}</div>` : ""}</div>`;
    const d = info.querySelector(".droite");
    if (i.c) {
      const [f, l] = i.c.split("#"), [a, b] = (l || "").split("-");
      const lien = h("a", "", `<code>${f}</code>${l ? ` ligne${b ? "s" : ""} ${a}${b ? " à " + b : ""}` : ""}`);
      lien.href = REF + f + (l ? `#L${a}${b ? "-L" + b : ""}` : ""); d.append(lien);
    }
    const actes = h("div", "actes");
    if (n.to && schemas[n.to]) { const b = btn("lien", "Ouvrir ce bloc"); b.onclick = () => ouvrir(n.to, n.id); actes.append(b); }
    const f = btn("lien", "Fermer"); f.onclick = () => fermer(true); actes.append(f); d.append(actes);
  };
  fig.addEventListener("keydown", e => { if (e.key === "Escape" && !info.hidden) { e.stopPropagation(); fermer(true); } });

  // Entrer dans un bloc : l'intérieur grandit depuis la boîte cliquée. Sortir : l'inverse. Bref, et seulement au clic.
  const rectDe = id => vue.querySelector(`.n[data-id="${id}"] .f:not(.pile)`)?.getBoundingClientRect();
  const grandir = (r, sens) => {
    const svg = vue.firstChild, R = svg.getBoundingClientRect(); if (!r || calme.matches || !R.width) return;
    const petit = `translate(${r.left - R.left}px,${r.top - R.top}px) scale(${r.width / R.width},${r.height / R.height})`, grand = `translate(${-(r.left - R.left) * R.width / r.width}px,${-(r.top - R.top) * R.height / r.height}px) scale(${Math.min(5, R.width / r.width)})`;
    svg.style.transformOrigin = "0 0";
    svg.animate([{ transform: sens > 0 ? petit : grand, opacity: 0 }, { opacity: 1, offset: 0.5 }, { transform: "none", opacity: 1 }], { duration: 300, easing: "cubic-bezier(.2,.75,.2,1)" });
  };
  const ouvrir = (id, depuis) => { const r = depuis && rectDe(depuis); pile.push(id); dessiner(); grandir(r, 1); fil.querySelector("button:last-of-type")?.focus({ preventScroll: true }); };
  const remonter = i => { const e = pile[i + 1]; pile.length = i + 1; dessiner(); const k = Object.values(compile(schemas[pile[i]]).N).find(n => n.to === e); grandir(k && rectDe(k.id), -1); if (k) vue.querySelector(`.n[data-id="${k.id}"]`)?.focus({ preventScroll: true }); };

  // L'échelle : la largeur offerte, au plus 60 % de la hauteur d'écran, et jamais un texte sous 11 px.
  let taille = null, dispo = 0, grand = false;
  // Un schéma qui ne tient pas dans la largeur : entier d'abord ; un toucher, ou le bouton, l'agrandit à l'endroit visé.
  const loupe = btn("lien loupe", "Agrandir"); loupe.hidden = true; cote.append(loupe);
  const agrandir = (g, x = 0.5) => { grand = g; mesurer(); vue.scrollLeft = x * vue.scrollWidth - vue.clientWidth / 2; };
  loupe.onclick = () => agrandir(!grand);
  vue.addEventListener("click", e => { if (loupe.hidden || grand) return; e.stopPropagation(); const r = vue.firstChild.getBoundingClientRect(); agrandir(true, (e.clientX - r.left) / r.width); }, true);
  const mesurer = () => {
    const [, , l, ht] = taille, place = fig.parentElement.clientWidth; if (!place) return;
    dispo = place; const large = cadre.clientWidth - 24, w = Math.round(l * Math.max(MIN, Math.min(MAX, (innerHeight * 0.6) / ht, large / l)));
    const serre = w > large * 1.03; loupe.hidden = !serre; loupe.textContent = grand ? "Voir en entier" : "Agrandir"; vue.classList.toggle("entier", serre && !grand); // à 3 % près, on réduit sans rien dire
    vue.firstChild.style.width = (!serre ? Math.min(w, large) : grand ? w : large + 12) + "px";
  };
  new ResizeObserver(() => { if (taille && fig.parentElement.clientWidth !== dispo) mesurer(); }).observe(fig.parentElement);

  const dessiner = () => {
    arret?.(); info.hidden = true; choisi = null;
    const id = pile[pile.length - 1], spec = schemas[id], num = {};
    Object.keys(etapes[id] || {}).forEach((k, i) => { num[k] = i + 1; });
    vue.innerHTML = render(spec, { interactive: true, suffix: "-" + ++serie, num });
    const svg = vue.firstChild, { N, box } = compile(spec);
    taille = box; vue.scrollLeft = 0;
    fil.innerHTML = mini && pile.length === 1 ? `<span class="parent">${richHtml(schemas[fig.dataset.parent].title.split(" : ")[0])}</span><i>›</i>` : "";
    pile.forEach((p, i) => {
      if (i) fil.append(h("i", "", "›"));
      if (i === pile.length - 1) fil.append(h("span", "", richHtml(schemas[p].title)));
      else { const b = btn("", richHtml(schemas[p].title)); b.onclick = () => remonter(i); fil.append(b); }
    });
    if (cap) cap.hidden = pile.length > 1; if (mini) mini.hidden = pile.length > 1;
    legende(spec); lister(spec, N, num); mesurer();
    svg.querySelectorAll(".n[role=button]").forEach(g => {
      const n = N[g.dataset.id];
      const agir = double => {
        arret?.();
        if (double && n.to && schemas[n.to]) return ouvrir(n.to, n.id);
        if (choisi === g) return fermer(true);
        choisi?.classList.remove("sel"); g.classList.add("sel"); choisi = g; montrer(n);
      };
      g.addEventListener("click", e => agir(!!e.target.closest(".plus") || (choisi === g && !!n.to)));
      g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); agir(choisi === g && !!n.to); } });
    });
  };

  // Lecture : les arêtes s'allument par profondeur, un jeton suit chaque flèche.
  lire.onclick = () => {
    if (arret) return arret();
    const svg = vue.firstChild, spec = schemas[pile[pile.length - 1]], { E, depth } = compile(spec);
    const max = Math.max(...E.map(e => depth[e.a])), noeud = id => svg.querySelector(`.n[data-id="${id}"]`);
    let vivant = true, tm;
    svg.classList.add("lecture"); lire.textContent = "Arrêter";
    const jetons = [];
    arret = () => { vivant = false; clearTimeout(tm); jetons.forEach(j => j.remove()); svg.classList.remove("lecture"); svg.querySelectorAll(".on").forEach(x => x.classList.remove("on")); lire.textContent = "Suivre le calcul"; arret = null; };
    Object.entries(depth).forEach(([id, d]) => { if (!d) noeud(id)?.classList.add("on"); });
    const pas = d => {
      if (!vivant) return;
      if (d > max) { svg.querySelectorAll(".e").forEach(x => x.classList.add("on")); tm = setTimeout(() => arret?.(), 1600); return; }
      const la = E.filter(e => depth[e.a] === d && !e.back);
      if (!la.length) return pas(d + 1);
      const dur = calme.matches ? 0 : 620, t0 = performance.now();
      const vols = la.map(e => {
        const g = svg.querySelector(`.e[data-i="${e.i}"]`); g.classList.add("on");
        const p = g.querySelector(".w"), L = p.getTotalLength();
        const c = document.createElementNS("http://www.w3.org/2000/svg", "circle"); c.setAttribute("class", "jeton"); c.setAttribute("r", 5.5);
        svg.append(c); jetons.push(c); return { p, L, c, e };
      });
      const avance = t => {
        if (!vivant) return;
        const k = dur ? Math.min(1, (t - t0) / dur) : 1, q = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
        for (const v of vols) { const pt = v.p.getPointAtLength(v.L * q); v.c.setAttribute("cx", pt.x); v.c.setAttribute("cy", pt.y); }
        if (k < 1) return requestAnimationFrame(avance);
        for (const v of vols) { v.c.remove(); if (depth[v.e.b] === d + 1) noeud(v.e.b)?.classList.add("on"); }
        tm = setTimeout(() => pas(d + 1), dur ? 90 : 500);
      };
      requestAnimationFrame(avance);
    };
    pas(0);
  };
  dessiner();
}

/** Où sommes-nous ? Le schéma parent en petit, le bloc ouvert en couleur pleine. */
function miniature(fig) {
  const parent = schemas[fig.dataset.parent], id = fig.dataset.noeud, n = compile(parent).N[id];
  if (!n) { console.error("bloc inconnu :", fig.dataset.parent, id); return null; }
  const m = h("div", "mini", render(parent, { focus: id, suffix: "-m" + ++serie }));
  m.style.setProperty("--z", `var(--${["data", "op", "loss"].includes(n.k) ? "soft" : n.k})`); m.querySelector("svg").setAttribute("aria-hidden", "true");
  return m;
}

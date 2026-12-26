-- Typographie française : jamais de ponctuation seule en début de ligne.
local fine, joint = "\u{00A0}", "\u{2060}"
local function colle(l)
  local r = pandoc.Inlines{}
  for i, x in ipairs(l) do
    local s, p = l[i + 1], r[#r]
    if x.t == "Space" or x.t == "SoftBreak" then
      -- espace avant : ; ? ! % », après «, et entre les milliers
      if (s and s.t == "Str" and s.text:match("^[:;%?!%%]") ) or (s and s.t == "Str" and s.text:sub(1, 2) == "»") or (p and p.t == "Str" and p.text:sub(-2) == "«")
        or (s and p and s.t == "Str" and p.t == "Str" and p.text:match("%d$") and s.text:match("^%d%d%d")) then r:insert(pandoc.Str(fine)) else r:insert(x) end
    elseif x.t == "Str" and p and p.t == "Math" and x.text:match("^[%.,;%)]") then r:insert(pandoc.Str(joint .. x.text))   -- une formule, puis sa ponctuation
    elseif x.t == "Math" and p and p.t == "Str" and p.text:match("%($") then r:insert(pandoc.Str(joint)); r:insert(x)
    else r:insert(x) end
  end
  return r
end
-- Les blocs du site.
--   ::: calcul                      une opération par ligne (terme, égalité, raison), formules en grand
--   ::: {.preuve titre="…" idee="…"} démonstration à ouvrir ; .ouverte l'ouvre au départ ; #ancre conservée
--   ::: {.aparte titre="…"}         complément à ouvrir
--   ::: retenir                     reçoit son titre « À retenir » s'il n'en a pas
local grand = { Math = function(m) if m.mathtype == "InlineMath" then m.text = "\\displaystyle " .. m.text; return m end end }
local brut = function(t) return pandoc.RawBlock("html", t) end
local function repli(d, classe, defaut)
  local id = d.identifier ~= "" and ' id="' .. d.identifier .. '"' or ""
  local t = pandoc.read(d.attributes.titre or defaut, "markdown").blocks[1]
  local e = d.attributes.idee and pandoc.read(d.attributes.idee, "markdown").blocks[1]   -- l'idée de la démonstration, visible même repliée
  local r = pandoc.Blocks{ brut('<details class="' .. classe .. '"' .. id .. (d.classes:includes("ouverte") and " open" or "") .. "><summary>"),
    pandoc.Plain(e and { pandoc.Span(t and t.content or {}), pandoc.Span(e.content, pandoc.Attr("", { "idee" })) } or { pandoc.Span(t and t.content or {}) }), brut('</summary><div class="corps">') }
  r:extend(d.content); r:insert(brut("</div></details>")); return r
end
local function bloc(d)
  if d.classes:includes("calcul") then
    return d:walk{ Table = function(t)
      for _, b in ipairs(t.bodies) do for _, r in ipairs(b.body) do for k = 1, 2 do r.cells[k].contents = r.cells[k].contents:walk(grand) end end end
      return t
    end }
  elseif d.classes:includes("definition") or d.classes:includes("proposition") or d.classes:includes("lemme") then
    for _, b in ipairs(d.content) do   -- « Proposition 2.4 (nom). » en tête de paragraphe : le titre de l'énoncé
      if b.t == "Para" and b.content[1] and b.content[1].t == "Strong" then b.content[1] = pandoc.Span(b.content[1], pandoc.Attr("", { "enonce" })) end
    end
    return d
  elseif d.classes:includes("preuve") then return repli(d, "preuve", "Démonstration")
  elseif d.classes:includes("aparte") then return repli(d, "aparte", "Complément")
  elseif d.classes:includes("retenir") and not (d.content[1] and d.content[1].t == "Header") then
    d.content:insert(1, pandoc.Header(2, "À retenir", pandoc.Attr("a-retenir"))); return d
  end
end

-- Un tableau : la largeur des colonnes vient de leur contenu, pas de la longueur des lignes dans le .qmd.
local function largeurs(t) for i, c in ipairs(t.colspecs) do t.colspecs[i] = { c[1] } end; return t end
-- « a \qquad b » en ligne à part : deux formules, qui partagent la ligne quand elles y tiennent et se suivent sinon (téléphone).
local function separer(m)
  if m.mathtype ~= "DisplayMath" or not m.text:find("\\qquad") or m.text:find("\\begin") or m.text:find("\\left%A") then return end
  local r, bout, prof, i = pandoc.Inlines{}, "", 0, 1
  while i <= #m.text do
    local c = m.text:sub(i, i)
    if prof == 0 and m.text:sub(i, i + 5) == "\\qquad" and not m.text:sub(i + 6, i + 6):match("%a") then r:insert(pandoc.Math("DisplayMath", bout)); bout = ""; i = i + 6
    else if c == "{" then prof = prof + 1 elseif c == "}" then prof = prof - 1 end; bout = bout .. c; i = i + 1 end
  end
  r:insert(pandoc.Math("DisplayMath", bout)); return r
end
-- Un texte suivi d'une formule en ligne à part, sans ligne vide entre les deux : deux paragraphes, chacun à sa largeur.
local function couper(p)
  local r, bout, genre = pandoc.Blocks{}, pandoc.Inlines{}, nil
  local vide = function(l) return not l:find_if(function(x) return x.t ~= "Space" and x.t ~= "SoftBreak" end) end
  for _, x in ipairs(p.content) do
    local g = (x.t == "Math" and x.mathtype == "DisplayMath") and "formule" or ((x.t == "Space" or x.t == "SoftBreak") and genre) or "texte"
    if genre and g ~= genre and not vide(bout) then r:insert(pandoc.Para(bout)); bout = pandoc.Inlines{} end
    genre = g; if #bout > 0 or (x.t ~= "Space" and x.t ~= "SoftBreak") then bout:insert(x) end
  end
  if not vide(bout) then r:insert(pandoc.Para(bout)) end
  if #r > 1 then return r end
end

-- Le plan du site (assets/js/plan.js) : en-tête, tête de page, repère latéral et bas de page sont écrits ici, dans le HTML.
local function plan()
  local f = assert(io.open((quarto.project.directory or ".") .. "/assets/js/plan.js", "r"), "plan.js introuvable")
  local P = {}
  for l in f:lines() do
    local id = l:match('^%s*{ id: "([%w%-]+)"')
    if id then
      local lit = function(k) local v = l:match("[ {]" .. k .. ': "([^"]*)"'); return v and v:gsub("'", "’") or nil end
      local e = { id = id, n = l:match(" n: (%d+)"), nom = lit("nom") }
      if lit("question") then e.court, e.question, e.t, e.idees = lit("court"), lit("question"), l:match(" t: (%d+)"), {}; table.insert(P, e)
      else e.phrase, e.etat = lit("phrase"), lit("etat"); table.insert(P[#P].idees, e) end
    end
  end
  for _, p in ipairs(P) do p.question = p.question:gsub("%-", "-" .. joint) end   -- « apprend-on » ne se coupe pas
  f:close(); assert(#P > 0, "plan.js : aucune page lue"); return P
end
-- Les modules de la première figure, annoncés dès l'en-tête : elle se dessine sans attendre. Le nom du fichier se lit dans figures/index.js.
local function precharges()
  local q = quarto.doc.input_file and io.open(quarto.doc.input_file, "r"); if not q then return end   -- les raccourcis ne sont pas encore développés ici : on lit la page elle-même
  local genre, nom = q:read("a"):match("{{<%s+([fsz]%a+)%s+([%w%-]+)"); q:close()
  local f = genre == "figure" and io.open((quarto.project.directory or ".") .. "/assets/js/figures/index.js", "r"); if not f then return end
  local js = f:read("a"); f:close(); local module = js:match('[{,%s]"?' .. nom:gsub("%-", "%%-") .. '"?:%s*"([%w%-]+)"')
  if not module then return end
  local L, vu = { "figures/index.js", "figures/graphe.js", "figures/monde.js", "figures/forward.js", "figures/" .. module .. ".js" }, {}
  local r = {}; for _, m in ipairs(L) do if not vu[m] then vu[m] = true; table.insert(r, m) end end; return r
end
local function page(doc)
  local M, P = doc.meta, plan()
  local ici = M.page and pandoc.utils.stringify(M.page) or ""
  local pages, k = {}, nil
  for i, p in ipairs(P) do pages[i] = { id = p.id, n = p.n, court = p.court, ici = p.id == ici }; if p.id == ici then k = i end end
  M.pages = pages
  if k then
    local p = P[k]
    M.question = M.question or p.question; M.niveau = M.t and pandoc.utils.stringify(M.t) or p.t
    M.niveauavant = P[k - 1] and P[k - 1].t or "1000"
    M.numero = p.n; M.court = p.court; M.idees = p.idees
    -- « Code » : le nom du fichier suffit, avec son dossier quand deux fichiers portent le même nom
    local noms, liste = {}, {}
    if M.repo then
      local R = pandoc.utils.type(M.repo) == "List" and M.repo or { M.repo }
      local s = pandoc.utils.stringify
      for _, r in ipairs(R) do local b = s(r):match("[^/]+$"); noms[b] = (noms[b] or 0) + 1 end
      for _, r in ipairs(R) do local c = s(r); local b = c:match("[^/]+$"); table.insert(liste, { chemin = c, nom = noms[b] > 1 and (c:match("[^/]+/[^/]+$") or b) or b }) end
      M.fichiers = liste
    end
    if P[k - 1] then M.avant = { id = P[k - 1].id, n = P[k - 1].n, question = P[k - 1].question } end
    if P[k + 1] then M.apres = { id = P[k + 1].id, n = P[k + 1].n, question = P[k + 1].question } end
  end
  -- numéro devant chaque idée, et repère latéral (h2, h3)
  local rep = {}
  local function lien(h, n)
    local c = pandoc.Inlines{}; if n then c:insert(pandoc.Span(n, pandoc.Attr("", { "num" }))) end
    c:insert(pandoc.Span(h.content:clone())); return pandoc.Plain{ pandoc.Link(c, "#" .. h.identifier) }
  end
  doc.blocks = doc.blocks:walk{ Header = function(h)
    local n = h.attributes.n
    if h.level == 2 then table.insert(rep, { lien(h, n), {} })
    elseif h.level == 3 and #rep > 0 then table.insert(rep[#rep][2], { lien(h) }) end
    if h.level == 2 and n then h.content:insert(1, pandoc.Span(n, pandoc.Attr("", { "num" }))); h.content:insert(2, pandoc.Space()); return h end
  end }
  -- sous le titre d'une idée : sa phrase, la même que sur la carte
  if k then
    local T = {}; for _, i in ipairs(P[k].idees) do T[i.id] = i end
    local B = pandoc.Blocks{}
    for _, b in ipairs(doc.blocks) do
      B:insert(b); local i = b.t == "Header" and b.level == 2 and T[b.identifier]
      if i then B:insert(pandoc.RawBlock("html", '<div class="sous-titre seul"><p class="phrase">' .. i.phrase .. '</p></div>')) end
    end
    doc.blocks = B
  end
  local L = {}
  for _, r in ipairs(rep) do local b = pandoc.Blocks{ r[1] }; if #r[2] > 0 then b:insert(pandoc.BulletList(r[2])) end; table.insert(L, b) end
  if #L > 0 and k then M.repere = pandoc.MetaBlocks{ pandoc.BulletList(L) } end
  M.precharges = k and precharges() or nil
  doc.meta = M; return doc
end
return { { Div = bloc }, { Table = largeurs }, { Math = separer }, { Para = couper }, { Inlines = colle }, { Pandoc = page } }

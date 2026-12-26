-- Raccourcis Quarto du site.
--   {{< schema unet "Légende" >}}          schéma-bloc interactif (assets/js/schemas)
--   {{< zoom unet:mid "Légende" >}}        le bloc « mid » du schéma unet, ouvert et situé dans son parent
--   {{< figure forward "Légende" >}}       figure interactive (assets/js/figures)
--   {{< code ddpm/u_net.py 42-47 >}}       extrait du dépôt, lignes exactes, lien GitHub
--   {{< image nom.png "Légende" "alt" >}}  image de assets/img
local base = "_code/diffusion_models/"
local s = pandoc.utils.stringify
local function esc(t) return (t:gsub("&", "&amp;"):gsub("<", "&lt;"):gsub(">", "&gt;"):gsub('"', "&quot;")) end

local function legende(t)
  if not t or t == "" then return {} end
  t = t:gsub(" ([:;%?!%%])", "\u{00A0}%1"):gsub(" »", "\u{00A0}»"):gsub("« ", "«\u{00A0}"):gsub("(%d) (%d%d%d)", "%1\u{00A0}%2"):gsub("(%d) (%d%d%d)", "%1\u{00A0}%2")   -- comme typo.lua, qui ne voit pas les légendes
  if not t:find("%$") then t = t:gsub("(%S) = (%S)", "%1\u{00A0}=\u{00A0}%2") end   -- « w = 4 » d'un seul tenant
  return pandoc.read(t, "markdown").blocks
end
local function figure(open, cap)
  local b = { pandoc.RawBlock("html", open) }
  if cap and cap ~= "" then
    table.insert(b, pandoc.RawBlock("html", "<figcaption>"))
    for _, x in ipairs(legende(cap)) do table.insert(b, x) end
    table.insert(b, pandoc.RawBlock("html", "</figcaption>"))
  end
  table.insert(b, pandoc.RawBlock("html", "</figure>"))
  return b
end

local function lire(chemin)
  local racine = quarto.project.directory or "."
  local f = assert(io.open(racine .. "/" .. base .. chemin, "r"), "fichier introuvable : " .. chemin)
  local L = {}
  for l in f:lines() do table.insert(L, (l:gsub("\r$", ""))) end
  f:close()
  return L
end

return {
  ["schema"] = function(a)
    return figure('<figure class="schema wide" data-schema="' .. s(a[1]) .. '"><div class="cadre"></div>', a[2] and s(a[2]))
  end,
  ["zoom"] = function(a)
    local parent, noeud, enfant = s(a[1]):match("^([%w%-]+):([%w%-_]+)>([%w%-]+)$")
    assert(parent, "zoom attend parent:bloc>schéma, reçu " .. s(a[1]))
    return figure('<figure class="schema zoom wide" data-schema="' .. enfant .. '" data-parent="' .. parent .. '" data-noeud="' .. noeud .. '"><div class="cadre"></div>', a[2] and s(a[2]))
  end,
  ["figure"] = function(a)
    return figure('<figure class="fig wide" data-fig="' .. s(a[1]) .. '"><div class="cadre"></div>', a[2] and s(a[2]))
  end,
  ["image"] = function(a, _, meta)
    local r = meta.racine and s(meta.racine) or ""
    return figure('<figure class="img wide"><img loading="lazy" src="' .. r .. "assets/img/" .. s(a[1]) .. '" alt="' .. esc(a[3] and s(a[3]) or "") .. '">', a[2] and s(a[2]))
  end,
  ["code"] = function(a, _, meta)
    local chemin, plage = s(a[1]), s(a[2])
    local d, f = plage:match("^(%d+)%-(%d+)$")
    if not d then d = plage; f = plage end
    d, f = tonumber(d), tonumber(f)
    local L, out, marge = lire(chemin), {}, 1000
    assert(f <= #L, chemin .. " n'a que " .. #L .. " lignes")
    for i = d, f do if L[i]:match("%S") then marge = math.min(marge, #L[i]:match("^%s*")) end end
    for i = d, f do table.insert(out, L[i]:sub(marge + 1)) end
    local lang = chemin:match("%.ya?ml$") and "yaml" or "python"
    local url = s(meta["depot-ref"]) .. chemin .. "#L" .. d .. "-L" .. f
    -- Écrit en HTML ici : Quarto retire les blocs de code renvoyés par un raccourci.
    local bloc = pandoc.write(pandoc.Pandoc({ pandoc.CodeBlock(table.concat(out, "\n"), pandoc.Attr("", { lang })) }), "html")
    bloc = bloc:gsub(' id="cb[%d%-]+"', ""):gsub('<a href="#cb[%d%-]+"[^>]*></a>', "")   -- chaque extrait repart de cb1 : identifiants en double
    return {
      pandoc.RawBlock("html", '<div class="extrait"><a class="source" href="' .. url .. '"><code>' .. chemin .. "</code> <span>lignes " .. d .. " à " .. f .. "</span></a>" .. bloc .. "</div>"),
    }
  end,
}

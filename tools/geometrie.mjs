// Contrôle de mise en page : chevauchements et débordements, sans navigateur.  node tools/geometrie.mjs
import { schemas } from "../assets/js/schemas/index.js";
import { compile, render } from "../assets/js/blocs.js";
let ko = 0;
for (const s of Object.values(schemas)) {
  render(s, {}); const { N, E, box } = compile(s), L = Object.values(N), dit = t => { ko++; console.log(s.id.padEnd(16), t); };
  if (s.brut) continue; // barres collées exprès
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 3 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + 3) dit(`${a.id} touche ${b.id}`); }
  for (const e of E) for (let i = 1; i < e.pts.length; i++) { const [p, q] = [e.pts[i - 1], e.pts[i]]; for (const n of L) { if (n.id === e.a || n.id === e.b || n.ghost) continue; const x0 = Math.min(p[0], q[0]), x1 = Math.max(p[0], q[0]), y0 = Math.min(p[1], q[1]), y1 = Math.max(p[1], q[1]); if (x1 > n.x - n.w / 2 + 2 && x0 < n.x + n.w / 2 - 2 && y1 > n.y - n.h / 2 + 2 && y0 < n.y + n.h / 2 - 2) dit(`flèche ${e.a}>${e.b} traverse ${n.id}`); } }
  console.log(s.id.padEnd(16), `${s.w}×${s.h} → ${Math.round(box[2])}×${Math.round(box[3])}`);
}
console.log(ko, "défauts");

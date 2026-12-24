/* ---------- v.0570 (GM: "all the objects on the floor have no collision and probably should but maybe tables chairs etc you can stand on to get height advantages") ----------
   In the game (🎮, state.game) props are really there. At the table they stay as they were (half cover only) until the GM says otherwise: saved boards were built around walking through them.
   • Solid props block their squares for everybody, crawlers and Mobs: pillars, shelves, machines, stacks, chests, open coffins… Anything not listed below is solid.
   • Low ones (PROP_STAND) can be climbed: +5 ft to get up, nothing to get down. Attacking from one at somebody who isn't up on something is attacking from high ground: Advantage (Core p. 79),
     the same as higher terrain. Nothing else changes up there: distance and sight as on the floor.
   propMap() is square → 'x' (solid) or how high its top is drawn (in squares, measured from the 3D models). findPath (0620) asks it, so moves, the move area and the Mob AI all agree. */
const PROP_STAND = { Table: 0.43, Desk: 0.42, 'Long Table': 0.44, 'Banquet Table': 0.44, Chair: 0.3, Stool: 0.3, Crate: 0.6, 'Wooden Crate': 0.6, 'Iron-bound Crate': 0.6, Barrel: 0.72, Keg: 0.46, 'Wooden Coffin': 0.31, 'Stone Sarcophagus': 0.45, 'Great Sarcophagus': 0.7 };
const PROP_FREE = new Set(['Pipes', 'Phosphorescent Stone', 'Burning Torch', 'Potion of Clarity']); // against the wall or too small to matter
let propMemo = { src: null, sig: 0, map: null }, propsOff = false;
function propMap() {
  if (!state.game || propsOff) return null; const L = state.objects || []; let h = L.length;
  for (const o of L) h = (h * 31 + num(o.x) * 97 + num(o.y) * 13 + num(o.turn) + (o.hidden ? 7 : 0) + String(o.name).length) | 0;
  if (propMemo.src === L && propMemo.sig === h) return propMemo.map; const map = new Map();
  for (const o of L) if (o && objSolid(o) && !PROP_FREE.has(o.name)) for (const c of objCells(o)) { const k = CK(...c); if (map.get(k) !== 'x') map.set(k, PROP_STAND[o.name] || 'x'); }
  propMemo = { src: L, sig: h, map }; return map;
}
function propUnder(t) { const M = t && propMap(); if (!M) return 0; const h = M.get(CK(Math.round(num(t.x)), Math.round(num(t.y)))); return num(t.size, 1) <= 1 && h > 0 ? h : 0; } // what a one-square token is standing on: how high, or 0
envMods = (orig => function (c, b) {
  const r = orig.apply(this, arguments); if (!c || !b || !propUnder(c) || propUnder(b) || elevOf(c) < elevOf(b) || r.notes.some(n => /^high ground/.test(n))) return r;
  const o = state.objects.find(q => objSolid(q) && objCells(q).some(([x, y]) => x === Math.round(c.x) && y === Math.round(c.y))); r.modes.push('adv'); r.notes.push(`high ground (on the ${o ? o.name.toLowerCase() : 'furniture'})`); return r;
})(envMods);

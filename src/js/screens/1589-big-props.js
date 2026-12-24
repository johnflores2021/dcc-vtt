/* ---------- v.0543 (GM: "i think we need props that are bigger than 1 5ft square") ----------
   Props that cover several squares, all from art the GM already made: Long Table (2x1), Banquet Table (3x1), Long Bookshelf (2x1),
   Great Sarcophagus (1x2), Great Pillar and Great Column (2x2, up to the top of the walls), Big Crate and Vat (2x2). Half cover from every square they
   cover, like the small ones. Too big to drag against a door (not barricade material). The footprint itself (objDims, objCells) is in 0320; the rooms
   that use them are in 1587. A new big prop is a template with fw / fh plus a model here. */
[['Long Table', '🍽️', 2, 1, 'Seats four to six.'], ['Banquet Table', '🍽️', 3, 1, 'Seats six to eight.'], ['Long Bookshelf', '📚', 2, 1, 'Stands with its back to a wall: ⟳ Turn it to face the right way.'], ['Great Sarcophagus', '⚰️', 1, 2, 'Somebody important.'],
  ['Great Pillar', '🏛️', 2, 2, 'Holds up the ceiling.'], ['Great Column', '🏛️', 2, 2, 'Holds up the ceiling.'], ['Big Crate', '📦', 2, 2, 'Ten feet on a side.'], ['Vat', '🛢️', 2, 2, 'A barrel the size of a small room.']]
  .forEach(([name, icon, fw, fh, notes]) => { OBJECT_TEMPLATES.push({ name, icon, color: '#a16207', light: 0, cat: 'Cover', fw, fh, notes: `Covers ${fw} by ${fh} squares. Half cover. ${notes}` }); V25_PROPS.push(name); });
function v25BigTable(len, wide, a, b) { // boards on trestles; a, b: the looks of its two halves (cropped to fit, never stretched)
  const key = `table${len}|${a}|${b}`, K = V25.furn; if (K[key]) return K[key]; const k = v25Kit(V25_FURN_BOX), edge = ['beam', 0.02, 0.1, 0.98, 0.9], post = ['beam', 0.05, 0.1, 0.55, 0.9, true], w = (len - 0.1) / 2, cut = len > 2 ? [0, 0.07, 1, 0.93] : [0.115, 0, 0.885, 1];
  for (const i of [0, 1]) { const [u0, v0, u1, v1] = cut; k.box((i - 0.5) * w, 0.41, 0, w, 0.06, wide, edge, edge, i && a === b ? [v25TopPic(b), u1, v1, u0, v0] : [v25TopPic(i ? b : a), u0, v0, u1, v1]); } // the same look twice: the far half is turned round
  const n = len > 2 ? 3 : 2, end = (len - 0.1) / 2 - 0.22; for (let i = 0; i < n; i++) { const x = -end + i * 2 * end / (n - 1); for (const j of [-1, 1]) k.box(x, 0.19, j * (wide / 2 - 0.13), 0.08, 0.38, 0.08, post, post, edge); k.box(x, 0.35, 0, 0.09, 0.07, wide - 0.1, edge, edge, edge); k.box(x, 0.04, 0, 0.1, 0.06, wide - 0.06, edge, edge, edge); }
  k.box(0, 0.16, 0, end * 2, 0.07, 0.05, edge, edge, edge); return (K[key] = k.geo());
}
function v25BigShelf(a, b) { // a, b: the looks of its two halves
  const K = V25.furn, key = `longshelf|${a}|${b}`; if (K[key]) return K[key]; const k = v25Kit(V25_FURN_BOX), edge = ['beam', 0.02, 0.1, 0.98, 0.9], top = ['shelfSide', 0.05, 0.22, 0.95, 0.78, true];
  for (const i of [-1, 1]) k.box(i * 0.465, 0.6, 0, 0.93, 1.2, 0.3, i < 0 ? [v25ShelfPic(a)] : a === b ? [v25ShelfPic(b), 1, 0, 0, 1] : [v25ShelfPic(b)], ['shelfSide'], top, 0, ['shelfSide', 0.05, 0.02, 0.95, 0.98]);
  k.box(0, 1.215, 0.005, 1.92, 0.045, 0.34, edge, edge, top); return (K[key] = k.geo());
}
v25PropModel = (orig => function (name, o) {
  const T = V25.T, g = new T.Group(), scaled = (m, x, y, z) => { m.scale.set(x, y, z); g.add(m); return g; };
  if (/^(Long|Banquet) Table$|^Long Bookshelf$/.test(name)) { const mat = orig('Table').children[0].material, m = new T.Mesh(name === 'Long Bookshelf' ? v25BigShelf(o ? propLook(o) : '', o ? propLook(o, 1) : '') : v25BigTable(name === 'Long Table' ? 2 : 3, 0.74, o ? propLook(o) : '', o ? propLook(o, 1) : ''), mat); m.castShadow = m.receiveShadow = true; g.add(m); return g; }
  if (name === 'Great Sarcophagus') return scaled(v25CoffinModel('Stone Sarcophagus'), 1.8, 1.55, 1.85);
  if (name === 'Big Crate') return scaled(orig('Wooden Crate'), 2.95, 2.0, 2.95);
  if (name === 'Vat') return scaled(orig('Barrel'), 3.2, 1.75, 3.2);
  if (name !== 'Great Pillar' && name !== 'Great Column') return orig.apply(this, arguments);
  const H = V25_H - 0.06, small = orig(name === 'Great Pillar' ? 'Stone Pillar' : 'Round Column'), ms = []; small.traverse(o => { if (o.isMesh) ms.push(o); });
  const add = (geo, mat, y) => { const m = new T.Mesh(geo, mat); m.position.y = y; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  if (name === 'Great Pillar') { const [side, , cap] = ms[0].material, G = new T.BoxGeometry(0.84, H, 0.84); for (const i of [-1, 1]) for (const j of [-1, 1]) { const m = add(G, side, H / 2); m.position.x = i * 0.42; m.position.z = j * 0.42; } add(new T.BoxGeometry(1.86, 0.1, 1.86), [side, side, cap, cap, side, side], H); } // the brickwork twice across, so bricks keep their size
  else { const side = ms[0].material, cap = ms[1].material; for (const a of [0, Math.PI]) add(new T.CylinderGeometry(0.84, 0.88, H, 24, 1, true, a, Math.PI), side, H / 2); const c = add(new T.CircleGeometry(0.85, 40), cap, H + 0.002); c.rotation.x = -Math.PI / 2; }
  return g;
})(v25PropModel);

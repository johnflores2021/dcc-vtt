/* ---------- v.0540 (GM request + GM art: "lets work on some more props") ----------
   Table, Desk, Chair, Stool, Bookshelf and Cabinet in 3D: the furniture crawlers can already push against a door (1447), flat icons
   until now. Built from boards that wear the GM's eight pictures, all in one texture (tools/cut_furniture3d.py), so each piece is
   one draw call. The old "Crate" borrows the Wooden Crate's model; its Barrel already had one.
   Placing (look only, the object stays on its square): a Bookshelf, Cabinet or Desk beside a wall stands with its back flat
   against it; a Chair next to a Table or Desk faces it and is pulled up to it. Otherwise turned by the object's own id. */
const V25_FURN_BOX = { shelf: [8, 8, 325, 640], shelfSide: [349, 8, 143, 640], cab: [508, 8, 336, 640], cabSide: [860, 8, 156, 640], table: [8, 664, 600, 360], stool: [624, 664, 360, 360], back: [8, 1040, 336, 336], beam: [360, 1040, 656, 88], shelf_alchemy: [8, 1400, 325, 640], shelf_scrolls: [349, 1400, 325, 640], shelf_necro: [690, 1400, 325, 640], shelf_pantry: [1031, 1400, 325, 640], shelf_ruined: [1372, 1400, 325, 640], shelf_scholar: [1713, 1400, 325, 640], table_feast: [1032, 8, 500, 305], table_map: [1540, 8, 500, 305], table_alchemy: [1032, 329, 500, 305], table_butcher: [1540, 329, 500, 305], table_cards: [1032, 650, 500, 305], table_ruined: [1540, 650, 500, 305], W: 2048, H: 2048 }; // same as BOX in the cutter
const V25_FURN = ['Table', 'Desk', 'Chair', 'Stool', 'Bookshelf', 'Cabinet']; V25_PROPS.push(...V25_FURN, 'Crate');
const V25_FURN_DEEP = { Bookshelf: 0.3, Cabinet: 0.36, Desk: 0.44 }; // how deep the ones that stand against a wall are
/* A small kit for building props out of boards that wear pieces of one texture (v.0542: shared with the traps). B = each piece's
   place in the texture, plus its size as W and H. put: one flat face; box: a board; geo: everything so far as one shape. */
function v25Kit(B) {
  const T = V25.T, P = [], N = [], U = [], V = (...a) => new T.Vector3(...a);
  // a face: middle, size, which way it looks; f = [picture, u0, v0, u1, v1, quarter-turned?]
  const put = (M, pts, n, f) => { const [k, u0 = 0, v0 = 0, u1 = 1, v1 = 1, turn] = f, [x, y, w, h] = B[k], q = n.clone().transformDirection(M);
    for (const i of [0, 1, 2, 0, 2, 3]) { const p = pts[i].clone().applyMatrix4(M); let [a, b] = [[0, 1], [1, 1], [1, 0], [0, 0]][i]; if (turn) [a, b] = [b, 1 - a]; P.push(p.x, p.y, p.z); N.push(q.x, q.y, q.z); U.push((x + (u0 + (u1 - u0) * a) * w) / B.W, 1 - (y + (v0 + (v1 - v0) * b) * h) / B.H); } };
  // a board: middle, size, pictures for front/back, left/right, top/bottom; tilt turns it about its middle (x axis)
  const box = (cx, cy, cz, w, h, d, fb, lr, tb, tilt = 0, back) => { const M = new T.Matrix4().makeTranslation(cx, cy, cz).multiply(new T.Matrix4().makeRotationX(tilt)), a = w / 2, b = h / 2, c = d / 2;
    put(M, [V(-a, -b, c), V(a, -b, c), V(a, b, c), V(-a, b, c)], V(0, 0, 1), fb); put(M, [V(a, -b, -c), V(-a, -b, -c), V(-a, b, -c), V(a, b, -c)], V(0, 0, -1), back || fb);
    put(M, [V(a, -b, c), V(a, -b, -c), V(a, b, -c), V(a, b, c)], V(1, 0, 0), lr); put(M, [V(-a, -b, -c), V(-a, -b, c), V(-a, b, c), V(-a, b, -c)], V(-1, 0, 0), lr);
    put(M, [V(-a, b, c), V(a, b, c), V(a, b, -c), V(-a, b, -c)], V(0, 1, 0), tb); put(M, [V(-a, -b, -c), V(a, -b, -c), V(a, -b, c), V(-a, -b, c)], V(0, -1, 0), tb); };
  const tri = (pts, n, f) => { const [k, u0 = 0, v0 = 0, u1 = 1, v1 = 1] = f, [x, y, w, h] = B[k]; pts.forEach((p, i) => { const [a, b] = [[0.5, 0], [0, 1], [1, 1]][i]; P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); U.push((x + (u0 + (u1 - u0) * a) * w) / B.W, 1 - (y + (v0 + (v1 - v0) * b) * h) / B.H); }); };
  const geo = () => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.userData.shared = true; return g; };
  return { P, N, U, V, put, tri, box, geo };
}
/* ---------- v.0544 (GM request + GM art: "new variations for like book shelves and table tops") ----------
   Looks: the same piece of furniture with another picture on it. A prop's `look` (and `look2` for a long one's other half) says which; one without
   falls back to a pick from its id, so shelves on older boards vary too. The room layouts (1587) choose fitting ones; 🎨 Look in
   the prop's panel steps through them. A new look is one more entry here plus its picture in the texture. */
const PROP_LOOKS = { shelf: [['', 'Old books'], ['alchemy', 'Alchemist'], ['scrolls', 'Maps and scrolls'], ['necro', 'Necromancer'], ['pantry', 'Pantry'], ['ruined', 'Ransacked'], ['scholar', 'Scholar']],
  table: [['', 'Bare'], ['feast', 'Feast'], ['map', 'Map and coins'], ['alchemy', 'Alchemist'], ['butcher', 'Butcher'], ['cards', 'Card game'], ['ruined', 'Ruined']] };
const propLookKind = o => /Bookshelf$/.test(o.name) ? 'shelf' : /Table$|^Desk$/.test(o.name) ? 'table' : null;
function propLook(o, second) { const L = PROP_LOOKS[propLookKind(o)]; if (!L) return ''; const v = second ? o.look2 : o.look; if (v != null && L.some(l => l[0] === v)) return v; let h = second ? 7 : 0; for (const ch of String(o.id || '')) h = (h * 33 + ch.charCodeAt(0)) >>> 0; return L[(h >>> 3) % L.length][0]; }
function propLookNext(o) { // 🎨 the next look; a long one's other half moves on each time the first has been through them all
  const L = PROP_LOOKS[propLookKind(o)].map(l => l[0]), a = propLook(o), b = propLook(o, 1), i = (L.indexOf(a) + 1) % L.length; o.look = L[i]; if (num(o.fw) > 1) o.look2 = i ? b : L[(L.indexOf(b) + 1) % L.length];
}
const v25ShelfPic = look => look ? 'shelf_' + look : 'shelf', v25TopPic = look => look ? 'table_' + look : 'table';
function v25FurnGeo(name, look) {
  const T = V25.T, B = V25_FURN_BOX, { P, N, U, V, put, box, geo } = v25Kit(B), Z = V(0, 0, 1);
  const edge = ['beam', 0.02, 0.1, 0.98, 0.9], post = ['beam', 0.05, 0.1, 0.55, 0.9, true], legs = (w, d, h, t) => { for (const i of [-1, 1]) for (const j of [-1, 1]) box(i * (w / 2 - t), h / 2, j * (d / 2 - t), t, h, t, post, post, edge); };
  if (name === 'Table') { box(0, 0.4, 0, 0.92, 0.05, 0.56, edge, edge, [v25TopPic(look)]); legs(0.86, 0.5, 0.376, 0.065); for (const j of [-1, 1]) box(0, 0.335, j * 0.185, 0.72, 0.07, 0.03, edge, edge, edge); for (const i of [-1, 1]) box(i * 0.365, 0.12, 0, 0.035, 0.05, 0.37, edge, edge, edge); }
  else if (name === 'Desk') { box(0, 0.4, 0, 0.84, 0.045, 0.44, edge, edge, [v25TopPic(look), 0, 0.05, 1, 0.95]); const s = ['cabSide', 0.06, 0.08, 0.94, 0.5], d = 0.38; for (const i of [-1, 1]) box(i * 0.37, 0.19, 0, 0.05, 0.38, d, post, s, edge);
    box(0, 0.24, -0.17, 0.7, 0.27, 0.03, ['back', 0.13, 0.14, 0.87, 0.86], post, edge); box(0.23, 0.22, 0.01, 0.23, 0.31, 0.33, ['cab', 0.08, 0.06, 0.5, 0.47], s, edge); box(-0.13, 0.335, 0.02, 0.45, 0.075, 0.32, edge, edge, edge); }
  else if (name === 'Chair') { box(0, 0.245, 0.02, 0.36, 0.04, 0.36, edge, edge, ['back', 0.13, 0.14, 0.87, 0.86]); legs(0.34, 0.34, 0.23, 0.045); box(0, 0.43, -0.165, 0.36, 0.37, 0.04, ['back'], post, edge, -0.1); }
  else if (name === 'Bookshelf') { box(0, 0.6, 0, 0.72, 1.2, 0.3, [v25ShelfPic(look)], ['shelfSide'], ['shelfSide', 0.05, 0.2, 0.95, 0.8, true], 0, ['shelfSide', 0.05, 0.02, 0.95, 0.98]); box(0, 1.21, 0.005, 0.76, 0.035, 0.34, edge, edge, ['shelfSide', 0.05, 0.22, 0.95, 0.78, true]); }
  else if (name === 'Cabinet') { box(0, 0.56, 0, 0.7, 1.12, 0.34, ['cab', 0, 0.035, 1, 1], ['cabSide', 0, 0.04, 1, 1], ['cabSide', 0.05, 0.2, 0.95, 0.8, true], 0, ['cabSide', 0.05, 0.06, 0.95, 0.98]); box(0, 1.14, 0.005, 0.76, 0.05, 0.39, ['cab', 0, 0, 1, 0.034], edge, ['cabSide', 0.05, 0.22, 0.95, 0.78, true]); }
  else { // Stool: a round seat on three splayed legs
    const R = 0.19, y = 0.3, n = 24, M = new T.Matrix4(), [x, z, w, h] = B.stool, uv = (a, r) => [(x + (0.5 + Math.cos(a) * r) * w) / B.W, 1 - (z + (0.5 + Math.sin(a) * r) * h) / B.H];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2; for (const [t, r] of [[0, 0], [b, 1], [a, 1]]) { P.push(Math.cos(t) * R * r, y, Math.sin(t) * R * r); N.push(0, 1, 0); U.push(...uv(t, r * 0.485)); }
      put(M, [V(Math.cos(b) * R, y - 0.045, Math.sin(b) * R), V(Math.cos(a) * R, y - 0.045, Math.sin(a) * R), V(Math.cos(a) * R, y, Math.sin(a) * R), V(Math.cos(b) * R, y, Math.sin(b) * R)], V(Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2)), ['beam', i / n * 0.9 + 0.04, 0.12, (i + 1) / n * 0.9 + 0.04, 0.88]); }
    for (let i = 0; i < 3; i++) { const M2 = new T.Matrix4().makeRotationY(i * Math.PI * 2 / 3).multiply(new T.Matrix4().makeTranslation(0, 0.13, 0.125)).multiply(new T.Matrix4().makeRotationX(-0.2)), t = 0.024, h2 = 0.135;
      for (let q = 0; q < 4; q++) put(M2.clone().multiply(new T.Matrix4().makeRotationY(q * Math.PI / 2)), [V(-t, -h2, t), V(t, -h2, t), V(t, h2, t), V(-t, h2, t)], Z, post); } }
  return geo();
}
v25PropModel = (orig => function (name, o) { // Crate borrows the crate; furniture shares one shape per kind and one material
  if (name === 'Crate') return orig('Wooden Crate'); if (!V25_FURN.includes(name)) return orig.apply(this, arguments);
  const T = V25.T, K = V25.furn || (V25.furn = {}), url = 'assets/tiles/stone/furniture3d.webp', mat = K.mat || (K.mat = v25Bump(url, null, 0.7)(v25Vis(new T.MeshStandardMaterial({ map: v25Tex(url), color: new T.Color().setScalar(1.75), roughness: 0.9, metalness: 0.05 }))));
  const look = o ? propLook(o) : '', key = name + (look && '|' + look), m = new T.Mesh(K[key] || (K[key] = v25FurnGeo(name, look)), mat), g = new T.Group(); m.castShadow = m.receiveShadow = true; g.add(m); return g;
})(v25PropModel);
const V25_BACKED = { 'Long Bookshelf': 0.32 }; // v.0547: props that stand with their back to the wall behind them, and how deep they are (their `turn` says which wall; a one-square one nobody turned finds it)
function v25FurnPlace(o, list) { // how it stands: { turn, dx, dz }, or null for the usual quarter turn from its id
  const D = [[0, -1], [1, 0], [0, 1], [-1, 0]], x = num(o.x), y = num(o.y);
  if (o.turn != null && o.placed === 'turn') return null; // v.0543: the GM turned it by hand
  if (V25_BACKED[o.name]) { const W = sightWalls(), near = o.turn == null && num(o.fw, 1) === 1 ? D.findIndex(([i, j]) => !clearSight(x + 0.5, y + 0.5, x + 0.5 + i, y + 0.5 + j, W)) : -1, t = near >= 0 ? (4 - near) % 4 : objTurnOf(o), [i, j] = D[(4 - t) % 4], k = 0.48 - V25_BACKED[o.name] / 2; return { turn: t * Math.PI / 2, dx: i * k, dz: j * k }; }
  if (V25_FURN_DEEP[o.name]) { const W = sightWalls(), s = D.find(([i, j]) => !clearSight(x + 0.5, y + 0.5, x + 0.5 + i, y + 0.5 + j, W)); if (!s) return null; const k = 0.48 - V25_FURN_DEEP[o.name] / 2; return { turn: Math.atan2(-s[0], -s[1]), dx: s[0] * k, dz: s[1] * k }; }
  if (o.name === 'Chair') { const s = D.find(([i, j]) => list.some(q => /Table$|^Desk$/.test(q.name) && objCells(q).some(c => c[0] === x + i && c[1] === y + j))); return s ? { turn: Math.atan2(s[0], s[1]), dx: s[0] * 0.2, dz: s[1] * 0.2 } : null; }
  if (o.name === 'Table') { const s = D.find(([i, j]) => list.some(q => q.name === 'Chair' && num(q.x) === x + i && num(q.y) === y + j)); return s ? { turn: s[0] ? Math.PI / 2 : 0, dx: 0, dz: 0 } : null; } // long side to its chair
  return null;
}

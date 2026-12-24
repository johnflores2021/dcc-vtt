/* ---------- v.0545 (GM: "can you add a prop that is stacks of crates using existing assets") ----------
   Crate Stack (one square, two or three high), Crate Pile (2x1) and Crate Heap (2x2), built from the GM's wooden and iron-bound
   crate pictures. Four arrangements of each, picked from the prop's id, every crate a little askew. However many crates, a stack
   is three meshes at most (one per picture), so it stays cheap on the laptop. Half cover like the other crates. Rooms: 1587. */
[['Crate Stack', 1, 1, 'Two or three crates high.'], ['Crate Pile', 2, 1, 'Crates piled side by side.'], ['Crate Heap', 2, 2, 'A whole shipment of crates.']]
  .forEach(([name, fw, fh, notes]) => { OBJECT_TEMPLATES.push({ name, icon: '📦', color: '#a16207', light: 0, cat: 'Cover', fw, fh, notes: `${fw > 1 ? `Covers ${fw} by ${fh} squares. ` : ''}Half cover. ${notes}` }); V25_PROPS.push(name); });
const V25_STACK_KINDS = 4, v25StackOf = o => { let h = 5; for (const ch of String(o && o.id || '')) h = (h * 33 + ch.charCodeAt(0)) >>> 0; return (h >>> 4) % V25_STACK_KINDS; };
function v25StackCrates(name, v) { // [x, height it stands at, z, size, turned by, iron-bound?], lowest first
  const R = genRng(`stack|${name}|${v}`), out = [], put = (x, y, z, s, sway = 0.14) => { out.push([x, y, z, s, (R() - 0.5) * 2 * sway, R() < 0.3]); return y + s; }, near = d => (R() - 0.5) * d;
  if (name === 'Crate Stack') { const a = put(near(0.04), 0, near(0.04), 0.62), b = put(near(0.1), a, near(0.1), v % 2 ? 0.5 : 0.56, 0.45); if (v > 1) put(near(0.12), b, near(0.12), 0.26, 0.7); }
  else if (name === 'Crate Pile') { const a = put(-0.47, 0, near(0.08), 0.74, 0.07), b = put(0.45, 0, near(0.08), v % 2 ? 0.6 : 0.74, 0.1);
    if (v % 2) { put(-0.45 + near(0.08), a, near(0.08), 0.54, 0.35); if (v > 1) put(0.45, b, near(0.1), 0.32, 0.6); } else put(v ? -0.3 : 0.06, Math.min(a, b), near(0.06), v ? 0.5 : 0.56, 0.25); }
  else { const S = 0.74, gone = v === 3 ? 3 : -1; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([i, j], n) => put(i * 0.46, 0, j * 0.46, n === gone ? 0.48 : S, n === gone ? 0.5 : 0.05)); // three or four at the bottom
    const top = [[-0.44, -0.44], [0.42, -0.42], [-0.42, 0.42]].slice(0, 1 + v % 3); top.forEach(([x, z]) => put(x + near(0.08), S, z + near(0.08), 0.54, 0.3)); if (top.length < 3) put(-0.4 + near(0.1), S, 0.45, 0.34, 0.6); }
  return out;
}
v25PropModel = (orig => function (name, o) {
  if (!/^Crate (Stack|Pile|Heap)$/.test(name)) return orig.apply(this, arguments);
  const T = V25.T, S = V25.stacks || (V25.stacks = {}), key = name + v25StackOf(o);
  if (!S.mats) { const wood = [], iron = []; orig('Wooden Crate').traverse(m => { if (m.isMesh) wood.push(m); }); orig('Iron-bound Crate').traverse(m => { if (m.isMesh) iron.push(m); }); S.mats = { side: wood[0].material[0], top: wood[0].material[2], iron: iron[0].material[0] }; for (const m of Object.values(S.mats)) m.color.setScalar(1.45); } // their own copies, a little brighter: stacked up they shade each other
  if (!S[key]) { const kits = {}, B = { all: [0, 0, 1, 1], W: 1, H: 1 };
    for (const [x, y, z, s, yaw, iron] of v25StackCrates(name, v25StackOf(o))) { const M = new T.Matrix4().makeTranslation(x, y + s / 2, z).multiply(new T.Matrix4().makeRotationY(yaw)), h = s / 2;
      for (const [r, ax, pic] of [[0, 'Y', 'side'], [1, 'Y', 'side'], [2, 'Y', 'side'], [3, 'Y', 'side'], [-1, 'X', 'top']]) { const k = iron ? 'iron' : pic, K = kits[k] || (kits[k] = v25Kit(B)); K.put(M.clone().multiply(new T.Matrix4()['makeRotation' + ax](r * Math.PI / 2)), [K.V(-h, -h, h), K.V(h, -h, h), K.V(h, h, h), K.V(-h, h, h)], K.V(0, 0, 1), ['all']); } }
    S[key] = Object.entries(kits).map(([k, K]) => [k, K.geo()]); }
  const g = new T.Group(); for (const [k, geo] of S[key]) { const m = new T.Mesh(geo, S.mats[k]); m.castShadow = m.receiveShadow = true; g.add(m); } return g;
})(v25PropModel);

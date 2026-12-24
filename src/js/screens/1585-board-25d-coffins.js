/* ---------- v.0539 (GM request + GM art: "lets make some real coffins and sarcophagus", not too many faces) ----------
   A coffin is built from the GM's four pictures (lid, long side, short end, inside), all in one texture (tools/cut_coffin3d.py),
   so each is a single draw call. Both long sides wear the same picture (mirrored, so its head end matches), and both ends the
   same. Two models:
   • Wooden Coffin: six-sided box with the lid on, the lid standing a little proud all round.
   • Open Coffin: the box is really hollow. The inside picture is laid over a rim, sloping inner walls and a sunken floor, just as
     it's painted, so the skeleton lies down in it; the lid leans against its side.
   • Stone Sarcophagus (the object that was there already, a flat icon until now) and Open Sarcophagus: same builder, a rectangle.
     Its walls follow the outline of the GM's side picture (`prof`: ledge, columns set back, stepped plinth), the lid has its
     bevelled edge and sunken panel (`top`).
   The knight on the lid and the skeletons are raised: a low rounded shape along the body (`body`: half width at each point down
   the picture) carries their part of the picture, so light and the turning camera show them as lying there, not painted on.
   Rules: plain Cover objects (half cover, one square). All shape numbers are per kind in V25_COFFIN. */
const V25_COF_BOX = { lid: [8, 8, 480, 900], inside: [512, 8, 480, 900], side: [8, 924, 1008, 216], end: [8, 1152, 464, 216], W: 1024, H: 1376 }; // same as BOX in tools/cut_coffin3d.py
const V25_COFFIN = {
  coffin: { L: 0.94, W: 0.5, H: 0.27, T: 0.035, // length, width at the shoulders, body height, lid thickness (in squares)
    pts: [[0.22, 0.006], [0.78, 0.006], [0.99, 0.282], [0.795, 0.994], [0.205, 0.994], [0.01, 0.282]], // the outline as a share of the picture, head end first, clockwise
    right: [1, 2, 3], left: [0, 5, 4], ends: [[0, 1], [4, 3]], rim: [0.8, 0.945], floor: [0.68, 0.875], endU: 0.33, lidV: [0, 0.07], prof: [[0.085, 0], [1, 0]], px: 1e9, top: [[1, 1, 0.035]], over: 1.03,
    dead: { h: 0.035, pts: [[0.09, 0.02], [0.13, 0.075], [0.19, 0.075], [0.235, 0.04], [0.255, 0.19], [0.42, 0.26], [0.6, 0.3], [0.64, 0.17], [0.8, 0.14], [0.965, 0.15], [0.97, 0.1]] } },
  sarcophagus: { L: 0.94, W: 0.48, H: 0.35, T: 0.056, // px: the side picture's width, for the insets in prof
    pts: [[0.008, 0.005], [0.992, 0.005], [0.992, 0.995], [0.008, 0.995]], right: [1, 2], left: [0, 3], ends: [[0, 1], [3, 2]], rim: [0.81, 0.895], floor: [0.69, 0.83], endU: 0.5,
    lidV: [0.085, 0.134], over: 1, px: 1700, endPx: 732, prof: [[0.136, 4], [0.165, 20], [0.205, 34], [0.212, 46], [0.8, 46], [0.806, 38], [0.88, 12], [0.892, 0], [1, 0]],
    top: [[1, 1, 0.024], [0.81, 0.905, 0.056], [0.73, 0.875, 0.056], [0.705, 0.86, 0.042]],
    carved: { h: 0.06, pts: [[0.085, 0.02], [0.115, 0.085], [0.2, 0.105], [0.24, 0.13], [0.265, 0.24], [0.33, 0.285], [0.41, 0.315], [0.44, 0.26], [0.5, 0.18], [0.6, 0.215], [0.63, 0.19], [0.75, 0.18], [0.88, 0.18], [0.925, 0.2], [0.932, 0.12]] },
    dead: { h: 0.045, pts: [[0.1, 0.02], [0.13, 0.075], [0.2, 0.075], [0.225, 0.13], [0.25, 0.26], [0.4, 0.29], [0.6, 0.31], [0.63, 0.18], [0.8, 0.17], [0.925, 0.19], [0.932, 0.1]] } }
};
const V25_COFFIN_OBJ = { 'Wooden Coffin': ['coffin', false], 'Open Coffin': ['coffin', true], 'Stone Sarcophagus': ['sarcophagus', false], 'Open Sarcophagus': ['sarcophagus', true] }; // object name -> kind, open?
function v25CoffinGeo(kind, open) {
  const T = V25.T, S = V25_COFFIN[kind], B = V25_COF_BOX, P = [], N = [], U = [];
  const uv = (k, fx, fy) => { const [x, y, w, h] = B[k]; return [(x + fx * w) / B.W, 1 - (y + fy * h) / B.H]; };
  let M = null; // where the piece being added goes (null: as built)
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const tri = (a, b, c, ua, ub, uc, out) => { // turned so its front faces the way "out" points
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(); if (n.dot(out) < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; n.negate(); }
    if (M) n.transformDirection(M); for (const [p, t] of [[a, ua], [b, ub], [c, uc]]) { const q = M ? p.clone().applyMatrix4(M) : p; P.push(q.x, q.y, q.z); N.push(n.x, n.y, n.z); U.push(t[0], t[1]); } };
  const quad = (a, b, c, d, ua, ub, uc, ud, out) => { tri(a, b, c, ua, ub, uc, out); tri(a, c, d, ua, uc, ud, out); };
  const at = (i, y, sx = 1, sz = 1) => V((S.pts[i][0] - 0.5) * S.W * sx, y, (S.pts[i][1] - 0.5) * S.L * sz), pic = (k, i, sx = 1, sz = 1) => uv(k, 0.5 + (S.pts[i][0] - 0.5) * sx, 0.5 + (S.pts[i][1] - 0.5) * sz);
  const flat = (k, y, up, sx, sz, g = 1) => { for (let i = 1; i < S.pts.length - 1; i++) tri(at(0, y, sx * g, sz * g), at(i, y, sx * g, sz * g), at(i + 1, y, sx * g, sz * g), pic(k, 0, sx, sz), pic(k, i, sx, sz), pic(k, i + 1, sx, sz), V(0, up, 0)); };
  // a wall band between two heights, each edge set back by its own amount (squares) from the outline
  const sq = S.L / S.px, wall = (i, j, y0, in0, y1, in1, k, u0, u1, v0, v1, g) => { const s = d => [g * (1 - 2 * d / S.W), g * (1 - 2 * d / S.L)], a = at(i, y0, ...s(in0)), b = at(j, y0, ...s(in0)), c = at(j, y1, ...s(in1)), d = at(i, y1, ...s(in1)), out = V(b.z - a.z, 0, a.x - b.x);
    if (out.dot(a.clone().add(b)) < 0) out.negate(); out.normalize(); const e = k === 'end' ? S.endPx : S.px, ins = (u, d) => e ? u + (0.5 - u) * 2 * (d / sq) / e : u; // the picture's own outline is set back there too
    quad(a, b, c, d, uv(k, ins(u0, in0), v1), uv(k, ins(u1, in0), v1), uv(k, ins(u1, in1), v0), uv(k, ins(u0, in1), v0), out); };
  const round = (y0, in0, y1, in1, v0, v1, g = 1) => { // that band all the way round
    for (const run of [S.right, S.left]) { const len = run.slice(1).map((j, n) => at(j, 0).distanceTo(at(run[n], 0))), all = len.reduce((a, b) => a + b, 0); let s = 0;
      len.forEach((l, n) => { wall(run[n], run[n + 1], y0, in0, y1, in1, 'side', s / all, (s + l) / all, v0, v1, g); s += l; }); }
    for (const [i, j] of S.ends) { if (S.endU >= 0.5) { wall(i, j, y0, in0, y1, in1, 'end', 0, 1, v0, v1, g); continue; } // a coffin's end is narrower than its picture: the two outer parts meet in the middle, so the brackets keep their shape
      const a = S.pts[i], b = S.pts[j], mid = S.pts.push([(a[0] + b[0]) / 2, a[1]]) - 1; wall(i, mid, y0, in0, y1, in1, 'end', 0, S.endU, v0, v1, g); wall(mid, j, y0, in0, y1, in1, 'end', 1 - S.endU, 1, v0, v1, g); S.pts.pop(); } };
  const ring = (k, [sx0, sz0], y0, [sx1, sz1], y1, inward, g = 1) => S.pts.forEach((_, i) => { const j = (i + 1) % S.pts.length, a = at(i, y0, sx0 * g, sz0 * g), b = at(j, y0, sx0 * g, sz0 * g), c = at(j, y1, sx1 * g, sz1 * g), d = at(i, y1, sx1 * g, sz1 * g);
    const mx = a.x + b.x, mz = a.z + b.z, s = inward ? -1 : 1; quad(a, b, c, d, pic(k, i, sx0, sz0), pic(k, j, sx0, sz0), pic(k, j, sx1, sz1), pic(k, i, sx1, sz1), y0 === y1 ? V(0, 1, 0) : V(s * mx, 0.2, s * mz)); });
  const lying = (k, B, y) => { // the raised body: strips across it, highest along the middle
    const C = 12, R = 40, z0 = B.pts[0][0], z1 = B.pts[B.pts.length - 1][0], wid = f => { let i = 1; while (i < B.pts.length - 1 && B.pts[i][0] < f) i++; const [a, b] = [B.pts[i - 1], B.pts[i]], t = Math.min(1, Math.max(0, (f - a[0]) / (b[0] - a[0]))), e = t * t * (3 - 2 * t); return a[1] + (b[1] - a[1]) * e; };
    const X = (r, c) => { const f = z0 + (z1 - z0) * r / R, t = c / C * 2 - 1, w = wid(f), e = Math.min(1, Math.min(r, R - r) / 3); return [V(w * t * S.W, y + 0.001 + B.h * Math.min(1, w / 0.14) * Math.sin(e * Math.PI / 2) * (1 - t * t) ** 0.6, (f - 0.5) * S.L), uv(k, 0.5 + w * t, f)]; };
    const nor = (r, c) => { const cl = (v, m) => Math.min(m, Math.max(0, v)), a = X(cl(r - 1, R), c)[0], b = X(cl(r + 1, R), c)[0], d = X(r, cl(c - 1, C))[0], e = X(r, cl(c + 1, C))[0]; return b.sub(a).cross(e.sub(d)).normalize(); };
    const put = (r, c) => { const [p, t] = X(r, c), n = nor(r, c), q = M ? p.applyMatrix4(M) : p; if (M) n.transformDirection(M); P.push(q.x, q.y, q.z); N.push(n.x, n.y, n.z); U.push(t[0], t[1]); };
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) put(r + i, c + j); };
  const lid = () => { const g = S.over, tp = S.top; round(0, 0, tp[0][2], 0, S.lidV[0], S.lidV[1], g); flat('lid', 0, -1, 1, 1, g);
    for (let i = 1; i < tp.length; i++) ring('lid', tp[i - 1], tp[i - 1][2], tp[i], tp[i][2], tp[i][2] < tp[i - 1][2], g);
    const e = tp[tp.length - 1]; flat('lid', e[2], 1, e[0], e[1], g); if (S.carved) lying('lid', S.carved, e[2]); };
  const bodyX = open ? -0.13 : 0, v0 = S.prof[0][0]; M = new T.Matrix4().makeTranslation(bodyX, 0, 0);
  for (let i = 1; i < S.prof.length; i++) { const [va, ia] = S.prof[i - 1], [vb, ib] = S.prof[i], y = v => S.H * (1 - v) / (1 - v0); round(y(vb), ib * sq, y(va), ia * sq, va, vb); }
  if (!open) { M = new T.Matrix4().makeTranslation(0, S.H, 0); lid(); }
  else {
    const F = 0.06; ring('inside', [1, 1], S.H, S.rim, S.H); ring('inside', S.rim, S.H, S.floor, F, true); flat('inside', F, 1, ...S.floor); lying('inside', S.dead, F);
    // the lid leans on the box's edge: its foot on the floor, painted side up and out
    const lean = Math.PI * 0.31, half = S.W * 0.5 * S.over, foot = bodyX + S.W * 0.49 + (S.H + 0.01) / Math.tan(lean);
    M = new T.Matrix4().makeTranslation(foot - half * Math.cos(lean), half * Math.sin(lean), 0.02).multiply(new T.Matrix4().makeRotationZ(-lean)); lid();
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
  g.userData.shared = true; return g;
}
function v25CoffinModel(name) { // every coffin of a kind shares one shape and one material
  const T = V25.T, [kind, open] = V25_COFFIN_OBJ[name], K = V25.cof || (V25.cof = {}), url = `assets/tiles/stone/${kind}3d.webp`;
  const mat = K[kind] || (K[kind] = v25Bump(url, null, 0.8)(v25Vis(new T.MeshStandardMaterial({ map: v25Tex(url), color: new T.Color().setScalar(kind === 'sarcophagus' ? 1.7 : 1.25), roughness: 0.9, metalness: 0.05 })))), geo = K[name] || (K[name] = v25CoffinGeo(kind, open));
  const m = new T.Mesh(geo, mat), g = new T.Group(); m.castShadow = m.receiveShadow = true; g.add(m); return g;
}

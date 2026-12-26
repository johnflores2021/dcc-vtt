/* ---------- v.0548 (GM: "start to add some 3d effects to the walls themselves to like the alchoves and bars that we have") ----------
   The four special wall panels are really built now, from the GM's own wall pictures (no new art):
     alcove   a real recess: the arch stones stand out, the back wall sits deep in the rock
     bars     iron bars you can look between, in front of a dark cell; the stone surround stands out
     breach   a hole broken into the rock with fallen stones inside and on the floor in front
     rings    iron straps and plates that stand off the wall, with rings hanging from them
   Each panel's picture stays its front, with the opening cut out; what was painted inside it is pushed back, so nothing is redrawn.
   Everything is merged into one mesh per picture for the whole map, so it costs next to nothing on the laptop, and works in Light 3D.
   Look only, as before: nobody can walk or see through them. With the 🔪 cutaway switched on, walls are the flat panels again.
   Points are in the pictures' own pixels (457 x 489), y down. */
const V25_RELIEF = {
  bars: { hole: [[110, 452], [110, 128], [150, 106], [190, 95], [228, 91], [270, 95], [310, 107], [347, 128], [347, 452]], frame: [[55, 489], [55, 124], [58, 78], [84, 58], [135, 36], [190, 20], [265, 20], [322, 38], [374, 70], [401, 122], [401, 489]], depth: 0.3, back: 0.04 },
  alcove: { hole: [[118, 455], [118, 192], [126, 152], [146, 119], [178, 97], [214, 88], [250, 89], [286, 101], [315, 125], [333, 157], [340, 192], [340, 455]], frame: [[57, 489], [57, 186], [70, 128], [98, 78], [142, 38], [195, 14], [265, 14], [318, 40], [360, 82], [388, 132], [397, 186], [397, 489]], depth: 0.26, back: 0.62 },
  breach: { hole: [[214, 86], [246, 92], [300, 100], [304, 150], [330, 196], [318, 244], [310, 300], [326, 352], [342, 404], [300, 432], [240, 440], [186, 424], [134, 404], [152, 346], [158, 300], [200, 246], [208, 196], [186, 150], [208, 132]], depth: 0.3, back: 0.8 },
  rings: {}
};
const v25ReliefOn = () => !v25Opt('cut') && v25Dir() === 'stone'; // v.0599: the cut-outs are measured on Stone's pictures
function v25ReliefFace(kind, face, out) { // face: { c: middle of the wall at floor level, r: to the right, n: out of the wall }; adds to out[picture]
  const S = V25_RELIEF[kind], T = V25.T, W = 457, H = 489, P = out[kind] || (out[kind] = { p: [], n: [], u: [], o: [], k: [], i: [] }), { c, r, n } = face;
  // a point: picture place, how far out of the wall (minus = into it), picture place it wears, shade
  const v = (x, y, d, N, ux = x, uy = y, shade = 1) => { const a = x / W - 0.5; P.p.push(c[0] + r[0] * a + n[0] * d, 1 - y / H, c[1] + r[1] * a + n[1] * d); P.n.push(r[0] * N[0] + n[0] * N[2], N[1], r[1] * N[0] + n[1] * N[2]); P.u.push(ux / W, 1 - uy / H); P.o.push(-n[0] * d, -n[1] * d); P.k.push(shade, shade, shade); return P.p.length / 3 - 1; };
  const quad = (a, b, d, e) => P.i.push(a, b, d, a, d, e), F = [0, 0, 1];
  const fill = (poly, holes, d, shade = 1) => { const V2 = q => q.map(([x, y]) => new T.Vector2(x, -y)), A = V2(poly), B = holes.map(V2); if (T.ShapeUtils.isClockWise(A)) A.reverse(); B.forEach(h => { if (!T.ShapeUtils.isClockWise(h)) h.reverse(); }); const all = [...A, ...B.flat()], id = all.map(q => v(q.x, -q.y, d, F, q.x, -q.y, shade)); T.ShapeUtils.triangulateShape(A, B).forEach(t => P.i.push(id[t[0]], id[t[1]], id[t[2]])); };
  const mid = q => [q.reduce((a, p) => a + p[0], 0) / q.length, q.reduce((a, p) => a + p[1], 0) / q.length];
  // the side of a cut or a raised edge between two depths, all round; it wears a strip of the stone beside it
  const rim = (poly, d0, d1, inward, s0, s1, open) => { const [mx, my] = mid(poly), L = poly.length; for (let i = 0; i < (open ? L - 1 : L); i++) { const a = poly[i], b = poly[(i + 1) % L], ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey) || 1; let nx = ey / l, ny = -ex / l; if ((nx * ((a[0] + b[0]) / 2 - mx) + ny * ((a[1] + b[1]) / 2 - my) > 0) === inward) { nx = -nx; ny = -ny; }
    const w = inward ? -30 : -8, N = [nx, -ny, 0], q = p => [Math.min(W - 2, Math.max(2, p[0] + nx * w)), Math.min(H - 2, Math.max(2, p[1] + ny * w))], A = q(a), B = q(b), ids = [v(...a, d0, N, ...a, s0), v(...b, d0, N, ...b, s0), v(...b, d1, N, ...B, s1), v(...a, d1, N, ...A, s1)]; quad(...ids); } };
  const slab = (x0, y0, x1, y1, d0, d1) => { fill([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], [], d1); rim([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], d1, d0, false, 0.9, 0.7); };
  const bar = (x0, y0, x1, y1, rad, d, ux, uy) => { const up = x0 === x1, m = 6; for (let i = 0; i < m; i++) { const pt = k => { const a = k / m * 6.2832; return [Math.cos(a), Math.sin(a)]; }, [a0, b0] = pt(i), [a1, b1] = pt(i + 1), am = (i + 0.5) / m * 6.2832, N = up ? [Math.cos(am), 0, Math.sin(am)] : [0, Math.cos(am), Math.sin(am)], R = rad * W, off = (a, x, y) => up ? [x + a * R, y] : [x, y - a * R * H / W]; // round iron, wearing the painted bar
    const p = [[a0, b0, x0, y0], [a0, b0, x1, y1], [a1, b1, x1, y1], [a1, b1, x0, y0]].map(([a, b, x, y]) => v(...off(a, x, y), d + b * rad, N, up ? ux + a * 4 : x, up ? y : uy + a * 4)); quad(...p); } };
  const rock = (x, y, d, s, seed) => { const g = new T.IcosahedronGeometry(s, 0), q = g.attributes.position, R = genRng('wall' + seed), off = new Map(), A = []; for (let i = 0; i < q.count; i++) { const k = [q.getX(i), q.getY(i), q.getZ(i)].map(z => z.toFixed(3)).join(); if (!off.has(k)) off.set(k, 0.7 + R() * 0.55); const f = off.get(k); A.push([q.getX(i) * f, q.getY(i) * f * 0.8, q.getZ(i) * f]); } g.dispose(); const tx = 240 + R() * 40, ty = 310 + R() * 40; // a fallen stone, wearing the painted rubble
    for (let i = 0; i < A.length; i += 3) { const [a, b, e] = [A[i], A[i + 1], A[i + 2]], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [e[0] - a[0], e[1] - a[1], e[2] - a[2]], N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...N) || 1; P.i.push(...[a, b, e].map((z, j) => v(x + z[0] * W, y - z[1] * H, d + z[2], N.map(t => t / l), tx + [0, 34, 17][j], ty + [30, 30, 0][j], 1.05))); } };
  const whole = [[0, 0], [W, 0], [W, H], [0, H]];
  if (kind === 'rings') { fill(whole, [], 0.003); for (const [x0, y0, x1, y1] of [[4, 72, 120, 105], [339, 72, 455, 105], [4, 391, 120, 424], [339, 391, 455, 424]]) slab(x0, y0, x1, y1, 0, 0.022); for (const x of [98, 301]) slab(x, 195, x + 64, 246, 0, 0.035);
    for (const [k, cx] of [[0, 125], [1, 327]]) { const R = 0.078, rr = 0.011, cy = 222 + R * H * 0.92, n0 = 14, m = 5; for (let i = 0; i < n0; i++) for (let j = 0; j < m; j++) { const at = (a, b) => { const A = a / n0 * 6.2832, B = b / m * 6.2832, q = R + Math.cos(B) * rr; return [cx + Math.cos(A) * q * W, cy - Math.sin(A) * q * H, 0.052 + Math.sin(B) * rr - Math.sin(A) * 0.012, [Math.cos(A) * Math.cos(B), Math.sin(A) * Math.cos(B), Math.sin(B)]]; }; quad(...[[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => { const [x, y, d, N] = at(a, b); return v(x, y, d, N, 104 + k * 203 + (b / m) * 40, 212 + (a / n0) * 24); })); } } // the rings hang off their plates
    return; }
  fill(whole, [S.hole], 0.003); rim(S.hole, S.frame ? 0.05 : 0.02, -S.depth, true, 0.95, kind === 'bars' ? 0.12 : 0.5);
  if (S.frame) { fill(S.frame, [S.hole.map(([x, y]) => [x, y])], 0.05); rim(S.frame, 0.05, 0, false, 0.95, 0.75, true); } else rim(S.hole, 0.003, 0.02, true, 1, 1);
  fill(S.hole.map(([x, y]) => [x, y]), [], -S.depth, S.back); // the painted inside, deep in the wall
  if (kind === 'bars') { for (const x of [139, 182, 228, 272, 317]) bar(x, 92, x, 454, 0.0135, -0.02, x, 0); for (const y of [186, 383]) bar(108, y, 349, y, 0.012, 0.004, 0, y); }
  if (kind === 'breach') { const s = `${c[0]},${c[1]}`, R = genRng('breach' + s); for (let i = 0; i < 5; i++) rock(170 + R() * 130, 400 - R() * 20, -0.05 - R() * 0.17, 0.06 + R() * 0.04, s + 'a' + i); for (let i = 0; i < 6; i++) { const z = 0.03 + R() * 0.045; rock(120 + R() * 220, H - z * 0.6 * H, 0.07 + R() * 0.2, z, s + 'b' + i); } }
}
function v25ReliefMesh(out) { // one mesh per picture
  const T = V25.T, grp = new T.Group(); for (const [k, P] of Object.entries(out)) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(P.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(P.u, 2)); g.setAttribute('aFront', new T.Float32BufferAttribute(P.o, 2)); g.setAttribute('color', new T.Float32BufferAttribute(P.k, 3)); g.setIndex(P.i);
    const url = `assets/tiles/stone/wall3d_${k}.webp`, m = new T.Mesh(g, v25Bump(url, null, 1.1)(v25Vis(new T.MeshStandardMaterial({ map: v25Tex(url), vertexColors: true, roughness: 0.95, side: T.DoubleSide }), { front: true }))); m.receiveShadow = true; grp.add(m); }
  return grp;
}

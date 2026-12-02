/* ---------- v.0045: water follows the exact painted heights (¼-square detail); squares still count as liquid by the >50% rule ---------- */
// state.fog.waterFine: "fx,fy" (¼-square cells) → kind. state.fog.water (whole squares, used by every rule) is worked out from it:
// a square is liquid when more than half of its 16 parts are, and takes the commonest liquid among them.
const WSUB = ELEV_SUB;
const waterFine = () => (state.fog && state.fog.waterFine) || null;
const hasLiquid = () => { const F = waterFine(); if (F) { for (const k in F) return true; return false; } return Object.keys(waterMap()).length > 0; };
function ensureWaterFine() { // maps made before v.0045 kept water per square: split each square into its 16 parts once
  if (state.fog.waterFine) return state.fog.waterFine;
  const F = {}; for (const [k, v] of Object.entries(waterMap())) { const [x, y] = k.split(',').map(Number); for (let j = 0; j < WSUB; j++) for (let i = 0; i < WSUB; i++) F[CK(x * WSUB + i, y * WSUB + j)] = v; }
  return state.fog.waterFine = F;
}
function syncWaterSquares() {
  const F = waterFine() || {}, cnt = new Map();
  for (const k in F) { const [fx, fy] = k.split(',').map(Number), sk = CK(Math.floor(fx / WSUB), Math.floor(fy / WSUB)); let c = cnt.get(sk); if (!c) cnt.set(sk, c = {}); c[F[k]] = (c[F[k]] || 0) + 1; }
  const W = {}, half = WSUB * WSUB / 2;
  for (const [sk, c] of cnt) { let tot = 0, best = '', bn = 0; for (const [kd, n] of Object.entries(c)) { tot += n; if (n > bn) { bn = n; best = kd; } } if (tot > half) W[sk] = best; }
  state.fog.water = W;
}
const fineH = (fx, fy) => { const F = fineMap(); return F && Object.keys(F).length ? num(F[CK(fx, fy)]) : elevAt(Math.floor(fx / WSUB), Math.floor(fy / WSUB)); };
function wallBuckets() { // movement-blocking lines by the squares they pass near, so each ¼-square step only checks the few that matter
  const B = new Map();
  for (const w of moveWalls()) { const x0 = Math.floor(Math.min(w[0], w[2])) - 1, x1 = Math.floor(Math.max(w[0], w[2])) + 1, y0 = Math.floor(Math.min(w[1], w[3])) - 1, y1 = Math.floor(Math.max(w[1], w[3])) + 1;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = CK(x, y); if (!B.has(k)) B.set(k, []); B.get(k).push(w); } }
  return B;
}
function fineRegion(fx0, fy0, test) { // connected ¼-square cells (4-way) that pass test, never across a movement-blocking line
  const { cols, rows } = gridDims(), FC = cols * WSUB, FR = rows * WSUB, B = wallBuckets(), seen = new Set([fy0 * 65536 + fx0]), out = [[fx0, fy0]], st = [[fx0, fy0]];
  while (st.length) { const [x, y] = st.pop(), ax = (x + .5) / WSUB, ay = (y + .5) / WSUB, near = B.get(CK(Math.floor(ax), Math.floor(ay))) || [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, id = ny * 65536 + nx;
      if (nx < 0 || ny < 0 || nx >= FC || ny >= FR || seen.has(id) || !test(nx, ny)) continue;
      const bx = (nx + .5) / WSUB, by = (ny + .5) / WSUB; if (near.some(w => crosses(ax, ay, bx, by, w))) continue;
      seen.add(id); out.push([nx, ny]); st.push([nx, ny]); } }
  return out;
}
pourLiquid = function (fx0, fy0, kind) { // fx0, fy0 in ¼ squares
  const L = fineH(fx0, fy0), cells = fineRegion(fx0, fy0, (x, y) => fineH(x, y) <= L);
  if (cells.length > 900 * WSUB * WSUB && !confirm(`That pours ${kind} over about ${Math.round(cells.length / (WSUB * WSUB))} squares (nothing higher or walled stops it). Go ahead?`)) return false;
  const F = state.fog.waterFine = { ...ensureWaterFine() };
  for (const [x, y] of cells) F[CK(x, y)] = kind === 'water' && fineH(x, y) < L ? 'deep' : kind; // below the surface: deep water
  syncWaterSquares();
  log(`💧 ${LIQUIDS[LIQ_IDX[kind]][1].slice(3)} poured up to ${L ? (L > 0 ? '+' : '') + L * ELEV_FT + ' ft' : 'ground level'}: about ${Math.round(cells.length / (WSUB * WSUB))} square${cells.length > WSUB * WSUB ? 's' : ''}.`);
  return true;
};
drainLiquid = function (fx0, fy0) {
  const F = ensureWaterFine(); if (!F[CK(fx0, fy0)]) return false;
  const cells = fineRegion(fx0, fy0, (x, y) => !!F[CK(x, y)]), N = state.fog.waterFine = { ...F }; cells.forEach(([x, y]) => delete N[CK(x, y)]); syncWaterSquares(); return true;
};
paintAt = (orig => function (e) {
  if (!boardMode || boardMode.brush !== 'water') return orig(e);
  const b = toBoard(e), m = state.map, cs = m.cell / WSUB, fx = Math.floor((b.x - m.offX) / cs), fy = Math.floor((b.y - m.offY) / cs), { cols, rows } = gridDims();
  if (fx < 0 || fy < 0 || fx >= cols * WSUB || fy >= rows * WSUB) return;
  if (waterUI.mode === 'fill') { if (elevStroke.has('pour')) return; elevStroke.add('pour'); if (paintErase ? drainLiquid(fx, fy) : pourLiquid(fx, fy, waterUI.kind)) renderBoard(); return; }
  // brush: whole squares under the brush, all 16 parts of each
  const sx = Math.floor(fx / WSUB), sy = Math.floor(fy / WSUB), r = Math.floor(brushSize / 2), F = state.fog.waterFine = { ...ensureWaterFine() }; let changed = false;
  for (let y = sy - r; y <= sy + r; y++) for (let x = sx - r; x <= sx + r; x++) { if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
    for (let j = 0; j < WSUB; j++) for (let i = 0; i < WSUB; i++) { const k = CK(x * WSUB + i, y * WSUB + j); if (paintErase) { if (F[k]) { delete F[k]; changed = true; } } else if (F[k] !== waterUI.kind) { F[k] = waterUI.kind; changed = true; } } }
  if (changed) { syncWaterSquares(); renderBoard(); }
})(paintAt);

// Drawing: one quad per ¼-square cell; foam where a cell meets dry ground (or another liquid); grid lines only on real square edges
waterGeometry = function () {
  const F = waterFine() || ensureWaterFine(), m = state.map, c = m.cell, cs = c / WSUB, out = [];
  for (const k in F) {
    const [x, y] = k.split(',').map(Number), kind = LIQ_IDX[F[k]] ?? 0, same = (dx, dy) => F[CK(x + dx, y + dy)] === F[k];
    const shore = (same(-1, 0) ? 0 : 1) + (same(1, 0) ? 0 : 2) + (same(0, -1) ? 0 : 4) + (same(0, 1) ? 0 : 8);
    const grid = (x % WSUB === 0 ? 16 : 0) + ((x + 1) % WSUB === 0 ? 32 : 0) + (y % WSUB === 0 ? 64 : 0) + ((y + 1) % WSUB === 0 ? 128 : 0);
    const px = m.offX + x * cs, py = m.offY + y * cs, wx = x / WSUB, wy = y / WSUB, ws = 1 / WSUB;
    const V = (u, v) => out.push(px + u * cs, py + v * cs, wx + u * ws, wy + v * ws, u, v, kind, shore + grid);
    V(0, 0); V(1, 0); V(0, 1); V(0, 1); V(1, 0); V(1, 1);
  }
  return new Float32Array(out);
};
waterFallback = function () {
  const g = WTR.cv.getContext('2d'); if (!g) return; const m = state.map, cs = m.cell / WSUB, F = waterFine() || ensureWaterFine(); g.clearRect(0, 0, WTR.cv.width, WTR.cv.height);
  for (const k in F) { const [x, y] = k.split(',').map(Number); g.fillStyle = hexToRgba((LIQUIDS[LIQ_IDX[F[k]]] || LIQUIDS[0])[2], .55); g.fillRect(m.offX + x * cs, m.offY + y * cs, cs + .5, cs + .5); }
};
renderWater = function () {
  if (IS_DECK) return;
  if (!state.fog.waterFine && Object.keys(waterMap()).length) ensureWaterFine();
  const W = boardW(), H = boardH();
  if (!hasLiquid()) { if (WTR.cv) WTR.cv.style.display = 'none'; cancelAnimationFrame(WTR.raf); WTR.raf = 0; return; }
  if (!WTR.cv || !WTR.cv.isConnected) { WTR.cv = document.createElement('canvas'); WTR.cv.id = 'waterLayer'; WTR.gl = null; WTR.sig = ''; WTR.lastW = null; }
  const anchor = $('#elevLayer') || $('#mapImg'); if (anchor && anchor.nextSibling !== WTR.cv) anchor.after(WTR.cv);
  WTR.cv.style.display = '';
  if (WTR.cv.width !== W || WTR.cv.height !== H) { WTR.cv.width = W; WTR.cv.height = H; WTR.sig = ''; }
  const m = state.map, sig = [m.cell, m.offX, m.offY, W, H].join('|'), F = waterFine();
  const gl = waterGL();
  if (!gl) { waterFallback(); return; }
  if (sig !== WTR.sig || F !== WTR.lastW) { WTR.sig = sig; WTR.lastW = F; const data = waterGeometry(); WTR.n = data.length / 8; gl.bindBuffer(gl.ARRAY_BUFFER, WTR.buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); }
  waterFrame(performance.now(), true);
};


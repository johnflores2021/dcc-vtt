/* ---------- v.0045: walls anywhere (squares must be at least 50% open to stand in) and free-form height (a square takes a height covering more than half of it) ---------- */

// ===== Walls placed anywhere =====
// A wall end goes exactly where you click. It snaps to a nearby wall end (to close shapes), or to grid corners while Shift is held.
let shiftHeld = false;
document.addEventListener('keydown', e => { if (e.key === 'Shift') shiftHeld = true; });
document.addEventListener('keyup', e => { if (e.key === 'Shift') shiftHeld = false; });
window.addEventListener('blur', () => { shiftHeld = false; });
function wallPoint(h, snapGrid) {
  if (snapGrid) return { x: Math.round(h.x), y: Math.round(h.y) };
  let best = null, bd = .3; // squares
  for (const w of state.walls || []) for (const [x, y] of [[w[0], w[1]], [w[2], w[3]]]) { const d = Math.hypot(x - h.x, y - h.y); if (d < bd) { bd = d; best = { x, y }; } }
  if (wallAnchor && !best) { const d = Math.hypot(wallAnchor.x - h.x, wallAnchor.y - h.y); if (d < .15) best = { ...wallAnchor }; }
  return best || { x: Math.round(h.x * 100) / 100, y: Math.round(h.y * 100) / 100 };
}

// Which part of each square is open. Squares no wall touches are fully open. For the rest, 16×16 sample points are joined up
// wherever no wall separates them; the largest joined piece is the open part. 50% or more: you can stand there, and you
// stand in that piece (its middle is used for moves). Less than 50%: nobody can enter.
const OPEN_N = 16;
let openMemo = { key: '', map: null };
function openInfo() {
  const walls = moveWalls(), { cols, rows } = gridDims();
  const wsig = moveWallsMemo.sig; // v.0473: the walls' fingerprint (a deck gets a fresh copy of the state each update, so compare content, not the list)
  if (openMemo.wsig === wsig && openMemo.cols === cols && openMemo.rows === rows) return openMemo.map;
  const key = '';
  const map = new Map(); // only squares that a wall touches: "x,y" → { open, rx, ry, frac }
  const near = new Map(); // walls touching each square
  for (const w of walls) {
    const x0 = Math.floor(Math.min(w[0], w[2]) - .01), x1 = Math.floor(Math.max(w[0], w[2]) + .01), y0 = Math.floor(Math.min(w[1], w[3]) - .01), y1 = Math.floor(Math.max(w[1], w[3]) + .01);
    for (let y = Math.max(0, y0); y <= Math.min(rows - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(cols - 1, x1); x++) {
      if (!segHitsBox(w, x, y)) continue; const k = CK(x, y); if (!near.has(k)) near.set(k, []); near.get(k).push(w); }
  }
  for (const [k, ws] of near) {
    const [x, y] = k.split(',').map(Number), n = OPEN_N, P = (i, j) => [x + (i + .5) / n, y + (j + .5) / n], comp = new Int16Array(n * n).fill(-1), sizes = [];
    for (let s0 = 0; s0 < n * n; s0++) { if (comp[s0] >= 0) continue; const id = sizes.length, st = [s0]; comp[s0] = id; let sz = 0, sx = 0, sy = 0;
      while (st.length) { const s = st.pop(), i = s % n, j = (s / n) | 0, [px, py] = P(i, j); sz++; sx += px; sy += py;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= n || b >= n) continue; const t = b * n + a; if (comp[t] >= 0) continue;
          const [qx, qy] = P(a, b); if (ws.some(w => crosses(px, py, qx, qy, w))) continue; comp[t] = id; st.push(t); } }
      sizes.push([sz, sx / sz, sy / sz]); }
    const big = sizes.reduce((a, b) => b[0] > a[0] ? b : a), frac = big[0] / (n * n);
    // a wall lying along the square's edge leaves it whole: keep the centre then, so old grid-line walls behave as before
    const whole = frac > .999;
    map.set(k, { open: frac >= .5, frac, rx: whole ? x + .5 : big[1], ry: whole ? y + .5 : big[2] });
  }
  openMemo = { key, map, wsig, cols, rows }; return map;
}
function segHitsBox(w, x, y) { // does wall w touch square (x, y)? (edges included)
  const [ax, ay, bx, by] = w, inside = (px, py) => px >= x - 1e-6 && px <= x + 1 + 1e-6 && py >= y - 1e-6 && py <= y + 1 + 1e-6;
  if (inside(ax, ay) || inside(bx, by)) return true;
  const E = [[x, y, x + 1, y], [x + 1, y, x + 1, y + 1], [x, y + 1, x + 1, y + 1], [x, y, x, y + 1]];
  return E.some(([cx, cy, dx, dy]) => { const d1 = orient(cx, cy, dx, dy, ax, ay), d2 = orient(cx, cy, dx, dy, bx, by), d3 = orient(ax, ay, bx, by, cx, cy), d4 = orient(ax, ay, bx, by, dx, dy); return d1 * d2 <= 0 && d3 * d4 <= 0; });
}

// ===== Free-form height: painted on a ¼-square grid; each square takes the height covering more than half of it =====
const ELEV_SUB = 4;
const fineMap = () => (state.fog && state.fog.elevFine) || null;
function ensureFine() { // first fine stroke on a map painted the old way: split each square into its 16 parts
  if (state.fog.elevFine) return state.fog.elevFine;
  const F = {}; for (const [k, v] of Object.entries(elevMap())) { if (!v) continue; const [x, y] = k.split(',').map(Number); for (let j = 0; j < ELEV_SUB; j++) for (let i = 0; i < ELEV_SUB; i++) F[CK(x * ELEV_SUB + i, y * ELEV_SUB + j)] = v; }
  return state.fog.elevFine = F;
}
function squareFromFine(F, x, y) { // > 50% raised → the commonest raised height; > 50% lowered → the commonest lowered depth; otherwise 0
  const cnt = {}; let up = 0, dn = 0, n = ELEV_SUB * ELEV_SUB;
  for (let j = 0; j < ELEV_SUB; j++) for (let i = 0; i < ELEV_SUB; i++) { const v = num(F[CK(x * ELEV_SUB + i, y * ELEV_SUB + j)]); if (!v) continue; cnt[v] = (cnt[v] || 0) + 1; if (v > 0) up++; else dn++; }
  const pickOf = sgn => Object.entries(cnt).filter(([v]) => Math.sign(+v) === sgn).sort((a, b) => b[1] - a[1] || Math.abs(+b[0]) - Math.abs(+a[0]))[0];
  if (up > n / 2) return +pickOf(1)[0]; if (dn > n / 2) return +pickOf(-1)[0]; return 0;
}
function resyncSquares(keys) { const F = fineMap() || {}, E = state.fog.elev = { ...elevMap() };
  for (const k of keys) { const [x, y] = k.split(',').map(Number), v = squareFromFine(F, x, y); if (v) E[k] = v; else delete E[k]; } }
const elevBrush = { n: 4, round: false }; // brush size in ¼ squares
paintAt = (orig => function (e) {
  if (!boardMode || boardMode.brush !== 'elev') return orig(e);
  const b = toBoard(e), m = state.map, cs = m.cell / ELEV_SUB, fx = (b.x - m.offX) / cs, fy = (b.y - m.offY) / cs, n = Math.max(1, elevBrush.n), { cols, rows } = gridDims();
  const F = state.fog.elevFine = { ...ensureFine() }, touched = new Set(); let changed = false;
  const i0 = Math.round(fx - n / 2), j0 = Math.round(fy - n / 2);
  for (let j = j0; j < j0 + n; j++) for (let i = i0; i < i0 + n; i++) {
    if (i < 0 || j < 0 || i >= cols * ELEV_SUB || j >= rows * ELEV_SUB) continue;
    if (elevBrush.round && n > 2 && Math.hypot(i + .5 - fx, j + .5 - fy) > n / 2) continue;
    const k = CK(i, j); if (elevStroke.has('f' + k)) continue; elevStroke.add('f' + k);
    const cur = num(F[k]), mode = paintErase ? (elevUI.mode === 'raise' ? 'lower' : elevUI.mode === 'lower' ? 'raise' : 'flat') : elevUI.mode;
    const nv = clamp(mode === 'raise' ? cur + 1 : mode === 'lower' ? cur - 1 : mode === 'set' ? num(elevUI.level) : 0, ELEV_MIN, ELEV_MAX);
    if (nv !== cur) { if (nv) F[k] = nv; else delete F[k]; changed = true; touched.add(CK(Math.floor(i / ELEV_SUB), Math.floor(j / ELEV_SUB))); }
  }
  if (changed) { resyncSquares(touched); renderBoard(); }
})(paintAt);
elevSubHTML = (orig => function () { // one dropdown: the exact height to paint (right-drag puts squares back to ground level)
  elevUI.mode = 'set'; if (elevUI.level == null || elevUI.level === '') elevUI.level = 2;
  const sizes = [[1, '¼ sq'], [2, '½ sq'], [4, '1 sq'], [8, '2 sq'], [12, '3 sq'], [20, '5 sq']];
  const lv = []; for (let v = ELEV_MAX; v >= ELEV_MIN; v--) lv.push(v);
  return `<label class="mt-note" style="opacity:1">Paint height</label><select class="mt-sel" data-elevlvl="1" title="The exact height the brush paints">${lv.map(v => `<option value="${v}" ${num(elevUI.level) === v ? 'selected' : ''}>${v > 0 ? '▲ +' + v * ELEV_FT + ' ft' : v < 0 ? '▼ −' + -v * ELEV_FT + ' ft' : '● 0 ft (ground: fixes mistakes)'}</option>`).join('')}</select>
    <select class="mt-sel" data-elevsz="1" title="Brush size (height paints on a ¼-square grid)">${sizes.map(([v, n]) => `<option value="${v}" ${elevBrush.n === v ? 'selected' : ''}>${n} brush</option>`).join('')}</select>
    <button class="mt-btn ${elevBrush.round ? 'on' : ''}" data-act="elevRound" title="Round brush for curved, uneven shapes">${elevBrush.round ? '● Round' : '■ Square'}</button>
    <span class="mt-note">Left-drag paints · right-drag back to ground · a square counts only if more than half of it is raised or lowered</span>${hasElev() || Object.keys(fineMap() || {}).length ? `<button class="mt-btn" data-act="elevClear" title="Flatten the whole map">↺ Flatten all</button>` : ''}`;
})(elevSubHTML);
document.addEventListener('change', e => { const el = e.target; if (el && el.dataset && el.dataset.elevsz != null) { elevBrush.n = num(el.value, 4); renderMapTools(); } });

// Drawing the fine height map (same look as before, at ¼-square detail)
let elevFineSig = '';

// GM view: squares a wall leaves less than half open get a faint red hatch while a wall tool is in use
geomSVG = (orig => function () {
  let g = orig(); const tool = boardMode && [...LINE_KINDS, 'door'].includes(boardMode.kind); if (IS_PLAYER || !(tool || showGeom)) return g;
  const m = state.map, c = m.cell;
  for (const [k, o] of openInfo()) { if (o.open) continue; const [x, y] = k.split(',').map(Number);
    g += `<rect x="${m.offX + x * c}" y="${m.offY + y * c}" width="${c}" height="${c}" fill="rgba(239,68,68,.16)" stroke="rgba(239,68,68,.35)" stroke-dasharray="3 3"><title>Less than half open: nobody can stand here</title></rect>`; }
  return g;
})(geomSVG);

function freeAct(name) {
  if (name === 'elevRound') { elevBrush.round = !elevBrush.round; renderMapTools(); return true; }
  return false;
}


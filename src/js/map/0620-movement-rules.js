/* ---------- Movement rules (Core Rulebook p. 69): walls, windows, closed doors, enemies, Difficult Terrain, planned Steps ---------- */
// Crawlers move through empty squares and allies' squares, never through an enemy. Walls, windows and closed doors block
// movement (windows still let sight and light through). Difficult Terrain costs double; crawlers treat darkness as Difficult.
// Diagonals cost the same as straight moves. Hold Alt while dropping a token to skip the checks (GM override).
let moveWallsMemo = { src: null, sig: '', out: [] };
const moveWalls = () => { // Sight lines block sight and light only (v.0086: reused until the walls change)
  // v.0473 (smoothness): a quick number fingerprint of every wall (ends and open/closed state) instead of turning all the walls
  // into text on every call; pathfinding asks hundreds of times per move
  const src = state.walls || []; let h = src.length;
  for (const w of src) { for (let i = 0; i < 4; i++) h = (h * 31 + Math.round(num(w[i]) * 64)) | 0; const k = String(w[4] || ''); for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) | 0; }
  const sig = h;
  if (moveWallsMemo.src !== src || moveWallsMemo.sig !== sig) moveWallsMemo = { src, sig, out: src.filter(w => w[4] !== 'open' && w[4] !== 'sight') };
  return moveWallsMemo.out; };
const difficultSet = () => new Set([...((state.fog && state.fog.difficult) || []), ...waterRoughKeys()]);
const isEnemy = (a, b) => b !== a && !b.dead && inScene(b) && (a.kind === 'crawler' ? b.kind === 'mob' && !b.mindControl : b.kind === 'crawler');
function findPath(t, from, to, limit) { // limit (ft): return every reachable square and its cost instead of one path
  const s = Math.max(1, num(t.size, 1)), { cols, rows } = gridDims(), walls = moveWalls(), rough = difficultSet();
  const darkRough = !GAME /* v.0579: not in the game, where the outline on the floor has to be exact */ && t.kind === 'crawler' && !seesInDark(t) && state.mode === 'combat' && ambientLight() !== 'bright';
  if (!t.__proxy && typeof swarmSqueezes === 'function' && swarmSqueezes(t)) return swarmFindPath(t, from, to, limit); // v.0241: swarms flow through gaps and crawlers
  const pass = o => (t.passCrawlers && o.kind === 'crawler') || (GAME && o.kind === 'pet' && t.kind === 'crawler') /* v.0622: your own minions never block a doorway */; // v.0241: a flowing swarm moves through crawlers' squares
  const PM = propMap(), up = (x, y) => PM && PM.get(CK(x, y)) > 0 ? 1 : 0; // v.0570: solid and climbable props (1597; the game only)
  const enemyCells = new Set(); state.tokens.filter(o => isEnemy(t, o) && !pass(o)).forEach(o => { for (let y = 0; y < o.size; y++) for (let x = 0; x < o.size; x++) enemyCells.add(CK(o.x + x, o.y + y)); });
  if (tokensBlock()) state.tokens.filter(o => o !== t && o.id !== t.id && !o.dead && inScene(o) && o.x != null && !pass(o)).forEach(o => { for (let y = 0; y < o.size; y++) for (let x = 0; x < o.size; x++) enemyCells.add(CK(Math.round(o.x) + x, Math.round(o.y) + y)); }); // house rule: nobody walks through anybody
  const edgeMemo = new Map(), edgeCut = (x, y, h) => { const k = x + ',' + y + (h ? 'h' : 'v'); let v = edgeMemo.get(k); if (v === undefined) { v = h ? anyCross(walls, x + .5, y + .5, x + 1.5, y + .5) : anyCross(walls, x + .5, y + .5, x + .5, y + 1.5); edgeMemo.set(k, v); } return v; };
  const whole = (x, y) => { for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { if (i < s - 1 && edgeCut(x + i, y + j, true)) return false; if (j < s - 1 && edgeCut(x + i, y + j, false)) return false; } return true; }; // v.0241: a big token can't straddle a wall (no 2×2 through a 5 ft door)
  const fits = (x, y) => { if (x < 0 || y < 0 || x + s > cols || y + s > rows) return false; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const k = CK(x + i, y + j), o = OI.get(k); if (enemyCells.has(k) || (o && !o.open) || (PM && PM.get(k) === 'x')) return false; } return s === 1 || whole(x, y); }; // a square must be at least half open
  const dark = darkRough ? darkSquares() : null;
  const costIn = (x, y) => { for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const k = CK(x + i, y + j); if (rough.has(k) || (darkRough && dark(x + i, y + j))) return 10; } return 5; };
  const key = (x, y) => y * cols + x, sx = Math.round(from.x), sy = Math.round(from.y), tx = to ? Math.round(to.x) : -1, ty = to ? Math.round(to.y) : -1;
  const OI = openInfo(), J = wallJoints(), elevOn = hasElev() && !freeClimber(t); // read once per search, not once per step
  const repA = (x, y) => { const o = OI.get(CK(x, y)); return o ? [o.rx, o.ry] : [x + .5, y + .5]; };
  const hMax = (x, y) => { let v = -Infinity; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) v = Math.max(v, elevAt(x + i, y + j)); return v; };
  const climb = (ax, ay, bx, by) => elevOn ? Math.abs(hMax(bx, by) - hMax(ax, ay)) * ELEV_FT : 0;
  if (t.__fitsAt) return fits(Math.round(from.x), Math.round(from.y)); // v.0241: can this token stand here?
  const manh = moveMetric() === 'manhattan', field = limit != null;
  if (!field && sx === tx && sy === ty) return { cost: 0, path: [{ x: sx, y: sy }], rough: false };
  if (!field && !fits(tx, ty)) return null;
  const dist = new Map([[key(sx, sy), 0]]), prev = new Map(), open = [[0, sx, sy]], R = field ? Math.ceil(limit / 5) + 1 : Math.max(Math.abs(tx - sx), Math.abs(ty - sy)) + 30;
  const heap = open, push = e => { heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  while (heap.length) {
    const [d, x, y] = pop(); if (d > (dist.get(key(x, y)) ?? Infinity)) continue;
    if (!field && x === tx && y === ty) break;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const nx = x + dx, ny = y + dy;
      if (Math.abs(nx - sx) > R || Math.abs(ny - sy) > R || !fits(nx, ny)) continue;
      if (dx && dy && !fits(x + dx, y) && !fits(x, y + dy)) continue; // no slipping diagonally between two blockers
      const ax = x + s / 2, ay = y + s / 2, bx = nx + s / 2, by = ny + s / 2, [ra, rb] = s === 1 ? [repA(x, y), repA(nx, ny)] : [[ax, ay], [bx, by]];
      if (anyCross(walls, ra[0], ra[1], rb[0], rb[1])) continue; // from the open part of one square to the open part of the next
      if (dx && dy && J.some(([jx, jy]) => segPtDist(ra[0], ra[1], rb[0], rb[1], jx, jy) < .03)) continue; // no slipping diagonally through the point where two walls meet
      if (dx && dy && (anyCross(walls, ax, ay, x + dx + s / 2, ay) && anyCross(walls, ax, ay, ax, y + dy + s / 2))) continue; // no squeezing through a wall corner
      const nd = d + costIn(nx, ny) * (dx && dy && manh ? 2 : 1) + climb(x, y, nx, ny) + (up(nx, ny) > up(x, y) ? 5 : 0), k = key(nx, ny);
      if (field && nd > limit) continue;
      if (nd < (dist.get(k) ?? Infinity)) { dist.set(k, nd); prev.set(k, key(x, y)); push([nd, nx, ny]); }
    }
  }
  if (field) { const out = new Map(); for (const [k, v] of dist) out.set(CK(k % cols, Math.floor(k / cols)), v); return out; }
  const end = key(tx, ty); if (!dist.has(end)) return null;
  const path = []; let k = end; while (k !== undefined) { path.unshift({ x: k % cols, y: Math.floor(k / cols) }); k = prev.get(k); }
  const straight = gridFt(tx - sx, ty - sy);
  return { cost: dist.get(end), path, rough: dist.get(end) > straight };
}
let jointMemo = { key: '', pts: [] };
function wallJoints() { // points where two or more movement-blocking lines meet (corners of rooms and shapes)
  const ws = moveWalls(), key = JSON.stringify(ws); if (jointMemo.key === key) return jointMemo.pts;
  const cnt = new Map(); for (const w of ws) for (const [x, y] of [[w[0], w[1]], [w[2], w[3]]]) { const k = `${Math.round(x * 100)},${Math.round(y * 100)}`; cnt.set(k, (cnt.get(k) || 0) + 1); }
  const pts = [...cnt].filter(([, n]) => n >= 2).map(([k]) => k.split(',').map(v => +v / 100)); jointMemo = { key, pts }; return pts;
}
function segPtDist(ax, ay, bx, by, px, py) { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)); return Math.hypot(px - ax - t * dx, py - ay - t * dy); }
let darkMemo = { key: '', map: null };
function darkSquares() { // is a square dark? remembered until lights, walls, height or the map's light change
  const key = JSON.stringify([state.lights, state.walls, state.fog && state.fog.elev, ambientLight(), state.mode]);
  if (darkMemo.key !== key) darkMemo = { key, map: new Map() };
  const M = darkMemo.map; return (x, y) => { const k = y * 4096 + x; let v = M.get(k); if (v === undefined) { v = lightLevelAt(x + .5, y + .5) === 'dark'; M.set(k, v); } return v; };
}
function tokensBlock() { return !!(state && state.tokensBlock === true); } // optional house rule: nobody passes through anybody (default is the book: allies yes, enemies no)
const occupiedBy = (t, x, y) => state.tokens.find(o => o !== t && !o.dead && inScene(o) && x < o.x + o.size && x + t.size > o.x && y < o.y + o.size && y + t.size > o.y);
const crawlerReach = t => num(t.move, 20) + 10;
const moveMetric = () => (state && state.moveMetric) || 'manhattan'; // house rule: 'manhattan' (no diagonal shortcut) or 'book' (diagonals 5 ft, p. 69)
const gridFt = (dx, dy) => (moveMetric() === 'book' ? Math.max(Math.abs(dx), Math.abs(dy)) : Math.abs(dx) + Math.abs(dy)) * 5; // one Move Action plus its 10 ft Step

// A dropped token in combat: check the path. In Step 2 (React) a crawler's drag plans a 10 ft Step instead of moving.
function moveRules(t, d, alt) {
  if (state.mode !== 'combat' || alt) return true;
  const to = { x: Math.round(t.x), y: Math.round(t.y) }, from = { x: Math.round(d.start.x), y: Math.round(d.start.y) };
  if (to.x === from.x && to.y === from.y) return true;
  const back = () => { t.x = d.start.x; t.y = d.start.y; };
  const o = occupiedBy(t, to.x, to.y);
  if (o && isEnemy(t, o)) { back(); toast(`${t.name} can't end on ${o.name}'s square.`); return false; }
  if (o) { back(); toast(`That square is taken by ${o.name}. ${tokensBlock() ? 'Nobody can stop on a taken square.' : 'Crawlers can pass through allies but can\'t stop there.'}`); return false; }
  const p = findPath(t, from, to);
  if (!p) { back(); toast(`${t.name} has no way there: walls, windows, closed doors${tokensBlock() ? ', crawlers or mobs' : ' or enemies'} are in the way. (Hold Alt to place anyway.)`); return false; }
  const c = state.combat;
  if (t.kind === 'crawler' && c.active && c.round > 0 && c.step === 1) { // Step 2: plan a Step, it happens after the Mobs resolve
    back();
    if (p.cost > 10) { toast(`A Step is 10 ft (that's ${p.cost} ft${p.rough ? ' with Difficult Terrain' : ''}).`); return false; }
    t.planStep = to; log(`${t.name} plans a 10 ft Step: it happens after the Mob attacks resolve.`); return true;
  }
  t.lastMove = { ft: p.cost, rough: p.rough };
  if (c.active && t.kind === 'crawler' && !moveActCounts(t)) log(`${t.name} moves ${p.cost} ft${p.rough ? ' (Difficult Terrain doubles the cost)' : ''}${p.cost > crawlerReach(t) ? ` — more than one Move + Step (${crawlerReach(t)} ft)` : ''}.`);
  return true;
}
function applyPlannedSteps() { // after Step 3: planned Steps happen (stepping out of an area didn't escape it)
  for (const t of state.tokens) {
    if (!t.planStep) continue; const to = t.planStep; delete t.planStep;
    if (t.dead || t.dying != null) continue;
    const p = findPath(t, t, to);
    if (!p || p.cost > 10 || occupiedBy(t, to.x, to.y)) { log(`${t.name}'s planned Step is blocked now.`); continue; }
    t.x = to.x; t.y = to.y; log(`${t.name} takes their planned Step.`);
  }
}
nextStep = (orig => function () { const was = state.combat.step; orig(); if (was === 2 && state.combat.step === 3) applyPlannedSteps(); })(nextStep);
cleanUp = (orig => function () { orig(); state.tokens.forEach(t => { delete t.planStep; }); })(cleanUp);
function mobMoveOK(mob, d, p) { // a declared Mob move needs a path too
  const ds = declsOf(mob.id); let from = { x: mob.x, y: mob.y }; for (const x of ds) { if (x.id === d.id) break; if (x.moveTo) from = { ...x.moveTo }; }
  const path = findPath(mob, from, p);
  if (!path) { toast(`${mob.name} has no way there: walls, windows, closed doors or crawlers are in the way.`); return false; }
  d.moveFt = path.cost; return true;
}

// Drawing: Difficult Terrain hatching (under tokens), the path while dragging, and planned Step ghosts
let terrainSig = '';
function renderMoveLayers() {
  const tokensEl = $('#tokens'); if (!tokensEl) return;
  let tc = $('#terrainLayer'); if (!tc) { tc = document.createElement('canvas'); tc.id = 'terrainLayer'; ($('#darkLayer') || tokensEl).before(tc); }
  let mc = $('#moveLayer'); if (!mc) { mc = document.createElement('canvas'); mc.id = 'moveLayer'; tokensEl.before(mc); }
  const m = state.map, W = boardW(), H = boardH(), c = m.cell;
  for (const cv of [tc, mc]) if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; terrainSig = ''; }
  const sig = JSON.stringify([state.fog && state.fog.difficult, m.cell, m.offX, m.offY, W, H]);
  if (sig !== terrainSig) {
    terrainSig = sig; const x2 = tc.getContext('2d'); x2.clearRect(0, 0, W, H);
    for (const k of (state.fog && state.fog.difficult) || []) {
      const [x, y] = k.split(',').map(Number), px = m.offX + x * c, py = m.offY + y * c;
      x2.fillStyle = 'rgba(146,104,52,.22)'; x2.fillRect(px, py, c, c);
      x2.save(); x2.beginPath(); x2.rect(px, py, c, c); x2.clip(); x2.strokeStyle = 'rgba(214,164,96,.55)'; x2.lineWidth = Math.max(1, c / 22);
      for (let i = -c; i < c; i += c / 4) { x2.beginPath(); x2.moveTo(px + i, py + c); x2.lineTo(px + i + c, py); x2.stroke(); }
      x2.restore();
    }
  }
  const g = mc.getContext('2d'); g.clearRect(0, 0, W, H);
  const ctr = (x, y, s) => [m.offX + (x + s / 2) * c, m.offY + (y + s / 2) * c];
  // planned Steps
  for (const t of state.tokens) if (t.planStep && inScene(t) && !(IS_PLAYER && t.hidden)) {
    const [ax, ay] = ctr(t.x, t.y, t.size), [bx, by] = ctr(t.planStep.x, t.planStep.y, t.size);
    g.save(); g.setLineDash([6, 5]); g.strokeStyle = 'rgba(56,189,248,.9)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    g.setLineDash([]); g.globalAlpha = .45; g.fillStyle = t.color || '#38bdf8'; g.beginPath(); g.arc(bx, by, c * t.size * .4, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1; g.font = `bold ${Math.max(10, c * .22)}px Inter, sans-serif`; g.fillStyle = '#e0f2fe'; g.textAlign = 'center'; g.fillText('Step', bx, by - c * t.size * .45); g.restore();
  }
  // the path under a token being dragged (combat only)
  let dg = null; try { dg = drag; } catch (e) {}
  // v.0113 (bug note): any token being dragged shows a line back to where it started and the square it will snap to
  if ((!IS_PLAYER || (dg && dg.deck)) && dg && dg.moved && (dg.id || dg.partyTok)) {
    const t = dg.partyTok ? { x: state.party.x, y: state.party.y, size: 1 } : tok(dg.id);
    if (t) { const sz = t.size || 1, [x0, y0] = ctr(dg.start.x, dg.start.y, sz), [x1, y1] = ctr(t.x, t.y, sz), sx = Math.round(t.x), sy = Math.round(t.y);
      g.save(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2; g.setLineDash([]); g.beginPath(); g.arc(x0, y0, 4, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.7)'; g.fill();
      // v.0129 (bug note): no line to the token under the pointer; the dotted path from the start to the square it'll drop into stays
      g.setLineDash([5, 4]); g.strokeStyle = 'rgba(255,255,255,.8)'; g.strokeRect(m.offX + sx * c + 1, m.offY + sy * c + 1, sz * c - 2, sz * c - 2);
      g.globalAlpha = .25; g.beginPath(); g.arc(m.offX + (dg.start.x + sz / 2) * c, m.offY + (dg.start.y + sz / 2) * c, sz * c * .42, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill(); g.restore(); }
  }
  if ((!IS_PLAYER || (dg && dg.deck)) && dg && dg.id && dg.moved && state.mode === 'combat') { const drag = dg;
    const t = tok(drag.id); if (!t) return;
    const to = { x: Math.round(t.x), y: Math.round(t.y) }, p = findPath(t, { x: Math.round(drag.start.x), y: Math.round(drag.start.y) }, to), react = state.combat.active && state.combat.step === 1 && t.kind === 'crawler';
    const bad = !p || (react && p.cost > 10), col = bad ? 'rgba(248,113,113,.95)' : p.rough ? 'rgba(251,191,36,.95)' : 'rgba(52,211,153,.95)';
    g.save(); g.strokeStyle = col; g.lineWidth = 3; g.setLineDash([2, 6]); g.lineCap = 'round';
    { const [x0, y0] = ctr(drag.start.x, drag.start.y, t.size), [x1, y1] = ctr(to.x, to.y, t.size); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
    const [lx, ly] = ctr(to.x, to.y, t.size), label = !p ? 'blocked' : `${p.cost} ft${p.rough ? ' (rough)' : ''}${react ? (p.cost > 10 ? ' · too far for a Step' : ' · Step') : ''}`;
    g.setLineDash([]); g.font = 'bold 12px "JetBrains Mono", monospace'; const w = g.measureText(label).width + 12;
    g.fillStyle = 'rgba(7,9,14,.88)'; g.beginPath(); g.roundRect(lx - w / 2, ly - c * t.size * .5 - 24, w, 18, 5); g.fill(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, lx, ly - c * t.size * .5 - 15); g.restore();
  }
}


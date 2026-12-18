/* ---------- Exploration: fog, light, saferooms, rests ---------- */
const CK = (x, y) => x + ',' + y;
function gridDims() { const m = state.map; return { cols: Math.max(1, Math.floor((boardW() - m.offX) / m.cell)), rows: Math.max(1, Math.floor((boardH() - m.offY) / m.cell)) }; }
const exploringParty = () => state.mode === 'explore' && !state.combat.active;
// Each mode has its own map. Crawlers live on the combat map (their x/y); in Explore they travel as the party token.
const sceneOf = t => t.kind === 'crawler' ? 'combat' : (t.scene || 'combat');
const inScene = t => sceneOf(t) === state.mode;
const SCENE_KEYS = ['map', 'fog', 'safe', 'drops', 'walls', 'lights', 'props', 'objects'];
let mapImages = {}, sceneSwitched = false, clearedMap = {}; // v.0058: clearedMap keeps a removed map image so Undo can restore it
const mapKey = mode => mode === 'explore' ? KEY_MAP + '.explore' : KEY_MAP;
function loadMapFor(mode) { try { return localStorage.getItem(mapKey(mode)) || null; } catch (e) { return null; } }
function freshScene(mode) { return mode === 'explore' ? { map: { ...EXPLORE_MAP }, fog: { on: false, radius: 8, explored: [] }, safe: [], drops: [], walls: [], lights: [], props: [], objects: [] } : { map: { ...COMBAT_MAP }, fog: { on: false, radius: 4, explored: [] }, safe: [], drops: [], walls: [], lights: [], props: [], objects: [] }; }
function swapScene(to) {
  const from = state.mode; if (from === to) return;
  state.scenes[from] = JSON.parse(JSON.stringify(Object.fromEntries(SCENE_KEYS.map(k => [k, state[k]]))));
  mapImages[from] = mapImage;
  const nx = { ...freshScene(to), ...(state.scenes[to] || {}) }; SCENE_KEYS.forEach(k => { state[k] = nx[k]; }); delete state.scenes[to];
  state.mode = to; mapImage = mapImages[to] !== undefined ? mapImages[to] : loadMapFor(to);
  state.sel.attacker = null; state.sel.target = null; boardMode = null; sceneSwitched = true;
}
const livingCrawlers = () => state.tokens.filter(t => t.kind === 'crawler' && !t.dead);
function gatherParty() { // the crawlers fold into one token where they stand
  const cr = livingCrawlers(); if (!cr.length) return;
  state.party.x = Math.round(cr.reduce((a, t) => a + t.x, 0) / cr.length); state.party.y = Math.round(cr.reduce((a, t) => a + t.y, 0) / cr.length); state.party.set = true;
}
function deployParty() { // combat: crawlers step out around the party token
  if (!state.party.set) return;
  const taken = new Set(state.tokens.filter(t => t.kind === 'mob').flatMap(tokenCells)), { cols, rows } = gridDims(), spots = [];
  for (let r = 0; r < 6 && spots.length < 40; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const x = state.party.x + dx, y = state.party.y + dy; if (x < 0 || y < 0 || x >= cols || y >= rows || taken.has(CK(x, y))) continue; spots.push({ x, y });
  }
  livingCrawlers().forEach((t, i) => { const p = spots[i] || spots[spots.length - 1]; if (p) { t.x = p.x; t.y = p.y; } });
}
const partyInSaferoom = () => new Set(state.safe).has(CK(state.party.x, state.party.y));
const orient = (ax, ay, bx, by, cx, cy) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
function crosses(ax, ay, bx, by, w) { // does the sight line A→B cross wall w? (touching a wall end counts)
  const [cx, cy, dx, dy] = w;
  if (Math.max(ax, bx) < Math.min(cx, dx) || Math.min(ax, bx) > Math.max(cx, dx) || Math.max(ay, by) < Math.min(cy, dy) || Math.min(ay, by) > Math.max(cy, dy)) return false;
  const d1 = orient(cx, cy, dx, dy, ax, ay), d2 = orient(cx, cy, dx, dy, bx, by), d3 = orient(ax, ay, bx, by, cx, cy), d4 = orient(ax, ay, bx, by, dx, dy);
  return d1 * d2 <= 0 && d3 * d4 < 0 && !(d1 === 0 && d2 === 0);
}
const LINE_KINDS = ['wall', 'window', 'sight', 'move'], LINE_COL = { wall: '#ff6b3d', window: '#7dd3fc', sight: '#fbbf24', move: '#c084fc' };
let sightWallsMemo = { src: null, sig: '', out: [] };
const sightWalls = () => { // windows and Move lines block movement only. v.0086: the same array comes back until the walls change, so its index is reused
  const src = state.walls || [], sig = src.length + '|' + JSON.stringify(src);
  if (sightWallsMemo.src !== src || sightWallsMemo.sig !== sig) sightWallsMemo = { src, sig, out: src.filter(w => w[4] !== 'open' && w[4] !== 'window' && w[4] !== 'move') };
  return sightWallsMemo.out; };
// v.0086: a wall index. Each wall is filed under every square its box touches (plus a 1-square margin); a line only tests the walls
// filed under the squares it passes through, instead of every wall on the map. Same answer as walls.some(crosses), far fewer tests.
const WALL_IDX = new WeakMap();
function wallIndex(walls) {
  let ix = WALL_IDX.get(walls); if (ix && ix.n === walls.length) return ix;
  const b = new Map();
  walls.forEach((w, i) => { const x0 = Math.floor(Math.min(w[0], w[2])) - 1, x1 = Math.floor(Math.max(w[0], w[2])) + 1, y0 = Math.floor(Math.min(w[1], w[3])) - 1, y1 = Math.floor(Math.max(w[1], w[3])) + 1;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = x * 100003 + y; let a = b.get(k); if (!a) b.set(k, a = []); a.push(i); } });
  ix = { n: walls.length, b, stamp: new Uint32Array(walls.length), gen: 0 }; WALL_IDX.set(walls, ix); return ix;
}
/* v.0437 (GM report: Alyssa saw through a closed door, a diagonal line of squares lit up): a sight line passing exactly
   through the point where two walls meet (say a door and the wall it sits in) touched both only at their ends, and touching an
   end didn't count, so it slipped through the joint. Now a line that passes through a wall end is blocked when walls leave
   that point on both sides of the line (it really passes between them); grazing a lone wall end (a doorway's edge, a pillar's
   corner) still sees past it. */
function wallTouch(ax, ay, bx, by, w, V) { // 1 = crosses; else notes a wall end on the line and which side the wall goes
  const [cx, cy, dx, dy] = w;
  if (Math.max(ax, bx) < Math.min(cx, dx) || Math.min(ax, bx) > Math.max(cx, dx) || Math.max(ay, by) < Math.min(cy, dy) || Math.min(ay, by) > Math.max(cy, dy)) return 0;
  const d1 = orient(cx, cy, dx, dy, ax, ay), d2 = orient(cx, cy, dx, dy, bx, by), d3 = orient(ax, ay, bx, by, cx, cy), d4 = orient(ax, ay, bx, by, dx, dy);
  if ((d1 === 0 && d2 === 0) || d1 * d2 > 0) return 0;
  if (d3 * d4 < 0) return 1;
  const note = (px, py, side) => { if (!side) return 0; const k = px + ',' + py, b = (V.get(k) || 0) | (side > 0 ? 1 : 2); V.set(k, b); return b === 3 ? 1 : 0; };
  if (d3 === 0 && d4 !== 0) return note(cx, cy, d4);
  if (d4 === 0 && d3 !== 0) return note(dx, dy, d3);
  return 0;
}
function anyCross(walls, ax, ay, bx, by) { // does the line A→B cross any of these walls?
  const n = walls.length; if (!n) return false; const V = new Map(), crosses = (ax, ay, bx, by, w) => wallTouch(ax, ay, bx, by, w, V) === 1;
  if (n < 24) { for (let i = 0; i < n; i++) if (crosses(ax, ay, bx, by, walls[i])) return true; return false; }
  const ix = wallIndex(walls), st = ix.stamp, g = ++ix.gen; if (g === 0xffffffff) { st.fill(0); ix.gen = 1; }
  const gen = ix.gen, test = (cx, cy) => { const a = ix.b.get(cx * 100003 + cy); if (!a) return false;
    for (let j = 0; j < a.length; j++) { const i = a[j]; if (st[i] === gen) continue; st[i] = gen; if (crosses(ax, ay, bx, by, walls[i])) return true; } return false; };
  let x = Math.floor(ax), y = Math.floor(ay); const ex = Math.floor(bx), ey = Math.floor(by), dx = bx - ax, dy = by - ay, sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
  const tdx = dx ? Math.abs(1 / dx) : Infinity, tdy = dy ? Math.abs(1 / dy) : Infinity;
  let tx = dx ? ((dx > 0 ? x + 1 - ax : ax - x) * tdx) : Infinity, ty = dy ? ((dy > 0 ? y + 1 - ay : ay - y) * tdy) : Infinity;
  if (test(x, y)) return true;
  for (let guard = 0; (x !== ex || y !== ey) && guard < 4096; guard++) {
    if (tx < ty) { x += sx; tx += tdx; } else { y += sy; ty += tdy; }
    if (test(x, y)) return true;
    if (tx > 1 && ty > 1) break;
  }
  return test(ex, ey);
}
const clearSight = (ax, ay, bx, by, walls) => !anyCross(walls, ax, ay, bx, by);
let lightMemo = { key: '', set: null };
function lightLitCells() { // squares lit by placed light sources (light can't pass walls)
  const key = JSON.stringify([state.lights, state.walls, state.mode, state.fog && state.fog.elev]); if (lightMemo.key === key) return lightMemo.set;
  const set = new Set(), walls = sightWalls(), { cols, rows } = gridDims();
  for (const L of state.lights || []) {
    const r = num(L.r, 4);
    for (let y = Math.max(0, Math.floor(L.y - r)); y <= Math.min(rows - 1, Math.ceil(L.y + r)); y++) for (let x = Math.max(0, Math.floor(L.x - r)); x <= Math.min(cols - 1, Math.ceil(L.x + r)); x++)
      if (Math.hypot(x + .5 - L.x, y + .5 - L.y) <= r && clearSight(L.x, L.y, x + .5, y + .5, walls) && !elevBlockZ(L.x, L.y, lightZ(L), x + .5, y + .5, elevAt(x, y) + .05)) set.add(CK(x, y));
  }
  lightMemo = { key, set }; return set;
}
let litMemo = { key: '', set: null }; // v.0047: explore sight is reused until something it depends on changes (it's asked for several times per change)
function litCells() { // what the crawlers can see: their own light radius, plus lit squares, never through walls
  const r = num(state.fog && state.fog.radius, 4), { cols, rows } = gridDims(), VIEW = 40;
  const viewers = exploringParty() && state.party.set ? [{ x: state.party.x + .5, y: state.party.y + .5, s: .5, h: elevAt(state.party.x, state.party.y) }]
    : state.tokens.filter(t => t.kind === 'crawler' && !t.dead).map(t => ({ x: t.x + t.size / 2, y: t.y + t.size / 2, s: t.size / 2, h: elevOf(t) }));
  const key = JSON.stringify([state.mode, exploringParty(), viewers, state.walls, state.lights, state.fog && state.fog.elev, r, cols, rows]);
  if (litMemo.key === key) return litMemo.set;
  const walls = sightWalls(), lit = lightLitCells(), set = new Set();
  litMemo = { key, set };
  for (const v of viewers) {
    const R = lit.size ? VIEW : r + v.s;
    for (let y = Math.max(0, Math.floor(v.y - R)); y <= Math.min(rows - 1, Math.ceil(v.y + R)); y++) for (let x = Math.max(0, Math.floor(v.x - R)); x <= Math.min(cols - 1, Math.ceil(v.x + R)); x++) {
      const k = CK(x, y); if (set.has(k)) continue;
      const dist = Math.hypot(x + .5 - v.x, y + .5 - v.y);
      if (dist > r + v.s && !lit.has(k)) continue;
      if ((!walls.length || clearSight(v.x, v.y, x + .5, y + .5, walls)) && !elevBlockZ(v.x, v.y, (v.h || 0) + 1, x + .5, y + .5, elevAt(x, y) + .05)) set.add(k);
    }
  }
  return set;
}
const tokenCells = t => { const out = []; for (let y = 0; y < t.size; y++) for (let x = 0; x < t.size; x++) out.push(CK(Math.round(t.x) + x, Math.round(t.y) + y)); return out; };
function inSaferoom(t) { if (exploringParty() && state.party.set) return partyInSaferoom(); const s = new Set(state.safe); return tokenCells(t).some(k => s.has(k)); }
function rest(kind) { // p. 93–96: short 2 h, long 8 h, full day 30 h — only inside a saferoom
  const who = state.tokens.filter(t => t.kind === 'crawler' && !t.dead && inSaferoom(t));
  if (!who.length) { toast('Move crawlers into a saferoom to rest.'); return false; }
  const hrs = kind === 'short' ? 2 : kind === 'long' ? 8 : 30;
  for (const t of who) {
    if (kind === 'short') { t.hb = Math.min(t.hbSlots, t.hb + 5); t.mp = Math.min(mpMax(t), t.mp + Math.floor(mpMax(t) / 2)); t.debuffs = t.debuffs.filter(d => d.name !== 'Minor Injury'); }
    else {
      t.hb = t.hbSlots; t.mp = mpMax(t);
      const clear = ['Minor Injury', 'Major Injury', 'Long-Term Minor Injury', 'Fatigued', ...(kind === 'day' ? ['Long-Term Major Injury'] : [])];
      t.debuffs = t.debuffs.filter(d => !clear.includes(d.name));
    }
    if (t.dying != null && t.hb > 0) t.dying = null;
  }
  const label = kind === 'short' ? 'Short rest' : kind === 'long' ? 'Long rest' : 'Full day of rest';
  passTime(hrs * 3600, `${label} in the saferoom: ${who.map(t => t.name).join(', ')}`, { mend: false }); // v.0049: a rest heals by its own rule, so no Mending on top
  celebrate(label.toUpperCase(), [`+${hrs} hours · ${who.map(t => t.name).join(' · ')}`, kind === 'short' ? '+5 Health Bar slots · half Mana back' : 'Full Health Bar and Mana'], '#44c7e8');
}
function renderFog() {
  const cv = $('#fog'), f = state.fog, m = state.map;
  if (!f || !f.on) { cv.style.display = 'none'; return; }
  /* v.0437 (GM report: crawlers couldn't see the door): the fog was one pixel per square, stretched and blurred, so the edge of
     what a crawler sees faded out across the whole border square and the walls and doors that sit on that border were half
     fogged. It's now drawn at 8 pixels per square with crisp edges, and sight reaches a quarter square past the edge of every
     square a crawler sees (into the next square, across a wall too), so the wall tops and doors on the border show in full. */
  const { cols, rows } = gridDims(), S = 8, R = 2; cv.style.display = 'block';
  if (cv.width !== cols * S) cv.width = cols * S; if (cv.height !== rows * S) cv.height = rows * S;
  Object.assign(cv.style, { left: m.offX + 'px', top: m.offY + 'px', width: cols * m.cell + 'px', height: rows * m.cell + 'px' });
  const ctx = cv.getContext('2d'), W = cols * S, img = ctx.createImageData(W, rows * S), ex = new Set(f.explored), lit = litCells();
  const A = IS_PLAYER ? [255, 175, 0] : [150, 80, 0]; // unexplored, explored but dark, lit
  const L = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && lit.has(CK(x, y));
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const k = CK(x, y), a = lit.has(k) ? A[2] : ex.has(k) ? A[1] : A[0];
    const nl = a !== A[2] && L(x - 1, y), nr = a !== A[2] && L(x + 1, y), nu = a !== A[2] && L(x, y - 1), nd = a !== A[2] && L(x, y + 1);
    const c1 = a !== A[2] && L(x - 1, y - 1), c2 = a !== A[2] && L(x + 1, y - 1), c3 = a !== A[2] && L(x - 1, y + 1), c4 = a !== A[2] && L(x + 1, y + 1);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const near = (nl && i < R) || (nr && i >= S - R) || (nu && j < R) || (nd && j >= S - R) || (c1 && i < R && j < R) || (c2 && i >= S - R && j < R) || (c3 && i < R && j >= S - R) || (c4 && i >= S - R && j >= S - R);
      const p = ((y * S + j) * W + x * S + i) * 4; img.data[p] = 8; img.data[p + 1] = 7; img.data[p + 2] = 16; img.data[p + 3] = near ? A[2] : a;
    }
  }
  ctx.putImageData(img, 0, 0);
}
let showGeom = true, wallAnchor = null;
const LIGHT_PRESETS = [['#ffb057', 'Torch'], ['#ff8a3d', 'Fire'], ['#e6f0f0', 'Pale'], ['#46d9d2', 'Blue-green'], ['#5dffb0', 'Green magic'], ['#b07bff', 'Purple magic']];
let lightPreset = { r: 4, color: '#ffb057' };
// v.0260 (GM request): how far a light's glow reaches before walls, closed doors and sight lines stop it (windows let it through):
// rays from the light, cut at the first wall, as a polygon in squares. Same walls as the light rules (lightLevelAt).
let lightReachMemo = new Map();
function lightReach(L, R) {
  const walls = sightWalls(), key = `${L.x},${L.y},${R}|${walls.length}|${JSON.stringify(walls)}`; if (lightReachMemo.has(key)) return lightReachMemo.get(key);
  if (lightReachMemo.size > 200) lightReachMemo = new Map();
  const ox = num(L.x), oy = num(L.y), near = walls.filter(w => Math.min(Math.hypot(w[0] - ox, w[1] - oy), Math.hypot(w[2] - ox, w[3] - oy), segPtDist(w[0], w[1], w[2], w[3], ox, oy)) <= R + .01);
  const angs = []; for (let i = 0; i < 120; i++) angs.push(i / 120 * Math.PI * 2);
  for (const w of near) for (const [x, y] of [[w[0], w[1]], [w[2], w[3]]]) { const a = Math.atan2(y - oy, x - ox); angs.push(a - 1e-4, a, a + 1e-4); }
  angs.sort((a, b) => a - b);
  const pts = angs.map(a => { const dx = Math.cos(a), dy = Math.sin(a); let t = R;
    for (const w of near) { const ex = w[2] - w[0], ey = w[3] - w[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue;
      const qx = w[0] - ox, qy = w[1] - oy, tt = (qx * ey - qy * ex) / den, u = (qx * dy - qy * dx) / den; if (tt > 1e-6 && u >= -1e-6 && u <= 1 + 1e-6 && tt < t) t = tt; }
    return [ox + dx * t, oy + dy * t]; });
  lightReachMemo.set(key, pts); return pts;
}
/* ---------- v.0432 (GM report: crawlers saw light effects in places they have no line of sight to) ----------
   The light glow used to sit in #overlay, which is drawn above the fog, so a torch's glow showed through unexplored fog.
   The glow now has its own layer (#glowLayer) placed under the fog canvas, so fog hides it like everything else on the map. */
/* v.0458 (GM pick: light by square): the warm glow follows the same per-square rules light as the darkness (lightGrid, 0610):
   bright squares get a warm tint in their light's colour, dim ones a fainter one, stretched smoothly so it blends over about
   half a square. No more circles cut by walls (they made hard cones). Players only get glow where a crawler sees right now. */
let GLOW = { sig: '', url: '' };
function lightGlowSVG() {
  const m = state.map, c = m.cell; if (!(state.lights || []).length || typeof lightGrid !== 'function') return '';
  const G = lightGrid(), { cols, rows } = G; let seen = null;
  if (IS_PLAYER && state.fog && state.fog.on) { try { seen = litCells(); } catch (e) {} }
  const sig = JSON.stringify([LGRID.sig, seen ? [...seen].sort() : 0]);
  if (GLOW.sig !== sig) {
    const cv = document.createElement('canvas'); cv.width = cols; cv.height = rows; const g = cv.getContext('2d'), img = g.createImageData(cols, rows), d = img.data;
    for (let i = 0; i < cols * rows; i++) { const lv = G.lv[i], col = G.col[i]; if (!col || !lv) continue; const x = i % cols, y = (i / cols) | 0; if (seen && !seen.has(CK(x, y))) continue;
      const h = String(col).replace('#', ''), n = parseInt(h.length === 3 ? h.split('').map(ch => ch + ch).join('') : h, 16) || 0xffb057, o = i * 4;
      d[o] = n >> 16 & 255; d[o + 1] = n >> 8 & 255; d[o + 2] = n & 255; d[o + 3] = Math.round(255 * (lv === 2 ? .06 + .34 * G.near[i] * G.near[i] * 1.6 : .04 + .06 * G.near[i])); } // a warm core round each light, fading out
    g.putImageData(img, 0, 0); GLOW = { sig, url: cv.toDataURL() };
  }
  return `<image class="glowImg" href="${GLOW.url}" x="${m.offX}" y="${m.offY}" width="${cols * c}" height="${rows * c}" preserveAspectRatio="none" style="filter:blur(${Math.max(1, c * .18).toFixed(1)}px)"/>`;
}
document.head.insertAdjacentHTML('beforeend', `<style>
  /* the light still lives: a slow, gentle flicker of the warm glow (torches' flames are still images, v.0443) */
  #glowLayer .glowImg { animation: glowFlick 3.2s ease-in-out infinite }
  @keyframes glowFlick { 0%, 100% { opacity: 1 } 23% { opacity: .9 } 41% { opacity: .97 } 63% { opacity: .86 } 81% { opacity: .95 } }
  @media (prefers-reduced-motion: reduce) { #glowLayer .glowImg { animation: none } }
</style>`);
function geomSVG() {
  const m = state.map, c = m.cell; let g = '';
  const tool = boardMode && [...LINE_KINDS, 'door', 'light'].includes(boardMode.kind);
  if (IS_PLAYER || !(showGeom || tool)) return g;
  for (const w of state.walls || []) {
    const [x1, y1, x2, y2, k] = w, A = [m.offX + x1 * c, m.offY + y1 * c], B = [m.offX + x2 * c, m.offY + y2 * c];
    g += k === 'wall' ? `<line x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}" stroke="#ff6b3d" stroke-width="4" stroke-linecap="round" opacity=".9"/>`
      : k === 'door' ? `<line x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}" stroke="#c98a45" stroke-width="8" stroke-linecap="butt"/>`
      : k === 'sight' ? `<line x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}" stroke="#fbbf24" stroke-width="3.5" stroke-dasharray="1 6" stroke-linecap="round" opacity=".95"><title>Sight line: blocks sight and light, not movement</title></line>`
      : k === 'move' ? `<line x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}" stroke="#c084fc" stroke-width="4" stroke-dasharray="12 5" opacity=".95"><title>Move line: blocks movement, not sight or light</title></line>`
      : k === 'window' ? `<line x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}" stroke="#7dd3fc" stroke-width="6" stroke-linecap="butt" opacity=".9"/><line x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}" stroke="#0c4a6e" stroke-width="2" stroke-dasharray="3 4"/>`
      : `<line x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}" stroke="#7bd88f" stroke-width="4" stroke-dasharray="6 5"/>`;
  }
  for (const L of state.lights || []) {
    const x = m.offX + L.x * c, y = m.offY + L.y * c;
    g += `<circle cx="${x}" cy="${y}" r="${num(L.r, 4) * c}" fill="none" stroke="${esc(L.color)}" stroke-width="2" stroke-dasharray="5 6" opacity=".8"/>
      <circle cx="${x}" cy="${y}" r="${Math.max(6, c * .16)}" fill="${esc(L.color)}" stroke="#0b0a14" stroke-width="2"><title>${esc(L.name || 'Light')} · ${num(L.r, 4)} sq</title></circle>`;
  }
  if (boardMode && LINE_KINDS.includes(boardMode.kind) && wallAnchor && boardMode.hover) {
    const wp = wallPoint(boardMode.hover, shiftHeld), hx = wp.x, hy = wp.y;
    g += `<line x1="${m.offX + wallAnchor.x * c}" y1="${m.offY + wallAnchor.y * c}" x2="${m.offX + hx * c}" y2="${m.offY + hy * c}" stroke="${LINE_COL[boardMode.kind]}" stroke-width="4" stroke-dasharray="8 6"/>`;
  }
  if (boardMode && LINE_KINDS.includes(boardMode.kind)) for (const p of [wallAnchor].filter(Boolean)) g += `<circle cx="${m.offX + p.x * c}" cy="${m.offY + p.y * c}" r="6" fill="${LINE_COL[boardMode.kind]}"/>`;
  return g;
}
function nearestWall(px, py) { // distance from a point (in squares) to each wall
  let best = null, bd = 1e9;
  (state.walls || []).forEach((w, i) => {
    const [x1, y1, x2, y2] = w, dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy || 1, t = clamp(((px - x1) * dx + (py - y1) * dy) / L2, 0, 1);
    const d = Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy)); if (d < bd) { bd = d; best = { i, t }; }
  });
  return best && bd < .45 ? best : null;
}
function toggleDoorAt(px, py) { // split a long wall so one square of it becomes a door, then cycle wall → door → open
  const hit = nearestWall(px, py); if (!hit) return false;
  const w = state.walls[hit.i], [x1, y1, x2, y2, k] = w, len = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
  if (w[5]) { const p = propById(w[5]); if (p && p.kind === 'door') { w[4] = w[4] === 'open' ? 'door' : 'open'; return true; } if (p) return false; }
  const next = k === 'wall' ? 'door' : k === 'door' ? 'open' : 'wall';
  if (len <= 1 || (x1 !== x2 && y1 !== y2)) { w[4] = next; return true; }
  const sx = Math.sign(x2 - x1), sy = Math.sign(y2 - y1), u = clamp(Math.floor(hit.t * len), 0, len - 1);
  const P = n => [x1 + sx * n, y1 + sy * n], parts = [];
  if (u > 0) parts.push([...P(0), ...P(u), k]);
  parts.push([...P(u), ...P(u + 1), next]);
  if (u + 1 < len) parts.push([...P(u + 1), ...P(len), k]);
  state.walls.splice(hit.i, 1, ...parts); return true;
}
function geomClick(e, right) {
  const b = toBoard(e), m = state.map, px = (b.x - m.offX) / m.cell, py = (b.y - m.offY) / m.cell, kind = boardMode.kind;
  if (LINE_KINDS.includes(kind)) {
    if (right) { if (wallAnchor) { wallAnchor = null; return renderBoard(); } const hit = nearestWall(px, py); if (hit) mutate(() => { state.walls.splice(hit.i, 1); }); return; }
    const p = wallPoint({ x: px, y: py }, e.shiftKey); // anywhere; Shift snaps to grid corners
    if (!wallAnchor) { wallAnchor = p; return renderBoard(); }
    if (Math.hypot(p.x - wallAnchor.x, p.y - wallAnchor.y) < .05) { wallAnchor = null; return renderBoard(); }
    const a = wallAnchor; wallAnchor = p; return mutate(() => { state.walls.push([a.x, a.y, p.x, p.y, kind]); });
  }
  if (kind === 'door') { if (!right) mutate(() => toggleDoorAt(px, py)); return; }
  if (kind === 'light') {
    if (right) { let bi = -1, bd = 1.2; (state.lights || []).forEach((L, i) => { const d = Math.hypot(L.x - px, L.y - py); if (d < bd) { bd = d; bi = i; } }); if (bi >= 0) mutate(() => { state.lights.splice(bi, 1); }); return; }
    const nm = (LIGHT_PRESETS.find(x => x[0] === lightPreset.color) || ['', 'Light'])[1];
    return mutate(() => { state.lights.push({ id: uid(), x: Math.round(px * 2) / 2, y: Math.round(py * 2) / 2, r: lightPreset.r, color: lightPreset.color, name: nm, fx: lightPreset.fx || undefined }); });
  }
}
/* v.0454 (GM: rooms with blue dotted lines showed out of sight): this is the saferoom's outline. It's now drawn in the glow
   layer under the fog (0220), so players only see it where the fog is lifted, like the rest of the map. */
function safeSVG() {
  if (!state.safe.length) return '';
  const m = state.map, c = m.cell, set = new Set(state.safe); let g = '';
  for (const k of set) {
    const [x, y] = k.split(',').map(Number), px = m.offX + x * c, py = m.offY + y * c, e = [];
    g += `<rect x="${px}" y="${py}" width="${c}" height="${c}" fill="rgba(68,199,232,.12)"/>`;
    if (!set.has(CK(x, y - 1))) e.push(`M${px} ${py}h${c}`); if (!set.has(CK(x + 1, y))) e.push(`M${px + c} ${py}v${c}`);
    if (!set.has(CK(x, y + 1))) e.push(`M${px} ${py + c}h${c}`); if (!set.has(CK(x - 1, y))) e.push(`M${px} ${py}v${c}`);
    if (e.length) g += `<path d="${e.join('')}" stroke="#44c7e8" stroke-width="2" stroke-dasharray="7 4" fill="none"/>`;
  }
  return g;
}
let brushSize = 3, painting = false, paintSnap = null;
const BRUSHES = [['reveal', 'Reveal'], ['hide', 'Hide'], ['safe', 'Saferoom'], ['rough', 'Difficult Terrain'], ['elev', 'Height'], ['water', 'Liquid']];
let paintErase = false; // right-drag with the Saferoom brush removes it
function paintAt(e) {
  const b = toBoard(e), m = state.map, cx = Math.floor((b.x - m.offX) / m.cell), cy = Math.floor((b.y - m.offY) / m.cell), r = Math.floor(brushSize / 2), { cols, rows } = gridDims();
  const keys = []; for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (x >= 0 && y >= 0 && x < cols && y < rows) keys.push(CK(x, y));
  const br = boardMode.brush;
  if (br === 'reveal' || br === 'hide') { state.fog.on = true; const st = new Set(state.fog.explored); keys.forEach(k => br === 'reveal' ? st.add(k) : st.delete(k)); state.fog.explored = [...st]; }
  else if (br === 'rough') { const st = new Set(state.fog.difficult || []); keys.forEach(k => paintErase ? st.delete(k) : st.add(k)); state.fog.difficult = [...st]; }
  else { const st = new Set(state.safe); keys.forEach(k => paintErase ? st.delete(k) : st.add(k)); state.safe = [...st]; }
  renderBoard();
}
// Hand-to-hand Damage Effects (p. 179–180): which effects each Skill may choose, and when they trigger
const DMG_EFFECTS = { 'Pugilism': ['Iron Punch', 'Dirty Fighting', 'Powerful Strike'], 'Foot Soldier': ['Smush', 'Powerful Strike'],
  'Noggin Nocker': ['Skullcracker', 'Powerful Strike'], 'Wrasslin’': ['Toss', 'Choke Out', 'Dirty Fighting'] };
const DMG_EFFECT_NAMES = ['Iron Punch', 'Dirty Fighting', 'Powerful Strike', 'Smush', 'Skullcracker', 'Toss', 'Choke Out'];
function effectOptions(c, atk) {
  const list = atk && !atk.untrained ? DMG_EFFECTS[Object.keys(DMG_EFFECTS).find(k => low(k) === low(atk.name))] || [] : [];
  return list.map(n => { const s = effectiveSkills(c).find(x => low(x.name) === low(n)); return s && num(s.rank) > 0 ? { name: n, rank: num(s.rank) } : null; }).filter(Boolean);
}
function effectCheck(c, t, name, rank) {
  const hp = t && t.hbSlots ? t.hb / t.hbSlots : 1, pc = x => `${Math.round(x * 100)}%`;
  if (!t) return { ok: false, why: 'no target' };
  if (name === 'Skullcracker') return { ok: t.sizeClass === c.sizeClass, why: 'the target must be your size' };
  if (name === 'Smush') { const th = rank >= 15 ? .4 : rank >= 5 ? .3 : .2;
    if (rank < 10 && state.combat.active && c.cd && c.cd.smushRound === state.combat.round) return { ok: false, why: 'once per round' };
    return { ok: hp <= th + 1e-9, why: `the target must be at ${pc(th)} Health Bar or less` }; }
  if (name === 'Choke Out') { const th = rank >= 15 ? .8 : rank >= 10 ? .4 : rank >= 5 ? .2 : .1; return { ok: hp <= th + 1e-9, why: `the target must be at ${pc(th)} Health Bar or less` }; }
  if (name === 'Toss') { const lim = rank >= 15 ? 2 : rank >= 10 ? 1 : rank >= 5 ? 0 : -1; return { ok: t.sizeClass - c.sizeClass <= lim, why: lim < 0 ? 'the target must be smaller than you' : 'the target is too big' }; }
  if (name === 'Powerful Strike') { const cdH = rank >= 15 ? 2 : rank >= 10 ? 5 : rank >= 5 ? 10 : 30, at = c.cd && c.cd.powerfulAt;
    return { ok: at == null || clockHours() - at >= cdH, why: `on cooldown (${cdH} h)` }; }
  return { ok: true };
}
function defaultEffect(c, t, atk) { // auto-pick: a multiplier that's live, then the Skill's signature effect, then Dirty Fighting. Powerful Strike is never spent automatically.
  const own = effectOptions(c, atk);
  for (const n of ['Choke Out', 'Smush', 'Iron Punch', 'Skullcracker', 'Toss', 'Dirty Fighting']) { const o = own.find(x => x.name === n); if (o && effectCheck(c, t, n, o.rank).ok) return n; }
  return '';
}
function pushAway(c, t, cells) {
  const dx = Math.sign(t.x - c.x), dy = Math.sign(t.y - c.y) || (dx ? 0 : 1);
  const mx = Math.max(0, Math.floor((boardW() - state.map.offX) / state.map.cell) - t.size), my = Math.max(0, Math.floor((boardH() - state.map.offY) / state.map.cell) - t.size);
  t.x = clamp(t.x + dx * cells, 0, mx); t.y = clamp(t.y + dy * cells, 0, my); log(`${t.name} is thrown ${cells * 5} ft.`);
}
// Dropped weapons sit on the map until a crawler within 5 ft picks them up (uses their Step)
function dropWeapon(c, it, far) {
  unequip(c, it.id); c.inventory = c.inventory.filter(i => i.id !== it.id); c.hotbar = c.hotbar.map(x => x && x.type === 'item' && x.ref === it.id ? null : x);
  let x = c.x, y = c.y;
  if (far) {
    const mx = Math.floor((boardW() - state.map.offX) / state.map.cell) - 1, my = Math.floor((boardH() - state.map.offY) / state.map.cell) - 1;
    const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, -2], [2, -2], [-2, 2]].filter(([dx, dy]) => c.x + dx >= 0 && c.y + dy >= 0 && c.x + dx <= mx && c.y + dy <= my);
    const dd = dirs.length ? pickOne(dirs) : [0, 0]; x = c.x + dd[0]; y = c.y + dd[1];
  }
  state.drops.push({ id: uid(), item: it, ownerId: c.id, x, y, t: Date.now() });
  state.fx = { ids: [c.id], color: '#ff5a5f', t: Date.now() };
  celebrate(far ? 'WEAPON FLUNG!' : 'WEAPON DROPPED!', [`${c.name} loses ${it.name}${far ? ' — it lands 10 ft away' : ' at their feet'}`], '#ff5a5f');
  log(`${c.name} ${far ? 'flings' : 'drops'} ${it.name}. Pick it up from within 5 ft (uses the Step).`);
}
function pickUpDrop(dropId, crawlerId) {
  const dp = state.drops.find(x => x.id === dropId), c = tok(crawlerId); if (!dp || !c) return false;
  if (distFt(c, { x: dp.x, y: dp.y, size: 1 }) > 5) { toast(`${c.name} must be within 5 ft to pick it up.`); return false; }
  if (dp.item.weight && num(dp.item.weight) > liftLimit(c)) { toast(`${c.name} can only lift ${liftLimit(c)} lbs.`); return false; }
  const it = normItem(dp.item); c.inventory.push(it); state.drops = state.drops.filter(x => x.id !== dropId);
  const e = c.equip; if (it.slot === 'hand' && (num(it.hands) === 2 ? !e.handL && !e.handR : !e.handR || !e.handL)) log(equipItem(c, it.id));
  log(`${c.name} picks up ${it.name}${state.combat.active ? ' (uses their Step)' : ''}.`);
}

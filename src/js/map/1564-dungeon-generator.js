/* ---------- v.0405 (GM request): 🎲 generated battle spaces, built from labeled square tiles ----------
   The first piece of the generator plan (Explore-mode floors come later, on the same tiles and rules).
   • Layout: a grid of 5 ft squares, each floor or solid rock. Rooms are placed at random (no overlaps), joined by corridors
     (a spanning tree so everything connects, plus extra links for loops), with doors where a corridor meets a room.
     Same seed + same settings = the same map, so a good one can be made again.
   • Walls: every edge between floor and rock (and the board's border) becomes a real wall, merged into long segments; doors
     are real doors. So line of sight, fog, light and movement work on a generated map exactly as on a hand-built one.
   • Art: each floor square is drawn from tile art picked by which of its sides are walled (open, one wall, corner, corridor,
     dead end), rotated to fit, plus wear variants. Until the GM's Gemini tile sheets are cut (tools/cut_tiles.py →
     assets/tiles/<theme>/), a built-in placeholder look is drawn in code. Themes tint the whole picture.
   • GM: ✏️ Edit → 🎲 Generate: size, rooms, loops, theme, seed → Generate. It replaces this battle board's picture and walls
     (props, traps and lights on it are cleared), puts the crawlers in the first room and spreads the Mobs over the far rooms.
     Like everything in Edit mode, players don't see it until you publish, and ↩ Discard puts the old board back.
   v.0406: the first real art: two Gemini stone sheets (40 tiles) in assets/tiles/stone. Plain floor ("floor") is used most,
   decorated floor ("floorx": cracks, moss, bones) now and then; rock tiles turn at random and sit back in the dark; corner caps
   only where walls actually turn. Other themes tint the stone set until they get sheets of their own. */
const GEN_PX = 56; // pixels per square in the generated picture (kept modest so the picture fits in the browser's storage)
// v.0407 (GM request): every setting is a slider: [key, label, min, max, step, default, unit]
const GEN_SLIDERS = [['w', 'Width', 14, 60, 1, 32, 'sq'], ['h', 'Height', 10, 44, 1, 22, 'sq'], ['rooms', 'Rooms', 2, 24, 1, 8, ''], ['roomMax', 'Room size', 4, 12, 1, 7, 'sq'],
  ['hallW', 'Hallway width', 1, 3, 1, 1, 'sq'], ['loops', 'Extra hallways', 0, 100, 5, 30, '%'], ['doors', 'Doors', 0, 100, 5, 70, '%'], ['features', 'Features', 0, 100, 5, 30, '%'],
  ['treasure', 'Treasure', 0, 12, 1, 3, ''], ['traps', 'Traps', 0, 12, 1, 2, ''], ['torches', 'Torches', 0, 20, 1, 6, '']];
const GEN_THEMES = { stone: { label: 'Stone', filter: 'none' }, sewer: { label: 'Sewer', filter: 'sepia(.45) hue-rotate(50deg) saturate(1.3) brightness(.9)' },
  ice: { label: 'Ice', filter: 'hue-rotate(170deg) saturate(.7) brightness(1.15)' }, hell: { label: 'Hellfire', filter: 'sepia(.6) hue-rotate(-35deg) saturate(2.2) brightness(.85)' },
  office: { label: 'Office', filter: 'sepia(.25) saturate(.6) brightness(1.1)' } };
let genUI = { adv: false, min: false, theme: 'stone', seed: '', ...Object.fromEntries(GEN_SLIDERS.map(x => [x[0], x[5]])) };
function genRng(seed) { // seeded random numbers (mulberry32 on a hash of the seed text)
  let h = 1779033703 ^ String(seed).length; for (const ch of String(seed)) { h = Math.imul(h ^ ch.charCodeAt(0), 3432918353); h = h << 13 | h >>> 19; }
  let a = h >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const genNewSeed = () => Math.random().toString(36).slice(2, 8);
// ---- layout ----
// cell values: 0 rock, 1 floor, 2 pillar (a blocked square inside a room). L.rubble: floor squares with rubble (difficult terrain).
function genLayout(o) {
  const cols = clamp(num(o.w, 32), 8, 80), rows = clamp(num(o.h, 22), 8, 60), R = genRng(`${o.seed}|${cols}x${rows}|${o.rooms}|${o.roomMax}|${o.hallW}|${o.loops}|${o.doors}|${o.features}`), ri = (a, b) => a + Math.floor(R() * (b - a + 1));
  const cell = new Uint8Array(cols * rows), at = (x, y) => y * cols + x, inside = (x, y) => x >= 1 && y >= 1 && x < cols - 1 && y < rows - 1;
  const want = clamp(num(o.rooms, 8), 2, 40), big = clamp(num(o.roomMax, 7), 3, 16), rooms = [];
  for (let tries = 0; tries < want * 60 && rooms.length < want; tries++) {
    const w = ri(3, Math.min(big, cols - 4)), h = ri(3, Math.min(big, rows - 4)), x = ri(1, cols - w - 1), y = ri(1, rows - h - 1);
    if (x < 1 || y < 1 || rooms.some(r => x < r.x + r.w + 2 && x + w + 2 > r.x && y < r.y + r.h + 2 && y + h + 2 > r.y)) continue;
    rooms.push({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) });
  }
  if (rooms.length < 2) { rooms.length = 0; rooms.push({ x: 1, y: 1, w: 3, h: 3, cx: 2, cy: 2 }, { x: cols - 4, y: rows - 4, w: 3, h: 3, cx: cols - 3, cy: rows - 3 }); }
  rooms.forEach(r => { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) cell[at(x, y)] = 1; });
  const roomAt = (x, y) => rooms.findIndex(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  const d2 = (a, b) => (a.cx - b.cx) ** 2 + (a.cy - b.cy) ** 2, linked = [0], links = [];
  while (linked.length < rooms.length) { let best = null; for (const i of linked) rooms.forEach((r, j) => { if (linked.includes(j)) return; const d = d2(rooms[i], r); if (!best || d < best.d) best = { i, j, d }; }); links.push([best.i, best.j]); linked.push(best.j); }
  const extra = Math.round(rooms.length * clamp(num(o.loops, 30), 0, 100) / 100);
  for (let k = 0, tries = 0; k < extra && tries < 300; tries++) { const i = ri(0, rooms.length - 1), near = rooms.map((r, j) => [j, d2(rooms[i], r)]).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]).slice(0, 3); if (!near.length) break; const j = near[ri(0, near.length - 1)][0];
    if (links.some(([a, b]) => (a === i && b === j) || (a === j && b === i))) continue; links.push([i, j]); k++; }
  const hw = clamp(num(o.hallW, 1), 1, 3), doorP = clamp(num(o.doors, 70), 0, 100) / 100, doors = new Map();
  for (const [i, j] of links) { // an L-shaped corridor between room centres, hw squares wide
    const a = rooms[i], b = rooms[j], path = [], hFirst = R() < .5;
    let x = a.cx, y = a.cy; const step = (tx, ty) => { while (x !== tx) { x += Math.sign(tx - x); path.push([x, y, 'h']); } while (y !== ty) { y += Math.sign(ty - y); path.push([x, y, 'v']); } };
    if (hFirst) { step(b.cx, a.cy); step(b.cx, b.cy); } else { step(a.cx, b.cy); step(b.cx, b.cy); }
    let prev = [a.cx, a.cy];
    for (const [px, py, dir] of path) {
      const was = roomAt(prev[0], prev[1]), now = roomAt(px, py), d = px > prev[0] ? 'E' : px < prev[0] ? 'W' : py > prev[1] ? 'S' : 'N';
      if (inside(px, py)) {
        if (hw === 1 && was >= 0 && now < 0 && !cell[at(px, py)] && R() < doorP) doors.set(`${prev[0]},${prev[1]},${d}`, true);
        if (hw === 1 && was < 0 && now >= 0 && R() < doorP) doors.set(`${px},${py},${{ E: 'W', W: 'E', S: 'N', N: 'S' }[d]}`, true);
        for (let k = 0; k < hw; k++) { const qx = dir === 'v' ? px + k : px, qy = dir === 'h' ? py + k : py; if (inside(qx, qy)) cell[at(qx, qy)] = 1; }
      }
      prev = [px, py];
    }
  }
  const fl = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && cell[at(x, y)] === 1, out = [];
  for (const k of doors.keys()) { const [x, y, d] = k.split(','), X = +x, Y = +y, [dx, dy] = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] }[d];
    if (!fl(X, Y) || !fl(X + dx, Y + dy)) continue;
    const side = dx ? [[X + dx, Y - 1], [X + dx, Y + 1]] : [[X - 1, Y + dy], [X + 1, Y + dy]]; if (side.some(([a, b]) => fl(a, b))) continue;
    out.push({ x: X, y: Y, d }); }
  // features: pillars near the corners of bigger rooms (never on the lines hallways come in on), and rubble patches
  const feat = clamp(num(o.features, 30), 0, 100) / 100, rubble = new Set(), roomOf = new Map();
  rooms.forEach((r, i) => { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) roomOf.set(at(x, y), i); });
  rooms.forEach((r, i) => {
    if (r.w >= 5 && r.h >= 5 && R() < feat) for (const [x, y] of [[r.x + 1, r.y + 1], [r.x + r.w - 2, r.y + 1], [r.x + 1, r.y + r.h - 2], [r.x + r.w - 2, r.y + r.h - 2]])
      if (x !== r.cx && y !== r.cy && [[0, 1], [1, 0], [0, -1], [-1, 0]].every(([dx, dy]) => roomOf.get(at(x + dx, y + dy)) === i)) cell[at(x, y)] = 2;
    if (i && R() < feat) { const n = ri(1, 3); for (let k = 0; k < n; k++) { const x = ri(r.x, r.x + r.w - 1), y = ri(r.y, r.y + r.h - 1); if (cell[at(x, y)] === 1) rubble.add(`${x},${y}`); } }
  });
  return { cols, rows, cell, rooms, doors: out, rubble, seed: o.seed };
}
// ---- walls: floor/rock edges merged into long segments, doors as door segments ----
function genWalls(L) {
  const { cols, rows, cell } = L, fl = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && cell[y * cols + x] === 1, walls = [];
  const doorEdge = new Set(L.doors.map(({ x, y, d }) => d === 'N' ? `h${x},${y}` : d === 'S' ? `h${x},${y + 1}` : d === 'W' ? `v${x},${y}` : `v${x + 1},${y}`));
  for (let y = 0; y <= rows; y++) { let run = null; for (let x = 0; x <= cols; x++) { // horizontal edges at y between (x,y-1) and (x,y)
    const wall = x < cols && fl(x, y - 1) !== fl(x, y);
    if (wall && run == null) run = x; if ((!wall || x === cols) && run != null) { walls.push([run, y, x, y, 'wall']); run = null; } } }
  for (let x = 0; x <= cols; x++) { let run = null; for (let y = 0; y <= rows; y++) {
    const wall = y < rows && fl(x - 1, y) !== fl(x, y);
    if (wall && run == null) run = y; if ((!wall || y === rows) && run != null) { walls.push([x, run, x, y, 'wall']); run = null; } } }
  for (const k of doorEdge) { const [kx, ky] = k.slice(1).split(',').map(Number); walls.push(k[0] === 'h' ? [kx, ky, kx + 1, ky, 'door'] : [kx, ky, kx, ky + 1, 'door']); }
  return walls;
}
// ---- art ----
const GEN_ART = { theme: null, set: null }; // a cut Gemini tile set: { floor: [img], wall1: [img], corner: [img], corr: [img], dead: [img], rock: [img], door: [img] }
function genLoadArt(theme) { // assets/tiles/<theme>/manifest.json, written by tools/cut_tiles.py; a theme without its own sheets tints the stone set
  if (GEN_ART.theme === theme) return Promise.resolve(GEN_ART.set);
  GEN_ART.theme = theme; GEN_ART.set = null;
  return fetch(`assets/tiles/${theme}/manifest.json`).then(r => r.ok ? r : fetch('assets/tiles/stone/manifest.json').then(x => (x.ok && (theme = 'stone'), x))).then(r => r.ok ? r.json() : null).then(m => {
    if (!m || !m.tiles) return null; const set = {};
    const got = m.tiles.map(() => null);
    return Promise.all(m.tiles.map((t, i) => new Promise(res => { const im = new Image(); im.onload = () => { got[i] = im; res(); }; im.onerror = res; im.src = `assets/tiles/${theme}/${t.file}`; })))
      .then(() => { m.tiles.forEach((t, i) => { if (got[i]) (set[t.kind] = set[t.kind] || []).push(got[i]); }); return (GEN_ART.set = Object.keys(set).length ? set : null); }); // manifest order, so a seed always draws the same art
  }).catch(() => null);
}
// which sides of a floor square are walled: N=1 E=2 S=4 W=8; the art piece and how far to turn it (quarter turns clockwise)
const genRot = (m, r) => { for (let i = 0; i < r; i++) m = ((m << 1) | (m >> 3)) & 15; return m; };
function genPiece(m) {
  const n = [1, 2, 4, 8].filter(b => m & b).length;
  const base = n === 0 ? ['floor', 0] : n === 4 ? ['rock', 0] : n === 1 ? ['wall1', 1] : n === 3 ? ['dead', 13] : (m === 5 || m === 10) ? ['corr', 5] : ['corner', 9];
  for (let r = 0; r < 4; r++) if (genRot(base[1], r) === m) return { kind: base[0], rot: r };
  return { kind: base[0], rot: 0 };
}
function genDrawPlaceholder(g, kind, s, R) { // built-in look: worn grey flagstones, dark rock, thick stone walls on the top (and left) edges
  if (kind === 'rock') { g.fillStyle = '#16161a'; g.fillRect(0, 0, s, s); for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(255,255,255,${.02 + R() * .03})`; g.fillRect(R() * s, R() * s, 2 + R() * 6, 2 + R() * 6); } return; }
  const shade = 92 + Math.floor(R() * 20); g.fillStyle = `rgb(${shade},${shade},${shade + 4})`; g.fillRect(0, 0, s, s);
  g.strokeStyle = 'rgba(30,30,36,.55)'; g.lineWidth = 2; g.strokeRect(1, 1, s / 2 - 1, s / 2 - 1); g.strokeRect(s / 2, 1, s / 2 - 1, s / 2 - 1); g.strokeRect(1, s / 2, s / 2 - 1, s / 2 - 1); g.strokeRect(s / 2, s / 2, s / 2 - 1, s / 2 - 1);
  for (let i = 0; i < 10; i++) { g.fillStyle = `rgba(0,0,0,${R() * .12})`; g.fillRect(R() * s, R() * s, 1 + R() * 5, 1 + R() * 5); }
  if (R() < .12) { g.strokeStyle = 'rgba(20,20,24,.7)'; g.lineWidth = 1.2; g.beginPath(); let x = R() * s, y = R() * s; g.moveTo(x, y); for (let i = 0; i < 4; i++) { x += (R() - .5) * s * .5; y += (R() - .5) * s * .5; g.lineTo(x, y); } g.stroke(); }
  if (R() < .1) { g.strokeStyle = 'rgba(34,211,238,.45)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(s / 2, 2); g.lineTo(s / 2, s / 2); g.lineTo(s - 3, s / 2); g.stroke(); }
  const T = Math.round(s / 6), wall = (x, y, w, h) => { const gr = g.createLinearGradient(x, y, x + (w > h ? 0 : w), y + (w > h ? h : 0)); gr.addColorStop(0, '#2b2a30'); gr.addColorStop(1, '#4a4850'); g.fillStyle = gr; g.fillRect(x, y, w, h); };
  if (kind === 'wall1' || kind === 'corner' || kind === 'corr' || kind === 'dead') wall(0, 0, s, T);
  if (kind === 'corner' || kind === 'dead') wall(0, 0, T, s);
  if (kind === 'corr' || kind === 'dead') wall(0, s - T, s, T);
}
const genPick = (pool, R) => pool[Math.floor(R() * pool.length)];
function genRender(L, theme) {
  const s = GEN_PX, cv = document.createElement('canvas'); cv.width = L.cols * s; cv.height = L.rows * s;
  const g = cv.getContext('2d'), R = genRng(L.seed + '|art'), fl = (x, y) => x >= 0 && y >= 0 && x < L.cols && y < L.rows && L.cell[y * L.cols + x] === 1, set = GEN_ART.theme === theme ? GEN_ART.set : null;
  const tile = document.createElement('canvas'); tile.width = tile.height = s; const tg = tile.getContext('2d');
  for (let y = 0; y < L.rows; y++) for (let x = 0; x < L.cols; x++) {
    const m = fl(x, y) ? (!fl(x, y - 1) ? 1 : 0) | (!fl(x + 1, y) ? 2 : 0) | (!fl(x, y + 1) ? 4 : 0) | (!fl(x - 1, y) ? 8 : 0) : 15, p = genPiece(m);
    if (L.cell[y * L.cols + x] === 2) p.kind = set && set.pillar ? 'pillar' : 'rock'; else if (m === 0 && L.rubble && L.rubble.has(`${x},${y}`) && set && set.rubble) p.kind = 'rubble';
    tg.setTransform(1, 0, 0, 1, 0, 0); tg.clearRect(0, 0, s, s);
    const turn = p.kind === 'rock' ? Math.floor(R() * 4) : p.rot; // rock has no walls to line up, so any turn breaks up the repeat
    tg.translate(s / 2, s / 2); tg.rotate(turn * Math.PI / 2); tg.translate(-s / 2, -s / 2);
    const kind = p.kind === 'floor' && set && !(p.kind === 'pillar' || p.kind === 'rubble') && set.floorx && R() < .18 ? 'floorx' : p.kind; // plain floor most of the time, a decorated one now and then
    const pool = set && set[kind]; if (pool && pool.length) tg.drawImage(genPick(pool, R), 0, 0, s, s); else genDrawPlaceholder(tg, p.kind, s, R);
    g.drawImage(tile, x * s, y * s);
    if (p.kind === 'rock' && set) { g.fillStyle = 'rgba(8,8,10,.55)'; g.fillRect(x * s, y * s, s, s); } // solid rock sits back in the dark
  }
  const T = Math.max(3, Math.round(s / (set ? 5 : 6))); g.fillStyle = set ? '#3b3a3d' : '#3a3640'; // pillar caps where walls meet at a corner
  for (let y = 0; y <= L.rows; y++) for (let x = 0; x <= L.cols; x++) { const q = [fl(x - 1, y - 1), fl(x, y - 1), fl(x - 1, y), fl(x, y)], n = q.filter(Boolean).length;
    const straight = n === 2 && (q[0] === q[1] || q[0] === q[2]); // a straight wall passes through: no cap needed
    if (n && n < 4 && !(set && straight)) g.fillRect(x * s - T / 2, y * s - T / 2, T, T); }
  for (const d of L.doors) { const pool = set && set.door; // doors: a wooden plank across the doorway
    const hz = d.d === 'N' || d.d === 'S', ex = d.d === 'E' ? d.x + 1 : d.x, ey = d.d === 'S' ? d.y + 1 : d.y, x0 = ex * s, y0 = ey * s;
    if (pool && pool.length) { const im = pool[0], sh = im.naturalHeight * .26; // the door tile's middle band (door and posts), laid across the doorway
      g.save(); g.translate(x0 + (hz ? s / 2 : 0), y0 + (hz ? 0 : s / 2)); if (!hz) g.rotate(Math.PI / 2); g.drawImage(im, 0, im.naturalHeight * .37, im.naturalWidth, sh, -s / 2, -s * .13, s, s * .26); g.restore(); continue; }
    g.fillStyle = '#6b4423'; if (hz) g.fillRect(x0 + 2, y0 - T / 2, s - 4, T); else g.fillRect(x0 - T / 2, y0 + 2, T, s - 4);
    g.fillStyle = '#3d2614'; if (hz) g.fillRect(x0 + s / 2 - 2, y0 - T / 2, 4, T); else g.fillRect(x0 - T / 2, y0 + s / 2 - 2, T, 4); }
  const th = GEN_THEMES[theme]; if (th && th.filter !== 'none') { const out = document.createElement('canvas'); out.width = cv.width; out.height = cv.height; const og = out.getContext('2d'); og.filter = th.filter; og.drawImage(cv, 0, 0); return out.toDataURL('image/jpeg', .82); }
  return cv.toDataURL('image/jpeg', .82);
}
// ---- put it on the board ----
function genFreeSpots(L, room, n) { const out = []; for (let y = room.y; y < room.y + room.h && out.length < n; y++) for (let x = room.x; x < room.x + room.w && out.length < n; x++) out.push([x, y]); return out; }
function genFurnish(L, o) { // treasure piles, hidden traps and wall torches, from the same seed
  const R = genRng(L.seed + '|stuff'), ri = (a, b) => a + Math.floor(R() * (b - a + 1)), fl = (x, y) => x >= 0 && y >= 0 && x < L.cols && y < L.rows && L.cell[y * L.cols + x] === 1;
  const used = new Set(), pickIn = r => { for (let k = 0; k < 30; k++) { const x = ri(r.x, r.x + r.w - 1), y = ri(r.y, r.y + r.h - 1), key = x + ',' + y; if (fl(x, y) && !used.has(key)) { used.add(key); return [x, y]; } } return null; };
  const later = L.rooms.slice(1); if (!later.length) return;
  state.fog.difficult = [...(L.rubble || [])];
  const gx = MOB_GOLD[Math.min(5, F())];
  for (let i = 0; i < num(o.treasure); i++) { const p = pickIn(later[ri(0, later.length - 1)]); if (!p) continue; const gold = gx ? (rollExpr(gx) || { total: 0 }).total * 2 : 0, junk = dN(1, 6) + 1;
    state.drops.push({ id: uid(), x: p[0], y: p[1], t: Date.now(), item: { name: `Treasure (${gold ? gold + ' gold, ' : ''}${junk} Junk)`, pile: { gold, junk, items: [] } } }); }
  const hall = []; for (let y = 0; y < L.rows; y++) for (let x = 0; x < L.cols; x++) if (fl(x, y) && !L.rooms.some(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)) hall.push([x, y]);
  const traps = OBJECT_TEMPLATES.filter(t => t.trap), spots = hall.length ? hall : later.flatMap(r => [[r.cx, r.cy]]);
  for (let i = 0; i < num(o.traps) && traps.length && spots.length; i++) { const p = spots[ri(0, spots.length - 1)], key = p.join(','); if (used.has(key)) continue; used.add(key); placeObject(traps[ri(0, traps.length - 1)], p[0], p[1]); }
  const wallSpots = []; L.rooms.forEach(r => { for (let x = r.x; x < r.x + r.w; x++) if (!fl(x, r.y - 1)) wallSpots.push([x + .5, r.y + .2]); });
  for (let i = 0; i < num(o.torches) && wallSpots.length; i++) { const [x, y] = wallSpots.splice(ri(0, wallSpots.length - 1), 1)[0]; state.lights.push({ id: 'gen' + uid(), x, y, r: 4, color: '#ffb057', name: 'Torch', fx: 'flicker' }); }
}
function genApply(o) {
  if (state.mode === 'explore') return toast('Explore mode is under construction: generate battle spaces for now.');
  if (!o.seed) o.seed = genUI.seed = genNewSeed();
  return genLoadArt(o.theme).then(() => {
    const L = genLayout(o), img = genRender(L, o.theme), walls = genWalls(L), im = new Image();
    im.onload = () => {
      mapImage = img;
      mutate(() => {
        Object.assign(state.map, { cell: GEN_PX, offX: 0, offY: 0, cols: L.cols, rows: L.rows, width: im.naturalWidth, height: im.naturalHeight, gen: { ...o } });
        state.walls = walls; state.lights = []; state.props = []; state.objects = []; state.safe = []; state.drops = []; state.fog.explored = [];
        genFurnish(L, o);
        const here = state.tokens.filter(t => inScene(t) && !t.dead), crew = here.filter(t => t.kind === 'crawler'), mobs = here.filter(t => t.kind === 'mob');
        genFreeSpots(L, L.rooms[0], crew.length).forEach(([x, y], i) => { crew[i].x = x; crew[i].y = y; });
        const far = L.rooms.slice(1).sort((a, b) => ((b.cx - L.rooms[0].cx) ** 2 + (b.cy - L.rooms[0].cy) ** 2) - ((a.cx - L.rooms[0].cx) ** 2 + (a.cy - L.rooms[0].cy) ** 2));
        mobs.forEach((m, i) => { const r = far[i % Math.max(1, far.length)] || L.rooms[0], spots = genFreeSpots(L, r, 1 + Math.floor(i / Math.max(1, far.length))), p = spots[spots.length - 1]; m.x = p[0]; m.y = p[1]; });
        log(`🎲 Generated a ${L.cols}×${L.rows} ${GEN_THEMES[o.theme].label.toLowerCase()} battle space (seed ${o.seed}): ${L.rooms.length} rooms, ${L.doors.length} doors, ${state.drops.length} treasure, ${state.objects.length} traps, ${state.lights.length} torches.`);
      });
      saveMap(); broadcast({ t: 'map', img: mapImage }); renderBoard(); fitView();
    };
    im.src = img; return L;
  });
}
// ---- GM UI (v.0407): Edit opens on the generator; the hand-building tools are behind 🛠 Advanced edit ----
function genPanelHTML() {
  if (state.mode === 'explore') return `<div class="mt-bar mt-sub gen-ins gen-panel"><b class="mt-note">🎲 Floor generator: Explore mode is under construction. Switch to the battle map to generate a battle space, or use 🛠 Advanced edit.</b></div>`;
  if (genUI.min) return `<div class="mt-bar mt-sub gen-ins gen-panel gen-min"><b class="genHeadB">🎲 Generator</b><span class="mt-note">seed ${esc(genUI.seed || '–')} · ${genUI.w}×${genUI.h} · ${genUI.rooms} rooms</span><span class="grow"></span>
    <button class="mt-btn" data-act="genReroll" title="New seed, same settings, generate">🔀 Reroll</button><button class="mt-btn" data-act="genMin" title="Show the settings">▾ Settings</button></div>`;
  const sl = ([k, label, min, max, step, , unit]) => `<label class="genSl"><span>${label}<b data-genval="${k}">${genUI[k]}${unit ? ' ' + unit : ''}</b></span><input type="range" min="${min}" max="${max}" step="${step}" value="${genUI[k]}" data-gensl="${k}"></label>`;
  return `<div class="mt-bar mt-sub gen-ins gen-panel"><div class="genHead"><b>🎲 Generate a battle space</b><span class="mt-note">Same seed + same settings = the same map.</span><span class="grow"></span><button class="mt-btn" data-act="genMin" title="Fold the settings away">▴ Hide</button></div>
    <div class="genGrid">${GEN_SLIDERS.map(sl).join('')}</div>
    <div class="genFoot"><select class="mt-sel" data-gensel="theme" title="Theme">${Object.entries(GEN_THEMES).map(([k, t]) => `<option value="${k}" ${genUI.theme === k ? 'selected' : ''}>${t.label}</option>`).join('')}</select>
      <input class="mt-sel" data-genseed="1" value="${esc(genUI.seed)}" placeholder="seed" size="9" title="Same seed + same settings = the same map"><button class="mt-btn" data-act="genReseed" title="New random seed">🔀 New seed</button>
      <button class="mt-btn" data-act="genReset" title="Back to the default settings">↺ Defaults</button><span class="grow"></span><button class="mt-btn edit-go gen-go" data-act="genGo">🎲 Generate</button></div></div>`;
}
if (!IS_PLAYER) {
  renderMapTools = (orig => function () {
    orig.apply(this, arguments); const el = $('#maptools'); if (!el) return;
    el.querySelectorAll('.gen-ins').forEach(x => x.remove());
    const on = typeof editOn === 'function' && editOn(); document.body.classList.toggle('gm-adv', on && genUI.adv);
    if (!on) { genUI.adv = false; return; }
    if (!genUI.seed) genUI.seed = genNewSeed();
    const banner = el.querySelector('.edit-banner');
    if (banner) { const pub = banner.querySelector('[data-act="editPublish"]'); (pub || banner.lastChild).insertAdjacentHTML(pub ? 'beforebegin' : 'afterend',
      `<button class="mt-btn gen-ins ${genUI.adv ? 'on' : ''}" data-act="genAdv" title="${genUI.adv ? 'Back to the generator' : 'Walls, doors, lights, props, fog and brushes, by hand'}">${genUI.adv ? '🎲 Generator' : '🛠 Advanced edit'}</button>`); }
    if (!genUI.adv) (banner || el.firstChild).insertAdjacentHTML('afterend', genPanelHTML());
  })(renderMapTools);
  act = (orig => function (name, id, el) {
    if (name === 'genAdv') { genUI.adv = !genUI.adv; boardMode = null; if (typeof wallAnchor !== 'undefined') wallAnchor = null; renderBoard(); return renderMapTools(); }
    if (name === 'genMin') { genUI.min = !genUI.min; return renderMapTools(); }
    if (name === 'genReroll') { genUI.seed = genNewSeed(); if ((state.walls.length || mapImage) && !confirm('Replace this battle board with a new generated one?')) return renderMapTools(); genUI.min = true; genApply({ ...genUI }).then(() => renderMapTools()); return; }
    if (name === 'genReseed') { genUI.seed = genNewSeed(); return renderMapTools(); }
    if (name === 'genReset') { GEN_SLIDERS.forEach(x => { genUI[x[0]] = x[5]; }); return renderMapTools(); }
    if (name === 'genGo') {
      const s = $('#maptools [data-genseed]'); if (s) genUI.seed = s.value.trim();
      if ((state.walls.length || mapImage) && !confirm("Replace this battle board with a generated one? Its picture, walls, props, traps, lights and loot are replaced. (↩ Discard in Edit mode puts it all back.)")) return;
      genUI.min = true; genApply({ ...genUI }).then(() => renderMapTools()); return; // fold the settings away so the new map shows
    }
    return orig.apply(this, arguments);
  })(act);
  document.addEventListener('input', e => {
    const r = e.target.closest && e.target.closest('[data-gensl]');
    if (r) { const k = r.dataset.gensl, d = GEN_SLIDERS.find(x => x[0] === k); genUI[k] = num(r.value); const v = document.querySelector(`[data-genval="${k}"]`); if (v) v.textContent = genUI[k] + (d[6] ? ' ' + d[6] : ''); return; }
    const s = e.target.closest && e.target.closest('[data-genseed]'); if (s) genUI.seed = s.value.trim();
  });
  document.addEventListener('change', e => { const s = e.target.closest && e.target.closest('[data-gensel]'); if (s) genUI[s.dataset.gensel] = s.value; });
}
document.head.insertAdjacentHTML('beforeend', `<style>
  body.gm.gm-edit:not(.gm-adv) #maptools .mt-bar:not(.edit-banner):not(.gen-panel) { display: none !important }
  #maptools .gen-panel { display: block !important; padding: 10px 14px 12px; min-width: min(760px, 70vw) }
  #maptools .gen-panel.gen-min { display: flex !important; align-items: center; gap: 10px; padding: 6px 12px; min-width: 0 } #maptools .genHeadB { color: #fbbf24 }
  #maptools .genHead { display: flex; align-items: center; gap: 12px; margin-bottom: 8px } #maptools .genHead b { color: #fbbf24; letter-spacing: .04em }
  #maptools .genGrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 8px 18px }
  #maptools .genSl { display: flex; flex-direction: column; gap: 2px; font-size: 12px; color: #cbd5e1 }
  #maptools .genSl span { display: flex; justify-content: space-between } #maptools .genSl b { color: #fde68a; font-variant-numeric: tabular-nums }
  #maptools .genSl input[type=range] { width: 100%; accent-color: #f59e0b }
  #maptools .genFoot { display: flex; align-items: center; gap: 8px; margin-top: 10px } #maptools .gen-go { font-size: 15px; padding: 0 18px !important }
</style>`);

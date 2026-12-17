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
const GEN_SIZES = { small: [22, 16], medium: [32, 22], large: [46, 32] };
const GEN_THEMES = { stone: { label: 'Stone', filter: 'none' }, sewer: { label: 'Sewer', filter: 'sepia(.45) hue-rotate(50deg) saturate(1.3) brightness(.9)' },
  ice: { label: 'Ice', filter: 'hue-rotate(170deg) saturate(.7) brightness(1.15)' }, hell: { label: 'Hellfire', filter: 'sepia(.6) hue-rotate(-35deg) saturate(2.2) brightness(.85)' },
  office: { label: 'Office', filter: 'sepia(.25) saturate(.6) brightness(1.1)' } };
let genUI = { open: false, size: 'medium', rooms: 'some', loops: 'some', theme: 'stone', seed: '' };
function genRng(seed) { // seeded random numbers (mulberry32 on a hash of the seed text)
  let h = 1779033703 ^ String(seed).length; for (const ch of String(seed)) { h = Math.imul(h ^ ch.charCodeAt(0), 3432918353); h = h << 13 | h >>> 19; }
  let a = h >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const genNewSeed = () => Math.random().toString(36).slice(2, 8);
// ---- layout ----
function genLayout(o) {
  const [cols, rows] = GEN_SIZES[o.size] || GEN_SIZES.medium, R = genRng(`${o.seed}|${o.size}|${o.rooms}|${o.loops}`), ri = (a, b) => a + Math.floor(R() * (b - a + 1));
  const cell = new Uint8Array(cols * rows), at = (x, y) => y * cols + x, inside = (x, y) => x >= 1 && y >= 1 && x < cols - 1 && y < rows - 1;
  const want = Math.round(cols * rows / ({ few: 110, some: 75, many: 50 }[o.rooms] || 75)), rooms = [];
  for (let tries = 0; tries < want * 40 && rooms.length < want; tries++) {
    const w = ri(3, 8), h = ri(3, 7), x = ri(1, cols - w - 1), y = ri(1, rows - h - 1);
    if (rooms.some(r => x < r.x + r.w + 2 && x + w + 2 > r.x && y < r.y + r.h + 2 && y + h + 2 > r.y)) continue;
    rooms.push({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) });
  }
  if (rooms.length < 2) rooms.push({ x: 2, y: 2, w: 4, h: 4, cx: 4, cy: 4 }, { x: cols - 7, y: rows - 7, w: 4, h: 4, cx: cols - 5, cy: rows - 5 });
  rooms.forEach((r, i) => { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) cell[at(x, y)] = 1; });
  const roomAt = (x, y) => rooms.findIndex(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  // links: a spanning tree (nearest unlinked room each time) plus some extra links for loops
  const d2 = (a, b) => (a.cx - b.cx) ** 2 + (a.cy - b.cy) ** 2, linked = [0], links = [];
  while (linked.length < rooms.length) { let best = null; for (const i of linked) rooms.forEach((r, j) => { if (linked.includes(j)) return; const d = d2(rooms[i], r); if (!best || d < best.d) best = { i, j, d }; }); links.push([best.i, best.j]); linked.push(best.j); }
  const extra = Math.round(rooms.length * ({ few: .1, some: .3, many: .6 }[o.loops] || .3));
  for (let k = 0, tries = 0; k < extra && tries < 200; tries++) { const i = ri(0, rooms.length - 1), near = rooms.map((r, j) => [j, d2(rooms[i], r)]).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]).slice(0, 3); const j = near[ri(0, near.length - 1)][0];
    if (links.some(([a, b]) => (a === i && b === j) || (a === j && b === i))) continue; links.push([i, j]); k++; }
  const doors = new Map(); // "x,y,dir" (edge on the given side of square x,y) -> true
  for (const [i, j] of links) { // an L-shaped 1-wide corridor between room centres, horizontal or vertical first
    const a = rooms[i], b = rooms[j], path = [], hFirst = R() < .5;
    let x = a.cx, y = a.cy; const step = (tx, ty) => { while (x !== tx) { x += Math.sign(tx - x); path.push([x, y]); } while (y !== ty) { y += Math.sign(ty - y); path.push([x, y]); } };
    if (hFirst) { step(b.cx, a.cy); step(b.cx, b.cy); } else { step(a.cx, b.cy); step(b.cx, b.cy); }
    let prev = [a.cx, a.cy];
    for (const [px, py] of path) { if (!inside(px, py)) { prev = [px, py]; continue; }
      const was = roomAt(prev[0], prev[1]), now = roomAt(px, py);
      if (was >= 0 && now < 0 && !cell[at(px, py)] && R() < .7) doors.set(`${prev[0]},${prev[1]},${px > prev[0] ? 'E' : px < prev[0] ? 'W' : py > prev[1] ? 'S' : 'N'}`, true); // leaving a room into new corridor
      if (was < 0 && now >= 0 && R() < .7) doors.set(`${px},${py},${px > prev[0] ? 'W' : px < prev[0] ? 'E' : py > prev[1] ? 'N' : 'S'}`, true); // entering a room
      cell[at(px, py)] = 1; prev = [px, py]; }
  }
  // keep only doors in a real doorway: both squares floor, and walls on both sides of the opening (so it isn't in an open wall)
  const fl = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && cell[at(x, y)] === 1, out = [];
  for (const k of doors.keys()) { const [x, y, d] = k.split(','), X = +x, Y = +y, [dx, dy] = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] }[d];
    if (!fl(X, Y) || !fl(X + dx, Y + dy)) continue;
    const side = dx ? [[X + dx, Y - 1], [X + dx, Y + 1]] : [[X - 1, Y + dy], [X + 1, Y + dy]]; if (side.some(([a, b]) => fl(a, b))) continue; // the corridor square must be a 1-wide neck
    out.push({ x: X, y: Y, d }); }
  return { cols, rows, cell, rooms, doors: out, seed: o.seed };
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
    tg.setTransform(1, 0, 0, 1, 0, 0); tg.clearRect(0, 0, s, s);
    const turn = p.kind === 'rock' ? Math.floor(R() * 4) : p.rot; // rock has no walls to line up, so any turn breaks up the repeat
    tg.translate(s / 2, s / 2); tg.rotate(turn * Math.PI / 2); tg.translate(-s / 2, -s / 2);
    const kind = p.kind === 'floor' && set && set.floorx && R() < .18 ? 'floorx' : p.kind; // plain floor most of the time, a decorated one now and then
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
function genApply(o) {
  if (state.mode === 'explore') return toast('Explore mode is under construction: generate battle spaces for now.');
  if (!o.seed) o.seed = genUI.seed = genNewSeed();
  return genLoadArt(o.theme).then(() => {
    const L = genLayout(o), img = genRender(L, o.theme), walls = genWalls(L), im = new Image();
    im.onload = () => {
      mapImage = img;
      mutate(() => {
        Object.assign(state.map, { cell: GEN_PX, offX: 0, offY: 0, cols: L.cols, rows: L.rows, width: im.naturalWidth, height: im.naturalHeight, gen: { seed: o.seed, size: o.size, rooms: o.rooms, loops: o.loops, theme: o.theme } });
        state.walls = walls; state.lights = []; state.props = []; state.objects = []; state.safe = []; state.drops = []; state.fog.explored = [];
        const here = state.tokens.filter(t => inScene(t) && !t.dead), crew = here.filter(t => t.kind === 'crawler'), mobs = here.filter(t => t.kind === 'mob');
        genFreeSpots(L, L.rooms[0], crew.length).forEach(([x, y], i) => { crew[i].x = x; crew[i].y = y; });
        const far = L.rooms.slice(1).sort((a, b) => ((b.cx - L.rooms[0].cx) ** 2 + (b.cy - L.rooms[0].cy) ** 2) - ((a.cx - L.rooms[0].cx) ** 2 + (a.cy - L.rooms[0].cy) ** 2));
        mobs.forEach((m, i) => { const r = far[i % Math.max(1, far.length)] || L.rooms[0], spots = genFreeSpots(L, r, 1 + Math.floor(i / Math.max(1, far.length))), p = spots[spots.length - 1]; m.x = p[0]; m.y = p[1]; });
        log(`🎲 Generated a ${o.size} ${GEN_THEMES[o.theme].label.toLowerCase()} battle space (seed ${o.seed}): ${L.rooms.length} rooms, ${L.doors.length} doors.`);
      });
      saveMap(); broadcast({ t: 'map', img: mapImage }); renderBoard(); fitView();
    };
    im.src = img; return L;
  });
}
// ---- GM UI: a 🎲 Generate button in the edit bar, with its settings row ----
if (!IS_PLAYER) {
  renderMapTools = (orig => function () {
    orig.apply(this, arguments); const el = $('#maptools'); if (!el) return;
    el.querySelectorAll('.gen-ins').forEach(x => x.remove());
    if (!(typeof editOn === 'function' && editOn())) { genUI.open = false; return; }
    const bars = el.querySelectorAll('.mt-bar:not(.edit-banner):not(.mt-sub)'), bar = bars[0]; if (!bar) return;
    const sel = bar.querySelector('[data-act="toolSelect"]');
    (sel || bar.firstChild).insertAdjacentHTML(sel ? 'afterend' : 'beforebegin', `<button class="mt-btn gen-ins ${genUI.open ? 'on' : ''}" data-act="genOpen" title="Generate a battle space from tiles">🎲 Generate</button>`);
    if (!genUI.open) return;
    const opt = (k, list) => `<select class="mt-sel" data-gensel="${k}">${list.map(([v, l]) => `<option value="${v}" ${genUI[k] === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
    const row = `<div class="mt-bar mt-sub gen-ins"><b class="mt-note">🎲 Battle space</b>
      ${opt('size', [['small', 'Small 22×16'], ['medium', 'Medium 32×22'], ['large', 'Large 46×32']])}${opt('rooms', [['few', 'Few rooms'], ['some', 'Some rooms'], ['many', 'Many rooms']])}
      ${opt('loops', [['few', 'Few loops'], ['some', 'Some loops'], ['many', 'Many loops']])}${opt('theme', Object.entries(GEN_THEMES).map(([k, t]) => [k, t.label]))}
      <input class="mt-sel" data-genseed="1" value="${esc(genUI.seed)}" placeholder="seed" size="8" title="Same seed + same settings = the same map">
      <button class="mt-btn" data-act="genReseed" title="New random seed">🔀</button><button class="mt-btn edit-go" data-act="genGo">Generate</button></div>`;
    const last = [...el.querySelectorAll('.mt-bar')].pop(); last.insertAdjacentHTML('afterend', row);
  })(renderMapTools);
  act = (orig => function (name, id, el) {
    if (name === 'genOpen') { genUI.open = !genUI.open; if (genUI.open && !genUI.seed) genUI.seed = genNewSeed(); return renderMapTools(); }
    if (name === 'genReseed') { genUI.seed = genNewSeed(); return renderMapTools(); }
    if (name === 'genGo') {
      const s = $('#maptools [data-genseed]'); if (s) genUI.seed = s.value.trim();
      if ((state.walls.length || mapImage) && !confirm("Replace this battle board's picture and walls with a generated one? Props, traps and lights on it are cleared. (↩ Discard in Edit mode puts it back.)")) return;
      genApply({ ...genUI }); return;
    }
    return orig.apply(this, arguments);
  })(act);
  document.addEventListener('change', e => { const s = e.target.closest && e.target.closest('[data-gensel]'); if (!s) return; genUI[s.dataset.gensel] = s.value; });
  document.addEventListener('input', e => { const s = e.target.closest && e.target.closest('[data-genseed]'); if (s) genUI.seed = s.value.trim(); });
}

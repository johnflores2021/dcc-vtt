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
// v.0407 (GM request): every setting is a slider: [key, label, min, max, step, default, unit]. v.0409 adds shapes, pools, loot boxes, cover.
/* ---------- v.0549 (GM: "we need to lose some sliders", "rooms should be reasonably full of props in each space", "every room
   should include a number of enemies equal to crawlers +- 1") ----------
   Half the sliders are gone. Props and Monsters are rules now: every room is furnished (1587) and every room but the one the
   crawlers start in holds a group of Mobs, as many as there are crawlers on the board, one more or one fewer (genPopulate). The
   fine-tuning ones keep the value they started at (GEN_FIXED); torches follow the number of rooms; Pools, Flooded rooms and Deep water
   are one Water slider (from the 30s on some rooms flood, past the middle some are deep). Rooms are at least 5 squares each way, so
   furniture and a fight fit, which means older seeds give different maps now. genFull() fills in whatever isn't asked for. */
const GEN_SLIDERS = [['w', 'Width', 14, 60, 1, 38, 'sq'], ['h', 'Height', 10, 44, 1, 26, 'sq'], ['rooms', 'Rooms', 2, 24, 1, 8, ''], ['roomMax', 'Room size', 5, 16, 1, 8, 'sq'],
  ['hallLen', 'Longest hallway', 1, 10, 1, 10, 'sq'], ['water', 'Water', 0, 100, 5, 20, '%'], ['boxes', 'Treasure chests', 0, 6, 1, 1, ''], ['traps', 'Traps', 0, 12, 1, 2, ''], ['dark', 'Darkness', 0, 100, 5, 100, '%']];
const GEN_FIXED = { shapes: 70, hallW: 3, loops: 30, doors: 70, props: 100 };
const genFull = o => { const w = clamp(num(o.water), 0, 100), q = { ...GEN_FIXED, ...o }; if (q.flood == null) q.flood = Math.max(0, w - 30) / 2; if (q.deep == null) q.deep = Math.max(0, w - 50) / 2.5; return q; };
const genCrew = () => state.tokens.filter(t => t.kind === 'crawler' && !t.dead && inScene(t)).length || 4; // nobody on the board yet: a party of four
/* v.0409 (GM request): biomes. Each picks its tile art (assets/tiles/<tiles>/; until a biome has its own Gemini sheets it tints the
   stone set), its default layout, its liquid for pools, and the cover objects it scatters. */
const GEN_THEMES = {
  stone: { label: 'Stone dungeon', tiles: 'stone', filter: 'none', layout: 'dungeon', liquid: 'water', cover: [] }, // props: see 1587-room-dressing (v.0541)
  caves: { label: 'Caves', organic: true, tiles: 'caves', filter: 'sepia(.35) saturate(.75) brightness(.85)', layout: 'caves', liquid: 'water', cover: [] },
  sewer: { label: 'Sewer', tiles: 'sewer', filter: 'sepia(.45) hue-rotate(50deg) saturate(1.3) brightness(.9)', layout: 'mixed', liquid: 'murky', cover: ['Industrial Cable Reel'] },
  office: { label: 'Office', tiles: 'office', filter: 'sepia(.25) saturate(.6) brightness(1.1)', layout: 'dungeon', liquid: 'water', cover: ['Industrial Cable Reel'] },
  hell: { label: 'Hellfire', organic: true, tiles: 'hell', filter: 'sepia(.6) hue-rotate(-35deg) saturate(2.2) brightness(.85)', layout: 'caves', liquid: 'lava', cover: ['Stone Sarcophagus'] },
  ice: { label: 'Frozen', organic: true, tiles: 'ice', filter: 'hue-rotate(170deg) saturate(.7) brightness(1.15)', layout: 'mixed', liquid: 'deep', cover: [] },
  gaslamp: { label: 'Gaslamp District', game: true, walls3d: 'gaslamp', texSq: 5, walk: true, dress: true, tiles: 'gaslamp', filter: 'none', layout: 'dungeon', liquid: 'water', cover: [] }, // v.0599: the game's first themed quarter (1598, 1603); game: not offered at the table
  stillwaters: { label: 'Still Waters', game: true, walls3d: 'stillwaters', texSq: 5, dress: true, tiles: 'stillwaters', filter: 'none', layout: 'dungeon', liquid: 'water', cover: [] }, // v.0615: the second (1607)
  vibrant: { label: 'Vibrant Walls', game: true, walls3d: 'vibrant', texSq: 5, dress: true, tiles: 'vibrant', filter: 'none', layout: 'dungeon', liquid: 'water', cover: [] }, // v.0617: the third, a jungle (1609)
  cypress: { label: 'Cypress Halls', game: true, walls3d: 'cypress', texSq: 5, dress: true, tiles: 'cypress', filter: 'none', layout: 'arena', liquid: 'water', cover: [] } }; // v.0616: the Boss's jazz hall (1608)
GEN_THEMES.drains = { label: 'Sewers', game: true, walls3d: 'drains', texSq: 5, dress: true, tiles: 'drains', filter: 'none', layout: 'dungeon', liquid: 'water', cover: [] }; // v.0626: the game's first area (1624)
const GEN_LAYOUTS = [['auto', 'Biome default'], ['dungeon', 'Dungeon'], ['caves', 'Caves'], ['maze', 'Maze'], ['mixed', 'Dungeon + caves'], ['arena', 'Arena (one big room)'], ['halls', 'Two big rooms']];
/* ---------- v.0535 (GM request): battle arenas and short hallways ----------
   GM: "make just a battle arena, 1 really large room or 2 large rooms, or shorten the lengths of hallways, have rooms connect
   directly". Two new layouts and a slider:
   • Arena: one room as big as the board (Width and Height set its size). Two big rooms: each fills half the board, split along
     its longer side. Odd room shapes still applies (only shapes that hold up at that size).
   • Longest hallway: "any" scatters rooms as before (old seeds give the same maps). Lower than that, each new room is put
     right beside one that's already there, at most that far away. "none" leaves just the wall between them, one square thick
     with a door or an opening through it (a wall here is the edge of solid rock, so rooms always have a square of rock between).
   A big room is split into areas for the things that go by room (Mobs, treasure, cover, water, torches): the crawlers' end is
   the "entrance" and stays clear as always, and the rest starts a little way off, so nobody starts next to a Mob. */
const GEN_BIG = ['arena', 'halls'], GEN_HALL_ANY = 10;
const GEN_UNUSED = { arena: ['rooms', 'roomMax', 'hallLen'], halls: ['rooms', 'roomMax'], caves: ['hallLen'], maze: ['hallLen'] }; // sliders a layout doesn't read (greyed out)
const genLay = o => o.layout && o.layout !== 'auto' ? o.layout : (GEN_THEMES[o.theme] || GEN_THEMES.stone).layout;
const genShow = (k, v, unit) => k === 'hallLen' ? (v >= GEN_HALL_ANY ? 'any' : v <= 1 ? 'none' : v + ' sq') : v + (unit ? ' ' + unit : '');
/* ---------- v.0481 (GM request): only the Stone dungeon for now ----------
   GM: shelve the other biomes and focus on one. Caves, Sewer, Office, Hellfire and Frozen stay in the list greyed out as
   "(shelved)", like Explore mode, so new maps are always Stone; their art, code and any map already made with them are kept
   untouched for when they come back. Un-shelve one by adding its key here. */
const GEN_OPEN_BIOMES = ['stone'];
const GEN_SHELVED = k => !GEN_OPEN_BIOMES.includes(k);
/* ---------- v.0493 (GM request): plain ground, ready for real objects ----------
   GM: take the painted ground stuff out of generation (rubble, pillars, decorated floor squares, the stairwell sticker and the
   flat wall edging painted along every wall), to be replaced by proper objects later. Generated maps now get plain floor and
   the rock texture only. Rubble and pillars are dropped from the rules side too (GM: drop them fully), so there's no invisible
   Difficult Terrain or blocking post: the Pillars & rubble slider is gone. The saferoom sticker (Explore only) stays. The 2D board
   still shows walls as rock against floor plus the wall-edge lines (1572); the 3D board raises them. Turn back on by setting
   GEN_PLAIN_GROUND to false. */
const GEN_PLAIN_GROUND = true;
let genUI = { adv: false, min: false, theme: 'stone', layout: 'auto', corner: 'posts', stairs: true, safe: true, seed: '', ...Object.fromEntries(GEN_SLIDERS.map(x => [x[0], x[5]])) }; // the rest: genFull()
function genRng(seed) { // seeded random numbers (mulberry32 on a hash of the seed text)
  let h = 1779033703 ^ String(seed).length; for (const ch of String(seed)) { h = Math.imul(h ^ ch.charCodeAt(0), 3432918353); h = h << 13 | h >>> 19; }
  let a = h >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const genNewSeed = () => Math.random().toString(36).slice(2, 8);
// ---- layout ----
// cell values: 0 rock, 1 floor, 2 pillar (a blocked square inside a room). L.rubble: floor squares with rubble (difficult terrain).
function genRoomSize(R, ri, big) {
  /* v.0445 (GM request: maps were mostly rectangles joined by 1-square hallways): rooms come in kinds now: small chambers,
     ordinary rooms, long galleries and the odd big hall, so sizes and proportions vary a lot more. */
  const kind = R(), long = R() < .5;
  big = Math.max(6, big); // v.0549: nothing under 5 squares: every room holds furniture and a group of Mobs
  if (kind < .2) { const w = ri(5, 6); return [w, ri(5, 6)]; }                                                                     // a small chamber
  if (kind < .38) { const L = ri(Math.max(6, big), big + 5), S = ri(5, 6); return long ? [L, S] : [S, L]; }                         // a long gallery
  if (kind < .5) { const w = ri(big, big + 4); return [w, ri(big - 1, big + 3)]; }                                                  // a big hall
  const w = ri(5, big); return [w, ri(5, big)];                                                                                    // an ordinary room
}
function genCarve(r, cell, cols) { // dig a room's shape out of the rock
  const mine = []; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (genInShape(r, x, y)) mine.push([x, y]);
  // keep only the part joined to the centre (a ragged edge can leave a stray square on its own)
  const set = new Set(mine.map(([x, y]) => x + ',' + y)), keep = new Set([r.cx + ',' + r.cy]), q = [[r.cx, r.cy]];
  while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + dx) + ',' + (y + dy); if (set.has(k) && !keep.has(k)) { keep.add(k); q.push([x + dx, y + dy]); } } }
  keep.forEach(k => { const [x, y] = k.split(',').map(Number); cell[y * cols + x] = 1; });
}
function genDoorsFit(list, cell, cols, rows) { // only doors in a real 1-wide doorway between two floor squares
  const fl = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && cell[y * cols + x] === 1;
  return list.filter(({ x, y, d }) => { const [dx, dy] = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] }[d]; if (!fl(x, y) || !fl(x + dx, y + dy)) return false;
    const side = dx ? [[x + dx, y - 1], [x + dx, y + 1]] : [[x - 1, y + dy], [x + 1, y + dy]]; return !side.some(([a, b]) => fl(a, b)); });
}
// v.0535: a straight way between two rooms that face each other, the shortest there is. False if they don't face each other.
function genJoin(a, b, cell, cols, R, ri, o, doors) {
  const across = a.x + a.w <= b.x || b.x + b.w <= a.x, [p, q] = across ? (a.x < b.x ? [a, b] : [b, a]) : (a.y < b.y ? [a, b] : [b, a]); // p = left / top
  const [lo, hi] = across ? [Math.max(p.y, q.y), Math.min(p.y + p.h, q.y + q.h) - 1] : [Math.max(p.x, q.x), Math.min(p.x + p.w, q.x + q.w) - 1];
  const at = (c, t) => across ? c * cols + t : t * cols + c, edgeP = across ? p.x + p.w - 1 : p.y + p.h - 1, edgeQ = across ? q.x : q.y, ways = [];
  for (let c = lo; c <= hi; c++) { // from each room's edge inward to its floor (odd shapes don't fill their corners)
    let s = edgeP, e = edgeQ; const s0 = across ? p.x : p.y, e1 = across ? q.x + q.w - 1 : q.y + q.h - 1;
    while (s >= s0 && !cell[at(c, s)]) s--; while (e <= e1 && !cell[at(c, e)]) e++;
    if (s >= s0 && e <= e1) ways.push({ c, s, e, n: e - s - 1 });
  }
  if (!ways.length) return false;
  const best = Math.min(...ways.map(w => w.n)), good = ways.filter(w => w.n <= best), mid = good.filter(w => w.c > lo && w.c < hi), pool = mid.length ? mid : good, w0 = pool[ri(0, pool.length - 1)];
  const v = R(), want = Math.min(clamp(num(o.hallW, 1), 1, 3), v < .55 ? 1 : v < .85 ? 2 : 3), lanes = [w0]; // as wide as the slider allows, where the rooms are that close
  for (const k of [1, -1, 2]) { if (lanes.length >= want) break; const w = ways.find(x => x.c === w0.c + k && x.n <= best + 1); if (w && lanes.some(l => Math.abs(l.c - w.c) === 1)) lanes.push(w); }
  for (const w of lanes) for (let t = w.s + 1; t < w.e; t++) cell[at(w.c, t)] = 1;
  if (lanes.length === 1 && R() < clamp(num(o.doors, 70), 0, 100) / 100) { const far = R() < .5; // one door per way, at either end
    doors.push(across ? (far ? { x: w0.e, y: w0.c, d: 'W' } : { x: w0.s, y: w0.c, d: 'E' }) : (far ? { x: w0.c, y: w0.e, d: 'N' } : { x: w0.c, y: w0.s, d: 'S' })); }
  return true;
}
const genRoom = (x, y, w, h, more) => ({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1), ...more });
function genPacked(o) { // v.0535: the dungeon with short hallways: every room grows off one that's already there
  const cols = clamp(num(o.w, 32), 8, 80), rows = clamp(num(o.h, 22), 8, 60), gapMax = clamp(num(o.hallLen, 1), 1, GEN_HALL_ANY), R = genRng(`${o.seed}|packed|${cols}x${rows}|${o.rooms}|${o.roomMax}|${gapMax}|${o.hallW}|${o.loops}|${o.doors}|${o.shapes}`), ri = (a, b) => a + Math.floor(R() * (b - a + 1));
  const cell = new Uint8Array(cols * rows), want = clamp(num(o.rooms, 8), 2, 40), big = clamp(num(o.roomMax, 7), 3, 16), oddP = clamp(num(o.shapes, 0), 0, 100) / 100, rooms = [], doors = [], links = new Set();
  const SHAPES = ['round', 'cross', 'L', 'oct', 'T', 'U', 'diamond', 'blob', 'notch', 'blob'], maxW = Math.max(4, Math.min(cols - 4, Math.floor(cols * .55))), maxH = Math.max(4, Math.min(rows - 4, Math.floor(rows * .55)));
  const size = () => { const [w, h] = genRoomSize(R, ri, big); const lo = clamp(num(o.roomMin, 3), 3, 12); return [clamp(w, Math.min(lo, maxW), maxW), clamp(h, Math.min(lo, maxH), maxH)]; }; // v.0599: roomMin: a themed quarter has no small chambers
  const put = r => { r.shape = r.w >= 6 && r.h >= 6 && R() < oddP ? SHAPES[ri(0, SHAPES.length - 1)] : r.w >= 5 && r.h >= 5 && R() < oddP * .4 ? 'notch' : 'rect'; r.q = ri(0, 3); r.n = ri(1, 999); genCarve(r, cell, cols); rooms.push(r); return r; };
  { const [w, h] = size(); put(genRoom(clamp(Math.floor(cols / 2 - w / 2) + ri(-3, 3), 1, cols - w - 1), clamp(Math.floor(rows / 2 - h / 2) + ri(-2, 2), 1, rows - h - 1), w, h)); }
  const facing = (a, b) => { // squares of rock between two rooms that face each other, else null
    const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return oy >= 2 && ox < 0 ? -ox : ox >= 2 && oy < 0 ? -oy : null; };
  for (let tries = 0; tries < want * 150 && rooms.length < want; tries++) {
    const pi = ri(0, rooms.length - 1), p = rooms[pi], [w, h] = size(), g = ri(1, gapMax), side = ri(0, 3), lap = 2;
    const x = side === 1 ? p.x + p.w + g : side === 3 ? p.x - g - w : ri(p.x - w + lap, p.x + p.w - lap), y = side === 2 ? p.y + p.h + g : side === 0 ? p.y - g - h : ri(p.y - h + lap, p.y + p.h - lap);
    if (x < 1 || y < 1 || x + w > cols - 1 || y + h > rows - 1 || rooms.some(r => x < r.x + r.w + 1 && x + w + 1 > r.x && y < r.y + r.h + 1 && y + h + 1 > r.y)) continue;
    const save = Uint8Array.from(cell), r = put(genRoom(x, y, w, h));
    if (genJoin(p, r, cell, cols, R, ri, o, doors)) links.add(pi + ',' + (rooms.length - 1)); else { rooms.pop(); cell.set(save); }
  }
  if (rooms.length < 2) return null;
  const near = []; rooms.forEach((a, i) => rooms.forEach((b, j) => { if (j <= i || links.has(i + ',' + j)) return; const g = facing(a, b); if (g != null && g <= gapMax) near.push([i, j, g]); })); // loops: other rooms that already sit side by side
  for (let k = Math.round(rooms.length * clamp(num(o.loops, 30), 0, 100) / 100); k > 0 && near.length; k--) { const [i, j] = near.splice(ri(0, near.length - 1), 1)[0]; genJoin(rooms[i], rooms[j], cell, cols, R, ri, o, doors); }
  const cand = rooms.map((r, i) => [i, Math.min(r.w, r.h) >= 4 ? r.w * r.h : 0]).filter(([, a]) => a >= 16); if (cand.length) { const [i] = cand[ri(0, Math.min(2, cand.length - 1))]; rooms.unshift(rooms.splice(i, 1)[0]); } // the entrance is a proper room (v.0446)
  const L = { cols, rows, cell, rooms, doors: genDoorsFit(doors, cell, cols, rows), rubble: new Set(), seed: o.seed, count: rooms.length }; return o.den ? genDen(L) : L;
}
/* v.0623 (GM: mini bosses in "there own boss room dead end"): the game's boss room (o.den). One more room off an ordinary one, joined by nothing but a doorway two squares wide, in a wall the camera sees (top, else a side). If there's no space for it the map grows at the top.
   L.den = { wall, door: the double doors (a wall two squares long, L.wide), front: the squares before them, way: the doorway, in: the squares just inside }; the room itself is the last of L.rooms, with den: 1. */
function genDen(L) {
  const R = genRng(L.seed + '|den'), ri = (a, b) => a + Math.floor(R() * (b - a + 1)), W = ri(9, 10), H = ri(8, 9), S = L.rooms[0];
  for (let tries = 0; tries < 2; tries++) {
    const { cols, rows, cell } = L, fl = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && cell[y * cols + x] === 1, rock = (x0, y0, x1, y1) => { if (x0 < 0 || y0 < 0 || x1 >= cols || y1 >= rows) return false; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (cell[y * cols + x]) return false; return true; }, all = [];
    L.rooms.forEach((r, i) => { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) for (const [s, dx, dy] of [['n', 0, -1], ['w', -1, 0], ['e', 1, 0]]) {
      const ax = dy ? 1 : 0, ay = dx ? 1 : 0; if (L.canal && [0, 1].some(k => [0, 1].some(b => L.canal.has((x + ax * k - dx * b) + ',' + (y + ay * k - dy * b))))) continue; if (![-1, 0, 1, 2].every(k => fl(x + ax * k, y + ay * k)) || ![0, 1].every(k => fl(x + ax * k - dx, y + ay * k - dy)) || fl(x + dx, y + dy)) continue;
      const w = s === 'n' ? W : H, h = s === 'n' ? H : W; // it's deeper than it is wide from the sides
      for (let k = 1; k < (s === 'n' ? w : h) - 2; k++) { const X = s === 'n' ? x - k : s === 'w' ? x - 1 - w : x + 2, Y = s === 'n' ? y - 1 - h : y - k; if (X < 1 || Y < 1 || X + w > cols - 1 || Y + h > rows - 1 || !rock(X - 1 + (s === 'e' ? 0 : 0), Y - 1, X + w, Y + h)) continue;
        all.push({ s, x, y, X, Y, w, h, v: (i ? 0 : 60) + (L.last && i < 2 ? 30 : 0) + (i === L.last ? 12 : 0) /* a sewer's nest isn't next to the start, and rather not by the way out */ + (s === 'n' ? 0 : 5) + Math.abs(k - ((s === 'n' ? w : h) - 2) / 2) - Math.min(12, Math.hypot(r.cx - S.cx, r.cy - S.cy) / 3) + R() * 6 }); break; } } });
    if (all.length) { const p = all.sort((a, b) => a.v - b.v)[0], n = p.s === 'n', d = n ? -1 : p.s === 'w' ? -1 : 1, sq = (k, m) => n ? [p.x + m, p.y - k] : [p.x + d * k, p.y + m], two = k => [sq(k, 0), sq(k, 1)], r = { ...genRoom(p.X, p.Y, p.w, p.h, { shape: 'rect', q: 0, n: 1 }), den: 1 };
      genCarve(r, cell, cols); two(1).forEach(([x, y]) => { cell[y * cols + x] = 1; }); L.rooms.push(r); const e = n ? p.y : p.s === 'w' ? p.x : p.x + 1; L.den = { wall: p.s, door: n ? [p.x, e, p.x + 2, e] : [e, p.y, e, p.y + 2], front: [...two(0), ...two(-1)], way: two(1), in: [...two(2), ...two(3), ...two(4)] }; L.wide = [L.den.door]; return L; }
    const g = H + 3; L.rows = Math.min(rows + g, 80); const c2 = new Uint8Array(cols * L.rows); c2.set(cell.subarray(0, cols * (L.rows - g)), cols * g); L.cell = c2; L.rooms.forEach(r => { r.y += g; r.cy += g; }); L.doors.forEach(q => { q.y += g; }); if (L.canal) L.canal = new Map([...L.canal].map(([k, d]) => { const [x, y] = k.split(',').map(Number); return [x + ',' + (y + g), d]; }));
  }
  return L;
}
function genBig(o, two) { // v.0535: the Arena and Two big rooms layouts
  const cols = clamp(num(o.w, 32), 8, 80), rows = clamp(num(o.h, 22), 8, 60), len = clamp(num(o.hallLen, GEN_HALL_ANY), 1, GEN_HALL_ANY), R = genRng(`${o.seed}|${two ? 'halls' : 'arena'}|${cols}x${rows}|${o.shapes}|${two ? [len, o.hallW, o.loops, o.doors].join('|') : ''}`), ri = (a, b) => a + Math.floor(R() * (b - a + 1));
  const cell = new Uint8Array(cols * rows), oddP = clamp(num(o.shapes, 0), 0, 100) / 100, wide = cols >= rows, doors = [], SHAPES = ['oct', 'round', 'cross', 'notch', 'L'], halls = [];
  if (!two) halls.push(genRoom(1, 1, cols - 2, rows - 2));
  else { // the split isn't always down the middle, and the smaller room may be a bit narrower
    const span = (wide ? cols : rows) - 2, gap = Math.min(len >= GEN_HALL_ANY ? ri(3, 6) : len <= 1 ? 1 : ri(2, len), Math.max(1, span - 8)), a = clamp(Math.round((span - gap) * (.42 + R() * .16)), 4, span - gap - 4), b = span - gap - a, deep = (wide ? rows : cols) - 2, trim = ri(0, Math.floor(deep / 5)), off = ri(0, trim), first = R() < .5;
    const mk = (s, l, tr) => wide ? genRoom(1 + s, 1 + (tr ? off : 0), l, deep - (tr ? trim : 0)) : genRoom(1 + (tr ? off : 0), 1 + s, deep - (tr ? trim : 0), l);
    halls.push(mk(0, a, a < b), mk(a + gap, b, a >= b)); if (first) halls.reverse();
  }
  halls.forEach(r => { r.shape = R() < oddP ? SHAPES[ri(0, SHAPES.length - 1)] : 'rect'; r.q = ri(0, 3); r.n = ri(1, 999); genCarve(r, cell, cols); });
  if (two) { const n = 1 + Math.round(2 * clamp(num(o.loops, 30), 0, 100) / 100); let ok = false; for (let i = 0; i < n; i++) ok = genJoin(halls[0], halls[1], cell, cols, R, ri, o, doors) || ok; if (!ok) genConnect(cell, cols, rows, 1); }
  // the areas things are placed by: along the longer side for an arena (crawlers at one end), the whole second room for two
  const area = (x, y, w, h) => { let best = null, n = 0; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (cell[j * cols + i] === 1) { n++; const d = (i - x - w / 2) ** 2 + (j - y - h / 2) ** 2; if (!best || d < best.d) best = { i, j, d }; } return n >= 6 ? { x, y, w, h, cx: best.i, cy: best.j, shape: 'area' } : null; };
  const split = (x, y, w, h) => { const nx = Math.max(1, Math.round(w / 9)), ny = Math.max(1, Math.round(h / 9)), out = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x0 = x + Math.floor(w * i / nx), x1 = x + Math.floor(w * (i + 1) / nx), y0 = y + Math.floor(h * j / ny), y1 = y + Math.floor(h * (j + 1) / ny), a = area(x0, y0, x1 - x0, y1 - y0); if (a) out.push(a); } return out; };
  const H = halls[0]; let start = H, rest;
  if (two) rest = split(halls[1].x, halls[1].y, halls[1].w, halls[1].h);
  else { const L = wide ? H.w : H.h, s = Math.max(3, Math.round(L * .28)), from = Math.round(L * .42), flip = R() < .5; // start area, a clear strip, then everything else
    const cut = (a, n) => wide ? [H.x + (flip ? L - a - n : a), H.y, n, H.h] : [H.x, H.y + (flip ? L - a - n : a), H.w, n];
    start = area(...cut(0, s)) || H; rest = split(...cut(from, L - from)); if (o.whole) { start = (o.whole === 'south' ? area(H.x + (H.w >> 1) - 1, H.y + H.h - 2, 3, 2) : area(H.x, H.y + (H.h >> 1) - 1, 2, 3)) || H; rest = [area(H.x, H.y, H.w, H.h)]; } /* v.0609: the game's saferoom is laid out as one room */ }
  return { cols, rows, cell, rooms: [start, ...rest], doors: genDoorsFit(doors, cell, cols, rows), rubble: new Set(), seed: o.seed, big: true, count: halls.length };
}
/* v.0626 (GM: a sewer with "water running through the middle of the areas"): the game's tutorial area (o.sewer). Five rooms in a row, the way turning twice, joined by tunnels four squares wide. One channel two squares wide runs through all of it, from a wall of the first room to a wall of the last, with a walkway on both sides and a slab across it in every room.
   L.canal: its squares, "x,y" -> which way the water runs. L.last: the room with the way out. */
function genSewer(o) {
  const R = genRng(o.seed + '|sewer'), ri = (a, b) => a + Math.floor(R() * (b - a + 1)), D = { E: [1, 0], S: [0, 1], N: [0, -1] }; let rooms, P;
  for (let t = 0; t < 60; t++) { P = [['E', 'S', 'E', 'N'], ['E', 'N', 'E', 'S'], ['S', 'E', 'N', 'E'], ['N', 'E', 'S', 'E']][ri(0, 3)]; rooms = [genRoom(0, 0, ri(9, 11), ri(8, 9), { shape: 'rect', q: 0, n: 1 })];
    for (const d of P) { const p = rooms[rooms.length - 1], w = ri(9, 11), h = ri(8, 9), g = ri(4, 6); rooms.push(genRoom(d === 'E' ? p.x + p.w + g : p.cx - (w >> 1), d === 'E' ? p.cy - (h >> 1) : d === 'S' ? p.y + p.h + g : p.y - g - h, w, h, { shape: 'rect', q: 0, n: 1 })); }
    if (rooms.every((a, i) => rooms.every((b, j) => j <= i || a.x + a.w + 2 <= b.x || b.x + b.w + 2 <= a.x || a.y + a.h + 2 <= b.y || b.y + b.h + 2 <= a.y))) break; }
  const mx = 1 - Math.min(...rooms.map(r => r.x)), my = 1 - Math.min(...rooms.map(r => r.y)); rooms.forEach(r => { r.x += mx; r.cx += mx; r.y += my; r.cy += my; });
  const cols = Math.max(...rooms.map(r => r.x + r.w)) + 1, rows = Math.max(...rooms.map(r => r.y + r.h)) + 1, cell = new Uint8Array(cols * rows), canal = new Map(), on = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows; rooms.forEach(r => genCarve(r, cell, cols));
  P.forEach((d, i) => { const [dx, dy] = D[d], b = rooms[i + 1]; let { cx: x, cy: y } = rooms[i]; while (x !== b.cx || y !== b.cy) { for (let k = -1; k <= 2; k++) cell[(dx ? y + k : y) * cols + (dx ? x : x + k)] = 1; x += dx; y += dy; } }); // the tunnels
  const wet = (x, y, d) => { for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (on(x + i, y + j) && cell[(y + j) * cols + x + i] && !canal.has((x + i) + ',' + (y + j))) canal.set((x + i) + ',' + (y + j), d); };
  { const [dx, dy] = D[P[0]], r = rooms[0]; for (let x = dx ? r.x : r.cx, y = dx ? r.cy : dy > 0 ? r.y : r.y + r.h - 1; x !== r.cx || y !== r.cy; x += dx, y += dy) wet(x, y, P[0]); } // in from the first wall
  P.forEach((d, i) => { const [dx, dy] = D[d], b = rooms[i + 1]; let { cx: x, cy: y } = rooms[i]; while (x !== b.cx || y !== b.cy) { wet(x, y, d); x += dx; y += dy; } });
  { const d = P[3], [dx, dy] = D[d], r = rooms[4]; for (let x = r.cx, y = r.cy; x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h; x += dx, y += dy) wet(x, y, d); } // and out through the last
  rooms.forEach((r, i) => { const d = P[Math.max(0, i - 1)]; for (const k of [0, 1]) canal.delete(d === 'E' ? (r.x + 2) + ',' + (r.cy + k) : (r.cx + k) + ',' + (d === 'S' ? r.y + 2 : r.y + r.h - 3)); }); // a slab across, just past the way in
  const L = { cols, rows, cell, rooms, doors: [], rubble: new Set(), seed: o.seed, count: rooms.length, canal, last: 4 }; return o.den ? genDen(L) : L;
}
function genDungeon(o) {
  if (o.sewer) return genSewer(o);
  if (num(o.hallLen, GEN_HALL_ANY) < GEN_HALL_ANY) { const L = genPacked(o); if (L) return L; } // v.0535
  const cols = clamp(num(o.w, 32), 8, 80), rows = clamp(num(o.h, 22), 8, 60), R = genRng(`${o.seed}|${cols}x${rows}|${o.rooms}|${o.roomMax}|${o.hallW}|${o.loops}|${o.doors}|${o.features ?? 30}`), ri = (a, b) => a + Math.floor(R() * (b - a + 1));
  const cell = new Uint8Array(cols * rows), at = (x, y) => y * cols + x, inside = (x, y) => x >= 1 && y >= 1 && x < cols - 1 && y < rows - 1;
  const want = clamp(num(o.rooms, 8), 2, 40), big = clamp(num(o.roomMax, 7), 3, 16), rooms = [];
  for (let tries = 0; tries < want * 60 && rooms.length < want; tries++) {
    let [w, h] = genRoomSize(R, ri, big);
    w = Math.min(w, cols - 4); h = Math.min(h, rows - 4); if (w < 3 || h < 3) continue;
    const x = ri(1, cols - w - 1), y = ri(1, rows - h - 1);
    if (x < 1 || y < 1 || rooms.some(r => x < r.x + r.w + 2 && x + w + 2 > r.x && y < r.y + r.h + 2 && y + h + 2 > r.y)) continue;
    rooms.push({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) });
  }
  /* v.0446 (GM request): the crawlers start in an entrance room, so make the first room (the entrance) a proper room, not a
     closet or a thin gallery: the roomiest of a few early candidates moves to the front. */
  if (rooms.length >= 2) { const cand = rooms.map((r, i) => [i, Math.min(r.w, r.h) >= 4 ? r.w * r.h : 0]).filter(([, a]) => a >= 16); if (cand.length) { const [i] = cand[ri(0, Math.min(2, cand.length - 1))]; rooms.unshift(rooms.splice(i, 1)[0]); } }
  if (rooms.length < 2) { rooms.length = 0; rooms.push({ x: 1, y: 1, w: 3, h: 3, cx: 2, cy: 2 }, { x: cols - 4, y: rows - 4, w: 3, h: 3, cx: cols - 3, cy: rows - 3 }); }
  const oddP = clamp(num(o.shapes, 0), 0, 100) / 100;
  const SHAPES = ['round', 'cross', 'L', 'oct', 'T', 'U', 'diamond', 'blob', 'notch', 'blob']; // v.0445: more shapes (blobs twice as likely)
  rooms.forEach(r => { r.shape = r.w >= 6 && r.h >= 6 && R() < oddP ? SHAPES[ri(0, SHAPES.length - 1)] : r.w >= 5 && r.h >= 5 && R() < oddP * .4 ? 'notch' : 'rect'; r.q = ri(0, 3); r.n = ri(1, 999); genCarve(r, cell, cols); });
  const roomAt = (x, y) => rooms.findIndex(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  const d2 = (a, b) => (a.cx - b.cx) ** 2 + (a.cy - b.cy) ** 2, linked = [0], links = [];
  while (linked.length < rooms.length) { let best = null; for (const i of linked) rooms.forEach((r, j) => { if (linked.includes(j)) return; const d = d2(rooms[i], r); if (!best || d < best.d) best = { i, j, d }; }); links.push([best.i, best.j]); linked.push(best.j); }
  const extra = Math.round(rooms.length * clamp(num(o.loops, 30), 0, 100) / 100);
  for (let k = 0, tries = 0; k < extra && tries < 300; tries++) { const i = ri(0, rooms.length - 1), near = rooms.map((r, j) => [j, d2(rooms[i], r)]).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]).slice(0, 3); if (!near.length) break; const j = near[ri(0, near.length - 1)][0];
    if (links.some(([a, b]) => (a === i && b === j) || (a === j && b === i))) continue; links.push([i, j]); k++; }
  const hw = clamp(num(o.hallW, 1), 1, 3), doorP = clamp(num(o.doors, 70), 0, 100) / 100, doors = new Map();
  const hwMax = hw;
  for (const [i, j] of links) { // a corridor between room centres
    /* v.0445: each hallway picks its own width up to the slider (mostly narrow, some 2 wide, a few 3 wide), and about a third
       wind: a dog-leg with two turns through a point between the rooms instead of a single L. */
    const hw = Math.min(hwMax, (() => { const v = R(); return v < .55 ? 1 : v < .85 ? 2 : 3; })());
    const a = rooms[i], b = rooms[j], path = [], hFirst = R() < .5, wind = R() < .35;
    let x = a.cx, y = a.cy; const step = (tx, ty) => { while (x !== tx) { x += Math.sign(tx - x); path.push([x, y, 'h']); } while (y !== ty) { y += Math.sign(ty - y); path.push([x, y, 'v']); } };
    if (wind && Math.abs(a.cx - b.cx) > 3) { const mx = clamp(ri(Math.min(a.cx, b.cx) + 1, Math.max(a.cx, b.cx) - 1), 2, cols - 3); step(mx, a.cy); step(mx, b.cy); step(b.cx, b.cy); }
    else if (wind && Math.abs(a.cy - b.cy) > 3) { const my = clamp(ri(Math.min(a.cy, b.cy) + 1, Math.max(a.cy, b.cy) - 1), 2, rows - 3); step(a.cx, my); step(b.cx, my); step(b.cx, b.cy); }
    else if (hFirst) { step(b.cx, a.cy); step(b.cx, b.cy); } else { step(a.cx, b.cy); step(b.cx, b.cy); }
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
  const out = genDoorsFit([...doors.keys()].map(k => { const [x, y, d] = k.split(','); return { x: +x, y: +y, d }; }), cell, cols, rows);
  // features: pillars near the corners of bigger rooms (never on the lines hallways come in on), and rubble patches
  const feat = GEN_PLAIN_GROUND ? 0 : clamp(num(o.features, 30), 0, 100) / 100, rubble = new Set(), roomOf = new Map();
  rooms.forEach((r, i) => { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) roomOf.set(at(x, y), i); });
  rooms.forEach((r, i) => {
    if (r.w >= 5 && r.h >= 5 && R() < feat) for (const [x, y] of [[r.x + 1, r.y + 1], [r.x + r.w - 2, r.y + 1], [r.x + 1, r.y + r.h - 2], [r.x + r.w - 2, r.y + r.h - 2]])
      if (r.shape === 'rect' && x !== r.cx && y !== r.cy && cell[at(x, y)] === 1 && [[0, 1], [1, 0], [0, -1], [-1, 0]].every(([dx, dy]) => roomOf.get(at(x + dx, y + dy)) === i && cell[at(x + dx, y + dy)] === 1)) cell[at(x, y)] = 2;
    if (i && R() < feat) { const n = ri(1, 3); for (let k = 0; k < n; k++) { const x = ri(r.x, r.x + r.w - 1), y = ri(r.y, r.y + r.h - 1); if (cell[at(x, y)] === 1) rubble.add(`${x},${y}`); } }
  });
  return { cols, rows, cell, rooms, doors: out, rubble, seed: o.seed };
}
function genInShape(r, x, y) { // room shapes (v.0409); every shape keeps the centre square, where hallways arrive
  const dx = x - r.x, dy = y - r.y, w = r.w, h = r.h;
  if (r.shape === 'round') { const ex = (dx - (w - 1) / 2) / (w / 2), ey = (dy - (h - 1) / 2) / (h / 2); return ex * ex + ey * ey <= 1.08; }
  if (r.shape === 'cross') { const bw = Math.max(1, Math.round(w / 3)), bh = Math.max(1, Math.round(h / 3)); return Math.abs(dx - (w - 1) / 2) < bw / 2 + .6 || Math.abs(dy - (h - 1) / 2) < bh / 2 + .6; }
  if (r.shape === 'L') { const qx = r.q & 1 ? dx < Math.floor(w / 2) : dx > Math.floor(w / 2), qy = r.q & 2 ? dy < Math.floor(h / 2) : dy > Math.floor(h / 2); return !(qx && qy && x !== r.cx && y !== r.cy); }
  if (r.shape === 'oct') { const k = Math.floor(Math.min(w, h) / 3); return Math.min(dx, w - 1 - dx) + Math.min(dy, h - 1 - dy) >= k; }
  // v.0445: more shapes. Flips come from r.q; the bar of a T or U runs along the longer side and always holds the centre square.
  const fx = r.q & 1 ? w - 1 - dx : dx, fy = r.q & 2 ? h - 1 - dy : dy, wide = w >= h, a = wide ? fx : fy, b = wide ? fy : fx, A = wide ? w : h, B = wide ? h : w;
  if (r.shape === 'T') { const bar = b <= Math.floor(B / 2), stem = Math.abs(a - (A - 1) / 2) < Math.max(1, A / 6) + .5; return bar || stem; }
  if (r.shape === 'U') { const bar = b >= Math.floor(B / 2), arm = a < Math.max(1, Math.round(A / 4)) || a >= A - Math.max(1, Math.round(A / 4)); return bar || arm; }
  if (r.shape === 'diamond') { const ex = Math.abs(dx - (w - 1) / 2) / (w / 2), ey = Math.abs(dy - (h - 1) / 2) / (h / 2); return ex + ey <= 1.15; }
  if (r.shape === 'blob') { const ex = (dx - (w - 1) / 2) / (w / 2), ey = (dy - (h - 1) / 2) / (h / 2), j = ((Math.sin((x * 12.99 + y * 78.23 + r.n) * 43.7) * 4375.5) % 1 + 1) % 1; return ex * ex + ey * ey <= .78 + .5 * j; }
  if (r.shape === 'notch') { const cw = Math.max(1, Math.floor(w / 3)), ch = Math.max(1, Math.floor(h / 3)), c1 = (r.n & 3), c2 = ((r.n >> 2) & 3);
    const inCorner = c => (c & 1 ? dx >= w - cw : dx < cw) && (c & 2 ? dy >= h - ch : dy < ch); return !(inCorner(c1) || ((r.n & 16) && inCorner(c2))); }
  return true;
}
function genFlood(cell, cols, rows, sx, sy) { // the floor squares reachable from one square
  const seen = new Set([sy * cols + sx]), q = [sy * cols + sx];
  while (q.length) { const k = q.pop(), x = k % cols, y = (k / cols) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy, n = Y * cols + X; if (X >= 0 && Y >= 0 && X < cols && Y < rows && cell[n] === 1 && !seen.has(n)) { seen.add(n); q.push(n); } } }
  return seen;
}
function genPseudoRooms(cell, cols, rows, size) { // for caves and mazes: open areas in blocks, used to place the party, stairs and loot
  const out = [];
  for (let by = 1; by < rows - 2; by += size) for (let bx = 1; bx < cols - 2; bx += size) {
    const w = Math.min(size, cols - 1 - bx), h = Math.min(size, rows - 1 - by), cx0 = bx + w / 2, cy0 = by + h / 2; let n = 0, best = null;
    for (let y = by; y < by + h; y++) for (let x = bx; x < bx + w; x++) if (cell[y * cols + x] === 1) { n++; const d = (x - cx0) ** 2 + (y - cy0) ** 2; if (!best || d < best.d) best = { x, y, d }; }
    if (n >= size * size / 4 && best) out.push({ x: bx, y: by, w, h, cx: best.x, cy: best.y, shape: 'area' });
  }
  return out;
}
function genTunnel(cell, cols, a, b, hw) { let x = a[0], y = a[1]; const put = () => { for (let k = 0; k < hw; k++) { cell[y * cols + x + k] = 1; cell[(y + k) * cols + x] = 1; } };
  put(); while (x !== b[0]) { x += Math.sign(b[0] - x); put(); } while (y !== b[1]) { y += Math.sign(b[1] - y); put(); } }
function genConnect(cell, cols, rows, hw) { // join every open pocket to the biggest one with a tunnel; drop pockets too small to matter
  const regions = [], done = new Set();
  for (let k = 0; k < cell.length; k++) if (cell[k] === 1 && !done.has(k)) { const r = genFlood(cell, cols, rows, k % cols, (k / cols) | 0); r.forEach(v => done.add(v)); regions.push([...r]); }
  regions.sort((a, b) => b.length - a.length); if (!regions.length) return;
  regions.slice(1).filter(r => r.length < 6).forEach(r => r.forEach(k => { cell[k] = 0; })); // drop tiny pockets first, so no tunnel runs through one that's later erased
  const main = new Set(regions[0]);
  for (const r of regions.slice(1)) {
    if (r.length < 6) continue;
    let best = null; for (const k of r) { if (best && best.d < 3) break; const x = k % cols, y = (k / cols) | 0; for (const m of main) { const d = Math.abs(m % cols - x) + Math.abs(((m / cols) | 0) - y); if (!best || d < best.d) best = { a: [x, y], b: [m % cols, (m / cols) | 0], d }; } }
    genTunnel(cell, cols, best.a, best.b, hw); genFlood(cell, cols, rows, best.b[0], best.b[1]).forEach(v => main.add(v));
  }
}
function genCaves(o, base) { // cellular automaton caves: random rock, smoothed into organic chambers, pockets joined by tunnels
  const cols = clamp(num(o.w, 32), 8, 80), rows = clamp(num(o.h, 22), 8, 60), R = genRng(`${o.seed}|caves|${cols}x${rows}|${o.rooms}|${o.roomMax}`);
  let cell = base ? Uint8Array.from(base.cell) : new Uint8Array(cols * rows); const fill = .56 + clamp(num(o.roomMax, 7), 4, 12) * .006 + clamp(num(o.rooms, 8), 2, 24) * .002; // more and bigger chambers = more open floor
  const cave = new Uint8Array(cols * rows); for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) cave[y * cols + x] = R() < fill ? 1 : 0;
  for (let it = 0; it < 5; it++) { const nx = new Uint8Array(cols * rows); for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) { let walls = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && !cave[(y + j) * cols + x + i]) walls++; nx[y * cols + x] = walls >= 5 ? 0 : walls <= 3 ? 1 : cave[y * cols + x]; } cave.set(nx); }
  if (base) { // dungeon + caves: grow only the cave pockets that touch the dungeon, so everything stays connected
    let q = []; for (let k = 0; k < cell.length; k++) if (cell[k] === 1) q.push(k);
    for (let depth = 0; depth < 3; depth++) { const nx = []; // pockets grow at most 3 squares out from the dungeon, so rooms and halls stay readable
      for (const k of q) { const x = k % cols, y = (k / cols) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (y + dy) * cols + x + dx; if (x + dx > 0 && y + dy > 0 && x + dx < cols - 1 && y + dy < rows - 1 && !cell[n] && cave[n] && R() < .55) { cell[n] = 1; nx.push(n); } } }
      q = nx; }
    return { ...base, cell };
  }
  cell = cave; genConnect(cell, cols, rows, clamp(num(o.hallW, 1), 1, 3));
  const rooms = genPseudoRooms(cell, cols, rows, 7); if (!rooms.length) rooms.push({ x: 1, y: 1, w: cols - 2, h: rows - 2, cx: Math.floor(cols / 2), cy: Math.floor(rows / 2), shape: 'area' });
  const rubble = new Set(), feat = GEN_PLAIN_GROUND ? 0 : clamp(num(o.features, 30), 0, 100) / 100; for (let k = 0; k < cell.length; k++) if (cell[k] === 1 && R() < feat * .08) rubble.add(`${k % cols},${(k / cols) | 0}`);
  return { cols, rows, cell, rooms, doors: [], rubble, seed: o.seed };
}
function genMaze(o) { // a maze of 1-wide passages, braided by "Extra hallways", with a few rooms cut into it
  const cols = clamp(num(o.w, 32), 8, 80), rows = clamp(num(o.h, 22), 8, 60), R = genRng(`${o.seed}|maze|${cols}x${rows}|${o.rooms}|${o.loops}`), ri = (a, b) => a + Math.floor(R() * (b - a + 1));
  const cell = new Uint8Array(cols * rows), mw = Math.floor((cols - 1) / 2), mh = Math.floor((rows - 1) / 2), seen = new Set(), st = [[0, 0]]; seen.add('0,0'); cell[cols + 1] = 1;
  while (st.length) { const [x, y] = st[st.length - 1], nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy, dx, dy]).filter(([X, Y]) => X >= 0 && Y >= 0 && X < mw && Y < mh && !seen.has(X + ',' + Y));
    if (!nb.length) { st.pop(); continue; } const [X, Y, dx, dy] = nb[ri(0, nb.length - 1)]; seen.add(X + ',' + Y); cell[(2 * y + 1 + dy) * cols + 2 * x + 1 + dx] = 1; cell[(2 * Y + 1) * cols + 2 * X + 1] = 1; st.push([X, Y]); }
  const braid = clamp(num(o.loops, 30), 0, 100) / 100; for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) if (!cell[y * cols + x] && (x + y) % 2 === 1 && R() < braid * .25) { const h = cell[y * cols + x - 1] && cell[y * cols + x + 1], v = cell[(y - 1) * cols + x] && cell[(y + 1) * cols + x]; if (h || v) cell[y * cols + x] = 1; }
  const rooms = [], want = Math.max(2, Math.round(clamp(num(o.rooms, 8), 2, 24) / 2));
  for (let t = 0; t < want * 30 && rooms.length < want; t++) { const w = ri(5, Math.max(6, Math.min(8, num(o.roomMax, 7)))), h = ri(5, Math.max(6, Math.min(8, num(o.roomMax, 7)))), x = ri(1, cols - w - 1), y = ri(1, rows - h - 1);
    if (rooms.some(r => x < r.x + r.w + 1 && x + w + 1 > r.x && y < r.y + r.h + 1 && y + h + 1 > r.y)) continue; rooms.push({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1), shape: 'rect' });
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) cell[j * cols + i] = 1; }
  return { cols, rows, cell, rooms, doors: [], rubble: new Set(), seed: o.seed };
}
function genSpecials(L, o) { // the stairwell (the far end) and the saferoom (a mid-way room with a wall on top for its glowing doorway)
  L.special = new Map(); L.safeRoom = -1; const fl = (x, y) => x >= 0 && y >= 0 && x < L.cols && y < L.rows && L.cell[y * L.cols + x] === 1;
  const mask = (x, y) => (!fl(x, y - 1) ? 1 : 0) | (!fl(x + 1, y) ? 2 : 0) | (!fl(x, y + 1) ? 4 : 0) | (!fl(x - 1, y) ? 8 : 0);
  const d = (r) => (r.cx - L.rooms[0].cx) ** 2 + (r.cy - L.rooms[0].cy) ** 2, order = L.rooms.map((r, i) => i).slice(1).filter(i => !L.rooms[i].den).sort((a, b) => d(L.rooms[b]) - d(L.rooms[a]));
  const cellsOf = r => { const out = []; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (fl(x, y)) out.push([x, y]); return out; };
  if (o.stairs && order.length) { if (L.last) order.unshift(L.last); const r = L.rooms[order[0]], c = cellsOf(r).find(([x, y]) => !mask(x, y) && !(L.canal && L.canal.has(x + ',' + y))) || [r.cx, r.cy]; L.special.set(c.join(','), 'stairs'); L.stairsAt = c; L.stairRoom = order[0]; }
  /* v.0458 (GM ruling): saferooms are an Explore thing; battle maps never get one (the ⛺ checkbox is gone from the generator). */
  if (o.safe && state.mode === 'explore' && order.length > 1) { for (const i of order.slice(1).reverse()) { const c = cellsOf(L.rooms[i]).find(([x, y]) => mask(x, y) === 1); if (c) { L.special.set(c.join(','), 'safe'); L.safeRoom = i; break; } } }
  return L;
}
function genLayout(o) { // v.0409: pick the layout (the biome's own unless the GM chose one)
  o = genFull(o);
  const lay = genLay(o);
  const L = GEN_BIG.includes(lay) ? genBig(o, lay === 'halls') : lay === 'caves' ? genCaves(o) : lay === 'maze' ? genMaze(o) : lay === 'mixed' ? genCaves(o, genDungeon(o)) : genDungeon(o);
  L.layout = lay; return genSpecials(L, o);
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
  for (const w of L.wide || []) walls.push([...w, 'door']); // v.0623: a boss's double doors
  return walls;
}
// ---- art ----
const GEN_ART = { theme: null, set: null, borrowed: false }; // a cut Gemini tile set: { floor: [img], wall1: [img], corner: [img], corr: [img], dead: [img], rock: [img], door: [img] }
function genLoadArt(theme) { // assets/tiles/<theme>/manifest.json, written by tools/cut_tiles.py; a theme without its own sheets tints the stone set
  if (GEN_ART.theme === theme) return Promise.resolve(GEN_ART.set);
  const want = theme; GEN_ART.theme = theme; GEN_ART.set = null; GEN_ART.borrowed = false; theme = (GEN_THEMES[theme] || {}).tiles || theme;
  return fetch(`assets/tiles/${theme}/manifest.json`).then(r => r.ok ? r : fetch('assets/tiles/stone/manifest.json').then(x => (x.ok && (theme = 'stone', GEN_ART.borrowed = want !== 'stone'), x))).then(r => r.ok ? r.json() : null).then(m => {
    if (!m || !m.tiles) return null; const set = {};
    const got = m.tiles.map(() => null);
    const load = f => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = `assets/tiles/${theme}/${f}`; });
    const tex = Object.entries(m.textures || {}); // v.0412: seamless ground textures (tools/add_texture.py) for the continuous floor
    const fw = m.flatwalls, fwl = fw ? [...fw.straight.map((f, i) => ['s', i, f]), ...Object.entries(fw.corners).flatMap(([st, ds]) => Object.entries(ds).map(([d, f]) => [st, d, f]))] : []; // v.0421: flat top-down walls
    if (fw) set.fw = { thick: fw.thick, centre: fw.centre, straight: [], corners: {} };
    if (m.doors) set.doorArt = { ...m.doors, dir: theme };
    if (m.puddles) set.puddleArt = { list: m.puddles, dir: theme }; // v.0434: see-through water puddles (tools/cut_puddles.py), drawn by 1568-gen-puddles
    if (m.lights) set.lightArt = { ...m.lights, dir: theme }; // v.0427: torches and braziers (tools/cut_lights.py); doors above: v.0426 live door pieces (tools/cut_doors.py), drawn by 1566-gen-doors
    const wl = Object.entries(m.walls || {}).filter(([k]) => k !== 'thick'); if (m.walls && m.walls.thick) set.wthick = m.walls.thick; // v.0417: walls-only pieces (tools/cut_walls.py)
    return Promise.all([...m.tiles.map((t, i) => load(t.file).then(im => { got[i] = im; })), ...tex.map(([k, fs]) => Promise.all(fs.map(load)).then(ims => { ims = ims.filter(Boolean); if (ims.length) set['tex_' + k] = ims; })), ...fwl.map(([a, b, f]) => load(f).then(im => { if (!im) return; if (a === 's') set.fw.straight.push(im); else (set.fw.corners[a] = set.fw.corners[a] || {})[b] = im; })), ...wl.map(([k, fs]) => Promise.all(fs.map(load)).then(ims => { ims = ims.filter(Boolean); if (ims.length) set['wl_' + k] = ims; }))])
      .then(() => { m.tiles.forEach((t, i) => { if (got[i]) (set[t.kind] = set[t.kind] || []).push(got[i]); }); return (GEN_ART.set = Object.keys(set).length ? set : null); }); // manifest order, so a seed always draws the same art
  }).then(set => { if (!set || (set.doorArt && set.lightArt && set.puddleArt) || theme === 'stone') return set; // v.0426: biomes without door art borrow Stone's (GM: polish Stone first)
    return fetch('assets/tiles/stone/manifest.json').then(r => r.json()).then(m => { if (m.doors && !set.doorArt) set.doorArt = { ...m.doors, dir: 'stone' }; if (m.lights && !set.lightArt) set.lightArt = { ...m.lights, dir: 'stone' }; if (m.puddles && !set.puddleArt) set.puddleArt = { list: m.puddles, dir: 'stone' }; return set; }).catch(() => set); }).catch(() => null);
}
/* ---------- v.0434 (GM request): pools drawn as the GM's painted puddles ----------
   A pool picks a puddle from the biome's puddle sheet (tools/cut_puddles.py), turns and mirrors it at random, and sizes it to
   the pool (about 2 to 5 squares across). The puddle's shape mask then becomes the water itself, ¼-square by ¼-square, so the
   water the players see is exactly the water the rules use (difficult terrain etc., via the usual >50% rule per square).
   It only fits inside its own room's floor: if any part would spill past a wall or onto a set piece, other spots, shapes and
   smaller sizes are tried, and if none fits the old round pool is painted instead. Returns true when a puddle went down. */
function genPuddle(PA, pools, c, rad, R, Fm, floorOK, another, room, pud, opt = {}) {
  for (let tries = 0; tries < 16; tries++) {
    if (tries && tries % 3 === 0) c = another() || c; // a few spots in the room
    const pd = opt.same ? opt.same.pd : pools[Math.floor(R() * pools.length)], k = opt.same ? opt.same.k : Math.floor(R() * 4), flip = opt.same ? opt.same.flip : R() < .5, span = opt.span ? Math.max(2, opt.span - Math.floor(tries / 3) * .5) : Math.max(2, rad * 2 + 1 - Math.floor(tries / 4)) + (tries < 8 && R() < .4 ? 1 : 0);
    const sc = span / Math.max(pd.w, pd.h); let sw = pd.w * sc, sh = pd.h * sc;
    if (opt.box) { const sh0 = Math.max(1.5, opt.box.w - tries * .35), sv0 = Math.max(1.5, opt.box.h - tries * .35); sw = k % 2 ? sv0 : sh0; sh = k % 2 ? sh0 : sv0; } // stretched to fill a box (deep rooms)
    if (opt.same) { sw = opt.same.w * opt.same.f; sh = opt.same.h * opt.same.f; } // the same puddle, smaller, centred in the first
    const bw = k % 2 ? sh : sw, bh = k % 2 ? sw : sh; // size in squares, then the box it fills once turned
    const fit = (v, lo, len, sz) => sz >= len ? lo + (len - sz) / 2 : Math.min(Math.max(v, lo + .1), lo + len - sz - .1); // kept inside the room's box
    const ox = opt.same ? opt.same.cx - bw / 2 : fit(c[0] + .5 - bw / 2 + (tries && !opt.box ? (R() - .5) : 0), room.x, room.w, bw), oy = opt.same ? opt.same.cy - bh / 2 : fit(c[1] + .5 - bh / 2 + (tries && !opt.box ? (R() - .5) : 0), room.y, room.h, bh), N = pd.mask.length, cells = [];
    const got = genMaskCells(pd, k, flip, sw, sh, ox, oy, (x, y, q) => floorOK(x, y) && (!opt.within || opt.within.has(q))); if (!got || got.length < WSUB * WSUB) continue; cells.push(...got);
    cells.forEach(q => { Fm[q] = opt.kind || 'water'; });
    pud.push({ dir: PA.dir, f: pd.file, x: ox, y: oy, w: sw, h: sh, k, flip, cells, ...(opt.kind === 'deep' ? { deep: true } : {}) });
    cells.shape = { pd, k, flip, w: sw, h: sh, cx: ox + bw / 2, cy: oy + bh / 2 };
    return cells;
  }
  return false;
}
// the quarter-squares a puddle picture covers where it lies (null when any of them isn't allowed)
function genMaskCells(pd, k, flip, sw, sh, ox, oy, okAt) {
  const bw = k % 2 ? sh : sw, bh = k % 2 ? sw : sh, N = pd.mask.length, cells = [];
  for (let fy = Math.floor(oy * WSUB + 1e-6); fy < Math.ceil((oy + bh) * WSUB - 1e-6); fy++) for (let fx = Math.floor(ox * WSUB + 1e-6); fx < Math.ceil((ox + bw) * WSUB - 1e-6); fx++) {
    let X = (fx + .5) / WSUB - (ox + bw / 2), Y = (fy + .5) / WSUB - (oy + bh / 2); // from the box centre, turned back to the sprite's own frame
    for (let q = 0; q < k; q++) { const t = X; X = Y; Y = -t; }
    if (flip) X = -X;
    const u = Math.floor((X / sw + .5) * N), v = Math.floor((Y / sh + .5) * N); if (u < 0 || v < 0 || u >= N || v >= N || pd.mask[v][u] !== '1') continue;
    if (!okAt(Math.floor(fx / WSUB), Math.floor(fy / WSUB), CK(fx, fy))) return null;
    cells.push(CK(fx, fy));
  }
  return cells;
}
/* ---------- v.0540 (GM: water should "hit the wall more and have like flat edge at the wall", and "all be stitched together for
   variable sizes") ----------
   All water on a generated map is now one stitched sheet per pool, any shape and size (genWaterSheet below). A pool is a few round
   patches run together: three in four start at a wall and spread along it, the rest lie out in the room. */
function genPoolPatches(own, fl, R) {
  const D = [[0, -1], [1, 0], [0, 1], [-1, 0]], cells = [...own].map(k => k.split(',').map(Number)), edge = cells.flatMap(([x, y]) => D.map((d, s) => [x, y, s]).filter(([, , s]) => !fl(x + D[s][0], y + D[s][1])));
  const big = Math.min(3.2, Math.max(1.1, Math.sqrt(cells.length) * .32)), wall = edge.length && R() < .75, n = 2 + Math.floor(R() * 3), out = [];
  const [x, y, s] = wall ? edge[Math.floor(R() * edge.length)] : [...cells[Math.floor(R() * cells.length)], 0], ang = wall ? (s % 2 ? Math.PI / 2 : 0) : R() * Math.PI; let px = x + .5 + (wall ? D[s][0] * .4 : 0), py = y + .5 + (wall ? D[s][1] * .4 : 0);
  for (let i = 0; i < n; i++) { const r = Math.max(.9, big * (.55 + R() * .5)); out.push([px, py, r]); const st = r * (.7 + R() * .6), a = ang + (R() - .5) * .7; px += Math.cos(a) * st; py += Math.sin(a) * st; }
  return (px, py, w) => out.some(([x, y, r]) => Math.hypot(px - x, py - y) < r + w * .35);
}
/* Flooded and deep-water rooms fill right up to their walls. The water is any set of quarter-squares, painted
   as one sheet from the GM's all-water picture (genFillPic in 1568): flat against rock, a ragged shore where it meets open floor.
   Half the flooded rooms lie under water from one wall to about the middle, the rest all over; doorways and set pieces keep a
   dry lip. Deep rooms get a darker deep middle about a square in from the edge. */
function genWaterSheet(L, cs, R, Fm, dir, pud, deep, inside) {
  const fl = (x, y) => x >= 0 && y >= 0 && x < L.cols && y < L.rows && L.cell[y * L.cols + x] === 1, own = new Set(cs.map(q => q.join(','))), sp = L.special || new Set();
  const ok = (x, y) => own.has(`${x},${y}`) && !sp.has(`${x},${y}`), xs = cs.map(q => q[0]), ys = cs.map(q => q[1]), bx = Math.min(...xs), by = Math.min(...ys), bw = Math.max(...xs) - bx + 1, bh = Math.max(...ys) - by + 1;
  const a = R() * 6.3, b = R() * 6.3, side = Math.floor(R() * 4), half = !inside && R() < .5 && !deep && Math.min(bw, bh) > 3, frac = .5 + R() * .2, wob = (x, y) => .5 * Math.sin(x * 1.3 + a + Math.sin(y * .9)) + .35 * Math.sin(y * 1.7 + b) + .2 * Math.sin((x + y) * 3.1 + a), wet = new Set(), rock = new Set();
  for (const [x, y] of cs) { if (!ok(x, y)) continue; const dry = [];
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (!ok(x + i, y + j)) { if (fl(x + i, y + j)) dry.push([x + i, y + j]); else rock.add(CK(x + i, y + j)); }
    for (let j = 0; j < WSUB; j++) for (let i = 0; i < WSUB; i++) { const px = x + (i + .5) / WSUB, py = y + (j + .5) / WSUB, w = wob(px, py);
      if (dry.some(([u, v]) => Math.hypot(Math.max(u - px, 0, px - u - 1), Math.max(v - py, 0, py - v - 1)) < .45 + .3 * w)) continue;
      if (inside && !inside(px, py, w)) continue;
      if (half) { const t = [py - by, bx + bw - px, by + bh - py, px - bx][side]; if (t > frac * (side % 2 ? bw : bh) + w * .8) continue; }
      wet.add(CK(x * WSUB + i, y * WSUB + j)); } }
  if (wet.size < WSUB * WSUB) return false;
  if (inside) { const q0 = new Set([...wet]), go = [[...wet][Math.floor(wet.size / 2)]]; q0.delete(go[0]); const keep = new Set(go); while (go.length) { const [x, y] = go.pop().split(',').map(Number); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = CK(x + i, y + j); if (q0.delete(k)) { keep.add(k); go.push(k); } } } wet.clear(); keep.forEach(k => wet.add(k)); if (wet.size < WSUB * WSUB) return false; } // one pool, no stray drops
  const wx = [...wet].map(q => Math.floor(q.split(',')[0] / WSUB)), wy = [...wet].map(q => Math.floor(q.split(',')[1] / WSUB)), x0 = Math.min(...wx), y0 = Math.min(...wy), W = Math.max(...wx) - x0 + 1, H = Math.max(...wy) - y0 + 1;
  const box = { dir, fill: true, x: x0, y: y0, w: W, h: H, k: 0, flip: false }; wet.forEach(q => { Fm[q] = 'water'; }); pud.push({ ...box, cells: [...wet], rock: [...rock] });
  if (deep) { const r0 = Math.min(1, Math.min(bw, bh) / 2 - .6), core = [...wet].filter(q => { const [x, y] = q.split(',').map(Number), r = Math.max(.6, r0 + .3 * wob(x / WSUB, y / WSUB)) * WSUB, n = Math.ceil(r); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (i * i + j * j < r * r && !wet.has(CK(x + i, y + j))) return false; return true; });
    if (core.length >= WSUB * WSUB / 2) { core.forEach(q => { Fm[q] = 'deep'; }); pud.push({ ...box, cells: core, rock: [], deep: true }); } }
  return true;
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
/* ---------- v.0412 (GM request): continuous floor. Gemini paints every square tile as its own little picture, so open floor
   built from tiles looked like a patchwork: cracks and stone patterns stopped at every square. When a biome has a seamless
   floor texture (tools/add_texture.py), the map is painted in layers instead:
   1. one continuous floor under every open square (the texture spans GEN_TEX_SQ squares, then repeats);
   2. walls: only the wall strip of the biome's wall tiles, laid along each side where floor meets rock, its inner edge faded
      into the floor so no tile edge shows;
   3. details as stickers with soft round edges: stairs, the saferoom tile, pillars, rubble, and now and then a decorated floor
      square (bones, puddles, cracks).
   Only the painting changes: walls, doors, line of sight and movement come from the same map data as before. ---------- */
const GEN_TORCH_ONLY = true; // v.0443: wall torches only (GM's newest four)
const GEN_TEX_SQ = 6, GEN_ROCK_SQ = 8, GEN_LIGHT_SIZE = { wall: .47, wallx: .47, corner: .47, stand: .8 } /* v.0446 (GM): torches at about 2/3 of their old size */;
/* ---------- v.0417 (GM request): real wall pieces. The GM made a walls-only Gemini sheet (straight walls, inside corners,
   outside corners on magenta), cut by tools/cut_walls.py into transparent pieces with their painted thickness measured.
   They're drawn the way the art was painted, a three-quarter view: a wall along the top of a room shows its cap and face
   (thicker, "top"), walls on the sides and bottom show their edge (thinner, "side"). Each wall straddles its wall line,
   GEN_WALL_OUT of it sitting in the rock, so a 1-square hallway keeps most of its floor. Inside corners use the inside-corner
   art, outside corners (where a wall turns around a block of rock) get the corner block, so wall runs always meet cleanly. ---------- */
/* ---------- v.0421 (GM request): walls fully top-down. The three-quarter walls showed their faces, which made every turn
   and every hallway join look wrong; with only the tops showing, a wall looks the same from every side. Pieces come from
   the GM's flat corner sheet (tools/cut_flatwalls.py): five corner styles in four directions, and straight runs cut from
   their arms. Each wall sits centred on its wall line (half over the rock, half over the floor). Wherever two walls meet at
   a corner point (inside or outside corner, it's the same piece) the corner piece for those two directions goes on top.
   The generator's "Corners" choice picks the style (Posts, Bevelled, Towers, Angled, or Mixed). ---------- */
const GEN_FLAT_SCALE = 1.2; // the art's walls are a bit thin at map size; draw them 20% larger
function genFlatWalls(g, L, set, ground, R) {
  const s = GEN_PX, fw = set.fw, K = GEN_FLAT_SCALE, tw = fw.thick * K * s, c = fw.centre;
  // straight runs: one repeating band per direction, anchored to the map so neighbouring squares continue each other
  const band = fw.straight[0], bl = tw * band.naturalWidth / band.naturalHeight;
  const mk = (rot) => { const cv = document.createElement('canvas'); cv.width = Math.round(rot ? tw : bl); cv.height = Math.round(rot ? bl : tw); const cg = cv.getContext('2d');
    if (rot) { cg.translate(cv.width, 0); cg.rotate(Math.PI / 2); } cg.drawImage(band, 0, 0, bl, tw); return g.createPattern(cv, rot ? 'repeat-y' : 'repeat-x'); };
  const hp = mk(false), vp = mk(true);
  const wallH = (x0, y) => { g.save(); g.translate(0, y - tw / 2); g.fillStyle = hp; g.fillRect(x0, 0, s, tw); g.restore(); };
  const wallV = (x, y0) => { g.save(); g.translate(x - tw / 2, 0); g.fillStyle = vp; g.fillRect(0, y0, tw, s); g.restore(); };
  for (let y = 0; y <= L.rows; y++) for (let x = 0; x < L.cols; x++) if (ground(x, y - 1) !== ground(x, y)) wallH(x * s, y * s);
  for (let y = 0; y < L.rows; y++) for (let x = 0; x <= L.cols; x++) if (ground(x - 1, y) !== ground(x, y)) wallV(x * s, y * s);
  // corners
  const styles = Object.keys(fw.corners).filter(k => k !== 'crumbling'), pickStyle = () => L.corner === 'mixed' || !fw.corners[L.corner] ? genPick(styles, R) : L.corner;
  const at = { rd: [c, c], ld: [1 - c, c], ru: [c, 1 - c], lu: [1 - c, 1 - c] }, win = .34; // window of art kept around the corner point
  const corner = (vx, vy, d) => { const sty = pickStyle(), im = fw.corners[sty] && fw.corners[sty][d]; if (!im) return;
    const [ax, ay] = at[d], W = im.naturalWidth, H = im.naturalHeight, x0 = Math.max(0, ax - win), y0 = Math.max(0, ay - win), x1 = Math.min(1, ax + win), y1 = Math.min(1, ay + win), S = K * s;
    g.drawImage(im, x0 * W, y0 * H, (x1 - x0) * W, (y1 - y0) * H, vx * s + (x0 - ax) * S, vy * s + (y0 - ay) * S, (x1 - x0) * S, (y1 - y0) * S); };
  for (let vy = 0; vy <= L.rows; vy++) for (let vx = 0; vx <= L.cols; vx++) {
    const up = ground(vx - 1, vy - 1) !== ground(vx, vy - 1), down = ground(vx - 1, vy) !== ground(vx, vy);
    const left = ground(vx - 1, vy - 1) !== ground(vx - 1, vy), right = ground(vx, vy - 1) !== ground(vx, vy);
    if (!((left || right) && (up || down))) continue; // a straight run carries on: no corner
    if (right && down) corner(vx, vy, 'rd'); if (left && down) corner(vx, vy, 'ld'); if (right && up) corner(vx, vy, 'ru'); if (left && up) corner(vx, vy, 'lu');
  }
}
const GEN_WALL_OUT = .45;
function genWallPieces(g, L, set, ground, R) {
  const s = GEN_PX, th = set.wthick, T = th.top * s, S = th.side * s, B = (th.bottom || th.side) * s, f = GEN_WALL_OUT, e = .07; // v.0419: bottom walls as thick as painted
  const st = genPick, img = set.wl_straight, inner = set.wl_inner, outer = set.wl_outer;
  const wall = (x, y, k) => { // one straight piece along side k (0 N, 1 E, 2 S, 3 W) of floor square x,y
    const im = st(img, R), t = k === 0 ? T : k === 2 ? B : S, x0 = x * s, y0 = y * s;
    const cx = k === 1 ? x0 + s - (1 - f) * t + t / 2 : k === 3 ? x0 - f * t + t / 2 : x0 + s / 2;
    const cy = k === 0 ? y0 - f * t + t / 2 : k === 2 ? y0 + s - (1 - f) * t + t / 2 : y0 + s / 2;
    g.save(); g.translate(cx, cy); g.rotate([0, 1, 2, -1][k] * Math.PI / 2); if (R() < .5) g.scale(-1, 1);
    g.drawImage(im, 0, 0, im.naturalWidth, im.naturalHeight * th.top, -s / 2, -t / 2, s, t); g.restore(); };
  for (let y = 0; y < L.rows; y++) for (let x = 0; x < L.cols; x++) if (ground(x, y))
    [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([dx, dy], k) => { if (!ground(x + dx, y + dy)) wall(x, y, k); });
  // inside corners: both sides of a square's corner are walls. v.0419: each direction uses the corner painted for it
  // (second corner sheet: bottom-left, bottom-right, top-right); a direction with no art mirrors the top-left one.
  const innerFor = { '-1,-1': set.wl_inner, '1,-1': set.wl_innerTR, '-1,1': set.wl_innerBL, '1,1': set.wl_innerBR };
  const art = { top: th.top, side: th.side, bottom: th.bottom || th.side };
  if (inner) for (let y = 0; y < L.rows; y++) for (let x = 0; x < L.cols; x++) if (ground(x, y)) [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([mx, my]) => {
    if (ground(x + mx, y) || ground(x, y + my)) return;
    const own = innerFor[mx + ',' + my], pool = own || inner, im = st(pool, R), vt = my < 0 ? T : B;
    const cx = mx < 0 ? x * s - f * S : (x + 1) * s + f * S, cy = my < 0 ? y * s - f * T : (y + 1) * s + f * B;
    const W = im.naturalWidth, H = im.naturalHeight, aw = art.side + e, ah = (own ? (my < 0 ? art.top : art.bottom) : art.top) + e;
    g.save(); g.translate(cx, cy);
    if (own) { // painted for this corner: crop the corner of the art that sits on the outside corner point
      g.drawImage(im, mx < 0 ? 0 : W * (1 - aw), my < 0 ? 0 : H * (1 - ah), W * aw, H * ah, mx < 0 ? 0 : -(S + e * s), my < 0 ? 0 : -(vt + e * s), S + e * s, vt + e * s);
    } else { g.scale(-mx, -my); g.drawImage(im, 0, 0, W * aw, H * ah, 0, 0, S + e * s, vt + e * s); }
    g.restore(); });
  // outside corners: three open squares around a corner point and one rock square. v.0418 (GM: the corner blocks looked
  // like patches): the wall running along the room carries on past the corner and stops with the finished wall end from
  // the sheet, drawn over the end of the side wall, like a real wall turning a corner. The block is only a fallback.
  const endL = set.wl_endL && set.wl_endL[0], endR = set.wl_endR && set.wl_endR[0];
  for (let vy = 1; vy < L.rows; vy++) for (let vx = 1; vx < L.cols; vx++) {
    const q = [ground(vx - 1, vy - 1), ground(vx, vy - 1), ground(vx - 1, vy), ground(vx, vy)]; if (q.filter(Boolean).length !== 3) continue;
    const rockUp = !q[0] || !q[1], rockLeft = !q[0] || !q[2], X = vx * s, Y = vy * s, h = rockUp ? T : B;
    const y0 = rockUp ? Y - f * T : Y - (1 - f) * B, im = rockLeft ? endL : endR;
    const cArt = rockUp ? (rockLeft ? set.wl_innerBR : set.wl_innerBL) : (rockLeft ? set.wl_innerTR : set.wl_inner);
    if (cArt) { // v.0420 (GM request): where a hallway meets a room, use the painted corner whose two arms run along the two walls
      const ci = st(cArt, R), W = ci.naturalWidth, H = ci.naturalHeight, ee = .14, aw = th.side + ee, ah = (rockUp ? (rockLeft || true ? (th.bottom || th.side) : 0) : th.top) + ee;
      const xo = rockLeft ? X + (1 - f) * S : X - (1 - f) * S, yo = rockUp ? Y + (1 - f) * T : Y - (1 - f) * B, dw = S + ee * s, dh = h + ee * s;
      // the art's corner sits on the floor side of the turn; its arms reach back toward the rock
      g.drawImage(ci, rockLeft ? W * (1 - aw) : 0, rockUp ? H * (1 - ah) : 0, W * aw, H * ah, rockLeft ? xo - dw : xo, rockUp ? yo - dh : yo, dw, dh);
    } else if (im && th.endL && th.endR) {
      const w = .4, sw = w * im.naturalWidth, sx = rockLeft ? th.endL * im.naturalWidth - sw : th.endR * im.naturalWidth; // art just before/after the finished end
      const xe = rockLeft ? X + (1 - f) * S : X - (1 - f) * S, dx = rockLeft ? xe - w * s : xe;
      g.save(); if (!rockUp) { g.translate(0, y0 + h / 2); g.scale(1, -1); g.translate(0, -(y0 + h / 2)); }
      g.drawImage(im, sx, 0, sw, im.naturalHeight * th.top, dx, y0, w * s, h); g.restore();
    } else if (outer) {
      const x0 = rockLeft ? X - f * S : X - (1 - f) * S, imb = st(outer, R), b = th.block || .5;
      g.drawImage(imb, 0, 0, imb.naturalWidth * b, imb.naturalHeight * b, x0, y0, S, h);
    }
  }
}
function genLayered(g, L, theme, set, ground, fl) {
  const s = GEN_PX, R = genRng(L.seed + '|layers'), organic = !!(GEN_THEMES[theme] || {}).organic, band = (GEN_THEMES[theme] || {}).band || .24;
  // 0. v.0425 (GM request): the solid rock between rooms is one continuous texture too (it showed a square pattern as tiles),
  //    spread wider than the floor (GEN_ROCK_SQ squares) and darkened so the rooms stand out against it.
  if (set.tex_rock) { const P2 = s * GEN_ROCK_SQ, rc = document.createElement('canvas'); rc.width = rc.height = P2; rc.getContext('2d').drawImage(genPick(set.tex_rock, R), 0, 0, P2, P2);
    const rp = g.createPattern(rc, 'repeat'), rx = Math.floor(R() * P2), ry = Math.floor(R() * P2);
    g.save(); g.beginPath(); for (let y = 0; y < L.rows; y++) for (let x = 0; x < L.cols; x++) if (!ground(x, y)) g.rect(x * s, y * s, s, s);
    g.clip(); g.save(); g.translate(-rx, -ry); g.fillStyle = rp; g.fillRect(rx, ry, L.cols * s, L.rows * s); g.restore();
    g.fillStyle = 'rgba(8,8,10,.5)'; g.fillRect(0, 0, L.cols * s, L.rows * s); g.restore(); }
  // 1. the floor
  const SQ = (GEN_THEMES[theme] || {}).texSq || GEN_TEX_SQ, P = s * SQ, pc = document.createElement('canvas'); pc.width = pc.height = P; pc.getContext('2d').drawImage(genPick(set.tex_floor, R), 0, 0, P, P);
  const snap = organic ? 1 : s, pat = g.createPattern(pc, 'repeat'), ox = Math.floor(R() * SQ) * s * (organic ? 0 : 1) + (organic ? Math.floor(R() * P) : 0), oy = organic ? Math.floor(R() * P) : Math.floor(R() * SQ) * s; // v.0415: brick, tile and carpet shift by whole squares, so carpet squares and tile grout line up with the map grid
  g.save(); g.beginPath(); for (let y = 0; y < L.rows; y++) for (let x = 0; x < L.cols; x++) if (ground(x, y)) g.rect(x * s, y * s, s, s);
  g.clip(); g.translate(-ox, -oy); g.fillStyle = pat; g.fillRect(ox, oy, L.cols * s, L.rows * s); g.restore();
  if (set.tex_walk && L.walk) genWalkPaint(g, L, set.tex_walk[0], s); // v.0599: a street's sidewalk (1603)
  // 2. walls
  if (GEN_PLAIN_GROUND) { /* v.0493: no painted wall edging */ } else if (set.fw && set.fw.straight.length) genFlatWalls(g, L, set, ground, R); else if (set.wl_straight && set.wthick) genWallPieces(g, L, set, ground, R); else {
  // 2. wall strips, cut from the top of each wall1 tile and faded out toward the room. Two passes: first every strip with its
    //    fade, then only the solid wall part on top, so one wall's faded edge never smears over a neighbouring wall.
    const deep = band * 1.4, bs = Math.round(s * band), cut = (im, h, fade) => { const c = document.createElement('canvas'); c.width = s; c.height = Math.ceil(s * h); const cg = c.getContext('2d');
      cg.drawImage(im, 0, 0, im.naturalWidth, im.naturalHeight * h, 0, 0, s, c.height);
      if (fade) { const gr = cg.createLinearGradient(0, s * band * .8, 0, c.height); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); cg.globalCompositeOperation = 'destination-in'; cg.fillStyle = gr; cg.fillRect(0, 0, s, c.height); }
      return c; };
    const strips = (set.wall1 || []).map(im => ({ full: cut(im, deep, true), solid: cut(im, band, false) }));
    const runs = []; // [x, y, side, strip, mirrored]
    if (strips.length) for (let y = 0; y < L.rows; y++) for (let x = 0; x < L.cols; x++) if (ground(x, y)) [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([dx, dy], k) => { if (!ground(x + dx, y + dy)) runs.push([x, y, k, genPick(strips, R), R() < .5]); });
    const put = (x, y, k, c, mir) => { g.save(); g.translate(x * s + s / 2, y * s + s / 2); g.rotate(k * Math.PI / 2); if (mir) g.scale(-1, 1); g.drawImage(c, -s / 2, -s / 2); g.restore(); };
    runs.forEach(([x, y, k, st, mir]) => put(x, y, k, st.full, mir)); runs.forEach(([x, y, k, st, mir]) => put(x, y, k, st.solid, mir));
    // v.0413 (GM request): clean corners. Inside corners (walls on both sides of a square's corner) get the real corner join cut
    // from the biome's corner tile; outside corners (a rock square poking in diagonally) get a solid block of wall so the two
    // wall ends meet instead of leaving a notch. These replace the old corner caps, which stuck out like posts.
    const cornerArt = set.corner && set.corner[0], w1 = set.wall1 && set.wall1[0], patch = (x, y, q, draw) => { // q: 0 top-left, 1 top-right, 2 bottom-right, 3 bottom-left (quarter turns)
      g.save(); g.translate(x * s + s / 2, y * s + s / 2); g.rotate(q * Math.PI / 2); g.translate(-s / 2, -s / 2); draw(); g.restore(); };
    for (let y = 0; y < L.rows; y++) for (let x = 0; x < L.cols; x++) if (ground(x, y)) for (let q = 0; q < 4; q++) {
      const [ax, ay] = [[0, -1], [1, 0], [0, 1], [-1, 0]][q], [bx, by] = [[-1, 0], [0, -1], [1, 0], [0, 1]][q]; // the two sides that meet at corner q
      const wa = !ground(x + ax, y + ay), wb = !ground(x + bx, y + by), diag = !ground(x + ax + bx, y + ay + by);
      if (wa && wb && cornerArt) patch(x, y, q, () => g.drawImage(cornerArt, 0, 0, cornerArt.naturalWidth * band * 1.1, cornerArt.naturalHeight * band * 1.1, 0, 0, bs * 1.1, bs * 1.1));
      else if (!wa && !wb && diag && w1) patch(x, y, q, () => g.drawImage(w1, w1.naturalWidth * .4, 0, w1.naturalWidth * band, w1.naturalHeight * band, 0, 0, bs, bs));
    }
  }
  // 3. stickers with soft edges
  const sticker = (im, x, y, r0, turn, mirror) => { const c = document.createElement('canvas'); c.width = c.height = s; const cg = c.getContext('2d');
    cg.translate(s / 2, s / 2); cg.rotate(turn * Math.PI / 2); if (mirror) cg.scale(-1, 1); cg.drawImage(im, -s / 2, -s / 2, s, s); cg.setTransform(1, 0, 0, 1, 0, 0);
    const gr = cg.createRadialGradient(s / 2, s / 2, s * r0, s / 2, s / 2, s * .5); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    cg.globalCompositeOperation = 'destination-in'; cg.fillStyle = gr; cg.fillRect(0, 0, s, s); g.drawImage(c, x * s, y * s); };
  for (let y = 0; y < L.rows; y++) for (let x = 0; x < L.cols; x++) {
    if (!ground(x, y)) continue; const key = x + ',' + y, sp = L.special && L.special.get(key), open = [[0, -1], [1, 0], [0, 1], [-1, 0]].every(([dx, dy]) => ground(x + dx, y + dy));
    if (GEN_PLAIN_GROUND && sp !== 'safe') continue; // v.0493: no stairwell, pillar, rubble or decorated-floor stickers
    if (sp && set[sp]) sticker(set[sp][0], x, y, .4, 0, false);
    else if (L.cell[y * L.cols + x] === 2 && set.pillar) sticker(genPick(set.pillar, R), x, y, .36, 0, false);
    else if (L.rubble && L.rubble.has(key) && set.rubble) sticker(genPick(set.rubble, R), x, y, .3, Math.floor(R() * 4), R() < .5);
    else if (open && set.floorx && R() < .07) sticker(genPick(set.floorx, R), x, y, .22, organic ? Math.floor(R() * 4) : 0, R() < .5);
  }
}
function genRender(L, theme) {
  const s = GEN_PX, cv = document.createElement('canvas'); cv.width = L.cols * s; cv.height = L.rows * s;
  const g = cv.getContext('2d'), R = genRng(L.seed + '|art'), fl = (x, y) => x >= 0 && y >= 0 && x < L.cols && y < L.rows && L.cell[y * L.cols + x] === 1, set = GEN_ART.theme === theme ? GEN_ART.set : null;
  const tile = document.createElement('canvas'); tile.width = tile.height = s; const tg = tile.getContext('2d');
  const TX = set && set.tex_floor ? set.tex_floor : null, ground = (x, y) => x >= 0 && y >= 0 && x < L.cols && y < L.rows && L.cell[y * L.cols + x] > 0; // floor and pillar squares
  for (let y = 0; y < L.rows; y++) for (let x = 0; x < L.cols; x++) {
    if (TX && ground(x, y)) continue; // v.0412: open ground is painted afterwards as one continuous floor (genLayered)
    if (TX && set.tex_rock) continue; // v.0425: so is the solid rock, when the biome has a rock texture
    const m = fl(x, y) ? (!fl(x, y - 1) ? 1 : 0) | (!fl(x + 1, y) ? 2 : 0) | (!fl(x, y + 1) ? 4 : 0) | (!fl(x - 1, y) ? 8 : 0) : 15, p = genPiece(m);
    const sp = L.special && L.special.get(`${x},${y}`);
    if (sp && set && set[sp]) p.kind = sp, p.rot = 0; else if (L.cell[y * L.cols + x] === 2) p.kind = set && set.pillar ? 'pillar' : 'rock'; else if (m === 0 && L.rubble && L.rubble.has(`${x},${y}`) && set && set.rubble) p.kind = 'rubble';
    tg.setTransform(1, 0, 0, 1, 0, 0); tg.clearRect(0, 0, s, s);
    const organic = !!(GEN_THEMES[theme] || {}).organic && !GEN_ART.borrowed; // natural ground can be turned and cropped; brick, tile and carpet keep their pattern
    const turn = p.kind === 'rock' || organic && m === 0 && p.kind === 'floor' ? Math.floor(R() * 4) : p.rot; // rock and open floor have no walls to line up, so any turn breaks up the repeat
    tg.translate(s / 2, s / 2); tg.rotate(turn * Math.PI / 2); tg.translate(-s / 2, -s / 2);
    const kind = p.kind === 'floor' && set && !(p.kind === 'pillar' || p.kind === 'rubble') && set.floorx && R() < .18 ? 'floorx' : p.kind; // plain floor most of the time, a decorated one now and then
    const pool = set && set[kind];
    if (pool && pool.length) { const im = genPick(pool, R);
      if (organic && (kind === 'floor' || kind === 'floorx' || kind === 'rock')) { // v.0410: open ground is cropped, mirrored and turned at random, so a tile's own border never shows up as a grid
        const W = im.naturalWidth, H = im.naturalHeight, c = .62, sx = R() * W * (1 - c), sy = R() * H * (1 - c); if (R() < .5) { tg.translate(s, 0); tg.scale(-1, 1); }
        tg.drawImage(im, sx, sy, W * c, H * c, 0, 0, s, s);
      } else if (m === 0 && (kind === 'floor' || kind === 'floorx')) { // brick, tile and carpet: mirror at random (keeps the pattern's seams straight, hides the repeat)
        if (R() < .5) { tg.translate(s, 0); tg.scale(-1, 1); } if (R() < .5) { tg.translate(0, s); tg.scale(1, -1); } tg.drawImage(im, 0, 0, s, s);
      } else tg.drawImage(im, 0, 0, s, s); }
    else genDrawPlaceholder(tg, p.kind, s, R);
    g.drawImage(tile, x * s, y * s);
    if (p.kind === 'rock' && set) { g.fillStyle = 'rgba(8,8,10,.55)'; g.fillRect(x * s, y * s, s, s); } // solid rock sits back in the dark
  }
  if (TX) genLayered(g, L, theme, set, ground, fl);
  const T = Math.max(3, Math.round(s / (set ? 5 : 6))); g.fillStyle = set ? '#3b3a3d' : '#3a3640'; // pillar caps where walls meet at a corner
  for (let y = 0; y <= L.rows; y++) for (let x = 0; x <= L.cols; x++) { const q = [fl(x - 1, y - 1), fl(x, y - 1), fl(x - 1, y), fl(x, y)], n = q.filter(Boolean).length;
    const straight = n === 2 && (q[0] === q[1] || q[0] === q[2]); // a straight wall passes through: no cap needed
    if (n && n < 4 && !(set && straight) && !TX) { const w1 = set && set.wall1 && set.wall1[0]; // v.0410: caps cut from the biome's own wall art, so they match it
      if (w1) g.drawImage(w1, w1.naturalWidth * .4, w1.naturalHeight * .02, w1.naturalWidth * .2, w1.naturalHeight * .2, x * s - T / 2, y * s - T / 2, T, T); else g.fillRect(x * s - T / 2, y * s - T / 2, T, T); } }
  for (const d of (set && set.doorArt ? [] : L.doors)) { const pool = set && set.door; // doors: a wooden plank across the doorway (v.0426: only when there's no live door art)
    const hz = d.d === 'N' || d.d === 'S', ex = d.d === 'E' ? d.x + 1 : d.x, ey = d.d === 'S' ? d.y + 1 : d.y, x0 = ex * s, y0 = ey * s;
    if (pool && pool.length) { const im = pool[0], sh = im.naturalHeight * .26; // the door tile's middle band (door and posts), laid across the doorway
      g.save(); g.translate(x0 + (hz ? s / 2 : 0), y0 + (hz ? 0 : s / 2)); if (!hz) g.rotate(Math.PI / 2); g.drawImage(im, 0, im.naturalHeight * .37, im.naturalWidth, sh, -s / 2, -s * .13, s, s * .26); g.restore(); continue; }
    g.fillStyle = '#6b4423'; if (hz) g.fillRect(x0 + 2, y0 - T / 2, s - 4, T); else g.fillRect(x0 - T / 2, y0 + 2, T, s - 4);
    g.fillStyle = '#3d2614'; if (hz) g.fillRect(x0 + s / 2 - 2, y0 - T / 2, 4, T); else g.fillRect(x0 - T / 2, y0 + s / 2 - 2, T, 4); }
  const th = GEN_THEMES[theme]; if (th && th.filter !== 'none' && (!set || GEN_ART.borrowed)) { // tint only stone art standing in for this biome
    const out = document.createElement('canvas'); out.width = cv.width; out.height = cv.height; const og = out.getContext('2d'); og.filter = th.filter; og.drawImage(cv, 0, 0); return out.toDataURL('image/jpeg', .82); }
  return cv.toDataURL('image/jpeg', .82);
}
// ---- put it on the board ----
/* ---------- v.0447 (GM request): a Monsters slider and a neighborhood to draw Mobs from ----------
   The generator stocks the map from the bestiary: the 'Mobs from' list is every neighborhood (and floor threat list) in the
   bestiary, defaulting to the neighborhood you're in. Monsters (%) is the share of rooms that get a group: 1 to 3 of one
   kind of Mob (more in bigger rooms), never Bosses or NPCs, never in the entrance or the saferoom. Mobs the generator made
   are marked (genMob) and replaced on the next Generate / Reroll; Mobs you dropped by hand are kept and moved to the far rooms
   as before. Same seed + settings = the same Mobs in the same places. (v.0549: no more Monsters slider, see genPopulate.) */
function genMobZones() {
  const z = new Map(); for (const e of (typeof BESTIARY !== 'undefined' ? BESTIARY : [])) { const k = String(e.zone || ''); if (k && e.tier !== 'NPC' && !/Boss/.test(e.tier)) z.set(k, (z.get(k) || 0) + 1); }
  return [['', '— none —'], ...[...z.keys()].sort((a, b) => (/^Neighborhood/.test(b) - /^Neighborhood/.test(a)) || a.localeCompare(b)).map(k => [k, `${k.replace(/^Neighborhood:\s*/, '')} (${z.get(k)})`])];
}
function genMobZone() {
  if (genUI.mobZone != null) return genUI.mobZone;
  const cur = state.hood && state.hood.name, hit = cur && genMobZones().find(([k]) => k && zoneName(k) === zoneName(cur));
  return hit ? hit[0] : (genMobZones().find(([k]) => /First Floor Mobs/i.test(k)) || genMobZones().find(([k]) => /First Floor/i.test(k) && !/Boss/i.test(k)) || ['', ''])[0];
}
function genPopulate(L, o, mobs) {
  state.tokens = state.tokens.filter(t => !(t.kind === 'mob' && t.genMob)); const keep = mobs.filter(m => !m.genMob);
  const zone = o.mobZone != null ? o.mobZone : genMobZone(); if (!zone || o.mobs === 0) return keep;
  const pool = BESTIARY.filter(e => String(e.zone) === zone && e.tier !== 'NPC' && !/Boss/.test(e.tier));
  if (!pool.length) return keep;
  /* v.0549 (GM: "every room should include a number of enemies equal to crawlers +- 1"): one kind of Mob per room, as many as there are
     crawlers on the board, one more or one fewer. The room the crawlers start in stays clear (⚔️ Ambush start puts one or two extra
     ones there); an Arena, or the second of Two big rooms, is one room and gets one group. Nobody is made on top of a prop, a chest or
     another Mob, or in deep water, and a kind too big for what's left of the room makes way for a smaller one. */
  const R = genRng(L.seed + '|mobs|' + zone), crew = genCrew(), K = (x, y) => x + ',' + y, taken = new Set(), fl = (x, y) => x >= 0 && y >= 0 && x < L.cols && y < L.rows && L.cell[y * L.cols + x] === 1, size = e => (e.sizeClass || 4) <= 4 ? 1 : e.sizeClass === 5 ? 2 : e.sizeClass === 6 ? 3 : 4;
  (state.objects || []).forEach(q => { if (!q.trap && !q.flat) objCells(q).forEach(c => taken.add(K(...c))); }); state.tokens.filter(t => t.kind === 'crawler' && inScene(t)).forEach(t => taken.add(K(t.x, t.y)));
  const cellsOf = r => { const out = []; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (fl(x, y)) out.push([x, y]); return out; }, foot = (x, y, n) => { const out = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) out.push([x + i, y + j]); return out; };
  const S = state.tokens.filter(t => t.kind === 'crawler' && inScene(t)).map(t => [t.x + .5, t.y + .5]), W = sightWalls(), away = L.big ? null : (x, y) => S.some(([a, b]) => clearSight(a, b, x + .5, y + .5, W)); // squares in view of where the crawlers stand are used last, so a new map doesn't open with a fight through a doorway
  const group = (cells, n, amb) => {
    const own = new Set(cells.map(c => K(...c))), ok = c => own.has(K(...c)) && !taken.has(K(...c)) && !(L.special && L.special.has(K(...c))) && (state.fog.water || {})[CK(...c)] !== 'deep';
    const parts = away ? [cells.filter(c => !away(...c)), cells.filter(c => away(...c))] : [cells];
    const place = e => { const spots = [], mine = new Set(), s = size(e), want = n; for (const part of parts) { const left = part.slice(); while (left.length && spots.length < want) { const [x, y] = left.splice(Math.floor(R() * left.length), 1)[0], f = foot(x, y, s); if (f.every(c => ok(c) && !mine.has(K(...c)))) { f.forEach(c => mine.add(K(...c))); spots.push([x, y]); } } } return spots; };
    let e = pool[Math.floor(R() * pool.length)], spots = place(e); const full = () => spots.length >= n, better = (e2, s2) => { if (s2.length > spots.length) { e = e2; spots = s2; } };
    for (let k = 0; k < 8 && !full(); k++) { const e2 = pool[Math.floor(R() * pool.length)]; better(e2, place(e2)); }
    if (!full()) for (const e2 of pool.slice().sort((a, b) => size(a) - size(b))) { better(e2, place(e2)); if (full()) break; }
    for (const [x, y] of spots) { foot(x, y, size(e)).forEach(c => taken.add(K(...c))); const before = state.tokens.length; spawnFromBestiary(e, 1); const t = state.tokens[state.tokens.length - 1]; if (state.tokens.length === before || !t) continue;
      t.x = x; t.y = y; t.genMob = true; t.unaware = true; if (amb) t.genAmb = true; }
  };
  const count = () => Math.max(1, crew - 1 + Math.floor(R() * 3));
  if (L.big) group(L.rooms.slice(1).flatMap(cellsOf), count()); else {
    let list = L.rooms.map((r, i) => i).filter(i => i && i !== L.safeRoom); const most = Math.max(1, num(o.rooms, 8) - 1); // caves have no rooms, only 20-odd stretches of open cave: the Rooms slider says how many of those get a group
    if (L.layout === 'caves' && list.length > most) list = list.filter((v, k) => Math.floor(k * most / list.length) !== Math.floor((k - 1) * most / list.length));
    list.forEach(i => group(cellsOf(L.rooms[i]), count())); }
  if (o.ambush) group(cellsOf(L.rooms[0]), crew > 3 ? 2 : 1, true);
  return keep;
}
/* v.0446 (GM request): proper start spots in the entrance room: open floor nearest the room's middle (never a set piece,
   pillar or water), one per crawler, spaced so nobody stands in a doorway. */
function genStartSpots(L, room, n) {
  const fl = (x, y) => L.cell[y * L.cols + x] === 1, cx = room.x + (room.w - 1) / 2, cy = room.y + (room.h - 1) / 2, out = [];
  for (let y = room.y; y < room.y + room.h; y++) for (let x = room.x; x < room.x + room.w; x++)
    if (fl(x, y) && !(L.special && L.special.has(`${x},${y}`)) && !(state.fog.water || {})[CK(x, y)] && !(L.canal && L.canal.has(x + ',' + y)) && [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => fl(x + dx, y + dy)).length >= 3) out.push([x, y]);
  out.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
  return out.slice(0, n).length ? out.slice(0, n) : genFreeSpots(L, room, n);
}
function genFreeSpots(L, room, n) { const out = []; for (let y = room.y; y < room.y + room.h && out.length < n; y++) for (let x = room.x; x < room.x + room.w && out.length < n; x++) if (L.cell[y * L.cols + x] === 1) out.push([x, y]); return out.length || !n ? out : [[room.cx, room.cy]]; }
/* v.0539 (GM: props overlapping, "probably be nice to avoid that"): props never shared a square, but Mobs could be made on top of a
   crate, chest or treasure, or (big ones) half inside a wall or each other. Any Mob that landed badly steps to the nearest
   spot where all of its squares are clear; everyone else, and every prop, stays put, so old seeds look the same otherwise. */
function genSpread(L) {
  const S = L.rooms[0], K = (x, y) => x + ',' + y, stuff = new Set(), taken = new Set(), fl = (x, y) => x >= 0 && y >= 0 && x < L.cols && y < L.rows && L.cell[y * L.cols + x] === 1;
  (state.objects || []).forEach(o => { if (!o.trap && !o.flat) objCells(o).forEach(c => stuff.add(K(...c))); }); (state.drops || []).forEach(d => stuff.add(K(Math.floor(d.x), Math.floor(d.y))));
  const cells = (x, y, n) => { const out = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) out.push([x + i, y + j]); return out; }, size = t => Math.max(1, Math.ceil(num(t.size, 1)));
  const live = state.tokens.filter(t => !t.dead && inScene(t)); live.filter(t => t.kind !== 'mob').forEach(t => cells(t.x, t.y, size(t)).forEach(c => taken.add(K(...c))));
  const start = (x, y) => x >= S.x && x < S.x + S.w && y >= S.y && y < S.y + S.h, deep = (x, y) => (state.fog.water || {})[CK(x, y)] === 'deep';
  for (const m of live.filter(t => t.kind === 'mob')) {
    const n = size(m), ok = (x, y) => cells(x, y, n).every(c => fl(...c) && !stuff.has(K(...c)) && !taken.has(K(...c)));
    if (!ok(m.x, m.y)) { let best = null; const inS = start(m.x, m.y);
      for (let y = 0; y < L.rows; y++) for (let x = 0; x < L.cols; x++) { const d = (x - m.x) ** 2 + (y - m.y) ** 2; if ((!best || d < best.d) && ok(x, y) && (inS || !cells(x, y, n).some(c => start(...c))) && !deep(x, y)) best = { x, y, d }; }
      if (best) { m.x = best.x; m.y = best.y; } }
    cells(m.x, m.y, n).forEach(c => taken.add(K(...c)));
  }
}
function genFurnish(L, o) { // treasure chests, hidden traps and wall torches, from the same seed
  o = genFull(o); const torches = o.torches == null ? clamp(Math.round(L.rooms.length * .75), 2, 14) : num(o.torches); // v.0549
  const R = genRng(L.seed + '|stuff'), ri = (a, b) => a + Math.floor(R() * (b - a + 1)), fl = (x, y) => x >= 0 && y >= 0 && x < L.cols && y < L.rows && L.cell[y * L.cols + x] === 1;
  const used = new Set(L.special ? [...L.special.keys()] : []), pickIn = r => { for (let k = 0; k < 30; k++) { const x = ri(r.x, r.x + r.w - 1), y = ri(r.y, r.y + r.h - 1), key = x + ',' + y; if (fl(x, y) && !used.has(key)) { used.add(key); return [x, y]; } } return null; };
  const later = L.rooms.slice(1); if (!later.length) return; if (L.den) [...L.den.front, ...L.den.way, ...L.den.in].forEach(c => used.add(c.join())); if (L.canal) for (const k of L.canal.keys()) used.add(k); // v.0623: nothing in a boss's doorway; v.0626: nor in the channel
  state.fog.difficult = [...(L.rubble || [])];
  // v.0540 (GM): no treasure piles on the floor any more; treasure comes in chests, and what's in one gets its own rules (GM to set)
  const hall = []; for (let y = 0; y < L.rows; y++) for (let x = 0; x < L.cols; x++) if (fl(x, y) && !L.rooms.some(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)) hall.push([x, y]);
  if (L.big) { hall.length = 0; const S = L.rooms[0]; for (let y = 0; y < L.rows; y++) for (let x = 0; x < L.cols; x++) if (fl(x, y) && !(x >= S.x && x < S.x + S.w && y >= S.y && y < S.y + S.h)) hall.push([x, y]); } // v.0535: in a big room traps can lie anywhere past the crawlers' end
  const traps = OBJECT_TEMPLATES.filter(t => t.trap && !t.enc) /* v.0540: not the visible "?" encounter marker */, spots = hall.length ? hall : later.flatMap(r => [[r.cx, r.cy]]);
  for (let i = 0; i < num(o.traps) && traps.length && spots.length; i++) { let p = spots[ri(0, spots.length - 1)]; for (let k = 0; k < 20 && used.has(p.join(',')); k++) p = spots[ri(0, spots.length - 1)]; const key = p.join(','); if (used.has(key)) continue; used.add(key); /* v.0540: a taken spot picks again (the slider's number came out short) */ placeObject(traps[ri(0, traps.length - 1)], p[0], p[1]); }
  const B = GEN_THEMES[o.theme] || GEN_THEMES.stone, cellsOf = r => { const out = []; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (fl(x, y)) out.push([x, y]); return out; };
  if (L.safeRoom >= 0) { state.safe = cellsOf(L.rooms[L.safeRoom]).map(([x, y]) => CK(x, y)); }
  if (L.stairsAt) placeObject({ name: 'Stairwell down', icon: '🪜', color: '#93c5fd', light: 0, cat: 'Object', notes: 'Stairs down to the next floor.' }, L.stairsAt[0], L.stairsAt[1]);
  if (B.tiles === 'stone' || B.dress) dressRooms(L, o, cellsOf, fl, used); // v.0541: rooms laid out by purpose (1587); shelved biomes only scatter their few cover objects
  else { const covers = OBJECT_TEMPLATES.filter(t => t.cat === 'Cover' && B.cover.includes(t.name)); for (let i = 0; i < num(o.props) / 20 && covers.length; i++) { const p = pickIn(later[ri(0, later.length - 1)]); if (p) placeObject(covers[ri(0, covers.length - 1)], p[0], p[1]); } }
  for (let i = 0, k = 0; i < num(o.boxes) && k < 40; k++) { const v = k === 0 ? Object.entries(L.dress || {}).find(e => e[1] === 'vault') : null, n = L.safeRoom >= 0 && k === 0 ? L.safeRoom : ri(1, L.rooms.length - (L.den ? 2 : 1)) /* v.0623: no free chest in a boss room */, r = L.rooms[v && v[0] > 0 ? +v[0] : n]; if (dressChest(L, cellsOf(r), fl, used, R, !!v)) i++; } // v.0546: a vault gets the first one
  // v.0409 (GM request): flooded rooms (knee-deep water everywhere) and deep-water rooms (a shallow rim you can wade, deep in the
  // middle). Painted like the Liquid brush, so the liquid rules (difficult terrain, swimming in deep water) apply as usual.
  const Fm = {}, paint = (x, y, kind) => { for (let j = 0; j < WSUB; j++) for (let k = 0; k < WSUB; k++) Fm[CK(x * WSUB + k, y * WSUB + j)] = kind; };
  const PA = GEN_ART.set && GEN_ART.set.puddleArt, PDL = PA && B.liquid === 'water' ? PA.list.filter(p => p.kind === 'pool') : [], pud = [];
  /* v.0457 (GM report: some pools came out perfectly round): biomes whose pools aren't water (Sewer sludge, Hellfire lava, Frozen
     deep water) had no puddle art and fell back to a painted circle. They now borrow the puddle shapes for their outline (the
     liquid fills the shape; no water picture on top), so every pool has a ragged edge. */
  const SHAPES_ONLY = PA && B.liquid !== 'water' ? PA.list.filter(p => p.kind === 'pool') : []; if (state.map.gen) state.map.gen.puddles = pud; // v.0434: painted puddles (pools and deep rooms)
  const floodP = clamp(num(o.flood, 0), 0, 100) / 100, deepP = clamp(num(o.deep, 0), 0, 100) / 100;
  /* v.0457 (GM report: Pools at 20% made no pools at all): each slider is still the share of rooms that get it, but a slider
     above 0 now always gives at least one (the roomiest rooms are tried first), and a pool that doesn't fit tries a few
     other spots before giving up. */
  const nPud = kind => pud.filter(q => kind === 'deep' ? q.deep : !q.deep).length, bySize = [...later.keys()].sort((a, b) => cellsOf(later[b]).length - cellsOf(later[a]).length);
  const waterRoom = (r, i, roll) => {
    if (i + 1 === L.safeRoom || i + 1 === L.stairRoom) return; let cs = cellsOf(r); if (!cs.length) return;
    if (r.shape === 'area') { // caves: the water spreads out from a point through the cave, so its edge is organic
      const want = 10 + Math.floor(R() * 22), got = new Set([`${r.cx},${r.cy}`]), front = [[r.cx, r.cy]];
      while (front.length && got.size < want) { const [x, y] = front.splice(Math.floor(R() * front.length), 1)[0]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${x + dx},${y + dy}`; if (fl(x + dx, y + dy) && !got.has(k) && got.size < want) { got.add(k); front.push([x + dx, y + dy]); } } }
      cs = [...got].map(k => k.split(',').map(Number)); }
    const inSet = new Set(cs.map(c => c.join(',')));
    if (PDL.length && roll < deepP + floodP) { if (roll < deepP && Math.min(r.w, r.h) < 3) return; genWaterSheet(L, cs, R, Fm, PA.dir, pud, roll < deepP); return; } // v.0540: wall to wall (too small for a deep pond: stays dry). Below: biomes without water art
    if (roll < deepP) { const inner = new Set(cs.filter(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].every(([dx, dy]) => fl(x + dx, y + dy) && inSet.has(`${x + dx},${y + dy}`))).map(c => c.join(',')));
      cs.forEach(([x, y]) => paint(x, y, inner.has(`${x},${y}`) ? 'deep' : 'water')); }
    else if (roll < deepP + floodP) cs.forEach(([x, y]) => paint(x, y, 'water'));
  };
  if ((floodP || deepP) && typeof WSUB !== 'undefined') {
    later.forEach((r, i) => waterRoom(r, i, R()));
    const anyWet = r => cellsOf(r).some(([x, y]) => Fm[CK(x * WSUB + 1, y * WSUB + 1)]);
    if (deepP && !nPud('deep') && !Object.values(Fm).includes('deep')) for (const i of bySize) { if (!anyWet(later[i])) waterRoom(later[i], i, 0); if (nPud('deep') || Object.values(Fm).includes('deep')) break; }
    if (floodP && !later.some(anyWet)) for (const i of bySize) { waterRoom(later[i], i, deepP); if (later.some(anyWet)) break; }
  }
  const poolP = clamp(num(o.water, 0), 0, 100) / 100; if (typeof WSUB !== 'undefined') { // pools of the biome's liquid
    const pools = PDL.length ? PDL : SHAPES_ONLY, liqKind = PDL.length ? undefined : B.liquid, artPud = PDL.length ? pud : [];
    const poolRoom = (r, i, force) => { if (!poolP || i + 1 === L.safeRoom || (!force && R() >= poolP)) return; let c = pickIn(r); if (!c) return; const rad = 1 + Math.floor(R() * 2);
      if (pools.length) { const own = new Set(cellsOf(r).map(q => q.join(','))); if ([...own].some(k => { const [x, y] = k.split(',').map(Number); return Fm[CK(x * WSUB, y * WSUB)] || Fm[CK(x * WSUB + 1, y * WSUB + 1)]; })) return; /* v.0438: a room that's already flooded gets no extra pool on top */ if (PDL.length) { const cs = cellsOf(r); for (let k = 0; k < 6; k++) if (genWaterSheet(L, cs, R, Fm, PA.dir, pud, false, genPoolPatches(own, fl, R))) return; return; } /* v.0540 */ for (let tries = 0; tries < 4; tries++) { if (genPuddle(PA, pools, c, rad, R, Fm, (x, y) => own.has(`${x},${y}`) && !(L.special && L.special.has(`${x},${y}`)), () => pickIn(r), r, artPud, liqKind ? { kind: liqKind } : {})) break; c = pickIn(r); if (!c) break; } return; } // v.0438: no fit, no pool (never the square fill) // v.0434: a painted puddle, if one fits
      for (let y = c[1] - rad; y <= c[1] + rad; y++) for (let x = c[0] - rad; x <= c[0] + rad; x++) if (fl(x, y) && (x - c[0]) ** 2 + (y - c[1]) ** 2 <= rad * rad + .5 && !(L.special && L.special.has(`${x},${y}`)))
        paint(x, y, B.liquid); };
    const pools0 = nPud('pool'), before = Object.keys(Fm).length;
    later.forEach((r, i) => poolRoom(r, i, false));
    if (poolP && nPud('pool') === pools0 && Object.keys(Fm).length === before) for (const i of bySize) { poolRoom(later[i], i, true); if (nPud('pool') > pools0 || Object.keys(Fm).length > before) break; }
    if (L.canal) for (const k of L.canal.keys()) paint(...k.split(',').map(Number), 'deep'); /* v.0626 */ state.fog.waterFine = Fm; syncWaterSquares(); }
  genSetDark(o.dark == null ? 100 : o.dark); // v.0430: dungeons are dark by default (GM); the Darkness slider sets it
  /* v.0427 (GM request): torches with art. Wall torches now go on any wall of a room (they were only on top walls), now and
     then in a room's corner, and about one in six is a free-standing brazier or fire bowl in the room. Each light keeps a
     `sprite` (art, which way it faces, where it sits) that 1567-gen-lights draws on top of the map; the light itself sits
     on the flame. Art comes from the biome's light sheet (tools/cut_lights.py), or Stone's. */
  const LA = GEN_ART.set && GEN_ART.set.lightArt, sides = [[0, -1], [1, 0], [0, 1], [-1, 0]], tspots = [], corners = [];
  L.rooms.forEach(r => { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { if (!fl(x, y) || used.has(x + ',' + y)) continue;
    sides.forEach(([dx, dy], k) => { if (!fl(x + dx, y + dy)) tspots.push([x, y, k]); });
    sides.forEach(([dx, dy], k) => { const [ex, ey] = sides[(k + 3) % 4]; if (!fl(x + dx, y + dy) && !fl(x + ex, y + ey)) corners.push([x, y, k]); }); } }); // corners: k=0 top-left, 1 top-right, 2 bottom-right, 3 bottom-left
  const rot = (px, py, k) => { const c = [[px, py], [1 - py, px], [1 - px, 1 - py], [py, 1 - px]][k]; return c; }; // a point in the square, turned k quarter-turns clockwise
  const addLight = (x, y, kind, k, r) => { const art = LA && LA[kind] && LA[kind].length ? genPick(LA[kind], R) : null;
    // v.0428 (GM: a little too big): sprites are drawn at GEN_LIGHT_SIZE of a square, held at the wall (wall torches: middle of
    // the wall edge; corner torches: the corner; braziers: the middle), and the light moves with the shrunken flame.
    const S = GEN_LIGHT_SIZE[kind] || .72, [ax, ay] = kind === 'stand' ? [.5, .5] : kind === 'corner' ? [0, 0] : [.5, 0];
    const fx0 = art ? art.fx : .5, fy0 = art ? art.fy : .6, [px, py] = rot(ax + (fx0 - ax) * S, ay + (fy0 - ay) * S, k);
    /* v.0440 (GM report: torch fire floating in the air): the upright flame was centred on the light point, which is the middle of
       the painted flame; on a torch lying sideways that's well out past the torch's head. The flame's base now sits on the
       torch head: the end of the painted flame nearest the bracket. */
    let hd = null; if (art && art.fbox && kind !== 'stand') { const [x0, y0, x1, y1] = art.fbox, vx = fx0 - ax, vy = fy0 - ay, L = Math.hypot(vx, vy) || 1, ux = vx / L, uy = vy / L;
      const half = Math.abs(ux) * (x1 - x0) / 2 + Math.abs(uy) * (y1 - y0) / 2, hx = fx0 - ux * half, hy = fy0 - uy * half; hd = rot(ax + (hx - ax) * S, ay + (hy - ay) * S, k).map((v, i) => +(v + (i ? y : x)).toFixed(3)); }
    state.lights.push({ id: 'gen' + uid(), x: x + px, y: y + py, r, color: '#ffb057', name: kind === 'stand' ? 'Brazier' : 'Torch', fx: 'flicker', ...(art ? { sprite: { dir: LA.dir, f: art.file, fl: art.flame || null, x, y, k, s: S, a: [ax, ay], ...(hd ? { h: hd } : {}) } } : {}) });
    used.add(x + ',' + y); };
  if (L.den && torches) { const r = L.rooms.find(q => q.den); for (const k of [1, r.w - 2]) for (const [y, side] of [[r.y, 0], [r.y + r.h - 1, 2]]) if (!used.has((r.x + k) + ',' + y) && !fl(r.x + k, y + (side ? 1 : -1))) { addLight(r.x + k, y, 'wall', side, 4); break; } } // v.0623: a boss room is always lit
  for (let i = 0; i < torches; i++) {
    const roll = R();
    /* v.0443 (GM request): only the four wall torches from the GM's newest torch row are used (the fire basket's angle was
       wrong, and the older corner torches, braziers and candle/bowl pieces are retired): a corner spot gets a wall torch on
       one of its two walls, and no free-standing braziers are placed. */
    if (GEN_TORCH_ONLY) { if (roll < .3 && corners.length) { const [x, y, k] = corners.splice(ri(0, corners.length - 1), 1)[0]; if (!used.has(x + ',' + y)) { addLight(x, y, 'wall', k, 4); continue; } } }
    else if (roll < .16 && LA && LA.stand) { const rm = genPick(later, R), c = pickIn(rm); if (c) { addLight(c[0], c[1], 'stand', 0, 5); continue; } }
    if (!GEN_TORCH_ONLY && roll < .3 && corners.length) { const [x, y, k] = corners.splice(ri(0, corners.length - 1), 1)[0]; if (!used.has(x + ',' + y)) { addLight(x, y, 'corner', k, 4); continue; } }
    while (tspots.length) { const [x, y, k] = tspots.splice(ri(0, tspots.length - 1), 1)[0]; if (used.has(x + ',' + y)) continue; addLight(x, y, !GEN_TORCH_ONLY && R() < .1 && LA && LA.wallx ? 'wallx' : 'wall', k, 4); break; }
  }
}
function genApply(o) {
  if (state.mode === 'explore') return toast('Explore mode is under construction: generate battle spaces for now.');
  if (!o.seed) o.seed = genUI.seed = genNewSeed();
  return genLoadArt(o.theme).then(() => {
    const L = genLayout(o); if ((GEN_THEMES[o.theme] || {}).walk) L.walk = genWalk(L); L.corner = o.corner || genUI.corner || 'posts'; const img = genRender(L, o.theme), walls = genWalls(L), im = new Image();
    im.onload = () => {
      mapImage = img;
      mutate(() => {
        Object.assign(state.map, { cell: GEN_PX, offX: 0, offY: 0, cols: L.cols, rows: L.rows, width: im.naturalWidth, height: im.naturalHeight, gen: { ...o, walk: L.walk ? genWalkPack(L) : '', ...(L.canal ? { flow: [...L.canal].map(([k, d]) => k + ',' + d).join(';') } : {}), doorArt: GEN_ART.set && GEN_ART.set.doorArt ? { ...GEN_ART.set.doorArt } : null, sig: (img || '').length } });
        state.walls = walls; state.lights = []; state.props = []; state.objects = []; state.safe = []; state.drops = []; state.fog.explored = []; state.fog.waterFine = {}; state.fog.water = {};
        state.blood = []; state.bleedq = []; delete state.bloodFade; // v.0455 (GM report): a new map starts clean, no blood from the last fight
        state.doorInfo = {}; // v.0431: each generated door is a kind (pips + DR, 1422); its art matches (1566). Floor 1-ish mix: mostly wood
        { const R2 = genRng(L.seed + '|doorkinds'), mix = [['rough', 30], ['plank', 40], ['double', 12], ['banded', 13], ['iron', 5]], tot = mix.reduce((a, x) => a + x[1], 0);
          state.walls.filter(w => w[4] === 'door').forEach(w => { let v = R2() * tot, k = 'plank'; for (const [kk, n] of mix) { if ((v -= n) < 0) { k = kk; break; } } dInfo(w).kind = k; }); }
        genFurnish(L, o);
        const here = state.tokens.filter(t => inScene(t) && !t.dead), crew = here.filter(t => t.kind === 'crawler'), mobs = here.filter(t => t.kind === 'mob');
        // v.0446: the entrance room's start spots (🚩, GM-only marks): crawlers stand on them now, new crawler tokens appear on them,
        // fights on this board start there and ↺ Reset puts them back (1431-start-state)
        const spots = genStartSpots(L, L.rooms[0], Math.max(6, crew.length)); (state.startSpots = state.startSpots || {})[state.mode] = spots.map(([x, y]) => ({ x, y }));
        crew.forEach((t, i) => { const p = spots[i]; if (p) { t.x = p[0]; t.y = p[1]; } });
        // Mobs never start in the entrance room unless the ⚔️ Ambush start option is on (then one or two wait in its far corner)
        mobs.splice(0, mobs.length, ...genPopulate(L, o, mobs)); // v.0447: fresh Mobs from the chosen neighborhood (hand-placed ones stay)
        const ambush = !!o.ambush, made = state.tokens.filter(t => t.genAmb && !t.dead), amb = made.length ? made : mobs.slice(), inEntrance = ambush ? Math.min(amb.length, made.length || (amb.length > 3 ? 2 : 1)) : 0; // v.0549: extra Mobs for the ambush, so no room comes up short
        amb.slice(0, inEntrance).forEach((m, i) => { const all = genStartSpots(L, L.rooms[0], 99).filter(p => !spots.slice(0, crew.length).some(q => q[0] === p[0] && q[1] === p[1])); const p = all[all.length - 1 - i]; if (p) { m.x = p[0]; m.y = p[1]; } });
        if (!made.length) mobs.splice(0, Math.min(inEntrance, mobs.length));
        const far = L.rooms.slice(1).sort((a, b) => ((b.cx - L.rooms[0].cx) ** 2 + (b.cy - L.rooms[0].cy) ** 2) - ((a.cx - L.rooms[0].cx) ** 2 + (a.cy - L.rooms[0].cy) ** 2));
        mobs.forEach((m, i) => { if (!far.length) return; const r = far[i % far.length], spots = genFreeSpots(L, r, 1 + Math.floor(i / Math.max(1, far.length))), p = spots[spots.length - 1]; m.x = p[0]; m.y = p[1]; });
        genSpread(L); // v.0539
        log(`🎲 Generated a ${L.cols}×${L.rows} ${GEN_THEMES[o.theme].label.toLowerCase()} battle space (${L.layout}) (seed ${o.seed}): ${L.count || L.rooms.length} room${(L.count || L.rooms.length) === 1 ? '' : 's'}, ${L.doors.length} doors, ${state.objects.filter(x => x.name === 'Treasure Chest').length} treasure chests, ${state.objects.filter(x => x.trap).length} traps, ${state.lights.filter(x => x.name === 'Torch').length} torches${L.stairsAt ? ', a stairwell' : ''}${L.safeRoom >= 0 ? ', a saferoom' : ''}.`);
      });
      /* v.0454 (GM report: after generating, a crawler could see light all over the new map): once the crawlers stand on their
         start spots the fog closes in again, so only what they can see from there is uncovered (and again when Edit goes live). */
      /* v.0456 (GM report: without a manual fog reset the crawlers saw torches and Mobs all over a new map): fog of war starts
         off on a fresh board and generating never turned it on. A generated map is now always fogged. */
      mutate(() => { state.fog.on = true; state.fog.explored = []; if (typeof editOn === 'function' && editOn()) state.edit.gen = 1; });
      saveMap(); broadcast({ t: 'map', img: mapImage }); renderBoard(); fitView();
    };
    im.src = img; return L;
  });
}
// ---- GM UI (v.0407): Edit opens on the generator; the hand-building tools are behind 🛠 Advanced edit ----
/* ---------- v.0430 (GM request): darkness is the norm. Floors 1-2 are torch-lit dungeons (sunlit areas only matter from Floor
   3), so a generated map starts at 100% darkness, and the generator's Darkness slider (in ✏️ Edit) changes the map on the
   board as you drag it. The slider sets both the rules and the look: 67%+ is Dark, 34-66% Dim, below that Lit (the light
   rules only know those three, lightLevelAt), and within a band it sets how dark the screens look (renderDarkness). ---------- */
const darkAmbient = pct => pct >= 67 ? 'dark' : pct >= 34 ? 'dim' : 'bright';
function genSetDark(pct, local) {
  pct = clamp(num(pct, 100), 0, 100); state.fog.darkPct = pct; state.fog.ambient = darkAmbient(pct);
  if (local) { try { renderBoard(); } catch (e) {} }
}
function genPanelHTML() {
  if (state.fog && state.fog.darkPct != null) genUI.dark = state.fog.darkPct; // the slider shows the map on the board
  if (state.mode === 'explore') return `<div class="mt-bar mt-sub gen-ins gen-panel"><b class="mt-note">🎲 Floor generator: Explore mode is under construction. Switch to the battle map to generate a battle space, or use 🛠 Advanced edit.</b></div>`;
  if (genUI.min) return `<div class="mt-bar mt-sub gen-ins gen-panel gen-min"><b class="genHeadB">🎲 Generator</b><span class="mt-note">${esc((GEN_THEMES[genUI.theme] || {}).label || '')} · seed ${esc(genUI.seed || '–')} · ${genUI.w}×${genUI.h} · ${{ arena: 'arena', halls: 'two big rooms' }[genLay(genUI)] || genUI.rooms + ' rooms'}${GEN_THEMED.names.length && GEN_THEMED.seed === genUI.seed ? ' · 🎭 ' + esc(GEN_THEMED.names.join(', ')) : ''}</span><span class="grow"></span>
    <button class="mt-btn" data-act="genReroll" title="New seed, same settings, generate">🔀 Reroll</button><button class="mt-btn" data-act="genMin" title="Show the settings">▾ Settings</button></div>`;
  const off = GEN_UNUSED[genLay(genUI)] || []; // v.0535
  const sl = ([k, label, min, max, step, , unit]) => `<label class="genSl${off.includes(k) ? ' genOff' : ''}"${off.includes(k) ? ' title="This layout doesn\'t use this setting"' : k === 'hallLen' ? ' title="How far apart joined rooms can be. None: rooms sit side by side with just a door or an opening between them"' : ''}><span>${label}<b data-genval="${k}">${genShow(k, genUI[k], unit)}</b></span><input type="range" min="${min}" max="${max}" step="${step}" value="${genUI[k]}" data-gensl="${k}"></label>`;
  return `<div class="mt-bar mt-sub gen-ins gen-panel"><div class="genHead"><b>🎲 Generate a battle space</b><label class="genLbl">Layout <select class="mt-sel" data-gensel="layout">${GEN_LAYOUTS.map(([k, l]) => `<option value="${k}" ${genUI.layout === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label><span class="mt-note">Same seed + same settings = the same map.</span><span class="grow"></span><button class="mt-btn" data-act="genMin" title="Fold the settings away">▴ Hide</button></div>
    <div class="genGrid">${GEN_SLIDERS.map(sl).join('')}</div>
    <div class="genFoot"><label class="genLbl">Biome <select class="mt-sel" data-gensel="theme">${Object.entries(GEN_THEMES).filter(([, t]) => !t.game).map(([k, t]) => `<option value="${k}" ${genUI.theme === k ? 'selected' : ''}${GEN_SHELVED(k) ? ' disabled' : ''}>${t.label}${GEN_SHELVED(k) ? ' (shelved)' : ''}</option>`).join('')}</select></label>
      <label class="genLbl" title="Every room but the first gets a group from this list: as many Mobs as there are crawlers, give or take one. Pick none for an empty map.">Mobs from <select class="mt-sel" data-gensel="mobZone">${genMobZones().map(([k, l]) => `<option value="${esc(k)}" ${genMobZone() === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      <label class="genChk"><input type="checkbox" data-genchk="stairs" ${genUI.stairs ? 'checked' : ''}> 🪜 Stairwell</label><label class="genChk" title="One or two extra Mobs start in the entrance room with the crawlers (normally it's always clear)"><input type="checkbox" data-genchk="ambush" ${genUI.ambush ? 'checked' : ''}> ⚔️ Ambush start</label></div>
    <div class="genFoot"><span class="genLbl" title="What the rooms can be">🎭 Room themes</span><button class="mt-btn ${(genUI.themes || []).length ? '' : 'on'}" data-act="genRooms" data-id="" title="Any theme, mixed">Mix of all</button>${Object.entries(DRESS).filter(([, d]) => !d.biome).map(([k, d]) => `<button class="mt-btn ${(genUI.themes || []).includes(k) ? 'on' : ''}" data-act="genRooms" data-id="${k}">${d.name}</button>`).join('')}</div>
    <div class="genFoot">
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
    if (name === 'genRooms') { const t = genUI.themes || []; genUI.themes = !id ? [] : t.includes(id) ? t.filter(k => k !== id) : [...t, id]; return renderMapTools(); } // v.0546: pick one or more; none = all
    if (name === 'genReseed') { genUI.seed = genNewSeed(); return renderMapTools(); }
    if (name === 'genReset') { GEN_SLIDERS.forEach(x => { genUI[x[0]] = x[5]; }); genUI.themes = []; return renderMapTools(); }
    if (name === 'genGo') {
      const s = $('#maptools [data-genseed]'); if (s) genUI.seed = s.value.trim();
      if ((state.walls.length || mapImage) && !confirm("Replace this battle board with a generated one? Its picture, walls, props, traps, lights and loot are replaced. (↩ Discard in Edit mode puts it all back.)")) return;
      genUI.min = true; genApply({ ...genUI }).then(() => renderMapTools()); return; // fold the settings away so the new map shows
    }
    return orig.apply(this, arguments);
  })(act);
  document.addEventListener('input', e => {
    const r = e.target.closest && e.target.closest('[data-gensl]');
    if (r && r.dataset.gensl === 'dark') { genUI.dark = num(r.value); genSetDark(genUI.dark, true); }
    if (r) { const k = r.dataset.gensl, d = GEN_SLIDERS.find(x => x[0] === k); genUI[k] = num(r.value); const v = document.querySelector(`[data-genval="${k}"]`); if (v) v.textContent = genShow(k, genUI[k], d[6]); return; }
    const s = e.target.closest && e.target.closest('[data-genseed]'); if (s) genUI.seed = s.value.trim();
  });
  document.addEventListener('change', e => { const d = e.target.closest && e.target.closest('[data-gensl="dark"]'); if (d) mutate(() => genSetDark(num(d.value))); // send the new darkness to the players when the GM lets go
    const s = e.target.closest && e.target.closest('[data-gensel]'); if (s) { genUI[s.dataset.gensel] = s.value; if (s.dataset.gensel === 'layout') renderMapTools(); } // v.0535: greys out what the layout doesn't use
    const c = e.target.closest && e.target.closest('[data-genchk]'); if (c) genUI[c.dataset.genchk] = c.checked; });
}
document.head.insertAdjacentHTML('beforeend', `<style>
  body.gm.gm-edit:not(.gm-adv) #maptools .mt-bar:not(.edit-banner):not(.gen-panel) { display: none !important }
  #maptools .gen-panel { display: block !important; padding: 10px 14px 12px; min-width: min(760px, 70vw) }
  #maptools .gen-panel.gen-min { display: flex !important; align-items: center; gap: 10px; padding: 6px 12px; min-width: 0 } #maptools .genHeadB { color: #fbbf24 }
  #maptools .genHead { display: flex; align-items: center; gap: 12px; margin-bottom: 8px } #maptools .genHead b { color: #fbbf24; letter-spacing: .04em }
  #maptools .genGrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 8px 18px }
  #maptools .genSl { display: flex; flex-direction: column; gap: 2px; font-size: 12px; color: #cbd5e1 }
  #maptools .genOff { opacity: .38 }
  #maptools .genSl span { display: flex; justify-content: space-between } #maptools .genSl b { color: #fde68a; font-variant-numeric: tabular-nums }
  #maptools .genSl input[type=range] { width: 100%; accent-color: #f59e0b }
  #maptools .genFoot { display: flex; align-items: center; gap: 8px; margin-top: 10px; flex-wrap: wrap }
  #maptools .genLbl, #maptools .genChk { display: flex; align-items: center; gap: 5px; font-size: 12px; color: #cbd5e1 } #maptools .genChk input { accent-color: #f59e0b } #maptools .gen-go { font-size: 15px; padding: 0 18px !important }
</style>`);

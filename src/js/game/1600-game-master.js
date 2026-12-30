/* ---------- v.0564 (GM: "a fully playable experience that could be done by 1 person"; "scale the game to the number of players"): 🎮 the hidden game master ----------
   Runs only in the game's unseen frame (#engine-ID): the same map, light, sight and walking rules as the table, with nobody at the GM screen. What a person did is done here:
   • lays out each area of the run (GAME_RUN), fills its rooms, puts the exit, chests and people in it, and moves the party on when they take the exit
   • hands out gold and boxes, runs the shop, and pays Favorites when a run is over. Fights are in 1602, every number in 1601
   • roguelite (GM: "i'd like to make this a roguelite game"): new maps every run, and when everybody is dead the run is over for good. What stays is each class's Favorites and tree
   • saves as you go, so Continue picks up a run that was only closed
   v.0578: the table's Skills, Levels, loot tables and 10-slot Health Bars aren't used in the game any more; everybody has Health in numbers and one of the classes in 1601. */
const GAME_ZONE = 'Neighborhood: Bogbricks'; // the first neighborhood: every Mob in it has the GM's own art
const GAME_RUN = [
  /* v.0601 (GM: "go live with the new zone as the starting area It should be a challenge for a lvl 0 crawler to even reach the first safe room"): the Gaslamp District, six streets with a group in five of them (it was four fights in small stone rooms) */
  { k: 'dungeon', name: 'Gaslamp District', sub: 'The Bogbricks', goal: 'Find a saferoom', mini: 'Captain Splatter', groups: 'easy', exit: ['Saferoom door', 'Go in'], gen: { theme: 'gaslamp', w: 50, h: 38, rooms: 6, roomMin: 8, roomMax: 11, hallLen: 3, water: 0, boxes: 1, traps: 0 } },
  { k: 'safe', name: 'The Leaky Mug', sub: 'Saferoom', goal: 'Rest, trade, open your boxes', exit: ['Back door', 'Head deeper'], gen: { w: 13, h: 10, rooms: 2, water: 0, boxes: 0, traps: 0, layout: 'arena', shapes: 0, whole: true, themes: ['tavern'] } },
  /* v.0613 (GM: "we should include some mini bosses and the current boss should move the end of floor 1"): three quarters of the Bogbricks, a saferoom after each, and the Boss in the fourth. v.0623 (GM): each has a mini boss in a room of his own (1621). Only the second one has to be beaten (must): he has the key to the way out. */
  { k: 'dungeon', name: 'Still Waters', sub: 'The Bogbricks', goal: 'Find the next saferoom', mini: 'Old Snapper', must: 1, exit: ['Saferoom door', 'Go in'], gen: { theme: 'stillwaters', w: 46, h: 36, rooms: 6, roomMin: 8, roomMax: 11, hallLen: 3, water: 0, boxes: 2, traps: 2, torches: 0 } },
  { k: 'safe', name: 'The Dry Dock', sub: 'Saferoom', goal: 'Rest, trade, open your boxes', exit: ['Back door', 'Head deeper'], gen: { w: 13, h: 10, rooms: 2, water: 0, boxes: 0, traps: 0, layout: 'arena', shapes: 0, whole: true, themes: ['tavern'] } },
  { k: 'dungeon', name: 'Vibrant Walls', sub: 'The Bogbricks', goal: 'Find the last saferoom', mini: 'Count Coati', groups: 'late', exit: ['Saferoom door', 'Go in'], gen: { theme: 'vibrant', w: 48, h: 38, rooms: 7, roomMin: 8, roomMax: 11, hallLen: 3, water: 0, boxes: 2, traps: 2, torches: 0 } },
  /* v.0596 (GM: "can we do a safe room before the boss room but healing in a safe room should be limited to once per floor") */
  { k: 'safe', name: 'The Last Drop', sub: 'Saferoom', goal: 'Get ready. The Boss is next', exit: ['Stage door', 'Face the Boss'], lead: 'Hide-Hitter Crib Daddy', gen: { w: 13, h: 10, rooms: 2, water: 0, boxes: 0, traps: 0, layout: 'arena', shapes: 0, whole: true, themes: ['tavern'] } },
  { k: 'boss', name: 'Cypress Halls', sub: 'Neighborhood Boss', goal: 'Beat the Boss', exit: ['Stairs down', 'Take the stairs'], gen: { theme: 'cypress', w: 26, h: 21, rooms: 2, water: 0, boxes: 0, traps: 0, layout: 'arena', shapes: 0, whole: 'south', torches: 12 } },
  /* v.0626 (GM): where a run starts. These two stand after the rest so the others keep their numbers (saved runs know them); `next` is where the way out leads. steps: what's in each room of the sewer, for every crawler. nest: what's behind its doors (1621), never needed to go on (GM) */
  { k: 'dungeon', name: 'The Sewers', sub: 'Under the Bogbricks', goal: 'Find the way up', steps: [null, ['Pack Rat'], ['Pack Rat', 'Pack Rat'], ['Gobblin’ Gators'], ['Gobblin’ Gators', 'Pack Rat']], nest: 'Gator Nest', exit: ['Guild door', 'Go in'], next: 8, gen: { theme: 'drains', sewer: true, water: 0, boxes: 0, traps: 0, torches: 0 } },
  { k: 'safe', name: 'Tutorial Guild', sub: 'Saferoom', goal: 'Ask anything, then head up', people: 'guild', exit: ['Street door', 'Climb out'], next: 0, gen: { w: 13, h: 10, rooms: 2, water: 0, boxes: 0, traps: 0, layout: 'arena', shapes: 0, whole: true, themes: ['guild'] } } ];
const GAME_START = 7, GAME_GUILD = 8, gNextArea = (g = state.game) => { const n = GAME_RUN[num(g.area)].next; return n == null ? num(g.area) + 1 : n; };
/* v.0599 (GM picked "one test room, so you can try it on your laptop before it spreads"): a street in the Gaslamp District on its own (gameAct('gaslamp') in the console; its button on the title went in v.0601, when the district became the first area). Nothing about it counts: no Favorites, and the saved run is left as it was. Its exit leads to another one. */
const GAME_TEST = { k: 'dungeon', name: 'Gaslamp District', sub: 'Test street', goal: 'Look around. The exit makes a new street', exit: ['Alley door', 'Try another street'], gen: { theme: 'gaslamp', w: 44, h: 32, rooms: 3, roomMin: 8, roomMax: 12, hallLen: 3, water: 0, boxes: 1, traps: 0 } };
const GAME_PEOPLE = [ // who is in the saferoom: a look for the figure, and where in the room (share of its width and height)
  { npc: 'guide', name: 'Marlo', at: [0.27, 0.32], figure: { sex: 'male', head: 4, skin: 2, hair: 0, beard: 5, hc: 7, top: 4, tc: 0, bottom: 3, bc: 0, shoes: 2 } },
  { npc: 'shop', name: 'Pinch', at: [0.62, 0.16], figure: { sex: 'female', head: 3, skin: 3, hair: 4, beard: 0, hc: 0, top: 3, tc: 0, bottom: 2, bc: 0, shoes: 3 } },
  { npc: 'quest', name: 'Old Greta', at: [0.7, 0.68], figure: { sex: 'female', head: 4, skin: 1, hair: 3, beard: 0, hc: 6, top: 2, tc: 8, bottom: 1, bc: 0, shoes: 1 } } ];
/* v.0578 (GM: "change Fame to Favorites … more viewers equal more favs which gets you more perma unlocks"; "roguelite mechanics for each class … own list of upgrades"): what stays between runs, in this browser.
   Every class has its own Favorites, tree and records. A run pays Favorites to the class that earned them (how many: gFavs, 1601). Fame from before (with what its old upgrades cost paid back) is `pool`: any class can spend it. */
const GAME_OLD_COST = { health: 60, potion: 40, gold: 30, box: 80, armor: 80 }, gameSave = m => { try { localStorage.setItem('meta', JSON.stringify(m)); } catch (e) {} };
/* v.0624: talents that are gone, and the points each step had cost: a class that had one gets back what its last points cost. One row a time: [the save's version from then on, what went]. A new removal is a new row, nothing else */
const GAME_RETIRED = [[6, { 'x.sniper': 3 }], [7, { 'mage.o': 2 /* Warded Robes; the Shield Spell stands there now (v.0625) */ }]], gRetire = (c, R) => { for (const q in R) { const l = num((c.tree || {})[q]); if (l < 1) continue; delete c.tree[q]; const n = gPoints(c.tree); c.fav = num(c.fav) + gSpentAt(n + R[q] * l) - gSpentAt(n); } };
const gameMeta = () => { let m = null; try { m = JSON.parse(localStorage.getItem('meta') || 'null'); } catch (e) {}
  if (!m) m = { v: 3 }; else if (num(m.v) < 3) { let pool = num(m.fame), n = 0, dbl = 0; for (const k in GAME_OLD_COST) { const l = num((m.perks || {})[k]); if (num(m.v) < 2) pool += GAME_OLD_COST[k] * l * (l + 1) / 2; else { const two = k === 'box' || k === 'armor' ? 2 : 1; n += l * two; if (two > 1) dbl += 50 * l; } } pool += 25 * n * (n + 1) - dbl; m = { v: 3, pool, runs: num(m.runs), best: num(m.best) }; }
  if (num(m.v) < 4) { // v.0602: the new talent tree has other talents, so everything spent on the old one comes back to the class that spent it
    for (const k in m.cls || {}) { const c = m.cls[k]; let n = 0; for (const q in c.tree || {}) n += num(c.tree[q]) * (/\.[ef]$/.test(q) || q === 'fortune.c' ? 2 : 1); c.fav = num(c.fav) + gSpentAt(n); c.tree = {}; } m.v = 5; try { localStorage.setItem('meta', JSON.stringify(m)); } catch (e) {} }
  if (num(m.v) < 5) { for (const k in m.cls || {}) { const c = m.cls[k]; c.fav = num(c.fav) + gSpentAt(gOldPoints(c.tree)); c.tree = {}; } m.v = 5; try { localStorage.setItem('meta', JSON.stringify(m)); } catch (e) {} } // v.0604: the tree was laid out again, so it's all paid back once more
  for (const [v, R] of GAME_RETIRED) if (num(m.v) < v) { for (const k in m.cls || {}) gRetire(m.cls[k], R); m.v = v; try { localStorage.setItem('meta', JSON.stringify(m)); } catch (e) {} } // v.0624: bridges took the place of some links
  m = { pool: 0, runs: 0, best: 0, cls: {}, wm: {}, ...m }; for (const k in GAME_CLASSES) m.cls[k] = { fav: 0, runs: 0, best: 0, boss: 0, ...(m.cls[k] || {}), tree: { ...((m.cls[k] || {}).tree || {}) } }; return m; };
const GAME_DEEP = [0, 1, 2, 2, 2, 2, 3, 0, 0], gameDeep = g => num(g.lap) * 3 + GAME_DEEP[num(g.area)], /* how good loot is, and the record: the later saferooms and the third quarter don't count as deeper, so a longer floor gives no better grades (v.0613) */
  gRests = g => 1 + Math.max(0, ...gameCrew().map(t => t.g ? gStatsOf(t).z('bed') : 0)) - ((g.rests || {}).lap === num(g.lap) ? num(g.rests.n) : 0), /* rests left on this floor */ gameFavs = g => gFavs(num(g.hype, num(g.views)));
function gameNode(cls, k) { // buy one level of a node; the class's own Favorites go first, then the shared pool. Returns false if it can't be
  const m = gameMeta(), c = Object.hasOwn(GAME_CLASSES, cls) && m.cls[cls]; if (!c || !Object.hasOwn(GAME_NODES, k) || gFull(c.tree, k) || !gOpen(c.tree, k, cls) || gUnfit(cls, k, c.tree)) return false; const p = gNodePrice(c.tree, k); if (c.fav + m.pool < p) return false; const own = Math.min(c.fav, p); c.fav -= own; m.pool -= p - own; c.tree[k] = gLv(c.tree, k) + 1; gameSave(m); return true; }
function gameUnspend(cls) { const m = gameMeta(), c = Object.hasOwn(GAME_CLASSES, cls) && m.cls[cls]; if (!c) return; c.fav += gSpent(c.tree); c.tree = {}; gameSave(m); } // free, as often as wanted (GM)
const GM = { busy: false, lair: 0, L: null, cp: null, striking: 0, fast: false, downAt: 0 };
const gameCrew = () => state.tokens.filter(t => t.kind === 'crawler');
if (GAME) walkAnimate = (orig => function () { if (GAME === 'engine' || V25.on) return; return orig.apply(this, arguments); })(walkAnimate); // v.0598: the flat board's own walking, unseen here
if (GAME) { // v.0598: and its fog, darkness, glow and wall edges. The 3D board makes its own; these were drawn for nobody, twice (here and at the game master's), at every step
  const flat = () => GAME === 'engine' || V25.on, skip = (orig, r) => function () { return flat() ? r : orig.apply(this, arguments); };
  renderFog = skip(renderFog); renderDarkness = skip(renderDarkness); lightGlowSVG = skip(lightGlowSVG, ''); renderWallEdges = skip(renderWallEdges); renderGhostMap = skip(renderGhostMap);
  /* The lit torch counted as a buff, so the flat board's green buff ring and blue walking streak were redrawn and sent to the graphics card about 30 times a second for the whole run, and hopped from square to square under a figure that glides. Gone in the game. */
  drawAuras = function () {}; fxNeedsLoop = function () { FX_TRAILS.length = 0; if (GAME === 'engine') FXI.length = 0; return FXI.length > 0 || (state.zones || []).some(z => z.scene === state.mode) || (!state.fxOff && fireObjs().length > 0); };
}
if (GAME === 'engine') {
  document.body.classList.add('gameMaster');
  { const i = BESTIARY.findIndex(e => e.zone === GAME_ZONE && e.name === 'Gnawtria'); if (i >= 0) BESTIARY.splice(i, 1); } // no art of its own yet, so it stays out of the game
  window.confirm = () => true; window.alert = () => {}; // nobody is here to answer
  openModal = function () {}; v25Follow = function () {}; v25Set = async function () {}; // never drawn in 3D: the player's screen does that
  editFreeze = function () {}; setupEditEnter = function () {}; swapScene = function () {};
  tidy = (orig => function () { // counted as they fall: bodies are cleared away before the fight is over
    const r = orig.apply(this, arguments), g = state.game; if (!g) return r;
    for (const m of state.tokens) if (m.kind === 'mob' && m.dead && !m.gameCounted) { m.gameCounted = 1; if (m.add) continue; g.kills = num(g.kills) + 1; (g.known = g.known || {})[m.name] = 1; (g.pot = g.pot || []).push({ id: m.id, name: m.name, x: Math.round(m.x), y: Math.round(m.y) }); const q = g.quest; if (q && q.on && !q.done && m.name === q.mob) { q.have++; if (q.have >= q.need) { q.done = true; gSay(`📜 Quest done: ${q.name}. Go back to a saferoom to collect.`); } } }
    return r;
  })(tidy);
}
const gameTorch = t => { if (!t.dead && !(t.buffs || []).some(b => b.light)) (t.buffs = t.buffs || []).push({ name: 'Lit torch', mods: {}, light: 20 }); }; // the dungeon is dark and this is a game to look at: everybody always carries a light (bright 20 ft, dim 20 more)
/* v.0578 (GM: "is there maybe some room to add more than 1 mob per encounter now"): each room gets one group from GAME_GROUPS for every crawler. Before the first saferoom only the easy ones (GM, v.0575). */
function gamePeople(L, g, crew, A = {}) {
  const S = crew[0], K = (x, y) => L.cell[y * L.cols + x] === 1, rooms = (L.rooms || []).filter(r => !(S.x >= r.x - 1 && S.x <= r.x + r.w && S.y >= r.y - 1 && S.y <= r.y + r.h)), first = g.area === 0 && !num(g.lap), pool = first ? GAME_GROUPS.easy : GAME_GROUPS[A.groups] && A.groups !== 'easy' ? GAME_GROUPS[A.groups] : GAME_GROUPS.deep, W = sightWalls(), E = g.things.find(t => t.k === 'exit'); let need = g.quest && !g.quest.done ? g.quest.need - g.quest.have : 0;
  if (A.mini || A.nest) { const b = gameLairMake(A, L); if (b && A.must && E) { E.lock = b.id; E.by = A.mini; } } // v.0623
  for (const r of rooms) { if (r.den) continue; const names = [], step = A.steps && A.steps[L.rooms.indexOf(r)]; if (A.steps && !step) continue; if (step) crew.forEach(() => names.push(...step)); /* v.0626: the sewer is the same every time */ for (let n = 0; !step && n < crew.length && names.length < 7; n++) { const T = need > 0 ? pool.filter(q => q.includes(g.quest.mob)) : [], from = T.length ? T : pool, q = from[Math.floor(Math.random() * from.length)]; names.push(...q); need -= q.filter(x => g.quest && x === g.quest.mob).length; }
    const cells = []; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (K(x, y)) cells.push([x, y]); if (!cells.length) continue; const away = cells.filter(([x, y]) => !clearSight(S.x + .5, S.y + .5, x + .5, y + .5, W)), from = away.length > 3 ? away : cells, at = from[Math.floor(Math.random() * from.length)], grp = uid();
    for (const n of names) gameMob(n, at[0], at[1], grp); }
}
function gameMob(name, x, y, grp) { // one Mob from the bestiary (its look), with the game's own numbers
  const as = (GAME_MOBS[name] || {}).as || name, e = BESTIARY.find(q => q.name === as && (q.zone === GAME_ZONE || as === 'Pack Rat')) || BESTIARY.find(q => q.name === as); if (!e) return null; const n = state.tokens.length; spawnFromBestiary(e, 1); const t = state.tokens[n]; if (!t) return null; const p = gameSpot(x, y), D = gMobDef(name, num(state.game.lap), gameCrew().length);
  Object.assign(t, { x: p.x, y: p.y, scene: 'combat', genMob: true, unaware: true, grp, hbSlots: D.hp, hb: D.hp, swarm: 1 }); if (as !== name) Object.assign(t, { name, rnum: false }); return t;
}
const gameWait = ms => new Promise(r => setTimeout(r, ms));
function gameSpot(x, y) { // the nearest open floor to a place: no wall, prop, person or Mob on it
  const L = GM.L, bad = new Set(); (state.objects || []).forEach(o => { if (!o.flat) objCells(o).forEach(c => bad.add(c.join())); }); state.tokens.forEach(t => { if (!t.dead) for (let j = 0; j < num(t.size, 1); j++) for (let i = 0; i < num(t.size, 1); i++) bad.add((t.x + i) + ',' + (t.y + j)); }); state.game.things.forEach(t => bad.add(t.x + ',' + t.y));
  let best = null; for (let j = 0; j < L.rows; j++) for (let i = 0; i < L.cols; i++) { if (L.cell[j * L.cols + i] !== 1 || bad.has(i + ',' + j) || (state.fog.water || {})[CK(i, j)]) continue; const d = (i - x) ** 2 + (j - y) ** 2; if (!best || d < best.d) best = { x: i, y: j, d }; }
  return best || { x: Math.round(x), y: Math.round(y) };
}
/* v.0586 (GM: "you have the safe room door floating in the rooms instead of in a wall … can you put that portal on a wall"): every exit stands in a flat stretch of wall, three squares wide, as near as it can to where it was wanted.
   Top walls first (the camera looks at those), then the sides, the bottom only if there's nothing else; never over a torch, or in water (v.0597: with furniture on a puddle the door was pushed off its wall, about 1 map in 50). `wall` is the side of the square it's on. */
function gameWallSpot(x, y) {
  const L = GM.L, den = (L.rooms || []).find(r => r.den), shops = new Set((state.objects || []).filter(o => o.flat && Object.hasOwn(GAS_PROPS, o.name) && GAS_PROPS[o.name].looks).flatMap(o => objCells(o).map(c => c.join()))), /* v.0600: rather not where a shop front is */ fl = (i, j) => i >= 0 && j >= 0 && i < L.cols && j < L.rows && L.cell[j * L.cols + i] === 1, free = (i, j) => { const p = gameSpot(i, j); return p.x === i && p.y === j; }, all = [], home = state.game.kind === 'dungeon' && (L.rooms || []).find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h), out = (i, j) => home && !(i >= home.x && i < home.x + home.w && j >= home.y && j < home.y + home.h) ? 30 : 0; // in the room it was meant for, if that has a wall for it
  for (let j = 0; j < L.rows; j++) for (let i = 0; i < L.cols; i++) if (fl(i, j) && !(state.fog.water || {})[CK(i, j)] && !(den && i >= den.x - 1 && i <= den.x + den.w && j >= den.y - 1 && j <= den.y + den.h) /* v.0623: never in the boss's room */) for (const [w, dx, dy, pen] of [['n', 0, -1, 0], ['w', -1, 0, 8], ['e', 1, 0, 8], ['s', 0, 1, 16]]) {
    if ([-1, 0, 1].some(k => fl(i + dx + k * dy, j + dy + k * dx) || !fl(i + k * dy, j + k * dx))) continue; const fx = i + .5 + dx / 2, fy = j + .5 + dy / 2; if ((state.lights || []).some(l => l.x != null && Math.hypot(num(l.x) - fx, num(l.y) - fy) < 1)) continue; all.push({ x: i, y: j, wall: w, d: Math.hypot(i - x, j - y) + pen + out(i, j) + ([-1, 0, 1].some(k => shops.has((i + k * dy) + ',' + (j + k * dx))) ? 9 : 0) }); }
  // furniture in the way of the best wall is taken out, but it would rather use a clear stretch close by
  const by = (i, j) => (state.objects || []).filter(o => !o.flat && objCells(o).some(c => c[0] === i && c[1] === j)); for (const q of all) { q.ok = free(q.x, q.y); if (!q.ok) { q.cut = by(q.x, q.y); q.d += 4; } }
  const p = all.sort((a, b) => a.d - b.d).find(q => q.ok || (q.cut.length && !q.cut.some(o => o.trap || o.name === 'Treasure Chest') && !state.game.things.some(t => t.x === q.x && t.y === q.y) && !state.tokens.some(t => !t.dead && t.x === q.x && t.y === q.y))); if (p && !p.ok) state.objects = state.objects.filter(o => !p.cut.includes(o)); return p || null;
}
const gameExit = (x, y, o) => { const p = gameWallSpot(x, y); return gameThing('exit', p ? p.x : x, p ? p.y : y, p ? { ...o, wall: p.wall } : o); };
const gameThing = (k, x, y, o = {}) => { const p = gameSpot(x, y), t = { id: uid(), k, x: p.x, y: p.y, ...o }; state.game.things.push(t); return t; };
async function gameArea(i) { // lay out area i of the run and put everybody in it
  if (GM.busy) return; GM.busy = true; const g = state.game, A = g.test ? GAME_TEST : GAME_RUN[i];
  mutate(() => { g.status = 'loading'; g.area = i; g.name = A.name; g.sub = A.sub; g.kind = A.k; g.goal = A.goal; g.things = []; g.pot = []; g.fight = null; state.combat.active = false; state.roll = null; state.rollQueue = []; state.decls = []; state.pending = []; state.drops = []; state.shops = [];
    state.tokens = gameCrew(); gameCrew().forEach(t => { t.scene = 'combat'; delete t.sneak; delete t.walking; delete t.g.f; if (t.dead) { t.dead = false; t.hb = 1; } gFit(t); }); });
  const seed = genNewSeed(), o = { ...genUI, theme: 'stone', layout: 'dungeon', themes: [], stairs: A.k === 'dungeon', ambush: false, seed, dark: 100, mobZone: '', mobs: 0, den: !!(A.mini || A.nest), ...A.gen };
  GM.L = await genApply(o); for (let k = 0; k < 200 && (state.map.gen || {}).seed !== seed; k++) await gameWait(50); await gameWait(60);
  mutate(() => {
    genSetDark(A.k === 'safe' ? 0 : 100); const L = GM.L, c = num(L.cols), r = num(L.rows), crew = gameCrew(); state.objects = state.objects.filter(x => x.name !== 'Stairwell down');
    for (const ch of state.objects.filter(x => x.name === 'Treasure Chest')) { const p = gameThing('chest', num(ch.x), num(ch.y), { name: 'Treasure Chest', obj: ch.id, ...(A.nest ? { deep: 1 } : {}) }); p.x = Math.floor(num(ch.x)); p.y = Math.floor(num(ch.y)); }
    if (A.k === 'dungeon') { const s = L.stairsAt || [c - 3, r - 3]; gameExit(s[0], s[1], { name: A.exit[0], label: A.exit[1] }); gamePeople(L, g, crew, A); }
    if (A.k === 'safe') {
      state.safe = []; for (let y = 0; y < r; y++) for (let x = 0; x < c; x++) if (L.cell[y * c + x] === 1) state.safe.push(CK(x, y));
      for (const p of A.people === 'guild' ? GUILD_PEOPLE : GAME_PEOPLE) gameThing('npc', c * p.at[0], r * p.at[1], { npc: p.npc, name: p.name, figure: p.figure }); gameExit(c * 0.93, r * 0.5, { name: A.exit[0], label: A.exit[1], ...(A.lead ? { boss2: A.lead } : {}) });
      if (A.lead) { const x = g.things.find(t => t.k === 'exit'), k = x.wall === 'n' || x.wall === 's' ? [1, 0] : [0, 1], S = new Set([-1, 0, 1].map(q => (x.x + k[0] * q) + ',' + (x.y + k[1] * q))); state.objects = state.objects.filter(o => o.flat || !objCells(o).some(c => S.has(c.join()))); } // v.0623: nothing in front of the Boss's doors
      crew.forEach((t, n) => { const p = gameSpot(c * 0.12, r * 0.5 + n); t.x = p.x; t.y = p.y; }); gameShop();
    }
    if (A.k === 'boss') {
      crew.forEach((t, n) => { const p = gameSpot(c * 0.5 + (n % 2 ? -1 : 1) * Math.ceil(n / 2), r - 2); t.x = p.x; t.y = p.y; }); // v.0616: he sits behind his drums at the back of the stage, with a Trash Princess for every crawler and one more (GM: "trash princess guards that help him out"). They're his backup too, so no gold or viewers, and they run when he falls
      const kit = state.objects.find(o => o.name === 'Big Drum Kit'), kx = kit ? kit.x + 1 : c >> 1, ky = kit ? kit.y : 3, b = gameMob('Hide-Hitter Crib Daddy', kx, ky - 1, 'boss'); g.boss = b.id; for (let n = 0; n < 1 + crew.length; n++) { const q = gameMob('Trash Princess', kx + (n % 2 ? -1 : 1) * (4 + (n >> 1)), ky + 1, 'boss'); if (q) q.add = 1; }
    }
    gameClear(); gasTidy(); state.fog.on = A.k !== 'safe'; state.fog.explored = []; crew.forEach(gameTorch); crew.forEach(gSneak); crew.forEach(t => { t.g.at0 = CK(t.x, t.y); }); if (i > 0 && i < GAME_START) gView(400); if (i === GAME_START) { g.learn = gameMeta().tut ? 0 : 1; g.step = 0; } if (i === GAME_GUILD) { const m = gameMeta(); if (!m.tut) { m.tut = 1; gameSave(m); } } g.status = 'play'; g.at = Date.now();
  });
  broadcast({ t: 'map', img: mapImage }); g.v = 5; if (!g.test) { GM.cp = JSON.stringify(state); try { localStorage.setItem('checkpoint', GM.cp); } catch (e) {} } saveMap(); GM.busy = false;
}
function gameClear() { // v.0570: props are solid now, so make sure everything that matters can be walked to; whatever solid stands in the only way goes
  const c = gameCrew()[0]; if (!c) return; const keep = { walls: state.walls, tokens: state.tokens }; let gone = 0; state.walls = state.walls.map(w => w[4] === 'door' ? [...w.slice(0, 4), 'open', ...w.slice(5)] : w); state.tokens = gameCrew();
  try { const want = [...state.game.things.map(t => ({ x: t.x, y: t.y, by: 1 })), ...keep.tokens.filter(t => t.kind === 'mob').map(t => ({ x: t.x, y: t.y, by: 0 }))];
    for (const w of want) for (let n = 0; n < 6; n++) { const f = findPath(c, c, null, 9999); let ok = false; for (let j = -w.by; j <= w.by && !ok; j++) for (let i = -w.by; i <= w.by && !ok; i++) ok = f.has(CK(w.x + i, w.y + j)); if (ok) break;
      propsOff = true; let p = null; try { p = findPath(c, c, w); } finally { propsOff = false; } if (!p || !p.path) break; const on = new Set(p.path.map(q => CK(q.x, q.y))), M = propMap(), at = state.game.things.find(t => t.k === 'chest' && t.x === w.x && t.y === w.y);
      const inWay = S => state.objects.filter(o => objSolid(o) && o.id !== (at || {}).obj && objCells(o).some(q => S.has(CK(...q)) && M.get(CK(...q)) === 'x')); let cut = inWay(on); if (!cut.length) cut = inWay(new Set([c, ...p.path].flatMap((q, k, a) => k && q.x !== a[k - 1].x && q.y !== a[k - 1].y ? [CK(q.x, a[k - 1].y), CK(a[k - 1].x, q.y)] : []))); /* v.0600: nothing on the way itself, but two props pinch a slanted step */ if (!cut.length) break; state.objects = state.objects.filter(o => !cut.includes(o)); gone += cut.length; }
  } finally { state.walls = keep.walls; state.tokens = keep.tokens; } return gone;
}
const gamePotion = (id, qty) => normItem({ id: uid(), gk: id, name: id === 'potion' ? 'Healing Potion' : 'Mana Potion', slot: 'none', consumable: true, qty, notes: id === 'potion' ? 'Heals 50 Health.' : 'Fills your Mana.' });
function gameGivePotion(t, id, qty = 1) { const i = t.inventory.find(q => q.gk === id); if (i) i.qty = num(i.qty, 1) + qty; else t.inventory.push(gamePotion(id, qty)); }
/* ---------- v.0578 (GM: "just have light / medium / heavy"; "those base bonuses remain present and additional affixes are just added on top") ---------- Light: Mana and Spell damage. Medium (leather): a little crit and Stealth. Heavy (plate, or mail as a second look): a share off
   every hit, for some Dodge. Anybody can wear anything. The numbers are in GAME_TIERS (1601); this gives a piece its look, name and place in the bag. */
const GAME_LOOK = { light: ['robe'], medium: ['leather'], heavy: ['plate', 'mail'] };
function gameGear(kind, slot, tier = 0, plain = false) { // kind: light / medium / heavy, 'shield', or a weapon's name
  const T = GAME_TIERS[tier], pk = a => a[Math.floor(Math.random() * a.length)], wt = GAME_LOOK[kind], c = plain || !wt ? 0 : pk([0, 0, ...ARMOR_DYES.keys()]), look = wt ? plain ? wt[0] : pk(wt) : '', base = wt ? RANDOM_ARMOR[look][ARMOR_SLOTS.indexOf(slot)] : kind === 'Knuckles' ? 'Brass Knuckles' : kind === 'shield' ? 'Round Shield' : kind === 'offhand' ? plain ? 'Parrying Dagger' : pk(['Parrying Dagger', 'Main Gauche', 'Stiletto', 'Dirk', 'Sword Breaker']) : kind, gk = wt || kind === 'shield' || kind === 'offhand' ? kind : 'weapon', R = plain ? { mods: gGearBase(gk, 0), word: '' } : gGearRoll(gk, tier);
  return normItem({ id: uid(), name: [tier ? T.n : '', R.word, base].filter(Boolean).join(' '), slot: wt ? slot : 'hand', ...(wt ? { armor: look, ...(c ? { dye: String(c) } : {}) } : kind === 'shield' ? { shield: true, armor: 'shield' } : kind === 'offhand' ? { off: true, armor: 'dagger' } : { skill: kind, hands: (GAME_WEAPONS[kind] || {}).both || kind === 'Bow' ? 2 : 1 }), wt: kind, tier, gm: R.mods, mods: {} });
}
/* v.0594 (GM: "my rogues loot boxes are giving daggers almost exclusively it should be a bit more random than that and should be able to give other weapon types"): 1 piece in 4 is a weapon or shield. In a box that's any weapon in the
   game, your own class's a bit more often; one you can't use is for selling. The shop (own) only stocks what you can use. The last two kinds you were given don't come up again, so there are no runs of the same thing. */
function gameLootItem(t, tier, own = false) {
  const C = GAME_CLASSES[t.g.cls], S0 = gStatsOf(t), pk = a => a[Math.floor(Math.random() * a.length)], last = t.g.loot || (t.g.loot = []); let kind, slot;
  for (let n = 0; n < 12; n++) { if (Math.random() < .25) { slot = 'hand'; kind = own || Math.random() < .55 ? ((C.shield || C.off) && !S0.W.both && Math.random() < .4 ? C.off || 'shield' : S0.weapon) : pk([...Object.keys(GAME_WEAPONS), 'shield', 'offhand']); } else { slot = pk(ARMOR_SLOTS); kind = pk(['light', 'medium', 'heavy']); } if (!last.includes(slot === 'hand' ? kind : slot)) break; }
  last.push(slot === 'hand' ? kind : slot); if (last.length > 2) last.shift(); return gameGear(kind, slot, slot === 'hand' ? Math.max(1, tier) : tier); /* a Common weapon is what you already carry */
}
function gameBox(t, o = {}) { // a sealed box in the pack, opened in a saferoom. o.up: grades better than rolled; o.least: at least this grade; o.deep: rolled as if this much deeper (v.0597: a Quest Box; it was a whole grade better, so a Silver one time in five or more on the first floor)
  const g = state.game, S = gStatsOf(t), tier = Math.min(4, Math.max(num(o.least), gTierRoll(gameDeep(g) + num(o.deep), S.z('luck')) + num(o.up))), T = GAME_TIERS[tier], items = [gameLootItem(t, tier)]; if (Math.random() * 100 < S.z('bag2')) items.push(gameLootItem(t, tier)); if (Math.random() < .5) items.push(gamePotion(gStatsOf(t).manaMax && Math.random() < .4 ? 'mpotion' : 'potion', 1));
  t.inventory.push(normItem({ id: uid(), name: `${T.n} ${o.name || 'Loot Box'}`, slot: 'none', gbox: { tier, items, gold: gGold(t, 3 + tier * 4) } }));
}
const gGold = (t, n) => Math.max(1, Math.round(n * (1 + gStatsOf(t).z('gold') / 100)));
function gameLoot() { // the fight is won: gold, and from a Boss a box
  const g = state.game, dead = g.pot || [], crew = gUp(); g.pot = [];
  if (!dead.length || !crew.length) return; const got = { gold: 0, boxes: 0 }, boss = dead.some(m => m.id === g.boss); for (const m of dead) { const to = crew[Math.floor(Math.random() * crew.length)], n = gGold(to, dN(1, 6) + 1 + gStatsOf(to).z('coins')); if (Math.random() * 100 < gStatsOf(to).z('drop')) { gameGivePotion(to, 'potion', 1); gSay('🧪 It dropped a Healing Potion.'); } to.gold = num(to.gold) + n; got.gold += n; }
  if (boss) { g.bosses = num(g.bosses) + 1; gView(Math.round(2000 * (1 + avgOf(crew.map(t => gStatsOf(t).z('favBoss'))) / 100))); for (const c of crew) { gameBox(c, { name: 'Boss Box', least: 2, up: gStatsOf(c).z('jackpot') }); gameLevel(c, 'the Boss is dead'); got.boxes++; } } // v.0608 (GM: "fights should not drop loot boxes other than bosses")
  gameLairWon(dead); if (dead.some(m => (GAME_MOBS[m.name] || {}).mini)) for (const c of crew) { gameBox(c, { name: 'Mini Boss Box', least: 1, up: gStatsOf(c).z('jackpot') }); got.boxes++; } // v.0613 (GM: "mini bosses will drop a loot box it wont provide any other bonuses for now")
  g.won = { id: uid(), at: Date.now(), ...got, mobs: dead.length };
  if (boss) { const b = dead.find(m => m.id === g.boss); g.goal = 'Take the stairs'; const A = GAME_RUN[g.area]; gameExit(b.x + 1, b.y, { name: A.exit[0], label: A.exit[1], known: 1 }); /* v.0594: shown wherever they are; in a wall nobody had looked at yet, they stayed hidden */ }
}
function gameLevel(t, why) { t.g.level = num(t.g.level, 1) + 1; const up = gFit(t); if (!t.dead) t.hb = Math.min(t.hbSlots, t.hb + up); gSay(`⬆️ Level ${t.g.level}: +10 Health (${why}).`, 'up'); }
function gameShop() { // four pieces of gear and potions; better the deeper you are
  const g = state.game, crew = gameCrew(), S = [{ id: uid(), item: gamePotion('potion', 1), price: 12, qty: 4 }]; if (crew.some(t => gStatsOf(t).manaMax)) S.push({ id: uid(), item: gamePotion('mpotion', 1), price: 12, qty: 3 });
  for (let k = 0; k < 4 + Math.max(0, ...crew.map(t => gStatsOf(t).z('stock'))); k++) { const tier = Math.max(0, Math.min(3, gTierRoll(gameDeep(g)))), i = gameLootItem(crew[k % crew.length], tier, true); S.push({ id: uid(), item: i, price: GAME_TIERS[num(i.tier)].gold + Math.floor(Math.random() * 4) * 2, qty: 1 }); } g.shop = S; g.restocks = 0;
}
/* v.0608 (GM: "a store reset cost"; "20 the first time, doubling with each use at that shop … back to 20 at the next shop"): 0 = no talent for it */
const gRestockCost = t => { const l = gStatsOf(t).z('restock'); return l ? (l > 1 ? 10 : 20) * 2 ** num(state.game.restocks) : 0; };
const gameCost = (t, n) => Math.max(1, Math.round(n * (1 - gStatsOf(t).z('haggle') / 100))), gameWorth = i => i.gm ? Math.max(2, Math.round(GAME_TIERS[num(i.tier)].gold / 4)) : 0;
function gameTick() { // is anybody left?
  const g = state.game; if (!g || GM.busy || GM.striking || g.status !== 'play') return; const crew = gameCrew(); if (g.learn && g.area === GAME_START && GM.L && GM.L.last) { const n = Math.max(num(g.step), ...gUp().map(t => GM.L.rooms.findIndex(r => !r.den && t.x >= r.x && t.x < r.x + r.w && t.y >= r.y && t.y < r.y + r.h))); if (n > num(g.step)) mutate(() => { g.step = n; }); } /* v.0626: how far along the tips are */ if (!crew.length || !crew.every(t => t.dead)) { GM.downAt = 0; return; }
  if (!GM.downAt) { GM.downAt = Date.now(); return; } if (Date.now() - GM.downAt < (GM.fast ? 0 : 1600)) return; GM.downAt = 0; mutate(() => { g.status = 'dead'; g.fight = null; g.favs = g.test ? 0 : gameFavs(g); }); if (g.test) { sendAll(); return; } gamePay(g);
  try { localStorage.removeItem('checkpoint'); } catch (e) {} GM.cp = null; sendAll();
}
function gamePay(g) { const m = gameMeta(); m.runs++; m.best = Math.max(m.best, gameDeep(g) + 1); for (const k of new Set(gameCrew().map(t => t.g.cls))) { const c = m.cls[k]; c.fav += gameFavs(g); c.runs++; c.best = Math.max(c.best, gameDeep(g) + 1); c.boss += num(g.bosses); } gameSave(m); }
/* ---------- v.0578 (GM: "no more picking your weapons or spells the classes each have a pre set kit"): gameCrawler() makes the crawler for both the creation screen and the run, so what's shown is what you get ---------- */
function gameCrawler(w) { // { name, cls, figure }
  const cls = Object.hasOwn(GAME_CLASSES, String(w.cls)) ? w.cls : 'fighter', C = GAME_CLASSES[cls], t = normalize({ tokens: [{ id: uid(), kind: 'crawler', x: 0, y: 0, size: 1 }] }).tokens[0], tree = gameMeta().cls[cls].tree;
  t.name = String(w.name || '').trim().slice(0, 24) || GAME_NAMES[Math.floor(Math.random() * GAME_NAMES.length)]; t.figure = w.figure && dollName(w.figure) ? { ...w.figure, wear: [] } : dollNew('male'); t.art = 'none'; t.scene = 'combat'; t.move = 30; t.cls = C.name; t.g = gHero(cls, tree, String(w.weapon || '')); t.g.wm = JSON.parse(JSON.stringify(gameMeta().wm)); /* v.0633 */ t.skills = cls === 'rogue' ? [{ name: 'Detect Trap', rank: 6 }] : []; t.spells = []; t.inventory = []; t.attacks = [];
  for (const [k, slot] of C.armor) t.inventory.push(gameGear(k, slot, 0, true)); t.inventory.push(gameGear(t.g.weapon, 'hand', 0, true)); const free = !GAME_WEAPONS[t.g.weapon].both; if (C.off && free) t.inventory.push(gameGear(C.off, 'hand', 0, true)); if (C.shield && free) t.inventory.push(gameGear('shield', 'hand', 0, true)); for (const i of [...t.inventory]) if (!i.off) equipItem(t, i.id); { const o = t.inventory.find(i => i.off); if (o) t.equip.handL = o.id; }
  const S = gStatsOf(t); t.gold = C.gold + S.z('gold0'); t.g.favor = 1 + S.z('favor'); t.g.mp = S.manaMax; gFit(t); t.hb = t.hbSlots; gameGivePotion(t, 'potion', 2 + S.z('potion')); return t;
}
const GAME_NAMES = ['Ash', 'Bix', 'Cass', 'Dell', 'Ember', 'Finch', 'Gale', 'Harlow', 'Indy', 'Juno', 'Knox', 'Lux', 'Moss', 'Nell', 'Odd', 'Pike', 'Quill', 'Reed', 'Sable', 'Tamsin', 'Vesper', 'Wren'];
function gameNew(crew, m) { // a fresh run with these crawlers
  if (m.test && state.game && !state.game.test && state.game.status === 'play') try { localStorage.setItem('checkpoint', JSON.stringify(state)); } catch (e) {} // the run that was open is kept as it stands
  GM.busy = false; GM.striking = 0; GM.lair = 0; mutate(() => {
    state = normalize({ mode: 'combat' }); state.mode = 'combat'; state.floor = 1; state.tokens = []; state.game = { v: 5, status: 'loading', run: uid(), lap: 0, area: 0, things: [], kills: 0, views: 0, known: {}, news: [], began: Date.now(), quest: null, fight: null, ...(m.test ? { test: 1 } : {}) };
    for (const w of crew) { const t = gameCrawler(w); state.tokens.push(t); for (let n = gStatsOf(t).z('box'); n > 0; n--) gameBox(t, { name: 'Welcome Gift' }); (state.claims = state.claims || {})[t.id] = { dev: m.dev, at: Date.now(), fbUid: null }; }
  });
  { const M = gameMeta(); return gameArea(m.test || (m.skip && (M.tut || M.runs)) ? 0 : GAME_START); } // v.0626: the sewer first; whoever has been through it can start in the streets, without its gold and boxes
}
function gameTalk(t, how) { // what an NPC does for you; what they say is on the player's screen (1610)
  const g = state.game, q = g.quest;
  if (how === 'rest') { if (gRests(g) < 1) return; if (!gUp().some(c => { const S = gStatsOf(c); return c.hb < S.hpMax || num(c.g.mp) < S.manaMax || num(c.g.favor) < 1 + S.z('favor'); })) return gSay('You don’t need a rest yet. Save it.', 'no'); g.rests = { lap: num(g.lap), n: ((g.rests || {}).lap === num(g.lap) ? num(g.rests.n) : 0) + 1 }; for (const c of gUp()) { const S = gStatsOf(c); c.hb = S.hpMax; c.g.mp = S.manaMax; c.g.favor = Math.max(num(c.g.favor), 1 + S.z('favor')); } gSay('⛺ Rested: full Health and Mana, and the AI likes you again.'); }
  if (how === 'mend' && g.area === GAME_GUILD) { for (const c of gUp()) { const S = gStatsOf(c); c.hb = S.hpMax; c.g.mp = S.manaMax; } gSay('🩹 Patched up: full Health and Mana.'); } // v.0626: once is all it's good for, there are no fights in here; it doesn't use up the floor's rest
  if (how === 'quest' && !q) g.quest = { on: true, name: 'Pest Control', mob: 'Scat Thug', need: 1 + gameCrew().length, have: 0 };
  if (how === 'claim' && q && q.done && !q.paid) { q.paid = true; for (const c of gUp()) { gameBox(c, { name: 'Quest Box', least: 1, deep: 1 }); gameLevel(c, 'quest complete'); } }
}
function gameBag(t, m) { // wearing, taking off, opening boxes, buying and selling
  const i = t.inventory.find(q => q.id === m.id), safe = state.game.kind === 'safe';
  if (m.a === 'wear' && i && i.gm) { if (gFight()) return gSay('Not in the middle of a fight.', 'no'); if (i.skill && !gWeapons(t.g.cls, t.g.tree).includes(i.skill)) return gSay('You don’t know how to use that.', 'no'); if (i.shield && !GAME_CLASSES[t.g.cls].shield) return gSay('Your class doesn’t use a shield.', 'no'); if (i.off && !GAME_CLASSES[t.g.cls].off) return gSay('Only a Rogue fights with a second dagger.', 'no');
    const e = t.equip; if (i.skill) { t.g.weapon = i.skill; if (!t.g.sk[i.skill]) t.g.sk[i.skill] = { r: 1, x: 0 }; } if ((i.shield || i.off) && e.handL === '2H') return gSay('Both your hands are on your weapon.', 'no'); if (i.shield || i.off) { if (e.handL) unequip(t, e.handL); e.handL = i.id; } else if (i.skill && num(i.hands) < 2) { if (e.handR) unequip(t, e.handR); e.handR = i.id; } else equipItem(t, i.id); gFit(t); }
  if (m.a === 'off' && i && !i.skill && !gFight()) { unequip(t, i.id); gFit(t); }
  if (m.a === 'openall' || (m.a === 'open' && i && i.gbox)) { // v.0608 (GM: "include an open all loot boxes option")
    if (!safe) return gSay('Boxes only open in a saferoom.', 'no'); const L = m.a === 'open' ? [i] : t.inventory.filter(q => q.gbox); if (!L.length) return; const got = L.flatMap(q => q.gbox.items), gold = L.reduce((a, q) => a + q.gbox.gold, 0); t.inventory = t.inventory.filter(q => !L.includes(q)); t.gold = num(t.gold) + gold;
    for (const q of got) q.gk ? gameGivePotion(t, q.gk, num(q.qty, 1)) : t.inventory.push(normItem(q)); const pots = {}, show = []; for (const q of got) { if (q.gk && pots[q.gk]) { pots[q.gk].n += num(q.qty, 1); continue; } const e = { name: q.name, tier: num(q.tier), n: num(q.qty, 1), text: q.gm ? gGearText(q) : q.notes }; if (q.gk) pots[q.gk] = e; show.push(e); }
    state.game.opened = { id: uid(), name: L.length > 1 ? `${L.length} boxes` : L[0].name, tier: Math.max(...L.map(q => q.gbox.tier)), gold, items: show.sort((a, b) => b.tier - a.tier) }; }
  if (m.a === 'restock' && safe) { const g = state.game, c = gRestockCost(t); if (!c) return; if (num(t.gold) < c) return gSay('Not enough gold.', 'no'); t.gold -= c; const n = num(g.restocks) + 1; gameShop(); g.restocks = n; }
  if (m.a === 'buy' && safe) { const s = (state.game.shop || []).find(q => q.id === m.id); if (!s || s.qty < 1) return; const c = gameCost(t, s.price); if (num(t.gold) < c) return gSay('Not enough gold.', 'no'); t.gold -= c; s.qty--; s.item.gk ? gameGivePotion(t, s.item.gk) : t.inventory.push(normItem({ ...s.item, id: uid() })); state.game.shop = state.game.shop.filter(q => q.qty > 0); }
  if (m.a === 'sell' && safe && i && i.gm && !equippedIds(t).includes(i.id)) { t.inventory = t.inventory.filter(q => q !== i); t.gold = num(t.gold) + gameWorth(i); }
}
const GAME_OK = ['deckMove', 'deckDoor', 'claim', 'hello', 'deckBug']; // the only table requests the game still answers (doors and walking about are the table's rules)
handleRequest = (orig => function (m) {
  if (GAME !== 'engine' || !m) return orig.apply(this, arguments); const kind = String(m.kind || '');
  if (!/^game/.test(kind)) { if (!GAME_OK.includes(kind) || gFight() || GM.striking || (GM.lair && GM.lair === m.crawlerId) || (kind === 'deckDoor' && gLairOf(m.door))) return; /* v.0623: a boss's doors only open for a fight */ if (kind === 'deckMove' && m.n) { const t = deckClaimOK(m); if (!t) return; t.g.mn = num(m.n); if (t.x !== m.fx || t.y !== m.fy) return; } /* v.0598: which step this answers; a step that began somewhere else is an old one */ return orig.apply(this, arguments); }
  if (kind === 'gameNew') { gameNew((m.crew || []).slice(0, 6), m); return; } if (kind === 'gameLoad') { gameContinue(m); return; } if (kind === 'gameReset') { gameUnspend(m.cls); sendAll(); return; } if (kind === 'gameNode') { gameNode(m.cls, String(m.k)); sendAll(); return; }
  const g = state.game, t = deckClaimOK(m); if (!g || !t || GM.busy || GM.lair === t.id || g.status !== 'play' || t.dead) return; if (kind === 'gameDo') { gDo(t, m); return; } if (kind === 'gameBag') { mutate(() => { gameBag(t, m); }); return; } if (kind === 'gameUse') { const x = g.things.find(q => q.id === m.id); if (x && x.k === 'lair') { gameLairIn(x, t); return; } } if (g.fight) return;
  if (kind === 'gameUse') {
    const x = g.things.find(q => q.id === m.id); if (!x || distFt(t, { x: x.x, y: x.y, size: 1 }) > 10) return;
    if (x.k === 'chest' && !x.open) mutate(() => { x.open = true; { const c = state.objects.find(q => q.id === x.obj); if (c) { c.open = 1; c.openAt = Date.now(); } } /* v.0609 (GM: "instead of chests dispearing can they just open") */ gameBox(t, { name: x.deep ? 'Nest Box' : 'Adventurer Box', least: 1, deep: num(x.deep), up: gStatsOf(t).z('jackpot') }); g.won = { id: uid(), at: Date.now(), chest: 1, boxes: 1 }; });
    if (x.k === 'exit') { const D = g.things.find(q => q.k === 'lair' && !q.open), who = D && gUp().find(c => gInLair(D, c)); if (who) { mutate(() => gSay(`${who.name} is still locked in with ${D.name}.`, 'no')); return; } } // v.0626: nobody gets left behind, or pulled out
    if (x.k === 'exit' && x.lock && state.tokens.some(q => q.id === x.lock && !q.dead)) { mutate(() => gSay(`Locked. ${x.by} has the key.`, 'no')); return; } // v.0613
    if (x.k === 'exit') { if (g.test) gameArea(0); else if (g.kind !== 'boss') gameArea(gNextArea(g)); else { mutate(() => { g.lap = num(g.lap) + 1; }); gameArea(1); } } return;
  }
  if (kind === 'gameTalk') { if (!g.things.some(q => q.k === 'npc' && distFt(t, { x: q.x, y: q.y, size: 1 }) <= 10)) return; mutate(() => gameTalk(t, m.how)); }
})(handleRequest);
function gameClaim(m) { if (m && m.dev) for (const c of gameCrew()) (state.claims = state.claims || {})[c.id] = { dev: m.dev, at: Date.now(), fbUid: null }; }
{ let s = null; try { s = GAME && localStorage.getItem('checkpoint'); if (s && !((JSON.parse(s).game || {}).v >= 2)) localStorage.removeItem('checkpoint'); } catch (e) {} } // a run saved under the old rules can't go on under these
function gameContinue(m) { // back into the saved run: where it was left, or the start of the area if it stopped halfway through a map
  const s = localStorage.getItem('checkpoint'); if (!s) return; GM.cp = s; if (!state.game || state.game.test || state.game.status !== 'play') state = normalize(JSON.parse(s)); GM.busy = false; { const g = state.game; if (num(g.v) < 3) { g.v = 3; if (num(g.area) === 3) g.area = 4; if (String(g.rested || '').endsWith('|' + num(g.lap))) g.rests = { lap: num(g.lap), n: 1 }; } if (num(g.v) < 4) { g.v = 4; for (const t of state.tokens) if (t.g) { t.g.tree = {}; t.g.weapon = GAME_CLASSES[t.g.cls].weapon; gFit(t); } } /* v.0604: a run from before the stats goes on without its old talents (they're paid back) */ if (num(g.v) < 5) { g.v = 5; g.area = [0, 1, 2, 5, 6][num(g.area)] || 0; } /* v.0613: two more quarters before the Boss; a run already at the last saferoom stays there */ } /* v.0596: a run saved before there were two saferooms */ mapImage = loadMapFor('combat'); mutate(() => { gameClaim(m); state.game.status = 'play'; state.game.fight = null; for (const t of state.tokens) { if (t.g) { delete t.g.f; delete t.g.sw; gSneak(t); } if (t.kind === 'mob') t.unaware = true; } }); GM.L = { cols: num(state.map.cols), rows: num(state.map.rows), cell: gameFloorCells() }; sendAll(); }
function gameFloorCells() { const c = num(state.map.cols), r = num(state.map.rows), out = new Array(c * r).fill(0), S = gameCrew()[0]; if (!S) return out; const q = [[S.x, S.y]], W = sightWalls().concat((state.walls || []).filter(w => w[4] === 'door')); out[S.y * c + S.x] = 1; const shut = (state.walls || []).filter(w => w[4] !== 'door' && w[4] !== 'open'); // a saved area: floor is what the crawlers can reach, doors or not
  while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= c || b >= r || out[b * c + a] || !clearSight(x + .5, y + .5, a + .5, b + .5, shut)) continue; out[b * c + a] = 1; q.push([a, b]); } } return out; }
if (GAME === 'engine') setInterval(() => { try { gameTick(); } catch (e) { console.warn('game master', e); } }, 350);

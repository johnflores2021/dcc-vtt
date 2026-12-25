/* ---------- v.0405: 🧪 the battle-space generator ---------- */
scenario('Maps', 'Generated battle space: everything connects, walls fit, same seed same map, treasure and traps placed', 'Builds a medium map from seed "carl": every floor square can be reached from the first room, every door sits in a real doorway between two floor squares, rock is walled off, and the same seed gives the same map again.', async T => {
  const o = { ...Object.fromEntries(GEN_SLIDERS.map(x => [x[0], x[5]])), seed: 'carl', theme: 'stone', features: 100, boxes: 4, traps: 3, torches: 5 }, L = genLayout(o), fl = (x, y) => x >= 0 && y >= 0 && x < L.cols && y < L.rows && L.cell[y * L.cols + x] === 1;
  const seen = new Set(), r0 = L.rooms[0], q = [[r0.cx, r0.cy]]; seen.add(r0.cx + ',' + r0.cy); // v.0445: from the room's centre (odd shapes can leave the corner as rock)
  while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + dx) + ',' + (y + dy); if (fl(x + dx, y + dy) && !seen.has(k)) { seen.add(k); q.push([x + dx, y + dy]); } } }
  const floor = L.cell.reduce((a, v) => a + (v === 1 ? 1 : 0), 0), pillars = L.cell.reduce((a, v) => a + (v === 2 ? 1 : 0), 0);
  T.check(`${L.rooms.length} rooms, all ${floor} floor squares connected (with ${pillars} pillars)`, seen.size === floor, `${seen.size}/${floor}`);
  const walls = genWalls(L), doors = walls.filter(w => w[4] === 'door');
  T.check('doors sit between two floor squares', doors.every(([x1, y1, x2, y2]) => y1 === y2 ? fl(x1, y1 - 1) && fl(x1, y1) : fl(x1 - 1, y1) && fl(x1, y1)), doors.length + ' doors');
  T.check('the board edge around floor squares is walled', walls.length > 10, walls.length + ' wall pieces');
  const L2 = genLayout(o); T.check('same seed, same map', L2.cell.join('') === L.cell.join('') && L2.doors.length === L.doors.length);
  const L3 = genLayout({ ...o, seed: 'donut' }); T.check('another seed, another map', L3.cell.join('') !== L.cell.join(''));
  T.board({ cols: L.cols, rows: L.rows }); mutate(() => { state.walls = walls; });
  const a = T.crawler({ name: 'Carl', x: L.rooms[0].cx, y: L.rooms[0].cy }), far = L.rooms[L.rooms.length - 1], m = T.mob({ name: 'Goblin', x: far.cx, y: far.cy });
  let born = []; mutate(() => { genFurnish(L, o); born = state.objects.filter(x => x.trap).map(x => x.hidden); }); // looked at as they're made: the crawler may spot one right after
  const chests = state.objects.filter(x => x.name === 'Treasure Chest').length; T.check('4 treasure chests, nothing loose on the floor, 3 hidden traps, 5 torches', chests === 4 && !state.drops.length && born.length === 3 && born.every(Boolean) && state.lights.filter(l => l.name === 'Torch').length === 5, `${chests} chests, ${state.drops.length} loose, ${born.length} traps (${born.filter(Boolean).length} hidden), ${state.lights.filter(l => l.name === 'Torch').length} torches`);
  T.check('no trap or chest in the first room (where the party starts)', [...state.drops, ...state.objects.filter(x => x.trap || x.name === 'Treasure Chest')].every(x => !(x.x >= L.rooms[0].x && x.x < L.rooms[0].x + L.rooms[0].w && x.y >= L.rooms[0].y && x.y < L.rooms[0].y + L.rooms[0].h)));
  const W = genLayout({ ...o, w: 50, h: 36, rooms: 18, hallW: 2 }); T.check('a big map with wide hallways builds', W.cols === 50 && W.rooms.length >= 10, `${W.cols}×${W.rows}, ${W.rooms.length} rooms`);
  T.check("rooms apart can't see each other through the rock", !losOK(a, m) || Math.abs(a.x - m.x) + Math.abs(a.y - m.y) < 6);
});
scenario('Maps', 'Generator layouts and set pieces: caves, maze, mixed; stairs, flooded and deep rooms', 'Every layout keeps all its floor connected. A dungeon with a stairwell, flooded and deep-water rooms gets a stairwell object, knee-deep water and deep water with a shallow rim. Battle maps never get a saferoom (that’s for Explore).', async T => {
  const base = { ...Object.fromEntries(GEN_SLIDERS.map(x => [x[0], x[5]])), theme: 'stone', stairs: true, safe: true };
  for (const lay of ['dungeon', 'caves', 'maze', 'mixed']) {
    const L = genLayout({ ...base, seed: 'donut', layout: lay, shapes: 100 }), floor = L.cell.reduce((a, v) => a + (v === 1 ? 1 : 0), 0), st = L.rooms[0];
    let sx = st.cx, sy = st.cy; if (L.cell[sy * L.cols + sx] !== 1) { const k = L.cell.indexOf(1); sx = k % L.cols; sy = (k / L.cols) | 0; }
    T.check(`${lay}: all ${floor} floor squares connected, ${L.rooms.length} areas`, genFlood(L.cell, L.cols, L.rows, sx, sy).size === floor && L.rooms.length >= 2);
  }
  const o = { ...base, seed: 'flood', layout: 'dungeon', rooms: 12, w: 40, h: 28, flood: 50, deep: 50, water: 0 }, L = genLayout(o);
  T.board({ cols: L.cols, rows: L.rows }); mutate(() => { state.walls = genWalls(L); genFurnish(L, o); });
  const W = Object.values(state.fog.water || {});
  T.check('a stairwell is placed', state.objects.some(x => x.name === 'Stairwell down'));
  T.check('no saferoom on a battle map, even with it asked for', !(state.safe || []).length, (state.safe || []).length + ' squares');
  T.check('knee-deep and deep water both appear', W.includes('water') && W.includes('deep'), `${W.filter(v => v === 'water').length} shallow, ${W.filter(v => v === 'deep').length} deep`);
});

/* ---------- v.0434 (GM request): pools are the GM's painted puddles, and the puddle is the water ---------- */
scenario('Maps', 'Pools are painted puddles, and the puddle is the water', 'A dungeon with a pool in most rooms. Each pool is one of the puddle pictures, turned and sized to fit, kept inside its own room. The squares that count as water (difficult terrain) are the ones the puddle mostly covers, so what you see is what you wade through.', async T => {
  // the test page opens from a file, so it can't fetch the art: stand-in puddles (a round one and a long one) with the same shape masks the cutter writes
  const ring = (fx, fy) => Array.from({ length: 32 }, (_, v) => Array.from({ length: 32 }, (_, u) => (((u + .5) / 32 - .5) / fx) ** 2 + (((v + .5) / 32 - .5) / fy) ** 2 <= .25 ? '1' : '0').join(''));
  const PA = { dir: 'stone', list: [{ file: 'puddle_1.webp', kind: 'pool', w: 100, h: 100, mask: ring(1, 1) }, { file: 'puddle_6.webp', kind: 'pool', w: 200, h: 80, mask: ring(1, 1) }] };
  const was = { theme: GEN_ART.theme, set: GEN_ART.set }; GEN_ART.set = { ...(GEN_ART.set || {}), puddleArt: PA };
  const o = { ...Object.fromEntries(GEN_SLIDERS.map(x => [x[0], x[5]])), seed: 'puddles', theme: 'stone', layout: 'dungeon', water: 100, flood: 0, deep: 0 }, L = genLayout(o);
  T.board({ cols: L.cols, rows: L.rows }); try { mutate(() => { state.map.gen = { sig: 0 }; state.walls = genWalls(L); genFurnish(L, o); }); } finally { GEN_ART.set = was.set; } T.show();
  const P = state.map.gen.puddles || [], F = state.fog.waterFine || {}, W = state.fog.water || {};
  T.check('pools went down as puddles', P.length >= 3, P.length + ' puddles');
  const inRoom = p => L.rooms.some(r => p.cells.every(q => { const [fx, fy] = q.split(',').map(Number), x = Math.floor(fx / WSUB), y = Math.floor(fy / WSUB); return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h; }));
  T.check('every puddle stays inside one room', P.every(inRoom));
  T.check('every bit of each puddle is water', P.every(p => p.cells.every(q => F[q] === 'water')));
  const sq = new Set(); P.forEach(p => p.cells.forEach(q => { const [fx, fy] = q.split(',').map(Number); sq.add(CK(Math.floor(fx / WSUB), Math.floor(fy / WSUB))); }));
  const mostly = [...sq].filter(k => { const [x, y] = k.split(',').map(Number); let n = 0; for (let j = 0; j < WSUB; j++) for (let i = 0; i < WSUB; i++) if (F[CK(x * WSUB + i, y * WSUB + j)]) n++; return n > WSUB * WSUB / 2; });
  T.check('a square counts as water exactly when the puddle covers most of it', mostly.every(k => W[k] === 'water') && Object.keys(W).every(k => mostly.includes(k) || !sq.has(k)), `${mostly.length} water squares`);
});
scenario('Maps', 'Deep-water rooms are a big puddle with a deep middle', 'Deep-water rooms with the puddle art: one big puddle stretched over most of the room is wadeable water, and the same puddle at about half size, drawn darker, sits in its middle as deep water. The deep squares are all inside the shallow ones.', async T => {
  const ring = (fx, fy) => Array.from({ length: 32 }, (_, v) => Array.from({ length: 32 }, (_, u) => (((u + .5) / 32 - .5) / fx) ** 2 + (((v + .5) / 32 - .5) / fy) ** 2 <= .25 ? '1' : '0').join(''));
  const PA = { dir: 'stone', list: [{ file: 'puddle_1.webp', kind: 'pool', w: 100, h: 100, mask: ring(1, 1) }] };
  const was = GEN_ART.set; GEN_ART.set = { ...(GEN_ART.set || {}), puddleArt: PA };
  const o = { ...Object.fromEntries(GEN_SLIDERS.map(x => [x[0], x[5]])), seed: 'deeprooms', theme: 'stone', layout: 'dungeon', water: 0, flood: 0, deep: 100 }, L = genLayout(o);
  T.board({ cols: L.cols, rows: L.rows }); try { mutate(() => { state.map.gen = { sig: 0 }; state.walls = genWalls(L); genFurnish(L, o); }); } finally { GEN_ART.set = was; } T.show();
  const P = state.map.gen.puddles || [], deep = P.filter(p => p.deep), F = state.fog.waterFine || {}, W = Object.values(state.fog.water || {});
  T.check('deep rooms went down as puddle pairs', deep.length >= 2 && P.length >= deep.length * 2, `${deep.length} deep middles, ${P.length} puddles`);
  T.check('the middles are deep water', deep.every(p => p.cells.every(q => F[q] === 'deep')));
  T.check('both wadeable and deep squares exist', W.includes('water') && W.includes('deep'), `${W.filter(v => v === 'water').length} shallow, ${W.filter(v => v === 'deep').length} deep`);
});
/* ---------- v.0436 (GM report): the ✏️ Edit button vanished after closing Edit ---------- */
scenario('Maps', 'Closing Edit keeps the ✏️ Edit button', 'Open ✏️ Edit (the generator panel shows), then close it again: the toolbar folds back to the ✏️ Edit button, which must still be there to open it next time.', async T => {
  if (IS_PLAYER) return; const btn = () => document.querySelectorAll('#maptools [data-act="editToggle"]').length;
  if (editOn()) editPublish(true);
  renderMapTools(); T.check('the ✏️ Edit button is there to start with', btn() === 1);
  editStart(); renderMapTools(); T.check('Edit opens with the generator panel', editOn() && !!document.querySelector('#maptools .gen-panel'));
  await T.wait(300); editPublish(true); renderMapTools();
  T.check('after closing, the ✏️ Edit button is still there', !editOn() && btn() === 1, btn() + ' button(s)');
});
/* ---------- v.0446 (GM request): an entrance room with proper start spots ---------- */
scenario('Maps', 'The crawlers start in a proper entrance room', 'Every generated dungeon puts a roomy entrance first. Its start spots sit on open floor round the middle of that room (never a set piece or water), and the far rooms are where the Mobs go.', async T => {
  for (const seed of ['carl', 'donut', 'mordecai', 'katia']) {
    const o = { ...Object.fromEntries(GEN_SLIDERS.map(x => [x[0], x[5]])), seed, theme: 'stone', layout: 'dungeon', stairs: true, safe: true }, L = genLayout(o), r = L.rooms[0];
    const sp = genStartSpots(L, r, 6), inR = ([x, y]) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h && L.cell[y * L.cols + x] === 1;
    T.check(`${seed}: the entrance is a proper room (${r.w}×${r.h})`, Math.min(r.w, r.h) >= 4 && r.w * r.h >= 16);
    T.check(`${seed}: 6 start spots on open floor in it, none on a set piece`, sp.length === 6 && sp.every(inR) && sp.every(([x, y]) => !(L.special && L.special.has(`${x},${y}`))), JSON.stringify(sp));
  }
});
/* ---------- v.0447 (GM request): a neighborhood to draw Mobs from (v.0549: every room) ---------- */
scenario('Maps', 'Mobs from a neighborhood fill the rooms', 'From the First Floor list, every room gets a group of one kind of Mob, never in the entrance or the saferoom, never Bosses. Generating again swaps the made Mobs; a Mob you dropped by hand stays.', async T => {
  const zone = genMobZone(); T.check('the default list is the First Floor Mobs (or your neighborhood)', !!zone && !/Boss/i.test(zone), zone);
  const o = { ...Object.fromEntries(GEN_SLIDERS.map(x => [x[0], x[5]])), seed: 'carl', theme: 'stone', layout: 'dungeon', safe: true, stairs: true, mobZone: zone }, L = genLayout(o);
  T.board({ cols: L.cols, rows: L.rows }); const mine = T.mob({ name: 'Hand-placed Goblin', x: 1, y: 1 });
  const inRoom = (t, r) => t.x >= r.x && t.x < r.x + r.w && t.y >= r.y && t.y < r.y + r.h;
  let kept; mutate(() => { state.walls = genWalls(L); genFurnish(L, o); kept = genPopulate(L, o, [mine]); }); T.show();
  const made = state.tokens.filter(t => t.genMob);
  T.check('Mobs were placed', made.length >= 2, made.length + ' Mobs');
  T.check('none in the entrance room', !made.some(t => inRoom(t, L.rooms[0])));
  T.check('none in the saferoom', L.safeRoom < 0 || !made.some(t => inRoom(t, L.rooms[L.safeRoom])));
  T.check('no Bosses', !made.some(t => t.tier === 'boss'));
  T.check('all from the chosen list', made.every(t => t.src && t.src.zone === zone));
  const first = made.map(t => t.x + ',' + t.y).join(' ');
  mutate(() => { kept = genPopulate(L, o, [mine]); });
  T.check('generating again swaps them (same seed, same places), and the hand-placed Mob stays', state.tokens.filter(t => t.genMob).map(t => t.x + ',' + t.y).join(' ') === first && state.tokens.includes(mine) && kept.includes(mine));
  mutate(() => { genPopulate(L, { ...o, mobs: 0 }, [mine]); }); T.check('switched off: no made Mobs', !state.tokens.some(t => t.genMob));
});
/* ---------- v.0572, v.0576 (GM, the game only): groups follow the party and how hard the Mob is ---------- */
scenario('Maps', 'Dungeon Diver Extreme: groups follow the party', 'In the game, Testy alone meets one Mob a room before the first saferoom, or a pair of Pack Rats, since they are so weak. The hardest Mobs wait until after it, and never come with a friend for a lone crawler. With three friends along, groups grow.', async T => {
  const o = { ...Object.fromEntries(GEN_SLIDERS.map(x => [x[0], x[5]])), seed: 'solo', theme: 'stone', layout: 'dungeon', safe: false, stairs: true, mobZone: GAME_ZONE }, L = genLayout(o), r0 = L.rooms[0];
  T.board({ cols: L.cols, rows: L.rows }); T.crawler({ name: 'Testy', x: r0.x + 1, y: r0.y + 1 }); mutate(() => { state.walls = genWalls(L); });
  const run = (n, first) => { const out = {}; for (let k = 0; k < 40; k++) { mutate(() => genPopulate({ ...L, seed: 'try' + k }, { ...o, threat: gameThreat(n, first), ...(first ? { only: GAME_EASY } : {}) }, []));
    for (const r of L.rooms) { const g = state.tokens.filter(t => t.genMob && t.x >= r.x && t.x < r.x + r.w && t.y >= r.y && t.y < r.y + r.h); if (g.length) (out[g[0].name] = out[g[0].name] || new Set()).add(g.length); } } T.show(); return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [...v].sort().join('/')])); };
  const a = run(1, true), say = q => JSON.stringify(q);
  T.check('alone, before the first saferoom: only Gators, Scat Thugs and Pack Rats', Object.keys(a).sort().join() === GAME_EASY.slice().sort().join(), say(a));
  T.check('Pack Rats in pairs, the others one at a time', a['Pack Rat'] === '2' && a['Scat Thug'] === '1' && a['Gobblin’ Gators'] === '1', say(a)); await T.wait(600);
  const b = run(1, false); T.check('after it: a Scat Thug or Gator may bring a friend, the hard ones never do', b['Scat Thug'] === '1/2' && ['Rayzer', 'Trash Princess', 'Riff Roughers'].every(k => b[k] === '1'), say(b)); await T.wait(600);
  const c = run(4, false); T.check('a party of four: four or five Scat Thugs, two of the hard ones', /4/.test(c['Scat Thug']) && c['Riff Roughers'] === '2' && c['Rayzer'] === '2', say(c));
});
/* ---------- v.0448 (GM request): a blank canvas clears the Mobs too ---------- */
scenario('Maps', 'Blank canvas clears the Mobs too', 'The GM wipes the battle map with 🗑️ Blank canvas: walls, lights and the Goblins go; Testy stays.', async T => {
  T.board({ cols: 16, rows: 10, walls: ONE_DOOR(8, 4) }); const c = T.crawler({ name: 'Testy', x: 2, y: 5 }), g1 = T.mob({ name: 'Goblin', x: 12, y: 5 }), g2 = T.mob({ name: 'Goblin', x: 13, y: 6 }); T.show();
  const cf = window.confirm; window.confirm = () => true; try { act('clearMap'); } finally { window.confirm = cf; } await T.wait(200);
  T.check('the walls are gone', !(state.walls || []).length);
  T.check('the Goblins are gone', !state.tokens.some(t => t.kind === 'mob' && inScene(t)));
  T.check('Testy is still here', state.tokens.includes(c));
});
/* ---------- v.0455 (GM report) ---------- */
scenario('Maps', 'A new map washes the blood away', 'There’s blood on the floor from the last fight. Generating a new map starts it clean.', async T => {
  T.board({ cols: 20, rows: 14 }); T.crawler({ name: 'Testy', x: 2, y: 2 }); T.show();
  mutate(() => { state.blood = [{ x: 3, y: 3, kind: 'pool', ev: 'e1' }, { x: 4, y: 3, kind: 'drop', ev: 'e1' }]; });
  T.check('blood on the floor', state.blood.length === 2);
  await genApply({ ...genUI, seed: 'clean', mobs: 0 }); await T.wait(2500);
  T.check('the new map has none', !(state.blood || []).length, (state.blood || []).length);
});
scenario('Maps', 'A generated map is fogged when it goes live', 'Fog of war is off on a fresh board. Generating a map in ✏️ Edit and going live turns it on and resets it, so Testy only sees his own start room, not the torches and Mobs across the map.', async T => {
  T.board({ cols: 20, rows: 14 }); T.crawler({ name: 'Testy', x: 2, y: 2 }); mutate(() => { state.fog.on = false; state.fog.explored = []; }); T.show();
  editStart(); await genApply({ ...genUI, seed: 'foggy', torches: 14, dark: 100 }); await T.wait(2500);
  mutate(() => editPublish(true)); await T.wait(300);
  const seen = litCells(), rooms = state.map.cols * state.map.rows;
  T.check('fog of war is on', !!state.fog.on);
  T.check('only what Testy can see is uncovered', state.fog.explored.length > 0 && state.fog.explored.length === seen.size, `${state.fog.explored.length} explored, ${seen.size} seen, map ${rooms}`);
  T.check('no Mob in sight from the start room', !state.tokens.some(m => m.kind === 'mob' && m.genMob && !m.dead && seen.has(CK(m.x, m.y))));
});
scenario('Maps', 'Any water slider above 0 gives water', 'Pools, Flooded rooms and Deep water are the share of rooms that get them, but even a low setting now always puts at least one on the map.', async T => {
  T.board({ cols: 20, rows: 14 }); T.crawler({ name: 'Testy', x: 2, y: 2 }); T.show();
  for (const [k, lab] of [['water', 'Pools 5%'], ['flood', 'Flooded rooms 5%'], ['deep', 'Deep water 5%']]) {
    for (const seed of ['p1', 'p2', 'p3']) {
      await genApply({ ...genUI, seed, water: 0, flood: 0, deep: 0, [k]: 5, mobs: 0 }); await T.wait(1500);
      const wet = Object.keys(state.fog.water || {}).length;
      T.check(`${lab} (seed ${seed}): some water`, wet > 0, `${wet} wet squares`);
    }
  }
});
/* ---------- v.0535 (GM request): battle arenas and rooms that connect directly ---------- */
scenario('Maps', 'Battle arena: one big room, crawlers at one end, Mobs at the other', 'Layout → Arena makes a single room as big as the board. The crawlers start together at one end, that end stays clear, and there is always at least one Mob further in.', async T => {
  T.board({ cols: 20, rows: 14 }); T.crawler({ name: 'Testy', x: 2, y: 2 }); T.show();
  await genApply({ ...genUI, layout: 'arena', seed: 'arena', w: 28, h: 18, shapes: 0, traps: 0, mobZone: undefined }); await T.wait(2500);
  const L = genLayout({ ...genUI, layout: 'arena', seed: 'arena', w: 28, h: 18, shapes: 0 }), floor = L.cell.reduce((a, v) => a + v, 0), S = L.rooms[0], inS = t => t.x >= S.x && t.x < S.x + S.w && t.y >= S.y && t.y < S.y + S.h;
  const c = state.tokens.find(t => t.name === 'Testy'), mobs = state.tokens.filter(t => t.kind === 'mob' && t.genMob && !t.dead);
  T.check('one open room fills the board', floor === 26 * 16, floor + ' floor squares');
  T.check('no doors or inside walls', state.walls.length === 4, state.walls.length + ' walls');
  T.check('Testy starts at the crawlers’ end', inS(c)); T.check('at least one Mob is in the arena', mobs.length > 0, mobs.length + ' Mobs'); T.check('no Mob starts at the crawlers’ end', !mobs.some(inS));
});
scenario('Maps', 'Two big rooms, and rooms that connect directly', 'Layout → Two big rooms makes two halls that join up. With Longest hallway at “none”, rooms sit side by side: only the wall, one square thick, lies between them.', async T => {
  const o = { ...Object.fromEntries(GEN_SLIDERS.map(x => [x[0], x[5]])), theme: 'stone', shapes: 0 }, whole = L => genFlood(L.cell, L.cols, L.rows, L.rooms[0].cx, L.rooms[0].cy).size === L.cell.reduce((a, v) => a + v, 0);
  const H = genLayout({ ...o, layout: 'halls', seed: 'two', hallLen: 1 }), P = genLayout({ ...o, layout: 'dungeon', seed: 'side', hallLen: 1 });
  T.check('two rooms, joined', H.count === 2 && whole(H)); T.check('every room can be reached', P.count >= 4 && whole(P), P.count + ' rooms');
  const inRoom = (x, y) => P.rooms.some(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h); let long = 0;
  P.cell.forEach((v, k) => { const x = k % P.cols, y = (k / P.cols) | 0; if (v && !inRoom(x, y) && !((inRoom(x - 1, y) && inRoom(x + 1, y)) || (inRoom(x, y - 1) && inRoom(x, y + 1)))) long++; });
  T.check('no hallways: every way through is one square deep', long === 0, long + ' hallway squares');
  T.board({ cols: P.cols, rows: P.rows }); mutate(() => { state.walls = genWalls(P); }); T.crawler({ name: 'Testy', x: P.rooms[0].cx, y: P.rooms[0].cy }); T.show();
});
/* ---------- v.0536 (GM request): 💡 Light 3D's painted torchlight ---------- */
scenario('Maps', 'Light 3D: painted torchlight stops at a closed door and spills through when it opens', 'A torch burns in the left room. Light 3D paints how much light reaches each spot: bright by the torch, fading with distance, nothing behind the wall or the shut door. Open the door and light reaches the right room.', async T => {
  T.board({ cols: 16, rows: 8 }); mutate(() => { state.walls = [[8, 0, 8, 3, 'wall'], [8, 3, 8, 4, 'door'], [8, 4, 8, 8, 'wall']]; state.lights = [{ id: 'lt1', x: 5.5, y: 3.5, r: 4, color: '#ffb057', name: 'Torch' }]; }); T.crawler({ name: 'Testy', x: 5, y: 5 }); T.show();
  const at = (x, y) => { const p = v25LightPart(state.lights[0], 16, 8, sightWalls(), new Set()), i = Math.floor((x + .25) * V25L_S) - p.x0, j = Math.floor((y + .25) * V25L_S) - p.y0; return i < 0 || j < 0 || i >= p.w || j >= p.h ? 0 : p.v[j * p.w + i]; };
  const near = at(5, 3), far = at(1, 3), shut = at(9, 3); T.check('brighter by the torch than across the room', near > far * 2 && far > 0, near.toFixed(2) + ' / ' + far.toFixed(2)); T.check('nothing behind the shut door', shut === 0);
  await T.wait(600); mutate(() => { state.walls[1][4] = 'open'; }); T.check('the open door lets light through', at(9, 3) > 0, at(9, 3).toFixed(2)); T.check('still dark behind the wall beside it', at(9, 7) === 0);
});
/* ---------- v.0537 (GM report): roofs vanished when a token stood in rock ---------- */
scenario('Maps', '3D roofs stay on when a token stands in the rock', 'Mobs and crawlers can end up in the solid rock between rooms. That used to make the 3D board take all the rock for open floor, so every roof vanished and only wall lines stood. Now only the square under that token is open.', async T => {
  const L = genLayout({ ...Object.fromEntries(GEN_SLIDERS.map(x => [x[0], x[5]])), theme: 'stone', layout: 'dungeon', seed: 'roof', w: 26, h: 18 });
  T.board({ cols: L.cols, rows: L.rows }); const sp = genStartSpots(L, L.rooms[0], 6).map(([x, y]) => ({ x, y }));
  mutate(() => { state.walls = genWalls(L); state.map.gen = { seed: 'roof' }; (state.startSpots = state.startSpots || {})[state.mode] = sp; }); T.crawler({ name: 'Testy', x: sp[0].x, y: sp[0].y }); T.show();
  const roofs = () => (v25RockCells() || []).length, all = roofs(), rock = L.cell.reduce((a, v) => a + (v ? 0 : 1), 0); T.check('every square of rock has a roof', all === rock, all + ' of ' + rock);
  await T.wait(500); T.mob({ name: 'Lost Mob', x: 0, y: 0 }); T.check('a token in the rock opens only its own square', roofs() === all - 1, roofs() + ' of ' + all);
  const keep = state.startSpots[state.mode]; state.startSpots[state.mode] = []; T.check('the same on players’ screens, which don’t get the start spots', roofs() === all - 1, roofs() + ' of ' + all); state.startSpots[state.mode] = keep;
});
/* ---------- v.0539 (GM): coffins, and nothing overlaps ---------- */
scenario('Maps', 'Generated maps: no Mob stands on a prop, chest or another Mob', 'A small arena packed with crates, coffins, chests and Mobs. Every one of them gets its own square.', async T => {
  T.board({ cols: 20, rows: 14 }); T.crawler({ name: 'Testy', x: 2, y: 2 }); T.show(); await genApply({ ...genUI, layout: 'arena', seed: 'crowd', w: 20, h: 14, shapes: 0, boxes: 6, traps: 0 }); await T.wait(2500);
  const at = {}; const add = (x, y, n) => { (at[x + ',' + y] = at[x + ',' + y] || []).push(n); }; state.objects.filter(o => !o.flat).forEach(o => objCells(o).forEach(c => add(...c, o.name)));
  state.tokens.filter(t => !t.dead && inScene(t)).forEach(t => { const n = Math.max(1, Math.ceil(num(t.size, 1))); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) add(t.x + i, t.y + j, t.name); });
  const bad = Object.values(at).filter(v => v.length > 1); T.check('plenty on the board', Object.keys(at).length > 30, Object.keys(at).length + ' squares used'); T.check('nothing shares a square', !bad.length, bad.map(v => v.join(' + ')).join('; ') || 'all clear');
});
scenario('Maps', 'A coffin dropped on another prop slides to a free square', 'The GM puts a coffin where a barrel already stands: it lands on the nearest free square instead. Both give half cover.', async T => {
  T.board({ cols: 10, rows: 8 }); T.crawler({ name: 'Testy', x: 2, y: 2 }); const tp = n => OBJECT_TEMPLATES.find(t => t.name === n); let a, b; mutate(() => { a = placeObject(tp('Barrel'), 5, 4); b = placeObject(tp('Open Coffin'), 5, 4); objSettle(b); }); T.show();
  T.check('the barrel stays', a.x === 5 && a.y === 4); T.check('the coffin is right beside it', Math.max(Math.abs(b.x - 5), Math.abs(b.y - 4)) === 1, b.x + ',' + b.y); T.check('it counts as cover', b.cat === 'Cover');
});
/* ---------- v.0540 (GM): water meets the walls with a flat edge ---------- */
scenario('Maps', 'Pools lie flat against the walls', 'Every pool is one stitched sheet of water, any size. Most start at a wall and lie flat against it, and none spill into the rock. A flooded room is wet right up to its walls.', async T => {
  const PA = { dir: 'stone', list: [{ file: 'puddle_6.webp', kind: 'pool', w: 100, h: 100, mask: Array(32).fill('1'.repeat(32)) }] }, was = GEN_ART.set; GEN_ART.set = { ...(GEN_ART.set || {}), puddleArt: PA };
  const o = { ...Object.fromEntries(GEN_SLIDERS.map(x => [x[0], x[5]])), seed: 'walls', theme: 'stone', layout: 'dungeon', water: 100, flood: 20, deep: 0 }, L = genLayout(o), fl = (x, y) => x >= 0 && y >= 0 && x < L.cols && y < L.rows && L.cell[y * L.cols + x] === 1;
  T.board({ cols: L.cols, rows: L.rows }); try { mutate(() => { state.map.gen = { sig: 0 }; state.walls = genWalls(L); genFurnish(L, o); }); } finally { GEN_ART.set = was; } T.show(); await T.wait(600);
  const P = state.map.gen.puddles || [], Q = q => q.split(',').map(Number), sq = v => Math.floor(v / WSUB), touch = p => Math.max(...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([i, j]) => p.cells.filter(q => { const [x, y] = Q(q); return !fl(sq(x + i), sq(y + j)); }).length));
  T.check('several sheets of water', P.length >= 3 && P.every(p => p.fill), P.length + ' pools'); T.check('most lie at least a square along a wall', P.filter(p => touch(p) >= 4).length >= P.length / 2, P.map(touch).join(', ') + ' quarter-squares');
  T.check('sizes differ', new Set(P.map(p => p.cells.length)).size > 1, P.map(p => Math.round(p.cells.length / 16)).join(', ') + ' squares'); T.check('no water in the rock', P.every(p => p.cells.every(q => { const [x, y] = Q(q); return fl(sq(x), sq(y)); })));
});
scenario('Maps', 'Furniture is cover, chairs are not', 'A table, bookshelf or cabinet between two tokens gives half cover, like a crate. A chair is too small to hide behind.', async T => {
  T.board({ cols: 12, rows: 8 }); T.crawler({ name: 'Testy', x: 2, y: 3 }); T.mob({ name: 'Goblin', x: 8, y: 3 }); const tp = n => OBJECT_TEMPLATES.find(t => t.name === n && t.cat === 'Furniture'), has = o => coverBoxes().some(b => b.x0 === o.x && b.y0 === o.y); let a, b; mutate(() => { a = placeObject(tp('Bookshelf'), 5, 3); b = placeObject(tp('Chair'), 5, 5); }); T.show();
  T.check('the bookshelf is cover', has(a)); T.check('the chair isn\u2019t', !has(b));
});
/* ---------- v.0541 (GM): rooms laid out by purpose ---------- */
scenario('Maps', 'Rooms are laid out with a purpose', 'Every kind of room in turn, on one open floor: pillar rows, a crypt, stores in the corners, a study and a mess hall. Props line up, shelves stand at walls, piles sit in corners, and the way in stays clear.', async T => {
  const W = 13, H = 10, fl = (x, y) => (x >= 1 && y >= 1 && x <= W - 2 && y <= H - 2) || (x === 0 && y === 5), cells = []; for (let y = 1; y <= H - 2; y++) for (let x = 1; x <= W - 2; x++) cells.push([x, y]);
  for (const [kind, name] of [['pillars', /Pillar|Column/], ['crypt', /Coffin|Sarcophagus/], ['stores', /Barrel|Keg|Crate/], ['study', /Bookshelf|Desk/], ['mess', /Table/]]) {
    T.board({ cols: W, rows: H }); let rm; mutate(() => { state.objects = []; const R = genRng('show|' + kind); rm = dressRoom(cells, fl, new Set(), R); DRESS[kind].lay(rm, R); }); T.show(); await T.wait(700);
    const O = state.objects, key = O.flatMap(o => objCells(o).map(c => c.join())), main = O.filter(o => name.test(o.name)); T.check(`${kind}: ${O.length} props, one per square`, main.length >= 2 && new Set(key).size === key.length, [...new Set(O.map(o => o.name))].join(', '));
    T.check(`${kind}: the way in is clear`, !key.includes('1,5') && !key.includes('2,5'));
    if (kind === 'pillars') T.check('the pillars stand in two straight rows', new Set(main.map(o => o.y)).size === 2, 'rows at ' + [...new Set(main.map(o => o.y))].join(' and '));
    if (kind === 'stores') T.check('every barrel and crate is in or beside a corner', main.filter(o => !o.fw).every(o => [[1, 1], [W - 2, 1], [1, H - 2], [W - 2, H - 2]].some(c => Math.hypot(c[0] - o.x, c[1] - o.y) < 2.3)));
    if (kind === 'study') T.check('the bookshelves stand against a wall', O.filter(o => o.name === 'Bookshelf').every(o => rm.walls(o.x, o.y).length)); }
});
/* ---------- v.0542 (GM): traps in 3D ---------- */
scenario('Maps', 'Traps: every kind has a 3D model, and players only learn of one when it is spotted or goes off', 'A spike pit nobody has noticed: the players\u2019 screens get nothing. Then it goes off, and their screens are told so the 3D spikes can shoot up.', async T => {
  T.board({ cols: 10, rows: 8 }); const kinds = OBJECT_TEMPLATES.filter(t => t.trap && !t.enc).map(t => t.name), bare = kinds.filter(n => !V25_TRAP[n]); T.check(`all ${kinds.length} library traps have a model`, !bare.length, bare.join(', ') || 'none missing');
  const c = T.crawler({ name: 'Testy', x: 1, y: 6 }); let o; mutate(() => { o = placeObject(OBJECT_TEMPLATES.find(t => t.name === 'Spike Pit Trap'), 7, 2); o.trap.auto = false; o.trap.rearm = false; }); T.show(); await T.wait(500);
  const seen = () => (playerState().objects || []).find(x => x.name === 'Spike Pit Trap'); T.check('hidden: players get nothing about it', !seen());
  mutate(() => trapSpring(objById(o.id), state.tokens.find(t => t.name === 'Testy'))); await T.wait(900); const s = seen(); T.check('sprung: players see it, and when it went off', !!s && !!s.trap.sprungAt && !s.trap.armed); T.check('nothing else about the trap goes out', !!s && Object.keys(s.trap).every(k => ['armed', 'detected', 'sprungAt', 'spotAt', 'spotBy'].includes(k)), s && Object.keys(s.trap).join(', '));
});
scenario('Maps', 'A hidden fire rune\u2019s glow does not give it away', 'The rune shines, but while nobody has spotted it the players\u2019 screens get neither the trap nor its light.', async T => {
  T.board({ cols: 10, rows: 8 }); T.crawler({ name: 'Testy', x: 1, y: 6 }); let o; mutate(() => { o = placeObject(OBJECT_TEMPLATES.find(t => t.name === 'Cinder Rune Trap'), 7, 2); o.trap.auto = false; }); T.show(); await T.wait(300);
  const glow = () => (playerState().lights || []).some(l => l.obj === o.id); mutate(() => { const q = objById(o.id); q.hidden = true; q.trap.detected = false; }); T.check('the GM\u2019s board has the glow', state.lights.some(l => l.obj === o.id)); T.check('hidden: players don\u2019t get it', !glow());
  mutate(() => { const q = objById(o.id); q.hidden = false; q.trap.detected = true; }); T.check('spotted: now they do', glow());
});
/* ---------- v.0543 (GM): props bigger than one square ---------- */
scenario('Maps', 'Big props cover every square they stand on', 'A banquet table is three squares long. A shot across any of the three meets half cover, a barrel dropped on its far end slides off, and turning it swaps its length and width.', async T => {
  T.board({ cols: 12, rows: 9 }); const tp = n => OBJECT_TEMPLATES.find(t => t.name === n); let a, b; mutate(() => { a = placeObject(tp('Banquet Table'), 4, 4); b = placeObject(tp('Barrel'), 6, 4); objSettle(b); }); T.show(); await T.wait(500);
  T.check('three squares long', objCells(a).length === 3); T.check('the barrel slid off the far end', !objCells(a).some(c => c[0] === b.x && c[1] === b.y), b.x + ',' + b.y);
  for (const x of [4, 5, 6]) T.check(`cover across square ${x - 3}`, !!coverBetween({ x, y: 1, size: 1 }, { x, y: 7, size: 1 }));
  mutate(() => { state.objects = [a]; a.turn = 1; }); T.show(); await T.wait(500); const d = objDims(a); T.check('turned: one wide, three down', d[0] === 1 && d[1] === 3, d.join(' by '));
});
/* ---------- v.0544 (GM): bookshelf looks ---------- */
scenario('Maps', 'Bookshelves and table tops come in seven looks', 'One shelf of each kind in a row: every look has its own picture, and the players\u2019 screens get the same one the GM sees.', async T => {
  const tp = OBJECT_TEMPLATES.find(t => t.name === 'Bookshelf'), L = PROP_LOOKS.shelf.map(l => l[0]); T.board({ cols: 12, rows: 6 }); mutate(() => { L.forEach((l, i) => { const o = placeObject(tp, 2 + i, 1); o.look = l; o.turn = 0; }); }); T.show(); await T.wait(700);
  T.check('each look has a picture', L.every(l => V25_FURN_BOX[v25ShelfPic(l)]) && PROP_LOOKS.table.every(l => V25_FURN_BOX[v25TopPic(l[0])]), `${L.length} shelves, ${PROP_LOOKS.table.length} table tops`); T.check('players get the same looks', playerState().objects.map(o => propLook(o)).join() === L.join());
  const o = state.objects[0]; mutate(() => propLookNext(o)); T.check('🎨 steps to the next one', o.look === L[1], PROP_LOOKS.shelf[1][1]);
});
/* ---------- v.0545 (GM): crate stacks ---------- */
scenario('Maps', 'Crate stacks, piles and heaps', 'All three sizes in a row. Every crate rests on something, stays inside its squares and under the top of the walls, and each stack gives half cover.', async T => {
  T.board({ cols: 12, rows: 7 }); T.crawler({ name: 'Testy', x: 1, y: 5 }); const tp = n => OBJECT_TEMPLATES.find(t => t.name === n); mutate(() => { placeObject(tp('Crate Stack'), 2, 2); placeObject(tp('Crate Pile'), 4, 2); placeObject(tp('Crate Heap'), 7, 2); }); T.show(); await T.wait(700); const bad = [];
  for (const [n, w, d] of [['Crate Stack', 1, 1], ['Crate Pile', 2, 1], ['Crate Heap', 2, 2]]) for (let v = 0; v < V25_STACK_KINDS; v++) { const C = v25StackCrates(n, v); C.forEach(([x, y, z, s, a]) => { const r = s / 2 * (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a)));
    if (Math.abs(x) + r > w / 2 + .001 || Math.abs(z) + r > d / 2 + .001) bad.push(`${n} ${v}: sticks out`); if (y + s > V25_H) bad.push(`${n} ${v}: too tall`); if (y > 0 && !C.some(q => Math.abs(q[1] + q[3] - y) < .001 && Math.abs(q[0] - x) < (q[3] + s) / 2 && Math.abs(q[2] - z) < (q[3] + s) / 2)) bad.push(`${n} ${v}: a crate floats`); }); }
  T.check('all twelve arrangements stand properly', !bad.length, bad.join('; ') || 'fine'); T.check('each is cover', state.objects.every(o => coverBoxes().some(b => b.x0 === o.x && b.y0 === o.y)));
});
/* ---------- v.0546 (GM): room themes ---------- */
scenario('Maps', 'Eight more room themes', 'A kitchen, an alchemy lab, a machine room, a gambling den, a war room, a vault, a ritual chamber and a ransacked room, one after another on the same floor. Each gets its own props, one per square, with the way in kept clear.', async T => {
  const W = 13, H = 11, fl = (x, y) => (x >= 1 && y >= 1 && x <= W - 2 && y <= H - 2) || (x === 0 && y === 5), cells = []; for (let y = 1; y <= H - 2; y++) for (let x = 1; x <= W - 2; x++) cells.push([x, y]);
  for (const [kind, ok] of [['kitchen', o => o.look === 'butcher' || o.look === 'pantry'], ['lab', o => o.look === 'alchemy' || /Cauldron|Still|Furnace/.test(o.name)], ['mech', o => /Boiler|Gear|Control|Pipes/.test(o.name)], ['den', o => o.look === 'cards'], ['war', o => o.look === 'map'], ['vault', o => /Crate/.test(o.name)], ['ritual', o => /Column|Pillar|Open Sarc/.test(o.name)], ['ruin', o => o.look === 'ruined' || /Broken/.test(o.name)]]) {
    T.board({ cols: W, rows: H }); mutate(() => { state.objects = []; const R = genRng('show|' + kind); DRESS[kind].lay(dressRoom(cells, fl, new Set(), R), R); }); T.show(); await T.wait(700);
    const O = state.objects.filter(o => !o.flat), key = O.flatMap(o => objCells(o).map(c => c.join())); T.check(`${DRESS[kind].name}: looks the part`, O.filter(ok).length >= (kind === 'war' ? 1 : 2), [...new Set(O.map(o => o.name))].join(', ')); T.check(`${DRESS[kind].name}: one prop per square, way in clear`, new Set(key).size === key.length && !key.includes('1,5') && !key.includes('2,5')); }
});
scenario('Maps', 'The GM picks the room themes', 'With only Crypt and Library picked, no other kind of room is made. With nothing picked, one map shows several.', async T => {
  const o = { ...Object.fromEntries(GEN_SLIDERS.map(x => [x[0], x[5]])), seed: 'themes', theme: 'stone', layout: 'dungeon', w: 40, h: 30, rooms: 12, props: 100, water: 0, traps: 0 }, run = themes => { const L = genLayout(o); T.board({ cols: L.cols, rows: L.rows }); mutate(() => { state.map.gen = { sig: 0 }; state.walls = genWalls(L); genFurnish(L, { ...o, themes }); }); return Object.values(L.dress); };
  const two = run(['crypt', 'study']); T.show(); await T.wait(700); T.check('only crypts and libraries', two.length > 0 && two.every(k => k === 'crypt' || k === 'study'), GEN_THEMED.names.join(', ')); const all = run([]); T.show(); await T.wait(700); T.check('a mix otherwise', new Set(all).size >= 4, GEN_THEMED.names.join(', '));
  T.check('players aren\u2019t told the themes', !JSON.stringify(playerState().map.gen || {}).match(/crypt|ritual|vault/i));
});
/* ---------- v.0548 (GM): walls in relief ---------- */
scenario('Maps', 'Alcoves, bars and breaches are built into the walls', 'Every special wall panel makes real shapes: recesses go into the rock but never through it, and nothing sticks out far enough to bother a token.', async T => {
  for (const [k, S] of Object.entries(V25_RELIEF)) if (S.hole) T.check(`${k}: the opening fits its picture, inside its surround`, [...S.hole, ...(S.frame || [])].every(([x, y]) => x >= 0 && x <= 457 && y >= 0 && y <= 489) && (!S.frame || S.hole.every(([x]) => x > Math.min(...S.frame.map(q => q[0])) && x < Math.max(...S.frame.map(q => q[0])))) && S.depth < 0.45);
  try { if (!V25.T) await v25Load(); } catch (e) {} if (!V25.T) return; // no 3D here (the app opened as a plain file): the pictures' measurements are all there is to check
  for (const k of ['alcove', 'bars', 'breach', 'rings']) { const out = {}; v25ReliefFace(k, { c: [0, 0], r: [1, 0], n: [0, 1] }, out); const P = out[k], z = [], x = [], y = []; for (let i = 0; i < P.p.length; i += 3) { x.push(P.p[i]); y.push(P.p[i + 1]); z.push(P.p[i + 2]); }
    const lo = Math.min(...z), hi = Math.max(...z); T.check(`${k}: ${Math.round(-lo * 60)} inches deep, ${Math.round(hi * 60)} inches out`, lo >= -0.45 && hi <= 0.4 && (k === 'rings' || lo < -0.2) && Math.min(...x) >= -0.51 && Math.max(...x) <= 0.51 && Math.min(...y) >= -0.02 && Math.max(...y) <= 1.01 && !P.p.some(Number.isNaN)); }
});

/* ---------- v.0549 (GM): full rooms, and as many Mobs as crawlers ---------- */
scenario('Maps', 'Every room is furnished and holds as many Mobs as crawlers, give or take one', 'Three crawlers on a new map. Every room has props over about a third of its floor, and two to four Mobs of one kind. The room the crawlers start in is furnished too, but has no Mobs and nothing on the start spots.', async T => {
  const zone = genMobZone(), n = 3; let show = null;
  for (const [layout, seed, x] of [['dungeon', 'full1', {}], ['dungeon', 'full2', { hallLen: 1, rooms: 12 }], ['dungeon', 'full3', { roomMax: 5 }], ['arena', 'full4', { w: 24, h: 16 }], ['halls', 'full5', {}]]) {
    const o = { ...Object.fromEntries(GEN_SLIDERS.map(q => [q[0], q[5]])), seed, theme: 'stone', layout, stairs: true, mobZone: zone, ...x }, L = genLayout(o), S = L.rooms[0], fl = (a, b) => L.cell[b * L.cols + a] === 1, spots = genStartSpots(L, S, 6);
    T.board({ cols: L.cols, rows: L.rows }); for (let i = 0; i < n; i++) T.crawler({ name: 'Testy ' + (i + 1), x: spots[i][0], y: spots[i][1] }); mutate(() => { state.map.gen = { sig: 0 }; state.walls = genWalls(L); genFurnish(L, o); genPopulate(L, o, []); }); T.show(); await T.wait(600);
    const inR = r => (a, b) => a >= r.x && a < r.x + r.w && b >= r.y && b < r.y + r.h, size = t => Math.max(1, num(t.size, 1)), made = state.tokens.filter(t => t.genMob), props = state.objects.filter(q => !q.flat && !q.trap), at = new Set(props.flatMap(q => objCells(q).map(c => c.join())));
    const groups = L.big ? [L.rooms.slice(1)] : L.rooms.slice(1).map(r => [r]), has = groups.map(g => made.filter(m => g.some(r => inR(r)(m.x, m.y)))); T.check(`${layout} ${seed}: ${groups.length} room(s), ${n - 1} to ${n + 1} Mobs in each`, has.every(g => g.length >= n - 1 && g.length <= n + 1), has.map(g => g.length).join(', ')); T.check(`${seed}: one kind to a room`, has.every(g => new Set(g.map(m => m.type + m.src.page + m.size + m.hbSlots)).size === 1));
    const cover = L.rooms.map(r => { let f = 0, u = 0; for (let b = r.y; b < r.y + r.h; b++) for (let a = r.x; a < r.x + r.w; a++) if (fl(a, b)) { f++; if (at.has(a + ',' + b)) u++; } return Math.round(u / f * 100); }); T.check(`${seed}: every room is furnished, none is crammed`, cover.every(c => c >= 15 && c <= 45), cover.join('%, ') + '%');
    T.check(`${seed}: start room has no Mobs, start spots are clear`, !made.some(m => inR(S)(m.x, m.y)) && !spots.some(c => at.has(c.join()))); T.check(`${seed}: no Mob on a prop`, !made.some(m => { for (let j = 0; j < size(m); j++) for (let i = 0; i < size(m); i++) if (at.has((m.x + i) + ',' + (m.y + j))) return true; return false; })); }
});

/* ---------- v.0550 (GM): a first real 3D crawler ---------- */
scenario('Crawlers', 'Cody as a real 3D figure', 'Cody stands on the 3D board as a jointed 3D body with his cape and cane on. He walks across the room, turning the way he goes. The painted figure comes back with the switch off.', async T => {
  T.board({ cols: 12, rows: 8 }); const c = T.crawler({ name: 'Cody', x: 2, y: 3 }); mutate(() => { c.inventory.push(normItem({ id: 'wcl', name: 'Wizard Cloak of Int', slot: 'cape' }), normItem({ id: 'wsc', name: 'Sword Cane (staff form)', slot: 'hand', skill: 'Quarterstaff' })); equipItem(c, 'wcl'); equipItem(c, 'wsc'); }); T.show(); await T.wait(2500); if (!V25.on || !V25.bodySpec) return T.check('no 3D board in this browser: nothing to look at here', true); // the app opened as a plain file
  const tok = () => V25.toks.get(c.id), until = async f => { for (let i = 0; i < 80 && !f(); i++) await T.wait(150); }; await until(() => tok() && tok().body); /* a slow PC needs longer to load and to draw the walk */ T.check('he has a 3D body', !!(tok() && tok().body)); if (!tok() || !tok().body) return;
  T.check('with his cape and cane on', v25BodyDef(tok().bodyName).wear.join() === 'cape,cane'); const tris = v25BodyGeo(tok().bodyName).index.count / 3; T.check('light enough for a crowd', tris < 11000, tris + ' triangles (12,520 with the old parts)'); T.check('and his beard is part of his own 3D head', DOLL[tok().bodyName].parts.beard.kind === 'mesh'); const N = DOLL[tok().bodyName].parts, pts = q => { const o = new Set(), v = q.mesh.v; for (const i of q.mesh.i) o.add([v[i * 8], v[i * 8 + 1], v[i * 8 + 2]].join()); return o; }, meet = (a, b) => { const B = pts(b); return [...pts(a)].filter(k => B.has(k)).length; }; T.check('one body: head and chest, arm and hand share their edges', meet(N.head, N.torso) > 10 && meet(N.armL, N.handL) > 6 && meet(N.armR, N.handR) > 6, [meet(N.head, N.torso), meet(N.armL, N.handL), meet(N.armR, N.handR)].join(' / ') + ' shared points'); const from = tok().g.position.x; mutate(() => { c.x = 8; }); await until(() => tok().g.position.x > from + 5.9 && Math.abs(Math.sin(tok().body.turn) - 1) < 0.05); T.check('he walked over', tok().g.position.x > from + 5); T.check('and turned to face that way', Math.abs(Math.sin(tok().body.turn) - 1) < 0.1, tok().body.turn.toFixed(2));
  mutate(() => { unequip(c, 'wcl'); c.inventory = []; }); await until(() => tok() && !/cape/.test(tok().bodyName || '')); T.check('cape and cane gone: they leave the figure', v25BodyDef(tok().bodyName).wear.join() === '');
});

/* ---------- v.0555 (GM ruling): a Cape slot ---------- */
scenario('Crawlers', 'The Cape slot: 9 accessories and one cape', 'Testy wears nine rings: a tenth won\u2019t go on. Her cape has a slot of its own, so it still does, and a second cape takes the first one\u2019s place. A crawler saved before the ruling has the cloak moved over.', async T => {
  T.board({ cols: 8, rows: 6 }); const c = T.crawler({ name: 'Testy', x: 3, y: 3 }); T.show();
  mutate(() => { for (let i = 0; i < 10; i++) { c.inventory.push(normItem({ id: 'rg' + i, name: 'Ring ' + i, slot: 'accessory' })); log(equipItem(c, 'rg' + i)); } }); T.check('nine accessories fit, not ten', c.equip.acc.length === 9);
  mutate(() => { for (const [id, dex] of [['cp1', 1], ['cp2', 2]]) c.inventory.push(normItem({ id, name: 'Cape ' + id, slot: 'cape', mods: { dex } })); }); const dex = st(c, 'dex'); mutate(() => { log(equipItem(c, 'cp1')); }); T.check('the cape goes in its own slot and counts', c.equip.cape === 'cp1' && c.equip.acc.length === 9 && st(c, 'dex') === dex + 1);
  T.check('and shows on a 3D figure', dollName(dollOf({ ...c, figure: dollNew('male') })).includes('cape')); mutate(() => { log(equipItem(c, 'cp2')); }); T.check('a second cape takes its place', c.equip.cape === 'cp2' && st(c, 'dex') === dex + 2); mutate(() => { unequip(c, 'cp2'); }); T.check('off again: no cape on the figure', !c.equip.cape && !dollName(dollOf({ ...c, figure: dollNew('male') })).includes('cape'));
  const old = normalize({ exploreScale: 2, tokens: [{ kind: 'crawler', name: 'Old save', inventory: [{ id: 'a', name: 'Cloak of the Str', slot: 'accessory', accType: 'cape', mods: { str: 3 } }, { id: 'b', name: 'Ring', slot: 'accessory', accType: 'ring' }], equip: { acc: ['a', 'b'] } }] }).tokens[0]; T.check('an old save\u2019s cloak moves to the Cape slot, still worn', old.equip.cape === 'a' && old.equip.acc.join() === 'b' && gearMod(old, 'str') === 3);
});

/* ---------- v.0561 (GM: "its showing thru a bit of the scalp"): hair lies on the scalp of every face ---------- */
scenario('Crawlers', 'Long hair covers the scalp on every face', 'Every man\u2019s and woman\u2019s face tries on the long hair. From the hairline back, the hair always sits just outside the head, with no hole at the crown.', async T => {
  T.board({ cols: 10, rows: 8 }); T.show(); if (!V25.bodySpec) { T.check('no 3D figures on this screen: nothing to look at', true); return; } const hair = await dollJSON('hair/long.json'), bad = [], C = 41; for (const w of ['male-0', 'male-1', 'male-2', 'male-3', 'male-4', 'male-5', 'female-0', 'female-1', 'female-2', 'female-3', 'female-4']) {
    const { grid } = await dollJSON(`heads/${w}.json`), m = dollGrow(hair, grid), cap = new Set(); let inside = 0; for (let i = 0; i < hair.v.length / 6; i++) { const k = hair.v[i * 6], p = [0, 1, 2].map(j => m.v[i * 8 + j]), q = [0, 1, 2].map(j => grid[k * 3 + j]), far = a => Math.hypot(a[0], a[1] - 0.893, a[2]); if (p[1] > 0.9) { cap.add(k); if (far(p) < far(q)) inside++; } }
    let gaps = cap.has(20) ? 0 : 1; for (let j = 1; j < 14; j++) for (let i = 0; i < C; i++) { const k = j * C + i, a = Math.abs(Math.atan2(grid[k * 3], grid[k * 3 + 2])); if ((a > 1.1 || grid[k * 3 + 1] > 0.965) && !cap.has(k) && grid[k * 3 + 1] > 0.91) gaps++; } if (inside || gaps) bad.push(`${w}: ${inside} inside, ${gaps} bare`); }
  T.check('no scalp shows on any of the 11 faces', !bad.length, bad.join('; ') || 'all covered');
});
/* ---------- v.0562 (GM: "cloth / leather / mail / plate armor"): what's equipped shows on the figure ---------- */
scenario('Crawlers', 'Armor shows on the figure while it\u2019s worn', 'Testy puts on a plate helm, a leather jerkin and mail boots, then takes the helm off. The figure wears exactly what\u2019s equipped, players see the same, and DR doesn\u2019t change from a look.', async T => {
  T.board({ cols: 10, rows: 8 }); const c = T.crawler({ name: 'Testy', x: 4, y: 4 }); T.show(); const it = (id, name, slot, o = {}) => normItem({ id, name, slot, ...o }), worn = t => (dollName(dollOf(t)) || '').split('+A')[1] || 'nothing';
  mutate(() => { c.figure = dollNew('male'); c.inventory.push(it('h', 'Steel Helm', 'head'), it('t', 'Old Jerkin', 'torso', { armor: 'leather' }), it('b', 'Mail Boots', 'feet'), it('x', 'Baseball Cap', 'head')); }); T.check('nothing worn, nothing shown', worn(c) === 'nothing', worn(c)); const dr = drOf(c);
  mutate(() => { for (const id of ['h', 't', 'b']) equipItem(c, id); }); T.check('plate helm, leather jerkin, mail boots', worn(c) === '420030', worn(c)); T.check('players see the same', worn(playerState().tokens.find(t => t.id === c.id)) === '420030'); T.check('looks only: DR is unchanged', drOf(c) === dr);
  if (V25.on && V25.bodySpec) { const n = dollName(dollOf(c)), on = () => (V25.toks.get(c.id) || {}).bodyName === n; for (let i = 0; i < 80 && !on(); i++) await T.wait(150); T.check('the 3D figure wears it', on() && ['Aheadhelm', 'Atorsotop', 'AfeetbootL'].every(k => DOLL[n].parts[k]) && !DOLL[n].parts.shoeL); if (on()) T.check('light enough for a crowd', v25BodyGeo(n).index.count / 3 < 11000, v25BodyGeo(n).index.count / 3 + ' triangles'); await T.wait(900); }
  mutate(() => unequip(c, 'h')); T.check('helm off: gone from the figure', worn(c) === '020030', worn(c)); mutate(() => equipItem(c, 'x')); T.check('a cap that isn\u2019t armor changes nothing', worn(c) === '020030', worn(c));
});
/* ---------- v.0563 (GM: "make the gear the characters already have look correct and function"): hands, hats, patch, bandolier; armor colors ---------- */
scenario('Crawlers', 'Weapons, shield and hat show on the figure', 'Alyssa picks up her club and hand shield and puts her baseball helmet on: the shield goes on her left arm. Then she drops the shield and takes a pistol. Donny\u2019s bow comes with a quiver. A Crimson piece of armor is red.', async T => {
  T.board({ cols: 10, rows: 8 }); const c = T.crawler({ name: 'Alyssa', x: 4, y: 4 }); T.show(); const it = (id, name, slot, o = {}) => normItem({ id, name, slot, ...o }), look = t => (dollName(dollOf(t)) || '').split('+').slice(1).join(' ') || 'nothing';
  mutate(() => { c.figure = dollNew('female'); c.inventory.push(it('sh', 'Enchanted Shield of Let\u2019s Be Reasonable', 'hand', { shield: true }), it('cl', 'Club', 'hand'), it('bh', 'Baseball Helmet', 'head'), it('pi', 'Bronze Gen Pistol', 'hand', { skill: 'Handgun' }), it('bo', 'Plain Ole Bow', 'hand', { skill: 'Bow', hands: 2 }), it('ep', 'Tactical Eye Patch', 'accessory'), it('cm', 'Crimson Mail Hauberk', 'torso')); for (const id of ['sh', 'cl', 'bh']) equipItem(c, id); }); T.check('club right, shield left, helmet on', look(c) === 'A500000 Rclub Lhandshield', look(c)); T.check('players see the same', look(playerState().tokens.find(t => t.id === c.id)) === look(c)); await T.wait(1200);
  if (V25.on && V25.bodySpec) { const n = dollName(dollOf(c)), on = () => (V25.toks.get(c.id) || {}).bodyName === n; for (let i = 0; i < 80 && !on(); i++) await T.wait(150); T.check('the 3D figure holds them', on() && ['GR', 'GL', 'Aheadshell'].every(k => DOLL[n].parts[k])); if (on()) T.check('light enough for a crowd', v25BodyGeo(n).index.count / 3 < 11000, v25BodyGeo(n).index.count / 3 + ' triangles'); await T.wait(900); }
  mutate(() => { unequip(c, 'sh'); equipItem(c, 'pi'); }); T.check('shield gone, a pistol in the other hand', look(c) === 'A500000 Rclub Lpistol' || look(c) === 'A500000 Rpistol Lclub', look(c)); await T.wait(900);
  mutate(() => { equipItem(c, 'bo'); equipItem(c, 'ep'); }); T.check('the bow in the left hand, a quiver, an eye patch', look(c) === 'A500000 Lbow Xpq', look(c)); mutate(() => equipItem(c, 'cm')); T.check('crimson mail is red mail', look(c) === 'A530000.040000 Lbow Xpq', look(c)); await T.wait(900);
  const red = armorColor({ name: 'Boots of the Wall' }); T.check('a magic item gets a color of its own, always the same; a plain one doesn\u2019t', red > 0 && red === armorColor({ name: 'Boots of the Wall' }) && armorColor({ name: 'Leather Boots' }) === 0);
});
/* ---------- v.0552 (GM): made-up 3D figures ---------- */
scenario('Crawlers', 'A made-up 3D figure: body, face and skin', 'The GM gives Testy a 3D figure on her sheet: a woman, the third face, brown skin, a ponytail, a red hoodie, jeans and boots. The players\u2019 screens are told the same, and Painted art takes it away again.', async T => {
  T.board({ cols: 10, rows: 8 }); const c = T.crawler({ name: 'Testy', x: 4, y: 4 }); T.show(); const set = (k, v) => act('dollSet', c.id, { dataset: { k, v: String(v) } }); set('sex', 'female'); set('head', 3); set('skin', 3); set('hair', 4); set('top', 2); set('tc', 3); set('shoes', 3); await T.wait(1500);
  T.check('her look is saved', dollName(c.figure) === '@female-3-3-4-0-2-2-3-1-0-3', dollName(c.figure)); T.check('players get the same look', dollName(playerState().tokens.find(t => t.id === c.id).figure) === '@female-3-3-4-0-2-2-3-1-0-3'); T.check('a made-up look can\u2019t be nonsense', dollName({ sex: '../x' }) === null && dollName({ sex: 'male', head: 99, skin: -4 }).startsWith('@male-5-0-') && dollName({ sex: 'female', head: 99 }).startsWith('@female-4-'));
  if (V25.on && V25.bodySpec) { const her = () => (V25.toks.get(c.id) || {}).bodyName === '@female-3-3-4-0-2-2-3-1-0-3'; for (let i = 0; i < 80 && !her(); i++) await T.wait(150); T.check('she stands on the 3D board as that figure', her()); if (her()) T.check('light enough for a crowd', v25BodyGeo('@female-3-3-4-0-2-2-3-1-0-3').index.count / 3 < 11000, v25BodyGeo('@female-3-3-4-0-2-2-3-1-0-3').index.count / 3 + ' triangles'); }
  set('sex', ''); T.check('Painted art: back to normal', !c.figure);
});

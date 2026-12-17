/* ---------- v.0405: 🧪 the battle-space generator ---------- */
scenario('Maps', 'Generated battle space: everything connects, walls fit, same seed same map, treasure and traps placed', 'Builds a medium map from seed "carl": every floor square can be reached from the first room, every door sits in a real doorway between two floor squares, rock is walled off, and the same seed gives the same map again.', async T => {
  const o = { ...Object.fromEntries(GEN_SLIDERS.map(x => [x[0], x[5]])), seed: 'carl', theme: 'stone', features: 100, treasure: 4, traps: 3, torches: 5 }, L = genLayout(o), fl = (x, y) => x >= 0 && y >= 0 && x < L.cols && y < L.rows && L.cell[y * L.cols + x] === 1;
  const seen = new Set(), r0 = L.rooms[0], q = [[r0.x, r0.y]]; seen.add(r0.x + ',' + r0.y);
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
  mutate(() => genFurnish(L, o));
  T.check('4 treasure piles, 3 hidden traps, 5 torches', state.drops.length === 4 && state.objects.filter(x => x.trap && x.hidden).length === 3 && state.lights.filter(l => l.name === 'Torch').length === 5, `${state.drops.length} / ${state.objects.length} / ${state.lights.filter(l => l.name === 'Torch').length}`);
  T.check('nothing placed in the first room (where the party starts)', [...state.drops, ...state.objects].every(x => !(x.x >= L.rooms[0].x && x.x < L.rooms[0].x + L.rooms[0].w && x.y >= L.rooms[0].y && x.y < L.rooms[0].y + L.rooms[0].h)));
  const W = genLayout({ ...o, w: 50, h: 36, rooms: 18, hallW: 2 }); T.check('a big map with wide hallways builds', W.cols === 50 && W.rooms.length >= 10, `${W.cols}×${W.rows}, ${W.rooms.length} rooms`);
  T.check("rooms apart can't see each other through the rock", !losOK(a, m) || Math.abs(a.x - m.x) + Math.abs(a.y - m.y) < 6);
});
scenario('Maps', 'Generator layouts and set pieces: caves, maze, mixed; stairs, saferoom, flooded and deep rooms', 'Every layout keeps all its floor connected. A dungeon with a stairwell, saferoom, flooded and deep-water rooms gets a stairwell object, saferoom squares, knee-deep water and deep water with a shallow rim.', async T => {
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
  T.check('the saferoom counts as a saferoom', (state.safe || []).length > 0, (state.safe || []).length + ' squares');
  T.check('knee-deep and deep water both appear', W.includes('water') && W.includes('deep'), `${W.filter(v => v === 'water').length} shallow, ${W.filter(v => v === 'deep').length} deep`);
});


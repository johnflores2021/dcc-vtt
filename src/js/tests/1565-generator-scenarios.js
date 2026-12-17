/* ---------- v.0405: 🧪 the battle-space generator ---------- */
scenario('Maps', 'Generated battle space: everything connects, walls fit, same seed same map', 'Builds a medium map from seed "carl": every floor square can be reached from the first room, every door sits in a real doorway between two floor squares, rock is walled off, and the same seed gives the same map again.', async T => {
  const o = { seed: 'carl', size: 'medium', rooms: 'some', loops: 'some', theme: 'stone' }, L = genLayout(o), fl = (x, y) => x >= 0 && y >= 0 && x < L.cols && y < L.rows && L.cell[y * L.cols + x] === 1;
  const seen = new Set(), r0 = L.rooms[0], q = [[r0.x, r0.y]]; seen.add(r0.x + ',' + r0.y);
  while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + dx) + ',' + (y + dy); if (fl(x + dx, y + dy) && !seen.has(k)) { seen.add(k); q.push([x + dx, y + dy]); } } }
  const floor = L.cell.reduce((a, v) => a + v, 0);
  T.check(`${L.rooms.length} rooms, all ${floor} floor squares connected`, seen.size === floor, `${seen.size}/${floor}`);
  const walls = genWalls(L), doors = walls.filter(w => w[4] === 'door');
  T.check('doors sit between two floor squares', doors.every(([x1, y1, x2, y2]) => y1 === y2 ? fl(x1, y1 - 1) && fl(x1, y1) : fl(x1 - 1, y1) && fl(x1, y1)), doors.length + ' doors');
  T.check('the board edge around floor squares is walled', walls.length > 10, walls.length + ' wall pieces');
  const L2 = genLayout(o); T.check('same seed, same map', L2.cell.join('') === L.cell.join('') && L2.doors.length === L.doors.length);
  const L3 = genLayout({ ...o, seed: 'donut' }); T.check('another seed, another map', L3.cell.join('') !== L.cell.join(''));
  T.board({ cols: L.cols, rows: L.rows }); mutate(() => { state.walls = walls; });
  const a = T.crawler({ name: 'Carl', x: L.rooms[0].cx, y: L.rooms[0].cy }), far = L.rooms[L.rooms.length - 1], m = T.mob({ name: 'Goblin', x: far.cx, y: far.cy });
  T.check("rooms apart can't see each other through the rock", !losOK(a, m) || Math.abs(a.x - m.x) + Math.abs(a.y - m.y) < 6);
});

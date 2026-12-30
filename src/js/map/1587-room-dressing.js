/* ---------- v.0541 (GM: props should "fill the room in a more organic way other than just being randomly placed like rows of
   pillars or coffins, barrels in corner or near other things") ----------
   Each room of a generated map gets a purpose, and its props are laid out the way somebody would have put them there:
     pillars    two (or four) even rows down the long side of the room, a few of them broken
     crypt      coffins or sarcophagi in ranks, heads to the wall, with an aisle between; sometimes a grand one at the far end
     stores     barrels, kegs and crates piled into the corners
     study      bookshelves side by side along the longest wall, a cabinet, a desk with its chair
     mess       tables in rows with seats drawn up, kegs along a wall
   Pillared, study and mess rooms may get a small pile in a corner too. Every room is dressed (v.0549, no more Props slider).
   Always: one prop per square, nothing in or right in front of a way in, and every way in stays connected on foot (looks only,
   props don't block movement in the rules, but a room should look walkable). Chests come last: against a wall, away from the ways in.
   A layout is a function in DRESS that calls put(name, x, y, turn), so a new kind of room is one more entry. `turn` is quarter
   turns for the 3D models (0 = head or back to the north, then west, south, east). Same seed, same rooms. */
const DRESS_D = [[0, -1], [1, 0], [0, 1], [-1, 0]], dressTurn = s => (4 - s) % 4; // sides: 0 top, 1 right, 2 bottom, 3 left; the turn that puts a prop's back or head there
function dressRoom(cells, fl, used, R, stay = []) { // stay: squares that must be reachable from the ways in (the crawlers' start spots)
  // what a layout can ask about its room
  const K = (x, y) => x + ',' + y, own = new Set(cells.map(c => K(...c))), has = (x, y) => own.has(K(x, y)), xs = cells.map(c => c[0]), ys = cells.map(c => c[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys);
  const gates = [], side = new Set(cells.filter(([x, y]) => DRESS_D.some(([i, j]) => fl(x + i, y + j) && !has(x + i, y + j))).map(c => K(...c)));
  while (side.size) { const run = [[...side][0].split(',').map(Number)]; side.delete(K(...run[0])); for (let n = 0; n < run.length; n++) for (const [i, j] of DRESS_D) { const c = [run[n][0] + i, run[n][1] + j]; if (side.delete(K(...c))) run.push(c); } gates.push(...(run.length > 3 ? [run[Math.floor(run.length / 2)]] : run)); } // v.0549: wider than 3 squares isn't a doorway but an open side (caves, parts of a big hall): one square of it counts as the way in, so the rest can be furnished
  const keep = new Set(gates.map(c => K(...c)));
  gates.forEach(([x, y]) => DRESS_D.forEach(([i, j]) => { if (fl(x + i, y + j) && !has(x + i, y + j) && has(x - i, y - j)) keep.add(K(x - i, y - j)); })); // and the square you step onto next
  const put0 = new Set(), rm = { cells, has, x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1, gates, n: 0, sq: 0, wall: (x, y, s) => has(x, y) && !fl(x + DRESS_D[s][0], y + DRESS_D[s][1]), walls: (x, y) => [0, 1, 2, 3].filter(s => rm.wall(x, y, s)) };
  rm.took = (x, y) => used.has(K(x, y)) && !stay.some(c => c[0] === x && c[1] === y);
  rm.use = (x, y) => used.add(K(x, y)); // v.0599: keeps torches off a square
  rm.free = (x, y) => has(x, y) && !used.has(K(x, y)) && !keep.has(K(x, y));
  const reach = [...gates, ...stay.filter(c => own.has(K(...c)))], open = () => { if (reach.length < 2 || !gates.length) return true; const seen = new Set([K(...gates[0])]), q = [gates[0]]; while (q.length) { const [x, y] = q.pop(); for (const [i, j] of DRESS_D) { const k = K(x + i, y + j); if (own.has(k) && !put0.has(k) && !seen.has(k)) { seen.add(k); q.push([x + i, y + j]); } } } return reach.every(c => seen.has(K(...c))); };
  rm.put = (name, x, y, turn) => { const t = OBJECT_TEMPLATES.find(q => q.name === name && q.cat !== 'Furniture') || OBJECT_TEMPLATES.find(q => q.name === name), ks = t ? objCells({ fw: t.fw, fh: t.fh, turn }, x, y) : []; if (!t || !ks.every(c => rm.free(...c)) || (name !== 'Treasure Chest' && rm.sq + ks.length > cells.length * DRESS_MOST)) return null; ks.forEach(c => put0.add(K(...c))); if (!open()) { ks.forEach(c => put0.delete(K(...c))); return null; } ks.forEach(c => used.add(K(...c))); rm.n++; rm.sq += ks.length; const o = placeObject(t, x, y); if (turn != null) o.turn = turn; return o; };
  rm.lay = (name, x, y) => { const t = OBJECT_TEMPLATES.find(q => q.name === name); return t && objCells({ fw: t.fw, fh: t.fh }, x, y).every(c => rm.has(...c)) ? placeObject(t, x, y) : null; }; // v.0547: something flat on the floor: takes no square
  rm.against = (name, x, y, s) => { const t = OBJECT_TEMPLATES.find(q => q.name === name), turn = dressTurn(s), [w, h] = objDims({ fw: t && t.fw, fh: t && t.fh, turn }); return rm.put(name, s === 1 ? x - w + 1 : x, s === 2 ? y - h + 1 : y, turn); }; // v.0543: a big prop with its back or head at the wall on side s of square x, y
  rm.runs = () => { const out = []; for (const s of [0, 1, 2, 3]) { const [ax, ay] = s % 2 ? [0, 1] : [1, 0], ok = (x, y) => rm.wall(x, y, s) && rm.free(x, y); for (const [x, y] of cells) { if (!ok(x, y) || ok(x - ax, y - ay)) continue; const run = []; for (let k = 0; ok(x + ax * k, y + ay * k); k++) run.push([x + ax * k, y + ay * k]); out.push({ s, run }); } } const w = q => q.run.length * (q.s === 2 ? .4 : 1); return out.sort((a, b) => w(b) - w(a)); }; // free stretches of straight wall, longest first; the near (bottom) wall counts for less, since the 3D camera starts there and only sees the backs of shelves (v.0546)
  rm.pick = a => a[Math.floor(R() * a.length)]; rm.sq = cells.filter(c => rm.took(...c)).length; return rm;
}
function dressShelf(rm, looks, R) { // v.0544: one bookshelf that says what the room is for, at a wall
  const q = rm.runs().filter(r => r.run.length)[0]; if (!q) return null; const o = rm.put('Bookshelf', ...rm.pick(q.run), dressTurn(q.s)); if (o) o.look = rm.pick(looks); return o;
}
function dressPile(rm, R, corners, most) { // barrels and crates heaped into corners: the corner first, then outward along its walls
  const spots = rm.cells.filter(([x, y]) => { const w = rm.walls(x, y); return rm.free(x, y) && w.some(a => w.includes((a + 1) % 4)); }).sort(() => R() - .5); let done = 0;
  for (const [cx, cy] of spots) { if (done >= corners) break; const kinds = rm.pick([['Barrel', 'Barrel', 'Keg'], ['Wooden Crate', 'Wooden Crate', 'Barrel'], ['Wooden Crate', 'Iron-bound Crate', 'Wooden Crate'], ['Keg', 'Barrel', 'Wooden Crate']]), want = 2 + Math.floor(R() * (most - 1));
    const near = rm.cells.filter(([x, y]) => Math.hypot(x - cx, y - cy) < 2.3 && (rm.walls(x, y).length || Math.hypot(x - cx, y - cy) < 1.5)).sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) + R() * .5 - Math.hypot(b[0] - cx, b[1] - cy) - R() * .5); let n = 0;
    if (Math.min(rm.w, rm.h) >= 6 && most > 3 && R() < .4) { const w = rm.walls(cx, cy); if (rm.put(kinds[0] === 'Barrel' ? 'Vat' : R() < .7 ? 'Crate Heap' : 'Big Crate', w.includes(1) ? cx - 1 : cx, w.includes(2) ? cy - 1 : cy, 0)) n++; } // v.0543
    if (!n && kinds[0] !== 'Barrel' && most > 3 && Math.min(rm.w, rm.h) >= 4 && R() < .45) { const w = rm.walls(cx, cy); if (rm.put('Crate Pile', w.includes(1) ? cx - 1 : cx, cy, 0)) n++; } // v.0545
    for (const [x, y] of near) { if (n >= want) break; const k = rm.pick(kinds); if (rm.put(/Crate/.test(k) && R() < .4 ? 'Crate Stack' : k, x, y)) n++; } if (n) done++; }
  return done;
}
/* ---------- v.0546 (GM: "id love for rooms to have themes and props") ----------
   Seven more themes from the props already in the game (kitchen, alchemy lab, gambling den, war room, vault, ritual chamber,
   ransacked room), each entry with its name. 🎭 Room themes in the generator picks which ones a map may use (`o.themes`; none picked = all).
   A theme a map has had already gets less likely each time, so a map shows more of them. A vault gets the first treasure chest,
   in the middle of the room. What each room became is kept for the GM's generator bar only (GEN_THEMED), never sent to players. */
const GEN_THEMED = { seed: null, names: [] };
const dressMid = rm => { const x = (rm.x0 + rm.x1) / 2, y = (rm.y0 + rm.y1) / 2; return rm.cells.filter(c => rm.free(...c)).sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y)); }; // free squares, the middle of the room first
function dressShelves(rm, R, most, looks, which = 0) { // a row of bookshelves in the middle of a wall; neighbours differ where they can
  const seen = [], look = () => { let l; for (let k = 0; k < 5; k++) { l = rm.pick(looks); if (!seen.includes(l)) break; } seen.push(l); return l; }, dress = o => { if (o) { o.look = look(); if (o.fw > 1) o.look2 = look(); } return o; };
  const q = rm.runs()[which]; if (!q) return null; const { s, run } = q, n = Math.min(run.length, 1 + Math.ceil(R() * (most - 1))), at = Math.floor((run.length - n) / 2);
  for (let i = 0; i < n; i++) if (i + 1 < n && dress(rm.put('Long Bookshelf', ...run[at + i], dressTurn(s)))) i++; else dress(rm.put('Bookshelf', ...run[at + i], dressTurn(s))); return q;
}
function dressAlong(rm, R, names, most) { // a few of these side by side along the longest free wall
  const q = rm.runs()[0]; if (!q) return; const n = Math.min(most, q.run.length), at = Math.floor(R() * (q.run.length - n + 1)); for (let i = 0; i < n; i++) rm.put(rm.pick(names), ...q.run[at + i], dressTurn(q.s));
}
function dressTables(rm, R, tops, seats, sides) { // small tables spaced evenly over the floor; seats: how likely each side has one
  const across = R() < .5, four = sides === 4, sx = four || across ? 4 : 3, sy = four || !across ? 4 : 3, nx = Math.max(1, Math.floor((rm.w - 1) / sx)), ny = Math.max(1, Math.floor((rm.h - 1) / sy)), fx = rm.x0 + Math.floor((rm.w - 1 - (nx - 1) * sx) / 2), fy = rm.y0 + Math.floor((rm.h - 1 - (ny - 1) * sy) / 2);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = fx + i * sx, y = fy + j * sy, o = rm.put('Table', x, y, across ? 1 : 0); if (!o) continue; o.look = rm.pick(tops); for (const s of four ? [0, 1, 2, 3] : across ? [1, 3] : [0, 2]) if (R() < seats) rm.put(R() < .7 ? 'Chair' : 'Stool', x + DRESS_D[s][0], y + DRESS_D[s][1]); }
}
function dressLong(rm, R, tops, rows2) { // long tables end to end down the room, seats along both sides
  const long = rm.w >= rm.h, L = long ? rm.w : rm.h, S = long ? rm.h : rm.w, a0 = long ? rm.x0 : rm.y0, b0 = long ? rm.y0 : rm.x0, len = L >= 7 ? 3 : 2, name = len === 3 ? 'Banquet Table' : 'Long Table', n = rows2 ? Math.max(1, Math.floor((L - 1) / (len + 1))) : 1, rows = rows2 && S >= 9 ? [Math.floor(S / 2) - 2, Math.floor(S / 2) + 2] : [Math.floor((S - 1) / 2)], first = Math.floor((L - (n * (len + 1) - 1)) / 2);
  for (const b of rows) for (let i = 0; i < n; i++) { const a = a0 + first + i * (len + 1), c = b0 + b, o = rm.put(name, long ? a : c, long ? c : a, long ? 0 : 1); if (!o) continue; o.look = rm.pick(tops); o.look2 = R() < .6 ? o.look : rm.pick(tops); for (let k = 0; k < len; k++) for (const e of [-1, 1]) if (R() < .8) rm.put(R() < .75 ? 'Chair' : 'Stool', long ? a + k : c + e, long ? c + e : a + k); }
  return rm.n;
}
/* ---------- v.0549 (GM: "rooms should be reasonably full of props in each space") ----------
   A layout sets out what the room is for; dressFill then furnishes what's left with the theme's own things (`fill`): along the walls,
   next to something already there where it can, so walls fill up in stretches rather than dots; and out on the floor, small tables
   with seats (`set`: the tops to pick from) or loose pieces near others (`mid`). It stops at DRESS_FULL of the room's squares, which
   still leaves the crawlers, the Mobs and a way round. Up to 6 squares in 10 along the walls are used, so torches keep a place. */
const DRESS_FULL = 0.3, DRESS_MOST = 0.42; // what dressFill aims for; what a layout may reach at most
function dressFill(rm, F, R) {
  if (!F) return; const K = (x, y) => x + ',' + y, edge = rm.cells.filter(c => rm.walls(...c).length), want = Math.round(rm.cells.length * DRESS_FULL), taken = (x, y) => rm.has(x, y) && rm.took(x, y), beside = ([x, y]) => DRESS_D.filter(([i, j]) => taken(x + i, y + j)).length;
  const near = a => { const b = a.filter(beside); return rm.pick(b.length && R() < .7 ? b : a); }, room = ([x, y]) => { let n = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (rm.free(x + i, y + j)) n++; return n; };
  for (let t = 0; t < 70 && rm.sq < want; t++) {
    const onWall = edge.filter(taken).length < edge.length * .6, mid = F.set || F.mid;
    if (onWall && (!mid || R() < .6)) { const a = edge.filter(c => rm.free(...c)); if (!a.length) continue; const c = near(a), s = rm.pick(rm.walls(...c)), n = F.bag ? (rm.bag && rm.bag.length ? rm.bag : (rm.bag = F.wall.slice().sort(() => R() - .5))).pop() : rm.pick(F.wall), shelf = n.startsWith('shelf:'), o = rm.put(shelf ? 'Bookshelf' : n, ...c, dressTurn(s)); if (o && shelf) o.look = n.slice(6); continue; }
    if (!mid) { if (!onWall) break; continue; }
    const a = rm.cells.filter(c => rm.free(...c) && !rm.walls(...c).length); if (!a.length) { if (!onWall) break; continue; }
    if (F.set && (!F.mid || R() < .4)) { const open = a.filter(c => room(c) >= 8); if (!open.length) { if (!onWall && !F.mid) break; continue; } const [x, y] = rm.pick(open), across = R() < .5, o = rm.put('Table', x, y, across ? 1 : 0); if (!o) continue; o.look = rm.pick(F.set); let n = 0; for (const s of across ? [1, 3] : [0, 2]) if (!n || R() < .6) { if (rm.put(R() < .75 ? 'Chair' : 'Stool', x + DRESS_D[s][0], y + DRESS_D[s][1])) n++; } continue; }
    rm.put(rm.pick(F.mid), ...near(a), Math.floor(R() * 4));
  }
}
const DRESS = {
  kitchen: { fill: { wall: ['Barrel', 'Keg', 'Cabinet', 'shelf:pantry', 'Wooden Crate'], set: ['butcher', 'butcher', ''] },
    name: 'Kitchen', fits: r => Math.min(r.w, r.h) >= 4 && r.w * r.h >= 20, odds: 2, extra: 0, lay(rm, R) {
    const w = rm.runs()[0]; if (w) rm.put('Brick Furnace', ...rm.pick(w.run), dressTurn(w.s)); dressShelves(rm, R, 3, ['pantry']); dressTables(rm, R, ['butcher', 'butcher', '', 'feast'], .2); dressAlong(rm, R, ['Barrel', 'Barrel', 'Keg', 'Cabinet'], 3); if (Math.min(rm.w, rm.h) >= 6) dressPile(rm, R, 1, 4); } },
  lab: { fill: { wall: ['shelf:alchemy', 'shelf:scrolls', 'Cabinet', 'Barrel', 'Keg'], set: ['alchemy'] },
    name: 'Alchemy lab', fits: r => Math.min(r.w, r.h) >= 4 && r.w * r.h >= 20, odds: 2, extra: 0, lay(rm, R) {
    dressShelves(rm, R, 4, ['alchemy', 'alchemy', 'alchemy', 'scrolls']); // v.0547: furnace on a wall, cauldron in the middle (on its chalk circle where there's room), a still or two
    const w = rm.runs()[0]; if (w) rm.put('Brick Furnace', ...rm.pick(w.run), dressTurn(w.s)); const m = dressMid(rm)[0]; if (m) { rm.put('Cauldron', ...m, 0); rm.lay('Alchemy Circle', m[0] - 1, m[1] - 1); }
    const near = dressMid(rm).filter(c => !m || Math.hypot(c[0] - m[0], c[1] - m[1]) > 1.9); for (let i = 0; i < 1 + (rm.cells.length > 45) && near.length; i++) rm.put('Alchemy Still', ...near.splice(Math.floor(R() * Math.min(6, near.length)), 1)[0], 0);
    if (Math.min(rm.w, rm.h) >= 7) { const c = rm.cells.find(([x, y]) => { const w = rm.walls(x, y); return rm.free(x, y) && w.some(a => w.includes((a + 1) % 4)); }); if (c) { const w = rm.walls(...c); rm.put('Vat', w.includes(1) ? c[0] - 1 : c[0], w.includes(2) ? c[1] - 1 : c[1], 0); } }
    dressTables(rm, R, ['alchemy', 'alchemy', 'alchemy', 'ruined'], .35); dressAlong(rm, R, ['Cabinet', 'Barrel', 'Keg'], 1); } },
  mech: { fill: { wall: ['Pipes', 'Iron-bound Crate', 'Crate Stack', 'Barrel'], mid: ['Iron-bound Crate', 'Crate Stack', 'Barrel'] },
    name: 'Machine room', fits: r => Math.min(r.w, r.h) >= 4 && r.w * r.h >= 20, odds: 2, extra: .2, lay(rm, R) { // v.0547: machines along the walls, pipes wherever there's wall left
    const big = ['Boiler', 'Gear Machine'].sort(() => R() - .5); if (rm.cells.length >= 60) big.push(rm.pick(['Boiler', 'Gear Machine']));
    for (const n of big) { const q = rm.runs().filter(r => r.run.length >= 2)[0]; if (!q) break; const at = Math.floor((q.run.length - 2) / 2 + (R() - .5) * Math.max(0, q.run.length - 4)); rm.against(n, ...q.run[at], q.s); }
    const p = rm.runs()[0]; if (p) rm.put('Control Panel', ...rm.pick(p.run), dressTurn(p.s)); let n = 3 + Math.floor(rm.cells.length / 12); for (const { s, run } of rm.runs().slice(0, 3)) for (const c of run) if (n-- > 0) rm.put('Pipes', ...c, dressTurn(s)); } },
  den: { fill: { wall: ['Keg', 'Keg', 'Barrel', 'Cabinet'], set: ['cards', 'cards', ''] },
    name: 'Gambling den', fits: r => Math.min(r.w, r.h) >= 5, odds: 2, extra: .5, lay(rm, R) { dressTables(rm, R, ['cards', 'cards', 'cards', ''], .75, 4); dressAlong(rm, R, ['Keg', 'Keg', 'Barrel'], 4); } },
  war: { fill: { wall: ['shelf:scrolls', 'Cabinet', 'Iron-bound Crate', 'Crate Stack'], set: ['map', 'map', ''] },
    name: 'War room', fits: r => Math.min(r.w, r.h) >= 5 && Math.max(r.w, r.h) >= 6, odds: 2, extra: .3, lay(rm, R) { dressLong(rm, R, ['map']); dressShelves(rm, R, 3, ['scrolls', 'scrolls', 'scholar']); dressAlong(rm, R, ['Cabinet', 'Iron-bound Crate'], 2); } },
  vault: { fill: { wall: ['Iron-bound Crate', 'Iron-bound Crate', 'Crate Stack'], mid: ['Iron-bound Crate', 'Crate Stack'] },
    name: 'Vault', fits: r => Math.min(r.w, r.h) >= 4, odds: 1.5, extra: 0, lay(rm, R) { // the middle stays clear for the chest
    if (Math.min(rm.w, rm.h) >= 6) for (const x of [rm.x0 + 1, rm.x1 - 1]) for (const y of [rm.y0 + 1, rm.y1 - 1]) rm.put('Stone Pillar', x, y);
    for (const { s, run } of rm.runs().slice(0, 2)) run.forEach((c, i) => { if (i % 3 < 2 && R() < .8) rm.put(R() < .35 ? 'Crate Stack' : 'Iron-bound Crate', ...c, dressTurn(s)); }); } },
  ritual: { fill: { wall: ['shelf:necro', 'shelf:scrolls', 'Broken Column', 'Wooden Coffin'], mid: ['Broken Column', 'Wooden Coffin'] },
    name: 'Ritual chamber', fits: r => Math.min(r.w, r.h) >= 7, odds: 2, extra: 0, lay(rm, R) { // a ring of columns round something that shouldn't have been opened
    const cx = Math.floor((rm.x0 + rm.x1) / 2), cy = Math.floor((rm.y0 + rm.y1) / 2), r = Math.min(4, Math.min(rm.w, rm.h) / 2 - 1.2), n = r >= 3.2 ? 8 : 6, a0 = R() * 6.3, round = R() < .7 ? ['Round Column', 'Broken Column'] : ['Stone Pillar', 'Broken Pillar'];
    rm.put('Open Sarcophagus', cx, cy, Math.floor(R() * 4)); for (let k = 0; k < n; k++) rm.put(round[R() < .3 ? 1 : 0], cx + Math.round(Math.cos(a0 + k / n * 6.283) * r), cy + Math.round(Math.sin(a0 + k / n * 6.283) * r)); dressShelves(rm, R, 3, ['necro', 'necro', 'scrolls']); } },
  ruin: { fill: { wall: ['shelf:ruined', 'Broken Pillar', 'Barrel', 'Crate Stack', 'Cabinet'], mid: ['Broken Column', 'Stool', 'Chair', 'Open Coffin', 'Wooden Crate', 'Barrel'], set: ['ruined'] },
    name: 'Ransacked room', fits: () => true, odds: 1.5, extra: 0, lay(rm, R) { // somebody was here first
    dressShelves(rm, R, 3, ['ruined', 'ruined', 'ruined', '']); const mid = dressMid(rm).slice(0, Math.max(4, Math.floor(rm.cells.length / 3))), some = () => mid.splice(Math.floor(R() * mid.length), 1)[0] || [-1, -1]; const t = rm.put('Table', ...some(), Math.floor(R() * 4)); if (t) t.look = 'ruined';
    for (let i = 0; i < Math.min(6, 2 + rm.cells.length / 14); i++) rm.put(rm.pick(['Broken Column', 'Broken Pillar', 'Stool', 'Chair', 'Open Coffin', 'Crate Stack', 'Barrel']), ...some()); } },
  pillars: { fill: { wall: ['Barrel', 'Wooden Crate', 'Stone Sarcophagus', 'shelf:ruined', 'Broken Pillar'], mid: ['Broken Column', 'Broken Pillar'] },
    name: 'Pillared hall', fits: r => Math.min(r.w, r.h) >= 5 && Math.max(r.w, r.h) >= 6, odds: 3, extra: .5, lay(rm, R) {
    const long = rm.w >= rm.h, L = long ? rm.w : rm.h, S = long ? rm.h : rm.w, a0 = long ? rm.x0 : rm.y0, b0 = long ? rm.y0 : rm.x0, round = R() < .5;
    if (S >= 8 && L >= 9 && R() < .45) { const n = Math.floor((L - 4) / 4) + 1, first = Math.floor((L - 2 - (n - 1) * 4) / 2); for (let i = 0; i < n; i++) for (const b of [1, S - 3]) { const a = a0 + first + i * 4, c = b0 + b; rm.put(round ? 'Great Column' : 'Great Pillar', long ? a : c, long ? c : a, 0); } if (rm.n) return; } // v.0543: a hall big enough gets great pillars, two squares thick
    const step = L >= 9 && R() < .6 ? 3 : 2, inn = S >= 8 ? 2 : 1, n = Math.floor((L - 3) / step) + 1, first = Math.floor((L - 1 - (n - 1) * step) / 2);
    const lanes = [inn, S - 1 - inn]; if (S >= 13) lanes.push(inn + 4, S - 5 - inn);
    for (let i = 0; i < n; i++) for (const b of lanes) { const a = a0 + first + i * step, c = b0 + b; rm.put(`${R() < .2 ? 'Broken' : round ? 'Round' : 'Stone'} ${round ? 'Column' : 'Pillar'}`, long ? a : c, long ? c : a); } } },
  crypt: { fill: { wall: ['Wooden Coffin', 'Stone Sarcophagus', 'shelf:necro', 'Broken Pillar'], mid: ['Broken Column', 'Wooden Coffin', 'Stone Sarcophagus'] },
    name: 'Crypt', fits: r => Math.min(r.w, r.h) >= 4, odds: 3, extra: 0, lay(rm, R) {
    const stone = R() < .5, long = rm.w >= rm.h, L = long ? rm.w : rm.h, S = long ? rm.h : rm.w, a0 = long ? rm.x0 : rm.y0, b0 = long ? rm.y0 : rm.x0, name = () => (R() < .25 ? 'Open ' : stone ? 'Stone ' : 'Wooden ') + (stone ? 'Sarcophagus' : 'Coffin');
    const rows = [[0, 0], [S - 1, 1]]; if (S >= 8) rows.push([Math.floor(S / 2) - 1, 1], [Math.floor(S / 2), 0]); // ranks across the room; the two in the middle lie head to head
    const end = R() < .5 ? 0 : L - 1, side = long ? (end ? 1 : 3) : (end ? 2 : 0), mid = Math.floor((S - 1) / 2), ex = long ? a0 + end : b0 + mid, ey = long ? b0 + mid : a0 + end; if (rm.wall(ex, ey, side) && !(L >= 6 && S >= 5 && rm.against('Great Sarcophagus', ex, ey, side))) rm.put('Stone Sarcophagus', ex, ey, dressTurn(side)); // the grand one, facing down the aisle
    for (let a = 1; a < L - 1; a += 2) for (const [b, far] of rows) { if (R() < .08) continue; const x = long ? a0 + a : b0 + b, y = long ? b0 + b : a0 + a, s = long ? (far ? 2 : 0) : (far ? 1 : 3), inner = b > 0 && b < S - 1; rm.put(name(), x, y, dressTurn(inner ? (s + 2) % 4 : s)); }
    if (R() < .3) dressShelf(rm, ['necro', 'necro', 'ruined'], R); } },
  stores: { fill: { wall: ['Barrel', 'Keg', 'Wooden Crate', 'Crate Stack', 'shelf:pantry'], mid: ['Crate Stack', 'Wooden Crate', 'Barrel', 'Crate Pile'] },
    name: 'Storeroom', fits: () => true, odds: 3, extra: 0, lay(rm, R) { dressPile(rm, R, 1 + Math.floor(R() * 3), 6); if (R() < .35) dressShelf(rm, ['pantry', 'pantry', 'ruined'], R); } },
  study: { fill: { wall: ['shelf:', 'shelf:scholar', 'shelf:scrolls', 'Cabinet'], set: ['map', 'alchemy', '', ''] },
    name: 'Library', fits: r => Math.min(r.w, r.h) >= 3 && r.w * r.h >= 12, odds: 2, extra: .3, lay(rm, R) {
    const desk = o => { if (o) o.look = rm.pick(['map', 'map', 'alchemy', 'alchemy', '', 'ruined']); return o; }, first = dressShelves(rm, R, 5, ['', 'scholar', 'scholar', 'scrolls', 'scrolls', 'alchemy', 'necro', 'ruined']);
    const other = rm.runs().find(q => !first || q.s !== first.s); if (other) rm.put('Cabinet', ...rm.pick(other.run), dressTurn(other.s));
    const mid = rm.cells.filter(([x, y]) => rm.free(x, y) && !rm.walls(x, y).length && rm.free(x, y + 1)).sort((a, b) => Math.hypot(a[0] - (rm.x0 + rm.x1) / 2, a[1] - (rm.y0 + rm.y1) / 2) - Math.hypot(b[0] - (rm.x0 + rm.x1) / 2, b[1] - (rm.y0 + rm.y1) / 2))[0];
    if (mid && Math.min(rm.w, rm.h) >= 5) { if (desk(rm.put('Desk', ...mid, 2))) rm.put('Chair', mid[0], mid[1] - 1); if (R() < .6) rm.put('Stool', mid[0], mid[1] + 1); }
    else { const q = rm.runs()[0]; if (q) { const p = rm.pick(q.run), d = DRESS_D[q.s]; if (desk(rm.put('Desk', ...p, dressTurn(q.s)))) rm.put('Chair', p[0] - d[0], p[1] - d[1]); } } } },
  mess: { fill: { wall: ['Keg', 'Barrel', 'Cabinet', 'shelf:pantry'], set: ['feast', 'feast', ''] },
    name: 'Dining hall', fits: r => Math.min(r.w, r.h) >= 5, odds: 2, extra: .5, lay(rm, R) {
    const tops = ['feast', 'feast', 'feast', 'feast', '', 'ruined']; if (!(Math.max(rm.w, rm.h) >= 6 && R() < .6 && dressLong(rm, R, tops, true))) dressTables(rm, R, tops, .85);
    dressAlong(rm, R, ['Keg', 'Keg', 'Keg', 'Barrel'], 3); if (R() < .6) dressShelf(rm, ['pantry'], R); } },
};
function dressRooms(L, o, cellsOf, fl, used) { // every room; the entrance too (v.0549), round the crawlers' start spots
  if (!num(o.props, 100)) return; const stay = genStartSpots(L, L.rooms[0], Math.max(6, genCrew())); stay.forEach(c => used.add(c.join())); const list = L.rooms.map((r, i) => [r, i]).filter(([, i]) => i !== L.safeRoom), count = {}, may = Array.isArray(o.themes) && o.themes.some(k => DRESS[k]) ? o.themes : Object.keys(DRESS).filter(k => (DRESS[k].biome || '') === ((GEN_THEMES[o.theme] || {}).dress ? o.theme : '')); /* v.0599: a themed quarter only gets its own rooms */ let was = null; L.dress = {};
  const go = (r, i, kind, R) => { const cells = Array.isArray(r) ? r : cellsOf(r); if (cells.length < 6) return 0; const mid = r.den ? cells.filter(([x, y]) => [-1, 0, 1].some(a => [-1, 0, 1].some(b => !fl(x + a, y + b))) ? 0 : 1) : []; mid.forEach(c => used.add(c.join())); /* v.0623: a boss room is furnished along its walls only, so there's room to fight */ const rm = dressRoom(cells, fl, used, R, r.den ? mid : i ? [] : stay), cave = r.shape === 'area' && !L.big; let ok = Object.entries(DRESS).filter(([k, d]) => may.includes(k) && d.fits(rm) && (!cave || ['stores', 'crypt', 'ritual', 'ruin'].includes(k))); if (!i) { const e = ok.filter(([k]) => ['stores', 'crypt', 'ruin', 'study', 'kitchen', 'lab', 'mech'].includes(k)); if (e.length) ok = e; } /* the start room: themes that stand along the walls */ if (!kind && !ok.length) return 0; if (ok.length > 1) ok = ok.filter(([k]) => k !== was);
    const w = ([k, d]) => d.odds / (1 + 3 * (count[k] || 0)), sum = ok.reduce((a, e) => a + w(e), 0); let v = R() * sum, k = kind || (ok.find(e => (v -= w(e)) < 0) || ok[ok.length - 1])[0]; const d = DRESS[k];
    d.lay(rm, R); if (!rm.n && may.includes('stores')) { k = 'stores'; DRESS.stores.lay(rm, R); } if (rm.n && R() < d.extra) dressPile(rm, R, 1, 3); if (i >= 0) dressFill(rm, DRESS[k].fill, R); if (DRESS[k].after) DRESS[k].after(rm, R); if (rm.n) { was = k; count[k] = (count[k] || 0) + 1; L.dress[i] = k; } return rm.n; };
  if (L.big && genRng(`${L.seed}|dress|hall`)() < .55 && may.includes('pillars') && (may.length > 1)) { // a big hall is often one pillared space first; its areas are then furnished around that
    const S = L.rooms[0], cells = []; for (let y = 0; y < L.rows; y++) for (let x = 0; x < L.cols; x++) if (fl(x, y) && !(x >= S.x && x < S.x + S.w && y >= S.y && y < S.y + S.h)) cells.push([x, y]); go(cells, -1, 'pillars', genRng(`${L.seed}|dress|pillars`)); }
  for (const [r, i] of list) { const R = genRng(`${L.seed}|dress|${i}`); go(r, i, null, R); }
  GEN_THEMED.seed = o.seed; GEN_THEMED.names = Object.entries(count).sort((a, b) => b[1] - a[1]).map(([k, n]) => DRESS[k].name + (n > 1 ? ' ×' + n : ''));
}
function dressChest(L, cells, fl, used, R, vault) { // against a wall, as far from the ways in as the room allows; in a vault, in the middle
  const rm = dressRoom(cells, fl, used, R); if (vault) for (const c of dressMid(rm).slice(0, 4)) if (rm.put('Treasure Chest', ...c, rm.h >= rm.w ? 2 : 1)) return true;
  const far = ([x, y]) => rm.gates.length ? Math.min(...rm.gates.map(g => Math.hypot(g[0] - x, g[1] - y))) : 0, best = rm.cells.filter(([x, y]) => rm.free(x, y) && rm.walls(x, y).length).sort((a, b) => far(b) - far(a)).slice(0, 4);
  while (best.length) { const [c] = best.splice(Math.floor(R() * best.length), 1); if (rm.put('Treasure Chest', ...c, dressTurn(rm.walls(...c)[0]))) return true; }
  return false;
}

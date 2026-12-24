/* ---------- v.0541 (GM: props should "fill the room in a more organic way other than just being randomly placed like rows of
   pillars or coffins, barrels in corner or near other things") ----------
   Each room of a generated map gets a purpose, and its props are laid out the way somebody would have put them there:
     pillars    two (or four) even rows down the long side of the room, a few of them broken
     crypt      coffins or sarcophagi in ranks, heads to the wall, with an aisle between; sometimes a grand one at the far end
     stores     barrels, kegs and crates piled into the corners
     study      bookshelves side by side along the longest wall, a cabinet, a desk with its chair
     mess       tables in rows with seats drawn up, kegs along a wall
   Pillared, study and mess rooms may get a small pile in a corner too. The Props slider is the share of rooms that get dressed.
   Always: one prop per square, nothing in or right in front of a way in, and every way in stays connected on foot (looks only,
   props don't block movement in the rules, but a room should look walkable). Chests come last: against a wall, away from the ways in.
   A layout is a function in DRESS that calls put(name, x, y, turn), so a new kind of room is one more entry. `turn` is quarter
   turns for the 3D models (0 = head or back to the north, then west, south, east). Same seed, same rooms. */
const DRESS_D = [[0, -1], [1, 0], [0, 1], [-1, 0]], dressTurn = s => (4 - s) % 4; // sides: 0 top, 1 right, 2 bottom, 3 left; the turn that puts a prop's back or head there
function dressRoom(cells, fl, used, R) { // what a layout can ask about its room
  const K = (x, y) => x + ',' + y, own = new Set(cells.map(c => K(...c))), has = (x, y) => own.has(K(x, y)), xs = cells.map(c => c[0]), ys = cells.map(c => c[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys);
  const gates = cells.filter(([x, y]) => DRESS_D.some(([i, j]) => fl(x + i, y + j) && !has(x + i, y + j))), keep = new Set(gates.map(c => K(...c)));
  gates.forEach(([x, y]) => DRESS_D.forEach(([i, j]) => { if (fl(x + i, y + j) && !has(x + i, y + j) && has(x - i, y - j)) keep.add(K(x - i, y - j)); })); // and the square you step onto next
  const put0 = new Set(), rm = { cells, has, x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1, gates, n: 0, wall: (x, y, s) => has(x, y) && !fl(x + DRESS_D[s][0], y + DRESS_D[s][1]), walls: (x, y) => [0, 1, 2, 3].filter(s => rm.wall(x, y, s)) };
  rm.free = (x, y) => has(x, y) && !used.has(K(x, y)) && !keep.has(K(x, y));
  const open = () => { if (gates.length < 2) return true; const seen = new Set([K(...gates[0])]), q = [gates[0]]; while (q.length) { const [x, y] = q.pop(); for (const [i, j] of DRESS_D) { const k = K(x + i, y + j); if (own.has(k) && !put0.has(k) && !seen.has(k)) { seen.add(k); q.push([x + i, y + j]); } } } return gates.every(c => seen.has(K(...c))); };
  rm.put = (name, x, y, turn) => { const t = OBJECT_TEMPLATES.find(q => q.name === name && q.cat !== 'Furniture') || OBJECT_TEMPLATES.find(q => q.name === name), ks = t ? objCells({ fw: t.fw, fh: t.fh, turn }, x, y) : []; if (!t || !ks.every(c => rm.free(...c))) return null; ks.forEach(c => put0.add(K(...c))); if (!open()) { ks.forEach(c => put0.delete(K(...c))); return null; } ks.forEach(c => used.add(K(...c))); rm.n++; const o = placeObject(t, x, y); if (turn != null) o.turn = turn; return o; };
  rm.against = (name, x, y, s) => { const t = OBJECT_TEMPLATES.find(q => q.name === name), turn = dressTurn(s), [w, h] = objDims({ fw: t && t.fw, fh: t && t.fh, turn }); return rm.put(name, s === 1 ? x - w + 1 : x, s === 2 ? y - h + 1 : y, turn); }; // v.0543: a big prop with its back or head at the wall on side s of square x, y
  rm.runs = () => { const out = []; for (const s of [0, 1, 2, 3]) { const [ax, ay] = s % 2 ? [0, 1] : [1, 0], ok = (x, y) => rm.wall(x, y, s) && rm.free(x, y); for (const [x, y] of cells) { if (!ok(x, y) || ok(x - ax, y - ay)) continue; const run = []; for (let k = 0; ok(x + ax * k, y + ay * k); k++) run.push([x + ax * k, y + ay * k]); out.push({ s, run }); } } return out.sort((a, b) => b.run.length - a.run.length); }; // free stretches of straight wall, longest first
  rm.pick = a => a[Math.floor(R() * a.length)]; return rm;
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
const DRESS = {
  pillars: { fits: r => Math.min(r.w, r.h) >= 5 && Math.max(r.w, r.h) >= 6, odds: 3, extra: .5, lay(rm, R) {
    const long = rm.w >= rm.h, L = long ? rm.w : rm.h, S = long ? rm.h : rm.w, a0 = long ? rm.x0 : rm.y0, b0 = long ? rm.y0 : rm.x0, round = R() < .5;
    if (S >= 8 && L >= 9 && R() < .45) { const n = Math.floor((L - 4) / 4) + 1, first = Math.floor((L - 2 - (n - 1) * 4) / 2); for (let i = 0; i < n; i++) for (const b of [1, S - 3]) { const a = a0 + first + i * 4, c = b0 + b; rm.put(round ? 'Great Column' : 'Great Pillar', long ? a : c, long ? c : a, 0); } if (rm.n) return; } // v.0543: a hall big enough gets great pillars, two squares thick
    const step = L >= 9 && R() < .6 ? 3 : 2, inn = S >= 8 ? 2 : 1, n = Math.floor((L - 3) / step) + 1, first = Math.floor((L - 1 - (n - 1) * step) / 2);
    const lanes = [inn, S - 1 - inn]; if (S >= 13) lanes.push(inn + 4, S - 5 - inn);
    for (let i = 0; i < n; i++) for (const b of lanes) { const a = a0 + first + i * step, c = b0 + b; rm.put(`${R() < .2 ? 'Broken' : round ? 'Round' : 'Stone'} ${round ? 'Column' : 'Pillar'}`, long ? a : c, long ? c : a); } } },
  crypt: { fits: r => Math.min(r.w, r.h) >= 4, odds: 3, extra: 0, lay(rm, R) {
    const stone = R() < .5, long = rm.w >= rm.h, L = long ? rm.w : rm.h, S = long ? rm.h : rm.w, a0 = long ? rm.x0 : rm.y0, b0 = long ? rm.y0 : rm.x0, name = () => (R() < .25 ? 'Open ' : stone ? 'Stone ' : 'Wooden ') + (stone ? 'Sarcophagus' : 'Coffin');
    const rows = [[0, 0], [S - 1, 1]]; if (S >= 8) rows.push([Math.floor(S / 2) - 1, 1], [Math.floor(S / 2), 0]); // ranks across the room; the two in the middle lie head to head
    const end = R() < .5 ? 0 : L - 1, side = long ? (end ? 1 : 3) : (end ? 2 : 0), mid = Math.floor((S - 1) / 2), ex = long ? a0 + end : b0 + mid, ey = long ? b0 + mid : a0 + end; if (rm.wall(ex, ey, side) && !(L >= 6 && S >= 5 && rm.against('Great Sarcophagus', ex, ey, side))) rm.put('Stone Sarcophagus', ex, ey, dressTurn(side)); // the grand one, facing down the aisle
    for (let a = 1; a < L - 1; a += 2) for (const [b, far] of rows) { if (R() < .08) continue; const x = long ? a0 + a : b0 + b, y = long ? b0 + b : a0 + a, s = long ? (far ? 2 : 0) : (far ? 1 : 3), inner = b > 0 && b < S - 1; rm.put(name(), x, y, dressTurn(inner ? (s + 2) % 4 : s)); }
    if (R() < .3) dressShelf(rm, ['necro', 'necro', 'ruined'], R); } },
  stores: { fits: () => true, odds: 3, extra: 0, lay(rm, R) { dressPile(rm, R, 1 + Math.floor(R() * 3), 6); if (R() < .35) dressShelf(rm, ['pantry', 'pantry', 'ruined'], R); } },
  study: { fits: r => Math.min(r.w, r.h) >= 3 && r.w * r.h >= 12, odds: 2, extra: .3, lay(rm, R) {
    const seen = [], look = () => { let l; for (let k = 0; k < 5; k++) { l = rm.pick(['', 'scholar', 'scholar', 'scrolls', 'scrolls', 'alchemy', 'alchemy', 'necro', 'ruined']); if (!seen.includes(l)) break; } seen.push(l); return l; }, dress = o => { if (o) { o.look = look(); if (o.fw > 1) o.look2 = look(); } return o; }; // v.0544: neighbours differ
    const desk = o => { if (o) o.look = rm.pick(['map', 'map', 'alchemy', 'alchemy', '', 'ruined']); return o; }, runs = rm.runs(); if (runs[0]) { const { s, run } = runs[0], n = Math.min(run.length, 2 + Math.floor(R() * 4)), at = Math.floor((run.length - n) / 2); for (let i = 0; i < n; i++) if (i + 1 < n && dress(rm.put('Long Bookshelf', ...run[at + i], dressTurn(s)))) i++; else dress(rm.put('Bookshelf', ...run[at + i], dressTurn(s))); }
    const other = rm.runs().find(q => !runs[0] || q.s !== runs[0].s); if (other) rm.put('Cabinet', ...rm.pick(other.run), dressTurn(other.s));
    const mid = rm.cells.filter(([x, y]) => rm.free(x, y) && !rm.walls(x, y).length && rm.free(x, y + 1)).sort((a, b) => Math.hypot(a[0] - (rm.x0 + rm.x1) / 2, a[1] - (rm.y0 + rm.y1) / 2) - Math.hypot(b[0] - (rm.x0 + rm.x1) / 2, b[1] - (rm.y0 + rm.y1) / 2))[0];
    if (mid && Math.min(rm.w, rm.h) >= 5) { if (desk(rm.put('Desk', ...mid, 2))) rm.put('Chair', mid[0], mid[1] - 1); if (R() < .6) rm.put('Stool', mid[0], mid[1] + 1); }
    else { const q = rm.runs()[0]; if (q) { const p = rm.pick(q.run), d = DRESS_D[q.s]; if (desk(rm.put('Desk', ...p, dressTurn(q.s)))) rm.put('Chair', p[0] - d[0], p[1] - d[1]); } } } },
  mess: { fits: r => Math.min(r.w, r.h) >= 5, odds: 2, extra: .5, lay(rm, R) {
    const tops = ['feast', 'feast', 'feast', 'cards', 'cards', '', '', 'map', 'butcher', 'ruined'], lay = o => { if (o) { o.look = rm.pick(tops); if (o.fw > 1) o.look2 = o.look === 'feast' || R() < .4 ? o.look : rm.pick(tops); } return o; }; // v.0544: what's on the tables
    const kegs = () => { const q = rm.runs()[0]; if (q) { const n = Math.min(3, q.run.length), at = Math.floor(R() * (q.run.length - n + 1)); for (let i = 0; i < n; i++) rm.put(R() < .75 ? 'Keg' : 'Barrel', ...q.run[at + i], dressTurn(q.s)); } };
    if (Math.max(rm.w, rm.h) >= 6 && R() < .6) { // v.0543: long tables end to end down the room, seats along both sides
      const long = rm.w >= rm.h, L = long ? rm.w : rm.h, S = long ? rm.h : rm.w, a0 = long ? rm.x0 : rm.y0, b0 = long ? rm.y0 : rm.x0, len = L >= 7 ? 3 : 2, name = len === 3 ? 'Banquet Table' : 'Long Table', n = Math.max(1, Math.floor((L - 1) / (len + 1))), rows = S >= 9 ? [Math.floor(S / 2) - 2, Math.floor(S / 2) + 2] : [Math.floor((S - 1) / 2)], first = Math.floor((L - (n * (len + 1) - 1)) / 2);
      for (const b of rows) for (let i = 0; i < n; i++) { const a = a0 + first + i * (len + 1), c = b0 + b; if (!lay(rm.put(name, long ? a : c, long ? c : a, long ? 0 : 1))) continue; for (let k = 0; k < len; k++) for (const e of [-1, 1]) if (R() < .8) rm.put(R() < .75 ? 'Chair' : 'Stool', long ? a + k : c + e, long ? c + e : a + k); }
      if (rm.n) { kegs(); if (R() < .6) dressShelf(rm, ['pantry'], R); return; }
    }
    const across = R() < .5, sx = across ? 4 : 3, sy = across ? 3 : 4, nx = Math.max(1, Math.floor((rm.w - 2) / sx)), ny = Math.max(1, Math.floor((rm.h - 2) / sy)), fx = rm.x0 + Math.floor((rm.w - 1 - (nx - 1) * sx) / 2), fy = rm.y0 + Math.floor((rm.h - 1 - (ny - 1) * sy) / 2), sides = across ? [1, 3] : [0, 2];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = fx + i * sx, y = fy + j * sy; if (!lay(rm.put('Table', x, y, across ? 1 : 0))) continue; for (const s of sides) if (R() < .85) rm.put(R() < .75 ? 'Chair' : 'Stool', x + DRESS_D[s][0], y + DRESS_D[s][1]); }
    kegs(); if (R() < .6) dressShelf(rm, ['pantry'], R); } },
};
function dressRooms(L, o, cellsOf, fl, used) { // the Props slider: how many of the rooms (never the entrance) are dressed
  const p = clamp(num(o.props), 0, 100) / 100; if (!p) return; const list = L.rooms.map((r, i) => [r, i]).slice(1).filter(([, i]) => i !== L.safeRoom), last = []; let any = 0;
  const go = (r, i, kind, R) => { const cells = Array.isArray(r) ? r : cellsOf(r); if (cells.length < 6) return 0; const rm = dressRoom(cells, fl, used, R), cave = r.shape === 'area' && !L.big, ok = Object.entries(DRESS).filter(([k, d]) => d.fits(rm) && (!cave || k === 'stores' || k === 'crypt') && !last.includes(k)), sum = ok.reduce((a, [, d]) => a + d.odds, 0); let v = R() * sum; const [k, d] = kind ? [kind, DRESS[kind]] : ok.find(([, q]) => (v -= q.odds) < 0) || ['stores', DRESS.stores];
    d.lay(rm, R); if (!rm.n && k !== 'stores') DRESS.stores.lay(rm, R); if (rm.n && R() < d.extra) dressPile(rm, R, 1, 3); if (rm.n) { last.push(k); if (last.length > 2) last.shift(); } return rm.n; };
  if (L.big && genRng(`${L.seed}|dress|hall`)() < .55 && p >= .3) { // a big hall is often one pillared space first; its areas are then furnished around that
    const S = L.rooms[0], cells = []; for (let y = 0; y < L.rows; y++) for (let x = 0; x < L.cols; x++) if (fl(x, y) && !(x >= S.x && x < S.x + S.w && y >= S.y && y < S.y + S.h)) cells.push([x, y]); any += go(cells, -1, 'pillars', genRng(`${L.seed}|dress|pillars`)); }
  for (const [r, i] of list) { const R = genRng(`${L.seed}|dress|${i}`); if (R() < p) any += go(r, i, null, R); }
  if (!any) for (const [r, i] of list) if (go(r, i, null, genRng(`${L.seed}|dress|again|${i}`))) break; // above 0 always gives something
}
function dressChest(L, cells, fl, used, R) { // against a wall, as far from the ways in as the room allows
  const rm = dressRoom(cells, fl, used, R), far = ([x, y]) => rm.gates.length ? Math.min(...rm.gates.map(g => Math.hypot(g[0] - x, g[1] - y))) : 0, best = rm.cells.filter(([x, y]) => rm.free(x, y) && rm.walls(x, y).length).sort((a, b) => far(b) - far(a)).slice(0, 4);
  while (best.length) { const [c] = best.splice(Math.floor(R() * best.length), 1); if (rm.put('Treasure Chest', ...c, dressTurn(rm.walls(...c)[0]))) return true; }
  return false;
}

/* ---------- v.0599 (GM: "why dont you take a look at the book and really get a feel for what it looks like. we can instead use the different areas within bog brix to judge the look"; "keep a mind on performance") ----------
   The Gaslamp District: the first themed quarter, in the game only (GEN_THEMES.gaslamp). The GM's own brick, slate, cobble and sidewalk pictures; walls, tops and curbs follow v25Dir() (1578).
     street     cobbles, with a sidewalk one square deep along the walls of every room at least 5 squares each way. The curb is 0.07 of a square high. It rides on the 3D board's own heights, so feet, clicks and move
                outlines sit on it, but the rules never hear of it (state.fog.elev is untouched): looks only
     props      real shapes (1598) that all wear one picture, so v25JoinProps (1593) makes a room of them one drawing job
     rooms      six kinds, laid out as small scenes along the walls and one to five obstacles out in the street (v.0600)
     lights     wall lanterns where Stone has torches, plus gas lamps on the sidewalk. No flames, sparks or smoke to draw
   To add a prop: a shape in 1598 and a line in GAS_PROPS. It must wear the same picture and have no vertex colours, or it can't be joined. */
const GAS_CURB = 0.07, gasLit = () => ['gaslamp', 'cypress'].includes(v25Dir()); // whose walls carry gas lanterns instead of torches
// ----- the sidewalk -----
function genWalk(L) { // the squares it covers, as "x,y"
  const fl = (x, y) => x >= 0 && y >= 0 && x < L.cols && y < L.rows && L.cell[y * L.cols + x] > 0, out = new Set();
  /* v.0627 (GM: "make it so that side walks appear along all walls"): every wall, also between the rooms (it was only inside rooms). A gap one or two squares wide is all sidewalk; three or more keep street down the middle */
  { for (let y = 0; y < L.rows; y++) for (let x = 0; x < L.cols; x++) if (fl(x, y) && [-1, 0, 1].some(j => [-1, 0, 1].some(i => !fl(x + i, y + j)))) out.add(x + ',' + y); }
  return out;
}
const genWalkPack = L => { let s = ''; for (let i = 0; i < L.cols * L.rows; i += 4) { let v = 0; for (let k = 0; k < 4; k++) if (L.walk.has((i + k) % L.cols + ',' + Math.floor((i + k) / L.cols))) v |= 1 << k; s += v.toString(16); } return s; }; // four squares to a letter, so it stays small in the shared state
function genWalkOpen(s, cols) { const out = []; for (let i = 0; i < s.length; i++) { const v = parseInt(s[i], 16); for (let k = 0; k < 4; k++) if (v & 1 << k) out.push([(i * 4 + k) % cols, Math.floor((i * 4 + k) / cols)]); } return out; }
function genWalkPaint(g, L, im, s) { // into the floor picture, with a worn edge where the curb drops to the street
  const P = s * 4, c = document.createElement('canvas'); c.width = c.height = P; c.getContext('2d').drawImage(im, 0, 0, P, P); const cells = [...L.walk].map(k => k.split(',').map(Number));
  g.save(); g.beginPath(); cells.forEach(([x, y]) => g.rect(x * s, y * s, s, s)); g.clip(); g.fillStyle = g.createPattern(c, 'repeat'); g.fillRect(0, 0, L.cols * s, L.rows * s); g.restore();
  const e = Math.max(2, Math.round(s * 0.09)); for (const [x, y] of cells) [[0, -1, 0, 0, s, e], [1, 0, s - e, 0, e, s], [0, 1, 0, s - e, s, e], [-1, 0, 0, 0, e, s]].forEach(([i, j, a, b, w, h]) => { const q = (x + i) + ',' + (y + j); if (L.walk.has(q) || !(L.cell[(y + j) * L.cols + x + i] > 0)) return; g.fillStyle = 'rgba(214,206,196,.34)'; g.fillRect(x * s + a, y * s + b, w, h); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect((x + i) * s + (i > 0 ? 0 : i < 0 ? s - e : 0), (y + j) * s + (j > 0 ? 0 : j < 0 ? s - e : 0), w, h); }); // the gutter beside it is darker
}
v25ElevSync = (orig => function () {
  const m = state.map.gen || {}, s = m.walk || ''; orig.apply(this, arguments); if (!s || GEN_THEMES[m.theme] !== GEN_THEMES.gaslamp) return;
  const M = V25.walk && V25.walk.s === s ? V25.walk : (V25.walk = { s, list: genWalkOpen(s, num(state.map.cols)).map(c => c.join()) }), on = { ...(V25.elevOn || {}) }; M.list.forEach(k => { on[k] = num(on[k]) + GAS_CURB / V25_LIFT; }); V25.elevOn = on; const k = V25.elevKey + '|walk' + s; if (V25.walkKey !== k) { V25.walkKey = k; V25.dirty = true; } V25.elevKey = k;
})(v25ElevSync);
// ----- the props -----
/* name: { parts: [[shape, x, y, z, turn], …] (left out = the shape of the same name), wall: hangs on or leans against one, flat: takes no square, stand: how high its top is if you can climb it, ico, note }
   Several shapes in one square (a table with its chairs) count as one prop. */
const GAS_Q = Math.PI / 2, GAS_PROPS = {
  'Gas Lamp': { ico: '💡', light: 30 }, 'Trash Can': { ico: '🗑️' }, 'Potted Fern': { ico: '🪴' }, 'Street Barrier': { ico: '🚧' }, 'Market Stall': { ico: '🏪' }, 'Double Bass': { ico: '🎻', wall: 1 },
  'Cafe Set': { ico: '☕', parts: [['Cafe Table', 0, 0, 0, 0], ['Cafe Chair', -0.33, 0, 0.02, GAS_Q], ['Cafe Chair', 0.32, 0, -0.06, -GAS_Q - 0.4]] },
  'Card Table': { ico: '🃏', parts: [['Cafe Table', 0, 0, 0, 0], ['Playing Cards', 0, 0.415, 0, 0], ['Cafe Chair', -0.33, 0, 0.05, GAS_Q + 0.3], ['Tipped Chair', 0.3, 0, 0.12, 0.7]] },
  'Band Seat': { ico: '🎺', parts: [['Cafe Chair', 0, 0, -0.18, 0], ['Trumpet Case', 0.06, 0, 0.26, 0.3], ['Sheet Music', 0, 0, 0.1, 0]] },
  'Porch Set': { ico: '🪑', parts: [['Rocking Chair', -0.17, 0, 0, 0.25], ['Potted Fern', 0.27, 0, -0.15, 0]] },
  'Patio Set': { ico: '🪑', parts: [['Patio Chair', -0.24, 0, -0.05, 0.35], ['Patio Chair', 0.24, 0, -0.1, -0.4], ['Loose Bottles', 0.05, 0, 0.2, 0]] },
  'Cone Pile': { ico: '🔶', parts: [['Traffic Cone', -0.15, 0, -0.1, 0], ['Tipped Cone', 0.2, 0, 0.12, 0.8], ['Loose Bricks', 0, 0, 0, 0]] },
  Suitcases: { ico: '🧳', stand: 0.31 }, 'Open Crate': { ico: '📦', stand: 0.3 }, 'Bottle Crate': { ico: '🍾', stand: 0.3 },
  'Street Cones': { ico: '🚧' }, 'Road Work Sign': { ico: '🚧' }, 'Detour Sign': { ico: '↪️' }, 'Dirt Pile': { ico: '🟤', stand: 0.3 }, Wheelbarrow: { ico: '🛒' }, 'Open Manhole': { ico: '🕳️' }, 'Dug-up Street': { ico: '🕳️', fw: 2, fh: 2 }, Handcart: { ico: '🛒', fw: 2 }, 'Street Planter': { ico: '🪴', fw: 2 }, 'Old Fountain': { ico: '⛲', fw: 2, fh: 2 }, 'Sewer Grate': { ico: '🔲', flat: 1 }, 'Manhole Cover': { ico: '⚫', flat: 1 },
  'Traffic Cone': { ico: '🔶', flat: 1 }, 'Tipped Cone': { ico: '🔶', flat: 1 }, 'Loose Bottles': { ico: '🍾', flat: 1 }, 'Loose Bricks': { ico: '🧱', flat: 1 }, 'Sheet Music': { ico: '🎼', flat: 1 }, 'Playing Cards': { ico: '🃏', flat: 1 }, 'Fallen Leaves': { ico: '🍂', flat: 1 },
  /* v.0600: decorative fronts. `doors` = where the door can be (its square stays clear), `looks` = how many kinds; o.look and o.look2 say which */
  'Shop Front': { ico: '🏬', wall: 1, flat: 1, fw: 3, looks: 6, doors: [1, 0, 2] }, 'Small Shop': { ico: '🏪', wall: 1, flat: 1, fw: 2, looks: 6, doors: [0, 1] }, 'Town Door': { ico: '🚪', wall: 1, flat: 1, looks: 4, doors: [0] }, 'Town Window': { ico: '🪟', wall: 1, flat: 1, looks: 4, doors: [] },
  'Iron Balcony': { ico: '🏛️', wall: 1, flat: 1, fw: 3 }, 'Hanging Fern': { ico: '🌿', wall: 1, flat: 1 }, 'Shop Sign': { ico: '🪧', wall: 1, flat: 1 } };
if (GAME) for (const [name, d] of Object.entries(GAS_PROPS)) { // the table's prop list stays as it was
  OBJECT_TEMPLATES.push({ name, icon: d.ico, color: d.light ? '#ffb45e' : '#8b7f74', light: d.light || 0, cat: d.flat ? 'Decor' : 'Cover', fw: d.fw || 1, fh: d.fh || 1, flat: !!d.flat, notes: '' }); V25_PROPS.push(name); if (d.wall) V25_BACKED[name] = d.flat ? 0.001 : 0.4; /* the bass stands clear of a shop front */ if (d.stand) PROP_STAND[name] = d.stand;
}
function gasKit() { // the shapes and the one material they all wear
  if (V25.gas) return V25.gas; const T = V25.T, u = 'assets/tiles/gaslamp/gaslamp_props', glow = v25Tex(u + '_glow.webp');
  return (V25.gas = { kit: gaslampKit(T), mat: v25Vis(new T.MeshStandardMaterial({ map: v25Tex(u + '.webp'), emissive: '#ffffff', emissiveMap: glow, emissiveIntensity: 1.3, roughness: 0.68, metalness: 0.12 }), { glow }) });
}
function gasMesh(shape, seed, shadow = true) { const { kit, mat } = gasKit(), m = new V25.T.Mesh(kit.geo(shape, seed), mat); m.castShadow = shadow; m.receiveShadow = true; return m; }
v25PropModel = (orig => function (name, o) {
  const d = Object.hasOwn(GAS_PROPS, name) && GAS_PROPS[name]; if (!d) return orig.apply(this, arguments); const g = new V25.T.Group(); let h = 0; for (const ch of String(o && o.id || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  for (const [shape, x, y, z, turn] of d.parts || [[d.looks ? `${name} ${num(o && o.look) % d.looks}${num(o && o.look2) % Math.max(1, d.doors.length)}` : name, 0, 0, 0, 0]]) { const m = gasMesh(shape, d.looks ? 1 : 1 + h % 3, !d.light && !(d.flat && !d.wall)); m.position.set(x, y, z); m.rotation.y = turn; g.add(m); } // a lamp's own post would throw rings of shadow; litter is too thin to throw any
  return g;
})(v25PropModel);
function gasLight(e, g, grp, onWall) { // a placed light (1578, v25Flames): a wall lantern instead of a torch
  const m = gasMesh(onWall ? 'Wall Lantern' : 'Gas Lamp', 1, false), y = onWall ? 0.17 : 0, k = onWall ? 1.35 : 1; m.position.y = y; m.scale.setScalar(k); g.add(m); // a little bigger than life, so it reads from up here
  const p = new V25.T.Vector3(0, y + (onWall ? 0.67 * k : 1.36), onWall ? 0.27 : 0); g.updateMatrixWorld(); e.l.position.copy(p.clone().applyMatrix4(g.matrixWorld)); gasHalo(e, g, p); grp.add(g);
}
/* v.0601: the whole district has about 18 lamps, and in full 3D every one of them is worked out for every pixel. Only the 8 nearest to you are live (4 of them throw shadows); the rest keep their glowing glass. Always the same number, so the graphics card never has to
   prepare its programs again. Light 3D paints them all anyway. It's picked again whenever the lights are set up, which your own torch does with every square you walk. */
let GAS_LIVE = 8; // v.0620: more on Ultra (1618)
v25Lights = (orig => function () {
  const was = V25.lightKey, r = orig.apply(this, arguments); if (V25.lightKey === was || V25L.on || !GAME || v25Dir() === 'stone' || V25.lights.length <= GAS_LIVE) return r; const me = dkMe() || (V25.ctl ? { x: V25.ctl.target.x, y: V25.ctl.target.z } : { x: 0, y: 0 });
  const near = V25.lights.slice().sort((a, b) => Math.hypot(a.src.x - me.x, a.src.y - me.y) - Math.hypot(b.src.x - me.x, b.src.y - me.y)); let sh = 0; near.forEach((e, i) => { if (i >= GAS_LIVE) { V25.scene.remove(e.l); e.l.castShadow = false; return; } e.l.castShadow = !e.src.carried && sh++ < 4; if (e.l.castShadow) { e.l.shadow.mapSize.set(512, 512); e.l.shadow.bias = -0.004; e.l.shadow.radius = 3; } }); return r;
})(v25Lights);
function gasHalo(e, g, p) { if (!V25L.on) return; const c = e.col.clone(), k = Math.max(c.r, c.g, c.b, 0.001), h = v25Halo(c.multiplyScalar(1 / k), e.seed); h.position.copy(p); g.add(h); } // Light 3D has no glow pass, so the glass gets its soft disc like a torch does
v25Flames = (orig => function () { // the lanterns become one shape; the sidewalk's lamps get their light at the glass
  const r = orig.apply(this, arguments); if (!gasLit()) return r; const G = V25.flames.grp, lan = new V25.T.Group(); if (V25.gasLan) V25.gasLan.forEach(q => q.dispose()); G.updateMatrixWorld(true);
  const all = []; G.traverse(o => { if (o.isMesh && V25.gas && o.material === V25.gas.mat) all.push(o); }); all.forEach(o => { const m = new V25.T.Mesh(o.geometry, o.material); m.matrixAutoUpdate = false; m.matrix.copy(o.matrixWorld); m.receiveShadow = true; lan.add(m); o.parent.remove(o); }); if (all.length) v25JoinProps(lan, new Set()); V25.gasLan = lan.children.map(m => m.geometry); G.add(lan);
  for (const e of V25.lights) if (e.src.obj && e.src.name === 'Gas Lamp') { const x = num(e.src.x), z = num(e.src.y); e.l.position.set(x, 1.36 + v25LiftAt(x, z), z); const g = new V25.T.Group(); g.position.set(x, v25LiftAt(x, z), z); gasHalo(e, g, new V25.T.Vector3(0, 1.36, 0)); G.add(g); } return r;
})(v25Flames);
// ----- the rooms -----
function gasHang(rm, R, name, n = 1, sides = [0, 0, 1, 3], take = true) { // something up on a wall, over whatever stands there. Mostly the far wall: the camera sees that one from the front
  const w = GAS_PROPS[name].fw || 1; for (; n > 0; n--) { const spots = []; for (const s of new Set(sides)) { const [ax, ay] = s % 2 ? [0, 1] : [1, 0]; for (const [x, y] of rm.cells) { const c = Array.from({ length: w }, (_, i) => [x + ax * i, y + ay * i]); if (c.every(q => rm.wall(...q, s) && !rm.hung.has(q + '|' + s))) spots.push([c, s, sides.filter(q => q === s).length]); } }
    if (!spots.length) return null; let v = R() * spots.reduce((a, q) => a + q[2], 0); const [c, s] = spots.find(q => (v -= q[2]) < 0) || spots[0], t = OBJECT_TEMPLATES.find(q => q.name === name); if (!t) return null; const o = placeObject(t, c[0][0], c[0][1]); o.turn = dressTurn(s); c.forEach(q => { rm.hung.add(q + '|' + s); if (take) rm.use(...q); }); if (n === 1) return o; }
  return null;
}
function gasFronts(rm, R) { // v.0600: shops and houses along the walls, set out before the furniture so nothing stands in front of a door. The far wall first; the near one only shows the camera its back
  const taken = () => state.objects.filter(o => o.name === 'Shop Front' || o.name === 'Small Shop').map(o => o.look), put = (name, s) => { const d = GAS_PROPS[name], o = gasHang(rm, R, name, 1, [s], false); if (!o) return false; const all = Array.from({ length: d.looks }, (_, i) => i), left = d.looks > 4 ? all.filter(i => !taken().includes(i)) : all; o.look = rm.pick(left.length ? left : all); o.look2 = Math.floor(R() * Math.max(1, d.doors.length)); rm.fronts.push(...objCells(o)); if (d.doors.length) { const c = objCells(o).sort((a, b) => a[0] + a[1] - b[0] - b[1]), i = d.doors[o.look2]; rm.use(...c[s === 1 ? i : s === 3 ? c.length - 1 - i : i]); } return true; };
  put('Shop Front', 0) || put('Small Shop', 0); if (rm.w > 9) put('Small Shop', 0); if (R() < .7) put('Shop Front', rm.pick([1, 3])); put('Town Door', rm.pick([0, 1, 3])); put('Town Window', rm.pick([0, 1, 3])); if (R() < .5) put('Town Window', rm.pick([0, 1, 3]));
}
/* v.0600 (GM: "some props for the street to mix it up a bit like sewer grates maybe put some of the cones on the street with the construction signs to make it so you can[t] just freely move in the space everytime"): one to five things stand out in the street of every room, and they block their squares.
   A big one in the middle of its spot, smaller ones scattered round it with gaps to slip through. rm.put never closes off a way in, so there's always a way round. */
const GAS_STREET = [{ big: 'Dug-up Street', round: ['Road Work Sign', 'Street Cones', 'Street Barrier', 'Dirt Pile', 'Wheelbarrow', 'Street Cones'], n: 5, odds: 3 }, { big: 'Open Manhole', round: ['Street Cones', 'Detour Sign', 'Street Barrier'], n: 3, odds: 3 }, { big: 'Handcart', round: ['Open Crate', 'Bottle Crate', 'Suitcases'], n: 2, odds: 2 }, { big: 'Street Planter', round: ['Patio Set', 'Trash Can'], n: 1, odds: 2 }, { big: 'Old Fountain', round: ['Patio Set', 'Potted Fern', 'Patio Set'], n: 2, odds: 1.5 }, { big: 'Dirt Pile', round: ['Wheelbarrow', 'Road Work Sign', 'Street Cones'], n: 2, odds: 2 }];
function gasStreet(rm, R, first) { // first: what a room is about goes in first (the Roadworks' hole)
  const road = rm.cells.filter(c => !rm.wallNear(...c)), want = Math.min(5, 1 + Math.floor(road.length / 22)), at = [], had = state.objects.map(o => o.name); let left = GAS_STREET.filter(q => q !== first && !(q.big === 'Old Fountain' && had.includes(q.big)));
  for (let k = 0; k < want && left.length; k++) { let v = R() * left.reduce((a, q) => a + q.odds, 0), S = k || !first ? left.find(q => (v -= q.odds) < 0) || left[0] : first; left = left.filter(q => q !== S); const d = GAS_PROPS[S.big], turn = d.fw === 2 && !d.fh ? Math.floor(R() * 4) : 0;
    const spots = road.filter(c => rm.free(...c) && at.every(a => Math.hypot(a[0] - c[0], a[1] - c[1]) > 3)).sort(() => R() - .5); let o = null, c = null; for (c of spots.slice(0, 14)) { if (!objCells({ fw: d.fw, fh: d.fh, turn }, ...c).every(q => road.some(p => p[0] === q[0] && p[1] === q[1]))) continue; if ((o = rm.put(S.big, ...c, turn))) break; } if (!o) continue; at.push(c);
    const own = objCells(o), ring = road.filter(p => { const m = Math.min(...own.map(q => Math.max(Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1])))); return m === 1 || (m === 2 && R() < .25); }).sort(() => R() - .5); let n = 0; for (const p of ring) { if (n >= S.n) break; if (rm.free(...p) && rm.put(S.round[n % S.round.length], ...p, / Sign$/.test(S.round[n % S.round.length]) ? 0 : Math.floor(R() * 4))) n++; } }
  for (let k = 0; k < 1 + Math.floor(road.length / 40); k++) { const c = rm.pick(road.filter(c => rm.free(...c))); if (c) rm.lay(k % 2 ? 'Manhole Cover' : 'Sewer Grate', ...c).turn = Math.floor(R() * 4); }
}
function gasLitter(rm, R, names, n) { for (let i = 0; i < n; i++) { const c = rm.pick(rm.cells); rm.lay(rm.pick(names), ...c).turn = Math.floor(R() * 4); } }
function gasAlong(rm, R, names, most, s) { const q = rm.runs().find(r => s == null || r.s === s) || rm.runs()[0]; if (!q) return []; const n = Math.min(most, q.run.length), at = Math.floor(R() * (q.run.length - n + 1)), out = []; for (let i = 0; i < n; i++) { const o = rm.put(typeof names === 'string' ? names : names[i % names.length], ...q.run[at + i], dressTurn(q.s)); if (o) out.push(o); } return out; }
function gasLamps(rm) { // on the sidewalk, as far from each other as the room allows
  const n = rm.cells.length > 110 ? 3 : 2, at = []; for (let i = 0; i < n; i++) { const c = rm.cells.filter(([x, y]) => rm.free(x, y) && rm.walls(x, y).length === 1 && !rm.fronts.some(f => f[0] === x && f[1] === y)).map(c => [c, at.length ? Math.min(...at.map(a => Math.hypot(a[0] - c[0], a[1] - c[1]))) : -Math.hypot(c[0] - rm.x0 - 1, c[1] - rm.y0)]).sort((a, b) => b[1] - a[1])[0]; if (!c || at.length && c[1] < 4) return; if (rm.put('Gas Lamp', ...c[0], 0)) at.push(c[0]); }
}
const GAS_MORE = ['Trash Can', 'Potted Fern', 'Open Crate', 'Suitcases', 'Bottle Crate', 'Patio Set', 'Porch Set', 'Cafe Set', 'Cone Pile']; // what may stand about in any of them; `bag` = everything gets a turn before anything comes twice
const GAS_ROOM = (name, odds, wall, litter, lay, up) => ({ biome: 'gaslamp', name, odds, extra: 0, fits: () => true, fill: { wall: [...wall, ...GAS_MORE.filter(k => !wall.includes(k))], bag: 1 }, lay(rm, R) { rm.hung = new Set(); rm.fronts = []; gasFronts(rm, R); const put = rm.put, shut = new Set(rm.fronts.map(c => c.join())); rm.put = (n, x, y, t) => /^(Gas Lamp|Market Stall|Double Bass)$/.test(n) && shut.has(x + ',' + y) ? null : put(n, x, y, t); /* nothing tall in front of a shop window */ gasLamps(rm); rm.wallNear = (x, y) => [-1, 0, 1].some(j => [-1, 0, 1].some(i => !rm.has(x + i, y + j))); gasStreet(rm, R, name === 'Roadworks' ? GAS_STREET[0] : null); lay(rm, R); }, after(rm, R) { rm.fronts.forEach(c => rm.use(...c)); /* no lantern on a shop window */ up(rm, R); gasLitter(rm, R, [...litter, 'Fallen Leaves'], 2 + Math.round(rm.cells.length / 22)); } });
if (GAME) Object.assign(DRESS, {
  gasCafe: GAS_ROOM('Corner cafe', 2, ['Cafe Set', 'Potted Fern', 'Bottle Crate'], ['Loose Bottles', 'Playing Cards'], (rm, R) => { gasAlong(rm, R, ['Cafe Set', 'Cafe Set', 'Potted Fern'], 5); }, (rm, R) => { gasHang(rm, R, 'Iron Balcony', 1, [0]); gasHang(rm, R, 'Shop Sign'); gasHang(rm, R, 'Hanging Fern', 2); }),
  gasBand: GAS_ROOM('Street band', 2, ['Suitcases', 'Patio Set', 'Trash Can', 'Potted Fern'], ['Sheet Music', 'Sheet Music', 'Loose Bottles'], (rm, R) => { gasAlong(rm, R, ['Band Seat', 'Double Bass', 'Band Seat'], 3, 0); gasAlong(rm, R, 'Patio Set', 2); }, (rm, R) => { gasHang(rm, R, 'Iron Balcony', 1, [0]); gasHang(rm, R, 'Hanging Fern', 2); }),
  gasWorks: GAS_ROOM('Roadworks', 1.5, ['Open Crate', 'Trash Can', 'Street Barrier', 'Bottle Crate'], ['Loose Bricks', 'Loose Bricks', 'Tipped Cone', 'Traffic Cone'], (rm, R) => { gasAlong(rm, R, ['Cone Pile', 'Wheelbarrow', 'Dirt Pile'], 3); }, (rm, R) => { gasHang(rm, R, 'Shop Sign'); }),
  gasShop: GAS_ROOM('Market corner', 2, ['Open Crate', 'Bottle Crate', 'Trash Can', 'Suitcases'], ['Loose Bottles', 'Playing Cards'], (rm, R) => { const s = gasAlong(rm, R, ['Market Stall', 'Open Crate', 'Market Stall', 'Bottle Crate'], 4, 0); if (!s.length) gasAlong(rm, R, 'Market Stall', 2); }, (rm, R) => { gasHang(rm, R, 'Shop Sign', 2); gasHang(rm, R, 'Hanging Fern'); }),
  gasPorch: GAS_ROOM('Old porches', 2, ['Porch Set', 'Potted Fern', 'Patio Set', 'Trash Can'], ['Loose Bottles', 'Fallen Leaves'], (rm, R) => { gasAlong(rm, R, ['Porch Set', 'Patio Set', 'Porch Set'], 3, 0); }, (rm, R) => { gasHang(rm, R, 'Iron Balcony', 1, [0]); gasHang(rm, R, 'Hanging Fern', 3); }),
  gasCards: GAS_ROOM('Card game gone wrong', 1.5, ['Bottle Crate', 'Patio Set', 'Trash Can', 'Potted Fern'], ['Playing Cards', 'Playing Cards', 'Loose Bottles'], (rm, R) => { gasAlong(rm, R, ['Card Table', 'Bottle Crate', 'Card Table'], 3); }, (rm, R) => { gasHang(rm, R, 'Shop Sign'); gasHang(rm, R, 'Hanging Fern', 1); }) });
function gasTidy() { // after the area is laid out (1600): nothing hangs over an exit, and furniture that was taken out takes its light along
  const ex = state.game.things.filter(t => t.k === 'exit' || t.k === 'lair').map(gameAt); state.objects = state.objects.filter(o => { const d = Object.hasOwn(GAS_PROPS, o.name) && GAS_PROPS[o.name]; return !d || !d.wall || !d.flat || !ex.some(e => objCells(o).some(([x, y]) => Math.hypot(x + .5 - e.x, y + .5 - e.z) < (e.wide ? 2.2 : 1.3))); }); const ids = new Set(state.objects.map(o => o.id)); state.lights = state.lights.filter(l => !l.obj || ids.has(l.obj));
}

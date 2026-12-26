/* ---------- v.0599 (GM: "why dont you take a look at the book and really get a feel for what it looks like. we can instead use the different areas within bog brix to judge the look"; "keep a mind on performance") ----------
   The Gaslamp District: the first themed quarter, in the game only (GEN_THEMES.gaslamp). The GM's own brick, slate, cobble and sidewalk pictures; walls, tops and curbs follow v25Dir() (1578).
     street     cobbles, with a sidewalk one square deep along the walls of every room at least 5 squares each way. The curb is 0.07 of a square high. It rides on the 3D board's own heights, so feet, clicks and move
                outlines sit on it, but the rules never hear of it (state.fog.elev is untouched): looks only
     props      real shapes (1598) that all wear one picture, so v25JoinProps (1593) makes a room of them one drawing job
     rooms      six kinds, laid out as small scenes along the walls with the middle left open for fights
     lights     wall lanterns where Stone has torches, plus gas lamps on the sidewalk. No flames, sparks or smoke to draw
   To add a prop: a shape in 1598 and a line in GAS_PROPS. It must wear the same picture and have no vertex colours, or it can't be joined. */
const GAS_CURB = 0.07;
// ----- the sidewalk -----
function genWalk(L) { // the squares it covers, as "x,y"
  const fl = (x, y) => x >= 0 && y >= 0 && x < L.cols && y < L.rows && L.cell[y * L.cols + x] > 0, out = new Set();
  for (const r of L.rooms || []) { if (Math.min(r.w, r.h) < 5) continue; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (fl(x, y) && [-1, 0, 1].some(j => [-1, 0, 1].some(i => !fl(x + i, y + j)))) out.add(x + ',' + y); }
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
  'Traffic Cone': { ico: '🔶', flat: 1 }, 'Tipped Cone': { ico: '🔶', flat: 1 }, 'Loose Bottles': { ico: '🍾', flat: 1 }, 'Loose Bricks': { ico: '🧱', flat: 1 }, 'Sheet Music': { ico: '🎼', flat: 1 }, 'Playing Cards': { ico: '🃏', flat: 1 }, 'Fallen Leaves': { ico: '🍂', flat: 1 },
  'Iron Balcony': { ico: '🏛️', wall: 1, flat: 1, fw: 3 }, 'Hanging Fern': { ico: '🌿', wall: 1, flat: 1 }, 'Shop Sign': { ico: '🪧', wall: 1, flat: 1 } };
if (GAME) for (const [name, d] of Object.entries(GAS_PROPS)) { // the table's prop list stays as it was
  OBJECT_TEMPLATES.push({ name, icon: d.ico, color: d.light ? '#ffb45e' : '#8b7f74', light: d.light || 0, cat: d.flat ? 'Decor' : 'Cover', fw: d.fw || 1, fh: 1, flat: !!d.flat, notes: '' }); V25_PROPS.push(name); if (d.wall) V25_BACKED[name] = 0.001; if (d.stand) PROP_STAND[name] = d.stand;
}
function gasKit() { // the shapes and the one material they all wear
  if (V25.gas) return V25.gas; const T = V25.T, u = 'assets/tiles/gaslamp/gaslamp_props', glow = v25Tex(u + '_glow.webp');
  return (V25.gas = { kit: gaslampKit(T), mat: v25Vis(new T.MeshStandardMaterial({ map: v25Tex(u + '.webp'), emissive: '#ffffff', emissiveMap: glow, emissiveIntensity: 1.3, roughness: 0.68, metalness: 0.12 }), { glow }) });
}
function gasMesh(shape, seed, shadow = true) { const { kit, mat } = gasKit(), m = new V25.T.Mesh(kit.geo(shape, seed), mat); m.castShadow = shadow; m.receiveShadow = true; return m; }
v25PropModel = (orig => function (name, o) {
  const d = Object.hasOwn(GAS_PROPS, name) && GAS_PROPS[name]; if (!d) return orig.apply(this, arguments); const g = new V25.T.Group(); let h = 0; for (const ch of String(o && o.id || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  for (const [shape, x, y, z, turn] of d.parts || [[name, 0, 0, 0, 0]]) { const m = gasMesh(shape, 1 + h % 3, !d.light && !(d.flat && !d.wall)); m.position.set(x, y, z); m.rotation.y = turn; g.add(m); } // a lamp's own post would throw rings of shadow; litter is too thin to throw any
  return g;
})(v25PropModel);
function gasLight(e, g, grp, onWall) { // a placed light (1578, v25Flames): a wall lantern instead of a torch
  const m = gasMesh(onWall ? 'Wall Lantern' : 'Gas Lamp', 1, false), y = onWall ? 0.17 : 0, k = onWall ? 1.35 : 1; m.position.y = y; m.scale.setScalar(k); g.add(m); // a little bigger than life, so it reads from up here
  const p = new V25.T.Vector3(0, y + (onWall ? 0.67 * k : 1.36), onWall ? 0.27 : 0); g.updateMatrixWorld(); e.l.position.copy(p.clone().applyMatrix4(g.matrixWorld)); gasHalo(e, g, p); grp.add(g);
}
function gasHalo(e, g, p) { if (!V25L.on) return; const c = e.col.clone(), k = Math.max(c.r, c.g, c.b, 0.001), h = v25Halo(c.multiplyScalar(1 / k), e.seed); h.position.copy(p); g.add(h); } // Light 3D has no glow pass, so the glass gets its soft disc like a torch does
v25Flames = (orig => function () { // the lanterns become one shape; the sidewalk's lamps get their light at the glass
  const r = orig.apply(this, arguments); if (v25Dir() !== 'gaslamp') return r; const G = V25.flames.grp, lan = new V25.T.Group(); if (V25.gasLan) V25.gasLan.forEach(q => q.dispose()); G.updateMatrixWorld(true);
  const all = []; G.traverse(o => { if (o.isMesh && V25.gas && o.material === V25.gas.mat) all.push(o); }); all.forEach(o => { const m = new V25.T.Mesh(o.geometry, o.material); m.matrixAutoUpdate = false; m.matrix.copy(o.matrixWorld); m.receiveShadow = true; lan.add(m); o.parent.remove(o); }); if (all.length) v25JoinProps(lan, new Set()); V25.gasLan = lan.children.map(m => m.geometry); G.add(lan);
  for (const e of V25.lights) if (e.src.obj && e.src.name === 'Gas Lamp') { const x = num(e.src.x), z = num(e.src.y); e.l.position.set(x, 1.36 + v25LiftAt(x, z), z); const g = new V25.T.Group(); g.position.set(x, v25LiftAt(x, z), z); gasHalo(e, g, new V25.T.Vector3(0, 1.36, 0)); G.add(g); } return r;
})(v25Flames);
// ----- the rooms -----
function gasHang(rm, R, name, n = 1, sides = [0, 0, 1, 3]) { // something up on a wall, over whatever stands there. Mostly the far wall: the camera sees that one from the front
  const w = GAS_PROPS[name].fw || 1; for (; n > 0; n--) { const spots = []; for (const s of new Set(sides)) { const [ax, ay] = s % 2 ? [0, 1] : [1, 0]; for (const [x, y] of rm.cells) { const c = Array.from({ length: w }, (_, i) => [x + ax * i, y + ay * i]); if (c.every(q => rm.wall(...q, s) && !rm.hung.has(q + '|' + s))) spots.push([c, s, sides.filter(q => q === s).length]); } }
    if (!spots.length) return; let v = R() * spots.reduce((a, q) => a + q[2], 0); const [c, s] = spots.find(q => (v -= q[2]) < 0) || spots[0], t = OBJECT_TEMPLATES.find(q => q.name === name); if (!t) return; const o = placeObject(t, c[0][0], c[0][1]); o.turn = dressTurn(s); c.forEach(q => { rm.hung.add(q + '|' + s); rm.use(...q); }); }
}
function gasLitter(rm, R, names, n) { for (let i = 0; i < n; i++) { const c = rm.pick(rm.cells); rm.lay(rm.pick(names), ...c).turn = Math.floor(R() * 4); } }
function gasAlong(rm, R, names, most, s) { const q = rm.runs().find(r => s == null || r.s === s) || rm.runs()[0]; if (!q) return []; const n = Math.min(most, q.run.length), at = Math.floor(R() * (q.run.length - n + 1)), out = []; for (let i = 0; i < n; i++) { const o = rm.put(typeof names === 'string' ? names : names[i % names.length], ...q.run[at + i], dressTurn(q.s)); if (o) out.push(o); } return out; }
function gasLamps(rm) { // on the sidewalk, as far from each other as the room allows
  const n = rm.cells.length > 110 ? 3 : 2, at = []; for (let i = 0; i < n; i++) { const c = rm.cells.filter(([x, y]) => rm.free(x, y) && rm.walls(x, y).length === 1).map(c => [c, at.length ? Math.min(...at.map(a => Math.hypot(a[0] - c[0], a[1] - c[1]))) : -Math.hypot(c[0] - rm.x0 - 1, c[1] - rm.y0)]).sort((a, b) => b[1] - a[1])[0]; if (!c || at.length && c[1] < 4) return; if (rm.put('Gas Lamp', ...c[0], 0)) at.push(c[0]); }
}
const GAS_MORE = ['Trash Can', 'Potted Fern', 'Open Crate', 'Suitcases', 'Bottle Crate', 'Patio Set', 'Porch Set', 'Cafe Set', 'Cone Pile']; // what may stand about in any of them; `bag` = everything gets a turn before anything comes twice
const GAS_ROOM = (name, odds, wall, litter, lay, up) => ({ biome: 'gaslamp', name, odds, extra: 0, fits: () => true, fill: { wall: [...wall, ...GAS_MORE.filter(k => !wall.includes(k))], bag: 1 }, lay(rm, R) { gasLamps(rm); lay(rm, R); }, after(rm, R) { rm.hung = new Set(); up(rm, R); gasLitter(rm, R, [...litter, 'Fallen Leaves'], 2 + Math.round(rm.cells.length / 22)); } });
if (GAME) Object.assign(DRESS, {
  gasCafe: GAS_ROOM('Corner cafe', 2, ['Cafe Set', 'Potted Fern', 'Bottle Crate'], ['Loose Bottles', 'Playing Cards'], (rm, R) => { gasAlong(rm, R, ['Cafe Set', 'Cafe Set', 'Potted Fern'], 5); }, (rm, R) => { gasHang(rm, R, 'Iron Balcony', 1, [0]); gasHang(rm, R, 'Shop Sign'); gasHang(rm, R, 'Hanging Fern', 2); }),
  gasBand: GAS_ROOM('Street band', 2, ['Suitcases', 'Patio Set', 'Trash Can', 'Potted Fern'], ['Sheet Music', 'Sheet Music', 'Loose Bottles'], (rm, R) => { gasAlong(rm, R, ['Band Seat', 'Double Bass', 'Band Seat'], 3, 0); gasAlong(rm, R, 'Patio Set', 2); }, (rm, R) => { gasHang(rm, R, 'Iron Balcony', 1, [0]); gasHang(rm, R, 'Hanging Fern', 2); }),
  gasWorks: GAS_ROOM('Roadworks', 1.5, ['Open Crate', 'Trash Can', 'Street Barrier', 'Bottle Crate'], ['Loose Bricks', 'Loose Bricks', 'Tipped Cone', 'Traffic Cone'], (rm, R) => { const m = dressMid(rm)[0]; if (m) { rm.lay('Loose Bricks', ...m); [[-1, 0, 1], [1, 0, 1], [0, 1, 0]].forEach(([i, j, t]) => rm.put('Street Barrier', m[0] + i, m[1] + j, t)); if (rm.has(m[0], m[1] - 1)) rm.lay('Traffic Cone', m[0], m[1] - 1); } }, (rm, R) => { gasHang(rm, R, 'Shop Sign'); }),
  gasShop: GAS_ROOM('Market corner', 2, ['Open Crate', 'Bottle Crate', 'Trash Can', 'Suitcases'], ['Loose Bottles', 'Playing Cards'], (rm, R) => { const s = gasAlong(rm, R, ['Market Stall', 'Open Crate', 'Market Stall', 'Bottle Crate'], 4, 0); if (!s.length) gasAlong(rm, R, 'Market Stall', 2); }, (rm, R) => { gasHang(rm, R, 'Shop Sign', 2); gasHang(rm, R, 'Hanging Fern'); }),
  gasPorch: GAS_ROOM('Old porches', 2, ['Porch Set', 'Potted Fern', 'Patio Set', 'Trash Can'], ['Loose Bottles', 'Fallen Leaves'], (rm, R) => { gasAlong(rm, R, ['Porch Set', 'Patio Set', 'Porch Set'], 3, 0); }, (rm, R) => { gasHang(rm, R, 'Iron Balcony', 1, [0]); gasHang(rm, R, 'Hanging Fern', 3); }),
  gasCards: GAS_ROOM('Card game gone wrong', 1.5, ['Bottle Crate', 'Patio Set', 'Trash Can', 'Potted Fern'], ['Playing Cards', 'Playing Cards', 'Loose Bottles'], (rm, R) => { gasAlong(rm, R, ['Card Table', 'Bottle Crate', 'Card Table'], 3); }, (rm, R) => { gasHang(rm, R, 'Shop Sign'); gasHang(rm, R, 'Hanging Fern', 1); }) });
function gasTidy() { // after the area is laid out (1600): nothing hangs over an exit, and furniture that was taken out takes its light along
  const ex = state.game.things.filter(t => t.k === 'exit').map(gameAt); state.objects = state.objects.filter(o => { const d = Object.hasOwn(GAS_PROPS, o.name) && GAS_PROPS[o.name]; return !d || !d.wall || !d.flat || !ex.some(e => objCells(o).some(([x, y]) => Math.hypot(x + .5 - e.x, y + .5 - e.z) < 1.3)); }); const ids = new Set(state.objects.map(o => o.id)); state.lights = state.lights.filter(l => !l.obj || ids.has(l.obj));
}

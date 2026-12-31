/* ---------- v.0475 (GM request): 🧊 the 2.5D board, first test ----------
   A 3D view of the same live board, drawn by the graphics card (Three.js, assets/vendor/three, MIT licence). It reads the same
   state the 2D board does, so nothing about the rules changes; it is a second way of drawing what's there:
   • the floor is the map picture; on generated maps the solid rock between rooms is raised as blocks (the generator is re-run
     from the map's seed to know which squares are rock; same seed = same map); other maps raise their wall lines
   • closed doors stand in their doorways as wooden panels; open and smashed doors leave the way clear
   • tokens are standing miniatures (their portrait on a blue or red base) and glide to where they move
   • torches and other lights are real flickering lights that throw shadows off the walls, in the map's own darkness
   • players' screens (TV, decks) keep the fog: unexplored ground fades into darkness (v.0477: soft, by square), so nothing leaks
   Test only: it's a view, not a play surface (drag to turn, right-drag to slide, wheel to zoom). Shift+D, or ⚙️ Toggles →
   🧊 2.5D board on the GM screen, switches the screen you're on between 2D and 2.5D (remembered per device). Phones stay 2D
   unless switched. Every action still happens on the 2D board. */
/* v.0512 (GM picked "make 3D the default on every screen"): the 3D board now starts ON on every screen (GM, TV, decks, phones
   too), with 2D kept as the fallback: Shift+D or ⚙️ Toggles → 🧊 3D board still switches the screen you're on, remembered per
   device. A new key, so every device starts in 3D once, even if it was switched off while 3D was a test. ✏️ Edit still uses the
   2D board (its tools aren't in 3D yet): the GM screen drops to 2D while editing and comes back to 3D when Edit goes live. */
const V25_KEY = 'dccvtt.view25d2';
const V25 = { on: false, loading: null, T: null, OC: null, el: null, r: null, scene: null, cam: null, ctl: null, raf: 0,
  floor: null, floorSrc: null, rock: null, rockKey: '', walls: null, wallKey: '', fogMesh: null, fogKey: '', toks: new Map(), lights: [], lightKey: '',
  amb: null, hemi: null, tex: {}, ro: null, fitted: false };
const V25_H = 1.5; // wall / rock height in squares (v.0501, GM: taller walls; 1.0 before. Doors, windows and pillars keep their own heights)
/* ---------- v.0513 (GM picked "heights in 3D"): raised and sunken floor stand up in 3D ----------
   The same heights the rules use (the Height brush, state.fog.elev, one level = 5 ft) now shape the 3D floor: each square of
   the floor picture sits at its own height, and a stone cliff face closes every step between squares (it casts shadows, so a
   ledge throws one onto the floor below). Look only: the rules read the heights exactly as before.
   A level is drawn 0.3 squares high, not a true 1 square (Claude's pick): at true scale a 10 ft ledge would stand taller
   than the 7.5 ft walls and hide whole rooms from the usual camera. Tokens, items, objects, the move area, the effect
   copy on the floor, aiming squares, clicks and spell effects all stand on the square's height. */
const V25_LIFT = 0.5; // v.0514 (GM: make cliffs taller): was 0.3; a 15 ft ledge now stands as tall as the walls
const v25Dir = () => (GEN_THEMES[(state.map.gen || {}).theme] || {}).walls3d || 'stone'; // v.0599: whose wall panels, wall tops and curbs this board wears (only Gaslamp has its own)
const v25LiftAt = (x, z) => V25.elevOn ? num(V25.elevOn[Math.floor(x) + ',' + Math.floor(z)]) * V25_LIFT : 0;
function v25LiftTok(px, pz, sz) { // the highest square under a token's base (as elevOf does for the rules)
  if (sz <= 1) { const M = propMap(), h = M && M.get(CK(Math.floor(px), Math.floor(pz))); return (V25.elevOn ? v25LiftAt(px, pz) : 0) + (h > 0 ? h : 0); } if (!V25.elevOn) return 0; // v.0570: standing on a table or a crate
  const x0 = Math.round(px - sz / 2), z0 = Math.round(pz - sz / 2); let h = -Infinity;
  for (let j = 0; j < sz; j++) for (let i = 0; i < sz; i++) h = Math.max(h, v25LiftAt(x0 + i + 0.5, z0 + j + 0.5));
  return h;
}
function v25ElevSync() { // which squares are raised or sunk; V25.elevOn is null on a flat board, so flat boards pay nothing
  const e = (state.fog && state.fog.elev) || {}; let k = '', on = null;
  for (const c in e) { const v = num(e[c]); if (v) { (on || (on = {}))[c] = v; k += c + ':' + v + ';'; } }
  if (k !== (V25.elevKey || '')) { V25.elevKey = k; V25.dirty = true; }
  V25.elevOn = on;
}
/* The floor as squares at their heights. o: { x0, z0, x1, z1 (the area, in squares), cols, rows (the grid), uv(x, z),
   cx, cz (shift, for meshes placed at the board's middle) }. Squares outside the grid are flat. sides: also the cliff faces. */
function v25TerrainGeo(o, sides) {
  const T = V25.T, pos = [], nor = [], uv = [], h = (x, z) => x < 0 || z < 0 || x >= o.cols || z >= o.rows ? 0 : v25LiftAt(x + 0.5, z + 0.5);
  const quad = (p, n, uvs) => { // p: 4 corners; turned so its front faces n
    const a = new T.Vector3(...p[0]), b = new T.Vector3(...p[1]), c = new T.Vector3(...p[2]);
    if (b.clone().sub(a).cross(c.clone().sub(a)).dot(new T.Vector3(...n)) < 0) { p = [p[0], p[3], p[2], p[1]]; uvs = [uvs[0], uvs[3], uvs[2], uvs[1]]; }
    for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(p[i][0] - (o.cx || 0), p[i][1], p[i][2] - (o.cz || 0)); nor.push(...n); uv.push(...uvs[i]); }
  };
  const top = (x0, z0, x1, z1, y) => quad([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [0, 1, 0], [o.uv(x0, z0), o.uv(x1, z0), o.uv(x1, z1), o.uv(x0, z1)]);
  if (!sides) {
    for (let z = 0; z < o.rows; z++) for (let x = 0; x < o.cols; x++) top(x, z, x + 1, z + 1, h(x, z));
    const { x0, z0, x1, z1 } = o; // the picture's margin round the grid (offset maps), flat
    if (x0 < 0) top(x0, z0, 0, z1, 0); if (x1 > o.cols) top(o.cols, z0, x1, z1, 0);
    if (z0 < 0) top(Math.max(0, x0), z0, Math.min(o.cols, x1), 0, 0); if (z1 > o.rows) top(Math.max(0, x0), o.rows, Math.min(o.cols, x1), z1, 0);
  } else {
    for (let z = 0; z < o.rows; z++) for (let x = 0; x <= o.cols; x++) { const a = h(x - 1, z), b = h(x, z); if (a === b) continue; // between left and right
      const lo = Math.min(a, b), hi = Math.max(a, b); quad([[x, lo, z], [x, lo, z + 1], [x, hi, z + 1], [x, hi, z]], [a > b ? 1 : -1, 0, 0], [[z, lo], [z + 1, lo], [z + 1, hi], [z, hi]]); }
    for (let z = 0; z <= o.rows; z++) for (let x = 0; x < o.cols; x++) { const a = h(x, z - 1), b = h(x, z); if (a === b) continue; // between above and below
      const lo = Math.min(a, b), hi = Math.max(a, b); quad([[x, lo, z], [x + 1, lo, z], [x + 1, hi, z], [x, hi, z]], [0, 0, a > b ? 1 : -1], [[x, lo], [x + 1, lo], [x + 1, hi], [x, hi]]); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  return g;
}
function v25Drape(mesh, cols, rows) { // a flat picture laid over the whole grid (move area, effect copy) follows the heights
  if (!mesh) return; const k = V25.elevOn ? V25.elevKey + '|' + cols + 'x' + rows : '';
  if (mesh.userData.drapeK === k) return; if (!mesh.userData.flat) mesh.userData.flat = mesh.geometry;
  if (mesh.geometry !== mesh.userData.flat) mesh.geometry.dispose();
  mesh.geometry = k ? v25TerrainGeo({ x0: 0, z0: 0, x1: cols, z1: rows, cols, rows, cx: cols / 2, cz: rows / 2, uv: (x, z) => [x / cols, 1 - z / rows] }) : mesh.userData.flat;
  mesh.userData.drapeK = k; V25.dirty = true;
}
const v25Wanted = () => { try { return localStorage.getItem(V25_KEY) !== 'off'; } catch (e) { return true; } }; // v.0512: on unless switched off here
const v25Editing = () => typeof editOn === 'function' && editOn(); // v.0512: ✏️ Edit draws on the 2D board
function v25Follow() { // v.0512: the view this screen should show right now (called after every board draw)
  const want = v25Wanted() && !v25Editing() && !V25.failed; if (want === V25.on || V25.going === want) return; // failed: this browser can't draw it, stay 2D
  V25.going = want; Promise.resolve(v25Set(want)).finally(() => { V25.going = null; });
}
function v25Load() {
  if (!V25.loading) V25.loading = Promise.all([import('./assets/vendor/three/three.module.min.js'), import('./assets/vendor/three/OrbitControls.js')])
    .then(([T, oc]) => { V25.T = T; V25.OC = oc.OrbitControls; });
  return V25.loading;
}
function v25Tex(url, rep) { // cached textures
  const T = V25.T, k = url + '|' + (rep || ''); if (V25.tex[k]) return V25.tex[k];
  const t = new T.TextureLoader().load(url, () => { V25.dirty = true; }); t.colorSpace = T.SRGBColorSpace; t.anisotropy = v25Aniso();
  if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return (V25.tex[k] = t);
}
/* ---------- v.0611 (GM: David saw the menus and the minimap, but no character and no board): a browser can refuse to draw 3D ----------
   It failed without a word and left an empty dark panel over the board, a new one after every change. Now plainer settings are tried
   first (some graphics chips refuse the fast ones); if those fail too, the table shows its 2D board and the game says how to turn 3D on. */
// v.0612 (GM: the warning showed in Chrome while Edge worked): the browser's own reason is kept and shown, and a third, low-power try is
// made (some laptops refuse the fast chip). Each try gets a canvas of its own, because one that failed can stay broken.
function v25Renderer(opts) {
  const T = V25.T, why = []; let err;
  for (const o of [{}, { antialias: false, powerPreference: 'default' }, { antialias: false, powerPreference: 'low-power' }]) {
    const cv = document.createElement('canvas'), hear = e => { if (e.statusMessage && !why.includes(e.statusMessage)) why.push(e.statusMessage); };
    cv.addEventListener('webglcontextcreationerror', hear);
    try { return new T.WebGLRenderer({ ...opts, ...o, canvas: cv }); } catch (e) { err = e; }
  }
  V25.why = why.join(' · ') || String(err && err.message || err); throw err;
}
function v25Fail(why, e) { // why: 'files' (three.js didn't arrive) or 'webgl' (the browser won't start 3D)
  if (V25.failed) return; V25.failed = why; console.warn('3D board', why, e);
  if (GAME !== 'play') toast(why === 'files' ? '🧊 The 3D board could not load here, so this screen shows the 2D board.' : '🧊 This browser can\'t draw 3D, so this screen shows the 2D board. Turn on graphics acceleration in its settings.');
}
function v25Build() {
  const T = V25.T, wrapEl = $('#wrap');
  let r; try { r = V25.r = v25Renderer({ antialias: false, powerPreference: 'high-performance' }); } catch (e) { v25Fail('webgl', e); return; } // v.0611: before the panel goes up. v.0534: edges are smoothed in the off-screen picture (v25Draw)
  V25.el = document.createElement('div'); V25.el.id = 'board25d';
  V25.el.innerHTML = `<div class="b25Note">🧊 3D · ${IS_PLAYER && !IS_DECK ? '' : 'click a token to pick it up, click a square to move · '}drag to turn, right-drag to slide, wheel to zoom · <b>Shift+D</b> 2D</div>`; // v.0503 (v.0512: the TV only views)
  wrapEl.appendChild(V25.el);
  // v.0477 (GM: the camera stuck to the mouse): the 2D board below listens for drags on its frame and grabbed the mouse for its own
  // pan, so the 3D view never heard the button go up. Its mouse and wheel events now stop here.
  ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'wheel', 'contextmenu', 'click', 'dblclick'].forEach(ev =>
    V25.el.addEventListener(ev, e => { e.stopPropagation(); if (ev === 'contextmenu') e.preventDefault(); }));
  // v.0476 (GM: 30-45 fps in 2.5D): shadows are worked out once and again only when walls, doors, rock or lights change (a torch's
  // flicker only changes its brightness, not its shadows; each shadow-throwing torch redrew the whole scene 6 times every frame);
  // and the picture is drawn at the screen's normal resolution (1.5x on sharp screens cost over twice the pixels)
  r.setPixelRatio(v25Ratio()); r.shadowMap.enabled = true; // v.0501: ✨ sharp picture (Toggles) draws at 1.5x
  // v.0533: this line sat behind the note above since v.0501, so every torch's shadows were redrawn in every frame after all
  r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false;
  r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
  V25.el.prepend(r.domElement);
  // the fog shading's inputs start as "all clear" (a 1x1 white picture), so screens without fog (the GM's) have something to read
  V25U.uVis.value = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, T.RGBAFormat); V25U.uVis.value.needsUpdate = true;
  V25U.uDims.value = new T.Vector2(1, 1);
  V25.scene = new T.Scene(); V25.scene.background = new T.Color(IS_PLAYER ? '#000000' : '#05070b'); // players: unexplored ground melts into the background, no outline of the map
  V25.cam = new T.PerspectiveCamera(38, 1, 0.1, 400);
  V25.ctl = new V25.OC(V25.cam, r.domElement); V25.ctl.enableDamping = true; V25.ctl.dampingFactor = 0.2; // v.0477: firmer, less drift after letting go
  V25.ctl.addEventListener('change', () => { V25.dirty = true; }); // the camera moved: draw
  V25.ctl.maxPolarAngle = 1.25; V25.ctl.minDistance = 3; // closest 3 squares
  V25.ctl.maxDistance = 120; V25.ctl.screenSpacePanning = false; // v.0533: was lost behind the note above
  V25.amb = new T.AmbientLight('#8fa3c7', 0.3); V25.scene.add(V25.amb);
  V25.hemi = new T.HemisphereLight('#b8c7e6', '#1a1410', 0.25); V25.scene.add(V25.hemi);
  V25.ro = new ResizeObserver(() => v25Size()); V25.ro.observe(wrapEl);
  v25Size();
}
function v25Size() {
  if (!V25.r) return; const w = $('#wrap'), W = Math.max(1, w.clientWidth), H = Math.max(1, w.clientHeight);
  V25.r.setSize(W, H, false); V25.r.domElement.style.width = W + 'px'; V25.r.domElement.style.height = H + 'px';
  V25.cam.aspect = W / H; V25.cam.updateProjectionMatrix(); V25.dirty = true; V25F.uH.value = H * V25.r.getPixelRatio(); // v.0499: spark sizes (v.0501: in drawn pixels)
}
function v25Fit() { // a tilted view of the whole map
  const m = state.map, cx = num(m.cols) / 2, cz = num(m.rows) / 2, span = Math.max(num(m.cols), num(m.rows) * 1.4);
  V25.ctl.target.set(cx, 0, cz); V25.cam.position.set(cx, span * 0.85, cz + span * 0.75); V25.ctl.update(); V25.fitted = true;
}
// ----- the floor: the map picture -----
function v25FloorPud(src, mat) { // v.0512: the map picture with the generator's puddles painted on, as the 2D board layers them
  const T = V25.T, m = state.map, c = num(m.cell, 50), live = genPuddlesLive(), seq = (V25.pudSeq = (V25.pudSeq || 0) + 1);
  const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = s; });
  Promise.all([load(src), ...live.map(p => p.fill ? genFillPic(p) : load(`assets/tiles/${p.dir}/${p.f}`))]).then(([base, ...pics]) => {
    if (!base || seq !== V25.pudSeq) return;
    const bw = num(m.width) > 0 ? num(m.width) : num(m.cols) * c, bh = num(m.height) > 0 ? num(m.height) : num(m.rows) * c;
    const s = Math.min(1, 4096 / Math.max(base.naturalWidth, base.naturalHeight)), cv = document.createElement('canvas');
    cv.width = Math.round(base.naturalWidth * s); cv.height = Math.round(base.naturalHeight * s);
    const g = cv.getContext('2d'); g.drawImage(base, 0, 0, cv.width, cv.height); g.scale(cv.width / bw, cv.height / bh);
    live.forEach((p, i) => { const im = pics[i]; if (!im) return; // same placement as genPuddlesHTML
      const ww = (p.k % 2 ? p.h : p.w) * c, hh = (p.k % 2 ? p.w : p.h) * c, cx = num(m.offX) + p.x * c + ww / 2, cy = num(m.offY) + p.y * c + hh / 2, w = p.w * c, h = p.h * c;
      g.save(); g.translate(cx, cy); g.rotate(p.k * Math.PI / 2); if (p.flip) g.scale(-1, 1); if (p.deep && !p.fill) g.filter = 'brightness(.5) saturate(1.3) hue-rotate(10deg)';
      g.drawImage(im, -w / 2, -h / 2, w, h); g.restore(); });
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = v25Aniso();
    if (mat.map) mat.map.dispose(); mat.map = t; mat.needsUpdate = true; V25.dirty = true;
  });
}
function v25Floor() {
  const T = V25.T, m = state.map, cols = num(m.cols, 30), rows = num(m.rows, 20), src = mapImage || '';
  let pud = ''; try { pud = genPuddlesHTML(); } catch (e) {} // v.0512: puddles are part of the floor in 3D
  v25ElevSync(); // v.0513
  const key = src.length + '|' + src.slice(-64) + '|' + cols + 'x' + rows + '|' + pud + '|' + (V25.elevKey || '');
  if (V25.floor && V25.floorSrc === key) return; V25.floorSrc = key; V25.dirty = true;
  if (V25.floor) { V25.scene.remove(V25.floor); V25.floor.geometry.dispose(); V25.floor.material.dispose(); }
  if (V25.cliffs) { V25.scene.remove(V25.cliffs); V25.cliffs.geometry.dispose(); V25.cliffs = null; V25.shadowsDirty = true; }
  const mat = v25Vis(new T.MeshStandardMaterial({ color: src ? '#ffffff' : '#2a2a30', roughness: 0.95, metalness: 0 }));
  if (src && !pud) { const t = new T.TextureLoader().load(src, () => { V25.dirty = true; }); t.colorSpace = T.SRGBColorSpace; t.anisotropy = v25Aniso(); mat.map = t; }
  if (src && pud) v25FloorPud(src, mat); // v.0512: the generator's painted puddles, laid into the floor picture as in 2D
  if (src) v25Bump(src, null, 0.8)(mat); // v.0501: flagstone relief
  // a picture that covers more than the grid (offset maps) is placed by its own size and offset
  const cell = num(m.cell, 50), pw = num(m.width) > 0 ? num(m.width) / cell : cols, ph = num(m.height) > 0 ? num(m.height) / cell : rows;
  const W = src ? pw : cols, H = src ? ph : rows, x0 = src ? -num(m.offX) / cell : 0, z0 = src ? -num(m.offY) / cell : 0;
  if (V25.elevOn) { // v.0513: squares at their heights, and cliff faces (they cast shadows) where the height changes
    const o = { x0, z0, x1: x0 + W, z1: z0 + H, cols, rows, uv: (x, z) => [(x - x0) / W, 1 - (z - z0) / H] };
    const f = new T.Mesh(v25TerrainGeo(o), mat); f.receiveShadow = true; V25.scene.add(f); V25.floor = f;
    const cd = v25Dir(); if (!V25.cliffMat || V25.cliffDir !== cd) { if (V25.cliffMat) V25.cliffMat.dispose(); V25.cliffDir = cd; V25.cliffMat = v25Vis(new T.MeshStandardMaterial({ map: v25Tex(cd === 'stone' ? 'assets/tiles/stone/wall3d_stone.webp' : `assets/tiles/${cd}/tex_walk_1.webp`, [1, 1]), color: cd === 'stone' ? '#b9b4ad' : '#8f8a86', roughness: 0.95, metalness: 0 })); } // v.0599: a street's curb is sidewalk stone
    const c = new T.Mesh(v25TerrainGeo(o, true), V25.cliffMat); c.castShadow = c.receiveShadow = true; V25.scene.add(c); V25.cliffs = c; V25.shadowsDirty = true;
    return;
  }
  const g = new T.PlaneGeometry(W, H); g.rotateX(-Math.PI / 2);
  const f = new T.Mesh(g, mat); f.receiveShadow = true;
  f.position.set(W / 2 + x0, 0, H / 2 + z0);
  V25.scene.add(f); V25.floor = f;
}
// ----- solid rock -----
/* v.0477 (GM: tokens couldn't be seen, big black squares): rock is found from the walls actually on the map. Starting where the
   tokens and start spots stand, it fills outward across open floor without crossing a wall (doors count as open); every square
   it can't reach is rock. Before, the generator was re-run from the seed, which no longer matched maps made with an older
   generator or edited by hand, so rock blocks could land on the floor and bury the tokens standing there. Maps whose walls
   aren't on the grid lines (most library maps) leak everywhere, so they get raised wall lines instead. */
/* v.0537 (GM report: "the walls are standing but the roof of the unused parts of the dungeon is gone"): one token standing in rock
   (dropped or added there, seen again at the next page load) made the fill below count ALL the rock as open floor, so every roof
   went and only bare wall lines stood. On a generated map the start spots are known floor, so they decide now: a token somewhere
   they can't reach, in an area that runs to the board's edge, is standing in rock. Only its own squares are left open (so it isn't
   buried); the rest keeps its roof. A generated map that is over 90% rock (few rooms on a big board) keeps its roofs too. */
function v25RockCells() {
  const cols = num(state.map.cols), rows = num(state.map.rows); if (!cols || !rows) return null;
  const block = new Set();
  for (const w of state.walls || []) {
    if (w[4] !== 'wall' && w[4] !== 'window') continue;
    const x1 = num(w[0]), y1 = num(w[1]), x2 = num(w[2]), y2 = num(w[3]);
    if (y1 === y2 && Number.isInteger(y1)) for (let x = Math.floor(Math.min(x1, x2)); x < Math.ceil(Math.max(x1, x2)); x++) block.add('h' + x + ',' + y1);
    else if (x1 === x2 && Number.isInteger(x1)) for (let y = Math.floor(Math.min(y1, y2)); y < Math.ceil(Math.max(y1, y2)); y++) block.add('v' + x1 + ',' + y);
  }
  if (!block.size) return null;
  const seen = new Uint8Array(cols * rows), q = [];
  const seed = (x, y) => { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < cols && y < rows && !seen[y * cols + x]) { seen[y * cols + x] = 1; q.push(x, y); } };
  let edge = false, got = [];
  const fill = () => { edge = false; got = []; while (q.length) {
    const y = q.pop(), x = q.pop(); got.push(y * cols + x); if (!x || !y || x === cols - 1 || y === rows - 1) edge = true;
    if (x > 0 && !block.has('v' + x + ',' + y)) seed(x - 1, y);
    if (x < cols - 1 && !block.has('v' + (x + 1) + ',' + y)) seed(x + 1, y);
    if (y > 0 && !block.has('h' + x + ',' + y)) seed(x, y - 1);
    if (y < rows - 1 && !block.has('h' + x + ',' + (y + 1))) seed(x, y + 1);
  } return got.length; };
  const sp = state.startSpots && state.startSpots[state.mode]; (sp || []).forEach(p => seed(num(p.x), num(p.y)));
  let gen = !!state.map.gen, sure = gen && fill() > 0; const open = []; // a generated map: what the start spots reach is floor for certain (players' screens don't get the spots; there any walled-in area with a token is)
  for (const t of state.tokens || []) { if (!inScene(t) || t.dead) continue; seed(num(t.x), num(t.y)); if (!gen) continue;
    if (!fill()) continue; if (!edge) sure = true; else { got.forEach(k => { seen[k] = 0; }); const n = Math.max(1, Math.ceil(num(t.size, 1))); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) open.push([Math.floor(num(t.x)) + i, Math.floor(num(t.y)) + j]); } }
  if (gen && !sure) { gen = false; open.length = 0; for (const t of state.tokens || []) if (inScene(t) && !t.dead) seed(num(t.x), num(t.y)); } // floor runs to the board's edge: the old way
  if (!gen && !fill()) return null;
  open.forEach(([x, y]) => { if (x >= 0 && y >= 0 && x < cols && y < rows) seen[y * cols + x] = 1; });
  const out = []; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (!seen[y * cols + x]) out.push([x, y]);
  return out.length && (gen || out.length < cols * rows * 0.9) ? out : null; // nothing walled off (or everything): no rock
}
function v25TorchFaces() { // v.0548: the wall faces that have a torch on them (kept for v25WallKind); returns a key
  const F = V25.torchFaces = new Set(); for (const l of state.lights || []) { if (l.obj) continue; const x = num(l.x), y = num(l.y), fx = Math.floor(x), fy = Math.floor(y), D = [[x - fx, fx - 1, fy, 0], [fx + 1 - x, fx + 1, fy, 1], [y - fy, fx, fy - 1, 2], [fy + 1 - y, fx, fy + 1, 3]]; D.forEach(([d, rx, ry, k]) => { if (d < 0.45) F.add(rx + ',' + ry + ',' + k); }); }
  if (GAME) for (const t of (state.game && state.game.things) || []) { const w = t.k === 'exit' && { n: [0, -1, 2], s: [0, 1, 3], w: [-1, 0, 0], e: [1, 0, 1] }[t.wall]; if (w) for (const k of [-1, 0, 1]) F.add((t.x + w[0] + (w[0] ? 0 : k)) + ',' + (t.y + w[1] + (w[1] ? 0 : k)) + ',' + w[2]); } // v.0639 (GM: "remove the rings that are clipping through the safe room doors"): plain wall behind a way out, and beside it
  return [...F].sort().join(';');
}
function v25Rock() {
  const T = V25.T, key = v25WallsKey(true) + '|' + state.map.cols + 'x' + state.map.rows + '|' + v25ReliefOn() + '|' + v25Dir() + '|' + v25TorchFaces();
  if (key === V25.rockKey) return; V25.rockKey = key;
  if (V25.rock) { V25.scene.remove(V25.rock); V25.rock.geometry.dispose(); V25.rock = null; }
  if (V25.wallFaces) { V25.scene.remove(V25.wallFaces); V25.wallFaces.traverse(m => { if (m.geometry) m.geometry.dispose(); }); V25.wallFaces = null; }
  const cells = v25RockCells(); V25.hasRock = !!(cells && cells.length); V25.rockSet = new Set((cells || []).map(([x, y]) => y * num(state.map.cols) + x)); // v.0536: the light map reads it
  if (!V25.hasRock) return;
  // v.0497: no self-glow any more (it flattened every surface); the hemisphere light keeps the blocks readable in the dark
  // v.0501: the cutaway can lay a block's side bare (next to a cut square), so its sides wear the plain wall panel, bricks at their real size
  const su = `assets/tiles/${v25Dir()}/wall3d_stone.webp`, st = v25Tex(su, [1, V25_H]);
  const mat = v25Bump(su, [1, V25_H], 1.1)(v25Vis(new T.MeshStandardMaterial({ map: st, color: '#ffffff', roughness: 0.95 }), { cut: 'cell' })); // cut away near the camera (v25WallFaces lays a lid on the cut)
  const geo = new T.BoxGeometry(1, V25_H, 1); geo.translate(0.5, V25_H / 2, 0.5);
  // v.0483: the block's top is left out (an invisible material on the box's top side); the GM's roof tiles go there instead
  if (!V25.noTop) V25.noTop = new T.MeshBasicMaterial({ visible: false });
  const inst = new T.InstancedMesh(geo, [mat, mat, V25.noTop, mat, mat, mat], cells.length), M = new T.Matrix4();
  const inRock = new Set(cells.map(c => c.join())), cut = (x, y, d) => { const [i, j] = V25_WALL_DIRS[d], a = x + i, b = y + j; return v25ReliefOn() && a >= 0 && b >= 0 && a < num(state.map.cols) && b < num(state.map.rows) && !inRock.has(a + ',' + b) && V25_RELIEF[v25WallKind(x, y, d)] && V25_RELIEF[v25WallKind(x, y, d)].depth ? 0.34 : 0; }; // v.0548: a block with a recess in it stops short of that side
  cells.forEach(([x, y], i) => { const [e, w, s, n] = [0, 1, 2, 3].map(d => cut(x, y, d)); M.makeScale(1 - e - w, 1, 1 - s - n).setPosition(x + w, 0, y + n); inst.setMatrixAt(i, M); });
  inst.castShadow = true; inst.receiveShadow = true; V25.scene.add(inst); V25.rock = inst; V25.shadowsDirty = true;
  v25WallFaces(cells);
}
/* ---------- v.0482 (GM request): the GM's 3D stone wall panels on the rock faces ----------
   The GM made a Gemini sheet of five square stone wall panels (standard stone, iron bars into darkness, broken stone and
   breach, arched alcove, iron rings and reinforced), cut with tools/cut_wall3d.py into assets/tiles/stone/wall3d_*.webp.
   Every side of a rock block that faces open floor gets one panel, one square wide and the full wall height, so the
   painted bricks keep their shape. Most faces are plain stone; about one in five gets one of the four special panels,
   picked from the square and side (same map = same walls on every screen and every visit), so the walls don't repeat.
   Look only: bars and the breach are paint, not openings, and nothing about sight or movement changes. The rock tops keep
   the rock texture. Stone's set serves every map for now (the other biomes are shelved). */
const V25_WALL_KINDS = [['stone', 78], ['bars', 5], ['breach', 5], ['alcove', 6], ['rings', 6]]; // name, share in %
const V25_WALL_UP = { drains: 0.42, cypress: 0.42, vibrant: 0.48 }; // v.0616: which part of its plain panel goes on above the first square: a wall with panelling, or ferns, at its foot mustn't start over halfway up
const V25_WALL_OWN = { drains: [['stone', 75], ['bars', 9], ['alcove', 8], ['breach', 8]], vibrant: [['stone', 48], ['bars', 24], ['rings', 14], ['alcove', 10], ['breach', 4]], cypress: [['stone', 54], ['bars', 16], ['alcove', 14], ['rings', 13], ['breach', 3]], stillwaters: [['stone', 58], ['rings', 26], ['bars', 5], ['breach', 5], ['alcove', 6]] }; // v.0615: far more ivy there ('rings' is its ivy panel)
const V25_WALL_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function v25WallKind(x, z, d) {
  if (V25.torchFaces && V25.torchFaces.has(x + ',' + z + ',' + d)) return 'stone'; // v.0548: a torch needs solid stone behind it, not a hole
  let h = Math.imul(x, 73856093) ^ Math.imul(z, 19349663) ^ Math.imul(d + 1, 83492791); h = Math.imul(h ^ (h >>> 13), 1274126177); h = ((h ^ (h >>> 16)) >>> 0) % 100;
  for (const [k, n] of V25_WALL_OWN[v25Dir()] || V25_WALL_KINDS) { if (h < n) return k; h -= n; } return 'stone';
}
function v25WallFaces(cells) {
  const T = V25.T;
  if (V25.wallFaces) { V25.scene.remove(V25.wallFaces); V25.wallFaces.traverse(m => { if (m.geometry) m.geometry.dispose(); }); V25.wallFaces = null; }
  const cols = num(state.map.cols), rows = num(state.map.rows), rock = new Set(cells.map(([x, y]) => x + ',' + y));
  const parts = {}; // kind -> { p: positions, u: uvs, n: normals, i: indices }
  const relief = {}, built = v25ReliefOn();
  for (const [x, z] of cells) V25_WALL_DIRS.forEach(([nx, nz], d) => {
    const ax = x + nx, az = z + nz; if (ax < 0 || az < 0 || ax >= cols || az >= rows || rock.has(ax + ',' + az)) return; // only faces that look onto floor
    const k = v25WallKind(x, z, d), deep = built && V25_RELIEF[k], P = deep ? { p: [], u: [], n: [], i: [] } : parts[k] || (parts[k] = { p: [], u: [], n: [], i: [] }); if (deep) v25ReliefFace(k, { c: [x + 0.5 + nx * 0.5, z + 0.5 + nz * 0.5], r: [nz, -nx], n: [nx, nz] }, relief); // v.0548: the special panels are built (1592)
    const cx = x + 0.5 + nx * 0.503, cz = z + 0.5 + nz * 0.503, rx = nz * 0.5, rz = -nx * 0.5, b = P.p.length / 3; // right, seen from the floor
    P.p.push(cx - rx, 0, cz - rz, cx + rx, 0, cz + rz, cx + rx, 1, cz + rz, cx - rx, 1, cz - rz);
    if (['stillwaters', 'vibrant'].includes(v25Dir()) && (x + z) % 2) P.u.push(1, 0, 0, 0, 0, 1, 1, 1); else /* v.0615: every other panel mirrored, so the vines don't repeat and join up at the edges */ P.u.push(0, 0, 1, 0, 1, 1, 0, 1); for (let q = 0; q < 4; q++) P.n.push(nx, 0, nz);
    P.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    // v.0501 (GM: taller walls): above the one-square panel, plain stone panels stacked (cut off at the wall top, never stretched),
    // so the bars, alcoves and rings stay at floor level and don't repeat up the wall
    for (let y0 = 1; y0 < V25_H - 1e-6; y0++) {
      const y1 = Math.min(V25_H, y0 + 1), S = parts.stone || (parts.stone = { p: [], u: [], n: [], i: [] }), c = S.p.length / 3;
      S.p.push(cx - rx, y0, cz - rz, cx + rx, y0, cz + rz, cx + rx, y1, cz + rz, cx - rx, y1, cz - rz);
      const u0 = V25_WALL_UP[v25Dir()] || 0; S.u.push(0, u0, 1, u0, 1, u0 + y1 - y0, 0, u0 + y1 - y0); for (let q = 0; q < 4; q++) S.n.push(nx, 0, nz);
      S.i.push(c, c + 1, c + 2, c, c + 2, c + 3);
    }
  });
  /* ---------- v.0483 (GM request): the GM's roof tiles on top of the walls instead of the rock ----------
     GM: not a fan of the rock tops; made a Gemini sheet of five square roof tiles matching the wall panels (standard stone,
     iron bars into darkness, broken stone and breach, recessed stone vault, iron rings and reinforced), cut with
     tools/cut_wall3d.py --roof into assets/tiles/stone/roof3d_*.webp. One tile per square, picked from its place (same map =
     same tops everywhere): mostly standard stone, the four special ones scattered. Look only: the bars and the hole are paint. */
  const ROOF = [['stone', 96], ['bars', 1], ['breach', 1], ['vault', 1], ['rings', 1]], ROOFS = { stillwaters: Object.entries(STILL_ROOF), vibrant: Object.entries(WILD_ROOF), drains: Object.entries(DRAIN_ROOF) }[v25Dir()] || ROOF; // v.0485 (GM): each special roof tile about 1 in 100
  const roofKind = (x, z) => { let h = Math.imul(x, 668265263) ^ Math.imul(z, 374761393); h = Math.imul(h ^ (h >>> 15), 2246822519); h = ((h ^ (h >>> 13)) >>> 0) % 100;
    for (const [k, n] of ROOFS) { if (h < n) return k; h -= n; } return 'stone'; };
  const tops = {}, y = V25_H + 0.002;
  for (const [x, z] of cells) {
    const k = 'roof:' + roofKind(x, z), P = tops[k] || (tops[k] = { p: [], u: [], n: [], i: [] }), b = P.p.length / 3;
    P.p.push(x, y, z, x + 1, y, z, x + 1, y, z + 1, x, y, z + 1);
    P.u.push(0, 1, 1, 1, 1, 0, 0, 0); for (let q = 0; q < 4; q++) P.n.push(0, 1, 0); // image top = north
    P.i.push(b, b + 3, b + 2, b, b + 2, b + 1);
  }
  Object.assign(parts, tops);
  const grp = new T.Group();
  for (const [k, P] of Object.entries(parts)) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(P.u, 2));
    g.setAttribute('normal', new T.Float32BufferAttribute(P.n, 3)); g.setIndex(P.i);
    const url = `assets/tiles/${v25Dir()}/` + (k.startsWith('roof:') ? 'roof3d_' + k.slice(5) : 'wall3d_' + k) + '.webp', t = v25Tex(url);
    const m = new T.Mesh(g, v25Bump(url, null, 1.1)(v25Vis(new T.MeshStandardMaterial({ map: t, color: '#ffffff', roughness: 0.95 }), { cut: 'cell' }))); // v.0501: relief + cutaway
    m.receiveShadow = true; grp.add(m); // the rock block behind it already throws the shadow
  }
  grp.add(v25ReliefMesh(relief)); grp.add(v25WallAO(cells, rock, cols, rows));
  // v.0501: the cutaway's lid. Each rock square gets a roof tile that the graphics card drops onto the stub when that square is cut
  // (closing the block, so it reads as solid stone, not a hollow shell showing the floor painted under it) and hides at the wall top
  // otherwise. It takes no shadows: it sits where the full-height rock still throws them
  const lg = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, V25_H, 0.5), lu = `assets/tiles/${v25Dir()}/roof3d_stone.webp`;
  const lid = new T.InstancedMesh(lg, v25Bump(lu, null, 1.1)(v25Vis(new T.MeshStandardMaterial({ map: v25Tex(lu), color: '#d6d0c8', roughness: 0.95 }), { lid: true })), cells.length), LM = new T.Matrix4();
  cells.forEach(([x, z], i) => { LM.makeTranslation(x, 0, z); lid.setMatrixAt(i, LM); });
  lid.frustumCulled = false; grp.add(lid);
  V25.scene.add(grp); V25.wallFaces = grp;
}
/* ---------- v.0497 (GM request: lighting pass, the 3D board didn't look convincing) ----------
   Where a wall meets the floor, real light can't get in, so the corner is darker (ambient occlusion). Without it the walls looked
   like boxes set down on a photo. Every wall face that looks onto floor gets two soft dark fades: one on the floor running out
   about 0.45 of a square from the wall, one up the bottom of the wall. Inside corners get both neighbours' fades, so they end up
   darker, as real corners do. Cheap: one mesh, no extra lights or passes. Look only. */
function v25WallAO(cells, rock, cols, rows) {
  const T = V25.T, P = [], U = [], I = [], OUT = 0.45, UP = 0.38;
  const quad = (a, b, c, d) => { const n = P.length / 3; P.push(...a, ...b, ...c, ...d); U.push(0, 1, 1, 1, 1, 0, 0, 0); I.push(n, n + 1, n + 2, n, n + 2, n + 3); }; // a,b dark edge; c,d faded edge
  for (const [x, z] of cells) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([nx, nz]) => {
    const ax = x + nx, az = z + nz; if (ax < 0 || az < 0 || ax >= cols || az >= rows || rock.has(ax + ',' + az)) return;
    const cx = x + 0.5 + nx * 0.506, cz = z + 0.5 + nz * 0.506, rx = nz * 0.5, rz = -nx * 0.5, f0 = v25LiftAt(ax + 0.5, az + 0.5), y = 0.003 + f0; // v.0599: on raised ground (a sidewalk) it lies on top of it
    quad([cx - rx, y, cz - rz], [cx + rx, y, cz + rz], [cx + rx + nx * OUT, y, cz + rz + nz * OUT], [cx - rx + nx * OUT, y, cz - rz + nz * OUT]); // on the floor
    quad([cx - rx, f0, cz - rz], [cx + rx, f0, cz + rz], [cx + rx, f0 + UP, cz + rz], [cx - rx, f0 + UP, cz - rz]); // up the wall
  });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I);
  const m = new T.Mesh(g, v25Grad().fadeMat); m.renderOrder = 1; return m;
}
// shared soft-shadow pictures: a round blob (under minis and props) and a straight fade (wall bottoms), black with soft falloff
function v25Grad() {
  if (V25.grad) return V25.grad;
  const T = V25.T, mk = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); return new T.CanvasTexture(c); };
  const blob = mk(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(0.5, 'rgba(0,0,0,.5)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  // canvas top = texture v 1 = the dark edge
  const fade = mk(4, 64, g => { const l = g.createLinearGradient(0, 0, 0, 64); l.addColorStop(0, 'rgba(0,0,0,.7)'); l.addColorStop(0.45, 'rgba(0,0,0,.22)'); l.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = l; g.fillRect(0, 0, 4, 64); });
  const mat = (map, op) => new T.MeshBasicMaterial({ map, transparent: true, opacity: op, depthWrite: false, toneMapped: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return (V25.grad = { blobMat: mat(blob, 0.8), fadeMat: mat(fade, 1) });
}
function v25Blob(w, d, y) { // a soft round contact shadow lying flat, w by d squares
  const T = V25.T; if (!V25.blobGeo) { V25.blobGeo = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); V25.blobGeo.userData.shared = true; }
  const m = new T.Mesh(V25.blobGeo, v25Grad().blobMat); m.scale.set(w, 1, d); m.position.y = y || 0.004; m.renderOrder = 1; return m;
}
// ----- walls (maps without a rock grid) and doors (every map) -----
// v.0504: the doors' key counts each wall's kind by its letters; it used the length, and 'door' and 'open' are both 4, so an
// opened door stayed drawn shut in 3D. The rock's key (geomOnly) still ignores open/shut, as before: rock doesn't change with a door.
function v25WallsKey(geomOnly) {
  let h = (state.walls || []).length;
  for (const w of state.walls || []) {
    for (let i = 0; i < 4; i++) h = (h * 31 + Math.round(num(w[i]) * 16)) | 0;
    const k = String(w[4] || ''); if (geomOnly) h = (h * 31 + k.length) | 0; else for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) | 0;
    h = (h * 31 + (doorBroken(w) ? 7 : 0)) | 0; if (GAME && !geomOnly && k === 'door') h = (h * 31 + String(dInfoPeek(w).art || '').length) | 0; // v.0623: a boss's picture comes in just after the walls
  }
  return geomOnly ? String(h) : h + '|' + !!V25.hasRock;
}
function v25Walls() {
  const T = V25.T, key = v25WallsKey(); if (key === V25.wallKey) return; V25.wallKey = key;
  if (V25.walls) { V25.scene.remove(V25.walls); V25.walls.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  const grp = new T.Group(), theme = (state.map.gen && state.map.gen.theme) || 'stone';
  const wt = v25Tex(`assets/tiles/${(GEN_THEMES[theme] || {}).game ? 'stone' : theme}/tex_rock_1.webp`, [1, 1]);
  const wallMat = v25Vis(new T.MeshStandardMaterial({ map: wt, color: '#a39d94', roughness: 1 }), { cut: 'obj', cap: 'back' });
  const doorMats = v25DoorMats();
  for (const w of state.walls || []) {
    const k = w[4], dx = num(w[2]) - num(w[0]), dz = num(w[3]) - num(w[1]), len = Math.hypot(dx, dz); if (len < 0.01) continue;
    let h = 0, th = 0.2, mat = wallMat;
    if (GAME && (k === 'door' || k === 'open')) { if (!doorBroken(w)) gameDoorLeaves(w, grp, doorMats); continue; } // v.0588: the game's doors are wall-high and swing (1611)
    if (k === 'door') { if (doorBroken(w)) continue; h = 0.92; th = 0.12; mat = doorMats(len); if (V25.hasRock) { const l = v25Lintel(w, len); l.userData.door = w; grp.add(l); } } // v.0501: doors keep their height; stone above (v.0504: both clickable, 1579)
    else if (k === 'wall') { if (V25.hasRock) continue; h = V25_H; }
    else if (k === 'window') { if (V25.hasRock) continue; h = 0.4; }
    else continue; // open doors, sight-only lines
    const b = new T.Mesh(new T.BoxGeometry(len + (k === 'door' ? -0.04 : th), h, th), mat);
    b.position.set((num(w[0]) + num(w[2])) / 2, h / 2, (num(w[1]) + num(w[3])) / 2); b.rotation.y = -Math.atan2(dz, dx);
    b.castShadow = true; b.receiveShadow = true; if (k === 'door') b.userData.door = w; grp.add(b);
  }
  V25.scene.add(grp); V25.walls = grp; V25.shadowsDirty = true;
}
/* ---------- v.0480 (GM request): the GM's 3D door art on the door panels ----------
   The GM made a Gemini sheet of one door laid out flat (front face, back face, left and right edges, top edge), cut with
   tools/cut_door3d.py into assets/tiles/stone/door3d_*.webp. A closed door's panel is a box, and each side gets its own piece:
   the front with the ring pull on one side of the doorway, the braced back on the other, the hinge edge and the lock edge at the
   ends (the front's hinges are on its left, which is the hinge edge's end), the top edge on top and underneath. A doorway two or
   more squares wide shows one door per square instead of one stretched door. Stone's art serves every biome for now (Stone first,
   as with the other door art). Look only: what a door is (wooden, iron) and how sturdy it is doesn't change here. */
function v25DoorMats() {
  const T = V25.T, cache = {}, u = n => 'assets/tiles/stone/door3d_' + n + '.webp';
  const mk = (url, rep) => { const t = v25Tex(url, rep); return v25Bump(url, rep, 0.9)(v25Vis(new T.MeshStandardMaterial({ map: t, color: '#ffffff', roughness: 0.85 }), { cut: 'obj', cap: 'back', front: !!GAME })); }; // v.0501: relief, cutaway; v.0588: the game's doors carry aFront (1611)
  return len => { // BoxGeometry sides in order: +x end, -x end, top, bottom, front (+z), back (-z)
    const n = Math.max(1, Math.round(len)); if (cache[n]) return cache[n];
    const top = mk(u('top'), [n, 1]);
    return (cache[n] = [mk(u('right')), mk(u('left')), top, top, mk(u('front'), [n, 1]), mk(u('back'), [n, 1])]);
  };
}
// v.0501: with walls taller than a door, the gap over a doorway is closed by a stone lintel (the GM's plain wall panel, its bricks
// at their real size; roof tile on top), as thick as a short stretch of wall. Look only: the doorway is unchanged.
function v25Lintel(w, len) {
  const T = V25.T, h = V25_H - 0.92, th = 0.5, u = `assets/tiles/${v25Dir()}/wall3d_stone.webp`, r = `assets/tiles/${v25Dir()}/roof3d_stone.webp`;
  const mk = (url, rep) => v25Bump(url, rep, 1.1)(v25Vis(new T.MeshStandardMaterial({ map: v25Tex(url, rep), color: '#ffffff', roughness: 0.95 }), { cut: 'obj', cap: 'back' }));
  const face = mk(u, [Math.max(1, len), h]), end = mk(u, [th, h]), top = mk(r, [Math.max(1, len), th]);
  const dx = num(w[2]) - num(w[0]), dz = num(w[3]) - num(w[1]);
  const b = new T.Mesh(new T.BoxGeometry(len, h, th), [end, end, top, top, face, face]);
  b.position.set((num(w[0]) + num(w[2])) / 2, 0.92 + h / 2, (num(w[1]) + num(w[3])) / 2); b.rotation.y = -Math.atan2(dz, dx);
  b.castShadow = true; b.receiveShadow = true; return b;
}
// ----- fog (players' screens only) -----
/* v.0477 (GM: the inky black squares weren't nice to look at): no more black boxes. Every surface (floor, rock, walls, doors) is
   shaded by a small picture with one pixel per square: unexplored 0 (dark), explored but not in sight right now ~0.35 (the dim
   memory, like the 2D ghost map), in sight 1. The picture is smoothed, so darkness fades in over about a square instead of
   stopping in hard square edges. It hides exactly what the black boxes hid: nothing unexplored is drawn. */
const V25U = { uVis: { value: null }, uDims: { value: null }, uOn: { value: 0 } };
/* ---------- v.0501 (GM request: "lets do it" — taller walls with a camera-side cutaway, haze, stone relief, sharper picture) ----------
   Every surface shader (v25Vis) now also does two things, both look only:
   • Cutaway: with taller walls, the walls between the camera and what it's looking at (the point the camera turns round) would
     hide the room. In a band from that point toward the camera, walls, rock, roofs, doors and lintels are cut down to a low stub
     (`V25C`; the band's edges slope, so walls step down instead of ending in a hard line). Where a cut opens up the inside of a
     solid block, the cut face is filled with a dark slice of its own texture (`cap`), so walls read as solid stone, not hollow
     shells. Looking nearly straight down, nothing needs cutting, so it fades away. Rules and sight are untouched: it is the same
     as zooming in on a board, and fog still shades everything players haven't seen.
   • Haze (`V25Z`): light from up to 8 torches near the camera's focus scatters in a thin warm mist along the line of sight, worked
     out exactly for each point light (no extra pass). Only air below the wall tops counts (in the cutaway, above is ceiling
     rock), and on players' screens only torches a crawler sees right now give haze, so a glow never gives away an unseen room.
   ⚙️ Toggles: 🔪 2.5D wall cutaway, 🌫️ 2.5D torch haze, 🪨 2.5D stone relief, ✨ 2.5D sharp picture (each per device, on by default). */
const V25C = { uCutT: { value: null }, uCutD: { value: null }, uCutR: { value: 6 }, uCutA: { value: 30 }, uCutK: { value: 0 } };
const V25Z = { uHzP: { value: [] }, uHzC: { value: [] }, uHzN: { value: 0 } };
const V25_CUT_Y = 0.32, V25_HZN = 8; // the stub's height; most torches that give haze at once
const V25_CUT_GLSL = `uniform vec3 uCutT; uniform vec2 uCutD; uniform float uCutR, uCutA, uCutK;
  float v25CutK(vec3 p) { vec2 r = p.xz - uCutT.xz; float al = dot(r, uCutD), pe = abs(r.x * uCutD.y - r.y * uCutD.x);
    return uCutK * smoothstep(0.3, 1.6, al) * (1.0 - smoothstep(uCutR - 1.2, uCutR + 1.2, pe)) * (1.0 - smoothstep(uCutA - 1.5, uCutA, al)); }
  bool v25Cut(vec2 c) { return v25CutK(vec3(c.x, 0.0, c.y)) > 0.5; } // a whole square is cut or not: clean blocks, no ragged slopes`;
function v25CutKJS(x, z) { // the same as the shader's, for torches (hidden when their wall is cut)
  const c = V25C, d = c.uCutD.value, t = c.uCutT.value; if (!d || !c.uCutK.value) return 0;
  const sm = (a, b, v) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
  const rx = x - t.x, rz = z - t.z, al = rx * d.x + rz * d.y, pe = Math.abs(rx * d.y - rz * d.x);
  return c.uCutK.value * sm(0.3, 1.6, al) * (1 - sm(c.uCutR.value - 1.2, c.uCutR.value + 1.2, pe)) * (1 - sm(c.uCutA.value - 1.5, c.uCutA.value, al));
}
const V25_HAZE_GLSL = `uniform vec3 uHzP[${V25_HZN}]; uniform vec3 uHzC[${V25_HZN}]; uniform int uHzN;
  vec3 v25Haze(vec3 P) {
    vec3 s = vec3(0.0); if (uHzN == 0 || P.y > ${(V25_H - 0.02).toFixed(3)}) return s;
    vec3 C = cameraPosition, d = P - C; float L = length(d); vec3 D = d / L;
    float t0 = C.y > ${V25_H.toFixed(3)} ? (C.y - ${V25_H.toFixed(3)}) / max(C.y - P.y, 0.001) * L : 0.0; // only the air under the wall tops
    for (int i = 0; i < ${V25_HZN}; i++) { if (i >= uHzN) break;
      vec3 S = uHzP[i]; float tp = dot(S - C, D), h = max(length(C + D * tp - S), 0.1);
      s += uHzC[i] * (atan((L - tp) / h) - atan((t0 - tp) / h)) / h * exp(-h * 1.1); }
    return s; }`;
// opt.cut: 'cell' (wall faces, rock, roofs: the rock square they belong to decides) or 'obj' (doors, lintels: their middle decides);
// opt.cap: 'back' fills a cut box's open inside with a dark slice; opt.lid: the rock lid (lies on a cut square, hidden elsewhere)
function v25Vis(mat, opt) {
  opt = opt || {};
  V25L.mats.push(new WeakRef(mat)); // v.0536: 💡 Light 3D swaps the shader on these
  mat.customProgramCacheKey = () => (V25L.on ? 'v25L|' : 'v25|') + (opt.plain ? 'p' : '') + (opt.cut || '') + (opt.cap || '') + (opt.lid ? 'l' : '') + (opt.front ? 'f' : '') + (opt.glow ? 'g' : ''); // the variants differ in code, so they need their own programs
  mat.onBeforeCompile = sh => {
    if (opt.plain && !V25L.on) return; // v.0536: token bases: ordinary lighting on the full board, the painted light on Light 3D
    Object.assign(sh.uniforms, V25U, V25C, V25Z, V25L.u); if (opt.glow) sh.uniforms.uGlow = { value: opt.glow }; // v.0599: parts that shine on Light 3D too
    const probe = opt.lid ? 'vC25 = (modelMatrix * instanceMatrix * vec4(0.5, 0.0, 0.5, 1.0)).xz;' : opt.cut === 'obj' ? 'vC25 = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;'
      : opt.cut ? 'vC25 = floor(vV25.xz - normalize(mat3(modelMatrix) * objectNormal).xz * 0.05) + 0.5;' : 'vC25 = vec2(-99.0);';
    sh.vertexShader = (opt.front ? 'attribute vec2 aFront; // v.0548: parts deep in a wall take their fog and light from the floor in front of it\n' : '') + 'varying vec3 vV25;\nvarying vec2 vC25;\n' + (opt.lid ? V25_CUT_GLSL + '\n' : '') + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 v25w = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        v25w = instanceMatrix * v25w;
      #endif
      vV25 = (modelMatrix * v25w).xyz; ${opt.front ? 'vV25.xz += aFront;' : ''} ${probe}` + (opt.lid ? `
      transformed.y = v25Cut(vC25) ? ${V25_CUT_Y.toFixed(3)} : ${V25_H.toFixed(3)}; vV25.y = transformed.y; // v.0501: the lid lies on a cut square` : ''));
    if (V25L.on) { sh.vertexShader = 'varying vec3 vN25;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n      vN25 = mat3(modelMatrix) * objectNormal;'); sh.fragmentShader = v25LightFS(opt); return; } // v.0536
    const cap = opt.cap ? `if (!gl_FrontFacing) {
        #ifdef USE_MAP
          outgoingLight = texture2D(map, fract(vV25.xz + vV25.y * 0.37)).rgb * 0.24;
        #else
          outgoingLight = vec3(0.02);
        #endif
      }` : '';
    sh.fragmentShader = 'varying vec3 vV25;\nvarying vec2 vC25;\nuniform sampler2D uVis;\nuniform vec2 uDims;\nuniform float uOn;\n' + V25_CUT_GLSL + '\n' + V25_HAZE_GLSL + '\n' + sh.fragmentShader
      // v.0534 (GM: still chugging on the laptop): each pixel worked out every torch on the map in full, even ones too far away to reach
      // it (they add nothing); those are skipped now. On players' screens ground nobody has explored is black anyway, so it's painted
      // black at once. The picture is exactly the same.
      .replace('#include <lights_fragment_begin>', V25.T.ShaderChunk.lights_fragment_begin.replace(/(PointShadow\([\s\S]*?#endif\s*)(RE_Direct\()/, '$1if ( directLight.visible ) $2'))
      .replace('void main() {', `void main() {
        #if defined( OPAQUE ) && ! defined( USE_ALPHATEST )
          if (uOn > 0.5 && texture2D(uVis, vec2(vV25.x / uDims.x, vV25.z / uDims.y)).r <= 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
        #endif\n` + (opt.cut ? '  if (v25Cut(vC25) && vV25.y > ' + (V25_CUT_Y + 0.002).toFixed(3) + ') discard;\n' : '') + (opt.lid ? '  if (vV25.y > ' + (V25_H - 0.004).toFixed(3) + ') discard;\n' : '')) // the lid only shows where the wall is cut
      .replace('#include <opaque_fragment>', cap + '\n      outgoingLight += v25Haze(vV25);\n      #include <opaque_fragment>')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
      if (uOn > 0.5) { float v25 = texture2D(uVis, vec2(vV25.x / uDims.x, vV25.z / uDims.y)).r; gl_FragColor.rgb *= v25; }`);
  };
  if (opt.cap) mat.side = V25.T.DoubleSide;
  return mat;
}
/* v.0501: 🪨 stone relief (normal maps) made from the GM's own art. Light parts of a picture count as raised and dark cracks and
   mortar as sunken; the slope of that is worked out once per picture when it loads (a small blur first, so grain doesn't sparkle)
   and handed to the lighting, so torchlight catches the edges of bricks and flagstones. No new art needed. */
function v25Bump(url, rep, k) {
  const T = V25.T, key = 'bump|' + url + '|' + (rep || ''); V25.bumpMats = V25.bumpMats || [];
  if (!V25.tex[key]) {
    const t = V25.tex[key] = new T.Texture(); if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    t.anisotropy = v25Aniso();
    const c0 = document.createElement('canvas'); c0.width = c0.height = 1; const g0 = c0.getContext('2d'); g0.fillStyle = 'rgb(128,128,255)'; g0.fillRect(0, 0, 1, 1);
    t.image = c0; t.needsUpdate = true; // flat until the picture is worked out
    const img = new Image(); img.src = url;
    img.decode().then(() => {
      const s = Math.min(1, 1024 / Math.max(img.width, img.height)), w = Math.max(2, Math.round(img.width * s)), h = Math.max(2, Math.round(img.height * s));
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
      g.filter = 'blur(1px)'; g.drawImage(img, 0, 0, w, h);
      const px = g.getImageData(0, 0, w, h), d = px.data, L = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) L[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
      const at = (x, y) => L[((y + h) % h) * w + ((x + w) % w)], S = 2.2 * Math.max(w, h) / 512; // steeper on bigger pictures (same look per square)
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1));
        const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1));
        let nx = -dx * S, ny = dy * S, nz = 1; const n = Math.hypot(nx, ny, nz); nx /= n; ny /= n; nz /= n; // canvas rows run down = texture v runs up
        const i = (y * w + x) * 4; d[i] = (nx * 0.5 + 0.5) * 255; d[i + 1] = (ny * 0.5 + 0.5) * 255; d[i + 2] = (nz * 0.5 + 0.5) * 255; d[i + 3] = 255;
      }
      g.filter = 'none'; g.putImageData(px, 0, 0); t.dispose(); /* v.0599: a picture already on the card can't change size, so the relief stayed flat */ t.source = new T.Source(c); t.needsUpdate = true; V25.dirty = true; // a new source: a different size needs fresh memory on the card
    }).catch(() => {});
  }
  return mat => { mat.normalMap = V25.tex[key]; mat.userData.bump = k || 1; mat.normalScale = new T.Vector2(1, 1).multiplyScalar(v25Opt('bump') ? mat.userData.bump : 0); V25.bumpMats.push(mat); return mat; };
}
const v25Aniso = () => V25.r ? Math.min(16, V25.r.capabilities.getMaxAnisotropy()) : 4; // v.0501: textures stay crisp at a slant (cheap)
/* v.0502 (GM: "the cut away effect is being super weird, we probably can skip that for now"): the cutaway starts OFF on every screen
   (a new remembered key, so screens that had it on start off too); the code and the ⚙️ Toggles switch stay for a later try. */
const V25_OPT_OFF = { cut: true }; // switches that start off
const V25_OPT = { cut: ['dccvtt.cut25d2', '🔪 2.5D wall cutaway (test)'], haze: ['dccvtt.haze25d', '🌫️ 2.5D torch haze'], bump: ['dccvtt.bump25d', '🪨 2.5D stone relief'], sharp: ['dccvtt.sharp25d', '✨ 2.5D sharp picture'] };
const v25Opt = k => { try { const v = localStorage.getItem(V25_OPT[k][0]); return V25_OPT_OFF[k] ? v === 'on' : v !== 'off'; } catch (e) { return !V25_OPT_OFF[k]; } };
// v.0538 (GM request: "improve the resolution a bit, it's running really well"): Light 3D is drawn sharp too now, not at the screen's plain resolution
const v25Ratio = () => V25A.level >= 4 ? [0.75, 0.6][V25A.level - 4] : v25Opt('sharp') && (!V25A.level || V25A.level === 2) ? Math.min(2, Math.max(1.5, window.devicePixelRatio || 1)) : 1; // ✨: drawn 1.5x (or the screen's own sharpness) and scaled down
function v25OptToggle(k) {
  const on = !v25Opt(k); try { localStorage.setItem(V25_OPT[k][0], on ? 'on' : 'off'); } catch (e) {}
  toast(V25_OPT[k][1] + (on ? ' on' : ' off') + ' (this screen)');
  if (V25.r) {
    if (k === 'sharp') { V25.r.setPixelRatio(v25Ratio()); v25Size(); }
    if (k === 'bump') (V25.bumpMats || []).forEach(m => m.normalScale.setScalar(on ? m.userData.bump : 0));
    V25.dirty = true;
  }
  if (!IS_PLAYER) try { renderChrome(); } catch (e) {}
}
// each drawn frame: where the cutaway band lies, and which torches give haze
function v25CutHaze() {
  const T = V25.T, tg = V25.ctl.target, cp = V25.cam.position;
  if (!V25C.uCutT.value) { V25C.uCutT.value = new T.Vector3(); V25C.uCutD.value = new T.Vector2(0, 1);
    for (let i = 0; i < V25_HZN; i++) { V25Z.uHzP.value.push(new T.Vector3()); V25Z.uHzC.value.push(new T.Vector3()); } }
  const dx = cp.x - tg.x, dz = cp.z - tg.z, hd = Math.hypot(dx, dz), dist = cp.distanceTo(tg), pol = V25.ctl.getPolarAngle();
  V25C.uCutT.value.copy(tg); if (hd > 1e-4) V25C.uCutD.value.set(dx / hd, dz / hd);
  const sm = (a, b, v) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
  V25C.uCutK.value = v25Opt('cut') ? sm(0.12, 0.42, pol) : 0; // looking straight down, nothing needs cutting
  V25C.uCutR.value = Math.min(12, Math.max(5, dist * 0.45)); // half the band's width
  // only rock that can hide the focus is cut: a wall s squares nearer the camera hides floor when s < wall height / tan(camera's elevation);
  // about 4 squares are added for the room round the focus. Further out, solid rock keeps its full height (cutting it all made a dark ledge)
  V25C.uCutA.value = Math.min(hd + 2, 4 + V25_H / Math.tan(Math.max(0.2, Math.PI / 2 - pol)));
  if (V25.flames) for (const g of V25.flames.grp.children) { // a wall torch goes with its wall when that square is cut
    const u = g.userData.wall, cut = !!u && v25CutKJS(Math.floor(g.position.x - u[0] * 0.5) + 0.5, Math.floor(g.position.z - u[1] * 0.5) + 0.5) > 0.5; if (g.visible === cut) g.visible = !cut; }
  // haze: the torches nearest the focus that this screen may see lit right now
  let n = 0;
  if (v25Opt('haze') && !V25L.on) { // v.0534: ⚡ auto quality drops it on slow machines
    const fogOn = V25U.uOn.value > 0.5, vt = V25U.uVis.value, cols = num(state.map.cols), rows = num(state.map.rows);
    const seen = e => { if (!fogOn || !vt || !vt.image || !vt.image.data) return true; const x = Math.floor(num(e.src.x)), y = Math.floor(num(e.src.y));
      return x >= 0 && y >= 0 && x < cols && y < rows && vt.image.data[(y * cols + x) * 4] > 200; };
    const list = V25.lights.filter(e => !e.src.obj && seen(e)).map(e => ({ e, d: e.l.position.distanceToSquared(tg) })).sort((a, b) => a.d - b.d).slice(0, V25_HZN);
    for (const { e } of list) {
      const k = 0.017 * e.l.intensity / (IS_PLAYER ? 1 : 1.15); // slightly less on the GM's lighter screen
      V25Z.uHzP.value[n].copy(e.l.position); V25Z.uHzC.value[n].set(e.col.r * k, e.col.g * k, e.col.b * k); n++;
    }
  }
  V25Z.uHzN.value = n;
}
function v25Fog() {
  const T = V25.T, want = !!(state.fog && state.fog.on); // v.0479: built on the GM screen too (the smoke reads it); only players' surfaces darken
  const cols = num(state.map.cols), rows = num(state.map.rows);
  let lit = null; if (want) { lit = new Set(); try { litCells().forEach(k => lit.add(k)); } catch (e) {} }
  const ex = want ? (state.fog.explored || []) : [];
  const key = want ? lit.size + '|' + ex.length + '|' + [...lit].slice(0, 4).join(';') + '|' + cols + 'x' + rows : 'off';
  if (key === V25.fogKey) return; V25.fogKey = key; V25.dirty = true;
  V25U.uOn.value = want && IS_PLAYER ? 1 : 0; if (!want || !cols || !rows) return;
  const data = new Uint8Array(cols * rows * 4), exs = new Set(ex);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const k = CK(x, y), v = lit.has(k) ? 255 : exs.has(k) ? 90 : 0, i = (y * cols + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = v; data[i + 3] = 255;
  }
  if (V25U.uVis.value && (V25U.uVis.value.image.width !== cols || V25U.uVis.value.image.height !== rows)) { V25U.uVis.value.dispose(); V25U.uVis.value = null; }
  if (!V25U.uVis.value) { const t = new T.DataTexture(data, cols, rows, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearFilter; V25U.uVis.value = t; }
  else V25U.uVis.value.image.data.set(data);
  V25U.uVis.value.needsUpdate = true; V25U.uDims.value = new T.Vector2(cols, rows);
}
/* ---------- v.0479 (GM request): 💨 smoke for the fog of war, on by default in the 2.5D board ----------
   GM: try "option 1", painted smoke. Three see-through layers lie over the map at different heights (all just above the rock
   tops), and the graphics card paints slowly drifting, swirling smoke on them from a noise pattern, so turning
   the camera gives the smoke depth. How thick it is comes from the same one-pixel-per-square picture as the soft fog above:
   thick over unexplored ground, a thin haze over explored ground out of sight, none where a crawler sees right now. It runs past
   the map's edge and fades out, so there's no hard rectangle. Information rule: the smoke is only a look. Unexplored ground stays
   solid dark underneath it on players' screens, so a thin patch of smoke never shows a wall or doorway nobody has explored. The
   GM sees the smoke at half strength over a board that isn't darkened (like the GM's 2D fog). Cost: about one extra pass over the
   screen; while there's smoke the board draws ~30 times a second when nothing else moves (15 before), so it can drift.
   ⚙️ Toggles → 💨 2.5D smoke fog switches it per device (remembered); on unless switched off.
   v.0533 (GM request: the 3D board crawls on the laptop, make the fog cheaper): the noise used to be worked out from scratch for
   every pixel of every layer in every frame. It's now worked out once, into a small repeating picture (`v25SmokeNoise`), and the
   graphics card just reads it three times per layer. Same smoke, same drift; the pattern repeats only every ~50-90 squares.
   The smoke is also painted on its own small picture first (half the screen's size each way, whatever ✨ sharp picture says) and
   that is stretched over the board (`v25SmokeDraw`), so about a ninth of the pixels are worked out at 1.5x. It's soft, so it
   looks the same. It can lie flat over the board because every layer is above the wall tops and the camera never goes under. */
const V25_SMOKE_KEY = 'dccvtt.smoke25d2'; // v.0536 (GM: ditch it for now): off unless switched on; 🌫️ still fog (1584) takes its place
const v25SmokeWanted = () => { try { return localStorage.getItem(V25_SMOKE_KEY) === 'on'; } catch (e) { return false; } };
const V25S = { uTime: { value: 0 }, uLin: { value: 0 } };
// heights in squares. All three sit just above the rock tops (rock is 1.0 tall): a layer lower down would be hidden inside the rock
// but not over floor, so unexplored floor would get more smoke than unexplored rock and show the shape of rooms nobody has seen
const V25_SMOKE_LAYERS = [{ y: V25_H + 0.04, a: 0.55 }, { y: V25_H + 0.25, a: 0.45 }, { y: V25_H + 0.5, a: 0.45 }]; // v.0501: follow the wall height
const V25_SMOKE_FS = `
  uniform sampler2D uVis, uNoise; uniform vec2 uDims; uniform float uTime, uLayer, uAlpha, uStrength, uLin; varying vec2 vXZ;
  float fbm(vec2 p) { return texture2D(uNoise, p / 16.0).r; } // v.0533: the ready-made noise picture (it spans 16 noise cells)
  void main() {
    vec2 uv = vXZ / uDims;
    bool inMap = uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0;
    float vis = inMap ? texture2D(uVis, uv).r : 0.0;
    vec2 out2 = max(max(-vXZ, vXZ - uDims), 0.0);
    float edge = 1.0 - smoothstep(1.0, 6.0, length(out2)); // fades out past the map's edge
    float dens = (1.0 - smoothstep(0.0, 0.5, vis)) * edge; // unexplored 1, explored-but-unseen ~0.2, in sight 0
    if (dens < 0.004) discard;
    vec2 p = vXZ * 0.18 + vec2(uLayer * 13.7, uLayer * 7.1);
    float t = uTime * 0.05 * (1.0 + uLayer * 0.45);
    vec2 q = vec2(fbm(p + vec2(t, -0.7 * t)), fbm(p + vec2(5.2, 1.3) - vec2(0.6 * t, t)));
    float n = fbm(p * 1.7 + q * 1.6 + vec2(0.8 * t, 0.3 * t));
    float wisp = smoothstep(0.25, 0.85, n);
    float a = dens * mix(0.35, 1.0, wisp) * uAlpha * uStrength;
    vec3 col = mix(vec3(0.07, 0.08, 0.10), vec3(0.30, 0.32, 0.37), wisp * (0.6 + 0.4 * q.x));
    if (uLin > 0.5) col = pow(col, vec3(2.2)); // v.0498: drawn into the glow pass (linear light), not straight onto the screen
    gl_FragColor = vec4(col, a);
  }`;
function v25SmokeNoise() { // v.0533: four octaves of soft noise, 16 cells across, wrapping seamlessly; made once per screen
  if (V25.smokeNoise) return V25.smokeNoise;
  const T = V25.T, N = 512, sum = new Float32Array(N * N), rnd = genRng('smoke');
  for (let o = 0, cells = 16, amp = 0.5; o < 4; o++, cells *= 2, amp *= 0.5) {
    const g = Float32Array.from({ length: cells * cells }, () => rnd()), step = cells / N;
    for (let y = 0; y < N; y++) { const fy = y * step, y0 = fy | 0, y1 = (y0 + 1) % cells, ty = fy - y0, v = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < N; x++) { const fx = x * step, x0 = fx | 0, x1 = (x0 + 1) % cells, tx = fx - x0, u = tx * tx * (3 - 2 * tx);
        const a = g[y0 * cells + x0], b = g[y0 * cells + x1], c = g[y1 * cells + x0], d = g[y1 * cells + x1];
        sum[y * N + x] += amp * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v); } }
  }
  const t = new T.DataTexture(Uint8Array.from(sum, v => Math.round(v * 255)), N, N, T.RedFormat);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return (V25.smokeNoise = t);
}
function v25Smoke() {
  const T = V25.T, cols = num(state.map.cols), rows = num(state.map.rows);
  const want = !!(v25SmokeWanted() && state.fog && state.fog.on && cols && rows);
  if (V25.smokeQ) V25.smokeQ.visible = want;
  if (want !== !!V25.smokeLive) { V25.smokeLive = want; V25.dirty = true; }
  if (!want) return;
  const key = cols + 'x' + rows; if (V25.smoke && V25.smokeKey === key) return;
  if (V25.smoke) { V25.smokeSc.remove(V25.smoke); V25.smoke.children.forEach(m => { m.geometry.dispose(); m.material.dispose(); }); }
  const M = 6, grp = new T.Group();
  V25_SMOKE_LAYERS.forEach((L, i) => {
    const mat = new T.ShaderMaterial({
      uniforms: { uVis: V25U.uVis, uNoise: { value: v25SmokeNoise() }, uDims: V25U.uDims, uTime: V25S.uTime, uLin: V25S.uLin, uLayer: { value: i }, uAlpha: { value: L.a }, uStrength: { value: IS_PLAYER ? 1 : 0.5 } },
      vertexShader: 'varying vec2 vXZ; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vXZ = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: V25_SMOKE_FS, transparent: true, depthWrite: false, toneMapped: false });
    const m = new T.Mesh(new T.PlaneGeometry(cols + M * 2, rows + M * 2), mat);
    m.rotation.x = -Math.PI / 2; m.position.set(cols / 2, L.y, rows / 2); m.renderOrder = 10 + i; grp.add(m);
  });
  if (!V25.smokeSc) { // v.0533: the smoke's own little scene, its picture, and the sheet that lays that picture over the board
    V25.smokeSc = new T.Scene(); V25.smokeRT = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, depthBuffer: false });
    V25.smokeQ = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { tS: { value: V25.smokeRT.texture } }, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
      blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'uniform sampler2D tS; varying vec2 vUv; void main() { gl_FragColor = texture2D(tS, vUv); }' }));
    V25.smokeQ.frustumCulled = false; V25.smokeQ.renderOrder = 12; V25.scene.add(V25.smokeQ);
  }
  V25.smokeSc.add(grp); V25.smoke = grp; V25.smokeKey = key; V25.dirty = true;
}
function v25SmokeDraw() { // v.0533: before the board: the smoke on its small picture
  if (!V25.smokeQ || !V25.smokeQ.visible) return;
  const r = V25.r, k = r.getPixelRatio() * 2, c = r.domElement, W = Math.max(2, Math.round(c.width / k)), H = Math.max(2, Math.round(c.height / k)), a = r.getClearAlpha();
  if (V25.smokeRT.width !== W || V25.smokeRT.height !== H) V25.smokeRT.setSize(W, H);
  r.setClearAlpha(0); r.setRenderTarget(V25.smokeRT); r.render(V25.smokeSc, V25.cam); r.setRenderTarget(null); r.setClearAlpha(a);
}
function v25SmokeToggle() {
  const on = !v25SmokeWanted(); try { localStorage.setItem(V25_SMOKE_KEY, on ? 'on' : 'off'); } catch (e) {}
  toast(on ? '💨 2.5D smoke fog on (this screen)' : '💨 2.5D smoke fog off (this screen)');
  if (!IS_PLAYER) try { renderChrome(); } catch (e) {}
}
// ----- lights -----
/* v.0645 (GM: "remove the torch from characters by default … bump up light sources on walls and the floor"): how a lamp is drawn, on the full board and on Light 3D alike. In the game, with no torch about, lamps are stronger (k), reach further (far)
   and fade slower on the way (fade), and there's a little more light from nowhere (V25_DAY). Looks only: a light's own reach (L.r), which the rules use, stays. */
const v25Bare = () => GAME === 'play' && gameNoGlow(), v25Lamp = L => { const b = L.obj && L.name !== 'Gas Lamp' ? 1.2 : 3.2; return v25Bare() && !L.carried ? { base: (L.name === 'Cage Lamp' ? 2.4 : b) * 1.45, far: 1.5, fade: 1.05 } : { base: b, far: 1, fade: 1.4 }; };
const V25_DAY = { drains: .75, gaslamp: .35, stillwaters: .7, vibrant: .15, cypress: .5 };
function v25Lights() {
  const T = V25.T, all = [...(state.lights || []), ...(typeof carriedLights === 'function' && !(GAME === 'play' && gameNoGlow()) /* v.0642 (1617) */ ? carriedLights() : [])];
  const key = all.map(L => [Math.round(num(L.x) * 4), Math.round(num(L.y) * 4), L.r, L.color].join(',')).join(';');
  const dp = state.fog ? num(state.fog.darkPct, state.fog.ambient === 'dark' ? 100 : state.fog.ambient === 'dim' ? 50 : 0) : 0;
  const base = 1 - dp / 100, gm = !IS_PLAYER; // the GM sees it lighter than the players, as on the 2D board
  // v.0497: less flat ambient and more sky-and-ground (hemisphere) light: tops catch more than wall faces, so shapes keep their
  // form in the dark now that nothing glows on its own; torches do the rest
  const day = !GAME ? 0 : num({ drains: 1.25, stillwaters: 0.5, vibrant: 1.15, cypress: 0.62 }[v25Dir()]) + (v25Bare() ? num(V25_DAY[v25Dir()]) : 0); /* v.0615: some daylight gets into these quarters (looks only) */ V25.amb.intensity = 0.05 + base * 0.45 + (gm ? 0.2 : 0) + day * 0.5; V25.hemi.intensity = 0.22 + base * 0.8 + (gm ? 0.55 : 0) + day;
  if (key === V25.lightKey) return; V25.lightKey = key;
  V25.lights.forEach(o => { V25.scene.remove(o.l); if (o.l.shadow && o.l.shadow.map) o.l.shadow.map.dispose(); }); V25.lights = [];
  // shadows cost the most, so the brightest few throw them
  const ranked = all.map((L, i) => ({ L, i })).sort((a, b) => num(b.L.r) - num(a.L.r));
  ranked.forEach(({ L }, n) => {
    const l = new T.PointLight(L.color || '#ffb057', 0, Math.max(2, num(L.r, 4) * 2.4 * v25Lamp(L).far), v25Lamp(L).fade);
    l.position.set(num(L.x), L.carried ? 0.9 : 0.85, num(L.y));
    if (n < 4 && !V25L.on) { l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.bias = -0.004; l.shadow.radius = 3; }
    if (!V25L.on) V25.scene.add(l); // v.0536: on Light 3D it only carries its place and flicker
    V25.lights.push({ l, base: v25Lamp(L).base, fx: L.fx || (L.carried ? 'flicker' : ''), seed: Math.random() * 100, src: L, col: new T.Color(L.color || '#ffb057') }); // v.0497: src/col light the figures
  });
  V25.shadowsDirty = true;
  v25Flames();
}
/* ---------- v.0498 (GM request: torches + bloom, after the v.0497 lighting pass) ----------
   Light used to come out of nowhere: a torch was an invisible point. Now every placed light (wall torches and anything else
   the GM puts down, not lights a crawler carries or a loot box's shimmer) shows a flame: a small iron bracket reaching to the
   nearest wall, a wooden stick and a living flame drawn by the graphics card (it wobbles, licks upward and follows the light's
   flicker; it takes the light's colour, so a blue light burns blue). Information rule: a flame is only drawn where the
   players' screens may see (the same fog picture as every surface), so an unexplored torch never shows through the dark.
   Look only: the light rules are unchanged. */
const V25F = { uTime: { value: 0 }, uH: { value: 800 } }; // v.0499: uH = the drawing's height in pixels (spark sizes)
/* v.0500 (GM: "2 lines of flames that are not connected to it … floating above it"): the tips of flames in OTHER rooms rose above
   wall height, so with their torches hidden behind walls they floated over the wall tops in rows. In this cutaway everything above
   wall height is solid ceiling rock, so no fire (flame, sparks, smoke) shows up there: it fades out over the last tenth of a square
   below the top (vY = the bit's height in the world). The torches hang a little lower so their own flame still fits. */
const V25_CAP = 'max(0.0, 1.0 - smoothstep(' + (V25_H - 0.1).toFixed(3) + ', ' + (V25_H - 0.01).toFixed(3) + ', vY))';
const V25_FLAME_FS = `
  uniform float uTime, uSeed, uFlick, uOn; uniform vec3 uCol; uniform sampler2D uVis; uniform vec2 uDims; varying vec2 vUv; varying vec3 vW; varying float vY;
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }
  void main() {
    float vis = 1.0; if (uOn > 0.5) vis = texture2D(uVis, vW.xz / uDims).r;
    if (vis < 0.01) discard;
    float X = (vUv.x - 0.5) * 0.64, Y = vUv.y * 0.84 - 0.26, t = uTime + uSeed; // world units; Y = 0 is the flame's foot
    float y = Y / 0.32, n = vnoise(vec2(X * 14.0, Y * 9.0 - t * 4.0)), n2 = vnoise(vec2(X * 26.0 + 3.1, Y * 16.0 - t * 6.5));
    float w = 0.2 * sqrt(max(y, 0.0)) * (1.0 - y) + 0.004; // teardrop: widest a third of the way up
    float d = abs(X + (n - 0.5) * 0.07 * y) / w;
    float core = (1.0 - smoothstep(0.25, 1.0, d)) * step(0.0, y) * (1.0 - smoothstep(0.55, 1.0, y + (n2 - 0.5) * 0.35));
    vec3 hot = mix(uCol, vec3(1.0, 0.85, 0.5), 0.45) * 4.2, edge = uCol * vec3(1.0, 0.5, 0.22) * 2.4; // yellow-orange heart, red-orange edges
    vec3 c = mix(edge, hot, core * core) * core;
    float r = length(vec2(X, Y - 0.1)); c += uCol * exp(-r * r * 70.0) * 0.45; // a soft halo round it
    c *= (1.0 - smoothstep(0.55, 1.0, abs(vUv.x - 0.5) * 2.0)) * (1.0 - smoothstep(0.78, 1.0, vUv.y)) * smoothstep(0.0, 0.1, vUv.y); // v.0500: soft edges
    gl_FragColor = vec4(c * uFlick * vis * ${V25_CAP}, 1.0);
  }`;
/* v.0500: the flame and smoke pictures used to turn fully to the camera, so from a raised camera their tops leaned back over the
   wall. They now stand upright (turning only round the vertical, like a real flame) and fade out softly at every edge. */
const V25_UPRIGHT = (w, h, y0) => 'vec3 cR = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0])); vec3 wp = vW + (cR * (uv.x - 0.5) * ' + w + ' + vec3(0.0, uv.y * ' + h + ' - ' + y0 + ', 0.0)) * S; gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0); vY = wp.y;';
const V25_FLAME_VS = 'uniform float uS; varying vec2 vUv; varying vec3 vW; varying float vY; void main() { vUv = uv; vW = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float S = uS; ' + V25_UPRIGHT('0.64', '0.84', '0.26') + ' }';
/* ---------- v.0499 (GM request: "something I wanted to use for torches"; then, after a side-by-side: "build real torch") ----------
   The GM's Gemini wall-torch sheet (assets/skin/source/gemini-torch3d.webp, six skins on flat magenta) was first worn by a plain
   box; on screen that read as a painted cardboard cut-out (flat cage, hard black edges, the live flame stacked on a painted one).
   GM picked building it from real pieces instead, the sheet's design in 3D:
   - the plank with its iron mounting plate flat on the wall (the sheet's BACK skin: assets/tiles/stone/torch3d_back.webp,
     cut by tools/cut_torch3d.py), an iron arm out to
   - a round wooden handle (wood from the same plank art) with two iron bands, and on top
   - an open iron cage you can see through: corner and side bars, three rings, corner spikes leaning out, an iron dish,
   - crossed logs inside whose cracks glow and pulse like embers,
   - the live flame (v.0498) burning in the cage, two tongues of it, so the bars stand in front of and behind the fire,
   - sparks rising out of the cage and a faint wisp of smoke above it.
   Wood and iron are lit by the scene's lights (the torch's own light sits right by the cage), so they catch its glow.
   Iron and wood are each one merged shape shared by every torch (a few draw calls per torch, not dozens).
   Everything is hidden by the same fog picture as surfaces, so an unexplored torch never shows. Lights away from walls get the
   same torch without the plank and arm. Look only: the light rules are unchanged. */
const V25_TQ = { hz: 0.13, y: 0.6, drop: -0.14 }; // v.0500: drop = how much lower the whole torch hangs; v.0501: walls are taller, so torches hang higher (negative = up) // the handle's distance out from the wall and the arm's height, in squares
function v25Merge(parts) { // one shape from several (each [geometry, matrix]); keeps normals and UVs
  const T = V25.T, pos = [], nor = [], uv = [], idx = []; let base = 0;
  for (const [g0, m] of parts) {
    const g = g0; g.applyMatrix4(m);
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i)); else for (let i = 0; i < P.count; i++) idx.push(base + i);
    base += P.count; g.dispose();
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); out.setIndex(idx); out.computeBoundingSphere(); return out;
}
const V25_NOISE = `float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }`;
const V25_VIS = 'float vis = 1.0; if (uOn > 0.5) vis = texture2D(uVis, vW.xz / uDims).r; if (vis < 0.01) discard;';
function v25TorchKit() { // the shared shapes and materials, made once
  if (V25.tk) return V25.tk;
  const T = V25.T, M4 = () => new T.Matrix4(), at = (x, y, z, rx = 0, ry = 0, rz = 0) => M4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1));
  const bar = (w, h, d, m) => [new T.BoxGeometry(w, h, d), m], cyl = (r1, r2, h, m, s = 10) => [new T.CylinderGeometry(r1, r2, h, s), m];
  const HZ = V25_TQ.hz, s = 0.066, y0 = 0.755, y1 = 0.905, th = 0.011;
  // iron: the cage (8 bars, 3 rings, 4 spikes), its dish, the handle's bands
  const cage = [];
  for (const [x, z] of [[-s, -s], [s, -s], [s, s], [-s, s], [0, -s], [s, 0], [0, s], [-s, 0]]) cage.push(bar(th, y1 - y0, th, at(x, (y0 + y1) / 2, HZ + z)));
  for (const y of [0.775, 0.84, 0.9]) for (const [x, z, ry] of [[0, -s, 0], [0, s, 0], [-s, 0, Math.PI / 2], [s, 0, Math.PI / 2]]) cage.push(bar(2 * s + th, 0.012, 0.008, at(x, y, HZ + z, 0, ry)));
  for (const [x, z] of [[-s, -s], [s, -s], [s, s], [-s, s]]) { const a = Math.atan2(x, z); cage.push(bar(0.009, 0.06, 0.009, at(x * 1.18, y1 + 0.025, HZ + z * 1.18, Math.cos(a) * 0.45, 0, -Math.sin(a) * 0.45))); }
  cage.push(cyl(0.075, 0.03, 0.03, at(0, y0 - 0.006, HZ), 8));
  for (const y of [0.52, 0.715]) cage.push(cyl(0.031, 0.031, 0.024, at(0, y, HZ)));
  const arm = [bar(0.026, 0.026, HZ - 0.02, at(0, V25_TQ.y, 0.02 + (HZ - 0.02) / 2)), cyl(0.034, 0.034, 0.03, at(0, V25_TQ.y, HZ)), bar(0.07, 0.07, 0.012, at(0, V25_TQ.y, 0.032))];
  // wood: the handle (UVs moved onto a strip of bare plank) and the plank on the wall
  const hg = new T.CylinderGeometry(0.027, 0.021, 0.25, 12), hu = hg.attributes.uv; for (let i = 0; i < hu.count; i++) hu.setXY(i, 0.06 + hu.getX(i) * 0.14, 0.15 + hu.getY(i) * 0.55);
  const tex = v25Tex('assets/tiles/stone/torch3d_back.webp');
  const iron = v25Vis(new T.MeshStandardMaterial({ color: '#2c2824', roughness: 0.5, metalness: 0.6 }));
  const wood = v25Vis(new T.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
  // the logs: three crossed sticks whose cracks glow and pulse (no light needed: embers make their own)
  const logs = v25Merge([0, 1, 2].map(i => [new T.CylinderGeometry(0.014, 0.017, 0.12, 7), at(Math.cos(i * 2.1) * 0.012, 0.79 + i * 0.012, HZ + Math.sin(i * 2.1) * 0.012, 0.9, i * 2.1, 0)]));
  const U = () => ({ uTime: V25F.uTime, uLin: V25S.uLin, uVis: V25U.uVis, uDims: V25U.uDims, uOn: V25U.uOn });
  const logMat = new T.ShaderMaterial({ uniforms: U(),
    vertexShader: 'varying vec3 vP; varying vec3 vW; void main() { vP = position; vW = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime, uOn, uLin; uniform sampler2D uVis; uniform vec2 uDims; varying vec3 vP; varying vec3 vW; ${V25_NOISE}
      void main() { ${V25_VIS}
        float t = uTime + vW.x * 3.1 + vW.z * 1.7, n = vnoise(vec2(vP.x * 90.0 + vP.z * 60.0, vP.y * 70.0 - t * 0.6)), n2 = vnoise(vec2(vP.y * 140.0, vP.x * 120.0 + t));
        float g = smoothstep(0.42, 0.85, n) * (0.65 + 0.35 * sin(t * 2.7 + n2 * 6.0));
        vec3 c = mix(vec3(0.05, 0.035, 0.028), vec3(1.0, 0.32, 0.06) * 3.2, g); if (uLin < 0.5) c = min(c, vec3(1.0));
        gl_FragColor = vec4(c * vis, 1.0); }` });
  // sparks: 24 per torch, each on its own loop, rising out of the cage and drifting. v.0500 (GM: they read as lines of fire floating
  // above the torch): each spark took the same path every loop, so in motion they made fixed streams climbing far over the wall;
  // now every loop picks a new start, drift and height, and they climb about half as far
  const N = 24, sp = [], sd = [];
  for (let i = 0; i < N; i++) { const r = Math.sin(i * 91.7) * 0.5 + 0.5; sp.push(Math.sin(i * 12.9) * 0.035, 0.86, Math.cos(i * 7.3) * 0.035); sd.push(i / N + r * 0.37); }
  const sparkGeo = new T.BufferGeometry(); sparkGeo.setAttribute('position', new T.Float32BufferAttribute(sp, 3)); sparkGeo.setAttribute('aSeed', new T.Float32BufferAttribute(sd, 1));
  sparkGeo.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 1);
  const sparkMat = new T.ShaderMaterial({ uniforms: { ...U(), uH: V25F.uH }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `attribute float aSeed; uniform float uTime, uH; varying float vA; varying vec3 vW; float vY;
      void main() { vW = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float k = fract(sin(dot(vW.xz, vec2(12.9, 78.2))) * 437.5);
        float sp = 0.45 + 0.35 * fract(aSeed * 7.13), cyc = uTime * sp + aSeed + k, life = fract(cyc), n = floor(cyc);
        float h1 = fract(sin(n * 12.9898 + aSeed * 78.233) * 43758.545), h2 = fract(sin(n * 39.346 + aSeed * 11.135) * 24634.634), h3 = fract(sin(n * 73.156 + aSeed * 5.71) * 12345.678);
        vec2 st = (vec2(h1, h2) - 0.5) * 0.09, dr = vec2(h2 - 0.5, h3 - 0.25) * 0.22; float rise = 0.2 + 0.22 * h3;
        vec3 p = vec3(st.x + dr.x * life + sin(n * 3.7 + uTime * 3.1) * 0.012 * life, position.y + rise * life * (1.0 - 0.35 * life), st.y + dr.y * life);
        vY = (modelMatrix * vec4(p, 1.0)).y; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = max(1.5, 0.022 * (1.0 - life * 0.6) * projectionMatrix[1][1] * uH * 0.5 / -mv.z);
        vA = (1.0 - life) * smoothstep(0.0, 0.06, life) * step(0.35, fract(aSeed * 11.3 + n * 0.37)) * ${V25_CAP}; }`,
    fragmentShader: `uniform float uOn; uniform sampler2D uVis; uniform vec2 uDims; varying float vA; varying vec3 vW;
      void main() { ${V25_VIS} float r = length(gl_PointCoord - 0.5); if (r > 0.5 || vA < 0.01) discard;
        vec3 c = mix(vec3(1.0, 0.22, 0.04), vec3(1.0, 0.75, 0.35), vA) * 3.0 * vA * (1.0 - r * 2.0); gl_FragColor = vec4(c * vis, 1.0); }` });
  // smoke: a faint wisp curling up from the cage (normal blending: it darkens a little)
  const smokeMat = new T.ShaderMaterial({ uniforms: U(), transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; varying vec3 vW; varying float vY; void main() { vUv = uv; vW = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float S = 1.0; ' + V25_UPRIGHT('0.3', '0.62', '0.0') + ' }', // v.0500: upright
    fragmentShader: `uniform float uTime, uOn, uLin; uniform sampler2D uVis; uniform vec2 uDims; varying vec2 vUv; varying vec3 vW; varying float vY; ${V25_NOISE}
      void main() { ${V25_VIS} float t = uTime + vW.x * 2.3 + vW.z * 4.1, x = vUv.x - 0.5 + (vnoise(vec2(vUv.y * 3.0 - t * 0.5, t * 0.2)) - 0.5) * 0.5 * vUv.y;
        float n = vnoise(vec2(x * 7.0, vUv.y * 5.0 - t * 1.3)) * vnoise(vec2(x * 13.0 + 4.0, vUv.y * 9.0 - t * 1.9));
        float a = n * 1.6 * (1.0 - smoothstep(0.08 + vUv.y * 0.25, 0.14 + vUv.y * 0.35, abs(x))) * smoothstep(0.0, 0.2, vUv.y) * (1.0 - vUv.y) * 0.55;
        vec3 c = vec3(0.16, 0.15, 0.14); if (uLin > 0.5) c = pow(c, vec3(2.2)); gl_FragColor = vec4(c, a * vis * ${V25_CAP}); }` });
  return (V25.tk = { cage: v25Merge(cage), arm: v25Merge(arm), handle: v25Merge([[hg, at(0, 0.6, HZ)]]), plate: v25Merge([[new T.BoxGeometry(0.17, 0.34, 0.028), at(0, V25_TQ.y, 0.014)]]),
    logs, iron, wood, logMat, sparkGeo, sparkMat, smokeMat, quad: new T.PlaneGeometry(1, 1) });
}
function v25Torch(onWall) { // one torch, wall at z = 0 facing +z (free-standing: no plank or arm)
  const T = V25.T, k = v25TorchKit(), g = new T.Group(), add = (geo, mat, ro) => { const m = new T.Mesh(geo, mat); if (ro) { m.renderOrder = ro; m.frustumCulled = false; } g.add(m); return m; };
  add(k.cage, k.iron); add(k.handle, k.wood); add(k.logs, k.logMat);
  if (onWall) { add(k.arm, k.iron); add(k.plate, k.wood); }
  const sp = new T.Points(k.sparkGeo, k.sparkMat); sp.position.z = V25_TQ.hz; sp.renderOrder = 22; sp.frustumCulled = false; g.add(sp);
  const sm = add(k.quad, k.smokeMat, 21); sm.position.set(0, 0.97, V25_TQ.hz);
  return g;
}
function v25Flames() {
  const T = V25.T;
  if (V25.flames) { V25.scene.remove(V25.flames.grp); V25.flames.grp.traverse(o => { if (o.material && o.userData.own) o.material.dispose(); if (o.geometry && o.userData.own) o.geometry.dispose(); }); }
  const grp = new T.Group(), list = [];
  if (!V25.flameGeo) V25.flameGeo = new T.PlaneGeometry(1, 1);
  for (const e of V25.lights) {
    const L = e.src; if (L.carried || L.obj) continue;
    const x = num(L.x), z = num(L.y), g = new T.Group();
    // v.0499: a torch close to a grid line (wall torches are) hangs on that wall, facing the room; others stand free
    const fx = x - Math.round(x), fz = z - Math.round(z), ax = Math.abs(fx), az = Math.abs(fz), onWall = Math.min(ax, az) < 0.45;
    if (onWall) {
      const alongX = ax < az, nx = alongX ? (Math.sign(fx) || 1) : 0, nz = alongX ? 0 : (Math.sign(fz) || 1); // into the room
      g.position.set(alongX ? Math.round(x) : x, 0, alongX ? z : Math.round(z)); g.rotation.y = Math.atan2(nx, nz); g.userData.wall = [nx, nz]; // v.0501: the cutaway
    } else g.position.set(x, 0, z - V25_TQ.hz);
    // the 3D light moves into the cage, among the flames (look only: the rules keep the map's light spot). Sitting in front of
    // the cage, it flooded the bars; from inside, the bars stand dark against the fire and the light washes up the wall
    g.updateMatrixWorld(); e.l.position.copy(new T.Vector3(0, 0.86 - V25_TQ.drop, V25_TQ.hz * 1.15).applyMatrix4(g.matrixWorld)); V25.shadowsDirty = true;
    if (gasLit()) { gasLight(e, g, grp, onWall); continue; } // v.0599: 1603
    const tq = v25Torch(onWall); tq.scale.setScalar(1.15); tq.position.y = 0.68 * (1 - 1.15) - V25_TQ.drop; g.add(tq); // a touch bigger, so it reads from the closest camera (3 squares); v.0500: and a little lower, so its flame fits under the wall top
    const col = e.col.clone(), mx = Math.max(col.r, col.g, col.b, 0.001); col.multiplyScalar(1 / mx); // the light's hue at full strength
    // two tongues of the flame (each its own wobble) burning among the bars, so bars stand both in front of and behind the fire
    const mats = [[0, 0.98, 0, 0], [1.7, 0.7, 0.025, -0.012]].map(([sd, sz, dx, dz]) => {
      const mat = new T.ShaderMaterial({ uniforms: { uTime: V25F.uTime, uSeed: { value: e.seed + sd }, uFlick: { value: 1 }, uCol: { value: col }, uS: { value: sz }, uVis: V25U.uVis, uDims: V25U.uDims, uOn: V25U.uOn },
        vertexShader: V25_FLAME_VS, fragmentShader: V25_FLAME_FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
      const fl = new T.Mesh(V25.flameGeo, mat); fl.position.set(dx, 0.81 - V25_TQ.drop, (V25_TQ.hz + dz) * 1.15); fl.frustumCulled = false; fl.renderOrder = 20; fl.userData.own = true; g.add(fl);
      return mat; });
    if (V25L.on) { const hl = v25Halo(col, e.seed); hl.position.set(0, 0.81 - V25_TQ.drop, V25_TQ.hz * 1.15); g.add(hl); } // v.0536
    grp.add(g); for (const mat of mats) list.push({ e, mat });
  }
  V25.scene.add(grp); V25.flames = { grp, list }; V25.dirty = true;
}
/* ---------- v.0498: 🔥 glow (bloom) ----------
   Bright things glow into the dark round them: flames, torch-lit stone near a flame, anything brighter than plain white. The
   board is drawn into an off-screen picture (with the same edge smoothing), its brightest parts are picked out, blurred at half
   and quarter size and laid back over it, then turned into screen colours as before. Written here (no extra library): about
   three extra quick passes per drawn frame. ⚙️ Toggles → 🔥 2.5D torch glow switches it per device (remembered); on unless
   switched off. Off draws exactly as before. */
const V25_GLOW_KEY = 'dccvtt.glow25d';
const v25GlowWanted = () => { try { return localStorage.getItem(V25_GLOW_KEY) !== 'off'; } catch (e) { return true; } };
function v25GlowToggle() {
  const on = !v25GlowWanted(); try { localStorage.setItem(V25_GLOW_KEY, on ? 'on' : 'off'); } catch (e) {}
  toast(on ? '🔥 2.5D torch glow on (this screen)' : '🔥 2.5D torch glow off (this screen)'); V25.dirty = true;
  if (!IS_PLAYER) try { renderChrome(); } catch (e) {}
}
const V25B = { w: 0, h: 0 };
function v25GlowInit() {
  const T = V25.T, s = V25.r.getDrawingBufferSize(new T.Vector2()), W = Math.max(2, s.x), H = Math.max(2, s.y);
  const ms = [4, 4, 4, 4, 2, 0][V25A.level], li = V25L.on; // v.0534: lighter edge smoothing on slow machines
  const ex = !li && !!V25.extra; if (V25B.w === W && V25B.h === H && V25B.ms === ms && V25B.li === li && V25B.ex === ex) return; V25B.ex = ex; V25B.w = W; V25B.h = H; V25B.ms = ms; V25B.li = li;
  ['sc', 'a0', 'a1', 'b0', 'b1'].forEach(k => V25B[k] && V25B[k].dispose());
  const rt = (w, h, ms) => new T.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: T.HalfFloatType, samples: ms || 0 });
  V25B.sc = li ? new T.WebGLRenderTarget(W, H, { colorSpace: T.SRGBColorSpace, samples: ms }) : rt(W, H, ms); // v.0536: Light 3D has no glow to pick out, so half the memory per pixel will do
  if (ex) V25B.sc.depthTexture = new T.DepthTexture(W, H, T.UnsignedIntType); // v.0620: the game's Ultra look reads how far away things are (1618)
  V25B.a0 = rt(W / 2, H / 2); V25B.a1 = rt(W / 2, H / 2); V25B.b0 = rt(W / 4, H / 4); V25B.b1 = rt(W / 4, H / 4);
  if (V25B.quad) return;
  const vs = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const sm = (fs, u) => new T.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: fs, depthTest: false, depthWrite: false });
  V25B.bright = sm(`uniform sampler2D tS; uniform float uTh; varying vec2 vUv; void main() { vec3 c = texture2D(tS, vUv).rgb; float l = max(c.r, max(c.g, c.b));
    gl_FragColor = vec4(c * smoothstep(uTh, uTh + 0.8, l), 1.0); }`, { tS: { value: null }, uTh: { value: 1.0 } });
  V25B.blur = sm(`uniform sampler2D tS; uniform vec2 uD; varying vec2 vUv; void main() {
    vec3 c = texture2D(tS, vUv).rgb * 0.2270; c += (texture2D(tS, vUv + uD * 1.3846).rgb + texture2D(tS, vUv - uD * 1.3846).rgb) * 0.3162;
    c += (texture2D(tS, vUv + uD * 3.2308).rgb + texture2D(tS, vUv - uD * 3.2308).rgb) * 0.0703; gl_FragColor = vec4(c, 1.0); }`, { tS: { value: null }, uD: { value: new T.Vector2() } });
  V25B.comp = sm(`uniform sampler2D tS, tA, tB, tAO; uniform float uK, uAO; varying vec2 vUv; void main() {
    vec3 c = texture2D(tS, vUv).rgb; if (uAO > 0.0) c *= mix(1.0, texture2D(tAO, vUv).r, uAO); if (uK > 0.0) c += uK * (texture2D(tA, vUv).rgb * 0.6 + texture2D(tB, vUv).rgb * 1.1); gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`, { tS: { value: null }, tA: { value: null }, tB: { value: null }, tAO: { value: null }, uAO: { value: 0 }, uK: { value: 0.9 } });
  V25B.comp.toneMapped = true;
  V25B.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); V25B.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); V25B.quad.frustumCulled = false;
  V25B.qs = new T.Scene(); V25B.qs.add(V25B.quad);
}
function v25Pass(mat, to) { V25B.quad.material = mat; V25.r.setRenderTarget(to); V25.r.render(V25B.qs, V25B.cam); }
function v25Draw() { // the board on screen, with glow unless it's switched off on this device
  const r = V25.r;
  const glow = v25GlowWanted() && !V25L.on; // v.0534: without glow it takes the same road minus the blurs, so edges stay smooth
  V25S.uLin.value = 1;
  v25SmokeDraw();
  v25GlowInit();
  r.setRenderTarget(V25B.sc); r.render(V25.scene, V25.cam);
  const B = V25B, blur = (from, to) => { B.blur.uniforms.tS.value = from.texture; v25Pass(B.blur, to); };
  if (glow) {
    B.bright.uniforms.tS.value = B.sc.texture; v25Pass(B.bright, B.a0);
    B.blur.uniforms.uD.value.set(1 / B.a0.width, 0); blur(B.a0, B.a1); B.blur.uniforms.uD.value.set(0, 1 / B.a0.height); blur(B.a1, B.a0);
    B.blur.uniforms.uD.value.set(2 / B.a0.width, 0); blur(B.a0, B.b0); B.blur.uniforms.uD.value.set(0, 1 / B.b0.height); blur(B.b0, B.b1);
    B.blur.uniforms.uD.value.set(2 / B.b0.width, 0); blur(B.b1, B.b0); B.blur.uniforms.uD.value.set(0, 2 / B.b0.height); blur(B.b0, B.b1);
  }
  B.comp.uniforms.uAO.value = V25.extra ? V25.extra(B) : 0; B.comp.uniforms.uK.value = glow ? 0.9 : 0;
  B.comp.uniforms.tS.value = B.sc.texture; B.comp.uniforms.tA.value = B.a0.texture; B.comp.uniforms.tB.value = B.b1.texture;
  v25Pass(B.comp, null);
}
/* ---------- v.0494 (GM request): the GM's 3D chest as the loot box ----------
   The GM's Gemini sheet of one chest laid out flat (unrolled curved lid, its two half-circle ends, front, back, both sides,
   bottom), cut with tools/cut_chest3d.py into assets/tiles/stone/chest3d_*.webp, is built into a model: a box body wearing the
   front (lock), back (hinges), sides (handles) and bottom, with a half-round lid on top (the unrolled lid wrapped over it, the
   half-circles closing its ends). Every Dungeon Loot Box object on the board stands as one, about 0.6 of a square long, turned
   by its place (same map = same way round on every screen). Look only: the loot box rules (opened only in a saferoom) are
   unchanged, and players get exactly the objects they got before (playerState). */
const V25_LID = -1.9, V25_CHEST = { w: 0.62, h: 0.27, d: 0.39 };
function v25ChestModel(open) { // v.0609: open = the lid swung back (GM: "instead of chests dispearing can they just open"); userData.lid turns round the hinge
  const T = V25.T, { w, h, d } = V25_CHEST, r = d / 2, u = n => 'assets/tiles/stone/chest3d_' + n + '.webp';
  const mat = (n, side) => { const t = v25Tex(u(n)); return v25Vis(new T.MeshStandardMaterial({ map: t, roughness: 0.85, metalness: 0.1, transparent: !!side, alphaTest: side ? 0.3 : 0, side: side ? T.DoubleSide : T.FrontSide })); };
  const g = new T.Group();
  const dark = open && v25Vis(new T.MeshStandardMaterial({ color: '#1a0f07', roughness: 1 })), body = new T.Mesh(new T.BoxGeometry(w, h, d), [mat('right'), mat('left'), dark || mat('bottom'), mat('bottom'), mat('front'), mat('back')]), lid = new T.Group(); lid.position.set(0, h, -d / 2); g.userData.lid = lid; g.add(lid); const top = new T.Group(); top.position.set(0, -h, d / 2); lid.add(top); if (open) lid.rotation.x = V25_LID;
  body.position.y = h / 2; g.add(body); if (open) for (const [bw, bd, x, z] of [[w, 0.03, 0, d / 2 - 0.015], [w, 0.03, 0, 0.015 - d / 2], [0.03, d, w / 2 - 0.015, 0], [0.03, d, 0.015 - w / 2, 0]]) { const m = new T.Mesh(new T.BoxGeometry(bw, 0.05, bd), mat('bottom')); m.position.set(x, h + 0.02, z); g.add(m); } // a rim, so it reads as hollow
  // the lid: a half cylinder along the chest's length, the unrolled lid wrapped round it (front edge = bottom of the picture)
  const N = 20, P = [], UV = [], I = [];
  for (let i = 0; i <= N; i++) { const a = Math.PI * i / N, y = h + r * Math.sin(a), z = r * Math.cos(a);
    P.push(-w / 2, y, z, w / 2, y, z); UV.push(0, i / N, 1, i / N); }
  for (let i = 0; i < N; i++) { const b = i * 2; I.push(b, b + 1, b + 3, b, b + 3, b + 2); }
  const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(P, 3)); lg.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); lg.setIndex(I); lg.computeVertexNormals();
  { const m = mat('lid'); if (open) m.side = T.DoubleSide; top.add(new T.Mesh(lg, m)); }
  // its two half-circle ends (flat edge at the bottom of the picture); seen from outside, the front is on the left end's right
  [[-w / 2, 'lidL', 1], [w / 2, 'lidR', -1]].forEach(([x, n, s]) => {
    const Q = [x, h, 0], Q2 = [0.5, 0], J = [];
    for (let i = 0; i <= N; i++) { const a = Math.PI * i / N, y = r * Math.sin(a), z = r * Math.cos(a); Q.push(x, h + y, z); Q2.push(0.5 + s * z / (2 * r), y / r); }
    for (let i = 1; i <= N; i++) J.push(0, i, i + 1);
    const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute(Q, 3)); cg.setAttribute('uv', new T.Float32BufferAttribute(Q2, 2)); cg.setIndex(J); cg.computeVertexNormals();
    top.add(new T.Mesh(cg, mat(n, true)));
  });
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
/* ---------- v.0495 (GM request): crates, barrel and keg as 3D props ----------
   From the GM's sheet (tools/cut_props3d.py → assets/tiles/stone/prop3d_*.webp): a wooden crate (braced sides, plank top), an
   iron-bound crate, an upright barrel (its unrolled side wrapped round a gently bulging body, lids on both ends) and a keg lying
   on its side (bung hole up). They stand for the Wooden Crate, Iron-bound Crate, Barrel and Keg cover objects. */
function v25PropModel(name) {
  const T = V25.T, u = n => 'assets/tiles/stone/prop3d_' + n + '.webp';
  const mat = (n, cut) => { const t = v25Tex(u(n)); return v25Vis(new T.MeshStandardMaterial({ map: t, roughness: 0.85, metalness: 0.1, alphaTest: cut ? 0.3 : 0, transparent: !!cut })); };
  const g = new T.Group();
  if (name === 'Wooden Crate' || name === 'Iron-bound Crate') {
    const S = 0.6, side = mat(name === 'Wooden Crate' ? 'crate_side' : 'crate_iron'), top = name === 'Wooden Crate' ? mat('crate_top') : side;
    const m = new T.Mesh(new T.BoxGeometry(S, S, S), [side, side, top, top, side, side]); m.position.y = S / 2; g.add(m);
  } else if (/Pillar|Column/.test(name)) { // v.0496: the GM's columns and broken pillars
    const broken = /Broken/.test(name), round = /Column/.test(name), H = broken ? 0.62 : 1.0, W = 0.62, R = 0.3;
    const side = round ? mat(broken ? 'brnd_shaft' : 'rnd_shaft', broken) : mat(broken ? 'bsq_shaft' : 'sq_shaft', broken);
    if (broken) side.side = T.DoubleSide; // through the break you see the inside of the far wall
    const capT = round ? (broken ? 'brnd_core' : 'rnd_cap') : (broken ? 'bsq_core' : 'sq_cap'), cap = mat(capT, round);
    const capY = broken ? H * 0.74 : H + 0.002; // a broken one's rubble core sits just below the jagged break
    if (round) {
      const m = new T.Mesh(new T.CylinderGeometry(R, R * 1.04, H, 28, 1, true), side); m.position.y = H / 2; g.add(m);
      const c = new T.Mesh(new T.CircleGeometry(R * (broken ? 0.98 : 1), 28), cap); c.rotation.x = -Math.PI / 2; c.position.y = capY; g.add(c);
    } else {
      const m = new T.Mesh(new T.BoxGeometry(W, H, W), [side, side, broken ? null : cap, side, side, side].map(x => x || new T.MeshBasicMaterial({ visible: false })));
      m.position.y = H / 2; g.add(m);
      if (broken) { const c = new T.Mesh(new T.PlaneGeometry(W * 0.98, W * 0.98), cap); c.rotation.x = -Math.PI / 2; c.position.y = capY; g.add(c); }
    }
  } else { // a barrel (upright) or a keg (lying down): a slightly bulging round body with a lid on each end
    const keg = name === 'Keg', L = keg ? 0.62 : 0.72, R = keg ? 0.24 : 0.27, pts = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new T.Vector2(R * (0.88 + 0.12 * Math.sin(Math.PI * t)), L * t)); }
    const body = new T.Mesh(new T.LatheGeometry(pts, 28), mat(keg ? 'keg_side' : 'barrel_side'));
    const lid = mat(keg ? 'keg_end' : 'barrel_lid', true), endR = R * 0.88;
    const top = new T.Mesh(new T.CircleGeometry(endR, 28), lid); top.rotation.x = -Math.PI / 2; top.position.y = L;
    const bot = new T.Mesh(new T.CircleGeometry(endR, 28), lid); bot.rotation.x = Math.PI / 2;
    const b = new T.Group(); b.add(body, top, bot); b.position.y = -L / 2; // centred, so it can be laid down
    const holder = new T.Group(); holder.add(b);
    if (keg) { holder.rotation.z = Math.PI / 2; holder.rotation.x = Math.PI; holder.position.y = R; } else holder.position.y = L / 2;
    g.add(holder);
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
const V25_CHESTS = ['Dungeon Loot Box', 'Treasure Chest'];
const V25_PROPS = ['Wooden Crate', 'Iron-bound Crate', 'Barrel', 'Keg', 'Stone Pillar', 'Round Column', 'Broken Pillar', 'Broken Column', 'Wooden Coffin', 'Open Coffin', 'Stone Sarcophagus', 'Open Sarcophagus'];
function v25Objects() {
  const T = V25.T, list = (state.objects || []).filter(o => o && (V25_CHESTS.includes(o.name) || V25_PROPS.includes(o.name)) && !o.hidden && (typeof inScene !== 'function' || inScene(o)));
  const key = list.map(o => o.id + ':' + o.name + ':' + o.x + ',' + o.y + ',' + o.turn + ',' + o.look + ',' + o.look2 + (o.open ? ',open' : '')).join(';') + '|' + (V25.elevKey || ''); if (key === V25.objKey) return; V25.objKey = key;
  if (V25.objs) { V25.scene.remove(V25.objs); V25.objs.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); }
  const grp = new T.Group();
  for (const o of list) {
    const m = V25_CHESTS.includes(o.name) ? v25ChestModel(o.open) : V25_COFFIN_OBJ[o.name] ? v25CoffinModel(o.name) : v25PropModel(o.name, o), [dw, dh] = objDims(o), cx = num(o.x) + dw / 2, cy = num(o.y) + dh / 2;
    if (!o.flat) m.add(V25_CHESTS.includes(o.name) ? v25Blob(0.95, 0.7) : v25Blob(num(o.fw, 1) - 0.05, num(o.fh, 1) - 0.05)); // v.0497: a soft contact shadow so it sits on the floor
    m.position.set(cx, v25LiftAt(cx, cy), cy); m.rotation.y = objTurnOf(o) * Math.PI / 2; // v.0541: laid out by the generator, else by its id
    const st = v25FurnPlace(o, list); if (st) { m.rotation.y = st.turn; m.position.x += st.dx; m.position.z += st.dz; } // v.0540: furniture stands against its wall, chairs face their table
    if (o.open && Date.now() - num(o.openAt) < 700 && m.userData.lid) { const lid = m.userData.lid, t0 = performance.now(); lid.rotation.x = 0; V25PM.live.push({ g: m, mats: [], fns: [() => { const k = Math.min(1, (performance.now() - t0) / 420); lid.rotation.x = V25_LID * (1 - (1 - k) ** 3); if (k < 1) V25.dirty = true; }] }); } // just opened: the lid swings up
    grp.add(m);
  }
  V25.scene.add(grp); V25.objs = grp; V25.shadowsDirty = true; V25.dirty = true;
}
// ----- tokens: standing miniatures -----
function v25Card(t, url) { // a round portrait with a friend/foe ring, as a canvas
  const T = V25.T, c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const ring = t.kind === 'crawler' ? '#3b82f6' : t.kind === 'mob' ? '#ef4444' : '#a3a3a3';
  const paint = img => {
    g.clearRect(0, 0, 256, 256); g.save(); g.beginPath(); g.arc(128, 128, 118, 0, Math.PI * 2); g.clip();
    if (img) g.drawImage(img, 0, 0, 256, 256); else { g.fillStyle = t.color || '#475569'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#fff'; g.font = 'bold 90px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(initials(t.name || '?'), 128, 136); }
    g.restore(); g.lineWidth = 14; g.strokeStyle = ring; g.beginPath(); g.arc(128, 128, 118, 0, Math.PI * 2); g.stroke();
    tex.needsUpdate = true; V25.dirty = true;
  };
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  if (url) { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => paint(im); im.onerror = () => paint(null); im.src = url; } else paint(null);
  return tex;
}
/* ---------- v.0486 (GM request): the GM's base art on the miniatures' bases ----------
   The GM made a Gemini sheet of four round bases with matching rims (carved stone, iron-bound wood, ancient runes, iron grate),
   cut with tools/cut_base3d.py into assets/tiles/stone/base3d_*_{top,rim}.webp: the disc goes on top of the base, the rim
   strip wraps its side (repeated round it). Which base (Claude's pick, easy to swap in V25_BASE_OF): crawlers carved stone,
   ordinary Mobs iron grate, Bosses ancient runes, anything else iron-bound wood. The blue/red friend-or-foe colour stays, as a
   glow ring on the floor round the base, so the art doesn't hide who's who. */
const V25_BASE_OF = t => t.kind === 'crawler' ? 'stone' : t.kind === 'mob' ? (typeof isBoss === 'function' && isBoss(t) ? 'runes' : 'grate') : 'wood';
/* v.0599 (GM: "is it time to lose the token bases i wonder"): the game has no bases, everybody stands on the ground inside a thin friend-or-foe ring. The table keeps them. To bring them back in the game: V25_BASES = true. */
const V25_BASES = !GAME, V25_FOOT = V25_BASES ? 0.1 : 0.012; // how high feet stand over the floor
function v25BaseMats(t) {
  const T = V25.T, k = V25_BASE_OF(t), c = V25.baseMats || (V25.baseMats = {}); if (c[k]) return c[k];
  const top = v25Tex('assets/tiles/stone/base3d_' + k + '_top.webp'), rim = v25Tex('assets/tiles/stone/base3d_' + k + '_rim.webp', [6, 1]);
  const side = v25Vis(new T.MeshStandardMaterial({ map: rim, roughness: 0.7, metalness: 0.15 }), { plain: true }); // v.0497: no self-glow
  const cap = v25Vis(new T.MeshStandardMaterial({ map: top, roughness: 0.7, metalness: 0.15 }), { plain: true });
  return (c[k] = [side, cap, side]); // CylinderGeometry: side, top, bottom
}
/* ---------- v.0487 (GM request: "model Cody", a first test of real figures) ----------
   A crawler with a character sheet (front, side and back views cut with tools/cut_figure.py into assets/figures/NAME/, listed
   in assets/figures/manifest.json) stands on its base as a full-height painted figure instead of the round portrait card,
   like a cardboard miniature that turns: the view shown depends on where the camera is compared with the way the figure
   faces (front when you're in front of it, back from behind, the side profile from either side, mirrored for the other side).
   Facing is look only and local to each screen: a figure faces the way it last moved, and starts out facing south (toward the
   usual camera). v.0538 (GM request: "lose the red life effect on the models, leave that for the side menus"): no red Health tint on
   3D figures or portrait cards any more; Health is read in the side menus. A hit still flashes the figure red for a moment (1580).
   Without a sheet, the card stays. A fully modelled 3D figure (.glb) can replace this later. Cody has the GM's 8-direction sheet. */
const v25TokDispose = o => { if (o.body) o.body.m.skeleton.dispose(); /* v.0550: shape and picture are shared */ else if (o.figs) Object.values(o.figs).forEach(x => x.dispose()); else o.sp.material.map.dispose(); o.sp.material.dispose(); };
const o0face = t => (V25.faces || (V25.faces = {}))[t.id]; // a rebuilt token (Health changed) keeps facing the same way
const V25_FIG_H = 1.05; // figure height in squares (a crawler's base is about 0.8 across)
/* v.0506 (GM: "i will do this sprite mechanic for all mobs eventually"): Mobs and Bosses can stand as figures too. A Mob uses the
   folder named after its type, lower case with dashes ("The Bar Render" → assets/figures/the-bar-render/), so every Mob of that
   type shares it and a new Mob sheet needs only cutting and a manifest entry, no code. Swarms keep their cloud of small tokens. */
const v25FigSlug = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function v25FigOf(t) {
  if (!V25.figs) return null;
  if (GAME && t.kind === 'mob' && (GAME_MOBS[t.name] || {}).as) return v25FigOf({ kind: 'mob', name: GAME_MOBS[t.name].as }); // v.0613: a mini boss is a bigger one of its kind
  if (GAME && t.kind === 'pet') return v25FigOf({ kind: 'mob', name: t.fig }); // v.0622: a minion wears the figure of what it was
  if (t.kind === 'mob') { if (num(t.swarm, 1) > 1) return null; const a = v25FigSlug(typeof mobTypeOf === 'function' ? mobTypeOf(t) : t.name), b = v25FigSlug(t.name); return V25.figs[a] ? a : V25.figs[b] ? b : null; }
  if (t.kind !== 'crawler') return null; const n = String(t.name || '').toLowerCase();
  return V25.figs[n] ? n : V25.figs[n.split(/\s+/)[0]] ? n.split(/\s+/)[0] : null;
}
if (!window.__v25FigLoad) window.__v25FigLoad = fetch('assets/figures/manifest.json').then(r => r.ok ? r.json() : {}).catch(() => ({})).then(m => { V25.figs = m || {}; V25.dirty = true; });
function v25FigTex(t, name, view) { // a canvas with the view drawn on it
  const A = V25.figs[name] && V25.figs[name].anim;
  if (A && A.w && A.w[view]) return v25FigAnimTex(t, name, view, A);
  // one fixed canvas size for every view (the graphics card can't resize a picture once it has it): the view is drawn
  // centred, feet on the bottom edge, scaled down only if wider than the canvas
  /* ---------- v.0522 (GM: Mob figures, the Canidna is a dog) ----------
     A manifest entry's "h" is the figure's height as a share of a crawler's (default 1), so a dog-sized animal isn't drawn as
     tall as a person. The view is drawn that much lower on a wider canvas (a side-on animal is long), so every view of the
     same figure keeps the same height. The top-down view lies on the base and is unchanged. */
  const fh = view === 'top' ? 1 : Math.min(1, Math.max(0.2, num(V25.figs[name] && V25.figs[name].h, 1)));
  const T = V25.T, c = document.createElement('canvas'); c.width = view === 'top' ? 1856 : fh < 1 ? 1024 : 448; c.height = 640; // top-down views can be wide (spread wings)
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.aspect = c.width / c.height;
  const im = new Image(); im.onload = () => {
    const g = c.getContext('2d'), k = Math.min(c.height * fh / im.height, c.width / im.width), w = im.width * k, h = im.height * k;
    g.clearRect(0, 0, c.width, c.height); g.drawImage(im, (c.width - w) / 2, c.height - h, w, h);
    tex.needsUpdate = true; V25.dirty = true;
  };
  im.src = `assets/figures/${name}/${view}.webp`; return tex;
}
// v.0487 (GM sent an 8-direction sprite sheet: "this may work better"): a sheet with eight views (s, se, e, ne, n, nw, w, sw:
// the figure facing that way as seen from the south) picks the one nearest to how the figure looks from where the camera is;
// a three-view sheet (front, side, back) still works, the side mirrored for the other side.
const V25_DIR8 = { e: 0, se: 1, s: 2, sw: 3, w: 4, nw: 5, n: 6, ne: 7 }; // 45° steps, angles as Math.atan2(z, x)
/* ---------- v.0488 (GM request: animated figures from Gemini GIFs) ----------
   A figure whose manifest entry has "anim" (tools/cut_figure_gif.py: every frame of a direction side by side in one strip)
   plays that loop instead of the still: the picture holds the whole strip and the figure shows one frame-wide window of it,
   stepping on every frame time (Cody: 30 frames of 100 ms, an idle loop). Each figure starts at its own point in the loop so a
   party doesn't breathe in step. Look only. */
function v25FigAnimTex(t, name, view, A) {
  const T = V25.T, c = document.createElement('canvas'), fw = A.w[view]; c.width = fw * A.frames; c.height = A.h; // fixed size: see v25FigTex
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.aspect = fw / A.h; tex.repeat.set(1 / A.frames, 1);
  tex.userData.anim = A; tex.magFilter = T.NearestFilter; // pixel-art sprites stay crisp when drawn larger than they are
  const im = new Image(); im.onload = () => {
    const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    tex.needsUpdate = true; V25.dirty = true;
  };
  im.src = `assets/figures/${name}/anim_${view}.webp`; return tex;
}
function v25FigView(o, p) { // which view the camera should see, and whether it is mirrored
  const cam = V25.cam.position, vc = Math.atan2(cam.z - p.z, cam.x - p.x), face = o.face == null ? Math.PI / 2 : o.face;
  if (o.figs.s) { // eight directions: the facing as it looks from the camera, as if the camera stood to the south
    const seen = face - vc + Math.PI / 2, i = ((Math.round(seen / (Math.PI / 4)) % 8) + 8) % 8;
    // v.0490: looking nearly straight down (within ~25°) shows the top-down view, turned to the way the figure faces
    const up = cam.y - 0.5, flat = Math.hypot(cam.x - p.x, cam.z - p.z);
    if (o.figs.top && up / Math.hypot(up, flat) > 0.9) return ['top', false, Math.PI / 2 - seen];
    return [Object.keys(V25_DIR8).find(k => V25_DIR8[k] === i), false];
  }
  let rel = vc - face; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
  const a = Math.abs(rel); return a < Math.PI / 4 ? ['front', false] : a > Math.PI * 3 / 4 ? ['back', false] : ['side', rel > 0];
}
/* ---------- v.0497 (GM request: lighting pass) ----------
   Figures were sprites: flat pictures the graphics card always draws at full brightness, so a crawler in a pitch-dark corridor
   looked as bright as one beside a torch, which made them look pasted on. Now each is a panel standing on its base:
   • it turns round to face the camera (and leans back a little when the camera is high, so it isn't squashed); a top-down
     view lies flat on the base, turned the way the figure faces; portrait cards (no figure sheet) still face the camera fully
   • its colour is the light where it stands: the map's own light plus every torch or light that reaches it, warm in torch
     colour and fading with distance, and never through a wall or closed door (the same sight lines the light rules use).
     It follows the flicker. A floor keeps every token readable: players' screens never drop below about 40%, the GM's
     about half, so nobody loses track of a piece in the dark. Look only: the light rules are unchanged. */
function v25TokTurn(o, p, dt) {
  if (o.body) return v25BodyPose(o, p, dt); // v.0550: a real 3D body turns itself
  const c = V25.cam.position, sp = o.sp;
  if (o.top) { sp.rotation.set(0, Math.PI / 2 - (o.face == null ? Math.PI / 2 : o.face), 0); return; }
  if (!o.figs) { sp.quaternion.copy(V25.cam.quaternion); return; }
  const dx = c.x - p.x, dz = c.z - p.z, tilt = Math.min(0.6, Math.max(0, Math.atan2(c.y - 0.5, Math.hypot(dx, dz)) * 0.5));
  sp.rotation.set(-tilt, Math.atan2(dx, dz), 0, 'YXZ');
}
function v25TokLight(o, p) {
  const key = Math.round(p.x * 4) + ',' + Math.round(p.z * 4) + '|' + V25.lightKey + '|' + V25.wallKey;
  if (o.litKey !== key) { // which lights reach this spot, and how much (worked out again only when something changes)
    o.litKey = key; o.lit = []; let walls = null;
    for (const e of V25.lights) {
      const L = e.src, R = e.l.distance, d = Math.hypot(num(L.x) - p.x, num(L.y) - p.z); if (d >= R) continue;
      if (!L.carried) { walls = walls || sightWalls(); if (!clearSight(num(L.x), num(L.y), p.x, p.z, walls)) continue; }
      o.lit.push([e, Math.pow(1 - d / R, 1.6) * (L.obj ? 0.4 : 1)]);
    }
  }
  const lv = V25.amb.intensity + V25.hemi.intensity * 0.7; let r = lv, g = lv, b = lv;
  for (const [e, f] of o.lit) { const k = f * e.l.intensity / 3.2 * 1.5; r += e.col.r * k; g += e.col.g * k; b += e.col.b * k; }
  const lo = IS_PLAYER ? 0.4 : 0.55, m = Math.max(r, g, b); if (m < lo) { r += lo - m; g += lo - m; b += lo - m; }
  o.sp.material.color.setRGB(Math.min(r, 1.4), Math.min(g, 1.4), Math.min(b, 1.4));
}
function v25Tokens(dt) {
  const T = V25.T, seen = new Set();
  for (const t of state.tokens || []) {
    if (!inScene(t) || shownDead(t)) continue; seen.add(t.id); // v.0551: a Mob stays until the hit that killed it has landed on this screen
    const sz = Math.max(1, num(t.size, 1)), url = (typeof artFor === 'function' && artFor(t)) || '';
    const fig = v25FigOf(t), bod = v25BodyOf(t); // v.0550: a 3D body (1594) goes before the painted figure
    const look = [url.length, url.slice(-40), t.kind, sz, fig || '', bod || ''].join('|'); // v.0538: Health isn't painted on any more, so a hit no longer redraws the picture
    let o = V25.toks.get(t.id);
    if (o && o.look !== look) { V25.scene.remove(o.g); v25TokDispose(o); V25.toks.delete(t.id); o = null; }
    if (!o) {
      const g = new T.Group();
      const base = new T.Mesh(new T.CylinderGeometry(0.4 * sz, 0.42 * sz, 0.1, 40), v25BaseMats(t));
      base.position.y = 0.05; base.receiveShadow = true; if (V25_BASES) g.add(base); else { if (!V25.gPick) { V25.gPick = new T.CircleGeometry(1, 24).rotateX(-Math.PI / 2); V25.mPick = new T.MeshBasicMaterial({ visible: false }); } const pick = new T.Mesh(V25.gPick, V25.mPick); pick.scale.setScalar(0.44 * sz); pick.position.y = 0.02; g.add(pick); } /* v.0601: no base to see, but the ground inside the ring still counts as clicking them (1579 asks the first piece) */ // no shadow: a gliding token would mean new shadows every frame
      // friend/foe stays at a glance (blue crawlers, red Mobs, as on the 2D board): a coloured glow ring on the floor round the base
      const ring = new T.Mesh(new T.RingGeometry((V25_BASES ? 0.42 : 0.4) * sz, (V25_BASES ? 0.5 : 0.44) * sz, 48), new T.MeshBasicMaterial({ color: t.kind === 'crawler' ? '#3b82f6' : t.kind === 'mob' ? '#ef4444' : t.kind === 'pet' ? '#2dd4bf' : '#a3a3a3', transparent: true, opacity: 0.75, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.012; g.add(ring);
      // v.0490: the still sheet is drawn on a canvas wide enough for its widest view (the top-down view is about square)
      const body = bod ? v25BodyMake(bod, sz, t) : null, figs = bod ? {} : fig ? Object.fromEntries((V25.figs[fig].views || ['front', 'side', 'back']).map(v => [v, v25FigTex(t, fig, v)])) : null;
      // v.0497: the figure is a panel standing on the base (was a sprite, which no light can touch); its colour is the light
      // where it stands (v25TokLight), so a torch warms it and a dark corridor darkens it
      if (!V25.gStand) { V25.gStand = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0); V25.gFlat = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); }
      const sp = body ? body.m : new T.Mesh(V25.gStand, new T.MeshBasicMaterial({ map: figs ? (figs.s || figs.front) : v25Card(t, url), transparent: true, alphaTest: 0.05, side: T.DoubleSide }));
      if (!body) { sp.scale.set(0.82 * sz, 0.82 * sz, 1); sp.position.y = figs ? V25_FOOT : V25_FOOT - 0.02; } g.add(sp);
      g.add(v25Blob(1.3 * sz, 1.3 * sz, 0.004)); // v.0497: soft contact shadow round the base, so it sits on the floor
      const feet = v25Blob(0.42 * sz, 0.42 * sz, V25_FOOT + 0.002); g.add(feet); // and a small one on the base under the feet
      g.position.set(num(t.x) + sz / 2, v25LiftTok(num(t.x) + sz / 2, num(t.y) + sz / 2, sz), num(t.y) + sz / 2); V25.scene.add(g);
      // v.0522: figH = the figure's height share (manifest "h"), so damage numbers and spell effects find a low animal's head
      o = { g, sp, feet, look, figs, body, bodyName: bod, face: o0face(t), figH: fig && !bod ? Math.min(1, Math.max(0.2, num(V25.figs[fig].h, 1))) : body && body.beast ? BEASTS[body.beast].high : 1 }; if (GAME && t.kind === 'mob') { o.big = num((GAME_MOBS[t.name] || {}).big, 1); o.figH *= o.big; } V25.toks.set(t.id, o); V25.dirty = true;
    }
    const op = t.hidden ? 0.45 : t.kind === 'pet' ? 0.86 : 1; if (o.sp.material.opacity !== op) { o.sp.material.opacity = op; if (o.body) o.sp.material.forceSinglePass = op === 1; V25.dirty = true; } // hidden from players: the GM sees a ghost (players never get it)
    // v.0570: a longer move walks its route in 3D too (as v.0468 on the 2D board); it used to glide in a straight line through walls, and now props
    if (o.at !== t.x + ',' + t.y) { const was = o.at && o.at.split(',').map(Number); o.at = t.x + ',' + t.y; if (o.way) o.way.push({ x: num(t.x), y: num(t.y) }); else if (was && Math.max(Math.abs(was[0] - t.x), Math.abs(was[1] - t.y)) > 1) { let r = null; try { r = findPath(t, { x: was[0], y: was[1] }, { x: t.x, y: t.y }); } catch (e) {} if (r && r.path && r.path.length > 2 && r.path.length <= 30) { o.way = r.path.slice(1); o.pace = GAME ? 1000 / GAME_SQ_MS : Math.max(9, o.way.length / 1.3); } } }
    while (o.way && Math.hypot(o.way[0].x + sz / 2 - o.g.position.x, o.way[0].y + sz / 2 - o.g.position.z) < (GAME ? 0.2 : 0.12)) { o.way.shift(); if (!o.way.length) o.way = null; }
    const to = o.way ? o.way[0] : t, tx = num(to.x) + sz / 2, up = o.big || 1, tz = num(to.y) + sz / 2, p = o.g.position, d = Math.hypot(tx - p.x, tz - p.z);
    if (d > 0.001) { const step = Math.min(d, GAME && t.kind !== 'item' ? 1000 / GAME_SQ_MS * Math.max(1, o.way ? o.way.length / 8 : d / 2.4) * dt : o.way ? Math.max(o.pace, o.way.length * 1.5) * dt : Math.max(d * 10 * dt, 6 * dt)); o.face = Math.atan2(tz - p.z, tx - p.x); p.x += (tx - p.x) / d * step; p.z += (tz - p.z) / d * step; V25.dirty = true; }
    { const ly = v25LiftTok(p.x, p.z, sz); if (p.y !== ly) { p.y += (ly - p.y) * Math.min(1, dt * 14); if (Math.abs(ly - p.y) < 0.003) p.y = ly; V25.dirty = true; } } // v.0513: steps up and down ledges
    if (o.body) V25.faces[t.id] = o.face;
    else if (o.figs) { // v.0487: turn the figure to the view the camera should see
      const [v, flip] = v25FigView(o, p), tex = o.figs[v], top = v === 'top', w = V25_FIG_H * sz * up * (tex.aspect || 0.55) * (flip ? -1 : 1), key = v + flip + tex.aspect;
      if (o.view !== key) {
        o.view = key; o.top = top; o.sp.material.map = tex; o.sp.material.needsUpdate = true; o.feet.visible = !top; V25.dirty = true;
        // lying on the base, seen from above; v.0492 (GM: comically big): about the size of the base, kept low
        if (top) { o.sp.geometry = V25.gFlat; o.sp.position.y = V25_FOOT + 0.015; o.sp.scale.set(0.58 * sz * up * tex.aspect, 1, 0.58 * sz * up); }
        else { o.sp.geometry = V25.gStand; o.sp.position.y = V25_FOOT; o.sp.scale.set(w, V25_FIG_H * sz * up, 1); }
      }
      V25.faces[t.id] = o.face;
      const A = tex.userData.anim; if (A) { // v.0488: step through the loop
        if (o.seed == null) o.seed = Math.random() * A.frames * A.ms;
        const f = Math.floor((performance.now() + o.seed) / A.ms) % A.frames;
        if (tex.offset.x !== f / A.frames) { tex.offset.x = f / A.frames; V25.dirty = true; }
      }
    }
    v25TokLight(o, p); if (t.kind === 'pet') { const c = o.sp.material.color; c.setRGB(c.r * .5, Math.max(.5, c.g * 1.12), Math.max(.46, c.b * 1.05)); } /* v.0622: minions have a cold green glow */ v25TokTurn(o, p, dt);
  }
  for (const [id, o] of V25.toks) if (!seen.has(id)) { V25.dirty = true; V25.toks.delete(id); if (o.body && o.body.beast && beastFalls(id, o)) continue; V25.scene.remove(o.g); v25TokDispose(o); }
}
// ----- the loop -----
let v25Last = 0, v25SyncAt = 0;
function v25Frame(now) {
  if (!V25.on) return; v25Auto(now); v25LightSync();
  const dt = Math.min(0.1, (now - (v25Last || now)) / 1000); v25Last = now;
  if (now - v25SyncAt > 120) { v25SyncAt = now; // the slower-changing parts, a few times a second
    try { v25Floor(); v25Rock(); v25Walls(); v25Fog(); v25Smoke(); v25Mist(); v25Lights(); v25LightMap(); v25Objects(); } catch (e) { console.warn('2.5D sync', e); } }
  try { v25Tokens(dt); v25PlayFrame(now); } catch (e) { console.warn('2.5D tokens', e); } // v.0503: selecting and moving (1579)
  v25LightTick(dt, now);
  if (!V25.fitted && num(state.map.cols)) v25Fit();
  for (const o of V25.lights) { // flicker: a few slow waves, no strobing
    const s = o.seed, t = now / 1000; o.l.intensity = o.base * (o.fx === 'flicker' ? 0.82 + 0.1 * Math.sin(t * 7.3 + s) + 0.06 * Math.sin(t * 13.1 + s * 2) + 0.04 * Math.sin(t * 23.7 + s * 3) : 1);
  }
  // v.0476: draw every frame only while something moves (camera, a gliding token, a change in the game); when everything is
  // still, about 15 times a second is enough for the torch flicker, which leaves the graphics card free for other windows
  V25.ctl.update();
  if (V25.smokeLive) V25S.uTime.value = now / 1000; // v.0479: the smoke drifts, so it draws ~30 times a second when nothing else moves
  // v.0498: flames follow their light's flicker and lick upward, so with flames on the board it also draws ~30 times a second
  const flames = V25.flames ? V25.flames.list : [];
  if (flames.length) { V25F.uTime.value = now / 1000; for (const f of flames) f.mat.uniforms.uFlick.value = 0.55 + 0.45 * f.e.l.intensity / (f.e.base * 0.82); }
  if (!V25.dirty && !V25.shadowsDirty && now - (V25.drawAt || 0) < (V25.smokeLive || flames.length ? (V25L.on ? (V25A.level > 3 ? 66 : 50) : 33) : 66)) return; // v.0534: calmer when idle on slow machines
  V25.dirty = false; V25.drawAt = now; v25CutHaze(); // v.0501
  if (V25.shadowsDirty) { V25.r.shadowMap.needsUpdate = true; for (const e of V25.lights) e.l.shadow.needsUpdate = true; /* v.0641: in the game a lamp only draws its shadows when asked (1618) */ V25.shadowsDirty = false; }
  v25Draw();
}
async function v25Set(on) {
  if (on === V25.on) return;
  if (on) {
    try { await v25Load(); } catch (e) { v25Fail('files', e); return; }
    if (!V25.r) { v25Build(); if (V25.failed) return; } // v.0611 (v.0612: only a browser that refuses 3D counts, never another mistake while building)
    V25.on = true; V25.el.hidden = false; document.body.classList.add('view25d'); v25Size(); V25.r.setAnimationLoop(v25Frame); v25Gpu();
    if (V25A.soft && !V25A.told && (!IS_PLAYER || IS_DECK)) { V25A.told = 1; toast('⚠ This browser isn\'t using a graphics chip, so 3D will be slow. Turn on "Use graphics acceleration when available" in the browser\'s System settings, then restart it.'); }
  } else {
    V25.on = false; if (V25.r) V25.r.setAnimationLoop(null); if (V25.el) V25.el.hidden = true; document.body.classList.remove('view25d');
    try { renderBoard(); } catch (e) {}
  }
}
function v25Toggle() {
  const on = !v25Wanted(); try { localStorage.setItem(V25_KEY, on ? 'on' : 'off'); } catch (e) {}
  if (on && v25Editing()) { toast('🧊 3D board on this screen: it comes back when ✏️ Edit goes live (Edit uses the 2D board)'); if (!IS_PLAYER) try { renderChrome(); } catch (e) {} return; } // v.0512
  v25Set(on); toast(on ? '🧊 3D board on this screen · Shift+D goes back to 2D' : '🧊 2D board on this screen · Shift+D for 3D');
  if (!IS_PLAYER) try { renderChrome(); } catch (e) {}
}
document.addEventListener('keydown', e => {
  if (!(e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === 'D' || e.key === 'd'))) return;
  const t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
  e.preventDefault(); v25Toggle();
});
setTimeout(v25Follow, 800); // v.0512: 3D unless this device switched it off (or the GM is editing)
document.head.insertAdjacentHTML('beforeend', `<style>
  #board25d { position: absolute; inset: 0; z-index: 6; background: #05070b }
  #board25d canvas { display: block; touch-action: none }
  #board25d .b25Note { position: absolute; left: 50%; top: 8px; transform: translateX(-50%); padding: 4px 10px; border-radius: 8px; pointer-events: none;
    background: rgba(5,8,14,.75); border: 1px solid rgba(34,211,238,.35); color: #cbd5e1; font: 12px var(--ui2, sans-serif) }
  body.view25d #board { visibility: hidden } /* the 2D board stops painting while the 3D view is up */
</style>`);

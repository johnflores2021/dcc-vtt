/* ---------- v.0475 (GM request): 🧊 the 2.5D board, first test ----------
   A 3D view of the same live board, drawn by the graphics card (Three.js, assets/vendor/three, MIT licence). It reads the same
   state the 2D board does, so nothing about the rules changes; it is a second way of drawing what's there:
   • the floor is the map picture; on generated maps the solid rock between rooms is raised as blocks (the generator is re-run
     from the map's seed to know which squares are rock; same seed = same map); other maps raise their wall lines
   • closed doors stand in their doorways as wooden panels; open and smashed doors leave the way clear
   • tokens are standing miniatures (their portrait on a blue or red base) and glide to where they move
   • torches and other lights are real flickering lights that throw shadows off the walls, in the map's own darkness
   • players' screens (TV, decks) keep the fog: squares nobody has explored are solid black, so nothing leaks
   Test only: it's a view, not a play surface (drag to turn, right-drag to slide, wheel to zoom). Shift+D, or ⚙️ Toggles →
   🧊 2.5D board on the GM screen, switches the screen you're on between 2D and 2.5D (remembered per device). Phones stay 2D
   unless switched. Every action still happens on the 2D board. */
const V25_KEY = 'dccvtt.view25d';
const V25 = { on: false, loading: null, T: null, OC: null, el: null, r: null, scene: null, cam: null, ctl: null, raf: 0,
  floor: null, floorSrc: null, rock: null, rockKey: '', walls: null, wallKey: '', fogMesh: null, fogKey: '', toks: new Map(), lights: [], lightKey: '',
  amb: null, hemi: null, tex: {}, ro: null, fitted: false };
const V25_H = 1.0; // wall / rock height in squares
const v25Wanted = () => { try { return localStorage.getItem(V25_KEY) === 'on'; } catch (e) { return false; } };
function v25Load() {
  if (!V25.loading) V25.loading = Promise.all([import('./assets/vendor/three/three.module.min.js'), import('./assets/vendor/three/OrbitControls.js')])
    .then(([T, oc]) => { V25.T = T; V25.OC = oc.OrbitControls; });
  return V25.loading;
}
function v25Tex(url, rep) { // cached textures
  const T = V25.T, k = url + '|' + (rep || ''); if (V25.tex[k]) return V25.tex[k];
  const t = new T.TextureLoader().load(url, () => { V25.dirty = true; }); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return (V25.tex[k] = t);
}
function v25Build() {
  const T = V25.T, wrapEl = $('#wrap');
  V25.el = document.createElement('div'); V25.el.id = 'board25d';
  V25.el.innerHTML = '<div class="b25Note">🧊 2.5D test view · drag to turn, right-drag to slide, wheel to zoom · <b>Shift+D</b> back to 2D</div>';
  wrapEl.appendChild(V25.el);
  const r = V25.r = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  // v.0476 (GM: 30-45 fps in 2.5D): shadows are worked out once and again only when walls, doors, rock or lights change (a torch's
  // flicker only changes its brightness, not its shadows; each shadow-throwing torch redrew the whole scene 6 times every frame);
  // and the picture is drawn at the screen's normal resolution (1.5x on sharp screens cost over twice the pixels)
  r.setPixelRatio(1); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false;
  r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
  V25.el.prepend(r.domElement);
  V25.scene = new T.Scene(); V25.scene.background = new T.Color('#05070b');
  V25.cam = new T.PerspectiveCamera(38, 1, 0.1, 400);
  V25.ctl = new V25.OC(V25.cam, r.domElement); V25.ctl.enableDamping = true; V25.ctl.dampingFactor = 0.12;
  V25.ctl.addEventListener('change', () => { V25.dirty = true; }); // the camera moved: draw
  V25.ctl.maxPolarAngle = 1.25; V25.ctl.minDistance = 3; V25.ctl.maxDistance = 120; V25.ctl.screenSpacePanning = false;
  V25.amb = new T.AmbientLight('#8fa3c7', 0.3); V25.scene.add(V25.amb);
  V25.hemi = new T.HemisphereLight('#b8c7e6', '#1a1410', 0.25); V25.scene.add(V25.hemi);
  V25.ro = new ResizeObserver(() => v25Size()); V25.ro.observe(wrapEl);
  v25Size();
}
function v25Size() {
  if (!V25.r) return; const w = $('#wrap'), W = Math.max(1, w.clientWidth), H = Math.max(1, w.clientHeight);
  V25.r.setSize(W, H, false); V25.r.domElement.style.width = W + 'px'; V25.r.domElement.style.height = H + 'px';
  V25.cam.aspect = W / H; V25.cam.updateProjectionMatrix(); V25.dirty = true;
}
function v25Fit() { // a tilted view of the whole map
  const m = state.map, cx = num(m.cols) / 2, cz = num(m.rows) / 2, span = Math.max(num(m.cols), num(m.rows) * 1.4);
  V25.ctl.target.set(cx, 0, cz); V25.cam.position.set(cx, span * 0.85, cz + span * 0.75); V25.ctl.update(); V25.fitted = true;
}
// ----- the floor: the map picture -----
function v25Floor() {
  const T = V25.T, m = state.map, cols = num(m.cols, 30), rows = num(m.rows, 20), src = mapImage || '', key = src.length + '|' + src.slice(-64) + '|' + cols + 'x' + rows;
  if (V25.floor && V25.floorSrc === key) return; V25.floorSrc = key; V25.dirty = true;
  if (V25.floor) { V25.scene.remove(V25.floor); V25.floor.geometry.dispose(); V25.floor.material.dispose(); }
  const mat = new T.MeshStandardMaterial({ color: src ? '#ffffff' : '#2a2a30', roughness: 0.95, metalness: 0 });
  if (src) { const t = new T.TextureLoader().load(src, () => { V25.dirty = true; }); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; mat.map = t; }
  // a picture that covers more than the grid (offset maps) is placed by its own size and offset
  const cell = num(m.cell, 50), pw = num(m.width) > 0 ? num(m.width) / cell : cols, ph = num(m.height) > 0 ? num(m.height) / cell : rows;
  const g = new T.PlaneGeometry(src ? pw : cols, src ? ph : rows); g.rotateX(-Math.PI / 2);
  const f = new T.Mesh(g, mat); f.receiveShadow = true;
  f.position.set((src ? pw : cols) / 2 - (src ? num(m.offX) / cell : 0), 0, (src ? ph : rows) / 2 - (src ? num(m.offY) / cell : 0));
  V25.scene.add(f); V25.floor = f;
}
// ----- solid rock (generated maps) -----
const v25GenKey = g => g ? [g.seed, g.w, g.h, g.rooms, g.roomMax, g.shapes, g.hallW, g.loops, g.layout, g.theme, g.doors, g.features].join('|') : '';
function v25RockCells() {
  const g = state.map.gen; if (!g || typeof genLayout !== 'function') return null;
  try { const L = genLayout({ ...g }); if (!L || !L.cell || L.cols !== num(state.map.cols) || L.rows !== num(state.map.rows)) return null;
    const out = []; for (let y = 0; y < L.rows; y++) for (let x = 0; x < L.cols; x++) if (!L.cell[y * L.cols + x]) out.push([x, y]); return out; }
  catch (e) { console.warn('2.5D rock', e); return null; }
}
function v25Rock() {
  const T = V25.T, key = v25GenKey(state.map.gen) + '|' + state.map.cols + 'x' + state.map.rows;
  if (key === V25.rockKey) return; V25.rockKey = key;
  if (V25.rock) { V25.scene.remove(V25.rock); V25.rock.geometry.dispose(); V25.rock = null; }
  const cells = v25RockCells(); V25.hasRock = !!(cells && cells.length);
  if (!V25.hasRock) return;
  const theme = state.map.gen.theme || 'stone';
  // the rock's own texture glows faintly, so in a fully dark dungeon the blocks still read as stone (like the darkened rock in 2D)
  const rt = v25Tex(`assets/tiles/${theme}/tex_rock_1.webp`, [1, 1]);
  const mat = new T.MeshStandardMaterial({ map: rt, color: '#6f6962', roughness: 1, emissive: '#ffffff', emissiveMap: rt, emissiveIntensity: IS_PLAYER ? 0.07 : 0.11 });
  const geo = new T.BoxGeometry(1, V25_H, 1); geo.translate(0.5, V25_H / 2, 0.5);
  const inst = new T.InstancedMesh(geo, mat, cells.length), M = new T.Matrix4();
  cells.forEach(([x, y], i) => { M.makeTranslation(x, 0, y); inst.setMatrixAt(i, M); });
  inst.castShadow = true; inst.receiveShadow = true; V25.scene.add(inst); V25.rock = inst; V25.shadowsDirty = true;
}
// ----- walls (maps without a rock grid) and doors (every map) -----
function v25WallsKey() { let h = (state.walls || []).length; for (const w of state.walls || []) { for (let i = 0; i < 4; i++) h = (h * 31 + Math.round(num(w[i]) * 16)) | 0; h = (h * 31 + String(w[4] || '').length + (doorBroken(w) ? 7 : 0)) | 0; } return h + '|' + !!V25.hasRock; }
function v25Walls() {
  const T = V25.T, key = v25WallsKey(); if (key === V25.wallKey) return; V25.wallKey = key;
  if (V25.walls) { V25.scene.remove(V25.walls); V25.walls.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  const grp = new T.Group(), theme = (state.map.gen && state.map.gen.theme) || 'stone';
  const wt = v25Tex(`assets/tiles/${theme}/tex_rock_1.webp`, [1, 1]);
  const wallMat = new T.MeshStandardMaterial({ map: wt, color: '#a39d94', roughness: 1, emissive: '#ffffff', emissiveMap: wt, emissiveIntensity: IS_PLAYER ? 0.1 : 0.18 });
  const doorMat = new T.MeshStandardMaterial({ color: '#6b4524', roughness: 0.8 });
  for (const w of state.walls || []) {
    const k = w[4], dx = num(w[2]) - num(w[0]), dz = num(w[3]) - num(w[1]), len = Math.hypot(dx, dz); if (len < 0.01) continue;
    let h = 0, th = 0.2, mat = wallMat;
    if (k === 'door') { if (doorBroken(w)) continue; h = V25_H * 0.92; th = 0.12; mat = doorMat; }
    else if (k === 'wall') { if (V25.hasRock) continue; h = V25_H; }
    else if (k === 'window') { if (V25.hasRock) continue; h = V25_H * 0.4; }
    else continue; // open doors, sight-only lines
    const b = new T.Mesh(new T.BoxGeometry(len + (k === 'door' ? -0.04 : th), h, th), mat);
    b.position.set((num(w[0]) + num(w[2])) / 2, h / 2, (num(w[1]) + num(w[3])) / 2); b.rotation.y = -Math.atan2(dz, dx);
    b.castShadow = true; b.receiveShadow = true; grp.add(b);
  }
  V25.scene.add(grp); V25.walls = grp; V25.shadowsDirty = true;
}
// ----- fog (players' screens only): squares nobody has explored are solid black -----
function v25Fog() {
  const T = V25.T;
  const want = IS_PLAYER && state.fog && state.fog.on;
  let seen = null; if (want) { seen = new Set(state.fog.explored || []); try { litCells().forEach(k => seen.add(k)); } catch (e) {} }
  const key = want ? seen.size + '|' + (state.fog.explored || []).length + '|' + state.map.cols + 'x' + state.map.rows : 'off';
  if (key === V25.fogKey) return; V25.fogKey = key; V25.dirty = true;
  if (V25.fogMesh) { V25.scene.remove(V25.fogMesh); V25.fogMesh.geometry.dispose(); V25.fogMesh = null; }
  if (!want) return;
  const cols = num(state.map.cols), rows = num(state.map.rows), dark = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (!seen.has(CK(x, y))) dark.push([x, y]);
  if (!dark.length) return;
  const geo = new T.BoxGeometry(1.002, V25_H + 0.08, 1.002); geo.translate(0.5, (V25_H + 0.08) / 2 - 0.01, 0.5);
  const inst = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ color: '#000000' }), dark.length), M = new T.Matrix4();
  dark.forEach(([x, y], i) => { M.makeTranslation(x, 0, y); inst.setMatrixAt(i, M); });
  V25.scene.add(inst); V25.fogMesh = inst;
}
// ----- lights -----
function v25Lights() {
  const T = V25.T, all = [...(state.lights || []), ...(typeof carriedLights === 'function' ? carriedLights() : [])];
  const key = all.map(L => [Math.round(num(L.x) * 4), Math.round(num(L.y) * 4), L.r, L.color].join(',')).join(';');
  const dp = state.fog ? num(state.fog.darkPct, state.fog.ambient === 'dark' ? 100 : state.fog.ambient === 'dim' ? 50 : 0) : 0;
  const base = 1 - dp / 100, gm = !IS_PLAYER; // the GM sees it lighter than the players, as on the 2D board
  V25.amb.intensity = 0.05 + base * 0.9 + (gm ? 0.55 : 0); V25.hemi.intensity = 0.04 + base * 0.6 + (gm ? 0.3 : 0);
  if (key === V25.lightKey) return; V25.lightKey = key;
  V25.lights.forEach(o => { V25.scene.remove(o.l); if (o.l.shadow && o.l.shadow.map) o.l.shadow.map.dispose(); }); V25.lights = [];
  // shadows cost the most, so the brightest few throw them
  const ranked = all.map((L, i) => ({ L, i })).sort((a, b) => num(b.L.r) - num(a.L.r));
  ranked.forEach(({ L }, n) => {
    const l = new T.PointLight(L.color || '#ffb057', 0, Math.max(2, num(L.r, 4) * 2.4), 1.4);
    l.position.set(num(L.x), L.carried ? 0.9 : 0.85, num(L.y));
    if (n < 4) { l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.bias = -0.004; l.shadow.radius = 3; }
    V25.scene.add(l); V25.lights.push({ l, base: L.obj ? 1.2 : 3.2, fx: L.fx || (L.carried ? 'flicker' : ''), seed: Math.random() * 100 });
  });
  V25.shadowsDirty = true;
}
// ----- tokens: standing miniatures -----
function v25Card(t, url) { // a round portrait with a friend/foe ring, as a canvas
  const T = V25.T, c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const ring = t.kind === 'crawler' ? '#3b82f6' : t.kind === 'mob' ? '#ef4444' : '#a3a3a3';
  const paint = img => {
    g.clearRect(0, 0, 256, 256); g.save(); g.beginPath(); g.arc(128, 128, 118, 0, Math.PI * 2); g.clip();
    if (img) g.drawImage(img, 0, 0, 256, 256); else { g.fillStyle = t.color || '#475569'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#fff'; g.font = 'bold 90px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(initials(t.name || '?'), 128, 136); }
    if (t.kind === 'crawler' && num(t.hbSlots) > 0) { const lost = 1 - num(t.hb) / num(t.hbSlots); if (lost > 0) { g.fillStyle = 'rgba(220,38,38,.45)'; g.fillRect(0, 0, 256, 256 * lost); } } // the red Health overlay, as in 2D
    g.restore(); g.lineWidth = 14; g.strokeStyle = ring; g.beginPath(); g.arc(128, 128, 118, 0, Math.PI * 2); g.stroke();
    tex.needsUpdate = true; V25.dirty = true;
  };
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  if (url) { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => paint(im); im.onerror = () => paint(null); im.src = url; } else paint(null);
  return tex;
}
function v25Tokens(dt) {
  const T = V25.T, seen = new Set();
  for (const t of state.tokens || []) {
    if (!inScene(t) || t.dead) continue; seen.add(t.id);
    const sz = Math.max(1, num(t.size, 1)), url = (typeof artFor === 'function' && artFor(t)) || '';
    const look = [url.length, url.slice(-40), t.kind, sz, t.kind === 'crawler' ? t.hb + '/' + t.hbSlots : ''].join('|');
    let o = V25.toks.get(t.id);
    if (o && o.look !== look) { V25.scene.remove(o.g); o.sp.material.map.dispose(); o.sp.material.dispose(); V25.toks.delete(t.id); o = null; }
    if (!o) {
      const g = new T.Group();
      const base = new T.Mesh(new T.CylinderGeometry(0.4 * sz, 0.44 * sz, 0.08, 32), new T.MeshStandardMaterial({ color: t.kind === 'crawler' ? '#1d4ed8' : '#b91c1c', roughness: 0.5, metalness: 0.3 }));
      base.position.y = 0.04; base.receiveShadow = true; g.add(base); // no shadow: a gliding token would mean new shadows every frame
      const sp = new T.Sprite(new T.SpriteMaterial({ map: v25Card(t, url), transparent: true, alphaTest: 0.05 }));
      sp.center.set(0.5, 0); sp.scale.set(0.82 * sz, 0.82 * sz, 1); sp.position.y = 0.08; g.add(sp);
      g.position.set(num(t.x) + sz / 2, 0, num(t.y) + sz / 2); V25.scene.add(g);
      o = { g, sp, look }; V25.toks.set(t.id, o); V25.dirty = true;
    }
    const op = t.hidden ? 0.45 : 1; if (o.sp.material.opacity !== op) { o.sp.material.opacity = op; V25.dirty = true; } // hidden from players: the GM sees a ghost (players never get it)
    const tx = num(t.x) + sz / 2, tz = num(t.y) + sz / 2, p = o.g.position, d = Math.hypot(tx - p.x, tz - p.z);
    if (d > 0.001) { const step = Math.min(d, Math.max(d * 10 * dt, 6 * dt)); p.x += (tx - p.x) / d * step; p.z += (tz - p.z) / d * step; V25.dirty = true; }
  }
  for (const [id, o] of V25.toks) if (!seen.has(id)) { V25.dirty = true; V25.scene.remove(o.g); o.sp.material.map.dispose(); o.sp.material.dispose(); V25.toks.delete(id); }
}
// ----- the loop -----
let v25Last = 0, v25SyncAt = 0;
function v25Frame(now) {
  if (!V25.on) return;
  const dt = Math.min(0.1, (now - (v25Last || now)) / 1000); v25Last = now;
  if (now - v25SyncAt > 120) { v25SyncAt = now; // the slower-changing parts, a few times a second
    try { v25Floor(); v25Rock(); v25Walls(); v25Fog(); v25Lights(); } catch (e) { console.warn('2.5D sync', e); } }
  try { v25Tokens(dt); } catch (e) { console.warn('2.5D tokens', e); }
  if (!V25.fitted && num(state.map.cols)) v25Fit();
  for (const o of V25.lights) { // flicker: a few slow waves, no strobing
    const s = o.seed, t = now / 1000; o.l.intensity = o.base * (o.fx === 'flicker' ? 0.82 + 0.1 * Math.sin(t * 7.3 + s) + 0.06 * Math.sin(t * 13.1 + s * 2) + 0.04 * Math.sin(t * 23.7 + s * 3) : 1);
  }
  // v.0476: draw every frame only while something moves (camera, a gliding token, a change in the game); when everything is
  // still, about 15 times a second is enough for the torch flicker, which leaves the graphics card free for other windows
  V25.ctl.update();
  if (!V25.dirty && !V25.shadowsDirty && now - (V25.drawAt || 0) < 66) return;
  V25.dirty = false; V25.drawAt = now;
  if (V25.shadowsDirty) { V25.r.shadowMap.needsUpdate = true; V25.shadowsDirty = false; }
  V25.r.render(V25.scene, V25.cam);
}
async function v25Set(on) {
  if (on === V25.on) return;
  if (on) {
    try { await v25Load(); } catch (e) { console.warn('2.5D load', e); toast('🧊 The 2.5D view could not load here (it needs the app served over http, e.g. the GitHub Pages link).'); return; }
    if (!V25.r) v25Build();
    V25.on = true; V25.el.hidden = false; document.body.classList.add('view25d'); v25Size(); V25.r.setAnimationLoop(v25Frame);
  } else {
    V25.on = false; if (V25.r) V25.r.setAnimationLoop(null); if (V25.el) V25.el.hidden = true; document.body.classList.remove('view25d');
    try { renderBoard(); } catch (e) {}
  }
}
function v25Toggle() {
  const on = !V25.on; try { localStorage.setItem(V25_KEY, on ? 'on' : 'off'); } catch (e) {}
  v25Set(on); toast(on ? '🧊 2.5D board (test) on this screen · Shift+D goes back to 2D' : '🧊 Back to the 2D board');
  if (!IS_PLAYER) try { renderChrome(); } catch (e) {}
}
document.addEventListener('keydown', e => {
  if (!(e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === 'D' || e.key === 'd'))) return;
  const t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
  e.preventDefault(); v25Toggle();
});
if (v25Wanted()) setTimeout(() => v25Set(true), 800); // remembered on this device
document.head.insertAdjacentHTML('beforeend', `<style>
  #board25d { position: absolute; inset: 0; z-index: 6; background: #05070b }
  #board25d canvas { display: block; touch-action: none }
  #board25d .b25Note { position: absolute; left: 50%; top: 8px; transform: translateX(-50%); padding: 4px 10px; border-radius: 8px; pointer-events: none;
    background: rgba(5,8,14,.75); border: 1px solid rgba(34,211,238,.35); color: #cbd5e1; font: 12px var(--ui2, sans-serif) }
  body.view25d #board { visibility: hidden } /* the 2D board stops painting while the 3D view is up */
</style>`);

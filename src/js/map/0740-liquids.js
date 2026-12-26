/* ---------- v.0045: liquids — a paint brush for water, deep water, sewer sludge, acid and lava (animated Voronoi + caustics, WebGL) ---------- */
const LIQUIDS = [['water', '💧 Water', '#2a9fc0'], ['deep', '🌊 Deep', '#124a80'], ['murky', '🟫 Sewer', '#4a5a2a'], ['acid', '🧪 Acid', '#6ad62a'], ['lava', '🌋 Lava', '#ff6a1a']];
const LIQ_IDX = Object.fromEntries(LIQUIDS.map(([k], i) => [k, i]));
const waterUI = { kind: 'water' };
const WATER_DEF = { scale: 1.25, speed: 1, caustic: 1, foam: 1 };
const waterCfg = () => ({ ...WATER_DEF, ...((state && state.waterCfg) || {}) }); // the look, saved with the session
const WATER_SLIDERS = [['scale', 'Ripple size', .5, 2.5, .05, true], ['speed', 'Speed', 0, 3, .05], ['caustic', 'Caustics', 0, 2.5, .05], ['foam', 'Shore foam', 0, 2, .05]];
const waterMap = () => (state.fog && state.fog.water) || {};
const liquidRough = () => !state || state.liquidRough !== false; // house rule (default on): moving through any liquid costs double, like Difficult Terrain
// v.0614 (GM: "im fine with shallow water not slowing you down"): in the game shallow water costs nothing extra; deep water still counts double. The table app keeps the book's rule
function waterRoughKeys() { const W = waterMap(); return !liquidRough() ? [] : GAME ? Object.keys(W).filter(k => W[k] !== 'water') : Object.keys(W); }

// Painting: left-drag paints the chosen liquid, right-drag dries it
paintAt = (orig => function (e) {
  if (!boardMode || boardMode.brush !== 'water') return orig(e);
  const b = toBoard(e), m = state.map, cx = Math.floor((b.x - m.offX) / m.cell), cy = Math.floor((b.y - m.offY) / m.cell), r = Math.floor(brushSize / 2), { cols, rows } = gridDims();
  const W = state.fog.water = { ...waterMap() }; let changed = false;
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    if (x < 0 || y < 0 || x >= cols || y >= rows) continue; const k = CK(x, y);
    if (paintErase) { if (W[k]) { delete W[k]; changed = true; } } else if (W[k] !== waterUI.kind) { W[k] = waterUI.kind; changed = true; }
  }
  if (changed) renderBoard();
})(paintAt);
function waterSubHTML() {
  return LIQUIDS.map(([k, n, c]) => `<button class="mt-btn ${waterUI.kind === k ? 'on' : ''}" data-act="waterKind" data-id="${k}" style="--sw:${c}"><i class="liqSw"></i>${n}</button>`).join('') +
    `<button class="mt-btn ${liquidRough() ? 'on-soft' : ''}" data-act="liquidRough" title="House rule: liquid squares cost double to move through">🦶 Slows movement (house rule)</button>
     <span class="liqSl">${WATER_SLIDERS.map(([k, n, lo, hi, st, inv]) => `<label title="${n}">${n}<input type="range" min="${lo}" max="${hi}" step="${st}" value="${inv ? (lo + hi - waterCfg()[k]).toFixed(2) : waterCfg()[k]}" data-waterk="${k}"${inv ? ' data-inv="1"' : ''}></label>`).join('')}<button class="mt-btn" data-act="waterLook" title="Back to the default look">↺ Look</button></span>
     <span class="mt-note">Left-drag paints · right-drag dries</span>${hasLiquid() ? `<button class="mt-btn" data-act="waterClear" title="Remove every liquid on this map">↺ Dry the map</button>` : ''}`;
}
setBanner = (orig => function () {
  orig(); const b = $('#modeBanner');
  if (b && boardMode && boardMode.kind === 'paint' && boardMode.brush === 'water') b.textContent = `Liquid: left-drag paints ${LIQUIDS[LIQ_IDX[waterUI.kind]][1].slice(3)}, right-drag dries it. Esc to stop.`;
})(setBanner);

// Lava and acid: a reminder in the log when a token ends a move standing in it (the GM decides the damage)
moveRules = (orig => function (t, d, alt) {
  const ok = orig(t, d, alt); if (!ok || !t || IS_PLAYER) return ok;
  const hot = tokenCells(t).map(k => waterMap()[k]).find(k => k === 'lava' || k === 'acid');
  if (hot) { const msg = hot === 'lava' ? `🌋 ${t.name} is standing in lava. GM: apply Fire damage.` : `🧪 ${t.name} is standing in acid. GM: apply Acid damage.`; log(msg); toast(msg); }
  return ok;
})(moveRules);

// ---- Drawing: one WebGL quad per liquid square, lifted with its height; the shader works in square coordinates so neighbours join up ----
const WATER_VS = `attribute vec2 aP; attribute vec2 aW; attribute vec2 aUV; attribute vec2 aK; uniform vec2 uRes;
varying vec2 vW; varying vec2 vUV; varying float vKind; varying float vShore;
void main(){ vW = aW; vUV = aUV; vKind = aK.x; vShore = aK.y; vec2 c = aP / uRes * 2.0 - 1.0; gl_Position = vec4(c.x, -c.y, 0.0, 1.0); }`;
const WATER_FS = `precision highp float;
varying vec2 vW; varying vec2 vUV; varying float vKind; varying float vShore;
uniform float uT; uniform float uGrid; uniform vec4 uGridCol; uniform float uScale; uniform float uCaus; uniform float uFoam; uniform float uOpac;
vec2 h2(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
vec2 voro(vec2 x, float t){ vec2 n = floor(x), f = fract(x); float F1 = 8.0, F2 = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)); vec2 o = h2(n + g); o = 0.5 + 0.45 * sin(t + 6.2831 * o); vec2 r = g + o - f; float d = dot(r, r);
    if (d < F1) { F2 = F1; F1 = d; } else if (d < F2) { F2 = d; } }
  return vec2(sqrt(F1), sqrt(F2)); }
float caustic(vec2 p, float t){ vec2 w = p + 0.18 * vec2(sin(p.y * 1.7 + t * 0.9), cos(p.x * 1.3 + t * 0.7)); vec2 v = voro(w, t); return pow(1.0 - smoothstep(0.0, 0.32, v.y - v.x), 3.0); }
float bit(float s, float n){ return mod(floor(s / n), 2.0); }
void main(){
  float k = floor(vKind + 0.5), t = uT;
  float dS = 1.0;
  if (bit(vShore, 1.0) > 0.5) dS = min(dS, vUV.x);
  if (bit(vShore, 2.0) > 0.5) dS = min(dS, 1.0 - vUV.x);
  if (bit(vShore, 4.0) > 0.5) dS = min(dS, vUV.y);
  if (bit(vShore, 8.0) > 0.5) dS = min(dS, 1.0 - vUV.y);
  vec2 p = vW * uScale; vec3 col; float a;
  if (k > 3.5) { // lava: drifting crust plates with glowing seams
    vec2 v = voro(p * 1.1 + vec2(t * 0.02, t * 0.015), t * 0.22);
    float crack = 1.0 - smoothstep(0.0, 0.2, v.y - v.x), heat = 0.55 + 0.45 * sin(t * 1.4 + v.x * 9.0 + p.x);
    vec3 crust = mix(vec3(0.17, 0.045, 0.02), vec3(0.34, 0.09, 0.03), v.x);
    vec3 glow = mix(vec3(1.0, 0.33, 0.03), vec3(1.0, 0.86, 0.3), crack * heat);
    col = mix(crust, glow, clamp(crack * 1.25, 0.0, 1.0)) + vec3(0.85, 0.22, 0.02) * 0.22 * (1.0 - v.x) * heat;
    col = mix(col, vec3(0.08, 0.025, 0.01), (1.0 - smoothstep(0.0, 0.16, dS)) * 0.7);
    a = 0.97 * mix(0.75, 1.0, smoothstep(0.0, 0.06, dS));
  } else {
    vec3 shallow, deep, cc, fc; float str, al;
    if (k < 0.5) { shallow = vec3(0.16, 0.62, 0.72); deep = vec3(0.04, 0.30, 0.43); cc = vec3(0.85, 1.0, 1.0); fc = vec3(0.93, 0.99, 1.0); str = 0.55; al = 0.58; }
    else if (k < 1.5) { shallow = vec3(0.06, 0.28, 0.5); deep = vec3(0.015, 0.09, 0.22); cc = vec3(0.5, 0.78, 1.0); fc = vec3(0.75, 0.9, 1.0); str = 0.26; al = 0.78; }
    else if (k < 2.5) { shallow = vec3(0.42, 0.45, 0.22); deep = vec3(0.22, 0.25, 0.12); cc = vec3(0.6, 0.64, 0.38); fc = vec3(0.55, 0.55, 0.4); str = 0.14; al = 0.8; }
    else { shallow = vec3(0.45, 0.86, 0.12); deep = vec3(0.16, 0.42, 0.04); cc = vec3(0.92, 1.0, 0.5); fc = vec3(0.86, 1.0, 0.62); str = 0.6; al = 0.72; }
    vec2 v1 = voro(p + vec2(t * 0.05, t * 0.03), t * 0.6);
    col = mix(shallow, deep, smoothstep(0.0, 0.9, v1.x) * 0.7 + 0.15);
    float c = clamp(caustic(p * 1.15, t * 0.8) * 0.65 + caustic(p * 1.75 + 7.3, t * 1.1) * 0.45, 0.0, 1.0);
    col += cc * c * str * uCaus;
    if (k > 2.5) { vec2 b = voro(p * 3.0 + vec2(0.0, t * 0.35), t * 2.0); col += vec3(0.8, 1.0, 0.5) * smoothstep(0.11, 0.05, b.x) * (0.5 + 0.5 * sin(t * 4.0 + b.y * 20.0)) * 0.7; }
    if (k > 1.5 && k < 2.5) { vec2 s = voro(p * 2.2 + vec2(t * 0.02, 0.0), t * 0.15); col = mix(col, vec3(0.38, 0.36, 0.2), smoothstep(0.18, 0.08, s.x) * 0.45); }
    float foam = (1.0 - smoothstep(0.0, 0.26 * uFoam + 0.001, dS)) * step(0.01, uFoam) * clamp(0.55 + 0.45 * sin(dS * 40.0 - t * 3.0 + v1.x * 6.0), 0.0, 1.0);
    col = mix(col, fc, foam * (k > 1.5 && k < 2.5 ? 0.35 : 0.8));
    a = al * mix(0.5, 1.0, smoothstep(0.0, 0.14, dS));
  }
  if (uGrid > 0.5) { float g = 1.0; // grid lines only along real square edges (cells are ¼ squares)
    if (bit(vShore, 16.0) > 0.5) g = min(g, vUV.x); if (bit(vShore, 32.0) > 0.5) g = min(g, 1.0 - vUV.x);
    if (bit(vShore, 64.0) > 0.5) g = min(g, vUV.y); if (bit(vShore, 128.0) > 0.5) g = min(g, 1.0 - vUV.y);
    col = mix(col, uGridCol.rgb, (1.0 - smoothstep(0.0, 0.08, g)) * uGridCol.a * 0.6); }
  a *= uOpac; gl_FragColor = vec4(col * a, a);
}`;
const WTR = { clock: 0, prev: 0, cv: null, gl: null, prog: null, buf: null, n: 0, sig: '', raf: 0, last: 0, t0: performance.now(), loc: {}, fail: false };
function waterGL() {
  if (WTR.gl || WTR.fail) return WTR.gl;
  const gl = WTR.cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false }); if (!gl) { WTR.fail = true; return null; }
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; } return s; };
  const vs = sh(gl.VERTEX_SHADER, WATER_VS), fs = sh(gl.FRAGMENT_SHADER, WATER_FS); if (!vs || !fs) { WTR.fail = true; return null; }
  const p = gl.createProgram(); gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { WTR.fail = true; return null; }
  WTR.gl = gl; WTR.prog = p; WTR.buf = gl.createBuffer();
  ['aP', 'aW', 'aUV', 'aK'].forEach(n => WTR.loc[n] = gl.getAttribLocation(p, n)); ['uRes', 'uT', 'uGrid', 'uGridCol', 'uScale', 'uCaus', 'uFoam', 'uOpac'].forEach(n => WTR.loc[n] = gl.getUniformLocation(p, n));
  WTR.cv.addEventListener('webglcontextlost', e => { e.preventDefault(); WTR.gl = null; WTR.sig = ''; });
  return gl;
}
function waterGeometry() { // 6 vertices per square: screen px, square coords, uv, [kind, shore bits]
  const W = waterMap(), m = state.map, c = m.cell, out = [];
  for (const k in W) {
    const [x, y] = k.split(',').map(Number), kind = LIQ_IDX[W[k]] ?? 0, same = (dx, dy) => W[CK(x + dx, y + dy)] === W[k];
    const shore = (same(-1, 0) ? 0 : 1) + (same(1, 0) ? 0 : 2) + (same(0, -1) ? 0 : 4) + (same(0, 1) ? 0 : 8);
    const L = hasElev() ? liftPx(elevAt(x, y), c) : 0, px = m.offX + x * c, py = m.offY + y * c - L;
    const V = (u, v) => out.push(px + u * c, py + v * c, x + u, y + v, u, v, kind, shore);
    V(0, 0); V(1, 0); V(0, 1); V(0, 1); V(1, 0); V(1, 1);
  }
  return new Float32Array(out);
}
function renderWater() {
  if (IS_DECK) return;
  const keys = Object.keys(waterMap()), W = boardW(), H = boardH();
  if (!keys.length) { if (WTR.cv) WTR.cv.style.display = 'none'; cancelAnimationFrame(WTR.raf); WTR.raf = 0; return; }
  if (!WTR.cv || !WTR.cv.isConnected) { WTR.cv = document.createElement('canvas'); WTR.cv.id = 'waterLayer'; WTR.gl = null; WTR.sig = ''; }
  const anchor = $('#elevLayer') || $('#mapImg'); if (anchor && anchor.nextSibling !== WTR.cv) anchor.after(WTR.cv);
  WTR.cv.style.display = '';
  if (WTR.cv.width !== W || WTR.cv.height !== H) { WTR.cv.width = W; WTR.cv.height = H; WTR.sig = ''; }
  const m = state.map, sig = JSON.stringify([waterMap(), m.cell, m.offX, m.offY, W, H, hasElev() && state.fog.elev]);
  const gl = waterGL();
  if (!gl) { waterFallback(); return; }
  if (sig !== WTR.sig) { WTR.sig = sig; const data = waterGeometry(); WTR.n = data.length / 8; gl.bindBuffer(gl.ARRAY_BUFFER, WTR.buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); }
  waterFrame(performance.now(), true);
}
/* v.0433 (GM request): the moving water made the GM's laptop spin up (a WebGL redraw of the whole board 30 times a second).
   Switched off for now: water is drawn once, as a still picture, and only redrawn when the map changes. Flip WATER_ANIM back
   on to bring the ripples back. */
const WATER_ANIM = false;
function waterFrame(now, once) {
  WTR.raf = 0; const gl = WTR.gl; if (!gl || !WTR.cv || !WTR.cv.isConnected || !hasLiquid()) return;
  const still = !WATER_ANIM || state.fxOff || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (!once && now - WTR.last < 33) { WTR.raf = requestAnimationFrame(waterFrame); return; } // ~30 fps is plenty
  WTR.last = now;
  const m = state.map, gc = m.gridColor || '#000000', gn = parseInt(String(gc).replace('#', ''), 16) || 0;
  gl.viewport(0, 0, WTR.cv.width, WTR.cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(WTR.prog); gl.bindBuffer(gl.ARRAY_BUFFER, WTR.buf);
  const L = WTR.loc, st = 32; [['aP', 0], ['aW', 8], ['aUV', 16], ['aK', 24]].forEach(([n, off]) => { gl.enableVertexAttribArray(L[n]); gl.vertexAttribPointer(L[n], 2, gl.FLOAT, false, st, off); });
  gl.uniform2f(L.uRes, WTR.cv.width, WTR.cv.height); const cf = waterCfg(); WTR.clock += still ? 0 : (now - (WTR.prev || now)) / 1000 * cf.speed; WTR.prev = now;
  gl.uniform1f(L.uT, still ? 12.0 : WTR.clock); gl.uniform1f(L.uScale, cf.scale); gl.uniform1f(L.uCaus, cf.caustic); gl.uniform1f(L.uFoam, cf.foam); gl.uniform1f(L.uOpac, cf.opacity == null ? 1 : cf.opacity); gl.uniform1f(L.uGrid, m.showGrid ? 1 : 0);
  gl.uniform4f(L.uGridCol, (gn >> 16 & 255) / 255, (gn >> 8 & 255) / 255, (gn & 255) / 255, num(m.gridOpacity, .35));
  gl.drawArrays(gl.TRIANGLES, 0, WTR.n);
  if (!still && !document.hidden) WTR.raf = requestAnimationFrame(waterFrame);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && WTR.gl && !WTR.raf) WTR.raf = requestAnimationFrame(waterFrame); });
function waterFallback() { // no WebGL: flat colour with a lighter shoreline
  const g = WTR.cv.getContext('2d'); if (!g) return; const m = state.map, c = m.cell, W = waterMap(); g.clearRect(0, 0, WTR.cv.width, WTR.cv.height);
  for (const k in W) { const [x, y] = k.split(',').map(Number), col = (LIQUIDS[LIQ_IDX[W[k]]] || LIQUIDS[0])[2], L = hasElev() ? liftPx(elevAt(x, y), c) : 0;
    g.fillStyle = hexToRgba(col, .72); g.fillRect(m.offX + x * c, m.offY + y * c - L, c, c); }
}
renderBoard = (orig => function (...a) { const r = orig(...a); try { renderWater(); } catch (e) { console.warn('water', e); } return r; })(renderBoard);

document.addEventListener('input', e => { const el = e.target; if (!el || !el.dataset || el.dataset.waterk == null) return; // live while dragging; saved (and sent to the TV) on release
  const lo = +el.min, hi = +el.max, v = el.dataset.inv ? lo + hi - +el.value : +el.value; state.waterCfg = { ...((state && state.waterCfg) || {}), [el.dataset.waterk]: v }; });
document.addEventListener('change', e => { const el = e.target; if (el && el.dataset && el.dataset.waterk != null) mutate(() => {}); });
function waterAct(name, id) {
  if (name === 'waterMode') { waterUI.mode = id; renderMapTools(); setBanner(); return true; }
  if (name === 'waterKind') { waterUI.kind = id; renderMapTools(); setBanner(); return true; }
  if (name === 'liquidRough') { mutate(() => { state.liquidRough = !liquidRough(); log(`Liquids ${state.liquidRough ? 'slow movement: double cost, like Difficult Terrain (house rule)' : 'no longer slow movement'}.`); }); renderMapTools(); return true; }
  if (name === 'waterLook') { mutate(() => { delete state.waterCfg; }); renderMapTools(); return true; }
  if (name === 'waterClear') { mutate(() => { state.fog.water = {}; state.fog.waterFine = {}; }); renderMapTools(); return true; }
  return false;
}


/* ---------- v.0620 (GM: "an options menu … to dramatically increase the quality of graphics"; Ultra: "moving shadows and richer lighting"): ✨ Ultra ----------
   For strong graphics cards, only when picked in Options (1617). Everything HD has, and on top of it:
     • crawlers, Mobs and saferoom people throw shadows that move with them, and your torch glides with you instead of jumping a square at a time
     • six lights throw shadows instead of four, twice as sharp; in the lamp-lit quarters twelve lamps are live instead of eight
     • soft shading where things meet: corners, under props, round feet (worked out from the picture's depth)
     • more contrast: less light from nowhere, more from the lamps you can see (or the others fill every shadow in)
   Auto, SD and HD never run any of it. A light's shadows are only drawn again when something near it moved, which keeps this affordable. */
const GAME_ULTRA = { casters: 6, live: 12, map: 1024, turns: 2, ao: .9, fill: .45, bare: .8, key: 1.7, torch: 1.5, rest: .7, sheen: { safe: .9, vibrant: .95, other: .9 } }; // turns: how many standing lamps get new shadows in one frame; fill: light from nowhere (bare: with no torch about, v.0645); key, torch, rest: lamps with shadows, your torch, lamps without; sheen: how rough the ground is (HD .95): v.0631 (GM: "the ground textures get kinda glossy looking it looks odd"; it was .48 on the streets): only a trace of shine
const gameUltra = () => GAME === 'play' && !!GP.ultra && !V25L.on;
function gameUltraSet(on) { // from Options, and once at the start
  if (GAME !== 'play' || !!GP.ultra === !!on) return; GP.ultra = !!on; GAS_LIVE = on ? GAME_ULTRA.live : 8; V25.extra = on ? gameShade : null; V25.lightKey = null; V25.dirty = V25.shadowsDirty = true;
  if (!on) { if (V25.floor) V25.floor.material.roughness = .95; for (const o of V25.toks.values()) gameCast(o.sp, false); for (const q of GP.things.values()) if (q.body) gameCast(q.body.m, false); }
}
/* A figure's shadow. Whoever carries the torch has it in their middle, so anything closer than 0.75 squares to a light throws nothing. The 2D Mobs are flat cards: for its shadow a card turns to face each light, or a lamp at its side would make a thin line. */
function gameCastMat(card) {
  const m = new V25.T.MeshDistanceMaterial(); m.customProgramCacheKey = () => 'ultra' + (card ? 'c' : 'b');
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('float dist = length( vWorldPosition - referencePosition );', 'float dist = length( vWorldPosition - referencePosition ); if (dist < 0.75) discard;');
    if (card) sh.vertexShader = sh.vertexShader.replace('#define DISTANCE', '#define DISTANCE\nuniform vec3 referencePosition;').replace(/\}\s*$/, `
      vec4 o = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0); vec2 to = o.xz - referencePosition.xz; to /= max(length(to), 0.001);
      vec4 w = vec4(o.xyz + vec3(-to.y, 0.0, to.x) * position.x * length(modelMatrix[0].xyz) + vec3(0.0, position.y * length(modelMatrix[1].xyz), 0.0), 1.0); vWorldPosition = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`);
  }; return m;
}
function gameCast(m, on) { if (!m || m.castShadow === on) return; m.castShadow = on; if (m.isSkinnedMesh) { m.frustumCulled = on; m.boundingSphere = on ? new V25.T.Sphere(new V25.T.Vector3(0, .5, 0), 1.6) : null; } /* v.0641: only drawn for the sides of a lamp it can be seen from; roomy enough for a weapon at arm's length */ if (on && !m.customDistanceMaterial) { const d = m.customDistanceMaterial = gameCastMat(!m.isSkinnedMesh); m.material.addEventListener('dispose', () => d.dispose()); } }
const gamePoseKey = (o, m) => { const p = o.g ? o.g.position : m.position, b = o.body; let k = Math.round(p.x * 200) * 7 + Math.round(p.z * 200) * 13 + Math.round(p.y * 200); if (b) for (const n in b.bones) { const r = b.bones[n].rotation; k += Math.round(r.x * 40) * 3 + Math.round(r.z * 40) * 5 + Math.round(r.y * 40); } return k + '|' + (b ? Math.round((b.turn || 0) * 50) : ''); };
function gameUltraFrame() { // every 3D frame, once the figures are where they belong
  const S = GAME_ULTRA.sheen, rough = state.game && state.game.kind === 'safe' ? S.safe : S[v25Dir()] || S.other; if (V25.floor && V25.floor.material.roughness !== rough) { V25.floor.material.roughness = rough; V25.dirty = true; }
  const moved = [], n = V25.toks.size; let any = V25.shadowsDirty || GP.castN !== n; GP.castN = n; const all = any;
  for (const o of V25.toks.values()) { gameCast(o.sp, true); const c = o.sp.material.color, top = Math.max(c.r, c.g, c.b); if (top > .95) c.multiplyScalar(.95 / top); /* the stronger lamps are for the ground: figures bleached */ const k = gamePoseKey(o, o.sp); if (o.castK !== k) { const p = o.g.position, spot = p.x + ',' + p.y + ',' + p.z, b = o.body, act = !b || b.swing || b.bite || b.walk > .05 || o.castP !== spot, t = performance.now(); if (act || t - num(o.castT) > 110) { o.castK = k; o.castP = spot; o.castT = t; moved.push(p); } } } /* v.0631: somebody idling gets a new shadow nine times a second, not every frame */
  for (const q of GP.things.values()) if (q.body) gameCast(q.body.m, true);
  for (const e of V25.lights) {
    let go = all; if (e.src.carried) { if (e.on === undefined) { const t = gameCrew().find(t => Math.hypot(num(t.x) + num(t.size, 1) / 2 - num(e.src.x), num(t.y) + num(t.size, 1) / 2 - num(e.src.y)) < .6); e.on = t ? t.id : ''; } const o = V25.toks.get(e.on); if (o) { const p = o.g.position, l = e.l.position; if (Math.abs(l.x - p.x) + Math.abs(l.z - p.z) > .002) { l.set(p.x, p.y + .9, p.z); V25.dirty = go = true; } } }
    if (!e.l.castShadow) continue; const L = e.l.position, R = e.l.distance + .5, s = e.l.shadow; if (go) { any = s.needsUpdate = true; s.owe = 0; } else if (!s.owe && moved.some(p => Math.hypot(p.x - L.x, p.z - L.z) < R)) s.owe = performance.now();
  }
  const owe = V25.lights.filter(e => e.l.castShadow && e.l.shadow.owe).sort((a, b) => a.l.shadow.owe - b.l.shadow.owe); owe.slice(0, GAME_ULTRA.turns).forEach(e => { any = e.l.shadow.needsUpdate = true; e.l.shadow.owe = 0; }); if (owe.length > GAME_ULTRA.turns) V25.dirty = true; // v.0641: standing lamps take turns
  if (any) V25.r.shadowMap.needsUpdate = true;
}
if (GAME === 'play') {
  v25PlayFrame = (orig => function () { orig.apply(this, arguments); if (gameUltra()) try { gameUltraFrame(); } catch (e) { console.warn('ultra', e); } })(v25PlayFrame);
  /* ---------- v.0641 (GM: "the frame rate dips hard while the character is moving then jumps back to 60"): a lamp keeps its shadows ----------
     The lights are made anew with every square you walk, and each time every lamp's shadows were drawn again, on HD too: most of the work of a walk, for lamps where nothing had changed. Now a lamp that stands where it stood keeps
     its shadow picture, and only a new one, or your torch, is drawn. Walls, doors and props still renew them all (shadowsDirty, 1578). */
  const lampKey = e => [e.l.position.x, e.l.position.y, e.l.position.z, e.l.distance].map(v => v.toFixed(2)).join();
  v25Lights = (orig => function () {
    const u = gameUltra(), was = V25.lightKey, dirty = V25.shadowsDirty, had = V25.lights.filter(e => e.l.shadow.map).map(e => ({ k: lampKey(e), s: e.l.shadow, m: e.l.shadow.map })); for (const h of had) h.s.map = null; // or the old lights would throw them away
    const r = orig.apply(this, arguments); if (u) { const f = v25Bare() ? GAME_ULTRA.bare : GAME_ULTRA.fill; V25.amb.intensity *= f; V25.hemi.intensity *= f; } if (V25.lightKey === was) { for (const h of had) h.s.map = h.m; return r; }
    if (u) { const me = dkMe() || { x: 0, y: 0 }, W = GAME_ULTRA.map, far = e => { const d = Math.hypot(e.src.x - me.x, e.src.y - me.y); return e.src.carried && d < 1 ? -1 : d; };
      V25.lights.filter(e => e.l.parent).sort((a, b) => far(a) - far(b)).forEach((e, i) => { const l = e.l, s = l.shadow; l.castShadow = i < GAME_ULTRA.casters; e.base *= e.src.carried ? GAME_ULTRA.torch : l.castShadow ? GAME_ULTRA.key : GAME_ULTRA.rest; if (l.castShadow) { s.mapSize.set(W, W); s.bias = -.003; s.radius = 2.5; } }); }
    const fresh = [], take = f => { const i = had.findIndex(f); return i < 0 ? null : had.splice(i, 1)[0]; };
    for (const e of V25.lights) if (e.l.castShadow) { const k = lampKey(e), W = e.l.shadow.mapSize.x, h = take(q => q.k === k && q.s.mapSize.x === W); if (h) { h.s.map = h.m; e.l.shadow = h.s; } else { e.l.shadow.autoUpdate = false; e.l.shadow.needsUpdate = true; fresh.push(e.l.shadow); } }
    for (const s of fresh) { const h = take(q => q.s.mapSize.x === s.mapSize.x); if (h) s.map = h.m; } for (const h of had) h.m.dispose();
    if (!dirty) { V25.shadowsDirty = false; V25.dirty = true; if (fresh.length) V25.r.shadowMap.needsUpdate = true; } return r;
  })(v25Lights);
}
/* The soft shading: for each pixel, how much of what's round it stands higher, within half a square. At half size, smoothed without bleeding over edges, laid over the board before the glow (v25Draw, 1578). */
const GAME_AO = {};
function gameShade(B) {
  const T = V25.T, A = GAME_AO, W = Math.max(2, B.w >> 1), H = Math.max(2, B.h >> 1), D = B.sc.depthTexture; if (!D || V25L.on) return 0;
  if (!A.mat) {
    const vs = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', mk = (fs, u) => new T.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: 'uniform highp sampler2D tD; uniform mat4 uI; varying vec2 vUv; vec3 at(vec2 u) { vec4 p = uI * vec4(vec3(u, texture2DLodEXT(tD, u, 0.0).r) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }\n' + fs, depthTest: false, depthWrite: false, toneMapped: false });
    A.uD = { value: null }; A.uI = { value: new T.Matrix4() }; A.uPx = { value: new T.Vector2() }; A.uK = { value: 1 };
    A.mat = mk(`uniform vec2 uPx; uniform float uK; void main() {
      if (texture2D(tD, vUv).r >= 1.0) { gl_FragColor = vec4(1.0); return; }
      vec3 p = at(vUv), a = at(vUv + vec2(uPx.x, 0.0)) - p, b = p - at(vUv - vec2(uPx.x, 0.0)), c = at(vUv + vec2(0.0, uPx.y)) - p, d = p - at(vUv - vec2(0.0, uPx.y));
      vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d)); float R = 0.5, sum = 0.0, r0 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832; vec2 sc = vec2(uPx.x / uPx.y, 1.0) * uK * R / -p.z;
      for (int i = 0; i < 14; i++) { float t = (float(i) + 0.5) / 14.0, g = r0 + float(i) * 2.39996; vec3 v = at(vUv + vec2(cos(g), sin(g)) * sqrt(t) * sc) - p; float l = length(v) + 1e-4; sum += max(0.0, dot(n, v) / l - 0.12) * max(0.0, 1.0 - l * l / (R * R)); }
      gl_FragColor = vec4(vec3(clamp(1.0 - sum / 14.0 * 3.2, 0.0, 1.0)), 1.0); }`, { tD: A.uD, uI: A.uI, uPx: A.uPx, uK: A.uK });
    A.blur = mk(`uniform sampler2D tA; uniform vec2 uPx; void main() { float z = at(vUv).z, s = 0.0, w = 0.0; for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { vec2 u = vUv + (vec2(float(x), float(y)) + 0.5) * uPx; float k = max(0.001, 1.0 - abs(at(u).z - z) * 5.0); s += texture2D(tA, u).r * k; w += k; } gl_FragColor = vec4(vec3(s / w), 1.0); }`, { tD: A.uD, uI: A.uI, uPx: A.uPx, tA: { value: null } });
  }
  if (A.w !== W || A.h !== H) { A.w = W; A.h = H; for (const k of ['a', 'b']) { if (A[k]) A[k].dispose(); A[k] = new T.WebGLRenderTarget(W, H, { depthBuffer: false }); } A.uPx.value.set(1 / W, 1 / H); }
  A.uD.value = D; A.uI.value.copy(V25.cam.projectionMatrixInverse); A.uK.value = V25.cam.projectionMatrix.elements[5] / 2;
  v25Pass(A.mat, A.a); A.blur.uniforms.tA.value = A.a.texture; v25Pass(A.blur, A.b); B.comp.uniforms.tAO.value = A.b.texture; return GAME_ULTRA.ao;
}
if (GAME === 'play' && gameQ() === 'ultra') gameUltraSet(true);

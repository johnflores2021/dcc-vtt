/* ---------- v.0536 (GM request: full 3D struggles on the laptop, where the game is mostly played): 💡 Light 3D ----------
   Same board, walls, doors, figures, camera and spell effects as full 3D, but torchlight is PAINTED instead of worked out live:
   • The light map: a tiny picture of the board, 2 x 2 dots per square, holding how much light (and what colour) reaches each spot.
     It uses the rules' own line of sight (`clearSight` against `sightWalls`), so walls and closed doors stop light. It's painted
     again only when something changes (a torch comes, goes or moves; a door opens), and only the torch that changed is worked out
     again. A change fades in over a fraction of a second, so a carried torch glides.
   • Surfaces then need one look into that picture per pixel, however many torches there are. No live lights, no shadow maps, no
     stone relief, haze or glow passes; each torch gets a soft halo instead. A slow ripple in the painted light keeps it alive.
   ⚙️ Toggles → 💡 Light 3D switches it per device (off unless chosen); ⚡ auto quality (1583) also turns it on from its 2nd step.
   It's the same materials with another shader, so it switches live. Look only: rules, fog and what players may see are unchanged. */
const V25L_KEY = 'dccvtt.light25d', V25L_S = 2; // dots per square, each way
const v25LightWanted = () => { try { return localStorage.getItem(V25L_KEY) === 'on'; } catch (e) { return false; } };
const v25LightNow = () => v25LightWanted() || V25A.level >= 2;
const V25L = { on: false, mats: [], parts: new Map(), key: '', cur: null, to: null, w: 0, h: 0, u: { uLm: { value: null }, uAmb: { value: null }, uSky: { value: null }, uGnd: { value: null }, uT: { value: 0 } } };
// the light shader for every surface v25Vis (1578) dresses. The vertex side stays Three's; vN25 is the way the surface faces
function v25LightFS(opt) {
  return `#include <common>
    #include <uv_pars_fragment>
    #include <map_pars_fragment>
    #include <alphatest_pars_fragment>
    #ifdef USE_COLOR
      varying vec3 vColor;
    #endif
    varying vec3 vV25, vN25; varying vec2 vC25; uniform vec3 diffuse; uniform float opacity;
    uniform sampler2D uVis, uLm; uniform vec2 uDims; uniform float uOn, uT; uniform vec3 uAmb, uSky, uGnd;
    ${opt.glow ? 'uniform sampler2D uGlow;' : ''}
    ${V25_CUT_GLSL}
    void main() {
      float vis = 1.0; ${opt.plain ? '' : 'if (uOn > 0.5) vis = texture2D(uVis, vV25.xz / uDims).r;'}
      ${opt.cut ? `if (v25Cut(vC25) && vV25.y > ${(V25_CUT_Y + 0.002).toFixed(3)}) discard;` : ''}${opt.lid ? `if (vV25.y > ${(V25_H - 0.004).toFixed(3)}) discard;` : ''}
      vec4 diffuseColor = vec4(diffuse, opacity);
      #include <map_fragment>
      #include <alphatest_fragment>
      #ifdef USE_COLOR
        diffuseColor.rgb *= vColor; // v.0548: shade deep in a wall
      #endif
      vec3 N = normalize(vN25), E = texture2D(uLm, (vV25.xz + N.xz * 0.3) / uDims).rgb; // walls read the light on the floor in front of them
      float up = clamp(N.y, 0.0, 1.0), y = vV25.y;
      E *= mix(mix(1.25, 0.4, smoothstep(0.7, ${V25_H.toFixed(2)}, y)), 1.0, up) * (1.0 - step(0.5, up) * step(${(V25_H - 0.1).toFixed(2)}, y)); // torches hang below the wall tops, so roofs get none
      E *= 0.95 + 0.05 * sin(uT * 5.3 + vV25.x * 0.7) * sin(uT * 3.1 + vV25.z * 0.9);
      vec3 c = diffuseColor.rgb * (uAmb + mix(uGnd, uSky, 0.5 * N.y + 0.5) + E);${opt.glow ? ' c += texture2D(uGlow, vMapUv).rgb * 1.3;' : ''}
      ${opt.cap ? `if (!gl_FrontFacing) c = diffuseColor.rgb * 0.24;` : ''}
      gl_FragColor = vec4(c * vis, diffuseColor.a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
}
function v25LightSync() { // before each frame's updates: is this screen on Light 3D right now?
  const T = V25.T, u = V25L.u; if (!u.uAmb.value) { ['uAmb', 'uSky', 'uGnd'].forEach(k => { u[k].value = new T.Color(); }); u.uLm.value = new T.DataTexture(new Uint8Array(4), 1, 1); u.uLm.value.needsUpdate = true; }
  const want = v25LightNow(); if (want === V25L.on) return; V25L.on = want;
  V25L.mats = V25L.mats.filter(r => { const m = r.deref(); if (m) m.needsUpdate = true; return m; }); // same materials, other shader
  V25.lightKey = null; V25L.key = ''; V25.dirty = V25.shadowsDirty = true; // the lights are set up again for the new way
}
function v25LightPart(L, cols, rows, walls, rock) { // what one light adds, dot by dot (kept until it or the walls change)
  const S = V25L_S, Q = v25Lamp(L), lx = num(L.x), ly = num(L.y), R = Math.max(2, num(L.r, 4) * 2.4 * Q.far), x0 = Math.max(0, Math.floor((lx - R) * S)), y0 = Math.max(0, Math.floor((ly - R) * S)), x1 = Math.min(cols * S, Math.ceil((lx + R) * S)), y1 = Math.min(rows * S, Math.ceil((ly + R) * S));
  const w = Math.max(0, x1 - x0), h = Math.max(0, y1 - y0), v = new Float32Array(w * h), amp = Q.base / Math.PI;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const px = (x0 + i + 0.5) / S, py = (y0 + j + 0.5) / S, d = Math.hypot(px - lx, py - ly);
    if (d >= R || rock.has(Math.floor(py) * cols + Math.floor(px)) || !clearSight(lx, ly, px, py, walls)) continue;
    const D = Math.hypot(d, 0.85), f = 1 - (D / R) ** 4; if (f > 0) v[j * w + i] = amp * D ** -Q.fade * f * f * Math.max(0.42, 0.85 / D); // the full board's falloff; a little kinder far out, where relief and bounce helped it
  }
  return { x0, y0, w, h, v };
}
function v25LightMap() { // paint the picture again if any light, wall or door changed
  if (!V25L.on) return; const T = V25.T, S = V25L_S, cols = num(state.map.cols), rows = num(state.map.rows), u = V25L.u; if (!cols || !rows) return;
  const pi = 1 / Math.PI; u.uAmb.value.copy(V25.amb.color).multiplyScalar(V25.amb.intensity * pi); u.uSky.value.copy(V25.hemi.color).multiplyScalar(V25.hemi.intensity * pi); u.uGnd.value.copy(V25.hemi.groundColor).multiplyScalar(V25.hemi.intensity * pi);
  V25U.uDims.value.set(cols, rows); // boards without fog of war need the size too
  const env = cols + 'x' + rows + '|' + v25WallsKey(false) + '|' + V25.rockKey, key = env + '|' + V25.lightKey; if (key === V25L.key) return; V25L.key = key;
  const rock = V25.rockSet || new Set(), W = cols * S, H = rows * S, sum = new Float32Array(W * H * 3), keep = new Map(); let walls = null;
  for (const e of V25.lights) {
    const L = e.src, k = [env, num(L.x).toFixed(2), num(L.y).toFixed(2), L.r, L.obj ? 1 : 0, v25Lamp(L).far].join('|'); let p = keep.get(k) || V25L.parts.get(k);
    if (!p) { walls = walls || sightWalls(); p = v25LightPart(L, cols, rows, walls, rock); } keep.set(k, p);
    for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) { const a = p.v[j * p.w + i]; if (!a) continue; const o = ((p.y0 + j) * W + p.x0 + i) * 3; sum[o] += a * e.col.r; sum[o + 1] += a * e.col.g; sum[o + 2] += a * e.col.b; }
  }
  V25L.parts = keep;
  // soften edges a little; the outer dots of rock copy the floor beside them, so light runs right up to the wall instead of fading short of it
  const solid = (x, y) => x < 0 || y < 0 || x >= W || y >= H || rock.has(((y / S) | 0) * cols + ((x / S) | 0)), to = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let r = 0, g = 0, b = 0, n = 0; const me = solid(x, y);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if (solid(x + i, y + j)) continue; const k = me ? (i && j ? 0.2 : 1) : (i || j ? 1 : 4), o = ((y + j) * W + x + i) * 3; r += sum[o] * k; g += sum[o + 1] * k; b += sum[o + 2] * k; n += k; }
    if (n) { const o = (y * W + x) * 3; to[o] = r / n; to[o + 1] = g / n; to[o + 2] = b / n; } }
  if (V25L.w !== W || V25L.h !== H || !V25L.cur) { // a new board: start with its light on, no fade
    V25L.w = W; V25L.h = H; V25L.cur = Float32Array.from(to); if (u.uLm.value) u.uLm.value.dispose();
    const t = new T.DataTexture(new Uint16Array(W * H * 4), W, H, T.RGBAFormat, T.HalfFloatType); t.magFilter = t.minFilter = T.LinearFilter; u.uLm.value = t; V25L.put = true;
  }
  V25L.to = to; V25L.fade = true;
}
function v25LightTick(dt, now) { // fade toward the newest picture, and hand it to the graphics card while it changes
  if (!V25L.on) return; V25L.u.uT.value = (now / 1000) % 1000; if (!V25L.fade || !V25L.cur) return;
  const c = V25L.cur, t = V25L.to, k = V25L.put ? 1 : Math.min(1, dt * 9), d = V25L.u.uLm.value.image.data, H = V25.T.DataUtils.toHalfFloat; let far = 0; V25L.put = false;
  for (let i = 0, o = 0; i < c.length; i += 3, o += 4) for (let q = 0; q < 3; q++) { const g = t[i + q] - c[i + q]; if (g) { const a = Math.abs(g); c[i + q] = a < 0.004 ? t[i + q] : c[i + q] + g * k; if (a * (1 - k) > far) far = a * (1 - k); } d[o + q] = H(Math.min(8, c[i + q])); }
  V25L.u.uLm.value.needsUpdate = true; V25.dirty = true; if (far < 0.004) V25L.fade = false;
}
function v25Halo(col, seed) { // the glow round a flame: one soft see-through disc instead of the full board's blur passes
  const T = V25.T, mat = new T.ShaderMaterial({ uniforms: { uCol: { value: col }, uT: V25L.u.uT, uS: { value: seed }, uVis: V25U.uVis, uDims: V25U.uDims, uOn: V25U.uOn }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `uniform sampler2D uVis; uniform vec2 uDims; uniform float uOn, uT, uS; varying vec2 vUv; varying float vA; void main() { vUv = uv * 2.0 - 1.0; vec4 c = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0); vec3 room = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
      vA = (uOn > 0.5 ? smoothstep(0.6, 1.0, texture2D(uVis, (c.xz + room.xz * 0.35) / uDims).r) : 1.0) * (0.9 + 0.1 * sin(uT * 7.3 + uS)); vec4 v = viewMatrix * c; v.xy += position.xy * 1.7; v.z += 0.25; gl_Position = projectionMatrix * v; }`,
    fragmentShader: 'uniform vec3 uCol; varying vec2 vUv; varying float vA; void main() { float r = max(0.0, 1.0 - length(vUv)); gl_FragColor = vec4(uCol * r * r * r * 0.5 * vA, 1.0); }' });
  const m = new T.Mesh(V25.flameGeo, mat); m.frustumCulled = false; m.renderOrder = 19; m.userData.own = true; return m;
}
function v25LightToggle() {
  const on = !v25LightWanted(); try { localStorage.setItem(V25L_KEY, on ? 'on' : 'off'); } catch (e) {}
  if (!on && V25A.level >= 2) v25AutoSet(0, performance.now()); // asked for the full board: auto quality judges it afresh
  Object.assign(V25A, { hold: false, hist: [] }); if (V25.r) { V25.r.setPixelRatio(v25Ratio()); v25Size(); }
  toast(on ? '💡 Light 3D on (this screen): painted torchlight, much easier on laptops' : '💡 Light 3D off (this screen): full 3D lighting');
  if (!IS_PLAYER) try { renderChrome(); } catch (e) {}
}
/* ---------- v.0536 (GM request: ditch the moving fog effect for now; "do we have a non moving alternative?"): 🌫️ still fog ----------
   💨 The drifting smoke now starts OFF on every screen (new remembered key; the switch stays). In its place one flat sheet of mist
   lies just above the wall tops: thick where nobody has explored, a thin veil over explored-but-unseen, none in sight. It never
   moves, so it never makes the board redraw. On players' screens unexplored ground is still solid black underneath, so it gives
   nothing away; the GM sees it at half strength. ⚙️ Toggles → 🌫️ Still fog, per device, on unless switched off. */
const V25M_KEY = 'dccvtt.mist25d';
const v25MistWanted = () => { try { return localStorage.getItem(V25M_KEY) !== 'off'; } catch (e) { return true; } };
function v25Mist() {
  const T = V25.T, cols = num(state.map.cols), rows = num(state.map.rows), want = !!(v25MistWanted() && !v25SmokeWanted() && state.fog && state.fog.on && cols && rows);
  if (V25.mist && V25.mist.visible !== want) { V25.mist.visible = want; V25.dirty = true; } if (!want) return;
  const key = cols + 'x' + rows; if (V25.mistKey === key) return; V25.mistKey = key;
  if (V25.mist) { V25.scene.remove(V25.mist); V25.mist.geometry.dispose(); V25.mist.material.dispose(); }
  const mat = new T.ShaderMaterial({ uniforms: { uVis: V25U.uVis, uDims: V25U.uDims, uNoise: { value: v25SmokeNoise() }, uK: { value: IS_PLAYER ? 1 : 0.5 } }, transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 vXZ; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vXZ = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D uVis, uNoise; uniform vec2 uDims; uniform float uK; varying vec2 vXZ; void main() {
      vec2 over = max(max(-vXZ, vXZ - uDims), 0.0); float vis = over.x + over.y > 0.0 ? 0.0 : texture2D(uVis, vXZ / uDims).r;
      float dens = (1.0 - smoothstep(0.0, 0.55, vis)) * (1.0 - smoothstep(1.0, 6.0, length(over))); if (dens < 0.004) discard;
      float a = texture2D(uNoise, vXZ * 0.011).r, n = smoothstep(0.2, 0.85, texture2D(uNoise, vXZ * 0.021 + a * 0.12).r * 0.7 + texture2D(uNoise, vXZ * 0.047 + 0.3).r * 0.3);
      vec3 col = mix(vec3(0.004, 0.005, 0.007), vec3(0.026, 0.030, 0.041), n); gl_FragColor = vec4(col, dens * mix(0.7, 0.95, n) * uK); }` });
  const m = V25.mist = new T.Mesh(new T.PlaneGeometry(cols + 12, rows + 12), mat); m.rotation.x = -Math.PI / 2; m.position.set(cols / 2, V25_H + 0.04, rows / 2); m.renderOrder = 10; V25.scene.add(m); V25.dirty = true;
}
function v25MistToggle() {
  const on = !v25MistWanted(); try { localStorage.setItem(V25M_KEY, on ? 'on' : 'off'); } catch (e) {}
  toast(on ? '🌫️ Still fog on (this screen)' + (v25SmokeWanted() ? ': it shows once 💨 moving smoke is off' : '') : '🌫️ Still fog off (this screen): plain dark'); if (!IS_PLAYER) try { renderChrome(); } catch (e) {}
}

/* ---------- v.0507 (GM: "lets start moving stuff over and we can refine it over time"): 🎆 combat effects in the 3D view ----------
   The fights' effects were drawn on the 2D board only, so in 3D a hit, a death or a spell zone showed nothing. First pass: move
   them over as they are, nicer 3D versions later, one at a time. Nothing here decides anything: it only shows what the 2D
   effects already show, on the same screens, at the same moments.
   • Floor effects: the 2D board's effect canvases (blood pools and spray, spell zones, buff auras, movement trails, hit bursts,
     the dynamite throw and blast: `#bloodLayer`, `#fxUnder`, `#bloodSpray`, `#fxOver`, which keep drawing while 3D is up) are
     copied onto one picture laid on the 3D floor, like the move area. On players' screens it fades with the fog.
   • Damage numbers (`state.floats`) rise from above the 3D figure's head instead of the hidden 2D token.
   • A hit (`juiceHit`: Health went down) shakes the 3D figure and flashes it red.
   • A death (`juiceDie`) bursts into glowing shards with a ring on the floor, in the token's colour (red for Mobs).
   Animations off (⚙️ Toggles, `state.fxOff`) skips shake and shards, as in 2D. */
const V25X = { cv: null, tex: null, mesh: null, key: '', at: 0, live: 0, floats: [], shakes: new Map(), bursts: [], layer: null, ov: { img: null, seq: 0, src: null, dirty: true, obs: null } };
/* ---------- v.0508 (GM picked "explosion and plan markers" as the next thing to move over): the 2D board's marker layer in 3D ----------
   Everything the 2D board draws into its `#overlay` picture now shows on the 3D floor too: 💣 the throw range and blast /
   splash squares while aiming and after a bang, the Mobs' declared plans (move ghosts with their dashed path, area templates,
   attack lines and name tags), the GM's selection line and distance, unseen-attacker ghosts and pings on players' screens,
   the 💡 orb and 🌀 Puddle Jumper markers. It is the same picture the 2D board already filtered for this screen (players get
   no more than in 2D), turned into an image whenever it changes and laid on the floor under the fog fade. Aim lines (1408's
   `.aimLine`) are left out: 3D draws its own. Still pictures for now: the 2D markers' pulsing doesn't carry over. */
function v25FxOverlay() {
  const O = V25X.ov, svg = document.getElementById('overlay'); if (!svg) return;
  if (O.src !== svg) { // watch the layer: it's redrawn by renderBoard and several later layers
    if (O.obs) O.obs.disconnect(); O.src = svg; O.dirty = true; O.pic = '';
    O.obs = new MutationObserver(() => { O.dirty = true; }); O.obs.observe(svg, { childList: true, subtree: true, attributes: true, characterData: true });
  }
  if (!O.dirty) return; O.dirty = false; const pic = svg.getAttribute('width') + '|' + svg.getAttribute('height') + '|' + svg.innerHTML; if (pic === O.pic && !/expFade/.test(pic)) return; O.pic = pic; // v.0598: written again with the same picture (every step of a walk does that): nothing to redraw
  const W = num(svg.getAttribute('width')), H = num(svg.getAttribute('height')), seq = ++O.seq;
  const cl = svg.cloneNode(true); cl.querySelectorAll('.aimLine, .v25geom').forEach(e => e.remove());
  if (!W || !H || !cl.childElementCount) { O.img = null; return; }
  // the blast area fades out after a bang (a CSS animation in 2D, which a still picture can't play): redrawn ~12 times a second
  const fade = cl.querySelector('.expArea[style*="expFade"]'), b = state.boom;
  if (fade && b) { const p = (Date.now() - b.t) / 3200; fade.removeAttribute('style'); fade.setAttribute('opacity', Math.max(0, 1 - p * p).toFixed(2));
    if (p < 1) setTimeout(() => { O.dirty = true; V25.dirty = true; }, 80); }
  cl.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); cl.removeAttribute('style'); cl.removeAttribute('class');
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(cl)], { type: 'image/svg+xml' })), img = new Image();
  img.onload = () => { URL.revokeObjectURL(url); if (seq !== O.seq) return; O.img = img; V25X.key = ''; /* redraw the floor picture with it */ V25.dirty = true; };
  img.onerror = () => { URL.revokeObjectURL(url); };
  img.src = url;
}
// the GM's wall / light outlines (geomSVG) stay off the 3D floor: the real walls and torches show there
geomSVG = (orig => function () { const s = orig.apply(this, arguments); return s ? `<g class="v25geom">${s}</g>` : s; })(geomSVG);
// ----- the floor picture -----
function v25FxFloor(now) {
  const T = V25.T, m = state.map, cols = num(m.cols), rows = num(m.rows), c = num(m.cell, 70) || 70; if (!cols || !rows) return;
  let busy = false; try { busy = fxNeedsLoop() || !!fxRaf || (typeof SPRAY !== 'undefined' && SPRAY.length > 0); } catch (e) {}
  let bs = ''; try { bs = bloodSig; } catch (e) {}
  v25FxOverlay();
  const key = [cols, rows, c, num(m.offX), num(m.offY), bs, V25X.ov.seq].join('|'), changed = key !== V25X.key;
  if (!busy && !changed && !V25X.live) return;
  if (!changed && now - V25X.at < 33) return; // about 30 times a second while something moves
  V25X.live = busy || changed ? 3 : V25X.live - 1; // a few more draws once it stops, so the last frame of an effect is cleared
  V25X.key = key; V25X.at = now;
  const k = clamp(Math.floor(2048 / Math.max(cols, rows)), 12, 48), W = cols * k, H = rows * k;
  const cv = V25X.cv || (V25X.cv = document.createElement('canvas')), fresh = cv.width !== W || cv.height !== H;
  if (fresh) { cv.width = W; cv.height = H; }
  const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
  g.setTransform(k / c, 0, 0, k / c, -num(m.offX) * k / c, -num(m.offY) * k / c);
  let any = false;
  for (const id of ['bloodLayer', 'fxUnder', 'bloodSpray', 'fxOver']) { const s = document.getElementById(id); if (s && s.width && s.height) { g.drawImage(s, 0, 0); any = true; } }
  if (V25X.ov.img) { g.drawImage(V25X.ov.img, 0, 0); any = true; } // v.0508: the 2D board's markers on top, as in 2D
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (!any) { if (V25X.mesh) V25X.mesh.visible = false; return; }
  if (fresh || !V25X.mesh) {
    if (V25X.mesh) { V25.scene.remove(V25X.mesh); V25X.mesh.geometry.dispose(); }
    if (V25X.tex) V25X.tex.dispose();
    const tex = V25X.tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = v25Aniso();
    let mat = V25X.mesh && V25X.mesh.material;
    if (!mat) {
      mat = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false });
      mat.onBeforeCompile = sh => { // players: nothing shows on ground the party hasn't explored (same as the move area)
        Object.assign(sh.uniforms, { uVis: V25U.uVis, uDims: V25U.uDims, uOn: V25U.uOn });
        sh.vertexShader = 'varying vec2 vW25;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vW25 = (modelMatrix * vec4(transformed, 1.0)).xz;');
        sh.fragmentShader = 'varying vec2 vW25;\nuniform sampler2D uVis;\nuniform vec2 uDims;\nuniform float uOn;\n' + sh.fragmentShader.replace('#include <dithering_fragment>',
          '#include <dithering_fragment>\n  if (uOn > 0.5) gl_FragColor.a *= texture2D(uVis, vW25 / uDims).r;');
      };
      mat.customProgramCacheKey = () => 'v25fx';
    }
    mat.map = tex; mat.needsUpdate = true;
    V25X.mesh = new T.Mesh(new T.PlaneGeometry(cols, rows).rotateX(-Math.PI / 2), mat);
    V25X.mesh.position.set(cols / 2, 0.012, rows / 2); V25X.mesh.renderOrder = 1; V25.scene.add(V25X.mesh);
  } else V25X.tex.needsUpdate = true;
  V25X.mesh.visible = true; V25.dirty = true;
}
// ----- where a token's head is on screen -----
function v25Head(id, fx, fy) {
  const t = tok(id), o = t && V25.toks.get(id), sz = Math.max(1, num(t && t.size, 1));
  const p = o ? o.g.position : { x: num(fx) + 0.5, z: num(fy) + 0.5 }, h = o ? (o.figs && !o.top ? V25_FIG_H * sz * (o.figH || 1) + 0.12 : 0.95 * sz) : 0.9; // v.0522: a low animal's head is lower
  const v = new V25.T.Vector3(p.x, h + (p.y || 0), p.z).project(V25.cam); // v.0513: + the ground it stands on
  return v.z > 1 ? null : { x: (v.x + 1) / 2, y: (1 - v.y) / 2 };
}
function v25FloatLayer() {
  if (V25X.layer && V25X.layer.isConnected) return V25X.layer;
  const l = V25X.layer = document.createElement('div'); l.id = 'v25Floats'; V25.el.appendChild(l); return l;
}
renderFloats = (orig => function () {
  if (!V25.on || !V25.el) return orig.apply(this, arguments);
  const fresh = (state.floats || []).filter(f => !floatSeen.has(f.id)); // the 2D board still gets its copy (switching views mid-fight, the scenarios)
  const r = orig.apply(this, arguments);
  for (const f of fresh) {
    if (!floatSeen.has(f.id)) continue; // held back by an earlier layer (no early reveals: it waits for the hit to land)
    if (Date.now() - f.t > 2500 || (IS_PLAYER && f.hide)) continue;
    const el = document.createElement('div'); el.className = 'floatTxt' + (/^[A-Z]/.test(f.text) ? ' word' : ''); el.textContent = f.text;
    el.style.color = f.color; el.style.fontSize = '30px'; v25FloatLayer().appendChild(el);
    const q = { el, id: f.tokenId, x: f.x, y: f.y }; V25X.floats.push(q);
    setTimeout(() => { el.remove(); V25X.floats = V25X.floats.filter(z => z !== q); }, 3000);
  }
  return r;
})(renderFloats);
function v25FxFloats() {
  if (!V25X.floats.length) return;
  const cv = V25.r.domElement, W = cv.clientWidth, H = cv.clientHeight, ox = cv.offsetLeft, oy = cv.offsetTop;
  for (const q of V25X.floats) {
    const s = v25Head(q.id, num(q.x) - 0.5, q.y); q.el.style.display = s ? '' : 'none';
    if (s) { q.el.style.left = (ox + s.x * W).toFixed(1) + 'px'; q.el.style.top = (oy + s.y * H).toFixed(1) + 'px'; }
  }
}
// ----- hits and deaths -----
juiceHit = (orig => function (t) { const r = orig.apply(this, arguments); if (V25.on && t) { V25X.shakes.set(t.id, performance.now()); V25.dirty = true; } return r; })(juiceHit);
juiceDie = (orig => function (t) { const r = orig.apply(this, arguments); if (V25.on && t) try { v25Burst(t); } catch (e) { console.warn('2.5D death', e); } return r; })(juiceDie);
const V25_RED = { r: 1, g: 0.18, b: 0.18 };
function v25FxShakes(now) {
  for (const [id, t0] of V25X.shakes) {
    const o = V25.toks.get(id), age = now - t0;
    if (!o || age > 700) { if (o) o.sp.position.x = 0; V25X.shakes.delete(id); V25.dirty = true; continue; }
    const k = 1 - age / 700; o.sp.position.x = Math.sin(age / 16) * 0.07 * k * (age < 450 ? 1 : (700 - age) / 250); // a hard jolt that settles
    const f = Math.max(0, 1 - age / 420) * 0.75, col = o.sp.material.color; // red flash over the light colour set this frame
    col.setRGB(col.r + (V25_RED.r * 1.4 - col.r) * f, col.g + (V25_RED.g - col.g) * f, col.b + (V25_RED.b - col.b) * f);
    V25.dirty = true;
  }
}
function v25Burst(t) { // glowing shards and a ring, like the 2D shatter (0950-juice.js)
  const T = V25.T, sz = Math.max(1, num(t.size, 1)), cx = num(t.x) + sz / 2, cz = num(t.y) + sz / 2, col = t.kind === 'mob' ? '#f43f5e' : (t.color || '#22d3ee');
  V25X.geo = V25X.geo || new T.PlaneGeometry(1, 1);
  const g = new T.Group(), parts = [], n = 14 + sz * 4, h = 0.55 * sz;
  for (let i = 0; i < n; i++) {
    const mat = new T.MeshBasicMaterial({ color: i % 3 ? col : '#fde68a', transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, side: T.DoubleSide });
    const m = new T.Mesh(V25X.geo, mat), s = (0.1 + Math.random() * 0.12) * sz; m.scale.set(s, s * 0.5, 1); m.position.set(cx, h, cz); m.renderOrder = 4;
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.5, sp = (0.9 + Math.random() * 1.1) * sz;
    parts.push({ m, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: 1.2 + Math.random() * 1.4, spin: (Math.random() - 0.5) * 14, delay: Math.random() * 60 }); g.add(m);
  }
  const ring = new T.Mesh(new T.RingGeometry(0.85, 1, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: col, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }));
  ring.position.set(cx, 0.03, cz); ring.renderOrder = 4; g.add(ring);
  if (!V25X.glow) { // a soft round glow (a plain square would show its edges)
    const gc = document.createElement('canvas'); gc.width = gc.height = 64; const gg = gc.getContext('2d'), rg = gg.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.35, 'rgba(255,245,220,.55)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); gg.fillStyle = rg; gg.fillRect(0, 0, 64, 64);
    V25X.glow = new T.CanvasTexture(gc); V25X.glow.colorSpace = T.SRGBColorSpace;
  }
  const flash = new T.Mesh(V25X.geo, new T.MeshBasicMaterial({ map: V25X.glow, color: '#ffffff', transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }));
  flash.position.set(cx, h, cz); flash.renderOrder = 4; g.add(flash);
  g.position.y = v25LiftTok(cx, cz, sz); V25.scene.add(g); V25X.bursts.push({ g, parts, ring, flash, sz, t0: performance.now(), dur: 1200 }); V25.dirty = true;
}
function v25FxBursts(now) {
  for (let i = V25X.bursts.length - 1; i >= 0; i--) {
    const b = V25X.bursts[i], age = now - b.t0, p = age / b.dur;
    if (p >= 1) { V25.scene.remove(b.g); b.g.traverse(x => { if (x.material) x.material.dispose(); if (x.geometry && x.geometry !== V25X.geo) x.geometry.dispose(); }); V25X.bursts.splice(i, 1); continue; }
    const cx = b.ring.position.x, cz = b.ring.position.z, h = 0.55 * b.sz;
    for (const q of b.parts) {
      const s = Math.max(0, age - q.delay) / 1000;
      q.m.position.set(cx + q.vx * s, Math.max(0.03, h + q.vy * s - 4.5 * s * s), cz + q.vz * s);
      q.m.quaternion.copy(V25.cam.quaternion); q.m.rotateZ(q.spin * s); q.m.material.opacity = Math.max(0, 1 - p * 1.1);
    }
    const r = (0.3 + 2.1 * Math.min(1, p * 1.6)) * b.sz; b.ring.scale.set(r, 1, r); b.ring.material.opacity = 0.9 * (1 - p);
    const f = Math.max(0, 1 - p * 4); b.flash.quaternion.copy(V25.cam.quaternion); b.flash.scale.setScalar((0.6 + 1.4 * (1 - f)) * b.sz); b.flash.material.opacity = f;
    V25.dirty = true;
  }
}
// ----- every 3D frame, after the tokens and the play marks -----
v25PlayFrame = (orig => function (now) {
  orig.apply(this, arguments);
  try { v25FxFloor(now); v25FxShakes(now); v25FxBursts(now); v25FxFloats(); } catch (e) { console.warn('2.5D fx', e); }
})(v25PlayFrame);
document.head.insertAdjacentHTML('beforeend', `<style>
  #v25Floats { position: absolute; inset: 0; pointer-events: none; z-index: 3; overflow: hidden }
  #v25Floats .floatTxt { position: absolute }
</style>`);

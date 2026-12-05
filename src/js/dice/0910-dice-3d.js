/* ---------- v.0059: 3D physics dice ---------- */
// ===== Dice: each d20 in an open roll is thrown across the screen (GM, TV and decks) and lands on the number the roll engine already chose =====
// The roll is decided first, as always. The throw is simulated ahead of time, then the number is painted on whichever face ends up on top,
// so the physics stays natural and the result never changes. three.js and cannon-es load from jsdelivr; if they can't load, the numbers flicker instead.
const DICE_LIBS = { three: 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js', cannon: 'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js' };
const DICE = { lib: null, loading: null, failed: false, seen: null, gfx: null, run: 0 };
const diceOn = () => !state.fxOff && !state.diceOff && (IS_PLAYER || !state.gmDiceOff); // v.0132: the GM screen rolls them too (Toggles → 🎲 Dice on my GM screen turns them off); v.0075: the GM screen skipped the 3D dice unless turned on (Toggles → 🎲 Dice on my GM screen)
function diceLoad() {
  if (DICE.lib || DICE.failed) return Promise.resolve(DICE.lib);
  return DICE.loading || (DICE.loading = Promise.all([import(DICE_LIBS.three), import(DICE_LIBS.cannon)])
    .then(([THREE, CANNON]) => (DICE.lib = { THREE, CANNON })).catch(e => { DICE.failed = true; console.warn('3D dice unavailable', e); return null; }));
}
function diceFromRoll(r) { // the d20s of the open roll: [{ v, kept }]
  if (!r) return [];
  if (r.batch) return (r.items || []).map(k => state.evades[k] || (r.view || {})[k]).filter(Boolean)
    .flatMap(e => (e.dice || []).map((d, i) => ({ v: d, kept: e.dice.length === 1 || (d === e.nat && e.dice.indexOf(e.nat) === i) }))).slice(0, 8);
  return (r.dice || []).map((d, i) => ({ v: d, kept: r.dice.length === 1 || (d === r.kept && r.dice.indexOf(r.kept) === i) }));
}
const diceKey = r => { const ds = diceFromRoll(r); return ds.length ? `${r.id}|${ds.map(d => d.v).join(',')}|${(r.rerollPick && r.rerollPick.n) || ''}` : ''; }; // v.0146: an AI Favor reroll always plays, even when it lands on the same number
function diceWatch() {
  const k = diceKey(state.roll);
  if (DICE.seen === null) { DICE.seen = new Set(k ? [k] : []); if (diceOn()) diceLoad(); return; } // v.0075: the 3D libraries only load on screens that show dice // a roll already open when this screen loads isn't replayed
  if (!k || DICE.seen.has(k)) return; DICE.seen.add(k);
  if (!diceOn()) return;
  const c = tok(state.roll.crawlerId); diceThrow(diceToThrow(state.roll), c && c.color);
}
function diceHold(on) { document.body.classList.toggle('diceRolling', !!on); clearTimeout(diceHold.t); if (on) diceHold.t = setTimeout(() => document.body.classList.remove('diceRolling'), 16000); } // v.0066: a slow-motion throw + 3.9 s glow + the flight to the card
async function diceThrow(dice, color) {
  const run = ++DICE.run; diceHold(true);
  const lib = await diceLoad(); if (run !== DICE.run) return;
  if (!lib) { diceFlicker(); return; }
  if (!innerWidth || !innerHeight || document.hidden) { diceHold(false); return; } // a hidden or zero-size window just shows the numbers
  try { diceScene(lib, dice, color, run); } catch (e) { console.warn('dice', e); diceHold(false); }
}
function diceFlicker() { // no 3D: the roll card's numbers spin for a moment
  const els = [...document.querySelectorAll('#rollCard .die')], real = els.map(e => e.textContent); let n = 0;
  diceHold(false); if (!els.length) return;
  const t = setInterval(() => { els.forEach(e => { e.textContent = 1 + Math.floor(Math.random() * 20); }); if (++n > 9) { clearInterval(t); els.forEach((e, i) => { e.textContent = real[i]; }); } }, 60);
}
function diceGfx(THREE) { // one renderer, camera, lights and d20 shape for the page
  if (DICE.gfx) return DICE.gfx;
  const cv = document.createElement('canvas'); cv.id = 'diceStage'; document.body.appendChild(cv);
  const renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, .1, 200);
  camera.position.set(0, 30, 9); camera.lookAt(0, 0, 0);
  scene.add(new THREE.AmbientLight(0xffffff, .55));
  const key = new THREE.DirectionalLight(0xffe6b0, 1.6); key.position.set(-8, 24, 10); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 1, far: 80 }); scene.add(key);
  const rim = new THREE.DirectionalLight(0x67e8f9, .5); rim.position.set(10, 8, -12); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: .35 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const R = 1.25, geo = new THREE.IcosahedronGeometry(R, 0); // 20 faces, 3 vertices each
  const pos = geo.getAttribute('position'), uv = new Float32Array(pos.count * 2), U = [[.5, .93], [.07, .18], [.93, .18]];
  geo.clearGroups(); for (let f = 0; f < 20; f++) { geo.addGroup(f * 3, 3, f); for (let k = 0; k < 3; k++) { uv[(f * 3 + k) * 2] = U[k][0]; uv[(f * 3 + k) * 2 + 1] = U[k][1]; } }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const verts = [], faces = [], normals = [], ups = [], idx = new Map();
  for (let f = 0; f < 20; f++) {
    const tri = [0, 1, 2].map(k => { const i = f * 3 + k, x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), key = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`;
      if (!idx.has(key)) { idx.set(key, verts.length); verts.push([x, y, z]); } return idx.get(key); });
    faces.push(tri);
    const [a, b, c] = tri.map(i => new THREE.Vector3(...verts[i])); normals.push(b.clone().sub(a).cross(c.clone().sub(a)).normalize()); ups.push(a.clone().sub(a.clone().add(b).add(c).multiplyScalar(1 / 3)).normalize()); // ups: toward the top of the number
  }
  DICE.gfx = { cv, renderer, scene, camera, geo, verts, faces, normals, ups, R, tex: {}, meshes: [] };
  window.addEventListener('resize', () => { if (DICE.gfx) diceSize(); });
  return DICE.gfx;
}
function diceSize() { const G = DICE.gfx; G.renderer.setSize(innerWidth, innerHeight, false); G.camera.aspect = innerWidth / Math.max(1, innerHeight); G.camera.updateProjectionMatrix(); G.camera.updateMatrixWorld(); } // the tray is measured from the camera before the first frame is drawn
function diceTex(THREE, n, style) { // a face: the number in the middle of its triangle
  const G = DICE.gfx, k = n + '|' + style; if (G.tex[k]) return G.tex[k];
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
  const body = style === 'dim' ? '#2a2a33' : style === 'crit' ? '#3b2a05' : '#1d1633', ink = style === 'dim' ? '#8b8b99' : style === 'crit' ? '#fde047' : '#fbbf24';
  g.fillStyle = body; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = style === 'dim' ? '#55556a' : '#f59e0b'; g.lineWidth = 3; g.beginPath(); g.moveTo(64, 9); g.lineTo(9, 105); g.lineTo(119, 105); g.closePath(); g.stroke();
  g.fillStyle = ink; g.font = `900 ${n >= 10 ? 40 : 46}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = ink; g.shadowBlur = style === 'dim' ? 0 : 6;
  g.fillText(String(n), 64, 74); if (n === 6 || n === 9) g.fillRect(52, 94, 24, 4);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (G.tex[k] = t);
}
function diceScene({ THREE, CANNON }, dice, color, run) {
  const G = diceGfx(THREE); G.camera.position.set(0, 30, 9); G.camera.lookAt(0, 0, 0); diceSize(); // v.0066: the last throw may have leaned the camera in
  G.meshes.forEach(m => { G.scene.remove(m); m.material.forEach(x => x.dispose()); }); G.meshes = [];
  // the floor area the camera sees, so the dice bounce off the screen edges
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = (x, y) => { ray.setFromCamera(new THREE.Vector2(x, y), G.camera); const p = new THREE.Vector3(); ray.ray.intersectPlane(plane, p); return p; };
  const S = diceScaleOf(), RR = G.R * S; // v.0072: dice size (Toggles → Dice size), the same on the GM screen, the TV and the decks
  const tl = hit(-1, 1), br = hit(1, -1), bl = hit(-1, -1), m = RR * 1.1;
  const X0 = (Math.max(tl.x, bl.x) + m) * .72, X1 = -X0, Zc = (tl.z + br.z) / 2, Zh = (br.z - tl.z) / 2 - m, tz = dice.length > 2 ? .88 : .62, Z0 = Zc - Zh * tz, Z1 = Zc + Zh * tz; // a tray in the middle of the screen (v.0067: deeper for 3+ dice)
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -60, 0) }); world.allowSleep = true;
  world.defaultContactMaterial.friction = .6; world.defaultContactMaterial.restitution = .38; // v.0113: enough grip that the dice tumble instead of skating
  const wall = (pos, axis, ang) => { const b = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() }); b.position.set(...pos); b.quaternion.setFromAxisAngle(new CANNON.Vec3(...axis), ang); world.addBody(b); };
  wall([0, 0, 0], [1, 0, 0], -Math.PI / 2); wall([X0, 0, 0], [0, 1, 0], Math.PI / 2); wall([X1, 0, 0], [0, 1, 0], -Math.PI / 2); wall([0, 0, Z0], [0, 1, 0], 0); wall([0, 0, Z1], [0, 1, 0], Math.PI);
  const shape = new CANNON.ConvexPolyhedron({ vertices: G.verts.map(v => new CANNON.Vec3(v[0] * S, v[1] * S, v[2] * S)), faces: G.faces });
  const fromLeft = Math.random() < .5, hits = [], n = dice.length;
  const bodies = dice.map((d, i) => {
    const b = new CANNON.Body({ mass: 1, shape, linearDamping: .08, angularDamping: .12, sleepSpeedLimit: .25, sleepTimeLimit: .3 });
    // v.0067: dice start further apart, enter one after another, and fan outward, so they don't end up in a clump
    const lane = i - (n - 1) / 2, zs = (Z1 - Z0) * .8 / Math.max(1, n), z = (Z0 + Z1) / 2 + lane * Math.min(5.5, zs) + (Math.random() - .5);
    b.position.set((fromLeft ? X0 + 1.5 : X1 - 1.5) + (fromLeft ? 1 : -1) * Math.abs(lane) * 1.8, 7 + Math.random() * 3, z);
    const vx = (fromLeft ? 1 : -1) * (22 + Math.random() * 10), vz = n > 1 ? lane * (n > 2 ? 7 : 5) + (Math.random() - .5) * 4 : (Math.random() - .5) * 12;
    b.velocity.set(vx, 3 + Math.random() * 4, vz); // v.0113: tossed in an arc, not slid along the floor
    // spinning the way it's travelling (like a real throw), plus some wobble, so it rolls over its faces when it lands
    const spin = (1.1 + Math.random() * .5) / RR;
    b.angularVelocity.set(vz * spin + (Math.random() - .5) * 8, (Math.random() - .5) * 10, -vx * spin + (Math.random() - .5) * 8);
    b.quaternion.setFromEuler(Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3);
    b.addEventListener('collide', e => { const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (v > 2.5) hits.push({ f: frames.length, v }); });
    world.addBody(b); return b;
  });
  const frames = []; // simulate ahead of time: positions and turns for every frame until the dice settle
  const apart = () => { // v.0067: dice that drift close get a soft sideways push, so they come to rest with room between them
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
      const A = bodies[a], B = bodies[b], dx = B.position.x - A.position.x, dz = B.position.z - A.position.z, d = Math.hypot(dx, dz) || .01, want = RR * 3.6;
      if (d >= want) continue; const f = (want - d) * 22 / d;
      A.applyForce(new CANNON.Vec3(-dx * f, 0, -dz * f)); B.applyForce(new CANNON.Vec3(dx * f, 0, dz * f));
      if (A.sleepState === CANNON.Body.SLEEPING) A.wakeUp(); if (B.sleepState === CANNON.Body.SLEEPING) B.wakeUp();
    }
  };
  for (let s = 0; s < 420; s++) { if (n > 1) apart(); world.step(1 / 60); frames.push(bodies.map(b => [b.position.x, b.position.y, b.position.z, b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w]));
    if (s > 40 && bodies.every(b => b.sleepState === CANNON.Body.SLEEPING || b.velocity.lengthSquared() + b.angularVelocity.lengthSquared() < .02)) break; }
  // now paint the faces: the face that ended up on top gets the rolled number, the face underneath gets its d20 opposite (21 − n)
  dice.forEach((d, i) => {
    const [, , , qx, qy, qz, qw] = frames[frames.length - 1][i], q = new THREE.Quaternion(qx, qy, qz, qw), up = new THREE.Vector3(0, 1, 0);
    const dots = G.normals.map(nv => nv.clone().applyQuaternion(q).dot(up)), top = dots.indexOf(Math.max(...dots)), bot = dots.indexOf(Math.min(...dots));
    const rest = []; for (let k = 1; k <= 20; k++) if (k !== d.v && k !== 21 - d.v) rest.push(k);
    for (let k = rest.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [rest[k], rest[j]] = [rest[j], rest[k]]; }
    const labels = G.normals.map((_, f) => f === top ? d.v : f === bot ? 21 - d.v : rest.pop());
    const style = !d.kept ? 'dim' : d.v === 20 ? 'crit' : 'std';
    const mats = labels.map(l => new THREE.MeshStandardMaterial({ map: diceTex(THREE, l, style), roughness: .38, metalness: .25, flatShading: true }));
    const mesh = new THREE.Mesh(G.geo, mats); mesh.scale.setScalar(S); mesh.castShadow = true; Object.assign(mesh.userData, { labels, top, style }); G.scene.add(mesh); G.meshes.push(mesh);
  });
  // play it back
  const cv = G.cv; cv.classList.remove('out'); cv.style.display = 'block';
  const last = frames.length - 1, sound = typeof fxSoundOn === 'function' && fxSoundOn(); let landed = false, hi = 0;
  /* ---------- v.0066: suspense — full speed while the dice tumble, slow motion as they slow down, the camera leans in, the room dims ---------- */
  const drama = diceDrama(), rate = drama ? diceRates(frames, RR) : null;
  const fin = frames[last], cx = fin.reduce((s, p) => s + p[0], 0) / fin.length, cz = fin.reduce((s, p) => s + p[2], 0) / fin.length;
  // v.0067: one die gets the full lean-in; several dice get less, the more spread out they are, so they all stay comfortably in frame
  const spread = Math.max(0, ...fin.map(p => Math.hypot(p[0] - cx, p[2] - cz))), lean = fin.length === 1 ? 1 : Math.max(.2, Math.min(.55, 1 - spread / 8));
  const slowAt = rate ? Math.max(0, rate.findIndex(r => r < .75)) : last, cam0 = new THREE.Vector3(0, 30, 9), look = new THREE.Vector3();
  const cam1 = cam0.clone().lerp(new THREE.Vector3(cx * .55, 20.5, cz * .55 + 7), lean);
  if (drama) diceDim(true);
  const roll = drama && sound ? diceDrumroll() : null;
  let simF = 0, prev = null;
  const step = now => {
    if (run !== DICE.run) { roll && roll.stop(false); diceDim(false); return; }
    const dt = prev == null ? 0 : Math.min(50, Math.max(0, now - prev)); prev = now;
    simF += (dt / (1000 / 60)) * (rate ? rate[Math.min(last, Math.floor(simF))] : 1);
    const f = Math.max(0, Math.min(last, Math.floor(simF)));
    frames[f].forEach((p, i) => { const mesh = G.meshes[i]; mesh.position.set(p[0], p[1], p[2]); mesh.quaternion.set(p[3], p[4], p[5], p[6]); });
    while (hi < hits.length && hits[hi].f <= f) { if (sound) diceClack(hits[hi].v); hi++; }
    if (drama) { // lean in on where the dice will stop, over the slow-motion stretch
      const k = f <= slowAt ? 0 : (f - slowAt) / Math.max(1, last - slowAt), e = k * k * (3 - 2 * k);
      G.camera.position.lerpVectors(cam0, cam1, e); look.set(cx * e * .8 * lean, 0, cz * e * .8 * lean); G.camera.lookAt(look); G.camera.updateMatrixWorld();
      if (roll) roll.level(f <= slowAt ? 0 : .25 + .75 * e);
    }
    G.renderer.render(G.scene, G.camera);
    if (f < last) return requestAnimationFrame(step);
    if (!landed) {
      landed = true; if (roll) roll.stop(true); if (drama) setTimeout(() => diceDim(false), 900);
      if (dice.some(d => d.kept && (d.v === 20 || d.v === 1))) diceLandFx(dice.some(d => d.kept && d.v === 20)); diceGlow(THREE, G, run);
    }
  };
  requestAnimationFrame(step);
}
const diceDrama = () => !state.suspenseOff; // Toggles → Dramatic dice
function diceRates(frames, R) { // playback speed per simulated frame: 1 while the dice fly, down to .28 as the fastest die slows
  const sp = frames.map((fr, f) => { if (!f) return 99; const pv = frames[f - 1];
    return Math.max(...fr.map((p, i) => { const q = pv[i], lin = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * 60;
      const dot = Math.min(1, Math.abs(p[3] * q[3] + p[4] * q[4] + p[5] * q[5] + p[6] * q[6])), ang = 2 * Math.acos(dot) * 60 * R; return lin + ang; })); });
  let floor = 1; // once it has slowed down it stays slow (no speeding back up on a late bounce)
  const base = sp.map(v => { const k = Math.min(1, Math.max(0, (v - 3) / 22)), r = .28 + .72 * k * k; floor = Math.min(floor, Math.max(r, .28)); return v < .6 ? 1 : floor; }); // frames where nothing moves play at full speed
  // every throw lasts about the same: ~1.6× its real length, kept within 3.3–4.3 s, by bending how slow the slow part gets
  const ms = rs => rs.reduce((s, r) => s + 16.67 / r, 0), goal = Math.min(4300, Math.max(3300, frames.length * 16.67 * 1.6));
  let lo = 0, hi = 4, out = base;
  for (let i = 0; i < 18; i++) { const p = (lo + hi) / 2; out = base.map(r => Math.max(.15, Math.pow(r, p))); if (ms(out) > goal) hi = p; else lo = p; }
  return out;
}
function diceDim(on) { // the room goes dark around the tray while the dice fall
  let el = $('#diceDim'); if (!el) { if (!on) return; el = document.createElement('div'); el.id = 'diceDim'; document.body.appendChild(el); }
  el.classList.toggle('on', !!on);
}
function diceDrumroll() { // a low rumble that builds through the slow motion and cuts off on the landing
  try {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return null;
    const ctx = diceClack.ctx || (diceClack.ctx = new A()); if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (.55 + .45 * Math.abs(Math.sin(i / ctx.sampleRate * Math.PI * 26))); // fast stick pattern
    const src = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = buf; src.loop = true;
    lp.type = 'lowpass'; lp.frequency.value = 260; g.gain.value = 0; src.connect(lp); lp.connect(g); g.connect(ctx.destination); src.start();
    let stopped = false;
    return {
      level(v) { if (stopped) return; const t = ctx.currentTime; g.gain.setTargetAtTime(.22 * v, t, .08); lp.frequency.setTargetAtTime(260 + 900 * v, t, .1); },
      stop(hit) { if (stopped) return; stopped = true; const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .03); src.stop(t + .3);
        if (hit) { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(45, t + .35);
          og.gain.setValueAtTime(.4, t); og.gain.exponentialRampToValueAtTime(.001, t + .45); o.connect(og); og.connect(ctx.destination); o.start(t); o.stop(t + .5); } }
    };
  } catch (e) { return null; }
}
const DICE_LINGER = 1300; // v.0074: a short glow, then the number lifts off the die (was 3900)
function diceGlow(THREE, G, run) { // the top face's number lights up and pulses, and a small light under it tints the board
  const lit = G.meshes.map(mesh => {
    const { top, style } = mesh.userData, mat = mesh.material[top], col = style === 'crit' ? 0xfde047 : style === 'dim' ? 0x9ca3af : 0xffb020, peak = style === 'dim' ? .35 : style === 'crit' ? 2.2 : 1.5;
    mat.emissive = new THREE.Color(col); mat.emissiveMap = mat.map; mat.emissiveIntensity = 0; mat.needsUpdate = true;
    const ms = mesh.scale.x || 1, lamp = new THREE.PointLight(col, 0, G.R * 7 * ms, 2); lamp.position.copy(mesh.position).add(new THREE.Vector3(0, G.R * 1.6 * ms, 0)); G.scene.add(lamp);
    return { mat, lamp, peak };
  });
  const t0 = performance.now();
  const tick = now => {
    if (run !== DICE.run) { lit.forEach(l => G.scene.remove(l.lamp)); return; }
    const t = now - t0, rise = Math.min(1, Math.max(0, t) / 350), pulse = .8 + .2 * Math.sin(t / 260);
    lit.forEach(l => { l.mat.emissiveIntensity = l.peak * rise * pulse; l.lamp.intensity = l.peak * 22 * rise * pulse; });
    G.renderer.render(G.scene, G.camera);
    if (t < DICE_LINGER) return requestAnimationFrame(tick);
    lit.forEach(l => G.scene.remove(l.lamp));
    if (!diceFly(THREE, G, run, lit)) diceFade(G, run);
  };
  requestAnimationFrame(tick);
}
function diceFade(G, run) { diceHold(false); G.cv.classList.add('out'); setTimeout(() => { if (run === DICE.run) G.cv.style.display = 'none'; }, 450); }

/* ---------- v.0509 (GM picked "Real 3D spell effects"): ✨ spell effects built in 3D ----------
   v.0507 laid the 2D effects flat on the 3D floor. Now the spell-type effects are real 3D pieces in the air, from the caster's
   chest (Magic Missile: the eyes) to the target's: 👀 eye lasers (Magic Missile, thicker with more Mana), ⚡ lightning that
   crackles and re-forks, 🔆 beams, ☄️ bolts (a glowing head with a trail, arcing a little), 💥 bursts (fireball, sparks
   falling, ring on the floor; the dynamite blast too), 💚 heals (motes spiralling up, a soft column) and 🛡️ shields (a
   flickering dome). Misses veer past the target and fizzle, as in 2D.
   Rules: look only, same moments. Each 3D effect takes the 2D instance's own start and length (`FXI`), and reaches the target
   at the same point in it as the 2D drawing (beams and lightning 1/2.8 of the way in, bolts 1/2.15, eye lasers 1/3.2), so
   anything timed to the animation (the hit landing, damage numbers) still lines up. On players' screens an effect is only built
   in 3D when its ends are in a crawler's sight right now; otherwise it stays the old flat floor copy, which the fog fades.
   Other kinds (slash, bite, arrow, spit, gunshot, dynamite throw, vortex, teleport, summon…) stay flat for now. */
const V25M = { list: [], glow: null, unitCyl: null, dome: null, sphere: null, KINDS: new Set(['eyebeams', 'beam', 'lightning', 'projectile', 'burst', 'heal', 'shield',
  'slash', 'bite', 'arrow', 'spit', 'gunshot', 'miss']) }; // v.0510: melee and weapons too (see the end of this file)
function v25MGlow() {
  if (V25M.glow) return V25M.glow;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = V25M.glow = new V25.T.CanvasTexture(c); t.colorSpace = V25.T.SRGBColorSpace; return t;
}
function v25MFadeUp() { // white at the bottom, gone at the top: a column of light that thins out upward
  if (V25M.fadeUp) return V25M.fadeUp;
  const c = document.createElement('canvas'); c.width = 4; c.height = 64; const g = c.getContext('2d'), r = g.createLinearGradient(0, 64, 0, 0);
  r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(0.5, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 4, 64);
  return (V25M.fadeUp = new V25.T.CanvasTexture(c));
}
function v25MGeo() {
  const T = V25.T;
  if (!V25M.unitCyl) { V25M.unitCyl = new T.CylinderGeometry(1, 1, 1, 8, 1, true).translate(0, 0.5, 0); V25M.sphere = new T.SphereGeometry(1, 20, 14);
    V25M.dome = new T.IcosahedronGeometry(1, 2); }
}
const v25MAdd = (col, op) => ({ color: col, transparent: true, opacity: op, blending: V25.T.AdditiveBlending, depthWrite: false, toneMapped: false });
function v25MMesh(geo, col, op, extra) { const m = new V25.T.Mesh(geo, new V25.T.MeshBasicMaterial({ ...v25MAdd(col, op), side: V25.T.DoubleSide, ...(extra || {}) })); m.renderOrder = 5; return m; }
function v25MSprite(col, op) { const s = new V25.T.Sprite(new V25.T.SpriteMaterial({ map: v25MGlow(), ...v25MAdd(col, op) })); s.renderOrder = 6; return s; }
const V25M_UP = { x: 0, y: 1, z: 0 };
function v25MSpan(m, a, b, r) { // stretch a unit cylinder from a to b
  const T = V25.T, d = new T.Vector3().subVectors(b, a), L = d.length();
  m.visible = L > 0.001; if (!m.visible) return; m.position.copy(a); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.divideScalar(L)); m.scale.set(r, L, r);
}
// sparks: one Points cloud per effect (cheap), each spark with its own path
function v25MSparks(col, n, at, speed, up, size, plain) { // v.0511: plain = ordinary blending (dirt, smoke), not glowing
  const T = V25.T, pos = new Float32Array(n * 3), geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  const pts = new T.Points(geo, new T.PointsMaterial({ map: v25MGlow(), size: size || 0.12, sizeAttenuation: true, ...(plain ? { color: col, transparent: true, opacity: 1, depthWrite: false } : v25MAdd(col, 1)) })); pts.renderOrder = 6;
  const vel = []; for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, e = (Math.random() - 0.2) * 1.2, s = speed * (0.4 + Math.random() * 0.8);
    vel.push([Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s + up * Math.random(), Math.sin(a) * Math.cos(e) * s]); }
  return { pts, vel, at: at.clone(), step(t, op) { for (let i = 0; i < n; i++) { const v = vel[i]; pos[i * 3] = this.at.x + v[0] * t; pos[i * 3 + 1] = Math.max(0.02, this.at.y + v[1] * t - 3.2 * t * t); pos[i * 3 + 2] = this.at.z + v[2] * t; }
    geo.attributes.position.needsUpdate = true; pts.material.opacity = op; } };
}
// ----- where an effect starts and ends, in the 3D world -----
function v25MPoint(px, py, what) {
  const T = V25.T, m = state.map, c = num(m.cell, 70) || 70, x = (px - num(m.offX)) / c, z = (py - num(m.offY)) / c;
  let best = null, bd = 1e9; for (const [id, o] of V25.toks) { const d = Math.hypot(o.g.position.x - x, o.g.position.z - z), t = tok(id), sz = Math.max(1, num(t && t.size, 1)); if (d < 0.6 * sz && d < bd) { bd = d; best = { o, sz }; } }
  let y = 0.5; if (best) { const { o, sz } = best, fig = o.figs && !o.top, H = fig ? V25_FIG_H * sz * (o.figH || 1) /* v.0522: manifest "h", a dog is lower than a person */ : 0.9 * sz; y = what === 'eyes' ? (fig ? 0.86 * H : 0.08 + 0.62 * sz) : (fig ? 0.55 * H : 0.08 + 0.45 * sz); }
  return new T.Vector3(x, y + (best ? best.o.g.position.y : v25LiftAt(x, z)), z); // v.0513: on raised or sunken ground
}
function v25MSeen(px, py) { // players: is this spot in a crawler's sight right now? (same picture the fog uses)
  if (!(IS_PLAYER && V25U.uOn.value > 0.5)) return true; const vt = V25U.uVis.value; if (!vt || !vt.image || !vt.image.data) return true;
  const m = state.map, c = num(m.cell, 70) || 70, cols = num(m.cols), rows = num(m.rows), x = Math.floor((px - num(m.offX)) / c), y = Math.floor((py - num(m.offY)) / c);
  return x >= 0 && y >= 0 && x < cols && y < rows && vt.image.data[(y * cols + x) * 4] > 200;
}
function v25MClaim(v) { // does the 3D board draw this one? decided once per effect
  if (v.v25 != null) return v.v25 && V25.on;
  if (!V25.on || !V25.T || !V25M.KINDS.has(v.vfxType)) return false;
  return (v.v25 = v25MSeen(v.sx, v.sy) && v25MSeen(v.dx, v.dy));
}
drawVfxInstances = (orig => function (ctx, gs, nowMs) { // the 2D board skips the ones 3D draws (so the floor copy doesn't double them)
  if (!V25.on) return orig.apply(this, arguments);
  const mine = []; for (let i = FXI.length - 1; i >= 0; i--) if (v25MClaim(FXI[i])) mine.push(FXI.splice(i, 1)[0]);
  const r = orig.apply(this, arguments);
  for (const v of mine.reverse()) if (nowMs - v.startTime < v.durationMs) FXI.push(v);
  return r;
})(drawVfxInstances);
// ----- building one effect -----
function v25MBuild(v) {
  const T = V25.T; v25MGeo();
  const g = new T.Group(), col = v.vfxColor || (v.vfxType === 'heal' ? '#4ade80' : '#38bdf8'), s = num(v.scale, 1), span = num(v.dstSpan, 1);
  const A = v25MPoint(v.sx, v.sy, v.vfxType === 'eyebeams' ? 'eyes' : 'chest'), B = v25MPoint(v.dx, v.dy, 'chest');
  const B0 = B.clone(); // v.0510: where the target really is (a gun's miss zips past it its own way)
  if (v.isMiss && !v25MMelee(v)) { // veer past the target (same offsets as 2D) and land a little beyond
    const d = new T.Vector3(B.x - A.x, 0, B.z - A.z), L = d.length() || 1; d.divideScalar(L); const side = v.missSide || 1, perp = new T.Vector3(-d.z * side, 0, d.x * side);
    B.addScaledVector(perp, span * 0.5 * 1.15 + 0.35).addScaledVector(d, 0.85);
  }
  const e = { v, g, A, B, B0, col, s, span, parts: {} }, P = e.parts, dist = A.distanceTo(B);
  if (v25MMoreOf(v)) { v25MMore(e); V25.scene.add(g); V25M.list.push(e); return e; } // v.0511: the last ones (end of this file)
  if (v25MMelee(v)) { v25MWeapon(e, true); V25.scene.add(g); V25M.list.push(e); return e; } // v.0510: a melee miss is a whiff, whatever the kind
  if (v25MWeaponKinds.has(v.vfxType)) { v25MWeapon(e, false); V25.scene.add(g); V25M.list.push(e); return e; }
  const impact = (at, n, sp) => { P.flash = v25MSprite('#ffffff', 0); P.flash.position.copy(at); g.add(P.flash); P.ring = v25MSprite(col, 0); P.ring.position.copy(at); g.add(P.ring);
    P.sp = v25MSparks(col, n, at, sp, 0.6, 0.1 * Math.max(1, s * 0.8)); g.add(P.sp.pts); };
  switch (v.vfxType) {
    case 'eyebeams': {
      P.beams = [-1, 1].map(() => ({ outer: v25MMesh(V25M.unitCyl, '#ef4444', 0.35), core: v25MMesh(V25M.unitCyl, '#fff1f2', 0.95), eye: v25MSprite('#fca5a5', 0.9) }));
      P.beams.forEach(b => g.add(b.outer, b.core, b.eye)); if (!v.isMiss) impact(B, 14, 1.1); e.hitAt = 1 / 3.2; break; }
    case 'beam': case 'lightning': {
      P.muzzle = v25MSprite(col, 0); P.muzzle.position.copy(A); g.add(P.muzzle);
      if (v.vfxType === 'beam') { P.outer = v25MMesh(V25M.unitCyl, col, 0.3); P.core = v25MMesh(V25M.unitCyl, '#ffffff', 0.9); g.add(P.outer, P.core); }
      else { const n = Math.max(6, Math.min(20, Math.round(dist * 3))); P.n = n; P.segs = []; // main bolt + a fork, each segment a glow and a core
        for (let i = 0; i < n + 5; i++) { const o = v25MMesh(V25M.unitCyl, col, 0.4), c2 = v25MMesh(V25M.unitCyl, '#ffffff', 0.95); g.add(o, c2); P.segs.push([o, c2]); } }
      if (!v.isMiss) impact(B, 18, 1.3); e.hitAt = 1 / 2.8; break; }
    case 'projectile': {
      P.head = v25MSprite('#ffffff', 1); P.halo = v25MSprite(col, 0.9); P.trail = []; g.add(P.head, P.halo);
      for (let i = 0; i < 12; i++) { const t = v25MSprite(col, 0.6); P.trail.push(t); g.add(t); }
      if (!v.isMiss) impact(B, 22, 1.6); e.hitAt = 1 / 2.15; e.arc = Math.min(0.7, dist * 0.07); break; }
    case 'burst': { // a fireball where it lands
      const at = new T.Vector3(B.x, 0.45 * span, B.z); e.at = at;
      P.puffs = []; for (let i = 0; i < 10; i++) { const hot = i < 3, m = v25MSprite(hot ? '#fff7ed' : i % 2 ? col : '#fbbf24', 0.8); // soft billowing puffs, a hot core
        const a = Math.random() * Math.PI * 2, e = (Math.random() - 0.3) * 1.2; P.puffs.push({ m, hot, d: new T.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e) * 0.8 + 0.25, Math.sin(a) * Math.cos(e)).multiplyScalar(hot ? 0.1 : 0.35 + Math.random() * 0.3), z: 0.8 + Math.random() * 0.6 }); g.add(m); }
      P.floor = v25MMesh(new T.RingGeometry(0.8, 1, 48).rotateX(-Math.PI / 2), col, 0.8); P.floor.position.set(B.x, 0.03 + v25LiftAt(B.x, B.z), B.z); g.add(P.floor);
      P.light = v25MSprite(col, 0.9); P.light.position.copy(at); g.add(P.light);
      P.sp = v25MSparks(col, 40, at, 2.6 * span, 1.8, 0.13); g.add(P.sp.pts); P.sp2 = v25MSparks('#fde68a', 16, at, 1.6 * span, 2.4, 0.09); g.add(P.sp2.pts); break; }
    case 'heal': {
      P.col = v25MMesh(V25M.unitCyl, col, 0.18, { map: v25MFadeUp() }); P.col.position.set(B.x, 0 + v25LiftAt(B.x, B.z), B.z); P.col.scale.set(0.34 * span, 1.4 * span, 0.34 * span); g.add(P.col);
      P.floor = v25MMesh(new T.RingGeometry(0.85, 1, 40).rotateX(-Math.PI / 2), col, 0.7); P.floor.position.set(B.x, 0.03 + v25LiftAt(B.x, B.z), B.z); g.add(P.floor);
      P.motes = []; for (let i = 0; i < 26; i++) { const m = v25MSprite(i % 4 ? col : '#ecfccb', 0.9); P.motes.push({ m, a: Math.random() * Math.PI * 2, r: (0.2 + Math.random() * 0.3) * span, d: Math.random() * 0.45, h: (1 + Math.random() * 0.6) * span }); g.add(m); }
      break; }
    case 'shield': {
      P.dome = v25MMesh(V25M.dome, col, 0.12, { side: T.DoubleSide }); P.wire = v25MMesh(V25M.dome, col, 0.5, { wireframe: true });
      for (const d of [P.dome, P.wire]) { d.position.set(B.x, 0.02 + v25LiftAt(B.x, B.z), B.z); g.add(d); }
      P.floor = v25MMesh(new T.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), '#ffffff', 0.8); P.floor.position.set(B.x, 0.03 + v25LiftAt(B.x, B.z), B.z); g.add(P.floor); break; }
  }
  V25.scene.add(g); V25M.list.push(e); return e;
}
// ----- moving them, every frame -----
function v25MStep(e, el) {
  const T = V25.T, v = e.v, P = e.parts, p = Math.min(1, el / v.durationMs), A = e.A, B = e.B, s = e.s, span = e.span;
  const fade = p < 0.15 ? p / 0.15 : 1 - Math.pow((p - 0.15) / 0.85, 1.6);
  const hitP = e.hitAt ? Math.max(0, (p - e.hitAt) / (1 - e.hitAt)) : 0, lerp = (k, out) => (out || new T.Vector3()).lerpVectors(A, B, k);
  if (e.weapon) return e.weapon(p, el, fade, hitP);
  const doImpact = () => { if (!P.flash || p < e.hitAt) { if (P.flash) { P.flash.material.opacity = 0; P.ring.material.opacity = 0; P.sp.pts.visible = false; } return; }
    const k = Math.min(1, hitP * 2.2); P.flash.scale.setScalar((0.5 + 0.9 * k) * span * Math.max(1, s * 0.7)); P.flash.material.opacity = 1 - k;
    P.ring.scale.setScalar((0.6 + 1.6 * hitP) * span); P.ring.material.opacity = 0.8 * (1 - hitP); P.sp.pts.visible = true; P.sp.step(hitP * 0.55, 1 - hitP); };
  switch (v.vfxType) {
    case 'eyebeams': {
      const head = Math.min(1, p * 3.2), tail = p < 0.55 ? 0 : Math.min(1, (p - 0.55) / 0.45), f = p < 0.8 ? 1 : 1 - (p - 0.8) / 0.2;
      const d = new T.Vector3().subVectors(B, A).setY(0).normalize(), n = new T.Vector3(-d.z, 0, d.x), sep = 0.075 * (0.8 + 0.2 * s);
      P.beams.forEach((b, i) => { const o = n.clone().multiplyScalar(sep * (i ? 1 : -1)), a0 = A.clone().add(o), b0 = B.clone().addScaledVector(o, 1.4);
        const x0 = new T.Vector3().lerpVectors(a0, b0, tail), x1 = new T.Vector3().lerpVectors(a0, b0, head), on = head > tail;
        b.outer.visible = b.core.visible = on; if (on) { v25MSpan(b.outer, x0, x1, 0.06 * s); v25MSpan(b.core, x0, x1, 0.016 * s); }
        b.outer.material.opacity = 0.35 * f; b.core.material.opacity = 0.95 * f; b.eye.position.copy(a0); b.eye.scale.setScalar(0.16 * s); b.eye.material.opacity = 0.9 * f * (1 - tail); });
      doImpact(); break; }
    case 'beam': {
      const k = Math.min(1, p * 2.8), end = lerp(k); P.muzzle.scale.setScalar(0.25 + 0.45 * Math.sin(Math.min(1, p * 2) * Math.PI)); P.muzzle.material.opacity = 0.9 * fade;
      v25MSpan(P.outer, A, end, 0.11 * s * (0.85 + 0.15 * Math.sin(el / 30))); v25MSpan(P.core, A, end, 0.03 * s); P.outer.material.opacity = 0.32 * fade; P.core.material.opacity = 0.95 * fade;
      doImpact(); break; }
    case 'lightning': {
      const k = Math.min(1, p * 2.8), end = lerp(k), tick = Math.floor(el / 45), n = P.n;
      const jit = i => { const x = Math.sin(i * 127.1 + tick * 311.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
      const d = new T.Vector3().subVectors(end, A), L = d.length() || 1, u1 = new T.Vector3(-d.z, 0, d.x).normalize(), u2 = new T.Vector3().crossVectors(d, u1).normalize();
      const pts = []; for (let i = 0; i <= n; i++) { const t = i / n, env = Math.sin(t * Math.PI), amp = 0.22 * env * Math.min(1, L / 2);
        pts.push(new T.Vector3().lerpVectors(A, end, t).addScaledVector(u1, jit(i) * amp).addScaledVector(u2, jit(i + 50) * amp * 0.6)); }
      const fk = pts[Math.floor(n * 0.45)], fend = fk.clone().addScaledVector(d, 0.15).addScaledVector(u1, 0.5 * (jit(99) > 0 ? 1 : -1)).addScaledVector(u2, 0.3);
      const fpts = [fk]; for (let i = 1; i <= 5; i++) fpts.push(new T.Vector3().lerpVectors(fk, fend, i / 5).addScaledVector(u1, jit(i + 200) * 0.08));
      const segs = []; for (let i = 0; i < n; i++) segs.push([pts[i], pts[i + 1], 1]); for (let i = 0; i < 5; i++) segs.push([fpts[i], fpts[i + 1], 0.55]);
      const flick = 0.7 + 0.3 * Math.abs(jit(tick + 7));
      P.segs.forEach(([o, c2], i) => { const sg = segs[i]; o.visible = c2.visible = !!sg; if (!sg) return; v25MSpan(o, sg[0], sg[1], 0.07 * s * sg[2]); v25MSpan(c2, sg[0], sg[1], 0.018 * s * sg[2]);
        o.material.opacity = 0.45 * fade * flick * sg[2]; c2.material.opacity = 0.95 * fade * flick; });
      P.muzzle.scale.setScalar(0.35 * flick); P.muzzle.material.opacity = 0.8 * fade; doImpact(); break; }
    case 'projectile': {
      const k = Math.min(1, p * 2.15), at = t => lerp(t).setY(A.y + (B.y - A.y) * t + e.arc * Math.sin(Math.PI * t)), on = k < 1;
      const h = at(k); P.head.position.copy(h); P.halo.position.copy(h); P.head.visible = P.halo.visible = on;
      P.head.scale.setScalar(0.2 * s); P.halo.scale.setScalar((0.55 + 0.1 * Math.sin(el / 25)) * s);
      P.trail.forEach((t, i) => { const tk = k - (i + 1) * 0.035; t.visible = on && tk > 0; if (!t.visible) return; t.position.copy(at(tk)); const f = 1 - i / P.trail.length; t.scale.setScalar(0.38 * s * f); t.material.opacity = 0.55 * f; });
      if (v.isMiss && !on) { P.head.visible = true; P.head.position.copy(B); P.head.material.opacity = Math.max(0, 1 - hitP * 3); } // fizzles out past the target
      doImpact(); break; }
    case 'burst': {
      const k = Math.min(1, p * 2.4), r = (0.25 + 0.85 * k) * span;
      for (const q of P.puffs) { q.m.position.copy(e.at).addScaledVector(q.d, r * 1.4); q.m.position.y += p * 0.35 * span; // the cloud rises as it fades
        q.m.scale.setScalar(r * (q.hot ? 1.3 * (1 - p * 0.5) : 1.1 * q.z)); q.m.material.opacity = q.hot ? 0.95 * Math.max(0, 1 - p * 1.8) : 0.75 * (1 - p) * Math.min(1, p * 8); }
      P.light.scale.setScalar(r * 4); P.light.material.opacity = 0.7 * Math.max(0, 1 - p * 1.4);
      P.floor.scale.setScalar((0.4 + 1.9 * Math.min(1, p * 1.5)) * span); P.floor.material.opacity = 0.85 * (1 - p);
      P.sp.step(p * 0.9, 1 - p * p); P.sp2.step(p * 0.9, Math.max(0, 1 - p * 1.3)); break; }
    case 'heal': {
      P.col.material.opacity = 0.11 * fade; P.floor.scale.setScalar((0.5 + 0.5 * Math.min(1, p * 3)) * 0.7 * span); P.floor.material.opacity = 0.7 * fade;
      for (const q of P.motes) { const t = Math.max(0, Math.min(1, (p - q.d) / 0.55)); q.m.visible = t > 0 && t < 1; if (!q.m.visible) continue;
        const a = q.a + t * 4.2; q.m.position.set(B.x + Math.cos(a) * q.r, 0.05 + t * q.h, B.z + Math.sin(a) * q.r); q.m.scale.setScalar(0.14 * (1 - t * 0.5)); q.m.material.opacity = 0.95 * Math.sin(t * Math.PI); }
      break; }
    case 'shield': {
      const k = Math.min(1, p * 3.5), pop = k < 1 ? 1 - Math.pow(1 - k, 3) * Math.cos(k * 9) * 0.25 : 1, r = 0.72 * span * pop;
      P.dome.scale.set(r, r * 1.05, r); P.wire.scale.set(r * 1.005, r * 1.055, r * 1.005); P.wire.rotation.y = el / 900;
      const sh = 0.85 + 0.15 * Math.sin(el / 40); P.dome.material.opacity = 0.14 * fade * sh; P.wire.material.opacity = 0.55 * fade * sh;
      P.floor.scale.setScalar(r); P.floor.material.opacity = 0.8 * fade; break; }
  }
}
function v25Spells(now) {
  if (!V25.T) return;
  for (const v of FXI) if (!v.v25obj && v25MClaim(v) && now - v.startTime < v.durationMs) v.v25obj = v25MBuild(v);
  for (let i = V25M.list.length - 1; i >= 0; i--) {
    const e = V25M.list[i], el = now - e.v.startTime;
    if (el >= e.v.durationMs || !V25.on) { V25.scene.remove(e.g); e.g.traverse(x => { if (x.material) { if (x.material.map && x.material.map.userData.own) x.material.map.dispose(); x.material.dispose(); } if (x.geometry && ![V25M.unitCyl, V25M.sphere, V25M.dome].includes(x.geometry) && !x.isSprite) x.geometry.dispose(); }); V25M.list.splice(i, 1); V25.dirty = true; continue; }
    try { v25MStep(e, el); } catch (err) { console.warn('2.5D spell', err); }
    V25.dirty = true;
  }
}
v25PlayFrame = (orig => function (now) { orig.apply(this, arguments); try { v25Spells(now); } catch (e) { console.warn('2.5D spells', e); } })(v25PlayFrame);

/* ---------- v.0510 (GM picked "Melee and arrows in 3D"): ⚔️ weapon effects built in 3D ----------
   The same way as the spells above (same start, same length, same moment of the hit as the 2D drawing and `dmgImpactMs`):
   🗡️ a slash is a glowing swoosh sweeping round the target, cutting through it at the moment the damage lands; 🦷 a bite is a
   pair of toothed jaws that open and snap shut on the target; 🏹 an arrow is a real arrow (shaft, head, fletching) that flies
   on a gentle arc, sticks in the target and fades (a miss flies past); 🤢 spit is a string of green globs that splat; 🔫 a
   gunshot is a muzzle flash and smoke at the barrel, then a tracer bullet (a shotgun's pellets spread, each landing on its own);
   a melee miss is a grey whiff that swings past with a glint. Look only. */
const v25MWeaponKinds = new Set(['slash', 'bite', 'arrow', 'spit', 'gunshot']);
function v25MMelee(v) { return !!(v.isMiss || v.vfxType === 'miss') && (v.vfxType === 'slash' || Math.hypot(v.dx - v.sx, v.dy - v.sy) <= num(v.gs, 70) * 1.45); }
function v25MFacing(e, tilt) { // a group at the target, its local X along the attack, then tipped toward flat (the camera looks down)
  const T = V25.T, d = new T.Vector3(e.B0.x - e.A.x, 0, e.B0.z - e.A.z); if (d.lengthSq() < 1e-6) d.set(0, 0, 1); d.normalize();
  const yaw = new T.Group(); yaw.position.copy(e.B0); yaw.rotation.y = Math.atan2(-d.z, d.x); const o = new T.Group(); o.rotation.x = tilt; yaw.add(o); e.g.add(yaw); return o;
}
function v25MArcMesh(col, op) { const m = v25MMesh(new V25.T.BufferGeometry(), col, op); m.userData.arc = 1; return m; }
function v25MArc(m, r0, r1, a, len) { if (m.geometry) m.geometry.dispose(); m.geometry = new V25.T.RingGeometry(r0, r1, 28, 1, a, Math.max(0.01, len)); }
function v25MPlain(geo, col, op) { const m = new V25.T.Mesh(geo, new V25.T.MeshBasicMaterial({ color: col, transparent: true, opacity: op == null ? 1 : op, depthWrite: false, side: V25.T.DoubleSide })); m.renderOrder = 5; return m; }
function v25MWeapon(e, whiff) {
  const T = V25.T, v = e.v, P = e.parts, g = e.g, span = e.span, ty = v.vfxType;
  const ms = n => Math.min(0.8, n / Math.max(1, v.durationMs)); // a hit moment given in milliseconds (dmgImpactMs), as a fraction
  const flashAt = (at, col, n, sp) => { P.flash = v25MSprite('#ffffff', 0); P.flash.position.copy(at); g.add(P.flash); P.sp = v25MSparks(col, n, at, sp, 0.5, 0.08); g.add(P.sp.pts); };
  const flashStep = (k, size) => { if (!P.flash) return; const on = k > 0; P.flash.visible = P.sp.pts.visible = on; if (!on) return;
    P.flash.scale.setScalar((0.35 + 0.6 * Math.min(1, k * 2.5)) * size); P.flash.material.opacity = Math.max(0, 1 - k * 2.5); P.sp.step(k * 0.45, 1 - k); };
  if (whiff) { // swings past: grey arc, a glint at its head, no hit
    const o = v25MFacing(e, -Math.PI / 2 + 0.5), side = v.missSide || 1, R = 0.62 * span;
    P.arc = v25MArcMesh('#cbd5e1', 0.6); P.glint = v25MSprite('#ffffff', 1); o.add(P.arc, P.glint);
    e.weapon = (p, el, fade) => { const head = Math.PI + side * (1.3 - p * 2.6), len = 0.9 * (1 - p * 0.4), a = side > 0 ? head : head - len;
      v25MArc(P.arc, R * 0.94, R * 1.06, a, len); P.arc.material.opacity = 0.65 * fade;
      P.glint.position.set(Math.cos(head) * R, Math.sin(head) * R, 0.02); P.glint.scale.setScalar(0.22 * (1 - p * 0.5)); P.glint.material.opacity = fade; };
    return;
  }
  if (ty === 'slash') {
    const o = v25MFacing(e, -Math.PI / 2 + 0.55), R = 0.7 * span, hit = ms(260);
    P.glow = v25MArcMesh(e.col, 0.4); P.core = v25MArcMesh('#ffffff', 0.95); o.add(P.glow, P.core); flashAt(e.B0, e.col, 14, 1.2);
    e.weapon = (p, el) => { const k = Math.min(1, p / (hit * 2)), head = Math.PI + 1.5 - k * 3, len = 1.5 * (1 - 0.5 * k), op = p < hit * 2 ? 1 : Math.max(0, 1 - (p - hit * 2) / 0.25);
      v25MArc(P.glow, R * 0.72, R * 1.12, head, len); v25MArc(P.core, R * 0.9, R * 0.98, head, len * 0.9);
      P.glow.material.opacity = 0.45 * op; P.core.material.opacity = 0.95 * op; flashStep(p < hit ? 0 : (p - hit) / (1 - hit), span); };
  } else if (ty === 'bite') {
    const o = v25MFacing(e, -0.35), R = 0.58 * span, hit = ms(300), col = e.col === '#38bdf8' ? '#f43f5e' : e.col, cone = new T.ConeGeometry(0.045 * span, 0.15 * span, 6);
    P.jaws = [1, -1].map(up => { const j = new T.Group(), a0 = up > 0 ? Math.PI / 2 + 0.25 : Math.PI + 0.06, len = Math.PI / 2 - 0.31;
      j.add(v25MMesh(new T.RingGeometry(R - 0.035 * span, R + 0.035 * span, 18, 1, a0, len), col, 0.85));
      for (let i = 0; i < 4; i++) { const a = a0 + len * (i + 0.5) / 4, t = v25MPlain(cone, '#f8fafc', 1); t.position.set(Math.cos(a) * (R - 0.06 * span), Math.sin(a) * (R - 0.06 * span), 0);
        t.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(-Math.cos(a), -Math.sin(a), 0)); j.add(t); }
      o.add(j); return { j, up }; });
    flashAt(e.B0, col, 16, 1.1);
    e.weapon = (p) => { const q = p / hit, open = p < hit ? Math.min(1, q / 0.6) * (q < 0.75 ? 1 : (1 - q) / 0.25) : 0, op = p < 0.1 ? p / 0.1 : p < hit ? 1 : Math.max(0, 1 - (p - hit) / 0.35);
      for (const { j, up } of P.jaws) { j.rotation.z = -up * open * 0.75; j.traverse(x => { if (x.material) x.material.opacity = op; }); }
      flashStep(p < hit ? 0 : (p - hit) / (1 - hit), span); };
  } else if (ty === 'arrow') {
    const arrow = new T.Group(), sh = v25MPlain(new T.CylinderGeometry(0.016, 0.016, 0.52, 6).rotateZ(-Math.PI / 2).translate(-0.2, 0, 0), '#8b5a2b');
    const hd = v25MPlain(new T.ConeGeometry(0.042, 0.13, 8).rotateZ(-Math.PI / 2).translate(0.12, 0, 0), '#cbd5e1');
    const f1 = v25MPlain(new T.PlaneGeometry(0.15, 0.06).translate(-0.39, 0, 0), '#e2e8f0', 0.95), f2 = f1.clone(); f2.material = f1.material.clone(); f2.rotation.x = Math.PI / 2;
    arrow.add(sh, hd, f1, f2); arrow.scale.setScalar(Math.max(1.35, span)); g.add(arrow); P.arrow = arrow;
    P.streak = v25MMesh(V25M.unitCyl, '#ffffff', 0.3); g.add(P.streak);
    const A = e.A, B = e.B, dist = A.distanceTo(B), arc = Math.min(0.5, dist * 0.08), hit = 1 / 2.2;
    const at = t => new T.Vector3().lerpVectors(A, B, t).setY(A.y + (B.y - A.y) * t + arc * Math.sin(Math.PI * t));
    if (!v.isMiss) flashAt(B, '#e5e7eb', 10, 0.9);
    e.weapon = (p) => { const k = Math.min(1, p / hit), pos = at(k), ahead = at(Math.min(1, k + 0.02)), back = at(Math.max(0, k - 0.02));
      const dir = new T.Vector3().subVectors(ahead, back); if (dir.lengthSq() > 1e-8) arrow.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), dir.normalize());
      if (k >= 1 && !v.isMiss) pos.addScaledVector(dir, -0.12); // it sinks in a little
      arrow.position.copy(pos); const op = p < 0.7 ? 1 : Math.max(0, 1 - (p - 0.7) / 0.3); arrow.traverse(x => { if (x.material) x.material.opacity = op * (x === f1 || x === f2 ? 0.95 : 1); });
      P.streak.visible = k < 1; if (k < 1) v25MSpan(P.streak, at(Math.max(0, k - 0.15)), pos, 0.012); flashStep(p < hit ? 0 : (p - hit) / (1 - hit), 0.7 * span); };
  } else if (ty === 'spit') {
    const col = e.col === '#38bdf8' ? '#84cc16' : e.col, A = e.A, B = e.B, dist = A.distanceTo(B), arc = Math.min(0.6, dist * 0.1), hit = 1 / 2.1;
    P.globs = []; for (let d = 0; d < 5; d++) { const m = v25MPlain(V25M.sphere || (v25MGeo(), V25M.sphere), d ? col : '#d9f99d', 0.85); m.scale.setScalar((0.09 - d * 0.012) * span); g.add(m); P.globs.push(m); }
    P.splat = v25MPlain(new T.CircleGeometry(1, 20).rotateX(-Math.PI / 2), col, 0.6); P.splat.position.set(B.x, 0.025 + v25LiftAt(B.x, B.z), B.z); g.add(P.splat);
    if (!v.isMiss) flashAt(B, col, 16, 1.1);
    e.weapon = (p, el) => { const k = Math.min(1, p / hit);
      P.globs.forEach((m, d) => { const t = Math.max(0, k - d * 0.08); m.visible = t < 1 && k < 1; m.position.lerpVectors(A, B, t).setY(A.y + (B.y - A.y) * t + arc * Math.sin(Math.PI * t) + Math.sin(el / 40 + d * 2) * 0.03); });
      const q = p < hit ? 0 : (p - hit) / (1 - hit); P.splat.visible = q > 0; P.splat.scale.setScalar((0.15 + 0.35 * Math.min(1, q * 3)) * span); P.splat.material.opacity = 0.6 * (1 - q);
      flashStep(q, 0.8 * span); };
  } else if (ty === 'gunshot') {
    const G = v.gun || { pellets: [0], side: 1 }, FL = 0.16 * (G.shot ? 1.3 : 1), HIT = 0.42, A = e.A, B0 = e.B0;
    const d = new T.Vector3(B0.x - A.x, 0, B0.z - A.z), L0 = d.length() || 1; d.divideScalar(L0);
    const M = A.clone().addScaledVector(d, 0.48), reach = Math.max(0.3, L0 - 0.45 - 0.48);
    P.flashS = v25MSprite('#ffb703', 0); P.flashW = v25MSprite('#fff6d5', 0); P.flashS.position.copy(M); P.flashW.position.copy(M); g.add(P.flashS, P.flashW);
    P.smoke = Array.from({ length: 5 }, () => { const m = new T.Sprite(new T.SpriteMaterial({ map: v25MGlow(), color: '#9ca3af', transparent: true, opacity: 0, depthWrite: false })); m.renderOrder = 5;
      m.userData.o = [(Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, 0.6 + Math.random() * 0.6]; g.add(m); return m; });
    const rot = (a) => new T.Vector3(d.x * Math.cos(a) - d.z * Math.sin(a), 0, d.x * Math.sin(a) + d.z * Math.cos(a)); // turned in the floor plane
    const shots = G.shot ? G.shot.map(S => ({ dir: rot(S.off + (v.isMiss ? G.side * 0.28 : 0)), L: reach * (v.isMiss ? S.far + 0.45 : S.far), sp: S.sp }))
      : [{ dir: rot(v.isMiss ? G.side * 0.09 : 0), L: reach, sp: 1 }];
    for (const S of shots) { S.b = v25MSprite('#fff3c4', 1); S.t = v25MMesh(V25M.unitCyl, '#ffe8a8', 0.8); g.add(S.b, S.t);
      if (!v.isMiss) { S.f = v25MSprite('#ffe08a', 0); S.f.position.copy(M).addScaledVector(S.dir, S.L); g.add(S.f); } }
    if (!v.isMiss && !G.shot) flashAt(B0.clone().addScaledVector(d, -0.4), '#ffd166', 12, 1.3);
    e.weapon = (p) => {
      const kf = p / FL; P.flashS.visible = P.flashW.visible = kf < 1;
      if (kf < 1) { const r = (0.18 + 0.3 * Math.sin(Math.min(1, kf * 1.6) * Math.PI / 2)) * (G.shot ? 1.45 : 1) * 2.2; P.flashS.scale.setScalar(r); P.flashW.scale.setScalar(r * 0.5); P.flashS.material.opacity = P.flashW.material.opacity = 1 - kf * kf; }
      P.smoke.forEach(m => { const k = Math.min(1, p / 0.9), [ox, oz, s] = m.userData.o; m.visible = k < 1; m.position.set(M.x + ox, M.y + 0.35 * k, M.z + oz).addScaledVector(d, 0.1 * k);
        m.scale.setScalar(0.3 * s * (1 + k * 1.4)); m.material.opacity = 0.35 * (1 - k); });
      for (const S of shots) {
        const t0 = FL * 0.35, t1 = t0 + (HIT - t0) / S.sp, k = (p - t0) / (t1 - t0), over = v.isMiss ? Math.max(0, (p - t1) / 0.3) : 0;
        const fly = k >= 0 && (k < 1 || (v.isMiss && over < 1)); S.b.visible = S.t.visible = fly;
        if (fly) { const dd = S.L * Math.min(1, k) + (v.isMiss ? 2.2 * over : 0), pos = M.clone().addScaledVector(S.dir, dd), tail = pos.clone().addScaledVector(S.dir, -Math.min(dd, G.shot ? 0.45 : 0.85)); // the streak starts at the barrel
          S.b.position.copy(pos); S.b.scale.setScalar(G.shot ? 0.08 : 0.12); v25MSpan(S.t, tail, pos, G.shot ? 0.01 : 0.016); const op = v.isMiss && over > 0 ? 1 - over : 1; S.b.material.opacity = op; S.t.material.opacity = 0.75 * op; }
        if (S.f) { const q = (p - t1) / 0.22; S.f.visible = q > 0 && q < 1; if (S.f.visible) { S.f.scale.setScalar(0.3 * (1 + q)); S.f.material.opacity = 1 - q; } }
      }
      flashStep(p < HIT ? 0 : (p - HIT) / (1 - HIT), 0.8 * span); };
  }
}
/* ---------- v.0511 (GM picked "Remaining effects"): 🧨 the last flat effects built in 3D ----------
   Same rules as above (each one takes its 2D instance's start and length, so every hit, number and banner timed to the 2D
   animation still lines up; players get 3D only when both ends are in a crawler's sight right now):
   🧨 dynamite: a modelled stick with a burning fuse lobs from the thrower to the aimed square, tumbling, with a smoke trail and a
   shadow on the floor; a missed throw bounces twice (dust puffs) to where it really lands; the fuse burns down; then the bang
   (flash, fireball, shock ring, embers, debris that falls back to the floor, smoke curls rising for a few seconds). Same phase
   lengths as 2D (`dynTimes`), so the 💥 banner and the damage still wait for the bang.
   🪨 dirt clod: a lumpy clod tears up out of the floor under the caster, hangs over their head, then flies in an arc and bursts into
   chunks and dust (a miss lands past). 🌀 vortex: a spinning funnel and dark core on the target, with swirling tendrils and motes
   drawn back to the caster. ✨ teleport: a light pillar shrinks at the start, grows at the end, a streak between them.
   🔯 summon: a turning circle and star on the floor, spikes jutting up out of it, motes rising. 🔮 aura: a rune ring turning on the
   floor round the target, a second one at chest height, motes rising. ➰ ranged misses (and the generic 'miss'): a grey tracer
   sails past the target and fizzles, with the floating "MISS!" tag, as the 2D board draws for every ranged miss. Look only. */
for (const k of ['dynamite', 'dirtclod', 'vortex', 'teleport', 'summon', 'aura']) V25M.KINDS.add(k);
const V25M_MORE = new Set(['dynamite', 'dirtclod', 'vortex', 'teleport', 'summon', 'aura']);
const V25M_OWNMISS = new Set(['eyebeams', 'beam', 'lightning', 'projectile', 'arrow', 'spit', 'gunshot', 'dynamite', 'dirtclod']); // kinds whose 3D miss is drawn their own way
function v25MRangedMiss(v) { return (v.isMiss || v.vfxType === 'miss') && !v25MMelee(v) && !V25M_OWNMISS.has(v.vfxType); }
function v25MMoreOf(v) { return v.vfxType === 'dynamite' || v.vfxType === 'dirtclod' || v25MRangedMiss(v) || (!v.isMiss && V25M_MORE.has(v.vfxType)); }
function v25MFloorAt(px, py, y) { const m = state.map, c = num(m.cell, 70) || 70; return new V25.T.Vector3((px - num(m.offX)) / c, y || 0, (py - num(m.offY)) / c); }
function v25MSoft(col, op) { const s = new V25.T.Sprite(new V25.T.SpriteMaterial({ map: v25MGlow(), color: col, transparent: true, opacity: op, depthWrite: false })); s.renderOrder = 5; return s; }
function v25MSolid(geo, col) { const m = new V25.T.Mesh(geo, new V25.T.MeshStandardMaterial({ color: col, roughness: 0.85, metalness: 0, flatShading: true, transparent: true, opacity: 1 })); m.renderOrder = 4; return m; }
function v25MFlat(geo, col, op) { geo.rotateX(-Math.PI / 2); return v25MMesh(geo, col, op); }
function v25MRnd(id) { let seed = 7; for (const ch of String(id)) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0; return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
const v25MEz = q => 1 - Math.pow(1 - Math.max(0, Math.min(1, q)), 3);
function v25MLabel(text) { // the floating "MISS!" pill, drawn like the 2D one
  const c = document.createElement('canvas'); c.width = 256; c.height = 72; const x = c.getContext('2d');
  x.font = '900 40px JetBrains Mono, monospace'; const w = Math.min(244, x.measureText(text).width + 40);
  x.fillStyle = 'rgba(15,23,42,.92)'; x.strokeStyle = 'rgba(148,163,184,.9)'; x.lineWidth = 4; x.beginPath(); x.roundRect ? x.roundRect(128 - w / 2, 8, w, 56, 18) : x.rect(128 - w / 2, 8, w, 56); x.fill(); x.stroke();
  x.fillStyle = '#e2e8f0'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 38);
  const t = new V25.T.CanvasTexture(c); t.colorSpace = V25.T.SRGBColorSpace; t.userData.own = 1;
  const s = new V25.T.Sprite(new V25.T.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); s.renderOrder = 9; s.scale.set(0.95, 0.27, 1); return s;
}
function v25MMore(e) {
  const v = e.v;
  if (v.vfxType === 'dynamite') return v25MDyn(e);
  if (v.vfxType === 'dirtclod') return v25MClod(e);
  if (v25MRangedMiss(v)) return v25MMissFx(e);
  ({ vortex: v25MVortex, teleport: v25MTele, summon: v25MSummon, aura: v25MAura })[v.vfxType](e);
}
// ----- ranged miss -----
function v25MMissFx(e) {
  const T = V25.T, v = e.v, g = e.g, P = e.parts, A = e.A, B0 = e.B0, span = e.span, col = v.vfxColor || '#94a3b8';
  const d = new T.Vector3(B0.x - A.x, 0, B0.z - A.z); if (d.lengthSq() < 1e-6) d.set(1, 0, 0); d.normalize();
  const side = v.missSide || 1, perp = new T.Vector3(-d.z * side, 0, d.x * side), End = B0.clone().addScaledVector(perp, span * 0.5 * 1.15 + 0.35).addScaledVector(d, 0.85);
  P.glow = v25MMesh(V25M.unitCyl, col, 0.5); P.core = v25MMesh(V25M.unitCyl, '#e2e8f0', 0.85); g.add(P.glow, P.core);
  P.puff = v25MSparks('#94a3b8', 12, End, 0.55, 0.3, 0.08); g.add(P.puff.pts);
  P.tag = v25MLabel(String(v.missLabel || 'MISS!')); g.add(P.tag);
  const top = B0.y * 1.75 + 0.2;
  e.weapon = (p, el, fade) => { const tr = Math.min(1, p * 2.2), tl = Math.max(0, tr - 0.45), h = new T.Vector3().lerpVectors(A, End, tr), t = new T.Vector3().lerpVectors(A, End, tl);
    P.glow.visible = P.core.visible = tr > tl; if (tr > tl) { v25MSpan(P.glow, t, h, 0.05 * (1 - p * 0.5)); v25MSpan(P.core, t, h, 0.015 * (1 - p * 0.5)); }
    P.glow.material.opacity = 0.5 * fade; P.core.material.opacity = 0.85 * fade; P.puff.step(p * 0.45, 0.7 * fade);
    P.tag.position.set(B0.x, top + p * 0.3, B0.z); P.tag.material.opacity = fade; };
}
// ----- dynamite -----
function v25MDyn(e) {
  const T = V25.T, v = e.v, g = e.g, P = e.parts, rnd = v25MRnd(v.id), TT = v.T || dynTimes({ s: { x: 0, y: 0 }, a: { x: 0, y: 0 }, d: { x: 0, y: 0 } });
  const S = v25MPoint(v.sx, v.sy, 'chest'), Aim = v25MFloorAt(v.ax, v.ay, 0.08), Land = v25MFloorAt(v.dx, v.dy, 0.08), R = Math.max(0.9, num(v.r) + 0.6), spin = v.spin || 1;
  // the stick: red body, paper band, a fuse that burns down, a spark at its tip
  P.hold = new T.Group(); P.stick = new T.Group(); P.hold.add(P.stick); g.add(P.hold);
  P.stick.add(v25MSolid(new T.CylinderGeometry(0.06, 0.06, 0.34, 10).rotateZ(Math.PI / 2), '#dc2626'), v25MSolid(new T.CylinderGeometry(0.064, 0.064, 0.1, 10).rotateZ(Math.PI / 2), '#fef3c7'));
  P.fuse = v25MSolid(new T.CylinderGeometry(0.009, 0.009, 0.1, 4).translate(0, 0.05, 0), '#d6c7a1'); P.fuse.position.set(0.17, 0, 0); P.fuse.rotation.z = -0.6; P.stick.add(P.fuse);
  P.spark = v25MSprite('#fde68a', 1); P.stick.add(P.spark); P.stick.scale.setScalar(1.3);
  P.shadow = v25MPlain(new T.CircleGeometry(1, 20).rotateX(-Math.PI / 2), '#000000', 0.35); g.add(P.shadow);
  P.trail = Array.from({ length: 7 }, () => { const m = v25MSoft('#cbd5e1', 0); g.add(m); return m; }); P.hist = [];
  P.puffs = [0, 1].map(() => { const m = v25MSoft('#a8a29e', 0); g.add(m); return m; });
  P.pre = v25MSprite('#fdba74', 0); P.pre.position.copy(Land).setY(0.15); g.add(P.pre);
  // the bang
  const at = Land.clone().setY(0.4); P.flash = v25MSprite('#fffbea', 0); P.flash.position.copy(at); g.add(P.flash);
  P.fire = Array.from({ length: 12 }, (_, i) => { const m = v25MSprite(i < 3 ? '#fff7ed' : i % 2 ? '#f97316' : '#fbbf24', 0), a = rnd() * 6.283, el2 = (rnd() - 0.2) * 1.1;
    g.add(m); return { m, hot: i < 3, d: new T.Vector3(Math.cos(a) * Math.cos(el2), Math.sin(el2) * 0.8 + 0.3, Math.sin(a) * Math.cos(el2)).multiplyScalar(i < 3 ? 0.1 : 0.35 + rnd() * 0.35), z: 0.8 + rnd() * 0.6 }; });
  P.ring = v25MFlat(new T.RingGeometry(0.88, 1, 48), '#ffedd5', 0); P.ring.position.set(Land.x, 0.04 + v25LiftAt(Land.x, Land.z), Land.z); g.add(P.ring);
  P.glowF = v25MFlat(new T.CircleGeometry(1, 32), '#f97316', 0); P.glowF.material.map = v25MGlow(); P.glowF.position.set(Land.x, 0.035 + v25LiftAt(Land.x, Land.z), Land.z); g.add(P.glowF);
  P.emb = v25MSparks('#fdba74', 30, at, 2.2 * R, 1.6, 0.09); g.add(P.emb.pts);
  P.debris = Array.from({ length: 22 }, () => { const s = 0.04 + rnd() * 0.07, m = v25MSolid(new T.BoxGeometry(s, s * 0.7, s), rnd() < 0.35 ? '#b91c1c' : '#57534e'), a = rnd() * 6.283;
    g.add(m); return { m, dx: Math.cos(a), dz: Math.sin(a), sp: R * (0.5 + rnd() * 1.1), up: 1.5 + rnd() * 2.2, rot: rnd() * 6 }; });
  P.smoke = Array.from({ length: 12 }, (_, i) => { const m = v25MSoft(i % 2 ? '#a8a29e' : '#cbc8c4', 0); g.add(m);
    return { m, ox: (rnd() - 0.5) * R * 0.8, oz: (rnd() - 0.5) * R * 0.8, sz: 0.5 + rnd() * 0.6, ph: rnd() * 6.283, sp: 0.7 + rnd() * 0.6, lag: (i >> 1) * 120 + rnd() * 200 }; });
  const yawTo = (a, b) => { const dx = b.x - a.x, dz = b.z - a.z; if (dx * dx + dz * dz > 1e-6) P.hold.rotation.y = Math.atan2(-dz, dx); };
  const arcAt3 = (a, b, h, k) => new T.Vector3().lerpVectors(a, b, k).setY(a.y + (b.y - a.y) * k + 4 * h * k * (1 - k));
  e.weapon = (p, el) => {
    const { fly, bounce, boomAt, boom, smoke } = TT, pre = el < boomAt, fuseLeft = 1 - Math.min(1, el / Math.max(1, boomAt));
    P.hold.visible = P.shadow.visible = pre; let pos = Land.clone(), puffs = [];
    if (pre) {
      if (el < fly) { const k = el / fly, dist = Math.hypot(Aim.x - S.x, Aim.z - S.z), peak = Math.min(1.3, 0.45 + dist * 0.15);
        pos = arcAt3(S, Aim, peak, k); yawTo(S, Aim); P.stick.rotation.z = spin * k * 11; }
      else if (el < fly + bounce) { const q = (el - fly) / bounce, split = 0.62, hop = q < split ? 0 : 1, k = hop ? (q - split) / (1 - split) : q / split;
        const mid = new T.Vector3().lerpVectors(Aim, Land, 0.7), a = hop ? mid : Aim, b = hop ? Land : mid; pos = arcAt3(a, b, hop ? 0.18 : 0.42, k); yawTo(Aim, Land);
        P.stick.rotation.z = spin * (11 + q * 5); puffs = [[Aim, q / 0.4], [mid, hop ? (q - split) / 0.35 : -1]]; }
      else { P.stick.rotation.z = spin * 16 + Math.sin(el * 0.04) * 0.05; }
      P.hold.position.copy(pos); const hgt = Math.max(0, pos.y - 0.08);
      P.shadow.position.set(pos.x, 0.03 + v25LiftAt(pos.x, pos.z), pos.z); P.shadow.scale.setScalar(0.22); P.shadow.material.opacity = Math.max(0.1, 0.38 - hgt / 4);
      P.fuse.scale.y = Math.max(0.08, fuseLeft); const fl = 0.1 * Math.max(0.08, fuseLeft); P.spark.position.set(0.17 + Math.sin(0.6) * fl, Math.cos(0.6) * fl, 0);
      P.spark.scale.setScalar(0.13 * (0.75 + Math.sin(el * 0.05) * 0.25)); P.spark.material.opacity = 1;
      P.hist.unshift(pos.clone()); if (P.hist.length > 22) P.hist.pop();
      P.trail.forEach((m, i) => { const h2 = P.hist[(i + 1) * 3]; m.visible = el < fly && !!h2; if (!m.visible) return; m.position.copy(h2); m.scale.setScalar(0.1 + i * 0.035); m.material.opacity = 0.3 - i * 0.035; });
      P.puffs.forEach((m, i) => { const pf = puffs[i]; m.visible = !!pf && pf[1] >= 0 && pf[1] <= 1; if (!m.visible) return; m.position.copy(pf[0]).setY(0.12); m.scale.setScalar(0.25 + pf[1] * 0.6); m.material.opacity = 0.45 * (1 - pf[1]); });
      const kb = el > fly + bounce && fly ? (el - fly - bounce) / Math.max(1, boomAt - fly - bounce) : 0; P.pre.visible = kb > 0; P.pre.scale.setScalar(0.5 + kb * 0.4); P.pre.material.opacity = 0.25 + kb * 0.45;
    } else { P.trail.forEach(m => m.visible = false); P.puffs.forEach(m => m.visible = false); P.pre.visible = false; }
    const t = el - boomAt, inBoom = t >= 0 && t < boom, k = t / boom;
    P.flash.visible = P.ring.visible = P.glowF.visible = P.emb.pts.visible = inBoom; P.fire.forEach(f => f.m.visible = inBoom);
    if (inBoom) {
      P.flash.scale.setScalar(R * (1 + k * 4)); P.flash.material.opacity = k < 0.14 ? 1 - k / 0.14 : 0;
      const r = (0.3 + 0.8 * v25MEz(k)) * R; for (const f of P.fire) { f.m.position.copy(at).addScaledVector(f.d, r * 1.4); f.m.position.y += k * 0.4;
        f.m.scale.setScalar(r * (f.hot ? 1.3 * (1 - k * 0.5) : 1.1 * f.z)); f.m.material.opacity = f.hot ? 0.95 * Math.max(0, 1 - k * 1.8) : 0.8 * (1 - k) * Math.min(1, k * 10); }
      P.ring.scale.setScalar(R * (0.3 + v25MEz(k) * 0.95)); P.ring.material.opacity = Math.max(0, 0.9 * (1 - k * 1.4));
      P.glowF.scale.setScalar(R * 1.3); P.glowF.material.opacity = 0.7 * (1 - k); P.emb.step(k * 0.8, 1 - k);
    }
    const ts = Math.max(0, t / 1000); P.debris.forEach(d => { const on = t >= 0 && t < boom * 1.6; d.m.visible = on; if (!on) return; const kk = t / (boom * 1.6), dd = d.sp * v25MEz(Math.min(1, kk * 1.3));
      d.m.position.set(Land.x + d.dx * dd, Math.max(0.03, 0.25 + d.up * ts - 4.9 * ts * ts), Land.z + d.dz * dd); d.m.rotation.set(d.rot + kk * 8, d.rot * 2 + kk * 5, 0); d.m.material.opacity = 1 - kk * kk; });
    P.smoke.forEach(s => { const q = (t - s.lag) / smoke, on = q > 0 && q < 1; s.m.visible = on; if (!on) return;
      s.m.position.set(Land.x + s.ox + Math.sin(s.ph + q * 6) * 0.25 * q, 0.25 + Math.min(1.25, 1.3 * v25MEz(q) * s.sp), Land.z + s.oz);
      s.m.scale.setScalar(s.sz * (0.7 + q * 1.8)); s.m.material.opacity = 0.55 * Math.pow(1 - q, 1.3) * Math.min(1, q * 8); });
  };
}
// ----- dirt clod -----
function v25MClod(e) {
  const T = V25.T, v = e.v, g = e.g, P = e.parts, rnd = v25MRnd(v.id), span = e.span, A = e.A, B = e.B;
  const r = 0.34 * Math.min(1.6, Math.max(0.8, span * 0.9)), ph = rnd() * 6, geo = new T.IcosahedronGeometry(1, 2), pa = geo.attributes.position;
  for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), k = 1 + 0.17 * Math.sin(3 * x + ph) * Math.cos(2.5 * y + 1) + 0.11 * Math.sin(4 * z + 2 * ph); pa.setXYZ(i, x * k, y * k * 0.86, z * k); }
  geo.computeVertexNormals();
  P.clod = new T.Group(); P.clod.add(v25MSolid(geo, '#6b4423'));
  for (let i = 0; i < 5; i++) { const a = rnd() * 6.283, b = (rnd() - 0.5) * 2, m = v25MSolid(new T.SphereGeometry(0.16, 6, 4), '#a09080'); m.position.set(Math.cos(a) * Math.cos(b) * 0.88, Math.sin(b) * 0.76, Math.sin(a) * Math.cos(b) * 0.88); P.clod.add(m); }
  for (const k of [-0.25, 0, 0.22]) { const m = v25MSolid(new T.ConeGeometry(0.05, 0.42, 4).translate(0, 0.21, 0), '#5fa83a'); m.position.set(k, 0.72, k * 0.4); m.rotation.z = -k * 1.2; P.clod.add(m); }
  P.clod.scale.setScalar(r); g.add(P.clod);
  P.hole = v25MPlain(new T.CircleGeometry(1, 20).rotateX(-Math.PI / 2), '#2a1a0c', 0); P.hole.position.set(A.x, 0.03 + v25LiftAt(A.x, A.z), A.z); g.add(P.hole);
  P.crumbs = v25MSparks('#5a3a1c', 16, new T.Vector3(A.x, A.y + 0.6, A.z), 0.35, 0.2, 0.05, true); g.add(P.crumbs.pts);
  P.glow = v25MSprite('#d2a05a', 0); g.add(P.glow);
  P.trail = Array.from({ length: 5 }, () => { const m = v25MSoft('#7a5530', 0); g.add(m); return m; });
  P.dust = Array.from({ length: 4 }, () => { const m = v25MSoft('#967046', 0); g.add(m); return m; });
  P.ring = v25MFlat(new T.RingGeometry(0.85, 1, 40), '#ffe6be', 0); P.ring.position.set(B.x, 0.04 + v25LiftAt(B.x, B.z), B.z); g.add(P.ring);
  P.chunks = Array.from({ length: 16 }, () => { const s = 0.05 + rnd() * 0.09, m = v25MSolid(new T.BoxGeometry(s, s * 0.8, s), s > 0.1 ? '#6b4423' : '#a08f80'), a = rnd() * 6.283;
    g.add(m); return { m, dx: Math.cos(a), dz: Math.sin(a), sp: 0.6 + rnd() * 1.1, up: 1 + rnd() * 1.8, rot: rnd() * 6 }; });
  const H = new T.Vector3(A.x, A.y + 0.8, A.z), dist = H.distanceTo(B), M = new T.Vector3().lerpVectors(H, B, 0.5); M.y = Math.max(H.y, B.y) + 0.35 + dist * 0.05;
  const bez = k => new T.Vector3(((1 - k) ** 2) * H.x + 2 * (1 - k) * k * M.x + k * k * B.x, ((1 - k) ** 2) * H.y + 2 * (1 - k) * k * M.y + k * k * B.y, ((1 - k) ** 2) * H.z + 2 * (1 - k) * k * M.z + k * k * B.z);
  const spin = rnd() < 0.5 ? -1 : 1;
  e.weapon = (p, el) => {
    const flying = p < DIRT_FLY; P.clod.visible = flying; P.hole.visible = p < DIRT_HOVER; P.crumbs.pts.visible = p < DIRT_HOVER; P.glow.visible = p >= DIRT_RISE && p < DIRT_HOVER;
    P.trail.forEach(m => m.visible = false);
    if (p < DIRT_RISE) { const k = v25MEz(p / DIRT_RISE); P.clod.position.set(A.x, 0.05 + (H.y - 0.05) * k, A.z); P.clod.scale.setScalar(r * (0.35 + 0.65 * k)); P.clod.rotation.y = spin * k * 0.4;
      P.hole.scale.setScalar(0.34 * (1 - k * 0.4) * span); P.hole.material.opacity = 0.6 * (1 - k * 0.5); P.crumbs.at.copy(P.clod.position); P.crumbs.step((p / DIRT_RISE) * 0.4, 0.9); }
    else if (p < DIRT_HOVER) { const k = (p - DIRT_RISE) / (DIRT_HOVER - DIRT_RISE), bob = Math.sin(k * Math.PI * 3) * 0.06;
      P.clod.position.set(H.x, H.y + bob, H.z); P.clod.scale.setScalar(r * (1 + Math.sin(k * Math.PI * 6) * 0.03)); P.clod.rotation.y = spin * (0.4 + Math.sin(k * 5) * 0.12);
      P.hole.material.opacity = 0.3 * (1 - k); P.glow.position.copy(P.clod.position); P.glow.scale.setScalar(r * 4); P.glow.material.opacity = 0.35;
      P.crumbs.at.copy(P.clod.position); P.crumbs.step(((k * 2) % 1) * 0.5, 1 - ((k * 2) % 1)); }
    else if (flying) { const k = (p - DIRT_HOVER) / (DIRT_FLY - DIRT_HOVER), q = k * k * (3 - 2 * k); P.clod.position.copy(bez(q)); P.clod.rotation.set(spin * q * 5, spin * (0.4 + q * 9), 0);
      P.trail.forEach((m, i) => { const q2 = Math.max(0, q - (i + 1) * 0.035); m.visible = true; m.position.copy(bez(q2)); m.scale.setScalar(r * 2 * (0.7 - i * 0.09)); m.material.opacity = 0.28 - i * 0.045; }); }
    const k = p < DIRT_FLY ? -1 : (p - DIRT_FLY) / (1 - DIRT_FLY), splat = k >= 0;
    P.ring.visible = splat && k < 0.25; P.dust.forEach(m => m.visible = splat); P.chunks.forEach(c => c.m.visible = splat);
    if (splat) { P.ring.scale.setScalar(0.3 + k * 2); P.ring.material.opacity = 0.8 * (1 - k / 0.25);
      P.dust.forEach((m, i) => { m.position.set(B.x + (i - 1.5) * 0.12, 0.15 + k * 0.3 + i * 0.05, B.z + ((i * 7) % 3 - 1) * 0.1); m.scale.setScalar(0.5 + k * 1.3); m.material.opacity = 0.5 * (1 - k); });
      const ts = k * (1 - DIRT_FLY) * DIRT_MS / 1000; P.chunks.forEach(c => { const dd = c.sp * v25MEz(Math.min(1, k * 1.3));
        c.m.position.set(B.x + c.dx * dd, Math.max(0.03, B.y + c.up * ts - 4.9 * ts * ts), B.z + c.dz * dd); c.m.rotation.set(c.rot + k * 6, c.rot, 0); c.m.material.opacity = 1 - k * k; }); }
  };
}
// ----- vortex -----
function v25MVortex(e) {
  const T = V25.T, v = e.v, g = e.g, P = e.parts, A = e.A, B = e.B0, span = e.span, col = e.col, rnd = v25MRnd(v.id);
  P.arms = [0, 1, 2].map(i => { const m = v25MArcMesh(i ? col : '#ffffff', 0.8); m.rotation.x = -Math.PI / 2; m.position.set(B.x, 0.12 + i * 0.25 * span, B.z); g.add(m); return m; });
  P.core = v25MSoft('#1e1b4b', 0); P.core.position.copy(B); P.halo = v25MSprite(col, 0); P.halo.position.copy(B); g.add(P.halo, P.core);
  P.tend = [0, 1, 2, 3].map(r => Array.from({ length: 16 }, () => { const m = v25MMesh(V25M.unitCyl, r ? col : '#ffffff', 0.6); g.add(m); return m; }));
  P.motes = Array.from({ length: 18 }, (_, i) => { const m = v25MSprite(i % 3 ? col : '#ffffff', 0); g.add(m); return { m, ph: rnd() * 6.283, i }; });
  const d = new T.Vector3().subVectors(A, B), perp = new T.Vector3(-d.z, 0, d.x).normalize(), up = new T.Vector3(0, 1, 0);
  e.weapon = (p, el, fade) => {
    const coreR = 0.5 * span * (1.2 - p * 0.4);
    P.arms.forEach((m, i) => { v25MArc(m, coreR * (0.7 + i * 0.16) * 0.92, coreR * (0.7 + i * 0.16), p * 7 + i * 2.094, Math.PI * 1.15); m.material.opacity = 0.85 * fade; });
    P.core.scale.setScalar(coreR * 2.2); P.core.material.opacity = 0.75 * fade; P.halo.scale.setScalar(coreR * 3.2); P.halo.material.opacity = 0.5 * fade;
    const reach = Math.min(1, p * 1.5);
    P.tend.forEach((segs, r) => { const side = r % 2 ? -1 : 1, amp = (0.28 + r * 0.1) * side, pt = t => { const sw = Math.sin(t * Math.PI * 2 + p * 10 + r) * amp * Math.sin(t * Math.PI);
        return new T.Vector3().lerpVectors(B, A, t).addScaledVector(perp, sw).addScaledVector(up, sw * 0.4 * side); };
      segs.forEach((m, s) => { const a = pt(reach * s / 16), b = pt(reach * (s + 1) / 16); v25MSpan(m, a, b, 0.02); m.material.opacity = 0.6 * fade; }); });
    P.motes.forEach(q => { const t = Math.min(1, Math.max(0, p * 1.25 - (q.i % 6) * 0.04)), sw = Math.sin(t * Math.PI * 2 + q.ph) * 0.35 * (1 - t);
      q.m.position.lerpVectors(B, A, t).addScaledVector(perp, sw).addScaledVector(up, Math.cos(q.ph + t * 6) * 0.15 * (1 - t)); q.m.scale.setScalar(0.12); q.m.material.opacity = fade * (t < 1 ? 1 : 0); });
  };
}
// ----- teleport -----
function v25MTele(e) {
  const T = V25.T, v = e.v, g = e.g, P = e.parts, span = e.span, col = e.col;
  const ends = [v25MFloorAt(v.sx, v.sy, 0), v25MFloorAt(v.dx, v.dy, 0)];
  P.ports = ends.map((at, i) => { const disc = v25MFlat(new T.CircleGeometry(1, 32), col, 0); disc.material.map = v25MGlow(); disc.position.set(at.x, 0.035 + v25LiftAt(at.x, at.z), at.z);
    const ring = v25MFlat(new T.RingGeometry(0.88, 1, 40), i ? '#ffffff' : col, 0); ring.position.set(at.x, 0.04 + v25LiftAt(at.x, at.z), at.z);
    const pil = v25MMesh(V25M.unitCyl, col, 0, { map: v25MFadeUp() }); pil.position.set(at.x, 0 + v25LiftAt(at.x, at.z), at.z);
    const sp = v25MSparks(i ? '#ffffff' : col, 14, at.clone().setY(0.4), 1.2, 1.2, 0.08); g.add(disc, ring, pil, sp.pts); return { disc, ring, pil, sp }; });
  const a = ends[0].clone().setY(0.45), b = ends[1].clone().setY(0.45);
  P.streak = Array.from({ length: 12 }, () => { const m = v25MSprite(col, 0); g.add(m); return m; });
  e.weapon = (p, el, fade) => {
    const rs = [Math.max(0.07, 0.6 * span * (1.25 - p * 0.95)), 0.6 * span * (0.25 + p * 1.05)];
    P.ports.forEach((o, i) => { const r = rs[i]; o.disc.scale.setScalar(r * 1.2); o.disc.material.opacity = 0.7 * fade; o.ring.scale.setScalar(r); o.ring.material.opacity = 0.9 * fade;
      o.pil.scale.set(r * 0.55, 1.6 * span, r * 0.55); o.pil.material.opacity = 0.22 * fade; o.sp.step(p * 0.9, fade); });
    P.streak.forEach((m, i) => { const t = ((i + 0.5) / 12 + el / 1400) % 1; m.position.lerpVectors(a, b, t); m.scale.setScalar(0.16 * (1 - p * 0.6)); m.material.opacity = 0.6 * fade * Math.sin(t * Math.PI); });
  };
}
// ----- summon -----
function v25MSummon(e) {
  const T = V25.T, v = e.v, g = e.g, P = e.parts, span = e.span, col = e.col, rnd = v25MRnd(v.id), at = v25MFloorAt(v.dx, v.dy, 0), ringR = 0.6 * span * 1.2;
  P.hold = new T.Group(); P.hold.position.set(at.x, 0.035 + v25LiftAt(at.x, at.z), at.z); g.add(P.hold);
  P.ring = v25MFlat(new T.RingGeometry(ringR * 0.93, ringR, 56), col, 0); P.hold.add(P.ring);
  const pts = Array.from({ length: 5 }, (_, i) => { const a = i * 2 * Math.PI / 5 - Math.PI / 2; return new T.Vector3(Math.cos(a) * ringR * 0.92, 0, Math.sin(a) * ringR * 0.92); });
  P.star = pts.map((pt, i) => { const m = v25MMesh(V25M.unitCyl, '#ffffff', 0); v25MSpan(m, pt, pts[(i + 2) % 5], 0.012); P.hold.add(m); return m; });
  const cone = new T.ConeGeometry(0.05, 1, 5).translate(0, 0.5, 0);
  P.spikes = Array.from({ length: 8 }, (_, s) => { const m = v25MMesh(cone, s % 2 ? '#ffffff' : col, 0); g.add(m); return m; });
  P.motes = Array.from({ length: 16 }, (_, i) => { const m = v25MSprite(i % 3 ? col : '#ffffff', 0), a = rnd() * 6.283, rr = rnd() * ringR * 0.9; g.add(m); return { m, x: at.x + Math.cos(a) * rr, z: at.z + Math.sin(a) * rr, d: rnd() * 0.3 }; });
  e.weapon = (p, el, fade) => {
    P.hold.rotation.y = -p * 1.5; P.ring.material.opacity = 0.9 * fade; P.star.forEach(m => m.material.opacity = 0.75 * fade);
    P.spikes.forEach((m, s) => { const a = 2 * Math.PI * s / 8 + p * 0.35, h = ringR * (0.25 + Math.sin(p * Math.PI) * 0.9);
      m.position.set(at.x + Math.cos(a) * ringR * 0.42, 0, at.z + Math.sin(a) * ringR * 0.42); m.rotation.set(0, -a, 0); m.rotateZ(-0.45); m.scale.set(1 - p * 0.35, h, 1 - p * 0.35); m.material.opacity = 0.85 * fade; });
    P.motes.forEach(q => { const t = Math.max(0, Math.min(1, (p - q.d) / 0.7)); q.m.position.set(q.x, 0.05 + t * 0.85 * span, q.z); q.m.scale.setScalar(0.1); q.m.material.opacity = fade * Math.sin(t * Math.PI); });
  };
}
// ----- aura -----
function v25MAura(e) {
  const T = V25.T, v = e.v, g = e.g, P = e.parts, span = e.span, col = e.col, rnd = v25MRnd(v.id), at = v25MFloorAt(v.dx, v.dy, 0), B = e.B0;
  const mk = () => { const h = new T.Group(), ring = v25MFlat(new T.RingGeometry(0.95, 1, 56), col, 0); h.add(ring);
    for (let i = 0; i < 12; i++) h.add(v25MFlat(new T.RingGeometry(0.72, 0.75, 4, 1, i * Math.PI / 6, 0.26), '#ffffff', 0));
    for (let t = 0; t < 8; t++) { const a = t * Math.PI / 4, m = v25MMesh(V25M.unitCyl, '#ffffff', 0); v25MSpan(m, new T.Vector3(Math.cos(a) * 0.76, 0, Math.sin(a) * 0.76), new T.Vector3(Math.cos(a) * 1.06, 0, Math.sin(a) * 1.06), 0.012); h.add(m); }
    g.add(h); return h; };
  P.low = mk(); P.low.position.set(at.x, 0.04 + v25LiftAt(at.x, at.z), at.z); P.high = mk(); P.high.position.set(at.x, B.y, at.z);
  P.motes = Array.from({ length: 14 }, (_, i) => { const m = v25MSprite(i % 3 ? col : '#ffffff', 0), a = rnd() * 6.283, rr = (0.15 + rnd() * 0.3) * span; g.add(m); return { m, a, rr, ph: rnd() * 6.283, y0: rnd() * 0.4 }; });
  e.weapon = (p, el, fade) => {
    const R = 0.5 * span * (0.85 + p * 0.45);
    for (const [h, sc, dir, op] of [[P.low, R, 1, 1], [P.high, R * 0.7, -1, 0.5]]) { h.scale.setScalar(sc); h.rotation.y = dir * p * 2.4;
      h.children.forEach((m, i) => { m.material.opacity = (i ? 0.7 : 0.85) * fade * op; }); }
    P.motes.forEach(q => { const y = q.y0 + p * 0.9 * span; q.m.position.set(at.x + Math.cos(q.a) * q.rr + Math.sin(p * 5 + q.ph) * 0.08, 0.1 + y, at.z + Math.sin(q.a) * q.rr); q.m.scale.setScalar(0.11 * (1 - p * 0.35)); q.m.material.opacity = fade; });
  };
}
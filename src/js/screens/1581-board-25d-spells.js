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
const V25M = { list: [], glow: null, unitCyl: null, dome: null, sphere: null, KINDS: new Set(['eyebeams', 'beam', 'lightning', 'projectile', 'burst', 'heal', 'shield']) };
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
function v25MSparks(col, n, at, speed, up, size) {
  const T = V25.T, pos = new Float32Array(n * 3), geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  const pts = new T.Points(geo, new T.PointsMaterial({ map: v25MGlow(), size: size || 0.12, sizeAttenuation: true, ...v25MAdd(col, 1) })); pts.renderOrder = 6;
  const vel = []; for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, e = (Math.random() - 0.2) * 1.2, s = speed * (0.4 + Math.random() * 0.8);
    vel.push([Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s + up * Math.random(), Math.sin(a) * Math.cos(e) * s]); }
  return { pts, vel, at: at.clone(), step(t, op) { for (let i = 0; i < n; i++) { const v = vel[i]; pos[i * 3] = this.at.x + v[0] * t; pos[i * 3 + 1] = Math.max(0.02, this.at.y + v[1] * t - 3.2 * t * t); pos[i * 3 + 2] = this.at.z + v[2] * t; }
    geo.attributes.position.needsUpdate = true; pts.material.opacity = op; } };
}
// ----- where an effect starts and ends, in the 3D world -----
function v25MPoint(px, py, what) {
  const T = V25.T, m = state.map, c = num(m.cell, 70) || 70, x = (px - num(m.offX)) / c, z = (py - num(m.offY)) / c;
  let best = null, bd = 1e9; for (const [id, o] of V25.toks) { const d = Math.hypot(o.g.position.x - x, o.g.position.z - z), t = tok(id), sz = Math.max(1, num(t && t.size, 1)); if (d < 0.6 * sz && d < bd) { bd = d; best = { o, sz }; } }
  let y = 0.5; if (best) { const { o, sz } = best, fig = o.figs && !o.top, H = fig ? V25_FIG_H * sz : 0.9 * sz; y = what === 'eyes' ? (fig ? 0.86 * H : 0.08 + 0.62 * sz) : (fig ? 0.55 * H : 0.08 + 0.45 * sz); }
  return new T.Vector3(x, y, z);
}
function v25MSeen(px, py) { // players: is this spot in a crawler's sight right now? (same picture the fog uses)
  if (!(IS_PLAYER && V25U.uOn.value > 0.5)) return true; const vt = V25U.uVis.value; if (!vt || !vt.image || !vt.image.data) return true;
  const m = state.map, c = num(m.cell, 70) || 70, cols = num(m.cols), rows = num(m.rows), x = Math.floor((px - num(m.offX)) / c), y = Math.floor((py - num(m.offY)) / c);
  return x >= 0 && y >= 0 && x < cols && y < rows && vt.image.data[(y * cols + x) * 4] > 200;
}
function v25MClaim(v) { // does the 3D board draw this one? decided once per effect
  if (v.v25 != null) return v.v25 && V25.on;
  if (!V25.on || !V25.T || !V25M.KINDS.has(v.vfxType)) return false;
  if (v.isMiss && ['burst', 'heal', 'shield'].includes(v.vfxType)) return (v.v25 = false);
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
  if (v.isMiss) { // veer past the target (same offsets as 2D) and land a little beyond
    const d = new T.Vector3(B.x - A.x, 0, B.z - A.z), L = d.length() || 1; d.divideScalar(L); const side = v.missSide || 1, perp = new T.Vector3(-d.z * side, 0, d.x * side);
    B.addScaledVector(perp, span * 0.5 * 1.15 + 0.35).addScaledVector(d, 0.85);
  }
  const e = { v, g, A, B, col, s, span, parts: {} }, P = e.parts, dist = A.distanceTo(B);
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
      P.floor = v25MMesh(new T.RingGeometry(0.8, 1, 48).rotateX(-Math.PI / 2), col, 0.8); P.floor.position.set(B.x, 0.03, B.z); g.add(P.floor);
      P.light = v25MSprite(col, 0.9); P.light.position.copy(at); g.add(P.light);
      P.sp = v25MSparks(col, 40, at, 2.6 * span, 1.8, 0.13); g.add(P.sp.pts); P.sp2 = v25MSparks('#fde68a', 16, at, 1.6 * span, 2.4, 0.09); g.add(P.sp2.pts); break; }
    case 'heal': {
      P.col = v25MMesh(V25M.unitCyl, col, 0.18, { map: v25MFadeUp() }); P.col.position.set(B.x, 0, B.z); P.col.scale.set(0.34 * span, 1.4 * span, 0.34 * span); g.add(P.col);
      P.floor = v25MMesh(new T.RingGeometry(0.85, 1, 40).rotateX(-Math.PI / 2), col, 0.7); P.floor.position.set(B.x, 0.03, B.z); g.add(P.floor);
      P.motes = []; for (let i = 0; i < 26; i++) { const m = v25MSprite(i % 4 ? col : '#ecfccb', 0.9); P.motes.push({ m, a: Math.random() * Math.PI * 2, r: (0.2 + Math.random() * 0.3) * span, d: Math.random() * 0.45, h: (1 + Math.random() * 0.6) * span }); g.add(m); }
      break; }
    case 'shield': {
      P.dome = v25MMesh(V25M.dome, col, 0.12, { side: T.DoubleSide }); P.wire = v25MMesh(V25M.dome, col, 0.5, { wireframe: true });
      for (const d of [P.dome, P.wire]) { d.position.set(B.x, 0.02, B.z); g.add(d); }
      P.floor = v25MMesh(new T.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), '#ffffff', 0.8); P.floor.position.set(B.x, 0.03, B.z); g.add(P.floor); break; }
  }
  V25.scene.add(g); V25M.list.push(e); return e;
}
// ----- moving them, every frame -----
function v25MStep(e, el) {
  const T = V25.T, v = e.v, P = e.parts, p = Math.min(1, el / v.durationMs), A = e.A, B = e.B, s = e.s, span = e.span;
  const fade = p < 0.15 ? p / 0.15 : 1 - Math.pow((p - 0.15) / 0.85, 1.6);
  const hitP = e.hitAt ? Math.max(0, (p - e.hitAt) / (1 - e.hitAt)) : 0, lerp = (k, out) => (out || new T.Vector3()).lerpVectors(A, B, k);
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
    if (el >= e.v.durationMs || !V25.on) { V25.scene.remove(e.g); e.g.traverse(x => { if (x.material) x.material.dispose(); if (x.geometry && ![V25M.unitCyl, V25M.sphere, V25M.dome].includes(x.geometry) && !x.isSprite) x.geometry.dispose(); }); V25M.list.splice(i, 1); V25.dirty = true; continue; }
    try { v25MStep(e, el); } catch (err) { console.warn('2.5D spell', err); }
    V25.dirty = true;
  }
}
v25PlayFrame = (orig => function (now) { orig.apply(this, arguments); try { v25Spells(now); } catch (e) { console.warn('2.5D spells', e); } })(v25PlayFrame);

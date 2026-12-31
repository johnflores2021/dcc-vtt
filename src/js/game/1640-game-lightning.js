/* ---------- v.0658 (GM: "can we update the animation for lighting bolt to be way more lighting or the sound effect is really going to stand out lol"): ⚡ real lightning ----------
   Lightning Bolt was a blue streak that flew over like an arrow. Now it gathers around the caster's hand, strikes all at once, and forks its way to the target a few times over while it dies down; a little of it crawls over whoever was hit, and
   the ground lights up under them. A wand's Arc Zap (`zap`) and a hop to the next Mob (`arc`) are the same, thinner, a moment later. A miss goes into the ground beside them.
   It strikes when the damage shows (when the old streak arrived: GAME_STREAK, 1615). Look only. All of one bolt is a single mesh of flat strips turned to the camera: a white core in a blue glow, no lights, so nothing is compiled in a fight.
   With reduced motion: one bolt, no flicker. GAME_BOLT: how thick, how long it lasts, how many forks, how often it jumps to a new path (ms). */
const GAME_BOLT = { zap: { wide: .15, last: 360, forks: 3, jump: 55, wait: 0 }, bolt: { wide: .2, last: 420, forks: 5, jump: 55, wait: 0 }, arc: { wide: .13, last: 340, forks: 2, jump: 60, wait: 90 } }, BOLT_MAX = 260; // strips in one mesh
function boltPath(a, b, rough) { // from a to b with corners in it: split in the middle again and again, each time half as far off the line
  let P = [a, b], off = a.distanceTo(b) * rough; for (let k = 0; k < 5; k++) { const Q = [P[0]]; for (let i = 1; i < P.length; i++) { const m = P[i - 1].clone().lerp(P[i], .5); m.x += (Math.random() - .5) * off; m.y += (Math.random() - .5) * off * .8; m.z += (Math.random() - .5) * off; m.y = Math.max(.04, m.y); Q.push(m, P[i]); } P = Q; off *= .54; if (P.length > 32 || P[0].distanceTo(P[1]) < .09) break; } return P;
}
function boltMesh() {
  const T = V25.T, g = new T.BufferGeometry(), n = BOLT_MAX * 4, I = new Uint16Array(BOLT_MAX * 6); for (let i = 0; i < BOLT_MAX; i++) I.set([0, 1, 2, 2, 1, 3].map(q => q + i * 4), i * 6);
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('s', new T.BufferAttribute(new Float32Array(n * 2), 2).setUsage(T.DynamicDrawUsage)); g.setIndex(new T.BufferAttribute(I, 1));
  const M = GP.boltM || (GP.boltM = new T.ShaderMaterial({ vertexShader: 'attribute vec2 s; varying vec2 v; void main(){ v = s; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; void main(){ float d = abs(v.x), core = 1. - smoothstep(.1, .24, d), glow = pow(max(0., 1. - d), 2.4); gl_FragColor = vec4((vec3(.22, .48, 1.) * glow * 1.25 + vec3(.95, .98, 1.) * core) * v.y, 1.); }', transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
  const m = new T.Mesh(g, M); m.frustumCulled = false; m.renderOrder = 7; m.raycast = () => {}; return m;
}
function boltDraw(B, lines) { // lines: [points, width, brightness]
  const g = B.m.geometry, P = g.attributes.position.array, S = g.attributes.s.array, V = V25.T.Vector3, eye = V25.cam.position, d = B.v1 || (B.v1 = new V()), e = B.v2 || (B.v2 = new V()), o = B.v3 || (B.v3 = new V()); let n = 0;
  for (const [L, w, k] of lines) for (let i = 1; i < L.length && n < BOLT_MAX; i++, n++) { const a = L[i - 1], b = L[i], f = i / L.length, w0 = w * (1 - .45 * (f - 1 / L.length)), w1 = w * (1 - .45 * f); d.subVectors(b, a); e.subVectors(eye, a); o.crossVectors(d, e).normalize(); d.normalize().multiplyScalar(w * .12); const p = n * 12, s = n * 8;
    P.set([a.x - o.x * w0 - d.x, a.y - o.y * w0 - d.y, a.z - o.z * w0 - d.z, a.x + o.x * w0 - d.x, a.y + o.y * w0 - d.y, a.z + o.z * w0 - d.z, b.x - o.x * w1 + d.x, b.y - o.y * w1 + d.y, b.z - o.z * w1 + d.z, b.x + o.x * w1 + d.x, b.y + o.y * w1 + d.y, b.z + o.z * w1 + d.z], p); S.set([-1, k, 1, k, -1, k, 1, k], s); }
  g.setDrawRange(0, n * 6); g.attributes.position.needsUpdate = g.attributes.s.needsUpdate = true;
}
function boltGlow() { // light on the ground under whoever is hit
  const T = V25.T;
  if (!GP.boltG) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), q = x.createRadialGradient(32, 32, 0, 32, 32, 32); for (let i = 0; i <= 10; i++) { const k = (1 - i / 10) ** 2.6; q.addColorStop(i / 10, `rgb(${Math.round(110 * k)},${Math.round(165 * k)},${Math.round(255 * k)})`); } x.fillStyle = q; x.fillRect(0, 0, 64, 64); GP.boltG = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); GP.boltT = new T.CanvasTexture(c); }
  return new T.Mesh(GP.boltG, new T.MeshBasicMaterial({ map: GP.boltT, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0, toneMapped: false }));
}
/* The first bolt would have made the picture wait while the graphics card got its programs ready. An unseen one stands in the scene from the load card on, so they are prepared with all the others (1619) and kept. */
function boltReady() { const sc = V25.scene; if (!V25.T || !sc || (GP.boltW && GP.boltW.parent === sc)) return; if (!GP.boltW) { GP.boltW = new V25.T.Group(); GP.boltW.visible = false; const m = boltMesh(); m.geometry.setDrawRange(0, 0); GP.boltW.add(m, boltGlow(), beastLampMake('#ffffff')) /* and a Mob's lamp (1626), for the first one you meet */; } sc.add(GP.boltW); }
function gameBolt(ev, A, B, still) { // A: the hand, B: where it goes
  const T = V25.T, K = GAME_BOLT[ev.st], S = GAME_STREAK[ev.st], m = boltMesh(), hit = S[2] + S[3] - 15 + K.wait; if (ev.miss) B.y = .05; V25.scene.add(m);
  const f = boltGlow(); f.renderOrder = 2; f.raycast = () => {}; f.position.set(B.x, .06 + (ev.miss ? 0 : Math.max(0, num((V25.toks.get(ev.to) || { g: { position: {} } }).g.position.y))), B.z); f.scale.setScalar(ev.st === 'arc' ? 1.8 : 2.6); V25.scene.add(f);
  (GP.bolts = GP.bolts || []).push({ m, f, A, B, K, t: performance.now(), hit, still, by: ev.st === 'arc' ? '' : ev.by, miss: !!ev.miss, next: 0, lines: [] });
}
const boltBall = (p, r) => p.clone().add(new V25.T.Vector3((Math.random() - .5) * r, (Math.random() - .5) * r, (Math.random() - .5) * r));
function gameBoltFrame(now) {
  for (const b of [...GP.bolts]) { const ms = now - b.t - b.hit, K = b.K; V25.dirty = true;
    if (ms > K.last) { V25.scene.remove(b.m, b.f); b.m.geometry.dispose(); b.f.material.dispose(); GP.bolts.splice(GP.bolts.indexOf(b), 1); continue; }
    if (ms < 0) { const k = b.by && !b.still ? Math.max(0, 1 + ms / 420) : 0; if (now >= b.next && k > 0) { b.next = now + 60; b.lines = Array.from({ length: 1 + Math.round(2 * k) }, () => { const p = boltBall(b.A, .14); return [boltPath(p, boltBall(b.A, .3 + .55 * k), .7), .045 + .03 * k, .5 + .5 * k]; }); } boltDraw(b, b.lines); continue; } // it gathers in the hand
    const q = ms / K.last, fade = q < .45 ? 1 : 1 - (q - .45) / .55; if (now >= b.next && !(b.still && b.struck)) { b.next = now + K.jump; b.struck = 1; const main = boltPath(b.A, b.B, .17), L = [[main, K.wide, 1]], far = b.A.distanceTo(b.B), dir = b.B.clone().sub(b.A).normalize();
      for (let i = 0; i < K.forks; i++) { const at = main[Math.floor(main.length * (.15 + .65 * Math.random()))], end = at.clone().addScaledVector(dir, far * (.1 + .2 * Math.random())).add(new V25.T.Vector3((Math.random() - .5) * far * .5, (Math.random() - .6) * far * .3, (Math.random() - .5) * far * .5)); end.y = Math.max(.05, end.y); L.push([boltPath(at, end, .3), K.wide * .45, .75]); }
      for (let i = 0; i < 3; i++) { const p = boltBall(b.B, .5); L.push([boltPath(p, b.miss ? new V25.T.Vector3(p.x + (Math.random() - .5) * 1.3, .04, p.z + (Math.random() - .5) * 1.3) : boltBall(b.B, 1.15), .6), .07, .9]); } b.lines = L; } // over whoever was hit
    const flick = b.still ? 1 : .72 + .28 * Math.sin(ms * .09); boltDraw(b, b.lines.map(([P, w, k], i) => [P, w * (i ? 1 : .6 + .4 * fade), k * fade * flick])); b.f.material.opacity = .8 * fade * flick;
  }
  if (!GP.bolts.length) GP.bolts = null;
}
if (GAME === 'play') v25Draw = (orig => function () { if (gameCovered()) boltReady(); return orig.apply(this, arguments); })(v25Draw);
if (GAME === 'play') v25PlayFrame = (orig => function () { orig.apply(this, arguments); if (GP.bolts) try { gameBoltFrame(performance.now()); } catch (e) { console.warn('game lightning', e); GP.bolts = null; } })(v25PlayFrame);

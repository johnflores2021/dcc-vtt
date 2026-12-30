/* ---------- v.0631 (GM: "id like to start adding real 3d models of the mobs"; "can we try your version for a few of the models like the gator and pack rats"): 🐊 Mobs in 3D ----------
   A Mob listed in BEASTS stands as a real 3D animal made from its own painted sheet (tools/build_beasts3d.py → assets/beasts/); everybody else keeps the painted figure, so they can come one at a time. The game only.
   One shape and one picture for all of a kind; each has its own skeleton. Minions and mini bosses of a kind get it too (`as`, `fig`). How it moves is data as well: `gait` legs under the body (0) or sprawled (1), `jaw` = how it carries its mouth
   [resting, open wide, snapped shut], `reach` = how far apart the steps are. They walk, breathe, look about, sniff or hiss, bite when they attack (same moment as the painted lunge), flinch, and roll over when they die. Look only. */
const BEASTS = { 'pack-rat': { gait: 0, high: .42, jaw: [0, .5, -.05], reach: 11, wide: .24 }, 'gobblin-gators': { gait: 1, high: .5, jaw: [-.29, .12, -.4], reach: 6.5, wide: .42 } }, BEAST = {};
function beastLoad(k) { // fetched once; null until it's here (the painted figure stands in)
  if (BEAST[k]) return BEAST[k].geo ? BEAST[k] : null; const B = BEAST[k] = {}, T = V25.T; if (!T) { delete BEAST[k]; return null; }
  Promise.all([fetch(dollURL(`assets/beasts/${k}.json`)).then(r => { if (!r.ok) throw new Error(k); return r.json(); }), new T.TextureLoader().loadAsync(dollURL(`assets/beasts/${k}.webp`))]).then(([D, tex]) => {
    const n = D.v.length / 8, P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4); for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) { P[i * 3 + j] = D.v[i * 8 + j]; N[i * 3 + j] = D.v[i * 8 + 3 + j]; } U[i * 2] = D.v[i * 8 + 6]; U[i * 2 + 1] = D.v[i * 8 + 7]; SI[i * 4] = D.w[i * 3]; SI[i * 4 + 1] = D.w[i * 3 + 1]; SW[i * 4] = D.w[i * 3 + 2]; SW[i * 4 + 1] = 1 - D.w[i * 3 + 2]; }
    const g = new T.BufferGeometry(); for (const [a, v, s] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['skinWeight', SW, 4]]) g.setAttribute(a, new T.BufferAttribute(v, s)); g.setAttribute('skinIndex', new T.BufferAttribute(SI, 4)); g.setIndex(D.i); g.boundingSphere = new T.Sphere(new T.Vector3(0, .25, 0), 1.2); g.userData.shared = true;
    tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4; Object.assign(B, { geo: g, tex, bones: D.bones }); V25.dirty = true; }).catch(e => { console.warn('beast', k, e); B.failed = 1; });
  return null;
}
function beastMake(k, sz, t) {
  const T = V25.T, D = BEAST[k], K = BEASTS[k], uKey = { value: new T.Vector3(.3, .8, .5) }, bones = {}, list = [], size = sz * Math.min(1.6, num((GAME_MOBS[t && t.name] || {}).big, 1));
  for (const [n, [par, at]] of Object.entries(D.bones)) { const b = bones[n] = new T.Bone(), o = par ? D.bones[par][1] : [0, 0, 0]; b.name = n; b.position.set(at[0] - o[0], at[1] - o[1], at[2] - o[2]); b.userData.y = b.position.y; if (par) bones[par].add(b); list.push(b); }
  const m = new T.SkinnedMesh(D.geo, v25BodyMat(D.tex, 0, uKey)); m.add(bones.hips); m.updateMatrixWorld(true); m.bind(new T.Skeleton(list)); m.frustumCulled = false; m.scale.setScalar(size); m.position.y = V25_FOOT; m.rotation.order = 'YXZ';
  const box = BEAST.box || (BEAST.box = new T.Mesh(new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), new T.MeshBasicMaterial())); m.raycast = (ray, hits) => { const h = []; box.matrixWorld.copy(m.matrixWorld).scale(BEAST.v.set(K.wide, K.high, .95)); T.Mesh.prototype.raycast.call(box, ray, h); h.forEach(x => { x.object = m; hits.push(x); }); }; if (!BEAST.v) BEAST.v = new T.Vector3(); // clicks test a simple box
  return { m, bones, uKey, walk: 0, step: Math.random() * 6, turn: null, seed: Math.random() * 90, x: null, z: null, beast: k, size, id: t && t.id };
}
function beastPose(o, p, dt) {
  const b = o.body, K = BEASTS[b.beast], J = b.bones, now = performance.now(), t = now / 1000 + b.seed, want = Math.PI / 2 - (o.face == null ? Math.PI / 2 : o.face); if (b.turn == null) b.turn = want; const d = Math.atan2(Math.sin(want - b.turn), Math.cos(want - b.turn)); if (Math.abs(d) > .004) { b.turn += d * Math.min(1, dt * 8); V25.dirty = true; } b.m.rotation.set(0, b.turn, 0);
  const went = b.x == null ? 0 : Math.hypot(p.x - b.x, p.z - b.z), on = went > .0005 || Math.abs(d) > .25 ? 1 : 0; b.x = p.x; b.z = p.z; b.step += (Math.min(went, .3) + Math.min(.02, Math.abs(d) * dt * .8)) * K.reach / b.size; if (Math.abs(on - b.walk) > .01) { b.walk += (on - b.walk) * Math.min(1, dt * 9); V25.dirty = true; } else b.walk = on;
  bodyAwake(now); const w = b.walk, i = 1 - w, sin = Math.sin, br = sin(t * 2.1), low = K.gait, set = (n, x, y, z) => J[n] && J[n].rotation.set(x, y, z);
  // the legs go in diagonal pairs; a sprawled animal swings them round and winds from side to side
  for (const [n, sg, q] of [['foreA', 1, 0], ['hindA', -1, 0], ['foreA', -1, Math.PI], ['hindA', 1, Math.PI]]) { const s = sg > 0 ? 'L' : 'R', f = b.step + q, sw = sin(f) * w, up = Math.max(0, Math.cos(f)) * w; if (low) { set(n + s, -.1 * up, -sg * sw * .55, sg * up * .28); set(n[0] === 'f' ? 'foreB' + s : 'hindB' + s, 0, sg * sw * .2, 0); } else { set(n + s, -sw * .6, 0, 0); set(n[0] === 'f' ? 'foreB' + s : 'hindB' + s, (n[0] === 'f' ? -1 : 1) * up * .7 + sw * .15, 0, 0); } }
  const wind = sin(b.step) * w * (low ? .13 : .05), look = i * (.22 * Math.tanh(2 * sin(t * .43)) + .06 * sin(t * 1.1)); J.hips.position.y = J.hips.userData.y + .006 * br * i + Math.abs(sin(b.step)) * .012 * w * (low ? .4 : 1); J.hips.position.z = J.hips.userData.z == null ? (J.hips.userData.z = J.hips.position.z) : J.hips.userData.z;
  set('hips', 0, -wind, 0); set('chest', .018 * br * i, wind * 1.8 + look * .25, 0); set('head', .03 * sin(t * .7) * i, -wind * .8 + look * (low ? .5 : 1), 0); let jaw = K.jaw[0];
  const tail = low ? .16 : .3; for (const [q, n] of ['tail1', 'tail2', 'tail3'].entries()) set(n, low ? 0 : .05 * sin(t * .9 + q), wind * (1.4 + q) + tail * i * sin(t * (low ? .9 : 1.3) - q * .9) * (.5 + q * .35), 0);
  if (J.earL) for (const [e, sg] of [['earL', 1], ['earR', -1]]) { const tw = Math.max(0, sin(t * .77 + sg * 1.9) - .93) * 14; set(e, 0, sg * (.12 * sin(t * 5) * tw), sg * -.35 * tw); }
  const ev = (every, long, ph) => { const q = (t + ph) % every; return q < long ? sin(Math.PI * q / long) : 0; }; // now and then
  if (low) { const h = ev(9, 2.2, 0) * i; jaw += h * .3; J.head.rotation.x -= h * .12; J.chest.rotation.x -= h * .04; } // a slow hiss
  else { const up = ev(8, 2.4, 0) * i, sn = ev(8, 2.6, 0) + .35 * ev(3.7, 1, 1); J.head.rotation.x += .055 * sin(t * 24) * Math.min(1, sn) * i - .16 * up; J.chest.rotation.x -= .3 * up; for (const s of ['L', 'R']) { J['foreA' + s].rotation.x += .5 * up; J['foreB' + s].rotation.x += (s === 'L' ? -.8 : -.6) * up; } } // sits up and sniffs the air
  let ox = 0, oz = 0; const soft = k => k * k * (3 - 2 * k);
  if (b.bite) { const ms = now - b.bite.t; V25.dirty = true; if (ms > 640) b.bite = null; else { const e = ms < 130 ? -.28 * soft(ms / 130) : ms < 300 ? -.28 + 1.28 * ((ms - 130) / 170) ** 1.6 : ms < 380 ? 1 : 1 - soft((ms - 380) / 260), gape = ms < 220 ? soft(Math.min(1, ms / 170)) : ms < 300 ? 1 : 0, shut = ms >= 300 ? 1 - soft(Math.min(1, (ms - 300) / 340)) : 0; // back, in with an open mouth, snap at 300 ms, home
    ox = b.bite.x * e; oz = b.bite.z * e; jaw += (K.jaw[1] - jaw) * gape + (K.jaw[2] - jaw) * shut; J.head.rotation.x += -.3 * gape + .16 * shut; J.head.rotation.y *= 1 - Math.max(gape, shut); if (low) J.head.rotation.y += .22 * shut * sin(ms / 28); /* a gator shakes what it's got hold of */ J.chest.rotation.x += -.12 * gape + .06 * shut; J.hips.position.y -= .02 * Math.max(0, -e) * 3; } }
  const hurt = b.id && V25X.shakes.get(b.id); if (hurt) { const k = Math.max(0, 1 - (now - hurt) / 420); J.chest.rotation.x -= .22 * k; J.head.rotation.x -= .25 * k; J.hips.position.z = J.hips.userData.z - .05 * k; jaw += .3 * k; }
  if (J.jaw) J.jaw.rotation.x = jaw; b.m.position.x = ox; b.m.position.z = oz;
  let kx = .25, ky = .9, kz = .45; for (const [e, f] of o.lit || []) { const q = f * e.l.intensity / 3.2 * 1.6, L = Math.hypot(num(e.src.x) - p.x, num(e.src.y) - p.z) || 1; kx += (num(e.src.x) - p.x) / L * q; kz += (num(e.src.y) - p.z) / L * q; ky += .35 * q; } b.uKey.value.set(kx, ky, kz);
}
/* Dying: the figure is taken off the board's list like any other, but the animal rolls onto its side and fades before it's gone. */
function beastFalls(id, o) {
  const t = tok(id); if (!t || !(t.dead || num(t.hb, 1) <= 0) || matchMedia('(prefers-reduced-motion: reduce)').matches) return false; for (const c of [...o.g.children]) if (c !== o.sp) o.g.remove(c); (GP.falls = GP.falls || []).push({ o, t: performance.now(), place: gamePlace() }); return true;
}
function beastFallFrame(now) {
  for (const f of [...GP.falls]) { const b = f.o.body, q = (now - f.t) / 1500, k = Math.min(1, q / .3), e = k * k; V25.dirty = true; if (q >= 1 || f.place !== gamePlace()) { V25.scene.remove(f.o.g); v25TokDispose(f.o); GP.falls.splice(GP.falls.indexOf(f), 1); continue; }
    b.m.rotation.set(0, b.turn, 1.45 * e); b.m.position.y = V25_FOOT + b.size * (BEASTS[b.beast].wide * .42 * e + .1 * Math.sin(Math.PI * k)); if (b.bones.jaw) b.bones.jaw.rotation.x = BEASTS[b.beast].jaw[1] * .6; b.bones.head.rotation.x = -.3 * e; for (const n in b.bones) if (/^(fore|hind)B/.test(n)) b.bones[n].rotation.x += (.6 - b.bones[n].rotation.x) * .1; f.o.sp.material.opacity = Math.min(1, (1 - q) / .4); }
  if (!GP.falls.length) GP.falls = null;
}
if (GAME === 'play') {
  v25BodyOf = (orig => function (t) { if (t && (t.kind === 'mob' || t.kind === 'pet')) { const k = num(t.swarm, 1) <= 1 && v25FigOf(t); return k && BEASTS[k] && beastLoad(k) ? '~' + k : null; } return orig.apply(this, arguments); })(v25BodyOf);
  v25BodyMake = (orig => function (n, sz, t) { return n[0] === '~' ? beastMake(n.slice(1), sz, t) : orig.apply(this, arguments); })(v25BodyMake);
  v25Load().then(() => Object.keys(BEASTS).forEach(beastLoad)).catch(() => {}); // here before the first of them is met
}

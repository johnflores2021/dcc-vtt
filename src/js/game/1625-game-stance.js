/* ---------- v.0630 (GM: "can we work on a combat stance for the characters now" / "is it possible the characters could have idle animations to were they dont just stand like statues"): 🥊 stances and idling ----------
   Crawlers and the people you meet are never still. Laid over the pose like the crouch (1594), so everything blends: a walk, a crouch or a swing takes over at once and settles back into it. Look only, in the game only.
   • Out of a fight they breathe, shift their weight from leg to leg, and every few seconds do something (BODY_ACTS): look round, roll their shoulders, think, cross their arms, check or twirl what they're holding.
   • In a fight they take the stance for what's in their hands (BODY_STANCE): knees bent, one foot forward, weapon up, eyes on the nearest Mob, light on their feet, with a flourish now and then.
   An arm is [upper arm forward (minus), upper arm in across the body, elbow, tilt of what's held (0 upright, more = its top toward the Mob), forearm in across the body, roll of what's held]. No tilt = an empty hand.
   A stance: yaw = how far the body is turned side-on (minus: left side forward), deep = how far the knees bend, lean = forward, acts = what they do between turns. A new kind of weapon is one more line. */
const BODY_STANCE = {
  shield: { yaw: -.42, deep: 1, lean: .1, R: [-.05, .1, -1.3, .55, .15], L: [-.4, .37, -1.02, .05, .57], acts: ['knock', 'circle'] },
  book: { yaw: -.3, deep: .95, lean: .06, R: [-.2, .15, -1.25, .45, .2], L: [-.45, .3, -1.05, .35, .5], acts: ['circle', 'read'] }, // v.0637 (GM: "should present in game like an open book"): held open in front
  sword: { yaw: -.3, deep: 1, lean: .1, R: [-.35, .2, -1.2, .5, .25], L: [-.2, .1, -1.3, 0, .35], acts: ['circle', 'spin'] },
  daggers: { yaw: -.25, deep: 1.3, lean: .22, R: [-.2, .1, -1.45, .8, .35], L: [-.65, .2, -1.05, .9, .4], acts: ['flipR', 'flipL', 'weave'] },
  rapier: { yaw: .5, deep: 1.1, lean: .04, R: [-.75, -.2, -.6, 1.2, .1], L: [.2, -.35, -1.7, -.2, .1], acts: ['tip', 'feint'] },
  heavy: { yaw: -.25, deep: 1.05, lean: .1, R: [-.22, .52, -.68, .5, .47, .12], L: [-.39, .88, -.1, .5, 0, -.12], acts: ['high'] },
  staff: { yaw: -.3, deep: .8, lean: .06, R: [-.02, .27, -.76, .3, .34, -.55], L: [-.35, .66, -1.04, .3, .9, .55], acts: ['pole'] },
  wand: { yaw: .4, deep: .8, lean: .03, R: [-.85, -.1, -.5, 1.0, .1], L: [.1, -.25, -1.1, null, .2], acts: ['tip'] },
  bow: { yaw: -.7, deep: .85, lean: .03, R: [-.75, .55, -1.35, null, .75], L: [-.96, .17, -.58, .12, .48], acts: ['draw'] },
  aim: { yaw: -.3, deep: .9, lean: .06, R: [.31, .18, -1.82, 0, 1], L: [-.87, .94, -.32, null, .34], acts: ['sight'] },
  fists: { yaw: -.35, deep: 1.1, lean: .14, R: [-.3, .28, -2.01, null, .9], L: [-.69, .45, -1.44, null, .6], acts: ['jabs', 'weave'] } };
/* v.0631 (GM: "you dont hold your blades up in front of you when your walking around … hold them to your side more naturally"): how each is carried out of a fight, standing or walking. The arms are the same six numbers; an empty hand hangs as it did. */
const BODY_CARRY = {
  shield: { R: [.02, .1, -.3, 2.3, .06], L: [-.02, .08, -.45, 0, .08] }, book: { R: [.02, .1, -.3, 2.3, .06], L: [-.25, .3, -1.25, .25, .5] }, sword: { R: [.02, .1, -.3, 2.3, .06], L: [-.02, .1, -.3, 2.4, .06] }, daggers: { R: [.02, .1, -.32, 2.45, .06], L: [.02, .1, -.32, 2.45, .06] }, rapier: { R: [0, .08, -.34, 2.2, .06], L: [.02, .1, -.3, 2.5, .06] },
  heavy: { R: [.05, -.06, -2, -.85, 0, .42] }, staff: { R: [-.2, .02, -.72, .05, .05] }, wand: { R: [.02, .1, -.3, 2.2, .06] }, bow: { L: [-.04, .06, -.3, .3, .06] }, aim: { R: [-.02, .1, -.4, .7, .08] }, fists: { R: [-.02, .12, -.3, .5, .08], L: [.02, .1, -.3, 2.45, .06] } };
/* What they do with themselves. Each is a list of moments: [ms, { R, L: an arm as above, S: spine and D: head, added to the pose (bend, turn, tip), dip: knees }]. What a moment leaves out goes back to the pose. */
const BODY_ACTS = {
  look: [[0, {}], [500, { S: [0, .22, 0], D: [0, .5, 0] }], [1300, { S: [0, .22, 0], D: [0, .5, 0] }], [2000, { S: [0, -.2, 0], D: [0, -.55, 0] }], [2900, { S: [0, -.2, 0], D: [.05, -.55, 0] }], [3500, {}]],
  up: [[0, {}], [600, { S: [-.06, 0, 0], D: [-.34, .2, 0] }], [1500, { S: [-.06, 0, 0], D: [-.34, -.25, 0] }], [2100, {}]],
  roll: [[0, {}], [450, { S: [-.1, 0, 0], D: [.05, 0, .26] }], [950, { S: [-.1, 0, 0], D: [.26, 0, 0] }], [1450, { S: [-.06, 0, 0], D: [.05, 0, -.26] }], [2000, {}]],
  think: [[0, {}], [500, { L: [-.97, .64, -1.85, null, 1.2], D: [.1, .1, .08] }], [1500, { L: [-.97, .64, -1.85, null, 1.2], D: [.02, -.2, .08] }], [2400, { L: [-.97, .64, -1.85, null, 1.2], D: [-.12, .15, .05] }], [3000, {}]],
  scratch: [[0, {}], [450, { L: [-2.3, .27, -1.62, null, .86], D: [.12, 0, -.12] }], [650, { L: [-2.22, .24, -1.74, null, .8], D: [.12, 0, -.12] }], [850, { L: [-2.33, .28, -1.6, null, .88], D: [.12, 0, -.12] }], [1050, { L: [-2.22, .24, -1.74, null, .8], D: [.12, 0, -.12] }], [1250, { L: [-2.33, .28, -1.6, null, .88], D: [.12, 0, -.12] }], [1800, {}]],
  hip: [[0, {}], [500, { L: [.43, .07, -.69, null, .55], S: [-.02, .08, 0] }], [3600, { L: [.43, .07, -.69, null, .55], S: [-.02, -.08, 0], D: [0, .25, 0] }], [4200, {}]],
  cross: [[0, {}], [600, { R: [.05, .8, -.85, null, 1.18], L: [-.16, .84, -.95, null, 1.14], S: [-.04, 0, 0] }], [2600, { R: [.05, .8, -.85, null, 1.18], L: [-.16, .84, -.95, null, 1.14], S: [-.04, .1, 0], D: [0, .3, 0] }], [4600, { R: [.05, .8, -.85, null, 1.18], L: [-.16, .84, -.95, null, 1.14], S: [-.04, -.06, 0], D: [.05, -.2, 0] }], [5300, {}]],
  read: [[0, {}], [450, { D: [.3, .22, 0] }], [1100, { D: [.3, .1, 0] }], [1700, { D: [.3, .25, 0] }], [2200, {}]],
  admire: [[0, {}], [550, { R: [-.47, .42, -1.48, .1, .84], D: [-.12, -.12, 0] }], [1500, { R: [-.47, .42, -1.48, -.1, .84, .5], D: [-.22, -.05, .06] }], [2300, { R: [-.47, .42, -1.48, .1, .84, -.3], D: [-.12, -.12, 0] }], [2900, {}]],
  spin: [[0, {}], [250, { R: [-.3, .15, -1.15, .2, .1] }], [600, { R: [-.4, .15, -1.05, 3.6, .1] }], [900, { R: [-.3, .15, -1.15, 6.48, .1] }], [1300, {}]],
  flipR: [[0, {}], [200, { R: [-.35, .15, -1.25, .3, .2] }], [420, { R: [-.55, .15, -1.3, 3.8, .2] }], [640, { R: [-.35, .15, -1.25, 6.9, .2] }], [1000, {}]],
  flipL: [[0, {}], [200, { L: [-.45, .15, -1.25, .3, .2] }], [420, { L: [-.65, .15, -1.3, 3.8, .2] }], [640, { L: [-.45, .15, -1.25, 6.9, .2] }], [1000, {}]],
  shoulder: [[0, {}], [600, { R: [.02, -.04, -1.85, -.7, 0, .42] }], [3400, { R: [.02, -.04, -1.85, -.7, 0, .42], S: [-.03, .12, 0], D: [0, .3, 0] }], [4100, {}]],
  tap: [[0, {}], [260, { R: [-.35, .14, -1.2, .06, .1] }], [420, { R: [-.12, .14, -.84, .06, .1] }], [700, { R: [-.35, .14, -1.2, .06, .1] }], [860, { R: [-.12, .14, -.84, .06, .1] }], [1300, {}]],
  string: [[0, {}], [500, { R: [-.75, .7, -1.2, null, .85], D: [.2, .25, 0] }], [900, { R: [-.55, .55, -1.5, null, .8], D: [.2, .25, 0] }], [1050, { R: [-.75, .7, -1.2, null, .85], D: [.2, .25, 0] }], [1700, {}]],
  check: [[0, {}], [500, { R: [-.1, .3, -1.6, -.5, .7], D: [.25, -.15, 0] }], [1700, { R: [-.1, .3, -1.6, -.5, .7, .4], D: [.25, -.15, 0] }], [2300, {}]],
  knock: [[0, {}], [260, { R: [-.3, .1, -1.6, .2, .2] }], [400, { R: [-.55, .55, -1.05, .5, .75] }], [600, { R: [-.35, .2, -1.5, .3, .3] }], [740, { R: [-.55, .55, -1.05, .5, .75] }], [1200, {}]],
  circle: [[0, {}], [250, { R: [-.4, .2, -1.2, .75, .25, .25] }], [450, { R: [-.4, .2, -1.2, .95, .25, -.1] }], [650, { R: [-.4, .2, -1.2, .65, .25, -.4] }], [850, { R: [-.4, .2, -1.2, .35, .25, 0] }], [1200, {}]],
  tip: [[0, {}], [160, { R: [-.8, -.2, -.6, 1.05, .1, .14] }], [320, { R: [-.8, -.2, -.6, 1.25, .1, .2] }], [480, { R: [-.8, -.2, -.6, 1.42, .1, 0] }], [640, { R: [-.8, -.2, -.6, 1.22, .1, -.16] }], [800, { R: [-.8, -.2, -.6, 1.05, .1, 0] }], [1150, {}]],
  feint: [[0, {}], [200, { R: [-1.15, -.35, -.3, 1.45, 0], S: [.08, .1, 0], dip: .02 }], [420, { R: [-.65, -.15, -.8, 1.2, .1] }], [800, {}]],
  high: [[0, {}], [600, { R: [-.18, .35, -1.88, -.5, .78, .3], L: [-.46, .97, -.68, -.5, .66, -.3] }], [1700, { R: [-.18, .35, -1.88, -.4, .78, .3], L: [-.46, .97, -.68, -.4, .66, -.3] }], [2300, {}]],
  pole: [[0, {}], [350, { R: [-.02, .27, -.76, .3, .34, -.95], L: [-.35, .66, -1.04, .3, .9, .95], S: [0, .12, 0] }], [750, { R: [-.02, .27, -.76, .3, .34, -.3], L: [-.35, .66, -1.04, .3, .9, .3], S: [0, -.12, 0] }], [1200, {}]],
  draw: [[0, {}], [600, { R: [-.35, .2, -1.95, null, .75], L: [-1.1, .1, -.3, .05, .35], S: [0, -.12, 0] }], [1300, { R: [-.35, .2, -1.95, null, .75], L: [-1.1, .1, -.3, .05, .35], S: [0, -.12, 0] }], [1900, {}]],
  sight: [[0, {}], [450, { S: [.1, 0, 0], D: [.08, 0, -.12], dip: .012 }], [1500, { S: [.1, .08, 0], D: [.08, 0, -.12], dip: .012 }], [2000, {}]],
  jabs: [[0, {}], [130, { L: [-1.4, .05, -.35, null, .1], S: [.05, .12, 0] }], [300, {}], [420, { L: [-1.4, .05, -.35, null, .1], S: [.05, .12, 0] }], [700, {}]],
  weave: [[0, {}], [280, { S: [.08, .1, .12], D: [0, 0, -.1], dip: .02 }], [600, { S: [.08, -.1, -.12], D: [0, 0, .1], dip: .02 }], [950, {}]] };
const BODY_CALM = { book: ['read', 'read', 'admire'], shield: ['knock', 'admire'], sword: ['spin', 'admire', 'scratch', 'hip'], daggers: ['flipR', 'flipL', 'flipR'], rapier: ['admire', 'spin'], heavy: ['shoulder', 'scratch', 'hip'], staff: ['tap', 'think', 'hip'], wand: ['spin', 'think', 'admire'], bow: ['string'], aim: ['check', 'scratch'], fists: ['cross', 'hip', 'scratch', 'think'] }, BODY_ANY = ['look', 'roll', 'up'];
const bodyStanceOf = look => { const g = k => (new RegExp('\\+' + k + '([a-z]+)').exec(look) || [])[1] || '', r = g('R'), l = g('L'); // what's in the hands is in the figure's look: '…+Rsword+Lshield'
  return /shield/.test(l) ? 'shield' : l === 'libram' ? 'book' : { dagger: 'daggers', rapier: 'rapier', greatsword: 'heavy', staff: 'staff', cane: 'staff', spear: 'staff', wand: 'wand', crossbow: 'aim', rifle: 'aim', pistol: 'wand', gator: 'wand', deathroll: 'wand', fist: 'fists' }[r] || (l === 'bow' ? 'bow' : r ? 'sword' : 'fists'); };
function bodyArm(J, k, p, c) { // an arm toward a pose, by so much; what's held keeps its own angle to the world, whatever the arm does
  if (!(c > .001)) return; const T = V25.T, Q = bodyArm.q || (bodyArm.q = { e: new T.Euler(), a: new T.Quaternion(), f: new T.Quaternion(), h: new T.Quaternion(), i: new T.Quaternion() }), sg = k === 'R' ? 1 : -1; Q.a.setFromEuler(Q.e.set(p[0], 0, sg * p[1])); Q.f.setFromEuler(Q.e.set(p[2], 0, sg * (p[4] || 0)));
  if (p[3] == null) Q.h.identity(); else { Q.h.setFromEuler(Q.e.set(p[3], 0, sg * (p[5] || 0))); Q.i.copy(Q.a).multiply(Q.f).invert(); Q.h.premultiply(Q.i); } J['arm' + k].quaternion.slerp(Q.a, c); J['fore' + k].quaternion.slerp(Q.f, c); J['hand' + k].quaternion.slerp(Q.h, c);
}
function bodyAct(b, J, A, ms, c) { // one of BODY_ACTS at a moment of it; returns how far the knees dip
  let i = 1; while (i < A.length - 1 && ms > A[i][0]) i++; const [t0, P] = A[i - 1], [t1, N] = A[i], q = Math.max(0, Math.min(1, (ms - t0) / (t1 - t0))), k = q * q * (3 - 2 * q), at = (x, y) => x + (y - x) * k;
  for (const h of ['R', 'L']) if (P[h] || N[h]) { const x = P[h] || N[h], y = N[h] || P[h]; bodyArm(J, h, [0, 1, 2, 3, 4, 5].map(j => x[j] == null && j === 3 ? null : at(x[j] || 0, y[j] || 0)), c * at(P[h] ? 1 : 0, N[h] ? 1 : 0)); }
  for (const [h, r] of [['S', J.spine.rotation], ['D', J.head.rotation]]) if (P[h] || N[h]) { const x = P[h] || [0, 0, 0], y = N[h] || [0, 0, 0]; r.x += at(x[0], y[0]) * c; r.y += at(x[1], y[1]) * c; r.z += at(x[2], y[2]) * c; } return at(P.dip || 0, N.dip || 0) * c;
}
const bodyAwake = now => { if (GAME === 'play' && now - num(V25.drawAt) > 30 && !(V25A.on && V25A.level > 3) && !V25A.soft) V25.dirty = true; }; // drawn 30 times a second while somebody's idling, unless the machine is struggling
function bodyStance(b, to, H, w, dt, look) {
  const J = b.bones, now = performance.now(), hips = J.hips, S = b.stand && b.standOf === look ? b.stand : (b.standOf = look, b.stand = bodyStanceOf(look || '')), P = BODY_STANCE[S]; hips.rotation.set(0, 0, 0); hips.position.x = hips.position.z = 0; J.legL.rotation.z = J.legR.rotation.z = 0;
  if (b.ready == null) b.ready = to; if (Math.abs(to - b.ready) > .004) { b.ready += (to - b.ready) * Math.min(1, dt * 7); V25.dirty = true; } else b.ready = to; const up = 1 - (b.low || 0), c = b.ready * up, still = 1 - w, calm = (1 - b.ready) * up * still, t = now / 1000 + b.seed;
  bodyAwake(now);
  const down = 1 - b.ready, CP = BODY_CARRY[S]; if (down > .004 && H.R !== 'cane') for (const k of ['R', 'L']) if (CP[k] && H[k]) { const p = CP[k].slice(), lo = b.low || 0; p[0] += (k === 'R' ? -1 : 1) * Math.sin(b.step) * w * (S === 'heavy' || S === 'staff' ? .1 : .3) - .25 * lo; if (p[3] > 1.4) p[3] += (1.45 - p[3]) * lo; /* crouched, the point comes up off the floor */ bodyArm(J, k, p, down); }
  if (calm > .004) { // out of a fight: the weight goes from one leg to the other, the free knee loosens, the chest rises and falls
    const k = Math.tanh(2.6 * Math.sin(t * .42)), sh = .016 * k * calm, tip = -.035 * k * calm; hips.position.x = sh; hips.rotation.z = tip; J.legL.rotation.z = J.legR.rotation.z = -sh / .41 - tip; const f = k > 0 ? 'R' : 'L', q = Math.abs(k) * calm; J['leg' + f].rotation.x -= .13 * q; J['shin' + f].rotation.x += .24 * q;
    const br = Math.sin(t * 1.7); J.spine.rotation.z -= tip * 1.4; J.spine.rotation.x += .016 * br * calm; J.spine.rotation.y += .05 * Math.sin(t * .31) * calm; J.head.rotation.z = -.02 * k * calm; J.head.rotation.x -= .01 * br * calm; for (const [s, sg] of [['R', 1], ['L', -1]]) { J['arm' + s].rotation.x += .03 * Math.sin(t * .9 + sg) * calm; J['arm' + s].rotation.z -= sg * .018 * br * calm; }
  }
  if (c > .004) { // in a fight
    const T = V25.T, mix = (r, k, v, n = c) => { r[k] += (v - r[k]) * n; }, sway = Math.sin(t * 3.1), B = .185, yaw = P.yaw * (1 - .55 * w), front = P.yaw <= 0 ? 'L' : 'R', need = [], bob = .1 * Math.max(0, sway); J.head.rotation.z *= 1 - c;
    for (const k of ['L', 'R']) { const th = J['leg' + k].rotation, sh = J['shin' + k].rotation, ahead = k === front, d = P.deep; mix(th, 'x', (ahead ? -.5 * d : .02 - .16 * d) - bob * .5, c * still); mix(sh, 'x', (ahead ? .48 * d : .62 * d) + bob, c * still); th.z += (k === 'L' ? 1 : -1) * .13 * c * still; if (w > .01) { th.x -= .14 * d * c * w; sh.x += .28 * d * c * w; } // walking: low on bent knees
      need.push(B * Math.cos(th.x) + (B + .04) * Math.cos(th.x + sh.x)); }
    hips.position.y -= (.41 - Math.max(...need)) * c * (.35 * w + still); hips.position.z += .01 * Math.sin(t * 1.55) * c * still; hips.rotation.y = yaw * .45 * c; mix(J.spine.rotation, 'x', P.lean + .02 * sway); J.spine.rotation.y += yaw * .55 * c; J.head.rotation.x -= P.lean * .8 * c; mix(J.head.rotation, 'y', -yaw + .05 * Math.sin(t * .8)); // the face stays on the Mob
    for (const k of ['R', 'L']) { const p = P[k].slice(), m = .035 * Math.sin(t * 3.1 + (k === 'L' ? .9 : 0)); p[0] += m; p[2] -= m * .6; if (!H[k]) p[3] = null; bodyArm(J, k, p, c); }
  }
  /* every few seconds, one of BODY_ACTS; not the same twice running, and dropped at once for a step or a swing */
  const fight = to > .5, on = up * still; let A = b.act; if (A && (b.swing || on < .5 || A.fight !== fight)) A.out = A.out || now;
  if (!A && b.actAt == null) b.actAt = now + 800 + Math.random() * 5000; if (!A && now > b.actAt && !b.swing && on > .98 && Math.abs(b.ready - to) < .02 && !(bodyStance.calm || (bodyStance.calm = matchMedia('(prefers-reduced-motion: reduce)'))).matches) { const L = (fight ? P.acts : [...BODY_CALM[S], ...BODY_ANY]).filter(k => (k !== b.did || fight && P.acts.length < 2) && (fight || !BODY_ACTS[k].some(([, q]) => ['R', 'L'].some(h => H[h] && q[h] && q[h][3] == null))) /* nobody scratches their head with a dagger */), k = L[Math.floor(Math.random() * L.length)]; if (k) A = b.act = { k, t: now, fight }; b.did = k; }
  if (A) { const L = BODY_ACTS[A.k], ms = now - A.t, k = A.out ? 1 - (now - A.out) / 180 : 1; if (ms > L[L.length - 1][0] || k <= 0) { b.act = null; b.actAt = now + (fight ? 1800 : 2500) + Math.random() * (fight ? 3500 : 5000); } else { const dip = bodyAct(b, J, L, ms, k * up); V25.dirty = true; if (dip) for (const s of ['L', 'R']) { const a = Math.sqrt(dip * 2 / .37); J['leg' + s].rotation.x -= a; J['shin' + s].rotation.x += 2 * a; if (s === 'L') hips.position.y -= .37 * (1 - Math.cos(a)); } } }
}
/* ---------- v.0643 (GM: "when the wizard is in combat stance the top of the staff does not rest in there hand"): both hands on it ----------
   The left hand only came near a staff, open, and swayed on its own. In a fight it now closes round the shaft itself and goes wherever that goes: the place on the shaft is worked out from the right hand, and the left arm bends to reach it.
   It lets go for a swing or a Spell (those are the right arm's) and takes hold again after. BODY_GRIP: how far above the right hand it holds, for what takes two hands. */
const BODY_GRIP = { staff: .19, spear: .19, greatsword: -.075 };
function bodyGrip(b, name) {
  const D = DOLL[name]; if (!D || D.both == null || !b.stand) return; let to = (b.ready || 0) * (1 - (b.low || 0)); if (b.swing) to = 0; const now = performance.now(), dt = Math.min(.1, (now - (b.gripT || now)) / 1000); b.gripT = now;
  if (b.grip == null) b.grip = to; const far = to - b.grip; if (Math.abs(far) > .004) { b.grip += Math.sign(far) * Math.min(Math.abs(far), dt * 7); V25.dirty = true; } else b.grip = to; const k = b.grip * b.grip * (3 - 2 * b.grip); if (k < .004) return;
  const T = V25.T, J = b.bones, V = (x, y, z) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), Z = V25.bodySpec.bones.handR[1], g = D.grip, off = V(g[0] - Z[0], g[1] - Z[1], g[2] - Z[2]), offL = V(-off.x, off.y, off.z);
  const q1 = J.armR.quaternion.clone(), wrist = J.foreR.position.clone().applyQuaternion(q1).add(J.armR.position); q1.multiply(J.foreR.quaternion); wrist.add(J.handR.position.clone().applyQuaternion(q1)); q1.multiply(J.handR.quaternion);
  const at = off.setY(off.y + D.both).applyQuaternion(q1).add(wrist), up = V(0, 1, 0).applyQuaternion(q1), S = J.armL.position, a = J.foreL.position, c = J.handL.position, A = a.length(), C = c.length(); // the place on the shaft, and which way the shaft runs
  const armQ = J.armL.quaternion.clone(), out = a.clone().applyQuaternion(armQ), E = out.clone().add(S), H = Q().setFromUnitVectors(V(0, 1, 0), up), W = V(), flat = v => v.addScaledVector(up, -v.dot(up)).normalize(), tw = Q();
  for (let i = 0; i < 4; i++) { // the fist turns round the shaft until it comes from the elbow's side; the elbow stays on the side it was
    const h = flat(offL.clone().applyQuaternion(H)), e = flat(at.clone().sub(E)); H.premultiply(tw.setFromAxisAngle(up, Math.atan2(V().crossVectors(h, e).dot(up), h.dot(e)))); W.copy(offL).applyQuaternion(H).negate().add(at);
    const d = W.clone().sub(S), l = Math.min(d.length(), (A + C) * .995); d.normalize(); const x = (A * A - C * C + l * l) / (2 * l), y = Math.sqrt(Math.max(0, A * A - x * x)), side = out.clone().addScaledVector(d, -out.dot(d)).normalize(); E.copy(S).addScaledVector(d, x).addScaledVector(side, y); }
  const n = out.normalize(), qa = Q().setFromUnitVectors(n, E.clone().sub(S).normalize()).multiply(armQ), qf = qa.clone().multiply(J.foreL.quaternion), qg = Q().setFromUnitVectors(c.clone().applyQuaternion(qf).normalize(), W.sub(E).normalize()).multiply(qf);
  J.armL.quaternion.slerp(qa, k); J.foreL.quaternion.slerp(qa.invert().multiply(qg), k); J.handL.quaternion.slerp(qg.invert().multiply(H), k);
}
/* ---------- v.0630 (GM: "id also like to add a rapier instead of reusing the long sword that has its own poke animation"): the thrust ----------
   The elbow draws back with the blade level, then the arm shoots straight out and the front foot goes with it (`lunge`); instead of a swoosh there's a thin silver line down the blade's path (`line`). */
BODY_CUTS.thrust = { up: [.35, .1, -1.95, 3.17], hit: [-1.5, 0, -.06, 3.13], past: [-1.46, 0, -.12, 3.15] };
BODY_SWINGS.poke = [{ hand: 'R', cut: 'thrust', at: 0, hit: 250, thru: 130, end: 700, twist: .45, lunge: 1, line: 1 }];

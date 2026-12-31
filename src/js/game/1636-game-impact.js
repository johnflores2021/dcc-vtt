/* ---------- v.0652 (GM: "i also like 5": "punchier hits … a split-second freeze on crits, a small camera kick, and a slow-motion final blow on Bosses"): 💥 impact ----------
   The game master marks a blow worth feeling (g.hit, from gDeed, 1635) in the moment it lands; this screen answers it. Look only: turns, waits and damage run on as they were.
   hold: ms the picture stands still · slow, for: how fast time goes after that, and for how long · kick: how far the camera is knocked, as a share of its distance · zoom: how much closer it looks meanwhile.
   Time is slowed for what is drawn: whatever counts from a moment in time (swings, bites, streaks, falling Mobs, blood) has that moment moved along. Nothing of it for people who asked their computer for less motion. */
const GAME_IMPACT = { kill: { hold: 0, kick: .006 }, crit: { hold: 75, kick: .014 }, ouch: { hold: 45, kick: .02 }, mini: { hold: 110, slow: .4, for: 600, kick: .022, zoom: .07 }, boss: { hold: 160, slow: .22, for: 1500, kick: .032, zoom: .16 } };
function impactStart(k) { const I = GAME_IMPACT[k]; if (!I || matchMedia('(prefers-reduced-motion: reduce)').matches) return; const b = GP.blow, a = k !== 'ouch' && b && performance.now() - b.t < 1500 ? Math.atan2(b.z, b.x) : Math.random() * 6.28; GP.hitFx = { ...I, t: performance.now(), dx: Math.cos(a), dz: Math.sin(a) }; V25.dirty = true; }
function impactPace(now) { // how fast time goes in this picture: 0 to 1
  const I = GP.hitFx; if (!I) return 1; const ms = now - I.t; if (ms < I.hold) return 0; if (I.slow && ms < I.hold + I.for) { const q = (ms - I.hold) / I.for; return q < .7 ? I.slow : I.slow + (1 - I.slow) * (q - .7) / .3; } if (ms > I.hold + num(I.for) + 450) GP.hitFx = null; return 1;
}
function impactShift(ms) { // everything that is under way waits this long
  FX.last += ms;
  for (const o of V25.toks.values()) if (o.body) { if (o.body.swing) o.body.swing.t += ms; if (o.body.bite) o.body.bite.t += ms; } if (GP.hops) for (const h of GP.hops.values()) h.t += ms; for (const L of [GP.streaks, GP.falls, GP.bolts, FX.L]) if (L) for (const s of L) s.t += ms; for (const [id, t] of V25X.shakes) V25X.shakes.set(id, t + ms); if (GP.gore) { if (GP.gore.at) GP.gore.at += ms; for (const q of GP.gore.mist) q.t += ms; }
}
if (GAME === 'play') {
  let last = 0;
  v25Frame = (orig => function (now) {
    const g = state.game, h = g && g.hit; if (GP.hitSeen === undefined) GP.hitSeen = h ? h.id : ''; else if (h && h.id !== GP.hitSeen) { GP.hitSeen = h.id; if (gameLive()) impactStart(h.k); }
    const real = last ? Math.min(100, now - last) : 0, k = GP.hitFx ? impactPace(performance.now()) : 1; last = now; if (k < 1) { v25Last = now - real * k; impactShift(real * (1 - k)); } if (GP.hitFx) V25.dirty = true; return orig.apply(this, arguments);
  })(v25Frame);
  v25Draw = (orig => function () { // the camera is only moved for the drawing, so following and turning know nothing of it
    const I = GP.hitFx, c = V25.cam; if (!I || !c) return orig.apply(this, arguments); const ms = Math.max(0, performance.now() - I.t), T = V25.ctl.target, far = Math.hypot(c.position.x - T.x, c.position.y - T.y, c.position.z - T.z), a = I.kick * far * Math.exp(-ms / 95) * Math.cos(ms / 24), end = I.hold + num(I.for), z = I.zoom ? I.zoom * Math.min(1, ms / 130) * Math.max(0, Math.min(1, (end + 400 - ms) / 400)) : 0, f0 = c.fov;
    c.position.x += I.dx * a; c.position.z += I.dz * a; c.position.y -= Math.abs(a) * .4; if (z) { c.fov = f0 * (1 - z); c.updateProjectionMatrix(); } c.updateMatrixWorld();
    try { return orig.apply(this, arguments); } finally { c.position.x -= I.dx * a; c.position.z -= I.dz * a; c.position.y += Math.abs(a) * .4; if (z) { c.fov = f0; c.updateProjectionMatrix(); } c.updateMatrixWorld(); }
  })(v25Draw);
}

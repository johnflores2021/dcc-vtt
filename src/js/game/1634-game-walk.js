/* ---------- v.0648 (GM: "jazz up the moving animations … slow the moving down slightly like maybe 25% and make a cleaner looking start and stop … right now its just start walking stop walking its very jarring and sudden"): 🚶 walking with some weight ----------
   The game only. How a figure gets from square to square, and what its body does with that:
   • gameGlide (called by v25Tokens, 1578): it works up to its pace over GAME_GAIT.up ms and brakes over the last bit of the way, instead of full speed from one picture to the next. While more squares are coming it never slows down.
   • bodyGait: the stride grows and shrinks with the real speed, and when it stops the feet come together instead of freezing in the middle of a step. A spring trails behind the speed; how far behind it is (`lean`) is the weight:
     thrown forward at the start, rocking back a little at the stop.
   • bodyMove (crawlers) and the end of beastPose (3D Mobs, 1626): lean, hips and shoulders turning against each other, weight from foot to foot, leaning into a turn.
   The extra time is counted by gWalkMs (1601), so nobody strikes before the figure is there. Look only: a move is still as far as it was. */
const GAME_GAIT = { up: 240, down: 320, slow: .5, dash: 22 }; // ms to full pace, ms to brake; the least speed on the last bit, and a Charge, in squares a second
function gameGlide(o, t, d, dt) { // how far it gets in this picture. d: to the next square
  const base = 1000 / GAME_SQ_MS, id = num((t.g || {}).dash); if (o.dash == null) o.dash = id; else if (o.dash !== id) { o.dash = id; o.dashing = 1; }
  let left = d; if (o.way) for (let i = 1; i < o.way.length; i++) left += Math.hypot(o.way[i].x - o.way[i - 1].x, o.way[i].y - o.way[i - 1].y); if (o.dashing) { if (left < .05) o.dashing = 0; o.v = base; return GAME_GAIT.dash * dt; }
  const me = dkMe(), more = me && me.id === t.id && !gFight() && (GP.path.length || GP.keys.size), top = base * Math.max(1, o.way ? o.way.length / 8 : d / 2.4), stop = more ? top : Math.sqrt(GAME_GAIT.slow ** 2 + 2 * left * top / (GAME_GAIT.down / 1000));
  o.v = Math.min(top, stop, num(o.v) + top / (GAME_GAIT.up / 1000) * dt); o.v = Math.max(GAME_GAIT.slow, o.v); return o.v * dt;
}
function bodyGait(b, went, dt) { // sets b.walk (0 standing, 1 full stride) and b.lean from how fast it really goes
  if (!(dt > 0)) return; const v = went > 1 ? 0 : Math.min(1.25, went / dt * GAME_SQ_MS / 1000); b.v = num(b.v) + (v - num(b.v)) * Math.min(1, dt * 16); if (b.v < .004 && !v) b.v = 0;
  b.lag = num(b.lag); b.lagV = num(b.lagV); for (let k = 0, n = Math.max(1, Math.ceil(dt / .016)), h = dt / n; k < n; k++) { b.lagV += ((b.v - b.lag) * 95 - b.lagV * 10) * h; b.lag += b.lagV * h; }
  b.lean = Math.max(-1, Math.min(1, b.v - b.lag)); if (Math.abs(b.lean) < .003 && Math.abs(b.lagV) < .02 && !v) { b.lean = b.lagV = 0; b.lag = b.v; } else V25.dirty = true;
  const to = Math.min(1, b.v * 1.15); b.walk += (to - b.walk) * Math.min(1, dt * (to < b.walk ? 7 : 12)); if (!v && b.walk < .012) b.walk = 0; if (b.walk) V25.dirty = true;
  if (b.v < .35 && b.walk) b.step += (Math.round(b.step / Math.PI) * Math.PI - b.step) * Math.min(1, dt * 9); // the feet come together
}
function bodyMove(b, w, turned, dt) { // laid over the walk, the crouch and the stance (1594, 1625)
  const J = b.bones, c = 1 - .5 * num(b.low), s = Math.sin(b.step) * w * c, k = Math.cos(b.step) * w * c, L = num(b.lean) * c, sp = J.spine.rotation, hp = J.hips, hd = J.head.rotation;
  b.bank = num(b.bank) + (Math.max(-1, Math.min(1, turned / Math.max(dt, .001) / 6)) * w - num(b.bank)) * Math.min(1, dt * 8); if (Math.abs(b.bank) < .002) b.bank = 0;
  hp.rotation.y -= .13 * s; hp.rotation.z -= .045 * k; hp.position.x -= .009 * k; hp.position.y += .007 * Math.abs(k); sp.y += .22 * s; sp.z += .06 * k - .14 * b.bank; hd.y -= .09 * s; hd.z -= .02 * k - .06 * b.bank;
  if (!L) return; sp.x += .34 * L; hp.position.z -= .022 * L; hd.x -= .22 * L; for (const q of ['R', 'L']) J['arm' + q].rotation.x += .3 * L; // the arms come along a moment later
  const a = Math.sqrt(Math.abs(L) * .05 / .37); for (const q of ['L', 'R']) { J['leg' + q].rotation.x -= a; J['shin' + q].rotation.x += 2 * a; } hp.position.y -= .37 * (1 - Math.cos(a)); // the knees take it
}

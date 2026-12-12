/* ---------- v.0299 (GM request): a real Dynamite throw animation ----------
   One event in state.vfxq, so the GM screen, the TV and the decks all play the same thing:
     1. A lit stick (red, paper band, fuse spitting sparks and a thin smoke trail) lobs in an arc from the thrower to the
        spot they aimed at, spinning, with its shadow sliding along the floor under it. It always lands on the aimed spot.
     2. If the throw missed, it bounces from there to where it really ends up: two hops, a puff of dust at each.
     3. A short beat on the floor while the fuse burns down and the sparks flare.
     4. The explosion: a white flash, a fireball sized to the blast + splash, a shock ring, debris and embers.
     5. Curls of smoke drift up from the spot for a few seconds and fade.
   Sound: fuse hiss and a whoosh, a clack on each bounce, then the boom.
   The 💥 BOOM banner, the damage numbers, the token flash, the blast rings and the "Evade or take it?" cards wait for step 4, so nothing gives it away early.
   A Critical Fail in the hand skips the throw: the fuse fizzes on the thrower's square, then it goes off. */
function dynTimes(ev) { // ms for each phase (worked out the same way on every screen)
  const d = Math.hypot(ev.a.x - ev.s.x, ev.a.y - ev.s.y), b = Math.hypot(ev.d.x - ev.a.x, ev.d.y - ev.a.y);
  const fly = d < .5 ? 0 : Math.round(Math.min(1500, 650 + d * 45)), bounce = b < .5 ? 0 : Math.round(Math.min(900, 380 + b * 60)), fuse = fly ? 380 : 900;
  return { fly, bounce, fuse, boomAt: fly + bounce + fuse, boom: 800, smoke: 3800 };
}
function pushDynamite(src, aim, land, e) { // no Math.random in here: it would shift scripted dice in tests
  const ev = { id: `dyn${Date.now().toString(36)}${(pushDynamite.n = (pushDynamite.n || 0) + 1)}`, t: Date.now(), type: 'dynamite', color: '#f97316', s: tokCenter(src), a: { x: aim.x + .5, y: aim.y + .5 }, d: { x: land.x + .5, y: land.y + .5 },
    r: (num(e.blast) + num(e.splash)) / 5, span: 1, hide: !!src.hidden, side: Date.now() % 2 ? -1 : 1 };
  const T = dynTimes(ev); ev.snd = `dynamite:${T.fly}:${T.bounce}:${T.boomAt}`;
  state.vfxq = (state.vfxq || []).filter(x => Date.now() - x.t < 4000).slice(-15); state.vfxq.push(ev);
  return T.boomAt;
}
// expBoom: the animation, and the reveal held until the bang
expBoom = (orig => function (src, at, e, dc, name, aim) {
  const h0 = (state.areaHolds || []).length, f0 = (state.floats || []).length, delay = src ? pushDynamite(src, aim || at, at, e) : 0;
  expBoomDelay = delay;
  const res = orig.apply(this, arguments);
  try { const due = Date.now() + delay;
    for (const f of (state.floats || []).slice(f0)) f.t = due;
    if (state.celebrate && /BOOM|HAND/.test(state.celebrate.title)) state.celebrate.t = due;
    if (state.boom) state.boom.t = due; if (state.fx) state.fx.t = due;
    for (const h of (state.areaHolds || []).slice(h0)) h.at = due; // the "Evade or take it?" card waits for the bang too
  } catch (x) {}
  return res;
})(expBoom);
// pushVfx's own 'burst' from expBoom is replaced by the dynamite event
pushVfx = (orig => function (src, dst, opts = {}) { if (opts && opts.type === 'burst' && opts.color === '#f97316' && dst && dst.size === 1 && dst.x != null && !dst.kind && expBooming) return; return orig.apply(this, arguments); })(pushVfx);
let expBooming = false, expBoomDelay = 0;
expBoom = (orig => function () { expBooming = true; try { return orig.apply(this, arguments); } finally { expBooming = false; expBoomDelay = 0; } })(expBoom);
// the bang is heard when it goes off, not when it's thrown (otherwise "HEARD!" lands while the stick is still in the air)
makeNoise = (orig => function (level, at, by) {
  const d = expBooming ? expBoomDelay : 0; if (!d || IS_PLAYER) return orig.apply(this, arguments);
  const args = arguments, src = by; setTimeout(() => { if (src && !tok(src.id)) return; mutate(() => { orig.apply(null, [args[0], args[1], tok(src.id) || src, ...[].slice.call(args, 3)]); }); }, d); // skipped if the board changed meanwhile
})(makeNoise);
// things that wait for the bang: the banner, floats, token flash, blast rings
renderCelebrate = (orig => function () {
  const cb = state.celebrate; if (cb && cb.t > Date.now() + 20) { clearTimeout(renderCelebrate._w); renderCelebrate._w = setTimeout(() => renderCelebrate(), cb.t - Date.now() + 10); return; }
  return orig.apply(this, arguments);
})(renderCelebrate);
renderFloats = (orig => function () {
  const all = state.floats || [], now = Date.now(), later = all.filter(f => f.t > now + 20 && !floatSeen.has(f.id));
  if (!later.length) return orig.apply(this, arguments);
  clearTimeout(renderFloats._w); renderFloats._w = setTimeout(() => renderFloats(), Math.min(...later.map(f => f.t)) - now + 10);
  state.floats = all.filter(f => !later.includes(f)); try { return orig.apply(this, arguments); } finally { state.floats = all; }
})(renderFloats);
renderBoard = (orig => function () {
  const now = Date.now(), fx = state.fx, b = state.boom, waitFx = fx && fx.t > now + 20, waitB = b && b.t > now + 20;
  if (!waitFx && !waitB) return orig.apply(this, arguments);
  clearTimeout(renderBoard._w); renderBoard._w = setTimeout(() => { try { renderBoard(); } catch (e) {} }, Math.min(waitFx ? fx.t : Infinity, waitB ? b.t : Infinity) - now + 10);
  if (waitFx) state.fx = null; if (waitB) state.boom = null;
  try { return orig.apply(this, arguments); } finally { if (waitFx) state.fx = fx; if (waitB) state.boom = b; }
})(renderBoard);

// ===== drawing =====
spawnVfx = (orig => function (ev) {
  if (!ev || ev.type !== 'dynamite') return orig.apply(this, arguments);
  const T = dynTimes(ev), s = fxPx(ev.s), a = fxPx(ev.a), d = fxPx(ev.d);
  let seed = 0; for (const ch of String(ev.id)) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  FXI.push({ id: ev.id, vfxType: 'dynamite', sx: s.x, sy: s.y, ax: a.x, ay: a.y, dx: d.x, dy: d.y, gs: state.map.cell, r: ev.r, T,
    startTime: performance.now() - Math.max(0, Date.now() - ev.t), durationMs: T.boomAt + T.smoke, spin: ev.side || 1,
    debris: Array.from({ length: 26 }, () => [rnd() * 6.283, .5 + rnd() * 1.2, .03 + rnd() * .06, rnd() * 6.283, rnd() < .35]),
    embers: Array.from({ length: 30 }, () => [rnd() * 6.283, .3 + rnd(), rnd()]),
    curls: Array.from({ length: 8 }, (_, i) => [(rnd() - .5) * 1.2, (rnd() - .5) * .8, .35 + rnd() * .5, rnd() * 6.283, .7 + rnd() * .6, i * 120 + rnd() * 200]) });
})(spawnVfx);
function drawStick(ctx, x, y, gs, rot, fuseLeft, now) {
  const L = gs * .68, W = gs * .2;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  const g = ctx.createLinearGradient(0, -W / 2, 0, W / 2); g.addColorStop(0, '#f87171'); g.addColorStop(.45, '#dc2626'); g.addColorStop(1, '#7f1d1d');
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-L / 2, -W / 2, L, W, W * .35) : ctx.rect(-L / 2, -W / 2, L, W); ctx.fill();
  ctx.fillStyle = '#fef3c7'; ctx.fillRect(-L * .14, -W / 2, L * .28, W); // paper band
  ctx.fillStyle = '#7f1d1d'; ctx.fillRect(-L * .06, -W * .18, L * .12, W * .36);
  ctx.strokeStyle = 'rgba(40,10,10,.8)'; ctx.lineWidth = 1; ctx.strokeRect(-L / 2, -W / 2, L, W);
  // the fuse: a short curl out of one end, burning down
  const fl = gs * .22 * Math.max(.08, fuseLeft), fx0 = L / 2, ex = fx0 + fl * .8, ey = -fl * .6;
  ctx.strokeStyle = '#d6c7a1'; ctx.lineWidth = Math.max(1.2, gs * .025); ctx.beginPath(); ctx.moveTo(fx0, 0); ctx.quadraticCurveTo(fx0 + fl * .5, fl * .2, ex, ey); ctx.stroke();
  // spark at the tip
  const fl2 = .75 + Math.sin(now * .05) * .25, sp = ctx.createRadialGradient(ex, ey, 0, ex, ey, gs * .16 * fl2);
  sp.addColorStop(0, 'rgba(255,255,230,1)'); sp.addColorStop(.35, 'rgba(253,224,71,.9)'); sp.addColorStop(1, 'rgba(249,115,22,0)');
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = sp; ctx.beginPath(); ctx.arc(ex, ey, gs * .16 * fl2, 0, 6.283); ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,120,.9)'; ctx.lineWidth = 1.2;
  for (let i = 0; i < 6; i++) { const ang = (now * .013 + i * 1.7) % 6.283 + Math.sin(now * .02 + i) * .6, ln = gs * (.06 + ((now * .007 + i * .37) % 1) * .12);
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + Math.cos(ang) * ln, ey + Math.sin(ang) * ln); ctx.stroke(); }
  ctx.restore();
}
const arcAt = (x0, y0, x1, y1, h, e) => [x0 + (x1 - x0) * e, y0 + (y1 - y0) * e - 4 * h * e * (1 - e)];
drawVfxInstances = (orig => function (ctx, gs, nowMs) {
  const mine = FXI.filter(v => v.vfxType === 'dynamite'); for (const v of mine) FXI.splice(FXI.indexOf(v), 1);
  try { orig(ctx, gs, nowMs); } finally {
    for (const v of mine) {
      const el = nowMs - v.startTime; if (el >= v.durationMs) continue; FXI.push(v);
      const { fly, bounce, boomAt, boom, smoke } = v.T, preBoom = Math.max(1, boomAt), fuseLeft = 1 - Math.min(1, el / preBoom), g = v.gs;
      ctx.save();
      if (el < boomAt) {
        let x, y, h = 0, rot;
        if (el < fly) { // the lob
          const e = el / fly, dist = Math.hypot(v.ax - v.sx, v.ay - v.sy), peak = g * .7 + dist * .28;
          [x, y] = arcAt(v.sx, v.sy, v.ax, v.ay, peak, e); h = 4 * peak * e * (1 - e); rot = v.spin * e * 11;
          for (let i = 1; i <= 7; i++) { const e2 = e - i * .03; if (e2 <= 0) break; const [tx, ty] = arcAt(v.sx, v.sy, v.ax, v.ay, peak, e2); // smoke trail
            ctx.globalAlpha = .22 - i * .028; ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.arc(tx, ty, g * (.05 + i * .018), 0, 6.283); ctx.fill(); }
          ctx.globalAlpha = 1;
        } else if (el < fly + bounce) { // two hops from the aimed spot to where it ends up
          const e = (el - fly) / bounce, split = .62, hop = e < split ? 0 : 1, k = hop ? (e - split) / (1 - split) : e / split;
          const mx = v.ax + (v.dx - v.ax) * .7, my = v.ay + (v.dy - v.ay) * .7, [x0, y0, x1, y1] = hop ? [mx, my, v.dx, v.dy] : [v.ax, v.ay, mx, my];
          const hh = g * (hop ? .18 : .42); [x, y] = arcAt(x0, y0, x1, y1, hh, k); h = 4 * hh * k * (1 - k); rot = v.spin * (11 + e * 5);
          const puff = (px, py, age) => { if (age < 0 || age > 1) return; ctx.globalAlpha = .45 * (1 - age); ctx.fillStyle = '#a8a29e'; ctx.beginPath(); ctx.arc(px, py, g * (.12 + age * .3), 0, 6.283); ctx.fill(); ctx.globalAlpha = 1; };
          puff(v.ax, v.ay, e / .4); if (hop) puff(mx, my, (e - split) / .35);
        } else { // on the floor, fuse burning down
          x = v.dx; y = v.dy; rot = v.spin * 16 + Math.sin(el * .04) * .05;
        }
        // shadow on the floor under it
        const gx = x, gy = y + h; ctx.globalAlpha = Math.max(.12, .38 - h / (g * 6)); ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(gx, gy + g * .12, g * .22, g * .07, 0, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
        const sc = 1 + Math.min(.35, h / (g * 8)); ctx.translate(x, y); ctx.scale(sc, sc); drawStick(ctx, 0, 0, g, rot, fuseLeft, nowMs);
        if (el > fly + bounce && fly) { const k = (el - fly - bounce) / Math.max(1, boomAt - fly - bounce); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .25 + k * .4; ctx.fillStyle = 'rgba(253,186,116,.6)'; ctx.beginPath(); ctx.arc(0, 0, g * (.3 + k * .25), 0, 6.283); ctx.fill(); }
      } else {
        const t = el - boomAt, R = Math.max(g * .9, (v.r + .6) * g), x = v.dx, y = v.dy, ez = q => 1 - Math.pow(1 - q, 3);
        // smoke curls (start under the fireball, last the longest)
        for (const [ox, oy, sz, ph, sp, lag] of v.curls) {
          const k = (t - lag) / smoke; if (k <= 0 || k >= 1) continue;
          for (let j = 0; j < 3; j++) { const kj = Math.max(0, k - j * .06), rise = g * (1.6 + R / g * .5) * ez(kj) * sp,
            cx = x + ox * R * .6 + Math.sin(ph + kj * 8 + j * .9) * g * .5 * kj, cy = y + oy * R * .4 - rise, rr = g * sz * (.6 + kj * 1.8);
            const sg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr); const al = .62 * Math.pow(1 - k, 1.3) * (1 - j * .22) * Math.min(1, k * 8);
            sg.addColorStop(0, `rgba(203,200,196,${al})`); sg.addColorStop(.55, `rgba(160,156,150,${al * .55})`); sg.addColorStop(1, 'rgba(120,116,110,0)');
            ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 6.283); ctx.fill(); }
        }
        if (t < boom) {
          const k = t / boom; ctx.globalCompositeOperation = 'lighter';
          if (k < .14) { ctx.globalAlpha = 1 - k / .14; ctx.fillStyle = '#fffbea'; ctx.beginPath(); ctx.arc(x, y, R * (.5 + k * 3), 0, 6.283); ctx.fill(); ctx.globalAlpha = 1; }
          const fr = R * (.35 + ez(k) * .75), fg = ctx.createRadialGradient(x, y, 0, x, y, fr);
          fg.addColorStop(0, `rgba(255,251,235,${.95 * (1 - k)})`); fg.addColorStop(.3, `rgba(253,224,71,${.85 * (1 - k)})`); fg.addColorStop(.65, `rgba(249,115,22,${.7 * (1 - k)})`); fg.addColorStop(1, 'rgba(185,28,28,0)');
          ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(x, y, fr, 0, 6.283); ctx.fill();
          ctx.globalAlpha = Math.max(0, 1 - k * 1.4); ctx.strokeStyle = 'rgba(255,237,213,.9)'; ctx.lineWidth = Math.max(2, g * .08 * (1 - k)); ctx.beginPath(); ctx.arc(x, y, R * (.3 + ez(k) * .95), 0, 6.283); ctx.stroke();
          ctx.globalAlpha = 1;
          for (const [ang, spd, , ] of v.embers) { const dd = R * spd * ez(k), ex = x + Math.cos(ang) * dd, ey = y + Math.sin(ang) * dd * .8 - g * .4 * k; ctx.fillStyle = `rgba(253,186,116,${1 - k})`; ctx.fillRect(ex, ey, 2.4, 2.4); }
          ctx.globalCompositeOperation = 'source-over';
          for (const [ang, spd, s, rot, red] of v.debris) { const dd = R * spd * ez(Math.min(1, k * 1.2)), dx = x + Math.cos(ang) * dd, dy = y + Math.sin(ang) * dd * .75 + g * 1.1 * k * k;
            ctx.save(); ctx.globalAlpha = 1 - k * k; ctx.translate(dx, dy); ctx.rotate(rot + k * 8); ctx.fillStyle = red ? '#b91c1c' : '#57534e'; ctx.fillRect(-g * s / 2, -g * s / 2, g * s, g * s * .7); ctx.restore(); }
        }
      }
      ctx.restore();
    }
  }
})(drawVfxInstances);
// sound: hiss + whoosh → clacks → boom
playAtkSfx = (orig => function (kind) {
  if (!/^dynamite:/.test(String(kind))) return orig.apply(this, arguments);
  const ac = sfxAudio(); if (!ac) return;
  const [, fly, bounce, boomAt] = String(kind).split(':').map(Number), t = ac.currentTime + .02, out = ac.createGain(); out.gain.value = .55; out.connect(ac.destination);
  sfxNoise(ac, out, t, boomAt / 1000, 5200, 6800, .05, 'highpass', .7);                                    // fuse hiss
  if (fly) sfxNoise(ac, out, t, fly / 1000, 500, 1800, .14, 'bandpass', 1.2);                               // whoosh
  if (bounce) { sfxNote(ac, out, t + fly / 1000, 900, 500, .06, 'square', .12); sfxNote(ac, out, t + (fly + bounce * .62) / 1000, 800, 450, .05, 'square', .08); } // clack, clack
  const b = t + boomAt / 1000;
  sfxNote(ac, out, b, 110, 30, 1.1, 'sine', .9);                                                            // the boom
  sfxNoise(ac, out, b, 1.4, 1800, 120, .7, 'lowpass', .8);                                                  // roar and rumble
  sfxNoise(ac, out, b + .15, 1.2, 3000, 800, .12, 'bandpass', 1);                                           // debris patter
})(playAtkSfx);

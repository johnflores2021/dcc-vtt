/* ---------- v.0127: a custom animation for Dirt Clod (Cody's favourite) ----------
   A clump of earth tears up out of the caster's token, hangs in the air for a beat (bobbing, shedding crumbs, faint magic glow),
   then launches in an arc at the target and bursts into chunks and a dust cloud. A miss sails past and breaks up on the floor.
   Sound: a low rumble as it rises, a whoosh on launch, a thud and crunch on impact. Same on the GM screen, the TV and the decks. */
const DIRT_MS = 2300, DIRT_RISE = .22, DIRT_HOVER = .5, DIRT_FLY = .68; // phase ends, as a fraction of DIRT_MS
pushVfx = (orig => function (src, dst, opts = {}) {
  if (!/dirt clod/i.test(String(opts.name || ''))) return orig.apply(this, arguments);
  const r = orig(src, dst, { ...opts, type: 'dirtclod', color: '#8b5a2b' });
  const ev = (state.vfxq || []).slice(-1)[0]; if (ev && ev.type === 'dirtclod') ev.snd = 'dirt';
  return r;
})(pushVfx);
spawnVfx = (orig => function (ev) {
  orig(ev); const v = FXI[FXI.length - 1];
  if (v && ev && v.id === ev.id && ev.type === 'dirtclod') {
    v.durationMs = DIRT_MS;
    let seed = 0; for (const ch of String(ev.id)) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    v.dirt = { shape: Array.from({ length: 11 }, () => .72 + rnd() * .5), pebbles: Array.from({ length: 7 }, () => [rnd() * 6.28, rnd() * .7, .08 + rnd() * .1]),
      crumbs: Array.from({ length: 14 }, () => [rnd() - .5, rnd(), .5 + rnd()]), chunks: Array.from({ length: 16 }, () => [rnd() * 6.28, .6 + rnd() * 1.1, .05 + rnd() * .09, rnd() * 6.28]),
      side: ev.side || 1, spin: rnd() < .5 ? -1 : 1 };
  }
})(spawnVfx);
function drawClod(ctx, x, y, r, rot, D) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.beginPath(); D.shape.forEach((k, i) => { const a = i / D.shape.length * Math.PI * 2, px = Math.cos(a) * r * k, py = Math.sin(a) * r * k * .86; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.closePath();
  const g = ctx.createRadialGradient(-r * .3, -r * .35, r * .1, 0, 0, r * 1.2); g.addColorStop(0, '#9a6a3c'); g.addColorStop(.55, '#6b4423'); g.addColorStop(1, '#3a2412');
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = Math.max(1, r * .08); ctx.strokeStyle = 'rgba(30,18,8,.8)'; ctx.stroke();
  for (const [a, d, s] of D.pebbles) { ctx.beginPath(); ctx.arc(Math.cos(a) * r * d, Math.sin(a) * r * d * .8, r * s, 0, Math.PI * 2); ctx.fillStyle = 'rgba(160,150,140,.85)'; ctx.fill(); }
  ctx.strokeStyle = '#5fa83a'; ctx.lineWidth = Math.max(1, r * .07); ctx.lineCap = 'round'; // a little grass tuft on top
  for (const k of [-.25, 0, .22]) { ctx.beginPath(); ctx.moveTo(r * k, -r * .72); ctx.quadraticCurveTo(r * (k + .08), -r * 1.05, r * (k + .18 * Math.sign(k || 1)), -r * 1.22); ctx.stroke(); }
  ctx.restore();
}
drawVfxInstances = (orig => function (ctx, gs, nowMs) {
  const mine = FXI.filter(v => v.vfxType === 'dirtclod'); if (mine.length) for (const v of mine) FXI.splice(FXI.indexOf(v), 1);
  try { orig(ctx, gs, nowMs); } finally {
    for (const v of mine) {
      const el = nowMs - v.startTime; if (el >= v.durationMs || !v.dirt) continue; FXI.push(v);
      const p = el / v.durationMs, D = v.dirt, r = gs * .31 * Math.min(1.6, Math.max(.8, (v.dstSpan || 1) * .9)), ez = t => 1 - Math.pow(1 - t, 3);
      const lift = gs * .95, hx = v.sx, hy = v.sy - lift;
      ctx.save(); ctx.globalCompositeOperation = 'source-over';
      if (p < DIRT_RISE) { // tearing up out of the token
        const k = ez(p / DIRT_RISE), y = v.sy - lift * k, sc = .35 + .65 * k;
        ctx.globalAlpha = .55 * (1 - k); ctx.fillStyle = '#4a3018'; ctx.beginPath(); ctx.ellipse(v.sx, v.sy + gs * .15, gs * .34 * (1 - k * .4), gs * .12, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; // the hole it came out of
        for (const [dx, sp, z] of D.crumbs) { const t2 = (p / DIRT_RISE + sp) % 1; ctx.fillStyle = 'rgba(90,58,28,.9)'; ctx.fillRect(v.sx + dx * gs * .5, y + t2 * gs * .7 * z, 2.5, 2.5); }
        drawClod(ctx, v.sx, y, r * sc, D.spin * k * .4, D);
      } else if (p < DIRT_HOVER) { // hanging there, gathering itself
        const k = (p - DIRT_RISE) / (DIRT_HOVER - DIRT_RISE), bob = Math.sin(k * Math.PI * 3) * gs * .06, y = hy + bob;
        const gl = ctx.createRadialGradient(hx, y, r * .3, hx, y, r * 2.2); gl.addColorStop(0, 'rgba(210,160,90,.35)'); gl.addColorStop(1, 'rgba(210,160,90,0)');
        ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(hx, y, r * 2.2, 0, Math.PI * 2); ctx.fill();
        for (const [dx, sp, z] of D.crumbs) { const t2 = (k * 2 + sp) % 1; ctx.globalAlpha = 1 - t2; ctx.fillStyle = 'rgba(90,58,28,.9)'; ctx.fillRect(hx + dx * r * 1.4, y + r * .6 + t2 * gs * .9 * z, 2, 2); }
        ctx.globalAlpha = 1; drawClod(ctx, hx, y, r * (1 + Math.sin(k * Math.PI * 6) * .03), D.spin * (.4 + Math.sin(k * 5) * .12), D);
      } else if (p < DIRT_FLY) { // the throw: an arc to the target (or past it on a miss)
        const k = (p - DIRT_HOVER) / (DIRT_FLY - DIRT_HOVER), e = k * k * (3 - 2 * k);
        let tx = v.dx, ty = v.dy; if (v.isMiss) { const ang = Math.atan2(v.dy - hy, v.dx - hx) + D.side * .5; tx = v.dx + Math.cos(ang) * gs * 1.1; ty = v.dy + Math.sin(ang) * gs * 1.1; }
        const mx = (hx + tx) / 2, my = Math.min(hy, ty) - gs * (.6 + Math.hypot(tx - hx, ty - hy) / gs * .08);
        const qx = (1 - e) * (1 - e) * hx + 2 * (1 - e) * e * mx + e * e * tx, qy = (1 - e) * (1 - e) * hy + 2 * (1 - e) * e * my + e * e * ty;
        for (let i = 1; i <= 5; i++) { const e2 = Math.max(0, e - i * .035), ax = (1 - e2) * (1 - e2) * hx + 2 * (1 - e2) * e2 * mx + e2 * e2 * tx, ay = (1 - e2) * (1 - e2) * hy + 2 * (1 - e2) * e2 * my + e2 * e2 * ty;
          ctx.globalAlpha = .28 - i * .045; ctx.fillStyle = '#7a5530'; ctx.beginPath(); ctx.arc(ax, ay, r * (.7 - i * .09), 0, Math.PI * 2); ctx.fill(); }
        ctx.globalAlpha = 1; drawClod(ctx, qx, qy, r, D.spin * (.4 + e * 9), D);
        v._hit = [tx, ty];
      } else { // splat
        const k = (p - DIRT_FLY) / (1 - DIRT_FLY), [ix, iy] = v._hit || [v.dx, v.dy];
        const dust = ctx.createRadialGradient(ix, iy, 0, ix, iy, gs * (.4 + k * 1.1)); dust.addColorStop(0, `rgba(150,110,70,${.55 * (1 - k)})`); dust.addColorStop(1, 'rgba(150,110,70,0)');
        ctx.fillStyle = dust; ctx.beginPath(); ctx.arc(ix, iy, gs * (.4 + k * 1.1), 0, Math.PI * 2); ctx.fill();
        for (const [a, sp, s, rot] of D.chunks) {
          const d = gs * sp * ez(Math.min(1, k * 1.3)), x = ix + Math.cos(a) * d, y = iy + Math.sin(a) * d * .7 + gs * .9 * k * k;
          ctx.save(); ctx.globalAlpha = 1 - k * k; ctx.translate(x, y); ctx.rotate(rot + k * 6); ctx.fillStyle = s > .1 ? '#6b4423' : '#a08f80'; ctx.fillRect(-gs * s / 2, -gs * s / 2, gs * s, gs * s * .8); ctx.restore();
        }
        if (k < .25) { ctx.globalAlpha = 1 - k / .25; ctx.strokeStyle = 'rgba(255,230,190,.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(ix, iy, gs * (.3 + k * 2), 0, Math.PI * 2); ctx.stroke(); }
      }
      ctx.restore();
    }
  }
})(drawVfxInstances);
// sound: rumble → whoosh → thud
playAtkSfx = (orig => function (kind) {
  if (kind !== 'dirt') return orig.apply(this, arguments);
  const ac = sfxAudio(); if (!ac) return;
  const t = ac.currentTime + .02, out = ac.createGain(), S = DIRT_MS / 1000; out.gain.value = .5; out.connect(ac.destination);
  sfxNoise(ac, out, t, S * DIRT_RISE + .15, 300, 90, .35, 'lowpass', 1);                                    // earth tearing loose
  sfxNote(ac, out, t + S * DIRT_RISE, 140, 150, S * (DIRT_HOVER - DIRT_RISE), 'sine', .06, 4);              // a low hum while it hangs
  sfxNoise(ac, out, t + S * DIRT_HOVER, S * (DIRT_FLY - DIRT_HOVER), 600, 2400, .22, 'bandpass', 1.4);       // whoosh
  sfxNote(ac, out, t + S * DIRT_FLY, 95, 38, .45, 'sine', .55);                                              // thud
  sfxNoise(ac, out, t + S * DIRT_FLY, .35, 1600, 300, .35, 'lowpass', 1);                                    // crunch and patter
})(playAtkSfx);

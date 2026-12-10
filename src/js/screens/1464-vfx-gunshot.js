/* ---------- v.0272 (GM request): a gun animation (was the arrow) ----------
   Handguns, flintlocks, pistols, rifles and the like: a star-shaped muzzle flash and a puff of smoke at the barrel, then a single
   bullet (a small slug with a bright tracer streak) flies straight to the target; on a hit a little spark burst where it lands,
   on a miss it zips past and fades. Shotguns throw a spread of pellets instead of one bullet (v.0273: eight, each landing in its own spot with its own little spark, and a bigger flash and boom). A sharp bang to go with it.
   The hit lands (damage, Health Bar, blood) the moment the bullet does. Same on the GM screen, the TV and the decks. */
const GUN_MS = 950, GUN_FLASH = .16, GUN_HIT = .42; // the whole shot; the flash ends, the bullet arrives (fractions of GUN_MS)
const GUN_RX = /\b(handgun|shotgun|gun|guns|pistol|pistols|flintlock|revolver|rifle|musket|blunderbuss|carbine|firearm)\b/i;
const isGunName = n => GUN_RX.test(String(n || '')) && !/\bspell\b|\bwhip\b/i.test(String(n || '')); // v.0287: a Pistol Whip is a swing, not a shot
pushVfx = (orig => function (src, dst, opts = {}) {
  if (!isGunName(opts.name) || opts.type) return orig.apply(this, arguments);
  const r = orig(src, dst, { ...opts, type: 'gunshot', color: '#ffd166' });
  const ev = (state.vfxq || []).slice(-1)[0]; if (ev && ev.type === 'gunshot') { ev.snd = 'gun'; if (/shotgun|blunderbuss/i.test(String(opts.name))) { ev.pellets = 8; ev.snd = 'shotgun'; } }
  return r;
})(pushVfx);
spawnVfx = (orig => function (ev) {
  orig(ev); const v = FXI[FXI.length - 1];
  if (v && ev && v.id === ev.id && ev.type === 'gunshot') {
    v.durationMs = GUN_MS;
    let seed = 0; for (const ch of String(ev.id)) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    v.gun = { spin: rnd() * 6.28, sparks: Array.from({ length: 9 }, () => [rnd() * 6.28, .5 + rnd() * .8]), smoke: Array.from({ length: 5 }, () => [rnd() - .5, rnd() - .5, .6 + rnd() * .6]),
      pellets: [0], side: rnd() < .5 ? -1 : 1 };
    // v.0273: a shotgun's spread: every pellet its own angle, speed and landing spot (some short, some long, around the target)
    if (num(ev.pellets) > 1) v.gun.shot = Array.from({ length: num(ev.pellets) }, () => ({ off: (rnd() - .5) * .5, sp: .8 + rnd() * .45, far: .82 + rnd() * .36, spk: rnd() * 6.28 }));
  }
})(spawnVfx);
function gunStar(ctx, x, y, r, rot, a) { // the muzzle flash: an 8-point star, white-hot in the middle
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = a;
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.6); g.addColorStop(0, 'rgba(255,240,180,.7)'); g.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); for (let i = 0; i < 16; i++) { const rr = i % 2 ? r * .34 : r * (i % 4 ? .8 : 1.15), an = i / 16 * Math.PI * 2; i ? ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr) : ctx.moveTo(Math.cos(an) * rr, Math.sin(an) * rr); }
  ctx.closePath(); ctx.fillStyle = '#ffb703'; ctx.fill();
  ctx.scale(.55, .55); ctx.fillStyle = '#fff6d5'; ctx.fill(); ctx.restore();
}
drawVfxInstances = (orig => function (ctx, gs, nowMs) {
  const mine = FXI.filter(v => v.vfxType === 'gunshot'); if (mine.length) for (const v of mine) FXI.splice(FXI.indexOf(v), 1);
  try { orig(ctx, gs, nowMs); } finally {
    for (const v of mine) {
      const el = nowMs - v.startTime; if (el >= v.durationMs || !v.gun) continue; FXI.push(v);
      const p = el / v.durationMs, G = v.gun, ang = Math.atan2(v.dy - v.sy, v.dx - v.sx), cos = Math.cos(ang), sin = Math.sin(ang);
      const mx = v.sx + cos * gs * .48, my = v.sy + sin * gs * .48; // the barrel: just off the shooter's token, toward the target
      ctx.save(); ctx.globalCompositeOperation = 'source-over';
      // smoke: drifts up and fades
      for (const [dx, dy, s] of G.smoke) { const k = Math.min(1, p / .9); if (k >= 1) continue;
        ctx.globalAlpha = .38 * (1 - k); ctx.fillStyle = '#9ca3af'; ctx.beginPath(); ctx.arc(mx + dx * gs * .35 + cos * gs * .1 * k, my + dy * gs * .25 - gs * .35 * k, gs * .12 * s * (1 + k * 1.4), 0, Math.PI * 2); ctx.fill(); }
      ctx.globalAlpha = 1;
      if (p < GUN_FLASH * (G.shot ? 1.3 : 1)) { const k = p / (GUN_FLASH * (G.shot ? 1.3 : 1)); gunStar(ctx, mx, my, gs * (.18 + .3 * Math.sin(Math.min(1, k * 1.6) * Math.PI / 2)) * (G.shot ? 1.45 : 1), G.spin + k * .6, 1 - k * k); }
      if (G.shot) { // the shotgun's pellets
        const len = Math.hypot(v.dx - v.sx, v.dy - v.sy) || 1, reach = len - gs * .48;
        for (const P of G.shot) {
          const a2 = ang + P.off + (v.isMiss ? G.side * .28 : 0), c2 = Math.cos(a2), s2 = Math.sin(a2), L = reach * (v.isMiss ? P.far + .45 : P.far);
          const t0 = GUN_FLASH * .35, t1 = t0 + (GUN_HIT - t0) / P.sp, k = (p - t0) / (t1 - t0); if (k < 0) continue;
          if (k < 1) { const d = L * k, bx = mx + c2 * d, by = my + s2 * d, tail = gs * .38;
            const tr = ctx.createLinearGradient(bx - c2 * tail, by - s2 * tail, bx, by); tr.addColorStop(0, 'rgba(255,220,150,0)'); tr.addColorStop(1, 'rgba(255,236,190,.8)');
            ctx.strokeStyle = tr; ctx.lineWidth = Math.max(1, gs * .03); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(bx - c2 * tail, by - s2 * tail); ctx.lineTo(bx, by); ctx.stroke();
            ctx.fillStyle = '#d6b45a'; ctx.beginPath(); ctx.arc(bx, by, Math.max(1.5, gs * .04), 0, Math.PI * 2); ctx.fill(); continue; }
          const q = (p - t1) / .22; if (q >= 1) continue; // where it lands: a little spark (a puff of dust when it misses)
          const ix = mx + c2 * L, iy = my + s2 * L; ctx.globalAlpha = 1 - q;
          if (v.isMiss) { ctx.fillStyle = 'rgba(160,150,140,.6)'; ctx.beginPath(); ctx.arc(ix, iy, gs * (.05 + q * .12), 0, Math.PI * 2); ctx.fill(); }
          else { const fl = ctx.createRadialGradient(ix, iy, 0, ix, iy, gs * .16); fl.addColorStop(0, 'rgba(255,240,190,.9)'); fl.addColorStop(1, 'rgba(255,190,90,0)'); ctx.fillStyle = fl; ctx.beginPath(); ctx.arc(ix, iy, gs * .16, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = Math.max(1.3, gs * .035); for (let j = 0; j < 4; j++) { const aa = P.spk + j * 1.57, d0 = gs * .04, d1 = gs * (.11 + q * .16);
              ctx.beginPath(); ctx.moveTo(ix + Math.cos(aa) * d0, iy + Math.sin(aa) * d0); ctx.lineTo(ix + Math.cos(aa) * d1, iy + Math.sin(aa) * d1); ctx.stroke(); } }
          ctx.globalAlpha = 1;
        }
        ctx.restore(); continue;
      }
      // the bullet(s)
      const len = Math.hypot(v.dx - v.sx, v.dy - v.sy) || 1, reach = len - gs * .45 - gs * .48, over = v.isMiss ? gs * 2.2 : 0;
      if (p >= GUN_FLASH * .4 && p < GUN_HIT + (v.isMiss ? .3 : 0)) {
        const k = Math.min(1, (p - GUN_FLASH * .4) / (GUN_HIT - GUN_FLASH * .4)), kk = v.isMiss && p > GUN_HIT ? 1 + (p - GUN_HIT) / .3 : k;
        for (const off of G.pellets) {
          const a2 = ang + off + (v.isMiss ? G.side * .09 : 0), c2 = Math.cos(a2), s2 = Math.sin(a2), d = reach * Math.min(kk, 1) + over * Math.max(0, kk - 1);
          const bx = mx + c2 * d, by = my + s2 * d, tail = gs * (G.pellets.length > 1 ? .45 : .85);
          ctx.globalAlpha = v.isMiss && kk > 1 ? Math.max(0, 2 - kk) : 1;
          const tr = ctx.createLinearGradient(bx - c2 * tail, by - s2 * tail, bx, by); tr.addColorStop(0, 'rgba(255,220,150,0)'); tr.addColorStop(1, 'rgba(255,236,190,.85)');
          ctx.strokeStyle = tr; ctx.lineWidth = Math.max(1.5, gs * .045); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(bx - c2 * tail, by - s2 * tail); ctx.lineTo(bx, by); ctx.stroke();
          ctx.save(); ctx.translate(bx, by); ctx.rotate(a2); const bl = gs * (G.pellets.length > 1 ? .07 : .13), bw = gs * (G.pellets.length > 1 ? .045 : .06);
          ctx.fillStyle = '#c9a227'; ctx.beginPath(); ctx.ellipse(0, 0, bl, bw, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.ellipse(bl * .35, -bw * .25, bl * .35, bw * .35, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
        ctx.globalAlpha = 1;
      }
      // the hit: a spark burst where it lands
      if (!v.isMiss && p >= GUN_HIT) {
        const k = (p - GUN_HIT) / (1 - GUN_HIT), ix = v.sx + cos * (len - gs * .4), iy = v.sy + sin * (len - gs * .4);
        if (k < .35) { const f = ctx.createRadialGradient(ix, iy, 0, ix, iy, gs * .5); f.addColorStop(0, `rgba(255,245,200,${.9 * (1 - k / .35)})`); f.addColorStop(1, 'rgba(255,180,80,0)'); ctx.fillStyle = f; ctx.beginPath(); ctx.arc(ix, iy, gs * .5, 0, Math.PI * 2); ctx.fill(); }
        ctx.lineCap = 'round';
        for (const [a, s] of G.sparks) { const a2 = a * .8 + ang + Math.PI - .8 + (a / 6.28) * 0, d0 = gs * .08 + gs * .55 * s * Math.min(1, k * 1.8), d1 = d0 + gs * .16 * (1 - k);
          ctx.globalAlpha = Math.max(0, 1 - k * 1.3); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = Math.max(1, gs * .03);
          ctx.beginPath(); ctx.moveTo(ix + Math.cos(a2) * d0, iy + Math.sin(a2) * d0); ctx.lineTo(ix + Math.cos(a2) * d1, iy + Math.sin(a2) * d1); ctx.stroke(); }
      }
      ctx.restore();
    }
  }
})(drawVfxInstances);
// the damage lands when the bullet does
dmgImpactMs = (orig => function (d) {
  if (d && !state.fxOff && isGunName(d.name)) return Math.round(GUN_MS * GUN_HIT);
  return orig.apply(this, arguments);
})(dmgImpactMs);
// sound: a sharp bang with a short tail
playAtkSfx = (orig => function (kind) {
  if (kind === 'shotgun') { const ac = sfxAudio(); if (!ac) return; const t = ac.currentTime + .01, out = ac.createGain(); out.gain.value = .6; out.connect(ac.destination);
    sfxNoise(ac, out, t, .16, 2600, 500, .8, 'lowpass', .7); sfxNote(ac, out, t, 110, 35, .35, 'sine', .75); sfxNoise(ac, out, t + .08, .5, 900, 180, .3, 'lowpass', 1); return; } // a heavier boom
  if (kind !== 'gun') return orig.apply(this, arguments);
  const ac = sfxAudio(); if (!ac) return;
  const t = ac.currentTime + .01, out = ac.createGain(); out.gain.value = .55; out.connect(ac.destination);
  sfxNoise(ac, out, t, .09, 4200, 900, .7, 'highpass', .7);  // the crack
  sfxNote(ac, out, t, 160, 45, .22, 'sine', .6);              // the thump
  sfxNoise(ac, out, t + .05, .35, 1400, 250, .25, 'lowpass', 1); // the echo
})(playAtkSfx);

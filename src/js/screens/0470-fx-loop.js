/* ----- Drawing loop ----- */
const FXI = [], FX_TRAILS = [], vfxSeen = new Set();
let fxRaf = 0;
function fxCanvases() {
  let u = $('#fxUnder'), o = $('#fxOver');
  if (!u) { u = document.createElement('canvas'); u.id = 'fxUnder'; $('#tokens').before(u); }
  if (!o) { o = document.createElement('canvas'); o.id = 'fxOver'; $('#tokens').after(o); }
  const W = boardW(), H = boardH();
  for (const cv of [u, o]) if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  return [u, o];
}
const fxPx = p => ({ x: state.map.offX + p.x * state.map.cell, y: state.map.offY + p.y * state.map.cell });
function spawnVfx(ev) {
  const gs = state.map.cell, s = fxPx(ev.s), d = fxPx(ev.d), span = ev.span || 1, particles = [];
  const count = ev.type === 'burst' ? 42 : ev.type === 'shield' ? 28 : ev.type === 'heal' ? 26 : 24;
  for (let i = 0; i < count; i++) particles.push({ ang: (Math.PI * 2 * i) / count + (Math.random() - .5) * .45, speed: (.4 + Math.random() * 1.1) * gs * (ev.type === 'burst' ? 1.5 : .9),
    offsetX: (Math.random() - .5) * gs * .6 * span, offsetY: (Math.random() - .5) * gs * .6 * span, size: 2.2 + Math.random() * 3.8, phase: Math.random() * Math.PI * 2 });
  FXI.push({ id: ev.id, vfxType: ev.type, vfxColor: ev.color, isMiss: ev.miss, missSide: ev.side, dstSpan: span, sx: s.x, sy: s.y, dx: d.x, dy: d.y, gs,
    startTime: performance.now(), durationMs: ev.type === 'shield' || ev.type === 'heal' ? 1350 : 950, particles });
}
function fxSync() { // called after every board render, on the GM screen and the TV
  if (!$('#tokens')) return;
  for (const ev of state.vfxq || []) {
    if (vfxSeen.has(ev.id)) continue; vfxSeen.add(ev.id);
    if (Date.now() - ev.t < 2500 && !(IS_PLAYER && ev.hide)) spawnVfx(ev);
  }
  fxKick();
}
function fxNeedsLoop() {
  return FXI.length || FX_TRAILS.length || (state.zones || []).some(z => z.scene === state.mode) ||
    state.tokens.some(t => inScene(t) && !t.dead && (t.buffs || []).length && !(IS_PLAYER && t.hidden));
}
function fxKick() { if (!fxRaf && fxNeedsLoop()) fxRaf = requestAnimationFrame(fxFrame); else if (!fxNeedsLoop()) fxCanvases().forEach(cv => cv.getContext('2d').clearRect(0, 0, cv.width, cv.height)); }
function fxFrame(now) {
  fxRaf = 0;
  const [u, o] = fxCanvases(), cu = u.getContext('2d'), co = o.getContext('2d'), gs = state.map.cell;
  cu.clearRect(0, 0, u.width, u.height); co.clearRect(0, 0, o.width, o.height);
  try { drawTrails(cu, gs, now); drawZones(cu, gs, now); drawAuras(cu, gs, now); drawVfxInstances(co, gs, now); } catch (e) { console.warn('fx', e); }
  if (fxNeedsLoop()) fxRaf = requestAnimationFrame(fxFrame);
}
function drawTrails(ctx, gs, now) {
  for (let i = FX_TRAILS.length - 1; i >= 0; i--) {
    const tr = FX_TRAILS[i], age = now - tr.t0, life = tr.dur + (tr.step ? 1400 : 550);
    if (age > life) { FX_TRAILS.splice(i, 1); continue; }
    if (tr.step) { // v.0305: a walk's steps join up into one even line (ring only where the walk began)
      const p = Math.min(1, age / tr.dur), fade = Math.min(1, (life - age) / 900), ex = tr.a.x + (tr.b.x - tr.a.x) * p, ey = tr.a.y + (tr.b.y - tr.a.y) * p;
      ctx.save(); if (!tr.cont) { ctx.strokeStyle = fxRgba(tr.color, .45 * fade); ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(tr.a.x, tr.a.y, gs * .24, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
      ctx.strokeStyle = fxRgba(tr.color, .55 * fade); ctx.lineWidth = Math.max(3, gs * .12); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tr.a.x, tr.a.y); ctx.lineTo(ex, ey); ctx.stroke(); ctx.restore(); continue;
    }
    const p = Math.min(1, age / tr.dur), e = 1 - Math.pow(1 - p, 3), fade = Math.min(1, (life - age) / 550);
    const ex = tr.a.x + (tr.b.x - tr.a.x) * e, ey = tr.a.y + (tr.b.y - tr.a.y) * e;
    ctx.save(); ctx.strokeStyle = fxRgba(tr.color, .45 * fade); ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.arc(tr.a.x, tr.a.y, gs * .24, 0, Math.PI * 2); ctx.stroke();
    const g = ctx.createLinearGradient(tr.a.x, tr.a.y, ex, ey); g.addColorStop(0, fxRgba(tr.color, .08 * fade)); g.addColorStop(1, fxRgba(tr.color, .72 * fade));
    ctx.strokeStyle = g; ctx.lineWidth = Math.max(3, gs * .12); ctx.lineCap = 'round'; ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(tr.a.x, tr.a.y); ctx.lineTo(ex, ey); ctx.stroke(); ctx.restore();
  }
}
function drawZones(ctx, gs, nowMs) {
  const tSec = nowMs * .001;
  (state.zones || []).filter(z => z.scene === state.mode && !(IS_PLAYER && z.hide)).forEach((pe, peIdx) => {
    let c0 = fxPx({ x: pe.x, y: pe.y }), cx = c0.x, cy = c0.y;
    if (pe.attach) { const h = tok(pe.attach); if (!h || (IS_PLAYER && h.hidden)) return; const hp = fxPx(tokCenter(h)); cx = hp.x; cy = hp.y; }
    const col = pe.color || '#f97316', radPx = Math.max(gs * .65, ((num(pe.ft) || 10) / 5) * gs), pulse = .86 + Math.sin(tSec * 2.8 + peIdx) * .14, src = fxPx({ x: pe.sx ?? pe.x, y: pe.sy ?? pe.y });
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (pe.shape === 'wall') {
      const ang = (cx === src.x && cy === src.y) ? 0 : Math.atan2(cy - src.y, cx - src.x) + Math.PI / 2, hl = Math.max(gs * 1.2, radPx * .5);
      const x1 = cx - Math.cos(ang) * hl, y1 = cy - Math.sin(ang) * hl, x2 = cx + Math.cos(ang) * hl, y2 = cy + Math.sin(ang) * hl;
      ctx.lineCap = 'round';
      [[fxRgba(col, .32 * pulse), gs * .52], [fxRgba(col, .85 * pulse), gs * .2], [fxRgba('#ffffff', .85 * pulse), 3]].forEach(([s, w]) => { ctx.strokeStyle = s; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); });
      const nodes = Math.max(5, Math.floor(hl * 2 / 18));
      for (let k = 0; k <= nodes; k++) { const f = k / nodes; ctx.fillStyle = fxRgba(k % 2 ? col : '#ffffff', .85); ctx.beginPath();
        ctx.arc(x1 + (x2 - x1) * f + Math.sin(tSec * 7 + k * 2.1) * 4, y1 + (y2 - y1) * f - Math.abs(Math.sin(tSec * 5 + k * 1.7)) * 12, 3.2, 0, Math.PI * 2); ctx.fill(); }
    } else if (pe.shape === 'cone') {
      const dir = (cx === src.x && cy === src.y) ? 0 : Math.atan2(cy - src.y, cx - src.x), half = Math.PI / 6;
      ctx.beginPath(); ctx.moveTo(src.x, src.y); ctx.arc(src.x, src.y, radPx, dir - half, dir + half); ctx.closePath();
      ctx.fillStyle = fxRgba(col, .22 * pulse); ctx.fill(); ctx.strokeStyle = fxRgba(col, .78 * pulse); ctx.lineWidth = 2.2; ctx.setLineDash([7, 5]); ctx.lineDashOffset = -tSec * 14; ctx.stroke(); ctx.setLineDash([]);
    } else if (pe.shape === 'aura') {
      const h = pe.attach && tok(pe.attach), ar = Math.max(gs * (h ? h.size : 1) * .58, radPx);
      const g = ctx.createRadialGradient(cx, cy, ar * .25, cx, cy, ar); g.addColorStop(0, fxRgba(col, .04)); g.addColorStop(.75, fxRgba(col, .16 * pulse)); g.addColorStop(1, fxRgba(col, .36 * pulse));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, ar, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = fxRgba(col, .82 * pulse); ctx.lineWidth = 2.2; ctx.setLineDash([9, 6]); ctx.lineDashOffset = -tSec * 18; ctx.beginPath(); ctx.arc(cx, cy, ar, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      for (let m = 0; m < 4; m++) { const a = tSec * 1.6 + Math.PI * m / 2 + peIdx; ctx.fillStyle = fxRgba('#ffffff', .85); ctx.beginPath(); ctx.arc(cx + Math.cos(a) * ar, cy + Math.sin(a) * ar, 2.5, 0, Math.PI * 2); ctx.fill(); }
    } else {
      const g = ctx.createRadialGradient(cx, cy, radPx * .1, cx, cy, radPx); g.addColorStop(0, fxRgba(col, .34 * pulse)); g.addColorStop(.65, fxRgba(col, .2 * pulse)); g.addColorStop(1, fxRgba(col, .04));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, radPx, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = fxRgba(col, .8 * pulse); ctx.lineWidth = 2.4; ctx.setLineDash([10, 6]); ctx.lineDashOffset = -tSec * 20; ctx.beginPath(); ctx.arc(cx, cy, radPx, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      for (let m = 0; m < 8; m++) { const a = tSec * (1.2 + (m % 2) * .6) + Math.PI * m / 4, dd = radPx * (.28 + ((m * .17) % .62)); ctx.fillStyle = fxRgba(m % 3 ? col : '#ffffff', .78); ctx.beginPath(); ctx.arc(cx + Math.cos(a) * dd, cy + Math.sin(a) * dd, 2.8, 0, Math.PI * 2); ctx.fill(); }
    }
    if (pe.shape !== 'aura' || pe.ft >= 10) {
      ctx.globalCompositeOperation = 'source-over';
      const tag = `${pe.name} (${pe.rounds < 0 ? '∞' : pe.rounds + 'r'})`; ctx.font = 'bold 11px "JetBrains Mono", monospace';
      const tw = ctx.measureText(tag).width + 10, ly = pe.shape === 'cone' ? src.y - 18 : cy - (pe.shape === 'wall' ? 18 : radPx * .45);
      ctx.fillStyle = 'rgba(7,9,14,.85)'; ctx.strokeStyle = fxRgba(col, .85); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect(cx - tw / 2, ly - 9, tw, 18, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(tag, cx, ly);
    }
    ctx.restore();
  });
}
function drawAuras(ctx, gs, nowMs) { // green buff aura on any token with an active buff (old app's buff dome)
  const tSec = nowMs * .001;
  state.tokens.forEach((t, i) => {
    if (!inScene(t) || t.dead || !(t.buffs || []).length || (IS_PLAYER && t.hidden)) return;
    const p = fxPx(tokCenter(t)), r = gs * t.size * .47, k = .84 + Math.sin(tSec * 2.5 + i) * .16, col = '#10b981';
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(p.x, p.y, r * .2, p.x, p.y, r * 1.18); g.addColorStop(0, fxRgba(col, .03)); g.addColorStop(.75, fxRgba(col, .14 * k)); g.addColorStop(1, fxRgba(col, .3 * k));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.14, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = fxRgba(col, .68 * k); ctx.lineWidth = 1.8; ctx.setLineDash([7, 6]); ctx.lineDashOffset = -tSec * 16; ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.12, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    for (let m = 0; m < 3; m++) { const a = tSec * 1.4 + Math.PI * 2 * m / 3 + i; ctx.fillStyle = fxRgba('#a7f3d0', .82 * k); ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * r * 1.12, p.y + Math.sin(a) * r * 1.12, 2.3, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  });
}


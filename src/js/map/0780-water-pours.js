/* ---------- v.0045: water pours (fills to the clicked height, stopped by movement lines), clearer water, fire objects, height shown only as GM markers ---------- */

// ===== Water: click to pour. It spreads to every connected square at that height or lower; higher ground, Walls, Windows and Move lines stop it =====
waterUI.mode = 'fill';
function liquidRegion(x0, y0, test) { // connected squares (4-way) that pass test, never across a movement-blocking line
  const { cols, rows } = gridDims(), walls = moveWalls(), seen = new Set([CK(x0, y0)]), out = [[x0, y0]], st = [[x0, y0]];
  while (st.length) { const [x, y] = st.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, k = CK(nx, ny);
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || seen.has(k) || !test(nx, ny)) continue;
      if (anyCross(walls, x + .5, y + .5, nx + .5, ny + .5)) continue;
      seen.add(k); out.push([nx, ny]); st.push([nx, ny]); } }
  return out;
}
function pourLiquid(x0, y0, kind) {
  const L = elevAt(x0, y0), sq = liquidRegion(x0, y0, (x, y) => elevAt(x, y) <= L);
  if (sq.length > 900 && !confirm(`That pours ${kind} over ${sq.length} squares (nothing higher or walled stops it). Go ahead?`)) return false;
  const W = state.fog.water = { ...waterMap() };
  for (const [x, y] of sq) W[CK(x, y)] = kind === 'water' && elevAt(x, y) < L ? 'deep' : kind; // below the surface: deep water
  log(`💧 ${LIQUIDS[LIQ_IDX[kind]][1].slice(3)} poured: ${sq.length} square${sq.length === 1 ? '' : 's'} up to ${L ? (L > 0 ? '+' : '') + L * ELEV_FT + ' ft' : 'ground level'}.`);
  return true;
}
function drainLiquid(x0, y0) { // right-click while pouring: drain the whole connected body of that liquid
  const W = waterMap(), k0 = W[CK(x0, y0)]; if (!k0) return false;
  const sq = liquidRegion(x0, y0, (x, y) => !!W[CK(x, y)]), N = state.fog.water = { ...W }; sq.forEach(([x, y]) => delete N[CK(x, y)]); return true;
}
paintAt = (orig => function (e) {
  if (!boardMode || boardMode.brush !== 'water' || waterUI.mode !== 'fill') return orig(e);
  if (elevStroke.has('pour')) return; elevStroke.add('pour'); // once per click
  const b = toBoard(e), m = state.map, x = Math.floor((b.x - m.offX) / m.cell), y = Math.floor((b.y - m.offY) / m.cell), { cols, rows } = gridDims();
  if (x < 0 || y < 0 || x >= cols || y >= rows) return;
  if (paintErase ? drainLiquid(x, y) : pourLiquid(x, y, waterUI.kind)) renderBoard();
})(paintAt);
waterSubHTML = (orig => function () {
  const h = orig();
  return `<button class="mt-btn ${waterUI.mode === 'fill' ? 'on' : ''}" data-act="waterMode" data-id="fill" title="Click a square: the liquid fills everything connected at that height or lower">🫗 Pour</button><button class="mt-btn ${waterUI.mode === 'brush' ? 'on' : ''}" data-act="waterMode" data-id="brush" title="Paint square by square">🖌 Brush</button>`
    + h.replace('Left-drag paints · right-drag dries', waterUI.mode === 'fill' ? 'Click pours to that height · right-click drains a pool' : 'Left-drag paints · right-drag dries');
})(waterSubHTML);
setBanner = (orig => function () {
  orig(); const b = $('#modeBanner');
  if (b && boardMode && boardMode.kind === 'paint' && boardMode.brush === 'water' && waterUI.mode === 'fill') b.textContent = `Pour ${LIQUIDS[LIQ_IDX[waterUI.kind]][1].slice(3)}: click a square and it fills everything connected at that height or lower (higher ground and movement lines hold it back). Right-click drains a pool. Esc to stop.`;
})(setBanner);
// clearer water: an Opacity slider (on top of lower defaults in the shader)
WATER_DEF.opacity = .75; WATER_SLIDERS.push(['opacity', 'Opacity', .15, 1, .05]);

// ===== Height: no 3D look on the map (the map art shows it). The GM gets thin outlines and a small ▲10 label per area =====
renderElev = function () {
  const old = $('#elevLayer'); if (old) old.remove(); elevSig = ''; elevFineSig = '';
  const grid = $('#grid'); if (grid) grid.style.display = state.map.showGrid ? 'block' : 'none';
  renderElevMarks();
};
let elevMarkSig = '';
function renderElevMarks() {
  let cv = $('#elevMarks');
  const tool = boardMode && boardMode.kind === 'paint' && boardMode.brush === 'elev', E = elevMap(), F = fineMap() || {};
  if (IS_PLAYER || (!hasElev() && !(tool && Object.keys(F).length))) { if (cv) cv.remove(); elevMarkSig = ''; return; }
  const m = state.map, c = m.cell, W = boardW(), H = boardH();
  if (!cv) { cv = document.createElement('canvas'); cv.id = 'elevMarks'; ($('#waterLayer') || $('#mapImg')).after(cv); }
  const sig = JSON.stringify([E, tool && F, c, m.offX, m.offY, W, H]); if (sig === elevMarkSig && cv.width === W) return; elevMarkSig = sig;
  cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.clearRect(0, 0, W, H);
  const col = h => h > 0 ? 'rgba(251,191,36,' : 'rgba(56,189,248,';
  if (tool) { const cs = c / ELEV_SUB; for (const k in F) { const v = F[k]; if (!v) continue; const [x, y] = k.split(',').map(Number); g.fillStyle = col(v) + Math.min(.42, .14 + .05 * Math.abs(v)) + ')'; g.fillRect(m.offX + x * cs, m.offY + y * cs, cs, cs); } }
  const hAt = (x, y) => num(E[CK(x, y)]); g.lineWidth = Math.max(1.5, c / 30);
  for (const k in E) { const h = E[k]; if (!h) continue; const [x, y] = k.split(',').map(Number), px = m.offX + x * c, py = m.offY + y * c;
    g.strokeStyle = col(h) + '.8)'; g.setLineDash([Math.max(3, c / 10), Math.max(2, c / 14)]); g.beginPath();
    if (hAt(x, y - 1) !== h) { g.moveTo(px, py); g.lineTo(px + c, py); } if (hAt(x, y + 1) !== h) { g.moveTo(px, py + c); g.lineTo(px + c, py + c); }
    if (hAt(x - 1, y) !== h) { g.moveTo(px, py); g.lineTo(px, py + c); } if (hAt(x + 1, y) !== h) { g.moveTo(px + c, py); g.lineTo(px + c, py + c); } g.stroke(); }
  g.setLineDash([]);
  const done = new Set(); g.font = `800 ${Math.max(10, Math.round(c * .24))}px system-ui`; g.textBaseline = 'top';
  for (const k of Object.keys(E).sort((a, b) => { const [ax, ay] = a.split(',').map(Number), [bx, by] = b.split(',').map(Number); return ay - by || ax - bx; })) {
    const h = E[k]; if (!h || done.has(k)) continue; const [x, y] = k.split(',').map(Number);
    liquidRegion(x, y, (a, b) => hAt(a, b) === h).forEach(([a, b]) => done.add(CK(a, b))); // one label per area of the same height
    const txt = `${h > 0 ? '▲' : '▼'}${Math.abs(h) * ELEV_FT}`, w = g.measureText(txt).width + 8, px = m.offX + x * c + 3, py = m.offY + y * c + 3;
    g.fillStyle = 'rgba(7,9,14,.75)'; g.beginPath(); g.roundRect(px, py, w, Math.max(14, c * .3), 4); g.fill(); g.fillStyle = h > 0 ? '#fcd34d' : '#7dd3fc'; g.fillText(txt, px + 4, py + 2);
  }
}
elevBadge = (orig => function (t) { return IS_PLAYER ? '' : orig(t); })(elevBadge);

// ===== Fire: a brazier and a burning torch, animated, with a size you can change (the light follows the size) =====
OBJECT_TEMPLATES.push(
  { name: 'Brazier', icon: '🔥', color: '#ff8a3d', light: 20, cat: 'Light', fire: 'brazier', fireSize: 1, notes: 'A big fire seen from above (a brazier, a bonfire). Change its size in the Objects tab.' },
  { name: 'Burning Torch', icon: '🔥', color: '#ffb057', light: 15, cat: 'Light', fire: 'torch', fireSize: .8, notes: 'A small fire seen from above (a torch). Change its size in the Objects tab.' });
placeObject = (orig => function (tpl, x, y) { const o = orig(tpl, x, y); if (tpl.fire) { o.fire = tpl.fire; o.fireSize = tpl.fireSize; } return o; })(placeObject);
objectsHTML = (orig => function () { let h = orig(); for (const o of state.objects || []) if (o.fire) h = h.replace(`data-obj="${o.id}"`, `data-obj="${o.id}" data-fire="1"`); return h; })(objectsHTML);
objectsTab = (orig => function () {
  const h = orig(), o = objById(selObj); if (!o || !o.fire) return h;
  const box = `<div class="row"><label class="small">Fire size</label><input type="range" class="grow" min=".4" max="4" step=".1" value="${num(o.fireSize, 1)}" data-firesz="1"><b class="small">${num(o.fireSize, 1).toFixed(1)} sq</b>
    <select data-firekind="1">${[['brazier', 'Brazier'], ['torch', 'Torch']].map(([k, n]) => `<option value="${k}" ${o.fire === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`;
  return h.replace('<div class="row"><button class="sm', box + '<div class="row"><button class="sm');
})(objectsTab);
document.addEventListener('input', e => { const el = e.target; if (!el || !el.dataset || el.dataset.firesz == null) return; const o = objById(selObj); if (o) { o.fireSize = +el.value; fxKick(); } });
document.addEventListener('change', e => {
  const el = e.target; if (!el || !el.dataset) return; const o = objById(selObj); if (!o) return;
  if (el.dataset.firesz != null) mutate(() => { o.fireSize = +el.value; o.light = Math.max(5, Math.round((o.fire === 'torch' ? 15 : 20) * o.fireSize / 5) * 5); syncObjLight(o); });
  if (el.dataset.firekind != null) mutate(() => { o.fire = el.value; o.name = el.value === 'torch' ? 'Burning Torch' : 'Brazier'; });
});
const fireObjs = () => (state.objects || []).filter(o => o.fire && !(IS_PLAYER && o.hidden));
fxNeedsLoop = (orig => function () { return orig() || (!state.fxOff && fireObjs().length > 0); })(fxNeedsLoop);
drawZones = (orig => function (ctx, gs, now) { orig(ctx, gs, now); for (const o of fireObjs()) drawFire(ctx, o, gs, now); })(drawZones);
function drawFire(ctx, o, gs, now) { // a fire seen from above: a white-hot heart, flickering tongues licking outward, embers drifting off
  const p = fxPx({ x: o.x + .5, y: o.y + .5 }), torch = o.fire === 'torch', R = gs * num(o.fireSize, 1) * (torch ? .42 : .5), t = (state.fxOff ? 4000 : now) / 1000, sd = ((String(o.id).charCodeAt(0) || 7) * 7.31) % 6.28;
  const cx = p.x + Math.sin(t * 1.7 + sd) * R * .04, cy = p.y + Math.cos(t * 1.3 + sd) * R * .04; // the heart wanders a little
  const fl = .9 + Math.sin(t * 8.3 + sd) * .05 + Math.sin(t * 13.1 + sd * 2) * .04;
  ctx.save();
  // light on the floor around it
  const glow = ctx.createRadialGradient(cx, cy, R * .2, cx, cy, R * 3.2 * fl);
  glow.addColorStop(0, 'rgba(255,160,60,.38)'); glow.addColorStop(.35, 'rgba(255,110,30,.16)'); glow.addColorStop(1, 'rgba(255,80,20,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, R * 3.2 * fl, 0, Math.PI * 2); ctx.fill();
  // scorched ground and a dark rim of ash under the flames
  const ash = ctx.createRadialGradient(cx, cy, R * .5, cx, cy, R * 1.25); ash.addColorStop(0, 'rgba(20,8,4,.55)'); ash.addColorStop(1, 'rgba(20,8,4,0)');
  ctx.fillStyle = ash; ctx.beginPath(); ctx.arc(cx, cy, R * 1.25, 0, Math.PI * 2); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  // flame layers: each a ring whose edge licks outward and flickers (outer red → orange → yellow → white heart)
  const layers = [[1.0, 'rgba(200,40,10,0)', 'rgba(230,70,15,.55)', 1.0], [.78, 'rgba(255,110,25,0)', 'rgba(255,130,30,.6)', 1.35], [.55, 'rgba(255,190,60,0)', 'rgba(255,200,70,.7)', 1.8], [.3, 'rgba(255,250,220,0)', 'rgba(255,250,220,.85)', 2.4]];
  ctx.filter = `blur(${Math.max(.6, R * .035).toFixed(1)}px)`; // softened edges
  layers.forEach(([sc, edge, mid, sp], li) => {
    const n = 54, rr = th => { const a = th + li * .9 + sd;
      const s1 = .5 + .5 * Math.sin(7 * a + t * 3.1 * sp), s2 = .5 + .5 * Math.sin(11 * a - t * 4.3 * sp + 1.7), s3 = .5 + .5 * Math.sin(4 * a + t * 2.2 * sp + 3.1);
      const lick = s1 * s1 * .17 + s2 * s2 * .12 + s3 * .1 + Math.sin(17 * a + t * 7.9 * sp) * .025;
      return R * sc * fl * (.78 + lick); };
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * sc * 1.35); g.addColorStop(0, mid); g.addColorStop(.6, mid); g.addColorStop(1, edge);
    ctx.fillStyle = g; ctx.beginPath();
    for (let i = 0; i <= n; i++) { const th = i / n * Math.PI * 2, r = rr(th), x = cx + Math.cos(th) * r, y = cy + Math.sin(th) * r; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.closePath(); ctx.fill();
  });
  // a ring of flame tongues pointing outward, slowly swirling, each flickering in length
  const NT = torch ? 9 : 14;
  for (let i = 0; i < NT; i++) {
    const ang = i / NT * Math.PI * 2 + t * .35 + sd + Math.sin(t * 1.1 + i) * .12, fk = .55 + .45 * (.5 + .5 * Math.sin(t * (6 + i % 4) + i * 1.9 + sd)) * (.7 + .3 * Math.sin(t * 11.3 + i * 3.1));
    const r0 = R * .2, r1 = R * (.62 + .5 * fk), w = R * (.2 + .06 * Math.sin(i * 2.7)), ca = Math.cos(ang), sa = Math.sin(ang), nx = -sa, ny = ca;
    const bend = Math.sin(t * 4.1 + i * 1.3) * R * .12, tx = cx + ca * r1 + nx * bend, ty = cy + sa * r1 + ny * bend;
    const g = ctx.createLinearGradient(cx + ca * r0, cy + sa * r0, tx, ty);
    g.addColorStop(0, 'rgba(255,235,160,.5)'); g.addColorStop(.45, 'rgba(255,140,35,.45)'); g.addColorStop(1, 'rgba(210,45,10,0)');
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(cx + ca * r0 + nx * w, cy + sa * r0 + ny * w);
    ctx.quadraticCurveTo(cx + ca * (r0 + r1) * .5 + nx * (w * .9 + bend * .5), cy + sa * (r0 + r1) * .5 + ny * (w * .9 + bend * .5), tx, ty);
    ctx.quadraticCurveTo(cx + ca * (r0 + r1) * .5 - nx * (w * .9 - bend * .5), cy + sa * (r0 + r1) * .5 - ny * (w * .9 - bend * .5), cx + ca * r0 - nx * w, cy + sa * r0 - ny * w);
    ctx.closePath(); ctx.fill();
  }
  ctx.filter = 'none';
  // a few bright tongues that flare out and die back
  for (let k = 0; k < (torch ? 4 : 7); k++) {
    const life = ((t * (.9 + (k % 3) * .25)) + k * .29 + sd) % 1, ang = k * 2.39 + sd + Math.floor(t * (.9 + (k % 3) * .25) + k * .29 + sd) * 1.3;
    const len = R * (.55 + life * .6), w = R * .2 * (1 - life), a = (1 - life) * .4;
    const x0 = cx + Math.cos(ang) * R * .3, y0 = cy + Math.sin(ang) * R * .3, x1 = cx + Math.cos(ang) * len, y1 = cy + Math.sin(ang) * len;
    const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, `rgba(255,220,120,${a})`); g.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.strokeStyle = g; ctx.lineWidth = Math.max(1, w); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
  // embers drifting outward and fading
  for (let k = 0; k < (torch ? 8 : 16); k++) {
    const sp = .35 + (k % 5) * .08, life = (t * sp + k * .173 + sd) % 1, ang = k * 2.17 + Math.floor(t * sp + k * .173 + sd) * 1.9 + Math.sin(t + k) * .3;
    const d = R * (.4 + life * 2.4), x = cx + Math.cos(ang) * d, y = cy + Math.sin(ang) * d;
    ctx.fillStyle = `rgba(255,${150 + (k % 4) * 25},60,${(1 - life) * .9})`; ctx.beginPath(); ctx.arc(x, y, Math.max(.8, R * .045 * (1 - life * .6)), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}


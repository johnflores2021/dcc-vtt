/* ---------- v.0045: sync the app's grid to the grid painted on a battle map ---------- */
// On load: the file name first ("Crypt_30x20.jpg" = 30 columns × 20 rows), otherwise the grid lines are found in the image
// (edge strength along each column and row → autocorrelation for the square size → comb fit for the offset).
// Map tab: Detect again, or align by hand (click a square's corner, then the far corner N squares away).
const gridAuto = () => !state || state.gridAuto !== false;
function gridFromName(name, w, h) {
  const m = String(name || '').match(/(?:^|[^\d])(\d{1,3})\s*[x×X]\s*(\d{1,3})(?:[^\d]|$)/); if (!m) return null;
  const cols = +m[1], rows = +m[2]; if (cols < 2 || rows < 2 || cols > 200 || rows > 200) return null;
  const cw = w / cols, ch = h / rows; if (Math.abs(cw - ch) / Math.max(cw, ch) > .05 || cw < 10) return null;
  return { cell: +((cw + ch) / 2).toFixed(2), offX: 0, offY: 0, cols, rows, how: 'the file name' };
}
function gridProfiles(img) { // per column / row: how far the average brightness sits from its neighbours (grid lines run the whole height, texture averages out)
  const W0 = img.naturalWidth, H0 = img.naturalHeight; if (!W0 || !H0) return null;
  const s = Math.min(1, 1800 / Math.max(W0, H0)), W = Math.round(W0 * s), H = Math.round(H0 * s);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, W, H);
  let d; try { d = g.getImageData(0, 0, W, H).data; } catch (e) { return null; }
  const cm = new Float32Array(W), rm = new Float32Array(H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, v = d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114; cm[x] += v / H; rm[y] += v / W; }
  const hp = P => { const n = P.length, out = new Float32Array(n), pre = new Float64Array(n + 1), r = 4; for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + P[i];
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - r), b = Math.min(n, i + r + 1); out[i] = Math.abs(P[i] - (pre[b] - pre[a] - P[i]) / (b - a - 1)); }
    const sorted = Array.from(out).sort((a, b) => a - b), med = sorted[Math.floor(n / 2)]; for (let i = 0; i < n; i++) out[i] = Math.max(0, out[i] - med * 1.5); return out; };
  return { X: hp(cm), Y: hp(rm), s, W0, H0, W, H };
}
function gridFromImage(img) {
  const pr = gridProfiles(img); if (!pr) return null; const { X, Y, s, W0, H0, W, H } = pr;
  const at = (P, x) => { const i = Math.floor(x), f = x - i; return (P[i] || 0) * (1 - f) + (P[i + 1] || 0) * f; };
  const ac = (P, lag) => { let a = 0, b = 0; for (let i = 0; i + lag < P.length - 1; i++) { a += P[i] * at(P, i + lag); b += P[i] * P[i]; } return b ? a / b : 0; };
  const minL = Math.max(8, 16 * s), maxL = Math.min(Math.min(W, H) / 3, 400 * s); if (maxL <= minL) return null;
  const lags = [], sc = []; for (let lag = minL; lag <= maxL; lag += .25) { lags.push(lag); sc.push((ac(X, lag) + ac(Y, lag)) / 2); }
  let bi = 0; sc.forEach((v, i) => { if (v > sc[bi]) bi = i; });
  const med = sc.slice().sort((a, b) => a - b)[Math.floor(sc.length / 2)], conf = sc[bi] - med;
  if (sc[bi] < .3 || conf < .2) return null; // no clear repeating lines
  for (let k = 6; k >= 2; k--) { // the true square size, not a multiple of it
    const tgt = lags[bi] / k; let f = -1; lags.forEach((L, i) => { if (Math.abs(L - tgt) <= 1.5 && (f < 0 || sc[i] > sc[f])) f = i; });
    if (f >= 0 && sc[f] > sc[bi] * .6) { bi = f; break; } }
  const comb = (Q, p) => { let bp = 0, bs = -1; for (let ph = 0; ph < p; ph += .25) { let t = 0, n = 0; for (let x = ph; x < Q.length - 1; x += p) { t += at(Q, x); n++; } t /= Math.max(1, n); if (t > bs) { bs = t; bp = ph; } } return [bs, bp]; };
  let P = lags[bi], bestFit = -1; // fine-tune: the size whose lines stay on the painted lines all the way across
  for (let p = lags[bi] - 1; p <= lags[bi] + 1.001; p += .05) { const f = comb(X, p)[0] + comb(Y, p)[0]; if (f > bestFit) { bestFit = f; P = p; } }
  let phX = comb(X, P)[1], phY = comb(Y, P)[1];
  const parity = (Q, ph) => { let e = 0, o = 0, ne = 0, no = 0, k = 0; for (let x = ph; x < Q.length - 1; x += P, k++) { if (k % 2) { o += at(Q, x); no++; } else { e += at(Q, x); ne++; } } return [e / Math.max(1, ne), o / Math.max(1, no)]; };
  const [xe, xo] = parity(X, phX), [ye, yo] = parity(Y, phY);
  if (Math.min(xe, xo) < .6 * Math.max(xe, xo) && Math.min(ye, yo) < .6 * Math.max(ye, yo)) { // strong grid lines with fainter tile seams between them: the strong set is the grid
    if (xo > xe) phX += P; if (yo > ye) phY += P; P *= 2; }
  const cell = P / s, offX = (phX / s) % cell, offY = (phY / s) % cell;
  return { cell: +cell.toFixed(2), offX: +offX.toFixed(1), offY: +offY.toFixed(1), cols: Math.floor((W0 - offX) / cell), rows: Math.floor((H0 - offY) / cell), how: 'the lines in the image', conf: +conf.toFixed(2) };
}
function applyGrid(gr, quiet) {
  if (!gr) return false;
  mutate(() => { Object.assign(state.map, { cell: gr.cell, offX: gr.offX, offY: gr.offY }); log(`📐 Grid synced to the map from ${gr.how}: ${gr.cell} px squares, offset ${gr.offX}/${gr.offY} (${gr.cols}×${gr.rows}).`); });
  if (!quiet) toast(`Grid synced from ${gr.how}: ${gr.cols}×${gr.rows} squares of ${Math.round(gr.cell)} px.${gr.how === 'the lines in the image' ? ' Check it lines up: floor tiles can look like a grid. If not, Undo or use ✛ Align by hand (Map tab).' : ''}`);
  return true;
}
function syncGridFor(img, name, quiet) {
  const gr = gridFromName(name, img.naturalWidth, img.naturalHeight) || gridFromImage(img);
  if (!gr) { if (!quiet) toast("Couldn't find a grid in this map. Use ✛ Align by hand in the Map tab."); return false; }
  return applyGrid(gr, quiet);
}
let lastMapName = '';
loadMapFile = (orig => function (file) { lastMapName = file ? file.name : ''; return orig(file); })(loadMapFile);
function mapLoadedHook(img) { if (gridAuto() && !IS_PLAYER) setTimeout(() => syncGridFor(img, lastMapName), 30); }

// Align by hand: two clicks with a live preview of the squares
const gridAlignUI = { n: 1 };
function gridAlignClick(e) {
  if (!boardMode || boardMode.kind !== 'gridAlign') return false;
  const b = toBoard(e);
  if (!boardMode.a) { boardMode.a = { x: b.x, y: b.y }; setBanner(); renderBoard(); return true; }
  const a = boardMode.a, n = Math.max(1, num(gridAlignUI.n, 1)), cell = (Math.abs(b.x - a.x) + Math.abs(b.y - a.y)) / 2 / n;
  if (cell < 8) { toast('Those corners are too close. Click the far corner of the last square.'); return true; }
  const x0 = Math.min(a.x, b.x), y0 = Math.min(a.y, b.y), W = boardW(), H = boardH();
  boardMode = null; setBanner();
  applyGrid({ cell: +cell.toFixed(2), offX: +(((x0 % cell) + cell) % cell).toFixed(1), offY: +(((y0 % cell) + cell) % cell).toFixed(1), cols: Math.floor(W / cell), rows: Math.floor(H / cell), how: 'your two clicks' });
  renderSide(); return true;
}
const wrapEl = $('#wrap');
if (wrapEl) {
  wrapEl.addEventListener('pointerdown', e => { if (!IS_PLAYER && e.button === 0 && boardMode && boardMode.kind === 'gridAlign' && !e.target.closest('#maptools,#phaseBar,#pbChips')) { e.stopImmediatePropagation(); e.preventDefault(); gridAlignClick(e); } }, true);
  wrapEl.addEventListener('pointermove', e => { if (boardMode && boardMode.kind === 'gridAlign') { const b = toBoard(e); boardMode.gh = { x: b.x, y: b.y }; cancelAnimationFrame(gridAlignUI.raf); gridAlignUI.raf = requestAnimationFrame(() => renderBoard()); } }, true);
}
geomSVG = (orig => function () {
  let g = orig(); const bm = boardMode; if (!bm || bm.kind !== 'gridAlign' || IS_PLAYER) return g;
  const P = bm.a, H = bm.gh, dot = p => `<circle cx="${p.x}" cy="${p.y}" r="6" fill="#22d3ee" stroke="#0b0a14" stroke-width="2"/>`;
  if (H && !P) g += `<line x1="${H.x - 14}" y1="${H.y}" x2="${H.x + 14}" y2="${H.y}" stroke="#22d3ee" stroke-width="2"/><line x1="${H.x}" y1="${H.y - 14}" x2="${H.x}" y2="${H.y + 14}" stroke="#22d3ee" stroke-width="2"/>`;
  if (P && H) { const n = Math.max(1, num(gridAlignUI.n, 1)), x0 = Math.min(P.x, H.x), y0 = Math.min(P.y, H.y), w = Math.abs(H.x - P.x), h = Math.abs(H.y - P.y);
    g += `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="rgba(34,211,238,.08)" stroke="#22d3ee" stroke-width="2"/>`;
    for (let i = 1; i < n; i++) g += `<line x1="${x0 + w * i / n}" y1="${y0}" x2="${x0 + w * i / n}" y2="${y0 + h}" stroke="#22d3ee" stroke-dasharray="4 4"/><line x1="${x0}" y1="${y0 + h * i / n}" x2="${x0 + w}" y2="${y0 + h * i / n}" stroke="#22d3ee" stroke-dasharray="4 4"/>`;
    g += `<text x="${x0 + w / 2}" y="${y0 - 8}" fill="#a5f3fc" font-size="14" font-weight="800" text-anchor="middle" font-family="system-ui">${n}×${n} → ${((w + h) / 2 / n).toFixed(1)} px squares</text>`; }
  if (P) g += dot(P); return g;
})(geomSVG);
setBanner = (orig => function () {
  orig(); const b = $('#modeBanner');
  if (b && boardMode && boardMode.kind === 'gridAlign') { b.style.display = 'block'; b.textContent = boardMode.a ? `Now click the opposite corner of the square ${gridAlignUI.n > 1 ? gridAlignUI.n + ' squares across and down' : ''} (zoom in for accuracy). Esc to cancel.` : `Align grid: click the exact corner where two grid lines cross on the map. Esc to cancel.`; }
})(setBanner);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && boardMode && boardMode.kind === 'gridAlign') { boardMode = null; setBanner(); renderBoard(); } });
mapTab = (orig => function () {
  const h = orig();
  const box = `<div class="sec gridSync"><h3>📐 Sync the grid to the map</h3>
    <div class="row"><button class="sm pri" data-act="gridDetect" ${mapImage ? '' : 'disabled'}>🔍 Detect grid</button>
      <button class="sm" data-act="gridAlign" ${mapImage ? '' : 'disabled'}>✛ Align by hand</button>
      <select class="sm" data-gridn="1" title="How many squares your two clicks span">${[1, 2, 3, 4, 5, 8, 10].map(n => `<option value="${n}" ${num(gridAlignUI.n, 1) === n ? 'selected' : ''}>${n}×${n} square${n > 1 ? 's' : ''}</option>`).join('')}</select></div>
    <div class="row"><label class="small"><input type="checkbox" data-gridauto="1" ${gridAuto() ? 'checked' : ''}> Sync automatically when I load a map image</label></div>
    <div class="muted small">Detection reads a size in the file name first (e.g. "Crypt_30x20.jpg"), then looks for the painted grid lines. For gridless maps or a poor match, align by hand over several squares for the best accuracy. Fine-tune with the numbers below.</div></div>`;
  return h.replace('<div class="sec"><h3>Grid (', box + '<div class="sec"><h3>Grid (');
})(mapTab);
document.addEventListener('change', e => {
  const el = e.target; if (!el || !el.dataset) return;
  if (el.dataset.gridn != null) { gridAlignUI.n = num(el.value, 1); setBanner(); renderBoard(); }
  if (el.dataset.gridauto != null) mutate(() => { state.gridAuto = el.checked; });
});
function gridAct(name) {
  if (name === 'gridDetect') { if (!mapImage) return true; const img = new Image(); img.onload = () => { const gr = gridFromImage(img) || gridFromName(lastMapName, img.naturalWidth, img.naturalHeight); if (gr) { applyGrid(gr); renderSide(); } else toast("Couldn't find a grid in this map. Try ✛ Align by hand."); }; img.src = mapImage; return true; }
  if (name === 'gridAlign') { if (!mapImage) return true; boardMode = { kind: 'gridAlign' }; setBanner(); renderBoard(); return true; }
  return false;
}


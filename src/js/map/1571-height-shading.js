/* ---------- v.0450 (GM request): raised and sunken floor you can see ----------
   The map is flat, straight-overhead art, so height is shown the way top-down games fake depth (the GM picked style B from a
   sample): light comes from the top-left, so
   • a raised square is a touch brighter (+6% a step) and throws a soft shadow down-right onto lower floor;
   • a sunken square is darker (−14% a step) and the rim's shadow falls into it along its top and left edges;
   • on the low side (bottom/right) of every drop a dark band hangs off the edge, like the side of the step seen a little from
     above, thicker for a bigger drop; the top/left edges of a step get a faint light line.
   It reads the same heights the rules use (the Height brush, state.fog.elev), draws on every screen just above the map picture
   (under props, tokens and the fog, so players only see it where the fog lets them), and only redraws when the heights or the
   map change. The GM's height numbers (renderElevMarks) still show in Edit. */
let heightSig = '';
function renderHeightShade() {
  const board = $('#board'); if (!board) return;
  let cv = $('#heightLayer');
  const m = state.map, e = (state.fog && state.fog.elev) || {}, keys = Object.keys(e).filter(k => num(e[k]));
  if (!keys.length) { if (cv) cv.style.display = 'none'; heightSig = ''; return; }
  if (!cv) { cv = document.createElement('canvas'); cv.id = 'heightLayer'; }
  const pr = $('#props'); if (pr && pr.previousSibling !== cv) pr.before(cv);
  const W = boardW(), H = boardH(), c = m.cell, { cols, rows } = gridDims();
  const sig = JSON.stringify([keys.map(k => k + ':' + e[k]).sort(), c, m.offX, m.offY, W, H]); cv.style.display = '';
  if (sig === heightSig && cv.width === W) return; heightSig = sig;
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const g = cv.getContext('2d'); g.clearRect(0, 0, W, H);
  const h = (x, y) => x < 0 || y < 0 || x >= cols || y >= rows ? 0 : num(e[CK(x, y)]), X = x => m.offX + x * c, Y = y => m.offY + y * c;
  const lv = new Set(keys.map(k => num(e[k]))), hi = Math.max(0, ...lv), lo = Math.min(0, ...lv);
  const off = document.createElement('canvas'); off.width = W; off.height = H; const o = off.getContext('2d');
  const fill = (ctx, test) => { ctx.beginPath(); for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (test(h(x, y))) ctx.rect(X(x), Y(y), c, c); ctx.fill(); };
  // brightness by height
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const v = h(x, y); if (!v) continue;
    g.fillStyle = v > 0 ? `rgba(255,248,235,${Math.min(.3, .06 * v)})` : `rgba(0,0,0,${Math.min(.7, .14 * -v)})`; g.fillRect(X(x), Y(y), c, c); }
  // a shadow cast by the higher ground at each step: the higher area, blurred and nudged down-right, only on lower ground
  const shadow = (higher, d, a) => {
    o.clearRect(0, 0, W, H); o.save(); o.filter = `blur(${Math.max(2, c * .08).toFixed(1)}px)`; o.fillStyle = `rgba(0,0,0,${a})`; o.translate(d, d); fill(o, higher); o.restore();
    o.save(); o.globalCompositeOperation = 'destination-out'; o.fillStyle = '#000'; fill(o, higher); o.restore();
    g.drawImage(off, 0, 0);
  };
  for (let L = 1; L <= hi; L++) shadow(v => v >= L, c * .22, .45);
  for (let L = -1; L >= lo; L--) shadow(v => v > L, c * .3, .5); // the rim around a pit throws its shadow into it
  // step faces (bottom/right of a drop) and light top edges (top/left)
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const v = h(x, y);
    for (const [dx, dy, side] of [[0, 1, 'b'], [1, 0, 'r'], [0, -1, 't'], [-1, 0, 'l']]) {
      const n = h(x + dx, y + dy); if (v <= n) continue; const px = X(x), py = Y(y);
      if (side === 'b' || side === 'r') { const fw = Math.min(c * .45, c * .13 * (v - n));
        g.fillStyle = 'rgba(40,36,32,.66)'; if (side === 'b') g.fillRect(px, py + c, c, fw); else g.fillRect(px + c, py, fw, c); }
      g.strokeStyle = side === 'b' || side === 'r' ? 'rgba(255,245,225,.28)' : 'rgba(255,245,225,.42)'; g.lineWidth = side === 'b' || side === 'r' ? 2 : 3;
      g.beginPath(); if (side === 't') { g.moveTo(px, py); g.lineTo(px + c, py); } else if (side === 'l') { g.moveTo(px, py); g.lineTo(px, py + c); }
      else if (side === 'b') { g.moveTo(px, py + c); g.lineTo(px + c, py + c); } else { g.moveTo(px + c, py); g.lineTo(px + c, py + c); } g.stroke();
    }
  }
}
renderBoard = (orig => function (...a) { const r = orig(...a); try { renderHeightShade(); } catch (x) { console.warn('height shading', x); } return r; })(renderBoard);
document.head.insertAdjacentHTML('beforeend', `<style>#heightLayer{position:absolute;left:0;top:0;pointer-events:none}</style>`);

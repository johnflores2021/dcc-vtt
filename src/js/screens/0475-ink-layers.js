/* ---------- v.0473 (GM request: buttery smooth): a board drawing layer only exists while something is drawn on it ----------
   The board has a stack of full-size drawing layers (effects under and over the tokens, blood, the move area, the ghost map,
   wall edges). Most of the time most of them are empty, but the browser still has to hand every one of them to the graphics
   card on each change, which was the biggest single cost on every screen (GM, TV and decks). Now each of these layers
   notices when it is wiped clean (cleared whole) and takes itself out of the page until something is drawn on it again;
   any drawing call puts it straight back. It only hides a layer that was wiped and not drawn on since, so nothing that was
   drawn can go missing. Look only: the drawings and the rules are unchanged. */
const INK_IDS = new Set(['fxUnder', 'fxOver', 'bloodLayer', 'bloodSpray', 'moveLayer', 'ghostMap', 'wallEdges']);
const INK_DRAW = ['fill', 'stroke', 'fillRect', 'strokeRect', 'drawImage', 'putImageData', 'fillText', 'strokeText'];
function inkTrack(cv) {
  if (!cv || cv._inkT || !INK_IDS.has(cv.id)) return;
  const g = cv.getContext('2d'); if (!g) return;
  cv._inkT = true; cv._ink = true;
  const show = () => { if (!cv._ink) { cv._ink = true; cv.classList.remove('inkEmpty'); } };
  for (const m of INK_DRAW) { const f = g[m]; if (typeof f === 'function') g[m] = function () { show(); return f.apply(g, arguments); }; }
  const clear = g.clearRect;
  g.clearRect = function (x, y, w, h) {
    const r = clear.apply(g, arguments);
    try { // wiped whole? (corners of the cleared box, through the current transform, cover the canvas)
      const t = g.getTransform(), x0 = t.a * x + t.c * y + t.e, y0 = t.b * x + t.d * y + t.f, x1 = t.a * (x + w) + t.c * (y + h) + t.e, y1 = t.b * (x + w) + t.d * (y + h) + t.f;
      if (Math.min(x0, x1) <= 0 && Math.min(y0, y1) <= 0 && Math.max(x0, x1) >= cv.width && Math.max(y0, y1) >= cv.height) {
        cv._ink = false;
        requestAnimationFrame(() => { if (!cv._ink) cv.classList.add('inkEmpty'); }); // drawn on again this frame? then it stays
      }
    } catch (e) {}
    return r;
  };
}
new MutationObserver(recs => { for (const r of recs) r.addedNodes.forEach(n => { if (n.nodeName === 'CANVAS') inkTrack(n); }); })
  .observe(document.documentElement, { childList: true, subtree: true });
document.querySelectorAll('canvas').forEach(inkTrack);
document.head.insertAdjacentHTML('beforeend', '<style>canvas.inkEmpty { display: none !important }</style>');

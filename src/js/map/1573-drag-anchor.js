/* ---------- v.0464 (GM request: while a crawler is being dragged, its token and its light should stay where they were) ----------
   Dragging a token now moves a see-through marker copy of it; the real token, and any light it carries (a lit torch, the Torch
   orb), stay on the starting square until the marker is dropped and the move is accepted. Then the token moves there. This
   matches what the TV and the fog already did (no peeking, 0770): nothing about the crawler changes until the drop. */
function dragHeld() { let dg = null; try { dg = drag; } catch (e) {} return dg && dg.id && dg.moved && dg.start ? dg : null; }
function atDragStart(fn) { // run fn with the dragged token (and party followers) back on their starting squares
  const dg = dragHeld(); if (!dg) return fn();
  const t = tok(dg.id); if (!t) return fn();
  const hold = [[t, t.x, t.y]]; t.x = dg.start.x; t.y = dg.start.y;
  (dg.party || []).forEach(p => { const o = tok(p.id); if (o) { hold.push([o, o.x, o.y]); o.x = dg.start.x + p.ox; o.y = dg.start.y + p.oy; } });
  try { return fn(); } finally { hold.forEach(([o, x, y]) => { o.x = x; o.y = y; }); }
}
// a carried light stays with the token on its starting square
carriedLights = (orig => function () { return atDragStart(() => orig.apply(this, arguments)); })(carriedLights);
// the token is drawn on its starting square; a faded marker copy follows the pointer
renderBoard = (orig => function () {
  const dg = dragHeld(), t = dg && tok(dg.id);
  const out = t ? atDragStart(() => orig.apply(this, arguments)) : orig.apply(this, arguments);
  if (!t) return out;
  try { renderMoveLayers(); } catch (e) {} // the path and its cost still follow the marker (it was drawn above with the token held back)
  try {
    const c = state.map.cell, dx = (t.x - dg.start.x) * c, dy = (t.y - dg.start.y) * c;
    const ids = [t.id, ...(dg.party || []).map(p => p.id)];
    for (const id of ids) {
      const el = document.querySelector(`#tokens [data-id="${CSS.escape(id)}"]`); if (!el) continue;
      const g = el.cloneNode(true); g.classList.add('dragMarker'); g.removeAttribute('data-id'); g.style.translate = `${dx}px ${dy}px`;
      el.after(g);
    }
  } catch (e) { console.warn('drag marker', e); }
  return out;
})(renderBoard);
document.head.insertAdjacentHTML('beforeend', `<style>
  #tokens .dragMarker { opacity: .55; pointer-events: none; filter: saturate(.7) drop-shadow(0 0 6px rgba(56,189,248,.7)); z-index: 50 }
</style>`);

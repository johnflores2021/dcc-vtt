/* ---------- v.0426 (GM request): live doors on 🎲 generated maps ----------
   The old doors were painted into the map picture, so an opened door still looked shut (only the little marker changed),
   and their angled art clashed with the flat top-down walls. Now the generator leaves doorways empty in the picture and
   this layer draws each door on top, from the GM's flat door sheet (tools/cut_doors.py), showing what the door is doing:
   closed, open (swung on its hinge), smashed (1449-smashed-doors), or barricaded (1447-barricades). It reads the same door
   state every screen already gets, so the GM screen, the TV, decks and online rooms all show the same door.
   It sits under the fog and token layers, and players only see doors in squares their crawlers have explored or can see,
   the same rule as the door markers. Each door keeps one of the sheet's five styles (picked from its position, so it
   never changes). The art's little wall stubs line up with the doorway's two corners. Library maps are left alone: the
   layer only draws on the picture the generator made (checked by the picture's length).
   The door markers stay as the click target, but over door art they go see-through so the door itself is what you see. */
function genDoorArt() {
  const g = state.map && state.map.gen; if (!g || !g.doorArt || !g.doorArt.geom) return null;
  if (g.sig && typeof mapImage === 'string' && mapImage.length !== g.sig) return null; // a different picture is on the board now
  return g.doorArt;
}
function genDoorsHTML() {
  const A = genDoorArt(); if (!A) return '';
  const m = state.map, c = m.cell, G = A.geom, Wi = c / Math.max(.1, G.outer1 - G.outer0), url = f => `assets/tiles/${A.dir}/${f}`;
  let vis = null;
  if (IS_PLAYER && state.fog && state.fog.on) { vis = new Set(state.fog.explored || []); try { litCells().forEach(k => vis.add(k)); } catch (e) {} }
  return (state.walls || []).map(w => {
    if (!isDoorW(w) || (vis && !doorCells(w).some(k => vis.has(k)))) return '';
    let ax = num(w[0]), ay = num(w[1]), bx = num(w[2]), by = num(w[3]);
    if (bx < ax || by < ay) [ax, ay, bx, by] = [bx, by, ax, ay]; // always left-to-right or top-to-bottom
    const info = (typeof dInfoPeek === 'function' ? dInfoPeek(w) : {}) || {}, ki = { plank: 0, banded: 1, double: 2, iron: 3, rough: 4 }[info.kind]; // v.0431: the art shows the door's kind (sheet row order)
    const pick = (list) => list[ki != null && ki < list.length ? ki : Math.abs(Math.round(ax * 7 + ay * 13)) % list.length];
    const f = info.barricade && A.barricade ? A.barricade : info.broken ? pick(A.broken) : w[4] === 'open' ? pick(A.open) : pick(A.closed);
    const ang = Math.round(Math.atan2(by - ay, bx - ax) * 180 / Math.PI), ox = G.outer0 * Wi, oy = G.y * Wi;
    return `<img class="genDoor" src="${url(f)}" alt="" draggable="false" style="left:${m.offX + ax * c - ox}px;top:${m.offY + ay * c - oy}px;width:${Wi}px;height:${Wi}px;transform-origin:${ox}px ${oy}px;transform:rotate(${ang}deg)${w[4] === 'open' && !info.broken && !info.barricade && info.swing === -1 ? ' scaleY(-1)' : ''}">`; // v.0436: an open door lies on the side it swung to
  }).join('');
}
document.head.insertAdjacentHTML('beforeend', `<style>
  #genDoors{position:absolute;inset:0;pointer-events:none}
  #genDoors .genDoor{position:absolute;pointer-events:none;user-select:none}
  /* v.0441 (GM request): the door icon floats over the door art again (it's how you know it's something to tap), with no box
     behind it; it bobs gently. A smashed door isn't interactive any more, so its icon goes (1449 marks it .smashed). */
  .doorMk.onArt{background:transparent;border-color:transparent;box-shadow:none;animation:doorMkBob 2.6s ease-in-out infinite}
  .doorMk.onArt > *{opacity:.95}
  .doorMk.onArt:hover{border-color:rgba(251,191,36,.8);background:rgba(13,17,26,.35)}
  @keyframes doorMkBob{0%,100%{transform:translateY(-14%)}50%{transform:translateY(-30%)}}
  .doorMk.onArt.smashed{display:none}
</style>`);
renderBoard = (orig => function (...a) {
  const r = orig(...a);
  try { let el = $('#genDoors'); if (!el) { el = document.createElement('div'); el.id = 'genDoors'; const pr = $('#props'); pr.parentNode.insertBefore(el, pr.nextSibling); }
    const h = genDoorsHTML(); if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; } } catch (e) {}
  return r;
})(renderBoard);
doorMarksHTML = (orig => function () { const h = orig.apply(this, arguments); return genDoorArt() ? h.replace(/<div class="doorMk/g, '<div class="doorMk onArt') : h; })(doorMarksHTML);

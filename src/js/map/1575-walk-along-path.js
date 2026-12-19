/* ---------- v.0468 (GM request: a dropped token slid straight to its new square, through walls) ----------
   A token that moves more than a step used to glide in a straight line from where it was to where it ended up (a CSS slide
   of left/top), cutting through walls, doors and other tokens. Now it walks the route the rules let it take: the same
   findPath the move uses, played as a quick walk square by square (about 0.11 s a square, 1.4 s at most). Look only: the
   move itself and what it triggers are unchanged. Every token and every screen (GM, TV, decks); not while editing a map,
   for a jump with no walkable route (the old slide), or for very long jumps like a reset (a quick slide). */
const WALK_SQ_MS = 110, WALK_MAX_MS = 1400, WALK_MAX_SQ = 30;
const walkLast = new Map();
function walkAnimate(t, from) {
  const el = document.querySelector(`#tokens [data-id="${CSS.escape(t.id)}"]`); if (!el || !el.animate) return;
  const to = { x: Math.round(t.x), y: Math.round(t.y) };
  let p = null; try { p = findPath(t, from, to); } catch (e) {}
  const path = p && p.path; if (!path || path.length < 3 || path.length > WALK_MAX_SQ) return; // a step, no route or a long jump: the plain slide
  const straight = path.every((q, i) => i === 0 || i === path.length - 1 || Math.abs((q.x - from.x) * (to.y - from.y) - (q.y - from.y) * (to.x - from.x)) < 1e-6);
  if (straight) return; // a straight route looks the same as the slide
  el.getAnimations().forEach(a => { if (a.transitionProperty === 'left' || a.transitionProperty === 'top') a.finish(); });
  const c = state.map.cell, frames = path.map(q => ({ translate: `${(q.x - to.x) * c}px ${(q.y - to.y) * c}px` }));
  el.animate(frames, { duration: Math.min(WALK_MAX_MS, WALK_SQ_MS * (path.length - 1)), easing: 'linear' });
}
renderBoard = (orig => function () {
  const res = orig.apply(this, arguments);
  try {
    let dg = null; try { dg = drag; } catch (e) {}
    const editing = typeof editOn === 'function' && editOn();
    for (const t of state.tokens) {
      if (t.x == null) continue;
      const now = { x: Math.round(t.x), y: Math.round(t.y) }, was = walkLast.get(t.id);
      if (dg && dg.id === t.id) continue; // being dragged: wait for the drop, compare with where it was before
      walkLast.set(t.id, now);
      if (!was || editing || (was.x === now.x && was.y === now.y) || t.dead) continue;
      walkAnimate(t, was);
    }
  } catch (e) { console.warn('walk along path', e); }
  return res;
})(renderBoard);

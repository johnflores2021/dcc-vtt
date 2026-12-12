/* ---------- v.0291 (GM request): traps go off along the path a crawler actually walked ----------
   Before, a trap checked a straight line from where the crawler started to where they stopped: a crawler walking an
   L-shaped corridor could step right over a pit around the corner without setting it off, and a trap in the next room
   could go off because the straight line crossed it through the wall. Now it's the same path the move took (the one the
   Detect Trap check uses). A token Alt-dropped somewhere it has no path to only counts the square it lands on. */
trapPath = (orig => function (a, b) {
  const t = b && b.t;
  if (!t || t.kind !== 'crawler' || state.mode !== 'combat' || (exploringParty() && state.party && state.party.set)) return orig(a, b);
  try {
    const p = findPath({ ...t, x: a.x, y: a.y }, { x: a.x, y: a.y }, { x: b.x, y: b.y });
    if (p && p.path && p.path.length > 1) return p.path.slice(1).map(q => ({ x: q.x, y: q.y }));
    if (!p) return [{ x: b.x, y: b.y }];
  } catch (e) {}
  return orig(a, b);
})(trapPath);

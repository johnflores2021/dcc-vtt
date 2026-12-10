/* ---------- v.0228 (GM request): Detect Trap is rolled along the way, not after the move ----------
   Before, the passive Detect Trap check only ran from the square a crawler stopped on, after the trap had already gone off
   under them. Now a crawler's move is checked square by square along its path: at the first square where a hidden trap is
   within 30 ft and in sight (and lit, unless they see in the dark), they make their one roll for that trap (one roll per
   trap, ever, as before). Success: they stop right there, before reaching it, and "Trap detected" pops up, so the player
   can go around it or walk into it on purpose. Fail: they keep going, and a trap on their path springs as usual.
   Every roll goes into 🙈 Hidden rolls (Traps). Sits under the Action bookkeeping, so a crawler who stops early only pays
   for the squares they actually moved. */
moveRules = (orig => function (t, d, alt) {
  const ok = orig.apply(this, arguments);
  try {
    if (!ok || alt || IS_PLAYER || !t || t.kind !== 'crawler' || t.dead || !inScene(t) || state.mode !== 'combat') return ok;
    if (typeof checksPaused === 'function' && checksPaused()) return ok;
    if (!rankOf(t, 'Detect Trap')) return ok;
    const traps = hiddenTraps().filter(o => !(o.trap.rolled || []).includes(t.id)); if (!traps.length) return ok;
    const from = { x: Math.round(d.start.x), y: Math.round(d.start.y) }, to = { x: Math.round(t.x), y: Math.round(t.y) };
    if (from.x === to.x && from.y === to.y) return ok;
    const p = findPath(t, from, to), path = (p && p.path) || [from, to];
    for (let i = 1; i < path.length; i++) {
      const pos = { ...t, x: path[i].x, y: path[i].y };
      for (const o of traps) {
        if ((o.trap.rolled || []).includes(t.id) || o.trap.detected) continue;
        if (distFt(pos, trapCell(o)) > TRAP_PASSIVE_FT || !canSeeSpot(pos, o)) continue;
        trapFirstRoll(o, t);
        if (typeof trapRollKind !== 'undefined') trapRollKind = 'on the move';
        let r; try { r = trapRoll(pos, o, false); } finally { if (typeof trapRollKind !== 'undefined') trapRollKind = 'passive'; }
        o.trap.detLast = `${t.name}: ${r.total} vs ${r.dc} ${r.ok ? '— spotted' : '— missed'}`;
        if (r.ok) {
          t.x = pos.x; t.y = pos.y;
          trapSpotted(t, o, `Detect Trap ${r.total} vs ${r.dc}, on the move`);
          deckNote(t, `⚠️ You spot ${o.name || 'a trap'} and stop before reaching it.`);
          log(`⚠️ ${t.name} stops: they spotted ${o.name || 'a trap'} on the way.`);
          return ok;
        }
      }
    }
  } catch (e) { console.warn('trap walk check', e); }
  return ok;
})(moveRules);

/* ---------- v.0308 (GM notes) ----------
   1. A miss plays the attack's own animation, just missing: an arrow flies past the target and thuds into the floor, a beam
      or bolt goes wide, a fireball bursts beside them, spit splats on the floor. (It used to be the same generic streak for
      every ranged miss.) Melee whiffs keep their deflected-swing arc; guns, eye lasers and Dirt Clod already had their own.
   2. Mobs that see one of their own attacked join the fight. An unaware Mob with a clear line of sight (120 ft, and light
      to see by, or Darkvision) to the Mob a crawler attacks becomes aware at once: in a fight it joins with a grudge against
      the attacker; out of a fight the fight starts, Mobs first. Hit, miss or kill, it doesn't matter: they saw it. */
const MISS_SAME = ['arrow', 'beam', 'projectile', 'lightning', 'spit', 'burst', 'vortex', 'nova', 'summon', 'teleport'];
spawnVfx = (orig => function (ev) {
  orig.apply(this, arguments);
  try {
    const v = FXI[FXI.length - 1]; if (!v || !ev || v.id !== ev.id || !ev.miss || !MISS_SAME.includes(ev.type)) return;
    const gs = state.map.cell, side = ev.side || 1, vx = v.dx - v.sx, vy = v.dy - v.sy, dist = Math.hypot(vx, vy) || 1;
    if (dist <= gs * 1.45) return; // point blank: the whiff arc reads better
    const ux = vx / dist, uy = vy / dist, off = gs * (v.dstSpan || 1) * .5 * 1.15 + gs * .35, over = gs * .85;
    v.dx = v.dx - uy * side * off + ux * over; v.dy = v.dy + ux * side * off + uy * over; v.isMiss = false; v.missed = true;
  } catch (e) {}
})(spawnVfx);

const WITNESS_FT = 120;
function mobSeesSpot(m, t) {
  if (!m || !t || m.x == null || t.x == null || distFt(m, t) > WITNESS_FT || !losOK(m, t)) return false;
  try { const lv = lightLevelAt(t.x + (t.size || 1) / 2, t.y + (t.size || 1) / 2); if (lv === 'dark' && !seesInDark(m)) return false; } catch (e) {}
  return true;
}
function witnessAttack(c, target) {
  if (IS_PLAYER || !c || !target || target.kind !== 'mob' || state.mode !== 'combat') return;
  if (typeof checksPaused === 'function' && checksPaused()) return;
  /* v.0466 (GM ruling: attacking a Mob openly starts a fight with any unaware Mob that sees it): the Mob that was attacked always
     knows, if it's still standing, even in the dark; the others join if they can see it happen. */
  const saw = state.tokens.filter(m => m.kind === 'mob' && !m.dead && !m.hidden && inScene(m) && (!state.combat.active || m.unaware) && (m === target || mobSeesSpot(m, target)));
  if (!saw.length) return;
  const others = saw.filter(m => m !== target), names = `${(others[0] || saw[0]).name}${others.length > 1 ? ` and ${others.length - 1} more` : ''}`;
  const what = !others.length ? `${target.name} fights back` : `${names} saw ${target.name} attacked`; // v.0466
  if (state.combat.active) {
    saw.forEach(m => { delete m.unaware; delete m.engFresh; delete m.investigate; m.aiGrudge = c.id; m.crewKnows = m.crewKnows || (losOK(c, m) ? 1 : 0); });
    log(`👀 ${what} and ${saw.length === 1 ? 'joins' : 'join'} the fight.`);
    toast(`👀 ${what}.`);
  } else {
    const id = c.id; setTimeout(() => { if (state.combat.active) return; const cc = tok(id); if (!cc) return;
      mutate(() => { noticedFight(cc, saw.map(m => tok(m.id)).filter(Boolean), what); celebrate(others.length ? '👀 SEEN!' : '⚔️ IT FIGHTS BACK', [what, 'Round 1 · Mobs act first'], '#ef4444'); }); }, 0);
  }
}
revealRoll = (orig => function () {
  const r = state.roll, res = orig.apply(this, arguments);
  try { if (res !== false && r && r.revealed && r.kind === 'attack' && !r.witnessed && r.ctx) { r.witnessed = 1; witnessAttack(tok(r.crawlerId), tok(r.ctx.targetId)); } } catch (e) { console.warn('witness', e); }
  return res;
})(revealRoll);

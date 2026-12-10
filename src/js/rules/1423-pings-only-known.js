/* ---------- v.0210 (GM request): the red pings only show Mobs the crawlers know about ----------
   Before, every Mob in the fight that the crawlers couldn't see got a ping the moment combat started, even ones behind a
   closed door nobody had looked through, which made Listen and Peek pointless. A Mob now gets a ping (and its silhouettes)
   only after the crawlers have reason to know it's there, for the rest of the fight:
     • a crawler has seen it (in sight and not hidden by the GM), or 👁 peeked at it;
     • it has declared an Attack on a crawler (or an area that catches one);
     • a crawler has hit it.
   👂 Listening still shows its own blips for the round. Everything resets when combat ends. */
function crewKnowsScan() {
  if (IS_PLAYER) return; // v.0254: in or out of a fight
  const crew = state.tokens.filter(t => t.kind === 'crawler' && !t.dead && inScene(t));
  for (const m of state.tokens) {
    if (m.kind !== 'mob' || m.dead || m.crewKnows || !inScene(m)) continue;
    if (!m.hidden && crew.some(c => losOK(c, m))) { m.crewKnows = 1; continue; }
    if (state.decls.some(d => d.mobId === m.id && !d.resolved && d.atkIdx >= 0 && (tok(d.targetId) || {}).kind === 'crawler')) { m.crewKnows = 1; continue; }
    if (state.decls.some(d => d.mobId === m.id && !d.resolved && d.areaSpec && (() => { try { return affectedBy(d).some(x => (tok(x.id) || {}).kind === 'crawler'); } catch (e) { return false; } })())) m.crewKnows = 1;
  }
}
tidy = (orig => function () {
  const r = orig.apply(this, arguments); if (IS_PLAYER) return r;
  // v.0254: a Mob the crawlers know about stays known after the fight too (a Reset to start or loading a board forgets it)
  try { crewKnowsScan(); } catch (e) {}
  return r;
})(tidy);
applyDamage = (orig => function (t) { const r = orig.apply(this, arguments); try { const rr = state.roll; if (t && t.kind === 'mob' && rr && rr.crawlerId) t.crewKnows = 1; } catch (e) {} return r; })(applyDamage);
playerState = (orig => function () {
  const s = orig.apply(this, arguments); if (!s.ghosts || !s.ghosts.length) return s;
  // ghosts were numbered in token order; keep only the known ones (and their declarations)
  const unseen = state.tokens.filter(m => m.kind === 'mob' && !m.dead && inScene(m) && !m.hidden && !m.unaware && !(s.tokens || []).some(t => t.id === m.id));
  const keep = new Set(); unseen.forEach((m, i) => { if (m.crewKnows) keep.add('gh' + i); });
  s.ghosts = s.ghosts.filter(g => keep.has(g.id)); s.ghostDecls = (s.ghostDecls || []).filter(d => keep.has(d.mobId));
  return s;
})(playerState);

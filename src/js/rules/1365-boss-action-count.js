/* ---------- v.0149 (table ruling): a Boss's or Elite's Actions = the crawlers who entered its room (p. 64, 81) ----------
   Every crawler sits on the battle map, so "entered the room" is read as: the Boss has had line of sight to them at some
   point during this fight (walls and closed doors block it). Crawlers who stay outside never count; once counted, a crawler
   keeps counting even if they go down or die. Outside combat the old count (every crawler) shows as before.
   The Boss's Inspect panel lists who's counted. */
function bossSeenTick(m) { // add every living crawler this Boss / Elite can see right now
  const s = m.roomSeen || (m.roomSeen = []);
  if (m.dead || m.unaware || !inScene(m)) return s;
  for (const t of state.tokens) if (t.kind === 'crawler' && !t.dead && inScene(t) && t.x != null && !s.includes(t.id) && losOK(m, t)) s.push(t.id);
  return s;
}
const bossLike = t => t && t.kind === 'mob' && (t.tier === 'elite' || isBoss(t));
actionsMax = (orig => function (t) {
  if (bossLike(t) && state.combat && state.combat.active) return Math.max(1, bossSeenTick(t).length);
  return orig.apply(this, arguments);
})(actionsMax);
startCombat = (orig => function () { state.tokens.forEach(t => { if (bossLike(t)) delete t.roomSeen; }); return orig.apply(this, arguments); })(startCombat);
tidy = (orig => function () {
  const r = orig.apply(this, arguments); if (IS_PLAYER) return r;
  if (state.combat.active) state.tokens.forEach(t => { if (bossLike(t)) bossSeenTick(t); });
  else state.tokens.forEach(t => { delete t.roomSeen; });
  return r;
})(tidy);
inspectMob = (orig => function (m) {
  const h = orig.apply(this, arguments); if (IS_PLAYER || !bossLike(m) || !state.combat.active) return h;
  const s = bossSeenTick(m).map(id => tok(id)).filter(Boolean);
  return h + `<div class="sec"><h3>👑 Actions this fight: ${Math.max(1, s.length)}</h3><div class="muted small">One per crawler who has entered its room (been in its sight this fight): ${s.length ? s.map(t => esc(t.name) + (t.dead ? ' (dead)' : t.dying != null ? ' (Dying)' : '')).join(', ') : 'nobody yet'}.</div></div>`;
})(inspectMob);

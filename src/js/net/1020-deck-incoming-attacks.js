/* ---------- v.0073: decks get each crawler's incoming attacks from the GM app ----------
   A deck used to work out "what's aimed at me" from the player view, which leaves out mobs nobody can see (fog, darkness)
   and every mob's stats (a swarm's reach). It found nothing, auto-locked the crawler and hid the Evade button.
   Now the GM app sends the list; a mob the players can't see shows as "Something unseen". */
playerState = (orig => function () {
  const s = orig(); s.incoming = {};
  try { for (const c of state.tokens) if (c.kind === 'crawler' && !c.dead) {
    const inc = incomingFor(c); if (!inc.length) continue;
    s.incoming[c.id] = inc.map(({ d, zone }) => { const seen = s.tokens.some(t => t.id === d.mobId);
      return { zone, d: { id: d.id, mobId: seen ? d.mobId : null, attackName: seen ? (d.attackName || ((tok(d.mobId) || {}).attacks || [])[d.atkIdx]?.name || '') : '', atkIdx: d.atkIdx, unseen: !seen } }; });
  } } catch (e) {}
  try { s.lockedIds = state.tokens.filter(c => c.kind === 'crawler' && isLocked(c)).map(c => c.id); } catch (e) {} // the deck can't see sealed Evades, so the GM app says who's locked in
  return s;
})(playerState);
isLocked = (orig => c => IS_PLAYER && c && Array.isArray(state.lockedIds) ? state.lockedIds.includes(c.id) : orig(c))(isLocked);
incomingFor = (orig => function (c) {
  if (IS_PLAYER && state.incoming && c) return (state.incoming[c.id] || []).map(x => ({ zone: x.zone, d: x.d }));
  return orig(c);
})(incomingFor);


/* ---------- v.0073: decks get each crawler's incoming attacks from the GM app ----------
   A deck used to work out "what's aimed at me" from the player view, which leaves out mobs nobody can see (fog, darkness)
   and every mob's stats (a swarm's reach). It found nothing, auto-locked the crawler and hid the Evade button.
   Now the GM app sends the list; a mob the players can't see shows as "Something unseen". */
isLocked = (orig => c => IS_PLAYER && c && Array.isArray(state.lockedIds) ? state.lockedIds.includes(c.id) : orig(c))(isLocked);
incomingFor = (orig => function (c) {
  if (IS_PLAYER && state.incoming && c) return (state.incoming[c.id] || []).map(x => ({ zone: x.zone, d: x.d }));
  return orig(c);
})(incomingFor);


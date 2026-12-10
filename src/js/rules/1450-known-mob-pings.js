/* ---------- v.0254 (GM request): a Mob the crawlers have seen or peeked at stays known ----------
   Once a crawler has seen a Mob (or 👁 peeked at it, or it attacked them, or they hit it), it stays known: whenever no crawler
   can see it, the TV and decks show it as a 🔴 red ping on its square, in a fight or not, and whether or not it has joined the
   fight yet (a 💤 Mob you peeked at behind a door shows up as a ping once the door shuts). Players still get no name or stats.
   ↺ Reset to start and loading a saved board forget what the crawlers knew. */
playerState = (orig => function () {
  const s = orig.apply(this, arguments); if (s.cover && s.cover.on) return s;
  const shown = new Set((s.tokens || []).map(t => t.id)), have = new Set((s.ghosts || []).map(g => `${g.x},${g.y}`)); s.ghosts = s.ghosts || [];
  let n = 0;
  for (const m of state.tokens) {
    if (m.kind !== 'mob' || m.dead || !inScene(m) || m.hidden || !m.crewKnows || shown.has(m.id)) continue;
    if (state.combat.active && !m.unaware) continue; // already a ping (with its silhouettes) from the fight's own list
    if (have.has(`${m.x},${m.y}`)) continue;
    s.ghosts.push({ id: 'gk' + (n++), x: m.x, y: m.y, size: m.size || 1, scene: m.scene });
  }
  return s;
})(playerState);
const forgetKnown = () => { for (const t of state.tokens) if (t.kind === 'mob') delete t.crewKnows; };
if (typeof startReset === 'function') startReset = (orig => async function () { const n0 = (state.log || []).length, r = await orig.apply(this, arguments); if ((state.log || []).length !== n0) { forgetKnown(); commit(); } return r; })(startReset);
if (typeof sbLoad === 'function') sbLoad = (orig => async function () { const r = await orig.apply(this, arguments); forgetKnown(); commit(); return r; })(sbLoad);

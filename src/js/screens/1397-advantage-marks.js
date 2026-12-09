/* ---------- v.0169 (GM request): show Evade Advantage on the Mob ----------
   A Natural 20 or Amazing Evade gives that crawler Advantage on their next Attack against the Mob that attacked them (p. 79).
   The Mob's token now carries a small ⚡ badge (top right) with a coloured initial for each crawler holding that Advantage,
   on the GM board, the TV and the player decks. Hover for who it is. It goes away when they use it (or the Mob dies / combat ends). */
function advHolders(m) {
  if (!m || m.kind !== 'mob' || m.dead) return [];
  return state.tokens.filter(c => c.kind === 'crawler' && !c.dead && (c.advVs || []).includes(m.id));
}
elevBadge = (orig => function (t) {
  const base = orig.apply(this, arguments), who = advHolders(t); if (!who.length) return base;
  const tip = `Advantage on their next Attack vs ${t.name} (from a Natural 20 / Amazing Evade): ${who.map(c => c.name).join(', ')}`;
  return base + `<span class="advMark" title="${esc(tip)}"><em>⚡</em>${who.slice(0, 4).map(c => `<b style="--ac:${esc(c.color || '#38bdf8')}">${esc(String(c.name || '?').trim()[0] || '?').toUpperCase()}</b>`).join('')}${who.length > 4 ? `<b style="--ac:#475569">+${who.length - 4}</b>` : ''}</span>`;
})(elevBadge);
document.head.insertAdjacentHTML('beforeend', `<style>
  .token .advMark { position: absolute; right: -10%; top: -10%; z-index: 3; display: flex; align-items: center; gap: 1px; padding: 1px 3px 1px 2px;
    border-radius: 9px; background: rgba(10,14,22,.9); border: 1px solid rgba(250,204,21,.8); box-shadow: 0 0 6px rgba(250,204,21,.45); pointer-events: auto; white-space: nowrap }
  .token .advMark em { font-style: normal; font-size: 10px; line-height: 1; filter: drop-shadow(0 0 2px rgba(250,204,21,.8)) }
  .token .advMark b { display: inline-flex; align-items: center; justify-content: center; width: 13px; height: 13px; border-radius: 50%; font: 700 8px var(--hud, monospace);
    color: #fff; background: var(--ac); border: 1px solid rgba(255,255,255,.7); text-shadow: 0 1px 1px rgba(0,0,0,.6) }
  .token.dead .advMark { display: none }
</style>`);

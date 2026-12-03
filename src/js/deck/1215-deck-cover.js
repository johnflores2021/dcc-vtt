/* ---------- v.0099: covering the TV covers the player decks too ----------
   Bug from the table: with the TV covered, a player deck still showed the whole map (its board, Map view and minimap).
   Now, while the cover is on:
   • the deck hides its board, the 🗺️ Map switch and the minimap, and shows the same cover card the TV shows (title, message,
     any hint the GM chose: red-dot count / threat level), plus their own crawler's sheet as usual;
   • what goes out to players carries no walls, doors, lights, objects/traps or loot piles either (mobs were already removed),
     so nothing about the layout leaks before the reveal. */
playerState = (orig => function () {
  const s = orig(); if (!(s.cover && s.cover.on)) return s;
  s.walls = []; s.lights = []; s.objects = []; s.drops = []; if (s.fog) s.fog = { ...s.fog, explored: [] };
  return s;
})(playerState);
function dkCovered() { return IS_DECK && !!(state.cover && state.cover.on); }
renderDeck = (orig => function () {
  orig(); if (!IS_DECK) return;
  document.body.classList.toggle('dkCovered', dkCovered()); dkLayout();
  if (!dkCovered()) return;
  const box = document.querySelector('#deckApp .deckMapBox'); if (!box || box.dataset.cover) return;
  const cv = state.cover, hints = [];
  if (cv.hint !== 'none' && cv.dots) hints.push(`🔴 ${cv.dots} red dot${cv.dots === 1 ? '' : 's'} on the minimap`);
  if (cv.hint === 'threat' && cv.threat) hints.push(`⚠️ ${esc(cv.threat)}`);
  box.dataset.cover = '1';
  box.innerHTML = `<div class="dkCoverCard"><div class="dkCoverIcon">🙈</div><b>${esc(cv.title || 'The GM is setting up the board')}</b>
    <div class="muted small">${esc(cv.sub || '')}</div>${hints.length ? `<div class="small" style="margin-top:6px">${hints.join(' · ')}</div>` : ''}</div>`;
})(renderDeck);
dkLayout = (orig => function () { // covered: back to the single-column deck (no board beside it), the cover card where the minimap was
  if (IS_DECK && dkCovered()) dkMapView = false;
  orig(); if (!IS_DECK) return; const c = dkCovered(); document.body.classList.toggle('dkCovered', c); if (c) document.body.classList.remove('dkBoard', 'dkMapView');
})(dkLayout);
document.head.insertAdjacentHTML('beforeend', `<style>
  body.deck.dkCovered #app, body.deck.dkCovered #dkSwitch { display: none !important; }
  .dkCoverCard { text-align: center; padding: 22px 14px; border: 1px dashed #f59e0b88; border-radius: 12px; background: #1a1408; }
  .dkCoverCard b { display: block; font-size: 16px; color: #fbbf24; margin: 4px 0 }
  .dkCoverIcon { font-size: 30px }
</style>`);

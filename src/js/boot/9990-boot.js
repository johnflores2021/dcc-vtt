/* ---------- Boot ---------- */
const APP_VERSION = 'v.0124';
load();
if (IS_DECK) { document.body.classList.add('deck'); document.title = 'DCC VTT — Player Deck'; document.addEventListener('click', deckClick); document.addEventListener('keydown', e => { if (e.key === 'Enter' && document.activeElement && document.activeElement.id === 'deckMsg') deckClick({ target: $('[data-deck="say"]') }); }); renderDeck(); }
if (IS_PLAYER) {
  if (!IS_DECK) document.title = 'DCC VTT — Player Window';
  $('#side').style.display = 'none';
  renderBoard(); renderHud(); fitView(); sayHello();
} else {
  $('#hud').style.display = 'none'; document.body.classList.add('gm');
  $('#verTag').textContent = 'DCC VTT ' + APP_VERSION;
  tidy(); renderBoard(); renderSide(); fitView(); sendAll(); restoreAssets(); restoreMapLib();
}

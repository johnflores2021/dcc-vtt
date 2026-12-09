/* ---------- v.0191 (GM request): 🔓 Release crawler and 👀 Spectate ----------
   • The deck's "Switch crawler" button is now 🔓 Release crawler: it frees the crawler for someone else (the GM sees it as
     unclaimed) and goes back to the pick screen.
   • The pick screen has 👀 Spectate: instead of claiming a crawler, that device becomes a TV view (exactly what the TV
     window shows: the board, the round, the HUD, pan and zoom). A small 🎭 Play a crawler button there goes back to picking. */
const SPECTATE_KEY = 'dccvtt.spectate';
deckHTML = (orig => function () {
  let h = orig.apply(this, arguments);
  h = h.replace('<button class="sm" data-deck="unclaim">Switch crawler</button>', '<button class="sm" data-deck="unclaim" title="Free this crawler for someone else and go back to the pick screen">🔓 Release crawler</button>');
  if (h.includes('<div class="dk-claim">')) h = h.replace(/(<h2 class="g-t">Claim your crawler<\/h2>)/, `$1<div class="row" style="margin:2px 0 10px"><button class="pri" data-spectate="1">👀 Spectate</button><span class="muted small grow">Just watch: this screen shows what the TV shows.</span></div>`);
  return h;
})(deckHTML);
const toView = hash => { location.replace(location.pathname + location.search + hash); setTimeout(() => location.reload(), 50); };
if (IS_DECK) document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-spectate]'); if (!b) return;
  try { sessionStorage.setItem(SPECTATE_KEY, '1'); } catch (x) {}
  toView('#player');
});
if (IS_PLAYER && !IS_DECK && (() => { try { return sessionStorage.getItem(SPECTATE_KEY) === '1'; } catch (e) { return false; } })()) {
  const b = document.createElement('button'); b.id = 'specBack'; b.textContent = '🎭 Play a crawler';
  b.addEventListener('click', () => { try { sessionStorage.removeItem(SPECTATE_KEY); } catch (x) {} toView('#deck'); });
  document.body.appendChild(b); setTimeout(() => { document.title = 'DCC VTT — Spectating'; }, 0);
  document.head.insertAdjacentHTML('beforeend', `<style>#specBack { position: fixed; left: 10px; bottom: 10px; z-index: 120; padding: 8px 12px; border-radius: 10px;
    background: rgba(12,16,26,.9); border: 1px solid rgba(148,163,184,.45); color: #e2e8f0; font-weight: 600; opacity: .8 } #specBack:hover { opacity: 1 }</style>`);
}

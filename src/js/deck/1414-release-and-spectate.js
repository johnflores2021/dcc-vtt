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
  // v.0192: from Spectate, pick any crawler nobody is playing and go straight to it
  const wrap = document.createElement('div'); wrap.id = 'specBack';
  const freeCrew = () => state.tokens.filter(t => t.kind === 'crawler' && !t.dead && !(state.claims || {})[t.id] && !t.pet);
  const paint = open => {
    const list = freeCrew();
    wrap.innerHTML = `${open ? `<div class="specList">${list.length ? list.map(t => { const a = artFor(t); return `<button class="specPick" data-specpick="${t.id}">${a ? `<span class="dk-pic" style="width:28px;height:28px;background-image:url(${a});background-size:${artZoom(t)}%"></span>` : `<span class="dk-pic ini" style="width:28px;height:28px;background:${esc(t.color)}">${esc(initials(t.name))}</span>`}<b>${esc(t.name)}</b><span class="muted small">Lvl ${t.level}</span></button>`; }).join('') : '<div class="muted small" style="padding:6px 8px">Every crawler is in use.</div>'}
      <button class="specPick" data-specpick="">🎭 More options (make a new crawler…)</button></div>` : ''}<button class="specMain" data-spectoggle="1">🎭 Play a crawler ${open ? '▾' : '▸'}</button>`;
  };
  let open = false; paint(false); document.body.appendChild(wrap);
  wrap.addEventListener('click', e => {
    const t = e.target.closest('[data-spectoggle], [data-specpick]'); if (!t) return;
    if (t.dataset.spectoggle) { open = !open; return paint(open); }
    try { sessionStorage.removeItem(SPECTATE_KEY); if (t.dataset.specpick) sessionStorage.setItem(DECK_KEY, t.dataset.specpick); } catch (x) {}
    toView('#deck');
  });
  setTimeout(() => { document.title = 'DCC VTT — Spectating'; }, 0);
  document.head.insertAdjacentHTML('beforeend', `<style>#specBack { position: fixed; left: 10px; bottom: 10px; z-index: 120; display: flex; flex-direction: column; align-items: flex-start; gap: 6px }
    #specBack .specMain { padding: 8px 12px; border-radius: 10px; background: rgba(12,16,26,.9); border: 1px solid rgba(148,163,184,.45); color: #e2e8f0; font-weight: 600; opacity: .85 } #specBack .specMain:hover { opacity: 1 }
    #specBack .specList { display: flex; flex-direction: column; min-width: 220px; max-height: 50vh; overflow: auto; border-radius: 10px; background: rgba(12,16,26,.97); border: 1px solid rgba(148,163,184,.45); box-shadow: 0 10px 30px rgba(0,0,0,.5) }
    #specBack .specPick { display: flex; align-items: center; gap: 8px; padding: 7px 10px; background: transparent; border: 0; border-bottom: 1px solid rgba(148,163,184,.15); color: #e2e8f0; text-align: left; cursor: pointer }
    #specBack .specPick:hover { background: rgba(251,191,36,.08) } #specBack .specPick .muted { margin-left: auto }</style>`);
}

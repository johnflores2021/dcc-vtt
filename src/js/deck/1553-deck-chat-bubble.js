/* ---------- v.0387 (GM request): message the GM from a 💬 bubble at the top of the deck ----------
   The "Tell the GM something…" line at the bottom of the deck is gone. A 💬 button sits in the deck's header (beside ❓); tapping it
   opens a small box with the message field and Send. Send (or Enter) goes to the GM's inbox exactly as before, then the box closes. */
let dkChatOpen = false;
deckHTML = (orig => function () {
  let h = orig.apply(this, arguments); if (!IS_DECK) return h;
  h = h.replace(/<div class="row" style="margin-top:10px"><input id="deckMsg"[^>]*><button data-deck="say">Send<\/button><\/div>/, '');
  const box = dkChatOpen ? `<div class="dkChat"><input id="deckMsg" class="grow" placeholder="Message the GM…" autocomplete="off"><button class="sm pri" data-deck="say">Send</button><button class="sm" data-dkchat="close" title="Close">✕</button></div>` : '';
  return h.replace('<button class="sm" data-tour="help"', `<button class="sm dkChatBtn ${dkChatOpen ? 'on' : ''}" data-dkchat="toggle" title="Message the GM">💬</button><button class="sm" data-tour="help"`)
          .replace('<div class="deckBars">', `${box}<div class="deckBars">`);
})(deckHTML);
if (IS_DECK) {
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-dkchat]'); if (!b) return;
    e.stopImmediatePropagation(); dkChatOpen = b.dataset.dkchat === 'toggle' ? !dkChatOpen : false; renderDeck();
    if (dkChatOpen) setTimeout(() => { const i = document.getElementById('deckMsg'); if (i) i.focus(); }, 30);
  }, true);
  // after a message goes out (Send or Enter), close the box
  deckClick = (orig => function (e) { const say = e && e.target && e.target.closest && e.target.closest('[data-deck="say"]'); const r = orig.apply(this, arguments);
    if (say && dkChatOpen) { const i = document.getElementById('deckMsg'); if (!i || !i.value.trim()) { dkChatOpen = false; setTimeout(renderDeck, 0); } } return r; })(deckClick);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && dkChatOpen) { dkChatOpen = false; renderDeck(); } });
}
document.head.insertAdjacentHTML('beforeend', `<style>
  .dkChat { display: flex; gap: 6px; align-items: center; margin: 6px 0 8px; padding: 8px; border: 1px solid rgba(34,211,238,.35); border-radius: 10px; background: rgba(8,14,24,.9) }
  .dkChat input { min-width: 0 }
  .dkChatBtn.on { filter: brightness(1.3) }
</style>`);
// v.0388 (GM request): the deck's Inventory tab no longer repeats the ⚡ Hotlist strip (the Combat tab shows it); each item still
// has its → Hotlist button.
deckInvHTML = (orig => function () {
  return String(orig.apply(this, arguments) || '').replace(/<div class="muted small" style="margin-top:6px">⚡ Hotlist \(10 slots\)[^<]*<\/div><div class="row chips">[\s\S]*?<\/div>/, '');
})(deckInvHTML);

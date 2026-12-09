/* ---------- v.0186 (GM request): player messages go to a 📣 inbox; the canned "I move / I use an item / I attack" buttons are gone ----------
   • Deck: the three quick buttons under the attacks are removed (the map, icons and belt do those now). "Tell the GM
     something…" stays.
   • GM: every message a player sends lands in the 📣 inbox on the top bar (unread count on the button). Open it to read
     them later: who, what, when; Mark read / Clear. They still pop up as a toast and go to the log as before.
   The inbox stays on the GM's screen (it isn't sent to the TV or decks). */
deckHTML = (orig => function () {
  return orig.apply(this, arguments).replace(/<button class="sm" data-deck="ping" data-text="(I move|I use an item|I attack)">[^<]*<\/button>/g, '').replace(/<div class="row chips" style="margin-top:8px"><\/div>/, '');
})(deckHTML);
handleRequest = (orig => function (m) {
  const r = orig.apply(this, arguments);
  if (m && m.kind === 'ping' && !IS_PLAYER) { const t = tok(m.crawlerId), txt = String(m.text || '').slice(0, 160).trim();
    if (t && txt) { const box = state.gmInbox = state.gmInbox || []; box.push({ id: uid(), at: Date.now(), who: t.name, color: t.color || '#38bdf8', text: txt });
      if (box.length > 200) box.splice(0, box.length - 200); commit(); renderInbox(); } }
  return r;
})(handleRequest);
playerState = (orig => function () { const s = orig.apply(this, arguments); delete s.gmInbox; delete s.gmInboxRead; return s; })(playerState);
let inboxOpen = false;
const inboxUnread = () => (state.gmInbox || []).filter(x => x.at > num(state.gmInboxRead)).length;
function renderInbox() {
  if (IS_PLAYER) return; const help = $('#topbar [data-tour="help"]'); if (!help) return;
  const anchor = $('#bugBtn') || help; // sits just left of the 🐞 bug-note button
  let b = $('#inboxBtn'); if (!b || !b.isConnected || b.nextElementSibling !== anchor) { if (b) b.remove(); b = document.createElement('button'); b.id = 'inboxBtn'; b.className = 'tb-btn'; b.dataset.inbox = '1'; anchor.parentNode.insertBefore(b, anchor); }
  const n = inboxUnread(); b.textContent = n ? `📣 ${n}` : '📣'; b.classList.toggle('amber', n > 0); b.title = n ? `${n} new message${n > 1 ? 's' : ''} from players` : 'Messages from players';
  let p = $('#inboxPanel');
  if (!inboxOpen) { if (p) p.remove(); return; }
  if (!p) { p = document.createElement('div'); p.id = 'inboxPanel'; document.body.appendChild(p); }
  const list = (state.gmInbox || []).slice().reverse(), read = num(state.gmInboxRead);
  p.innerHTML = `<div class="ibH"><b>📣 Player messages</b><span class="grow"></span><button class="sm" data-inbox="read">Mark read</button><button class="sm" data-inbox="clear" ${list.length ? '' : 'disabled'}>Clear</button><button class="sm" data-inbox="close">✕</button></div>
    <div class="ibL">${list.length ? list.map(x => `<div class="ibM ${x.at > read ? 'new' : ''}"><span class="dot" style="background:${esc(x.color)}"></span><div class="grow"><b>${esc(x.who)}</b> <span class="muted small">${new Date(x.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span><div>${esc(x.text)}</div></div></div>`).join('') : '<div class="muted small" style="padding:10px">No messages yet. Players send them from "Tell the GM something…" on their deck.</div>'}</div>`;
  const r = b.getBoundingClientRect(); p.style.top = (r.bottom + 6) + 'px'; p.style.left = Math.max(8, Math.min(innerWidth - 368, r.right - 360)) + 'px';
}
renderTopbar = (orig => function () { const r = orig.apply(this, arguments); try { renderInbox(); } catch (e) {} return r; })(renderTopbar);
if (!IS_PLAYER) document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-inbox]'); if (!b || b.disabled) return;
  const k = b.dataset.inbox;
  if (k === '1') inboxOpen = !inboxOpen;
  if (k === 'close') inboxOpen = false;
  if (k === 'read') { state.gmInboxRead = Date.now(); saveSoon(); }
  if (k === 'clear' && confirm('Clear all player messages?')) { state.gmInbox = []; saveSoon(); }
  renderInbox(); if (inboxOpen && k === '1') { state.gmInboxRead = Date.now(); saveSoon(); const n = $('#inboxBtn'); if (n) { n.textContent = '📣'; n.classList.remove('amber'); } } // new ones stay highlighted while it's open
});
document.head.insertAdjacentHTML('beforeend', `<style>
  #inboxPanel { position: fixed; z-index: 90; width: 360px; max-height: 60vh; display: flex; flex-direction: column; border-radius: 12px; overflow: hidden;
    background: rgba(12,16,26,.98); border: 1px solid rgba(148,163,184,.4); box-shadow: 0 14px 40px rgba(0,0,0,.55) }
  #inboxPanel .ibH { display: flex; align-items: center; gap: 6px; padding: 8px 10px; border-bottom: 1px solid rgba(148,163,184,.25) }
  #inboxPanel .ibL { overflow: auto } #inboxPanel .ibM { display: flex; gap: 8px; padding: 8px 10px; border-bottom: 1px solid rgba(148,163,184,.12) }
  #inboxPanel .ibM.new { background: rgba(251,191,36,.08) } #inboxPanel .ibM .dot { width: 10px; height: 10px; border-radius: 50%; margin-top: 5px; flex: none }
</style>`);

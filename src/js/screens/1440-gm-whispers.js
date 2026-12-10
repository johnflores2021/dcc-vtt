/* ---------- v.0234 (GM request): the GM can privately message a crawler ----------
   GM: the 📣 inbox now has "✉ Message a crawler" at the bottom (pick the crawler, type, Send), and every player message has a
   ↩ Reply button that picks that crawler for you. What you send shows in the inbox as "You → Cody".
   Deck: a message from the GM pops up on that crawler's deck only, and stays in a ✉ From the GM box above "Tell the GM
   something…" (newest first, last 5) until the player clears it. The TV and other decks never show it. */
const whispers = () => (state.whispers = state.whispers || {});
function gmWhisper(t, text) {
  text = String(text || '').trim().slice(0, 300); if (!t || t.kind !== 'crawler' || !text) return false;
  const list = whispers()[t.id] = whispers()[t.id] || []; list.push({ id: uid(), at: Date.now(), text }); if (list.length > 20) list.splice(0, list.length - 20);
  const box = state.gmInbox = state.gmInbox || []; box.push({ id: uid(), at: Date.now(), who: `You → ${t.name}`, color: '#a78bfa', text, mine: true, crawlerId: t.id });
  state.gmInboxRead = Date.now();
}
// player messages remember which crawler sent them, so the GM can reply
handleRequest = (orig => function (m) {
  const n0 = (state.gmInbox || []).length, r = orig.apply(this, arguments), box = state.gmInbox || [];
  if (m && m.kind === 'ping' && box.length > n0) box[box.length - 1].crawlerId = m.crawlerId;
  if (m && m.kind === 'whisperClear') { const t = deckClaimOK(m); if (t) mutate(() => { delete whispers()[t.id]; }); }
  return r;
})(handleRequest);
let wspTo = '';
renderInbox = (orig => function () {
  const i0 = $('#wspText'), keep = i0 ? i0.value : '', foc = i0 && document.activeElement === i0; // a redraw keeps what you're typing
  const r = orig.apply(this, arguments), p = $('#inboxPanel'); if (!p) return r;
  const list = (state.gmInbox || []).slice().reverse(), rows = p.querySelectorAll('.ibL > .ibM');
  rows.forEach((el, i) => { const x = list[i]; if (x && x.crawlerId && !x.mine && tok(x.crawlerId)) el.querySelector('.grow').insertAdjacentHTML('beforeend', `<div><button class="sm" data-wsp="reply" data-id="${x.crawlerId}">↩ Reply</button></div>`); });
  const crew = state.tokens.filter(t => t.kind === 'crawler' && !t.pet);
  if (wspTo && !tok(wspTo)) wspTo = '';
  if (!wspTo) wspTo = (crew.find(t => (state.claims || {})[t.id]) || crew[0] || {}).id || '';
  if (crew.length) p.insertAdjacentHTML('beforeend', `<div class="ibW"><div class="small muted">✉ Message a crawler (only their deck sees it)</div>
    <div class="row"><select id="wspTo">${crew.map(t => `<option value="${t.id}" ${t.id === wspTo ? 'selected' : ''}>${esc(t.name)}${(state.claims || {})[t.id] ? '' : ' (no deck)'}</option>`).join('')}</select>
    <input id="wspText" class="grow" placeholder="Private message…" autocomplete="off" maxlength="300"><button class="sm pri" data-wsp="send">Send</button></div></div>`);
  const i1 = $('#wspText'); if (i1 && keep) i1.value = keep; if (i1 && foc) i1.focus();
  return r;
})(renderInbox);
if (!IS_PLAYER) {
  const send = () => { const i = $('#wspText'), s = $('#wspTo'), t = s && tok(s.value); if (!i || !i.value.trim() || !t) return;
    const txt = i.value; i.value = ''; mutate(() => gmWhisper(t, txt)); toast(`✉ Sent to ${t.name}${(state.claims || {})[t.id] ? '' : ' (no deck has claimed them yet; they\'ll see it when one does)'}.`); renderInbox(); const n = $('#wspText'); if (n) n.focus(); };
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-wsp]'); if (!b) return; e.stopPropagation();
    if (b.dataset.wsp === 'send') send();
    if (b.dataset.wsp === 'reply') { wspTo = b.dataset.id; renderInbox(); const i = $('#wspText'); if (i) i.focus(); }
  }, true);
  document.addEventListener('change', e => { if (e.target && e.target.id === 'wspTo') wspTo = e.target.value; });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target && e.target.id === 'wspText') { e.preventDefault(); send(); } });
}
// ===== Deck: the ✉ From the GM box and a pop-up for anything new =====
const WSP_SEEN = 'dccWspSeen';
deckHTML = (orig => function () {
  const h = orig.apply(this, arguments), id = deckClaim(), list = (whispers()[id] || []).slice(-5).reverse(); if (!id || !list.length) return h;
  const box = `<div class="dkWsp"><div class="row"><b>✉ From the GM</b><span class="grow"></span><button class="sm" data-dwsp="clear">Clear</button></div>${list.map(x => `<div class="dkWspM"><span class="muted small">${new Date(x.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span> ${esc(x.text)}</div>`).join('')}</div>`;
  const at = h.lastIndexOf('<div class="row" style="margin-top:10px"><input id="deckMsg"');
  return at >= 0 ? h.slice(0, at) + box + h.slice(at) : h + box;
})(deckHTML);
renderDeck = (orig => function () {
  const r = orig.apply(this, arguments); if (!IS_DECK) return r;
  const id = deckClaim(), list = whispers()[id] || [], last = list[list.length - 1]; if (!last) return r;
  let seen = ''; try { seen = sessionStorage.getItem(WSP_SEEN + id) || ''; } catch (e) {}
  if (seen === last.id) return r; try { sessionStorage.setItem(WSP_SEEN + id, last.id); } catch (e) {}
  let pop = $('#dkWspPop'); if (!pop) { pop = document.createElement('div'); pop.id = 'dkWspPop'; document.body.appendChild(pop); }
  pop.innerHTML = `<b>✉ Message from the GM</b><div>${esc(last.text)}</div><button class="sm pri" data-dwsp="ok">OK</button>`; pop.classList.add('on');
  return r;
})(renderDeck);
if (IS_DECK) document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-dwsp]'); if (!b) return;
  if (b.dataset.dwsp === 'ok') { const p = $('#dkWspPop'); if (p) p.classList.remove('on'); }
  if (b.dataset.dwsp === 'clear') deckSend('whisperClear', {});
});
document.head.insertAdjacentHTML('beforeend', `<style>
  #inboxPanel .ibW { padding: 8px 10px; border-top: 1px solid rgba(148,163,184,.25) } #inboxPanel .ibW .row { gap: 6px; margin-top: 4px }
  .dkWsp { margin-top: 10px; border: 1px solid rgba(167,139,250,.55); border-radius: 10px; padding: 8px; background: rgba(167,139,250,.08) } .dkWspM { padding: 3px 0 }
  #dkWspPop { position: fixed; left: 50%; top: 18%; transform: translate(-50%, -10px); z-index: 120; width: min(92vw, 380px); padding: 14px; border-radius: 14px; display: none; flex-direction: column; gap: 8px;
    background: rgba(20,16,36,.98); border: 1px solid #a78bfa; box-shadow: 0 16px 50px rgba(0,0,0,.6) } #dkWspPop.on { display: flex; transform: translate(-50%, 0) } #dkWspPop button { align-self: flex-end }
</style>`);

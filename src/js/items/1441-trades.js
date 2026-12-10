/* ---------- v.0234 (GM request): crawlers trade items with each other ----------
   Deck 🎒 Inventory tab → 🤝 Trade: pick another crawler, tick what you give (items and/or gold) and what you want back from
   their Inventory, and send the offer. Their deck shows it with Accept / Decline (yours shows it with Cancel). On Accept the
   GM's app checks that everything is still there and swaps it all at once, so nobody can be left short.
   A crawler with no player deck (one the GM runs) gets the offer in the GM's 📣 inbox, where the GM accepts or declines.
   Trades are out of combat only; in combat, "Give to…" under ⋯ still hands one item over for 1 Action within 5 ft.
   Loot boxes are bonded to their owner and can't be traded. */
const TRADE_MAX = 12;
const tradeItemOK = i => !!i && !i.lootBox && !i.bondedTo;
const tradeList = () => (state.trades = state.trades || []);
function tradeText(o) {
  const side = (t, list, gold) => [...(list || []).map(x => { const i = itemOf(t, x.itemId); return i ? `${i.name}${num(x.qty, 1) > 1 ? ` ×${x.qty}` : ''}` : '(gone)'; }), ...(num(gold) ? [`${num(gold)} gold`] : [])].join(', ') || 'nothing';
  const a = tok(o.from), b = tok(o.to);
  return { give: a ? side(a, o.give, o.giveGold) : '?', want: b ? side(b, o.want, o.wantGold) : '?' };
}
function tradeCheck(o) { // why it can't go through, or ''
  const a = tok(o.from), b = tok(o.to);
  if (!a || !b || a.dead || b.dead) return 'One of the crawlers is gone.';
  if (state.combat && state.combat.active) return 'No trading in combat. Use Give to… (1 Action, within 5 ft) instead.';
  for (const [t, list, gold] of [[a, o.give, o.giveGold], [b, o.want, o.wantGold]]) {
    if (num(gold) > num(t.gold)) return `${t.name} doesn't have ${num(gold)} gold any more.`;
    for (const x of list || []) { const i = itemOf(t, x.itemId); if (!tradeItemOK(i)) return `${t.name} no longer has that item.`; if (num(x.qty, 1) > num(i.qty, 1)) return `${t.name} doesn't have ${x.qty} ${i.name} any more.`; }
  }
  return '';
}
function tradeDo(o) {
  const a = tok(o.from), b = tok(o.to), why = tradeCheck(o); if (why) return why;
  const take = (t, list) => (list || []).map(x => { const i = itemOf(t, x.itemId), n = Math.max(1, Math.min(num(i.qty, 1), num(x.qty, 1))), moved = { ...i, qty: n };
    delete moved.id; if (n >= num(i.qty, 1)) removeFromBag(t, i.id); else i.qty -= n; return moved; });
  const toB = take(a, o.give), toA = take(b, o.want);
  toB.forEach(i => addToBag(b, i)); toA.forEach(i => addToBag(a, i));
  a.gold = num(a.gold) - num(o.giveGold) + num(o.wantGold); b.gold = num(b.gold) - num(o.wantGold) + num(o.giveGold);
  return '';
}
function tradeAnswer(id, yes, by) { // by: the crawler answering (null = the GM)
  const list = tradeList(), o = list.find(x => x.id === id); if (!o) return false;
  const a = tok(o.from), b = tok(o.to), txt = tradeText(o);
  if (by && by !== o.to && !(by === o.from && !yes)) return false; // only the receiver accepts; either side can call it off
  state.trades = list.filter(x => x.id !== id);
  if (!yes) { log(`🤝 ${by === o.from ? `${a ? a.name : '?'} withdraws the trade offer to ${b ? b.name : '?'}` : `${b ? b.name : '?'} turns down ${a ? a.name : '?'}'s trade`}.`); if (by !== o.from && a) deckNote(a, `${b ? b.name : '?'} turned down your trade.`); return; }
  const why = tradeDo(o);
  if (why) { log(`🤝 Trade between ${a ? a.name : '?'} and ${b ? b.name : '?'} fell through: ${why}`); if (a) deckNote(a, `Trade fell through: ${why}`); if (b) deckNote(b, `Trade fell through: ${why}`); if (!IS_PLAYER && !by) toast(why); return; }
  log(`🤝 ${a.name} trades ${txt.give} to ${b.name} for ${txt.want}.`);
}
handleRequest = (orig => function (m) {
  if (m && (m.kind === 'tradeOffer' || m.kind === 'tradeAnswer')) {
    const t = deckClaimOK(m); if (!t) return;
    if (m.kind === 'tradeAnswer') { mutate(() => tradeAnswer(String(m.id || ''), !!m.yes, t.id)); return; }
    const to = tok(m.to), clean = list => (Array.isArray(list) ? list : []).slice(0, TRADE_MAX).map(x => ({ itemId: String(x.itemId || ''), qty: Math.max(1, Math.round(num(x.qty, 1))) }));
    const o = { id: uid(), at: Date.now(), from: t.id, to: m.to, give: clean(m.give), want: clean(m.want), giveGold: Math.max(0, Math.round(num(m.giveGold))), wantGold: Math.max(0, Math.round(num(m.wantGold))) };
    if (!to || to.kind !== 'crawler' || to.id === t.id) return;
    if (!o.give.length && !o.want.length && !o.giveGold && !o.wantGold) return;
    const why = tradeCheck(o); if (why) { mutate(() => deckNote(t, why)); return; }
    mutate(() => { state.trades = tradeList().filter(x => !(x.from === t.id && x.to === o.to)); state.trades.push(o); // one open offer per pair
      const tx = tradeText(o); log(`🤝 ${t.name} offers ${to.name} a trade: ${tx.give} for ${tx.want}.`);
      if ((state.claims || {})[to.id]) deckNote(to, `${t.name} offers you a trade. See 🎒 Inventory.`);
      else if (!IS_PLAYER) { toast(`🤝 ${t.name} offers ${to.name} a trade: answer it in the 📣 inbox.`); } });
    return;
  }
  return orig.apply(this, arguments);
})(handleRequest);

// ===== Deck: the 🤝 Trade panel and open offers on the Inventory tab =====
let dkTrade = null; // { to, give: {itemId: qty}, want: {itemId: qty}, giveGold, wantGold } while the panel is open
function tradeOffersHTML(t) {
  const mine = tradeList().filter(o => o.to === t.id || o.from === t.id); if (!mine.length) return '';
  return mine.map(o => { const tx = tradeText(o), a = tok(o.from), b = tok(o.to), inc = o.to === t.id;
    return `<div class="deckCall trade"><b>🤝 ${inc ? `${esc(a ? a.name : '?')} offers you` : `You offer ${esc(b ? b.name : '?')}`}</b><span class="grow small">${esc(tx.give)} <span class="muted">for ${inc ? 'your' : 'their'}</span> ${esc(tx.want)}</span>
      ${inc ? `<button class="sm pri" data-trade="yes" data-id="${o.id}">Accept</button><button class="sm" data-trade="no" data-id="${o.id}">Decline</button>` : `<button class="sm" data-trade="no" data-id="${o.id}">Cancel</button>`}</div>`; }).join('');
}
function tradePanelHTML(t) {
  const crew = state.tokens.filter(x => x.kind === 'crawler' && x.id !== t.id && !x.dead && !x.pet), d = dkTrade, b = tok(d.to);
  const pick = (who, side) => (who ? who.inventory.filter(tradeItemOK) : []).map(i => { const q = num(d[side][i.id]), max = num(i.qty, 1);
    return `<label class="trRow"><input type="checkbox" data-trpick="${side}" data-id="${i.id}" ${q ? 'checked' : ''}><span class="grow">${esc(i.name)}${max > 1 ? ` <span class="muted">×${max}</span>` : ''}</span>${max > 1 && q ? `<input type="number" min="1" max="${max}" value="${q}" data-trqty="${side}" data-id="${i.id}" style="width:56px">` : ''}</label>`; }).join('') || '<div class="muted small">Nothing tradeable.</div>';
  return `<div class="tradePanel"><div class="row"><b>🤝 Trade with</b><select data-trto>${crew.map(x => `<option value="${x.id}" ${x.id === d.to ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select><span class="grow"></span><button class="sm" data-trade="close">✕</button></div>
    <div class="trCols"><div><div class="muted small">You give</div>${pick(t, 'give')}<label class="trRow">🪙 <input type="number" min="0" max="${num(t.gold)}" value="${num(d.giveGold)}" data-trgold="giveGold" style="width:80px"> gold <span class="muted small">(of ${num(t.gold)})</span></label></div>
      <div><div class="muted small">You want from ${esc(b ? b.name : '?')}</div>${pick(b, 'want')}<label class="trRow">🪙 <input type="number" min="0" max="${num(b && b.gold)}" value="${num(d.wantGold)}" data-trgold="wantGold" style="width:80px"> gold <span class="muted small">(of ${num(b && b.gold)})</span></label></div></div>
    <div class="row" style="justify-content:flex-end;margin-top:6px"><button class="pri" data-trade="send">Send offer</button></div></div>`;
}
deckInvHTML = (orig => function (t, safe) {
  const h = orig.apply(this, arguments), combat = state.combat && state.combat.active, others = state.tokens.some(x => x.kind === 'crawler' && x.id !== t.id && !x.dead && !x.pet);
  if (dkTrade && !tok(dkTrade.to)) dkTrade = null;
  const top = `${tradeOffersHTML(t)}${dkTrade && !combat ? tradePanelHTML(t) : others ? `<div class="row" style="margin-bottom:6px"><button class="sm" data-trade="open" ${combat ? 'disabled title="Out of combat only. In combat use Give to… under ⋯ (1 Action, within 5 ft)."' : ''}>🤝 Trade with a crawler</button></div>` : ''}`;
  return top + h;
})(deckInvHTML);
if (IS_DECK) {
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-trade]'); if (!b || b.disabled) return;
    const k = b.dataset.trade, t = tok(deckClaim()); if (!t) return;
    if (k === 'open') { const first = state.tokens.find(x => x.kind === 'crawler' && x.id !== t.id && !x.dead && !x.pet); if (first) dkTrade = { to: first.id, give: {}, want: {}, giveGold: 0, wantGold: 0 }; return renderDeck(); }
    if (k === 'close') { dkTrade = null; return renderDeck(); }
    if (k === 'yes' || k === 'no') return deckSend('tradeAnswer', { id: b.dataset.id, yes: k === 'yes' });
    if (k === 'send' && dkTrade) {
      const d = dkTrade, give = Object.entries(d.give).map(([itemId, qty]) => ({ itemId, qty })), want = Object.entries(d.want).map(([itemId, qty]) => ({ itemId, qty }));
      if (!give.length && !want.length && !num(d.giveGold) && !num(d.wantGold)) return toast('Pick something to trade.');
      if (num(d.giveGold) > num(t.gold)) return toast(`You only have ${num(t.gold)} gold.`);
      deckSend('tradeOffer', { to: d.to, give, want, giveGold: num(d.giveGold), wantGold: num(d.wantGold) }); dkTrade = null; renderDeck();
      const el = $('#deckToast'); if (el) { el.textContent = '🤝 Offer sent'; el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 1800); }
    }
  });
  document.addEventListener('change', e => {
    const x = e.target; if (!x || !dkTrade || !x.dataset) return;
    if (x.dataset.trto != null) { dkTrade = { to: x.value, give: dkTrade.give, want: {}, giveGold: dkTrade.giveGold, wantGold: 0 }; return renderDeck(); }
    if (x.dataset.trpick) { const s = dkTrade[x.dataset.trpick]; if (x.checked) s[x.dataset.id] = 1; else delete s[x.dataset.id]; return renderDeck(); }
    if (x.dataset.trqty) { dkTrade[x.dataset.trqty][x.dataset.id] = Math.max(1, Math.round(num(x.value, 1))); return; }
    if (x.dataset.trgold) { dkTrade[x.dataset.trgold] = Math.max(0, Math.round(num(x.value))); return; }
  });
}

// ===== GM: offers to crawlers with no deck show up in the 📣 inbox =====
function gmTradesHTML() {
  const list = tradeList().filter(o => !(state.claims || {})[o.to]); if (!list.length) return '';
  return `<div class="ibTrades">${list.map(o => { const a = tok(o.from), b = tok(o.to), tx = tradeText(o);
    return `<div class="ibM new"><span class="dot" style="background:${esc((a && a.color) || '#38bdf8')}"></span><div class="grow"><b>🤝 ${esc(a ? a.name : '?')} → ${esc(b ? b.name : '?')}</b> <span class="muted small">(you answer for ${esc(b ? b.name : '?')})</span>
      <div>${esc(tx.give)} <span class="muted">for</span> ${esc(tx.want)}</div><div class="row" style="margin-top:4px"><button class="sm pri" data-gtrade="yes" data-id="${o.id}">Accept</button><button class="sm" data-gtrade="no" data-id="${o.id}">Decline</button></div></div></div>`; }).join('')}</div>`;
}
renderInbox = (orig => function () {
  const r = orig.apply(this, arguments), p = $('#inboxPanel'), h = gmTradesHTML();
  if (p && h) { const L = p.querySelector('.ibL'); if (L) L.insertAdjacentHTML('afterbegin', h); }
  const b = $('#inboxBtn'), n = tradeList().filter(o => !(state.claims || {})[o.to]).length;
  if (b && n && !/🤝/.test(b.textContent)) { b.textContent += ` 🤝${n}`; b.classList.add('amber'); }
  return r;
})(renderInbox);
if (!IS_PLAYER) document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-gtrade]'); if (!b) return;
  mutate(() => tradeAnswer(b.dataset.id, b.dataset.gtrade === 'yes', null)); renderInbox();
});
playerState = (orig => function () { const s = orig.apply(this, arguments); s.trades = (state.trades || []).map(o => ({ ...o })); return s; })(playerState);
document.head.insertAdjacentHTML('beforeend', `<style>
  .deckCall.trade { border-color: rgba(56,189,248,.5) } .tradePanel { border: 1px solid rgba(56,189,248,.45); border-radius: 10px; padding: 8px; margin-bottom: 8px; background: rgba(56,189,248,.06) }
  .tradePanel .trCols { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 6px } .tradePanel .trRow { display: flex; align-items: center; gap: 6px; padding: 2px 0 }
</style>`);

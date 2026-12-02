/* ---------- v.0053: loot piles on the map, and shops (p. 98–99, 215) ---------- */
// ===== Loot piles: the fallen leave a 💰 pile that a crawler within 5 ft can take =====
function bossMapItem(t) {
  if (t.tier === 'Neighborhood') return it('Neighborhood Map', { notes: `From ${t.name}. Grinding 5+ hours gives +1 hour (p. 215).` });
  if (t.tier === 'Borough') return it('Borough Field Guide', { notes: `From ${t.name}. Grinding 5+ hours gives +2 hours (p. 216).` });
  if (isBoss(t)) return it(`${t.tier} Map`, { notes: `From ${t.name}. A ${t.tier} Boss map; the GM sets what it shows (p. 215).` });
  return null;
}
lootHTML = (orig => function () { return orig().replace(/(<button class="sm pri" data-act="lootMobs"[^>]*>[^<]*<\/button>)/, '$1<button class="sm" data-act="lootPiles" title="Each body leaves a pile on the battle map. Crawlers take it from within 5 ft.">💰 Leave loot piles on the map</button>'); })(lootHTML);
lootAct = (orig => function (name, id) {
  if (name !== 'lootPiles') return orig(name, id);
  if (state.mode !== 'combat') { toast('Switch to the battle map to leave loot piles.'); return true; }
  const dead = state.tokens.filter(t => t.kind === 'mob' && t.dead && !t.looted && inScene(t)); if (!dead.length) return true;
  mutate(() => { const gx = MOB_GOLD[Math.min(5, F())];
    dead.forEach(t => { const n = Math.max(1, num(t.swarm, 1)), junk = dN(1, 6) * n, gold = gx ? (rollExpr(gx) || { total: 0 }).total * n : 0, mp = bossMapItem(t);
      t.looted = true;
      state.drops.push({ id: uid(), x: t.x, y: t.y, t: Date.now(), item: { name: `${t.name}'s loot (${gold ? gold + ' gold, ' : ''}${junk} Junk${mp ? ', ' + mp.name : ''})`, pile: { gold, junk, items: mp ? [mp] : [] } } }); });
    log(`💰 ${dead.length} loot pile${dead.length > 1 ? 's' : ''} left on the map. A crawler within 5 ft can take one${state.combat.active ? ' (uses their Step)' : ''}.`); });
  renderTool(); return true;
})(lootAct);
pickUpDrop = (orig => function (dropId, crawlerId) {
  const dp = state.drops.find(x => x.id === dropId), c = tok(crawlerId);
  if (!dp || !dp.item || !dp.item.pile) return orig(dropId, crawlerId);
  if (!c || c.kind !== 'crawler') return false;
  if (distFt(c, { x: dp.x, y: dp.y, size: 1 }) > 5) { toast(`${c.name} must be within 5 ft to take it.`); return false; }
  const p = dp.item.pile; c.gold = num(c.gold) + num(p.gold); c.junk = num(c.junk) + num(p.junk); (p.items || []).forEach(i => addToBag(c, i));
  state.drops = state.drops.filter(x => x !== dp);
  log(`💰 ${c.name} takes ${dp.item.name.replace(/ \(.*$/, '')}: ${[p.gold ? p.gold + ' gold' : '', p.junk ? p.junk + ' Misc. Junk' : '', ...(p.items || []).map(i => i.name)].filter(Boolean).join(', ') || 'nothing'}${state.combat.active ? ' (uses their Step)' : ''}.`);
})(pickUpDrop);

// ===== Shops: the GM stocks them; open shops show up on the player deck =====
toolUI.shop = { sel: '', name: '', iname: '', inotes: '', iprice: 10, iqty: 1, icons: false };
const shopById = id => (state.shops || []).find(s => s.id === id);
const qtyTxt = q => num(q, -1) < 0 ? '∞' : String(num(q));
function shopHTML() {
  const U = toolUI.shop, shops = state.shops || [], offers = state.sellOffers || [];
  if (!shops.some(s => s.id === U.sel)) U.sel = shops[0] ? shops[0].id : '';
  const s = shopById(U.sel);
  return `<div class="g-k">🛒 GM TOOLS</div><h2 class="g-t">Shops</h2><div class="g-tag">Purchases go straight into the Inventory (p. 98) · Misc. Junk sells for 1 gold (p. 99) · not during combat</div>
    <div class="row">${shops.length ? `<select data-mf="shop.sel">${shops.map(x => `<option value="${x.id}" ${x.id === U.sel ? 'selected' : ''}>${esc(x.name)}${x.open ? ' (open)' : ''}</option>`).join('')}</select>` : ''}<input class="grow" data-mf="shop.name" placeholder="New shop, e.g. Bopca Protector Shop" value="${esc(U.name)}"><button class="sm" data-act="shopNew">+ New shop</button></div>
    ${s ? `<div class="g-sec"><div class="row"><b class="grow">${esc(s.name)}</b><button class="sm ${s.open ? 'pri' : ''}" data-act="shopOpen">${s.open ? '✓ Open to players' : 'Closed: open it'}</button><button class="sm warn" data-act="shopDel">Delete</button></div>
      ${(s.stock || []).map(x => `<div class="row"><span class="grow">${esc(x.name)}${x.notes ? ` <span class="muted small">· ${esc(x.notes)}</span>` : ''}</span><label class="small">Price</label><input type="number" min="0" style="width:72px" data-shopf="${x.id}|price" value="${num(x.price)}"><label class="small">Qty</label><input type="number" min="-1" style="width:56px" data-shopf="${x.id}|qty" value="${num(x.qty, -1)}" title="-1 = unlimited"><button class="sm warn" data-act="stockDel" data-id="${x.id}" aria-label="Remove">✕</button></div>`).join('') || '<div class="muted small">No stock yet.</div>'}
      <div class="row" style="margin-top:6px"><input class="grow" data-mf="shop.iname" placeholder="Item name" value="${esc(U.iname)}"><input class="grow" data-mf="shop.inotes" placeholder="What it does, e.g. Heals 5 Health Bar slots." value="${esc(U.inotes)}"></div>
      <div class="row"><label class="small">Price</label><input type="number" min="0" style="width:72px" data-mf="shop.iprice" value="${num(U.iprice)}"><label class="small">Qty</label><input type="number" min="-1" style="width:56px" data-mf="shop.iqty" value="${num(U.iqty, 1)}"><label class="small"><input type="checkbox" data-mf="shop.icons" ${U.icons ? 'checked' : ''}> Consumable</label><span class="grow"></span><button class="sm pri" data-act="stockAdd">+ Add</button></div>
      <div class="row"><span class="muted small grow">Quick stock from the loot pools (set the prices after):</span>${Object.entries(LOOT_TIERS).filter(([, T]) => T.pool).slice(0, 3).map(([k, T]) => `<button class="sm" data-act="stockPool" data-id="${k}">${T.icon} ${T.label}</button>`).join('')}</div></div>` : '<div class="muted small" style="margin-top:8px">Make a shop to start.</div>'}
    <div class="g-sec"><div class="g-h">🏷️ Items players want to sell</div>${offers.length ? offers.map(o => { const c = tok(o.crawlerId), i = c && itemOf(c, o.itemId); return `<div class="row"><span class="grow">${esc(c ? c.name : '?')}: ${esc(i ? i.name : '(gone)')}${o.shopId && shopById(o.shopId) ? ` <span class="muted small">at ${esc(shopById(o.shopId).name)}</span>` : ''}</span><input type="number" min="0" id="offerPrice_${o.id}" style="width:72px" placeholder="gold"><button class="sm pri" data-act="offerBuy" data-id="${o.id}">Buy</button><button class="sm warn" data-act="offerNo" data-id="${o.id}">Refuse</button></div>`; }).join('') : '<div class="muted small">None.</div>'}</div>`;
}
function shopAct(name, id) {
  const U = toolUI.shop, s = shopById(U.sel);
  switch (name) {
    case 'shopNew': { const n = String(U.name || '').trim() || 'Shop'; const x = { id: uid(), name: n, open: false, stock: [] }; mutate(() => { (state.shops = state.shops || []).push(x); }); U.sel = x.id; U.name = ''; renderTool(); return true; }
    case 'shopOpen': if (s) mutate(() => { s.open = !s.open; log(`🛒 ${s.name} is ${s.open ? 'open' : 'closed'}.`); }); renderTool(); return true;
    case 'shopDel': if (s && confirm(`Delete ${s.name}?`)) mutate(() => { state.shops = state.shops.filter(x => x !== s); }); renderTool(); return true;
    case 'stockAdd': { const n = String(U.iname || '').trim(); if (!s || !n) { toast('Name the item first.'); return true; }
      mutate(() => { s.stock.push({ id: uid(), name: n, notes: String(U.inotes || '').trim(), price: Math.max(0, num(U.iprice)), qty: num(U.iqty, 1), consumable: !!U.icons }); }); U.iname = ''; U.inotes = ''; renderTool(); return true; }
    case 'stockDel': if (s) mutate(() => { s.stock = s.stock.filter(x => x.id !== id); }); renderTool(); return true;
    case 'stockPool': { const T = LOOT_TIERS[id]; if (!s || !T) return true; const price = id === 'bronze' ? 10 : id === 'silver' ? 100 : 1000;
      mutate(() => { const used = new Set(); for (let k = 0; k < 4; k++) { const g = pick(T.pool); if (used.has(g)) continue; used.add(g); const x = g(); s.stock.push({ id: uid(), name: x.name, notes: x.notes || '', price, qty: num(x.qty, 1), consumable: !!x.consumable, slot: x.slot || 'none', mods: x.mods }); } }); renderTool(); return true; }
    case 'offerBuy': case 'offerNo': { const o = (state.sellOffers || []).find(x => x.id === id); if (!o) return true; const c = tok(o.crawlerId), i = c && itemOf(c, o.itemId), price = Math.max(0, num(($(`#offerPrice_${id}`) || {}).value));
      if (name === 'offerBuy' && i && !(price >= 0 && ($(`#offerPrice_${id}`) || {}).value !== '')) { toast('Set a price first.'); return true; }
      mutate(() => { state.sellOffers = state.sellOffers.filter(x => x !== o); if (!c || !i) return;
        if (name === 'offerNo') { log(`🛒 No sale: ${c.name}'s ${i.name}.`); return; }
        if (num(i.qty, 1) > 1) i.qty--; else removeFromBag(c, i.id); c.gold = num(c.gold) + price; log(`🛒 ${c.name} sells ${i.name} for ${price} gold.`); });
      renderTool(); return true; }
  }
  return false;
}
document.addEventListener('change', e => { const el = e.target; if (!el || !el.dataset || !el.dataset.shopf || IS_PLAYER) return;
  const [sid, k] = el.dataset.shopf.split('|'), s = shopById(toolUI.shop.sel), x = s && s.stock.find(y => y.id === sid); if (!x) return;
  mutate(() => { x[k] = k === 'qty' ? Math.max(-1, num(el.value, -1)) : Math.max(0, num(el.value)); }); });
invOp = (orig => function (t, op, a = {}) {
  if (!['buy', 'sellJunk', 'offer'].includes(op)) return orig(t, op, a);
  if (!t || t.kind !== 'crawler' || t.dead) return false;
  if (state.combat.active) { toast('Shops don\'t trade during combat.'); return false; }
  if (op === 'sellJunk') { const n = Math.min(num(t.junk), Math.max(0, Math.floor(num(a.n)))); if (n < 1) { toast('No Misc. Junk to sell.'); return false; }
    t.junk -= n; t.gold = num(t.gold) + n; log(`🛒 ${t.name} sells ${n} Misc. Junk for ${n} gold.`); return; }
  const s = shopById(a.shopId); if (!s || !s.open) { toast('That shop is closed.'); return false; }
  if (op === 'buy') { const x = s.stock.find(y => y.id === a.stockId); if (!x) { toast('Sold out.'); return false; }
    if (num(x.qty, -1) === 0) { toast(`${x.name} is sold out.`); return false; }
    if (num(t.gold) < num(x.price)) { toast(`${t.name} needs ${x.price} gold (has ${num(t.gold)}).`); return false; }
    t.gold = num(t.gold) - num(x.price); if (num(x.qty, -1) > 0) x.qty--;
    addToBag(t, { name: x.name, notes: x.notes, consumable: !!x.consumable, slot: x.slot || 'none', mods: x.mods || {}, qty: 1 });
    log(`🛒 ${t.name} buys ${x.name} for ${x.price} gold at ${s.name}.`); return; }
  if (op === 'offer') { const i = itemOf(t, a.itemId); if (!i) { toast('Pick an item to sell.'); return false; }
    if (i.lootBox || i.bondedTo) { toast('Loot boxes are bonded and can\'t be sold.'); return false; }
    if ((state.sellOffers || []).some(o => o.itemId === i.id)) { toast('Already offered.'); return false; }
    (state.sellOffers = state.sellOffers || []).push({ id: uid(), crawlerId: t.id, itemId: i.id, shopId: s.id }); log(`🏷️ ${t.name} offers ${i.name} to ${s.name}. GM: name a price in Shops.`); if (!IS_PLAYER) toast(`${t.name} wants to sell ${i.name}.`); return; }
})(invOp);
function deckShopHTML(t) {
  const shops = (state.shops || []).filter(s => s.open), c = state.combat.active, items = t.inventory.filter(i => !i.lootBox);
  if (!shops.length) return '<div class="muted">No shop is open right now.</div>';
  return `<div class="row chips"><span class="tag">🪙 ${num(t.gold).toLocaleString()} gold</span><span class="tag">🧩 ${num(t.junk)} Misc. Junk</span></div>${c ? '<div class="flag small">Shops don\'t trade during combat.</div>' : ''}
    ${shops.map(s => `<div class="g-sec"><div class="g-h">🛒 ${esc(s.name)}</div>
      ${(s.stock || []).map(x => `<div class="deckRow"><div class="grow"><b>${esc(x.name)}</b> <span class="muted small">×${qtyTxt(x.qty)}</span>${x.notes ? `<div class="muted small">${esc(x.notes)}</div>` : ''}</div><button class="sm pri" data-inv="buy" data-shop="${s.id}" data-stock="${x.id}" ${!c && num(t.gold) >= num(x.price) && num(x.qty, -1) !== 0 ? '' : 'disabled'}>Buy · ${num(x.price).toLocaleString()} g</button></div>`).join('') || '<div class="muted small">Nothing for sale.</div>'}
      ${items.length ? `<div class="row" style="margin-top:6px"><select id="deckOffer_${s.id}" class="grow"><option value="">Sell an item…</option>${items.map(i => `<option value="${i.id}">${esc(i.name)}${num(i.qty, 1) > 1 ? ` ×${i.qty}` : ''}</option>`).join('')}</select><button class="sm" data-inv="offer" data-shop="${s.id}" ${c ? 'disabled' : ''}>Offer (GM sets the price)</button></div>` : ''}</div>`).join('')}
    ${num(t.junk) > 0 ? `<div class="row" style="margin-top:8px"><input type="number" id="deckSellN" min="1" max="${num(t.junk)}" value="${num(t.junk)}" style="width:70px"><span class="grow small">Misc. Junk at 1 gold each</span><button class="sm" data-inv="sellJunk" ${c ? 'disabled' : ''}>Sell Junk</button></div>` : ''}`;
}
if (IS_DECK) document.addEventListener('click', e => { // shop buttons add their own details before the inventory handler sends them
  const b = e.target.closest && e.target.closest('[data-inv="buy"],[data-inv="offer"],[data-inv="sellJunk"]'); if (!b || b.disabled) return;
  e.stopImmediatePropagation();
  const op = b.dataset.inv, a = { op, shopId: b.dataset.shop, stockId: b.dataset.stock };
  if (op === 'offer') { const s = $(`#deckOffer_${b.dataset.shop}`); if (!s || !s.value) return toast('Pick an item to sell.'); a.itemId = s.value; }
  if (op === 'sellJunk') { a.n = num(($('#deckSellN') || {}).value); }
  deckSend('inv', a);
}, true);


/* ---------- v.0279 (GM request): where ammo comes from ----------
   • GM quick refill: a crawler's Inspect (GM) shows a 🎯 row per kind of ammo their Attacks use, with what's left and
     ＋10 / ＋20 buttons (it goes onto their existing stack, or starts one).
   • Ammo in loot: a 💰 loot pile left by a Mob that fought with a bow, crossbow or gun has some of that ammo in it; any other
     pile has a 1-in-3 chance of a handful of something the party shoots. A loot box for a crawler who uses ammo has an
     even chance of some of theirs (more in better boxes).
   • Picking up spent arrows: when a fight ends, each crawler gathers back half the arrows and bolts they shot in it (rounded
     down). Bullets and shells are gone for good.
   • Ammo picked up joins the stack of that kind the crawler already has ("Handgun rounds" go onto Frank's "Bullets").
   (Selling ammo packs in 🛒 Shops is pinned for the shop overhaul.) */
const ammoKindOfItem = i => i && i.slot === 'none' && Object.keys(AMMO_RX).find(k => AMMO_RX[k].test(i.name || '')) || '';
const ammoKindsOf = c => [...new Set((c && c.kind === 'crawler' ? crawlerAttacks(c) : []).map(a => a.ammo).filter(Boolean))];
function ammoGive(c, kind, n) { // onto their stack of that kind, or a new one
  if (!c || !kind || n <= 0) return; const s = ammoStack(c, kind) || (c.inventory || []).find(i => ammoKindOfItem(i) === kind);
  if (s) s.qty = num(s.qty, 1) + n; else addToBag(c, { name: AMMO_NAME[kind], slot: 'none', consumable: true, qty: n, notes: `${kind} ammunition: each ${kind} Attack uses one.`, mods: {} });
}
addToBag = (orig => function (t, item) { // found ammo joins the stack they already have
  const kind = ammoKindOfItem(item);
  if (kind && t && t.kind === 'crawler') { const s = ammoStack(t, kind); if (s && s !== item) { s.qty = num(s.qty, 1) + num(item.qty, 1); return s; } }
  return orig.apply(this, arguments);
})(addToBag);
// ----- GM quick refill -----
function ammoRowHTML(c) {
  const kinds = [...new Set([...ammoKindsOf(c), ...(c.inventory || []).map(ammoKindOfItem).filter(Boolean)])]; if (!kinds.length) return '';
  return `<div class="gunRow">${kinds.map(k => `<span class="gunChip ${ammoLeft(c, k) ? '' : 'empty'}">🎯 <b>${esc((ammoStack(c, k) || {}).name || AMMO_NAME[k])}</b> <i>×${ammoLeft(c, k)}</i><button class="sm" data-act="ammoAdd" data-id="${c.id}|${k}|10">＋10</button><button class="sm" data-act="ammoAdd" data-id="${c.id}|${k}|20">＋20</button></span>`).join('')}</div>`;
}
inspectCrawler = (orig => function (t) { const h = orig.apply(this, arguments); return IS_PLAYER ? h : ammoRowHTML(t) + h; })(inspectCrawler);
act = (orig => function (name, id) {
  if (name === 'ammoAdd') { const [tid, kind, n] = String(id).split('|'), c = tok(tid); if (c && AMMO_NAME[kind]) mutate(() => { ammoGive(c, kind, num(n)); log(`🎯 ${c.name} gets ${n} ${(ammoStack(c, kind) || {}).name || AMMO_NAME[kind]}.`); }); return; }
  return orig.apply(this, arguments);
})(act);
// ----- ammo in loot piles -----
const mobAmmoKind = m => { const s = (m.attacks || []).map(a => `${a.name} ${a.notes || ''}`).join(' ');
  return /shotgun|blunderbuss/i.test(s) ? 'Shotgun' : /\b(gun|pistol|rifle|musket|revolver|handgun|flintlock)\b/i.test(s) ? 'Handgun' : /crossbow/i.test(s) ? 'Crossbow' : /\b(bow|longbow|shortbow|arrow)\b/i.test(s) ? 'Bow' : ''; };
const partyAmmoKinds = () => [...new Set(state.tokens.filter(t => t.kind === 'crawler' && !t.dead).flatMap(ammoKindsOf))];
lootAct = (orig => function (name, id) {
  if (name !== 'lootPiles') return orig.apply(this, arguments);
  const before = new Set((state.drops || []).map(d => d.id)), r = orig.apply(this, arguments);
  const fresh = (state.drops || []).filter(d => !before.has(d.id) && d.item && d.item.pile); if (!fresh.length) return r;
  mutate(() => { for (const d of fresh) {
    const m = state.tokens.find(t => t.kind === 'mob' && t.dead && t.x === d.x && t.y === d.y), own = m && mobAmmoKind(m), party = partyAmmoKinds();
    const kind = own || (party.length && Math.random() < 1 / 3 ? pick(party) : ''); if (!kind) continue;
    const n = own ? dN(2, 6) : dN(1, 6) + 1; d.item.pile.items = d.item.pile.items || []; d.item.pile.items.push(it(AMMO_NAME[kind], { consumable: true, qty: n, notes: `${kind} ammunition: each ${kind} Attack uses one.` }));
    d.item.name = d.item.name.replace(/\)$/, `, ${n} ${AMMO_NAME[kind]})`);
  } });
  return r;
})(lootAct);
// ----- ammo in loot boxes -----
rollLootBox = (orig => function (tierKey, crawler) {
  const box = orig.apply(this, arguments), kinds = ammoKindsOf(crawler);
  if (kinds.length && Math.random() < .5) { const k = pick(kinds), n = dN(2, 6) + 4 * Math.max(0, tierIdx(tierKey));
    box.items.push(it(AMMO_NAME[k], { consumable: true, qty: n, notes: `${k} ammunition: each ${k} Attack uses one.` })); }
  return box;
})(rollLootBox);
// ----- gathering spent arrows and bolts after a fight -----
startRoll = (orig => function (opts) {
  const k = opts && opts.kind === 'attack' && opts.ctx && opts.ctx.attack, c = k && tok(opts.crawlerId), kind = c && ammoKindFor(c, k);
  const err = orig.apply(this, arguments);
  if (!err && state.combat.active && (kind === 'Bow' || kind === 'Crossbow')) { c.spentAmmo = c.spentAmmo || {}; c.spentAmmo[kind] = num(c.spentAmmo[kind]) + 1; }
  return err;
})(startRoll);
act = (orig => function (name) {
  if (name === 'endCombat') for (const c of state.tokens) if (c.kind === 'crawler' && c.spentAmmo) {
    const got = Object.entries(c.spentAmmo).map(([k, n]) => [k, Math.floor(num(n) / 2)]).filter(([, n]) => n > 0);
    got.forEach(([k, n]) => ammoGive(c, k, n)); delete c.spentAmmo;
    if (got.length && !c.dead) { const txt = got.map(([k, n]) => `${n} ${AMMO_NAME[k].toLowerCase()}`).join(' and '); log(`🏹 ${c.name} gathers back ${txt} after the fight.`); deckNote(c, `🏹 You gather back ${txt}.`); }
  }
  return orig.apply(this, arguments);
})(act);

/* ---------- v.0095: Alyssa's gear, and the item part it needed ----------
   New generic effect — { k: 'drNext', amt }: a crawler gets +amt DR against the next attack that deals them damage, then it's gone.
   Who gets it: the crawler the GM has selected as the target (Shift-click / right-click), else the user. As a protective power it
   can be used in Step 2 (as an Interrupt, like the Shield Spell) or Step 4, for 1 Action. */
fxText = (orig => function (f) { return f && f.k === 'drNext' ? `+${num(f.amt, 5)} DR to a crawler against the next attack that deals damage` : orig(f); })(fxText);
applyFx = (orig => function (t, fx, src, target) {
  const rest = [];
  for (const f of fx || []) {
    if (f.k !== 'drNext') { rest.push(f); continue; }
    const sel = tok(state.sel && state.sel.target), who = (target && target.kind === 'crawler' && target) || (sel && sel.kind === 'crawler' && !sel.dead && sel) || t, n = num(f.amt, 5);
    who.buffs = (who.buffs || []).filter(b => b.name !== src);
    who.buffs.push({ name: src, mods: { dr: n }, rounds: null, untilSec: null, nextHit: true, note: `+${n} DR against the next attack that deals damage` });
    log(`🛡️ ${src}: ${who.name} gets +${n} DR against the next attack that deals damage.`); celebrate('🛡️ ' + String(src).toUpperCase(), [`${who.name} · +${n} DR`], '#38bdf8');
  }
  if (rest.length) orig(t, rest, src, target);
})(applyFx);
applyDamage = (orig => function (t, amount, opts) { // the DR counts for this hit, then the buff is spent
  const r = orig(t, amount, opts);
  if (t && num(amount) > 0 && (t.buffs || []).some(b => b.nextHit)) { const used = t.buffs.filter(b => b.nextHit); t.buffs = t.buffs.filter(b => !b.nextHit); return `${r || ''} (${used.map(b => b.name).join(', ')}: +${used.reduce((a, b) => a + num(b.mods && b.mods.dr), 0)} DR used up)`; }
  return r;
})(applyDamage);
powerWhy = (orig => function (t, it) { // protective powers also work as an Interrupt in Step 2
  const why = orig(t, it), c = state.combat;
  if (why && /Step 4/.test(why) && c.active && c.step === 1 && ((it.power && it.power.fx) || []).some(f => f.k === 'drNext')) return num(t.actions) < 1 ? `${t.name} has no Actions left.` : '';
  return why;
})(powerWhy);
// ----- Alyssa's items -----
CAMPAIGN_ITEMS.push(
  { name: 'Enchanted Shield of Let\'s Be Reasonable', slot: 'hand', shield: true, hands: 1, mods: {}, skillMods: { 'Shield Block': 2 },
    notes: '+2 Shield Block. Every 30 hours: a crawler gets +5 DR against the next attack that deals them damage (select them as the target first; otherwise Alyssa).',
    power: { fx: [{ k: 'drNext', amt: 5 }], max: 1, per: 'cooldown', cdHours: 30, left: 1 } },
  { name: 'Sneakers of the Swolbard', slot: 'feet', mods: { con: 2, cha: 1 }, notes: '' },
  { name: 'Baseball Helmet', slot: 'head', mods: { dr: 1 }, notes: '' },
  { name: 'Cloak of the Str', slot: 'accessory', accType: 'cape', mods: { str: 3 }, notes: '' },
  { name: 'Silver Ring of Con', slot: 'accessory', accType: 'ring', mods: { con: 2 }, notes: '' },
  { name: 'Good Healing Potion', slot: 'none', consumable: true, qty: 2, mods: {}, notes: 'Heals 6 Health Bar slots.' },
  { name: 'Crawler Biscuits', slot: 'none', consumable: true, qty: 9, mods: {}, notes: 'Food.' },
  { name: 'Salvaged Material', slot: 'none', qty: 1, mods: {}, notes: 'Crafting material (Workshop).' },
  { name: "Small Wendy's Fry", slot: 'none', consumable: true, qty: 1, mods: {}, notes: 'Food.' },
  { name: 'Taylor Farm Lettuce', slot: 'none', consumable: true, qty: 2, mods: {}, notes: 'Food.' },
);
CAMPAIGN_KITS.Alyssa = { gold: 1048, items: [['Enchanted Shield of Let\'s Be Reasonable', 1], ['Sneakers of the Swolbard', 1], ['Baseball Helmet', 1], ['Cloak of the Str', 1], ['Silver Ring of Con', 1],
  ['Good Healing Potion', 2], ['Bandage', 1], ['Crawler Biscuits', 9], ['Salvaged Material', 1], ["Small Wendy's Fry", 1], ['Taylor Farm Lettuce', 2]] };

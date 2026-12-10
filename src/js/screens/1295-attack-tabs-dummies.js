/* ---------- v.0125 (bug notes): attack list split into ⚡ Hotlist / 📚 Everything else; Playground target dummies ---------- */
// What counts as "on the Hotlist": a weapon in hand or a Hotlist weapon (free swap), a Spell on the Hotlist, a Skill slotted on it,
// and the Mob-style custom attacks. The rest (Spells to Retrieve first, unslotted Skills) goes under 📚.
let deckAtkTab = 'hot';
function atkOnHot(t, k) {
  if (!t || !k) return true;
  if (k.swapId) return true;
  if (/^unarmed combat\b/i.test(k.name || '')) return true; // v.0282 (GM): hands are always equipped: Unarmed Combat never needs a Hotlist slot
  if (/\(spell\)$/i.test(k.name || '')) { const n = k.name.replace(/\s*\(spell\)$/i, ''); return (t.hotbar || []).some(h => h && h.type === 'spell' && low(h.ref) === low(n)); }
  if (k.itemId && heldItems(t).some(i => i.id === k.itemId)) return true;
  if (k.fromSkill) { const n = String(k.name).replace(/\s*\(untrained\)$/i, ''); return (t.hotbar || []).some(h => h && h.type === 'skill' && low(h.ref) === low(n)) || !!k.itemId; }
  return true;
}
function atkInTab(t, k, tab) { const on = atkOnHot(t, k); return (tab || 'hot') === 'all' ? true : (tab || 'hot') === 'hot' ? on : !on; }
function atkTabsHTML(t, deck) {
  const all = crawlerAttacks(t), nHot = all.filter(k => atkOnHot(t, k)).length, nOther = all.length - nHot, cur = deck ? deckAtkTab : (sUI.atkTab || 'hot');
  if (!nOther) return '';
  const B = (k, lab) => deck ? `<button class="sm ${cur === k ? 'pri' : ''}" data-dkatktab="${k}">${lab}</button>` : `<button class="sm ${cur === k ? 'pri' : ''}" data-act="atkTab" data-id="${k}">${lab}</button>`;
  return `<div class="row chips atkTabs" style="margin:2px 0 6px">${B('hot', `⚡ Hotlist (${nHot})`)}${B('other', `📚 Everything else (${nOther})`)}</div>`;
}
act = (orig => function (name, id) { if (name === 'atkTab') { sUI.atkTab = id; return renderSide(); } return orig.apply(this, arguments); })(act);
if (IS_DECK) document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-dkatktab]'); if (!b) return; deckAtkTab = b.dataset.dkatktab; renderDeck(); });

// Playground: target dummies — huge Health Bars, pillow-soft attacks
function pgDummies() {
  const mk = (name, x, y, extra) => { const t = tokenDefaults('mob'); Object.assign(t, { name, x, y, size: 1, color: '#a8a29e', tier: 'mob', type: 'Construct', level: 1, str: 1, int: 1, con: 1, dex: 1, cha: 1,
    hbSlots: 100, hb: 100, slotOverride: 5, dr: '0', move: 0, moveText: '0 (bolted down)', notes: 'Playground target dummy: 100 slots of 5 (500 damage to empty). Refill brings it back.', pgKind: 'dummy' }, extra); state.tokens.push(t); return t; };
  mk('🎯 Training Dummy', 9, 3, { attacks: [{ name: 'Wobble Bonk', hit: 1, dmg: '1', type: 'Bludgeoning', range: 5, notes: 'Practically harmless' }] });
  mk('🛡 Armored Dummy', 9, 7, { dr: '6', attacks: [{ name: 'Rusty Poke', hit: 1, dmg: '1', type: 'Piercing', range: 5, notes: 'DR 6: test Armor-Piercing' }] });
  mk('🔮 Hex Dummy', 9, 11, { resist: 'fire', attacks: [{ name: 'Sparkle Spell', hit: 3, dmg: '1d2', type: 'Force', range: 30, notes: 'A magic attack (for Spell Siphon); resists Fire' }] });
  mk('🎯 Dummy Row 1', 9, 16, { attacks: [{ name: 'Wobble Bonk', hit: 1, dmg: '1', type: 'Bludgeoning', range: 5 }] });
  mk('🎯 Dummy Row 2', 10, 16, { attacks: [{ name: 'Wobble Bonk', hit: 1, dmg: '1', type: 'Bludgeoning', range: 5 }] });
  mk('🎯 Dummy Row 3', 11, 16, { attacks: [{ name: 'Wobble Bonk', hit: 1, dmg: '1', type: 'Bludgeoning', range: 5 }] });
}
pgBuild = (orig => function () { const r = orig.apply(this, arguments); pgDummies(); log('🎯 Target dummies: 100 slots each, near-harmless attacks. A row of three for line attacks (Skewer, Wyvern Shot).'); return r; })(pgBuild);

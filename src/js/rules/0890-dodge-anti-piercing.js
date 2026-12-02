/* ---------- v.0049: Dodge (p. 190) and Anti-Piercing (p. 95) ---------- */
const dodgeBuff = t => { const r = t && t.kind === 'crawler' ? rankOf(t, 'Dodge') : 0; return r >= 10 ? 2 : r >= 1 ? 1 : 0; }; // v.0050 (table ruling): the bonus is +1 from Rank 1, +2 from Rank 10; upgrades don't add up
gearMod = (orig => function (t, k) { return orig(t, k) + (k === 'evade' ? dodgeBuff(t) : 0); })(gearMod);
const isAntiPiercing = i => !!(i && (i.antiPiercing || /anti-?piercing/i.test(`${i.name} ${i.notes}`)));
function apDR(t) { // the DR that still counts against Armor-Piercing damage
  if (!t) return 0;
  if (t.kind !== 'crawler') return t.antiPiercing ? drOf(t) : 0;
  // v.0050 (table ruling, p. 225): one Anti-Piercing piece or Buff makes all worn armor DR count
  if ((t.buffs || []).some(b => /anti-?piercing/i.test(b.name)) || equippedItems(t).some(isAntiPiercing)) return gearDR(t);
  return 0;
}


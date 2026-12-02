/* ---------- Attack mishaps (Major Fail / Critical Fail, p. 80) — GM confirms one or rolls randomly ---------- */
const MISHAPS = {
  'Major Fail': [
    { id: 'drop', name: 'Drops their weapon', fx: 'It lands at their feet; picking it up costs 10 ft of Move (their Step).' },
    { id: 'footing', name: 'Loses footing', fx: 'Falls prone (Take Down): attacks against them have Advantage until they use a Step to stand.' },
    { id: 'stagger', name: 'Overextends', fx: 'Staggered: their next Action can\'t be a Move, an Attack is at Disadvantage, no Step.' },
    { id: 'ammo', name: 'Runs out of ammunition', fx: 'Ranged weapons only: must Retrieve more ammo (1 Action) before firing again.', ranged: true },
  ],
  'Critical Fail': [
    { id: 'ally', name: 'Hits an ally instead', fx: 'The attack\'s damage lands on the nearest ally instead of the target.' },
    { id: 'break', name: 'Weapon breaks', fx: 'The weapon (or tool) is broken and can\'t be used until repaired or replaced.' },
    { id: 'debuff', name: 'Gains a Debuff', fx: 'A random Debuff: Stunned, Staggered, Queasy, Woozy or Take Down.' },
    { id: 'drop', name: 'Flings their weapon away', fx: 'It lands 10 ft away; they must move there and spend their Step to pick it up.' },
  ]
};
function mishapOptions(r) {
  const a = r.ctx && r.ctx.attack, ranged = a && num(a.range, 5) > 10;
  return (MISHAPS[r.tier] || []).filter(m => !m.ranged || ranged);
}
function applyMishap(r, id) {
  const c = tok(r.crawlerId), a = r.ctx && r.ctx.attack, opt = mishapOptions(r).find(m => m.id === id); if (!c || !opt) return false;
  log(`Mishap (${r.tier}) — ${c.name}: ${opt.name}. ${opt.fx}`);
  if (id === 'drop' || id === 'break') {
    const it = (a && a.itemId && itemOf(c, a.itemId)) || heldItems(c)[0];
    if (!it) log(`${c.name} has no weapon in hand — nothing to ${id === 'drop' ? 'drop' : 'break'}.`);
    else if (id === 'drop') dropWeapon(c, it, r.tier === 'Critical Fail');
    else { it.broken = true; unequip(c, it.id); state.fx = { ids: [c.id], color: '#ff5a5f', t: Date.now() }; celebrate('WEAPON BROKEN!', [`${c.name}'s ${it.name} breaks`], '#ff5a5f'); log(`${c.name}'s ${it.name} is broken until repaired.`); }
  }
  if (id === 'footing') log(addDebuff(c, 'Take Down'));
  if (id === 'stagger') log(addDebuff(c, 'Staggered'));
  if (id === 'debuff') log(addDebuff(c, ['Stunned', 'Staggered', 'Queasy', 'Woozy', 'Take Down'][Math.floor(Math.random() * 5)]));
  if (id === 'ally') {
    const allies = state.tokens.filter(t => t.kind === c.kind && t.id !== c.id && !t.dead).sort((x, y) => distFt(c, x) - distFt(c, y));
    const ally = allies[0];
    if (!ally) log(`No ally nearby — the blow goes wide.`);
    else if (a) { const d = rollExpr(a.dmg); if (d) { log(`${c.name}'s ${a.name} hits ${ally.name}: ${a.dmg} = ${d.total} (${d.detail})`); log(applyDamage(ally, d.total, { type: a.type, ap: /armor-piercing/i.test(a.notes || '') })); state.fx = { ids: [ally.id], color: '#ff5a5f', t: Date.now() }; } }
  }
  r.mishapDone = opt.name;
}
function closeRoll() { if (!state.roll) return false; state.roll = null; }


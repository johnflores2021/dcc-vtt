/* ---------- Attack mishaps (Major Fail / Critical Fail, p. 80) — GM confirms one or rolls randomly ---------- */
const MISHAPS = {
  'Major Fail': [
    { id: 'drop', name: 'Drops their weapon', fx: 'It lands at their feet; picking it up costs 10 ft of Move (their Step).' },
    { id: 'footing', name: 'Loses footing', fx: 'Falls prone (Take Down): attacks against them have Advantage until they use a Step to stand.' },
    { id: 'stagger', name: 'Overextends', fx: 'Staggered: their next Action can\'t be a Move, an Attack is at Disadvantage, no Step.' },
    { id: 'ammo', name: 'Runs out of ammunition', fx: 'Ranged weapons only: must Retrieve more ammo (1 Action) before firing again.', ranged: true },
  ],
  'Critical Fail': [ // v.0119: the GM's list (bug note); one is picked at random when the roll is revealed
    { id: 'fumble', name: 'Fumble', fx: 'Drops the weapon at their feet; picking it up uses their Step.', weapon: true },
    { id: 'footing', name: 'Off balance', fx: 'Knocked prone (Take Down): attacks against them have Advantage until they use a Step to stand.' },
    { id: 'open', name: 'Wide open', fx: 'The target gets Advantage on its next attack against them.' },
    { id: 'ally', name: 'Friendly fire', fx: 'The attack hits the nearest ally instead; damage is rolled as normal.' },
    { id: 'lose', name: 'Overextended', fx: 'Loses their next Action (Shocked).' },
    { id: 'wrench', name: 'Wrenched', fx: 'Takes 1d4 damage, ignoring DR.' },
    { id: 'backfire', name: 'Spell backfire', fx: 'The Mana is spent and they\'re Stunned.', spell: true },
    { id: 'jam', name: 'Ammo jam', fx: 'The gun or crossbow jams: their next attack with it needs an Action to clear it first.', gun: true },
  ]
};
function mishapOptions(r) {
  const a = r.ctx && r.ctx.attack, ranged = a && num(a.range, 5) > 10, c = tok(r.crawlerId), spell = !!(a && /\(spell\)/i.test(a.name || ''));
  const weapon = !spell && !!(a && ((a.itemId && itemOf(c, a.itemId)) || (c && heldItems(c).length)));
  const gun = !spell && !!(c && a && typeof ammoKindFor === 'function' && /^(Crossbow|Handgun|Shotgun)$/.test(ammoKindFor(c, a)));
  return (MISHAPS[r.tier] || []).filter(m => (!m.ranged || ranged) && (!m.spell || spell) && (!m.weapon || weapon) && (!m.gun || gun));
}
function applyMishap(r, id) {
  const c = tok(r.crawlerId), a = r.ctx && r.ctx.attack, opt = mishapOptions(r).find(m => m.id === id); if (!c || !opt) return false;
  log(`Mishap (${r.tier}) — ${c.name}: ${opt.name}. ${opt.fx}`);
  if (id === 'fumble') { const it = (a && a.itemId && itemOf(c, a.itemId)) || heldItems(c)[0]; if (it) dropWeapon(c, it, false); else log(`${c.name} has nothing in hand to drop.`); }
  if (id === 'open') { const tg = tok(r.ctx && r.ctx.targetId); if (tg && tg.kind === 'mob') { tg.edge = 'adv'; tg.edgeAuto = state.combat.round + 1; log(`${tg.name} has Advantage on its next attack (+5 DC) — it lasts through next round's Resolve.`); } else if (tg) { tg.advVs = [...new Set([...(tg.advVs || []), c.id])]; } }
  if (id === 'lose') log(addDebuff(c, 'Shocked'));
  if (id === 'wrench') { const d = rollExpr('1d4'); if (d) log(applyDamage(c, d.total, { debuff: true, type: '' }) + ' (Wrenched, no DR)'); }
  if (id === 'backfire') log(addDebuff(c, 'Stunned'));
  if (id === 'jam') { const it = (a && a.itemId && itemOf(c, a.itemId)) || heldItems(c).find(i => /crossbow|handgun|shotgun|pistol|gun/i.test(`${i.skill || ''} ${i.name}`)); if (it) { it.jammed = true; log(`${c.name}'s ${it.name} is jammed.`); } }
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


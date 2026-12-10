/* ---------- v.0096: Frank's gear, and the item parts it needed ----------
   New generic parts:
   • item.resist = 'Acid' (comma list ok): while equipped, that damage type is halved (the same ½ Resistance mobs use, p. 93).
   • onHit { k: 'coinDebuff', list: [..], minTier, text }: on a hit at minTier or better, one of the Debuffs at random (a coin flip for two).
   • Two weapons of the same Skill in hand (two pistols) each get their own Attack card, tagged with the weapon's name.
   • item.pairBonus = { skill, hit, dmg }: when this weapon attacks right after the crawler attacked with ANOTHER weapon of that
     Skill in the same combat round, it gets +hit to hit and +dmg damage. */
// ----- resistance from gear -----
applyDamage = (orig => function (t, amount, opts) {
  if (!t || t.kind !== 'crawler') return orig(t, amount, opts);
  const gear = equippedItems(t).flatMap(i => listOf(i.resist)); if (!gear.length) return orig(t, amount, opts);
  const was = t.resist; t.resist = [...listOf(was), ...gear].join(', ');
  try { return orig(t, amount, opts); } finally { t.resist = was; }
})(applyDamage);
// ----- each held weapon gets its own card; the weapon's name shows on it -----
crawlerAttacks = (orig => function (t, noSwap) {
  const a = orig(t, noSwap); if (!t || t.kind !== 'crawler') return a;
  const out = [...a];
  for (const w of heldItems(t)) { if (!w.skill || a.some(k => k.itemId === w.id)) continue;
    const twin = a.find(k => k.itemId && !k.swapId && low(baseSkillName(k.name)) === low(w.skill) && k.itemId !== w.id);
    if (twin) out.splice(out.indexOf(twin) + 1, 0, { ...twin, itemId: w.id }); }
  return out.map(k => { const w = k.itemId && itemOf(t, k.itemId); return w && !k.swapId ? { ...k, wname: w.name } : k; });
})(crawlerAttacks);
// ----- the pair bonus, and remembering the last shot -----
startRoll = (orig => function (opts) {
  const k = opts && opts.kind === 'attack' && opts.ctx && opts.ctx.attack, c = k ? tok(opts.crawlerId) : null, w = c && k.itemId && itemOf(c, k.itemId), pb = w && w.pairBonus, r = state.combat.round;
  if (pb && state.combat.active && low(baseSkillName(k.name)) === low(pb.skill) /* v.0287: shots only, not a Pistol Whip */ && c.lastShot && c.lastShot.round === r && c.lastShot.itemId !== w.id && low(c.lastShot.skill) === low(pb.skill)) {
    opts = { ...opts, mod: num(opts.mod) + num(pb.hit), modText: [opts.modText, `+${num(pb.hit)} hit / +${num(pb.dmg)} dmg (${w.name} after another ${pb.skill})`].filter(Boolean).join(' · '),
      ctx: { ...opts.ctx, attack: { ...k, dmg: `${k.dmg}+${num(pb.dmg)}` } } };
  }
  const err = orig(opts);
  if (!err && c && state.combat.active && !/whip/i.test(k.name || '')) c.lastShot = { round: r, itemId: k.itemId || '', skill: baseSkillName(k.name) };
  return err;
})(startRoll);
// ----- coin-flip Debuffs on a good hit -----
rollCrawlerDamage = (orig => function () {
  const r = state.roll, ctx = r && r.ctx, c = r && tok(r.crawlerId), t = ctx && tok(ctx.targetId), a = ctx && ctx.attack, tier = r && r.tier;
  const res = orig(); if (res === false || !r || !c || !t || TIER_RANK(tier) < 0) return res;
  const w = a && a.itemId && itemOf(c, a.itemId);
  for (const f of (w && w.onHit) || []) if (f.k === 'coinDebuff' && !t.dead && TIER_RANK(tier) <= TIER_RANK(f.minTier || 'Standard Success')) {
    const list = (f.list || []).filter(n => DEBUFFS[n]); if (!list.length) continue; const n = list[Math.floor(Math.random() * list.length)];
    log(`🎲 ${w.name}${f.text ? `: ${f.text}` : ''} ${list.length === 2 ? 'Coin flip' : `d${list.length}`} → ${n}.`); log(addDebuff(t, n));
    celebrate('🐊 ' + w.name.toUpperCase(), [`${t.name}: ${n}`], '#22c55e');
  }
  return res;
})(rollCrawlerDamage);
// ----- Frank's items -----
CAMPAIGN_ITEMS.push(
  { name: 'Bullets', slot: 'none', consumable: true, qty: 27, weight: 1, mods: {}, notes: 'Handgun ammunition: each Handgun Attack uses one.' },
  { name: 'Flintlock of the Gator', slot: 'hand', skill: 'Handgun', hands: 1, mods: {}, notes: 'On an Amazing Success or Critical Hit it shoots out a crocodile instead of a bullet: coin flip, the target is knocked Prone (Take Down) or gains Sepsis.',
    onHit: [{ k: 'coinDebuff', list: ['Take Down', 'Sepsis'], minTier: 'Amazing Success', text: 'a crocodile bursts out of the barrel!' }] },
  { name: 'Flintlock of the Deathroll', slot: 'hand', skill: 'Handgun', hands: 1, mods: {}, pairBonus: { skill: 'Handgun', hit: 1, dmg: 1 },
    notes: "Reloads itself if it isn't used during a round of combat. Fired as the next Attack after another pistol in the same round: +1 to hit and +1 damage." },
  { name: 'Bronze Gen Pistol', slot: 'hand', skill: 'Handgun', hands: 1, mods: {}, notes: '' },
  { name: 'Croc Skin Bandolier', slot: 'accessory', mods: { dex: 3 }, grantSkills: [{ name: 'Double Tap', rank: 1 }], notes: 'Double Tap Rank 1 while worn.' },
  { name: 'Ring of Dex', slot: 'accessory', accType: 'ring', mods: { dex: 2 }, notes: '' },
  { name: 'Acruba Bush Hat', slot: 'head', mods: {}, resist: 'Acid', notes: 'Resistance to Acid: Acid damage is halved.' },
  { name: 'Scroll of Rootfoot (Rank 5)', slot: 'none', consumable: true, qty: 1, mods: {}, notes: 'Casts Rootfoot at Rank 5 once.' },
  { name: 'Stick of Good Goblin Dynamite', slot: 'none', consumable: true, qty: 1, mods: {}, notes: '2d6 Bludgeoning, 5ft Blast radius +5ft Splash.' },
);
CAMPAIGN_KITS.Frank = { gold: 0, items: [['Flintlock of the Gator', 1], ['Bronze Gen Pistol', 1], ['Flintlock of the Deathroll', 1], ['Croc Skin Bandolier', 1], ['Ring of Dex', 1], ['Acruba Bush Hat', 1],
  ['Bullets', 27], ['Scroll of Rootfoot (Rank 5)', 1], ['Stick of Good Goblin Dynamite', 1], ['Healing Potion', 3], ['Good Healing Potion', 2], ['Bandage', 1], ['Crawler Biscuits', 30]] };

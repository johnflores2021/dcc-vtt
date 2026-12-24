/* ---------- v.0091: Donny's gear, and the item parts it needed ----------
   New generic parts (any item can use them):
   • Special ammo — item.ammo = { kind: 'Bow', debuffs: [..], minTier, explode: { dice, type, area } }. Special arrows are never
     fired by accident: ordinary shots use the plain stack ("Arrows"). Press 🏹 Nock on a special arrow and the crawler's next
     shot fires it (no Action: it's part of the Attack). Its effects land on a hit (debuffs only at minTier or better).
   • Weapon on-hit effects — item.onHit = [{ k: 'statSwap', hours }]: on a hit, two random Stats of the target swap for N hours.
   • A 'note' effect for powers the GM resolves — { k: 'note', text, dice }: logs the text and rolls the dice (e.g. +2d6 to a roll).
     A power made only of notes doesn't need a combat Step and doesn't spend an Action; the GM rules on timing. */
const TIER_RANK = t => ['Critical Hit', 'Amazing Success', 'Standard Success'].indexOf(t); // lower = better; -1 = not a success
// ----- effects -----
fxText = (orig => function (f) {
  if (f && f.k === 'note') return `${f.text || ''}${f.dice ? ` (rolls ${f.dice})` : ''}`;
  if (f && f.k === 'nock') return 'nock it: the next shot fires this arrow';
  return orig(f);
})(fxText);
applyFx = (orig => function (t, fx, src, target) {
  const rest = [];
  for (const f of fx || []) {
    if (f.k === 'note') { const r = f.dice ? rollExpr(f.dice) : null; log(`✨ ${src}: ${f.text || ''}${r ? ` — ${f.dice} = ${r.total} (${r.detail})` : ''}`);
      celebrate('✨ ' + String(src).toUpperCase(), [f.text || '', r ? `${f.dice} = ${r.total}` : ''].filter(Boolean), '#a78bfa'); }
    else if (f.k === 'nock') { /* handled by usePower */ }
    else rest.push(f);
  }
  if (rest.length) orig(t, rest, src, target);
})(applyFx);
const freePower = it => { const fx = (it && it.power && it.power.fx) || []; return fx.length > 0 && fx.every(f => f.k === 'note' || f.k === 'nock'); };
powerWhy = (orig => function (t, it) { const why = orig(t, it); return why && freePower(it) && /In combat|no Actions left/.test(why) ? '' : why; })(powerWhy);
usePower = (orig => function (t, it, target) {
  if (it && it.power && (it.power.fx || []).some(f => f.k === 'nock')) { // nocking: no Action, no charge
    if (t.dead || t.dying != null) { toast(`${t.name} can't act.`); return false; }
    t.nocked = t.nocked === it.id ? null : it.id;
    log(t.nocked ? `🏹 ${t.name} nocks ${it.name}: the next shot fires it.` : `🏹 ${t.name} puts ${it.name} back.`); return true;
  }
  if (!freePower(it)) return orig(t, it, target);
  const a = t.actions, r = orig(t, it, target); t.actions = a; return r; // GM-resolved: no Action spent
})(usePower);
// ----- special ammo -----
ammoStack = (orig => function (c, kind) {
  const n = c && c.nocked && itemOf(c, c.nocked);
  if (n && num(n.qty, 1) > 0 && n.ammo && (n.ammo.kind === kind || (!n.ammo.kind && AMMO_RX[kind].test(n.name)))) return n;
  const plain = (c.inventory || []).filter(i => !specialAmmo(i)); // special arrows only fly when nocked (v.0389: plain arrows tagged as ammo count as plain)
  return orig({ ...c, inventory: plain }, kind);
})(ammoStack);
startRoll = (orig => function (opts) { // remember which ammo this shot used (the ammo wrapper below spends it)
  const c = opts && opts.kind === 'attack' && opts.ctx && opts.ctx.attack ? tok(opts.crawlerId) : null, kind = c ? ammoKindFor(c, opts.ctx.attack) : '';
  const stack = kind ? ammoStack(c, kind) : null;
  if (stack && stack.ammo) opts = { ...opts, ctx: { ...opts.ctx, ammo: { name: stack.name, ...JSON.parse(JSON.stringify(stack.ammo)) } }, modText: [opts.modText, `🏹 ${stack.name}`].filter(Boolean).join(' · ') };
  const err = orig(opts);
  if (!err && stack && c.nocked === stack.id) c.nocked = null;
  return err;
})(startRoll);
rollCrawlerDamage = (orig => function () {
  const r = state.roll, ctx = r && r.ctx, c = r && tok(r.crawlerId), t = ctx && tok(ctx.targetId), a = ctx && ctx.attack, tier = r && r.tier;
  const res = orig(); if (res === false || !r || !c || !t || TIER_RANK(tier) < 0) return res;
  const am = ctx.ammo;
  if (am) {
    if (am.explode && !t.dead) { const x = rollExpr(am.explode.dice || '2d6'); if (x) { log(`💥 ${am.name} explodes on ${t.name}: ${am.explode.dice} = ${x.total} ${am.explode.type || ''} (${x.detail})${am.explode.area ? ` · ${am.explode.area}: GM applies it to anyone else in range` : ''}`);
      log(applyDamage(t, x.total, { type: am.explode.type })); } }
    if ((am.debuffs || []).length && !t.dead && TIER_RANK(tier) <= TIER_RANK(am.minTier || 'Standard Success')) am.debuffs.forEach(n => log(`${am.name}: ${addDebuff(t, n)}`));
  }
  const w = a && a.itemId && itemOf(c, a.itemId);
  for (const f of (w && w.onHit) || []) if (f.k === 'statSwap' && !t.dead) {
    const sh = [...STATS5].sort(() => Math.random() - .5), s1 = sh[0], s2 = sh.slice(1).find(k => st(t, k) !== st(t, s1)) || sh[1], v1 = st(t, s1), v2 = st(t, s2), nm = `${w.name}: ${STAT_NAMES[s1]} ⇄ ${STAT_NAMES[s2]}`;
    t.buffs = (t.buffs || []).filter(b => !String(b.name).startsWith(w.name + ':'));
    t.buffs.push({ name: nm, mods: { [s1]: v2 - v1, [s2]: v1 - v2 }, rounds: null, untilSec: num(state.time.elapsed) + num(f.hours, 1) * 3600, note: `${s1.toUpperCase()} ${v1}→${v2}, ${s2.toUpperCase()} ${v2}→${v1} for ${num(f.hours, 1)} h` });
    log(`🎲 ${w.name}: ${t.name}'s ${STAT_NAMES[s1]} and ${STAT_NAMES[s2]} swap for ${num(f.hours, 1)} hour${num(f.hours, 1) === 1 ? '' : 's'} (${v1} ⇄ ${v2}).`);
  }
  return res;
})(rollCrawlerDamage);
// the nock button reads 🏹 Nock / 🏹 Nocked
deckInvHTML = (orig => function (t, safe) { let h = orig(t, safe); for (const it of t.inventory || []) if (it.ammo && it.power) h = h.replace(`data-inv="power" data-id="${it.id}"`, `data-inv="power" data-id="${it.id}" data-nock="1"`); return h.replace(/(data-nock="1"[^>]*>)⚡ Use/g, (m, a) => a + '🏹 Nock'); })(deckInvHTML);
sheetInv = (orig => function (t) { let h = orig(t); for (const it of t.inventory || []) if (it.ammo && it.power) h = h.replace(new RegExp(`(data-act="itPower" data-id="${it.id}"[^>]*>)⚡ Use`), `$1${t.nocked === it.id ? '🏹 Nocked ✓' : '🏹 Nock'}`); return h; })(sheetInv);
// ----- Donny's items -----
CAMPAIGN_ITEMS.push(
  { name: 'Plain Ole Bow of Dex and Casual Arson', slot: 'hand', skill: 'Bow', hands: 2, mods: { dex: 2, int: 1 },
    notes: 'Modifier — Payload Rigging: can fire modified arrows rigged with explosives, or any object, without taking any negative modifiers.' },
  { name: 'Enchanted Cloak of the Freeman', slot: 'cape', mods: {}, notes: 'Every 30 hours: Misty Step to a party member and add 2d6 to a roll.',
    power: { fx: [{ k: 'note', text: 'Misty Step to a party member (move the token next to them) and add 2d6 to a roll', dice: '2d6' }], max: 1, per: 'cooldown', cdHours: 30, left: 1 } },
  { name: 'Chest Armor', slot: 'torso', armor: 'leather', mods: { dr: 1 }, notes: '' },
  { name: 'Dried Fruit', slot: 'none', consumable: true, qty: 1, mods: {}, notes: 'Food.' },
  { name: 'Tortilla', slot: 'none', consumable: true, qty: 1, mods: {}, notes: 'Food.' },
  { name: 'Arrows', slot: 'none', consumable: true, qty: 19, weight: 1, mods: {}, notes: 'Bow ammunition: each Bow Attack uses one.' },
  { name: 'Arrow of Woozy', slot: 'none', qty: 1, mods: {}, notes: 'Special arrow: on an Amazing Success or better, the target also gains the Queasy Debuff. 🏹 Nock it to fire it on the next shot.',
    ammo: { kind: 'Bow', debuffs: ['Queasy'], minTier: 'Amazing Success' }, power: { fx: [{ k: 'nock' }], max: 0, per: 'unlimited', left: 0 } },
  { name: 'Good Goblin Dynamite Arrow', slot: 'none', qty: 1, mods: {}, notes: 'Special arrow with a stick of Good Goblin Dynamite: on a hit it explodes for 2d6 Bludgeoning (5ft Blast radius +5ft Splash). 🏹 Nock it to fire it on the next shot.',
    ammo: { kind: 'Bow', explode: { dice: '2d6', type: 'Bludgeoning', area: '5ft Blast radius +5ft Splash' } }, power: { fx: [{ k: 'nock' }], max: 0, per: 'unlimited', left: 0 } },
  { name: 'Tactical Eye Patch', slot: 'accessory', mods: {}, skillMods: { Tactics: 1 }, notes: '+1 Tactics. Every 5 hours: cast Puddle Jumper at Rank 5 (no Mana).',
    power: { fx: [{ k: 'spell', spell: 'Puddle Jumper', rank: 5 }], max: 1, per: 'cooldown', cdHours: 5, left: 1 } },
  { name: 'Club of the Randomizer', slot: 'hand', skill: 'Club', hands: 1, mods: {}, notes: "On a hit, two of the target's Stats swap for 1 hour.", onHit: [{ k: 'statSwap', hours: 1 }] },
  { name: 'Gloves of the Bomb Tech', slot: 'gloves', armor: 'leather', mods: {}, skillMods: { 'Improvised Explosive Device': 2 }, notes: '+2 Improvised Explosive Device. Takes only half damage from his own explosives (GM applies).' },
  { name: 'Goblin Dynamite', slot: 'none', consumable: true, qty: 1, mods: {}, notes: '2d6 Bludgeoning, 5ft Blast radius +5ft Splash (Good Goblin Dynamite stats: change if his is a different grade).' },
  { name: 'Bandage', slot: 'none', consumable: true, qty: 1, mods: {}, notes: 'Spend an Action to remove the Blood Trail Debuff.' },
  { name: 'Rope (50 ft)', slot: 'none', qty: 1, mods: {}, notes: '' },
  { name: 'Explosive Material', slot: 'none', qty: 4, mods: {}, tags: ['volatile'], notes: 'Volatile component for crafting explosives (Workshop).' },
);
CAMPAIGN_KITS.Donny = { gold: 1290, items: [['Club of the Randomizer', 1], ['Plain Ole Bow of Dex and Casual Arson', 1], ['Enchanted Cloak of the Freeman', 1], ['Chest Armor', 1], ['Tactical Eye Patch', 1], ['Gloves of the Bomb Tech', 1],
  ['Arrows', 19], ['Arrow of Woozy', 1], ['Good Goblin Dynamite Arrow', 1], ['Goblin Dynamite', 1], ['Explosive Material', 4], ['Healing Potion', 2], ['Mana Potion', 1],
  ['Bandage', 1], ['Dried Fruit', 1], ['Tortilla', 1], ['Rope (50 ft)', 1]] };

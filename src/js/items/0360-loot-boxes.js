/* ---------- v.0057: Boss Boxes by Boss tier, and themed loot boxes (p. 21–22) ---------- */
// Every Boss earns a Boss Box whose tier matches the Boss (p. 22). The book says Boss Boxes give better loot than a normal box of
// the same tier without giving numbers; our version adds one more magic item roll (a Bronze Boss Box adds one more pool item).
const BOSS_BOX = { Neighborhood: 'bronze', Borough: 'silver', City: 'gold', Province: 'platinum', Country: 'legendary', Floor: 'celestial' };
const BASIC_WEAPONS = ['Dagger', 'Club', 'Axe', 'Spear', 'Machete', 'Crowbar'];
const junkBundle = () => it('Misc. Junk bundle', { notes: 'Adds 2d6 Misc. Junk when the box is opened.', junkBundle: true });
// Themed boxes: the tier sets the value, the theme adds an item in its style (two for Platinum and up). The book describes each theme
// in a line; the items are our own picks, and the GM can remove or add items before handing the box over.
const LOOT_THEMES = {
  adventurer: { label: 'Adventurer', icon: '🧭', why: 'Catch-all starter loot', pool: [() => it('Rope (50 feet)'), () => it('Crawler Biscuits', { consumable: true, qty: 10 }), () => potion('Healing Potion', 'Heals 5 Health Bar slots.'), () => it('Torches', { consumable: true, qty: 10, notes: 'Bright light 20 ft, dim light 20 ft more. Burns about an hour.' }), () => { const k = Math.floor(Math.random() * 5); return { name: `Cheap ${['Helmet', 'Chest Plate', 'Arm Guards', 'Shin Guards', 'Boots'][k]}`, slot: ['head', 'torso', 'arms', 'legs', 'feet'][k], mods: { dr: 1 }, notes: 'Plain armor, +1 Damage Resistance.' }; }, () => it(`Plain ${pick(BASIC_WEAPONS)}`, { slot: 'hand', notes: 'An ordinary weapon.' })] },
  assassin: { label: "Assassin's", icon: '🗡️', why: 'Smooth, quiet NPC kills', pool: [() => it('Vial of Poison', { consumable: true, qty: 2, notes: 'Coat a blade: the next hit also applies Poisoned. GM rules the details.' }), () => it('Smoke Bomb', { consumable: true, qty: 2, notes: 'Smoke fills a 10 ft area for 1 round. GM rules the cover.' }), () => potion('Potion of +1 Skill (Permanent)', 'Permanently gain +1 Rank in a Skill.'), () => it('Silent Dagger', { slot: 'hand', notes: 'Makes no sound when it strikes.' })] },
  asshole: { label: "Asshole's", icon: '🖕', why: 'Doing asshole-ish things', pool: [() => it('Whoopee Cushion', { notes: 'Does what you think.' }), () => it('Flaming Bag of Dog Crap', { consumable: true, notes: 'For a doorstep near you.' }), () => it('Rude Greeting Card', { notes: 'Plays an insult when opened. The GM writes it.' }), () => it('Scratcher ticket', { consumable: true, notes: 'GM decides the prize. Probably a bad one.' })] },
  crafter: { label: "Crafter's", icon: '🛠️', why: 'Building cool stuff', pool: [junkBundle, () => it('Magic Paper', { notes: 'For Scroll-writing.' }), () => it('Tool Kit', { notes: 'Tools for crafting projects.' }), () => it('Rare Material', { notes: 'A valuable crafting material. The GM names it; it sells for a lot of gold.' })] },
  goblin: { label: 'Goblin', icon: '🧨', why: 'Impressive use of explosives', pool: [() => it('Stick of Basic Dynamite', { consumable: true, qty: 2, notes: '1d6 Bludgeoning, 0ft Blast radius +5ft Splash.' }), () => it('Stick of Good Goblin Dynamite', { consumable: true, notes: '2d6 Bludgeoning, 5ft Blast radius +5ft Splash.' }), () => it('Fuse Cord (10 feet)', { notes: 'For rigging explosives.' })] },
  looter: { label: 'Looter', icon: '💰', why: 'Grabbing and looting', goldX: 2, pool: [junkBundle, () => it('Scratcher ticket', { consumable: true, notes: 'GM decides the prize.' })] },
  luckyBastard: { label: 'Lucky Bastard', icon: '🍀', why: 'Pulling off the impossible', pool: [() => it('Gambling Chip', { consumable: true, notes: 'Every chip does something different. GM decides.' }), () => it('Scratcher ticket', { consumable: true, notes: 'GM decides the prize.' })] },
  luckyBitch: { label: 'Lucky Bitch', icon: '🎰', why: 'Saved by luck while being punished', pool: [() => it('Gambling Chip', { consumable: true, notes: 'Every chip does something different. GM decides.' }), () => it('Scratcher ticket', { consumable: true, notes: 'GM decides the prize.' })] },
  mechanic: { label: "Mechanic's", icon: '🔧', why: 'Building or modding a ride', pool: [() => it('Tool Kit', { notes: 'Tools for crafting projects.' }), () => it('Vehicle Parts', { notes: 'Parts for a ride. The GM decides what they fit.' }), junkBundle] },
  pet: { label: 'Pet', icon: '🐾', why: 'Pet-themed achievements', pool: [() => it('Pet Biscuits', { consumable: true, qty: 10, notes: 'Pet food.' }), () => potion('Heal Pet Potion', 'Heals a pet 5 Health Bar slots.'), () => it('Scroll of Heal Critter', { consumable: true, notes: 'One shot, no Mana casting.' })] },
  quest: { label: 'Quest', icon: '📜', why: 'Finishing a Quest (pick the tier by difficulty)', pool: [] },
  savage: { label: 'Savage', icon: '🩸', why: 'A first crawler kill', pool: [() => it('Crawler Tracker', { notes: 'Points toward the nearest other crawler. The GM rules the range.' }), () => it('Vial of Poison', { consumable: true, qty: 2, notes: 'Coat a blade: the next hit also applies Poisoned. GM rules the details.' }), () => it('Wicked Knife', { slot: 'hand', notes: 'A nasty blade.' })] },
  survivor: { label: "Survivor's", icon: '❤️‍🩹', why: 'Barely surviving a fight', pool: [() => potion('Healing Potion', 'Heals 5 Health Bar slots.', 2), () => potion('Good Healing Potion', 'Heals 6 Health Bar slots.'), () => it('Bandages', { consumable: true, qty: 3, notes: 'Spend an Action to remove the Blood Trail Debuff.' }), () => potion('Poison Antidote', 'Cures Poisoned.')] } };
tidy = (orig => function () { orig(); if (IS_PLAYER) return; // when a Boss dies, remind the GM once that a Boss Box is due
  state.tokens.forEach(t => { if (isBoss(t) && t.dead && !t.bossBoxed && !t.bossNoted && BOSS_BOX[t.tier]) { t.bossNoted = true; toast(`👑 ${t.name} is dead: a ${boxName(BOSS_BOX[t.tier], { boss: true })} is due. GM Tools → Loot Box Generator.`); } });
})(tidy);
const boxName = (tierKey, o = {}) => `${(LOOT_TIERS[tierKey] || LOOT_TIERS.bronze).label} ${o.boss ? 'Boss' : (LOOT_THEMES[o.theme] || {}).label || 'Loot'} Box`;
const MAGIC_ADJ = ['Psychotic', 'Slippery', 'Moist', 'Screaming', 'Caffeinated', 'Feral', 'Unhinged', 'Questionable', 'Luminous', 'Cursed', 'Elbow-Walking', 'Self-Mutilating'];
const MAGIC_WHO = ['Bugaboo', 'Goblin', 'Bopca', 'Llama', 'Turkey', 'Mimic', 'Shamanka', 'Warlord', 'Rat-King', 'Perv', 'Raggle Rouser', 'Barflie'];
const MAGIC_WEAPON = ['Dagger', 'Club', 'Axe', 'Warhammer', 'Longsword', 'Rapier', 'Crossbow', 'Bow', 'Spear'];
const MAGIC_CLOTH = [['Boots', 'feet'], ['Jacket', 'torso'], ['Elbow Pads', 'arms'], ['Leggings', 'legs'], ['Skullcap', 'head'], ['Trenchcoat', 'torso'], ['Gloves', 'gloves'], ['Bandana', 'head']];
const MAGIC_ACC = ['Ring', 'Bracelet', 'Tattoo', 'Patch', 'Belt', 'Amulet', 'Collar', 'Pin', 'Plume'];
const UNCOMMON_TYPES = ['Fire', 'Ice', 'Electric', 'Necrotic', 'Acid', 'Sonic', 'Psychic', 'Poison', 'Holy'];
const T42 = ["GM's choice", 'Interacts with a god', 'The thing is intelligent', 'Summons minions to fight for you', 'Mimics something from the encounter where the box was earned', "Player's choice (with GM approval)"];
function statX(tier, crawler, stat) { return tier.statPct ? Math.max(1, Math.floor(num(crawler ? crawler[stat] : 10) * tier.statPct / 100)) : tier.statX(); }
function magicItem(tierKey, crawler) { // Tables 38–42
  const T = LOOT_TIERS[tierKey], t38 = dN(1, 6), kind = t38 <= 2 ? 'weapon' : t38 <= 4 ? 'clothing' : 'accessory';
  const cl = pick(MAGIC_CLOTH), noun = kind === 'weapon' ? pick(MAGIC_WEAPON) : kind === 'clothing' ? cl[0] : pick(MAGIC_ACC);
  const o = { name: '', slot: kind === 'weapon' ? 'hand' : kind === 'clothing' ? cl[1] : 'accessory', accType: kind === 'accessory' ? noun.toLowerCase() : '', mods: {}, grantSkills: [], grantSpells: [], notes: '', lines: [`Table 38: ${t38} → ${kind === 'weapon' ? 'Enchanted Mundane Item or Weapon' : kind === 'clothing' ? 'Enchanted Clothing' : 'Enchanted Accessory'}`] };
  const skills = CATALOG.skills.filter(d => !d.passive), passives = CATALOG.skills.filter(d => d.passive);
  for (let i = 0; i < T.rolls; i++) {
    const r = dN(1, 6), tab = kind === 'weapon' ? 39 : kind === 'clothing' ? 40 : 41;
    if (r === 6) { const u = dN(1, 6), mult = T.rolls - i; o.lines.push(`Table ${tab}: 6 → Something Unique. Table 42: ${u} → ${T42[u - 1]}${mult > 1 ? ` (about ×${mult} as powerful)` : ''}`); o.notes += `Unique: ${T42[u - 1]}${mult > 1 ? ` (×${mult} power)` : ''}. `; o.unique = T42[u - 1]; break; }
    if (r === 1) { const s = pick(STATS5), v = statX(T, crawler, s); o.mods[s] = num(o.mods[s]) + v; o.lines.push(`Table ${tab}: 1 → +${v} ${STAT_NAMES[s]}`); continue; }
    if (r === 2) { const d = kind === 'weapon' && skillDef(noun) ? skillDef(noun) : pick(skills), v = T.skillX(); o.grantSkills.push({ name: d.n, rank: v }); o.lines.push(`Table ${tab}: 2 → +${v} ${d.n}`); continue; }
    if (r === 3) { const b = pick(BUFF_PRESETS.filter(x => Object.keys(x.mods).length)); Object.entries(b.mods).forEach(([k, v]) => { o.mods[k] = num(o.mods[k]) + v; }); o.lines.push(`Table ${tab}: 3 → Buff: ${b.name} (${modText(b.mods)})`); continue; }
    if (r === 4) {
      if (kind === 'weapon') { const d = pick(passives), rk = Math.max(1, F()); o.grantSkills.push({ name: d.n, rank: rk }); o.lines.push(`Table 39: 4 → Passive Skill ${d.n} at Rank ${rk} (= Floor)`); }
      else if (kind === 'clothing') { const ty = pick(UNCOMMON_TYPES); o.notes += `Resistance: ${ty}. `; o.lines.push(`Table 40: 4 → Resistance to ${ty}`); }
      else { const rr = pick(['Recovery (heal all Health Bar slots)', 'Restore (full Mana)']); o.notes += `External Buff: ${rr}, once per Floor. `; o.lines.push(`Table 41: 4 → ${rr} once per Floor`); }
      continue;
    }
    if (r === 5) {
      if (kind === 'clothing') { o.mods.dr = num(o.mods.dr) + 1; o.lines.push('Table 40: 5 → +1 Damage Resistance'); }
      else { const sp = pick(CATALOG.spells), rk = T.skillX(); o.grantSpells.push({ name: sp.n, rank: rk }); o.notes += `Inherent Spell ${sp.n} R${rk}: no Mana, cooldown about ${rk * 2} hours. `; o.lines.push(`Table ${tab}: 5 → Inherent Spell ${sp.n} (Rank ${rk})`); }
    }
  }
  o.name = `${['gold', 'platinum', 'legendary'].includes(tierKey) ? 'Enchanted ' : ''}${noun} of the ${pick(MAGIC_ADJ)} ${pick(MAGIC_WHO)}`;
  o.notes = (o.notes + `From a ${T.label} loot box.`).trim(); return o;
}
function rollLootBox(tierKey, crawler, o = {}) { // v.0057: o.boss = a Boss Box, o.theme = a LOOT_THEMES key
  const T = LOOT_TIERS[tierKey], th = !o.boss && LOOT_THEMES[o.theme], items = [];
  if (T.rolls) items.push(magicItem(tierKey, crawler));
  if (o.boss && T.rolls) items.push(magicItem(tierKey, crawler)); // a Boss Box: one more magic item
  const n = dN(1, 2) + (T.rolls ? 0 : 1) + (o.boss && !T.rolls ? 1 : 0), used = new Set(); // v.0048: a Bronze box rolls one extra pool item in place of the magic roll
  for (let i = 0; i < n; i++) { let g, tries = 0; do { g = pick(T.pool); tries++; } while (used.has(g) && tries < 9); used.add(g); items.push(g()); }
  if (th && th.pool.length) { const used2 = new Set(); for (let i = 0; i < (tierIdx(tierKey) >= 3 ? 2 : 1); i++) { let g, tries = 0; do { g = pick(th.pool); tries++; } while (used2.has(g) && tries < 9); used2.add(g); items.push({ ...g(), themed: th.label }); } }
  if (tierKey === 'silver' && Math.random() < .35) { const s = pick(STATS5); items.push({ name: `Silver Ring of +2 ${STAT_NAMES[s]}`, slot: 'accessory', accType: 'ring', mods: { [s]: 2 } }); }
  if (tierKey === 'gold' && Math.random() < .35) { const s = pick(STATS5); items.push({ name: `Golden Ring of +3 ${STAT_NAMES[s]}`, slot: 'accessory', accType: 'ring', mods: { [s]: 3 } }); }
  return { tier: tierKey, gold: T.gold() * (th && th.goldX || 1), items, boss: !!o.boss, theme: th ? o.theme : '', name: boxName(tierKey, o) };
}
const tierIdx = k => Math.max(0, Object.keys(LOOT_TIERS).indexOf(k));
const lootLine = i => `${esc(i.name)}${i.qty > 1 ? ` ×${i.qty}` : ''}${itemSummary(normItem(i)) ? ` <span class="ok">· ${esc(itemSummary(normItem(i)))}</span>` : ''}${i.notes ? ` <span class="muted">· ${esc(i.notes)}</span>` : ''}`;
function giveItems(t, box) { box.items.forEach(i => { const { lines, themed, ...rest } = i; if (rest.junkBundle) { t.junk = num(t.junk) + dN(2, 6); return; } t.inventory.push(normItem({ id: uid(), ...rest })); }); t.gold = num(t.gold) + num(box.gold); } // v.0057: a Misc. Junk bundle goes straight into Junk
const lootBoxesOf = t => (t.inventory || []).filter(i => i.lootBox);
function openLootBox(t, iid) {
  const b = t.inventory.find(i => i.id === iid); if (!b || !b.lootBox) return false;
  if (!inSaferoom(t)) { toast(`${t.name} has to be in a saferoom to open a loot box.`); return false; }
  t.inventory = t.inventory.filter(i => i !== b); giveItems(t, b.lootBox);
  const T = LOOT_TIERS[b.lootBox.tier] || LOOT_TIERS.bronze, bn = b.lootBox.name || `${T.label} Loot Box`;
  log(`${t.name} opens a ${bn}: ${b.lootBox.items.map(i => i.name).join(', ')}${b.lootBox.gold ? `, ${b.lootBox.gold} gold` : ''}.`);
  celebrate(bn.toUpperCase(), [t.name, b.lootBox.items.map(i => i.name).slice(0, 3).join(' · ') + (b.lootBox.gold ? ` · ${b.lootBox.gold.toLocaleString()} gold` : '')], T.color);
  return true;
}
const MOB_GOLD = [null, null, '1d6', '2d4', '2d6', '2d8']; // per floor (p. 215)
function lootHTML() {
  const L = toolUI.loot, crew = state.tokens.filter(t => t.kind === 'crawler' && !t.dead);
  if (!crew.some(t => t.id === L.who)) L.who = crew[0] ? crew[0].id : '';
  const who = tok(L.who), T = LOOT_TIERS[L.tier];
  const dead = state.tokens.filter(t => t.kind === 'mob' && t.dead && !t.looted && inScene(t));
  const boxes = crew.flatMap(c => lootBoxesOf(c).map(b => ({ c, b })));
  return `<div class="g-k">🎁 GM TOOLS</div><h2 class="g-t">Loot Box Generator</h2><div class="g-tag">Book p. 215–220 · Tables 38–42 · open boxes only in a saferoom</div>
    <div class="row"><label>Award to</label><select data-mf="loot.who">${crew.map(t => `<option value="${t.id}" ${t.id === L.who ? 'selected' : ''}>${esc(t.name)} (Lvl ${t.level} · ${num(t.gold).toLocaleString()} gold)</option>`).join('') || '<option>No crawlers</option>'}</select></div>
    <div class="tierRow">${Object.entries(LOOT_TIERS).map(([k, x]) => `<button class="tierBtn ${L.tier === k ? 'on' : ''}" style="--tc:${x.color}" data-act="lootTier" data-id="${k}">${x.icon} ${x.label}<i>${x.rolls ? x.rolls + ' magic roll' + (x.rolls > 1 ? 's' : '') : 'mundane'} · ${x.goldTxt}</i></button>`).join('')}</div>
    <div class="row"><label>Box type</label><select data-mf="loot.theme" title="Themed boxes (p. 21–22): the tier sets the value, the type adds an item in its style"><option value="">Standard</option>${Object.entries(LOOT_THEMES).map(([k, x]) => `<option value="${k}" ${L.theme === k ? 'selected' : ''}>${x.icon} ${esc(x.label)} — ${esc(x.why)}</option>`).join('')}</select></div>
    ${bossBoxHTML(who)}
    ${L.box ? `<div class="lootBox" style="--tc:${T.color}"><div class="row"><b class="grow">${L.box.boss ? '👑' : (LOOT_THEMES[L.box.theme] || T).icon} ${esc(L.box.name || T.label + ' Loot Box')}</b><span class="gold">🪙 ${num(L.box.gold).toLocaleString()} gold</span><button class="sm" data-act="lootRoll">🎲 Reroll</button></div>
      ${L.box.items.map((i, ix) => `<div class="lootItem"><div class="row"><span class="grow">${lootLine(i)}</span><button class="sm warn" data-act="lootDrop" data-id="${ix}" aria-label="Remove">✕</button></div>${i.lines ? `<div class="rolls">${i.lines.map(esc).join('<br>')}</div>` : ''}</div>`).join('')}
      <div class="row"><input class="grow" data-mf="loot.custom" placeholder="Add an item by hand…" value="${esc(L.custom || '')}"><button class="sm" data-act="lootAdd">+ Add</button></div>
      <div class="row" style="margin-top:8px"><button class="pri" data-act="lootAward" data-id="sealed" ${who ? '' : 'disabled'}>🎁 Give the sealed box to ${who ? esc(who.name) : '…'}</button><button data-act="lootAward" data-id="open" ${who ? '' : 'disabled'}>Give the contents directly</button></div></div>`
      : `<div class="row"><button class="pri" data-act="lootRoll">🎲 Roll a ${esc(boxName(L.tier, { theme: L.theme }))}</button><span class="muted small">Typically one magic item or scroll, a consumable or two, plus gold.</span></div>`}
    <div class="g-sec"><div class="g-h">📦 Unopened boxes</div>${boxes.length ? boxes.map(({ c, b }) => `<div class="row"><span class="grow">${esc(c.name)} · ${esc(b.name)}</span>${inSaferoom(c) ? `<button class="sm pri" data-act="lootOpen" data-id="${c.id}|${b.id}">Open</button>` : '<span class="muted small">needs a saferoom</span>'}</div>`).join('') : '<div class="muted small">None waiting.</div>'}</div>
    <div class="g-sec"><div class="g-h">💀 Loot the fallen (p. 215)</div>
      ${dead.length ? `<div class="small">${dead.length} dead mob${dead.length > 1 ? 's' : ''} on this map: ${dead.map(t => esc(t.name)).join(', ')}. Each carries 1d6 Misc. Junk and ${MOB_GOLD[Math.min(5, F())] ? MOB_GOLD[Math.min(5, F())] + ' gold' : 'no gold on Floor 1'} — rolled once and multiplied by the bodies. Bosses drop a map.</div>
        <div class="row"><button class="sm pri" data-act="lootMobs" ${who ? '' : 'disabled'}>Loot them all for ${who ? esc(who.name) : '…'}</button></div>` : '<div class="muted small">No unlooted bodies on this map.</div>'}</div>`;
}
function bossBoxHTML(who) { // v.0057: dead Bosses still owed a Boss Box (p. 22)
  const due = state.tokens.filter(t => isBoss(t) && t.dead && !t.bossBoxed && BOSS_BOX[t.tier]);
  if (!due.length) return '';
  return `<div class="g-sec"><div class="g-h">👑 Boss Boxes due (p. 22)</div>${due.map(b => { const T = LOOT_TIERS[BOSS_BOX[b.tier]];
    return `<div class="row"><span class="grow">${esc(b.name)} <span class="muted small">${esc(b.tier)} Boss →</span> <b style="color:${T.color}">${T.icon} ${esc(boxName(BOSS_BOX[b.tier], { boss: true }))}</b></span>
      <button class="sm pri" data-act="bossBoxAll" data-id="${b.id}" title="Roll a separate sealed Boss Box for each living crawler">One for each crawler</button>
      <button class="sm" data-act="bossBoxRoll" data-id="${b.id}" ${who ? '' : 'disabled'} title="Roll it below so you can look it over before giving it">Roll for ${who ? esc(who.name) : '…'}</button>
      <button class="sm" data-act="bossBoxSkip" data-id="${b.id}" title="No box for this one">✕</button></div>`; }).join('')}</div>`;
}
function lootAct(name, id) {
  const L = toolUI.loot, who = tok(L.who);
  switch (name) {
    case 'lootTier': L.tier = id; L.box = null; renderTool(); return true;
    case 'lootRoll': L.box = L.box && L.box.boss ? { ...rollLootBox(L.box.tier, who, { boss: true }), fromBoss: L.box.fromBoss } : rollLootBox(L.tier, who, { theme: L.theme }); renderTool(); return true;
    case 'bossBoxRoll': { const b = tok(id); if (!b || !BOSS_BOX[b.tier]) return true; L.tier = BOSS_BOX[b.tier]; L.box = { ...rollLootBox(L.tier, who, { boss: true }), fromBoss: b.id }; renderTool(); return true; }
    case 'bossBoxAll': { const b = tok(id), crew = state.tokens.filter(t => t.kind === 'crawler' && !t.dead); if (!b || !BOSS_BOX[b.tier] || !crew.length) return true;
      const tier = BOSS_BOX[b.tier], T = LOOT_TIERS[tier], nm = boxName(tier, { boss: true });
      mutate(() => { crew.forEach(c => c.inventory.push(normItem({ id: uid(), name: nm, notes: `For killing ${b.name}. Open it in a saferoom.`, lootBox: rollLootBox(tier, c, { boss: true }) }))); b.bossBoxed = true;
        log(`${crew.map(c => c.name).join(', ')} each receive a ${nm} for killing ${b.name}.`); });
      celebrate(nm.toUpperCase(), [`${b.name} is dead`, `A box for each crawler · open it in a saferoom`], T.color); renderTool(); return true; }
    case 'bossBoxSkip': { const b = tok(id); if (b) mutate(() => { b.bossBoxed = true; }); renderTool(); return true; }
    case 'lootDrop': if (L.box) L.box.items.splice(num(id), 1); renderTool(); return true;
    case 'lootAdd': if (L.box && (L.custom || '').trim()) { L.box.items.push({ name: L.custom.trim(), notes: 'Added by the GM.' }); L.custom = ''; } renderTool(); return true;
    case 'lootAward': { if (!who || !L.box) return true; const T = LOOT_TIERS[L.box.tier], { fromBoss, ...box } = L.box, nm = box.name || `${T.label} Loot Box`, boss = fromBoss && tok(fromBoss);
      mutate(() => { if (id === 'sealed') { who.inventory.push(normItem({ id: uid(), name: nm, notes: `${boss ? `For killing ${boss.name}. ` : ''}Open it in a saferoom.`, lootBox: box })); log(`${who.name} receives a ${nm}${boss ? ` for killing ${boss.name}` : ''}.`); }
        else { giveItems(who, box); log(`${who.name} receives: ${box.items.map(i => i.name).join(', ')}${box.gold ? `, ${box.gold} gold` : ''}.`); }
        if (boss) boss.bossBoxed = true; });
      if (id === 'sealed') celebrate(nm.toUpperCase(), [`${who.name} earned a ${nm}`, 'Open it in a saferoom'], T.color);
      L.box = null; renderTool(); return true; }
    case 'lootOpen': { const [cid, bid] = id.split('|'), c = tok(cid); if (c) mutate(() => openLootBox(c, bid)); renderTool(); return true; }
    case 'lootMobs': { if (!who) return true; const dead = state.tokens.filter(t => t.kind === 'mob' && t.dead && !t.looted && inScene(t)); if (!dead.length) return true;
      const n = dead.reduce((a, x) => a + Math.max(1, num(x.swarm, 1)), 0), junk = dN(1, 6) * n, gx = MOB_GOLD[Math.min(5, F())], g = gx ? (rollExpr(gx) || { total: 0 }).total * n : 0;
      mutate(() => { dead.forEach(t => { t.looted = true; }); who.junk = num(who.junk) + junk; who.gold = num(who.gold) + g;
        const maps = [];
        dead.forEach(t => { if (t.tier === 'Neighborhood') maps.push(it('Neighborhood Map', { notes: `From ${t.name}. Grinding 5+ hours gives +1 hour (p. 215).` })); if (t.tier === 'Borough') maps.push(it('Borough Field Guide', { notes: `From ${t.name}. Grinding 5+ hours gives +2 hours (p. 216).` })); /* v.0048: every Boss drops a map (p. 215); the book only defines the grinding bonus for the first two tiers */ if (isBoss(t) && !['Neighborhood', 'Borough'].includes(t.tier)) maps.push(it(`${t.tier} Map`, { notes: `From ${t.name}. A ${t.tier} Boss map; the GM sets what it shows (p. 215).` })); });

        maps.forEach(m => who.inventory.push(normItem({ id: uid(), ...m })));
        log(`${who.name} loots ${n} bod${n > 1 ? 'ies' : 'y'}: ${junk} Misc. Junk${g ? `, ${g} gold` : ''}${maps.length ? `, ${maps.map(m => m.name).join(', ')}` : ''}.`); });
      renderTool(); return true; }
  }
  return false;
}


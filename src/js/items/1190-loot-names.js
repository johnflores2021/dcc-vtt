/* ---------- v.0085: loot names come from what the item actually does ----------
   Name = [Enchanted] [adjective from the biggest stat/DR/… bonus] [Fireproof…] <noun> <suffix from its headline feature>.
   Suffix priority: a Spell it casts or grants → "of Fireball"; a power (heal/mana/timed boost/light/debuff); the biggest Skill bonus
   → "of the Liar" (Deception) / "of the Moist Sneak"; otherwise the old flavor "of the Feral Goblin". Item Maker: ✨ Name it. */
const NAME_STAT = { str: ['Strong', 'Mighty', 'Beefcake'], int: ['Clever', 'Big-Brained', 'Genius'], con: ['Hardy', 'Iron-Gut', 'Unkillable'], dex: ['Nimble', 'Twitchy', 'Greased-Lightning'],
  cha: ['Charming', 'Smooth-Talking', 'Irresistible'], dr: ['Sturdy', 'Reinforced', 'Bunker-Grade'], mp: ['Mana-Soaked', 'Mana-Soaked', 'Overflowing'], hit: ['Accurate', 'Deadeye', 'Unerring'],
  dmg: ['Nasty', 'Brutal', 'Devastating'], evade: ['Dodgy', 'Slippery', 'Untouchable'] };
const NAME_SKILL = { Deception: 'Liar', Stealth: 'Sneak', 'Hide In Shadows': 'Shadow', Perception: 'Watcher', Intimidate: 'Bully', Persuasion: 'Smooth-Talker', Diplomacy: 'Diplomat',
  Negotiation: 'Haggler', Lockpicking: 'Burglar', 'Sleight Of Hand': 'Pickpocket', 'First Aid': 'Medic', Cooking: 'Chef', Climbing: 'Climber', Swimming: 'Swimmer', Running: 'Sprinter',
  Jumping: 'Leaper', Tracking: 'Tracker', Survival: 'Survivor', Performance: 'Showboat', Taunt: 'Heckler', 'Mocking Taunt': 'Heckler', Leadership: 'Captain', Tactics: 'Tactician',
  Investigation: 'Detective', 'Detect Lies': 'Lie Detector', 'Detect Trap': 'Trapfinder', 'Find Trap': 'Trapfinder', 'Trap Engineer': 'Trapper', Smithing: 'Smith', Repair: 'Tinkerer',
  Engineering: 'Engineer', Alchemy: 'Alchemist', 'Dumpster Diving': 'Dumpster Diver', Salvage: 'Scavenger', Lore: 'Scholar', Religion: 'Zealot', Arcane: 'Magus', Driving: 'Wheelman',
  Riding: 'Rider', 'Animal Handling': 'Beastmaster', Endurance: 'Marathoner', 'Iron Stomach': 'Glutton', 'Escape Artist': 'Escapist', Streetwise: 'Hustler', Calligraphy: 'Scribe',
  Cartography: 'Mapmaker', Aiming: 'Sharpshooter', Ambush: 'Ambusher', Dodge: 'Dodger', Balance: 'Tightrope Walker', Throwing: 'Pitcher', 'Explosives Handling': 'Bomber',
  'Goblin Explosives': 'Bomber', 'Bomb Surgeon': 'Bomb Surgeon', 'Tattoo Artistry': 'Tattooist', Ropework: 'Rigger', 'Good First Impression': 'Charmer', 'Shield Block': 'Bulwark',
  'Cat-Like Reflexes': 'Cat', Regeneration: 'Troll', 'Acute Ears': 'Eavesdropper', Pathfinder: 'Pathfinder', 'Character Actor': 'Actor' };
const NAME_SURGE = { str: 'Sudden Might', int: 'Sudden Insight', con: 'Second Wind', dex: 'Sudden Speed', cha: 'Sudden Swagger', mp: 'Mana Surge' };
const cleanSpell = n => String(n || '').replace(/\s*\(.*\)\s*$/, '');
function nameSuffix(o) {
  const p = o.power, f = p && (p.fx || [])[0] || (o.use && o.use.kind === 'fx' && (o.use.fx || [])[0]);
  if (f && f.k === 'spell' && f.spell) return `of ${cleanSpell(f.spell)}`;
  if ((o.grantSpells || [])[0]) return `of ${cleanSpell(o.grantSpells[0].name)}`;
  if (f && f.k === 'heal') return f.amt === 'full' ? 'of Recovery' : 'of Mending';
  if (f && f.k === 'mana') return 'of Replenishment';
  if (f && f.k === 'buff') { const k = Object.keys(f.mods || {})[0]; return `of ${NAME_SURGE[k] || 'Surging'}`; }
  if (f && f.k === 'light') return 'of Glowing';
  if (f && f.k === 'debuff' && f.name) return `of ${f.name}`;
  const sk = [...Object.entries(o.skillMods || {}), ...Object.entries(o.rollMods || {}), ...(o.grantSkills || []).map(g => [g.name, g.rank])]
    .filter(([, v]) => num(v) > 0).sort((a, b) => num(b[1]) - num(a[1]))[0];
  if (sk) { const n = sk[0], d = skillDef(n), t = NAME_SKILL[n] || NAME_SKILL[d && d.n] || (d && d.kind === 'attack' ? `${n} Master` : '');
    return t ? `of the ${Math.random() < .4 ? pick(MAGIC_ADJ) + ' ' : ''}${t}` : `of ${n}`; }
  return `of the ${pick(MAGIC_ADJ)} ${pick(MAGIC_WHO)}`;
}
function bonusName(o, noun, ench) {
  const adj = [], ms = Object.entries(o.mods || {}).filter(([k, v]) => num(v) > 0 && NAME_STAT[k]).sort((a, b) => num(b[1]) - num(a[1]));
  const res = /Resistance: (\w+)/.exec(o.notes || ''); if (res) adj.push(`${res[1]}proof`);
  if (ms[0]) { const v = num(ms[0][1]); adj.push(NAME_STAT[ms[0][0]][v >= 6 ? 2 : v >= 3 ? 1 : 0]); }
  if (ms[1] && adj.length < 2) adj.push(NAME_STAT[ms[1][0]][0]);
  return [ench ? 'Enchanted' : '', ...adj.slice(0, 2), noun, nameSuffix(o)].filter(Boolean).join(' ');
}
const NAME_WORDS = new Set(['Enchanted', ...MAGIC_ADJ, ...Object.values(NAME_STAT).flat()]);
function nameNoun(name, slot) { // the bare noun of a name: drops "… of …" and the adjectives this namer adds
  let w = String(name || '').replace(/\s+of\s+.*$/i, '').trim().split(/\s+/).filter(Boolean);
  while (w.length > 1 && (NAME_WORDS.has(w[0]) || /proof$/.test(w[0]))) w.shift();
  if (w.length) return w.join(' ');
  return slot === 'hand' ? pick(MAGIC_WEAPON) : slot === 'accessory' ? pick(MAGIC_ACC) : ((MAGIC_CLOTH.find(c => c[1] === slot) || pick(MAGIC_CLOTH))[0]);
}
magicItem = (orig => function (tierKey, crawler) {
  const o = orig(tierKey, crawler), m = /^(Enchanted )?(.+?) of the /.exec(o.name || '');
  if (m) { o.baseNoun = m[2]; o.ench = !!m[1]; o.name = bonusName(o, o.baseNoun, o.ench); }
  return o;
})(magicItem);
rollLootBox = (orig => function (tierKey, crawler, o = {}) {
  const box = orig(tierKey, crawler, o);
  for (const it of box.items) { if (!it) continue;
    if (it.baseNoun) it.name = bonusName(it, it.baseNoun, it.ench); // the magic item, now with its homebrew parts too
    else if (it.baseName && /^(Silver|Golden) Ring of \+/.test(it.baseName)) it.name = bonusName(it, it.baseName.replace(/ of .*$/, ''), false); // "Mighty Golden Ring of Recovery"
    else if (it.baseName && !/ of /i.test(it.baseName)) it.name = bonusName(it, it.baseName, false);
    delete it.baseNoun; delete it.baseName; delete it.ench; }
  return box;
})(rollLootBox);
// Item Maker: ✨ Name it — names the item in the form from its bonuses (click again for another take)
imHTML = (orig => function () { return orig().replace('placeholder="e.g. Rebar Club, Hazmat Vest, Ring of Snacking">',
  'placeholder="e.g. Rebar Club, Hazmat Vest, Ring of Snacking"><button class="sm" data-act="imAutoName" style="margin-top:4px" title="Name it from its bonuses, Skills, Spells and powers. Keeps your noun (Boots, Ring…). Click again for another take.">✨ Name it from its bonuses</button>'); })(imHTML);
act = (orig => function (name, id, el) {
  if (name === 'imAutoName') { imEnsure(); const s = imSpec(imUI); imUI.name = bonusName(s, nameNoun(imUI.name, imUI.slot), false).slice(0, 60); imOpen(); return; }
  return orig(name, id, el);
})(act);


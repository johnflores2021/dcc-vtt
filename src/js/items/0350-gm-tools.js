/* ---------- GM Tools (step 3): loot boxes, advancement & grinding, crafting, campaign deck ---------- */
// Rules: Loot (p. 215–220, Tables 38–42), Crawler Advancement & Grinding (p. 169–171), Crafting (p. 221–226).
const dN = (n, s) => { let t = 0; for (let i = 0; i < n; i++) t += 1 + Math.floor(Math.random() * s); return t; };
const pick = a => a[Math.floor(Math.random() * a.length)];
const STAT_NAMES = { str: 'Strength', int: 'Intelligence', con: 'Constitution', dex: 'Dexterity', cha: 'Charisma' };
const STATS5 = ['str', 'int', 'con', 'dex', 'cha'];
const it = (name, o = {}) => ({ name, slot: 'none', qty: 1, consumable: false, notes: '', ...o });
const potion = (name, notes, qty = 1) => it(name, { consumable: true, qty, notes });
const LOOT_TIERS = {
  bronze: { label: 'Bronze', icon: '🟫', color: '#b45309', rolls: 0, goldTxt: '1d10', gold: () => dN(1, 10), skillX: () => 1, statX: () => 1,
    pool: [() => potion('Healing Potion', 'Heals 5 Health Bar slots.'), () => potion('Mana Potion', 'Full Mana restore.'), () => it('Bandages', { consumable: true, qty: dN(1, 6), notes: 'Spend an Action to remove the Blood Trail Debuff.' }),
      () => it('Torches', { consumable: true, qty: 10, notes: 'Bright light 20 ft, dim light 20 ft more. Burns about an hour.' }), () => it('Stick of Basic Dynamite', { consumable: true, notes: '1d6 Bludgeoning, 0ft Blast radius +5ft Splash.' }),
      () => it('Rope (50 feet)'), () => potion('Spell Scroll (weak Spell)', 'One shot, no Mana casting.'), () => it('Magic Tome', { consumable: true, notes: 'Learn a new, weak Spell.' }),
      () => it('Canoe and paddle (Staff)'), () => it('Bicycle'), () => it('Hang glider'), /* v.0048: the +1 DR armor piece is one Bronze option, not a sure thing (p. 216) */ () => { const k = Math.floor(Math.random() * 5); return { name: `Random ${['Helmet', 'Chest Plate', 'Arm Guards', 'Shin Guards', 'Boots'][k]}`, slot: ['head', 'torso', 'arms', 'legs', 'feet'][k], mods: { dr: 1 }, notes: 'A random piece of armor with +1 Damage Resistance.' }; }] },
  silver: { label: 'Silver', icon: '⬜', color: '#cbd5e1', rolls: 1, goldTxt: '1d10 × 100', gold: () => dN(1, 10) * 100, skillX: () => 1, statX: () => 2,
    pool: [() => potion('Good Healing Potion', 'Heals 6 Health Bar slots.'), () => potion('Heal Pet Potion', 'Heals a pet 5 Health Bar slots.'), () => potion('Poison Antidote', 'Cures Poisoned.', 2),
      () => it('Crawler Biscuits', { consumable: true, qty: 100 }), () => it('Stick of Good Goblin Dynamite', { consumable: true, notes: '2d6 Bludgeoning, 5ft Blast radius +5ft Splash.' }),
      () => potion('Potion of +1 Skill (Permanent)', 'Permanently gain +1 Rank in a Skill.'), () => potion('Spell Scroll', 'One shot, no Mana casting.'), () => it('Spellbook', { consumable: true, notes: 'Learn a new Spell.' }), () => it('Magic Paper', { notes: 'For Scroll-writing.' })] },
  gold: { label: 'Gold', icon: '🟨', color: '#f59e0b', rolls: 2, goldTxt: '1d6 × 1,000', gold: () => dN(1, 6) * 1000, skillX: () => 1 + Math.floor(Math.random() * 3), statX: () => 3 + Math.floor(Math.random() * 3),
    pool: [() => potion('Potion of +2 Skill (Permanent)', 'Permanently gain +2 Ranks in a Skill.'), () => it('Spellbook', { consumable: true, notes: 'Learn a new Spell.' }), () => potion('Spell Scroll', 'One shot, no Mana casting.'),
      () => it('Magic Paper', { notes: 'For Scroll-writing.' }), () => it(pick(['Crafting', 'Sapper', 'Engineer', 'Alchemy', 'Metal Working']) + ' Table', { notes: 'Tier 1 crafting table. Needs a personal space.' }),
      () => potion('Gold Standard Healing Potion', 'Heals 7 Health Bar slots and mends one Minor Injury.'), () => it('Scroll of Upgrade', { consumable: true, notes: "Upgrades a crawler's signature weapon (one enchantment, Bonus Level = Floor)." })] },
  platinum: { label: 'Platinum', icon: '💎', color: '#67e8f9', rolls: 3, goldTxt: '2d6 × 1,000', gold: () => dN(2, 6) * 1000, skillX: () => 2 + Math.floor(Math.random() * 3), statPct: 5,
    pool: [() => potion('Potion of +3 Skill (Permanent)', 'Permanently gain +3 Ranks in a Skill.'), () => potion('Supreme Healing Potion', 'Heals 8 Health Bar slots and mends one Minor or Major Injury (or 8d8 Holy to an undead Mob).'),
      () => it('Scratcher ticket', { consumable: true, notes: 'GM decides the prize.' }), () => it('Crafting Table Upgrade Coupon'), () => it('Personal Space Coupon'), () => potion('Good Mana Refill Potion', 'Restores 15 Mana per round for 10 rounds.'),
      () => it('Spellbook', { consumable: true, notes: 'Learn a new Spell.' }), () => potion('Spell Scroll', 'One shot, no Mana casting.'), () => it('Scroll of Upgrade', { consumable: true, notes: "Upgrades a crawler's signature weapon (up to two enchantments)." })] },
  legendary: { label: 'Legendary', icon: '🟧', color: '#fb923c', rolls: 4, goldTxt: '1d10 × 10,000', gold: () => dN(1, 10) * 10000, skillX: () => 5, statPct: 10,
    pool: [() => potion('Potion of +5 Skill (Permanent)', 'Permanently gain +5 Ranks in a Skill.'), () => it('Rare Spellbook', { consumable: true, notes: 'Learn a new Spell.' }), () => potion('Rare Spell Scroll', 'One shot, no Mana casting.'),
      () => it(pick(['Crafting', 'Sapper', 'Engineer', 'Alchemy', 'Metal Working', 'Arcanist']) + ' Table'), () => it('Crafting Table Upgrade Coupon'), () => potion('Heal Severe Injury Potion', 'Heals 9 Health Bar slots and mends all Injuries.')] },
  celestial: { label: 'Celestial', icon: '🌟', color: '#e879f9', rolls: 5, goldTxt: 'no gold', gold: () => 0, skillX: () => 6, statPct: 20,
    pool: [() => potion('Potion that Maxes Out a Skill (Permanent)', 'A chosen Skill goes to Rank 15.'), () => it('Divine Item', { notes: 'Does weird things near deities. GM decides.' }), () => it('Item that Rewrites a Stat', { notes: 'GM decides.' })] } };

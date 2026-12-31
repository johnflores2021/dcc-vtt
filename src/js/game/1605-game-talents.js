/* ---------- v.0602 (GM: "push the new talent tree"; "all branches for all classes lets go big"; "2 nodes there that go back into the middle … a utility or defense capstone"): the talent tree ----------
   v.0604: reworked round five stats (below).
   Made with the GM in the Google Sheet "Dungeon Diver Extreme talent tree"; names, shapes, points and paths are the sheet's, so change them there too. One tree for each class, paid with that class's own Favorites.
   In the middle Health (5 points). Eleven branches of the same shape: a (start) → b c d e f and → g h i j k (two sides) → l (after either side) → m → n (capstone), and from l back inward o → p (a second capstone). Eleven links, each between two neighbours, open from either.
   A talent: [name, shape, points, what one point does, bonuses, icon, extra]. Shape: 0 hexagon (a strong passive, 2 points a step), 1 diamond (a small stat, 1 point), 2 octagon (a Skill, Spell or game changer, 3 points), 3 circle (capstone, 5 points).
   Bonuses are numbers added to the crawler (gStats) and read by name in 1601 (odds, defense) and 1602 (everything that happens in a fight). extra: ab = the Skill or Spell it gives (GAME_AB); on = the weapon it needs (gIs, gFits); wp = the weapon it opens up; stat = one of the five stats; soon = not built; all = every number grows with the points.
   GM: a talent never sells something that does nothing. One whose weapon a class can't hold, or that isn't built, can't be bought (gUnfit); the talent after it opens from the one before it, but never two in a row. */
const GAME_BRANCH = [['two', 'Two-handed', '#f7ee4f'], ['one', 'One-handed', '#ffa63d'], ['fist', 'Unarmed', '#ff6248'], ['body', 'Toughness', '#63d3e6'], ['cure', 'Holy', '#5fe39a'], ['summ', 'Summoning', '#e9dcc0'], ['mage', 'Magic', '#5f9dff'], ['arc', 'Battlemage', '#8f7bff'], ['star', 'Charisma', '#ff6fc8'], ['luck', 'Fortune', '#e8c65a'], ['shade', 'Stealth', '#c07bff'], ['aim', 'Ranged', '#b4ec4a']];
/* v.0604 (GM: "every single tree should start with talents that give +1 to a related [stat]"; "about 50% of all talents should be similar style"; "peppered in the tree more like connecting nodes"; "if a talent provides health it should not provide anything else"): the five stats. Every other talent on a path is one: 8 of each branch's 16.
   What a point does is the GM's list (v.0607), plus two of Claude's the GM was asked about: Dexterity for bows and crossbows, Intelligence for Spell, wand and healing strength; it's only written here (GAME_STATS says it, gStats and gOdds do it). [name, what one point does (l = points), icon] */
const GAME_STATS = { str: ['Strength', l => `+${2 * l}% melee and unarmed damage (not with daggers or rapiers), ${l}% less damage taken`, 'biceps'], dex: ['Dexterity', l => `+${l}% Accuracy with weapons and unarmed, +${l}% damage with daggers, rapiers, bows and crossbows`, 'acrobatic'], con: ['Constitution', l => `+${5 * l} Health`, 'heart-organ'], int: ['Intelligence', l => `+${l}% Accuracy with Spells, +${l}% Spell and wand damage, +${l}% from the Heal Spell, +${l} Mana if you have Mana`, 'brain'], cha: ['Charisma', l => `+${2 * l}% viewers and Favorites, ${2 * l}% cheaper shops`, 'star-struck'] };
/* v.0604 (GM: "every tree that focuses on a weapon should have early ish hexagon talent that provides that weapon as a starting option"): the weapons a class can begin a run with, its own first. wp on a talent = the weapon it opens up. The choice is made while making the crawler (1610). */
const gGives = (cls, k) => { const N = GAME_NODES[k], s = (N.sig || {})[cls]; return s && s.wp !== undefined ? s.wp : N.wp; };
const gWeapons = (cls, tree = {}) => [GAME_CLASSES[cls].weapon, ...GAME_WEAPON_NODES.filter(k => gLv(tree, k)).map(k => gGives(cls, k)).filter(Boolean)].filter((w, i, L) => L.indexOf(w) === i);
/* What a weapon is (gIs: for the rules) and whether a class can get at one at all with this tree (gFits: for buying talents) */
const gIs = { two: W => !!W.both && W.far <= 20, one: W => !W.both && !W.fist && W.far <= 20, fist: W => !!W.fist, far: W => W.far > 20 && !W.wand, wand: W => !!W.wand, staff: W => !!W.staff, arc: W => !!(W.wand || W.staff), blade: W => W.far <= 20 && !W.fist };
const gFits = { ...Object.fromEntries(Object.keys(gIs).map(k => [k, (cls, tree) => gWeapons(cls, tree).some(w => gIs[k](GAME_WEAPONS[w]))])), sh: cls => !!GAME_CLASSES[cls].shield, off: cls => !!(GAME_CLASSES[cls].shield || GAME_CLASSES[cls].off === 'offhand'), mana: (cls, tree) => GAME_CLASSES[cls].mana > 0 || ['mage.c', 'cure.c', 'summ.c'].some(k => gLv(tree, k) > 0), pet: (cls, tree) => gLv(tree, 'summ.c') > 0, zap: (cls, tree) => GAME_CLASSES[cls].mana > 0 || gLv(tree, 'mage.c') > 0, heal: (cls, tree) => cls === 'cleric' || gLv(tree, 'cure.c') > 0 };
{ const f = gFits.fist; gFits.fist = (cls, tree) => f(cls, tree) || gLv(tree, 'fist.e') > 0 || gLv(tree, 'fist.j') > 0; }
const GAME_FIT_SAY = { two: 'a two-handed weapon. Big Blade gives you one', one: 'a one-handed weapon. Good Steel, in One-handed, gives you one', far: 'a bow. Bow Season gives you one', staff: 'a staff. Walking Stick gives you one', wand: 'a wand. Wand License gives you one', arc: 'a wand or a staff. Wand License and Walking Stick give you one', fist: 'Brass Knuckles, Stomp or Grapple', sh: 'a shield, and only a Fighter carries one', off: 'a shield or an off-hand blade, and only a Fighter or a Rogue has one', zap: 'an attack Spell. Spark, in Magic, gives you one', mana: 'Mana. Spark, in Magic, Mending, in Holy, and Gravedigger, in Summoning, give you some', pet: 'a minion. Gravedigger gets you one', heal: 'a Holy Spell. Mending gets you one' };
const GAME_NODES = (() => {
  const N = {}, one = (b, k, [n, shape, max, d, g, icon, x = {}], more) => ({ b, k, n, shape, max, d, g, icon, cost: [2, 1, 3, 5][shape] /* v.0604 (GM: "diamond is 1, hexagon is 2, octogon 3 and circle is 5"): points for each step; Health in the middle is 1 */, need: [], any: null, ...x, ...more }), BEFORE = { a: '', b: 'a', c: 'b', d: 'c', e: 'd', f: 'e', g: 'a', h: 'g', i: 'h', j: 'i', k: 'j', l: 'fk', m: 'l', n: 'm', o: 'l', p: 'o', q: 'f', r: 'k', s: 'ch', t: 'm' /* v.0622: q and r work with the neighbour on that side, s and t happen by themselves in a fight */ };
  const add = (b, L) => L.forEach((q, i) => { if (!q) return; const k = 'abcdefghijklmnopqrst'[i], p = [...BEFORE[k]].map(c => b + '.' + c); N[b + '.' + k] = one(b, k, q, { need: p }); }), link = (id, x, y, q) => { N[id] = one('', '', q, { need: [x, y] }); };
  N.health = one('', '', ['Tougher', 3, 5, '+5 Health', { hp: 5 }, 'g-health'], { cost: 1 });
  const stat = (k, max) => [GAME_STATS[k][0], 1, max, '', { [k]: 1 }, GAME_STATS[k][2], { stat: k }];
  add('two', [
    stat('str', 2),
    stat('con', 1),
    ['Big Blade', 0, 1, '', {}, 'broadsword', { wp: 'Greatsword' }],
    stat('str', 2),
    ['Charge', 2, 1, 'Rush a Mob up to 30 ft away and hit it, in one attack', {}, 'g-charge', { on: 'two', ab: 'charge' }],
    stat('con', 2),
    stat('str', 1),
    ['Bloodlust', 0, 2, 'Kills heal you for 5', { killHp: 5 }, 'heart-drop'],
    stat('str', 2),
    ['Ground Slam', 2, 1, 'Hits every Mob beside you for light damage, and each loses its next attack', {}, 'quake-stomp', { on: 'two', ab: 'slam' }],
    stat('con', 2),
    ['Finish It', 0, 2, '+10% damage to Mobs under half Health', { exec: 10 }, 'g-finish-it'],
    stat('str', 2),
    ['Wrecking Ball', 3, 1, 'Every 3rd two-handed hit: 50% more damage and off balance', { wreck: 1 }, 'wrecking-ball', { on: 'two' }],
    ['Planted', 0, 2, '3% less damage taken on turns you don’t move', { plant: 3 }, 'tree-roots'],
    ['Unstoppable', 3, 1, 'Once a fight: ignore a hit', { shrug: 1 }, 'bull-horns']]);
  add('one', [
    stat('str', 2),
    stat('dex', 1),
    ['Good Steel', 0, 1, '', {}, 'gladius', { wp: 'Longsword' }],
    stat('str', 2),
    ['Double Strike', 2, 1, 'Two quick hits at 60% damage each', {}, 'crossed-swords', { on: 'one', ab: 'dbl' }],
    stat('dex', 2),
    stat('str', 1),
    ['Keen Edge', 0, 3, '+2% one-handed crit', { crit1: 2 }, 'g-keen-edge', { on: 'one' }],
    stat('str', 2),
    ['Disarm', 2, 1, 'A light hit, and the Mob hits 40% less hard for 2 turns', {}, 'drop-weapon', { on: 'one', ab: 'disarm' }],
    stat('dex', 2),
    ['Practiced', 0, 2, '+10% one-handed skill damage', { skill1: 10 }, 'g-practiced', { on: 'one' }],
    stat('str', 2),
    ['Flurry', 3, 1, 'Every 3rd one-handed attack strikes again for half', { flurry: 1 }, 'g-whirlwind', { on: 'one' }],
    ['Footwork', 0, 2, '+5 ft moves in fights', { step: 5 }, 'leather-boot'],
    ['Riposte', 3, 1, 'Block or Parry: hit back for half', { ripo: 1 }, 'g-juggernaut', { on: 'off' }]]);
  add('fist', [
    stat('str', 2),
    stat('dex', 1),
    ['Brass Knuckles', 0, 1, '', {}, 'brass-knuckles', { wp: 'Knuckles' }],
    stat('str', 2),
    ['Stomp', 2, 1, 'A kick that does double damage to a Mob that is pinned or off balance', {}, 'boot-stomp', { ab: 'stomp' }],
    stat('dex', 2),
    stat('str', 1),
    ['Dirty Boxing', 0, 3, '+2% unarmed crit', { critF: 2 }, 'punch-blast', { on: 'fist' }],
    stat('str', 2),
    ['Grapple', 2, 1, 'Grabs a Mob and pins it for 2 turns', {}, 'grab', { ab: 'grab' }],
    stat('dex', 2),
    ['One-Two', 0, 2, 'Unarmed attacks: 8% chance to strike twice', { onetwo: 8 }, 'boxing-glove', { on: 'fist' }],
    stat('str', 2),
    ['Flurry of Fists', 3, 1, '1 extra punch every turn', { extra: 1 }, 'mailed-fist'],
    ['Stubborn', 0, 2, '4% less damage taken under half Health', { grit: 4 }, 'ram-profile'],
    ['Not Dead Yet', 3, 1, 'Once a floor: survive a killing blow at 30% Health', { yet: 1 }, 'raise-zombie']]);
  add('body', [
    stat('con', 2),
    stat('str', 1),
    ['Iron Skin', 2, 1, '40% less damage for 2 turns', {}, 'metal-golem-head', { ab: 'iron' }],
    stat('con', 2),
    ['Brace', 0, 3, '+3% Block', { block: 3 }, 'g-pointed', { on: 'sh' }],
    stat('str', 2),
    stat('con', 1),
    ['Grit', 0, 2, '5% less damage taken under half Health', { grit: 5 }, 'g-grit'],
    stat('con', 2),
    ['Last Stand', 2, 1, 'Once a fight: survive a killing blow at 1 Health', { last: 1 }, 'g-last-stand'],
    stat('str', 2),
    ['Set Your Feet', 0, 2, '+5% Guard', { guard: 5 }, 'g-set-feet'],
    stat('con', 2),
    ['Bulwark', 3, 1, '8% less damage taken', { red: 8 }, 'g-living-wall'],
    ['Prickly', 0, 2, 'Melee hits on you deal 2 back', { prick: 2 }, 'spiked-shell'],
    ['Payback', 3, 1, 'Melee hits on you deal 20% back', { back: 20 }, 'return-arrow']]);
  add('cure', [
    stat('int', 2),
    stat('int', 1),
    ['Mending', 2, 1, 'Mana and a Holy Spell', { heal: 1 }, 'healing', { pick: 'healing' }],
    stat('int', 2),
    ['Critical Care', 0, 2, '+15% healing under half Health', { care: 15 }, 'heart-beats'],
    stat('int', 2),
    stat('con', 1),
    ['Catch Your Breath', 0, 3, 'After a fight: heal 5% of missing Health', { rest: 5 }, 'lungs'],
    stat('con', 2),
    ['Room Service', 0, 2, '+1 rest a floor', { bed: 1 }, 'bed'],
    stat('con', 2),
    ['Triage', 0, 2, 'First heal each fight: 2 less Mana', { triage: 2 }, 'first-aid-kit', { on: 'heal' }],
    stat('int', 2),
    ['Overflow', 3, 1, 'Healing also shields you for 30% of it', { over: 30 }, 'heart-shield'],
    ['Backup Plan', 0, 2, '+10% potion healing under half Health', { backup: 10 }, 'potion-ball'],
    ['Emergency Dose', 3, 1, 'Once a fight, at 25% Health: a free potion', { dose: 1 }, 'syringe'],
    ['Second Opinion', 2, 1, 'Unlock another Holy Spell', {}, 'caduceus', { pick: 'healing', on: 'heal' }]]);
  /* v.0622 (GM: "lets start by getting summoning tree online"; "2 synergys 1 for each ajoining tree and 2 proc style effects … they should be chances and not garanteed unless its a conditional thing"): the first branch with the four extra talents (q r s t). Minions are in 1620 */
  add('summ', [
    stat('int', 2),
    stat('con', 1),
    ['Gravedigger', 2, 1, 'Mana and a Summoning Spell', { call: 1 }, 'raise-skeleton', { pick: 'summoning' }],
    stat('int', 2),
    ['Dark Student', 2, 1, 'Unlock another Summoning Spell', {}, 'raise-zombie', { on: 'mana', pick: 'summoning' }],
    stat('con', 2),
    stat('con', 1),
    ['Sharp Teeth', 0, 3, '+10% minion damage', { petDmg: 10 }, 'fangs', { on: 'pet' }],
    stat('cha', 2),
    ['Necromancer', 2, 1, 'Unlock another Summoning Spell', {}, 'burning-skull', { on: 'pet', pick: 'summoning' }],
    stat('con', 2),
    ['Thick Bones', 0, 2, '+15% minion Health', { petHp: 15 }, 'crossed-bones', { on: 'pet' }],
    stat('cha', 2),
    ['Army of the Dead', 3, 1, 'Up to 4 minions. Grave Call, if you brought it, raises 2', { petN: 2 }, 'minions', { on: 'pet' }],
    ['Bone Shield', 0, 2, '3% less damage taken with a minion out', { boneS: 3 }, 'skull-crossed-bones', { on: 'pet' }],
    ['Soul Link', 3, 1, 'A third of each hit goes to a minion', { link: 33 }, 'crossed-chains', { on: 'pet' }],
    ['Shared Pulse', 0, 2, 'Healing yourself: minions get 25% of it', { petHeal: 25 }, 'pulse', { on: 'pet' }],
    ['Fetch', 0, 2, 'Spell hits: 25% chance a minion beside the Mob bites too', { fetch: 25 }, 'wolf-head', { on: 'pet' }],
    ['Plague Carrier', 0, 2, 'A minion dies: 40% chance to poison Mobs beside it', { plague: 40 }, 'death-juice', { on: 'pet' }],
    ['From the Grave', 0, 2, 'Kills: 15% chance the Mob rises as your minion', { grave: 15 }, 'hasty-grave', { on: 'pet' }]]);
  add('mage', [
    stat('int', 2),
    stat('con', 1),
    ['Spark', 2, 1, 'Mana and a Magic Spell', { magic: 1 }, 'embrassed-energy', { pick: 'magic' }] /* v.0635: talents give picks from a list now, not Spells (1630) */,
    stat('int', 2),
    ['Student', 2, 1, 'Unlock another Magic Spell', {}, 'burning-embers', { pick: 'magic', on: 'mana' }],
    stat('con', 2),
    stat('int', 1),
    ['Flow', 0, 2, '2 Mana back when you win a fight', { flow: 2 }, 'at-sea', { on: 'mana' }],
    stat('int', 2),
    ['Scholar', 2, 1, 'Unlock another Magic Spell', {}, 'magic-swirl', { pick: 'magic', on: 'mana' }],
    stat('con', 2),
    ['Leftovers', 0, 2, 'Spell kills give 2 Mana', { left: 2 }, 'meal', { on: 'zap' }],
    stat('int', 2),
    ['Overload', 3, 1, 'Every 4th Spell is free', { echo: 1 }, 'lightning-tree', { on: 'mana' }],
    ['Elementalist', 2, 1, 'Fire, Frost and Storm Spells: +10% damage', { elem: 10 }, 'lightning-tree', { on: 'zap' }], /* v.0635: Shield is a Spell to pick. v.0625 (GM: "have shield be in the caster tree instead"): where Warded Robes was, on the way to Mana Shield */
    ['Mana Shield', 3, 1, 'A third of each hit drains Mana instead', { mshield: 33 }, 'magic-shield', { on: 'mana' }],
    ['Fire Starter', 0, 2, 'Fire Spells: +10% damage', { tFire: 10 }, 'flame', { on: 'zap' }],
    ['Cold Snap', 0, 1, 'Frost Spells slow and hold Mobs 1 turn longer', { cold: 1 }, 'ice-bolt', { on: 'mana' }],
    ['Storm Chaser', 0, 1, 'Lightning Bolt jumps to 1 more Mob', { hop: 1 }, 'chain-lightning', { on: 'zap' }],
    ['Deep Pockets', 2, 1, 'Bring 1 more Spell', { slot: 1 }, 'swap-bag', { on: 'mana' }]]);
  add('arc', [
    stat('int', 2),
    stat('dex', 1),
    ['Wand License', 0, 1, '', {}, 'crystal-wand', { wp: 'Wand' }],
    stat('int', 2),
    ['Arc Zap', 2, 1, 'A wand bolt that jumps to 2 more Mobs for half damage, and costs no Mana', {}, 'chain-lightning', { on: 'wand', ab: 'zap' }],
    stat('dex', 2),
    stat('int', 1),
    ['Walking Stick', 0, 1, '', {}, 'wizard-staff', { wp: 'Quarterstaff' }],
    stat('int', 2),
    ['Channel', 2, 1, 'Your Spells do 25% more damage for 2 turns, but you can’t move', {}, 'ringed-beam', { on: 'staff', ab: 'channel' }],
    stat('dex', 2),
    ['Spellstrike', 0, 2, '+10% wand and staff damage right after a Spell', { after: 10 }, 'magic-swirl', { on: 'arc' }],
    stat('int', 2),
    ['Arcane Overdrive', 3, 1, 'Every 3rd wand or staff hit: a free attack Spell', { over3: 1 }, 'embrassed-energy', { on: 'arc' }],
    ['Grounded', 0, 2, '2% less damage taken with a wand or staff', { ground: 2 }, 'anchor', { on: 'arc' }],
    ['Backfire', 3, 1, 'Once a fight, a melee hit on you: blast the Mob back 15 ft, off balance', { blast: 1 }, 'mine-explosion'],
    null, null, null,
    ['Spell Holster', 2, 1, 'Bring 1 more Spell', { slot: 1 }, 'robe', { on: 'mana' }]]);
  add('star', [
    stat('cha', 2),
    stat('con', 1),
    ['Stare Down', 2, 1, 'Intimidate: a frightened Mob hits 25% less hard for 3 turns', {}, 'eyestalk', { ab: 'intimidate' }],
    stat('cha', 2),
    ['Rattled', 0, 3, '+5% damage to frightened Mobs', { rattle: 5 }, 'terror'],
    stat('con', 2),
    stat('cha', 1),
    ['Crowd Pleaser', 0, 2, '+1 Crowd Favor', { favor: 1 }, 'robot-golem'],
    stat('cha', 2),
    ['Call a Play', 2, 1, '+10% Accuracy and damage for the whole party, for 2 turns', {}, 'megaphone', { ab: 'play' }],
    stat('con', 2),
    ['Crowd Work', 0, 2, '+3% damage per kill this fight', { crowd: 3 }, 'public-speaker'],
    stat('cha', 2),
    ['Headliner', 3, 1, '+25% viewers and Favorites', { views: 25 }, 'light-projector'],
    ['Trash Talk', 0, 2, 'Mobs beside you: 3% less Accuracy', { trash: 3 }, 'talk'],
    ['Big Entrance', 3, 1, 'Mobs: 45% chance to lose their first turn', { entrance: 45 }, 'theater-curtains']]);
  add('luck', [
    stat('cha', 2),
    stat('dex', 1),
    ['Welcome Gift', 2, 1, 'Start with a loot box', { box: 1 }, 'present'],
    stat('cha', 2),
    ['Good Eye', 0, 2, '1 in 10 loot drops is a grade better', { luck: 1 }, 'magnifying-glass'],
    stat('dex', 2),
    stat('cha', 1),
    ['Bigger Shelves', 0, 3, '+1 shop item', { stock: 1 }, 'price-tag'],
    stat('cha', 2),
    ['Coin Flip', 2, 1, 'Heads: your next attack does double damage. Tails: half', {}, 'coinflip', { ab: 'flip' }],
    stat('dex', 2),
    ['Hot Streak', 0, 2, '+2% crit per crit this fight', { hot: 2 }, 'flame'],
    stat('cha', 2),
    ['Jackpot', 3, 1, 'Boss Boxes and chests: 1 grade better', { jackpot: 1 }, 'cherry'],
    ['Restock', 0, 2, 'Restock a shop for 20 gold. The price doubles each time you use it there', { restock: 1 }, 'coinflip'],
    ['Lucky Break', 3, 1, '12% of hits on you miss', { luckyMiss: 12 }, 'horseshoe']]);
  add('shade', [
    stat('dex', 2),
    stat('con', 1),
    ['Sharp Things', 0, 1, '', {}, 'plain-dagger', { wp: 'Dagger' }],
    stat('dex', 2),
    ['Poison Blade', 2, 1, 'Your next 3 weapon attacks poison for 5 a turn, for 3 turns', {}, 'poison-bottle', { ab: 'poison' }],
    stat('con', 2),
    stat('dex', 1),
    ['Soft Steps', 2, 1, 'Sneak outside fights', { sneak: 1 }, 'hood'],
    stat('dex', 2),
    ['Decoy', 2, 1, 'A fake you that takes the next 2 hits meant for you, for up to 2 turns', {}, 'scarecrow', { ab: 'decoy' }],
    stat('con', 2),
    ['Cheap Shot', 0, 3, '+8% damage to Mobs off balance, pinned or poisoned', { cheap: 8 }, 'backstab'],
    stat('dex', 2),
    ['First Blood', 3, 1, 'First hit each fight is a crit', { blood: 1 }, 'bloody-sword'],
    ['Slip Away', 0, 2, 'After you’re hit: 4% less damage taken until your turn', { slipA: 4 }, 'dodge'],
    ['Vanish', 3, 1, 'Mobs lose track of you, and your next attack is from hiding', {}, 'invisible', { ab: 'vanish' }],
    /* v.0624: the four extras (see Summoning) */
    ['Finders Keepers', 0, 2, 'Kills from hiding: 15% chance of a Healing Potion', { keepers: 15 }, 'swap-bag'],
    ['Marked', 0, 2, 'Hits from hiding: the Mob takes 6% more damage for 2 turns', { mark: 6 }, 'human-target'],
    ['Plague Cloud', 0, 2, 'Poisoned Mobs that die: 40% chance to poison those beside them', { cloud: 40 }, 'poison-cloud'],
    ['Gone', 0, 2, 'Dodge: 15% chance to hide', { gone: 15 }, 'cloak-dagger']]); // v.0608 (GM: "move deep into the stealth tree")
  add('aim', [
    stat('dex', 2),
    stat('con', 1),
    ['Bow Season', 0, 1, '', {}, 'pocket-bow', { wp: 'Bow' }],
    stat('dex', 2),
    ['Power Shot', 2, 1, 'One heavy shot for double damage', {}, 'heavy-arrow', { on: 'far', ab: 'power' }],
    stat('con', 2),
    stat('dex', 1),
    ['Sharp Eye', 0, 3, '+2% ranged crit', { rCrit: 2 }, 'hawk-emblem', { on: 'far' }],
    stat('dex', 2),
    ['Double Shot', 2, 1, 'Every 4th shot fires twice', { twin: 1 }, 'split-arrows', { on: 'far' }],
    stat('con', 2),
    ['Trick Shots', 0, 2, '+10% ranged skill damage', { shotAb: 10 }, 'bowman', { on: 'far' }],
    stat('dex', 2),
    ['Deadeye', 3, 1, 'Ranged crits do 2.5× damage', { deadeye: 0.5 }, 'bullseye', { on: 'far' }],
    ['Long Shot', 0, 3, '+6% damage past 20 ft', { long: 6 }, 'on-target', { on: 'far' }],
    ['Disengage', 3, 1, 'Once a fight: leap away when a Mob reaches you', { diseng: 1 }, 'jump-across'],
    ['Quiet Shot', 0, 2, 'Ranged kills: 20% chance to hide', { qshot: 20 }, 'silenced', { on: 'far' }],
    ['Point Blank', 0, 2, 'Point-blank shots: 25% chance to push back 10 ft', { pblank: 25 }, 'push', { on: 'far' }],
    ['Barbed', 0, 2, 'Shots: 15% chance to slow', { barb: 15 }, 'barbed-arrow', { on: 'far' }],
    ['Ricochet', 0, 2, 'Ranged crits: 40% chance to hit a second Mob for half', { rico: 40 }, 'ricochet', { on: 'far' }]]);
  link('x.juggernaut', 'fist.i', 'body.d', ['Juggernaut', 2, 1, '+6% melee damage', { mDmg: 6 }, 'rhinoceros-horn']);
  link('x.fieldsurgeon', 'body.i', 'cure.d', ['Field Surgeon', 2, 1, 'Healing yourself: 8% less damage taken until your turn', { surg: 8 }, 'scalpel']);
  link('x.battlemedic', 'cure.i', 'summ.d' /* v.0622: it was Magic's; Summoning stands between them now */, ['Battle Medic', 2, 1, '+15% healing', { healUp: 15 }, 'caduceus']);
  link('x.darkpact', 'summ.i', 'mage.d', ['Dark Pact', 2, 1, '+4% Spell damage per minion', { pact: 4 }, 'daemon-skull', { on: 'zap' }]);
  link('x.dualcaster', 'mage.i', 'arc.d', ['Dual Caster', 2, 1, '+6% Spell damage', { spell: 6 }, 'burning-embers', { on: 'zap' }]);
  link('x.showstopper', 'arc.i', 'star.d', ['Showstopper', 2, 1, 'Spell crits frighten the Mob', { show: 1 }, 'screaming', { on: 'zap' }]);
  link('x.sponsored', 'star.i', 'luck.d', ['Sponsored', 2, 1, '+15% gold', { gold: 15 }, 'price-tag']);
  link('x.stickyfingers', 'luck.i', 'shade.d', ['Sticky Fingers', 2, 1, 'First hit from hiding each fight: 10 gold', { sticky: 10 }, 'robber-hand']);
  /* v.0624 (GM: "link each tree about 50% down with a group of 3 talents that link the trees together"): a bridge. One talent hangs on each tree, and the one in the middle needs both. It takes the place of the single link (Sniper here, paid back: gameMeta, 1600) */
  const bridge = (l, r, A, B, M) => { const [ia, a] = A, [ib, b] = B, [im, m] = M; N[ia] = one('', '', a, { need: [l + '.i'], br: l, side: -1, tint: l }); N[ib] = one('', '', b, { need: [r + '.d'], br: l, side: 1, tint: r }); N[im] = one('', '', m, { need: [ia, ib], br: l, side: 0, all: 1 }); };
  bridge('shade', 'aim',
    ['x.venomtips', ['Venom Tips', 0, 2, 'First shot from hiding: 50% chance to poison', { vtips: 50 }, 'chemical-arrow', { on: 'far' }]],
    ['x.weakspot', ['Weak Spot', 0, 2, '+8% ranged damage to poisoned Mobs', { wspot: 8 }, 'archery-target', { on: 'far' }]],
    ['x.venomburst', ['Venom Burst', 2, 1, 'Crits on poisoned Mobs: 40% chance to poison those beside them', { vburst: 40 }, 'poison-gas']]);
  link('x.switchhitter', 'aim.i', 'two.d', ['Switch Hitter', 2, 1, '+8% damage after switching melee and ranged', { swap: 8 }, 'switch-weapon']);
  link('x.weaponmaster', 'two.i', 'one.d', ['Weapon Master', 2, 1, '+4% melee Accuracy', { mAcc: 4 }, 'all-for-one']);
  link('x.barfight', 'one.i', 'fist.d', ['Bar Fight', 2, 1, 'One-handed attacks: 20% chance of a free kick', { kickin: 20 }, 'beer-stein', { on: 'one' }]);
  /* What a class gets in place of the usual. ab: another Skill or Spell; wp: another weapon (null = none); g: bonuses on top; d: what it says */
  const sig = (k, cls, n, d, x) => { (N[k].sig = N[k].sig || {})[cls] = { n, d, ...x }; };
  sig('one.c', 'fighter', 'Lumberjack', '', { wp: 'Battle Axe', icon: 'battle-axe' }); sig('shade.c', 'rogue', 'Fencing Lessons', '', { wp: 'Rapier', icon: 'piercing-sword' }); sig('aim.c', 'ranger', 'Heavy Bolts', '', { wp: 'Crossbow', icon: 'crossbow' }); sig('arc.h', 'wizard', 'Conduit', 'Staff hits: 25% chance of 1 Mana', { wp: null, g: { cond: 25 }, icon: 'lightning-arc' });
  sig('one.n', 'fighter', 'Whirlwind', N['one.n'].d + '. Cleave ready 1 turn sooner', { g: { cdCleave: 1 } }); sig('body.n', 'fighter', 'Living Wall', N['body.n'].d + '. Shield Bash ready 1 turn sooner', { g: { cdBash: 1 } }); sig('cure.n', 'wizard', 'Aegis', N['cure.n'].d + '. Your shields soak 10 more', { g: { soak: 10 } });
  sig('mage.n', 'wizard', 'Archmage', 'Every 4th Spell is free. Spells ready 1 turn sooner', { g: { cdBolt: 1, cdWard: 1, cdNova: 1, cdFrost: 1, cdBlink: 1, cdHeal: 1, cdBall: 1, cdLeech: 1, cdRenew: 1, cdCleanse: 1, cdRaise: 1, cdWake: 1, cdGator: 1, cdRay: 1 } });
  sig('arc.n', 'wizard', 'Arcane Overdrive', N['arc.n'].d + ', at +25% damage', { g: { free: 25 } }); sig('star.c', 'fighter', 'Battle Cry', '', { ab: 'cry', icon: 'shouting' });
  sig('cure.c', 'cleric', 'Devotion', '', { g: { slot: 1 } }); // v.0637 (GM: "1 more holy spell with a talent in the holy tree")
  sig('shade.h', 'rogue', 'Smoke Bomb', '', { ab: 'bomb', icon: 'smoke-bomb' });
  sig('shade.n', 'rogue', 'Assassin', N['shade.n'].d + '. Every 3rd dagger or rapier attack strikes again for half', { g: { fang: 1 } }); sig('shade.n', 'ranger', 'Ghost Shot', N['shade.n'].d + '. +15% damage from hiding', { g: { hide: 15 } }); sig('aim.n', 'ranger', 'Hawkeye', N['aim.n'].d + '. Arrow to the Knee ready 1 turn sooner', { g: { cdKnee: 1 } });
  return N;
})(), GAME_WEAPON_NODES = Object.keys(GAME_NODES).filter(k => GAME_NODES[k].wp);
const gLv = (tree, k) => Math.max(0, Math.min(GAME_NODES[k] ? GAME_NODES[k].max : 0, Number((tree || {})[k]) || 0)), gFull = (tree, k) => gLv(tree, k) >= GAME_NODES[k].max;
const gUnfit = (cls, k, tree = {}) => { const N = GAME_NODES[k]; return N.soon ? 'This one isn’t in the game yet.' : N.on && !gFits[N.on](cls, tree) ? `Needs ${GAME_FIT_SAY[N.on]}.` : ''; }; // why this class can't have it yet ('' = it can)
const gOpen = (tree, k, cls) => { const L = GAME_NODES[k].need; if (GAME_NODES[k].all) return L.every(q => gFull(tree, q) || (cls && gUnfit(cls, q, tree))) && L.some(q => gFull(tree, q)); /* v.0624: the middle of a bridge needs both sides */ return !L.length || L.some(q => gFull(tree, q) || (cls && gUnfit(cls, q, tree) && GAME_NODES[q].need.some(w => gFull(tree, w)))); };
/* v.0604: what the tree of v.0602 and v.0603 cost, so it can be paid back */
const gOldPoints = tree => Object.keys(tree || {}).reduce((a, k) => a + num0(tree[k]) * (/^[a-z]+\.[np]$/.test(k) && !/^x\./.test(k) ? 3 : /^x\.|\.(c|j)$|^(cure|mage|shade)\.a$/.test(k) || k === 'cure.e' || k === 'shade.f' ? /^cure\.[cj]$/.test(k) ? 1 : 2 : 1), 0), num0 = v => Math.max(0, Number(v) || 0);
const gPoints = tree => Object.keys(GAME_NODES).reduce((a, k) => a + gLv(tree, k) * GAME_NODES[k].cost, 0);
/* v.0640 (GM: "tone it way back for testing talents and then tune it up once the game is closer to completion"; "when we are done all progress will get wiped"): while GAME_CHEAP is on, every talent point costs the same 25, mastery a quarter, and the talent screen has a Max everything button (1633).
   The old price rose forever and was made for a small tree: one branch would have taken over 200 cleared floors. The one after testing climbs gently and stops at 300; its numbers wait until the GM knows how long the game is. Turning it off comes with a wipe of what everybody has saved, since a reset pays back today's price. */
/* v.0640 (GM: "players should only be able to cap 2 trees in total points"): the most points a class can have in its tree. The two biggest trees are 127 together, the three smallest 135, so any two can be finished and never three; a scenario checks it when trees change. Bridges and the Health in the middle count too */
const GAME_TREE_CAP = 130, gCapped = (tree, k) => gPoints(tree) + GAME_NODES[k].cost > GAME_TREE_CAP;
const GAME_CHEAP = true, gPointPrice = n => GAME_CHEAP ? 25 : Math.min(300, 50 + 5 * n); // what the next point costs when n are owned
const gSpentAt = n => { let a = 0; for (let i = n; i > 0; i--) a += gPointPrice(i - 1); return a; }, gSpent = tree => gSpentAt(gPoints(tree));
const gNodePrice = (tree, k) => { const n = gPoints(tree); return gSpentAt(n + GAME_NODES[k].cost) - gSpentAt(n); };
/* v.0592 (GM: "when putting points into sword arm it should say 3% then 6% 9%"): what a talent gives in all with l points in it: its first number times l, or a line of its own here. A talent must read right at every one of its points.
   v.0593 (GM: "get rid of technical speech"): just the thing you get; no "teaches you", no "first … then". */
const gManaSay = (cls, k, tree, spell) => { const own = Object.keys(tree).filter(q => /^(mage|cure|summ)\.c$/.test(q) && gLv(tree, q)); return `+${GAME_CLASSES[cls].mana || (own.length && own[0] !== k) ? 2 : 6} Mana. ${spell}`; }; // whichever was bought first is the one that gave the 6
const gNewSay = id => `New ${GAME_AB[id].spell ? 'Spell' : 'Skill'}: ${GAME_AB[id].name}`;
const GAME_NODE_SAY = {
  'mage.c': (cls, l, tree) => gManaSay(cls, 'mage.c', tree, 'Unlock a Magic Spell'), 'cure.c': (cls, l, tree) => gManaSay(cls, 'cure.c', tree, `Unlock a Holy Spell${cls === 'cleric' ? ' and bring 1 more' : ''}`), 'summ.c': (cls, l, tree) => gManaSay(cls, 'summ.c', tree, 'Unlock a Summoning Spell'),
  'luck.o': (cls, l) => `Restock a shop for ${l > 1 ? 10 : 20} gold`, 'shade.h': () => 'New Skill: Sneak', 'luck.e': (cls, l) => `${l} in 10 loot drops: 1 grade better` };
/* v.0628 (GM: "take all the extra text out of talents it should just be +1 dex and you can mouse over dex to get details … same for all talents"): a talent says what you get in as few words as it can. A stat, Skill, Spell, weapon or effect named in it is underlined, and pointing at it (or tabbing to it) explains it: gTerms puts the marks in, GAME_TERMS and gTermSay have the words. A new talent keeps to this; a new effect gets its line here */
const gNodeText = (cls, k, l = 1, tree = {}) => { const N = GAME_NODES[k], s = N.sig && N.sig[cls], many = d => l < 2 ? d : d.replace(/\d+/, q => q * l), w = gGives(cls, k), ab = s && s.ab || N.ab, D = N.stat ? `+${l} ${N.n}` : w ? `Start runs with ${GAME_WEAPONS[w].fist ? 'Brass Knuckles' : (/^[AEIOU]/.test(w) ? 'an ' : 'a ') + w}` : GAME_NODE_SAY[k] && !(s && s.d) ? GAME_NODE_SAY[k](cls, l, tree) : ab ? gNewSay(ab) : s && s.d || many(N.d); return { n: s ? s.n : N.n, d: D, icon: s && s.icon || N.icon }; };
const GAME_TERMS = [ // [what it matches, what it means]
  ['off balance', 'Loses its next attack. A Boss hits half as hard instead.'], ['poison(?:ed)?', '5 damage a turn, for 3 turns.'], ['slow(?:ed)?', 'Moves half as far on its next turn.'], ['pinned', 'Can’t move or dodge, and shoots badly.'], ['frighten(?:ed)?', 'Hits 25% less hard.'], ['push back', 'As far as there is room.'],
  ['hiding|hide', 'Mobs can’t target you, and your next attack counts as from hiding.'], ['Sneak', 'Press C outside fights. Mobs may not notice you.'], ['Guard', '+10% Block with a shield, or Dodge without, until your next turn.'], ['Block', 'Chance that your shield stops part of a hit.'], ['Parry', 'Turns a melee hit aside.'], ['Dodge', 'Chance that a hit misses you.'],
  ['(?:Magic|Holy|Summoning) Spell', 'You choose which one in the Spells tab.'], ['on fire|[Bb]urns', '4 damage a turn, for 3 turns.'], ['bleed(?:ing)?', '6 damage a turn, for 3 turns.'], ['Crowd Favor', 'Turns your next miss into a hit.'], ['crits?', 'A Critical Hit does double damage.'], ['minions?', 'Fights beside you until the fight ends. You can have 2.'], ['Accuracy', 'Your chance to hit. Every 1% past 100% is 0.5% crit.'], ['grade', 'Common, Bronze, Silver, Gold, Legendary.'], ['rest', 'Fills your Health in a saferoom. Once a floor.'], ['Restock', 'New items. The price doubles each time you use it in that shop.'],
  ['Favorites', 'What you buy talents with.'], ['viewers', 'More viewers, more Favorites.'], ['ready', 'How soon you can use it again.'], ['shields?', 'Soaks up damage before your Health does.'], ['free kick', 'An unarmed attack that costs nothing.'], ['skill damage', 'Attacks other than your plain weapon attack.'] ];
const gTermSay = (cls, w) => { // what a marked word means ('' = nothing to say)
  const st = Object.keys(GAME_STATS).find(k => GAME_STATS[k][0] === w); if (st) return 'Each point: ' + GAME_STATS[st][1](1) + '.'; const a = Object.values(GAME_AB).find(q => q.name === w); if (a) return [a.use === 'atk' ? 'Attack.' : 'Spare Action.', a.spell ? a.mana ? `${a.mana} Mana.` : 'No Mana.' : '', a.cd && a.cd[0] ? `Every ${a.cd[0]} turns.` : '', a.say].filter(Boolean).join(' ');
  const g = w === 'Brass Knuckles' ? 'Knuckles' : w; if (Object.hasOwn(GAME_WEAPONS, g)) { const W = GAME_WEAPONS[g]; return `${W.lo}–${W.hi} damage. ${W.fist ? 'Counts as unarmed' : W.both ? 'Both hands' : 'One hand'}${W.far > 5 ? `, up to ${W.far} ft` : ''}.`; } const t = GAME_TERMS.find(q => new RegExp(`^(?:${q[0]})$`).test(w)); return t ? t[1] : ''; };
const gTermRe = (() => { const names = [...Object.values(GAME_STATS).map(q => q[0]), ...Object.values(GAME_AB).map(q => q.name).filter(Boolean), ...Object.keys(GAME_WEAPONS).filter(w => w !== 'Knuckles'), 'Brass Knuckles'].sort((a, b) => b.length - a.length); return new RegExp(`(?<![\\w-])(?:${[...names, ...GAME_TERMS.map(q => q[0])].join('|')})(?![\\w])`, 'g'); })();
const gTerms = (cls, text) => { const seen = new Set(); let out = '', at = 0; for (const m of text.matchAll(gTermRe)) { const w = m[0], say = gTermSay(cls, w); if (!say || seen.has(say)) continue; seen.add(say); out += esc(text.slice(at, m.index)) + `<span class="gtTerm" tabindex="0">${esc(w)}<i role="tooltip">${esc(say)}</i></span>`; at = m.index + w.length; } return out + esc(text.slice(at)); };

/* ---------- v.0602 (GM: "push the new talent tree"; "all branches for all classes lets go big"; "2 nodes there that go back into the middle … a utility or defense capstone"): the talent tree ----------
   Made with the GM in the Google Sheet "Dungeon Diver Extreme talent tree"; names, shapes, points and paths are the sheet's, so change them there too. One tree for each class, paid with that class's own Favorites.
   In the middle Health (5 points). Eleven branches of the same shape: a (start) → b c d e f and → g h i j k (two sides) → l (after either side) → m → n (capstone), and from l back inward o → p (a second capstone). Eleven links, each between two neighbours, open from either.
   A talent: [name, shape, points, what one point does, bonuses, icon, extra]. Shape: 0 hexagon (a strong passive), 1 diamond (a small stat), 2 octagon (a Skill, Spell or game changer, counts as 2 points), 3 circle (capstone, 3 points).
   Bonuses are numbers added to the crawler (gStats) and read by name in 1601 (odds, defense) and 1602 (everything that happens in a fight). extra: ab = the Skill or Spell it gives (GAME_AB); on = the weapon it needs (gFits); soon = not built; all = every number grows with the points.
   GM: a talent never sells something that does nothing. One whose weapon a class can't hold, or that isn't built, can't be bought (gUnfit); the talent after it opens from the one before it, but never two in a row. */
const GAME_BRANCH = [['two', 'Two-handed', '#f7ee4f'], ['one', 'One-handed', '#ffa63d'], ['fist', 'Unarmed', '#ff6248'], ['body', 'Toughness', '#63d3e6'], ['cure', 'Healing', '#5fe39a'], ['mage', 'Magic', '#5f9dff'], ['arc', 'Battlemage', '#8f7bff'], ['star', 'Charisma', '#ff6fc8'], ['luck', 'Fortune', '#e8c65a'], ['shade', 'Stealth', '#c07bff'], ['aim', 'Ranged', '#b4ec4a']];
const gFits = { two: C => !!GAME_WEAPONS[C.weapon].both && GAME_WEAPONS[C.weapon].far <= 20, one: C => !GAME_WEAPONS[C.weapon].both && GAME_WEAPONS[C.weapon].far <= 20, far: C => GAME_WEAPONS[C.weapon].far > 20, dag: C => C.weapon === 'Dagger', staff: C => C.weapon === 'Quarterstaff', wand: C => C.weapon === 'Wand', arc: C => C.weapon === 'Quarterstaff' || C.weapon === 'Wand', sh: C => !!C.shield, off: C => !!(C.shield || C.off), zap: (C, tree) => C.mana > 0 || gLv(tree, 'mage.a') > 0 };
const GAME_FIT_SAY = { two: 'a two-handed weapon', one: 'a one-handed weapon', far: 'a ranged weapon', dag: 'daggers', staff: 'a staff', wand: 'a wand', arc: 'a wand or staff', sh: 'a shield', off: 'a shield or an off-hand blade', zap: 'an attack Spell' };
const GAME_NODES = (() => {
  const N = {}, one = (b, k, [n, shape, max, d, g, icon, x = {}], more) => ({ b, k, n, shape, max, d, g, icon, cost: [1, 1, 2, 3][shape], need: [], any: null, ...x, ...more }), BEFORE = { a: '', b: 'a', c: 'b', d: 'c', e: 'd', f: 'e', g: 'a', h: 'g', i: 'h', j: 'i', k: 'j', l: 'fk', m: 'l', n: 'm', o: 'l', p: 'o' };
  const add = (b, L) => L.forEach((q, i) => { const k = 'abcdefghijklmnop'[i], p = [...BEFORE[k]].map(c => b + '.' + c); N[b + '.' + k] = one(b, k, q, { need: p }); }), link = (id, x, y, q) => { N[id] = one('', '', q, { need: [x, y] }); };
  N.health = one('', '', ['Tougher', 3, 5, '+5 Health', { hp: 5 }, 'g-health'], { cost: 1 });
  add('two', [
    ['Heavy Hands', 1, 2, '+5% damage with two-handed weapons', {dmg2: 5}, 'g-heavy-hands', { on: 'two' }],
    ['Weight Behind It', 1, 2, '+3% Accuracy with two-handed weapons', {acc2: 3}, 'weight-crush', { on: 'two' }],
    ['Charge', 2, 1, 'Charge: rush a Mob up to 30 ft away and hit it, in one attack', {}, 'g-charge', { on: 'two', ab: 'charge' }],
    ['Momentum', 1, 1, '+5% damage on turns you move', {mom: 5}, 'running-shoe', { on: 'two' }],
    ['Bone Breaker', 0, 3, '+6% damage to Mobs that are off balance', {bone: 6}, 'broken-bone'],
    ['Big Swings', 1, 2, '+5% damage with two-handed weapons', {dmg2: 5}, 'wood-axe', { on: 'two' }],
    ['Firm Grip', 1, 2, '+2% Accuracy with two-handed weapons', {acc2: 2}, 'grab', { on: 'two' }],
    ['Wide Arc', 0, 3, 'Attacks that hit several Mobs do 8% more damage', {wide: 8}, 'spinning-blades'],
    ['Follow Through', 1, 1, 'When you miss, the Mob still takes 15% of the damage', {graze: 15}, 'sword-slice', { on: 'two' }],
    ['Ground Slam', 2, 1, 'Ground Slam: hits every Mob beside you for light damage, and each loses its next attack', {}, 'quake-stomp', { on: 'two', ab: 'slam' }],
    ['Aftershock', 1, 2, 'Ground Slam does 15% more damage', {slam: 15}, 'earth-crack', { on: 'two' }],
    ['Finish It', 0, 2, '+10% damage to Mobs under half Health', {exec: 10}, 'g-finish-it'],
    ['Bloodlust', 0, 2, 'Killing a Mob heals you for 5', {killHp: 5}, 'heart-drop'],
    ['Wrecking Ball', 3, 1, 'Every 3rd hit with a two-handed weapon does 50% more, and the Mob loses its next attack', {wreck: 1}, 'wrecking-ball', { on: 'two' }],
    ['Planted', 0, 2, '3% less damage on turns you do not move', {plant: 3}, 'tree-roots'],
    ['Unstoppable', 3, 1, 'Once a fight, you shrug off a whole hit', {shrug: 1}, 'bull-horns']]);
  add('one', [
    ['Sword Arm', 1, 2, '+3% Accuracy with one-handed weapons', {acc1: 3}, 'g-sword-arm', { on: 'one' }],
    ['Quick Wrist', 1, 2, '+3% damage with one-handed weapons', {dmg1: 3}, 'quick-slash', { on: 'one' }],
    ['Double Strike', 2, 1, 'Double Strike: two quick hits at 60% damage each', {}, 'crossed-swords', { on: 'one', ab: 'dbl' }],
    ['Rhythm', 1, 1, '+5% damage to the Mob you hit last', {same: 5}, 'drum', { on: 'one' }],
    ['Keen Edge', 0, 3, '+2% crit with one-handed weapons', {crit1: 2}, 'g-keen-edge', { on: 'one' }],
    ['Sharpened', 1, 2, 'Critical Hits do 5% more damage', {sharp: 5}, 'anvil-impact', { on: 'one' }],
    ['Good Footing', 1, 2, '1% less damage while you hold a shield or an off-hand blade', {foot: 1}, 'footsteps', { on: 'off' }],
    ['Off-Hand Training', 0, 3, '+2% Block with a shield, or +2% Parry with an off-hand blade', {brace: 2}, 'g-pointed', { on: 'off', all: 1 }],
    ['Payback Swing', 1, 1, '+10% damage on your next attack after you block or parry', {pay: 10}, 'shield-reflect', { on: 'off' }],
    ['Disarm', 2, 1, 'Disarm: a light hit, and the Mob hits 40% less hard for 2 turns', {}, 'drop-weapon', { on: 'one', ab: 'disarm' }],
    ['Quick Recovery', 1, 2, 'Blocking or parrying heals you for 2', {recov: 2}, 'heart-plus', { on: 'off' }],
    ['Practiced', 0, 2, 'Your one-handed skills hit 10% harder', {skill1: 10}, 'g-practiced', { on: 'one' }],
    ['Keep Cutting', 0, 2, 'Each hit in a row on the same Mob does 3% more, up to 5 hits', {keep: 3}, 'sword-wound'],
    ['Flurry', 3, 1, 'Every 3rd attack with a one-handed weapon strikes again at half damage', {flurry: 1}, 'g-whirlwind', { on: 'one' }],
    ['Footwork', 0, 2, '+5 ft on your moves in fights', {step: 5}, 'leather-boot'],
    ['Riposte', 3, 1, 'When you block or parry a melee hit, you hit back for half damage', {ripo: 1}, 'g-juggernaut', { on: 'off' }]]);
  add('fist', [
    ['Bare Knuckles', 1, 2, 'Punch, an attack that needs no weapon, and +5% unarmed damage', {dmgF: 5}, 'fist', { ab: 'punch' }],
    ['Calloused Feet', 1, 2, '+3% unarmed Accuracy', {accF: 3}, 'foot-plaster'],
    ['Stomp', 2, 1, 'Stomp: a kick that does double damage to a Mob that is pinned or off balance', {}, 'boot-stomp', { ab: 'stomp' }],
    ['Barefoot', 1, 1, '+5 ft on your moves with no boots on', {bare: 5}, 'barefoot'],
    ['Running Start', 0, 3, '+6% unarmed damage on turns you move', {runF: 6}, 'sprint'],
    ['Heavy Heel', 1, 2, 'Your kicks do 5% more damage', {kick: 5}, 'high-kick'],
    ['Wrapped Fists', 1, 2, '+2% unarmed Accuracy', {accF: 2}, 'hand-bandage'],
    ['Dirty Boxing', 0, 3, '+2% unarmed crit', {critF: 2}, 'punch-blast'],
    ['Headlock', 1, 1, 'Mobs you hold hit 10% less hard', {lock: 10}, 'muscle-up'],
    ['Grapple', 2, 1, 'Grapple: grabs a Mob and pins it for 2 turns', {}, 'grab', { ab: 'grab' }],
    ['Choke Hold', 1, 2, 'Mobs you hold take 3 a turn', {choke: 3}, 'slipknot'],
    ['One-Two', 0, 2, '8% chance for an unarmed attack to strike twice', {onetwo: 8}, 'boxing-glove'],
    ['No Pants, No Problem', 0, 2, '3% less damage while you wear nothing on your legs', {nopants: 3}, 'underwear-shorts'],
    ['Flurry of Fists', 3, 1, 'One extra unarmed strike every turn', {extra: 1}, 'mailed-fist'],
    ['Stubborn', 0, 2, '4% less damage while under half Health', {grit: 4}, 'ram-profile'],
    ['Not Dead Yet', 3, 1, 'Once a floor, a killing blow leaves you at 30% Health', {yet: 1}, 'raise-zombie']]);
  add('body', [
    ['Thick Skin', 1, 2, '2% less damage', {red: 2}, 'g-thick-skin'],
    ['Hard to Kill', 1, 2, '+5 Health', {hp: 5}, 'g-hard-to-kill'],
    ['Iron Skin', 2, 1, 'Iron Skin: 40% less damage for 2 turns', {}, 'metal-golem-head', { ab: 'iron' }],
    ['Extra Padding', 1, 2, '+5 Health', {hp: 5}, 'abdominal-armor'],
    ['Brace', 0, 3, '+3% Block with your shield', {block: 3}, 'g-pointed', { on: 'sh' }],
    ['Built Like a Truck', 1, 1, '+15 Health', {hp: 15}, 'truck'],
    ['Scar Tissue', 1, 2, '+5 Health and 1% less damage', {hp: 5, red: 1}, 'scar-wound', { all: 1 }],
    ['Grit', 0, 2, '5% less damage while under half Health', {grit: 5}, 'g-grit'],
    ['Walk It Off', 1, 2, 'Guard also heals you for 4', {gheal: 4}, 'walk'],
    ['Last Stand', 2, 1, 'Once a fight, a killing blow leaves you at 1 Health', {last: 1}, 'g-last-stand'],
    ['Bad Attitude', 1, 1, '+5% damage while under half Health', {rage: 5}, 'angry-eyes'],
    ['Set Your Feet', 0, 2, 'Guard gives 5% more', {guard: 5}, 'g-set-feet'],
    ['Not Today', 0, 2, 'The first hit on you in each fight does 15% less', {today: 15}, 'stop-sign'],
    ['Bulwark', 3, 1, '8% less damage', {red: 8}, 'g-living-wall'],
    ['Prickly', 0, 2, 'Mobs that hit you in melee take 2', {prick: 2}, 'spiked-shell'],
    ['Payback', 3, 1, 'Mobs that hit you in melee take back 20% of the damage', {back: 20}, 'return-arrow']]);
  add('cure', [
    ['Mending', 2, 1, 'SPELL. Heal, and 6 Mana (+2 if you already have Mana)', {heal: 1}, 'healing', { ab: 'heal' }],
    ['Field Medicine', 1, 2, 'Healing is 10% stronger', {healUp: 10}, 'medical-pack'],
    ['Deep Reserves', 1, 2, '+2 Mana', {mana: 2}, 'water-drop'],
    ['Critical Care', 0, 2, 'Heals are 15% stronger on anyone under half Health', {care: 15}, 'heart-beats'],
    ['Cleanse', 2, 1, 'A Spell that takes away bleeds and other bad effects, plus a small heal', {}, 'soap', { soon: 1 }],
    ['Steady Hands', 1, 2, 'Healing is 5% stronger', {healUp: 5}, 'hand'],
    ['Well Stocked', 1, 2, '+1 Healing Potion to start', {potion: 1}, 'health-potion'],
    ['Catch Your Breath', 0, 3, '5% more Health back after a fight', {rest: 5}, 'lungs'],
    ['Tough Stomach', 1, 1, '+5 Health', {hp: 5}, 'stomach'],
    ['Room Service', 0, 2, '1 more saferoom rest a floor', {bed: 1}, 'bed'],
    ['Slow Sip', 1, 1, 'Potions also heal 5 a turn for 2 turns', {sip: 5}, 'drink-me'],
    ['Triage', 0, 2, 'Your first heal each fight costs 2 less Mana', {triage: 2}, 'first-aid-kit'],
    ['Good Bedside Manner', 0, 2, 'Whoever you heal gets +5% damage for a turn (you count)', {bedside: 5}, 'doctor-face'],
    ['Overflow', 3, 1, 'Healing also gives a shield for 30% of it', {over3: 0}, 'heart-shield'],
    ['Backup Plan', 0, 2, 'Potions are 10% stronger while you are under half Health', {backup: 10}, 'potion-ball'],
    ['Emergency Dose', 3, 1, 'Once a fight, at 25% Health or less, you drink a potion for free', {dose: 1}, 'syringe']]);
  add('mage', [
    ['Spark', 2, 1, 'SPELL. Dirt Clod, and 6 Mana (+2 if you already have Mana)', {magic: 1}, 'stone-pile', { ab: 'clod' }],
    ['Focus', 1, 2, '+4% Spell damage', {spell: 4}, 'crystal-ball'],
    ['Storm Student', 2, 1, 'The Lightning Bolt Spell', {}, 'lightning-storm', { ab: 'bolt' }],
    ['Deep Well', 1, 2, '+2 Mana', {mana: 2}, 'well'],
    ['Unstable', 0, 3, '+3% crit with Spells', {critS: 3}, 'star-swirl'],
    ['Raw Power', 1, 1, '+5% Spell damage', {spell: 5}, 'fire-ray'],
    ['Clear Mind', 1, 2, '+3% Accuracy with Spells', {sAcc: 3}, 'meditation'],
    ['Flow', 0, 2, '+1 Mana every 2 turns in a fight', {flow: 0.5}, 'at-sea'],
    ['Spare Battery', 1, 2, '+2 Mana', {mana: 2}, 'battery-75'],
    ['Blink', 2, 1, 'The Blink Spell: jump up to 20 ft, as your spare Action', {}, 'teleport', { ab: 'blink' }],
    ['Long Reach', 1, 1, 'Spells reach 10 ft farther', {reach: 10}, 'wizard-staff'],
    ['Leftovers', 0, 2, 'Killing a Mob with a Spell gives back 2 Mana', {left: 2}, 'meal'],
    ['Mix It Up', 0, 2, '+8% damage when you cast a different Spell than last turn', {mix: 8}, 'juggler'],
    ['Overload', 3, 1, '+12% Spell damage, and every 4th Spell is free', {spell: 12, echo: 1}, 'lightning-tree'],
    ['Warded Robes', 0, 2, '3% less damage while you have Mana', {robes: 3}, 'robe'],
    ['Mana Shield', 3, 1, 'A third of every hit comes out of your Mana instead', {mshield: 33}, 'magic-shield']]);
  add('arc', [
    ['Arcane Arms', 1, 2, '+3% Accuracy with wands and staves', {accA: 3}, 'orb-wand', { on: 'arc' }],
    ['Live Wire', 1, 2, '+5% wand damage', {dmgW: 5}, 'plug', { on: 'wand' }],
    ['Arc Zap', 2, 1, 'A wand bolt that jumps to 2 more Mobs for half damage, and costs no Mana', {}, 'chain-lightning', { on: 'wand' }],
    ['Static', 1, 1, 'Mobs you hit with a wand do 5% less damage on their next turn', {static: 5}, 'electric', { on: 'wand' }],
    ['Overcharged', 0, 3, 'Your wand skills hit 8% harder', {skillW: 8}, 'battery-plus', { on: 'wand' }],
    ['Quick Draw', 1, 2, '+5% wand damage on your first turn', {openW: 5}, 'fairy-wand', { on: 'wand' }],
    ['Focus Crystal', 1, 2, '+4% Spell damage while you hold a staff', {spellSt: 4}, 'crystal-growth', { on: 'staff' }],
    ['Conduit', 0, 3, 'Hits with your staff have a 15% chance to give back 1 Mana', {cond: 15}, 'lightning-arc', { on: 'staff' }],
    ['Old Oak', 1, 1, '+3 Mana while you hold a staff', {mana: 3}, 'oak', { on: 'staff' }],
    ['Channel', 2, 1, 'Channel: your Spells do 25% more damage for 2 turns, but you can’t move', {}, 'ringed-beam', { on: 'staff', ab: 'channel' }],
    ['Twirl', 1, 2, '+2% Parry with your staff', {twirl: 2}, 'bo', { on: 'staff' }],
    ['Spellstrike', 0, 2, 'Your next wand or staff attack after a Spell does 10% more damage', {after: 10}, 'magic-swirl', { on: 'arc' }],
    ['Siphon', 0, 2, 'Critical Hits with wands and staves give back 1 Mana', {siphon: 1}, 'drop', { on: 'arc' }],
    ['Arcane Overdrive', 3, 1, 'Every 3rd hit with a wand or staff also casts your cheapest attack Spell for free', {over3: 1}, 'embrassed-energy', { on: 'arc' }],
    ['Grounded', 0, 2, '2% less damage while you hold a wand or staff', {ground: 2}, 'anchor', { on: 'arc' }],
    ['Backfire', 3, 1, 'Once a fight, the first Mob to hit you in melee is blasted back 15 ft and loses its next attack', {blast: 1}, 'mine-explosion']]);
  add('star', [
    ['Showmanship', 1, 2, '+8% Favorites and a bigger crowd', {views: 8}, 'microphone'],
    ['Trash Talk', 1, 2, 'Mobs beside you have 2% less Accuracy', {trash: 2}, 'talk'],
    ['Stare Down', 2, 1, 'Intimidate: a frightened Mob hits 25% less hard for 3 turns', {}, 'eyestalk', { ab: 'intimidate' }],
    ['Villain Edit', 1, 2, '+5% chance to Intimidate, and +5% Favorites', {scare: 5, views: 5}, 'domino-mask', { all: 1 }],
    ['Rattled', 0, 3, '+5% damage to frightened Mobs', {rattle: 5}, 'terror'],
    ['Encore', 1, 1, 'Critical Hits draw a bigger crowd', {cheer: 1}, 'party-popper'],
    ['Haggler', 1, 2, 'Shops are 5% cheaper', {haggle: 5}, 'shaking-hands'],
    ['AI’s Pet', 0, 2, '+1 AI Favor', {favor: 1}, 'robot-golem'],
    ['Good Company', 1, 2, '+2% Accuracy for the whole party', {good: 2}, 'three-friends'],
    ['Call a Play', 2, 1, 'Call a Play: +10% Accuracy and damage for the whole party, for 2 turns', {}, 'megaphone', { ab: 'play' }],
    ['Extended Cut', 1, 1, 'Boosts for the party last 1 turn longer', {ext: 1}, 'clapperboard'],
    ['Crowd Work', 0, 2, 'Each kill gives +3% damage for the rest of the fight', {crowd: 3}, 'public-speaker'],
    ['Fan Favorite', 0, 2, '+10% Favorites from Bosses', {favBoss: 10}, 'star-medal'],
    ['Headliner', 3, 1, '+25% Viewers, and using AI Favor also heals you for 15', {views: 25, favHeal: 15}, 'light-projector'],
    ['Sympathy Vote', 0, 2, '+3% Dodge while under half Health', {symp: 3}, 'tear-tracks'],
    ['Big Entrance', 3, 1, 'Each Mob has a 45% chance to waste its first turn', {entrance: 45}, 'theater-curtains']]);
  add('luck', [
    ['Savings', 1, 2, '+10 gold to start', {gold0: 10}, 'piggy-bank'],
    ['Finders Keepers', 1, 2, '+10% gold', {gold: 10}, 'coins'],
    ['Welcome Gift', 2, 1, 'Start with a loot box', {box: 1}, 'present'],
    ['Loose Change', 1, 2, 'Mobs drop 2 more gold', {coins: 2}, 'two-coins'],
    ['Good Eye', 0, 2, '1 in 10 loot drops is a grade better', {luck: 1}, 'magnifying-glass'],
    ['Regular Customer', 1, 1, 'Shops carry 1 more item', {stock: 1}, 'shop'],
    ['Rabbit’s Foot', 1, 2, '+1% Dodge', {dodge: 1}, 'rabbit'],
    ['Lucky', 0, 3, '+1% crit with everything', {crit: 1}, 'clover'],
    ['Lost and Found', 1, 2, '5% chance that a Mob drops a Healing Potion', {drop: 5}, 'potion-of-madness'],
    ['Coin Flip', 2, 1, 'Coin Flip. Heads: your next attack does double damage. Tails: half', {}, 'coinflip', { ab: 'flip' }],
    ['Loaded Coin', 1, 1, 'Coin Flip lands heads 60% of the time instead of 50%', {loaded: 1}, 'token'],
    ['Hot Streak', 0, 2, 'Each Critical Hit gives +2% crit for the rest of the fight', {hot: 2}, 'flame'],
    ['Double Bagged', 0, 2, 'Loot boxes have a 10% chance of a second item', {bag2: 10}, 'swap-bag'],
    ['Jackpot', 3, 1, 'Boss Boxes and chests are one grade better', {jackpot: 1}, 'cherry'],
    ['Close Call', 0, 2, '3% of hits on you miss while you are under half Health', {close: 3}, 'dice-six-faces-one'],
    ['Lucky Break', 3, 1, '12% of the hits on you miss after all', {luckyMiss: 12}, 'horseshoe']]);
  add('shade', [
    ['Soft Steps', 2, 1, 'Sneak outside fights', {sneak: 1}, 'hood'],
    ['Ambusher', 1, 2, '+8% damage when you attack from hiding', {hide: 8}, 'cloak-dagger'],
    ['Poison Blade', 2, 1, 'Poison Blade: your next 3 attacks poison for 5 a turn, for 3 turns', {}, 'poison-bottle', { ab: 'poison' }],
    ['Quick Hands', 1, 2, '+3% Accuracy with daggers', {accD: 3}, 'thrown-daggers', { on: 'dag' }],
    ['Cheap Shot', 0, 3, '+8% damage to Mobs that are off balance, pinned, bleeding or poisoned', {cheap: 8}, 'backstab'],
    ['Open Wounds', 2, 1, 'Critical Hits with daggers bleed for 6 a turn, for 3 turns', {bleed: 6}, 'g-open-wounds', { on: 'dag' }],
    ['Light Feet', 1, 2, 'Mobs notice you from 5 ft less far away', {quiet: 5}, 'feather'],
    ['Slippery', 0, 3, '+3% to slip past a Mob', {slip: 3}, 'eel'],
    ['Fast Shoes', 1, 2, '+5 ft on your first move each fight', {shoes: 5}, 'wingfoot'],
    ['Vanish', 2, 1, 'Vanish: Mobs lose track of you, as your spare Action', {}, 'invisible', { ab: 'vanish' }],
    ['Lie Low', 1, 1, '+5% to slip past a group of Mobs', {lie: 5}, 'ninja-head'],
    ['Knife Work', 0, 2, '+3% crit with daggers', {critD: 3}, 'plain-dagger', { on: 'dag' }],
    ['Lingering Pain', 0, 2, 'Your bleeds and poisons do 2 more a turn', {linger: 2}, 'bleeding-wound'],
    ['First Blood', 3, 1, 'Your first hit in a fight is a Critical Hit', {blood: 1}, 'bloody-sword'],
    ['Slip Away', 0, 2, 'After a hit, 4% less damage until your next turn', {slipA: 4}, 'dodge'],
    ['Smoke Trick', 3, 1, 'Once a fight, at 40% Health or less, you Vanish for free and heal 20', {smoke: 1}, 'smoke-bomb']]);
  add('aim', [
    ['Steady Aim', 1, 2, '+3% Accuracy at range', {rAcc: 3}, 'archery-target', { on: 'far' }],
    ['Strong Draw', 1, 2, '+5% damage at range', {rDmg: 5}, 'high-shot', { on: 'far' }],
    ['Power Shot', 2, 1, 'Power Shot: one heavy shot for double damage', {}, 'heavy-arrow', { on: 'far', ab: 'power' }],
    ['Point Blank', 1, 2, '+5% damage to Mobs within 10 ft', {near: 5}, 'arrow-cluster', { on: 'far' }],
    ['Long Shot', 0, 3, '+6% damage to Mobs more than 20 ft away', {long: 6}, 'on-target', { on: 'far' }],
    ['Opening Volley', 1, 1, '+10% damage on your first turn', {open: 10}, 'arrows-shield', { on: 'far' }],
    ['Keep Your Distance', 1, 2, '+2% Dodge while no Mob is beside you', {apart: 2}, 'path-distance'],
    ['Sharp Eye', 0, 3, '+2% crit at range', {rCrit: 2}, 'hawk-emblem', { on: 'far' }],
    ['Breathe Out', 1, 2, '+2% Accuracy on turns you do not move', {still: 2}, 'wind-slap', { on: 'far' }],
    ['Double Shot', 2, 1, 'Every 4th shot fires twice', {twin: 1}, 'split-arrows', { on: 'far' }],
    ['Quick Reload', 1, 1, 'Your ranged skills hit 5% harder', {shotAb: 5}, 'quiver', { on: 'far' }],
    ['Trick Shots', 0, 2, 'Your ranged skills hit 10% harder', {shotAb: 10}, 'bowman', { on: 'far' }],
    ['Sitting Duck', 0, 2, '+5% damage to Mobs that are pinned or slowed', {sit: 5}, 'duck'],
    ['Deadeye', 3, 1, 'Critical Hits at range do 2.5 times the damage', {deadeye: 0.5}, 'bullseye', { on: 'far' }],
    ['Backpedal', 0, 2, '+3% Dodge on turns you move', {backp: 3}, 'back-forth'],
    ['Disengage', 3, 1, 'Once a fight, when a Mob reaches you, you jump back out of its reach for free', {diseng: 1}, 'jump-across']]);
  link('x.juggernaut', 'fist.i', 'body.d', ['Juggernaut', 2, 1, '+4% damage in melee, and 4% less damage taken', {mDmg: 4, red: 4}, 'rhinoceros-horn']);
  link('x.fieldsurgeon', 'body.i', 'cure.d', ['Field Surgeon', 2, 1, 'Healing yourself also gives 8% less damage until your next turn', {surg: 8}, 'scalpel']);
  link('x.battlemedic', 'cure.i', 'mage.d', ['Battle Medic', 2, 1, '+2 Mana, and Heal gives 15% more', {mana: 2, healUp: 15}, 'caduceus']);
  link('x.showstopper', 'arc.i', 'star.d', ['Showstopper', 2, 1, 'Critical Hits with Spells frighten the Mob for a turn', {show: 1}, 'screaming', { on: 'zap' }]);
  link('x.sponsored', 'star.i', 'luck.d', ['Sponsored', 2, 1, '+12% Favorites, a bigger crowd and +12% gold', {views: 12, gold: 12}, 'price-tag']);
  link('x.stickyfingers', 'luck.i', 'shade.d', ['Sticky Fingers', 2, 1, 'The first Mob you hit from hiding each fight drops 10 gold', {sticky: 10}, 'robber-hand']);
  link('x.sniper', 'shade.i', 'aim.d', ['Sniper', 2, 1, '+5% crit at range and +10% damage from hiding', {rCrit: 5, hide: 10}, 'crosshair', { on: 'far' }]);
  link('x.switchhitter', 'aim.i', 'two.d', ['Switch Hitter', 2, 1, '+8% damage when you switch between melee and ranged', {swap: 8}, 'switch-weapon']);
  link('x.weaponmaster', 'two.i', 'one.d', ['Weapon Master', 2, 1, '+4% damage and +3% Accuracy with melee attacks', {mDmg: 4, mAcc: 3}, 'all-for-one']);
  link('x.barfight', 'one.i', 'fist.d', ['Bar Fight', 2, 1, 'Your one-handed attacks have a 20% chance to add a free kick', {kickin: 20}, 'beer-stein', { on: 'one' }]);
  link('x.dualcaster', 'mage.i', 'arc.d', ['Dual Caster', 2, 1, '+2 Mana, and +5% damage with Spells, wands and staves', {mana: 2, spell: 5, dmgA: 5}, 'burning-embers']);
  N['cure.g'].need = []; // "Well Stocked" comes straight from the center (the sheet), so the Survivor side doesn't ask for a Spell
  /* What a class gets in place of the usual. ab: another Skill or Spell; g: bonuses on top; d: what it says */
  const sig = (k, cls, n, d, x) => { (N[k].sig = N[k].sig || {})[cls] = { n, d, ...x }; };
  sig('one.n', 'fighter', 'Whirlwind', N['one.n'].d + ', and Cleave is ready 1 turn sooner', { g: { cdCleave: 1 } }); sig('body.n', 'fighter', 'Living Wall', N['body.n'].d + ', and Shield Bash is ready 1 turn sooner', { g: { cdBash: 1 } }); sig('cure.n', 'wizard', 'Aegis', N['cure.n'].d + ', and the Shield Spell soaks up 10 more', { g: { soak: 10 } });
  sig('mage.a', 'wizard', 'Fire Fingers', '', { ab: 'fire', icon: 'flamer' }); sig('mage.c', 'wizard', 'Frost Scar', 'The Frost Scar Spell: less damage than Lightning Bolt, but the Mob moves half as far for 2 turns', { ab: 'frost', icon: 'ice-bolt' }); sig('mage.n', 'wizard', 'Archmage', '+12% Spell damage, every 4th Spell is free, and your Spells are ready 1 turn sooner', { g: { cdBolt: 1, cdWard: 1, cdFrost: 1, cdBlink: 1, cdHeal: 1 } });
  sig('arc.n', 'wizard', 'Arcane Overdrive', N['arc.n'].d + ', with 25% more damage', { g: { free: 25 } }); sig('star.c', 'fighter', 'Battle Cry', 'Battle Cry: +15% damage for the whole party, for 2 turns', { ab: 'cry', icon: 'shouting' });
  sig('shade.a', 'rogue', 'Smoke Bomb', 'Smoke Bomb: Mobs within 10 ft miss half the time on their next attack', { ab: 'bomb', icon: 'smoke-bomb' }); sig('shade.j', 'rogue', 'Decoy', 'Decoy: a fake you that takes the next 2 hits meant for you, for up to 2 turns', { ab: 'decoy', icon: 'scarecrow' });
  sig('shade.n', 'rogue', 'Assassin', N['shade.n'].d + ', and every 3rd dagger attack strikes again at half damage', { g: { fang: 1 } }); sig('shade.n', 'ranger', 'Ghost Shot', N['shade.n'].d + ', and attacks from hiding hit 15% harder', { g: { hide: 15 } }); sig('aim.n', 'ranger', 'Hawkeye', N['aim.n'].d + ', and Arrow to the Knee is ready 1 turn sooner', { g: { cdKnee: 1 } });
  return N;
})();
const gLv = (tree, k) => Math.max(0, Math.min(GAME_NODES[k] ? GAME_NODES[k].max : 0, Number((tree || {})[k]) || 0)), gFull = (tree, k) => gLv(tree, k) >= GAME_NODES[k].max;
const gUnfit = (cls, k, tree = {}) => { const N = GAME_NODES[k], C = GAME_CLASSES[cls]; return N.soon ? 'Nothing in the dungeon does that to you yet, so this isn’t for sale.' : N.on && !gFits[N.on](C, tree) ? N.on === 'zap' ? 'Needs an attack Spell. Spark, in Magic, gives you one.' : `Needs ${GAME_FIT_SAY[N.on]}. ${C.name}s don’t carry one yet.`.replace('daggers. ' + C.name + 's don’t carry one', 'daggers. ' + C.name + 's don’t carry them') : ''; }; // why this class can't have it ('' = it can)
const gOpen = (tree, k, cls) => { const L = GAME_NODES[k].need; return !L.length || L.some(q => gFull(tree, q) || (cls && gUnfit(cls, q, tree) && GAME_NODES[q].need.some(w => gFull(tree, w)))); };
const gPoints = tree => Object.keys(GAME_NODES).reduce((a, k) => a + gLv(tree, k) * GAME_NODES[k].cost, 0);
/* v.0602 (GM: "id like to make leveling too slow then massage it upwards instead of to fast and trying to tone it back"): when in doubt, dearer. */
const gPointPrice = n => n < 7 ? 50 * n + 50 : n < 15 ? 350 + 100 * (n - 6) : 1150 + 200 * (n - 14); // what the next point costs when n are owned: 50, 100 … 350, then +100 a time, then +200 (GM: "let the costs jump pretty decently")
const gSpentAt = n => { let a = 0; for (let i = n; i > 0; i--) a += gPointPrice(i - 1); return a; }, gSpent = tree => gSpentAt(gPoints(tree));
const gNodePrice = (tree, k) => { const n = gPoints(tree); return gSpentAt(n + GAME_NODES[k].cost) - gSpentAt(n); };
/* v.0592 (GM: "when putting points into sword arm it should say 3% then 6% 9%"): what a talent gives in all with l points in it: its first number times l, or a line of its own here. A talent must read right at every one of its points.
   v.0593 (GM: "get rid of technical speech"): just the thing you get; no "teaches you", no "first … then". */
const gManaSay = (cls, k, tree, spell) => { const own = Object.keys(tree).filter(q => /^(mage|cure)\.a$/.test(q) && gLv(tree, q)); return `${GAME_CLASSES[cls].mana || (own.length && own[0] !== k) ? '+2' : 6} Mana and ${spell}`; }; // whichever was bought first is the one that gave the 6
const GAME_NODE_SAY = {
  'mage.a': (cls, l, tree) => cls === 'wizard' ? '+2 Mana and the Fire Fingers Spell: short range, and the Mob burns for 4 a turn, for 3 turns' : gManaSay(cls, 'mage.a', tree, 'the Dirt Clod Spell'), 'cure.a': (cls, l, tree) => gManaSay(cls, 'cure.a', tree, 'the Heal Spell'),
  'mage.h': (cls, l) => `+1 Mana every ${l > 1 ? 'turn' : '2 turns'} in a fight`, 'shade.g': (cls, l) => `Mobs notice you from ${45 - 5 * l} ft instead of 45`, 'shade.a': () => 'Sneak (C, outside fights). 30 to 40% chance to slip past a Mob', 'cure.g': (cls, l) => `+${l} Healing Potion${l > 1 ? 's' : ''} to start`,
  'cure.j': (cls, l) => `Rest in saferooms ${l + 1} times a floor instead of once`, 'luck.e': (cls, l) => `${l} in 10 loot drops are a grade better`, 'fist.a': (cls, l) => `Punch, an attack that needs no weapon, and +${5 * l}% unarmed damage` };
const gNodeText = (cls, k, l = 1, tree = {}) => { const N = GAME_NODES[k], s = N.sig && N.sig[cls], many = d => l < 2 ? d : N.all ? d.replace(/\d+/g, q => q * l) : d.replace(/\d+/, q => q * l); const n = s ? s.n : N.n, D = GAME_NODE_SAY[k] && !(s && s.d) ? GAME_NODE_SAY[k](cls, l, tree) : s && s.d || many(N.d), t = D.startsWith(n + ': ') || D.startsWith(n + '. ') ? D.slice(n.length + 2) : D; return { n, d: t[0].toUpperCase() + t.slice(1), icon: s && s.icon || N.icon }; };

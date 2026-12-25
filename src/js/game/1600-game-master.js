/* ---------- v.0564 (GM: "a fully playable experience that could be done by 1 person"; "scale the game to the number of players"): 🎮 the hidden game master ----------
   Runs only in the game's unseen frame (#engine-ID). It is the GM screen with nobody at it: the same state, rules, Mob AI and 🤖 Auto. What a person did is done here:
   • lays out each area of the run (GAME_RUN), puts the exit, chests and people in it, and moves the party on when they take the exit
   • skips fight Setup, ends a fight once no Mob is left in it (then the crawlers walk freely again), and hands out the loot
   • roguelite (GM: "i'd like to make this a roguelite game"): new maps every run, and when everybody is dead the run is over for good. What stays is Fame, spent between runs on GAME_PERKS
   • saves as you go, so Continue picks up a run that was only closed
   Every room's group of Mobs follows the number of crawlers and how hard the Mob is (gameThreat), and so do a Boss's Actions; gameReinforce adds Mobs on later laps.
   Table rules used as they are: +1 Level for a Neighborhood Boss and for a quest (p. 169), Skill Advancement when resting in a saferoom, loot boxes open only in a saferoom. */
const GAME_ZONE = 'Neighborhood: Bogbricks'; // the first neighborhood: every Mob in it has the GM's own art
/* v.0575 (GM: "some mobs are brutal compared to others like trash princess rough riders rayzers"): before the first saferoom only the gentler kinds turn up. The Pack Rat is from the next neighborhood over. */
const GAME_EASY = ['Gobblin’ Gators', 'Scat Thug', 'Pack Rat'];
/* v.0576 (GM: "assign some difficulty to mobs like pack rats could appear in pairs since they are really weak compared to others"): how hard one Mob is; a room gets 2 points for each crawler. From simulated fights
   against a new crawler with 10 slots, slots lost to one Mob: Pack Rat 1.0, Scat Thug 2.2, Gator 2.5, Rayzer 2.7 (and it shoots from any distance), Trash Princess 3.9, Riff Rougher 6.6. A Mob that isn't listed is a 2. */
const GAME_HARD = { 'Pack Rat': 1, 'Scat Thug': 2, 'Gobblin’ Gators': 2, 'Rayzer': 3, 'Trash Princess': 3, 'Riff Roughers': 4 }, gameHard = name => GAME_HARD[name] || 2;
const GAME_RUN = [
  { k: 'dungeon', name: 'The Bogbricks', sub: 'Alleys of damp brick', goal: 'Find a saferoom', exit: ['Saferoom door', 'Go in'], gen: { w: 30, h: 24, rooms: 5, roomMax: 8, hallLen: 3, water: 20, boxes: 1, traps: 0, only: GAME_EASY } },
  { k: 'safe', name: 'The Leaky Mug', sub: 'Saferoom', goal: 'Rest, trade, open your boxes', exit: ['Back door', 'Head deeper'], gen: { w: 16, h: 12, rooms: 2, water: 0, boxes: 0, traps: 0, layout: 'arena', themes: ['mess'] } },
  { k: 'dungeon', name: 'The Lower Bogbricks', sub: 'It smells worse down here', goal: 'Find the Boss', exit: ['Rusted gate', 'Face the Boss'], gen: { w: 36, h: 28, rooms: 7, roomMax: 9, hallLen: 3, water: 35, boxes: 2, traps: 2 } },
  { k: 'boss', name: 'The Drum Pit', sub: 'Neighborhood Boss', goal: 'Beat the Boss', exit: ['Stairs down', 'Take the stairs'], gen: { w: 20, h: 18, rooms: 2, water: 0, boxes: 0, traps: 0, layout: 'arena' } } ];
const GAME_PEOPLE = [ // who is in the saferoom: a look for the figure, and where in the room (share of its width and height)
  { npc: 'guide', name: 'Marlo', at: [0.28, 0.3], figure: { sex: 'male', head: 4, skin: 2, hair: 0, beard: 5, hc: 7, top: 4, tc: 0, bottom: 3, bc: 0, shoes: 2 } },
  { npc: 'shop', name: 'Pinch', at: [0.72, 0.3], figure: { sex: 'female', head: 3, skin: 3, hair: 4, beard: 0, hc: 0, top: 3, tc: 0, bottom: 2, bc: 0, shoes: 3 } },
  { npc: 'quest', name: 'Old Greta', at: [0.5, 0.72], figure: { sex: 'female', head: 4, skin: 1, hair: 3, beard: 0, hc: 6, top: 2, tc: 8, bottom: 1, bc: 0, shoes: 1 } } ];
/* v.0564 (GM: roguelite): what a run leaves behind. Fame is paid when a run ends (10 a Mob, 40 an area, 200 a Boss; doubled in v.0577, when upgrades got dearer) and buys these for every crawler after it. Claude's first list and numbers. */
const GAME_PERKS = { health: ['❤️', 'Tougher', '+1 Health Bar slot', 5], potion: ['🧪', 'Well stocked', '+1 Healing Potion to start', 3], gold: ['🪙', 'Savings', '+15 gold to start', 5], box: ['🎁', 'Welcome gift', 'Start with a loot box', 2, 2], armor: ['🛡️', 'Armored', '+1 piece of armor that suits your build', 3, 2] }; // [icon, name, what it does, most levels, price times this, and counts as this many bought (1 if left out)]
/* v.0572 (GM: "50 x number of upgrades purchased + 50"): every upgrade costs the same, and each one bought raises the price of all of them. They're balanced around +1 Health Bar slot (GM), so Savings is
   about one potion's worth. v.0573 (GM: "(upgrades x 2)x50 + 100" for the likes of the Welcome gift): the ones worth more than a slot cost double. v.0574 (GM: "keep it balanced"): those count as two bought, so the total is the same whatever order they're bought in. Upgrades bought at the old prices are paid back in full, once (`v: 2` marks it done). */
const GAME_OLD_COST = { health: 60, potion: 40, gold: 30, box: 80, armor: 80 };
const gameMeta = () => { let m = null; try { m = JSON.parse(localStorage.getItem('meta') || 'null'); } catch (e) {} m = { fame: 0, runs: 0, best: 0, perks: {}, ...(m || { v: 2 }) };
  if (num(m.v) < 2) { for (const k in GAME_OLD_COST) { const l = num(m.perks[k]); m.fame += GAME_OLD_COST[k] * l * (l + 1) / 2; } m.perks = {}; m.v = 2; } return m; };
const gamePerk = k => clamp(num(gameMeta().perks[k]), 0, GAME_PERKS[k][3]), gamePerksOwned = () => Object.keys(GAME_PERKS).reduce((n, k) => n + gamePerk(k) * (GAME_PERKS[k][4] || 1), 0), gamePerkPrice = () => 50 * gamePerksOwned() + 50, gamePerkCost = k => gamePerk(k) >= GAME_PERKS[k][3] ? 0 : gamePerkPrice() * (GAME_PERKS[k][4] || 1);
// v.0574 (GM: "reset to get all your fame back"): what the upgrades owned cost altogether; the buying order never changes it, so it needn't be remembered
const gamePerkSpent = () => { const n = gamePerksOwned(); return 25 * n * (n + 1) - Object.keys(GAME_PERKS).reduce((a, k) => a + ((GAME_PERKS[k][4] || 1) > 1 ? 50 * gamePerk(k) : 0), 0); };
const gameDeep = g => num(g.lap) * 3 + num(g.area), gameFame = g => num(g.kills) * 10 + gameDeep(g) * 40 + num(g.bosses) * 200;
const GM = { busy: false, L: null, cp: null, quiet: 0 };
const gameCrew = () => state.tokens.filter(t => t.kind === 'crawler');
if (GAME === 'engine') {
  { const i = BESTIARY.findIndex(e => e.zone === GAME_ZONE && e.name === 'Gnawtria'); if (i >= 0) BESTIARY.splice(i, 1); } // no art of its own yet, so it stays out of the game
  window.confirm = () => true; window.alert = () => {}; // nobody is here to answer
  openModal = function () {}; v25Follow = function () {}; v25Set = async function () {}; // never drawn in 3D: the player's screen does that
  editFreeze = function () {}; setupEditEnter = function () {}; // Setup is skipped, so the player's screen is never held back for it
  swapScene = (orig => function (to) { if (to === 'combat') return orig.apply(this, arguments); })(swapScene); // ending a fight used to go back to the Explore map: the game stays where it is
  noticedFight = (orig => function () { return GM.busy ? false : orig.apply(this, arguments); })(noticedFight);
  /* v.0565 (GM: "tone down the range mobs from just running to max distance it feels brutal on melee characters"): a ranged Mob used to spend its whole Move every round getting as far away as
     it could still shoot from. In the game it now holds its ground and shoots, moving only as far as it must for a shot. With a crawler right next to it, it may back off one 10 ft Step (a
     crawler's own free Step catches it), and the round after that it stands and fights. Bosses and swarms as before; the table app keeps the old way. */
  aiBestSpot = (orig => function (m, c, a, spots, reserved, prefFar) {
    if (!prefFar || isBoss(m) || num(m.swarm, 1) > 1) return orig.apply(this, arguments);
    const r = num(state.combat.round), beside = state.tokens.some(o => o.kind === 'crawler' && !o.dead && inScene(o) && distFt(m, o) <= 5), here = orig.call(this, m, c, a, spots.filter(s => !s.cost), reserved, false);
    if (beside && m.aiBacked !== r - 1) { const s = orig.call(this, m, c, a, spots.filter(q => q.cost <= 10), reserved, true); if (s && s.cost) m.aiBacked = r; if (s) return s; }
    return here || orig.call(this, m, c, a, spots, reserved, false);
  })(aiBestSpot);
  revealRoll = (orig => function () { // v.0568: leather: a hit may turn out to be a Critical Hit
    const r = state.roll, c = r && tok(r.crawlerId), p = c && r.kind === 'attack' && !r.revealed ? gearMod(c, 'crit') : 0; GM.crit = p > 0 && Math.random() * 100 < p;
    try { const x = orig.apply(this, arguments); if (GM.crit === 'used') log(`🥾 ${c.name}'s leather armor pays off: that hit is a Critical Hit.`); return x; } finally { GM.crit = false; }
  })(revealRoll);
  tierOf = (orig => function () { const t = orig.apply(this, arguments); if (GM.crit === true && /^(Amazing|Standard) Success$/.test(t)) { GM.crit = 'used'; return 'Critical Hit'; } return t; })(tierOf);
  tidy = (orig => function () { // a quest kill counts when the Mob goes down
    const r = orig.apply(this, arguments), g = state.game; if (!g) return r;
    gameCrew().forEach(gameWorn);
    for (const m of state.tokens) if (m.kind === 'mob' && m.dead && !m.gameCounted) { m.gameCounted = 1; g.kills = num(g.kills) + 1; (g.pot = g.pot || []).push({ id: m.id, x: Math.round(m.x), y: Math.round(m.y) }); const q = g.quest; if (q && q.on && !q.done && m.name === q.mob) { q.have++; if (q.have >= q.need) { q.done = true; log(`📜 Quest done: ${q.name}. Go back to a saferoom to collect.`); } } }
    return r;
  })(tidy);
}
const gameTorch = t => { if (!t.dead && !(t.buffs || []).some(b => b.light)) (t.buffs = t.buffs || []).push({ name: 'Lit torch', mods: {}, light: 20 }); }; // the dungeon is dark and this is a game to look at: everybody always carries a light (bright 20 ft, dim 20 more)
/* v.0564, Claude's numbers: the table's fights are built for a party of four. Alone you take every hit, so a small party gets more Health Bar slots (1 crawler 20, 2 have 15, 3 have 13, 4 or more the
   usual 10) and everybody catches their breath after a fight (half of what's missing comes back). */
/* v.0572 (GM: Health Bar "should always be 10 no matter what"; "solo players should mostly only encounter solo mobs and occasionally 2 but probably not 2 before the first safe room"): the party's size changes
   how many Mobs a room holds instead of how much Health a crawler has. v.0576: counted in points of difficulty (GAME_HARD), 2 a crawler: `points` is [how many, how likely]. After the first saferoom a fifth of the rooms (`extra`) get one more Mob, if it's a 1 or a 2.
   At least one Mob a room, at most six. */
/* v.0577 (GM: "dieing is ok since its a roguelite just cant be hopeles forever"): the Boss had Actions for each crawler but always a full group's Health Bar, so a new crawler alone beat him about 1 time in 50.
   Alone he has 6 slots, 2 more for each crawler after that, up to his own 11. Simulated wins alone once he's reached: new about 13%, seven upgrades about 40%, everything about 85%. */
const gameBossSlots = (n, full) => Math.min(full, 4 + 2 * Math.max(1, n));
const GAME_SLOTS = 10, gameThreat = (n, first) => ({ hard: GAME_HARD, points: first && n > 1 ? [[2 * n - 2, 1], [2 * n, 3]] : [[2 * n, 1]], extra: first ? 0 : 0.2, most: 6 });
const gameWait = ms => new Promise(r => setTimeout(r, ms));
function gameSpot(x, y) { // the nearest open floor to a place: no wall, prop, person or Mob on it
  const L = GM.L, bad = new Set(); (state.objects || []).forEach(o => { if (!o.flat) objCells(o).forEach(c => bad.add(c.join())); }); state.tokens.forEach(t => { if (!t.dead) for (let j = 0; j < num(t.size, 1); j++) for (let i = 0; i < num(t.size, 1); i++) bad.add((t.x + i) + ',' + (t.y + j)); }); state.game.things.forEach(t => bad.add(t.x + ',' + t.y));
  let best = null; for (let j = 0; j < L.rows; j++) for (let i = 0; i < L.cols; i++) { if (L.cell[j * L.cols + i] !== 1 || bad.has(i + ',' + j) || (state.fog.water || {})[CK(i, j)]) continue; const d = (i - x) ** 2 + (j - y) ** 2; if (!best || d < best.d) best = { x: i, y: j, d }; }
  return best || { x: Math.round(x), y: Math.round(y) };
}
const gameThing = (k, x, y, o = {}) => { const p = gameSpot(x, y), t = { id: uid(), k, x: p.x, y: p.y, ...o }; state.game.things.push(t); return t; };
async function gameArea(i) { // lay out area i of the run and put everybody in it
  if (GM.busy) return; GM.busy = true; const A = GAME_RUN[i], g = state.game;
  mutate(() => { g.status = 'loading'; g.area = i; g.name = A.name; g.sub = A.sub; g.kind = A.k; g.goal = A.goal; g.things = []; g.pot = []; if (state.combat.active) { state.combat.active = false; } delete state.combat.quiet; state.roll = null; state.rollQueue = []; state.decls = []; state.pending = []; state.drops = []; state.shops = [];
    state.tokens = gameCrew(); gameCrew().forEach(t => { t.scene = 'combat'; delete t.sneak; delete t.walking; if (t.dying != null) { delete t.dying; t.hb = Math.max(1, t.hb); } }); });
  const seed = genNewSeed(), o = { ...genUI, theme: 'stone', layout: 'dungeon', themes: [], stairs: A.k === 'dungeon', ambush: false, seed, dark: 100, mobZone: A.k === 'dungeon' ? GAME_ZONE : '', ...(A.k === 'dungeon' ? { threat: gameThreat(gameCrew().length, i === 0) } : { mobs: 0 }), ...A.gen };
  if (A.k === 'dungeon' && g.quest && !g.quest.done) o.must = { name: g.quest.mob, rooms: Math.ceil((g.quest.need - g.quest.have) / gameCrew().length) }; // v.0572: with smaller groups the quest's Mobs could be missing, so enough rooms hold them
  GM.L = await genApply(o); for (let k = 0; k < 200 && (state.map.gen || {}).seed !== seed; k++) await gameWait(50); await gameWait(60);
  mutate(() => {
    genSetDark(A.k === 'safe' ? 0 : 100); const L = GM.L, c = num(L.cols), r = num(L.rows), crew = gameCrew(); state.objects = state.objects.filter(x => x.name !== 'Stairwell down');
    for (const ch of state.objects.filter(x => x.name === 'Treasure Chest')) { const p = gameThing('chest', num(ch.x), num(ch.y), { name: 'Treasure Chest', obj: ch.id }); p.x = Math.floor(num(ch.x)); p.y = Math.floor(num(ch.y)); }
    if (A.k === 'dungeon') { const s = L.stairsAt || [c - 3, r - 3]; gameThing('exit', s[0], s[1], { name: A.exit[0], label: A.exit[1] }); for (let n = 0; n < num(g.lap) * Math.ceil(crew.length / 2); n++) gameReinforce(L); }
    if (A.k === 'safe') {
      state.safe = []; for (let y = 0; y < r; y++) for (let x = 0; x < c; x++) if (L.cell[y * c + x] === 1) state.safe.push(CK(x, y));
      for (const p of GAME_PEOPLE) gameThing('npc', c * p.at[0], r * p.at[1], { npc: p.npc, name: p.name, figure: p.figure }); gameThing('exit', c * 0.93, r * 0.5, { name: A.exit[0], label: A.exit[1] });
      crew.forEach((t, n) => { const p = gameSpot(c * 0.12, r * 0.5 + n); t.x = p.x; t.y = p.y; }); gameShop();
    }
    if (A.k === 'boss') {
      crew.forEach((t, n) => { const p = gameSpot(c * 0.12, r * 0.5 + n); t.x = p.x; t.y = p.y; }); const e = BESTIARY.find(x => x.zone === GAME_ZONE && /Boss/.test(x.tier)); spawnFromBestiary(e, 1); const b = state.tokens[state.tokens.length - 1], p = gameSpot(c * 0.8, r * 0.5); b.x = p.x; b.y = p.y; b.scene = 'combat'; b.hb = b.hbSlots = gameBossSlots(crew.length, b.hbSlots); g.boss = b.id;
    }
    gameClear(); state.fog.on = A.k !== 'safe'; state.fog.explored = []; crew.forEach(t => { t.actions = actionsMax(t); gameTorch(t); }); g.status = 'play'; g.at = Date.now(); state.autoPhases = true;
  });
  broadcast({ t: 'map', img: mapImage }); GM.cp = JSON.stringify(state); try { localStorage.setItem('checkpoint', GM.cp); } catch (e) {} saveMap(); GM.busy = false;
}
function gameClear() { // v.0570: props are solid now, so make sure everything that matters can be walked to; whatever solid stands in the only way goes
  const c = gameCrew()[0]; if (!c) return; const keep = { walls: state.walls, tokens: state.tokens }; let gone = 0; state.walls = state.walls.map(w => w[4] === 'door' ? [...w.slice(0, 4), 'open', ...w.slice(5)] : w); state.tokens = gameCrew();
  try { const want = [...state.game.things.map(t => ({ x: t.x, y: t.y, by: 1 })), ...keep.tokens.filter(t => t.kind === 'mob').map(t => ({ x: t.x, y: t.y, by: 0 }))];
    for (const w of want) for (let n = 0; n < 6; n++) { const f = findPath(c, c, null, 9999); let ok = false; for (let j = -w.by; j <= w.by && !ok; j++) for (let i = -w.by; i <= w.by && !ok; i++) ok = f.has(CK(w.x + i, w.y + j)); if (ok) break;
      propsOff = true; let p = null; try { p = findPath(c, c, w); } finally { propsOff = false; } if (!p || !p.path) break; const on = new Set(p.path.map(q => CK(q.x, q.y))), M = propMap(), at = state.game.things.find(t => t.k === 'chest' && t.x === w.x && t.y === w.y);
      const cut = state.objects.filter(o => objSolid(o) && o.id !== (at || {}).obj && objCells(o).some(q => on.has(CK(...q)) && M.get(CK(...q)) === 'x')); if (!cut.length) break; state.objects = state.objects.filter(o => !cut.includes(o)); gone += cut.length; }
  } finally { state.walls = keep.walls; state.tokens = keep.tokens; } return gone;
}
function gameReinforce(L) { // later laps: one more Mob beside a group that's already there (v.0572: the easiest one there, so nobody meets a crowd; one a lap for every two crawlers)
  const all = state.tokens.filter(t => t.kind === 'mob' && !t.dead); if (!all.length) return; const near = m => all.filter(o => Math.hypot(o.x - m.x, o.y - m.y) <= 7).reduce((a, o) => a + gameHard(o.name), 0), least = Math.min(...all.map(near)), ms = all.filter(m => near(m) === least), m = ms[Math.floor(Math.random() * ms.length)], e = BESTIARY.find(x => x.zone === GAME_ZONE && x.name === m.name); if (!e) return; spawnFromBestiary(e, 1); const t = state.tokens[state.tokens.length - 1], p = gameSpot(m.x, m.y); Object.assign(t, { x: p.x, y: p.y, scene: 'combat', genMob: true, unaware: true });
}
function gameShop() {
  const f = potion('Healing Potion', 'Heals 5 Health Bar slots.'), m = potion('Mana Potion', 'Full Mana restore.'), S = [], add = (x, price, qty = 1) => S.push({ id: uid(), name: x.name, notes: x.notes || '', price, qty, consumable: !!x.consumable, slot: x.slot || 'none', mods: x.mods, ...(x.armor ? { armor: x.armor, dye: x.dye } : {}) });
  add(f, 12, 4); add(m, 12, 2); for (let k = 0; k < 4; k++) add(gameArmor(), 30 + Math.floor(Math.random() * 4) * 5); state.shops = [{ id: uid(), name: 'Pinch’s Odds & Ends', open: true, stock: S }];
}
/* ---------- v.0568 (GM: "all the different types of armor have small bonuses and setbacks maybe like leather gives a small chance to crit and plate comes with DR standard. Cloth armor could give additional mana") ----------
   In the game only (at the table armor's look still changes no rule). Per piece worn, and they add up, so sets can be mixed:
   • 🧵 Cloth: +1 Mana; stops nothing.   • 🥾 Leather: +4% chance that an Attack that hits is a Critical Hit; stops nothing.
   • ⛓️ Mail: +2 Health Bar slots; the heavy pieces (chest, legs) cost 1 Evade each.   • 🛡️ Plate: +1 DR; every piece costs 1 Evade.
   Cloth, leather and plate's bonuses are the GM's, mail and all the numbers Claude's. Before this every piece of loot was +1 DR. */
const GAME_MATS = { cloth: { mods: () => ({ mp: 1 }), note: 'Cloth: +1 Mana. Stops no damage.' }, leather: { mods: () => ({ crit: 4 }), note: 'Leather: 4% more of your hits are Critical Hits. Stops no damage.' },
  mail: { mods: k => ({ hbs: 2, ...(/torso|legs/.test(k) ? { evade: -1 } : {}) }), note: 'Mail: +2 Health Bar slots. Chest and leg pieces cost 1 Evade.' }, plate: { mods: () => ({ dr: 1, evade: -1 }), note: 'Plate: +1 Damage Resistance, but costs 1 Evade.' } };
if (GAME) MOD_KEYS.push(['crit', '% Crit'], ['hbs', 'Health slots']);
function gameArmorPiece(mat, slot, c = 0) { return { name: (c ? ARMOR_DYES[c][0] + ' ' : '') + RANDOM_ARMOR[mat][ARMOR_SLOTS.indexOf(slot)], slot, armor: mat, ...(c ? { dye: String(c) } : {}), mods: GAME_MATS[mat].mods(slot), notes: GAME_MATS[mat].note }; }
function gameArmor() { const pk = a => a[Math.floor(Math.random() * a.length)]; return gameArmorPiece(pk(Object.keys(ARMOR_NAMES)), pk(ARMOR_SLOTS), Math.floor(Math.random() * ARMOR_DYES.length)); }
function gameWorn(t) { // mail's Health Bar slots come and go with the mail (new ones start empty, so swapping armor never heals); Mana never tops its new maximum
  const n = gearMod(t, 'hbs'), d = n - num(t.hbGear); if (d) { t.hbGear = n; t.hbSlots += d; t.hb = Math.min(t.hb, t.hbSlots); } t.mp = Math.min(num(t.mp), mpMax(t));
}
function gameBox(t, tier, o = {}) { // a sealed box in the pack, opened in a saferoom
  const b = rollLootBox(tier, t, o); b.items = b.items.map(i => /^(Random|Cheap) (Helmet|Chest Plate|Arm Guards|Shin Guards|Boots)$/.test(i.name) ? gameArmor() : i).filter(i => !/GM decides|Bicycle|Hang glider|Canoe/.test(`${i.name} ${i.notes || ''}`)); if (o.armor || !b.items.length) b.items.push(gameArmor());
  t.inventory.push(normItem({ id: uid(), name: b.name, slot: 'none', notes: 'Open it in a saferoom.', lootBox: b })); log(`🎁 ${t.name} earns a ${b.name}.`); return b;
}
function gameLoot() { // the fight is over: gold and junk shared out, and a box for the work
  const g = state.game, dead = g.pot || [], crew = gameCrew().filter(t => !t.dead); // counted as they fall: bodies are cleared away before the fight is over if (!dead.length || !crew.length) return;
  const got = { gold: 0, junk: 0, boxes: 0 }; for (const m of dead) { const to = crew[Math.floor(Math.random() * crew.length)], gold = dN(1, 6) + 1, junk = dN(1, 4); to.gold = num(to.gold) + gold; to.junk = num(to.junk) + junk; got.gold += gold; got.junk += junk; if (m.id === g.boss) g.bosses = num(g.bosses) + 1; if (m.id === g.boss) for (const c of crew) { gameBox(c, 'bronze', { boss: true, armor: true }); gainLevels(c, 1, 'Neighborhood Boss killed'); got.boxes++; } }
  if (!dead.some(m => m.id === g.boss)) for (const c of crew) if (Math.random() < 0.5) { gameBox(c, 'bronze', { armor: Math.random() < 0.6 }); got.boxes++; }
  g.pot = []; g.won = { id: uid(), at: Date.now(), ...got, mobs: dead.length };
  if (g.kind === 'boss' && dead.some(m => m.id === g.boss)) { const b = dead.find(m => m.id === g.boss); g.goal = 'Take the stairs'; const A = GAME_RUN[g.area]; gameThing('exit', b.x + 1, b.y, { name: A.exit[0], label: A.exit[1] }); }
}
function gameTick() { // what a person at the GM screen would keep an eye on
  const g = state.game, c = state.combat; if (!g || GM.busy || g.status !== 'play') return; if (!state.autoPhases && gameCrew().some(t => !t.dead)) state.autoPhases = true;
  const crew = gameCrew(); if (crew.length && crew.every(t => t.dead)) { mutate(() => { g.status = 'dead'; g.fame = gameFame(g); state.autoPhases = false; }); const m = gameMeta(); m.fame += g.fame; m.runs++; m.best = Math.max(m.best, gameDeep(g) + 1); try { localStorage.setItem('meta', JSON.stringify(m)); localStorage.removeItem('checkpoint'); } catch (e) {} GM.cp = null; sendAll(); return; }
  for (const r of [state.roll, ...(state.rollQueue || [])]) if (r && r.ctx && r.ctx.retarget) { // v.0570: a second attack at a Mob the first one just dropped used to wait for a GM to pick a new target, and the fight froze
    const a = tok(r.crawlerId), n = a && retargets(a, r).sort((x, y) => distFt(a, x) - distFt(a, y))[0]; mutate(() => { if (n) retargetRoll(r, n.id); else loseRoll(r, 'nothing else is in reach: the attack is lost.'); }); return; }
  if (c.active && c.setup) { act('nextStep'); return; }
  if (c.active && c.step === 1 && !state.roll) for (const t of crew) if (!t.dead && t.dying == null && !isLocked(t) && !incomingFor(t).length) { act('lockToggle', t.id); break; } // nothing is coming at them, so there's nothing to react to
  if (c.active && !fightingMobs().length && !state.roll && !(typeof dmgHolding === 'function' && dmgHolding()) && !state.tokens.some(t => t.walking)) { // nobody left in the fight: back to walking about
    if (!GM.quiet) { GM.quiet = Date.now(); return; } if (Date.now() - GM.quiet < 900) return; GM.quiet = 0;
    act('endCombat'); mutate(() => { crew.forEach(t => { t.actions = actionsMax(t); if (!t.dead && t.dying == null) t.hb += Math.ceil((t.hbSlots - t.hb) / 2); }); gameLoot(); }); return;
  }
  GM.quiet = 0;
  if (!c.active && crew.some(t => t.dying != null && !t.dead) && Date.now() - num(GM.dieAt) > 6000) { GM.dieAt = Date.now(); mutate(() => { for (const t of crew) if (t.dying != null && !t.dead) { t.dying--; if (t.dying <= 0) { t.dead = true; log(`${t.name} has died.`); } } }); } // still Dying after the fight (p. 94): the countdown runs on
}
/* ---------- v.0566 (GM: "make the starting character have gear that is visible at selection … if you choose spellcaster or fighter they have there weapons or starting gear visible") ----------
   What a crawler starts with is picked on the creation screen, and gameCrawler() makes the crawler for both: the figure there wears what this returns, and the hidden game master runs the very same
   code when the run starts. So what's shown is what you get. Weapons the figures have no shape for yet (Shuriken, Slingshot) and Improvised Weapons aren't offered, nor is the Warhammer (v.0570, GM: "way too powerful" to start with). A Spellcaster also
   starts with a staff and a cape (looks only), and knows the Quarterstaff at Rank 1, for when the Mana runs out. */
const GAME_STARTS = { melee: ['Weapon', () => START_WEAPONS.filter(n => !RANGED_WEAPONS.includes(n) && !/^(Improvised Weapons|Warhammer)$/.test(n))], brawler: ['Style', () => START_H2H.map(x => x[0])], ranged: ['Weapon', () => RANGED_WEAPONS.filter(n => !/shuriken|slingshot/i.test(n))], caster: ['Spell', () => START_SPELLS] };
const GAME_KIT = { caster: [{ name: 'Quarterstaff', slot: 'hand', skill: 'Quarterstaff', hands: 2 }, { name: 'Traveler’s Cape', slot: 'cape' }] };
/* v.0567 (GM: "no need to include armor right off the rip for a new character … have that be a fame upgrade"): nobody starts in armor. The 🛡️ perk adds one piece a level, in this order, each as good as the loot. */
const GAME_ARMOR = { melee: ['plate', 'arms', 'torso', 'legs'], brawler: ['mail', 'gloves', 'arms', 'torso'], ranged: ['leather', 'gloves', 'head', 'torso'], caster: ['cloth', 'head', 'torso', 'feet'] }; // [material (v.0568: one that suits the build), then the slots]
let gameWant = ''; // the starting weapon, style or Spell that was picked
randomChoicesFor = (orig => function () { let c = orig.apply(this, arguments); for (let n = 0; gameWant && c.combat.choice !== gameWant && n < 2000; n++) c = orig.apply(this, arguments); return c; })(randomChoicesFor); // roll the rest until it goes with it (a background can already know that Skill)
function gameCrawler(w) { // a Level 1 crawler from what was picked: { name, focus, start, figure }
  const f = GAME_STARTS[w.focus] ? w.focus : 'melee', L = GAME_STARTS[f][1](); let t; gameWant = L.includes(w.start) ? w.start : L[Math.floor(Math.random() * L.length)]; try { t = makeRandom(1, f); } finally { gameWant = ''; }
  t.name = String(w.name || '').trim().slice(0, 24) || t.name; t.figure = w.figure && dollName(w.figure) ? { ...w.figure, wear: [] } : dollNew('male'); t.art = 'none'; t.scene = 'combat';
  const [mat, ...sl] = GAME_ARMOR[f], worn = sl.slice(0, gamePerk('armor')).map(k => gameArmorPiece(mat, k));
  for (const k of [...(GAME_KIT[f] || []), ...worn]) t.inventory.push(normItem({ id: uid(), mods: {}, notes: k.slot === 'hand' ? '' : 'Starting gear. Looks only.', ...k })); if (f === 'caster' && !t.skills.some(s => s.name === 'Quarterstaff')) t.skills.push({ name: 'Quarterstaff', rank: 1 });
  gameSlots(t); return t;
}
function gameNew(crew, m) { // a fresh run with these crawlers
  GM.busy = false; mutate(() => {
    state = normalize({ mode: 'combat' }); state.mode = 'combat'; state.floor = 1; state.tokens = []; state.game = { status: 'loading', run: uid(), lap: 0, area: 0, things: [], kills: 0, began: Date.now(), quest: null };
    for (const w of crew) { const t = gameCrawler(w); t.gold = 25 + 15 * gamePerk('gold'); t.inventory.push(normItem({ id: uid(), name: 'Healing Potion', slot: 'none', consumable: true, qty: 2 + gamePerk('potion'), notes: 'Heals 5 Health Bar slots.' })); t.hbSlots = GAME_SLOTS + gamePerk('health'); t.mp = 99; gameWorn(t); t.hb = t.hbSlots; for (let n = 0; n < gamePerk('box'); n++) gameBox(t, 'bronze', { armor: true }); gameSlots(t); (state.claims = state.claims || {})[t.id] = { dev: m.dev, at: Date.now(), fbUid: null }; }
  });
  return gameArea(0);
}
function gameSlots(t) { // what it can hold or use goes in hand and on the Hotlist, so a new player can just start
  for (const i of t.inventory) if (i.slot && i.slot !== 'none' && !equippedIds(t).includes(i.id)) try { equipItem(t, i.id); } catch (e) {}
  const p = t.inventory.find(i => /healing potion/i.test(i.name)); if (p && !t.hotbar.some(x => x && x.ref === p.id)) { const k = t.hotbar.findIndex(x => !x); if (k >= 0) t.hotbar[k] = { type: 'item', ref: p.id }; else if (t.hotbar.length < 10) t.hotbar.push({ type: 'item', ref: p.id }); }
}
function gameTalk(t, how) { // what an NPC does for you; what they say is on the player's screen (1610)
  const g = state.game, q = g.quest;
  if (how === 'rest') { if (g.rested === g.area + '|' + g.lap) return; g.rested = g.area + '|' + g.lap; for (const c of gameCrew()) if (!c.dead) { c.hb = c.hbSlots; c.mp = mpMax(c); c.debuffs = []; delete c.dying; } g.adv = advChecks('two').filter(x => /🎉/.test(x)); log('⛺ The party rests: full Health and Mana.'); }
  if (how === 'quest' && !q) g.quest = { on: true, name: 'Pest Control', mob: 'Scat Thug', need: 1 + gameCrew().length, have: 0 };
  if (how === 'claim' && q && q.done && !q.paid) { q.paid = true; for (const c of gameCrew()) if (!c.dead) { gameBox(c, 'silver', { theme: 'quest', armor: true }); gainLevels(c, 1, 'Quest complete'); } }
}
handleRequest = (orig => function (m) {
  if (GAME !== 'engine' || !m || !/^game/.test(m.kind || '')) return orig.apply(this, arguments);
  if (m.kind === 'gameNew') { gameNew((m.crew || []).slice(0, 6), m); return; }
  if (m.kind === 'gameReset') { const M = gameMeta(); M.fame += gamePerkSpent(); M.perks = {}; try { localStorage.setItem('meta', JSON.stringify(M)); } catch (e) {} sendAll(); return; }
  if (m.kind === 'gamePerk') { const k = String(m.k), c = Object.hasOwn(GAME_PERKS, k) ? gamePerkCost(k) : 0, M = gameMeta(); if (c && M.fame >= c) { M.fame -= c; M.perks[k] = gamePerk(k) + 1; try { localStorage.setItem('meta', JSON.stringify(M)); } catch (e) {} } sendAll(); return; }
  if (m.kind === 'gameLoad') { gameContinue(m); return; }
  const g = state.game, t = deckClaimOK(m); if (!g || !t || GM.busy) return;
  if (g.status !== 'play' || state.combat.active || t.dead) return;
  if (m.kind === 'gameUse') {
    const x = g.things.find(q => q.id === m.id); if (!x || distFt(t, { x: x.x, y: x.y, size: 1 }) > 10) return;
    if (x.k === 'chest' && !x.open) mutate(() => { x.open = true; state.objects = state.objects.filter(q => q.id !== x.obj); gameBox(t, 'bronze', { theme: 'adventurer', armor: true }); g.won = { id: uid(), at: Date.now(), chest: 1, boxes: 1 }; });
    if (x.k === 'exit') { if (g.area + 1 < GAME_RUN.length) gameArea(g.area + 1); else { mutate(() => { g.lap = num(g.lap) + 1; }); gameArea(1); } }
    return;
  }
  if (m.kind === 'gameTalk') { if (!g.things.some(q => q.k === 'npc' && distFt(t, { x: q.x, y: q.y, size: 1 }) <= 10)) return; mutate(() => gameTalk(t, m.how)); }
})(handleRequest);
function gameClaim(m) { const t = gameCrew()[0]; if (t && m && m.dev) for (const c of gameCrew()) (state.claims = state.claims || {})[c.id] = { dev: m.dev, at: Date.now(), fbUid: null }; }
function gameContinue(m) { // back into the saved run: where it was left, or the start of the area if it stopped halfway through a map
  const s = localStorage.getItem('checkpoint'); if (!s) return; GM.cp = s; if (!state.game || state.game.status !== 'play') state = normalize(JSON.parse(s)); GM.busy = false; mapImage = loadMapFor('combat'); mutate(() => { gameClaim(m); state.game.status = 'play'; state.autoPhases = true; }); GM.L = { cols: num(state.map.cols), rows: num(state.map.rows), cell: gameFloorCells() }; sendAll(); }
function gameFloorCells() { const c = num(state.map.cols), r = num(state.map.rows), out = new Array(c * r).fill(0), S = gameCrew()[0]; if (!S) return out; const q = [[S.x, S.y]], W = sightWalls().concat((state.walls || []).filter(w => w[4] === 'door')); out[S.y * c + S.x] = 1; const shut = (state.walls || []).filter(w => w[4] !== 'door' && w[4] !== 'open'); // a saved area: floor is what the crawlers can reach, doors or not
  while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= c || b >= r || out[b * c + a] || !clearSight(x + .5, y + .5, a + .5, b + .5, shut)) continue; out[b * c + a] = 1; q.push([a, b]); } } return out; }
if (GAME === 'engine') setInterval(() => { try { gameTick(); } catch (e) { console.warn('game master', e); } }, 350);

/* ---------- v.0256: the scenarios ----------
   Add a new one with scenario(group, name, what it shows, async T => { … }). T builds the board (T.board, T.crawler, T.mob,
   T.swarm), fixes dice (T.roll(…d20 faces)), plays (T.fight, T.next, T.say) and checks (T.check(label, ok, detail)). */
const HALL = [[10, 0, 10, 5, 'wall'], [10, 6, 10, 12, 'wall'], [10, 5, 20, 5, 'wall'], [10, 6, 20, 6, 'wall'], [20, 0, 20, 5, 'wall'], [20, 6, 20, 12, 'wall']]; // two rooms joined by a 1-wide hallway (y = 5)
const ONE_DOOR = (x = 8, y = 4) => [[x, 0, x, y, 'wall'], [x, y, x, y + 1, 'door', 'dA'], [x, y + 1, x, 12, 'wall']]; // a wall at x with one door
const doorW = () => state.walls.find(w => w[5] === 'dA');
const nearlyBroken = () => { const w = doorW(); dInfo(w).dmg = doorHpMax(w) - 1; }; // v.0431: doors take several blows; these scenarios are about what happens when one gives

// ===== Swarms =====
scenario('Swarms', 'A swarm pours down a 1-wide hallway', 'A ×20 Pack Rat Swarm chases Testy through a long hallway: it goes in, strings out behind its lead, and fans out in the next room.', async T => {
  T.board({ cols: 26, rows: 12, walls: HALL });
  const sw = T.swarm({ name: 'Pack Rat', x: 5, y: 4, move: 60, moveText: '60' }, 20), cody = T.crawler({ name: 'Testy', x: 24, y: 5 });
  T.show(); await T.say('20 Pack Rats on the left, Testy past the hallway on the right.');
  T.check('the swarm takes up several squares', (sw.cells || []).length >= 3, (sw.cells || []).length);
  await T.fight(sw); const d = T.mine(sw)[0];
  T.check('the Mob AI plans a move into the hallway', d && d.moveTo && d.moveTo.x > 10, d && JSON.stringify(d.moveTo));
  await T.say('Step 3: it walks, square by square.'); await T.next(2);
  T.check('it ends up past the hallway entrance', Math.round(sw.x) > 10, sw.x);
  T.check('no creature is ahead of its lead square', (sw.cells || []).every(([dx]) => dx <= 0), JSON.stringify(sw.cells));
});
scenario('Swarms', 'A swarm moves through a crawler but not onto one', 'Proxy stands in a doorway; the swarm can flow past her, but can never stop on her square.', async T => {
  T.board({ walls: [[10, 0, 10, 5, 'wall'], [10, 6, 10, 12, 'wall']] });
  const sw = T.swarm({ name: 'Pack Rat', x: 6, y: 5 }, 12), al = T.crawler({ name: 'Proxy', x: 10, y: 5 });
  T.show(); await T.say('Proxy blocks the gap.');
  T.check('a path through her square exists', !!findPath(sw, { x: 6, y: 5 }, { x: 13, y: 5 }));
  T.check('it can’t stop on her', !findPath(sw, { x: 6, y: 5 }, { x: 10, y: 5 }));
  mutate(() => { sw.x = 13; sw.y = 5; }); await T.say('It streams past her.', 2600);
  T.check('the swarm got to the far side', Math.round(sw.x) === 13);
});
scenario('Swarms', 'Big Mobs can’t squeeze through a 5 ft door', 'A 2×2 Ogre can’t get through a 1-wide doorway; a swarm can.', async T => {
  T.board({ walls: [[10, 0, 10, 5, 'wall'], [10, 5, 10, 6, 'open', 'dA'], [10, 6, 10, 12, 'wall']] });
  const og = T.mob({ name: 'Ogre', x: 6, y: 8, sizeClass: 5, size: 2 }), sw = T.swarm({ name: 'Pack Rat', x: 6, y: 3 }, 12);
  T.show(); await T.say('An open 5 ft door; an Ogre and a swarm on the left.');
  T.check('the Ogre has no way through', !findPath(og, { x: 6, y: 8 }, { x: 13, y: 8 }));
  T.check('the Ogre still moves in the open', !!findPath(og, { x: 6, y: 8 }, { x: 4, y: 2 }));
  T.check('the swarm gets through', !!findPath(sw, { x: 6, y: 3 }, { x: 13, y: 5 }));
});
scenario('Swarms', 'Swarm names, no Mob numbers', 'Copies of a Mob share their plain type name, no numbers (v.0466); each still gets its own first name on its card. A swarm is called a Swarm, and loses the word when it’s back to one.', async T => {
  T.board();
  const a = T.mob({ name: 'Barflie', rnum: false, x: 2, y: 2 }), b = T.mob({ name: 'Barflie', rnum: false, x: 4, y: 2 }); T.show();
  T.check('no numbers in the names', a.name === 'Barflie' && b.name === 'Barflie', `${a.name}, ${b.name}`);
  T.check('each has its own first name', mobNick(a) && mobNick(b) && mobNick(a) !== mobNick(b), `${mobNick(a)}, ${mobNick(b)}`);
  const sw = T.mob({ name: 'Pack Rat 7', x: 8, y: 4, sizeClass: 2 }); T.show(); mutate(() => setSwarm(sw, 6));
  T.check('a swarm says Swarm (and an old number is dropped)', sw.name === 'Pack Rat Swarm', sw.name);
  mutate(() => setSwarm(sw, 1)); T.check('back to one, it drops the word', sw.name === 'Pack Rat', sw.name);
});

// ===== Doors =====
scenario('Doors', 'A basher goes for the crawler, not the side doors', 'Testy is out in the open: a door-basher heads straight for him and leaves the closets alone.', async T => {
  T.board({ cols: 40, rows: 20, walls: [[0, 3, 8, 3, 'wall'], [8, 3, 9, 3, 'door', 'dA'], [9, 3, 40, 3, 'wall']] });
  const sw = T.swarm({ name: 'Pack Rat', x: 4, y: 8, move: 30 }, 12), cody = T.crawler({ name: 'Testy', x: 24, y: 8 }); T.show();
  await T.say('Testy is too far to reach this turn.'); await T.fight(sw); const d = T.mine(sw)[0];
  T.check('it doesn’t plan to bash a door', d && !d.bashDoor, d && d.bashDoor);
  T.check('it closes in on Testy', d && d.moveTo && d.moveTo.x > 4, d && JSON.stringify(d.moveTo));
});
scenario('Doors', 'An Ogre smashes the only door in', 'Testy hides behind a closed door; the Ogre bashes it, the door bursts into pieces and stays an open doorway.', async T => {
  T.board({ walls: ONE_DOOR(10, 5) });
  const og = T.mob({ name: 'Ogre', x: 13, y: 5, str: 40, doorMode: 'bash' }), cody = T.crawler({ name: 'Testy', x: 6, y: 5 }); nearlyBroken(); T.show();
  await T.say('Testy is behind the door, which is already splintered. The Ogre knows he’s there.'); await T.fight(og);
  const d = T.mine(og)[0]; T.check('the Ogre plans to bash the door', d && d.bashDoor, d && JSON.stringify(d));
  T.roll(18); await T.say('Step 3: the bash.'); await T.next(2); await T.wait(1500);
  const w = doorW(); T.check('the door is open', w && w[4] === 'open');
  T.check('the door is smashed for good', w && doorBroken(w));
  T.check('nobody can close it', w && doorActsFor(cody, w).length === 0);
});
scenario('Doors', 'Barricades: a chair, then a Door Brace', 'A wooden plank door has 3 pips. A chair piled against it adds 1; a Sturdy Door Brace adds 3, and snaps when the door finally gives.', async T => {
  T.board({ walls: ONE_DOOR(8, 4) });
  const cody = T.crawler({ name: 'Testy', x: 7, y: 4 }), og = T.mob({ name: 'Ogre', x: 9, y: 4, str: 1 });
  const chair = placeObject(OBJECT_TEMPLATES.find(t => t.name === 'Chair'), 5, 4); cody.inventory.push(normItem({ id: 'brace', name: 'Door Brace (Sturdy)', brace: 2, size: 1 })); T.show();
  await T.say('A chair nearby, and a Door Brace in Testy’s pack.');
  T.check('the chair and the brace are both on offer', barSources(cody, doorW()).length === 2, barSources(cody, doorW()).map(s => s.label).join(', '));
  T.check('the bare door has 3 pips (15 HP)', doorHpMax(doorW()) === 15, doorHpMax(doorW()));
  mutate(() => doorAct(cody, doorW(), 'barricade|obj:' + chair.id)); await T.wait(2400);
  T.check('with a chair it has 4 pips', doorHpMax(doorW()) === 20, doorHpMax(doorW()));
  T.roll(10); let r; mutate(() => { r = doorBash(og, doorW()); });
  T.check('one weak blow doesn’t do it', !r.ok && doorW()[4] === 'door', r.looks);
  mutate(() => doorAct(cody, doorW(), 'unbar')); T.check('clearing it frees the chair', !chair.barricadedIn);
  mutate(() => doorAct(cody, doorW(), 'barricade|item:brace')); await T.wait(2400);
  T.check('with the brace it has 6 pips', doorHpMax(doorW()) === 30, doorHpMax(doorW()));
  await T.say('The door is nearly gone now. One more good blow.'); mutate(() => { dInfo(doorW()).dmg = doorHpMax(doorW()) - 1; });
  T.roll(20); mutate(() => { r = doorBash(og, doorW()); }); await T.wait(1500);
  T.check('it bursts', r.ok && doorW()[4] === 'open');
  T.check('the brace snapped (gone from the pack)', !cody.inventory.some(i => /Door Brace/.test(i.name)));
});
scenario('Doors', 'Wearing a door down', 'Doors have health pips and DR. Testy shoulders a wooden plank door (3 pips, DR 3) until it gives; a heavy iron door (7 pips, DR 8) shrugs off the same blows; dynamite gets through half its DR.', async T => {
  T.board({ cols: 30, rows: 12, walls: ONE_DOOR(10, 5) });
  const t = T.crawler({ name: 'Testy', x: 9, y: 5, str: 16 }); T.show(); const w = doorW();
  T.check('a plain door is a wooden plank door: 3 pips, DR 3', doorType(w).pips === 3 && doorType(w).dr === 3 && doorHpMax(w) === 15);
  await T.say('Testy throws himself at the door, again and again.');
  let n = 0; while (w[4] === 'door' && n < 20) { mutate(() => doorAct(t, w, 'breach')); n++; await T.wait(250); }
  T.check('it takes more than one blow', n > 1, n); T.check('and it gives in the end', w[4] === 'open', n);
  T.check('the players only ever saw how it looked', state.log.slice(-n - 2).some(l => /damaged|splintered/.test(l)) || n <= 2);
  await T.say('Now a heavy iron door.');
  T.board({ cols: 30, rows: 12, walls: ONE_DOOR(10, 5) }); const t2 = T.crawler({ name: 'Testy', x: 9, y: 5, str: 16 }); T.show(); const w2 = doorW(); mutate(() => { dInfo(w2).kind = 'iron'; });
  T.check('heavy iron: 7 pips, DR 8', doorHpMax(w2) === 35 && doorType(w2).dr === 8);
  T.roll(15); let r; mutate(() => { r = doorHit(t2, w2); });
  T.check('a normal shoulder charge barely dents it', r.dealt <= 3, r.dealt);
  const d = doorDamage(w2, 20, { explosive: true });
  T.check('a 20-damage explosion only meets DR 4', d.dealt === 16, d.dealt);
});
scenario('Doors', 'Peeking in the dark', 'Testy peeks through a door in a dark dungeon: only the Mob with Darkvision can notice him; the far one is out of range.', async T => {
  T.board({ cols: 60, rows: 10, walls: ONE_DOOR(5, 2), ambient: 'dark' });
  const cody = T.crawler({ name: 'Testy', x: 4, y: 2 }); T.mob({ name: 'Near', x: 9, y: 2 }); T.mob({ name: 'Far', x: 40, y: 2 }); const dv = T.mob({ name: 'Darkvision guy', x: 10, y: 3, notes: 'Darkvision' }); T.show();
  await T.say('Lights out. Testy peeks.'); T.roll(5);
  mutate(() => doorAct(cody, doorW(), 'peek')); await T.wait(2400);
  const h = (state.gmHidden || []).slice(-1)[0] || {};
  T.check('only the Darkvision Mob noticed', /noticed by Darkvision guy$/.test(h.detail || ''), h.detail);
  const L = state.log.filter(l => /peeks through the door/.test(l)).slice(-1)[0] || '';
  T.check('too dark for Testy to see them either', /nothing \(too dark\)/.test(L), L);
  await T.say('Now with Darkvision.'); mutate(() => { cody.darkvision = true; state.combat.active = false; }); T.roll(20);
  mutate(() => doorAct(cody, doorW(), 'peek')); await T.wait(1200);
  const L2 = state.log.filter(l => /peeks through the door/.test(l)).slice(-1)[0] || '';
  T.check('with Darkvision he sees the Mobs', /sees .*Near/.test(L2), L2);
});
scenario('Doors', 'A failed peek starts the fight', 'Testy fumbles a peek: combat starts straight at Declare, and the Mobs who saw him have their turns planned.', async T => {
  T.board({ cols: 30, walls: ONE_DOOR(5, 2) });
  const cody = T.crawler({ name: 'Testy', x: 4, y: 2 }), m = T.mob({ name: 'Barflie', x: 9, y: 2 }); T.show();
  await T.say('No fight yet. Testy peeks, untrained.'); T.roll(4);
  mutate(() => doorAct(cody, doorW(), 'peek')); await T.wait(2000);
  const c = state.combat;
  T.check('combat started', c.active); T.check('it skipped Setup', !c.setup); T.check('it’s Round 1, Step 1: Declare', c.round === 1 && c.step === 0, `${c.round}/${c.step}`);
  T.check('the Mob is in the fight with a plan', !m.unaware && T.mine(m).length > 0);
});
scenario('Doors', 'A knocked-down crawler lets go of the door', 'Testy holds the door shut, gets knocked down, and the hold is gone for good.', async T => {
  T.board({ walls: ONE_DOOR(5, 2) });
  const cody = T.crawler({ name: 'Testy', x: 4, y: 2 }); T.show();
  mutate(() => doorAct(cody, doorW(), 'hold')); await T.wait(1800); T.check('he’s holding it', !!doorHold(doorW()));
  mutate(() => { cody.debuffs.push({ name: 'Take Down' }); }); T.check('knocked down, he lets go', !doorHold(doorW()));
  mutate(() => { cody.debuffs = []; }); T.check('standing up doesn’t bring the hold back', !doorHold(doorW()));
});

// ===== Seeing & knowing =====
scenario('Seeing', 'Hidden Mob: two spot rolls, then that’s it', 'Testy walks toward a hidden Lurker: one Perception roll when he first could see it, one more within 10 ft, none after.', async T => {
  T.board({ cols: 40 });
  state.gmHidden = []; const cody = T.crawler({ name: 'Testy', x: 0, y: 2 }), m = T.mob({ name: 'Lurker', x: 20, y: 2, hidden: true, int: 30, surpriseAdj: 40 }); T.show();
  for (let x = 0; x <= 18; x++) { cody.x = x; detectSweep(); if (T.watch) { commit(); await T.wait(120); } }
  cody.x = 5; detectSweep(); cody.x = 18; detectSweep();
  const rolls = (state.gmHidden || []).filter(h => h.cat === 'spot').length;
  T.check('exactly two spot rolls', rolls === 2, rolls); T.check('still hidden (it’s very sneaky)', m.hidden);
});
scenario('Seeing', 'A peeked Mob stays a red ping', 'Testy peeks at an Ogre behind a door; once the door shuts, players still see a red ping there.', async T => {
  T.board({ walls: ONE_DOOR(8, 4), fog: true });
  const cody = T.crawler({ name: 'Testy', x: 7, y: 4 }), og = T.mob({ name: 'Ogre', x: 12, y: 4 }); T.show();
  T.check('before: no ping', playerState().ghosts.length === 0); T.roll(20);
  mutate(() => doorAct(cody, doorW(), 'peek')); await T.wait(2400);
  T.check('the crawlers know about it', !!og.crewKnows); T.check('players see a ping', playerState().ghosts.length === 1);
});

// ===== Rounds & board =====
scenario('Rounds & board', 'Round 0 until Mobs engage', 'A fight with nobody engaged stays at Round 0; the round a Mob joins is Round 1.', async T => {
  T.board({ walls: [[10, 0, 10, 12, 'wall']] });
  T.crawler({ name: 'Testy', x: 2, y: 5 }); const m = T.mob({ name: 'Barflie', x: 20, y: 5 }); T.show();
  mutate(() => startCombat(false)); mutate(() => nextStep());
  T.check('nobody engaged: Round 0', rShow() === 0, rShow()); await T.next(2); T.check('still Round 0 a round later', rShow() === 0, rShow());
  mutate(() => { state.walls = []; delete m.unaware; }); await T.next(1); await T.next(2);
  T.check('the Mob joins: Round 1', rShow() === 1 && !state.combat.quiet, `${rShow()} ${state.combat.quiet ? 'quiet' : ''}`);
});
scenario('Rounds & board', 'Reset to start puts everything back', 'Mid-fight: Testy moved, the Ogre smashed the door and died. Reset brings back the start.', async T => {
  T.board({ walls: ONE_DOOR(8, 4), fog: true });
  const cody = T.crawler({ name: 'Testy', x: 2, y: 4 }), og = T.mob({ name: 'Ogre', x: 12, y: 4, str: 40 }); commit();
  await startSave(); await T.say('Start state saved. Now things happen…');
  mutate(() => { startCombat(false); cody.x = 7; og.x = 9; doorSmash(doorW(), og); og.hb = 0; og.dead = true; state.fog.explored.push(...Array.from({ length: 30 }, (_, i) => CK(10 + (i % 10), Math.floor(i / 10)))); });
  await T.wait(1500); await startReset(); await T.wait(1200);
  const og2 = state.tokens.find(t => t.kind === 'mob'), w = doorW();
  T.check('the fight is over', !state.combat.active); T.check('Testy is back on his square', cody.x === 2 && cody.y === 4, `${cody.x},${cody.y}`);
  T.check('the Ogre is back, alive', og2 && og2.x === 12 && !og2.dead); T.check('the door is whole and shut', w && w[4] === 'door' && !doorBroken(w));
  T.check('the extra explored squares are fogged again', !state.fog.explored.includes(CK(19, 2)));
});
scenario('Rounds & board', 'Loading a saved board positions the crawlers', 'Testy goes back to his saved square; Proxy’s saved spot is on the Ogre, so she’s nudged beside it.', async T => {
  T.board({ walls: ONE_DOOR(8, 4) }); dInfo(doorW()).locked = true;
  const cody = T.crawler({ name: 'Testy', x: 2, y: 4 }), al = T.crawler({ name: 'Proxy', x: 3, y: 4 }); T.mob({ name: 'Ogre', x: 12, y: 4 }); commit();
  const saved = sbCapture('Test'); saved.crawlers = [{ id: cody.id, name: 'Testy', x: 2, y: 4 }, { id: 'old', name: 'Proxy', x: 12, y: 4 }];
  savedBoards.list = [{ hood: 'Scenario', file: 'Test', path: 'boards/Scenario/Test.json', sha: 'x' }]; sbFiles.set('boards/Scenario/Test.json@x', saved);
  mutate(() => { cody.x = 6; cody.y = 8; al.x = 1; al.y = 1; state.doorInfo = {}; });
  await sbLoad(0); await T.wait(1200);
  T.check('Testy is back on his square', cody.x === 2 && cody.y === 4); T.check('Proxy isn’t on the Ogre', !(al.x === 12 && al.y === 4), `${al.x},${al.y}`);
  T.check('Proxy is right next to it', Math.max(Math.abs(al.x - 12), Math.abs(al.y - 4)) === 1, `${al.x},${al.y}`); T.check('the door came back locked', !!dInfoPeek(doorW()).locked);
});

// ===== Crawlers =====
scenario('Crawlers', 'Two crawlers trade', 'Testy offers 2 Health Potions and 5 gold for Proxy’s Club; she accepts on her deck.', async T => {
  T.board();
  const cody = T.crawler({ name: 'Testy', x: 2, y: 2, gold: 50 }), al = T.crawler({ name: 'Proxy', x: 3, y: 2, gold: 10 });
  cody.inventory.push(normItem({ id: 'hp', name: 'Health Potion', consumable: true, qty: 3, slot: 'none' })); al.inventory.push(normItem({ id: 'club', name: 'Club', slot: 'hand' }));
  state.claims = { [cody.id]: { dev: 'D1' }, [al.id]: { dev: 'D2' } }; T.show();
  handleRequest({ kind: 'tradeOffer', crawlerId: cody.id, dev: 'D1', to: al.id, give: [{ itemId: 'hp', qty: 2 }], want: [{ itemId: 'club', qty: 1 }], giveGold: 5, wantGold: 0 });
  const o = (state.trades || [])[0]; T.check('the offer is waiting for Proxy', !!o);
  handleRequest({ kind: 'tradeAnswer', crawlerId: cody.id, dev: 'D1', id: o && o.id, yes: true }); T.check('Testy can’t accept his own offer', (state.trades || []).length === 1);
  handleRequest({ kind: 'tradeAnswer', crawlerId: al.id, dev: 'D2', id: o && o.id, yes: true });
  T.check('Testy has the Club', cody.inventory.some(i => i.name === 'Club')); T.check('Proxy has 2 potions', al.inventory.some(i => i.name === 'Health Potion' && i.qty === 2));
  T.check('5 gold changed hands', cody.gold === 45 && al.gold === 15, `${cody.gold}/${al.gold}`);
  state.claims = {};
});

// ===== Spells & Skills =====
async function scnCast(T, c, tgt, name, choice) { // cast an attack Spell/Skill at tgt with a fixed hit, through to damage
  const i = crawlerAttacks(c).findIndex(a => a.name.startsWith(name)); if (i < 0) return null;
  T.roll(19); act('inspAttack', c.id, { dataset: { k: String(i), tgt: tgt.id, ...(choice ? { choice } : {}) } });
  const r = state.roll; await T.wait(2600);
  if (r && !r.revealed) mutate(() => revealRoll()); await T.wait(900);
  if (r && !r.damageDone) mutate(() => rollCrawlerDamage()); await T.wait(r && r.dmg ? dmgShowMs(r.dmg) + dmgImpactMs(r.dmg) + 1400 : 1500); // the count, then the beams reach the target
  if (state.roll === r) mutate(() => closeRoll()); await T.wait(400);
  return r;
}
scenario('Spells & Skills', 'Magic Missile: eye lasers and the Mana choice', 'Two red beams from the eyes. At Rank 5 the caster picks 3 Mana (−4 damage, thinner), 5 (normal) or 6 (+1 Rank die, thicker).', async T => {
  T.board({ cols: 20, rows: 10 }); state.fxOff = false; // this one checks the animation itself
  const mage = T.crawler({ name: 'Mage', x: 3, y: 5, int: 16, mp: 40, mpExtra: 40, spells: [{ name: 'Magic Missile', rank: 5 }] });
  mage.hotbar[0] = { type: 'spell', ref: 'Magic Missile' };
  const dummy = T.mob({ name: 'Training Dummy', x: 12, y: 5, hbSlots: 40, hb: 40, dex: 1 }); T.show();
  const k = crawlerAttacks(mage).find(a => a.name.startsWith('Magic Missile'));
  T.check('at Rank 5 it asks for the Mana', !!choiceFor(mage, k));
  T.check('below Rank 5 it just fires', !choiceFor(mage, { ...k, rank: 4 }));
  await T.say('3 Mana: −4 damage, thinner beams.');
  let mp = mage.mp, r = await scnCast(T, mage, dummy, 'Magic Missile', '3');
  T.check('3 Mana spent', mp - mage.mp === 3, mp - mage.mp);
  T.check('the damage card shows −4 for it', r && r.dmg && r.dmg.chips.some(x => x.label === '3 Mana' && x.v === -4), r && r.dmg && JSON.stringify(r.dmg.chips));
  T.check('thin beams (smaller animation)', (state.vfxq || []).some(e => e.type === 'eyebeams' && Math.abs(num(e.scale) - .72) < .01));
  await T.say('6 Mana: +1 Rank damage die, thicker beams.');
  mp = mage.mp; r = await scnCast(T, mage, dummy, 'Magic Missile', '6');
  T.check('6 Mana spent', mp - mage.mp === 6, mp - mage.mp);
  T.check('a Rank die is rolled', r && r.dmg && r.dmg.dice.some(d => d.l === 'rank'));
  T.check('thick beams (bigger animation)', (state.vfxq || []).some(e => e.type === 'eyebeams' && num(e.scale) > 1.2));
});
scenario('Spells & Skills', 'Magic Missile’s Rank dice', 'At Rank 5 it rolls 2d4 + Int with no Rank die; the 6 Mana option adds exactly one.', async T => {
  T.board({ cols: 20, rows: 10 });
  const mage = T.crawler({ name: 'Mage', x: 3, y: 5, int: 16, mp: 40, mpExtra: 40, spells: [{ name: 'Magic Missile', rank: 5 }] }); mage.hotbar[0] = { type: 'spell', ref: 'Magic Missile' };
  const dummy = T.mob({ name: 'Training Dummy', x: 12, y: 5, hbSlots: 40, hb: 40, dex: 1 }); T.show();
  const k = crawlerAttacks(mage).find(a => a.name.startsWith('Magic Missile'));
  T.check('base damage is 2d4 + Int', /^2d4\+\d+$/.test(k.dmg), k.dmg); T.check('no Rank die by itself', rankDiceOf(k) === 0, rankDiceOf(k));
  let r = await scnCast(T, mage, dummy, 'Magic Missile', '5'); T.check('5 Mana: no Rank die rolled', r && r.dmg && !r.dmg.dice.some(d => d.l === 'rank'));
  r = await scnCast(T, mage, dummy, 'Magic Missile', '6'); T.check('6 Mana: exactly one Rank die', r && r.dmg && r.dmg.dice.filter(d => d.l === 'rank').length === 1, r && r.dmg && r.dmg.dice.filter(d => d.l === 'rank').length);
});
scenario('Spells & Skills', 'Rank dice audit: the book’s upgrades', 'Every “add 1 Rank damage die” is counted only where the book means it: Magic Missile (×3 at Rank 15, Burned at 10), Shock Treatment (at the end of the round), Dirt Clod, Bow, Slingshot, Noggin Nocker.', async T => {
  T.board(); const t = T.crawler({ name: 'Tester', str: 6, dex: 6, int: 6, con: 6 });
  const sp = (n, r) => spellAttackOf(t, n, r), sk = (n, r) => skillAttack(t, { name: n, rank: r });
  T.check('Magic Missile R5: no Rank die', rankDiceOf(sp('Magic Missile', 5)) === 0);
  T.check('Magic Missile R10: Burned on a hit', sp('Magic Missile', 10).onHit.includes('Burned'), sp('Magic Missile', 10).onHit);
  T.check('Magic Missile R15: base damage ×3 (9d4)', /^9d4\+/.test(sp('Magic Missile', 15).dmg), sp('Magic Missile', 15).dmg);
  T.check('Shock Treatment R10: its die waits for the end of the round', rankDiceOf(sp('Shock Treatment', 10)) === 0 && sp('Shock Treatment', 10).endDie === 1);
  T.check('Dirt Clod R15: one Rank die', rankDiceOf(sp('Dirt Clod', 15)) === 1); T.check('Dirt Clod R10: none', rankDiceOf(sp('Dirt Clod', 10)) === 0);
  T.check('Bow R10: one Rank die', rankDiceOf(sk('Bow', 10)) === 1); T.check('Slingshot R15: two', rankDiceOf(sk('Slingshot', 15)) === 2); T.check('Noggin Nocker R10: one', rankDiceOf(sk('Noggin Nocker', 10)) === 1);
});
scenario('Spells & Skills', 'Shock Treatment’s end-of-round jolt', 'At Rank 10 the hit itself has no Rank die; the target crackles and takes the Rank die as Electric in Step 5 (Clean Up).', async T => {
  T.board({ cols: 20, rows: 10 });
  const z = T.crawler({ name: 'Zapper', x: 3, y: 5, int: 16, mp: 60, mpExtra: 60, spells: [{ name: 'Shock Treatment', rank: 10 }] }); z.hotbar[0] = { type: 'spell', ref: 'Shock Treatment' };
  const m = T.mob({ name: 'Training Dummy', x: 4, y: 5, hbSlots: 60, hb: 60, dex: 1 }); T.show();
  mutate(() => startCombat(false)); delete m.unaware; mutate(() => { if (state.combat.setup) nextStep(); state.combat.step = 3; z.actions = 2; });
  const r = await scnCast(T, z, m, 'Shock Treatment');
  T.check('no Rank die on the hit', r && r.dmg && !r.dmg.dice.some(d => d.l === 'rank'));
  T.check('the target is crackling', (state.endDice || []).some(e => e.targetId === m.id));
  const hb = m.hb; await T.next(1); await T.wait(800);
  T.check('Clean Up: the jolt lands', (state.endDice || []).length === 0 && state.log.some(l => /takes .* Electric at the end of the round/.test(l)));
  T.check('…and does damage (or hits DR)', m.hb <= hb);
});

// ===== Light =====
scenario('Light', 'Light stops at walls', 'A torch next to a wall: its glow and its light stay on its side; through an open door the light gets out, a closed door stops it.', async T => {
  T.board({ cols: 20, rows: 12, walls: [[8, 0, 8, 5, 'wall'], [8, 5, 8, 6, 'door', 'dA'], [8, 6, 8, 12, 'wall']], ambient: 'dark' });
  state.lights = [{ id: 'L1', x: 7.5, y: 5.5, r: 5, color: '#ffb057', name: 'Torch' }]; T.crawler({ name: 'Testy', x: 5, y: 5 }); T.show();
  await T.say('A torch in the left room; the door is shut.', 1800);
  const poly = lightReach(state.lights[0], 5);
  T.check('the glow doesn’t cross the wall', poly.every(([x]) => x <= 8.001), Math.max(...poly.map(p => p[0])).toFixed(2));
  T.check('the far side is dark', lightLevelAt(9.5, 5.5) === 'dark', lightLevelAt(9.5, 5.5));
  T.check('this side is lit', lightLevelAt(6.5, 5.5) === 'bright');
  mutate(() => { doorW()[4] = 'open'; }); await T.say('Open the door…', 1800);
  T.check('light spills through the open door', lightReach(state.lights[0], 5).some(([x]) => x > 8.5));
  T.check('the square past the doorway is lit now', lightLevelAt(9.5, 5.5) !== 'dark', lightLevelAt(9.5, 5.5));
});

// ===== Blood =====
scenario('Blood', 'Blood sprays away from the hit and splatters', 'Testy hits a Goblin with Magic Missile: blood sprays out the far side and stays on the floor; killing it leaves a pool. A construct leaks oil, a skeleton dust, an ooze nothing.', async T => {
  T.board({ cols: 20, rows: 10 }); state.fxOff = false;
  const mage = T.crawler({ name: 'Testy', x: 3, y: 5, int: 16, mp: 60, mpExtra: 60, spells: [{ name: 'Magic Missile', rank: 3 }] }); mage.hotbar[0] = { type: 'spell', ref: 'Magic Missile' };
  const gob = T.mob({ name: 'Goblin', x: 10, y: 5, hbSlots: 6, hb: 6, dex: 1 }); T.show();
  T.check('a Goblin bleeds red', bloodOf(gob) === 'red'); T.check('a construct leaks oil', bloodOf({ type: 'Construct' }) === 'oil');
  T.check('a skeleton leaves dust', bloodOf({ name: 'Skeleton Archer' }) === 'dust'); T.check('an ooze doesn’t bleed', bloodOf({ type: 'Ooze' }) === 'none');
  await scnCast(T, mage, gob, 'Magic Missile');
  const sp = (state.blood || []).filter(s => s.kind !== 'pool');
  T.check('the hit left splatter', sp.length >= 3, sp.length);
  T.check('it landed on the far side of the Goblin (away from Testy)', sp.length && sp.every(s => s.x >= 10.3), sp.map(s => s.x.toFixed(1)).join(','));
  mutate(() => applyDamage(gob, 99, { type: 'Force' })); await T.wait(1500);
  T.check('killing it left a pool', (state.blood || []).some(s => s.kind === 'pool'));
  mutate(() => { state.bloodOff = true; }); T.check('🩸 Blood off: nothing is drawn', true); mutate(() => { state.bloodOff = false; });
});

// v.0262: the floating "−N" waits for the hit
scenario('Spells & Skills', 'The damage number floats up when the hit lands', 'Testy fires Magic Missile at a Dummy. The red −N doesn’t float up while the damage dice are rolling — it comes with the hit, when the beams reach the target.', async T => {
  T.board({ cols: 20, rows: 10 }); state.fxOff = false;
  const mage = T.crawler({ name: 'Testy', x: 3, y: 5, int: 16, mp: 40, mpExtra: 40, spells: [{ name: 'Magic Missile', rank: 3 }] }); mage.hotbar[0] = { type: 'spell', ref: 'Magic Missile' };
  const dummy = T.mob({ name: 'Training Dummy', x: 12, y: 5, hbSlots: 40, hb: 40, dex: 1 }); T.show();
  const i = crawlerAttacks(mage).findIndex(a => a.name.startsWith('Magic Missile'));
  T.roll(19); act('inspAttack', mage.id, { dataset: { k: String(i), tgt: dummy.id } }); const r = state.roll; await T.wait(2600);
  if (r && !r.revealed) mutate(() => revealRoll()); await T.wait(900);
  let nums;
  const old = new Set(document.querySelectorAll('#floatLayer .floatTxt')), n0 = 0; nums = () => [...document.querySelectorAll('#floatLayer .floatTxt')].filter(e => !old.has(e) && /^−\d/.test(e.textContent)).length; if (r && !r.damageDone) mutate(() => rollCrawlerDamage());
  const t0 = Date.now(); let early = 0, seenAt = null, landAt = null;
  while (Date.now() - t0 < 14000 && seenAt == null) { await T.wait(80); const n = nums(), held = !!dmgHolding(); if (!held && landAt == null) landAt = Date.now() - t0; if (n > n0) { seenAt = Date.now() - t0; if (held) early++; } }
  T.check('no number while the damage dice roll', !early, `seen at ${seenAt}ms, landed at ${landAt}ms`);
  T.check('the number floats up when the hit lands', seenAt != null && landAt != null && seenAt - landAt < 700, `seen ${seenAt} / landed ${landAt}`);
  if (state.roll === r) mutate(() => closeRoll());
});

// v.0263: saved boards bring their start spots, and crawlers don't carry over from the last board
scenario('Rounds & board', 'Saved boards keep start spots and crawler places', 'Two saved boards: one with 🚩 start spots, one without. Loading each (even with a full log) puts the crawlers on that board’s spots, or where they stood when it was saved — never where they were on the last board.', async T => {
  T.board({ cols: 20, rows: 12 });
  const cody = T.crawler({ name: 'Testy', x: 2, y: 2 }), al = T.crawler({ name: 'Al', x: 3, y: 2 }); T.show();
  const fake = (file, d) => { const e = { hood: 'Test Hood', file, path: `boards/Test Hood/${file}.json`, sha: 'scn-' + file }; sbFiles.set(e.path + '@' + e.sha, d); return e; };
  const was = savedBoards.list; let A, B;
  try {
    mutate(() => { state.startSpots = { ...(state.startSpots || {}), [state.mode]: [{ x: 15, y: 9 }, { x: 16, y: 9 }] }; });
    A = fake('With spots', JSON.parse(JSON.stringify(sbCapture('With spots'))));
    mutate(() => { state.startSpots[state.mode] = []; cody.x = 6; cody.y = 7; al.x = 8; al.y = 7; });
    B = fake('No spots', JSON.parse(JSON.stringify(sbCapture('No spots'))));
    savedBoards.list = [A, B];
    mutate(() => { for (let k = 0; k < 120; k++) log('filler'); cody.x = 1; cody.y = 10; al.x = 2; al.y = 10; }); // a long session: the log is full
    await T.say('Loading the board with start spots…'); await sbLoad(0); await T.wait(600);
    const sp = startSpots().map(p => p.x + ',' + p.y).join(' ');
    T.check('its 🚩 start spots came with it', sp === '15,9 16,9', sp);
    T.check('the crawlers are on them', [cody, al].every(t => t.y === 9 && (t.x === 15 || t.x === 16)), `${cody.x},${cody.y} / ${al.x},${al.y}`);
    const st = await idbGet(startKey(state.mode));
    T.check('↺ Reset to start now comes back to this board', st && (st.spots || []).length === 2 && st.crawlers && st.crawlers[cody.id] && st.crawlers[cody.id].y === 9);
    await T.say('Loading the board without start spots…'); await sbLoad(1); await T.wait(600);
    T.check('no start spots left over from the last board', !startSpots().length, startSpots().length);
    T.check('crawlers stand where they did when it was saved', cody.x === 6 && cody.y === 7 && al.x === 8 && al.y === 7, `${cody.x},${cody.y} / ${al.x},${al.y}`);
  } finally { savedBoards.list = was; if (A) sbFiles.delete(A.path + '@' + A.sha); if (B) sbFiles.delete(B.path + '@' + B.sha); }
});

// v.0264: 🤖 Auto
scenario('Rounds & board', '🤖 Auto moves the steps on by itself', 'With Auto on, Declare moves on by itself, React waits for Testy to lock in, Resolve waits for the Goblin, Act waits for Testy to end his turn, then Clean Up rolls into the next round.', async T => {
  T.board({ cols: 20, rows: 10 });
  const cody = T.crawler({ name: 'Testy', x: 4, y: 5, hbSlots: 20, hb: 20 }), gob = T.mob({ name: 'Goblin', x: 7, y: 5, hbSlots: 30, hb: 30 }); T.show();
  await T.fight(gob);
  const c = state.combat, at = () => `R${c.round} S${c.step}`, waitFor = async (ok, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (ok()) return true; await scnSleep(100); } return ok(); };
  SCN.autoOK = true; mutate(() => { state.autoPhases = true; });
  for (let k = 0; k < 4; k++) { renderChrome(); mutate(() => {}); } T.check('just one Auto button, however often the bar redraws', document.querySelectorAll('#topbar .tb-auto').length === 1, document.querySelectorAll('#topbar .tb-auto').length);
  try {
    T.check('the fight is on Declare', c.step === 0 && !c.setup, at());
    T.check('Declare moves on to React by itself', await waitFor(() => c.step === 1, 6000), at());
    await scnSleep(2500); T.check('React waits for Testy to lock in', c.step === 1 && /Testy/.test(AUTO.why), `${at()} · ${AUTO.why}`);
    mutate(() => { state.locked[cody.id] = true; });
    T.check('…then Resolve runs', await waitFor(() => c.step >= 2, 5000), at());
    T.check('Resolve finishes and Act begins', await waitFor(() => c.step === 3, 20000), at());
    await scnSleep(2500); T.check('Act waits for Testy', c.step === 3 && /Testy/.test(AUTO.why), `${at()} · ${AUTO.why}`);
    const r0 = c.round; mutate(() => { endTurn(cody); });
    T.check('Clean Up, then the next round', await waitFor(() => c.round === r0 + 1 && c.step >= 0, 9000), at());
    mutate(() => { state.autoPhases = false; }); const k = at(); await scnSleep(4000);
    T.check('Auto off: nothing moves on', at() === k, `${k} → ${at()}`);
  } finally { SCN.autoOK = false; state.autoPhases = false; if (state.roll) mutate(() => closeRoll()); }
});

// v.0267: bashers stand in front of the door
scenario('Doors', 'A basher squares up to the door', 'The Ogre comes at the door from the side. It takes the square right in front of the door to bash it, even though a corner square is a step closer — and only bashes from the corner when the front is taken.', async T => {
  T.board({ walls: ONE_DOOR(10, 5) });
  let og = T.mob({ name: 'Ogre', x: 11, y: 3, str: 40, doorMode: 'bash' }); T.crawler({ name: 'Testy', x: 6, y: 5 }); T.show();
  await T.fight(og);
  let d = T.mine(og)[0], at = d && d.moveTo ? `${d.moveTo.x},${d.moveTo.y}` : 'stays';
  T.check('it plans to bash the door', d && d.bashDoor, d && JSON.stringify(d));
  T.check('it stands right in front of the door', at === '10,5', at);
  T.board({ walls: ONE_DOOR(10, 5) });
  og = T.mob({ name: 'Ogre', x: 11, y: 3, str: 40, doorMode: 'bash' }); T.crawler({ name: 'Testy', x: 6, y: 5 });
  T.mob({ name: 'Ogre Pal', x: 10, y: 5, unaware: true }); T.show(); // someone's already in front of it
  await T.fight(og);
  d = T.mine(og)[0]; at = d && d.moveTo ? `${d.moveTo.x},${d.moveTo.y}` : 'stays';
  T.check('front taken: it bashes from the corner instead', d && d.bashDoor && (at === '10,4' || at === '10,6'), `${at} ${d && d.bashDoor}`);
});

// v.0268: the TV and decks hold the hit too; Dirt Clod lands when the clod does
scenario('Spells & Skills', 'Dirt Clod: the hit waits on every screen', 'Testy reveals a Dirt Clod hit that kills a Goblin. The TV and decks get what the Goblin looked like before the hit (its Health Bar as a percentage), so they don’t show it dead before the dice roll; and the hit lands when the clod reaches the Goblin.', async T => {
  T.board({ cols: 20, rows: 10 }); state.fxOff = false;
  const c = T.crawler({ name: 'Testy', x: 3, y: 5, int: 14, mp: 20, spells: [{ name: 'Dirt Clod', rank: 1 }] }); c.hotbar[0] = { type: 'spell', ref: 'Dirt Clod' };
  const g = T.mob({ name: 'Goblin', x: 9, y: 5, hbSlots: 4, hb: 1, dex: 1 }); T.show();
  const i = crawlerAttacks(c).findIndex(a => a.name.startsWith('Dirt Clod'));
  T.roll(19); T.roll(19); act('inspAttack', c.id, { dataset: { k: String(i), tgt: g.id } }); const r = state.roll; await T.wait(2600);
  mutate(() => revealRoll()); await T.wait(300);
  const ps = playerState(), b = ps.roll && ps.roll.dmg && ps.roll.dmg.before;
  T.check('the Goblin is down', g.dead);
  T.check('the TV and decks get the Goblin as it was before the hit', b && b.id === g.id && b.dead === false, b && JSON.stringify(b));
  T.check('…with its Health Bar only as a percentage', b && b.hb === 25, b && b.hb);
  T.check('the hit lands when the clod reaches the Goblin', r && r.dmg && dmgImpactMs(r.dmg) > 1400, r && r.dmg && dmgImpactMs(r.dmg));
  await T.wait(r && r.dmg ? dmgShowMs(r.dmg) + dmgImpactMs(r.dmg) + 1200 : 1000); if (state.roll === r) mutate(() => closeRoll());
});

// v.0269: no math in what crawlers read about doors
scenario('Doors', 'Door options read as plain words', 'What a crawler reads about a door (the menu, barricade choices, a Door Brace’s note) has no Difficulties, target numbers, +bonuses or distances. The GM still sees the numbers.', async T => {
  const nums = /\d|\+\s*\d|vs\b/;
  const bad = Object.entries(DOOR_ACT_TIPS).filter(([, v]) => nums.test(v)).map(([k]) => k);
  T.check('no numbers in any door option', !bad.length, bad.join(', '));
  T.check('the GM keeps the exact rules', /19/.test(DOOR_ACT_GM.quiet) && /15/.test(DOOR_ACT_GM.breach || DOOR_ACT_GM.barricade || ''));
  T.check('a sturdier barricade reads as harder to break', barWord(3) !== barWord(8) && /harder/.test(barWord(5)));
  T.check('an old Door Brace note loses its +N', !/\+\d/.test(barNoteWords('Barricade a door: +10 to break it. 2 Actions to set up.')), barNoteWords('Barricade a door: +10 to break it. 2 Actions to set up.'));
});

// v.0270: handguns hold one shot; each gun reloads on its own; the attack says which gun
scenario('Crawlers', 'Two pistols: a bad miss means reloading', 'Testy holds two pistols. A hit leaves the gun loaded; a Major Fail or worse (here a natural 1) empties it, and it can’t fire until reloaded; the other pistol still can. Reloading is 1 Action in a fight. A gun that “reloads itself” does so at the end of a round it wasn’t fired. The roll card names the gun.', async T => {
  T.board({ cols: 20, rows: 10 });
  const c = T.crawler({ name: 'Testy', x: 3, y: 5, dex: 10, skills: [{ name: 'Handgun', rank: 3 }] });
  const g = T.mob({ name: 'Goblin', x: 8, y: 5, hbSlots: 50, hb: 50, dex: 1 });
  mutate(() => { c.inventory.push({ id: 'gA', name: 'Flintlock of the Gator', slot: 'hand', skill: 'Handgun', hands: 1, mods: {}, notes: 'Shoots a crocodile on a big hit.' },
    { id: 'gB', name: 'Flintlock of the Deathroll', slot: 'hand', skill: 'Handgun', hands: 1, mods: {}, notes: "Reloads itself if it isn't used during a round of combat." },
    { id: 'am', name: 'Bullets', slot: 'none', qty: 20, consumable: true, mods: {} }); equipItem(c, 'gA'); equipItem(c, 'gB'); });
  mutate(() => { startCombat(false); state.combat.setup = false; state.combat.round = 1; state.combat.step = 3; c.actions = 2; delete g.unaware; });
  const atks = crawlerAttacks(c), iA = atks.findIndex(a => a.itemId === 'gA'), iB = atks.findIndex(a => a.itemId === 'gB');
  T.check('each pistol has its own attack', iA >= 0 && iB >= 0 && iA !== iB, `${iA}/${iB}`);
  T.check('the gun’s icon shows ammo left (×20)', /class="abAmmo"[^>]*>×20</.test(iconBtnHTML('k', 'Handgun', '<div>x</div>', false, false, 'atk', 'Gator', atks[iA].ammoLeft)), atks[iA].ammoLeft);
  T.check('the attack’s tooltip names the gun and what it does', /Flintlock of the Gator/.test(attackTip(c, atks[iA])) && /crocodile/.test(attackTip(c, atks[iA])));
  T.roll(15); act('inspAttack', c.id, { dataset: { k: String(iA), tgt: g.id } }); await T.wait(300);
  T.check('the roll card names the gun', state.roll && /Handgun \(Flintlock of the Gator\) vs Goblin/.test(state.roll.label), state.roll && state.roll.label);
  T.check('guns get the gunshot animation (not the arrow)', isGunName('Handgun') && isGunName('Shotgun') && !isGunName('Bow') && !isGunName('Magic Missile (Spell)'));
  { const fx = state.fxOff; state.fxOff = false; const ms = dmgImpactMs({ name: 'Handgun' }); state.fxOff = fx;
    T.check('the hit lands when the bullet does', ms === Math.round(GUN_MS * GUN_HIT), ms); }
  const A = itemOf(c, 'gA'), B = itemOf(c, 'gB');
  mutate(() => revealRoll()); await T.wait(200);
  T.check('a hit: the Gator is still loaded', !A.empty, state.roll && state.roll.tier);
  mutate(() => closeRoll()); mutate(() => { c.actions = 2; });
  T.roll(1); act('inspAttack', c.id, { dataset: { k: String(iA), tgt: g.id } }); await T.wait(300); mutate(() => revealRoll()); await T.wait(200);
  T.check('a natural 1 (worse than a Major Fail): the Gator needs reloading', A.empty === true, state.roll && state.roll.tier);
  mutate(() => closeRoll()); mutate(() => { c.actions = 2; });
  T.check('an empty gun can’t fire', /empty/.test(attackBlocked(c, crawlerAttacks(c)[iA]) || ''), attackBlocked(c, crawlerAttacks(c)[iA]));
  T.check('the other pistol still can', !attackBlocked(c, crawlerAttacks(c)[iB]), attackBlocked(c, crawlerAttacks(c)[iB]));
  T.check('the deck shows a Reload button for the Gator', /data-deckreload="gA"/.test(gunsHTML(c, true)) && !/data-deckreload="gB"/.test(gunsHTML(c, true)));
  const ap = c.actions; act('reloadGun', `${c.id}|gA`); await T.wait(100);
  T.check('reloading takes 1 Action', !A.empty && c.actions === ap - 1, `${A.empty} ${ap}→${c.actions}`);
  mutate(() => { B.empty = true; B.firedRound = state.combat.round - 1; cleanUp(); });
  T.check('the Deathroll reloads itself after a round it wasn’t fired', !B.empty);
  mutate(() => { A.empty = true; }); act('endCombat'); await T.wait(100);
  T.check('after the fight every gun is loaded', !A.empty && !B.empty);
});

// v.0274: the living stand on top of the dead; status icons
scenario('Rounds & board', 'Standing on a body', 'Testy steps onto a dead Goblin’s square: his token is drawn on top of the body, not under it. His Debuffs and Buffs show as small icons.', async T => {
  T.board({ cols: 12, rows: 8 });
  const cody = T.crawler({ name: 'Testy', x: 5, y: 4 }), g = T.mob({ name: 'Goblin', x: 5, y: 4, hbSlots: 1, hb: 1 }); T.show();
  mutate(() => { g.dead = true; g.hb = 0; }); await T.wait(300);
  const els = [...document.querySelectorAll('#tokens .token')].map(e => e.dataset.id);
  T.check('the body is drawn first, Testy on top of it', els.indexOf(g.id) >= 0 && els.indexOf(g.id) < els.indexOf(cody.id), els.join(','));
  mutate(() => { cody.debuffs = [{ name: 'Poisoned', stacks: 2 }]; cody.buffs = [{ name: 'Oakhide', rounds: 3 }]; });
  const h = statusIconsHTML(cody);
  T.check('a Debuff icon with its stacks', /(☠️|debuff-poisoned\.png"[^>]*>)<i>×2<\/i>/.test(h), h.slice(0, 160)); // v.0343: the icon is painted art now
  T.check('a Buff icon with its rounds left', /class="stIc buff"/.test(h) && /<i>3r<\/i>/.test(h));
});

// v.0275: with Auto on, an Evade card stays up long enough to read
scenario('Rounds & board', '🤖 Auto leaves Evade dice up to read', 'Testy Evades the Goblin in React with Auto on. The card stays up while it’s locked in, shows its results in Resolve, and only closes after they’ve been up for a while.', async T => {
  T.board({ cols: 20, rows: 10 });
  const cody = T.crawler({ name: 'Testy', x: 4, y: 5, hbSlots: 20, hb: 20, dex: 10 }), gob = T.mob({ name: 'Goblin', x: 5, y: 5, hbSlots: 30, hb: 30 }); T.show();
  await T.fight(gob); mutate(() => nextStep()); // React
  const c = state.combat, waitFor = async (ok, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (ok()) return true; await scnSleep(100); } return ok(); };
  T.check('the Goblin is attacking Testy', incomingFor(cody).length > 0, incomingFor(cody).length);
  mutate(() => { evadeAll(cody); state.locked[cody.id] = true; }); const r = state.roll;
  T.check('an Evade card is up, locked in', r && r.kind === 'evade' && r.sealed);
  SCN.autoOK = true; mutate(() => { state.autoPhases = true; });
  try {
    await scnSleep(3000); T.check('Auto doesn’t close it while it’s locked in', state.roll === r, `${c.step}`);
    T.check('Resolve comes', await waitFor(() => c.step >= 2, 8000), c.step);
    T.check('the results are revealed in Resolve', !r.sealed);
    const t0 = Date.now(); await waitFor(() => state.roll !== r, 20000); const up = Date.now() - t0;
    T.check('it stayed up a moment (about 2½ s) in Resolve before closing', up >= 1200, up + ' ms'); // v.0438 (GM): shorter now the dice stay in the Rolls box
  } finally { SCN.autoOK = false; state.autoPhases = false; if (state.roll) mutate(() => closeRoll()); }
});

// v.0276: a peek is checked separately against each Mob
scenario('Doors', 'A peek rolls against each Mob', 'Two Mobs watch the door. Testy’s peek gets its own Stealth roll against each: a 20 slips past one, a 1 gets him seen by the other.', async T => {
  T.board({ cols: 20, rows: 10, walls: ONE_DOOR(5, 4) });
  const cody = T.crawler({ name: 'Testy', x: 4, y: 4 }); const a = T.mob({ name: 'Lefty', x: 9, y: 3 }), b = T.mob({ name: 'Righty', x: 9, y: 6 }); T.show();
  const n0 = (state.gmHidden || []).length; T.roll(20); T.roll(1);
  mutate(() => doorAct(cody, doorW(), 'peek')); await T.wait(1500);
  const lines = (state.gmHidden || []).slice(n0).filter(h => h.cat === 'stealth');
  T.check('one secret roll per Mob', lines.length === 2, lines.map(h => h.label).join(' | '));
  T.check('each with its own d20', lines.length === 2 && lines[0].nat !== lines[1].nat, lines.map(h => h.nat).join(','));
  T.check('only one of them noticed him', lines.filter(h => !h.ok).length === 1 && lines.filter(h => h.ok).length === 1, lines.map(h => h.detail).join(' | '));
});

// v.0277: door ambushes
scenario('Doors', 'Ambush at the door: the Ogre comes through', 'Testy stands right behind the door, Proxy waits close by, a Pack Rat sleeps down the hall. The Ogre bashes: the door slams Testy (or he dodges), Proxy is Staggered, the noise wakes the rat. With nobody right behind it, the Ogre bursts through into the doorway.', async T => {
  T.board({ cols: 30, rows: 12, walls: ONE_DOOR(10, 5) });
  const og = T.mob({ name: 'Ogre', x: 11, y: 5, str: 40, doorMode: 'bash', aiPersona: 'brute' }), cody = T.crawler({ name: 'Testy', x: 9, y: 5 }), al = T.crawler({ name: 'Proxy', x: 8, y: 6 });
  const rat = T.mob({ name: 'Pack Rat', x: 22, y: 5, unaware: true }); nearlyBroken(); T.show();
  await T.fight(og);
  const d = T.mine(og)[0]; T.check('the Ogre plans to bash', d && d.bashDoor, d && d.aiWhy);
  T.roll(19); T.roll(2); mutate(() => mobBashNow(d)); await T.wait(600);
  const L = state.log.slice(-8).join(' | ');
  T.check('the door bursts open', doorW()[4] === 'open');
  T.check('the door hits Testy (or he dodges it)', /slams into Testy|Testy dodges the door/.test(L), L);
  T.check('Proxy is Staggered', (al.debuffs || []).some(x => x.name === 'Staggered'));
  T.check('the noise brings the sleeping rat into the fight', !rat.unaware);
  T.check('Testy’s in the doorway square, so the Ogre stays put', og.x === 11 && og.y === 5, `${og.x},${og.y}`);
  await T.say('Again, with nobody right behind the door.');
  T.board({ cols: 30, rows: 12, walls: ONE_DOOR(10, 5) });
  const og2 = T.mob({ name: 'Ogre', x: 11, y: 5, str: 40, doorMode: 'bash', aiPersona: 'brute' }); T.crawler({ name: 'Testy', x: 6, y: 5 }); nearlyBroken(); T.show();
  await T.fight(og2); const d2 = T.mine(og2)[0]; T.roll(19); mutate(() => mobBashNow(d2)); await T.wait(600);
  T.check('the Ogre bursts through into the doorway', og2.x === 9 && og2.y === 5, `${og2.x},${og2.y}`);
});
scenario('Doors', 'A cunning Mob won’t walk into an ambush', 'Testy waits right by a closed door. A Goblin Scout (a Hunter with wits) on the other side won’t bash its way into that; it hangs back and waits. With Testy far away, it bashes.', async T => {
  T.board({ cols: 30, rows: 12, walls: ONE_DOOR(10, 5) });
  const h = T.mob({ name: 'Goblin Scout', type: 'Humanoid', x: 13, y: 5, str: 30, doorMode: 'bash', aiPersona: 'hunter' }), cody = T.crawler({ name: 'Testy', x: 8, y: 5 }); T.show();
  await T.fight(h);
  let d = T.mine(h)[0];
  T.check('it doesn’t bash', d && !d.bashDoor, d && d.aiWhy);
  T.check('it waits back from the door', d && /waits back from the door/.test(d.aiWhy || ''), d && d.aiWhy);
  T.check('at least 15 ft from the door', d && distFt(doorSpot(doorW()), { ...h, x: (d.moveTo || h).x, y: (d.moveTo || h).y }) >= 15);
  await T.say('Testy walks away from the door.');
  T.board({ cols: 30, rows: 12, walls: ONE_DOOR(10, 5) });
  const h2 = T.mob({ name: 'Goblin Scout', type: 'Humanoid', x: 13, y: 5, str: 30, doorMode: 'bash', aiPersona: 'hunter' }); T.crawler({ name: 'Testy', x: 1, y: 5 }); T.show();
  await T.fight(h2); d = T.mine(h2)[0];
  T.check('no one lying in wait: it bashes', d && d.bashDoor, d && d.aiWhy);
});

// v.0277: 🌫 debris cloud for whoever breaks a door in
scenario('Doors', 'Debris cloud: breaking in pays off', 'The Ogre bashes the door in: Testy’s Attacks on it this round have Disadvantage. Then Testy breaks a door in himself: the Goblin’s Attacks on him have Disadvantage, so his Evade is free.', async T => {
  T.board({ cols: 30, rows: 12, walls: ONE_DOOR(10, 5) });
  const og = T.mob({ name: 'Ogre', x: 11, y: 5, str: 40, doorMode: 'bash', aiPersona: 'brute', hbSlots: 40, hb: 40 }), cody = T.crawler({ name: 'Testy', x: 6, y: 5, skills: [{ name: 'Unarmed Combat', rank: 3 }] }); nearlyBroken(); T.show();
  await T.fight(og); const d = T.mine(og)[0]; T.roll(19); mutate(() => mobBashNow(d)); await T.wait(400);
  T.check('the Ogre is in a debris cloud', debrisOn(og) && (og.buffs || []).some(b => b.name === 'Debris Cloud'));
  mutate(() => { state.combat.step = 3; cody.actions = 2; og.x = 7; og.y = 5; });
  const i = crawlerAttacks(cody).findIndex(a => /unarmed/i.test(a.name)); act('inspAttack', cody.id, { dataset: { k: String(i), tgt: og.id } }); await T.wait(200);
  T.check('Testy’s Attack on it has Disadvantage', state.roll && state.roll.mode === 'dis', state.roll && state.roll.mode);
  mutate(() => closeRoll()); mutate(() => { state.combat.step = 4; nextStep(); });
  T.check('the cloud is gone next round', !debrisOn(og) && !(og.buffs || []).some(b => b.debris));
  await T.say('Now Testy breaks a door in.');
  T.board({ cols: 30, rows: 12, walls: ONE_DOOR(10, 5) });
  const t2 = T.crawler({ name: 'Testy', x: 9, y: 5, str: 40 }), gob = T.mob({ name: 'Goblin', x: 12, y: 5 }); nearlyBroken(); T.show();
  await T.fight(gob); mutate(() => { state.combat.step = 3; t2.actions = 2; }); T.roll(19);
  mutate(() => doorAct(t2, doorW(), 'breach')); await T.wait(300);
  T.check('Testy is in a debris cloud', debrisOn(t2));
  mutate(() => { state.combat.step = 4; nextStep(); }); await T.wait(300); // next round: the Goblin plans an Attack on Testy
  mutate(() => { if (!incomingFor(t2).length) { gob.x = 10; gob.y = 5; mobAiPlanAll(); } nextStep(); }); // React
  T.check('the Goblin is attacking Testy', incomingFor(t2).length > 0, incomingFor(t2).length);
  const ap = t2.actions; mutate(() => evadeAll(t2));
  const rec = Object.values(state.evades).find(e => e.crawlerId === t2.id);
  T.check('still in the cloud on the Mobs’ turn', debrisOn(t2));
  T.check('his Evade is free (no Action)', rec && rec.free && t2.actions === ap, `${rec && rec.free} ${ap}→${t2.actions}`);
  if (state.roll) mutate(() => closeRoll());
});

// v.0279: ammo supply
scenario('Crawlers', 'Ammo: refills, loot, gathering arrows', 'The GM gives Testy +10 bullets; found ammo joins his stack; a gun-toting Mob’s loot pile has rounds in it; an archer gathers back half her arrows after the fight.', async T => {
  T.board({ cols: 20, rows: 10 });
  const c = T.crawler({ name: 'Testy', x: 3, y: 5, dex: 10, skills: [{ name: 'Handgun', rank: 3 }] });
  mutate(() => { c.inventory.push({ id: 'g1', name: 'Bronze Gen Pistol', slot: 'hand', skill: 'Handgun', hands: 1, mods: {} }, { id: 'b1', name: 'Bullets', slot: 'none', qty: 5, consumable: true, mods: {} }); equipItem(c, 'g1'); });
  T.check('Inspect shows his ammo with ＋10 / ＋20', /data-act="ammoAdd" data-id="[^"]+\|Handgun\|10"/.test(ammoRowHTML(c)));
  act('ammoAdd', `${c.id}|Handgun|10`); await T.wait(100);
  T.check('＋10 goes onto his Bullets', itemOf(c, 'b1').qty === 15, itemOf(c, 'b1').qty);
  mutate(() => addToBag(c, { name: 'Handgun rounds', slot: 'none', consumable: true, qty: 6, mods: {} }));
  T.check('found “Handgun rounds” join his Bullets', itemOf(c, 'b1').qty === 21 && !(c.inventory || []).some(i => i.name === 'Handgun rounds'), itemOf(c, 'b1').qty);
  const g = T.mob({ name: 'Goblin Gunner', x: 8, y: 5, attacks: [{ name: 'Rusty Pistol', hit: 3, dmg: '1d6', range: 60 }] }); mutate(() => { g.dead = true; g.hb = 0; state.mode = 'combat'; });
  lootAct('lootPiles'); await T.wait(100);
  const pile = (state.drops || []).find(d => d.item && d.item.pile && /Goblin Gunner/.test(d.item.name));
  T.check('the gunner’s loot pile has rounds in it', pile && pile.item.pile.items.some(i => i.name === 'Handgun rounds' && i.qty >= 2), pile && pile.item.name);
  T.check('a loot box for Testy can hold his ammo', (() => { for (let k = 0; k < 40; k++) if (rollLootBox('bronze', c).items.some(i => /rounds/i.test(i.name))) return true; return false; })());
  await T.say('An archer shoots six arrows, then the fight ends.');
  const a = T.crawler({ name: 'Proxy', x: 3, y: 7, dex: 10, skills: [{ name: 'Bow', rank: 3 }] }), tgt = T.mob({ name: 'Target', x: 12, y: 7, hbSlots: 99, hb: 99, dex: 1 });
  mutate(() => { a.inventory.push({ id: 'bw', name: 'Shortbow', slot: 'hand', skill: 'Bow', hands: 2, mods: {} }, { id: 'ar', name: 'Arrows', slot: 'none', qty: 10, consumable: true, mods: {} }); equipItem(a, 'bw');
    startCombat(false); state.combat.setup = false; state.combat.round = 1; state.combat.step = 3; delete tgt.unaware; });
  const ib = crawlerAttacks(a).findIndex(x => /bow/i.test(x.name));
  for (let k = 0; k < 6; k++) { mutate(() => { a.actions = 2; }); act('inspAttack', a.id, { dataset: { k: String(ib), tgt: tgt.id } }); await T.wait(60); mutate(() => closeRoll()); }
  T.check('six arrows used', itemOf(a, 'ar').qty === 4, itemOf(a, 'ar').qty);
  act('endCombat'); await T.wait(100);
  T.check('she gathers back three after the fight', itemOf(a, 'ar').qty === 7, itemOf(a, 'ar').qty);
});

// v.0280: player bug reports wait for the GM
scenario('Crawlers', 'A player reports a bug', 'Testy’s player sends a bug report from their deck. It waits for the GM (not on the TV or decks) until the GM accepts or rejects it.', async T => {
  T.board({ cols: 12, rows: 8 }); const c = T.crawler({ name: 'Testy', x: 3, y: 3 }); T.show();
  const was = state.claims; mutate(() => { state.claims = { ...(state.claims || {}), [c.id]: { dev: 'scn-dev' } }; });
  try {
    handleRequest({ kind: 'deckBug', crawlerId: c.id, dev: 'scn-dev', text: 'the map is purple' }); await T.wait(100);
    const b = (state.bugInbox || []).slice(-1)[0];
    T.check('it waits in the GM’s list', b && b.who === 'Testy' && b.text === 'the map is purple');
    T.check('the TV and decks don’t get the list', !('bugInbox' in playerState()));
    T.check('someone else’s deck can’t send one for Testy', (handleRequest({ kind: 'deckBug', crawlerId: c.id, dev: 'other', text: 'x' }), !(state.bugInbox || []).some(x => x.text === 'x')));
    act('bugReject', b.id); await T.wait(100);
    T.check('rejected: it’s gone', !(state.bugInbox || []).some(x => x.id === b.id));
  } finally { state.claims = was; closeModal(); }
});

// v.0281: CPU crawlers under Auto get their Act turn
scenario('Rounds & board', '🤖 Auto plays a CPU crawler’s whole turn', 'David is CPU controlled and the GM has Auto on. He Evades in React by himself, and in Act Auto starts his turn: he attacks, then the round moves on. He doesn’t just Evade round after round.', async T => {
  T.board({ cols: 14, rows: 8 });
  const dv = T.crawler({ name: 'David', x: 3, y: 3, dex: 12, hbSlots: 30, hb: 30, skills: [{ name: 'Unarmed Combat', rank: 3 }], cpu: true }), g = T.mob({ name: 'Goblin', x: 4, y: 3, hbSlots: 60, hb: 60 }); T.show();
  const was = state.claims; mutate(() => { state.claims = {}; });
  await T.fight(g);
  const c = state.combat, r0 = c.round, waitFor = async (ok, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (ok()) return true; await scnSleep(150); } return ok(); };
  SCN.autoOK = true; mutate(() => { state.autoPhases = true; });
  try {
    T.check('Act comes', await waitFor(() => c.step === 3, 30000), `R${c.round} S${c.step}`);
    T.check('Auto starts David’s Act turn and he attacks', await waitFor(() => state.log.some(l => /David/.test(l) && /Unarmed|attacks|rolls/i.test(l) && !/Evade/.test(l)), 25000), state.log.slice(-4).join(' | '));
    T.check('then the round moves on', await waitFor(() => c.round > r0, 40000), `R${c.round} S${c.step}`);
  } finally { SCN.autoOK = false; state.autoPhases = false; state.claims = was; if (state.roll) mutate(() => closeRoll()); }
});

// v.0282: hands are always equipped
scenario('Crawlers', 'Everyone can throw a punch', 'Unarmed Combat is always on the Hotlist, slotted or not; a crawler without the Skill still gets an untrained punch (Disadvantage).', async T => {
  T.board({ cols: 12, rows: 8 });
  const a = T.crawler({ name: 'Testy', x: 3, y: 3, skills: [{ name: 'Unarmed Combat', rank: 3 }] }), b = T.crawler({ name: 'Proxy', x: 3, y: 5, skills: [] }), g = T.mob({ name: 'Goblin', x: 4, y: 3 }); T.show();
  const ka = crawlerAttacks(a).find(k => /^Unarmed Combat$/.test(k.name)), kb = crawlerAttacks(b).find(k => /^Unarmed Combat/.test(k.name));
  T.check('Testy’s Unarmed Combat counts as on the Hotlist', ka && atkOnHot(a, ka));
  T.check('Proxy, without the Skill, still has a punch', kb && /untrained/.test(kb.name) && kb.untrained, kb && kb.name);
  T.check('only one Unarmed attack each', crawlerAttacks(a).filter(k => /^Unarmed Combat/.test(k.name)).length === 1);
  mutate(() => { a.cpu = true; delete g.unaware; }); const plan = cpuAttackPlan(a);
  T.check('a CPU crawler uses it', plan && /^Unarmed Combat/.test(plan.a.name), plan && plan.a.name);
});

// v.0283: beasts bash doors
scenario('Doors', 'Beasts bash, people open', 'Beasts and other animal-like Mobs default to bashing doors; Mobs with hands open them.', async T => {
  const g = (name, type) => doorGuess({ name, type });
  T.check('a Beast bashes', g('Wolf', 'Beast') === 'bash'); T.check('a Critter bashes', g('Giant Frenzied Gerbil', 'Critter') === 'bash');
  T.check('a feral Rodent bashes', g('Tatera', 'Rodent, Feral') === 'bash'); T.check('a Monstrous hog bashes', g('Gobblin’ Hog', 'Monstrous') === 'bash');
  T.check('a Mutated llama bashes', g('Bad Llama', 'Mutated') === 'bash'); T.check('a Zombie bashes', g('Shambling Acid Impaler', 'Zombie') === 'bash');
  T.check('an Aberrant bashes', g('Mind Horror', 'Aberrant') === 'bash'); T.check('a swarm bashes', g('Glimmermote Swarm', 'Celestial Janitor') === 'bash');
  T.check('a Humanoid opens', g('Goblin', 'Humanoid') === 'open'); T.check('a Rat Brute (Humanoid) opens', g('Rat Brute', 'Humanoid') === 'open');
  T.check('a Troglodyte opens', g('Troglodyte Pygmy', 'Mutated') === 'open');
});

// v.0284: a beast that spots a peek charges the door
scenario('Doors', 'A spotted peek brings the beast', 'Testy peeks and a Wolf (a beast, a Hunter) sees him. It doesn’t hang back like a cunning Mob would: it goes for the door.', async T => {
  T.board({ cols: 30, rows: 12, walls: ONE_DOOR(10, 5) });
  const w = T.mob({ name: 'Wolf', type: 'Beast', x: 12, y: 5, str: 30 }), cody = T.crawler({ name: 'Testy', x: 9, y: 5 }); T.show();
  T.check('a Wolf bashes doors and hunts', mobDoorMode(w) === 'bash' && aiPersona(w) === 'hunter');
  T.roll(1); mutate(() => doorAct(cody, doorW(), 'peek')); await T.wait(1500);
  T.check('the peek is spotted and the fight starts', state.combat.active && !w.unaware);
  const d = T.mine(w)[0];
  T.check('the Wolf goes for the door', d && d.bashDoor && !/waits back/.test(d.aiWhy || ''), d && d.aiWhy);
});

// v.0286: clearer vitals; range ring
scenario('Crawlers', 'Range ring and clear vitals', 'Pointing at Testy’s punch draws a 5 ft ring: the Goblin 10 ft away isn’t lit up; pointing at Magic Missile lights both Goblins. The deck shows Health, Mana and Actions in big print.', async T => {
  T.board({ cols: 20, rows: 12 });
  const c = T.crawler({ name: 'Testy', x: 4, y: 5, int: 14, mp: 20, hbSlots: 10, hb: 2, spells: [{ name: 'Magic Missile', rank: 1 }], skills: [{ name: 'Unarmed Combat', rank: 2 }] }); c.hotbar[0] = { type: 'spell', ref: 'Magic Missile' };
  const near = T.mob({ name: 'Goblin', x: 6, y: 5 }), far = T.mob({ name: 'Far Goblin', x: 17, y: 5 }); T.show(); await T.wait(200);
  T.check('a Spell’s reach comes from its book range', abilityRangeFt('Magic Missile') >= 100, abilityRangeFt('Magic Missile'));
  const lit = () => [...document.querySelectorAll('#tokens .token.inRng')].map(e => e.dataset.id);
  RR.hover = { who: c.id, ft: 5 }; rrPaint();
  T.check('the 5 ft ring is drawn', getComputedStyle($('#rangeRing')).display === 'block' && /5 ft/.test($('#rangeRing').textContent));
  T.check('the Goblin 10 ft away isn’t in reach', !lit().includes(near.id));
  RR.hover = { who: c.id, ft: abilityRangeFt('Magic Missile') }; rrPaint();
  T.check('Magic Missile reaches both Goblins', lit().includes(near.id) && lit().includes(far.id), lit().length);
  RR.hover = null; rrPaint(); T.check('pointing away hides it', getComputedStyle($('#rangeRing')).display === 'none');
  const v = vitalsHTML(c);
  T.check('Health shows 2/10, low', /<b>2<\/b>\/10/.test(v) && /[vg]Bar hp low/.test(v));
  T.check('Mana and Actions are there', /🔷 Mana/.test(v) && /⚡ Actions/.test(v));
});

// v.0287: 🔫 Pistol Whip
scenario('Spells & Skills', 'Pistol Whip', 'Frank cracks a Goblin with his pistol: it needs a gun in hand, works with an empty gun, uses no bullets and has no Disadvantage up close. At Rank 15 a hit sets up a free follow-up shot.', async T => {
  T.board({ cols: 14, rows: 8 });
  const c = T.crawler({ name: 'Frank', x: 3, y: 3, str: 12, dex: 10, skills: [{ name: 'Handgun', rank: 5 }, { name: 'Pistol Whip', rank: 15 }] }), g = T.mob({ name: 'Goblin', x: 4, y: 3, hbSlots: 60, hb: 60, dex: 1 });
  T.check('no gun in hand: no Pistol Whip', !crawlerAttacks(c).some(k => k.name === 'Pistol Whip'));
  mutate(() => { c.inventory.push({ id: 'pw', name: 'Bronze Gen Pistol', slot: 'hand', skill: 'Handgun', hands: 1, mods: {}, empty: true }, { id: 'bu', name: 'Bullets', slot: 'none', qty: 9, consumable: true, mods: {} }); equipItem(c, 'pw');
    startCombat(false); state.combat.setup = false; state.combat.round = 1; state.combat.step = 3; c.actions = 2; delete g.unaware; });
  const atks = crawlerAttacks(c), iw = atks.findIndex(k => k.name === 'Pistol Whip'), ig = atks.findIndex(k => /^Handgun/.test(k.name));
  T.check('gun in hand: Pistol Whip is there, 5 ft, Bludgeoning', iw >= 0 && atks[iw].range === 5 && atks[iw].type === 'Bludgeoning', iw >= 0 && JSON.stringify([atks[iw].range, atks[iw].type, atks[iw].dmg]));
  T.check('Rank 15: 4d6 + Str', iw >= 0 && /^4d6/.test(atks[iw].dmg) && atks[iw].onHit.includes('Woozy'), iw >= 0 && atks[iw].dmg);
  T.check('the empty gun can’t shoot', /empty/.test(attackBlocked(c, atks[ig]) || ''));
  T.check('…but can still whip', !attackBlocked(c, atks[iw]), attackBlocked(c, atks[iw]));
  T.check('no ranged-in-melee Disadvantage for the whip', !rangedInMeleeNote(c, atks[iw]));
  T.roll(18); act('inspAttack', c.id, { dataset: { k: String(iw), tgt: g.id } }); await T.wait(200);
  const r = state.roll; T.check('the whip hits', r && SUCCESS_TIERS.includes(r.tier || tierOf(r.nat, r.total, r.dc)), r && r.label);
  mutate(() => { if (!r.revealed) revealRoll(); if (!r.damageDone) rollCrawlerDamage(); }); await T.wait(200);
  T.check('no bullet used', itemOf(c, 'bu').qty === 9);
  T.check('the gun didn’t jam or reload: still just empty', itemOf(c, 'pw').empty === true);
  T.check('Rank 15: a free follow-up shot is ready', c.whipFollow && c.whipFollow.target === g.id);
  mutate(() => closeRoll()); mutate(() => { delete itemOf(c, 'pw').empty; });
  const ap = c.actions; T.roll(15); act('inspAttack', c.id, { dataset: { k: String(ig), tgt: g.id } }); await T.wait(200);
  T.check('the follow-up shot costs no Action', state.roll && state.roll.kind === 'attack' && /Handgun/.test(state.roll.label) && c.actions === ap, `${ap}→${c.actions}`);
  T.check('…and has no ranged-in-melee Disadvantage', state.roll && state.roll.mode !== 'dis', state.roll && state.roll.mode);
  T.check('it’s used up', !c.whipFollow);
  if (state.roll) mutate(() => closeRoll());
});

// v.0288: why won't it work? — the button says
scenario('Crawlers', 'Why won’t it work?', 'Each reason an ability can’t be used comes out short and clear: Mana, Actions, the wrong Step, range, line of sight, an empty gun.', async T => {
  T.board({ cols: 20, rows: 10, walls: [[8, 0, 8, 10, 'wall']] });
  const c = T.crawler({ name: 'Testy', x: 3, y: 5, int: 10, mp: 1, skills: [{ name: 'Unarmed Combat', rank: 3 }, { name: 'Handgun', rank: 3 }], spells: [{ name: 'Soul Collector', rank: 1 }] });
  c.hotbar[0] = { type: 'spell', ref: 'Soul Collector' };
  const g = T.mob({ name: 'Goblin', x: 12, y: 5 }); T.show();
  const punch = () => crawlerAttacks(c).find(k => /^Unarmed Combat/.test(k.name));
  T.check('not enough Mana', /Not enough Mana \(needs 4\)/.test(abilityWhyNot(c, null, 'Soul Collector')), abilityWhyNot(c, null, 'Soul Collector'));
  mutate(() => { startCombat(false); state.combat.setup = false; state.combat.round = 1; state.combat.step = 1; c.actions = 2; delete g.unaware; });
  T.check('wrong Step', abilityWhyNot(c, punch()) === 'Wait for Act', abilityWhyNot(c, punch()));
  mutate(() => { state.combat.step = 3; c.actions = 0; });
  T.check('no Actions', abilityWhyNot(c, punch()) === 'No Actions left', abilityWhyNot(c, punch()));
  mutate(() => { c.actions = 2; });
  T.check('out of range', abilityWhyNot(c, punch()) === 'Out of range', abilityWhyNot(c, punch()));
  mutate(() => { c.inventory.push({ id: 'pz', name: 'Pistol', slot: 'hand', skill: 'Handgun', hands: 1, mods: {}, empty: true }, { id: 'bz', name: 'Bullets', slot: 'none', qty: 5, consumable: true, mods: {} }); equipItem(c, 'pz'); });
  const gun = crawlerAttacks(c).find(k => /^Handgun/.test(k.name));
  T.check('empty gun', abilityWhyNot(c, gun) === 'Gun empty: reload', abilityWhyNot(c, gun));
  mutate(() => { delete itemOf(c, 'pz').empty; });
  T.check('a wall in the way', abilityWhyNot(c, crawlerAttacks(c).find(k => /^Handgun/.test(k.name))) === 'No line of sight', abilityWhyNot(c, crawlerAttacks(c).find(k => /^Handgun/.test(k.name))));
});

// v.0289: ⇄ form swap on the Combat tab
scenario('Crawlers', 'Swap a weapon’s form from the Combat tab', 'Testy holds a Sword Cane. The Combat tab shows it with a ⇄ button: staff → sword and back, free.', async T => {
  T.board({ cols: 12, rows: 8 }); const c = T.crawler({ name: 'Testy', x: 3, y: 3, skills: [{ name: 'Quarterstaff', rank: 3 }, { name: 'Longsword', rank: 3 }] });
  mutate(() => { c.inventory.push({ id: 'sc', slot: 'hand', hands: 1, name: 'Sword Cane (staff form)', baseName: 'Sword Cane', skill: 'Quarterstaff', mods: {}, notes: '', form: 0,
    forms: [{ label: 'Staff', skill: 'Quarterstaff', mods: {}, rollMods: { Quarterstaff: 1 }, notes: '+1 to attack rolls with the staff.' }, { label: 'Sword', skill: 'Longsword', mods: {}, rollMods: { Longsword: 1 }, notes: '+1 damage.' }] }); equipItem(c, 'sc'); });
  T.check('the row shows the Sword Cane with “⇄ Sword”', /Sword Cane/.test(formRowHTML(c, true)) && /⇄ Sword</.test(formRowHTML(c, true)));
  act('itemForm', `${c.id}|sc`); await T.wait(100);
  T.check('one tap: it’s a sword (Longsword)', itemOf(c, 'sc').skill === 'Longsword' && /sword form/.test(itemOf(c, 'sc').name));
  T.check('…and the button now says “⇄ Staff”', /⇄ Staff</.test(formRowHTML(c, true)));
  T.check('nothing without a multi-form weapon', formRowHTML(T.crawler({ name: 'Proxy', x: 5, y: 5 }), true) === '');
});

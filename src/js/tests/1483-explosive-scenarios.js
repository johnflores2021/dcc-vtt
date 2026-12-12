/* ---------- v.0297: explosives ---------- */
const scnFrank = (o = {}) => { const t = T_crawlerLike({ name: 'Frank', x: 2, y: 5, str: 10, dex: 12, int: 8, ...o }); return t; };
function T_crawlerLike(o) { const t = tokenDefaults('crawler'); Object.assign(t, { scene: 'combat', ...o }); state.tokens.push(t); return t; }
const scnStick = t => { const it = normItem({ id: 'dyn' + uid(), name: 'Stick of Good Goblin Dynamite', slot: 'none', consumable: true, qty: 2, notes: '2d6 Bludgeoning, 5ft Blast radius +5ft Splash.' }); t.inventory.push(it); return it; };
scenario('Explosives', 'Dynamite is four values', 'Old Dynamite read from its notes: dice, blast, splash and type, and whether it’s a Goblin device.', async T => {
  T.board();
  const g = explosiveOf({ name: 'Stick of Good Goblin Dynamite', consumable: true, notes: '2d6 Bludgeoning, 5ft Blast radius +5ft Splash.' });
  const b = explosiveOf({ name: 'Stick of Basic Dynamite', consumable: true, notes: '1d6 Bludgeoning, 0ft Blast radius +5ft Splash.' });
  const c = explosiveOf(normItem({ name: 'Boomer', consumable: true, notes: '3d6 Fire damage, 10ft Splash, 5ft Blast radius. Can’t be upgraded; break it down with Bomb Surgeon.' }));
  T.check('Good Goblin: 2d6 Bludgeoning, 5 ft blast, 5 ft splash, Goblin', g && g.dice === 2 && g.die === 6 && g.blast === 5 && g.splash === 5 && g.goblin && g.type === 'Bludgeoning', JSON.stringify(g));
  T.check('Basic: 1d6, no blast, 5 ft splash', b && b.dice === 1 && b.blast === 0 && b.splash === 5 && !b.goblin, JSON.stringify(b));
  T.check('a crafted one keeps its values', c && c.dice === 3 && c.type === 'Fire' && c.blast === 5 && c.splash === 10, JSON.stringify(c));
  T.check('Explosive Material isn’t a bomb', !explosiveOf({ name: 'Explosive Material', notes: 'Volatile component', tags: ['volatile'] }));
});
scenario('Explosives', 'Throwing Dynamite at a spot', 'Frank lobs Good Goblin Dynamite between two Goblins: the one on the spot takes it all, the one in the splash takes half, and it’s loud.', async T => {
  T.board({ cols: 30 });
  const fr = T.crawler({ name: 'Frank', x: 2, y: 5, str: 10, dex: 12, int: 8 }), it = (() => { const i = normItem({ id: 'dyn1', name: 'Stick of Good Goblin Dynamite', slot: 'none', consumable: true, qty: 2, notes: '2d6 Bludgeoning, 5ft Blast radius +5ft Splash.' }); fr.inventory.push(i); return i; })();
  const a = T.mob({ name: 'Goblin A', x: 12, y: 5, hbSlots: 40, hb: 40, dr: 0 }), b = T.mob({ name: 'Goblin B', x: 14, y: 5, hbSlots: 40, hb: 40, dr: 0 }); T.show();
  T.roll(20, 20, 20, 20, 6, 6); let why = ''; mutate(() => { why = expThrow(fr, it.id, 12, 5); });
  T.check('the throw roll is open', why === '' && state.roll && /Throwing/.test(state.roll.label), why);
  mutate(() => revealRoll()); await scnSleep(2600); // the bang is heard when the animation gets there
  T.check('one stick used', num(it.qty) === 1, it.qty);
  T.check('Goblin A on the spot took full damage', a.hb < 40, a.hb);
  T.check('Goblin B in the splash took less', b.hb < 40 && (40 - b.hb) <= (40 - a.hb), `${a.hb} / ${b.hb}`);
  T.check('Frank, far away, is fine', fr.hb === fr.hbSlots || fr.hb == null || !fr.debuffs.length);
  T.check('the bang starts the fight (Mobs heard it)', state.log.some(l => /heard Frank's Stick of Good Goblin Dynamite going off/.test(l)), state.log.slice(-3).join(' | '));
});
scenario('Explosives', 'A dud and a miss', 'Untrained Frank fumbles the fuse (a dud: no roll, stick gone). Then a bad throw scatters off the aimed spot.', async T => {
  T.board({ cols: 30 });
  const fr = T.crawler({ name: 'Frank', x: 2, y: 5, str: 10, int: 8 }), it = normItem({ id: 'dyn2', name: 'Stick of Good Goblin Dynamite', slot: 'none', consumable: true, qty: 2, notes: '2d6 Bludgeoning, 5ft Blast radius +5ft Splash.' }); fr.inventory.push(it); T.show();
  T.roll(6, 6); mutate(() => expThrow(fr, it.id, 12, 5));
  T.check('a dud: no throw roll', !state.roll || state.roll.revealed !== false, state.roll && state.roll.label);
  T.check('the stick is gone anyway', num(it.qty) === 1); T.check('“DUD” banner', /DUD/.test((state.celebrate || {}).title || ''));
  T.roll(20, 20, 2, 2); mutate(() => expThrow(fr, it.id, 12, 5)); mutate(() => revealRoll()); await T.wait(300);
  T.check('it landed off the spot', state.boom && (state.boom.x !== 12 || state.boom.y !== 5), state.boom && `${state.boom.x},${state.boom.y}`);
});
scenario('Explosives', 'From the Hotlist it isn’t wasted', 'Using Dynamite from the Hotlist used to burn it for nothing; now it starts aiming and keeps the stick.', async T => {
  T.board();
  const fr = T.crawler({ name: 'Frank', x: 2, y: 5 }), it = normItem({ id: 'dyn3', name: 'Stick of Good Goblin Dynamite', slot: 'none', consumable: true, qty: 1, notes: '2d6 Bludgeoning, 5ft Blast radius +5ft Splash.' }); fr.inventory.push(it); fr.hotbar[0] = { type: 'item', ref: it.id }; T.show();
  let r; mutate(() => { r = useHotbar(fr, 0); }); await T.wait(50);
  T.check('still have it', num(it.qty) === 1 && fr.inventory.includes(it)); T.check('aiming started', !!expAim); expAimStop();
});
scenario('Explosives', 'Caught in a friend’s blast: Evade costs an Action', 'Frank’s Dynamite catches Alyssa in a fight’s Step 4. Nothing lands until she picks: Evade (1 Action, halves on a success) or take it. With no Action left she just takes it.', async T => {
  T.board({ cols: 30 });
  const fr = T.crawler({ name: 'Frank', x: 2, y: 5, str: 10, int: 8 }), al = T.crawler({ name: 'Alyssa', x: 12, y: 5, dex: 14, hbSlots: 40, hb: 40 }), bo = T.crawler({ name: 'Bob', x: 13, y: 5, hbSlots: 40, hb: 40 });
  const mk = id => { const i = normItem({ id, name: 'Stick of Good Goblin Dynamite', slot: 'none', consumable: true, qty: 1, notes: '2d6 Bludgeoning, 5ft Blast radius +5ft Splash.' }); fr.inventory.push(i); fr.hotbar[0] = { type: 'item', ref: id }; return i; };
  const g = T.mob({ name: 'Goblin', x: 20, y: 9 }); await T.fight(); state.combat.step = 3; fr.actions = 2; al.actions = 1; bo.actions = 0; T.show();
  const it = mk('dyn4'); T.roll(20, 20, 20, 20, 6, 6); mutate(() => expThrow(fr, it.id, 12, 5)); mutate(() => revealRoll()); await T.wait(200);
  (state.areaHolds || []).forEach(h => { h.at = 0; }); const held = areaMine(); // skip the wait for the animation
  T.check('Alyssa is asked (has an Action)', held.some(z => z.x.id === al.id) && al.hb === 40, held.map(z => tok(z.x.id).name).join(','));
  T.check('Bob, out of Actions, took it straight away', !held.some(z => z.x.id === bo.id) && bo.hb < 40, bo.hb);
  T.roll(20); mutate(() => areaChoose(held[0].h.id, al.id, 'evade'));
  T.check('her Evade spent the Action', al.actions === 0, al.actions);
  T.check('and halved it', 40 - al.hb <= 6 && al.hb < 40, al.hb);
  T.check('nothing left waiting', !areaMine().length);
});
scenario('Explosives', 'Throwing R10 picks the bounce', 'A miss at Throwing Rank 10 shows a compass instead of rolling the d8; picking east lands it east.', async T => {
  T.board({ cols: 30 });
  const fr = T.crawler({ name: 'Frank', x: 2, y: 5, str: 10, int: 8, skills: [{ name: 'Throwing', rank: 10 }, { name: 'Goblin Explosives', rank: 15 }] }), it = normItem({ id: 'dyn5', name: 'Stick of Good Goblin Dynamite', slot: 'none', consumable: true, qty: 1, notes: '2d6 Bludgeoning, 5ft Blast radius +5ft Splash.' }); fr.inventory.push(it); T.show();
  state.boom = null; T.roll(20, 5); mutate(() => expThrow(fr, it.id, 12, 5)); state.roll.total = 0; mutate(() => revealRoll()); await T.wait(150);
  const sc = state.expScatter;
  T.check('no blast yet: the compass is up', sc && !state.boom, JSON.stringify(sc));
  T.check('GM sees the compass card', !!document.querySelector('#gmAreaPop .bcGrid'));
  mutate(() => bouncePick(sc.id, 2)); await T.wait(100);
  T.check('it landed east of the spot', state.boom && state.boom.x > 12 && state.boom.y === 5, state.boom && `${state.boom.x},${state.boom.y}`);
});
scenario('Rounds & board', 'Hits stay hidden until the animation lands', 'A Goblin hits Testy in Resolve: the rules apply it at once, but every screen shows Testy’s old Health Bar and hides the log line until the Goblin’s attack lands.', async T => {
  T.board();
  const c = T.crawler({ name: 'Testy', x: 5, y: 5, hbSlots: 10, hb: 10, dex: 1 }), g = T.mob({ name: 'Goblin', x: 6, y: 5, attacks: [{ name: 'Claw', hit: 30, dmg: '3d6', type: 'Slashing', range: 5 }] });
  await T.fight(g); T.show(); state.fxOff = false; // animations on for this one
  mutate(() => nextStep()); mutate(() => nextStep()); await scnSleep(250); // Declare → React → Resolve: the Goblin's turn has started
  const hit = c.hb < 10, shown = withHolds(() => c.hb), line = state.log.find(l => /Testy takes/.test(l));
  T.check('the hit is real (rules applied)', hit, c.hb);
  T.check('screens still show the old Health Bar', shown === 10, shown);
  T.check('the log line is hidden for now', line && withHolds(() => !state.log.includes(line)), line);
  await scnSleep(3000);
  T.check('after the Goblin’s turn it shows', withHolds(() => c.hb) === c.hb && withHolds(() => state.log.includes(line)));
  state.fxOff = true;
});
scenario('Traps', 'A trap opens a roll card with its damage dice', 'Testy steps on a Cinder Rune: a roll card shows his Evade d20 and then the trap’s damage dice; his Health Bar waits for the count.', async T => {
  T.board({ cols: 16, rows: 8 });
  const tpl = OBJECT_TEMPLATES.find(o => o.name === 'Cinder Rune Trap');
  const c = T.crawler({ name: 'Testy', x: 1, y: 3, dex: 1, hbSlots: 30, hb: 30 }); let o; mutate(() => { o = placeObject(tpl, 7, 3); });
  T.roll(1, 1, 6, 6, 6, 6); scnDrag(c, 7, 3); await T.wait(300);
  const r = state.roll;
  T.check('a roll card for the trap', r && r.ctx && r.ctx.trap === o.id && r.revealed, r && r.label);
  T.check('with the Evade d20 and the damage dice', r && r.dice.length >= 1 && r.dmg && r.dmg.dice.length >= 1 && r.dmg.total > 0, r && JSON.stringify(r.dmg && { t: r.dmg.total, d: r.dmg.dice }));
  T.check('the hit is real', c.hb < 30, c.hb);
  T.check('but the screens still show the old Health Bar', withHolds(() => c.hb) === 30, withHolds(() => c.hb));
  T.check('the banner says it’s a trap, not how it went', /TRAP/.test(state.celebrate.title) && !state.celebrate.lines.some(l => /Critical|Fail|Success/.test(l)), state.celebrate.lines.join(' | '));
  closeRoll();
});

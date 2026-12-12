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
  mutate(() => revealRoll()); await T.wait(600);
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
scenario('Explosives', 'Allies caught in the blast Evade', 'Frank’s throw catches Alyssa: she rolls Evade against the throw and a success halves it.', async T => {
  T.board({ cols: 30 });
  const fr = T.crawler({ name: 'Frank', x: 2, y: 5, str: 10, int: 8 }), al = T.crawler({ name: 'Alyssa', x: 12, y: 5, dex: 14, hbSlots: 40, hb: 40 }), it = normItem({ id: 'dyn4', name: 'Stick of Good Goblin Dynamite', slot: 'none', consumable: true, qty: 1, notes: '2d6 Bludgeoning, 5ft Blast radius +5ft Splash.' }); fr.inventory.push(it); T.show();
  T.roll(20, 20, 20, 20); mutate(() => expThrow(fr, it.id, 12, 5)); T.roll(); mutate(() => revealRoll()); await T.wait(300);
  const L = state.log.filter(l => /Alyssa takes|Alyssa takes no/.test(l)).slice(-1)[0] || '';
  T.check('Alyssa rolled Evade', /Evade \d+ vs \d+/.test(L), L);
});

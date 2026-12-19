/* ---------- v.0291: scenarios for moves walked square by square ---------- */
// a GM drag, the way the board does it: drop, check the move, update the board
const scnDrag = (t, x, y) => { const start = { x: t.x, y: t.y }; t.x = x; t.y = y; const ok = moveRules(t, { id: t.id, start, moved: true }, false); commit(); return ok; };
const SCN_GAP = [[10, 0, 10, 2, 'wall'], [10, 3, 10, 12, 'wall']]; // a wall at x 10 with a gap in the top row
scenario('Seeing', 'Walking into a Mob’s view: spotted', 'Testy walks through a gap into a Goblin’s sight: he stops on the first square it can see him, “SPOTTED!”, and the fight starts with the Mobs first.', async T => {
  T.board({ cols: 40, walls: SCN_GAP });
  const cody = T.crawler({ name: 'Testy', x: 2, y: 8 }), m = T.mob({ name: 'Goblin', x: 25, y: 2 }); T.show();
  await T.say('Testy heads for the far end of the corridor…'); scnDrag(cody, 20, 2); await T.wait(1500);
  T.check('he stopped where the Goblin first saw him', cody.x === 10 && cody.y === 2, `${cody.x},${cody.y}`);
  T.check('the fight started at Round 1, Declare', state.combat.active && state.combat.round === 1 && state.combat.step === 0, `${state.combat.round}/${state.combat.step}`);
  T.check('the Goblin has its turn planned', T.mine(m).length > 0);
  T.check('“SPOTTED!” went up', /SPOTTED/.test((state.celebrate || {}).title || ''));
});
scenario('Seeing', 'Darkness keeps you unseen', 'In the dark without a light, Testy walks past the Goblin’s doorway without being spotted.', async T => {
  T.board({ cols: 40, walls: SCN_GAP, ambient: 'dark' });
  const cody = T.crawler({ name: 'Testy', x: 2, y: 8 }); T.mob({ name: 'Goblin', x: 25, y: 2 }); T.show();
  scnDrag(cody, 20, 2); await T.wait(600);
  T.check('in the dark, no fight', !state.combat.active); T.check('and he got all the way there', cody.x === 20);
});
scenario('Seeing', 'Spot rolls on the way past', 'Testy walks past a hidden Lurker’s alcove and ends out of its sight: he still gets his two Perception rolls, right away.', async T => {
  T.board({ cols: 40, walls: [...SCN_GAP, [25, 0, 25, 2, 'wall'], [25, 3, 25, 12, 'wall']] }); state.gmHidden = [];
  const cody = T.crawler({ name: 'Testy', x: 2, y: 8 }); T.mob({ name: 'Lurker', x: 17, y: 4, hidden: true, surpriseAdj: 40 }); T.show();
  scnDrag(cody, 30, 8); await T.wait(600);
  const n = (state.gmHidden || []).filter(h => h.cat === 'spot').length;
  T.check('two spot rolls, logged in 🙈 Hidden rolls', n === 2, n);
});
scenario('Rounds & board', 'Spotted mid-fight: the Mob joins', 'In his Act step Testy steps into an unaware Goblin’s view: it joins the fight but stays where it is until its own turn (no free scramble since v.0452), and Testy only pays for what he walked.', async T => {
  T.board({ cols: 40, walls: SCN_GAP });
  const cody = T.crawler({ name: 'Testy', x: 8, y: 6 }), br = T.mob({ name: 'Brute', x: 4, y: 10 }), g = T.mob({ name: 'Goblin', x: 30, y: 2 }); T.show();
  await T.fight(br); while (state.combat.step !== 3) await T.next(1);
  T.check('the Goblin starts out unaware', !!g.unaware);
  await T.say('Testy heads up through the gap…'); scnDrag(cody, 13, 2); await T.wait(1500);
  T.check('he stopped in the gap', cody.x === 10 && cody.y === 2, `${cody.x},${cody.y}`);
  T.check('the Goblin joined the fight', !g.unaware);
  await T.wait(1500); T.check('it stays put (no scramble)', g.x === 30 && g.y === 2, `${g.x},${g.y}`);
  T.check('one Move Action spent, one left', cody.actions === 1, cody.actions);
});
scenario('Traps', 'Traps follow the path you walked', 'A pit around a corner goes off when Testy walks over it; a pit in the next room doesn’t, even though a straight line would cross it.', async T => {
  const tpl = OBJECT_TEMPLATES.find(o => o.name === 'Spike Pit Trap');
  T.board({ cols: 12, rows: 10, walls: [[0, 2, 7, 2, 'wall'], [0, 3, 6, 3, 'wall'], [7, 2, 7, 9, 'wall'], [6, 3, 6, 9, 'wall']] });
  const cody = T.crawler({ name: 'Testy', x: 0, y: 2 }); let o; mutate(() => { o = placeObject(tpl, 6, 2); });
  scnDrag(cody, 6, 7); await T.wait(800);
  T.check('the pit around the corner went off', !o.trap.armed);
  T.board({ cols: 12, rows: 10, walls: [[1, 5, 12, 5, 'wall']] });
  const c2 = T.crawler({ name: 'Testy', x: 5, y: 3 }); let o2; mutate(() => { o2 = placeObject(tpl, 3, 5); });
  scnDrag(c2, 1, 7); await T.wait(800);
  T.check('the pit in the next room didn’t', !!o2.trap.armed);
});
scenario('Seeing', 'Sneaking isn’t invisible', 'Sneaking Testy walks into a Goblin’s sight: he rolls Stealth vs its Surprise. A good roll slips by; a bad one gets him spotted on the spot.', async T => {
  T.board({ cols: 40, walls: SCN_GAP }); state.gmHidden = [];
  const cody = T.crawler({ name: 'Testy', x: 2, y: 8, dex: 14, skills: [{ name: 'Stealth', rank: 5 }] }); T.mob({ name: 'Goblin', x: 30, y: 2 }); T.show(); cody.sneak = { rank: 5 };
  T.roll(20); scnDrag(cody, 20, 2); await T.wait(800);
  const h = (state.gmHidden || []).filter(x => x.cat === 'stealth');
  T.check('one Stealth roll when it first could see him', h.length === 1, h.length); T.check('a natural 20: still unnoticed, no fight', !!cody.sneak && !state.combat.active);
  T.roll(1); scnDrag(cody, 29, 2); await T.wait(1200);
  T.check('within 10 ft he rolls again, a 1: spotted', !cody.sneak && state.combat.active);
  T.check('he stopped where it noticed him, 10 ft away', cody.x === 28, cody.x);
});
scenario('Traps', 'Mobs get caught, but never set traps off', 'A Goblin walks over a fire rune and nothing happens. Then Testy steps on it, and the Goblin standing in the blast takes it too.', async T => {
  T.board({ cols: 16, rows: 8 });
  const tpl = OBJECT_TEMPLATES.find(o => o.name === 'Cinder Rune Trap');
  const cody = T.crawler({ name: 'Testy', x: 1, y: 3 }), g = T.mob({ name: 'Goblin', x: 9, y: 3, hbSlots: 30, hb: 30, hidden: true, surpriseAdj: 40 }); let o; mutate(() => { o = placeObject(tpl, 7, 3); });
  mutate(() => { g.x = 7; }); mutate(() => { g.x = 8; });
  T.check('the Goblin walked over it: nothing', !!o.trap.armed);
  const hb0 = g.hb; T.roll(10, 15); scnDrag(cody, 7, 3); await T.wait(1200);
  T.check('Testy set it off', !o.trap.armed); T.check('the Goblin next to it took damage', g.hb < hb0, `${hb0} → ${g.hb}`);
});
scenario('Seeing', 'Sneaking is a mode: no roll to start, every Mob that sees you checks', 'Testy starts sneaking in plain view of a Goblin (no roll for him to start). The Goblin rolls right away; then the Goblin walks around a corner and a second one gets its look.', async T => {
  T.board({ cols: 40, walls: SCN_GAP }); state.gmHidden = [];
  const cody = T.crawler({ name: 'Testy', x: 12, y: 2, dex: 14, skills: [{ name: 'Stealth', rank: 5 }] }), g = T.mob({ name: 'Goblin', x: 30, y: 2 }), h = T.mob({ name: 'Hobgoblin', x: 30, y: 9 }); T.show();
  // walls keep the Hobgoblin out of sight for now
  mutate(() => { state.walls.push([20, 4, 20, 12, 'wall']); });
  T.roll(20); let why = ''; mutate(() => { why = sneakStart(cody); });
  T.check('starting to sneak works in plain view', why === '' && !!cody.sneak, why);
  let s = (state.gmHidden || []).filter(x => x.cat === 'stealth');
  T.check('the Goblin that can see him rolled at once', s.length === 1 && /Goblin/.test(s[0].label), s.map(x => x.label).join(' | '));
  T.check('a natural 20: still sneaking, no fight', !!cody.sneak && !state.combat.active);
  T.roll(1); mutate(() => { state.walls = state.walls.filter(w => !(w[0] === 20 && w[2] === 20)); }); await T.wait(200);
  s = (state.gmHidden || []).filter(x => x.cat === 'stealth');
  T.check('the wall’s gone: the Hobgoblin gets its look', s.some(x => /Hobgoblin/.test(x.label)), s.map(x => x.label).join(' | '));
  T.check('a 1: spotted, the fight starts', !cody.sneak && state.combat.active);
});
scenario('Seeing', 'Sneaking in front of a Mob mid-fight', 'In Step 4, Testy tries to sneak while the Brute fighting him watches: it costs an Action and he rolls. A 1: “SNEAK FAILED”. A 20 on the next try: the Brute loses track of him.', async T => {
  T.board({ cols: 30 }); state.gmHidden = [];
  const cody = T.crawler({ name: 'Testy', x: 4, y: 5, dex: 14, skills: [{ name: 'Stealth', rank: 5 }] }), br = T.mob({ name: 'Brute', x: 9, y: 5 }); T.show();
  await T.fight(br); while (state.combat.step !== 3) await T.next(1);
  const ap = cody.actions; T.roll(1, 1); let why = ''; mutate(() => { why = sneakStart(cody); });
  T.check('the attempt went through', why === '', why); T.check('it cost 1 Action', cody.actions === ap - 1, `${ap} → ${cody.actions}`);
  T.check('a 1: not sneaking', !cody.sneak); T.check('“SNEAK FAILED” banner', /SNEAK FAILED/.test((state.celebrate || {}).title || ''), (state.celebrate || {}).title);
  T.roll(20, 20); mutate(() => { why = sneakStart(cody); });
  T.check('a 20: sneaking, and the Brute lost track of him', !!cody.sneak && (cody.sneak.lost || []).includes(br.id));
  T.check('out of Actions now', cody.actions === ap - 2, cody.actions);
  T.check('both tries rolled at Disadvantage (the Brute is fighting him)', (state.gmHidden || []).filter(x => x.cat === 'stealth').slice(-2).every(x => x.dis), (state.gmHidden || []).slice(-2).map(x => x.label).join(' | '));
});
scenario('Doors', 'Opening a door onto a Mob', 'Testy just opens the door (no peeking) and the Ogre right behind it sees him: the fight starts, Mobs first.', async T => {
  T.board({ walls: ONE_DOOR(8, 4) });
  const cody = T.crawler({ name: 'Testy', x: 7, y: 4 }); T.mob({ name: 'Ogre', x: 11, y: 4 }); T.show();
  mutate(() => doorAct(cody, doorW(), 'open')); await T.wait(300);
  T.check('the door is open', (doorW() || [])[4] === 'open'); T.check('the fight started', state.combat.active && state.combat.round === 1);
});
scenario('Seeing', 'Spotted: only Mobs that see you join', 'A Goblin spots Testy. A Rat around the corner can see the Goblin but not Testy: it stays unaware.', async T => {
  T.board({ cols: 40, walls: [[10, 0, 10, 2, 'wall'], [10, 3, 10, 12, 'wall'], [14, 3, 14, 8, 'wall']] });
  const cody = T.crawler({ name: 'Testy', x: 2, y: 8 }), g = T.mob({ name: 'Goblin', x: 22, y: 2 }), rat = T.mob({ name: 'Rat', x: 22, y: 6 }); T.show();
  T.check('the Rat can see the Goblin', losOK(rat, g));
  scnDrag(cody, 20, 2); await T.wait(600);
  T.check('the fight started', state.combat.active); T.check('the Goblin is in it', !g.unaware);
  T.check('the Rat, who can’t see Testy, isn’t', !!rat.unaware && !losOK(rat, cody), `${rat.unaware} ${losOK(rat, cody)} testy ${cody.x},${cody.y} rat ${rat.x},${rat.y} gob ${g.x},${g.y}`);
});
scenario('Rounds & board', 'Noise: a gunshot pulls in the next room', 'Mid-fight Testy fires his gun. A Goblin in the next room (no line of sight) hears it through the closed door and joins; a far one doesn’t.', async T => {
  T.board({ cols: 60, walls: ONE_DOOR(10, 4) });
  const cody = T.crawler({ name: 'Testy', x: 4, y: 4 }), br = T.mob({ name: 'Brute', x: 6, y: 4 }), g = T.mob({ name: 'Goblin', x: 16, y: 4 }), far = T.mob({ name: 'Far Goblin', x: 55, y: 4 }); T.show();
  await T.fight(br); T.check('the next-room Goblin starts unaware', !!g.unaware);
  mutate(() => makeNoise('loud', cody, cody, 'a gunshot'));
  T.check('the Goblin heard it and joined', !g.unaware); T.check('the far one didn’t', !!far.unaware);
});
scenario('Rounds & board', 'Noise: ordinary fighting draws a look', 'Melee near a closed door: the Goblin beyond hears it and moves toward the sound in the next Declare, still unaware.', async T => {
  T.board({ cols: 40, walls: ONE_DOOR(10, 4) });
  const cody = T.crawler({ name: 'Testy', x: 6, y: 4 }), br = T.mob({ name: 'Brute', x: 7, y: 4 }), g = T.mob({ name: 'Goblin', x: 12, y: 3 }); T.show();
  await T.fight(br);
  mutate(() => makeNoise('noise', cody, cody, 'fighting'));
  T.check('the Goblin is investigating', !!g.investigate && !!g.unaware);
  while (!(state.combat.step === 0 && state.combat.round === 2)) await T.next(1);
  const d = T.mine(g)[0];
  T.check('it plans a move toward the noise', !!(d && d.moveTo && d.investigate), JSON.stringify(d && d.moveTo));
  const gx = g.x, gy = g.y; await T.next(3);
  T.check('it walked toward the sound', Math.hypot(g.x - 6, g.y - 4) < Math.hypot(gx - 6, gy - 4), `${gx},${gy} → ${g.x},${g.y}`);
});

// v.0468 (GM request): a moved token walks the route it can take, not a straight line through walls
scenario('Rounds & board', 'A moved token walks around a wall', 'A wall stands between Testy and the square he’s moved to, with a gap at the bottom. He doesn’t glide through the wall: he walks down, through the gap and back up.', async T => {
  T.board({ cols: 16, rows: 10, walls: [[6, 0, 6, 7, 'wall']] });
  const cody = T.crawler({ name: 'Testy', x: 4, y: 2 }); T.show(); await T.wait(600);
  mutate(() => { cody.x = 8; cody.y = 2; }); renderBoard();
  const el = document.querySelector(`#tokens [data-id="${CSS.escape(cody.id)}"]`), a = el && el.getAnimations().find(x => x.effect && x.effect.getKeyframes().some(k => k.translate));
  const xs = a ? a.effect.getKeyframes().map(k => k.translate) : [];
  T.check('the token walks a route, not a slide', xs.length > 3, xs.length + ' squares');
  const c = state.map.cell, sq = xs.map(s => { const [dx = 0, dy = 0] = String(s).split(' ').map(parseFloat); return { x: 8 + Math.round(dx / c), y: 2 + Math.round(dy / c) }; });
  T.check('the route goes round the end of the wall', sq.some(q => q.y >= 7), sq.map(q => q.x + ',' + q.y).join(' '));
  T.check('it never crosses the wall above the gap', sq.every((q, i) => i === 0 || !((sq[i - 1].x < 6) !== (q.x < 6) && Math.max(sq[i - 1].y, q.y) < 7)));
  await T.wait(2000);
});

// v.0469 (GM request): straight moves walk square by square too
scenario('Rounds & board', 'A straight move walks too', 'Testy moves 5 squares in a straight line on an open floor. He walks it square by square like any other move.', async T => {
  T.board({ cols: 16, rows: 10 });
  const cody = T.crawler({ name: 'Testy', x: 2, y: 4 }); T.show(); await T.wait(600);
  mutate(() => { cody.x = 7; }); renderBoard();
  const el = document.querySelector(`#tokens [data-id="${CSS.escape(cody.id)}"]`), a = el && el.getAnimations().find(x => x.effect && x.effect.getKeyframes().some(k => k.translate));
  const n = a ? a.effect.getKeyframes().length : 0;
  T.check('the token walks each square', n === 6, n + ' steps');
  await T.wait(1200);
});

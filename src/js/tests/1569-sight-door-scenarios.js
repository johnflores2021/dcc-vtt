/* ---------- v.0437 (GM reports): sight through door joints, doors closing from the wrong side, 🛡 Block in the React banner ---------- */
scenario('Seeing', 'No peeking through a closed door’s joint', 'Testy stands at an angle to a closed door. Sight lines that pass exactly through the points where the door meets the wall used to slip through, lighting a diagonal line of squares on the far side. Now the whole far side stays hidden until the door opens.', async T => {
  T.board({ cols: 20, rows: 12, walls: ONE_DOOR(8, 4) }); const t = T.crawler({ name: 'Testy', x: 6, y: 2 }); mutate(() => { state.fog.on = true; state.fog.radius = 6; }); T.show();
  const far = () => [...litCells()].filter(k => +k.split(',')[0] >= 8);
  T.check('with the door shut, nothing past the wall is seen', far().length === 0, far().join(' '));
  mutate(() => { doorW()[4] = 'open'; }); T.show(); await T.wait(600);
  T.check('with the door open, Testy sees through it', far().length > 0, far().length + ' squares');
  T.board({ cols: 20, rows: 12, walls: [[0, 6, 20, 6, 'wall'], [4, 2, 4, 6, 'wall']] }); T.crawler({ name: 'Testy', x: 1, y: 3 }); T.show();
  T.check('a lone wall end can still be seen past (no joint there)', litCells().has(CK(5, 1)) || litCells().has(CK(5, 0)), 'around the end of a free-standing wall');
});
scenario('Doors', 'A door closes back the way it opened', 'Testy opens a door from the left, so it swings into the right-hand room. Proxy closes it from the right: it swings shut from the same side it opened to, and the open-door picture lies on that side too.', async T => {
  T.board({ cols: 20, rows: 12, walls: ONE_DOOR(8, 4) }); const a = T.crawler({ name: 'Testy', x: 7, y: 4 }), b = T.crawler({ name: 'Proxy', x: 8, y: 5 }); T.show();
  mutate(() => doorAct(a, doorW(), 'open')); await T.wait(1400);
  const sw = (dInfoPeek(doorW()) || {}).swing, ev1 = (state.doorfx || []).slice(-1)[0];
  T.check('opened from the left, it swings away from Testy', sw === 1 || sw === -1, 'swing ' + sw);
  mutate(() => doorAct(b, doorW(), 'close')); await T.wait(1200);
  const ev2 = (state.doorfx || []).slice(-1)[0];
  T.check('closing from the other side swings it back from the same side', ev2 && ev2.kind === 'close' && ev2.swing === sw && ev1.swing === sw, `${ev1 && ev1.swing} / ${ev2 && ev2.swing}`);
  mutate(() => doorAct(b, doorW(), 'open')); await T.wait(600);
  T.check('opened again from the right, it now swings the other way', (dInfoPeek(doorW()) || {}).swing === -sw);
});
scenario('Crawlers', '🛡 Block in the Incoming banner', 'Testy holds a shield and a Goblin swings at her. The deck’s Incoming banner offers 🛡 Block next to Evade and Pass; without a shield it doesn’t.', async T => {
  T.board({ cols: 14, rows: 10 }); const t = T.crawler({ name: 'Testy', x: 5, y: 5, actions: 3 }), g = T.mob({ name: 'Goblin', x: 6, y: 5 }); T.show();
  const sh = normItem({ id: 'sh1', name: 'Wooden Shield', shield: true, hands: 1, slot: 'hand' }); t.inventory.push(sh); t.equip = { ...(t.equip || {}), handL: 'sh1' };
  await T.fight(g); while (state.combat.step !== 1) await T.next(1);
  T.check('a Goblin attack is coming at Testy', incomingFor(t).length > 0);
  T.check('the banner offers 🛡 Block', /data-dkevb="block"/.test(dkEvpHTML(t)) && /data-dkevb="evade"/.test(dkEvpHTML(t)));
  t.equip.handL = null; T.check('no shield, no Block', !/data-dkevb="block"/.test(dkEvpHTML(t)));
});
/* ---------- v.0438 (GM reports) ---------- */
scenario('Crawlers', 'A swarm loses its creature when the hit lands, not before', 'Testy hits a swarm of 6 rats hard enough to kill one. The board keeps drawing all 6 (their squares and Health) while the d20 and the damage dice play, and one goes when the hit lands.', async T => {
  T.board({ cols: 16, rows: 10 }); state.fxOff = false;
  const c = T.crawler({ name: 'Testy', x: 4, y: 5, str: 18, skills: [{ name: 'Unarmed Combat', rank: 5 }] }), s = T.swarm({ name: 'Rats', x: 6, y: 5 }, 6); T.show(); await T.wait(600);
  const drawn = () => withHeld(() => ({ alive: swarmAlive(s), n: (s.cells || []).reduce((a, x) => a + x[2], 0) })); // what the board draws right now
  T.check('6 rats to start', drawn().n === 6, JSON.stringify(drawn()));
  const i = crawlerAttacks(c).findIndex(a => /unarmed/i.test(a.name)); T.roll(19); act('inspAttack', c.id, { dataset: { k: String(i), tgt: s.id } }); const r = state.roll; await T.wait(2600);
  if (r && !r.revealed) mutate(() => revealRoll()); await T.wait(200);
  if (r && !r.damageDone) mutate(() => rollCrawlerDamage()); await T.wait(200);
  T.check('the hit has been worked out (a rat is really gone)', s.hb < s.hbSlots, `hb ${s.hb}/${s.hbSlots}`);
  T.check('while the dice play, the board still draws 6 rats', !!dmgHolding() && drawn().n === 6 && drawn().alive === 6, JSON.stringify(drawn()));
  await T.wait(r && r.dmg ? dmgShowMs(r.dmg) + dmgImpactMs(r.dmg) + 800 : 1500);
  if (state.roll === r) mutate(() => closeRoll()); T.show(); await T.wait(300);
  T.check('once the hit has landed, the board draws 5', !dmgHolding() && drawn().alive === 5 && drawn().n === 5, JSON.stringify(drawn()));
});
/* ---------- v.0439 (GM request): a Mob's damage dice for the crawler it hits ---------- */
scenario('Crawlers', 'A Mob’s damage dice reach the crawler it hits', 'A Goblin stabs Testy, who Passes (no Evade). When the hit lands, the hit is recorded with the Goblin’s damage dice and what Testy took, for her deck’s 🎲 Rolls box. The Mob’s to-hit and DR stay with the GM.', async T => {
  T.board({ cols: 14, rows: 10 }); const c = T.crawler({ name: 'Testy', x: 4, y: 5, hbSlots: 20, hb: 20 }), g = T.mob({ name: 'Goblin', x: 5, y: 5, attacks: [{ name: 'Rusty Shiv', hit: 30, dmg: '2d6+1', type: 'Piercing', range: 5 }] }); T.show();
  await T.fight(g); while (state.combat.step !== 1) await T.next(1);
  mutate(() => { state.locked[c.id] = true; }); const n0 = (state.mobHits || []).length; await T.next(1);
  const h = (state.mobHits || []).slice(n0).find(x => x.cid === c.id);
  T.check('the hit was recorded for Testy', !!h, JSON.stringify(h));
  T.check('with the Goblin’s two d6 and its total', h && h.dice.length === 2 && h.dice.every(d => d.s === 6) && h.rolled === h.dice.reduce((a, d) => a + d.v, 0) + 1, h && JSON.stringify(h.dice));
  T.check('and what she took (no Evade: all of it)', h && h.took === h.rolled && h.tier === 'no Evade');
  const ps = playerState(); T.check('decks get it, without the Mob’s to-hit', (ps.mobHits || []).some(x => x.id === h.id) && !('hit' in (ps.mobHits || [])[0]));
});
/* ---------- v.0440 (GM report): crawlers moved their own pieces during combat Setup ---------- */
scenario('Rounds & board', 'No moving from the deck during Setup', 'The GM starts a fight: in Step 0 (Setup) Testy’s player tries to drag him from the deck and he stays put (the GM places everyone). Once Round 1 is on, in Act, he can walk.', async T => {
  T.board({ cols: 16, rows: 10 }); const c = T.crawler({ name: 'Testy', x: 2, y: 5 }), g = T.mob({ name: 'Goblin', x: 13, y: 5 }); T.show();
  mutate(() => { state.claims = state.claims || {}; state.claims[c.id] = { dev: 'scn' }; startCombat(false); });
  T.check('the fight is in Setup', state.combat.active && !!state.combat.setup);
  handleRequest({ kind: 'deckMove', crawlerId: c.id, dev: 'scn', x: 4, y: 5 }); await T.wait(200);
  T.check('Testy stays put in Setup', c.x === 2 && c.y === 5, `${c.x},${c.y}`);
  delete g.unaware; mutate(() => nextStep()); mobAiPlanAll(); while (state.combat.step !== 3) await T.next(1);
  handleRequest({ kind: 'deckMove', crawlerId: c.id, dev: 'scn', x: 2, y: 3 }); await T.wait(200);
  T.check('in Act he can move', c.y === 3, `${c.x},${c.y} step ${state.combat.step} setup ${state.combat.setup} note ${JSON.stringify((state.deckNotes || {})[c.id])} act ${c.actions}`);
});
/* ---------- v.0450 (GM request): raised and sunken floor shows ---------- */
scenario('Maps', 'Raised and sunken floor shows on the map', 'The GM paints a raised dais and a sunken pit with the Height brush: the board draws the dais brighter with a shadow down-right and a step face, and the pit darker with the rim’s shadow inside it. Flat again, the shading goes.', async T => {
  T.board({ cols: 14, rows: 10 }); T.show();
  mutate(() => { state.fog.elev = {}; for (let y = 3; y < 6; y++) for (let x = 2; x < 5; x++) state.fog.elev[CK(x, y)] = 1; for (let y = 3; y < 5; y++) for (let x = 8; x < 11; x++) state.fog.elev[CK(x, y)] = -1; }); await T.wait(300);
  const cv = document.getElementById('heightLayer'), px = (x, y) => { const m = state.map, c = m.cell; return cv.getContext('2d').getImageData(Math.round(m.offX + x * c), Math.round(m.offY + y * c), 1, 1).data; };
  T.check('the height layer is drawn', cv && cv.style.display !== 'none');
  T.check('a shadow falls just past the dais on the lower floor', px(5.1, 4.5)[3] > 0, String(px(5.1, 4.5)));
  T.check('the pit is darkened', px(9.5, 4.5)[3] > 0 && px(9.5, 4.5)[0] < 80, String(px(9.5, 4.5)));
  T.check('flat floor far away is untouched', px(12.5, 8.5)[3] === 0);
  mutate(() => { state.fog.elev = {}; }); await T.wait(200); T.check('flattened: the layer goes', document.getElementById('heightLayer').style.display === 'none');
});
/* ---------- v.0451 (GM reports) ---------- */
scenario('Doors', 'Peeking into a lit room from a dark hall', 'Testy stands in a dark hallway and peeks into a torch-lit room with a Goblin in it: he sees the Goblin, because the light that matters is over there. With the room dark too, he makes out nothing.', async T => {
  T.board({ cols: 20, rows: 12, walls: ONE_DOOR(8, 4) }); const c = T.crawler({ name: 'Testy', x: 7, y: 4 }), g = T.mob({ name: 'Goblin', x: 12, y: 4, unaware: true });
  mutate(() => { state.mode = 'combat'; state.fog.ambient = 'dark'; state.fog.darkPct = 100; state.lights = [{ id: 'L1', x: 12.5, y: 4.5, r: 3, color: '#ffb057', name: 'Torch' }]; }); T.show();
  T.check('Testy stands in the dark', lightOf(c) === 'dark'); T.check('the Goblin stands in light', lightOf(g) !== 'dark');
  mutate(() => doorAct(c, doorW(), 'peek')); await T.wait(300);
  T.check('he sees the Goblin through the gap', /sees Goblin/.test(state.log.slice(-6).join(' | ')), state.log.slice(-3).join(' | '));
  T.board({ cols: 20, rows: 12, walls: ONE_DOOR(8, 4) }); const c2 = T.crawler({ name: 'Testy', x: 7, y: 4 }); T.mob({ name: 'Goblin', x: 12, y: 4, unaware: true });
  mutate(() => { state.mode = 'combat'; state.fog.ambient = 'dark'; state.fog.darkPct = 100; state.lights = []; }); T.show(); mutate(() => doorAct(c2, doorW(), 'peek')); await T.wait(300);
  T.check('with the room dark, nothing (too dark)', /too dark/.test(state.log.slice(-6).join(' | ')), state.log.slice(-3).join(' | '));
});
scenario('Rounds & board', 'No moving from the deck in Clean Up', 'In Clean Up (the last step of a round) Testy’s player tries to walk him from the deck: he stays put. Moving is for Act.', async T => {
  T.board({ cols: 16, rows: 10 }); const c = T.crawler({ name: 'Testy', x: 2, y: 5 }), g = T.mob({ name: 'Goblin', x: 13, y: 5 }); T.show();
  mutate(() => { state.claims = state.claims || {}; state.claims[c.id] = { dev: 'scn' }; }); await T.fight(g);
  while (state.combat.step !== 4) await T.next(1);
  handleRequest({ kind: 'deckMove', crawlerId: c.id, dev: 'scn', x: 2, y: 3 }); await T.wait(200);
  T.check('Testy stays put in Clean Up', c.y === 5, `${c.x},${c.y}`);
});
/* ---------- v.0453 (GM ruling) ---------- */
scenario('Seeing', 'Sneaking in the dark next to a Mob in the fight', 'Testy fights a Goblin in total darkness and tries to sneak. The Goblin can’t see him, but it’s in the fight with him, so it’s still a roll and an Action. The fight’s Disadvantage and the dark’s Advantage cancel out: a plain d20.', async T => {
  T.board({ cols: 16, rows: 10 }); const c = T.crawler({ name: 'Testy', x: 5, y: 5, dex: 14, skills: [{ name: 'Stealth', rank: 3 }] }), g = T.mob({ name: 'Goblin', x: 6, y: 5 });
  mutate(() => { state.fog.ambient = 'dark'; state.fog.darkPct = 100; state.lights = []; }); T.show(); await T.fight(g);
  while (state.combat.step !== 3) await T.next(1);
  mutate(() => { delete g.unaware; c.actions = 2; }); T.check('the Goblin can’t see Testy in the dark', !mobSeesCrawler(g, c));
  const n0 = (state.gmHidden || []).length; mutate(() => sneakStart(c)); await T.wait(400);
  const hr = (state.gmHidden || []).slice(n0).find(h => /sneak in front/.test(h.label || '')) || {};
  T.check('it was a roll', !!hr.label, hr.label); T.check('one Action spent', c.actions === 1, c.actions);
  T.check('plain d20 (Disadvantage and Advantage cancel)', !hr.dis && /Advantage: it can.t see them in the dark/.test(hr.label || ''), hr.label);
  T.check('two Disadvantages beat one Advantage', combineModes(['dis', 'dis', 'adv']) === 'dis' && combineModes(['adv', 'dis']) === 'normal');
});
/* ---------- v.0454 (GM request) ---------- */
scenario('Crawlers', '🛡 Shield Block from the Skills bar in React', 'A Goblin swings at Testy, who holds a shield. In Step 2 (React) her player taps Shield Block on the deck’s 🛠 Skills bar: it is the real Interrupt (1 Action, a Block roll against the attack), not just a Check for the GM.', async T => {
  T.board({ cols: 14, rows: 10 }); const t = T.crawler({ name: 'Testy', x: 5, y: 5, actions: 3, skills: [{ name: 'Shield Block', rank: 1 }] }), g = T.mob({ name: 'Goblin', x: 6, y: 5 }); T.show();
  const sh = normItem({ id: 'sh1', name: 'Wooden Shield', shield: true, hands: 1, slot: 'hand' }); t.inventory.push(sh); t.equip = { ...(t.equip || {}), handL: 'sh1' };
  mutate(() => { state.claims = state.claims || {}; state.claims[t.id] = { dev: 'scn' }; });
  await T.fight(g); while (state.combat.step !== 1) await T.next(1);
  T.check('a Goblin attack is coming at Testy', incomingFor(t).length > 0);
  const a0 = t.actions; handleRequest({ kind: 'deckSkill', ref: 'Shield Block', crawlerId: t.id, dev: 'scn' }); await T.wait(300);
  T.check('one Action spent', t.actions === a0 - 1, `${a0} → ${t.actions}`);
  T.check('the Block is rolled against the attack', Object.keys(state.blocks || {}).some(k => k.endsWith(':' + t.id)));
});
/* ---------- v.0466 (GM ruling) ---------- */
scenario('Seeing', 'Attacking a Mob in the open starts a fight', 'Out of a fight, Testy clubs one of two Goblins in a lit room. The other Goblin sees it happen, so the fight starts (Mobs first). In a dark room with no darkvision, nobody sees, and nothing starts.', async T => {
  T.board({ cols: 16, rows: 10 }); const c = T.crawler({ name: 'Testy', x: 5, y: 5, str: 14, attacks: [{ name: 'Club', hit: 4, dmg: '1d6', type: 'Bludgeoning', range: 5 }] });
  const g1 = T.mob({ name: 'Goblin', x: 6, y: 5, unaware: true }), g2 = T.mob({ name: 'Goblin', x: 10, y: 5, unaware: true });
  mutate(() => { state.mode = 'combat'; state.fog.ambient = 'bright'; state.fog.darkPct = 0; state.lights = []; }); T.show();
  T.check('no fight yet', !state.combat.active);
  T.roll(15, 3); mutate(() => { state.sel.attacker = c.id; state.sel.target = g1.id; }); act('inspAttack', c.id, { dataset: { k: '0', tgt: g1.id } }); await T.wait(300);
  if (state.roll && !state.roll.revealed) mutate(() => revealRoll()); await T.wait(600);
  T.check('the other Goblin saw it: the fight is on', state.combat.active && !g2.unaware, state.log.slice(-2).join(' | '));
});
scenario('Seeing', 'A Mob that survives an attack fights back', 'In a pitch-dark room Testy swings at a lone Goblin and misses. Nobody else saw, but the Goblin itself knows it was attacked: the fight starts.', async T => {
  T.board({ cols: 16, rows: 10 }); const c = T.crawler({ name: 'Testy', x: 5, y: 5, attacks: [{ name: 'Club', hit: 0, dmg: '1d6', type: 'Bludgeoning', range: 5 }] });
  const g = T.mob({ name: 'Goblin', x: 6, y: 5, unaware: true, hp: 20, maxHp: 20 });
  mutate(() => { state.mode = 'combat'; state.fog.ambient = 'dark'; state.fog.darkPct = 100; state.lights = []; }); T.show();
  T.roll(2, 2); act('inspAttack', c.id, { dataset: { k: '0', tgt: g.id } }); await T.wait(300);
  if (state.roll && !state.roll.revealed) mutate(() => revealRoll()); await T.wait(600);
  T.check('the Goblin is in the fight', state.combat.active && !g.unaware, state.log.slice(-3).join(' | '));
});

/* ---------- v.0551 (GM report): the 3D board took a killed Mob away before the dice had rolled ---------- */
scenario('Crawlers', 'A Mob killed by a spell stays on the board until the spell reaches it', 'Testy\u2019s Magic Missile kills a Goblin outright. The Goblin keeps standing, on the 3D board too, while the damage dice count up and the lasers fly, and only then goes down.', async T => {
  T.board({ cols: 14, rows: 10 }); state.fxOff = false; const c = T.crawler({ name: 'Testy', x: 3, y: 5, int: 18, mp: 10, spells: [{ name: 'Magic Missile', rank: 5 }] }), g = T.mob({ name: 'Goblin', x: 8, y: 5, hbSlots: 1, hb: 1 }); T.show(); await T.wait(900);
  const stands = () => V25.on ? V25.toks.has(g.id) : !shownDead(g), i = crawlerAttacks(c).findIndex(a => /missile/i.test(a.name)); T.check('the Goblin stands there', stands());
  T.roll(19); act('inspAttack', c.id, { dataset: { k: String(i), tgt: g.id } }); const r = state.roll; await T.wait(2600); if (r && !r.revealed) mutate(() => revealRoll()); await T.wait(200); if (r && !r.damageDone) mutate(() => rollCrawlerDamage()); await T.wait(250);
  T.check('by the rules it is dead already', !!g.dead); T.check('but it still stands while the dice count up', !!dmgHolding() && stands()); if (!r || !r.dmg) return;
  const t0 = Date.now(); let left = null, held = true; while (Date.now() - t0 < 9000 && left == null) { const h = !!dmgHolding(); await T.wait(40); if (!stands()) { left = Date.now() - t0; held = h && !!dmgHolding(); } } T.check('it goes down once the lasers have landed, not before', left != null && !held && left > dmgImpactMs(r.dmg) + 800, left + ' ms later');
});

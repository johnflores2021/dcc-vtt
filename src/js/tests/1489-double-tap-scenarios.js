/* ---------- v.0302: Double Tap ---------- */
async function scnDtSetup(T, rank) {
  T.board({ cols: 20, rows: 10 });
  const c = T.crawler({ name: 'Testy', x: 3, y: 5, dex: 10, str: 10, skills: [{ name: 'Double Tap', rank }, { name: 'Unarmed Combat', rank: 5 }] });
  const g = T.mob({ name: 'Goblin', x: 4, y: 5, hbSlots: 60, hb: 60, dex: 1, dr: 0 }), g2 = T.mob({ name: 'Goblin 2', x: 4, y: 6, hbSlots: 60, hb: 60, dex: 1 });
  mutate(() => { startCombat(false); state.combat.setup = false; state.combat.round = 1; state.combat.step = 0; c.actions = 2; delete g.unaware; delete g2.unaware; });
  return { c, g, g2, k: String(crawlerAttacks(c).findIndex(a => /unarmed/i.test(a.name))) };
}
async function scnDtSwing(T, c, tgt, k, ...dice) {
  T.roll(...dice); act('inspAttack', c.id, { dataset: { k, tgt: tgt.id } }); const r = state.roll;
  if (r && !r.revealed) mutate(() => revealRoll()); await T.wait(50);
  if (r && SUCCESS_TIERS.includes(r.tier) && !r.damageDone) mutate(() => rollCrawlerDamage());
  if (state.roll === r) mutate(() => closeRoll()); return r;
}
scenario('Spells & Skills', 'Double Tap: declare it, then the 2nd shot becomes a Critical', 'Testy (Double Tap R10) declares in Step 1. 1st Attack has Advantage and hits, so the 2nd hit is upgraded to a Critical Hit. He can’t switch targets or Evade that round; it can’t be declared in Act.', async T => {
  const { c, g, g2, k } = await scnDtSetup(T, 10); T.show();
  let why = ''; mutate(() => { why = dtSet(c, true, false); });
  T.check('declared in Declare', why === '' && dtOn(c), why);
  T.check('the box shows on his deck’s Combat tab', /Double Tap · ON/.test(dtBoxHTML(c, false)));
  T.check('no Evading this round', /Double Tap/.test(debuffBlock(c, 'evade')));
  mutate(() => { state.combat.step = 3; });
  T.check('too late to call it off', /Too late/.test(dtSet(c, false, false)));
  const r1 = await scnDtSwing(T, c, g, k, 14, 14);
  T.check('1st Attack rolled with Advantage', r1 && r1.dice.length === 2 && /Advantage/.test(r1.modText), r1 && r1.modText);
  T.check('it hit', r1 && SUCCESS_TIERS.includes(r1.tier), r1 && r1.tier);
  const before = state.roll; T.roll(15); act('inspAttack', c.id, { dataset: { k, tgt: g2.id } });
  T.check('can’t switch to another target', state.roll === before || !state.roll || state.roll.ctx.targetId !== g2.id);
  if (state.roll && state.roll !== before) mutate(() => closeRoll());
  const r2 = await scnDtSwing(T, c, g, k, 12);
  T.check('2nd hit upgraded to a Critical Hit', r2 && r2.tier === 'Critical Hit' && r2.dtUpgraded, r2 && r2.tier);
  T.check('damage notes say so', r2 && r2.dmg && r2.dmg.notes.some(n => /Double Tap/.test(n)), r2 && r2.dmg && r2.dmg.notes.join(' | '));
  mutate(() => { state.combat.step = 0; state.combat.round = 2; newRoundState(); });
  T.check('wears off when the round ends', !dtOn(c));
  mutate(() => { state.combat.step = 3; }); T.check('can’t declare in Act', /start of the round/.test(dtSet(c, true, false)));
});
scenario('Spells & Skills', 'Double Tap R15: Critical 2nd shot deals ×3 dice', 'At Rank 15 the 2nd Attack has Advantage and a Critical 2nd shot rolls its base dice ×3.', async T => {
  const { c, g, k } = await scnDtSetup(T, 15);
  mutate(() => dtSet(c, true, false)); mutate(() => { state.combat.step = 3; });
  await scnDtSwing(T, c, g, k, 18, 18);
  const base = splitDmg(crawlerAttacks(c)[+k].dmg).dice, n = (String(base).match(/(\d*)d\d+/g) || []).reduce((x, m) => x + (parseInt(m) || 1), 0);
  const r2 = await scnDtSwing(T, c, g, k, 20, 20, 1, 1, 1, 1, 1, 1, 1, 1, 1);
  T.check('2nd Attack had Advantage', r2 && r2.dice.length === 2, r2 && r2.dice);
  T.check('base dice ×3', r2 && r2.dmg && r2.dmg.dice.filter(d => d.l === 'base').length === n * 3, r2 && r2.dmg && `${r2.dmg.dice.length} dice, base ${base}`);
});
scenario('Traps', 'Untrained crawlers still get the automatic trap check', 'Testy has no Detect Trap. Walking near a hidden pit he still gets one automatic roll, at Disadvantage, and it doesn’t mark any Skill.', async T => {
  T.board({ cols: 16, rows: 8 });
  const tpl = OBJECT_TEMPLATES.find(o => o.name === 'Cinder Rune Trap');
  const c = T.crawler({ name: 'Testy', x: 1, y: 3, int: 10 }); let o; mutate(() => { o = placeObject(tpl, 9, 3); o.trap.detected = false; o.hidden = true; });
  T.roll(20, 20); mutate(() => { c.x = 4; }); await T.wait(50);
  T.check('he rolled (one roll for this trap)', (o.trap.rolled || []).includes(c.id), JSON.stringify(o.trap.rolled));
  T.check('and spotted it on a natural 20', !!o.trap.detected);
  T.check('no Skill marked', !(c.skills || []).some(s => s.mark));
});
scenario('Rounds & board', '🤖 Auto turns itself off when every crawler is dead', 'Testy is dead with Auto on: Auto switches off instead of cycling rounds.', async T => {
  T.board(); const c = T.crawler({ name: 'Testy', x: 3, y: 5 }), g = T.mob({ name: 'Goblin', x: 6, y: 5 });
  await T.fight(g); mutate(() => { c.dead = true; state.autoPhases = true; }); SCN.autoOK = true;
  try { autoTick(); } finally { SCN.autoOK = false; }
  T.check('Auto is off', !state.autoPhases); T.check('and the log says why', state.log.some(l => /Auto is off/.test(l)));
});
scenario('Seeing', 'Stealth from the deck’s Skills tab starts sneaking', 'Testy taps Stealth on his Skills tab: he starts sneaking (not just a note to the GM); tapping it again stops.', async T => {
  T.board(); const c = T.crawler({ name: 'Testy', x: 1, y: 1, skills: [{ name: 'Stealth', rank: 3 }] }), g = T.mob({ name: 'Goblin', x: 15, y: 8 }); mutate(() => { state.walls = [[8, 0, 8, 12, 'wall']]; }); // the Goblin is behind a wall
  mutate(() => { state.claims = state.claims || {}; state.claims[c.id] = { dev: 'scn' }; });
  handleRequest({ kind: 'deckSkill', ref: 'Stealth', crawlerId: c.id, dev: 'scn' }); await T.wait(30);
  T.check('sneaking', !!c.sneak, JSON.stringify({ok: !!deckClaimOK({crawlerId: c.id, dev: 'scn'}), note: (state.deckNotes||{})[c.id], log: state.log.slice(-2)}));
  handleRequest({ kind: 'deckSkill', ref: 'Stealth', crawlerId: c.id, dev: 'scn' }); await T.wait(30);
  T.check('stopped', !c.sneak);
});
scenario('Seeing', 'The 🥷 Sneak hotkey shows even when no Mob is in sight', 'Testy’s deck gets no Mob tokens (the only Goblin is out of sight), but the Sneak icon is still on his Combat tab.', async T => {
  T.board(); const c = T.crawler({ name: 'Testy', x: 1, y: 1, skills: [{ name: 'Stealth', rank: 3 }] });
  T.check('the Sneak icon is there', /data-dksneak="1"/.test(hotkeysHTML(c)));
});
scenario('Seeing', 'Mobs that see one of their own attacked join in', 'Testy hits a Goblin. A second Goblin can’t see Testy (wall) but can see the first Goblin: it joins the fight against Testy.', async T => {
  T.board(); const c = T.crawler({ name: 'Testy', x: 2, y: 5 }), a = T.mob({ name: 'Goblin A', x: 3, y: 5 }), b = T.mob({ name: 'Goblin B', x: 3, y: 1 });
  mutate(() => { state.walls = [[3, 1, 3, 4, 'wall']]; startCombat(false); state.combat.setup = false; state.combat.round = 1; state.combat.step = 3; if (state.edit) state.edit.on = false; delete a.unaware; b.unaware = true; });
  T.check('Goblin B can’t see Testy', !losOK(b, c)); T.check('…but sees Goblin A', losOK(b, a)); T.check('B is unaware to start', !!b.unaware);
  mutate(() => witnessAttack(c, a));
  T.check('Goblin B joins', !b.unaware, JSON.stringify({ u: b.unaware })); T.check('with a grudge against Testy', b.aiGrudge === c.id);
});

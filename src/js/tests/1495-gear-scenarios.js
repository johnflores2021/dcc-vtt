/* ---------- v.0309: crawler gear ---------- */
scenario('Crawlers', 'Torch lights up the dark around the caster', 'Cody casts Torch on a dark map: an orb follows him, the squares around him are lit, and a Goblin can see him in the dark.', async T => {
  T.board(); mutate(() => { state.fog = state.fog || {}; state.fog.ambient = 'dark'; });
  const c = T.crawler({ name: 'Cody', x: 5, y: 5, int: 10, spells: [{ name: 'Torch', rank: 5 }] });
  const before = lightOf(c); mutate(() => { c.hotbar[0] = { type: 'spell', ref: 'Torch' }; useHotbar(c, 0); });
  T.check('he has the Torch orb', (c.buffs || []).some(b => b.torch));
  T.check('his square is lit now', lightOf(c) === 'bright', `${before} → ${lightOf(c)}`);
  T.check('20 ft out is still bright, 35 ft is dim', lightLevelAt(c.x + .5 + 4, c.y + .5) === 'bright' && lightLevelAt(c.x + .5 + 7, c.y + .5) === 'dim', `${lightLevelAt(c.x + 4.5, c.y + .5)} / ${lightLevelAt(c.x + 7.5, c.y + .5)}`);
});
scenario('Crawlers', 'Aiming: +Ranks with Disadvantage, +d4s on a hit', 'Donny (Aiming R5) aims a bow shot: his Ranks go on the roll, it’s rolled with Disadvantage, and the hit adds 2d4.', async T => {
  T.board({ cols: 20 }); const c = T.crawler({ name: 'Donny', x: 2, y: 5, dex: 12, skills: [{ name: 'Aiming', rank: 5 }, { name: 'Bow', rank: 3 }] }), g = T.mob({ name: 'Goblin', x: 8, y: 5, hbSlots: 60, hb: 60, dex: 1, dr: 0 });
  mutate(() => { c.inventory.push({ id: 'bw', name: 'Bow', slot: 'hand', skill: 'Bow', hands: 2, mods: {} }, { id: 'ar', name: 'Arrows', slot: 'none', qty: 20, consumable: true, mods: {} }); equipItem(c, 'bw'); startCombat(false); state.combat.setup = false; state.combat.round = 1; state.combat.step = 3; c.actions = 2; delete g.unaware; });
  const k = crawlerAttacks(c).findIndex(a => /bow/i.test(a.name)); T.check('the bow attack offers the aim choice', !!choiceFor(c, crawlerAttacks(c)[k]) && choiceFor(c, crawlerAttacks(c)[k]).id === 'aim');
  T.roll(15, 15, 3, 3, 4, 4); act('inspAttack', c.id, { dataset: { k: String(k), tgt: g.id, choice: 'aim' } }); const r = state.roll;
  T.check('rolled with Disadvantage and +5', r && r.dice.length === 2 && /Aiming R5/.test(r.modText), r && r.modText);
  if (r && !r.revealed) mutate(() => revealRoll()); if (r && !r.damageDone && SUCCESS_TIERS.includes(r.tier)) mutate(() => rollCrawlerDamage());
  T.check('the hit adds 2 aiming d4s', r && r.dmg && r.dmg.dice.filter(d => d.l === 'aim').length === 2, r && r.dmg && JSON.stringify(r.dmg.dice));
  mutate(() => closeRoll());
});
scenario('Crawlers', 'Bomb Tech gloves: half damage from your own blast', 'Donny wears the Gloves of the Bomb Tech and his Dynamite goes off in his hand: he takes half.', async T => {
  T.board(); const c = T.crawler({ name: 'Donny', x: 5, y: 5, hbSlots: 40, hb: 40, dr: 0 });
  mutate(() => { c.inventory.push({ id: 'gl', name: 'Gloves of the Bomb Tech', slot: 'gloves', mods: {}, notes: 'Takes only half damage from his own explosives (GM applies).' }); equipItem(c, 'gl'); });
  T.roll(6, 6); mutate(() => expBoom(c, { x: 5, y: 5 }, { dice: 2, die: 6, type: 'Bludgeoning', blast: 5, splash: 5 }, 14, 'Dynamite'));
  (state.holds || []).length; (state.areaHolds || []).forEach(h => { h.at = 0; }); const held = areaMine(c.id); if (held.length) mutate(() => areaChoose(held[0].h.id, c.id, 'take'));
  T.check('took half of 12', c.hb >= 40 - Math.ceil(6 / slotValue(c)) && c.hb < 40, c.hb);
});
scenario('Seeing', 'Hide In Shadows: unseen until he moves', 'David hides in a dark corner next to a Goblin and beats its Surprise: the Goblin can’t see him. He steps out and he’s seen again.', async T => {
  T.board(); mutate(() => { state.fog = state.fog || {}; state.fog.ambient = 'dark'; });
  const c = T.crawler({ name: 'David', x: 3, y: 3, dex: 14, skills: [{ name: 'Hide In Shadows', rank: 3 }] }), g = T.mob({ name: 'Goblin', x: 5, y: 3, surpriseAdj: -20, notes: 'darkvision' });
  T.roll(18); let why; mutate(() => { why = hideStart(c); });
  T.check('hidden', why === '' && c.sneak && c.sneak.hide, why);
  T.check('the Goblin can’t see him', !mobSeesCrawler(g, c));
  mutate(() => { c.x = 4; }); T.check('moving gives him away', !c.sneak);
});
scenario('Spells & Skills', 'A Rootfoot scroll is an attack that Holds', 'Frank’s Scroll of Rootfoot shows up as an attack; casting it at a Goblin uses the scroll, and the hit leaves the Goblin Held for 3 rounds.', async T => {
  T.board({ cols: 20 }); const c = T.crawler({ name: 'Frank', x: 2, y: 5, int: 10 }), g = T.mob({ name: 'Goblin', x: 6, y: 5, dex: 1, sizeClass: 3 });
  mutate(() => { c.inventory.push({ id: 'rs', name: 'Scroll of Rootfoot (Rank 5)', slot: 'none', qty: 1, consumable: true, mods: {}, notes: 'Casts Rootfoot at Rank 5 once.' }); startCombat(false); state.combat.setup = false; state.combat.round = 1; state.combat.step = 3; c.actions = 2; delete g.unaware; });
  const k = crawlerAttacks(c).findIndex(a => /Rootfoot \(Scroll\)/.test(a.name)); T.check('the scroll is on his attacks', k >= 0, crawlerAttacks(c).map(a => a.name).join(', '));
  T.roll(18); act('inspAttack', c.id, { dataset: { k: String(k), tgt: g.id } }); const r = state.roll;
  T.check('the scroll is used up', !c.inventory.some(i => i.id === 'rs'));
  if (r && !r.revealed) mutate(() => revealRoll()); if (r && !r.damageDone && SUCCESS_TIERS.includes(r.tier)) mutate(() => rollCrawlerDamage());
  const h = (g.debuffs || []).find(d => d.name === 'Held'); T.check('Held for 3 rounds', h && h.rounds === 3, JSON.stringify(g.debuffs));
  mutate(() => closeRoll());
});
scenario('Spells & Skills', 'Puddle Jumper takes the party with you', 'Donny’s eye patch casts Puddle Jumper; he picks a spot and brings Frank: both land there.', async T => {
  T.board({ cols: 20 }); const d = T.crawler({ name: 'Donny', x: 2, y: 2 }), f = T.crawler({ name: 'Frank', x: 3, y: 2 });
  mutate(() => castFree(d, 'Puddle Jumper', 5, null, 'Tactical Eye Patch'));
  T.check('the jump is waiting for a spot', !!state.pjump);
  let why; mutate(() => { why = pjResolve(state.pjump.id, 12, 6, [f.id]); });
  T.check('Donny is there', why === '' && Math.abs(d.x - 12) <= 1 && Math.abs(d.y - 6) <= 1, `${d.x},${d.y}`);
  T.check('Frank came along', Math.abs(f.x - 12) <= 2 && Math.abs(f.y - 6) <= 2, `${f.x},${f.y}`);
});
scenario('Crawlers', 'Cloak of the Freeman: Misty Step and +2d6 on the next roll', 'Donny uses the cloak: he steps next to Frank, and his next roll gets the 2d6.', async T => {
  T.board({ cols: 20 }); const d = T.crawler({ name: 'Donny', x: 2, y: 2, dex: 10 }), f = T.crawler({ name: 'Frank', x: 12, y: 6 });
  T.roll(4, 5); mutate(() => applyFx(d, [{ k: 'note', text: 'Misty Step to a party member (move the token next to them) and add 2d6 to a roll', dice: '2d6' }], 'Enchanted Cloak of the Freeman', d));
  const v = d.freeman ? d.freeman.v : 0; T.check('the step is waiting, with the 2d6 banked', !!state.mstep && v >= 2 && v <= 12, JSON.stringify(d.freeman));
  mutate(() => msResolve(state.mstep.id, f.id)); T.check('next to Frank', Math.max(Math.abs(d.x - f.x), Math.abs(d.y - f.y)) <= 1, `${d.x},${d.y}`);
  T.roll(10); mutate(() => startRoll({ crawlerId: d.id, label: 'Perception', kind: 'check', dc: 10, mod: 0 }));
  T.check('the 2d6 goes on the roll', state.roll && state.roll.total === 10 + v && new RegExp(`Freeman \\+${v}`).test(state.roll.modText), state.roll && `${state.roll.total} ${state.roll.modText}`);
  T.check('and only once', !d.freeman);
  mutate(() => closeRoll());
});
scenario('Crawlers', 'Improvised Explosive Device: no table, faster, d10s', 'Donny (IED R10) crafts a bomb with Improvised Explosive Device: it needs no Sapper’s Table, takes half the time, and deals d10s.', async T => {
  T.board(); const d = T.crawler({ name: 'Donny', x: 2, y: 2, int: 10, skills: [{ name: 'Improvised Explosive Device', rank: 10 }] });
  const p = { kind: 'explosive', name: 'Pipe Bomb', dice: 2, splash: 1, blast: 1, dmgType: 'Fire', eskill: 'Improvised Explosive Device' };
  T.check('no table needed', tableType(d, p) === null);
  T.check('half the time', craftCalc(d, p).hours === expBonus(p) / 2, JSON.stringify(craftCalc(d, p)));
  T.check('d10s', /2d10 Fire/.test(craftLabel(d, p)), craftLabel(d, p));
});
scenario('Crawlers', 'The Torch orb unlocks, moves and docks again', 'Cody (Torch R5) sends the orb 20 ft away: the light comes from there. Too far is refused. Docking brings it back onto him.', async T => {
  T.board({ cols: 24 }); mutate(() => { state.fog = state.fog || {}; state.fog.ambient = 'dark'; });
  const c = T.crawler({ name: 'Cody', x: 3, y: 5, spells: [{ name: 'Torch', rank: 5 }] }); mutate(() => { c.hotbar[0] = { type: 'spell', ref: 'Torch' }; useHotbar(c, 0); });
  let why; mutate(() => { why = orbSet(c, 7, 5); });
  T.check('sent 20 ft east', why === '' && torchBuff(c).orb, why);
  T.check('the light is over there now', lightLevelAt(14.5, 5.5) === 'dim' && lightLevelAt(3.5 - 6, 5.5) !== 'bright', `${lightLevelAt(14.5, 5.5)}`);
  T.check('too far is refused', /only goes 20 ft/.test(orbSet(c, 9, 5)));
  mutate(() => orbSet(c, null)); T.check('docked again', !torchBuff(c).orb);
});
scenario('Crawlers', 'Loot box scrolls carry a random Spell and Rank', 'Spell Scrolls from boxes become "Scroll of <Spell> (Rank N)": better boxes and deeper Floors give higher Ranks and bigger Spells.', async T => {
  T.board(); const lows = [], highs = [];
  for (let i = 0; i < 40; i++) { lows.push(randomScroll('bronze', 1)); highs.push(randomScroll('legendary', 9)); }
  const rk = s => s.use.rank, mana = s => scrollMana(spellDef(s.use.spell));
  T.check('named for the Spell and Rank', lows.every(s => /^Scroll of .+ \(Rank \d+\)$/.test(s.name) && spellDef(s.use.spell)), lows[0].name);
  T.check('Bronze on Floor 1: Rank 1–3, Mana ≤ 4', lows.every(s => rk(s) >= 1 && rk(s) <= 3 && mana(s) <= 4), lows.map(s => `${s.use.spell} R${rk(s)}`).slice(0, 5).join(', '));
  T.check('Legendary on Floor 9: Rank 12–14', highs.every(s => rk(s) >= 12 && rk(s) <= 14), highs.map(rk).slice(0, 8).join(','));
  let box; for (let i = 0; i < 60 && !(box && box.items.some(x => /^Scroll of/.test(x.name))); i++) box = rollLootBox('silver', null);
  T.check('a box roll gives a named scroll, never a plain "Spell Scroll"', box.items.some(x => /^Scroll of/.test(x.name)) && !box.items.some(x => /^Spell Scroll/i.test(x.name)), box.items.map(x => x.name).join(', '));
});
scenario('Crawlers', 'Heavy payload arrows and Payload Rigging', 'A rigged arrow is fired with Disadvantage, but not from a bow with Payload Rigging. Donny rigs a stick of dynamite to an arrow; it blows up around the Goblin it hits.', async T => {
  T.board({ cols: 20 }); const c = T.crawler({ name: 'Donny', x: 2, y: 5, dex: 12, skills: [{ name: 'Bow', rank: 3 }] }), g = T.mob({ name: 'Goblin', x: 9, y: 5, hbSlots: 60, hb: 60, dex: 1, dr: 0 }), g2 = T.mob({ name: 'Goblin 2', x: 10, y: 5, hbSlots: 60, hb: 60, dex: 1, dr: 0 });
  mutate(() => { c.inventory.push({ id: 'pb', name: 'Plain Bow', slot: 'hand', skill: 'Bow', hands: 2, mods: {} }, { id: 'ar', name: 'Arrows', slot: 'none', qty: 5, mods: {} },
    normItem({ id: 'dy', name: 'Stick of Good Goblin Dynamite', slot: 'none', consumable: true, qty: 1, notes: '2d6 Bludgeoning, 5ft Blast radius +5ft Splash.' })); equipItem(c, 'pb'); });
  mutate(() => { c.junk = 3; }); let why; T.roll(20); mutate(() => { why = rigArrow(c, 'dy'); }); if (state.roll && !state.roll.revealed) mutate(() => revealRoll()); mutate(() => closeRoll());
  T.check('the rig used 2 Misc. Junk (explosive)', c.junk === 1, c.junk);
  const ra = c.inventory.find(i => /^Rigged Arrow/.test(i.name));
  T.check('rigged: 1 arrow and the dynamite used', why === '' && ra && c.inventory.find(i => i.id === 'ar').qty === 4 && !c.inventory.some(i => i.id === 'dy'), why);
  mutate(() => { startCombat(false); state.combat.setup = false; state.combat.round = 1; state.combat.step = 3; c.actions = 2; delete g.unaware; delete g2.unaware; c.nocked = ra.id; });
  const k = String(crawlerAttacks(c).findIndex(a => /bow/i.test(a.name)));
  T.roll(18, 18, 6, 6, 6, 6); act('inspAttack', c.id, { dataset: { k, tgt: g.id, choice: 'std' } }); const r = state.roll;
  T.check('plain bow: Disadvantage', r && r.dice.length === 2 && /Heavy payload/.test(r.modText), r && r.modText);
  if (r && !r.revealed) mutate(() => revealRoll()); if (r && !r.damageDone && SUCCESS_TIERS.includes(r.tier)) mutate(() => rollCrawlerDamage()); await T.wait(50);
  T.check('it blew up: the Goblin next to it is hit too', g2.hb < 60, `${g.hb} / ${g2.hb}`);
  mutate(() => closeRoll());
  mutate(() => { const b = c.inventory.find(i => i.id === 'pb'); b.notes = 'Modifier — Payload Rigging: can fire modified arrows rigged with explosives, or any object, without taking any negative modifiers.'; c.inventory.push({ id: 'h2', name: 'Rigged Arrow: Mace', slot: 'none', qty: 1, mods: {}, ammo: { kind: 'Bow', heavy: true, payload: 'Mace' }, power: { fx: [{ k: 'nock' }], max: 0, per: 'unlimited', left: 0 } }); c.nocked = 'h2'; c.actions = 2; });
  T.roll(12); act('inspAttack', c.id, { dataset: { k, tgt: g.id, choice: 'std' } }); const r2 = state.roll;
  T.check('Payload Rigging: no Disadvantage', r2 && r2.dice.length === 1 && /Payload Rigging/.test(r2.modText), r2 && r2.modText);
  mutate(() => closeRoll());
});
scenario('Crawlers', 'Rigging can fail: the arrow snaps', 'Donny tries to strap a mace to an arrow and fails his Fabricate roll: the arrow breaks, the mace is kept, the Junk is spent. With no Junk he can’t try.', async T => {
  T.board(); const c = T.crawler({ name: 'Donny', x: 2, y: 5, int: 10 });
  mutate(() => { c.inventory.push({ id: 'pb', name: 'Plain Bow', slot: 'hand', skill: 'Bow', hands: 2, mods: {} }, { id: 'ar', name: 'Arrows', slot: 'none', qty: 3, mods: {} }, { id: 'mc', name: 'Mace', slot: 'none', qty: 1, mods: {} }); c.junk = 1; });
  T.roll(2); let why; mutate(() => { why = rigArrow(c, 'mc'); });
  T.check('a Fabricate roll opens', why === '' && state.roll && /Fabricate/.test(state.roll.label), why);
  mutate(() => revealRoll()); mutate(() => closeRoll());
  T.check('arrow snapped, mace kept, Junk spent', c.inventory.find(i => i.id === 'ar').qty === 2 && c.inventory.some(i => i.id === 'mc') && c.junk === 0, `${c.inventory.find(i => i.id === 'ar').qty} / ${c.junk}`);
  T.check('no Junk: no attempt', /needs 1 Misc. Junk/.test(rigArrow(c, 'mc')));
});
scenario('Crawlers', '🎒 Items on the deck (no more packs)', 'Donny has Dynamite, a special arrow and a potion on his Hotlist: the deck’s 🎒 Items row shows them with Throw, Nock and Use. Nocking the Hotlist arrow is free; one from the bag costs 1 Action. An old Bomb Belt’s contents move onto the Hotlist.', async T => {
  T.board({ cols: 20 }); const c = T.crawler({ name: 'Donny', x: 2, y: 5, str: 10 }), g = T.mob({ name: 'Goblin', x: 9, y: 5 });
  const nk = () => ({ fx: [{ k: 'nock' }], max: 0, per: 'unlimited', left: 0 });
  mutate(() => { c.inventory.push(normItem({ id: 'dy', name: 'Stick of Good Goblin Dynamite', slot: 'none', consumable: true, qty: 2, notes: '2d6 Bludgeoning, 5ft Blast radius +5ft Splash.' }),
    { id: 'wz', name: 'Arrow of Woozy', slot: 'none', qty: 1, mods: {}, ammo: { kind: 'Bow', debuffs: ['Queasy'] }, power: nk() },
    { id: 'w4', name: 'Arrow of Extra', slot: 'none', qty: 1, mods: {}, ammo: { kind: 'Bow' }, power: nk() },
    normItem({ id: 'hp', name: 'Healing Potion', slot: 'none', consumable: true, qty: 2 }));
    c.hotbar = [{ type: 'item', ref: 'wz' }, { type: 'item', ref: 'hp' }, null, null, null, null, null, null, null, null];
    c.packs = { belt: ['dy', null, null, null], quiver: [null, null, null] }; });
  T.check('the old Bomb Belt’s Dynamite moved onto the Hotlist', !c.packs && c.hotbar.some(h => h && h.ref === 'dy'));
  const h = itemsBarHTML(c);
  T.check('the Items row shows all three', ['Woozy', 'Dynamite', 'Healing Potion'].every(n => h.includes(n)));
  T.check('with Throw, Nock and Use', /data-exthrow="dy"/.test(h) && />Nock</.test(h) && />Use</.test(h));
  mutate(() => { startCombat(false); state.combat.setup = false; state.combat.round = 1; state.combat.step = 3; c.actions = 2; delete g.unaware; });
  T.check('Dynamite on the Hotlist: a 1 Action throw', expOnHot(c, itemOf(c, 'dy')));
  mutate(() => { usePower(c, itemOf(c, 'wz')); }); T.check('nocking the Hotlist arrow is free', c.nocked === 'wz' && c.actions === 2, `${c.nocked} ${c.actions}`);
  mutate(() => { c.nocked = null; usePower(c, itemOf(c, 'w4')); }); T.check('nocking from the bag is 1 Action', c.nocked === 'w4' && c.actions === 1, `${c.nocked} ${c.actions}`);
});
/* ---------- v.0459 (GM report / ruling) ---------- */
scenario('Crawlers', 'Hotlist: no armour, no dead slots', 'Testy can’t put his helmet on the Hotlist (worn gear stays off; the Spells or Skills it grants can go on). A Hotlist slot whose item is gone (here, the torches were traded away) empties itself instead of sitting there as “(gone)”.', async T => {
  T.board({ cols: 12 }); const c = T.crawler({ name: 'Testy', x: 2, y: 5 }); T.show();
  mutate(() => { c.inventory.push(normItem({ id: 'hm', name: 'Baseball Helmet', slot: 'head', mods: {} }), normItem({ id: 'tc', name: 'Torches', slot: 'none', consumable: true, qty: 3 }));
    c.hotbar = [null, null, null, null, null, null, null, null, null, null]; });
  T.check('the helmet isn’t offered', !Object.values(hotOptions(c)).some(v => Array.isArray(v) && v.some(i => i && i.id === 'hm')));
  mutate(() => placeOnHotbar(c, 0, 'item', 'hm')); T.check('and can’t be placed', !c.hotbar[0]);
  mutate(() => placeOnHotbar(c, 1, 'item', 'tc')); T.check('the torches can', !!c.hotbar[1]);
  mutate(() => { c.inventory = c.inventory.filter(i => i.id !== 'tc'); }); await T.wait(100);
  T.check('their slot empties once they’re gone', !c.hotbar[1], JSON.stringify(c.hotbar[1]));
});
scenario('Crawlers', 'A lit torch lights the dark', 'Testy stands in a pitch-dark room. He lights one of his Torches: his square and the floor around him are bright by the rules (Mobs can see him now), and the map shows the light.', async T => {
  T.board({ cols: 16, rows: 10 }); const c = T.crawler({ name: 'Testy', x: 6, y: 5 });
  mutate(() => { state.mode = 'combat'; state.fog.ambient = 'dark'; state.fog.darkPct = 100; state.lights = []; c.inventory.push(normItem({ id: 'tc', name: 'Torches', slot: 'none', consumable: true, qty: 3, use: { kind: 'fx', fx: [{ k: 'light', ft: 20, hours: 1 }] } }));
    c.hotbar = [{ type: 'item', ref: 'tc' }, null, null, null, null, null, null, null, null, null]; }); T.show();
  T.check('dark before', lightOf(c) === 'dark');
  mutate(() => useHotbar(c, 0)); await T.wait(200);
  T.check('his square is bright', lightOf(c) === 'bright', lightOf(c));
  T.check('20 ft away is still lit (dim)', lightLevelAt(c.x + .5 + 6, c.y + .5) !== 'dark', lightLevelAt(c.x + .5 + 6, c.y + .5));
  const G = lightGrid(); T.check('the light picture has it too', G.lv[c.y * G.cols + c.x] === 2);
  T.check('one torch used', num(itemOf(c, 'tc').qty) === 2);
});
scenario('Crawlers', 'Dragging keeps the token and its light in place until the drop', 'Testy carries a lit torch. While his player drags him, a faded marker follows the pointer; Testy and his light stay on his square. Only the drop moves them.', async T => {
  T.board({ cols: 16, rows: 10 }); const c = T.crawler({ name: 'Testy', x: 3, y: 5 });
  mutate(() => { state.mode = 'combat'; state.fog.ambient = 'dark'; state.fog.darkPct = 100; state.lights = []; c.buffs = [{ name: 'Torches', mods: {}, light: 20 }]; }); T.show();
  drag = { id: c.id, dx: 0, dy: 0, moved: true, start: { x: 3, y: 5 } }; c.x = 10; c.y = 5; renderBoard();
  T.check('mid-drag the light is still on the start square', carriedLights()[0].x === 3.5, carriedLights()[0].x);
  T.check('the start square is still bright', lightLevelAt(3.5, 5.5) === 'bright');
  T.check('a marker follows the pointer', !!document.querySelector('#tokens .dragMarker'));
  drag = null; mutate(() => {}); renderBoard();
  T.check('after the drop the light moved with him', carriedLights()[0].x === 10.5 && lightLevelAt(10.5, 5.5) === 'bright');
  T.check('no marker left', !document.querySelector('#tokens .dragMarker'));
});
/* v.0569: carrying an explosive used to crash the deck's Combat tab */
scenario('Crawlers', 'Explosives on the Hotlist show on the action bar', 'Testy puts four kinds of explosive on his Hotlist. Each gets its own icon and the action bar still opens.', async T => {
  T.board({ cols: 12, rows: 8 }); const c = T.crawler({ name: 'Testy', x: 5, y: 4 });
  mutate(() => { for (const n of ['Goblin Dynamite', 'Molotov Cocktail', 'Pipe Bomb', 'Hand Grenade']) { const i = normItem({ id: uid(), name: n, slot: 'none', consumable: true, qty: 1, notes: '1d6 Fire, Blast 5 ft.' }); c.inventory.push(i); c.hotbar[c.hotbar.findIndex(x => !x)] = { type: 'item', ref: i.id }; } }); T.show();
  const icons = ['Goblin Dynamite', 'Molotov Cocktail', 'Pipe Bomb', 'Hand Grenade'].map(n => explosiveIconSlug({ name: n })).join(); T.check('stick, bottle, can and round icons', icons === 'explosive-stick,explosive-molotov,explosive-can,explosive-round', icons);
  let err = ''; try { hotkeysHTML(c); deckHTML(); deckHotEditHTML(c); } catch (e) { err = String(e); } T.check('the bar builds without an error', !err, err);
});

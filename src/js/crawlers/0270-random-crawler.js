/* ---------- Random crawler (Chapter 3: Character Creation, First Floor, p. 101–115) ---------- */
const BG_CHILD = [['Latchkey Kid',['Streetwise','Perception','Stealth']],['Crafty Kid',['Fabricate','Repair','Salvage']],['Excitable Kid',['Escape Artist','Endurance','Running']],
  ['Gymnast',['Endurance','Jumping','Performance']],['Military Brat',['Deception','Streetwise','Tactics']],['MMO Kid',['Fabricate','Engineering','Tactics']],
  ['Only Child',['Good First Impression','Investigation','Negotiation']],['Outdoor Kid',['Animal Handling','Climbing','Swimming']],['Problem Child',['Intimidate','Deception','Pugilism']],
  ['Scamp',['Hide in Shadows','Jumping','Throwing']],["Teacher's Pet",['Catcher','Perception','Good First Impression']],['Wild Child',['Stealth','Survival','Running']]];
const BG_TEEN = [['Family Farm',['Animal Handling','Fabricate','Tracking']],['Drama Nerd',['Fabricate','Deception','Performance']],['Drop-Out',['Chopper Pilot','Streetwise','Survival']],
  ['Greek Life',['Negotiation','Intimidate','Taunt']],['Influencer',['Negotiation','Persuasion','Performance']],['Jock',['Endurance','Jumping','Throwing']],
  ['McJob',['Determine Value','Negotiation','Repair']],['Popular',['Good First Impression','Perception','Persuasion']],['Religious',['Catcher','First Aid','Persuasion']],
  ['Student Government',['Deception','Persuasion','Investigation']],['Nerd',['Investigation','Repair','Fabricate']],['Weirdo',['Streetwise','Intimidate','Fabricate']]];
const BG_CAREER = [['Criminal',['Deception','Stealth','Streetwise']],['Service Industry',['Dagger','Endurance','Sleight of Hand']],['Small Business Owner',['Determine Value','Negotiation','Perception']],
  ['Medical',['Sleight of Hand','Detect Lies','First Aid']],['Law Enforcement',['Detect Lies','Handgun','Investigation']],['Gig Worker',['Driving','Escape Artist','Negotiation']],
  ['Teacher',['Detect Lies','Perception','Performance']],['Office Drone',['Dumpster Diving','Endurance','Investigation']],['Entertainer',['Deception','Good First Impression','Performance']],
  ['Unhoused',['Dumpster Diving','Streetwise','Survival']],['Middle Manager',['Deception','Intimidate','Negotiation']],['Military',['Handgun','Survival','Tactics']]];
const BG_HOBBY = [['Collector',['Fabricate','Determine Value','Investigation']],['Cosplay',['Fabricate','Performance','Salvage']],['Drinker',['Deception','Intimidate','Streetwise']],
  ['Gamer',['Aiming','Perception','Tactics']],['Gym Rat',['Running','Endurance','Swimming']],['Hunting',['Tracking','Shotgun','Stealth']],
  ['Music',['Perception','Performance','Sleight of Hand']],['Motorsports',['Driving','Repair','Salvage']],['Climber',['Climbing','Jumping','Endurance']],
  ['Pop Culture',['Determine Value','Investigation','Perception']],['Tinkering',['Engineering','Repair','Salvage']],['Travel',['Endurance','Negotiation','Streetwise']]];
// Step 2 options (p. 108–109). Lance (mounted only) and Polearm (no stats in the catalog) are left out of the random pick.
const WEAPON_SKILLS_EXTRA = ['Lance', 'Polearm']; // v.0121: the homebrew Great Sword and GunLance skills were pruned (GM)
const START_WEAPONS = ['Club','Improvised Weapons','Warhammer','Axe','Dagger','Longsword','Rapier','Bow','Crossbow','Handgun','Shotgun','Javelin','Shuriken','Slingshot','Herding Weapons','Quarterstaff'];
const WEAPON_SKILLS = [...START_WEAPONS, ...WEAPON_SKILLS_EXTRA];
const START_SPELLS = ['Dirt Clod','Fire Fingers','Frost Scar','Mind Tickle','Shock Treatment','Soul Collector','Vine Porn'];
const START_H2H = [['Pugilism','Iron Punch'],['Foot Soldier','Smush'],['Noggin Nocker','Skullcracker'],['Wrasslin’','Toss']];
const WEAPON_ITEM = { 'Improvised Weapons': 'Tire Iron (Improvised)', 'Herding Weapons': "Shepherd's Crook (Herding)", Bow: 'Bow', Crossbow: 'Crossbow' };
const AMMO = { Bow: 'Arrows', Crossbow: 'Bolts', Handgun: 'Handgun rounds', Shotgun: 'Shotgun shells', Slingshot: 'Ball bearings' };
const TRAUMAS = ['I was abused by someone I trusted.','I was in a terrible accident.','I witnessed a death.','I was betrayed by a family member, friend, or lover.','I was abandoned by one or more parents.',
  'I have a fear of open spaces.','I have a fear of the dark or being alone.','My home burned down.','I was falsely accused of a betrayal or crime.','I was deeply humiliated by a family member, friend, or lover.',
  'I let someone take the blame for something terrible that I did.','I have a fear of heights.'];
const LOOSE_ENDS = ['I never finished high school or my college degree.','I was about to open a restaurant or other business.',"I didn't finish writing my novel.",
  "A family member, friend, or lover recently died, but I couldn't say my goodbyes.",'I was on the verge of inventing or discovering something.','I made a promise that I might no longer be able to fulfill.',
  'My collection was almost complete.','I was about to perform for the first time when the collapse happened.','I wanted to dump my partner, but…','I was just about to buy or finish renovating my home.',
  'I never sent that letter to a family member, friend, or loved one.','I never got to travel to my dream destination.'];
const REGRETS = ["I didn't ask them to marry me.",'I turned down the perfect job.',"I stayed quiet when I shouldn't have.",'I chose my own safety when I should have leapt into action.','I never said goodbye.',
  'I spent way too much time on something pointless.','I did something illegal, immoral, and probably both.','I lied to avoid an event important to those close to me.','I kept a secret that hurt someone badly.',
  "I didn't apologize for something terrible that I did.",'I abandoned someone when they needed me the most.','I trusted the wrong people.'];
const START_CLOTHES = ['T-shirt, hoodie, and jeans','Jogging attire','Business casual and loafers','Scrubs and sneakers','Work coveralls and boots','Pajamas and slippers','Flannel, cargo shorts, and sandals','A fast-food uniform'];
const START_ITEMS = ['Lighter','Flashlight','Multitool','2 snack bars','First-aid kit','Paperback novel','Duct tape','Water bottle','Phone with 9% battery','Headphones and music player','Pocket notebook and pen','Bag of trail mix'];
const START_WEIRD = ['A pack of 12 googly eyes','A single Lego minifig','A duck call on a leather cord','A rubber chicken','A bag of loose glitter','A souvenir snow globe','A tin of breath mints','A keychain of a cartoon crab','A deck of tarot cards','A whoopee cushion'];
const pickOne = a => a[Math.floor(Math.random() * a.length)];
const rollD = n => 1 + Math.floor(Math.random() * n);
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const catName = n => (skillDef(n) || {}).n || n;
function randomCrawlerName() {
  const taken = new Set(state.tokens.map(t => t.name));
  for (let i = 0; i < 200; i++) {
    const n = `${NAME_FIRST[Math.floor(Math.random() * NAME_FIRST.length)]} ${NAME_LAST[Math.floor(Math.random() * NAME_LAST.length)]}`;
    if (!taken.has(n)) return n;
  }
  return 'Crawler ' + (state.tokens.filter(t => t.kind === 'crawler').length + 1);
}
function autoHB(t) { // p. 270–271
  t.hbSlots = isBoss(t) ? BOSS_TIERS[t.tier].hb + F() : Math.min(10, t.level);
  t.hb = t.hbSlots; t.dead = false;
}

function act(name, id, el) {
  if (freeAct(name, id) || gridAct(name, id) || waterAct(name, id) || vis4Act(name, id, el) || vis3Act(name, id, el) || notes1Act(name, id, el) || elev2Act(name, id) || elevAct(name, id) || petAct(name, id) || deck2Act(name, id) || mbAct(name, id) || encAct(name, id) || polishAct(name, id) || envAct(name, id) || rxAct(name, id, el) || fxAct(name, id) || propAct(name, id) || hoodAct(name, id) || chromeAct(name, id) || deckAct(name, id, el) || toolsAct(name, id, el)) return;
  switch (name) {
    case 'tab': tab = id; return renderSide();
    case 'fit': return fitView();
    case 'undo': return undo();
    case 'startCombat': return mutate(() => startCombat(false));
    case 'startSurprise': return mutate(() => startCombat(true));
    case 'nextStep':
      if (state.combat.active && state.combat.step === 2 && pendingOpen() && !confirm('Some damage hasn\'t been applied yet. Apply it automatically from each Evade result and continue?')) return;
      return mutate(nextStep);
    case 'mishapConfirm': { const sel = document.querySelector('#rollDock input[name="mishap"]:checked') || document.querySelector('#panel input[name="mishap"]:checked'); if (!sel) return; return mutate(() => applyMishap(state.roll, sel.value)); }
    case 'mishapRandom': return mutate(() => { const o = mishapOptions(state.roll); if (!o.length) return false; return applyMishap(state.roll, o[Math.floor(Math.random() * o.length)].id); });
    case 'mishapSkip': return mutate(() => { if (!state.roll) return false; state.roll.mishapDone = 'none (GM)'; log('GM: no mishap.'); });
    case 'rerollName': return mutate(() => { const t = tok(id); if (!t) return false; const old = t.name; t.name = randomCrawlerName(); log(`${old} is now ${t.name}.`); });
    case 'evadeAll': return mutate(() => { const t = tok(id); if (!t) return false; return evadeAll(t); });
    case 'evReroll': return mutate(() => rerollEvade(id));
    case 'lockToggle': return mutate(() => { const t = tok(id); if (!t) return false; state.locked[id] = !isLocked(t); if (!state.locked[id]) delete state.locked[id]; });
    case 'pendApply': return mutate(() => { const p = state.pending[num(id)], tg = p && p.targets[num(el.dataset.k)]; if (!tg) return false; applyPendingTarget(p, tg, el.dataset.mode); });
    case 'pendApplyAll': return mutate(applyAllPending);
    case 'pendInterv': return mutate(() => { const p = state.pending[num(id)], tg = p && p.targets[num(el.dataset.k)]; if (!tg) return false; return interveneEvade(p, tg, el.dataset.mode); });
    case 'openSheet': tab = 'sheet'; state.sel.attacker = id; commit(); return;
    case 'editTok': tab = 'tokens'; openTok = id; return renderSide();
    case 'inspDeclare': {
      const m = tok(id), i = num(el.dataset.k), a = m && m.attacks[i]; if (!a) return;
      const ar = atkArea(a), sel = $(`#panel [data-insptgt="${i}"]`);
      let made = null;
      mutate(() => { made = declareAttack(m, i, ar ? null : el.dataset.tgt || (sel && sel.value) || null); if (!made) return false; log(`${m.name} declares ${a.name}${!ar && made.targetId ? ' → ' + tok(made.targetId).name : ''}.`); });
      if (made && ar && ar.shape !== 'Burst') { boardMode = { kind: 'aim', declId: made.id, hover: null }; setBanner(); }
      return;
    }
    case 'inspAttack': {
      const c = tok(id), i = num(el.dataset.k), k = c && crawlerAttacks(c)[i], sel = !el.dataset.tgt && $(`#panel [data-cattgt="${i}"]`), b = el.dataset.tgt ? tok(el.dataset.tgt) : sel && tok(sel.value); if (!k || !b) return;
      const modes = [], notes = []; const d = b.sizeClass - c.sizeClass; if (d >= 4) { modes.push('adv'); notes.push('much bigger target'); } if (d <= -4) { modes.push('dis'); notes.push('much smaller target'); }
      const env = envMods(c, b, k); modes.push(...env.modes); notes.push(...env.notes);
      const sur = surpriseAttack(c); if (!sur.ok) return toast(sur.why); if (sur.kind) { modes.push('adv'); notes.push(sur.note); }
      const spellName = /\s\(Spell\)$/.test(k.name) ? k.name.replace(/\s\(Spell\)$/, '') : '', sd = spellName && spellDef(spellName), cost = sd && !k.viaItem ? parseInt(sd.mana, 10) || 0 : 0; // v.0094: an item's innate Spell costs no Mana
      if (spellName && !c.hotbar.some(x => x && x.type === 'spell' && low(x.ref) === low(spellName) && (k.viaItem ? x.item === k.itemId : !x.item || !effectiveSpells(c).some(s => !s.viaItem && low(s.name) === low(spellName))))) return toast(`${spellName}${k.viaItem ? ` (from ${k.from})` : ''} has to be on ${c.name}'s Hotlist to cast it (p. 86).`);
      if (cost > num(c.mp)) return toast(`${c.name} needs ${cost} Mana for ${spellName} (has ${c.mp}).`);
      if (state.combat.active && c.actions < 1) return toast(`${c.name} has no Actions left.`);
      return mutate(() => { state.sel.target = b.id; if (state.combat.active) c.actions--;
        if (k.swapId) hotlistSwap(c, k.swapId); // v.0048: the free weapon swap is part of this Attack
        if (cost) { c.mp -= cost; log(`${c.name} spends ${cost} Mana on ${spellName}.`); }
        const err = startRoll({ crawlerId: c.id, label: `${k.name} vs ${b.name}`, kind: 'attack', dc: evadeOf(b), mod: num(k.hit), modText: [`+${num(k.hit)} to hit`, ...notes].join(' · '), modes, ctx: { mana: cost, targetId: b.id, attack: { ...k }, surprise: sur.kind ? { kind: sur.kind, rank: sur.rank } : null } });
        if (err) { toast(err); return false; } });
    }
    case 'declAdd': return mutate(() => newDecl(id));
    case 'resetRound': // v.0162 (GM request): restarts the whole combat track — Round 1, Step 0: Setup
      // v.0306 (GM note): the ⟲ button now does the full board reset (Reset to start: Mobs, doors, traps, fog, crawler places,
      // combat off) when this board has a saved start state; only without one does it fall back to restarting the track
      return (async () => { let snap = null; try { snap = typeof startKey === 'function' ? await idbGet(startKey(state.mode)) : null; } catch (e) {}
        if (snap && typeof startReset === 'function') return startReset();
      if (!confirm('Restart the combat track: back to Round 1, Step 0: Setup, with this round\'s declarations cleared and everyone\'s Actions given back? HP, Debuffs and positions stay as they are. Undo can bring it back.')) return;
      mutate(() => { const keep = state.log.slice(); startCombat(false); state.log = keep; log('⟲ Combat track restarted: Round 1, Step 0: Setup (no start state saved for this board, so only the track was reset).'); }); })();
    case 'endCombat': return mutate(() => { state.combat.active = false; swapScene('explore'); state.tokens.forEach(t => { t.advVs = []; }); reviveDowned(); log('Combat ended.'); });
    case 'actAdj': return mutate(() => { const t = tok(id); if (!t) return false; t.actions = Math.max(0, t.actions + num(el.dataset.d)); });
    case 'favorAction': return mutate(() => { const t = tok(id); if (!t || t.favor < 1 || t.favorUsed) return false; t.favor--; t.favorUsed = true; t.actions++; log(`${t.name} spends AI Favor for an extra non-Attack Action.`); });
    case 'sTab': sUI.tab = id; sUI.q = ''; sUI.open = null; sUI.showAll = false; return renderSide();
    case 'sOpen': sUI.open = sUI.open === id ? null : id; return renderSide();
    case 'sShowAll': sUI.showAll = true; return renderSide();
    case 'skAdd': { const t = tok(sUI.id), n = $('#addSkill').value, r = clamp(num($('#addSkillRank').value, 1), 1, 20); if (!t || !n) return;
      return mutate(() => { t.skills.push({ name: n, rank: r }); log(`${t.name} learns ${n} (Rank ${r}).`); }); }
    case 'skDel': return mutate(() => { const t = tok(sUI.id); if (!t) return false; t.skills.splice(num(id), 1); });
    case 'skUntrained': { const t = tok(sUI.id), d = skillDef(id); if (!t || !d) return;
      Object.assign(ck, { who: t.id, label: d.n, stat: statKey(d.mod) || 'int', rank: 0 }); tab = 'combat'; renderSide(); return toast(`Set up ${d.n} at Rank 0 in the Skill / Stat Check panel — pick the DC and Roll.`); }
    case 'spLearn': return mutate(() => { const t = tok(sUI.id); if (!t) return false; t.spells.push({ name: id, rank: 1 }); log(`${t.name} learns the Spell ${id}.`); });
    case 'spDel': return mutate(() => { const t = tok(sUI.id); if (!t) return false; const n = t.spells[num(id)].name; t.spells.splice(num(id), 1); t.hotbar = t.hotbar.map(x => x && x.type === 'spell' && x.ref === n ? null : x); });
    case 'spToBar': return mutate(() => { const t = tok(sUI.id); if (!t) return false; return toHotbar(t, { type: 'spell', ref: id }); });
    case 'invToBar': return mutate(() => { const t = tok(sUI.id); if (!t) return false; return toHotbar(t, { type: 'item', ref: id }); });
    case 'hbUse': { const t = tok(sUI.id), h = t && t.hotbar[num(id)]; if (h && h.type === 'skill') return useSkillSlot(t, h.ref); return mutate(() => { if (!t) return false; return useHotbar(t, num(id)); }); }
    case 'hbPick': sUI.pick = num(id) < 0 ? null : num(id); renderSide(); { const sel = document.querySelector(`#panel [data-hbpick="${num(id)}"]`); if (sel) sel.focus(); } return;
    case 'hbClear': return mutate(() => { const t = tok(sUI.id); if (!t) return false; t.hotbar[num(id)] = null; });
    case 'equip': return mutate(() => { const t = tok(sUI.id); if (!t || !gearChangeOK(t, id, true)) return false; log(equipItem(t, id)); });
    case 'unequip': return mutate(() => { const t = tok(sUI.id); if (!t || !gearChangeOK(t, id, false)) return false; unequip(t, id); });
    case 'invDel': return mutate(() => { const t = tok(sUI.id); if (!t) return false; unequip(t, id); t.inventory = t.inventory.filter(i => i.id !== id); t.hotbar = t.hotbar.map(x => x && x.type === 'item' && x.ref === id ? null : x); });
    case 'invAdd': {
      const t = tok(sUI.id), name = $('#niName').value.trim(); if (!t || !name) return toast('Give the item a name.');
      if ($('#niLiving').checked) return toast('Living creatures die if put in an Inventory (pets need a pet carrier).');
      const w = num($('#niW').value); if (w > liftLimit(t)) return toast(`${t.name} can only lift ${liftLimit(t)} lbs (Str × 15) to put it in Inventory.`);
      const hands = $('#niHands').value, slot = $('#niSlot').value;
      const nid = uid();
      return mutate(() => { t.inventory.push(normItem({ id: nid, name, slot, skill: $('#niSkill').value, qty: Math.max(1, num($('#niQty').value, 1)), weight: w,
        hands: hands === '2' ? 2 : 1, shield: hands === 'shield', accType: slot === 'accessory' && (hands === 'belt' || hands === 'cape') ? hands : '',
        consumable: $('#niCons').checked, notes: $('#niNotes').value.trim() })); sUI.open = 'I' + nid; log(`${t.name} adds ${name} to Inventory.`); });
    }
    case 'declAdd': return mutate(() => newDecl(id));
    case 'declDel': return mutate(() => { state.decls = state.decls.filter(d => d.id !== id); });
    case 'declMove': boardMode = { kind: 'move', declId: id, hover: null }; setBanner(); return;
    case 'declAim': boardMode = { kind: 'aim', declId: id, hover: null }; setBanner(); return;
    case 'declNoMove': return mutate(() => { const d = state.decls.find(x => x.id === id); if (!d) return false; d.moveTo = null; });
    case 'declResolve': return mutate(() => { const d = state.decls.find(x => x.id === id); if (!d) return false; return resolveDecl(d); });
    case 'declEvade': {
      const d = state.decls.find(x => x.id === id), m = d && tok(d.mobId), k = m && m.attacks[d.atkIdx], c = tok(el.dataset.k); if (!k || !c) return;
      const woozy = c.debuffs.some(x => x.name === 'Woozy');
      const evadedThisRound = Object.values(state.evades).some(e => e.crawlerId === c.id);
      if (state.combat.active && !evadedThisRound && c.actions < 1) return toast(`${c.name} has no Actions left to Evade.`);
      return mutate(() => { if (state.combat.active && !evadedThisRound) { c.actions--; log(`${c.name} takes the Evade Interrupt (1 Action covers every Attack this round).`); }
        const err = startRoll({ crawlerId: c.id, label: `Evade ${m.name}${/s$/i.test(m.name) ? "'" : "'s"} ${k.name}`, kind: 'evade', dc: atkDC(m, k),
        mod: (woozy ? 0 : statMod(st(c, 'dex'))) + gearMod(c, 'evade') + tacticsBonus(c, 'evade'), modText: (woozy ? 'Woozy: no Dex Mod' : `Dex +${statMod(st(c, 'dex'))}`) + (gearMod(c, 'evade') ? ` · gear ${gearMod(c, 'evade')}` : ''), ctx: { mobId: m.id, attackIdx: d.atkIdx, declId: d.id } }); if (err) { toast(err); return false; } });
    }
    case 'applyArea': return mutate(() => {
      const r = state.lastRoll, t = tok(id); if (!r || !t) return false;
      const k = el.dataset.k, base = { type: r.type, ap: r.ap, aoe: true };
      if (k === 'major') { log(applyDamage(t, r.total + F(), base)); if (t.kind === 'crawler') log(injuryLater(t, 'Minor Injury')); }
      else if (k === 'crit') { log(applyDamage(t, r.total * 2, base)); if (t.kind === 'crawler') log(injuryLater(t, 'Major Injury')); }
      else log(applyDamage(t, Math.floor(r.total * num(k, 1)), base));
      r.applied = [...(r.applied || []), t.id];
    });
    case 'favorReroll': return mutate(favorReroll);
    case 'revealRoll': return mutate(revealRoll);
    case 'intervene': return mutate(() => interveneRoll(id));
    case 'rollDamage': return mutate(rollCrawlerDamage);
    case 'pickUp': return mutate(() => pickUpDrop(id, el.dataset.k));
    case 'artDel': if (DEFAULT_ART[id]) artRemoved.add(id); artOwn.delete(id); delete tokenArt[id]; saveArt(); renderSide(); renderBoard(); return;
    case 'artRestore': artRemoved.clear(); artOwn.clear(); for (const [k, d] of Object.entries(DEFAULT_ART)) tokenArt[k] = d.u; saveArt(); renderSide(); renderBoard(); toast('Built-in token art restored.'); return;
    case 'artExport': { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'dcc-vtt-token-art', art: tokenArt })], { type: 'application/json' })); a.download = 'token-art.json'; a.click(); return; }
    case 'saveSetup': {
      const m = state.map, data = { app: 'dcc-vtt-map', name: state.mode === 'explore' ? 'Explore map' : 'Combat map', cell: m.cell, offX: m.offX, offY: m.offY, cols: m.cols, rows: m.rows, walls: state.walls, lights: state.lights, safe: state.safe, props: state.props, objects: state.objects, wallSkin: m.wallSkin || null, image: mapImage || null };
      data.propArt = Object.fromEntries([...new Set([...state.props.map(p => p.a), m.wallSkin].filter(Boolean))].filter(k => propArt[k]).map(k => [k, propArt[k]]));
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' })); a.download = 'map-setup.json'; a.click(); return;
    }
    case 'floorAdj': return mutate(() => { const f = Math.max(1, F() + num(id)); if (f === F()) return false; state.floor = f; log(`Now on Floor ${f}.`); });
    case 'setMode': {
      if (id === state.mode) return;
      if (hoodOn()) flushMode(state.mode);
      if (id === 'explore' && state.combat.active && !confirm('End combat and switch to Explore?')) return;
      return mutate(() => { if (id === 'explore' && state.combat.active) { state.combat.active = false; state.tokens.forEach(t => { t.advVs = []; }); reviveDowned(); log('Combat ended.'); }
        swapScene(id); log(id === 'explore' ? 'Switched to the explore map.' : 'Switched to the combat map.'); });
    }
    case 'fogToggle': return mutate(() => { state.fog.on = !state.fog.on; log(`Fog of war ${state.fog.on ? 'on' : 'off'}.`); });
    case 'geomTool': wallAnchor = null; boardMode = boardMode && boardMode.kind === id ? null : { kind: id }; setBanner(); renderBoard(); return;
    case 'geomShow': showGeom = !showGeom; return renderBoard();
    case 'brush': boardMode = boardMode && boardMode.kind === 'paint' && boardMode.brush === id ? null : { kind: 'paint', brush: id }; setBanner(); renderBoard(); return;
    case 'coverOn': return mutate(() => { state.cover.on = true; state.cover.ready = {}; log(`TV covered: "${state.cover.title}".`); });
    case 'coverReady': return mutate(() => { state.cover.ready[id] = !state.cover.ready[id]; });
    case 'coverReveal': return mutate(() => {
      const cv = state.cover; cv.on = false; cv.revealT = Date.now();
      if (cv.onReveal === 'combat' && !state.combat.active) { startCombat(false); celebrate('FIGHT!', ['Round 1 · Mobs act first'], '#f4b940'); }
      else if (cv.onReveal === 'surprise' && !state.combat.active) { startCombat(true); celebrate('SURPRISE ROUND!', ['Each crawler gets 1 free Action'], '#44c7e8'); }
      log('Battlefield revealed.'); });
    case 'invRepair': { const t = tok(sUI.id), it = t && itemOf(t, id); if (!it) return; // v.0048: Repair is an Unopposed check that takes 2 hours, 1 hour at Rank 10 (p. 197)
      if (state.combat.active) return toast('Repair takes hours. Do it after combat.');
      const rk = skillRank(t, 'Repair');
      if (rk < 5 && confirm(`Does ${it.name} have moving parts? Repairing those needs Repair Rank 5 (${t.name} has Rank ${rk}).\n\nOK = yes, it has moving parts · Cancel = no`)) return toast(`${t.name} can't Repair moving parts yet.`);
      return mutate(() => { const dc = 10 + 2 * F(), hrs = rk >= 10 ? 1 : 2, r = craftRoll(t, 'Repair', dc, 0); passTime(hrs * 3600, `${t.name} repairs ${it.name}`);
        if (r.ok) it.broken = false; log(`${t.name} tries to Repair ${it.name}: ${r.text} → ${r.ok ? 'repaired' : 'still broken'} (${hrs} h).`); toast(r.ok ? `${it.name} is repaired.` : `Repair failed (${r.tot} vs DC ${dc}).`); }); }
    case 'itOpen': sUI.open = sUI.open === 'I' + id ? null : 'I' + id; return renderSide();
    case 'itGrant': return mutate(() => { const t = tok(sUI.id), it = t && itemOf(t, id), kind = el.dataset.k, sel = $(`#gr_${kind}_${id}`), rk = $(`#grr_${kind}_${id}`); if (!it || !sel || !sel.value) return false;
      const list = kind === 'spell' ? it.grantSpells : it.grantSkills; if (list.some(g => low(g.name) === low(sel.value))) return false; list.push({ name: sel.value, rank: Math.max(1, num(rk && rk.value, 1)) }); });
    case 'itUngrant': return mutate(() => { const t = tok(sUI.id), [iid, kind, ix] = id.split('|'), it = t && itemOf(t, iid); if (!it) return false; (kind === 'spell' ? it.grantSpells : it.grantSkills).splice(num(ix), 1); });
    case 'closeRoll': return mutate(closeRoll);
    case 'rollAttack': {
      const c = tok(id), k = c && crawlerAttacks(c)[num(el.dataset.k)], b = tok(state.sel.target); if (!k || !b) return;
      const modes = [el.dataset.mode].filter(m => m && m !== 'normal');
      if (rangedInMeleeNote(c, k)) modes.push('dis'); // ranged attack within any enemy's melee reach (p. 83)
      return mutate(() => { const err = startRoll({ crawlerId: c.id, label: `${k.name} vs ${b.name}`, kind: 'attack', dc: evadeOf(b), mod: num(k.hit),
        modText: `+${num(k.hit)} to hit`, modes, ctx: { targetId: b.id, attack: { ...k } } }); if (err) { toast(err); return false; } });
    }
    case 'rollUntrained': {
      const c = tok(id), b = tok(state.sel.target), sel = $('#untrainedAtk'), k = c && sel && untrainedAttack(c, sel.value); if (!k || !b) return;
      const modes = [el.dataset.mode, 'dis'].filter(m => m && m !== 'normal');
      if (rangedInMeleeNote(c, k)) modes.push('dis');
      return mutate(() => { const err = startRoll({ crawlerId: c.id, label: `${k.name} (untrained) vs ${b.name}`, kind: 'attack', dc: evadeOf(b), mod: num(k.hit),
        modText: `+${num(k.hit)} (Stat Mod only, untrained)`, modes, ctx: { targetId: b.id, attack: { ...k } } }); if (err) { toast(err); return false; } });
    }
    case 'rollEvade': {
      const m = tok(id), k = m && m.attacks[num(el.dataset.k)], c = tok(state.sel.target); if (!k || !c || c.kind !== 'crawler') return;
      const woozy = c.debuffs.some(d => d.name === 'Woozy');
      return mutate(() => { const err = startRoll({ crawlerId: c.id, label: `Evade ${m.name}${/s$/i.test(m.name) ? "'" : "'s"} ${k.name}`, kind: 'evade', dc: atkDC(m, k),
        mod: (woozy ? 0 : statMod(st(c, 'dex'))) + gearMod(c, 'evade') + tacticsBonus(c, 'evade'), modText: (woozy ? 'Woozy: no Dex Mod' : `Dex +${statMod(st(c, 'dex'))}`) + (gearMod(c, 'evade') ? ` · gear ${gearMod(c, 'evade')}` : ''), ctx: { mobId: m.id, attackIdx: num(el.dataset.k) } }); if (err) { toast(err); return false; } });
    }
    case 'rollCheck': {
      const c = tok(ck.who); if (!c) return;
      const isStat = ck.dcType === 'stat', rank = isStat ? 0 : num(ck.rank);
      const dc = ck.dcType === 'unopp' ? 10 + F() * 2 : ck.dcType === 'opp' ? 10 + num(ck.opp) + F() : isStat ? 10 + F() : num(ck.dc);
      const modes = [ck.mode]; if (!isStat && rank === 0) modes.push('dis');
      return mutate(() => { const err = startRoll({ crawlerId: c.id, label: (ck.label || 'Check') + (isStat ? ' (Stat Check)' : ''), kind: isStat ? 'stat' : 'check', dc,
        mod: rank + statMod(st(c, ck.stat)), modText: `${ck.stat.toUpperCase()} +${statMod(st(c, ck.stat))}${isStat ? '' : ` · Rank ${rank}${rank === 0 ? ' (untrained)' : ''}`}`, modes }); if (err) { toast(err); return false; } applyHelp(c, ck.label); });
    }
    case 'bDetail': bUI.open = bUI.open === num(id) ? null : num(id); return renderSide();
    case 'bSpawn': { const e = BESTIARY[num(id)]; if (!e) return; return mutate(() => spawnFromBestiary(e, clamp(num(bUI.count, 1), 1, 20))); }
    case 'clearSel': return mutate(() => { state.sel.attacker = null; state.sel.target = null; });
    case 'clockAdj': return mutate(() => { state.clock.value = Math.max(0, num(state.clock.value) + num(id)); });
    case 'rollFree': {
      const expr = $('#diceExpr').value, r = rollExpr(expr); if (!r) return toast('Use dice like 3d6+4 or 1d10+F');
      return mutate(() => { state.lastRoll = { label: expr, total: r.total, detail: r.detail, targetId: null }; log(`Roll ${expr} = ${r.total} (${r.detail})`); });
    }
    case 'rollAtk': {
      const t = tok(id), k = t && t.attacks[num(el.dataset.k)]; if (!k) return;
      const r = rollExpr(k.dmg); if (!r) return toast(`Can't read damage "${k.dmg}". Use dice like 3d6+4.`);
      return mutate(() => { state.lastRoll = { label: `${t.name}: ${k.name}`, total: r.total, detail: r.detail, targetId: state.sel.target, type: k.type, ap: /armor-piercing/i.test(k.notes) }; log(`${t.name} ${k.name}: ${k.dmg} = ${r.total} (${r.detail})`); });
    }
    case 'applyRoll': return mutate(() => {
      const r = state.lastRoll, t = r && tok(r.targetId); if (!t) return false;
      const base = { type: r.type, ap: r.ap };
      if (id === 'miss') { log(`${t.name} evades.`); }
      else if (id === 'hit') log(applyDamage(t, r.total, base));
      else if (id === 'half') log(applyDamage(t, Math.floor(r.total / 2), base));
      else if (id === 'major') { log(applyDamage(t, r.total + F(), base)); log(injuryLater(t, 'Minor Injury')); }
      else if (id === 'crit') { log(applyDamage(t, r.total * 2, base)); log(injuryLater(t, 'Major Injury')); }
      state.lastRoll = null;
    });
    case 'applyManual': {
      const b = tok(state.sel.target), v = num($('#mDmg').value, -1); if (!b || v < 0) return toast('Enter a damage number first.');
      const opts = { type: $('#mType').value, ap: $('#mAP').checked };
      const amt = id === 'amazing' ? v + F() : Math.floor(v * num(id, 1));
      return mutate(() => log(applyDamage(b, amt, opts)));
    }
    case 'cardDmg': {
      const t = tok(id), v = num($(`[data-dmg="${id}"]`).value, -1); if (!t || v < 0) return toast('Enter a damage number first.');
      const opts = { type: $(`[data-dtype="${id}"]`).value, ap: $(`[data-dap="${id}"]`).checked };
      return mutate(() => log(applyDamage(t, v, opts)));
    }
    case 'adj': return mutate(() => {
      const t = tok(id), k = el.dataset.k, d = num(el.dataset.d); if (!t) return false;
      if (k === 'hb') { if (d > 0) log(heal(t, d)); else { t.hb = Math.max(0, t.hb + d); if (t.hb === 0) { if (t.kind === 'mob') t.dead = true; else if (t.dying == null) t.dying = Math.max(1, statMod(st(t, 'con'))); } } }
      else if (k === 'mp') t.mp = clamp(t.mp + d, 0, mpMax(t));
    });
    case 'rmDebuff': return mutate(() => { const t = tok(id); if (!t) return false; const d = t.debuffs[num(el.dataset.k)]; if (!d) return false; if (d.stacks > 1) d.stacks--; else t.debuffs.splice(num(el.dataset.k), 1); });
    case 'restAll': return mutate(() => {
      state.tokens.filter(t => t.kind === 'crawler' && !t.dead).forEach(t => {
        if (id === 'short') { t.hb = Math.min(t.hbSlots, t.hb + 5); t.mp = Math.min(mpMax(t), t.mp + Math.floor(mpMax(t) / 2)); t.debuffs = t.debuffs.filter(d => d.name !== 'Minor Injury'); }
        else { t.hb = t.hbSlots; t.mp = mpMax(t); t.debuffs = t.debuffs.filter(d => !['Fatigued', 'Minor Injury', 'Major Injury', 'Long-Term Minor Injury'].includes(d.name)); }
        if (t.hb > 0) t.dying = null; t.firstAided = false;
      });
      log(id === 'short' ? 'Short rest (2 h): crawlers heal 5 slots and half their Mana; Minor Injuries clear.' : 'Long rest (8 h): crawlers fully restored; Fatigued and normal Injuries clear.');
    });
    case 'add': return mutate(() => {
      const t = tokenDefaults(id), p = viewCenterCell(), n = state.tokens.filter(x => x.kind === t.kind).length + 1;
      Object.assign(t, { name: id === 'crawler' ? randomCrawlerName() : 'Mob ' + n, x: p.x, y: p.y });
      if (id === 'crawler') { t.color = ['#2f6fd6', '#2a9d8f', '#7b4fd6', '#d6862f', '#3fa34d'][(n - 1) % 5]; generateCrawler(t); log(`New crawler: ${t.name}. Rolled by the book (Level 1, Human, Standard Array).`); }
      else autoHB(t);
      t.actions = state.combat.active ? actionsMax(t) : 0;
      if (t.kind === 'mob') t.scene = state.mode;
      state.tokens.push(t); openTok = t.id; state.sel.attacker = t.id;
    });
    case 'autoHB': return mutate(() => { const t = tok(id); if (!t) return false; autoHB(t); log(`${t.name}: HB set to ${t.hbSlots} slots from the book.`); });
    case 'addAtk': return mutate(() => { const t = tok(id); if (!t) return false;
      if (t.kind === 'crawler') t.attacks.push({ name: 'Unarmed', hit: statMod(st(t, 'str')), dmg: `1d4+${statMod(st(t, 'str'))}`, rankDie: '', type: 'Bludgeoning', range: 5, notes: '' });
      else { const d = mobDice(t.level); t.attacks.push({ name: 'Attack', hit: 10 + statMod(st(t, 'str')), dmg: `${d}d6+${statMod(st(t, 'str'))}`, type: '', range: 5, notes: '' }); } });
    case 'rmAtk': return mutate(() => { const t = tok(id); if (!t) return false; t.attacks.splice(num(el.dataset.k), 1); });
    case 'edit': openTok = openTok === id ? null : id; return renderSide();
    case 'pick': return mutate(() => { state.sel.attacker = id; });
    case 'rerollCrawler': return mutate(() => { const t = tok(id); if (!t) return false; const L = num(t.level, 1); generateCrawler(t); if (L > LOW_LEVEL_MAX) givePortrait(t, L); levelUpTo(t, L, 'auto', t.skills.filter(s => num(s.rank) === 3 && s.name !== 'Unarmed Combat' && WEAPON_SKILLS.concat(START_H2H.flat()).some(w => low(w) === low(s.name))).map(s => s.name)); t.actions = state.combat.active ? actionsMax(t) : 0; log(`${t.name} rerolled by the book.`); });
    case 'clone': return mutate(() => {
      const t = tok(id); if (!t) return false;
      const base = t.name.replace(/\s+\d+$/, ''), n = state.tokens.filter(x => x.name.replace(/\s+\d+$/, '') === base).length + 1;
      const p = viewCenterCell();
      const copy = JSON.parse(JSON.stringify(t)); Object.assign(copy, { id: uid(), name: t.kind === 'mob' && !isBoss(t) ? mobNumName(base) : `${base} ${n}`, rnum: t.kind === 'mob' && !isBoss(t), x: p.x, y: p.y, hb: t.hbSlots, mp: mpMax(t), dead: false, dying: null, debuffs: [], actions: state.combat.active ? actionsMax(t) : 0 });
      state.tokens.push(copy); openTok = copy.id;
    });
    case 'del': { const t = tok(id); if (!t || !confirm(`Delete ${t.name}? Undo can bring it back.`)) return; return mutate(() => { state.tokens = state.tokens.filter(x => x.id !== id); }); }
    case 'clearMap': { // v.0058: removing a map also clears what was set up on it (walls, doors, lights, height, water, fog, saferooms, props, objects, grid)
      // v.0448 (GM request): a blank canvas clears this map's Mobs too; crawlers stay
      if (!confirm('Remove this map and everything set up on it (walls, doors, lights, height, water, fog, saferooms, props, objects, grid settings and the Mobs on it)? Crawlers stay. Undo can bring it all back.')) return;
      clearedMap[state.mode] = mapImage;
      mutate(() => { const fresh = freshScene(state.mode); SCENE_KEYS.forEach(k => { state[k] = fresh[k]; }); state.zones = (state.zones || []).filter(z => z.scene !== state.mode); state.blood = []; state.bleedq = []; delete state.bloodFade; // v.0455: and the blood
        const gone = new Set(state.tokens.filter(t => t.kind === 'mob' && inScene(t)).map(t => t.id)); state.tokens = state.tokens.filter(t => !gone.has(t.id));
        state.decls = (state.decls || []).filter(d => !gone.has(d.mobId)); if (gone.has(state.sel.attacker)) state.sel.attacker = null; if (gone.has(state.sel.target)) state.sel.target = null; });
      boardMode = null; selProp = null; selObj = null; mapImage = null; saveMap(); broadcast({ t: 'map', img: null }); renderBoard(); fitView(); return renderSide(); }
    case 'netHost': if (!window.NET) return toast('Online play is still loading. Try again in a moment.'); window.NET.host(); return;
    case 'netStop': if (window.NET && confirm('Close the online room? Everyone connected will be dropped.')) window.NET.stop(); return;
    case 'netCopy': { const l = el.dataset.link; (navigator.clipboard ? navigator.clipboard.writeText(l) : Promise.reject()).then(() => toast('Link copied')).catch(() => prompt('Copy this link:', l)); return; }
    case 'openPlayer':
      playerWin = window.open(location.href.split('#')[0] + '#player', 'dccPlayerWindow', 'width=1280,height=800');
      if (!playerWin) toast('The browser blocked the pop-up. Allow pop-ups for this page and try again.');
      return;
    case 'export': {
      const other = state.mode === 'explore' ? 'combat' : 'explore', otherImg = mapImages[other] !== undefined ? mapImages[other] : loadMapFor(other);
      const blob = new Blob([JSON.stringify({ app: 'dcc-vtt-core', version: 3, state, mapImage, mapImages: { [state.mode]: mapImage, [other]: otherImg } }, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `dcc-encounter-floor${F()}.json`;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); return;
    }
    case 'newEnc':
      if (!confirm('Start a new encounter? This clears tokens, the map and the clock. Export first if you want to keep this one.')) return;
      pushUndo(); state = defaultState(); mapImage = null; mapImages = {}; try { localStorage.removeItem(mapKey('explore')); } catch (e) {} saveMap(); commit(); broadcast({ t: 'map', img: null }); return fitView();
  }
}

function setField(path, el) {
  let v = el.type === 'checkbox' ? el.checked : (el.type === 'number' || el.type === 'range') ? Number(el.value) : el.value;
  if (typeof v === 'number' && !isFinite(v)) return renderSide();
  const parts = path.split(':');
  mutate(() => {
    if (parts[0] === 'floor') { state.floor = Math.max(1, Math.round(v)); return; }
    if (parts[0] === 'tok') {
      const t = tok(parts[1]), k = parts[2]; if (!t) return false;
      if (['size', 'sizeClass'].includes(k)) v = Number(v);
      const wasFullHB = t.hb === t.hbSlots, wasFullMP = t.mp === mpMax(t);
      t[k] = v;
      if (k === 'hbSlots' && wasFullHB) t.hb = num(v);
      if ((k === 'int' || k === 'mpExtra') && wasFullMP) t.mp = mpMax(t);
      if (k === 'kind') { t.tier = 'mob'; }
      if (k === 'tier' || k === 'level') { if (t.kind === 'mob') autoHB(t); }
      return;
    }
    if (parts[0] === 'skl' || parts[0] === 'spl') { const t = tok(parts[1]), arr = t && (parts[0] === 'skl' ? t.skills : t.spells), x = arr && arr[num(parts[2])]; if (!x) return false; x.rank = clamp(Math.round(num(v)), parts[0] === 'skl' ? 0 : 1, 20); return; }
    if (parts[0] === 'atk') { const t = tok(parts[1]), a = t && t.attacks[num(parts[2])]; if (!a) return false; a[parts[3]] = (parts[3] === 'hit' || parts[3] === 'range') ? num(v) : v; return; }
    if (parts[0] === 'sel') { state.sel[parts[1]] = parts[1] === 'ringFt' ? Math.max(0, v) : (v || (parts[1] === 'ring' ? 'off' : null)); return; }
    if (parts[0] === 'map' && parts[1] === 'cell') { state.map.cell = clamp(v, 10, 300); return; }
    state[parts[0]][parts[1]] = v;
  });
}

function loadMapSetup(file) {
  if (!file) return;
  const fr = new FileReader();
  fr.onload = () => {
    let d; try { d = JSON.parse(fr.result); } catch (e) { return toast("That file isn't a map setup."); }
    if (!d || !Array.isArray(d.walls)) return toast("That file isn't a map setup.");
    if (d.propArt && typeof d.propArt === 'object') { Object.assign(propArt, d.propArt); savePropArt(); propSig = ''; }
    const apply = (w, h) => mutate(() => {
      Object.assign(state.map, { cell: num(d.cell, state.map.cell), offX: num(d.offX), offY: num(d.offY), width: w || 0, height: h || 0, cols: num(d.cols, state.map.cols), rows: num(d.rows, state.map.rows) });
      state.walls = d.walls; state.lights = (d.lights || []).map(L => ({ id: uid(), ...L })); state.fog.explored = []; state.safe = d.safe || []; state.drops = [];
      state.props = Array.isArray(d.props) ? d.props : []; state.objects = Array.isArray(d.objects) ? d.objects : []; state.map.wallSkin = d.wallSkin || null; selProp = null; selObj = null;
      log(`Map loaded: ${d.name || 'map setup'} (${d.walls.length} walls, ${(d.lights || []).length} lights).`);
    });
    if (d.image) { const img = new Image(); img.onload = () => { mapImage = d.image; apply(img.naturalWidth, img.naturalHeight); saveMap(); broadcast({ t: 'map', img: mapImage }); fitView(); }; img.src = d.image; }
    else apply(state.map.width, state.map.height);
  };
  fr.readAsText(file);
}
function loadMapFile(file) {
  if (!file) return;
  const fr = new FileReader();
  fr.onload = () => {
    const img = new Image();
    img.onload = () => { mutate(() => { state.map.width = img.naturalWidth; state.map.height = img.naturalHeight; }); mapImage = fr.result; saveMap(); broadcast({ t: 'map', img: mapImage }); renderBoard(); renderSide(); fitView(); mapLoadedHook(img); };
    img.onerror = () => toast("That file couldn't be opened as an image.");
    img.src = fr.result;
  };
  fr.readAsDataURL(file);
}
function importFile(file) {
  if (!file) return;
  const fr = new FileReader();
  fr.onload = () => {
    try {
      const data = JSON.parse(fr.result);
      if (!data || !data.state || !Array.isArray(data.state.tokens)) throw new Error('bad');
      pushUndo(); state = normalize(data.state); mapImages = data.mapImages || {}; mapImage = data.mapImage || null;
      ['explore', 'combat'].forEach(md => { if (md !== state.mode && mapImages[md] !== undefined) try { mapImages[md] ? localStorage.setItem(mapKey(md), mapImages[md]) : localStorage.removeItem(mapKey(md)); } catch (e) {} });
      saveMap(); commit(); broadcast({ t: 'map', img: mapImage }); fitView(); toast('Encounter loaded');
    } catch (e) { toast("That file isn't a DCC VTT encounter export."); }
  };
  fr.readAsText(file);
}


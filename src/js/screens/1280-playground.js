/* ---------- v.0122: 🧪 Playground — a throwaway combat map for trying every skill, spell and animation ----------
   One button swaps the whole game out for a test map with one crawler per archetype (every attack Skill and Spell in the
   catalog spread across them, at Rank 10, with the gear each needs) and a handful of Mobs from the bestiary.
   • Nothing in the Playground is saved: browser saves, neighborhood autosaves and GitHub crawler saves are switched off.
   • The TV and decks keep showing the real game unless you flip 📺 on.
   • ♻ Refill tops everyone up; 🔄 Reset rebuilds it; 🚪 Leave puts the real game back exactly as it was. */
const PG = { on: false, real: null, map: null, undo: null, tv: false, saveOff: false };
const pgOn = () => PG.on && !IS_PLAYER;

// The archetypes. Skills/Spells not named here are added by rule at build time, so nothing in the catalog is left out.
const PG_TYPES = [
  { key: 'guardian', name: '🛡 Guardian', color: '#0ea5e9', stat: 'str', skills: ['Shield Block', 'Shield Bash', 'Shield Throw', 'Shield Riposte', 'Charge', 'Valkyrie Charge', 'Catcher', 'Taunt', 'Longsword', 'Aegis Intercept', 'Bulwark Stance', 'Dodge'], gear: [['Tower Shield', 'shield'], ['Longsword', 'Longsword']] },
  { key: 'warrior', name: '⚔️ Warrior', color: '#ef4444', stat: 'str', skills: ['Axe', 'Warhammer', 'Hammer Smush', 'Club', 'Lance', 'Polearm', 'Quarterstaff', 'Herding Weapons', 'Improvised Weapons', 'Thrash', 'Titan Grip', 'Attack Of Opportunity', 'Zone Of Control'], gear: [['Battle Axe', 'Axe'], ['Warhammer', 'Warhammer'], ['Club', 'Club'], ['Lance', 'Lance'], ['Halberd', 'Polearm'], ['Quarterstaff', 'Quarterstaff'], ["Shepherd's Crook", 'Herding Weapons'], ['Brick', 'Improvised Weapons']] },
  { key: 'duelist', name: '🤺 Duelist', color: '#f59e0b', stat: 'dex', skills: ['Rapier', 'Dagger', 'Skewer', 'Duelest', 'Dual Blade', 'Spell-Strike', 'Dodge', 'Cat-Like Reflexes'], gear: [['Rapier', 'Rapier'], ['Dagger', 'Dagger'], ['Off-hand Dagger', 'Dagger']], spellsList: ['Fire Fingers', 'Shock Treatment', 'Frost Scar'] },
  { key: 'brawler', name: '👊 Brawler', color: '#a16207', stat: 'str', skills: ['Unarmed Combat', 'Pugilism', 'Wrasslin’', 'Foot Soldier', 'Noggin Nocker', 'Bite', 'Back Claw', 'Slice', 'Choke Out', 'Dirty Fighting', 'Iron Punch', 'Powerful Strike', 'Skullcracker', 'Smush', 'Toss', 'Escape Artist', 'Intimidate', 'beef master'], gear: [] },
  { key: 'ranger', name: '🏹 Ranger', color: '#22c55e', stat: 'dex', skills: ['Bow', 'Crossbow', 'Javelin', 'Shuriken', 'Slingshot', 'Aiming', 'Arrow to the knee', 'Big Boy Shot', 'Wyvern Shot', 'Acute Ears', 'Tracking', 'Perception'], gear: [['Longbow', 'Bow'], ['Crossbow', 'Crossbow'], ['Javelin', 'Javelin'], ['Shuriken', 'Shuriken'], ['Slingshot', 'Slingshot']], ammo: [['Arrows', 99], ['Bolts', 99]] },
  { key: 'gunslinger', name: '🔫 Gunslinger', color: '#64748b', stat: 'dex', skills: ['Handgun', 'Shotgun', 'Double Tap', 'Tactics', 'Throwing'], gear: [['Revolver', 'Handgun'], ['Second Revolver', 'Handgun'], ['Shotgun', 'Shotgun']], ammo: [['Handgun rounds', 99], ['Shotgun shells', 99]] },
  { key: 'rogue', name: '🥷 Rogue', color: '#7c3aed', stat: 'dex', skills: ['Stealth', 'Ambush', 'Hide In Shadows', 'Detect Trap', 'Goblin Explosives', 'Improvised Explosive Device', 'Explosives Handling', 'Lockpicking', 'Sleight Of Hand', 'Dagger'], gear: [['Stiletto', 'Dagger']], extra: [['Goblin Dynamite', 20], ['Explosive Material', 20]] },
  { key: 'blaster', name: '🔥 Blaster', color: '#f97316', stat: 'int', skills: ['Leyline Anchor', 'Spell Siphon'], spellsRule: 'attackStandard' },
  { key: 'arcanist', name: '🌀 Arcanist', color: '#06b6d4', stat: 'int', skills: ['Spell Siphon', 'Leyline Anchor'], spellsRule: 'attackHomebrew' },
  { key: 'healer', name: '✨ Healer', color: '#facc15', stat: 'int', skills: ['First Aid', 'Tactics'], spellsRule: 'support' },
];
const PG_MOB_PICKS = [ // [what, how to find it]
  ['melee', e => e.tier === 'Mob' && (e.attacks || []).length && e.attacks.every(a => num(a.range, 5) <= 5 && !a.area)],
  ['ranged', e => e.tier === 'Mob' && (e.attacks || []).some(a => num(a.range, 5) >= 30 && !a.area)],
  ['area', e => e.tier === 'Mob' && (e.attacks || []).some(a => /blast|burst/i.test(a.area || ''))],
  ['cone', e => e.tier === 'Mob' && (e.attacks || []).some(a => /cone|line/i.test(a.area || ''))],
  ['boss', e => /Neighborhood Boss/.test(e.tier) && num(e.floor) <= 2],
  ['caster', e => e.tier === 'Mob' && (e.attacks || []).some(a => /spell/i.test(a.name || ''))],
];
function pgItem(name, skill, qty) {
  const it = { id: uid(), name, slot: skill ? 'hand' : 'none', mods: {}, qty: qty || 1 };
  if (skill === 'shield') Object.assign(it, { shield: true, hands: 1, mods: { dr: 2 } });
  else if (skill) Object.assign(it, { skill, hands: /Polearm|Lance|Quarterstaff|Bow|Crossbow|Shotgun|Warhammer/.test(skill) ? 2 : 1 });
  else it.consumable = true;
  return typeof normItem === 'function' ? normItem(it) : it;
}
function pgCrawler(T, x, y, spells) {
  const t = tokenDefaults('crawler'), base = { str: 6, int: 6, con: 7, dex: 6, cha: 5 };
  Object.assign(t, base, { name: T.name, color: T.color, x, y, level: 15, favor: 5, mpExtra: 400, pgType: T.key });
  t[T.stat] = 10;
  t.skills = [...new Set(T.skills || [])].filter(n => skillDef(n)).map(n => ({ name: skillDef(n).n, rank: 10 }));
  t.spells = (spells || []).map(n => ({ name: n, rank: 10 }));
  t.inventory = [...(T.gear || []).map(([n, s]) => pgItem(n, s)), ...(T.ammo || []).map(([n, q]) => pgItem(n, null, q)), ...(T.extra || []).map(([n, q]) => pgItem(n, null, q)),
    pgItem('Healing Potion', null, 5), pgItem('Mana Potion', null, 5)];
  t.inventory.forEach(i => { if (/Arrows|Bolts|rounds|shells|Explosive Material/.test(i.name)) delete i.consumable; });
  t.equip = { head: null, torso: null, arms: null, legs: null, feet: null, handL: null, handR: null, gloves: null, acc: [] };
  t.hotbar = Array(10).fill(null);
  const hands = t.inventory.filter(i => i.slot === 'hand');
  if (hands[0]) equipItem(t, hands[0].id);
  if (hands[1] && (hands[0].shield || /Second|Off-hand/.test(hands[1].name))) equipItem(t, hands[1].id);
  let k = 0; const put = e => { if (k < 10) t.hotbar[k++] = e; };
  hands.filter(i => !heldItems(t).some(h => h.id === i.id)).forEach(i => put({ type: 'item', ref: i.id }));
  t.spells.forEach(s => put({ type: 'spell', ref: s.name }));
  t.inventory.filter(i => /Potion|Dynamite/.test(i.name)).forEach(i => put({ type: 'item', ref: i.id }));
  syncSpellAttacks(t); t.mp = mpMax(t); t.hb = t.hbSlots; t.actions = 2;
  t.notes = 'Playground test crawler: Rank 10 in everything listed. Not saved.';
  return t;
}
function pgBuild() {
  const blank = { ...freshScene('combat') };
  state.mode = 'combat'; SCENE_KEYS.forEach(k => { state[k] = JSON.parse(JSON.stringify(blank[k])); });
  Object.assign(state.map, { cols: 34, rows: 22, width: 0, height: 0, snap: true });
  state.tokens = []; state.decls = []; state.pending = []; state.evades = {}; state.locked = {}; state.log = []; state.roll = null; state.recaps = [];
  state.combat = { active: false, round: 0, step: 0 }; state.claims = {}; state.cover = { on: false };
  // walls: an open field on the left, a pillar for cover, and a room on the right behind a closed door (for engagement and sneaking)
  state.walls = [[23, 0, 23, 9, 'wall', 'pg1'], [23, 11, 23, 22, 'wall', 'pg2'], [23, 9, 23, 11, 'door', 'pgDoor'], [12, 9, 14, 9, 'wall', 'pg3'], [14, 9, 14, 11, 'wall', 'pg4'], [14, 11, 12, 11, 'wall', 'pg5'], [12, 11, 12, 9, 'wall', 'pg6']];
  // crawlers in two columns on the left
  const used = new Set(PG_TYPES.flatMap(T => T.skills || []).map(low));
  const atkSp = CATALOG.spells.filter(d => { try { return !!spellAttackOf(tokenDefaults('crawler'), d.n, 3); } catch (e) { return false; } });
  const spellsFor = rule => rule === 'attackStandard' ? atkSp.filter(d => d.src === 'Standard').map(d => d.n)
    : rule === 'attackHomebrew' ? atkSp.filter(d => d.src !== 'Standard').map(d => d.n)
    : rule === 'support' ? CATALOG.spells.filter(d => !atkSp.includes(d)).map(d => d.n) : [];
  // anything attack-ish in the catalog nobody got: give it to the closest archetype so every Skill is on someone
  const leftovers = CATALOG.skills.filter(d => d.kind === 'attack' && !used.has(low(d.n)));
  PG_TYPES.forEach((T, i) => {
    const extra = T.key === 'warrior' ? leftovers.filter(d => (statKey(d.mod || '') || 'str') === 'str').map(d => d.n) : T.key === 'duelist' ? leftovers.filter(d => statKey(d.mod || '') === 'dex').map(d => d.n) : [];
    const t = pgCrawler({ ...T, skills: [...(T.skills || []), ...extra] }, 2 + (i % 2) * 3, 2 + Math.floor(i / 2) * 4, [...spellsFor(T.spellsRule), ...(T.spellsList || [])]);
    state.tokens.push(t);
  });
  // Mobs: one of each kind of attack, out in the field; the boss and a second group wait in the room (unaware)
  const spots = { melee: [16, 3], ranged: [18, 15], area: [16, 18], cone: [19, 6], boss: [28, 6], caster: [17, 10] };
  for (const [what, fit] of PG_MOB_PICKS) {
    const e = BESTIARY.find(fit); if (!e) continue;
    const before = state.tokens.length; spawnFromBestiary(e, 1);
    const m = state.tokens[before]; if (!m) continue; [m.x, m.y] = spots[what]; m.pgKind = what;
  }
  const extra = BESTIARY.find(e => e.tier === 'Mob' && num(e.floor) <= 1 && (e.attacks || []).length);
  if (extra) for (const [x, y] of [[27, 15], [29, 17]]) { const b = state.tokens.length; spawnFromBestiary(extra, 1); const m = state.tokens[b]; if (m) { m.x = x; m.y = y; } }
  // traps: one in the field, one just inside the door
  const trapT = n => OBJECT_TEMPLATES.find(t => t.name === n);
  if (trapT('Bear Trap')) placeObject(trapT('Bear Trap'), 9, 14);
  if (trapT('Tesla Floor Panel')) placeObject(trapT('Tesla Floor Panel'), 24, 10);
  log('🧪 Playground ready: one crawler per archetype (Rank 10, full gear), Mobs from the bestiary, two traps. Nothing here is saved.');
}
function pgEnter() {
  if (PG.on || IS_PLAYER) return;
  if (editOn && editOn()) { toast('Finish Edit mode first (Publish or Discard).'); return; }
  try { save(); } catch (e) {}
  PG.real = JSON.stringify(state); PG.map = mapImage; PG.undo = undoStack.slice(); PG.saveOff = !!save.off;
  PG.on = true; save.off = true; undoStack.length = 0;
  mapImage = null; sceneSwitched = true;
  pgBuild(); commit(); try { fitView(); } catch (e) {}
  document.body.classList.add('pg-on'); pgBanner(); toast('🧪 Playground: nothing here is saved. 🚪 Leave puts your game back.');
}
function pgLeave() {
  if (!PG.on) return;
  state = normalize(JSON.parse(PG.real)); mapImage = PG.map; undoStack.length = 0; (PG.undo || []).forEach(x => undoStack.push(x));
  PG.on = false; save.off = PG.saveOff; PG.real = null; sceneSwitched = true;
  document.body.classList.remove('pg-on'); pgBanner();
  commit(); try { fitView(); } catch (e) {} toast('🚪 Back to your game.');
}
function pgRefill() {
  mutate(() => { for (const t of state.tokens) {
    if (t.kind === 'crawler') { t.dead = false; t.dying = null; t.hb = t.hbSlots; t.mp = mpMax(t); t.actions = actionsMax(t); t.favor = Math.max(5, num(t.favor)); t.debuffs = []; t.sneak = null; (t.inventory || []).forEach(i => { if (/Arrows|Bolts|rounds|shells|Potion|Dynamite|Material/.test(i.name)) i.qty = 99; delete i.jammed; delete i.broken; }); (t.cooldowns && (t.cooldowns = {})); }
    else { t.dead = false; t.hb = t.hbSlots; t.debuffs = []; }
  } log('♻ Playground: everyone refilled (Health, Mana, Actions, AI Favor, ammo; Debuffs cleared; Mobs back up).'); });
}
function pgBanner() {
  let b = $('#pgBanner');
  if (!PG.on) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'pgBanner'; document.body.appendChild(b); }
  b.innerHTML = `<b>🧪 PLAYGROUND</b><span class="muted small">nothing here is saved</span>
    <button class="sm" data-act="pgRefill" title="Full Health, Mana, Actions and ammo; Debuffs cleared; Mobs back up">♻ Refill</button>
    <button class="sm" data-act="pgReset" title="Rebuild the Playground from scratch">🔄 Reset</button>
    <button class="sm ${PG.tv ? 'pri' : ''}" data-act="pgTv" title="Show the Playground on the TV and decks">📺 TV: ${PG.tv ? 'on' : 'off'}</button>
    <button class="sm warn" data-act="pgLeave">🚪 Leave</button>`;
}
// nothing leaves this screen unless 📺 is on; nothing is written to GitHub or the neighborhood files
broadcast = (orig => function (msg) { if (pgOn() && !PG.tv && msg && (msg.t === 'state' || msg.t === 'map')) return; return orig.apply(this, arguments); })(broadcast);
flushMode = (orig => function () { if (pgOn()) return; return orig.apply(this, arguments); })(flushMode);
ghWrite = (orig => function () { if (pgOn()) { toast('🧪 Playground crawlers can\'t be saved to GitHub. Leave the Playground first.'); return Promise.resolve(false); } return orig.apply(this, arguments); })(ghWrite);
act = (orig => function (name) {
  if (name === 'pgEnter') return pgEnter();
  if (name === 'pgLeave') return pgLeave();
  if (name === 'pgRefill') return pgRefill();
  if (name === 'pgReset') { if (!confirm('Rebuild the Playground from scratch?')) return; undoStack.length = 0; pgBuild(); commit(); return; }
  if (name === 'pgTv') { PG.tv = !PG.tv; pgBanner(); if (PG.tv) { broadcast({ t: 'map', img: mapImage }); broadcast({ t: 'state', state }); } else toast('📺 The TV and decks are back on your real game\'s last view.'); return; }
  return orig.apply(this, arguments);
})(act);
// the way in: the Crawlers tab
crawlersTab = (orig => function () {
  const h = orig.apply(this, arguments);
  const box = `<div class="sec pgSec"><h3>🧪 Playground</h3><div class="muted small" style="margin-bottom:6px">A throwaway combat map with one crawler per archetype (every attack Skill and Spell in the catalog, Rank 10, full gear) and Mobs of every attack type, to try rules and animations. Nothing is saved; your game comes back exactly as it was.</div>
    <div class="row">${PG.on ? '<button class="sm warn" data-act="pgLeave">🚪 Leave the Playground</button><button class="sm" data-act="pgRefill">♻ Refill</button>' : '<button class="sm pri" data-act="pgEnter">🧪 Open the Playground</button>'}</div></div>`;
  return box + h;
})(crawlersTab);

document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#pgBanner [data-act]'); if (b) act(b.dataset.act); }); // the banner sits outside the panels the main click handler watches
rosterWrite = (orig => function () { if (pgOn()) { toast('🧪 Playground crawlers aren\'t saved. Leave the Playground first.'); return false; } return orig.apply(this, arguments); })(rosterWrite);

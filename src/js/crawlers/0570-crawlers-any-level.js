/* ---------- Crawlers at any Level: random builds (Standard Array + leveling) and a form for entering your own crawlers ---------- */
const RANGED_WEAPONS = ['Bow', 'Crossbow', 'Handgun', 'Shotgun', 'Javelin', 'Shuriken', 'Slingshot'];
const FOCI = [['auto', '🎲 Surprise me'], ['melee', '⚔️ Melee fighter'], ['ranged', '🏹 Ranged'], ['caster', '🔮 Spellcaster'], ['brawler', '👊 Brawler']];
const STATS_ = ['str', 'int', 'con', 'dex', 'cha'];
const keyStatOf = combat => combat.kind === 'spell' ? 'int' : statKey(((skillDef(combat.kind === 'h2h' ? combat.choice : combat.choice) || {}).mod) || 'Str') || 'str';
// Book Standard Array (p. 104): 2, 3, 4, 5, 6 once each. Random builds put the 6 in the stat their combat Skill uses.
function randomChoicesFor(focus = 'auto') {
  const ch = randomChoices(), owned = new Set(['unarmed combat']); ch.bg.forEach((b, i) => b.picks.forEach(n => owned.add(low(n))));
  if (focus === 'auto') focus = pickOne(['melee', 'melee', 'ranged', 'caster', 'brawler']);
  const free = list => list.filter(n => !owned.has(low(n)));
  if (focus === 'caster' && free(START_SPELLS).length) ch.combat = { kind: 'spell', choice: pickOne(free(START_SPELLS)) };
  else if (focus === 'brawler') { const h = START_H2H.filter(x => !owned.has(low(x[0])) && !owned.has(low(x[1]))); if (h.length) ch.combat = { kind: 'h2h', choice: pickOne(h)[0] }; }
  else if (focus === 'ranged' && free(RANGED_WEAPONS).length) ch.combat = { kind: 'weapon', choice: pickOne(free(RANGED_WEAPONS)) };
  else if (focus === 'melee' && free(START_WEAPONS.filter(n => !RANGED_WEAPONS.includes(n))).length) ch.combat = { kind: 'weapon', choice: pickOne(free(START_WEAPONS.filter(n => !RANGED_WEAPONS.includes(n)))) };
  const key = keyStatOf(ch.combat), second = key === 'int' ? pickOne(['con', 'dex']) : key === 'dex' ? pickOne(['con', 'str']) : pickOne(['con', 'dex']);
  const rest = shuffle(STATS_.filter(k => k !== key && k !== second)), vals = shuffle([2, 3, 4]);
  ch.stats = { [key]: 6, [second]: 5 }; rest.forEach((k, i) => ch.stats[k] = vals[i]);
  ch.statMode = 'array'; ch.focus = focus;
  return ch;
}
const combatSkillsOf = c => !c ? [] : c.kind === 'h2h' ? [...(START_H2H.find(x => x[0] === c.choice) || [])] : c.kind === 'weapon' ? [c.choice] : [];
generateCrawler = function (t) { buildCrawler(t, randomChoicesFor('auto')); givePortrait(t); return t; };

// Spell attacks for every learned damage Spell: d20 + Rank + Stat Mod to hit, the Spell's dice + Stat Mod + a Rank die
function spellAttackOf(t, name, rank) {
  const sd = spellDef(name); if (!sd) return null;
  const m = /(\d+d\d+)\s*\+\s*(Int|Cha|Con|Str|Dex)\s+(\w+)/i.exec(sd.r1 || ''), rng = /(\d+)\s*ft/i.exec(sd.rng || '');
  if (!m) return null;
  const sm = statMod(st(t, statKey(m[2])));
  return { name: name + ' (Spell)', hit: num(rank) + sm, dmg: `${m[1]}+${sm}`, rankDie: rankDie(rank), type: m[3][0].toUpperCase() + m[3].slice(1).toLowerCase(), range: rng ? +rng[1] : /sight/i.test(sd.rng || '') ? 1000 : 5, /* v.0118: "Line of Sight" (Magic Missile) = anything you can see */ notes: `${sd.mana} Mana per cast`, autoSpell: true };
}
function syncSpellAttacks(t) {
  const spellNames = new Set(CATALOG.spells.map(d => low(d.n) + ' (spell)'));
  t.attacks = (t.attacks || []).filter(a => !a.autoSpell && !spellNames.has(low(a.name)));
  for (const s of t.spells || []) { const a = spellAttackOf(t, s.name, s.rank); if (a) t.attacks.push(a); }
}
function addToHotbar(t, entry) { if (t.hotbar.some(x => x && x.type === entry.type && x.ref === entry.ref)) return; const i = t.hotbar.findIndex(x => !x); if (i >= 0) t.hotbar[i] = entry; }

// Leveling a fresh Level 1 crawler up to Level L, the way the book's advancement works (p. 169–171):
// • Stat points: (Level − 1) × 3, applied from the Third Floor on (banked as unspent points on Floors 1–2)
// • Skills: each Level ≈ 2 hours of play → one Skill Advancement Check (d20 ≥ Rank) for the Skills used, Ranks 1–4;
//   Ranks 5+ only roll at the end of each floor passed
// • A few Skills and Spells picked up along the way (loot, tomes, trainers): GM can swap them
function levelUpTo(t, L, focus, mainSkills) {
  L = clamp(Math.round(num(L, 1)), 1, 30); if (L <= 1) { t.level = 1; return []; }
  const notes = [];
  t.level = L;
  const pts = (L - 1) * 3, key = STATS_.reduce((a, k) => (num(t[k]) > num(t[a]) ? k : a), 'str');
  if (F() >= 3) {
    for (let i = 0; i < pts; i++) { const r = Math.random(), k = r < .45 ? key : r < .7 ? 'con' : pickOne(STATS_); t[k] = num(t[k]) + 1; }
    notes.push(`Stat points: ${pts} spent (mostly ${key[0].toUpperCase() + key.slice(1)}, then Con)`);
  } else { t.statPts = pts; notes.push(`${pts} Stat points banked: they apply on the Third Floor`); }
  // Skills and Spells picked up along the way
  const extraSkills = Math.floor((L - 1) / 3), extraSpells = focus === 'caster' ? Math.floor((L - 1) / 2) : num(t.int) >= 4 ? Math.floor((L - 1) / 4) : 0;
  const hasSk = n => t.skills.some(s => low(s.name) === low(n)), hasSp = n => t.spells.some(s => low(s.name) === low(n));
  const skPool = CATALOG.skills.filter(d => d.src === 'Standard' && !d.passive && !hasSk(d.n) && !/race|class|pet|mount/i.test(`${d.lim} ${d.n}`) && (d.kind === 'utility' || WEAPON_SKILLS.some(w => low(w) === low(d.n))));
  const fit = d => [key, 'con', 'dex'].includes(statKey(d.mod || '') || '') ? 3 : 1;
  for (let i = 0; i < extraSkills && skPool.length; i++) {
    const tot = skPool.reduce((a, d) => a + fit(d), 0); let r = Math.random() * tot, pick = skPool[0];
    for (const d of skPool) { r -= fit(d); if (r <= 0) { pick = d; break; } }
    t.skills.push({ name: pick.n, rank: 1 }); skPool.splice(skPool.indexOf(pick), 1);
  }
  const spPool = CATALOG.spells.filter(d => d.src === 'Standard' && !hasSp(d.n) && !/class|race|pets? and minions|critter/i.test(`${d.lim} ${d.n}`) && (parseInt(d.mana, 10) || 0) <= Math.max(2, mpMax(t)));
  for (let i = 0; i < extraSpells && spPool.length; i++) { const d = spPool.splice(Math.floor(Math.random() * spPool.length), 1)[0]; t.spells.push({ name: d.n, rank: 1 }); addToHotbar(t, { type: 'spell', ref: d.n }); }
  // Skill Advancement: the combat Skill and Unarmed Combat get used every session; others now and then
  const used = () => t.skills.filter(s => { const d = skillDef(s.name); return !(d && d.passive); });
  const main = ['Unarmed Combat', ...(mainSkills || [])].map(catName);
  for (let lv = 2; lv <= L; lv++) {
    const pool = used(), roll = pool.filter(s => main.includes(s.name) || Math.random() < .3);
    for (const s of roll) if (num(s.rank) <= 4 && dN(1, 20) >= num(s.rank)) s.rank = num(s.rank) + 1;
  }
  for (let f = 1; f < Math.max(1, F()); f++) for (const s of used()) if (num(s.rank) >= 5 && num(s.rank) < 15 && (main.includes(s.name) || Math.random() < .3) && dN(1, 20) >= num(s.rank)) s.rank = num(s.rank) + 1;
  for (const s of t.spells) if (num(s.rank) < 15 && Math.random() < Math.min(.8, (L - 1) * .15)) s.rank = num(s.rank) + 1 + (L >= 8 && Math.random() < .4 ? 1 : 0);
  t.mp = mpMax(t); t.hb = t.hbSlots; syncSpellAttacks(t);
  notes.push(`Leveled to ${L}: Skills advanced by the book's checks${extraSkills ? `, +${extraSkills} Skill${extraSkills > 1 ? 's' : ''} picked up` : ''}${extraSpells ? `, +${extraSpells} Spell${extraSpells > 1 ? 's' : ''} learned` : ''}`);
  t.notes = [t.notes, ...notes].filter(Boolean).join('\n');
  return notes;
}


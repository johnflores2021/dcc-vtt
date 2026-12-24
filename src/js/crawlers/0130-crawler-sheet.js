/* ---------- Crawler sheet: catalog, skills, spells, hotbar, gear (p. 57, 64, 98, 173–214) ---------- */
let CATALOG = { skills: [], spells: [], debuffs: [] };
try { CATALOG = JSON.parse(document.getElementById('catalogData').textContent); } catch (e) {}
const skillDef = n => CATALOG.skills.find(s => s.n.toLowerCase() === String(n).toLowerCase());
const spellDef = n => CATALOG.spells.find(s => s.n.toLowerCase() === String(n).toLowerCase());
// Table 37: Rank damage dice (p. 176)
function rankDie(r) {
  r = num(r); if (r < 1) return ''; if (r === 1) return '1';
  const t = [[3, '1d2'], [5, '1d4'], [7, '1d6'], [9, '1d8'], [11, '1d10'], [13, '1d12'], [15, '1d8+1d6'], [17, '2d8'], [19, '1d10+1d8']];
  for (const [mx, d] of t) if (r <= mx) return d; return '2d10';
}
const STAT_KEYS = { str: 'str', int: 'int', con: 'con', dex: 'dex', cha: 'cha' };
const statKey = m => STAT_KEYS[String(m || '').toLowerCase().slice(0, 3)] || null;
const DMG_RE = /(Bludgeoning|Piercing|Slashing|Fire|Ice|Electric|Acid|Poison|Necrotic|Holy|Psychic|Sonic|Force|Radiant)/i;
// Turn a learned Attack Skill into a usable attack: base dice (+ upgrade dice at Rank 5/10/15), Stat Mod, Rank die, type, range
function skillAttack(t, sk) {
  const d = skillDef(sk.name); if (!d || d.kind !== 'attack' || d.passive) return null;
  const rank = num(sk.rank), base = /(\d+)\s*d\s*(\d+)/i.exec(d.r1); if (!base) return null;
  const dice = [`${base[1]}d${base[2]}`];
  const upg = (txt) => { const m = /\+?\s*\(?\+?\s*(\d+)\s*d\s*(\d+)/i.exec(txt || ''); if (m && (/base damage/i.test(txt) || /^\s*\(\+/.test(txt))) dice.push(`${m[1]}d${m[2]}`); };
  if (rank >= 5) upg(d.r5); if (rank >= 10) upg(d.r10); if (rank >= 15) upg(d.r15);
  const hitStat = statKey(d.mod) || 'str';
  const dmgStatM = /\d+\s*d\s*\d+\s*\+\s*(Str|Dex|Con|Int|Cha)/i.exec(d.r1); const dmgStat = dmgStatM ? statKey(dmgStatM[1]) : null;
  const typeM = DMG_RE.exec(d.r1), rngM = /(\d+)\s*(ft|feet)/i.exec(d.rng);
  const ap = /armor.?piercing/i.test(d.r1) || (rank >= 5 && /armor.?piercing/i.test(d.r5)) || (rank >= 10 && /armor.?piercing/i.test(d.r10));
  // "add 1 Rank damage die" upgrades and unconditional "the target gains the X Debuff" upgrades (p. 176–183)
  let rankN = 0; const onHit = []; // v.0164: no Rank die by default: only Upgrades that say "add 1 Rank damage die" give one (p. 176)
  for (const [need, txt] of [[5, d.r5], [10, d.r10], [15, d.r15]]) {
    if (rank < need || !txt) continue;
    if (/\b(?:1|one) rank damage die/i.test(txt) && !/\bif\b/i.test(txt)) rankN++;
    if (!/\bif\b|or better|\bon an? /i.test(txt)) for (const m of txt.matchAll(/[Tt]he target gains the ([A-Z][\w’' -]+?) Debuff/g)) onHit.push(m[1].trim());
  }
  const gd = gearMod(t, 'dmg');
  return { name: d.n, hit: rank + statMod(st(t, hitStat)) + gearMod(t, 'hit'), dmg: compactDice(dice.join('+') + (dmgStat ? `+${statMod(st(t, dmgStat))}` : '') + (gd ? `${gd > 0 ? '+' : ''}${gd}` : '')),
    rankDie: rankDie(rank), rankDice: rankN, onHit,
    type: typeM ? typeM[1][0].toUpperCase() + typeM[1].slice(1).toLowerCase() : '', range: rngM ? +rngM[1] : 5,
    notes: [ap ? 'Armor-Piercing' : '', d.lim].filter(Boolean).join('; '), fromSkill: true, rank, hitStat };
}
function compactDice(expr) {
  const dice = {}, order = []; let flat = 0;
  for (const term of String(expr).replace(/\s+/g, '').match(/[+-]?[^+-]+/g) || []) {
    const m = /^([+-]?)(\d*)d(\d+)$/i.exec(term);
    if (m) { const k = m[3]; if (!(k in dice)) order.push(k); dice[k] = (dice[k] || 0) + (m[1] === '-' ? -1 : 1) * parseInt(m[2] || '1', 10); }
    else if (/^[+-]?\d+$/.test(term)) flat += parseInt(term, 10); else return expr;
  }
  return order.map(k => `${dice[k]}d${k}`).join('+') + (flat ? (flat > 0 ? '+' : '') + flat : '');
}
function crawlerAttacks(t, noSwap) { // weapon Skills need the weapon in hand; a held weapon without the Skill is used untrained (p. 58)
  if (t.kind !== 'crawler') return t.attacks;
  const sk = effectiveSkills(t), out = [];
  for (const s of sk) { if (!skillUsable(t, s.name)) continue; const a = skillAttack(t, s); if (!a) continue; const w = weaponFor(t, s.name); if (w) a.itemId = w.id; if (s.from) a.from = s.from; out.push(a); }
  for (const i of heldItems(t)) if (i.skill && !sk.some(s => low(s.name) === low(i.skill))) { const a = untrainedAttack(t, i.skill); if (a) out.push({ ...a, name: `${a.name} (untrained)`, itemId: i.id }); }
  /* v.0048: a weapon on the Hotlist can be swapped into hand for free as part of the Attack (p. 64, 98) */
  const swaps = [];
  if (!noSwap && t.equip) { const held = new Set(heldItems(t).map(i => i.id));
    for (const h of t.hotbar || []) { const w = h && h.type === 'item' && itemOf(t, h.ref); if (!w || w.slot !== 'hand' || w.broken || held.has(w.id) || !(w.skill || w.shield)) continue;
      const c2 = JSON.parse(JSON.stringify(t)); equipItem(c2, w.id);
      crawlerAttacks(c2, true).filter(a => a.itemId === w.id && !out.some(o => o.name === a.name && o.itemId === w.id)).forEach(a => swaps.push({ ...a, name: `${a.name} (swap to ${w.name})`, swapId: w.id })); } }
  return [...out, ...t.attacks, ...swaps];
}
// v.0164: how many Rank dice an attack rolls. Book (p. 176, 178): damage is the base dice + Stat Mod; a Rank damage die is a
// bonus only when an Upgrade or effect says "add 1 Rank damage die". A hand-made attack with a Rank die typed in still rolls it.
const rankDiceOf = a => !a || !a.rankDie ? 0 : num(a.rankDice, a.autoSpell || a.fromSkill || / \(Spell\)$/.test(a.name || '') ? 0 : 1);
const rankLabel = a => rankDiceOf(a) ? ` (+${rankDiceOf(a) > 1 ? rankDiceOf(a) + '× ' : ''}${a.rankDie} Rank)` : '';
function untrainedAttack(t, name) { // Rank 0: no Ranks, no Rank die, rolled with Disadvantage (p. 58)
  const a = skillAttack(t, { name, rank: 0 }); if (!a) return null;
  return { ...a, hit: statMod(st(t, a.hitStat)) + gearMod(t, 'hit'), rankDie: '', rankDice: 0, onHit: [], untrained: true };
}
// Gear (p. 98): only equipped items count
const itemOf = (t, id) => t.inventory.find(i => i.id === id);
function equippedIds(t) { const e = t.equip; return [e.head, e.torso, e.arms, e.legs, e.feet, e.handL, e.handR, e.gloves, e.cape, ...e.acc].filter(x => x && x !== '2H'); }
function gearDR(t) { return gearMod(t, 'dr'); }
// Items: 0 stats by default. A weapon unlocks its Attack Skill while held; equipped items add modifiers and can grant Skills / Spells.
const MOD_KEYS = [['str', 'Str'], ['int', 'Int'], ['con', 'Con'], ['dex', 'Dex'], ['cha', 'Cha'], ['dr', 'DR'], ['evade', 'Evade'], ['hit', 'To hit'], ['dmg', 'Damage'], ['mp', 'Max Mana']];
const low = x => String(x || '').toLowerCase();
function equippedItems(t) { if (!t || t.kind !== 'crawler' || !t.equip) return []; return [...new Set(equippedIds(t))].map(id => itemOf(t, id)).filter(i => i && !i.broken); }
function gearMod(t, k) { return equippedItems(t).reduce((a, i) => a + num((i.mods || {})[k]), 0) + buffMod(t, k); }
function st(t, k) { return num(t[k]) + gearMod(t, k); }
function heldItems(t) { if (!t || !t.equip) return []; return [t.equip.handL, t.equip.handR].filter(x => x && x !== '2H').map(id => itemOf(t, id)).filter(i => i && !i.broken); }
function requiredWeapons(name) {
  if (WEAPON_SKILLS.some(n => low(n) === low(name))) return [name];
  const d = skillDef(name); if (!d || d.kind !== 'attack') return null;
  const lim = d.lim || '', ws = WEAPON_SKILLS.filter(n => new RegExp(`\\b${n}\\b`, 'i').test(lim));
  if (/sh(ie|ei)ld/i.test(lim) && /must have|equipped/i.test(lim)) ws.push('shield');
  return ws.length ? ws : null;
}
const itemFits = (i, req) => req.some(r => r === 'shield' ? (i.shield || /shield/i.test(i.name)) : low(i.skill) === low(r));
function weaponFor(t, name) { const req = requiredWeapons(name); return req ? heldItems(t).find(i => itemFits(i, req)) || null : null; }
function skillUsable(t, name) { return !requiredWeapons(name) || !!weaponFor(t, name); }
function mergeGrants(base, key, t) {
  const out = base.map(x => ({ ...x }));
  for (const i of equippedItems(t)) for (const g of i[key] || []) {
    const have = out.find(x => low(x.name) === low(g.name));
    if (have) { if (num(g.rank) > num(have.rank)) { have.rank = num(g.rank); have.from = i.name; } } else out.push({ name: g.name, rank: num(g.rank, 1), from: i.name });
  }
  return out;
}
const effectiveSkills = t => mergeGrants(t.skills || [], 'grantSkills', t);
const effectiveSpells = t => mergeGrants(t.spells || [], 'grantSpells', t);
function guessWeaponSkill(name) {
  const m = /\(([^)]+)\)/.exec(name || '');
  for (const c of [m && m[1], name]) { if (!c) continue;
    const w = WEAPON_SKILLS.find(n => low(n) === low(c.trim())) || WEAPON_SKILLS.find(n => new RegExp(`\\b${n}\\b`, 'i').test(c)); if (w) return w; }
  return '';
}
function normItem(i) {
  const o = { slot: 'none', qty: 1, weight: 0, hands: 1, shield: false, accType: '', consumable: false, notes: '', skill: '', broken: false, ...i };
  o.mods = { ...(i.mods || {}) }; if (num(i.dr) && !num(o.mods.dr)) o.mods.dr = num(i.dr); delete o.dr;
  o.grantSkills = Array.isArray(o.grantSkills) ? o.grantSkills : []; o.grantSpells = Array.isArray(o.grantSpells) ? o.grantSpells : [];
  if (!o.skill && o.slot === 'hand') o.skill = guessWeaponSkill(o.name);
  if (o.slot === 'accessory' && /^(cape|cloak)$/i.test(o.accType) || (o.slot === 'accessory' && !o.accType || o.slot === 'torso' && !num(o.mods.dr)) && /\b(cape|cloak)\b/i.test(o.name)) { o.slot = 'cape'; o.accType = ''; } // v.0555: capes have a slot of their own (a torso cloak too, unless it's armour)
  return o;
}
function itemSummary(i) {
  const m = MOD_KEYS.filter(([k]) => num((i.mods || {})[k])).map(([k, n]) => `${num(i.mods[k]) > 0 ? '+' : ''}${num(i.mods[k])} ${n}`);
  if (i.skill) m.unshift(`unlocks ${i.skill}`);
  (i.grantSkills || []).forEach(g => m.push(`grants ${g.name} R${g.rank}`)); (i.grantSpells || []).forEach(g => m.push(`grants Spell ${g.name} R${g.rank}`));
  if (i.broken) m.unshift('BROKEN');
  return m.join(' · ');
}
const DROP_ICON = n => /bow|crossbow|slingshot/i.test(n) ? '🏹' : /gun|shotgun/i.test(n) ? '🔫' : /club|hammer|improvised/i.test(n) ? '🔨' : /lance|polearm|javelin|herding|quarterstaff|staff/i.test(n) ? '🔱' : /shield/i.test(n) ? '🛡️' : '🗡️';
const dropIcon = it => it && it.pile ? '💰' : DROP_ICON((it && (it.skill || it.name)) || '');
const liftLimit = t => st(t, 'str') * 15; // lbs (p. 98)
/* v.0555 (GM ruling: "remove 1 accessory slot and add 1 cape slot"): 9 accessories (a belt is still one of them, one at most) and one Cape slot of its own
   for capes and cloaks. Crawlers saved before this have theirs moved over when they load; one already wearing ten other accessories keeps them. */
const ACC_MAX = 9;
function capeToSlot(t) { const e = t.equip, c = [...e.acc, e.torso].filter(id => id && (itemOf(t, id) || {}).slot === 'cape'); if (!c.length) return; e.acc = e.acc.filter(id => !c.includes(id)); if (c.includes(e.torso)) e.torso = null; if (!e.cape) e.cape = c[0]; }
const SLOT_LABEL = { head: 'Head', torso: 'Torso', arms: 'Arms', legs: 'Legs', feet: 'Feet', handL: 'Left hand', handR: 'Right hand', gloves: 'Gloves', cape: 'Cape', acc: 'Accessories' };
function unequip(t, id) {
  const e = t.equip;
  for (const k of ['head', 'torso', 'arms', 'legs', 'feet', 'gloves', 'cape']) if (e[k] === id) e[k] = null;
  if (e.handR === id || e.handL === id) { if (e.handR === id) e.handR = null; if (e.handL === id) e.handL = null; if (e.handL === '2H') e.handL = null; if (e.handR === '2H') e.handR = null; }
  e.acc = e.acc.filter(x => x !== id);
}
function equipItem(t, id) {
  const it = itemOf(t, id); if (!it) return 'No such item.';
  const e = t.equip; unequip(t, id);
  if (it.slot === 'hand') {
    if (num(it.hands) === 2) { [e.handL, e.handR].forEach(x => x && x !== '2H' && unequip(t, x)); e.handR = id; e.handL = '2H'; return `${t.name} wields ${it.name} in both hands.`; }
    if (e.handL === '2H') { unequip(t, e.handR); }
    if (!e.handR) e.handR = id; else if (!e.handL) e.handL = id; else { unequip(t, e.handL); e.handL = id; }
    return `${t.name} holds ${it.name}.`;
  }
  if (it.slot === 'accessory') {
    if (e.acc.length >= ACC_MAX) return `Accessories are full (${ACC_MAX} max).`;
    if (it.accType && e.acc.some(x => (itemOf(t, x) || {}).accType === it.accType)) return `Only one ${it.accType} can be worn.`;
    e.acc.push(id); return `${t.name} equips ${it.name}.`;
  }
  if (SLOT_LABEL[it.slot]) { if (e[it.slot]) unequip(t, e[it.slot]); e[it.slot] = id; return `${t.name} equips ${it.name}.`; }
  return `${it.name} can't be equipped.`;
}

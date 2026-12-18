/* ---------- Roll engine (p. 58–61, 79–82) ----------
   Only crawlers roll d20s. Flow: roll → optional AI Favor reroll (before the result is known,
   never on a Natural 1) → reveal tier → optional Intervene (+1d6, combat, not on Stat Checks). */
const SUCCESS_TIERS = ['Critical Hit', 'Amazing Success', 'Standard Success'];
function tierOf(nat, total, dc) {
  if (nat === 20) return 'Critical Hit';
  if (nat === 1) return 'Critical Fail';
  const m = total - dc;
  if (m >= 10) return 'Amazing Success';
  if (m >= 0) return 'Standard Success';
  if (m >= -2) return 'Near Miss';
  if (m >= -9) return 'Standard Fail';
  return 'Major Fail';
}
const d20 = () => 1 + Math.floor(Math.random() * 20);
/* v.0453 (GM ruling): several things giving Advantage or Disadvantage are added up and whichever has more wins (two Disadvantages
   and one Advantage = Disadvantage); a tie rolls normally. (Before, any Advantage plus any Disadvantage always cancelled out.) */
function combineModes(list) { const a = list.filter(m => m === 'adv').length, d = list.filter(m => m === 'dis').length; return a > d ? 'adv' : d > a ? 'dis' : 'normal'; }
function throwD20(mode) { const a = d20(); if (mode === 'normal') return { dice: [a], kept: a }; const b = d20(); return { dice: [a, b], kept: mode === 'adv' ? Math.max(a, b) : Math.min(a, b) }; }
// Debuffs that change a crawler's own Checks (Table 11)
function debuffEffects(t) {
  let pen = 0, dis = false; const hints = [];
  for (const d of t.debuffs) {
    if (/Minor Injury/.test(d.name)) pen -= 2;
    else if (/Major Injury/.test(d.name)) pen -= 5;
    else if (d.name === 'Fatigued') pen -= d.stacks || 1;
    else if (d.name === 'Sore as Shit') pen -= 1;
    else if (d.name === 'Shit-Faced') dis = true;
    else if (['Stunned', 'Queasy', 'Blinded', 'Staggered', 'Terrified'].includes(d.name)) hints.push(d.name);
  }
  return { pen, dis, hints };
}
// opts: { crawlerId, label, kind: 'check'|'stat'|'attack'|'evade', dc, mod, modText, modes: [...], ctx }
function startRoll(opts) {
  const c = tok(opts.crawlerId); if (!c) return 'No crawler selected.';
  if (c.dead || c.dying != null) return `${c.name} can't act (Dying or dead).`;
  const fx = debuffEffects(c);
  const modes = [...(opts.modes || [])]; if (fx.dis) modes.push('dis');
  if (opts.ctx && opts.ctx.attack && opts.ctx.attack.untrained && !modes.includes('dis')) modes.push('dis');
  let advNote = '';
  if (opts.kind === 'attack' && opts.ctx && c.advVs.includes(opts.ctx.targetId)) {
    modes.push('adv'); c.advVs = c.advVs.filter(x => x !== opts.ctx.targetId); advNote = 'Advantage from Evade';
  }
  const mode = combineModes(modes);
  const mod = num(opts.mod) + fx.pen;
  const r = throwD20(mode);
  state.roll = { id: uid(), crawlerId: c.id, label: opts.label, kind: opts.kind, dc: num(opts.dc), mod, mode,
    modText: [opts.modText, fx.pen ? `Debuffs ${fx.pen}` : '', advNote].filter(Boolean).join(' · '),
    dice: r.dice, kept: r.kept, nat: r.kept, total: r.kept + mod, rerolled: false, revealed: false, tier: null,
    intervene: [], hints: fx.hints, ctx: opts.ctx || {} };
  if (opts.kind === 'attack' && opts.ctx && opts.ctx.attack && (opts.ctx.attack.fromSkill || opts.ctx.attack.autoSpell) && !opts.ctx.attack.viaItem) markSkill(c, opts.ctx.attack.name); else if (opts.kind === 'check') markSkill(c, opts.label);
  if (opts.kind === 'attack' && opts.ctx && opts.ctx.attack && c.kind === 'crawler') state.roll.ctx.effect = defaultEffect(c, tok(opts.ctx.targetId), opts.ctx.attack);
  log(`${c.name} rolls ${opts.label}: d20 ${r.dice.join('/')}${mode !== 'normal' ? ' (' + mode + ')' : ''} → ${r.kept} ${mod >= 0 ? '+' : ''}${mod} = ${state.roll.total} vs DC ${state.roll.dc}`);
  return '';
}
function favorReroll() {
  const r = state.roll, c = r && tok(r.crawlerId);
  if (!r || r.revealed || r.rerolled || r.nat === 1 || !c || c.favor < 1) return false;
  c.favor--; const x = throwD20(r.mode);
  r.dice = x.dice; r.kept = r.nat = x.kept; r.total = x.kept + r.mod + r.intervene.reduce((a, b) => a + b.v, 0); r.rerolled = true;
  log(`${c.name} spends AI Favor to reroll: d20 ${x.dice.join('/')} → ${x.kept} = ${r.total}`);
}
function revealRoll() {
  const r = state.roll; if (!r || r.revealed) return false;
  r.revealed = true; r.tier = tierOf(r.nat, r.total, r.dc);
  const c = tok(r.crawlerId);
  // Evades rolled in the Reaction phase are locked in: the outcome is only shown in Phase 3
  if (r.kind === 'evade' && state.combat.active && state.combat.step === 1) r.sealed = true;
  log(`${c ? c.name : '?'} — ${r.label}: ${r.tier}${r.sealed ? ' (locked in until Phase 3)' : ''}${r.tier === 'Near Miss' && !r.sealed ? ' (allies may Intervene)' : ''}`);
  if (r.kind === 'evade') { state.lastEvade = { crawlerId: r.crawlerId, tier: r.tier }; recordEvade(r); if (!r.sealed && r.ctx && r.ctx.mobId) grantEvadeAdvantage(r.crawlerId, r.ctx.mobId, r.tier); }
}
function interveneRoll(helperId) {
  const r = state.roll, h = tok(helperId);
  if (!r || !r.revealed || r.kind === 'stat' || !h || h.id === r.crawlerId) return false;
  if (state.combat.active) { if (h.actions < 1) { toast(`${h.name} has no Actions left.`); return false; } h.actions--; }
  const v = 1 + Math.floor(Math.random() * 6);
  r.intervene.push({ helperId, v }); r.total += v;
  const before = r.tier; r.tier = tierOf(r.nat, r.total, r.dc);
  log(`${h.name} Intervenes: +${v} → ${r.total}. ${before === r.tier ? r.tier : before + ' → ' + r.tier}`);
  if (r.kind === 'evade') { state.lastEvade = { crawlerId: r.crawlerId, tier: r.tier }; recordEvade(r); }
}
// Evade Interrupt (p. 81): one Action, then a separate Evade Check (d20 + Dex Mod) against EACH attack aimed at the crawler.
// Attacks with Disadvantage give a free Evade (no Action). Results stay locked in until Phase 3.
function evadeAll(c) {
  const inc = incomingFor(c).filter(x => { const e = state.evades[`${x.d.id}:${c.id}`]; return !e || (e.tauntFree && !SUCCESS_TIERS.includes(e.tier) && e.nat !== 1 && !e.rerolledTaunt); });
  if (!inc.length) { toast(`Nothing left for ${c.name} to Evade.`); return false; }
  if (c.dead || c.dying != null) { toast(`${c.name} can't act.`); return false; }
  const already = Object.values(state.evades).some(e => e.crawlerId === c.id && !e.free);
  const needsAction = !already && inc.some(x => (tok(x.d.mobId) || {}).edge !== 'dis') && rankOf(c, 'Dodge') < 15; // v.0049: Dodge Rank 15 Evades without spending an Action (p. 190)
  inc.forEach(x => { const e = state.evades[`${x.d.id}:${c.id}`]; if (e && e.tauntFree) x.retaunt = true; });
  if (state.combat.active && needsAction && c.actions < 1) { toast(`${c.name} has no Actions left to Evade.`); return false; }
  if (state.combat.active && needsAction) c.actions--;
  const woozy = c.debuffs.some(x => x.name === 'Woozy'), fx = debuffEffects(c);
  const mod = (woozy ? 0 : statMod(st(c, 'dex'))) + gearMod(c, 'evade') + fx.pen + tacticsBonus(c, 'evade'), mode = combineModes([fx.dis ? 'dis' : 'normal', c.advNext === 'evade' ? 'adv' : 'normal']);
  if (c.advNext === 'evade') delete c.advNext;
  const items = inc.map(({ d, zone }) => {
    const m = tok(d.mobId), a = m.attacks[d.atkIdx], dc = atkDC(m, a), r = throwD20(rankOf(c, 'Dodge') >= 10 && (num(a.range, 5) > 5 || /spell/i.test(String(a.kind || a.name || ''))) ? combineModes([mode, 'adv']) : mode); // v.0049: Dodge Rank 10 = Advantage vs Spells and Ranged Attacks
    const rec = { tier: tierOf(r.kept, r.kept + mod, dc), total: r.kept + mod, dc, nat: r.kept, dice: r.dice, mod, crawlerId: c.id, rerolled: false,
      free: m.edge === 'dis', declId: d.id, label: `${m.name}: ${a.name}${zone !== 'single' ? (zone === 'splash' ? ' (splash)' : zone === 'swarm' ? ' (swarm)' : ' (area)') : ''}` };
    if (inc.find(x => x.d === d && x.retaunt)) rec.rerolledTaunt = rec.tauntFree = true;
    state.evades[`${d.id}:${c.id}`] = rec; return rec;
  });
  state.roll = { id: uid(), batch: true, crawlerId: c.id, label: `Evade ×${items.length}`, kind: 'evade', mode, mod, revealed: true, sealed: state.combat.step === 1,
    items: items.map(x => `${x.declId}:${c.id}`), dice: [], total: 0, intervene: [] };
  log(`${c.name} Evades${needsAction ? ' (1 Action)' : ' (free)'}: ${items.map(x => `${x.label} d20 ${x.dice.join('/')} → ${x.total} vs ${x.dc} = ${x.tier}`).join(' · ')}${state.combat.step === 1 ? ' — locked in' : ''}`);
}
function rerollEvade(key) { // AI Favor: once per Check, before the result is announced (Phase 3), never on a Natural 1
  const e = state.evades[key], c = e && tok(e.crawlerId);
  if (!e || !c || e.rerolled || e.nat === 1 || c.favor < 1 || state.combat.step !== 1) return false;
  c.favor--; const r = throwD20(e.dice.length > 1 ? 'dis' : 'normal');
  e.dice = r.dice; e.nat = r.kept; e.total = r.kept + e.mod; e.tier = tierOf(e.nat, e.total, e.dc); e.rerolled = true;
  log(`${c.name} spends AI Favor to reroll the Evade vs ${e.label}: d20 ${r.dice.join('/')} → ${e.total} = ${e.tier} (locked in)`);
}
// Evade Natural 20 or Amazing Success → Advantage on the crawler's next Attack Skill Check against that Mob (p. 79)
function grantEvadeAdvantage(crawlerId, mobId, tier) {
  const c = tok(crawlerId), m = tok(mobId);
  if (!c || !m || !['Critical Hit', 'Amazing Success'].includes(tier) || c.advVs.includes(mobId)) return;
  c.advVs.push(mobId); log(`${c.name}'s ${tier === 'Critical Hit' ? 'Natural 20' : 'Amazing'} Evade: Advantage on the next Attack against ${m.name}.`);
}
function recordEvade(r) { if (r.ctx && r.ctx.declId) state.evades[`${r.ctx.declId}:${r.crawlerId}`] = { tier: r.tier, total: r.total, dc: r.dc, nat: r.nat, crawlerId: r.crawlerId }; }
const doubleDice = expr => String(expr).replace(/(\d*)d(\d+)/gi, (m, n, sd) => `${(parseInt(n || '1', 10)) * 2}d${sd}`);
function rollCrawlerDamage() { // Critical Hit doubles base dice (not the Rank die); Amazing adds +F (p. 79, 176); Damage Effects (p. 180)
  const r = state.roll; if (!r || r.kind !== 'attack' || !SUCCESS_TIERS.includes(r.tier) || r.damageDone) return false;
  const c = tok(r.crawlerId), t = tok(r.ctx.targetId), a = r.ctx.attack || (c && c.attacks[r.ctx.attackIdx]); if (!a || !t || !c) return false;
  const parts = splitDmg(a.dmg), bonus = [], debuffs = [...(a.onHit || [])];
  let baseDice = parts.dice, rankN = rankDiceOf(a), mult = 1, ps = 0, toss = 0;
  const fxName = r.ctx.effect || '', fe = fxName ? effectiveSkills(c).find(x => low(x.name) === low(fxName)) : null, fr = fe ? num(fe.rank) : 0;
  if (fe) {
    const chk = effectCheck(c, t, fxName, fr);
    if (!chk.ok) log(`${fxName} doesn't trigger: ${chk.why}.`);
    else {
      if (fxName === 'Iron Punch') { baseDice += '+1d2'; bonus.push('Iron Punch +1d2'); if (fr >= 5) rankN++; if (fr >= 15) { rankN++; debuffs.push('Stunned'); } }
      if (fxName === 'Skullcracker') { baseDice += fr >= 5 ? '+2d4' : '+1d4'; bonus.push(`Skullcracker +${fr >= 5 ? 2 : 1}d4`); if (fr >= 10) { rankN++; debuffs.push('Stunned'); } if (fr >= 15) { rankN++; debuffs.push('Blood Trail'); } }
      if (fxName === 'Toss') { baseDice += fr >= 15 ? '+2d8' : '+1d8'; toss = Math.max(1, Math.floor(fr / 5)); bonus.push(`Toss +${fr >= 15 ? 2 : 1}d8 · thrown ${toss * 5} ft`); }
      if (fxName === 'Smush') { mult = fr >= 15 ? 4 : fr >= 5 ? 3 : 2; if (fr < 10) c.cd.smushRound = state.combat.round; bonus.push(`SMUSH ×${mult}`); }
      if (fxName === 'Choke Out') { mult = fr >= 15 ? 8 : fr >= 10 ? 4 : 2; bonus.push(`CHOKE OUT ×${mult}`); }
      if (fxName === 'Dirty Fighting') { debuffs.push('Woozy'); if (fr >= 5) debuffs.push('The Taint'); if (fr >= 10) debuffs.push('Blinded'); if (fr >= 15) debuffs.push('Minor Injury'); bonus.push('Dirty Fighting'); }
      if (fxName === 'Powerful Strike') { ps = Math.max(1, fr); c.cd.powerfulAt = clockHours(); bonus.push(`POWERFUL STRIKE: base ×${ps}`); }
    }
  }
  if (r.tier === 'Critical Hit') { baseDice = doubleDice(baseDice); bonus.unshift('Critical Hit: base dice ×2'); }
  const sur = r.ctx.surprise; if (sur && sur.kind === 'Stealth' && sur.rank >= 15) { baseDice = doubleDice(baseDice); bonus.push('Stealth R15 surprise: base dice ×2'); }
  const b = rollExpr(baseDice || '0'); if (!b) { toast(`Can't read damage "${a.dmg}".`); return false; }
  const baseTip = `Base dice ${baseDice}${(() => { const n = dmgDiceNotes(a); return n.length ? ` (${n.join(', ')})` : ''; })()}`; // v.0164: where each die comes from
  const bd = { dice: b.dice.map(d => ({ ...d, l: 'base', tip: baseTip })), chips: [], notes: [] }; // v.0161: the damage card's breakdown
  if (ps > 1) bd.chips.push({ label: `Powerful ×${ps}`, v: b.total * (ps - 1) });
  if (parts.flat) bd.chips.push(...dmgFlatChips(c, a, parts.flat)); // v.0164: was one "Weapon" chip; now Stat Mod / Gear / Buffs / Bonus, each with its source
  let total = b.total * (ps || 1) + parts.flat, detail = `${baseDice}: ${b.detail}${ps ? ` ×${ps}` : ''}${parts.flat ? ` ${parts.flat > 0 ? '+' : ''}${parts.flat}` : ''}`;
  if (a.rankDie && rankN > 0) {
    const rolls = Array.from({ length: rankN }, () => rollExpr(a.rankDie)).filter(Boolean), rt = rolls.reduce((x, y) => x + y.total, 0);
    total += rt; detail += ` + Rank ${rolls.map(x => x.detail).join(' + ')}`; const rTip = `Rank die (from an Upgrade or effect that adds 1 Rank damage die): ${a.rank ? `${String(a.name).replace(/ \(Spell\)$/, '')} Rank ${a.rank}` : 'this Rank'} → ${a.rankDie} (Table 37, p. 176)${rankN > 1 ? ` · ${rankN} Rank dice` : ''}. Not doubled on a Critical Hit.`;
    rolls.forEach(x => x.dice.forEach(d => bd.dice.push({ ...d, l: 'rank', tip: rTip })));
    if (rankN > 1) bonus.push(`${rankN} Rank dice (${rankN}× ${a.rankDie})`);
  }
  if (r.tier === 'Amazing Success') { total += F(); detail += ` + F ${F()}`; bd.chips.push({ label: 'Amazing', v: F() }); bonus.push(`Amazing +${F()}`); }
  if (sur && sur.kind === 'Ambush' && sur.rank >= 5) { const x = rollExpr(rankDie(sur.rank)); if (x) { total += x.total; detail += ` + Ambush ${x.detail}`; x.dice.forEach(d => bd.dice.push({ ...d, l: 'ambush' })); bonus.push(`Ambush +${rankDie(sur.rank)}`); } }
  if (tacticsBonus(c, 'damage')) { bd.chips.push({ label: 'Tactics', v: tacticsBonus(c, 'damage') }); total += tacticsBonus(c, 'damage'); detail += ` + Tactics ${tacticsBonus(c, 'damage')}`; bonus.push(`Tactics +${tacticsBonus(c, 'damage')}`); }
  if (r.playDmg) { bd.chips.push({ label: 'Called Play', v: r.playDmg }); total += r.playDmg; detail += ` + Called Play ${r.playDmg}`; bonus.push(`Called Play +${r.playDmg}`); }
  if (mult > 1) { bd.chips.push({ label: `${fxName || 'Damage'} ×${mult}`, v: total * (mult - 1) }); total *= mult; detail = `(${detail}) ×${mult}`; }
  if (r.tier === 'Critical Hit') bd.notes.push('Critical Hit: base dice ×2'); if (sur && sur.kind === 'Stealth' && sur.rank >= 15) bd.notes.push('Stealth surprise: base dice ×2');
  debuffs.forEach(n => { if (!bonus.some(x => x.includes(n))) bonus.push(`${n} Debuff`); });
  log(`${c.name} ${a.name}${fe ? ` + ${fxName}` : ''} damage = ${total} (${detail})`);
  const before = { id: t.id, hb: t.hb, dead: !!t.dead, dying: t.dying, debuffs: JSON.parse(JSON.stringify(t.debuffs || [])), ...(Array.isArray(t.cells) ? { cells: JSON.parse(JSON.stringify(t.cells)), size: t.size } : {}) }; // v.0438: a swarm's creature squares too // v.0163: screens show this until the damage count finishes
  const dealt = applyDamage(t, total, { type: a.type, ap: /armor-piercing/i.test(a.notes || '') }); log(dealt);
  r.dmg = { id: uid(), name: a.name, type: a.type || '', target: t.name, total, dice: bd.dice, chips: bd.chips, notes: bd.notes, dealt: String(dealt || ''), before, from: c.id };
  if (!t.dead) debuffs.forEach(n => log(addDebuff(t, n)));
  if (/^wrasslin/i.test(a.name) && !toss && !t.dead) log(addDebuff(t, 'Held'));
  if (toss && !t.dead) { t.debuffs = t.debuffs.filter(x => x.name !== 'Held'); pushAway(c, t, toss); }
  if (/^noggin nocker/i.test(a.name) && num(a.rank) < 5) { log(`${c.name} takes the hit too (Noggin Nocker): −1 Health Bar slot.`); log(applyDamage(c, slotValue(c), { ap: true })); }
  state.fx = { ids: [t.id], color: bonus.length ? '#ffd166' : theme(a.type).c, t: Date.now() };
  if (bonus.length) celebrate(r.tier === 'Critical Hit' ? 'CRITICAL HIT!' : fe && bonus.some(x => x.toUpperCase().includes(fxName.toUpperCase())) ? `${fxName.toUpperCase()}!` : 'BONUS DICE!', [`${c.name} · ${a.name}`, ...bonus], '#ffd166');
  r.damageDone = true; r.damageTotal = total;
}
function splitDmg(expr) { const m = /^(.*?)([+-]\d+)?$/.exec(String(expr).replace(/\s+/g, '')); return { dice: m[1] || '', flat: num(m[2]) }; }
function celebrate(title, lines, color) { state.celebrate = { id: uid(), t: Date.now(), title, lines, color }; }
function clockHours() { return num(state.time && state.time.elapsed) / 3600; } // game hours passed (cooldowns)
const UNIT_SEC = { rounds: 10, minutes: 60, hours: 3600, days: 108000 }; // v.0048: a round is 10 seconds and a dungeon day is 30 hours (p. 63)
const clockSec = () => num(state.clock.value) * (UNIT_SEC[state.clock.unit] || 3600);
function fmtDur(sec) {
  sec = Math.max(0, Math.round(sec)); const d = Math.floor(sec / 108000), h = Math.floor(sec % 108000 / 3600) /* v.0048: 30-hour dungeon days */, m = Math.floor(sec % 3600 / 60), x = sec % 60, p = [];
  if (d) p.push(d + 'd'); if (h) p.push(h + 'h'); if (m && !d) p.push(m + 'm'); if (x && !d && !h) p.push(x + 's');
  return p.join(' ') || '0m';
}
const fmtCollapse = () => num(state.clock.value) > 0 ? fmtDur(clockSec()) : '—';
function passTime(sec, why, opts = {}) { // time moves the collapse clock down too
  state.time.elapsed = num(state.time.elapsed) + sec;
  if (!state.combat.active && opts.mend !== false) mendTime(sec); // v.0049: Mending (p. 95)
  if (num(state.clock.value) > 0) state.clock.value = Math.round(Math.max(0, clockSec() - sec) / (UNIT_SEC[state.clock.unit] || 3600) * 10000) / 10000;
  if (why) log(`${why} (+${fmtDur(sec)}).`);
}

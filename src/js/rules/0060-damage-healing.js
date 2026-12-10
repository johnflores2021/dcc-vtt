/* ---------- Damage & healing (p. 93–94) ---------- */
// opts: { type, ap (Armor-Piercing), debuff (ignores DR), mult }
function applyDamage(t, amount, opts = {}) {
  if (!t || t.dead) return `${t ? t.name : '?'} is already dead.`;
  const type = (opts.type || '').toLowerCase();
  // A Dying crawler doesn't lose slots: each damage instance ticks the countdown (p. 97)
  if (t.kind === 'crawler' && t.dying != null) {
    t.dying -= 1;
    if (t.dying <= 0) { t.dead = true; t.dying = 0; return `${t.name} was Dying and took damage — ${t.name} has died.`; }
    return `${t.name} is Dying: countdown drops to ${t.dying}.`;
  }
  let d = Math.max(0, Math.floor(num(amount) * (opts.mult || 1)));
  const steps = [`${d}`];
  if (!opts.debuff) { // v.0049: Armor-Piercing only gets through armor without Anti-Piercing (p. 95)
    const dr = (opts.ap ? apDR(t) : drOf(t)) + (opts.ap ? 0 : num(opts.drBonus));
    if (dr) { d = Math.max(0, d - dr); steps.push(`−${dr} ${opts.ap ? 'Anti-Piercing DR' : 'DR'} = ${d}`); } else if (opts.ap) steps.push('Armor-Piercing (no DR)'); }
  const types = String(opts.type || '').split(/\s*(?:\/|,|&|\+|\band\b)\s*/i).map(x => x.trim().toLowerCase()).filter(Boolean);
  if (types.length > 1) { // v.0049: mixed damage splits evenly; each part checks its own Immunity / Resistance / Vulnerability (p. 93–94)
    const base = Math.floor(d / types.length); let rem = d - base * types.length, sum = 0; const parts = [];
    for (const ty of types) { let p = base + (rem-- > 0 ? 1 : 0), tag = '';
      if (listOf(t.immune).includes(ty)) { p = 0; tag = ' immune'; } else { if (listOf(t.resist).includes(ty)) { p = Math.floor(p / 2); tag += ' ½'; } if (listOf(t.vuln).includes(ty)) { p *= 2; tag += ' ×2'; } }
      sum += p; parts.push(`${p} ${ty}${tag}`); }
    d = sum; steps.push(`split ${parts.join(' + ')} = ${d}`);
  } else if (type && listOf(t.immune).includes(type)) { d = 0; steps.push('Immune = 0'); }
  else {
    if (type && listOf(t.resist).includes(type)) { d = Math.floor(d / 2); steps.push(`½ Resist = ${d}`); }
    if (type && listOf(t.vuln).includes(type)) { d = d * 2; steps.push(`×2 Vulnerable = ${d}`); }
  }
  if (swarmOn(t) && opts.aoe && d > 0) { d = Math.ceil(d * 1.2); steps.push(`swarm ×1.2 = ${d}`); } // area attacks tear through a swarm
  const sv = slotValue(t);
  let lost = Math.min(t.hb, Math.floor(d / sv));
  if (swarmOn(t) && !opts.aoe && !opts.debuff) { const u = unitSlots(t), cur = ((t.hb - 1) % u) + 1; if (lost > cur) { lost = cur; steps.push('one swarm unit at most'); } }
  t.hb -= lost; if (t.hb > 0) swarmSync(t);
  let msg = `${t.name} takes ${steps.join(' → ')}${type ? ' ' + opts.type : ''} → ${lost} slot${lost === 1 ? '' : 's'} (slot = ${sv}). HB ${t.hb}/${t.hbSlots}.`;
  if (t.hb <= 0) {
    if (t.kind === 'mob') { t.dead = true; msg += ` ${t.name} is defeated.`; }
    else { t.dying = Math.max(1, statMod(st(t, 'con'))); msg += ` ${t.name} is Dying (${t.dying} rounds).`; }
  }
  return msg;
}
function heal(t, slots) {
  if (!t) return '';
  if (t.debuffs.some(d => d.name === 'The Taint') && slots > 0) return `${t.name} has The Taint and can't be healed.`;
  if (t.dead) return `${t.name} is dead.`;
  const before = t.hb; t.hb = clamp(t.hb + slots, 0, t.hbSlots);
  if (t.hb > 0) t.dying = null;
  return `${t.name} ${slots >= 0 ? 'heals' : 'loses'} ${Math.abs(t.hb - before)} slot(s). HB ${t.hb}/${t.hbSlots}.`;
}
function addDebuff(t, name, opts = {}) {
  const def = DEBUFFS[name]; if (!t || !def) return '';
  if (!opts.gm && !opts.aoe && swarmCCImmune(t, name)) return `${t.name} is a swarm: immune to single-target ${name}.`;
  // A second Minor/Major Injury becomes Long-Term (p. 96)
  if ((name === 'Minor Injury' || name === 'Major Injury') && t.debuffs.some(d => d.name === name)) {
    t.debuffs = t.debuffs.filter(d => d.name !== name);
    const lt = 'Long-Term ' + name;
    if (!t.debuffs.some(d => d.name === lt)) t.debuffs.push({ name: lt, stacks: 1, rounds: null });
    return `${t.name}: second ${name} → ${lt}.`;
  }
  const ex = t.debuffs.find(d => d.name === name);
  if (ex) {
    if (def.stack) { ex.stacks++; return `${t.name}: ${name} ×${ex.stacks}.`; }
    ex.rounds = def.rounds ?? null; return `${t.name} already has ${name} (not stackable).`;
  }
  t.debuffs.push({ name, stacks: 1, rounds: def.rounds ?? null });
  return `${t.name} gains ${name}.`;
}
// v.0245 (GM request): the round number everyone sees. Rounds with no Mob in the fight show as Round 0, and the first round
// with Mobs engaged is Round 1 (again after every lull). The app's own counter keeps running underneath (durations, cooldowns).
function rShow() { const c = state.combat; return !c || !c.active || c.round === 0 || c.quiet ? 0 : Math.max(1, c.round - num(c.roundBase)); }
function log(msg) { if (msg) state.log.push(`${state.combat.active ? 'R' + rShow() + ' ' : ''}${msg}`); }


/* ---------- v.0049: Debuffs that change what a crawler can do (Table 11, p. 97) ---------- */
const hasDebuff = (t, n) => !!(t && t.debuffs && t.debuffs.some(d => d.name === n));
function debuffBlock(t, kind) { // kind: 'attack' | 'move' | 'spell' | 'item' | 'evade' | 'other'
  if (!t || t.kind !== 'crawler') return '';
  if (hasDebuff(t, 'Paralyzed')) return `${t.name} is Paralyzed and can't take Actions.`;
  if (kind === 'spell' && hasDebuff(t, 'Muted')) return `${t.name} is Muted and can't cast Spells.`;
  if (state.combat.active && hasDebuff(t, 'Enraged') && !['attack', 'move'].includes(kind)) return `${t.name} is Enraged: Attack and Move Actions only.`;
  return '';
}
addDebuff = (orig => function (t, name, opts = {}) {
  if (t && t.kind === 'crawler' && state.combat.active && name === 'Shocked' && num(t.actions) > 0 && !t.dead) { t.actions--; return `${t.name} is Shocked and loses their next Action.`; }
  const out = orig(t, name, opts);
  if (t && state.combat.active && name === 'Paralyzed') t.actions = 0;
  return out;
})(addDebuff);
resetActions = (orig => function () {
  orig();
  state.tokens.forEach(t => {
    if (hasDebuff(t, 'Paralyzed')) t.actions = 0;
    if (hasDebuff(t, 'Shocked')) { t.actions = Math.max(0, num(t.actions) - 1); t.debuffs = t.debuffs.filter(d => d.name !== 'Shocked'); log(`${t.name} is Shocked and loses an Action this round.`); }
  });
})(resetActions);
useHotbar = (orig => function (t, i) { const h = t && t.hotbar[i]; const why = h && debuffBlock(t, h.type === 'spell' ? 'spell' : 'item'); if (why) { toast(why); return false; } return orig(t, i); })(useHotbar);
toHotbar = (orig => function (t, entry) { const why = state.combat.active && debuffBlock(t, 'item'); if (why) { toast(why); return false; } return orig(t, entry); })(toHotbar);
gearChangeOK = (orig => function (t, id, equipping) { const why = state.combat.active && equipping && debuffBlock(t, 'item'); if (why) { toast(why); return false; } return orig(t, id, equipping); })(gearChangeOK);
attackBlocked = (orig => function (c, k) { const why = c && k && debuffBlock(c, /\(Spell\)$/.test(k.name || '') ? 'spell' : 'attack'); return why || orig(c, k); })(attackBlocked);
// Roll-time Debuffs: Stunned (next Check), Queasy (next rolled Action), Staggered (next Action; an Attack at Disadvantage), Terrified and Sepsis (Attacks at Disadvantage)
function rollDebuffs(t, kind) {
  const dis = [], used = [];
  if (hasDebuff(t, 'Stunned')) { dis.push('Stunned'); used.push('Stunned'); }
  if (kind !== 'stat' && hasDebuff(t, 'Queasy')) { dis.push('Queasy'); used.push('Queasy'); }
  if (kind !== 'stat' && hasDebuff(t, 'Staggered')) { if (kind === 'attack') dis.push('Staggered'); used.push('Staggered'); }
  { const sp = (t.debuffs || []).find(d => d.name === 'Sepsis'); // v.0078: Sepsis Staggers the NEXT Action only ("as Staggered"); the Poison damage goes on until healed
    if (sp && !sp.stagDone && kind !== 'stat') { if (kind === 'attack') dis.push('Sepsis (Staggered)'); sp.stagDone = true; } }
  if (kind === 'attack' && hasDebuff(t, 'Terrified')) dis.push('Terrified');
  return { dis, used };
}
const useUpDebuffs = (t, used) => { if (!used.length) return; t.debuffs = t.debuffs.filter(d => !used.includes(d.name)); log(`${t.name}: ${used.join(', ')} ends.`); };
startRoll = (orig => function (opts) {
  const c = tok(opts && opts.crawlerId); if (!c || c.kind !== 'crawler') return orig(opts);
  const fx = rollDebuffs(c, opts.kind);
  const o = fx.dis.length ? { ...opts, modes: [...(opts.modes || []), 'dis'], modText: [opts.modText, `Disadvantage: ${fx.dis.join(', ')}`].filter(Boolean).join(' · ') } : opts;
  const err = orig(o); if (!err) useUpDebuffs(c, fx.used); return err;
})(startRoll);
debuffEffects = (orig => function (t) { const r = orig(t); if (t && t._rollDis) r.dis = true; r.hints = r.hints.filter(h => h === 'Blinded'); return r; })(debuffEffects);
evadeAll = (orig => function (c) {
  const why = debuffBlock(c, 'evade'); if (why) { toast(why); return false; }
  const fx = rollDebuffs(c, 'evade'); if (fx.dis.length) c._rollDis = true;
  try { const r = orig(c); if (r !== false) { if (fx.dis.length) log(`${c.name} Evades with Disadvantage (${fx.dis.join(', ')}).`); useUpDebuffs(c, fx.used); } return r; } finally { delete c._rollDis; }
})(evadeAll);
applyDamage = (orig => function (t, amount, opts) { // Terrified ends once you take at least 1 HB slot of damage
  const before = t && t.hb, out = orig(t, amount, opts);
  if (t && hasDebuff(t, 'Terrified') && num(before) - num(t.hb) >= 1) { t.debuffs = t.debuffs.filter(d => d.name !== 'Terrified'); return out + ` ${t.name} is no longer Terrified.`; }
  return out;
})(applyDamage);


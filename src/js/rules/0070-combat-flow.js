/* ---------- Combat flow ---------- */
function resetActions() { state.tokens.forEach(t => { t.actions = (t.dead || t.dying != null) ? 0 : actionsMax(t); t.favorUsed = false; }); }
function startCombat(surprise) {
  swapScene('combat');
  const c = state.combat; c.active = true; c.surprise = !!surprise; state.log = []; state.decls = []; state.pending = []; state.evades = {}; state.locked = {};
  if (surprise) { // Crawlers get one free Action before combat (p. 80)
    c.round = 0; c.step = 3;
    state.tokens.forEach(t => { t.actions = t.kind === 'crawler' && !t.dead && t.dying == null ? 1 : 0; t.favorUsed = false; });
    log('Surprise round: each crawler gets 1 free Action.');
  } else { c.round = 1; c.step = 0; resetActions(); log('Combat starts. Mobs act first.'); }
}
function cleanUp() { // Step 5 (p. 86, 96–97)
  for (const t of state.tokens) {
    if (t.dead) continue;
    for (const d of [...t.debuffs]) {
      const def = DEBUFFS[d.name];
      if (def && def.dmg) for (let i = 0; i < (d.stacks || 1); i++) {
        const r = rollExpr(def.dmg); if (!r) continue;
        const willDrop = t.kind === 'crawler' && t.dying == null && t.hb > 0 && t.hb - Math.floor(r.total / slotValue(t)) <= 0;
        log(`${d.name} on ${t.name}: ${def.dmg} = ${r.total} (${r.detail}).`);
        if (willDrop) { debuffSave(t, d.name, r.total, def.type || ''); break; } // v.0049: free Con Stat Check first (p. 97, 227)
        log(applyDamage(t, r.total, { type: def.type || '', debuff: true }));
      }
      if (d.rounds != null) { d.rounds--; if (d.rounds <= 0) { t.debuffs = t.debuffs.filter(x => x !== d); log(`${t.name}: ${d.name} ends.`); } }
    }
    for (const b of [...(t.buffs || [])]) if (b.rounds != null) { b.rounds--; if (b.rounds <= 0) { t.buffs = t.buffs.filter(x => x !== b); log(`${t.name}: ${b.name} ends.`); } }
    if (t.kind === 'crawler' && t.dying != null && !t.dead) {
      t.dying -= 1;
      if (t.dying <= 0) { t.dead = true; log(`${t.name} has died.`); } else log(`${t.name} is Dying: ${t.dying} round(s) left.`);
    }
  }
  const crawlersUp = state.tokens.some(t => t.kind === 'crawler' && !t.dead && t.dying == null);
  const mobsUp = state.tokens.some(t => t.kind === 'mob' && !t.dead && !t.hidden && inScene(t));
  if (state.tokens.some(t => t.kind === 'mob') && !mobsUp) log('All visible Mobs are down. Combat can end.');
  if (state.tokens.some(t => t.kind === 'crawler') && !crawlersUp) log('No crawler is standing.');
}
function newRoundState() { resetActions(); state.decls = []; state.pending = []; state.evades = {}; state.locked = {}; state.lastRoll = null; }
// Next phase: advance the highlighter AND run what the new phase does (p. 80–86)
function nextStep() {
  const c = state.combat;
  if (!c.active) { startCombat(false); return; }
  if (c.round === 0) { c.round = 1; c.step = 0; newRoundState(); log('Round 1 begins.'); return; }
  if (c.step === 0) { c.step = 1; log(`Declarations revealed: ${state.decls.filter(d => !d.resolved).length}. Crawlers may react.`); return; }
  if (c.step === 1) { c.step = 2; resolveAll(); return; }
  if (c.step === 2) { applyAllPending(); c.step = 3; log('Crawler Action Phase.'); return; }
  if (c.step === 3) { c.step = 4; cleanUp(); return; }
  c.round++; c.step = 0; newRoundState(); log(`Round ${Math.max(1, c.round - num(c.roundBase))} begins.`);
}
const pendingOpen = () => state.pending.some(p => p.targets.some(x => !x.applied));


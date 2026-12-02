/* ---------- v.0079: Pause combat — crawlers move around the battle map freely (no Steps, no Actions spent on moving)
   while the round and step stay where they were. Resume puts the fight back exactly there; a Mob attack declaration or
   any attack roll resumes it on its own. ---------- */
function combatPause() {
  const c = state.combat; if (!c.active || c.paused) return false;
  c.paused = { round: c.round, step: c.step }; c.active = false; drag = null;
  log(`⏸ Combat paused (Round ${c.round}, ${STEP_SHORT[c.step] || ''}): crawlers move freely until it resumes.`);
}
function combatResume(why) {
  const c = state.combat; if (!c.paused) return false;
  c.active = true; c.round = c.paused.round; c.step = c.paused.step; delete c.paused;
  state.tokens.forEach(t => { if (t.mv) t.mv = { round: c.round, used: 0, moves: 0, early: 0 }; }); // moving while paused doesn't count against this round
  log(`▶ Combat resumes${why ? ` (${why})` : ''}: Round ${c.round}, ${STEP_SHORT[c.step] || ''}.`);
}
act = (orig => function (name, id, el) {
  if (name === 'combatPause') { mutate(() => combatPause()); toast('⏸ Combat paused: crawlers can move freely. ▶ Resume combat when the fight is back on.'); return; }
  if (name === 'combatResume') { mutate(() => combatResume()); return; }
  if ((name === 'startCombat' || name === 'startSurprise' || name === 'endCombat') && state.combat.paused) { delete state.combat.paused; } // a fresh fight / ending it clears the pause
  return orig(name, id, el);
})(act);
nextStep = (orig => function () { if (state.combat.paused && !state.combat.active) return combatResume(); return orig(); })(nextStep); // the phase button resumes instead of starting over
declareAttack = (orig => function (m, atkIdx, targetId) { if (state.combat.paused && !state.combat.active) combatResume(`${m ? m.name : 'a Mob'} attacks`); return orig(m, atkIdx, targetId); })(declareAttack);
startRoll = (orig => function (opts) { if (opts && opts.kind === 'attack' && state.combat.paused && !state.combat.active) { const c = tok(opts.crawlerId); combatResume(`${c ? c.name : 'a crawler'} attacks`); } return orig(opts); })(startRoll);


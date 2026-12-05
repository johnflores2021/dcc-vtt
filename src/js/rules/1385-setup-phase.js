/* ---------- v.0159 (GM request): Step 0: Setup — every fight opens here ----------
   Starting combat (button, encounter, spotted sneak, reveal) now lands on Step 0: Setup instead of Step 1: Declare, so the GM
   can place, reveal and wake Mobs first. Moving on (Declare ▸, or Surprise round ▸ for a surprise) checks who can see whom and
   lets the Mob AI plan every Mob that's in the fight — so Mobs set up after combat opened aren't skipped.
   ⏮ Setup on the top bar goes back to Setup at any point: this round's declarations are cleared and Actions given back;
   HP, Debuffs and positions stay. Undo brings it back. */
startCombat = (orig => function () {
  if (!IS_PLAYER) state.combat.setup = true; // set before the rest runs, so nothing plans for the Mobs yet
  return orig.apply(this, arguments);
})(startCombat);
nextStep = (orig => function () {
  const c = state.combat;
  if (!IS_PLAYER && c.active && c.setup) {
    delete c.setup;
    try { engageScan(false); } catch (e) {}
    log(c.round === 0 ? 'Setup done. Surprise round: each crawler gets 1 free Action.' : `Setup done. Round ${c.round}, Step 1: Declare.`);
    if (c.round >= 1 && c.step === 0) mobAiPlanAll();
    return;
  }
  return orig.apply(this, arguments);
})(nextStep);
act = (orig => function (name, id, el) {
  if (name === 'combatSetup') {
    const c = state.combat; if (!c.active) return;
    return mutate(() => { c.setup = true; if (c.round >= 1) { c.step = 0; newRoundState(); } log('⏮ Back to Step 0: Setup.'); });
  }
  const r = orig.apply(this, arguments);
  if (name === 'endCombat') delete state.combat.setup;
  return r;
})(act);

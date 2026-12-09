/* ---------- v.0222 (GM request): leaving Step 0 (Setup) with no Mob in the fight goes straight to Step 4 (Act) ----------
   Same as a quiet round (v.0117): if nothing is engaged after the sight check, Declare / React / Resolve are skipped and the
   crawlers act. As soon as a Mob joins, the next round starts at Step 1 again. (A surprise round is left alone.) */
nextStep = (orig => function () {
  const c = state.combat, wasSetup = !IS_PLAYER && c.active && c.setup, r = orig.apply(this, arguments);
  if (wasSetup && !c.setup && c.active && c.round >= 1 && c.step === 0 && !fightingMobs().length) {
    state.decls = state.decls.filter(d => d.resolved); c.step = 3; c.quiet = true;
    log(`🌙 No Mobs are in the fight yet, so Round ${c.round} goes straight to Step 4 (Act).`);
  }
  return r;
})(nextStep);

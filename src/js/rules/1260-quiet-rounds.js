/* ---------- v.0117: quiet rounds (table ruling) ----------
   When no Mob is in the fight (all down, or all 💤 unaware), a new round skips Steps 1–3 and goes straight to
   Step 4 (Act): crawlers spend their 2 Actions as usual, and Clean Up still ticks (Debuff damage, Regeneration, Dying,
   durations). As soon as a Mob joins, the next round starts at Step 1 again. */
const fightingMobs = () => state.tokens.filter(m => m.kind === 'mob' && !m.dead && inScene(m) && !m.unaware);
nextStep = (orig => function () {
  const c = state.combat, r = orig.apply(this, arguments); // engagement's round-start scan runs inside, so a Mob that just spotted someone counts
  if (c.active && c.round > 0 && c.step === 0) {
    if (!fightingMobs().length) { c.step = 3; c.quiet = true; log(`🌙 Quiet round ${c.round}: no Mobs are in the fight, so the crawlers act (Steps 1–3 skipped).`); }
    else if (c.quiet) { delete c.quiet; log(`⚔️ Mobs are in the fight again: Round ${c.round} starts at Step 1.`); }
  }
  return r;
})(nextStep);
startCombat = (orig => function () { delete state.combat.quiet; return orig.apply(this, arguments); })(startCombat);
tidy = (orig => function () { const r = orig.apply(this, arguments); if (!state.combat.active || (state.combat.quiet && state.combat.step !== 3 && state.combat.step !== 4)) delete state.combat.quiet; return r; })(tidy);

/* ---------- v.0268 (GM note): on the TV and the decks, the hit waits for the dice too ----------
   Each screen keeps showing the target as it was (Health Bar, Dying, defeated) until its own damage count ends and the
   animation reaches the target. The screens that only get what players may see never got the "as it was" snapshot (it was
   stripped with the Mob's exact numbers), so there the damage and the death played at once, before the dice had rolled.
   They get it now, with a Mob's Health Bar as a percentage like everything else they see. And Dirt Clod lands when the clod
   does (about 1.6 s into its 2.3 s throw), not when it leaves the caster's hand. */
playerState = (orig => function () {
  const s = orig.apply(this, arguments), d = state.roll && state.roll.dmg, b = d && d.before;
  if (b && s.roll && s.roll.dmg) { const t = tok(b.id);
    s.roll.dmg.before = t && t.kind === 'mob' ? { ...b, hb: Math.round(100 * num(b.hb) / Math.max(1, num(t.hbSlots))) } : { ...b }; }
  return s;
})(playerState);
dmgImpactMs = (orig => function (d) {
  if (d && !state.fxOff && /dirt clod/i.test(String(d.name || ''))) return Math.round(DIRT_MS * DIRT_FLY);
  return orig.apply(this, arguments);
})(dmgImpactMs);

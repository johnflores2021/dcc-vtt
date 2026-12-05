/* ---------- v.0150 (table ruling): a Boss's or Elite's Actions = every crawler on the battle map (p. 64, 81) ----------
   Kept simple on purpose: every crawler token counts, whatever room they're in and whether they're up, Dying or dead.
   (v.0149's "has the Boss seen them" rule is gone.) The Boss's Inspect panel shows the count during a fight. */
const bossLike = t => t && t.kind === 'mob' && (t.tier === 'elite' || isBoss(t));
inspectMob = (orig => function (m) {
  const h = orig.apply(this, arguments); if (IS_PLAYER || !bossLike(m) || !state.combat.active) return h;
  return h + `<div class="sec"><h3>👑 Actions this round: ${actionsMax(m)}</h3><div class="muted small">One per crawler on the battle map.</div></div>`;
})(inspectMob);

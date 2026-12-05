/* ---------- v.0156 (GM request): while the dice card is up, other banners get out of its way ----------
   The phase announcements (SYSTEM AI // COMBAT …) and System notification banners fade out quickly whenever a roll card
   is showing, on every screen, so they never cover the dice. They come back as normal once the card closes. */
renderRollOverlay = (orig => function () {
  const r = orig.apply(this, arguments);
  try { const up = !!state.roll && getComputedStyle($('#rollCard')).display !== 'none'; document.body.classList.toggle('rollUp', up); } catch (e) {}
  return r;
})(renderRollOverlay);

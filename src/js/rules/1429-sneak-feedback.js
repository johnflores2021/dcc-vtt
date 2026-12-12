/* ---------- v.0219 (GM request): you can tell when a Stealth Check worked ----------
   • The moment a crawler becomes unnoticed (Sneak, 🤫 Open quietly): "🥷 Unnoticed" floats up from their token on every screen,
     and their deck says what it means. When they're found out, "👀 Spotted!" floats up instead.
   • While unnoticed: the token has a slow purple shimmer and the 🥷 badge (every screen), and the player's deck shows a
     🥷 Unnoticed pill with a reminder of what it does. */
let sneakPrev = null;
tidy = (orig => function () {
  const r = orig.apply(this, arguments); if (IS_PLAYER) return r;
  const now = new Set(state.tokens.filter(t => t.kind === 'crawler' && t.sneak && !t.dead).map(t => t.id));
  if (sneakPrev) {
    for (const id of now) if (!sneakPrev.has(id)) { const t = tok(id); floatText(t, '🥷 Sneaking', '#c4b5fd'); deckNote(t, "🥷 You're sneaking. Any Mob that gets a look at you rolls to notice you. Your first Attack on an unaware Mob has Advantage."); }
    for (const id of sneakPrev) if (!now.has(id)) { const t = tok(id); if (t && !t.dead && state.combat.active) { floatText(t, '👀 Spotted!', '#f87171'); deckNote(t, "👀 You've been noticed."); } }
  }
  sneakPrev = now; return r;
})(tidy);
if (IS_DECK) renderDeck = (orig => function () {
  const r = orig.apply(this, arguments);
  try { const t = tok(deckClaim()); let el = document.getElementById('sneakPill');
    if (t && t.sneak && !t.dead) { if (!el) { el = document.createElement('div'); el.id = 'sneakPill'; document.body.appendChild(el); }
      el.innerHTML = `<b>🥷 Sneaking</b><span>Mobs that see you roll to notice you · your first Attack on an unaware Mob has Advantage</span>`; }
    else if (el) el.remove(); } catch (e) {}
  return r;
})(renderDeck);
document.head.insertAdjacentHTML('beforeend', `<style>
  .token.sneaking .disc { animation: sneakShimmer 2.4s ease-in-out infinite }
  @keyframes sneakShimmer { 0%,100% { box-shadow: 0 0 0 2px #a78bfa, 0 0 10px rgba(167,139,250,.55); opacity: .62 } 50% { box-shadow: 0 0 0 3px #c4b5fd, 0 0 22px rgba(167,139,250,.95); opacity: .8 } }
  .token.sneaking::after { font-size: 17px; top: -12px; left: -12px }
  #sneakPill { position: fixed; top: 10px; left: 50%; transform: translateX(-50%); z-index: 8000; display: flex; flex-direction: column; align-items: center; gap: 1px;
    padding: 6px 14px; border-radius: 999px; background: rgba(46,16,101,.92); border: 1px solid #a78bfa; color: #ede9fe; font: 12px Inter, system-ui; box-shadow: 0 6px 20px rgba(0,0,0,.5); pointer-events: none }
  #sneakPill b { font-size: 13px } #sneakPill span { opacity: .85; font-size: 11px }
</style>`);

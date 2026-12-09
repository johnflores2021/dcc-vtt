/* ---------- v.0168 (GM request): a gentle glow on whatever a crawler can react to right now ----------
   A slow amber "breathing" glow (no flashing) on:
   • the player deck's Step 2: React bar while attacks are coming at that crawler and they haven't locked in
   • the deck's boxes that need a quick answer: their own roll waiting for a reveal / AI Favor, Intervene on an ally's roll or
     Near Miss, and Catch
   • the deck's ⚔️ Combat tab, when the player is on another tab and one of the above is waiting
   • on the GM screen, a crawler's "Incoming — react now" section while it still has attacks to Evade
   The glow keeps its rhythm across re-renders (no restart flicker), and with "reduce motion" turned on it's a steady outline. */
const RX_GLOW_MS = 2600;
function rxGlow(el) { if (!el) return; el.classList.add('rxNeed'); el.style.animationDelay = `-${Date.now() % RX_GLOW_MS}ms`; }
function rxMustReact(t) { // attacks aimed at t in React that it hasn't answered or locked in on
  const c = state.combat; if (!t || t.kind !== 'crawler' || t.dead || t.dying != null || !c.active || c.round < 1 || c.step !== 1 || c.setup) return false;
  if (isLocked(t)) return false;
  try { return incomingFor(t).some(x => !state.evades[`${x.d.id}:${t.id}`]); } catch (e) { return false; }
}
function rxAttentionDeck() {
  if (!IS_DECK) return; const me = tok(deckClaim()); if (!me) return;
  let any = false;
  if (rxMustReact(me)) { document.querySelectorAll('#deckApp .deckCall:not(.ok)').forEach(rxGlow); any = true; }
  document.querySelectorAll('#deckApp [data-a="rxReveal"], #deckApp [data-a="rxInterv"], #deckApp [data-a="rxPendInterv"], #deckApp [data-a="rxCatch"]').forEach(b => {
    if (b.disabled) return; const box = b.closest('.rxBox'); if (box) { rxGlow(box); any = true; } });
  if (any && deckTab !== 'combat') rxGlow(document.querySelector('#deckApp [data-deck="tab"][data-id="combat"]'));
}
function rxAttentionGM() {
  if (IS_PLAYER) return;
  document.querySelectorAll('#side [data-act="evadeAll"]').forEach(b => { const t = tok(b.dataset.id); if (t && rxMustReact(t)) rxGlow(b.closest('.sec')); });
}
renderDeck = (orig => function () { const r = orig.apply(this, arguments); try { rxAttentionDeck(); } catch (e) {} return r; })(renderDeck);
renderSide = (orig => function () { const r = orig.apply(this, arguments); try { rxAttentionGM(); } catch (e) {} return r; })(renderSide);
document.head.insertAdjacentHTML('beforeend', `<style>
  @keyframes rxNeedGlow { 0%, 100% { box-shadow: 0 0 0 0 rgba(245,158,11,0), 0 0 0 0 rgba(245,158,11,0) }
    50% { box-shadow: 0 0 0 2px rgba(245,158,11,.38), 0 0 16px 2px rgba(245,158,11,.22) } }
  .rxNeed { animation: rxNeedGlow ${RX_GLOW_MS}ms ease-in-out infinite; position: relative }
  .subtabs button.rxNeed { border-color: rgba(245,158,11,.7) }
  @media (prefers-reduced-motion: reduce) { .rxNeed { animation: none; box-shadow: 0 0 0 2px rgba(245,158,11,.45) } }
</style>`);

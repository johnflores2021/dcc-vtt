/* ---------- v.0398 (GM request): the deck's Inspect tab opens on your target ----------
   Inspect shows the crawler's current target, or the last one they targeted, never the crawler themselves by default:
   whoever they last attacked, cast at, healed, intimidated… from this deck (or the GM rolled an attack for them at).
   • Opening the Inspect tab (or a new target being picked) goes back to that target.
   • Tapping a token on the map or a name in the picker still inspects that token until the tab is opened again.
   • With no target yet, or if it's gone (dead, hidden, another map), it shows the crawler, as before.
   Remembered per crawler for this window's session. */
const DK_TGT_KEY = 'dccvtt.deck.lastTgt';
const dkLastTgtAll = (() => { try { return JSON.parse(sessionStorage.getItem(DK_TGT_KEY)) || {}; } catch (e) { return {}; } })();
function dkNoteTarget(id) {
  const me = deckClaim(); if (!IS_DECK || !me || !id || id === me || !tok(id)) return;
  if (dkLastTgtAll[me] === id) return;
  dkLastTgtAll[me] = id; deckInsp = ''; // a new target: Inspect follows it
  try { sessionStorage.setItem(DK_TGT_KEY, JSON.stringify(dkLastTgtAll)); } catch (e) {}
}
const dkReqTarget = x => x && (x.target || x.targetId || x.tgt);
if (IS_DECK) {
  playerRequest = (orig => function (kind, crawlerId, extra) { try { dkNoteTarget(dkReqTarget(extra)); } catch (e) {} return orig.apply(this, arguments); })(playerRequest);
  dkSend = (orig => function (kind, extra) { try { dkNoteTarget(dkReqTarget(extra)); } catch (e) {} return orig.apply(this, arguments); })(dkSend);
  // an attack the GM rolled for this crawler counts too
  renderDeck = (orig => function () {
    try { const r = state.roll, me = deckClaim(); if (r && r.crawlerId === me && r.ctx && r.ctx.targetId) dkNoteTarget(r.ctx.targetId); } catch (e) {}
    return orig.apply(this, arguments);
  })(renderDeck);
  // opening the Inspect tab goes back to the target
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-deck="tab"][data-id="inspect"]'); if (b) deckInsp = ''; }, true);
}
deckInspectHTML = (orig => function (me) {
  if (!IS_DECK || !me || deckInsp) return orig.apply(this, arguments);
  const cur = typeof deckTgt !== 'undefined' && deckTgt && deckTgt !== me.id ? deckTgt : '', want = [cur, dkLastTgtAll[me.id]].map(tok)
    .find(x => x && x.id !== me.id && !x.hidden && inScene(x) && (x.kind === 'crawler' || (x.kind === 'mob' && !x.dead)));
  if (!want) return orig.apply(this, arguments);
  deckInsp = want.id; try { return orig.apply(this, arguments); } finally { deckInsp = ''; }
})(deckInspectHTML);

/* ---------- v.0223 (GM request): crawlers can end their turn early; the GM is asked to move on when everyone's done ----------
   • Deck (Step 4, Act): ✅ End my turn gives up the Actions they have left this round. The GM can do the same from a crawler's
     Inspect panel (handy for CPU or GM-run crawlers).
   • When every crawler in the fight is out of Actions (spent or ended), the GM gets a pop-up: "Everyone's done — move on to
     Step 5 (Clean Up)?" once per round. */
function endTurn(t) {
  const c = state.combat; if (!t || !c.active || c.step !== 3 || num(t.actions) < 1) return false;
  const n = num(t.actions); t.actions = 0; t.endedTurn = c.round;
  log(`✅ ${t.name} ends their turn${n ? ` (${n} Action${n > 1 ? 's' : ''} unused)` : ''}.`);
}
const endTurnBtn = (t, deck) => {
  const c = state.combat; if (!c.active || c.step !== 3 || c.setup || !t || t.dead || t.dying != null || num(t.actions) < 1) return '';
  return deck ? `<button class="sm endTurnBtn" data-deckendturn="1">✅ End my turn <span class="muted small">(${t.actions} AP unused)</span></button>`
    : `<button class="sm" data-act="endTurn" data-id="${t.id}">✅ End turn <span class="muted small">(${t.actions} AP unused)</span></button>`;
};
deckAtkHTML = (orig => function (t) { const b = endTurnBtn(t, true); return (b ? `<div class="row" style="justify-content:flex-end;margin:2px 0 6px">${b}</div>` : '') + orig.apply(this, arguments); })(deckAtkHTML);
inspectCrawler = (orig => function (t) { const h = orig.apply(this, arguments), b = IS_PLAYER ? '' : endTurnBtn(t, false); return b ? `<div class="row" style="justify-content:flex-end;margin:4px 0">${b}</div>` + h : h; })(inspectCrawler);
if (IS_DECK) document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-deckendturn]'); if (!b) return; e.preventDefault();
  const t = tok(deckClaim()); if (!t) return;
  if (!confirm(`End your turn? ${t.actions} Action${t.actions > 1 ? 's' : ''} will go unused.`)) return;
  deckSend('deckEndTurn', {});
});
handleRequest = (orig => function (m) {
  if (m && m.kind === 'deckEndTurn') { const t = deckClaimOK(m); if (t) mutate(() => { if (endTurn(t) === false) return false; }); return; }
  return orig(m);
})(handleRequest);
act = (orig => function (name, id) {
  if (name === 'endTurn') { const t = tok(id); if (t) mutate(() => { if (endTurn(t) === false) return false; }); return; }
  return orig.apply(this, arguments);
})(act);
// everyone's done → ask the GM once per round
let endAskedFor = '';
tidy = (orig => function () {
  const r = orig.apply(this, arguments); if (IS_PLAYER) return r;
  const c = state.combat; if (!c.active || c.step !== 3 || c.setup) return r;
  const crew = state.tokens.filter(t => t.kind === 'crawler' && inScene(t) && !t.dead && t.dying == null);
  const key = `${c.round}`;
  if (crew.length && crew.every(t => num(t.actions) < 1) && endAskedFor !== key && !state.roll) {
    endAskedFor = key;
    setTimeout(() => { if (state.combat.step !== 3 || `${state.combat.round}` !== key) return;
      openModal(`<div class="g-k">✅ STEP 4 · ACT</div><h2 class="g-t">Everyone's done</h2><div class="muted">All crawlers have used or ended their turn. Move on to Step 5 (Clean Up)?</div>
        <div class="row" style="margin-top:12px;gap:8px"><span class="grow"></span><button class="sm" data-close="1">Not yet</button><button class="sm pri" data-act="endTurnGo">Move on ▸</button></div>`); }, 600);
  }
  return r;
})(tidy);
act = (orig => function (name) {
  if (name === 'endTurnGo') { closeModal(); if (state.combat.step === 3) act('nextStep'); return; }
  return orig.apply(this, arguments);
})(act);

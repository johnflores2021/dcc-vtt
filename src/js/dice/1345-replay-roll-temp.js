/* ---------- v.0137 TEMPORARY (GM request, for testing): 🔁 Replay on the GM's roll card ----------
   Replays the whole show on this screen only (d20 spin → lock-in → Total count-up → result colour) with the same numbers.
   Nothing in the game changes and nothing is sent to the TV or decks. Delete this file to remove the button. */
rollCardHTML = (orig => function (r, gm) {
  const h = orig(r, gm); if (!gm || IS_PLAYER || !r || r.batch) return h;
  return h + `<div class="row rcBtns rcReplay"><button class="sm" data-replay="1" title="Testing: replay the dice, count-up and result on this screen (same numbers)">🔁 Replay</button></div>`;
})(rollCardHTML);
document.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('[data-replay]')) e.stopPropagation(); }, true); // not a map pan
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-replay]'); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const r = state.roll; if (!r) return;
  (DICE.tallyT || []).forEach(clearTimeout); DICE.tally = null; DICE.flashUntil = 0;
  diceThrow();
}, true);

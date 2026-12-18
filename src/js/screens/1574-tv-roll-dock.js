/* ---------- v.0467 (GM request): on the TV the roll card sits in the side bar ----------
   Like the decks (v.0396), the TV (#player) no longer floats the roll card over the map, where it covered the fight. While a
   roll is open the same #rollCard element is moved into the TV's side bar, right under the Round box, so the 3D dice still fly
   to it and nothing hides the board. No roll open: the card is parked out of sight. Only the TV: the GM screen keeps its card,
   the decks have their own 🎲 Rolls box. */
function tvRollDock() {
  const rc = document.getElementById('rollCard'), hud = document.getElementById('hud');
  if (!IS_TV || !rc || !hud) return;
  const slot = hud.querySelector('.tvRollSlot');
  if (state.roll && slot) { if (rc.parentNode !== slot) slot.appendChild(rc); rc.classList.add('tvDocked'); rc.classList.remove('tvParked'); slot.classList.add('on'); }
  else { if (rc.parentNode !== document.body) document.body.appendChild(rc); rc.classList.add('tvDocked', 'tvParked'); }
}
if (IS_TV) {
  renderHud = (orig => function () {
    const rc = document.getElementById('rollCard'); if (rc && rc.parentNode !== document.body) document.body.appendChild(rc); // keep it safe while the side bar redraws
    const res = orig.apply(this, arguments);
    const hud = document.getElementById('hud');
    if (hud && !hud.querySelector('.tvRollSlot')) {
      const s = document.createElement('div'); s.className = 'tvRollSlot';
      const secs = hud.querySelectorAll('.sec'), round = state.combat.active ? secs[1] : secs[0]; // under the Round box (or the clock out of combat)
      if (round) round.after(s); else hud.prepend(s);
    }
    try { tvRollDock(); } catch (e) { console.warn('tv roll dock', e); } return res;
  })(renderHud);
  renderRollOverlay = (orig => function () { const res = orig.apply(this, arguments); try { tvRollDock(); } catch (e) {} return res; })(renderRollOverlay);
}
document.head.insertAdjacentHTML('beforeend', `<style>
  .tvRollSlot { margin: 0 0 12px } .tvRollSlot:empty { display: none }
  #rollCard.tvParked { display: none !important }
  #rollCard.tvDocked:not(.tvParked) { position: relative !important; top: auto !important; left: auto !important; right: auto !important; bottom: auto !important; transform: none !important;
    width: auto !important; max-width: none !important; margin: 0 !important; padding: 10px 10px 12px !important; display: block !important; animation: none !important; z-index: auto }
  #rollCard.tvDocked .rc-row { display: grid !important; grid-template-columns: 1fr; justify-items: center; gap: 4px; text-align: center }
  #rollCard.tvDocked .rc-row .rc-rl, #rollCard.tvDocked .rc-row .rc-rt { white-space: normal; max-width: 100% }
  #rollCard.tvDocked .rc-dice { flex-wrap: wrap; justify-content: center }
</style>`);

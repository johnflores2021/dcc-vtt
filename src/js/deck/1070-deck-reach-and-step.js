/* ---------- v.0078: movement — the deck shows its own crawler's reach; a 10 ft Step in Step 2 (React) ---------- */
let dkStepMode = false;
function fieldFor() { // whose movement reach to draw when nothing is being dragged: on a deck, its own crawler in Step 2 (Step button) and Step 4
  if (!IS_DECK) return ''; const me = tok(deckClaim()), c = state.combat; if (!me || me.kind !== 'crawler' || !c.active || c.round === 0) return '';
  if (c.step === 3) return me.id;
  if (c.step === 1 && dkStepMode && !me.planStep) return me.id;
  return '';
}
function deckStepBtn(t, locked) {
  const c = state.combat; if (!c.active || c.step !== 1 || t.dying != null || t.dead) return '';
  if (t.planStep) return `<button data-dkstep="cancel" title="Your Step happens after the Mob attacks resolve">🦶 Step planned · Cancel</button>`;
  if (t.debuffs.some(d => ['Stiff Legs', 'Held', 'Terrified'].includes(d.name))) return '';
  return `<button class="${dkStepMode ? 'pri' : ''}" data-dkstep="on" title="Plan a 10 ft Step. It happens after the Mob attacks resolve.">🦶 Step 10 ft</button>`;
}
if (IS_DECK) document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-dkstep]'); if (!b || b.disabled) return;
  if (b.dataset.dkstep === 'cancel') { dkSend('deckStepCancel', {}); return; }
  dkStepMode = !dkStepMode;
  if (dkStepMode) { const n = $('#deckToast'); if (n) { n.textContent = '🦶 Drag your token up to 10 ft (the green area). It moves after the attacks resolve.'; n.classList.add('on'); setTimeout(() => n.classList.remove('on'), 3500); }
    if (!dkWide()) { dkMapView = true; dkLayout(); } }
  renderDeck(); renderBoard();
});
handleRequest = (orig => function (m) {
  if (m && m.kind === 'deckStepCancel') { const t = deckClaimOK(m); if (!t) return; if (t.planStep) mutate(() => { delete t.planStep; log(`${t.name} cancels their planned Step.`); }); else commit(); return; }
  return orig(m);
})(handleRequest);


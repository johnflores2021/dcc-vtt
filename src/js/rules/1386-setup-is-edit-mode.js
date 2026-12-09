/* ---------- v.0166 (GM request): Step 0: Setup works like ✏️ Edit mode ----------
   When a fight opens on Setup (or the GM goes ⏮ back to Setup), the app switches into Edit mode for you:
   • tokens drag anywhere (walls and taken squares don't stop them, traps don't fire), with no declarations or Action cost
   • the building tools and the Objects / Traps / Library / Map / Assets tabs are there
   • the TV and player decks keep the last live view, so players don't watch Mobs being placed; their moves wait
   Moving on to Declare ▸ (or Surprise round ▸) sends everything live and leaves Edit mode. Ending combat during Setup does too.
   If you were already in Edit mode before Setup began, the app leaves it alone: you go live yourself as usual. */
function setupEditEnter() {
  if (IS_PLAYER || editOn()) return;
  editFreeze(); editSnap = { json: JSON.stringify(state), map: mapImage, mode: state.mode };
  boardMode = null; state.edit = { on: true, since: Date.now(), bySetup: true };
  log('✏️ Setup: Edit mode is on. Place and move anything; players see it when you move on to Declare.');
}
function setupEditLeave() {
  if (IS_PLAYER || !editOn() || !state.edit.bySetup) return;
  editPublish(true);
}
startCombat = (orig => function () {
  const r = orig.apply(this, arguments);
  if (!IS_PLAYER && state.combat.active && state.combat.setup) setupEditEnter();
  return r;
})(startCombat);
nextStep = (orig => function () {
  const c = state.combat, wasSetup = !IS_PLAYER && c.active && !!c.setup;
  const r = orig.apply(this, arguments);
  if (wasSetup && !c.setup) setupEditLeave();
  return r;
})(nextStep);
act = (orig => function (name, id, el) {
  if (name === 'endCombat' && state.combat.setup) setupEditLeave();
  const r = orig.apply(this, arguments);
  if (name === 'combatSetup' && state.combat.active && state.combat.setup) { setupEditEnter(); commit(); }
  return r;
})(act);

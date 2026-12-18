/* ---------- v.0081: Battle map setup — the GM places tokens anywhere (walls, doors and taken squares don't stop them, traps don't
   fire, nothing costs time). Players can't move while it's on. Starting combat turns it off. ---------- */
const setupOn = () => editOn() || (!!state.setupMode && state.mode === 'combat' && !state.combat.active); // v.0098: ✏️ Edit mode does this too
moveRules = (orig => function (t, d, alt) { if (setupOn()) return true; return orig(t, d, alt); })(moveRules);
trapsCheck = (orig => function () { if (setupOn()) { (state.objects || []).forEach(o => { if (o.trap) delete o.trap.inside; }); for (const k of Object.keys(trapLast)) delete trapLast[k]; return; } return orig(); })(trapsCheck);
/* v.0440 (GM report: crawlers could move their pieces in the combat Setup step, before the fight had started): decks can't move
   a crawler while the GM is setting up (Edit, 🧩 Setup, or combat Step 0 Setup); the GM still places everyone. */
deckMoveCrawler = (orig => function (t, x, y) { if (setupOn() || (state.combat.active && state.combat.setup)) return deckNote(t, 'The GM is setting up the battle map. Hang on.');
  if (state.combat.active && state.combat.round > 0 && state.combat.step === 4) return deckNote(t, 'Clean Up: no moving now. Crawlers move in Step 4 (Act).'); // v.0451 (GM report: crawlers could still move outside their phase)
  return orig(t, x, y); })(deckMoveCrawler);
act = (orig => function (name, id, el) {
  if (name === 'setupToggle') { mutate(() => { state.setupMode = !state.setupMode; log(state.setupMode ? '🧩 Setup: tokens go anywhere (walls don\'t block, traps don\'t fire).' : '🧩 Setup done.'); }); toast(state.setupMode ? '🧩 Setup on: drag tokens anywhere. Click Setup again when you\'re done.' : '🧩 Setup off: walls block again.'); return; }
  if ((name === 'startCombat' || name === 'startSurprise') && state.setupMode) { state.setupMode = false; log('🧩 Setup done.'); }
  return orig(name, id, el);
})(act);
renderTopbar = (orig => function () {
  orig(); if (IS_PLAYER) return; let b = $('#setupBtn');
  const start = $('#topbar [data-act="startCombat"]');
  if (state.mode !== 'combat' || state.combat.active || !start) { if (b) b.remove(); return; }
  if (!b || b.nextElementSibling !== start) { if (b) b.remove(); b = document.createElement('button'); b.id = 'setupBtn'; b.dataset.act = 'setupToggle'; start.parentNode.insertBefore(b, start); }
  b.className = 'tb-btn' + (state.setupMode ? ' amber' : ''); b.textContent = state.setupMode ? '🧩 Setup: ON' : '🧩 Setup';
  b.title = 'Place tokens anywhere: walls, doors and taken squares don\'t block, traps don\'t fire. Players can\'t move meanwhile.';
})(renderTopbar);


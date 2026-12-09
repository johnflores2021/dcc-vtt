/* ---------- v.0164 (GM request): clearing the dead ----------
   Dead Mobs stay on the map as bodies (they don't block movement or sight, and they can still be looted) until the GM clears them:
   • 💀 Clear dead (N) on the top bar: removes every dead Mob on the map you're looking at. Asks first if any
     haven't been looted yet.
   • 🗑 Remove body on a dead Mob's card in the token list, or select / target a dead Mob and press Delete.
   • End combat clears bodies that were already looted. Unlooted ones stay so they can still be looted.
   Crawlers are never removed automatically: a dead crawler stays on the map and in the roster until the GM deletes them.
   Undo brings anything back. */
const deadBodies = () => state.tokens.filter(t => t.kind === 'mob' && t.dead && inScene(t));
function removeBodies(list, word = 'bod') {
  if (!list.length) return 0;
  const ids = new Set(list.map(t => t.id));
  state.tokens = state.tokens.filter(t => !ids.has(t.id));
  if (ids.has(state.sel.attacker)) state.sel.attacker = null;
  if (ids.has(state.sel.target)) state.sel.target = null;
  state.tokens.forEach(t => { if (Array.isArray(t.advVs)) t.advVs = t.advVs.filter(id => !ids.has(id)); });
  log(list.length === 1 ? `Removed the body of ${list[0].name}.` : `Cleared ${list.length} ${word}ies from the map.`);
  return list.length;
}
function clearDeadBtn(top) {
  if (IS_PLAYER) return '';
  const n = deadBodies().length; if (!n) return '';
  return `<button class="${top ? 'tb-btn' : 'sm'}" data-act="clearDead" data-cleardead="1" title="Remove every dead Mob from this map. Undo (Ctrl+Z) brings them back.">💀 Clear dead (${n})</button>`;
}
function placeClearDead() { // on the top bar: after End / Start combat if they're there, otherwise before Help
  const bar = $('#topbar'); if (!bar) return;
  bar.querySelectorAll('[data-cleardead]').forEach(b => b.remove());
  const html = clearDeadBtn(true); if (!html) return;
  const after = bar.querySelector('[data-act="endCombat"]') || bar.querySelector('[data-act="startSurprise"]') || bar.querySelector('[data-act="startCombat"]');
  if (after) return after.insertAdjacentHTML('afterend', html);
  const help = bar.querySelector('[data-tour="help"]'); if (help) help.insertAdjacentHTML('beforebegin', html);
}
renderTopbar = (orig => function () { const r = orig.apply(this, arguments); if (!IS_PLAYER) placeClearDead(); return r; })(renderTopbar);
act = (orig => function (name, id) {
  if (name === 'rmBody') { const t = tok(id); if (t && t.kind === 'mob' && t.dead) mutate(() => { removeBodies([t]); }); return; }
  if (name === 'clearDead') {
    const all = deadBodies(); if (!all.length) return toast('No dead Mobs on this map.');
    const unlooted = all.filter(t => !t.looted);
    if (unlooted.length && !confirm(`${unlooted.length} of these bodies haven't been looted yet (${unlooted.map(t => t.name).join(', ')}).\n\nClear all ${all.length} anyway? Undo can bring them back.`)) return;
    return mutate(() => { removeBodies(all, 'dead bod'); });
  }
  if (name === 'endCombat') { const gone = deadBodies().filter(t => t.looted); if (gone.length) removeBodies(gone, 'looted bod'); }
  return orig.apply(this, arguments);
})(act);
// the dead Mob's card in the token list gets a Remove body button next to Edit
renderSide = (orig => function () {
  const r = orig.apply(this, arguments); if (IS_PLAYER) return r;
  document.querySelectorAll('#side .tokCard [data-act="edit"]').forEach(b => {
    const t = tok(b.dataset.id); if (!t || t.kind !== 'mob' || !t.dead || b.previousElementSibling && b.previousElementSibling.dataset.act === 'rmBody') return;
    b.insertAdjacentHTML('beforebegin', `<button class="sm warn" data-act="rmBody" data-id="${t.id}" title="Remove this body from the map (Undo brings it back)">🗑 Remove body</button>`);
  });
  return r;
})(renderSide);
if (!IS_PLAYER) document.addEventListener('keydown', e => {
  if (e.key !== 'Delete' && e.key !== 'Backspace') return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName)) return;
  if (boardMode) return; // props, walls and other board tools use Delete for themselves
  const b = [state.sel.target, state.sel.attacker].map(tok).find(t => t && t.kind === 'mob' && t.dead && inScene(t)); if (!b) return;
  e.preventDefault(); act('rmBody', b.id);
});

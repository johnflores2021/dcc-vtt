/* ---------- v.0204 (GM request): remove Mob tokens you don't want, alive or dead ----------
   • 🗑 on every Mob's card in the token list (dead ones keep 🗑 Remove body).
   • 🗑 Remove from map at the bottom of a Mob's Inspect panel.
   • Select or target a Mob on the map and press Delete (asks first for a living one).
   Undo (Ctrl+Z) brings it back. Crawlers are never removed this way. */
function removeMob(id) {
  const t = tok(id); if (!t || t.kind !== 'mob') return;
  mutate(() => {
    state.tokens = state.tokens.filter(x => x.id !== id);
    if (state.sel.attacker === id) state.sel.attacker = null; if (state.sel.target === id) state.sel.target = null;
    state.tokens.forEach(x => { if (Array.isArray(x.advVs)) x.advVs = x.advVs.filter(v => v !== id); });
    if (openTok === id) openTok = null;
    log(`Removed ${t.name} from the map.`);
  });
  toast(`🗑 Removed ${t.name}. Undo (Ctrl+Z) brings it back.`);
}
act = (orig => function (name, id) {
  if (name === 'rmMob') { removeMob(id); return; }
  return orig.apply(this, arguments);
})(act);
renderSide = (orig => function () {
  const r = orig.apply(this, arguments); if (IS_PLAYER) return r;
  document.querySelectorAll('#side .tokCard [data-act="edit"]').forEach(b => {
    const t = tok(b.dataset.id); if (!t || t.kind !== 'mob' || t.dead) return;
    const p = b.previousElementSibling; if (p && p.dataset.act === 'rmMob') return;
    b.insertAdjacentHTML('beforebegin', `<button class="sm warn" data-act="rmMob" data-id="${t.id}" title="Remove ${esc(t.name)} from the map (Undo brings it back)">🗑</button>`);
  });
  return r;
})(renderSide);
inspectMob = (orig => function (m) {
  return orig.apply(this, arguments) + `<div class="sec"><div class="row"><span class="muted small grow">Not using this one? Undo brings it back.</span><button class="sm warn" data-act="rmMob" data-id="${m.id}">🗑 Remove from map</button></div></div>`;
})(inspectMob);
if (!IS_PLAYER) document.addEventListener('keydown', e => {
  if (e.key !== 'Delete' && e.key !== 'Backspace') return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName)) return;
  if (boardMode || e.defaultPrevented) return; // dead bodies are handled by Clear the dead; board tools use Delete themselves
  const m = [state.sel.target, state.sel.attacker].map(tok).find(t => t && t.kind === 'mob' && !t.dead && inScene(t)); if (!m) return;
  e.preventDefault(); if (confirm(`Remove ${m.name} from the map? Undo brings it back.`)) removeMob(m.id);
});

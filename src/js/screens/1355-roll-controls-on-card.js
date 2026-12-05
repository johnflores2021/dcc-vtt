/* ---------- v.0144 (GM request): the GM runs rolls from the roll card in the middle of the map ----------
   Everything that used to be in the floating Rolls window — the open-roll chips, AI Favor reroll, Reveal result, Intervene,
   mishaps, Damage Effect, Roll damage, Done — now sits under the roll card on the GM screen. The TV and decks see only the card. */
function rollControlsHTML() {
  const rs = allRolls(), r = state.roll; if (!rs.length) return '';
  const chips = rs.length > 1 ? `<div class="row chips rcChips">${rs.map(x => { const c = tok(x.crawlerId);
    return `<button class="sm ${r === x ? 'pri' : ''}" data-act="dockFocus" data-id="${x.id}" title="${esc(x.label)}">${esc(c ? c.name.split(' ')[0] : '?')} · ${esc(x.batch ? 'Evade' : String(x.label).replace(/ vs .*/, ''))}${x.revealed ? ' ✓' : ''}</button>`; }).join('')}</div>` : '';
  let body = '';
  if (r) {
    const keep = rollCardHTML; rollCardHTML = () => ''; // the card itself is already above; take only its controls
    try { body = rollSectionFull(); } finally { rollCardHTML = keep; }
    body = body.replace(/^<div class="sec"[^>]*><h3>Active roll<\/h3><div style="text-align:center"><\/div>/, '').replace(/<\/div>\s*$/, '');
  }
  return chips || body ? `<div class="rcCtl">${chips}${body}</div>` : '';
}
renderRollOverlay = (orig => function () {
  if (IS_PLAYER) return orig.apply(this, arguments);
  const el = $('#rollCard'), r = state.roll; if (!el) return;
  el.style.display = r ? 'block' : 'none';
  if (!r) { el.innerHTML = ''; el.__sig = ''; return; }
  const h = rollCardHTML(r, true) + rollControlsHTML(); if (h === el.__sig) return;
  const a = document.activeElement; if (a && el.contains(a) && (a.tagName === 'SELECT' || a.tagName === 'INPUT')) return; // don't yank a menu out from under the GM
  el.innerHTML = h; el.__sig = h;
})(renderRollOverlay);
if (!IS_PLAYER) {
  ['pointerdown', 'wheel', 'dblclick'].forEach(k => document.addEventListener(k, e => { if (e.target.closest && e.target.closest('#rollCard .rcCtl')) e.stopPropagation(); }, true)); // not a map pan
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#rollCard .rcCtl [data-act]'); if (!b || b.disabled) return; act(b.dataset.act, b.dataset.id, b); });
  document.addEventListener('change', e => { const el = e.target; if (el && el.closest && el.closest('#rollCard .rcCtl') && el.dataset.fxsel && state.roll) mutate(() => { state.roll.ctx.effect = el.value; }); });
}

/* ---------- v.0143 (GM request): the round recap lives behind a 📜 Recap button in the top bar ----------
   v.0144: the floating window is now only the recap, shown only when 📜 Recap (next to the Explore/Battle switch) is on.
   Running rolls (Reveal, AI Favor, Intervene, mishaps, damage, Done) moved to the roll card in the middle of the map. */
let recapOpen = false;
// v.0144: the window is the recap only (rolls are run from the roll card over the map), shown only when 📜 Recap is on
function recapDockHTML() {
  const rec = (state.recaps || []).slice().reverse(), cur = rec.find(r => r.id === recapPick) || rec[0];
  const head = `<div class="dockH"><b>📜 Recap</b><span class="grow"></span><button class="sm" data-act="recapToggle">Close</button></div>`;
  if (!cur) return head + `<div class="muted small">No round recaps yet. One is written at the end of each combat round.</div>`;
  return head + `<div class="row"><select class="grow" data-recap="1">${rec.map(r => `<option value="${r.id}" ${r.id === cur.id ? 'selected' : ''}>${esc(r.title)}</option>`).join('')}</select></div>
    <div class="recapList">${cur.lines.map(l => `<div class="recapRow ${/spots|reveals|dies|down|Critical|SMUSH|CRIT/i.test(l) ? 'hi' : ''}">${esc(l)}</div>`).join('')}</div>`;
}
renderRollDock = (orig => function () {
  if (IS_PLAYER) return;
  let el = $('#rollDock');
  if (!recapOpen) { if (el) el.remove(); dockSig = ''; return; }
  const h = recapDockHTML();
  if (!el) { el = document.createElement('div'); el.id = 'rollDock'; ($('#wrap') || document.body).appendChild(el); ['pointerdown', 'wheel', 'dblclick'].forEach(k => el.addEventListener(k, e => e.stopPropagation())); }
  if (h !== dockSig) { const a = document.activeElement; if (a && el.contains(a) && a.tagName === 'SELECT') return; el.innerHTML = h; dockSig = h; }
})(renderRollDock);
function recapBtnHTML() {
  const n = (state.recaps || []).length;
  return `<button class="tb-mini wide tb-recap ${recapOpen ? 'on' : ''}" data-act="recapToggle" title="Round recaps${n ? ` (${n})` : ''}: show or hide the window">📜 Recap</button>`;
}
renderTopbar = (orig => function () {
  const r = orig.apply(this, arguments); if (IS_PLAYER) return r;
  const sl = document.querySelector('#topbar .tb-slider');
  const old = document.querySelector('#topbar .tb-recap'); if (old) old.outerHTML = recapBtnHTML(); else if (sl) sl.insertAdjacentHTML('afterend', recapBtnHTML());
  return r;
})(renderTopbar);
act = (orig => function (name, id, el) {
  if (name === 'recapToggle') {
    recapOpen = !recapOpen;
    if (recapOpen) { const rec = state.recaps || []; recapPick = rec.length ? rec[rec.length - 1].id : ''; }
    dockSig = ''; renderRollDock(); renderTopbar(); return;
  }
  if (name === 'dockRecapClose') { const res = orig.apply(this, arguments); recapOpen = false; dockSig = ''; renderRollDock(); renderTopbar(); return res; }
  return orig.apply(this, arguments);
})(act);

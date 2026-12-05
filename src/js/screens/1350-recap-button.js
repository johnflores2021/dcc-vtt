/* ---------- v.0143 (GM request): the round recap lives behind a 📜 Recap button in the top bar ----------
   The floating Rolls/Recap window no longer pops up on its own for a recap. It shows while a roll is open (you still
   reveal and apply rolls there), and otherwise only when you press 📜 Recap next to the Explore/Battle switch.
   Press it again (or Close) to hide it. */
let recapOpen = false;
renderRollDock = (orig => function () {
  if (IS_PLAYER) return orig.apply(this, arguments);
  const rollsOpen = allRolls().length > 0;
  if (!rollsOpen && !recapOpen) { const el = $('#rollDock'); if (el) el.remove(); dockSig = ''; return; }
  if (recapOpen && !rollsOpen && !dockHTML()) { // opened with nothing to show yet
    let el = $('#rollDock'); if (!el) { el = document.createElement('div'); el.id = 'rollDock'; ($('#wrap') || document.body).appendChild(el); }
    el.innerHTML = `<div class="dockH"><b>📜 Recap</b><span class="grow"></span><button class="sm" data-act="recapToggle">Close</button></div><div class="muted small">No round recaps yet. One is written at the end of each combat round.</div>`; dockSig = ''; return;
  }
  return orig.apply(this, arguments);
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
    if (recapOpen) { const rec = state.recaps || []; if (rec.length && !allRolls().length) { state.dockTab = 'recap'; recapPick = rec[rec.length - 1].id; } }
    dockSig = ''; renderRollDock(); renderTopbar(); return;
  }
  if (name === 'dockRecapClose') { const res = orig.apply(this, arguments); recapOpen = false; dockSig = ''; renderRollDock(); renderTopbar(); return res; }
  return orig.apply(this, arguments);
})(act);

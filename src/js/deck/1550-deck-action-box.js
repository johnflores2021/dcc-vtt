/* ---------- v.0370 (GM request): the deck's Skills + Attacks box ----------
   On the player deck's ⚔️ Combat tab, the icon rows are grouped into one framed box with two labelled rows:
     • SKILLS (top): the hotkeys (Sneak, Hide, Double Tap, Torch orb…) and then the crawler's non-attack Skills
       (what the old 🛠 Skills tab showed). Always visible, so the Skills tab button is gone.
     • ATTACKS (bottom): the ⚡ Hotlist / 📚 Everything else / 💚 Healing switch and the attack icons it shows, as before.
   Explosives hotkeys are attacks, so they move down into the Attacks row.
   v.0371: in a fight the action bar (📣 Call a Play, Tactics, Intervene, pet Command…) joins the Skills row too, and a name that
   shows twice keeps one button; 🌍 Around you and 🔎 Look for Clues stay outside, just under the box.
   v.0372: an ⚔️ Attacks / 🛠️ Skills switch at the top shows one row at a time (remembered per device), and ✅ End my turn
   moves below the Bomb Belt.
   Everything is moved, not rebuilt, so every button keeps its own clicks, hovers and pop-ups. */
renderDeck = (orig => function () {
  if (IS_DECK && deckAtkTab === 'skills') deckAtkTab = 'hot'; // the Skills tab is now the top row
  const r = orig.apply(this, arguments);
  if (!IS_DECK || deckTab !== 'combat') return r;
  try { deckActionBox(); } catch (e) { console.warn('deck action box', e); }
  return r;
})(renderDeck);
let deckActView = (() => { try { return localStorage.getItem('dccvtt.deckActView') || 'attacks'; } catch (e) { return 'attacks'; } })();
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-dkactview]'); if (!b) return;
  deckActView = b.dataset.dkactview; try { localStorage.setItem('dccvtt.deckActView', deckActView); } catch (x) {} renderDeck(); });
function deckActionBox() {
  const app = document.getElementById('deckApp'), body = app && app.querySelector('.deckBody'), t = tok(deckClaim()); if (!body || !t || body.querySelector('.dkActBox')) return;
  const hk = body.querySelector('.abWrap.hkWrap'), tabs = body.querySelector('.atkTabs');
  // v.0371: in a fight the action bar (Call a Play, Tactics, Intervene… and the hotkeys merged into it) joins the Skills row
  const rxBar = [...body.querySelectorAll('.abWrap:not(.icWrap):not(.hkWrap)')].find(w => !w.closest('.packsRow, .dkActBox'));
  const atkWraps = [...body.querySelectorAll('.abWrap.icWrap')].filter(w => !w.closest('.packsRow'));
  // anything that isn't part of an icon bar (e.g. 🌍 Around you) stays out of the box
  const strays = [];
  atkWraps.forEach(w => [...w.children].forEach(ch => { if (!ch.matches('.abBar, .abPop, [data-abpop]')) strays.push(ch); }));
  if (!hk && !tabs && !atkWraps.length) return;
  const box = document.createElement('div'); box.className = 'dkActBox';
  // --- Skills row: hotkeys (minus explosives) + non-attack Skills ---
  const tmp = document.createElement('div'); tmp.innerHTML = typeof skillsBarHTML === 'function' ? skillsBarHTML(t, true) : '';
  let sk = tmp.querySelector('.abWrap'); const skBar = sk && sk.querySelector('.abBar');
  const exp = hk ? [...hk.querySelectorAll('.abBtn[data-exthrow], .abBtn[data-inv="form"]')] : []; // explosives and weapon form switches are attack-side
  const hkBtns = hk ? [...hk.querySelectorAll('.abBtn')].filter(b => !b.hasAttribute('data-exthrow') && b.dataset.inv !== 'form') : [];
  if (!sk) { sk = document.createElement('div'); sk.className = 'abWrap icWrap'; sk.innerHTML = '<div class="abBar"></div>'; }
  const bar = sk.querySelector('.abBar') || sk;
  hkBtns.reverse().forEach(b => bar.prepend(b));
  if (rxBar) {
    const rb = [...rxBar.querySelectorAll('.abBtn')], rp = [...rxBar.querySelectorAll('[data-abpop]')];
    rb.reverse().forEach(b => bar.prepend(b)); rp.forEach(p => sk.appendChild(p));
    const holder = rxBar.parentElement; rxBar.remove(); if (holder && holder !== body && !holder.children.length) holder.remove();
  }
  // the same name twice (Tactics as a Call a Play button and as a Skill check): keep the first
  const seen = new Set(); [...bar.querySelectorAll('.abBtn')].forEach(b => { const k = (b.getAttribute('aria-label') || '').toLowerCase(); if (!k) return; if (seen.has(k)) { const pk = b.dataset.ab; b.remove(); if (pk) sk.querySelectorAll(`[data-abpop="${CSS.escape(pk)}"]`).forEach(p => p.remove()); } else seen.add(k); });
  const noSk = !skBar && tmp.querySelector('.muted');
  const skRow = document.createElement('div'); skRow.className = 'dkActRow skills';
  skRow.innerHTML = '<div class="dkActLab">Skills</div>';
  if (bar.children.length) skRow.appendChild(sk); else skRow.insertAdjacentHTML('beforeend', `<div class="muted small">${noSk ? esc(noSk.textContent) : 'Nothing to use right now.'}</div>`);
  if (hk) hk.remove();
  // --- Attacks row: the switch (no Skills button) + the attack icons ---
  const atRow = document.createElement('div'); atRow.className = 'dkActRow attacks';
  atRow.innerHTML = '<div class="dkActLab">Attacks</div>';
  const at = document.createElement('div'); at.className = 'dkActBody';
  if (tabs) { tabs.querySelectorAll('[data-dkatktab="skills"]').forEach(b => b.remove()); if (tabs.children.length > 1) at.appendChild(tabs); else tabs.remove(); }
  atkWraps.forEach(w => at.appendChild(w));
  if (exp.length) { let w = atkWraps.find(x => !x.hidden && !x.classList.contains('healWrap')); if (!w) { w = document.createElement('div'); w.className = 'abWrap icWrap'; w.innerHTML = '<div class="abBar"></div>'; at.appendChild(w); }
    const b2 = w.querySelector('.abBar') || w; exp.forEach(b => b2.appendChild(b)); }
  body.querySelectorAll(':scope > .muted').forEach(m => { if (/^No attacks\b/.test(m.textContent.trim())) m.remove(); });
  atRow.appendChild(at);
  // v.0457 (GM request): a third row, 🎒 Items: what's on the Hotlist (1498)
  const itRow = document.createElement('div'); itRow.className = 'dkActRow items';
  itRow.innerHTML = '<div class="dkActLab">Items</div>' + (typeof itemsBarHTML === 'function' ? itemsBarHTML(t) : '');
  // v.0372: one row at a time, picked with an Attacks / Skills switch at the top of the box
  const view = ['skills', 'items'].includes(deckActView) ? deckActView : 'attacks';
  const sw = document.createElement('div'); sw.className = 'dkActSwitch';
  sw.innerHTML = `<button class="${view === 'attacks' ? 'on' : ''}" data-dkactview="attacks">⚔️ Attacks</button><button class="${view === 'skills' ? 'on' : ''}" data-dkactview="skills">🛠️ Skills</button><button class="${view === 'items' ? 'on' : ''}" data-dkactview="items">🎒 Items</button>`;
  skRow.hidden = view !== 'skills'; atRow.hidden = view !== 'attacks'; itRow.hidden = view !== 'items';
  box.append(sw, skRow, atRow, itRow);
  const strayHome = document.createDocumentFragment(); strays.forEach(e => strayHome.appendChild(e));
  // where it goes: where the hotkeys / tabs were (top of the Combat tab's action area)
  const anchor = body.querySelector('.deckMapBox');
  const first = [...body.children].find(e => e.matches && e.matches('.muted.small') && /Attacks happen/.test(e.textContent));
  if (first) first.after(box); else if (anchor) anchor.before(box); else body.prepend(box);
  if (first) first.remove(); // v.0386 (GM request): no "Attacks happen in Step 4 (Act)." line
  box.after(strayHome);
  const endBtn = body.querySelector('[data-deckendturn]'), endRow = endBtn && (endBtn.closest('.deckBody > *') || endBtn);
  if (endRow && endRow !== box) { box.after(endRow); endRow.classList.add('dkEndTurnRow'); }
  // panels that were next to the action bar (e.g. 🔎 Look for Clues in a Boss fight) sit right under the box
  body.querySelectorAll(':scope > .rxWrap').forEach(w => { if (!w.children.length) w.remove(); else if (w.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING) box.after(w); });
}
document.head.insertAdjacentHTML('beforeend', `<style>
  .dkActBox { display: flex; flex-direction: column; gap: 8px; margin: 8px 0 12px; padding: 10px 10px 8px; border: 1px solid rgba(148,163,184,.25); border-radius: 12px; background: rgba(255,255,255,.02) }
  body.skinShow .dkActBox { border-color: transparent; border-image: url(assets/skin/show-frame-card.png) 46 fill / 20px / 3px stretch; border-radius: 0; background: transparent; padding: 12px 12px 10px }
  .dkActRow { display: flex; flex-direction: column; gap: 5px }
  .dkActRow + .dkActRow { padding-top: 8px; border-top: 1px solid rgba(34,211,238,.14) }
  .dkActRow[hidden] { display: none !important }
  .dkActRow .dkActLab { display: none }
  .dkActSwitch { display: grid; grid-template-columns: 1fr 1fr; gap: 6px }
  .dkActSwitch button { height: 38px; font-size: 13px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; display: flex; align-items: center; justify-content: center; gap: 6px }
  .dkActSwitch button img { width: 18px !important; height: 18px !important }
  .dkEndTurnRow { margin-top: 10px }
  .dkActLab { font: 800 11px var(--ui2, var(--hud)); letter-spacing: .16em; text-transform: uppercase; color: #67e8f9; text-shadow: 0 0 8px rgba(34,211,238,.45) }
  .dkActRow.attacks .dkActLab { color: #fda4af; text-shadow: 0 0 8px rgba(244,63,94,.45) }
  .dkActRow .abWrap { margin: 0 }
  .dkActRow .atkTabs { margin: 0 0 6px !important }
  .dkActBody { min-width: 0 }
</style>`);
// v.0381 (GM request): the 🌍 Around you box is retired. Everything in it lives elsewhere: doors open their menu from the map (Open,
// Peek, Listen, Knock, Barricade, Hold…), items on the ground are in the Inventory tab's "On the ground" strip, spotted traps are on
// the map, and the barricade objects only ever showed as info.
envHTML = () => '';

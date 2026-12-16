/* ---------- v.0183 (GM request): pick targets on the map ----------
   Clicking an attack or Spell icon no longer drops open a row of target buttons. Instead the board shows a dashed ghost line
   from the crawler to everything that attack can actually hit right now (in range and in line of sight; for heals, the allies
   it can reach), each target ringed. Click one of them on the map to attack / cast. Esc, right-click, or clicking the icon
   again cancels. If nothing is in reach, a note says so. Icons without targets (Skills, Torch…) still open their panel.
   Works on the GM screen and on the player deck (the deck switches to its map view to pick). */
let aim = null; // { key, src, cat, ids }
function aimButtons(key) { const pop = document.querySelector(`[data-abpop="${CSS.escape(key)}"]`); return pop ? [...pop.querySelectorAll('button[data-tgt]')] : []; }
const aimUsable = b => !b.disabled && !b.classList.contains('warn');
function aimHint(txt) {
  let el = document.getElementById('aimHint'); if (!txt) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'aimHint'; document.body.appendChild(el); }
  el.innerHTML = txt;
}
function aimStop(quiet) { if (!aim) return; const k = aim.key; aim = null; aimHint(''); document.querySelectorAll(`[data-ab="${CSS.escape(k)}"]`).forEach(b => b.classList.remove('aiming')); if (!quiet) renderBoard(); }
function aimStart(btn) {
  const key = btn.dataset.ab, all = aimButtons(key); if (!all.length) return false; // nothing to target: open the panel as usual
  if (aim && aim.key === key) { aimStop(); return true; }
  const ok = all.filter(aimUsable), name = (btn.querySelector('.abL') || {}).textContent || 'it';
  if (!ok.length) { aimStop(true); toast(all.some(b => !b.disabled) ? `No one in line of sight for ${name}.` : `${name} can't be used right now.`); return true; }
  aimStop(true); aim = { key, src: key.split(':')[0], cat: btn.dataset.cat || 'phys', ids: ok.map(b => b.dataset.tgt) };
  btn.classList.add('aiming');
  aimHint(`🎯 <b>${esc(name)}</b>: click a target on the map <span>(${ok.length} in reach · tap ${esc(name)} again or Esc to cancel)</span>`); // v.0373
  if (IS_DECK && typeof dkWide === 'function' && !dkWide()) { dkMapView = true; dkLayout(); }
  renderBoard(); return true;
}
function aimFire(id) {
  if (!aim || !aim.ids.includes(id)) return false;
  const b = aimButtons(aim.key).find(x => x.dataset.tgt === id && aimUsable(x)); aimStop(true);
  if (b) b.click(); renderBoard(); return true;
}
// icon clicks: aim first, panel only when the icon has no targets
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('.icWrap [data-ab], .abWrap [data-ab]'); if (!b) return;
  if (aimStart(b)) { e.stopImmediatePropagation(); e.preventDefault(); }
}, true);
// clicks on the board while aiming
document.addEventListener('pointerdown', e => {
  if (!aim || !e.target.closest) return;
  if (e.button === 2) { aimStop(); e.preventDefault(); return; }
  const tokEl = e.target.closest('#tokens .token'); if (!tokEl) return;
  if (aimFire(tokEl.dataset.id)) { e.stopImmediatePropagation(); e.preventDefault(); }
}, true);
document.addEventListener('contextmenu', e => { if (aim) { e.preventDefault(); aimStop(); } }, true);
document.addEventListener('keydown', e => { if (aim && e.key === 'Escape') { aimStop(); e.stopImmediatePropagation(); } }, true);
function aimSVG() {
  if (!aim) return '';
  const s = tok(aim.src); if (!s || !inScene(s)) return '';
  // keep the list honest after every re-render (someone moved, an Action got spent…)
  const live = aimButtons(aim.key).filter(aimUsable).map(b => b.dataset.tgt); if (!live.length) { setTimeout(() => aimStop(), 0); return ''; }
  aim.ids = live;
  const m = state.map, c = m.cell, ctr = t => ({ x: m.offX + (t.x + (t.size || 1) / 2) * c, y: m.offY + (t.y + (t.size || 1) / 2) * c });
  const col = `hsl(${(ICON_CATS[aim.cat] || ICON_CATS.phys)[0]} 85% 62%)`, a = ctr(s);
  return live.map(id => { const t = tok(id); if (!t) return ''; const b = ctr(t), r = (t.size || 1) * c * .62;
    return `<g class="aimLine"><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${col}" stroke-width="3" stroke-opacity=".75" stroke-dasharray="9 7" stroke-linecap="round"><animate attributeName="stroke-dashoffset" values="32;0" dur="1s" repeatCount="indefinite"/></line>
      <circle cx="${b.x}" cy="${b.y}" r="${r}" fill="${col}" fill-opacity=".12" stroke="${col}" stroke-width="2.5"><animate attributeName="r" values="${r * .92};${r * 1.08};${r * .92}" dur="1.3s" repeatCount="indefinite"/></circle></g>`; }).join('');
}
renderBoard = (orig => function () {
  const r = orig.apply(this, arguments);
  try { const svg = document.getElementById('overlay'), h = aimSVG(); if (svg && h) svg.insertAdjacentHTML('beforeend', h);
    document.querySelectorAll('#tokens .token').forEach(el => el.classList.toggle('aimable', !!aim && aim.ids.includes(el.dataset.id))); } catch (e) {}
  return r;
})(renderBoard);
// the side panel / deck re-render rebuilds the icons: keep the aiming one lit
const aimRelight = () => { if (aim) document.querySelectorAll(`[data-ab="${CSS.escape(aim.key)}"]`).forEach(b => b.classList.add('aiming')); };
renderSide = (orig => function () { const r = orig.apply(this, arguments); aimRelight(); return r; })(renderSide);
renderDeck = (orig => function () { const r = orig.apply(this, arguments); aimRelight(); return r; })(renderDeck);
document.head.insertAdjacentHTML('beforeend', `<style>
  .abBtn.aiming { border-color: #fbbf24 !important; box-shadow: 0 0 0 2px rgba(251,191,36,.75), 0 0 16px rgba(251,191,36,.55) !important }
  #tokens .token.aimable { cursor: crosshair } #tokens .token.aimable .disc { box-shadow: 0 0 0 3px rgba(248,113,113,.65), 0 0 18px rgba(248,113,113,.55) }
  #aimHint { position: fixed; left: 50%; top: 64px; transform: translateX(-50%); z-index: 80; padding: 7px 14px; border-radius: 10px; pointer-events: none;
    background: rgba(12,16,26,.95); border: 1px solid rgba(248,113,113,.6); color: #fecaca; font-size: 13px; box-shadow: 0 6px 20px rgba(0,0,0,.5) }
  #aimHint span { color: #94a3b8; font-size: 12px }
  body.deck #aimHint { top: auto; bottom: 14px }
</style>`);

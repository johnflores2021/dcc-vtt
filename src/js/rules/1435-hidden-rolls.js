/* ---------- v.0225–0227 (GM request): the GM sees every hidden roll ----------
   RULE FOR NEW FEATURES: every roll the players don't see must go through hiddenLog(cat, {...}) so it shows up here,
   in the right subtab (add a new HIDDEN_CATS entry if none fits).
   v.0225 started with Detect Trap rolls:
   Passive checks (as crawlers move near a hidden trap) and 🔍 searches used to be silent when they missed. Now, on the GM
   screen only (never the TV or decks, so a miss doesn't give a trap away):
   • a small "🔍 14 vs 13" tag floats up over the crawler (green spotted, grey missed), plus a short toast;
   • the 🔍 button on the top bar lists every roll: who, passive or search, the dice, the trap, spotted or missed, and when. */
const HIDDEN_CATS = [['trap', '🔍 Traps'], ['listen', '👂 Listening'], ['stealth', '🤫 Stealth'], ['spot', '👁 Spotting'], ['door', '🚪 Doors']]; // v.0431: door HP, DR and blows
function hiddenLog(cat, x) { // x: { who: token, label, total, dc, nat, ok, dis, detail }
  if (IS_PLAYER) return; const c = x.who || {};
  const L = state.gmHidden = state.gmHidden || [];
  L.push({ at: Date.now(), cat, who: c.name || '?', color: c.color || '#38bdf8', label: x.label || '', total: x.total, dc: x.dc, nat: x.nat, ok: !!x.ok, dis: !!x.dis, detail: x.detail || '' });
  if (L.length > 300) L.splice(0, L.length - 300);
  setTimeout(renderTrapRollBtn, 0);
}
let trapRollKind = 'passive', hiddenTabSel = 'all';
trapSweep = (orig => function () { trapRollKind = 'passive'; return orig.apply(this, arguments); })(trapSweep);
trapSearch = (orig => function () { trapRollKind = 'search'; try { return orig.apply(this, arguments); } finally { trapRollKind = 'passive'; } })(trapSearch);
trapRoll = (orig => function (c, o, dis) {
  const r = orig.apply(this, arguments);
  if (!IS_PLAYER && c && o) {
    hiddenLog('trap', { who: c, label: `Detect Trap (${trapRollKind})`, total: r.total, dc: r.dc, nat: r.nat, ok: r.ok, dis: !!dis || !rankOf(c, 'Detect Trap'), detail: `${r.ok ? 'spotted' : 'missed'} ${o.name || 'a trap'}` });
    trapRollFloat(c, r); toast(`🔍 ${c.name}: Detect Trap (${trapRollKind}) ${r.total} vs ${r.dc} → ${r.ok ? 'spotted ' + (o.name || 'a trap') : 'missed ' + (o.name || 'a trap')}`);
  }
  return r;
})(trapRoll);
playerState = (orig => function () { const s = orig.apply(this, arguments); delete s.gmTrapRolls; delete s.gmTrapRead; delete s.gmHidden; delete s.gmHiddenRead; return s; })(playerState);
function trapRollFloat(c, r) { // GM screen only: not part of the shared state
  const board = $('#board'); if (!board) return; const eye = doorEye(c), m = state.map, cell = m.cell;
  const el = document.createElement('div'); el.className = 'trapRollTag ' + (r.ok ? 'ok' : 'miss'); el.textContent = `🔍 ${r.total} vs ${r.dc}${r.ok ? ' ✓' : ''}`;
  el.style.left = `${m.offX + (eye.x + (eye.size || 1) / 2) * cell}px`; el.style.top = `${m.offY + eye.y * cell - 6}px`;
  board.appendChild(el); setTimeout(() => el.remove(), 3200);
}
function renderTrapRollBtn() {
  if (IS_PLAYER) return; const inbox = $('#inboxBtn'); if (!inbox) return;
  let b = $('#trapRollBtn'); if (!b || !b.isConnected || b.nextElementSibling !== inbox) { if (b) b.remove(); b = document.createElement('button'); b.id = 'trapRollBtn'; b.className = 'tb-btn'; b.dataset.act = 'trapRollList'; inbox.parentNode.insertBefore(b, inbox); }
  const n = (state.gmHidden || []).filter(x => x.at > num(state.gmHiddenRead)).length;
  b.textContent = n ? `🙈 ${n}` : '🙈'; b.title = 'Hidden rolls: traps, listening, stealth, spotting (only you see these)';
}
renderTopbar = (orig => function () { const r = orig.apply(this, arguments); try { renderTrapRollBtn(); } catch (e) {} return r; })(renderTopbar);
act = (orig => function (name) {
  if (name === 'trapRollList' || name === 'hiddenTab') {
    if (name === 'hiddenTab') hiddenTabSel = arguments[1];
    const all = (state.gmHidden || []).slice().reverse(), read = num(state.gmHiddenRead), cur = hiddenTabSel;
    const L = cur === 'all' ? all : all.filter(x => x.cat === cur), cnt = k => all.filter(x => k === 'all' || x.cat === k).length, nw = k => all.filter(x => (k === 'all' || x.cat === k) && x.at > read).length;
    const catName = k => (HIDDEN_CATS.find(c => c[0] === k) || [k, k])[1];
    openModal(`<div class="g-k">🙈 HIDDEN ROLLS · only you see these</div><h2 class="g-t">Who rolled, and when</h2>
      <div class="subtabs">${[['all', 'All'], ...HIDDEN_CATS].map(([k, n]) => `<button class="${cur === k ? 'on' : ''}" data-act="hiddenTab" data-id="${k}">${n} (${cnt(k)})${nw(k) ? ` <b style="color:#fbbf24">•${nw(k)}</b>` : ''}</button>`).join('')}</div>
      ${L.length ? `<div class="trList">${L.map(x => `<div class="row small trRow ${x.at > read ? 'new' : ''}"><span class="dot" style="background:${esc(x.color)}"></span><b style="width:76px">${esc(x.who)}</b>
        ${cur === 'all' ? `<span style="width:96px" class="muted">${esc(catName(x.cat))}</span>` : ''}<span style="width:150px">${esc(x.label)}</span>
        <span style="width:150px" title="${x.nat != null && x.total != null ? `rolled ${x.nat} on the d20, ${x.total - x.nat >= 0 ? '+' : '−'}${Math.abs(x.total - x.nat)} from skill and stat` : ''}">${x.nat != null && x.total != null ? `<span class="muted">d20 ${x.nat} →</span> ` : ''}${x.total != null ? `${x.total}${x.dc != null ? ' vs ' + x.dc : ''}` : ''}${x.nat === 20 ? ' (nat 20)' : x.nat === 1 ? ' (nat 1)' : ''}${x.dis ? ' <span class="muted">dis</span>' : ''}</span>
        <span class="grow">${x.ok ? '✅' : '✖'} ${esc(x.detail)}</span><span class="muted">${new Date(x.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span></div>`).join('')}</div>`
        : '<div class="muted" style="margin-top:8px">No hidden rolls here yet.</div>'}
      <div class="row" style="margin-top:10px"><span class="grow"></span><button class="sm" data-act="trapRollClear" ${all.length ? '' : 'disabled'}>Clear all</button></div>`);
    $('#modal .mdl-card').classList.add('galCard');
    if (cur === 'all') state.gmHiddenRead = Date.now(); renderTrapRollBtn(); return;
  }
  if (name === 'trapRollClear') { state.gmHidden = []; closeModal(); renderTrapRollBtn(); commit(); return; }
  return orig.apply(this, arguments);
})(act);
document.head.insertAdjacentHTML('beforeend', `<style>
  .trapRollTag { position: absolute; transform: translate(-50%, -100%); padding: 2px 7px; border-radius: 8px; font: 700 12px Inter, system-ui; white-space: nowrap; pointer-events: none; z-index: 50;
    background: rgba(13,17,26,.92); border: 1px solid #64748b; color: #cbd5e1; animation: trRise 3.2s ease-out forwards }
  .trapRollTag.ok { border-color: #34d399; color: #6ee7b7 }
  @keyframes trRise { 0% { opacity: 0; margin-top: 6px } 10% { opacity: 1; margin-top: 0 } 75% { opacity: 1 } 100% { opacity: 0; margin-top: -18px } }
  .trList { max-height: 60vh; overflow: auto } .trRow { padding: 4px 0; border-bottom: 1px solid #1f2937; gap: 8px; align-items: center } .trRow.new b { color: #fbbf24 }
  .trRow .dot { width: 9px; height: 9px; border-radius: 50%; flex: none }
</style>`);

/* ---------- v.0225 (GM request): the GM sees every Detect Trap roll ----------
   Passive checks (as crawlers move near a hidden trap) and 🔍 searches used to be silent when they missed. Now, on the GM
   screen only (never the TV or decks, so a miss doesn't give a trap away):
   • a small "🔍 14 vs 13" tag floats up over the crawler (green spotted, grey missed), plus a short toast;
   • the 🔍 button on the top bar lists every roll: who, passive or search, the dice, the trap, spotted or missed, and when. */
let trapRollKind = 'passive';
trapSweep = (orig => function () { trapRollKind = 'passive'; return orig.apply(this, arguments); })(trapSweep);
trapSearch = (orig => function () { trapRollKind = 'search'; try { return orig.apply(this, arguments); } finally { trapRollKind = 'passive'; } })(trapSearch);
trapRoll = (orig => function (c, o, dis) {
  const r = orig.apply(this, arguments);
  if (!IS_PLAYER && c && o) {
    const L = state.gmTrapRolls = state.gmTrapRolls || [];
    L.push({ at: Date.now(), who: c.name, color: c.color || '#38bdf8', trap: o.name || 'a trap', kind: trapRollKind, total: r.total, dc: r.dc, nat: r.nat, ok: r.ok, dis: !!dis || !rankOf(c, 'Detect Trap') });
    if (L.length > 150) L.splice(0, L.length - 150);
    trapRollFloat(c, r); toast(`🔍 ${c.name}: Detect Trap (${trapRollKind}) ${r.total} vs ${r.dc} → ${r.ok ? 'spotted ' + (o.name || 'a trap') : 'missed ' + (o.name || 'a trap')}`);
    setTimeout(renderTrapRollBtn, 0);
  }
  return r;
})(trapRoll);
playerState = (orig => function () { const s = orig.apply(this, arguments); delete s.gmTrapRolls; delete s.gmTrapRead; return s; })(playerState);
function trapRollFloat(c, r) { // GM screen only: not part of the shared state
  const board = $('#board'); if (!board) return; const eye = doorEye(c), m = state.map, cell = m.cell;
  const el = document.createElement('div'); el.className = 'trapRollTag ' + (r.ok ? 'ok' : 'miss'); el.textContent = `🔍 ${r.total} vs ${r.dc}${r.ok ? ' ✓' : ''}`;
  el.style.left = `${m.offX + (eye.x + (eye.size || 1) / 2) * cell}px`; el.style.top = `${m.offY + eye.y * cell - 6}px`;
  board.appendChild(el); setTimeout(() => el.remove(), 3200);
}
function renderTrapRollBtn() {
  if (IS_PLAYER) return; const inbox = $('#inboxBtn'); if (!inbox) return;
  let b = $('#trapRollBtn'); if (!b || !b.isConnected || b.nextElementSibling !== inbox) { if (b) b.remove(); b = document.createElement('button'); b.id = 'trapRollBtn'; b.className = 'tb-btn'; b.dataset.act = 'trapRollList'; inbox.parentNode.insertBefore(b, inbox); }
  const n = (state.gmTrapRolls || []).filter(x => x.at > num(state.gmTrapRead)).length;
  b.textContent = n ? `🔍 ${n}` : '🔍'; b.title = 'Detect Trap rolls (only you see these)';
}
renderTopbar = (orig => function () { const r = orig.apply(this, arguments); try { renderTrapRollBtn(); } catch (e) {} return r; })(renderTopbar);
act = (orig => function (name) {
  if (name === 'trapRollList') {
    const L = (state.gmTrapRolls || []).slice().reverse(), read = num(state.gmTrapRead);
    openModal(`<div class="g-k">🔍 DETECT TRAP ROLLS · only you see these</div><h2 class="g-t">Who rolled, and when</h2>
      ${L.length ? `<div class="trList">${L.map(x => `<div class="row small trRow ${x.at > read ? 'new' : ''}"><span class="dot" style="background:${esc(x.color)}"></span><b style="width:80px">${esc(x.who)}</b>
        <span style="width:62px" class="muted">${x.kind}</span><span style="width:110px">${x.total} vs ${x.dc}${x.nat === 20 ? ' (nat 20)' : x.nat === 1 ? ' (nat 1)' : ''}${x.dis ? ' <span class="muted">dis</span>' : ''}</span>
        <span class="grow">${x.ok ? '✅ spotted' : '✖ missed'} ${esc(x.trap)}</span><span class="muted">${new Date(x.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span></div>`).join('')}</div>`
        : '<div class="muted">No Detect Trap rolls yet. Crawlers with Detect Trap roll once per trap, the first time it is within 30 ft and in sight (or when they 🔍 search, 40 ft).</div>'}
      <div class="row" style="margin-top:10px"><span class="grow"></span><button class="sm" data-act="trapRollClear" ${L.length ? '' : 'disabled'}>Clear</button></div>`);
    state.gmTrapRead = Date.now(); renderTrapRollBtn(); return;
  }
  if (name === 'trapRollClear') { state.gmTrapRolls = []; closeModal(); renderTrapRollBtn(); commit(); return; }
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

/* ---------- v.0286 (GM request): a crawler's Health, Mana and Actions, easy to read at a glance ----------
   The deck's top panel was a row of tiny pips and "HB 8/10 MP 4/12 AP 2/2" in small print. Now each gets its own labelled row
   with a big number: ❤️ Health as a segmented bar (one segment per Health Bar slot, green → yellow → red, pulsing when low),
   🔷 Mana as a blue bar, ⚡ Actions as pips. Dying and Dead get a red banner. */
function vitalsHTML(t) {
  const c = state.combat, n = num(t.hbSlots), hb = Math.max(0, num(t.hb)), band = hbBand(hb, n), col = HB_COLORS[band];
  const segs = n <= 40 ? Array.from({ length: n }, (_, i) => `<i class="${i < hb ? 'on' : ''}" style="${i < hb ? `background:${col}` : ''}"></i>`).join('')
    : `<i class="fill" style="width:${Math.round(100 * hb / Math.max(1, n))}%;background:${col}"></i>`;
  const mpM = mpMax(t), mp = Math.max(0, num(t.mp)), am = actionsMax(t), ap = c.active ? Math.max(0, num(t.actions)) : am;
  const banner = t.dead ? '<div class="vBan dead">💀 Dead</div>' : t.dying != null ? `<div class="vBan dying">🩸 Dying: ${t.dying} round${t.dying === 1 ? '' : 's'} left</div>` : '';
  return `<div class="vitals">${banner}
    <div class="vRow"><span class="vL">❤️ Health</span><span class="vN" style="color:${col}"><b>${hb}</b>/${n}</span></div>
    <div class="vBar hp ${band === 'r' && hb > 0 ? 'low' : ''} ${n > 40 ? 'cont' : ''}">${segs}</div>
    ${mpM ? `<div class="vRow"><span class="vL">🔷 Mana</span><span class="vN mp"><b>${mp}</b>/${mpM}</span></div><div class="vBar mp"><i class="fill" style="width:${Math.round(100 * Math.min(mp, mpM) / Math.max(1, mpM))}%"></i></div>` : ''}
    <div class="vRow"><span class="vL">⚡ Actions</span><span class="vAp">${Array.from({ length: am }, (_, i) => `<i class="${i < ap ? 'on' : ''}">⚡</i>`).join('')}<span class="vN ap"><b>${ap}</b>/${am}</span></span></div></div>`;
}
deckHTML = (orig => function () {
  const h = orig.apply(this, arguments); if (!IS_DECK) return h;
  const t = typeof dkMe === 'function' && dkMe(); if (!t) return h;
  return h.replace('<div class="deckBars">', '<div class="deckBars">' + vitalsHTML(t));
})(deckHTML);
document.head.insertAdjacentHTML('beforeend', `<style>
.deckBars > .dk-pips, .deckBars > .dk-pips + .row.small { display: none }
.vitals { display: flex; flex-direction: column; gap: 4px }
.vitals .vRow { display: flex; align-items: baseline; justify-content: space-between; gap: 8px }
.vitals .vL { font: 800 11px var(--hud, monospace); letter-spacing: .08em; text-transform: uppercase; color: #cbd5e1 }
.vitals .vN { font: 600 13px var(--hud, monospace); color: #94a3b8 } .vitals .vN b { font-size: 21px; font-weight: 900; margin-right: 1px; color: inherit }
.vitals .vN.mp { color: #67e8f9 } .vitals .vN.ap { color: #fbbf24; margin-left: 8px }
.vitals .vBar { display: flex; gap: 3px; height: 14px; margin-bottom: 4px }
.vitals .vBar.hp i { flex: 1 1 0; border-radius: 3px; background: #1e293b; border: 1px solid #334155 }
.vitals .vBar.hp i.on { border-color: rgba(255,255,255,.25); box-shadow: inset 0 -3px 0 rgba(0,0,0,.25), 0 0 6px rgba(255,255,255,.08) }
.vitals .vBar.hp.cont, .vitals .vBar.mp { gap: 0; border-radius: 7px; background: #1e293b; border: 1px solid #334155; overflow: hidden }
.vitals .vBar.hp.cont i.fill { flex: none; border: 0; border-radius: 0; height: 100% }
.vitals .vBar.mp i.fill { display: block; height: 100%; background: linear-gradient(90deg, #0891b2, #22d3ee); box-shadow: 0 0 10px #22d3ee66 }
.vitals .vBar.hp.low i.on { animation: vLow 1.2s ease-in-out infinite } @keyframes vLow { 50% { filter: brightness(1.6) } }
.vitals .vAp { display: flex; align-items: baseline; gap: 2px } .vitals .vAp i { font-style: normal; font-size: 16px; filter: grayscale(1) opacity(.3) } .vitals .vAp i.on { filter: drop-shadow(0 0 4px #fbbf24aa) }
.vitals .vBan { text-align: center; font: 900 13px var(--hud, monospace); letter-spacing: .08em; text-transform: uppercase; padding: 5px; border-radius: 8px }
.vitals .vBan.dying { background: #7f1d1d; color: #fecaca; animation: vLow 1s ease-in-out infinite } .vitals .vBan.dead { background: #1f2937; color: #9ca3af }
</style>`);

/* ---------- v.0214 (GM request): a Mob bashing a door shows its dice roll on every screen (GM, TV, decks) ----------
   The d20 tumbles for a moment, lands, then the card shows the total against the door's number (10 stuck, 15 barricaded or
   locked) and, if a crawler is holding it, their Str roll too. Burst open = red, holds = grey. */
const bashSeen = new Set(); let bashInit = false;
function bashCardsSync() {
  const q = state.bashq || [];
  if (!bashInit) { q.forEach(e => bashSeen.add(e.id)); bashInit = true; return; }
  for (const e of q) { if (bashSeen.has(e.id)) continue; bashSeen.add(e.id); if (Date.now() - e.t < 6000) bashCardShow(e); }
}
function bashCardShow(e) {
  let box = document.getElementById('bashCards'); if (!box) { box = document.createElement('div'); box.id = 'bashCards'; document.body.appendChild(box); }
  const el = document.createElement('div'); el.className = 'bashCard';
  const sign = v => `${v >= 0 ? '+' : '−'} ${Math.abs(v)}`;
  el.innerHTML = `<div class="bcH">💥 ${esc(e.name)} bashes the door${e.why ? ` <span class="bcWhy">(${esc(e.why)})</span>` : ''}</div>
    <div class="bcRow"><div class="bcDie"><span>?</span></div><div class="bcMath">d20 <b class="bcNat">?</b> ${sign(e.mod)} Str = <b class="bcTot">?</b> <span class="muted">vs ${e.dc}</span></div></div>
    ${e.hold ? `<div class="bcHold">🛡 ${esc(e.hold.name)} holds: d20 ${e.hold.nat} ${sign(e.hold.mod)} Str = <b>${e.hold.tot}</b></div>` : ''}
    <div class="bcOut"></div>`;
  box.appendChild(el);
  const face = el.querySelector('.bcDie span'); let n = 0;
  const spin = setInterval(() => { face.textContent = 1 + Math.floor(Math.random() * 20); if (++n > 12) { clearInterval(spin); land(); } }, 70);
  function land() {
    face.textContent = e.nat; el.querySelector('.bcNat').textContent = e.nat; el.querySelector('.bcTot').textContent = e.tot;
    el.querySelector('.bcDie').classList.add(e.nat === 20 ? 'n20' : e.nat === 1 ? 'n1' : 'ok');
    const out = el.querySelector('.bcOut'); out.textContent = e.ok ? 'The door bursts open!' : 'The door holds.'; el.classList.add(e.ok ? 'burst' : 'held');
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 500); }, 2600);
  }
}
renderBoard = (orig => function () { const r = orig.apply(this, arguments); try { bashCardsSync(); } catch (x) {} return r; })(renderBoard);
document.head.insertAdjacentHTML('beforeend', `<style>
  #bashCards { position: fixed; top: 230px; left: 50%; transform: translateX(-50%); z-index: 9000; display: flex; flex-direction: column; gap: 8px; pointer-events: none }
  .bashCard { min-width: 300px; padding: 12px 16px; border-radius: 14px; background: rgba(13,17,26,.95); border: 2px solid #c98a45; box-shadow: 0 12px 40px rgba(0,0,0,.6); color: #e5e7eb; font: 14px Inter, system-ui; animation: bcIn .35s ease-out }
  .bashCard .bcH { font-weight: 800; color: #fbbf24; margin-bottom: 8px } .bashCard .bcWhy { color: #9ca3af; font-weight: 600 }
  .bashCard .bcRow { display: flex; align-items: center; gap: 12px }
  .bashCard .bcDie { width: 46px; height: 46px; display: grid; place-items: center; background: #1f2937; border: 2px solid #f59e0b; border-radius: 10px; clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%); font: 900 18px Inter, system-ui; color: #fff }
  .bashCard .bcDie.n20 { background: #065f46; border-color: #34d399 } .bashCard .bcDie.n1 { background: #7f1d1d; border-color: #f87171 }
  .bashCard .bcMath b { font-size: 16px; color: #fff } .bashCard .bcHold { margin-top: 6px; color: #93c5fd }
  .bashCard .bcOut { margin-top: 8px; font-weight: 900; min-height: 1.2em; letter-spacing: .02em }
  .bashCard.burst { border-color: #ef4444 } .bashCard.burst .bcOut { color: #f87171 } .bashCard.held .bcOut { color: #9ca3af }
  .bashCard.out { opacity: 0; transform: translateY(-8px); transition: .45s }
  @keyframes bcIn { from { opacity: 0; transform: translateY(-12px) scale(.96) } }
</style>`);

/* ---------- v.0214 (GM request): a Mob bashing a door shows its dice roll on every screen (GM, TV, decks) ----------
   The d20 tumbles for a moment, lands, then the card shows the total against the door's number (10 stuck, 15 barricaded or
   locked) and, if a crawler is holding it, their Str roll too. Burst open = red, holds = grey. */
const bashSeen = new Set(); let bashInit = false;
function bashCardsSync() {
  const q = state.bashq || [];
  if (!bashInit) { q.forEach(e => bashSeen.add(e.id)); bashInit = true; return; }
  for (const e of q) { if (bashSeen.has(e.id)) continue; bashSeen.add(e.id); if (Date.now() - e.t < 9000) bashCardShow(e); }
}
function bashCardShow(e) {
  let box = document.getElementById('bashCards'); if (!box) { box = document.createElement('div'); box.id = 'bashCards'; document.body.appendChild(box); }
  const el = document.createElement('div'); el.className = 'bashCard';
  const sign = v => `${v >= 0 ? '+' : '−'} ${Math.abs(v)}`;
  el.innerHTML = `<div class="bcH">💥 ${esc(e.name)} bashes the door${e.why ? ` <span class="bcWhy">(${esc(e.why)})</span>` : ''}</div>
    <div class="bcRow"><div class="bcDie"><span>?</span></div>${IS_PLAYER ? '<div class="bcMath muted">…</div>' /* v.0275 (GM note): players see what happens, not the math */ : `<div class="bcMath">d20 <b class="bcNat">?</b> ${sign(e.mod)} Str = <b class="bcTot">?</b> <span class="muted">vs ${e.dc}</span></div>`}</div>
    ${e.hold ? `<div class="bcHold"><div class="bcDie sm"><span>?</span></div><span>🛡 ${esc(e.hold.name)} holds: <span class="bcHM">rolling Str…</span></span></div>` : ''}
    <div class="bcOut"></div>`;
  box.appendChild(el);
  try { doorBashFx(e); } catch (x) {}
  /* v.0437 (GM report: the hold rolls went by far too fast): the bash die now tumbles for about 1.6 s, slowing down; then the
     holder's Str die tumbles on its own; only after both have landed does the card say what happened, and it stays up ~4.5 s.
     The holder's roll is a crawler's own roll, so players see its number; the Mob's number stays with the GM as before. */
  const tumble = (face, done) => { let n = 0; const step = () => { face.textContent = 1 + Math.floor(Math.random() * 20); n++; if (n > 16) return done(); setTimeout(step, 50 + n * 9); }; step(); };
  const face = el.querySelector('.bcDie span');
  tumble(face, () => land());
  function land() {
    if (IS_PLAYER) { face.textContent = e.ok ? '💥' : '🚪'; const mt = el.querySelector('.bcMath'); if (mt) mt.textContent = ''; }
    else { face.textContent = e.nat; el.querySelector('.bcNat').textContent = e.nat; el.querySelector('.bcTot').textContent = e.tot; }
    el.querySelector('.bcDie').classList.add(IS_PLAYER ? (e.ok ? 'n1' : 'ok') : e.nat === 20 ? 'n20' : e.nat === 1 ? 'n1' : 'ok');
    const finish = () => {
      try { doorBashLand(e); } catch (x) {}
      const out = el.querySelector('.bcOut'); out.textContent = e.ok ? 'The door bursts open!' : e.hold ? `${e.hold.name} holds it shut!` : 'The door holds.'; el.classList.add(e.ok ? 'burst' : 'held');
      setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 500); }, 4500);
    };
    if (!e.hold) return setTimeout(finish, 400);
    const hf = el.querySelector('.bcHold .bcDie span');
    setTimeout(() => tumble(hf, () => { hf.textContent = e.hold.nat; el.querySelector('.bcHold .bcDie').classList.add(e.hold.nat === 20 ? 'n20' : e.hold.nat === 1 ? 'n1' : 'ok'); el.querySelector('.bcHM').innerHTML = `d20 ${e.hold.nat} ${sign(e.hold.mod)} Str = <b>${e.hold.tot}</b>`; setTimeout(finish, 600); }), 500);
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
  .bashCard .bcMath b { font-size: 16px; color: #fff } .bashCard .bcHold { margin-top: 8px; color: #93c5fd; display: flex; align-items: center; gap: 10px } .bashCard .bcHold b { color: #fff }
  .bashCard .bcDie.sm { width: 34px; height: 34px; font-size: 14px; border-color: #60a5fa }
  .bashCard .bcOut { margin-top: 8px; font-weight: 900; min-height: 1.2em; letter-spacing: .02em }
  .bashCard.burst { border-color: #ef4444 } .bashCard.burst .bcOut { color: #f87171 } .bashCard.held .bcOut { color: #9ca3af }
  .bashCard.out { opacity: 0; transform: translateY(-8px); transition: .45s }
  @keyframes bcIn { from { opacity: 0; transform: translateY(-12px) scale(.96) } }
</style>`);

/* v.0215: the bash on the map — the Mob slams into the door (its token lunges), the door shakes with a puff of dust and a few
   splinters and a heavy thud; if it gives way it cracks, swings off and breaks apart. Sounds follow the 🔊 setting. */
const bashFx = new Map(); // event id → overlay element
function doorBashSfx(kind) {
  const here = IS_PLAYER ? !IS_DECK && sfxMode() === 'tv' : sfxMode() === 'gm'; if (!here) return;
  const ac = sfxAudio(); if (!ac) return; const t = ac.currentTime + .02, out = ac.createGain(); out.gain.value = .55; out.connect(ac.destination);
  if (kind === 'thud') { sfxNote(ac, out, t, 95, 42, .35, 'sine', .6); sfxNoise(ac, out, t, .25, 700, 120, .5, 'lowpass', .8); sfxNoise(ac, out, t + .01, .08, 2400, 1200, .18, 'bandpass', 2); }
  else if (kind === 'crack') { sfxNoise(ac, out, t, .12, 5000, 1500, .45, 'highpass', 1); [0, .05, .11, .2].forEach(d => sfxNoise(ac, out, t + d, .09, 2600, 700, .3, 'bandpass', 3)); sfxNote(ac, out, t, 120, 40, .5, 'triangle', .35); }
  else { sfxNote(ac, out, t, 80, 60, .18, 'sine', .25); }
}
function doorBashFx(e) {
  const board = $('#board'); if (!board || !e.door || state.mode !== 'combat') return;
  const m = state.map, c = m.cell, P = (x, y) => [m.offX + x * c, m.offY + y * c];
  const [x1, y1] = P(e.door[0], e.door[1]), [x2, y2] = P(e.door[2], e.door[3]), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const nx = -(y2 - y1), ny = x2 - x1, L = Math.hypot(nx, ny) || 1; // a sideways direction for the shake
  const sh = `${(nx / L * c * .08).toFixed(1)}px,${(ny / L * c * .08).toFixed(1)}px`;
  const splint = Array.from({ length: 7 }, (_, i) => { const a = Math.random() * Math.PI * 2, d = c * (.35 + Math.random() * .5);
    return `<rect class="dbSp" x="${mx - 2}" y="${my - 5}" width="4" height="${6 + Math.random() * 8}" fill="#a16207" stroke="#3f2a10" stroke-width="1" style="--tx:${(Math.cos(a) * d).toFixed(1)}px;--ty:${(Math.sin(a) * d).toFixed(1)}px;--rot:${Math.round(Math.random() * 540 - 270)}deg;animation-delay:${.22 + i * .01}s"/>`; }).join('');
  const el = document.createElement('div'); el.className = 'doorBashFx';
  el.innerHTML = `<svg width="${board.scrollWidth || board.offsetWidth}" height="${board.scrollHeight || board.offsetHeight}" style="position:absolute;left:0;top:0;overflow:visible">
    <g class="dbDoor" style="--sh:${sh};transform-origin:${x1}px ${y1}px"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#2a1a08" stroke-width="${c * .28}" stroke-linecap="round"/>
      <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#8b5a2b" stroke-width="${c * .2}" stroke-linecap="round"/>
      <line class="dbCrack" x1="${mx - (x2 - x1) * .15}" y1="${my - (y2 - y1) * .15}" x2="${mx + (x2 - x1) * .1}" y2="${my + (y2 - y1) * .12}" stroke="#fde68a" stroke-width="2" opacity="0"/></g>
    <circle class="dbDust" cx="${mx}" cy="${my}" r="${c * .2}" fill="rgba(214,196,160,.55)"/><circle class="dbDust d2" cx="${mx}" cy="${my}" r="${c * .15}" fill="rgba(180,160,120,.45)"/>
    <g class="dbSplints">${splint}</g></svg>`;
  board.appendChild(el); bashFx.set(e.id, { el, mx, my, c });
  setTimeout(() => doorBashSfx('thud'), 230);
  setTimeout(() => { if (!bashFx.has(e.id)) return; el.remove(); bashFx.delete(e.id); }, 4200);
}
function doorBashLand(e) {
  const f = bashFx.get(e.id); if (!f) return;
  if (e.ok) { f.el.classList.add('dbBurst'); doorBashSfx('crack'); }
  else { f.el.classList.add('dbHeld'); doorBashSfx('hold'); }
}
document.head.insertAdjacentHTML('beforeend', `<style>
  .doorBashFx { position: absolute; left: 0; top: 0; pointer-events: none; z-index: 40 }
  .doorBashFx .dbDoor { animation: dbShake .5s .2s ease-out both }
  .doorBashFx .dbDust { opacity: 0; animation: dbPuff .8s .22s ease-out both } .doorBashFx .dbDust.d2 { animation-delay: .3s }
  .doorBashFx .dbSp { opacity: 0; animation: dbFly .7s ease-out both }
  .doorBashFx.dbHeld .dbDoor { animation: dbShake .35s ease-out both, dbFade .6s 1.2s ease-in both }
  .doorBashFx.dbBurst .dbDoor { animation: dbBreak 1.3s cubic-bezier(.3,.6,.4,1) both } .doorBashFx.dbBurst .dbCrack { opacity: 1 }
  .doorBashFx.dbBurst .dbSp { animation: dbFly 1s ease-out both } .doorBashFx.dbBurst .dbDust { animation: dbPuff 1.1s ease-out both }
  @keyframes dbShake { 0%,100% { transform: translate(0,0) } 15% { transform: translate(var(--sh)) } 35% { transform: translate(calc(var(--sh) * -0.8)) } 55% { transform: translate(var(--sh)) scale(1) } 75% { transform: translate(calc(var(--sh) * -0.4)) } }
  @keyframes dbPuff { 0% { opacity: .9; transform: scale(.4) } 100% { opacity: 0; transform: scale(3.2) } }
  @keyframes dbFly { 0% { opacity: 1; transform: translate(0,0) rotate(0) } 100% { opacity: 0; transform: translate(var(--tx), var(--ty)) rotate(var(--rot)) } }
  @keyframes dbBreak { 0% { transform: rotate(0); opacity: 1 } 30% { transform: rotate(-14deg); opacity: 1 } 100% { transform: rotate(-80deg) translate(6px,4px); opacity: 0 } }
  @keyframes dbFade { to { opacity: 0 } }
  .doorBashFx .dbDust, .doorBashFx .dbSp { transform-box: fill-box; transform-origin: center }
</style>`);

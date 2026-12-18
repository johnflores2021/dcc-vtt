/* ----- Roll card flare (great / critical / clutch Intervene), sparks and chime ----- */
const fxSoundOn = () => { try { const v = localStorage.getItem('dccvtt.fx.sound' + (IS_PLAYER ? '.tv' : '')); return v == null ? (IS_PLAYER && !IS_DECK) : v === '1'; } catch (e) { return false; } };
let rollFlareKey = '';
function rollFlare() {
  const card = $('#rollCard'), r = state.roll; if (!card) return;
  let glow = $('#rollGlow'); if (!glow) { glow = document.createElement('div'); glow.id = 'rollGlow'; card.before(glow); }
  if (!r || !r.revealed || r.tier === 'Locked in') { glow.className = ''; card.classList.remove('fl-std', 'fl-great', 'fl-crit', 'fl-assist', 'fl-fail'); if (!r) rollFlareKey = ''; return; }
  const ok = SUCCESS_TIERS.includes(r.tier), helped = (r.intervene || []).length > 0;
  const lvl = r.tier === 'Critical Hit' ? 'crit' : helped && ok ? 'assist' : r.tier === 'Amazing Success' ? 'great' : ok ? 'std' : 'fail';
  const key = `${r.id}|${r.tier}|${(r.intervene || []).length}`;
  /* v.0437 (GM report: the glow for an Amazing Success or Critical pulsed around an empty spot): the roll card moved into the
     🎲 Rolls box, but the glow and sparks were still pinned where the old floating card used to be. They now sit on the card
     wherever it is, and stay off while the card can't be seen (Rolls box folded, or another tab). */
  const cr = card.getBoundingClientRect(), seen = cr.width > 0 && cr.height > 0 && card.offsetParent !== null;
  const pin = el => Object.assign(el.style, { position: 'fixed', left: cr.left + 'px', top: cr.top + 'px', transform: 'none', width: cr.width + 'px', height: cr.height + 'px', zIndex: '60' });
  if (glow.parentNode !== document.body) document.body.appendChild(glow); // on the page itself, so nothing around the card can shift it
  pin(glow); if (!seen) { glow.classList.remove('on'); rollFlareKey = ''; return; }
  if (key === rollFlareKey) return; rollFlareKey = key;
  card.classList.remove('fl-std', 'fl-great', 'fl-crit', 'fl-assist', 'fl-fail'); void card.offsetWidth; card.classList.add('fl-' + lvl);
  glow.className = ['great', 'crit', 'assist'].includes(lvl) ? 'on ' + lvl : '';
  if (['great', 'crit', 'assist'].includes(lvl)) {
    const n = lvl === 'assist' ? 34 : lvl === 'crit' ? 28 : 16, pal = lvl === 'assist' ? ['#fde047', '#22d3ee', '#34d399', '#ffffff', '#f59e0b', '#a5f3fc'] : lvl === 'crit' ? ['#fde047', '#f59e0b', '#fb923c', '#ffffff', '#38bdf8'] : ['#34d399', '#22d3ee', '#a7f3d0', '#fde047'];
    const box = document.createElement('div'); box.className = 'sparkBox'; pin(box); document.body.appendChild(box);
    for (let i = 0; i < n; i++) { const p = document.createElement('span'), a = Math.PI * 2 * i / n + (Math.random() - .5) * .35, d = (lvl === 'assist' ? 88 : lvl === 'crit' ? 75 : 52) + Math.random() * 65, s = (lvl === 'assist' ? 6 : lvl === 'crit' ? 5 : 4) + Math.floor(Math.random() * 4);
      p.style.cssText = `width:${s}px;height:${s}px;left:${20 + Math.random() * 60}%;top:${25 + Math.random() * 50}%;background:${pal[i % pal.length]};box-shadow:0 0 8px ${pal[i % pal.length]};--dx:${Math.round(Math.cos(a) * d)}px;--dy:${Math.round(Math.sin(a) * d)}px`;
      box.appendChild(p); }
    setTimeout(() => box.remove(), 950);
    if (fxSoundOn()) playChime(lvl);
  }
}
function playChime(level) {
  try {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const ctx = playChime.ctx || (playChime.ctx = new A()), now = ctx.currentTime;
    const notes = level === 'assist' ? [523.25, 659.25, 783.99, 987.77, 1318.51] : level === 'crit' ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
    notes.forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = level === 'great' ? 'sine' : 'triangle';
      o.frequency.setValueAtTime(f, now + i * .065); g.gain.setValueAtTime(.001, now + i * .065); g.gain.exponentialRampToValueAtTime(.08, now + i * .065 + .02); g.gain.exponentialRampToValueAtTime(.0001, now + i * .065 + .34);
      o.connect(g); g.connect(ctx.destination); o.start(now + i * .065); o.stop(now + i * .065 + .36); });
  } catch (e) {}
}


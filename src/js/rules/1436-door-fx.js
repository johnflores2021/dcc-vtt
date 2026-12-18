/* ---------- v.0226 (GM request): every door action has an animation (GM, TV and decks) ----------
   🚪 Open / Close: the door swings (with a creak or a thud).   🤫 Open quietly: it eases open slowly, a faint hush, no sound.
   👁 Peek: it cracks open, an eye glints in the gap, it shuts again.   👂 Listen: sound ripples come through the door toward the
   crawler, with an ear.   ✊ Knock: three knocks, the crawler rocks into the door and rings spread out on the far side.
   🪑 Barricade: planks slam across it with hammer taps.   🪑 Clear: the planks fly off.   🛡 Hold: the crawler braces and the door
   strains. Only what the crawler does is shown, never what they hear or see (that stays on their own deck). */
let doorFxBy = null;
/* v.0436 (GM report: a door closed from the other side than it opened): which way a door swings is now decided once, when
   it opens (away from whoever opens it), and kept on the door (doorInfo.swing: +1 or -1 along the door's normal, the door
   taken left-to-right / top-to-bottom). Closing swings it back from that same side, and the open-door art (1566) lies on
   that side too, so the open picture, the opening and the closing all agree. */
const doorNormal = w => { let [ax, ay, bx, by] = w.map(Number); if (bx < ax || by < ay) [ax, ay, bx, by] = [bx, by, ax, ay]; const L = Math.hypot(bx - ax, by - ay) || 1; return [-(by - ay) / L, (bx - ax) / L, (ax + bx) / 2, (ay + by) / 2]; };
function doorSwingFor(w, c) { // +1: the door swings toward its normal side; -1: the other way. Away from the one opening it.
  const [nx, ny, mx, my] = doorNormal(w); if (!c) return 1;
  const ex = c.x + (c.size || 1) / 2, ey = c.y + (c.size || 1) / 2; return (ex - mx) * nx + (ey - my) * ny > 0 ? -1 : 1;
}
function pushDoorFx(kind, w, c) {
  if (IS_PLAYER || !w) return;
  let swing = null;
  if (typeof dInfo === 'function') { const i = dInfo(w); if (kind === 'open' || kind === 'quiet') i.swing = doorSwingFor(w, c); else if (i.swing == null) i.swing = doorSwingFor(w, c); swing = i.swing; }
  (state.doorfx = (state.doorfx || []).filter(e => Date.now() - e.t < 8000).slice(-12)).push({ id: uid(), t: Date.now(), kind, door: [w[0], w[1], w[2], w[3]], by: c ? c.id : null, swing });
}
doorFlip = (orig => function (w) { const open = orig.apply(this, arguments); pushDoorFx(open ? 'open' : 'close', w, doorFxBy ? tok(doorFxBy) : null); return open; })(doorFlip);
doorAct = (orig => function (c, w, how) {
  doorFxBy = c && c.id; let r; try { r = orig.apply(this, arguments); } finally { doorFxBy = null; }
  if (r === '' && !['open', 'close'].includes(how)) {
    pushDoorFx(how, w, c);
    if (['knock', 'hold', 'barricade'].includes(how) && c && inScene(c)) { const mid = doorMid(w); c.bumpAt = Date.now(); c.bumpTo = { x: mid.x, y: mid.y }; }
  }
  return r;
})(doorAct);
const doorFxSeen = new Set(); let doorFxInit = false;
function doorFxSync() {
  const q = state.doorfx || [];
  if (!doorFxInit) { q.forEach(e => doorFxSeen.add(e.id)); doorFxInit = true; return; }
  for (const e of q) { if (doorFxSeen.has(e.id)) continue; doorFxSeen.add(e.id); if (Date.now() - e.t < 4000) try { doorFxShow(e); } catch (x) { console.warn('door fx', x); } }
}
renderBoard = (orig => function () { const r = orig.apply(this, arguments); try { doorFxSync(); } catch (x) {} return r; })(renderBoard);
function doorFxSfx(kind) {
  const here = IS_PLAYER ? !IS_DECK && sfxMode() === 'tv' : sfxMode() === 'gm'; if (!here) return;
  const ac = sfxAudio(); if (!ac) return; const t = ac.currentTime + .02, out = ac.createGain(); out.gain.value = .5; out.connect(ac.destination);
  const knock = d => { sfxNote(ac, out, t + d, 210, 120, .09, 'sine', .55); sfxNoise(ac, out, t + d, .06, 1800, 600, .35, 'bandpass', 2); };
  if (kind === 'knock') [0, .28, .56].forEach(knock);
  else if (kind === 'open') { sfxNote(ac, out, t, 330, 190, .7, 'sawtooth', .05, 18); sfxNoise(ac, out, t, .6, 900, 400, .06, 'bandpass', 6); }
  else if (kind === 'close') { sfxNote(ac, out, t, 110, 55, .25, 'sine', .45); sfxNoise(ac, out, t, .15, 700, 150, .3, 'lowpass', .8); }
  else if (kind === 'barricade') [0, .22, .5, .72].forEach(d => { sfxNote(ac, out, t + d, 520, 300, .06, 'square', .12); sfxNoise(ac, out, t + d, .05, 3000, 1500, .25, 'bandpass', 3); });
  else if (kind === 'unbar') { sfxNoise(ac, out, t, .35, 2200, 500, .25, 'bandpass', 2); sfxNote(ac, out, t + .05, 160, 90, .2, 'triangle', .25); }
  else if (kind === 'hold') { sfxNote(ac, out, t, 90, 70, .5, 'sine', .3); sfxNoise(ac, out, t, .4, 500, 200, .15, 'lowpass', 1); }
}
function doorFxShow(e) {
  const board = $('#board'); if (!board || !e.door) return;
  const m = state.map, c = m.cell, P = (x, y) => [m.offX + x * c, m.offY + y * c];
  // v.0230: the hinge is the end that's joined to a wall, so the door swings open from the wall it hangs on
  const joined = (x, y) => (state.walls || []).some(w => !isDoorW(w) && w[4] !== 'open' && [[w[0], w[1]], [w[2], w[3]]].some(([a, b]) => Math.abs(a - x) < .02 && Math.abs(b - y) < .02));
  const jA = joined(e.door[0], e.door[1]), jB = joined(e.door[2], e.door[3]), firstA = e.door[0] < e.door[2] || (e.door[0] === e.door[2] && e.door[1] <= e.door[3]), hingeA = jA && jB ? firstA : (jA || !jB), D = hingeA ? e.door : [e.door[2], e.door[3], e.door[0], e.door[1]];
  const [x1, y1] = P(D[0], D[1]), [x2, y2] = P(D[2], D[3]), mx = (x1 + x2) / 2, my = (y1 + y2) / 2, len = Math.hypot(x2 - x1, y2 - y1) || 1;
  let nx = -(y2 - y1) / len, ny = (x2 - x1) / len; // unit normal; point it away from the crawler (toward the far side)
  const cr = e.by && tok(e.by); if (e.swing) { const [cx, cy] = doorNormal(e.door); nx = cx * e.swing; ny = cy * e.swing; } // v.0436: the side the door was opened to
  else if (cr) { const ex = m.offX + (cr.x + (cr.size || 1) / 2) * c, ey = m.offY + (cr.y + (cr.size || 1) / 2) * c; if ((ex - mx) * nx + (ey - my) * ny > 0) { nx = -nx; ny = -ny; } }
  const ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI, side = (-(y2 - y1) * nx + (x2 - x1) * ny) >= 0 ? 1 : -1; // swing toward the far side
  const doorLine = (cls, extra = '') => `<g class="${cls}" style="transform-origin:${x1}px ${y1}px;${extra}"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#2a1a08" stroke-width="${c * .26}" stroke-linecap="round"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#9a6a3c" stroke-width="${c * .17}" stroke-linecap="round"/></g>`;
  const far = k => [mx + nx * c * k, my + ny * c * k], near = k => [mx - nx * c * k, my - ny * c * k];
  const icon = (g, x, y, cls = '', d = 0) => `<text class="dfxIcon ${cls}" x="${x}" y="${y}" font-size="${c * .42}" text-anchor="middle" dominant-baseline="middle" style="animation-delay:${d}s">${g}</text>`;
  let body = '', dur = 2600;
  const swingTo = 90 * side;
  /* v.0441 (GM request): on maps with door art the art itself shows the door open or shut, so the old drawn door swinging
     open and shut is left out there (the creak and thud still play). Library maps without door art keep it. */
  const artDoor = typeof genDoorArt === 'function' && genDoorArt(), noSwing = artDoor && ['open', 'close', 'quiet'].includes(e.kind);
  if (noSwing) { body = e.kind === 'quiet' ? icon('🤫', ...near(.75), 'float') : ''; dur = e.kind === 'quiet' ? 2600 : 600; }
  else if (e.kind === 'open') { body = doorLine('dfxSwing', `--to:${swingTo}deg`); dur = 1300; }
  else if (e.kind === 'close') { body = doorLine('dfxSwingIn', `--from:${swingTo}deg`); dur = 1100; }
  else if (e.kind === 'quiet') { body = doorLine('dfxSwing slow', `--to:${swingTo}deg`) + icon('🤫', ...near(.75), 'float') ; dur = 2600; }
  else if (e.kind === 'peek') { body = doorLine('dfxPeek', `--to:${25 * side}deg`) + icon('👁', ...far(.35), 'glint', .45); dur = 2300; }
  else if (e.kind === 'listen') {
    body = [0, .45, .9].map(d => `<circle class="dfxRipIn" cx="${far(1.6)[0]}" cy="${far(1.6)[1]}" r="${c * .9}" fill="none" stroke="#93c5fd" stroke-width="2" style="animation-delay:${d}s"/>`).join('') + icon('👂', ...near(.7), 'pulse');
    dur = 2700;
  } else if (e.kind === 'knock') {
    body = doorLine('dfxKnock') + [0, .28, .56].map(d => `<circle class="dfxRip" cx="${far(.2)[0]}" cy="${far(.2)[1]}" r="${c * .3}" fill="none" stroke="#fbbf24" stroke-width="2" style="animation-delay:${d}s"/>`).join('') + icon('✊', ...near(.55), 'knock');
    dur = 2000;
  } else if (e.kind === 'barricade' || e.kind === 'unbar') {
    const ux = (x2 - x1) / len, uy = (y2 - y1) / len, L = len * .55, plank = (k, rot, d) => { const cx = mx + ux * len * k - nx * c * .12, cy = my + uy * len * k - ny * c * .12;
      return `<g class="${e.kind === 'barricade' ? 'dfxPlank' : 'dfxPlankOff'}" style="transform-origin:${cx}px ${cy}px;animation-delay:${d}s;--fx:${(-nx * c * .9).toFixed(1)}px;--fy:${(-ny * c * .9).toFixed(1)}px"><rect x="${cx - L / 2}" y="${cy - c * .07}" width="${L}" height="${c * .14}" rx="2" fill="#8b5a2b" stroke="#3f2a10" stroke-width="1.5" transform="rotate(${ang + rot} ${cx} ${cy})"/></g>`; };
    body = plank(-.12, 28, 0) + plank(.12, -28, .25) + (e.kind === 'barricade' ? icon('🔨', ...near(.6), 'hammer') : '');
    dur = e.kind === 'barricade' ? 2400 : 1500;
  } else if (e.kind === 'hold') { body = doorLine('dfxStrain') + icon('🛡', ...near(.55), 'pulse'); dur = 2200; }
  const el = document.createElement('div'); el.className = 'doorFx';
  el.innerHTML = `<svg width="${board.scrollWidth || board.offsetWidth}" height="${board.scrollHeight || board.offsetHeight}" style="position:absolute;left:0;top:0;overflow:visible">${body}</svg>`;
  board.appendChild(el); setTimeout(() => el.remove(), dur);
  doorFxSfx(e.kind);
}
document.head.insertAdjacentHTML('beforeend', `<style>
  .doorFx { position: absolute; left: 0; top: 0; pointer-events: none; z-index: 40 }
  .doorFx g { transform-box: view-box }
  .dfxSwing { animation: dfxSwing 1.1s cubic-bezier(.3,.7,.4,1) forwards } .dfxSwing.slow { animation-duration: 2.2s }
  @keyframes dfxSwing { from { transform: rotate(0) } 80% { opacity: 1 } to { transform: rotate(var(--to)); opacity: 0 } }
  .dfxSwingIn { animation: dfxSwingIn .9s cubic-bezier(.5,0,.8,1) forwards }
  @keyframes dfxSwingIn { from { transform: rotate(var(--from)); opacity: .9 } 85% { transform: rotate(0); opacity: 1 } to { transform: rotate(0); opacity: 0 } }
  .dfxPeek { animation: dfxPeek 2.2s ease-in-out forwards }
  @keyframes dfxPeek { 0% { transform: rotate(0) } 25%, 70% { transform: rotate(var(--to)) } 92% { transform: rotate(0); opacity: 1 } 100% { transform: rotate(0); opacity: 0 } }
  .dfxKnock { animation: dfxKnock .84s linear 1 } @keyframes dfxKnock { 0%,33%,66%,100% { transform: translate(0,0) } 8%,41%,74% { transform: translate(1.5px,1.5px) } }
  .dfxStrain { animation: dfxStrain .25s linear 8 } @keyframes dfxStrain { 50% { transform: translate(1px,-1px) } }
  .dfxRip { transform-box: fill-box; transform-origin: center; opacity: 0; animation: dfxRip 1.1s ease-out both }
  @keyframes dfxRip { 0% { opacity: .9; transform: scale(.4) } 100% { opacity: 0; transform: scale(4) } }
  .dfxRipIn { transform-box: fill-box; transform-origin: center; opacity: 0; animation: dfxRipIn 1.4s ease-in both }
  @keyframes dfxRipIn { 0% { opacity: 0; transform: scale(2.2) } 30% { opacity: .8 } 100% { opacity: 0; transform: scale(.3) } }
  .dfxIcon { transform-box: fill-box; transform-origin: center; filter: drop-shadow(0 1px 2px #000); opacity: 0 }
  .dfxIcon.pulse { animation: dfxPulse 2.4s ease-in-out both } @keyframes dfxPulse { 0% { opacity: 0; transform: scale(.6) } 15%, 85% { opacity: 1 } 50% { transform: scale(1.15) } 100% { opacity: 0 } }
  .dfxIcon.knock { animation: dfxKnockI 1.6s ease-out both } @keyframes dfxKnockI { 0% { opacity: 0 } 10% { opacity: 1 } 15%,33%,51% { transform: translate(0,0) } 24%,42%,60% { transform: translate(3px,0) } 85% { opacity: 1 } 100% { opacity: 0 } }
  .dfxIcon.glint { animation: dfxGlint 1.3s ease-out both } @keyframes dfxGlint { 0% { opacity: 0; transform: scale(.4) } 30% { opacity: 1; transform: scale(1.1) } 70% { opacity: 1 } 100% { opacity: 0 } }
  .dfxIcon.float { animation: dfxFloat 2.4s ease-out both } @keyframes dfxFloat { 0% { opacity: 0 } 20% { opacity: .9 } 100% { opacity: 0; transform: translateY(-14px) } }
  .dfxIcon.hammer { animation: dfxHammer 2s ease-out both } @keyframes dfxHammer { 0% { opacity: 0 } 8% { opacity: 1 } 12%,34%,58%,78% { transform: rotate(-30deg) } 20%,44%,66%,88% { transform: rotate(10deg) } 92% { opacity: 1 } 100% { opacity: 0 } }
  .dfxPlank { transform-box: fill-box; transform-origin: center; animation: dfxPlank 2.3s ease-out both }
  @keyframes dfxPlank { 0% { opacity: 0; transform: translate(var(--fx), var(--fy)) scale(1.1) } 20% { opacity: 1; transform: translate(0,0) scale(1) } 85% { opacity: 1 } 100% { opacity: 0 } }
  .dfxPlankOff { transform-box: fill-box; transform-origin: center; animation: dfxPlankOff 1.4s ease-in both }
  @keyframes dfxPlankOff { 0% { opacity: 1 } 100% { opacity: 0; transform: translate(calc(var(--fx) * 2.5), calc(var(--fy) * 2.5)) rotate(70deg) } }
</style>`);

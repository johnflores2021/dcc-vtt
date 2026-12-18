/* ---------- v.0119 (bug note): dice roll on the roll card itself ----------
   The 3D dice are retired. When a roll comes in, each die box on the roll card spins through numbers — fast, then slowing —
   locks onto the result and flashes (gold on a natural 20, red on a 1). The total and the result stay hidden until it locks.
   Same on the GM screen (when 🎲 Dice is on), the TV and the decks. */
const SPIN_MS = 1200; // v.0138: half a second longer. v.0454 (GM: turns felt slow): 1.2 s, then the flash and a 1 s count
DICE.spin = null; DICE.flashUntil = 0;
function spinActive(r) { return !!(DICE.spin && r && DICE.spin.id === r.id && Date.now() < DICE.spin.end); }
rollCardHTML = (orig => function (r, gm) {
  let h = orig(r, gm); if (!r) return h;
  if (spinActive(r)) { // v.0145: after an AI Favor reroll only the rerolled die spins; the other one waits, whole again (not cracked, not marked kept)
    h = r.rerollPick ? h.replace(/class="die ([^"]*)"/g, (m, cls) => /\bkeepShown\b/.test(cls) ? `class="die mended ${cls.replace(/\bkept\b/, '')}"` : `class="die spinning ${cls}"`)
                     : h.replace(/class="die /g, 'class="die spinning ');
    return `<div class="rcSpin">${h}</div>`;
  }
  if (Date.now() < DICE.flashUntil && DICE.flashId === r.id) {
    const nat = r.batch ? null : r.kept;
    h = h.replace(/class="die ([^"]*kept[^"]*)"/g, `class="die lockFlash ${nat === 20 ? 'nat20' : nat === 1 ? 'nat1' : ''} $1"`);
  }
  return h;
})(rollCardHTML);
function spinTick() {
  const s = DICE.spin; if (!s) return;
  const now = Date.now(), p = Math.min(1, (now - s.start) / (s.end - s.start));
  const dt = 40 + 220 * p * p; // v.0158: the shake keeps time with the numbers — one tilt per new number, slowing as they do
  document.querySelectorAll('.rcSpin .die.spinning').forEach(e => {
    e.textContent = 1 + Math.floor(Math.random() * 20);
    const dir = (e.__tilt = -(e.__tilt || 1)), amp = 9 - 4 * p;
    e.style.transition = `transform ${Math.round(dt)}ms ease-in-out`; e.style.transform = `rotate(${(dir * amp).toFixed(1)}deg) scale(${(1 + .045 * dir * (1 - p * .5)).toFixed(3)})`;
  });
  if (p >= 1) { // lock in
    const id = s.id; DICE.spin = null; DICE.flashUntil = Date.now() + 1100; DICE.flashId = id;
    spinRefresh(); setTimeout(spinRefresh, 1150); // v.0128: every place the card shows (the GM's roll window too) gets the real numbers back
    return;
  }
  s.t = setTimeout(spinTick, dt); // slows down as it settles
}
diceThrow = async function () { // replaces the 3D throw
  const r = state.roll; if (!r) return;
  diceHold(false);
  if (DICE.spin) clearTimeout(DICE.spin.t);
  DICE.spin = { id: r.id, start: Date.now(), end: Date.now() + SPIN_MS };
  spinRefresh(); spinTick();
};
diceLoad = () => Promise.resolve(null); // the 3D libraries aren't needed any more
function spinRefresh() {
  try { renderRollOverlay(); } catch (e) {}
  if (!IS_PLAYER) { try { renderRollDock(); } catch (e) {} try { renderSide(); } catch (e) {} }
  if (IS_DECK) { try { renderDeck(); } catch (e) {} }
}
// a safety net: if a spin is somehow left behind (a missed timer, a hidden tab), it ends on the next render instead of hiding the result
setInterval(() => { if (DICE.spin && Date.now() > DICE.spin.end + 400) { clearTimeout(DICE.spin.t); DICE.spin = null; spinRefresh(); } }, 1000);

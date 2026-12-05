/* ---------- v.0161 (GM request): damage on the dice card ----------
   When a crawler's hit is revealed and its damage rolled, a DAMAGE section appears under the hit and plays the same show as
   the d20: every damage die in its own shape (d4 triangle, d6 square, d8 diamond, d10 kite, d12 pentagon, d20 hexagon) spins
   with the number flicker, locks in, waits a beat, then the Damage plate counts up one piece a second — the dice, then each
   extra (Weapon, Rank dice, Amazing +F, Tactics, Called Play, ×-multipliers like Smush). Notes (Critical: dice ×2) and what the
   target actually lost show once it's done. Each screen starts its own show once the d20's show has finished. */
const DMG_SPIN_MS = 2000, DMG_LEAD_MS = 750, DMG_STEP_MS = 1000;
const DMG = { id: null, start: 0, T: [] };
const dmgShape = s => ({ 2: 'dd2', 3: 'dd2', 4: 'dd4', 6: 'dd6', 8: 'dd8', 10: 'dd10', 12: 'dd12', 20: 'dd20' })[s] || 'dd20';
function dmgChips(d) { // the extras, plus anything a kit or rule added that isn't labelled, so the chips add up
  const out = (d.chips || []).map(c => ({ ...c })), dice = (d.dice || []).reduce((x, k) => x + (k.neg ? -k.v : k.v), 0);
  const rest = num(d.total) - dice - out.reduce((x, c) => x + num(c.v), 0); if (rest) out.push({ label: 'Bonus', v: rest });
  return out.filter(c => num(c.v));
}
function dmgBusyD20(r) { // the d20's own show still running on this screen?
  return (typeof spinActive === 'function' && spinActive(r)) || (typeof tallyNow === 'function' && tallyNow(r)) || (DICE.flashId === r.id && Date.now() < DICE.flashUntil);
}
function dmgStart(d) {
  DMG.id = d.id; DMG.start = Date.now(); DMG.T.forEach(clearTimeout); DMG.T = [];
  const steps = 1 + dmgChips(d).length;
  dmgTick();
  DMG.T.push(setTimeout(spinRefresh, DMG_SPIN_MS + 5));
  for (let k = 0; k <= steps; k++) DMG.T.push(setTimeout(spinRefresh, DMG_SPIN_MS + DMG_LEAD_MS + k * DMG_STEP_MS + 5));
}
function dmgTick() { // number flicker + one tilt per tick, slowing as it settles (same as the d20)
  const el = Date.now() - DMG.start; if (el >= DMG_SPIN_MS) return;
  const p = el / DMG_SPIN_MS, dt = 40 + 220 * p * p;
  document.querySelectorAll('.rc-dmg .die.spinning').forEach(e => {
    e.textContent = 1 + Math.floor(Math.random() * num(e.dataset.s, 6));
    const dir = (e.__tilt = -(e.__tilt || 1)), amp = 9 - 4 * p;
    e.style.transition = `transform ${Math.round(dt)}ms ease-in-out`; e.style.transform = `rotate(${(dir * amp).toFixed(1)}deg) scale(${(1 + .045 * dir * (1 - p * .5)).toFixed(3)})`;
  });
  DMG.T.push(setTimeout(dmgTick, dt));
}
function dmgHTML(r) {
  const d = r.dmg; if (!d || !(d.dice || []).length && !num(d.total)) return '';
  if (d.id !== DMG.id) { if (dmgBusyD20(r)) return `<div class="rc-dmg wait"><span class="rc-kind dmgK">Damage</span> <span class="muted small">rolling after the hit…</span></div>`; dmgStart(d); }
  const el = Date.now() - DMG.start, chips = dmgChips(d), diceSum = (d.dice || []).reduce((x, k) => x + (k.neg ? -k.v : k.v), 0);
  const spinning = el < DMG_SPIN_MS, lock = !spinning && el < DMG_SPIN_MS + 1100, lead = !spinning && el < DMG_SPIN_MS + DMG_LEAD_MS;
  const step = spinning || lead ? -1 : Math.floor((el - DMG_SPIN_MS - DMG_LEAD_MS) / DMG_STEP_MS), into = step < 0 ? 0 : (el - DMG_SPIN_MS - DMG_LEAD_MS) - step * DMG_STEP_MS;
  const counting = spinning || lead || step <= chips.length;
  const dice = (d.dice || []).map(k => `<span class="die kept ${dmgShape(k.s)}${spinning ? ' spinning' : lock ? ' lockFlash' : ''}" data-s="${k.s}" title="d${k.s}${k.l === 'rank' ? ' · Rank die' : k.l === 'ambush' ? ' · Ambush' : ''}"${lock ? ` style="animation-delay:-${el - DMG_SPIN_MS}ms"` : ''}>${spinning ? 1 + Math.floor(Math.random() * k.s) : (k.neg ? '−' : '') + k.v}</span>`).join('');
  const parts = chipsHTML(chips, counting ? step - 1 : -1, into, counting);
  const shown = diceSum + chips.slice(0, Math.max(0, step)).reduce((x, c) => x + num(c.v), 0);
  const plate = spinning ? '' : lead ? `<span class="rc-total dmgP wait"><i>Damage</i><b>–</b></span>`
    : counting ? `<span class="rc-total dmgP tPulse" style="animation-delay:-${into}ms"><i>Damage</i><b>${Math.min(shown, num(d.total))}</b></span>`
    : `<span class="rc-total dmgP done"><i>Damage</i><b>${num(d.total)}</b></span>`;
  const notes = counting ? '' : [...(d.notes || []), d.dealt].filter(Boolean).map(n => `<span>${esc(n)}</span>`).join('');
  return `<div class="rc-dmg${spinning ? ' dSpin' : ''}"><div class="rc-dmgH"><span class="rc-kind dmgK">Damage</span><span class="rc-what">${esc(d.name)} → <b>${esc(d.target)}</b>${d.type ? ` <span class="muted small">${esc(d.type)}</span>` : ''}</span></div>
    <div class="rc-dice">${dice}${parts}<span class="rc-eq"${spinning ? ' style="visibility:hidden"' : ''}>=</span>${plate}</div>${notes ? `<div class="rc-notes">${notes}</div>` : ''}</div>`;
}
rollCardHTML = (orig => function (r, gm) {
  const h = orig(r, gm); if (!r || r.batch || !r.dmg) return h;
  const sec = dmgHTML(r); if (!sec) return h;
  return h.includes('<div class="rc-gm">') ? h.replace('<div class="rc-gm">', sec + '<div class="rc-gm">') : h + sec;
})(rollCardHTML);

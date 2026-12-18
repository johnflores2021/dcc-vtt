/* ---------- v.0135 (GM request): the Total plate adds the roll up, one piece a second ----------
   After the d20 spins and locks in, the Total plate starts at the die's number and pulses with the die. Then, once a second,
   the next bonus chip pulses and its value lands on the plate, until the plate reaches the full total. Once the result is
   revealed, the plate takes the result's colour (green success, gold Amazing, cyan Critical, amber Near Miss, red fail).
   Each screen runs its own count right after its own spin, so the TV, decks and GM screen all show the same build-up. */
const TALLY_STEP_MS = 1000, TALLY_LEAD_MS = 750; // v.0142: a beat after the die lands before the Total starts counting
/* ---------- v.0454 (GM request: the count felt too slow): the die lands with its flash, a short beat, then a shine sweeps across the
   die and every bonus/penalty chip in about 1 second; each one pulses as the shine passes and its value lands on the Total.
   The step time is the sweep split over the pieces (rollSweepStep), so a roll with many chips is no slower overall. ---------- */
const ROLL_SWEEP_MS = 1000, ROLL_LEAD_MS = 350;
const rollSweepStep = n => Math.max(140, Math.min(450, Math.round(ROLL_SWEEP_MS / Math.max(1, n))));
DICE.tally = null; // { id, start, steps }
function rollPlateTone(r) {
  if (!r || !r.revealed || r.sealed || !r.tier || r.tier === 'Locked in') return '';
  return r.tier === 'Critical Hit' ? 'crit' : r.tier === 'Amazing Success' ? 'great' : SUCCESS_TIERS.includes(r.tier) ? 'ok' : r.tier === 'Near Miss' ? 'near' : 'bad';
}
function tallyNow(r) { // { step, into } while this roll's count is running, else null
  const t = DICE.tally; if (!t || !r || t.id !== r.id) return null;
  const el = Date.now() - t.start; if (el < 0) return { step: -1, into: 0 }; // the beat: the die has the stage, the plate waits
  const ms = t.stepMs || TALLY_STEP_MS, step = Math.floor(el / ms);
  return step >= t.steps ? null : { step, into: el - step * ms, ms, el, steps: t.steps };
}
const natOf = r => !!r && !r.batch && (num(r.kept) === 20 || num(r.kept) === 1) ? num(r.kept) : 0; // v.0163: a Natural 1 gets the same finish as a 20
const isNat20 = r => natOf(r) > 0;
function sweepVars(tn) { // v.0454: the shine's length and how far along it is, so a redraw mid-sweep doesn't restart it
  return tn && tn.step >= 0 ? `--sw:${tn.ms * tn.steps}ms;--swd:-${tn.el}ms;--tp:${Math.max(260, Math.round(tn.ms * 1.6))}ms` : '--sw:0ms';
}
function tallyStart(r) {
  if (!r) return;
  let steps;
  if (r.batch) { const recs = (r.items || []).map(k => state.evades[k] || (r.view || {})[k]).filter(Boolean), c = tok(r.crawlerId); if (!recs.length) return;
    steps = 1 + Math.max(1, ...recs.map(e => e.nat === 20 || e.nat === 1 ? 1 : evadeRowChips(c, e).length)); }
  else steps = isNat20(r) ? 2 : 1 + rollChips(r).length; // v.0156: a Natural 20 gets its finish instead of the count
  const start = Date.now() + ROLL_LEAD_MS, stepMs = isNat20(r) ? 900 : rollSweepStep(steps); // a natural 1/20 keeps its own finish
  DICE.tally = { id: r.id, start, steps, stepMs };
  (DICE.tallyT || []).forEach(clearTimeout);
  DICE.tallyT = Array.from({ length: steps + 1 }, (_, k) => setTimeout(() => { if (DICE.tally && DICE.tally.id === r.id) spinRefresh(); }, ROLL_LEAD_MS + k * stepMs + 5));
  spinRefresh();
}
// the spin's lock-in starts the count (the die's lock pop is step 0)
spinTick = (orig => function () {
  const s = DICE.spin, r = state.roll; orig.apply(this, arguments);
  if (s && !DICE.spin && r && r.id === s.id) tallyStart(r);
})(spinTick);
rollCardHTML = (orig => function (r, gm) {
  let h = orig(r, gm); if (!r || r.batch) return h;
  const tn = tallyNow(r);
  if (isNat20(r) && !(typeof spinActive === 'function' && spinActive(r)) && !(tn && tn.step < 0)) { // v.0156: Natural 20 — the bonuses fall away and the die and the plate come together
    const since = tn ? tn.el : 0;
    h = h.replace(/<span class="rc-total[^"]*"><i>Total<\/i><b>-?\d+<\/b><\/span>/, `<span class="rc-total nat${natOf(r) === 1 ? ' nat1' : ''}"><i>Natural</i><b>${natOf(r)}</b></span>`);
    if (!tn) h = h.replace(/<span class="rc-parts">[^]*?(?=<span class="rc-eq">)/, '').replace('<span class="rc-eq">=</span>', '');
    h = h.replace('<div class="rc-dice">', `<div class="rc-dice ${tn ? 'nat20Fin' : 'nat20Done'}" style="--nd:-${since}ms">`);
    return tn ? `<div class="rcTally">${h}</div>` : h;
  }
  if (!tn) return h;
  const chips = rollChips(r), shown = num(r.kept) + chips.slice(0, tn.step).reduce((x, c) => x + c.v, 0), d = tn.into;
  h = h.replace(/<span class="rc-parts">[^]*?(?=<span class="rc-eq">)/, rollPartsHTML(r, tn.step - 1, d, true)); // the chip being added pulses
  h = h.replace(/<span class="rc-total[^"]*"><i>Total<\/i><b>-?\d+<\/b><\/span>/, tn.step < 0 ? `<span class="rc-total wait"><i>Total</i><b>–</b></span>`
    : `<span class="rc-total tPulse" style="animation-delay:-${d}ms"><i>Total</i><b>${shown}</b></span>`);
  // v.0141: the kept die's lock-in pop is its pulse for step 0 (no second pulse on top)
  return `<div class="rcTally" style="${sweepVars(tn)}">${h}</div>`;
})(rollCardHTML);
// v.0139: with Advantage / Disadvantage the die that doesn't count cracks in half at lock-in, and its right half sags.
// It stays cracked (no strike-through). The two halves are drawn from data-n, so the number splits along the crack too.
// v.0141: the lock-in pop and the crack keep their place when the card redraws mid-animation (no restart, no size jump)
const CRACK_MS = 1100;
function tagDelay(tag, ms) { // add an animation delay to one die tag, keeping any inline style it already has
  return /style="/.test(tag) ? tag.replace('style="', `style="--cd:-${ms}ms;animation-delay:-${ms}ms;`) : tag.replace(/>$/, ` style="--cd:-${ms}ms;animation-delay:-${ms}ms">`);
}
rollCardHTML = (orig => function (r, gm) {
  let h = orig(r, gm); if (!r) return h;
  const anim = DICE.flashId === r.id && Date.now() < DICE.flashUntil, since = anim ? Math.max(0, Date.now() - (DICE.flashUntil - CRACK_MS)) : 0;
  h = h.replace(/<span class="die (?![^"]*\b(?:kept|spinning|mended)\b)([^"]*)"([^>]*)>(\d+)<\/span>/g,
    (m, cls, rest, n) => `<span class="die cracked${anim ? ' crackAnim' : ''} ${cls}"${rest} data-n="${n}">${n}</span>`);
  if (anim) h = h.replace(/<span class="die [^"]*\b(?:lockFlash|crackAnim)\b[^"]*"[^>]*>/g, tag => tagDelay(tag, since));
  return h;
})(rollCardHTML);

/* ---------- v.0161 (GM request): damage on the dice card ----------
   When a crawler's hit is revealed and its damage rolled, a DAMAGE section appears under the hit and plays the same show as
   the d20: every damage die in its own shape (d4 triangle, d6 square, d8 diamond, d10 kite, d12 pentagon, d20 hexagon) spins
   with the number flicker, locks in, waits a beat, then the Damage plate counts up one piece a second — the dice, then each
   extra (Weapon, Rank dice, Amazing +F, Tactics, Called Play, ×-multipliers like Smush). Notes (Critical: dice ×2) and what the
   target actually lost show once it's done. Each screen starts its own show once the d20's show has finished. */
const DMG_SPIN_MS = 1200, DMG_LEAD_MS = 350; // v.0454: same pace as the roll card (1.2 s spin, flash, ~1 s sweep)
const dmgStep = d => rollSweepStep(1 + dmgChips(d).length);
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
  const sm = dmgStep(d); for (let k = 0; k <= steps; k++) DMG.T.push(setTimeout(spinRefresh, DMG_SPIN_MS + DMG_LEAD_MS + k * sm + 5));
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
  const sm = dmgStep(d), ce = el - DMG_SPIN_MS - DMG_LEAD_MS, step = spinning || lead ? -1 : Math.floor(ce / sm), into = step < 0 ? 0 : ce - step * sm;
  const counting = spinning || lead || step <= chips.length;
  const dice = (d.dice || []).map(k => `<span class="die kept ${dmgShape(k.s)}${spinning ? ' spinning' : lock ? ' lockFlash' : ''}" data-s="${k.s}" data-tip="none" title="${esc(k.tip || `d${k.s}${k.l === 'rank' ? ' · Rank die' : k.l === 'ambush' ? ' · Ambush' : ''}`)}"${lock ? ` style="animation-delay:-${el - DMG_SPIN_MS}ms"` : ''}>${spinning ? 1 + Math.floor(Math.random() * k.s) : (k.neg ? '−' : '') + k.v}</span>`).join('');
  const parts = chipsHTML(chips, counting ? step - 1 : -1, into, counting);
  const shown = diceSum + chips.slice(0, Math.max(0, step)).reduce((x, c) => x + num(c.v), 0);
  const plate = spinning ? '' : lead ? `<span class="rc-total dmgP wait"><i>Damage</i><b>–</b></span>`
    : counting ? `<span class="rc-total dmgP tPulse" style="animation-delay:-${into}ms"><i>Damage</i><b>${Math.min(shown, num(d.total))}</b></span>`
    : `<span class="rc-total dmgP done"><i>Damage</i><b>${num(d.total)}</b></span>`;
  const notes = counting ? '' : [...(d.notes || []), IS_PLAYER ? '' : d.dealt].filter(Boolean).map(n => `<span>${esc(n)}</span>`).join(''); // v.0163: what the target lost is GM-only
  return `<div class="rc-dmg${spinning ? ' dSpin' : ''}"><div class="rc-dmgH"><span class="rc-kind dmgK">Damage</span><span class="rc-what">${esc(d.name)} → <b>${esc(d.target)}</b>${d.type ? ` <span class="muted small">${esc(d.type)}</span>` : ''}</span></div>
    <div class="rc-dice${counting && step >= 0 ? ' dSweep' : ''}"${counting && step >= 0 ? ` style="${sweepVars({ step, ms: sm, el: ce, steps: 1 + chips.length })}"` : ''}>${dice}${parts}<span class="rc-eq"${spinning ? ' style="visibility:hidden"' : ''}>=</span>${plate}</div>${notes ? `<div class="rc-notes">${notes}</div>` : ''}</div>`;
}
rollCardHTML = (orig => function (r, gm) {
  const h = orig(r, gm); if (!r || r.batch || !r.dmg) return h;
  const sec = dmgHTML(r); if (!sec) return h;
  return h.includes('<div class="rc-gm">') ? h.replace('<div class="rc-gm">', sec + '<div class="rc-gm">') : h + sec;
})(rollCardHTML);
// ---------- v.0163 (bug note): the hit lands when the damage count finishes ----------
// Damage is applied when the hit is revealed, but every screen keeps showing the target as it was (Health Bar, Dying, defeated,
// Debuffs) until its own damage count ends. The GM's screen plays the swing / bite / bolt animation at that moment too.
const dmgShowMs = d => DMG_SPIN_MS + DMG_LEAD_MS + (1 + dmgChips(d).length) * dmgStep(d) + 150;
// v.0259 (GM request): the hit lands when the animation reaches the target, not when it starts (beams, arrows, bolts travel)
function dmgImpactMs(d) {
  if (!d || state.fxOff) return 0; let ty = 'slash'; try { ty = inferVfx(String(d.name || ''), {}).type; } catch (e) {}
  return ({ eyebeams: 460, beam: 520, arrow: 560, projectile: 600, lightning: 380, spit: 560, burst: 620, vortex: 520, slash: 260, bite: 300 })[ty] || 320;
}
function dmgHolding() { // the damage on the open roll hasn't finished showing on this screen yet
  const r = state.roll, d = r && !r.batch && r.dmg; if (!d || !d.before) return null;
  if (d.id !== DMG.id) return d; // not started yet (the d20 is still showing)
  return Date.now() < DMG.start + dmgShowMs(d) + dmgImpactMs(d) ? d : null;
}
function withHeld(fn) {
  const d = dmgHolding(), t = d && tok(d.before.id); if (!t) return fn();
  /* v.0438 (GM report: a rat vanished from Alyssa's target swarm before the damage dice had even rolled): a swarm's creatures are
     drawn from its creature squares (t.cells), which were redrawn the moment the damage was worked out. Those wait for the hit
     to land now too, like its Health Bar. */
  const now = { hb: t.hb, dead: t.dead, dying: t.dying, debuffs: t.debuffs, cells: t.cells, size: t.size }, sw = d.before.cells && Array.isArray(t.cells);
  t.hb = d.before.hb; t.dead = d.before.dead; if (d.before.dying == null) delete t.dying; else t.dying = d.before.dying; t.debuffs = d.before.debuffs || t.debuffs;
  if (sw) { t.cells = d.before.cells; t.size = d.before.size; }
  try { return fn(); } finally { t.hb = now.hb; t.dead = now.dead; if (now.dying == null) delete t.dying; else t.dying = now.dying; t.debuffs = now.debuffs; if (sw) { t.cells = now.cells; t.size = now.size; } }
}
renderBoard = (orig => function () { return withHeld(() => orig.apply(this, arguments)); })(renderBoard);
renderSide = (orig => function () { return withHeld(() => orig.apply(this, arguments)); })(renderSide);
if (typeof renderHud === 'function') renderHud = (orig => function () { return withHeld(() => orig.apply(this, arguments)); })(renderHud);
dmgStart = (orig => function (d) {
  orig.apply(this, arguments);
  const r = state.roll;
  DMG.T.push(setTimeout(() => { // the count is done: (GM) play the hit…
    if (!IS_PLAYER && r && r.dmgVfx && !r.vfxDone) { const v = r.dmgVfx, c = tok(v.c), t = tok(v.t); r.vfxDone = true; if (c && t) mutate(() => { pushVfx(c, t, v.o); }); }
  }, dmgShowMs(d)));
  DMG.t2 = setTimeout(() => { // …and when it gets there, the target shows what it did (Health Bar, Dying, defeated, Debuffs)
    renderBoard(); renderSide(); if (IS_PLAYER && typeof renderHud === 'function') renderHud();
    const t = d.before && tok(d.before.id); if (t) { const el = document.querySelector(`#tokens [data-id="${t.id}"]`); if (el && !state.fxOff) { el.classList.remove('hitLand'); void el.offsetWidth; el.classList.add('hitLand'); setTimeout(() => el.classList.remove('hitLand'), 520); } }
  }, dmgShowMs(d) + dmgImpactMs(d)); DMG.T.push(DMG.t2);
})(dmgStart);
// v.0551: and everyone it hit stays as they were until that swing lands (closing the card early used to drop a killed Mob first)
function closeHold(d) {
  if (!d || !d.before || state.fxOff) return; const end = Date.now() + dmgImpactMs(d) + 80, s = d.before, H = state.holds || (state.holds = []);
  for (const h of H) if (h.dmg === d.id) { h.dmg = null; h.end = end; Object.values(h.snaps).forEach(x => { x.end = end; }); }
  H.push({ id: uid(), kind: '', dmg: null, end, snaps: { [s.id]: { s: { hb: s.hb, dead: !!s.dead, dying: s.dying, debuffs: s.debuffs || [] }, end } }, lines: [], floats: [], notes: [], cel: null });
}
// a roll closed before its count finished still gets its swing
closeRoll = (orig => function () { const r = state.roll; if (!IS_PLAYER && r && r.dmgVfx && !r.vfxDone) { r.vfxDone = true; const v = r.dmgVfx, c = tok(v.c), t = tok(v.t); if (c && t) { pushVfx(c, t, v.o); closeHold(r.dmg); } } return orig.apply(this, arguments); })(closeRoll);

document.head.insertAdjacentHTML('beforeend', `<style>.token.hitLand .disc { animation: hitLand .5s ease-out } @keyframes hitLand { 0% { filter: brightness(2.2) saturate(1.4); transform: scale(1.08) } 100% { filter: none; transform: none } }</style>`);

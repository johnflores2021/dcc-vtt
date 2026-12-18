/* ---------- v.0264 (GM request): 🤖 Auto — the combat steps move on by themselves ----------
   A toggle next to the phase button on the top bar. While it's on, the app moves to the next step as soon as nothing is
   left that someone has to do, after a short beat so everyone sees what happened:
   • Declare: the Mobs have planned → on to React.
   • React: every crawler is locked in (or has nothing to react to) → Resolve.
   • Resolve: the Mobs are done walking, bashing and attacking → Act.
   • Act: every crawler has spent or ended their Actions → Clean Up. (The "Everyone's done" pop-up is skipped.)
   • Clean Up → next round.
   It always waits for: a roll a player still has to reveal, a hit that's still landing, a pop-up that's open, Mobs moving.
   A roll card that's finished (revealed, damage shown) closes by itself after a moment, like pressing Done.
   Setup (Step 0) and starting combat stay with the GM. The button shows what it's waiting on. Off by default. */
const AUTO = { key: '', since: null, rollId: null, rollAt: 0, why: '' };
const AUTO_DWELL = [1200, 1500, 1500, 800, 1200]; // v.0438 (GM request): shorter now that the dice live in the 🎲 Rolls box (players can look back there), so a step with nothing left to do moves on quickly // v.0270: React and Resolve hold 3½ s so crawlers see their Evade dice and how the attacks went // ms of "nothing to do" before each step moves on
function autoCrew() { return state.tokens.filter(t => t.kind === 'crawler' && inScene(t) && !t.dead && t.dying == null); }
function autoRollDone(r) {
  if (!r || !r.revealed || (r.ctx && r.ctx.retarget)) return false;
  if (r.kind === 'attack' && SUCCESS_TIERS.includes(r.tier) && !r.damageDone && !r.sealed) return false;
  return !(typeof dmgHolding === 'function' && dmgHolding());
}
function autoWaitingOn() { // '' = nothing left to do in this step
  const c = state.combat;
  if (!c.active) return 'off'; if (c.paused) return 'paused'; if (c.setup) return 'Setup is yours';
  const m = $('#modal'); if (m && m.classList.contains('on')) return 'a pop-up';
  const r = state.roll;
  for (const q of (typeof allRolls === 'function' ? allRolls() : [r]).filter(Boolean)) if (typeof dmgBusyD20 === 'function' && dmgBusyD20(q)) return 'dice rolling'; // v.0270: dice still tumbling on screen
  const sealedEvade = r && r.kind === 'evade' && c.active && c.step < 2; // v.0275: a locked-in Evade card stays up through React without holding it
  if (r && !sealedEvade) { const who = tok(r.crawlerId); return autoRollDone(r) ? 'roll card' : r.revealed ? 'the hit' : `${who ? who.name + '’s' : 'a'} roll`; }
  if ((state.rollQueue || []).length) return 'rolls';
  if (state.resolveQ || state.tokens.some(t => t.walking)) return 'Mobs moving';
  if ((state.decls || []).some(d => d.bashDoor && !d.bashDone && c.step >= 2 && (doorByKey(d.bashDoor) || [])[4] === 'door')) return 'a door bash';
  if (typeof bleedWait !== 'undefined' && bleedWait && bleedWait.length) return 'the hit';
  const crew = autoCrew();
  if (c.step === 1 && c.round > 0) { const n = crew.filter(t => !isLocked(t)); if (n.length) return n.map(t => t.name).join(', '); }
  if (c.step === 3) { const n = crew.filter(t => num(t.actions) > 0); if (n.length) return n.map(t => t.name).join(', '); }
  return '';
}
function autoLabel() {
  if (!state.autoPhases) return '🤖 Auto';
  const w = AUTO.why; return `🤖 Auto${w === '' ? ' · ▸' : w === 'off' ? '' : ` · ${esc(w.length > 22 ? w.slice(0, 21) + '…' : w)}`}`;
}
function autoTick() {
  if (IS_PLAYER || !state.autoPhases || (typeof SCN !== 'undefined' && SCN.running && !SCN.autoOK)) { AUTO.since = null; return; }
  const c = state.combat, key = `${c.active}|${c.round}|${c.step}|${!!c.setup}`;
  if (key !== AUTO.key) { AUTO.key = key; AUTO.since = null; }
  const r = state.roll; // a finished roll card closes itself after a moment
  // v.0275 (GM note): an Evade card stays until its results have been up for 6 s in Resolve (never closed while it's still sealed)
  const evade = r && r.kind === 'evade', keep = evade ? 0 : 1500, /* v.0467 (GM): an Evade card closes as soon as its results are out (the deck's Rolls box keeps them) */ /* v.0438: shorter, the card stays in the Rolls box history */ ready = r && autoRollDone(r) && !(evade && c.active && c.step < 2);
  if (ready) { if (AUTO.rollId !== r.id) { AUTO.rollId = r.id; AUTO.rollAt = Date.now(); } else if (Date.now() - AUTO.rollAt > keep) { AUTO.rollId = null; act('closeRoll'); } }
  else if (r && AUTO.rollId === r.id) AUTO.rollId = null;
  const why = autoWaitingOn(); if (why !== AUTO.why) { AUTO.why = why; const b = document.querySelector('[data-act="autoPhases"]'); if (b) b.innerHTML = autoLabel(); }
  if (why) { AUTO.since = null; return; }
  if (AUTO.since == null) { AUTO.since = Date.now(); return; }
  if (Date.now() - AUTO.since < (AUTO_DWELL[c.round === 0 ? 3 : c.step] || 1500)) return;
  AUTO.since = null; AUTO.key = ''; act('nextStep');
}
if (!IS_PLAYER) setInterval(() => autoTick(), 300); // by name, so later add-ons to autoTick run too
/* v.0467 (GM request: the Evade card can close right away, the deck's 🎲 Rolls box still shows it; results just play out): as soon
   as an Evade card's dice stop it closes on the next tick, in React too, Auto or not. The decks have it in their Rolls box by
   then ("Locked in" in React, the result filled in when Resolve reveals it). */
let evadeCloseId = null;
if (!IS_PLAYER) setInterval(() => {
  const r = state.roll, c = state.combat;
  const favorLeft = r && c.step < 2 && !r.rerolled && num((tok(r.crawlerId) || {}).favor) > 0; // can still spend AI Favor on it: keep it up through React
  if (!r || r.kind !== 'evade' || !c.active || !r.revealed || favorLeft || (typeof dmgBusyD20 === 'function' && dmgBusyD20(r))) { evadeCloseId = null; return; }
  if (evadeCloseId !== r.id) { evadeCloseId = r.id; return; } // one tick so every deck gets the revealed card first
  evadeCloseId = null; act('closeRoll');
}, 300);
renderTopbar = (orig => function () {
  const r = orig.apply(this, arguments), el = $('#topbar'); if (!el) return r;
  el.querySelectorAll('.tb-auto').forEach(b => b.remove()); // the bar only rebuilds when it changes: never stack a second one
  if (state.mode === 'explore') return r;
  const anchor = el.querySelector('.tb-next') || el.querySelector('[data-act="combatResume"]'); if (!anchor) return r;
  anchor.insertAdjacentHTML('afterend', `<button class="tb-btn tb-auto ${state.autoPhases ? 'on' : ''}" data-act="autoPhases" title="${state.autoPhases
    ? 'Auto is on: each step moves on by itself once nothing is left to do (finished roll cards close themselves). Click to turn it off.'
    : 'Turn on Auto: the combat steps move on by themselves once nobody has anything left to do. Setup and starting combat stay with you.'}">${autoLabel()}</button>`);
  return r;
})(renderTopbar);
act = (orig => function (name) {
  if (name === 'autoPhases') { mutate(() => { state.autoPhases = !state.autoPhases; }); AUTO.since = null; AUTO.why = '?'; toast(state.autoPhases ? '🤖 Auto on: steps move on by themselves.' : '🤖 Auto off.'); return; }
  if (name === 'nextStep') { AUTO.since = null; } // a manual move restarts the beat
  return orig.apply(this, arguments);
})(act);
openModal = (orig => function (html) { // the "Everyone's done — move on?" question answers itself
  if (state.autoPhases && !IS_PLAYER && /Everyone's done/.test(String(html))) return;
  return orig.apply(this, arguments);
})(openModal);
document.head.insertAdjacentHTML('beforeend', `<style>
.tb-btn.tb-auto { white-space: nowrap; max-width: 230px; overflow: hidden; text-overflow: ellipsis }
.tb-btn.tb-auto.on { background: #0e7490; border-color: #22d3ee; color: #ecfeff; box-shadow: 0 0 0 1px #22d3ee55, 0 0 12px #22d3ee44 }
</style>`);
// v.0275: an Evade card's results show in Step 3 (Resolve), as the card promises ("Results revealed in Phase 3")
nextStep = (orig => function () {
  const r = orig.apply(this, arguments), c = state.combat;
  if (c.active && c.step === 2) for (const q of (typeof allRolls === 'function' ? allRolls() : [state.roll]).filter(Boolean)) if (q.kind === 'evade' && q.sealed) delete q.sealed;
  return r;
})(nextStep);
// v.0281 (GM note): CPU crawlers under Auto. They play React by themselves, but in Act they wait for ▶ Act / 🤖 Act, so with
// Auto on they just stood there (and Auto waited on them, or the step got moved on and they never acted: evade, evade, evade).
// Now Auto starts their Act turn itself after a short beat, and once they've had it, their leftover Actions (nothing useful
// to do) don't hold the step up.
const autoCpuDone = t => typeof cpuOn === 'function' && cpuOn(t) && t.cpuTurn === `${state.combat.round}` && !(typeof cpuBusy !== 'undefined' && cpuBusy);
autoWaitingOn = (orig => function () {
  const c = state.combat;
  if (c.active && c.step === 3 && !c.setup && typeof cpuBusy !== 'undefined' && cpuBusy) return 'CPU crawlers acting';
  const w = orig.apply(this, arguments); if (!w || !(c.active && c.step === 3)) return w;
  if (w !== autoCrew().filter(t => num(t.actions) > 0).map(t => t.name).join(', ')) return w; // waiting on something else (a roll, a pop-up…)
  const left = autoCrew().filter(t => num(t.actions) > 0 && !autoCpuDone(t)); // CPU crawlers that had their turn are done
  if (typeof cpuReady === 'function' && left.some(t => cpuReady(t) && t.cpuTurn !== `${c.round}`)) return 'CPU crawlers';
  return left.map(t => t.name).join(', ');
})(autoWaitingOn);
autoTick = (orig => function () {
  orig.apply(this, arguments);
  const c = state.combat; if (IS_PLAYER || !state.autoPhases || !c.active || c.step !== 3 || c.setup || c.paused || (typeof SCN !== 'undefined' && SCN.running && !SCN.autoOK)) return;
  if (typeof cpuReady !== 'function' || state.roll || (typeof cpuBusy !== 'undefined' && cpuBusy)) return;
  const ready = state.tokens.filter(t => cpuReady(t) && t.cpuTurn !== `${c.round}`); if (!ready.length) return;
  const k = `${c.round}|${c.step}`; if (AUTO.cpuKey !== k) { AUTO.cpuKey = k; AUTO.cpuAt = Date.now(); return; }
  if (Date.now() - AUTO.cpuAt > 1500) { AUTO.cpuAt = Infinity; act('cpuGo'); }
})(autoTick);
// v.0305 (GM note): when every crawler on the map is dead, Auto turns itself off instead of cycling rounds forever
autoTick = (orig => function () {
  const c = state.combat;
  if (!IS_PLAYER && state.autoPhases && c.active && !(typeof SCN !== 'undefined' && SCN.running && !SCN.autoOK)) {
    const crew = state.tokens.filter(t => t.kind === 'crawler' && inScene(t));
    if (crew.length && crew.every(t => t.dead)) { mutate(() => { state.autoPhases = false; log('🤖 Every crawler is dead: Auto is off.'); }); AUTO.since = null; toast('🤖 Every crawler is dead: Auto is off.'); return; }
  }
  return orig.apply(this, arguments);
})(autoTick);

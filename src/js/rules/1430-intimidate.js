/* ---------- v.0220 (GM request): Intimidate works on a target, in or out of a fight ----------
   Skills → 🛠 Intimidate → pick a Mob on the map (ghost lines like attacks): it has to be within 30 ft and able to see you.
   Book (Intimidate Skill): a Cha-Opposed Skill Check, with Disadvantage if either side has attacked or taken a hostile stance
   in this encounter (in a fight: always). Opposed Difficulty (p. 61): 10 + the target's Cha Mod + Floor Number.
   d20 + Intimidate Ranks + Str Mod. On Success or better:
     • the target gains Staggered;
     • Rank 5: until the end of the next round it can only use its Actions to move away from the crawler (the Mob AI backs off);
     • Rank 10: also Woozy;   • Rank 15: it drops what it holds and is Paralyzed.
   In a fight it's a Check: 1 Action, in Step 4 (Act). Out of a fight it's free.
   Animation (every screen): the crawler swells up for 3 seconds with shout lines and ❗ around it; when the dice are revealed
   the target cowers and shakes (Success) or shrugs it off. */
const INTIM_FT = 30;
const intimEye = c => doorEye(c);
function intimTargets(c) {
  const eye = intimEye(c);
  return state.tokens.filter(m => m.kind === 'mob' && !m.dead && inScene(m) && !m.hidden && distFt(eye, m) <= INTIM_FT && losOK(m, eye));
}
function intimWhy(c, m) {
  if (!c || c.kind !== 'crawler' || c.dead || c.dying != null) return "They can't do that right now.";
  if (state.roll && !state.roll.revealed) return 'Finish the open roll first.';
  if (!m || m.dead || !intimTargets(c).includes(m)) return 'Pick a Mob within 30 ft that can see them.';
  if (state.combat.active) { if (state.combat.step !== 3) return 'Intimidate is a Check: do it in Step 4 (Act).'; if (num(c.actions) < 1) return `${c.name} has no Actions left.`; }
  return '';
}
function intimStart(c, m) {
  const why = intimWhy(c, m); if (why) return why;
  const rk = rankOf(c, 'Intimidate'), mod = rk + statMod(st(c, 'str')), dc = 10 + statMod(st(m, 'cha')) + F(), hostile = state.combat.active;
  if (state.combat.active) c.actions--;
  const err = startRoll({ crawlerId: c.id, label: `Intimidate → ${m.name}`, kind: 'check', dc, mod, modes: [...(hostile ? ['dis'] : []), ...(rk ? [] : ['dis'])],
    modText: `Intimidate ${rk} + Str ${statMod(st(c, 'str'))}${hostile ? ' · Disadvantage (hostile)' : ''}${rk ? '' : ' · untrained'}`, ctx: { intimidate: m.id, rank: rk } });
  if (err) { if (state.combat.active) c.actions++; return err; }
  c.shoutAt = Date.now(); m.intimAt = null;
  log(`😤 ${c.name} tries to Intimidate ${m.name}${state.combat.active ? ' (1 Action)' : ''}: vs ${dc} (10 + Cha ${statMod(st(m, 'cha'))} + Floor ${F()}).`);
  return '';
}
revealRoll = (orig => function () {
  const r = state.roll, res = orig.apply(this, arguments);
  if (r && r.revealed && r.ctx && r.ctx.intimidate && !r.intimDone) {
    r.intimDone = true; const c = tok(r.crawlerId), m = tok(r.ctx.intimidate), rk = num(r.ctx.rank), ok = SUCCESS_TIERS.includes(r.tier);
    if (m && !m.dead) {
      m.intimAt = Date.now(); m.intimOk = ok;
      if (ok) {
        const got = ['Staggered'];
        log(addDebuff(m, 'Staggered'));
        if (rk >= 5 && state.combat.active) { m.fleeFrom = { id: c.id, round: state.combat.round }; got.push('backs away'); }
        if (rk >= 10) { log(addDebuff(m, 'Woozy')); got.push('Woozy'); }
        if (rk >= 15) { log(addDebuff(m, 'Paralyzed')); log(`${m.name} drops everything it was holding.`); got.push('Paralyzed'); }
        log(`😱 ${m.name} is intimidated (${got.join(', ')}).`); floatText(m, '😱 Intimidated!', '#fbbf24');
        if (m.unaware && state.combat.active) delete m.unaware;
      } else { log(`😒 ${m.name} isn't impressed.`); floatText(m, '😒 Unimpressed', '#9ca3af'); }
    }
  }
  return res;
})(revealRoll);
// Rank 5: until the end of the next round, the Mob only moves away from the crawler
const fleeActive = m => { const f = m && m.fleeFrom; if (!f || !state.combat.active) return null; if (state.combat.round > f.round + 1) { delete m.fleeFrom; return null; } const c = tok(f.id); return c && !c.dead ? c : null; };
aiPlanOne = (orig => function (m, reserved) {
  const c = fleeActive(m); if (!c) return orig.apply(this, arguments);
  const spots = aiField(m, aiRunFt(m)).filter(s => s.cost === 0 || !aiTaken(m, s.x, s.y, reserved));
  const to = spots.sort((a, b) => distFt({ ...m, x: b.x, y: b.y }, c) - distFt({ ...m, x: a.x, y: a.y }, c) || a.cost - b.cost)[0];
  return { moveTo: to && to.cost ? to : null, cost: to ? to.cost : 0, atkIdx: -1, why: `😱 Intimidated: backs away from ${c.name}` };
})(aiPlanOne);
playerState = (orig => function () { const s = orig.apply(this, arguments); (s.tokens || []).forEach(t => { delete t.fleeFrom; }); return s; })(playerState);
// targets in the Skills panel (the icon then aims like an attack: ghost lines, tap a Mob)
skillsBarHTML = (orig => function (t, deck) {
  let h = orig.apply(this, arguments); if (!effectiveSkills(t).some(s => low(s.name) === 'intimidate')) return h;
  const ts = intimTargets(t), key = `${t.id}:skl:Intimidate`;
  const btns = ts.length ? `<span class="tgtBtns">${ts.map(m => `<button class="sm tgtBtn" ${deck ? `data-deckintim="${m.id}"` : `data-act="intimidate" data-id="${t.id}"`} data-tgt="${m.id}" title="Intimidate ${esc(m.name)}">${esc(String(m.name).slice(0, 2).toUpperCase())}</button>`).join('')}</span>`
    : '<span class="muted small">No Mob within 30 ft that can see you.</span>';
  return h.replace(new RegExp(`(<div class="abPop" data-abpop="${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>[\\s\\S]*?<div class="row"><span class="grow"></span>)(<button[^>]*>Use</button>)`), `$1${btns}`);
})(skillsBarHTML);
act = (orig => function (name, id, el) {
  if (name === 'intimidate') { const c = tok(id), m = tok(el && el.dataset.tgt); const why = intimWhy(c, m); if (why) return toast(why); mutate(() => { const e = intimStart(c, m); if (e) { toast(e); return false; } }); return; }
  return orig.apply(this, arguments);
})(act);
if (IS_DECK) document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-deckintim]'); if (!b || b.disabled) return;
  e.preventDefault(); deckSend('deckIntimidate', { target: b.dataset.deckintim });
});
handleRequest = (orig => function (m) {
  if (m && m.kind === 'deckIntimidate') { const t = deckClaimOK(m); if (!t) return; const tg = tok(m.target); const why = intimWhy(t, tg); if (why) { deckNote(t, why); commit(); return; } mutate(() => { const e = intimStart(t, tg); if (e) { deckNote(t, e); return false; } }); return; }
  return orig(m);
})(handleRequest);
// the shout and the reaction
const SHOUT_MS = 3000, REACT_MS = 1700;
renderBoard = (orig => function () {
  const r = orig.apply(this, arguments);
  try {
    const now = Date.now(); let next = 0;
    document.querySelectorAll('#tokens .token').forEach(el => {
      const t = tok(el.dataset.id); if (!t) return;
      const sh = t.shoutAt && now - t.shoutAt < SHOUT_MS, re = t.intimAt && now - t.intimAt < REACT_MS;
      el.classList.toggle('shouting', !!sh); el.classList.toggle('cowering', !!(re && t.intimOk)); el.classList.toggle('unfazed', !!(re && !t.intimOk));
      let fx = el.querySelector(':scope > .shoutFx');
      if (sh && !fx) { fx = document.createElement('span'); fx.className = 'shoutFx';
        fx.innerHTML = Array.from({ length: 10 }, (_, i) => `<i style="--a:${i * 36 + 18}deg;animation-delay:${(i % 4) * .12}s"></i>`).join('') + ['❗', '💢', '❗', '💢', '❗'].map((g, i) => `<b style="--a:${-100 + i * 50}deg;animation-delay:${i * .18}s">${g}</b>`).join('');
        el.appendChild(fx); }
      if (!sh && fx) fx.remove();
      if (sh) next = Math.max(next, t.shoutAt + SHOUT_MS); if (re) next = Math.max(next, t.intimAt + REACT_MS);
    });
    if (next) { clearTimeout(renderBoard.intimT); renderBoard.intimT = setTimeout(() => renderBoard(), next - now + 30); }
  } catch (e) {}
  return r;
})(renderBoard);
document.head.insertAdjacentHTML('beforeend', `<style>
  .token .disc { transition: transform .35s cubic-bezier(.3,1.6,.5,1) }
  .token.shouting { z-index: 30 } .token.shouting .disc { transform: scale(1.45); box-shadow: 0 0 0 4px #f59e0b, 0 0 32px rgba(245,158,11,.95) }
  .shoutFx { position: absolute; inset: 0; pointer-events: none }
  .shoutFx i { position: absolute; left: 50%; top: 50%; width: 5px; height: 42%; margin-left: -2.5px; background: linear-gradient(#fde68a, #f59e0b); border-radius: 2px;
    transform-origin: 50% 0; transform: rotate(var(--a)) translateY(78%); animation: shoutLine .6s ease-out infinite }
  .shoutFx b { position: absolute; left: 50%; top: 50%; font-size: 22px; transform: rotate(var(--a)) translateY(-130%) rotate(calc(var(--a) * -1)); animation: shoutPop .75s ease-out infinite; filter: drop-shadow(0 1px 2px #000) }
  @keyframes shoutLine { 0% { opacity: 0; transform: rotate(var(--a)) translateY(60%) scaleY(.4) } 40% { opacity: 1 } 100% { opacity: 0; transform: rotate(var(--a)) translateY(130%) scaleY(1) } }
  @keyframes shoutPop { 0% { opacity: 0; transform: rotate(var(--a)) translateY(-95%) rotate(calc(var(--a) * -1)) scale(.6) } 30% { opacity: 1 } 100% { opacity: 0; transform: rotate(var(--a)) translateY(-150%) rotate(calc(var(--a) * -1)) scale(1.15) } }
  .token.cowering .disc { animation: cower 1.6s ease-out } .token.unfazed .disc { animation: unfazed .8s ease-out }
  @keyframes cower { 0% { transform: scale(1) } 12% { transform: scale(.82) translateX(-3px) } 20% { transform: scale(.82) translateX(3px) } 28% { transform: scale(.82) translateX(-3px) } 36% { transform: scale(.82) translateX(3px) } 44% { transform: scale(.84) translateX(-2px) } 60% { transform: scale(.86) } 100% { transform: scale(1) } }
  @keyframes unfazed { 0%,100% { transform: rotate(0) } 30% { transform: rotate(-6deg) } 60% { transform: rotate(5deg) } }
</style>`);

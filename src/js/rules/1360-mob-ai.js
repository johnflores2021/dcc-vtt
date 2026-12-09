/* ---------- v.0148 (GM request): Mob AI — Mobs plan their own Declare step; moving on is the GM's approval ----------
   When a round's Step 1 (Declare) begins, every Mob that is in the fight (aware, not hidden, not "I'll run this one") and has
   nothing declared yet plans a move and an attack. The GM sees the ghosts and lines as usual and can drag, change or delete
   any of it; pressing Next is the approval. Each plan carries a one-line reason, shown in the Mob's Inspect panel (GM only).

   Who to attack, in order:
     1. Reachable this turn (Move + attack, p. 81) beats "has to run there".
     2. A crawler nobody else is fighting (no other Mob next to them, no other attack declared on them) beats one already engaged.
        Mindless Mobs ignore this and go for the nearest.
     3. Then a score by personality: distance, low Health Bar, low Evade, squishy (ranged or casters), grudge (who hurt it last),
        and "don't overkill" (skip a crawler the attacks already declared should drop).
   Dying crawlers are left alone, except by Hunters, who take one only when no living crawler is in reach (or as their wild pick).
   Bosses never go after Dying crawlers.
   About 1 time in 6 a Mob takes its second-best choice (Toggles turns that off).
   Personalities: Brute, Hunter, Skirmisher, Guard, Coward, Mindless, Boss. Untagged Mobs get one from their bestiary type.
   Taunt still works as before: it's a Step 2 reaction that pulls declared attacks onto the Taunter. */
const AI_PERSONAS = { brute: '🪓 Brute', hunter: '🐺 Hunter', skirmisher: '🏹 Skirmisher', guard: '🛡 Guard', coward: '🐀 Coward', mindless: '🧟 Mindless', boss: '👑 Boss' };
const AI_PERSONA_TIPS = {
  brute: 'Goes for the closest crawler.', hunter: 'Goes for the weakest or most hurt; may finish off the Dying when no one else is in reach.',
  skirmisher: 'Keeps its distance, likes soft targets.', guard: 'Stays within 30 ft of where it started; only fights what comes close.',
  coward: 'Runs out of sight at 25% Health Bar or when half its group is down.', mindless: 'Nearest crawler, never retreats, ignores who is already engaged.',
  boss: 'Biggest attack on the biggest threat; never bothers with the Dying.' };
const aiOn = () => !state.mobAiOff;
const aiMove = m => (m.move === 0 || m.move === '0') ? 0 : mobMoveFt(m); // Move 0 = bolted down (it can still attack)
function aiGuess(m) {
  if (isBoss(m)) return 'boss';
  const ty = String(m.type || '').toLowerCase();
  if (/undead|construct|ooze|insect|amalgam/.test(ty)) return 'mindless';
  if ((m.attacks || []).length && m.attacks.every(a => num(a.range, 5) > 10)) return 'skirmisher';
  if (/animal|beast|reptile/.test(ty)) return 'hunter';
  return 'brute';
}
const aiPersona = m => (m.aiPersona && AI_PERSONAS[m.aiPersona]) ? m.aiPersona : aiGuess(m);
function aiAvg(expr) { // average of a damage expression like "2d6+3", "1d8+F"
  const s = String(expr || '').replace(/\bF\b/g, String(F())).replace(/\s+/g, ''); let tot = 0;
  for (const m of s.matchAll(/([+-]?)(\d*)d(\d+)/gi)) tot += (m[1] === '-' ? -1 : 1) * num(m[2] || 1) * (num(m[3]) + 1) / 2;
  for (const m of s.replace(/([+-]?)(\d*)d(\d+)/gi, '').matchAll(/([+-]?)(\d+)/g)) tot += (m[1] === '-' ? -1 : 1) * num(m[2]);
  return Math.max(0, tot);
}
const aiEvBonus = c => statMod(st(c, 'dex')) + gearMod(c, 'evade');
function aiExpDmg(m, a, c) { // expected damage of one attack on crawler c, after Evade and DR
  const dc = atkDC(m, a), pHit = Math.min(.95, Math.max(.05, (dc - 1 - aiEvBonus(c)) / 20));
  return pHit * Math.max(0, aiAvg(typeof swarmDmg === 'function' ? swarmDmg(m, a) : a.dmg) - drOf(c));
}
const aiSquishy = c => (c.attacks || []).some(a => num(a.range, 5) > 10) || mpMax(c) > 0;
const aiRanged = a => num(a.range, 5) > 10;
function aiOverlap(x, y, s, o, ox, oy) { const os = o.size || 1; return x < ox + os && ox < x + s && y < oy + os && oy < y + s; }
function aiTaken(m, x, y, reserved) { // would m standing at x,y overlap another token (where it is now, or where it plans to end up)?
  const s = m.size || 1;
  for (const o of state.tokens) { if (o === m || o.dead || !inScene(o) || o.x == null) continue; const p = o.kind === 'mob' ? plannedPos(o) : o; if (aiOverlap(x, y, s, o, Math.round(p.x), Math.round(p.y))) return true; }
  for (const r of reserved) if (aiOverlap(x, y, s, { size: r.size }, r.x, r.y)) return true;
  return false;
}
function aiTrapCells() { const out = new Set(); for (const o of state.objects || []) if (o.trap && !o.disarmed) out.add(CK(Math.floor(num(o.x)), Math.floor(num(o.y)))); return out; }
function aiEngaged(c, m) { // is another Mob already fighting crawler c?
  if (state.tokens.some(o => o !== m && o.kind === 'mob' && !o.dead && inScene(o) && !o.unaware && distFt(plannedPos(o), c) <= 5)) return true;
  return state.decls.some(d => !d.resolved && d.mobId !== m.id && d.atkIdx >= 0 && (d.targetId === c.id || (d.areaSpec && affectedBy(d).some(x => x.id === c.id))));
}
function aiIncoming(c) { // average damage already declared at crawler c
  let t = 0; for (const d of state.decls) { if (d.resolved || d.atkIdx < 0 || d.targetId !== c.id) continue; const mm = tok(d.mobId), a = mm && mm.attacks[d.atkIdx]; if (a) t += aiExpDmg(mm, a, c); }
  return t;
}
const aiHbLeftDmg = c => Math.max(0, num(c.hb)) * slotValue(c); // roughly how much damage drops them
function aiScore(p, m, c, exp) {
  const dist = distFt(m, c), hp = c.hbSlots ? c.hb / c.hbSlots : 1, ev = aiEvBonus(c), sq = aiSquishy(c) ? 1 : 0, gr = m.aiGrudge === c.id ? 1 : 0;
  let s = { brute: 50 - dist * 1.5 + (1 - hp) * 5 + gr * 8, hunter: 30 * (1 - hp) + (8 - ev) * 2 + sq * 6 - dist * .5 + gr * 4,
    skirmisher: (8 - ev) * 2 + sq * 10 - dist * .3 + (1 - hp) * 8, boss: num(c.level, 1) * 3 + gr * 10 + sq * 4 - dist * .3,
    guard: -dist, coward: 50 - dist * 1.5 + gr * 6, mindless: -dist }[p] ?? -dist;
  s += exp * .5;
  if (c.dying == null && aiIncoming(c) >= aiHbLeftDmg(c) && aiHbLeftDmg(c) > 0) s -= 40; // already going down: look elsewhere
  return s;
}
// every square m can stand on this turn and what it costs; Guards stay near home
function aiField(m, budget) {
  const f = findPath(m, m, null, budget) || new Map(), p = aiPersona(m), out = [], traps = aiTrapCells();
  for (const [k, cost] of f) { const [x, y] = k.split(',').map(Number);
    if (traps.has(k) && cost > 0) continue;
    if (p === 'guard' && m.aiHome && Math.max(Math.abs(x - m.aiHome.x), Math.abs(y - m.aiHome.y)) > 6) continue;
    out.push({ x, y, cost }); }
  return out;
}
function aiReach(a) { // how far an attack reaches: its range, or for areas how far the template goes from the Mob
  const ar = atkArea(a); if (!ar) return num(a.range, 5);
  return ar.shape === 'Blast' || ar.shape === 'Splash' ? Math.max(num(a.range, 5), 5) : Math.max(5, ar.len);
}
function aiAreaHits(m, i, moveTo, c) { // who an area attack aimed at crawler c would catch: { crawlers, mobs, aim }
  const a = m.attacks[i], ar = atkArea(a), aim = ar.shape === 'Burst' ? null : { x: c.x + (c.size || 1) / 2, y: c.y + (c.size || 1) / 2 };
  const tmp = { id: 'aiTmp', mobId: m.id, n: 0, moveTo: moveTo ? { x: moveTo.x, y: moveTo.y } : null, atkIdx: i, areaSpec: ar, targetId: null, resolved: false, aim };
  state.decls.push(tmp); let hit = []; try { hit = affectedBy(tmp); } catch (e) {} finally { const k = state.decls.indexOf(tmp); if (k >= 0) state.decls.splice(k, 1); }
  return { crawlers: hit.map(h => tok(h.id)).filter(t => t && t.kind === 'crawler' && !t.dead), mobs: hit.map(h => tok(h.id)).filter(t => t && t.kind === 'mob' && t.id !== m.id && !t.dead), aim };
}
function aiBestSpot(m, c, a, spots, reserved, prefFar) { // where to stand to hit c with a; null if nowhere this turn
  let best = null;
  for (const s of spots) {
    if ((s.cost > 0 && aiTaken(m, s.x, s.y, reserved))) continue;
    const pos = { ...m, x: s.x, y: s.y };
    if (distFt(pos, c) > aiReach(a) || !losOK(pos, c)) continue;
    const near = state.tokens.filter(o => o.kind === 'crawler' && !o.dead && inScene(o)).reduce((v, o) => Math.min(v, distFt(pos, o)), 999);
    const key = prefFar ? Math.min(near, 40) * 10 - s.cost : -s.cost * 10 - distFt(pos, c) / 5;
    if (!best || key > best.key) best = { ...s, key };
  }
  return best;
}
function aiPlanOne(m, reserved, opts = {}) {
  const p = aiPersona(m), why = [AI_PERSONAS[p]], big = m.tier !== 'mob', avoid = opts.avoid || new Set();
  // v.0154: Elites/Bosses: an attack Action allows a 10 ft Step; a Move Action goes Move + 10 ft.
  // v.0164: ordinary Mobs get their Steps too (Move 20+S, p. 271): Move + 2 Steps and attack, or 2 × (Move + Step) with no attack.
  const L = mobLegs(m), mv = big ? Math.min(10, aiMove(m) ? 10 : 0) : (aiMove(m) ? L.atk : 0), runFt = big ? (aiMove(m) ? aiMove(m) + 10 : 0) : (aiMove(m) ? L.run : 0);
  const crew = state.tokens.filter(c => c.kind === 'crawler' && !c.dead && inScene(c) && !c.sneak);
  if (!crew.length) return null;
  const home = m.aiHome || (m.aiHome = { x: m.x, y: m.y });
  // Coward: run when hurt or when half its group is down
  if (p === 'coward') {
    const base = String(m.name).replace(/\s+\d+$/, ''), grp = state.tokens.filter(o => o.kind === 'mob' && inScene(o) && String(o.name).replace(/\s+\d+$/, '') === base);
    if ((m.hbSlots && m.hb / m.hbSlots <= .25) || (grp.length > 1 && grp.filter(o => o.dead).length * 2 >= grp.length)) {
      const spots = aiField(m, runFt).filter(s => s.cost === 0 || !aiTaken(m, s.x, s.y, reserved));
      const sc = s => { const pos = { ...m, x: s.x, y: s.y }; return crew.reduce((v, c) => Math.min(v, distFt(pos, c)), 999) + (crew.some(c => losOK(pos, c)) ? 0 : 60); };
      const to = spots.sort((a, b) => sc(b) - sc(a))[0];
      return { moveTo: to && to.cost ? to : null, cost: to ? to.cost : 0, atkIdx: -1, why: [...why, 'flees'].join(' · ') };
    }
  }
  const spots = aiField(m, mv), atks = (m.attacks || []).map((a, i) => ({ a, i }));
  const cands = [];
  for (const c of crew) {
    const dying = c.dying != null;
    if (dying && (p !== 'hunter')) continue;
    if (p === 'guard' && distFt({ ...m, x: home.x, y: home.y }, c) > 30 + mv) continue;
    let plan = null;
    for (const { a, i } of atks) {
      const spot = aiBestSpot(m, c, a, spots, reserved, p === 'skirmisher' || aiRanged(a));
      if (!spot) continue;
      let exp = aiExpDmg(m, a, c), aim = null;
      if (atkArea(a)) { // an area attack aimed at c: never if it would catch another Mob; worth what it catches
        const h = aiAreaHits(m, i, spot.cost ? spot : null, c);
        if (h.mobs.length || !h.crawlers.some(x => x.id === c.id)) continue;
        exp = h.crawlers.reduce((v, t) => v + aiExpDmg(m, a, t), 0); aim = h.aim || 'burst';
      }
      if (!plan || exp > plan.exp) plan = { spot, atkIdx: i, exp, aim };
    }
    cands.push({ c, plan, dying, eng: aiEngaged(c, m), score: aiScore(p, m, c, plan ? plan.exp : 0) - 12 * num((opts.hits || {})[c.id]) }); // spread a Boss's hits around
  }
  if (!cands.length) return null;
  const liveReach = cands.some(x => x.plan && !x.dying);
  const tierOf_ = x => (x.dying ? (liveReach ? -1 : 0) : 0) + (x.plan ? 2 : 0) + (x.plan && !x.eng && p !== 'mindless' ? 1 : 0) - (x.plan && avoid.has(x.c.id) ? 1.5 : 0); // v.0154: a Boss switches targets after each hit when it can
  cands.sort((a, b) => tierOf_(b) - tierOf_(a) || b.score - a.score);
  let pick = cands[0];
  if (!state.mobAiNoChaos && cands[1] && Math.random() < 1 / 6 && (!!cands[1].plan === !!pick.plan)) { pick = cands[1]; why.push('wild pick'); }
  if (pick.dying && p === 'hunter') why.push(`finishing ${pick.c.name}`);
  if (pick.plan && avoid.has(pick.c.id)) why.push('nobody else within a Step');
  const c = pick.c;
  if (!pick.plan) { // nobody in reach: close in with both Moves, each with its Step (ordinary Mobs), or one Move (Elites, Bosses)
    if (p === 'guard') return { moveTo: null, cost: 0, atkIdx: -1, why: [...why, 'holds its post'].join(' · ') };
    const far = aiField(m, runFt).filter(s => s.cost > 0 && !aiTaken(m, s.x, s.y, reserved));
    const to = far.sort((a, b) => distFt({ ...m, x: a.x, y: a.y }, c) - distFt({ ...m, x: b.x, y: b.y }, c) || a.cost - b.cost)[0];
    return to ? { moveTo: to, cost: to.cost, atkIdx: -1, targetName: c.name, why: [...why, `closing on ${c.name}`].join(' · ') } : null;
  }
  why.push(pick.eng ? `${c.name} (already engaged)` : `${c.name} (unengaged)`);
  if (c.hbSlots && c.hb / c.hbSlots <= .4 && !pick.dying) why.push('wounded');
  if (m.aiGrudge === c.id) why.push('grudge');
  const out = { focusId: c.id, moveTo: pick.plan.spot.cost ? pick.plan.spot : null, cost: pick.plan.spot.cost, atkIdx: pick.plan.atkIdx, targetId: pick.plan.aim ? null : c.id,
    aim: pick.plan.aim && pick.plan.aim !== 'burst' ? pick.plan.aim : null, why: why.join(' · '), exp: pick.plan.exp };
  if (pick.plan.aim) { out.why += ` · ${m.attacks[pick.plan.atkIdx].name} (area)`; return out; }
  // an area attack from the same spot, if it catches 2+ crawlers and no Mobs and beats the single hit
  for (let i = 0; i < (m.attacks || []).length; i++) {
    const a = m.attacks[i]; if (!atkArea(a)) continue;
    const pos = { ...m, x: out.moveTo ? out.moveTo.x : m.x, y: out.moveTo ? out.moveTo.y : m.y }; if (distFt(pos, c) > aiReach(a) || !losOK(pos, c)) continue;
    const h = aiAreaHits(m, i, out.moveTo, c), tot = h.crawlers.reduce((v, t) => v + aiExpDmg(m, a, t), 0);
    if (h.crawlers.length >= 2 && !h.mobs.length && tot > out.exp) Object.assign(out, { atkIdx: i, targetId: null, aim: h.aim, exp: tot, why: out.why + ` · ${a.name} catches ${h.crawlers.length}` });
  }
  return out;
}
// v.0155 (table ruling): a Boss opens every round with a full Move (Move + 10 ft) toward a crawler it didn't attack last round,
// so one crawler can't wall themselves off and tank the whole fight. Its attacks then start on that crawler.
function aiBossOpening(m, reserved, prev) {
  const crew = state.tokens.filter(c => c.kind === 'crawler' && !c.dead && c.dying == null && inScene(c) && !c.sneak); if (!crew.length) return null;
  const ft = aiMove(m) ? aiMove(m) + 10 : 0;
  const pick = crew.map(c => ({ c, v: (prev.has(c.id) ? -1000 : 0) + aiScore('boss', m, c, 0) })).sort((a, b) => b.v - a.v)[0].c;
  const spots = aiField(m, ft).filter(s => s.cost === 0 || !aiTaken(m, s.x, s.y, reserved));
  const to = spots.sort((a, b) => distFt({ ...m, x: a.x, y: a.y }, pick) - distFt({ ...m, x: b.x, y: b.y }, pick) || a.cost - b.cost)[0];
  return { moveTo: to && to.cost ? to : null, cost: to ? to.cost : 0, atkIdx: -1, focusId: pick.id,
    why: `${AI_PERSONAS.boss} · opening Move toward ${pick.name}${prev.has(pick.id) ? ' (nobody new to go after)' : ' (new target)'}` };
}
function aiDeclare(m, plan) {
  newDecl(m.id); const d = state.decls[state.decls.length - 1];
  if (plan.moveTo) { d.moveTo = { x: plan.moveTo.x, y: plan.moveTo.y }; d.moveFt = plan.cost; }
  if (plan.atkIdx >= 0) { setDeclAttack(d, plan.atkIdx); if (plan.aim) d.aim = plan.aim; else d.targetId = plan.targetId || null; }
  d.aiWhy = plan.why; d.ai = 1; if (plan.focusId) d.aiFocus = plan.focusId;
  return d;
}
function mobAiPlanAll(only) {
  if (IS_PLAYER || !aiOn()) return 0;
  const c = state.combat; if (!c.active || c.setup || c.round < 1 || c.step !== 0) return 0;
  const crew = state.tokens.filter(t => t.kind === 'crawler' && !t.dead && inScene(t));
  const mobs = (only ? [only] : state.tokens.filter(m => m.kind === 'mob' && !m.dead && inScene(m) && !m.hidden && !m.unaware && !m.aiOff && !/NPC \(non-hostile/.test(m.notes || '')
    && !declsOf(m.id).some(d => !d.resolved)))
    .sort((a, b) => crew.reduce((v, t) => Math.min(v, distFt(a, t)), 999) - crew.reduce((v, t) => Math.min(v, distFt(b, t)), 999));
  const reserved = []; let n = 0;
  for (const m of mobs) {
    // v.0149: an ordinary Mob plans once (Move + attack, or 2 Moves). Elites and Bosses plan each Action from where the
    // last one left them: move up to their Move and attack if someone is in reach, otherwise spend the Action closing in.
    const acts = m.tier === 'mob' ? 1 : Math.max(1, maxDecls(m) - declsOf(m.id).filter(d => !d.resolved).length), home = { x: m.x, y: m.y };
    let did = 0;
    const prev = new Set(m.aiPrevTargets || []), opening = isBoss(m) && acts > 1 && !m.aiOff;
    for (let k = 0; k < acts; k++) {
      if (k === 0 && opening) { // the Boss's first Action: a full Move toward someone new
        let plan = null; try { plan = aiBossOpening(m, reserved, prev); } catch (e) { console.warn('mob ai', m.name, e); }
        if (plan) { plan.why = `Action 1/${acts} · ` + plan.why; if (plan.moveTo) { aiDeclare(m, plan); did++; } else m.aiOpenFocus = plan.focusId; }
        continue;
      }
      const at = plannedPos(m); m.x = at.x; m.y = at.y; // plan from where the previous Action ends
      const hit = declsOf(m.id).filter(d => !d.resolved && (d.targetId || d.aiFocus) && d.atkIdx >= 0).map(d => d.targetId || d.aiFocus), hits = {};
      hit.forEach(id => { hits[id] = (hits[id] || 0) + 1; });
      if (opening && !hit.length) prev.forEach(id => { hits[id] = (hits[id] || 0) + 1; }); // first swing after the opening Move: someone it didn't hit last round
      const avoid = new Set(hit.length ? [hit[hit.length - 1]] : []); // switch away from the one it just hit, if anyone else is within a Step; spread the rest
      let plan = null; try { plan = aiPlanOne(m, reserved, { avoid, hits }); } catch (e) { console.warn('mob ai', m.name, e); }
      m.x = home.x; m.y = home.y;
      if (!plan || (!plan.moveTo && plan.atkIdx < 0)) break;
      if (acts > 1) plan.why = `Action ${k + 1}/${acts} · ` + plan.why;
      aiDeclare(m, plan); did++;
    }
    delete m.aiOpenFocus;
    m.aiPrevTargets = [...new Set(declsOf(m.id).filter(d => !d.resolved && d.atkIdx >= 0 && (d.targetId || d.aiFocus)).map(d => d.targetId || d.aiFocus))];
    if (did) { n++; const end = plannedPos(m); if (end.x !== m.x || end.y !== m.y) reserved.push({ x: end.x, y: end.y, size: m.size || 1 }); }
  }
  if (n) log(`🤖 ${n} Mob${n === 1 ? '' : 's'} planned ${n === 1 ? 'its' : 'their'} turn${n === 1 ? '' : 's'}. Adjust anything, then move on.`);
  return n;
}
// when it runs: the start of every Declare step
startCombat = (orig => function () { if (!IS_PLAYER) state.tokens.forEach(t => { delete t.aiPrevTargets; }); const r = orig.apply(this, arguments); if (!IS_PLAYER) { state.tokens.forEach(t => { if (t.kind === 'mob') t.aiHome = { x: t.x, y: t.y }; }); mobAiPlanAll(); } return r; })(startCombat);
nextStep = (orig => function () {
  const c = state.combat, was = `${c.round}|${c.step}`, r = orig.apply(this, arguments);
  if (!IS_PLAYER && c.active && c.step === 0 && `${c.round}|${c.step}` !== was) mobAiPlanAll();
  return r;
})(nextStep);
// grudges: the crawler whose attack last hurt a Mob
applyDamage = (orig => function (t) { const r = orig.apply(this, arguments); try { const rr = state.roll; if (t && t.kind === 'mob' && rr && rr.kind === 'attack' && rr.crawlerId) t.aiGrudge = rr.crawlerId; } catch (e) {} return r; })(applyDamage);
playerState = (orig => function () { const s = orig.apply(this, arguments); (s.decls || []).forEach(d => { delete d.aiWhy; }); (s.tokens || []).forEach(t => { delete t.aiPersona; delete t.aiGrudge; delete t.aiHome; delete t.aiOff; delete t.aiPrevTargets; }); return s; })(playerState);

// ----- GM controls: Inspect → 🤖 Mob AI; Toggles → Mob AI on/off and the wild pick -----
inspectMob = (orig => function (m) {
  const h = orig.apply(this, arguments); if (IS_PLAYER) return h;
  const p = aiPersona(m), c = state.combat, phase1 = c.active && c.round > 0 && c.step === 0;
  const whys = declsOf(m.id).filter(d => !d.resolved && d.aiWhy).map(d => `<div class="small aiWhy">🤖 #${d.n}: ${esc(d.aiWhy)}</div>`).join('');
  return h + `<div class="sec aiSec"><h3>🤖 Mob AI${aiOn() ? '' : ' <span class="muted small">(off in Toggles)</span>'}</h3>
    <div class="row small"><label style="width:auto">Personality</label><select data-aipersona="${m.id}" class="grow">
      <option value="" ${m.aiPersona ? '' : 'selected'}>Auto: ${esc(AI_PERSONAS[aiGuess(m)])}</option>
      ${Object.entries(AI_PERSONAS).map(([k, n]) => `<option value="${k}" ${m.aiPersona === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
    <div class="muted small">${esc(AI_PERSONA_TIPS[p])}</div>
    <div class="row small" style="margin-top:4px"><label style="width:auto;cursor:pointer"><input type="checkbox" data-aioff="${m.id}" ${m.aiOff ? 'checked' : ''}> I'll run this one myself</label>
      <span class="grow"></span>${phase1 && aiOn() && !m.aiOff ? `<button class="sm" data-act="aiReplan" data-id="${m.id}" title="Clear this Mob's declarations and let it plan again">🤖 Re-plan</button>` : ''}</div>
    ${whys}</div>`;
})(inspectMob);
document.addEventListener('change', e => {
  const el = e.target; if (!el || !el.dataset || IS_PLAYER) return;
  if (el.dataset.aipersona) { const m = tok(el.dataset.aipersona); if (m) mutate(() => { if (el.value) m.aiPersona = el.value; else delete m.aiPersona; if (el.value === 'guard') m.aiHome = { x: m.x, y: m.y }; }); }
  if (el.dataset.aioff) { const m = tok(el.dataset.aioff); if (m) mutate(() => { if (el.checked) m.aiOff = true; else delete m.aiOff; }); }
});
act = (orig => function (name, id, el) {
  if (name === 'mobAiToggle') { mutate(() => { state.mobAiOff = !state.mobAiOff; }); toast(aiOn() ? '🤖 Mob AI on: Mobs plan their own Declare step.' : '🤖 Mob AI off: you declare for every Mob.'); return; }
  if (name === 'mobAiChaos') { mutate(() => { state.mobAiNoChaos = !state.mobAiNoChaos; }); toast(state.mobAiNoChaos ? '🎲 Mobs always take their best choice.' : '🎲 Now and then a Mob takes its second-best choice.'); return; }
  if (name === 'aiReplan') { const m = tok(id); if (!m) return; mutate(() => { state.decls = state.decls.filter(d => d.mobId !== m.id || d.resolved); if (!mobAiPlanAll(m)) toast(`${m.name} has nothing it can do this round.`); }); return; }
  return orig.apply(this, arguments);
})(act);

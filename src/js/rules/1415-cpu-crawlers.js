/* ---------- v.0193 (GM request): 🤖 CPU-controlled crawlers ----------
   Tick "🤖 CPU controlled" on a crawler's Inspect page (GM). While nobody has claimed it on a deck, the app plays its turn:
   • Step 2 (React): attacks coming at it → Evade (1 Action, one Check per attack); then it locks in.
   • Step 4 (Act): it waits until the GM presses ▶ Act now (its Inspect page) or 🤖 Act (N) on the top bar (all of them),
     so the GM picks the moment. Then, one CPU crawler at a time, Action by Action, at a watchable pace:
       1. Help first: a Dying ally in reach, or itself / an ally at 35% Health Bar or less → a healing Spell (Mana allowing)
          or a healing potion on its Hotlist (potions are drunk by the crawler itself).
       2. Otherwise attack: of the attacks it can use right now (Hotlist / held weapon, Mana allowing) and the targets it can
          hit (in range and in line of sight), the one with the best expected damage (hit chance × average damage).
       3. Nothing in reach: a Move toward the nearest Mob it can see (melee closes to adjacent), then try again.
       4. Nothing useful left: it keeps its Actions.
     Rolls reveal themselves after a beat so everyone sees the dice; damage rolls as usual. The log says what it did and why.
   It never acts while a roll from someone else is open, in Edit mode, while combat is paused, or after you move the step on.
   Untick to take it back. A player claiming the crawler on a deck also takes over. */
const cpuOn = t => !!(t && t.kind === 'crawler' && t.cpu && !t.dead && !(state.claims || {})[t.id] && inScene(t));
const cpuSleep = ms => new Promise(r => setTimeout(r, ms));
let cpuBusy = false;
function cpuHealSources(t) {
  return healSources(t).filter(s => { const h = (t.hotbar || [])[s.i]; if (!h) return false;
    if (h.type === 'spell') { const d = spellDef(h.ref); return !(d && /not an interrupt/i.test(d.lim || '') && reactPhase()) && num(t.mp) >= s.mana; }
    const it = itemOf(t, h.ref); return it && num(it.qty, 1) > 0; });
}
function cpuHealPlan(t) {
  const allies = state.tokens.filter(x => x.kind === 'crawler' && !x.dead && inScene(x));
  const need = allies.filter(x => x.dying != null || (x.hbSlots && x.hb / x.hbSlots <= .35)).sort((a, b) => (a.dying != null ? -1 : 0) - (b.dying != null ? -1 : 0) || a.hb / a.hbSlots - b.hb / b.hbSlots);
  if (!need.length) return null;
  for (const who of need) for (const s of cpuHealSources(t)) {
    const h = t.hotbar[s.i];
    if (h.type === 'item' && who.id !== t.id) continue; // potions: the drinker heals
    if (s.self && who.id !== t.id) continue;
    if (h.type === 'spell') { const d = spellDef(h.ref), ft = d ? parseInt(d.rng, 10) : 0; if (ft && who.id !== t.id && distFt(t, who) > ft) continue; if (who.id !== t.id && !losOK(t, who)) continue; }
    return { src: s, who };
  }
  return null;
}
function cpuAttackPlan(t) {
  const atks = crawlerAttacks(t), foes = validTargets(t).filter(x => x.kind === 'mob' && !x.dead && !x.unaware);
  let best = null;
  atks.forEach((a, i) => {
    if (/\(spell\)$/i.test(a.name || '') && typeof atkOnHot === 'function' && !atkOnHot(t, a)) return; // off-Hotlist Spells need a Retrieve first: skip (v.0281: only Spells; a Skill attack like Unarmed Combat doesn't need to be slotted)
    const spell = /\(spell\)$/i.test(a.name || ''), sd = spell && spellDef(a.name.replace(/\s*\(spell\)$/i, '')), cost = sd && !a.viaItem ? parseInt(sd.mana, 10) || 0 : 0;
    if (cost > num(t.mp)) return;
    const avg = aiAvg(a.dmg) + (a.rankDie && typeof rankDiceOf === 'function' ? rankDiceOf(a) * aiAvg(a.rankDie) : 0);
    for (const f of foes) {
      if (distFt(t, f) > num(a.range, 5)) continue;
      const p = Math.min(.95, Math.max(.05, (21 + num(a.hit) - evadeOf(f)) / 20)) * (a.untrained ? .6 : 1);
      const v = p * avg + (f.hbSlots ? (1 - f.hb / f.hbSlots) * .5 : 0) - cost * .15; // a little pull toward hurt foes; Mana isn't free
      if (!best || v > best.v) best = { a, i, f, v, p };
    }
  });
  return best;
}
function cpuMoveToward(t) { // one Move Action toward the nearest Mob it can see
  const foes = state.tokens.filter(x => x.kind === 'mob' && !x.dead && inScene(x) && !x.hidden && !x.unaware && losOK(t, x));
  if (!foes.length || num(t.actions) < 1) return false;
  const b = moveBudget(t), reach = Math.max(0, b.free) + b.per, field = findPath(t, t, null, reach); if (!field) return false;
  const near = p => foes.reduce((v, f) => Math.min(v, distFt({ ...t, x: p.x, y: p.y }, f)), 999), now = near(t);
  let best = null;
  for (const [k, cost] of field) { if (!cost) continue; const [x, y] = k.split(',').map(Number); if (occupiedBy(t, x, y)) continue; const d = near({ x, y }); if (d >= now) continue;
    if (!best || d < best.d || (d === best.d && cost < best.cost)) best = { x, y, d, cost }; }
  if (!best) return false;
  let ok = false;
  mutate(() => { const start = { x: t.x, y: t.y }; t.x = best.x; t.y = best.y; ok = moveRules(t, { start }, false) !== false; if (!ok) { t.x = start.x; t.y = start.y; return false; }
    log(`🤖 ${t.name} moves ${best.cost} ft toward the nearest Mob.`); });
  return ok && (t.x !== undefined);
}
async function cpuRoll(t) { // reveal its open roll after a beat, let the damage show, then close it
  const r = state.roll; if (!r || r.crawlerId !== t.id) return;
  await cpuSleep(1600); if (state.roll === r && !r.revealed) act('revealRoll');
  await cpuSleep(r.dmg || (state.roll === r && state.roll.dmg) ? (typeof dmgShowMs === 'function' ? dmgShowMs(state.roll.dmg) : 4500) : 1800);
  if (state.roll === r) act('closeRoll');
}
const cpuStillActing = (t, key) => cpuOn(t) && `${state.combat.round}|${state.combat.step}` === key && !editOn() && !state.combat.paused;
async function cpuAct(t) {
  const key = `${state.combat.round}|${state.combat.step}`, tried = new Set();
  log(`🤖 ${t.name} takes their turn.`);
  for (let guard = 0; guard < 8 && cpuStillActing(t, key) && num(t.actions) > 0 && t.dying == null; guard++) {
    while (state.roll && !state.roll.revealed) { await cpuSleep(600); if (!cpuStillActing(t, key)) return; }
    await cpuSleep(700);
    const heal = cpuHealPlan(t);
    if (heal && !tried.has('heal')) {
      tried.add('heal'); const h = t.hotbar[heal.src.i];
      if (h.type === 'item') { const it = itemOf(t, h.ref); mutate(() => { log(`🤖 ${t.name} drinks ${it.name} (Health Bar ${t.hb}/${t.hbSlots}).`); return invOp(t, 'use', { itemId: it.id }); }); }
      else mutate(() => { log(`🤖 ${t.name} casts ${h.ref} on ${heal.who.name}${heal.who.dying != null ? ' (Dying)' : ''}.`); return doHeal(t, heal.src.i, heal.who.id); });
      continue;
    }
    const plan = cpuAttackPlan(t);
    if (plan && !tried.has(plan.a.name + plan.f.id)) {
      tried.add(plan.a.name + plan.f.id); state.sel.attacker = t.id; state.sel.target = plan.f.id;
      log(`🤖 ${t.name}: ${plan.a.name} → ${plan.f.name} (${Math.round(plan.p * 100)}% to hit).`);
      const before = state.roll; act('inspAttack', t.id, { dataset: { k: String(plan.i), tgt: plan.f.id } });
      if (state.roll && state.roll !== before && state.roll.crawlerId === t.id) await cpuRoll(t);
      continue;
    }
    if (!tried.has('move') && cpuMoveToward(t)) { tried.add('move'); continue; }
    break;
  }
  if (cpuOn(t)) log(`🤖 ${t.name} is done${num(t.actions) ? ` (keeps ${t.actions} Action${t.actions > 1 ? 's' : ''})` : ''}.`);
}
async function cpuReact(t) {
  const inc = incomingFor(t).filter(x => !state.evades[`${x.d.id}:${t.id}`]);
  if (inc.length && num(t.actions) > 0) {
    while (state.roll && !state.roll.revealed && state.roll.crawlerId !== t.id) await cpuSleep(500);
    log(`🤖 ${t.name} Evades ${inc.length} attack${inc.length > 1 ? 's' : ''}.`);
    mutate(() => evadeAll(t)); await cpuSleep(1400);
    if (state.roll && state.roll.crawlerId === t.id && !state.roll.revealed) act('revealRoll');
    await cpuSleep(900); if (state.roll && state.roll.crawlerId === t.id) act('closeRoll');
  }
  if (!isLocked(t)) mutate(() => { state.locked[t.id] = true; log(`🤖 ${t.name} locks in.`); });
}
async function cpuTick() {
  if (IS_PLAYER || cpuBusy) return; const c = state.combat;
  if (!c.active || c.round < 1 || c.setup || c.paused || editOn()) return;
  if (state.roll && !state.roll.revealed) return; // someone else's roll is open
  const crew = state.tokens.filter(cpuOn);
  if (!crew.length) return;
  cpuBusy = true;
  try {
    if (c.step === 1) for (const t of crew) { if (t.dying != null || isLocked(t)) continue; await cpuReact(t); }
    // v.0194: in Act they wait for the GM: ▶ Act now (Inspect) or 🤖 Act on the top bar queues them
    if (c.step === 3) { const k = `${c.round}`; for (const t of crew) { if (t.cpuGo !== k || num(t.actions) < 1 || t.dying != null) continue; /* v.0207: can go again while it has Actions */ t.cpuTurn = k; delete t.cpuGo; await cpuAct(t); } }
  } catch (e) { console.warn('cpu crawler', e); } finally { cpuBusy = false; }
}
if (!IS_PLAYER) setInterval(cpuTick, 900);
// v.0194 (GM request): in Act, CPU crawlers act when the GM says so
const cpuReady = t => cpuOn(t) && state.combat.active && state.combat.step === 3 && state.combat.round > 0 && !state.combat.setup && num(t.actions) > 0 && t.dying == null && t.cpuGo !== `${state.combat.round}`; // v.0207: stays ready while Actions are left
act = (orig => function (name, id) {
  if (name === 'cpuGo') { const k = `${state.combat.round}`, list = id ? [tok(id)].filter(cpuReady) : state.tokens.filter(cpuReady); if (!list.length) return toast('No CPU crawler can act right now.');
    mutate(() => { list.forEach(t => { t.cpuGo = k; }); log(`🤖 ${list.map(t => t.name).join(', ')} ${list.length > 1 ? 'act' : 'acts'} now.`); }); return; }
  return orig.apply(this, arguments);
})(act);
renderTopbar = (orig => function () {
  const r = orig.apply(this, arguments); if (IS_PLAYER) return r;
  const n = state.tokens.filter(cpuReady), nb = $('#topbar [data-act="nextStep"]'), old = $('#cpuGoBtn'); if (old) old.remove();
  if (n.length && nb) nb.insertAdjacentHTML('afterend', `<button id="cpuGoBtn" class="tb-btn" data-act="cpuGo" title="Let the CPU crawlers take their Act turn now: ${esc(n.map(t => t.name).join(', '))}">🤖 Act (${n.length})</button>`);
  return r;
})(renderTopbar);
playerState = (orig => function () { const s = orig.apply(this, arguments); (s.tokens || []).forEach(t => { delete t.cpuTurn; delete t.cpuGo; }); return s; })(playerState);
// the switch on the crawler's Inspect page
inspectCrawler = (orig => function (t) {
  const h = orig.apply(this, arguments); if (IS_PLAYER) return h;
  const claimed = (state.claims || {})[t.id];
  return `<div class="sec cpuSec"><label class="row small" style="cursor:pointer"><input type="checkbox" data-cpu="${t.id}" ${t.cpu ? 'checked' : ''}> <b>🤖 CPU controlled</b>
    <span class="muted small grow">${claimed ? 'A player has claimed this crawler: they play it.' : t.cpu ? 'Evades on its own in React; in Act it waits for ▶ Act now.' : 'Let the app play this crawler in fights.'}</span></label>
    ${cpuReady(t) ? `<div class="row"><button class="sm pri" data-act="cpuGo" data-id="${t.id}">${t.cpuTurn === `${state.combat.round}` ? '▶ Act again' : '▶ Act now'}</button><span class="muted small grow">Heals, attacks or moves with its ${t.actions} Action${t.actions > 1 ? 's' : ''}.</span></div>` : t.cpu && t.cpuGo ? '<div class="muted small">Queued: acting as soon as nothing else is rolling…</div>' : ''}</div>` + h;
})(inspectCrawler);
document.addEventListener('change', e => { const el = e.target; if (!el || !el.dataset || !el.dataset.cpu || IS_PLAYER) return; const t = tok(el.dataset.cpu); if (t) mutate(() => { t.cpu = el.checked; delete t.cpuTurn; log(`🤖 ${t.name} is ${t.cpu ? 'now CPU controlled' : 'back under your control'}.`); }); });
/* ---------- v.0195 (GM request): out of combat, CPU crawlers follow the party ----------
   When no fight is running, each CPU crawler walks after the nearest crawler someone is playing (not another CPU one),
   along a real path around walls and doors, a couple of squares at a time so it looks like walking, and stops about 5–10 ft
   behind them. It doesn't move during Edit mode, while you're dragging something, or when the party travels as one token
   on the Explore map. */
const CPU_FOLLOW_MS = 550, CPU_FOLLOW_STEP = 2, CPU_FOLLOW_GAP = 10;
function cpuFollowTick() {
  if (IS_PLAYER || state.combat.active || editOn() || cpuBusy) return;
  try { if (drag) return; } catch (e) {}
  if (typeof exploringParty === 'function' && exploringParty() && state.party && state.party.set) return;
  const live = state.tokens.filter(t => t.kind === 'crawler' && !t.dead && t.dying == null && inScene(t) && t.x != null);
  const leaders = live.filter(t => !cpuOn(t) && !t.pet), followers = live.filter(t => cpuOn(t)); if (!leaders.length || !followers.length) return;
  let moved = false;
  for (const f of followers) {
    const L = leaders.reduce((a, b) => distFt(f, b) < distFt(f, a) ? b : a); if (distFt(f, L) <= CPU_FOLLOW_GAP) continue;
    const around = findPath(f, L, null, 10); if (!around) continue; // squares within 10 ft of the leader (walls respected)
    let dest = null;
    for (const [k, c] of around) { if (!c) continue; const [x, y] = k.split(',').map(Number); if (occupiedBy(f, x, y)) continue; const d = gridFt(x - f.x, y - f.y);
      if (!dest || d < dest.d) dest = { x, y, d }; }
    if (!dest) continue;
    const p = findPath(f, f, dest); if (!p || !p.path || p.path.length < 2) continue;
    const step = p.path[Math.min(CPU_FOLLOW_STEP, p.path.length - 1)]; if (occupiedBy(f, step.x, step.y)) continue;
    f.x = step.x; f.y = step.y; moved = true;
  }
  if (moved) { commit(); renderBoard(); }
}
if (!IS_PLAYER) setInterval(cpuFollowTick, CPU_FOLLOW_MS);

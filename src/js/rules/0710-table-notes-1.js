/* ---------- Table notes pass 1: simultaneous rolls, the GM roll window, recaps, movement AP, detection, cleaner tokens ---------- */

// ===== Several open rolls at once (crawlers act in any order or together, p. 64) =====
// state.roll is the roll in focus (everything that reveals, rerolls or Intervenes works on it); state.rollQueue holds the others.
const rollQ = () => (state.rollQueue = state.rollQueue || []);
const allRolls = () => [state.roll, ...rollQ()].filter(Boolean);
function focusRoll(id) {
  if (state.roll && state.roll.id === id) return;
  const q = rollQ(), i = q.findIndex(r => r.id === id); if (i < 0) return;
  const r = q.splice(i, 1)[0]; if (state.roll) q.unshift(state.roll); state.roll = r;
}
const rollOf = cid => allRolls().find(r => r.crawlerId === cid && !r.revealed) || allRolls().find(r => r.crawlerId === cid);
startRoll = (orig => function (opts) {
  const cur = state.roll, c = tok(opts && opts.crawlerId);
  if (cur && !cur.revealed) rollQ().push(cur);
  const err = orig(opts);
  if (err) { if (cur && !cur.revealed && rollQ()[rollQ().length - 1] === cur) rollQ().pop(); state.roll = cur; return err; }
  if (c && opts.kind === 'attack' && state.combat.active) { c.atkR = state.combat.round; const an = baseSkillName(opts.ctx && opts.ctx.attack && opts.ctx.attack.name); if (an) (c.cdR = c.cdR || {})[an] = state.combat.round; }
  return err;
})(startRoll);
evadeAll = (orig => function (c) { const cur = state.roll; if (cur && !cur.revealed) rollQ().push(cur); const r = orig(c); if (r === false && cur && !cur.revealed) { rollQ().pop(); state.roll = cur; } return r; })(evadeAll);
closeRoll = (orig => function () { const r = orig(); if (!state.roll && rollQ().length) state.roll = rollQ().shift(); return r; })(closeRoll);
// A hit rolls its damage straight away (a Damage Effect can still be picked before the reveal)
revealRoll = (orig => function () {
  const res = orig(), r = state.roll;
  if (r && r.revealed && r.kind === 'attack' && SUCCESS_TIERS.includes(r.tier) && !r.damageDone && !r.sealed && tok(r.crawlerId) && tok(r.crawlerId).kind === 'crawler') rollCrawlerDamage();
  return res;
})(revealRoll);
// The target died before this crawler's roll was revealed (house rule): the same roll moves to a new target in range, or the attack is lost. No reroll, no refund.
const retargets = (c, r) => { const a = r.ctx.attack || {}; return validTargets(c).filter(x => !x.dead && distFt(c, x) <= num(a.range, 5)); };
applyDamage = (orig => function (t, amount, opts) {
  const out = orig(t, amount, opts);
  if (t && t.dead && t.kind === 'mob') for (const r of allRolls().slice()) {
    if (r.revealed || r.kind !== 'attack' || !r.ctx || r.ctx.targetId !== t.id) continue;
    const c = tok(r.crawlerId); if (!c) continue;
    if (!retargets(c, r).length) { loseRoll(r, `${t.name} is already down and nothing else is in range: the attack is lost.`); continue; }
    r.ctx.retarget = t.name;
    log(`${c.name}'s ${r.label.replace(/ vs .*/, '')} roll stands, but ${t.name} is already down: pick a new target in range (same roll, no reroll).`);
    if (!IS_PLAYER) toast(`${c.name}: ${t.name} is down. Move the roll to a new target in the roll window.`);
  }
  return out;
})(applyDamage);
function loseRoll(r, why) {
  const c = tok(r.crawlerId);
  if (state.roll === r) state.roll = rollQ().shift() || null; else state.rollQueue = rollQ().filter(x => x !== r);
  log(`${c ? c.name : 'A crawler'}'s ${r.label.replace(/ vs .*/, '')}: ${why}`);
}
function retargetRoll(r, tid) {
  const c = tok(r.crawlerId), b = tok(tid); if (!c || !b || b.dead) return false;
  const old = r.ctx.retarget; r.ctx.targetId = b.id; r.dc = evadeOf(b); r.label = r.label.replace(/ vs .*$/, '') + ` vs ${b.name}`; delete r.ctx.retarget;
  state.sel.target = b.id; log(`${c.name} turns the same roll (${r.total}) on ${b.name} instead of ${old} (DC ${r.dc}).`);
}
revealRoll = (orig => function () { const r = state.roll; if (r && r.ctx && r.ctx.retarget) { toast('Pick a new target for this roll first (or let the attack go).'); return false; } return orig(); })(revealRoll);

// Deck: a player's reroll / reveal works on their own roll even when another one is in focus
/* v.0452 (GM report: Alyssa's Commit on a missed attack did nothing on her deck but worked from the GM screen; couldn't be
   reproduced from a clean start): when the GM side doesn't lock in a deck's Commit, that deck is now told why (the GM screen's
   own message, or that this deck no longer holds the crawler's claim), so it's never a silent dead button. */
handleRequest = (orig => function (m) {
  if (!(m && m.kind === 'rx' && ['rxFavor', 'rxReveal'].includes(m.a))) return orig(m);
  const r = rollOf(m.crawlerId); if (r && r !== state.roll) focusRoll(r.id);
  if (m.a !== 'rxReveal' || !r || r.revealed) return orig(m);
  const said = [], t0 = toast; toast = (s, ...a) => { said.push(s); return t0(s, ...a); };
  let res; try { res = orig(m); } finally { toast = t0; }
  if (!r.revealed) { const t = tok(m.crawlerId), why = said.length ? said[said.length - 1] : !deckClaimOK(m) ? 'This deck isn’t holding the crawler’s claim on the GM screen any more: reclaim the crawler, or ask the GM to Commit.' : 'The GM screen couldn’t lock in the roll right now. Ask the GM to Commit.';
    console.warn('deck Commit refused', m, why); if (t) { deckNote(t, `🎲 Commit didn’t go through: ${why}`); commit(); } }
  return res;
})(handleRequest);
deckRollHTML = (orig => function (t) { const mine = rollOf(t.id), saved = state.roll; if (!mine || mine === saved) return orig(t); state.roll = mine; try { return orig(t); } finally { state.roll = saved; } })(deckRollHTML);

// ===== Limits: once-per-round Skills; optional house rule "one Attack per round" =====
const baseSkillName = n => String(n || '').replace(/\s*\((untrained|Spell)\)$/, '');
function attackBlocked(c, k) {
  if (!c || !state.combat.active) return '';
  if (state.house1Atk && c.atkR === state.combat.round) return `${c.name} already attacked this round (house rule: one Attack per round).`;
  const d = skillDef(baseSkillName(k && k.name)) || spellDef(baseSkillName(k && k.name));
  if (d && /once per round/i.test(`${d.cd || ''} ${d.lim || ''}`) && (c.cdR || {})[baseSkillName(k.name)] === state.combat.round) return `${baseSkillName(k.name)} can only be used once per round.`;
  return '';
}

// ===== Movement spends Actions (p. 69): a Move Action = Move + a 10 ft Step; every other Action also brings a free 10 ft Step =====
// Each Action brings a 10 ft Step, before or after it (p. 69; Catcher: "take a 10ft Step before using this Skill").
// mv.early = how many Actions' Steps were used before the Action was taken; taking that Action later adds no second Step.
// v.0213 (GM request): the Step comes first, and leftovers don't pile up. Each Action's movement is its own pot:
//   a Move Action = its 10 ft Step, then its Move; any other Action = its 10 ft Step (before or after it).
// Within an Action the Step is spent first, then the Move. What's left of an Action's Move ends when the next Action starts,
// so two Moves and then "both Steps at once" isn't possible any more. A Step left over from an Attack (or other Action) can
// still lead straight into a Move Action in the same drag (Step, then Move). Borrowing the next Action's Step (Step, then
// attack) works as before: that Action then brings no second Step.
function mvSync(t) {
  const c = state.combat; if (!t.mv || t.mv.round !== c.round) t.mv = { round: c.round, used: 0, moves: 0, early: 0, step: 0, left: 0, seen: 0 }; // Actions already taken this round before the first move count as non-move Actions
  const mv = t.mv, spent = Math.max(0, actionsMax(t) - num(t.actions));
  if (mv.seen == null) { mv.seen = spent; mv.step = 0; mv.left = 0; }
  if (spent > mv.seen) { mv.step = num(mv.early) >= spent ? 0 : 10; mv.left = 0; mv.seen = spent; } // a new (non-move) Action: its own Step, nothing carried over
  return mv;
}
function moveBudget(t) {
  const mv = mvSync(t), spent = Math.max(0, actionsMax(t) - num(t.actions));
  return { free: num(mv.step) + num(mv.left), per: num(t.move, 20) + 10, spent, canBorrow: num(t.actions) >= 1 && num(mv.early) <= spent ? 1 : 0, step: num(mv.step), left: num(mv.left) };
}
const movePer = t => num(t.move, 20) + 10;
const moveOwnStepUsed = t => num(t.mv && t.mv.early) > Math.max(0, actionsMax(t) - num(t.actions)) ? 10 : 0; // the next Action's Step was borrowed already
function movePlan2(t, cost) { // { k: Move Actions to spend, borrow: Steps borrowed from the next Action }
  const b = moveBudget(t), A = num(t.actions);
  if (cost <= b.free) return { k: 0, borrow: 0 };
  if (b.canBorrow && cost <= b.free + 10) return { k: 0, borrow: 1 };
  for (let k = 1; k <= A; k++) { // the old Move leftover doesn't carry into a new Action
    const tot = b.step + k * movePer(t) - moveOwnStepUsed(t);
    if (tot >= cost) return { k, borrow: 0 };
    if (A > k && tot + 10 >= cost) return { k, borrow: 1 }; // v.0229: Move, then the next Action's Step (e.g. before attacking)
  }
  return { k: A + 1, borrow: 0 }; // too far
}
function moveSpend(t, cost, plan) { // apply a move of `cost` ft with plan { k, borrow }
  const mv = mvSync(t), spent = Math.max(0, actionsMax(t) - num(t.actions));
  if (!plan.k) {
    let c = cost; const s = Math.min(num(mv.step), c); mv.step -= s; c -= s; const l = Math.min(num(mv.left), c); mv.left -= l; c -= l;
    if (plan.borrow) { mv.early = spent + 1; mv.step = Math.max(0, 10 - c); }
  } else {
    const total = num(mv.step) + plan.k * movePer(t) - moveOwnStepUsed(t);
    t.actions -= plan.k; mv.moves += plan.k; mv.seen = Math.max(0, actionsMax(t) - num(t.actions));
    if (plan.borrow) { mv.early = mv.seen + 1; mv.left = 0; mv.step = Math.max(0, total + 10 - cost); } // borrowed the next Action's Step
    else { mv.step = 0; mv.left = Math.max(0, total - cost); }
  }
  mv.used += cost;
}
const moveActCounts = t => state.combat.active && state.combat.round > 0 && actPhase() && t.kind === 'crawler' && !t.pet;
moveRules = (orig => function (t, d, alt) {
  const fromX = d.start.x, fromY = d.start.y, ok = orig(t, d, alt);
  if (!ok || alt || !moveActCounts(t) || (Math.round(t.x) === Math.round(fromX) && Math.round(t.y) === Math.round(fromY))) return ok;
  const p = findPath(t, { x: Math.round(fromX), y: Math.round(fromY) }, { x: Math.round(t.x), y: Math.round(t.y) }); if (!p) return ok;
  const { k, borrow } = movePlan2(t, p.cost);
  if (k > num(t.actions)) { t.x = fromX; t.y = fromY; toast(`${t.name} needs ${k} Move Action${k > 1 ? 's' : ''} for ${p.cost} ft and has ${t.actions} Action${t.actions === 1 ? '' : 's'} left. Each Action's leftover movement ends when the next one starts. (Alt-drag to place anyway.)`); return false; }
  moveSpend(t, p.cost, { k, borrow });
  const how = [k ? `${k} Move Action${k > 1 ? 's' : ''}, −${k} AP` : '', borrow ? `the Step of ${borrow > 1 ? 'their next ' + borrow + ' Actions' : 'their next Action'}, which then brings no second Step` : ''].filter(Boolean).join(' + ') || 'free Step';
  log(`${t.name} moves ${p.cost} ft (${how}). ${Math.max(0, moveBudget(t).free)} ft left before their next Action.`);
  return ok;
})(moveRules);

// ===== Movement preview: the start square stays marked and the path is drawn until the token is dropped =====
renderMoveLayers = (orig => function () {
  orig(); { let d0 = null; try { d0 = drag; } catch (e) {} if (IS_PLAYER && !(d0 && d0.deck) && !aimHover) return; }
  const mc = $('#moveLayer'); if (!mc) return; const g = mc.getContext('2d'), m = state.map, c = m.cell;
  const ctr = (x, y, s) => [m.offX + (x + s / 2) * c, m.offY + (y + s / 2) * c];
  let dg = null; try { dg = drag; } catch (e) {}
  if (dg && dg.id && dg.moved && dg.start) {
    const t = tok(dg.id); if (!t) return;
    const [sx, sy] = ctr(dg.start.x, dg.start.y, t.size), R = c * t.size * .46;
    g.save(); g.globalAlpha = 0; /* v.0464: the real token now stays on its start square (1573), so no start marker */ g.fillStyle = hexToRgba(t.color || '#38bdf8', .25); g.strokeStyle = t.color || '#38bdf8'; g.lineWidth = 2; g.setLineDash([5, 4]);
    g.beginPath(); g.arc(sx, sy, R, 0, Math.PI * 2); g.fill(); g.stroke(); g.restore();
    if (state.mode !== 'combat') { const [ex, ey] = ctr(Math.round(t.x), Math.round(t.y), t.size); g.save(); g.strokeStyle = 'rgba(52,211,153,.9)'; g.lineWidth = 3; g.setLineDash([2, 6]); g.lineCap = 'round'; g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.stroke(); g.restore(); }
    if (moveActCounts(t)) { // relabel with the AP cost
      const p = findPath(t, { x: Math.round(dg.start.x), y: Math.round(dg.start.y) }, { x: Math.round(t.x), y: Math.round(t.y) });
      if (p) { const pl = movePlan2(t, p.cost), k = pl.k, [lx, ly] = ctr(Math.round(t.x), Math.round(t.y), t.size), lab = `${p.cost} ft · ${k ? `${k} Move Action${k > 1 ? 's' : ''}` : pl.borrow ? 'Step of your next Action' : 'free Step'}${k > num(t.actions) ? ' · not enough AP' : ''}`;
        g.save(); g.font = 'bold 12px "JetBrains Mono", monospace'; const w = g.measureText(lab).width + 12; g.fillStyle = 'rgba(7,9,14,.92)'; g.beginPath(); g.roundRect(lx - w / 2, ly + c * t.size * .5 + 6, w, 18, 5); g.fill();
        g.fillStyle = k > num(t.actions) ? '#f87171' : k ? '#fbbf24' : '#34d399'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lab, lx, ly + c * t.size * .5 + 15); g.restore(); }
    }
  }
  // which mob the selected crawler will attack: a faded line and ring
  // v.0118: only while a target button is hovered (the old dropdown left a stale line behind)
  if (!aimHover || dg) return;
  const a0 = tok(aimHover.from), a = a0 && a0.kind === 'mob' && typeof plannedPos === 'function' ? plannedPos(a0) : a0, tg = tok(aimHover.to); if (!a || !tg || tg.dead || !inScene(tg)) return;
  const [ax, ay] = ctr(a.x, a.y, a.size), [bx, by] = ctr(tg.x, tg.y, tg.size), rr = c * tg.size * .58;
  g.save(); g.globalAlpha = .5; g.strokeStyle = '#fca5a5'; g.lineWidth = 2; g.setLineDash([8, 7]); g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
  g.setLineDash([]); g.lineWidth = 3; g.beginPath(); g.arc(bx, by, rr, 0, Math.PI * 2); g.stroke();
  g.globalAlpha = .18; g.fillStyle = '#ef4444'; g.beginPath(); g.arc(bx, by, rr, 0, Math.PI * 2); g.fill(); g.restore();
})(renderMoveLayers);
let aimPick = '', aimHover = null; // v.0118: { from, to } while the pointer is on a target button
document.addEventListener('mouseover', e => { const b = e.target.closest && e.target.closest('[data-tgt]'); const v = b && !b.disabled ? { to: b.dataset.tgt, from: b.dataset.id || (IS_DECK ? deckClaim() : state.sel.attacker) } : null; if ((v && v.to) !== (aimHover && aimHover.to) || (v && v.from) !== (aimHover && aimHover.from)) { aimHover = v; try { renderMoveLayers(); } catch (x) {} } });
document.addEventListener('change', e => { if (e.target && e.target.dataset && e.target.dataset.cattgt != null) { aimPick = e.target.value; renderMoveLayers(); } });
document.addEventListener('focusin', e => { if (e.target && e.target.dataset && e.target.dataset.cattgt != null) { aimPick = e.target.value; renderMoveLayers(); } });

// ===== Hidden mobs: crawlers with line of sight get a detection check; a hidden mob that attacks is revealed =====
// Perception (Int) vs the mob's Surprise (10 + Int Mod + F, p. 80). Dim light or darkness without darkvision: Disadvantage. Untrained: Disadvantage.
function detectSweep() {
  if (IS_PLAYER) return;
  const hid = state.tokens.filter(m => m.kind === 'mob' && m.hidden && !m.dead && inScene(m)); if (!hid.length) return;
  const folded = exploringParty() && state.party && state.party.set;
  const eyes = folded ? [{ id: 'party', name: 'The party', x: state.party.x, y: state.party.y, size: 1, best: state.tokens.filter(t => t.kind === 'crawler' && !t.dead).sort((a, b) => rankOf(b, 'Perception') - rankOf(a, 'Perception'))[0] }]
    : state.tokens.filter(t => t.kind === 'crawler' && !t.pet && !t.dead && t.dying == null && inScene(t));
  if (!eyes.length) return;
  const lit = state.fog && state.fog.on ? litCells() : null;
  for (const m of hid) {
    m.detSeen = m.detSeen || [];
    for (const e of eyes) {
      const roller = e.best || e; if (!roller) continue;
      // v.0239 (GM request): out of combat each crawler (or the party) gets two spot rolls per hidden Mob, not one per square:
      // the first time it could see the Mob, and once more when it comes within 10 ft. A first sighting within 10 ft uses both.
      const close = !state.combat.active && distFt(e, m) <= 10;
      const key = state.combat.active ? `${e.id}@R${state.combat.round}` : `${e.id}>${close ? 'near' : 'far'}`;
      if (m.detSeen.includes(key) || (!state.combat.active && !close && m.detSeen.includes(`${e.id}>near`))) continue;
      if (!losOK(e, m)) continue;
      if (lit && !lit.has(CK(Math.round(m.x), Math.round(m.y)))) continue;
      if (!lit && (state.mode !== 'combat' ? distFt(e, m) > 120 : lightOf(m) === 'dark' && !seesInDark(roller) && distFt(e, m) > (num(state.fog && state.fog.radius, 4) + .5) * 5)) continue; // combat: no range cap, only darkness
      const lv = lightOf(m); if (lv === 'dark' && !seesInDark(roller)) continue;
      m.detSeen.push(key); if (close && !m.detSeen.includes(`${e.id}>far`)) m.detSeen.push(`${e.id}>far`); if (m.detSeen.length > 60) m.detSeen.splice(0, 20);
      const rk = rankOf(roller, 'Perception'), mod = rk + statMod(st(roller, 'int')), dis = !rk || (lv !== 'bright' && !seesInDark(roller));
      const r = throwD20(dis ? 'dis' : 'normal'), total = r.kept + mod, dc = surpriseOf(m), ok = r.kept !== 1 && (r.kept === 20 || total >= dc);
      m.detLast = `${roller.name}: ${total} vs ${dc}${dis ? ' (Disadvantage)' : ''} ${ok ? '— spotted' : '— missed'}`;
      if (typeof hiddenLog === 'function') hiddenLog('spot', { who: roller, label: 'Perception vs a hidden Mob', total, dc, nat: r.kept, ok, dis, detail: `${ok ? 'spotted' : 'missed'} ${m.name}` });
      if (ok) { m.hidden = false; log(`👁 ${roller.name} spots ${m.name}! (Perception ${total} vs ${dc})`); toast(`👁 ${roller.name} spots ${m.name}!`); break; }
    }
  }
}
mutate = (orig => function (fn) { return orig(() => { const r = fn(); if (r !== false) { try { detectSweep(); } catch (e) { console.error(e); } } return r; }); })(mutate);

// ===== Phase changes: reveal attackers, settle outstanding rolls, keep a recap =====
nextStep = (orig => function () {
  const c = state.combat, was = c.step, wasRound = c.round, active = c.active, L0 = num(state.phaseLog0, state.log.length);
  if (active && wasRound > 0 && was === 0) for (const d of state.decls.filter(x => !x.resolved)) { const m = tok(d.mobId); if (m && m.hidden && !m.dead) { m.hidden = false; log(`${m.name} reveals itself to attack!`); } }
  if (active && was === 3) settleRolls();
  orig();
  if (active && wasRound > 0 && (was === 2 || was === 3)) {
    const lines = state.log.slice(L0).filter(l => !/Crawler Action Phase\.|Round \d+ begins/.test(l)).map(l => l.replace(/^R\d+ /, ''));
    const rc = { id: uid(), title: `Round ${wasRound} · ${was === 2 ? 'Phase 3: Resolve' : 'Phase 4: Act'}`, lines: lines.length ? lines : ['Nothing happened.'] };
    state.recaps = [...(state.recaps || []), rc].slice(-12); state.recapShow = rc.id;
  }
  state.phaseLog0 = state.log.length;
})(nextStep);
function settleRolls() { // leaving Act: anything still open is revealed and resolved
  for (const r of allRolls().slice()) {
    if (state.roll !== r) focusRoll(r.id);
    if (r.ctx && r.ctx.retarget) { loseRoll(r, 'no new target was picked: the attack is lost.'); continue; }
    if (!r.revealed && !r.batch) revealRoll();
    else if (r.kind === 'attack' && SUCCESS_TIERS.includes(r.tier) && !r.damageDone) rollCrawlerDamage();
  }
  state.roll = null; state.rollQueue = [];
}
function reviveDowned() { // Rules as written (p. 94): Dying doesn't end with the fight. Heal at least 1 HB slot before the countdown runs out.
  const down = state.tokens.filter(t => t.kind === 'crawler' && !t.dead && t.dying != null);
  for (const t of down) log(`⚠ ${t.name} is still Dying (${t.dying} round${t.dying === 1 ? '' : 's'} left, 10 s each). Heal at least 1 Health Bar slot or they die (p. 94).`);
  if (down.length && !IS_PLAYER) toast(`${down.map(t => t.name).join(', ')} still Dying: heal them!`);
}

// ===== The GM roll window =====
let dockMin = false, dockSig = '', recapPick = '';
function dockHTML() {
  const rs = allRolls(), rec = (state.recaps || []).slice().reverse(), show = recapPick || state.recapShow, cur = rec.find(r => r.id === show);
  if (!rs.length && !cur) return '';
  const chip = r => { const c = tok(r.crawlerId); return `<button class="sm ${state.roll === r ? 'pri' : ''}" data-act="dockFocus" data-id="${r.id}" title="${esc(r.label)}">${esc(c ? c.name.split(' ')[0] : '?')} · ${esc(r.batch ? 'Evade' : r.label.replace(/ vs .*/, ''))}${r.revealed ? (r.tier ? ` <i class="${SUCCESS_TIERS.includes(r.tier) ? 'ok' : 'bad'}">${esc(r.tier.replace(' Success', ''))}</i>` : '') : ' <i class="flag">pending</i>'}</button>`; };
  const tabRolls = state.dockTab !== 'recap' || !cur;
  return `<div class="dockH"><b>🎲 ${rs.length ? `${rs.filter(r => !r.revealed).length} open roll${rs.filter(r => !r.revealed).length === 1 ? '' : 's'}` : 'Rolls'}</b>
      <button class="sm ${tabRolls ? 'pri' : ''}" data-act="dockTab" data-id="rolls" ${rs.length ? '' : 'disabled'}>Rolls</button><button class="sm ${!tabRolls ? 'pri' : ''}" data-act="dockTab" data-id="recap" ${rec.length ? '' : 'disabled'}>Recap</button>
      <span class="grow"></span><button class="sm" data-act="dockMin">${dockMin ? '▢' : '—'}</button></div>
    ${dockMin ? '' : tabRolls ? `<div class="row chips dockChips">${rs.map(chip).join('')}</div>${rollSectionFull()}`
      : `<div class="row"><select class="grow" data-recap="1">${rec.map(r => `<option value="${r.id}" ${r.id === cur.id ? 'selected' : ''}>${esc(r.title)}</option>`).join('')}</select><button class="sm" data-act="dockRecapClose">Close</button></div>
        <div class="recapList">${cur.lines.map(l => `<div class="recapRow ${/spots|reveals|dies|down|Critical|SMUSH|CRIT/i.test(l) ? 'hi' : ''}">${esc(l)}</div>`).join('')}</div>`}`;
}
function renderRollDock() {
  if (IS_PLAYER) return; let el = $('#rollDock');
  const h = dockHTML(); if (!h) { if (el) el.remove(); dockSig = ''; return; }
  if (!el) { el = document.createElement('div'); el.id = 'rollDock'; ($('#wrap') || document.body).appendChild(el); ['pointerdown', 'wheel', 'dblclick'].forEach(k => el.addEventListener(k, e => e.stopPropagation())); }
  if (h !== dockSig) { const a = document.activeElement; if (a && el.contains(a) && a.tagName === 'SELECT') return; el.innerHTML = h; dockSig = h; }
}
let rollSectionFull = rollSection;
rollSectionFull = (orig => function () {
  const r = state.roll, h = orig(); if (!r || !r.ctx || !r.ctx.retarget) return h;
  const c = tok(r.crawlerId), opts = c ? retargets(c, r) : [];
  return h.replace('<div class="row" style="margin-top:8px"><button data-act="favorReroll"', `<div class="pend" style="margin-top:8px"><div class="row"><b class="flag">${esc(r.ctx.retarget)} is already down</b><span class="muted small grow">same roll, new target</span></div>
    <div class="row"><select class="grow" id="retgt">${opts.map(x => `<option value="${x.id}">${esc(x.name)} · ${distFt(c, x)} ft · Evade ${evadeOf(x)}</option>`).join('')}</select><button class="sm pri" data-act="rollRetarget">Move roll</button><button class="sm" data-act="rollLose">Lose it</button></div></div>
    <div class="row" style="margin-top:8px"><button data-act="favorReroll"`).replace('<button class="pri" data-act="revealRoll">', '<button class="pri" data-act="revealRoll" disabled title="Pick a new target first">');
})(rollSectionFull);
rollSection = function () { return allRolls().length ? `<div class="sec small muted" style="border-color:#7a5f1c">🎲 ${allRolls().length} roll${allRolls().length === 1 ? '' : 's'} open: see the roll window over the map.</div>` : ''; };
renderBoard = (orig => function (...a) { const r = orig(...a); try { renderRollDock(); } catch (e) { console.error(e); } return r; })(renderBoard);
document.addEventListener('change', e => {
  const el = e.target; if (!el || !el.closest || !el.closest('#rollDock')) return;
  if (el.dataset.fxsel && state.roll) mutate(() => { state.roll.ctx.effect = el.value; });
  if (el.dataset.recap) { recapPick = el.value; dockSig = ''; renderRollDock(); }
});

// ===== Tokens: no floating names; a number on the side of the base (names on hover, GM only) =====
function tokNum(t) {
  if (t.kind !== 'mob') return ''; const m = /\s(\d+)$/.exec(t.name || ''); if (m) return m[1];
  const base = String(t.name || ''); return state.tokens.some(o => o !== t && o.kind === 'mob' && inScene(o) && (o.name || '').startsWith(base + ' ') && /\s\d+$/.test(o.name)) ? '1' : '';
}
function tokNumHTML(t, d) {
  const n = tokNum(t); if (!n) return '';
  const R = d / 2, ry = R * PUCK_TILT, w = puckWall(d), cy = d / 2 - w / 2;
  return `<span class="tnum" style="top:${cy + ry - 1}px;height:${w + 2}px;font-size:${Math.max(8, Math.min(13, w + 3))}px;line-height:${w + 2}px">${esc(n)}</span>`;
}
if (IS_PLAYER) document.documentElement.classList.add('isPlayer');

// ===== Inspect: the Hotlist at the bottom; env flags handled automatically =====
inspectCrawler = (orig => function (t) {
  if (sUI.id !== t.id) { sUI.id = t.id; sUI.pick = null; }
  return orig(t) + `<div class="sec"><h3>Hotlist</h3><div class="hotbar">${t.hotbar.map((x, i) => hotSlotHTML(t, x, i)).join('')}</div>
    <div class="muted small" style="margin-top:4px">Cast a Spell or use an item = 1 Action. Spells must be here to be cast.</div></div>`;
})(inspectCrawler);
envFlagsHTML = (orig => function (t) { // high ground, cover, darkvision and climbing now come from the map, Races, Classes and spells
  return orig(t).replace(/<button[^>]*data-act="tokFlag"[^>]*\|(highGround|cover|darkvision|climber)"[^>]*>[^<]*<\/button>/g, '');
})(envFlagsHTML);
envMods = (orig => function (c, b, a) { return orig(c && (c.highGround || c.cover) ? { ...c, highGround: false } : c, b && b.cover ? { ...b, cover: false } : b, a); })(envMods);

// ===== Random Race & Class =====
function rcRandomPick(t) {
  const ok = d => !d.pre || (/Rank 5\+ in/.test(d.pre) && !/achievement|Popularity|Female|Cat-based/i.test(d.pre) && !rcWarn(t, 'cls', { pre: d.pre }).some(w => / has .* at Rank /.test(w)));
  const races = RC.races.filter(r => !r.animal && ok(r)), race = races[Math.floor(Math.random() * races.length)];
  const catty = /^(Cat|Cat Girl\/Cat Boy|Tigran)$/.test(race.n);
  const classes = RC.classes.filter(c => (!c.earth || race.earth) && (!c.deity || !race.nodeity) && (ok(c) || (catty && /Cat-based/.test(c.pre || ''))));
  const cls = classes[Math.floor(Math.random() * classes.length)];
  const deity = cls.deity || (!race.nodeity && Math.random() < .35) ? RC.deities[Math.floor(Math.random() * RC.deities.length)].n : '';
  return { race: race.n, cls: cls.n, deity };
}
function rcAutoRandom(t) {
  const mode = toolUI.rand.rc || 'auto'; if (mode === 'none' || (mode === 'auto' && F() < 3)) return;
  const p = rcRandomPick(t), U = toolUI.rc, keep = { ...U };
  Object.assign(U, { id: t.id, race: p.race, cls: p.cls, deity: p.deity, tier: 'Acolyte' }); rcApply(); Object.assign(U, keep);
}

function notes1Act(name, id, el) {
  switch (name) {
    case 'dockFocus': mutate(() => focusRoll(id)); return true;
    case 'rollRetarget': { const v = ($('#retgt') || {}).value; if (state.roll && v) mutate(() => retargetRoll(state.roll, v)); return true; }
    case 'rollLose': if (state.roll) mutate(() => loseRoll(state.roll, 'the attack is let go.')); return true;
    case 'dockTab': state.dockTab = id; if (id === 'recap') recapPick = ''; dockSig = ''; renderRollDock(); return true;
    case 'dockMin': dockMin = !dockMin; dockSig = ''; renderRollDock(); return true;
    case 'dockRecapClose': mutate(() => { state.recapShow = null; state.dockTab = 'rolls'; }); recapPick = ''; return true;
    case 'rangeToggle': mutate(() => { state.rangeMetric = rangeMetric() === 'true' ? 'book' : 'true'; log(`Ranges: ${state.rangeMetric === 'true' ? 'true straight-line distance (house rule)' : 'the book, squares with diagonals 5 ft (p. 69)'}.`); }); return true;
    case 'metricToggle': mutate(() => { state.moveMetric = moveMetric() === 'manhattan' ? 'book' : 'manhattan'; log(`Movement: ${state.moveMetric === 'manhattan' ? 'Manhattan, a diagonal square counts as 10 ft (house rule)' : 'the book, diagonals 5 ft (p. 69)'}.`); }); return true;
    case 'oneAtkToggle': mutate(() => { state.house1Atk = !state.house1Atk; log(`House rule: one Attack per round ${state.house1Atk ? 'ON' : 'OFF'}.`); }); return true;
    case 'rcRandom': { const t = tok(toolUI.rc.id); if (!t) return true; Object.assign(toolUI.rc, rcRandomPick(t), { tier: 'Acolyte' }); renderTool(); return true; }
    case 'inspAttack': case 'rollAttack': case 'rollUntrained': { // limits before any Action is spent
      const c = tok(id), k = c && (name === 'rollUntrained' ? { name: ($('#untrainedAtk') || {}).value } : crawlerAttacks(c)[num(el && el.dataset.k)]);
      const why = attackBlocked(c, k); if (why) { toast(why); return true; } return false; }
  }
  return false;
}


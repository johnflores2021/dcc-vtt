/* ---------- v.0291 (GM request): a move is walked square by square, so things along the way happen ----------
   Before, a move only looked at the square it ended on, and a GM drag or a deck move skipped the hidden-Mob spot check
   until the next click. Now every crawler move on the battle board (GM drag, deck, CPU crawler) is walked along its path:
   • 👀 Spotted: the first square where a Mob can see the crawler (in line of sight, within 120 ft, the crawler not in
     darkness unless the Mob sees in the dark, the crawler not 🥷 unnoticed), the crawler stops dead and "SPOTTED!" goes up.
     Out of a fight, the fight starts straight at Declare with the Mob AI's turns planned (no Surprise round), like a
     spotted peek. In a fight, 💤 unaware Mobs that see them join the fight on the spot instead of at the next round, and
     the crawler only pays for the squares they actually walked. Mobs the GM has hidden are lying in wait: they don't
     give themselves away by "spotting" anyone (the crawlers' Perception rolls handle those). A 🥷 sneaking crawler gets a
     Stealth roll instead (v.0292, below).
   • 👁 Hidden Mobs: the crawler gets their spot rolls (the usual two per hidden Mob, logged in 🙈 Hidden rolls) from the
     squares they pass, not only where they stop, and right away instead of on your next click.
   • A Mob the crawler saw on the way stays known (its red ping shows once it's out of sight).
   • 🌋 Lava and acid the crawler walks through get the same GM reminder as ending a move in them.
   • ⚡ Scramble (XCOM style, in a fight only): the Mobs that just joined get one free move-only reposition right away (one
     Move + its 10 ft Step, no attacks), toward where the Mob AI wants them. Then the crawler carries on with whatever
     Actions they have left and the round goes on. With the Mob AI off they just join, and you move them.
   Sits under the Action bookkeeping, so a crawler stopped early only pays for the squares they moved. Setup and Alt-drops skip it. */
const walkProxy = (t, q) => ({ ...t, x: q.x, y: q.y });
function walkSeers(t, pos) { // the Mobs that can see a crawler standing at pos
  if (t.sneak) return [];
  return state.tokens.filter(m => m.kind === 'mob' && !m.dead && !m.hidden && !m.mindControl && inScene(m) && m.x != null
    && (!state.combat.active || m.unaware) && mobSeesCrawler(m, pos));
}
// v.0292 (GM ruling): sneaking isn't invisibility. A 🥷 unnoticed crawler who comes into a Mob's sight makes a Stealth Check
// (d20 + Dex Mod + Rank; untrained = Disadvantage unless a party member has Stealth Rank 10+) against that Mob's Surprise:
// once when it first could see them, and once more when they come within 10 ft (the same two chances crawlers get to spot
// a hidden Mob). Every roll goes to 🙈 Hidden rolls (Stealth). A failure: spotted, exactly like walking into view.
function walkSneakCheck(t, pos) {
  if (t.sneak === true) t.sneak = {};
  const vs = t.sneak.vs = t.sneak.vs || {}, caught = [];
  const look = { ...pos, sneak: false };
  const watchers = state.tokens.filter(m => m.kind === 'mob' && !m.dead && !m.hidden && !m.mindControl && inScene(m) && m.x != null
    && (!state.combat.active || m.unaware) && mobSeesCrawler(m, look));
  for (const m of watchers) {
    const close = distFt(pos, m) <= 10, had = vs[m.id];
    if (had === 'near' || (had === 'far' && !close)) continue;
    vs[m.id] = close ? 'near' : 'far';
    if (!stealthVs(t, m, `Sneaking past ${m.name}`, close)) caught.push(m);
  }
  return caught;
}
function stealthVs(t, m, label, close, forceDis) { // one Stealth Check against one Mob's Surprise, logged in 🙈 Hidden rolls; true = unnoticed
  const rk = rankOf(t, 'Stealth'), mod = rk + statMod(st(t, 'dex'));
  const helped = !rk && state.tokens.some(o => o.kind === 'crawler' && o !== t && !o.dead && rankOf(o, 'Stealth') >= 10);
  const dis = (!rk && !helped) || !!forceDis, r = throwD20(stunMode(t, dis ? 'dis' : 'normal')), total = r.kept + mod, dc = surpriseOf(m), ok = r.kept !== 1 && (r.kept === 20 || total >= dc);
  if (typeof hiddenLog === 'function') hiddenLog('stealth', { who: t, label: `${label} (Stealth vs Surprise${close ? ', within 10 ft' : ''}${forceDis ? ', Disadvantage: in the thick of a fight' : ''})`, total, nat: r.kept, ok, dc, dis, detail: ok ? `unnoticed by ${m.name}` : `noticed by ${m.name}` });
  return ok;
}
function walkInteract(t, d) { // returns true if the crawler was stopped early
  const from = { x: Math.round(d.start.x), y: Math.round(d.start.y) }, to = { x: Math.round(t.x), y: Math.round(t.y) };
  if (from.x === to.x && from.y === to.y) return false;
  const p = findPath(t, from, to), path = (p && p.path) || [from, to];
  let dg = null; try { dg = drag; drag = null; } catch (e) {} // the fog's "hold still while dragging" mustn't freeze the walk
  const hot = new Set(); let stopAt = null, seers = [];
  try {
    for (let i = 1; i < path.length; i++) {
      const q = path[i], pos = walkProxy(t, q), last = i === path.length - 1;
      // hidden Mobs: spot rolls from this square (detectSweep reads the token's real position, so stand it here for a moment)
      if (state.tokens.some(m => m.kind === 'mob' && m.hidden && !m.dead && inScene(m) && losOK(pos, m))) {
        const hx = t.x, hy = t.y; t.x = q.x; t.y = q.y; try { detectSweep(); } finally { t.x = hx; t.y = hy; }
      }
      for (const m of state.tokens) if (m.kind === 'mob' && !m.dead && !m.hidden && inScene(m) && losOK(pos, m)) m.crewKnows = 1;
      if (!last) { const k = tokenCells(pos).map(c => waterMap()[c]).find(w => w === 'lava' || w === 'acid'); if (k) hot.add(k); }
      if (t.sneak) { const caught = walkSneakCheck(t, pos); if (caught.length) { delete t.sneak; seers = [...new Set([...caught, ...walkSeers(t, pos)])]; stopAt = q; break; } }
      seers = walkSeers(t, pos);
      if (seers.length) { stopAt = q; break; }
    }
  } finally { try { drag = dg; } catch (e) {} }
  hot.forEach(k => { const msg = k === 'lava' ? `🌋 ${t.name} wades through lava. GM: apply Fire damage.` : `🧪 ${t.name} wades through acid. GM: apply Acid damage.`; log(msg); toast(msg); });
  if (!stopAt) return false;
  const early = stopAt.x !== to.x || stopAt.y !== to.y;
  t.x = stopAt.x; t.y = stopAt.y;
  const names = `${seers[0].name}${seers.length > 1 ? ` and ${seers.length - 1} more` : ''}`;
  if (!state.combat.active) {
    noticedFight(t, seers, `${names} spot${seers.length > 1 ? '' : 's'} ${t.name}`);
  } else {
    const joined = seers; // v.0295 (GM ruling): the Mobs that can see them join; no chain through the other Mobs' sight
    joined.forEach(m => { delete m.unaware; delete m.engFresh; m.aiGrudge = m.aiGrudge || t.id; });
    log(`👀 ${names} spot${seers.length > 1 ? '' : 's'} ${t.name} and join${seers.length > 1 ? '' : 's'} the fight.`);
    walkScramble(joined);
  }
  celebrate('👀 SPOTTED!', [`${names} spotted ${t.name}`, state.combat.round === 1 && state.combat.step === 0 ? 'Round 1 · Mobs act first' : 'They join the fight'], '#ef4444');
  floatText(t, '👀 Spotted!', '#f87171');
  deckNote(t, `👀 Spotted! ${seers[0].name} saw you${early ? ', and you stopped where you were' : ''}.`);
  if (early) log(`🛑 ${t.name} stops in their tracks.`);
  return early;
}
function walkScramble(mobs) { // one free Move (+ Step) for each newly alerted Mob, no attack
  if (typeof aiOn === 'function' && !aiOn()) return;
  const moved = [];
  for (const m of mobs) {
    if (!m || m.dead || m.aiOff || /NPC \(non-hostile/.test(m.notes || '')) continue;
    const budget = aiMove(m) ? aiMove(m) + mobLegs(m).stp : 0; if (!budget) continue;
    let plan = null; try { plan = aiPlanOne(m, []); } catch (e) {} if (!plan || !plan.moveTo) continue;
    const p = findPath(m, { x: m.x, y: m.y }, plan.moveTo); if (!p) continue;
    const traps = aiTrapCells(); let to = null;
    for (const q of p.path.slice(1)) { // as far along its planned route as one Move takes it
      const sub = findPath(m, { x: m.x, y: m.y }, q); if (!sub || sub.cost > budget) break;
      if (!traps.has(CK(q.x, q.y)) && !aiTaken(m, q.x, q.y, [])) to = q;
    }
    if (!to) continue;
    /* v.0438 (GM report: the scramble looked like the Mobs teleported): the Mob now walks there square by square at the same pace
       as Mobs walking in Resolve, instead of jumping. */
    const route = (findPath(m, { x: m.x, y: m.y }, to) || { path: [m, to] }).path.slice(1), wk = typeof WALK_MS === 'number' ? WALK_MS : 190;
    m.walking = true; moved.push(m); floatText(m, '⚡ Scramble', '#fbbf24');
    const start = { x: m.x, y: m.y };
    route.forEach((q, k) => setTimeout(() => { // each step only if the Mob is still where the last one left it (nothing else moved it, same board)
      const mm = tok(m.id), prev = k ? route[k - 1] : start; if (!mm || mm !== m || mm.x !== prev.x || mm.y !== prev.y) { if (mm === m) delete m.walking; return; }
      mm.x = q.x; mm.y = q.y; if (k === route.length - 1) delete mm.walking; commit(); }, (k + 1) * wk));
  }
  if (moved.length) log(`⚡ ${moved.map(m => m.name).join(', ')} scramble${moved.length === 1 ? 's' : ''} into position (a free Move, no attack).`);
}
moveRules = (orig => function (t, d, alt) {
  const ok = orig.apply(this, arguments);
  try {
    if (!ok || alt || IS_PLAYER || !t || t.kind !== 'crawler' || t.dead || !inScene(t) || state.mode !== 'combat' || !d || !d.start) return ok;
    if (typeof checksPaused === 'function' && checksPaused()) return ok;
    if (moveActCounts(t)) { // in a fight: a move the crawler can't afford is refused next (by the Action bookkeeping), so nothing happens along it
      const p = findPath(t, { x: Math.round(d.start.x), y: Math.round(d.start.y) }, { x: Math.round(t.x), y: Math.round(t.y) });
      if (!p || movePlan2(t, p.cost).k > num(t.actions)) return ok;
    }
    walkInteract(t, d);
  } catch (e) { console.warn('walk interactions', e); }
  return ok;
})(moveRules);

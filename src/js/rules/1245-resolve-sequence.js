/* ---------- v.0113 (bug note): Step 3 (Resolve) plays out one Mob at a time, and Mob attack animations run 50% slower ----------
   The rules still resolve all at once (damage, Evade outcomes, the log). Only the show is spread out: each Mob slides to its
   declared square, then attacks, then the next Mob goes. The GM drives it with timers and every client just follows the state.
   Moving on (next Step), Skip animation, or a reload finishes the show at once. */
const MOB_FX_SLOW = 2, CRAWLER_FX_SLOW = 1.5, RESOLVE_MOVE_MS = 750, RESOLVE_ATK_MS = 3000, RESOLVE_PAUSE_MS = 450, WALK_MS = 190; // v.0118: slower again; Mobs walk their path square by square
let resolveTimers = []; const BOSS_PACE = 0.7;
function resolveSlotRun(slot, quiet) {
  const m = tok(slot.mobId); if (!m) return;
  if (slot.to) { m.x = slot.to.x; m.y = slot.to.y; } delete m.walking;
  if (quiet || !slot.calls.length) return;
  const ids = [];
  for (const c of slot.calls) {
    const before = new Set((state.vfxq || []).map(e => e.id));
    fxMobAttack(m, c.atk, c.targets, c.declId);
    for (const e of state.vfxq || []) if (!before.has(e.id)) e.mob = 1; // slowed down on every screen
    ids.push(...c.targets.map(x => x.id));
  }
  state.fx = { ids, color: '#ff8a5b', t: Date.now() };
}
function resolveFlush(quiet = true) { // finish every Mob still waiting its turn
  resolveTimers.forEach(clearTimeout); resolveTimers = [];
  const q = state.resolveQ; if (!q) return false;
  delete state.resolveQ; for (const s of q) resolveSlotRun(s, quiet); return true;
}
function resolveSlotStep(sid, phase) { // GM timer: 'move' slides the Mob, 'atk' plays its attacks (v.0154: one slot per Boss/Elite Action)
  const q = state.resolveQ; if (!q) return;
  const i = q.findIndex(s => (s.sid || s.mobId) === sid); if (i < 0) return;
  const s = q[i], mobId = s.mobId, m = tok(mobId);
  if (phase === 'move') { // v.0118: walk the path one square at a time (around walls), not a straight slide
    const cells = s.path && s.path.length > 1 ? s.path.slice(1) : s.to ? [s.to] : [], wk = String(s.sid || '').includes('#') ? WALK_MS * BOSS_PACE : WALK_MS;
    if (m) m.walking = true;
    cells.forEach((p, k) => resolveTimers.push(setTimeout(() => {
      const mm = tok(mobId); if (!mm || !state.resolveQ) return; mm.x = p.x; mm.y = p.y;
      if (k === cells.length - 1) { delete mm.walking; s.moved = true; if (!s.calls.length) { const j = state.resolveQ.indexOf(s); if (j >= 0) state.resolveQ.splice(j, 1); if (!state.resolveQ.length) delete state.resolveQ; } }
      commit();
    }, k * wk)));
    if (!cells.length) commit();
    return;
  }
  q.splice(i, 1); if (!q.length) delete state.resolveQ; resolveSlotRun({ ...s, to: null }, false);
  commit();
}
resolveAll = (orig => function () {
  if (IS_PLAYER) return orig();
  resolveFlush();
  const from = {}, order = [];
  for (const d of state.decls) if (!d.resolved) { const m = tok(d.mobId); if (m && !m.dead) { if (!(m.id in from)) from[m.id] = { x: m.x, y: m.y }; order.push({ mobId: m.id, declId: d.id, moveTo: d.moveTo ? { x: d.moveTo.x, y: d.moveTo.y } : null }); } }
  const calls = [], real = fxMobAttack;
  fxMobAttack = (m, a, targets, declId) => { calls.push({ mobId: m.id, atk: a, targets: targets.map(x => ({ id: x.id, zone: x.zone })), declId }); };
  try { orig(); } finally { fxMobAttack = real; }
  if (state.fxOff) { calls.forEach(c => { const m = tok(c.mobId); if (m) real(m, c.atk, c.targets, c.declId); }); return; }
  const slots = [];
  for (const id of Object.keys(from)) {
    const m = tok(id), f = from[id], mine = order.filter(o => o.mobId === id); if (!m) continue;
    if (m.tier === 'mob' || mine.length < 2) { const moved = m.x !== f.x || m.y !== f.y; slots.push({ sid: id, mobId: id, from: f, to: moved ? { x: m.x, y: m.y } : null, calls: calls.filter(c => c.mobId === id) }); continue; }
    // v.0154: an Elite or Boss plays each Action on its own: its Step or Move, then that Action's attack, then the next
    let cur = f;
    mine.forEach((o, k) => { const to = o.moveTo && (o.moveTo.x !== cur.x || o.moveTo.y !== cur.y) ? o.moveTo : null;
      slots.push({ sid: `${id}#${k}`, mobId: id, from: cur, to, calls: calls.filter(c => c.declId === o.declId) }); if (to) cur = to; });
  }
  for (let i = slots.length - 1; i >= 0; i--) if (!slots[i].to && !slots[i].calls.length) slots.splice(i, 1);
  if (!slots.length) return;
  for (const s of slots) if (s.to) { const m = tok(s.mobId); let p = null; try { p = findPath(m, s.from, s.to); } catch (e) {} s.path = p && p.path ? p.path.map(c => ({ x: c.x, y: c.y })) : null; }
  for (const id of Object.keys(from)) if (slots.some(s => s.mobId === id)) { const m = tok(id); m.x = from[id].x; m.y = from[id].y; } // wait for their turn
  state.fx = null; state.resolveQ = slots;
  let at = 60;
  for (const s of slots) {
    const f = String(s.sid || '').includes('#') ? BOSS_PACE : 1; // v.0155: an Elite's or Boss's Actions play 30% faster
    if (s.to) { resolveTimers.push(setTimeout(() => resolveSlotStep(s.sid, 'move'), at)); at += Math.max(RESOLVE_MOVE_MS * f, ((s.path ? s.path.length - 1 : 1) * WALK_MS * f) + 450 * f); }
    if (s.calls.length) { resolveTimers.push(setTimeout(() => resolveSlotStep(s.sid, 'atk'), at)); at += RESOLVE_ATK_MS * f; }
    at += RESOLVE_PAUSE_MS * f;
  }
})(resolveAll);
nextStep = (orig => function () { resolveFlush(); return orig.apply(this, arguments); })(nextStep);
skipAnims = (orig => function () { const had = resolveFlush(); orig(); if (had && !IS_PLAYER) commit(); })(skipAnims);
undo = (orig => function () { resolveTimers.forEach(clearTimeout); resolveTimers = []; return orig.apply(this, arguments); })(undo);
playerState = (orig => function () { const s = orig(); delete s.resolveQ; (s.tokens || []).forEach(x => { const t = tok(x.id); if (t && t.walking) x.walking = true; }); return s; })(playerState); // what's coming next stays with the GM
spawnVfx = (orig => function (ev) { orig(ev); const v = FXI[FXI.length - 1]; if (ev && v && v.id === ev.id) v.durationMs *= ev.mob ? MOB_FX_SLOW : CRAWLER_FX_SLOW; })(spawnVfx);
if (!IS_PLAYER) setTimeout(() => { if (state.resolveQ && !resolveTimers.length) { resolveFlush(); commit(); } }, 1500); // a reload mid-show: put everyone where they belong

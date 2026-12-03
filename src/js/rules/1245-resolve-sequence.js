/* ---------- v.0113 (bug note): Step 3 (Resolve) plays out one Mob at a time, and Mob attack animations run 50% slower ----------
   The rules still resolve all at once (damage, Evade outcomes, the log). Only the show is spread out: each Mob slides to its
   declared square, then attacks, then the next Mob goes. The GM drives it with timers and every client just follows the state.
   Moving on (next Step), Skip animation, or a reload finishes the show at once. */
const MOB_FX_SLOW = 2, CRAWLER_FX_SLOW = 1.5, RESOLVE_MOVE_MS = 750, RESOLVE_ATK_MS = 3000, RESOLVE_PAUSE_MS = 450, WALK_MS = 190; // v.0118: slower again; Mobs walk their path square by square
let resolveTimers = [];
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
function resolveSlotStep(mobId, phase) { // GM timer: 'move' slides the Mob, 'atk' plays its attacks
  const q = state.resolveQ; if (!q) return;
  const i = q.findIndex(s => s.mobId === mobId); if (i < 0) return;
  const s = q[i], m = tok(mobId);
  if (phase === 'move') { // v.0118: walk the path one square at a time (around walls), not a straight slide
    const cells = s.path && s.path.length > 1 ? s.path.slice(1) : s.to ? [s.to] : [];
    if (m) m.walking = true;
    cells.forEach((p, k) => resolveTimers.push(setTimeout(() => {
      const mm = tok(mobId); if (!mm || !state.resolveQ) return; mm.x = p.x; mm.y = p.y;
      if (k === cells.length - 1) { delete mm.walking; s.moved = true; if (!s.calls.length) { const j = state.resolveQ.indexOf(s); if (j >= 0) state.resolveQ.splice(j, 1); if (!state.resolveQ.length) delete state.resolveQ; } }
      commit();
    }, k * WALK_MS)));
    if (!cells.length) commit();
    return;
  }
  q.splice(i, 1); if (!q.length) delete state.resolveQ; resolveSlotRun({ ...s, to: null }, false);
  commit();
}
resolveAll = (orig => function () {
  if (IS_PLAYER) return orig();
  resolveFlush();
  const from = {};
  for (const d of state.decls) if (!d.resolved) { const m = tok(d.mobId); if (m && !m.dead && !(m.id in from)) from[m.id] = { x: m.x, y: m.y }; }
  const calls = [], real = fxMobAttack;
  fxMobAttack = (m, a, targets, declId) => { calls.push({ mobId: m.id, atk: a, targets: targets.map(x => ({ id: x.id, zone: x.zone })), declId }); };
  try { orig(); } finally { fxMobAttack = real; }
  if (state.fxOff) { calls.forEach(c => { const m = tok(c.mobId); if (m) real(m, c.atk, c.targets, c.declId); }); return; }
  const slots = Object.keys(from).map(id => { const m = tok(id), f = from[id], moved = m && (m.x !== f.x || m.y !== f.y);
    return { mobId: id, to: moved ? { x: m.x, y: m.y } : null, calls: calls.filter(c => c.mobId === id) }; }).filter(s => s.to || s.calls.length);
  if (!slots.length) return;
  for (const s of slots) if (s.to) { const m = tok(s.mobId); let p = null; try { p = findPath(m, from[s.mobId], s.to); } catch (e) {} s.path = p && p.path ? p.path.map(c => ({ x: c.x, y: c.y })) : null; m.x = from[s.mobId].x; m.y = from[s.mobId].y; } // wait for their turn
  state.fx = null; state.resolveQ = slots;
  let at = 60;
  for (const s of slots) {
    if (s.to) { resolveTimers.push(setTimeout(() => resolveSlotStep(s.mobId, 'move'), at)); at += Math.max(RESOLVE_MOVE_MS, ((s.path ? s.path.length - 1 : 1) * WALK_MS) + 450); }
    if (s.calls.length) { resolveTimers.push(setTimeout(() => resolveSlotStep(s.mobId, 'atk'), at)); at += RESOLVE_ATK_MS; }
    at += RESOLVE_PAUSE_MS;
  }
})(resolveAll);
nextStep = (orig => function () { resolveFlush(); return orig.apply(this, arguments); })(nextStep);
skipAnims = (orig => function () { const had = resolveFlush(); orig(); if (had && !IS_PLAYER) commit(); })(skipAnims);
undo = (orig => function () { resolveTimers.forEach(clearTimeout); resolveTimers = []; return orig.apply(this, arguments); })(undo);
playerState = (orig => function () { const s = orig(); delete s.resolveQ; (s.tokens || []).forEach(x => { const t = tok(x.id); if (t && t.walking) x.walking = true; }); return s; })(playerState); // what's coming next stays with the GM
spawnVfx = (orig => function (ev) { orig(ev); const v = FXI[FXI.length - 1]; if (ev && v && v.id === ev.id) v.durationMs *= ev.mob ? MOB_FX_SLOW : CRAWLER_FX_SLOW; })(spawnVfx);
if (!IS_PLAYER) setTimeout(() => { if (state.resolveQ && !resolveTimers.length) { resolveFlush(); commit(); } }, 1500); // a reload mid-show: put everyone where they belong

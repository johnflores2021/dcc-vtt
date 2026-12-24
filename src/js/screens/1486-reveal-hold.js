/* ---------- v.0300 (GM request): nothing about an attack's outcome shows until its animation lands ----------
   The rules still resolve at once (so Undo, the AI and the tests see the real state); only what every screen SHOWS waits.
   A "hold" is captured around anything that resolves attacks: what each hit token looked like before (Health Bar, Dying,
   defeated, Debuffs), and the log lines, damage numbers, banners and deck notes it produced. Until a token's hit lands on
   screen, the board, the GM panels, the HUD and the decks show it as it was, and those lines/numbers/banners stay hidden.
   They appear the moment the animation gets there (and timestamps are refreshed then, so nothing is skipped as "old").
     · Mob attacks in Step 3 (Resolve): each target waits for the Mob whose attack hits it to take its turn and land;
       the log and the Evade results come out when the whole Resolve show is done. Skip / next Step shows it all at once.
     · A crawler's attack: everyone caught (the target and anyone else in an area Spell), plus its log lines, waits for
       the damage count on the dice card and the hit animation, as the target already did.
     · Thrown explosives: everything waits for the bang. */
const HOLD_SAFETY_MS = 15000;
const holdTokSnap = t => ({ hb: t.hb, dead: !!t.dead, dying: t.dying, debuffs: JSON.parse(JSON.stringify(t.debuffs || [])) });
const holdSameSnap = (a, b) => a.hb === b.hb && a.dead === b.dead && a.dying === b.dying && JSON.stringify(a.debuffs) === JSON.stringify(b.debuffs);
function holdCapture(fn, ends) { // ends(changedIds) → { all: ms (GM clock), per: { id: ms }, dmg?: roll damage id }
  if (IS_PLAYER) return fn();
  const before = {}; for (const t of state.tokens) if (t.kind === 'crawler' || t.kind === 'mob') before[t.id] = holdTokSnap(t);
  const L = state.log.slice(), F0 = new Set((state.floats || []).map(f => f.id)), N0 = {}; for (const [k, v] of Object.entries(state.deckNotes || {})) N0[k] = v && v.id;
  const C0 = state.celebrate && state.celebrate.id;
  const res = fn();
  try {
    const changed = Object.keys(before).filter(id => { const t = tok(id); return t && !holdSameSnap(before[id], holdTokSnap(t)); });
    const cnt = {}; for (const l of L) cnt[l] = (cnt[l] || 0) + 1; const lines = [];
    for (const l of state.log) { if (cnt[l]) cnt[l]--; else lines.push(l); }
    const floats = (state.floats || []).filter(f => !F0.has(f.id)).map(f => f.id);
    const notes = Object.entries(state.deckNotes || {}).filter(([k, v]) => v && v.id !== N0[k]).map(([, v]) => v.id);
    const cel = state.celebrate && state.celebrate.id !== C0 ? state.celebrate.id : null;
    if (!changed.length && !lines.length && !floats.length && !notes.length && !cel) return res;
    const e = ends(changed) || {}, now = Date.now(), all = Math.min(now + HOLD_SAFETY_MS, e.all || now);
    if (!e.dmg && all <= now + 50) return res;
    const snaps = {}; for (const id of changed) snaps[id] = { s: before[id], end: Math.min(all, (e.per || {})[id] || all) };
    state.holds = (state.holds || []).filter(h => h.end > now).concat([{ id: uid(), kind: e.kind || '', dmg: e.dmg || null, end: e.dmg ? now + HOLD_SAFETY_MS : all, snaps, lines, floats, notes, cel: e.showCel ? null : cel }]);
  } catch (x) { console.warn('hold', x); }
  return res;
}
function holdOn(h, now) {
  if (h.dmg) { const d = typeof dmgHolding === 'function' && dmgHolding(); return !!(d && d.id === h.dmg) && now < h.end; }
  return now < h.end;
}
const snapOn = (h, x, now) => h.dmg ? holdOn(h, now) : now < x.end;
/* v.0551 (GM report: "the mob's token disappeared before the spell animation even went off or the damage rolls completed"): the 3D board
   draws from the real state every frame, not through renderBoard's holds, so a Mob was taken away the moment the rules killed it. It
   asks this instead: is the token down as far as this screen has shown? Same holds as the 2D board, cheap enough for every frame. */
function shownDead(t) {
  const d = dmgHolding(); if (d && d.before.id === t.id) return !!d.before.dead;
  if (state.holds && state.holds.length) { const now = Date.now(); for (const h of state.holds) { const x = h.snaps && h.snaps[t.id]; if (x && holdOn(h, now) && snapOn(h, x, now)) return !!x.s.dead; } }
  return !!t.dead;
}
function holdsDrop(kind) { if (state.holds && state.holds.length) state.holds = kind ? state.holds.filter(h => h.kind !== kind) : []; }

// ---- every screen: show the held picture ----
let holdDepth = 0, holdTimer = 0;
const holdWas = new Set(); // ids this screen held last time (floats, banner, notes): refreshed when they come out
function holdRerender(at) {
  clearTimeout(holdTimer); holdTimer = setTimeout(() => { try { renderBoard(); } catch (e) {} try { if (!IS_PLAYER) renderSide(); } catch (e) {} try { if (typeof renderHud === 'function') renderHud(); } catch (e) {} try { if (IS_DECK) renderDeck(); } catch (e) {} }, Math.max(30, at - Date.now() + 20));
}
function withHolds(fn) {
  if (holdDepth) return fn();
  const now = Date.now(), act = (state.holds || []).filter(h => holdOn(h, now));
  const nowHeld = new Set();
  if (!act.length) { holdReleased(nowHeld); return fn(); }
  // when to look again
  let next = Infinity; for (const h of act) { if (h.dmg) next = Math.min(next, now + 250); else { next = Math.min(next, h.end); for (const x of Object.values(h.snaps)) if (x.end > now) next = Math.min(next, x.end); } }
  holdRerender(next);
  const swaps = [], heldTok = new Set();
  for (const h of act) for (const [id, x] of Object.entries(h.snaps)) {
    if (!snapOn(h, x, now) || heldTok.has(id)) continue; const t = tok(id); if (!t) continue; heldTok.add(id);
    swaps.push([t, { hb: t.hb, dead: t.dead, dying: t.dying, debuffs: t.debuffs }]);
    t.hb = x.s.hb; t.dead = x.s.dead; if (x.s.dying == null) delete t.dying; else t.dying = x.s.dying; t.debuffs = x.s.debuffs;
  }
  const sv = { log: state.log, floats: state.floats, cel: state.celebrate, notes: state.deckNotes, evades: state.evades };
  const cnt = {}; for (const h of act) for (const l of h.lines) cnt[l] = (cnt[l] || 0) + 1;
  state.log = (state.log || []).slice().reverse().filter(l => { if (cnt[l]) { cnt[l]--; return false; } return true; }).reverse();
  const hf = new Set(act.flatMap(h => h.floats));
  state.floats = (state.floats || []).filter(f => { const held = hf.has(f.id) || (heldTok.has(f.tokenId) && act.some(h => h.floats.includes(f.id))); if (held) nowHeld.add(f.id); return !held; });
  if (state.celebrate && act.some(h => h.cel === state.celebrate.id)) { nowHeld.add(state.celebrate.id); state.celebrate = null; }
  const hn = new Set(act.flatMap(h => h.notes)); if (state.deckNotes && hn.size) { const o = {}; for (const [k, v] of Object.entries(state.deckNotes)) { if (v && hn.has(v.id)) nowHeld.add(v.id); else o[k] = v; } state.deckNotes = o; }
  if (state.evades && heldTok.size) { const o = {}; for (const [k, v] of Object.entries(state.evades)) if (!(v && heldTok.has(v.crawlerId))) o[k] = v; state.evades = o; }
  holdReleased(nowHeld);
  holdDepth++;
  try { return fn(); } finally {
    holdDepth--;
    for (const [t, v] of swaps) { t.hb = v.hb; t.dead = v.dead; if (v.dying == null) delete t.dying; else t.dying = v.dying; t.debuffs = v.debuffs; }
    state.log = sv.log; state.floats = sv.floats; state.celebrate = sv.cel; state.deckNotes = sv.notes; state.evades = sv.evades;
  }
}
function holdReleased(nowHeld) { // just came out on this screen: make them fresh so they aren't dropped as old
  if (!holdWas.size && !nowHeld.size) return; const t = Date.now();
  for (const id of holdWas) if (!nowHeld.has(id)) {
    const f = (state.floats || []).find(x => x.id === id); if (f) f.t = t;
    if (state.celebrate && state.celebrate.id === id) state.celebrate.t = t;
    for (const v of Object.values(state.deckNotes || {})) if (v && v.id === id) v.at = t;
  }
  holdWas.clear(); nowHeld.forEach(id => holdWas.add(id));
}
renderBoard = (orig => function () { return withHolds(() => orig.apply(this, arguments)); })(renderBoard);
renderSide = (orig => function () { return withHolds(() => orig.apply(this, arguments)); })(renderSide);
if (typeof renderHud === 'function') renderHud = (orig => function () { return withHolds(() => orig.apply(this, arguments)); })(renderHud);
renderDeck = (orig => function () { return withHolds(() => orig.apply(this, arguments)); })(renderDeck);
if (typeof renderChrome === 'function') renderChrome = (orig => function () { return withHolds(() => orig.apply(this, arguments)); })(renderChrome);
renderCelebrate = (orig => function () { return withHolds(() => orig.apply(this, arguments)); })(renderCelebrate);
renderFloats = (orig => function () { return withHolds(() => orig.apply(this, arguments)); })(renderFloats);
// holds are for the show only: they don't travel in saves

// ---- where holds come from ----
// 1. Step 3 (Resolve): each target lands when its Mob's attack does; the rest when the show ends
resolveAll = (orig => function () {
  if (IS_PLAYER || state.fxOff) return orig.apply(this, arguments);
  holdsDrop('resolve');
  const t0 = Date.now();
  return holdCapture(() => orig.apply(this, arguments), () => {
    const q = state.resolveQ; if (!q || !q.length) return { all: t0 };
    let at = 60; const per = {};
    for (const s of q) {
      const f = String(s.sid || '').includes('#') ? BOSS_PACE : 1;
      if (s.to) at += Math.max(RESOLVE_MOVE_MS * f, ((s.path ? s.path.length - 1 : 1) * WALK_MS * f) + 450 * f);
      if (s.calls.length) { const land = t0 + at + Math.round(RESOLVE_ATK_MS * f * .4); for (const c of s.calls) for (const x of c.targets) per[x.id] = Math.max(per[x.id] || 0, land); at += RESOLVE_ATK_MS * f; }
      at += RESOLVE_PAUSE_MS * f;
    }
    return { kind: 'resolve', all: t0 + at, per };
  });
})(resolveAll);
// v.0300: Resolve applies each Mob's damage when its turn starts; the hit shows when its attack animation reaches the target
resolveSlotRun = (orig => function (slot, quiet) {
  if (IS_PLAYER || quiet || state.fxOff || !slot || !(slot.calls || []).length) return orig.apply(this, arguments);
  const self = this, args = arguments, a = slot.calls[0].atk || {};
  let ms = 900; try { ms = Math.round(dmgImpactMs({ name: a.name }) * MOB_FX_SLOW) + 250; } catch (e) {}
  return holdCapture(() => orig.apply(self, args), () => ({ kind: 'resolve', all: Date.now() + ms }));
})(resolveSlotRun);
resolveFlush = (orig => function () { const had = orig.apply(this, arguments); if (had && !IS_PLAYER) holdsDrop('resolve'); return had; })(resolveFlush);
// 2. a crawler's attack: everyone it hit (area Spells included) waits for the damage count and the swing
rollCrawlerDamage = (orig => function () {
  const r = state.roll; if (IS_PLAYER || !r) return orig.apply(this, arguments);
  return holdCapture(() => orig.apply(this, arguments), () => { const d = r.dmg; return d && d.id ? { kind: 'dmg', dmg: d.id, all: Date.now() + HOLD_SAFETY_MS } : { all: Date.now() }; });
})(rollCrawlerDamage);
closeRoll = (orig => function () { const r = state.roll, id = r && r.dmg && r.dmg.id; const res = orig.apply(this, arguments); if (id && state.holds) state.holds = state.holds.filter(h => h.dmg !== id); return res; })(closeRoll);
// 3. explosives: everything waits for the bang (the animation's own timing, 1485)
expBoom = (orig => function () {
  const self = this, args = arguments; let due = 0;
  return holdCapture(() => { const n = (state.vfxq || []).length, res = orig.apply(self, args); const ev = (state.vfxq || []).slice(n).find(e => e.type === 'dynamite'); if (ev) due = ev.t + dynTimes(ev).boomAt; return res; },
    () => ({ kind: 'boom', all: due || Date.now() }));
})(expBoom);
// auto-advance waits for a hold too
if (typeof autoRollDone === 'function') autoRollDone = (orig => function (r) { return orig.apply(this, arguments) && !(state.holds || []).some(h => holdOn(h, Date.now())); })(autoRollDone);
skipAnims = (orig => function () { if (!IS_PLAYER) holdsDrop(); return orig.apply(this, arguments); })(skipAnims);
// 4. v.0301: a trap that opens a roll card: everyone it hit waits for the card's damage count (the "IT'S A TRAP!" banner doesn't)
trapSpring = (orig => function () {
  const self = this, args = arguments, r0 = state.roll;
  return holdCapture(() => orig.apply(self, args), () => { const r = state.roll; return r && r !== r0 && r.ctx && r.ctx.trap ? { kind: 'dmg', dmg: r.dmg ? r.dmg.id : r.id, showCel: true, all: Date.now() + HOLD_SAFETY_MS } : { all: Date.now() }; });
})(trapSpring);

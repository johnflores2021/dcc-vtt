/* ---------- v.0208 (GM request): Mobs and closed doors ----------
   Before this, a closed door was a solid wall to the Mob AI: crawlers could open a door, attack and close it again, and the
   Mobs behind it never got a turn that mattered. The book has no door rule for combat (only forcing a stuck door: Str,
   Difficulty 10), so this is a table ruling:
   • 🚪 Opens doors (most Mobs with hands): an unlocked closed door is part of its Move. Going through costs 5 ft (one square),
     and it can still attack that round. The door stays open.
   • 💥 Bashes doors (beasts, oozes, insects, aberrations, undead, constructs…): when a closed door stands between it and a
     crawler, it walks up and spends its Action on a Str check (d20 + Str Mod) against Difficulty 10. Success: the door bursts
     open (its next Move goes through). Natural 1 always fails, natural 20 always works.
   • 🚫 Can't get through doors: the old behaviour.
   Inspect → 🤖 Mob AI → Doors sets it per Mob ("Auto" guesses from its type). Mobs in the fight already know where the
   crawlers are, so a crawler who ducks behind a door is still the one they come for. */
const DOOR_MODES = { open: '🚪 Opens doors', bash: '💥 Bashes doors', none: "🚫 Can't get through doors" };
function doorGuess(m) {
  const ty = String(m.type || '').toLowerCase(), nm = String(m.name || '').toLowerCase();
  if (/ooze|insect|animal|beast|reptil|aberra|amalgam|plant|vermin|swarm|undead|construct|elemental/.test(ty) || /\bswarm\b/.test(nm)) return 'bash';
  // v.0283 (GM): beasts bash doors. Animal-like types the bestiary spells differently, and mindless zombies, bash too
  if (/critter|rodent|feral|goat|llama|monstrous|fish|arachnid|spider|avian|bird|shark|whale|orca|lizard|cnidaria|jelly|winged guardian|sasquatch|mantaur|dragon|zombie|wolf|hound|hog|boar|bear/.test(ty)) return 'bash';
  // a type that doesn't say (Mutated, a custom Mob…) but a name that does; anything humanoid keeps its hands
  if (!/humanoid|goblin|kobold|guard|janitor|cyborg|fairy|human/.test(ty) && /llama|vespa|wasp|hornet|hog|boar|wolf|hound|spider|gerbil|beetle|bear\b|croc|gator|snake|serpent|toad|frog|crab|scorpion|bat\b|worm/.test(nm)) return 'bash';
  return 'open';
}
const mobDoorMode = m => (m.doorMode && DOOR_MODES[m.doorMode]) ? m.doorMode : doorGuess(m);
const doorKey = w => [w[0], w[1], w[2], w[3]].map(v => +num(v).toFixed(3)).join(',');
const doorByKey = k => (state.walls || []).find(w => isDoorW(w) && doorKey(w) === k);
const closedDoors = () => (state.walls || []).filter(w => w[4] === 'door');
function withDoors(list, kind, fn) { const was = list.map(w => w[4]); list.forEach(w => { w[4] = kind; }); try { return fn(); } finally { list.forEach((w, i) => { w[4] = was[i]; }); } }
const aiRunFt = m => !aiMove(m) ? 0 : m.tier !== 'mob' ? aiMove(m) + 10 : mobLegs(m).run;
function aiDoorsFor(m) { // closed doors this Mob could get to this turn (opening the ones on the way)
  const doors = closedDoors(); if (!doors.length) return [];
  const ft = aiRunFt(m), R = ft / 5 + 2;
  const near = doors.filter(w => { const p = doorMid(w); return Math.max(Math.abs(p.x - (m.x + .5)), Math.abs(p.y - (m.y + .5))) <= R; });
  if (!near.length) return [];
  const field = withDoors(near, 'open', () => findPath(m, m, null, Math.max(ft, 5))) || new Map();
  return near.filter(w => doorCells(w).some(k => field.has(k)) || doorReach(m, w));
}
// while planning with doors open: squares only reachable through a door cost 5 ft more (opening it)
let aiDoorCtx = null;
aiField = (orig => function (m, budget) {
  if (!aiDoorCtx || aiDoorCtx.m !== m) return orig.apply(this, arguments);
  const out = orig.apply(this, arguments), shut = withDoors(aiDoorCtx.doors, 'door', () => findPath(m, m, null, budget)) || new Map();
  return out.map(s => shut.has(CK(s.x, s.y)) ? s : { ...s, cost: s.cost + 5 }).filter(s => s.cost <= budget || s.cost === 0);
})(aiField);
function aiDoorRoute(m, c, bashable) { // the door worth bashing to get at c, or null when walking around is as good
  const LIM = 400, near = f => { let best = null; for (const [k, cost] of f) { const [x, y] = k.split(',').map(Number); if (distFt({ ...m, x, y }, c) <= 5 && (!best || cost < best.cost)) best = { x, y, cost }; } return best; };
  let shut = null, open = null;
  // v.0277 (bug): a square only counts as "next to" c if nothing walls them off: measured straight through a closed door, a crawler
  // standing right behind it looked 5 ft away, so the Mob never bashed (the safest spot to wait was right behind the door)
  const near2 = f => { let best = null; for (const [k, cost] of f) { const [x, y] = k.split(',').map(Number), at = { ...m, x, y }; if (distFt(at, c) <= 5 && losOK(at, c) && (!best || cost < best.cost)) best = { x, y, cost }; } return best; };
  try { shut = near2(findPath(m, m, null, LIM) || new Map()); open = withDoors(bashable, 'open', () => near2(findPath(m, m, null, LIM) || new Map())); } catch (e) { return null; }
  if (!open || (shut && shut.cost <= open.cost + 10)) return null; // bashing costs an Action: only worth it if it saves more than that
  const p = withDoors(bashable, 'open', () => findPath(m, m, { x: open.x, y: open.y })), path = (p && p.path) || [], s = m.size || 1;
  for (let i = 1; i < path.length; i++) for (const w of bashable) if (anyCross([w], path[i - 1].x + s / 2, path[i - 1].y + s / 2, path[i].x + s / 2, path[i].y + s / 2)) return w;
  // v.0277 (bug): the walk can end right at the door with the attack going through it (the crawler is just behind the door)
  { const e = path.length ? path[path.length - 1] : { x: m.x, y: m.y }; for (const w of bashable) if (anyCross([w], e.x + s / 2, e.y + s / 2, c.x + (c.size || 1) / 2, c.y + (c.size || 1) / 2)) return w; }
  // v.0267 (bug): a diagonal step past the door's end clips its corner, which the crossing test misses; the door is still the way in
  for (let i = 1; i < path.length; i++) { const ax = path[i - 1].x + s / 2, ay = path[i - 1].y + s / 2, bx = path[i].x + s / 2, by = path[i].y + s / 2;
    for (const w of bashable) for (const [px, py] of [[w[0], w[1]], [w[2], w[3]]]) { const dx = bx - ax, dy = by - ay, u = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      if (Math.hypot(ax + u * dx - px, ay + u * dy - py) < .05) return w; } }
  return null;
}
// v.0267 (GM request): a Mob bashing a door stands in front of it, not off to the side at an angle, when it can
function doorFront(t, w) { // the token sits squarely in front of the door (its side lines up with the door's span), not off a corner
  const s = Math.max(1, num(t.size, 1)), cx = t.x + s / 2, cy = t.y + s / 2, [x1, y1, x2, y2] = w, dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1;
  const along = ((cx - x1) * dx + (cy - y1) * dy) / L; // where its middle falls along the door line
  return along + s / 2 > .05 && along - s / 2 < L - .05;
}
function aiWithDoorsOpen(m, doors, fn) { aiDoorCtx = { m, doors }; try { return withDoors(doors, 'open', fn); } finally { aiDoorCtx = null; } }
aiPlanOne = (orig => function (m, reserved, opts) {
  const mode = mobDoorMode(m), self = this, args = arguments;
  if (mode === 'none' || !closedDoors().length) return orig.apply(self, args);
  const doors = aiDoorsFor(m); if (!doors.length) return orig.apply(self, args);
  // v.0209: locked, barricaded or held doors can't just be opened: those have to be bashed, even by Mobs that open doors
  const openable = mode === 'open' ? doors.filter(w => !doorBlocked(w)) : [], bashable = mode === 'open' ? doors.filter(doorBlocked) : doors;
  let plain;
  if (openable.length) { plain = aiWithDoorsOpen(m, openable, () => orig.apply(self, args)); if (plain) plain.aiDoors = openable.map(doorKey); }
  else plain = orig.apply(self, args);
  if ((plain && plain.atkIdx >= 0) || !bashable.length) return plain;
  const ideal = aiWithDoorsOpen(m, doors, () => orig.apply(self, args)); if (!ideal || (ideal.atkIdx < 0 && !ideal.moveTo)) return plain;
  const c = tok(ideal.targetId || ideal.focusId) || state.tokens.find(t => t.kind === 'crawler' && t.name === ideal.targetName); if (!c) return plain;
  // v.0244 (bug): only go for a door when the way through it is actually shorter than the way around (or there's no way around),
  // and only a door on that way. Before, a basher that couldn't attack this turn went for the door nearest its target even with an
  // open path to it, so it ran from door to door.
  const via = aiDoorRoute(m, c, bashable); if (!via) return plain;
  const mv = m.tier !== 'mob' ? (aiMove(m) ? 10 : 0) : (aiMove(m) ? mobLegs(m).atk : 0);
  const spots = aiField(m, mv).filter(s => s.cost === 0 || !aiTaken(m, s.x, s.y, reserved));
  let best = null;
  for (const w of [via]) {
    const p = doorMid(w), dc = Math.hypot(p.x - (c.x + .5), p.y - (c.y + .5));
    for (const s of spots) { if (!doorReach({ ...m, x: s.x, y: s.y }, w)) continue; const key = (doorFront({ ...m, x: s.x, y: s.y }, w) ? 0 : 1e4) + dc * 10 + s.cost / 5; if (!best || key < best.key) best = { w, s, key }; } // v.0267: square in front of the door first; an angle only when there's no other way
  }
  if (!best) return plain; // can't reach a door this turn: keep closing in
  return { moveTo: best.s.cost ? best.s : { x: m.x, y: m.y }, cost: best.s.cost, atkIdx: -1, focusId: c.id, bashDoor: doorKey(best.w),
    why: `${AI_PERSONAS[aiPersona(m)]} · 💥 bashes the door to get at ${c.name}` };
})(aiPlanOne);
aiBossOpening = (orig => function (m) {
  const self = this, args = arguments; if (mobDoorMode(m) !== 'open' || !closedDoors().length) return orig.apply(self, args);
  const doors = aiDoorsFor(m); if (!doors.length) return orig.apply(self, args);
  const plan = aiWithDoorsOpen(m, doors, () => orig.apply(self, args)); if (plan) plan.aiDoors = doors.map(doorKey); return plan;
})(aiBossOpening);
aiDeclare = (orig => function (m, plan) {
  const d = orig.apply(this, arguments);
  if (plan.aiDoors) d.aiDoors = plan.aiDoors; if (plan.bashDoor) { d.bashDoor = plan.bashDoor; d.moveFt = plan.cost; }
  return d;
})(aiDeclare);
// Resolve: open the doors the Mob walks (or attacks) through; bashers roll
function mobDoorsPrep(d) { // before a Mob's turn plays: open the doors it walks (or attacks) through; stop it at a barred one
  const m = tok(d.mobId); if (!m || d.resolved || d.doorsDone) return; d.doorsDone = true;
  try {
    const doors = (d.aiDoors || []).map(doorByKey).filter(w => w && w[4] === 'door'), barred = doors.filter(doorBlocked); if (!doors.length) return;
    const from = { x: Math.round(m.x), y: Math.round(m.y) }, opened = new Set(), s = m.size || 1;
    if (d.moveTo && (d.moveTo.x !== from.x || d.moveTo.y !== from.y)) {
      const p = withDoors(doors, 'open', () => findPath(m, from, d.moveTo)), path = (p && p.path) || [];
      walk: for (let i = 1; i < path.length; i++) for (const w of doors) if (anyCross([w], path[i - 1].x + s / 2, path[i - 1].y + s / 2, path[i].x + s / 2, path[i].y + s / 2)) {
        if (barred.includes(w)) { // barred since it planned (a barricade or someone holding it): it stops at the door
          d.moveTo = i > 1 ? { x: path[i - 1].x, y: path[i - 1].y } : null; d.atkIdx = -1; d.targetId = null;
          log(`🚪 ${m.name} finds the door ${dInfoPeek(w).barricade ? 'barricaded' : doorHold(w) ? 'held shut' : 'locked'} and stops.`); break walk;
        }
        opened.add(w);
      }
    }
    const end = d.moveTo || from, tg = d.targetId && tok(d.targetId);
    if (tg && d.atkIdx >= 0) for (const w of doors) if (!opened.has(w) && !barred.includes(w) && anyCross([w], end.x + s / 2, end.y + s / 2, tg.x + (tg.size || 1) / 2, tg.y + (tg.size || 1) / 2)) opened.add(w);
    opened.forEach(w => { w[4] = 'open'; });
    if (opened.size) log(`🚪 ${m.name} opens ${opened.size > 1 ? opened.size + ' doors' : 'the door'}.`);
  } catch (e) { console.warn('mob doors', e); }
}
function mobBashNow(d) { // the Str roll, with a dice card on every screen
  const m = tok(d.mobId), w = d.bashDoor && doorByKey(d.bashDoor); if (!m || m.dead || !w || w[4] !== 'door' || d.bashDone) return; d.bashDone = true;
  const r = doorBash(m, w), mid = doorMid(w);
  m.bumpAt = Date.now(); m.bumpTo = { x: mid.x, y: mid.y }; // v.0215: the token lunges into the door
  log(`💥 ${m.name} bashes the door: ${r.txt} → ${r.ok ? 'it bursts open!' : r.blocked ? 'it\'s held shut.' : `the door is ${String(r.looks || 'battered').toLowerCase()}.`}`); // v.0431: blows wear the door down (1422)
  (state.bashq = (state.bashq || []).filter(e => Date.now() - e.t < 8000)).push({ id: uid(), t: Date.now(), name: m.name, nat: r.nat, mod: r.mod, tot: r.tot, dc: r.dc, why: r.why, hold: r.hold, ok: r.ok, door: [w[0], w[1], w[2], w[3]] });
}
resolveDecl = (orig => function (d) {
  if (!d.resolved) mobDoorsPrep(d);
  const r = orig.apply(this, arguments);
  if (d.bashDoor) mobBashNow(d);
  return r;
})(resolveDecl);
// the animated Mob turn (Step 3) doesn't go through resolveDecl: open doors before it plays, and bash once the moves are done
resolveAll = (orig => function () {
  if (IS_PLAYER) return orig.apply(this, arguments);
  const bash = state.decls.filter(d => !d.resolved && d.bashDoor);
  state.decls.filter(d => !d.resolved).forEach(mobDoorsPrep);
  const r = orig.apply(this, arguments);
  if (bash.length) {
    let tries = 0;
    const go = () => { if (state.resolveQ && tries++ < 80) return setTimeout(go, 250); // wait for the walking to finish
      bash.forEach((d, i) => setTimeout(() => { mobBashNow(d); commit(); }, i * 2400)); };
    setTimeout(go, 300);
  }
  return r;
})(resolveAll);
playerState = (orig => function () { const s = orig.apply(this, arguments); (s.decls || []).forEach(d => { delete d.aiDoors; delete d.bashDoor; delete d.doorsDone; delete d.bashDone; }); return s; })(playerState);
// GM control: Inspect → 🤖 Mob AI → Doors
inspectMob = (orig => function (m) {
  const h = orig.apply(this, arguments); if (IS_PLAYER) return h;
  const row = `<div class="row small"><label style="width:auto">Doors</label><select data-doormode="${m.id}" class="grow" title="What this Mob does about closed doors in a fight">
      <option value="" ${m.doorMode ? '' : 'selected'}>Auto: ${esc(DOOR_MODES[doorGuess(m)])}</option>
      ${Object.entries(DOOR_MODES).map(([k, n]) => `<option value="${k}" ${m.doorMode === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>`;
  return h.replace(/(<div class="sec aiSec"><h3>[\s\S]*?<\/h3>)/, '$1' + row);
})(inspectMob);
document.addEventListener('change', e => {
  const el = e.target; if (!el || !el.dataset || !el.dataset.doormode || IS_PLAYER) return;
  const m = tok(el.dataset.doormode); if (m) mutate(() => { if (el.value) m.doorMode = el.value; else delete m.doorMode; });
});

/* ---------- v.0277 (GM request): door ambushes aren't a free win ----------
   Crawlers waiting by a door for a Mob to bash it got a free round on it every time. Three table rulings take the edge off
   (the door slamming whoever's behind it and Staggering the rest within 10 ft was already there, v.0231, both sides alike):
   • The Mob comes through with the bash: when its bash bursts the door, it uses its Step to push into the doorway square on
     the far side, in the same turn (if that square is free; whoever just got slammed there keeps it).
   • Cunning Mobs don't take the bait: a 🐺 Hunter, 🏹 Skirmisher, 🛡 Guard or 🐀 Coward with hands and wits (v.0284: not beasts,
     animals and other door-bashers by nature, which charge) that knows crawlers are lying in wait
     within 15 ft on the other side won't bash; it hangs back at least 15 ft from the door on its own side and waits for them to
     open it. 🪓 Brutes, 🧟 Mindless Mobs and 👑 Bosses bash anyway.
   • Bashing is loud: every attempt, burst or not, is heard by unaware Mobs within 60 ft (around walls, through doors at half),
     and they join the fight. */
const DOOR_CUNNING = ['hunter', 'skirmisher', 'guard', 'coward'], AMBUSH_FT = 15, BASH_NOISE_FT = 60;
const doorSide = (w, p) => Math.sign((w[2] - w[0]) * (p.y - w[1]) - (w[3] - w[1]) * (p.x - w[0])); // which side of the door line a point is on
const tokMid = t => ({ x: t.x + (t.size || 1) / 2, y: t.y + (t.size || 1) / 2 });
function doorAmbushers(m, w) { // crawlers waiting on the far side, close to the door
  const mine = doorSide(w, tokMid(m)), spot = doorSpot(w);
  return state.tokens.filter(c => c.kind === 'crawler' && !c.dead && c.dying == null && inScene(c) && doorSide(w, tokMid(c)) === -mine && distFt(spot, c) <= AMBUSH_FT);
}
function doorFarCell(m, w) { // the doorway square on the other side from m
  const mm = tokMid(m); return doorCells(w).map(k => k.split(',').map(Number)).sort((a, b) => Math.hypot(b[0] + .5 - mm.x, b[1] + .5 - mm.y) - Math.hypot(a[0] + .5 - mm.x, a[1] + .5 - mm.y))[0];
}
aiPlanOne = (orig => function (m, reserved) {
  const plan = orig.apply(this, arguments);
  if (!plan || !plan.bashDoor || !DOOR_CUNNING.includes(aiPersona(m))) return plan;
  if (doorGuess(m) === 'bash') return plan; // v.0284 (GM note): beasts and animals don't read an ambush: a spotted peek gets them charging the door
  const w = doorByKey(plan.bashDoor); if (!w) return plan;
  const amb = doorAmbushers(m, w); if (!amb.length) return plan;
  // hang back: the nearest square on its own side at least 15 ft from the door (or stay, if it's already there)
  const spot = doorSpot(w), mine = doorSide(w, tokMid(m)), ok = s => doorSide(w, tokMid({ ...m, x: s.x, y: s.y })) === mine && distFt(spot, { ...m, x: s.x, y: s.y }) >= AMBUSH_FT;
  let to = ok({ x: m.x, y: m.y }) ? { x: m.x, y: m.y, cost: 0 } : null;
  if (!to) for (const s of aiField(m, aiMove(m)).filter(s => s.cost === 0 || !aiTaken(m, s.x, s.y, reserved))) if (ok(s) && (!to || s.cost < to.cost)) to = s;
  if (!to) return plan; // nowhere to wait: it bashes after all
  return { moveTo: to.cost ? { x: to.x, y: to.y } : { x: m.x, y: m.y }, cost: to.cost, atkIdx: -1, focusId: plan.focusId,
    why: `${AI_PERSONAS[aiPersona(m)]} · waits back from the door: ${amb.length > 1 ? 'crawlers are' : amb[0].name + ' is'} lying in wait` };
})(aiPlanOne);
mobBashNow = (orig => function (d) {
  const m = tok(d.mobId), w = d.bashDoor && doorByKey(d.bashDoor), tried = m && !m.dead && w && w[4] === 'door' && !d.bashDone;
  const r = orig.apply(this, arguments); if (!tried) return r;
  // loud: unaware Mobs that hear it join the fight
  try { const f = soundField(doorSoundOrigins(w), BASH_NOISE_FT), heard = state.tokens.filter(o => o.kind === 'mob' && o !== m && !o.dead && inScene(o) && o.unaware && soundHears(f, o));
    if (heard.length && state.combat.active) { heard.forEach(o => { delete o.unaware; delete o.engFresh; }); log(`👂 The pounding on the door brings ${heard.map(o => o.name).join(', ')} into the fight.`); } } catch (e) { console.warn('bash noise', e); }
  // through: it bursts in and steps into the doorway
  if (w[4] === 'open' && !m.dead && num(m.size, 1) <= 1) {
    const [fx, fy] = doorFarCell(m, w), k = CK(fx, fy);
    const taken = state.tokens.some(o => o !== m && !o.dead && inScene(o) && tokenCells(o).includes(k));
    if (!taken) { m.x = fx; m.y = fy; log(`🚪 ${m.name} bursts through into the doorway.`); }
  }
  return r;
})(mobBashNow);
/* ---------- v.0277 (GM request): 🌫 Debris cloud — breaking a door in pays off for whoever takes the initiative ----------
   Whoever bursts a door open (a Mob bashing it, or a crawler's 💥 Break through) is wrapped in a cloud of splinters and dust:
   • a Mob: crawler Attacks on it have Disadvantage for the rest of that round (the Act step right after its bash);
   • a crawler: Mob Attacks on them have Disadvantage until the Mobs have had their turn (through the next round's Resolve),
     and an Attack with Disadvantage gives a free Evade (no Action), as the book has it.
   It shows as a 🌫 Debris Cloud Buff on the token. */
function debrisGive(t) {
  const c = state.combat; if (!t || !c.active) return;
  t.debris = { until: c.round + (t.kind === 'crawler' ? 1 : 0), step: t.kind === 'crawler' ? 2 : 4 };
  t.buffs = (t.buffs || []).filter(b => !b.debris); t.buffs.push({ name: 'Debris Cloud', debris: true, rounds: t.kind === 'crawler' ? 2 : 1 });
  log(`🌫 ${t.name} comes through in a cloud of splinters and dust: Attacks on ${t.kind === 'crawler' ? 'them' : 'it'} have Disadvantage ${t.kind === 'crawler' ? 'until the Mobs have had their turn' : 'this round'}.`);
  floatText(t, '🌫 Debris cloud', '#d6d3d1');
}
const debrisOn = t => { const c = state.combat, d = t && t.debris; return !!(c.active && d && (c.round < d.until || (c.round === d.until && c.step <= d.step))); };
function debrisSweep() { for (const t of state.tokens) if (t.debris && !debrisOn(t)) { delete t.debris; t.buffs = (t.buffs || []).filter(b => !b.debris); } }
nextStep = (orig => function () { const r = orig.apply(this, arguments); debrisSweep(); return r; })(nextStep);
act = (orig => function (name) { if (name === 'endCombat') state.tokens.forEach(t => { delete t.debris; if (t.buffs) t.buffs = t.buffs.filter(b => !b.debris); }); return orig.apply(this, arguments); })(act);
doorBash = (orig => function (m, w) { const r = orig.apply(this, arguments); if (r && r.ok && m && m.kind === 'mob') debrisGive(m); return r; })(doorBash);
doorAct = (orig => function (c, w, how) {
  const was = w && w[4], r = orig.apply(this, arguments);
  if (how === 'breach' && was === 'door' && w[4] === 'open' && c && c.kind === 'crawler') debrisGive(c);
  return r;
})(doorAct);
// crawler Attacks on a Mob in the cloud: Disadvantage
startRoll = (orig => function (opts) {
  const t = opts && opts.kind === 'attack' && opts.ctx && tok(opts.ctx.targetId);
  if (t && debrisOn(t)) opts = { ...opts, modes: [...(opts.modes || []), 'dis'], modText: [opts.modText, `🌫 ${t.name} is in a debris cloud: Disadvantage`].filter(Boolean).join(' · ') };
  return orig.call(this, opts);
})(startRoll);
// Mob Attacks on a crawler in the cloud: Disadvantage, so the crawler's Evade against them is free
evadeAll = (orig => function (c) {
  if (!debrisOn(c)) return orig.apply(this, arguments);
  const mobs = [...new Set(incomingFor(c).map(x => tok(x.d.mobId)).filter(Boolean))], was = mobs.map(m => m.edge);
  mobs.forEach(m => { m.edge = 'dis'; });
  try { return orig.apply(this, arguments); } finally { mobs.forEach((m, i) => { if (was[i] === undefined) delete m.edge; else m.edge = was[i]; }); }
})(evadeAll);

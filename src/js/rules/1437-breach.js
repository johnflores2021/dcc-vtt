/* ---------- v.0231 (GM request): 💥 Break through a door, and what a door bursting in does to whoever is behind it ----------
   Crawler door action 💥 Break through (1 Action in Step 4; free out of a fight): d20 + Str Mod against 10 + Floor
   (15 + Floor if it's barricaded or locked; core rulebook: forcing a stuck door is Str, Difficulty 10 + Floor Number).
   Same dice card and burst animation as a Mob bashing. A natural 1: the crawler bounces off and is Staggered.
   When a door bursts open, by a crawler breaking through or a Mob bashing it (table ruling, both sides alike):
     • whoever is right behind it (the square on the far side) Evades: d20 + Dex Mod against the basher's total. Fail: the
       slab hits them for 1d6 + the basher's Str Mod bludgeoning and they're knocked down (Take Down). A crawler holding the
       door shut doesn't get to Evade;
     • the rest of the other side within 10 ft of the doorway who can see it are Staggered (caught off guard);
     • unaware Mobs caught by it join the fight. A crawler breaking in is loud: unaware Mobs that hear it (60 ft, the sound
       goes around walls and through doors at half) join too. */
DOOR_ACTS.breach = '💥 Break through'; DOOR_ACT_TIPS.breach = 'Str Check (10 + Floor, 15 if barricaded or locked): the door bursts in. Whoever is behind it may be hit and knocked down; the rest within 10 ft are Staggered. Loud.';
const BREACH_ROOM_FT = 10, BREACH_NOISE_FT = 60;
doorActsFor = (orig => function (c, w) { const L = orig.apply(this, arguments); if (w[4] === 'door' && !L.includes('breach')) L.splice(Math.max(0, L.indexOf('peek') + 1), 0, 'breach'); return L; })(doorActsFor);
const isFoe = (a, b) => b && a && b !== a && !b.dead && inScene(b) && (a.kind === 'crawler' ? b.kind === 'mob' : b.kind === 'crawler');
function breachImpact(by, w, total, holder) { // the door just burst open toward the far side from `by`
  const cells = doorCells(w).map(k => k.split(',').map(Number)), bx = by.x + (by.size || 1) / 2, byy = by.y + (by.size || 1) / 2;
  const far = cells.sort((a, b) => Math.hypot(b[0] + .5 - bx, b[1] + .5 - byy) - Math.hypot(a[0] + .5 - bx, a[1] + .5 - byy))[0];
  const farK = CK(far[0], far[1]), spot = doorSpot(w), strM = statMod(st(by, 'str')), lines = [];
  const behind = state.tokens.filter(t => isFoe(by, t) && tokenCells(t).includes(farK));
  for (const t of behind) {
    const isHolder = holder && holder.id === t.id; let hit = true, txt = '';
    if (!isHolder) { const r = throwD20(stunMode(t, 'normal')), mod = statMod(st(t, 'dex')) + (t.kind === 'crawler' ? gearMod(t, 'evade') : 0), tot = r.kept + mod;
      hit = r.kept === 1 || (r.kept !== 20 && tot < total); txt = ` (Evade ${tot} vs ${total})`; }
    else txt = ' (holding it, no Evade)';
    if (hit) { const d = rollExpr(`1d6${strM ? (strM > 0 ? '+' : '') + strM : ''}`), amt = Math.max(0, d ? d.total : 1);
      lines.push(`🚪💥 The door slams into ${t.name}${txt}: ${amt} bludgeoning, knocked down.`);
      log(applyDamage(t, amt, { type: 'Bludgeoning' })); log(addDebuff(t, 'Take Down')); floatText(t, '💥 Slammed!', '#f87171'); }
    else { lines.push(`${t.name} dodges the door${txt}.`); floatText(t, 'Dodged', '#9ca3af'); }
    if (t.unaware) delete t.unaware;
  }
  const room = state.tokens.filter(t => isFoe(by, t) && !behind.includes(t) && distFt(spot, t) <= BREACH_ROOM_FT && losOK(t, spot));
  for (const t of room) { log(addDebuff(t, 'Staggered')); floatText(t, '😵 Staggered', '#fbbf24'); if (t.unaware) delete t.unaware; }
  if (room.length) lines.push(`Caught off guard (Staggered): ${room.map(t => t.name).join(', ')}.`);
  lines.forEach(l => log(l));
  return { behind, room };
}
// a Mob bashing a door open hits whoever's behind it too
doorBash = (orig => function (m, w) {
  const holder = doorHold(w), r = orig.apply(this, arguments);
  if (r.ok && m && m.kind === 'mob') try { breachImpact(m, w, r.tot, holder); } catch (e) { console.warn('breach', e); }
  return r;
})(doorBash);
// the crawler's 💥 Break through
doorAct = (orig => function (c, w, how) {
  if (how !== 'breach') return orig.apply(this, arguments);
  const fight = doorFight(), name = c.name;
  if (!doorReach(c, w)) return `${name} has to stand next to the door.`;
  if (c.dead || c.dying != null) return `${name} can't do that right now.`;
  if (state.combat.active && debuffBlock(c, 'other')) return debuffBlock(c, 'other');
  if (w[4] !== 'door') return 'The door is already open.';
  if (fight && state.combat.step !== 3) return 'In combat, door actions happen in Step 4 (Act).';
  if (fight && num(c.actions) < 1) return `${name} has no Actions left. That takes 1 Action.`;
  pushUndo(JSON.stringify(state)); if (fight) c.actions--;
  const i = dInfo(w), holder = doorHold(w), dc = (i.locked ? 15 : 10) + (i.barricade ? barBonus(i.barricade) : 0) + F(), mod = statMod(st(c, 'str'));
  const r = throwD20(stunMode(c, 'normal')), tot = r.kept + mod; let ok = r.kept !== 1 && (r.kept === 20 || tot >= dc), hold = null;
  if (ok && holder && holder.id !== c.id) { const hr = throwD20('normal'), hm = statMod(st(holder, 'str')), ht = hr.kept + hm; hold = { name: holder.name, nat: hr.kept, mod: hm, tot: ht }; if (tot <= ht) ok = false; }
  const mid = doorMid(w); if (inScene(c)) { c.bumpAt = Date.now(); c.bumpTo = { x: mid.x, y: mid.y }; }
  (state.bashq = (state.bashq || []).filter(e => Date.now() - e.t < 8000)).push({ id: uid(), t: Date.now(), name, nat: r.kept, mod, tot, dc, why: i.barricade ? 'barricaded' : i.locked ? 'locked' : '', hold, ok, door: [w[0], w[1], w[2], w[3]] });
  log(`💥 ${name} tries to break through the door${fight ? ' (1 Action)' : ''}: d20 ${r.kept} ${mod >= 0 ? '+' : '−'} ${Math.abs(mod)} Str = ${tot} vs ${dc}${hold ? `; ${hold.name} holds with ${hold.tot}` : ''} → ${ok ? 'it bursts open!' : 'it holds.'}`);
  if (ok) {
    w[4] = 'open'; delete i.barricade; delete i.held; delete i.locked;
    breachImpact(c, w, tot, null);
    // loud: unaware Mobs that hear it join
    try { const f = soundField(doorSoundOrigins(w), BREACH_NOISE_FT), heard = state.tokens.filter(m => m.kind === 'mob' && !m.dead && inScene(m) && m.unaware && soundHears(f, m));
      if (heard.length && state.combat.active) { heard.forEach(m => { delete m.unaware; delete m.engFresh; m.aiGrudge = c.id; }); log(`👂 The crash brings ${heard.map(m => m.name).join(', ')} into the fight.`); } } catch (e) {}
    deckNote(c, '💥 The door bursts open!');
  } else {
    if (r.kept === 1) { log(addDebuff(c, 'Staggered')); floatText(c, '😵 Bounced off', '#f87171'); deckNote(c, '💥 You bounce off the door and stagger back.'); }
    else deckNote(c, '💥 The door holds.');
  }
  return '';
})(doorAct);

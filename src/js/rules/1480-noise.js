/* ---------- v.0296 (house rule, GM request): fights make noise ----------
   Not in the book: a light rule so a loud fight can pull in the room next door. It uses the same sound spreading as ✊ Knock
   (around walls, halved through closed doors and windows, stopped by 🧱 thick doors). Two levels:
   • 🔊 Loud, 120 ft: gunshots, explosive/boom attacks and Spells. (v.0431: a door giving way is loud but only 30 ft; each
     blow on a door is ordinary noise.)
     An unaware Mob that hears it joins the fight and goes after whoever made the noise (like being spotted).
   • 🔉 Noise, 40 ft: ordinary fighting — any other attack (crawler or Mob), a trap going off.
     An unaware Mob that hears it investigates: in the next Declare it moves (one Move + Step) toward where it thinks the
     sound came from — exact if it could see the spot, otherwise off by a square or two — and stays unaware until it actually
     sees someone. It gives up after 2 rounds or once it gets there.
   Walking, talking and opening doors normally make no noise. Every Mob that hears something is noted in the log.
   ⚙️ Toggles → 🔊 Noise wakes Mobs turns it off. You can still bring any Mob in (or leave it out) by hand. */
const noiseOn = () => !state.noiseOff;
const LOUD_RX = /gun|pistol|rifle|shotgun|flintlock|musket|revolver|firearm|blunderbuss|cannon|explo|boom|bomb|grenade|dynamite|thunder|fireball|blast/i;
const NOISE_FT = { loud: 120, noise: 40, crash: 30 }; // v.0431: crash = a door giving way: loud, but only 30 ft (GM: a broken door was pulling in the whole map)
function makeNoise(level, at, by, what) { // at: {x, y, size?}; by: the token that made it (or null)
  if (IS_PLAYER || !noiseOn() || state.mode !== 'combat' || !at || at.x == null) return [];
  if (typeof checksPaused === 'function' && checksPaused()) return [];
  const s = Math.max(1, num(at.size, 1)), origins = [];
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) origins.push({ x: Math.round(at.x) + i, y: Math.round(at.y) + j });
  const field = soundField(origins, NOISE_FT[level] || 40); if (level === 'crash') level = 'loud'; // carries 30 ft, then acts like loud
  const heard = state.tokens.filter(m => m.kind === 'mob' && !m.dead && !m.hidden && inScene(m) && m.x != null && m !== by
    && (!state.combat.active || m.unaware) && soundHears(field, m));
  if (!heard.length) return [];
  const src = { x: Math.round(at.x), y: Math.round(at.y) }, label = what || (level === 'loud' ? 'a loud noise' : 'fighting');
  if (level === 'loud') {
    if (state.combat.active) {
      heard.forEach(m => { delete m.unaware; delete m.engFresh; delete m.investigate; if (by && by.kind === 'crawler') m.aiGrudge = by.id; });
      log(`🔊 ${heard.map(m => m.name).join(', ')} ${heard.length === 1 ? 'hears' : 'hear'} ${label} and ${heard.length === 1 ? 'comes' : 'come'} running.`);
      toast(`🔊 ${heard[0].name}${heard.length > 1 ? ` and ${heard.length - 1} more` : ''} heard ${label}.`);
    } else if (by && by.kind === 'crawler') {
      const id = by.id; setTimeout(() => { if (state.combat.active) return; const c = tok(id); if (!c) return;
        mutate(() => { noticedFight(c, heard.map(m => tok(m.id)).filter(Boolean), `${heard[0].name}${heard.length > 1 ? ' and others' : ''} heard ${label}`); celebrate('🔊 HEARD!', [`${heard[0].name} heard ${label}`, 'Round 1 · Mobs act first'], '#ef4444'); }); }, 0);
    }
    return heard;
  }
  if (!state.combat.active) return heard; // a fight needs to be on for Mobs to go looking
  for (const m of heard) {
    const sees = losOK(m, { x: src.x, y: src.y, size: 1 }), j = sees ? 0 : 2;
    const { cols, rows } = gridDims(), r = () => Math.round((Math.random() * 2 - 1) * j);
    m.investigate = { x: clamp(src.x + r(), 0, cols - 1), y: clamp(src.y + r(), 0, rows - 1), round: state.combat.round, why: label };
  }
  log(`🔉 ${heard.map(m => m.name).join(', ')} ${heard.length === 1 ? 'hears' : 'hear'} ${label} and ${heard.length === 1 ? 'goes' : 'go'} to look.`);
  return heard;
}
const noiseLevelOf = a => LOUD_RX.test(`${(a && a.name) || ''} ${(a && a.skill) || ''} ${(a && a.type) || ''} ${(a && a.notes) || ''}`) ? 'loud' : 'noise';
// crawler attacks: the noise goes off when the roll is revealed
revealRoll = (orig => function () {
  const r = state.roll, res = orig.apply(this, arguments);
  try {
    if (res !== false && r && r.revealed && r.kind === 'attack' && !r.noised) {
      r.noised = 1; const c = tok(r.crawlerId), a = r.ctx && r.ctx.attack;
      if (c) makeNoise(noiseLevelOf(a), c, c, noiseLevelOf(a) === 'loud' ? `${c.name}'s ${(a && a.name) || 'shot'}` : 'fighting');
    }
  } catch (e) { console.warn('noise', e); }
  return res;
})(revealRoll);
// Mob attacks: when they resolve
resolveDecl = (orig => function (d) {
  const res = orig.apply(this, arguments);
  try { const m = d && tok(d.mobId), a = m && (m.attacks || [])[d.atkIdx]; if (res !== false && m && a) makeNoise(noiseLevelOf(a), m, m, noiseLevelOf(a) === 'loud' ? `${m.name}'s ${a.name}` : 'fighting'); } catch (e) { console.warn('noise', e); }
  return res;
})(resolveDecl);
// doors being bashed (Mobs) or broken through (crawlers): loud
doorBash = (orig => function (m, w) {
  const r = orig.apply(this, arguments);
  try { const [x, y] = doorCells(w)[0].split(',').map(Number); makeNoise(r && r.ok ? 'crash' : 'noise', { x, y }, m, r && r.ok ? 'a door crashing in' : 'a door being battered'); } catch (e) {} // v.0431: each blow is ordinary noise (40 ft, Mobs investigate); the crash is loud but 30 ft
  return r;
})(doorBash);
doorAct = (orig => function (c, w, how) {
  const r = orig.apply(this, arguments);
  try { if (how === 'breach' && !r) { const [x, y] = doorCells(w)[0].split(',').map(Number), gave = w[4] === 'open'; makeNoise(gave ? 'crash' : 'noise', { x, y }, c, gave ? `${c.name} crashing through a door` : `${c.name} battering a door`); } } catch (e) {} // v.0431
  return r;
})(doorAct);
trapSpring = (orig => function (o, who) { const r = orig.apply(this, arguments); try { makeNoise('noise', o, who, `${o.name} going off`); } catch (e) {} return r; })(trapSpring);

// investigating Mobs: in Declare, a Move (+ Step) toward the spot; they stay unaware until they see someone
function noiseInvestigatePlans() {
  if (IS_PLAYER || !noiseOn() || !aiOn()) return;
  const c = state.combat; if (!c.active || c.setup || c.round < 1 || c.step !== 0) return;
  for (const m of state.tokens) {
    const v = m.investigate; if (!v || m.kind !== 'mob' || m.dead || !inScene(m)) continue;
    if (!m.unaware || c.round - v.round > 2 || (Math.abs(m.x - v.x) <= 1 && Math.abs(m.y - v.y) <= 1)) { delete m.investigate; continue; }
    if (declsOf(m.id).some(d => !d.resolved)) continue;
    const budget = aiMove(m) ? aiMove(m) + mobLegs(m).stp : 0; if (!budget) continue;
    const spots = aiField(m, budget).filter(s => s.cost > 0 && !aiTaken(m, s.x, s.y, []));
    const to = spots.sort((a, b) => (Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y)) || a.cost - b.cost)[0];
    if (!to) continue;
    newDecl(m.id); const d = state.decls[state.decls.length - 1];
    d.moveTo = { x: to.x, y: to.y }; d.moveFt = to.cost; d.ai = 1; d.aiWhy = `🔉 investigating ${v.why}`; d.investigate = 1;
  }
}
mobAiPlanAll = (orig => function () { const r = orig.apply(this, arguments); try { noiseInvestigatePlans(); } catch (e) { console.warn('investigate', e); } return r; })(mobAiPlanAll);
cleanUp = (orig => function () { const r = orig.apply(this, arguments); try { if (!state.combat.active) state.tokens.forEach(t => { delete t.investigate; }); } catch (e) {} return r; })(cleanUp);
// the GM's toggle
act = (orig => function (name, id, el) {
  if (name === 'noiseToggle') { mutate(() => { state.noiseOff = !state.noiseOff; }); toast(noiseOn() ? '🔊 Noise on: loud fights pull in Mobs that hear them (house rule).' : '🔇 Noise off: Mobs only react to what they see.'); return; }
  return orig.apply(this, arguments);
})(act);
// what the GM sees on an investigating Mob
statusBadge = (orig => function (t) { const s = orig(t); return !IS_PLAYER && t && t.investigate && t.unaware ? s + '<span class="stBadge" title="Investigating a noise">🔉</span>' : s; })(statusBadge);

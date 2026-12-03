/* ---------- v.0114: engagement — a combat map is an area where several fights can happen ----------
   (table ruling, building on Stealth p. 199, Surprise p. 80 / 271, Unseen Attackers p. 84)
   • When combat starts, only the Mobs that can see a crawler join the fight, plus every Mob that can see one of them (and so on).
     Everyone else is 💤 unaware: they sit this fight out. Only the GM sees who is unaware.
   • At the start of each round an unaware Mob that can see a crawler (who isn't sneaking) joins, with its group.
   • An unaware Mob that is attacked or hurt joins, with its group. If the GM declares for an unaware Mob, it joins too (GM call).
   • During combat a crawler out of sight of every Mob can Sneak (1 Action) against the unaware Mobs' Surprise.
     Success: unnoticed; their first Attack on an unaware Mob has Advantage (unseen attacker), then that group joins.
     Failure: the nearest unaware group notices them and joins.
   • "Combat can end" only counts the Mobs in the fight. */
const isUnaware = m => !!(m && m.kind === 'mob' && m.unaware && state.combat.active);
const liveMobs = () => state.tokens.filter(m => m.kind === 'mob' && !m.dead && inScene(m));
function engageGroup(seed, quiet) { // seed: a Mob or a list of Mobs; joins them and every Mob that can see one of them
  const list = (Array.isArray(seed) ? seed : [seed]).filter(Boolean), q = [...list], joined = [];
  const mobs = liveMobs();
  while (q.length) {
    const m = q.shift();
    if (m.unaware) { delete m.unaware; joined.push(m); }
    for (const o of mobs) if (o.unaware && !q.includes(o) && losOK(o, m)) q.push(o);
  }
  if (joined.length && !quiet && !IS_PLAYER) toast(`💢 ${joined[0].name}${joined.length > 1 ? ` and ${joined.length - 1} more` : ''} join${joined.length === 1 ? 's' : ''} the fight.`);
  return joined;
}
function engageScan(fresh) {
  if (!state.combat.active) return;
  const mobs = liveMobs(), crew = state.tokens.filter(t => t.kind === 'crawler' && !t.dead && inScene(t) && !t.sneak);
  if (fresh) mobs.forEach(m => { m.unaware = true; m.engSeen = 1; delete m.engFresh; });
  const seeing = mobs.filter(m => m.unaware && crew.some(c => losOK(m, c)));
  engageGroup(seeing, fresh);
  if (fresh && mobs.length && mobs.every(m => m.unaware)) mobs.forEach(m => delete m.unaware); // nobody can see anybody: the GM started this fight on purpose
  // a sneaking crawler an engaged Mob can see is found out
  for (const c of state.tokens) if (c.kind === 'crawler' && c.sneak && mobs.some(m => !m.unaware && losOK(m, c))) { delete c.sneak; log(`👀 ${c.name} is spotted.`); }
}
startCombat = (orig => function () { const r = orig.apply(this, arguments); engageScan(true); return r; })(startCombat);
nextStep = (orig => function () { const was = state.combat.round, r = orig.apply(this, arguments); if (state.combat.active && state.combat.round !== was && state.combat.step === 0) engageScan(false); return r; })(nextStep);
declareAttack = (orig => function (m) { if (isUnaware(m)) engageGroup(m); return orig.apply(this, arguments); })(declareAttack);
declForMove = (orig => function (m) { if (isUnaware(m)) engageGroup(m); return orig.apply(this, arguments); })(declForMove);
applyDamage = (orig => function (t) { const r = orig.apply(this, arguments); if (isUnaware(t)) engageGroup(t); return r; })(applyDamage);
tidy = (orig => function () {
  const r = orig.apply(this, arguments), c = state.combat;
  if (!c.active && !c.paused) { for (const t of state.tokens) { delete t.unaware; delete t.engSeen; delete t.engFresh; } return r; }
  if (!c.active || IS_PLAYER) return r;
  // v.0118 (bug note): a Mob put on the map mid-fight starts unaware unless a crawler can see where it is.
  // Until the round moves on, moving it re-checks (so you can spawn it and drag it into the next room).
  const crew = state.tokens.filter(t => t.kind === 'crawler' && !t.dead && inScene(t) && !t.sneak);
  for (const m of liveMobs()) {
    if (!m.engSeen) { m.engSeen = 1; m.engFresh = c.round; }
    if (m.engFresh === c.round && !state.decls.some(d => d.mobId === m.id)) { if (crew.some(x => losOK(m, x))) delete m.unaware; else m.unaware = true; }
    else if (m.engFresh != null && m.engFresh !== c.round) delete m.engFresh;
  }
  return r;
})(tidy);

// the unseen attacker: a sneaking crawler striking an unaware Mob has Advantage (p. 84)
envMods = (orig => function (c, b) {
  const e = orig.apply(this, arguments);
  if (c && c.kind === 'crawler' && c.sneak && isUnaware(b)) { e.modes.push('adv'); e.notes.push('unseen attacker (unnoticed)'); }
  return e;
})(envMods);
act = (orig => function (name, id, el) {
  if (name === 'engageMob' || name === 'unawareMob') { const m = tok(id); if (!m) return; return mutate(() => { if (name === 'engageMob') { engageGroup(m); log(`💢 The GM brings ${m.name} into the fight.`); } else m.unaware = true; }); }
  if ((name === 'inspAttack' || name === 'rollAttack' || name === 'rollUntrained') && state.combat.active) {
    const c = tok(name === 'inspAttack' ? id : (id || state.sel.attacker)), tg = tok((el && el.dataset && el.dataset.tgt) || state.sel.target);
    const r = orig.apply(this, arguments);
    if (state.roll && state.roll.kind === 'attack' && c && tg && state.roll.crawlerId === c.id) {
      if (c.sneak) { delete c.sneak; log(`🥷 ${c.name} strikes from hiding!`); }
      if (isUnaware(tg)) engageGroup(tg);
      commit();
    }
    return r;
  }
  return orig.apply(this, arguments);
})(act);

// Stealth during combat: against the unaware Mobs
sneakWhy = (orig => function (t) {
  if (!state.combat.active) return orig(t);
  if (!t || t.kind !== 'crawler' || t.dead || t.dying != null) return 'They can\'t sneak right now.';
  if (t.sneak) return `${t.name} is already unnoticed.`;
  if (state.roll && !state.roll.revealed) return 'Finish the open roll first.';
  if (!liveMobs().some(m => m.unaware)) return 'There\'s nothing to sneak up on right now.';
  if (state.combat.step !== 3) return 'Sneaking is a Check: do it in Step 4 (Act).';
  if (num(t.actions) < 1) return `${t.name} has no Actions left.`;
  const seen = sneakSeenBy(t); if (seen.length) return `${t.name} has to be out of sight of every Mob to start (${seen.filter(m => !m.unaware).slice(0, 3).map(m => m.name).join(', ') || 'a Mob'} can see them).`;
  return '';
})(sneakWhy);
sneakDC = (orig => function () { if (!state.combat.active) return orig(); const ms = liveMobs().filter(m => m.unaware); return ms.length ? Math.max(...ms.map(surpriseOf)) : null; })(sneakDC);
sneakStart = (orig => function (t, force) {
  const inFight = state.combat.active, err = orig(t, force);
  if (!err && inFight && state.roll && state.roll.ctx && state.roll.ctx.sneak) { t.actions = Math.max(0, num(t.actions) - 1); state.roll.ctx.midFight = true; }
  return err;
})(sneakStart);
revealRoll = (orig => function () {
  const r = state.roll, res = orig();
  if (res === false || !r || !r.revealed || !r.ctx || !r.ctx.sneak || !r.ctx.midFight) return res;
  const t = tok(r.crawlerId); if (!t) return res;
  if (!SUCCESS_TIERS.includes(r.tier)) { // the nearest unaware group notices them
    const near = liveMobs().filter(m => m.unaware).sort((a, b) => distFt(t, a) - distFt(t, b))[0];
    if (near) { engageGroup(near); log(`👀 ${t.name} is noticed: more Mobs join the fight.`); }
  }
  return res;
})(revealRoll);
cleanUp = (orig => function () { // "all down" only counts the Mobs in the fight
  const hold = liveMobs().filter(m => m.unaware); hold.forEach(m => { m._wasHidden = m.hidden; m.hidden = true; });
  try { return orig.apply(this, arguments); } finally { hold.forEach(m => { m.hidden = m._wasHidden; delete m._wasHidden; }); }
})(cleanUp);

// what the GM sees
statusBadge = (orig => function (t) { const s = orig(t); return !s && !IS_PLAYER && isUnaware(t) ? '<span class="stBadge unaware" title="Unaware: not in this fight">💤</span>' : s; })(statusBadge);
inspTiles = (orig => function (t) {
  const h = orig(t); if (!t || t.kind !== 'mob' || !state.combat.active || t.dead) return h;
  const row = isUnaware(t)
    ? `<div class="row small engRow"><span class="grow">💤 <b>Unaware</b> <span class="muted">sits this fight out until it sees a crawler, gets hit, or you declare for it</span></span><button class="sm warn" data-act="engageMob" data-id="${t.id}">💢 Join the fight</button></div>`
    : `<div class="row small engRow"><span class="grow">💢 <b>In the fight</b></span><button class="sm" data-act="unawareMob" data-id="${t.id}" title="Take it out of this fight (it hasn't noticed anything)">💤 Unaware</button></div>`;
  return row + h;
})(inspTiles);
sneakGMHTML = (orig => function () {
  if (!state.combat.active) return orig();
  const un = liveMobs().filter(m => m.unaware); if (!un.length) return '';
  const crew = state.tokens.filter(t => t.kind === 'crawler' && !t.dead && t.dying == null && inScene(t));
  return `<div class="sec"><h3>🥷 Sneak on the unaware Mobs</h3><div class="muted small" style="margin-bottom:6px">${un.length} Mob${un.length === 1 ? ' is' : 's are'} 💤 unaware (DC ${sneakDC()}). 1 Action in Step 4. Unnoticed crawlers attack them with Advantage.</div>
    ${crew.map(t => { const why = sneakWhy(t); return `<div class="row small"><span class="grow"><b>${esc(t.name)}</b> ${t.sneak ? '<span class="ok">🥷 unnoticed</span>' : why ? `<span class="muted">${esc(why)}</span>` : ''}</span>${t.sneak ? `<button class="sm" data-act="sneakEnd" data-id="${t.id}">Reveal</button>` : `<button class="sm ${why ? '' : 'pri'}" data-act="sneak" data-id="${t.id}" ${why ? 'disabled' : ''}>Sneak</button>`}</div>`; }).join('')}</div>`;
})(sneakGMHTML);
sneakDeckHTML = (orig => function (t) {
  if (!state.combat.active) return orig(t);
  if (!t || t.kind !== 'crawler' || t.dead) return '';
  const r = rankOf(t, 'Stealth');
  if (t.sneak) return `<div class="rxBox"><div class="rxH"><b>🥷 Unnoticed</b><span class="muted small">Stay out of sight. Your first Attack on a Mob that hasn't noticed the party has Advantage.</span></div></div>`;
  if (state.combat.step !== 3 || sneakSeenBy(t).length) return '';
  return `<div class="rxBox"><div class="rxH"><b>🥷 Sneak</b><span class="muted small">Stealth${r ? ` R${r}` : ' (untrained)'} · 1 Action · you're out of sight of every Mob. Sneak up on Mobs that haven't noticed the party.</span></div><div class="row"><span class="grow"></span><button class="sm pri" data-dksneak="1" ${num(t.actions) < 1 ? 'disabled' : ''}>Sneak</button></div></div>`;
})(sneakDeckHTML);

/* ---------- v.0293 (GM ruling): sneaking is a mode, like in a video game ----------
   (v.0294: starting in sight of a Mob is a real attempt, see sneakStart below.)
   Starting to sneak has no roll and no "out of sight of every Mob" requirement: the crawler just is 🥷 sneaking (free, in or
   out of a fight). The check happens when a Mob gets a look at them: every Mob that gets line of sight on a sneaking crawler
   (and could see them: within 120 ft, not in darkness unless it sees in the dark) rolls against their Stealth — the crawler's
   Stealth Check (d20 + Dex Mod + Rank; untrained = Disadvantage unless a party member has Stealth Rank 10+) against that
   Mob's Surprise. Two chances per Mob, the same as crawlers spotting a hidden Mob: when it first sees them, and once more
   within 10 ft. That holds whether the crawler walks into view, starts sneaking in plain sight, or the Mob (or a door, or a
   light) is what moved. Every roll goes to 🙈 Hidden rolls (Stealth).
   A failure: spotted. Out of a fight the fight starts, Mobs first; in a fight that Mob joins. A crawler who was
   walking stops where they were noticed. In a fight, a Mob that's already fighting the party sees right through it (no roll).
   Still the same: a sneaking crawler's first Attack on an unaware Mob is a surprise (Advantage), and starting combat while
   anyone is sneaking gives them the surprise round (Stealth Rank 5+ for that Action to be an Attack). */
sneakWhy = function (t) {
  if (!t || t.kind !== 'crawler' || t.dead || t.dying != null) return 'They can\'t sneak right now.';
  if (t.sneak) return `${t.name} is already sneaking.`;
  if (!state.tokens.some(m => m.kind === 'mob' && !m.dead && inScene(m))) return 'There are no Mobs here to sneak past.';
  return '';
};
// v.0294 (GM ruling): trying to sneak while a Mob can see you is a real attempt: every Mob watching rolls right away (your
// Stealth vs its Surprise), it costs 1 Action in a fight (Step 4, Act), and a failure gets its own "SNEAK FAILED" banner.
// Out of sight of every Mob it's still free and rollless. Beating a Mob that's already fighting you shakes it off: it loses
// track of you for as long as you keep sneaking. Failing against an unaware Mob: spotted,
// as usual (out of a fight the fight starts, Mobs first; in a fight it joins).
sneakStart = function (t) {
  const why = sneakWhy(t); if (why) return why;
  const look = { ...t, sneak: false }, inFight = state.combat.active;
  /* v.0453 (GM ruling): in a fight, a Mob already fighting the party with a line to the crawler makes sneaking a roll even when it
     can't see them in the dark; it just doesn't watch as well (Advantage to the sneaker, which cancels the fight's Disadvantage). */
  const fighting = m => inFight && !m.unaware && distFt(m, look) <= MOB_SIGHT_FT && losOK(m, look);
  const watch = state.tokens.filter(m => m.kind === 'mob' && !m.dead && !m.hidden && !m.mindControl && inScene(m) && m.x != null && (mobSeesCrawler(m, look) || fighting(m)));
  const rk = rankOf(t, 'Stealth'), rkTxt = rk ? ` R${rk}` : ', untrained';
  if (!watch.length) {
    t.sneak = { rank: rk, vs: {} };
    log(`🥷 ${t.name} starts sneaking (Stealth${rkTxt}). Any Mob that gets a look at them rolls against it.`);
    return '';
  }
  if (inFight) {
    if (state.combat.step !== 3) return 'Sneaking in sight of a Mob is a Check: do it in Step 4 (Act).';
    if (num(t.actions) < 1) return `${t.name} has no Actions left.`;
    t.actions = num(t.actions) - 1;
  }
  // v.0294 (GM ruling): trying to sneak while Mobs in the fight are watching you is at Disadvantage
  const hot = inFight && watch.some(m => !m.unaware);
  const vs = {}, caught = [], shook = [];
  for (const m of watch) { const close = distFt(t, m) <= 10; vs[m.id] = close ? 'near' : 'far';
    if (stealthVs(t, m, `Trying to sneak in front of ${m.name}`, close, hot, mobSeesCrawler(m, look) ? '' : 'it can\u2019t see them in the dark')) { if (inFight && !m.unaware) shook.push(m); } else caught.push(m); }
  log(`🥷 ${t.name} tries to sneak in sight of ${watch.map(m => m.name).join(', ')} (Stealth${rkTxt}${inFight ? ', 1 Action' : ''}${hot ? ', Disadvantage: Mobs in the fight are watching' : ''}).`);
  if (!caught.length) {
    t.sneak = { rank: rk, vs, lost: shook.map(m => m.id) };
    log(`🥷 It works: ${t.name} slips out of sight${shook.length ? ` (${shook.map(m => m.name).join(', ')} lose${shook.length > 1 ? '' : 's'} track of them)` : ''}.`);
    return '';
  }
  const names = `${caught[0].name}${caught.length > 1 ? ` and ${caught.length - 1} more` : ''}`;
  log(`👀 ${t.name}'s sneak fails: ${names} saw it.`);
  const unaware = caught.filter(m => !inFight || m.unaware);
  if (unaware.length) sneakCaught(t, unaware);
  celebrate('🥷 SNEAK FAILED', [`${names} saw ${t.name} try to sneak`, unaware.length ? (inFight ? 'They join the fight' : 'Round 1 · Mobs act first') : 'They still have eyes on them'], '#ef4444');
  deckNote(t, `🥷 Sneak failed: ${caught[0].name} saw you.`);
  return '';
};
let sneakSweepBusy = false;
function sneakSweep() { // every sneaking crawler vs every Mob that can see them right now
  if (IS_PLAYER || sneakSweepBusy || state.mode !== 'combat') return;
  if (typeof checksPaused === 'function' && checksPaused()) return;
  for (const c of state.tokens) {
    if (c.kind !== 'crawler' || !c.sneak || c.dead || !inScene(c) || c.x == null) continue;
    const look = { ...c, sneak: false };
    if (state.combat.active) { // Mobs already fighting the party see through it
      const lost = c.sneak.lost || [];
      const eng = state.tokens.find(m => m.kind === 'mob' && !m.dead && !m.unaware && !m.hidden && inScene(m) && !lost.includes(m.id) && mobSeesCrawler(m, look));
      if (eng) { delete c.sneak; log(`👀 ${eng.name} sees ${c.name} sneaking.`); continue; }
    }
    const caught = walkSneakCheck(c, c); if (!caught.length) continue;
    delete c.sneak;
    const id = c.id;
    setTimeout(() => { const t = tok(id); if (!t) return; sneakSweepBusy = true; try { mutate(() => sneakCaught(t, caught.map(m => tok(m.id)).filter(Boolean))); } finally { sneakSweepBusy = false; } }, 0);
  }
}
function sneakCaught(t, caught) {
  if (!caught.length) return false;
  const names = `${caught[0].name}${caught.length > 1 ? ` and ${caught.length - 1} more` : ''}`;
  if (!state.combat.active) noticedFight(t, caught, `${names} notice${caught.length > 1 ? '' : 's'} ${t.name} sneaking`);
  else { // v.0295 (GM ruling): stealth is broken, so every Mob that can see them now sees them (no chain through the Mobs' own sight)
    const joined = [...new Set([...caught, ...sightOf(t)])]; joined.forEach(m => { delete m.unaware; delete m.engFresh; m.aiGrudge = m.aiGrudge || t.id; });
    log(`👀 ${names} notice${caught.length > 1 ? '' : 's'} ${t.name} sneaking and join${caught.length > 1 ? '' : 's'} the fight.`); }
  celebrate('👀 SPOTTED!', [`${names} spotted ${t.name}`, state.combat.round === 1 && state.combat.step === 0 ? 'Round 1 · Mobs act first' : 'They join the fight'], '#ef4444');
  deckNote(t, `👀 Spotted! ${caught[0].name} saw through your sneaking.`);
}
// v.0295 (GM ruling): once a crawler isn't sneaking, any unaware Mob that can see them sees them, the moment it can
// (a Mob walking into view, a door opening, a light coming on), not just at the next round. In a fight that Mob joins.
// Out of a fight, a door opening onto a Mob that can see a crawler starts the fight (crawler moves are handled by the walk).
const sightOf = c => state.tokens.filter(m => m.kind === 'mob' && !m.dead && !m.hidden && !m.mindControl && inScene(m) && m.x != null && (!state.combat.active || m.unaware) && mobSeesCrawler(m, { ...c, sneak: false }));
function openSightSweep() {
  if (IS_PLAYER || !state.combat.active || state.mode !== 'combat') return;
  if (typeof checksPaused === 'function' && checksPaused()) return;
  const crew = state.tokens.filter(c => c.kind === 'crawler' && !c.sneak && !c.dead && inScene(c) && c.x != null);
  const joined = new Set();
  for (const c of crew) for (const m of sightOf(c)) { if (!joined.has(m)) { joined.add(m); delete m.unaware; delete m.engFresh; m.aiGrudge = m.aiGrudge || c.id; } }
  if (joined.size) { const j = [...joined]; log(`👀 ${j.map(m => m.name).join(', ')} ${j.length === 1 ? 'sees' : 'see'} the crawlers and ${j.length === 1 ? 'joins' : 'join'} the fight.`); toast(`💢 ${j[0].name}${j.length > 1 ? ` and ${j.length - 1} more` : ''} join${j.length === 1 ? 's' : ''} the fight.`); }
}
doorFlip = (orig => function (w) {
  const r = orig.apply(this, arguments);
  try {
    if (!IS_PLAYER && !state.combat.active && state.mode === 'combat' && !(typeof checksPaused === 'function' && checksPaused())) setTimeout(() => {
      if (state.combat.active) return;
      for (const c of state.tokens.filter(c => c.kind === 'crawler' && !c.sneak && !c.dead && inScene(c) && c.x != null)) {
        const seers = sightOf(c); if (!seers.length) continue;
        mutate(() => { noticedFight(c, seers, `${seers[0].name}${seers.length > 1 ? ' and others' : ''} see${seers.length > 1 ? '' : 's'} ${c.name} through the doorway`);
          celebrate('👀 SPOTTED!', [`${seers[0].name} spotted ${c.name}`, 'Round 1 · Mobs act first'], '#ef4444'); });
        break;
      }
    }, 0);
  } catch (e) {}
  return r;
})(doorFlip);
tidy = (orig => function () { const r = orig.apply(this, arguments); try { openSightSweep(); } catch (e) { console.warn('open sight', e); } return r; })(tidy);
tidy = (orig => function () { const r = orig.apply(this, arguments); try { sneakSweep(); } catch (e) { console.warn('sneak sweep', e); } return r; })(tidy);
// the walk already handles a moving crawler's checks (and stops them); keep its rolls and these in one place
// players: start or stop sneaking from the deck
handleRequest = (orig => function (m) {
  if (m && m.kind === 'deckUnsneak') { const t = deckClaimOK(m); if (t && t.sneak) mutate(() => { delete t.sneak; log(`${t.name} stops sneaking.`); }); return; }
  return orig(m);
})(handleRequest);
if (IS_DECK) document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-dkunsneak]'); if (b) dkSend('deckUnsneak', {}); });
sneakDeckHTML = function (t) {
  if (!t || t.kind !== 'crawler' || t.dead) return '';
  const mobs = state.tokens.filter(m => m.kind === 'mob' && !m.dead && inScene(m));
  if (!mobs.length) return '';
  const r = rankOf(t, 'Stealth');
  return t.sneak
    ? `<div class="rxBox"><div class="rxH"><b>🥷 Sneaking</b><span class="muted small">Every Mob that gets a look at you checks your Stealth${r ? ` (R${r})` : ' (untrained)'} against its Surprise. Stay out of sight and out of the light.</span></div><div class="row"><span class="grow"></span><button class="sm" data-dkunsneak="1">Stop sneaking</button></div></div>`
    : `<div class="rxBox"><div class="rxH"><b>🥷 Sneak</b><span class="muted small">Stealth${r ? ` R${r}` : ' (untrained)'} · free out of sight; in sight of a Mob it's a roll${state.combat.active ? ' (1 Action, Disadvantage if Mobs in the fight are watching)' : ''}. Mobs that see you later get a chance to notice you.</span></div><div class="row"><span class="grow"></span><button class="sm pri" data-dksneak="1">Sneak</button></div></div>`;
};
sneakGMHTML = function () {
  const crew = state.tokens.filter(t => t.kind === 'crawler' && !t.dead && t.dying == null && inScene(t));
  if (!crew.length || !state.tokens.some(m => m.kind === 'mob' && !m.dead && inScene(m))) return '';
  return `<div class="sec"><h3>🥷 Sneaking</h3><div class="muted small" style="margin-bottom:6px">Free to start. Every Mob that gets a look at a sneaking crawler rolls: their Stealth vs its Surprise (logged in 🙈 Hidden rolls). Sneaking crawlers get the surprise when they attack first or you start combat.</div>
    ${crew.map(t => `<div class="row small"><span class="grow"><b>${esc(t.name)}</b> <span class="muted">Stealth ${rankOf(t, 'Stealth') ? 'R' + rankOf(t, 'Stealth') : 'untrained'}</span>${t.sneak ? ' <span class="ok">🥷 sneaking</span>' : ''}</span>
      ${t.sneak ? `<button class="sm" data-act="sneakEnd" data-id="${t.id}">Stop</button>` : `<button class="sm pri" data-act="sneak" data-id="${t.id}">Sneak</button>`}</div>`).join('')}</div>`;
};

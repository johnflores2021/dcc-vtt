/* ---------- v.0293 (GM ruling): sneaking is a mode, like in a video game ----------
   Starting to sneak has no roll and no "out of sight of every Mob" requirement: the crawler just is 🥷 sneaking (free, in or
   out of a fight). The check happens when a Mob gets a look at them: every Mob that gets line of sight on a sneaking crawler
   (and could see them: within 120 ft, not in darkness unless it sees in the dark) rolls against their Stealth — the crawler's
   Stealth Check (d20 + Dex Mod + Rank; untrained = Disadvantage unless a party member has Stealth Rank 10+) against that
   Mob's Surprise. Two chances per Mob, the same as crawlers spotting a hidden Mob: when it first sees them, and once more
   within 10 ft. That holds whether the crawler walks into view, starts sneaking in plain sight, or the Mob (or a door, or a
   light) is what moved. Every roll goes to 🙈 Hidden rolls (Stealth).
   A failure: spotted. Out of a fight the fight starts, Mobs first; in a fight that Mob joins and scrambles. A crawler who was
   walking stops where they were noticed. In a fight, a Mob that's already fighting the party sees right through it (no roll).
   Still the same: a sneaking crawler's first Attack on an unaware Mob is a surprise (Advantage), and starting combat while
   anyone is sneaking gives them the surprise round (Stealth Rank 5+ for that Action to be an Attack). */
sneakWhy = function (t) {
  if (!t || t.kind !== 'crawler' || t.dead || t.dying != null) return 'They can\'t sneak right now.';
  if (t.sneak) return `${t.name} is already sneaking.`;
  if (!state.tokens.some(m => m.kind === 'mob' && !m.dead && inScene(m))) return 'There are no Mobs here to sneak past.';
  return '';
};
sneakStart = function (t) {
  const why = sneakWhy(t); if (why) return why;
  t.sneak = { rank: rankOf(t, 'Stealth'), vs: {} };
  log(`🥷 ${t.name} starts sneaking (Stealth${rankOf(t, 'Stealth') ? ` R${rankOf(t, 'Stealth')}` : ', untrained'}). Any Mob that gets a look at them rolls against it.`);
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
      const eng = state.tokens.find(m => m.kind === 'mob' && !m.dead && !m.unaware && !m.hidden && inScene(m) && mobSeesCrawler(m, look));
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
  else { const joined = [...new Set([...caught, ...engageGroup(caught, true)])]; joined.forEach(m => { delete m.engFresh; m.aiGrudge = m.aiGrudge || t.id; });
    log(`👀 ${names} notice${caught.length > 1 ? '' : 's'} ${t.name} sneaking and join${caught.length > 1 ? '' : 's'} the fight.`); walkScramble(joined); }
  celebrate('👀 SPOTTED!', [`${names} spotted ${t.name}`, state.combat.round === 1 && state.combat.step === 0 ? 'Round 1 · Mobs act first' : 'They join the fight'], '#ef4444');
  deckNote(t, `👀 Spotted! ${caught[0].name} saw through your sneaking.`);
}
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
  if (!mobs.length || (state.combat.active && !mobs.some(m => m.unaware) && !t.sneak)) return '';
  const r = rankOf(t, 'Stealth');
  return t.sneak
    ? `<div class="rxBox"><div class="rxH"><b>🥷 Sneaking</b><span class="muted small">Every Mob that gets a look at you checks your Stealth${r ? ` (R${r})` : ' (untrained)'} against its Surprise. Stay out of sight and out of the light.</span></div><div class="row"><span class="grow"></span><button class="sm" data-dkunsneak="1">Stop sneaking</button></div></div>`
    : `<div class="rxBox"><div class="rxH"><b>🥷 Sneak</b><span class="muted small">Free · Stealth${r ? ` R${r}` : ' (untrained)'} · Mobs that see you get a chance to notice you.</span></div><div class="row"><span class="grow"></span><button class="sm pri" data-dksneak="1">Sneak</button></div></div>`;
};
sneakGMHTML = function () {
  const crew = state.tokens.filter(t => t.kind === 'crawler' && !t.dead && t.dying == null && inScene(t));
  if (!crew.length || !state.tokens.some(m => m.kind === 'mob' && !m.dead && inScene(m))) return '';
  return `<div class="sec"><h3>🥷 Sneaking</h3><div class="muted small" style="margin-bottom:6px">Free to start. Every Mob that gets a look at a sneaking crawler rolls: their Stealth vs its Surprise (logged in 🙈 Hidden rolls). Sneaking crawlers get the surprise when they attack first or you start combat.</div>
    ${crew.map(t => `<div class="row small"><span class="grow"><b>${esc(t.name)}</b> <span class="muted">Stealth ${rankOf(t, 'Stealth') ? 'R' + rankOf(t, 'Stealth') : 'untrained'}</span>${t.sneak ? ' <span class="ok">🥷 sneaking</span>' : ''}</span>
      ${t.sneak ? `<button class="sm" data-act="sneakEnd" data-id="${t.id}">Stop</button>` : `<button class="sm pri" data-act="sneak" data-id="${t.id}">Sneak</button>`}</div>`).join('')}</div>`;
};

/* ---------- v.0578 (GM: "do away with the entire commit step"; "make mobs instant as well"; "nice clean"): ⚔️ the game's own fights ----------
   Runs on the hidden game master (#engine). The table's combat steps (Declare, React, Resolve, Act, Commit), its dice and its Evade choices are switched off here; a fight is state.game.fight:
     { n: round, turn: 'mobs' | 'crew', ids: the Mobs in it, fx: { mob id: { stag, pin, fear, bleed } }, play: rounds left of Call a Play }
   The Mobs go, one after the other; then every crawler has a turn: one attack and one spare Action. A move (GAME_MOVE ft) is the spare Action, or the attack given up. What's left of a move that was begun can still be walked (f.step). What one turn leaves on a crawler is t.g.f.
   Who notices whom is still the table's own sight and light rules (0626), only the Stealth roll is the game's: your Stealth − their Awareness, out of 100. A Mob brings the rest of its group along.
   GM.fast skips every pause (tests/run_game.py plays whole runs that way with gBot). */
const gFight = () => (state.game && state.game.fight) || null, gFx = m => { const F = gFight(); return (F && F.fx[m.id]) || {}; };
const gGear = t => { const e = t.equip || {}; return equippedItems(t).map(i => { const m = { ...(i.gm || {}) }; if (i.id === e.handL && i.skill) delete m.wdmg; return m; }); }; // a second weapon gives its extras, not its damage
const gShieldUp = t => { const e = t.equip || {}, i = e.handL && e.handL !== '2H' && itemOf(t, e.handL); return !!(i && i.shield); };
const gOff = t => { const e = t.equip || {}; return !!(e.handL && e.handL !== '2H'); }; // something in the other hand
const gStatsOf = t => gStats(t.g, gGear(t), gShieldUp(t));
const gDist = (a, b) => 5 * Math.max(0, a.x - (b.x + num(b.size, 1) - 1), b.x - (a.x + num(a.size, 1) - 1), a.y - (b.y + num(b.size, 1) - 1), b.y - (a.y + num(a.size, 1) - 1));
const gLap = () => num((state.game || {}).lap), gDef = m => gMobDef(m.name, gLap(), gameCrew().length), gUp = () => gameCrew().filter(t => !t.dead), gFoes = () => { const F = gFight(); return F ? F.ids.map(tok).filter(m => m && !m.dead) : []; };
function gCtx(t, m, F = gFight()) { // everything about this moment that changes the odds (the player's screen asks the same)
  const f = t.g.f || {}, x = F ? F.fx[m.id] || {} : {}, D = gDef(m); return { dodge: D.dodge, hidden: !!(f.hid || t.sneak), weak: x.stag > 0 || x.pin > 0 || x.bleed > 0 || !!(x.at && x.at !== t.id && F && gameCrew().length > 1), low: m.hb < m.hbSlots / 2, dist: gDist(t, m), still: !f.moved, high: !!propUnder(t) && !propUnder(m), play: !!(F && F.play > 0), first: f.first !== 0, blood: f.blood !== 0 }; }
function gWhy(t, id, m) { // why this can't be used right now ('' = it can)
  const A = GAME_AB[id], F = gFight(), S = gStatsOf(t), f = t.g.f || {}; if (!A || (!['potion', 'mpotion', 'guard'].includes(id) && !S.abs.includes(id))) return 'You don’t know that.'; if (t.dead) return 'You are down.';
  if (F && F.turn !== 'crew') return 'Wait for your turn.'; if (F && id === 'guard') return f.done ? 'Wait for your turn.' : ''; if (!F && A.use !== 'atk' && !['heal', 'potion', 'mpotion'].includes(id)) return 'Only in a fight.'; if (F && !num(f[A.use === 'atk' ? 'atk' : 'spare'])) return A.use === 'atk' ? 'You have attacked this turn.' : 'You have used your spare Action.';
  if (num((f.cd || {})[id])) return `Ready in ${f.cd[id]} turn${f.cd[id] > 1 ? 's' : ''}.`; if (num(A.mana) > num(t.g.mp) && !(S.z('echo') && num(f.ec) % 4 === 3)) return `Needs ${A.mana} Mana.`; if (/potion$/.test(id) && !gPotion(t, id)) return 'You have none left.';
  if (id === 'bash' && !S.shield) return 'You need a shield.'; if (A.self) return ''; if (!m) return 'Pick a Mob.'; if (m.dead || m.kind !== 'mob') return 'Pick a Mob.'; if (gDist(t, m) > gFar(S, id)) return 'Out of reach.'; return losOK(t, m) ? '' : 'You can’t see it from here.';
}
/* v.0589 (GM: "remove the end turn button and have guard end the turn if nothing else can be done"): Guard spends the spare Action and the turn goes on while there's a Mob you can still attack. With nobody in reach it ends the turn.
   With the spare Action gone it always ends it (giving up the attack still earns the Guard), so there is always a way to finish. */
const gGuardEnds = t => { const f = t.g.f || {}; return !f.spare || !f.atk || !gStatsOf(t).abs.some(a => GAME_AB[a].use === 'atk' && gFoes().some(m => !gWhy(t, a, m))); };
const gPotion = (t, id) => t.inventory.find(i => i.gk === id && num(i.qty, 1) > 0);
if (GAME === 'engine') {
  startCombat = function () {}; // nothing starts the table's kind of fight
  noticedFight = function (c, noticers, why) { if (GM.busy || !state.game || state.game.status !== 'play') return false; if (c) delete c.sneak; gJoin((noticers || []).map(m => tok(m.id)), why, c); return true; };
  walkSeers = (orig => function (t, pos) { const F = gFight(), far = 45 - (t.g ? gStatsOf(t).z('quiet') : 0); return orig.apply(this, arguments).filter(m => !(F && F.ids.includes(m.id)) && gDist(m, pos) <= far); })(walkSeers); // in the dark, by torchlight: 45 ft
  stealthVs = function (t, m) { const p = gStatsOf(t).stealthP - gDef(m).eye, ok = Math.random() * 100 < p; if (ok) gLearn(t, 'Stealth', 2); return ok; }; // v.0581: getting past somebody is what trains it
  walkSneakCheck = function (t, pos) { // v.0597: the game's own, a group at a time (gSneakOdds, 1601). Gives back whoever noticed. t.sneak.vs remembers which groups had their look: 'far', then 'near' within 10 ft
    if (t.g && t.g.at0) { if (t.g.at0 === CK(pos.x, pos.y)) return []; const real = tok(t.id); if (real) delete real.g.at0; } // v.0581: nobody is spotted before their first step into an area
    if (t.sneak === true) t.sneak = {}; const S = gStatsOf(t), far = 45 - S.z('quiet'), F = gFight(), vs = t.sneak.vs = t.sneak.vs || {}, look = { ...pos, sneak: false }, G = {}, caught = [];
    for (const m of state.tokens) if (m.kind === 'mob' && !m.dead && !m.hidden && m.x != null && inScene(m) && !(F && F.ids.includes(m.id)) && gDist(m, pos) <= far && mobSeesCrawler(m, look)) (G[m.grp || m.id] = G[m.grp || m.id] || []).push(m);
    for (const k in G) { const close = G[k].some(m => gDist(m, pos) <= 10); if (vs[k] === 'near' || (vs[k] && !close)) continue; vs[k] = close ? 'near' : 'far';
      const all = state.tokens.filter(m => m.kind === 'mob' && !m.dead && (m.grp || m.id) === k); if (Math.random() * 100 < gSneakOdds(S, Math.max(...all.map(m => gDef(m).eye)), all.length)) gLearn(t, 'Stealth', 2 * all.length); else caught.push(...G[k]); }
    return caught; };
  celebrate = function () {}; addDebuff = function () { return ''; };
  applyDamage = function (t, n) { if (!t || t.dead) return ''; const d = Math.max(1, Math.round(num(n) * 2.5)); gHurt(t, d); floatText(t, `−${d}`, '#ff6b5a'); return `${t.name} takes ${d}.`; }; // traps still come from the table's rules, where 10 is a lot
}
/* v.0581 (GM: "lets make rogue sneaking by default"): out of a fight a Rogue sneaks unless told not to; whoever learned it from the tree starts upright. The choice (t.g.quiet) is kept for the run. Nobody sneaks about in a saferoom. */
const gSneak = t => { delete t.sneak; if (!t.dead && gStatsOf(t).sneaks && (t.g.quiet == null ? t.g.cls === 'rogue' : t.g.quiet) && state.game.kind !== 'safe') t.sneak = {}; };
const gSay = (text, k = '') => { const g = state.game; (g.news = (g.news || []).slice(-7)).push({ id: uid(), text, k }); log(text); }, gView = n => { const g = state.game, h0 = num(g.hype, num(g.views)), h = g.hype = h0 + Math.round(n * (1 + avgOf(gameCrew().map(t => gStatsOf(t).z('views'))) / 100)); g.views = num(g.views) + Math.max(1, Math.round((gCrowd(h) - gCrowd(h0)) * (0.75 + Math.random() * 0.5))); }, avgOf = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const gWalked = () => gWait(Math.max(0, num(GM.walkT) - Date.now())); // v.0584: nobody strikes, or is struck, until the figure has got where it's going
const gWait = ms => GM.fast ? Promise.resolve() : new Promise(r => setTimeout(r, ms));
function gHurt(t, n) { // Health lost by anybody
  if (t.dead) return; t.hb = Math.max(0, t.hb - n); if (t.kind !== 'crawler') { if (t.hb <= 0) t.dead = true; return; } const S = gStatsOf(t), f = t.g.f || {}, F = gFight(); f.hurt = 1;
  if (t.hb <= 0 && F && S.z('last') && !f.lastUsed) { f.lastUsed = 1; t.hb = 1; gSay('💢 Last Stand! You refuse to go down.'); } if (t.hb <= 0) { t.dead = true; gSay(`💀 ${t.name} is down.`); return; } if (!F) return;
  if (t.g.cls === 'fighter' && t.g.wind !== gLap() && t.hb <= S.hpMax * .3) { t.g.wind = gLap(); /* v.0586 (GM: "only work once per floor not per fight"): back after the stairs down */ gHeal(t, 30); gSay('💪 Second Wind.'); } if (S.z('dose') && !f.dose && t.hb <= S.hpMax * .25) { f.dose = 1; gHeal(t, 50); gSay('🧪 Emergency Dose.'); }
  if (S.z('smoke') && !f.smoke && t.hb <= S.hpMax * .4) { f.smoke = 1; f.hid = 2; gSay('💨 Smoke Trick: they lost you.'); }
}
function gHeal(t, n) { const S = gStatsOf(t), f = t.g.f || (t.g.f = {}); n = Math.round(n * (1 + S.z('healUp') / 100)); const was = t.hb; t.hb = Math.min(S.hpMax, t.hb + n); if (S.z('over') && gFight()) f.soak = Math.max(num(f.soak), Math.round(n * S.z('over') / 100)); if (t.hb > was) floatText(t, `+${t.hb - was}`, '#6fe08a'); }
function gLearn(t, skill, n = 1) { const r = gUse(t.g, skill, n); if (r) { gSay(`📈 ${skill} is now Rank ${r}.`, 'up'); gFit(t); } }
function gFit(t) { // maximums follow the gear, the tree and the level
  const S = gStatsOf(t), up = S.hpMax - num(t.hbSlots); t.hbSlots = S.hpMax; t.hb = Math.min(t.hb, S.hpMax); if (t.g.mp == null) t.g.mp = S.manaMax; t.g.mp = Math.max(0, Math.min(t.g.mp, S.manaMax)); t.int = 1; t.level = num(t.g.level, 1); return up; }
/* ----- a fight begins, grows and ends ----- */
function gJoin(mobs, why, who) { // these Mobs (and the rest of their groups) are in it now; starts the fight if there was none
  const g = state.game; let F = g.fight; const L = new Set(); for (const m of mobs) if (m && !m.dead) { L.add(m); for (const o of state.tokens) if (o.kind === 'mob' && !o.dead && o.grp && o.grp === m.grp) L.add(o); }
  const add = [...L].filter(m => !F || !F.ids.includes(m.id)); if (!add.length) return F; const fresh = !F;
  if (fresh) { F = g.fight = { id: uid(), n: 0, turn: 'mobs', ids: [], fx: {}, play: 0, lost: 0 }; for (const t of gUp()) { t.g.f = { atk: 0, spare: 0, step: 0, cd: {}, first: 1, blood: 1 }; t.g.runs = num(t.g.runs) + 1; } if (why) log(why); }
  for (const m of add) { delete m.unaware; F.ids.push(m.id); F.fx[m.id] = {}; if (gUp().some(t => Math.random() * 100 < gStatsOf(t).z('entrance'))) { F.fx[m.id].lose = 1; } }
  if (fresh) { const id = F.id; setTimeout(() => gLoop(id).catch(e => console.warn('fight', e)), 0); } return F;
}
const gOn = id => { const F = gFight(); return !!F && F.id === id && state.game.status === 'play' && !GM.busy; };
async function gLoop(id) { // the whole fight, turn by turn
  if (!gOn(id)) return; await gWait(450);
  for (const t of gUp()) if (t.g.cls === 'ranger' && gOn(id) && !t.g.f.opened) { t.g.f.opened = 1; const m = gFoes().filter(q => losOK(t, q)).sort((a, b) => a.hb - b.hb)[0]; if (m) { mutate(() => gSay('🏹 Opening Shot.')); await gStrike(t, 'strike', m, { free: 1 }); } }
  while (gOn(id)) {
    await gWalked(); if (!gOn(id) || gEnd()) return; mutate(() => { const F = gFight(); F.turn = 'mobs'; F.n++; });
    for (const mid of [...gFight().ids]) { if (!gOn(id)) return; const m = tok(mid); if (m && !m.dead) await gMobTurn(m, id); if (!gUp().length) return; }
    if (!gOn(id) || gEnd()) return; mutate(gCrewTurn); const F0 = gFight();
    while (gOn(id) && F0.id === gFight().id && gFight().turn === 'crew') { if (GM.fast) { await gBot(); if (gEnd()) return; await new Promise(r => setTimeout(r, 0)); } else await gWait(120); if (gEnd()) return; }
  }
}
function gCrewTurn() {
  const F = gFight(); F.turn = 'crew'; if (F.play > 0) F.play--;
  for (const t of gUp()) { const S = gStatsOf(t), f = t.g.f; f.atk = 1; f.spare = 1; f.step = 0; f.moved = 0; f.guard = 0; f.done = 0; for (const k in f.cd) if (f.cd[k] > 0) f.cd[k]--; if (f.hid > 0) f.hid--; if (f.hid === 0) delete f.hid;
    f.mfl = num(f.mfl) + S.manaBack; const w = Math.floor(f.mfl); f.mfl -= w; if (F.n > 0) t.g.mp = Math.min(S.manaMax, num(t.g.mp) + w); }
}
function gEnd() { // over? (every Mob down; or they've lost you for three rounds, or nobody has got a blow in for six: neither side can get at the other)
  const F = gFight(); if (!F) return true; if (GM.striking || !gUp().length) return false; const live = gFoes(); if (live.length && F.lost < 3 && F.n - num(F.blow) < 6) return false;
  mutate(() => { const g = state.game, won = !live.length, hurt = gUp().some(t => t.g.f.hurt); g.fight = null; for (const m of live) { m.unaware = true; }
    if (won) { if (!hurt) { gView(100); gSay('👁️ Untouched. The viewers love it.'); } if (gUp().some(t => t.hb <= t.hbSlots * .2)) { gView(200); gSay('👁️ That close to dying? The viewers go wild.'); } }
    for (const t of gameCrew()) { const S = gStatsOf(t); if (t.dead && gUp().length) { t.dead = false; t.hb = Math.ceil(S.hpMax * .2); } else if (!t.dead && won) { t.hb += Math.ceil((S.hpMax - t.hb) * Math.min(90, 50 + S.z('rest')) / 100); t.g.mp += Math.ceil((S.manaMax - t.g.mp) / 2); } delete t.g.f; gSneak(t); }
    if (won) gameLoot(); else { g.pot = []; gSay('They have lost track of you.'); } }); return true;
}
/* ----- crawlers: what a request asks for, checked here ----- */
function gSwing(t, id, m, k = 1) { // one attack against one Mob, worked out (not dealt yet)
  const S = gStatsOf(t), f = t.g.f || {}, x = gCtx(t, m), O = gOdds(S, id, x); let ok = Math.random() * 100 < O.hit, fav = 0; if (!ok && num(t.g.favor) > 0) { t.g.favor--; fav = 1; ok = true; if (S.z('favHeal')) gHeal(t, S.z('favHeal')); }
  if (t.g.f) t.g.f.first = 0; const crit = ok && Math.random() * 100 < O.crit; if (ok && t.g.f) t.g.f.blood = 0; return { id: m.id, ok, fav, crit, n: ok ? Math.max(1, Math.round(gRoll(O.lo, O.hi) * (crit ? O.x2 : 1) * k)) : 0, O };
}
const gVfx = (t, id, m) => { const A = GAME_AB[id], w = t.g ? GAME_CLASSES[t.g.cls].weapon : '', n = id === 'clod' ? 'Dirt Clod' : id === 'bolt' ? 'Lightning Bolt' : id === 'cleave' || id === 'bash' ? 'Longsword slash' : id === 'wyvern' || id === 'knee' ? 'Bow' : w; return A.spell || !t.g || S_far(w) ? { name: n } : { name: n, color: '#dfe7f2' }; }, S_far = w => (GAME_WEAPONS[w] || {}).far > 20; // v.0591: a crawler's cut flashes silver on the target too
/* v.0590 (GM: "when you attack a mob your token should face the mob your attacking"): every screen turns the figure that way and plays the swing, if there is one (1610) */
const gFace = (t, m, k) => { t.g.sw = { id: uid(), x: m.x + num(m.size, 1) / 2, y: m.y + num(m.size, 1) / 2, k: k || '' }; };
async function gStrike(t, id, m, o = {}) { // the attack itself: shown first, felt when it lands
  const S = gStatsOf(t), A = GAME_AB[id], F = gFight(), f = t.g.f, sk = gSkillOf(S, id), hit = []; if (F) F.blow = F.n; GM.striking = num(GM.striking) + 1;
  try {
    mutate(() => {
      if (!o.free && f) { f[A.use === 'atk' ? 'atk' : 'spare'] = 0; if (A.cd) f.cd[id] = gCd(S, id); } if (A.spell && f) { if (S.z('echo') && num(f.ec) % 4 === 3) gSay('🔁 Echo: that Spell was free.'); else t.g.mp -= num(A.mana); f.ec = num(f.ec) + 1; }
      const stab = gOdds(S, id, gCtx(t, m)).stab; let L = [m]; const many = A.many ? gStep(S.rk(A.skill), A.many) : 1;
      if (many > 1) { const line = q => { const ax = m.x - t.x, ay = m.y - t.y, l = Math.hypot(ax, ay) || 1, bx = q.x - t.x, by = q.y - t.y; return (ax * bx + ay * by) > 0 && Math.abs(ax * by - ay * bx) / l <= 1.6; }; L = [m, ...gFoes().filter(q => q !== m && losOK(t, q) && (A.line ? line(q) : gDist(t, q) <= 5)).sort((a, b) => gDist(t, a) - gDist(t, b))].slice(0, many); }
      for (const q of L) { const h = gSwing(t, id, q); hit.push(h); pushVfx(t, q, { ...gVfx(t, id, q), miss: !h.ok }); }
      gFace(t, m, A.spell || S.ranged || A.stag ? '' : (gSwingOf(S.weapon, gOff(t)) || {})[id === 'cleave' ? 'wide' : 'k']);
      if (id === 'strike' && f && !o.again) { const far = S.ranged, h = hit[0]; if (!far && S.z('flurry') && (f.n3 = num(f.n3) + 1) % 3 === 0) hit.push({ ...gSwing(t, id, m, .5), more: '⚔️ Flurry' }); if (far && S.z('twin') && (f.n4 = num(f.n4) + 1) % 4 === 0) { hit.push({ ...gSwing(t, id, m), more: '🏹 Double Shot' }); } }
      const arc = id === 'bolt' && hit[0].ok ? gStep(S.rk('Lightning Bolt'), A.arc) : 0; if (arc) for (const q of gFoes()) if (q !== m && gDist(q, m) <= 15 && losOK(m, q)) { pushVfx(m, q, { name: 'Lightning Bolt' }); hit.push({ id: q.id, ok: true, n: Math.max(1, Math.round((hit[0].O.lo + hit[0].O.hi) / 2 * arc)), O: hit[0].O }); }
      if (sk) gLearn(t, sk, Math.max(1, gCd(S, id))); if (stab) gLearn(t, 'Backstab', 2); if (S.cls === 'ranger' && !A.spell && f && !f.moved) gLearn(t, 'Aiming'); if (f && f.hid) delete f.hid; delete t.sneak;
    });
    const sw = !A.spell && !S.ranged && id === 'strike' && gSwingOf(S.weapon, gOff(t)); if (sw && sw.two && hit[0].ok) { await gWait(sw.two); mutate(() => pushVfx(t, m, gVfx(t, id, m))); await gWait(sw.ms - sw.two); } /* the second dagger cuts too; the damage lands with it */ else await gWait(A.spell ? 620 : S.ranged ? 480 : sw ? sw.ms : 300);
    mutate(() => { for (const h of hit) { const q = tok(h.id); if (!q || q.dead) continue; const X = gFight() ? gFight().fx[q.id] || (gFight().fx[q.id] = {}) : {}; if (h.fav) gSay('★ AI Favor turns a miss into a hit.'); if (h.more) gSay(h.more + '!');
      if (!h.ok) { floatText(q, 'Miss', '#b9c0cc'); log(`${t.name}: ${h.O.name} misses ${q.name} (${h.O.hit}%).`); continue; } gHurt(q, h.n); floatText(q, h.crit ? `CRIT ${h.n}` : `−${h.n}`, h.crit ? '#ffd45e' : '#fff3d8'); log(`${t.name}: ${h.O.name} hits ${q.name} for ${h.n}${h.crit ? ', a Critical Hit' : ''} (${h.O.hit}%).`);
      if (h.crit) { gView(S.z('cheer') ? 100 : 50); if (S.z('bleed') && !S.ranged && !A.spell) X.bleed = 3; } if (A.stag) { X.stag = 1; if (h.crit && S.rk('Shield Bash') >= 10) { X.stag = 2; } } if (A.pin) X.pin = gDef(q).boss ? 1 : A.pin; /* a Boss tears loose after a turn */
      if (q.dead) { gView(100 * (o.sneaky ? 2 : 1)); if (S.z('leech')) gHeal(t, 10); } } });
  } finally { GM.striking--; }
}
async function gDo(t, m) { // a player's request: { a: 'use' | 'move' | 'end' | 'sneak', ab, target, x, y }
  const F = gFight(), f = t.g.f; if (GM.striking || t.walking) return;
  if (m.a === 'sneak') { if (!F && gStatsOf(t).sneaks) mutate(() => { t.g.quiet = !t.sneak; if (t.sneak) delete t.sneak; else t.sneak = {}; }); return; }
  if (m.a === 'move') return gMove(t, Math.round(num(m.x)), Math.round(num(m.y)), m.acts); if (m.a !== 'use') return;
  const id = String(m.ab), q = m.target && tok(m.target), A = Object.hasOwn(GAME_AB, id) && GAME_AB[id]; if (!A) return; if (!A.self && !GM.fast && num(GM.walkT) > Date.now()) { await gWalked(); if (F && !gFight()) return; } const no = gWhy(t, id, q); if (no) { mutate(() => gSay(no, 'no')); return; }
  if (!A.self) { const sneaky = !!(t.sneak || (f && f.hid)); if (id === 'intimidate') { gScare(t, q); } else { const cold = !F; if (cold) { mutate(() => { gJoin([q], `${t.name} strikes first.`, t); t.g.f.opened = 1; }); } await gStrike(t, id, q, { free: cold, sneaky: cold && sneaky }); } }
  else gSelf(t, id); if (gFight()) mutate(gTurnOver);
}
function gScare(t, q) { mutate(() => { gFace(t, q); const S = gStatsOf(t), f = t.g.f, X = gFight().fx[q.id], p = gScareOdds(S, gDef(q)); f.spare = 0; f.cd.intimidate = gCd(S, 'intimidate'); gLearn(t, 'Intimidate', 4); if (Math.random() * 100 < p) { X.fear = 3; floatText(q, 'Scared', '#e0b0ff'); } else floatText(q, 'Unmoved', '#b9c0cc'); }); }
const gScareOdds = (S, D) => Math.max(5, Math.min(100, 98 + 2 * S.rk('Intimidate') + S.z('scare') - D.nerve));
function gSelf(t, id) { mutate(() => {
  if (id === 'guard' && gFight()) { const f = t.g.f, ends = gGuardEnds(t); if (f.spare || f.atk) { f.guard = 10 + gStatsOf(t).z('guard'); floatText(t, 'Guard', '#8fd0ff'); } f.spare = 0; if (ends) { f.atk = 0; f.done = 1; } return; }
  const S = gStatsOf(t), A = GAME_AB[id], f = t.g.f || {}, F = gFight(), sk = A.skill, r = Math.max(1, S.rk(sk)); if (F) { f.spare = 0; if (A.cd) f.cd[id] = gCd(S, id); } if (A.spell) { if (F && S.z('echo') && num(f.ec) % 4 === 3) gSay('🔁 Echo: that Spell was free.'); else t.g.mp -= num(A.mana); f.ec = num(f.ec) + 1; }
  if (id === 'potion' || id === 'mpotion') { const i = gPotion(t, id); i.qty = num(i.qty, 1) - 1; if (i.qty <= 0) t.inventory = t.inventory.filter(q => q !== i); if (id === 'potion') { gHeal(t, 50); pushVfx(t, t, { type: 'heal' }); } else { t.g.mp = S.manaMax; pushVfx(t, t, { type: 'aura', color: '#5aa8ff' }); } }
  if (id === 'heal') { gHeal(t, Math.round(gAt(r, A.heal))); pushVfx(t, t, { type: 'heal' }); } if (id === 'ward') { f.soak = Math.max(num(f.soak), Math.round(gAt(r, A.soak)) + S.z('soak')); pushVfx(t, t, { type: 'shield', color: '#5aa8ff' }); }
  if (id === 'vanish') { const eye = Math.max(0, ...gFoes().map(q => gDef(q).eye)), ok = Math.random() * 100 < S.vanishP - eye; pushVfx(t, t, { type: 'teleport' }); if (ok) f.hid = 2; floatText(t, ok ? 'Hidden' : 'Seen', ok ? '#b9a5ff' : '#b9c0cc'); }
  if (id === 'play') { F.play = 1 + S.z('play') + (r >= 10 ? 1 : 0); floatText(t, 'On me!', '#ffd45e'); gView(30); } if (id === 'taunt') for (const q of gFoes()) if (gDist(t, q) <= 30) F.fx[q.id].taunt = t.id; if (sk) gLearn(t, sk, Math.max(1, gCd(S, id)));
}); }
function gTurnOver() { const F = gFight(); if (F && F.turn === 'crew' && gUp().every(t => { const f = t.g.f; return f.done || (!f.atk && !f.spare && f.step < 5); })) F.turn = 'mobs'; }
function gMove(t, x, y, most = 2) { // in a fight: what's left of the move you're on, then the spare Action's, then the attack's
  const F = gFight(), f = t.g.f; if (!F) return; if (F.turn !== 'crew' || (x === t.x && y === t.y)) return; const p = findPath(t, t, { x, y }); if (!p || state.tokens.some(o => o !== t && !o.dead && o.x === x && o.y === y)) { mutate(() => gSay('No way there.', 'no')); return; }
  if (p.cost > f.step + GAME_MOVE * (num(f.spare) + num(f.atk))) { mutate(() => gSay('Too far for this turn.', 'no')); return; }
  if (Math.ceil(Math.max(0, p.cost - f.step) / GAME_MOVE) > num(most, 2)) { mutate(() => gSay('Something you can’t see is in the way. That walk is longer than it looks.', 'no')); return; } // never costs more than the outline showed
  mutate(() => { while (p.cost > f.step) { if (f.spare) f.spare = 0; else f.atk = 0; f.step += GAME_MOVE; } f.step -= p.cost; f.moved = 1; GM.walkT = Math.max(Date.now(), num(GM.walkT)) + gWalkMs(p.path); for (const q of p.path.slice(1)) { t.x = q.x; t.y = q.y; if (f.hid) continue; const s = walkSeers(t, walkProxy(t, q)); if (s.length) gJoin(s); } gTurnOver(); });
}
/* ----- Mobs ----- */
async function gMobTurn(m, id) {
  const F = gFight(), X = F.fx[m.id] || (F.fx[m.id] = {}), D = gDef(m); if (X.bleed > 0) { mutate(() => { X.bleed--; const n = Math.max(0, ...gUp().map(t => gStatsOf(t).z('bleed'))) || 6; gHurt(m, n); floatText(m, `−${n}`, '#e0523c'); if (m.dead) gView(100); }); await gWait(260); if (m.dead) return; }
  if (X.lose) { mutate(() => { X.lose = 0; floatText(m, 'Hesitates', '#b9c0cc'); }); return gWait(260); } let half = 1; if (X.stag > 0) { mutate(() => { X.stag--; floatText(m, D.boss ? 'Off balance' : 'Loses a turn', '#8fd0ff'); }); if (!D.boss) return gWait(320); half = .5; } // a Boss is only slowed down by it
  for (let n = 0; n < (D.boss ? Math.max(1, gUp().length) : 1); n++) {
    const pick = () => { const L = gUp().filter(t => !t.g.f.hid); if (!L.length) return null; const tn = X.taunt && L.find(t => t.id === X.taunt); return tn || L.slice().sort((a, b) => (losOK(m, b) - losOK(m, a)) || gDist(m, a) - gDist(m, b))[0]; }, t = pick(); if (!t) { mutate(() => { floatText(m, '?', '#b9a5ff'); X.pin = Math.max(0, num(X.pin) - 1); X.taunt = 0; }); return gWait(220); }
    const reach = (at, a) => gDist(at, t) <= a[3] && losOK(at, t); let a = D.atk.find(q => reach(m, q)); const near = D.atk[0];
    if (!(X.pin > 0) && (!a || (a !== near && near[3] <= 10 && !m.shy)) && !n) { // walk up: the nearest square its best attack reaches from, or as close as it gets
      const from = { x: m.x, y: m.y }, R = findPath(m, m, null, D.move), free = k => { const [x, y] = k.split(',').map(Number); return !state.tokens.some(o => o !== m && !o.dead && x < o.x + num(o.size, 1) && x + num(m.size, 1) > o.x && y < o.y + num(o.size, 1) && y + num(m.size, 1) > o.y); }; let best = null;
      for (const [k, c] of R) { if (!free(k)) continue; const [x, y] = k.split(',').map(Number), at = { ...m, x, y }, i = D.atk.findIndex(q => reach(at, q)); if (i < 0) continue; const v = i * 1000 + (i ? gDist(at, t) * 4 : 0) + c; /* too far for its best attack: it closes in while it uses the other one */ if (!best || v < best.v) best = { x, y, v }; }
      if (!best) { let to = null; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if (!i && !j) continue; const p = findPath(m, m, { x: t.x + i, y: t.y + j }); if (p && (!to || p.cost < to.cost)) to = p; } const far = findPath(m, m, null, D.move * 2); if (to) for (const q of to.path) if (far.has(CK(q.x, q.y)) && free(CK(q.x, q.y))) best = { x: q.x, y: q.y, two: 1 }; } // nothing in reach after one move: it gives up its attack for a second one
      if (best && (best.x !== from.x || best.y !== from.y)) { mutate(() => { m.x = best.x; m.y = best.y; }); await gWait(120 + gWalkMs((findPath(m, from, { x: m.x, y: m.y }) || {}).path)); if (!gOn(id)) return; } a = best && best.two ? null : D.atk.find(q => reach(m, q));
    }
    if (!a) { mutate(() => { if (!losOK(m, t)) F.lost = num(F.lost) + 1 / Math.max(1, gFoes().length); X.pin = Math.max(0, num(X.pin) - 1); }); return gWait(80); }
    const S = gStatsOf(t), f = t.g.f, far = a[3] > 10; let r = null;
    mutate(() => { F.lost = 0; F.blow = F.n; X.at = t.id; r = gDefend(S, gRoll(a[1], a[2]) * half, { acc: D.acc, guard: num(f.guard), low: t.hb < t.hbSlots / 2, fear: X.fear > 0, pin: X.pin > 0, far }); pushVfx(m, t, { name: a[0], range: a[3], miss: !r.n }); }); await gWait(far ? 520 : 330); if (!gOn(id)) return;
    mutate(() => { gLearn(t, 'Dodge'); if (S.shield) gLearn(t, 'Shield Block'); const s = Math.min(num(f.soak), r.n), n2 = r.n - s; f.soak = num(f.soak) - s; if (X.fear > 0) X.fear--; if (X.pin > 0) X.pin--; X.taunt = 0;
      floatText(t, !r.n ? r.how === 'parry' ? 'Parried' : 'Dodged' : `${r.how === 'block' ? 'Blocked ' : ''}${n2 ? '−' + n2 : 'Absorbed'}`, !r.n ? '#8fd0ff' : '#ff6b5a'); log(`${m.name}: ${a[0]} ${!r.n ? r.how === 'parry' ? 'is parried' : 'misses' : `hits for ${n2}`}${r.how === 'block' ? ' (blocked)' : ''}.`); if (n2) gHurt(t, n2); if (n2 && S.z('thorns') && !far) { gHurt(m, 5); floatText(m, '−5', '#e0523c'); if (m.dead) gView(100); } });
    await gWait(far ? 260 : 220); if (t.dead && !gUp().length) return; if (m.dead) return;
  }
}
/* ----- a stand-in player for the tests: decent, not clever. Plays a crawler's whole turn ----- */
async function gBot() {
  for (const t of gUp()) { const F = gFight(); if (!F || F.turn !== 'crew' || t.g.f.done) continue; const S = gStatsOf(t), f = t.g.f, see = () => gFoes().filter(m => losOK(t, m)).sort((a, b) => gDist(t, a) - gDist(t, b) || a.hb - b.hb), can = (id, m) => !gWhy(t, id, m);
    const melee = !S.ranged && S.cls !== 'wizard'; let L = see();
    if (melee && !L.some(m => gDist(t, m) <= 5)) { const R = findPath(t, t, null, GAME_MOVE * 2), taken = (x, y) => state.tokens.some(o => o !== t && !o.dead && o.x === x && o.y === y); let b = null; for (const [k, c] of R) { if (c > GAME_MOVE) continue; const [x, y] = k.split(',').map(Number); if (taken(x, y)) continue; const at = { ...t, x, y }; for (const m of gFoes()) if (gDist(at, m) <= 5 && losOK(at, m)) { if (!b || c < b.c) b = { x, y, c }; } }
      if (!b) { let to = null; for (const m of gFoes()) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const p = findPath(t, t, { x: m.x + i, y: m.y + j }); if (p && (!to || p.cost < to.cost)) to = p; } if (to) for (const q of to.path) if (R.has(CK(q.x, q.y)) && !taken(q.x, q.y)) b = q; } if (b && (b.x !== t.x || b.y !== t.y)) gMove(t, b.x, b.y); if (!gFight() || gFight().id !== F.id) return; }
    L = see(); const big = L.slice().sort((a, b) => b.hb - a.hb)[0], weak = L.slice().sort((a, b) => a.hb - b.hb), use = async (id, m) => { await gDo(t, { a: 'use', ab: id, target: m && m.id }); }; const target = weak.find(m => can('strike', m) || can('clod', m)), beside = L.filter(m => gDist(t, m) <= 5);
    const attack = async () => { if (!num(f.atk) || !gFight()) return; if (big && big.hb > 18 && can('bolt', big)) await use('bolt', big); else if (beside.length > 1 && can('cleave', beside[0])) await use('cleave', beside[0]); else if (L.length > 1 && can('wyvern', target)) await use('wyvern', target); else if (target && can('clod', target) && (S.cls === 'wizard' || !can('strike', target))) await use('clod', target); else if (target && can('strike', target)) await use('strike', target); };
    const low = t.hb <= S.hpMax * .35; if (low && can('potion')) await use('potion'); await attack(); if (!gFight() || gFight().id !== F.id) return; const B = gFoes().filter(m => losOK(t, m)).sort((a, b) => b.hb - a.hb).find(m => gDist(t, m) <= (S.ranged ? 100 : 5));
    if (num(f.spare)) { if (t.hb < S.hpMax * .6 && can('heal')) await use('heal'); else if (can('ward')) await use('ward'); else if (B && can('bash', B)) await use('bash', B); else if (B && can('knee', B)) await use('knee', B); else if (can('vanish')) await use('vanish'); else if (B && can('intimidate', B)) await use('intimidate', B); else if (can('guard')) await use('guard'); } if (!gFight() || gFight().id !== F.id) return; mutate(() => { f.done = 1; gTurnOver(); }); /* v.0598: it still asked for the End turn that went in v.0589, and hung with feet left over */ }
}

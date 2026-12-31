/* ---------- v.0622 (GM: "lets start by getting summoning tree online in the tree"): 🦴 minions ----------
   A minion is a token of its own kind ('pet'), so nothing takes it for a player or for a Mob. It stands on your side until the fight ends, then it's gone (Claude's call: nobody has to walk a pack of rats round the map).
   • They act by themselves right after your turn: up to 15 ft, then a bite at whoever you attacked last if that Mob is as near as any other.
   • Mobs go for whoever is nearest, a minion as soon as you. The Boss and the mini bosses mostly see through it (GAME_PET_BOSS), or a rat would tank him.
   • Two at a time, four with Army of the Dead. You can walk through your own.
   • They look like what they were (the Mob's own figure, in a cold green light), so any new Mob can be raised without new art.
   • GM: "summons should be pretty weak at first or have draw backs like not survive more than 1-2 hits": a new Bone Rat has 12 Health, and floor 1's Mobs hit for about 5 to 18. The tree (Thick Bones, Sharp Teeth) and Ranks make them last.
   Numbers are Claude's; not measured. */
const GAME_PET_BOSS = .35, GAME_RAT = { lo: 4, hi: 7 }, GAME_PET_ACC = 60; // share of a Boss's blows a minion can draw; a Bone Rat's bite; a minion's chance to hit, +2% a Rank
const gPets = () => state.tokens.filter(p => p.kind === 'pet' && !p.dead), gPetsOf = t => gPets().filter(p => p.owner === t.id), gPetMax = S => 2 + S.z('petN');
const gPetFree = (p, x, y) => !state.tokens.some(o => o !== p && !o.dead && o.x != null && gDist({ x, y, size: 1 }, o) < 5);
const gBlastFrom = t => gPetsOf(t).map(p => [p, gFoes().filter(m => gDist(p, m) <= 10).length]).filter(q => q[1]).sort((a, b) => b[1] - a[1] || b[0].hb - a[0].hb).map(q => q[0])[0]; // the minion Corpse Bomb takes
function gPetWhy(t, id, S) { // why there's no summoning right now ('' = there is)
  if (GAME_AB[id] && GAME_AB[id].pet && id !== 'burst') { if (gPetsOf(t).length >= gPetMax(S)) return `You can’t control more than ${gPetMax(S)} minions.`; if (id === 'wake' && !(gFight().fallen || []).length) return 'Nobody has died yet.'; if (!gPetSpot(t)) return 'No room for a minion here.'; /* v.0635: it used to cost the Mana all the same */ }
  if (id === 'burst') return !gPetsOf(t).length ? 'You have no minion.' : gBlastFrom(t) ? '' : 'No Mob is close enough to a minion.'; return ''; }
function gFell(m) { const F = gFight(), D = m.kind === 'mob' && gDef(m); if (F && D) gCloud(m, F); if (F && D && !D.boss && !D.mini) F.fallen = [...(F.fallen || []), m.name].slice(-6); } // who could be raised
const gPetSpot = t => [...findPath(t, t, null, 20).keys()].map(k => k.split(',').map(Number)).filter(([x, y]) => gPetFree(null, x, y) && losOK(t, { ...t, x, y })).map(([x, y]) => ({ x, y, d: Math.min(999, ...gFoes().map(m => gDist({ x, y, size: 1 }, m))) + gDist(t, { x, y, size: 1 }) / 2 })).sort((a, b) => a.d - b.d)[0]; // where one can stand, the side the Mobs are on
function gRise(t, S, name, hp, lo, hi, far, id, title) { // one minion gets up beside you, on the side the Mobs are
  const to = gPetSpot(t); if (!to) return null;
  const p = gameMob(name || 'Pack Rat', to.x, to.y, ''); if (!p) return null; const M = gSp(S, id), h = Math.max(1, Math.round(hp * gEff(S, id) * (1 + (S.z('petHp') + num(M.petHp)) / 100))), k = gEff(S, id) * (1 + (S.z('petDmg') + num(M.petDmg)) / 100); delete p.unaware; delete p.grp;
  Object.assign(p, { kind: 'pet', owner: t.id, fig: name || 'Pack Rat', name: title || (name ? `Risen ${name}` : 'Bone Rat'), x: to.x, y: to.y, size: 1, hb: h, hbSlots: h, lo: Math.max(1, Math.round(lo * k)), hi: Math.max(1, Math.round(hi * k)), far, acc: GAME_PET_ACC + 2 }); pushVfx(p, p, { type: 'summon', color: '#2dd4bf' }); return p; }
const gRiseRat = (t, S) => { const r = Math.max(1, S.rk('Grave Call')), A = GAME_AB.raise; return gRise(t, S, '', gAt(r, A.hp), GAME_RAT.lo * gAt(r, A.k), GAME_RAT.hi * gAt(r, A.k), 5, 'raise'); };
const GAME_BONES = { gator: ['Gobblin’ Gators', 'Bone Gator', 30, 7, 12, 5, 10], ray: ['Rayzer', 'Ghost Ray', 8, 5, 8, 60, 15] }; // v.0635: figure, name, Health, bite, reach, ft it walks
const gRiseMob = (t, S) => { const F = gFight(), n = F.fallen.pop(), D = gMobDef(n, gLap()), r = Math.max(1, S.rk('Raise Dead')), k = gAt(r, GAME_AB.wake.k), a = D.atk[0]; return gRise(t, S, n, D.hp * gAt(r, GAME_AB.wake.hp), a[1] * k, a[2] * k, a[3], 'wake'); };
function gPetCast(t, id, S, r) { // the three Skills
  if (id === 'raise') { for (let n = S.z('petN') ? 2 : 1; n > 0 && gPetsOf(t).length < gPetMax(S); n--) gRiseRat(t, S); return; } if (id === 'wake') { gRiseMob(t, S); return; } if (GAME_BONES[id]) { const [fig, name, hp, lo, hi, far, walk] = GAME_BONES[id], q = gRise(t, S, fig, hp, lo, hi, far, id, name); if (q) q.walk = walk; return; }
  const p = gBlastFrom(t); if (!p) return; const n = Math.round((gAt(r, GAME_AB.burst.blast) + p.hb / 2) * gEff(S, 'burst') * (1 + S.z('petDmg') / 100)), M = gSp(S, 'burst'); pushVfx(p, p, { type: 'burst', color: '#2dd4bf' });
  for (const m of gFoes().filter(m => gDist(p, m) <= 10)) { gHurt(m, n); floatText(m, `−${n}`, '#7ff0dc'); if (m.dead) { if (!m.add) gView(100); gKill(t, S, t.g.f, null, GAME_AB.burst); } else { if (M.pois) gPoison(m); if (M.bash) { const X = gFight().fx[m.id] || (gFight().fx[m.id] = {}); X.stag = Math.max(num(X.stag), 1); floatText(m, 'Off balance', '#8fd0ff'); } } } gFight().blow = gFight().n; gPetDie(p); }
function gGrave(t, S) { const F = gFight(); if (F && (F.fallen || []).length && gFoes().length && gPetsOf(t).length < gPetMax(S)) { const p = gRiseMob(t, S); if (p) gSay(`🪦 From the Grave! ${p.name} is on your side now.`); } }
function gFetch(t, S, m) { if (!S.z('fetch')) return; for (const p of gPetsOf(t)) if (!m.dead && gDist(p, m) <= 5 && Math.random() * 100 < S.z('fetch')) { const n = gRoll(p.lo, p.hi); pushVfx(p, m, { name: 'Bite', range: 5 }); gHurt(m, n); floatText(m, `−${n} Fetch!`, '#7ff0dc'); if (m.dead && !m.add) gView(100); } }
function gPetHurt(p, n) { if (p.dead) return; p.hb = Math.max(0, p.hb - Math.max(1, Math.round(n))); floatText(p, `−${Math.max(1, Math.round(n))}`, '#ffb3a8'); if (!p.hb) gPetDie(p); }
function gPetDie(p) { p.hb = 0; p.dead = true; const t = tok(p.owner), c = t && t.g ? gStatsOf(t).z('plague') : 0; if (c) for (const m of gFoes()) if (gDist(p, m) <= 5 && Math.random() * 100 < c) { const X = gFight().fx[m.id] || (gFight().fx[m.id] = {}); X.pois = 3; floatText(m, 'Poisoned', '#8fe05a'); } }
async function gPetTurn(p, id) { // one minion's turn: walk up, bite
  const t = tok(p.owner), L = gFoes(); if (p.dead || !L.length || !t) return; const last = (t.g.f || {}).lastT, m = L.sort((a, b) => gDist(p, a) - gDist(p, b) || (b.id === last) - (a.id === last))[0], hits = at => gDist(at, m) <= p.far && losOK(at, m);
  if (!hits(p)) { const R = findPath(p, p, null, num(p.walk, 15)); let b = null; for (const [k, c] of R) { const [x, y] = k.split(',').map(Number); if (gPetFree(p, x, y) && hits({ ...p, x, y }) && (!b || c < b.c)) b = { x, y, c }; }
    if (!b) { let to = null; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = findPath(p, p, { x: m.x + i, y: m.y + j }); if (q && (!to || q.cost < to.cost)) to = q; } if (to) for (const q of to.path) if (R.has(CK(q.x, q.y)) && gPetFree(p, q.x, q.y)) b = q; }
    if (b && (b.x !== p.x || b.y !== p.y)) { const from = { x: p.x, y: p.y }; mutate(() => { p.x = b.x; p.y = b.y; }); await gWait(80 + gWalkMs((findPath(p, from, b) || {}).path)); if (!gOn(id)) return; } }
  if (!hits(p) || m.dead) return; const X = gFx(m), ok = Math.random() * 100 < p.acc - (X.stag > 0 || X.pin > 0 ? 0 : gDef(m).dodge), n = Math.round(gRoll(p.lo, p.hi) * (1 + (X.mark > 0 ? num(X.markP) : 0) / 100));
  mutate(() => { gFight().blow = gFight().n; pushVfx(p, m, { name: 'Bite', range: p.far, miss: !ok }); }); await gWait(p.far > 10 ? 480 : 320); if (!gOn(id)) return;
  mutate(() => { if (m.dead) return; if (!ok) { floatText(m, 'Miss', '#b9c0cc'); return; } gHurt(m, n); floatText(m, `−${n}`, '#7ff0dc'); log(`${p.name} hits ${m.name} for ${n}.`); if (m.dead) { if (!m.add) gView(100); gDeed('pet', { t, q: m }); } }); await gWait(160);
}
async function gPetHit(m, p, a, k, X) { // a Mob goes for a minion: 1 blow in 10 misses
  const F = gFight(), ok = Math.random() < .9 && !(X.blind > 0 && Math.random() < .5), n = gRoll(a[1], a[2]) * k * (X.fear > 0 ? .75 : 1); mutate(() => { F.lost = 0; F.blow = F.n; pushVfx(m, p, { name: a[0], range: a[3], miss: !ok }); }); await gWait(a[3] > 10 ? 520 : 330); if (!gFight()) return;
  mutate(() => { X.blind = 0; X.taunt = 0; if (X.fear > 0) X.fear--; if (X.pin > 0) X.pin--; if (!X.pin) X.hold = 0; if (ok) gPetHurt(p, n); else floatText(p, 'Dodged', '#8fd0ff'); }); await gWait(200); }

/* ---------- Pets (Core Rulebook p. 228-233) ---------- */
// A pet is a party token (it acts in the crawler phase) with t.pet = { owner, role, abilities, attitude, fight, animal }.
// Level 1: Str 2, Int 1, Con 2, Dex 2, Cha 1; HB slots = size value (+1 per level, max 10); Move 20; DR 0. Ranks = Floor.
// Roles: Tank (DR = Floor + 1 Special Ability), Aggressive (Back Claw + Bite, +Floor damage), Utility (2 Special Abilities).
const PET_ABIL = [['move60', 'Move 60 ft'], ['taunt', 'Taunt (Rank = Floor)'], ['catcher', 'Catcher (Rank = Floor)'], ['swim', 'Swim or burrow, Move 30 ft'], ['fly', 'Flight or jump, Move 50 ft'], ['senses', 'Heightened Senses (Stat Checks where crawlers make Skill Checks)']];
const PET_ROLES = { Tank: 'DR = Floor · choose 1 Special Ability', Aggressive: 'Back Claw + Bite (Rank = Floor) · +Floor damage on animal attacks · no Special Abilities', Utility: 'Choose 2 Special Abilities' };
const ATTITUDES = ['Hostile', 'Calm', 'Friendly', 'Bonded'];
const petsOf = t => state.tokens.filter(p => p.pet && p.pet.owner === t.id);
const petMax = (role) => role === 'Utility' ? 2 : role === 'Tank' ? 1 : 0;
function petSync(p) { // ranks follow the Floor; role and abilities set Skills, DR and Move
  const P = p.pet, f = F(), want = [['Slice', 1]];
  if (P.role === 'Aggressive') want.push(['Back Claw', 1], ['Bite', 1]);
  if ((P.abilities || []).includes('taunt')) want.push(['Taunt', 1]); if ((P.abilities || []).includes('catcher')) want.push(['Catcher', 1]);
  p.skills = want.map(([n]) => ({ name: n, rank: f }));
  p.dr = P.role === 'Tank' ? f : 0;
  p.move = (P.abilities || []).includes('move60') ? 60 : num(P.baseMove, 20);
  p.int = Math.min(num(p.int, 1), 1); // pets can't raise Int (that's an Enhanced Pet Biscuit, p. 228)
}
function makePet(owner, o = {}) {
  const p = tokenDefaults('crawler'), size = clamp(num(o.sizeClass, 3), 1, 8);
  Object.assign(p, { name: o.name || `${owner.name.split(' ')[0]}'s pet`, kind: 'crawler', level: 1, str: 2, int: 1, con: 2, dex: 2, cha: 1, sizeClass: size, size: size <= 4 ? 1 : size === 5 ? 2 : 3,
    hbSlots: Math.min(10, Math.max(1, size)), color: '#f97316', race: o.animal || 'Pet', cls: 'Pet', dot: 'pet', spells: [], inventory: [], x: owner.x + 1, y: owner.y, scene: owner.scene || state.mode,
    pet: { owner: owner.id, role: o.role || 'Utility', abilities: o.abilities || [], attitude: 'Bonded', fight: '', animal: o.animal || '', baseMove: 20 } });
  if (o.from) { p.art = o.from.art; p.name = o.name || o.from.name; p.race = o.from.type || p.race; }
  p.hb = p.hbSlots; p.mp = 0; petSync(p); return p;
}
mutate = (orig => function (fn) { return orig(() => { const r = fn(); if (r !== false) state.tokens.forEach(t => { if (t.pet) petSync(t); }); return r; }); })(mutate);
actionsMax = (orig => function (t) { const n = orig(t); if (t && t.pet && state.combat.active && !['yes', 'froth'].includes(t.pet.fight)) return 0; return n; })(actionsMax);
applyDamage = (orig => function (t, amount, opts) { const r = orig(t, amount, opts);
  if (t && t.pet && t.hb <= 0 && !t.dead) { t.dead = true; t.dying = null; return r + ` ${t.name} dies instantly (pets do at 0%, p. 231).`; } return r; })(applyDamage);
crawlerAttacks = (orig => function (t) { const a = orig.apply(this, arguments); /* v.0122: pass noSwap through (2+ swap weapons on the Hotlist recursed forever) */ if (!t || !t.pet || t.pet.role !== 'Aggressive') return a;
  return a.map(k => ({ ...k, dmg: `${k.dmg}+${F()}`, name: k.name })); })(crawlerAttacks);
startCombat = (orig => function (...a) { state.tokens.forEach(t => { if (t.pet) t.pet.fight = ''; }); return orig(...a); })(startCombat);

// Taming (p. 230): Int-Opposed Animal Handling vs 10 + the animal's Int Mod + Floor. Hostile→Calm and Friendly→Bonded need Amazing+, Calm→Friendly Success.
// Major Fail: no new tries for a week. Critical Fail: back to Hostile and it attacks.
function tameDC(m) { return 10 + statMod(st(m, 'int')) + F(); }
function tameHTML(m) {
  if (m.kind !== 'mob' || m.dead) return ''; const crew = state.tokens.filter(t => t.kind === 'crawler' && !t.pet && !t.dead && inScene(t)); if (!crew.length) return '';
  const at = m.attitude || 'Hostile', need = at === 'Calm' ? 'Success' : 'Amazing Success';
  return `<details class="sec tameBox"><summary><b>🐾 Tame as a pet</b> <span class="muted small">${at}${m.tameLock ? ' · locked: ' + esc(m.tameLock) : ''}</span></summary>
    <div class="muted small">20 minutes of direct contact, then Animal Handling vs DC ${tameDC(m)} (10 + Int Mod + Floor). ${at} → ${ATTITUDES[ATTITUDES.indexOf(at) + 1] || 'Bonded'} needs ${need}.</div>
    <div class="row"><select data-tame="${m.id}">${crew.map(c => `<option value="${c.id}">${esc(c.name)} (Animal Handling R${rankOf(c, 'Animal Handling')})</option>`).join('')}</select>
      <button class="sm pri" data-act="tameRoll" data-id="${m.id}">Roll</button><select data-f="tok:${m.id}:attitude">${ATTITUDES.slice(0, 3).map(x => `<option ${at === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div></details>`;
}
inspectMob = (orig => function (m) { return orig(m) + tameHTML(m); })(inspectMob);
function applyTame(r) {
  if (!r || !r.revealed || !r.ctx || !r.ctx.tame || r.ctx.tameDone) return; r.ctx.tameDone = true;
  const m = tok(r.ctx.tame), c = tok(r.crawlerId); if (!m || !c) return;
  const at = m.attitude || 'Hostile', n = tierDegrees(r.tier), need = at === 'Calm' ? 1 : 2;
  if (r.tier === 'Critical Fail') { m.attitude = 'Hostile'; m.tameLock = '1 week'; log(`🐾 ${m.name} turns Hostile and attacks ${c.name}! No more taming tries for a week.`); return; }
  if (/Major Fail/.test(r.tier)) { m.tameLock = '1 week'; log(`🐾 ${c.name} spooks ${m.name}: no more taming tries for a week.`); return; }
  if (n < need) { log(`🐾 ${m.name} stays ${at} (${r.tier}; needs ${need === 1 ? 'a Success' : 'an Amazing Success'}).`); return; }
  const next = ATTITUDES[ATTITUDES.indexOf(at) + 1] || 'Bonded';
  if (next !== 'Bonded') { m.attitude = next; log(`🐾 ${m.name} is now ${next} toward ${c.name}.`); return; }
  if (petsOf(c).filter(p => !p.dead).length >= (rankOf(c, 'Animal Handling') >= 15 ? 2 : 1)) { m.attitude = 'Friendly'; log(`🐾 ${m.name} would bond, but ${c.name} already has a pet (one each, p. 228).`); return; }
  const p = makePet(c, { from: m, sizeClass: m.sizeClass, animal: m.type }); p.x = m.x; p.y = m.y; p.scene = m.scene;
  state.tokens = state.tokens.filter(x => x.id !== m.id); state.tokens.push(p);
  log(`🐾 ${p.name} bonds with ${c.name}! It's a Level 1 pet now: pick its role on its sheet.`); celebrate('🐾 NEW PET', [`${p.name} bonds with ${c.name}`], '#f97316');
}
revealRoll = (orig => function () { const res = orig(); applyTame(state.roll); applyPetCmd(state.roll); return res; })(revealRoll);
interveneRoll = (orig => function (h) { const res = orig(h); applyTame(state.roll); applyPetCmd(state.roll); return res; })(interveneRoll);

// Guiding a pet in combat (p. 232): an Action, Int-Opposed Animal Handling vs the pet. Success: it fights (Evade, Move or Attack; one attack a round).
// Amazing+: frothing, it uses both Actions freely. Standard Fail: stays out (try again). Major Fail or worse: it runs and hides.
function petCmdRoll(c, p) {
  if (!actPhase()) { toast('Command your pet during Step 4 (Act).'); return false; }
  if (state.roll && !state.roll.revealed) { toast('Finish the open roll first.'); return false; }
  if (!spendAction(c, `Command ${p.name}`)) return false;
  const rk = rankOf(c, 'Animal Handling'), sm = statMod(st(c, 'cha'));
  const err = startRoll({ crawlerId: c.id, label: `Command ${p.name} (Animal Handling)`, kind: 'check', dc: 10 + statMod(st(p, 'int')) + F(), mod: rk + sm, modText: `Cha +${sm} · Rank ${rk}${rk ? '' : ' (untrained)'}`, modes: rk ? [] : ['dis'], ctx: { petCmd: p.id } });
  if (err) { toast(err); return false; }
}
function applyPetCmd(r) {
  if (!r || !r.revealed || !r.ctx || !r.ctx.petCmd || r.ctx.petDone) return; r.ctx.petDone = true;
  const p = tok(r.ctx.petCmd); if (!p) return; const n = tierDegrees(r.tier);
  p.pet.fight = n >= 2 ? 'froth' : n >= 1 ? 'yes' : /Major Fail|Critical Fail/.test(r.tier) ? 'hiding' : '';
  if (p.pet.fight === 'yes' || p.pet.fight === 'froth') { p.actions = actionsMax(p); }
  log(`🐾 ${p.name}: ${({ froth: 'frothing at the mouth! Two Actions, used freely.', yes: 'joins the fight (Evade, Move or Attack; one attack a round).', hiding: 'bolts and hides. Find it after the fight.', '': 'stays out of it. Try again with another Action.' })[p.pet.fight]}`);
}
rxHTML = (orig => function (t, deck) {
  const h = orig(t, deck); if (!t || t.pet || !state.combat.active || !actPhase() || t.dead || t.dying != null) return h;
  const ps = petsOf(t).filter(p => !p.dead && inScene(p) && !['yes', 'froth', 'hiding'].includes(p.pet.fight)); if (!ps.length) return h;
  const A = deck ? `data-deck="rx" data-a="rxPetCmd" data-id="${t.id}"` : `data-act="rxPetCmd" data-id="${t.id}"`, busy = state.roll && !state.roll.revealed;
  const box = `<div class="rxBox"><div class="rxH"><b>🐾 Command ${esc(ps[0].name)}</b><span class="muted small">1 Action · Animal Handling vs DC ${10 + statMod(st(ps[0], 'int')) + F()}</span></div>
    <div class="row"><span class="muted small grow">Success: it fights this combat. Amazing: frothing (both Actions, any use).</span><button class="sm pri" ${A} ${busy || t.actions < 1 ? 'disabled' : ''}>Command</button></div></div>`;
  return h ? h.replace(/<\/div>$/, box + '</div>') : `<div class="rxWrap">${box}</div>`;
})(rxHTML);
handleRequest = (orig => function (m) {
  if (m && m.kind === 'rx' && m.a === 'rxPetCmd') { const t = tok(m.crawlerId), p = t && petsOf(t).find(x => !x.dead && inScene(x)); if (p) mutate(() => petCmdRoll(t, p)); return; }
  return orig(m);
})(handleRequest);

// Sheets: the owner's Pet section, and the pet's own panel
function petPanelHTML(p) {
  const P = p.pet, owner = tok(P.owner), max = petMax(P.role), ab = P.abilities || [];
  return `<div class="sec petBox"><h3>🐾 Pet of ${esc(owner ? owner.name : '?')} <span class="muted small">p. 228–233</span></h3>
    <div class="row"><label>Animal</label><input class="grow" data-pet="${p.id}|animal" value="${esc(P.animal || '')}" placeholder="Dog, raccoon, cave lizard…"><label style="width:auto">Attitude</label><b>${esc(P.attitude)}</b></div>
    <div class="row"><label>Role</label>${Object.keys(PET_ROLES).map(r => `<button class="sm ${P.role === r ? 'pri' : ''}" data-act="petRole" data-id="${p.id}|${r}">${r}</button>`).join('')}</div>
    <div class="muted small">${PET_ROLES[P.role]}. Ranks = Floor (${F()}); attacks gain a die at Floors 5, 10 and 15.</div>
    ${max ? `<div class="row chips">${PET_ABIL.map(([k, n]) => `<button class="sm ${ab.includes(k) ? 'pri' : ''}" data-act="petAbil" data-id="${p.id}|${k}">${n}</button>`).join('')}</div><div class="muted small">${ab.length}/${max} Special Abilities</div>` : ''}
    <div class="row"><span class="grow small">${state.combat.active ? `In this fight: <b>${({ yes: 'fighting', froth: 'frothing', hiding: 'hiding', '': 'not commanded yet' })[P.fight || '']}</b>` : 'Out of combat it follows its owner.'}</span>
      <button class="sm" data-act="petLevel" data-id="${p.id}" title="Pets gain 2 Levels each time the party levels, until Level 15">⬆ Party leveled</button></div>
    ${num(p.level) >= 15 ? '<div class="small">Level 15: mature. Resistance to an uncommon damage type, plus a benefit you and the GM choose (p. 231).</div>' : ''}
    <div class="muted small">Dies instantly at 0%. No Inventory of its own. Not allowed in Club Vanquisher or the Desperado Club.</div></div>`;
}
function ownerPetsHTML(t) {
  const ps = petsOf(t);
  return `<details class="sec petBox" ${ps.length ? 'open' : ''}><summary><b>🐾 Pet</b> <span class="muted small">${ps.length ? ps.map(p => esc(p.name) + (p.dead ? ' (dead)' : '')).join(', ') : 'none'}</span></summary>
    ${ps.map(p => `<div class="row"><span class="grow">${esc(p.name)} · L${p.level} ${esc(p.pet.role)} · HB ${p.hb}/${p.hbSlots}</span><button class="sm" data-act="pick" data-id="${p.id}">Open</button></div>`).join('')}
    <div class="row"><input class="grow" id="petNewName" placeholder="Name"><input id="petNewAnimal" placeholder="Animal" style="width:100px"><select id="petNewSize">${[2, 3, 4, 5].map(n => `<option value="${n}" ${n === 3 ? 'selected' : ''}>${SIZE_CLASSES[n]} (${n})</option>`).join('')}</select>
      <button class="sm" data-act="petAdd" data-id="${t.id}">+ Add</button></div>
    <div class="muted small">A Class pet, a bought pet (10,000 gold) or a Pet Reward Room. Tame a Mob from its Inspect panel. Starts at Level 1.</div></details>`;
}
rcSheetHTML = (orig => function (t) { return t.pet ? '' : orig(t); })(rcSheetHTML);
sheetOverview = (orig => function (t) { const h = orig(t); return t.pet ? petPanelHTML(t) + h : h + ownerPetsHTML(t); })(sheetOverview);
document.addEventListener('change', e => { const el = e.target, k = el.dataset && el.dataset.pet; if (!k) return; const [id, f] = k.split('|'); mutate(() => { const p = tok(id); if (p && p.pet) p.pet[f] = el.value; }); });
function petAct(name, id) {
  switch (name) {
    case 'tameRoll': { const m = tok(id), sel = $(`[data-tame="${id}"]`), c = sel && tok(sel.value); if (!m || !c) return true;
      if (m.tameLock) { if (!confirm(`${m.name} is locked out (${m.tameLock}). Roll anyway?`)) return true; m.tameLock = ''; }
      const rk = rankOf(c, 'Animal Handling'), sm = statMod(st(c, 'cha'));
      mutate(() => { const err = startRoll({ crawlerId: c.id, label: `Tame ${m.name} (Animal Handling)`, kind: 'check', dc: tameDC(m), mod: rk + sm, modText: `Cha +${sm} · Rank ${rk}${rk ? '' : ' (untrained)'} · ${m.attitude || 'Hostile'}`, modes: rk ? [] : ['dis'], ctx: { tame: m.id } }); if (err) { toast(err); return false; } });
      return true; }
    case 'rxPetCmd': { const t = tok(id), p = t && petsOf(t).find(x => !x.dead && inScene(x)); if (p) mutate(() => petCmdRoll(t, p)); return true; }
    case 'petAdd': { const t = tok(id); if (!t) return true;
      if (petsOf(t).filter(p => !p.dead).length >= (rankOf(t, 'Animal Handling') >= 15 ? 2 : 1) && !confirm(`${t.name} already has a pet. Crawlers get one each unless a Class or Animal Handling 15 says otherwise. Add anyway?`)) return true;
      mutate(() => { const p = makePet(t, { name: ($('#petNewName') || {}).value, animal: ($('#petNewAnimal') || {}).value, sizeClass: ($('#petNewSize') || {}).value }); state.tokens.push(p); log(`🐾 ${t.name} gains a pet: ${p.name}.`); }); return true; }
    case 'petRole': { const [pid, r] = id.split('|'); mutate(() => { const p = tok(pid); if (!p) return false; p.pet.role = r; p.pet.abilities = (p.pet.abilities || []).slice(0, petMax(r)); }); return true; }
    case 'petAbil': { const [pid, k] = id.split('|'), p = tok(pid); if (!p) return true; const ab = p.pet.abilities || [];
      if (!ab.includes(k) && ab.length >= petMax(p.pet.role)) { toast(`${p.pet.role} pets get ${petMax(p.pet.role)} Special Abilit${petMax(p.pet.role) === 1 ? 'y' : 'ies'}.`); return true; }
      mutate(() => { p.pet.abilities = ab.includes(k) ? ab.filter(x => x !== k) : [...ab, k]; }); return true; }
    case 'petLevel': mutate(() => { const p = tok(id); if (!p) return false; const g = num(p.level) < 15 ? Math.min(2, 15 - num(p.level)) : 1;
      p.level = num(p.level) + g; const hb = Math.min(10, num(p.hbSlots) + g); p.hb += hb - p.hbSlots; p.hbSlots = hb; p.statPts = num(p.statPts) + 3 * g;
      log(`🐾 ${p.name} reaches Level ${p.level}: +${3 * g} Stat points (not Intelligence)${p.level >= 15 && p.level - g < 15 ? '. Mature! Pick its Level 15 benefit.' : '.'}`); }); return true;
  }
  return false;
}


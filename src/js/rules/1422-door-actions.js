/* ---------- v.0209 (GM request): things a crawler can do at a closed door ----------
   Tap a closed door you're standing next to (deck), and pick:
     🚪 Open · 🤫 Open quietly · 👁 Peek · 👂 Listen · ✊ Knock · 🪑 Barricade · 🛡 Hold it shut
   In a fight each one is 1 Action in Step 4 (Act), like opening a door. Out of a fight they cost nothing.
   • 👂 Listen: a Perception Check (core rulebook: "make a Perception Check to listen in"). d20 + Perception Ranks + Int Mod,
     Disadvantage untrained, Advantage with Acute Ears. Each creature within 40 ft beyond the door is heard if the roll beats its
     Surprise; the deck shows 👂 blips for this round (rough spots; exact, with size, if you beat it by 5+). Thick doors
     (GM setting) can't be listened through.
   • 👁 Peek: open it a crack, look, close it, all in the one Action. Everything you could see through the doorway shows as 👁
     blips. Mobs that would see you roll nothing: you roll Stealth (v.0236: Difficulty 19, see doorStealthVs), and any you fail against notice you.
   • 🤫 Open quietly: opens the door with a Stealth Check against the Surprise of the unaware Mobs that would see you. Beat them
     all and you're unnoticed (as with Sneak: your first Attack on an unaware Mob has Advantage); fail and those Mobs join the fight.
   • ✊ Knock: every creature within 30 ft beyond the door hears it (v.0216: was 60 ft). In a fight, unaware Mobs there join and come for the knocker.
   • 🪑 Barricade: wedge it shut. Mobs that open doors can't; anything that wants through has to bash it (Str vs 15 instead of 10).
     Any crawler at the door can clear the barricade (1 Action).
   • 🛡 Hold it shut: until the end of the next round's Mob turn, as long as you stay next to it. A Mob forcing it rolls Str
     against your Str (you win ties). Mobs that open doors have to bash a held door.
   GM: right-click a door marker for its settings: 🧱 Thick (no listening), 🔒 Locked (crawlers can't open it; Mobs have to bash
   it, Str vs 15), and clearing a barricade or a hold. Table rulings: the book has no door rules for combat beyond forcing a
   stuck door (Str, Difficulty 10). */
const KNOCK_FT = 30; // how far a knock carries beyond the door
const DOOR_ACTS = { open: '🚪 Open', quiet: '🤫 Open quietly', peek: '👁 Peek', listen: '👂 Listen', knock: '✊ Knock', barricade: '🪑 Barricade', hold: '🛡 Hold it shut', unbar: '🪑 Clear the barricade', close: '🚪 Close' };
const DOOR_ACT_TIPS = { open: 'Open the door.', quiet: 'Risky Stealth Check (19+): open it without the Mobs beyond noticing. Untrained, only a 19 or 20 works.', peek: 'Open a crack, look, close it again. Risky Stealth Check (19+) against anyone who would see you. Untrained, only a 19 or 20 works.',
  listen: 'Perception Check: hear what is beyond.', knock: 'Everything within 30 ft beyond the door hears it and comes to look.', barricade: 'Wedge it shut: Mobs have to bash it (Str vs 15).',
  hold: 'Hold it shut until the end of the next Mob turn. Mobs forcing it roll Str against your Str.', unbar: 'Take the barricade down.', close: 'Close the door.' };
const dInfo = w => { const k = doorKey(w); state.doorInfo = state.doorInfo || {}; return state.doorInfo[k] || (state.doorInfo[k] = {}); };
const dInfoPeek = w => ((state.doorInfo || {})[doorKey(w)]) || {};
const DOOR_HOLD_BREAKERS = /^(take ?down|prone|stunned|paralyzed|asleep|unconscious|knocked out|terrified|fear|held|grappled|restrained|mind ?control)/i;
function doorHold(w) { // the crawler holding it shut right now, if any
  const h = dInfoPeek(w).held; if (!h) return null; const c = tok(h.by);
  if (!c || c.dead || c.dying != null || w[4] !== 'door' || !doorReach(c, w)) return null;
  if ((c.debuffs || []).some(d => DOOR_HOLD_BREAKERS.test(d.name))) { const k = doorKey(w); if (state.doorInfo && state.doorInfo[k]) delete state.doorInfo[k].held; return null; } // v.0248: knocked down, stunned, asleep… lets go of the door for good
  if (state.combat.active ? state.combat.round > h.round + 1 || (state.combat.round === h.round + 1 && state.combat.step > 2) : h.round !== 'x') return null;
  return c;
}
function doorBlocked(w) { const i = dInfoPeek(w); return !!(i.locked || i.barricade || doorHold(w)); }
/* ---------- v.0431 (GM request): doors have health pips and heavy DR ----------
   Breaking a door was one Str roll against 10 (or 15) + the Floor: too easy for a strong crawler, all-or-nothing. Now a door
   has health pips like everything else (5 HP each) and a Damage Reduction, by the kind of door:
     rough wooden 2 pips DR 2 · wooden plank 3 pips DR 3 · double doors 4 pips DR 4 · iron-banded 5 pips DR 5 · heavy iron 7 pips DR 8
   A barricade adds pips (about 1 per 3 points of the old barricade bonus: a chair +1, a Sturdy Door Brace +3); a lock +1.
   Each blow (a crawler's 💥 Break through or a Mob's bash): d20 + Str Mod against 10. Made it: full damage; missed: half;
   a natural 1: nothing (and a crawler bounces off, Staggered); a natural 20: the dice count as their maximum. Damage is 1d6
   (2d6 for a Large creature, 3d6 Huge or bigger) + Str Mod, minus the door's DR. Explosives only meet half the DR.
   Someone holding the door shut still opposes with Str: if they win, the blow does nothing. At 0 HP the door bursts in
   (1437-breach: the slam, the knockdown, the Stagger) and is smashed for good (1449).
   Players only see how the door looks (Intact, Damaged, Splintered); the GM's 🙈 Hidden rolls (🚪 Doors) show the numbers. */
const DOOR_PIP = 5;
const DOOR_TYPES = {
  rough: { label: 'Rough wooden door', pips: 2, dr: 2 }, plank: { label: 'Wooden plank door', pips: 3, dr: 3 },
  double: { label: 'Double doors', pips: 4, dr: 4 }, banded: { label: 'Iron-banded door', pips: 5, dr: 5 }, iron: { label: 'Heavy iron door', pips: 7, dr: 8 } };
const doorType = w => DOOR_TYPES[dInfoPeek(w).kind] || DOOR_TYPES.plank;
const barPips = b => b ? Math.max(1, Math.round(barBonus(b) / 3)) : 0;
function doorHpMax(w) { const i = dInfoPeek(w); return (doorType(w).pips + barPips(i.barricade) + (i.locked ? 1 : 0)) * DOOR_PIP; }
function doorHpLeft(w) { return Math.max(0, doorHpMax(w) - num(dInfoPeek(w).dmg, 0)); }
function doorLooks(w) { const f = doorHpLeft(w) / doorHpMax(w); return f >= 1 ? 'Intact' : f > .5 ? 'Damaged' : 'Splintered'; }
const BIG_DICE = { L: 2, Large: 2, H: 3, Huge: 3, G: 3, Gargantuan: 3, C: 3, Colossal: 3 };
function doorHit(by, w, o = {}) { // one blow on a closed door by a crawler or a Mob
  const i = dInfo(w), type = doorType(w), holder = doorHold(w), mod = statMod(st(by, 'str')), max = doorHpMax(w);
  const r = throwD20(by.kind === 'crawler' ? stunMode(by, 'normal') : 'normal'), tot = r.kept + mod, made = r.kept === 20 || (r.kept !== 1 && tot >= 10);
  let hold = null, blocked = false;
  if (r.kept !== 1 && holder && holder.id !== by.id) { const hr = throwD20('normal'), hm = statMod(st(holder, 'str')), ht = hr.kept + hm; hold = { name: holder.name, nat: hr.kept, mod: hm, tot: ht }; if (tot <= ht) blocked = true; }
  const nd = BIG_DICE[by.sizeClass] || ((by.size || 1) >= 3 ? 3 : (by.size || 1) >= 2 ? 2 : 1);
  const roll = r.kept === 20 ? { total: nd * 6 } : rollExpr(`${nd}d6`), raw = Math.max(0, (roll ? roll.total : 3) + mod);
  const dmg = r.kept === 1 || blocked ? 0 : made ? raw : Math.floor(raw / 2), dr = o.explosive ? Math.floor(type.dr / 2) : type.dr, dealt = Math.max(0, dmg - dr);
  i.dmg = num(i.dmg, 0) + dealt; const left = Math.max(0, max - i.dmg), ok = left <= 0;
  if (ok) { w[4] = 'open'; delete i.barricade; delete i.held; delete i.locked; }
  const why = i.barricade ? 'barricaded' : i.locked ? 'locked' : '';
  try { hiddenLog('door', { who: by, label: `${type.label}: ${by.name}'s blow`, total: tot, dc: 10, nat: r.kept, ok,
    detail: `${made ? 'full' : r.kept === 1 ? 'no' : 'half'} damage ${dmg}${blocked ? ` (held shut by ${hold.name})` : ''} − DR ${dr}${o.explosive ? ' (halved: explosive)' : ''} = ${dealt} · door ${left}/${max} HP (${Math.ceil(left / DOOR_PIP)}/${max / DOOR_PIP} pips)` }); } catch (e) {}
  const txt = `d20 ${r.kept} ${mod >= 0 ? '+' : '−'} ${Math.abs(mod)} Str = ${tot}${hold ? `; ${hold.name} holds with ${hold.tot}` : ''}`;
  return { ok, txt, nat: r.kept, mod, tot, dc: 10, hold, why, dmg, dealt, left, max, looks: ok ? 'Smashed' : doorLooks(w), blocked, made };
}
function doorBash(m, w) { return doorHit(m, w); } // a Mob's bash is the same blow
function doorDamage(w, amt, o = {}) { // damage from something other than a blow (an explosion): DR applies (half for explosives)
  if (!w || w[4] !== 'door') return null; const i = dInfo(w), type = doorType(w), max = doorHpMax(w), dr = o.explosive ? Math.floor(type.dr / 2) : type.dr, dealt = Math.max(0, num(amt) - dr);
  i.dmg = num(i.dmg, 0) + dealt; const left = Math.max(0, max - i.dmg), ok = left <= 0;
  if (ok) { w[4] = 'open'; delete i.barricade; delete i.held; delete i.locked; }
  try { hiddenLog('door', { who: o.by || {}, label: `${type.label}: ${o.what || 'damage'}`, total: amt, dc: dr, nat: null, ok, detail: `${amt} − DR ${dr} = ${dealt} · door ${left}/${max} HP` }); } catch (e) {}
  return { ok, dealt, left, max, looks: ok ? 'Smashed' : doorLooks(w) };
}
const doorEye = c => (exploringParty() && state.party && state.party.set) ? { ...c, x: state.party.x, y: state.party.y, size: 1 } : c;
const doorSpot = w => { const p = doorMid(w); return { x: p.x - .5, y: p.y - .5, size: 1 }; };
function doorBeyond(c, w, ft) { // creatures near the door that this crawler can't see right now
  const eye = doorEye(c), sp = doorSpot(w);
  return state.tokens.filter(m => m.kind === 'mob' && !m.dead && inScene(m) && distFt(sp, m) <= ft && (m.hidden || !losOK(eye, m)));
}
/* v.0236 (GM request): peeking and opening quietly are high-risk. One Stealth Check against a Difficulty of 19 (or a watching
   Mob's Surprise, if that's higher). Untrained: a plain d20 with no bonuses, so only a 19 or 20 gets past (a 90% chance of
   being noticed). With Stealth Ranks: d20 + Stealth Ranks + Dex Mod, so every Rank helps. A natural 20 always gets past, a
   natural 1 is always noticed. */
const DOOR_STEALTH_DC = 19;
function doorStealthVs(c, mobs) { // v.0276 (GM request): a separate Stealth Check against each watching Mob
  const rk = rankOf(c, 'Stealth'), mod = rk ? rk + statMod(st(c, 'dex')) : 0;
  const dcOf = m => Math.max(DOOR_STEALTH_DC, surpriseOf(m));
  const rolls = mobs.map(m => { const r = throwD20('normal'), tot = r.kept + mod, dc = dcOf(m); return { m, nat: r.kept, tot, dc, ok: r.kept !== 1 && (r.kept === 20 || tot >= dc) }; });
  const caught = rolls.filter(x => !x.ok).map(x => x.m), worst = rolls.reduce((a, x) => !a || x.tot < a.tot ? x : a, null);
  return { rolls, tot: worst.tot, nat: worst.nat, caught, dc: Math.max(...rolls.map(x => x.dc)),
    txt: `Stealth ${rolls.map(x => `${x.tot} vs ${x.m.name}${x.ok ? '' : ' ✗'}`).join(', ')}${rk ? '' : ' (untrained: needs a 19+)'}` };
}
function doorBlips(c, list, icon) { // shown on that crawler's deck until the round moves on (or ~45 s out of a fight)
  state.listenHeard = state.listenHeard || {};
  state.listenHeard[c.id] = { list, round: state.combat.active ? state.combat.round : null, at: Date.now() };
}
const blip = (m, exact, icon) => { const j = exact ? 0 : 1, h = hashN(m.id + Date.now());
  return { x: m.x + (m.size || 1) / 2 - .5 + (j ? Math.round((h - .5) * 2) : 0), y: m.y + (m.size || 1) / 2 - .5 + (j ? Math.round((hashN(m.id + 'y' + Date.now()) - .5) * 2) : 0), icon, size: exact ? (SIZE_CLASSES[m.sizeClass] || '') : undefined }; };
earsSweep = (orig => function () {
  const r = orig.apply(this, arguments); const L = state.listenHeard; if (!L) return r;
  for (const id of Object.keys(L)) {
    const e = L[id], live = state.combat.active ? e.round === state.combat.round : (e.round == null && Date.now() - e.at < 45000);
    if (!live) { delete L[id]; continue; }
    state.heard = state.heard || {}; state.heard[id] = [...(state.heard[id] || []), ...e.list];
  }
  return r;
})(earsSweep);
playerState = (orig => function () { const s = orig.apply(this, arguments); delete s.listenHeard; return s; })(playerState);
// which door actions this crawler can take here
function doorActsFor(c, w) {
  if (w[4] === 'open') return ['close'];
  const i = dInfoPeek(w), out = [];
  if (!i.locked && !i.barricade && !doorHold(w)) out.push('open', 'quiet', 'peek');
  if (!i.thick) out.push('listen');
  out.push('knock');
  if (i.barricade) out.push('unbar'); else out.push('barricade');
  if (!doorHold(w)) out.push('hold');
  return out;
}
function doorAct(c, w, how) { // GM side; returns a message for the deck, or '' when done
  const fight = doorFight(), i = dInfo(w), name = c.name;
  if (!doorReach(c, w)) return `${name} has to stand next to the door.`;
  if (c.dead || c.dying != null) return `${name} can't do that right now.`;
  if (state.combat.active && debuffBlock(c, 'other')) return debuffBlock(c, 'other');
  if (fight && state.combat.step !== 3) return 'In combat, door actions happen in Step 4 (Act).';
  if (fight && num(c.actions) < 1) return `${name} has no Actions left. That takes 1 Action.`;
  if (!doorActsFor(c, w).includes(how)) return w[4] === 'open' ? 'The door is open.' : i.locked ? 'The door is locked.' : i.barricade ? 'The door is barricaded.' : doorHold(w) ? 'Someone is holding it shut.' : "That door doesn't allow that.";
  pushUndo(JSON.stringify(state));
  if (fight) c.actions--;
  const cost = fight ? ' (1 Action)' : '';
  if (how === 'open' || how === 'close') { const open = doorFlip(w); delete i.held; log(`🚪 ${name} ${open ? 'opens' : 'closes'} a door${cost}.`); return ''; }
  if (how === 'listen') {
    const rk = rankOf(c, 'Perception'), ears = rankOf(c, 'Acute Ears') > 0, mode = !rk && !ears ? 'dis' : rk && ears ? 'adv' : !rk && ears ? 'normal' : 'normal';
    const r = throwD20(stunMode(c, mode)), tot = r.kept + rk + statMod(st(c, 'int')), near = doorBeyond(c, w, 40);
    const heard = near.filter(m => r.kept === 20 || (r.kept !== 1 && tot >= surpriseOf(m)));
    doorBlips(c, heard.map(m => blip(m, tot >= surpriseOf(m) + 5, '👂')));
    heard.forEach(m => { m.crewKnows = 1; }); // v.0305 (GM note): Mobs you heard stay on the map as red pings, like ones you've seen
    if (typeof hiddenLog === 'function') hiddenLog('listen', { who: c, label: 'Listen at a door (Perception)', total: tot, nat: r.kept, ok: heard.length > 0, dis: mode === 'dis',
      detail: near.length ? near.map(m => `${m.name} ${heard.includes(m) ? 'heard' : 'not heard'} (vs ${surpriseOf(m)})`).join(', ') : 'nothing within earshot' });
    log(`👂 ${name} listens at the door${cost}: Perception ${tot}${!rk ? ' (untrained)' : ''} → hears ${heard.length ? heard.map(m => m.name).join(', ') : 'nothing'}${near.length > heard.length ? ` (${near.length - heard.length} unheard)` : ''}.`);
    deckNote(c, heard.length ? `👂 You hear ${heard.length === 1 ? 'something' : heard.length + ' creatures'} beyond the door. Marked on your map.` : '👂 You listen… nothing you can make out.');
    return '';
  }
  if (how === 'peek' || how === 'quiet') {
    w[4] = 'open'; const eye = doorEye(c);
    // v.0270 (GM note): darkness works both ways. Standing in the dark, too dark for the Mobs to see you, you can't make them
    // out either, unless you see in the dark (Darkvision and the like). A Mob standing in the dark stays unseen too.
    /* v.0451 (GM report: a peek was decided by the light where the crawler stood, not the room they looked into): what you make
       out through the gap depends on the light over there. A Mob standing in light is seen even if you're in a dark hallway; one
       standing in the dark isn't, unless you see in the dark. "Too dark" means the floor just past the door is dark. (Whether
       the Mobs notice YOU still depends on the light where you stand, below.) */
    const L = Math.hypot(w[2] - w[0], w[3] - w[1]) || 1, nx = -(w[3] - w[1]) / L, ny = (w[2] - w[0]) / L, mid = doorMid(w), cx = eye.x + (eye.size || 1) / 2, cy = eye.y + (eye.size || 1) / 2;
    const sgn = ((cx - mid.x) * nx + (cy - mid.y) * ny) > 0 ? -1 : 1, farLight = lightLevelAt(mid.x + nx * sgn * .7, mid.y + ny * sgn * .7);
    const seen = state.tokens.filter(m => m.kind === 'mob' && !m.dead && inScene(m) && !m.hidden && distFt(eye, m) <= 120 && losOK(eye, m) && (lightOf(m) !== 'dark' || seesInDark(c)));
    const tooDark = !seen.length && !seesInDark(c) && farLight === 'dark';
    // v.0238 (GM request): a Mob only notices a peek or a quiet open if it could actually see you: within 120 ft, and not if
    // you're in darkness, unless it sees in the dark (Darkvision and the like). Same sight rule as Mobs joining a fight.
    const watchers = state.tokens.filter(m => m.kind === 'mob' && !m.dead && inScene(m) && losOK(m, eye) && (!state.combat.active || m.unaware)
      && distFt(m, eye) <= MOB_SIGHT_FT && (lightOf(eye) !== 'dark' || seesInDark(m)));
    if (how === 'peek') w[4] = 'door';
    const st_ = watchers.length ? doorStealthVs(c, watchers) : null;
    if (how === 'peek') { seen.forEach(m => { m.crewKnows = 1; }); doorBlips(c, seen.map(m => blip(m, true, '👁'))); deckNote(c, seen.length ? `👁 Through the gap: ${seen.length} creature${seen.length > 1 ? 's' : ''}. Marked on your map.` : tooDark ? '👁 You peek, but it’s too dark to make anything out.' : '👁 You peek: nobody in sight.'); }
    if (st_ && typeof hiddenLog === 'function') for (const x of st_.rolls) hiddenLog('stealth', { who: c, label: `${how === 'peek' ? 'Peek' : 'Open quietly'} (Stealth) vs ${x.m.name}`, total: x.tot, nat: x.nat, ok: x.ok, dc: x.dc,
      detail: x.ok ? `unnoticed by ${x.m.name}` : `noticed by ${x.m.name}` }); // one line per Mob, each with its own roll
    let tail = '';
    // v.0275 (GM note): getting spotted at a door is loud and clear on every screen; slipping by unnoticed tells just that crawler
    if (st_ && st_.caught.length) { celebrate('👀 SPOTTED!', [`${name} was seen at the door`], '#ef4444'); deckNote(c, '👀 Spotted! Something on the other side saw you.'); }
    else if (st_ && how === 'peek') deckNote(c, '🥷 Unnoticed: nobody saw you peek.');
    if (st_) {
      if (st_.caught.length) { tail = ` · ${st_.txt}: noticed by ${st_.caught.map(m => m.name).join(', ')}`; if (state.combat.active) engageGroup(st_.caught).forEach(m => { delete m.engFresh; }); else if (!noticedFight(c, st_.caught, `${st_.caught[0].name}${st_.caught.length > 1 ? ' and others' : ''} notice${st_.caught.length > 1 ? '' : 's'} ${name} at the door`) && !IS_PLAYER) toast(`👀 ${st_.caught[0].name}${st_.caught.length > 1 ? ' and others' : ''} noticed ${name}. Start the fight when you're ready.`); }
      else { tail = ` · ${st_.txt}: unnoticed`; if (how === 'quiet' && state.combat.active) c.sneak = true; }
    }
    if (how === 'peek') log(`👁 ${name} peeks through the door${cost}: sees ${seen.length ? seen.map(m => m.name).join(', ') : tooDark ? 'nothing (too dark)' : 'nobody'}${tail}.`);
    else { log(`🤫 ${name} opens the door quietly${cost}${tail || ' · nobody there to notice'}.`); if (st_ && !st_.caught.length) deckNote(c, '🤫 The door opens without a sound. Nobody noticed you.'); else if (st_) deckNote(c, '🤫 It creaks. You were noticed.'); }
    return '';
  }
  if (how === 'knock') {
    const near = doorBeyond(c, w, KNOCK_FT);
    if (state.combat.active) { const un = near.filter(m => m.unaware); engageGroup(un).forEach(m => { delete m.engFresh; }); un.forEach(m => { m.aiGrudge = c.id; delete m.engFresh; }); }
    log(`✊ ${name} knocks on the door${cost}. ${near.length ? `Within earshot beyond: ${near.map(m => m.name).join(', ')}.` : 'Nothing is close enough to hear.'}`);
    if (!IS_PLAYER && !state.combat.active && near.length) toast(`✊ ${name} knocks: ${near.length} creature${near.length > 1 ? 's' : ''} within earshot.`);
    deckNote(c, '✊ Knock knock.'); return '';
  }
  if (how === 'barricade') { i.barricade = { by: c.id }; log(`🪑 ${name} barricades the door${cost}. Mobs have to bash it (Str vs 15).`); return ''; }
  if (how === 'unbar') { delete i.barricade; log(`🪑 ${name} clears the barricade${cost}.`); return ''; }
  if (how === 'hold') { i.held = { by: c.id, round: state.combat.active ? state.combat.round : 'x' }; log(`🛡 ${name} holds the door shut${cost}${state.combat.active ? ' through the next Mob turn' : ''}.`); return ''; }
  return '';
}
// ----- deck: tapping a closed door next to you opens the menu instead of opening it straight away -----
if (IS_DECK) {
  dkSend = (orig => function (kind, extra) {
    if (kind === 'deckDoor' && extra && !extra.how) {
      const me = tok(deckClaim()), w = doorFind(extra.door || []);
      if (me && w && w[4] === 'door') { doorMenu(me, w, extra.door); return; }
    }
    return orig.apply(this, arguments);
  })(dkSend);
}
function doorMenu(me, w, coords) {
  const acts = doorActsFor(me, w), i = dInfoPeek(w), fight = doorFight();
  const st_ = [i.locked && '🔒 Locked', i.barricade && '🪑 Barricaded', doorHold(w) && `🛡 Held by ${doorHold(w).name}`, i.thick && '🧱 Too thick to hear through'].filter(Boolean).join(' · ');
  openModal(`<div class="g-k">🚪 DOOR</div><h2 class="g-t">What does ${esc(me.name)} do?</h2>
    ${st_ ? `<div class="muted small" style="margin-bottom:6px">${esc(st_)}</div>` : ''}${fight ? '<div class="muted small" style="margin-bottom:6px">Each one is 1 Action (Step 4).</div>' : ''}
    <div class="doorActs">${acts.map(a => `<button class="sm" data-dooract="${a}" data-door="${coords.join(',')}" title="${esc(DOOR_ACT_TIPS[a])}"><b>${DOOR_ACTS[a]}</b><span class="muted small">${esc(DOOR_ACT_TIPS[a])}</span></button>`).join('')}</div>`);
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-dooract]'); if (!b) return;
  e.preventDefault(); closeModal();
  const door = b.dataset.door.split(',').map(Number), how = b.dataset.dooract;
  if (IS_DECK) { dkSend('deckDoor', { door, how }); return; }
  const c = tok(b.dataset.who), w = doorFind(door); if (!c || !w) return;
  const why = doorAct(c, w, how); if (why) toast(why); commit();
});
handleRequest = (orig => function (m) {
  if (m && m.kind === 'deckDoor' && m.how) {
    const t = deckClaimOK(m); if (!t) return; const w = doorFind(Array.isArray(m.door) ? m.door : []);
    if (!w) deckNote(t, 'That door is gone.'); else { const why = doorAct(t, w, m.how); if (why) deckNote(t, why); }
    commit(); return;
  }
  return orig(m);
})(handleRequest);
// ----- GM: right-click a door marker for its settings (and to act for a crawler standing at it) -----
wrap.addEventListener('contextmenu', e => {
  const el = e.target.closest && e.target.closest('.doorMk'); if (!el || IS_PLAYER) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const coords = el.dataset.door.split(',').map(Number), w = doorFind(coords); if (!w) return;
  const i = dInfoPeek(w), h = doorHold(w), by = i.barricade && tok(i.barricade.by), k = coords.join(',');
  const crew = state.tokens.filter(t => t.kind === 'crawler' && !t.dead && inScene(t) && doorReach(t, w)).concat(exploringParty() && state.party.set && doorReach({}, w) ? state.tokens.filter(t => t.kind === 'crawler' && !t.dead && !inScene(t)) : []);
  openModal(`<div class="g-k">🚪 DOOR · ${w[4] === 'open' ? 'open' : 'closed'}</div><h2 class="g-t">Door settings</h2>
    <label class="row" style="cursor:pointer"><input type="checkbox" data-doorset="thick" data-door="${k}" ${i.thick ? 'checked' : ''}> 🧱 Thick: nobody can listen through it</label>
    <label class="row" style="cursor:pointer"><input type="checkbox" data-doorset="locked" data-door="${k}" ${i.locked ? 'checked' : ''}> 🔒 Locked: crawlers can't open it; Mobs have to bash it (Str vs 15)</label>
    ${i.barricade ? `<div class="row"><span class="grow">🪑 Barricaded${by ? ' by ' + esc(by.name) : ''}</span><button class="sm" data-doorset="clearBar" data-door="${k}">Clear</button></div>` : ''}
    ${h ? `<div class="row"><span class="grow">🛡 Held shut by ${esc(h.name)}</span><button class="sm" data-doorset="clearHold" data-door="${k}">Let go</button></div>` : ''}
    ${crew.length ? `<h3 style="margin-top:10px">Act for a crawler at this door</h3>${crew.map(c => `<div class="row small" style="flex-wrap:wrap;gap:4px"><b style="width:70px">${esc(c.name)}</b>${doorActsFor(c, w).map(a => `<button class="sm" data-dooract="${a}" data-door="${k}" data-who="${c.id}" title="${esc((typeof DOOR_ACT_GM !== 'undefined' ? DOOR_ACT_GM : DOOR_ACT_TIPS)[a] || DOOR_ACT_TIPS[a])}">${DOOR_ACTS[a]}</button>`).join('')}</div>`).join('')}` : '<div class="muted small" style="margin-top:8px">Stand a crawler next to it to act for them from here.</div>'}`);
}, true);
document.addEventListener('change', e => {
  const el = e.target; if (!el || !el.dataset || !el.dataset.doorset || IS_PLAYER) return;
  const w = doorFind(el.dataset.door.split(',').map(Number)); if (!w) return;
  mutate(() => { const i = dInfo(w); if (el.checked) i[el.dataset.doorset] = true; else delete i[el.dataset.doorset]; });
});
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('button[data-doorset]'); if (!b || IS_PLAYER) return;
  const w = doorFind(b.dataset.door.split(',').map(Number)); if (!w) return;
  mutate(() => { const i = dInfo(w); if (b.dataset.doorset === 'clearBar') delete i.barricade; if (b.dataset.doorset === 'clearHold') delete i.held; }); closeModal();
});
// door markers show their state
doorMarksHTML = (orig => function () {
  return orig.apply(this, arguments).replace(/(<div class="doorMk[^"]*" data-door="([^"]+)"[^>]*>)/g, (all, open, k) => {
    const w = doorFind(k.split(',').map(Number)); if (!w) return all; const i = dInfoPeek(w), h = doorHold(w);
    const b = [i.locked && '🔒', i.barricade && '🪑', h && '🛡'].filter(Boolean).join(''); return b ? open + `<span class="doorBadge">${b}</span>` : open;
  });
})(doorMarksHTML);
// v.0209: no seeing (or striking) through the exact point where two walls meet, e.g. diagonally across a door frame.
// The pathfinder already refused to walk through those points; sight now matches.
let sightJointMemo = { src: null, pts: [] };
function sightJoints() {
  const ws = sightWalls(); if (sightJointMemo.src === ws) return sightJointMemo.pts;
  const cnt = new Map(); for (const w of ws) for (const [x, y] of [[w[0], w[1]], [w[2], w[3]]]) { const k = `${Math.round(x * 100)},${Math.round(y * 100)}`; cnt.set(k, (cnt.get(k) || 0) + 1); }
  const pts = [...cnt].filter(([, n]) => n >= 2).map(([k]) => k.split(',').map(v => +v / 100)); sightJointMemo = { src: ws, pts }; return pts;
}
losOK = (orig => function (a, b) {
  if (!orig.apply(this, arguments)) return false;
  const ax = a.x + (a.size || 1) / 2, ay = a.y + (a.size || 1) / 2, bx = b.x + (b.size || 1) / 2, by = b.y + (b.size || 1) / 2;
  return !sightJoints().some(([jx, jy]) => segPtDist(ax, ay, bx, by, jx, jy) < .03);
})(losOK);

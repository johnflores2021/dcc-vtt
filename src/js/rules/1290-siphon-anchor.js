/* ---------- v.0124: Spell Siphon and Leyline Anchor (homebrew, the GM's rulings 12/3) ----------
   "Magic" = a Spell attack, a Mob attack with "Spell" in its name, or Force / Radiant / Necrotic / Psychic / Arcane damage.
   🌀 Spell Siphon (Int, Interrupt in Step 2, once per fight, 1 Action): pick one incoming magic attack and make a Spell Siphon
      Check vs its to-hit. Success: absorb up to 1d8 + Int of its damage before DR (Rank 5: 2d8, 10: 3d8, 15: 4d8) and gain half of
      what you absorbed as Mana. Rank 10: what's left of the absorb becomes +DR on your next hit. Rank 15: a natural 20 throws
      the rest of the attack back at the attacker.
   ⚓ Leyline Anchor (Int, toggle; 1 Action in a fight, free outside one or to let go): Move and Steps are 0, no knockback,
      Spells get +2 to hit and +1 base die (Rank 5: +3 and +2 dice; Rank 10: +4 to hit). Rank 15: a target's Resistance only
      cuts your Spell damage by a quarter instead of half. Ends when combat ends. */
const MAGIC_TYPES = /force|radiant|necrotic|psychic|arcane/i;
const isMagicAtk = a => !!a && (/spell/i.test(a.name || '') || MAGIC_TYPES.test(a.type || ''));
const incomingMagic = t => incomingFor(t).filter(x => { const m = tok(x.d.mobId), a = m && m.attacks[x.d.atkIdx]; return isMagicAtk(a); });

// ----- Spell Siphon -----
function doSiphon(t, declId) {
  const rk = rankIn(t, 'Spell Siphon'); if (!t || !rk || !reactPhase() || t.dead || t.dying != null) return false;
  if (t.siphonUsed && t.siphonUsed === combatKey()) { toast('Spell Siphon is once per fight.'); return false; }
  if (num(t.actions) < 1) { toast(`${t.name} has no Actions left.`); return false; }
  const x = incomingMagic(t).find(y => y.d.id === declId) || incomingMagic(t)[0]; if (!x) { toast('No magic coming at them to siphon.'); return false; }
  const m = tok(x.d.mobId), a = m.attacks[x.d.atkIdx], im = statMod(st(t, 'int')), mod = rk + im, r = throwD20(stunMode(t, 'normal')), total = r.kept + mod, dc = atkDC(m, a), tier = tierOf(r.kept, total, dc);
  t.actions--; t.siphonUsed = combatKey(); state.siphons = state.siphons || {};
  const ok = SUCCESS_TIERS.includes(tier), dice = rk >= 15 ? 4 : rk >= 10 ? 3 : rk >= 5 ? 2 : 1, cap = ok ? (rollExpr(`${dice}d8`) || { total: 0 }).total + im : 0;
  state.siphons[`${x.d.id}:${t.id}`] = { ok, cap, nat: r.kept, rank: rk, tier };
  log(`🌀 ${t.name} opens a Spell Siphon on ${poss(m.name)} ${a.name}: d20 ${r.kept} +${mod} = ${total} vs ${dc} → ${tier}${ok ? ` · can absorb up to ${cap}` : ''}${ok && rk >= 15 && r.kept === 20 ? ' · NATURAL 20: it will throw the rest back!' : ''}`);
  return true;
}
outcomeFor = (orig => function (p, tg) {
  const o = orig(p, tg), s = (state.siphons || {})[`${p.declId}:${tg.id}`];
  if (s && s.ok && o.amount > 0) {
    const ab = Math.min(o.amount, s.cap); o.siphoned = ab; o.amount -= ab; o.spare = s.cap - ab;
    if (s.rank >= 15 && s.nat === 20 && o.amount > 0) { o.reflect = o.amount; o.amount = 0; }
    o.why = `${o.why || ''} · Spell Siphon (−${ab})`;
  }
  return o;
})(outcomeFor);
applyPendingTarget = (orig => function (p, tg, mode) {
  const s = tg && !tg.applied && (state.siphons || {})[`${p.declId}:${tg.id}`], t = tg && tok(tg.id), o = s && s.ok && mode === 'auto' ? outcomeFor(p, tg) : null;
  const r = orig.apply(this, arguments);
  if (o && t) {
    const gain = Math.floor(num(o.siphoned) / 2); if (gain) { t.mp = Math.min(mpMax(t), num(t.mp) + gain); }
    log(`🌀 ${t.name} siphons ${num(o.siphoned)} damage${gain ? ` and gains ${gain} Mana (${t.mp}/${mpMax(t)})` : ''}.`);
    if (s.rank >= 10 && o.spare > 0) { t.buffs = t.buffs || []; t.buffs.push({ name: 'Siphoned ward', mods: { dr: o.spare }, rounds: null, untilSec: null, nextHit: true, note: `+${o.spare} DR against the next attack that deals damage` }); log(`🌀 The leftover becomes a ward: +${o.spare} DR on ${t.name}'s next hit.`); }
    if (o.reflect) { const m = tok(p.mobId); if (m && !m.dead) { log(`🌀 ${t.name} throws it back at ${m.name}!`); log(applyDamage(m, o.reflect, { type: p.type })); celebrate('SPELL REFLECTED!', [`${t.name} → ${m.name}`, `${o.reflect} ${p.type || ''}`], '#22d3ee'); } }
  }
  return r;
})(applyPendingTarget);
newRoundState = (orig => function () { state.siphons = {}; return orig.apply(this, arguments); })(newRoundState);

// ----- Leyline Anchor -----
const anchorHit = rk => rk >= 10 ? 4 : rk >= 5 ? 3 : 2, anchorDice = rk => rk >= 5 ? 2 : 1;
function doAnchor(t, on) {
  const rk = rankIn(t, 'Leyline Anchor'), c = state.combat; if (!t || !rk || t.dead) return false;
  if (!on) { if (!t.anchored) return false; delete t.anchored; log(`⚓ ${t.name} lets go of the leyline.`); return true; }
  if (t.anchored) return false;
  const fight = c.active && !c.quiet && state.tokens.some(m => m.kind === 'mob' && !m.dead && inScene(m) && !m.unaware);
  if (fight) { if (c.step !== 3) { toast('Anchoring takes an Action in Step 4 (Act).'); return false; } if (num(t.actions) < 1) { toast(`${t.name} has no Actions left.`); return false; } t.actions--; }
  t.anchored = { rank: rk }; log(`⚓ ${t.name} roots into the leyline${fight ? ' (1 Action)' : ''}: no moving, Spells +${anchorHit(rk)} to hit and +${anchorDice(rk)} base di${anchorDice(rk) > 1 ? 'ce' : 'e'}.`);
  return true;
}
moveRules = (orig => function (t, d, alt) {
  if (t && t.anchored && !alt && d && d.start) { t.x = d.start.x; t.y = d.start.y; toast(`⚓ ${t.name} is anchored: let go of the leyline first (free).`); return false; }
  return orig.apply(this, arguments);
})(moveRules);
deckMoveCrawler = (orig => function (t, x, y) { if (t && t.anchored) return deckNote(t, 'You are anchored to the leyline: let go first (free) to move.'); return orig.apply(this, arguments); })(deckMoveCrawler);
pushAway = (orig => function (c, t) { if (t && t.anchored) { log(`⚓ ${t.name} is anchored and doesn't budge.`); return; } return orig.apply(this, arguments); })(pushAway);
startRoll = (orig => function (opts) {
  const c = opts && tok(opts.crawlerId), a = opts && opts.ctx && opts.ctx.attack;
  if (c && c.anchored && opts.kind === 'attack' && a && /\(spell\)/i.test(a.name || '')) { const b = anchorHit(c.anchored.rank); opts = { ...opts, mod: num(opts.mod) + b, modText: [opts.modText, `⚓ Leyline +${b}`].filter(Boolean).join(' · ') }; }
  return orig.call(this, opts);
})(startRoll);
let leyR15 = false;
rollCrawlerDamage = (orig => function () {
  const r = state.roll, c = r && tok(r.crawlerId), a = r && r.ctx && r.ctx.attack;
  if (!(c && c.anchored && a && /\(spell\)/i.test(a.name || '') && r.kind === 'attack' && SUCCESS_TIERS.includes(r.tier) && !r.damageDone)) return orig.apply(this, arguments);
  const die = /(\d+)d(\d+)/.exec(splitDmg(a.dmg).dice), n = anchorDice(c.anchored.rank);
  r.ctx.attack = die ? { ...a, dmg: a.dmg.replace(/^([^+-]*)/, m => `${m}+${n}d${die[2]}`), name: `${a.name} ⚓` } : a;
  leyR15 = c.anchored.rank >= 15;
  try { return orig.apply(this, arguments); } finally { leyR15 = false; if (r.ctx.attack !== a && !r.damageDone) r.ctx.attack = a; }
})(rollCrawlerDamage);
applyDamage = (orig => function (t, amount, opts = {}) {
  if (!leyR15 || !t || !opts.type || !listOf(t.resist).includes(String(opts.type).toLowerCase())) return orig.apply(this, arguments);
  const keep = t.resist; t.resist = listOf(t.resist).filter(x => x !== String(opts.type).toLowerCase()).join(', ');
  try { const res = orig(t, amount, { ...opts, mult: num(opts.mult || 1) * .75 }); return `${res} (Leyline R15: Resistance only cuts a quarter)`; } finally { t.resist = keep; }
})(applyDamage);
act = (orig => function (name) { if (name === 'endCombat' || name === 'startCombat') state.tokens.forEach(t => { if (t.anchored) { delete t.anchored; } delete t.siphonUsed; }); return orig.apply(this, arguments); })(act);

// ----- the boxes: GM Inspect tab and the player's deck -----
rxHTML = (orig => function (t, deck) {
  let h = orig(t, deck); if (!t || t.kind !== 'crawler' || t.dead || t.dying != null) return h;
  const c = state.combat, boxes = [], busy = state.roll && !state.roll.revealed;
  const A = (k, extra = '') => deck ? `data-deck="rx" data-a="${k}" data-id="${t.id}" ${extra}` : `data-act="${k}" data-id="${t.id}" ${extra}`;
  const sr = rankIn(t, 'Spell Siphon');
  if (sr && reactPhase()) { const inc = incomingMagic(t), used = t.siphonUsed === combatKey();
    if (inc.length) boxes.push(`<div class="rxBox"><div class="rxH"><b>🌀 Spell Siphon</b><span class="muted small">Interrupt · 1 Action · once per fight · Int vs the attack's to-hit · absorb ${sr >= 15 ? 4 : sr >= 10 ? 3 : sr >= 5 ? 2 : 1}d8 + Int, half back as Mana</span></div>
      <div class="row"><select data-rx="sipDecl" class="grow">${inc.map(x => `<option value="${x.d.id}">${esc((tok(x.d.mobId) || {}).name || '')}: ${esc(x.d.attackName || '')}</option>`).join('')}</select><button class="sm pri" ${A('rxSiphon')} ${used || busy || num(t.actions) < 1 ? 'disabled' : ''}>${used ? 'Used this fight' : 'Siphon'}</button></div></div>`); }
  const ar = rankIn(t, 'Leyline Anchor');
  if (ar && (!c.active || c.step === 3 || c.quiet || t.anchored)) boxes.push(t.anchored
    ? `<div class="rxBox"><div class="rxH"><b>⚓ Anchored</b><span class="muted small">No moving · Spells +${anchorHit(ar)} to hit, +${anchorDice(ar)} base di${anchorDice(ar) > 1 ? 'ce' : 'e'}${ar >= 15 ? ' · Resistance only cuts a quarter' : ''}</span></div><div class="row"><span class="grow"></span><button class="sm" ${A('rxAnchorOff')}>Let go (free)</button></div></div>`
    : `<div class="rxBox"><div class="rxH"><b>⚓ Leyline Anchor</b><span class="muted small">Toggle · ${c.active && !c.quiet ? '1 Action' : 'free outside a fight'} · Move 0 while anchored · Spells +${anchorHit(ar)} to hit, +${anchorDice(ar)} base di${anchorDice(ar) > 1 ? 'ce' : 'e'}</span></div><div class="row"><span class="grow"></span><button class="sm pri" ${A('rxAnchor')} ${c.active && !c.quiet && num(t.actions) < 1 ? 'disabled' : ''}>Anchor</button></div></div>`);
  if (!boxes.length) return h;
  return h ? h.replace('<div class="rxWrap">', '<div class="rxWrap">' + boxes.join('')) : `<div class="rxWrap">${boxes.join('')}</div>`;
})(rxHTML);
rxParams = (orig => function (el) { const P = orig(el), box = el.closest('.rxBox') || document, s = box.querySelector('[data-rx="sipDecl"]'); if (s) P.sipDecl = s.value; return P; })(rxParams);
function sipAnchorDo(kind, t, P) { return kind === 'rxSiphon' ? doSiphon(t, P.sipDecl) : kind === 'rxAnchor' ? doAnchor(t, true) : kind === 'rxAnchorOff' ? doAnchor(t, false) : false; }
act = (orig => function (name, id, el) { if (['rxSiphon', 'rxAnchor', 'rxAnchorOff'].includes(name)) { const t = tok(id), P = el ? rxParams(el) : {}; return mutate(() => sipAnchorDo(name, t, P)); } return orig.apply(this, arguments); })(act);
handleRequest = (orig => function (m) { if (m && m.kind === 'rx' && ['rxSiphon', 'rxAnchor', 'rxAnchorOff'].includes(m.a)) { const t = deckClaimOK(m); if (t) mutate(() => sipAnchorDo(m.a, t, m.P || {})); return; } return orig(m); })(handleRequest);

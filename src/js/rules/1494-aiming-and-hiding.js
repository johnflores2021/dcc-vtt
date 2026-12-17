/* ---------- v.0309 (GM request): Aiming and Hide In Shadows ----------
   🎯 Aiming (p. Skills): on a Ranged Attack, the crawler can choose to aim: their Aiming Ranks are added to the Attack roll,
     but it's rolled with Disadvantage; on a hit, +1d4 damage (R5: 2d4, R10: 3d4, R15: 4d4). It's offered as a choice when the
     attack is clicked (the same pop-up as Magic Missile's Mana), on the deck and the GM screen: "🎯 Aim" or "Normal shot".
     The Skill is marked only when its Ranks are used.
   🌑 Hide In Shadows: stay still in heavy shadow or out of sight (R5: dim light is enough; R15: anywhere but bright light) and
     roll Dex + Rank against every Mob's Surprise (untrained: Disadvantage, unless a party member has it at R10+). Beat them
     all and the Mobs can't see you, even right next to you (area attacks still hit). Fail against a Mob that can see you and it
     spots you. In a fight it's a Check Action (1 Action, Step 4). You're seen again when you move (R15: a Step is fine),
     attack, cast or throw, or when the light changes and a Mob can see you. A 🌑 Hide hotkey on the deck (lit while hidden;
     tap it again to come out) and a button on the GM's crawler panel. The rolls go to 🙈 Hidden rolls. */
const AIM = 'Aiming', aimDice = r => 1 + (r >= 5) + (r >= 10) + (r >= 15);
const aimRangedAtk = k => !!k && (num(k.range, 5) > 5 || !!k.ammo) && !k.debuffOnly;
attackChoice({
  id: 'aim',
  match: (c, k) => rankOf(c, AIM) > 0 && aimRangedAtk(k),
  title: '🎯 Aim this shot?',
  about: 'Aiming: add your Aiming Ranks to the roll, but roll with Disadvantage. On a hit, extra damage.',
  options: c => { const r = rankOf(c, AIM); return [
    { key: 'aim', label: `🎯 Aim (+${r})`, sub: `Disadvantage · +${aimDice(r)}d4 damage on a hit`, aim: r },
    { key: 'std', label: 'Normal shot', sub: 'as normal', std: true }]; }
});
startRoll = (orig => function (opts) {
  const t = opts && tok(opts.crawlerId), pick = typeof ATK_PICK !== 'undefined' && ATK_PICK; // the choice is added further in, so read it from the pick
  if (!(opts && opts.kind === 'attack' && pick && pick.ch.id === 'aim' && pick.opt.key === 'aim' && t)) return orig.apply(this, arguments);
  const r = rankOf(t, AIM);
  const why = orig.call(this, { ...opts, mod: num(opts.mod) + r, modes: [...(opts.modes || []), 'dis'], modText: String(opts.modText || '').replace(/🎯 Aim \(\+\d+\): [^·]*(· )?/, '') + ` · Aiming R${r}: +${r}, Disadvantage`, ctx: { ...opts.ctx, aim: aimDice(r) } });
  if (!why) { const s = (t.skills || []).find(x => low(x.name) === low(AIM)); if (s) s.mark = true; if (state.roll && state.roll.parts) state.roll.parts.push({ label: 'Aiming', v: r }); }
  return why;
})(startRoll);
rollCrawlerDamage = (orig => function () {
  const r = state.roll, n = r && r.ctx && r.ctx.aim; if (!n || r.damageDone || !SUCCESS_TIERS.includes(r.tier)) return orig.apply(this, arguments);
  const x = rollExpr(`${n}d4`); if (!x) return orig.apply(this, arguments);
  const prev = r.playDmg; r.playDmg = num(prev) + x.total; let res;
  try { res = orig.apply(this, arguments); } finally { r.playDmg = prev; }
  if (r.dmg) { const i = (r.dmg.chips || []).findIndex(c => c.label === 'Called Play');
    if (i >= 0) { if (num(prev)) r.dmg.chips[i].v = num(prev); else r.dmg.chips.splice(i, 1); }
    r.dmg.dice = [...(r.dmg.dice || []), ...x.dice.map(d => ({ ...d, l: 'aim', tip: `Aiming: +${n}d4 on a hit` }))]; }
  for (let i = state.log.length - 1; i >= Math.max(0, state.log.length - 4); i--) if (/damage = /.test(state.log[i])) { state.log[i] = state.log[i].replace(/ \+ Called Play (\d+)/, num(prev) ? ` + Called Play ${prev} + Aiming ${n}d4 ${x.detail}` : ` + Aiming ${n}d4 ${x.detail}`); break; }
  return res;
})(rollCrawlerDamage);

// ===== 🌑 Hide In Shadows =====
const HIS = 'Hide In Shadows';
function hideSpotOK(t) {
  const rk = rankOf(t, HIS), lv = lightOf(t);
  if (lv === 'dark') return true; if (rk >= 5 && lv === 'dim') return true; if (rk >= 15 && lv !== 'bright') return true;
  return !state.tokens.some(m => m.kind === 'mob' && !m.dead && !m.hidden && inScene(m) && m.x != null && losOK(m, t)); // out of sight
}
function hideWhy(t) {
  if (!t || t.kind !== 'crawler' || t.dead || t.dying != null) return 'Pick a crawler who can act.';
  if (t.sneak && t.sneak.hide) return `${t.name} is already hidden.`;
  const c = state.combat; if (c.active && !c.quiet && c.round > 0) { if (c.step !== 3) return 'Hiding is a Check Action: Step 4 (Act).'; if (num(t.actions) < 1) return `${t.name} has no Actions left.`; }
  if (!hideSpotOK(t)) return `${t.name} needs heavy shadow or to be out of sight${rankOf(t, HIS) >= 5 ? ' (dim light works for you)' : ''}.`;
  return '';
}
function hideStart(t) {
  const why = hideWhy(t); if (why) return why;
  const c = state.combat; if (c.active && !c.quiet && c.round > 0) t.actions = num(t.actions) - 1;
  const rk = rankOf(t, HIS), helped = !rk && state.tokens.some(o => o.kind === 'crawler' && o !== t && !o.dead && rankOf(o, HIS) >= 10);
  const mobs = state.tokens.filter(m => m.kind === 'mob' && !m.dead && !m.hidden && !m.mindControl && inScene(m) && m.x != null);
  const r = throwD20(stunMode(t, !rk && !helped ? 'dis' : 'normal')), total = r.kept + rk + statMod(st(t, 'dex'));
  const beat = m => r.kept !== 1 && (r.kept === 20 || total >= surpriseOf(m));
  const seers = mobs.filter(m => mobSeesCrawler(m, { ...t, sneak: false })), caught = seers.filter(m => !beat(m));
  if (typeof hiddenLog === 'function') hiddenLog('stealth', { who: t, label: `Hide In Shadows (Dex${rk ? ' + Rank ' + rk : ' untrained'} vs Surprise)`, total, nat: r.kept, ok: !caught.length, dis: !rk && !helped,
    detail: mobs.length ? mobs.map(m => `${m.name} ${beat(m) ? 'fooled' : 'not fooled'} (vs ${surpriseOf(m)})${seers.includes(m) ? '' : ', out of sight'}`).join(', ') : 'no Mobs around' });
  try { if (rk) markSkill(t, HIS); } catch (e) {}
  if (caught.length) {
    log(`🌑 ${t.name} tries to Hide In Shadows (${total}) but ${caught[0].name}${caught.length > 1 ? ' and others' : ''} still see${caught.length > 1 ? '' : 's'} them.`);
    celebrate('🌑 HIDE FAILED', [`${caught[0].name} saw ${t.name}`], '#94a3b8'); deckNote(t, `🌑 Hide failed: ${caught[0].name} still sees you.`);
    if (caught.some(m => m.unaware)) sneakCaught(t, caught.filter(m => m.unaware));
    return '';
  }
  // hidden: every Mob here has had its look (no more rolls while you stay put); Mobs already fighting lose track of you too
  const vs = {}; mobs.forEach(m => { vs[m.id] = 'near'; });
  t.sneak = { vs, lost: mobs.filter(m => !m.unaware).map(m => m.id), hide: { x: t.x, y: t.y, rank: rk } };
  log(`🌑 ${t.name} hides in the shadows (${total}): the Mobs can't see them while they stay put.`);
  try { floatText(t, '🌑 HIDDEN', '#a5b4fc'); } catch (e) {} deckNote(t, '🌑 Hidden. Moving, attacking, casting or throwing gives you away.');
  return '';
}
function hideEnd(t, why) { if (!t || !t.sneak || !t.sneak.hide) return; delete t.sneak; log(`🌑 ${t.name} ${why}: visible again.`); try { floatText(t, 'SEEN', '#fca5a5'); } catch (e) {} }
// what gives you away
tidy = (orig => function () {
  const r = orig.apply(this, arguments); if (IS_PLAYER) return r;
  for (const t of state.tokens) { const h = t.kind === 'crawler' && t.sneak && t.sneak.hide; if (!h) continue;
    const moved = Math.max(Math.abs(t.x - h.x), Math.abs(t.y - h.y));
    if (moved > (h.rank >= 15 ? 2 : 0)) hideEnd(t, 'leaves cover');
    else if (!hideSpotOK(t) && state.tokens.some(m => m.kind === 'mob' && !m.dead && !m.hidden && inScene(m) && mobSeesCrawler(m, { ...t, sneak: false }))) hideEnd(t, 'is out of the shadows');
  }
  return r;
})(tidy);
startRoll = (orig => function (opts) { const t = opts && tok(opts.crawlerId), was = t && t.sneak && t.sneak.hide; const why = orig.apply(this, arguments);
  if (!why && was && opts.kind === 'attack') hideEnd(t, 'attacks'); return why; })(startRoll);
useHotbar = (orig => function (t) { const was = t && t.sneak && t.sneak.hide, r = orig.apply(this, arguments); if (r !== false && was && tok(t.id) && t.sneak) hideEnd(t, 'acts'); return r; })(useHotbar);
expThrow = (orig => function (t) { const was = t && t.sneak && t.sneak.hide, r = orig.apply(this, arguments); if (!r && was) hideEnd(t, 'throws'); return r; })(expThrow);
// buttons: deck hotkey (1490) and the GM's crawler panel
handleRequest = (orig => function (m) {
  if (m && m.kind === 'deckHide') { const t = deckClaimOK(m); if (!t) return; let why = ''; mutate(() => { why = m.off ? (hideEnd(t, 'comes out of hiding'), '') : hideStart(t); if (why) return false; }); if (why) { deckNote(t, why); commit(); } return; }
  return orig.apply(this, arguments);
})(handleRequest);
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('[data-hide]'); if (!b || b.disabled) return; ev.stopImmediatePropagation(); ev.preventDefault();
  const off = b.dataset.hide === 'off';
  if (IS_DECK) return dkSend('deckHide', { off });
  const t = tok(b.dataset.cid); let why = ''; mutate(() => { why = off ? (hideEnd(t, 'comes out of hiding'), '') : hideStart(t); if (why) return false; }); if (why) toast(why);
}, true);
spellActionRowsHTML = (orig => function (t) {
  const h = orig.apply(this, arguments); if (IS_PLAYER || (sUI.atkTab || 'hot') !== 'hot' || !t || !rankOf(t, HIS) || t.dead) return h;
  const on = t.sneak && t.sneak.hide, why = on ? '' : hideWhy(t);
  return `<div class="rxBox"><div class="rxH"><b>🌑 Hide In Shadows${on ? ' · HIDDEN' : ''}</b><span class="muted small">R${rankOf(t, HIS)} · Dex vs every Mob's Surprise</span><span class="grow"></span>
    <button class="sm ${on ? '' : 'pri'}" data-hide="${on ? 'off' : 'on'}" data-cid="${t.id}" ${why ? `disabled title="${esc(why)}"` : ''}>${on ? 'Come out' : '🌑 Hide'}</button></div>${why ? `<div class="muted small">${esc(why)}</div>` : ''}</div>` + h;
})(spellActionRowsHTML);

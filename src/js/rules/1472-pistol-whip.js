/* ---------- v.0287 (GM request): 🔫 Pistol Whip, a home-brew melee Skill ----------
   In the skill list (Homebrew, learnable; nobody starts with it): needs a Handgun-skill weapon in hand, Str, 5 ft,
   1d6 + Str Bludgeoning; +1d6 at Ranks 5, 10, 15; Rank 10: the target gains Woozy. It uses no ammunition and works with an empty
   gun (only shots need a loaded gun or jam). Being melee, it has none of the ranged-in-melee Disadvantage.
   • Animation: a lunge and a swing with a 💥 WHAP! on a hit (not the gunshot); the hit lands on the swing.
   • Rank 15: on a hit, a free Handgun shot at the same target is ready for the rest of that Act step: no Action, and no
     ranged-in-melee Disadvantage. The crawler just uses their Handgun attack on that target (the deck says so). */
const isWhip = n => /\bpistol whip\b/i.test(String(n || ''));
pushVfx = (orig => function (src, dst, opts = {}) {
  if (!isWhip(opts.name) || opts.type) return orig.apply(this, arguments);
  const r = orig(src, dst, { ...opts, type: 'slash' });
  if (!opts.miss && dst && src !== dst && !state.fxOff) floatText(dst, '💥 WHAP!', '#fbbf24');
  return r;
})(pushVfx);
dmgImpactMs = (orig => function (d) { if (d && !state.fxOff && isWhip(d.name)) return 260; return orig.apply(this, arguments); })(dmgImpactMs);
// ----- Rank 15: the free follow-up shot -----
const whipFollowOn = (c, tgtId) => { const f = c && c.whipFollow, s = state.combat; return !!(f && s.active && f.round === s.round && s.step === 3 && (!tgtId || f.target === tgtId)); };
rollCrawlerDamage = (orig => function () {
  const r = state.roll, a = r && r.ctx && r.ctx.attack, c = r && tok(r.crawlerId), res = orig.apply(this, arguments);
  if (c && a && isWhip(a.name) && num(a.rank) >= 15 && r.damageDone && SUCCESS_TIERS.includes(r.tier) && state.combat.active) {
    const t = tok(r.ctx.targetId); c.whipFollow = { target: r.ctx.targetId, round: state.combat.round };
    log(`🔫 ${c.name} can follow up with a free Handgun shot at ${t ? t.name : 'the target'} (no Action, no ranged-in-melee Disadvantage).`);
    deckNote(c, `🔫 Follow-up ready: your Handgun attack on ${t ? t.name : 'that target'} is free this step, and no Disadvantage up close.`);
  }
  return res;
})(rollCrawlerDamage);
let whipFreeShot = false;
rangedInMeleeNote = (orig => function (c, a) { if (whipFreeShot) return ''; return orig.apply(this, arguments); })(rangedInMeleeNote);
act = (orig => function (name, id, el) {
  if (name !== 'inspAttack') return orig.apply(this, arguments);
  const c = tok(id), k = c && el && el.dataset && crawlerAttacks(c)[num(el.dataset.k)], tg = el && el.dataset && el.dataset.tgt;
  if (!c || !k || !isGunAttack(k) || !whipFollowOn(c, tg)) return orig.apply(this, arguments);
  const had = num(c.actions), before = state.roll; c.actions = had + 1; whipFreeShot = true; // the shot costs no Action
  try { orig.apply(this, arguments); } finally { whipFreeShot = false; }
  const fired = state.roll && state.roll !== before && state.roll.crawlerId === c.id && state.roll.kind === 'attack';
  c.actions = fired ? Math.min(had, num(c.actions)) : had;
  if (fired) { delete c.whipFollow; log(`🔫 ${c.name}'s follow-up shot is free.`); commit(); }
})(act);
nextStep = (orig => function () { const r = orig.apply(this, arguments); for (const t of state.tokens) if (t.whipFollow && !whipFollowOn(t)) delete t.whipFollow; return r; })(nextStep);

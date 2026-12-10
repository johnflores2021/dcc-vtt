/* ---------- v.0282 (GM request): everyone can throw a punch ----------
   Unarmed Combat is always there as a 1 Action Attack (it counts as on the ⚡ Hotlist, see 1295). A crawler without the Skill
   still gets it, untrained: Rank 0, rolled with Disadvantage (p. 58), like any other untrained Attack. */
crawlerAttacks = (orig => function (t, noSwap) {
  const a = orig.apply(this, arguments); if (!t || t.kind !== 'crawler' || t.pet) return a;
  if (a.some(k => /^unarmed combat\b/i.test(k.name || ''))) return a;
  const u = typeof untrainedAttack === 'function' && untrainedAttack(t, 'Unarmed Combat'); if (!u) return a;
  return [...a, { ...u, name: 'Unarmed Combat (untrained)' }];
})(crawlerAttacks);

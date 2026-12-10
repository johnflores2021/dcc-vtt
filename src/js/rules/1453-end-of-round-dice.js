/* ---------- v.0258 (rules audit): Rank damage dice that land at the end of the round ----------
   Shock Treatment (Rank 10+): "add 1 Rank damage die (Electric) at the end of the round". A hit now leaves the target
   crackling (⚡ on its card in the log); in Step 5 (Clean Up) it takes the Rank die as Electric damage. Out of a fight it lands
   straight away. Before, the die was added to the hit itself. */
rollCrawlerDamage = (orig => function () {
  const r = state.roll, a = r && r.ctx && r.ctx.attack, was = r && r.damageDone, res = orig.apply(this, arguments);
  if (r && !was && r.damageDone && a && num(a.endDie) > 0 && a.rankDie) {
    const t = tok(r.ctx.targetId), c = tok(r.crawlerId); if (t && !t.dead) {
      const e = { id: uid(), targetId: t.id, die: a.rankDie, n: num(a.endDie), type: 'Electric', by: c ? c.name : '', what: String(a.name || '').replace(/ \(Spell\)$/, '') };
      if (state.combat.active) { (state.endDice = state.endDice || []).push(e); log(`⚡ ${t.name} crackles: ${e.what} deals ${e.n > 1 ? e.n + '× ' : ''}${e.die} Electric at the end of the round.`); }
      else endDieLand(e);
    }
  }
  return res;
})(rollCrawlerDamage);
function endDieLand(e) {
  const t = tok(e.targetId); if (!t || t.dead) return;
  const rolls = Array.from({ length: e.n }, () => rollExpr(e.die)).filter(Boolean), tot = rolls.reduce((x, y) => x + y.total, 0);
  log(`⚡ ${e.what}${e.by ? ` (${e.by})` : ''}: ${t.name} takes ${rolls.map(x => x.detail).join(' + ')} = ${tot} Electric at the end of the round.`);
  log(applyDamage(t, tot, { type: 'Electric' }));
}
cleanUp = (orig => function () {
  const list = (state.endDice || []).slice(); state.endDice = [];
  for (const e of list) try { endDieLand(e); } catch (x) { console.warn(x); }
  return orig.apply(this, arguments);
})(cleanUp);
startCombat = (orig => function () { state.endDice = []; return orig.apply(this, arguments); })(startCombat);

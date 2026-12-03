/* ---------- v.0119: mishaps are picked at random when a Major or Critical Fail attack is revealed (the GM can Undo) ----------
   Plus the pieces two of the new Critical Fail mishaps need: "Wide open" Advantage that wears off, and clearing an Ammo jam. */
revealRoll = (orig => function () {
  const res = orig.apply(this, arguments), r = state.roll;
  if (res !== false && r && r.revealed && r.kind === 'attack' && MISHAPS[r.tier] && !r.mishapDone && !IS_PLAYER) {
    const o = mishapOptions(r); if (o.length) { const pick = o[Math.floor(Math.random() * o.length)]; applyMishap(r, pick.id); r.mishapDone = `${pick.name} (random)`; }
  }
  return res;
})(revealRoll);
cleanUp = (orig => function () { const r = orig.apply(this, arguments); for (const t of state.tokens) if (t.edgeAuto != null && state.combat.round >= t.edgeAuto) { t.edge = 'none'; delete t.edgeAuto; log(`${t.name}'s Advantage (Wide open) wears off.`); } return r; })(cleanUp);
function jamOf(c, k) { if (!c || !k) return null; const it = (k.itemId && itemOf(c, k.itemId)) || (k.swapId && itemOf(c, k.swapId)); return it && it.jammed ? it : null; }
act = (orig => function (name, id, el) {
  if ((name === 'inspAttack' || name === 'rollAttack') && !IS_PLAYER) {
    const c = tok(name === 'inspAttack' ? id : (id || state.sel.attacker)), k = c && crawlerAttacks(c)[num(el && el.dataset && el.dataset.k)], it = jamOf(c, k);
    if (it) {
      if (state.combat.active && num(c.actions) < 1) { toast(`${c.name}'s ${it.name} is jammed, and clearing it takes an Action.`); return; }
      if (!fromDeckReq && !confirm(`${c.name}'s ${it.name} is jammed.\n\nClearing it takes 1 Action (no attack this time). Clear it now?`)) return;
      mutate(() => { if (state.combat.active) c.actions--; delete it.jammed; log(`🔧 ${c.name} clears the jam in ${it.name}${state.combat.active ? ' (1 Action)' : ''}.`); });
      if (fromDeckReq) deckNote(c, `You cleared the jam in ${it.name} (1 Action). Attack again when ready.`);
      return;
    }
  }
  return orig.apply(this, arguments);
})(act);
if (IS_DECK) { const g = deckSend; deckSend = function (kind, extra) {
  if (kind === 'deckAtk') { const c = tok(deckClaim()), k = c && crawlerAttacks(c)[num(extra && extra.k)], it = jamOf(c, k); if (it && !confirm(`Your ${it.name} is jammed. Clearing it takes 1 Action (no attack this time). Clear it now?`)) { renderDeck(); return; } }
  return g.apply(this, arguments); }; }

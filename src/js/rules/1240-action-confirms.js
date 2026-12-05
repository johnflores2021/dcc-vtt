/* ---------- v.0113 (bug notes): "are you sure?" before spending Actions ----------
   1. Moving on to Step 5 (Clean Up) while crawlers still have Actions: the GM confirms.
   2. Things that quietly spend an Action (Hotlist use, Retrieve, readying a Spell, handing an item over, a heal):
      only the person who clicks is asked. A deck asks its player before sending; the GM is never asked about a deck's request. */
function actionCostText(t, kind, a) { // what this spends an Action on, or '' if it's free right now
  const c = state.combat; if (!c || !c.active || !t || t.kind !== 'crawler') return '';
  a = a || {};
  if (kind === 'deckHot' || kind === 'hbUse') {
    const h = (t.hotbar || [])[num(a.k)]; if (!h) return '';
    if (h.type === 'spell') return `Casting ${h.ref}`;
    if (h.type === 'skill') return `Using ${h.ref}`;
    const it = itemOf(t, h.ref); return `Using ${it ? it.name : 'that item'}`;
  }
  if (kind === 'deckHotSet') { const p = hotPickParse(a.v); return p.type === 'spell' ? `Readying ${p.ref} on the Hotlist` : ''; }
  if (kind === 'invToBar' || kind === 'spToBar') return kind === 'spToBar' ? `Readying ${a.ref} on the Hotlist` : `Retrieving ${(itemOf(t, a.ref) || {}).name || 'that item'} to the Hotlist`;
  if (kind === 'inv') {
    const it = a.itemId ? itemOf(t, a.itemId) : null, nm = it ? it.name : 'that item';
    if (a.op === 'hot') return `Retrieving ${nm} to the Hotlist`;
    if (a.op === 'equip' && it && it.slot === 'hand') return `Taking ${nm} into a hand`;
    if (a.op === 'use' && it && (t.hotbar || []).some(x => x && x.type === 'item' && x.ref === it.id)) return `Using ${nm}`;
    if (a.op === 'give') return `Handing ${nm} over`;
    return '';
  }
  if (kind === 'deckHeal') return `Casting ${a.spell || 'a heal'}`;
  return '';
}
function actionConfirm(t, what) {
  if (!what || !t || num(t.actions) < 1) return true; // with no Actions left the GM side refuses with its own message
  return confirm(`${what} uses 1 Action. ${t.name} has ${t.actions} left.\n\nGo ahead?`);
}
if (IS_DECK) {
  const guard = send => function (kind, extra) {
    const t = tok(deckClaim()), what = actionCostText(t, kind, extra);
    if (what && !actionConfirm(t, what)) { renderDeck(); return; }
    return send.apply(this, arguments);
  };
  deckSend = guard(deckSend);
  dkSend = guard(dkSend);
}
act = (orig => function (name, id, el) {
  if (!IS_DECK && !IS_PLAYER) {
    if (name === 'nextStep' && state.combat.active && state.combat.step === 3 && !state.combat.setup) {
      const left = state.tokens.filter(t => t.kind === 'crawler' && inScene(t) && !t.dead && t.dying == null && num(t.actions) > 0);
      if (left.length && !confirm(`Still have Actions:\n${left.map(t => `• ${t.name}: ${t.actions}`).join('\n')}\n\nGo to Step 5 (Clean Up) anyway? Unused Actions are lost.`)) return;
    }
    const t = typeof sUI !== 'undefined' && tok(sUI.id);
    if (t && (name === 'hbUse' || name === 'invToBar' || name === 'spToBar')) {
      const what = actionCostText(t, name, name === 'hbUse' ? { k: id } : { ref: id });
      if (what && !actionConfirm(t, what)) return;
    }
  }
  return orig.apply(this, arguments);
})(act);

/* v.0113 (bug note): no attacking what your crawler can't see. Decks only list targets in line of sight;
   the GM double-checks a deck's attack request so an old screen can't attack through a wall. */
handleRequest = (orig => function (m) {
  if (m && m.kind === 'deckAtk') {
    const t = tok(m.crawlerId || m.id), tg = tok(m.target);
    if (t && tg && t.kind === 'crawler' && !losOK(t, tg)) { deckNote(t, `${t.name} can't see that target from here.`); return; }
  }
  return orig(m);
})(handleRequest);

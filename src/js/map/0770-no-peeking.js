/* ---------- v.0045: no peeking — the TV only sees a move once it's dropped legally; exploration moves respect walls; every random crawler gets a starter kit ---------- */
// While a token (or the party token) is being dragged, the TV keeps getting it at its starting square: fog, lit squares and
// visible mobs don't change until the drop is accepted. An illegal drop snaps back and the TV never saw it.
broadcast = (orig => function (msg) {
  let dg = null; try { dg = drag; } catch (e) {}
  if (!msg || msg.t !== 'state' || !dg || !dg.moved || !dg.start) return orig(msg);
  const hold = [];
  if (dg.partyTok) { hold.push([state.party, state.party.x, state.party.y]); state.party.x = dg.start.x; state.party.y = dg.start.y; }
  else { const t = tok(dg.id); if (t) { hold.push([t, t.x, t.y]); t.x = dg.start.x; t.y = dg.start.y;
    (dg.party || []).forEach(p => { const o = tok(p.id); if (o) { hold.push([o, o.x, o.y]); o.x = dg.start.x + p.ox; o.y = dg.start.y + p.oy; } }); } }
  try { return orig(msg); } finally { hold.forEach(([o, x, y]) => { o.x = x; o.y = y; }); }
})(broadcast);

// The GM's own fog also stays put until the drop (same as the TV), which also lets the sight calculation be reused every frame
litCells = (orig => function () {
  let dg = null; try { dg = drag; } catch (e) {}
  if (!dg || !dg.moved || !dg.start) return orig();
  const hold = [];
  if (dg.partyTok) { hold.push([state.party, state.party.x, state.party.y]); state.party.x = dg.start.x; state.party.y = dg.start.y; }
  else { const t = tok(dg.id); if (t) { hold.push([t, t.x, t.y]); t.x = dg.start.x; t.y = dg.start.y; (dg.party || []).forEach(p => { const o = tok(p.id); if (o) { hold.push([o, o.x, o.y]); o.x = dg.start.x + p.ox; o.y = dg.start.y + p.oy; } }); } }
  try { return orig(); } finally { hold.forEach(([o, x, y]) => { o.x = x; o.y = y; }); }
})(litCells);
// Exploration: a crawler can't be dropped where walls make the square unreachable (Alt drops anyway, as in combat)
moveRules = (orig => function (t, d, alt) {
  if (state.mode === 'combat' || alt || !t || t.kind !== 'crawler' || !d || !d.start) return orig(t, d, alt);
  const to = { x: Math.round(t.x), y: Math.round(t.y) }, from = { x: Math.round(d.start.x), y: Math.round(d.start.y) };
  if ((to.x !== from.x || to.y !== from.y) && !findPath(t, from, to)) { t.x = d.start.x; t.y = d.start.y; (d.party || []).forEach(p => { const o = tok(p.id); if (o) { o.x = d.start.x + p.ox; o.y = d.start.y + p.oy; } });
    toast(`${t.name} can't get there: walls or closed doors are in the way. (Hold Alt to place anyway.)`); return false; }
  return orig(t, d, alt);
})(moveRules);
function partyPathOK(from, to) { // the folded party token moves like one crawler
  const c = state.tokens.find(t => t.kind === 'crawler' && !t.dead); if (!c) return true;
  return !!findPath({ ...c, x: from.x, y: from.y, size: 1 }, from, to);
}

// Every random crawler (Random crawler, Add crawler, Reroll) starts with torches, healing potions, or both
function giveStarterKit(t) {
  if (!t || !Array.isArray(t.inventory)) return t;
  t.inventory = t.inventory.filter(i => !i.starter); t.hotbar = (t.hotbar || []).map(h => h && h.type === 'item' && !t.inventory.some(i => i.id === h.ref) ? null : h);
  const r = Math.random(), give = (it, hot) => { const x = normItem({ id: uid(), starter: true, ...it }); t.inventory.push(x); if (hot && t.hotbar) { const i = t.hotbar.findIndex(h => !h); if (i >= 0) t.hotbar[i] = { type: 'item', ref: x.id }; } };
  if (r < .67) give({ name: 'Torches', slot: 'none', consumable: true, qty: 2 + Math.floor(Math.random() * 4), notes: 'Bright light 20 ft, dim light 20 ft more. Burns about an hour.' }, false);
  if (r > .33) give({ name: 'Healing Potion', slot: 'none', consumable: true, qty: 1 + Math.floor(Math.random() * 3), notes: 'Heals 5 Health Bar slots.' }, true);
  return t;
}
generateCrawler = (orig => function (t) { const r = orig(t); giveStarterKit(t); return r; })(generateCrawler);


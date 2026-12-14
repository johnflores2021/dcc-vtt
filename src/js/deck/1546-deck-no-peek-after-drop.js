/* ---------- v.0345 (table bug): no peeking after a deck drop ----------
   A player dropping their token on the deck used to see the fog lift around the drop square for a moment, before the GM's answer
   snapped a refused move back. Now the deck's sight (fog, lit squares, doors) stays at the start square until the GM's next
   update arrives, whatever it says. If no update comes within a few seconds, the token goes back to where it started.
   Also, with fog on, players are only sent the map objects (chests, encounter markers, …) on squares they have seen. */
let dkPend = null;
function dkPendSet(d) {
  if (!IS_DECK || !d || !d.start) return;
  dkPend = { id: d.id, partyTok: !!d.partyTok, start: { ...d.start }, party: (d.party || []).map(p => ({ ...p })) };
  clearTimeout(dkPendSet.h);
  dkPendSet.h = setTimeout(() => { if (!dkPend) return; const p = dkPend; dkPend = null; try { dkRevert(p); renderBoard(); } catch (e) {} }, 5000);
}
function dkPendHold(fn) { // run fn with the pending move's token(s) back on the start square
  const p = dkPend; if (!p) return fn();
  const hold = [];
  if (p.partyTok) { if (state.party) { hold.push([state.party, state.party.x, state.party.y]); state.party.x = p.start.x; state.party.y = p.start.y; } }
  else { const t = tok(p.id); if (t) { hold.push([t, t.x, t.y]); t.x = p.start.x; t.y = p.start.y;
    p.party.forEach(q => { const o = tok(q.id); if (o) { hold.push([o, o.x, o.y]); o.x = p.start.x + q.ox; o.y = p.start.y + q.oy; } }); } }
  try { return fn(); } finally { hold.forEach(([o, x, y]) => { o.x = x; o.y = y; }); }
}
if (IS_DECK) {
  litCells = (orig => function () { return dkPendHold(() => orig.apply(this, arguments)); })(litCells);
  lightLitCells = (orig => function () { return dkPendHold(() => orig.apply(this, arguments)); })(lightLitCells);
  handleMsg = (orig => function (m) { if (m && m.t === 'state' && dkPend) { dkPend = null; clearTimeout(dkPendSet.h); } return orig.apply(this, arguments); })(handleMsg);
}
playerState = (orig => function () {
  const s = orig.apply(this, arguments);
  try {
    if (state.fog && state.fog.on && Array.isArray(s.objects)) {
      const seen = new Set(state.fog.explored || []); litCells().forEach(k => seen.add(k));
      s.objects = s.objects.filter(o => seen.has(CK(Math.floor(num(o.x)), Math.floor(num(o.y)))));
    }
  } catch (e) { console.warn('objects in fog', e); }
  return s;
})(playerState);

/* ---------- v.0402 (GM request): trap rolls stay secret until the trap stops mattering ----------
   A Spot or Disarm check on a trap (set up from the trap's panel) used to show on everyone's roll card, trap name and all, so a
   missed Spot gave the trap away. Now:
   • the roll card for it shows on the GM screen only: the TV and the decks don't get it (no card, no "Rolling" badge);
   • it goes in the GM's 🙈 Hidden rolls list under 🔍 Traps, like the passive Detect Trap rolls;
   • once the trap no longer matters (disarmed, sprung, or spotted, so it's on the map for everyone) the roll is let through to
     the players' roll history, with its original time.
   Trap Evades when a trap goes off were never secret (it has sprung) and still show as usual. */
const trapSecret = id => { const o = (state.objects || []).find(x => x.id === id), tr = o && o.trap; return !!(tr && tr.armed && !tr.detected && !tr.sprungAt); };
trapSpring = (orig => function (o) { try { if (o && o.trap) o.trap.sprungAt = Date.now(); } catch (e) {} return orig.apply(this, arguments); })(trapSpring);
// tag the check the trap panel sets up, so its roll knows which trap it's about
if (!IS_PLAYER) {
  act = (orig => function (name, id, el) {
    const res = orig.apply(this, arguments);
    if (name === 'trapCheck' && ck && ck.label) { const o = (typeof objById === 'function' && objById(selObj)) || null; if (o && o.trap) { ck.trapId = o.id; ck.trapLabel = ck.label; } }
    return res;
  })(act);
  startRoll = (orig => function (o) {
    if (o && ck && ck.trapId && o.crawlerId === ck.who && String(o.label || '').startsWith(ck.trapLabel)) { o.ctx = { ...(o.ctx || {}), trapCheck: ck.trapId }; ck.trapId = ''; }
    return orig.apply(this, arguments);
  })(startRoll);
  revealRoll = (orig => function () {
    const res = orig.apply(this, arguments), r = state.roll;
    try { if (r && r.revealed && r.ctx && r.ctx.trapCheck && !r.ctx.trapLogged) { r.ctx.trapLogged = true; const c = tok(r.crawlerId);
      hiddenLog('trap', { who: c, label: r.label, total: r.total, dc: r.dc, nat: r.nat, ok: SUCCESS_TIERS.includes(r.tier), dis: r.mode === 'dis', detail: r.tier });
      state.trapRollsHeld = (state.trapRollsHeld || []).concat({ id: r.id, at: Date.now(), trap: r.ctx.trapCheck, crawlerId: r.crawlerId, label: r.label, nat: r.nat, total: r.total, tier: r.tier, mode: r.mode }).slice(-40); } } catch (e) { console.warn('trap roll', e); }
    return res;
  })(revealRoll);
}
playerState = (orig => function () {
  const s = orig.apply(this, arguments);
  if (s.roll && s.roll.ctx && s.roll.ctx.trapCheck && trapSecret(s.roll.ctx.trapCheck)) s.roll = null; // players don't see it happen
  s.trapRollsOut = (state.trapRollsHeld || []).filter(x => !trapSecret(x.trap)).map(({ trap, ...x }) => x); delete s.trapRollsHeld;
  return s;
})(playerState);
// deck: released trap rolls join the history at the time they were rolled
if (IS_DECK) renderDeck = (orig => function () {
  try { (state.trapRollsOut || []).forEach(x => {
    const key = 'trap:' + x.id; if (dkRollHist.some(h => h.key === key)) return; const c = tok(x.crawlerId);
    dkRollHist.push({ key, at: x.at, who: c ? c.name : '?', cid: x.crawlerId, enemy: false, label: x.label, nat: x.nat, total: x.total, tier: x.tier, mode: x.mode });
    dkRollHist.sort((a, b) => num(b.at) - num(a.at)); dkRollHist = dkRollHist.slice(0, 30); try { sessionStorage.setItem(DK_ROLL_HIST_KEY, JSON.stringify(dkRollHist)); } catch (e) {}
  }); } catch (e) {}
  return orig.apply(this, arguments);
})(renderDeck);

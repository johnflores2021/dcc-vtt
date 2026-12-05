/* ---------- v.0157 TEMPORARY (GM request, for testing): 🎯 Test Nat 20 on the GM's roll card ----------
   Turns the open roll's kept die (or the first Evade row's) into a 20 and replays it like a reroll on every screen, so you can
   watch the Natural 20 finish. It doesn't spend AI Favor. Delete this file to remove the button. */
rollControlsHTML = (orig => function () {
  const h = orig.apply(this, arguments), r = state.roll; if (!r || IS_PLAYER) return h;
  const btn = `<div class="row rcTest"><button class="sm" data-act="testNat20" title="Testing: make the kept die a 20 and replay it">🎯 Test Nat 20</button></div>`;
  return h ? h.replace('<div class="rcCtl">', '<div class="rcCtl">' + btn) : `<div class="rcCtl">${btn}</div>`;
})(rollControlsHTML);
act = (orig => function (name, id, el) {
  if (name !== 'testNat20') return orig.apply(this, arguments);
  const r = state.roll; if (!r) return;
  mutate(() => {
    if (r.batch) {
      const k = (r.items || []).find(x => state.evades[x]), e = k && state.evades[k]; if (!e) return false;
      const i = Math.max(0, e.dice.indexOf(e.nat)), was = e.dice[i]; e.dice = e.dice.slice(); e.dice[i] = 20; e.nat = 20; e.total = 20 + num(e.mod); e.tier = tierOf(e.nat, e.total, e.dc);
      let slot = 0; for (const x of r.items) { if (x === k) break; slot += ((state.evades[x] || {}).dice || []).length; }
      r.rerollPick = { slot: slot + i, key: k, n: uid(), was, now: 20 };
    } else {
      const i = Math.max(0, r.dice.indexOf(r.kept)), was = r.dice[i]; r.dice = r.dice.slice(); r.dice[i] = 20; r.kept = r.nat = 20;
      r.total = 20 + num(r.mod) + (r.intervene || []).reduce((a, b) => a + num(b.v), 0); if (r.revealed) r.tier = tierOf(r.nat, r.total, r.dc);
      r.rerollPick = { slot: i, n: uid(), was, now: 20 };
    }
    log('🎯 (test) The kept die is set to a Natural 20.');
  });
})(act);

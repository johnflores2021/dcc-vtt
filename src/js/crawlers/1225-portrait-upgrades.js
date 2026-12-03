/* ---------- v.0105: a random crawler's portrait grows with them ----------
   Portraits that come in versions (rc_kyle → rc_kyle_mid → rc_kyle_high) follow the crawler's Level: 1-14 street clothes,
   15-50 geared up, 51+ the top version if there is one. It switches by itself whenever their Level crosses a tier (up or down).
   Only portraits the app handed out: once the GM picks a different picture for a crawler, it's left alone. */
givePortrait = (orig => function (t, level) { orig(t, level); if (t) t.portraitAuto = t.art; })(givePortrait);
function portraitFor(base, lv) {
  const tiers = [base, base + '_mid', base + '_high'], want = lv <= LOW_LEVEL_MAX ? 0 : lv <= MID_LEVEL_MAX ? 1 : 2;
  for (let i = want; i >= 0; i--) if (tokenArt[tiers[i]]) return tiers[i];
  return tokenArt[base] ? base : '';
}
tidy = (orig => function () {
  orig(); if (IS_PLAYER) return;
  for (const t of state.tokens) {
    if (t.kind !== 'crawler' || !t.art || !/^rc_/.test(t.art)) continue;
    if (t.portraitAuto == null) t.portraitAuto = t.art; // crawlers rolled before this version
    if (t.portraitAuto !== t.art) continue; // the GM chose this picture: leave it
    const base = t.art.replace(/_(mid|high)$/, ''), next = portraitFor(base, num(t.level, 1));
    if (next && next !== t.art) { const up = /_high$/.test(next) || (/_mid$/.test(next) && !/_high$/.test(t.art)); t.art = next; t.portraitAuto = next; log(`✨ ${t.name}'s look ${up ? 'levels up' : 'changes back'} (Level ${t.level}).`); }
  }
})(tidy);

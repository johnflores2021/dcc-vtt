/* v.0206: pending injuries land when combat ends, and show on the crawler meanwhile */
tidy = (orig => function () { // however combat ends (End combat, switching to Explore), waiting injuries land
  const r = orig.apply(this, arguments);
  if (!IS_PLAYER && !state.combat.active && state.tokens.some(t => t.injLater && t.injLater.length)) injuriesLand();
  return r;
})(tidy);
tipHTML = (orig => function (kind, key) {
  if (kind === 'inj') return `<b>${esc(key)} after combat</b><div>Lands when combat ends (core rulebook: injuries hit once the adrenaline wears off). Until then no penalty.</div>`;
  return orig.apply(this, arguments);
})(tipHTML);
const injLaterChips = t => (t.injLater || []).map(n => `<span class="chip" data-tip="inj:${esc(n)}" style="opacity:.75;border-style:dashed">⏳ ${esc(n)} after combat</span>`).join('');
inspDebuffs = (orig => function (t) { return orig.apply(this, arguments) + (t.injLater && t.injLater.length ? `<div class="row small" style="gap:4px;flex-wrap:wrap">${injLaterChips(t)}</div>` : ''); })(inspDebuffs);

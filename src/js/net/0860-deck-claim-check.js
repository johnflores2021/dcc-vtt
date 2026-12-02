/* ---------- v.0048: every deck request must come from the deck that claimed that crawler ---------- */
handleRequest = (orig => function (m) {
  if (!m || typeof m !== 'object') return;
  if (m.kind === 'claim' || m.kind === 'unclaim') return orig(m);
  const t = tok(m.crawlerId), cl = t && (state.claims || {})[t.id];
  if (!t || t.kind !== 'crawler' || !cl || !m.dev || cl.dev !== m.dev) return; // unclaimed, or another deck's crawler: ignore it
  if (cl.fbUid && m.fbUid !== cl.fbUid) return; // v.0052: online, the signed-in account must match too (it can't be faked like the deck id)
  return orig(m);
})(handleRequest);


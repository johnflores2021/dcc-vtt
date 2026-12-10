/* ---------- v.0262 (GM note): the floating damage number waits for the hit too ----------
   The "−N" that drifts up off a target, and the colored hit flash on its token, were made the moment the damage was worked out,
   so they showed while the damage dice were still rolling. While a roll's damage is still counting (dmgHolding), they wait for
   that target and play when the hit lands, with the Health Bar change and the impact flash. */
const floatWait = new Set();
renderFloats = (orig => function () {
  const h = typeof dmgHolding === 'function' && dmgHolding(), id = h && h.before && h.before.id;
  const all = state.floats || [], held = id ? all.filter(f => f.tokenId === id && !floatSeen.has(f.id)) : [];
  held.forEach(f => { floatWait.add(f.id); if (!IS_PLAYER) f.t = Date.now(); }); // keep it fresh so it isn't dropped as old
  if (!id) for (const f of all) if (floatWait.has(f.id)) { floatWait.delete(f.id); f.t = Date.now(); } // landed: play it now
  if (floatWait.size && id) { clearTimeout(floatWait.t); const left = h.id === DMG.id ? DMG.start + dmgShowMs(h) + dmgImpactMs(h) - Date.now() : 250; floatWait.t = setTimeout(() => renderFloats(), Math.max(30, left + 30)); } // don't count on something else redrawing at the landing
  if (!held.length) return orig.apply(this, arguments);
  state.floats = all.filter(f => !held.includes(f)); try { return orig.apply(this, arguments); } finally { state.floats = all; }
})(renderFloats);
floatText = (orig => function () { // the 4-second trim would drop one that's still waiting
  const keep = (state.floats || []).filter(f => floatWait.has(f.id)); orig.apply(this, arguments);
  for (const f of keep) if (!state.floats.includes(f)) state.floats.unshift(f);
})(floatText);
renderBoard = (orig => function () { // no early hit flash on the target either (the hitLand flash plays when it lands)
  const h = typeof dmgHolding === 'function' && dmgHolding(), id = h && h.before && h.before.id, fx = state.fx;
  if (!id || !fx || !(fx.ids || []).includes(id)) return orig.apply(this, arguments);
  state.fx = { ...fx, ids: fx.ids.filter(x => x !== id) }; try { return orig.apply(this, arguments); } finally { state.fx = fx; }
})(renderBoard);

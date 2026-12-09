/* ---------- v.0171 (GM request): hover a mishap to see what it does ----------
   "Mishap: Fumble" on the roll card (GM, TV, decks) and on the GM's roll panel now has a tooltip: what the mishap does,
   whether it came from a Major or Critical Fail, and the Debuff it gives (with that Debuff's own effect). Mishap names
   anywhere else in short labels get the same tooltip. */
const MISHAP_DEBUFF = { footing: 'Take Down', lose: 'Shocked', backfire: 'Stunned', stagger: 'Staggered' };
function mishapFind(name) {
  const n = low(String(name || '').replace(/\s*\((random|GM)\)\s*$/i, '').trim());
  for (const [tier, list] of Object.entries(MISHAPS)) { const m = list.find(x => low(x.name) === n); if (m) return { ...m, tier }; }
  return null;
}
function mishapLabelHTML(s) { // "Fumble (random)" → a hoverable label
  const m = mishapFind(s); return m ? `<span class="tipU" data-tip="mis:${esc(m.name)}">${esc(s)}</span>` : esc(s);
}
tipHTML = (orig => function (kind, key) {
  if (kind !== 'mis') return orig.apply(this, arguments);
  const m = mishapFind(key); if (!m) return '';
  const db = MISHAP_DEBUFF[m.id], dd = db && DEBUFFS[db];
  return `<div class="tp-h"><b>${esc(m.name)}</b><span class="tp-tag atk">${esc(m.tier)} mishap</span></div><div class="tp-r1">${esc(m.fx)}</div>
    ${db ? `<div class="tp-n"><b>${esc(db)}</b>${dd && dd.fx ? ': ' + esc(tclip(dd.fx, 220)) : ''}</div>` : ''}
    <div class="tp-s">An attack that rolls a ${esc(m.tier)} gets one mishap at random (p. 80). The GM can Undo it.</div>`;
})(tipHTML);
tipIndex = (orig => function () { const ix = orig.apply(this, arguments); for (const list of Object.values(MISHAPS)) for (const m of list) if (!ix.has(low(m.name))) ix.set(low(m.name), ['mis', m.name]); return ix; })(tipIndex);

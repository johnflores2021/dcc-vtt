/* ---------- v.0184 (GM request): 🔍 Search for traps becomes a single icon ----------
   The deck's "Search for traps" bar is now one icon, sitting with the other action icons (First Aid, Call a Play…).
   Hover: Detect Trap Rank, reach (everything within 20 ft you can see), cost. One click searches. Greyed out when it can't
   be used (in a fight: only in Step 4 with an Action left). */
sneakDeckHTML = (orig => function (t) {
  const h = orig.apply(this, arguments); if (!t || t.kind !== 'crawler') return h;
  const i = h.indexOf('<div class="rxBox"><div class="rxH"><b>🔍 Search for traps</b>'); if (i < 0) return h;
  const box = h.slice(i), can = !/data-dksearch="1"\s+disabled/.test(box);
  const c = state.combat, rk = rankOf(t, 'Detect Trap'), key = `${t.id}:search`;
  ABTIPS[key] = `<div class="tp-h"><b>Search for traps</b><span class="tp-tag icCat" style="${iconCatStyle('skill')}">Skill</span></div>
    <div class="tp-r1">Look for hidden traps: everything within ${TRAP_SEARCH_FT} ft you can see.</div>${tline('Detect Trap', rk ? `Rank ${rk}` : 'untrained (Disadvantage)')}
    ${tline('Cost', c.active ? '1 Action (Step 4)' : 'Free outside a fight')}<div class="tp-n">Each crawler gets one roll per trap (passive or search).</div><div class="tp-s">Click to search.</div>`;
  return h.slice(0, i) + `<div class="abWrap searchWrap"><div class="abBar"><button class="abBtn ic${can ? '' : ' off'}" data-dksearch="1" ${can ? '' : 'disabled'} data-cat="skill" data-tip="ab:${esc(key)}" style="${iconCatStyle('skill')}" aria-label="Search for traps"><span class="abI">🔍</span><span class="abL">Search</span></button></div></div>`;
})(sneakDeckHTML);
// put it on the same row as the other action icons when there is one
renderDeck = (orig => function () {
  const r = orig.apply(this, arguments); if (!IS_DECK) return r;
  const btn = document.querySelector('#deckApp .searchWrap .abBtn'), bar = document.querySelector('#deckApp .abWrap:not(.icWrap):not(.searchWrap) > .abBar');
  if (btn && bar) { const w = btn.closest('.searchWrap'); bar.appendChild(btn); w.remove(); }
  return r;
})(renderDeck);
document.head.insertAdjacentHTML('beforeend', `<style>.abBtn[disabled] { cursor: not-allowed }</style>`);

/* ---------- v.0189 (GM request): a small ★ on the icon instead of the "Waiting for an Advancement roll" bar ----------
   The deck's 📈 bar on the Skills / Spells tabs is gone. Any Skill or Spell icon (deck and GM, learned lists, Hotlist,
   attack bar) whose Skill / Spell is marked for advancement gets a small gold star in its top-left corner. Hover the star:
   "Awaiting advancement" and how the roll works. (The tab buttons keep their little count.) */
deckHTML = (orig => function () { return orig.apply(this, arguments).replace(/<div class="advBar">[^]*?<\/div>/, ''); })(deckHTML);
function advMarkedName(t, name) {
  const n = low(String(name || '').replace(/\s*\((Spell|untrained)\)\s*$/i, '').trim());
  return [...(t.skills || []), ...(t.spells || [])].find(s => s.mark && low(s.name) === n);
}
function advStars(root) {
  if (!root) return;
  root.querySelectorAll('.abBtn').forEach(b => {
    if (b.querySelector('.advStar')) return;
    let t = null, name = '';
    if (b.dataset.ab) { const parts = b.dataset.ab.split(':'); if (parts.length < 3 || /^un/.test(parts[1])) return; t = tok(parts[0]); name = parts.slice(2).join(':'); }
    else if (b.dataset.deck === 'hot') { t = tok(deckClaim()); const h = t && (t.hotbar || [])[num(b.dataset.k)]; if (!h || h.type === 'item') return; name = h.ref; }
    if (!t || t.kind !== 'crawler') return;
    const s = advMarkedName(t, name); if (!s) return;
    b.insertAdjacentHTML('beforeend', `<span class="advStar" data-tip="adv:${esc(s.name)}|${num(s.rank, 1)}" aria-label="Awaiting advancement">★</span>`);
  });
}
tipHTML = (orig => function (kind, key) {
  if (kind !== 'adv') return orig.apply(this, arguments);
  const [name, rank] = String(key).split('|'), r = num(rank, 1);
  return `<div class="tp-h"><b>★ Awaiting advancement</b><span class="tp-tag util">${esc(name)} · R${r}</span></div>
    <div class="tp-r1">You used this, so it gets a Skill Advancement roll: d20 ≥ ${r} → Rank ${r + 1} (max 15).</div>
    <div class="tp-n">${r < 5 ? 'Ranks 1–4 roll every 2 hours of play.' : 'Ranks 5+ roll at the end of each floor.'} The GM rolls it (p. 169).</div>`;
})(tipHTML);
renderDeck = (orig => function () { const r = orig.apply(this, arguments); if (IS_DECK) try { advStars(document.getElementById('deckApp')); } catch (e) {} return r; })(renderDeck);
renderSide = (orig => function () { const r = orig.apply(this, arguments); if (!IS_PLAYER) try { advStars(document.getElementById('side')); } catch (e) {} return r; })(renderSide);
document.head.insertAdjacentHTML('beforeend', `<style>
  .abBtn .advStar { position: absolute; left: 2px; top: 1px; z-index: 2; font-size: 12px; line-height: 1; color: #fde047; text-shadow: 0 0 4px rgba(250,204,21,.9), 0 1px 1px rgba(0,0,0,.8); cursor: help }
  body.deck .abBtn .advStar { font-size: 14px }
</style>`);

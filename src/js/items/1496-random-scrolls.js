/* ---------- v.0311 (GM request): every generated scroll carries a real Spell ----------
   A "Spell Scroll" that comes out of a loot box (or any generic "Spell Scroll" in a bag) gets a random Spell and Rank,
   and becomes "Scroll of <Spell> (Rank N)": one use, no Mana. Quality and the dungeon Floor both push it up:
     Rank  = box base (Bronze 1 · Silver 2 · Gold 4 · Platinum 6 · Legendary 9 · Celestial 12) + Floor ÷ 3 + 0–2, max 15
     Spell = any book Spell whose Mana cost fits the box: Bronze ≤ 3 · Silver ≤ 6 · Gold ≤ 10 · Platinum ≤ 15 ·
             Legendary / Celestial anything, plus the Floor number on top of that cap.
   "weak" scrolls count as Bronze, "Rare" ones as Legendary. Using one: attack Spells show up on the crawler's attacks
   (pick a target), healing, Shield, Torch and Puddle Jumper work on their own; anything else tells the GM what was cast. */
const SCROLL_TIER = { bronze: { base: 1, cap: 3 }, silver: { base: 2, cap: 6 }, gold: { base: 4, cap: 10 }, platinum: { base: 6, cap: 15 }, legendary: { base: 9, cap: 999 }, celestial: { base: 12, cap: 999 } };
const scrollMana = d => { const m = parseInt(String((d && d.mana) || ''), 10); return isNaN(m) ? 999 : m; };
function randomScroll(tier, floor) {
  const T = SCROLL_TIER[tier] || SCROLL_TIER.silver, f = Math.max(1, num(floor, F()));
  const cap = T.cap + f, pool = (CATALOG.spells || []).filter(d => scrollMana(d) <= cap);
  const d = pick(pool.length ? pool : CATALOG.spells), rank = Math.max(1, Math.min(15, T.base + Math.floor(f / 3) + Math.floor(Math.random() * 3)));
  return { name: `Scroll of ${d.n} (Rank ${rank})`, slot: 'none', qty: 1, consumable: true, notes: `One use, no Mana: casts ${d.n} at Rank ${rank}.${d.type ? ' ' + d.type + ' Spell.' : ''}`, use: { kind: 'scroll', spell: d.n, rank }, scrollTier: tier };
}
const GENERIC_SCROLL = /^(rare\s+)?spell scroll\b/i;
const scrollTierOf = (name, tier) => /weak/i.test(name) ? 'bronze' : /^rare/i.test(name) ? 'legendary' : tier || 'silver';
rollLootBox = (orig => function (tierKey) {
  const box = orig.apply(this, arguments);
  try { box.items = box.items.map(i => i && GENERIC_SCROLL.test(i.name || '') ? { ...randomScroll(scrollTierOf(i.name, tierKey), F()), qty: num(i.qty, 1), themed: i.themed } : i); } catch (e) { console.warn('scroll', e); }
  return box;
})(rollLootBox);
// (kept on the item itself too, so it doesn't re-roll) a generic Spell Scroll already in a bag (from before v.0311, or added by hand) gets its Spell the first time it's seen
normItem = (orig => function (i) {
  const o = orig.apply(this, arguments);
  try { if (o && GENERIC_SCROLL.test(o.name || '') && !(o.use && o.use.spell)) { const s = randomScroll(scrollTierOf(o.name, o.scrollTier), F()); const set = { name: s.name, notes: s.notes, use: s.use, consumable: true }; Object.assign(o, set); if (i && typeof i === 'object') Object.assign(i, set); } } catch (e) {}
  return o;
})(normItem);

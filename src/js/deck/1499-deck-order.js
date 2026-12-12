/* ---------- v.0315 (GM rule, standing): the deck's Combat tab keeps its order ----------
   Whatever gets added later, the Combat tab is laid out in this order after every render:
     hotkey icons (🥷 Sneak, 💣 Dynamite, 🔫 Double Tap…) → ⚡ Hotlist / 🛠 Skills tabs and their icon bars → potion belt
     → 💣 Bomb Belt and 🏹 Quiver strips → everything else (🌍 Around you…).
   So the Hotlist and Skills always sit right below the hotkeys, and the Bomb Belt / Quiver sit below the potion belt.
   New Combat-tab additions should be hotkeys in the icon row, not boxes (GM note, v.0302). Keep this file last among the
   deck add-ons (its number is the highest of them) so it runs after everything else has drawn. */
function deckCombatOrder() {
  if (!IS_DECK || deckTab !== 'combat') return;
  const body = document.querySelector('#deckApp .deckBody') || document.querySelector('#deckApp'); if (!body) return;
  const kids = [...body.children], hk = kids.find(e => e.matches('.rxWrap')); if (!hk) return;
  const tabs = kids.find(e => e.matches('.atkTabs')), bars = kids.filter(e => e.matches('.abWrap.icWrap, .abWrap.healWrap'));
  const belt = kids.find(e => e.matches('.potionBelt, .pBelt')), packs = kids.find(e => e.matches('.packsRow'));
  let at = hk; const place = el => { if (!el) return; if (at.nextElementSibling !== el) at.after(el); at = el; };
  place(tabs); bars.forEach(place); place(belt); place(packs);
}
renderDeck = (orig => function () { const r = orig.apply(this, arguments); try { deckCombatOrder(); } catch (e) { console.warn('deck order', e); } return r; })(renderDeck);

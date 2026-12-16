/* ---------- v.0358 (GM request): the 🧪 Potion Satchel replaces the drawn potion belt ----------
   • Potions get their own collapsible box, the same as the 🏹 Quiver and 💣 Bomb Belt: 4 slots, art in the header
     (assets/gear/potion-satchel.png, the GM's own Gemini art since v.0359), tap a slot to drink, × takes it off, ＋ picks from the bag.
   • Costs are the Bomb Belt's: putting a potion in costs 1 Action in a fight, drinking from the satchel is 1 Action.
   • The Bomb Belt is explosives and throwables only now. Potions already on a belt move into the satchel (while there's room).
   • The old leather potion belt (1405-potion-belt.js) isn't drawn any more. Slots show the painted bottle art by kind and size. */
PACKS.potions = { n: 4, label: 'Potion Satchel', icon: '🧪', art: 'assets/gear/potion-satchel.png', about: 'potions and elixirs' };
PACKS.belt.about = 'explosives and throwables';
if (packOpen.potions === undefined) packOpen.potions = true;
packFits = (orig => function (kind, it) {
  if (kind === 'potions') return !!it && !it.lootBox && num(it.qty, 1) > 0 && isPotion(it);
  if (kind === 'belt' && isPotion(it)) return false;
  return orig.apply(this, arguments);
})(packFits);
// potions on an old Bomb Belt move into the satchel before the belt is tidied
packClean = (orig => function (t) {
  if (t && t.packs && Array.isArray(t.packs.belt)) {
    const sat = packsOf(t).potions;
    t.packs.belt = t.packs.belt.map(id => { const it = id && itemOf(t, id); if (!it || !isPotion(it)) return id; const k = sat.indexOf(null); if (k >= 0 && !sat.includes(id)) sat[k] = id; return null; });
  }
  return orig.apply(this, arguments);
})(packClean);
// drinking from the satchel: like the belt (a Hotlist use, 1 Action in a fight)
packAct = (orig => function (t, op, kind, slot, itemId) {
  if (kind !== 'potions' || op !== 'use') return orig.apply(this, arguments);
  const id = packsOf(t).potions[slot], it = id && itemOf(t, id); if (!it) return 'That slot is empty.';
  const k = t.hotbar.length; t.hotbar.push({ type: 'item', ref: id });
  let r; try { r = useHotbar(t, k); } finally { t.hotbar.splice(k, 1); }
  return r === false ? `${t.name} can't drink ${it.name} right now.` : '';
})(packAct);
// slot pictures: item art if there is any, otherwise the painted bottle for its kind and strength
slotIcon = (orig => function (it, kind) {
  if (kind !== 'potions' || !it) return orig.apply(this, arguments);
  if (packArtImg(itemArtSrc(it), () => packRedraw())) return orig.apply(this, arguments);
  const L = potionLook(it); return `<img src="${uiArtSrc(`potion-${L.kind}-${'sml'[L.size - 1] || 's'}`)}" alt="" class="packImg">`;
})(slotIcon);
packStripHTML = (orig => function (t, kind) {
  const h = orig.apply(this, arguments);
  return kind === 'potions' ? h.replace(/\(1 Action from the belt\)/g, '(1 Action from the satchel)') : h;
})(packStripHTML);
// header art for the satchel (and anything else that isn't the quiver): the picture, or its emoji until the art exists
packRedraw = function () {
  document.querySelectorAll('canvas[data-packart]').forEach(cv => {
    const t = tok(cv.dataset.cid), kind = cv.dataset.packart; if (!t) return;
    try {
      if (kind === 'quiver') return drawQuiver(cv, t);
      const g = cv.getContext('2d'), P = PACKS[kind], b = packArtImg(P.art, packRedraw); g.clearRect(0, 0, cv.width, cv.height);
      if (b) g.drawImage(b, 0, 0, cv.width, cv.height); else { g.font = `${cv.width * .55}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(P.icon, cv.width / 2, cv.height / 2); }
    } catch (e) {}
  });
};
// the old drawn belt is retired
beltHTML = () => '';

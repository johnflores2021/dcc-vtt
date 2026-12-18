/* ---------- v.0457 (GM request): the packs are gone; an 🎒 Items row next to ⚔️ Attacks and 🛠️ Skills ----------
   The 🧪 Potion Satchel, 💣 Bomb Belt and 🏹 Quiver (v.0314 / v.0358) were interesting but didn't work at the table. Instead the
   deck's action box gets a third switch, 🎒 Items: every item on the crawler's Hotlist as an icon (potions, bombs, special
   arrows, torches…), with the usual hover pop-up and a Use / Throw / Nock button. The Hotlist is the one action bar now:
   • a bomb on it is thrown like any explosive (aim, then tap the spot)
   • a special arrow on it is nocked for free (the next shot fires it)
   • a potion on it can be drunk in Step 2 (React) as an Interrupt as well as in Act (Core p. 99: potions as an Interrupt)
   • anything else is used like a Hotlist item (1 Action in a fight)
   Crawlers who had things in a pack get them moved onto their Hotlist (while there's room), so nobody loses their potions. */
const isSpecialArrow = it => !!(it && it.ammo && specialAmmo(it) && (/^(bow|crossbow)$/i.test(it.ammo.kind || '') || /arrow|bolt/i.test(it.name || '')));
const nockPower = it => !!(it && it.power && (it.power.fx || []).some(f => f.k === 'nock'));
function packsToHotlist(t) { // the old packs' contents go onto the Hotlist (free), then the packs are forgotten
  if (!t || !t.packs) return;
  const ids = [].concat(...Object.values(t.packs).filter(Array.isArray)).filter(Boolean);
  t.hotbar = t.hotbar || [];
  for (const id of ids) {
    if (!itemOf(t, id) || t.hotbar.some(h => h && h.type === 'item' && h.ref === id)) continue;
    const k = t.hotbar.findIndex(h => !h); if (k >= 0) t.hotbar[k] = { type: 'item', ref: id }; else if (t.hotbar.length < 10) t.hotbar.push({ type: 'item', ref: id });
  }
  delete t.packs;
}
/* v.0459 (GM report: a Hotlist slot said "(gone)" and couldn't be used or cleared): a slot whose item no longer exists (used up,
   traded, or the crawler reloaded with new item ids) is emptied, and worn gear that was put there before is taken off. */
function hotClean(t) {
  if (!Array.isArray(t.hotbar)) return;
  t.hotbar.forEach((h, i) => { if (h && h.type === 'item') { const it = itemOf(t, h.ref); if (!it || (typeof wornGear === 'function' && wornGear(it))) t.hotbar[i] = null; } });
}
tidy = (orig => function () { const r = orig.apply(this, arguments); if (!IS_PLAYER) for (const t of state.tokens) if (t.kind === 'crawler') try { if (t.packs) packsToHotlist(t); hotClean(t); } catch (e) {} return r; })(tidy);
function hotItems(t) { return (t.hotbar || []).map((h, i) => [h, i]).filter(([h]) => h && h.type === 'item').map(([h, i]) => [itemOf(t, h.ref), i]).filter(([it]) => it && num(it.qty, 1) > 0); }
function itemsBarHTML(t) {
  const list = hotItems(t); if (!list.length) return '<div class="muted small">Nothing on your Hotlist. Put potions, bombs, special arrows or torches on it from the 🎒 Inventory tab.</div>';
  const c = state.combat, btns = [], pops = [];
  for (const [it, i] of list) {
    const key = `${t.id}:itm:${it.id}`, open = abOpen.has(key), exp = typeof explosiveOf === 'function' && explosiveOf(it), nock = nockPower(it), pot = isPotion(it);
    const cost = !c.active ? 'Free out of a fight' : nock ? 'Free' : pot ? '1 Action · also an Interrupt in React' : '1 Action';
    const go = exp ? `<button class="sm pri" data-exthrow="${it.id}">Throw</button>` : nock ? `<button class="sm pri" data-deck="hot" data-k="${i}">${t.nocked === it.id ? 'Put back' : 'Nock'}</button>`
      : `<button class="sm pri" data-deck="hot" data-k="${i}">Use</button>`;
    const tip = `<div class="tp-h">${esc(it.name)}${num(it.qty, 1) > 1 ? ` ×${num(it.qty, 1)}` : ''}</div><div class="tp-s">${esc(cost)}</div>${it.notes ? `<div class="tp-s">${esc(tclip(it.notes, 160))}</div>` : ''}`;
    btns.push(iconBtnHTML(key, it.name, tip, !!(t.dead || t.dying != null), open, 'item', null, num(it.qty, 1) > 1 ? num(it.qty, 1) : undefined));
    pops.push(`<div class="abPop" data-abpop="${esc(key)}" ${open ? '' : 'hidden'}><div class="rxBox"><div class="rxH"><b>${esc(it.name)}</b><span class="muted small">${esc(cost)}</span></div>
      ${it.notes ? `<div class="muted small">${esc(tclip(String(it.notes).replace(/\s+/g, ' '), 200))}</div>` : ''}<div class="row"><span class="grow"></span>${go}</div></div></div>`);
  }
  return `<div class="abWrap icWrap itemsWrap"><div class="abBar">${btns.join('')}</div>${pops.join('')}</div>`;
}
// nocking a special arrow: free from the Hotlist; from the bag it's a Retrieve (1 Action) in a fight, as before with the Quiver
const onHot = (t, it) => (t.hotbar || []).some(h => h && h.type === 'item' && h.ref === it.id);
usePower = (orig => function (t, it) {
  if (nockPower(it) && state.combat.active && !state.combat.quiet && state.combat.round > 0 && t.nocked !== it.id && !onHot(t, it)) {
    if (num(t.actions) < 1) { toast(`${t.name} needs 1 Action to dig ${it.name} out of the bag (put it on the Hotlist to nock it free).`); return false; }
    const r = orig.apply(this, arguments); if (r !== false && t.nocked === it.id) { t.actions = num(t.actions) - 1; log(`${t.name} digs ${it.name} out of the bag (Retrieve: 1 Action).`); } return r;
  }
  return orig.apply(this, arguments);
})(usePower);
// GM side: what a Hotlist item does when the deck taps it
handleRequest = (orig => function (m) {
  if (m && m.kind === 'deckHot') {
    const t = deckClaimOK(m), h = t && (t.hotbar || [])[num(m.k)], it = h && h.type === 'item' && itemOf(t, h.ref);
    if (it && nockPower(it)) { mutate(() => deckTry(t, () => usePower(t, it), it.name)); return; } // nocking: free, any time
    if (it && isPotion(it) && state.combat.active && typeof reactPhase === 'function' && reactPhase()) { // a potion as an Interrupt
      mutate(() => deckTry(t, () => useHotbar(t, num(m.k)), it.name)); return; }
  }
  return orig.apply(this, arguments);
})(handleRequest);
// kept from the satchel file (1549, removed): the old drawn potion belt stays retired, and Explosives hotkeys keep their painted icons
beltHTML = () => '';
document.head.insertAdjacentHTML('beforeend', `<style>.dkActSwitch { grid-template-columns: 1fr 1fr 1fr !important }</style>`);

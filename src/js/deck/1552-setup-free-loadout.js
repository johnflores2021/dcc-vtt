/* ---------- v.0377 (GM request): free loadout in combat Setup; packs count as the action bar ----------
   • While a fight is in its 🧩 Setup phase, crawlers can arrange their gear for free: putting things on (or Retrieving to) the
     Hotlist, readying Spells, drawing weapons, and filling the Potion Satchel, Bomb Belt and Quiver cost no Actions.
   • Potions, bombs and special arrows have to be "on the action bar" to be used normally in a fight: the Hotlist, or their pack
     (🧪 Satchel, 💣 Bomb Belt, 🏹 Quiver). From the bag they cost the extra Action (Retrieve) as before. New here: a potion in
     the Satchel can be drunk from anywhere on the deck (Inventory tab included) for its normal 1 Action, like a Hotlist potion. */
const inSetup = () => !!(state.combat.active && state.combat.setup);
function asIfNoFight(fn) { // run a loadout change as though no fight were on (so no Action is charged)
  const c = state.combat, was = c.active; c.active = false;
  try { return fn(); } finally { c.active = was; }
}
const freeInSetup = orig => function () { const args = arguments, self = this; return inSetup() ? asIfNoFight(() => orig.apply(self, args)) : orig.apply(self, args); };
toHotbar = freeInSetup(toHotbar);
placeOnHotbar = freeInSetup(placeOnHotbar);
gearChangeOK = freeInSetup(gearChangeOK);
// v.0378 (GM request): a red warning at the top of the hover tip for a potion, bomb or special arrow that isn't on the action bar
const needsBar = it => !!it && ((typeof isPotion === 'function' && isPotion(it)) || (typeof explosiveOf === 'function' && !!explosiveOf(it)) || isSpecialArrow(it));
const onActionBar = (t, it) => (t.hotbar || []).some(x => x && x.type === 'item' && x.ref === it.id); // v.0457: the packs are gone, the Hotlist is the action bar
function barWarnFor(t, it) {
  if (!t || t.kind !== 'crawler' || !needsBar(it) || onActionBar(t, it)) return '';
  return `<div class="tp-barwarn">⚠ Not on your Hotlist <span>(costs an extra Action in a fight)</span></div>`;
}
tipHTML = (orig => function (kind, key) {
  const h = orig.apply(this, arguments); if (!h) return h;
  try {
    let t = null, it = null;
    if (kind === 'item') { const [tid, iid] = String(key).split('|'); t = tok(tid); it = t && itemOf(t, iid); }
    else if (kind === 'ab') { const parts = String(key).split(':'); t = tok(parts[0]); if (t) for (const p of parts.slice(1)) { const x = itemOf(t, p); if (x) { it = x; break; } } }
    const w = it ? barWarnFor(t, it) : ''; return w ? w + h : h;
  } catch (e) { return h; }
})(tipHTML);
// v.0457: moved here from the removed Potion Satchel file (it must run after 1500-icon-art): Explosives hotkeys get their painted icon by type
/* v.0569 (GM bug: "when you leave a saferoom you can no longer access your combat tab"): bombLook went with the Bomb Belt in v.0470's cleanup but was still asked for here, so the Combat tab of
   anyone carrying an explosive (from a loot box, say) crashed and stayed on the old tab. It tells the kind of explosive from its name. */
const bombLook = it => { const n = String(it && it.name || ''); return /molotov|cocktail/i.test(n) ? 'molotov' : /goblin|dynamite|stick|tnt/i.test(n) ? 'stick' : /pipe|\bcan\b|canister|smoke/i.test(n) ? 'can' : 'round'; };
function explosiveIconSlug(it) { const ty = bombLook(it); return 'explosive-' + ({ goblin: 'stick', stick: 'stick', pipe: 'can', can: 'can', molotov: 'molotov' }[ty] || 'round'); }
hotkeysHTML = (orig => function (t) {
  const h = orig.apply(this, arguments); if (!h || !t) return h;
  return h.replace(/(data-exthrow="([^"]+)"[^>]*>(?:\s*<span class="abI[^"]*">\s*)?<img src="assets\/icons\/)ui-explosive(\.png")/g, (m, a, iid, b) => {
    const it = itemOf(t, iid); return it ? a + explosiveIconSlug(it) + b : m; });
})(hotkeysHTML);
document.head.insertAdjacentHTML('beforeend', `<style>
  .tp-barwarn { margin: -2px 0 6px; padding: 3px 7px; border-radius: 6px; background: rgba(239,68,68,.14); border: 1px solid rgba(239,68,68,.5); color: #fca5a5; font: 800 11px var(--hud, monospace); letter-spacing: .04em; text-transform: uppercase }
  .tp-barwarn span { text-transform: none; letter-spacing: 0; font-weight: 600; color: #fecaca }
</style>`);

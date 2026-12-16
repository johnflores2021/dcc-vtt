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
packPut = freeInSetup(packPut);
// a potion (or other non-explosive) in a pack is on the action bar: using it from the Inventory works like the Hotlist
invOp = (orig => function (t, op, a) {
  if (op === 'use' && t && state.combat.active && !inSetup()) {
    const id = a && (a.itemId || a.id), it = id && itemOf(t, id), onBar = it && (t.hotbar || []).some(x => x && x.type === 'item' && x.ref === it.id);
    if (it && !onBar && !(typeof explosiveOf === 'function' && explosiveOf(it))) {
      const kind = packHas(t, it.id, 'potions') ? 'potions' : packHas(t, it.id, 'belt') ? 'belt' : null;
      if (kind) { const slot = packsOf(t)[kind].indexOf(it.id), why = packAct(t, 'use', kind, slot); if (why) { toast(why); return false; } return; }
    }
  }
  return orig.apply(this, arguments);
})(invOp);
// v.0378 (GM request): a red warning at the top of the hover tip for a potion, bomb or special arrow that isn't on the action bar
const needsBar = it => !!it && ((typeof isPotion === 'function' && isPotion(it)) || (typeof explosiveOf === 'function' && !!explosiveOf(it)) || packFits('quiver', it));
const onActionBar = (t, it) => (t.hotbar || []).some(x => x && x.type === 'item' && x.ref === it.id) || packHas(t, it.id);
function barWarnFor(t, it) {
  if (!t || t.kind !== 'crawler' || !needsBar(it) || onActionBar(t, it)) return '';
  const where = packFits('quiver', it) ? 'Quiver' : isPotion(it) ? 'Potion Satchel' : 'Bomb Belt';
  return `<div class="tp-barwarn">⚠ Not on your action bar <span>(Hotlist or ${where}): costs an extra Action in a fight</span></div>`;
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
document.head.insertAdjacentHTML('beforeend', `<style>
  .tp-barwarn { margin: -2px 0 6px; padding: 3px 7px; border-radius: 6px; background: rgba(239,68,68,.14); border: 1px solid rgba(239,68,68,.5); color: #fca5a5; font: 800 11px var(--hud, monospace); letter-spacing: .04em; text-transform: uppercase }
  .tp-barwarn span { text-transform: none; letter-spacing: 0; font-weight: 600; color: #fecaca }
</style>`);

/* ---------- v.0048: gear changes in combat (Retrieve p. 86; table ruling R3: no armor swapping in combat) ---------- */
function gearChangeOK(t, id, equipping) { // called by the GM sheet before equip/unequip; charges the Action when it applies
  if (!state.combat.active || !t || t.kind !== 'crawler') return true;
  const it = itemOf(t, id); if (!it) return true;
  if (it.slot !== 'hand') { toast(`No swapping worn gear during combat (table ruling). ${it.name} stays as it is.`); return false; }
  if (!equipping) return true; // letting go of a held item is free
  if (t.actions < 1) { toast(`${t.name} has no Actions left to Retrieve ${it.name}.`); return false; }
  t.actions--; log(`${t.name} ${(t.hotbar || []).some(h => h && h.type === 'item' && h.ref === id) ? 'takes' : 'Retrieves'} ${it.name} into a hand (1 Action).`); return true;
}
function hotlistSwap(t, id) { // the held weapon takes the new weapon's Hotlist slot (p. 64)
  const before = heldItems(t).map(i => i.id), slot = (t.hotbar || []).findIndex(h => h && h.type === 'item' && h.ref === id), w = itemOf(t, id);
  equipItem(t, id);
  const gone = before.filter(x => !heldItems(t).some(i => i.id === x));
  if (slot >= 0 && gone.length && !t.hotbar.some(h => h && h.type === 'item' && h.ref === gone[0])) t.hotbar[slot] = { type: 'item', ref: gone[0] };
  log(`${t.name} swaps to ${w ? w.name : 'a Hotlist weapon'} as part of the Attack (free).`);
}
function useHotbar(t, i) {
 // Use a Hotlist Item / Cast a Spell = 1 Action (p. 64, 85)
  const h = t.hotbar[i]; if (!h) return false;
  if (state.combat.active) { if (t.actions < 1) { toast(`${t.name} has no Actions left.`); return false; } }
  if (h.type === 'spell') {
    const sp = effectiveSpells(t).find(x => x.name === h.ref && (h.item ? x.itemId === h.item : !x.viaItem)) || (!h.item ? effectiveSpells(t).find(x => x.name === h.ref) : null), d = spellDef(h.ref); if (!sp) { toast('Spell not learned (or its item isn\'t equipped).'); return false; }
    const cost = sp.viaItem ? 0 : parseInt(d && d.mana, 10) || 0; // v.0094: Spells innate to an item cost no Mana
    if (cost > t.mp) { toast(`${t.name} needs ${cost} Mana (has ${t.mp}).`); return false; }
    t.mp -= cost; if (state.combat.active) t.actions--;
    log(`${t.name} casts ${h.ref} (Rank ${sp.rank})${sp.viaItem ? ` from ${sp.from} (no Mana)` : cost ? ` −${cost} Mana` : ''}.`);
  } else {
    const it = itemOf(t, h.ref); if (!it) { t.hotbar[i] = null; return; }
    if (state.combat.active) t.actions--;
    if (it.consumable) { it.qty = num(it.qty, 1) - 1; log(`${t.name} uses ${it.name}.`); if (it.qty <= 0) { t.inventory = t.inventory.filter(x => x.id !== it.id); unequip(t, it.id); t.hotbar = t.hotbar.map(x => x && x.ref === it.id ? null : x); } }
    else if (it.slot === 'hand') { const was = heldItems(t).map(x => x.id); equipItem(t, it.id); const gone = was.filter(x => !heldItems(t).some(y => y.id === x)); if (gone.length && !t.hotbar.some(x => x && x.type === 'item' && x.ref === gone[0])) t.hotbar[i] = { type: 'item', ref: gone[0] }; log(`${t.name} takes ${it.name} from the Hotlist into a hand${state.combat.active ? ' (1 Action; attacking with it swaps for free)' : ''}.`); } // v.0048: actually puts it in hand
    else log(`${t.name} readies ${it.name}.`);
  }
}
function toHotbar(t, entry) { // Retrieve: Inventory → Hotlist = 1 Action in combat; can't be used in that same Action (p. 86)
  if (entry && entry.type === 'item' && typeof wornGear === 'function' && wornGear(itemOf(t, entry.ref))) { toast(`${itemOf(t, entry.ref).name} can't go on the Hotlist: put the Spells or Skills it gives you there instead.`); return false; } // v.0459
  const free = t.hotbar.findIndex(x => !x); if (free < 0) { toast('Hotlist is full (10 slots). Clear a slot first.'); return false; }
  if (t.hotbar.some(x => x && x.type === entry.type && x.ref === entry.ref && (x.item || '') === (entry.item || ''))) { toast('Already on the Hotlist.'); return false; }
  if (state.combat.active && entry.type === 'item') { if (t.actions < 1) { toast(`${t.name} has no Actions left to Retrieve.`); return false; } t.actions--; log(`${t.name} Retrieves an item to the Hotlist (1 Action).`); }
  if (state.combat.active && entry.type === 'spell') { if (t.actions < 1) { toast(`${t.name} has no Actions left to Retrieve.`); return false; } t.actions--; log(`${t.name} readies a Spell on the Hotlist (1 Action).`); }
  t.hotbar[free] = entry;
}


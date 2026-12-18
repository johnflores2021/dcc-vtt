/* ---------- v.0093: players set up their own Hotlist; Spells from items are their own copy ----------
   • Deck → ⚡ Hotlist tab: the 10 slots. An empty slot has the same grouped picker as the GM Sheet (attack Skills, utility
     Skills, Spells, consumables & special arrows, weapons, gear with powers, other items); ✕ clears a slot. The GM app applies
     it (same claim check as every deck request); readying a Spell in combat still costs 1 Action (p. 64).
   • A Spell granted by an equipped item is listed separately from the same Spell the crawler learned: it keeps the item's
     Rank, says where it's from, is cast from its own Hotlist slot, and never gets an Advancement mark (it can't level up).
     The learned Spell keeps its own Rank and levels up as usual. */
mergeGrants = (orig => function (base, key, t) {
  if (key !== 'grantSpells') return orig(base, key, t);
  const out = base.map(x => ({ ...x }));
  for (const i of equippedItems(t)) for (const g of i.grantSpells || []) {
    const name = (spellDef(g.name) || {}).n || g.name;
    if (!out.some(x => x.itemId === i.id && low(x.name) === low(name))) out.push({ name, rank: num(g.rank, 1), from: i.name, itemId: i.id, viaItem: true });
  }
  return out;
})(mergeGrants);
function deckHotEditHTML(t) {
  const o = hotOptions(t), grp = (label, list, f) => list.length ? `<optgroup label="${label}">${list.map(f).join('')}</optgroup>` : '';
  const skOpt = s => `<option value="skill|${esc(s.name)}">${esc(s.name)} R${s.rank}${s.from ? ' (item)' : ''}</option>`;
  const itOpt = i => `<option value="item|${esc(i.id)}">${esc(i.name)}${num(i.qty, 1) > 1 ? ` ×${i.qty}` : ''}${o.held.has(i.id) ? ' (equipped)' : ''}</option>`;
  const spOpt = s => { const d = spellDef(s.name); return `<option value="spell|${esc(s.name)}${s.itemId ? '|' + esc(s.itemId) : ''}">${esc(s.name)} R${s.rank}${s.viaItem ? ` (from ${esc(s.from)}, no Mana)` : d && d.mana ? ' · ' + d.mana + ' MP' : ''}</option>`; };
  const picker = i => `<select data-dkhotpick="${i}"><option value="">＋ Add…</option>
    ${grp('⚔️ Attack Skills', o.atk, skOpt)}${grp('🛠️ Utility Skills', o.util, skOpt)}${grp(`✨ Spells${state.combat.active ? ' (1 Action to ready)' : ''}`, o.sp, spOpt)}
    ${grp('🧪 Consumables & special arrows', o.cons, itOpt)}${grp('🗡️ Weapons (swap into hand)', o.weap, itOpt)}${grp('⚡ Gear with powers', o.pow, itOpt)}${grp('🎒 Other items', o.other, itOpt)}</select>`;
  const label = h => { if (h.type === 'item') { const it = itemOf(t, h.ref); return it ? `${esc(it.name)}${it.consumable && num(it.qty, 1) > 1 ? ` ×${it.qty}` : ''} <span class="muted small">item</span>` : '<span class="muted">(missing)</span>'; }
    if (h.type === 'spell') { const src = h.item && itemOf(t, h.item); return `${esc(h.ref)} <span class="muted small">Spell${src ? ' · from ' + esc(src.name) : ''}</span>`; }
    const d = skillDef(h.ref); return `${esc(h.ref)} <span class="muted small">${d && d.kind === 'attack' ? 'Attack' : 'Skill'}</span>`; };
  return `<div class="muted small" style="margin-bottom:6px">Your quick slots. Use them from the ⚔️ Combat tab. Readying a Spell during combat costs 1 Action.</div>
    ${(t.hotbar || []).map((h, i) => `<div class="deckRow"><b style="width:22px">${i + 1}</b><div class="grow">${h ? label(h) : picker(i)}</div>${h ? `<button class="sm warn" data-dkhotclr="${i}" title="Clear this slot">✕</button>` : ''}</div>`).join('')}`;
}
if (IS_DECK) {
  document.addEventListener('change', e => { const el = e.target; if (!el || el.dataset.dkhotpick == null || !el.value) return; deckSend('deckHotSet', { k: num(el.dataset.dkhotpick), v: el.value }); el.disabled = true; });
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-dkhotclr]'); if (!b || b.disabled) return; deckSend('deckHotClear', { k: num(b.dataset.dkhotclr) }); b.disabled = true; }, true);
}
handleRequest = (orig => function (m) {
  if (m && (m.kind === 'deckHotSet' || m.kind === 'deckHotClear')) {
    const t = deckClaimOK(m); if (!t || t.kind !== 'crawler') return; const i = num(m.k); if (i < 0 || i >= 10) return; t.hotbar = t.hotbar || []; while (t.hotbar.length <= i) t.hotbar.push(null); // v.0459: the deck shows 10 slots even if the list is shorter
    if (m.kind === 'deckHotClear') { if (t.hotbar[i]) mutate(() => { t.hotbar[i] = null; }); return; }
    const { type, ref, item } = hotPickParse(m.v); if (!['skill', 'spell', 'item'].includes(type) || !ref) return;
    const ok = type === 'item' ? !!itemOf(t, ref) : type === 'spell' ? effectiveSpells(t).some(s => low(s.name) === low(ref) && (s.itemId || '') === item) : effectiveSkills(t).some(s => low(s.name) === low(ref));
    if (!ok) return deckNote(t, "That isn't available any more.");
    let why = ''; const was = toast; toast = msg => { why = msg; };
    try { mutate(() => placeOnHotbar(t, i, type, ref, item)); } finally { toast = was; }
    if (why) deckNote(t, why); return;
  }
  return orig(m);
})(handleRequest);

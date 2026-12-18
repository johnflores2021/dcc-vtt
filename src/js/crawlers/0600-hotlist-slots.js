/* ----- Hotlist slots: click an empty slot to put a Skill, Spell or item on it (grouped: attacks, utility, Spells, consumables, weapons, gear, other); ✕ in the corner clears it ----- */
/* v.0459 (GM ruling): worn gear (armour, clothes, rings, cloaks… anything equipped in a slot other than the hands) never goes on the
   Hotlist itself; the Spells and Skills it grants can. */
const wornGear = i => !!i && !!i.slot && i.slot !== 'none' && i.slot !== 'hand';
function hotOptions(t) { // what can go on the Hotlist and isn't there yet, sorted into groups
  const on = (type, ref) => t.hotbar.some(x => x && x.type === type && low(x.ref) === low(ref));
  const sk = effectiveSkills(t).filter(s => { const d = skillDef(s.name); return !(d && d.passive) && !on('skill', s.name); });
  const sp = effectiveSpells(t).filter(s => !t.hotbar.some(x => x && x.type === 'spell' && low(x.ref) === low(s.name) && (x.item || '') === (s.itemId || '')));
  const isAtk = s => { const d = skillDef(s.name); return d && d.kind === 'attack'; };
  const plainAmmo = i => !i.ammo && i.slot === 'none' && typeof AMMO_RX !== 'undefined' && Object.values(AMMO_RX).some(rx => rx.test(i.name || '')); // fired automatically by the weapon
  const items = (t.inventory || []).filter(i => !i.lootBox && !on('item', i.id) && !plainAmmo(i) && !wornGear(i)), held = new Set(equippedIds(t));
  const weap = i => i.slot === 'hand' && (i.skill || i.shield);
  return { sk, sp, atk: sk.filter(isAtk), util: sk.filter(s => !isAtk(s)),
    cons: items.filter(i => i.consumable || i.ammo || (i.use && i.use.kind)),
    weap: items.filter(i => weap(i) && !i.consumable),
    pow: items.filter(i => i.power && !i.consumable && !i.ammo && !weap(i)),
    other: items.filter(i => !i.consumable && !i.ammo && !(i.use && i.use.kind) && !weap(i) && !i.power), held };
}
function hotSlotHTML(t, x, i) {
  if (!x) {
    if (sUI.pick === i) { const o = hotOptions(t), n = o.atk.length + o.util.length + o.sp.length + o.cons.length + o.weap.length + o.pow.length + o.other.length;
      const grp = (label, list, f) => list.length ? `<optgroup label="${label}">${list.map(f).join('')}</optgroup>` : '';
      const skOpt = s => { const d = skillDef(s.name); return `<option value="skill|${esc(s.name)}">${esc(s.name)} R${s.rank}${s.from ? ' (item)' : ''}</option>`; };
      const itOpt = i => `<option value="item|${esc(i.id)}">${esc(i.name)}${num(i.qty, 1) > 1 ? ` ×${i.qty}` : ''}${o.held.has(i.id) ? ' (equipped)' : ''}</option>`;
      return `<div class="hslot picking"><span class="k">${i + 1} · add</span><select data-hbpick="${i}" autofocus><option value="">Choose…</option>
        ${grp('⚔️ Attack Skills', o.atk, skOpt)}
        ${grp('🛠️ Utility Skills', o.util, skOpt)}
        ${grp(`✨ Spells${state.combat.active ? ' (1 Action to ready in combat)' : ''}`, o.sp, s => { const d = spellDef(s.name); return `<option value="spell|${esc(s.name)}${s.itemId ? '|' + esc(s.itemId) : ''}">${esc(s.name)} R${s.rank}${s.viaItem ? ` (from ${esc(s.from)}, no Mana)` : d && d.mana ? ' · ' + d.mana + ' MP' : ''}</option>`; })}
        ${grp('🧪 Consumables & special arrows', o.cons, itOpt)}
        ${grp('🗡️ Weapons (swap into hand)', o.weap, itOpt)}
        ${grp('⚡ Gear with powers', o.pow, itOpt)}
        ${grp('🎒 Other items', o.other, itOpt)}
        ${!n ? '<option disabled>Nothing left to add</option>' : ''}</select><button class="sm" data-act="hbPick" data-id="-1">Cancel</button></div>`; }
    return `<button class="hslot empty" data-act="hbPick" data-id="${i}" title="Put a Skill, Spell or item here"><span class="k">${i + 1}</span><span class="plus">＋</span></button>`;
  }
  let name = x.ref, kind = '', tipk = '';
  if (x.type === 'spell') { const d = spellDef(x.ref), src = x.item && itemOf(t, x.item); kind = `Spell${src ? ' · ' + src.name : ''}${d && d.mana ? ' ' + d.mana + ' MP' : ''}`; tipk = 'p:' + x.ref; }
  else if (x.type === 'skill') { const d = skillDef(x.ref), s = effectiveSkills(t).find(q => low(q.name) === low(x.ref)); kind = `${d && d.kind === 'attack' ? 'Attack' : 'Skill'}${s ? ' R' + s.rank : ' (gone)'}`; tipk = 'k:' + x.ref; }
  else { const it = itemOf(t, x.ref); name = it ? it.name + (it.consumable ? ` ×${it.qty}` : '') : '(missing)'; kind = it && it.consumable ? 'Consumable' : 'Item'; tipk = it ? `item:${t.id}|${it.id}` : 'none'; }
  return `<div class="hslot ${x.type}"><button class="hx" data-act="hbClear" data-id="${i}" title="Remove from the Hotlist" aria-label="Remove">✕</button><span class="k">${i + 1}</span><b data-tip="${esc(tipk)}">${esc(name)}</b><span class="kd">${esc(kind)}</span>
    <div class="row" style="margin:auto 0 0;gap:3px"><button class="sm pri" data-act="hbUse" data-id="${i}">${x.type === 'skill' ? 'Use' : x.type === 'spell' ? 'Cast' : 'Use'}</button></div></div>`;
}
function placeOnHotbar(t, i, type, ref, item) {
  if (!t || t.hotbar[i]) return false;
  if (type === 'item' && wornGear(itemOf(t, ref))) { toast(`${(itemOf(t, ref) || {}).name || 'Worn gear'} can't go on the Hotlist: put the Spells or Skills it gives you there instead.`); return false; }
  if (t.hotbar.some(x => x && x.type === type && low(x.ref) === low(ref) && (x.item || '') === (item || ''))) { toast('Already on the Hotlist.'); return false; }
  if (type === 'spell' && state.combat.active) { if (t.actions < 1) { toast(`${t.name} has no Actions left to ready a Spell.`); return false; } t.actions--; log(`${t.name} readies ${ref} on the Hotlist (1 Action).`); }
  if (type === 'item' && state.combat.active) { const it = itemOf(t, ref); if (t.actions < 1) { toast(`${t.name} has no Actions left to Retrieve${it ? ' ' + it.name : ''}.`); return false; } t.actions--; log(`${t.name} Retrieves ${it ? it.name : 'an item'} to the Hotlist (1 Action).`); } // v.0390: same Retrieve cost from any Hotlist slot
  t.hotbar[i] = item ? { type, ref, item } : { type, ref };
}
const hotPickParse = v => { const [type, ref, item] = String(v || '').split('|'); return { type, ref, item: item || '' }; };
function useSkillSlot(t, ref) { // Skills don't need a Hotlist slot (p. 64): the slot is a shortcut to the attack or the check
  const d = skillDef(ref), s = effectiveSkills(t).find(q => low(q.name) === low(ref));
  if (!s) { toast(`${t.name} doesn't have ${ref} right now.`); return; }
  state.sel.attacker = t.id;
  if (d && d.kind === 'attack') { tab = 'inspect'; renderSide(); const i = crawlerAttacks(t).findIndex(a => low(a.name).startsWith(low(s.name)));
    setTimeout(() => { const card = document.querySelectorAll('#panel .atkCard')[i]; if (card) { card.scrollIntoView({ block: 'center' }); card.classList.add('flashPick'); setTimeout(() => card.classList.remove('flashPick'), 1400); } }, 30); return; }
  Object.assign(ck, { who: t.id, label: s.name, stat: statKey((d && d.mod) || 'Int') || 'int', rank: num(s.rank), dcType: 'unopp', mode: 'normal' });
  tab = 'combat'; renderSide();
  setTimeout(() => { const b = document.querySelector('#panel [data-act="rollCheck"]'); if (b) { b.closest('.sec').scrollIntoView({ block: 'center' }); b.closest('.sec').classList.add('flashPick'); setTimeout(() => b.closest('.sec').classList.remove('flashPick'), 1400); } }, 30);
}
document.addEventListener('change', e => {
  const el = e.target; if (el.dataset.hbpick == null || !el.value) return;
  const t = tok(sUI.id), i = num(el.dataset.hbpick), { type, ref, item } = hotPickParse(el.value);
  sUI.pick = null; mutate(() => placeOnHotbar(t, i, type, ref, item));
});


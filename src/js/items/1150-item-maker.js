/* ---------- v.0082: 🧰 Item Maker (GM Tools, next to the Loot Box Generator) — any gear: weapons, armor, shields, accessories,
   consumables, items that grant Skills or Spells. Give it to a crawler (and equip it), and keep it in "My items" to hand out again.
   It replaces the v.0078 Weapon Maker; weapons saved there move into My items. ---------- */
const IM_BLANK = () => ({ name: '', slot: 'hand', hands: '1', accType: '', skill: '', mods: {}, consumable: false, qty: 1, weight: 0, notes: '', armor: '', dye: '', grantSkills: [], grantSpells: [], to: '', equip: true, keep: true });
let imUI = IM_BLANK();
const IM_PRESETS = [['weapon', '⚔️ Weapon', { slot: 'hand', hands: '1', consumable: false }], ['armor', '🛡️ Armor', { slot: 'torso', consumable: false }], ['shield', '🔰 Shield', { slot: 'hand', hands: 'shield', consumable: false }],
  ['acc', '💍 Accessory', { slot: 'accessory', consumable: false }], ['cons', '🧪 Consumable', { slot: 'none', consumable: true }], ['misc', '📦 Other', { slot: 'none', consumable: false }]];
function imMigrate() { // v.0078 weapons → My items
  if (!state.weaponLib || !state.weaponLib.length) return;
  state.itemLib = state.itemLib || [];
  for (const w of state.weaponLib) state.itemLib.push({ name: w.name, slot: 'hand', skill: w.skill, hands: num(w.hands) === 2 ? 2 : 1, shield: false, weight: num(w.weight), notes: w.notes || '', mods: { ...(w.mods || {}) }, grantSkills: [], grantSpells: [], consumable: false, qty: 1 });
  state.weaponLib = [];
}
function imSpec(u) { // the form → an item (without an id)
  const hand = u.slot === 'hand', guess = hand && !u.skill && u.hands !== 'shield' ? guessWeaponSkill(u.name) : '';
  const mods = {}; for (const [k] of MOD_KEYS) if (num(u.mods[k])) mods[k] = num(u.mods[k]);
  return { name: String(u.name).trim().slice(0, 60), slot: u.slot, skill: hand && u.hands !== 'shield' ? (u.skill || guess) : '', hands: hand && u.hands === '2' ? 2 : 1, shield: hand && u.hands === 'shield',
    accType: u.slot === 'accessory' ? u.accType : '', consumable: !!u.consumable, qty: Math.max(1, num(u.qty, 1)), weight: Math.max(0, num(u.weight)), notes: String(u.notes || '').trim(), mods, ...(u.armor && lookable(u.slot) ? { armor: u.armor } : {}), ...(u.dye !== '' && u.dye != null && ARMOR_SLOTS.includes(u.slot) ? { dye: u.dye } : {}),
    grantSkills: u.grantSkills.map(g => ({ ...g })), grantSpells: u.grantSpells.map(g => ({ ...g })) };
}
function imDesc(i) {
  const bits = [SLOT_TYPES.find(s => s[0] === i.slot)?.[1].replace(/ \(.*\)/, '') || i.slot];
  if (i.slot === 'hand') bits.push(i.shield ? 'shield' : num(i.hands) === 2 ? '2 hands' : '1 hand');
  const s = itemSummary({ ...i, mods: i.mods || {}, grantSkills: i.grantSkills || [], grantSpells: i.grantSpells || [] }); if (s) bits.push(s);
  if (i.consumable) bits.push('consumable'); if (num(i.qty) > 1) bits.push('×' + i.qty);
  return bits.filter(Boolean).join(' · ');
}
function imHTML() {
  imMigrate();
  const u = imUI, crew = state.tokens.filter(t => t.kind === 'crawler' && !t.dead), lib = state.itemLib || [], hand = u.slot === 'hand', wear = u.slot !== 'none';
  const atk = CATALOG.skills.filter(d => d.kind === 'attack' && !d.passive), guess = hand && u.hands !== 'shield' && !u.skill && u.name.trim() ? guessWeaponSkill(u.name) : '';
  const can = u.name.trim() && (u.to || u.keep);
  return `<h3 style="margin-top:0">🧰 Item Maker</h3>
    <div class="row chips" style="margin-bottom:6px">${IM_PRESETS.map(([k, n]) => `<button class="sm" data-act="imPreset" data-id="${k}">${n}</button>`).join('')}<button class="sm" data-act="imRandomArmor" title="A random piece, material and color. Looks only: add DR and bonuses below">🎲 Random armor</button></div>
    <div class="grid2" style="margin-top:0">
      <div><label>Name</label><input data-im="name" value="${esc(u.name)}" placeholder="e.g. Rebar Club, Hazmat Vest, Ring of Snacking"></div>
      <div><label>Slot</label><select data-im="slot">${SLOT_TYPES.map(([v, n]) => `<option value="${v}" ${u.slot === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      ${hand ? `<div><label>Hands</label><select data-im="hands"><option value="1" ${u.hands === '1' ? 'selected' : ''}>1 hand</option><option value="2" ${u.hands === '2' ? 'selected' : ''}>2 hands</option><option value="shield" ${u.hands === 'shield' ? 'selected' : ''}>Shield</option></select></div>
        ${u.hands !== 'shield' ? `<div><label>Attack Skill it unlocks</label><select data-im="skill"><option value="">${guess ? `Auto: ${esc(guess)}` : '— none (a tool) —'}</option>${atk.map(d => `<option ${low(d.n) === low(u.skill) ? 'selected' : ''}>${esc(d.n)}</option>`).join('')}</select></div>` : '<div></div>'}` : ''}
      ${u.slot === 'accessory' ? `<div><label>Accessory type</label><select data-im="accType"><option value="" ${!u.accType ? 'selected' : ''}>Other</option><option value="belt" ${u.accType === 'belt' ? 'selected' : ''}>Belt</option></select></div><div></div>` : ''}
      ${lookable(u.slot) ? `<div><label>Look on the 3D figure</label>${armorSelect('data-im="armor"', { ...u, shield: u.hands === 'shield' })}</div>${ARMOR_NAMES[armorType(u)] ? `<div><label>Color</label>${dyeSelect('data-im="dye"', u)}</div>` : '<div></div>'}` : ''}
      <div><label>Qty</label><input type="number" min="1" data-im="qty" value="${num(u.qty, 1)}"></div>
      <div><label>Weight (lb)</label><input type="number" min="0" data-im="weight" value="${num(u.weight)}"></div></div>
    <label style="margin-top:8px">${wear ? 'Bonuses while equipped' : 'Bonuses (only count when an item is equipped)'} <span class="muted small">(0 = none)</span></label>
    <div class="row chips">${MOD_KEYS.map(([k, n]) => `<label class="small" style="width:auto">${n} <input type="number" data-imm="${k}" value="${num(u.mods[k])}" style="width:56px"></label>`).join('')}</div>
    <label style="margin-top:8px">Grants while equipped</label>
    <div class="row"><select id="imGrSk" class="grow"><option value="">Skill…</option>${CATALOG.skills.map(d => `<option>${esc(d.n)}</option>`).join('')}</select><input id="imGrSkR" type="number" min="1" max="15" value="1" style="width:56px"><button class="sm" data-act="imGrant" data-id="skill">+ Skill</button></div>
    <div class="row"><select id="imGrSp" class="grow"><option value="">Spell…</option>${CATALOG.spells.map(d => `<option>${esc(d.n)}</option>`).join('')}</select><input id="imGrSpR" type="number" min="1" max="15" value="1" style="width:56px"><button class="sm" data-act="imGrant" data-id="spell">+ Spell</button></div>
    ${u.grantSkills.length || u.grantSpells.length ? `<div class="row chips">${u.grantSkills.map((g, i) => `<span class="chip">${esc(g.name)} R${g.rank}<button data-act="imUngrant" data-id="skill|${i}">✕</button></span>`).join('')}${u.grantSpells.map((g, i) => `<span class="chip">✦ ${esc(g.name)} R${g.rank}<button data-act="imUngrant" data-id="spell|${i}">✕</button></span>`).join('')}</div>` : ''}
    <div class="row" style="margin-top:6px"><label><input type="checkbox" data-im="consumable" ${u.consumable ? 'checked' : ''}> Consumable</label><input class="grow" data-im="notes" placeholder="What it does (shown on the item), e.g. Heal 2 Health Bar slots" value="${esc(u.notes)}"></div>
    <div class="row" style="margin-top:6px"><label>Give to</label><select data-im="to"><option value="">— nobody yet —</option>${crew.map(t => `<option value="${t.id}" ${u.to === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>
      ${wear ? `<label><input type="checkbox" data-im="equip" ${u.equip ? 'checked' : ''}> Equip it</label>` : ''}<label><input type="checkbox" data-im="keep" ${u.keep ? 'checked' : ''}> Keep in My items</label>
      <span class="grow"></span><button class="pri" data-act="imMake" ${can ? '' : 'disabled'}>${u.to ? 'Make and give' : 'Make'}</button></div>
    ${u.name.trim() ? `<div class="muted small" style="margin-top:4px">Preview: <b>${esc(u.name.trim())}</b> · ${esc(imDesc(imSpec(u)))}</div>` : ''}
    ${lib.length ? `<div class="sec" style="margin-top:10px"><h3>My items</h3>${lib.map((w, i) => `<div class="row small"><span class="grow"><b>${esc(w.name)}</b> <span class="muted">${esc(imDesc(w))}</span></span>
      <select data-imgive="${i}"><option value="">Give to…</option>${crew.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select><button class="sm" data-act="imEdit" data-id="${i}" title="Load into the form">✎</button><button class="sm warn" data-act="imDrop" data-id="${i}" title="Remove from the list">✕</button></div>`).join('')}</div>` : ''}`;
}
const imOpen = () => openModal(imHTML());
function imGive(t, spec, equip) {
  const it = normItem({ id: uid(), ...JSON.parse(JSON.stringify(spec)) });
  if (num(it.weight) > liftLimit(t)) { toast(`${t.name} can only lift ${liftLimit(t)} lbs.`); return false; }
  t.inventory.push(it); log(`🧰 ${t.name} receives ${it.name}${num(it.qty) > 1 ? ` ×${it.qty}` : ''}.`);
  if (equip && it.slot !== 'none') { if (gearChangeOK(t, it.id, true)) log(equipItem(t, it.id)); else log(`${it.name} goes in ${t.name}'s Inventory (couldn't equip it right now).`); }
  return true;
}
act = (orig => function (name, id, el) {
  if (name === 'imOpen') { imOpen(); return; }
  if (name === 'wmOpen') { imUI = { ...IM_BLANK(), ...IM_PRESETS[0][2] }; imOpen(); return; }
  if (name === 'imPreset') { const p = IM_PRESETS.find(x => x[0] === id); if (p) Object.assign(imUI, p[2]); if (id === 'acc') imUI.accType = ''; imOpen(); return; }
  if (name === 'imGrant') { const sk = id === 'skill', n = ($(sk ? '#imGrSk' : '#imGrSp') || {}).value, r = clamp(num(($(sk ? '#imGrSkR' : '#imGrSpR') || {}).value, 1), 1, 15);
    if (!n) return toast(`Pick a ${sk ? 'Skill' : 'Spell'} first.`); (sk ? imUI.grantSkills : imUI.grantSpells).push({ name: n, rank: r }); imOpen(); return; }
  if (name === 'imUngrant') { const [k, i] = String(id).split('|'); (k === 'skill' ? imUI.grantSkills : imUI.grantSpells).splice(num(i), 1); imOpen(); return; }
  if (name === 'imMake') {
    const spec = imSpec(imUI); if (!spec.name) return toast('Give the item a name.');
    const t = tok(imUI.to); let ok = true;
    mutate(() => { if (imUI.keep) (state.itemLib = state.itemLib || []).push(spec); if (t) ok = imGive(t, spec, imUI.equip); });
    toast(t ? (ok ? `🧰 ${t.name} has ${spec.name}${imUI.equip && spec.slot !== 'none' ? ' equipped' : ''}.` : `${spec.name} was saved but not given.`) : `🧰 ${spec.name} saved to My items.`);
    imUI = { ...IM_BLANK(), slot: imUI.slot, hands: imUI.hands, consumable: imUI.consumable, to: imUI.to }; imOpen(); return;
  }
  if (name === 'imEdit') { const w = (state.itemLib || [])[num(id)]; if (!w) return; imUI = { ...IM_BLANK(), name: w.name, slot: w.slot, hands: w.shield ? 'shield' : num(w.hands) === 2 ? '2' : '1', accType: w.accType || '', skill: w.skill || '',
    mods: { ...(w.mods || {}) }, consumable: !!w.consumable, qty: num(w.qty, 1), weight: num(w.weight), notes: w.notes || '', armor: w.armor || '', dye: w.dye ?? '', grantSkills: (w.grantSkills || []).map(g => ({ ...g })), grantSpells: (w.grantSpells || []).map(g => ({ ...g })), keep: false }; imOpen(); return; }
  if (name === 'imDrop') { mutate(() => { (state.itemLib || []).splice(num(id), 1); }); imOpen(); return; }
  return orig(name, id, el);
})(act);
document.addEventListener('change', e => {
  const el = e.target; if (!el.closest || !el.closest('#modal')) return;
  if (el.dataset.im) { const k = el.dataset.im; imUI[k] = el.type === 'checkbox' ? el.checked : el.value; if (k === 'slot' && el.value !== 'hand') imUI.hands = '1'; setTimeout(imOpen, 0); return; }
  if (el.dataset.imm) { imUI.mods[el.dataset.imm] = num(el.value); setTimeout(imOpen, 0); return; }
  if (el.dataset.imgive) { const w = (state.itemLib || [])[num(el.dataset.imgive)], t = tok(el.value); if (!w || !t) return;
    let ok = true; mutate(() => { ok = imGive(t, w, true); }); if (ok) toast(`🧰 ${t.name} has ${w.name}.`); setTimeout(imOpen, 0); }
});
document.addEventListener('input', e => { const el = e.target; if (!el.closest || !el.closest('#modal') || el.type === 'checkbox' || el.tagName === 'SELECT') return;
  if (el.dataset.im) imUI[el.dataset.im] = el.value; else if (el.dataset.imm) imUI.mods[el.dataset.imm] = num(el.value); else return;
  const b = $('#modal [data-act="imMake"]'); if (b) b.disabled = !(String(imUI.name).trim() && (imUI.to || imUI.keep)); });


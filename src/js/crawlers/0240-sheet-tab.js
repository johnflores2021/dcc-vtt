/* ---------- Sheet tab ---------- */
const sUI = { id: null, tab: 'overview', q: '', open: null, showAll: false, pick: null };
const SLOT_TYPES = [['none', 'Not wearable'], ['hand', 'Hand (weapon/shield/tool)'], ['head', 'Head'], ['torso', 'Torso'], ['arms', 'Arms'], ['legs', 'Legs'], ['feet', 'Feet'], ['gloves', 'Gloves'], ['accessory', 'Accessory']];
function sheetTab() {
  const t = tok(state.sel.attacker);
  if (!t) return `<div class="muted" style="margin:8px 0">Click a token on the map to see its sheet.</div>` +
    state.tokens.map(x => `<button class="sm" style="margin:2px" data-act="pick" data-id="${x.id}">${esc(x.name)}</button>`).join('');
  if (t.kind === 'mob') return `<div class="muted small" style="margin-bottom:6px">Mob sheet — full stat block and attacks.</div>` + tokenCard(t, true);
  if (sUI.id !== t.id) { sUI.id = t.id; sUI.open = null; sUI.pick = null; }
  const tabs = [['overview', 'Overview & Hotlist'], ['skills', 'Skills'], ['spells', 'Spells'], ['gear', 'Gear'], ['inv', 'Inventory']];
  let h = `<div class="row"><span class="dot" style="background:${esc(t.color)};width:14px;height:14px"></span><b class="grow" style="font-size:16px">${esc(t.name)}</b>
    <span class="muted small">L${t.level} · HB ${t.hb}/${t.hbSlots} · MP ${t.mp}/${mpMax(t)} · ★${t.favor}${state.combat.active ? ` · Actions ${t.actions}` : ''}</span></div>
    <div class="subtabs">${tabs.map(([k, n]) => `<button class="${sUI.tab === k ? 'on' : ''}" data-act="sTab" data-id="${k}">${n}</button>`).join('')}</div>`;
  return h + ({ overview: sheetOverview, skills: sheetSkills, spells: sheetSpells, gear: sheetGear, inv: sheetInv })[sUI.tab](t);
}
function sheetOverview(t) {
  const f = k => `data-f="tok:${t.id}:${k}"`;
  const slots = t.hotbar.map((x, i) => hotSlotHTML(t, x, i)).join('');
  return `<div class="row"><label style="width:44px">Name</label><input class="grow" ${f('name')} value="${esc(t.name)}"><button class="sm" data-act="enOpen" data-id="${t.id}" title="Edit Level, stats, Skills, Spells and inventory in one form">✍️ Edit in form</button><button class="sm" data-act="rerollName" data-id="${t.id}" title="New random name">🎲</button><button class="sm" data-act="rerollCrawler" data-id="${t.id}" title="Reroll stats, Skills and gear by the book">🎲 Reroll crawler</button></div>
    <div class="grid2" style="margin-top:0"><div><label>Race</label><input ${f('race')} value="${esc(t.race)}"></div><div><label>Class</label><input ${f('cls')} value="${esc(t.cls)}"></div><div style="grid-column:1/-1">${rcSheetHTML(t)}</div>${dollPickHTML(t)}
      <div><label>Level</label><input type="number" min="1" ${f('level')} value="${t.level}"></div><div><label>AI Favor</label><input type="number" min="0" ${f('favor')} value="${t.favor}"></div></div>
    <div class="grid5">${['str', 'int', 'con', 'dex', 'cha'].map(k => `<div><label>${k[0].toUpperCase() + k.slice(1)} (+${statMod(st(t, k))})${gearMod(t, k) ? ` <span style="color:#9fe3ff">${gearMod(t, k) > 0 ? '+' : ''}${gearMod(t, k)} gear</span>` : ''}</label><input type="number" min="1" ${f(k)} value="${t[k]}"></div>`).join('')}</div>
    <div class="kv small" style="margin:8px 0"><span>Health Bar</span><b>${t.hb}/${t.hbSlots} slots × ${slotValue(t)} (Con Mod)</b><span>Mana</span><b>${t.mp}/${mpMax(t)} (= Int)</b>
      <span>DR</span><b>${drOf(t)}${gearDR(t) ? ` (gear +${gearDR(t)})` : ''}</b><span>Lift limit</span><b>${liftLimit(t)} lbs (Str × 15)</b></div>
    <div class="sec"><h3>Background</h3><textarea ${f('notes')} rows="8" style="width:100%;font-size:12px">${esc(t.notes)}</textarea></div>
    <div class="sec"><h3>Hotlist (10 slots)</h3><div class="hotbar">${slots}</div>
      <div class="muted small" style="margin-top:6px">Use a Hotlist item or cast a Spell = 1 Action. Moving something from Inventory to the Hotlist (Retrieve) = 1 Action in combat, so an item not on the Hotlist takes 2. Swapping weapons is free as part of an Attack. Spells must be on the Hotlist to be cast. Skills don't need a slot; a Skill here is a shortcut to its attack or check.</div></div>${extBuffsHTML(t)}`;
}
function skillDetail(d) {
  return `<div class="bDet">${d.eff && !/^passive$/i.test(d.eff) ? `<div>${esc(d.eff)}</div>` : ''}
    ${d.mod ? `<div>Stat: ${esc(d.mod)}</div>` : ''}${d.rng ? `<div>Range: ${esc(d.rng)}</div>` : ''}${d.cd ? `<div>Cost/Cooldown: ${esc(d.cd)}</div>` : ''}${d.lim ? `<div>Limits: ${esc(d.lim)}</div>` : ''}
    <div><b>Rank 1:</b> ${esc(d.r1)}</div>${d.r5 ? `<div><b>Rank 5:</b> ${esc(d.r5)}</div>` : ''}${d.r10 ? `<div><b>Rank 10:</b> ${esc(d.r10)}</div>` : ''}${d.r15 ? `<div><b>Rank 15:</b> ${esc(d.r15)}</div>` : ''}
    ${d.fav ? `<div>AI Favor: ${esc(d.fav)}</div>` : ''}<div class="muted">${esc(d.src)}</div></div>`;
}
function sheetSkills(t) {
  const q = sUI.q.trim().toLowerCase();
  const learned = t.skills.map((sk, i) => {
    const d = skillDef(sk.name), atk = skillAttack(t, sk);
    return `<div class="skRow"><b>${esc(sk.name)}</b><span class="tag ${d && d.kind === 'attack' ? 'atk' : 'util'}">${d ? (d.kind === 'attack' ? 'Attack' : 'Utility') : 'Custom'}${d && d.passive ? ' · Passive' : ''}</span>
      ${atk ? `<span class="muted">+${atk.hit} to hit · ${esc(atk.dmg)}${esc(rankLabel(atk))}</span>` : d && d.mod ? `<span class="muted">${esc(d.mod)}</span>` : ''}
      ${requiredWeapons(sk.name) && !skillUsable(t, sk.name) ? `<span class="tag atk" title="Equip one in a hand to use this Skill">needs ${esc(requiredWeapons(sk.name).join(' or '))} in hand</span>` : ''}
      <label>R</label><input type="number" min="0" max="20" style="width:46px" data-f="skl:${t.id}:${i}:rank" value="${sk.rank}">
      ${d ? `<button class="sm" data-act="sOpen" data-id="L${i}">${sUI.open === 'L' + i ? '▴' : '▾'}</button>` : ''}<button class="sm warn" data-act="skDel" data-id="${i}">✕</button></div>
      ${d && sUI.open === 'L' + i ? skillDetail(d) : ''}`;
  }).join('');
  const notLearned = CATALOG.skills.filter(d => !t.skills.some(x => x.name.toLowerCase() === d.n.toLowerCase()));
  const usable = notLearned.filter(d => !d.passive && (!q || d.n.toLowerCase().includes(q)));
  const fromGear = effectiveSkills(t).filter(x => x.from);
  return `<div class="sec"><h3>Learned skills (Rank 1+)</h3>${learned || '<div class="muted small">None yet.</div>'}
      ${fromGear.length ? `<div class="small" style="margin-top:6px"><b>From equipped gear:</b> ${fromGear.map(x => `${esc(x.name)} R${x.rank} <span class="muted">(${esc(x.from)})</span>`).join(' · ')}</div>` : ''}
      <div class="row" style="margin-top:6px"><select id="addSkill" class="grow"><optgroup label="Attack Skills">${notLearned.filter(d => d.kind === 'attack').map(d => `<option>${esc(d.n)}</option>`).join('')}</optgroup>
        <optgroup label="Utility Skills">${notLearned.filter(d => d.kind === 'utility').map(d => `<option>${esc(d.n)}</option>`).join('')}</optgroup></select>
        <input type="number" id="addSkillRank" min="1" max="20" value="1" style="width:50px"><button class="sm pri" data-act="skAdd">Learn</button></div>
      <div class="muted small">Learned Attack Skills appear as attacks in Combat → Targeting (to-hit = Rank + Stat Mod; upgrade dice and the Rank die are added automatically).</div></div>
    <div class="sec"><h3>Unlearned — usable untrained (Disadvantage, no Ranks)</h3>
      <div class="row"><input class="grow" data-sui="q" placeholder="Search skills…" value="${esc(sUI.q)}"></div>
      ${usable.slice(0, sUI.showAll ? 999 : 40).map(d => `<div class="skRow"><b>${esc(d.n)}</b><span class="tag ${d.kind === 'attack' ? 'atk' : 'util'}">${d.kind === 'attack' ? 'Attack' : 'Utility'}</span>${d.mod ? `<span class="muted">${esc(d.mod)}</span>` : ''}
        <button class="sm" data-act="sOpen" data-id="U${esc(d.n)}">${sUI.open === 'U' + d.n ? '▴' : '▾'}</button>
        ${d.kind === 'utility' && statKey(d.mod) ? `<button class="sm" data-act="skUntrained" data-id="${esc(d.n)}" ${state.roll && !state.roll.revealed ? 'disabled' : ''}>Roll R0</button>` : ''}</div>${sUI.open === 'U' + d.n ? skillDetail(d) : ''}`).join('')}
      ${usable.length > 40 && !sUI.showAll ? `<button class="sm" data-act="sShowAll">Show all ${usable.length}</button>` : ''}
      <div class="muted small">Passive Skills can't be used untrained, so they're not listed. Untrained Attack Skills are rolled from Combat → Targeting.</div></div>`;
}
function sheetSpells(t) {
  const q = sUI.q.trim().toLowerCase();
  const learned = t.spells.map((sp, i) => { const d = spellDef(sp.name); const onBar = t.hotbar.some(x => x && x.type === 'spell' && x.ref === sp.name);
    return `<div class="skRow"><b>${esc(sp.name)}</b><span class="tag spell">${d && d.mana ? d.mana + ' MP' : 'Spell'}</span>${d && d.rng ? `<span class="muted">${esc(d.rng)}</span>` : ''}
      <label>R</label><input type="number" min="1" max="20" style="width:46px" data-f="spl:${t.id}:${i}:rank" value="${sp.rank}">
      ${onBar ? '<span class="tag hb">Hotlist</span>' : `<button class="sm" data-act="spToBar" data-id="${esc(sp.name)}">→ Hotlist</button>`}
      ${d ? `<button class="sm" data-act="sOpen" data-id="S${i}">${sUI.open === 'S' + i ? '▴' : '▾'}</button>` : ''}<button class="sm warn" data-act="spDel" data-id="${i}">✕</button></div>
      ${d && sUI.open === 'S' + i ? spellDetail(d) : ''}`; }).join('');
  const research = CATALOG.spells.filter(d => !t.spells.some(x => x.name.toLowerCase() === d.n.toLowerCase()) && (!q || (d.n + ' ' + d.favored).toLowerCase().includes(q)));
  const gearSp = effectiveSpells(t).filter(x => x.from);
  const gearRows = gearSp.map(sp => { const d = spellDef(sp.name), onBar = t.hotbar.some(x => x && x.type === 'spell' && x.ref === sp.name);
    return `<div class="skRow"><b>${esc(sp.name)}</b><span class="tag spell">${d && d.mana ? d.mana + ' MP' : 'Spell'}</span><span class="muted">R${sp.rank} · from ${esc(sp.from)}</span>${onBar ? '<span class="tag hb">Hotlist</span>' : `<button class="sm" data-act="spToBar" data-id="${esc(sp.name)}">→ Hotlist</button>`}</div>`; }).join('');
  return `<div class="sec"><h3>Learned spells</h3>${learned || '<div class="muted small">None yet.</div>'}${gearRows ? `<div class="small" style="margin-top:6px"><b>From equipped gear</b></div>${gearRows}` : ''}
      <div class="muted small">Casting needs the Spell on the Hotlist, costs its Mana and 1 Action. Spells can't be cast untrained.</div></div>
    <div class="sec"><h3>Spell research (not castable until trained)</h3>
      <div class="row"><input class="grow" data-sui="q" placeholder="Search spells or favored class…" value="${esc(sUI.q)}"></div>
      ${research.slice(0, sUI.showAll ? 999 : 40).map(d => `<div class="skRow"><b>${esc(d.n)}</b><span class="tag spell">${d.mana ? esc(d.mana) + ' MP' : '—'}</span>${d.favored ? `<span class="muted">${esc(d.favored)}</span>` : ''}
        <button class="sm" data-act="sOpen" data-id="R${esc(d.n)}">${sUI.open === 'R' + d.n ? '▴' : '▾'}</button><button class="sm" data-act="spLearn" data-id="${esc(d.n)}" title="GM: grant this Spell at Rank 1 (e.g. after a scroll, Guild or level-up)">Learn</button></div>
        ${sUI.open === 'R' + d.n ? spellDetail(d) : ''}`).join('')}
      ${research.length > 40 && !sUI.showAll ? `<button class="sm" data-act="sShowAll">Show all ${research.length}</button>` : ''}</div>`;
}
function spellDetail(d) {
  return `<div class="bDet"><div>Mana ${esc(d.mana || '—')} · Range ${esc(d.rng || '—')}${d.dur ? ' · Duration ' + esc(d.dur) : ''}${d.cd ? ' · Cooldown ' + esc(d.cd) : ''}</div>
    ${d.type ? `<div>Type: ${esc(d.type)}${d.mod ? ' · Stat ' + esc(d.mod) : ''}${d.favored ? ' · Favored: ' + esc(d.favored) : ''}</div>` : ''}${d.lim ? `<div>Limits: ${esc(d.lim)}</div>` : ''}
    <div><b>Rank 1:</b> ${esc(d.r1)}</div>${d.r5 ? `<div><b>Rank 5:</b> ${esc(d.r5)}</div>` : ''}${d.r10 ? `<div><b>Rank 10:</b> ${esc(d.r10)}</div>` : ''}${d.r15 ? `<div><b>Rank 15:</b> ${esc(d.r15)}</div>` : ''}
    <div class="muted">${esc(d.src)}</div></div>`;
}
function sheetGear(t) {
  const e = t.equip;
  const slot = (k) => {
    const id = e[k]; const it = id === '2H' ? { name: '(two-handed)' } : itemOf(t, id);
    const opts = t.inventory.filter(i => (k === 'handL' || k === 'handR') ? i.slot === 'hand' : i.slot === k);
    return `<div class="gslot"><div class="k">${SLOT_LABEL[k]}</div>${it ? `<b>${esc(it.name)}</b>${id !== '2H' && itemSummary(it) ? ` <span class="muted small">${esc(itemSummary(it))}</span>` : ''}${id !== '2H' ? ` <button class="sm" data-act="unequip" data-id="${id}">✕</button>` : ''}` :
      (opts.length ? `<select data-equip="${k}"><option value="">— equip —</option>${opts.map(i => `<option value="${i.id}">${esc(i.name)}</option>`).join('')}</select>` : '<span class="muted">empty</span>')}</div>`;
  };
  const acc = e.acc.map(id => itemOf(t, id)).filter(Boolean);
  const accOpts = t.inventory.filter(i => i.slot === 'accessory' && !e.acc.includes(i.id));
  return `<div class="doll">${slot('head')}${slot('torso')}${slot('arms')}${slot('handL')}${slot('gloves')}${slot('handR')}${slot('legs')}${slot('feet')}<div></div></div>
    <div class="gslot" style="margin-top:6px"><div class="k">Accessories (${acc.length}/10 · max 1 belt, 1 cape)</div>
      ${acc.map(i => `<span class="chip">${esc(i.name)}${i.accType ? ` (${i.accType})` : ''}<button data-act="unequip" data-id="${i.id}">✕</button></span>`).join('')}
      ${accOpts.length ? `<select data-equip="acc"><option value="">— equip —</option>${accOpts.map(i => `<option value="${i.id}">${esc(i.name)}</option>`).join('')}</select>` : ''}</div>
    <div class="muted small" style="margin-top:6px">Only equipped items give bonuses. Weapons in hand unlock their Attack Skill. A two-handed weapon fills both hands; a shield takes one.</div>`;
}
function itemEditor(t, i) {
  const f = k => `data-itf="${i.id}|${k}"`, atkSkills = CATALOG.skills.filter(d => d.kind === 'attack' && !d.passive);
  const skOpts = CATALOG.skills.filter(d => !d.passive || d.kind === 'utility'), spOpts = CATALOG.spells;
  const grants = [...i.grantSkills.map((g, ix) => `<span class="chip">${esc(g.name)} R${g.rank}<button data-act="itUngrant" data-id="${i.id}|skill|${ix}">✕</button></span>`),
    ...i.grantSpells.map((g, ix) => `<span class="chip">✦ ${esc(g.name)} R${g.rank}<button data-act="itUngrant" data-id="${i.id}|spell|${ix}">✕</button></span>`)].join('');
  return `<div class="bDet">
    <div class="grid2" style="margin-top:0"><div><label>Name</label><input ${f('name')} value="${esc(i.name)}"></div>
      <div><label>Unlocks Attack Skill (while held)</label><select ${f('skill')}><option value="">— none —</option>${atkSkills.map(d => `<option ${low(d.n) === low(i.skill) ? 'selected' : ''}>${esc(d.n)}</option>`).join('')}</select></div>
      <div><label>Slot</label><select ${f('slot')}>${SLOT_TYPES.map(([v, n]) => `<option value="${v}" ${i.slot === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div><label>Hands</label><select ${f('hands')}><option value="1" ${num(i.hands) !== 2 && !i.shield ? 'selected' : ''}>1 hand</option><option value="2" ${num(i.hands) === 2 ? 'selected' : ''}>2 hands</option><option value="shield" ${i.shield ? 'selected' : ''}>Shield</option></select></div></div>
    <label style="margin-top:6px">Modifiers while equipped (0 = none)</label>
    <div class="grid5">${MOD_KEYS.map(([k, n]) => `<div><label>${n}</label><input type="number" ${f('m.' + k)} value="${num(i.mods[k])}"></div>`).join('')}</div>
    <label style="margin-top:6px">Grants while equipped</label><div>${grants || '<span class="muted small">nothing</span>'}</div>
    <div class="row"><select id="gr_skill_${i.id}" class="grow"><option value="">Skill…</option>${skOpts.map(d => `<option>${esc(d.n)}</option>`).join('')}</select><input type="number" id="grr_skill_${i.id}" min="1" value="1" style="width:46px"><button class="sm" data-act="itGrant" data-id="${i.id}" data-k="skill">+ Skill</button></div>
    <div class="row"><select id="gr_spell_${i.id}" class="grow"><option value="">Spell…</option>${spOpts.map(d => `<option>${esc(d.n)}</option>`).join('')}</select><input type="number" id="grr_spell_${i.id}" min="1" value="1" style="width:46px"><button class="sm" data-act="itGrant" data-id="${i.id}" data-k="spell">+ Spell</button></div>
    <div class="row"><label style="width:auto">Qty</label><input type="number" min="0" style="width:60px" ${f('qty')} value="${i.qty}"><label style="width:auto">Weight</label><input type="number" min="0" style="width:60px" ${f('weight')} value="${num(i.weight)}">
      <label style="width:auto"><input type="checkbox" ${f('consumable')} ${i.consumable ? 'checked' : ''}> Consumable</label></div>
    <div class="row"><input class="grow" ${f('notes')} placeholder="Notes" value="${esc(i.notes)}"></div></div>`;
}
/* ---------- v.0347: GM sheet Inventory like the deck's - collapsible sections (Equipped first), A-Z, one short line under
   each item (stats, else notes; full notes in ✎), a search box ---------- */
let sheetInvQ = '';
const sheetInvShut = new Set();
function sheetInv(t) {
  const eqIds = equippedIds(t), q = low(sheetInvQ);
  const rowHTML = i => {
    const eq = eqIds.includes(i.id), onBar = t.hotbar.some(x => x && x.type === 'item' && x.ref === i.id), sum = itemSummary(i), open = sUI.open === 'I' + i.id;
    const hide = q && !low(`${i.name} ${i.notes}`).includes(q), line2 = sum || i.notes || '';
    return `<div class="invItem gmInv${open ? ' open' : ''}" data-invrow="${esc(low(i.name + ' ' + (i.notes || '')))}" style="${hide ? 'display:none' : ''}"><div class="skRow"><b data-tip="item:${t.id}|${i.id}">${esc(i.name)}${i.qty > 1 || i.consumable ? ` <span class="invQty">×${i.qty}</span>` : ''}</b>${i.lootBox ? `<button class="sm pri" data-act="sheetOpenBox" data-id="${i.id}" title="Loot boxes open only in a saferoom">🎁 Open</button>` : ''}${i.slot && i.slot !== 'none' ? `<span class="tag">${esc((SLOT_TYPES.find(x => x[0] === i.slot) || ['', ''])[1].split(' (')[0])}</span>` : ''}
      ${i.weight ? `<span class="muted">${i.weight} lb</span>` : ''}${i.broken ? `<span class="tag atk">broken</span><button class="sm" data-act="invRepair" data-id="${i.id}">Repair</button>` : ''}
      ${onBar ? '<span class="tag hb">Hotlist</span>' : `<button class="sm" data-act="invToBar" data-id="${i.id}" title="Retrieve: 1 Action in combat">→ Hotlist</button>`}
      ${i.slot !== 'none' && !eq && !i.broken ? `<button class="sm" data-act="equip" data-id="${i.id}">Equip</button>` : ''}<button class="sm" data-act="itOpen" data-id="${i.id}">${open ? '▴' : '✎'}</button><button class="sm warn" data-act="invDel" data-id="${i.id}">✕</button></div>
      ${line2 ? `<div class="invSum${sum ? '' : ' note'}" title="${esc(line2)}">${esc(line2)}</div>` : ''}${open && sum && i.notes ? `<div class="muted small" style="padding:0 8px 4px">${esc(i.notes)}</div>` : ''}
      ${open ? itemEditor(t, i) : ''}</div>`;
  };
  const byName = (a, b) => String(a.name).localeCompare(String(b.name)), groups = [['eq', 'Equipped & in hand', t.inventory.filter(i => eqIds.includes(i.id))]];
  for (const [k, n] of INV_CATS) if (k !== 'all') groups.push([k, n, t.inventory.filter(i => !eqIds.includes(i.id) && itemCat(i) === k)]);
  const rows = groups.filter(g => g[2].length).map(([k, n, list]) => { list = list.slice().sort(byName);
    const hits = q ? list.filter(i => low(`${i.name} ${i.notes}`).includes(q)).length : list.length;
    return `<details class="invSec gm" data-sec="${k}" ${q || !sheetInvShut.has(k) ? 'open' : ''} style="${hits ? '' : 'display:none'}"><summary><span class="grow">${esc(n)}</span><span class="n">${list.length}</span></summary>${list.map(rowHTML).join('')}</details>`; }).join('');
  const atkSkills = CATALOG.skills.filter(d => d.kind === 'attack' && !d.passive);
  return `<div class="row"><label>Gold</label><input type="number" min="0" data-f="tok:${t.id}:gold" value="${t.gold}"><span class="muted small grow">Inventory is weightless and unlimited. Lift limit to pick something up: ${liftLimit(t)} lbs.</span></div>
    ${t.inventory.length > 4 ? `<div class="row"><input id="sheetInvQ" class="grow" placeholder="Search this Inventory…" value="${esc(sheetInvQ)}" autocomplete="off"></div>` : ''}
    ${rows || '<div class="muted small">Empty.</div>'}
    <div class="sec" style="margin-top:8px"><h3>Add item</h3>
      <div class="grid2" style="margin-top:0"><div><label>Name</label><input id="niName"></div><div><label>Slot</label><select id="niSlot">${SLOT_TYPES.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></div>
        <div><label>Unlocks Attack Skill</label><select id="niSkill"><option value="">— none / auto from name —</option>${atkSkills.map(d => `<option>${esc(d.n)}</option>`).join('')}</select></div><div><label>Hands / accessory type</label><select id="niHands"><option value="1">1 hand</option><option value="2">2 hands</option><option value="shield">Shield</option><option value="belt">Belt</option><option value="cape">Cape</option></select></div>
        <div><label>Qty</label><input type="number" id="niQty" min="1" value="1"></div><div><label>Weight (lb)</label><input type="number" id="niW" min="0" value="0"></div>
        <div><label><input type="checkbox" id="niCons"> Consumable</label></div><div><label><input type="checkbox" id="niLiving"> Living creature</label></div></div>
      <div class="row" style="margin-top:6px"><input class="grow" id="niNotes" placeholder="Notes"><button class="pri" data-act="invAdd">Add</button></div>
      <div class="muted small">Items start with no stats. A weapon unlocks its Attack Skill while it's in hand (no Skill = untrained, Disadvantage). Open ✎ to add modifiers or grant Skills and Spells while it's equipped.</div></div>`;
}
function bestiaryTab() {
  if (!BESTIARY.length) return '<div class="muted">Bestiary data not found in this file.</div>';
  const q = bUI.q.trim().toLowerCase();
  const floors = [...new Set(BESTIARY.map(e => e.floor).filter(f => f != null))].sort();
  const zones = [...new Set(BESTIARY.filter(e => bUI.floor === 'all' || String(e.floor) === bUI.floor).map(e => e.zone))];
  const hits = BESTIARY.map((e, i) => ({ e, i })).filter(({ e }) =>
    (bUI.floor === 'all' || String(e.floor) === bUI.floor) && (bUI.zone === 'all' || e.zone === bUI.zone) &&
    (bUI.tier === 'all' || (bUI.tier === 'boss' ? /Boss/.test(e.tier) : bUI.tier === 'npc' ? e.tier === 'NPC' : e.tier === 'Mob')) &&
    (!q || (e.name + ' ' + e.type + ' ' + e.zone).toLowerCase().includes(q)));
  let h = `<div class="row"><input class="grow" placeholder="Search name, type or zone…" data-bf="q" value="${esc(bUI.q)}"></div>
    <div class="row"><select data-bf="floor"><option value="all">All floors</option>${floors.map(f => `<option value="${f}" ${bUI.floor === String(f) ? 'selected' : ''}>Floor ${f}</option>`).join('')}</select>
      <select data-bf="tier">${[['all', 'All types'], ['mob', 'Mobs'], ['boss', 'Bosses'], ['npc', 'NPCs']].map(([v, n]) => `<option value="${v}" ${bUI.tier === v ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <label>Spawn ×</label><input type="number" min="1" max="20" data-bf="count" value="${bUI.count}" style="width:50px"></div>
    <div class="row"><select class="grow" data-bf="zone"><option value="all">All zones</option>${zones.map(z => `<option ${bUI.zone === z ? 'selected' : ''}>${esc(z)}</option>`).join('')}</select></div>
    <div class="muted small">${hits.length} of ${BESTIARY.length} · values as printed in the books · <span class="flag">⚑</span> = check against the book</div>`;
  let lastZone = null;
  for (const { e, i } of hits.slice(0, 200)) {
    const zKey = `Floor ${e.floor ?? '–'} · ${e.zone}`;
    if (zKey !== lastZone) { h += `<div class="bZone"><span class="grow">${esc(zKey)}</span>${guideFor(e.zone) ? `<button class="sm" data-act="guide" data-id="${esc(e.zone)}">📖 Guide</button>` : ''}</div>`; lastZone = zKey; }
    const tierShort = e.tier === 'Mob' ? 'Mob' : e.tier === 'NPC' ? 'NPC' : e.tier.replace(' Boss', ' Boss');
    const bp = artFor({ name: e.name });
    h += `<div class="bRow">${bp ? `<span class="dk-pic" style="width:28px;height:28px;background-image:url(${bp});background-size:${artZoom({ name: e.name })}%"></span>` : `<span class="dk-pic ini" style="width:28px;height:28px;background:${/Boss/.test(e.tier) ? '#b45309' : '#7f1d1d'}">${esc(initials(e.name))}</span>`}<b title="${esc(e.name)}">${esc(e.name)} ${/Boss/.test(e.tier) ? '<span class="bossTag">👑 BOSS</span>' : ''}${e.review ? '<span class="flag" title="' + esc(e.review.join(' | ')) + '">⚑</span>' : ''}</b>
      <span class="muted small">${tierShort} · L${e.level ?? '?'} · HB ${e.hbSlots}×${Array.isArray(e.slotValue) ? e.slotValue.join('/') : e.slotValue} · Ev ${e.evade}+F</span>
      <button class="sm" data-act="bDetail" data-id="${i}">${bUI.open === i ? '▴' : '▾'}</button><button class="sm pri" data-act="bSpawn" data-id="${i}">Spawn</button></div>`;
    if (bUI.open === i) h += bestiaryDetail(e);
  }
  if (hits.length > 200) h += `<div class="muted small">Showing first 200 — narrow the search.</div>`;
  return h;
}
function bestiaryDetail(e) {
  const stTxt = ['str', 'int', 'con', 'dex', 'cha'].map(k => `${k[0].toUpperCase() + k.slice(1)} ${e[k] ?? '?'} (+${e[k + 'Mod'] ?? '?'})`).join(' · ');
  return `<div class="bDet"><div>${esc(e.tier)}; ${esc(e.size)} (${e.sizeClass}), ${esc(e.type)}</div>
    <div>Level ${e.level} · Surprise ${e.surprise}+F · Evade ${e.evade}+F · Move ${esc(e.move)} · DR ${e.dr}</div>
    <div>HB ${e.hbSlots} slots × ${Array.isArray(e.slotValue) ? e.slotValue.join('/') : e.slotValue}</div><div>${stTxt}</div>
    ${(e.attacks || []).map(a => `<div>• <b>${esc(a.name)}</b>: ${a.hit}+F to hit, ${esc(a.dmg)} ${esc(a.type)}, ${a.area ? esc(a.area) : a.range + 'ft range'}${(a.tags || []).length ? ', ' + a.tags.map(esc).join(', ') : ''}${(a.effects || []).map(f => `<br>&nbsp;&nbsp;↳ ${esc(f.trigger)}: ${esc(f.debuff)}`).join('')}</div>`).join('') || '<div class="bad">No attacks extracted — see the book.</div>'}
    ${e.noteNames && e.noteNames.length ? `<div>Notes: ${e.noteNames.map(esc).join(', ')}</div>` : e.hasNotes ? '<div>Has special notes</div>' : ''}
    <div class="muted">${esc(e.source)} p.${e.page}</div>
    ${e.review ? `<div class="flag">⚑ ${e.review.map(esc).join('<br>⚑ ')}</div>` : ''}</div>`;
}
function mapTab() {
  const m = state.map;
  return `<div class="sec"><h3>${state.mode === 'explore' ? 'Explore map' : 'Combat map'}</h3><div class="muted small" style="margin-bottom:6px">Explore and Combat each keep their own map, grid, fog and saferooms. Switch modes on the top bar to edit the other one.</div></div>
    ${hoodSection()}
    <div class="sec"><h3>Map image</h3>
      <div class="row"><input type="file" id="mapFile" accept="image/*"></div>
      <div class="row"><label style="width:auto">Map setup (.json)</label><input type="file" id="mapSetupFile" accept=".json,application/json"></div>
      <div class="row"><button class="sm" data-act="saveSetup">Save this map's setup</button><span class="muted small">Image, grid, walls and lights in one file.</span></div>
      <div class="row">${mapImage ? `<span class="muted">${m.width}×${m.height}px</span><span class="grow"></span><button class="warn sm" data-act="clearMap">Remove map</button>` : '<span class="muted">No image. Using a blank board.</span>'}</div></div>
    <div class="sec"><h3>Grid (1 square = 5 ft, diagonals = 5 ft)</h3>
      <div class="row"><label style="width:90px">Square size</label><input type="number" min="10" max="300" data-f="map:cell" value="${m.cell}"> px</div>
      <div class="row"><label style="width:90px">Offset X / Y</label><input type="number" data-f="map:offX" value="${m.offX}"><input type="number" data-f="map:offY" value="${m.offY}"></div>
      ${mapImage ? '' : `<div class="row"><label style="width:90px">Columns / Rows</label><input type="number" min="1" max="200" data-f="map:cols" value="${m.cols}"><input type="number" min="1" max="200" data-f="map:rows" value="${m.rows}"></div>`}
      <div class="row"><label style="width:90px">Line color</label><input type="color" data-f="map:gridColor" value="${esc(m.gridColor)}">
        <input type="range" class="grow" min="0" max="1" step="0.05" data-f="map:gridOpacity" value="${m.gridOpacity}"></div>
      <div class="row"><label><input type="checkbox" data-f="map:showGrid" ${m.showGrid ? 'checked' : ''}> Show grid</label>
        <label><input type="checkbox" data-f="map:snap" ${m.snap ? 'checked' : ''}> Snap tokens to grid</label></div></div>
    <button data-act="fit">Fit map to window</button>`;
}
function coverSection() {
  const cv = state.cover, crew = state.tokens.filter(t => t.kind === 'crawler' && !t.dead);
  const mobs = state.tokens.filter(t => t.kind === 'mob' && !t.hidden && !t.dead && inScene(t));
  return `<div class="sec"><h3>TV cover</h3>
    <div class="grid2" style="margin-top:0"><div><label>Title</label><input list="coverTitles" data-cv="title" value="${esc(cv.title)}"><datalist id="coverTitles"><option>The GM is setting up the board</option><option>Combat incoming</option><option>Boss approaching</option><option>Ambush!</option><option>Setting the stage</option><option>Safe room</option><option>Intermission</option></datalist></div>
      <div><label>Hint shown to players</label><select data-cv="hint"><option value="none" ${cv.hint === 'none' ? 'selected' : ''}>Nothing</option><option value="dots" ${cv.hint === 'dots' ? 'selected' : ''}>Red dot count</option><option value="threat" ${cv.hint === 'threat' ? 'selected' : ''}>Red dots and threat level</option></select></div></div>
    <div class="row" style="margin-top:6px"><input class="grow" data-cv="sub" placeholder="Line under the title" value="${esc(cv.sub)}"></div>
    <div class="row"><label style="width:auto">On reveal</label><select data-cv="onReveal"><option value="none" ${cv.onReveal === 'none' ? 'selected' : ''}>Just show the board</option><option value="combat" ${cv.onReveal === 'combat' ? 'selected' : ''}>Start combat</option><option value="surprise" ${cv.onReveal === 'surprise' ? 'selected' : ''}>Start a Surprise round</option></select></div>
    <div class="muted small" style="margin-bottom:4px">Players see ${cv.hint === 'none' ? 'no hint' : `${mobs.length} red dot${mobs.length === 1 ? '' : 's'}${cv.hint === 'threat' && mobs.some(isBoss) ? ' and "Boss level threat"' : cv.hint === 'threat' && mobs.some(t => t.tier === 'elite') ? ' and "Elite threat"' : ''}`}. Hidden mobs never count.</div>
    ${crew.length ? `<div class="row"><span class="small">Ready-up:</span>${crew.map(t => `<button class="sm ${cv.ready[t.id] ? 'pri' : ''}" data-act="coverReady" data-id="${t.id}">${cv.ready[t.id] ? '✓ ' : ''}${esc(t.name)}</button>`).join('')}</div>` : ''}
    <div class="row">${cv.on ? `<button class="pri" data-act="coverReveal">Reveal battlefield</button><span class="muted small">The TV is covered.</span>` : `<button class="pri" data-act="coverOn">Cover TV</button><span class="muted small">Hides the board on the TV while you set up.</span>`}</div></div>`;
}
function sessionTab() {
  return coverSection() + `<div class="sec"><h3>Player window</h3>
      <div class="row"><button class="pri" data-act="openPlayer">Open Player Window</button></div>
      <div class="muted small">Drag it to your shared screen. It shows Health Bars as slots (no exact numbers), crawler Actions, Debuffs and the clock, and hides hidden tokens.</div></div>${lanSection()}${netSection()}
    <div class="sec"><h3>Save & load</h3>
      <div class="muted small" style="margin-bottom:6px">Everything auto-saves in this browser. Export to keep a copy or move to another computer.</div>
      <div class="row"><button data-act="export">Export encounter (.json)</button></div>
      <div class="row"><label>Import</label><input type="file" id="importFile" accept=".json,application/json"></div>
      <div class="row"><button class="warn" data-act="newEnc">New encounter</button></div></div>
    <div class="muted small">Rules follow the DCC RPG Core Rulebook. See the Rules Reference for page numbers.</div>`;
}


/* ----- Enter your own crawler (or edit one) in one form ----- */
function entryFrom(t) {
  const blank = { id: null, art: '', name: '', race: 'Human', cls: '', level: 1, str: 3, int: 3, con: 3, dex: 3, cha: 3, favor: 1, gold: 0, statPts: 0, notes: '', color: '#2f6fd6',
    skills: [{ name: 'Unarmed Combat', rank: 3 }], spells: [], items: [] };
  if (!t) return blank;
  const eq = new Set(equippedIds(t));
  return { id: t.id, art: t.art && t.art !== 'none' ? t.art : '', name: t.name, race: t.race || 'Human', cls: t.cls || '', level: t.level, str: t.str, int: t.int, con: t.con, dex: t.dex, cha: t.cha, favor: t.favor, gold: num(t.gold), statPts: num(t.statPts), notes: t.notes || '', color: t.color,
    skills: (t.skills || []).map(s => ({ name: s.name, rank: s.rank })), spells: (t.spells || []).map(s => ({ name: s.name, rank: s.rank })),
    items: (t.inventory || []).map(i => ({ id: i.id, name: i.name, qty: num(i.qty, 1), slot: i.slot || 'none', notes: i.notes || '', equip: eq.has(i.id), consumable: !!i.consumable })) };
}
function entryHTML() {
  const E = toolUI.entry, inp = (k, attrs = '') => `<input data-en="${k}" value="${esc(String(E[k] ?? ''))}" ${attrs}>`;
  const rows = (kind, list, cols) => list.map((r, i) => `<div class="enRow">${cols(r, i)}<button class="sm warn" data-act="enDel" data-id="${kind}|${i}" title="Remove">✕</button></div>`).join('');
  const skillDL = `<datalist id="enSkillList">${CATALOG.skills.map(d => `<option value="${esc(d.n)}">`).join('')}</datalist>`, spellDL = `<datalist id="enSpellList">${CATALOG.spells.map(d => `<option value="${esc(d.n)}">`).join('')}</datalist>`;
  const mods = STATS_.map(k => `<div class="tile"><span data-tip="stat:${k}">${k[0].toUpperCase() + k.slice(1)}</span><input type="number" min="1" data-en="${k}" value="${num(E[k])}"><em class="muted small">Mod +${statMod(num(E[k]))}</em></div>`).join('');
  return `<div class="g-k">✍️ CRAWLER ENTRY</div><h2 class="g-t">${E.id ? 'Edit ' + esc(E.name || 'crawler') : 'Add your crawler'}</h2>
    <div class="g-sec"><div class="grid2" style="margin-top:0"><div><label>Name</label>${inp('name', 'placeholder="Crawler name"')}</div><div><label>Level</label>${inp('level', 'type="number" min="1" max="99"')}</div>
      <div><label>Race</label>${inp('race')}</div><div><label>Class</label>${inp('cls', 'placeholder="(none yet)"')}</div>
      <div><label>AI Favor</label>${inp('favor', 'type="number" min="0"')}</div><div><label>Gold</label>${inp('gold', 'type="number" min="0"')}</div>
      <div><label>Unspent Stat points</label>${inp('statPts', 'type="number" min="0"')}</div><div><label>Colour</label><input type="color" data-en="color" value="${esc(E.color)}"></div></div>
      <div class="row">${(() => { const k = E.art || artKeyFor({ kind: 'crawler', name: E.name }); return k && tokenArt[k] ? `<span class="artPick" style="background-image:url(${artURL(tokenArt[k])});background-size:${artZoomKey(k)}%"></span>` : ''; })()}<label style="width:auto">Token art</label><select class="grow" data-en="art"><option value="">Match by first name</option>${artOptions(E.art)}</select></div>
      <div class="muted small" style="margin:6px 0 2px">Stats as written on their sheet, without gear bonuses (equipped items add theirs on top). Health Bar is 10 slots × Con Mod; Mana = Int.</div>
      <div class="tiles" style="grid-template-columns:repeat(5,1fr)">${mods}</div></div>
    <div class="g-sec"><div class="g-h">🛠️ Skills <span class="muted small">(type to search the book's list)</span></div>
      ${rows('skills', E.skills, (r, i) => `<input class="grow" list="enSkillList" data-en="skills.${i}.name" value="${esc(r.name)}" placeholder="Skill"><label class="small">Rank</label><input type="number" min="0" max="20" data-en="skills.${i}.rank" value="${num(r.rank)}" style="width:64px">`)}
      <button class="sm" data-act="enAdd" data-id="skills">+ Skill</button></div>
    <div class="g-sec"><div class="g-h">🔮 Spells</div>
      ${rows('spells', E.spells, (r, i) => `<input class="grow" list="enSpellList" data-en="spells.${i}.name" value="${esc(r.name)}" placeholder="Spell"><label class="small">Rank</label><input type="number" min="1" max="20" data-en="spells.${i}.rank" value="${num(r.rank, 1)}" style="width:64px">`)}
      <button class="sm" data-act="enAdd" data-id="spells">+ Spell</button><div class="muted small">Damage Spells get an attack automatically. New Spells go on the Hotlist if there's room.</div></div>
    <div class="g-sec"><div class="g-h">🎒 Inventory</div>
      ${rows('items', E.items, (r, i) => `<input class="grow" data-en="items.${i}.name" value="${esc(r.name)}" placeholder="Item"><input type="number" min="1" data-en="items.${i}.qty" value="${num(r.qty, 1)}" style="width:56px" title="Quantity">
        <select data-en="items.${i}.slot">${SLOT_TYPES.map(([k, n]) => `<option value="${k}" ${r.slot === k ? 'selected' : ''}>${esc(n.split(' (')[0])}</option>`).join('')}</select>
        <label class="small"><input type="checkbox" data-en="items.${i}.equip" ${r.equip ? 'checked' : ''} ${r.slot === 'none' ? 'disabled' : ''}> worn</label><label class="small"><input type="checkbox" data-en="items.${i}.consumable" ${r.consumable ? 'checked' : ''}> uses up</label>
        <input class="grow" data-en="items.${i}.notes" value="${esc(r.notes)}" placeholder="Notes / effects" style="flex-basis:100%">`)}
      <button class="sm" data-act="enAdd" data-id="items">+ Item</button><div class="muted small">Item bonuses, granted Skills and weapon links can be set on the Sheet's Inventory tab after saving.</div></div>
    <div class="g-sec"><div class="g-h">📜 Notes</div><textarea data-en="notes" rows="3" style="width:100%">${esc(E.notes)}</textarea></div>
    ${skillDL}${spellDL}
    <div class="row" style="margin-top:10px"><span class="muted small grow">${E.id ? 'Saving updates this crawler. Their position, HB and Mana stay as they are.' : 'Saving puts them on the map and in the roster.'}</span><button class="pri" data-act="enSave">✔ Save crawler</button></div>`;
}
function entrySave() {
  const E = toolUI.entry; if (!String(E.name || '').trim()) { toast('Give the crawler a name.'); return false; }
  let t = E.id && tok(E.id), isNew = !t;
  if (isNew) { t = tokenDefaults('crawler'); const p = viewCenterCell(); Object.assign(t, { x: p.x, y: p.y }); t.hotbar = Array.from({ length: 10 }, () => null); t.inventory = []; t.equip = { head: null, torso: null, arms: null, legs: null, feet: null, handL: null, handR: null, gloves: null, cape: null, acc: [] }; t.attacks = []; }
  Object.assign(t, { name: E.name.trim(), race: E.race || 'Human', cls: E.cls || '', level: Math.max(1, num(E.level, 1)), favor: Math.max(0, num(E.favor)), gold: Math.max(0, num(E.gold)), statPts: Math.max(0, num(E.statPts)), notes: E.notes, color: E.color });
  if (E.art) t.art = E.art; else if (t.art !== 'none') delete t.art;
  STATS_.forEach(k => t[k] = Math.max(1, num(E[k], 1)));
  t.skills = E.skills.filter(s => String(s.name).trim()).map(s => { const d = skillDef(s.name.trim()), old = (t.skills || []).find(x => low(x.name) === low(s.name)); return { ...(old || {}), name: d ? d.n : s.name.trim(), rank: clamp(num(s.rank), 0, 20) }; });
  t.spells = E.spells.filter(s => String(s.name).trim()).map(s => { const d = spellDef(s.name.trim()); return { name: d ? d.n : s.name.trim(), rank: clamp(num(s.rank, 1), 1, 20) }; });
  const keep = new Set();
  for (const r of E.items.filter(r => String(r.name).trim())) {
    let it = r.id && itemOf(t, r.id);
    if (!it) { it = normItem({ id: uid(), name: r.name.trim() }); t.inventory.push(it); }
    Object.assign(it, { name: r.name.trim(), qty: Math.max(1, num(r.qty, 1)), slot: r.slot || 'none', notes: r.notes || '', consumable: !!r.consumable });
    keep.add(it.id);
    const on = equippedIds(t).includes(it.id);
    if (r.equip && !on && it.slot !== 'none') equipItem(t, it.id); else if (!r.equip && on) unequip(t, it.id);
  }
  for (const i of [...t.inventory]) if (!keep.has(i.id)) { unequip(t, i.id); t.inventory = t.inventory.filter(x => x !== i); t.hotbar = t.hotbar.map(x => x && x.type === 'item' && x.ref === i.id ? null : x); }
  t.hotbar = t.hotbar.map(x => x && x.type === 'spell' && !t.spells.some(s => s.name === x.ref) ? null : x);
  t.spells.forEach(s => addToHotbar(t, { type: 'spell', ref: s.name }));
  t.inventory.filter(i => i.consumable).forEach(i => addToHotbar(t, { type: 'item', ref: i.id }));
  syncSpellAttacks(t);
  t.hbSlots = 10; t.mp = isNew ? mpMax(t) : Math.min(num(t.mp), mpMax(t)); if (isNew) t.hb = t.hbSlots;
  if (isNew) { t.actions = state.combat.active ? actionsMax(t) : 0; state.tokens.push(t); }
  state.sel.attacker = t.id; openTok = t.id;
  log(`${isNew ? 'Added' : 'Updated'} crawler ${t.name} (Level ${t.level}${t.race ? ' ' + t.race : ''}${t.cls ? ' ' + t.cls : ''}).`);
  return t;
}
document.addEventListener('input', e => enField(e.target));
document.addEventListener('change', e => { if (enField(e.target) && (e.target.type === 'checkbox' || e.target.tagName === 'SELECT' || e.target.dataset.en === 'name')) renderTool(); });
function enField(el) {
  const path = el && el.dataset && el.dataset.en; if (!path || !toolUI.entry) return false;
  const E = toolUI.entry, v = el.type === 'checkbox' ? el.checked : el.value, p = path.split('.');
  if (p.length === 1) E[p[0]] = v; else { const row = E[p[0]][num(p[1])]; if (row) row[p[2]] = v; }
  return true;
}
function crawlerAct(name, id) {
  switch (name) {
    case 'randGo': { const R = toolUI.rand, n = clamp(num(R.count, 1), 1, 6); let last;
      mutate(() => { const made = []; for (let i = 0; i < n; i++) { last = makeRandom(num(R.level, 1), R.focus); rcAutoRandom(last); made.push(last.name); }
        state.sel.attacker = last.id; openTok = last.id; log(`Rolled ${made.join(', ')} (Level ${R.level}, ${FOCI.find(f => f[0] === R.focus)[1].slice(3)}, Standard Array).`); });
      closeModal(); gmTool = null; tab = 'sheet'; renderSide(); return true; }
    case 'enOpen': toolUI.entry = entryFrom(id ? tok(id) : null); openTool('entry'); return true;
    case 'enAdd': toolUI.entry[id].push(id === 'skills' ? { name: '', rank: 1 } : id === 'spells' ? { name: '', rank: 1 } : { name: '', qty: 1, slot: 'none', notes: '', equip: false, consumable: false }); renderTool(); return true;
    case 'enDel': { const [k, i] = id.split('|'); toolUI.entry[k].splice(num(i), 1); renderTool(); return true; }
    case 'enSave': { let made; mutate(() => { made = entrySave(); return made ? undefined : false; }); if (made) { closeModal(); gmTool = null; toolUI.entry = null; tab = 'sheet'; renderSide(); toast(`${made.name} saved.`); } return true; }
  }
  return false;
}



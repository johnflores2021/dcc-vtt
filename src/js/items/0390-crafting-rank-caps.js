/* ---------- v.0048: crafting Rank caps and one enchantment per property (p. 184, 186, 199, 223) ---------- */
const skillRank = (t, n) => { const s = (effectiveSkills(t) || []).find(x => low(x.name) === low(n)); return s ? num(s.rank) : 0; };
function enchCap(t, skill) { // highest enchantment bonus this crawler can make with this skill; 0 = none
  const r = t ? skillRank(t, skill) : 0;
  if (skill === 'Smithing') return { max: r >= 10 ? 10 : r >= 5 ? 5 : 0, why: 'Smithing makes no bonuses below Rank 5 (Rank 5: up to +5, Rank 10: up to +10)' };
  if (skill === 'Alchemy') return { max: r >= 5 ? 10 : r >= 1 ? 5 : 0, why: 'Alchemy needs Rank 1 (up to +5; Rank 5: up to +10)' };
  if (skill === 'Calligraphy') return { max: r >= 10 ? 10 : 0, why: 'Calligraphy writes scrolls from Rank 10 (scroll Rank can\'t pass the Spell\'s Rank)' };
  return { max: r >= 1 ? 10 : 0, why: `Magic crafting needs at least Rank 1 in ${skill}` };
}
function enchProp(C) { return C.ench === 'stat' ? 'stat:' + C.stat : C.ench === 'dr' ? 'dr' : C.ench === 'skill' || C.ench === 'passive' ? 'skill:' + low(C.skillName) : 'other:' + low((C.other || '').trim()); }
function hasEnchProp(i, prop) { // the same property can't be added twice (p. 223); loot bonuses count too
  if ((i.ench || []).includes(prop)) return true;
  const [k, v] = prop.split(':');
  if (k === 'stat') return num((i.mods || {})[v]) !== 0;
  if (k === 'dr') return num((i.mods || {}).dr) !== 0;
  if (k === 'skill') return (i.grantSkills || []).some(g => low(g.name) === v);
  return false;
}
function craftHTML() {
  const C = toolUI.craft, crew = state.tokens.filter(t => t.kind === 'crawler' && !t.dead);
  if (!crew.some(t => t.id === C.who)) C.who = crew[0] ? crew[0].id : '';
  const t = tok(C.who), sz = ITEM_SIZES[num(C.size)] || ITEM_SIZES[0], et = ENCH_TYPES.find(x => x[0] === C.ench) || ENCH_TYPES[0], items = t ? t.inventory.filter(i => !i.lootBox) : [];
  const dcEnch = 10 + num(C.bonus, 1) * et[2], dcU = 10 + 2 * F(), ci = items.find(i => i.id === C.item), enchN = ci ? num(ci.enchants) : 0;
  const cap = enchCap(t, C.cskill || 'Smithing'), dup = !!ci && hasEnchProp(ci, enchProp(C)), capBad = num(C.bonus, 1) > cap.max; // v.0048
  const mode = [['common', '🧺 Common item'], ['uncommon', '🔨 Uncommon item'], ['enchant', '✨ Enchant']];
  return `<div class="g-k">🛠️ GM TOOLS</div><h2 class="g-t">Crafting &amp; Enchanting</h2><div class="g-tag">Book p. 221–226 · out of combat</div>
    <div class="row"><select data-mf="craft.who">${crew.map(c => `<option value="${c.id}" ${c.id === C.who ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
      ${t ? `<span class="tag">🧩 Misc. Junk ${num(t.junk)}</span><button class="sm" data-act="craftJunk" data-id="-1">−</button><button class="sm" data-act="craftJunk" data-id="1">+</button><span class="tag">🪙 ${num(t.gold).toLocaleString()} gold</span>` : ''}</div>
    <div class="subtabs">${mode.map(([k, n]) => `<button class="${C.mode === k ? 'on' : ''}" data-act="craftMode" data-id="${k}">${n}</button>`).join('')}</div>
    ${C.mode === 'common' ? `<div class="small" style="margin:6px 0">Household or grocery-store items with limited moving parts (not food or water) cost 1 Misc. Junk. No check needed.</div>
      <div class="row"><input class="grow" data-mf="craft.name" placeholder="e.g. Egg beater, Roll of tape, Rubber gloves" value="${esc(C.name || '')}"><button class="pri" data-act="craftCommon" ${t && num(t.junk) >= 1 ? '' : 'disabled'}>Spend 1 Junk</button></div>`
    : C.mode === 'uncommon' ? `<div class="small" style="margin:6px 0">Things that wouldn't fit in a kitchen drawer. Unopposed ${C.moving ? 'Engineering' : 'Fabricate'} check (DC ${dcU}). Takes size × size hours.</div>
      <div class="row"><input class="grow" data-mf="craft.name" placeholder="e.g. Rope ladder" value="${esc(C.name || '')}"></div>
      <div class="row"><select data-mf="craft.size">${ITEM_SIZES.map(([n, ex, j], i) => `<option value="${i}" ${num(C.size) === i ? 'selected' : ''}>${n} (${ex}) · ${j} Junk · ${(i + 1) * (i + 1)} h</option>`).join('')}</select>
        <label><input type="checkbox" data-mf="craft.moving" ${C.moving ? 'checked' : ''}> Moving parts</label></div>
      <div class="row"><span class="muted small grow">Needs ${sz[2]} Misc. Junk${t ? ` (has ${num(t.junk)})` : ''}.</span><button class="pri" data-act="craftUncommon" ${t && num(t.junk) >= sz[2] ? '' : 'disabled'}>🎲 Craft</button></div>`
    : `${F() < 4 ? '<div class="flag small" style="margin:6px 0">Enchanting is a Fourth Floor (and beyond) thing in the book. You can still use it here.</div>' : ''}
      <div class="row"><select class="grow" data-mf="craft.item"><option value="">Pick an item…</option>${items.map(i => `<option value="${i.id}" ${C.item === i.id ? 'selected' : ''}>${esc(i.name)}${num(i.enchants) ? ` · ${i.enchants} ench.` : ''}</option>`).join('')}</select></div>
      <div class="row"><select data-mf="craft.ench">${ENCH_TYPES.map(([k, n, m]) => `<option value="${k}" ${C.ench === k ? 'selected' : ''}>${n} (DC 10 + Bonus×${m})</option>`).join('')}</select>
        <label>Bonus</label><select data-mf="craft.bonus">${Array.from({ length: 10 }, (_, i) => i + 1).map(n => `<option ${num(C.bonus, 1) === n ? 'selected' : ''} ${n > cap.max ? 'disabled' : ''}>${n}</option>`).join('')}</select></div>
      <div class="row">${C.ench === 'stat' ? `<select data-mf="craft.stat">${STATS5.map(k => `<option value="${k}" ${C.stat === k ? 'selected' : ''}>${STAT_NAMES[k]}</option>`).join('')}</select>`
        : C.ench === 'skill' || C.ench === 'passive' ? `<select data-mf="craft.skillName"><option value="">Pick a Skill…</option>${CATALOG.skills.filter(d => C.ench === 'passive' ? d.passive : !d.passive).map(d => `<option ${C.skillName === d.n ? 'selected' : ''}>${esc(d.n)}</option>`).join('')}</select>`
        : C.ench === 'other' ? `<input class="grow" data-mf="craft.other" placeholder="e.g. AS: target gains Woozy" value="${esc(C.other || '')}">` : ''}
        <label>Crafting skill</label><select data-mf="craft.cskill">${CRAFT_SKILLS.map(n => `<option ${C.cskill === n ? 'selected' : ''}>${n}</option>`).join('')}</select><label>Table tier</label><input type="number" min="1" max="10" data-mf="craft.table" value="${num(C.table, 1)}"></div>
      <div class="row"><span class="muted small grow">DC ${dcEnch} · ${num(C.bonus, 1)} hour${num(C.bonus, 1) > 1 ? 's' : ''}${enchN >= 3 ? ` · <b class="bad">${enchN} enchantments already: 1d10, on 5 or less it breaks for good</b>` : ''}</span></div>${cap.max === 0 || capBad ? `<div class="flag small" style="margin:4px 0">${esc(cap.why)}. ${t ? esc(t.name) : ''} has ${esc(C.cskill || 'Smithing')} Rank ${t ? skillRank(t, C.cskill || 'Smithing') : 0}${cap.max ? `, so the bonus can be at most +${cap.max}` : ''}.</div>` : ''}${dup ? `<div class="flag small" style="margin:4px 0">${esc(ci.name)} already has this property. An item can't get the same enchantment twice (p. 223).</div>` : ''}<div class="row"><span class="grow"></span><button class="pri" data-act="craftEnchant" ${t && ci && !dup && !capBad ? '' : 'disabled'}>🎲 Enchant</button></div>`}
    ${C.last ? `<div class="rolls">${C.last.map(esc).join('<br>')}</div>` : ''}`;
}
function craftAct(name, id) {
  const C = toolUI.craft, t = tok(C.who);
  switch (name) {
    case 'craftMode': C.mode = id; C.last = null; renderTool(); return true;
    case 'craftJunk': if (t) mutate(() => { t.junk = Math.max(0, num(t.junk) + num(id)); }); renderTool(); return true;
    case 'craftCommon': { if (!t || num(t.junk) < 1) return true; const n = (C.name || '').trim() || 'Household item';
      mutate(() => { t.junk--; t.inventory.push(normItem({ id: uid(), name: n, notes: 'Pulled from Misc. Junk.' })); log(`${t.name} spends 1 Misc. Junk: ${n}.`); }); C.last = [`${n} added to ${t.name}'s Inventory.`]; C.name = ''; renderTool(); return true; }
    case 'craftUncommon': { const sz = ITEM_SIZES[num(C.size)]; if (!t || num(t.junk) < sz[2]) return true; if (!(C.name || '').trim()) return toast('Name the item first.'), true; const n = (C.name || '').trim(), dc = 10 + 2 * F(), hrs = (num(C.size) + 1) ** 2;
      let r; mutate(() => { r = craftRoll(t, C.moving ? 'Engineering' : 'Fabricate', dc, 0); passTime(hrs * 3600, `${t.name} crafts ${n}`);
        if (r.ok) { t.junk -= sz[2]; t.inventory.push(normItem({ id: uid(), name: n, notes: `Crafted (${sz[0]}).` })); }
        else { const back = r.miss >= 10 ? 0 : r.miss >= 3 ? Math.floor(sz[2] / 2) : sz[2]; t.junk -= sz[2] - back; }
        log(`${t.name} crafts ${n}: ${r.text} → ${r.ok ? 'Success' : `Fail by ${r.miss}, ${salvage(r.miss)}`}.`); });
      C.last = [r.text, r.ok ? `✔ Success! ${n} added (${hrs} h passed).` : `✘ Failed by ${r.miss}: ${salvage(r.miss)} (${hrs} h passed).`]; renderTool(); return true; }
    case 'craftEnchant': { const i = t && t.inventory.find(x => x.id === C.item); if (!i) return true; const et = ENCH_TYPES.find(x => x[0] === C.ench), b = num(C.bonus, 1), dc = 10 + b * et[2], lines = [];
      if ((C.ench === 'skill' || C.ench === 'passive') && !C.skillName) return toast('Pick a Skill first.'), true;
      { const cap = enchCap(t, C.cskill || 'Smithing'); if (b > cap.max) return toast(`${cap.why}.`), true; if (hasEnchProp(i, enchProp(C))) return toast(`${i.name} already has that property (p. 223).`), true; } // v.0048
      mutate(() => {
        if (num(i.enchants) >= 3) { const d = dN(1, 10); lines.push(`Over-enchanting: d10 ${d}`); if (d <= 5) { t.inventory = t.inventory.filter(x => x !== i); lines.push(`💥 ${i.name} breaks for good.`); log(`${i.name} shatters from over-enchanting.`); return; } }
        const r = craftRoll(t, C.cskill || 'Smithing', dc, num(C.table, 1)); lines.push(r.text); passTime(b * 3600, `${t.name} enchants ${i.name}`);
        if (r.crit) { i.broken = true; lines.push('Critical Fail: the item breaks (it can be Repaired).'); }
        else if (!r.ok) lines.push(`Failed by ${r.miss}: ${salvage(r.miss)}.`);
        else { i.mods = i.mods || {}; i.grantSkills = i.grantSkills || [];
          if (C.ench === 'stat') i.mods[C.stat] = num(i.mods[C.stat]) + b;
          else if (C.ench === 'dr') i.mods.dr = num(i.mods.dr) + b;
          else if (C.ench === 'skill' || C.ench === 'passive') i.grantSkills.push({ name: C.skillName, rank: b });
          else i.notes = `${i.notes ? i.notes + ' ' : ''}Enchant +${b}: ${C.other || 'special effect'}.`;
          if (enchProp(C) !== 'other:') i.ench = [...(i.ench || []), enchProp(C)];
          i.enchants = num(i.enchants) + 1; lines.push(`✔ ${i.name} enchanted (${i.enchants} enchantment${i.enchants > 1 ? 's' : ''}).`); }
        log(`${t.name} enchants ${i.name}: ${lines.join(' · ')}`);
      });
      C.last = lines; renderTool(); return true; }
  }
  return false;
}


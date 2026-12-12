/* ---------- v.0055: Workshop, part 2: crafting tables, scrolls, potions, concoctions, explosives, Salvage, recipes (p. 198, 222–227) ---------- */
// ===== Crafting tables: tier 1–10, +1 per new Floor, added to the check; the lowest tier counts (p. 223) =====
const TABLE_TYPES = ['Alchemy', 'Arcanist', 'Armorer', 'Engineering', 'Metalworking', "Sapper's", 'Writing'];
const MAGIC_KINDS = ['enchant', 'scroll', 'potion', 'concoct', 'explosive'];
var iedDie = (t, p) => p && p.eskill === 'Improvised Explosive Device' && skillRank(t, 'Improvised Explosive Device') >= 10 ? 10 : 6; // v.0309: IED R10 devices deal d10s
const tableTier = tb => Math.min(10, Math.max(1, num(tb.base, 1) + Math.max(0, F() - num(tb.floor, F())) + num(tb.coupons)));
function tableType(t, p) {
  if (p.kind === 'scroll') return 'Writing';
  if (p.kind === 'potion' || p.kind === 'concoct') return 'Alchemy';
  if (p.kind === 'explosive') return p.eskill === 'Improvised Explosive Device' ? null : "Sapper's"; // v.0309: IED works without (can't use) a Sapper's Table
  if (p.kind !== 'enchant') return null;
  const s = p.cskill || 'Smithing', it = p.itemId && itemOf(t, p.itemId);
  return s === 'Smithing' ? (it && it.slot === 'hand' ? 'Metalworking' : 'Armorer') : ({ Alchemy: 'Alchemy', Calligraphy: 'Writing', Arcane: 'Arcanist', Engineering: 'Engineering', 'Explosives Handling': "Sapper's", 'Goblin Explosives': "Sapper's" })[s] || null;
}
function bestTable(t, type) { const ts = (t.tables || []).filter(x => x.type === type); return ts.length ? Math.max(...ts.map(tableTier)) : 0; }
function craftTier(t, p) { const ty = tableType(t, p); if (!ty) return 0; return bestTable(t, ty) || num(p.table); }
function tableNote(t, p) { const ty = tableType(t, p); if (!ty) return 'No table needed.'; const n = bestTable(t, ty); return n ? `${ty} Table, tier ${n} (+${n} to the roll)` : `Needs a ${ty} Table (none yet)`; }
function craftWarn(t, p) {
  const w = []; if (!MAGIC_KINDS.includes(p.kind)) return w;
  if (F() < 4) w.push('Magic crafting starts on the Fourth Floor (p. 222).');
  const ty = tableType(t, p); if (ty && !bestTable(t, ty)) w.push(`No ${ty} Table: the book needs one. The GM can still approve.`);
  return w;
}

// ===== New project kinds =====
CRAFT_KINDS.splice(3, 0, ['scroll', '📜 Scroll'], ['potion', '🧪 Potion'], ['concoct', '⚗️ Concoction'], ['explosive', '💣 Explosive'], ['salvage', '♻️ Salvage']);
Object.assign(deckCraft, { spell: '', rank: 1, qty: 1, dice: 1, splash: 0, blast: 0, dmgType: 'Bludgeoning', notes: '', recipeId: '', dcType: 'other', eskill: 'Explosives Handling' });
const DC_MULT = { stat: 2, skill: 4, dr: 6, passive: 6, other: 4 };
const potionBonus = i => num(i && (i.bonus || (i.use && i.use.bonus)));
const expBonus = p => Math.max(1, num(p.dice, 1)) + num(p.splash) + 2 * num(p.blast);
const isVolatile = i => !!i && (/volatile/i.test(`${i.name} ${i.notes || ''}`) || (i.tags || []).includes('volatile'));
const isMagicPaper = i => !!i && /magic(al)? paper/i.test(i.name);
const recipeOf = id => (state.recipes || []).find(r => r.id === id);
newCraft = (orig => function (t, src) {
  const p = orig(t, src);
  Object.assign(p, { spell: String(src.spell || ''), rank: Math.max(1, Math.min(15, num(src.rank, 1))), qty: Math.max(1, Math.min(10, num(src.qty, 1))), dice: Math.max(1, Math.min(10, num(src.dice, 1))),
    splash: Math.max(0, Math.min(4, num(src.splash))), blast: Math.max(0, Math.min(4, num(src.blast))), dmgType: String(src.dmgType || 'Bludgeoning').slice(0, 20), notes: String(src.notes || '').slice(0, 120),
    recipeId: String(src.recipeId || ''), dcType: DC_MULT[src.dcType] ? src.dcType : 'other', eskill: ['Goblin Explosives', 'Improvised Explosive Device'].includes(src.eskill) ? src.eskill : 'Explosives Handling' });
  const r = p.kind === 'potion' && recipeOf(p.recipeId); if (r) Object.assign(p, { name: r.name, notes: r.notes, bonus: num(r.bonus, 1), dcType: r.dcType || 'other' });
  if (p.kind === 'explosive') p.bonus = expBonus(p);
  p.dc = craftCalc(t, p).dc; return p;
})(newCraft);
craftCalc = (orig => function (t, p) {
  const b = Math.max(1, num(p.bonus, 1));
  if (p.kind === 'scroll') return { skill: 'Calligraphy', dc: 10 + 4 * num(p.rank, 1), hours: num(p.rank, 1), junk: 0 };
  if (p.kind === 'potion') { const extra = p.recipeId ? Math.max(0, num(p.qty, 1) - 1) : 0; return { skill: 'Alchemy', dc: 10 + (DC_MULT[p.dcType] || 4) * b, hours: b + extra * b / 60, junk: 0 }; } // a known recipe: 1 minute per bonus level for each extra potion (p. 226)
  if (p.kind === 'concoct') return { skill: 'Alchemy', dc: 10 + 4 * b, hours: b / 60, junk: 0 }; // 1 minute per bonus level (p. 227)
  if (p.kind === 'explosive') { const e = expBonus(p), ied = p.eskill === 'Improvised Explosive Device' && skillRank(t, 'Improvised Explosive Device') >= 5; return { skill: p.eskill || 'Explosives Handling', dc: 10 + 4 * e, hours: ied ? e / 2 : e, junk: 0 }; } // v.0309: IED R5 = half the time
  if (p.kind === 'salvage') return { skill: 'Salvage', dc: 10 + 2 * F(), hours: skillRank(t, 'Salvage') >= 5 ? .5 : 1, junk: 0 };
  return orig(t, p);
})(craftCalc);
craftLabel = (orig => function (t, p) {
  const i = p.itemId && itemOf(t, p.itemId);
  if (p.kind === 'scroll') return `Scroll of ${p.spell || '?'} (Rank ${num(p.rank, 1)})`;
  if (p.kind === 'potion') return `Brew ${p.name || 'a potion'} (+${num(p.bonus, 1)})${num(p.qty, 1) > 1 && p.recipeId ? ` ×${p.qty}` : ''}`;
  if (p.kind === 'concoct') return `Concoction: ${p.name || '?'} (+${num(p.bonus, 1)})`;
  if (p.kind === 'explosive') return `${p.name || 'Explosive'}: ${num(p.dice, 1)}d${iedDie(t, p)} ${p.dmgType}${num(p.splash) ? ` · ${5 * num(p.splash)}ft Splash` : ''}${num(p.blast) ? ` · ${5 * num(p.blast)}ft Blast` : ''}`;
  if (p.kind === 'salvage') return `Salvage ${i ? i.name : '(item)'}`;
  return orig(t, p);
})(craftLabel);
craftCheck = (orig => function (t, p) {
  const base = orig(t, p); if (base) return base;
  const mats = (p.mats || []).map(m => itemOf(t, m.itemId)).filter(Boolean), r = k => skillRank(t, k);
  if (p.kind === 'scroll') {
    if (r('Calligraphy') < 10) return `Writing scrolls needs Calligraphy Rank 10 (${t.name} has ${r('Calligraphy')}).`;
    const sp = findSpell(p.spell); if (!sp) return 'Pick the Spell.';
    const known = num((effectiveSpells(t).find(x => low(x.name) === low(sp)) || {}).rank), onBar = (t.hotbar || []).some(h => { const x = h && h.type === 'item' && itemOf(t, h.ref); return x && low(x.name).includes(low(sp)) && /scroll/i.test(x.name); });
    if (!known && !onBar) return `${t.name} has to know ${sp} or have its scroll on the Hotlist (p. 226).`;
    if (known && num(p.rank, 1) > known && !onBar) return `The scroll's Rank can't pass ${t.name}'s Rank ${known} in ${sp}.`;
    if (!mats.some(isMagicPaper)) return 'Add Magic Paper as a material.';
  }
  if (p.kind === 'potion') { if (!String(p.name || '').trim()) return 'Name the potion.'; const cap = enchCap(t, 'Alchemy'); if (num(p.bonus, 1) > cap.max) return cap.max ? `${t.name} has Alchemy Rank ${r('Alchemy')}, so the bonus can be at most +${cap.max}.` : cap.why + '.'; if (num(p.qty, 1) > 1 && !p.recipeId) return 'Batches need a known recipe.'; }
  if (p.kind === 'concoct') {
    if (r('Alchemy') < 1) return 'Concoctions need Alchemy Rank 1.';
    if (!String(p.name || '').trim()) return 'Say what you are aiming for.';
    const pots = mats.filter(i => itemCat(i) === 'use'); if (pots.length < 2) return 'Add two or more potions as materials.';
    const sum = pots.reduce((a, i) => a + potionBonus(i), 0); if (pots.every(potionBonus) && num(p.bonus, 1) > sum) return `The aim can't pass the potions' combined bonus (+${sum}) (p. 227).`;
  }
  if (p.kind === 'explosive') { if (r(p.eskill) < 1) return `Explosives need ${p.eskill} Rank 1.`; if (!mats.some(isVolatile)) return 'Add a volatile component (from a disarmed trap) as a material (p. 226).'; }
  if (p.kind === 'salvage') { const i = p.itemId && itemOf(t, p.itemId); if (!i || i.lootBox) return 'Pick the item to break down.'; if (/dynamite|explosive|grenade|bomb/i.test(i.name)) return 'Explosives are broken down with Bomb Surgeon, not Salvage (p. 186).'; }
  return '';
})(craftCheck);

// ===== Results =====
craftResolve = (orig => function (p, ok, miss, tier) {
  if (!['scroll', 'potion', 'concoct', 'explosive', 'salvage'].includes(p.kind)) return orig(p, ok, miss, tier);
  const t = tok(p.crawlerId); if (!t) return;
  const k = craftCalc(t, p), crit = tier === 'Critical Fail', keep = ok ? 0 : p.kind === 'concoct' ? 0 : miss <= 2 && !crit ? 1 : miss <= 9 ? .5 : 0;
  const cost = { mats: (p.mats || []).map(m => { const x = itemOf(t, m.itemId); return x ? { ...x, qty: m.qty } : null; }).filter(Boolean) };
  if (k.hours) passTime(k.hours * 3600, `${t.name}: ${craftLabel(t, p)}`);
  if (p.kind !== 'salvage') for (const m of p.mats || []) { const x = itemOf(t, m.itemId); if (!x) continue; const used = num(m.qty, 1) - Math.floor(num(m.qty, 1) * keep); x.qty = num(x.qty, 1) - used; if (x.qty <= 0) removeFromBag(t, x.id); }
  let res = '';
  if (p.kind === 'concoct') { // Table 48
    const b = num(p.bonus, 1);
    if (tier === 'Critical Hit') { addToBag(t, { name: p.name, notes: p.notes || 'A unique concoction.', consumable: true, bonus: b + 1 }); addRecipe({ name: p.name, notes: p.notes, bonus: b + 1, dcType: 'other', by: t.name, invented: true }); res = `Critical Hit: something unique and stronger. ${t.name} is credited as the inventor (1 gold each time a copy is used).`; }
    else if (tier === 'Amazing Success') { addToBag(t, { name: p.name, notes: p.notes, consumable: true, bonus: b }); addRecipe({ name: p.name, notes: p.notes, bonus: b, dcType: 'other', by: t.name }); res = 'Amazing Success: at least as good as both potions, maybe better (GM).'; }
    else if (ok) { addToBag(t, { name: p.name, notes: `${p.notes ? p.notes + ' ' : ''}(Standard Success: only slightly improves one of the two potions; GM adjusts.)`, consumable: true, bonus: b }); res = 'Standard Success: it only slightly improves one of the potions. The GM sets the exact effect.'; }
    else if (crit) { const r = rollExpr(`${b}d6`) || { total: 0 }; log(applyDamage(t, r.total, { type: 'Acid' })); res = `Critical Fail: it blows up for ${b}d6 = ${r.total} Acid.`; }
    else res = 'The mixture is inert. The potions are lost.';
  } else if (ok) {
    if (p.kind === 'scroll') { const sp = findSpell(p.spell); addToBag(t, { name: `Scroll of ${sp} (Rank ${num(p.rank, 1)})`, notes: 'One use. Casts the Spell with no Mana, then crumbles.', consumable: true, use: { kind: 'scroll', spell: sp, rank: num(p.rank, 1) } }); res = `Scroll of ${sp} (Rank ${p.rank}) is ready.`; }
    if (p.kind === 'potion') { const n = p.recipeId ? num(p.qty, 1) : 1; addToBag(t, { name: p.name.trim(), notes: p.notes, consumable: true, qty: n, bonus: num(p.bonus, 1) }); if (!p.recipeId) addRecipe({ name: p.name.trim(), notes: p.notes, bonus: num(p.bonus, 1), dcType: p.dcType, by: t.name }); res = `${n > 1 ? n + '× ' : ''}${p.name.trim()} brewed.${p.recipeId ? '' : ' The recipe is saved.'}`; }
    if (p.kind === 'explosive') { const dd = iedDie(t, p); addToBag(t, { name: p.name || `${p.dice}d${dd} Explosive`, notes: `${p.dice}d${dd} ${p.dmgType} damage${num(p.splash) ? `, ${5 * p.splash}ft Splash` : ''}${num(p.blast) ? `, ${5 * p.blast}ft Blast radius` : ''}. Can't be upgraded; break it down with Bomb Surgeon.`, consumable: true, bonus: expBonus(p), craftCost: cost }); res = `${p.name || 'Explosive'} is ready.`; }
    if (p.kind === 'salvage') { const i = itemOf(t, p.itemId); if (i) { const all = skillRank(t, 'Salvage') >= 10, c = i.craftCost || {};
      removeFromBag(t, i.id); const back = (c.mats || []).map(m => ({ ...m, qty: all ? num(m.qty, 1) : Math.floor(num(m.qty, 1) / 2) })).filter(m => m.qty > 0); back.forEach(m => addToBag(t, m));
      const j = all ? num(c.junk) : Math.floor(num(c.junk) / 2); t.junk = num(t.junk) + j;
      res = back.length || j ? `${i.name} broken down: ${[...back.map(m => `${m.name}${m.qty > 1 ? ' ×' + m.qty : ''}`), j ? j + ' Misc. Junk' : ''].filter(Boolean).join(', ')}.` : `${i.name} broken down. GM: hand out what's recovered (${all ? 'all' : 'half'} the important materials, p. 198).`; } }
  } else res = `Failed by ${miss}: ${keep === 1 ? 'all' : keep ? 'half the' : 'no'} materials salvaged.`;
  p.status = ok ? 'done' : 'failed'; p.result = res; p.at = Date.now();
  log(`🛠️ ${t.name} — ${craftLabel(t, p)}: ${res}`);
  if (ok) celebrate('CRAFTED', [t.name, craftLabel(t, p)], '#f59e0b');
})(craftResolve);
function addRecipe(r) { const list = state.recipes = state.recipes || []; if (list.some(x => low(x.name) === low(r.name))) return; list.push({ id: uid(), kind: 'potion', name: r.name, notes: r.notes || '', bonus: num(r.bonus, 1), dcType: r.dcType || 'other', by: r.by || '', invented: !!r.invented }); }
craftResolve = (orig => function (p, ok, miss, tier) { // crafted items remember their cost, so Salvage can give some back
  const t = tok(p.crawlerId), before = t ? new Set(t.inventory.map(i => i.id)) : null, k = t && craftCalc(t, p);
  const cost = t ? { junk: num(k.junk), mats: (p.mats || []).map(m => { const x = itemOf(t, m.itemId); return x ? { name: x.name, notes: x.notes, consumable: x.consumable, qty: m.qty } : null; }).filter(Boolean) } : null;
  const out = orig(p, ok, miss, tier);
  if (t && ok && ['uncommon', 'common'].includes(p.kind)) t.inventory.filter(i => !before.has(i.id)).forEach(i => { i.craftCost = cost; });
  return out;
})(craftResolve);

// ===== Deck forms for the new kinds =====
function craftForm2(t, P, f) {
  const items = t.inventory.filter(i => !i.lootBox), spells = effectiveSpells(t);
  if (P.kind === 'scroll') return `<div class="row"><select class="grow" ${f('spell')}><option value="">Pick a Spell you know…</option>${spells.map(s => `<option ${low(P.spell) === low(s.name) ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select><label class="small">Rank</label><input type="number" min="1" max="15" style="width:52px" ${f('rank')} value="${num(P.rank, 1)}"></div>
    <div class="muted small">Needs Calligraphy Rank 10 and Magic Paper (add it below). DC 10 + 4 × Rank. ${tableNote(t, newCraft(t, P))}</div>`;
  if (P.kind === 'potion') { const rs = state.recipes || [];
    return `${rs.length ? `<div class="row"><select class="grow" ${f('recipeId')}><option value="">New potion (no recipe)</option>${rs.map(r => `<option value="${r.id}" ${P.recipeId === r.id ? 'selected' : ''}>📖 ${esc(r.name)} (+${r.bonus})</option>`).join('')}</select>${P.recipeId ? `<label class="small">How many</label><input type="number" min="1" max="10" style="width:52px" ${f('qty')} value="${num(P.qty, 1)}">` : ''}</div>` : ''}
    ${P.recipeId ? '' : `<div class="row"><input class="grow" ${f('name')} placeholder="Potion name, e.g. Good Healing Potion" value="${esc(P.name)}"></div><div class="row"><input class="grow" ${f('notes')} placeholder="What it does, e.g. Heals 6 Health Bar slots." value="${esc(P.notes)}"></div>
      <div class="row"><label class="small">Effect type</label><select ${f('dcType')}>${ENCH_TYPES.map(([k, n, m]) => `<option value="${k}" ${P.dcType === k ? 'selected' : ''}>${n} (×${m})</option>`).join('')}</select><label class="small">Bonus</label><select ${f('bonus')}>${Array.from({ length: 10 }, (_, i) => i + 1).map(n => `<option ${num(P.bonus, 1) === n ? 'selected' : ''} ${n > enchCap(t, 'Alchemy').max ? 'disabled' : ''}>${n}</option>`).join('')}</select></div>`}
    <div class="muted small">Table 46 (p. 225) lists example bonus levels. Add the ingredients below. ${tableNote(t, newCraft(t, P))}</div>`; }
  if (P.kind === 'concoct') return `<div class="row"><input class="grow" ${f('name')} placeholder="What you're aiming for" value="${esc(P.name)}"><label class="small">Bonus</label><select ${f('bonus')}>${Array.from({ length: 10 }, (_, i) => i + 1).map(n => `<option ${num(P.bonus, 1) === n ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="row"><input class="grow" ${f('notes')} placeholder="The effect you want" value="${esc(P.notes)}"></div>
    <div class="muted small">Add two or more potions below; they're used up whatever happens. Aim no higher than their combined bonus. Results follow Table 48 (p. 227). ${tableNote(t, newCraft(t, P))}</div>`;
  if (P.kind === 'explosive') return `<div class="row"><input class="grow" ${f('name')} placeholder="Name, e.g. Stick of Dynamite" value="${esc(P.name)}"><select ${f('eskill')}>${['Explosives Handling', 'Goblin Explosives', 'Improvised Explosive Device'].map(s => `<option ${P.eskill === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
    <div class="row"><label class="small">Damage</label><select ${f('dice')}>${Array.from({ length: 10 }, (_, i) => i + 1).map(n => `<option value="${n}" ${num(P.dice, 1) === n ? 'selected' : ''}>${n}d6</option>`).join('')}</select><input style="width:110px" ${f('dmgType')} value="${esc(P.dmgType)}">
      <label class="small">Splash</label><select ${f('splash')}>${[0, 1, 2, 3, 4].map(n => `<option value="${n}" ${num(P.splash) === n ? 'selected' : ''}>${n ? 5 * n + 'ft' : 'none'}</option>`).join('')}</select><label class="small">Blast</label><select ${f('blast')}>${[0, 1, 2, 3, 4].map(n => `<option value="${n}" ${num(P.blast) === n ? 'selected' : ''}>${n ? 5 * n + 'ft' : 'none'}</option>`).join('')}</select></div>
    <div class="muted small">Bonus = dice + 1 per 5ft Splash + 2 per 5ft Blast (now +${expBonus(P)}). Needs a volatile component (add it below). ${tableNote(t, newCraft(t, P))}</div>`;
  if (P.kind === 'salvage') return `<div class="row"><select class="grow" ${f('itemId')}><option value="">Pick an item to break down…</option>${items.map(i => `<option value="${i.id}" ${P.itemId === i.id ? 'selected' : ''}>${esc(i.name)}</option>`).join('')}</select></div><div class="muted small">Unopposed Salvage check: half the important materials back (all at Rank 10). Not for explosives (p. 198).</div>`;
  return '';
}
deckCraftHTML = (orig => function (t) { // warnings under the summary
  const h = orig(t), w = craftWarn(t, newCraft(t, deckCraft));
  return w.length ? h.replace('<div class="deckCall', `${w.map(x => `<div class="muted small">⚠ ${esc(x)}</div>`).join('')}<div class="deckCall`) : h;
})(deckCraftHTML);
deckCraftHTML = (orig => function (t) { const tb = (t.tables || []); return orig(t) + (tb.length ? `<div class="g-sec"><div class="g-h">🪑 Your crafting tables</div><div class="row chips">${tb.map(x => `<span class="chip">${esc(x.type)} · tier ${tableTier(x)}</span>`).join('')}</div></div>` : ''); })(deckCraftHTML);

// ===== GM: tables and recipes in the Crafting window =====
toolUI.craft.tblType = 'Alchemy'; Object.assign(toolUI.craft, { rName: '', rNotes: '', rBonus: 1, rType: 'other' });
craftHTML = (orig => function () {
  const C = toolUI.craft, t = tok(C.who), rs = state.recipes || [];
  const tables = t ? `<div class="g-sec"><div class="g-h">🪑 ${esc(t.name)}'s crafting tables</div><div class="muted small">+1 tier on each new Floor; +1 tier per upgrade coupon (p. 223).</div>
    ${(t.tables || []).map(x => `<div class="row"><span class="grow">${esc(x.type)} Table · tier ${tableTier(x)}${num(x.coupons) ? ` (${x.coupons} coupon${x.coupons > 1 ? 's' : ''})` : ''} <span class="muted small">got on Floor ${x.floor}</span></span><button class="sm" data-act="tblCoupon" data-id="${x.id}">+1 tier</button><button class="sm warn" data-act="tblDel" data-id="${x.id}" aria-label="Remove">✕</button></div>`).join('') || '<div class="muted small">None yet.</div>'}
    <div class="row"><select data-mf="craft.tblType">${TABLE_TYPES.map(x => `<option ${C.tblType === x ? 'selected' : ''}>${x}</option>`).join('')}</select><button class="sm" data-act="tblAdd">+ Give a tier-1 table</button></div></div>` : '';
  const recipes = `<div class="g-sec"><div class="g-h">📖 Recipes</div><div class="muted small">Saved with the campaign. A new potion that succeeds adds its own recipe.</div>
    ${rs.map(r => `<div class="row"><span class="grow"><b>${esc(r.name)}</b> +${r.bonus}${r.notes ? ` <span class="muted small">· ${esc(r.notes)}</span>` : ''}${r.by ? ` <span class="muted small">· ${r.invented ? 'invented' : 'first made'} by ${esc(r.by)}</span>` : ''}</span><button class="sm warn" data-act="recDel" data-id="${r.id}" aria-label="Remove">✕</button></div>`).join('') || '<div class="muted small">None yet.</div>'}
    <div class="row"><input class="grow" data-mf="craft.rName" placeholder="Potion name" value="${esc(C.rName)}"><input class="grow" data-mf="craft.rNotes" placeholder="Effect, e.g. Heals 5 Health Bar slots." value="${esc(C.rNotes)}"></div>
    <div class="row"><label class="small">Effect type</label><select data-mf="craft.rType">${ENCH_TYPES.map(([k, n]) => `<option value="${k}" ${C.rType === k ? 'selected' : ''}>${n}</option>`).join('')}</select><label class="small">Bonus</label><input type="number" min="1" max="10" style="width:52px" data-mf="craft.rBonus" value="${num(C.rBonus, 1)}"><span class="grow"></span><button class="sm" data-act="recAdd">+ Add recipe</button></div></div>`;
  return orig() + tables + recipes;
})(craftHTML);
craftAct = (orig => function (name, id) {
  const C = toolUI.craft, t = tok(C.who);
  if (name === 'tblAdd' && t) { mutate(() => { (t.tables = t.tables || []).push({ id: uid(), type: C.tblType || 'Alchemy', base: 1, floor: F(), coupons: 0 }); log(`🪑 ${t.name} gets a tier-1 ${C.tblType} Table.`); }); renderTool(); return true; }
  if (name === 'tblCoupon' && t) { const x = (t.tables || []).find(y => y.id === id); if (x) mutate(() => { x.coupons = num(x.coupons) + 1; log(`🪑 ${t.name}'s ${x.type} Table goes up to tier ${tableTier(x)}.`); }); renderTool(); return true; }
  if (name === 'tblDel' && t) { mutate(() => { t.tables = (t.tables || []).filter(y => y.id !== id); }); renderTool(); return true; }
  if (name === 'recAdd') { const n = String(C.rName || '').trim(); if (!n) { toast('Name the recipe.'); return true; } mutate(() => { addRecipe({ name: n, notes: C.rNotes, bonus: C.rBonus, dcType: C.rType }); }); C.rName = ''; C.rNotes = ''; renderTool(); return true; }
  if (name === 'recDel') { mutate(() => { state.recipes = (state.recipes || []).filter(r => r.id !== id); }); renderTool(); return true; }
  return orig(name, id);
})(craftAct);


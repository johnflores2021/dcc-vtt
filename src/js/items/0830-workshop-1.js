/* ---------- v.0054: Workshop, part 1: crafting projects players request, the GM approves, and the crawler rolls (p. 197, 221–226) ---------- */
// ===== Crafting projects: one rules check (craftCheck) and one roll path (craftStart → reveal → craftResolve) =====
const CRAFT_KINDS = [['uncommon', '🔨 Uncommon item'], ['enchant', '✨ Enchant'], ['repair', '🔧 Repair'], ['common', '🧺 Common item (1 Junk)']];
function craftCalc(t, p) { // skill, DC, hours and Junk for a project
  if (p.kind === 'common') return { skill: '', dc: 0, hours: 0, junk: 1 };
  if (p.kind === 'uncommon') { const sz = ITEM_SIZES[num(p.size)] || ITEM_SIZES[0]; return { skill: p.moving ? 'Engineering' : 'Fabricate', dc: 10 + 2 * F(), hours: (num(p.size) + 1) ** 2, junk: sz[2] }; }
  if (p.kind === 'repair') return { skill: 'Repair', dc: 10 + 2 * F(), hours: skillRank(t, 'Repair') >= 10 ? 1 : 2, junk: 0 };
  const et = ENCH_TYPES.find(x => x[0] === p.ench) || ENCH_TYPES[0], b = Math.max(1, num(p.bonus, 1));
  return { skill: p.cskill || 'Smithing', dc: 10 + b * et[2], hours: b, junk: num(p.junk) };
}
function craftLabel(t, p) {
  const i = p.itemId && itemOf(t, p.itemId);
  if (p.kind === 'enchant') return `Enchant ${i ? i.name : '(item)'}: ${p.ench === 'stat' ? `+${num(p.bonus, 1)} ${STAT_NAMES[p.stat] || ''}` : p.ench === 'dr' ? `+${num(p.bonus, 1)} DR` : p.ench === 'skill' || p.ench === 'passive' ? `${p.skillName || 'Skill'} R${num(p.bonus, 1)}` : `+${num(p.bonus, 1)} ${p.other || 'special'}`}`;
  if (p.kind === 'repair') return `Repair ${i ? i.name : '(item)'}`;
  return `${p.kind === 'common' ? 'Common' : 'Craft'}: ${p.name || '(unnamed)'}`;
}
function craftCheck(t, p) { // '' when the project is allowed (book limits), else why not
  if (!t || t.kind !== 'crawler') return 'No crawler.';
  const k = craftCalc(t, p), it = p.itemId ? itemOf(t, p.itemId) : null;
  if (p.kind === 'common' || p.kind === 'uncommon') { if (!String(p.name || '').trim()) return 'Name the item.'; }
  if (num(k.junk) > num(t.junk)) return `Needs ${k.junk} Misc. Junk (${t.name} has ${num(t.junk)}).`;
  if (p.kind === 'enchant') {
    if (!it || it.lootBox) return 'Pick the item to enchant.';
    if ((p.ench === 'skill' || p.ench === 'passive') && !p.skillName) return 'Pick a Skill.';
    const cap = enchCap(t, k.skill); if (num(p.bonus, 1) > cap.max) return cap.max ? `${t.name} has ${k.skill} Rank ${skillRank(t, k.skill)}, so the bonus can be at most +${cap.max}.` : `${cap.why}. ${t.name} has ${k.skill} Rank ${skillRank(t, k.skill)}.`;
    if (hasEnchProp(it, enchProp(p))) return `${it.name} already has that property (p. 223).`;
  }
  if (p.kind === 'repair') { if (!it || !it.broken) return 'Pick a broken item.'; if (p.moving && skillRank(t, 'Repair') < 5) return 'Moving parts need Repair Rank 5 (p. 197).'; }
  for (const m of p.mats || []) { const x = itemOf(t, m.itemId); if (!x || num(x.qty, 1) < num(m.qty, 1)) return 'A material is missing.'; if (m.itemId === p.itemId) return 'The item can\'t be its own material.'; }
  return '';
}
function craftStart(p) { // the crawler's roll; the result lands when it's revealed
  const t = tok(p.crawlerId); if (!t) return 'The crawler is gone.';
  if (state.combat.active) return 'Crafting happens out of combat.';
  const why = craftCheck(t, p); if (why) return why;
  const k = craftCalc(t, p);
  if (p.kind === 'common') { p.status = 'done'; craftResolve(p, true, 0, ''); return ''; }
  const d = skillDef(k.skill), sk = statKey(d && d.mod) || 'int', rank = skillRank(t, k.skill), sm = statMod(st(t, sk)), tbl = craftTier(t, p); // v.0055: the crawler's own table of the right type
  const err = startRoll({ crawlerId: t.id, label: `${k.skill}: ${craftLabel(t, p)}`, kind: 'check', dc: num(p.dc, k.dc), mod: rank + sm + tbl,
    modText: [`${k.skill} Rank ${rank}${rank ? '' : ' (untrained)'}`, `${sk.toUpperCase()} ${sm >= 0 ? '+' : ''}${sm}`, tbl ? `table tier +${tbl}` : ''].filter(Boolean).join(' · '), modes: rank ? [] : ['dis'], ctx: { craftId: p.id } });
  if (err) return err;
  markSkill(t, k.skill); p.status = 'rolling'; return '';
}
function craftResolve(p, ok, miss, tier) {
  const t = tok(p.crawlerId); if (!t) return;
  const k = craftCalc(t, p), it = p.itemId ? itemOf(t, p.itemId) : null, crit = tier === 'Critical Fail', keep = ok ? 0 : miss <= 2 && !crit ? 1 : miss <= 9 ? .5 : 0; // Table 47 salvage
  if (k.hours) passTime(k.hours * 3600, `${t.name}: ${craftLabel(t, p)}`);
  const junkBack = Math.floor(num(k.junk) * keep); t.junk = Math.max(0, num(t.junk) - num(k.junk) + junkBack);
  for (const m of p.mats || []) { const x = itemOf(t, m.itemId); if (!x) continue; const used = num(m.qty, 1) - Math.floor(num(m.qty, 1) * keep); x.qty = num(x.qty, 1) - used; if (x.qty <= 0) removeFromBag(t, x.id); }
  let res = '';
  if (ok) {
    if (p.kind === 'common' || p.kind === 'uncommon') { addToBag(t, { name: p.name.trim(), notes: p.kind === 'common' ? 'Pulled from Misc. Junk.' : `Crafted (${(ITEM_SIZES[num(p.size)] || ITEM_SIZES[0])[0]}).` }); res = `${p.name.trim()} is ready.`; }
    else if (p.kind === 'repair') { if (it) it.broken = false; res = `${it ? it.name : 'The item'} is repaired.`; }
    else if (it) {
      if (num(it.enchants) >= 3) { const d = dN(1, 10); if (d <= 5) { removeFromBag(t, it.id); res = `Over-enchanting: d10 ${d}. 💥 ${it.name} breaks for good.`; } else res = `Over-enchanting: d10 ${d}, it holds. `; }
      if (itemOf(t, it.id)) { const b = num(p.bonus, 1); it.mods = it.mods || {}; it.grantSkills = it.grantSkills || [];
        if (p.ench === 'stat') it.mods[p.stat] = num(it.mods[p.stat]) + b; else if (p.ench === 'dr') it.mods.dr = num(it.mods.dr) + b;
        else if (p.ench === 'skill' || p.ench === 'passive') it.grantSkills.push({ name: p.skillName, rank: b }); else it.notes = `${it.notes ? it.notes + ' ' : ''}Enchant +${b}: ${p.other || 'special effect'}.`;
        if (enchProp(p) !== 'other:') it.ench = [...(it.ench || []), enchProp(p)]; it.enchants = num(it.enchants) + 1; res += `✔ ${it.name} enchanted (${it.enchants}).`; }
    }
  } else {
    if (crit && p.kind === 'enchant' && it) { it.broken = true; res = `Critical Fail: ${it.name} breaks (it can be Repaired). `; }
    res += `Failed by ${miss}: ${keep === 1 ? 'all' : keep ? 'half the' : 'no'} materials salvaged.`;
  }
  p.status = ok ? 'done' : 'failed'; p.result = res; p.at = Date.now();
  log(`🛠️ ${t.name} — ${craftLabel(t, p)}: ${res}`);
  if (ok) celebrate('CRAFTED', [t.name, craftLabel(t, p)], '#f59e0b');
}
function applyCraftRoll(r) {
  if (!r || !r.revealed || !r.ctx || !r.ctx.craftId || r.ctx.craftDone) return;
  const p = (state.crafts || []).find(x => x.id === r.ctx.craftId); r.ctx.craftDone = true; if (!p) return;
  craftResolve(p, SUCCESS_TIERS.includes(r.tier), Math.max(0, r.dc - r.total), r.tier);
}
revealRoll = (orig => function () { const res = orig(); applyCraftRoll(state.roll); return res; })(revealRoll);
function newCraft(t, src) { // a project from a deck form or the GM's Crafting window
  const p = { id: uid(), crawlerId: t.id, kind: src.kind, name: String(src.name || '').slice(0, 60), size: num(src.size), moving: !!src.moving, itemId: src.itemId || '',
    ench: src.ench || 'stat', stat: src.stat || 'str', skillName: src.skillName || '', other: String(src.other || '').slice(0, 60), bonus: Math.max(1, num(src.bonus, 1)),
    cskill: CRAFT_SKILLS.includes(src.cskill) ? src.cskill : 'Smithing', table: Math.max(0, Math.min(10, num(src.table))), junk: Math.max(0, num(src.junk)),
    mats: (Array.isArray(src.mats) ? src.mats : []).slice(0, 8).map(m => ({ itemId: String(m.itemId || ''), qty: Math.max(1, num(m.qty, 1)) })), status: 'requested', at: Date.now() };
  p.dc = craftCalc(t, p).dc; return p;
}
invOp = (orig => function (t, op, a = {}) {
  if (op === 'craftPlan') { if (!t || t.dead) return false; const p = newCraft(t, a.plan || {}); if (!CRAFT_KINDS.some(([k]) => k === p.kind)) return false;
    const why = craftCheck(t, p); if (why) { toast(why); return false; }
    if ((state.crafts || []).filter(x => x.crawlerId === t.id && x.status === 'requested').length >= 5) { toast('Five requests are already waiting.'); return false; }
    (state.crafts = state.crafts || []).push(p); log(`🛠️ ${t.name} asks to start: ${craftLabel(t, p)} (DC ${p.dc}). GM: approve it in Crafting.`); if (!IS_PLAYER) toast(`${t.name} wants to craft: ${craftLabel(t, p)}`); return; }
  if (op === 'craftCancel') { const p = (state.crafts || []).find(x => x.id === a.craftId && x.crawlerId === t.id && x.status === 'requested'); if (!p) return false; state.crafts = state.crafts.filter(x => x !== p); return; }
  return orig(t, op, a);
})(invOp);

// ===== GM: the Crafting window gets a request queue; its own Craft / Enchant buttons now roll through the crawler =====
craftHTML = (orig => function () {
  const list = (state.crafts || []).filter(p => p.status === 'requested' || p.status === 'rolling');
  const q = list.map(p => { const t = tok(p.crawlerId); if (!t) return ''; const k = craftCalc(t, p), why = craftCheck(t, p);
    const mats = (p.mats || []).map(m => { const x = itemOf(t, m.itemId); return x ? `${x.name}${num(m.qty, 1) > 1 ? ' ×' + m.qty : ''}` : '?'; }).join(', ');
    return `<div class="lootItem"><div class="row"><b class="grow">${esc(t.name)}: ${esc(craftLabel(t, p))}</b>${p.status === 'rolling' ? '<span class="tag">rolling…</span>' : ''}</div>
      <div class="muted small">${k.skill ? `${esc(k.skill)} · ` : ''}${k.hours ? `${k.hours} h · ` : ''}${k.junk ? `${k.junk} Junk · ` : ''}${mats ? `materials: ${esc(mats)}` : 'no materials listed'}</div>
      ${why ? `<div class="flag small">${esc(why)}</div>` : ''}${craftWarn(t, p).map(w => `<div class="muted small">⚠ ${esc(w)}</div>`).join('')}
      ${p.status === 'requested' ? `<div class="row">${p.kind !== 'common' ? `<label class="small">DC</label><input type="number" id="craftDC_${p.id}" value="${num(p.dc)}" style="width:62px">` : ''}${p.kind === 'enchant' ? `<label class="small">+ Junk</label><input type="number" min="0" id="craftJunk_${p.id}" value="${num(p.junk)}" style="width:56px">` : ''}<span class="grow"></span>
        <button class="sm pri" data-act="craftOK" data-id="${p.id}" ${why ? 'disabled' : ''}>${p.kind === 'common' ? 'Approve' : 'Approve & roll'}</button><button class="sm warn" data-act="craftNo" data-id="${p.id}">Deny</button></div>` : ''}</div>`; }).join('');
  return `${q ? `<div class="g-sec" style="margin-top:0"><div class="g-h">📋 Crafting requests</div>${q}<div class="muted small">Approving starts the crawler's roll. They can use AI Favor and reveal it on their deck.</div></div>` : ''}${orig()}`;
})(craftHTML);
craftAct = (orig => function (name, id) {
  const C = toolUI.craft, t = tok(C.who);
  if (name === 'craftOK' || name === 'craftNo') { const p = (state.crafts || []).find(x => x.id === id); if (!p) return true;
    if (name === 'craftNo') { mutate(() => { p.status = 'denied'; p.result = 'The GM said no.'; const c = tok(p.crawlerId); log(`🛠️ GM denies ${c ? c.name : 'a crawler'}'s project: ${c ? craftLabel(c, p) : ''}.`); }); renderTool(); return true; }
    const dc = $(`#craftDC_${id}`), jk = $(`#craftJunk_${id}`); if (dc) p.dc = Math.max(1, num(dc.value, p.dc)); if (jk) p.junk = Math.max(0, num(jk.value));
    let err = ''; mutate(() => { err = craftStart(p); if (err) return false; }); if (err) toast(err); renderTool(); return true; }
  if ((name === 'craftUncommon' || name === 'craftEnchant') && t) { // v.0054: the GM's buttons go through the crawler's roll too (W13)
    if (name === 'craftUncommon' && !(C.name || '').trim()) { toast('Name the item first.'); return true; }
    const p = newCraft(t, name === 'craftUncommon' ? { kind: 'uncommon', name: C.name, size: C.size, moving: C.moving } : { kind: 'enchant', itemId: C.item, ench: C.ench, stat: C.stat, skillName: C.skillName, other: C.other, bonus: C.bonus, cskill: C.cskill, table: C.table });
    let err = ''; mutate(() => { (state.crafts = state.crafts || []).push(p); err = craftStart(p); if (err) return false; });
    if (err) toast(err); else { C.last = [`Roll started for ${t.name}: ${craftLabel(t, p)}. The result lands when it's revealed.`]; if (name === 'craftUncommon') C.name = ''; }
    renderTool(); return true; }
  return orig(name, id);
})(craftAct);
act = (orig => function (name, id, el) { // the sheet's Repair button makes a Repair project and rolls it
  if (name !== 'invRepair') return orig(name, id, el);
  const t = tok(sUI.id), it = t && itemOf(t, id); if (!it) return;
  if (state.combat.active) return toast('Repair takes hours. Do it after combat.');
  const rk = skillRank(t, 'Repair'), moving = rk < 5 && confirm(`Does ${it.name} have moving parts? Repairing those needs Repair Rank 5 (${t.name} has Rank ${rk}).\n\nOK = yes, it has moving parts · Cancel = no`);
  const p = newCraft(t, { kind: 'repair', itemId: it.id, moving }); let err = '';
  mutate(() => { (state.crafts = state.crafts || []).push(p); err = craftStart(p); if (err) return false; }); if (err) toast(err);
})(act);

// ===== Player deck: 🔨 Workshop tab =====
let deckCraft = { kind: 'uncommon', name: '', size: 0, moving: false, itemId: '', ench: 'stat', stat: 'str', skillName: '', other: '', bonus: 1, cskill: 'Smithing', table: 0, mats: [] };
function deckCraftHTML(t) {
  const P = deckCraft, c = state.combat.active, items = t.inventory.filter(i => !i.lootBox);
  if (P.itemId && !itemOf(t, P.itemId)) P.itemId = ''; P.mats = (P.mats || []).filter(m => itemOf(t, m.itemId));
  const p = newCraft(t, P), k = craftCalc(t, p), why = craftCheck(t, p), cap = P.kind === 'enchant' ? enchCap(t, k.skill) : null;
  const f = (key, extra = '') => `data-dc="${key}" ${extra}`;
  let form = '';
  if (P.kind === 'common') form = `<div class="row"><input class="grow" ${f('name')} placeholder="e.g. Roll of tape" value="${esc(P.name)}"></div><div class="muted small">Household items with limited moving parts cost 1 Misc. Junk, no roll (p. 221).</div>`;
  else if (P.kind === 'uncommon') form = `<div class="row"><input class="grow" ${f('name')} placeholder="e.g. Rope ladder" value="${esc(P.name)}"></div>
    <div class="row"><select ${f('size')}>${ITEM_SIZES.map(([n, ex, j], i) => `<option value="${i}" ${num(P.size) === i ? 'selected' : ''}>${n} (${ex}) · ${j} Junk · ${(i + 1) ** 2} h</option>`).join('')}</select><label class="small"><input type="checkbox" ${f('moving')} ${P.moving ? 'checked' : ''}> Moving parts (Engineering)</label></div>`;
  else if (P.kind === 'repair') { const broken = items.filter(i => i.broken); form = `<div class="row"><select class="grow" ${f('itemId')}><option value="">${broken.length ? 'Pick a broken item…' : 'Nothing is broken'}</option>${broken.map(i => `<option value="${i.id}" ${P.itemId === i.id ? 'selected' : ''}>${esc(i.name)}</option>`).join('')}</select><label class="small"><input type="checkbox" ${f('moving')} ${P.moving ? 'checked' : ''}> Moving parts</label></div>`; }
  else if (P.kind !== 'enchant') form = craftForm2(t, P, f); // v.0055
  else form = `<div class="row"><select class="grow" ${f('itemId')}><option value="">Pick the item to enchant…</option>${items.map(i => `<option value="${i.id}" ${P.itemId === i.id ? 'selected' : ''}>${esc(i.name)}${num(i.enchants) ? ` · ${i.enchants} ench.` : ''}</option>`).join('')}</select></div>
    <div class="row"><select ${f('ench')}>${ENCH_TYPES.map(([kk, n]) => `<option value="${kk}" ${P.ench === kk ? 'selected' : ''}>${n}</option>`).join('')}</select>
      ${P.ench === 'stat' ? `<select ${f('stat')}>${STATS5.map(s => `<option value="${s}" ${P.stat === s ? 'selected' : ''}>${STAT_NAMES[s]}</option>`).join('')}</select>` : P.ench === 'skill' || P.ench === 'passive' ? `<select ${f('skillName')}><option value="">Pick a Skill…</option>${CATALOG.skills.filter(d => P.ench === 'passive' ? d.passive : !d.passive).map(d => `<option ${P.skillName === d.n ? 'selected' : ''}>${esc(d.n)}</option>`).join('')}</select>` : P.ench === 'other' ? `<input class="grow" ${f('other')} placeholder="e.g. AS: target gains Woozy" value="${esc(P.other)}">` : ''}</div>
    <div class="row"><label class="small">Skill</label><select ${f('cskill')}>${CRAFT_SKILLS.map(n => `<option ${P.cskill === n ? 'selected' : ''}>${n}</option>`).join('')}</select><label class="small">Bonus</label><select ${f('bonus')}>${Array.from({ length: 10 }, (_, i) => i + 1).map(n => `<option ${num(P.bonus, 1) === n ? 'selected' : ''} ${cap && n > cap.max ? 'disabled' : ''}>${n}</option>`).join('')}</select><span class="muted small">${tableNote(t, newCraft(t, P))}</span></div>
    ${itemOf(t, P.itemId) && num(itemOf(t, P.itemId).enchants) >= 3 ? '<div class="flag small">This would be a 4th+ enchantment: 1d10, and on 5 or less the item breaks for good.</div>' : ''}`;
  const matOpts = items.filter(i => i.id !== P.itemId && !P.mats.some(m => m.itemId === i.id));
  const mats = P.kind === 'common' ? '' : `<div class="muted small" style="margin-top:6px">Materials from your Inventory (used up; a failed roll salvages some back, p. 225)</div>
    <div class="row chips">${P.mats.map((m, ix) => { const x = itemOf(t, m.itemId); return `<span class="chip">${esc(x.name)}${num(m.qty, 1) > 1 ? ' ×' + m.qty : ''}<button data-dcmat="del" data-id="${ix}" aria-label="Remove">✕</button></span>`; }).join('')}
      ${matOpts.length ? `<select id="dcMatPick"><option value="">+ Add a material…</option>${matOpts.map(i => `<option value="${i.id}">${esc(i.name)}${num(i.qty, 1) > 1 ? ` (has ${i.qty})` : ''}</option>`).join('')}</select>` : ''}</div>`;
  const mine = (state.crafts || []).filter(x => x.crawlerId === t.id).slice(-8).reverse();
  return `${deckRollHTML(t)}<div class="row chips">${CRAFT_KINDS.map(([kk, n]) => `<button class="sm ${P.kind === kk ? 'pri' : ''}" data-dckind="${kk}">${n}</button>`).join('')}</div>
    ${form}${mats}
    <div class="deckCall ${why ? '' : 'ok'}" style="margin-top:8px"><span class="grow small">${P.kind === 'common' ? '1 Misc. Junk · GM approves' : `${esc(k.skill)} check · DC ${k.dc} · ${k.hours} h${k.junk ? ` · ${k.junk} Junk` : ''}${skillRank(t, k.skill) ? ` · your Rank ${skillRank(t, k.skill)}` : ' · untrained (Disadvantage)'}`}${why ? `<br><b class="bad">${esc(why)}</b>` : ''}</span>
      <button class="pri" data-inv="craftPlan" ${why || c ? 'disabled' : ''}>Send to GM</button></div>
    ${c ? '<div class="muted small">Crafting happens out of combat.</div>' : ''}
    ${mine.length ? `<div class="g-sec"><div class="g-h">Your projects</div>${mine.map(x => `<div class="deckRow"><div class="grow"><b>${esc(craftLabel(t, x))}</b> <span class="tag ${x.status === 'done' ? 'hb' : x.status === 'failed' || x.status === 'denied' ? 'atk' : ''}">${({ requested: 'waiting for GM', rolling: 'roll it!', done: 'done', failed: 'failed', denied: 'denied' })[x.status] || x.status}</span>${x.result ? `<div class="muted small">${esc(x.result)}</div>` : ''}</div>${x.status === 'requested' ? `<button class="sm warn" data-inv="craftCancel" data-craft="${x.id}">Cancel</button>` : ''}</div>`).join('')}</div>` : ''}`;
}
if (IS_DECK) {
  const dcSet = el => { const k = el.dataset.dc; deckCraft[k] = el.type === 'checkbox' ? el.checked : ['size', 'bonus', 'table', 'rank', 'qty', 'dice', 'splash', 'blast'].includes(k) ? num(el.value) : el.value; };
  document.addEventListener('input', e => { const el = e.target; if (el && el.dataset && el.dataset.dc && el.tagName === 'INPUT' && el.type !== 'checkbox') dcSet(el); });
  document.addEventListener('change', e => { const el = e.target; if (!el) return;
    if (el.dataset && el.dataset.dc) { dcSet(el); if (el.dataset.dc === 'cskill') deckCraft.bonus = 1; return renderDeck(); }
    if (el.id === 'dcMatPick' && el.value) { const t = tok(deckClaim()), x = t && itemOf(t, el.value), n = x && num(x.qty, 1) > 1 ? Math.max(1, Math.min(num(x.qty, 1), num(prompt(`How many ${x.name}? (has ${x.qty})`, '1'), 1))) : 1; deckCraft.mats.push({ itemId: el.value, qty: n }); renderDeck(); } });
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-dckind],[data-dcmat],[data-inv="craftPlan"],[data-inv="craftCancel"]'); if (!b || b.disabled) return;
    if (b.dataset.dckind) { deckCraft.kind = b.dataset.dckind; deckCraft.itemId = ''; deckCraft.bonus = 1; return renderDeck(); }
    if (b.dataset.dcmat === 'del') { deckCraft.mats.splice(num(b.dataset.id), 1); return renderDeck(); }
    e.stopImmediatePropagation();
    if (b.dataset.inv === 'craftCancel') return deckSend('inv', { op: 'craftCancel', craftId: b.dataset.craft });
    deckSend('inv', { op: 'craftPlan', plan: { ...deckCraft } }); deckCraft.name = ''; deckCraft.mats = []; }, true);
  renderDeck = (orig => function () { // keep typing in Workshop text boxes when the deck re-renders
    const a = document.activeElement, key = a && a.dataset && a.dataset.dc, pos = key && a.selectionStart; orig();
    if (key) { const i = document.querySelector(`[data-dc="${key}"]`); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (x) {} } }
  })(renderDeck);
}


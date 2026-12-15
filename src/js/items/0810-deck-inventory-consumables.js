/* ---------- v.0051: inventory from the player deck, and consumables that do what they say (p. 64, 86, 98–99, 226) ---------- */
// ===== Inventory: categories, item effects, one validator (invOp) for the GM sheet and the player deck =====
const INV_CATS = [['all', 'All'], ['weapon', 'Weapons'], ['armor', 'Armor'], ['acc', 'Accessories'], ['use', 'Consumables'], ['magic', 'Scrolls & books'], ['box', 'Loot boxes'], ['other', 'Other']];
function itemCat(i) {
  if (!i) return 'other'; if (i.lootBox) return 'box';
  if (/\bscroll\b|spellbook|magic tome/i.test(i.name) && !/magic paper/i.test(i.name)) return 'magic';
  if (i.slot === 'hand') return 'weapon';
  if (['head', 'torso', 'arms', 'legs', 'feet', 'gloves'].includes(i.slot)) return 'armor';
  if (i.slot === 'accessory') return 'acc';
  if (i.consumable || /potion|antidote|bandage|dynamite|grenade|torch/i.test(`${i.name} ${i.notes || ''}`)) return 'use';
  return 'other';
}
const statFrom = s => STATS5.find(k => low(s).replace(/[^a-z]/g, '').startsWith(k)) || '';
function itemUse(i) { // what a consumable does: from item.use if set, else read from its name and notes
  if (!i) return null; if (i.use && i.use.kind) return i.use;
  const n = i.name || '', s = `${n} ${i.notes || ''}`; let m;
  if ((m = n.match(/potion of \+?(\d+)\s*([a-z]+)/i))) return /skill/i.test(m[2]) ? { kind: 'skillPotion', n: +m[1] } : { kind: 'statPotion', n: +m[1], stat: statFrom(m[2]) };
  if (/antidote/i.test(s)) return { kind: 'cure', cures: ['Poisoned'], potion: true }; // the book's antidote is a potion
  if (/bandage/i.test(n)) return { kind: 'cure', cures: ['Blood Trail'] };
  if (/mana/i.test(n) && /potion|refill/i.test(n)) { const a = s.match(/(\d+)\s*mana/i); return { kind: 'mana', full: !a || /full/i.test(s), n: a ? +a[1] : 0, potion: true }; }
  if (/spellbook|magic tome/i.test(n)) { m = n.match(/(?:spellbook|tome)\s*(?:of|:|-)\s*(.+)$/i); return { kind: 'learnSpell', spell: m ? m[1].trim() : '' }; }
  if (/\bscroll\b/i.test(n) && !/magic paper/i.test(n)) { m = n.match(/scroll\s*(?:of|:|-)\s*([^(]+?)\s*(?:\(rank\s*(\d+)\))?\s*$/i); return { kind: 'scroll', spell: m ? m[1].trim() : '', rank: m && m[2] ? +m[2] : 1 }; }
  if (isHealItem(i) && /(\d+d\d+|\d+)\s*(?:health bar\s*)?slots?|100\s*%|full health|fully/i.test(s)) return { kind: 'heal', potion: /potion/i.test(n) };
  return null;
}
const findSpell = s => (CATALOG.spells.find(d => low(d.n) === low(s)) || {}).n || '';
const findSkill = s => (CATALOG.skills.find(d => low(d.n) === low(s)) || {}).n || '';
function useNeeds(t, i, u) { // the question to ask before using it, or ''
  if (!u) return '';
  if (u.kind === 'statPotion' && !u.stat) return 'Which Stat? (Str, Int, Con, Dex or Cha)';
  if (u.kind === 'skillPotion') return `Which Skill gets +${u.n} Rank${u.n > 1 ? 's' : ''}?`;
  if (u.kind === 'learnSpell' && !findSpell(u.spell)) return 'Which Spell does the book teach?';
  if (u.kind === 'scroll' && !findSpell(u.spell)) return 'Which Spell is on the scroll?';
  return '';
}
function useCheck(t, i, u, a) { // refuse before anything is spent
  if (!u) return '';
  t.potions = t.potions || { stat: 0, skill: 0, lastRound: null };
  const need = useNeeds(t, i, u), ch = a && a.choice;
  if (need && !ch) return need;
  if (u.kind === 'statPotion') { if (t.potions.stat >= 2) return `${t.name} has already had 2 Stat potions. That's the lifetime limit (p. 226).`; if (!u.stat && !statFrom(ch)) return `"${ch}" isn't a Stat.`; }
  if (u.kind === 'skillPotion') { if (t.potions.skill >= 2) return `${t.name} has already had 2 Skill potions. That's the lifetime limit (p. 226).`; if (!findSkill(ch)) return `"${ch}" isn't a Skill in the book.`; }
  if ((u.kind === 'learnSpell' || u.kind === 'scroll') && !findSpell(u.spell) && !findSpell(ch)) return `"${ch}" isn't a Spell in the book.`;
  if (u.kind === 'learnSpell') { const sp = findSpell(u.spell) || findSpell(ch); if ((t.spells || []).some(x => low(x.name) === low(sp))) return `${t.name} already knows ${sp}.`; }
  return '';
}
function potionSickness(t) { // one potion every other round, or Poisoned for 15 s = 2 rounds (p. 99, ruling R5)
  const c = state.combat; if (!c.active || c.round < 1) return;
  t.potions = t.potions || { stat: 0, skill: 0, lastRound: null };
  if (t.potions.lastRound != null && c.round - t.potions.lastRound < 2) { log(addDebuff(t, 'Poisoned', { gm: true })); const d = t.debuffs.find(x => x.name === 'Poisoned'); if (d && d.stacks === 1) d.rounds = 2; log(`🤢 Potion Sickness: ${t.name} drank two potions too close together.`); }
  t.potions.lastRound = c.round;
}
let USE_ARGS = {}, USE_SKIP_HEAL = false;
function applyItemUse(t, i, u, a = {}) {
  const target = tok(a.target) && tok(a.target).kind === 'crawler' ? tok(a.target) : t, ch = a.choice || '';
  if (u.potion) potionSickness(t);
  switch (u.kind) {
    case 'heal': { if (USE_SKIP_HEAL) return; const amt = healAmount(t, target, `${i.name} ${i.notes || ''}`, 1); if (amt) log(`${i.name} → ${target.name}: ${heal(target, amt.n)}`); return; }
    case 'mana': { const mx = mpMax(t), b = num(t.mp); t.mp = u.full ? mx : Math.min(mx, b + num(u.n)); log(`${t.name} drinks ${i.name}: +${t.mp - b} Mana (${t.mp}/${mx}).`); return; }
    case 'cure': { const had = target.debuffs.filter(d => (u.cures || []).includes(d.name)).map(d => d.name); target.debuffs = target.debuffs.filter(d => !(u.cures || []).includes(d.name)); log(had.length ? `${i.name} clears ${had.join(', ')} from ${target.name}.` : `${i.name} on ${target.name}: nothing to cure.`); return; }
    case 'statPotion': { const k = u.stat || statFrom(ch); t[k] = num(t[k]) + num(u.n, 1); t.potions.stat++; log(`${t.name} drinks ${i.name}: +${num(u.n, 1)} ${STAT_NAMES[k]} for good (${t.potions.stat}/2 Stat potions).`); return; }
    case 'skillPotion': { const k = findSkill(ch), s = (t.skills || []).find(x => low(x.name) === low(k)); if (s) s.rank = num(s.rank) + num(u.n, 1); else (t.skills = t.skills || []).push({ name: k, rank: num(u.n, 1) }); t.potions.skill++; log(`${t.name} drinks ${i.name}: +${num(u.n, 1)} ${k} for good (${t.potions.skill}/2 Skill potions).`); return; }
    case 'learnSpell': { const sp = findSpell(u.spell) || findSpell(ch), r = Math.max(1, dN(1, 6) - 1); (t.spells = t.spells || []).push({ name: sp, rank: r }); log(`📖 ${t.name} reads ${i.name} and learns ${sp} at Rank ${r} (1d6−1, minimum 1).`); celebrate('NEW SPELL', [`${t.name} learns ${sp}`, `Rank ${r}`], '#a78bfa'); return; }
    case 'scroll': { const sp = findSpell(u.spell) || findSpell(ch), r = num(u.rank, 1), d = spellDef(sp);
      log(`📜 ${t.name} reads a scroll of ${sp} (Rank ${r}, no Mana). It crumbles to dust.`);
      if (typeof castFree === 'function') castFree(t, sp, r, target, 'a scroll'); // v.0311: Shield, healing, Torch, Puddle Jumper… work from a scroll too
      else if (isHealSpell(sp) && d) { const amt = healAmount(t, target, d.r1, r); if (amt) log(heal(target, amt.n)); } else if (!IS_PLAYER) toast(`${t.name} casts ${sp} (Rank ${r}) from a scroll: resolve its effect.`); return; }
  }
}
useHotbar = (orig => function (t, i) {
  const h = t && t.hotbar[i], it = h && h.type === 'item' ? itemOf(t, h.ref) : null, u = it && it.consumable ? itemUse(it) : null, a = { ...USE_ARGS };
  if (u) { if (!a.choice && !IS_PLAYER && useNeeds(t, it, u)) { const v = prompt(useNeeds(t, it, u)); if (!v) return false; a.choice = v.trim(); }
    const why = useCheck(t, it, u, a); if (why) { toast(why); return false; } }
  const copy = it && { ...it }, r = orig(t, i);
  if (r !== false && u) applyItemUse(t, copy, u, a);
  return r;
})(useHotbar);
doHeal = (orig => function (...args) { USE_SKIP_HEAL = true; try { return orig(...args); } finally { USE_SKIP_HEAL = false; } })(doHeal);
const removeFromBag = (t, id) => { unequip(t, id); t.inventory = t.inventory.filter(x => x.id !== id); t.hotbar = t.hotbar.map(x => x && x.type === 'item' && x.ref === id ? null : x); };
function addToBag(t, item) { // identical consumables stack
  const same = item.consumable && t.inventory.find(x => x.consumable && !x.lootBox && low(x.name) === low(item.name) && low(x.notes) === low(item.notes));
  if (same) { same.qty = num(same.qty, 1) + num(item.qty, 1); return same; }
  const x = normItem({ ...item, id: uid() }); t.inventory.push(x); return x;
}
function invOp(t, op, a = {}) { // returns false (and toasts why) when the rules say no
  if (!t || t.kind !== 'crawler') return false;
  if (t.dead || (t.dying != null && op !== 'unhot')) { toast(`${t.name} can't do that right now.`); return false; }
  const it = a.itemId ? itemOf(t, a.itemId) : null, c = state.combat;
  if (['hot', 'equip', 'unequip', 'use', 'give', 'drop', 'discard'].includes(op) && !it) { toast('That item is gone.'); return false; }
  switch (op) {
    case 'hot': if (t.hotbar.some(x => x && x.type === 'item' && x.ref === it.id)) { toast('Already on the Hotlist.'); return false; } return toHotbar(t, { type: 'item', ref: it.id });
    case 'unhot': { const k = num(a.slot, -1); if (!t.hotbar[k]) return false; t.hotbar[k] = null; return; }
    case 'equip': if (it.lootBox || it.slot === 'none') return false; if (!gearChangeOK(t, it.id, true)) return false; log(equipItem(t, it.id)); return;
    case 'unequip': if (!gearChangeOK(t, it.id, false)) return false; unequip(t, it.id); log(`${t.name} puts away ${it.name}.`); return;
    case 'use': {
      const k = t.hotbar.findIndex(x => x && x.type === 'item' && x.ref === it.id);
      USE_ARGS = { choice: a.choice, target: a.target };
      try {
        if (k >= 0) return useHotbar(t, k);
        if (c.active) { toast(`Put ${it.name} on the Hotlist first (Retrieve, 1 Action).`); return false; }
        const u = itemUse(it); if (!it.consumable || !u) { toast(`${it.name} has no effect the app knows. Tell the GM what you do with it.`); return false; }
        const why = useCheck(t, it, u, USE_ARGS); if (why) { toast(why); return false; }
        const copy = { ...it }; it.qty = num(it.qty, 1) - 1; if (it.qty <= 0) removeFromBag(t, it.id);
        log(`${t.name} uses ${copy.name}.`); applyItemUse(t, copy, u, USE_ARGS); return;
      } finally { USE_ARGS = {}; } }
    case 'give': {
      const to = tok(a.to); if (!to || to.kind !== 'crawler' || to.id === t.id || to.dead) { toast('Pick a crawler to give it to.'); return false; }
      if (it.lootBox || it.bondedTo) { toast('Loot boxes are bonded to their owner and can\'t be handed over.'); return false; }
      if (c.active) { if (distFt(t, to) > 5) { toast(`${to.name} has to be within 5 ft.`); return false; } if (!spendAction(t, 'handing it over')) return false; }
      const n = Math.max(1, Math.min(num(it.qty, 1), num(a.qty, num(it.qty, 1))));
      const moved = { ...it, qty: n }; delete moved.id; if (n >= num(it.qty, 1)) removeFromBag(t, it.id); else it.qty -= n;
      addToBag(to, moved); log(`🤝 ${t.name} gives ${moved.name}${n > 1 ? ` ×${n}` : ''} to ${to.name}${c.active ? ' (1 Action)' : ''}.`); return; }
    case 'drop': {
      if (it.lootBox) { toast('Loot boxes are bonded to their owner and can\'t be dropped.'); return false; }
      if (state.mode !== 'combat') { toast('Drop things on the battle map, or throw it away instead.'); return false; }
      removeFromBag(t, it.id); state.drops.push({ id: uid(), item: { ...it }, ownerId: t.id, x: t.x, y: t.y, t: Date.now() }); log(`${t.name} drops ${it.name}.`); return; }
    case 'discard': if (it.lootBox) { toast('Loot boxes can\'t be thrown away.'); return false; } removeFromBag(t, it.id); log(`${t.name} throws away ${it.name}.`); return;
    case 'pickup': return pickUpDrop(a.dropId, t.id);
    case 'junk': { const txt = String(a.text || '').slice(0, 80).trim(); if (!txt || num(t.junk) < 1) { toast('No Misc. Junk to spend.'); return false; }
      (state.junkReqs = state.junkReqs || []).push({ id: uid(), crawlerId: t.id, text: txt }); log(`🧩 ${t.name} wants to pull "${txt}" out of Misc. Junk. GM: approve it in the crawler's Inventory.`); if (!IS_PLAYER) toast(`${t.name} asks for "${txt}" from Misc. Junk.`); return; }
  }
  return false;
}
handleRequest = (orig => function (m) {
  if (m && m.kind === 'inv') { const t = tok(m.crawlerId); if (t) mutate(() => invOp(t, String(m.op || ''), m)); return; }
  return orig(m);
})(handleRequest);

// ===== Player deck: 🎒 Inventory tab =====
/* ---------- v.0346: easier to scan - items grouped into collapsible sections (Equipped first), sorted by name, one compact
   line each (name, qty, tags + one short stats line); notes, Give, Drop and Throw away open from the row's ⋯ ---------- */
let deckInvCat = 'all', deckInvQ = '', deckInvOpen = null;
const deckInvShut = new Set();
function deckInvHTML(t, safe) {
  const c = state.combat, can = deckCanAct(t), crew = state.tokens.filter(x => x.kind === 'crawler' && x.id !== t.id && !x.dead);
  const onBar = id => t.hotbar.some(x => x && x.type === 'item' && x.ref === id), eqIds = equippedIds(t), q = low(deckInvQ);
  const cost = s => c.active ? ` <span class="muted small">· ${s}</span>` : '';
  const hot = (t.hotbar || []).map((h, i) => { if (!h) return `<span class="chip muted">${i + 1} · empty</span>`; const it = h.type === 'item' ? itemOf(t, h.ref) : null;
    return `<span class="chip">${i + 1} · ${h.type === 'spell' ? '🔮' : h.type === 'skill' ? '🛠️' : '🧪'} ${esc(it ? it.name + (it.consumable ? ` ×${it.qty}` : '') : h.ref)}<button data-inv="unhot" data-slot="${i}" title="Take it off the Hotlist" aria-label="Remove">✕</button></span>`; }).join('');
  const rowHTML = i => {
    const eq = eqIds.includes(i.id), bar = onBar(i.id), u = i.consumable ? itemUse(i) : null, worn = i.slot !== 'none' && i.slot !== 'hand';
    const btn = [];
    if (i.lootBox) btn.push(`<button class="${safe ? 'pri' : ''}" data-deck="openBox" data-id="${i.id}" ${safe && !c.active ? '' : 'disabled title="Only in a saferoom, out of combat"'}>🎁 Open</button>`);
    if (u) btn.push(`<button class="sm pri" data-inv="use" data-id="${i.id}" ${(!c.active || (bar && can)) ? '' : `disabled title="${bar ? 'No Actions now' : 'Put it on the Hotlist first'}"`}>Use${cost(bar ? '1 Action' : 'Hotlist first')}</button>`);
    if (!i.lootBox && !bar && (i.consumable || i.slot === 'hand' || u)) btn.push(`<button class="sm" data-inv="hot" data-id="${i.id}" ${!c.active || can ? '' : 'disabled'}>→ Hotlist${cost('1 Action')}</button>`);
    if (!i.lootBox && i.slot !== 'none' && !i.broken) btn.push(eq ? `<button class="sm" data-inv="unequip" data-id="${i.id}" ${c.active && worn ? 'disabled title="No armor swapping in combat"' : ''}>Unequip</button>`
      : `<button class="sm" data-inv="equip" data-id="${i.id}" ${c.active && (worn || !can) ? `disabled title="${worn ? 'No armor swapping in combat' : 'No Actions now'}"` : ''}>${i.slot === 'hand' ? 'Hold' : 'Equip'}${cost(worn ? 'not in combat' : '1 Action')}</button>`);
    const open = deckInvOpen === i.id, sum = itemSummary(i);
    btn.push(`<button class="sm invDots${open ? ' on' : ''}" data-inv="more" data-id="${i.id}" title="${i.lootBox ? 'Details' : 'Details, Give, Drop, Throw away'}" aria-label="More">⋯</button>`);
    const acts = i.lootBox ? '' : `<div class="row" style="margin-top:6px;flex-wrap:wrap;gap:4px">${crew.length ? `<select id="give_${i.id}"><option value="">Give to…</option>${crew.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select><button class="sm" data-inv="give" data-id="${i.id}">Give${cost('1 Action, within 5 ft')}</button>` : ''}
      ${state.mode === 'combat' ? `<button class="sm" data-inv="drop" data-id="${i.id}">Drop here</button>` : ''}<span class="grow"></span><button class="sm warn" data-inv="discard" data-id="${i.id}">Throw away</button></div>`;
    const panel = open ? `<div class="invPanel">${sum && i.notes ? `<div class="muted small">${esc(i.notes)}</div>` : ''}${acts}</div>` : ''; // line 2 unfolds in full while open
    const line2 = sum ? `<div class="invSum">${esc(sum)}</div>` : i.notes ? `<div class="invSum note">${esc(i.notes)}</div>` : '';
    const hide = q && !low(`${i.name} ${i.notes}`).includes(q);
    return `<div class="invItem${open ? ' open' : ''}" data-invrow="${esc(low(i.name + ' ' + (i.notes || '')))}" style="${hide ? 'display:none' : ''}"><div class="deckRow invRow"><div class="grow"><div class="invName"><b data-tip="item:${t.id}|${i.id}">${esc(i.name)}</b>${num(i.qty, 1) > 1 ? `<span class="invQty">×${i.qty}</span>` : ''}${bar ? '<span class="tag hb">Hotlist</span>' : ''}${i.broken ? '<span class="tag atk">broken</span>' : ''}</div>${line2}</div><div class="row invBtns" style="flex-wrap:wrap;justify-content:flex-end;gap:4px;max-width:55%">${btn.join('')}</div></div>${panel}</div>`;
  };
  // sections: what you're wearing or holding first, then the rest by kind; A-Z inside each
  const byName = (a, b) => String(a.name).localeCompare(String(b.name)), groups = [['eq', 'Equipped & in hand', t.inventory.filter(i => eqIds.includes(i.id))]];
  for (const [k, n] of INV_CATS) if (k !== 'all') groups.push([k, n, t.inventory.filter(i => !eqIds.includes(i.id) && itemCat(i) === k)]);
  const rows = groups.filter(g => g[2].length).map(([k, n, list]) => { list = list.slice().sort(byName);
    const hits = q ? list.filter(i => low(`${i.name} ${i.notes}`).includes(q)).length : list.length;
    return `<details class="invSec" data-sec="${k}" ${q || !deckInvShut.has(k) ? 'open' : ''} style="${hits ? '' : 'display:none'}"><summary><span class="grow">${esc(n)}</span><span class="n">${list.length}</span></summary>${list.map(rowHTML).join('')}</details>`; }).join('');
  const near = state.mode === 'combat' ? (state.drops || []).filter(dp => distFt(t, { x: dp.x, y: dp.y, size: 1 }) <= 5) : [];
  const t0 = t.potions || {};
  return `<div class="row chips"><span class="tag">🪙 ${num(t.gold).toLocaleString()} gold</span><span class="tag">🧩 ${num(t.junk)} Misc. Junk</span>${num(t.statPts) ? `<span class="tag util">⬆ ${t.statPts} Stat points (spend in a saferoom)</span>` : ''}<span class="tag" title="Lifetime limit: 2 of each (p. 226)">🧪 Stat potions ${num(t0.stat)}/2 · Skill potions ${num(t0.skill)}/2</span></div>
    <div class="muted small" style="margin-top:6px">⚡ Hotlist (10 slots)${c.active ? ' · putting something on it costs 1 Action' : ''}</div><div class="row chips">${hot}</div>
    ${near.length ? `<div class="deckCall"><b>On the ground</b><span class="grow">${near.map(dp => `${esc(dp.item.name)} <button class="sm" data-inv="pickup" data-drop="${dp.id}">Pick up${c.active ? ' (Step)' : ''}</button>`).join(' ')}</span></div>` : ''}
    <div class="row" style="margin-top:6px"><input id="deckInvQ" class="grow" placeholder="Search your Inventory…" value="${esc(deckInvQ)}" autocomplete="off"></div>
    ${rows || '<div class="muted">Nothing here.</div>'}
    ${num(t.junk) > 0 ? `<div class="row" style="margin-top:8px"><input id="deckJunk" class="grow" placeholder="Pull a household item out of Misc. Junk (GM approves)…" autocomplete="off"><button class="sm" data-inv="junk">Ask the GM</button></div>` : ''}`;
}
if (IS_DECK) {
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-inv]'); if (!b || b.disabled) return;
    const op = b.dataset.inv, t = tok(deckClaim()); if (!t) return;
    if (op === 'cat') { deckInvCat = b.dataset.id; return renderDeck(); }
    if (op === 'more') { deckInvOpen = deckInvOpen === b.dataset.id ? null : b.dataset.id; return renderDeck(); }
    const a = { op, itemId: b.dataset.id, slot: b.dataset.slot, dropId: b.dataset.drop };
    if (op === 'give') { const s = $(`#give_${b.dataset.id}`); if (!s || !s.value) return toast('Pick who gets it.'); a.to = s.value; }
    if (op === 'use') { const it = itemOf(t, a.itemId), need = useNeeds(t, it, itemUse(it)); if (need) { const v = prompt(need); if (!v) return; a.choice = v.trim(); } if (deckTgt && tok(deckTgt) && tok(deckTgt).kind === 'crawler') a.target = deckTgt; }
    if (op === 'discard') { const it = itemOf(t, a.itemId); if (!confirm(`Throw away ${it ? it.name : 'this'} for good?`)) return; }
    if (op === 'junk') { const i = $('#deckJunk'); if (!i || !i.value.trim()) return; a.text = i.value.trim(); i.value = ''; }
    deckSend('inv', a);
  });
  document.addEventListener('input', e => {
    if (!e.target || e.target.id !== 'deckInvQ') return; deckInvQ = e.target.value; const q = low(deckInvQ);
    document.querySelectorAll('[data-invrow]').forEach(r => { r.style.display = !q || r.dataset.invrow.includes(q) ? '' : 'none'; });
    document.querySelectorAll('details.invSec').forEach(s => { s.style.display = [...s.querySelectorAll('[data-invrow]')].some(r => r.style.display !== 'none') ? '' : 'none'; s.open = !!q || !deckInvShut.has(s.dataset.sec); });
  });
  document.addEventListener('toggle', e => { // remember which sections you closed (not while a search opens them all)
    const s = e.target; if (!s || !s.matches || !s.matches('details.invSec') || deckInvQ.trim()) return;
    if (s.open) deckInvShut.delete(s.dataset.sec); else deckInvShut.add(s.dataset.sec);
  }, true);
  renderDeck = (orig => function () { // keep typing in the search box when the deck re-renders
    const a = document.activeElement, keep = a && a.id === 'deckInvQ' ? a.selectionStart : null; orig();
    if (keep != null) { const i = $('#deckInvQ'); if (i) { i.focus(); try { i.setSelectionRange(keep, keep); } catch (x) {} } }
  })(renderDeck);
}

// ===== GM sheet Inventory: search box and folded sections (v.0347) =====
if (!IS_DECK && !IS_PLAYER) {
  document.addEventListener('input', e => {
    if (!e.target || e.target.id !== 'sheetInvQ') return; sheetInvQ = e.target.value; const q = low(sheetInvQ);
    document.querySelectorAll('details.invSec.gm').forEach(s => { let any = false;
      s.querySelectorAll('[data-invrow]').forEach(r => { const ok = !q || r.dataset.invrow.includes(q); r.style.display = ok ? '' : 'none'; any = any || ok; });
      s.style.display = any ? '' : 'none'; s.open = !!q || !sheetInvShut.has(s.dataset.sec); });
  });
  document.addEventListener('toggle', e => {
    const s = e.target; if (!s || !s.matches || !s.matches('details.invSec.gm') || sheetInvQ.trim()) return;
    if (s.open) sheetInvShut.delete(s.dataset.sec); else sheetInvShut.add(s.dataset.sec);
  }, true);
  renderSide = (orig => function () { // keep typing in the search box when the side panel re-renders
    const a = document.activeElement, keep = a && a.id === 'sheetInvQ' ? a.selectionStart : null, r = orig.apply(this, arguments);
    if (keep != null) { const i = $('#sheetInvQ'); if (i) { i.focus(); try { i.setSelectionRange(keep, keep); } catch (x) {} } }
    return r;
  })(renderSide);
}

// ===== GM sheet: approve or refuse Misc. Junk requests =====
sheetInv = (orig => function (t) {
  const reqs = (state.junkReqs || []).filter(r => r.crawlerId === t.id);
  return (reqs.length ? `<div class="sec"><h3>🧩 Misc. Junk requests</h3>${reqs.map(r => `<div class="row"><span class="grow">"${esc(r.text)}"</span><button class="sm pri" data-act="junkOK" data-id="${r.id}">Approve (1 Junk)</button><button class="sm warn" data-act="junkNo" data-id="${r.id}">Refuse</button></div>`).join('')}</div>` : '') + orig(t);
})(sheetInv);
act = (orig => function (name, id, el) {
  if (name === 'junkOK' || name === 'junkNo') { const r = (state.junkReqs || []).find(x => x.id === id), t = r && tok(r.crawlerId); if (!r) return;
    return mutate(() => { state.junkReqs = state.junkReqs.filter(x => x !== r); if (!t) return;
      if (name === 'junkNo') { log(`🧩 GM says no to ${t.name}'s "${r.text}".`); return; }
      if (num(t.junk) < 1) { toast(`${t.name} has no Misc. Junk left.`); return false; }
      t.junk--; addToBag(t, { name: r.text, notes: 'Pulled from Misc. Junk.' }); log(`🧩 ${t.name} spends 1 Misc. Junk: ${r.text}.`); }); }
  return orig(name, id, el);
})(act);


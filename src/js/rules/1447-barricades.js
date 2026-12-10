/* ---------- v.0249 (GM request): barricades need something to barricade with, and what it is matters ----------
   🪑 Barricade now uses something: a movable object within 10 ft (Furniture in the Objects tab: chairs, barrels, tables, desks,
   crates, bookshelves, cabinets, statues), something big enough from your pack, or a 🔩 Door Brace made with Fabricate.
   Breaking it: the door's own Difficulty (10, or 15 locked) plus the barricade's bonus. Mobs roll against that; a crawler
   breaking through adds the Floor number on top (as for any stuck door).
     Petite (chair, barrel, stool) +3 · 1 Action     Medium (table, desk, crate) +5 · 1 Action     Large (bookshelf, cabinet, statue) +8 · 2 Actions
     🔩 Door Brace (2 Actions to set up):  Makeshift +8 · Sturdy +10 · Reinforced +12 · Masterwork +15
   Tiny and Small things are too light. An object used for a barricade is pushed against the door; clearing or breaking the
   barricade frees it again. Pack items go into the barricade: clearing it gives them back (to whoever clears it); bashing it
   open drops them on the floor, and a Door Brace that gets bashed open breaks.
   Door Brace qualities (Workshop → 🔩 Door Brace, Fabricate):
     Makeshift: Fabricate R1, Difficulty 10 + Floor, 2 Junk, 1 h      Sturdy: R3, 12 + 2×Floor, 4 Junk, 2 h
     Reinforced: R6, 14 + 2×Floor, 8 Junk, 4 h                         Masterwork: R10, 16 + 3×Floor, 16 Junk, 8 h
   Also new: 🌍 Around you, on the deck's Combat tab under the potion belt: the doors you're next to (with their actions), movable
   objects nearby, things on the ground to pick up, and traps you've spotted. */
const BAR_SIZE = { 2: { bonus: 3, acts: 1 }, 3: { bonus: 5, acts: 1 }, 4: { bonus: 8, acts: 2 } }; // item size index (book's Table: 2 Petite, 3 Medium, 4 Large+)
const BRACE_Q = [null,
  { name: 'Makeshift', rank: 1, dc: () => 10 + F(), junk: 2, hours: 1, bonus: 8 },
  { name: 'Sturdy', rank: 3, dc: () => 12 + 2 * F(), junk: 4, hours: 2, bonus: 10 },
  { name: 'Reinforced', rank: 6, dc: () => 14 + 2 * F(), junk: 8, hours: 4, bonus: 12 },
  { name: 'Masterwork', rank: 10, dc: () => 16 + 3 * F(), junk: 16, hours: 8, bonus: 15 }];
const BAR_RANGE_FT = 10;
const FURNITURE = [['Chair', '🪑', 2], ['Stool', '🪑', 2], ['Barrel', '🛢️', 2], ['Table', '🟫', 3], ['Desk', '🗄️', 3], ['Crate', '📦', 3], ['Bookshelf', '📚', 4], ['Cabinet', '🗄️', 4], ['Statue', '🗿', 4]];
FURNITURE.forEach(([name, icon, size]) => OBJECT_TEMPLATES.push({ name, icon, color: '#a16207', light: 0, cat: 'Furniture', movable: true, size,
  notes: `Movable (${ITEM_SIZES[size][0]}, about a ${ITEM_SIZES[size][1].toLowerCase()}). Can barricade a door: ${barWord(BAR_SIZE[size].bonus)}${BAR_SIZE[size].acts > 1 ? ', 2 Actions' : ''}.` }));
placeObject = (orig => function (tpl, x, y) { const o = orig.apply(this, arguments); if (o && tpl && tpl.movable) { o.movable = true; o.size = num(tpl.size, 2); } return o; })(placeObject);
const braceQ = i => { if (!i) return 0; if (num(i.brace)) return Math.min(4, num(i.brace)); const m = /door brace(?: \((makeshift|sturdy|reinforced|masterwork)\))?/i.exec(i.name || ''); return m ? (m[1] ? BRACE_Q.findIndex(q => q && q.name.toLowerCase() === m[1].toLowerCase()) : 1) : 0; };
const itemBarSize = i => !i || i.lootBox ? 0 : num(i.size) >= 2 ? Math.min(4, num(i.size)) : 0;
const barBonus = b => b ? (b.bonus != null ? num(b.bonus) : 5) : 0; // barricades from before v.0249: +5 (the old flat 15)
function barSources(c, w) { // what this crawler could barricade the door with, strongest first
  const out = [], spot = doorSpot(w);
  for (const o of state.objects || []) {
    if (!o.movable || o.barricadedIn || o.hidden || num(o.size) < 2) continue;
    const p = { x: num(o.x), y: num(o.y), size: 1 }; if (distFt(c, p) > BAR_RANGE_FT || distFt(spot, p) > BAR_RANGE_FT + 5) continue;
    const s = BAR_SIZE[Math.min(4, num(o.size))]; out.push({ key: 'obj:' + o.id, label: `${o.icon || '🪑'} ${o.name}`, bonus: s.bonus, acts: s.acts });
  }
  for (const i of c.inventory || []) {
    const q = braceQ(i); if (q) { out.push({ key: 'item:' + i.id, label: `🔩 ${i.name}`, bonus: BRACE_Q[q].bonus, acts: 2, brace: q }); continue; }
    const sz = itemBarSize(i); if (sz) out.push({ key: 'item:' + i.id, label: `🎒 ${i.name}`, bonus: BAR_SIZE[sz].bonus, acts: BAR_SIZE[sz].acts });
  }
  return out.sort((a, b) => b.bonus - a.bonus);
}
function barSideCell(w, c) { // the door's square on this crawler's side
  const cc = { x: c.x + (c.size || 1) / 2, y: c.y + (c.size || 1) / 2 };
  return doorCells(w).map(k => k.split(',').map(Number)).sort((a, b) => Math.hypot(a[0] + .5 - cc.x, a[1] + .5 - cc.y) - Math.hypot(b[0] + .5 - cc.x, b[1] + .5 - cc.y))[0];
}
function barRelease(w, bar, how, c) { // how: 'clear' (taken down by c) or 'broken' (bashed / broken through)
  if (!bar) return;
  if (bar.src === 'obj') { const o = (state.objects || []).find(x => x.id === bar.id); if (o) delete o.barricadedIn; return; }
  if (bar.src !== 'item' || !bar.item) return;
  if (how === 'clear') { const to = (c && c.kind === 'crawler' ? c : tok(bar.by)); if (to) { addToBag(to, bar.item); log(`${to.name} takes back the ${bar.item.name}.`); return; } }
  if (braceQ(bar.item)) { log(`🔩 The ${bar.item.name} snaps.`); return; }
  const at = bar.cell || [0, 0]; (state.drops = state.drops || []).push({ id: uid(), item: { ...bar.item }, ownerId: bar.by, x: at[0], y: at[1], t: Date.now() });
  log(`${bar.item.name} clatters to the floor.`);
}
// the door's Difficulty: own (10, or 15 locked) + the barricade
doorBash = (orig => function (m, w) { // (the Difficulty itself is worked out in doorBash: door + barricade)
  const bar = dInfoPeek(w).barricade ? { ...dInfoPeek(w).barricade } : null, r = orig.apply(this, arguments);
  if (bar && r.ok) barRelease(w, bar, 'broken', m);
  return r;
})(doorBash);
// barricading (with a source), clearing it, and breaking through
DOOR_ACT_TIPS.barricade = 'Push something against it: a chair, table or crate within 10 ft, a big enough item from your pack, or a Door Brace. Bigger things make it harder to break.';
DOOR_ACT_TIPS.breach = 'Str Check (door 10, or 15 locked, + any barricade, + Floor): the door bursts in. Whoever is behind it may be hit and knocked down; the rest within 10 ft are Staggered. Loud.';
doorAct = (orig => function (c, w, how) {
  if (String(how).startsWith('barricade')) {
    const fight = doorFight(), name = c.name, i = dInfo(w);
    if (!doorReach(c, w)) return `${name} has to stand next to the door.`;
    if (c.dead || c.dying != null) return `${name} can't do that right now.`;
    if (state.combat.active && debuffBlock(c, 'other')) return debuffBlock(c, 'other');
    if (!doorActsFor(c, w).includes('barricade')) return w[4] === 'open' ? 'Close the door first.' : i.barricade ? 'It is already barricaded.' : "That door can't be barricaded now.";
    if (fight && state.combat.step !== 3) return 'In combat, door actions happen in Step 4 (Act).';
    const list = barSources(c, w), want = String(how).split('|')[1], pick = want ? list.find(s => s.key === want) : list[0];
    if (!pick) return `${name} has nothing to barricade with: a chair, table or crate close by, something big in the pack, or a Door Brace.`;
    if (fight && num(c.actions) < pick.acts) return `${name} needs ${pick.acts} Actions for that (has ${num(c.actions)}).`;
    pushUndo(JSON.stringify(state)); if (fight) c.actions -= pick.acts;
    const cell = barSideCell(w, c), [src, id] = pick.key.split(':'), bar = { by: c.id, src, id, name: pick.label.replace(/^\S+\s/, ''), bonus: pick.bonus, cell };
    if (src === 'obj') { const o = state.objects.find(x => x.id === id); if (o) { o.x = cell[0]; o.y = cell[1]; o.barricadedIn = doorKey(w); } }
    else { const it = itemOf(c, id); if (it) { const one = { ...it, qty: 1 }; delete one.id; bar.item = one; it.qty = num(it.qty, 1) - 1; if (it.qty <= 0) removeFromBag(c, it.id); } }
    i.barricade = bar;
    log(`🪑 ${name} barricades the door with ${bar.name}${fight ? ` (${pick.acts} Action${pick.acts > 1 ? 's' : ''})` : ''}: +${pick.bonus} to break it (Mobs need ${(i.locked ? 15 : 10) + pick.bonus}).`);
    return '';
  }
  if (how === 'unbar' || how === 'breach') {
    const bar = dInfoPeek(w).barricade ? { ...dInfoPeek(w).barricade } : null, r = orig.apply(this, arguments);
    if (bar && !dInfoPeek(w).barricade) barRelease(w, bar, how === 'unbar' ? 'clear' : 'broken', c);
    return r;
  }
  return orig.apply(this, arguments);
})(doorAct);
// GM: clearing a barricade from the door settings gives the item back to whoever put it there
if (!IS_PLAYER) document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('button[data-doorset="clearBar"]'); if (!b) return;
  const w = doorFind(b.dataset.door.split(',').map(Number)); const bar = w && dInfoPeek(w).barricade; if (bar) barRelease(w, { ...bar }, 'clear', null);
}, true);
// the door menu: one Barricade button per thing you could use
doorMenu = (orig => function (me, w, coords) {
  const r = orig.apply(this, arguments), btn = document.querySelector('#modal [data-dooract="barricade"]'); if (!btn) return r;
  const list = barSources(me, w), fight = doorFight();
  btn.outerHTML = list.length ? list.map(s => `<button class="sm" data-dooract="barricade|${s.key}" data-door="${coords.join(',')}"><b>🪑 Barricade with ${esc(s.label)}</b><span class="muted small">${IS_PLAYER ? barWord(s.bonus) : `+${s.bonus} to break it`}${fight ? ` · ${s.acts} Action${s.acts > 1 ? 's' : ''}` : s.acts > 1 ? ' · takes a while (2 Actions in a fight)' : ''}</span></button>`).join('')
    : `<button class="sm" disabled><b>🪑 Barricade</b><span class="muted small">Nothing to use: a chair, table or crate close by, something big in your pack, or a Door Brace.</span></button>`;
  return r;
})(doorMenu);
// door badge tooltip: what's holding it
doorMarksHTML = (orig => function () { return orig.apply(this, arguments).replace(/(<div class="doorMk[^"]*" data-door="([^"]+)")/g, (all, open, k) => { const w = doorFind(k.split(',').map(Number)), b = w && dInfoPeek(w).barricade; return b ? `${open} title="Barricaded with ${esc(b.name || 'something')}${IS_PLAYER ? '' : ` (+${barBonus(b)})`}"` : all; }); })(doorMarksHTML);
objectsHTML = (orig => function () { return orig.apply(this, arguments).replace(/(<div class="obj )([^"]*" data-obj="([^"]+)")/g, (all, a, rest, id) => { const o = (state.objects || []).find(x => x.id === id); return o && o.barricadedIn ? `${a}inBar ${rest}` : all; }); })(objectsHTML);

// ===== Workshop: 🔩 Door Brace, in four qualities =====
CRAFT_KINDS.push(['brace', '🔩 Door Brace']);
craftCalc = (orig => function (t, p) { if (p.kind !== 'brace') return orig.apply(this, arguments); const q = BRACE_Q[Math.min(4, Math.max(1, num(p.bonus, 1)))]; return { skill: 'Fabricate', dc: q.dc(), hours: q.hours, junk: q.junk }; })(craftCalc);
craftLabel = (orig => function (t, p) { return p.kind === 'brace' ? `Door Brace (${BRACE_Q[Math.min(4, Math.max(1, num(p.bonus, 1)))].name})` : orig.apply(this, arguments); })(craftLabel);
craftCheck = (orig => function (t, p) {
  if (p.kind !== 'brace') return orig.apply(this, arguments);
  const q = BRACE_Q[Math.min(4, Math.max(1, num(p.bonus, 1)))], rk = skillRank(t, 'Fabricate');
  if (rk < q.rank) return `A ${q.name} Door Brace needs Fabricate Rank ${q.rank} (${t.name} has ${rk}).`;
  if (num(t.junk) < q.junk) return `It takes ${q.junk} Misc. Junk (${t.name} has ${num(t.junk)}).`;
  return '';
})(craftCheck);
craftForm2 = (orig => function (t, P, f) {
  if (P.kind !== 'brace') return orig.apply(this, arguments);
  const rk = skillRank(t, 'Fabricate');
  return `<div class="row"><label class="small">Quality</label><select ${f('bonus')}>${BRACE_Q.slice(1).map((q, i) => `<option value="${i + 1}" ${num(P.bonus, 1) === i + 1 ? 'selected' : ''} ${rk < q.rank ? 'disabled' : ''}>${q.name}: +${q.bonus} · Fabricate R${q.rank} · ${q.junk} Junk · ${q.hours} h</option>`).join('')}</select></div>
    <div class="muted small">A reusable brace for barricading a door (2 Actions to set up). Fabricate check against ${BRACE_Q[Math.min(4, Math.max(1, num(P.bonus, 1)))].dc()}. Bashed open, it breaks.</div>`;
})(craftForm2);
craftResolve = (orig => function (p, ok, miss, tier) {
  const r = orig.apply(this, arguments);
  if (p.kind === 'brace' && ok) { const t = tok(p.crawlerId), qi = Math.min(4, Math.max(1, num(p.bonus, 1))), q = BRACE_Q[qi];
    if (t) { addToBag(t, { name: `Door Brace (${q.name})`, brace: qi, size: 1, notes: `Barricade a door: ${barWord(q.bonus)}. 2 Actions to set up. Take it down to reuse it; bashed open, it breaks.` }); p.result = `Door Brace (${q.name}) is ready.`; } }
  return r;
})(craftResolve);

// ===== Deck: 🌍 Around you (under the potion belt) =====
function envHTML(me) {
  const rows = [], c = state.combat;
  for (const w of (state.walls || []).filter(w => isDoorW(w) && doorReach(me, w))) {
    const i = dInfoPeek(w), h = doorHold(w), k = [w[0], w[1], w[2], w[3]].join(','), st_ = [w[4] === 'open' ? 'open' : 'closed', i.locked && '🔒 locked', i.barricade && `🪑 barricaded (${esc(i.barricade.name || '')}${IS_PLAYER ? '' : ` +${barBonus(i.barricade)}`})`, h && `🛡 held by ${esc(h.name)}`].filter(Boolean).join(' · ');
    rows.push(`<div class="envRow"><span class="grow">🚪 <b>Door</b> <span class="muted small">${st_}</span></span>${w[4] === 'open' ? `<button class="sm" data-envdoor="${k}" data-how="close">Close</button>` : `<button class="sm pri" data-envdoor="${k}">Actions…</button>`}</div>`);
  }
  for (const o of (state.objects || []).filter(o => o.movable && !o.hidden && distFt(me, { x: num(o.x), y: num(o.y), size: 1 }) <= BAR_RANGE_FT)) {
    const s = BAR_SIZE[Math.min(4, num(o.size))] || BAR_SIZE[2];
    rows.push(`<div class="envRow"><span class="grow">${esc(o.icon || '🪑')} <b>${esc(o.name)}</b> <span class="muted small">${(ITEM_SIZES[num(o.size)] || ['?'])[0]}${o.barricadedIn ? ' · in a barricade' : ` · can barricade a door (${IS_PLAYER ? barWord(s.bonus) : '+' + s.bonus})`}</span></span></div>`);
  }
  for (const dp of (state.drops || []).filter(dp => distFt(me, { x: dp.x, y: dp.y, size: 1 }) <= 5))
    rows.push(`<div class="envRow"><span class="grow">🎒 <b>${esc(dp.item.name)}</b> <span class="muted small">on the ground</span></span><button class="sm" data-inv="pickup" data-drop="${dp.id}">Pick up${c.active ? ' (Step)' : ''}</button></div>`);
  for (const o of (state.objects || []).filter(o => o.trap && o.trap.detected && o.trap.armed && distFt(me, { x: num(o.x), y: num(o.y), size: 1 }) <= 15))
    rows.push(`<div class="envRow"><span class="grow">⚠️ <b>${esc(o.name)}</b> <span class="muted small">spotted trap, ${distFt(me, { x: num(o.x), y: num(o.y), size: 1 })} ft away</span></span></div>`);
  return `<div class="envMenu"><div class="g-h">🌍 Around you</div>${rows.join('') || '<div class="muted small">Nothing to interact with right here.</div>'}</div>`;
}
renderDeck = (orig => function () {
  const r = orig.apply(this, arguments); if (!IS_DECK || deckTab !== 'combat') return r;
  const t = tok(deckClaim()), body = document.querySelector('#deckApp .deckBody'); if (!t || !body || body.querySelector('.envMenu')) return r;
  const belt = body.querySelector('.potionBelt'); (belt || body.lastElementChild || body).insertAdjacentHTML(belt ? 'afterend' : 'beforeend', envHTML(t));
  return r;
})(renderDeck);
if (IS_DECK) document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-envdoor]'); if (!b) return;
  const coords = b.dataset.envdoor.split(',').map(Number), me = tok(deckClaim()), w = doorFind(coords); if (!me || !w) return;
  if (b.dataset.how) { dkSend('deckDoor', { door: coords, how: b.dataset.how }); return; }
  doorMenu(me, w, coords);
});
document.head.insertAdjacentHTML('beforeend', `<style>
  .envMenu { margin-top: 10px; border: 1px solid #27334d; border-radius: 10px; padding: 8px; background: rgba(15,23,42,.6) }
  .envMenu .envRow { display: flex; align-items: center; gap: 6px; padding: 4px 0; border-top: 1px solid rgba(148,163,184,.12) } .envMenu .envRow:first-of-type { border-top: 0 }
  .obj.inBar { outline: 2px dashed #a16207; outline-offset: -3px }
</style>`);

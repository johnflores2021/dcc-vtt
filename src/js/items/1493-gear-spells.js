/* ---------- v.0309 (GM request): the crawler gear that used to hand its effect to the GM ----------
   • 💡 Torch (Spell): a glowing orb follows the caster: bright light 20 ft, dim light 20 ft past that (R10: the bright radius
     doubles). It lasts until the GM puts it out (Buffs list) or the crawler enters a saferoom / a new floor. Mobs can see a
     crawler carrying it in the dark, and the crawlers can see by it. Cast from the Hotlist, the deck's Spells tab, an item
     or a scroll.
   • 🌀 Puddle Jumper (Spell, e.g. the Tactical Eye Patch): the caster picks a spot they can see (R10+: anywhere on the map)
     and up to 3 other crawlers to bring; everyone blinks there. Shown on the caster's deck and the GM screen as a pick-a-spot
     bar like the explosives; Cancel gives the item's charge back.
   • 📜 Attack Spell scrolls (e.g. Scroll of Rootfoot): the scroll shows up as an attack on the crawler (Spell, no Mana, at the
     scroll's Rank) and is used up when it's cast. Rootfoot: an Int Spell attack; on a hit the target is Held (2 rounds; R5: 3,
     R10: 4; R15 also Poisoned), if it's no bigger than Medium (R5: Large, R10: Huge, R15: Colossal).
   • 🧥 Enchanted Cloak of the Freeman: Misty Step: pick a party member and appear next to them; the 2d6 it rolls is added to
     the crawler's next roll (shown on that roll card as "Freeman +N").
   • 🧤 Gloves of the Bomb Tech: the wearer takes half damage from their own explosives. */
const SPELL_FX = {};
function spellFxRun(t, name, rank, src, extra = {}) { const f = SPELL_FX[low(String(name || '').replace(/\s*\(spell\)\s*$/i, ''))]; if (!f || !t) return false; f(t, num(rank, 1), src || 'a Spell', extra); return true; }

// ---- 💡 Torch ----
SPELL_FX['torch'] = (t, rank) => {
  t.buffs = (t.buffs || []).filter(b => !b.torch);
  const ft = rank >= 10 ? 40 : 20;
  t.buffs.push({ name: '💡 Torch', mods: {}, rounds: null, untilSec: null, light: ft, torch: true, note: `Orb of light: bright ${ft} ft, dim ${ft} ft past that. Lasts until a saferoom or a new floor.` });
  log(`💡 ${t.name}'s Torch: an orb of light floats above and behind them (bright ${ft} ft, dim ${ft} ft more).`);
  try { floatText(t, '💡 TORCH', '#fde68a'); } catch (e) {}
};
// a carried light also counts when the app asks "how lit is this square?" (spotting, sneaking, darkness rules)
lightLevelAt = withCarried(lightLevelAt);
// R10 bright 40 ft: dim reaches twice the bright radius already (2r); no change needed
// put it out on a new floor
tidy = (orig => function () { const r = orig.apply(this, arguments); if (!IS_PLAYER) { if (state.torchFloor != null && state.torchFloor !== F()) state.tokens.forEach(t => { if (t.buffs && t.buffs.some(b => b.torch)) { t.buffs = t.buffs.filter(b => !b.torch); log(`💡 ${t.name}'s Torch goes out (new floor).`); } }); state.torchFloor = F(); } return r; })(tidy);

// ---- hooks: Hotlist, deck Spells tab, items, scrolls ----
useHotbar = (orig => function (t, i) {
  const h = t && t.hotbar && t.hotbar[i], sp = h && h.type === 'spell' ? effectiveSpells(t).find(x => x.name === h.ref) : null;
  const r = orig.apply(this, arguments);
  if (r !== false && sp && SPELL_FX[low(h.ref)]) spellFxRun(t, h.ref, sp.rank, sp.viaItem ? sp.from : 'their Hotlist');
  return r;
})(useHotbar);
function castLearned(t, name) { // a learned Spell cast from the deck's Spells tab: Mana and (in a fight) an Action
  const sp = effectiveSpells(t).find(x => low(x.name) === low(name)), d = spellDef(name); if (!sp || !d) return `${t.name} doesn't know ${name}.`;
  const c = state.combat, fight = c.active && !c.quiet && c.round > 0;
  if (fight && num(t.actions) < 1) return `${t.name} has no Actions left.`;
  const cost = sp.viaItem ? 0 : parseInt(d.mana, 10) || 0; if (cost > num(t.mp)) return `${t.name} needs ${cost} Mana (has ${num(t.mp)}).`;
  t.mp = num(t.mp) - cost; if (fight) t.actions = num(t.actions) - 1;
  log(`${t.name} casts ${d.n} (Rank ${sp.rank})${sp.viaItem ? ` from ${sp.from} (no Mana)` : cost ? ` −${cost} Mana` : ''}.`);
  try { markSkill(t, d.n + ' (Spell)'); } catch (e) {}
  spellFxRun(t, d.n, sp.rank, sp.viaItem ? sp.from : 'their Spells'); return '';
}
handleRequest = (orig => function (m) {
  const mm = m && m.kind === 'ping' && /^I cast (.+)$/.exec(String(m.text || ''));
  if (mm && SPELL_FX[low(mm[1])]) { const t = deckClaimOK(m); if (!t) return; let why = ''; mutate(() => { why = castLearned(t, mm[1]); if (why) return false; }); if (why) { deckNote(t, why); commit(); } return; }
  return orig.apply(this, arguments);
})(handleRequest);
castFree = (orig => function (t, spell, rank, target, src) {
  const d = spellDef(spell); if (d && SPELL_FX[low(d.n)]) { log(`🔮 ${t.name} casts ${d.n} at Rank ${rank} from ${src} (no Mana).`); spellFxRun(t, d.n, rank, src, { target }); return; }
  return orig.apply(this, arguments);
})(castFree);

// ---- 🌀 Puddle Jumper ----
SPELL_FX['puddle jumper'] = (t, rank, src) => {
  const it = (t.inventory || []).find(i => i.name === src && i.power);
  state.pjump = { id: uid(), cid: t.id, rank, src, itemId: it ? it.id : null };
  log(`🌀 ${t.name} readies Puddle Jumper (Rank ${rank}): picking where to jump.`);
  deckNote(t, '🌀 Puddle Jumper: tap where to jump, pick up to 3 crawlers to bring, then Jump.');
};
let pjSel = null; // this screen's picks: { id, x, y, ids: [] }
const pjMine = () => { const p = state.pjump; return p && (!IS_PLAYER || (IS_DECK && p.cid === deckClaim())) ? p : null; };
function pjWhy(p, x, y) {
  const t = tok(p.cid); if (!t) return 'The caster is gone.';
  if (x == null) return 'Tap where to jump.';
  const { cols, rows } = gridDims(); if (x < 0 || y < 0 || x >= cols || y >= rows) return 'That\'s off the map.';
  if (p.rank < 10 && !losOK(t, { x, y, size: 1 })) return `${t.name} can't see that spot (Rank 10 lets you jump anywhere).`;
  return '';
}
function pjResolve(id, x, y, ids) {
  const p = state.pjump; if (!p || p.id !== id) return 'That jump is done.';
  const why = pjWhy(p, x, y); if (why) return why;
  const t = tok(p.cid), crew = (ids || []).map(tok).filter(o => o && o.kind === 'crawler' && o !== t && !o.dead && inScene(o)).slice(0, 3);
  delete state.pjump;
  const movers = [t, ...crew];
  for (const o of movers) { const from = { x: o.x, y: o.y, size: o.size || 1 }; o.x = x; o.y = y; try { nudgeFree(o); } catch (e) {} try { pushVfx(from, o, { type: 'teleport', color: '#818cf8' }); } catch (e) {} }
  log(`🌀 Puddle Jumper: ${movers.map(o => o.name).join(', ')} ${movers.length > 1 ? 'blink' : 'blinks'} away (a tingle, then a ${p.rank >= 15 ? 'snap' : p.rank >= 10 ? '1-second' : p.rank >= 5 ? '2-second' : '10-second'} wait).`);
  celebrate('🌀 PUDDLE JUMPER', [movers.map(o => o.name).join(', ')], '#818cf8');
  return '';
}
function pjCancel(id) {
  const p = state.pjump; if (!p || p.id !== id) return;
  const t = tok(p.cid), it = t && p.itemId && itemOf(t, p.itemId); if (it && it.power) it.power.left = Math.min(num(it.power.max, 1), num(it.power.left) + 1);
  delete state.pjump; log(`🌀 ${t ? t.name : 'The caster'} lets the Puddle Jumper go${it ? ` (${it.name}'s charge comes back)` : ''}.`);
}
function pjBarDraw() {
  const p = pjMine(); let el = document.getElementById('pjBar');
  if (!p) { if (el) el.remove(); pjSel = null; return; }
  if (!pjSel || pjSel.id !== p.id) pjSel = { id: p.id, x: null, y: null, ids: [] };
  if (!el) { el = document.createElement('div'); el.id = 'pjBar'; el.className = 'expBarLike'; document.body.appendChild(el); }
  const t = tok(p.cid), why = pjWhy(p, pjSel.x, pjSel.y), crew = state.tokens.filter(o => o.kind === 'crawler' && o !== t && !o.dead && inScene(o));
  const h = `<b>🌀 Puddle Jumper${IS_PLAYER ? '' : ' · ' + esc(t ? t.name : '')}</b><span>${p.rank >= 10 ? 'anywhere on the map' : 'a spot you can see'} · bring up to 3</span>
    ${crew.map(o => `<button class="sm ${pjSel.ids.includes(o.id) ? 'pri' : ''}" data-pjwho="${o.id}">${esc(o.name)}</button>`).join('')}
    <span class="${why && pjSel.x != null ? 'bad' : ''}">${esc(why || 'Ready')}</span><button class="sm pri" data-pjgo="1" ${why ? 'disabled' : ''}>🌀 Jump</button><button class="sm" data-pjx="1">Cancel</button>`;
  if (el.__h !== h) { el.innerHTML = h; el.__h = h; }
}
document.addEventListener('pointerdown', ev => {
  const p = pjMine(); if (!p || ev.target.closest('#pjBar') || ev.button === 2) return;
  const cell = typeof expBoardCell === 'function' ? expBoardCell(ev) : null; if (!cell) return;
  ev.stopImmediatePropagation(); ev.preventDefault(); pjSel.x = cell.x; pjSel.y = cell.y; pjBarDraw(); try { renderBoard(); } catch (e) {}
}, true);
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('[data-pjwho], [data-pjgo], [data-pjx]'); if (!b || b.disabled) return;
  ev.stopImmediatePropagation(); ev.preventDefault(); const p = state.pjump; if (!p || !pjSel) return;
  if (b.dataset.pjwho) { const id = b.dataset.pjwho; pjSel.ids = pjSel.ids.includes(id) ? pjSel.ids.filter(x => x !== id) : pjSel.ids.length < 3 ? [...pjSel.ids, id] : pjSel.ids; return pjBarDraw(); }
  if (IS_DECK) return dkSend('deckJump', b.dataset.pjx ? { id: p.id, cancel: 1 } : { id: p.id, x: pjSel.x, y: pjSel.y, ids: pjSel.ids });
  let why = ''; mutate(() => { if (b.dataset.pjx) pjCancel(p.id); else { why = pjResolve(p.id, pjSel.x, pjSel.y, pjSel.ids); if (why) return false; } }); if (why) toast(why);
}, true);
handleRequest = (orig => function (m) {
  if (m && m.kind === 'deckJump') { const t = deckClaimOK(m), p = state.pjump; if (!t || !p || p.cid !== t.id) return; let why = '';
    mutate(() => { if (m.cancel) pjCancel(m.id); else { why = pjResolve(m.id, Math.round(num(m.x)), Math.round(num(m.y)), (m.ids || []).slice(0, 3)); if (why) return false; } });
    if (why) { deckNote(t, why); commit(); } return; }
  return orig.apply(this, arguments);
})(handleRequest);
renderBoard = (orig => function () {
  const r = orig.apply(this, arguments);
  try { pjBarDraw(); const p = pjMine(), svg = document.getElementById('overlay');
    if (p && pjSel && pjSel.x != null && svg) { const m = state.map, c = m.cell;
      svg.insertAdjacentHTML('beforeend', `<rect x="${m.offX + pjSel.x * c}" y="${m.offY + pjSel.y * c}" width="${c}" height="${c}" rx="${c * .3}" fill="#818cf8" fill-opacity=".3" stroke="#a5b4fc" stroke-width="2.5" stroke-dasharray="5 4"/>`); } } catch (e) {}
  return r;
})(renderBoard);
if (IS_DECK) renderDeck = (orig => function () { const r = orig.apply(this, arguments); try { pjBarDraw(); } catch (e) {} return r; })(renderDeck);

// ---- 📜 attack Spell scrolls (and debuff-only attack Spells like Rootfoot) ----
const ROOTFOOT_SIZE = r => r >= 15 ? 7 : r >= 10 ? 6 : r >= 5 ? 5 : 4;
function debuffSpellAttack(t, name, rank) {
  if (low(name) !== 'rootfoot') return null;
  return { name: 'Rootfoot (Spell)', hit: num(rank) + statMod(st(t, 'int')), dmg: '0', type: '', range: 30, onHit: [], autoSpell: true, rank, hitStat: 'int', debuffOnly: ['Held', ...(rank >= 15 ? ['Poisoned'] : [])], debuffRounds: rank >= 10 ? 4 : rank >= 5 ? 3 : 2, maxSize: ROOTFOOT_SIZE(rank), notes: 'Roots grab the target: Held' };
}
const scrollSpellOf = i => { if (!i || !i.consumable) return null; const u = typeof itemUse === 'function' ? itemUse(i) : null;
  const m = /scroll of (.+?)(?:\s*\(rank (\d+)\))?$/i.exec(i.name || ''); const sp = (u && u.kind === 'scroll' && u.spell) || (m && m[1]); if (!sp || !spellDef(sp)) return null;
  return { spell: spellDef(sp).n, rank: num((u && u.rank) || (m && m[2]) || (/rank (\d+)/i.exec(i.notes || '') || [])[1], 1) }; };
syncSpellAttacks = (orig => function (t) {
  orig.apply(this, arguments); if (!t || t.kind !== 'crawler') return;
  t.attacks = (t.attacks || []).filter(a => !a.scrollId && !(a.autoSpell && a.debuffOnly));
  for (const s of effectiveSpells(t)) { const a = debuffSpellAttack(t, s.name, s.rank); if (a) { if (s.viaItem) Object.assign(a, { viaItem: true, itemId: s.itemId, from: s.from }); t.attacks.push(a); } }
  for (const i of t.inventory || []) { const sc = scrollSpellOf(i); if (!sc) continue;
    const a = spellAttackOf(t, sc.spell, sc.rank) || debuffSpellAttack(t, sc.spell, sc.rank); if (!a) continue;
    t.attacks.push({ ...a, name: `${a.name.replace(/ \(Spell\)$/, '')} (Scroll)`, viaItem: true, scrollId: i.id, from: i.name, notes: `${i.name}: used up when cast · no Mana` }); }
})(syncSpellAttacks);
startRoll = (orig => function (opts) {
  const a = opts && opts.ctx && opts.ctx.attack, t = opts && tok(opts.crawlerId), tg = opts && opts.ctx && tok(opts.ctx.targetId);
  if (opts && opts.kind === 'attack' && a && a.maxSize && tg && num(tg.sizeClass, 4) > a.maxSize) return `${tg.name} is too big for ${a.name.replace(/ \((Spell|Scroll)\)$/, '')} at this Rank.`;
  const why = orig.apply(this, arguments);
  if (!why && a && a.scrollId && t) { const it = itemOf(t, a.scrollId); if (it) { it.qty = num(it.qty, 1) - 1; log(`📜 ${t.name} reads ${it.name}: it crumbles to dust.`); if (it.qty <= 0) removeFromBag(t, it.id); } }
  return why;
})(startRoll);
rollCrawlerDamage = (orig => function () {
  const r = state.roll, a = r && r.ctx && r.ctx.attack;
  if (!(r && r.kind === 'attack' && a && a.debuffOnly && SUCCESS_TIERS.includes(r.tier) && !r.damageDone)) return orig.apply(this, arguments);
  const c = tok(r.crawlerId), t = tok(r.ctx.targetId); if (!t) return false;
  for (const n of a.debuffOnly) { log(addDebuff(t, n)); const d = (t.debuffs || []).find(x => x.name === n); if (d && n === 'Held') { d.rounds = a.debuffRounds; d.escapeDC = 10 + num(a.rank); } }
  log(`🌱 ${c ? c.name + "'s " : ''}${a.name.replace(/ \((Spell|Scroll)\)$/, '')}: roots grab ${t.name}: Held for ${a.debuffRounds} rounds (escape uses the Spell's Rank ${a.rank}).`);
  state.fx = { ids: [t.id], color: '#22c55e', t: Date.now() }; try { pushVfx(c, t, { type: 'summon', color: '#22c55e' }); } catch (e) {}
  r.damageDone = true; r.damageTotal = 0; return true;
})(rollCrawlerDamage);

// ---- 🧥 Cloak of the Freeman ----
applyFx = (orig => function (t, list, src, who) {
  const rest = [];
  for (const f of list || []) {
    if (f && f.k === 'note' && /misty step/i.test(f.text || '') && t && t.kind === 'crawler') {
      const r = rollExpr(f.dice || '2d6'), v = r ? r.total : 0;
      t.freeman = { v, src, detail: r ? r.detail : '' };
      state.mstep = { id: uid(), cid: t.id, src };
      log(`🧥 ${t.name} uses ${src}: Misty Step, and ${f.dice || '2d6'} = ${v} (${r ? r.detail : ''}) is added to their next roll.`);
      deckNote(t, `🧥 Misty Step: pick a party member to appear next to. +${v} goes on your next roll.`);
    } else rest.push(f);
  }
  return rest.length ? orig.call(this, t, rest, src, who) : undefined;
})(applyFx);
function msResolve(id, whoId) {
  const p = state.mstep; if (!p || p.id !== id) return 'Already done.';
  const t = tok(p.cid), w = tok(whoId); delete state.mstep; if (!t) return '';
  if (!w || w.kind !== 'crawler' || w === t) { log(`🧥 ${t.name} stays put.`); return ''; }
  const from = { x: t.x, y: t.y, size: t.size || 1 }; t.x = w.x; t.y = w.y; try { nudgeFree(t); } catch (e) {}
  try { pushVfx(from, t, { type: 'teleport', color: '#c4b5fd' }); } catch (e) {}
  log(`🧥 ${t.name} Misty Steps to ${w.name}.`); return '';
}
function msBarDraw() {
  const p = state.mstep, mine = p && (!IS_PLAYER || (IS_DECK && p.cid === deckClaim())); let el = document.getElementById('msBar');
  if (!mine) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'msBar'; el.className = 'expBarLike'; document.body.appendChild(el); }
  const t = tok(p.cid), crew = state.tokens.filter(o => o.kind === 'crawler' && o !== t && !o.dead && inScene(o));
  const h = `<b>🧥 Misty Step${IS_PLAYER ? '' : ' · ' + esc(t ? t.name : '')}</b><span>appear next to</span>${crew.map(o => `<button class="sm pri" data-msto="${o.id}">${esc(o.name)}</button>`).join('')}<button class="sm" data-msto="">Stay put</button>`;
  if (el.__h !== h) { el.innerHTML = h; el.__h = h; }
}
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('[data-msto]'); if (!b) return; ev.stopImmediatePropagation(); ev.preventDefault();
  const p = state.mstep; if (!p) return;
  if (IS_DECK) return dkSend('deckMisty', { id: p.id, to: b.dataset.msto });
  mutate(() => { msResolve(p.id, b.dataset.msto); });
}, true);
handleRequest = (orig => function (m) {
  if (m && m.kind === 'deckMisty') { const t = deckClaimOK(m), p = state.mstep; if (!t || !p || p.cid !== t.id) return; mutate(() => { msResolve(m.id, m.to); }); return; }
  return orig.apply(this, arguments);
})(handleRequest);
renderBoard = (orig => function () { const r = orig.apply(this, arguments); try { msBarDraw(); } catch (e) {} return r; })(renderBoard);
if (IS_DECK) renderDeck = (orig => function () { const r = orig.apply(this, arguments); try { msBarDraw(); } catch (e) {} return r; })(renderDeck);
// the +2d6 lands on the crawler's next roll
startRoll = (orig => function (opts) {
  const t = opts && tok(opts.crawlerId), fm = t && t.freeman;
  if (!fm) return orig.apply(this, arguments);
  const why = orig.call(this, { ...opts, mod: num(opts.mod) + fm.v, modText: [opts.modText, `Freeman +${fm.v}`].filter(Boolean).join(' · ') });
  if (!why) { delete t.freeman; if (state.roll && state.roll.parts) state.roll.parts.push({ label: 'Freeman', v: fm.v }); log(`🧥 ${t.name}'s Freeman bonus: +${fm.v} on this roll.`); }
  return why;
})(startRoll);

// ---- 🧤 Gloves of the Bomb Tech ----
const bombTech = t => !!(t && t.kind === 'crawler' && equippedItems(t).some(i => /half damage from (his|her|their) own explosives/i.test(i.notes || '')));
let expSrcNow = null;
expBoom = (orig => function (src) { expSrcNow = src; try { return orig.apply(this, arguments); } finally { expSrcNow = null; } })(expBoom);
areaHoldStart = (orig => function (h) { if (h && h.srcId) { const s = tok(h.srcId); if (bombTech(s)) h.hits.forEach(x => { if (x.id === s.id) { x.amt = Math.floor(x.amt / 2); x.bombTech = 1; } }); } return orig.apply(this, arguments); })(areaHoldStart);
applyDamage = (orig => function (t, amt, opts) {
  if (expSrcNow && t && t === expSrcNow && bombTech(t) && opts && opts.aoe) { const half = Math.floor(num(amt) / 2); const out = orig.call(this, t, half, opts); return `${out} (Bomb Tech gloves: half of ${amt})`; }
  return orig.apply(this, arguments);
})(applyDamage);
document.head.insertAdjacentHTML('beforeend', `<style>
  .expBarLike { position: fixed; left: 50%; bottom: 14px; transform: translateX(-50%); z-index: 90; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; max-width: 94vw;
    padding: 8px 12px; border-radius: 12px; background: rgba(12,16,26,.96); border: 1px solid rgba(129,140,248,.75); color: #c7d2fe; font-size: 13px; box-shadow: 0 6px 22px rgba(0,0,0,.55) }
  .expBarLike span { color: #cbd5e1; font-size: 12px } .expBarLike span.bad { color: #fca5a5 }
</style>`);
// an attack-Spell scroll is cast from the attack bar, not "used" from the bag (that used to burn it with a 'resolve its effect' note)
const scrollIsAttack = (t, it) => { const sc = scrollSpellOf(it); return !!(sc && (spellAttackOf(t, sc.spell, sc.rank) || debuffSpellAttack(t, sc.spell, sc.rank))); };
invOp = (orig => function (t, op, a = {}) { const it = op === 'use' && a.itemId ? itemOf(t, a.itemId) : null;
  if (it && scrollIsAttack(t, it)) { const msg = `📜 ${it.name}: cast it from your attacks (it's on your attack bar), so you can pick a target.`; toast(msg); deckNote(t, msg); return false; }
  return orig.apply(this, arguments); })(invOp);
useHotbar = (orig => function (t, i) { const h = t && t.hotbar && t.hotbar[i], it = h && h.type === 'item' ? itemOf(t, h.ref) : null;
  if (it && scrollIsAttack(t, it)) { const msg = `📜 ${it.name}: cast it from your attacks so you can pick a target.`; toast(msg); deckNote(t, msg); return false; }
  return orig.apply(this, arguments); })(useHotbar);

/* ---------- v.0310 (GM request): the Torch orb can be sent away and docked again ----------
   The light sits on the caster by default. From Rank 5 the 💡 Orb hotkey (deck) or the orb button (GM crawler panel)
   unlocks it: tap a square within reach (R5: 20 ft, R10: 60 ft, R15: 100 ft of the caster) and the orb floats there and
   lights from there; tap the hotkey again to move it, or 🔒 Dock to bring it back onto the caster. If the caster walks out
   of reach it comes back on its own. Moving it is free (a thought). The orb shows on the map as a small glow. */
const orbReachFt = r => r >= 15 ? 100 : r >= 10 ? 60 : r >= 5 ? 20 : 0;
const torchBuff = t => t && (t.buffs || []).find(b => b.torch);
const torchRank = t => { const s = effectiveSpells(t).find(x => low(x.name) === 'torch'); return s ? num(s.rank) : 0; };
const orbFt = (t, x, y) => Math.max(Math.abs(x - (t.x + (t.size || 1) / 2)), Math.abs(y - (t.y + (t.size || 1) / 2))) * 5;
carriedLights = (orig => function () {
  const out = orig.apply(this, arguments);
  for (const L of out) { const t = tok(String(L.id).replace(/^carry_/, '')), b = torchBuff(t); if (b && b.orb) { L.x = b.orb.x; L.y = b.orb.y; } if (b) L.color = '#fde68a'; }
  return out;
})(carriedLights);
function orbSet(t, x, y) {
  const b = torchBuff(t); if (!b) return `${t ? t.name : 'They'} has no Torch lit.`;
  if (x == null) { if (b.orb) { delete b.orb; log(`💡 ${t.name}'s Torch orb floats back to them.`); } return ''; }
  const reach = orbReachFt(torchRank(t)); if (!reach) return 'Torch Rank 5 lets you move the orb.';
  const cx = x + .5, cy = y + .5; if (orbFt(t, cx, cy) > reach) return `The orb only goes ${reach} ft from ${t.name}.`;
  b.orb = { x: cx, y: cy }; log(`💡 ${t.name} sends the Torch orb ${Math.round(orbFt(t, cx, cy))} ft away.`); return '';
}
tidy = (orig => function () {
  const r = orig.apply(this, arguments); if (IS_PLAYER) return r;
  for (const t of state.tokens) { const b = t.kind === 'crawler' && torchBuff(t); if (b && b.orb && orbFt(t, b.orb.x, b.orb.y) > orbReachFt(torchRank(t)) + 2.5) { delete b.orb; log(`💡 ${t.name} walks out of reach: the Torch orb comes back to them.`); } }
  return r;
})(tidy);
let orbAim = null; // { cid } on this screen
function orbBarDraw() {
  let el = document.getElementById('orbBar'); const t = orbAim && tok(orbAim.cid), b = torchBuff(t);
  if (!t || !b) { orbAim = null; if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'orbBar'; el.className = 'expBarLike'; el.style.borderColor = 'rgba(253,230,138,.8)'; document.body.appendChild(el); }
  const h = `<b>💡 Torch orb${IS_PLAYER ? '' : ' · ' + esc(t.name)}</b><span>tap a square within ${orbReachFt(torchRank(t))} ft</span>${b.orb ? '<button class="sm pri" data-orbdock="1">🔒 Dock on ' + esc(t.name) + '</button>' : ''}<button class="sm" data-orbx="1">Cancel</button>`;
  if (el.__h !== h) { el.innerHTML = h; el.__h = h; }
}
function orbSend(t, x, y) { if (IS_DECK) return dkSend('deckOrb', x == null ? { dock: 1 } : { x, y }); let why = ''; mutate(() => { why = orbSet(t, x, y); if (why) return false; }); if (why) toast(why); }
document.addEventListener('pointerdown', ev => {
  if (!orbAim || ev.target.closest('#orbBar') || ev.button === 2) return;
  const cell = typeof expBoardCell === 'function' ? expBoardCell(ev) : null; if (!cell) return;
  ev.stopImmediatePropagation(); ev.preventDefault(); const t = tok(orbAim.cid); orbAim = null; orbBarDraw(); if (t) orbSend(t, cell.x, cell.y);
}, true);
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('[data-orb], [data-orbdock], [data-orbx]'); if (!b || b.disabled) return; ev.stopImmediatePropagation(); ev.preventDefault();
  if (b.dataset.orbx) { orbAim = null; return orbBarDraw(); }
  if (b.dataset.orbdock) { const t = orbAim && tok(orbAim.cid); orbAim = null; orbBarDraw(); if (t) orbSend(t, null); return; }
  orbAim = { cid: b.dataset.cid || deckClaim() }; orbBarDraw();
}, true);
handleRequest = (orig => function (m) {
  if (m && m.kind === 'deckOrb') { const t = deckClaimOK(m); if (!t) return; let why = ''; mutate(() => { why = m.dock ? orbSet(t, null) : orbSet(t, Math.round(num(m.x)), Math.round(num(m.y))); if (why) return false; }); if (why) { deckNote(t, why); commit(); } return; }
  return orig.apply(this, arguments);
})(handleRequest);
document.addEventListener('keydown', ev => { if (orbAim && ev.key === 'Escape') { orbAim = null; orbBarDraw(); } }, true);
renderBoard = (orig => function () {
  const r = orig.apply(this, arguments);
  try { orbBarDraw(); const svg = document.getElementById('overlay'), m = state.map, c = m.cell; if (!svg) return r; let h = '';
    for (const t of state.tokens) { const b = t.kind === 'crawler' && inScene(t) && torchBuff(t); if (!b || !b.orb) continue;
      const x = m.offX + b.orb.x * c, y = m.offY + b.orb.y * c;
      h += `<circle cx="${x}" cy="${y}" r="${c * .6}" fill="#fde68a" fill-opacity=".35"/><circle cx="${x}" cy="${y}" r="${c * .24}" fill="#fffbeb" stroke="#facc15" stroke-width="3"><title>${esc(t.name)}'s Torch orb</title></circle>`; }
    if (orbAim) { const t = tok(orbAim.cid); if (t) { const R = Math.floor(orbReachFt(torchRank(t)) / 5), sz = t.size || 1;
      h += `<rect x="${m.offX + (t.x - R) * c}" y="${m.offY + (t.y - R) * c}" width="${(2 * R + sz) * c}" height="${(2 * R + sz) * c}" fill="#fde68a" fill-opacity=".06" stroke="#fde68a" stroke-width="2" stroke-dasharray="4 7" stroke-opacity=".8"/>`; } }
    if (h) svg.insertAdjacentHTML('beforeend', h); } catch (e) {}
  return r;
})(renderBoard);
if (IS_DECK) renderDeck = (orig => function () { const r = orig.apply(this, arguments); try { orbBarDraw(); } catch (e) {} return r; })(renderDeck);
spellActionRowsHTML = (orig => function (t) {
  const h = orig.apply(this, arguments), b = torchBuff(t); if (IS_PLAYER || (sUI.atkTab || 'hot') !== 'hot' || !b) return h;
  const reach = orbReachFt(torchRank(t));
  return `<div class="rxBox"><div class="rxH"><b>💡 Torch orb · ${b.orb ? 'moved away' : 'on ' + esc(t.name)}</b><span class="muted small">${reach ? `reach ${reach} ft` : 'Rank 5 lets it move'}</span><span class="grow"></span>
    ${reach ? `<button class="sm" data-orb="1" data-cid="${t.id}">${b.orb ? 'Move / Dock' : 'Unlock & move'}</button>` : ''}</div></div>` + h;
})(spellActionRowsHTML);

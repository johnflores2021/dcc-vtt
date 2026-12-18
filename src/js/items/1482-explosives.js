/* ---------- v.0297 (GM request): explosives you can actually throw ----------
   An explosive is four values, kept on the item as item.explosive (crafting builds them the same way, p. 226):
     dice + die (rolled once) · blast (ft: full damage there, the landing square always counts) · splash (ft past the blast:
     half damage) · type. Old items (and anything with "2d6 Bludgeoning, 5ft Blast radius +5ft Splash" in its notes) are read
     into those values, so Frank's and Donny's Dynamite work as they are.
   💣 Throw (Throwing, p. 200), at a spot ("horseshoes and hand grenades"):
     1. Pick the explosive (deck Combat tab or the GM's crawler panel), then tap a square within Str × 10 ft (× 20 at Throwing
        R15) that you can see. The board shows the blast (solid) and splash (dashed) and who'd be caught; tap 💣 Throw here.
     2. Handling check, rolled for you: Explosives Handling (Goblin Explosives for Goblin devices), Int, Unopposed DC 10 + 2×F,
        untrained = Disadvantage. Goblin devices Critical Fail on a natural 1–4 (R5: 1–3, R10: 1–2, R15: 1). Only a failure is
        called out: a Fail is a dud (the fuse fizzles, the stick is gone), a Critical Fail goes off in your hand.
     3. The throw: an Unopposed Throwing check (Str), DC 10 + 2×F, untrained = Disadvantage, on the usual roll card.
        Success: it lands where you aimed. Fail: it scatters 1d8 directions (1 = north, then clockwise) by as many feet as
        the check missed, stopping at walls.
     4. Boom: the dice are rolled once. Everyone in the area who isn't behind a wall from the blast takes it: full on the spot
        and in the blast, half in the splash. Crawlers caught in it may spend an Action to Evade against the
        throw's total (v.0298, 1484): a success halves what they take. Mobs take it as they take area Spells. It's 🔊 loud (house rule: noise).
   In a fight it's an Attack Action in Step 4: 1 Action from the Hotlist, 2 if it has to be Retrieved first.
   v.0298: Throwing R10 picks the bounce direction from a compass instead of the d8. Crawlers caught in the blast don't
   roll Evade on their own any more: they choose to spend an Action on it (see 1484).
   Using an explosive from the Hotlist or the bag no longer uses it up for nothing: it starts the throw instead.
   Looting or trading explosives never rolls anything. */
const EXP_NAME_RX = /dynamite|grenade|\bbomb\b|explosive(?! material)|\btnt\b|molotov/i;
function explosiveOf(it) {
  if (!it || it.lootBox || it.ammo) return null;
  if (it.explosive && num(it.explosive.dice) > 0) return it.explosive;
  const text = `${it.name || ''} ${it.notes || ''}`.replace(/\s+/g, ' ');
  if (!EXP_NAME_RX.test(text) && !/\bblast\b|\bsplash\b/i.test(text)) return null;
  const d = /(\d+)\s*d\s*(\d+)\s+([A-Za-z]+)/.exec(text); if (!d) return null;
  const b = /(\d+)\s*ft\s*blast/i.exec(text), s = /(\d+)\s*ft\s*splash/i.exec(text);
  return { dice: +d[1], die: +d[2], type: d[3][0].toUpperCase() + d[3].slice(1).toLowerCase(), blast: b ? +b[1] : 0, splash: s ? +s[1] : 0, goblin: /goblin/i.test(it.name || '') };
}
normItem = (orig => function (i) { const o = orig.apply(this, arguments); try { const e = explosiveOf(o); if (e && !o.explosive) o.explosive = { ...e }; } catch (x) {} return o; })(normItem);
const expDesc = e => `${e.dice}d${e.die} ${e.type} · full ${e.blast ? `within ${e.blast} ft` : 'on the spot'}${e.splash ? ` · half ${e.splash} ft further` : ''}`;
const expSkill = e => e && e.goblin ? 'Goblin Explosives' : 'Explosives Handling';
const expRange = t => num(st(t, 'str'), 1) * 10 * (rankOf(t, 'Throwing') >= 15 ? 2 : 1);
const expItems = t => (t && t.inventory || []).filter(i => explosiveOf(i) && num(i.qty, 1) > 0);
const expDC = () => 10 + 2 * F();
const expOnHot = (t, it) => (t.hotbar || []).some(h => h && h.type === 'item' && h.ref === it.id) || (typeof packHas === 'function' && packHas(t, it.id, 'belt')); // v.0314: the Bomb Belt counts like the Hotlist
function expCells(at, e) { // { 'x,y': 'full'|'half' } for the area around the landing square
  const { cols, rows } = gridDims(), rb = Math.floor(num(e.blast) / 5), rs = rb + Math.floor(num(e.splash) / 5), out = {};
  for (let dy = -rs; dy <= rs; dy++) for (let dx = -rs; dx <= rs; dx++) {
    const x = at.x + dx, y = at.y + dy, d = Math.max(Math.abs(dx), Math.abs(dy)); if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
    if (d && !losOK({ x: at.x, y: at.y, size: 1 }, { x, y, size: 1 })) continue;
    out[CK(x, y)] = d <= rb ? 'full' : 'half';
  }
  return out;
}
function expCaught(at, e) { // who'd be hit and how hard
  const cells = expCells(at, e), out = [];
  for (const o of state.tokens) {
    if (o.dead || !inScene(o) || o.x == null || (o.kind !== 'mob' && o.kind !== 'crawler')) continue;
    const z = tokenCells(o).map(k => cells[k]).filter(Boolean); if (!z.length) continue;
    out.push({ o, zone: z.includes('full') ? 'full' : 'half' });
  }
  return out;
}
function expThrowWhy(t, it, x, y) {
  if (!t || t.kind !== 'crawler') return 'Pick a crawler.';
  if (t.dead || t.dying != null) return `${t.name} can't throw anything right now.`;
  if (!it || !explosiveOf(it)) return 'That explosive is gone.';
  const c = state.combat;
  if (c.active && !c.quiet && c.round > 0) {
    if (c.step !== 3) return 'Throwing is an Attack: do it in Step 4 (Act).';
    const need = expOnHot(t, it) ? 1 : 2; if (num(t.actions) < need) return `${t.name} needs ${need} Action${need > 1 ? 's' : ''}${need > 1 ? ' (Retrieve + throw)' : ''}.`;
    const blk = debuffBlock(t, 'attack'); if (blk) return blk;
  }
  if (x == null) return '';
  const spot = { x, y, size: 1 };
  if (distFt(t, spot) > expRange(t)) return `Too far: ${t.name} can throw ${expRange(t)} ft (Str × 10).`;
  if (!losOK(t, spot)) return `${t.name} can't see that spot.`;
  return '';
}
function expThrow(t, itemId, x, y) { // GM side: spends, handles, and opens the throw roll
  const it = itemOf(t, itemId), why = expThrowWhy(t, it, x, y); if (why) return why;
  if (state.roll && !state.roll.revealed) return 'Finish the open roll first.';
  const e = { ...explosiveOf(it) }, c = state.combat;
  if (c.active && !c.quiet && c.round > 0) t.actions = num(t.actions) - (expOnHot(t, it) ? 1 : 2);
  const name = it.name; it.qty = num(it.qty, 1) - 1; if (it.qty <= 0) removeFromBag(t, it.id);
  // handling: only a failure is called out
  const sk = expSkill(e), rk = rankOf(t, sk), mod = rk + statMod(st(t, 'int')), dc = expDC();
  const h = throwD20(stunMode(t, rk ? 'normal' : 'dis')), tot = h.kept + mod;
  const critAt = e.goblin ? (rk >= 15 ? 1 : rk >= 10 ? 2 : rk >= 5 ? 3 : 4) : 1, crit = h.kept <= critAt, ok = !crit && (h.kept === 20 || tot >= dc);
  if (rk) markSkill(t, sk);
  log(`🧨 ${t.name} lights ${name}: ${sk} ${tot} vs ${dc}${rk ? '' : ' (untrained, Disadvantage)'} → ${crit ? 'Critical Fail' : ok ? 'handled' : 'Fail'}.`);
  if (crit) { celebrate('💥 IT WENT OFF IN THEIR HAND', [`${t.name}'s ${name}`, sk + (rk ? ` R${rk}` : ' (untrained)')], '#ef4444'); deckNote(t, `💥 Your ${name} went off in your hand!`);
    expBoom(t, { x: Math.round(t.x), y: Math.round(t.y) }, e, dc, name); return ''; }
  if (!ok) { celebrate('💨 DUD', [`${t.name}'s ${name} fizzles out`], '#94a3b8'); deckNote(t, `💨 Dud: the fuse on your ${name} fizzled out.`); log(`💨 The fuse fizzles: ${name} is a dud.`); return ''; }
  const trk = rankOf(t, 'Throwing');
  return startRoll({ crawlerId: t.id, label: `Throwing (${name})`, kind: 'check', dc, mod: trk + statMod(st(t, 'str')),
    modText: `STR +${statMod(st(t, 'str'))} · Throwing ${trk ? 'R' + trk : '(untrained)'} · aimed at a spot`, modes: trk ? ['normal'] : ['dis'],
    ctx: { explosive: { e, x, y, name } } });
}
const EXP_DIRS = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]], EXP_DIR_NAMES = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
revealRoll = (orig => function () {
  const r = state.roll, res = orig.apply(this, arguments);
  try {
    const x = r && r.ctx && r.ctx.explosive; if (res === false || !x || !r.revealed || x.done) return res; x.done = 1;
    const t = tok(r.crawlerId); if (!t) return res;
    let at = { x: x.x, y: x.y }, note = 'right on target';
    if (!SUCCESS_TIERS.includes(r.tier) && rankOf(t, 'Throwing') >= 10 && Math.round(Math.max(0, num(r.dc) - num(r.total)) / 5) > 0) { // v.0298: Throwing R10 picks the bounce
      const miss = Math.max(0, num(r.dc) - num(r.total));
      state.expScatter = { id: uid(), cid: t.id, x: x.x, y: x.y, n: Math.round(miss / 5), miss, e: x.e, dc: Math.max(10, num(r.total)), name: x.name };
      log(`🎯 ${t.name}'s ${x.name} misses by ${miss} ft: Throwing R${rankOf(t, 'Throwing')} lets ${t.name} pick which way it bounces.`);
      deckNote(t, `🎯 Missed by ${miss} ft: pick which way your ${x.name} bounces.`); return res;
    }
    if (!SUCCESS_TIERS.includes(r.tier)) {
      const miss = Math.max(0, num(r.dc) - num(r.total)), n = Math.round(miss / 5), di = Math.floor(Math.random() * 8), [dx, dy] = EXP_DIRS[di], { cols, rows } = gridDims();
      for (let i = 0; i < n; i++) { const nx = at.x + dx, ny = at.y + dy; if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || anyCross(moveWalls(), at.x + .5, at.y + .5, nx + .5, ny + .5)) break; at = { x: nx, y: ny }; }
      note = n ? `missed by ${miss}: it bounces ${EXP_DIR_NAMES[di]} (d8: ${di + 1}) and lands ${Math.max(Math.abs(at.x - x.x), Math.abs(at.y - x.y)) * 5} ft off` : 'a near miss, but it lands on the spot';
    }
    log(`🧨 ${t.name}'s ${x.name}: ${note}.`);
    expBoom(t, at, x.e, Math.max(10, num(r.total)), x.name, { x: x.x, y: x.y });
  } catch (e) { console.warn('explosive', e); }
  return res;
})(revealRoll);
function crawlerEvadeVs(t, dc) {
  const woozy = (t.debuffs || []).some(x => x.name === 'Woozy'), fx = debuffEffects(t);
  const mod = (woozy ? 0 : statMod(st(t, 'dex'))) + gearMod(t, 'evade') + num(fx.pen), roll = throwD20(stunMode(t, fx.dis ? 'dis' : 'normal'));
  const total = roll.kept + mod, tier = tierOf(roll.kept, total, dc); return { ok: SUCCESS_TIERS.includes(tier), total, tier, nat: roll.kept };
}
function expBoom(src, at, e, dc, name, aim) { // aim: where it was thrown (it bounced to `at`); used by the animation (1485)
  const r = rollExpr(`${num(e.dice, 1)}d${num(e.die, 6)}`); if (!r) return;
  const caught = expCaught(at, e), lines = [];
  log(`💥 ${name} explodes: ${e.dice}d${e.die} = ${r.total} ${e.type} (${r.detail}) · ${expDesc(e)}.`);
  const held = [];
  for (const { o, zone } of caught) {
    const amt = zone === 'full' ? r.total : Math.floor(r.total / 2);
    if (areaCanDodge(o)) { held.push({ id: o.id, amt, zone: zone === 'half' ? 'half' : 'full' }); lines.push(`${o.name}: ${amt} coming · Evade?`); continue; } // v.0298: they choose
    if (amt) log(applyDamage(o, amt, { type: e.type, aoe: true }) + (zone === 'half' ? ' (Splash: half)' : ''));
    else log(`${o.name} takes no damage.`);
    lines.push(`${o.name}: ${amt}${zone === 'half' ? ' (splash)' : ''}`);
  }
  try { // v.0431 (GM request): closed doors in the blast take the damage too, through only half their DR (1422 doorDamage)
    const cells = expCells(at, e);
    for (const w of (state.walls || []).filter(w => w[4] === 'door')) { const z = doorCells(w).map(k => cells[k]).filter(Boolean); if (!z.length) continue;
      const d = doorDamage(w, z.includes('full') ? r.total : Math.floor(r.total / 2), { explosive: true, by: src, what: name });
      if (d && d.ok) { try { doorSmash(w, src); } catch (x) {} log(`🚪💥 The blast blows the door in!`); } else if (d && d.dealt) log(`🚪 The blast leaves the door ${d.looks.toLowerCase()}.`); } } catch (x) { console.warn('door blast', x); }
  if (held.length) areaHoldStart({ label: `${src.name}'s ${name}`, srcId: src.id, dc, type: e.type, hits: held });
  try { pushVfx(src, { x: at.x, y: at.y, size: 1 }, { type: 'burst', color: '#f97316' }); } catch (x) {}
  state.boom = { id: uid(), t: Date.now(), x: at.x, y: at.y, e: { blast: e.blast, splash: e.splash } };
  state.fx = { ids: caught.map(c => c.o.id), color: '#f97316', t: Date.now() };
  celebrate('💥 BOOM!', [`${name} · ${r.total} ${e.type}`, ...(lines.length ? lines.slice(0, 4) : ['Nobody caught in it'])], '#f97316');
  try { makeNoise('loud', { x: at.x, y: at.y }, src, `${src.name}'s ${name} going off`); } catch (x) {}
}

// ===== aiming: pick the spot on the board (GM screen and player deck) =====
let expAim = null; // { cid, itemId, x, y }
function expBoardCell(ev) {
  const tk = document.getElementById('tokens'), host = tk && tk.parentNode; if (!host) return null;
  const r = host.getBoundingClientRect(); if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) return null;
  const m = state.map, px = (ev.clientX - r.left) / r.width * boardW(), py = (ev.clientY - r.top) / r.height * boardH();
  return { x: Math.floor((px - m.offX) / m.cell), y: Math.floor((py - m.offY) / m.cell) };
}
function expAimStop() { expAim = null; const b = document.getElementById('expBar'); if (b) b.remove(); try { renderBoard(); } catch (e) {} }
function expAimStart(cid, itemId) {
  const t = tok(cid), it = t && itemOf(t, itemId), why = expThrowWhy(t, it); if (why) { toast(why); return; }
  expAim = { cid, itemId }; if (IS_DECK && typeof dkWide === 'function' && !dkWide()) { dkMapView = true; try { dkLayout(); } catch (e) {} }
  expBarDraw(); renderBoard();
}
function expBarDraw() {
  if (!expAim) return; const t = tok(expAim.cid), it = t && itemOf(t, expAim.itemId); if (!t || !it) return expAimStop();
  let el = document.getElementById('expBar'); if (!el) { el = document.createElement('div'); el.id = 'expBar'; document.body.appendChild(el); }
  const e = explosiveOf(it), has = expAim.x != null, why = has ? expThrowWhy(t, it, expAim.x, expAim.y) : '';
  const caught = has && !why ? expCaught({ x: expAim.x, y: expAim.y }, e) : [], mobs = caught.filter(c => c.o.kind === 'mob').length, crew = caught.filter(c => c.o.kind === 'crawler');
  const who = has && !why ? (caught.length ? `catches ${[mobs ? `${mobs} Mob${mobs > 1 ? 's' : ''}` : '', crew.length ? `${crew.map(c => c.o.id === t.id ? 'you' : c.o.name).join(', ')}` : ''].filter(Boolean).join(' and ')}` : 'nobody in the blast') : '';
  el.innerHTML = `<b>💣 ${esc(it.name)}</b><span>${esc(expDesc(e))} · range ${expRange(t)} ft</span>
    <span class="${why ? 'bad' : crew.length ? 'warn' : ''}">${has ? esc(why || who) : 'Tap a spot on the map'}</span>
    <button class="sm pri" data-expgo="1" ${has && !why ? '' : 'disabled'}>💣 Throw here</button><button class="sm" data-expx="1">Cancel</button>`;
}
document.addEventListener('pointerdown', ev => {
  if (!expAim || ev.target.closest('#expBar')) return;
  if (ev.button === 2) { expAimStop(); ev.preventDefault(); return; }
  const cell = expBoardCell(ev); if (!cell) return;
  ev.stopImmediatePropagation(); ev.preventDefault();
  expAim.x = cell.x; expAim.y = cell.y; expBarDraw(); renderBoard();
}, true);
document.addEventListener('keydown', ev => { if (expAim && ev.key === 'Escape') { expAimStop(); ev.stopImmediatePropagation(); } }, true);
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('[data-exthrow], [data-expgo], [data-expx]'); if (!b || b.disabled) return;
  ev.stopImmediatePropagation(); ev.preventDefault();
  if (b.dataset.expx) return expAimStop();
  if (b.dataset.exthrow) return expAimStart(b.dataset.cid || deckClaim(), b.dataset.exthrow);
  const a = expAim; if (!a || a.x == null) return;
  expAimStop();
  if (IS_DECK) { dkSend('deckThrow', { itemId: a.itemId, x: a.x, y: a.y }); return; }
  let why = ''; mutate(() => { why = expThrow(tok(a.cid), a.itemId, a.x, a.y); if (why) return false; }); if (why) toast(why);
}, true);
handleRequest = (orig => function (m) {
  if (m && m.kind === 'deckThrow') { const t = deckClaimOK(m); if (!t) return; let why = ''; mutate(() => { why = expThrow(t, m.itemId, Math.round(num(m.x)), Math.round(num(m.y))); if (why) return false; }); if (why) { deckNote(t, why); commit(); } return; }
  return orig(m);
})(handleRequest);
// using an explosive the old ways starts the throw instead of wasting it
useHotbar = (orig => function (t, i) {
  const h = t && t.hotbar && t.hotbar[i], it = h && h.type === 'item' ? itemOf(t, h.ref) : null;
  if (it && explosiveOf(it)) { if (!IS_PLAYER) setTimeout(() => expAimStart(t.id, it.id), 0); else deckNote(t, `💣 Throw ${it.name} from the Explosives buttons on your Combat tab.`); return false; }
  return orig.apply(this, arguments);
})(useHotbar);
invOp = (orig => function (t, op, a = {}) {
  const it = op === 'use' && a.itemId ? itemOf(t, a.itemId) : null;
  if (it && explosiveOf(it)) { const msg = `💣 ${it.name}: throw it with 💣 Explosives on the Combat tab.`; toast(msg); deckNote(t, msg); return false; }
  return orig.apply(this, arguments);
})(invOp);

// ===== the buttons: deck Combat tab and the GM's crawler panel =====
function expButtonsHTML(t, gm) {
  const list = expItems(t); if (!list.length || t.dead) return '';
  const tr = rankOf(t, 'Throwing'), why = expThrowWhy(t, list[0]);
  return `<div class="rxBox expBox"><div class="rxH"><b>💣 Explosives</b><span class="muted small">Throw at a spot · Throwing ${tr ? 'R' + tr : '(untrained)'} · ${expRange(t)} ft${state.combat.active && !state.combat.quiet ? ' · 1 Action (2 if not on the Hotlist or Bomb Belt)' : ''}</span></div>
    <div class="row">${list.map(i => { const e = explosiveOf(i), sk = expSkill(e), r = rankOf(t, sk);
      return `<button class="sm" data-exthrow="${i.id}" ${gm ? `data-cid="${t.id}"` : ''} ${why && !/^Too far|see that spot/.test(why) ? 'disabled' : ''} title="${esc(`${expDesc(e)}. Handling: ${sk}${r ? ' R' + r : ' (untrained: Disadvantage)'}`)}">💣 ${esc(i.name)}${num(i.qty, 1) > 1 ? ` ×${num(i.qty, 1)}` : ''}</button>`; }).join('')}</div>
    ${why && !/^Too far|see that spot/.test(why) ? `<div class="muted small">${esc(why)}</div>` : ''}</div>`;
}
deckHTML = (orig => function () {
  const h = orig.apply(this, arguments), t = tok(deckClaim()); if (!t || deckTab !== 'combat') return h;
  return h; // v.0302: on the deck it's a hotkey in the action bar now (1490)
})(deckHTML);
spellActionRowsHTML = (orig => function (t) { const h = orig.apply(this, arguments); return (sUI.atkTab || 'hot') === 'hot' && !IS_PLAYER ? expButtonsHTML(t, true) + h : h; })(spellActionRowsHTML);

// ===== drawing: the aim preview (range, blast, splash) and the blast after it goes off =====
function expAreaSVG(at, e, solid, fade) {
  const m = state.map, c = m.cell, rb = Math.floor(num(e.blast) / 5), rs = rb + Math.floor(num(e.splash) / 5);
  const box = (r, fill, stroke, dash, op) => { const x = m.offX + (at.x - r) * c, y = m.offY + (at.y - r) * c, w = (2 * r + 1) * c;
    return `<rect x="${x}" y="${y}" width="${w}" height="${w}" rx="${c * .2}" fill="${fill}" fill-opacity="${op}" stroke="${stroke}" stroke-width="2.5" ${dash ? 'stroke-dasharray="8 6"' : ''}/>`; };
  return `<g class="expArea" ${fade ? 'style="animation:expFade 3.2s ease-out forwards"' : ''}>${rs > rb ? box(rs, '#facc15', '#facc15', true, solid ? .16 : .1) : ''}${box(rb, '#f97316', '#f97316', false, solid ? .38 : .22)}</g>`;
}
renderBoard = (orig => function () {
  const r = orig.apply(this, arguments);
  try {
    const svg = document.getElementById('overlay'); if (!svg) return r; let h = '';
    if (expAim) { const t = tok(expAim.cid), it = t && itemOf(t, expAim.itemId), e = it && explosiveOf(it);
      if (t && e) { const m = state.map, c = m.cell, R = Math.floor(expRange(t) / 5), sx = Math.round(t.x), sy = Math.round(t.y), sz = t.size || 1;
        h += `<rect x="${m.offX + (sx - R) * c}" y="${m.offY + (sy - R) * c}" width="${(2 * R + sz) * c}" height="${(2 * R + sz) * c}" fill="none" stroke="#94a3b8" stroke-width="2" stroke-dasharray="4 8" stroke-opacity=".7"/>`;
        if (expAim.x != null) h += expAreaSVG({ x: expAim.x, y: expAim.y }, e, true, false); } }
    const b = state.boom; if (b && Date.now() - b.t < 3200) { h += expAreaSVG(b, b.e, false, true); if (!b._t) { b._t = 1; setTimeout(() => { try { renderBoard(); } catch (e) {} }, 3300); } }
    if (h) svg.insertAdjacentHTML('beforeend', h);
  } catch (e) {}
  return r;
})(renderBoard);
document.head.insertAdjacentHTML('beforeend', `<style>
  #expBar { position: fixed; left: 50%; bottom: 14px; transform: translateX(-50%); z-index: 90; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; max-width: 92vw;
    padding: 8px 12px; border-radius: 12px; background: rgba(12,16,26,.96); border: 1px solid rgba(249,115,22,.7); color: #fde68a; font-size: 13px; box-shadow: 0 6px 22px rgba(0,0,0,.55) }
  #expBar span { color: #cbd5e1; font-size: 12px } #expBar span.bad { color: #fca5a5 } #expBar span.warn { color: #fcd34d }
  @keyframes expFade { 0% { opacity: 1 } 70% { opacity: .8 } 100% { opacity: 0 } }
</style>`);

/* ---------- v.0261 (GM request): 🩸 blood ----------
   When damage lands (at the end of its animation), the target sprays droplets away from whoever hit it, and they splatter on
   the floor: splats and streaks behind the target, more and bigger for bigger hits, a heavy spray on a Critical Hit, and a pool
   under anything that dies. Mobs and crawlers both bleed; what comes out depends on what they are:
     red (people, beasts) · green (insects, aberrations, plants) · black oil (constructs, robots, machines) · grey dust
     (skeletons, undead bones) · nothing (oozes, elementals, spirits). Inspect → 🩸 Blood picks it per token if the guess is off.
   The splatter builds up during a fight and fades away when the fight ends; ↺ Reset to start and loading a board clear it.
   It stops at walls, sits under the tokens and under the fog, and shows on the GM screen, TV and decks.
   ⚙️ Toggles → 🩸 Blood turns it off (it's on unless you switch it off). */
const BLOOD = { red: ['#7f0a0a', '#a3120f'], green: ['#3f6d12', '#6aa12a'], oil: ['#0b0b0d', '#2a2a33'], dust: ['#8d8a80', '#b9b5a8'], none: null };
const BLOOD_KINDS = [['auto', '🩸 Auto'], ['red', 'Red'], ['green', 'Green'], ['oil', 'Black oil'], ['dust', 'Dust'], ['none', 'None']];
function bloodOf(t) {
  if (!t) return 'red'; if (t.blood && BLOOD_KINDS.some(([k]) => k === t.blood) && t.blood !== 'auto') return t.blood;
  const s = `${t.type || ''} ${t.name || ''} ${t.race || ''}`.toLowerCase();
  if (/ooze|slime|jelly|elemental|spirit|ghost|wraith|phantom|specter|spectre|wisp/.test(s)) return 'none';
  if (/skeleton|bone|lich|undead(?!.*zombie)/.test(s)) return 'dust';
  if (/construct|robot|golem|machine|mech|android|automaton|drone|turret/.test(s)) return 'oil';
  if (/insect|bug|beetle|spider|arachnid|ant\b|wasp|bee\b|aberration|plant|vine|fungus|mushroom|centipede|scorpion|roach|cockroach|fly\b|flies|barflie/.test(s)) return 'green';
  return 'red';
}
const bloodOn = () => !state.bloodOff;
// GM: when someone loses Health Bar (or dies), make a spray and its splats
applyDamage = (orig => function (t, amount, opts = {}) {
  const hb0 = t ? num(t.hb) : 0, dead0 = t ? !!t.dead : false, r = orig.apply(this, arguments);
  try { if (!IS_PLAYER && bloodOn() && t && !t.pet && inScene(t) && t.x != null && (num(t.hb) < hb0 || (!dead0 && t.dead))) bleed(t, hb0 - num(t.hb), !dead0 && !!t.dead, opts); } catch (e) { console.warn('blood', e); }
  return r;
})(applyDamage);
function bleedFrom(t) { // who it came from: the attacker on the open roll, else the nearest foe
  const rr = state.roll, a = rr && rr.ctx && rr.ctx.targetId === t.id && tok(rr.crawlerId); if (a) return a;
  const foes = state.tokens.filter(o => o !== t && !o.dead && inScene(o) && o.x != null && (o.kind === 'crawler') !== (t.kind === 'crawler'));
  return foes.sort((a, b) => distFt(a, t) - distFt(b, t))[0] || null;
}
function bleed(t, slots, killed, opts) {
  const kind = bloodOf(t); if (kind === 'none' || !BLOOD[kind]) return;
  const sz = Math.max(1, num(t.size, 1)), cx = num(t.x) + sz / 2, cy = num(t.y) + sz / 2, from = bleedFrom(t);
  const ang = from ? Math.atan2(cy - (num(from.y) + num(from.size, 1) / 2), cx - (num(from.x) + num(from.size, 1) / 2)) : Math.random() * Math.PI * 2;
  const crit = !!(state.roll && state.roll.tier === 'Critical Hit' && state.roll.ctx && state.roll.ctx.targetId === t.id);
  const power = Math.min(8, Math.max(1, slots) + (crit ? 3 : 0) + (killed ? 2 : 0) + (opts && opts.aoe ? 1 : 0));
  const ev = { id: uid(), t: Date.now(), targetId: t.id, x: cx, y: cy, ang, power, kind, crit, killed }, walls = sightWalls(), splats = [];
  const n = 2 + Math.round(power * 1.6);
  for (let i = 0; i < n; i++) {
    const a = ang + (Math.random() - .5) * (crit ? 1.6 : 1.1), d = sz * .5 + .12 + Math.random() * (.7 + power * .3);
    let x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d; if (anyCross(walls, cx, cy, x, y)) continue; // blood doesn't go through walls
    const big = Math.random() < .25 + power * .04;
    splats.push({ id: uid(), ev: ev.id, x, y, r: (big ? .2 : .1) + Math.random() * (.07 + power * .015), rot: a, kind: Math.random() < .35 ? 'streak' : 'splat', c: kind, seed: Math.floor(Math.random() * 1e9) });
  }
  if (killed) splats.push({ id: uid(), ev: ev.id, x: cx + Math.cos(ang) * .15, y: cy + Math.sin(ang) * .15, r: .38 * sz + .08 * power, rot: ang, kind: 'pool', c: kind, seed: Math.floor(Math.random() * 1e9) });
  if (BLEED_DEFER || (state.resolveQ && state.resolveQ.length)) { bleedWait.push({ ev, splats }); return; } // Step 3 plays the Mobs' attacks one by one: wait for this one
  bleedAdd(ev, splats);
}
function bleedAdd(ev, splats) {
  ev.t = Date.now(); (state.bleedq = (state.bleedq || []).filter(e => Date.now() - e.t < 10000).slice(-30)).push(ev);
  state.blood = (state.blood || []).concat(splats).slice(-450); delete state.bloodFade;
}
const bleedWait = []; let BLEED_DEFER = false; // GM: blood from Step 3 attacks that haven't played yet
resolveAll = (orig => function () { BLEED_DEFER = true; try { return orig.apply(this, arguments); } finally { BLEED_DEFER = false; } })(resolveAll);
function bleedRelease(ids, delay) {
  const out = []; for (let i = bleedWait.length - 1; i >= 0; i--) if (!ids || ids.includes(bleedWait[i].ev.targetId)) out.unshift(bleedWait.splice(i, 1)[0]);
  if (!out.length) return; const go = () => { out.forEach(x => bleedAdd(x.ev, x.splats)); commit(); };
  if (delay) setTimeout(go, delay); else go();
}
if (typeof resolveSlotRun === 'function') resolveSlotRun = (orig => function (slot, quiet) {
  const r = orig.apply(this, arguments); try { const ids = [].concat(...(slot.calls || []).map(c => (c.targets || []).map(x => x.id))); if (ids.length) bleedRelease(ids, quiet ? 0 : 650); } catch (e) {} return r;
})(resolveSlotRun);
if (typeof resolveFlush === 'function') resolveFlush = (orig => function () { const r = orig.apply(this, arguments); bleedRelease(null, 0); return r; })(resolveFlush);
tidy = (orig => function () { const r = orig.apply(this, arguments); if (!IS_PLAYER && bleedWait.length && !state.resolveQ) bleedRelease(null, 0); return r; })(tidy);
// the fight ends: the splatter fades away; Reset to start / loading a board / a scenario board clear it
let bloodWasActive = false;
tidy = (orig => function () {
  const r = orig.apply(this, arguments); if (IS_PLAYER) return r;
  const on = !!state.combat.active;
  if (bloodWasActive && !on && (state.blood || []).length && !state.bloodFade) state.bloodFade = Date.now();
  if (state.bloodFade && Date.now() - state.bloodFade > 2600) { state.blood = []; delete state.bloodFade; }
  bloodWasActive = on; return r;
})(tidy);
const bloodClear = () => { state.blood = []; state.bleedq = []; delete state.bloodFade; };
if (typeof startReset === 'function') startReset = (orig => async function () { const n0 = state.log.length, r = await orig.apply(this, arguments); if (state.log.length !== n0) { bloodClear(); commit(); } return r; })(startReset);
if (typeof sbLoad === 'function') sbLoad = (orig => async function () { const r = await orig.apply(this, arguments); bloodClear(); commit(); return r; })(sbLoad);
// ===== drawing (every screen) =====
const bloodPlayed = new Set(), bloodBorn = Date.now();
let bloodSig = '';
function bloodRand(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function bloodLayer() {
  const board = $('#board'); if (!board) return null; let cv = $('#bloodLayer');
  if (!cv) { cv = document.createElement('canvas'); cv.id = 'bloodLayer'; const before = $('#grid') || $('#fog') || $('#tokens'); before.parentNode.insertBefore(cv, before); }
  return cv;
}
function drawSplat(ctx, s, c) {
  const m = state.map, g = m.cell, px = m.offX + s.x * g, py = m.offY + s.y * g, R = s.r * g, rnd = bloodRand(s.seed), col = (BLOOD[s.c] || BLOOD.red);
  ctx.save(); ctx.translate(px, py); ctx.rotate(s.rot || 0);
  if (s.kind === 'pool') {
    ctx.fillStyle = col[0]; ctx.globalAlpha = .82 * c; ctx.beginPath();
    for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI * 2, rr = R * (.82 + rnd() * .3); ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr * 1.25, Math.sin(a) * rr * .9); } ctx.closePath(); ctx.fill();
    ctx.fillStyle = col[1]; ctx.globalAlpha = .35 * c; ctx.beginPath(); ctx.ellipse(-R * .2, -R * .2, R * .45, R * .28, 0, 0, Math.PI * 2); ctx.fill();
  } else if (s.kind === 'streak') {
    ctx.fillStyle = col[0]; ctx.globalAlpha = .85 * c; ctx.beginPath(); ctx.ellipse(0, 0, R * 2.4, R * .55, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(R * (2.6 + i * 1.1 + rnd()), (rnd() - .5) * R * .6, R * (.35 - i * .08), 0, Math.PI * 2); ctx.fill(); }
  } else {
    ctx.fillStyle = col[0]; ctx.globalAlpha = .85 * c; ctx.beginPath();
    for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI * 2, rr = R * (.7 + rnd() * .55); ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill();
    for (let i = 0; i < 4; i++) { const a = rnd() * Math.PI * 2, d = R * (1.2 + rnd() * 1.4); ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d, R * (.12 + rnd() * .18), 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = col[1]; ctx.globalAlpha = .3 * c; ctx.beginPath(); ctx.arc(-R * .2, -R * .25, R * .3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
function renderBlood(force) {
  const cv = bloodLayer(); if (!cv) return;
  const fade = state.bloodFade ? Math.max(0, 1 - (Date.now() - state.bloodFade) / 2400) : 1;
  const list = bloodOn() ? (state.blood || []).filter(s => bloodPlayed.has(s.ev) || !(state.bleedq || []).some(e => e.id === s.ev) || Date.now() - bloodBorn < 1500) : [];
  const sig = JSON.stringify([list.length, list.length ? list[list.length - 1].id : '', fade.toFixed(2), state.map.cell, state.map.offX, state.map.offY, boardW(), boardH()]);
  if (!force && sig === bloodSig) return; bloodSig = sig;
  const W = boardW(), H = boardH(); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const ctx = cv.getContext('2d'); ctx.clearRect(0, 0, W, H); for (const s of list) drawSplat(ctx, s, fade);
  if (state.bloodFade && fade > 0) setTimeout(() => renderBlood(), 120);
}
// the spray: droplets fly from the target to where their splats land, when the hit lands on this screen
const SPRAY = []; let sprayRaf = 0;
function sprayCanvas() {
  let cv = $('#bloodSpray'); if (!cv) { const t = $('#tokens'); if (!t) return null; cv = document.createElement('canvas'); cv.id = 'bloodSpray'; t.parentNode.insertBefore(cv, t.nextSibling); }
  const W = boardW(), H = boardH(); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } return cv;
}
function sprayPlay(ev) {
  bloodPlayed.add(ev.id); const mine = (state.blood || []).filter(s => s.ev === ev.id);
  if (!state.fxOff && bloodOn()) { const now = performance.now();
    for (const s of mine) for (let k = 0; k < (s.kind === 'pool' ? 0 : 2); k++) SPRAY.push({ x0: ev.x, y0: ev.y, x1: s.x + (Math.random() - .5) * .15, y1: s.y + (Math.random() - .5) * .15, r: Math.max(.035, s.r * .45), c: s.c, t0: now + Math.random() * 70, dur: 220 + Math.random() * 180 + Math.hypot(s.x - ev.x, s.y - ev.y) * 120 });
    for (let k = 0; k < 4 + ev.power * 2; k++) { const a = ev.ang + (Math.random() - .5) * 1.8, d = .3 + Math.random() * .6; SPRAY.push({ x0: ev.x, y0: ev.y, x1: ev.x + Math.cos(a) * d, y1: ev.y + Math.sin(a) * d, r: .025 + Math.random() * .03, c: ev.kind, t0: now, dur: 180 + Math.random() * 160, mist: true }); }
    if (!sprayRaf) sprayRaf = requestAnimationFrame(sprayTick); }
  setTimeout(() => renderBlood(), state.fxOff ? 0 : 260);
}
function sprayTick(now) {
  sprayRaf = 0; const cv = sprayCanvas(); if (!cv) return; const ctx = cv.getContext('2d'), m = state.map, g = m.cell; ctx.clearRect(0, 0, cv.width, cv.height);
  for (let i = SPRAY.length - 1; i >= 0; i--) {
    const p = SPRAY[i], k = (now - p.t0) / p.dur; if (k < 0) continue; if (k >= 1) { SPRAY.splice(i, 1); continue; }
    const e = 1 - Math.pow(1 - k, 2.2), x = p.x0 + (p.x1 - p.x0) * e, y = p.y0 + (p.y1 - p.y0) * e, col = (BLOOD[p.c] || BLOOD.red);
    ctx.globalAlpha = p.mist ? .6 * (1 - k) : .95; ctx.fillStyle = col[k < .5 ? 1 : 0];
    ctx.beginPath(); ctx.arc(m.offX + x * g, m.offY + y * g, Math.max(1.2, p.r * g * (1 + (p.mist ? k : 0))), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1; if (SPRAY.length) sprayRaf = requestAnimationFrame(sprayTick); else ctx.clearRect(0, 0, cv.width, cv.height);
}
function bleedSync() { // (bleedSync.waited: hits this screen held back, so they always get their spray)
  for (const ev of state.bleedq || []) {
    if (bloodPlayed.has(ev.id)) continue;
    // v.0270 (bug): a hit still waiting for its dice and animation waits here first, however long that takes. Before, a slow one
    // (Dirt Clod, dramatic dice) passed the 9-second "old news" mark while it waited, so its splatter appeared early with no spray.
    const held = typeof dmgHolding === 'function' && dmgHolding(); if (held && held.before && held.before.id === ev.targetId) { bleedSync.waited.add(ev.id); clearTimeout(bleedSync.t); bleedSync.t = setTimeout(bleedSync, 80); continue; } // wait for the hit to land here
    if (Date.now() - bloodBorn < 1200 || (!bleedSync.waited.has(ev.id) && Date.now() - ev.t > 9000)) { bloodPlayed.add(ev.id); continue; } // old news on a screen that just opened
    if (IS_PLAYER && !state.tokens.some(t => t.id === ev.targetId)) { bloodPlayed.add(ev.id); continue; } // players can't see that one: nothing shows
    sprayPlay(ev);
  }
}
renderBoard = (orig => function () { const r = orig.apply(this, arguments); try { bleedSync(); renderBlood(); } catch (e) { console.warn('blood', e); } return r; })(renderBoard);
// toggle and per-token override
act = (orig => function (name, id, el) {
  if (name === 'bloodToggle') { mutate(() => { state.bloodOff = !state.bloodOff; }); toast(state.bloodOff ? '🩸 Blood off.' : '🩸 Blood on.'); renderBlood(true); return; }
  if (name === 'bloodKind') { const [tid, k] = String(id).split('|'); mutate(() => { const t = tok(tid); if (t) { if (k === 'auto') delete t.blood; else t.blood = k; } }); return; }
  return orig.apply(this, arguments);
})(act);
renderTopbar = (orig => function () {
  const r = orig.apply(this, arguments); if (IS_PLAYER) return r;
  const drop = document.querySelector('#topbar details[data-menu="toggles"] .tb-drop'); if (drop && !drop.querySelector('[data-act="bloodToggle"]')) drop.insertAdjacentHTML('beforeend', tbItem('bloodToggle', '🩸 Blood', '', !state.bloodOff));
  return r;
})(renderTopbar);
renderSide = (orig => function () {
  const r = orig.apply(this, arguments); if (IS_PLAYER || tab !== 'inspect') return r;
  const t = tok(state.sel.attacker), panel = document.getElementById('panel'); if (!t || !panel || panel.querySelector('.bloodPick')) return r;
  const cur = t.blood || 'auto', auto = bloodOf({ ...t, blood: 'auto' });
  panel.insertAdjacentHTML('beforeend', `<div class="sec bloodPick"><h3>🩸 Blood <span class="muted small">(auto: ${esc(auto)})</span></h3><div class="row chips">${BLOOD_KINDS.map(([k, l]) => `<button class="sm ${cur === k ? 'pri' : ''}" data-act="bloodKind" data-id="${t.id}|${k}">${l}</button>`).join('')}</div></div>`);
  return r;
})(renderSide);
document.head.insertAdjacentHTML('beforeend', `<style>
  #bloodLayer, #bloodSpray { position: absolute; left: 0; top: 0; pointer-events: none }
  #bloodSpray { z-index: 5 }
</style>`);

bleedSync.waited = new Set();

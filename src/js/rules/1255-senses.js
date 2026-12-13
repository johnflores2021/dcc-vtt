/* ---------- v.0115: senses — Detect Trap, Acute Ears, and a trap reveal you can't miss ----------
   Detect Trap (Int, p. 191; GM guidance on traps p. 271)
   • Passive: a crawler with Detect Trap Rank 1+ who comes within 15 ft of a hidden trap they can see gets a check
     (d20 + Rank + Int Mod vs the trap's Detect DC).
   • One roll per crawler per trap (v.0116): the passive check or a search, whichever comes first. Missed it = missed it.
   • 🔍 Search for traps: anyone, every hidden trap within 20 ft in sight. Untrained = Disadvantage. In combat it's a
     Make a Check Action (1 Action, Step 4); outside combat it's free.
   Acute Ears (Passive, p. 184): you hear Mobs you can't see — through walls — on your deck's map and minimap.
     "Somewhat reliable": the blip is off by up to a square and can miss a Mob now and then. Hearing range 40 ft (table ruling).
     Rank 5: the blip also shows the Mob's size and whether you've met its kind before.
   (Perception against hidden Mobs already runs on its own: see Hidden mobs in table notes.) */
const TRAP_PASSIVE_FT = 30, TRAP_SEARCH_FT = 40, EARS_FT = 40; // v.0224 (GM request): longer range; both still need line of sight to the trap (canSeeSpot)
const hiddenTraps = () => (state.objects || []).filter(o => o.trap && !o.enc && o.trap.armed && !o.trap.detected );
function trapCell(o) { return { x: o.x, y: o.y, size: 1 }; }
function canSeeSpot(c, o) { if (!losOK(c, trapCell(o))) return false; const lv = lightLevelAt(o.x + .5, o.y + .5); return lv !== 'dark' || seesInDark(c); }
function trapRoll(c, o, dis) {
  const rk = rankOf(c, 'Detect Trap'), mod = rk + statMod(st(c, 'int')), r = throwD20(dis ? 'dis' : 'normal'), total = r.kept + mod, dc = trapDC(o, 'detect');
  return { ok: r.kept !== 1 && (r.kept === 20 || total >= dc), total, dc, nat: r.kept };
}
function trapSpotted(c, o, how) {
  o.trap.detected = true; o.hidden = false; o.trap.spotAt = Date.now();
  log(`⚠️ ${c.name} spots a trap: ${o.name}!${how ? ` (${how})` : ''}`);
  if (!IS_PLAYER) toast(`⚠️ ${c.name} spots ${o.name}!`);
}
// v.0116 (table ruling): each crawler gets ONE roll per trap, ever — the passive check or a search, whichever comes first.
function trapFirstRoll(o, c) { o.trap.rolled = o.trap.rolled || []; if (o.trap.rolled.includes(c.id)) return false; o.trap.rolled.push(c.id); return true; }
function trapSweep() { // passive Detect Trap
  if (IS_PLAYER) return;
  const traps = hiddenTraps(); if (!traps.length) return;
  const crew = state.tokens.filter(t => t.kind === 'crawler' && !t.pet && !t.dead && t.dying == null);
  const folded = typeof exploringParty === 'function' && exploringParty() && state.party && state.party.set;
  // v.0304 (GM ruling): everyone gets the automatic check; untrained crawlers roll at Disadvantage (no skill marks: it's passive)
  const eyes = folded ? crew.map(t => ({ ...t, x: state.party.x, y: state.party.y, size: 1, id: t.id })) : crew.filter(t => inScene(t));
  for (const o of traps) for (const c of eyes) {
    if (distFt(c, trapCell(o)) > TRAP_PASSIVE_FT || !canSeeSpot(c, o)) continue;
    if (!trapFirstRoll(o, c)) continue;
    const r = trapRoll(c, o, !rankOf(c, 'Detect Trap')); o.trap.detLast = `${c.name}: ${r.total} vs ${r.dc} ${r.ok ? '— spotted' : '— missed'}`;
    if (r.ok) { trapSpotted(c, o, `Detect Trap ${r.total} vs ${r.dc}`); break; }
  }
}
function trapSearch(c) { // the 🔍 button
  if (!c || c.kind !== 'crawler' || c.dead || c.dying != null) return 'They can\'t search right now.';
  const cb = state.combat;
  if (cb.active) { if (cb.step !== 3) return 'Searching is a Check: do it in Step 4 (Act).'; if (num(c.actions) < 1) return `${c.name} has no Actions left.`; c.actions--; }
  if (typeof exploringParty === 'function' && exploringParty() && state.party && state.party.set) c = { ...c, x: state.party.x, y: state.party.y, size: 1 };
  const rk = rankOf(c, 'Detect Trap'), near = hiddenTraps().filter(o => distFt(c, trapCell(o)) <= TRAP_SEARCH_FT && canSeeSpot(c, o));
  let found = 0;
  for (const o of near) { if (!trapFirstRoll(o, c)) continue; const r = trapRoll(c, o, !rk); if (r.ok) { trapSpotted(c, o, `searched: ${r.total} vs ${r.dc}`); found++; } }
  if (!found) log(`🔍 ${c.name} searches for traps${cb.active ? ' (1 Action)' : ''}${rk ? '' : ' (untrained)'} and finds nothing.`); // traps they already rolled against don't get another try
  else if (cb.active) log(`🔍 ${c.name}'s search took 1 Action.`);
  return '';
}

// Acute Ears: blips for Mobs you can hear but not see. Kept per crawler in state.heard (only their deck draws them).
const baseKind = n => String(n || '').replace(/\s+\d+$/, '').trim().toLowerCase();
function hashN(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; }
function earsSweep() {
  if (IS_PLAYER) return;
  const heard = {}, mobs = state.tokens.filter(m => m.kind === 'mob' && !m.dead && inScene(m));
  for (const c of state.tokens) {
    if (c.kind !== 'crawler' || c.dead || c.dying != null || !inScene(c)) continue;
    // remember the kinds of Mobs this crawler has seen (for Rank 5)
    for (const m of mobs) if (!m.hidden && losOK(c, m)) { c.metMobs = c.metMobs || []; const k = baseKind(m.name); if (!c.metMobs.includes(k)) { c.metMobs.push(k); if (c.metMobs.length > 80) c.metMobs.shift(); } }
    const rk = rankOf(c, 'Acute Ears'); if (!rk) continue; let earF = null;
    const tick = state.combat.active ? 'R' + state.combat.round : Math.floor(Date.now() / 30000), list = [];
    for (const m of mobs) {
      if (typeof soundField === 'function' ? !soundHears(earF || (earF = soundField(tokenCells(c).map(k => { const [x, y] = k.split(',').map(Number); return { x, y }; }), EARS_FT)), m) : distFt(c, m) > EARS_FT) continue; // v.0218: sound goes around walls
      if (!m.hidden && losOK(c, m)) continue; // you can see it: no blip needed
      const h = hashN(m.id + tick + c.id); if (h < .15) continue; // "somewhat reliable"
      const jx = Math.round((hashN(m.id + tick + 'x') - .5) * 2), jy = Math.round((hashN(m.id + tick + 'y') - .5) * 2);
      const b = { x: m.x + (m.size || 1) / 2 - .5 + jx, y: m.y + (m.size || 1) / 2 - .5 + jy };
      if (rk >= 5) { b.size = SIZE_CLASSES[m.sizeClass] || ''; b.met = (c.metMobs || []).includes(baseKind(m.name)); }
      list.push(b);
    }
    if (list.length) heard[c.id] = list;
  }
  state.heard = heard;
}
mutate = (orig => function (fn) { return orig(() => { const r = fn(); if (r !== false) { try { trapSweep(); earsSweep(); } catch (e) { console.error(e); } } return r; }); })(mutate);
commit = (orig => function () { if (!IS_PLAYER && drag == null) { try { earsSweep(); } catch (e) {} } return orig.apply(this, arguments); })(commit);
playerState = (orig => function () { const s = orig(); (s.objects || []).forEach(o => { if (o.trap) { delete o.trap.seen; delete o.trap.rolled; delete o.trap.detLast; } }); return s; })(playerState);

// drawing the blips on the deck's map and minimap
function myHeard() { if (!IS_DECK) return []; const id = deckClaim(); return (state.heard && state.heard[id]) || []; }
renderMoveLayers = (orig => function () {
  orig.apply(this, arguments);
  const bl = myHeard(); if (!bl.length) return;
  const mc = $('#moveLayer'); if (!mc) return; const g = mc.getContext('2d'), m = state.map, c = m.cell, t = Date.now() / 600;
  for (const b of bl) {
    const x = m.offX + (b.x + .5) * c, y = m.offY + (b.y + .5) * c;
    g.save(); g.globalAlpha = .55 + Math.sin(t + b.x) * .15; g.strokeStyle = '#f87171'; g.lineWidth = 2; g.setLineDash([4, 4]);
    g.beginPath(); g.arc(x, y, c * .55, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    g.fillStyle = 'rgba(248,113,113,.25)'; g.beginPath(); g.arc(x, y, c * .55, 0, Math.PI * 2); g.fill();
    g.globalAlpha = .95; g.fillStyle = '#fecaca'; g.font = `bold ${Math.max(10, c * .32)}px Inter, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const ear = !b.icon && typeof uiArtImg === 'function' && uiArtImg('ui-heard-noise'); // v.0330: painted ear
    if (ear) { const s = c * .7; g.drawImage(ear, x - s / 2, y - s / 2, s, s); } else g.fillText(b.icon || '👂', x, y);
    if (b.size || b.met != null) { g.font = `600 ${Math.max(9, c * .2)}px Inter, sans-serif`; g.fillText(`${b.size || ''}${b.size && b.met != null ? ' · ' : ''}${b.met == null ? '' : b.met ? 'seen before' : 'new'}`, x, y + c * .72); }
    g.restore();
  }
})(renderMoveLayers);
drawMinimap = (orig => function (cv, self) {
  orig.apply(this, arguments);
  const bl = myHeard(); if (!cv || !bl.length || !cv._view) return;
  const v = cv._view, g = cv.getContext('2d'), sx = cv.width / v.cols, sy = cv.height / v.rows;
  g.save(); g.translate(-v.x0 * sx, -v.y0 * sy); g.strokeStyle = '#f87171'; g.lineWidth = 1.5;
  for (const b of bl) { g.beginPath(); g.arc((b.x + .5) * sx, (b.y + .5) * sy, 4, 0, Math.PI * 2); g.stroke(); }
  g.restore();
})(drawMinimap);

// the trap reveal: the icon appears huge and ghostly over the map, then shrinks onto its square (every screen)
const trapShown = new Set(); let trapShownInit = false;
function trapRevealFx() {
  const box = $('#objects'); if (!box) return;
  const vis = (state.objects || []).filter(o => o.trap && !o.enc && o.trap.detected && (!IS_PLAYER || !o.hidden));
  if (!trapShownInit) { vis.forEach(o => trapShown.add(o.id)); trapShownInit = true; return; }
  const m = state.map, c = m.cell;
  for (const o of vis) {
    if (trapShown.has(o.id)) continue; trapShown.add(o.id);
    if (state.fxOff || (o.trap.spotAt && Date.now() - o.trap.spotAt > 8000)) continue;
    const el = document.createElement('div'); el.className = 'trapReveal'; el.textContent = o.icon || '⚠️';
    el.style.cssText = `left:${m.offX + (o.x + .5) * c}px;top:${m.offY + (o.y + .5) * c}px;font-size:${c * .6}px;--oc:${o.color || '#ef4444'}`;
    box.parentElement.appendChild(el);
    const ring = document.createElement('div'); ring.className = 'trapRevealRing'; ring.style.cssText = `left:${m.offX + (o.x + .5) * c}px;top:${m.offY + (o.y + .5) * c}px;width:${c}px;height:${c}px;--oc:${o.color || '#ef4444'}`;
    box.parentElement.appendChild(ring);
    setTimeout(() => { el.remove(); ring.remove(); }, 2600);
  }
  for (const id of [...trapShown]) if (!vis.some(o => o.id === id)) trapShown.delete(id); // re-hidden: it can reveal again
}
renderBoard = (orig => function () { const r = orig.apply(this, arguments); try { trapRevealFx(); } catch (e) { console.warn(e); } return r; })(renderBoard);

// buttons: the deck (Combat tab) and the GM (Crawlers tab)
act = (orig => function (name, id) {
  if (name === 'trapSearch') { const c = tok(id); let why = ''; mutate(() => { why = trapSearch(c); if (why) return false; }); if (why) toast(why); return; }
  return orig.apply(this, arguments);
})(act);
handleRequest = (orig => function (m) {
  if (m && m.kind === 'deckSearch') { const t = deckClaimOK(m); if (!t) return; let why = ''; mutate(() => { why = trapSearch(t); if (why) return false; }); if (why) { deckNote(t, why); commit(); } return; }
  return orig(m);
})(handleRequest);
sneakDeckHTML = (orig => function (t) {
  const h = orig(t); if (!t || t.kind !== 'crawler' || t.dead || t.dying != null) return h;
  const c = state.combat, rk = rankOf(t, 'Detect Trap'), can = !c.active || (c.step === 3 && num(t.actions) > 0);
  if (c.active && c.step !== 3) return h;
  return h + `<div class="rxBox"><div class="rxH"><b>🔍 Search for traps</b><span class="muted small">Detect Trap${rk ? ` R${rk}` : ' (untrained: Disadvantage)'} · everything within ${TRAP_SEARCH_FT} ft you can see${c.active ? ' · 1 Action' : ''}</span></div><div class="row"><span class="grow"></span><button class="sm" data-dksearch="1" ${can ? '' : 'disabled'}>Search</button></div></div>`;
})(sneakDeckHTML);
if (IS_DECK) document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-dksearch]'); if (!b || b.disabled) return; dkSend('deckSearch', {}); });
sneakGMHTML = (orig => function () {
  const h = orig(), crew = state.tokens.filter(t => t.kind === 'crawler' && !t.dead && t.dying == null && inScene(t)), n = hiddenTraps().length;
  if (!crew.length || !n) return h;
  return h + `<div class="sec"><h3>🔍 Traps</h3><div class="muted small" style="margin-bottom:6px">${n} hidden trap${n === 1 ? '' : 's'} on this map. Every crawler gets one automatic check per trap within ${TRAP_PASSIVE_FT} ft (untrained: Disadvantage). (v.0303: no manual search; detection is automatic only.)</div>
    ${crew.map(t => `<div class="row small"><span class="grow"><b>${esc(t.name)}</b> <span class="muted">Detect Trap ${rankOf(t, 'Detect Trap') ? 'R' + rankOf(t, 'Detect Trap') : 'untrained'}${rankOf(t, 'Acute Ears') ? ` · 👂 Acute Ears R${rankOf(t, 'Acute Ears')}` : ''}</span></span></div>`).join('')}</div>`;
})(sneakGMHTML);

/* ---------- v.0221 (GM request): a saved "perfect start" for the board, and 🚩 start spots for crawlers ----------
   Map tab → 📌 Start state:
   • 💾 Save as start state: remembers this board exactly as it is (map art, grid, walls and door states, lights, props, objects
     and traps, fog, mobs with their Health Bars, debuffs and positions, door settings, start spots). Kept on this PC, one for the
     Explore board and one for the Battle board.
   • ↺ Reset to start: puts the board back to that (v.0252: also mid-fight, which ends the fight). Crawlers go back to where they stood when it was saved (or the start spots, if marked); their own Health Bars,
     Mana and gear aren't touched. Undo (Ctrl+Z) brings back what was there before.
   • 🚩 Start spots: click squares on the map to mark them (click again to remove), Esc or the button to finish. New crawler
     tokens appear on the first free start spot, crawlers step onto them when a fight starts on this board, and a Reset puts
     them there. On the Explore board the first spot is where the party token goes. Only you see the 🚩 marks. */
const startKey = mode => 'startState:' + mode;
const startSpots = (mode = state.mode) => ((state.startSpots || {})[mode] || []);
function startFreeSpot(skip) {
  const taken = new Set(state.tokens.filter(t => !t.dead && inScene(t) && !skip.has(t.id)).flatMap(tokenCells));
  return startSpots().find(p => !taken.has(CK(p.x, p.y)));
}
function placeOnStart(list) { // crawlers onto the start spots, in order
  const sp = startSpots(); if (!sp.length) return 0; const used = new Set(), moving = new Set(list.map(t => t.id)); let n = 0;
  const taken = new Set(state.tokens.filter(t => !t.dead && inScene(t) && !moving.has(t.id)).flatMap(tokenCells));
  for (const t of list) { const p = sp.find(q => !used.has(CK(q.x, q.y)) && !taken.has(CK(q.x, q.y))); if (!p) break; used.add(CK(p.x, p.y)); t.x = p.x; t.y = p.y; n++; }
  return n;
}
async function startSave() {
  if (!state.hood) state.hood = { name: '', maps: [] };
  const mode = state.mode, snap = { map: captureMode(mode), spots: startSpots(mode), doorInfo: JSON.parse(JSON.stringify(state.doorInfo || {})), at: Date.now(),
    crawlers: Object.fromEntries(state.tokens.filter(t => t.kind === 'crawler' && inScene(t) && t.x != null).map(t => [t.id, { x: t.x, y: t.y, name: t.name }])) }; // v.0252: where each crawler stood
  try { await idbSet(startKey(mode), snap); } catch (e) { return toast("Couldn't save the start state in this browser."); }
  mutate(() => { (state.startMeta = state.startMeta || {})[mode] = { at: snap.at, mobs: (snap.map.mobs || []).length }; log(`📌 Start state saved for the ${mode === 'explore' ? 'Explore' : 'Battle'} board.`); });
  toast('📌 Start state saved.');
}
async function startReset() {
  const mode = state.mode;
  let snap = null; try { snap = await idbGet(startKey(mode)); } catch (e) {}
  if (!snap) return toast('No start state saved for this board yet.');
  if (!confirm(`Reset the ${mode === 'explore' ? 'Explore' : 'Battle'} board to its start state? Mobs, doors, traps, fog and everything set up on it go back to how they were saved, and the crawlers go back to where they started.${state.combat.active ? ' The fight that is running ends.' : ''} Undo brings this back.`)) return;
  const prevImg = mapImage, undoSnap = JSON.stringify(state);
  if (state.combat.active) { try { if (typeof resolveFlush === 'function') resolveFlush(); } catch (e) {} state.combat.active = false; state.combat.round = 0; state.combat.step = 0; delete state.combat.setup; delete state.combat.quiet; delete state.combat.paused; try { if (typeof setupEditLeave === 'function') setupEditLeave(); } catch (e) {} state.tokens.forEach(t => { t.advVs = []; delete t.unaware; }); }
  state.evades = {}; state.pending = []; state.roll = null;
  applyToMode(mode, snap.map);
  state.startSpots = state.startSpots || {}; state.startSpots[mode] = snap.spots || [];
  state.doorInfo = snap.doorInfo || {}; state.decls = []; state.bashq = []; state.listenHeard = {};
  if (mode === 'explore') { const p = (snap.spots || [])[0]; if (p && state.party) { state.party.x = p.x; state.party.y = p.y; } }
  else { // v.0252: crawlers back where they stood when it was saved (or onto the 🚩 start spots, if you've marked them)
    const crew = state.tokens.filter(t => t.kind === 'crawler' && !t.dead && inScene(t)), saved = snap.crawlers || {};
    const left = (snap.spots || []).length ? crew.slice(placeOnStart(crew)) : crew;
    for (const t of left) { const p = saved[t.id]; if (p) { t.x = p.x; t.y = p.y; } }
    crew.forEach(t => { delete t.sneak; delete t.walking; t.actions = 0; }); }
  if (state.fog) state.fog.explored = []; // v.0253: the fog closes in again; only what the crawlers can see right now is uncovered (refilled on save)
  pushUndo(undoSnap); if (typeof importUndo !== 'undefined') importUndo = { snap: undoSnap, img: prevImg, mode };
  log(`↺ The ${mode === 'explore' ? 'Explore' : 'Battle'} board is back to its start state.`); sceneSwitched = true; commit(); fitView();
  toast('↺ Board reset to its start state. Undo brings back what was there.');
}
// marking start spots
let startMarking = false;
wrap.addEventListener('pointerdown', e => {
  if (!startMarking || IS_PLAYER || e.button !== 0 || (e.target.closest && e.target.closest('.mt-bar, #side, #topbar'))) return;
  e.stopImmediatePropagation(); e.preventDefault();
  const b = toBoard(e), m = state.map, x = Math.floor((b.x - m.offX) / m.cell), y = Math.floor((b.y - m.offY) / m.cell), { cols, rows } = gridDims();
  if (x < 0 || y < 0 || x >= cols || y >= rows) return;
  mutate(() => { state.startSpots = state.startSpots || {}; const L = state.startSpots[state.mode] = startSpots().slice(), i = L.findIndex(p => p.x === x && p.y === y);
    if (i >= 0) L.splice(i, 1); else L.push({ x, y }); });
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && startMarking) { startMarking = false; aimHint(''); renderBoard(); renderSide(); } });
function startSpotsHTML() {
  if (IS_PLAYER) return ''; const sp = startSpots(); if (!sp.length) return '';
  const m = state.map, c = m.cell;
  return sp.map((p, i) => `<div class="startSpot ${startMarking ? 'edit' : ''}" style="left:${m.offX + p.x * c}px;top:${m.offY + p.y * c}px;width:${c}px;height:${c}px"><span>🚩${i + 1}</span></div>`).join('');
}
renderBoard = (orig => function () {
  const r = orig.apply(this, arguments);
  try { if (!IS_PLAYER) { let el = document.getElementById('startSpots'); if (!el) { el = document.createElement('div'); el.id = 'startSpots'; $('#board').appendChild(el); }
    const h = startSpotsHTML(); if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; } } } catch (e) {}
  return r;
})(renderBoard);
// new crawlers appear on a start spot; a fight starting on this board puts the party on them
let startSeen = null;
tidy = (orig => function () {
  const r = orig.apply(this, arguments); if (IS_PLAYER) return r;
  const ids = new Set(state.tokens.filter(t => t.kind === 'crawler').map(t => t.id));
  if (startSeen && state.mode === 'combat' && startSpots().length) {
    const fresh = state.tokens.filter(t => t.kind === 'crawler' && !startSeen.has(t.id) && !t.dead);
    for (const t of fresh) { const p = startFreeSpot(new Set([t.id])); if (p) { t.x = p.x; t.y = p.y; log(`🚩 ${t.name} appears on a start spot.`); } }
  }
  startSeen = ids; return r;
})(tidy);
deployParty = (orig => function () {
  const r = orig.apply(this, arguments);
  if (state.mode === 'combat' && startSpots('combat').length) placeOnStart(livingCrawlers());
  return r;
})(deployParty);
playerState = (orig => function () { const s = orig.apply(this, arguments); delete s.startSpots; delete s.startMeta; return s; })(playerState);
// Map tab
mapTab = (orig => function () {
  const h = orig.apply(this, arguments), meta = (state.startMeta || {})[state.mode], sp = startSpots(), board = state.mode === 'explore' ? 'Explore' : 'Battle';
  const box = `<div class="sec startSec"><h3>📌 Start state <span class="muted small">(${board} board)</span></h3>
    <div class="muted small">${meta ? `Saved ${new Date(meta.at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} · ${meta.mobs} mob${meta.mobs === 1 ? '' : 's'}` : 'Nothing saved yet. Set the board up the way a fresh run should start, then save it.'}</div>
    <div class="row" style="margin-top:6px;gap:6px;flex-wrap:wrap"><button class="sm pri" data-act="startSave">💾 Save as start state</button><button class="sm" data-act="startReset" ${meta ? '' : 'disabled'}>↺ Reset to start</button></div>
    <div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap"><span class="grow small">🚩 Start spots: <b>${sp.length}</b>${state.mode === 'explore' ? ' <span class="muted">(the first is where the party starts)</span>' : ''}</span>
      <button class="sm ${startMarking ? 'pri' : ''}" data-act="startMark">${startMarking ? '✅ Done marking' : '🚩 Mark start spots'}</button>${sp.length ? '<button class="sm warn" data-act="startClear">Clear</button>' : ''}</div></div>`;
  return box + h;
})(mapTab);
act = (orig => function (name) {
  if (name === 'startSave') { startSave(); return; }
  if (name === 'startReset') { startReset(); return; }
  if (name === 'startMark') { startMarking = !startMarking; aimHint(startMarking ? '🚩 Click squares to mark crawler start spots (click again to remove). Esc when done.' : ''); renderBoard(); renderSide(); return; }
  if (name === 'startClear') { if (confirm('Remove every start spot on this board?')) mutate(() => { if (state.startSpots) state.startSpots[state.mode] = []; }); return; }
  return orig.apply(this, arguments);
})(act);
document.head.insertAdjacentHTML('beforeend', `<style>
  #startSpots { position: absolute; left: 0; top: 0; pointer-events: none; z-index: 3 }
  .startSpot { position: absolute; box-sizing: border-box; border: 2px dashed rgba(74,222,128,.75); background: rgba(74,222,128,.12); border-radius: 6px; display: flex; align-items: flex-start; justify-content: flex-start }
  .startSpot span { font: 700 11px Inter, system-ui; color: #bbf7d0; padding: 1px 3px; text-shadow: 0 1px 2px #000 }
  .startSpot.edit { border-color: #4ade80; background: rgba(74,222,128,.22) }
</style>`);

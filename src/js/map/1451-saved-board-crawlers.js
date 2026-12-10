/* ---------- v.0255 (GM request): loading a saved board puts the crawlers in position ----------
   💾 Saving a board (🏘 Saved boards) now also keeps its 🚩 start spots, where each crawler was standing, and the door
   settings (locked, barricaded, smashed …). 🏘 Loading it puts the crawlers on its start spots, or, with none marked, back
   where they stood when it was saved (matched by crawler, then by name). Anyone who'd still end up on top of a Mob or
   another token is nudged to the nearest free square. Boards saved before this keep working: their crawlers just get nudged
   off anything they'd overlap. */
sbCapture = (orig => function (name) {
  const d = orig.apply(this, arguments), mode = state.mode;
  d.spots = startSpots(mode).map(p => ({ x: p.x, y: p.y }));
  d.crawlers = state.tokens.filter(t => t.kind === 'crawler' && inScene(t) && t.x != null).map(t => ({ id: t.id, name: t.name, x: t.x, y: t.y }));
  const keys = new Set((d.walls || []).filter(isDoorW).map(doorKey)); d.doorInfo = Object.fromEntries(Object.entries(state.doorInfo || {}).filter(([k]) => keys.has(k)));
  return d;
})(sbCapture);
function boardTaken(skip) { // squares other tokens (and swarm clouds) are on
  const s = new Set();
  for (const o of state.tokens) { if (o === skip || o.dead || !inScene(o) || o.x == null) continue;
    if (Array.isArray(o.cells) && o.kind === 'mob' && typeof cloudOn === 'function' && cloudOn(o)) { o.cells.forEach(([dx, dy]) => s.add(CK(Math.round(o.x) + dx, Math.round(o.y) + dy))); continue; }
    const z = Math.max(1, num(o.size, 1)); for (let j = 0; j < z; j++) for (let i = 0; i < z; i++) s.add(CK(Math.round(o.x) + i, Math.round(o.y) + j)); }
  return s;
}
function nudgeFree(t) { // move t to the nearest square it can stand on that nobody else is on
  const taken = boardTaken(t), { cols, rows } = gridDims(), z = Math.max(1, num(t.size, 1)), sx = Math.round(t.x), sy = Math.round(t.y);
  const free = (x, y) => { if (x < 0 || y < 0 || x + z > cols || y + z > rows) return false; for (let j = 0; j < z; j++) for (let i = 0; i < z; i++) if (taken.has(CK(x + i, y + j))) return false;
    try { return !!findPath({ ...t, __proxy: true, __fitsAt: true }, { x, y }, null); } catch (e) { return true; } };
  if (free(sx, sy)) return false;
  for (let r = 1; r <= 12; r++) { let best = null;
    for (let y = sy - r; y <= sy + r; y++) for (let x = sx - r; x <= sx + r; x++) { if (Math.max(Math.abs(x - sx), Math.abs(y - sy)) !== r || !free(x, y)) continue; const d = Math.hypot(x - sx, y - sy); if (!best || d < best.d) best = { x, y, d }; }
    if (best) { t.x = best.x; t.y = best.y; return true; } }
  return false;
}
sbLoad = (orig => async function (i) {
  const e = savedBoards.list[i], r = await orig.apply(this, arguments);
  if (!e || r !== 'loaded') return r; // cancelled or failed
  let d = null; try { d = await sbFile(e); } catch (x) {} if (!d) return r;
  const mode = d.slot === 'explore' ? 'explore' : 'combat'; if (state.mode !== mode) return r;
  state.startSpots = state.startSpots || {}; state.startSpots[mode] = (Array.isArray(d.spots) ? d.spots : []).map(p => ({ x: p.x, y: p.y })); // an older save without spots doesn't keep the last board's
  if (d.doorInfo) state.doorInfo = { ...(state.doorInfo || {}), ...JSON.parse(JSON.stringify(d.doorInfo)) };
  const crew = state.tokens.filter(t => t.kind === 'crawler' && !t.dead && inScene(t)), saved = d.crawlers || [];
  const left = startSpots(mode).length ? crew.slice(placeOnStart(crew)) : crew;
  for (const t of left) { const p = saved.find(s => s.id === t.id) || saved.find(s => low(s.name) === low(t.name)); if (p) { t.x = p.x; t.y = p.y; } }
  try { if (typeof swarmCloudRefresh === 'function') swarmCloudRefresh(); } catch (x) {}
  const moved = crew.filter(nudgeFree); if (moved.length) log(`↔ ${moved.map(t => t.name).join(', ')} nudged to the nearest free square.`);
  crew.forEach(t => { delete t.sneak; delete t.walking; });
  if (state.fog) state.fog.explored = [];
  sceneSwitched = true; commit(); fitView();
  try { // v.0263: the loaded board becomes this board's 📌 start state, so ↺ Reset to start comes back here (not to the last map)
    const snap = { map: captureMode(mode), spots: startSpots(mode), doorInfo: JSON.parse(JSON.stringify(state.doorInfo || {})), at: Date.now(),
      crawlers: Object.fromEntries(state.tokens.filter(t => t.kind === 'crawler' && inScene(t) && t.x != null).map(t => [t.id, { x: t.x, y: t.y, name: t.name }])) };
    await idbSet(startKey(mode), snap); mutate(() => { (state.startMeta = state.startMeta || {})[mode] = { at: snap.at, mobs: (snap.map.mobs || []).length }; });
  } catch (x) {}
  return r;
})(sbLoad);

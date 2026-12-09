/* ---------- Neighborhoods: an explore map plus battle maps and a boss room, saved in a folder on the GM's PC ---------- */
// Folder layout:  <maps folder>/<Neighborhood>/neighborhood.json  +  one map setup file per map (explore.json, battle-….json, boss-….json)
// Each map file is a normal map setup (it also loads through Map › Map setup) plus that map's fog, saferooms, drops and mobs.
const HOOD_FILE = 'neighborhood.json';
let mapLib = null;            // { kind: 'dir', root } — or a test stand-in with the same calls
let mapLibState = 'none';     // none | needs-permission | ready
let hoodList = [];            // neighborhood folder names in the maps folder
let hoodBusy = false, hoodSaveT = 0, hoodNote = '';
const HOOD_SLOT = { explore: 'Explore', battle: 'Battle', boss: 'Boss' };
const fileSlug = s => String(s || 'map').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'map';
const dirLib = root => ({
  root,
  async dir(name, create) { return root.getDirectoryHandle(name, { create: !!create }); },
  async list() { const out = []; for await (const [n, h] of root.entries()) if (h.kind === 'directory') { try { await h.getFileHandle(HOOD_FILE); out.push(n); } catch (e) {} } return out.sort(); },
  async read(folder, file) { const d = await this.dir(folder); const f = await (await d.getFileHandle(file)).getFile(); return JSON.parse(await f.text()); },
  async write(folder, file, obj) { const d = await this.dir(folder, true); const w = await (await d.getFileHandle(file, { create: true })).createWritable(); await w.write(JSON.stringify(obj)); await w.close(); },
  async remove(folder, file) { const d = await this.dir(folder); await d.removeEntry(file); }
});
async function connectMapLib() {
  if (!window.showDirectoryPicker) return toast('Saving neighborhoods to a folder needs Chrome or Edge.');
  let root; try { root = await window.showDirectoryPicker({ id: 'dcc-maps', mode: 'readwrite' }); } catch (e) { return; }
  try { await idbSet('maps', root); } catch (e) {}
  mapLib = dirLib(root); mapLibState = 'ready'; await refreshHoods(); renderBoard(); renderSide();
}
async function restoreMapLib() {
  if (IS_PLAYER || !window.indexedDB) return;
  try {
    const root = await idbGet('maps'); if (!root) return;
    mapLib = dirLib(root);
    const p = root.queryPermission ? await root.queryPermission({ mode: 'readwrite' }) : 'granted';
    mapLibState = p === 'granted' ? 'ready' : 'needs-permission';
    if (mapLibState === 'ready') await refreshHoods();
    renderBoard(); if (tab === 'map') renderSide();
  } catch (e) {}
}
async function reconnectMapLib() {
  if (!mapLib) return connectMapLib();
  try { if ((await mapLib.root.requestPermission({ mode: 'readwrite' })) !== 'granted') return toast('The app needs permission to save into the maps folder.'); } catch (e) { return connectMapLib(); }
  mapLibState = 'ready'; await refreshHoods(); renderBoard(); renderSide();
}
async function refreshHoods() { try { hoodList = await mapLib.list(); } catch (e) { hoodList = []; } }
const hoodOn = () => !!(state.hood && state.hood.name && mapLib && mapLibState === 'ready');
const hoodEntry = id => state.hood && (state.hood.maps || []).find(e => e.id === id);
const modeOfSlot = slot => slot === 'explore' ? 'explore' : 'combat';

/* Capture one mode's scene as a map file, and put a map file into one mode's scene */
function captureMode(mode) {
  const live = mode === state.mode, sc = live ? state : (state.scenes[mode] || freshScene(mode));
  const img = live ? mapImage : (mapImages[mode] !== undefined ? mapImages[mode] : loadMapFor(mode)), m = sc.map || {};
  const art = [...new Set([...(sc.props || []).map(p => p.a), m.wallSkin].filter(Boolean))].filter(k => propArt[k]);
  const e = hoodEntry(state.hood[mode]) || {};
  return { app: 'dcc-vtt-map', v: 2, name: e.name || (mode === 'explore' ? 'Explore map' : 'Battle map'), slot: e.slot || (mode === 'explore' ? 'explore' : 'battle'),
    cell: m.cell, offX: m.offX, offY: m.offY, cols: m.cols, rows: m.rows, map: m,
    walls: sc.walls || [], lights: sc.lights || [], safe: sc.safe || [], props: sc.props || [], objects: sc.objects || [], wallSkin: m.wallSkin || null,
    fog: sc.fog, drops: sc.drops || [], party: mode === 'explore' ? state.party : undefined,
    mobs: state.tokens.filter(t => t.kind === 'mob' && sceneOf(t) === mode),
    propArt: Object.fromEntries(art.map(k => [k, propArt[k]])), image: img || null };
}
function applyToMode(mode, d) { // d: a map file (or null for a blank map)
  const base = mode === 'explore' ? EXPLORE_MAP : COMBAT_MAP, f = freshScene(mode);
  const map = d ? { ...base, ...(d.map || { cell: num(d.cell, base.cell), offX: num(d.offX), offY: num(d.offY), cols: num(d.cols, base.cols), rows: num(d.rows, base.rows) }), wallSkin: (d.map && d.map.wallSkin) || d.wallSkin || null } : { ...base };
  const sc = { map, fog: d && d.fog ? { ...f.fog, ...d.fog } : f.fog, safe: (d && d.safe) || [], drops: (d && d.drops) || [], walls: (d && d.walls) || [],
    lights: ((d && d.lights) || []).map(L => ({ ...L, id: L.id || uid() })), props: (d && d.props) || [], objects: (d && d.objects) || [] };
  if (d && d.propArt && typeof d.propArt === 'object') { Object.assign(propArt, d.propArt); propSig = ''; savePropArt(); }
  const img = (d && d.image) || null;
  state.tokens = state.tokens.filter(t => !(t.kind === 'mob' && sceneOf(t) === mode)).concat(((d && d.mobs) || []).map(t => ({ ...tokenDefaults('mob'), ...t, scene: mode })));
  if (mode === 'explore' && d && d.party) state.party = { ...state.party, ...d.party };
  if (mode === state.mode) { SCENE_KEYS.forEach(k => { state[k] = sc[k]; }); mapImage = img; saveMap(); broadcast({ t: 'map', img: mapImage }); }
  else { state.scenes[mode] = sc; mapImages[mode] = img; try { img ? localStorage.setItem(mapKey(mode), img) : localStorage.removeItem(mapKey(mode)); } catch (e) {} }
  if (!map.width && img) { const im = new Image(); im.onload = () => { const m2 = mode === state.mode ? state.map : (state.scenes[mode] || {}).map; if (m2) { m2.width = im.naturalWidth; m2.height = im.naturalHeight; commit(); fitView(); } }; im.src = img; }
}
async function flushMode(mode) { // save the map that's in this mode into its file
  if (!hoodOn() || !state.hood[mode]) return true;
  const e = hoodEntry(state.hood[mode]); if (!e) return true;
  try { await mapLib.write(state.hood.name, e.file, captureMode(mode)); hoodNote = ''; return true; }
  catch (x) { hoodNote = 'Could not save: ' + (x && x.message || x); toast(`Couldn't save ${e.name}: ${x && x.message || x} Your work is still here.`); return false; }
}
function hoodAutosave() { if (!hoodOn() || hoodBusy) return; clearTimeout(hoodSaveT); hoodSaveT = setTimeout(() => flushMode(state.mode), 2500); }
async function writeHoodIndex() { const h = state.hood; await mapLib.write(h.name, HOOD_FILE, { app: 'dcc-vtt-neighborhood', v: 1, name: h.name, floor: h.floor || F(), maps: h.maps }); }

/* Open a map of the current neighborhood (switching Explore/Combat if needed) */
async function openHoodMap(id) {
  const e = hoodEntry(id); if (!e || hoodBusy) return;
  const mode = modeOfSlot(e.slot);
  if (state.combat.active && (mode !== 'combat' || state.hood.combat !== id)) return toast('End combat before changing maps.');
  hoodBusy = true; clearTimeout(hoodSaveT);
  try {
    if (!(await flushMode('explore')) || !(await flushMode('combat'))) return;
    let d = null; try { d = await mapLib.read(state.hood.name, e.file); } catch (x) {} // no file yet: a blank map
    const snap = JSON.stringify(state);
    if (mode !== state.mode) swapScene(mode);
    applyToMode(mode, d); state.hood[mode] = id;
    if (mode === 'combat' && state.party.set) deployParty();
    undoStack.length = 0; log(`Opened ${HOOD_SLOT[e.slot].toLowerCase()} map: ${e.name} (${state.hood.name}).`);
    sceneSwitched = true; commit(); fitView();
  } finally { hoodBusy = false; renderBoard(); }
}
async function openHood(name) {
  if (hoodBusy) return; if (state.combat.active) return toast('End combat before changing neighborhoods.');
  if (!(state.hood && state.hood.name) && (mapImage || state.walls.length || state.tokens.some(t => t.kind === 'mob')) && !confirm(`Open ${name}? It replaces the maps and mobs on screen. To keep them, choose "+ New neighborhood" first.`)) return renderBoard();
  let idx; try { idx = await mapLib.read(name, HOOD_FILE); } catch (x) { hoodNote = String(x && x.message || x); return toast(`Couldn't read ${name}: ${hoodNote}`); }
  hoodBusy = true; clearTimeout(hoodSaveT);
  try {
    if (state.hood && state.hood.name && mapLibState === 'ready') { if (!(await flushMode('explore')) || !(await flushMode('combat'))) return; }
    const maps = Array.isArray(idx.maps) ? idx.maps : [], ex = maps.find(m => m.slot === 'explore'), bt = maps.find(m => m.slot !== 'explore');
    const read = async m => { if (!m) return null; try { return await mapLib.read(name, m.file); } catch (x) { return null; } };
    const dEx = await read(ex), dBt = await read(bt), snap = JSON.stringify(state);
    state.hood = { name, floor: idx.floor, maps, explore: ex ? ex.id : null, combat: bt ? bt.id : null };
    applyToMode('explore', dEx); applyToMode('combat', dBt);
    if (state.mode !== 'explore') swapScene('explore');
    undoStack.length = 0; log(`Neighborhood: ${name}.`); sceneSwitched = true; commit(); fitView();
  } finally { hoodBusy = false; renderBoard(); }
}
async function newHood() {
  const name = (prompt('Name the neighborhood (for example Prickly Pack Alleys):') || '').trim().replace(/[\\/:*?"<>|]/g, '');
  if (!name) return; if (hoodList.includes(name)) return toast('That neighborhood already exists.');
  if (state.hood && state.hood.name) { if (!(await flushMode('explore')) || !(await flushMode('combat'))) return; }
  const ex = { id: uid(), slot: 'explore', name: 'Explore map', file: 'explore.json' };
  const maps = [ex, { id: uid(), slot: 'battle', name: 'Battle map 1', file: 'battle-1.json' }, { id: uid(), slot: 'boss', name: 'Boss room', file: 'boss.json' }];
  // The maps on screen become this neighborhood's explore map and first battle map
  state.hood = { name, floor: F(), maps, explore: ex.id, combat: maps[1].id };
  try { await writeHoodIndex(); await flushMode('explore'); await flushMode('combat'); } catch (x) { return toast("Couldn't create it in the repo: " + (x && x.message || x)); }
  await refreshHoods(); log(`New neighborhood: ${name}.`); commit();
}
async function addHoodMap(slot) {
  if (!hoodOn()) return;
  const n = state.hood.maps.filter(m => m.slot === slot).length + 1;
  const name = (prompt(slot === 'boss' ? 'Name the boss room:' : 'Name the battle map:', slot === 'boss' ? 'Boss room' : `Battle map ${n}`) || '').trim(); if (!name) return;
  let file = `${slot}-${fileSlug(name)}.json`; while (state.hood.maps.some(m => m.file === file)) file = file.replace(/\.json$/, '-2.json');
  const e = { id: uid(), slot, name, file };
  state.hood.maps.push(e); await writeHoodIndex(); await openHoodMap(e.id);
}
async function renameHoodMap(id) {
  const e = hoodEntry(id); if (!e) return; const name = (prompt('Rename the map:', e.name) || '').trim(); if (!name) return;
  e.name = name; try { await writeHoodIndex(); } catch (x) {} commit();
}
async function deleteHoodMap(id) {
  const e = hoodEntry(id); if (!e || e.slot === 'explore') return;
  if (state.hood.combat === id) return toast('Open a different battle map first.');
  if (!confirm(`Delete "${e.name}" from ${state.hood.name}? Its file is removed from the maps folder.`)) return;
  state.hood.maps = state.hood.maps.filter(m => m !== e); try { await writeHoodIndex(); await mapLib.remove(state.hood.name, e.file); } catch (x) {} commit();
}
function closeHood() { if (!state.hood || !state.hood.name) return; flushMode('explore'); flushMode('combat'); state.hood = { name: '', maps: [] }; commit(); }

/* Top bar: neighborhood + map pickers (GM only) */
function hoodChip() {
  if (IS_PLAYER) return '';
  if (!mapLib) return `<div class="pchip tools gm">Maps <button class="sm" data-act="mapLibConnect" title="Pick the folder where neighborhoods are saved, e.g. C:\\DCC\\maps">Choose maps folder</button></div>`;
  if (mapLibState !== 'ready') return `<div class="pchip tools gm">Maps <button class="sm pri" data-act="mapLibReconnect" title="The browser needs your OK to use the maps folder again">Reconnect maps folder</button></div>`;
  const h = state.hood || {}, lock = state.combat.active, cur = state.hood && state.hood[state.mode];
  const opt = (v, l, sel) => `<option value="${esc(v)}" ${sel ? 'selected' : ''}>${esc(l)}</option>`;
  const maps = h.name ? (h.maps || []) : [];
  return `<div class="pchip tools gm hoodChip"><select class="sm" data-pbsel="hood" title="Neighborhood" ${lock ? 'disabled' : ''}>
      ${h.name ? '' : opt('', 'No neighborhood', true)}${hoodList.map(n => opt(n, n, n === h.name)).join('')}${h.name && !hoodList.includes(h.name) ? opt(h.name, h.name, true) : ''}
      <option value="__new">+ New neighborhood…</option>${h.name ? '<option value="__close">Close neighborhood</option>' : ''}</select>
    ${h.name ? `<select class="sm" data-pbsel="hoodMap" title="${lock ? 'End combat to change maps' : 'Map'}" ${lock ? 'disabled' : ''}>
      ${maps.map(m => opt(m.id, `${HOOD_SLOT[m.slot]}: ${m.name}`, m.id === cur)).join('')}
      <option value="__battle">+ Add battle map…</option><option value="__boss">+ Add boss room…</option></select>` : ''}
    ${hoodNote ? `<span class="bad" title="${esc(hoodNote)}">⚠</span>` : ''}</div>`;
}
function hoodSection() { // Map tab
  if (!mapLib) return `<div class="sec"><h3>Neighborhoods</h3><div class="muted small" style="margin-bottom:6px">Keep each neighborhood's explore map, battle maps and boss room together in a folder on this PC, for example <b>C:\\DCC\\maps</b>. Changes save to the folder as you work.</div><button class="pri" data-act="mapLibConnect">Choose maps folder</button></div>`;
  if (mapLibState !== 'ready') return `<div class="sec"><h3>Neighborhoods</h3><div class="row"><span class="muted grow">The browser needs your OK to use <b>${esc(mapLib.root ? mapLib.root.name : 'the maps folder')}</b> again.</span><button class="sm pri" data-act="mapLibReconnect">Reconnect</button></div></div>`;
  const h = state.hood || {};
  if (!h.name) return `<div class="sec"><h3>Neighborhoods</h3><div class="muted small">Folder <b>${esc(mapLib.root ? mapLib.root.name : '')}</b> · ${hoodList.length} neighborhood${hoodList.length === 1 ? '' : 's'}. Pick one from the drop-down on the top bar, or start a new one: the maps on screen become its explore map and first battle map.</div>
    <div class="row" style="margin-top:6px"><button class="sm pri" data-act="hoodNew">New neighborhood</button><button class="sm" data-act="mapLibConnect">Change folder</button></div></div>`;
  return `<div class="sec"><h3>Neighborhood: ${esc(h.name)}</h3>
    ${h.maps.map(m => { const open = h[modeOfSlot(m.slot)] === m.id; return `<div class="row hoodRow"><span class="slotTag s-${m.slot}">${HOOD_SLOT[m.slot]}</span><span class="grow">${esc(m.name)}${open ? ` <span class="muted">· ${modeOfSlot(m.slot) === state.mode ? 'on screen' : 'ready in ' + (m.slot === 'explore' ? 'Explore' : 'Combat')}</span>` : ''}</span>
      ${open ? '' : `<button class="sm" data-act="hoodOpen" data-id="${m.id}">Open</button>`}<button class="sm" data-act="hoodRename" data-id="${m.id}" title="Rename">✎</button>${m.slot !== 'explore' && !open ? `<button class="sm warn" data-act="hoodDel" data-id="${m.id}" title="Delete">✕</button>` : ''}</div>`; }).join('')}
    <div class="row"><button class="sm" data-act="hoodAdd" data-id="battle">+ Battle map</button><button class="sm" data-act="hoodAdd" data-id="boss">+ Boss room</button><span class="grow"></span><button class="sm" data-act="hoodSave">Save now</button></div>
    <div class="muted small">Saved in <b>${esc(mapLib.root ? mapLib.root.name : '')}\\${esc(h.name)}</b>. Each map keeps its own art, walls, lights, props, fog, saferooms and mobs, so you can set up the boss room ahead of time. Changes save a few seconds after you make them.</div></div>`;
}
function hoodAct(name, id) {
  switch (name) {
    case 'mapLibConnect': connectMapLib(); return true;
    case 'mapLibReconnect': reconnectMapLib(); return true;
    case 'hoodNew': newHood(); return true;
    case 'hoodOpen': openHoodMap(id); return true;
    case 'hoodRename': renameHoodMap(id); return true;
    case 'hoodDel': deleteHoodMap(id); return true;
    case 'hoodAdd': addHoodMap(id); return true;
    case 'hoodSave': Promise.all([flushMode('explore'), flushMode('combat')]).then(r => toast(r.every(Boolean) ? `Saved ${state.hood.name}.` : 'Some maps could not be saved.')); return true;
  }
  return false;
}
function hoodSelect(k, v, el) {
  if (k === 'hood') { if (v === '__new') { el.value = state.hood && state.hood.name || ''; newHood(); } else if (v === '__close') closeHood(); else if (v) openHood(v); return true; }
  if (k === 'hoodMap') { if (v === '__battle' || v === '__boss') { el.value = state.hood[state.mode] || ''; addHoodMap(v.slice(2)); } else openHoodMap(v); return true; }
  return false;
}


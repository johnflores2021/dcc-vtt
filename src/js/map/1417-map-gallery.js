/* ---------- v.0200–0203 (GM request): 🗺 Map library gallery — thumbnail per map, Import onto the current board ---------- */
const mapThumbs = new Map(), mapFiles = new Map(); // 'Folder/file' → thumbnail data URL / the map file (this visit only)
async function libMap(folder, file) { const k = folder + '/' + file; if (!mapFiles.has(k)) mapFiles.set(k, await mapLibrary.read(folder, file)); return mapFiles.get(k); }
async function mapThumb(folder, file) {
  const k = folder + '/' + file; if (mapThumbs.has(k)) return mapThumbs.get(k);
  let url = '';
  try {
    const d = await libMap(folder, file);
    if (d && d.image) url = await new Promise(res => { const im = new Image(); im.onload = () => { const W = 320, s = W / im.naturalWidth, c = document.createElement('canvas'); c.width = W; c.height = Math.round(im.naturalHeight * s);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .8)); }; im.onerror = () => res(''); im.src = d.image; });
  } catch (e) { url = null; }
  mapThumbs.set(k, url); return url;
}
async function openMapGallery() {
  const board = state.mode === 'explore' ? 'Explore' : 'Battle';
  openModal(`<div class="g-k">🗺️ MAP LIBRARY · ${esc(mapsRepo())}</div><h2 class="g-t">Import a map</h2>
    <div class="muted small">Import replaces the <b>${board}</b> board's art, grid, walls, doors, lights and props. Your tokens and mobs stay. Undo puts the old board back.</div>
    <div id="galBody" class="muted" style="margin-top:8px">Loading…</div>`);
  $('#modal .mdl-card').classList.add('galCard'); mapThumbs.clear(); mapFiles.clear();
  let folders = [], idx = {};
  try { folders = await mapLibrary.folders(); await Promise.all(folders.map(async f => { try { idx[f] = await mapLibrary.read(f, 'neighborhood.json'); } catch (e) {} })); }
  catch (e) { const b = document.getElementById('galBody'); if (b) b.textContent = 'Couldn’t reach the map library: ' + (e.message || e); return; }
  const body = document.getElementById('galBody'); if (!body) return; body.classList.remove('muted');
  body.innerHTML = !folders.length ? '<div class="muted">No maps in the library yet.</div>' : folders.map(f => {
    const maps = (idx[f] && idx[f].maps) || [];
    return `<div class="galHood"><div class="galHead"><b>${esc(f)}</b></div><div class="galGrid">${maps.map(m => `<div class="galCard1"><div class="galImg" data-hood="${esc(f)}" data-file="${esc(m.file)}"><span class="muted small">loading…</span></div>
      <div class="row small" style="gap:6px;align-items:center"><span class="grow" title="${esc(m.name)}">${esc(m.name)}</span><button class="sm pri" data-act="galImport" data-id="${esc(f)}|${esc(m.file)}|${esc(m.name)}">Import</button></div></div>`).join('') || '<div class="muted small">No maps.</div>'}</div></div>`;
  }).join('');
  for (const el of body.querySelectorAll('.galImg')) {
    if (!document.body.contains(el)) break;
    const u = await mapThumb(el.dataset.hood, el.dataset.file);
    if (u === null) { el.closest('.galCard1').remove(); continue; } // listed but the file isn't in the repo
    el.innerHTML = u ? `<img src="${u}" alt="">` : `<span class="muted small">${u === null ? 'Couldn’t load' : 'No map art'}</span>`;
  }
}
let importUndo = null; // { snap, img } so Undo also brings back the old picture
async function importLibMap(v) {
  const [folder, file, name] = String(v).split('|'), mode = state.mode, board = mode === 'explore' ? 'Explore' : 'Battle';
  if (state.combat.active && mode === 'combat' && !confirm('Combat is running. Import a new map onto the battle board anyway?')) return;
  if ((mapImage || (state.walls || []).length) && !confirm(`Import “${name}” onto the ${board} board? It replaces the board's art, walls, doors, lights and props. Undo brings the old board back.`)) return;
  let d; try { d = await libMap(folder, file); } catch (e) { return toast('🗺 ' + (e.message || e)); }
  closeModal();
  const mobs = state.tokens.filter(t => t.kind === 'mob' && sceneOf(t) === mode).map(t => JSON.parse(JSON.stringify(t)));
  const party = JSON.parse(JSON.stringify(state.party || {}));
  const prevImg = mapImage, snap = JSON.stringify(state);
  applyToMode(mode, { ...d, mobs, party: undefined, drops: d.drops || [] });
  state.party = party; pushUndo(snap); importUndo = { snap, img: prevImg, mode };
  log(`Imported map: ${name} (${folder}).`); sceneSwitched = true; commit(); fitView();
  toast(`🗺 Imported ${name} onto the ${board} board. Undo puts the old one back.`);
}
undo = (orig => function () {
  const top = undoStack[undoStack.length - 1], r = orig.apply(this, arguments);
  if (importUndo && top === importUndo.snap && state.mode === importUndo.mode) { mapImage = importUndo.img; importUndo = null; saveMap(); broadcast({ t: 'map', img: mapImage }); sceneSwitched = true; commit(); fitView(); }
  return r;
})(undo);
act = (orig => function (name, id) {
  if (name === 'galBrowse') { openMapGallery(); return; }
  if (name === 'galImport') { importLibMap(id); return; }
  return orig.apply(this, arguments);
})(act);

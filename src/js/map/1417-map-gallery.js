/* ---------- v.0200–0202 (GM request): 🗺 Browse maps — a gallery of every neighborhood in the repo with a thumbnail per map ----------
   Top bar → 🗺 (next to the neighborhood drop-down). Each card shows the map art (shrunk once, kept for the session) and
   Open puts it on screen: the neighborhood opens first if it isn't the current one. */
const mapThumbs = new Map(); // 'Hood/file' → data URL ('' = no art)
async function mapThumb(hood, file) {
  const k = hood + '/' + file; if (mapThumbs.has(k)) return mapThumbs.get(k);
  let url = '';
  try {
    const d = await mapLib.read(hood, file);
    if (d && d.image) url = await new Promise(res => { const im = new Image(); im.onload = () => { const W = 320, s = W / im.naturalWidth, c = document.createElement('canvas'); c.width = W; c.height = Math.round(im.naturalHeight * s);
      const g = c.getContext('2d'); g.drawImage(im, 0, 0, c.width, c.height);
      const m = d.map || d; if (m.cell > 0) { g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1; for (let x = (m.offX || 0) * s; x < c.width; x += m.cell * s) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, c.height); g.stroke(); } for (let y = (m.offY || 0) * s; y < c.height; y += m.cell * s) { g.beginPath(); g.moveTo(0, y); g.lineTo(c.width, y); g.stroke(); } }
      res(c.toDataURL('image/jpeg', .8)); }; im.onerror = () => res(''); im.src = d.image; });
  } catch (e) { url = null; }
  if (url !== null) mapThumbs.set(k, url); return url;
}
let galleryIdx = {}; // hood → its neighborhood.json
async function openMapGallery() {
  if (!mapLib) return toast('Maps are still loading…');
  openModal(`<div class="g-k">🗺️ MAPS · ${esc(mapsRepo())}</div><h2 class="g-t">Browse maps</h2><div id="galBody" class="muted">Loading neighborhoods…</div>`);
  $('#modal .mdl-card').classList.add('galCard');
  await refreshHoods(); galleryIdx = {}; if (mapLib.fresh) mapLib.fresh(); mapThumbs.clear(); // always what's in the repo now
  await Promise.all(hoodList.map(async n => { try { galleryIdx[n] = await mapLib.read(n, HOOD_FILE); } catch (e) {} }));
  const body = document.getElementById('galBody'); if (!body) return;
  const cur = state.hood || {}, lock = state.combat.active;
  body.classList.remove('muted');
  if (lock) body.insertAdjacentHTML('beforebegin', `<div class="g-env" style="margin:6px 0">⚔ Combat is running. Opening a map ends combat first.</div>`);
  body.innerHTML = !hoodList.length ? `<div class="muted">No neighborhoods in the repo yet. Use “+ New neighborhood…” in the top bar.</div>` : hoodList.map(n => {
    const idx = galleryIdx[n] || {}, maps = idx.maps || [];
    return `<div class="galHood"><div class="galHead"><b>${esc(n)}</b>${idx.floor ? ` <span class="muted small">· Floor ${esc(idx.floor)}</span>` : ''}${cur.name === n ? ' <span class="slotTag s-explore">open</span>' : ''}</div>
      <div class="galGrid">${maps.map(m => { const on = cur.name === n && cur[modeOfSlot(m.slot)] === m.id && modeOfSlot(m.slot) === state.mode;
        return `<div class="galCard1 ${on ? 'on' : ''}"><div class="galImg" data-hood="${esc(n)}" data-file="${esc(m.file)}"><span class="muted small">loading…</span></div>
          <div class="row small" style="gap:6px;align-items:center"><span class="slotTag s-${m.slot}">${HOOD_SLOT[m.slot] || m.slot}</span><span class="grow" title="${esc(m.name)}">${esc(m.name)}</span>
          ${on ? `<span class="muted">on screen</span><button class="sm" data-act="galReload" data-id="${esc(n)}|${esc(m.id)}" title="Throw away the changes on screen and load the saved copy from the repo">↻ Reload</button>` : `<button class="sm pri" data-act="galOpen" data-id="${esc(n)}|${esc(m.id)}" ${lock ? 'title="Combat is running: this ends it first"' : ''}>Open</button>`}</div></div>`; }).join('') || '<div class="muted small">No maps yet.</div>'}</div></div>`;
  }).join('');
  for (const el of body.querySelectorAll('.galImg')) { // one at a time, top to bottom
    if (!document.body.contains(el)) break;
    const u = await mapThumb(el.dataset.hood, el.dataset.file);
    el.innerHTML = u ? `<img src="${u}" alt="">` : `<span class="muted small">${u === null ? 'Not saved yet (blank map)' : 'No map art'}</span>`;
  }
}
async function galleryOpen(v) { // v.0201: never fails silently
  const [hood, id] = String(v).split('|');
  if (state.combat.active) { if (!confirm('Combat is running. End combat and open this map?')) return; act('endCombat'); }
  closeModal(); hoodBusy = false; // a stuck earlier load never blocks the gallery
  toast(`🗺 Opening ${hood}…`);
  try {
    if (!state.hood || state.hood.name !== hood) {
      if (state.hood && state.hood.name) { // save the current one; if that fails, ask instead of quietly stopping
        const ok = (await flushMode('explore')) && (await flushMode('combat'));
        if (!ok) { if (!confirm(`Couldn't save ${state.hood.name} before switching (${hoodNote || 'GitHub refused'}). Open ${hood} anyway? Unsaved changes to ${state.hood.name} are lost.`)) return; mapLib.drop && mapLib.drop(); state.hood = { name: '', maps: [] }; }
        else state.hood = { name: '', maps: [] }; // already saved: openHood won't need to save again
      } else if (mapImage || state.walls.length || state.tokens.some(t => t.kind === 'mob')) {
        if (!confirm(`Open ${hood}? It replaces the map and mobs on screen.`)) return;
        mapImage = null; state.walls = []; state.tokens = state.tokens.filter(t => t.kind !== 'mob'); // so openHood doesn't ask again
      }
      await openHood(hood);
      if (!state.hood || state.hood.name !== hood) return toast(`🗺 Couldn't open ${hood}${hoodNote ? ': ' + hoodNote : '.'}`);
    }
    const e = hoodEntry(id); if (!e) return toast(`🗺 That map isn't in ${hood} any more.`);
    if (!(state.hood[modeOfSlot(e.slot)] === id && modeOfSlot(e.slot) === state.mode)) await openHoodMap(id);
    toast(`🗺 ${hood}: ${e.name}`);
  } catch (x) { hoodBusy = false; toast(`🗺 Couldn't open ${hood}: ${x && x.message || x}`); renderBoard(); }
}
hoodChip = (orig => function () {
  const h = orig.apply(this, arguments); if (!h || !mapLib) return h;
  return h.replace('<span class="muted small">Maps</span>', '<button class="sm pri" data-act="galBrowse" title="Browse every map with a preview">🗺 Browse</button>');
})(hoodChip);
hoodSection = (orig => function () { return orig.apply(this, arguments).replace('<button class="sm" data-act="mapsRepo"', '<button class="sm pri" data-act="galBrowse">🗺 Browse maps</button><button class="sm" data-act="mapsRepo"'); })(hoodSection);
// keep thumbnails fresh after a save
flushMode = (orig => async function (mode) { const r = await orig.apply(this, arguments); try { const e = hoodEntry(state.hood && state.hood[mode]); if (e) mapThumbs.delete(state.hood.name + '/' + e.file); } catch (x) {} return r; })(flushMode);
act = (orig => function (name, id) {
  if (name === 'galBrowse') { openMapGallery(); return; }
  if (name === 'galOpen') { galleryOpen(id); return; }
  if (name === 'galReload') { // v.0202: load the saved copy again without saving what's on screen over it
    const [hood, mid] = String(id).split('|'), e = hoodEntry(mid); if (!e) return galleryOpen(id);
    if (!confirm(`Reload ${e.name} from the repo? Changes on screen that haven't been saved are thrown away.`)) return;
    if (mapLib.forget) mapLib.forget(hood, e.file); clearTimeout(hoodSaveT); state.hood[modeOfSlot(e.slot)] = null; closeModal(); openHoodMap(mid); return; }
  return orig.apply(this, arguments);
})(act);

// v.0202: clearing the board unlinks the screen from the saved map, so the blank board never autosaves over the file
act = (orig => function (name) {
  if (name !== 'clearMap' && name !== 'clearImageOnly') return orig.apply(this, arguments);
  const mode = state.mode, e = hoodOn() && hoodEntry(state.hood[mode]), before = mapImage, nW = (state.walls || []).length;
  const r = orig.apply(this, arguments);
  if (e && (mapImage !== before || (state.walls || []).length !== nW)) {
    clearTimeout(hoodSaveT); if (mapLib.forget) mapLib.forget(state.hood.name, e.file);
    state.hood[mode] = null; commit();
    toast(`🗺 ${e.name} in the repo is untouched. This board isn't linked to it any more: 🗺 Browse → Open to load it again, or Map ▾ → 💾 Save map on screen as… to keep the new one.`);
  }
  return r;
})(act);

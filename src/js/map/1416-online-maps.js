/* ---------- v.0196 (GM request): ☁️ neighborhoods and combat maps saved online in a GitHub repo ----------
   v.0197 (GM request): by default the app's own repo, johnflores2021/dcc-vtt (folder maps/). That repo is PUBLIC: anyone
   with the link can download what's saved there, so keep licensed / personal-use map art (e.g. Forgotten Adventures)
   in the maps folder, or point ⚙ at a private repo.
   Same neighborhoods as the maps folder (explore map + battle maps + boss room, each with art, walls, lights, props, fog,
   mobs…), but kept in a private repo (default johnflores2021/dcc-vtt-maps, folder maps/<Neighborhood>/) so any PC can open
   them and nobody else can download the art. Players never need it: the GM's app sends the map to the TV / decks as before.
   • Map tab → Neighborhoods → ☁️ Use online maps (or the top bar's Maps chip). It uses the same GitHub token as the crawler
     roster (🔑 on the Crawlers tab); that token needs Contents: Read and write on the maps repo too.
   • Saving: changes go up about 15 s after you stop editing a map (one commit per map, nothing if it didn't change),
     right away when you switch maps or press Save now. 💻 Use the maps folder switches back to the folder on this PC.
   • ⬆ Copy a local neighborhood online: while the folder is connected, pick one and it's copied to the repo. */
const MAPS_REPO_KEY = 'dccvtt.maps.repo', MAPS_ONLINE_KEY = 'dccvtt.maps.online';
const mapsRepo = () => { try { return localStorage.getItem(MAPS_REPO_KEY) || 'johnflores2021/dcc-vtt'; } catch (e) { return 'johnflores2021/dcc-vtt'; } }; // v.0197: the app's own repo (public) unless ⚙ picks another
const ghPathEnc = p => p.split('/').map(encodeURIComponent).join('/');
function ghMapLib(repo) {
  const base = `https://api.github.com/repos/${repo}`, shas = new Map(), cache = new Map(), pend = new Map(), last = new Map();
  const H = (raw) => ({ ...ghHeaders(true), ...(raw ? { Accept: 'application/vnd.github.raw' } : {}) });
  const why = async r => { let b = null; try { b = await r.json(); } catch (e) {} return r.status === 404 ? `The maps repo ${repo} wasn't found, or the token can't see it.` : ghWhy(r, b); };
  const put = async (path, text) => {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (!shas.has(path)) { const m = await fetch(`${base}/contents/${ghPathEnc(path)}?ref=main&t=${Date.now()}`, { headers: H(), cache: 'no-store' }); if (m.ok) shas.set(path, (await m.json()).sha); }
      const body = { message: `Save ${path} (from the GM app)`, branch: 'main', content: ghB64(text) }; if (shas.get(path)) body.sha = shas.get(path);
      const r = await fetch(`${base}/contents/${ghPathEnc(path)}`, { method: 'PUT', headers: { ...H(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (r.ok) { const j = await r.json(); shas.set(path, j.content && j.content.sha); last.set(path, text); return; }
      if ((r.status === 409 || r.status === 422) && attempt === 0) { shas.delete(path); continue; }
      throw new Error(await why(r));
    }
  };
  const flushOne = async path => { const p = pend.get(path); if (!p) return; pend.delete(path); clearTimeout(p.t); if (last.get(path) === p.text) return; await put(path, p.text); };
  return {
    kind: 'github', repo, root: { name: `☁️ ${repo}` },
    async list() {
      const r = await fetch(`${base}/git/trees/main?recursive=1&t=${Date.now()}`, { headers: H(), cache: 'no-store' });
      if (r.status === 404 || r.status === 409) { const t = await fetch(base, { headers: H() }); if (!t.ok) throw new Error(await why(t)); return []; } // empty repo
      if (!r.ok) throw new Error(await why(r));
      const out = [];
      for (const n of (await r.json()).tree || []) { if (n.type !== 'blob') continue; const m = /^maps\/([^/]+)\/(.+)$/.exec(n.path); if (!m) continue; shas.set(n.path, n.sha); if (m[2] === HOOD_FILE) out.push(m[1]); }
      return out.sort();
    },
    async read(folder, file) {
      const path = `maps/${folder}/${file}`; if (pend.has(path)) return JSON.parse(pend.get(path).text); if (cache.has(path)) return JSON.parse(cache.get(path));
      const r = await fetch(`${base}/contents/${ghPathEnc(path)}?ref=main&t=${Date.now()}`, { headers: H(true), cache: 'no-store' });
      if (!r.ok) throw new Error(await why(r));
      const text = await r.text(); cache.set(path, text); last.set(path, text); return JSON.parse(text);
    },
    async write(folder, file, obj) { // small files (the index) go now; map files wait ~15 s for more changes
      const path = `maps/${folder}/${file}`, text = JSON.stringify(obj); cache.set(path, text);
      if (last.get(path) === text) return;
      if (file === HOOD_FILE || this.now) { pend.delete(path); return put(path, text); }
      const p = pend.get(path); if (p) clearTimeout(p.t);
      const e = { text, t: setTimeout(() => flushOne(path).catch(err => { hoodNote = String(err.message || err); toast('☁️ ' + hoodNote); renderBoard(); }), 15000) };
      pend.set(path, e);
    },
    async flush() { for (const path of [...pend.keys()]) await flushOne(path); },
    async remove(folder, file) {
      const path = `maps/${folder}/${file}`; pend.delete(path); cache.delete(path);
      if (!shas.has(path)) { const m = await fetch(`${base}/contents/${ghPathEnc(path)}?ref=main`, { headers: H() }); if (!m.ok) return; shas.set(path, (await m.json()).sha); }
      const r = await fetch(`${base}/contents/${ghPathEnc(path)}`, { method: 'DELETE', headers: { ...H(), 'Content-Type': 'application/json' }, body: JSON.stringify({ message: `Delete ${path} (from the GM app)`, branch: 'main', sha: shas.get(path) }) });
      if (!r.ok) throw new Error(await why(r)); shas.delete(path); last.delete(path);
    },
    pending() { return pend.size; }
  };
}
let localMapLib = null; // the folder lib, kept so we can switch back and copy from it
async function useOnlineMaps(ask) {
  if (!ghToken()) { toast('☁️ Connect GitHub first: 🔑 on the Crawlers tab (the token also needs access to the maps repo).'); if (typeof ghConnect === 'function') ghConnect(); return; }
  let repo = mapsRepo();
  if (ask) { const v = prompt('Private GitHub repo for maps (owner/name):', repo); if (!v) return; repo = v.trim(); try { localStorage.setItem(MAPS_REPO_KEY, repo); } catch (e) {} }
  if (mapLib && mapLib.kind !== 'github') localMapLib = mapLib;
  const lib = ghMapLib(repo);
  try { hoodList = await lib.list(); } catch (e) { toast('☁️ ' + (e.message || e)); return; }
  if (state.hood && state.hood.name) { try { await flushMode('explore'); await flushMode('combat'); } catch (e) {} closeHood(); }
  mapLib = lib; mapLibState = 'ready'; hoodNote = '';
  try { localStorage.setItem(MAPS_ONLINE_KEY, '1'); } catch (e) {}
  toast(`☁️ Online maps: ${repo} · ${hoodList.length} neighborhood${hoodList.length === 1 ? '' : 's'}.`); renderBoard(); renderSide();
}
async function useLocalMaps() {
  if (mapLib && mapLib.kind === 'github') { try { await mapLib.flush(); } catch (e) { toast('☁️ ' + (e.message || e)); } }
  if (state.hood && state.hood.name) closeHood();
  try { localStorage.removeItem(MAPS_ONLINE_KEY); } catch (e) {}
  mapLib = null; mapLibState = 'none'; hoodList = [];
  if (localMapLib) { mapLib = localMapLib; await restoreMapLib(); } else await restoreMapLib();
  renderBoard(); renderSide();
}
async function copyHoodOnline(name) { // from the maps folder to the repo
  const src = localMapLib || (mapLib && mapLib.kind !== 'github' ? mapLib : null); if (!src) return toast('Connect the maps folder first (💻 Use the maps folder).');
  if (!ghToken()) return toast('☁️ Connect GitHub first (🔑 on the Crawlers tab).');
  const dst = ghMapLib(mapsRepo()); dst.now = true;
  try {
    const idx = await src.read(name, HOOD_FILE); let n = 0;
    for (const e of idx.maps || []) { let d = null; try { d = await src.read(name, e.file); } catch (x) { continue; } toast(`☁️ Copying ${e.name}…`); await dst.write(name, e.file, d); n++; }
    idx.maps = (idx.maps || []).filter(e => true); await dst.write(name, HOOD_FILE, idx);
    toast(`☁️ ${name} copied online (${n} map${n === 1 ? '' : 's'}).`);
    if (mapLib && mapLib.kind === 'github') { hoodList = await mapLib.list(); renderSide(); }
  } catch (e) { toast('☁️ ' + (e.message || e)); }
}
// switching maps / Save now: anything waiting goes up first
flushMode = (orig => async function (mode) { const r = await orig.apply(this, arguments); if (mapLib && mapLib.kind === 'github' && mapLib.flush && !hoodAutosaving) { try { await mapLib.flush(); } catch (e) { hoodNote = String(e.message || e); toast('☁️ ' + hoodNote); return false; } } return r; })(flushMode);
let hoodAutosaving = false;
hoodAutosave = function () { // the timed save: online map files then wait their ~15 s instead of going up right away
  if (!hoodOn() || hoodBusy) return; clearTimeout(hoodSaveT);
  hoodSaveT = setTimeout(() => { hoodAutosaving = true; Promise.resolve(flushMode(state.mode)).finally(() => { hoodAutosaving = false; }); }, 2500);
};
// on start: reopen the online library if that's what was used last
restoreMapLib = (orig => async function () {
  let online = false; try { online = localStorage.getItem(MAPS_ONLINE_KEY) === '1'; } catch (e) {}
  if (!online || IS_PLAYER) return orig.apply(this, arguments);
  try { const root = await idbGet('maps'); if (root) localMapLib = dirLib(root); } catch (e) {}
  if (!ghToken()) return orig.apply(this, arguments);
  const lib = ghMapLib(mapsRepo()); try { hoodList = await lib.list(); mapLib = lib; mapLibState = 'ready'; } catch (e) { hoodNote = String(e.message || e); return orig.apply(this, arguments); }
  renderBoard(); if (tab === 'map') renderSide();
})(restoreMapLib);
// buttons: Map tab and the top bar chip
hoodSection = (orig => function () {
  const h = orig.apply(this, arguments), online = mapLib && mapLib.kind === 'github';
  const pend = online && mapLib.pending ? mapLib.pending() : 0;
  const box = `<div class="row small" style="margin-top:6px;gap:6px;flex-wrap:wrap">${online
    ? `<span class="muted grow">☁️ Online: <b>${esc(mapLib.repo)}</b>${pend ? ` · ${pend} change${pend > 1 ? 's' : ''} waiting to save` : ''}</span><button class="sm" data-act="mapsLocal">💻 Use the maps folder</button>`
    : `<span class="muted grow">Or keep them online in the app's GitHub repo (any PC; the repo is public, so not for licensed map art).</span><button class="sm pri" data-act="mapsOnline">☁️ Use online maps</button>`}
    <button class="sm" data-act="mapsRepo" title="Which private repo to use">⚙</button></div>
    ${localMapLib || (mapLib && mapLib.kind !== 'github') ? `<div class="row small" style="gap:6px"><select class="sm grow" id="copyHoodSel"><option value="">⬆ Copy a neighborhood from the folder…</option></select><button class="sm" data-act="mapsCopy">Copy online</button></div>` : ''}`;
  setTimeout(async () => { const s = document.getElementById('copyHoodSel'), src = localMapLib || (mapLib && mapLib.kind !== 'github' ? mapLib : null); if (!s || !src || s.dataset.filled) return; s.dataset.filled = '1'; try { (await src.list()).forEach(n => s.insertAdjacentHTML('beforeend', `<option value="${esc(n)}">${esc(n)}</option>`)); } catch (e) {} }, 0);
  return h.replace(/<\/div>\s*$/, box + '</div>');
})(hoodSection);
hoodChip = (orig => function () {
  const h = orig.apply(this, arguments); if (IS_PLAYER) return h;
  if (!mapLib) return h.replace('Choose maps folder</button>', 'Choose maps folder</button><button class="sm" data-act="mapsOnline" title="Neighborhoods saved in a private GitHub repo">☁️ Online</button>');
  return mapLib.kind === 'github' ? h.replace('<div class="pchip tools gm hoodChip">', '<div class="pchip tools gm hoodChip"><span title="Online maps: ' + esc(mapLib.repo) + '">☁️</span>') : h;
})(hoodChip);
act = (orig => function (name, id) {
  if (name === 'mapsOnline') { useOnlineMaps(false); return; }
  if (name === 'mapsLocal') { useLocalMaps(); return; }
  if (name === 'mapsRepo') { const v = prompt('Private GitHub repo for maps (owner/name):', mapsRepo()); if (v) { try { localStorage.setItem(MAPS_REPO_KEY, v.trim()); } catch (e) {} if (mapLib && mapLib.kind === 'github') useOnlineMaps(false); else renderSide(); } return; }
  if (name === 'mapsCopy') { const s = document.getElementById('copyHoodSel'); if (!s || !s.value) return toast('Pick a neighborhood to copy.'); copyHoodOnline(s.value); return; }
  return orig.apply(this, arguments);
})(act);
window.addEventListener('beforeunload', e => { if (mapLib && mapLib.kind === 'github' && mapLib.pending && mapLib.pending()) { mapLib.flush(); e.preventDefault(); e.returnValue = ''; } });

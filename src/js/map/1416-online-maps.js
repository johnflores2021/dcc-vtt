/* ---------- v.0196–0199 (GM request): neighborhoods and their maps live in the app's GitHub repo, folder maps/ ----------
   v.0199: no more "Choose maps folder" / ☁️ Online switch. The GM app always uses maps/<Neighborhood>/ in the repo
   (johnflores2021/dcc-vtt by default; ⚙ on the Map tab can point at another repo). Top bar: Neighborhood ▾ + Map ▾ + 💾.
   • Opening maps works on any PC with no setup (the repo is public, so keep licensed map art out of it).
   • Saving needs the GitHub token from the Crawlers tab (🔑 Connect, Contents: Read and write). Changes go up about
     15 s after you stop editing, right away on 💾 / switching maps. Players never need it: the GM's app sends the map. */
const MAPS_REPO_KEY = 'dccvtt.maps.repo', MAPS_ONLINE_KEY = 'dccvtt.maps.online';
const mapsRepo = () => { try { return localStorage.getItem(MAPS_REPO_KEY) || 'johnflores2021/dcc-vtt'; } catch (e) { return 'johnflores2021/dcc-vtt'; } }; // v.0197: the app's own repo (public) unless ⚙ picks another
const ghPathEnc = p => p.split('/').map(encodeURIComponent).join('/');
function ghMapLib(repo) {
  const base = `https://api.github.com/repos/${repo}`, shas = new Map(), cache = new Map(), pend = new Map(), last = new Map();
  const H = (raw) => ({ ...ghHeaders(true), ...(raw ? { Accept: 'application/vnd.github.raw' } : {}) });
  const why = async r => { let b = null; try { b = await r.json(); } catch (e) {} return r.status === 404 ? `The maps repo ${repo} wasn't found, or the token can't see it.` : ghWhy(r, b); };
  const put = async (path, text) => {
    if (!ghToken()) throw new Error('Not saved: connect GitHub to save maps (Crawlers tab → 🔑 Connect).');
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
      const r = ghToken() ? await fetch(`${base}/contents/${ghPathEnc(path)}?ref=main&t=${Date.now()}`, { headers: H(true), cache: 'no-store' })
        : await fetch(`https://raw.githubusercontent.com/${repo}/main/${ghPathEnc(path)}`, { cache: 'no-store' });
      if (!r.ok) throw new Error(await why(r));
      const text = await r.text(); cache.set(path, text); last.set(path, text); return JSON.parse(text);
    },
    async write(folder, file, obj) { // small files (the index) go now; map files wait ~15 s for more changes
      const path = `maps/${folder}/${file}`, text = JSON.stringify(obj); cache.set(path, text);
      if (last.get(path) === text || !ghToken()) return; // read-only PC: kept here, the 💾🔒 button says why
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
    pending() { return pend.size; },
    drop() { for (const p of pend.values()) clearTimeout(p.t); pend.clear(); },
    forget(folder, file) { const path = `maps/${folder}/${file}`, p = pend.get(path); if (p) clearTimeout(p.t); pend.delete(path); cache.delete(path); },
    fresh() { for (const k of [...cache.keys()]) if (!pend.has(k)) cache.delete(k); } // re-read from the repo next time
  };
}
function useRepoMaps() { // the one and only maps library
  if (IS_PLAYER) return;
  mapLib = ghMapLib(mapsRepo()); mapLibState = 'ready';
  return refreshHoods().then(() => { renderBoard(); if (tab === 'map') renderSide(); });
}
// switching maps / Save now: anything waiting goes up first
flushMode = (orig => async function (mode) { const r = await orig.apply(this, arguments); if (mapLib && mapLib.kind === 'github' && mapLib.flush && !hoodAutosaving) { try { await mapLib.flush(); } catch (e) { hoodNote = String(e.message || e); toast('☁️ ' + hoodNote); return false; } } return r; })(flushMode);
let hoodAutosaving = false;
hoodAutosave = function () { // the timed save: online map files then wait their ~15 s instead of going up right away
  if (!hoodOn() || hoodBusy) return; clearTimeout(hoodSaveT);
  hoodSaveT = setTimeout(() => { hoodAutosaving = true; Promise.resolve(flushMode(state.mode)).finally(() => { hoodAutosaving = false; }); }, 2500);
};
// on start: always the repo
restoreMapLib = async function () { if (IS_PLAYER) return; try { localStorage.removeItem(MAPS_ONLINE_KEY); } catch (e) {} await useRepoMaps(); };
connectMapLib = reconnectMapLib = useRepoMaps;
const hoodPending = () => mapLib && mapLib.pending ? mapLib.pending() : 0;
function saveHoodNow() {
  if (!hoodOn()) return toast('Open or start a neighborhood first.');
  if (!ghToken()) { toast('💾 Saving maps needs GitHub: Crawlers tab → ☁️ GitHub crawlers → 🔑 Connect.'); return; }
  clearTimeout(hoodSaveT); toast(`💾 Saving ${state.hood.name}…`);
  Promise.all([flushMode('explore'), flushMode('combat')]).then(r => { toast(r.every(Boolean) ? `💾 Saved ${state.hood.name} to the repo.` : 'Some maps could not be saved.'); renderBoard(); });
}
async function saveMapAs() { // the map on screen, copied into a new map of this neighborhood
  if (!hoodOn()) return toast('Open or start a neighborhood first.');
  const slot = state.mode === 'explore' ? 'explore' : (hoodEntry(state.hood.combat) || {}).slot === 'boss' ? 'boss' : 'battle';
  const name = (prompt('Save the map on screen as (name):', (hoodEntry(state.hood[state.mode]) || {}).name + ' copy') || '').trim(); if (!name) return;
  const kind = slot === 'explore' ? 'battle' : slot; // a neighborhood has one explore map; a copy of it becomes a battle map
  let file = `${kind}-${fileSlug(name)}.json`; while (state.hood.maps.some(m => m.file === file)) file = file.replace(/\.json$/, '-2.json');
  const e = { id: uid(), slot: kind, name, file }, d = captureMode(state.mode); d.name = name; d.slot = kind;
  try { await flushMode(state.mode); state.hood.maps.push(e); await writeHoodIndex(); await mapLib.write(state.hood.name, file, d); await mapLib.flush(); }
  catch (x) { toast('💾 ' + (x.message || x)); }
  if (kind !== 'explore' && state.mode === 'combat') { state.hood.combat = e.id; log(`Saved the map as ${name}.`); }
  commit(); renderBoard();
}
hoodSection = function () { // Map tab
  const h = state.hood || {}, pend = hoodPending(), tok = !!ghToken();
  const foot = `<div class="muted small" style="margin-top:6px">Saved in the repo <b>${esc(mapsRepo())}</b> → maps/${esc(h.name || '<Neighborhood>')}/. ${tok ? `Changes go up about 15 s after you stop editing${pend ? ` · <b>${pend} waiting</b>` : ''}.` : `<span class="bad">Read-only on this PC: connect GitHub (Crawlers tab → 🔑) to save.</span>`} The repo is public.</div>
    <div class="row small" style="gap:6px;margin-top:4px"><span class="grow"></span><button class="sm" data-act="mapsRepo" title="Use a different repo for maps">⚙ Repo</button></div>`;
  if (!h.name) return `<div class="sec"><h3>Neighborhoods</h3><div class="muted small">${hoodList.length} neighborhood${hoodList.length === 1 ? '' : 's'} in the repo. Pick one from the drop-down on the top bar, or start a new one: the maps on screen become its explore map and first battle map.</div>
    <div class="row" style="margin-top:6px"><button class="sm pri" data-act="hoodNew">New neighborhood</button></div>${foot}</div>`;
  return `<div class="sec"><h3>Neighborhood: ${esc(h.name)}</h3>
    ${h.maps.map(m => { const open = h[modeOfSlot(m.slot)] === m.id; return `<div class="row hoodRow"><span class="slotTag s-${m.slot}">${HOOD_SLOT[m.slot]}</span><span class="grow">${esc(m.name)}${open ? ` <span class="muted">· ${modeOfSlot(m.slot) === state.mode ? 'on screen' : 'ready in ' + (m.slot === 'explore' ? 'Explore' : 'Combat')}</span>` : ''}</span>
      ${open ? '' : `<button class="sm" data-act="hoodOpen" data-id="${m.id}">Open</button>`}<button class="sm" data-act="hoodRename" data-id="${m.id}" title="Rename">✎</button>${m.slot !== 'explore' && !open ? `<button class="sm warn" data-act="hoodDel" data-id="${m.id}" title="Delete">✕</button>` : ''}</div>`; }).join('')}
    <div class="row"><button class="sm" data-act="hoodAdd" data-id="battle">+ Battle map</button><button class="sm" data-act="hoodAdd" data-id="boss">+ Boss room</button><button class="sm" data-act="mapSaveAs">Save as new map…</button><span class="grow"></span><button class="sm pri" data-act="hoodSaveNow">💾 Save now</button></div>${foot}</div>`;
};
hoodChip = function () { // top bar: Maps [Neighborhood ▾] [Map ▾] 💾
  if (IS_PLAYER) return '';
  if (!mapLib) return `<div class="pchip tools gm">Maps <span class="muted small">loading…</span></div>`;
  const h = state.hood || {}, lock = state.combat.active, cur = h[state.mode], pend = hoodPending(), tok = !!ghToken();
  const opt = (v, l, sel) => `<option value="${esc(v)}" ${sel ? 'selected' : ''}>${esc(l)}</option>`;
  return `<div class="pchip tools gm hoodChip"><span class="muted small">Maps</span>
    <select class="sm" data-pbsel="hood" title="${lock ? 'End combat to change neighborhoods' : 'Neighborhood (saved in the repo, maps/)'}" ${lock ? 'disabled' : ''}>
      ${h.name ? '' : opt('', 'Neighborhood…', true)}${hoodList.map(n => opt(n, n, n === h.name)).join('')}${h.name && !hoodList.includes(h.name) ? opt(h.name, h.name, true) : ''}
      <option value="__new">+ New neighborhood…</option>${h.name ? '<option value="__close">Close neighborhood</option>' : ''}</select>
    <select class="sm" data-pbsel="hoodMap" title="${lock ? 'End combat to change maps' : 'Map in this neighborhood'}" ${lock || !h.name ? 'disabled' : ''}>
      ${h.name && !cur ? opt('', '— Board not saved —', true) : ''}${h.name ? (h.maps || []).map(m => opt(m.id, `${HOOD_SLOT[m.slot]}: ${m.name}`, m.id === cur)).join('') : opt('', 'Map…', true)}
      ${h.name ? '<option value="__saveas">💾 Save map on screen as…</option><option value="__battle">+ New battle map…</option><option value="__boss">+ New boss room…</option>' : ''}</select>
    ${h.name ? `<button class="sm ${pend ? 'pri' : ''}" data-act="hoodSaveNow" title="${tok ? (pend ? pend + ' change(s) waiting; save now' : 'Saved. Save now') : 'Read-only: connect GitHub on the Crawlers tab (🔑) to save maps'}">💾${tok ? '' : '🔒'}</button>` : ''}
    ${hoodNote ? `<span class="bad" title="${esc(hoodNote)}">⚠</span>` : ''}</div>`;
};
hoodSelect = (orig => function (k, v, el) {
  if (k === 'hoodMap' && v === '__saveas') { el.value = state.hood[state.mode] || ''; saveMapAs(); return true; }
  return orig.apply(this, arguments);
})(hoodSelect);
// the neighborhood list is read again whenever the drop-down is opened (a map saved from another PC shows up)
document.addEventListener('pointerdown', e => {
  const s = e.target.closest && e.target.closest('select[data-pbsel="hood"]'); if (!s || !mapLib || s.dataset.refreshing) return;
  s.dataset.refreshing = '1'; refreshHoods().then(() => { const have = new Set([...s.options].map(o => o.value)), add = hoodList.filter(n => !have.has(n));
    add.forEach(n => s.insertBefore(new Option(n, n), [...s.options].find(o => o.value === '__new') || null)); delete s.dataset.refreshing; });
}, true);
act = (orig => function (name, id) {
  if (name === 'hoodSaveNow' || name === 'hoodSave') { saveHoodNow(); return; }
  if (name === 'mapSaveAs') { saveMapAs(); return; }
  if (name === 'mapsRepo') { const v = prompt('GitHub repo for maps (owner/name):', mapsRepo()); if (v) { try { localStorage.setItem(MAPS_REPO_KEY, v.trim()); } catch (e) {} if (state.hood && state.hood.name) closeHood(); useRepoMaps(); } return; }
  return orig.apply(this, arguments);
})(act);
window.addEventListener('beforeunload', e => { if (hoodPending() && ghToken()) { mapLib.flush(); e.preventDefault(); e.returnValue = ''; } });
// a neighborhood with no explore map (like Test) opens straight onto its first battle map
openHood = (orig => async function (name) {
  const r = await orig.apply(this, arguments);
  try { const h = state.hood; if (h && h.name === name && !(h.maps || []).some(m => m.slot === 'explore') && (h.maps || []).length && state.mode === 'explore') await openHoodMap(h.combat || h.maps[0].id); } catch (e) {}
  return r;
})(openHood);

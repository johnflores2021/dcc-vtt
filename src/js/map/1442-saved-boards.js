/* ---------- v.0235 (GM request): 🏘 Saved boards — your own set-up boards, by neighborhood ----------
   Separate from the 🗺 Map library (which stays read-only). A saved board is a snapshot of the board you're on, exactly as
   you set it up: map art, grid, walls, doors, lights, props, traps, encounters, saferooms, fog, items on the ground and every
   Mob on it (stats, positions, hidden or not). Crawlers aren't part of it.
   They live in the repo under boards/<Neighborhood>/<board>.json, so they're there on any PC. Saving and deleting need the
   GitHub token (🔑, the same one Saved crawlers use); loading doesn't. You can keep as many versions of the same battle map
   as you like ("Bar fight", "Bar fight (ambush)", …), and saving under a name that already exists in that neighborhood
   overwrites it (the app asks first).
   🏘 Saved boards (top bar): pick a neighborhood and Load a board. It goes onto the Explore or Battle board it was saved
   from (and switches you there when you're not in combat). Undo puts the old board back. */
const BOARDS_DIR = 'boards';
const boardSlug = s => String(s || '').trim().replace(/[\\/:*?"<>|#%]+/g, '').replace(/\s+/g, ' ').slice(0, 60);
const savedBoards = { // { list: [{ hood, file, path, sha }], ref }
  ref: 'main', list: [],
  async refresh() {
    try { const c = await fetch(`https://api.github.com/repos/${GH.owner}/${GH.repo}/commits/${GH.branch}?t=${Date.now()}`, { headers: { ...ghHeaders(true), Accept: 'application/vnd.github.sha' }, cache: 'no-store' }); if (c.ok) this.ref = (await c.text()).trim() || GH.branch; } catch (e) {}
    const r = await fetch(`https://api.github.com/repos/${GH.owner}/${GH.repo}/git/trees/${this.ref}?recursive=1&t=${Date.now()}`, { headers: ghHeaders(true), cache: 'no-store' });
    if (!r.ok) { let b = null; try { b = await r.json(); } catch (e) {} throw new Error(ghWhy(r, b)); }
    this.list = [];
    for (const n of (await r.json()).tree || []) { const m = new RegExp(`^${BOARDS_DIR}/([^/]+)/([^/]+)\\.json$`).exec(n.path); if (n.type === 'blob' && m) this.list.push({ hood: m[1], file: m[2], path: n.path, sha: n.sha }); }
    this.list.sort((a, b) => a.hood.localeCompare(b.hood) || a.file.localeCompare(b.file));
    return this.list;
  },
  async read(e) {
    const r = await fetch(`https://raw.githubusercontent.com/${GH.owner}/${GH.repo}/${this.ref}/${ghPathEnc(e.path)}`, { cache: 'no-store' });
    if (!r.ok) throw new Error(`Couldn't load ${e.hood} / ${e.file} (${r.status}).`); return r.json();
  },
  async write(hood, name, data, sha) {
    const path = `${BOARDS_DIR}/${hood}/${name}.json`;
    const r = await fetch(`https://api.github.com/repos/${GH.owner}/${GH.repo}/contents/${ghPathEnc(path)}`, { method: 'PUT', headers: { ...ghHeaders(true), 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: `Save board: ${hood} / ${name} (from the GM app)`, branch: GH.branch, content: ghB64(JSON.stringify(data)), ...(sha ? { sha } : {}) }) });
    if (!r.ok) { let b = null; try { b = await r.json(); } catch (e) {} throw new Error(ghWhy(r, b)); }
    const j = await r.json(); if (j.commit && j.commit.sha) this.ref = j.commit.sha; return j;
  },
  async remove(e) {
    const r = await fetch(`https://api.github.com/repos/${GH.owner}/${GH.repo}/contents/${ghPathEnc(e.path)}`, { method: 'DELETE', headers: { ...ghHeaders(true), 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: `Delete board: ${e.hood} / ${e.file} (from the GM app)`, branch: GH.branch, sha: e.sha }) });
    if (!r.ok) { let b = null; try { b = await r.json(); } catch (x) {} throw new Error(ghWhy(r, b)); }
    const j = await r.json(); if (j.commit && j.commit.sha) this.ref = j.commit.sha;
  }
};
const sbFiles = new Map(), sbThumbs = new Map(); // path@sha → board file / thumbnail (this visit only)
let sbHood = '', sbBusy = '';
async function sbFile(e) { const k = e.path + '@' + e.sha; if (!sbFiles.has(k)) sbFiles.set(k, await savedBoards.read(e)); return sbFiles.get(k); }
async function sbThumb(e) {
  const k = e.path + '@' + e.sha; if (sbThumbs.has(k)) return sbThumbs.get(k);
  let url = '';
  try { const d = await sbFile(e); if (d && d.image) url = await new Promise(res => { const im = new Image(); im.onload = () => { const W = 320, s = W / im.naturalWidth, c = document.createElement('canvas'); c.width = W; c.height = Math.round(im.naturalHeight * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .8)); }; im.onerror = () => res(''); im.src = d.image; }); }
  catch (x) { url = null; }
  sbThumbs.set(k, url); return url;
}
function sbCapture(name) {
  if (!state.hood) state.hood = { name: '' };
  const mode = state.mode, d = captureMode(mode);
  return { ...d, app: 'dcc-vtt-board', v: 1, name, slot: mode === 'explore' ? 'explore' : 'battle', savedAt: Date.now(), version: APP_VERSION,
    mobs: JSON.parse(JSON.stringify(state.tokens.filter(t => t.kind === 'mob' && sceneOf(t) === mode))) };
}
function sbPaint() {
  const body = document.getElementById('sbBody'); if (!body) return;
  const hoods = [...new Set(savedBoards.list.map(e => e.hood))];
  if (!sbHood || !hoods.includes(sbHood)) sbHood = (state.hood && hoods.includes(state.hood.name) ? state.hood.name : hoods[0]) || '';
  const list = savedBoards.list.filter(e => e.hood === sbHood), board = state.mode === 'explore' ? 'Explore' : 'Battle';
  body.innerHTML = `<div class="sbSave"><b>💾 Save the ${board} board as it is now</b>
      <div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><input id="sbHoodIn" list="sbHoodList" placeholder="Neighborhood" value="${esc(sbHood)}" style="width:200px" autocomplete="off"><datalist id="sbHoodList">${hoods.map(h => `<option value="${esc(h)}">`).join('')}</datalist>
      <input id="sbName" class="grow" placeholder="Board name (e.g. Bar fight, ambush version)" autocomplete="off"><button class="pri" data-act="sbSave" ${sbBusy ? 'disabled' : ''}>${sbBusy === 'save' ? 'Saving…' : 'Save'}</button></div>
      <div class="muted small" style="margin-top:4px">Map, walls, doors, lights, props, traps, encounters, fog and every Mob on this board. Crawlers aren't included. Needs the GitHub token (🔑).</div></div>
    ${hoods.length ? `<div class="row chips" style="margin-top:10px">${hoods.map(h => `<button class="sm ${h === sbHood ? 'pri' : ''}" data-act="sbHood" data-id="${esc(h)}">🏘 ${esc(h)} <span class="muted">${savedBoards.list.filter(e => e.hood === h).length}</span></button>`).join('')}</div>
      <div class="galGrid" style="margin-top:8px">${list.map((e, i) => `<div class="galCard1"><div class="galImg" data-sbi="${savedBoards.list.indexOf(e)}"><span class="muted small">loading…</span></div>
        <div class="row small" style="gap:6px;align-items:center"><span class="grow" title="${esc(e.file)}"><b>${esc(e.file)}</b><br><span class="muted sbMeta" data-sbm="${savedBoards.list.indexOf(e)}"></span></span>
        <button class="sm pri" data-act="sbLoad" data-id="${savedBoards.list.indexOf(e)}">Load</button><button class="sm warn" data-act="sbDel" data-id="${savedBoards.list.indexOf(e)}" title="Delete this saved board">🗑</button></div></div>`).join('')}</div>`
      : '<div class="muted" style="margin-top:10px">No saved boards yet. Set a board up, then save it above.</div>'}`;
  (async () => { for (const el of body.querySelectorAll('[data-sbi]')) { if (!document.body.contains(el)) return; const e = savedBoards.list[+el.dataset.sbi]; if (!e) continue;
    const u = await sbThumb(e); el.innerHTML = u ? `<img src="${u}" alt="">` : `<span class="muted small">${u === null ? 'Couldn’t load' : 'No map art'}</span>`;
    const d = sbFiles.get(e.path + '@' + e.sha), m = body.querySelector(`[data-sbm="${el.dataset.sbi}"]`);
    if (d && m) m.textContent = `${d.slot === 'explore' ? 'Explore' : 'Battle'} · ${(d.mobs || []).length} Mob${(d.mobs || []).length === 1 ? '' : 's'}${d.savedAt ? ' · ' + new Date(d.savedAt).toLocaleDateString() : ''}`; } })();
}
async function openSavedBoards() {
  openModal(`<div class="g-k">🏘 SAVED BOARDS · ${esc(GH.owner + '/' + GH.repo)}/${BOARDS_DIR}</div><h2 class="g-t">Your set-up boards</h2>
    <div class="muted small">Boards you've set up and saved, by neighborhood. Separate from the 🗺 Map library, which never changes. Load puts a board back exactly as you saved it.</div>
    <div id="sbBody" class="muted" style="margin-top:8px">Loading…</div>`);
  $('#modal .mdl-card').classList.add('galCard');
  try { await savedBoards.refresh(); } catch (e) { const b = document.getElementById('sbBody'); if (b) b.textContent = 'Couldn’t reach GitHub: ' + (e.message || e); return; }
  const b = document.getElementById('sbBody'); if (b) b.classList.remove('muted'); sbPaint();
}
async function sbSave() {
  const hood = boardSlug(($('#sbHoodIn') || {}).value), name = boardSlug(($('#sbName') || {}).value);
  if (!hood) return toast('Type a neighborhood name.'); if (!name) return toast('Give the board a name.');
  if (!ghToken()) return ghConnect();
  const old = savedBoards.list.find(e => low(e.hood) === low(hood) && low(e.file) === low(name));
  if (old && !confirm(`“${old.file}” already exists in ${old.hood}. Overwrite it with this board?`)) return;
  sbBusy = 'save'; sbPaint();
  try { await savedBoards.write(old ? old.hood : hood, old ? old.file : name, sbCapture(name), old && old.sha); await savedBoards.refresh(); sbHood = old ? old.hood : hood; toast(`💾 Saved “${name}” in ${sbHood}.`); log(`💾 Saved board: ${sbHood} / ${name}.`); }
  catch (e) { toast('💾 ' + (e.message || e)); }
  finally { sbBusy = ''; sbPaint(); }
}
let sbUndo = null;
async function sbLoad(i) {
  const e = savedBoards.list[i]; if (!e) return;
  let d; try { d = await sbFile(e); } catch (x) { return toast('🏘 ' + (x.message || x)); }
  const mode = d.slot === 'explore' ? 'explore' : 'combat', board = mode === 'explore' ? 'Explore' : 'Battle';
  if (state.combat.active && !confirm(`Combat is running. Load “${e.file}” onto the ${board} board anyway? Every Mob on that board is replaced.`)) return;
  if (!state.combat.active && !confirm(`Load “${e.file}” (${e.hood}) onto the ${board} board? It replaces that board and its Mobs. Undo puts the old one back.`)) return;
  closeModal();
  const snap = JSON.stringify(state), prevImg = mapImage, prevMode = state.mode, party = JSON.parse(JSON.stringify(state.party || {}));
  if (mode !== state.mode && !state.combat.active) swapScene(mode);
  const oldTarget = mode === prevMode ? prevImg : (mapImages[mode] !== undefined ? mapImages[mode] : loadMapFor(mode));
  applyToMode(mode, { ...d, party: mode === 'explore' ? d.party : undefined, mobs: (d.mobs || []).map(t => ({ ...t, id: uid() })) });
  if (mode !== 'explore') state.party = party;
  state.hood = { ...(state.hood || {}), name: e.hood };
  pushUndo(snap); sbUndo = { snap, prevImg, oldTarget, mode: prevMode, target: mode };
  log(`🏘 Loaded board: ${e.hood} / ${e.file}.`); sceneSwitched = true; commit(); fitView();
  toast(`🏘 Loaded ${e.file} onto the ${board} board.`);
  return 'loaded'; // v.0263: tells the add-ons it went through (the log is capped at 80 lines, so it can't be checked there)
}
undo = (orig => function () {
  const top = undoStack[undoStack.length - 1], r = orig.apply(this, arguments);
  if (sbUndo && top === sbUndo.snap) { const u = sbUndo;
    if (u.target !== u.mode) { mapImages[u.target] = u.oldTarget; try { u.oldTarget ? localStorage.setItem(mapKey(u.target), u.oldTarget) : localStorage.removeItem(mapKey(u.target)); } catch (e) {} }
    if (state.mode === u.mode) { mapImage = u.prevImg; saveMap(); broadcast({ t: 'map', img: mapImage }); } sbUndo = null; sceneSwitched = true; commit(); fitView(); }
  return r;
})(undo);
async function sbDel(i) {
  const e = savedBoards.list[i]; if (!e) return; if (!ghToken()) return ghConnect();
  if (!confirm(`Delete the saved board “${e.file}” from ${e.hood}? This removes it from GitHub (the repo history still has it).`)) return;
  try { await savedBoards.remove(e); await savedBoards.refresh(); toast(`🗑 Deleted ${e.file}.`); } catch (x) { toast('🗑 ' + (x.message || x)); }
  sbPaint();
}
act = (orig => function (name, id) {
  if (name === 'sbOpen') { openSavedBoards(); return; }
  if (name === 'sbSave') { sbSave(); return; }
  if (name === 'sbLoad') { sbLoad(num(id)); return; }
  if (name === 'sbDel') { sbDel(num(id)); return; }
  if (name === 'sbHood') { sbHood = id; sbPaint(); return; }
  return orig.apply(this, arguments);
})(act);
hoodChip = (orig => function () { const h = orig.apply(this, arguments); return IS_PLAYER || !h ? h : h.replace(/<\/div>$/, `<button class="sm" data-act="sbOpen" title="Your own set-up boards, saved by neighborhood">🏘 Saved boards</button></div>`); })(hoodChip);
hoodSection = (orig => function () { return orig.apply(this, arguments) + `<div class="sec"><h3>🏘 Saved boards</h3><div class="muted small">Boards you've set up (map, walls, traps, Mobs…), saved by neighborhood. Keep as many versions of a map as you like; the Map library isn't touched.</div>
  <div class="row" style="margin-top:6px"><button class="sm pri" data-act="sbOpen">🏘 Open saved boards</button></div></div>`; })(hoodSection);
document.head.insertAdjacentHTML('beforeend', `<style>.sbSave { border: 1px solid #27334d; border-radius: 12px; padding: 10px; background: #0f172a }</style>`);

/* ---------- Props: placing art from the GM's asset folder (e.g. Forgotten Adventures) ---------- */
// The art stays in the GM's folder. Only the props actually placed are copied, shrunk, into this browser so the TV can show them.
const KEY_PROPART = 'dccvtt.core.v2.propart';
const PPS = 100;          // pixels per square for stored prop art (FA art is drawn at 200 px per square)
let propArt = {};         // { assetPath: { u: dataURL, w, h } } — w, h in pixels at PPS
let propURL = {};         // assetPath -> blob URL (keeps the board's HTML small)
let selProp = null;       // selected prop id
const PROP_LIGHTS = [['#ffb057', 'Torch'], ['#ff8a3d', 'Fire'], ['#e6f0f0', 'Pale'], ['#46d9d2', 'Blue-green'], ['#5dffb0', 'Green magic'], ['#b07bff', 'Purple magic']];
function propSrc(a) {
  const e = propArt[a]; if (!e) return '';
  if (!propURL[a]) {
    try { const i = e.u.indexOf(','), bin = atob(e.u.slice(i + 1)), arr = new Uint8Array(bin.length); for (let j = 0; j < bin.length; j++) arr[j] = bin.charCodeAt(j);
      propURL[a] = URL.createObjectURL(new Blob([arr], { type: e.u.slice(5, e.u.indexOf(';')) })); } catch (x) { propURL[a] = e.u; }
  }
  return propURL[a];
}
function usedAssets() {
  const s = new Set(), add = sc => { if (!sc) return; (sc.props || []).forEach(p => s.add(p.a)); if (sc.map && sc.map.wallSkin) s.add(sc.map.wallSkin); };
  add(state); Object.values(state.scenes || {}).forEach(add); return s;
}
function savePropArt() {
  if (IS_PLAYER) return;
  try { localStorage.setItem(KEY_PROPART, JSON.stringify(propArt)); } catch (e) { toast("Too much prop art to keep in this browser. Use Save this map's setup to keep it in a file."); }
  broadcast({ t: 'propart', art: propArt });
}
function loadPropArt() {
  try { propArt = JSON.parse(localStorage.getItem(KEY_PROPART) || '{}') || {}; } catch (e) { propArt = {}; }
  if (!IS_PLAYER) { const used = usedAssets(); let cut = false; for (const k of Object.keys(propArt)) if (!used.has(k)) { delete propArt[k]; cut = true; } if (cut) try { localStorage.setItem(KEY_PROPART, JSON.stringify(propArt)); } catch (e) {} }
}

/* What an asset is, from its folder and name */
const ASSET_IMG = /\.(png|webp)$/i;
function assetFoot(path) { const m = String(path).match(/_(\d+)x(\d+)(?=[._])/i); return m ? [num(m[1]), num(m[2])] : null; }
function assetKind(path) {
  const p = String(path), n = p.split('/').pop();
  if (/Wall/i.test(n) && /_Path\.(png|webp)$/i.test(n)) return 'skin';
  if (/(^|\/)Walls_and_Curbs\//i.test(p) && /^Wall_/i.test(n) && /Straight/i.test(n)) return 'wall';
  if (/(^|\/)(Large_)?Doors?\//i.test(p) && /^Door/i.test(n) && !/Fallen|Addon|Frame|Cellar|Trapdoor|Manhole|Broken/i.test(p)) return 'door';
  if (/Lightsource|Torch|Sconce|Brazier|Candle|Lantern|Lamp|Campfire|Bonfire|Fire_?pit|Chandelier/i.test(p) && !/Unlit|_Off[_.]/i.test(n)) return 'light';
  return 'prop';
}
const KIND_BADGE = { skin: 'Wall skin', wall: 'Wall', door: 'Door', light: 'Light' };
const assetLabel = p => String(p).split('/').pop().replace(/\.(png|webp)$/i, '').replace(/_\d+x\d+$/i, '').replace(/_/g, ' ');

/* The folder: File System Access when the browser has it, a folder upload otherwise */
let assetSrc = null;            // { kind: 'dir', root } | { kind: 'files', files: Map(path -> File) }
let assetIndex = [];            // [path, footprintW, footprintH]
let assetState = { status: 'none', count: 0, name: '' }; // none | needs-permission | scanning | ready
let assetQ = '', assetCat = '', assetKindF = '', assetShown = 60, assetCats = [];
function idb() { return new Promise((res, rej) => { const r = indexedDB.open('dccvtt-assets', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
async function idbGet(k) { const db = await idb(); return new Promise(res => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(undefined); }); }
async function idbSet(k, v) { const db = await idb(); return new Promise(res => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => res(true); t.onerror = () => res(false); }); }
function buildCats() { // folders two levels below whatever the paths share
  const segs = assetIndex.map(r => r[0].split('/')); let d = 0;
  while (segs.length && segs.every(s => s.length > d + 1 && s[d] === segs[0][d])) d++;
  const n = {}; for (const s of segs) { const k = s.slice(0, Math.min(s.length - 1, d + 2)).join('/'); n[k] = (n[k] || 0) + 1; }
  assetCats = Object.entries(n).sort((a, b) => a[0] < b[0] ? -1 : 1);
}
async function connectAssets() {
  if (window.showDirectoryPicker) {
    let root;
    try { root = await window.showDirectoryPicker({ id: 'dcc-assets', mode: 'read' }); }
    catch (e) { if (e && e.name === 'AbortError') return; return pickAssetFolderFallback(); }
    assetSrc = { kind: 'dir', root }; try { await idbSet('root', root); } catch (e) {}
    return scanAssets();
  }
  pickAssetFolderFallback();
}
function pickAssetFolderFallback() {
  const i = document.createElement('input'); i.type = 'file'; i.webkitdirectory = true; i.multiple = true;
  i.onchange = () => { const fs = [...i.files]; if (!fs.length) return; useAssetFiles(fs.map(f => [f.webkitRelativePath.split('/').slice(1).join('/'), f]), fs[0].webkitRelativePath.split('/')[0]); };
  i.click();
}
function useAssetFiles(list, name) { // list of [relative path, File]
  const files = new Map(); for (const [p, f] of list) if (ASSET_IMG.test(p)) files.set(p, f);
  assetSrc = { kind: 'files', files };
  assetIndex = [...files.keys()].sort().map(p => { const f = assetFoot(p) || [0, 0]; return [p, f[0], f[1]]; });
  assetState = { status: 'ready', count: assetIndex.length, name: name || 'folder' }; buildCats(); renderAssetPanel(true);
}
async function scanAssets() {
  const root = assetSrc && assetSrc.root; if (!root) return;
  assetState = { status: 'scanning', count: 0, name: root.name }; renderAssetPanel(true);
  const out = [];
  const walk = async (dir, pre) => {
    for await (const [n, h] of dir.entries()) {
      if (h.kind === 'directory') await walk(h, pre + n + '/');
      else if (ASSET_IMG.test(n)) { const f = assetFoot(n) || [0, 0]; out.push([pre + n, f[0], f[1]]); if (out.length % 400 === 0) { assetState.count = out.length; renderAssetStatus(); } }
    }
  };
  try { await walk(root, ''); } catch (e) { toast('Part of the folder could not be read.'); }
  out.sort((a, b) => a[0] < b[0] ? -1 : 1); assetIndex = out; buildCats();
  assetState = { status: 'ready', count: out.length, name: root.name };
  try { await idbSet('index', { name: root.name, list: out }); } catch (e) {}
  renderAssetPanel(true);
}
async function restoreAssets() { // start-up: reuse the folder and index from last time
  if (IS_PLAYER || !window.indexedDB) return;
  try {
    const root = await idbGet('root'); if (!root) return;
    const ix = await idbGet('index'); assetSrc = { kind: 'dir', root };
    if (ix && ix.name === root.name) { assetIndex = ix.list || []; buildCats(); }
    const p = root.queryPermission ? await root.queryPermission({ mode: 'read' }) : 'granted';
    assetState = { status: p === 'granted' ? (assetIndex.length ? 'ready' : 'none') : 'needs-permission', count: assetIndex.length, name: root.name };
    if (p === 'granted' && !assetIndex.length) return scanAssets();
    renderAssetPanel(true);
  } catch (e) {}
}
async function reconnectAssets() {
  const root = assetSrc && assetSrc.root; if (!root) return connectAssets();
  try { if ((await root.requestPermission({ mode: 'read' })) !== 'granted') return toast('The app needs permission to read the folder to show its art.'); }
  catch (e) { return connectAssets(); }
  if (!assetIndex.length) return scanAssets();
  assetState.status = 'ready'; renderAssetPanel(true);
}
async function assetFile(path) {
  if (!assetSrc) throw new Error('no folder');
  if (assetSrc.kind === 'files') { const f = assetSrc.files.get(path); if (!f) throw new Error('missing'); return f; }
  const parts = path.split('/'); let d = assetSrc.root;
  for (const s of parts.slice(0, -1)) d = await d.getDirectoryHandle(s);
  return (await d.getFileHandle(parts[parts.length - 1])).getFile();
}
const thumbURL = new Map();
async function thumbFor(path) {
  if (thumbURL.has(path)) return thumbURL.get(path);
  const u = URL.createObjectURL(await assetFile(path)); thumbURL.set(path, u);
  if (thumbURL.size > 500) { const [k, v] = thumbURL.entries().next().value; URL.revokeObjectURL(v); thumbURL.delete(k); }
  return u;
}
async function prepareAsset(path) { // shrink the file to PPS per square and keep it for the TV
  if (propArt[path]) return propArt[path];
  const bmp = await createImageBitmap(await assetFile(path)), k = PPS / 200;
  let sx = 0, sy = 0, sw = bmp.width, sh = bmp.height;
  if (assetKind(path) === 'skin') { // a wall strip: trim the empty rows above and below the stone
    const t = document.createElement('canvas'); t.width = sw; t.height = sh; const tc = t.getContext('2d'); tc.drawImage(bmp, 0, 0);
    const d = tc.getImageData(0, 0, sw, sh).data, rowHas = y => { for (let x = 0; x < sw; x += 2) if (d[(y * sw + x) * 4 + 3] > 12) return true; return false; };
    let top = 0, bot = sh - 1; while (top < bot && !rowHas(top)) top++; while (bot > top && !rowHas(bot)) bot--; sy = top; sh = bot - top + 1;
  }
  const w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k)), cv = document.createElement('canvas');
  cv.width = w; cv.height = h; const ctx = cv.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(bmp, sx, sy, sw, sh, 0, 0, w, h);
  let u = cv.toDataURL('image/webp', 0.88); if (!u.startsWith('data:image/webp')) u = cv.toDataURL('image/png');
  propArt[path] = { u, w, h }; savePropArt(); return propArt[path];
}

/* Geometry that props bring with them: walls, doors, lights, sight blockers */
const rnd3 = v => Math.round(v * 1000) / 1000;
function propCorners(p) {
  const r = p.rot * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  return [[-p.w / 2, -p.h / 2], [p.w / 2, -p.h / 2], [p.w / 2, p.h / 2], [-p.w / 2, p.h / 2]].map(([x, y]) => [rnd3(p.x + x * c - y * s), rnd3(p.y + x * s + y * c)]);
}
function syncPropGeom(p) {
  const old = state.walls.find(w => w[5] === p.id && w[4] !== 'wall'), doorState = old ? old[4] : null;
  state.walls = state.walls.filter(w => w[5] !== p.id); state.lights = state.lights.filter(L => L.prop !== p.id);
  if (!state.props.includes(p)) return;
  if (p.kind === 'wall' || p.kind === 'door') { // a line through the middle, along the long side
    const r = p.rot * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), L = Math.max(p.w, p.h) / 2, a = p.w >= p.h ? [c, s] : [-s, c];
    state.walls.push([rnd3(p.x - a[0] * L), rnd3(p.y - a[1] * L), rnd3(p.x + a[0] * L), rnd3(p.y + a[1] * L), p.kind === 'door' ? (doorState || 'door') : 'wall', p.id]);
  } else if (p.block) { const k = propCorners(p); for (let i = 0; i < 4; i++) state.walls.push([...k[i], ...k[(i + 1) % 4], 'wall', p.id]); }
  if (p.light) state.lights.push({ id: 'pl_' + p.id, prop: p.id, x: p.x, y: p.y, r: num(p.light.r, 4), color: p.light.color || '#ffb057', name: assetLabel(p.a) });
}
function snapProp(p, free) { // p: { a, x, y, w, h, rot } with x, y the centre in squares
  if (free) return { x: rnd3(p.x), y: rnd3(p.y) };
  const quarter = p.rot % 90 === 0, swap = quarter && (p.rot / 90) % 2 === 1, W = swap ? p.h : p.w, H = swap ? p.w : p.h, kind = assetKind(p.a);
  if (!quarter) return { x: Math.round(p.x * 2) / 2, y: Math.round(p.y * 2) / 2 };
  if (kind === 'wall' || kind === 'door') { // the wall line sits on a grid line, its ends on square corners
    const half = Math.max(1, Math.round(Math.max(p.w, p.h))) / 2, horiz = (p.w >= p.h) !== swap;
    return horiz ? { x: Math.round(p.x - half) + half, y: Math.round(p.y) } : { x: Math.round(p.x), y: Math.round(p.y - half) + half };
  }
  return { x: rnd3(Math.round(p.x - W / 2) + W / 2), y: rnd3(Math.round(p.y - H / 2) + H / 2) };
}
function newProp(a, x, y, rot) {
  const e = propArt[a], kind = assetKind(a), p = { id: uid(), a, x, y, w: e.w / PPS, h: e.h / PPS, rot: rot || 0, kind, block: false, light: kind === 'light' ? { r: 4, color: '#ffb057' } : null };
  Object.assign(p, snapProp(p, false)); return p;
}
const propById = id => (state.props || []).find(p => p.id === id);

/* Drawing: wall skins under the props, props under the fog */
let propSig = '';
function propHTML(p, cls) {
  const m = state.map, c = m.cell, src = propSrc(p.a), W = p.w * c, H = p.h * c, cx = m.offX + p.x * c, cy = m.offY + p.y * c;
  const open = p.kind === 'door' && (state.walls || []).some(w => w[5] === p.id && w[4] === 'open');
  return `<div class="prop ${cls || ''}${selProp === p.id && !cls ? ' sel' : ''}" data-prop="${p.id}" style="left:${cx - W / 2}px;top:${cy - H / 2}px;width:${W}px;height:${H}px;transform:rotate(${p.rot}deg)">${src ? `<img src="${src}" alt="" draggable="false"${open ? ' class="open"' : ''}>` : ''}</div>`;
}
function skinHTML() {
  const m = state.map, c = m.cell, a = m.wallSkin, e = a && propArt[a]; if (!e) return '';
  const th = Math.max(6, e.h * c / PPS), tw = e.w * c / PPS, src = propSrc(a); let h = '';
  for (const w of state.walls || []) {
    if (w[4] !== 'wall' || w[5]) continue;
    const ax = m.offX + w[0] * c, ay = m.offY + w[1] * c, bx = m.offX + w[2] * c, by = m.offY + w[3] * c, L = Math.hypot(bx - ax, by - ay) + th, ang = Math.atan2(by - ay, bx - ax) * 180 / Math.PI;
    h += `<div class="wallskin" style="left:${(ax + bx) / 2 - L / 2}px;top:${(ay + by) / 2 - th / 2}px;width:${L}px;height:${th}px;transform:rotate(${ang}deg);background-image:url(${src});background-size:${tw}px ${th}px;background-position:${-((w[0] * 37 + w[1] * 53) % 7) * c}px 0"></div>`;
  }
  return h;
}
function renderProps() {
  const el = $('#props'); if (!el) return;
  const pm = !IS_PLAYER && boardMode && boardMode.kind === 'props'; $('#wrap').classList.toggle('propmode', !!(pm && !boardMode.place));
  const gh = pm && boardMode.place && boardMode.ghost ? boardMode.ghost : null, m = state.map;
  const sig = JSON.stringify([state.props, m.wallSkin, state.walls, m.cell, m.offX, m.offY, gh, selProp, Object.keys(propArt).length]);
  if (sig === propSig) return; propSig = sig;
  el.innerHTML = skinHTML() + (state.props || []).map(p => propHTML(p)).join('') + (gh ? propHTML(gh, 'ghost') : '');
}

/* GM panel: the Assets tab */
function assetMatches() {
  const toks = assetQ.toLowerCase().split(/\s+/).filter(Boolean), cat = assetCat.toLowerCase();
  return assetIndex.filter(r => { const l = r[0].toLowerCase(); return (!cat || l.startsWith(cat + '/')) && (!assetKindF || assetKind(r[0]) === assetKindF) && toks.every(t => l.includes(t)); });
}
function assetStatusHTML() {
  const s = assetState;
  if (s.status === 'scanning') return `<div class="muted">Reading <b>${esc(s.name)}</b>… ${s.count.toLocaleString()} images so far. Big packs take a minute.</div>`;
  if (s.status === 'needs-permission') return `<div class="row"><span class="muted grow">Folder <b>${esc(s.name)}</b> (${s.count.toLocaleString()} images). The browser needs your OK to read it again.</span><button class="sm pri" data-act="assetReconnect">Reconnect</button></div>`;
  if (s.status === 'ready') return `<div class="row"><span class="muted grow">Folder <b>${esc(s.name)}</b> · ${s.count.toLocaleString()} images</span>${assetSrc && assetSrc.kind === 'dir' ? '<button class="sm" data-act="assetRescan" title="Read the folder again after adding art">Rescan</button>' : ''}<button class="sm" data-act="assetConnect">Change folder</button></div>`;
  return `<div class="muted small" style="margin-bottom:6px">Pick the folder that holds your map art, for example <b>C:\\DCC\\FA Assets\\FA_Assets</b>. The art stays in that folder. Only props you place are copied into this browser so the TV can show them.</div><button class="pri" data-act="assetConnect">Choose asset folder</button>`;
}
function renderAssetStatus() { const el = $('#assetStatus'); if (el) el.innerHTML = assetStatusHTML(); }
function selPropHTML() {
  const p = propById(selProp); if (!p) return '';
  const door = p.kind === 'door' ? (state.walls.find(w => w[5] === p.id) || [])[4] : null;
  return `<div class="sec selProp"><h3>Selected: ${esc(assetLabel(p.a))}</h3>
    <div class="row"><button class="sm" data-act="propRot" data-id="-90" title="Rotate left (Shift+R for 15°)">⟲ 90°</button><button class="sm" data-act="propRot" data-id="90" title="Rotate right (R)">⟳ 90°</button><button class="sm" data-act="propRot" data-id="15">15°</button>
      <span class="grow"></span><button class="sm" data-act="propBack" title="Draw under other props">To back</button><button class="sm" data-act="propFront" title="Draw over other props">To front</button></div>
    ${p.kind === 'wall' ? '<div class="muted small">Blocks sight along its length.</div>' : p.kind === 'door' ? `<div class="row"><span class="muted grow">Door is <b>${door === 'open' ? 'open' : 'closed'}</b>. Closed doors block sight.</span><button class="sm" data-act="propDoor">${door === 'open' ? 'Close' : 'Open'}</button></div>`
      : `<div class="row"><label><input type="checkbox" data-propf="block" ${p.block ? 'checked' : ''}> Blocks sight</label><label><input type="checkbox" data-propf="cover" ${p.cover ? 'checked' : ''}> Gives cover</label></div>`}
    <div class="row"><label><input type="checkbox" data-propf="light" ${p.light ? 'checked' : ''}> Gives light</label>${p.light ? `
      <select class="sm" data-propf="lightColor">${PROP_LIGHTS.map(([c, n]) => `<option value="${c}" ${p.light.color === c ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <select class="sm" data-propf="lightR">${[1, 2, 3, 4, 5, 6, 8, 10].map(n => `<option value="${n}" ${num(p.light.r) === n ? 'selected' : ''}>${n} sq</option>`).join('')}</select>` : ''}</div>
    <div class="row"><button class="sm" data-act="propDup">Duplicate</button><span class="grow"></span><button class="sm warn" data-act="propDel">Delete</button><button class="sm" data-act="propDone">Done</button></div></div>`;
}
function assetsTab() {
  const n = (state.props || []).length, skin = state.map.wallSkin;
  const kinds = [['', 'All'], ['prop', 'Props'], ['light', 'Lights'], ['door', 'Doors'], ['wall', 'Walls'], ['skin', 'Wall skins']];
  return `<div class="sec"><h3>Map art</h3><div id="assetStatus">${assetStatusHTML()}</div></div>
    ${selPropHTML()}
    ${assetIndex.length ? `<div class="sec"><div class="row"><input id="assetQ" class="grow" placeholder="Search: sarcophagus, torch, rubble slate…" value="${esc(assetQ)}" autocomplete="off"></div>
      <div class="row"><select id="assetCat" class="grow"><option value="">Every folder</option>${assetCats.map(([k, c]) => `<option value="${esc(k)}" ${assetCat === k ? 'selected' : ''}>${esc(k.split('/').slice(-2).join(' › ').replace(/_/g, ' '))} (${c})</option>`).join('')}</select></div>
      <div class="row chips">${kinds.map(([k, l]) => `<button class="sm ${assetKindF === k ? 'pri' : ''}" data-act="assetKind" data-id="${k}">${l}</button>`).join('')}</div>
      <div id="assetResults"></div></div>` : ''}
    <div class="sec"><h3>On this map</h3>
      <div class="row"><span class="muted grow">${n} prop${n === 1 ? '' : 's'}</span>${n ? '<button class="sm warn" data-act="propClear">Remove all props</button>' : ''}</div>
      <div class="row"><span class="muted grow">Wall skin: ${skin ? `<b>${esc(assetLabel(skin))}</b>` : 'none (pick one under Wall skins to dress the walls you draw)'}</span>${skin ? '<button class="sm" data-act="skinClear">Clear</button>' : ''}</div>
      <div class="muted small">Walls, doors and lights from props work with fog and line of sight. Wall pieces block sight, doors open and close with the Door tool, light sources light the squares around them, and any prop can be set to block sight.</div>
      <div class="muted small" style="margin-top:6px">Forgotten Adventures art: personal use only, credit forgotten-adventures.net.</div></div>`;
}
function renderAssetResults() {
  const el = $('#assetResults'); if (!el) return;
  const all = assetMatches(), list = all.slice(0, assetShown), placing = boardMode && boardMode.kind === 'props' && boardMode.place;
  el.innerHTML = `<div class="muted small" style="margin:4px 0">${all.length.toLocaleString()} match${all.length === 1 ? '' : 'es'}${all.length > list.length ? `, showing ${list.length}` : ''}. Click one to place it.</div>
    <div class="assetGrid">${list.map(([p, w, h]) => { const k = assetKind(p); return `<button class="assetCell ${placing === p || state.map.wallSkin === p && k === 'skin' ? 'on' : ''}" data-act="assetPick" data-id="${esc(p)}" title="${esc(p)}">
      <span class="th"><img data-thumb="${esc(p)}" alt=""></span><span class="nm">${esc(assetLabel(p))}</span>${w ? `<i class="ft">${w}×${h}</i>` : ''}${KIND_BADGE[k] ? `<i class="kd k-${k}">${KIND_BADGE[k]}</i>` : ''}</button>`; }).join('')}</div>
    ${all.length > list.length ? '<button class="sm" data-act="assetMore" style="margin-top:6px">Show more</button>' : ''}`;
  loadThumbs(el);
}
async function loadThumbs(el) {
  const imgs = [...el.querySelectorAll('img[data-thumb]')]; let i = 0;
  const next = async () => { while (i < imgs.length) { const im = imgs[i++]; try { im.src = await thumbFor(im.dataset.thumb); } catch (e) { im.closest('.th').classList.add('missing'); } } };
  await Promise.all(Array.from({ length: 6 }, next));
}
function renderAssetPanel(full) { if (IS_PLAYER || tab !== 'assets') return; if (full) renderSide(); else renderAssetResults(); }
let assetQT = 0;
function assetSearch(v) { assetQ = v; assetShown = 60; clearTimeout(assetQT); assetQT = setTimeout(renderAssetResults, 160); }
async function pickAsset(p) {
  if (assetState.status !== 'ready') return toast('Reconnect the asset folder first.');
  let e; try { e = await prepareAsset(p); } catch (x) { return toast("That file couldn't be read from the asset folder."); }
  if (assetKind(p) === 'skin') { mutate(() => { state.map.wallSkin = p; log(`Wall skin: ${assetLabel(p)}.`); }); return renderAssetResults(); }
  selProp = null; boardMode = { kind: 'props', place: p, rot: 0, ghost: null }; setBanner(); renderBoard(); renderSide();
}
function propAct(name, id) { // returns true when handled
  const p = propById(selProp);
  switch (name) {
    case 'propsTool': wallAnchor = null; boardMode = boardMode && boardMode.kind === 'props' ? null : { kind: 'props' }; if (boardMode) tab = 'assets'; setBanner(); renderBoard(); renderSide(); return true;
    case 'assetConnect': connectAssets(); return true;
    case 'assetReconnect': reconnectAssets(); return true;
    case 'assetRescan': scanAssets(); return true;
    case 'assetPick': pickAsset(id); return true;
    case 'assetMore': assetShown += 60; renderAssetResults(); return true;
    case 'assetKind': assetKindF = id || ''; assetShown = 60; renderSide(); return true;
    case 'skinClear': mutate(() => { state.map.wallSkin = null; }); return true;
    case 'propClear': if (confirm('Remove every prop on this map? Their walls, doors and lights go too.')) mutate(() => { const ids = new Set(state.props.map(x => x.id)); state.props = []; state.walls = state.walls.filter(w => !ids.has(w[5])); state.lights = state.lights.filter(L => !ids.has(L.prop)); selProp = null; }); return true;
    case 'propDone': selProp = null; renderBoard(); renderSide(); return true;
  }
  if (!p) return name.startsWith('prop');
  switch (name) {
    case 'propRot': mutate(() => { p.rot = ((p.rot + num(id)) % 360 + 360) % 360; Object.assign(p, snapProp(p, false)); syncPropGeom(p); }); return true;
    case 'propDel': mutate(() => { state.props = state.props.filter(x => x !== p); syncPropGeom(p); selProp = null; }); return true;
    case 'propFront': mutate(() => { state.props = [...state.props.filter(x => x !== p), p]; }); return true;
    case 'propBack': mutate(() => { state.props = [p, ...state.props.filter(x => x !== p)]; }); return true;
    case 'propDup': mutate(() => { const q = { ...JSON.parse(JSON.stringify(p)), id: uid(), x: p.x + 1, y: p.y + 1 }; state.props.push(q); syncPropGeom(q); selProp = q.id; }); return true;
    case 'propDoor': mutate(() => { const w = state.walls.find(x => x[5] === p.id); if (w) w[4] = w[4] === 'open' ? 'door' : 'open'; }); return true;
  }
  return false;
}
function propField(el) {
  const p = propById(selProp), k = el.dataset.propf; if (!p) return;
  mutate(() => {
    if (k === 'block') p.block = el.checked;
    if (k === 'cover') p.cover = el.checked;
    if (k === 'light') p.light = el.checked ? { r: 4, color: '#ffb057' } : null;
    if (k === 'lightColor' && p.light) p.light.color = el.value;
    if (k === 'lightR' && p.light) p.light.r = num(el.value, 4);
    syncPropGeom(p);
  });
}
/* Board input while the Props tool is on. Returns true when it used the event. */
let propDrag = null;
function propsPointerDown(e) {
  if (IS_PLAYER || !boardMode || boardMode.kind !== 'props') return false;
  const b = toBoard(e), m = state.map, px = (b.x - m.offX) / m.cell, py = (b.y - m.offY) / m.cell;
  if (boardMode.place) {
    if (e.button === 2) { boardMode = { kind: 'props' }; setBanner(); renderBoard(); renderSide(); return true; }
    if (e.button !== 0 || !propArt[boardMode.place]) return e.button === 0;
    const a = boardMode.place, rot = boardMode.rot, p = newProp(a, px, py, rot);
    if (e.altKey) Object.assign(p, snapProp({ ...p, x: px, y: py }, true));
    mutate(() => { state.props.push(p); syncPropGeom(p); });
    return true;
  }
  const el = e.target.closest('.prop:not(.ghost)'), p = el && propById(el.dataset.prop);
  if (e.button === 2) { if (p) { mutate(() => { state.props = state.props.filter(x => x !== p); syncPropGeom(p); if (selProp === p.id) selProp = null; }); } return true; }
  if (e.button !== 0) return false;
  if (!p) { if (selProp) { selProp = null; renderBoard(); renderSide(); } pan = { x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty }; wrap.setPointerCapture(e.pointerId); wrap.classList.add('panning'); return true; } // empty ground pans
  selProp = p.id; propDrag = { id: p.id, bx: b.x, by: b.y, ox: p.x, oy: p.y, snap: JSON.stringify(state), moved: false };
  wrap.setPointerCapture(e.pointerId); renderBoard(); renderSide(); return true;
}
function propsPointerMove(e) {
  if (IS_PLAYER || !boardMode || boardMode.kind !== 'props') return false;
  const b = toBoard(e), m = state.map;
  if (pan) { view.tx = pan.tx + (e.clientX - pan.x); view.ty = pan.ty + (e.clientY - pan.y); applyView(); }
  if (boardMode.place) {
    const e2 = propArt[boardMode.place]; if (!e2) return true;
    const g = { a: boardMode.place, x: (b.x - m.offX) / m.cell, y: (b.y - m.offY) / m.cell, w: e2.w / PPS, h: e2.h / PPS, rot: boardMode.rot, kind: assetKind(boardMode.place) };
    Object.assign(g, snapProp(g, e.altKey)); boardMode.ghost = g; renderProps(); return true;
  }
  if (propDrag) {
    const p = propById(propDrag.id); if (!p) return true;
    p.x = propDrag.ox + (b.x - propDrag.bx) / m.cell; p.y = propDrag.oy + (b.y - propDrag.by) / m.cell; propDrag.moved = true; propDrag.alt = e.altKey;
    renderProps(); return true;
  }
  return false;
}
function propsPointerUp() {
  if (!propDrag) return false;
  const p = propById(propDrag.id), d = propDrag; propDrag = null;
  if (p && d.moved) { Object.assign(p, snapProp(p, d.alt)); syncPropGeom(p); pushUndo(d.snap); }
  commit(); return true;
}
function propsKey(e) {
  if (IS_PLAYER || !boardMode || boardMode.kind !== 'props') return false;
  const k = e.key;
  if (k === 'Escape' && boardMode.place) { boardMode = { kind: 'props' }; setBanner(); renderBoard(); renderSide(); return true; }
  if (k === 'r' || k === 'R') {
    const d = e.shiftKey ? 15 : 90;
    if (boardMode.place) { boardMode.rot = (boardMode.rot + d) % 360; if (boardMode.ghost) { boardMode.ghost.rot = boardMode.rot; Object.assign(boardMode.ghost, snapProp(boardMode.ghost, e.altKey)); } renderProps(); return true; }
    if (selProp) { propAct('propRot', String(d)); return true; }
  }
  if ((k === 'Delete' || k === 'Backspace') && selProp && !boardMode.place) { propAct('propDel'); return true; }
  return false;
}


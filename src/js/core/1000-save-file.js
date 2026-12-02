/* ---------- v.0071: Campaign save file — everything this browser keeps (crawlers, mobs, encounter, Explore/Battle maps, token and prop art)
   written to one .json file on the PC, automatically after every change. Chrome/Edge write to the file directly; any browser can
   download/restore a backup copy. Neighborhood maps already live in the maps folder and stay there. ---------- */
const SF_KEY = k => /^dccvtt\.core\./.test(k), SF_LAST = 'dccvtt.savefile.last';
let sfHandle = null, sfState = 'none', sfTimer = 0, sfSig = '', sfErr = '', sfAt = 0, sfPending = null, sfBusy = false; // none | linked | needs | newer | error | unsupported
const sfSupported = () => !!(window.showSaveFilePicker && window.showOpenFilePicker);
const SF_TYPES = [{ description: 'DCC VTT campaign save', accept: { 'application/json': ['.json'] } }];
function sfBundle() {
  const local = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (SF_KEY(k)) local[k] = localStorage.getItem(k); }
  return { app: 'dcc-vtt-campaign', v: 1, version: APP_VERSION, savedAt: Date.now(), local };
}
async function sfRead(h) {
  const txt = await (await h.getFile()).text(); if (!txt.trim()) return null;
  const o = JSON.parse(txt); if (!o || o.app !== 'dcc-vtt-campaign' || !o.local) throw new Error('That file is not a DCC VTT campaign save.');
  return o;
}
function sfApply(o) { // replace this browser's campaign data with the file's, then reload
  clearTimeout(save.t); save.t = 0; save.off = true; // v.0086: no late write of the old campaign over the loaded one
  const was = {}; Object.keys(localStorage).filter(SF_KEY).forEach(k => { was[k] = localStorage.getItem(k); });
  try {
    Object.keys(was).forEach(k => localStorage.removeItem(k));
    for (const [k, v] of Object.entries(o.local)) if (SF_KEY(k) && typeof v === 'string') localStorage.setItem(k, v);
    localStorage.setItem(SF_LAST, String(num(o.savedAt, Date.now())));
  } catch (e) { // too big for this browser: put back what was here
    Object.keys(localStorage).filter(SF_KEY).forEach(k => localStorage.removeItem(k)); for (const [k, v] of Object.entries(was)) try { localStorage.setItem(k, v); } catch (x) {}
    save.off = false; toast('This browser has no room for that save (the maps are too big). Nothing was changed.'); return;
  }
  location.reload();
}
async function sfWrite(force) {
  if (!sfHandle || sfState !== 'linked' || sfBusy) return false;
  try { save(); } catch (e) {}
  const b = sfBundle(), sig = JSON.stringify(b.local); if (!force && sig === sfSig) return true;
  sfBusy = true;
  try { const w = await sfHandle.createWritable(); await w.write(JSON.stringify(b)); await w.close(); sfSig = sig; sfAt = b.savedAt; sfErr = ''; localStorage.setItem(SF_LAST, String(b.savedAt)); }
  catch (e) { sfErr = String(e && e.message || e); sfState = /permission|NotAllowed|denied/i.test(sfErr) ? 'needs' : 'error'; }
  finally { sfBusy = false; sfPaint(); }
  return sfState === 'linked';
}
function sfSoon() { if (IS_PLAYER || sfState !== 'linked') return; clearTimeout(sfTimer); sfTimer = setTimeout(() => sfWrite(), 2500); }
async function sfCheckNewer() { // another copy of the app (the GitHub link, the PC file, another computer) saved newer data into the file
  try { const o = await sfRead(sfHandle); if (o && num(o.savedAt) > num(localStorage.getItem(SF_LAST)) + 1000) { sfPending = o; sfState = 'newer'; openModal(sfNewerHTML(o)); } }
  catch (e) { if (/NotFound/i.test(e && e.name || '')) { sfState = 'error'; sfErr = 'The save file was moved or deleted.'; } }
}
async function sfInit() {
  if (IS_PLAYER) return;
  if (!sfSupported()) { sfState = 'unsupported'; return sfPaint(); }
  let h = null; try { h = await idbGet('saveFile'); } catch (e) {}
  if (!h) { sfState = 'none'; return sfPaint(); }
  sfHandle = h; let p = 'prompt'; try { p = await h.queryPermission({ mode: 'readwrite' }); } catch (e) {}
  if (p === 'granted') { sfState = 'linked'; await sfCheckNewer(); } else sfState = 'needs';
  sfPaint();
}
async function sfReconnect() { // must start from a click: the browser asks to allow saving to the file again
  if (!sfHandle) return sfMenu();
  try { const p = await sfHandle.requestPermission({ mode: 'readwrite' }); if (p !== 'granted') { toast('Saving to the file is still off: the browser needs your OK.'); return; }
    sfState = 'linked'; await sfCheckNewer(); if (sfState === 'linked') { await sfWrite(true); toast(`💾 Saving to ${sfHandle.name} again.`); } }
  catch (e) { sfState = 'error'; sfErr = String(e && e.message || e); }
  sfPaint();
}
async function sfCreate() {
  try { const h = await window.showSaveFilePicker({ suggestedName: 'dcc_campaign.json', types: SF_TYPES });
    sfHandle = h; sfState = 'linked'; try { await idbSet('saveFile', h); } catch (e) {} closeModal();
    if (await sfWrite(true)) toast(`💾 Saving to ${h.name} automatically.`); }
  catch (e) { if (!e || e.name !== 'AbortError') toast('Could not create the save file: ' + (e && e.message)); }
  sfPaint();
}
async function sfLinkExisting() {
  try { const [h] = await window.showOpenFilePicker({ types: SF_TYPES });
    const o = await sfRead(h); sfHandle = h; try { await idbSet('saveFile', h); } catch (e) {}
    if (o) { sfPending = o; sfState = 'newer'; openModal(sfNewerHTML(o, true)); }
    else { sfState = 'linked'; closeModal(); await sfWrite(true); toast(`💾 Saving to ${h.name} automatically.`); } }
  catch (e) { if (!e || e.name !== 'AbortError') toast(e && e.message ? e.message : 'Could not open that file.'); }
  sfPaint();
}
function sfDownload() {
  const b = sfBundle(), a = document.createElement('a'), d = new Date(b.savedAt);
  a.href = URL.createObjectURL(new Blob([JSON.stringify(b)], { type: 'application/json' }));
  a.download = `dcc_campaign_backup_${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function sfRestorePick() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
  i.onchange = async () => { const f = i.files && i.files[0]; if (!f) return;
    try { const o = JSON.parse(await f.text()); if (!o || o.app !== 'dcc-vtt-campaign' || !o.local) throw new Error('That file is not a DCC VTT campaign save.'); sfPending = o; openModal(sfNewerHTML(o, true, f.name)); }
    catch (e) { toast(e.message); } };
  i.click();
}
const sfWhen = t => t ? new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—';
function sfCount(o) { try { const s = JSON.parse(o.local[KEY_STATE] || '{}'); return (s.tokens || []).filter(t => t.kind === 'crawler').map(t => t.name); } catch (e) { return []; } }
function sfNewerHTML(o, picked, name) {
  const crew = sfCount(o), here = state.tokens.filter(t => t.kind === 'crawler').map(t => t.name);
  return `<h3 style="margin-top:0">💾 ${picked ? 'Load this save?' : 'The save file has newer data'}</h3>
    <div class="small" style="margin:6px 0">${esc(name || (sfHandle && sfHandle.name) || 'Save file')}: saved <b>${esc(sfWhen(o.savedAt))}</b>${o.version ? ` by ${esc(o.version)}` : ''}.<br>Crawlers in it: ${crew.length ? crew.map(esc).join(', ') : 'none'}.</div>
    <div class="small muted" style="margin-bottom:10px">In this browser now: ${here.length ? here.map(esc).join(', ') : 'no crawlers'}.</div>
    <div class="row"><button class="pri" data-act="sfLoadPending">Load the save</button><span class="muted small grow">replaces the crawlers, encounter and maps in this browser</span></div>
    ${sfHandle && !name ? `<div class="row" style="margin-top:6px"><button class="warn" data-act="sfKeepMine">Keep this browser's data</button><span class="muted small grow">and write it over the save file</span></div>` : `<div class="row" style="margin-top:6px"><button data-act="sfCancel">Cancel</button></div>`}`;
}
function sfStatus() {
  const n = sfHandle ? esc(sfHandle.name) : '';
  return ({ none: 'No save file yet. Everything is only kept in this browser.', linked: `Saving to <b>${n}</b> automatically. Last saved ${esc(sfWhen(sfAt || num(localStorage.getItem(SF_LAST))))}.`,
    needs: `Linked to <b>${n}</b>, but the browser needs your OK before saving to it again.`, newer: `<b>${n}</b> has newer data than this browser. Choose which to keep.`,
    error: `Problem with <b>${n || 'the save file'}</b>: ${esc(sfErr)}`, unsupported: "This browser can't save into a file directly (Chrome or Edge can). Use the backup buttons instead." })[sfState] || '';
}
function sfMenu() {
  const can = sfSupported();
  openModal(`<h3 style="margin-top:0">💾 Campaign save file</h3>
    <div class="small" style="margin:6px 0 10px">${sfStatus()}</div>
    ${can ? `<div class="row">${sfState === 'needs' ? '<button class="pri" data-act="sfReconnect">Allow saving again</button>' : ''}${sfState === 'linked' ? '<button class="pri" data-act="sfSaveNow">Save now</button>' : ''}
      <button class="${sfState === 'none' ? 'pri' : ''}" data-act="sfCreate">📄 New save file…</button><button data-act="sfLink">📂 Use an existing save file…</button></div>` : ''}
    <div class="row" style="margin-top:8px"><button data-act="sfDownload">⬇️ Download a backup copy</button><button data-act="sfRestore">⬆️ Load a backup…</button>${sfHandle ? '<span class="grow"></span><button class="sm warn" data-act="sfUnlink">Stop using the save file</button>' : ''}</div>
    <div class="muted small" style="margin-top:10px">What's in it: crawlers, mobs, the encounter, the Explore and Battle maps, token art and prop art. Neighborhood maps stay in your maps folder.
      Keep it somewhere safe, like <b>C:\\DCC\\dcc_campaign.json</b>. The GitHub link and the copy on your PC keep separate data, so point both at the same save file: whichever has older data offers to load the newer save.
      Don't run the GM screen in two windows at once, or they'll take turns overwriting the file.</div>`);
}
function sfPaint() {
  if (IS_PLAYER) return; try { renderTopbar(); } catch (e) {}
  if ($('#modal.on') && $('#modal .mdl-card h3') && /Campaign save file/.test($('#modal .mdl-card h3').textContent)) sfMenu();
}
function sfAct(name) {
  if (!/^sf[A-Z]/.test(name)) return false;
  if (name === 'sfMenu' || name === 'sfPill') { if (name === 'sfPill' && sfState === 'needs') sfReconnect(); else sfMenu(); }
  else if (name === 'sfCreate') sfCreate();
  else if (name === 'sfLink') sfLinkExisting();
  else if (name === 'sfReconnect') sfReconnect();
  else if (name === 'sfSaveNow') sfWrite(true).then(ok => toast(ok ? '💾 Saved.' : 'Could not save to the file.'));
  else if (name === 'sfDownload') sfDownload();
  else if (name === 'sfRestore') sfRestorePick();
  else if (name === 'sfLoadPending') { if (sfPending) sfApply(sfPending); }
  else if (name === 'sfKeepMine') { sfPending = null; closeModal(); // asking for write access has to happen right in the click
    sfHandle.requestPermission({ mode: 'readwrite' }).then(p => { if (p !== 'granted') { sfState = 'needs'; sfPaint(); return toast('The browser needs your OK to save into that file.'); }
      localStorage.setItem(SF_LAST, String(Date.now())); sfState = 'linked'; return sfWrite(true).then(ok => ok && toast('💾 Saved this browser\'s data into the file.')); }).catch(e => { sfState = 'error'; sfErr = String(e && e.message || e); sfPaint(); }); }
  else if (name === 'sfCancel') { sfPending = null; if (sfState === 'newer') sfState = sfHandle ? 'linked' : 'none'; closeModal(); sfPaint(); }
  else if (name === 'sfUnlink') { if (!confirm('Stop saving to this file? The file itself stays where it is.')) return true; sfHandle = null; sfState = 'none'; try { idbSet('saveFile', null); } catch (e) {} sfPaint(); }
  return true;
}
act = (orig => function (name, id, el) { if (sfAct(name)) return; return orig(name, id, el); })(act);
commit = (orig => function (...a) { const r = orig(...a); try { sfSoon(); } catch (e) {} return r; })(commit);
renderTopbar = (orig => function () {
  orig(); if (IS_PLAYER) return; const row = $('#topbar .tb-row2'); if (!row) return;
  const lab = ({ none: '💾 Set up a save file', linked: `💾 Saved ${sfWhen(sfAt || num(localStorage.getItem(SF_LAST))).replace(/^.*, /, '')}`, needs: '💾 Click to keep saving', newer: '💾 Newer save found', error: '💾 Save file problem', unsupported: '💾 Backup' })[sfState] || '💾 Save file';
  let b = $('#sfPill'); if (!b || b.parentNode !== row) { if (b) b.remove(); b = document.createElement('button'); b.id = 'sfPill'; b.dataset.act = 'sfPill'; row.appendChild(b); }
  b.className = 'tb-btn' + (sfState === 'needs' || sfState === 'error' || sfState === 'newer' ? ' amber' : ''); b.textContent = lab; b.title = sfStatus().replace(/<[^>]+>/g, '');
})(renderTopbar);
if (!IS_PLAYER) { setInterval(() => { if (sfState === 'linked') sfWrite(); }, 30000); setTimeout(sfInit, 300); }


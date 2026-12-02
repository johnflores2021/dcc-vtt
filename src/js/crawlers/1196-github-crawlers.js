/* ---------- v.0089: ☁️ GitHub crawlers — one permanent crawler file in the repo (crawlers/roster.json) ----------
   Anyone can READ it (the repo is public), from GitHub Pages or a local copy, on any PC: the Crawlers tab lists them and
   ➕ Load / ↺ Load over works the same as Saved crawlers. SAVING writes a commit to the repo through the GitHub API, so it needs
   a GitHub token, entered once on the GM's PC (🔑). The token stays in that browser only (key dccvtt.github.token — outside
   dccvtt.core.*, so it never goes into a Campaign save file, an export, or to the TV/decks), and is only sent to api.github.com.
   A save re-reads the file first and merges by crawler name, so two saves never undo each other. */
const GH = { owner: 'johnflores2021', repo: 'dcc-vtt', path: 'crawlers/roster.json', branch: 'main' };
const GH_TOKEN_KEY = 'dccvtt.github.token';
const GH_URL = `https://api.github.com/repos/${GH.owner}/${GH.repo}/contents/${GH.path}`;
let ghRoster = { state: 'idle', list: [], sha: null, err: '', at: 0, busy: '' };
const ghToken = () => { try { return localStorage.getItem(GH_TOKEN_KEY) || ''; } catch (e) { return ''; } };
const ghB64 = s => { const b = new TextEncoder().encode(s); let out = ''; for (let i = 0; i < b.length; i += 0x8000) out += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(out); };
const ghUnB64 = s => new TextDecoder().decode(Uint8Array.from(atob(String(s).replace(/\s/g, '')), c => c.charCodeAt(0)));
function ghHeaders(auth) { const h = { Accept: 'application/vnd.github+json' }; const t = auth && ghToken(); if (t) h.Authorization = 'Bearer ' + t; return h; }
function ghWhy(r, body) {
  if (r.status === 401) return 'GitHub refused the token (expired or mistyped). 🔑 Connect again.';
  if (r.status === 403 || r.status === 404) return body && /rate limit/i.test(body.message || '') ? 'GitHub says too many requests; try again in a few minutes.' : "The token can't write to this repo. It needs Contents: Read and write on " + GH.repo + '.';
  if (r.status === 409 || r.status === 422) return 'Someone saved at the same moment; try again.';
  return `GitHub answered ${r.status}${body && body.message ? ': ' + body.message : ''}.`;
}
async function ghGet() { // → { list, sha }
  const r = await fetch(`${GH_URL}?ref=${GH.branch}&t=${Date.now()}`, { headers: ghHeaders(true), cache: 'no-store' });
  if (r.status === 404) return { list: [], sha: null };
  if (!r.ok) { let b = null; try { b = await r.json(); } catch (e) {} throw new Error(ghWhy(r, b)); }
  const j = await r.json(), o = JSON.parse(ghUnB64(j.content || '') || '{}');
  return { list: Array.isArray(o.crawlers) ? o.crawlers : [], sha: j.sha };
}
async function ghRefresh(quiet) {
  ghRoster.state = 'loading'; ghPaint();
  try { const { list, sha } = await ghGet(); Object.assign(ghRoster, { state: 'ok', list, sha, err: '', at: Date.now() }); }
  catch (e) { Object.assign(ghRoster, { state: 'error', err: String(e && e.message || e), at: Date.now() }); if (!quiet) toast('☁️ ' + ghRoster.err); }
  ghPaint();
}
async function ghWrite(change, message) { // change(list) edits the list in place; re-reads first so other saves are kept
  if (!ghToken()) { ghConnect(); return false; }
  for (let attempt = 0; attempt < 2; attempt++) {
    const { list, sha } = await ghGet(); change(list);
    list.sort((a, b) => String(a.name).localeCompare(String(b.name)));
    const body = { message, branch: GH.branch, content: ghB64(JSON.stringify({ app: 'dcc-vtt-crawlers', v: 1, savedAt: Date.now(), crawlers: list }, null, 1) + '\n') };
    if (sha) body.sha = sha;
    const r = await fetch(GH_URL, { method: 'PUT', headers: { ...ghHeaders(true), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (r.ok) { const j = await r.json(); Object.assign(ghRoster, { state: 'ok', list, sha: j.content && j.content.sha, err: '', at: Date.now() }); ghPaint(); return true; }
    let b = null; try { b = await r.json(); } catch (e) {}
    if ((r.status === 409 || r.status === 422) && attempt === 0) continue; // the file changed under us: read it again and retry once
    throw new Error(ghWhy(r, b));
  }
  return false;
}
function ghEntry(t) { const c = crawlerCopy(t); return { name: t.name, savedAt: Date.now(), level: t.level, race: t.race, cls: t.cls, data: c }; }
async function ghSave(crew) {
  if (ghRoster.busy) return; ghRoster.busy = 'save'; ghPaint();
  try { const names = crew.map(t => t.name);
    const ok = await ghWrite(list => { for (const t of crew) { const e = ghEntry(t), i = list.findIndex(x => low(x.name) === low(t.name)); if (i >= 0) list[i] = e; else list.push(e); } },
      `Save crawler${crew.length > 1 ? 's' : ''}: ${names.join(', ')} (from the GM app)`);
    if (ok) toast(`☁️ ${names.length > 2 ? names.length + ' crawlers' : names.join(' and ')} saved to GitHub.`); }
  catch (e) { toast('☁️ ' + (e.message || e)); }
  finally { ghRoster.busy = ''; ghPaint(); }
}
async function ghDelete(name) {
  if (ghRoster.busy) return; ghRoster.busy = 'del'; ghPaint();
  try { if (await ghWrite(list => { const i = list.findIndex(x => low(x.name) === low(name)); if (i >= 0) list.splice(i, 1); }, `Remove crawler: ${name} (from the GM app)`)) toast(`☁️ ${name} removed from GitHub.`); }
  catch (e) { toast('☁️ ' + (e.message || e)); }
  finally { ghRoster.busy = ''; ghPaint(); }
}
function ghPaint() { if (!IS_PLAYER && tab === 'crawlers') { renderSide.panelH = null; renderSide(); } }
function ghConnect() {
  openModal(`<h3 style="margin-top:0">🔑 Connect GitHub (this PC only)</h3>
    <div class="small" style="margin-bottom:8px">Saving to the permanent crawler file makes a commit in <b>${GH.owner}/${GH.repo}</b>, so GitHub needs a token. Loading never does.</div>
    <ol class="small" style="margin:0 0 8px 18px;padding:0">
      <li>On GitHub: <b>Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token</b>.</li>
      <li>Repository access: <b>Only select repositories → ${GH.repo}</b>.</li>
      <li>Permissions: <b>Contents → Read and write</b>. Nothing else.</li>
      <li>Pick an expiry, generate, and paste the token here.</li></ol>
    <div class="row"><input id="ghTok" type="password" class="grow" placeholder="github_pat_…" autocomplete="off"><button class="pri" data-act="ghTokSave">Connect</button></div>
    <div class="muted small" style="margin-top:6px">Kept in this browser only. It isn't put in Campaign save files or exports, and is never sent to the TV, decks or online room.</div>`);
  setTimeout(() => { const i = $('#ghTok'); if (i) i.focus(); }, 30);
}
function ghSectionHTML() {
  if (ghRoster.state === 'idle' || (ghRoster.state !== 'loading' && Date.now() - ghRoster.at > 120000)) setTimeout(() => ghRefresh(true), 0);
  const tokOn = !!ghToken(), inGame = new Set(state.tokens.filter(t => t.kind === 'crawler').map(t => low(t.name))), busy = ghRoster.busy;
  const status = ghRoster.state === 'loading' ? '<span class="muted small">loading…</span>' : ghRoster.state === 'error' ? `<span class="bad small" title="${esc(ghRoster.err)}">⚠ couldn't reach GitHub</span>` : busy ? '<span class="muted small">saving…</span>' : '';
  return `<div class="sec"><h3>☁️ Crawler file on GitHub (${ghRoster.list.length})</h3>
    <div class="row small" style="margin-bottom:4px">${status}<span class="grow"></span><button class="sm" data-act="ghRefresh" title="Read the file again">🔄</button>${tokOn ? '<button class="sm" data-act="ghTokOff" title="Forget the token on this PC">🔑 Disconnect</button>' : '<button class="sm" data-act="ghConnect" title="Needed to save; loading works without it">🔑 Connect to save</button>'}</div>
    ${ghRoster.list.map((e, i) => `<div class="crRow"><span class="crPic" style="${(() => { const a = artFor({ kind: 'crawler', name: e.name, art: e.data && e.data.art }); return a ? `background-image:url(${a})` : 'background:#334'; })()}"></span>
      <span class="grow"><b>${esc(e.name)}</b><br><span class="muted small">${esc([`Lvl ${e.level}`, e.race, e.cls].filter(Boolean).join(' · '))} · saved ${esc(crWhen(e.savedAt))}</span></span>
      <span class="crBtns"><button class="sm ${inGame.has(low(e.name)) ? '' : 'pri'}" data-act="ghLoad" data-id="${i}" title="${inGame.has(low(e.name)) ? 'Replace the in-game sheet with this copy' : 'Add to the game'}">${inGame.has(low(e.name)) ? '↺ Load over' : '➕ Load'}</button>${tokOn ? `<button class="sm warn" data-act="ghDel" data-id="${i}" title="Remove from the GitHub file" ${busy ? 'disabled' : ''}>✕</button>` : ''}</span></div>`).join('')
      || `<div class="muted small">${ghRoster.state === 'ok' ? 'Empty. Use ☁️ on a crawler above to save them here for good.' : ghRoster.state === 'error' ? esc(ghRoster.err) : ''}</div>`}
    <div class="muted small" style="margin-top:4px">One permanent file (${GH.path}) in the GitHub repo: it loads on any PC, from GitHub Pages or C:\\DCC.</div></div>`;
}
act = (orig => function (name, id, el) {
  switch (name) {
    case 'ghRefresh': ghRefresh(false); return;
    case 'ghConnect': ghConnect(); return;
    case 'ghTokSave': { const v = (($('#ghTok') || {}).value || '').trim(); if (!v) return toast('Paste the token first.');
      try { localStorage.setItem(GH_TOKEN_KEY, v); } catch (e) {} closeModal(); toast('🔑 GitHub connected on this PC.'); ghPaint(); return; }
    case 'ghTokOff': if (!confirm('Forget the GitHub token on this PC? (Loading keeps working.)')) return; try { localStorage.removeItem(GH_TOKEN_KEY); } catch (e) {} ghPaint(); return;
    case 'ghSave': { const t = tok(id); if (!t) return; if (!ghToken()) return ghConnect(); ghSave([t]); return; }
    case 'ghSaveAll': { const crew = state.tokens.filter(t => t.kind === 'crawler'); if (!crew.length) return; if (!ghToken()) return ghConnect(); ghSave(crew); return; }
    case 'ghDel': { const e = ghRoster.list[num(id)]; if (!e || !confirm(`Remove ${e.name} from the crawler file on GitHub? (The game and Saved crawlers aren't touched; GitHub keeps the history.)`)) return; ghDelete(e.name); return; }
    case 'ghLoad': { const e = ghRoster.list[num(id)]; if (!e) return; const same = state.tokens.find(t => t.kind === 'crawler' && low(t.name) === low(e.name));
      if (same && !confirm(`Replace ${same.name}'s sheet in the game with the GitHub copy saved ${crWhen(e.savedAt)}? (Undo can bring the current one back.)`)) return;
      let t; mutate(() => { t = crawlerLoad(e.data); state.sel.attacker = t.id; }); toast(`${t.name} ${same ? 'reloaded from GitHub' : 'is in the game'}.`); return; }
  }
  return orig(name, id, el);
})(act);
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target && e.target.id === 'ghTok') act('ghTokSave'); });

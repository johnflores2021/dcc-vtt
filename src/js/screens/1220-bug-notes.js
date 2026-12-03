/* ---------- v.0100: 🐞 Bug notes — jot a problem down mid-session in a few seconds ----------
   🐞 in the top bar, or Alt+B anywhere on the GM screen: type a sentence, press Enter. The app saves the note with what was going on:
   time, version, mode / combat round and Step / Edit mode / cover, the selected tokens, the open roll, the last log lines,
   any app errors in the last few minutes, how many decks are connected and how the app was opened.
   The same window lists your notes: 📋 Copy all, ⬇ Download (.md), ☁️ Send to GitHub (bugs/bug-notes.md in the repo, with the
   crawler-file token) and ✕ to delete. Notes stay in this browser (key dccvtt.bugnotes: not in Campaign save files or exports). */
const BUG_KEY = 'dccvtt.bugnotes', BUG_FILE = 'bugs/bug-notes.md';
const bugErrors = []; // recent app errors, newest last
if (!IS_PLAYER) {
  addEventListener('error', e => { bugErrors.push({ at: Date.now(), msg: String(e.message || e.error || '?').slice(0, 300), where: e.filename ? `${String(e.filename).split('/').pop()}:${e.lineno}` : '' }); if (bugErrors.length > 20) bugErrors.shift(); });
  addEventListener('unhandledrejection', e => { bugErrors.push({ at: Date.now(), msg: String((e.reason && e.reason.message) || e.reason || '?').slice(0, 300), where: 'promise' }); if (bugErrors.length > 20) bugErrors.shift(); });
}
const bugRead = () => { try { const r = JSON.parse(localStorage.getItem(BUG_KEY) || '[]'); return Array.isArray(r) ? r : []; } catch (e) { return []; } };
const bugWrite = r => { try { localStorage.setItem(BUG_KEY, JSON.stringify(r)); return true; } catch (e) { toast("Couldn't save the note (browser storage is full)."); return false; } };
const STEP_NAMES = ['1: Declare', '2: React', '3: Resolve', '4: Act', '5: Clean Up'];
function bugContext() {
  const c = state.combat, who = id => { const t = tok(id); return t ? `${t.name} (${t.kind}${t.kind === 'crawler' ? ` L${t.level}` : ''}, HB ${t.hb}/${t.hbSlots}${t.kind === 'crawler' ? `, MP ${t.mp}, Actions ${t.actions}` : ''}${(t.debuffs || []).length ? ', ' + t.debuffs.map(d => d.name).join('/') : ''})` : ''; };
  const r = state.roll, decks = Object.keys(state.claims || {}).length;
  return {
    version: APP_VERSION, where: location.protocol === 'file:' ? 'local file' : location.host,
    mode: (state.mode === 'combat' ? 'battle map' : 'explore') + (c.active ? ` · combat round ${c.round}${c.round === 0 ? ' (surprise)' : ''}, Step ${STEP_NAMES[c.step] || c.step}${c.paused ? ' (paused)' : ''}` : '') + (editOn() ? ' · ✏️ Edit mode' : '') + (state.cover && state.cover.on ? ' · TV covered' : ''),
    floor: state.floor, selected: [who(state.sel && state.sel.attacker), who(state.sel && state.sel.target)].filter(Boolean),
    roll: r ? `${r.label || ''}${r.tier ? ' → ' + r.tier : ''}` : '', tab, decks, online: window.NET ? window.NET.status : 'off',
    log: (state.log || []).slice(-8).map(l => String(l.text || l).slice(0, 220)),
    errors: bugErrors.filter(e => Date.now() - e.at < 10 * 60000).map(e => `${e.msg}${e.where ? ' @ ' + e.where : ''}`),
  };
}
function bugMarkdown(list) {
  return list.map((n, i) => { const x = n.ctx || {};
    return [`### ${i + 1}. ${n.text.replace(/\n+/g, ' ')}`, `- **When:** ${new Date(n.at).toLocaleString()} · ${x.version || ''} · ${x.where || ''}`, `- **Situation:** ${x.mode || ''}${x.floor != null ? ` · Floor ${x.floor}` : ''} · GM tab: ${x.tab || ''} · decks: ${x.decks || 0} · online: ${x.online || 'off'}`,
      ...(x.selected || []).length ? [`- **Selected:** ${x.selected.join(' → ')}`] : [], ...(x.roll ? [`- **Open roll:** ${x.roll}`] : []),
      ...(x.errors || []).length ? [`- **App errors:**`, ...x.errors.map(e => `  - \`${e}\``)] : [],
      ...(x.log || []).length ? [`- **Last log lines:**`, ...x.log.map(l => `  - ${l}`)] : [], ''].join('\n'); }).join('\n');
}
function bugOpen() {
  const list = bugRead(), unsent = list.filter(n => !n.sent).length;
  openModal(`<h3 style="margin-top:0">🐞 Bug note</h3>
    <div class="small muted" style="margin-bottom:6px">One line is enough: the app saves what was going on (mode, Step, selected tokens, the roll, the log, errors). Enter saves · Shift+Enter for a new line.</div>
    <textarea id="bugText" rows="2" style="width:100%" placeholder="e.g. Frank's second pistol shot didn't get the +1"></textarea>
    <div class="row" style="margin-top:6px"><button class="pri" data-act="bugSave">💾 Save note</button>${list.length ? `<button class="sm" data-act="bugGh" title="Add the unsent notes to ${BUG_FILE} in the GitHub repo (uses the crawler-file token)">☁️ Send to GitHub${unsent ? ` (${unsent})` : ''}</button><button class="sm" data-act="bugCopy">📋 Copy all</button>` : ''}<span class="grow"></span><span class="muted small">Alt+B opens this anytime</span></div>
    <div class="sec" style="margin-top:10px"><h3>Notes (${list.length}${unsent ? `, ${unsent} not sent` : ''})</h3>
      ${list.slice().reverse().map(n => `<div class="crRow"><span class="grow"><b>${esc(n.text)}</b><br><span class="muted small">${esc(new Date(n.at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))} · ${esc((n.ctx && n.ctx.mode) || '')}${n.ctx && (n.ctx.errors || []).length ? ` · <span class="bad">${n.ctx.errors.length} error${n.ctx.errors.length === 1 ? '' : 's'}</span>` : ''}${n.sent ? ' · ☁️ sent' : ''}</span></span><button class="sm warn" data-act="bugDel" data-id="${esc(n.id)}" title="Delete this note">✕</button></div>`).join('') || '<div class="muted small">No notes yet.</div>'}
      ${list.length ? `<div class="row" style="margin-top:6px"><button class="sm" data-act="bugFile">⬇ Download</button><span class="grow"></span><button class="sm warn" data-act="bugClear">Clear all</button></div>` : ''}</div>`);
  setTimeout(() => { const t = $('#bugText'); if (t) t.focus(); }, 30);
}
function bugSave() {
  const el = $('#bugText'), text = ((el && el.value) || '').trim(); if (!text) return toast('Type a few words first.');
  const r = bugRead(); r.push({ id: uid(), at: Date.now(), text: text.slice(0, 1000), ctx: bugContext() });
  if (bugWrite(r)) { toast(`🐞 Noted (${r.length}). Back to the game!`); closeModal(); renderTopbar(); }
}
async function bugSendGitHub() {
  const r = bugRead(), todo = r.filter(n => !n.sent); if (!todo.length) return toast('Every note is already on GitHub.');
  if (!ghToken()) return ghConnect();
  try {
    const url = `https://api.github.com/repos/${GH.owner}/${GH.repo}/contents/${BUG_FILE}`;
    for (let attempt = 0; attempt < 2; attempt++) {
      const g = await fetch(`${url}?ref=${GH.branch}&t=${Date.now()}`, { headers: ghHeaders(true), cache: 'no-store' });
      let old = '', sha = null; if (g.ok) { const j = await g.json(); sha = j.sha; old = ghUnB64(j.content || ''); } else if (g.status !== 404) { let b = null; try { b = await g.json(); } catch (e) {} throw new Error(ghWhy(g, b)); }
      const head = old || '# Bug notes from the table\n\nAdded from the GM app (🐞). Newest batch at the bottom.\n';
      const body = `${head.replace(/\n*$/, '\n')}\n## ${new Date().toLocaleString()} (${todo.length} note${todo.length === 1 ? '' : 's'})\n\n${bugMarkdown(todo)}`;
      const put = await fetch(url, { method: 'PUT', headers: { ...ghHeaders(true), 'Content-Type': 'application/json' }, body: JSON.stringify({ message: `Bug notes from the table (${todo.length})`, branch: GH.branch, content: ghB64(body), ...(sha ? { sha } : {}) }) });
      if (put.ok) { const ids = new Set(todo.map(n => n.id)); bugWrite(bugRead().map(n => ids.has(n.id) ? { ...n, sent: Date.now() } : n)); toast(`☁️ ${todo.length} note${todo.length === 1 ? '' : 's'} added to ${BUG_FILE} on GitHub.`); bugOpen(); renderTopbar(); return; }
      let b = null; try { b = await put.json(); } catch (e) {}
      if ((put.status === 409 || put.status === 422) && attempt === 0) continue;
      throw new Error(ghWhy(put, b));
    }
  } catch (e) { toast('☁️ ' + (e.message || e)); }
}
act = (orig => function (name, id, el) {
  switch (name) {
    case 'bugOpen': return bugOpen();
    case 'bugSave': return bugSave();
    case 'bugDel': { if (!confirm('Delete this note?')) return; bugWrite(bugRead().filter(n => n.id !== id)); bugOpen(); renderTopbar(); return; }
    case 'bugClear': { if (!confirm('Delete every bug note on this PC? (Ones sent to GitHub stay there.)')) return; bugWrite([]); bugOpen(); renderTopbar(); return; }
    case 'bugCopy': { const md = bugMarkdown(bugRead()); (navigator.clipboard ? navigator.clipboard.writeText(md) : Promise.reject()).then(() => toast('📋 Copied. Paste it into a message.'), () => { const t = $('#bugText'); if (t) { t.value = md; t.select(); } toast('Copy the text from the box.'); }); return; }
    case 'bugFile': { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([`# Bug notes\n\n${bugMarkdown(bugRead())}`], { type: 'text/markdown' })); a.download = `bug-notes-${new Date().toISOString().slice(0, 10)}.md`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return; }
    case 'bugGh': return void bugSendGitHub();
  }
  return orig(name, id, el);
})(act);
renderTopbar = (orig => function () {
  orig(); if (IS_PLAYER) return; const help = $('#topbar [data-tour="help"]'); if (!help) return;
  let b = $('#bugBtn'); if (!b || b.nextElementSibling !== help) { if (b) b.remove(); b = document.createElement('button'); b.id = 'bugBtn'; b.className = 'tb-btn'; b.dataset.act = 'bugOpen'; help.parentNode.insertBefore(b, help); }
  const n = bugRead().filter(x => !x.sent).length; b.textContent = n ? `🐞 ${n}` : '🐞'; b.title = `Bug note (Alt+B): jot down a problem without stopping the game${n ? ` · ${n} not sent yet` : ''}`;
})(renderTopbar);
if (!IS_PLAYER) document.addEventListener('keydown', e => {
  if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'b' || e.key === 'B' || e.code === 'KeyB')) { e.preventDefault(); bugOpen(); return; }
  if (e.target && e.target.id === 'bugText' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); bugSave(); }
}, true);

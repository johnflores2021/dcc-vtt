/* ---------- v.0088: 🛡️ Crawlers tab (replaces the Tools tab) — every crawler in the game, plus saved crawlers ----------
   Create: Wizard, manual entry or random. Each crawler: Sheet, Edit, Save, Download, Remove.
   Saved crawlers live in this browser (key dccvtt.core.v2.roster, so the Campaign save file carries them) and can be downloaded
   as a .json file and loaded back here or on another PC. Loading a crawler whose name is already in the game replaces that
   crawler's sheet in place (same token, same deck claim); otherwise it joins the game at the middle of the view.
   The old Tools tab's Skill / Stat Check panel is still opened by the features that set a check up (tab key 'combat'). */
const ROSTER_KEY = 'dccvtt.core.v2.roster';
const CR_SKIP = ['id', 'x', 'y', 'actions', 'favorUsed', 'sneak', 'dodgeAt', 'dodgeFrom', 'dodgeSide', 'advVs', 'dying', 'stagDone'];
function rosterRead() { try { const r = JSON.parse(localStorage.getItem(ROSTER_KEY) || '[]'); return Array.isArray(r) ? r : []; } catch (e) { return []; } }
function rosterWrite(r) { try { localStorage.setItem(ROSTER_KEY, JSON.stringify(r)); return true; } catch (e) { toast("This browser is out of room for saved crawlers. Download them to files instead."); return false; } }
function crawlerCopy(t) { const c = JSON.parse(JSON.stringify(t)); CR_SKIP.forEach(k => delete c[k]); return c; }
function crawlerFile(list) { return list.length === 1 ? { app: 'dcc-vtt-crawler', v: 1, savedAt: Date.now(), version: APP_VERSION, crawler: list[0] } : { app: 'dcc-vtt-crawlers', v: 1, savedAt: Date.now(), version: APP_VERSION, crawlers: list }; }
function crawlerDownload(list, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(crawlerFile(list), null, 1)], { type: 'application/json' }));
  a.download = `${String(name).replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_') || 'crawler'}.dcc-crawler.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function rosterSave(t) { // store (or update, by name) a copy of this crawler
  const r = rosterRead(), c = crawlerCopy(t), i = r.findIndex(x => low(x.name) === low(t.name)), e = { name: t.name, savedAt: Date.now(), level: t.level, race: t.race, cls: t.cls, data: c };
  if (i >= 0) r[i] = e; else r.push(e);
  return rosterWrite(r) ? (i >= 0 ? 'updated' : 'saved') : '';
}
function crawlerFromCopy(data) { const t = normalize({ exploreScale: 2, tokens: [{ ...data, kind: 'crawler' }] }).tokens[0]; t.id = uid(); return t; }
function crawlerLoad(data) { // returns the token now in the game
  const fresh = crawlerFromCopy(data), same = state.tokens.find(t => t.kind === 'crawler' && low(t.name) === low(fresh.name));
  if (same) { const keep = { id: same.id, x: same.x, y: same.y, actions: same.actions }; Object.keys(same).forEach(k => delete same[k]); Object.assign(same, fresh, keep); syncSpellAttacks(same); log(`Loaded the saved copy of ${same.name}.`); return same; }
  const p = viewCenterCell(); Object.assign(fresh, { x: p.x, y: p.y, actions: state.combat.active ? actionsMax(fresh) : 0 });
  state.tokens.push(fresh); syncSpellAttacks(fresh); log(`${fresh.name} joins the game (loaded from saved crawlers).`); return fresh;
}
const crWhen = t => t ? new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
function crawlerRowHTML(t) {
  const art = artFor(t), sub = [`Lvl ${t.level}`, t.race, t.cls].filter(Boolean).join(' · ');
  const hb = `${t.hb}/${t.hbSlots} HB`, mp = mpMax(t) ? ` · ${t.mp}/${mpMax(t)} MP` : '';
  return `<div class="crRow ${t.dead ? 'dead' : ''}"><span class="crPic" style="${art ? `background-image:url(${art})` : `background:${esc(t.color)}`}"></span>
    <span class="grow"><b>${esc(t.name)}</b>${t.dead ? ' <span class="bad">dead</span>' : t.dying != null ? ` <span class="bad">Dying ${t.dying}</span>` : ''}<br><span class="muted small">${esc(sub)} · ${hb}${mp} · 🪙 ${num(t.gold).toLocaleString()}</span></span>
    <span class="crBtns"><button class="sm" data-act="openSheet" data-id="${t.id}" title="Open the Sheet tab">Sheet</button><button class="sm" data-act="enOpen" data-id="${t.id}" title="Edit Level, stats, Skills, Spells and inventory">✍️ Edit</button><button class="sm" data-act="crSave" data-id="${t.id}" title="Save a copy to Saved crawlers (in this browser)">💾 Save</button><button class="sm" data-act="ghSave" data-id="${t.id}" title="Save to the permanent crawler file on GitHub">☁️</button><button class="sm" data-act="crFile" data-id="${t.id}" title="Download as a file">⬇</button><button class="sm warn" data-act="del" data-id="${t.id}" title="Remove from the game (Undo brings it back)">✕</button></span></div>`;
}
function crawlersTab() {
  const crew = state.tokens.filter(t => t.kind === 'crawler'), r = rosterRead(), inGame = new Set(crew.map(t => low(t.name)));
  return `<div class="row" style="margin-bottom:8px"><button class="pri" data-act="wizOpen" title="Build a crawler step by step (book Chapter 3)">🧙 New (Wizard)</button><button data-act="enOpen" title="Type in a crawler you already have">✍️ Enter manually</button><button data-act="openTool" data-id="rand" title="Roll a random crawler at any Level">🎲 Random</button></div>
  <div class="sec"><h3>In the game (${crew.length})</h3>${crew.map(crawlerRowHTML).join('') || '<div class="muted small">No crawlers yet. Create one above or load a saved one below.</div>'}
    ${crew.length ? `<div class="row" style="margin-top:6px"><span class="grow"></span><button class="sm" data-act="crSaveAll">💾 Save all</button><button class="sm" data-act="ghSaveAll" title="Save every crawler to the crawler file on GitHub">☁️ All to GitHub</button><button class="sm" data-act="crFileAll">⬇ Download all</button></div>` : ''}</div>
  ${ghSectionHTML()}
  <div class="sec"><h3>Saved in this browser (${r.length})</h3>
    ${r.map((e, i) => `<div class="crRow"><span class="crPic" style="${(() => { const a = artFor({ kind: 'crawler', name: e.name, art: e.data && e.data.art }); return a ? `background-image:url(${a})` : 'background:#334'; })()}"></span>
      <span class="grow"><b>${esc(e.name)}</b><br><span class="muted small">${esc([`Lvl ${e.level}`, e.race, e.cls].filter(Boolean).join(' · '))} · saved ${esc(crWhen(e.savedAt))}</span></span>
      <span class="crBtns"><button class="sm ${inGame.has(low(e.name)) ? '' : 'pri'}" data-act="crLoad" data-id="${i}" title="${inGame.has(low(e.name)) ? 'Replace the in-game sheet with this saved copy' : 'Add to the game'}">${inGame.has(low(e.name)) ? '↺ Load over' : '➕ Load'}</button><button class="sm" data-act="crRosterFile" data-id="${i}" title="Download as a file">⬇</button><button class="sm warn" data-act="crRosterDel" data-id="${i}" title="Delete this saved copy">✕</button></span></div>`).join('') || '<div class="muted small">Nothing saved yet. 💾 Save keeps a copy here; the Campaign save file includes these.</div>'}
    <div class="row" style="margin-top:6px"><button class="sm" data-act="crOpenFile">📂 Load from file…</button><span class="muted small">A .dcc-crawler.json file goes into Saved crawlers.</span></div></div>
  ${sneakGMHTML()}`;
}
function checkTab() { return `<div class="row" style="margin-bottom:6px"><button class="sm" data-act="tab" data-id="crawlers">← Crawlers</button></div>${checkSection()}`; }
act = (orig => function (name, id, el) {
  switch (name) {
    case 'crSave': { const t = tok(id); if (!t) return; const how = rosterSave(t); if (how) toast(`💾 ${t.name} ${how} in Saved crawlers.`); renderSide.panelH = null; renderSide(); return; }
    case 'crSaveAll': { const crew = state.tokens.filter(t => t.kind === 'crawler'); let n = 0; crew.forEach(t => { if (rosterSave(t)) n++; }); toast(`💾 Saved ${n} crawler${n === 1 ? '' : 's'}.`); renderSide.panelH = null; renderSide(); return; }
    case 'crFile': { const t = tok(id); if (t) crawlerDownload([crawlerCopy(t)], t.name); return; }
    case 'crFileAll': { const crew = state.tokens.filter(t => t.kind === 'crawler'); if (crew.length) crawlerDownload(crew.map(crawlerCopy), 'crawlers'); return; }
    case 'crRosterFile': { const e = rosterRead()[num(id)]; if (e) crawlerDownload([e.data], e.name); return; }
    case 'crRosterDel': { const r = rosterRead(), e = r[num(id)]; if (!e || !confirm(`Delete the saved copy of ${e.name}? (Crawlers in the game aren't touched.)`)) return; r.splice(num(id), 1); rosterWrite(r); renderSide.panelH = null; renderSide(); return; }
    case 'crLoad': { const e = rosterRead()[num(id)]; if (!e) return; const same = state.tokens.find(t => t.kind === 'crawler' && low(t.name) === low(e.name));
      if (same && !confirm(`Replace ${same.name}'s sheet in the game with the copy saved ${crWhen(e.savedAt)}? (Undo can bring the current one back.)`)) return;
      let t; mutate(() => { t = crawlerLoad(e.data); state.sel.attacker = t.id; }); toast(`${t.name} ${same ? 'reloaded' : 'is in the game'}.`); return; }
    case 'crOpenFile': { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.multiple = true;
      i.onchange = async () => { let n = 0; for (const f of i.files || []) { try { const o = JSON.parse(await f.text()), list = o && o.app === 'dcc-vtt-crawler' ? [o.crawler] : o && o.app === 'dcc-vtt-crawlers' ? o.crawlers : null;
          if (!list) { toast(`${f.name} isn't a crawler file.`); continue; } for (const c of list) if (c && c.name) { const r = rosterRead(), k = r.findIndex(x => low(x.name) === low(c.name)), e = { name: c.name, savedAt: num(o.savedAt, Date.now()), level: c.level, race: c.race, cls: c.cls, data: c }; if (k >= 0) r[k] = e; else r.push(e); if (rosterWrite(r)) n++; } }
        catch (x) { toast(`${f.name} couldn't be read.`); } }
        if (n) toast(`📂 ${n} crawler${n === 1 ? '' : 's'} added to Saved crawlers. Press ➕ Load to bring one into the game.`); renderSide.panelH = null; renderSide(); };
      i.click(); return; }
  }
  return orig(name, id, el);
})(act);
document.head.insertAdjacentHTML('beforeend', `<style>
  .crRow{display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid #ffffff14}
  .crRow.dead{opacity:.55}
  .crPic{width:34px;height:34px;border-radius:50%;flex:none;background-size:cover;background-position:center;border:2px solid #ffffff30}
  .crBtns{display:flex;gap:3px;flex-wrap:wrap;justify-content:flex-end;max-width:58%}
</style>`);

/* ----- Campaign deck ----- */
function campHTML() {
  const P = toolUI.camp; if (!CAMPAIGN.some(n => n.id === P.hood)) { const cur = state.hood && state.hood.name; P.hood = (CAMPAIGN.find(n => cur && zoneName(n.name) === zoneName(cur)) || CAMPAIGN[0] || {}).id; }
  const n = CAMPAIGN.find(x => x.id === P.hood); if (!n) return '<div class="muted">No campaign notes found.</div>';
  const subs = [['overview', '📖 Overview & Arcs'], ['quarters', '🏚️ Quarters & Boss'], ['npcs', '🧑 NPCs & Traps'], ['tables', '🏆 Awards & Tables']];
  const item = campItem;
  const block = (title, arr) => (arr || []).length ? `<div class="g-sec"><div class="g-h">${title}</div>${arr.map(item).join('')}</div>` : '';
  const mobs = BESTIARY.map((e, i) => ({ e, i })).filter(({ e }) => zoneName(e.zone) === zoneName(n.name));
  let body = '';
  if (P.sub === 'overview') body = `${n.overview ? `<p>${esc(n.overview)}</p>` : ''}${n.environment ? `<div class="g-env"><b>Environment:</b> ${esc(n.environment)}</div>` : ''}${block('⚡ Strong starts', n.strongStarts)}${block('📜 Story arcs', n.storyArcs)}`;
  else if (P.sub === 'quarters') body = `${block('🏚️ Quarters', n.quarters)}<div class="g-sec"><div class="g-h">👹 Mobs from the bestiary</div>${mobs.length ? mobs.map(({ e, i }) => `<div class="row"><span class="grow">${/Boss/.test(e.tier) ? '👑 ' : ''}${esc(e.name)} <span class="muted small">L${e.level} · ${esc(e.tier)}</span></span><button class="sm pri" data-act="campSpawn" data-id="${i}">+ Spawn</button></div>`).join('') : '<div class="muted small">No bestiary entries for this neighborhood.</div>'}</div>${block('🧪 Debuffs here', n.debuffs)}`;
  else if (P.sub === 'npcs') body = `${block('🧑 NPCs', n.npcs)}${block('🕳️ Traps', n.traps)}`;
  else body = `${block('🎒 Items', n.items)}${block('🏆 Achievements', n.achievements)}
    <div class="g-sec"><div class="g-h">🎲 Roll</div><div class="row"><button class="sm" data-act="campRoll" data-id="grindingComplications" ${(n.grindingComplications || []).length ? '' : 'disabled'}>Grinding complication</button><button class="sm" data-act="campRoll" data-id="moods" ${(n.moods || []).length ? '' : 'disabled'}>Mood</button></div>${P.last ? `<div class="g-i">${P.last}</div>` : ''}</div>
    ${block('⛏️ Grinding complications', n.grindingComplications)}${block('🎭 Moods', n.moods)}`;
  return `<div class="g-k">🗺️ GM TOOLS</div><h2 class="g-t">Campaign Deck</h2>
    <div class="row"><label>Neighborhood</label><select data-mf="camp.hood">${CAMPAIGN.map(x => `<option value="${x.id}" ${x.id === P.hood ? 'selected' : ''}>Floor ${x.floor}: ${esc(x.name)}</option>`).join('')}</select></div>
    <div class="g-tag">${esc(n.tagline || '')}</div>
    <div class="subtabs">${subs.map(([k, l]) => `<button class="${P.sub === k ? 'on' : ''}" data-act="campSub" data-id="${k}">${l}</button>`).join('')}</div>${body}
    <div class="muted small" style="margin-top:10px">Notes carried over from your first DCCVTT build. Check them against the Game Master's Toolkit.</div>`;
}
function campAct(name, id) {
  const P = toolUI.camp, n = CAMPAIGN.find(x => x.id === P.hood);
  switch (name) {
    case 'campSub': P.sub = id; P.last = ''; renderTool(); return true;
    case 'campSpawn': { const e = BESTIARY[num(id)]; if (e) mutate(() => spawnFromBestiary(e, 1)); toast(`${e ? e.name : 'Mob'} spawned near the middle of the map.`); renderTool(); return true; }
    case 'campRoll': { const arr = (n && n[id]) || []; if (!arr.length) return true; const c = campText(pick(arr)); P.last = `${c.t ? `<b>${esc(c.t)}</b> ` : ''}${esc(c.b)}`; renderTool(); return true; }
  }
  return false;
}


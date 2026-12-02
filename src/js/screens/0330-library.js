/* ----- Library: the book's skills, spells and debuffs, with "teach to crawler" ----- */
const libUI = { sub: 'skills', q: '', open: null, kind: 'all' };
function libraryTab() {
  const q = libUI.q.trim().toLowerCase(), sel = tok(state.sel.attacker), crawler = sel && sel.kind === 'crawler' ? sel : null;
  const subs = [['skills', `Skills (${CATALOG.skills.length})`], ['spells', `Spells (${CATALOG.spells.length})`], ['buffs', 'Buffs'], ['debuffs', `Debuffs (${Object.keys(DEBUFFS).length})`]];
  let h = `<div class="subtabs">${subs.map(([k, n]) => `<button class="${libUI.sub === k ? 'on' : ''}" data-act="libSub" data-id="${k}">${n}</button>`).join('')}</div>
    <div class="row"><input id="libQ" class="grow" placeholder="Search…" value="${esc(libUI.q)}" autocomplete="off"></div>
    <div class="muted small" style="margin-bottom:6px">${crawler ? `Teaching goes to <b>${esc(crawler.name)}</b> (selected).` : 'Select a crawler on the map to teach them from here.'}</div>`;
  if (libUI.sub === 'skills') {
    h += `<div class="row chips">${[['all', 'All'], ['attack', '⚔️ Attack'], ['utility', '🛠️ Utility']].map(([k, n]) => `<button class="sm ${libUI.kind === k ? 'pri' : ''}" data-act="libKind" data-id="${k}">${n}</button>`).join('')}</div>`;
    const list = CATALOG.skills.filter(d => (libUI.kind === 'all' || d.kind === libUI.kind) && (!q || (d.n + ' ' + d.r1 + ' ' + (d.mod || '')).toLowerCase().includes(q)));
    h += list.slice(0, 160).map(d => { const has = crawler && crawler.skills.some(x => low(x.name) === low(d.n));
      return `<div class="libRow"><div class="row"><b class="grow">${esc(d.n)}</b><span class="tag ${d.kind === 'attack' ? 'atk' : 'util'}">${d.kind === 'attack' ? 'Attack' : 'Utility'}</span>${d.mod ? `<span class="tag">${esc(d.mod)}</span>` : ''}
        <button class="sm" data-act="libOpen" data-id="k:${esc(d.n)}">${libUI.open === 'k:' + d.n ? '▴' : '▾'}</button>${crawler ? `<button class="sm ${has ? '' : 'pri'}" data-act="libTeach" data-id="k:${esc(d.n)}" ${has ? 'disabled' : ''}>${has ? 'Known' : 'Teach'}</button>` : ''}</div>
        <div class="muted small">${esc(String(d.r1 || '').split('\n').join(' ').slice(0, 140))}</div>${libUI.open === 'k:' + d.n ? skillDetail(d) + vfxEditor('k', d.n) : ''}</div>`; }).join('');
  } else if (libUI.sub === 'spells') {
    const list = CATALOG.spells.filter(d => !q || (d.n + ' ' + (d.favored || '') + ' ' + d.r1).toLowerCase().includes(q));
    h += list.slice(0, 160).map(d => { const has = crawler && crawler.spells.some(x => low(x.name) === low(d.n));
      return `<div class="libRow"><div class="row"><b class="grow">${esc(d.n)}</b>${d.mana ? `<span class="tag spell">${esc(d.mana)} MP</span>` : ''}${d.rng ? `<span class="tag">${esc(d.rng)}</span>` : ''}
        <button class="sm" data-act="libOpen" data-id="p:${esc(d.n)}">${libUI.open === 'p:' + d.n ? '▴' : '▾'}</button>${crawler ? `<button class="sm ${has ? '' : 'pri'}" data-act="libTeach" data-id="p:${esc(d.n)}" ${has ? 'disabled' : ''}>${has ? 'Known' : 'Teach'}</button>` : ''}</div>
        <div class="muted small">${esc(String(d.r1 || '').split('\n').join(' ').slice(0, 140))}</div>${libUI.open === 'p:' + d.n ? spellDetail(d) + vfxEditor('p', d.n) : ''}</div>`; }).join('');
  } else if (libUI.sub === 'buffs') {
    h += BUFF_PRESETS.filter(b => !q || (b.name + b.note).toLowerCase().includes(q)).map(b => `<div class="libRow"><div class="row"><b class="grow">${esc(b.name)}</b>${modText(b.mods) ? `<span class="tag util">${esc(modText(b.mods))}</span>` : ''}<span class="tag">${b.rounds ? b.rounds + ' rounds' : 'Until removed'}</span>
      ${sel ? `<button class="sm pri" data-act="libBuff" data-id="${esc(b.name)}">Give to ${esc(sel.name)}</button>` : ''}</div><div class="muted small">${esc(b.note)}</div></div>`).join('');
  } else {
    h += Object.entries(DEBUFFS).filter(([n, d]) => !q || (n + ' ' + (d.fx || '')).toLowerCase().includes(q)).map(([n, d]) => `<div class="libRow"><div class="row"><b class="grow">${esc(n)}</b>${d.rounds ? `<span class="tag">${d.rounds} rounds</span>` : ''}${d.dmg ? `<span class="tag atk">${esc(d.dmg)}</span>` : ''}
      ${sel ? `<button class="sm" data-act="libDebuff" data-id="${esc(n)}">Give to ${esc(sel.name)}</button>` : ''}</div><div class="muted small">${esc(d.fx || '')}</div></div>`).join('');
  }
  return h;
}
function libAct(name, id) {
  switch (name) {
    case 'libSub': libUI.sub = id; libUI.open = null; renderSide(); return true;
    case 'libKind': libUI.kind = id; renderSide(); return true;
    case 'libOpen': libUI.open = libUI.open === id ? null : id; renderSide(); return true;
    case 'libTeach': { const t = tok(state.sel.attacker); if (!t || t.kind !== 'crawler') return true; const [k, n] = [id.slice(0, 1), id.slice(2)];
      mutate(() => { if (k === 'k') { t.skills.push({ name: n, rank: 1 }); log(`${t.name} learns ${n} (Rank 1).`); } else { t.spells.push({ name: n, rank: 1 }); log(`${t.name} learns the Spell ${n}.`); } }); return true; }
    case 'libBuff': { const t = tok(state.sel.attacker); if (t) mutate(() => log(addBuff(t, id))); return true; }
    case 'libDebuff': { const t = tok(state.sel.attacker); if (t) mutate(() => log(addDebuff(t, id, { gm: true }))); return true; }
  }
  return false;
}


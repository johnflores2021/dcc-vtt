/* ---------- Races, Classes and Deities (Core Rulebook p. 128-168) ---------- */
// Race & Class benefits go into the Unenhanced Stats (p. 56), so they're added to the crawler's base numbers and recorded,
// so a different pick (or removing it) undoes exactly what was added. During selection Skills cap at Rank 10 (p. 128).
const RC = JSON.parse(document.getElementById('rcData').textContent);
const STATN = { str: 'Strength', int: 'Intelligence', con: 'Constitution', dex: 'Dexterity', cha: 'Charisma' };
const rcFind = (kind, n) => (kind === 'race' ? RC.races : kind === 'cls' ? RC.classes : RC.deities).find(x => x.n === n);
toolUI.rc = { id: '', tab: 'race', race: '', cls: '', deity: '', tier: 'Acolyte', type: 'all' };
function rcBenefits(d) {
  const out = [];
  if (d.size) out.push(`Size: ${SIZE_CLASSES[d.size]} (${d.size})${d.animal ? '; Animal' : ''}`); else if (d.size === null) out.push('Size: unchanged');
  const ss = Object.entries(d.s || {}); if (ss.length) out.push(ss.map(([k, v]) => `${v > 0 ? '+' : '−'}${Math.abs(v)} ${STATN[k]}`).join(', '));
  const ks = Object.entries(d.k || {}); if (ks.length) out.push('Skills: ' + ks.map(([k, v]) => `+${v} ${k}`).join(', '));
  const ps = Object.entries(d.p || {}); if (ps.length) out.push('Spells: ' + ps.map(([k, v]) => `+${v} ${k}`).join(', '));
  if (d.dr) out.push(`+${d.dr} DR`); if (d.mv) out.push(`+${d.mv} ft Move`);
  return out;
}
function rcWarn(t, kind, d) { // prerequisites the app can check; everything else is listed for the GM
  if (!d) return [];
  const w = [], race = rcFind('race', toolUI.rc.race) || rcFind('race', t.race), cls = kind === 'cls' ? d : rcFind('cls', toolUI.rc.cls);
  if (d.pre) w.push(`Prerequisite: ${d.pre}`);
  if (kind === 'cls' && d.earth && race && !race.earth) w.push('Earth Classes are only for Earth-based Races.');
  if (kind === 'cls' && d.deity && race && race.nodeity) w.push(`${race.n} cannot worship a deity, and this Class must.`);
  if (kind === 'deity' && race && race.nodeity) w.push(`${race.n} cannot worship a deity.`);
  if (kind === 'deity' && toolUI.rc.tier === 'Zealot' && !(cls && /Cleric|Paladin/.test(cls.t))) w.push('Zealot (Tier 3) is for Cleric- and Paladin-type Classes; Devotee is the highest rank for everyone else.');
  if (kind === 'race' && cls && cls.earth && !d.earth) w.push(`${cls.n} is an Earth Class; this Race isn't Earth-based.`);
  if (kind === 'cls' && /Cat-based/.test(d.pre || '') && race && !/^(Cat|Cat Girl\/Cat Boy|Tigran)$/.test(race.n)) w.push('This Class is only for Cat, Cat Girl/Boy and Tigran crawlers.');
  const rk = /Rank 5\+ in (?:the )?([A-Z][\w’' ]+?)(?: Skill)?(?: and|$|,)/.exec(d.pre || ''); if (rk && !/any/i.test(rk[1]) && rankOf(t, rk[1].trim()) < 5) w.push(`${t.name} has ${rk[1].trim()} at Rank ${rankOf(t, rk[1].trim())}.`);
  if (F() < 3) w.push(`Race and Class are chosen on the Third Floor (it's Floor ${F()}).`);
  return w;
}
function rcCardHTML(kind, d, t) {
  if (!d) return '<div class="muted small">Pick one from the list.</div>';
  const w = rcWarn(t, kind, d);
  if (kind === 'deity') {
    const st = STATN[d.stat];
    return `<div class="rcCard"><h3>${esc(d.n)}, <span class="muted">${esc(d.title)}</span> <span class="tag">p. 163–168</span></h3>
      <div class="kv small"><span>Temple</span><b>${esc(d.temple)}</b><span>Daily offering</span><b>${esc(d.offering)}</b><span>Rival</span><b>${esc(d.rival)}</b><span>Likely sponsor</span><b>${esc(d.sponsor)}</b><span>Signature Skills</span><b>${esc(d.skills)}</b><span>Signature Stat</span><b>${st}</b></div>
      ${['Acolyte', 'Devotee', 'Zealot'].map((k, i) => `<div class="rcTier"><b>${k} (Tier ${i + 1})</b><ul>${[...d['t' + (i + 1)], ...(i === 2 ? [`+5 ${st} (signature Stat)`] : [])].map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}
      <details class="small"><summary>Rules for every worshiper</summary>${Object.entries(RC.tiers).map(([k, xs]) => `<b>${k}</b><ul>${xs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`).join('')}</details>
      ${w.map(x => `<div class="rcWarn">⚠ ${esc(x)}</div>`).join('')}</div>`;
  }
  return `<div class="rcCard"><h3>${d.earth ? '🌎 ' : ''}${esc(d.n)} ${d.t ? `<span class="muted small">${esc(d.t)}</span>` : ''} <span class="tag">p. ${d.pg}</span></h3>
    ${w.map(x => `<div class="rcWarn">⚠ ${esc(x)}</div>`).join('')}
    <ul>${rcBenefits(d).map(x => `<li><b>${esc(x)}</b></li>`).join('')}${(d.c || []).map(x => `<li class="rcChoice">✋ ${esc(x)} <span class="muted">(your choice: add it on the sheet)</span></li>`).join('')}${(d.f || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
}
function rcHTML() {
  const U = toolUI.rc, t = tok(U.id); if (!t) return '<div class="muted">That crawler is gone.</div>';
  const types = [...new Set(RC.classes.flatMap(c => c.t.split(', ')))].sort();
  const race = rcFind('race', U.race), cls = rcFind('cls', U.cls), dei = rcFind('deity', U.deity);
  const list = U.tab === 'race' ? RC.races.map(r => [r.n, `${r.earth ? '🌎 ' : '👽 '}${r.n}`, r.pre]) : U.tab === 'cls' ? RC.classes.filter(c => U.type === 'all' || c.t.split(', ').includes(U.type)).map(c => [c.n, `${c.earth ? '🌎 ' : ''}${c.n}`, c.t])
    : RC.deities.map(d => [d.n, d.n, d.title]);
  const sel = U.tab === 'race' ? U.race : U.tab === 'cls' ? U.cls : U.deity;
  return `<div class="g-k">🧬 RACE, CLASS & DEITY · BOOK P. 128–168</div><h2 class="g-t">${esc(t.name)}</h2>
    <div class="muted small" style="margin-bottom:6px">Now: <b>${esc(t.race || 'Human')}</b>${t.cls ? ` · <b>${esc(t.cls)}</b>` : ''}${t.deity ? ` · worships <b>${esc(t.deity)}</b> (${esc(t.devotion || 'Acolyte')})` : ''}. Picking here adds the book's numbers to the crawler; changing a pick takes the old one back off. 🌎 = Earth-based (Earth Classes need an Earth Race).</div>
    <div class="subtabs">${[['race', `Race${race ? ': ' + race.n : ''}`], ['cls', `Class${cls ? ': ' + cls.n : ''}`], ['deity', `Deity${dei ? ': ' + dei.n : ''}`]].map(([k, n]) => `<button class="${U.tab === k ? 'on' : ''}" data-act="rcTab" data-id="${k}">${esc(n)}</button>`).join('')}</div>
    <div class="rcWrap"><div class="rcList">${U.tab === 'cls' ? `<select data-mf="rc.type"><option value="all">All Class types</option>${types.map(x => `<option ${U.type === x ? 'selected' : ''}>${x}</option>`).join('')}</select>` : ''}
      <button class="rcItem ${!sel ? 'on' : ''}" data-act="rcPick" data-id="">${U.tab === 'race' ? '— No book Race (as on Floors 1–2)' : U.tab === 'cls' ? '— No Class' : '— No deity'}</button>
      ${list.map(([n, label, sub]) => `<button class="rcItem ${sel === n ? 'on' : ''}" data-act="rcPick" data-id="${esc(n)}"><b>${esc(label)}</b>${sub ? `<i>${esc(sub)}</i>` : ''}</button>`).join('')}</div>
      <div class="rcDetail">${rcCardHTML(U.tab, U.tab === 'race' ? race : U.tab === 'cls' ? cls : dei, t)}
        ${U.tab === 'deity' && dei ? `<div class="row"><label>Rank</label><select data-mf="rc.tier">${['Acolyte', 'Devotee', 'Zealot'].map(x => `<option ${U.tier === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>` : ''}</div></div>
    <div class="row" style="margin-top:10px"><span class="muted small grow">Skills cap at Rank 10 while choosing (p. 128). Stat points from levels: (Level − 1) × 3 = ${Math.max(0, (num(t.level, 1) - 1) * 3)}.</span>
      <button data-act="rcRandom" title="Pick a random Race, a Class that fits it, and a deity if the Class needs one">🎲 Random</button><button data-close="1">Cancel</button><button class="pri" data-act="rcApply">Apply to ${esc(t.name.split(' ')[0])}</button></div>`;
}
function rcUndo(t, kind) {
  const P = (t.rcPkg || {})[kind]; if (!P) return;
  Object.entries(P.s || {}).forEach(([k, v]) => { t[k] = num(t[k]) - v; });
  for (const [n, add] of Object.entries(P.k || {})) { const s = t.skills.find(x => low(x.name) === low(n)); if (!s) continue; s.rank = num(s.rank) - add; if (s.rank <= 0) t.skills = t.skills.filter(x => x !== s); }
  for (const [n, add] of Object.entries(P.p || {})) { const s = t.spells.find(x => low(x.name) === low(n)); if (!s) continue; s.rank = num(s.rank) - add; if (s.rank <= 0) t.spells = t.spells.filter(x => x !== s); }
  if (P.dr) t.dr = num(t.dr) - P.dr; if (P.mv) t.move = num(t.move) - P.mv;
  if (P.size != null) { t.sizeClass = P.size; t.size = P.tsize; }
  if (P.dv != null) t.darkvision = P.dv;
  delete t.rcPkg[kind];
}
function rcGive(t, kind, d) {
  if (!d) return; const P = { s: {}, k: {}, p: {} };
  for (const [k, v] of Object.entries(d.s || {})) { const was = num(t[k]); t[k] = Math.max(1, was + v); P.s[k] = t[k] - was; }
  for (const [n, v] of Object.entries(d.k || {})) { let s = t.skills.find(x => low(x.name) === low(n)); if (!s) { s = { name: n, rank: 0 }; t.skills.push(s); } const was = num(s.rank); s.rank = Math.max(was, Math.min(10, was + v)); P.k[n] = s.rank - was; if (!P.k[n] && !was) t.skills = t.skills.filter(x => x !== s); }
  for (const [n, v] of Object.entries(d.p || {})) { let s = t.spells.find(x => low(x.name) === low(n)); if (!s) { s = { name: n, rank: 0 }; t.spells.push(s); } const was = num(s.rank); s.rank = Math.max(was, Math.min(10, was + v)); P.p[n] = s.rank - was; }
  if (d.dr) { P.dr = d.dr; t.dr = num(t.dr) + d.dr; } if (d.mv) { P.mv = d.mv; t.move = num(t.move) + d.mv; }
  if (d.size) { P.size = t.sizeClass; P.tsize = t.size; t.sizeClass = d.size; t.size = d.size <= 4 ? 1 : d.size === 5 ? 2 : d.size === 6 ? 3 : 4; }
  if (d.dv) { P.dv = !!t.darkvision; t.darkvision = true; }
  (t.rcPkg = t.rcPkg || {})[kind] = P;
}
function rcSetDeity(t, name, tier) {
  const P = (t.rcPkg || {}).deity; if (P && P.stat) t[P.stat] = num(t[P.stat]) - P.add; if (t.rcPkg) delete t.rcPkg.deity;
  t.deity = name || ''; t.devotion = name ? tier || 'Acolyte' : '';
  const d = rcFind('deity', name); if (d && tier === 'Zealot') { const was = num(t[d.stat]); t[d.stat] = was + 5; (t.rcPkg = t.rcPkg || {}).deity = { stat: d.stat, add: 5 }; }
}
function rcApply() {
  const U = toolUI.rc, t = tok(U.id); if (!t) return;
  const race = rcFind('race', U.race), cls = rcFind('cls', U.cls), before = `${t.race || 'Human'} ${t.cls || ''}`.trim(), notes = [];
  const curR = (t.rcPkg || {}).race;
  if ((race ? race.n : '') !== (curR ? curR.n : '')) { rcUndo(t, 'race'); if (race) { rcGive(t, 'race', race); t.rcPkg.race.n = race.n; t.race = race.n; } else if (curR) t.race = 'Human'; }
  if ((cls ? cls.n : '') !== (((t.rcPkg || {}).cls || {}).n || '')) { rcUndo(t, 'cls'); if (cls) { rcGive(t, 'cls', cls); t.rcPkg.cls.n = cls.n; } t.cls = cls ? cls.n : ''; }
  if (U.deity !== (t.deity || '') || (U.deity && U.tier !== (t.devotion || 'Acolyte'))) rcSetDeity(t, U.deity, U.tier);
  t.hb = Math.min(t.hb, t.hbSlots);
  log(`🧬 ${t.name}: ${before} → ${t.race || 'Human'}${t.cls ? ' ' + t.cls : ''}${t.deity ? `, worships ${t.deity} (${t.devotion})` : ''}.`);
}
function rcSheetHTML(t) { // features the crawler carries, on the sheet
  const race = rcFind('race', t.race), cls = rcFind('cls', t.cls), dei = rcFind('deity', t.deity);
  if (!race && !cls && !dei) return `<div class="row small"><span class="muted grow">No book Race or Class applied yet (Third Floor+).</span><button class="sm" data-act="rcOpen" data-id="${t.id}">🧬 Race, Class & Deity</button></div>`;
  const tierIdx = ['Acolyte', 'Devotee', 'Zealot'].indexOf(t.devotion || 'Acolyte');
  return `<details class="rcSheet"><summary><b>🧬 ${esc(race ? race.n : t.race || 'Human')}${cls ? ' · ' + esc(cls.n) : ''}${dei ? ' · ' + esc(dei.n) + ' (' + esc(t.devotion || 'Acolyte') + ')' : ''}</b> <span class="muted small">features</span>
      <button class="sm" data-act="rcOpen" data-id="${t.id}" style="float:right">Change</button></summary>
    ${[race, cls].filter(Boolean).map(d => `<div class="small"><b>${esc(d.n)}</b>${(d.c || []).length ? `<div class="rcChoice">✋ Still to pick: ${d.c.map(esc).join('; ')}</div>` : ''}<ul>${(d.f || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}
    ${dei ? `<div class="small"><b>${esc(dei.n)}</b> · offering: ${esc(dei.offering)} · rival: ${esc(dei.rival)}<ul>${[1, 2, 3].filter(i => i <= tierIdx + 1).flatMap(i => dei['t' + i]).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}</details>`;
}
function rcAct(name, id) {
  const U = toolUI.rc;
  switch (name) {
    case 'rcOpen': { const t = tok(id); if (!t) return true; Object.assign(U, { id, tab: 'race', type: 'all', race: (t.rcPkg || {}).race ? t.rcPkg.race.n : '', cls: (t.rcPkg || {}).cls ? t.rcPkg.cls.n : '', deity: t.deity || '', tier: t.devotion || 'Acolyte' }); openTool('rc'); return true; }
    case 'rcTab': U.tab = id; renderTool(); return true;
    case 'rcPick': if (U.tab === 'race') U.race = id; else if (U.tab === 'cls') U.cls = id; else U.deity = id; renderTool(); return true;
    case 'rcApply': mutate(rcApply); closeModal(); renderSide(); return true;
  }
  return false;
}


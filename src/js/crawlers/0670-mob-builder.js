/* ---------- Mob Builder (Core Rulebook p. 270-273, Tables 50 and 51) ---------- */
// Mobs: base 1 in each stat + 3 points per Level; HB slots = Level (max 10). Bosses: base 5 + Table 50 points per Level; HB 10+F to 40+F.
// Surprise = 10 + Int Mod, Evade = 10 + Dex Mod (+F in play). DR = Floor (armor +1/+2, casters −1/−2). Damage dice by Level (Table 51), −1d for an Area, −1d for a triggered extra effect.
const T51 = [[1, 4, 1, '1'], [5, 9, 2, '2'], [10, 29, 3, '3–4'], [30, 59, 5, '5–7'], [60, 99, 7, '8–10'], [100, 159, 9, '11–13'], [160, 249, 12, '14–16'], [250, 1e9, 15, '17–18']];
const t51 = lvl => T51.find(r => lvl >= r[0] && lvl <= r[1]) || T51[0];
const t51Floor = f => T51.find(r => { const [a, b] = r[3].split('–').map(Number); return f >= a && f <= (b || a); }) || T51[T51.length - 1];
const MB_STATS = ['str', 'int', 'con', 'dex', 'cha'];
const MB_TIERS = ['Mob', 'NPC', ...Object.keys(BOSS_TIERS).map(k => k + ' Boss')];
const MB_TYPES = ['Humanoid', 'Beastly', 'Animal', 'Undead', 'Ooze', 'Construct', 'Elemental', 'Demon', 'Plant', 'Insect'];
const mbNew = () => ({ name: '', tier: 'Mob', level: Math.max(1, t51Floor(F())[0]), floor: F(), sizeClass: 4, type: 'Humanoid', armor: 0, move: '20+S', stats: { str: 1, int: 1, con: 1, dex: 1, cha: 1 },
  attacks: [{ name: 'Claw', stat: 'str', die: 6, type: 'Slashing', range: 5, area: '', debuff: '', trigger: 'On an Evade Major Fail or worse' }], notes: '', count: 1, editId: null });
toolUI.mb = mbNew();
const mbBoss = M => /Boss$/.test(M.tier) ? BOSS_TIERS[M.tier.replace(/ Boss$/, '')] : null;
const mbBase = M => mbBoss(M) ? 5 : 1;
const mbPts = M => num(M.level, 1) * (mbBoss(M) ? mbBoss(M).pts : 3);
const mbSpent = M => MB_STATS.reduce((s, k) => s + (num(M.stats[k]) - mbBase(M)), 0);
const mbHB = M => mbBoss(M) ? mbBoss(M).hb + num(M.floor, 1) : Math.min(10, Math.max(1, num(M.level, 1)));
function mbAtk(M, a) {
  const mod = statMod(num(M.stats[a.stat || 'str'], 1)), n = Math.max(1, t51(num(M.level, 1))[2] - (a.area ? 1 : 0) - (a.debuff && /fail|lose|loses|slot/i.test(a.trigger) && !/any hit|on a hit/i.test(a.trigger) ? 1 : 0));
  return { name: a.name || 'Attack', hit: 10 + mod, dmg: `${n}d${num(a.die, 6)}+${mod}`, type: a.type || '', range: num(a.range, 5), area: a.area || undefined, effects: a.debuff ? [{ trigger: a.trigger, debuff: a.debuff }] : [] };
}
function mbEntry(M) {
  const s = M.stats, e = { name: M.name.trim() || 'Custom Mob', source: 'Custom', page: '', custom: true, cid: M.editId || uid(), tier: M.tier, size: SIZE_CLASSES[M.sizeClass], sizeClass: num(M.sizeClass, 4), type: M.type,
    zone: 'Custom Mobs', floor: num(M.floor, 1), hbSlots: mbHB(M), slotValue: statMod(num(s.con, 1)), level: num(M.level, 1), surprise: 10 + statMod(num(s.int, 1)), evade: 10 + statMod(num(s.dex, 1)),
    move: M.move || '20+S', dr: Math.max(0, num(M.floor, 1) + num(M.armor)), attacks: M.attacks.map(a => mbAtk(M, a)), noteNames: [], hasNotes: !!M.notes, notes: M.notes, build: JSON.parse(JSON.stringify(M)) };
  MB_STATS.forEach(k => { e[k] = num(s[k], 1); e[k + 'Mod'] = statMod(e[k]); });
  return e;
}
function syncCustomMobs() { for (let i = BESTIARY.length - 1; i >= 0; i--) if (BESTIARY[i].custom) BESTIARY.splice(i, 1); (state.customMobs || []).forEach(e => BESTIARY.push(e)); }
bestiaryTab = (orig => function () { syncCustomMobs(); return `<div class="row"><button class="sm pri" data-act="mbOpen">🛠️ Build a Mob or Boss</button><span class="muted small grow">${(state.customMobs || []).length} custom · saved with this campaign</span></div>` + orig(); })(bestiaryTab);
bestiaryDetail = (orig => function (e) { const h = orig(e); return e.custom ? h.replace(/<\/div>$/, `<div class="row"><button class="sm" data-act="mbEdit" data-id="${e.cid}">✏️ Edit in Mob Builder</button><button class="sm warn" data-act="mbDel" data-id="${e.cid}">Delete</button></div></div>`) : h; })(bestiaryDetail);
function mbAuto(M) { // spread points: the main attack's Stat first, then Con and Dex
  const main = (M.attacks[0] || {}).stat || 'str', order = [main, 'con', 'dex', ...MB_STATS.filter(k => ![main, 'con', 'dex'].includes(k))], w = { [order[0]]: .4, [order[1]]: .25, [order[2]]: .2, [order[3]]: .1, [order[4]]: .05 };
  let pts = mbPts(M); MB_STATS.forEach(k => { M.stats[k] = mbBase(M) + Math.floor(pts * w[k]); }); let left = pts - mbSpent(M), i = 0; while (left-- > 0) M.stats[order[i++ % 3]]++;
}
function mbHTML() {
  const M = toolUI.mb, left = mbPts(M) - mbSpent(M), row = t51(num(M.level, 1)), fl = t51Floor(num(M.floor, 1)), e = mbEntry(M);
  const fld = (k, attrs = '') => `data-mf="mb.${k}" ${attrs}`;
  return `<div class="g-k">🛠️ MOB BUILDER · BOOK P. 270–273</div><h2 class="g-t">${M.editId ? 'Edit' : 'Build'} a ${/Boss/.test(M.tier) ? 'Boss' : 'Mob'}</h2>
    <div class="g-sec"><div class="grid2">
      <div><label>Name</label><input ${fld('name')} value="${esc(M.name)}" placeholder="Something memorable"></div>
      <div><label>Tier</label><select ${fld('tier')}>${MB_TIERS.map(x => `<option ${M.tier === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
      <div><label>Level</label><input type="number" min="1" max="400" ${fld('level')} value="${num(M.level, 1)}"></div>
      <div><label>Floor</label><input type="number" min="1" max="18" ${fld('floor')} value="${num(M.floor, 1)}"></div>
      <div><label>Size</label><select ${fld('sizeClass')}>${SIZE_CLASSES.map((n, k) => k ? `<option value="${k}" ${num(M.sizeClass) === k ? 'selected' : ''}>${n} (${k})</option>` : '').join('')}</select></div>
      <div><label>Type</label><input list="mbTypes" ${fld('type')} value="${esc(M.type)}"><datalist id="mbTypes">${MB_TYPES.map(x => `<option value="${x}">`).join('')}</datalist></div>
      <div><label>Armor</label><select ${fld('armor')}>${[[-2, 'Spellcaster −2'], [-1, 'Spellcaster −1'], [0, 'None (DR = Floor)'], [1, 'Leather / hide +1'], [2, 'Chainmail / plates +2']].map(([v, n]) => `<option value="${v}" ${num(M.armor) === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div><label>Move</label><input ${fld('move')} value="${esc(M.move)}" placeholder="20+S"></div></div>
      <div class="muted small" style="margin-top:4px">Table 51: Level ${num(M.level, 1)} → <b>${row[2]}d</b> damage, typical of Floor ${row[3]}. Floor ${num(M.floor, 1)} Mobs are usually Level ${fl[0]}–${fl[1] > 999 ? '250+' : fl[1]}${/Boss/.test(M.tier) ? '; Bosses come from the next row down (Neighborhood low, City high)' : ''}.</div></div>
    <div class="g-sec"><div class="row"><b class="grow">Stats</b><span class="${left < 0 ? 'bad' : left ? 'warnTxt' : 'muted'} small">${mbPts(M)} points (${mbBoss(M) ? `base 5, ${mbBoss(M).pts} per Level` : 'base 1, 3 per Level'}) · ${left} left</span><button class="sm" data-act="mbAuto">Auto-spread</button></div>
      <div class="grid5">${MB_STATS.map(k => `<div><label>${k[0].toUpperCase() + k.slice(1)} (+${statMod(num(M.stats[k], 1))})</label><input type="number" min="${mbBase(M)}" data-mf="mb.stat.${k}" value="${num(M.stats[k], 1)}"></div>`).join('')}</div></div>
    <div class="g-sec"><div class="row"><b class="grow">Attacks</b><button class="sm" data-act="mbAtkAdd">+ Attack</button></div>
      ${M.attacks.map((a, i) => { const x = mbAtk(M, a); return `<div class="mbAtk"><div class="row"><input class="grow" data-mf="mb.atk.${i}.name" value="${esc(a.name)}" placeholder="Bite, Fireball…">
        <select data-mf="mb.atk.${i}.stat">${MB_STATS.map(k => `<option value="${k}" ${a.stat === k ? 'selected' : ''}>${k.toUpperCase()}</option>`).join('')}</select>
        <select data-mf="mb.atk.${i}.die">${[4, 6, 8, 10, 12].map(d => `<option value="${d}" ${num(a.die, 6) === d ? 'selected' : ''}>d${d}</option>`).join('')}</select>
        <input list="mbDmgTypes" data-mf="mb.atk.${i}.type" value="${esc(a.type)}" placeholder="Damage type" style="width:110px"><button class="sm warn" data-act="mbAtkDel" data-id="${i}">✕</button></div>
        <div class="row"><label style="width:auto">Range</label><input type="number" min="5" step="5" data-mf="mb.atk.${i}.range" value="${num(a.range, 5)}" style="width:60px"><input class="grow" data-mf="mb.atk.${i}.area" value="${esc(a.area)}" placeholder="Area (e.g. 15ft Cone) — costs 1d">
          <input list="mbDebuffs" data-mf="mb.atk.${i}.debuff" value="${esc(a.debuff)}" placeholder="Debuff" style="width:110px"><select data-mf="mb.atk.${i}.trigger">${['On a hit', 'On an Evade Fail or worse', 'On an Evade Major Fail or worse', 'When the target loses 1+ HB slots'].map(x => `<option ${a.trigger === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div class="muted small">→ <b>${x.hit}+F</b> to hit · <b>${x.dmg}</b> ${esc(x.type)}${x.area ? ' · ' + esc(x.area) : ` · ${x.range} ft`}${a.debuff ? ` · ${esc(a.trigger)}: ${esc(a.debuff)}` : ''}</div></div>`; }).join('')}
      <datalist id="mbDmgTypes">${['Bludgeoning', 'Piercing', 'Slashing', 'Fire', 'Ice', 'Electric', 'Acid', 'Poison', 'Psychic', 'Sonic', 'Force', 'Necrotic', 'Holy'].map(x => `<option value="${x}">`).join('')}</datalist>
      <datalist id="mbDebuffs">${Object.keys(DEBUFFS).map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <div class="muted small">Book advice: a d6 is standard. Debuff-on-any-hit attacks can use d4s. Area attacks and attacks with triggered extras lose 1d (done for you).</div></div>
    <div class="g-sec"><label>Notes (abilities, tactics, weaknesses the crawlers can find with Look for Clues)</label><textarea data-mf="mb.notes" rows="2" style="width:100%">${esc(M.notes)}</textarea></div>
    <div class="g-sec small"><b>Stat block:</b> ${esc(e.tier)}; ${esc(e.size)} (${e.sizeClass}), ${esc(e.type)} · Level ${e.level} · HB ${e.hbSlots} slots × ${e.slotValue} · Surprise ${e.surprise}+F · Evade ${e.evade}+F · Move ${esc(e.move)} · DR ${e.dr}</div>
    <div class="row"><span class="grow"></span><label style="width:auto">Spawn ×</label><input type="number" min="1" max="20" ${fld('count')} value="${num(M.count, 1)}" style="width:54px">
      <button data-act="mbSave" data-id="0">💾 Save to Bestiary</button><button class="pri" data-act="mbSave" data-id="1">💾 Save & spawn</button></div>`;
}
const _toolField = toolField;
toolField = function (el) {
  const path = el.dataset.mf || '';
  if (path.startsWith('mb.stat.') || path.startsWith('mb.atk.')) { const M = toolUI.mb, p = path.split('.');
    if (p[1] === 'stat') M.stats[p[2]] = Math.max(mbBase(M), num(el.value, 1)); else { const a = M.attacks[num(p[2])]; if (a) a[p[3]] = el.value; }
    if (el.tagName === 'SELECT' || el.type === 'number') renderTool(); return true; }
  const r = _toolField(el); if (path.startsWith('mb.') && el.type === 'number') renderTool(); return r;
};
function mbAct(name, id) {
  const M = toolUI.mb;
  switch (name) {
    case 'mbOpen': toolUI.mb = mbNew(); openTool('mb'); return true;
    case 'mbEdit': { const e = (state.customMobs || []).find(x => x.cid === id); if (!e) return true; toolUI.mb = { ...JSON.parse(JSON.stringify(e.build)), editId: e.cid, count: 1 }; openTool('mb'); return true; }
    case 'mbDel': { if (!confirm('Delete this custom Mob from the Bestiary? Tokens already on the map stay.')) return true; mutate(() => { state.customMobs = (state.customMobs || []).filter(x => x.cid !== id); }); syncCustomMobs(); renderSide(); return true; }
    case 'mbAuto': mbAuto(M); renderTool(); return true;
    case 'mbAtkAdd': M.attacks.push({ name: '', stat: (M.attacks[0] || {}).stat || 'str', die: 6, type: '', range: 5, area: '', debuff: '', trigger: 'On an Evade Major Fail or worse' }); renderTool(); return true;
    case 'mbAtkDel': M.attacks.splice(num(id), 1); renderTool(); return true;
    case 'mbSave': {
      if (!M.name.trim()) { toast('Give it a name.'); return true; }
      const left = mbPts(M) - mbSpent(M); if (left < 0 && !confirm(`${-left} stat points over the book's budget. Save anyway?`)) return true;
      const e = mbEntry(M); M.editId = e.cid;
      mutate(() => { state.customMobs = state.customMobs || []; const i = state.customMobs.findIndex(x => x.cid === e.cid); if (i >= 0) state.customMobs[i] = e; else state.customMobs.push(e);
        syncCustomMobs(); if (id === '1') { const ids = new Set(state.tokens.map(t => t.id)); spawnFromBestiary(e, clamp(num(M.count, 1), 1, 20)); state.tokens.filter(t => !ids.has(t.id)).forEach(t => { t.notes = [e.notes, 'Custom Mob (Mob Builder)'].filter(Boolean).join(' · '); }); } log(`🛠️ ${e.name} saved to the Bestiary${id === '1' ? ' and spawned' : ''}.`); });
      closeModal(); tab = 'bestiary'; bUI.floor = 'all'; bUI.zone = 'all'; bUI.q = e.name; renderSide(); return true; }
  }
  return false;
}


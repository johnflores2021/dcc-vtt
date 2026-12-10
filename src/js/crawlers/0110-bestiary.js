/* ---------- Bestiary (Core Rulebook ch. 7–9 + GM Toolkit; mechanics only, printed values) ---------- */
let BESTIARY = [];
try { BESTIARY = JSON.parse(document.getElementById('bestiaryData').textContent); } catch (e) { BESTIARY = []; }
const bUI = { q: '', floor: 'all', zone: 'all', tier: 'all', open: null, count: 1 };
const TIER_MAP = { 'Mob': 'mob', 'NPC': 'mob', 'Neighborhood Boss': 'Neighborhood', 'Borough Boss': 'Borough', 'City Boss': 'City',
  'Province Boss': 'Province', 'Country Boss': 'Country', 'Floor Boss': 'Floor', 'Quest Boss': 'Neighborhood' };
function spawnFromBestiary(e, n) {
  const made = [];
  for (let i = 0; i < n; i++) {
    const t = tokenDefaults('mob'), p = viewCenterCell();
    const base = e.name, same = state.tokens.filter(x => x.name === base || x.name.startsWith(base + ' ')).length;
    Object.assign(t, {
      name: /Boss/.test(e.tier) ? (same ? `${base} ${same + 1}` : base) : mobNumName(base), rnum: !/Boss/.test(e.tier), x: p.x, y: p.y, // v.0232: random numbers, see 1438
      tier: TIER_MAP[e.tier] || 'mob', type: e.type || '', level: e.level || 1,
      sizeClass: e.sizeClass || 4, size: (e.sizeClass || 4) <= 4 ? 1 : e.sizeClass === 5 ? 2 : e.sizeClass === 6 ? 3 : 4,
      str: e.str || 1, int: e.int || 1, con: e.con || 1, dex: e.dex || 1, cha: e.cha || 1,
      hbSlots: e.hbSlots || 1, dr: e.dr != null ? String(e.dr) : '',
      move: parseInt(e.move, 10) || 20, moveText: e.move || '',
      color: /Boss/.test(e.tier) ? '#8a1c7c' : e.tier === 'NPC' ? '#6b7280' : '#b3262c',
      src: { source: e.source, page: e.page, floor: e.floor, zone: e.zone },
      notes: [e.noteNames && e.noteNames.length ? 'Notes: ' + e.noteNames.join(', ') : (e.hasNotes ? 'Has special notes' : ''),
              `See ${e.source} p.${e.page}`, e.tier === 'NPC' ? 'NPC (non-hostile unless provoked)' : ''].filter(Boolean).join(' · '),
      debuffs: [], dead: false, dying: null
    });
    const sv = Array.isArray(e.slotValue) ? e.slotValue[0] : e.slotValue;
    t.slotOverride = sv && sv !== statMod(st(t, 'con')) ? sv : 0;
    // Honour the printed Evade/Surprise even where they differ from the formula
    if (e.evade != null) t.evadeAdj = e.evade - (10 + statMod(st(t, 'dex')));
    if (e.surprise != null) t.surpriseAdj = e.surprise - (10 + statMod(st(t, 'int')));
    t.attacks = (e.attacks || []).map(a => ({ name: a.name, hit: a.hit, dmg: a.dmg, type: a.type || '', range: a.range || 5, effects: a.effects || [],
      notes: [a.area, ...(a.tags || []), ...(a.effects || []).map(f => `${f.trigger}: ${f.debuff}`)].filter(Boolean).join('; ') }));
    t.hb = t.hbSlots; t.actions = state.combat.active ? actionsMax(t) : 0; t.scene = state.mode;
    state.tokens.push(t); made.push(t.name);
  }
  log(`Spawned ${made.join(', ')} (${e.source} p.${e.page}).`);
}


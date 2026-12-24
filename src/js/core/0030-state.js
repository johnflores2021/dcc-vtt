/* ---------- State ---------- */
function defaultState() {
  return {
    version: 2,
    floor: 3,
    map: { ...EXPLORE_MAP },
    exploreScale: 2,   // explore grid is twice as fine as the battle grid
    tokens: [],
    combat: { active: false, round: 0, step: 0, surprise: false },
    clock: { value: 0, unit: 'hours', note: '' },
    sel: { attacker: null, target: null, ring: 'off', ringFt: 30 },
    log: [],
    lastRoll: null,
    roll: null,        // active d20 roll (see Roll engine)
    lastEvade: null,   // { crawlerId, tier } from the most recent Evade roll
    decls: [],         // Phase 1 mob declarations (see Declarations)
    pending: [],       // Phase 3 resolution entries
    evades: {},        // `${declId}:${crawlerId}` → { tier, total, dc, nat }
    locked: {},        // crawlerId → true when locked in for the Reaction phase
    fx: null,          // short-lived hit effect { ids, color, t }
    drops: [],         // items on the ground { id, item, ownerId, x, y, t }
    mode: 'explore',   // 'explore' | 'combat' — what the top bar shows
    time: { elapsed: 0 },                       // game seconds passed (travel, rests, manual)
    fog: { on: false, radius: 8, explored: [] }, // explored cells as "x,y"; lit = within radius of a crawler
    safe: [],          // saferoom cells as "x,y"
    walls: [],         // [x1, y1, x2, y2, 'wall' | 'door' | 'open'] on square corners; block sight unless open
    lights: [],        // { id, x, y, r, color, name } — r in squares
    objects: [],       // { id, name, icon, x, y, light (ft), hidden, trap: { detect, disarm, hit, dmg, type, debuff, aoe, armed, detected } }
    props: [],         // { id, a: asset path, x, y (centre, squares), w, h, rot, kind, block, light } — art from the GM's asset folder
    party: { x: 0, y: 0, set: false }, // the single party token used in Explore
    hood: { name: '', maps: [] }, // the open neighborhood: { name, floor, maps: [{ id, slot: explore|battle|boss, name, file }], explore: mapId, combat: mapId }
    scenes: {},        // the other mode's map, fog, saferooms and drops while it isn't on screen
    cover: { on: false, title: 'The GM is setting up the board', sub: 'Hang tight while the System AI rearranges the dungeon.', hint: 'none', onReveal: 'none', ready: {}, revealT: 0 },
    celebrate: null    // { id, t, title, lines, color } — border flash + banner on every screen
  };
}
const COMBAT_MAP = { cell: 50, offX: 0, offY: 0, cols: 30, rows: 20, width: 0, height: 0, gridColor: '#ffffff', gridOpacity: 0.25, showGrid: true, snap: true };
const EXPLORE_MAP = { ...COMBAT_MAP, cell: 25, cols: 60, rows: 40, gridOpacity: 0.18 }; // twice as many squares, each half the size
const EXPLORE_TRAVEL_SEC = 15;   // seconds per explore square (half of the old 30 s square)
const dblCells = keys => (keys || []).flatMap(k => { const [x, y] = k.split(',').map(Number); return [`${2 * x},${2 * y}`, `${2 * x + 1},${2 * y}`, `${2 * x},${2 * y + 1}`, `${2 * x + 1},${2 * y + 1}`]; });
function densifyExplore(o) { // one-time upgrade of an older save's explore map to the fine grid
  const up = sc => { if (!sc) return; sc.map = { ...sc.map, cell: num(sc.map.cell, 50) / 2, cols: num(sc.map.cols, 30) * 2, rows: num(sc.map.rows, 20) * 2 };
    sc.fog = { ...sc.fog, radius: num(sc.fog && sc.fog.radius, 4) * 2, explored: dblCells(sc.fog && sc.fog.explored) }; sc.safe = dblCells(sc.safe); sc.drops = (sc.drops || []).map(d => ({ ...d, x: d.x * 2, y: d.y * 2 })); };
  if (o.mode === 'explore') { const sc = { map: o.map, fog: o.fog, safe: o.safe, drops: o.drops }; up(sc); Object.assign(o, sc); } else up(o.scenes && o.scenes.explore);
  o.party = { ...o.party, x: num(o.party && o.party.x) * 2, y: num(o.party && o.party.y) * 2 };
  (o.tokens || []).forEach(t => { if (t.kind === 'mob' && t.scene === 'explore') { t.x *= 2; t.y *= 2; } });
  o.exploreScale = 2;
}
function tokenDefaults(kind) {
  const crawler = kind === 'crawler';
  return {
    id: uid(), kind: crawler ? 'crawler' : 'mob', name: crawler ? 'Crawler' : 'Mob',
    x: 0, y: 0, size: 1, sizeClass: 4, color: crawler ? '#2f6fd6' : '#b3262c', hidden: false,
    level: crawler ? 1 : 10, tier: 'mob', type: crawler ? '' : 'Humanoid',
    str: crawler ? 4 : 7, int: crawler ? 4 : 7, con: crawler ? 4 : 7, dex: crawler ? 4 : 7, cha: crawler ? 4 : 7,
    hbSlots: 10, hb: 10, slotOverride: 0,
    mp: crawler ? 4 : 0, mpExtra: 0,
    dr: '', move: 20, moveText: '', evadeAdj: 0, surpriseAdj: 0, edge: 'none', src: null,
    resist: '', vuln: '', immune: '',
    actions: 2, favor: 0, favorUsed: false,
    attacks: crawler ? [] : [{ name: 'Strike', hit: 13, dmg: '3d6+3', type: 'Slashing', range: 5, notes: '' }],
    cd: {}, debuffs: [], dying: null, dead: false, notes: '', mindControlled: false, advVs: [], // advVs: Mob ids this crawler has Advantage against (Evade Nat 20 / Amazing, p. 79)
    petName: '', petIcon: '🐾',
    // crawler sheet
    race: '', cls: '', xp: 0, gold: 0, junk: 0, statPts: 0, grindLvl: 0, grind: {},
    skills: crawler ? [{ name: 'Unarmed Combat', rank: 1 }] : [], spells: [],
    hotbar: Array(10).fill(null), inventory: [],
    equip: { head: null, torso: null, arms: null, legs: null, feet: null, handL: null, handR: null, gloves: null, cape: null, acc: [] }
  };
}
function normalize(s) {
  const d = defaultState(); s = s || {}; const oldScale = s.exploreScale !== 2;
  const out = { ...d, ...s,
    map: { ...d.map, ...(s.map || {}) }, combat: { ...d.combat, ...(s.combat || {}) },
    clock: { ...d.clock, ...(s.clock || {}) }, sel: { ...d.sel, ...(s.sel || {}) },
    log: Array.isArray(s.log) ? s.log : [], decls: Array.isArray(s.decls) ? s.decls : [], pending: Array.isArray(s.pending) ? s.pending : [],
    drops: Array.isArray(s.drops) ? s.drops : [],
    mode: s.mode === 'combat' ? 'combat' : 'explore', time: { ...d.time, ...(s.time || {}) },
    fog: { ...d.fog, ...(s.fog || {}), explored: Array.isArray(s.fog && s.fog.explored) ? s.fog.explored : [] }, safe: Array.isArray(s.safe) ? s.safe : [], walls: Array.isArray(s.walls) ? s.walls : [], lights: Array.isArray(s.lights) ? s.lights : [], props: Array.isArray(s.props) ? s.props : [], objects: Array.isArray(s.objects) ? s.objects : [], hood: { ...d.hood, ...(s.hood || {}), maps: Array.isArray(s.hood && s.hood.maps) ? s.hood.maps : [] }, party: { ...d.party, ...(s.party || {}) }, scenes: s.scenes && typeof s.scenes === 'object' ? s.scenes : {},
    cover: { ...d.cover, ...(s.cover || {}), ready: { ...((s.cover && s.cover.ready) || {}) }, ...(s.cover && s.cover.title === 'Combat incoming' && /^Hostiles are taking/.test(s.cover.sub || '') ? { title: d.cover.title, sub: d.cover.sub, hint: 'none' } : {}) },
    evades: s.evades && typeof s.evades === 'object' ? s.evades : {}, locked: s.locked && typeof s.locked === 'object' ? s.locked : {},
    tokens: (s.tokens || []).map(t => {
      const n = { ...tokenDefaults(t.kind), ...t };
      if (!Array.isArray(n.attacks)) n.attacks = []; if (!Array.isArray(n.debuffs)) n.debuffs = []; if (!Array.isArray(n.buffs)) n.buffs = [];
      ['skills', 'spells', 'inventory', 'advVs'].forEach(k => { if (!Array.isArray(n[k])) n[k] = []; });
      if (!Array.isArray(n.hotbar) || n.hotbar.length !== 10) n.hotbar = Array.from({ length: 10 }, (_, i) => (n.hotbar || [])[i] || null);
      n.equip = { head: null, torso: null, arms: null, legs: null, feet: null, handL: null, handR: null, gloves: null, cape: null, acc: [], ...(n.equip || {}) };
      if (!Array.isArray(n.equip.acc)) n.equip.acc = [];
      n.inventory = n.inventory.map(normItem); capeToSlot(n); if (!n.cd || typeof n.cd !== 'object') n.cd = {};
      return n;
    }) };
  if (oldScale) { if (!s.map) out.map = { ...COMBAT_MAP }; densifyExplore(out); }
  return out;
}

let state = defaultState();
let mapImage = null;
let undoStack = [];
const view = { s: 1, tx: 0, ty: 0 };
let tab = 'inspect', openTok = null, fitted = false;


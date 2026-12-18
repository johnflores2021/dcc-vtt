/* ---------- Light levels, environment modifiers and surprise attacks (Core Rulebook p. 69, 79–80, 189, 200) ---------- */
// Light: each placed light is bright out to its radius and dim out to twice that (a torch: 20 ft bright + 20 ft dim).
// A map's ambient light is Lit by default, so nothing changes until the GM sets a map to Dim or Dark.
const AMBIENT = [['bright', '☀️ Lit'], ['dim', '🌘 Dim'], ['dark', '🌑 Dark']];
const ambientLight = () => (state.fog && state.fog.ambient) || 'bright';
function lightLevelAt(x, y) {
  const amb = ambientLight(); if (amb === 'bright') return 'bright';
  let best = amb === 'dim' ? 1 : 0; const walls = sightWalls();
  for (const L of state.lights || []) {
    const r = num(L.r, 4), d = Math.hypot(x - L.x, y - L.y); if (d > 2 * r) continue;
    const lv = d <= r ? 2 : 1; if (lv <= best || !clearSight(L.x, L.y, x, y, walls) || elevBlockZ(L.x, L.y, lightZ(L), x, y, elevAt(x, y) + .05)) continue;
    best = lv; if (best === 2) break;
  }
  return ['dark', 'dim', 'bright'][best];
}
const lightOf = t => lightLevelAt(t.x + (t.size || 1) / 2, t.y + (t.size || 1) / 2);
const seesInDark = t => !!t && (!!t.darkvision || (t.kind === 'mob' && /dark ?vision|see(s)? in (total )?dark|blindsight|tremorsense/i.test(t.notes || ''))); // Races/Classes that "can see in total darkness", and Mobs whose notes say so
// Cover (p. 79): crates, terrain, cars, low walls between attacker and target, for attacks beyond melee range
function coverBoxes() {
  const out = [];
  for (const o of state.objects || []) if (o.cat === 'Cover' && !o.hidden) out.push({ x0: o.x, y0: o.y, x1: o.x + 1, y1: o.y + 1, name: o.name });
  for (const p of state.props || []) if (p.cover) { const turned = Math.abs(((num(p.rot) % 180) + 180) % 180 - 90) < 45, w = turned ? p.h : p.w, h = turned ? p.w : p.h;
    out.push({ x0: p.x - w / 2, y0: p.y - h / 2, x1: p.x + w / 2, y1: p.y + h / 2, name: assetLabel(p.a) }); }
  return out;
}
function coverBetween(a, b) {
  if (b.cover) return 'marked in cover';
  const ax = a.x + a.size / 2, ay = a.y + a.size / 2, bx = b.x + b.size / 2, by = b.y + b.size / 2, L = Math.hypot(bx - ax, by - ay), steps = Math.ceil(L * 8);
  for (const k of coverBoxes()) {
    const inA = ax > k.x0 && ax < k.x1 && ay > k.y0 && ay < k.y1; if (inA) continue; // the attacker's own crate doesn't count
    for (let i = 1; i < steps; i++) { const x = ax + (bx - ax) * i / steps, y = ay + (by - ay) * i / steps; if (x > k.x0 && x < k.x1 && y > k.y0 && y < k.y1) return k.name; }
  }
  return '';
}
const meleeReach = a => num(a && a.range, 5) <= 10 ? Math.max(5, num(a.range, 5)) : 5;
// Everything the environment adds to a crawler's Attack Skill Check against target b
// v.0112: Ranged Attacks and ranged Spells made within the melee reach of ANY enemy are at Disadvantage (p. 83) —
// not only when shooting the adjacent one. An enemy's reach is its longest melee Attack (5 ft, Reach 10 ft).
const isRangedAtk = a => num(a && a.range, 5) > 10;
function reachOf(t) {
  let r = 5;
  try { const list = t.kind === 'crawler' ? crawlerAttacks(t) : (t.attacks || []); for (const a of list) { const x = num(a && a.range, 5); if (x <= 10) r = Math.max(r, x); } } catch (e) { }
  return r;
}
function meleeThreat(c) { // the nearest enemy whose melee reach covers c (c may be a Mob's declared position)
  const foe = c.kind === 'crawler' ? 'mob' : 'crawler'; let best = null, bd = 1e9;
  for (const t of state.tokens) {
    if (!t || t.id === c.id || t.kind !== foe || t.dead || (t.kind === 'mob' && t.hb <= 0) || t.dying != null || (typeof inScene === 'function' && !inScene(t))) continue;
    const d = distFt(c, t); if (d <= reachOf(t) && d < bd && losOK(c, t)) { best = t; bd = d; } // a wall between you means it can't reach you
  }
  return best;
}
function rangedInMeleeNote(c, a) { // roll text reaches the TV and decks, so a hidden enemy isn't named
  if (!isRangedAtk(a)) return '';
  const t = meleeThreat(c); if (!t) return '';
  return `ranged in melee (${t.hidden ? 'an enemy' : t.name}, ${distFt(c, t)} ft)`;
}
function envMods(c, b, a) {
  const modes = [], notes = [], d = distFt(c, b);
  { const rm = rangedInMeleeNote(c, a); if (rm) { modes.push('dis'); notes.push(rm); } }
  if (d > meleeReach(a)) { const cv = coverBetween(c, b); if (cv) { modes.push('dis'); notes.push(`cover (${cv})`); } }
  if (lightOf(b) === 'dark' && !seesInDark(c)) { modes.push('dis'); notes.push('target in darkness'); }
  if (c.highGround && !b.highGround) { modes.push('adv'); notes.push('high ground'); }
  return { modes, notes };
}
function envTags(c, b, a) { const e = envMods(c, b, a); return e.notes.length ? ' · ' + e.notes.map(n => n.replace(/ \(.*/, '')).join(', ') : ''; }
// Mob attacks are fixed DCs: the GM sets the Mob's Advantage/Disadvantage (±5). The declaration shows when the environment says so.
function mobEnvHint(m, d, a) {
  if (!a || d.areaSpec || !d.targetId) return '';
  const t = tok(d.targetId), pos = mobPosForDecl(d); if (!t || !pos) return '';
  const e = envMods(pos, t, a); if (!e.notes.length) return '';
  const want = combineModes(e.modes), has = m.edge || 'none';
  return `<div class="row small"><span class="flag">🌫 ${e.notes.join(', ')} → ${want === 'adv' ? 'Advantage (+5 DC)' : want === 'dis' ? 'Disadvantage (−5 DC)' : 'they cancel out'}</span>${want !== 'normal' && has !== want ? `<button class="sm" data-act="mobEdge" data-id="${m.id}|${want}">Set on ${esc(m.name)}</button>` : ''}</div>`;
}
// Vision checks in dim light or darkness are made with Disadvantage (p. 69)
const VISION_RE = /perception|investigation|search|tracking|spot|aiming|read|sight|look/i;
startRoll = (orig => function (opts) {
  const c = tok(opts && opts.crawlerId);
  if (c && c.kind === 'crawler' && (opts.kind === 'check') && VISION_RE.test(opts.label || '') && !seesInDark(c)) {
    const lv = lightOf(c); if (lv !== 'bright') return orig({ ...opts, modes: [...(opts.modes || []), 'dis'], modText: [opts.modText, `${lv === 'dim' ? 'dim light' : 'darkness'}: Disadvantage`].filter(Boolean).join(' · ') });
  }
  return orig(opts);
})(startRoll);

// Surprise round (p. 80, 189, 200): Stealth gives a non-Attack Action (Rank 5+: it can be an Attack with Advantage; Rank 15: ×2 base dice).
// Ambush gives an Attack with Advantage (Rank 5: + an Ambush Rank die of damage).
function surpriseAttack(c) {
  if (!state.combat.active || state.combat.round !== 0) return { ok: true };
  const am = rankOf(c, 'Ambush'), sl = rankOf(c, 'Stealth');
  if (am >= 1) return { ok: true, kind: 'Ambush', rank: am, note: `Ambush R${am}: unseen attacker, Advantage${am >= 5 ? `, +${rankDie(am)} damage` : ''}` };
  if (sl >= 5) return { ok: true, kind: 'Stealth', rank: sl, note: `Stealth R${sl}: surprise Attack with Advantage${sl >= 15 ? ', ×2 base damage dice' : ''}` };
  return { ok: false, why: `Surprise round: ${c.name}'s free Action can't be an Attack (needs Stealth Rank 5+ or Ambush).` };
}

function envAct(name, id) {
  if (name === 'mobEdge') { const [mid, v] = id.split('|'); mutate(() => { const m = tok(mid); if (m) { m.edge = v === 'normal' ? 'none' : v; log(`${m.name}: ${v === 'adv' ? 'Advantage' : v === 'dis' ? 'Disadvantage' : 'no edge'} from the environment.`); } }); return true; }
  if (name === 'ambient') { mutate(() => { state.fog.ambient = id; state.fog.darkPct = id === 'dark' ? 100 : id === 'dim' ? 50 : 0; /* v.0430: keep the Darkness slider in step */ log(`Map light set to ${AMBIENT.find(a => a[0] === id)[1].slice(3)}.`); }); return true; }
  if (name === 'tokFlag') { const [tid, k] = id.split('|'); mutate(() => { const t = tok(tid); if (t) t[k] = !t[k]; }); return true; }
  return false;
}
function envFlagsHTML(t) {
  const c = state.combat, lv = state.mode === 'combat' ? lightOf(t) : 'bright';
  const chip = (k, on, label, tip) => `<button class="sm ${on ? 'pri' : ''}" data-act="tokFlag" data-id="${t.id}|${k}" title="${tip}">${label}</button>`;
  return `<div class="row small envFlags"><span class="muted">${lv === 'bright' ? '☀️ in light' : lv === 'dim' ? '🌘 in dim light' : '🌑 in darkness'}</span>
    ${chip('highGround', t.highGround, '⛰ High ground', 'Attacks from here roll with Advantage')}${chip('cover', t.cover, '🛡 In cover', 'Ranged attacks at this token roll with Disadvantage')}${chip('darkvision', t.darkvision, '👁 Sees in dark', 'Treats dim light and darkness as lit (some Races and Classes)')}</div>`;
}
// The map's light, drawn as shading (GM screen and TV).
/* v.0429 (GM request: more dramatic lighting). Was: a flat shade per square, so light edges were hard steps. Now a smooth
   layer: the map's darkness is painted over the board and every light cuts a soft pool out of it, full light out to its
   radius and fading to dim at twice the radius, the same numbers the light rules use (lightLevelAt), and each pool is cut
   off by walls (lightReach), so the far side of a wall and the corners a torch can't see stay in shadow. Generated maps also
   get a light mood shade when the map is Lit and has lights in it, so torches read as torches; it's only a look (the
   rules still treat Lit as Lit), and library maps are left as painted. Players see it darker than the GM. */
let darkSig = '';
// v.0458: every square's light by the rules, once per change: lv 2 bright, 1 dim, 0 dark (from torches when the map is Lit, so
// generated maps' mood shade still shows the pools), and the colour of the light that lights it (for the warm glow)
let LGRID = { sig: '', v: null };
function lightGrid() {
  const { cols, rows } = gridDims(), amb = state.mode === 'combat' ? ambientLight() : 'bright';
  const sig = JSON.stringify([cols, rows, amb, state.lights, state.walls, state.fog && state.fog.elev, state.mode]); if (LGRID.sig === sig) return LGRID.v;
  const lv = new Int8Array(cols * rows), col = new Array(cols * rows).fill(null), near = new Float32Array(cols * rows), walls = sightWalls();
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const px = x + .5, py = y + .5; let best = amb === 'bright' ? 0 : amb === 'dim' ? 1 : 0, bc = null, torch = 0, nf = 0;
    for (const L of state.lights || []) {
      const r = num(L.r, 4), dd = Math.hypot(px - L.x, py - L.y); if (dd > 2 * r) continue;
      const l = dd <= r ? 2 : 1, f = 1 - dd / (2 * r); if ((l < torch || (l === torch && f <= nf)) || !clearSight(L.x, L.y, px, py, walls) || elevBlockZ(L.x, L.y, lightZ(L), px, py, elevAt(px, py) + .05)) continue;
      torch = l; nf = f; bc = L.color || '#ffb057';
    }
    const i = y * cols + x; lv[i] = amb === 'bright' ? torch : Math.max(best, torch); col[i] = torch ? bc : null; near[i] = nf;
  }
  LGRID = { sig, v: { cols, rows, lv, col, near } }; return LGRID.v;
}
function renderDarkness() {
  const board = $('#board'), tokensEl = $('#tokens'); if (!board || !tokensEl) return;
  let cv = $('#darkLayer'); if (!cv) { cv = document.createElement('canvas'); cv.id = 'darkLayer'; } if (cv.nextSibling !== $('#glowLayer') && $('#glowLayer')) $('#glowLayer').before(cv); else if (!cv.parentNode) ($('#fog') || tokensEl).before(cv); // v.0432: under the fog
  const m = state.map, W = boardW(), H = boardH(), amb = state.mode === 'combat' ? ambientLight() : 'bright';
  const pct = state.fog && state.fog.darkPct != null ? num(state.fog.darkPct) : null; // v.0430: the Darkness slider (generated maps)
  const mood = amb === 'bright' && m.gen && (pct == null ? (state.lights || []).length : pct > 0) && state.mode === 'combat';
  const seen = IS_PLAYER && state.fog && state.fog.on ? litCells() : null; // v.0432: players only see light where their crawlers can see
  const sig = JSON.stringify([amb, mood, pct, seen ? [...seen].sort() : 0, state.lights, state.walls, m.cell, m.offX, m.offY, W, H, state.fog && state.fog.elev]); if (sig === darkSig) return; darkSig = sig;
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const ctx = cv.getContext('2d'); ctx.clearRect(0, 0, W, H); if (amb === 'bright' && !mood) return;
  const P = IS_PLAYER; let base = amb === 'dark' ? (P ? .82 : .55) : amb === 'dim' ? (P ? .42 : .3) : (P ? .3 : .18), dimLv = amb === 'bright' ? base * .5 : (P ? .42 : .3);
  if (pct != null) { base = (P ? .94 : .6) * pct / 100; dimLv = Math.min(base, (P ? .42 : .3) * Math.min(1, pct / 50)); } // the slider: 100% is nearly black for players
  if (base <= 0) return;
  /* ---------- v.0458 (GM pick: "light by square, softened") ----------
     The darkness is no longer soft circles cut by walls (they made hard light cones through doorways and could disagree with the
     rules). Each square is shaded by its rules light level (lightGrid: bright = clear, dim = half dark, dark = full), drawn one
     pixel per square and stretched smoothly onto the board, so the edges blend over about half a square. What you see is what
     the rules use. Players: squares no crawler can see right now stay fully dark. */
  const c = m.cell, G = lightGrid(), { cols, rows } = G;
  const small = document.createElement('canvas'); small.width = cols; small.height = rows;
  const sg = small.getContext('2d'), img = sg.createImageData(cols, rows), d = img.data;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const lv = seen && !seen.has(CK(x, y)) ? 0 : G.lv[y * cols + x], a = lv === 2 ? 0 : lv === 1 ? dimLv : base, o = (y * cols + x) * 4;
    d[o] = 3; d[o + 1] = 3; d[o + 2] = 9; d[o + 3] = Math.round(a * 255);
  }
  sg.putImageData(img, 0, 0);
  ctx.fillStyle = `rgba(3,3,9,${base})`; ctx.fillRect(0, 0, W, H); ctx.clearRect(m.offX, m.offY, cols * c, rows * c);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.filter = `blur(${Math.max(1, c * .12)}px)`;
  ctx.drawImage(small, m.offX, m.offY, cols * c, rows * c); ctx.filter = 'none';
}


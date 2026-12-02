/* ---------- Elevation: paint squares up or down; the map's own texture is lifted or sunk, with cliff faces and shadows ---------- */
// One level = 5 ft. Stored per scene in state.fog.elev { "x,y": level }.
// Rules it drives (Core Rulebook): high ground = Advantage on attacks (p. 79); climbing costs +1 ft of Move per ft (p. 70);
// falling = 1d6 Bludgeoning per 10 ft, max 20d6, and you land prone (p. 76). Tall terrain blocks sight and gives cover; reach counts height.
const ELEV_FT = 5, ELEV_MIN = -6, ELEV_MAX = 10;
let elevUI = { mode: 'raise', level: 2 }, elevStroke = new Set(), elevSig = '';
const elevMap = () => (state.fog && state.fog.elev) || {};
const hasElev = () => { const e = elevMap(); for (const k in e) if (e[k]) return true; return false; };
const elevAt = (x, y) => num(elevMap()[CK(Math.floor(x), Math.floor(y))]);
function elevOf(t) { // the highest square under a token (a big token standing on a ledge stands on the ledge)
  if (!t) return 0; const s = Math.max(1, Math.round(num(t.size, 1))), x0 = Math.round(t.x), y0 = Math.round(t.y); let h = -Infinity;
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) h = Math.max(h, elevAt(x0 + i, y0 + j));
  return h === -Infinity ? 0 : h;
}
const elevFt = t => elevOf(t) * ELEV_FT;
const freeClimber = t => !!(t && (t.climber || t.flying || (t.kind === 'mob' && /flight|flying|\bfly\b|wall cling|climb/i.test(t.notes || '')) || (t.pet && (t.pet.abilities || []).some(a => a === 'fly')) ||
  (t.kind === 'crawler' && typeof rcFind === 'function' && [rcFind('race', t.race), rcFind('cls', t.cls)].some(d => d && /climb move|innate climb|flight|can fly/i.test((d.f || []).join(' '))))));

// Sight over terrain: a square blocks the line when it rises above the sight line (eyes ~5 ft up, aiming at the target's middle)
function elevBlockedPts(ax, ay, ha, bx, by, hb, slack = .5) {
  if (!hasElev()) return false;
  const L = Math.hypot(bx - ax, by - ay), n = Math.ceil(L * 3); if (n < 2) return false;
  const ca = CK(Math.floor(ax), Math.floor(ay)), cb = CK(Math.floor(bx), Math.floor(by)), eyeA = ha + 1, eyeB = hb + .5;
  for (let i = 1; i < n; i++) { const f = i / n, x = ax + (bx - ax) * f, y = ay + (by - ay) * f, k = CK(Math.floor(x), Math.floor(y)); if (k === ca || k === cb) continue;
    if (elevAt(x, y) > eyeA + (eyeB - eyeA) * f + slack) return true; }
  return false;
}
const elevBlocked = (a, b, slack) => elevBlockedPts(a.x + (a.size || 1) / 2, a.y + (a.size || 1) / 2, elevOf(a), b.x + (b.size || 1) / 2, b.y + (b.size || 1) / 2, elevOf(b), slack);

// Rules hooks
distFt = (orig => function (a, b) { const d = orig(a, b); if (!hasElev() || !a || !b || a.x == null || b.x == null) return d; const v = Math.abs(elevOf(a) - elevOf(b)) * ELEV_FT;
  if (rangeMetric() === 'true') { const h = d - 5; return v ? Math.round(Math.hypot(h, v) + 5) : d; } // straight line through the air
  return Math.max(d, v); })(distFt);
losOK = (orig => function (a, b) { return orig(a, b) && !elevBlocked(a, b); })(losOK);
coverBetween = (orig => function (a, b) { const c = orig(a, b); if (c) return c; return hasElev() && elevBlocked(a, b, 0) ? 'high terrain' : ''; })(coverBetween);
envMods = (orig => function (c, b, a) {
  const r = orig(c, b, a); if (!hasElev() || !c || !b) return r;
  const up = elevOf(c) - elevOf(b);
  if (up > 0 && !r.notes.includes('high ground')) { r.modes.push('adv'); r.notes.push(`high ground (${up * ELEV_FT} ft up)`); }
  return r;
})(envMods);
function fallDamage(t, ft) { // p. 76
  const n = Math.min(20, Math.floor(ft / 10)); if (n < 1) return `${t.name} hops down ${ft} ft.`;
  const r = rollExpr(`${n}d6`); if (!r) return '';
  const out = [`${t.name} falls ${ft} ft: ${n}d6 = ${r.total} Bludgeoning (${r.detail}).`, applyDamage(t, r.total, { type: 'Bludgeoning' })];
  if (DEBUFFS['Take Down'] && !t.dead) out.push(addDebuff(t, 'Take Down') + ' (lands prone)');
  return out.filter(Boolean).join(' ');
}

// Painting
paintAt = (orig => function (e) {
  if (!boardMode || boardMode.brush !== 'elev') return orig(e);
  const b = toBoard(e), m = state.map, cx = Math.floor((b.x - m.offX) / m.cell), cy = Math.floor((b.y - m.offY) / m.cell), r = Math.floor(brushSize / 2), { cols, rows } = gridDims();
  const E = state.fog.elev = { ...(state.fog.elev || {}) }; let changed = false;
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    if (x < 0 || y < 0 || x >= cols || y >= rows) continue; const k = CK(x, y);
    if (elevStroke.has(k)) continue; elevStroke.add(k); // one step per square per stroke
    const cur = num(E[k]), mode = paintErase ? (elevUI.mode === 'raise' ? 'lower' : elevUI.mode === 'lower' ? 'raise' : 'flat') : elevUI.mode;
    const nv = clamp(mode === 'raise' ? cur + 1 : mode === 'lower' ? cur - 1 : mode === 'set' ? num(elevUI.level) : 0, ELEV_MIN, ELEV_MAX);
    if (nv) E[k] = nv; else delete E[k]; changed = changed || nv !== cur;
  }
  if (changed) renderBoard();
})(paintAt);
function elevSubHTML() { return ''; } // replaced by the height dropdown (see the elevSubHTML wrapper)
document.addEventListener('change', e => { if (e.target && e.target.dataset && e.target.dataset.elevlvl) { elevUI.level = num(e.target.value); elevUI.mode = 'set'; setBanner(); } });

// Drawing: sample the map under each square, lift it (or sink it), add the cliff face, the edge light and a soft shadow
const liftPx = (h, c) => 0; // v.0045: height no longer lifts anything on screen (the map art shows it); was sign(h)·min(|h|,12)·c·.16
function renderElev() {} // the 3D height view was retired in v.0042; height is shown with GM markers (renderElevMarks)
function elevStyle(t) { if (!hasElev()) return ''; const h = elevOf(t); return h ? `;translate:0 ${-liftPx(h, state.map.cell)}px` : ''; }
function elevBadge(t) { if (!hasElev()) return ''; const h = elevOf(t); return h ? `<span class="elevTag ${h < 0 ? 'down' : ''}">${h > 0 ? '▲' : '▼'}${Math.abs(h) * ELEV_FT}</span>` : ''; }
renderBoard = (orig => function (...a) { const r = orig(...a); try { renderElev(); if (!hasElev()) { const g = $('#grid'); if (g) g.style.display = state.map.showGrid ? 'block' : 'none'; } } catch (e) { console.error(e); } return r; })(renderBoard);
envFlagsHTML = (orig => function (t) {
  const h = orig(t), chip = `<button class="sm ${freeClimber(t) ? 'pri' : ''}" data-act="tokFlag" data-id="${t.id}|climber" title="Climb, fly or levitate: height changes cost no extra Move">🧗 Climb/Fly</button>${hasElev() && elevOf(t) ? `<span class="muted small">${elevOf(t) > 0 ? '▲' : '▼'} ${Math.abs(elevFt(t))} ft</span>` : ''}`;
  return h.replace(/<\/div>\s*$/, chip + '</div>');
})(envFlagsHTML);
function elevAct(name, id) {
  if (name === 'elevMode') { elevUI.mode = id; renderBoard(); renderChrome && renderChrome(); return true; }
  if (name === 'elevClear') { if (!confirm('Flatten every square on this map?')) return true; mutate(() => { state.fog.elev = {}; state.fog.elevFine = {}; }); return true; }
  return false;
}
function elevLanding(t, drag, e) { // after a drag: a Shift-drop off a ledge is a fall; a big climb gets a note
  const from = elevOf({ x: drag.start.x, y: drag.start.y, size: t.size }), to = elevOf(t), drop = (from - to) * ELEV_FT;
  if (e && e.shiftKey && drop >= 10 && !freeClimber(t)) { log(fallDamage(t, drop)); return; }
  if (state.mode === 'combat' && Math.abs(from - to) >= 2 && !freeClimber(t)) log(`🧗 ${t.name} climbs ${from > to ? 'down' : 'up'} ${Math.abs(from - to) * ELEV_FT} ft (+${Math.abs(from - to) * ELEV_FT} ft of Move). Few handholds? Unopposed Climbing Check (p. 70). Shift-drop to jump or fall instead.`);
}


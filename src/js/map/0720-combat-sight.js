/* ---------- v.0045: combat sight without a range cap, roll sounds, the reachable-area flood ---------- */

// ===== Combat sight: no distance limit. Walls, closed doors and raised terrain block it; darkness still hides squares
// (the crawler's own light radius, placed lights, Lit/Dim maps and seeing in the dark are what light a square). =====
let visMemo = { key: '', set: null };
litCells = (orig => function () {
  if (state.mode !== 'combat' || (exploringParty() && state.party.set)) return orig();
  const viewers = state.tokens.filter(t => t.kind === 'crawler' && !t.dead && inScene(t) && t.x != null);
  const r = num(state.fog && state.fog.radius, 4), amb = ambientLight(), { cols, rows } = gridDims();
  const gk = JSON.stringify([state.walls, state.lights, state.fog && state.fog.elev, amb, r, cols, rows]), vks = viewers.map(t => JSON.stringify([t.x, t.y, t.size, !!seesInDark(t), elevOf(t)])), key = gk + vks.join();
  if (visMemo.key === key) return visMemo.set;
  if (visMemo.gk !== gk) visMemo.per = new Map(); // v.0086: each crawler's view is kept, so moving one crawler only recomputes that crawler
  const walls = sightWalls(), lit = lightLitCells(), set = new Set(), per = visMemo.per || new Map(), keep = new Map(per);
  viewers.forEach((t, i) => {
    let mine = per.get(vks[i]);
    if (!mine) { mine = [];
      const v = { x: t.x + t.size / 2, y: t.y + t.size / 2, s: t.size / 2, h: elevOf(t) }, dark = amb === 'dark' && !seesInDark(t);
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const k = CK(x, y);
        if (dark && !lit.has(k) && Math.hypot(x + .5 - v.x, y + .5 - v.y) > r + v.s) continue; // too dark to see
        if ((!walls.length || clearSight(v.x, v.y, x + .5, y + .5, walls)) && !elevBlockZ(v.x, v.y, (v.h || 0) + 1, x + .5, y + .5, elevAt(x, y) + .05)) mine.push(k);
      } }
    keep.delete(vks[i]); keep.set(vks[i], mine); for (const k of mine) set.add(k);
  });
  while (keep.size > 40) keep.delete(keep.keys().next().value); // recent spots, so dragging back and forth stays quick
  visMemo = { key, gk, per: keep, set }; return set;
})(litCells);

// ===== Roll sounds: Critical Hit and Amazing Success cheer, Major Fail and Critical Fail groan (crawler rolls) =====
const SFX_TIER = { 'Critical Hit': 'crit', 'Amazing Success': 'great', 'Major Fail': 'major', 'Critical Fail': 'critfail' };
const sfxMode = () => (state && state.sfxMode) || 'gm'; // 'off' · 'gm' (plays on this screen) · 'tv' (plays on the TV window)
const SFX_LABEL = { off: 'off', gm: 'on this screen', tv: 'on the TV' };
let sfxCtx = null, sfxSeen = null;
function sfxAudio() {
  if (!sfxCtx) { try { sfxCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (sfxCtx.state === 'suspended') sfxCtx.resume().catch(() => {});
  return sfxCtx;
}
document.addEventListener('pointerdown', () => { if (sfxCtx && sfxCtx.state === 'suspended') sfxCtx.resume().then(sfxBanner).catch(() => {}); }, true);
function sfxNote(ac, out, t0, f0, f1, dur, type = 'sine', vol = .3, vib = 0) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t0); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  if (vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5.5; lg.gain.value = vib; l.connect(lg); lg.connect(o.frequency); l.start(t0); l.stop(t0 + dur + .05); }
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + .015); g.gain.setValueAtTime(vol, t0 + dur * .7); g.gain.exponentialRampToValueAtTime(.0008, t0 + dur);
  o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dur + .05);
}
function playSfx(kind) {
  const ac = sfxAudio(); if (!ac) return;
  const t = ac.currentTime + .03, out = ac.createGain(); out.gain.value = .55; out.connect(ac.destination);
  const brass = ac.createBiquadFilter(); brass.type = 'lowpass'; brass.frequency.value = 1100; brass.Q.value = 2; brass.connect(out);
  if (kind === 'crit') { // fanfare climbing to a held chord, with sparkles
    [523.25, 659.25, 783.99].forEach((f, i) => { sfxNote(ac, out, t + i * .09, f, f, .16, 'square', .09); sfxNote(ac, out, t + i * .09, f, f, .18, 'triangle', .22); });
    [1046.5, 1318.5, 1568].forEach(f => { sfxNote(ac, out, t + .29, f, f, .75, 'triangle', .16, 4); sfxNote(ac, out, t + .29, f / 2, f / 2, .75, 'square', .04); });
    for (let i = 0; i < 7; i++) { const f = 2200 + Math.random() * 1800; sfxNote(ac, out, t + .3 + i * .07, f, f * 1.02, .12, 'sine', .07); }
  } else if (kind === 'great') { // a bright two-note bell
    [[783.99, 0], [1046.5, .12]].forEach(([f, d]) => { sfxNote(ac, out, t + d, f, f, .5, 'sine', .28); sfxNote(ac, out, t + d, f * 2.01, f * 2.01, .3, 'sine', .08); sfxNote(ac, out, t + d, f * 3, f * 3, .18, 'sine', .04); });
  } else if (kind === 'major') { // "wah-wah"
    sfxNote(ac, brass, t, 311.1, 293.7, .3, 'sawtooth', .26, 3); sfxNote(ac, brass, t + .32, 293.7, 261.6, .5, 'sawtooth', .26, 5);
  } else if (kind === 'critfail') { // a thud, then the sad trombone
    sfxNote(ac, out, t, 90, 38, .35, 'sine', .5);
    [[293.7, 277.2, .1, .3], [277.2, 261.6, .42, .3], [261.6, 246.9, .74, .3]].forEach(([a, b, d, l]) => sfxNote(ac, brass, t + d, a, b, l, 'sawtooth', .25, 2));
    sfxNote(ac, brass, t + 1.06, 246.9, 220, 1.1, 'sawtooth', .27, 9);
  }
}
revealRoll = (orig => function () {
  const r = state.roll, res = orig.apply(this, arguments);
  const c = r && tok(r.crawlerId), kind = r && r.revealed && SFX_TIER[r.tier];
  if (kind && c && c.kind === 'crawler' && sfxMode() !== 'off') {
    state.sfx = { n: num(state.sfx && state.sfx.n) + 1, k: kind, at: Date.now() };
    if (sfxMode() === 'gm' && !IS_PLAYER) playSfx(kind);
  }
  return res;
})(revealRoll);
function sfxBanner() { // the TV can only make sound once someone has clicked on it (browser rule)
  if (!IS_PLAYER || IS_DECK) return;
  let b = document.getElementById('sfxBanner'); const need = sfxMode() === 'tv' && (!sfxCtx || sfxCtx.state !== 'running');
  if (!need) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'sfxBanner'; b.textContent = '🔊 Click anywhere to turn on roll sounds';
    Object.assign(b.style, { position: 'fixed', left: '50%', bottom: '18px', transform: 'translateX(-50%)', zIndex: 9999, background: 'rgba(7,9,14,.9)', color: '#fde68a', border: '1px solid #f59e0b', borderRadius: '10px', padding: '8px 14px', font: '700 14px system-ui', cursor: 'pointer' });
    b.addEventListener('pointerdown', () => { sfxAudio(); setTimeout(sfxBanner, 200); }); document.body.appendChild(b); }
}
function sfxCheck() {
  if (!IS_PLAYER || IS_DECK) return;
  if (sfxMode() === 'tv') sfxAudio(); sfxBanner();
  const s = state.sfx; if (!s) { if (sfxSeen === null) sfxSeen = 0; return; }
  if (sfxSeen === null) { sfxSeen = s.n; return; } // don't replay old rolls when the TV opens
  if (s.n > sfxSeen) { sfxSeen = s.n; if (sfxMode() === 'tv' && Date.now() - s.at < 6000) playSfx(s.k); }
  if (s.n < sfxSeen) sfxSeen = s.n; // undo
}
handleMsg = (orig => function (m) { orig(m); if (m && m.t === 'state') sfxCheck(); })(handleMsg);

// ===== Movement: the reachable area flows out from the token like water, around walls, tokens and up or down height =====
let MOVE_LOOK = 'glow'; // v.0452: 'lines' (filled bands with outlines), 'glow', 'tiles', 'dots'. v.0453: GM picked 'glow'
let fieldMemo = { key: '', val: null }, fieldAnim = { key: '', t0: 0 };
function moveBands(t) { // [ft, label, colour]: a 10 ft Step, Move + Step, then a second Move + Step (crawlers and mobs alike)
  const c0 = state.combat, fat = t.debuffs.some(d => d.name === 'Fatigued'), noStep = t.debuffs.some(d => d.name === 'Stiff Legs' || d.name === 'Held' || d.name === 'Terrified');
  if (c0.step === 3 && t.kind === 'crawler' && moveActCounts(t)) { // Act: what this crawler's remaining AP still buys
    // v.0229 (GM request): rings in the order movement is spent — each Action's 10 ft Step (blue) first, then its Move:
    // green for the first Action's Move, yellow for the second's. Same sums as movePlan2.
    const b = moveBudget(t), acts = Math.max(0, num(t.actions)), out = [], spent = Math.max(0, actionsMax(t) - acts);
    const mv = noStep ? movePer(t) : num(t.move, 20), own = moveOwnStepUsed(t);
    const BLUE = '#38bdf8', moveCol = n => n <= 1 ? '#4ade80' : '#facc15', ord = n => n <= 1 ? '1st' : n === 2 ? '2nd' : n + 'th';
    let at = 0;
    if (b.step > 0) { at += b.step; out.push([at, 'Step', BLUE]); }
    if (b.left > 0) { at += b.left; out.push([at, `Rest of the ${ord(spent)} Action's Move`, moveCol(spent)]); }
    for (let k = 1; k <= acts; k++) {
      const n = spent + k, stepHere = !noStep && !(k === 1 && own);
      if (stepHere) { at += 10; out.push([at, `Step (${ord(n)} Action)`, BLUE]); }
      at += mv; out.push([at, `Move (${ord(n)} Action)`, moveCol(n)]);
    }
    out.sort((x, y) => x[0] - y[0]);
    for (let i = out.length - 1; i > 0; i--) if (out[i][0] <= out[i - 1][0]) out.splice(i, 1); // no empty bands
    return out;
  }
  if (c0.step === 1 && t.kind === 'crawler') return noStep || t.planStep ? [] : [[10, '10 ft Step', '#38bdf8']]; // v.0078: Step 2 (React) plans one Step
  if (t.kind === 'mob' && t.tier === 'mob' && typeof mobLegs === 'function') { const L = mobLegs(t); // v.0164: ordinary Mobs: Move + Steps and attack, or 2 Moves
    return [[L.stp, 'Step', '#4ade80'], [L.atk, 'Move + attack', '#f5b833'], [L.run, '2 Moves, no attack', '#ff7a45']].filter(r => r[0] > 0); }
  const mv = fat ? Math.floor(num(t.move, 20) / 2) : num(t.move, 20), stp = noStep ? 0 : 10;
  if (t.kind === 'crawler') return [[stp, 'Step (1st Action)', '#38bdf8'], [stp + mv, 'Move (1st Action)', '#4ade80'], [2 * stp + mv, 'Step (2nd Action)', '#38bdf8'], [2 * (stp + mv), 'Move (2nd Action)', '#facc15']].filter((r, i, A) => r[0] > 0 && (!i || r[0] > A[i - 1][0]));
  return [[stp, 'Step', '#4ade80'], [mv + stp, 'Move + Step', '#f5b833'], [2 * (mv + stp), '2 Moves', '#ff7a45']].filter(r => r[0] > 0);
}
// v.0166: movement areas only in steps where that token can actually move: Mobs in Step 1 (Declare, their planned moves);
// crawlers in Step 2 (React: a planned 10 ft Step) and Step 4 (Act). Nothing during Setup (Edit mode places tokens freely).
function movesThisStep(t) {
  const c0 = state.combat; if (!t || c0.setup) return false;
  return t.kind === 'mob' ? c0.step === 0 : (c0.step === 1 || c0.step === 3);
}
function moveFieldDraw(g) {
  const c0 = state.combat; if (!c0.active || c0.round === 0 || !(c0.step === 0 || c0.step === 1 || c0.step === 3)) return;
  let dg = null; try { dg = drag; } catch (e) {}
  const t = tok(dg && dg.id && dg.moved ? dg.id : (fieldFor() || state.sel.attacker)); if (!t || !movesThisStep(t) || t.dead || t.dying != null || !inScene(t) || (IS_PLAYER && t.hidden)) return;
  const anchor = dg && dg.id === t.id && dg.start ? { x: Math.round(dg.start.x), y: Math.round(dg.start.y) } : { x: Math.round(t.x), y: Math.round(t.y) };
  const bands = moveBands(t); if (!bands.length) return;
  const maxFt = bands[bands.length - 1][0], m = state.map, c = m.cell, s = t.size || 1;
  const key = JSON.stringify([t.id, anchor, maxFt, s, state.tokens.filter(o => o !== t && !o.dead && inScene(o)).map(o => [o.x, o.y, o.size, o.kind]), state.walls, state.fog && state.fog.elev, state.fog && state.fog.difficult, ambientLight(), moveMetric(), tokensBlock()]);
  if (fieldMemo.key !== key) fieldMemo = { key, val: findPath(t, anchor, null, maxFt) };
  const field = fieldMemo.val; if (!field || !field.size) return;
  const cell = new Map(); // footprint squares → [cheapest cost, band]
  for (const [k, cost] of field) { const [x, y] = k.split(',').map(Number), b = bands.findIndex(r => cost <= r[0]); if (b < 0) continue;
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const q = CK(x + i, y + j), was = cell.get(q); if (!was || cost < was[0]) cell.set(q, [cost, b]); } }
  const ak = `${t.id}@${anchor.x},${anchor.y}@${c0.step}`; if (fieldAnim.key !== ak) fieldAnim = { key: ak, t0: performance.now() };
  const p = 1, front = maxFt; // drawn at once (no flow animation)
  const L = (x, y) => hasElev() ? liftPx(elevAt(x, y), c) : 0;
  /* v.0433 (GM request): in dim light and darkness the coloured move area drowned out the dark ground, so it fades with
     the light of each square: full in light, about half in dim light, a faint tint in darkness (the outline stays readable). */
  const lv = new Map(), fade = (x, y) => { const k = CK(x, y); if (!lv.has(k)) { let l = 'bright'; try { l = state.mode === 'combat' ? lightLevelAt(x + .5, y + .5) : 'bright'; } catch (e) {} lv.set(k, l === 'dark' ? .3 : l === 'dim' ? .55 : 1); } return lv.get(k); };
  /* v.0452 (GM request): the band labels ("Move (1st Action) 30 ft"…) are gone: busy and out of place on the map. The colours
     carry it (blue = a 10 ft Step, green = 1st Action's Move, yellow = 2nd). MOVE_LOOK picks how the area is drawn. */
  const look = MOVE_LOOK, edge = (x, y, b, cb) => { for (const [dx, dy, x1, y1, x2, y2] of [[1, 0, 1, 0, 1, 1], [-1, 0, 0, 0, 0, 1], [0, 1, 0, 1, 1, 1], [0, -1, 0, 0, 1, 0]]) {
    const n = cell.get(CK(x + dx, y + dy)); if (n && n[1] <= b && n[0] <= front) continue; cb(x1, y1, x2, y2, !n); } };
  g.save();
  for (const [q, [cost, b]] of cell) { // the fill
    if (cost > front) continue; const [x, y] = q.split(',').map(Number), px = m.offX + x * c, py = m.offY + y * c - L(x, y), col = bands[b][2], f = fade(x, y);
    if (look === 'lines') { g.fillStyle = hexToRgba(col, .11 * f); g.fillRect(px, py, c, c); }
    else if (look === 'glow') { g.fillStyle = hexToRgba(col, .07 * f); g.fillRect(px, py, c, c); }
    else if (look === 'tiles') { const i = c * .1, r = c * .14; g.fillStyle = hexToRgba(col, .16 * Math.max(.5, f)); g.beginPath(); g.roundRect(px + i, py + i, c - 2 * i, c - 2 * i, r); g.fill();
      g.strokeStyle = hexToRgba(col, .45 * Math.max(.6, f)); g.lineWidth = 1.2; g.stroke(); }
    else if (look === 'dots') { g.fillStyle = hexToRgba(col, .8 * Math.max(.6, f)); g.beginPath(); g.arc(px + c / 2, py + c / 2, c * .08, 0, 7); g.fill(); }
  }
  g.lineCap = 'round';
  if (look === 'glow') { // only the reach edges, soft and glowing; the inner band edges are thin
    for (const pass of [0, 1]) for (const [q, [cost, b]] of cell) { if (cost > front) continue; const [x, y] = q.split(',').map(Number), px = m.offX + x * c, py = m.offY + y * c - L(x, y), col = bands[b][2];
      edge(x, y, b, (x1, y1, x2, y2, outer) => { if (!pass) { if (!outer) return; g.strokeStyle = hexToRgba(col, .35); g.lineWidth = 7; g.shadowColor = col; g.shadowBlur = 10; }
        else { g.shadowBlur = 0; g.strokeStyle = hexToRgba(col, outer ? .95 : .4); g.lineWidth = outer ? 2.2 : 1; }
        g.beginPath(); g.moveTo(px + x1 * c, py + y1 * c); g.lineTo(px + x2 * c, py + y2 * c); g.stroke(); }); }
  } else if (look !== 'tiles') {
    g.lineWidth = look === 'dots' ? 1.6 : 2;
    for (const [q, [cost, b]] of cell) { // each band's outer shore
      if (cost > front) continue; const [x, y] = q.split(',').map(Number), px = m.offX + x * c, py = m.offY + y * c - L(x, y);
      g.strokeStyle = hexToRgba(bands[b][2], .85 * Math.max(.6, fade(x, y)));
      edge(x, y, b, (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(px + x1 * c, py + y1 * c); g.lineTo(px + x2 * c, py + y2 * c); g.stroke(); });
    }
  }
  g.restore();
  if (p < 1) requestAnimationFrame(() => renderMoveLayers());
}
renderMoveLayers = (orig => function () {
  orig(); { let d0 = null; try { d0 = drag; } catch (e) {} if (IS_DECK && !(d0 && d0.deck) && !fieldFor()) return; } const mc = $('#moveLayer'); if (!mc) return;
  const g = mc.getContext('2d'); g.save(); g.globalCompositeOperation = 'destination-over'; moveFieldDraw(g); g.restore(); // under the drag path and its labels
})(renderMoveLayers);

// menu toggles for this version
function vis3Act(name) {
  if (name === 'sfxCycle') { const order = ['gm', 'tv', 'off'], nx = order[(order.indexOf(sfxMode()) + 1) % 3];
    mutate(() => { state.sfxMode = nx; }); toast(`Roll sounds ${SFX_LABEL[nx]}.`); if (nx === 'gm') playSfx('great'); return true; }
  if (name === 'sfxTest') { playSfx(['crit', 'great', 'major', 'critfail'][(vis3Act.n = ((vis3Act.n || 0) + 1) % 4)]); return true; }
  if (name === 'blockToggle') { mutate(() => { state.tokensBlock = !tokensBlock(); log(`Movement: ${state.tokensBlock ? 'crawlers and mobs can\'t pass through each other (house rule)' : 'crawlers pass through allies, never enemies (p. 69)'}.`); }); return true; }
  return false;
}


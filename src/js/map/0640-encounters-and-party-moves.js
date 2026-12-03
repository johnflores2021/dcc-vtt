/* ---------- Exploration: "?" encounter objects and party moves the players suggest ---------- */
// One object type with a subtype (Event, Trap, Combat, Puzzle, Treasure, Safe Room, Stairs). Players see "?" until the party steps on it.
const ENC_KINDS = { Event: ['📜', '#60a5fa'], Trap: ['⚠️', '#ef4444'], Combat: ['⚔️', '#f97316'], Puzzle: ['🧩', '#a78bfa'], Treasure: ['💰', '#fbbf24'], 'Safe Room': ['⛺', '#44c7e8'], Stairs: ['🪜', '#e2e8f0'] };
Object.entries(ENC_KINDS).forEach(([k, [icon, color]]) => OBJECT_TEMPLATES.push({ name: k, icon, color, light: 0, cat: 'Encounter', enc: { kind: k },
  trap: k === 'Trap' ? { detect: 12, disarm: 13, hit: 12, dmg: '1d6+F', type: 'Piercing', debuff: '', aoe: 5 } : undefined,
  notes: 'Players see "?" until the party token moves onto it.' }));
placeObject = (orig => function (tpl, x, y) {
  const o = orig(tpl, x, y);
  if (tpl.enc) { o.hidden = false; o.enc = { kind: tpl.enc.kind, text: '', done: false, mob: '', count: 1, map: '', surprise: false }; if (o.trap) o.trap.detected = false; }
  return o;
})(placeObject);
const encAt = (x, y) => (state.objects || []).filter(o => o.enc && !o.enc.done && o.x === x && o.y === y);
function triggerEnc(o) {
  const e = o.enc, [icon, color] = ENC_KINDS[e.kind] || ['❓', '#fbbf24']; e.done = true; o.icon = icon; o.color = color;
  if (e.kind === 'Safe Room') { const k = CK(o.x, o.y); if (!state.safe.includes(k)) state.safe.push(k); }
  if (e.kind === 'Trap' && o.trap) o.trap.detected = true;
  log(`${icon} The party found: ${o.name} (${e.kind}).`);
  celebrate(`${icon} ${e.kind.toUpperCase()}`, [o.name !== e.kind ? o.name : ({ Event: 'Something is happening…', Trap: "It's a trap!", Combat: 'Hostiles ahead!', Puzzle: 'A puzzle blocks the way', Treasure: 'Treasure!', 'Safe Room': 'A saferoom: rest, craft, open boxes', Stairs: 'The stairs down!' })[e.kind]], color);
  if (!IS_PLAYER) { selObj = o.id; tab = o.trap && !o.enc ? 'traps' : 'objects'; }
}
function partyArrive() { encAt(state.party.x, state.party.y).forEach(triggerEnc); }
function partyMoveTo(x, y) { // a confirmed move: travel time, saferoom notes, encounters
  const { cols, rows } = gridDims(); x = clamp(Math.round(x), 0, cols - 1); y = clamp(Math.round(y), 0, rows - 1);
  const was = partyInSaferoom(), tiles = Math.max(Math.abs(x - state.party.x), Math.abs(y - state.party.y)); if (!tiles) return;
  state.party.x = x; state.party.y = y; state.party.set = true;
  passTime(EXPLORE_TRAVEL_SEC * tiles, `The party travels ${tiles} square${tiles === 1 ? '' : 's'}`);
  if (partyInSaferoom() && !was) { log('The party enters a saferoom.'); celebrate('SAFEROOM', ['Saferoom rules apply', 'No fighting · Rest · Open loot boxes'], '#44c7e8'); }
  else if (!partyInSaferoom() && was) log('The party leaves the saferoom.');
  partyArrive();
}
async function launchBattle(o) {
  const e = o.enc; if (state.combat.active) return toast('A fight is already on.');
  if (e.map && hoodOn() && hoodEntry(e.map)) { await openHoodMap(e.map); }
  else { mutate(() => { if (state.mode !== 'combat') swapScene('combat'); if (state.party.set) deployParty(); }); fitView(); }
  mutate(() => {
    const b = e.mob && BESTIARY.find(q => low(q.name) === low(e.mob));
    if (b) { const ids = new Set(state.tokens.map(t => t.id)); spawnFromBestiary(b, clamp(num(e.count, 1), 1, 20)); state.tokens.filter(t => !ids.has(t.id)).forEach(t => { t.hidden = false; }); }
    startCombat(!!e.surprise); log(`⚔️ ${o.name}: battle starts${e.surprise ? ' with a Surprise Round' : ''}.`);
    celebrate(e.surprise ? 'SURPRISE ROUND!' : 'FIGHT!', [e.surprise ? 'Each crawler gets 1 free Action' : 'Round 1 · Mobs act first'], e.surprise ? '#44c7e8' : '#f4b940');
  });
}
function encHTML(o) {
  const e = o.enc, maps = state.hood && state.hood.maps ? state.hood.maps.filter(m => m.slot !== 'explore') : [];
  return `<div class="sec encBox" style="border-color:${esc((ENC_KINDS[e.kind] || [])[1] || '#fbbf24')}"><h3>❓ Encounter <span class="muted small">${e.done ? 'triggered' : 'waiting for the party'}</span></h3>
    <div class="row"><label>Kind</label><select data-encf="kind">${Object.keys(ENC_KINDS).map(k => `<option ${k === e.kind ? 'selected' : ''}>${k}</option>`).join('')}</select>
      <input class="grow" data-encf="name" value="${esc(o.name)}" placeholder="Name (shown when it triggers)"></div>
    <textarea data-encf="text" rows="3" placeholder="GM notes: what happens, what to read out, the puzzle, the loot…">${esc(e.text || '')}</textarea>
    ${e.kind === 'Combat' ? `<div class="row"><label>Mobs</label><input class="grow" list="encMobs" data-encf="mob" value="${esc(e.mob || '')}" placeholder="Bestiary mob (optional)"><input type="number" min="1" max="20" data-encf="count" value="${num(e.count, 1)}" style="width:54px"></div>
      <datalist id="encMobs">${BESTIARY.map(b => `<option value="${esc(b.name)}">`).join('')}</datalist>
      <div class="row"><label>Map</label><select class="grow" data-encf="map"><option value="">Current battle map</option>${maps.map(m => `<option value="${m.id}" ${e.map === m.id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select>
      <label class="small" style="width:auto"><input type="checkbox" data-encf="surprise" ${e.surprise ? 'checked' : ''}> Party ambushes (Surprise Round)</label></div>
      ${maps.length ? '' : '<div class="muted small">Open a neighborhood to pick one of its battle maps; otherwise the current battle map is used.</div>'}` : ''}
    <div class="row">${e.done ? `<button class="sm" data-act="encReset">↺ Reset to "?"</button>` : `<button class="sm" data-act="encFire">▶ Trigger now</button>`}
      ${e.text ? `<button class="sm" data-act="encRead">📣 Show the text on the TV</button>` : ''}
      ${e.kind === 'Combat' ? `<button class="sm pri" data-act="encBattle" ${state.combat.active ? 'disabled' : ''}>⚔️ Launch battle</button>` : ''}
      ${e.kind === 'Stairs' ? `<button class="sm pri" data-act="encStairs">🪜 Take the stairs (Floor ${F() + 1})</button>` : ''}</div>
    <div class="muted small">${e.kind === 'Trap' ? 'Set the trap numbers below. When it triggers, run a Spot check or spring it; with the party folded up, every crawler is in the area.' : e.kind === 'Safe Room' ? 'Triggering marks this square as a saferoom.' : 'Triggers when the party token is moved onto it (a GM drag or an approved suggestion). No time passes by default.'}</div></div>`;
}
objectsTab = (orig => function () { const o = objById(selObj); return (o && o.enc ? encHTML(o) : '') + orig(); })(objectsTab);
document.addEventListener('change', ev => {
  const el = ev.target, k = el.dataset && el.dataset.encf; if (!k) return; const o = objById(selObj); if (!o || !o.enc) return;
  mutate(() => {
    const v = el.type === 'checkbox' ? el.checked : el.value;
    if (k === 'name') o.name = String(v).trim() || o.enc.kind;
    else if (k === 'kind') { const was = o.enc.kind; o.enc.kind = v; if (o.name === was) o.name = v; if (o.enc.done) { o.icon = ENC_KINDS[v][0]; o.color = ENC_KINDS[v][1]; }
      if (v === 'Trap' && !o.trap) o.trap = { detect: 12, disarm: 13, hit: 12, dmg: '1d6+F', type: 'Piercing', debuff: '', aoe: 5, armed: true, detected: !!o.enc.done }; if (v !== 'Trap') o.trap = null; }
    else if (k === 'count') o.enc.count = clamp(num(v, 1), 1, 20);
    else o.enc[k] = v;
  });
});

// Suggested moves: a player taps their deck's map in Explore, the GM approves or declines
function suggestHTML() {
  const p = state.moveProp; if (!p || IS_PLAYER || state.mode !== 'explore') return '';
  const who = tok(p.by), tiles = Math.max(Math.abs(p.x - state.party.x), Math.abs(p.y - state.party.y)), mins = Math.round(EXPLORE_TRAVEL_SEC * tiles / 60 * 10) / 10;
  return `<div id="propBox"><b>🧭 ${esc(who ? who.name : 'A player')}</b> suggests moving the party ${tiles} square${tiles === 1 ? '' : 's'} <span class="muted small">(${mins} min)</span>
    <button class="sm pri" data-act="propOK">Move</button><button class="sm" data-act="propNo">Decline</button></div>`;
}
function renderProp() {
  const host = $('#tokens') && $('#tokens').parentNode; if (!host) return;
  let mk = $('#propMark'), box = $('#propBox');
  const p = state.moveProp, on = p && state.mode === 'explore' && !state.combat.active;
  if (!on) { if (mk) mk.remove(); if (box) box.remove(); return; }
  const m = state.map, c = m.cell;
  if (!mk) { mk = document.createElement('div'); mk.id = 'propMark'; host.appendChild(mk); }
  Object.assign(mk.style, { left: m.offX + p.x * c + 'px', top: m.offY + p.y * c + 'px', width: c + 'px', height: c + 'px' });
  if (!IS_PLAYER) { const h = suggestHTML(); if (!box) { box = document.createElement('div'); box.id = 'propBox'; document.body.appendChild(box); }
    const inner = h.replace(/^<div id="propBox">|<\/div>$/g, ''); if (box.dataset.h !== inner) { box.innerHTML = inner; box.dataset.h = inner; } }
}
renderBoard = (orig => function (...a) { const r = orig(...a); try { renderProp(); } catch (e) {} return r; })(renderBoard);
handleRequest = (orig => function (m) {
  if (m && m.kind === 'partyMove') { const t = tok(m.crawlerId); if (!t || state.mode !== 'explore' || state.combat.active) return;
    const { cols, rows } = gridDims(), x = clamp(Math.round(num(m.x)), 0, cols - 1), y = clamp(Math.round(num(m.y)), 0, rows - 1);
    mutate(() => { state.moveProp = { by: t.id, x, y, at: Date.now() }; log(`🧭 ${t.name} suggests moving the party.`); }); toast(`🧭 ${t.name} suggests a party move.`); return; }
  return orig(m);
})(handleRequest);
deckHTML = (orig => function () {
  const h = orig(); if (state.mode !== 'explore' || state.combat.active) return h;
  const p = state.moveProp, me = deckClaim();
  return h.replace('<div class="deckMapBox">', `<div class="deckCall"><b>🧭 Explore</b><span class="grow">${p ? (p.by === me ? 'You suggested a move. Waiting for the GM…' : `${esc((tok(p.by) || {}).name || 'Someone')} suggested a move.`) : 'Drag the party token on the map to travel (15 s per square), or tap the minimap to suggest a spot to the GM.'}</span></div><div class="deckMapBox">`);
})(deckHTML);
if (IS_DECK) document.addEventListener('click', ev => {
  const cv = ev.target; if (!cv || cv.id !== 'deckMap' || state.mode !== 'explore' || state.combat.active) return;
  const r = cv.getBoundingClientRect(), v = cv._view || { x0: 0, y0: 0, ...gridDims() };
  const x = v.x0 + Math.floor((ev.clientX - r.left) / r.width * v.cols), y = v.y0 + Math.floor((ev.clientY - r.top) / r.height * v.rows);
  deckSend('partyMove', { x, y });
});

function encAct(name, id) {
  const o = objById(selObj);
  switch (name) {
    case 'encFire': if (o && o.enc) mutate(() => triggerEnc(o)); return true;
    case 'encReset': if (o && o.enc) mutate(() => { o.enc.done = false; if (o.trap) { o.trap.detected = false; o.trap.armed = true; delete o.trap.rolled; } }); return true;
    case 'encRead': if (o && o.enc && o.enc.text) mutate(() => { celebrate(`${(ENC_KINDS[o.enc.kind] || ['❓'])[0]} ${o.name}`, String(o.enc.text).split('\n').filter(Boolean).slice(0, 4), (ENC_KINDS[o.enc.kind] || [])[1]); log(`📣 ${o.name}: ${o.enc.text}`); }); return true;
    case 'encBattle': if (o && o.enc) launchBattle(o); return true;
    case 'encStairs': mutate(() => { state.floor = F() + 1; log(`🪜 The party takes the stairs down to Floor ${state.floor}.`); celebrate('🪜 STAIRS', [`Welcome to Floor ${F()}`], '#e2e8f0'); }); return true;
    case 'propOK': { const p = state.moveProp; if (!p) return true; mutate(() => { state.moveProp = null; partyMoveTo(p.x, p.y); }); return true; }
    case 'propNo': { const p = state.moveProp; mutate(() => { state.moveProp = null; if (p) log(`🧭 The GM declines ${((tok(p.by) || {}).name) || 'the'} suggestion.`); }); return true; }
  }
  return false;
}


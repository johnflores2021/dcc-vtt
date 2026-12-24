/* ----- Objects and traps (from the first DCCVTT build's templates) ----- */
const OBJECT_TEMPLATES = [
  { name: 'Spike Pit Trap', icon: '🕳️', color: '#ef4444', light: 0, cat: 'Trap', trap: { detect: 12, disarm: 13, hit: 12, dmg: '1d6+F', type: 'Piercing', debuff: 'Take Down', aoe: 5 }, notes: 'Concealed pit lined with sharpened stakes.' },
  { name: 'Poison Dart Slit', icon: '🎯', color: '#22c55e', light: 0, cat: 'Trap', trap: { detect: 13, disarm: 14, hit: 13, dmg: '1d4+F', type: 'Poison', debuff: 'Poisoned', aoe: 5 }, notes: 'Wall slits fire darts when a pressure plate is stepped on.' },
  { name: 'Cinder Rune Trap', icon: '🔥', color: '#f97316', light: 10, cat: 'Trap', trap: { detect: 14, disarm: 15, hit: 14, dmg: '2d6+F', type: 'Fire', debuff: 'Burned', aoe: 10, trig: 0 }, notes: 'A glowing rune that bursts into flame when crossed.' },
  { name: 'Collapsed Grave Pit', icon: '⚰️', color: '#a16207', light: 0, cat: 'Trap', trap: { detect: 11, disarm: 12, hit: 11, dmg: '1d6+F', type: 'Bludgeoning', debuff: '', aoe: 5 }, notes: 'Loose earth over an old grave gives way.' },
  { name: 'Stone Sarcophagus', icon: '🪦', color: '#94a3b8', light: 0, cat: 'Cover', notes: 'Half cover. Heavy lid (Str check to open).' },
  /* v.0539 (GM request, GM art): coffins and an open sarcophagus, as 3D models (1585). Half cover like the sarcophagus. */
  { name: 'Open Sarcophagus', icon: '🪦', color: '#94a3b8', light: 0, cat: 'Cover', notes: 'Half cover. The lid leans against its side; an armored skeleton lies inside.' },
  { name: 'Wooden Coffin', icon: '⚰️', color: '#854d0e', light: 0, cat: 'Cover', notes: 'Half cover. The lid is nailed shut (Str check to pry it open).' },
  { name: 'Open Coffin', icon: '⚰️', color: '#a16207', light: 0, cat: 'Cover', notes: 'Half cover. The lid is off; whoever is in there has been dead a long time.' },
  { name: 'Industrial Cable Reel', icon: '🧵', color: '#64748b', light: 0, cat: 'Cover', notes: 'Waist-high cover; can be rolled with a Str check.' },
  { name: 'Phosphorescent Stone', icon: '💎', color: '#2dd4bf', light: 15, cat: 'Light', notes: 'Glows a soft blue-green.' },
  /* v.0495 (GM request: crates, barrel and keg from the GM's Gemini sheet, shown as 3D props on the 2.5D board). Plain Cover
     objects like the sarcophagus: half cover in the sight rules (0610), placed by the generator's Cover slider on Stone maps. */
  { name: 'Wooden Crate', icon: '📦', color: '#a16207', light: 0, cat: 'Cover', notes: 'Half cover. A Str check pushes it a square.' },
  { name: 'Iron-bound Crate', icon: '🧰', color: '#78716c', light: 0, cat: 'Cover', notes: 'Half cover. Too heavy to push alone.' },
  { name: 'Barrel', icon: '🛢️', color: '#92400e', light: 0, cat: 'Cover', notes: 'Half cover. Can be tipped over and rolled.' },
  { name: 'Keg', icon: '🍺', color: '#b45309', light: 0, cat: 'Cover', notes: 'Half cover. Lying on its side; something sloshes inside.' },
  /* v.0496 (GM request: columns and broken pillars from the GM's sheet, as 3D props). Cover objects like the crates (objects
     don't block movement or sight in the rules; that would be a new ruling). */
  { name: 'Stone Pillar', icon: '🏛️', color: '#a8a29e', light: 0, cat: 'Cover', notes: 'Half cover. A square stone pillar.' },
  { name: 'Round Column', icon: '🏛️', color: '#a8a29e', light: 0, cat: 'Cover', notes: 'Half cover. A fluted stone column.' },
  { name: 'Broken Pillar', icon: '🪨', color: '#78716c', light: 0, cat: 'Cover', notes: 'Half cover. The stump of a square pillar.' },
  { name: 'Broken Column', icon: '🪨', color: '#78716c', light: 0, cat: 'Cover', notes: 'Half cover. The stump of a round column.' },
  /* v.0540 (GM: chests instead of treasure on the floor; "special rules for contents" to come): nothing opens it in the app yet */
  { name: 'Treasure Chest', icon: '🧰', color: '#fbbf24', light: 0, cat: 'Loot', notes: 'Closed. The GM says what is inside.' },
  { name: 'Dungeon Loot Box', icon: '📦', color: '#fbbf24', light: 5, cat: 'Loot', notes: 'Opened only in a saferoom.' },
  { name: 'Potion of Clarity', icon: '🧪', color: '#a78bfa', light: 5, cat: 'Loot', notes: 'Removes Confused.' }];
let objUI = { custom: { name: '', icon: '📦', light: 0, trap: false, detect: 12, disarm: 13, hit: 12, dmg: '1d6+F', type: 'Piercing', debuff: '', aoe: 5, notes: '', hidden: false } };
let selObj = null, objDrag = null, lastTrap = null;
const objById = id => (state.objects || []).find(o => o.id === id);
/* v.0543 (GM: "i think we need props that are bigger than 1 5ft square"): a prop can cover several squares: fw across by fh down (1 by 1 unless
   its template says so), x and y its top-left square. `turn` (quarter turns) swaps them. Everything that asks where a prop
   is goes through objDims / objCells: cover, nothing-overlaps, room layouts, the 2D icon and the 3D model. */
function objDims(o) { const w = Math.max(1, num(o.fw, 1)), h = Math.max(1, num(o.fh, 1)); return num(o.turn) % 2 ? [h, w] : [w, h]; }
function objCells(o, x = num(o.x), y = num(o.y)) { const [w, h] = objDims(o), out = []; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) out.push([x + i, y + j]); return out; }
function objTurnOf(o) { if (o.turn != null) return num(o.turn) % 4; if (num(o.fw, 1) > 1 || num(o.fh, 1) > 1) return 0; let h = 0; for (const ch of String(o.id || '')) h = (h * 31 + ch.charCodeAt(0)) | 0; return ((h % 4) + 4) % 4; } // small props nobody turned face a way picked from their id
function syncObjLight(o) {
  state.lights = state.lights.filter(L => L.obj !== o.id);
  if (state.objects.includes(o) && num(o.light) > 0) state.lights.push({ id: 'ol_' + o.id, obj: o.id, x: o.x + objDims(o)[0] / 2, y: o.y + objDims(o)[1] / 2, r: num(o.light) / 5, color: o.color || '#ffb057', name: o.name });
}
function placeObject(tpl, x, y) {
  const o = { id: uid(), name: tpl.name, icon: tpl.icon, color: tpl.color, light: num(tpl.light), cat: tpl.cat || 'Object', notes: tpl.notes || '', x, y,
    hidden: !!tpl.hidden || !!tpl.trap, trap: tpl.trap ? { ...tpl.trap, armed: true, detected: false } : null };
  if (num(tpl.fw, 1) > 1 || num(tpl.fh, 1) > 1) { o.fw = num(tpl.fw, 1); o.fh = num(tpl.fh, 1); o.turn = 0; } if (tpl.flat) o.flat = true; // v.0543
  state.objects.push(o); syncObjLight(o); return o;
}
/* v.0539 (GM: props overlapping): a prop put down or dragged by hand onto another one slides to the nearest free square it can
   see (within 3). Traps and encounter markers may share a square, and Alt places it exactly there anyway. */
const objSolid = o => !o.trap && !o.enc && !o.flat; // v.0547: a drawing on the floor shares its squares
function objFree(o, x, y) { // where this prop can stand, nearest to x, y
  const full = new Set((state.objects || []).filter(q => q !== o && objSolid(q)).flatMap(q => objCells(q).map(c => CK(...c)))), W = sightWalls(), m = state.map;
  const fits = (a, b) => { const C = objCells(o, a, b); return C.every(([i, j]) => !full.has(CK(i, j)) && (C.length === 1 || (i >= 0 && j >= 0 && i < num(m.cols) && j < num(m.rows) && clearSight(a + .5, b + .5, i + .5, j + .5, W)))); }; // a big one can't straddle a wall either
  if (!objSolid(o) || fits(x, y)) return [x, y];
  let best = null; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const a = x + i, b = y + j, d = i * i + j * j; if (a < 0 || b < 0 || a >= num(m.cols) || b >= num(m.rows) || (best && d >= best[2]) || !fits(a, b) || !clearSight(x + .5, y + .5, a + .5, b + .5, W)) continue; best = [a, b, d]; }
  return best || [x, y];
}
function objSettle(o, anyway) { if (anyway) return; const [x, y] = objFree(o, o.x, o.y); if (x !== o.x || y !== o.y) { o.x = x; o.y = y; syncObjLight(o); toast(`${o.name} moved to the next free square (hold Alt to stack it)`); } }
function objectsHTML() { // map layer, under the fog
  const m = state.map, c = m.cell;
  return (state.objects || []).filter(o => !IS_PLAYER || (!o.hidden && (!o.trap || o.trap.detected))).map(o => {
    const st2 = o.trap ? (o.trap.armed ? (o.trap.detected ? 'armed' : 'hidden') : 'disarmed') : '';
    return `<div class="obj ${selObj === o.id && !IS_PLAYER ? 'sel' : ''} ${o.hidden ? 'hid' : ''} ${st2}" data-obj="${o.id}" style="left:${m.offX + o.x * c}px;top:${m.offY + o.y * c}px;width:${c * objDims(o)[0]}px;height:${c * objDims(o)[1]}px;--oc:${esc(o.color || '#fbbf24')};font-size:${c * .52 * Math.min(...objDims(o))}px" title="${esc(o.name)}">${esc(o.icon || '📦')}</div>`;
  }).join('');
}
function trapDC(o, k) { return num(o.trap[k]) + F(); }
function objectsTab() {
  const TR = tab === 'traps', o0 = objById(selObj), o = o0 && (!!(o0.trap && !o0.enc) === TR) ? o0 : null, cu = objUI.custom, placing = boardMode && boardMode.kind === 'object';
  let h = '';
  if (o) {
    const tr = o.trap, inArea = tr ? state.tokens.filter(t => !t.dead && (exploringParty() && t.kind === 'crawler' ? true : inScene(t) && Math.max(Math.abs(t.x + t.size / 2 - (o.x + .5)), Math.abs(t.y + t.size / 2 - (o.y + .5))) * 5 <= num(tr.aoe, 5) + 2.5)) : [];
    h += `<div class="sec selObj"><h3>${esc(o.icon)} ${esc(o.name)} <span class="muted small">${esc(o.cat || '')}</span></h3>
      ${o.notes ? `<div class="muted small" style="margin-bottom:6px">${esc(o.notes)}</div>` : ''}
      <div class="row"><button class="sm ${o.hidden ? 'warn' : ''}" data-act="objHide">${o.hidden ? '🙈 Hidden from players' : '👁 Players can see it'}</button>
        <label class="small">Light</label><select data-objf="light">${[0, 5, 10, 15, 20, 30].map(n => `<option value="${n}" ${num(o.light) === n ? 'selected' : ''}>${n ? n + ' ft' : 'None'}</option>`).join('')}</select>
        ${tr || o.enc ? '' : '<button class="sm" data-act="objTurn" title="Turn it a quarter turn">⟳ Turn</button>'}${propLookKind(o) ? `<button class="sm" data-act="objLook" title="Next look">🎨 ${esc(PROP_LOOKS[propLookKind(o)].find(l => l[0] === propLook(o))[1])}${num(o.fw) > 1 ? ' + ' + esc(PROP_LOOKS[propLookKind(o)].find(l => l[0] === propLook(o, 1))[1]) : ''}</button>` : ''}<span class="grow"></span><button class="sm warn" data-act="objDel">Delete</button><button class="sm" data-act="objDone">Done</button></div>
      ${tr ? `<div class="trapBox"><div class="row"><b class="grow">Trap · ${tr.armed ? (tr.detected ? '<span class="flag">armed, spotted</span>' : '<span class="bad">armed, hidden</span>') : '<span class="ok">disarmed</span>'}</b></div>
        <div class="kv small"><span>Spot DC</span><b>${trapDC(o, 'detect')} <span class="muted">(${tr.detect}+F)</span></b><span>Disarm DC</span><b>${trapDC(o, 'disarm')} <span class="muted">(${tr.disarm}+F)</span></b>
          <span>Evade DC</span><b>${trapDC(o, 'hit')} <span class="muted">(${tr.hit}+F)</span></b><span>Damage</span><b>${esc(tr.dmg)} ${esc(tr.type)}${tr.debuff ? ' + ' + esc(tr.debuff) : ''} · ${tr.aoe} ft</b></div>
        <div class="row"><button class="sm" data-act="trapCheck" data-id="detect" ${tr.armed && !tr.detected ? '' : 'disabled'}>🔍 Spot check</button><button class="sm" data-act="trapCheck" data-id="disarm" ${tr.armed ? '' : 'disabled'}>🛠️ Disarm check</button>
          <button class="sm" data-act="trapSet" data-id="detected">${tr.detected ? 'Mark unspotted' : 'Mark spotted'}</button><button class="sm" data-act="trapSet" data-id="armed">${tr.armed ? 'Mark disarmed' : 'Re-arm'}</button></div>
        <div class="row small"><label>Triggers</label><select data-trapf="trig">${TRAP_TRIGS.map(([v, n]) => `<option value="${v}" ${num(tr.trig) === v ? 'selected' : ''}>${n}</option>`).join('')}</select>
          <label><input type="checkbox" data-trapf="auto" ${tr.auto !== false ? 'checked' : ''}> Springs on its own</label><label><input type="checkbox" data-trapf="rearm" ${tr.rearm ? 'checked' : ''}> Resets after it fires</label></div>
        <div class="row"><button class="sm pri" data-act="trapFire" ${tr.armed ? '' : 'disabled'}>💥 Spring the trap</button><span class="muted small grow">Rolls ${esc(tr.dmg)} once. Each crawler in the area Evades vs DC ${trapDC(o, 'hit')}.</span></div>
        ${lastTrap && lastTrap.obj === o.id ? `<div class="trapHit"><div class="small"><b>${lastTrap.total} ${esc(tr.type)}</b> <span class="muted">(${esc(lastTrap.detail)})</span></div>
          ${inArea.length ? inArea.map(t => `<div class="row small"><span class="grow">${esc(t.name)}</span><button class="sm" data-act="trapDmg" data-id="${t.id}" data-k="full">Full</button><button class="sm" data-act="trapDmg" data-id="${t.id}" data-k="half">½</button>${tr.debuff ? `<button class="sm" data-act="trapDmg" data-id="${t.id}" data-k="debuff">+ ${esc(tr.debuff)}</button>` : ''}</div>`).join('') : '<div class="muted small">No one is standing in the area.</div>'}</div>` : ''}</div>` : ''}</div>`;
  }
  if (TR) return h + trapsLibHTML(placing);
  h += `<div class="sec"><h3>Object library</h3><div class="muted small" style="margin-bottom:6px">Click one, then click the map to place it (keeps placing until Esc or right-click). Traps are in the Traps tab.</div>
    <div class="objGrid">${OBJECT_TEMPLATES.map((tp, i) => tp.trap ? '' : `<button class="objCell ${placing && boardMode.tpl === i ? 'on' : ''}" data-act="objPlace" data-id="${i}"><span class="oi" style="--oc:${tp.color}">${tp.icon}</span><b>${esc(tp.name)}</b><i>${tp.trap ? 'Trap' : tp.cat}${tp.light ? ' · ' + tp.light + ' ft light' : ''}</i></button>`).join('')}</div></div>
  <div class="sec"><h3>Make your own</h3>
    <div class="row"><input data-objc="icon" value="${esc(cu.icon)}" style="width:44px;text-align:center"><input class="grow" data-objc="name" placeholder="Name, e.g. Rusty Cage" value="${esc(cu.name)}"></div>
    <div class="row"><label>Light</label><select data-objc="light">${[0, 5, 10, 15, 20, 30].map(n => `<option value="${n}" ${num(cu.light) === n ? 'selected' : ''}>${n ? n + ' ft' : 'None'}</option>`).join('')}</select>
      <label><input type="checkbox" data-objc="hidden" ${cu.hidden ? 'checked' : ''}> Hidden</label></div>
    ${false ? `<div class="row"><label>Spot</label><input type="number" data-objc="detect" value="${cu.detect}"><label>Disarm</label><input type="number" data-objc="disarm" value="${cu.disarm}"><label>Evade</label><input type="number" data-objc="hit" value="${cu.hit}"><span class="muted small">+F</span></div>
      <div class="row"><input data-objc="dmg" value="${esc(cu.dmg)}" style="width:80px"><select data-objc="type">${typeOpts(cu.type)}</select><select data-objc="debuff"><option value="">No debuff</option>${Object.keys(DEBUFFS).map(n => `<option ${cu.debuff === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
        <select data-objc="aoe">${[5, 10, 15, 20].map(n => `<option value="${n}" ${num(cu.aoe) === n ? 'selected' : ''}>${n} ft</option>`).join('')}</select></div>` : ''}
    <div class="row"><input class="grow" data-objc="notes" placeholder="Notes for you" value="${esc(cu.notes)}"><button class="sm pri" data-act="objPlace" data-id="custom" ${cu.name.trim() ? '' : 'disabled'}>Place</button></div></div>
  <div class="sec"><h3>On this map</h3>${(state.objects || []).filter(x => !(x.trap && !x.enc)).length ? state.objects.filter(x => !(x.trap && !x.enc)).map(x => `<div class="row small"><span class="grow">${esc(x.icon)} ${esc(x.name)}${x.hidden ? ' <span class="muted">· hidden</span>' : ''}${x.trap ? (x.trap.armed ? ' <span class="bad">· armed</span>' : ' <span class="ok">· disarmed</span>') : ''}</span><button class="sm" data-act="objSel" data-id="${x.id}">Select</button></div>`).join('') : '<div class="muted small">No objects yet.</div>'}</div>`;
  return h;
}
function objAct(name, id, el) {
  const o = objById(selObj);
  switch (name) {
    case 'objPlace': { const tpl = id === 'custom' ? { ...objUI.custom, cat: objUI.custom.trap ? 'Trap' : 'Object', color: '#fbbf24', trap: objUI.custom.trap ? { detect: num(objUI.custom.detect), disarm: num(objUI.custom.disarm), hit: num(objUI.custom.hit), dmg: objUI.custom.dmg, type: objUI.custom.type, debuff: objUI.custom.debuff, aoe: num(objUI.custom.aoe, 5) } : null } : OBJECT_TEMPLATES[num(id)];
      if (!tpl) return true; wallAnchor = null; boardMode = { kind: 'object', tpl: id === 'custom' ? 'custom' : num(id), def: tpl }; setBanner(); renderBoard(); renderSide(); return true; }
    case 'objSel': selObj = id; renderBoard(); renderSide(); return true;
    case 'objDone': selObj = null; renderBoard(); renderSide(); return true;
  }
  if (!o) return name.startsWith('obj') || name.startsWith('trap');
  switch (name) {
    case 'objHide': mutate(() => { o.hidden = !o.hidden; }); return true;
    case 'objLook': if (propLookKind(o)) mutate(() => propLookNext(o)); return true; // v.0544
    case 'objTurn': mutate(() => { o.turn = (objTurnOf(o) + 3) % 4; o.placed = 'turn'; objSettle(o); syncObjLight(o); }); return true; // v.0543: clockwise
    case 'objDel': mutate(() => { state.objects = state.objects.filter(x => x !== o); syncObjLight(o); selObj = null; }); return true;
    case 'trapSet': mutate(() => { o.trap[id] = !o.trap[id]; if (id === 'detected' && o.trap.detected) o.hidden = false; if (id === 'detected' && !o.trap.detected) delete o.trap.rolled; log(`${o.name}: ${id === 'armed' ? (o.trap.armed ? 're-armed' : 'disarmed') : (o.trap.detected ? 'spotted' : 'hidden again')}.`); }); return true;
    case 'trapCheck': { const crew = state.tokens.filter(t => t.kind === 'crawler' && !t.dead); if (!crew.length) return toast('No crawlers.'), true;
      const who = (tok(state.sel.attacker) && tok(state.sel.attacker).kind === 'crawler') ? tok(state.sel.attacker) : crew[0], spot = id === 'detect';
      const sk = (effectiveSkills(who) || []).find(s => (spot ? ['perception', 'trap', 'search', 'investigation'] : ['trap', 'lockpicking', 'tinkering', 'sleight']).some(k => low(s.name).includes(k)));
      Object.assign(ck, { who: who.id, label: `${spot ? 'Spot' : 'Disarm'} ${o.name}`, stat: spot ? 'int' : 'dex', rank: sk ? num(sk.rank) : 0, dcType: 'custom', dc: trapDC(o, id), mode: 'normal' });
      tab = 'combat'; renderSide(); toast(`${spot ? 'Spot' : 'Disarm'} check vs DC ${trapDC(o, id)} set up for ${who.name}${sk ? ` (${sk.name} R${sk.rank})` : ' (untrained)'}. Mark the trap when it succeeds.`); return true; }
    case 'trapFire': { const r = rollExpr(o.trap.dmg); if (!r) return toast("The trap's damage dice couldn't be read."), true;
      lastTrap = { obj: o.id, total: r.total, detail: r.detail }; mutate(() => { o.trap.detected = true; o.hidden = false; log(`💥 ${o.name} springs: ${o.trap.dmg} = ${r.total} ${o.trap.type} (${r.detail}). Evade DC ${trapDC(o, 'hit')}.`); }); return true; }
    case 'trapDmg': { const t = tok(id); if (!t || !lastTrap) return true; const k = el && el.dataset.k;
      mutate(() => { if (k === 'debuff') log(addDebuff(t, o.trap.debuff)); else log(applyDamage(t, k === 'half' ? Math.floor(lastTrap.total / 2) : lastTrap.total, { type: o.trap.type })); }); return true; }
  }
  return false;
}
function objField(el) {
  if (el.dataset.objc) { const k = el.dataset.objc; objUI.custom[k] = el.type === 'checkbox' ? el.checked : el.value; if (el.type === 'checkbox' || el.tagName === 'SELECT') renderSide(); else { const b = $('#panel [data-act="objPlace"][data-id="custom"]'); if (b) b.disabled = !objUI.custom.name.trim(); } return true; }
  if (el.dataset.objf) { const o = objById(selObj); if (!o) return true; mutate(() => { o[el.dataset.objf] = num(el.value); syncObjLight(o); }); return true; }
  return false;
}
function objPointerDown(e) {
  if (IS_PLAYER) return false;
  const b = toBoard(e), m = state.map, cx = Math.floor((b.x - m.offX) / m.cell), cy = Math.floor((b.y - m.offY) / m.cell);
  if (boardMode && boardMode.kind === 'object') {
    if (e.button === 2) { boardMode = null; setBanner(); renderBoard(); renderSide(); return true; }
    if (e.button !== 0) return false;
    let o; mutate(() => { o = placeObject(boardMode.def, cx, cy); objSettle(o, e.altKey); log(`Placed ${o.name}.`); }); selObj = o.id; renderBoard(); renderSide(); return true;
  }
  const el = e.target.closest('.obj'); if (!el || boardMode) return false;
  const o = objById(el.dataset.obj); if (!o) return false;
  if (e.button === 2) { if (confirm(`Delete ${o.name}?`)) mutate(() => { state.objects = state.objects.filter(x => x !== o); syncObjLight(o); if (selObj === o.id) selObj = null; }); return true; }
  if (e.button !== 0) return false;
  selObj = o.id; tab = o.trap && !o.enc ? 'traps' : 'objects'; objDrag = { id: o.id, snap: JSON.stringify(state), sx: o.x, sy: o.y, moved: false };
  wrap.setPointerCapture(e.pointerId); renderBoard(); renderSide(); return true;
}
function objPointerMove(e) {
  if (!objDrag) return false; const o = objById(objDrag.id); if (!o) return true;
  const b = toBoard(e), m = state.map, nx = Math.floor((b.x - m.offX) / m.cell), ny = Math.floor((b.y - m.offY) / m.cell);
  if (nx !== o.x || ny !== o.y) { o.x = nx; o.y = ny; objDrag.moved = true; syncObjLight(o); renderBoard(); }
  return true;
}
function objPointerUp(e) { if (!objDrag) return false; const d = objDrag; objDrag = null; if (d.moved) { pushUndo(d.snap); const o = objById(d.id); if (o) objSettle(o, e && e.altKey); } commit(); return true; }


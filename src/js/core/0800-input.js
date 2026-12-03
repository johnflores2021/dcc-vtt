/* ---------- Input ---------- */
const wrap = $('#wrap');
let drag = null, pan = null;
function toBoard(e) { const r = wrap.getBoundingClientRect(); return { x: (e.clientX - r.left - view.tx) / view.s, y: (e.clientY - r.top - view.ty) / view.s }; }
wrap.addEventListener('pointerdown', e => {
  if (e.target.closest('#phaseBar') || e.target.closest('#pbChips') || e.target.closest('#maptools')) return;
  if (propsPointerDown(e)) return;
  if (rulerDown(e)) return;
  if (objPointerDown(e)) return;
  if (boardMode && [...LINE_KINDS, 'door', 'light'].includes(boardMode.kind) && !IS_PLAYER && (e.button === 0 || e.button === 2)) { geomClick(e, e.button === 2); return; }
  if (boardMode && boardMode.kind === 'paint' && !IS_PLAYER && (e.button === 0 || (e.button === 2 && (boardMode.brush === 'safe' || boardMode.brush === 'rough' || boardMode.brush === 'elev' || boardMode.brush === 'water')))) { paintErase = e.button === 2; elevStroke = new Set(); paintSnap = JSON.stringify(state); painting = true; paintAt(e); wrap.setPointerCapture(e.pointerId); return; }
  if (boardMode && !boardMode.dragging && !IS_PLAYER && e.button === 0) {
    const b = toBoard(e), m = state.map, h = { x: (b.x - m.offX) / m.cell, y: (b.y - m.offY) / m.cell };
    const d = state.decls.find(x => x.id === boardMode.declId), mob = d && tok(d.mobId), kind = boardMode.kind;
    boardMode = null; setBanner();
    if (d && mob) mutate(() => { if (kind === 'move') d.moveTo = cellForMove(mob, h); else d.aim = h; });
    return;
  }
  const dEl = e.target.closest('.drop');
  if (dEl && !IS_PLAYER && e.button === 0) {
    const dp = state.drops.find(x => x.id === dEl.dataset.drop); if (!dp) return;
    const near = [tok(state.sel.attacker), ...state.tokens.filter(t => t.kind === 'crawler').sort((x, y) => distFt(x, { x: dp.x, y: dp.y, size: 1 }) - distFt(y, { x: dp.x, y: dp.y, size: 1 }))]
      .filter(t => t && t.kind === 'crawler' && !t.dead && distFt(t, { x: dp.x, y: dp.y, size: 1 }) <= 5);
    if (!near.length) return toast(`${dp.item.name}: move a crawler within 5 ft, then click it to pick it up.`);
    return mutate(() => pickUpDrop(dp.id, near[0].id));
  }
  const pEl = e.target.closest('.token.party');
  if (pEl && !IS_PLAYER && e.button === 0) {
    const b = toBoard(e), m = state.map;
    drag = { partyTok: true, dx: b.x - (m.offX + state.party.x * m.cell), dy: b.y - (m.offY + state.party.y * m.cell), snap: JSON.stringify(state), moved: false, start: { x: state.party.x, y: state.party.y } };
    wrap.setPointerCapture(e.pointerId); wrap.classList.add('dragging'); return;
  }
  const el = e.target.closest('.token');
  if (el && !IS_PLAYER && e.button === 0) {
    const t = tok(el.dataset.id); if (!t) return;
    if (e.shiftKey) { mutate(() => { state.sel.target = t.id; }); return; }
    const snap = JSON.stringify(state);
    state.sel.attacker = t.id; if (state.sel.target === t.id) state.sel.target = null;
    if (tab !== 'sheet' && tab !== 'bestiary' && tab !== 'map' && tab !== 'session') tab = 'inspect';
    const cb = state.combat, b = toBoard(e), m = state.map;
    if (cb.active && cb.round > 0 && cb.step === 0 && t.kind === 'mob' && !e.altKey && !t.dead) { // Phase 1: dragging declares a move (ghost only)
      pushUndo(snap); const d = declForMove(t);
      boardMode = { kind: 'move', declId: d.id, hover: { x: (b.x - m.offX) / m.cell, y: (b.y - m.offY) / m.cell }, dragging: true, startX: e.clientX, startY: e.clientY };
      wrap.setPointerCapture(e.pointerId); renderBoard(); renderSide(); return;
    }
    if (cb.active && cb.round > 0 && cb.step <= 2 && !e.altKey && !(cb.step === 1 && t.kind === 'crawler')) { // crawlers (and mobs) can't move in Phases 1–3; in Step 2 a crawler's drag plans their 10 ft Step
      renderBoard(); renderSide(); broadcast({ t: 'state', state }); return;
    }
    state.dragId = t.id; drag = { id: t.id, dx: b.x - (m.offX + t.x * m.cell), dy: b.y - (m.offY + t.y * m.cell), snap, moved: false, start: { x: t.x, y: t.y } };
    // Explore mode: a crawler drags the whole party with it (Alt = move just this one)
    if (state.mode === 'explore' && !cb.active && t.kind === 'crawler' && !e.altKey)
      drag.party = state.tokens.filter(o => o.kind === 'crawler' && o.id !== t.id && !o.dead).map(o => ({ id: o.id, ox: o.x - t.x, oy: o.y - t.y }));
    wrap.setPointerCapture(e.pointerId); wrap.classList.add('dragging'); renderBoard(); renderSide(); broadcast({ t: 'state', state });
    return;
  }
  if (e.button === 0 || e.button === 1) { pan = { x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty }; wrap.setPointerCapture(e.pointerId); wrap.classList.add('panning'); }
});
// v.0113: while dragging, redraw once per animation frame (smooth, and no work piling up on slow screens)
function dragRender() { if (dragRender.q) return; dragRender.q = requestAnimationFrame(() => { dragRender.q = 0; renderBoard(); }); }
wrap.addEventListener('pointermove', e => {
  if (painting) { paintAt(e); return; }
  if (boardMode && boardMode.kind === 'paint') return;
  if (propsPointerMove(e)) return;
  if (rulerMove(e)) return;
  if (objPointerMove(e)) return;
  if (boardMode && boardMode.kind === 'props') return;
  if (boardMode) { if (boardMode.dragging && Math.hypot(e.clientX - boardMode.startX, e.clientY - boardMode.startY) > 6) boardMode.movedOnce = true; const b = toBoard(e), m = state.map; boardMode.hover = { x: (b.x - m.offX) / m.cell, y: (b.y - m.offY) / m.cell }; if (!boardMode.dragging || Math.hypot(e.clientX - boardMode.startX, e.clientY - boardMode.startY) > 6) dragRender(); return; }
  if (drag && drag.partyTok) {
    const b = toBoard(e), m = state.map;
    const first = !drag.moved; // v.0047: the TV keeps the token at its start square until the drop, so only the first move needs sending
    state.party.x = (b.x - drag.dx - m.offX) / m.cell; state.party.y = (b.y - drag.dy - m.offY) / m.cell; drag.moved = true;
    dragRender(); if (first) broadcast({ t: 'state', state }); return;
  }
  if (drag) {
    const t = tok(drag.id); if (!t) return;
    const b = toBoard(e), m = state.map, first = !drag.moved;
    t.x = (b.x - drag.dx - m.offX) / m.cell; t.y = (b.y - drag.dy - m.offY) / m.cell; drag.moved = true;
    (drag.party || []).forEach(p => { const o = tok(p.id); if (o) { o.x = t.x + p.ox; o.y = t.y + p.oy; } });
    dragRender(); if (first) broadcast({ t: 'state', state });
  } else if (pan) { view.tx = pan.tx + (e.clientX - pan.x); view.ty = pan.ty + (e.clientY - pan.y); applyView(); }
});
function endPointer(e) {
  if (propsPointerUp()) return;
  if (rulerUp()) return;
  if (objPointerUp()) return;
  if (painting) { painting = false; pushUndo(paintSnap); commit(); return; }
  if (drag && drag.partyTok) {
    const { cols, rows } = gridDims(), wasSafe = (() => { const st = new Set(state.safe); return st.has(CK(drag.start.x, drag.start.y)); })();
    state.party.x = clamp(Math.round(state.party.x), 0, cols - 1); state.party.y = clamp(Math.round(state.party.y), 0, rows - 1);
    if (drag.moved && !(e && e.altKey) && !partyPathOK({ x: Math.round(drag.start.x), y: Math.round(drag.start.y) }, { x: state.party.x, y: state.party.y })) { // through a wall: back where it started
      state.party.x = drag.start.x; state.party.y = drag.start.y; toast("The party can't get there: walls or closed doors are in the way. (Hold Alt to place anyway.)"); }
    const tiles = Math.max(Math.abs(state.party.x - drag.start.x), Math.abs(state.party.y - drag.start.y));
    if (drag.moved && tiles > 0) {
      pushUndo(drag.snap); passTime(EXPLORE_TRAVEL_SEC * tiles, `The party travels ${tiles} square${tiles === 1 ? '' : 's'}`);
      if (partyInSaferoom() && !wasSafe) { log('The party enters a saferoom.'); celebrate('SAFEROOM', ['Saferoom rules apply', 'No fighting · Rest · Open loot boxes'], '#44c7e8'); }
      else if (!partyInSaferoom() && wasSafe) log('The party leaves the saferoom.');
      partyArrive();
    }
    drag = null; wrap.classList.remove('dragging'); commit(); return;
  }
  if (boardMode && boardMode.dragging) {
    const bm = boardMode; boardMode = null; setBanner();
    const d = state.decls.find(x => x.id === bm.declId), mob = d && tok(d.mobId);
    const moved = e && Math.hypot(e.clientX - bm.startX, e.clientY - bm.startY) > 6;
    if (d && mob && moved && bm.hover) { const p = cellForMove(mob, bm.hover); if (p.x !== mob.x || p.y !== mob.y) { if ((e && e.altKey) || mobMoveOK(mob, d, p)) d.moveTo = p; } else d.moveTo = null; }
    if (d && !d.moveTo && d.atkIdx < 0) state.decls = state.decls.filter(x => x !== d); // a click without a drag doesn't create an empty declaration
    commit(); return;
  }
  if (drag) {
    const t = tok(drag.id);
    if (t && state.map.snap) { t.x = Math.round(t.x); t.y = Math.round(t.y); }
    (drag.party || []).forEach(p => { const o = tok(p.id); if (o && t) { o.x = t.x + p.ox; o.y = t.y + p.oy; } });
    if (drag.moved && t) moveRules(t, drag, !!(e && (e.altKey || e.ctrlKey)));
    if (drag.moved && t && drag.start && hasElev()) elevLanding(t, drag, e);
    if (drag.moved) pushUndo(drag.snap);
    if (t && drag.moved && drag.start && state.mode === 'explore' && !state.combat.active && t.kind === 'crawler') { // travel time per explore square
      const tiles = Math.round(Math.max(Math.abs(t.x - drag.start.x), Math.abs(t.y - drag.start.y)));
      if (tiles > 0) passTime(EXPLORE_TRAVEL_SEC * tiles, `${drag.party ? 'The party travels' : t.name + ' moves'} ${tiles} tile${tiles === 1 ? '' : 's'}`);
    }
    drag = null; state.dragId = null; commit(); wrap.classList.remove('dragging');
  }
  if (pan) { pan = null; wrap.classList.remove('panning'); }
}
wrap.addEventListener('pointerup', endPointer);
wrap.addEventListener('pointercancel', endPointer);
wrap.addEventListener('contextmenu', e => {
  e.preventDefault(); if (boardMode && ['paint', 'wall', 'door', 'light', 'props', 'ruler', 'object'].includes(boardMode.kind)) return;
  if (e.target.closest('.obj')) return;
  const el = e.target.closest('.token');
  if (el && !IS_PLAYER) mutate(() => { state.sel.target = el.dataset.id; if (state.sel.attacker === el.dataset.id) state.sel.attacker = null; });
});
wrap.addEventListener('dblclick', e => { const el = e.target.closest('.token'); if (!el || IS_PLAYER) return; const t = tok(el.dataset.id); if (t) { tab = 'sheet'; state.sel.attacker = t.id; } renderSide(); });
wrap.addEventListener('wheel', e => {
  e.preventDefault();
  const r = wrap.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
  const ns = clamp(view.s * (e.deltaY < 0 ? 1.12 : 1 / 1.12), 0.1, 6);
  view.tx = mx - (mx - view.tx) * (ns / view.s); view.ty = my - (my - view.ty) * (ns / view.s); view.s = ns; applyView();
}, { passive: false });
document.addEventListener('keydown', e => {
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName)) {
    if (e.key === 'Enter' && document.activeElement.id === 'diceExpr') act('rollFree');
    return;
  }
  if (propsKey(e)) { e.preventDefault(); return; }
  if (e.key === 'Escape' && boardMode) { boardMode = null; wallAnchor = null; setBanner(); renderBoard(); return; }
  if (e.key === 'f' || e.key === 'F') { fitView(); return; }
  if (IS_PLAYER) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
  const dirs = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  const d = dirs[e.key], t = tok(state.sel.attacker);
  if (d && t) { e.preventDefault(); mutate(() => { t.x = Math.max(0, Math.round(t.x) + d[0]); t.y = Math.max(0, Math.round(t.y) + d[1]); }); }
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || !(b.closest('#propBox') || b.closest('#rollDock') || b.closest('#side') || b.closest('#hud') || b.closest('#phaseBar') || b.closest('#pbChips') || b.closest('#topbar') || b.closest('#maptools') || b.closest('#dock') || b.closest('#modal')) || b.disabled) return;
  if (b.closest('.tb-drop')) { const d = b.closest('details'); if (d) d.open = false; }
  act(b.dataset.act, b.dataset.id, b);
});
document.addEventListener('change', e => { // selects in the top bar
  const el = e.target; if (!el.dataset || !el.dataset.pbsel || IS_PLAYER) return; const v = el.value, k = el.dataset.pbsel;
  if (hoodSelect(k, v, el)) return;
  if (k === 'pass' && v) return mutate(() => passTime(num(v), 'Time passes'));
  if (k === 'rest' && v) return mutate(() => rest(v));
  if (k === 'fogr') return mutate(() => { state.fog.radius = num(v, 4); });
  if (k === 'brush') { brushSize = num(v, 3); return renderBoard(); }
  if (k === 'lightColor') { lightPreset.color = v; return renderBoard(); }
  if (k === 'lightR') { lightPreset.r = num(v, 4); return renderBoard(); }
});
$('#panel').addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'mapFile') return loadMapFile(el.files[0]);
  if (el.id === 'mapSetupFile') return loadMapSetup(el.files[0]);
  if (el.id === 'assetCat') { assetCat = el.value; assetShown = 60; return renderAssetResults(); }
  if (el.dataset.propf) return propField(el);
  if (el.dataset.objc || el.dataset.objf || el.dataset.objt || el.dataset.trapf) return objField(el);
  if (el.dataset.bfsel) { const t = tok(el.dataset.bfsel), n = el.value; if (t && n) mutate(() => log(addBuff(t, n))); return; }
  if (el.id === 'artFiles') return el.files.length && addArtFiles(el.files);
  if (el.dataset.artpick) { const t = tok(el.dataset.artpick); if (t) mutate(() => { t.art = el.value; }); return; }
  if (el.id === 'importFile') return importFile(el.files[0]);
  if (el.dataset.sui) { sUI[el.dataset.sui] = el.value; if (el.dataset.sui === 'id') { sUI.open = null; } return renderSide(); }
  if (el.dataset.equip) { const t = tok(sUI.id); if (t && el.value) mutate(() => { if (!gearChangeOK(t, el.value, true)) { renderSide(); return false; } log(equipItem(t, el.value)); }); return; }
  if (el.dataset.decl) { const d = state.decls.find(x => x.id === el.dataset.decl); if (d) mutate(() => setDeclAttack(d, num(el.value, -1))); return; }
  if (el.dataset.decltgt) { const d = state.decls.find(x => x.id === el.dataset.decltgt); if (d) mutate(() => { d.targetId = el.value || null; }); return; }
  if (el.dataset.ck) { ck[el.dataset.ck] = el.type === 'number' ? num(el.value) : el.value; return renderSide(); }
  if (el.dataset.bf) { bUI[el.dataset.bf] = el.value; if (el.dataset.bf === 'floor') bUI.zone = 'all'; bUI.open = null; return renderSide(); }
  if (el.dataset.dbsel) { const t = tok(el.dataset.dbsel), n = el.value; if (t && n) mutate(() => log(addDebuff(t, n, { gm: true }))); return; }
  if (el.dataset.cv) { const k = el.dataset.cv; return mutate(() => { state.cover[k] = el.value; }); }
  if (el.dataset.fxsel) { if (state.roll) mutate(() => { state.roll.ctx.effect = el.value; }); return; }
  if (el.dataset.itf) { const t = tok(sUI.id), [iid, key] = el.dataset.itf.split('|'), it = t && itemOf(t, iid); if (!it) return;
    const v = el.type === 'checkbox' ? el.checked : el.type === 'number' ? num(el.value) : el.value;
    return mutate(() => { if (key.startsWith('m.')) it.mods[key.slice(2)] = v; else if (key === 'hands') { it.hands = v === '2' ? 2 : 1; it.shield = v === 'shield'; } else it[key] = v; }); }
  if (el.dataset.f) setField(el.dataset.f, el);
});
$('#panel').addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'assetQ') return assetSearch(el.value);
  if (el.id === 'libQ') { libUI.q = el.value; clearTimeout(libUI.t); libUI.t = setTimeout(renderSide, 200); return; }
  if ((el.dataset.objc || el.dataset.objt) && el.type !== 'checkbox' && el.tagName !== 'SELECT') return objField(el);
  if (el.dataset.sui === 'q') { sUI.q = el.value; clearTimeout(sUI.t); sUI.t = setTimeout(() => { renderSide(); const i = $('#panel [data-sui="q"]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 200); return; }
  if (el.dataset.bf !== 'q') return;
  bUI.q = el.value; clearTimeout(bUI.t); bUI.t = setTimeout(() => { renderSide(); const i = $('#panel [data-bf="q"]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 200);
});
window.addEventListener('resize', () => { if (IS_PLAYER) fitView(); });


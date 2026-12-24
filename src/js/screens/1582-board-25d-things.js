/* ---------- v.0512 (GM picked "make 3D the default on every screen"): 🧊 3D is the board; what was missing from it ----------
   3D now starts on every screen (1578: `v25Follow`, run after every board draw, also drops the GM screen to 2D while ✏️ Edit
   is open and brings 3D back when it goes live). Going through what the 2D board shows that 3D didn't:
   • Items on the ground (`state.drops`: loot piles, dropped gear) weren't drawn in 3D at all, so nobody could see or pick
     them up there. They now stand as their 2D icon over a soft shadow. GM: clicking one is handed to its 2D icon (the same
     pick-up code: the nearest crawler within 5 ft takes it); decks get the same hand-off as doors.
   • Objects without a 3D model (stairwells, sarcophagi, traps the GM can see, encounter markers… everything but the loot box,
     crates, barrels, kegs and pillars) were invisible too. They stand as their 2D icon the same way; the GM's hidden ones show
     faded, as in 2D. GM: clicking one selects it and opens its tab (as a click on the 2D icon; no drag or right-click delete here).
   • The generator's painted puddles are laid into the 3D floor picture (1578 `v25FloorPud`).
   What this screen's 2D board has is what 3D shows (players get the same filtered icons), and on players' screens an icon only
   shows on ground the party has explored, dimmed where no crawler sees right now, like the floor under it. Look and clicks
   only: no rules here. */
const V25T = { g: null, key: '', list: [], tex: new Map() };
renderBoard = (orig => function () { const r = orig.apply(this, arguments); try { v25Follow(); } catch (e) {} return r; })(renderBoard);
function v25ThingTex(src) {
  let t = V25T.tex.get(src); if (t) return t;
  t = new V25.T.TextureLoader().load(src, () => { V25.dirty = true; }); t.colorSpace = V25.T.SRGBColorSpace; V25T.tex.set(src, t); return t;
}
function v25ThingVis(x, y) { // players: 0 unexplored, 1 explored but not in sight, 2 in sight (GM: always 2)
  if (!(IS_PLAYER && V25U.uOn.value > 0.5)) return 2; const vt = V25U.uVis.value; if (!vt || !vt.image || !vt.image.data) return 2;
  const cols = num(state.map.cols), rows = num(state.map.rows), cx = Math.floor(x), cy = Math.floor(y);
  if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return 0; const v = vt.image.data[(cy * cols + cx) * 4]; return v > 200 ? 2 : v > 40 ? 1 : 0;
}
function v25ThingsList() { // read from this screen's 2D icons (already filtered for it)
  const m = state.map, c = num(m.cell, 70) || 70, out = [];
  const read = (el, kind) => { const s = el.style, w = parseFloat(s.width) || c * 0.5, x = (parseFloat(s.left) + w / 2 - num(m.offX)) / c, y = (parseFloat(s.top) + (parseFloat(s.height) || w) / 2 - num(m.offY)) / c;
    const img = el.querySelector('img'), name = el.getAttribute('title') || '';
    if (!img || !img.getAttribute('src')) V25T.late = true; // its emoji hasn't been swapped for its picture yet
    if (!img || !img.getAttribute('src') || !isFinite(x) || !isFinite(y)) return;
    out.push({ kind, el, id: kind === 'drop' ? el.dataset.drop : el.dataset.obj, src: img.getAttribute('src'), x, y, sz: w / c, hid: /\bhid\b/.test(el.className), name, vis: v25ThingVis(x, y) }); };
  document.querySelectorAll('#objects > .obj').forEach(el => { const t = el.getAttribute('title') || ''; if (V25_CHESTS.includes(t) || (typeof V25_PROPS !== 'undefined' && V25_PROPS.includes(t))) return; read(el, 'obj'); });
  document.querySelectorAll('#tokens > .drop').forEach(el => read(el, 'drop'));
  return out.filter(o => o.vis > 0);
}
function v25Things() {
  if (!V25.T || !V25.scene) return;
  // v.0542: for a moment after each board redraw the icons are still plain emoji; a frame drawn then used to blink every one of them away. Keep what's there until they're ready (3 seconds at most)
  V25T.late = false; const list = v25ThingsList(); if (V25T.late && V25T.g) { V25T.since = V25T.since || performance.now(); if (performance.now() - V25T.since < 3000) return; } else V25T.since = 0;
  const key = list.map(o => [o.kind, o.id, o.src.slice(-40), o.x.toFixed(2), o.y.toFixed(2), o.sz.toFixed(2), o.hid ? 1 : 0, o.vis, v25TrapKey(o)].join(':')).join(';') + '|' + (V25.elevKey || ''); // v.0513: heights move them
  if (key === V25T.key) return; V25T.key = key; V25T.list = list; V25.dirty = true;
  if (V25T.g) { V25.scene.remove(V25T.g); V25T.g.traverse(x => { if (x.material && x.isSprite) x.material.dispose(); }); v25TrapsClear(); }
  const T = V25.T, g = V25T.g = new T.Group(); V25.scene.add(g);
  for (const o of list) {
    const trap = v25TrapModel(o); if (trap) g.add(trap); // v.0542: a trap stands as its 3D model; the icon stays as what you click (and, on the GM's screen, floats faded over one nobody has spotted yet)
    const s = trap ? 0.4 : Math.max(0.35, Math.min(1.1, o.sz * (o.kind === 'drop' ? 0.9 : 0.8))), dim = o.vis === 1 ? 0.5 : 1;
    const sp = new T.Sprite(new T.SpriteMaterial({ map: v25ThingTex(o.src), transparent: true, opacity: trap ? (o.hid ? 0.6 : 0) : o.hid ? 0.45 : 1, depthWrite: false }));
    sp.material.color.setScalar(dim); sp.scale.set(s, s, 1); sp.position.set(o.x, s * 0.55 + 0.05 + v25LiftAt(o.x, o.y), o.y); sp.renderOrder = 4; sp.userData.thing = o; if (trap) { sp.position.y += o.hid ? 0.5 : 0; if (!o.hid) sp.scale.set(0.9, 0.5, 1); g.add(sp); continue; }
    const sh = v25Blob(s * 0.8, s * 0.8); sh.position.set(o.x, 0.004 + v25LiftAt(o.x, o.y), o.y); g.add(sp, sh);
  }
}
v25PlayFrame = (orig => function (now) { orig.apply(this, arguments); try { v25Things(); } catch (e) { console.warn('2.5D things', e); } })(v25PlayFrame);
function v25ThingAt(e) { // the icon under the pointer, if no token is nearer
  if (!V25T.g || !V25T.g.children.length) return null;
  const T = V25.T, r = V25.r.domElement.getBoundingClientRect(), ray = V25P.ray || (V25P.ray = new T.Raycaster());
  ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), V25.cam);
  const hit = ray.intersectObjects(V25T.g.children.filter(x => x.isSprite), false)[0]; if (!hit) return null;
  for (const [, o] of V25.toks) for (const h of ray.intersectObjects([o.g.children[0], o.sp], false)) if (h.distance < hit.distance) return null;
  return hit.object.userData.thing;
}
v25Click = (orig => function (e, right) {
  const busy = V25P.lift || (typeof aim !== 'undefined' && aim) || boardMode || (IS_PLAYER && !IS_DECK);
  const o = !busy && v25ThingAt(e), el = o && o.el && o.el.isConnected ? o.el : null;
  if (!el) return orig.apply(this, arguments);
  if (!IS_PLAYER && o.kind === 'obj') { if (right) return; const ob = objById(o.id); if (!ob) return; selObj = ob.id; tab = ob.trap && !ob.enc ? 'traps' : 'objects'; renderBoard(); renderSide(); return; }
  if (right) return orig.apply(this, arguments);
  const ev = { bubbles: true, cancelable: true, composed: true, button: 0, buttons: 0, clientX: e.clientX, clientY: e.clientY, shiftKey: e.shiftKey, altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, pointerId: 25026, pointerType: e.pointerType || 'mouse', isPrimary: true };
  el.dispatchEvent(new PointerEvent('pointerdown', ev)); el.dispatchEvent(new PointerEvent('pointerup', ev)); el.dispatchEvent(new MouseEvent('click', ev)); V25.dirty = true;
})(v25Click);

/* ---------- v.0503 (GM: "lets start with 1"): 🧊 the 3D board becomes playable, part one: select and move ----------
   Until now the 3D board was a view only and every move happened on the 2D board. This makes moving work in 3D on the GM screen
   and on the decks. It is a new way to point at things, never a second set of rules: a move made here goes through the very same
   code as a drag on the 2D board (GM: endPointer → moveRules, path, Actions, spotting, travel time; deck: the same deckMove request
   the GM side checks), and the move area is the 2D board's own drawing (moveFieldDraw) laid on the 3D floor.
   • Click (tap) a token: it's selected, as on the 2D board. A token that may move right now is also picked up (a pulsing cyan
     ring) and a cyan square follows the pointer over the floor.
   • Click a square while a token is picked up: it moves there and is put down. Click it again, or Esc, to put it down.
   • GM: Shift+click or right-click a token makes it the target; Alt+click a square places a token anyway (as Alt on the 2D board).
     In Step 1 (Declare) picking up a Mob and clicking a square plans its move, as dragging it does on the 2D board.
   • Deck: tap your own crawler to pick it up, then tap a square; tap anyone else to inspect them. The TV stays a view.
   A press that turns into a drag still turns the camera (left), slides it (right) or zooms (wheel): only a still click counts.
   Picked-up / selected / target rings: cyan / gold / orange (deck: cyan for your crawler, orange for whoever you inspect).
   Doors, attacks and the rest still happen on the 2D board or the side panels for now (next parts). */
const V25P = { down: null, ray: null, lift: '', hover: null, hov: null, moveKey: '', moveAt: 0, moveMesh: null, moveCv: null, moveTex: null, rb: 0, hiMats: new Map(), bound: false };
renderBoard = (orig => function () { V25P.rb++; return orig.apply(this, arguments); })(renderBoard); // any change in the game: the move area may need redrawing
function v25Note(msg) { // a short why, where this screen shows notes
  if (!IS_DECK) return toast(msg);
  const n = $('#deckToast'); if (!n) return; n.textContent = msg; n.classList.add('on'); clearTimeout(v25Note.h); v25Note.h = setTimeout(() => n.classList.remove('on'), 2600);
}
function v25PickAt(e) { // what's under the pointer: the token (its base or figure, nearest first) and the floor point
  const T = V25.T, r = V25.r.domElement.getBoundingClientRect(); if (!r.width || !r.height) return {};
  const ray = V25P.ray || (V25P.ray = new T.Raycaster());
  ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), V25.cam);
  let id = '', best = Infinity;
  for (const [tid, o] of V25.toks) { // only the base and the figure count (the soft shadow round a token reaches into the next squares)
    for (const h of ray.intersectObjects([o.g.children[0], o.sp], false)) if (h.distance < best) { best = h.distance; id = tid; }
  }
  // v.0504: a closed door's panel (or the stone over it) under the pointer, unless a token or rock is nearer
  let door = null; const solid = [V25.walls, V25.rock, V25.wallFaces].filter(Boolean);
  for (const h of ray.intersectObjects(solid, true)) { if (h.distance >= best) break; door = h.object.userData.door || null; best = h.distance; break; }
  if (door) id = '';
  const o = ray.ray.origin, d = ray.ray.direction; let pt = null;
  if (d.y < -1e-4) { const k = -o.y / d.y; pt = { x: o.x + d.x * k, y: o.z + d.z * k }; }
  return { id, pt, door };
}
/* ---------- v.0504 (GM picked "Doors in 3D"): doors work in the 3D view ----------
   A click on a door in 3D is handed to that door's own icon on the 2D board (still on the page, just hidden), as the same
   mouse event. So everything the door icon does happens, through the very same code and every layer on it: GM left-click
   opens or closes it, GM right-click opens its settings (lock, thick, barricade, smashed-door repair, act for a crawler at it);
   a deck tap opens the deck's door menu (open, close, listen, peek, bash, barricade… whatever that crawler can do there), with
   the reach, Step 4 and Action checks it always had, and the GM side checking the request. Nothing about doors is decided here.
   Closed doors: click the panel (or the stone over it). Open doorways have no panel, so a click on the floor of the doorway
   (within about a third of a square of the door line) counts, unless a token is picked up (then the floor means "move there").
   The pointer turns into a hand over doors and tokens, and the door icon's tooltip shows. */
function v25DoorEl(w) { // the 2D board's icon for this door, if this screen has one (players get none for a smashed door)
  if (!w) return null; const k = [w[0], w[1], w[2], w[3]].join(',');
  return document.querySelector(`#doorMarks .doorMk[data-door="${CSS.escape(k)}"]`);
}
function v25DoorNear(pt) { // an open doorway whose door line the floor point is on
  if (!pt) return null; let best = null, bd = 0.34;
  for (const w of state.walls || []) {
    if (w[4] !== 'open' && w[4] !== 'door') continue;
    const ax = num(w[0]), ay = num(w[1]), bx = num(w[2]), by = num(w[3]), dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1;
    const s = clamp(((pt.x - ax) * dx + (pt.y - ay) * dy) / L, 0, 1), d = Math.hypot(pt.x - ax - s * dx, pt.y - ay - s * dy);
    if (d < bd) { bd = d; best = w; }
  }
  return best;
}
function v25DoorClick(w, e, right) { // hand the click to the door's 2D icon
  const el = v25DoorEl(w); if (!el) return false;
  const o = { bubbles: true, cancelable: true, composed: true, button: right ? 2 : 0, buttons: 0, clientX: e.clientX, clientY: e.clientY,
    shiftKey: e.shiftKey, altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, pointerId: 25025, pointerType: e.pointerType || 'mouse', isPrimary: true };
  v25Drop();
  if (right) el.dispatchEvent(new MouseEvent('contextmenu', o));
  else { el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new PointerEvent('pointerup', o)); } // the up lets the deck's touch tracking forget this press
  V25.dirty = true; return true;
}
function v25DoorAt(p) { return p.door || (!V25P.lift && !p.id ? v25DoorNear(p.pt) : null); }
function v25Dest(t, pt) { // the square a token of its size lands on with its middle at pt (as cellForMove on the 2D board)
  if (!t || !pt) return null; const sz = Math.max(1, num(t.size, 1)), m = state.map;
  const x = Math.floor(pt.x - sz / 2 + 0.5), y = Math.floor(pt.y - sz / 2 + 0.5);
  if (x < 0 || y < 0 || x + sz > num(m.cols) || y + sz > num(m.rows)) return null;
  return { x, y };
}
function v25GmMoveKind(t, alt) { // what a GM move of t means right now (the same gates as a drag on the 2D board, 0800-input.js)
  const cb = state.combat; if (!t || t.dead) return '';
  if (alt) return 'move';
  if (cb.active && cb.round > 0 && cb.step === 0 && t.kind === 'mob') return 'declare';
  if (cb.active && cb.round > 0 && cb.step <= 2 && !(cb.step === 1 && t.kind === 'crawler')) return '';
  return 'move';
}
function v25Drop() { if (!V25P.lift) return; V25P.lift = ''; V25P.hover = null; V25.dirty = true; }
function v25Click(e, right) {
  if (IS_PLAYER && !IS_DECK) return; // the TV is a view
  const p = v25PickAt(e);
  { const w = v25DoorAt(p); if (w && v25DoorClick(w, e, right && !IS_DECK)) return; } // v.0504: doors
  if (IS_DECK) return v25DeckClick(e, p);
  const t = p.id && tok(p.id);
  if (t) {
    if (right || e.shiftKey) { mutate(() => { state.sel.target = t.id; if (state.sel.attacker === t.id) state.sel.attacker = null; }); if (V25P.lift === t.id) v25Drop(); return; }
    if (V25P.lift === t.id) { v25Drop(); return; } // a second click puts it down
    state.sel.attacker = t.id; if (state.sel.target === t.id) state.sel.target = null;
    if (tab !== 'sheet' && tab !== 'bestiary' && tab !== 'map' && tab !== 'session') tab = 'inspect';
    V25P.lift = v25GmMoveKind(t, e.altKey) ? t.id : ''; V25P.hover = null; V25.dirty = true;
    renderBoard(); renderSide(); broadcast({ t: 'state', state }); return;
  }
  if (right) return;
  const m = V25P.lift && tok(V25P.lift), to = v25Dest(m, p.pt); if (!m) return;
  if (!to) return v25Note('That square is off the map.');
  const kind = v25GmMoveKind(m, e.altKey);
  if (!kind) { v25Drop(); return v25Note(m.kind === 'mob' ? 'Mobs plan their moves in Step 1 (Declare).' : 'Crawlers move in Step 4 (Act); in Step 2 (React) they can plan a 10 ft Step.'); }
  if (kind === 'declare') { // plan the Mob's move, as dragging it in Declare does
    const snap = JSON.stringify(state), d = declForMove(m);
    if (to.x === m.x && to.y === m.y) d.moveTo = null; else if (e.altKey || mobMoveOK(m, d, to)) d.moveTo = to;
    if (!d.moveTo && d.atkIdx < 0) state.decls = state.decls.filter(x => x !== d); // nothing planned: no empty declaration
    pushUndo(snap); v25Drop(); commit(); return;
  }
  if (to.x === m.x && to.y === m.y) { v25Drop(); return; }
  // the same as dropping a 2D drag on that square: the drop code checks the path, spends the move, passes explore time
  drag = { id: m.id, dx: 0, dy: 0, snap: JSON.stringify(state), moved: true, start: { x: m.x, y: m.y } };
  if (state.mode === 'explore' && !state.combat.active && m.kind === 'crawler' && !e.altKey)
    drag.party = state.tokens.filter(o => o.kind === 'crawler' && o.id !== m.id && !o.dead).map(o => ({ id: o.id, ox: o.x - m.x, oy: o.y - m.y }));
  state.dragId = m.id; m.x = to.x; m.y = to.y;
  v25Drop(); endPointer(e);
}
function v25DeckClick(e, p) {
  const me = dkMe();
  if (p.id) {
    if (me && p.id === me.id) { if (V25P.lift === me.id) v25Drop(); else if (dkCanLead()) { V25P.lift = me.id; V25P.hover = null; V25.dirty = true; } return; }
    v25Drop(); dkPick(p.id); return; // anyone else: inspect them
  }
  if (!me || V25P.lift !== me.id) return;
  if (!dkCanLead()) { v25Drop(); return; }
  const to = v25Dest(me, p.pt); if (!to) return v25Note('That square is off the map.');
  v25Drop(); if (to.x === me.x && to.y === me.y) return;
  // the same request a dropped 2D drag sends; the GM side checks it, and sight stays on the start square until it answers
  const d = { deck: true, id: me.id, moved: true, start: { x: me.x, y: me.y } };
  if (state.mode === 'explore' && !state.combat.active) d.party = state.tokens.filter(o => o.kind === 'crawler' && o.id !== me.id && !o.dead).map(o => ({ id: o.id, ox: o.x - me.x, oy: o.y - me.y }));
  dkPendSet(d); me.x = to.x; me.y = to.y; (d.party || []).forEach(q => { const o = tok(q.id); if (o) { o.x = to.x + q.ox; o.y = to.y + q.oy; } });
  dkSend('deckMove', { x: to.x, y: to.y }); renderBoard();
}
function v25Bind() { // pointer handling on the 3D canvas, next to the camera controls
  if (V25P.bound || !V25.r) return; V25P.bound = true; const cv = V25.r.domElement;
  cv.addEventListener('pointerdown', e => { V25P.down = e.isPrimary ? { x: e.clientX, y: e.clientY, b: e.button } : null; });
  cv.addEventListener('pointerup', e => {
    const d = V25P.down; V25P.down = null;
    if (!d || d.b !== e.button || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return; // a drag turned or slid the camera
    if (e.button === 0 || e.button === 2) try { v25Click(e, e.button === 2); } catch (er) { console.warn('2.5D click', er); }
  });
  cv.addEventListener('pointermove', e => {
    if (!e.buttons && !(IS_PLAYER && !IS_DECK)) { // v.0504: a hand over tokens and doors, and the door's tooltip (once per frame at most)
      V25P.pe = e; if (!V25P.peq) V25P.peq = requestAnimationFrame(() => { V25P.peq = 0; const ev = V25P.pe; if (!ev || !V25.on) return;
        const p = v25PickAt(ev), w = v25DoorAt(p), el = w && v25DoorEl(w), tip = el ? el.title || '🚪 Door' : '';
        cv.style.cursor = p.id || el ? 'pointer' : ''; if (cv.title !== tip) cv.title = tip; });
    }
    if (!V25P.lift || e.buttons) return;
    const t = tok(V25P.lift), h = v25Dest(t, v25PickAt(e).pt), k = h ? h.x + ',' + h.y : '';
    if (k !== (V25P.hover ? V25P.hover.x + ',' + V25P.hover.y : '')) { V25P.hover = h; V25.dirty = true; }
  });
  cv.addEventListener('pointerleave', () => { if (V25P.hover) { V25P.hover = null; V25.dirty = true; } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && V25.on && V25P.lift) v25Drop(); });
}
// ----- rings round selected tokens and the square under the pointer -----
function v25Marks(now) {
  const T = V25.T;
  if (V25P.lift && (!V25.toks.has(V25P.lift) || (IS_DECK && !dkCanLead()))) v25Drop();
  let insp = ''; try { insp = IS_DECK ? deckInsp : ''; } catch (e) {}
  for (const [id, o] of V25.toks) {
    const col = id === V25P.lift ? '#22d3ee' : IS_DECK ? (id === insp ? '#f97316' : '') : id === state.sel.attacker ? '#facc15' : id === state.sel.target ? '#f97316' : '';
    let hm = V25P.hiMats.get(id);
    if (hm && hm.o !== o) { hm.mesh.material.dispose(); V25P.hiMats.delete(id); hm = null; } // the token was rebuilt (Health changed…)
    if (!hm && !col) continue;
    if (!hm) {
      const t = tok(id), sz = Math.max(1, num(t && t.size, 1)), gk = 'ring' + sz; V25P.geo = V25P.geo || {};
      const geo = V25P.geo[gk] || (V25P.geo[gk] = new T.RingGeometry(0.5 * sz, 0.6 * sz, 48).rotateX(-Math.PI / 2));
      const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }));
      mesh.position.y = 0.016; mesh.renderOrder = 2; o.g.add(mesh); hm = { o, mesh, col: '' }; V25P.hiMats.set(id, hm);
    }
    const on = !!col; if (hm.mesh.visible !== on) { hm.mesh.visible = on; V25.dirty = true; }
    if (on && hm.col !== col) { hm.col = col; hm.mesh.material.color.set(col); V25.dirty = true; }
    if (on) { const op = id === V25P.lift ? 0.55 + 0.4 * Math.sin(now / 170) : 0.95; if (Math.abs(hm.mesh.material.opacity - op) > 0.02) { hm.mesh.material.opacity = op; V25.dirty = true; } }
  }
  for (const [id, hm] of V25P.hiMats) if (!V25.toks.has(id)) { hm.mesh.material.dispose(); V25P.hiMats.delete(id); }
  // the square a picked-up token would land on
  if (!V25P.hov) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    g.strokeStyle = '#22d3ee'; g.lineWidth = 5; g.shadowColor = '#22d3ee'; g.shadowBlur = 6; g.beginPath(); g.roundRect(5, 5, 54, 54, 8); g.stroke();
    g.fillStyle = 'rgba(34,211,238,.16)'; g.fill();
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    V25P.hov = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
    V25P.hov.renderOrder = 2; V25P.hov.visible = false; V25.scene.add(V25P.hov);
  }
  const h = V25P.lift && V25P.hover, t = h && tok(V25P.lift), on = !!t;
  if (V25P.hov.visible !== on) { V25P.hov.visible = on; V25.dirty = true; }
  if (on) { const sz = Math.max(1, num(t.size, 1)); V25P.hov.scale.set(sz, 1, sz); V25P.hov.position.set(h.x + sz / 2, 0.02, h.y + sz / 2); }
}
// ----- the move area: the 2D board's own drawing, laid on the floor -----
function v25MoveArea(now) {
  const T = V25.T, m = state.map, cols = num(m.cols), rows = num(m.rows), c = num(m.cell, 70) || 70;
  let who = ''; try { who = IS_DECK ? fieldFor() : (fieldFor() || state.sel.attacker); } catch (e) {} // a deck shows only its own crawler's reach (as in 2D)
  const t = who && tok(who), on = !!(t && cols && rows && state.combat.active && movesThisStep(t));
  const key = on ? [who, V25P.rb, cols, rows].join('|') : 'off';
  if (key === V25P.moveKey || (on && now - V25P.moveAt < 150)) return; // a burst of changes is drawn once
  V25P.moveKey = key; V25P.moveAt = now; V25.dirty = true;
  if (!on) { if (V25P.moveMesh) V25P.moveMesh.visible = false; return; }
  const k = clamp(Math.floor(2048 / Math.max(cols, rows)), 12, 48), W = cols * k, H = rows * k;
  const cv = V25P.moveCv || (V25P.moveCv = document.createElement('canvas')), fresh = cv.width !== W || cv.height !== H;
  if (fresh) { cv.width = W; cv.height = H; }
  const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
  g.setTransform(k / c, 0, 0, k / c, -num(m.offX) * k / c, -num(m.offY) * k / c);
  try { moveFieldDraw(g); } catch (e) { console.warn('2.5D move area', e); }
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (fresh || !V25P.moveMesh) {
    if (V25P.moveMesh) { V25.scene.remove(V25P.moveMesh); V25P.moveMesh.geometry.dispose(); }
    if (V25P.moveTex) V25P.moveTex.dispose(); // a new size needs a new texture
    const tex = V25P.moveTex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = v25Aniso();
    let mat = V25P.moveMesh && V25P.moveMesh.material;
    if (!mat) {
      mat = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false });
      mat.onBeforeCompile = sh => { // on players' screens it fades with the fog like the floor under it (no reach drawn into unexplored ground)
        Object.assign(sh.uniforms, { uVis: V25U.uVis, uDims: V25U.uDims, uOn: V25U.uOn });
        sh.vertexShader = 'varying vec2 vW25;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vW25 = (modelMatrix * vec4(transformed, 1.0)).xz;');
        sh.fragmentShader = 'varying vec2 vW25;\nuniform sampler2D uVis;\nuniform vec2 uDims;\nuniform float uOn;\n' + sh.fragmentShader.replace('#include <dithering_fragment>',
          '#include <dithering_fragment>\n  if (uOn > 0.5) gl_FragColor.a *= texture2D(uVis, vW25 / uDims).r;');
      };
    }
    mat.map = tex; mat.needsUpdate = true;
    V25P.moveMesh = new T.Mesh(new T.PlaneGeometry(cols, rows).rotateX(-Math.PI / 2), mat);
    V25P.moveMesh.position.set(cols / 2, 0.014, rows / 2); V25P.moveMesh.renderOrder = 1; V25.scene.add(V25P.moveMesh);
  } else V25P.moveTex.needsUpdate = true;
  V25P.moveMesh.visible = true;
}
function v25PlayFrame(now) { // called by the 3D loop every frame
  v25Bind(); v25MoveArea(now); v25Marks(now);
}

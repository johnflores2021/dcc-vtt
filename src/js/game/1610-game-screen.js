/* ---------- v.0564 (GM: "a fully playable experience that could be done by 1 person"): 🎮 the game's own screen ----------
   Runs on the player's side only (#play): the title, making a crawler (with the figure turning in front of you), a camera that follows, walking with WASD / the arrow keys or a click,
   E to use what's beside you, people to talk to, and the loot / death screens. What you do in a fight, the bag, the shop and the tree are in 1612. It decides nothing: walking sends the table's own
   move request one square at a time, so a Mob that spots you stops you exactly where the rules say; everything else is a request to the hidden game master (1600, 1602).
   v.0578: the table's player panel is gone from the game, so the board fills the screen. */
const GP = { view: 'title', ready: false, path: [], use: '', sent: [], mark: null, keys: new Set(), things: new Map(), talk: null, seen: {}, make: null, cam: null, area: '' };
const GAME_KEYS = { w: [0, 1], arrowup: [0, 1], s: [0, -1], arrowdown: [0, -1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] };
const gameLive = () => GAME === 'play' && GP.view === 'play' && !!state.game && !!dkMe();
const gameFree = () => gameLive() && state.game.status === 'play' && !gameCovered() && !gFight() && !GP.talk && !GP.win && dkCanLead();
const gameNear = (t, ft = 10) => { const me = dkMe(); return !!me && distFt(me, { x: t.x, y: t.y, size: 1 }) <= ft; };
if (GAME === 'play') {
  window.confirm = () => true; // no browser pop-ups asking "are you sure": a game doesn't stop for that
  document.body.classList.add('game'); document.title = 'Dungeon Diver Extreme';
  { const f = document.createElement('iframe'); f.id = 'gameMaster'; f.title = 'Game master'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); f.src = location.pathname + location.search + '#engine-' + GAME_ID; document.body.appendChild(f); }
  { const d = document.createElement('div'); d.id = 'gameUI'; d.innerHTML = '<div id="gameTags"></div><div id="gameTop"></div><div id="gamePrompt"></div><div id="gameWon"></div><div id="gamePage"></div>'; document.body.appendChild(d); }
  handleMsg = (orig => function (m) {
    const was = state.game && state.game.area + '|' + state.game.lap + '|' + state.game.run, r = orig.apply(this, arguments); if (!m || m.t !== 'state') return r; GP.ready = true; gameAnswer();
    if (GP.view === 'wait' && state.game) { const mine = state.tokens.find(t => t.kind === 'crawler' && ((state.claims || {})[t.id] || {}).dev === DEV); if (mine) { try { sessionStorage.setItem(DECK_KEY, mine.id); } catch (e) {} if (state.game.status !== 'loading') { GP.view = 'play'; GP.cam = null; renderBoard(); renderDeck(); } } }
    if (state.game && was !== state.game.area + '|' + state.game.lap + '|' + state.game.run) { GP.cam = null; GP.path = []; GP.talk = null; GP.use = ''; GP.door = null; GP.mark = null; GP.sent = []; GP.keys.clear(); }
    if (!gameFree()) GP.path = []; const F = gFight(); if (F && F.id !== GP.fight) GP.win = ''; GP.fight = F && F.id; gameUI(); return r;
  })(handleMsg);
  setTimeout(() => sayHello(), 1200); setInterval(() => { if (GP.ready) return; sayHello(); GP.tries = num(GP.tries) + 1; if (GP.tries % 10 === 0) { try { $('#gameMaster').contentWindow.location.reload(); } catch (e) {} } }, 1500); // v.0565: no answer for 15 s: the hidden game master is started again
  renderDeck = function () {}; // v.0578: no table panel in the game, so nothing to draw
  trapAlertShow = function (o) { gameNote(`⚠️ ${o.trap.spotBy ? `${o.trap.spotBy} spots` : 'You spot'} a trap: ${o.name}.`); }; // v.0569: the table's full-screen card (everyone pauses, press Continue) swallowed every click here
  v25Fit = function () { V25.fitted = true; GP.cam = null; };
  v25PlayFrame = (orig => function (now) { orig.apply(this, arguments); try { gameFrame(now); } catch (e) { console.warn('game frame', e); } })(v25PlayFrame);
  v25PickAt = (orig => function () { // v.0570: a click on a table's top means the table, not the floor you'd see behind it
    const p = orig.apply(this, arguments), M = propMap(); if (!M || p.id || p.door || !V25P.ray) return p; const o = V25P.ray.ray.origin, d = V25P.ray.ray.direction; if (d.y > -1e-4) return p;
    for (const h of [0.72, 0.7, 0.6, 0.46, 0.45, 0.44, 0.43, 0.42, 0.31, 0.3]) { const k = (h - o.y) / d.y, x = o.x + d.x * k, y = o.z + d.z * k; if (M.get(CK(Math.floor(x), Math.floor(y))) === h) return { ...p, pt: { x, y } }; } return p;
  })(v25PickAt);
  v25DeckClick = (orig => function (e, p) {
    if (!gameLive() || (e && e.button === 2 && !GP.right)) return; const me = dkMe(); // right clicks come from below
    if (p.id && !GP.right && (GP.view === 'play') && gameAid(tok(p.id))) return; // v.0637
    if (gameFree()) { // walking about: no picking up first, a click is where to go
      if (p.id && p.id !== me.id) return orig.apply(this, arguments);
      const t = p.thing || (p.pt && (state.game.things || []).find(q => { const a = gameAt(q); return Math.hypot(a.x - p.pt.x, a.z - p.pt.y) < (q.wall ? 1 : 0.8); })); if (t) return gameGoUse(t);
      const to = v25Dest(me, p.pt); GP.use = ''; if (to) gameWalkTo(to.x, to.y, p.pt); return;
    }
    if (gFight()) { if (p.id === me.id) return gameMoveMode(); /* v.0585 (GM: "if you click your token and you can move you can move without having to hit anything else"): the same as the Move button; again puts it away */ if (!gameMyTurn()) return; if (!GP.moving) { if (!p.id) gameNote('Right-click to move.'); return; } if (!p.id) gameFightGo(p); }
  })(v25DeckClick);
  /* v.0608 (GM: "you still have your own character selected 100% of the time for the purposes of moving … always present the movement indicators on the map and allow for right click movement"): a still right click goes there, in a fight and out of it; left click picks who to hit */
  { let at = null; document.addEventListener('pointerdown', e => { at = e.button === 2 && V25.r && e.target === V25.r.domElement ? [e.clientX, e.clientY] : null; }, true);
    document.addEventListener('pointerup', e => { const a = at; at = null; if (e.button !== 2 || !a || Math.hypot(e.clientX - a[0], e.clientY - a[1]) > 6 || !gameLive()) return; const p = v25PickAt(e); if (gFight()) { if (gameMyTurn()) gameFightGo(p); } else if (gameFree()) { if (p.id) { const m = tok(p.id); if (m && m.id !== dkMe().id) gameWalkTo(m.x, m.y); } else if (!(p.door && v25DoorClick(p.door, e))) { GP.right = true; try { v25DeckClick(e, p); } finally { GP.right = false; } } } }, true); }
  document.addEventListener('keydown', e => {
    const f = e.target; if (f && (f.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName)) || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase();
    if (k === 'escape' && (GP.talk || GP.win)) { GP.talk = null; GP.win = ''; gameUI(); return; } if (gameKey(k, e)) return;
    if (!gameLive()) return; if (k === 'escape') { if (!e.repeat) gameOptions(true); return; } /* v.0619 */ if (GAME_KEYS[k]) { e.preventDefault(); if (gFight()) return; /* v.0581 (GM: "wasd should not work in combat"): the Move button is for that */ GP.keys.add(k); GP.path = []; GP.use = ''; GP.mark = null; return; }
    if (k === 'e' && !e.repeat) { const n = gameNext(); if (n) { e.preventDefault(); n.go(); } }
  });
  document.addEventListener('keyup', e => GP.keys.delete(e.key.toLowerCase())); window.addEventListener('blur', () => GP.keys.clear());
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-game]'); if (b && !b.disabled) gameAct(b.dataset.game, b.dataset.v, b); });
  document.addEventListener('input', e => { if (e.target.id === 'gameName' && GP.make) GP.make.name = e.target.value; });
}
function gameFightGo(p) { // in a fight: walk (or Blink) to the square that was clicked
  const me = dkMe(), to = !p.id && v25Dest(me, p.pt); if (!to || (to.x === me.x && to.y === me.y)) return; const c = GP.reach && GP.reach.get(to.x + ',' + to.y); if (c == null) return gameNote(GP.moving === 'blink' ? 'You can’t jump there.' : gameMoves(me.g.f) || me.g.f.step >= 5 ? 'Too far for this turn.' : 'No move left this turn.');
  if (GP.moving === 'blink') dkSend('gameDo', { a: 'use', ab: 'blink', x: to.x, y: to.y }); else { dkSend('gameDo', { a: 'move', x: to.x, y: to.y, acts: gWalkActs(me, c) }); gameMark(to); } GP.moving = false; gameUI();
}
const gameMyTurn = () => { const F = gFight(), me = dkMe(); return !!me && !!F && F.turn === 'crew' && dkCanLead() && !!(me.g || {}).f && !me.g.f.done; };
function gameWalkTo(x, y, pt) {
  const me = dkMe(), at = { x: me.x, y: me.y }; let p = findPath(me, at, { x, y });
  if ((!p || !p.path) && !(x === me.x && y === me.y)) { // v.0598: a click on a wall's foot, a crate or somebody's square goes to the open square beside it
    let b = null; const c = pt || { x: x + .5, y: y + .5 }; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = findPath(me, at, { x: x + i, y: y + j }), d = Math.hypot(x + i + .5 - c.x, y + j + .5 - c.y); if (q && q.path && (!b || d < b.d - .01)) b = { d, p: q }; } if (b) p = b.p; }
  if (!p || !p.path || p.path.length < 2) { GP.path = []; GP.mark = null; return p || (x === me.x && y === me.y) ? 0 : gameNote('No way there from here. A closed door, perhaps?'); } GP.path = p.path.slice(1); gameMark(GP.path[GP.path.length - 1]);
}
const gameMark = q => { GP.mark = { x: q.x, y: q.y, at: performance.now() }; V25.dirty = true; };
function gameGoUse(t) { // walk up to something, then use it
  if (gameNear(t)) return gameUse(t); const me = dkMe(); let best = null;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const p = findPath(me, { x: me.x, y: me.y }, { x: t.x + i, y: t.y + j }); if (p && p.path && (!best || p.path.length < best.length)) best = p.path; }
  if (!best) return gameNote('No way there from here.'); GP.path = best.slice(1); GP.use = t.id; if (GP.path.length) gameMark(GP.path[GP.path.length - 1]);
}
function gameUse(t) { GP.path = []; GP.use = ''; if (t.k === 'npc') { GP.talk = { id: t.id, npc: t.npc, name: t.name }; GP.ask = ''; gameUI(); } else if (t.k === 'lair' || t.boss2) { if (t.open || gInLair(t, dkMe())) return; GP.lair = t.id; GP.win = 'lair'; gameUI(); } else if (t.k === 'exit' && !(t.lock && state.tokens.some(q => q.id === t.lock && !q.dead)) /* locked: it says so */) { GP.lair = t.id; GP.win = 'lair'; gameUI(); } else dkSend('gameUse', { id: t.id }); }
function gameNext() { // what E does right now: the nearest thing in reach, else a closed door
  if (!gameFree()) { const x = gameMyTurn() && !GP.win && (state.game.things || []).find(q => q.k === 'lair' && !q.open && gameNear(q) && !gInLair(q, dkMe())), f = x && dkMe().g.f; return x && (f.spare || f.atk) ? { label: 'Boss door', go: () => gameUse(x) } : null; } /* v.0626: joining a fight that's on in there */ const me = dkMe(), t = (state.game.things || []).filter(q => !q.open && !(q.k === 'lair' && gInLair(q, me)) && gameNear(q)).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
  if (t) return { label: t.k === 'npc' ? 'Talk to ' + t.name : t.k === 'chest' ? 'Open the chest' : t.k === 'lair' ? 'Boss door' : t.label || 'Go on', go: () => gameUse(t) };
  let w = null, d = 1.3; for (const q of state.walls || []) if (q[4] === 'door' && !gLairOf(q)) { const k = Math.hypot((num(q[0]) + num(q[2])) / 2 - me.x - .5, (num(q[1]) + num(q[3])) / 2 - me.y - .5); if (k < d) { d = k; w = q; } }
  return w ? { label: 'Open the door', go: () => dkSend('deckDoor', { door: w.slice(0, 4), how: 'open' }) } : null;
}
/* ---------- v.0598 (GM: "right now moving feels weird kinda unresponsive and jumpy a bit"; "lets focus on mouse movement") ----------
   The game master still checks every square, but the figure no longer stands still waiting for the answer: the next square goes out just before it reaches the last one (GAME_LEAD), so a walk is one smooth line with its corners
   rounded off. GP.sent holds the squares not answered yet. An answer that puts you somewhere else (spotted, a trap, a refusal) wins, and the rest of the walk is dropped. Fog only lifts from squares that were answered. */
const GAME_LEAD = 0.35;
function gameAnswer() { // a new state came in: keep the squares that are still on their way
  const me = dkMe(), S = GP.sent; if (!S.length) return; if (!me || !gameFree()) { GP.sent = []; GP.path = []; return; }
  const ack = num((me.g || {}).mn), done = S.filter(q => q.n <= ack), last = done[done.length - 1]; GP.sent = S.filter(q => q.n > ack);
  if (last && (me.x !== last.x || me.y !== last.y)) { GP.sent = []; GP.path = []; GP.use = ''; GP.door = null; GP.mark = null; return; }
  const q = GP.sent[GP.sent.length - 1]; if (q) { dkPendSet({ id: me.id, start: { x: me.x, y: me.y } }); me.x = q.x; me.y = q.y; }
}
function gameStep(now) { // one square at a time, the next one as the figure comes up to the last
  if (!gameFree()) { GP.path = []; return; } const me = dkMe(), o = V25.toks.get(me.id); let to = null; if (GP.sent.length && now - GP.sent[0].at > 3000) { GP.sent = []; GP.path = []; } // never answered
  if (GP.sent.length > 2 || (o && (o.way || Math.hypot(me.x + .5 - o.g.position.x, me.y + .5 - o.g.position.z) > GAME_LEAD))) return;
  if (GP.keys.size && V25.cam) { let r = 0, f = 0; GP.keys.forEach(k => { const q = GAME_KEYS[k]; if (q) { r += q[0]; f += q[1]; } }); if (!r && !f) return;
    const T = V25.ctl.target, c = V25.cam.position, l = Math.hypot(T.x - c.x, T.z - c.z) || 1, fx = (T.x - c.x) / l, fz = (T.z - c.z) / l, a = Math.atan2(fz * f + fx * r, fx * f - fz * r), dirs = [0, 1, -1].map(q => { const b = Math.round(a / (Math.PI / 4)) + q; return [Math.round(Math.cos(b * Math.PI / 4)), Math.round(Math.sin(b * Math.PI / 4))]; });
    for (const [x, y] of dirs) { const p = findPath(me, { x: me.x, y: me.y }, { x: me.x + x, y: me.y + y }); if (p && p.path && p.path.length === 2) { to = { x: me.x + x, y: me.y + y }; break; } } // slides along a wall instead of stopping dead
  } else if (GP.path.length) { // something you couldn't see in the dark when you clicked (a crate, a Mob) can turn up on the way: go round it
    const ok = q => { const p = Math.max(Math.abs(q.x - me.x), Math.abs(q.y - me.y)) <= 1 && findPath(me, { x: me.x, y: me.y }, q); return !!p && !!p.path && p.path.length === 2; }, end = GP.path[GP.path.length - 1];
    if (!ok(GP.path[0])) { const use = GP.use, th = use && (state.game.things || []).find(q => q.id === use); GP.path = []; if (th) gameGoUse(th); else gameWalkTo(end.x, end.y); if (!GP.path.length || !ok(GP.path[0])) { GP.path = []; return; } } to = GP.path.shift(); }
  if (!to) { if (GP.use && !GP.path.length) { const t = (state.game.things || []).find(q => q.id === GP.use); GP.use = ''; if (t && gameNear(t)) gameUse(t); } if (GP.door && !GP.path.length) { dkSend('deckDoor', { door: GP.door, how: 'open' }); GP.door = null; } return; }
  const n = GP.n = Math.max(num(GP.n) + 1, Date.now()), from = { x: me.x, y: me.y }; if (!GP.sent.length) dkPendSet({ id: me.id, start: from }); GP.sent.push({ n, x: to.x, y: to.y, at: now }); me.x = to.x; me.y = to.y; dkSend('deckMove', { x: to.x, y: to.y, n, fx: from.x, fy: from.y });
}
/* v.0610 (GM: "when entering a safe room is has you walk all the way accross the room look like its saving a movement location from before"): the map comes in first, with everybody on its start spots, and only then are they put at the door, so the figure walked from one to the other.
   Every area has its own moment it was ready (game.at); until then, and at that moment, figures are set down where they belong, never walked, and nothing is left of the last area's walk. */
const gamePlace = () => [state.map.cols, state.map.rows, state.game.area, state.game.lap, state.game.run, state.game.at, state.game.status === 'loading' ? dkMe().x + ',' + dkMe().y : ''].join('|');
function gameFrame(now) { // every 3D frame: the camera stays with your crawler, whatever way you've turned it
  if (!gameLive()) return; const me = dkMe(), o = V25.toks.get(me.id); if (!o) return; const p = o.g.position, C = V25.cam.position, T = V25.ctl.target;
  if (!GP.cam || GP.cam.map !== gamePlace()) { GP.cam = { map: gamePlace(), x: num(me.x) + .5, z: num(me.y) + .5 }; for (const [id, q] of V25.toks) { const w = tok(id); q.way = null; if (w) { q.at = w.x + ',' + w.y; q.g.position.x = num(w.x) + num(w.size, 1) / 2; q.g.position.z = num(w.y) + num(w.size, 1) / 2; } } GP.off = null; T.set(p.x, 0.6, p.z); C.set(p.x, 9.4, p.z + 6); V25.ctl.minDistance = 3; V25.ctl.maxDistance = 22; V25.ctl.enablePan = false; V25.ctl.update(); V25.dirty = true; }
  let ox = 0, oz = 0; if (gFight()) { const m = gFoes().filter(t => !shownDead(t)).sort((a, b) => distFt(me, a) - distFt(me, b))[0]; if (m) { ox = (m.x - me.x) / 2; oz = (m.y - me.y) / 2; const l = Math.hypot(ox, oz); if (l > 2.5) { ox *= 2.5 / l; oz *= 2.5 / l; } } } // in a fight it leans toward the nearest Mob, so both are on screen
  const O = GP.off || (GP.off = { x: 0, z: 0 }); const ms = Math.min(100, now - num(GP.camAt, now)), lean = 1 - Math.exp(-ms / 200); GP.camAt = now; /* v.0598: by the clock, not by the frame; on a slow machine it crept for seconds and slid Mobs out from under the pointer */ O.x += (ox - O.x) * lean; O.z += (oz - O.z) * lean; if (Math.hypot(ox - O.x, oz - O.z) < 0.01) { O.x = ox; O.z = oz; }
  const N = GP.cam, X = p.x + O.x, Z = p.z + O.z, far = Math.hypot(X - N.x, Z - N.z); let dx = X - N.x, dz = Z - N.z;
  // v.0598 (GM: "the jerkyness of the camera move is a big part of the old issue"): the camera follows on a soft spring (it speeds up and slows down, never starts, stops or turns at once) instead of being nailed to the figure
  if (far < 0.002 && Math.hypot(N.vx || 0, N.vz || 0) < 0.02 || far > 8) N.vx = N.vz = 0; else { const dt = ms / 1000, w = 2 / 0.24, k = w * dt, e = 1 / (1 + k + 0.48 * k * k + 0.235 * k * k * k), go = (d, v) => { const t = (v - w * d) * dt; return [d + (t - d) * e, (v - w * t) * e]; }; [dx, N.vx] = go(dx, N.vx || 0); [dz, N.vz] = go(dz, N.vz || 0); }
  if (dx || dz) { T.x += dx; T.z += dz; C.x += dx; C.z += dz; GP.cam.x += dx; GP.cam.z += dz; V25.dirty = true; }
  for (const [id, q] of V25.toks) if (q.body) { const w = tok(id); q.low = !!w && !w.dead && !!(w.sneak || (w.g && w.g.f && w.g.f.hid)); q.ready = !!w && !w.dead && w.kind === 'crawler' && !!gFight(); if (q.ready && !q.body.swing && num(q.body.walk) < .05) { const m = gFoes().filter(m => !shownDead(m)).sort((a, b) => distFt(w, a) - distFt(w, b))[0]; if (m) q.face = Math.atan2(num(m.y) + num(m.size, 1) / 2 - q.g.position.z, num(m.x) + num(m.size, 1) / 2 - q.g.position.x); } } // hidden crawlers stay low (1594); v.0630: in a fight they stand ready, facing the nearest Mob (1625)
  if (gFight()) for (const m of gFoes()) { const q = V25.toks.get(m.id); if (!q || !q.body || !q.body.beast || q.way || q.body.walk > .05 || q.body.bite) continue; const c = gameCrew().filter(t => !t.dead).sort((a, b) => distFt(m, a) - distFt(m, b))[0]; if (c) q.face = Math.atan2(num(c.y) + .5 - q.g.position.z, num(c.x) + .5 - q.g.position.x); } // v.0631: 3D Mobs keep their eyes on the nearest crawler
  for (const t of gameCrew()) { // v.0590: turn to whoever is being attacked, and swing
    const w = t.g && t.g.sw, q = w && V25.toks.get(t.id); if (!q) continue; const S = GP.swings || (GP.swings = new Map()), k = S.get(t.id); if (!k || k.id !== w.id) { S.set(t.id, { id: w.id, t: now }); if (q.body && BODY_SWINGS[w.k] && !matchMedia('(prefers-reduced-motion: reduce)').matches) q.body.swing = { k: w.k, t: performance.now() }; V25.dirty = true; }
    if (now - S.get(t.id).t < 500) q.face = Math.atan2(w.y - q.g.position.z, w.x - q.g.position.x); }
  gameCozy(); gameStep(now); gameMarkDraw(now); gameThings(now); if (GP.falls) beastFallFrame(performance.now()); gameBars(); gameRing(now); gameDoorSwing(now);
}
function gameMarkDraw(now) { // v.0598: a ring where you clicked, there the moment you click, gone when you arrive
  const T = V25.T, k = GP.mark, me = dkMe(), o = k && V25.toks.get(me.id); let r = GP.markRing; if (k && ((o && Math.hypot(k.x + .5 - o.g.position.x, k.y + .5 - o.g.position.z) < .3) || now - k.at > 15000 || (!GP.path.length && !GP.sent.length && now - k.at > 1200 && o && !o.way && Math.hypot(me.x + .5 - o.g.position.x, me.y + .5 - o.g.position.z) < .05))) GP.mark = null;
  if (!GP.mark) { if (r && r.visible) { r.visible = false; V25.dirty = true; } return; }
  if (!r) { r = GP.markRing = new T.Mesh(new T.RingGeometry(0.27, 0.35, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#9fdcff', transparent: true, depthWrite: false, toneMapped: false })); r.renderOrder = 3; } if (r.parent !== V25.scene) V25.scene.add(r);
  const q = Math.min(1, Math.max(0, now - k.at) / 220), s = 1.7 - .7 * q; if (!r.visible || q < 1 || r.position.x !== k.x + .5 || r.position.z !== k.y + .5) V25.dirty = true; r.visible = true; r.position.set(k.x + .5, v25LiftTok(k.x + .5, k.y + .5, 1) + .025, k.y + .5); r.scale.set(s, 1, s); r.material.opacity = .9 - .3 * q;
}
const gameAt = t => { const d = { n: [0, -1, 0], s: [0, 1, Math.PI], w: [-1, 0, Math.PI / 2], e: [1, 0, -Math.PI / 2] }[t.wall]; const k = t.k === 'lair' ? .5 : 0, a = k ? .5 : .44; /* v.0623: a boss's doors are two squares wide */ return d ? { x: t.x + .5 + d[0] * a + (d[1] ? k : 0), z: t.y + .5 + d[1] * a + (d[0] ? k : 0), r: d[2], wide: k || !!t.boss2 } : { x: t.x + .5, z: t.y + .5, r: 0 }; }; // v.0586: an exit stands in its wall, facing the room
function gameArch(t) { // an exit: two posts and a beam round a glow, blue for a saferoom, red for the Boss, gold otherwise
  const T = V25.T, g = new T.Group(), col = /safe/i.test(t.name) ? '#4fb8ff' : /gate/i.test(t.name) ? '#ff5038' : /stairs/i.test(t.name) ? '#b48cff' : '#ffc25a', st = new T.MeshBasicMaterial({ color: '#8d8a86', map: v25Tex(`assets/tiles/${v25Dir()}/wall3d_stone.webp`) });
  for (const x of [-0.44, 0.44]) { const m = new T.Mesh(new T.BoxGeometry(0.2, 1.3, 0.28), st); m.position.set(x, 0.65, 0); g.add(m); } const b = new T.Mesh(new T.BoxGeometry(1.16, 0.22, 0.32), st); b.position.y = 1.38; g.add(b);
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const q = c.getContext('2d'), gr = q.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, col + '22'); gr.addColorStop(0.6, col + 'aa'); gr.addColorStop(1, col); q.fillStyle = gr; q.fillRect(0, 0, 64, 128);
  const f = new T.Mesh(new T.PlaneGeometry(0.72, 1.28), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, side: T.DoubleSide, depthWrite: false })); f.position.y = 0.64; g.add(f); if (t.wall) { const k = new T.Mesh(new T.PlaneGeometry(0.72, 1.28), new T.MeshBasicMaterial({ color: '#0b090c' })); k.position.set(0, 0.64, -0.02); g.add(k); } const fl = v25Blob(1.9, 1.9, 0.006); g.add(fl); return { g, glow: f };
}
function gameThings(now) { // people and exits on the 3D board, and the name over each
  const T = V25.T, list = state.game.things || [], ids = new Set(list.map(t => t.id)), me = dkMe(), run = state.game.run + '|' + state.game.area + '|' + state.game.lap;
  for (const [id, o] of GP.things) if (!ids.has(id) || o.run !== run) { if (o.g) V25.scene.remove(o.g); o.tag.remove(); GP.things.delete(id); V25.dirty = true; }
  const box = V25.r.domElement.getBoundingClientRect(), v = GP.v3 || (GP.v3 = new T.Vector3());
  for (const t of list) {
    let o = GP.things.get(t.id); if (!o) { const tag = document.createElement('button'); tag.className = 'gameTag ' + t.k; tag.dataset.game = 'thing'; tag.dataset.v = t.id; tag.textContent = t.k === 'lair' ? '💀 ' + t.name : t.name; $('#gameTags').appendChild(tag); o = { tag, run }; GP.things.set(t.id, o); }
    if (!o.g && (t.k === 'exit' || t.k === 'lair')) { const a = t.k === 'lair' || t.boss2 ? gameLairThing(t) : gameArch(t); o.g = a.g; o.glow = a.glow; o.pool = a.pool; const q = gameAt(t); o.g.position.set(q.x, 0, q.z); o.g.rotation.y = q.r; V25.scene.add(o.g); V25.dirty = true; }
    if (!o.g && t.k === 'npc' && V25.bodySpec) { const n = dollName(t.figure); if (n && dollLoad(n)) { const b = v25BodyMake(n, 1), g = new T.Group(); g.add(b.m); g.add(v25Blob(0.9, 0.9, 0.006)); g.position.set(t.x + .5, 0, t.y + .5); V25.scene.add(g); Object.assign(o, { g, body: b, bodyName: n, sp: b.m, face: Math.PI / 2 }); b.m.position.y = 0; V25.dirty = true; } }
    if (o.body) { const d = Math.hypot(me.x - t.x, me.y - t.y); if (d < 5) o.face = Math.atan2(me.y - t.y, me.x - t.x); v25TokLight(o, o.g.position); v25BodyPose(o, o.g.position, 0.016); V25.dirty = true; }
    if (o.glow) { o.glow.material.opacity = 0.7 + 0.2 * Math.sin(now / 500); if (o.pool) { o.pool.material.opacity = o.glow.material.opacity; if (t.k === 'lair') o.g.visible = !t.open; } }
    const h = t.k === 'npc' ? 1.75 : t.k === 'chest' ? 0.95 : 1.75, at = gameAt(t); v.set(at.x, h, at.z).project(V25.cam); const on = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && !t.open && !(t.k === 'lair' && gInLair(t, me)) && Math.hypot(me.x - t.x, me.y - t.y) < 13;
    o.tag.style.display = on ? '' : 'none'; if (on) o.tag.style.transform = `translate(-50%,-100%) translate(${Math.round(box.left + (v.x + 1) / 2 * box.width)}px,${Math.round(box.top + (1 - v.y) / 2 * box.height)}px)`;
  }
}
/* ----- the pages: title, crawler maker, talking, death ----- */
const GAME_TALK = {
  guide: g => ({ say: gRests(g) < 1 ? 'The bed is one night a floor, and you have had yours. Buy a potion, or take the stairs and come back.' : 'Easy. Nothing in here can touch you. Sit down, eat something, and I will tell you how this place works.', tips: ['Mobs that have not seen you are not in the fight yet. A Rogue sneaks by nature; everybody else has to learn it.', 'A turn is an attack and a move, or two moves. Right-click a square inside the lines to move. An ability takes the place of a move; a potion is free. The number over a Mob is your chance to hit it.', 'You dodge and block by yourself. Guard (Space) makes you harder to hurt, and ends your turn when there is nobody left you can attack.', 'You can rest once on each floor, and there are three saferooms, the last one right before the Boss. Pick your moment.', 'Boxes only open in here. Look in your bag.', 'Climb a table or a crate: from up there you hit 10% more often.', 'Light armor feeds your magic, leather helps you strike true and stay unseen, and heavy armor stops blows but makes you slow to dodge.', 'Skills climb by being used and start over next time. What your viewers paid for stays, and so does what you learn about a weapon.'], opts: [gRests(g) < 1 ? null : ['rest', `⛺ Rest: full Health, Mana and AI Favor (${gRests(g)} left on this floor)`]] }),
  shop: () => ({ say: 'No refunds, no credit, and no questions about where I got it.', opts: [['shop', '🛒 See what is for sale']] }),
  quest: g => { const q = g.quest; return !q ? { say: 'Those raccoons with the spears took my cart. I want it settled. Bring me the good news and there is a box in it for you.', opts: [['quest', '📜 Take the job']] } : q.paid ? { say: 'I owe you one, and I do not owe many. Watch yourself on the stairs.', opts: [] } : q.done ? { say: 'All of them? Ha! Here, you earned this.', opts: [['claim', '🎁 Collect the reward']] } : { say: `Not done yet. ${q.have} of ${q.need} so far.`, opts: [] }; } };
const gameMakeNew = () => { const sex = Math.random() < 0.5 ? 'male' : 'female'; return { name: '', cls: 'fighter', figure: dollNew(sex) }; };
function gameModel(M) { // v.0566: the crawler being made, made for real (it's only looked at here), so the figure wears their actual starting gear
  const k = M.cls + '|' + M.weapon + JSON.stringify(gameMeta().cls[M.cls].tree); if (GP.modelK !== k) { GP.modelK = k; GP.model = gameCrawler({ cls: M.cls, figure: M.figure, weapon: M.weapon }); } GP.model.figure = { ...M.figure, wear: [] }; return GP.model;
}
function gameMakeHTML() {
  const M = GP.make, f = M.figure, C = GAME_CLASSES[M.cls], m = gameMeta(), step = (k, lab, L) => `<div class="gmRow"><span>${lab}</span><button data-game="fig" data-v="${k}|-1" aria-label="Previous ${lab}">‹</button><b>${esc(L[num(f[k])] || '')}</b><button data-game="fig" data-v="${k}|1" aria-label="Next ${lab}">›</button></div>`, names = L => L.map(q => q[1]), dye = L => /^(tshirt|hoodie|sweats)$/.test(L);
  const own = gWeapons(M.cls, m.cls[M.cls].tree), t = gameCrawler({ cls: M.cls, figure: M.figure, weapon: M.weapon }), S = gStatsOf(t), abs = S.abs.filter(a => a !== 'strike' && a !== 'taunt');
  /* v.0585 (GM: "move all the apperance customization buttons to there own tab … when you change anything on that screen it pops the entire menu back to the top"): the looks were in a fold-out that snapped shut on every change,
     so the page got shorter and jumped. Two tabs now, and a row that doesn't apply stays in its place, greyed out, so nothing shifts while choosing. */
  const look = GP.tab === 'look', off = lab => `<div class="gmRow off"><span>${lab}</span><button disabled aria-label="Previous ${lab}">‹</button><b>–</b><button disabled aria-label="Next ${lab}">›</button></div>`, tab = (k, lab, on) => `<button role="tab" data-game="tab" data-v="${k}" class="${on ? 'on' : ''}" aria-selected="${on}">${lab}</button>`;
  return `<div class="gmMake"><div class="gmLook"><div id="gameDoll"></div></div><div class="gmForm"><h2>Your crawler</h2>
    <div class="gmTabs" role="tablist">${tab('class', 'Class', !look)}${tab('look', 'Appearance', look)}</div>
    ${look ? `<div id="gmTabLook" class="gmPane" role="tabpanel"><div class="gmSex"><button data-game="sex" data-v="male" class="${f.sex === 'male' ? 'on' : ''}">Man</button><button data-game="sex" data-v="female" class="${f.sex === 'female' ? 'on' : ''}">Woman</button><button data-game="dice">🎲 Surprise me</button></div>
    <div class="gmRows">${step('head', 'Face', ['1', '2', '3', '4', '5', '6'])}${step('skin', 'Skin', DOLL_TONES.map(q => q[0]))}${step('hair', 'Hair', names(DOLL_HAIR))}${step('hc', 'Hair color', DOLL_HC.map(q => q[0]))}${f.sex === 'male' ? step('beard', 'Beard', names(DOLL_BEARD)) : off('Beard')}${step('shoes', 'Shoes', names(DOLL_SHOES))}
      ${step('top', 'Top', names(DOLL_TOP))}${dye(DOLL_TOP[num(f.top)][0]) ? step('tc', 'Top color', DOLL_DYE.map(q => q[0])) : off('Top color')}${step('bottom', 'Legs', names(DOLL_BOTTOM))}${dye(DOLL_BOTTOM[num(f.bottom)][0]) ? step('bc', 'Legs color', DOLL_DYE.map(q => q[0])) : off('Legs color')}</div></div>`
    : `<div id="gmTabClass" class="gmPane" role="tabpanel"><div class="gmBuilds">${Object.entries(GAME_CLASSES).map(([k, c]) => `<button data-game="cls" data-v="${k}" class="${M.cls === k ? 'on' : ''}" aria-pressed="${M.cls === k}"><i>${c.icon}</i><b>${c.name}</b><span>${c.say}</span></button>`).join('')}</div>
    ${own.length > 1 ? `<div class="gmRow gmArm"><span>Weapon</span><button data-game="weapon" data-v="-1" aria-label="Previous weapon">‹</button><b>${esc(t.g.weapon)} <small>${S.W.lo}–${S.W.hi}${S.W.both ? ', both hands' : ''}</small></b><button data-game="weapon" data-v="1" aria-label="Next weapon">›</button></div>` : ''}<div class="gmKit"><p class="gmNums"><span>❤️ <b>${S.hpMax}</b> Health</span>${S.manaMax ? `<span>💧 <b>${S.manaMax}</b> Mana</span>` : ''}<span>💨 <b>${S.dodgeP}%</b> Dodge</span>${S.shield ? `<span>🛡️ <b>${S.blockP}%</b> Block</span>` : ''}${S.parryP ? `<span>🗡️ <b>${S.parryP}%</b> Parry</span>` : ''}<span>🎯 <b>${S.critAll}%</b> crit</span>${S.wm.l ? `<span>🗡️ ${esc(S.weapon)} mastery <b>${S.wm.l}</b></span>` : ''}${S.less ? `<span>🔩 <b>${S.less}%</b> less damage</span>` : ''}<span>🪙 <b>${t.gold}</b> gold</span></p>
      <ul><li><b>${C.passive[0]}</b> ${esc(C.passive[1])}</li>${abs.map(a => `<li><b>${GAME_AB[a].icon} ${GAME_AB[a].name}</b> ${esc(GAME_AB[a].say)}</li>`).join('')}</ul>
      <p>Carries: ${t.inventory.map(i => esc(i.name) + (num(i.qty, 1) > 1 ? ' ×' + i.qty : '')).join(' · ')}</p><p>Skills: ${Object.keys(t.g.sk).filter(k => !Object.keys(GAME_SPELLS).some(q => GAME_AB[q].skill === k)).filter(k => { const a = Object.keys(GAME_AB).filter(q => GAME_AB[q].skill === k); return !a.length || a.some(q => S.abs.includes(q)); }).map(esc).join(' · ')}</p></div></div>`}
    <label for="gameName">Name</label><input id="gameName" maxlength="24" placeholder="Leave empty for a random one" value="${esc(M.name)}">
    <div class="gmGo"><button data-game="title">Back</button><button data-game="tree" data-v="${M.cls}">🌳 ${C.name} upgrades${gPoints(m.cls[M.cls].tree) ? ` (${gPoints(m.cls[M.cls].tree)})` : ''}</button>${m.tut || m.runs ? `<button data-game="start" data-v="skip" title="Start in the streets, without the sewer’s gold and boxes">Skip the sewer</button>` : ''}<button class="big pri" data-game="start">Enter the dungeon</button></div></div></div>`;
}
function gameUI() { // everything flat on top of the board; only what changed is touched (patchHTML)
  if (GAME !== 'play') return; const g = state.game, page = $('#gamePage'), live = gameLive(), m = GP.view === 'title' ? gameMeta() : null; let h = '', saved = false; try { saved = !!localStorage.getItem('checkpoint'); } catch (e) {}
  document.body.classList.toggle('gameOn', live && g.status === 'play'); document.body.classList.toggle('gameFight', !!gFight());
  if (GP.view === 'title') h = `<div class="gmTitle"><h1>Dungeon Diver Extreme</h1><p>One floor. One way down. Everything in between wants you dead, and somebody is watching.</p><button class="big pri" data-game="make" ${GP.ready ? '' : 'disabled'}>${GP.ready ? 'New run' : 'Waking the dungeon…'}</button>${saved ? `<button data-game="continue" ${GP.ready ? '' : 'disabled'}>Continue run</button>` : ''}${m.runs || m.pool || Object.keys(m.wm).length ? `<button data-game="tree" ${GP.ready ? '' : 'disabled'}>🌳 Upgrades</button><p class="gmFame">${m.runs} run${m.runs === 1 ? '' : 's'} · deepest: area ${m.best}</p>` : ''}<button data-game="options" data-v="1">⚙️ Options</button><small class="gmVer">${APP_VERSION}</small></div>`;
  else if (GP.view === 'make') h = gameMakeHTML(); else if (GP.view === 'tree') h = gameTreeHTML();
  else if (GP.view === 'wait' || (g && g.status === 'loading') || gameCovered()) h = gameLoadHTML(g); // v.0618: until it's all drawn (1616)
  else if (g && g.status === 'dead') h = `<div class="gmTitle"><h1 class="dead">You died</h1><p>${num(g.kills)} Mob${num(g.kills) === 1 ? '' : 's'} went first. You made it to ${esc(g.name)}. This run is over, but people were watching.</p><p class="gmFame">👁️ ${num(g.views).toLocaleString()} watched you go</p><p class="gmFame">${g.test ? '🧪 Only a test street: nothing won, nothing lost' : `⭐ +${num(g.favs).toLocaleString()} Favorites`}</p>${Object.keys(g.mast || {}).length ? `<p class="gmFame">🗡️ ${Object.entries(g.mast).map(([w, n]) => `+${num(n)} ${esc(gMastName(w))}`).join(' · ')}</p>` : ''}<button class="big pri" data-game="tree" data-v="${esc(((dkMe() || {}).g || {}).cls || '')}">Spend them</button><button data-game="title">Title</button></div>`;
  else if (GP.talk && GAME_TALK[GP.talk.npc]) { const T = GAME_TALK[GP.talk.npc](g); h = `<div class="gmTalk"><h2>${esc(GP.talk.name)}</h2><p>${esc(T.say)}</p>${T.ask ? `<div class="gmAsk" role="group" aria-label="What to ask about">${T.ask.map(([k, l]) => `<button data-game="ask" data-v="${k}" class="${GP.ask === k ? 'on' : ''}" aria-pressed="${GP.ask === k}">${l}</button>`).join('')}</div>` : ''}${T.tips ? `<ul>${T.tips.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}<div class="gmGo">${T.opts.filter(Boolean).map(([k, l]) => `<button class="big pri" data-game="talk" data-v="${k}">${l}</button>`).join('')}<button data-game="bye">Goodbye</button></div></div>`; }
  if (GP.pageH !== h && (h || !GP.lift)) { /* v.0618: the card stays while it fades */ GP.pageH = h; patchHTML(page, h); page.className = !h ? '' : GP.talk && live && g.status === 'play' ? 'talk' : GP.view === 'tree' ? 'full tree' : 'full'; if (GP.view === 'make') gameDoll(); }
  const q = g && g.quest, boss = g && g.boss && tok(g.boss), top = !live || (h && !GP.talk) ? '' : `<b>${esc(g.name)}</b><span>${esc(g.goal)}</span>${q && !q.paid ? `<span class="q">📜 ${esc(q.name)}: ${q.done ? 'done, go and collect' : `${q.have} / ${q.need} ${esc(q.mob)}s`}</span>` : ''}${gFight() ? `<em>${gameMyTurn() ? 'Your turn' : 'The Mobs’ turn'}</em>` : ''}${live && propUnder(dkMe()) ? '<span class="q">⬆️ High ground</span>' : ''}`;
  if (GP.topH !== top) { GP.topH = top; patchHTML($('#gameTop'), top); $('#gameTop').hidden = !top; }
  const n = live && !h ? gameNext() : null, pr = n ? `<button data-game="next"><kbd>E</kbd> ${esc(n.label)}</button>` : ''; if (GP.prH !== pr) { GP.prH = pr; patchHTML($('#gamePrompt'), pr); }
  const w = live && g.won; if (w && GP.seen.won !== w.id) { const first = GP.seen.won === undefined && Date.now() - w.at > 8000; GP.seen.won = w.id; if (!first) { const el = $('#gameWon'); el.innerHTML = w.chest ? '<b>Chest opened</b><span>🎁 A loot box. Open it in a saferoom.</span>' : `<b>Fight won</b><span>🪙 ${w.gold} gold${w.boxes ? ` · 🎁 ${w.boxes} loot box${w.boxes > 1 ? 'es' : ''}` : ''}</span>`; el.classList.add('on'); clearTimeout(gameUI.h); gameUI.h = setTimeout(() => el.classList.remove('on'), 4200); } }
  gameHud();
}
function gameAct(k, v) {
  const M = GP.make, req = (kind, x) => sendToGM({ t: 'req', kind, crawlerId: deckClaim(), dev: DEV, ...x });
  if (gameHudAct(k, v, req)) { gameUI(); return; } if (k === 'title') { GP.view = 'title'; } else if (k === 'make') { GP.view = 'make'; GP.make = GP.make || gameMakeNew(); GP.tab = 'class'; } else if (k === 'tab') GP.tab = v === 'look' ? 'look' : 'class';
  else if (k === 'start') { GP.view = 'wait'; req('gameNew', { skip: v === 'skip' ? 1 : 0, crew: [{ name: M.name, cls: M.cls, figure: M.figure, weapon: M.weapon }] }); }
  else if (k === 'gaslamp') { const w = GP.make || gameMakeNew(); GP.view = 'wait'; req('gameNew', { test: 1, crew: [{ name: w.name, cls: w.cls, figure: w.figure }] }); } // v.0599
  else if (k === 'continue') { GP.view = 'wait'; req('gameLoad'); }
  else if (k === 'cls') { M.cls = Object.hasOwn(GAME_CLASSES, v) ? v : 'fighter'; M.weapon = ''; } else if (k === 'weapon') { const L = gWeapons(M.cls, gameMeta().cls[M.cls].tree); M.weapon = L[(Math.max(0, L.indexOf(M.weapon)) + num(v) + L.length) % L.length]; } else if (k === 'sex') M.figure = { ...M.figure, sex: v, beard: v === 'female' ? 0 : M.figure.beard, head: Math.min(num(M.figure.head), v === 'female' ? 4 : 5) };
  else if (k === 'fig') { const [q, d] = v.split('|'), n = q === 'head' && M.figure.sex === 'female' ? 5 : DOLL_KEYS.find(x => x[0] === q)[1]; M.figure = { ...M.figure, [q]: (num(M.figure[q]) + num(d) + n) % n }; }
  else if (k === 'dice') { const r = n => Math.floor(Math.random() * n), sex = M.figure.sex, m = sex === 'male'; M.figure = { sex, head: r(m ? 6 : 5), skin: r(DOLL_TONES.length), hair: m ? r(5) : 1 + r(4), beard: m && r(2) ? 1 + r(6) : 0, hc: r(10) ? r(8) : 8 + r(4), top: 1 + r(5), tc: r(DOLL_DYE.length), bottom: 1 + r(4), bc: r(DOLL_DYE.length), shoes: 1 + r(DOLL_SHOES.length - 1) }; }
  else if (k === 'next') { const n = gameNext(); if (n) n.go(); } else if (k === 'thing') { const t = state.game && (state.game.things || []).find(q => q.id === v); if (t && gameFree()) gameGoUse(t); }
  else if (k === 'ask') GP.ask = GP.ask === v ? '' : v; else if (k === 'bye') GP.talk = null; else if (k === 'talk') { if (v === 'shop') { GP.talk = null; GP.win = 'shop'; } else dkSend('gameTalk', { how: v }); }
  gameUI(); if (GP.view === 'make') gameDoll();
}
const gameDollEnd = D => { D.r.setAnimationLoop(null); D.r.dispose(); D.r.forceContextLoss(); D.r.domElement.remove(); if (GP.doll === D) GP.doll = null; }; // v.0612: hands its 3D back; every visit to this screen used to leave one open
async function gameDoll() { // the crawler turning in front of you while you make them: the same body the board uses, on a small stage of its own
  try { await v25Load(); } catch (e) { v25Fail('files', e); return; } if (V25.failed) return; const T = V25.T, cv = $('#gameDoll'); if (!cv || GP.doll) return; let D; // one figure window for the whole visit
  {
    let r; try { r = v25Renderer({ antialias: true, alpha: true }); } catch (e) { v25Fail('webgl', e); return; } r.outputColorSpace = T.SRGBColorSpace; const sc = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 0.1, 50); D = GP.doll = { r, sc, cam, name: '', o: null };
    r.setAnimationLoop(now => { const cv = $('#gameDoll'), pic = r.domElement; if (GP.view !== 'make' || !cv) { gameDollEnd(D); return; } if (pic.parentNode !== cv) cv.append(pic); // redrawing the page takes the picture out: back in before anybody sees
      const w = cv.clientWidth, hh = cv.clientHeight, pr = Math.min(2, devicePixelRatio || 1); if (w && (D.w !== w || D.h !== hh || pic.width !== D.cw || pic.height !== D.ch)) { // v.0565 (GM: buttons zoomed into a foot): redrawing the page puts the canvas back to its default size, so its real size is checked too
        D.w = w; D.h = hh; r.setPixelRatio(pr); r.setSize(w, hh, false); D.cw = pic.width; D.ch = pic.height; cam.aspect = w / hh; cam.updateProjectionMatrix(); }
      const n = V25.bodySpec && GP.make && dollName(dollOf(gameModel(GP.make))); if (n && n !== D.name && dollLoad(n)) { if (D.o) sc.remove(D.o.m); D.name = n; D.o = v25BodyMake(n, 1); D.o.m.position.y = 0; sc.add(D.o.m); }
      if (D.o) { const o = { body: D.o, face: Math.PI / 2, bodyName: D.name, ready: now % 16000 > 10000 /* v.0630: shows off the stance now and then */ }; v25BodyPose(o, { x: 0, y: 0, z: 0 }, 0.016); D.o.m.rotation.y = Math.sin(now / 1600) * 0.7; D.o.m.position.set(0, 0, 0); const H = V25_FIG_H; cam.position.set(0, H * 0.62, H * 2.6); cam.lookAt(0, H * 0.5, 0); r.render(sc, cam); } }); }
}
if (GAME === 'play') setTimeout(gameUI, 0);
/* ---------- v.0611 (GM: David had no character and no board): the game needs 3D, so it says so and how to turn it on ---------- */
v25Fail = (orig => function () {
  orig.apply(this, arguments); if (GAME !== 'play' || $('#game3d')) return;
  const fox = /Firefox/.test(navigator.userAgent), how = V25.failed === 'files' ? 'The 3D files didn\'t load. Check your connection, or turn off ad blockers for this page.'
    : /Android|iPhone|iPad/.test(navigator.userAgent) ? 'Update your browser, or try another one.'
    : fox ? 'In Firefox: Settings → General → Performance. Tick "Use hardware acceleration when available", then restart Firefox.'
    : 'Type <b class="k">chrome://restart</b> in the address bar. It closes and reopens every window. (Edge: edge://restart)'; // v.0612: after a graphics hiccup Chrome keeps 3D off until it's fully restarted, even with the setting on
  document.body.insertAdjacentHTML('beforeend', `<div id="game3d" role="alert"><div><b>${V25.failed === 'files' ? '3D didn\'t load' : 'The browser won\'t start 3D'}</b><p>${how}</p>${V25.failed === 'files' ? '' : '<p>Still off? Check Settings → System → "Use graphics acceleration when available", or use another browser.</p>'}${V25.why ? `<p class="why">Reason: ${esc(V25.why)}</p>` : ''}<button type="button">Try again</button></div></div>`);
  $('#game3d button').onclick = () => location.reload();
})(v25Fail);

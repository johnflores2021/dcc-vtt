/* ---------- v.0564 (GM: "a fully playable experience that could be done by 1 person"): 🎮 the game's own screen ----------
   Runs on the player's side only (#play). Underneath it is a player deck, so attacks, reactions, Spells, the bag and doors are the ones the table has. This adds what a
   game needs round it: the title, making a crawler (with the figure turning in front of you), a camera that follows, walking with WASD / the arrow keys or a click,
   E to use what's beside you, people to talk to, and the loot / death screens. It decides nothing: walking sends the deck's own move request one square at a time, so a
   Mob that spots you stops you exactly where the rules say; exits, chests and people are requests to the hidden game master (1600). */
const GP = { view: 'title', ready: false, path: [], use: '', at: 0, wait: 0, keys: new Set(), things: new Map(), talk: null, seen: {}, make: null, cam: null, area: '' };
const GAME_KEYS = { w: [0, 1], arrowup: [0, 1], s: [0, -1], arrowdown: [0, -1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] };
const GAME_BUILDS = { melee: ['⚔️', 'Fighter', 'Gets up close with a weapon in hand. The easiest start.'], brawler: ['👊', 'Brawler', 'Fists first. Hits hard with nothing at all.'], ranged: ['🏹', 'Ranged', 'Keeps away and shoots.'], caster: ['🔮', 'Spellcaster', 'Spells and Mana. Strong, but fragile.'] };
const gameLive = () => GAME === 'play' && GP.view === 'play' && !!state.game && !!dkMe();
const gameFree = () => gameLive() && state.game.status === 'play' && !state.combat.active && !GP.talk && dkCanLead();
const gameNear = (t, ft = 10) => { const me = dkMe(); return !!me && distFt(me, { x: t.x, y: t.y, size: 1 }) <= ft; };
if (GAME === 'play') {
  window.confirm = () => true; // no browser pop-ups asking "are you sure": a game doesn't stop for that
  document.body.classList.add('game'); document.title = 'Dungeon Diver Extreme';
  { const f = document.createElement('iframe'); f.id = 'gameMaster'; f.title = 'Game master'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); f.src = location.pathname + location.search + '#engine-' + GAME_ID; document.body.appendChild(f); }
  { const d = document.createElement('div'); d.id = 'gameUI'; d.innerHTML = '<div id="gameTags"></div><div id="gameTop"></div><div id="gamePrompt"></div><div id="gameWon"></div><div id="gamePage"></div>'; document.body.appendChild(d); }
  handleMsg = (orig => function (m) {
    const was = state.game && state.game.area + '|' + state.game.lap + '|' + state.game.run, r = orig.apply(this, arguments); if (!m || m.t !== 'state') return r; GP.ready = true; GP.wait = 0;
    if (GP.view === 'wait' && state.game) { const mine = state.tokens.find(t => t.kind === 'crawler' && ((state.claims || {})[t.id] || {}).dev === DEV); if (mine) { try { sessionStorage.setItem(DECK_KEY, mine.id); } catch (e) {} if (state.game.status !== 'loading') { GP.view = 'play'; GP.cam = null; renderBoard(); renderDeck(); } } }
    if (state.game && was !== state.game.area + '|' + state.game.lap + '|' + state.game.run) { GP.cam = null; GP.path = []; GP.talk = null; }
    if (!gameFree()) GP.path = []; if (state.combat.active && !GP.fight && deckTab !== 'combat') { deckTab = 'combat'; renderDeck(); } GP.fight = state.combat.active; gameUI(); return r;
  })(handleMsg);
  setTimeout(() => sayHello(), 1200); setInterval(() => { if (GP.ready) return; sayHello(); GP.tries = num(GP.tries) + 1; if (GP.tries % 10 === 0) { try { $('#gameMaster').contentWindow.location.reload(); } catch (e) {} } }, 1500); // v.0565: no answer for 15 s: the hidden game master is started again
  trapAlertShow = function (o) { v25Note(`⚠️ ${o.trap.spotBy ? `${o.trap.spotBy} spots` : 'You spot'} a trap: ${o.name}.`); }; // v.0569: the table's full-screen card (everyone pauses, press Continue) swallowed every click here
  v25Fit = function () { V25.fitted = true; GP.cam = null; };
  v25PlayFrame = (orig => function (now) { orig.apply(this, arguments); try { gameFrame(now); } catch (e) { console.warn('game frame', e); } })(v25PlayFrame);
  v25PickAt = (orig => function () { // v.0570: a click on a table's top means the table, not the floor you'd see behind it
    const p = orig.apply(this, arguments), M = propMap(); if (!M || p.id || p.door || !V25P.ray) return p; const o = V25P.ray.ray.origin, d = V25P.ray.ray.direction; if (d.y > -1e-4) return p;
    for (const h of [0.72, 0.7, 0.6, 0.46, 0.45, 0.44, 0.43, 0.42, 0.31, 0.3]) { const k = (h - o.y) / d.y, x = o.x + d.x * k, y = o.z + d.z * k; if (M.get(CK(Math.floor(x), Math.floor(y))) === h) return { ...p, pt: { x, y } }; } return p;
  })(v25PickAt);
  v25DeckClick = (orig => function (e, p) {
    if (!gameLive()) return; const me = dkMe();
    if (gameFree()) { // walking about: no picking up first, a click is where to go
      if (p.id && p.id !== me.id) return orig.apply(this, arguments);
      const t = p.thing || (p.pt && (state.game.things || []).find(q => Math.hypot(q.x + .5 - p.pt.x, q.y + .5 - p.pt.y) < 0.8)); if (t) return gameGoUse(t);
      const to = v25Dest(me, p.pt); GP.use = ''; if (to) gameWalkTo(to.x, to.y); return;
    }
    if (gameMyTurn()) { const m = p.id && p.id !== me.id && tok(p.id); if (m && m.kind === 'mob' && gameHit(m)) return; if (!p.id && p.pt) V25P.lift = me.id; }
    return orig.apply(this, arguments);
  })(v25DeckClick);
  document.addEventListener('keydown', e => {
    const f = e.target; if (f && (f.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName)) || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase();
    if (GP.talk && k === 'escape') { GP.talk = null; gameUI(); return; }
    if (!gameLive()) return; if (GAME_KEYS[k]) { e.preventDefault(); GP.keys.add(k); GP.path = []; GP.use = ''; return; }
    if (k === 'e' && !e.repeat) { const n = gameNext(); if (n) { e.preventDefault(); n.go(); } }
  });
  document.addEventListener('keyup', e => GP.keys.delete(e.key.toLowerCase())); window.addEventListener('blur', () => GP.keys.clear());
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-game]'); if (b && !b.disabled) gameAct(b.dataset.game, b.dataset.v, b); });
  document.addEventListener('input', e => { if (e.target.id === 'gameName' && GP.make) GP.make.name = e.target.value; });
}
const gameMyTurn = () => { const c = state.combat, me = dkMe(); return !!me && c.active && c.step === 3 && !c.setup && dkCanLead(); };
function gameHit(m) { // your turn: clicking a Mob uses your best attack that reaches it (the Attack icons still choose anything else)
  if (deckTab !== 'combat') { deckTab = 'combat'; renderDeck(); } const L = [...document.querySelectorAll('#deckApp [data-ab]')].filter(b => b.dataset.atk != null && aimButtons(b.dataset.ab).some(x => x.dataset.tgt === m.id && aimUsable(x))), K = crawlerAttacks(dkMe()), good = b => { const a = K[num(b.dataset.atk)]; return a ? aiAvg(a.dmg) * (num(a.hit) + 8) * (a.untrained ? 0.5 : 1) - (/unarmed/i.test(a.name) ? 1 : 0) : 0; };
  L.sort((a, b) => good(b) - good(a)); if (!L.length) { v25Note(`${m.name} is out of reach. Move closer first.`); return false; } if (aim) aimStop(true); aimStart(L[0]); return aimFire(m.id);
}
function gameWalkTo(x, y) { const me = dkMe(), p = findPath(me, { x: me.x, y: me.y }, { x, y }); if (!p || !p.path || p.path.length < 2) { GP.path = []; return x === me.x && y === me.y ? 0 : v25Note('No way there from here. A closed door, perhaps?'); } GP.path = p.path.slice(1); }
function gameGoUse(t) { // walk up to something, then use it
  if (gameNear(t)) return gameUse(t); const me = dkMe(); let best = null;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const p = findPath(me, { x: me.x, y: me.y }, { x: t.x + i, y: t.y + j }); if (p && p.path && (!best || p.path.length < best.length)) best = p.path; }
  if (!best) return v25Note('No way there from here.'); GP.path = best.slice(1); GP.use = t.id;
}
function gameUse(t) { GP.path = []; GP.use = ''; if (t.k === 'npc') { GP.talk = { id: t.id, npc: t.npc, name: t.name }; gameUI(); } else dkSend('gameUse', { id: t.id }); }
function gameNext() { // what E does right now: the nearest thing in reach, else a closed door
  if (!gameFree()) return null; const me = dkMe(), t = (state.game.things || []).filter(q => !q.open && gameNear(q)).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
  if (t) return { label: t.k === 'npc' ? 'Talk to ' + t.name : t.k === 'chest' ? 'Open the chest' : t.label || 'Go on', go: () => gameUse(t) };
  let w = null, d = 1.3; for (const q of state.walls || []) if (q[4] === 'door') { const k = Math.hypot((num(q[0]) + num(q[2])) / 2 - me.x - .5, (num(q[1]) + num(q[3])) / 2 - me.y - .5); if (k < d) { d = k; w = q; } }
  return w ? { label: 'Open the door', go: () => dkSend('deckDoor', { door: w.slice(0, 4), how: 'open' }) } : null;
}
function gameStep(now) { // one square at a time, the next one as soon as the last is answered
  if (!gameFree()) { GP.path = []; return; } if (now - GP.at < 150 || (GP.wait && now - GP.wait < 900)) return; const me = dkMe(); let to = null;
  if (GP.keys.size && V25.cam) { let r = 0, f = 0; GP.keys.forEach(k => { const q = GAME_KEYS[k]; if (q) { r += q[0]; f += q[1]; } }); if (!r && !f) return;
    const T = V25.ctl.target, c = V25.cam.position, l = Math.hypot(T.x - c.x, T.z - c.z) || 1, fx = (T.x - c.x) / l, fz = (T.z - c.z) / l, a = Math.atan2(fz * f + fx * r, fx * f - fz * r), dirs = [0, 1, -1].map(q => { const b = Math.round(a / (Math.PI / 4)) + q; return [Math.round(Math.cos(b * Math.PI / 4)), Math.round(Math.sin(b * Math.PI / 4))]; });
    for (const [x, y] of dirs) { const p = findPath(me, { x: me.x, y: me.y }, { x: me.x + x, y: me.y + y }); if (p && p.path && p.path.length === 2) { to = { x: me.x + x, y: me.y + y }; break; } } // slides along a wall instead of stopping dead
  } else if (GP.path.length) { to = GP.path.shift(); if (Math.max(Math.abs(to.x - me.x), Math.abs(to.y - me.y)) > 1) { GP.path = []; return; } }
  if (!to) { if (GP.use && !GP.path.length) { const t = (state.game.things || []).find(q => q.id === GP.use); GP.use = ''; if (t && gameNear(t)) gameUse(t); } return; }
  GP.at = now; GP.wait = now; dkPendSet({ id: me.id, start: { x: me.x, y: me.y } }); me.x = to.x; me.y = to.y; dkSend('deckMove', { x: to.x, y: to.y });
}
function gameFrame(now) { // every 3D frame: the camera stays with your crawler, whatever way you've turned it
  if (!gameLive()) return; const me = dkMe(), o = V25.toks.get(me.id); if (!o) return; const p = o.g.position, C = V25.cam.position, T = V25.ctl.target;
  if (!GP.cam || GP.cam.map !== state.map.cols + 'x' + state.map.rows + state.game.area + state.game.lap) { GP.cam = { map: state.map.cols + 'x' + state.map.rows + state.game.area + state.game.lap, x: num(me.x) + .5, z: num(me.y) + .5 }; for (const [id, q] of V25.toks) { const w = tok(id); q.way = null; if (w) { q.at = w.x + ',' + w.y; q.g.position.x = num(w.x) + num(w.size, 1) / 2; q.g.position.z = num(w.y) + num(w.size, 1) / 2; } } GP.off = null; T.set(p.x, 0.6, p.z); C.set(p.x, 9.4, p.z + 6); V25.ctl.minDistance = 3; V25.ctl.maxDistance = 22; V25.ctl.enablePan = false; V25.ctl.update(); V25.dirty = true; }
  let ox = 0, oz = 0; if (state.combat.active && !state.combat.quiet) { const m = state.tokens.filter(t => t.kind === 'mob' && !shownDead(t)).sort((a, b) => distFt(me, a) - distFt(me, b))[0]; if (m) { ox = (m.x - me.x) / 2; oz = (m.y - me.y) / 2; const l = Math.hypot(ox, oz); if (l > 2.5) { ox *= 2.5 / l; oz *= 2.5 / l; } } } // in a fight it leans toward the nearest Mob, so both are on screen
  const O = GP.off || (GP.off = { x: 0, z: 0 }); O.x += (ox - O.x) * 0.06; O.z += (oz - O.z) * 0.06; if (Math.hypot(ox - O.x, oz - O.z) < 0.01) { O.x = ox; O.z = oz; }
  const dx = p.x + O.x - GP.cam.x, dz = p.z + O.z - GP.cam.z; if (dx || dz) { T.x += dx; T.z += dz; C.x += dx; C.z += dz; GP.cam.x += dx; GP.cam.z += dz; V25.dirty = true; }
  const mine = gameMyTurn(); if (mine && num(me.actions) > 0 && !GP.lifted && !V25P.lift) { GP.lifted = true; V25P.lift = me.id; V25.dirty = true; } if (!mine) GP.lifted = false; // your turn: where you can go is lit up without picking yourself up
  gameStep(now); gameThings(now);
}
function gameArch(t) { // an exit: two posts and a beam round a glow, blue for a saferoom, red for the Boss, gold otherwise
  const T = V25.T, g = new T.Group(), col = /safe/i.test(t.name) ? '#4fb8ff' : /gate/i.test(t.name) ? '#ff5038' : /stairs/i.test(t.name) ? '#b48cff' : '#ffc25a', st = new T.MeshBasicMaterial({ color: '#8d8a86', map: v25Tex('assets/tiles/stone/wall3d_stone.webp') });
  for (const x of [-0.44, 0.44]) { const m = new T.Mesh(new T.BoxGeometry(0.2, 1.3, 0.28), st); m.position.set(x, 0.65, 0); g.add(m); } const b = new T.Mesh(new T.BoxGeometry(1.16, 0.22, 0.32), st); b.position.y = 1.38; g.add(b);
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const q = c.getContext('2d'), gr = q.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, col + '22'); gr.addColorStop(0.6, col + 'aa'); gr.addColorStop(1, col); q.fillStyle = gr; q.fillRect(0, 0, 64, 128);
  const f = new T.Mesh(new T.PlaneGeometry(0.72, 1.28), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, side: T.DoubleSide, depthWrite: false })); f.position.y = 0.64; g.add(f); const fl = v25Blob(1.9, 1.9, 0.006); g.add(fl); return { g, glow: f };
}
function gameThings(now) { // people and exits on the 3D board, and the name over each
  const T = V25.T, list = state.game.things || [], ids = new Set(list.map(t => t.id)), me = dkMe(), run = state.game.run + '|' + state.game.area + '|' + state.game.lap;
  for (const [id, o] of GP.things) if (!ids.has(id) || o.run !== run) { if (o.g) V25.scene.remove(o.g); o.tag.remove(); GP.things.delete(id); V25.dirty = true; }
  const box = V25.r.domElement.getBoundingClientRect(), v = GP.v3 || (GP.v3 = new T.Vector3());
  for (const t of list) {
    let o = GP.things.get(t.id); if (!o) { const tag = document.createElement('button'); tag.className = 'gameTag ' + t.k; tag.dataset.game = 'thing'; tag.dataset.v = t.id; tag.textContent = t.name; $('#gameTags').appendChild(tag); o = { tag, run }; GP.things.set(t.id, o); }
    if (!o.g && t.k === 'exit') { const a = gameArch(t); o.g = a.g; o.glow = a.glow; o.g.position.set(t.x + .5, 0, t.y + .5); V25.scene.add(o.g); V25.dirty = true; }
    if (!o.g && t.k === 'npc' && V25.bodySpec) { const n = dollName(t.figure); if (n && dollLoad(n)) { const b = v25BodyMake(n, 1), g = new T.Group(); g.add(b.m); g.add(v25Blob(0.9, 0.9, 0.006)); g.position.set(t.x + .5, 0, t.y + .5); V25.scene.add(g); Object.assign(o, { g, body: b, sp: b.m, face: Math.PI / 2 }); b.m.position.y = 0; V25.dirty = true; } }
    if (o.body) { const d = Math.hypot(me.x - t.x, me.y - t.y); if (d < 5) o.face = Math.atan2(me.y - t.y, me.x - t.x); v25TokLight(o, o.g.position); v25BodyPose(o, o.g.position, 0.016); V25.dirty = true; }
    if (o.glow) { o.g.rotation.y = 0; o.glow.material.opacity = 0.7 + 0.2 * Math.sin(now / 500); }
    const h = t.k === 'npc' ? 1.75 : t.k === 'chest' ? 0.95 : 1.75; v.set(t.x + .5, h, t.y + .5).project(V25.cam); const on = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && !t.open && Math.hypot(me.x - t.x, me.y - t.y) < 13;
    o.tag.style.display = on ? '' : 'none'; if (on) o.tag.style.transform = `translate(-50%,-100%) translate(${Math.round(box.left + (v.x + 1) / 2 * box.width)}px,${Math.round(box.top + (1 - v.y) / 2 * box.height)}px)`;
  }
}
/* ----- the pages: title, crawler maker, talking, death ----- */
const GAME_TALK = {
  guide: g => ({ say: g.rested === g.area + '|' + g.lap ? 'Fed, bandaged and still breathing. That is better than most who come through that door.' : 'Easy. Nothing in here can touch you. Sit down, eat something, and I will tell you how this place works.', tips: ['Mobs that have not seen you are not in the fight yet. Close doors behind you.', 'The boxes you win only open in a saferoom. Check your Inventory.', 'In a fight: spend Actions on attacks and moving. Keep one back to Evade.', 'Tables, chairs, crates and barrels can be climbed (5 ft). Attacking from up there gives you Advantage.', 'Armor: cloth gives Mana, leather gives Critical Hits, mail gives Health, plate stops damage. The heavy stuff makes you easier to hit.'], opts: [g.rested === g.area + '|' + g.lap ? null : ['rest', '⛺ Rest (full Health and Mana)']] }),
  shop: () => ({ say: 'No refunds, no credit, and no questions about where I got it.', opts: [['shop', '🛒 See what is for sale']] }),
  quest: g => { const q = g.quest; return !q ? { say: 'Those raccoons with the spears took my cart. I want it settled. Bring me the good news and there is a box in it for you.', opts: [['quest', '📜 Take the job']] } : q.paid ? { say: 'I owe you one, and I do not owe many. Watch yourself on the stairs.', opts: [] } : q.done ? { say: 'All of them? Ha! Here, you earned this.', opts: [['claim', '🎁 Collect the reward']] } : { say: `Not done yet. ${q.have} of ${q.need} so far.`, opts: [] }; } };
const gameMakeNew = () => { const sex = Math.random() < 0.5 ? 'male' : 'female'; return { name: '', focus: 'melee', start: {}, figure: dollNew(sex) }; };
const gameStart = M => { const L = GAME_STARTS[M.focus][1](), v = M.start[M.focus]; return L.includes(v) ? v : L[0]; }; // each build remembers its own pick
function gameModel(M) { // v.0566: the crawler being made, made for real (it's only looked at here), so the figure wears their actual starting gear
  const k = M.focus + '|' + gameStart(M) + '|' + gamePerk('armor'); if (GP.modelK !== k) { GP.modelK = k; GP.model = gameCrawler({ focus: M.focus, start: gameStart(M), figure: M.figure }); } GP.model.figure = { ...M.figure, wear: [] }; return GP.model;
}
const gameKitText = M => { const t = gameModel(M), w = equippedIds(t).map(id => itemOf(t, id)).filter(Boolean).map(i => i.name); return [...(M.focus === 'caster' || M.focus === 'brawler' ? [gameStart(M)] : []), ...w].join(' · '); };
function gameMakeHTML() {
  const M = GP.make, f = M.figure, step = (k, lab, L) => `<div class="gmRow"><span>${lab}</span><button data-game="fig" data-v="${k}|-1" aria-label="Previous ${lab}">‹</button><b>${esc(L[num(f[k])] || '')}</b><button data-game="fig" data-v="${k}|1" aria-label="Next ${lab}">›</button></div>`, names = L => L.map(q => q[1]), dye = L => /^(tshirt|hoodie|sweats)$/.test(L);
  return `<div class="gmMake"><div class="gmLook"><canvas id="gameDoll"></canvas><button data-game="dice">🎲 Surprise me</button></div><div class="gmForm"><h2>Your crawler</h2>
    <label for="gameName">Name</label><input id="gameName" maxlength="24" placeholder="Leave empty for a random one" value="${esc(M.name)}">
    <div class="gmBuilds">${Object.entries(GAME_BUILDS).map(([k, [i, n, d]]) => `<button data-game="focus" data-v="${k}" class="${M.focus === k ? 'on' : ''}"><i>${i}</i><b>${n}</b><span>${d}</span></button>`).join('')}</div>
    <div class="gmKit"><div class="gmRow"><span>${GAME_STARTS[M.focus][0]}</span><button data-game="kit" data-v="-1" aria-label="Previous ${GAME_STARTS[M.focus][0]}">‹</button><b>${esc(gameStart(M))}</b><button data-game="kit" data-v="1" aria-label="Next ${GAME_STARTS[M.focus][0]}">›</button></div><p>Starts with: ${esc(gameKitText(M))}</p></div>
    <div class="gmSex"><button data-game="sex" data-v="male" class="${f.sex === 'male' ? 'on' : ''}">Man</button><button data-game="sex" data-v="female" class="${f.sex === 'female' ? 'on' : ''}">Woman</button></div>
    <div class="gmRows">${step('head', 'Face', ['1', '2', '3', '4', '5', '6'])}${step('skin', 'Skin', DOLL_TONES.map(q => q[0]))}${step('hair', 'Hair', names(DOLL_HAIR))}${step('hc', 'Hair color', DOLL_HC.map(q => q[0]))}${f.sex === 'male' ? step('beard', 'Beard', names(DOLL_BEARD)) : ''}
      ${step('top', 'Top', names(DOLL_TOP))}${dye(DOLL_TOP[num(f.top)][0]) ? step('tc', 'Top color', DOLL_DYE.map(q => q[0])) : ''}${step('bottom', 'Legs', names(DOLL_BOTTOM))}${dye(DOLL_BOTTOM[num(f.bottom)][0]) ? step('bc', 'Legs color', DOLL_DYE.map(q => q[0])) : ''}${step('shoes', 'Shoes', names(DOLL_SHOES))}</div>
    <div class="gmGo"><button data-game="title">Back</button><button class="big" data-game="start">Enter the dungeon</button></div></div></div>`;
}
function gamePerksHTML() { // between runs: Fame and what it buys
  const m = gameMeta(); if (!m.runs) return ''; return `<div class="gmPerks"><p><b>⭐ ${m.fame} Fame</b> · ${m.runs} run${m.runs > 1 ? 's' : ''} · deepest: area ${m.best}<br>Every upgrade you buy raises the price of the rest. The strongest cost double and count as two.</p><div>${Object.entries(GAME_PERKS).map(([k, [i, n, d, max]]) => { const c = gamePerkCost(k), l = gamePerk(k); return `<button data-game="perk" data-v="${k}" ${c && m.fame >= c && GP.ready ? '' : 'disabled'}><i>${i}</i><b>${n} ${l}/${max}</b><span>${d}</span><em>${c ? '⭐ ' + c : 'Maxed'}</em></button>`; }).join('')}</div>${gamePerksOwned() ? `<button class="sm" data-game="reset" ${GP.ready ? '' : 'disabled'}>↺ Reset upgrades (⭐ ${gamePerkSpent()} back)</button>` : ''}</div>`;
}
function gameUI() { // everything flat on top of the board; only what changed is touched (patchHTML)
  if (GAME !== 'play') return; const g = state.game, page = $('#gamePage'), live = gameLive(); let h = '', saved = false; try { saved = !!localStorage.getItem('checkpoint'); } catch (e) {}
  document.body.classList.toggle('gameOn', live && g.status === 'play');
  if (GP.view === 'title') h = `<div class="gmTitle"><h1>Dungeon Diver Extreme</h1><p>One floor. One way down. Everything in between wants you dead, and somebody is watching.</p><button class="big" data-game="make" ${GP.ready ? '' : 'disabled'}>${GP.ready ? 'New run' : 'Waking the dungeon…'}</button>${saved ? `<button data-game="continue" ${GP.ready ? '' : 'disabled'}>Continue run</button>` : ''}${gamePerksHTML()}<small class="gmVer">${APP_VERSION}</small></div>`;
  else if (GP.view === 'make') h = gameMakeHTML();
  else if (GP.view === 'wait' || (g && g.status === 'loading')) h = `<div class="gmTitle gmWait"><h1>${esc(g && g.name || 'Going down…')}</h1><p>${esc(g && g.sub || '')}</p></div>`;
  else if (g && g.status === 'dead') h = `<div class="gmTitle"><h1 class="dead">You died</h1><p>${num(g.kills)} Mob${num(g.kills) === 1 ? '' : 's'} went first. You made it to ${esc(g.name)}. This run is over, but people were watching.</p><p class="gmFame">⭐ +${num(g.fame)} Fame</p><button class="big" data-game="title">Spend it</button></div>`;
  else if (GP.talk && GAME_TALK[GP.talk.npc]) { const T = GAME_TALK[GP.talk.npc](g); h = `<div class="gmTalk"><h2>${esc(GP.talk.name)}</h2><p>${esc(T.say)}</p>${T.tips ? `<ul>${T.tips.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}<div class="gmGo">${T.opts.filter(Boolean).map(([k, l]) => `<button class="big" data-game="talk" data-v="${k}">${l}</button>`).join('')}<button data-game="bye">Goodbye</button></div></div>`; }
  if (GP.pageH !== h) { GP.pageH = h; patchHTML(page, h); page.className = !h ? '' : GP.talk && live && g.status === 'play' ? 'talk' : 'full'; if (GP.view === 'make') gameDoll(); }
  const q = g && g.quest, boss = g && g.boss && tok(g.boss), top = !live || (h && !GP.talk) ? '' : `<b>${esc(g.name)}</b><span>${esc(g.goal)}</span>${q && !q.paid ? `<span class="q">📜 ${esc(q.name)}: ${q.done ? 'done, go and collect' : `${q.have} / ${q.need} ${esc(q.mob)}s`}</span>` : ''}${state.combat.active && !state.combat.quiet ? `<em>${gameMyTurn() ? 'Your turn' : 'Fight'}</em>` : ''}${live && propUnder(dkMe()) ? '<span class="q">⬆️ High ground</span>' : ''}`;
  if (GP.topH !== top) { GP.topH = top; patchHTML($('#gameTop'), top); $('#gameTop').hidden = !top; }
  const n = live && !h ? gameNext() : null, pr = n ? `<button data-game="next"><kbd>E</kbd> ${esc(n.label)}</button>` : ''; if (GP.prH !== pr) { GP.prH = pr; patchHTML($('#gamePrompt'), pr); }
  const w = live && g.won; if (w && GP.seen.won !== w.id) { const first = GP.seen.won === undefined && Date.now() - w.at > 8000; GP.seen.won = w.id; if (!first) { const el = $('#gameWon'); el.innerHTML = w.chest ? '<b>Chest opened</b><span>🎁 A loot box. Open it in a saferoom.</span>' : `<b>Fight won</b><span>🪙 ${w.gold} gold · 🧩 ${w.junk} junk${w.boxes ? ` · 🎁 ${w.boxes} loot box${w.boxes > 1 ? 'es' : ''}` : ''}</span>`; el.classList.add('on'); clearTimeout(gameUI.h); gameUI.h = setTimeout(() => el.classList.remove('on'), 4200); } }
}
function gameAct(k, v) {
  const M = GP.make, req = (kind, x) => sendToGM({ t: 'req', kind, crawlerId: deckClaim(), dev: DEV, ...x });
  if (k === 'title') { GP.view = 'title'; } else if (k === 'make') { GP.view = 'make'; GP.make = GP.make || gameMakeNew(); }
  else if (k === 'start') { GP.view = 'wait'; req('gameNew', { crew: [{ name: M.name, focus: M.focus, start: gameStart(M), figure: M.figure }] }); }
  else if (k === 'continue') { GP.view = 'wait'; req('gameLoad'); } else if (k === 'perk') req('gamePerk', { k: v }); else if (k === 'reset') req('gameReset');
  else if (k === 'focus') M.focus = v; else if (k === 'sex') M.figure = { ...M.figure, sex: v, beard: v === 'female' ? 0 : M.figure.beard, head: Math.min(num(M.figure.head), v === 'female' ? 4 : 5) };
  else if (k === 'kit') { const L = GAME_STARTS[M.focus][1](); M.start = { ...M.start, [M.focus]: L[(L.indexOf(gameStart(M)) + num(v) + L.length) % L.length] }; }
  else if (k === 'fig') { const [q, d] = v.split('|'), n = q === 'head' && M.figure.sex === 'female' ? 5 : DOLL_KEYS.find(x => x[0] === q)[1]; M.figure = { ...M.figure, [q]: (num(M.figure[q]) + num(d) + n) % n }; }
  else if (k === 'dice') { const r = n => Math.floor(Math.random() * n), sex = M.figure.sex, m = sex === 'male'; M.figure = { sex, head: r(m ? 6 : 5), skin: r(DOLL_TONES.length), hair: m ? r(5) : 1 + r(4), beard: m && r(2) ? 1 + r(6) : 0, hc: r(10) ? r(8) : 8 + r(4), top: 1 + r(5), tc: r(DOLL_DYE.length), bottom: 1 + r(4), bc: r(DOLL_DYE.length), shoes: 1 + r(DOLL_SHOES.length - 1) }; }
  else if (k === 'next') { const n = gameNext(); if (n) n.go(); } else if (k === 'thing') { const t = state.game && (state.game.things || []).find(q => q.id === v); if (t && gameFree()) gameGoUse(t); }
  else if (k === 'bye') GP.talk = null; else if (k === 'talk') { if (v === 'shop') { GP.talk = null; deckTab = 'shop'; renderDeck(); } else dkSend('gameTalk', { how: v }); }
  gameUI(); if (GP.view === 'make') gameDoll();
}
async function gameDoll() { // the crawler turning in front of you while you make them: the same body the board uses, on a small stage of its own
  try { await v25Load(); } catch (e) { return; } const T = V25.T, cv = $('#gameDoll'); if (!cv) return; let D = GP.doll;
  if (!D || D.cv !== cv) { if (D) { D.r.setAnimationLoop(null); D.r.dispose(); }
    const r = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); r.outputColorSpace = T.SRGBColorSpace; const sc = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 0.1, 50); D = GP.doll = { cv, r, sc, cam, name: '', o: null };
    r.setAnimationLoop(now => { if (GP.view !== 'make' || !cv.isConnected) { r.setAnimationLoop(null); r.dispose(); if (GP.doll === D) GP.doll = null; return; }
      const w = cv.clientWidth, hh = cv.clientHeight, pr = Math.min(2, devicePixelRatio || 1); if (w && (D.w !== w || D.h !== hh || cv.width !== D.cw || cv.height !== D.ch)) { // v.0565 (GM: buttons zoomed into a foot): redrawing the page puts the canvas back to its default size, so its real size is checked too
        D.w = w; D.h = hh; r.setPixelRatio(pr); r.setSize(w, hh, false); D.cw = cv.width; D.ch = cv.height; cam.aspect = w / hh; cam.updateProjectionMatrix(); }
      const n = V25.bodySpec && GP.make && dollName(dollOf(gameModel(GP.make))); if (n && n !== D.name && dollLoad(n)) { if (D.o) sc.remove(D.o.m); D.name = n; D.o = v25BodyMake(n, 1); D.o.m.position.y = 0; sc.add(D.o.m); }
      if (D.o) { const o = { body: D.o, face: Math.PI / 2, bodyName: D.name }; v25BodyPose(o, { x: 0, y: 0, z: 0 }, 0.016); D.o.m.rotation.y = Math.sin(now / 1600) * 0.7; D.o.m.position.set(0, 0, 0); const H = V25_FIG_H; cam.position.set(0, H * 0.62, H * 2.6); cam.lookAt(0, H * 0.5, 0); r.render(sc, cam); } }); }
}
if (GAME === 'play') setTimeout(gameUI, 0);

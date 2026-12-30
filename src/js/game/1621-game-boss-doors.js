/* ---------- v.0623 (GM: "add obvious boss doors"; "seperate the mini bosses into there own boss room dead end that you dont need to do in most cases"; "we can make unique boss door art as well"; "make them not have adds") ---------- 💀 boss rooms and their doors
   The generator digs one more room, a dead end behind a doorway two squares wide (genDen, 1564: o.den). Only the mini boss is in it. Its double doors wear that boss's own picture and glow red; the real Boss's glow gold (on the way out of the last saferoom).
   Doors like these don't open like the others: using one asks first (GP.win 'lair').
   v.0626 (GM: "the doors should be 1 way … you can always move into the room but the doors stay closed so you cant leave once the boss / mobs are dead the doors will open letting you exit"): each crawler goes in on their own, whenever they like, also while the fight in there is on (it takes a move, or the attack). Nobody gets out until everything inside is dead. He hasn't seen you when you come in, so a Rogue can still sneak and a Ranger gets the first shot.
   A nest (GAME_NESTS) is the same without a boss: the sewer's teaches what the doors mean (GM: "even though its not technically a boss").
   The door is a thing of the area: { k: 'lair', name, boss: his token, door: [x0, y0, x1, y1], in: squares just inside, room: [x, y, w, h], wall, open, must }. Which picture a door wears is in doorInfo (art), since the thing itself is only sent once somebody has seen it. */
const GAME_BOSS_ART = { 'Captain Splatter': 'captain-splatter', 'Old Snapper': 'old-snapper', 'Count Coati': 'count-coati', 'Hide-Hitter Crib Daddy': 'crib-daddy' }; // tools/cut_boss_doors.py; a boss without a picture gets the plain doors, still glowing
const GAME_NESTS = { 'Gator Nest': { mobs: ['Gobblin’ Gators', 'Gobblin’ Gators'], more: 'Gobblin’ Gators', say: 'Two Gators at once. They bite hard, but they’re slow', got: 'A chest, Bronze or better.' } };
const gInLair = (x, t) => !!x && !!x.room && t.x >= x.room[0] && t.x < x.room[0] + x.room[2] && t.y >= x.room[1] && t.y < x.room[1] + x.room[3];
const gLairOf = w => (state.game && state.game.things || []).find(t => t.k === 'lair' && w && doorKey(t.door) === doorKey(w));
/* ----- the hidden game master ----- */
function gameLairMake(A, L) { // called while an area is filled (gamePeople, 1600): the boss, and his doors
  const D = L.den, r = D && L.rooms.find(q => q.den), g = state.game; if (!r) return null;
  const clear = new Set([...D.front, ...D.way, ...D.in].map(c => c.join())); state.objects = state.objects.filter(o => o.flat || !objCells(o).some(c => clear.has(c.join())));
  const [dx, dy] = { n: [0, -1], w: [-1, 0], e: [1, 0] }[D.wall], at = [r.x + (r.w - 1) / 2 + dx * r.w * .22, r.y + (r.h - 1) / 2 + dy * r.h * .22], N = GAME_NESTS[A.nest], name = A.mini || A.nest, list = N ? [...N.mobs, ...gameCrew().slice(1).map(() => N.more)] : [A.mini], b = list.map(n => gameMob(n, ...at, 'lair'))[0]; if (!b) return null;
  if (N) { const k = r.h * r.w && [dx > 0 ? r.x + r.w - 1 : dx < 0 ? r.x : r.x + (r.w >> 1), dy ? r.y : r.y + (r.h >> 1)], t = OBJECT_TEMPLATES.find(q => q.name === 'Treasure Chest'); state.objects = state.objects.filter(o => o.flat || !objCells(o).some(c => c[0] === k[0] && c[1] === k[1])); const o = placeObject(t, k[0], k[1]); o.turn = { n: 0, w: 1, e: 3 }[D.wall]; /* its back to the wall. v.0635 (GM: "the chests are facing the wrong way so they are opening into the room"): east and west were swapped */ const c = { id: uid(), k: 'chest', x: k[0], y: k[1], name: 'Treasure Chest', obj: o.id, deep: 1 }; g.things.push(c); } // the nest's chest, against the far wall
  const w = state.walls.find(q => doorKey(q) === doorKey(D.door)); if (w) Object.assign(dInfo(w), { kind: 'iron', art: GAME_BOSS_ART[name] || 'plain', swing: D.wall === 'w' ? 1 : -1 }); // they swing inward
  const [x, y] = D.front[0]; g.things.push({ id: uid(), k: 'lair', name, x, y, room: [r.x, r.y, r.w, r.h], ...(N ? { nest: 1 } : {}), wall: D.wall, boss: b.id, door: D.door, in: D.in, ...(A.must ? { must: 1 } : {}) }); return b;
}
const gameLairDoor = (x, kind) => { const w = state.walls.find(q => doorKey(q) === doorKey(x.door)); if (w) w[4] = kind; };
async function gameLairIn(x, t) { // this one goes in: open, through, shut
  const g = state.game, F = gFight(), f = t.g.f; if (GM.lair || GM.striking || x.open || gInLair(x, t) || distFt(t, { x: x.x, y: x.y, size: 1 }) > 10) return; if (F && (F.turn !== 'crew' || !f || f.done || f.stuckN || !(f.spare || f.atk))) return;
  const at = g.at, wait = ms => GM.fast ? Promise.resolve() : gameWait(ms), here = () => state.game === g && g.at === at; GM.lair = t.id; const door = k => { if (!x.open) gameLairDoor(x, k); };
  try {
    mutate(() => { if (F) { if (f.spare) f.spare = 0; else f.atk = 0; f.step = 0; f.moved = 1; } door('open'); }); await wait(600); if (!here() || t.dead) return;
    mutate(() => { const c = x.in.find(c => !state.tokens.some(o => !o.dead && o.x === c[0] && o.y === c[1])) || (s => [s.x, s.y])(gameSpot(...x.in[0])); t.x = c[0]; t.y = c[1]; delete t.walking; if (!gFight()) t.g.at0 = CK(t.x, t.y); }); await wait(800);
  } finally { if (here()) mutate(() => { door('door'); if (gInLair(x, t)) gSay(`🔒 The doors shut behind ${t.name}.`); if (gFight() && t.g.f) gTurnOver(); }); GM.lair = 0; }
}
function gameLairWon(dead) { // called when a fight is won (gameLoot, 1600)
  for (const x of state.game.things) if (x.k === 'lair' && !x.open && dead.some(m => m.id === x.boss) && !state.tokens.some(m => m.grp === 'lair' && !m.dead)) { x.open = 1; gameLairDoor(x, 'open'); gSay(x.must ? '🗝️ He dropped the key. The way out is open.' : '🔓 The doors swing open.'); }
}
/* ----- the player's screen ----- */
function gameLairHTML() { // who is in there, what you get, and what it costs you
  const t = (state.game.things || []).find(q => q.id === GP.lair); if (!t) return ''; if (t.k === 'exit' && !t.boss2) return gameLeaveHTML(t); const name = t.boss2 || t.name, N = GAME_NESTS[name], M = N || GAME_MOBS[name] || {}, art = GAME_BOSS_ART[name], big = !!M.boss, exit = t.k === 'exit';
  return `<div class="gwBox gwLair ${big ? 'big' : ''}">${art ? `<img src="assets/tiles/doors/bossdoor_${art}.webp" alt="">` : ''}<h2>${esc(name.replace('Hide-Hitter ', ''))}</h2><p class="who">${big ? 'Neighborhood Boss' : N ? 'A tough fight. You can skip this one' : t.must ? 'Mini boss. Holds the key to the way out' : 'Mini boss. You can skip this one'}</p><p>⚠️ ${esc(M.say || '')}.</p><p>🎁 ${big ? 'A Silver box or better, and a Level.' : N ? N.got : 'A loot box, Bronze or better.'}</p><p>🔒 ${exit ? 'No way back to the saferoom.' : `One way in. The doors only open again when ${N ? 'they’re' : 'he’s'} dead.`}</p><div class="gmGo"><button data-game="lair" data-v="no">Leave</button><button class="big pri" data-game="lair" data-v="go">Go in</button></div></div>`;
}
/* v.0636 (GM: "add a safe room comfirmation button asking if they want to enter to avoid accidently clicking it which is easy to do"): every way out of an area asks, since none of them leads back */
function gameLeaveHTML(t) {
  const safe = state.game.kind === 'safe', boxes = safe && dkMe() ? dkMe().inventory.filter(i => i.gbox).length : 0, left = safe ? 0 : (state.game.things || []).filter(q => q.k === 'chest' && !q.open).length, what = /safe|guild/i.test(t.name) ? 'Enter the saferoom?' : safe ? 'Leave the saferoom?' : /stairs/i.test(t.name) ? 'Take the stairs?' : 'Move on?';
  return `<div class="gwBox gwLair leave"><h2>${what}</h2><p>There is no way back${safe ? ' to it' : ' here'}.</p>${boxes ? `<p>🎁 You still have ${boxes === 1 ? 'a box' : boxes + ' boxes'} to open. They only open in a saferoom.</p>` : left ? `<p>🎁 ${left === 1 ? 'A chest you’ve seen is' : `${left} chests you’ve seen are`} still shut.</p>` : ''}<div class="gmGo"><button data-game="lair" data-v="no">Stay</button><button class="big pri" data-game="lair" data-v="go">${esc(t.label || 'Go on')}</button></div></div>`;
}
const gameLairAct = v => { const id = GP.lair; GP.win = ''; GP.lair = ''; if (v === 'go') dkSend('gameUse', { id }); };
const gameLairCol = big => big ? '#ffc23a' : '#ff3a26';
function gameLairMats() { // like the plain doors (v25DoorMats, 1578), with the boss's picture on both sides; one set for each picture
  const T = V25.T, C = GAME_DOOR.art || (GAME_DOOR.art = new Map()); return name => { if (C.has(name)) return C.get(name); const mk = u => v25Bump(u, undefined, 0.6)(v25Vis(new T.MeshStandardMaterial({ map: v25Tex(u), color: '#ffffff', roughness: 0.8 }), { cut: 'obj', cap: 'back', front: true })), edge = mk('assets/tiles/stone/door3d_top.webp'), face = mk(`assets/tiles/doors/bossdoor_${name}.webp`), m = [edge, edge, edge, edge, face, face]; C.set(name, m); return m; };
}
function gameLairUV(geo, i) { // leaf i of a pair wears its half of the picture; from behind the halves swap, so it never reads as a mirror's
  const uv = geo.attributes.uv; for (let k = 16; k < 24; k++) uv.setX(k, uv.getX(k) * .5 + (k < 20 ? i : 1 - i) * .5); uv.needsUpdate = true; }
function gameLairGlow(big) { // the light round the doors: a bright line with a soft halo, and a pool of it on the floor
  const T = V25.T, W = 2.9, H = 1.95, k = 128, c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k); const q = c.getContext('2d'), col = gameLairCol(big), x = (W - 2.04) / 2 * k, w = 2.04 * k, y = (H - 1.5) * k, h = 1.5 * k + 20;
  q.strokeStyle = col; q.shadowColor = col; for (const [b, l] of [[46, 10], [26, 8], [10, 6]]) { q.shadowBlur = b; q.lineWidth = l; q.strokeRect(x - 3, y - 3, w + 6, h); } q.shadowBlur = 0; q.strokeStyle = big ? '#fff3c4' : '#ffc9b8'; q.lineWidth = 2.5; q.strokeRect(x - 3, y - 3, w + 6, h); q.clearRect(x, y, w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const g = new T.Group(), f = new T.Mesh(new T.PlaneGeometry(W, H), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })); f.position.set(0, H / 2, 0.1); g.add(f);
  const fc = document.createElement('canvas'); fc.width = fc.height = 64; /* a half circle, drawn twice as deep so it fills the picture */ const r = fc.getContext('2d'), gr = (r.scale(1, 2), r.createRadialGradient(32, 0, 1, 32, 0, 31)); gr.addColorStop(0, col + 'b0'); gr.addColorStop(1, col + '00'); r.fillStyle = gr; r.fillRect(0, 0, 64, 64);
  const p = new T.Mesh(new T.PlaneGeometry(3, 1.7).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(fc), transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })); p.position.set(0, 0.02, 0.95); g.add(p); return { g, glow: f, pool: p };
}
function gameLairThing(t) { // what 1610 puts on the board for a boss's doors. In the last saferoom they're the way out: no doorway behind them, so the leaves stand here too
  const big = !!(GAME_MOBS[t.boss2 || t.name] || {}).boss, a = gameLairGlow(big); if (t.k !== 'exit') return a; const T = V25.T, m = gameLairMats()(GAME_BOSS_ART[t.boss2] || 'plain');
  for (const i of [0, 1]) { const b = new T.BoxGeometry(0.985, V25_H - 0.01, 0.12); gameLairUV(b, i); b.setAttribute('aFront', new T.BufferAttribute(new Float32Array(b.attributes.position.count * 2), 2)); const o = new T.Mesh(b, m); o.position.set(i - .5, V25_H / 2, 0.02); a.g.add(o); } return a;
}

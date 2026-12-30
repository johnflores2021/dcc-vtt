/* ---------- v.0623 (GM: "add obvious boss doors"; "seperate the mini bosses into there own boss room dead end that you dont need to do in most cases"; "we can make unique boss door art as well"; "make them not have adds") ---------- 💀 boss rooms and their doors
   The generator digs one more room, a dead end behind a doorway two squares wide (genDen, 1564: o.den). Only the mini boss is in it. Its double doors wear that boss's own picture and glow red; the real Boss's glow gold (on the way out of the last saferoom).
   Doors like these don't open like the others: using one asks first (GP.win 'lair'). Fight brings the whole party in and shuts the doors behind them until he's dead (Claude's call, offered to the GM). He hasn't seen you yet when they close, so a Rogue can still sneak and a Ranger gets the first shot.
   The door is a thing of the area: { k: 'lair', name, boss: his token, door: [x0, y0, x1, y1], in: squares just inside, wall, shut, open, must }. Which picture a door wears is in doorInfo (art), since the thing itself is only sent once somebody has seen it. */
const GAME_BOSS_ART = { 'Captain Splatter': 'captain-splatter', 'Old Snapper': 'old-snapper', 'Count Coati': 'count-coati', 'Hide-Hitter Crib Daddy': 'crib-daddy' }; // tools/cut_boss_doors.py; a boss without a picture gets the plain doors, still glowing
const gLairOf = w => (state.game && state.game.things || []).find(t => t.k === 'lair' && w && doorKey(t.door) === doorKey(w));
/* ----- the hidden game master ----- */
function gameLairMake(A, L) { // called while an area is filled (gamePeople, 1600): the boss, and his doors
  const D = L.den, r = D && L.rooms.find(q => q.den), g = state.game; if (!r) return null;
  const clear = new Set([...D.front, ...D.way, ...D.in].map(c => c.join())); state.objects = state.objects.filter(o => o.flat || !objCells(o).some(c => clear.has(c.join())));
  const [dx, dy] = { n: [0, -1], w: [-1, 0], e: [1, 0] }[D.wall], b = gameMob(A.mini, r.x + (r.w - 1) / 2 + dx * r.w * .22, r.y + (r.h - 1) / 2 + dy * r.h * .22, 'lair'); if (!b) return null;
  const w = state.walls.find(q => doorKey(q) === doorKey(D.door)); if (w) Object.assign(dInfo(w), { kind: 'iron', art: GAME_BOSS_ART[A.mini] || 'plain', swing: D.wall === 'w' ? 1 : -1 }); // they swing inward
  const [x, y] = D.front[0]; g.things.push({ id: uid(), k: 'lair', name: A.mini, x, y, wall: D.wall, boss: b.id, door: D.door, in: D.in, ...(A.must ? { must: 1 } : {}) }); return b;
}
const gameLairDoor = (x, kind) => { const w = state.walls.find(q => doorKey(q) === doorKey(x.door)); if (w) w[4] = kind; };
async function gameLairIn(x) { // Fight: open, everybody in, shut
  if (GM.lair || x.open || x.shut) return; const g = state.game, at = g.at, wait = ms => GM.fast ? Promise.resolve() : gameWait(ms), here = () => state.game === g && g.at === at; GM.lair = 1;
  try {
    mutate(() => gameLairDoor(x, 'open')); await wait(600); if (!here()) return;
    mutate(() => { const free = x.in.map(c => [...c]); for (const t of gUp()) { const c = free.shift() || (s => [s.x, s.y])(gameSpot(...x.in[0])); t.x = c[0]; t.y = c[1]; t.g.at0 = CK(t.x, t.y); delete t.walking; } }); await wait(900); if (!here()) return;
    mutate(() => { gameLairDoor(x, 'door'); x.shut = 1; gSay('🔒 The doors slam shut.'); });
  } finally { GM.lair = 0; }
}
function gameLairWon(dead) { // called when a fight is won (gameLoot, 1600)
  for (const x of state.game.things) if (x.k === 'lair' && !x.open && dead.some(m => m.id === x.boss)) { x.open = 1; delete x.shut; gameLairDoor(x, 'open'); gSay(x.must ? '🗝️ He dropped the key. The way out is open.' : '🔓 The doors swing open.'); }
}
/* ----- the player's screen ----- */
function gameLairHTML() { // who is in there, what you get, and what it costs you
  const t = (state.game.things || []).find(q => q.id === GP.lair); if (!t) return ''; const name = t.boss2 || t.name, M = GAME_MOBS[name] || {}, art = GAME_BOSS_ART[name], big = !!M.boss, exit = t.k === 'exit';
  return `<div class="gwBox gwLair ${big ? 'big' : ''}">${art ? `<img src="assets/tiles/doors/bossdoor_${art}.webp" alt="">` : ''}<h2>${esc(name.replace('Hide-Hitter ', ''))}</h2><p class="who">${big ? 'Neighborhood Boss' : t.must ? 'Mini boss. Holds the key to the way out' : 'Mini boss. You can skip this one'}</p><p>⚠️ ${esc(M.say || '')}.</p><p>🎁 ${big ? 'A Silver box or better, and a Level.' : 'A loot box, Bronze or better.'}</p><p>🔒 ${exit ? 'No way back to the saferoom.' : 'The doors lock until he falls.'}</p><div class="gmGo"><button data-game="lair" data-v="no">Leave</button><button class="big pri" data-game="lair" data-v="go">Fight</button></div></div>`;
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

/* ---------- v.0588 (GM: "make the doors full size they are hard to see and is it possible for it to swing open instead of disapearing") ----------
   In the game a door is as high as the walls (the table's stop at 0.92 with stone above) and a little thicker, so it shows from above. It hangs on its hinge: opened, it swings away from whoever opened it (doorInfo.swing,
   decided once by 1436) and stays standing there. A doorway two squares wide or more gets a pair, hinged at the outer ends. A shut door used to be a black slab: its top and far side took the darkness of the room behind it. Now all of it takes the light and fog of the side you can see (aFront). Look only: what a door blocks is still the wall's own kind. A smashed door is gone, as before. */
const GAME_DOOR = { open: 80 * Math.PI / 180, ms: 650, ang: new Map(), leaves: [] }; // not quite 90°: it stays clear of a hallway's wall
function gameDoorLeaves(w, grp, mats) { // called while the walls are built (1578), so also each time a door changes
  const T = V25.T; if (GAME_DOOR.grp !== grp) { GAME_DOOR.grp = grp; GAME_DOOR.leaves = []; }
  let [ax, ay, bx, by] = w.map(num); if (bx < ax || by < ay) [ax, ay, bx, by] = [bx, by, ax, ay]; // the same way round as doorNormal
  const len = Math.hypot(bx - ax, by - ay), shut = w[4] === 'door', side = num((((state.doorInfo || {})[doorKey(w)]) || {}).swing, 1) || 1, n = len > 1.5 ? 2 : 1, L = len / n, base = -Math.atan2(by - ay, bx - ax);
  for (let i = 0; i < n; i++) {
    const art = n > 1 && dInfoPeek(w).art, /* v.0623: a boss's own picture (1621) */ b = new T.Mesh(new T.BoxGeometry(L - 0.03, V25_H - 0.01, 0.16).translate((i ? -1 : 1) * L / 2, V25_H / 2, 0), art && art !== 'plain' ? gameLairMats()(art) : mats(L)), hinge = new T.Group(), key = [state.game.run, state.game.lap, state.game.area, ax, ay, bx, by, i].join('|'), to = shut ? 0 : (i ? 1 : -1) * side * GAME_DOOR.open;
    if (art && art !== 'plain') gameLairUV(b.geometry, i); if (!GAME_DOOR.ang.has(key)) GAME_DOOR.ang.set(key, to); // first seen: already where it belongs, no show
    hinge.position.set(i ? bx : ax, 0, i ? by : ay); hinge.rotation.y = base + GAME_DOOR.ang.get(key); b.castShadow = b.receiveShadow = true; if (shut) b.userData.door = w; hinge.add(b); grp.add(hinge); const at = b.geometry.attributes.position, fr = new T.BufferAttribute(new Float32Array(at.count * 2), 2); b.geometry.setAttribute('aFront', fr);
    const ux = (bx - ax) / len, uy = (by - ay) / len, q = { hinge, key, base, to, fr, shut, big: !!art && art !== 'plain' /* v.0654: it creaks (1637) */, n: [-uy, ux], mid: [ax + ux * (i ? len - L / 2 : L / 2), ay + uy * (i ? len - L / 2 : L / 2)], in: [ux * (i ? -.35 : .35), uy * (i ? -.35 : .35)] }; GAME_DOOR.leaves.push(q); gameDoorLight(q);
  }
}
function gameDoorLight(q) { // where the leaf takes its light from: shut, the square in front of it on the side that's in sight; open, a little into the doorway instead of the wall it stands along
  let v = q.in; if (q.shut) { const t = V25U.uVis.value, seen = s => { const x = Math.floor(q.mid[0] + q.n[0] * s), y = Math.floor(q.mid[1] + q.n[1] * s), I = t && t.image; return I && I.data && x >= 0 && y >= 0 && x < I.width && y < I.height ? I.data[(y * I.width + x) * 4] : 0; }, s = seen(-.5) > seen(.5) ? -.5 : .5; v = [q.n[0] * s, q.n[1] * s]; }
  if (q.v && q.v[0] === v[0] && q.v[1] === v[1]) return; q.v = v; for (let i = 0; i < q.fr.count; i++) q.fr.setXY(i, v[0], v[1]); q.fr.needsUpdate = true; V25.dirty = true;
}
function gameDoorSwing(now) { // every frame: any leaf that isn't where it should be moves on, quick at first and settling at the end
  const dt = Math.min(0.1, Math.max(0, now - num(GAME_DOOR.at, now)) / 1000); GAME_DOOR.at = now; if (GAME_DOOR.fog !== V25.fogKey) { GAME_DOOR.fog = V25.fogKey; GAME_DOOR.leaves.forEach(gameDoorLight); }
  for (const q of GAME_DOOR.leaves) { const a = GAME_DOOR.ang.get(q.key); if (a === q.to) continue; const d = q.to - a, step = (Math.abs(d) * 3.2 + 0.35) * dt * 650 / GAME_DOOR.ms, v = Math.abs(d) <= step ? q.to : a + Math.sign(d) * step; GAME_DOOR.ang.set(q.key, v); q.hinge.rotation.y = q.base + v; V25.dirty = true; if (v === q.to) V25.shadowsDirty = true; }
}

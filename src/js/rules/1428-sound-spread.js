/* ---------- v.0218 (GM request): sound travels around the map instead of straight through it ----------
   A sound spreads square by square from where it's made (5 ft a square, diagonals too), like water finding its way:
     • walls (and sight lines, which stand in for walls on painted maps) stop it;
     • a closed door or a window lets it through at half: the range left after it is cut in half;
     • 🧱 thick doors stop it; open doors and move lines don't slow it.
   Used by ✊ Knock (30 ft), 👂 Listen (40 ft) and Acute Ears (40 ft): a creature hears it if the sound reaches any square it's on. */
function soundWallsSplit() {
  const block = [], half = [];
  for (const w of state.walls || []) {
    const k = w[4];
    if (k === 'open' || k === 'move') continue;
    if (k === 'door') { (isDoorW(w) && dInfoPeek(w).thick ? block : half).push(w); continue; }
    if (k === 'window') { half.push(w); continue; }
    block.push(w);
  }
  return { block, half };
}
function soundField(origins, rangeFt) { // Map 'x,y' → ft of range left there
  const { cols, rows } = gridDims(), { block, half } = soundWallsSplit(), best = new Map(), q = [];
  const ends = [...block, ...half].flatMap(w => [[w[0], w[1]], [w[2], w[3]]]); // no slipping diagonally through the point where a wall or door ends
  for (const o of origins) { const k = CK(o.x, o.y); if (o.x < 0 || o.y < 0 || o.x >= cols || o.y >= rows) continue; if ((best.get(k) ?? -1) < rangeFt) { best.set(k, rangeFt); q.push([rangeFt, o.x, o.y]); } }
  while (q.length) {
    let bi = 0; for (let i = 1; i < q.length; i++) if (q[i][0] > q[bi][0]) bi = i; // small maps: a plain search is plenty
    const [r, x, y] = q.splice(bi, 1)[0]; if (r < (best.get(CK(x, y)) ?? -1)) continue;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const ax = x + .5, ay = y + .5, bx = nx + .5, by = ny + .5;
      if (block.length && anyCross(block, ax, ay, bx, by)) continue;
      if (dx && dy && block.length && anyCross(block, ax, ay, bx, ay) && anyCross(block, ax, ay, ax, by)) continue; // not through a wall corner
      if (dx && dy && ends.some(([ex, ey]) => segPtDist(ax, ay, bx, by, ex, ey) < .03)) continue;
      let left = r - 5; if (left < 0) continue;
      if (half.length && anyCross(half, ax, ay, bx, by)) left = Math.floor(left / 2);
      const k = CK(nx, ny); if (left > (best.get(k) ?? -1)) { best.set(k, left); q.push([left, nx, ny]); }
    }
  }
  return best;
}
const soundHears = (field, t) => tokenCells(t).some(k => field.has(k));
const doorSoundOrigins = w => doorCells(w).map(k => { const [x, y] = k.split(',').map(Number); return { x, y }; }); // a knock (or an ear) at the door: both sides of it
// ✊ Knock and 👂 Listen use the sound's real path from the door
doorBeyond = function (c, w, ft) {
  const eye = doorEye(c), field = soundField(doorSoundOrigins(w), ft);
  return state.tokens.filter(m => m.kind === 'mob' && !m.dead && inScene(m) && soundHears(field, m) && (m.hidden || !losOK(eye, m)));
};

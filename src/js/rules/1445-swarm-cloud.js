/* ---------- v.0243 (GM request): a swarm is a cloud of little creatures, not one big token ----------
   A swarm is still one Mob (one Health Bar, one turn, one card), but on the map it spreads out as its creatures: a lead square
   (where the token is, the one you drag) plus the squares around it, up to its usual number per square (8 Tiny, 6 Small, 4 Medium …),
   flowing along hallways, around corners and around crawlers. Each square shows its little creatures; dead ones drop out.
   • Its footprint is every square it's on: its attacks reach from any of them, area attacks hit it if they catch any of them, and
     you can see it (and it can see you) from any of them.
   • It moves by its lead square, which fits anywhere one of its creatures fits (doors, 1-wide halls) and moves through crawlers'
     squares (it can't stop on one). Moving 10 ft or more, it streams along the way it went as a conga line, then spreads out.
   • Damage still gets the extra dice for a big swarm (+1 die per square of width it would have as a block). Squeezing costs nothing.
   Replaces v.0241–0242's square footprint that stretched and bunched up.
   v.0246: after a move the cloud trails behind the lead square (never ahead of it), so a full move can't spill creatures past
   it; while planning where to go, only the lead square counts for reach. */
const cloudOn = t => !!t && t.kind === 'mob' && typeof swarmOn === 'function' && swarmOn(t) && Array.isArray(t.cells) && t.cells.length > 0;
function swarmFormCells(t) { // the squares its creatures spread over, nearest the lead square first: [[dx, dy, n], …]
  const cap = Math.max(1, swarmCap(t)), alive = Math.max(1, swarmAlive(t)), need = Math.ceil(alive / cap);
  const ax = Math.round(t.x), ay = Math.round(t.y), walls = moveWalls(), { cols, rows } = gridDims();
  const taken = new Set(); for (const o of state.tokens) { if (o === t || o.dead || !inScene(o) || o.x == null) continue; const sz = Math.max(1, num(o.size, 1));
    const cl = o.kind === 'mob' && Array.isArray(o.cells) && swarmOn(o) ? o.cells.map(([dx, dy]) => [Math.round(o.x) + dx, Math.round(o.y) + dy]) : null;
    if (cl) cl.forEach(([x, y]) => taken.add(x + ',' + y)); else for (let j = 0; j < sz; j++) for (let i = 0; i < sz; i++) taken.add((Math.round(o.x) + i) + ',' + (Math.round(o.y) + j)); }
  // v.0246 (GM request): after a move the cloud trails behind its lead square, never past it: no square can be farther from where
  // the move started than the lead square is (so the creatures can't spill out ahead of a full move onto a crawler out of reach)
  const fr = t._trailFrom, lead = fr ? Math.max(Math.abs(ax - fr.x), Math.abs(ay - fr.y)) : 0;
  const behind = (x, y) => !fr || !lead || Math.max(Math.abs(x - fr.x), Math.abs(y - fr.y)) <= lead;
  const ok = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && !taken.has(x + ',' + y) && behind(x, y) && swarmFitsAt({ ...t, size: 1, cells: null }, x, y);
  const cut = (x, y, nx, ny) => anyCross(walls, x + .5, y + .5, nx + .5, ny + .5);
  const out = [[0, 0]], seen = new Set([ax + ',' + ay]), q = [[ax, ay, 0]];
  while (q.length && out.length < need) {
    const [x, y, dep] = q.shift(); if (dep >= 6) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const nx = x + dx, ny = y + dy, k = nx + ',' + ny; if (seen.has(k)) continue; seen.add(k);
      if (!ok(nx, ny) || cut(x, y, nx, ny) || (dx && dy && (cut(x, y, nx, y) || cut(x, y, x, ny)))) continue;
      out.push([nx - ax, ny - ay]); q.push([nx, ny, dep + 1]); if (out.length >= need) break;
    }
  }
  const per = Math.floor(alive / out.length), extra = alive % out.length;
  return out.map(([dx, dy], i) => [dx, dy, per + (i < extra ? 1 : 0)]);
}
// size: the token itself is just the lead square; the swarm's width for damage comes from how many creatures are left
swarmFitHere = function (t) { if (!swarmOn(t) || t.x == null) return; const u = swarmUnit(t); if (t.size !== u) t.size = u; delete t.bunched; };
swarmFindPath = function (t, from, to, limit) { // the lead square moves like one of its creatures, through crawlers, never stopping on one
  const proxy = { ...t, size: swarmUnit(t), cells: null, __proxy: true, passCrawlers: true }, stand = (x, y) => swarmFitsAt({ ...t, size: swarmUnit(t), cells: null }, x, y);
  const sx = Math.round(from.x), sy = Math.round(from.y);
  if (limit != null) { const f = findPath(proxy, { x: sx, y: sy }, null, limit) || new Map(), out = new Map();
    for (const [k, c] of f) { const [x, y] = k.split(',').map(Number); if ((x === sx && y === sy) || stand(x, y)) out.set(k, c); } return out; }
  const tx = Math.round(to.x), ty = Math.round(to.y); if (!(tx === sx && ty === sy) && !stand(tx, ty)) return null;
  return findPath(proxy, { x: sx, y: sy }, { x: tx, y: ty });
};
swarmDmg = (orig => function (t, a) { return orig(t && swarmOn(t) ? { ...t, size: swarmNatural(t) } : t, a); })(swarmDmg);
// distance and sight: from whichever of its squares is best
const cloudAtHome = o => { const r = o && tok(o.id); return !!r && Math.round(r.x) === Math.round(o.x) && Math.round(r.y) === Math.round(o.y); }; // a plan's spot uses the lead square only
const cloudPts = o => cloudOn(o) && cloudAtHome(o) ? o.cells.map(([dx, dy]) => ({ ...o, x: Math.round(o.x) + dx, y: Math.round(o.y) + dy, size: 1, cells: null })) : null;
distFt = (orig => function (a, b) {
  const A = cloudPts(a), B = cloudPts(b); if (!A && !B) return orig(a, b);
  let best = Infinity; for (const p of A || [a]) for (const q of B || [b]) { const d = orig(p, q); if (d < best) best = d; } return best;
})(distFt);
losOK = (orig => function (a, b) {
  const A = cloudPts(a), B = cloudPts(b); if (!A && !B) return orig(a, b);
  for (const p of A || [a]) for (const q of B || [b]) if (orig(p, q)) return true; return false;
})(losOK);
affectedBy = (orig => function (d) {
  const r = orig(d), m = tok(d.mobId);
  for (const s of state.tokens) {
    if (!cloudOn(s) || s.dead || (m && s.id === m.id) || r.some(x => x.id === s.id)) continue;
    const save = { x: s.x, y: s.y, cells: s.cells }; let hit = null;
    try { s.cells = null; for (const [dx, dy] of save.cells) { s.x = Math.round(save.x) + dx; s.y = Math.round(save.y) + dy; const h = orig(d).find(x => x.id === s.id); if (h && (!hit || h.zone === 'full')) hit = h; } }
    finally { s.x = save.x; s.y = save.y; s.cells = save.cells; }
    if (hit) r.push(hit);
  }
  return r;
})(affectedBy);
// the GM's app re-forms the cloud whenever the swarm moves, shrinks or the walls change; a move of 10 ft+ streams as a conga line
swarmMoveCheck = function () {
  if (IS_PLAYER) return;
  const wsig = (state.walls || []).length + '|' + state.tokens.filter(o => !o.dead && inScene(o)).map(o => o.id + '@' + Math.round(o.x) + ',' + Math.round(o.y)).join(';');
  for (const t of state.tokens) {
    if (t.kind !== 'mob' || t.x == null) continue;
    if (!swarmOn(t)) { if (t.cells) delete t.cells; continue; }
    swarmFitHere(t);
    const at = { x: Math.round(t.x), y: Math.round(t.y), sc: t.scene || '' }, was = t._flowAt; t._flowAt = at;
    if (was && was.sc === at.sc && (was.x !== at.x || was.y !== at.y)) t._trailFrom = { x: was.x, y: was.y }; // the latest move's start
    const key = `${at.x},${at.y}|${swarmAlive(t)}|${wsig}`;
    if (t._cellKey !== key || !t.cells) { try { t.cells = swarmFormCells(t); } catch (e) { t.cells = [[0, 0, swarmAlive(t)]]; } t._cellKey = key; }
    if (!was || was.sc !== at.sc || Math.max(Math.abs(was.x - at.x), Math.abs(was.y - at.y)) < 2) continue;
    let p = null; try { p = findPath({ ...t, size: swarmUnit(t), cells: null, __proxy: true, passCrawlers: true }, was, at); } catch (e) {}
    const path = p && p.path && p.path.length >= 2 ? p.path : [{ x: was.x, y: was.y }, { x: at.x, y: at.y }];
    t.squeeze = { id: uid(), at: Date.now(), from: { x: was.x, y: was.y }, path: path.slice(0, 80), s: 1, s1: 1, u: 1 };
  }
};
playerState = (orig => function () { const s = orig.apply(this, arguments); for (const t of s.tokens || []) { const o = tok(t.id); if (o && o.cells && swarmOn(o)) t.cells = o.cells; } return s; })(playerState);
// drawing: the little creatures on each of its squares (inside the lead token, so they move and select with it)
crowdHTML = (orig => function (t, r) {
  if (!cloudOn(t)) return orig.apply(this, arguments);
  const c = state.map.cell, art = artFor(t), mr = Math.max(4, c * .2), o = c * .19;
  const spots = [[[0, 0]], [[-o, 0], [o, 0]], [[0, -o], [-o, o * .8], [o, o * .8]], [[-o, -o], [o, -o], [-o, o], [o, o]]];
  let i = 0; const parts = [];
  for (const [dx, dy, n] of t.cells) {
    const cx = r + dx * c, cy = r + dy * c, k = Math.max(1, Math.min(4, n));
    parts.push(`<b class="cloudCell" style="left:${cx - c / 2 + 2}px;top:${cy - c / 2 + 2}px;width:${c - 4}px;height:${c - 4}px"></b>`);
    for (const [ox, oy] of spots[k - 1]) { const s = mr * (n > 4 ? 1.1 : 1);
      parts.push(`<i class="${i === 0 ? 'lead' : ''}" style="left:${(cx + ox - s).toFixed(1)}px;top:${(cy + oy - s).toFixed(1)}px;width:${(2 * s).toFixed(1)}px;height:${(2 * s).toFixed(1)}px;animation-delay:${(-i * .27).toFixed(2)}s;--sc:${esc(t.color)};${art ? `background-image:url(${art})` : ''}">${art ? '' : esc(initials(t.name).slice(0, 1))}</i>`); i++; }
  }
  return `<span class="crowd cloud" style="--sc:${esc(t.color)}">${parts.join('')}</span>`;
})(crowdHTML);
document.head.insertAdjacentHTML('beforeend', `<style>
  .token .disc:has(> .crowd.cloud) { background: transparent !important; border-color: transparent !important; box-shadow: none !important; background-image: none !important }
  .crowd.cloud { inset: auto; left: 0; top: 0; width: 0; height: 0 }
  .crowd.cloud .cloudCell { position: absolute; border-radius: 30%; background: color-mix(in srgb, var(--sc, #b3262c) 18%, transparent); box-shadow: inset 0 0 0 1px rgba(239,68,68,.25); pointer-events: auto }
</style>`);

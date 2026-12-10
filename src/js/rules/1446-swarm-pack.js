/* ---------- v.0247 (GM request): swarms move like a pack ----------
   Replaces the conga line (v.0241–0246).
   • The cloud re-forms on every square its lead walks in Step 3 (Resolve), trailing behind it, so the swarm flows along with
     its lead instead of sliding as one block and then "really" moving later in Step 4.
   • Every little creature is drawn on its own and scurries to its new spot with its own slightly random timing, so the swarm
     shuffles along like a pack.
   • A longer jump (a drag, a move from a deck) funnels along the route it took, a few creatures at a time: 2 at a time through
     a 1-wide gap, 4 through a 2-wide one, 6 through anything wider.
   Every screen (GM, TV, decks) draws it the same way. Clicking a swarm's squares still selects it. */
congaPlay = function () {}; // retired
const PACK_MAX_PER_CELL = 4;
function packWidth(t, path) { // how many squares wide the narrowest bit of the route is (1–3)
  let w = 3; const walls = moveWalls(), open = (x, y, nx, ny) => !anyCross(walls, x + .5, y + .5, nx + .5, ny + .5) && swarmFitsAt({ ...t, size: 1, cells: null }, nx, ny);
  for (let i = 1; i < path.length - 1; i++) {
    const a = path[i - 1], p = path[i], dx = Math.sign(p.x - a.x), dy = Math.sign(p.y - a.y), px = -dy, py = dx; let n = 1;
    if (open(p.x, p.y, p.x + px, p.y + py)) n++; if (open(p.x, p.y, p.x - px, p.y - py)) n++; w = Math.min(w, n);
  }
  return w;
}
// GM: keep each swarm's cloud in step with its lead square (on every save, so Resolve's square-by-square walk re-forms it)
function swarmCloudRefresh() {
  if (IS_PLAYER) return;
  const wsig = (state.walls || []).length + '|' + state.tokens.filter(o => !o.dead && inScene(o)).map(o => o.id + '@' + Math.round(o.x) + ',' + Math.round(o.y)).join(';');
  for (const t of state.tokens) {
    if (t.kind !== 'mob' || t.x == null) continue;
    if (!swarmOn(t)) { if (t.cells) delete t.cells; continue; }
    swarmFitHere(t);
    const at = { x: Math.round(t.x), y: Math.round(t.y), sc: t.scene || '' }, was = t._flowAt; t._flowAt = at;
    const moved = was && was.sc === at.sc && (was.x !== at.x || was.y !== at.y);
    if (moved && !t.walking && !t._walkFrom) t._trailFrom = { x: was.x, y: was.y };
    if (t._walkFrom) { t._trailFrom = t._walkFrom; if (!t.walking) delete t._walkFrom; }
    const key = `${at.x},${at.y}|${swarmAlive(t)}|${wsig}`;
    if (t._cellKey !== key || !t.cells) { try { t.cells = swarmFormCells(t); } catch (e) { t.cells = [[0, 0, swarmAlive(t)]]; } t._cellKey = key; }
    if (moved && !t.walking && Math.max(Math.abs(was.x - at.x), Math.abs(was.y - at.y)) >= 2) { // a jump: the pack funnels along the route
      let p = null; try { p = findPath({ ...t, size: swarmUnit(t), cells: null, __proxy: true, passCrawlers: true }, was, at); } catch (e) {}
      const path = p && p.path && p.path.length >= 2 ? p.path.slice(0, 80).map(q => ({ x: q.x, y: q.y })) : [{ x: was.x, y: was.y }, { x: at.x, y: at.y }];
      t.packPath = { id: uid(), at: Date.now(), path, w: packWidth(t, path) };
    }
    delete t.squeeze;
  }
}
swarmMoveCheck = function () { swarmCloudRefresh(); };
commit = (orig => function () { try { swarmCloudRefresh(); } catch (e) { console.error(e); } return orig.apply(this, arguments); })(commit);
// Resolve: the whole walk counts as one move, so the cloud trails back toward where it started
resolveSlotStep = (orig => function (sid, phase) {
  if (phase === 'move') { const q = state.resolveQ || [], s = q.find(x => (x.sid || x.mobId) === sid), m = s && tok(s.mobId); if (m && swarmOn(m) && s.from) m._walkFrom = { x: Math.round(s.from.x), y: Math.round(s.from.y) }; }
  return orig.apply(this, arguments);
})(resolveSlotStep);
playerState = (orig => function () { const s = orig.apply(this, arguments); for (const t of s.tokens || []) { const o = tok(t.id); if (o && o.packPath && swarmOn(o)) t.packPath = o.packPath; delete t.squeeze; } return s; })(playerState);
// the token itself only draws the faint squares it covers (clickable); the creatures are drawn in their own layer
crowdHTML = (orig => function (t, r) {
  if (!cloudOn(t)) return orig.apply(this, arguments);
  const c = state.map.cell;
  return `<span class="crowd cloud" style="--sc:${esc(t.color)}">${t.cells.map(([dx, dy]) => `<b class="cloudCell" style="left:${r + dx * c - c / 2 + 2}px;top:${r + dy * c - c / 2 + 2}px;width:${c - 4}px;height:${c - 4}px"></b>`).join('')}</span>`;
})(crowdHTML);
const packEls = new Map(); // 'swarmId:i' → element (each screen keeps its own)
const packHash = s => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; };
function packLayer() {
  const tl = $('#tokens'); if (!tl || !tl.parentNode) return null;
  let L = $('#packFx'); if (!L || L.parentNode !== tl.parentNode) { if (L) L.remove(); L = document.createElement('div'); L.id = 'packFx'; tl.parentNode.insertBefore(L, tl.nextSibling); }
  return L;
}
function packRender() {
  const L = packLayer(); if (!L) return;
  const c = state.map.cell, ox = state.map.offX, oy = state.map.offY, mr = Math.max(4, c * .2), o = c * .19, want = new Set();
  const spots = [[[0, 0]], [[-o, 0], [o, 0]], [[0, -o], [-o, o * .8], [o, o * .8]], [[-o, -o], [o, -o], [-o, o], [o, o]]];
  for (const t of state.tokens) {
    if (!cloudOn(t) || !inScene(t) || !document.querySelector(`#tokens [data-id="${t.id}"]`)) continue;
    const art = artFor(t), pts = [];
    for (const [dx, dy, n] of t.cells) { const k = Math.max(1, Math.min(PACK_MAX_PER_CELL, n)); for (const [sx, sy] of spots[k - 1]) pts.push({ x: ox + (Math.round(t.x) + dx + .5) * c + sx, y: oy + (Math.round(t.y) + dy + .5) * c + sy }); }
    const pp = t.packPath && Date.now() - t.packPath.at < 6000 ? t.packPath : null, g = pp ? 2 * pp.w : 0;
    pts.forEach((p, i) => {
      const key = t.id + ':' + i; want.add(key);
      const jx = (packHash(key + 'x') - .5) * c * .1, jy = (packHash(key + 'y') - .5) * c * .1, X = p.x + jx - mr, Y = p.y + jy - mr;
      let el = packEls.get(key);
      if (!el || !el.isConnected) { el = document.createElement('i'); el.className = 'packMini'; el.appendChild(document.createElement('span')); L.appendChild(el); packEls.set(key, el); el.style.transform = `translate(${X}px,${Y}px)`; el.dataset.x = X; el.dataset.y = Y; }
      el.style.width = el.style.height = `${2 * mr}px`; el.style.setProperty('--sc', t.color || '#b3262c'); const sp = el.firstChild; sp.style.backgroundImage = art ? `url(${art})` : ''; sp.style.animationDelay = `${(-packHash(key) * 1.6).toFixed(2)}s`; el.classList.toggle('lead', i === 0);
      const fx = +el.dataset.x, fy = +el.dataset.y; if (Math.abs(fx - X) < .5 && Math.abs(fy - Y) < .5) return;
      el.dataset.x = X; el.dataset.y = Y;
      if (state.fxOff) { el.style.transition = 'none'; el.style.transform = `translate(${X}px,${Y}px)`; return; }
      const far = Math.hypot(X - fx, Y - fy) > c * 1.6;
      if (far && pp && el.dataset.pp !== pp.id && el.animate) { // funnel along the route, a few at a time
        el.dataset.pp = pp.id;
        const route = [{ x: fx, y: fy }, ...pp.path.slice(1, -1).map(q => ({ x: ox + (q.x + .5) * c + jx * 2 - mr, y: oy + (q.y + .5) * c + jy * 2 - mr })), { x: X, y: Y }];
        let len = 0; for (let k = 1; k < route.length; k++) len += Math.hypot(route[k].x - route[k - 1].x, route[k].y - route[k - 1].y);
        const dur = Math.max(450, len / c * 150) * (.9 + packHash(key + 'd') * .25), delay = Math.floor(i / Math.max(2, g)) * 140 + packHash(key + 'w') * 60;
        el.style.transition = 'none'; el.style.transform = `translate(${X}px,${Y}px)`;
        try { el.animate(route.map(q => ({ transform: `translate(${q.x}px,${q.y}px)` })), { duration: dur, delay, easing: 'linear', fill: 'backwards' }); } catch (e) {}
        return;
      }
      const dur = (far ? 520 : 240) + packHash(key + 'd' + X) * 220, delay = packHash(key + 'w' + Y) * (far ? 260 : 140);
      el.style.transition = `transform ${dur.toFixed(0)}ms cubic-bezier(.3,.7,.4,1) ${delay.toFixed(0)}ms`;
      el.style.transform = `translate(${X}px,${Y}px)`;
    });
  }
  for (const [k, el] of packEls) if (!want.has(k)) { el.remove(); packEls.delete(k); }
}
renderBoard = (orig => function () { const r = orig.apply(this, arguments); try { packRender(); } catch (e) { console.error(e); } return r; })(renderBoard);
document.head.insertAdjacentHTML('beforeend', `<style>
  #packFx { position: absolute; left: 0; top: 0; width: 0; height: 0; pointer-events: none; z-index: 6 }
  #packFx .packMini { position: absolute; left: 0; top: 0; will-change: transform }
  #packFx .packMini > span { position: absolute; inset: 0; border-radius: 50%; background: #0f172a center/cover no-repeat; border: 1.5px solid var(--sc, #ef4444);
    box-shadow: 1px 2px 0 rgba(2,6,15,.78); animation: crowdBob 1.65s ease-in-out infinite }
  #packFx .packMini.lead > span { border-color: #fde047; border-width: 2px }
</style>`);

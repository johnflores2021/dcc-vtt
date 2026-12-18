/* ---------- v.0434 (GM request): painted puddles on 🎲 generated maps ----------
   The generator lays pools down as the GM's puddle art (tools/cut_puddles.py, genPuddle in 1564) and the puddle's shape is
   the water the rules use. This layer draws those puddles just above the map picture (under the fog, lights and tokens),
   see-through so the floor shows under the water. The square-by-square water fill is skipped where a puddle is drawn, so the
   water has the puddle's soft painted edge instead of square steps. If the GM later brushes most of a puddle's water away,
   the puddle art goes too and the plain water fill takes over for whatever is left. Every screen draws it from the same map
   data; players only see it where the fog lets them, like the rest of the map.
   Deep water (deep-water rooms) is a second puddle in the middle of a big one, drawn darker: the dark part is the deep part. */
function genPuddlesLive() {
  const g = state.map && state.map.gen, F = (state.fog && state.fog.waterFine) || {};
  if (!g || !g.puddles || !g.puddles.length || !mapImage || (g.sig && mapImage.length !== g.sig)) return [];
  return g.puddles.filter(p => p.cells.filter(q => F[q]).length * 2 >= p.cells.length);
}
function genPuddlesHTML() {
  const m = state.map, c = m.cell;
  return genPuddlesLive().map(p => {
    const bw = (p.k % 2 ? p.h : p.w) * c, bh = (p.k % 2 ? p.w : p.h) * c, cx = m.offX + p.x * c + bw / 2, cy = m.offY + p.y * c + bh / 2, w = p.w * c, h = p.h * c;
    return `<img src="assets/tiles/${p.dir}/${p.f}" alt="" draggable="false" style="left:${cx - w / 2}px;top:${cy - h / 2}px;width:${w}px;height:${h}px;transform:rotate(${p.k * 90}deg)${p.flip ? ' scaleX(-1)' : ''}${p.deep ? ';filter:brightness(.5) saturate(1.3) hue-rotate(10deg)' : ''}">`;
  }).join('');
}
document.head.insertAdjacentHTML('beforeend', `<style>
  #genPuddles{position:absolute;inset:0;pointer-events:none}
  #genPuddles img{position:absolute;pointer-events:none;user-select:none}
</style>`);
renderBoard = (orig => function (...a) {
  const r = orig(...a);
  try { let el = $('#genPuddles'); if (!el) { el = document.createElement('div'); el.id = 'genPuddles'; } const pr = $('#props'); if (pr && pr.previousSibling !== el) pr.before(el); // above the map picture and the water fill, below props
    const h = genPuddlesHTML(); if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; } } catch (e) {}
  return r;
})(renderBoard);
// the plain water fill leaves out the ¼-squares a puddle already paints
waterGeometry = (orig => function () {
  const live = genPuddlesLive(); if (!live.length) return orig.apply(this, arguments);
  const F = state.fog.waterFine, skip = new Set(live.flatMap(p => p.cells)), keep = {};
  for (const k in F) if (!skip.has(k)) keep[k] = F[k];
  state.fog.waterFine = keep; try { return orig.apply(this, arguments); } finally { state.fog.waterFine = F; }
})(waterGeometry);

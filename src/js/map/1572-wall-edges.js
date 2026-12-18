/* ---------- v.0462 (GM request: the walls blended into the background and were hard to see) ----------
   On generated maps every wall gets a crisp edge drawn on its own layer, above the darkness and the glow, under the fog: a soft
   dark shadow along the wall line and a pale stone highlight on top of it, so walls read clearly against floor and rock.
   It follows the light by the rules (lightGrid, 0610): strongest where either side of the wall is bright, about half in dim
   light, faint in the dark (so a dark room still shows its outline as a hint, the way eyes adjust). On players' screens only
   the walls beside squares a crawler can see right now are drawn, so the edge never gives away an unseen room. */
const WALL_EDGE = { shadow: .5, light: .6, darkFloor: .18 };
let wallEdgeSig = '';
function renderWallEdges() {
  const board = $('#board'), fog = $('#fog'); if (!board || !fog) return;
  let cv = $('#wallEdges');
  if (!cv) { cv = document.createElement('canvas'); cv.id = 'wallEdges'; cv.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none'; }
  if (cv.nextSibling !== fog) fog.before(cv);
  const m = state.map, W = boardW(), H = boardH(), on = !!m.gen && state.mode === 'combat';
  let seen = null; if (on && IS_PLAYER && state.fog && state.fog.on) { try { seen = litCells(); } catch (e) {} }
  const G = on && typeof lightGrid === 'function' ? lightGrid() : null;
  const sig = JSON.stringify([on, W, H, m.cell, m.offX, m.offY, state.walls, G && LGRID.sig, seen ? [...seen].sort() : 0]); if (sig === wallEdgeSig) return; wallEdgeSig = sig;
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const g = cv.getContext('2d'); g.clearRect(0, 0, W, H); if (!on || !G) return;
  const c = m.cell, X = v => m.offX + v * c, Y = v => m.offY + v * c;
  const lvAt = (x, y) => { if (x < 0 || y < 0 || x >= G.cols || y >= G.rows) return -1; if (seen && !seen.has(CK(x, y))) return -1; return G.lv[y * G.cols + x]; };
  const k = lv => lv >= 2 ? 1 : lv === 1 ? .55 : lv === 0 ? WALL_EDGE.darkFloor : 0;
  g.lineCap = 'round';
  for (const w of state.walls || []) {
    if (w[4] !== 'wall') continue;
    const [x1, y1, x2, y2] = w, horiz = y1 === y2, len = Math.round(Math.hypot(x2 - x1, y2 - y1)); if (!len) continue;
    const runs = []; // stretches of the wall with the same light, drawn as one line each (no overlapping ends making dots)
    for (let s = 0; s < len; s++) { // one square's length at a time, so the light can change along a long wall
      const ax = x1 + (x2 - x1) * s / len, ay = y1 + (y2 - y1) * s / len, bx = x1 + (x2 - x1) * (s + 1) / len, by = y1 + (y2 - y1) * (s + 1) / len;
      const cx = Math.floor(Math.min(ax, bx)), cy = Math.floor(Math.min(ay, by));
      const a = horiz ? lvAt(cx, cy - 1) : lvAt(cx - 1, cy), b = lvAt(cx, cy);
      const f = Math.max(k(a), k(b)), last = runs[runs.length - 1];
      if (last && last.f === f) { last.bx = bx; last.by = by; } else runs.push({ f, ax, ay, bx, by });
    }
    for (const r of runs) { if (r.f <= 0) continue;
      g.strokeStyle = `rgba(0,0,0,${(WALL_EDGE.shadow * r.f).toFixed(3)})`; g.lineWidth = Math.max(2, c * .17);
      g.beginPath(); g.moveTo(X(r.ax), Y(r.ay)); g.lineTo(X(r.bx), Y(r.by)); g.stroke();
      g.strokeStyle = `rgba(236,224,198,${(WALL_EDGE.light * r.f).toFixed(3)})`; g.lineWidth = Math.max(1, c * .05);
      g.beginPath(); g.moveTo(X(r.ax), Y(r.ay)); g.lineTo(X(r.bx), Y(r.by)); g.stroke();
    }
  }
}
renderDarkness = (orig => function () { const r = orig.apply(this, arguments); try { renderWallEdges(); } catch (e) { console.warn('wall edges', e); } return r; })(renderDarkness);

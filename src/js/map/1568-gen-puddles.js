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
/* ---------- v.0540 (GM: water that meets the walls with a flat edge) ----------
   Paints one sheet of water for any set of quarter-squares (genWaterSheet in 1564) from the GM's all-water picture. The outline is
   the squares' own outline smoothed; where it meets rock (`p.rock`) it isn't rounded but runs straight into the wall with no
   rim. Toned down toward the painted puddles' grey teal so both kinds match. The deep part is a soft dark patch on top. Made
   once per pool and kept; 2D shows it as a canvas, 3D paints the same picture into its floor. */
const GEN_FILL = { pics: new Map(), keys: new WeakMap(), tex: {} };
function genFillKey(p) { let k = GEN_FILL.keys.get(p); if (k == null) { let h = 7; for (const q of p.cells) for (let i = 0; i < q.length; i++) h = (h * 31 + q.charCodeAt(i)) | 0; k = [p.x, p.y, p.w, p.h, p.deep ? 1 : 0, p.cells.length, h].join('_'); GEN_FILL.keys.set(p, k); } return k; }
function genFillPic(p) {
  const key = genFillKey(p), had = GEN_FILL.pics.get(key); if (had) return had;
  const tex = GEN_FILL.tex[p.dir] = GEN_FILL.tex[p.dir] || new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = `assets/tiles/${p.dir}/water_full.webp`; });
  const made = tex.then(im => genFillPaint(p, im)); if (GEN_FILL.pics.size > 40) GEN_FILL.pics.clear(); GEN_FILL.pics.set(key, made); return made;
}
function genFillPaint(p, tex) {
  const S = WSUB, M = 3, W = p.w * S + 2 * M, H = p.h * S + 2 * M, at = (x, y) => y * W + x; let v = new Float32Array(W * H), known = new Uint8Array(W * H).fill(1); const rock = new Set(p.rock || []);
  const isRock = (x, y) => rock.has(CK(Math.floor((x - M) / S) + p.x, Math.floor((y - M) / S) + p.y));
  for (const q of p.cells) { const [x, y] = q.split(',').map(Number); v[at(x - p.x * S + M, y - p.y * S + M)] = 1; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (isRock(x, y)) known[at(x, y)] = 0;
  for (let n = 0; n < M + 1; n++) { const k2 = known.slice(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!known[at(x, y)]) { let s = 0, c = 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < W && Y < H && known[at(X, Y)]) { s += v[at(X, Y)]; c++; } } if (c) { v[at(x, y)] = s / c; k2[at(x, y)] = 1; } } known = k2; } // the water carries on into the wall, so its edge there stays straight
  for (let n = 0; n < 2; n++) { const o = v.slice(); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { let s = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += o[at(x + i, y + j)]; v[at(x, y)] = s / 9; } }
  const px = Math.max(12, Math.min(64, Math.floor(2048 / Math.max(p.w, p.h)))), cw = p.w * px, ch = p.h * px, mk = () => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; return c; };
  const body = mk(), rim = mk(), g = body.getContext('2d'), rg = rim.getContext('2d'), A = g.createImageData(cw, ch), B = rg.createImageData(cw, ch), st = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    if (rock.size && rock.has(CK(Math.floor(x / px) + p.x, Math.floor(y / px) + p.y))) continue;
    const fx = (x + .5) / px * S + M - .5, fy = (y + .5) / px * S + M - .5, x0 = Math.floor(fx), y0 = Math.floor(fy), a = fx - x0, b = fy - y0, i = at(x0, y0), k = (y * cw + x) * 4;
    const f = (v[i] * (1 - a) + v[i + 1] * a) * (1 - b) + (v[i + W] * (1 - a) + v[i + W + 1] * a) * b;
    if (p.deep) { A.data[k] = 8; A.data[k + 1] = 32; A.data[k + 2] = 48; A.data[k + 3] = 165 * st(.1, 1, f); continue; }
    if (f < .47) continue; A.data[k + 3] = 255 * st(.47, .5, f) * (.6 + .22 * st(.52, .95, f));
    const n = .5 + .5 * Math.sin(x / px * 4.3 + Math.sin(y / px * 3.7) * 2) * Math.sin(y / px * 5.1 + 1), wd = .05 + .07 * n; // the rim is thicker here, thinner there, as painted
    B.data[k] = 168; B.data[k + 1] = 214; B.data[k + 2] = 222; B.data[k + 3] = 255 * st(.47, .5, f) * (1 - st(.5 + wd * .5, .5 + wd, f)) * (.6 + .35 * n) + 26 * st(.62, .68, f) * (1 - st(.68, .76, f)); }
  g.putImageData(A, 0, 0); if (p.deep) return body;
  g.globalCompositeOperation = 'source-in'; if (tex) { const pt = g.createPattern(tex, 'repeat'), z = 7 * px / tex.naturalWidth; g.save(); g.translate(-(p.x % 7) * px, -(p.y % 7) * px); g.scale(z, z); g.fillStyle = pt; g.fillRect(0, 0, (p.w + 7) * px / z, (p.h + 7) * px / z); g.restore(); } else { g.fillStyle = '#54707c'; g.fillRect(0, 0, cw, ch); }
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(84,108,120,.5)'; g.fillRect(0, 0, cw, ch);
  g.globalCompositeOperation = 'source-over'; rg.putImageData(B, 0, 0); g.drawImage(rim, 0, 0); return body;
}
function genPuddlesHTML() {
  const m = state.map, c = m.cell;
  return genPuddlesLive().map((p, i) => {
    if (p.fill) return `<canvas data-fill="${i}" data-k="${genFillKey(p)}" style="left:${m.offX + p.x * c}px;top:${m.offY + p.y * c}px;width:${p.w * c}px;height:${p.h * c}px"></canvas>`; // v.0540
    const bw = (p.k % 2 ? p.h : p.w) * c, bh = (p.k % 2 ? p.w : p.h) * c, cx = m.offX + p.x * c + bw / 2, cy = m.offY + p.y * c + bh / 2, w = p.w * c, h = p.h * c;
    return `<img src="assets/tiles/${p.dir}/${p.f}" alt="" draggable="false" style="left:${cx - w / 2}px;top:${cy - h / 2}px;width:${w}px;height:${h}px;transform:rotate(${p.k * 90}deg)${p.flip ? ' scaleX(-1)' : ''}${p.deep ? ';filter:brightness(.5) saturate(1.3) hue-rotate(10deg)' : ''}">`;
  }).join('');
}
document.head.insertAdjacentHTML('beforeend', `<style>
  #genPuddles{position:absolute;inset:0;pointer-events:none}
  #genPuddles img,#genPuddles canvas{position:absolute;pointer-events:none;user-select:none}
</style>`);
renderBoard = (orig => function (...a) {
  const r = orig(...a);
  try { let el = $('#genPuddles'); if (!el) { el = document.createElement('div'); el.id = 'genPuddles'; } const pr = $('#props'); if (pr && pr.previousSibling !== el) pr.before(el); // above the map picture and the water fill, below props
    const h = genPuddlesHTML(); if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; const live = genPuddlesLive(); el.querySelectorAll('canvas').forEach(cv => genFillPic(live[+cv.dataset.fill]).then(pic => { cv.width = pic.width; cv.height = pic.height; cv.getContext('2d').drawImage(pic, 0, 0); })); } } catch (e) {}
  return r;
})(renderBoard);
// the plain water fill leaves out the ¼-squares a puddle already paints
waterGeometry = (orig => function () {
  const live = genPuddlesLive(); if (!live.length) return orig.apply(this, arguments);
  const F = state.fog.waterFine, skip = new Set(live.flatMap(p => p.cells)), keep = {};
  for (const k in F) if (!skip.has(k)) keep[k] = F[k];
  state.fog.waterFine = keep; try { return orig.apply(this, arguments); } finally { state.fog.waterFine = F; }
})(waterGeometry);

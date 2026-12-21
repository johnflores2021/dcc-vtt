/* Cut an 8-direction + top-down figure sheet in the browser, for when Python isn't available (v.0516).
   Same steps as tools/cut_figure.py --8, with the refined magenta rules from Alyssa's sheet:
   - the background colour (key) is read from the sheet's border; everything close to it is see-through;
   - the outline's blended pixels: near-key ones dropped, then on a 4 px band the key's share is taken out of red and blue
     (a red cloak keeps its colour, a pink rim goes);
   - the painted floor shadow under the feet (strongly magenta pixels in the bottom fifth; all round the top view) is dropped,
     light shoes with a pink cast are kept;
   - v.0519: every visible pixel with red and blue both well above green loses that magenta share (the soft edge's outer
     pixels and magenta caught between fingers showed as a purple rim);
   - views: the 8 tallest blobs in the upper part of the sheet, left to right (s se e ne n nw w sw), plus the biggest blob below
     them (top); each is cropped and scaled to 640 px high.
   How to use: serve .site with tools/serve-site.ps1 (it saves POST /__shot/NAME bodies as NAME.png in the scratchpad), open the
   app, paste this file into the console (or the browser tool), then run
       await cutFig('assets/skin/source/gemini-NAME-v2.webp', 'fig_')
   and move each fig_<view>.png (it holds webp data) to assets/figures/NAME/<view>.webp. Check the result on dark and light. */
async function cutFig(url, prefix, opts = {}) { // opts.band: keep the row views at the sheet's scale (see v.0523 below)
  const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url + '?x=' + Date.now(); });
  const W = im.naturalWidth, H = im.naturalHeight, N = W * H, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d'); cx.drawImage(im, 0, 0);
  /* v.0530 (Crib Daddy's stink haze): opts.haze = n turns every pixel whose red and blue both beat green by more than n (default 30)
     into the key before cutting, so see-through smoke, haze or glow painted over the magenta goes instead of leaving mauve smudges.
     Only for figures with no purple or pink of their own; thin light parts crossing the haze (drumstick tips) may lose a little. */
  if (opts.haze) { const t = opts.haze === true ? 30 : opts.haze, D = cx.getImageData(0, 0, W, H), d = D.data; for (let i = 0; i < d.length; i += 4) if (Math.min(d[i], d[i + 2]) - d[i + 1] > t) { d[i] = 251; d[i + 1] = 4; d[i + 2] = 251; } cx.putImageData(D, 0, 0); }
  const O = cx.getImageData(0, 0, W, H).data, A = new Uint8ClampedArray(O);
  const bs = [[], [], []]; for (let x = 0; x < W; x++) for (const y of [0, H - 1]) for (let c = 0; c < 3; c++) bs[c].push(O[(y * W + x) * 4 + c]);
  for (let y = 0; y < H; y++) for (const x of [0, W - 1]) for (let c = 0; c < 3; c++) bs[c].push(O[(y * W + x) * 4 + c]);
  const key = bs.map(a => a.sort((p, q) => p - q)[a.length >> 1]);
  const dist = new Float32Array(N); for (let i = 0; i < N; i++) { const r = O[i * 4] - key[0], g = O[i * 4 + 1] - key[1], b = O[i * 4 + 2] - key[2]; dist[i] = Math.sqrt(r * r + g * g + b * b); }
  const erode = (m, it = 1) => { for (let k = 0; k < it; k++) { const o = new Uint8Array(N); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; o[i] = m[i] && m[i - 1] && m[i + 1] && m[i - W] && m[i + W] ? 1 : 0; } m = o; } return m; };
  const dilate = (m, it = 1) => { for (let k = 0; k < it; k++) { const o = new Uint8Array(N); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; o[i] = m[i] || (x > 0 && m[i - 1]) || (x < W - 1 && m[i + 1]) || (y > 0 && m[i - W]) || (y < H - 1 && m[i + W]) ? 1 : 0; } m = o; } return m; };
  let fg = new Uint8Array(N); for (let i = 0; i < N; i++) fg[i] = dist[i] < 110 ? 0 : 1;
  fg = dilate(erode(fg, 2), 2);
  for (let k = 0; k < 2; k++) { const e = erode(fg); for (let i = 0; i < N; i++) if (fg[i] && !e[i] && dist[i] < 170) fg[i] = 0; }
  { const e4 = erode(fg, 4); for (let i = 0; i < N; i++) if (fg[i] && !e4[i]) { const r = A[i * 4], g = A[i * 4 + 1], b = A[i * 4 + 2]; if (r > g + 12 && b > g + 12) { const t = Math.min(r, b) - g; A[i * 4] = r - t * 0.85; A[i * 4 + 2] = b - t * 0.85; } } }
  const bl = dilate(fg, 3), lab = new Int32Array(N), boxes = []; let n = 0;
  for (let s = 0; s < N; s++) if (bl[s] && !lab[s]) { n++; const st = [s]; lab[s] = n; let x0 = W, y0 = H, x1 = 0, y1 = 0; while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) if (j >= 0 && bl[j] && !lab[j]) { lab[j] = n; st.push(j); } } boxes.push({ x0, y0, x1: x1 + 1, y1: y1 + 1, id: n }); }
  // v.0522: row views are the blobs in the upper part at least half as tall as the tallest there (a low four-legged animal
  // can be under a quarter of the sheet's height, which the old fixed 0.25 H rule threw away)
  const upper = boxes.filter(b => b.y0 < 0.4 * H), maxH = Math.max(...upper.map(b => b.y1 - b.y0));
  const tall = upper.filter(b => b.y1 - b.y0 > 0.5 * maxH && b.y1 - b.y0 > 0.1 * H).sort((a, b) => a.x0 - b.x0);
  const low = Math.max(...tall.map(b => b.y1)), top = boxes.filter(b => b.y0 > low && b.y1 - b.y0 > 0.07 * H).sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0))[0];
  if (tall.length !== 8 || !top) return { error: 'found ' + tall.length + ' views', boxes: boxes.map(b => [b.x0, b.y0, b.x1, b.y1]) };
  const names = ['s', 'se', 'e', 'ne', 'n', 'nw', 'w', 'sw', 'top'], vb = [...tall, top], out = {};
  const gk = (() => { const w = [Math.exp(-4 / 1.28), Math.exp(-1 / 1.28), 1, Math.exp(-1 / 1.28), Math.exp(-4 / 1.28)], s = w.reduce((a, b) => a + b); return w.map(v => v / s); })();
  for (let vi = 0; vi < 9; vi++) {
    const v = names[vi], b = vb[vi], w = b.x1 - b.x0, h = b.y1 - b.y0, m = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (b.y0 + y) * W + b.x0 + x; m[y * w + x] = fg[i] && lab[i] === b.id ? 1 : 0; }
    const sh = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!(y > h * (v === 'top' ? 0 : 0.8))) continue; const i = ((b.y0 + y) * W + b.x0 + x) * 4, r = O[i], g = O[i + 1], bb = O[i + 2];
      if (r > g + 45 && bb > g + 45 && Math.abs(r - bb) < (v === 'top' ? 25 : 40)) sh[y * w + x] = 1; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = y * w + x; if (sh[k] || (x > 0 && sh[k - 1]) || (x < w - 1 && sh[k + 1]) || (y > 0 && sh[k - w]) || (y < h - 1 && sh[k + w])) { const i = ((b.y0 + y) * W + b.x0 + x) * 4; if (Math.abs(O[i] - O[i + 2]) < 60 && O[i] > O[i + 1] + 25 && O[i + 2] > O[i + 1] + 25) m[k] = 0; } }
    const t = new Float32Array(w * h), s = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let a = 0; for (let d = -2; d <= 2; d++) { const xx = x + d; if (xx >= 0 && xx < w) a += m[y * w + xx] * gk[d + 2]; } t[y * w + x] = a; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let a = 0; for (let d = -2; d <= 2; d++) { const yy = y + d; if (yy >= 0 && yy < h) a += t[yy * w + x] * gk[d + 2]; } s[y * w + x] = a; }
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), id = g.createImageData(w, h); let X0 = w, Y0 = h, X1 = 0, Y1 = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = y * w + x, i = ((b.y0 + y) * W + b.x0 + x) * 4, al = Math.max(0, Math.min(1, s[k] * 1.4 - 0.2)) * 255;
      // v.0519: the soft edge reaches a pixel or two past the figure, where the colour is still the key's, and magenta can hide
      // between fingers; any pixel left with red and blue both well above green loses that magenta share (red-only or
      // blue-only colours, like a red cloak or blue jeans, are untouched)
      let R = A[i], G = A[i + 1], B = A[i + 2]; if (R > G + 25 && B > G + 25) { const q = Math.min(R, B) - G; R -= q; B -= q; }
      id.data[k * 4] = R; id.data[k * 4 + 1] = G; id.data[k * 4 + 2] = B; id.data[k * 4 + 3] = al; if (al > 20) { if (x < X0) X0 = x; if (x > X1) X1 = x; if (y < Y0) Y0 = y; if (y > Y1) Y1 = y; } }
    g.putImageData(id, 0, 0);
    // v.0523 (Pack Rat: tails curl below the feet in some views): with opts.band every row view is cut to the same height band
    // of the sheet (top of the tallest view to the lowest point of any), so the views keep the sheet's scale and placement
    // instead of each being stretched to fill 640 px (a rat whose tail hangs lower would otherwise shrink in that view)
    const band = opts.band && v !== 'top', rY0 = Math.min(...tall.map(q => q.y0)), rY1 = Math.max(...tall.map(q => q.y1));
    const cw = X1 - X0 + 1, ch = Y1 - Y0 + 1, k = 640 / (band ? rY1 - rY0 : ch), o = document.createElement('canvas'); o.width = Math.round(cw * k); o.height = 640;
    const og = o.getContext('2d'); og.imageSmoothingQuality = 'high';
    if (band) og.drawImage(c, X0, Y0, cw, ch, 0, (b.y0 + Y0 - rY0) * k, o.width, ch * k); else og.drawImage(c, X0, Y0, cw, ch, 0, 0, o.width, o.height);
    await fetch('/__shot/' + prefix + v, { method: 'POST', body: o.toDataURL('image/webp', 0.9) }); out[v] = o.width;
  }
  return { key, views: vb.map(b => [b.x0, b.y0, b.x1, b.y1]), widths: out };
}

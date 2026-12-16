#!/usr/bin/env python3
"""Cuts the GM's Gemini-made unit frame (drawn on pure black) into show-unit-party / -hostile / -sel.
Usage: python3 tools/cut_gemini_frame.py source.jpg
The plate's outer edge is found from its grey rim; anything outside it (glow, the gold brackets) keeps
an alpha from its brightness, so the brackets survive and the black goes see-through.
Hostile: the cyan parts turn red (gold stays). Selected: the cyan parts turn gold.
Prints the 9-slice numbers to use in 1535-game-show-skin.js."""
import sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'skin')
a = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32)
L = a.max(axis=2)
# plate: rows/cols through the middle where the grey rim starts
mid_y, mid_x = a.shape[0] // 2, a.shape[1] // 2
row = np.where(L[mid_y] > 60)[0]; col = np.where(L[:, mid_x] > 60)[0]
x0, x1, y0, y1 = row.min(), row.max(), col.min(), col.max()
top = np.where(L[y0 + 1] > 60)[0]; top = top[(top > x0 + 40) & (top < mid_x)]; k = int(top.min() - x0)
ys, xs = np.where(L > 60); bx0, bx1, by0, by1 = xs.min(), xs.max(), ys.min(), ys.max()  # incl. brackets
M = 22
cx0, cy0, cx1, cy1 = min(x0, bx0) - M, min(y0, by0) - M, max(x1, bx1) + M, max(y1, by1) + M
crop = a[cy0:cy1 + 1, cx0:cx1 + 1]; h, w = crop.shape[:2]
mask = Image.new('L', (w, h), 0)
ox, oy = x0 - cx0, y0 - cy0; pw, ph = x1 - x0, y1 - y0
ImageDraw.Draw(mask).polygon([(ox + k, oy), (ox + pw - k, oy), (ox + pw, oy + k), (ox + pw, oy + ph - k), (ox + pw - k, oy + ph),
                              (ox + k, oy + ph), (ox, oy + ph - k), (ox, oy + k)], fill=255)
inside = np.asarray(mask.filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255
alpha = np.maximum(inside, np.clip(crop.max(axis=2) / 255 * 1.8, 0, 1))
rgb = np.clip(crop / np.maximum(alpha[..., None], 1e-3), 0, 255)


def hue_shift(rgb, target_deg, only=(150, 230), sat=1.0, val=1.0):
    f = rgb / 255; mx, mn = f.max(2), f.min(2); d = mx - mn
    s = np.where(mx > 0, d / np.maximum(mx, 1e-6), 0)
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    hh = np.where(d == 0, 0, np.where(mx == r, ((g - b) / np.maximum(d, 1e-6)) % 6, np.where(mx == g, (b - r) / np.maximum(d, 1e-6) + 2, (r - g) / np.maximum(d, 1e-6) + 4))) * 60
    sel = (hh >= only[0]) & (hh <= only[1])
    H = np.where(sel, target_deg, hh) / 60; S = np.where(sel, np.clip(s * sat, 0, 1), s); V = np.where(sel, np.clip(mx * val, 0, 1), mx)
    i = np.floor(H).astype(int) % 6; ff = H - np.floor(H)
    p, q, t = V * (1 - S), V * (1 - S * ff), V * (1 - S * (1 - ff))
    out = np.zeros_like(f)
    for n, (R, G, B) in enumerate([(V, t, p), (q, V, p), (p, V, t), (p, q, V), (t, p, V), (V, p, q)]):
        m = i == n; out[..., 0][m], out[..., 1][m], out[..., 2][m] = R[m], G[m], B[m]
    return out * 255


Hgt = 200; scale = Hgt / h; Wd = round(w * scale)
def save(col, name):
    im = Image.fromarray(np.dstack([np.clip(col, 0, 255), alpha * 255]).astype(np.uint8), 'RGBA').resize((Wd, Hgt), Image.LANCZOS)
    im.save(os.path.join(OUT, name)); print('wrote', name, Wd, 'x', Hgt)
save(rgb, 'show-unit-party.png')
save(hue_shift(rgb, 352, sat=1.15), 'show-unit-hostile.png')
save(hue_shift(rgb, 42, sat=1.2, val=1.1), 'show-unit-sel.png')
# slices: big enough to hold the gold brackets (and the chamfer)
gold = (crop[..., 0] > 150) & (crop[..., 0] > crop[..., 2] + 50)
gys, gxs = np.where(gold)
tl = gold[:h // 2, :w // 2]; ty, tx = np.where(tl)
sx = max(tx.max() + 6, ox + k + 10); sy = max(ty.max() + 6, oy + k + 10)
print(f'slice (image px): top/bottom {round(sy * scale)}  left/right {round(sx * scale)}')

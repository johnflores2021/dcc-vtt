#!/usr/bin/env python3
"""Cuts a Gemini-made button (drawn on pure black) into skin pieces: show-btn / -primary / -danger / -pressed.
Usage: python3 tools/cut_gemini_button.py source.jpg  (the glowing glow outside the plate becomes see-through)"""
import sys, os, colorsys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'skin')
src = Image.open(sys.argv[1]).convert('RGB'); a = np.asarray(src).astype(np.float32)
L = a.max(axis=2)
ys, xs = np.where(L > 80); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
# chamfer: how far in the top edge starts
top = np.where(L[y0 + 1] > 80)[0]; k = int(top.min() - x0)
M = 26  # glow margin
cx0, cy0, cx1, cy1 = x0 - M, y0 - M, x1 + M, y1 + M
crop = a[cy0:cy1 + 1, cx0:cx1 + 1]; h, w = crop.shape[:2]
mask = Image.new('L', (w, h), 0); d = ImageDraw.Draw(mask)
p = [(M + k, M), (w - M - k, M), (w - M, M + k), (w - M, h - M - k), (w - M - k, h - M), (M + k, h - M), (M, h - M - k), (M, M + k)]
d.polygon(p, fill=255); mask = mask.filter(ImageFilter.GaussianBlur(1.2))
inside = np.asarray(mask).astype(np.float32) / 255
glowA = np.clip(crop.max(axis=2) / 255 * 1.6, 0, 1)
alpha = np.maximum(inside, glowA)
rgb = np.where(alpha[..., None] > 0, crop / np.maximum(alpha[..., None], 1e-3), 0)
rgb = np.clip(rgb, 0, 255)
base = np.dstack([rgb, alpha * 255]).astype(np.uint8)
H = 172; W = round(w * H / h)
def save(arr, name):
    Image.fromarray(arr, 'RGBA').resize((W, H), Image.LANCZOS).save(os.path.join(OUT, name)); print('wrote', name, W, H)
def recolor(arr, hue, sat=1.0, val=1.0, plate=1.0):
    """move the cyan parts to another hue; plate darkens/lightens the whole thing"""
    f = arr[..., :3].astype(np.float32) / 255
    mx, mn = f.max(2), f.min(2); s = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    out = f.copy()
    v = mx
    # rebuild colour at the new hue with the same saturation/value (vectorised HSV->RGB)
    hh = np.full_like(v, hue) * 6; i = np.floor(hh).astype(int) % 6; ff = hh - np.floor(hh)
    S = np.clip(s * sat, 0, 1); V = np.clip(v * val * plate, 0, 1)
    pp, q, t = V * (1 - S), V * (1 - S * ff), V * (1 - S * (1 - ff))
    lut = [(V, t, pp), (q, V, pp), (pp, V, t), (pp, q, V), (t, pp, V), (V, pp, q)]
    for n in range(6):
        sel = i == n
        for c in range(3): out[..., c][sel] = lut[n][c][sel]
    res = arr.copy(); res[..., :3] = (np.clip(out, 0, 1) * 255).astype(np.uint8); return res
save(base, 'show-btn.png')
save(recolor(base, 40 / 360, sat=1.25, val=1.15), 'show-btn-primary.png')
save(recolor(base, 350 / 360, sat=1.2, val=1.0), 'show-btn-danger.png')
pr = base.copy(); pr[..., :3] = (pr[..., :3].astype(np.float32) * 0.7).astype(np.uint8); save(pr, 'show-btn-pressed.png')

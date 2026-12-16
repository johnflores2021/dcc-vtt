#!/usr/bin/env python3
"""Cuts the GM's Gemini-made square panel frame (drawn on pure black) into show-frame-card / -panel / -modal.
Usage: python3 tools/cut_gemini_panel.py source.jpg
The glass inside the neon line gets the gloss taken out (tiled from a plain patch in the middle), so the
part of the frame that stretches over tall panels stays even. Gold corners and glow keep a brightness alpha."""
import sys, os
import numpy as np
from PIL import Image
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'skin')
a = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32)
h0, w0 = a.shape[:2]; L = a.max(2)
cyan = (a[..., 2] > a[..., 0] + 50) & (a[..., 2] > 140)
my, mx = h0 // 2, w0 // 2
rc = np.where(cyan[my])[0]; cc = np.where(cyan[:, mx])[0]
nx0, nx1 = rc[rc < mx].max() + 6, rc[rc > mx].min() - 6     # inside the neon line
ny0, ny1 = cc[cc < my].max() + 6, cc[cc > my].min() - 6
pr = np.where(L[my] > 50)[0]; pc = np.where(L[:, mx] > 50)[0]
px0, px1, py0, py1 = pr.min(), pr.max(), pc.min(), pc.max()   # plate (grey rim)
ys, xs = np.where(L > 60); bx0, bx1, by0, by1 = xs.min(), xs.max(), ys.min(), ys.max()
# tile a plain patch over the glass (kills the gloss band); chamfered glass corners stay as drawn
P = 140; cyc0 = my - P // 2; patch = a[cyc0:cyc0 + P, mx - P // 2:mx + P // 2]
g = a.copy(); inset = 60
for y in range(ny0 + inset // 3, ny1 - inset // 3, P):
    for x in range(nx0 + inset, nx1 - inset, P):
        hh, ww = min(P, ny1 - inset // 3 - y), min(P, nx1 - inset - x)
        g[y:y + hh, x:x + ww] = patch[:hh, :ww]
M = 20
x0, y0, x1, y1 = bx0 - M, by0 - M, bx1 + M, by1 + M
crop = g[y0:y1, x0:x1]; h, w = crop.shape[:2]
from PIL import ImageDraw, ImageFilter
mk = Image.new('L', (w, h), 0); X0, Y0, X1, Y1 = px0 - x0 + 2, py0 - y0 + 2, px1 - x0 - 2, py1 - y0 - 2; k = int(0.05 * (X1 - X0))
ImageDraw.Draw(mk).polygon([(X0 + k, Y0), (X1 - k, Y0), (X1, Y0 + k), (X1, Y1 - k), (X1 - k, Y1), (X0 + k, Y1), (X0, Y1 - k), (X0, Y0 + k)], fill=255)
inside = np.asarray(mk.filter(ImageFilter.GaussianBlur(1))).astype(np.float32) / 255
alpha = np.maximum(inside, np.clip(crop.max(2) / 255 * 1.8, 0, 1))
rgb = np.clip(crop / np.maximum(alpha[..., None], 1e-3), 0, 255)
im = Image.fromarray(np.dstack([rgb, alpha * 255]).astype(np.uint8), 'RGBA')
gold = (crop[..., 0] > 150) & (crop[..., 0] > crop[..., 2] + 50)
gy, gx = np.where(gold[:h // 2, :w // 2])
corner = max(gx.max(), gy.max(), nx0 - x0 + inset, ny0 - y0 + inset // 3) + 8
for name, S in (('show-frame-card.png', 192), ('show-frame-panel.png', 256), ('show-frame-modal.png', 320)):
    im.resize((S, S), Image.LANCZOS).save(os.path.join(OUT, name))
    print('wrote', name, S, 'slice', round(corner * S / w))

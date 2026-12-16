#!/usr/bin/env python3
"""Cuts the GM's Gemini-made token base (a tilted puck drawn on pure black) into two pieces:
  show-token-base.png  the base with its neon ring turned to neutral white (so it can take any colour)
  show-token-glow.png  just the neon ring, as a white mask the app tints with each token's colour
Usage: python3 tools/cut_gemini_token.py source.jpg
Prints the numbers 1540-token-bases.js needs: hole width / image width, hole centre, tilt (hole h / w)."""
import sys, os, json
import numpy as np
from PIL import Image, ImageDraw
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'skin')
a = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32)
H0, W0 = a.shape[:2]
r, g, b = a[..., 0], a[..., 1], a[..., 2]
neon = np.clip((b - r - 30) / 90, 0, 1) * np.clip((b - 110) / 80, 0, 1)
ys, xs = np.where(neon > .5)
cx = (xs.min() + xs.max()) / 2
# hole = inside edge of the neon ring along its centre lines
cyl = int((ys.min() + ys.max()) / 2)
row = np.where(neon[cyl] > .5)[0]; hx0, hx1 = row[row < cx].max(), row[row > cx].min()
col = np.where(neon[:, int(cx)] > .5)[0]; hy0, hy1 = col[col < cyl].max(), col[col > cyl].min()
hcx, hcy, hw, hh = (hx0 + hx1) / 2, (hy0 + hy1) / 2, hx1 - hx0, hy1 - hy0
# body: everything not reachable from the corners through near-black
L = a.max(2); solid = Image.fromarray(((L > 12) * 255).astype(np.uint8)).copy()  # low: the lower wall is very dark (~25-40)
ImageDraw.floodfill(solid, (0, 0), 128)
from PIL import ImageFilter
inside = np.asarray(Image.fromarray(((np.asarray(solid) != 128) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(1.5))).astype(np.float32) / 255
alpha = np.maximum(inside, np.clip((L - 28) / 110, 0, 1))
ys, xs = np.where(alpha > .05); M = 10
x0, x1, y0, y1 = max(0, xs.min() - M), min(W0, xs.max() + M), max(0, ys.min() - M), min(H0, ys.max() + M)
rgb = a.copy()
# neutralise the ring: neon pixels -> their brightness in grey (the glow layer brings the colour back)
grey = a.mean(2, keepdims=True) * 0.55
rgb = rgb * (1 - neon[..., None]) + grey * neon[..., None]
S = 256 / (x1 - x0)
def out(arr, al, name):
    im = Image.fromarray(np.dstack([np.clip(arr, 0, 255), np.clip(al, 0, 1) * 255]).astype(np.uint8)[y0:y1, x0:x1], 'RGBA')
    im = im.resize((256, round((y1 - y0) * S)), Image.LANCZOS); im.save(os.path.join(OUT, name)); return im.size
size = out(rgb / np.maximum(alpha[..., None], 1e-3), alpha, 'show-token-base.png')
glowA = np.clip(neon * 1.2, 0, 1)
out(np.full_like(a, 255), glowA, 'show-token-glow.png')
info = {'img_h_over_w': round(size[1] / size[0], 4), 'hole_w': round(hw / (x1 - x0), 4),
        'hole_cx': round((hcx - x0) / (x1 - x0), 4), 'hole_cy': round((hcy - y0) / (x1 - x0), 4), 'tilt': round(hh / hw, 4)}
print(json.dumps(info))

# ---- friend / foe versions: the gold clamps and studs turn blue (crawlers) or red (Mobs), shading kept ----
def hue_shift(rgb, target_deg, only=(20, 70), sat=1.0, val=1.0):
    f = rgb / 255; mx, mn = f.max(2), f.min(2); d = mx - mn
    s = np.where(mx > 0, d / np.maximum(mx, 1e-6), 0)
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    hh = np.where(d == 0, 0, np.where(mx == r, ((g - b) / np.maximum(d, 1e-6)) % 6, np.where(mx == g, (b - r) / np.maximum(d, 1e-6) + 2, (r - g) / np.maximum(d, 1e-6) + 4))) * 60
    sel = (hh >= only[0]) & (hh <= only[1]) & (s > .18)
    H = np.where(sel, target_deg, hh) / 60; S = np.where(sel, np.clip(s * sat, 0, 1), s); V = np.where(sel, np.clip(mx * val, 0, 1), mx)
    i = np.floor(H).astype(int) % 6; ff = H - np.floor(H)
    p, q, t = V * (1 - S), V * (1 - S * ff), V * (1 - S * (1 - ff))
    out = np.zeros_like(f)
    for n, (R, G, B) in enumerate([(V, t, p), (q, V, p), (p, V, t), (p, q, V), (t, p, V), (V, p, q)]):
        m = i == n; out[..., 0][m], out[..., 1][m], out[..., 2][m] = R[m], G[m], B[m]
    return out * 255
base = rgb / np.maximum(alpha[..., None], 1e-3)
out(hue_shift(base, 212, sat=1.35, val=1.0), alpha, 'show-token-base-friend.png')
out(hue_shift(base, 356, sat=1.45, val=0.95), alpha, 'show-token-base-foe.png')
print('wrote show-token-base-friend.png, show-token-base-foe.png')

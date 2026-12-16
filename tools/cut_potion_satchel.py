#!/usr/bin/env python3
"""Builds the Potion Satchel art from the GM's two Gemini images (same bag, with and without bottles):
  assets/gear/potion-satchel.png         the full bag (header art when the app can't draw slots)
  assets/gear/potion-satchel-empty.png   the bag with no bottles (what the deck draws first)
  assets/gear/satchel/s<slot>-<kind>.png one layer per slot and potion kind: just that painted bottle, liquid recoloured
Each bottle layer is the pixels that differ between the two images inside that bottle's box, so anything in front of a
bottle (the side loop's strap, the blue bottle in front of the red one) stays in front.
Slots: 1 blue (front of the opening) · 2 red (behind it) · 3 green (side loop) · 4 purple (peeking out the back).
Usage: python3 tools/cut_potion_satchel.py full.png empty.png"""
import sys, os, colorsys
import numpy as np
from PIL import Image, ImageFilter
ROOT = os.path.join(os.path.dirname(__file__), '..'); GEAR = os.path.join(ROOT, 'assets', 'gear'); os.makedirs(os.path.join(GEAR, 'satchel'), exist_ok=True)
full = np.asarray(Image.open(sys.argv[1]).convert('RGBA')).astype(np.float32)
empty = np.asarray(Image.open(sys.argv[2]).convert('RGBA')).astype(np.float32)
# one framing for everything: the full image's bounding box, fitted to 512 with a 12 px margin (as before)
A = Image.fromarray(full.astype(np.uint8), 'RGBA').getchannel('A').point(lambda v: 255 if v > 8 else 0); bx = A.getbbox()
S, pad = 512, 12; k = (S - 2 * pad) / max(bx[2] - bx[0], bx[3] - bx[1])
def frame(arr):
    im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGBA').crop(bx)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    out = Image.new('RGBA', (S, S), (0, 0, 0, 0)); out.paste(im, ((S - im.width) // 2, (S - im.height) // 2), im); return out
frame(full).save(os.path.join(GEAR, 'potion-satchel.png'))
frame(empty).save(os.path.join(GEAR, 'potion-satchel-empty.png'))
diff = (np.abs(full[..., :3] - empty[..., :3]).sum(2) > 60) & (full[..., 3] > 200)
H, W = diff.shape
# bottle boxes in the 2048 source (x0, y0, x1, y1) and the liquid's hue in the drawing
SLOTS = [(1, (590, 380, 880, 840), 225), (2, (360, 360, 590, 840), 0), (3, (400, 1020, 800, 1720), 120), (4, (1120, 260, 1440, 540), 280)]
KINDS = {'heal': 2, 'mana': 222, 'cure': 128, 'stat': 45, 'skill': 172, 'other': 318}
def hues(rgb):
    f = rgb / 255; mx, mn = f.max(2), f.min(2); d = mx - mn; r, g, b = f[..., 0], f[..., 1], f[..., 2]
    h = np.where(d == 0, 0, np.where(mx == r, ((g - b) / np.maximum(d, 1e-6)) % 6, np.where(mx == g, (b - r) / np.maximum(d, 1e-6) + 2, (r - g) / np.maximum(d, 1e-6) + 4))) * 60
    return h, np.where(mx > 0, d / np.maximum(mx, 1e-6), 0), mx
def hsv2rgb(h, s, v):
    h = (h % 360) / 60; i = np.floor(h).astype(int) % 6; f = h - np.floor(h); p, q, t = v * (1 - s), v * (1 - s * f), v * (1 - s * (1 - f))
    out = np.zeros(h.shape + (3,))
    for n, (R, G, B) in enumerate([(v, t, p), (q, v, p), (p, v, t), (p, q, v), (t, p, v), (v, p, q)]):
        m = i == n; out[..., 0][m], out[..., 1][m], out[..., 2][m] = R[m], G[m], B[m]
    return out * 255
h, s, v = hues(full[..., :3])
# the red (slot 2) and blue (slot 1) bottles overlap: split that area by colour, not by a straight line
ov = np.zeros((H, W), bool); ov[360:840, 360:880] = True
near = lambda c, tol: (np.abs(((h - c + 180) % 360) - 180) < tol) & (s > .35)
redish, blueish = near(0, 22), near(225, 40)
xx = np.arange(W)[None, :].repeat(H, 0)
to2 = ov & diff & (redish | ((xx < 590) & ~blueish)); to1 = ov & diff & ~to2
for slot, (x0, y0, x1, y1), src in SLOTS:
    m = np.zeros((H, W), bool); m[y0:y1, x0:x1] = diff[y0:y1, x0:x1]
    if slot == 1: m = to1
    if slot == 2: m = to2
    mk = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255
    dh = np.abs(((h - src + 180) % 360) - 180); liquid = (dh < (16 if src == 0 else 34)) & (s > (.42 if src == 0 else .3)) & m
    for kind, tgt in KINDS.items():
        rgb = full[..., :3].copy()
        nh = np.where(liquid, h + (tgt - src), h); ns = np.where(liquid & (kind in ('stat', 'heal')), np.minimum(1, s * (1.45 if kind == 'heal' else 1.1)), s)
        nv = np.where(liquid & (kind == 'heal'), v * .88, v)
        rgb[liquid] = hsv2rgb(nh, ns, nv)[liquid]
        frame(np.dstack([rgb, full[..., 3] * mk])).save(os.path.join(GEAR, 'satchel', f's{slot}-{kind}.png'))
print('wrote satchel art')

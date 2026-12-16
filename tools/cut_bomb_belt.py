#!/usr/bin/env python3
"""Cuts one bomb per pouch out of a Gemini edit of the Bomb Belt (the empty belt with a bomb added in each of the 4 pouches).
Usage: python3 tools/cut_bomb_belt.py <type> loaded.png      type: round | stick | goblin | pipe | can
Writes assets/gear/belt/s<slot>-<type>.png (512 x 512, just that bomb; the app draws the pouch fronts back over it).
The loaded image is fitted onto the empty belt (assets/gear/bomb-belt.png) by their bounding boxes, then each bomb is the
part that differs from the empty belt inside its pouch box, with gaps closed and holes filled so dark bombs come out whole."""
import sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
ROOT = os.path.join(os.path.dirname(__file__), '..'); OUT = os.path.join(ROOT, 'assets', 'gear', 'belt'); os.makedirs(OUT, exist_ok=True)
kind, src = sys.argv[1], sys.argv[2]
empty = Image.open(os.path.join(ROOT, 'assets', 'gear', 'bomb-belt.png')).convert('RGBA')
box = lambda im: im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
eb = box(empty); full = Image.open(src).convert('RGBA'); fb = box(full)
fit = full.crop(fb).resize((eb[2] - eb[0], eb[3] - eb[1]), Image.LANCZOS)
loaded = Image.new('RGBA', (512, 512), (0, 0, 0, 0)); loaded.paste(fit, (eb[0], eb[1]), fit)
E, L = np.asarray(empty).astype(int), np.asarray(loaded).astype(int)
diff = (np.abs(E[..., :3] - L[..., :3]).sum(2) > 45) & (L[..., 3] > 160)
POUCH = [(68, 178, 158, 318), (160, 178, 250, 325), (252, 178, 350, 318), (352, 172, 450, 312)]  # x0, y0, x1, y1
for s, (x0, y0, x1, y1) in enumerate(POUCH, 1):
    m = np.zeros((512, 512), np.uint8); m[y0:y1, x0:x1] = diff[y0:y1, x0:x1] * 255
    im = Image.fromarray(m).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(7))  # close gaps
    # fill holes: anything inside the box not reachable from the box edge through background
    fill = im.crop((x0 - 1, y0 - 1, x1 + 1, y1 + 1)).copy(); ImageDraw.floodfill(fill, (0, 0), 128)
    f = np.asarray(fill); solid = np.zeros((512, 512), np.uint8); solid[y0 - 1:y1 + 1, x0 - 1:x1 + 1] = np.where(f == 128, 0, 255)
    a = np.asarray(Image.fromarray(solid).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255
    layer = L.copy().astype(np.float32); layer[..., 3] = layer[..., 3] * a
    Image.fromarray(layer.astype(np.uint8), 'RGBA').save(os.path.join(OUT, f's{s}-{kind}.png'))
print('wrote', [f's{s}-{kind}.png' for s in range(1, 5)])

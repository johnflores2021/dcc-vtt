#!/usr/bin/env python3
"""Cut a Gemini 3D wall sheet into wall faces for the 🧊 2.5D board.

Usage:  python tools/cut_wall3d.py SHEET THEME
Writes: assets/tiles/THEME/wall3d_{stone,bars,breach,alcove,rings}.webp

v.0482 (GM request): the GM's sheet shows five square stone wall panels (one wall face = one square) side by side on white, each labelled underneath:
  01 standard stone, 02 iron bars into darkness, 03 broken stone and breach, 04 arched alcove, 05 iron rings and reinforced.
The panels are found as the five biggest non-white blobs (the labels are too small to count), taken left to right, and
trimmed to their solid rectangle.
"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

NAMES = ['stone', 'bars', 'breach', 'alcove', 'rings']


def cut(sheet, theme):
    a = np.asarray(Image.open(sheet).convert('RGB'))
    ink = a.min(axis=2) < 225
    lab, n = ndimage.label(ndimage.binary_dilation(ink, iterations=4))
    boxes = sorted(ndimage.find_objects(lab), key=lambda s: -(s[0].stop - s[0].start) * (s[1].stop - s[1].start))[:5]
    boxes = sorted(boxes, key=lambda s: s[1].start)
    out = os.path.join('assets', 'tiles', theme); os.makedirs(out, exist_ok=True)
    for name, s in zip(NAMES, boxes):
        c = a[s[0], s[1]]; m = c.min(axis=2) < 225
        cols = np.where(m.mean(axis=0) >= 0.95)[0]; rows = np.where(m[:, cols[0]:cols[-1] + 1].mean(axis=1) >= 0.95)[0]
        c = c[rows[0] + 2:rows[-1] - 1, cols[0] + 2:cols[-1] - 1]  # a hair inside, so no white rim
        im = Image.fromarray(c); k = min(1.0, 512 / max(im.size))
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        p = os.path.join(out, f'wall3d_{name}.webp'); im.save(p, quality=88); print(p, im.size)


if __name__ == '__main__':
    if len(sys.argv) != 3: sys.exit(__doc__)
    cut(sys.argv[1], sys.argv[2])

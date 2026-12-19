#!/usr/bin/env python3
"""Cut a Gemini token-base sheet into the tops and rims of the 🧊 2.5D board's token bases.

Usage:  python tools/cut_base3d.py SHEET THEME
Writes: assets/tiles/THEME/base3d_{stone,wood,runes,grate}_{top,rim}.webp

v.0486 (GM request): the GM's sheet has four round bases in a row (01 carved stone, 02 iron-bound wood, 03 ancient runes,
04 iron grate), each with its matching rim strip underneath (RIM 01-04), labels under each. Discs are the four big round
blobs
(top row), rims the four wide flat ones (bottom row), each read left to right. A disc is cropped to its square and everything
outside the circle made see-through; a rim is trimmed to its solid strip.
"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

NAMES = ['stone', 'wood', 'runes', 'grate']


def cut(sheet, theme):
    a = np.asarray(Image.open(sheet).convert('RGB'))
    lab, n = ndimage.label(ndimage.binary_dilation(a.min(axis=2) < 225, iterations=4))
    objs = sorted(ndimage.find_objects(lab), key=lambda s: -(s[0].stop - s[0].start) * (s[1].stop - s[1].start))[:8]
    wh = lambda s: ((s[1].stop - s[1].start), (s[0].stop - s[0].start))
    discs = sorted([s for s in objs if wh(s)[0] / wh(s)[1] < 1.4], key=lambda s: s[1].start)
    rims = sorted([s for s in objs if wh(s)[0] / wh(s)[1] >= 1.4], key=lambda s: s[1].start)
    assert len(discs) == 4 and len(rims) == 4, (len(discs), len(rims))
    out = os.path.join('assets', 'tiles', theme); os.makedirs(out, exist_ok=True)
    for name, s in zip(NAMES, discs):
        c = a[s[0], s[1]]; m = c.min(axis=2) < 225
        ys, xs = np.where(m); cy, cx = (ys.min() + ys.max()) / 2, (xs.min() + xs.max()) / 2
        r = min(ys.max() - ys.min(), xs.max() - xs.min()) / 2
        y0, x0 = int(round(cy - r)), int(round(cx - r)); size = int(round(2 * r))
        sq = c[max(0, y0):y0 + size, max(0, x0):x0 + size]
        h, w = sq.shape[:2]; yy, xx = np.mgrid[0:h, 0:w]
        d = np.hypot(yy - h / 2 + 0.5, xx - w / 2 + 0.5)
        alpha = np.clip((min(h, w) / 2 - 1.5 - d) * 255, 0, 255).astype(np.uint8)  # soft 1 px edge
        im = Image.fromarray(np.dstack([sq, alpha]), 'RGBA').resize((512, 512), Image.LANCZOS)
        p = os.path.join(out, f'base3d_{name}_top.webp'); im.save(p, quality=90); print(p, im.size)
    for name, s in zip(NAMES, rims):
        c = a[s[0], s[1]]; m = c.min(axis=2) < 225
        cols = np.where(m.mean(axis=0) >= 0.9)[0]; rows = np.where(m[:, cols[0]:cols[-1] + 1].mean(axis=1) >= 0.9)[0]
        c = c[rows[0] + 2:rows[-1] - 1, cols[0] + 6:cols[-1] - 5]  # cut the rounded ends off, so it repeats around the base
        im = Image.fromarray(c); k = min(1.0, 512 / im.width); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        p = os.path.join(out, f'base3d_{name}_rim.webp'); im.save(p, quality=88); print(p, im.size)


if __name__ == '__main__':
    if len(sys.argv) != 3: sys.exit(__doc__)
    cut(sys.argv[1], sys.argv[2])

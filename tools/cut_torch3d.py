#!/usr/bin/env python3
"""Cut a Gemini 3D wall-torch sheet into the six faces of the torch box for the 🧊 2.5D board.

Usage:  python tools/cut_torch3d.py SHEET THEME [--all]
Writes: assets/tiles/THEME/torch3d_front.webp, torch3d_back.webp, torch3d_left.webp, torch3d_right.webp,
        torch3d_top.webp, torch3d_bottom.webp

v.0499: the built torch uses only torch3d_back (the plank with its iron plate, on the wall; its bare wood also wraps the handle).
The other five faces were for a first box version that the GM dropped; pass --all to write them too.

The GM's sheet (assets/skin/source/gemini-torch3d.webp) shows six skins on flat magenta in two rows,
each with a white label above it: FRONT, BACK, LEFT SIDE on top; RIGHT SIDE, TOP, BOTTOM below (and a small 3D-cube
reference in the corner). The six skins are the six biggest blobs; the labels and the cube are smaller. The box is as wide
as the TOP skin, as tall as the BACK skin and DEPTH deep (a middle way: the side skins are drawn deeper than the square top).
FRONT: the torch, centred in a box-wide frame over the back skin's rows. BACK: centred box-wide (the bracket tabs past the
plank are trimmed). LEFT/RIGHT: their full width squeezed to DEPTH, over the back skin's rows (RIGHT: bottom-aligned).
TOP/BOTTOM: stretched to box width x DEPTH. Magenta is keyed out and its tint taken out of the edge colours.
The faces in v.0499 were cut with this same recipe in the browser (this machine had no Python); this script was written to
match it and has not been run yet.
"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

DEPTH = 232  # px, see above
ALL = '--all' in sys.argv


def key(a):
    """1 where the pixel is magenta, 0 where it's art, soft in between."""
    r, g, b = a[..., 0].astype(int), a[..., 1].astype(int), a[..., 2].astype(int)
    return np.clip((np.minimum(r, b) - g - 40) / 110.0, 0, 1)


def keyed(a):
    """RGBA with magenta see-through and the magenta tint taken out of edge colours."""
    a = a.astype(int); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    spill = np.maximum(0, np.minimum(r, b) - g)
    out = np.dstack([r - spill, g, b - spill, np.round(255 * (1 - key(a)))]).clip(0, 255).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


def cut(sheet, theme):
    a = np.asarray(Image.open(sheet).convert('RGB'))
    art = key(a) < 0.5
    lab, n = ndimage.label(ndimage.binary_dilation(art, iterations=4))
    boxes = sorted(ndimage.find_objects(lab), key=lambda s: -(s[0].stop - s[0].start) * (s[1].stop - s[1].start))[:6]
    mid = a.shape[0] / 2
    rows = [sorted([s for s in boxes if (s[0].start + s[0].stop) / 2 < mid], key=lambda s: s[1].start),
            sorted([s for s in boxes if (s[0].start + s[0].stop) / 2 >= mid], key=lambda s: s[1].start)]
    if len(rows[0]) != 3 or len(rows[1]) != 3: sys.exit('expected three skins in each row')

    def tight(s):  # the blob's box without the dilation margin: rows/columns with at least 3 art pixels
        m = art[s]; ys = np.where(m.sum(axis=1) >= 3)[0]; xs = np.where(m.sum(axis=0) >= 3)[0]
        return s[1].start + xs[0], s[0].start + ys[0], s[1].start + xs[-1] + 1, s[0].start + ys[-1] + 1
    front, back, left = map(tight, rows[0]); right, top, bottom = map(tight, rows[1])
    W, y0, y1 = top[2] - top[0], back[1], back[3]; H = y1 - y0
    cx = lambda b: (b[0] + b[2]) // 2
    crops = {
        'front': ((cx(front) - W // 2, y0, cx(front) - W // 2 + W, y1), (W, H)),
        'back': ((cx(back) - W // 2, y0, cx(back) - W // 2 + W, y1), (W, H)),
        'left': ((left[0], y0, left[2], y1), (DEPTH, H)),
        'right': ((right[0], right[3] - H + 2, right[2], right[3]), (DEPTH, H)),  # 2 px short: the label sits just above
        'top': (top, (W, DEPTH)),
        'bottom': (bottom, (W, DEPTH)),
    }
    out = os.path.join('assets', 'tiles', theme); os.makedirs(out, exist_ok=True)
    img = Image.fromarray(a)
    for name, (box, size) in crops.items():
        if name != 'back' and not ALL: continue
        face = img.crop(box).resize(size, Image.LANCZOS)
        im = keyed(np.asarray(face))
        p = os.path.join(out, f'torch3d_{name}.webp'); im.save(p, quality=90); print(p, im.size)


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if a != '--all']
    if len(args) != 2: sys.exit(__doc__)
    cut(args[0], args[1])

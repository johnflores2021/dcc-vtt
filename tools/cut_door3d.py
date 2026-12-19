#!/usr/bin/env python3
"""Cut a Gemini 3D door sheet into the five faces of a door panel for the 🧊 2.5D board.

Usage:  python tools/cut_door3d.py SHEET THEME
Writes: assets/tiles/THEME/door3d_front.webp, door3d_back.webp, door3d_left.webp, door3d_right.webp, door3d_top.webp

v.0480 (GM request): the GM's sheet shows one door laid out flat on white: TOP EDGE above, then LEFT EDGE, FRONT FACE,
BACK FACE and RIGHT EDGE in a row, each with a text label under it. The pieces are found as the big non-white blobs (the
labels are too small to count) and told apart by shape and place: the widest short one is the top edge, the two big ones are
the front (left) and back (right), the two thin tall ones are the left and right edges. Each piece is trimmed to its solid
body: hinge knuckles, latches and lock hooks that stick out past the wood are cut off, so every face fills its side of the
door panel with no white or see-through gaps.
"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage


def solid(a, cov=0.6):
    """Trim rows/columns where the piece covers less than `cov` of the span (things sticking out past the body)."""
    m = a.min(axis=2) < 225
    cols = np.where(m.mean(axis=0) >= cov)[0]; m2 = m[:, cols[0]:cols[-1] + 1]  # columns first, then rows within them
    rows = np.where(m2.mean(axis=1) >= 0.6)[0]
    return a[rows[0]:rows[-1] + 1, cols[0]:cols[-1] + 1]


def cut(sheet, theme):
    a = np.asarray(Image.open(sheet).convert('RGB'))
    ink = a.min(axis=2) < 225
    lab, n = ndimage.label(ndimage.binary_dilation(ink, iterations=6))
    boxes = [s for s in ndimage.find_objects(lab)]
    boxes = sorted(boxes, key=lambda s: -(s[0].stop - s[0].start) * (s[1].stop - s[1].start))[:5]
    info = [dict(s=s, w=s[1].stop - s[1].start, h=s[0].stop - s[0].start, x=s[1].start) for s in boxes]
    top = max(info, key=lambda d: d['w'] / d['h']); info.remove(top)
    faces = sorted(sorted(info, key=lambda d: -d['w'])[:2], key=lambda d: d['x'])
    edges = sorted([d for d in info if d not in faces], key=lambda d: d['x'])
    parts = {'top': top, 'front': faces[0], 'back': faces[1], 'left': edges[0], 'right': edges[1]}
    out = os.path.join('assets', 'tiles', theme); os.makedirs(out, exist_ok=True)
    for name, d in parts.items():
        s = d['s']; crop = solid(a[s[0], s[1]], 0.9 if name in ('left', 'right') else 0.6) # the thin edges: trim harder
        im = Image.fromarray(crop)
        # keep the files light: faces at most 512 px tall (top edge at most 512 wide)
        k = min(1.0, 512 / max(im.size)); im = im.resize((max(8, round(im.width * k)), max(8, round(im.height * k))), Image.LANCZOS)
        p = os.path.join(out, f'door3d_{name}.webp'); im.save(p, quality=88); print(p, im.size)


if __name__ == '__main__':
    if len(sys.argv) != 3: sys.exit(__doc__)
    cut(sys.argv[1], sys.argv[2])

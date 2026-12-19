#!/usr/bin/env python3
"""Cut a Gemini chest sheet into the pieces of a 3D chest for the 🧊 2.5D board.

Usage:  python tools/cut_chest3d.py SHEET THEME
Writes: assets/tiles/THEME/chest3d_{lid,lidL,lidR,front,back,left,right,bottom}.webp

v.0494 (GM request): the GM's sheet shows one chest laid out flat on white, labelled underneath:
  row 1: CURVED TOP LID (UNROLLED), LEFT LID SIDE (HALF-CIRCLE), RIGHT LID SIDE (HALF-CIRCLE)
  row 2: FRONT FACE, BACK FACE
  row 3: LEFT SIDE (BODY), RIGHT SIDE (BODY), BOTTOM FACE
Pieces are the eight biggest blobs, grouped into rows by height on the sheet and read left to right. Rectangles are trimmed to
their solid body; the half-circles keep their shape with everything outside it see-through.
"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

ORDER = [['lid', 'lidL', 'lidR'], ['front', 'back'], ['left', 'right', 'bottom']]


def cut(sheet, theme):
    a = np.asarray(Image.open(sheet).convert('RGB')).astype(np.int16)
    mn, mx = a.min(axis=2), a.max(axis=2)
    light = (mn > 200) & (mx - mn < 25)
    lab, n = ndimage.label(light)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    fg = ~np.isin(lab, list(edge)); fg = ndimage.binary_opening(fg, iterations=2)
    blob, n = ndimage.label(fg)
    objs = sorted(ndimage.find_objects(blob), key=lambda s: -(s[0].stop - s[0].start) * (s[1].stop - s[1].start))[:8]
    objs.sort(key=lambda s: s[0].start)
    rows, cur = [], [objs[0]]
    for s in objs[1:]:
        if s[0].start - cur[0][0].start > 0.12 * a.shape[0]: rows.append(cur); cur = [s]
        else: cur.append(s)
    rows.append(cur)
    assert [len(r) for r in rows] == [3, 2, 3], [len(r) for r in rows]
    out = os.path.join('assets', 'tiles', theme); os.makedirs(out, exist_ok=True)
    for names, row in zip(ORDER, rows):
        for name, s in zip(names, sorted(row, key=lambda s: s[1].start)):
            c, m = a[s].astype(np.uint8), fg[s]
            if name in ('lidL', 'lidR'):  # keep the half-circle shape
                alpha = (ndimage.gaussian_filter(m.astype(np.float32), 0.7) * 255).clip(0, 255).astype(np.uint8)
                im = Image.fromarray(np.dstack([c, alpha]), 'RGBA')
            else:
                cols = np.where(m.mean(axis=0) >= 0.9)[0]; rr = np.where(m[:, cols[0]:cols[-1] + 1].mean(axis=1) >= 0.9)[0]
                im = Image.fromarray(c[rr[0] + 2:rr[-1] - 1, cols[0] + 2:cols[-1] - 1])
            k = min(1.0, 512 / max(im.size)); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
            p = os.path.join(out, f'chest3d_{name}.webp'); im.save(p, quality=88); print(p, im.size)


if __name__ == '__main__':
    if len(sys.argv) != 3: sys.exit(__doc__)
    cut(sys.argv[1], sys.argv[2])

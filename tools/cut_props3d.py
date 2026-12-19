#!/usr/bin/env python3
"""Cut a Gemini crates/barrel/keg sheet into textures for the 🧊 2.5D board's props.

Usage:  python tools/cut_props3d.py SHEET THEME
Writes: assets/tiles/THEME/prop3d_{crate_side,crate_top,crate_iron,barrel_lid,barrel_side,keg_end,keg_side}.webp

v.0495 (GM request): the GM's sheet, on flat magenta, labelled underneath:
  row 1: CRATE 01 - SIDE, CRATE 01 - TOP, CRATE 02 - IRON-BOUND
  row 2: BARREL LID (round), BARREL SIDE (UNROLLED), KEG END (round), KEG SIDE (UNROLLED)
Pieces are the seven biggest blobs (the title and labels are small letters), grouped into rows and read left to right. The
background colour is read from the sheet's border and keyed out; round pieces keep their circle with see-through corners,
square ones are trimmed to their solid body.
"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

ORDER = [['crate_side', 'crate_top', 'crate_iron'], ['barrel_lid', 'barrel_side', 'keg_end', 'keg_side']]
ROUND = {'barrel_lid', 'keg_end'}


def cut(sheet, theme):
    a = np.asarray(Image.open(sheet).convert('RGB')).astype(np.int16)
    border = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]]); key = np.median(border, axis=0)
    bgc = np.sqrt(((a - key) ** 2).sum(axis=2)) < 110
    lab, n = ndimage.label(bgc)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    fg = ndimage.binary_opening(~np.isin(lab, list(edge)), iterations=2)
    blob, n = ndimage.label(fg)
    objs = sorted(ndimage.find_objects(blob), key=lambda s: -(s[0].stop - s[0].start) * (s[1].stop - s[1].start))[:7]
    objs.sort(key=lambda s: s[0].start)
    rows, cur = [], [objs[0]]
    for s in objs[1:]:
        if s[0].start - cur[0][0].start > 0.15 * a.shape[0]: rows.append(cur); cur = [s]
        else: cur.append(s)
    rows.append(cur)
    assert [len(r) for r in rows] == [3, 4], [len(r) for r in rows]
    out = os.path.join('assets', 'tiles', theme); os.makedirs(out, exist_ok=True)
    for names, row in zip(ORDER, rows):
        for name, s in zip(names, sorted(row, key=lambda s: s[1].start)):
            c, m = a[s].astype(np.uint8), fg[s]
            if name in ROUND:
                h, w = m.shape; yy, xx = np.mgrid[0:h, 0:w]; R = min(h, w) / 2 * 0.965  # a hair inside the rim, so no key colour shows
                alpha = np.clip((R - np.hypot(yy - h / 2 + .5, xx - w / 2 + .5)) * 255, 0, 255).astype(np.uint8)
                im = Image.fromarray(np.dstack([c, alpha]), 'RGBA')
            else:
                cols = np.where(m.mean(axis=0) >= 0.95)[0]; rr = np.where(m[:, cols[0]:cols[-1] + 1].mean(axis=1) >= 0.95)[0]
                im = Image.fromarray(c[rr[0] + 2:rr[-1] - 1, cols[0] + 2:cols[-1] - 1])
            k = min(1.0, 512 / max(im.size)); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
            p = os.path.join(out, f'prop3d_{name}.webp'); im.save(p, quality=88); print(p, im.size)


if __name__ == '__main__':
    if len(sys.argv) != 3: sys.exit(__doc__)
    cut(sys.argv[1], sys.argv[2])

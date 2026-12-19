#!/usr/bin/env python3
"""Cut a Gemini crates/barrel/keg sheet into textures for the 🧊 2.5D board's props.

Usage:  python tools/cut_props3d.py SHEET THEME [--pillars]
Writes: assets/tiles/THEME/prop3d_{crate_side,crate_top,crate_iron,barrel_lid,barrel_side,keg_end,keg_side}.webp
   or, with --pillars: prop3d_{sq_cap,sq_shaft,bsq_shaft,bsq_core,rnd_cap,rnd_shaft,brnd_core,brnd_shaft}.webp

v.0495 (GM request): the GM's sheet, on flat magenta, labelled underneath:
  row 1: CRATE 01 - SIDE, CRATE 01 - TOP, CRATE 02 - IRON-BOUND
  row 2: BARREL LID (round), BARREL SIDE (UNROLLED), KEG END (round), KEG SIDE (UNROLLED)
v.0496 (GM request): --pillars reads the columns sheet the same way:
  row 1: SQUARE PILLAR - CAP, SQUARE PILLAR - SHAFT, BROKEN SQUARE - SHAFT (jagged top), BROKEN SQUARE - CORE
  row 2: ROUND COLUMN - CAP (round), ROUND COLUMN - SHAFT (UNROLLED), BROKEN ROUND - CORE (round), BROKEN ROUND - SHAFT (UNROLLED, jagged)
The jagged broken shafts keep their outline: above the break is see-through.
Pieces are the seven (eight) biggest blobs (the title and labels are small letters), grouped into rows and read left to right. The
background colour is read from the sheet's border and keyed out; round pieces keep their circle with see-through corners,
square ones are trimmed to their solid body.
"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

ORDER = [['crate_side', 'crate_top', 'crate_iron'], ['barrel_lid', 'barrel_side', 'keg_end', 'keg_side']]
PILLARS = [['sq_cap', 'sq_shaft', 'bsq_shaft', 'bsq_core'], ['rnd_cap', 'rnd_shaft', 'brnd_core', 'brnd_shaft']]
ROUND = {'barrel_lid', 'keg_end', 'rnd_cap', 'brnd_core'}
JAGGED = {'bsq_shaft', 'brnd_shaft'}


def cut(sheet, theme, order=ORDER):
    a = np.asarray(Image.open(sheet).convert('RGB')).astype(np.int16)
    border = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]]); key = np.median(border, axis=0)
    bgc = np.sqrt(((a - key) ** 2).sum(axis=2)) < 110
    lab, n = ndimage.label(bgc)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    fg = ndimage.binary_opening(~np.isin(lab, list(edge)), iterations=2)
    blob, n = ndimage.label(fg)
    objs = sorted(ndimage.find_objects(blob), key=lambda s: -(s[0].stop - s[0].start) * (s[1].stop - s[1].start))[:sum(map(len, order))]
    objs.sort(key=lambda s: s[0].start)
    rows, cur = [], [objs[0]]
    for s in objs[1:]:
        if s[0].start - cur[0][0].start > 0.15 * a.shape[0]: rows.append(cur); cur = [s]
        else: cur.append(s)
    rows.append(cur)
    assert [len(r) for r in rows] == [len(o) for o in order], [len(r) for r in rows]
    out = os.path.join('assets', 'tiles', theme); os.makedirs(out, exist_ok=True)
    for names, row in zip(order, rows):
        for name, s in zip(names, sorted(row, key=lambda s: s[1].start)):
            c, m = a[s].astype(np.uint8), fg[s]
            if name in JAGGED:  # keep the broken outline: the bottom edge is solid, above the break is see-through
                cols = np.where(m[-20:].mean(axis=0) >= 0.9)[0]; c, m = c[:, cols[0] + 2:cols[-1] - 1], m[:, cols[0] + 2:cols[-1] - 1]
                rows_ = np.where(m.any(axis=1))[0]; c, m = c[rows_[0]:rows_[-1] - 1], m[rows_[0]:rows_[-1] - 1]
                alpha = (ndimage.gaussian_filter(m.astype(np.float32), 0.7) * 255).clip(0, 255).astype(np.uint8)
                im = Image.fromarray(np.dstack([c, alpha]), 'RGBA')
            elif name in ROUND:
                h, w = m.shape; yy, xx = np.mgrid[0:h, 0:w]; R = min(h, w) / 2 * 0.965  # a hair inside the rim, so no key colour shows
                alpha = np.clip((R - np.hypot(yy - h / 2 + .5, xx - w / 2 + .5)) * 255, 0, 255).astype(np.uint8)
                im = Image.fromarray(np.dstack([c, alpha]), 'RGBA')
            else:
                cols = np.where(m.mean(axis=0) >= 0.95)[0]; rr = np.where(m[:, cols[0]:cols[-1] + 1].mean(axis=1) >= 0.95)[0]
                im = Image.fromarray(c[rr[0] + 2:rr[-1] - 1, cols[0] + 2:cols[-1] - 1])
            k = min(1.0, 512 / max(im.size)); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
            p = os.path.join(out, f'prop3d_{name}.webp'); im.save(p, quality=88); print(p, im.size)


if __name__ == '__main__':
    args = [x for x in sys.argv[1:] if x != '--pillars']
    if len(args) != 2: sys.exit(__doc__)
    cut(args[0], args[1], PILLARS if '--pillars' in sys.argv else ORDER)

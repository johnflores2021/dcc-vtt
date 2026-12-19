#!/usr/bin/env python3
"""Cut a Gemini character sheet into a standing figure for the 🧊 2.5D board.

Usage:  python tools/cut_figure.py SHEET NAME [--8]
Writes: assets/figures/NAME/{front,side,back}.webp (or, with --8, the eight directions s,se,e,ne,n,nw,w,sw)
        and adds NAME to assets/figures/manifest.json

v.0487 (GM request: "model Cody"): the GM's sheet shows a character on white, FRONT VIEW, SIDE PROFILE and BACK VIEW left to
right (props such as a staff may follow on the right; they're left out), with thin grey guide lines and labels. The three
figures are the three biggest blobs from the left. The white background and the guide lines touching it are made see-through
(anything near-white or light grey that connects to the sheet's edge), so white inside the figure (eyes, highlights) stays.
v.0487 also (GM: "this may work better"): --8 reads an 8-direction sprite sheet, eight figures in a row labelled SOUTH (FRONT),
SOUTH-EAST, EAST, NORTH-EAST, NORTH (BACK), NORTH-WEST, WEST, SOUTH-WEST: each is the figure facing that way as seen from the
south. A staff held beside a figure is part of it (cut together).
Each view is cropped to the figure and scaled to the same height, feet on the bottom edge.
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

H = 640


EIGHT = ['s', 'se', 'e', 'ne', 'n', 'nw', 'w', 'sw']


def cut(sheet, name, eight=False):
    a = np.asarray(Image.open(sheet).convert('RGB')).astype(np.int16)
    mx, mn = a.max(axis=2), a.min(axis=2)
    light = (mn > 170) & (mx - mn < 24)  # white paper and the grey guide lines
    lab, n = ndimage.label(light)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(edge))
    # holes right through the figure (a torn cloak) show the white paper too: enclosed white patches bigger than an eye white
    white = (mn > 200) & (mx - mn < 22); wl, wn = ndimage.label(white & ~bg)
    if wn: sizes = ndimage.sum(np.ones_like(wl), wl, range(1, wn + 1)); bg |= np.isin(wl, 1 + np.where(sizes > 40)[0])
    fg = ndimage.binary_opening(~bg, iterations=2)
    blob, n = ndimage.label(ndimage.binary_dilation(fg, iterations=3))
    names = EIGHT if eight else ['front', 'side', 'back']
    objs = sorted(ndimage.find_objects(blob), key=lambda s: -(s[0].stop - s[0].start) * (s[1].stop - s[1].start))[:12]
    if eight: tall = [s for s in objs if (s[0].stop - s[0].start) > 0.25 * a.shape[0]]
    else: tall = [s for s in objs if (s[0].stop - s[0].start) > 0.5 * a.shape[0] and (s[1].stop - s[1].start) > 0.12 * a.shape[1]]
    views = sorted(tall, key=lambda s: s[1].start)[:len(names)]
    assert len(views) == len(names), len(views)
    out = os.path.join('assets', 'figures', name); os.makedirs(out, exist_ok=True)
    soft = ndimage.gaussian_filter(fg.astype(np.float32), 0.8)
    for v, s in zip(names, views):
        alpha = (np.clip(soft[s] * 1.4 - 0.2, 0, 1) * 255).astype(np.uint8)
        rgba = np.dstack([a[s].astype(np.uint8), alpha])
        ys, xs = np.where(alpha > 20); rgba = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        im = Image.fromarray(rgba, 'RGBA'); k = H / im.height
        im = im.resize((round(im.width * k), H), Image.LANCZOS)
        p = os.path.join(out, v + '.webp'); im.save(p, quality=90); print(p, im.size)
    mp = os.path.join('assets', 'figures', 'manifest.json')
    m = json.load(open(mp)) if os.path.exists(mp) else {}
    m[name] = {'views': names}
    json.dump(m, open(mp, 'w'), indent=1)


if __name__ == '__main__':
    args = [x for x in sys.argv[1:] if x != '--8']
    if len(args) != 2: sys.exit(__doc__)
    cut(args[0], args[1].lower(), '--8' in sys.argv)

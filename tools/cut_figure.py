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
v.0490 (GM: sheets now come from Gemini on flat magenta, which cuts far cleaner than white): the background colour is read from
the sheet's border. A flat colour (magenta, green...) is keyed out: everything close to it that connects to the edge goes, then the
outline's blended pixels are cleaned (near-key ones dropped, a magenta tint pulled out of the rest). White still works as before.
An 8-direction sheet may also hold a TOP-DOWN view below the row (the figure seen from straight above, facing down the sheet):
it's cut as "top" and shown when the camera looks nearly straight down.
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
    border = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]]); key = np.median(border, axis=0)
    keyed = (key.max() - key.min()) > 80  # a saturated flat colour, not white paper
    if keyed:
        dist = np.sqrt(((a - key) ** 2).sum(axis=2))
        light = dist < 110
    else:
        light = (mn > 170) & (mx - mn < 24)  # white paper and the grey guide lines
    lab, n = ndimage.label(light)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(edge))
    # holes right through the figure (a torn cloak) show the white paper too: enclosed white patches bigger than an eye white
    white = (dist < 110) if keyed else ((mn > 200) & (mx - mn < 22)); wl, wn = ndimage.label(white & ~bg)
    if wn: sizes = ndimage.sum(np.ones_like(wl), wl, range(1, wn + 1)); bg |= np.isin(wl, 1 + np.where(sizes > (3 if keyed else 40))[0])  # a flat key colour can't be part of the figure, even in tiny gaps
    fg = ndimage.binary_opening(~bg, iterations=2)
    if keyed:  # the outline's blended pixels: drop the ones still close to the key, pull the key's tint out of the rest
        for _ in range(2):
            band = fg & ~ndimage.binary_erosion(fg); fg &= ~(band & (dist < 170))
        band = fg & ~ndimage.binary_erosion(fg, iterations=2)
        a = a.copy(); r, g, b = a[..., 0], a[..., 1], a[..., 2]
        if key[1] < key[0] and key[1] < key[2]:  # magenta-like key: red and blue high, green low
            tint = band & (r > g + 50) & (b > g + 50); cap = g + 50
            a[..., 0] = np.where(tint, np.minimum(r, cap), r); a[..., 2] = np.where(tint, np.minimum(b, cap), b)
    blob, n = ndimage.label(ndimage.binary_dilation(fg, iterations=3))
    names = EIGHT if eight else ['front', 'side', 'back']
    objs = sorted(ndimage.find_objects(blob), key=lambda s: -(s[0].stop - s[0].start) * (s[1].stop - s[1].start))[:12]
    if eight: tall = [s for s in objs if (s[0].stop - s[0].start) > 0.25 * a.shape[0]]
    else: tall = [s for s in objs if (s[0].stop - s[0].start) > 0.5 * a.shape[0] and (s[1].stop - s[1].start) > 0.12 * a.shape[1]]
    views = sorted(tall, key=lambda s: s[1].start)[:len(names)]
    assert len(views) == len(names), len(views)
    if eight:  # an optional top-down view below the row: the biggest blob under the figures that's more than a line of text
        low = max(s[0].stop for s in views)
        below = [s for s in ndimage.find_objects(blob) if s and s[0].start > low and (s[0].stop - s[0].start) > 0.07 * a.shape[0]]
        if below: views.append(max(below, key=lambda s: (s[0].stop - s[0].start) * (s[1].stop - s[1].start))); names = names + ['top']
    out = os.path.join('assets', 'figures', name); os.makedirs(out, exist_ok=True)
    soft = ndimage.gaussian_filter(fg.astype(np.float32), 0.8)
    for v, s in zip(names, views):
        if keyed:  # v.0491 (GM: the painted floor shadow looks meh): drop the shadow under the feet. It's the key
            # colour darkened (on magenta: red and blue alike, green low), in the bottom of the figure's box
            sub = a[s]; r, g, b = sub[..., 0], sub[..., 1], sub[..., 2]; hgt = sub.shape[0]
            low = np.mgrid[0:hgt, 0:sub.shape[1]][0] > hgt * (0.0 if v == 'top' else 0.8)  # the top-down view's shadow is all round it
            shade = (r > g + 8) & (b > g + 8) & (np.abs(r - b) < (25 if v == 'top' else 40)) & low
            shade = ndimage.binary_dilation(shade, iterations=1) & (np.abs(r - b) < 60)
            fgv = fg[s].copy(); fgv &= ~shade; fg[s] = fgv
            soft = ndimage.gaussian_filter(fg.astype(np.float32), 0.8)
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

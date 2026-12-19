#!/usr/bin/env python3
"""Cut an animated Gemini 8-direction sprite sheet (GIF) into animation strips for a 🧊 2.5D board figure.

Usage:  python tools/cut_figure_gif.py GIF NAME
Writes: assets/figures/NAME/anim_{s,se,e,ne,n,nw,w,sw}.webp (every frame side by side) and an "anim" entry for NAME in
        assets/figures/manifest.json (frame count, frame time, frame size per direction)

v.0488 (GM request: animated versions from Gemini): the GIF is the same layout as the still 8-direction sheet (eight figures
in a row, S, SE, E, NE, N, NW, W, SW, labels underneath), every figure looping in step (idle: breathing, a sparkle on the
staff). Each figure's box is the union over all frames, so nothing jumps between frames; all eight share one height (feet on
the bottom edge) so the figure doesn't change size as it turns. White background and light guide marks touching the edge go
see-through in every frame, as in tools/cut_figure.py.
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageSequence
from scipy import ndimage

EIGHT = ['s', 'se', 'e', 'ne', 'n', 'nw', 'w', 'sw']


def fg_mask(a):
    mx, mn = a.max(axis=2), a.min(axis=2)
    light = (mn > 170) & (mx - mn < 24)
    lab, n = ndimage.label(light)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(edge))
    white = (mn > 200) & (mx - mn < 22); wl, wn = ndimage.label(white & ~bg)
    if wn: sizes = ndimage.sum(np.ones_like(wl), wl, range(1, wn + 1)); bg |= np.isin(wl, 1 + np.where(sizes > 12)[0])
    fg = ~bg
    # GIF dithering leaves light specks round the outline: drop light pixels on the edge of the figure, then crumbs
    edge_px = fg & ~ndimage.binary_erosion(fg)
    fg &= ~(edge_px & (mn > 140) & (mx - mn < 40))
    lab, n = ndimage.label(fg)
    if n: sizes = ndimage.sum(fg, lab, range(1, n + 1)); fg &= ~np.isin(lab, 1 + np.where(sizes < 25)[0])
    return fg


def cut(gif, name):
    src = Image.open(gif); ms = int(src.info.get('duration') or 100)
    frames = [np.asarray(f.convert('RGB')).astype(np.int16) for f in ImageSequence.Iterator(src)]
    masks = [fg_mask(a) for a in frames]
    union = np.any(masks, axis=0)
    # figures can touch their neighbour (a staff or the faint shadow at the feet): take the tall blobs, then split the widest
    # at its thinnest column until there are eight
    blob, n = ndimage.label(union)
    cols = [[s[1].start, s[1].stop, s[0].start, s[0].stop] for s in ndimage.find_objects(blob) if (s[0].stop - s[0].start) > 0.25 * union.shape[0]]
    while len(cols) < 8:
        c = max(cols, key=lambda c: c[1] - c[0]); cols.remove(c)
        prof = union[c[2]:c[3], c[0]:c[1]].sum(axis=0); w = c[1] - c[0]; lo, hi = int(w * 0.3), int(w * 0.7)
        cut_at = c[0] + lo + int(np.argmin(prof[lo:hi]))
        cols += [[c[0], cut_at, c[2], c[3]], [cut_at, c[1], c[2], c[3]]]
    views = [(slice(c[2], c[3]), slice(c[0], c[1])) for c in sorted(cols)]
    assert len(views) == 8, len(views)
    top = min(s[0].start for s in views); bot = max(s[0].stop for s in views); H = bot - top
    out = os.path.join('assets', 'figures', name); os.makedirs(out, exist_ok=True)
    widths = {}
    for v, s in zip(EIGHT, views):
        x0, x1 = s[1].start, s[1].stop; W = x1 - x0; widths[v] = W
        strip = Image.new('RGBA', (W * len(frames), H))
        for i, (a, m) in enumerate(zip(frames, masks)):
            cm = m[top:bot, x0:x1].copy(); cl, cn = ndimage.label(cm)  # a neighbour's sparkle reaching into the box: small bits on its side edges
            for j, sl in enumerate(ndimage.find_objects(cl), 1):
                if sl and (sl[1].start == 0 or sl[1].stop == W) and (cl[sl] == j).sum() < 300: cm[cl == j] = False
            alpha = (cm * 255).astype(np.uint8)
            strip.paste(Image.fromarray(np.dstack([a[top:bot, x0:x1].astype(np.uint8), alpha]), 'RGBA'), (i * W, 0))
        p = os.path.join(out, f'anim_{v}.webp'); strip.save(p, quality=92, method=6); print(p, strip.size)
    mp = os.path.join('assets', 'figures', 'manifest.json')
    m = json.load(open(mp)) if os.path.exists(mp) else {}
    e = m.setdefault(name, {'views': EIGHT}); e['anim'] = {'frames': len(frames), 'ms': ms, 'h': H, 'w': widths}
    json.dump(m, open(mp, 'w'), indent=1)


if __name__ == '__main__':
    if len(sys.argv) != 3: sys.exit(__doc__)
    cut(sys.argv[1], sys.argv[2].lower())

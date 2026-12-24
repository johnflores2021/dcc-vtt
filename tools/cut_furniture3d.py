#!/usr/bin/env python3
"""Cut the GM's two furniture sheets into one texture for the 3D board's tables, seats, bookshelf and cabinet.

Usage:  python tools/cut_furniture3d.py SEATS_SHEET SHELVES_SHEET THEME
Writes: assets/tiles/THEME/furniture3d.webp: all eight pieces at fixed places (BOX below; V25_FURN_BOX in
        1586-board-25d-furniture.js has the same numbers), so each piece of furniture is one draw call.

v.0540 (GM request + GM art), both on flat magenta, no text:
  SEATS (2x2):   table top | chair back / round stool seat | beam
  SHELVES (row): bookshelf front | bookshelf side | cabinet front | cabinet side
The magenta is keyed out and everything outside a piece gets its nearest colour (near-black between a shelf's feet).
"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

SIZE = (1024, 1392)
BOX = {'shelf': (8, 8, 325, 640), 'shelfSide': (349, 8, 143, 640), 'cab': (508, 8, 336, 640), 'cabSide': (860, 8, 156, 640),
       'table': (8, 664, 600, 360), 'stool': (624, 664, 360, 360), 'back': (8, 1040, 336, 336), 'beam': (360, 1040, 656, 88)}  # x, y, w, h


def pieces(sheet):
    im = np.asarray(Image.open(sheet).convert('RGB')).astype(np.int16)
    key = np.median(np.concatenate([im[0], im[-1], im[:, 0], im[:, -1]]), axis=0)
    far = np.abs(im - key).sum(axis=2); pink = (im[..., 0] > im[..., 1] + 40) & (im[..., 2] > im[..., 1] + 25)
    lab, n = ndimage.label(ndimage.binary_opening((far > 190) & ~pink, iterations=2))
    size = ndimage.sum(lab > 0, lab, range(1, n + 1)); out = []
    for i in [int(j) + 1 for j in np.argsort(size)[::-1][:4]]:
        ys, xs = ndimage.find_objects((lab == i).astype(np.int32))[0]
        out.append((ys, xs, lab == i))
    return im, out


def main(seats, shelves, theme):
    im1, a = pieces(seats); im2, b = pieces(shelves)
    a.sort(key=lambda p: (p[0].start > im1.shape[0] / 2 - 60, p[1].start)); b.sort(key=lambda p: p[1].start)
    out = Image.new('RGB', SIZE, (60, 45, 32))
    for (im, (ys, xs, lab)), k in zip([(im1, p) for p in a] + [(im2, p) for p in b], ['table', 'back', 'stool', 'beam', 'shelf', 'shelfSide', 'cab', 'cabSide']):
        m = ndimage.binary_fill_holes(lab[ys, xs])
        if k != 'stool':  # trim to the solid body: brackets and bands poke out past the boards
            r = np.where(m.mean(axis=1) > (.25 if k in ('shelf', 'cab') else .88))[0]; c = np.where(m.mean(axis=0) > .85)[0]
            ys, xs = slice(ys.start + r[0], ys.start + r[-1] + 1), slice(xs.start + c[0], xs.start + c[-1] + 1); m = m[r[0]:r[-1] + 1, c[0]:c[-1] + 1]
        m = ndimage.binary_erosion(m, iterations=4, border_value=1)
        idx = ndimage.distance_transform_edt(~m, return_distances=False, return_indices=True); px = im[ys, xs][idx[0], idx[1]]
        px[..., 2] = np.minimum(px[..., 2], np.maximum(px[..., 1], px[..., 0]) + 12)
        if k in ('shelf', 'cab'):
            low = ~m; low[:int(m.shape[0] * .9)] = False; low[:, :int(m.shape[1] * .06)] = False; low[:, -int(m.shape[1] * .06):] = False; px[low] = (16, 12, 9)
        x, y, w, h = BOX[k]; pad = 8; piece = np.asarray(Image.fromarray(px.astype(np.uint8)).resize((w, h), Image.LANCZOS))
        out.paste(Image.fromarray(np.pad(piece, ((pad, pad), (pad, pad), (0, 0)), mode='edge')), (x - pad, y - pad)); print(k, px.shape[1], 'x', px.shape[0])
    p = f'assets/tiles/{theme}/furniture3d.webp'; out.save(p, quality=90, method=6); q = np.asarray(Image.open(p)).astype(int)
    print(p, os.path.getsize(p) // 1024, 'KB, pink pixels left:', int(((q[..., 0] > q[..., 1] + 60) & (q[..., 2] > q[..., 1] + 60)).sum()))


if __name__ == '__main__':
    main(*sys.argv[1:4])

#!/usr/bin/env python3
"""Cut a Gemini coffin (or sarcophagus) sheet into one texture for the 3D board's model.

Usage:  python tools/cut_coffin3d.py SHEET THEME NAME        (NAME: coffin, sarcophagus)
Writes: assets/tiles/THEME/NAME3d.webp, a single picture holding all four pieces at fixed places (BOX below; the model builder
        v25CoffinKit in 1585-board-25d-coffins.js has the same numbers), so a whole coffin is one draw call.

v.0539 (GM request: real coffins and sarcophagi, few faces): the sheet, on flat magenta, no text:
  left, tall: the LID from above | right top: the LONG SIDE | right below it: the SHORT END | right: the INSIDE from above
Told apart by place and shape. The magenta is keyed out and everything outside a piece is filled with its nearest colour, so no
pink can bleed in at the edges.
"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

SIZE = (1024, 1376)
BOX = {'lid': (8, 8, 480, 900), 'inside': (512, 8, 480, 900), 'side': (8, 924, 1008, 216), 'end': (8, 1152, 464, 216)}  # x, y, w, h


def main(sheet, theme, name):
    im = np.asarray(Image.open(sheet).convert('RGB')).astype(np.int16)
    key = np.median(np.concatenate([im[0], im[-1], im[:, 0], im[:, -1]]), axis=0)
    far = np.abs(im - key).sum(axis=2)
    pink = (im[..., 0] > im[..., 1] + 40) & (im[..., 2] > im[..., 1] + 25)  # edge pixels with the background mixed in
    solid = ndimage.binary_opening((far > 190) & ~pink, iterations=2)
    lab, n = ndimage.label(solid)
    size = ndimage.sum(solid, lab, range(1, n + 1))
    big = [int(i) + 1 for i in np.argsort(size)[::-1][:4]]
    obj = {i: ndimage.find_objects((lab == i).astype(np.int32))[0] for i in big}
    cx = lambda i: (obj[i][1].start + obj[i][1].stop) / 2
    asp = lambda i: (obj[i][1].stop - obj[i][1].start) / (obj[i][0].stop - obj[i][0].start)
    tall = sorted([i for i in big if asp(i) < 1], key=cx); wide = sorted([i for i in big if asp(i) >= 1], key=asp)
    assert len(tall) == 2 and len(wide) == 2, 'expected two tall pieces (lid, inside) and two wide ones (side, end)'
    pick = {'lid': tall[0], 'inside': tall[1], 'end': wide[0], 'side': wide[1]}
    out = Image.new('RGB', SIZE, (60, 50, 40))
    for k, i in pick.items():
        ys, xs = obj[i]
        if k in ('side', 'end') and name != 'sarcophagus':  # trim to the solid body: brackets poke out past the boards (a sarcophagus keeps its ledge and plinth outline: the model follows it)
            m = lab[ys, xs] == i
            r = np.where(m.mean(axis=1) > .9)[0]; c = np.where(m.mean(axis=0) > .9)[0]
            ys, xs = slice(ys.start + r[0], ys.start + r[-1] + 1), slice(xs.start + c[0], xs.start + c[-1] + 1)
        m = ndimage.binary_erosion(ndimage.binary_fill_holes(lab[ys, xs] == i), iterations=4, border_value=1 if k in ('side', 'end') and name != 'sarcophagus' else 0)
        idx = ndimage.distance_transform_edt(~m, return_distances=False, return_indices=True)
        px = im[ys, xs][idx[0], idx[1]]; px[..., 2] = np.minimum(px[..., 2], np.maximum(px[..., 1], px[..., 0]) + 12)
        px = px.astype(np.uint8)
        x, y, w, h = BOX[k]; pad = 8
        piece = np.asarray(Image.fromarray(px).resize((w, h), Image.LANCZOS))
        out.paste(Image.fromarray(np.pad(piece, ((pad, pad), (pad, pad), (0, 0)), mode='edge')), (x - pad, y - pad))
        print(k, 'from', xs.start, ys.start, xs.stop - xs.start, 'x', ys.stop - ys.start)
    p = f'assets/tiles/{theme}/{name}3d.webp'; os.makedirs(os.path.dirname(p), exist_ok=True); out.save(p, quality=90, method=6); print(p, os.path.getsize(p) // 1024, 'KB')
    a = np.asarray(Image.open(p)).astype(int); print('pink pixels left:', int(((a[..., 0] > a[..., 1] + 60) & (a[..., 2] > a[..., 1] + 60)).sum()))


if __name__ == '__main__':
    main(*sys.argv[1:4])

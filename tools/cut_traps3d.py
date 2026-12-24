#!/usr/bin/env python3
"""Cut the GM's two trap sheets into one see-through texture for the 3D board's traps.

Usage:  python tools/cut_traps3d.py FLOOR_SHEET PARTS_SHEET THEME
Writes: assets/tiles/THEME/traps3d.webp, 1056x1760, a grid of 352 px cells, each piece 336 px on its longer side at its cell's
        top left (+8 px). V25_TRAP_BOX in 1588-board-25d-traps.js has the same places (printed when this runs).

v.0542 (GM request + GM art), both sheets 3x2 on flat magenta, no text:
  FLOOR: pit, pressure plate, fire rune / electric panel, gas vent, collapsed grave
  PARTS: bear trap jaw, pendulum blade, dart slit plate / rope net, acid nozzle, canister
Last row: the rune's glowing lines alone (so they can shine), and a beam borrowed from furniture3d.webp. Magenta is keyed out,
in the net's holes too; edge pixels take their nearest clean colour so no pink shows.
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

NAMES = [['pit', 'plate', 'rune', 'tesla', 'vent', 'grave'], ['jaw', 'blade', 'slit', 'net', 'nozzle', 'can']]


def main(floor, parts, theme):
    out = np.zeros((1760, 1056, 4), np.uint8); box = {}

    def put(k, rgba, n):
        h, w = rgba.shape[:2]; s = 336 / max(w, h); w2, h2 = round(w * s), round(h * s); x, y = 8 + n % 3 * 352, 8 + n // 3 * 352
        a = np.dstack([np.asarray(Image.fromarray(rgba[..., i]).resize((w2, h2), Image.LANCZOS)) for i in range(4)])
        solid = rgba[..., 3].min() > 0; pad = 8 if solid else 0  # square pieces run on a little past their edge
        a2 = np.pad(a, ((pad, pad), (pad, pad), (0, 0)), mode='edge'); out[y - pad:y - pad + a2.shape[0], x - pad:x - pad + a2.shape[1]] = a2; box[k] = [x, y, w2, h2]

    for j, path in enumerate((floor, parts)):
        im = np.asarray(Image.open(path).convert('RGB')).astype(np.int16); H, W = im.shape[:2]
        for i, k in enumerate(NAMES[j]):
            c = im[i // 3 * H // 2:(i // 3 + 1) * H // 2, i % 3 * W // 3:(i % 3 + 1) * W // 3]; r, g, b = c[..., 0], c[..., 1], c[..., 2]
            pink = (np.minimum(r, b) - g > 26) & (b > g + 20); solid = ndimage.binary_opening(~pink, iterations=1)
            lab, n = ndimage.label(solid); size = ndimage.sum(solid, lab, range(1, n + 1)); solid = lab == int(np.argmax(size)) + 1
            ys, xs = ndimage.find_objects(solid.astype(np.int32))[0]
            if j == 0 or k == 'slit': ys, xs = slice(ys.start + 5, ys.stop - 5), slice(xs.start + 5, xs.stop - 5)
            m = solid[ys, xs]; core = ndimage.binary_erosion(m, iterations=1 if k == 'net' else 2, border_value=1)
            idx = ndimage.distance_transform_edt(~core, return_distances=False, return_indices=True); px = c[ys, xs][idx[0], idx[1]]
            px[..., 2] = np.minimum(px[..., 2], np.maximum(px[..., 0], px[..., 1]) + 14)
            al = np.full(m.shape, 255) if j == 0 or k == 'slit' else np.where(core | (m & (k == 'net')), 255, 0)
            put(k, np.dstack([px, al]).astype(np.uint8), j * 6 + i)
            if k == 'rune':
                hot = np.clip((px[..., 0] - px[..., 2] - 70) * 2.2, 0, 255); glow = np.dstack([px, hot]).astype(np.uint8); glow[..., 3] = np.maximum(glow[..., 3], 1)
    put('glow', glow, 12)
    f = np.asarray(Image.open(f'assets/tiles/{theme}/furniture3d.webp').convert('RGB'))[1040:1128, 360:1016]; put('wood', np.dstack([f, np.full(f.shape[:2], 255, np.uint8)]), 13)
    p = f'assets/tiles/{theme}/traps3d.webp'; Image.fromarray(out, 'RGBA').save(p, quality=88, method=6, exact=True)
    a = out[out[..., 3] > 128].astype(int); print(p, box, 'pink pixels left:', int(((a[:, 0] > a[:, 1] + 60) & (a[:, 2] > a[:, 1] + 60)).sum()))


if __name__ == '__main__':
    main(*sys.argv[1:4])

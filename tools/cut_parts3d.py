#!/usr/bin/env python3
"""Cut 3x2 sheets of prop parts into one see-through texture (for any new set of 3D props).

Usage:  python tools/cut_parts3d.py THEME OUT "name,name,name,name,name,name=SHEET" ["...=SHEET" ...]
        A name may end in :options -  s  solid square or strip (trimmed, no see-through edge)
                                      g  glass or thin lines (keep every speck, wash the background's pink out of it)
                                      l  line drawing (one colour, soft edges)
                                      h  also cut its glowing (orange) part alone, as name_hot
Writes: assets/tiles/THEME/OUT.webp, a grid of 520 px cells, three across, each piece 504 px on its longer side; prints where each is.

v.0547 (GM art, flat magenta, no text): machines3d from the machine room and alchemy sheets:
  python tools/cut_parts3d.py stone machines3d "end:h,plating:s,control:s,gear,vent:s,pipe:s=MACHINES" "brew,iron:s,still:g,furnace:sh,brick:s,circle:l=ALCHEMY"
"""
import json, sys
import numpy as np
from PIL import Image
from scipy import ndimage

BIG, CELL = 504, 520


def cut(c, opt):
    r, g, b = c[..., 0], c[..., 1], c[..., 2]; mag = np.minimum(r, b) - g
    if 'l' in opt:  # one flat colour; how see-through comes from how much background shows
        a = np.clip((255 - mag) / 200, 0, 1); ys, xs = np.where(a > .4); s = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1)); a = a[s]
        return np.dstack([np.full(a.shape, v) for v in (240, 214, 160)] + [a * 255]).astype(np.uint8)
    pink = (mag > (70 if 'g' in opt else 26)) & (b > g + 20); solid = ~pink if 'g' in opt else ndimage.binary_opening(~pink, iterations=1)
    lab, n = ndimage.label(solid); size = ndimage.sum(solid, lab, range(1, n + 1))
    solid = np.isin(lab, np.where(size > 60)[0] + 1) if 'g' in opt else lab == int(np.argmax(size)) + 1
    ys, xs = np.where(solid); ys, xs = slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1); m = solid[ys, xs]
    if 's' in opt:
        rr = np.where(m.mean(axis=1) > .8)[0]; cc = np.where(m.mean(axis=0) > .6)[0]; ys, xs = slice(ys.start + rr[0] + 3, ys.start + rr[-1] - 2), slice(xs.start + cc[0] + 3, xs.start + cc[-1] - 2); m = solid[ys, xs]
    core = ndimage.binary_erosion(m, iterations=1 if 'g' in opt else 2, border_value=1); idx = ndimage.distance_transform_edt(~core, return_distances=False, return_indices=True); px = c[ys, xs][idx[0], idx[1]].copy()
    px[..., 0] = np.where(px[..., 2] > px[..., 1] + 6, np.minimum(px[..., 0], px[..., 1] + 12), px[..., 0]) if 'g' in opt else px[..., 0]
    px[..., 2] = np.minimum(px[..., 2], (px[..., 1] if 'g' in opt else np.maximum(px[..., 0], px[..., 1])) + 14)
    return np.dstack([px, np.full(m.shape, 255) if 's' in opt else np.where(core, 255, 0)]).astype(np.uint8)


def main(theme, out, *sets):
    P = []
    for spec in sets:
        names, path = spec.split('='); im = np.asarray(Image.open(path).convert('RGB')).astype(np.int16); H, W = im.shape[:2]
        for i, nm in enumerate(names.split(',')):
            nm, _, opt = nm.partition(':'); c = im[i // 3 * H // 2:(i // 3 + 1) * H // 2, i % 3 * W // 3:(i % 3 + 1) * W // 3]; px = cut(c, opt); P.append((nm, px))
            if 'h' in opt:
                q = px.astype(int); hot = np.clip((q[..., 0] - q[..., 2] - 110) * 2.5, 0, 255) * (q[..., 0] > 170); hot = ndimage.gaussian_filter(hot.astype(float), 1.5); g = px.copy(); g[..., 3] = np.maximum(hot, 1); P.append((nm + '_hot', g))
    A = np.zeros((CELL * ((len(P) + 2) // 3), CELL * 3, 4), np.uint8); box = {}
    for n, (nm, px) in enumerate(P):
        h, w = px.shape[:2]; s = BIG / max(w, h); w2, h2 = round(w * s), round(h * s); x, y = 8 + n % 3 * CELL, 8 + n // 3 * CELL
        a = np.dstack([np.asarray(Image.fromarray(px[..., i]).resize((w2, h2), Image.LANCZOS)) for i in range(4)]); pad = 8 if px[..., 3].min() == 255 else 0
        a = np.pad(a, ((pad, pad), (pad, pad), (0, 0)), mode='edge'); A[y - pad:y - pad + a.shape[0], x - pad:x - pad + a.shape[1]] = a; box[nm] = [x, y, w2, h2]
    box['W'], box['H'] = A.shape[1], A.shape[0]; p = f'assets/tiles/{theme}/{out}.webp'; Image.fromarray(A, 'RGBA').save(p, quality=86, method=6, exact=True)
    v = A[A[..., 3] > 128].astype(int); print(json.dumps(box)); print(p, 'pink pixels left:', int(((v[:, 0] > v[:, 1] + 50) & (v[:, 2] > v[:, 1] + 50)).sum()))


if __name__ == '__main__':
    main(*sys.argv[1:])

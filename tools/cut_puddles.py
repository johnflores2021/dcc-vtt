#!/usr/bin/env python3
"""Cut a Gemini puddle sheet (5x4 on magenta, no gutters) into see-through water sprites for 🎲 generated maps.

Usage:  python tools/cut_puddles.py SHEET THEME
Writes: assets/tiles/THEME/puddle_<n>.webp and a "puddles" block in assets/tiles/THEME/manifest.json.

v.0434 (GM request): water that looks good on the dungeon floor. Gemini paints the water opaque; here the dark body is made
see-through (the floor shows through it) and the bright rim and ripple lines stay strong. Each sprite also gets a 32x32
shape mask in the manifest, so the generator can turn the picture into the water squares the rules use: the water you see
is the water you wade through.
  rows 1-3: free-standing puddles (round, long, splashy)                                 -> pool
  row 4:    pieces with a straight edge (for pools against a wall), in sheet order:
            flat top, flat left, flat top+left (corner), flat bottom, flat right         -> edge
"""
import json, os, sys
import numpy as np
from PIL import Image

EDGE_SIDES = ['t', 'l', 'tl', 'b', 'r']
MASK = 32


def key_out(a):
    a = a.astype(np.float32); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mag = np.clip(((r + b) / 2 - g - 60) / 90, 0, 1)
    g2 = np.minimum(g, (r + b) / 2); m = mag > 0
    r = np.where(m, np.minimum(r, g2 + 20), r); b = np.where(m, np.minimum(b, g2 + 20), b)
    return np.dstack([r, g, b, (1 - mag) * 255])


def see_through(px):
    """Dark water body at ~58% so the floor shows; bright rim and ripples up to ~95%."""
    lum = px[..., :3].mean(2)
    f = .58 + .37 * np.clip((lum - 110) / 80, 0, 1)
    out = px.copy(); out[..., 3] = px[..., 3] * f
    return out


def main(sheet, theme):
    im = np.asarray(Image.open(sheet).convert('RGB'))
    H, W = im.shape[:2]; cw, ch = W / 5, H / 4
    out_dir = os.path.join(os.path.dirname(__file__), '..', 'assets', 'tiles', theme); os.makedirs(out_dir, exist_ok=True)
    man_p = os.path.join(out_dir, 'manifest.json'); man = json.load(open(man_p)) if os.path.exists(man_p) else {}
    for f in os.listdir(out_dir):
        if f.startswith('puddle_'): os.remove(os.path.join(out_dir, f))
    items = []
    for row in range(4):
        for col in range(5):
            cell = im[int(row * ch):int((row + 1) * ch), int(col * cw):int((col + 1) * cw)]
            px = key_out(cell); al = px[..., 3]
            ys, xs = np.where(al > 40)
            if len(xs) < 50: continue
            y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
            spr = see_through(px[y0:y1, x0:x1]).clip(0, 255).astype(np.uint8)
            n = len(items) + 1; name = f'puddle_{n}.webp'
            Image.fromarray(spr, 'RGBA').save(os.path.join(out_dir, name), quality=90)
            solid = Image.fromarray((px[y0:y1, x0:x1, 3] > 128).astype(np.uint8) * 255).resize((MASK, MASK), Image.BILINEAR)
            mask = [''.join('1' if v > 127 else '0' for v in r) for r in np.asarray(solid)]
            it = {'file': name, 'kind': 'edge' if row == 3 else 'pool', 'w': int(x1 - x0), 'h': int(y1 - y0), 'mask': mask}
            if row == 3: it['side'] = EDGE_SIDES[col]
            items.append(it)
    man['puddles'] = items
    json.dump(man, open(man_p, 'w'), indent=1)
    print(f'{len(items)} puddles -> {out_dir}')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])

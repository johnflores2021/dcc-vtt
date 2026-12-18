#!/usr/bin/env python3
"""Cut a Gemini flat (straight top-down) wall-corner sheet into wall pieces for the 🎲 generator.

Usage:  python tools/cut_flatwalls.py SHEET THEME
Writes: assets/tiles/THEME/flat_<name>.webp (transparent) and a "flatwalls" block in assets/tiles/THEME/manifest.json.

v.0421 (GM: walls should be fully top-down, only the top showing, no wall faces). The sheet: 5 columns of corner styles
(square post, bevelled post, round tower, chamfer, crumbling) x 4 rows of directions; each cell holds one corner with its
two wall arms running to the cell edges, on solid magenta, no gutters needed:
  row 1 arms right+down, row 2 arms left+down, row 3 arms right+up, row 4 arms left+up.
A flat wall looks the same from every side, so one corner piece serves inside and outside corners alike, and the straight
wall runs are cut from the arms. Where the arms sit (centre line) and how thick they are is measured from the art.
"""
import json, os, sys
import numpy as np
from PIL import Image

STYLES = ['posts', 'bevel', 'towers', 'chamfer', 'crumbling']
DIRS = ['rd', 'ld', 'ru', 'lu']  # which way the two arms run
SIZE = 256


def key_out(a):
    a = a.astype(np.float32); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mag = np.clip(((r + b) / 2 - g - 60) / 90, 0, 1)
    g2 = np.minimum(g, (r + b) / 2); m = mag > 0
    r = np.where(m, np.minimum(r, g2 + 20), r); b = np.where(m, np.minimum(b, g2 + 20), b)
    return np.dstack([r, g, b, (1 - mag) * 255]).clip(0, 255).astype(np.uint8)


def cut(sheet, theme):
    im = np.asarray(Image.open(sheet).convert('RGB')); H, W = im.shape[:2]; cw, ch = W / 5, H / 4
    root = os.path.join(os.path.dirname(__file__), '..', 'assets', 'tiles', theme); os.makedirs(root, exist_ok=True)
    cells = {}
    for r in range(4):
        for c in range(5):
            cell = im[int(r * ch):int((r + 1) * ch), int(c * cw):int((c + 1) * cw)]
            cells[(r, c)] = np.asarray(Image.fromarray(key_out(cell), 'RGBA').resize((SIZE, SIZE), Image.LANCZOS))
    # measure the arm band on the plainest piece (square post, arms right+down): rows that are wall at the cell's right edge
    al = cells[(0, 0)][..., 3]; col = al[:, int(SIZE * .95)] > 128; rows = np.where(col)[0]
    a0, a1 = rows.min() / SIZE, (rows.max() + 1) / SIZE; centre = (a0 + a1) / 2; thick = a1 - a0
    out = {'thick': round(thick, 3), 'centre': round(centre, 3), 'straight': [], 'corners': {}}
    # straight runs: the right-hand part of each row-1 arm (styles whose arm reaches that far cleanly)
    for c, st in enumerate(STYLES):
        cell = cells[(0, c)]; x0 = int(SIZE * .55)
        band = cell[int(a0 * SIZE):int(a1 * SIZE) + 1, x0:]
        if (band[..., 3] > 128).mean() < .97: continue  # a ragged arm (crumbling) isn't used as a straight run
        name = f'flat_straight_{len(out["straight"]) + 1}.webp'; Image.fromarray(band, 'RGBA').save(os.path.join(root, name), quality=90); out['straight'].append(name)
    # corners: every style in every direction, kept whole (the arms are part of the piece)
    for c, st in enumerate(STYLES):
        out['corners'][st] = {}
        for r, d in enumerate(DIRS):
            name = f'flat_{st}_{d}.webp'; Image.fromarray(cells[(r, c)], 'RGBA').save(os.path.join(root, name), quality=90); out['corners'][st][d] = name
    p = os.path.join(root, 'manifest.json'); man = json.load(open(p)) if os.path.exists(p) else {'tiles': []}
    man['flatwalls'] = out; json.dump(man, open(p, 'w'), indent=1)
    print(theme, 'straight', len(out['straight']), 'corner styles', len(out['corners']), 'arm centre', out['centre'], 'thick', out['thick'])


if __name__ == '__main__':
    if len(sys.argv) < 3: print(__doc__); sys.exit(1)
    cut(sys.argv[1], sys.argv[2])

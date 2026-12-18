#!/usr/bin/env python3
"""Cut a Gemini flat door sheet into door pieces for 🎲 generated maps.

Usage:  python tools/cut_doors.py SHEET THEME
Writes: assets/tiles/THEME/door_<state>_<n>.webp (transparent) and a "doors" block in assets/tiles/THEME/manifest.json.

v.0426 (GM request): doors drawn live on top of the map, so they show what the door is doing. The sheet (5x4, magenta, no
gutters): every cell has a short wall across the middle with two posts and a doorway between them.
  row 1: five closed doors     row 2: the same five open (swung on the left post)     row 3: the same five smashed
  row 4: portcullis down, portcullis up, empty archway, barricaded door, secret door (looks like plain wall)
The post centres and the wall's centre line are measured on the archway piece, so the map can put the posts exactly on the
doorway's two corners.
"""
import json, os, sys
import numpy as np
from PIL import Image

SIZE = 256
ROW4 = ['portcullis', 'portcullisUp', 'arch', 'barricade', 'secret']


def key_out(a):
    a = a.astype(np.float32); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mag = np.clip(((r + b) / 2 - g - 60) / 90, 0, 1)
    g2 = np.minimum(g, (r + b) / 2); m = mag > 0
    r = np.where(m, np.minimum(r, g2 + 20), r); b = np.where(m, np.minimum(b, g2 + 20), b)
    return np.dstack([r, g, b, (1 - mag) * 255]).clip(0, 255).astype(np.uint8)


def cut(sheet, theme):
    im = np.asarray(Image.open(sheet).convert('RGB')); H, W = im.shape[:2]; cw, ch = W / 5, H / 4
    root = os.path.join(os.path.dirname(__file__), '..', 'assets', 'tiles', theme); os.makedirs(root, exist_ok=True)
    out = {'closed': [], 'open': [], 'broken': []}; arch = None
    for r in range(4):
        for c in range(5):
            cell = im[int(r * ch):int((r + 1) * ch), int(c * cw):int((c + 1) * cw)]
            piece = Image.fromarray(key_out(cell), 'RGBA').resize((SIZE, SIZE), Image.LANCZOS)
            if r < 3:
                k = ['closed', 'open', 'broken'][r]; name = f'door_{k}_{c + 1}.webp'; out[k].append(name)
            else:
                k = ROW4[c]; name = f'door_{k}.webp'; out[k] = name
                if k == 'arch': arch = np.asarray(piece)[..., 3]
            piece.save(os.path.join(root, name), quality=90)
    rows = np.where((arch > 128).any(1))[0]; yc = (rows.min() + rows.max() + 1) / 2 / SIZE
    line = (arch[int(yc * SIZE)] > 128).astype(int); edges = np.diff(np.concatenate([[0], line, [0]])); starts, ends = np.where(edges == 1)[0], np.where(edges == -1)[0]
    # the two posts are the inner ends of the left and right wall pieces: the gap between them is the doorway
    gap0, gap1 = ends[0] / SIZE, starts[-1] / SIZE
    post = (rows.max() + 1 - rows.min()) / SIZE  # posts are about as wide as the wall is thick
    outer0, outer1 = starts[0] / SIZE, ends[-1] / SIZE  # the outer ends of the little wall stubs: these go on the doorway's corners
    out['geom'] = {k: round(float(v), 4) for k, v in dict(y=yc, gap0=gap0, gap1=gap1, post=post, outer0=outer0, outer1=outer1).items()}
    p = os.path.join(root, 'manifest.json'); man = json.load(open(p)) if os.path.exists(p) else {'tiles': []}
    man['doors'] = out; json.dump(man, open(p, 'w'), indent=1)
    print(theme, {k: (len(v) if isinstance(v, list) else v) for k, v in out.items()})


if __name__ == '__main__':
    if len(sys.argv) < 3: print(__doc__); sys.exit(1)
    cut(sys.argv[1], sys.argv[2])

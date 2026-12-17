#!/usr/bin/env python3
"""Cut a Gemini walls-only sheet (5x4 pieces, walls on solid magenta) into transparent wall pieces for the 🎲 generator.

Usage:  python tools/cut_walls.py SHEET THEME
Writes: assets/tiles/THEME/wall_<kind>_<n>.webp (with transparency) and a "walls" block in assets/tiles/THEME/manifest.json.

v.0417: the continuous floor (v.0412) needs walls with no floor painted into them. The sheet layout (from the prompt):
  row 1: five straight walls along the top edge          -> straight
  row 2: five inside corners, walls on top and left      -> inner
  row 3: five outside corners, a block in the top-left    -> outer
  row 4: wall end (wall on the left, finished end), wall end (on the right), door frame, broken wall, torch wall
The gutters between pieces may be white or magenta: pieces are found as the 20 largest boxes that aren't gutter.
Wall thicknesses are measured from the art (share of the tile) and stored, so the map draws walls at the size they were painted.
"""
import json, os, sys
import numpy as np
from PIL import Image

KINDS = ['straight'] * 5 + ['inner'] * 5 + ['outer'] * 5 + ['endL', 'endR', 'door', 'broken', 'torch']
# v.0419: a second sheet with the inside corners painted for the other three directions (the first sheet only has top-left):
# row 1 walls left+bottom, row 2 right+bottom, row 3 top+right, row 4 outside blocks.  python tools/cut_walls.py SHEET THEME --corners
CORNER_KINDS = ['innerBL'] * 5 + ['innerBR'] * 5 + ['innerTR'] * 5 + ['outerX'] * 5  # row 4 kept but unused
SIZE = 256


def boxes(a):
    """Find the 5x4 piece boxes: rows/columns that are mostly gutter (white or magenta) separate them."""
    rgb = a.astype(np.int16)
    white = (rgb.min(2) > 225)
    gut = white
    def runs(frac):
        idx = np.where(frac < .5)[0]  # lines that are mostly not gutter belong to pieces
        out, start = [], idx[0]
        for i, j in zip(idx, idx[1:]):
            if j != i + 1: out.append((start, i + 1)); start = j
        out.append((start, idx[-1] + 1)); return [r for r in out if r[1] - r[0] > 40]
    cols, rows = runs(gut.mean(0)), runs(gut.mean(1))
    if len(cols) != 5 or len(rows) != 4: raise SystemExit(f'expected 5x4 pieces, found {len(cols)}x{len(rows)} (gutters must be white)')
    return [(c0, r0, c1, r1) for (r0, r1) in rows for (c0, c1) in cols]


def key_out(im):
    """Magenta -> transparent, with a soft edge and the pink fringe pulled out of the wall's rim."""
    a = np.asarray(im).astype(np.float32); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mag = np.clip(((r + b) / 2 - g - 60) / 90, 0, 1)  # 1 = pure magenta
    alpha = 1 - mag
    g2 = np.minimum(g, (r + b) / 2); despill = np.where(mag > 0, 1, 0)
    r = np.where(despill, np.minimum(r, g2 + 20), r); b = np.where(despill, np.minimum(b, g2 + 20), b)
    out = np.dstack([r, g, b, alpha * 255]).clip(0, 255).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


def solid(al, axis, at):
    """Share of the tile, from the top (axis=0) or left (axis=1), that is wall along a line at fraction `at`."""
    n = al.shape[0]; line = al[:, int(at * n)] if axis == 0 else al[int(at * n), :]
    idx = np.where(line < 128)[0]
    return float(idx[0]) / n if len(idx) else 1.0


def cut(sheet, theme, kinds=KINDS):
    a = np.asarray(Image.open(sheet).convert('RGB'))
    root = os.path.join(os.path.dirname(__file__), '..', 'assets', 'tiles', theme); os.makedirs(root, exist_ok=True)
    man_path = os.path.join(root, 'manifest.json'); man = json.load(open(man_path)) if os.path.exists(man_path) else {'tiles': []}
    man0 = (json.load(open(os.path.join(root, 'manifest.json'))).get('walls') if os.path.exists(os.path.join(root, 'manifest.json')) else None) or {}
    walls = {k: v for k, v in man0.items() if k not in set(kinds)} if kinds is not KINDS else {}
    meas = {'top': [], 'side': [], 'block': [], 'bottom': []}
    for i, (x0, y0, x1, y1) in enumerate(boxes(a)):
        k = kinds[i]; m = 3  # trim a few pixels of gutter bleed
        im = key_out(Image.fromarray(a[y0 + m:y1 - m, x0 + m:x1 - m]).resize((SIZE, SIZE), Image.LANCZOS))
        al = np.asarray(im)[..., 3]
        if k == 'straight': meas['top'].append(solid(al, 0, .5))
        if k == 'inner': meas['side'].append(solid(al, 1, .8))
        if k == 'outer': meas['block'].append((solid(al, 0, .1) + solid(al, 1, .1)) / 2)
        if k == 'innerBL': meas['bottom'].append(solid(al[::-1, :], 0, .8))  # wall seen from the room's bottom edge
        if k == 'endL': meas['endL'] = [solid(al, 1, .12)]  # v.0418: where the finished end of a left-hand wall stops
        if k == 'endR': row = al[int(.12 * SIZE), :]; meas['endR'] = [float(np.where(row >= 128)[0][0]) / SIZE]  # where a right-hand wall starts
        n = len([w for w in walls.get(k, []) if w.startswith(f'wall_{k}_')]) + 1; name = f'wall_{k}_{n}.webp'
        im.save(os.path.join(root, name), quality=90, lossless=False); walls.setdefault(k, []).append(name)
    thick = dict((man0.get('thick') or {}) if kinds is not KINDS else {}); thick.update({k: round(float(np.median(v)), 3) for k, v in meas.items() if v})
    if 'bottom' in thick and thick['bottom'] < 0: thick['bottom'] = -thick['bottom']
    walls['thick'] = thick
    man['walls'] = walls; json.dump(man, open(man_path, 'w'), indent=1)
    print(theme, {k: len(v) for k, v in walls.items() if k != 'thick'}, 'thickness', walls['thick'])


if __name__ == '__main__':
    if len(sys.argv) < 3: print(__doc__); sys.exit(1)
    cut(sys.argv[1], sys.argv[2], CORNER_KINDS if '--corners' in sys.argv else KINDS)

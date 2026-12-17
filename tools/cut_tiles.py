#!/usr/bin/env python3
"""Cut a Gemini tile sheet (5 columns x 4 rows, magenta #FF00FF gutters) into labeled map tiles for the 🎲 generator.

Usage:  python tools/cut_tiles.py SHEET.png THEME [--size 256] [--layout batch1|blend]
Writes: assets/tiles/THEME/<kind>_<n>.webp and assets/tiles/THEME/manifest.json (merged with any tiles already there).

Each tile's label (its "kind") comes from its position on the sheet, so the sheet must follow the prompt's order.
Kinds the generator uses (walls are thick stone strips exactly on the tile's edges):
  floor   plain open floor, no walls (used most)    floorx  open floor with something on it (cracks, moss, bones)
  wall1   one wall, on the TOP edge
  corner  walls on the TOP and LEFT edges  corr    walls on the TOP and BOTTOM edges (a corridor)
  dead    walls TOP, LEFT and BOTTOM (open to the right)    rock   solid rock filling the tile
  door    a closed wooden door seen from above, lying left to right across the middle
Kept for later or for features: stairs, safe, trap, pillar, rubble, drain.
The generator turns pieces to fit, so lighting on the sheet must come straight from above (no shadows to one side).
"""
import json, os, sys
from PIL import Image

LAYOUTS = {
    'batch1': ['floor', 'floorx', 'floorx', 'floorx', 'rock',
               'wall1', 'wall1', 'corner', 'corner', 'corr',
               'corr', 'dead', 'dead', 'door', 'rubble',
               'stairs', 'safe', 'trap', 'pillar', 'drain'],
    # v.0409: border sheets, ground A meeting ground B (e.g. stone meets grass). "B" is always on the named edges; the generator
    # turns pieces to fit, same as walls. Cut into a folder named A-B, e.g. assets/tiles/stone-grass/.
    'blend': ['pureA', 'pureA', 'pureB', 'pureB', 'edge',
              'edge', 'edge', 'edge', 'edge', 'outer',
              'outer', 'outer', 'outer', 'inner', 'inner',
              'inner', 'strip', 'strip', 'cap', 'cap'],
}


def is_magenta(px):
    r, g, b = px[:3]
    return r > 200 and b > 200 and g < 90


def cut(sheet_path, theme, size=256, layout='batch1'):
    kinds = LAYOUTS[layout]
    im = Image.open(sheet_path).convert('RGB')
    W, H = im.size
    out_dir = os.path.join(os.path.dirname(__file__), '..', 'assets', 'tiles', theme)
    os.makedirs(out_dir, exist_ok=True)
    man_path = os.path.join(out_dir, 'manifest.json')
    man = json.load(open(man_path)) if os.path.exists(man_path) else {'theme': theme, 'tiles': []}
    count = {}
    for t in man['tiles']:
        count[t['kind']] = count.get(t['kind'], 0) + 1
    px = im.load()
    for i, kind in enumerate(kinds):
        c, r = i % 5, i // 5
        x0, y0, x1, y1 = c * W // 5, r * H // 4, (c + 1) * W // 5, (r + 1) * H // 4
        # trim the magenta gutter: the tile is the box of non-magenta pixels inside this cell
        xs, ys = [], []
        for y in range(y0, y1, 2):
            for x in range(x0, x1, 2):
                if not is_magenta(px[x, y]):
                    xs.append(x); ys.append(y)
        if not xs:
            print(f'cell {i + 1}: empty, skipped'); continue
        box = (min(xs), min(ys), max(xs) + 1, max(ys) + 1)
        side = min(box[2] - box[0], box[3] - box[1])  # tiles are square: keep the centred square
        cx, cy = (box[0] + box[2]) // 2, (box[1] + box[3]) // 2
        sq = (cx - side // 2 + 2, cy - side // 2 + 2, cx + side // 2 - 2, cy + side // 2 - 2)  # 2 px in, so no magenta fringe
        tile = im.crop(sq).resize((size, size), Image.LANCZOS)
        count[kind] = count.get(kind, 0) + 1
        name = f'{kind}_{count[kind]}.webp'
        tile.save(os.path.join(out_dir, name), 'WEBP', quality=88)
        man['tiles'].append({'kind': kind, 'file': name})
        print(f'cell {i + 1}: {kind} -> {name}')
    json.dump(man, open(man_path, 'w'), indent=1)
    print(f'{len(man["tiles"])} tiles in {man_path}')


if __name__ == '__main__':
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    a = sys.argv[1:]
    size = int(a[a.index('--size') + 1]) if '--size' in a else 256
    layout = a[a.index('--layout') + 1] if '--layout' in a else 'batch1'
    cut(a[0], a[1], size, layout)

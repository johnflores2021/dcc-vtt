#!/usr/bin/env python3
"""Cut a Gemini light-source sheet (5x4 on magenta, no gutters) into transparent sprites for 🎲 generated maps.

Usage:  python tools/cut_lights.py SHEET THEME
Writes: assets/tiles/THEME/light_<kind>_<n>.webp and a "lights" block in assets/tiles/THEME/manifest.json.

v.0427 (GM request): wall torches and other lights drawn on the map. Layout of the sheet (from the prompt), with the GM's
picks: the side-view lanterns and the candle shelf were dropped.
  row 1: five wall torches, bracket on the tile's top edge, flame pointing into the tile     -> wall
  row 2: lantern (dropped), candle shelf (dropped), wall brazier bowl, candle cluster, broken torch -> wallx (rarer)
  row 3: five corner torches, bracket in the top-left corner                                 -> corner
  row 4: basket brazier, fire bowl, candelabra, campfire, lantern post (dropped)              -> stand
For each sprite the flame's position is measured (the brightest orange/yellow area), so the game's light sits on the flame.
"""
import json, os, sys
import numpy as np
from PIL import Image

SIZE = 256
PLAN = {(0, c): 'wall' for c in range(5)}
PLAN.update({(1, 2): 'wallx', (1, 3): 'wallx', (1, 4): 'wallx'})
PLAN.update({(2, c): 'corner' for c in range(5)})
PLAN.update({(3, 0): 'stand', (3, 1): 'stand', (3, 2): 'stand', (3, 3): 'stand'})


def key_out(a):
    a = a.astype(np.float32); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mag = np.clip(((r + b) / 2 - g - 60) / 90, 0, 1)
    g2 = np.minimum(g, (r + b) / 2); m = mag > 0
    r = np.where(m, np.minimum(r, g2 + 20), r); b = np.where(m, np.minimum(b, g2 + 20), b)
    return np.dstack([r, g, b, (1 - mag) * 255]).clip(0, 255).astype(np.uint8)


def flame(px):
    a = px.astype(np.float32); r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    hot = (al > 200) & (r > 200) & (g > 120) & (b < 120) & (r - b > 120)  # orange-yellow fire
    if hot.sum() < 20: ys, xs = np.where(al > 128)
    else: ys, xs = np.where(hot)
    return round(float(xs.mean()) / SIZE, 3), round(float(ys.mean()) / SIZE, 3)


def split_flame(px, fx, fy, flip=True):
    """v.0427 (GM: the torches looked upside down): Gemini painted the flames trailing away from the bracket, so on a top
    wall they hang downwards, and once a torch is turned to face another wall they'd point sideways. Fire rises whichever
    way the torch faces, so the flame is cut out as its own sprite (flipped once so its tongues point up) and the game draws
    it upright on top of the turned torch. Returns the torch without its flame, the flame, and the flame's box."""
    a = px.astype(np.float32); r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    S = px.shape[0]; yy, xx = np.mgrid[0:S, 0:S]
    near = (np.hypot(xx / S - fx, yy / S - fy) < .2)
    fire = near & (al > 30) & (r > 140) & (r - b > 70) & (g > 50)
    import cv2
    fire = cv2.dilate(fire.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool) & (al > 10)
    ys, xs = np.where(fire); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    fl = np.zeros_like(px); fl[fire] = px[fire]
    body = px.copy(); body[fire, 3] = 0
    crop = fl[y0:y1, x0:x1]
    if flip: crop = crop[::-1]
    out = np.zeros_like(px); cy, cx = S // 2, S // 2; h, w = crop.shape[:2]
    out[cy - h // 2:cy - h // 2 + h, cx - w // 2:cx - w // 2 + w] = crop  # flame centred on its own square sprite
    return body, out, [round(x0 / S, 3), round(y0 / S, 3), round(x1 / S, 3), round(y1 / S, 3)]


def cut(sheet, theme):
    im = np.asarray(Image.open(sheet).convert('RGB')); H, W = im.shape[:2]; cw, ch = W / 5, H / 4
    root = os.path.join(os.path.dirname(__file__), '..', 'assets', 'tiles', theme); os.makedirs(root, exist_ok=True)
    out = {}
    for (r, c), kind in sorted(PLAN.items()):
        cell = im[int(r * ch):int((r + 1) * ch), int(c * cw):int((c + 1) * cw)]
        px = np.asarray(Image.fromarray(key_out(cell), 'RGBA').resize((SIZE, SIZE), Image.LANCZOS))
        lst = out.setdefault(kind, []); name = f'light_{kind}_{len(lst) + 1}.webp'
        Image.fromarray(px, 'RGBA').save(os.path.join(root, name), quality=90)
        fx, fy = flame(px); ent = {'file': name, 'fx': fx, 'fy': fy}
        if kind in ('wall', 'corner') or (kind == 'wallx' and c == 4):
            body, fl, box = split_flame(px, fx, fy, flip=(kind != 'corner'))
            Image.fromarray(body, 'RGBA').save(os.path.join(root, name), quality=90)
            fname = name.replace('.webp', '_flame.webp'); Image.fromarray(fl, 'RGBA').save(os.path.join(root, fname), quality=90)
            ent.update({'flame': fname, 'fbox': box})
        lst.append(ent)
    p = os.path.join(root, 'manifest.json'); man = json.load(open(p)) if os.path.exists(p) else {'tiles': []}
    man['lights'] = out; json.dump(man, open(p, 'w'), indent=1)
    print(theme, {k: [(d['fx'], d['fy']) for d in v] for k, v in out.items()})


def cut_row(sheet, theme, kind='wall', skip=(), whole=False):
    """v.0427: a single row of 5 wall torches (the GM's second, better torch sheet), replacing that kind's sprites.
    Cells are the row split in five; each is made square (padded at the bottom) so the bracket stays on the top edge."""
    im = np.asarray(Image.open(sheet).convert('RGB')); H, W = im.shape[:2]; cw = W / 5
    root = os.path.join(os.path.dirname(__file__), '..', 'assets', 'tiles', theme)
    p = os.path.join(root, 'manifest.json'); man = json.load(open(p)); lights = man.setdefault('lights', {}); lst = []
    for c in range(5):
        if c in skip: continue
        cell = key_out(im[:, int(c * cw):int((c + 1) * cw)]); h, w = cell.shape[:2]; side = max(h, w)
        sq = np.zeros((side, side, 4), np.uint8); sq[:h, (side - w) // 2:(side - w) // 2 + w] = cell
        px = np.asarray(Image.fromarray(sq, 'RGBA').resize((SIZE, SIZE), Image.LANCZOS))
        name = f'light_{kind}_{len(lst) + 1}.webp'; fx, fy = flame(px)
        if whole:  # v.0444 (GM request): keep the painted flame on the torch (no separate upright flame)
            Image.fromarray(px, 'RGBA').save(os.path.join(root, name), quality=90)
            ff = os.path.join(root, name.replace('.webp', '_flame.webp'))
            if os.path.exists(ff): os.remove(ff)
            lst.append({'file': name, 'fx': fx, 'fy': fy}); continue
        body, fl, box = split_flame(px, fx, fy, flip=True)
        Image.fromarray(body, 'RGBA').save(os.path.join(root, name), quality=90)
        fname = name.replace('.webp', '_flame.webp'); Image.fromarray(fl, 'RGBA').save(os.path.join(root, fname), quality=90)
        lst.append({'file': name, 'fx': fx, 'fy': fy, 'flame': fname, 'fbox': box})
    lights[kind] = lst; json.dump(man, open(p, 'w'), indent=1); print(theme, kind, [(d['fx'], d['fy']) for d in lst])


if __name__ == '__main__':
    if '--row' in sys.argv:  # python tools/cut_lights.py SHEET THEME --row [--skip 4]  (skip is 1-based)
        a = [x for x in sys.argv[1:] if not x.startswith('--')]; sk = {int(sys.argv[sys.argv.index('--skip') + 1]) - 1} if '--skip' in sys.argv else set()
        cut_row(a[0], a[1], skip=sk, whole='--whole' in sys.argv); sys.exit(0)  # --whole: flame stays on the torch
    if len(sys.argv) < 3: print(__doc__); sys.exit(1)
    cut(sys.argv[1], sys.argv[2])

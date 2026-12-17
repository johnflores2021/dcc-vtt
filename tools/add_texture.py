#!/usr/bin/env python3
"""Add a seamless ground texture (one big Gemini image, not a sheet) to a tile set, for the 🎲 generator's continuous floor.

Usage:  python tools/add_texture.py IMAGE THEME [floor|rock] [--size 1024]
Writes: assets/tiles/THEME/tex_<kind>_<n>.webp and lists it under "textures" in assets/tiles/THEME/manifest.json.

v.0412: Gemini paints each square tile as its own little picture, so open floor built from tiles looks like a patchwork.
Instead the generator lays one continuous texture under every open square and draws walls and details on top. The
texture must repeat without a seam. Gemini's "seamless" usually nearly is; this tool mends what is left by blending
the image with a half-shifted copy of itself along the edges (the shifted copy's middle sits on the seam lines).
"""
import json, os, sys
import numpy as np
from PIL import Image


def mend(im):
    a = np.asarray(im).astype(np.float32); h, w = a.shape[:2]
    b = np.roll(np.roll(a, h // 2, 0), w // 2, 1)  # the old edges now run through the middle, the old middle sits on the edges
    ys = np.minimum(np.arange(h), h - 1 - np.arange(h)) / (h * .12); xs = np.minimum(np.arange(w), w - 1 - np.arange(w)) / (w * .12)
    m = np.clip(np.minimum(ys[:, None], xs[None, :]), 0, 1)[..., None]  # 0 right on the edge, 1 a short way in
    m = m * m * (3 - 2 * m)
    return Image.fromarray(np.clip(a * m + b * (1 - m), 0, 255).astype(np.uint8))


def seam_score(im):
    a = np.asarray(im.convert('L')).astype(np.float32)
    inner = (np.abs(a[:, 1:] - a[:, :-1]).mean() + np.abs(a[1:] - a[:-1]).mean()) / 2
    edge = (np.abs(a[:, 0] - a[:, -1]).mean() + np.abs(a[0] - a[-1]).mean()) / 2
    return edge / max(inner, 1e-3)  # about 1 = the seam looks like any other spot; well above 1 = a visible seam


def add(path, theme, kind='floor', size=1024):
    root = os.path.join(os.path.dirname(__file__), '..', 'assets', 'tiles', theme); os.makedirs(root, exist_ok=True)
    im = Image.open(path).convert('RGB'); s = min(im.size)
    im = im.crop(((im.width - s) // 2, (im.height - s) // 2, (im.width - s) // 2 + s, (im.height - s) // 2 + s)).resize((size, size), Image.LANCZOS)
    before = seam_score(im)
    if before > 1.6: im = mend(im)
    man_path = os.path.join(root, 'manifest.json'); man = json.load(open(man_path)) if os.path.exists(man_path) else {'tiles': []}
    tex = man.setdefault('textures', {}).setdefault(kind, [])
    name = f'tex_{kind}_{len(tex) + 1}.webp'; im.save(os.path.join(root, name), quality=90); tex.append(name)
    json.dump(man, open(man_path, 'w'), indent=1)
    print(f'{name}: seam {before:.2f}' + (f' -> mended {seam_score(im):.2f}' if before > 1.6 else ' (clean)'))


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    size = int(sys.argv[sys.argv.index('--size') + 1]) if '--size' in sys.argv else 1024
    if len(args) < 2: print(__doc__); sys.exit(1)
    add(args[0], args[1], args[2] if len(args) > 2 else 'floor', size)

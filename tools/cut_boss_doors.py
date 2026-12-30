#!/usr/bin/env python3
"""Cut a Gemini sheet of boss doors into one picture per door (both leaves, split in the middle when drawn).

Usage:  python tools/cut_boss_doors.py SHEET OUT_FOLDER NAME NAME ...
Writes: OUT_FOLDER/bossdoor_NAME.webp, 1024 x 768

GM request (Dec 30, 2026: every boss gets unique door art): the sheet shows closed double doors on white, 4 wide by 3 high, named here
row by row from the top left. Gemini paints a thin door frame round each, which would swing open with the leaves, so it's cut off
(FRAME, a share of the door's size); white showing through gaps between planks at the bottom becomes shadow.
"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

FRAME = (0.032, 0.042, 0.032, 0.02)  # left, top, right, bottom


def cut(sheet, out, names):
    im = Image.open(sheet).convert('RGB'); a = np.asarray(im)
    lab, _ = ndimage.label(ndimage.binary_dilation(a.min(axis=2) < 225, iterations=4))
    ink = a.min(axis=2) < 225
    boxes = sorted(ndimage.find_objects(lab), key=lambda s: -(s[0].stop - s[0].start) * (s[1].stop - s[1].start))[:len(names)]
    H = a.shape[0] / 4
    boxes.sort(key=lambda s: (round(s[0].start / H), s[1].start))
    os.makedirs(out, exist_ok=True)
    for s, name in zip(boxes, names):
        m = ink[s]; xs = np.where(m.mean(axis=0) > .6)[0]; ys = np.where(m.mean(axis=1) > .6)[0]
        x0, x1, y0, y1 = s[1].start + xs[0], s[1].start + xs[-1] + 1, s[0].start + ys[0], s[0].start + ys[-1] + 1
        w, h = x1 - x0, y1 - y0; l, t, r, b = FRAME
        p = np.asarray(im.crop((round(x0 + w * l), round(y0 + h * t), round(x1 - w * r), round(y1 - h * b)))).copy()
        # paper white joined to the bottom edge only: bone, hats and signs are pale too
        pale, _ = ndimage.label(p.min(axis=2) > 232); low = set(pale[-1]) - {0}
        if low: p[ndimage.binary_dilation(np.isin(pale, list(low)), iterations=3)] = (18, 14, 12)
        path = os.path.join(out, f'bossdoor_{name}.webp')
        Image.fromarray(p).resize((1024, 768), Image.LANCZOS).save(path, quality=88); print(path, (w, h), os.path.getsize(path) // 1024, 'KB')


if __name__ == '__main__':
    cut(sys.argv[1], sys.argv[2], sys.argv[3:])

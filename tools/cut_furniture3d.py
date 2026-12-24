#!/usr/bin/env python3
"""Cut the GM's two furniture sheets into one texture for the 3D board's tables, seats, bookshelf and cabinet.

Usage:  python tools/cut_furniture3d.py SEATS_SHEET SHELVES_SHEET THEME [INTERIORS_SHEET [TOPS_SHEET]]
Writes: assets/tiles/THEME/furniture3d.webp: all eight pieces at fixed places (BOX below; V25_FURN_BOX in
        1586-board-25d-furniture.js has the same numbers), so each piece of furniture is one draw call.

v.0540 (GM request + GM art), both on flat magenta, no text:
  SEATS (2x2):   table top | chair back / round stool seat | beam
  SHELVES (row): bookshelf front | bookshelf side | cabinet front | cabinet side
  INTERIORS (row, v.0544): six bookshelf insides, no frame: alchemy, scrolls, necromancer, pantry, ransacked, scholar. Each is laid
    into the painted bookshelf's own frame (its posts made a little wider, and four of the five shelves used, so nothing is squashed).
  TOPS (3x2, v.0544): six table tops from above: feast, map, alchemy / butcher, cards, ruined.
The magenta is keyed out and everything outside a piece gets its nearest colour (near-black between a shelf's feet).
"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

SIZE = (2048, 2048)  # v.0544: the first art keeps its place at the top left; table tops go on the right
LOOKS = [('alchemy', 0), ('scrolls', 1), ('necro', 1), ('pantry', 1), ('ruined', 0), ('scholar', 1)]  # and whether the top shelf is the one left out
BOX = {'shelf': (8, 8, 325, 640), 'shelfSide': (349, 8, 143, 640), 'cab': (508, 8, 336, 640), 'cabSide': (860, 8, 156, 640),
       'table': (8, 664, 600, 360), 'stool': (624, 664, 360, 360), 'back': (8, 1040, 336, 336), 'beam': (360, 1040, 656, 88)}  # x, y, w, h


def pieces(sheet, count=4):
    im = np.asarray(Image.open(sheet).convert('RGB')).astype(np.int16)
    key = np.median(np.concatenate([im[0], im[-1], im[:, 0], im[:, -1]]), axis=0)
    far = np.abs(im - key).sum(axis=2); pink = (im[..., 0] > im[..., 1] + 40) & (im[..., 2] > im[..., 1] + 25)
    lab, n = ndimage.label(ndimage.binary_opening((far > 190) & ~pink, iterations=2))
    size = ndimage.sum(lab > 0, lab, range(1, n + 1)); out = []
    for i in [int(j) + 1 for j in np.argsort(size)[::-1][:count]]:
        ys, xs = ndimage.find_objects((lab == i).astype(np.int32))[0]
        out.append((ys, xs, lab == i))
    return im, out


def interiors(sheet, front):
    """Six bookshelf fronts: the painted frame with another inside."""
    im = np.asarray(Image.open(sheet).convert('RGB')).astype(np.int16); solid = ~((np.minimum(im[..., 0], im[..., 2]) - im[..., 1] > 60) & (im[..., 2] > 120))
    lab, n = ndimage.label(ndimage.binary_opening(solid, iterations=3)); size = ndimage.sum(lab > 0, lab, range(1, n + 1))
    P = sorted((ndimage.find_objects((lab == int(j) + 1).astype(np.int32))[0] for j in np.argsort(size)[::-1][:6]), key=lambda s: s[1].start)
    f = np.asarray(front); W, H = front.size; (x0, x1, y0, y1), (a, b) = (25, 301, 43, 608), (36, 289)  # the opening in the frame; its narrower width here
    for (ys, xs), (name, skip) in zip(P, LOOKS):
        h, w = ys.stop - ys.start, xs.stop - xs.start; lo, hi = (.205, .994) if skip else (.004, .797)
        part = Image.fromarray(im[ys.start + int(h * lo):ys.start + int(h * hi), xs.start + 4:xs.stop - 4].astype(np.uint8)).resize((b - a, y1 - y0), Image.LANCZOS); g = np.asarray(part).astype(float)
        yy, xx = np.mgrid[0:y1 - y0, 0:b - a]; edge = np.minimum(np.minimum(xx, b - a - 1 - xx) / 9, yy / 16); g *= (.45 + .55 * np.clip(edge, 0, 1))[..., None]  # shade where the frame overhangs
        out = f.copy(); fr = Image.fromarray(f)
        out[:, :a] = np.asarray(fr.crop((0, 0, x0, H)).resize((a, H), Image.LANCZOS)); out[:, b:] = np.asarray(fr.crop((x1, 0, W, H)).resize((W - b, H), Image.LANCZOS)); out[y0:y1, a:b] = g.astype(np.uint8)
        yield name, out


def tops(sheet):
    im, P = pieces(sheet, 6); P.sort(key=lambda p: (p[0].start > im.shape[0] / 2 - 60, p[1].start))
    for (ys, xs, lab), name in zip(P, ['feast', 'map', 'alchemy', 'butcher', 'cards', 'ruined']):
        m = ndimage.binary_fill_holes(lab[ys, xs]); r = np.where(m.mean(axis=1) > .8)[0]; c = np.where(m.mean(axis=0) > .8)[0]; s = (slice(r[0], r[-1] + 1), slice(c[0], c[-1] + 1))
        m = ndimage.binary_erosion(m[s], iterations=4, border_value=1); idx = ndimage.distance_transform_edt(~m, return_distances=False, return_indices=True); px = im[ys, xs][s][idx[0], idx[1]]
        yield name, np.asarray(Image.fromarray(px.astype(np.uint8)).resize((500, 305), Image.LANCZOS))


def main(seats, shelves, theme, inside=None, top=None):
    im1, a = pieces(seats); im2, b = pieces(shelves)
    a.sort(key=lambda p: (p[0].start > im1.shape[0] / 2 - 60, p[1].start)); b.sort(key=lambda p: p[1].start)
    out = Image.new('RGB', SIZE, (60, 45, 32))
    for (im, (ys, xs, lab)), k in zip([(im1, p) for p in a] + [(im2, p) for p in b], ['table', 'back', 'stool', 'beam', 'shelf', 'shelfSide', 'cab', 'cabSide']):
        m = ndimage.binary_fill_holes(lab[ys, xs])
        if k != 'stool':  # trim to the solid body: brackets and bands poke out past the boards
            r = np.where(m.mean(axis=1) > (.25 if k in ('shelf', 'cab') else .88))[0]; c = np.where(m.mean(axis=0) > .85)[0]
            ys, xs = slice(ys.start + r[0], ys.start + r[-1] + 1), slice(xs.start + c[0], xs.start + c[-1] + 1); m = m[r[0]:r[-1] + 1, c[0]:c[-1] + 1]
        m = ndimage.binary_erosion(m, iterations=4, border_value=1)
        idx = ndimage.distance_transform_edt(~m, return_distances=False, return_indices=True); px = im[ys, xs][idx[0], idx[1]]
        px[..., 2] = np.minimum(px[..., 2], np.maximum(px[..., 1], px[..., 0]) + 12)
        if k in ('shelf', 'cab'):
            low = ~m; low[:int(m.shape[0] * .9)] = False; low[:, :int(m.shape[1] * .06)] = False; low[:, -int(m.shape[1] * .06):] = False; px[low] = (16, 12, 9)
        x, y, w, h = BOX[k]; pad = 8; piece = np.asarray(Image.fromarray(px.astype(np.uint8)).resize((w, h), Image.LANCZOS))
        out.paste(Image.fromarray(np.pad(piece, ((pad, pad), (pad, pad), (0, 0)), mode='edge')), (x - pad, y - pad)); print(k, px.shape[1], 'x', px.shape[0])
    if inside:
        x, y, w, h = BOX['shelf']
        for i, (name, px) in enumerate(interiors(inside, out.crop((x, y, x + w, y + h)))):
            X = 8 + i * 341; out.paste(Image.fromarray(np.pad(px, ((8, 8), (8, 8), (0, 0)), mode='edge')), (X - 8, 1400 - 8)); print('shelf_' + name, [X, 1400, w, h])
    if top:
        for i, (name, px) in enumerate(tops(top)):
            X, Y = 1032 + i % 2 * 508, 8 + i // 2 * 321; out.paste(Image.fromarray(np.pad(px, ((8, 8), (4, 4), (0, 0)), mode='edge')), (X - 4, Y - 8)); print('table_' + name, [X, Y, 500, 305])
    p = f'assets/tiles/{theme}/furniture3d.webp'; out.save(p, quality=90, method=6); q = np.asarray(Image.open(p)).astype(int)
    print(p, os.path.getsize(p) // 1024, 'KB, pink pixels left:', int(((q[..., 0] > q[..., 1] + 60) & (q[..., 2] > q[..., 1] + 60)).sum()))


if __name__ == '__main__':
    main(*sys.argv[1:6])

#!/usr/bin/env python3
"""v.0550: wraps the shared 3D body (assets/figures/body3d.json) in Cody's painted figure (assets/figures/cody/*.webp).

Every part of the body is a tube. Its picture in the wrap is that tube unrolled: across = once round it (back, side, front, side,
back), down = from its first ring to its last. For each ring a "rung" says where on the painting its left and right edges are;
the front, side and back paintings are blended round the tube by which way the surface looks.
Run from the repo folder: python tools/bake_body3d_cody.py  ->  assets/figures/cody/body.webp"""
import json, cv2, numpy as np
spec = json.load(open('assets/figures/body3d.json')); N = spec['size']; out = np.zeros((N, N, 3), np.float32); D = 'assets/figures/cody/'
def load(v):  # the painting, its see-through part filled with the nearest paint so an edge never picks up nothing
    im = cv2.imread(D + v + '.webp', cv2.IMREAD_UNCHANGED); solid = cv2.erode((im[..., 3] > 240).astype(np.uint8), np.ones((3, 3), np.uint8))
    _, lab = cv2.distanceTransformWithLabels(1 - solid, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.nonzero(solid); idx = np.zeros(lab.max() + 1, np.int64); idx[lab[ys, xs]] = np.arange(len(ys)); k = idx[lab]
    return cv2.GaussianBlur(im[ys[k], xs[k]][..., :3], (0, 0), .4).astype(np.float32)
V = {v: load(v) for v in ('s', 'e', 'n')}
def sample(rungs, n, w, h, s):  # rungs: one per ring, (view, xl, yl, xr, yr); s: -1..1 across for every texel
    v = np.linspace(0, n - 1, h); i = np.minimum(v.astype(int), n - 2); f = v - i; res = np.zeros((h, w, 3), np.float32)
    for r in range(h):
        a, b = rungs[i[r]], rungs[i[r] + 1]
        if a[0] != b[0]: a = b = (a if f[r] < .5 else b)
        q = [a[k] + (b[k] - a[k]) * f[r] for k in range(1, 5)]; t = (s[r] + 1) / 2
        res[r] = cv2.remap(V[a[0]], (q[0] + (q[2] - q[0]) * t).astype(np.float32)[None], (q[1] + (q[3] - q[1]) * t).astype(np.float32)[None], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)[0]
    return res
def bake(name, front=None, side=None, back=None, inset=.9, flipSide=False, tint=1):
    P = spec['parts'][name]; x, y, w, h = P['cell']; n = len(P['rings']); th = (np.arange(w) + .5) / w * 2 * np.pi - np.pi  # 0 = front, + = the figure's left (picture right)
    sn, cs = np.sin(th), np.cos(th); fold = np.arcsin(np.clip(sn, -1, 1)) / (np.pi / 2); s = np.tile(((sn + fold) / 2 * inset)[None], (h, 1)).astype(np.float32); z = np.tile((cs * inset)[None], (h, 1)).astype(np.float32)
    col = np.zeros((h, w, 3), np.float32); tot = np.zeros((1, w, 1), np.float32)
    for rungs, wt, c in ((front, np.maximum(cs, 0) if side else (cs >= 0) * 1. if back else np.ones(w), s), (side, np.abs(sn), -z if flipSide else z), (back, np.maximum(-cs, 0) if side else (cs < 0) * 1., -s)):
        if not rungs: continue
        k = (np.asarray(wt, np.float32) ** 5)[None, :, None]; col += sample(rungs, n, w, h, c) * k; tot += k
    out[y:y + h, x:x + w] = col / np.maximum(tot, 1e-6) * tint
R = lambda view, *a: [(view, l, y, r, y) for y, l, r in a]
# the paintings: s = front, e = its left side facing right, n = back
bake('head', front=R('s', (143, 125, 178), (138, 112, 190), (130, 107, 197), (117, 103, 200), (97, 101, 202), (75, 100, 203), (54, 101, 202), (37, 104, 199), (22, 112, 190), (13, 122, 176), (9, 140, 165)),
     side=R('e', (139, 122, 158), (136, 104, 166), (127, 88, 168), (112, 76, 169), (94, 69, 171), (75, 66, 173), (54, 66, 175), (36, 70, 174), (20, 80, 164), (12, 95, 150), (8, 110, 135)),
     back=R('n', (128, 92, 142), (124, 88, 150), (116, 82, 156), (104, 78, 160), (90, 76, 164), (72, 75, 165), (54, 76, 164), (36, 80, 160), (21, 90, 150), (12, 100, 140), (8, 112, 128)), inset=.93)
bake('neck', front=R('s', (146, 138, 164), (140, 136, 166), (134, 134, 168)))
tee = R('s', (340, 82, 218), (336, 82, 218), (308, 83, 217), (278, 84, 217), (250, 84, 217), (228, 84, 217), (214, 86, 216), (206, 92, 210), (202, 100, 202), (200, 110, 192))
bake('torso', front=tee, back=[(v, r, a, l, b) for v, l, a, r, b in R('s', (338, 82, 218), (330, 82, 218), (300, 83, 217), (270, 84, 217), (246, 84, 217), (228, 84, 217), (214, 86, 216), (206, 92, 210), (202, 100, 202), (200, 110, 192))], inset=.86)
bake('pelvis', front=R('s', (400, 88, 214), (385, 86, 216), (368, 84, 218), (350, 84, 218)), inset=.88)
slv = R('s', (222, 95, 135), (232, 95, 137), (250, 94, 138), (275, 94, 138), (300, 94, 138), (306, 94, 138))
skin = R('s', (248, 227, 252), (285, 231, 257), (318, 236, 258), (338, 240, 257), (346, 240, 257), (356, 242, 257), (368, 247, 257), (380, 247, 255), (384, 248, 254))
for s in 'LR': bake('arm' + s, front=slv + skin, inset=.8)
for s, f in (('L', R('s', (378, 154, 215), (395, 153, 214), (430, 154, 214), (465, 158, 216), (495, 163, 218), (525, 170, 220), (560, 176, 222), (584, 179, 225), (586, 180, 224), (588, 190, 215))), ('R', R('s', (378, 85, 146), (395, 86, 147), (430, 86, 146), (465, 86, 144), (495, 87, 140), (525, 86, 134), (560, 83, 130), (584, 79, 126), (586, 80, 125), (588, 90, 115)))):
    bake('leg' + s, front=f, side=R('e', (378, 82, 160), (395, 82, 158), (430, 83, 155), (465, 84, 151), (495, 84, 146), (525, 83, 142), (560, 81, 138), (584, 80, 136), (586, 80, 136), (588, 84, 130)), inset=.86)
for s in 'LR':  # shoes: rings run heel to toe, so the side painting is laid along the part and the front painting over the top
    P = spec['parts']['shoe' + s]; x, y, w, h = P['cell']; th = (np.arange(w) + .5) / w * 2 * np.pi - np.pi; t = (np.arange(h) + .5) / h; Z = [r[2] for r in P['rings']]; z = np.interp(t * (len(Z) - 1), range(len(Z)), Z); zf = (z - Z[0]) / (Z[-1] - Z[0])
    up = np.cos(th); X = 82 + zf[:, None] * 87 + 0 * th; bot, top = np.interp(zf, [0, .5, .8, 1], [619, 629, 631, 626])[:, None], np.interp(zf, [0, .3, .5, .7, .85, 1], [602, 600, 595, 602, 611, 617])[:, None]; Y = bot + (top - bot) * (up[None] * .5 + .5); A = cv2.remap(V['e'], X.astype(np.float32), Y.astype(np.float32), cv2.INTER_LINEAR)
    cx, hw = (213, 24) if s == 'L' else (92, 24); X = cx + np.sin(th)[None] * hw * np.ones((h, 1)); Y = 594 + zf[:, None] * 34 + 0 * th; B = cv2.remap(V['s'], X.astype(np.float32), Y.astype(np.float32), cv2.INTER_LINEAR); k = np.clip(up * 2.2 - .9, 0, 1)[None, :, None] * np.clip((zf - .25) * 4, 0, 1)[:, None, None]; out[y:y + h, x:x + w] = A * (1 - k) + B * k
cp = R('n', (131, 85, 148), (138, 68, 175), (150, 52, 190), (165, 36, 206), (190, 28, 212), (222, 36, 208), (275, 38, 207), (340, 38, 211), (400, 28, 214), (450, 20, 222), (488, 12, 230), (508, 8, 234))
P = spec['parts']['cape']; x, y, w, h = P['cell']; n = len(cp); t = np.linspace(-.96, .96, w, dtype=np.float32); r = np.linspace(0, n - 1, h); g = lambda k: np.interp(r, range(n), [c[k] for c in cp])[:, None]
hang = np.interp(r, [0, n - 3, n - 1], [0, 0, 36])[:, None]  # the hem hangs lower in the middle than at the edges
out[y:y + h, x:x + w] = cv2.remap(V['n'], (g(1) + (g(3) - g(1)) * (t[None] + 1) / 2).astype(np.float32), (g(2) + hang * (1 - np.abs(t[None]) ** 2.5)).astype(np.float32), cv2.INTER_LINEAR)
bake('cane', front=R('s', (632, 32, 38), (628, 32, 38), (470, 27, 34), (372, 22, 32), (366, 20, 32), (306, 14, 32), (298, 13, 33), (290, 15, 31), (287, 18, 28)), inset=.6)
bake('fist', front=R('e', (352, 186, 208), (347, 182, 214), (340, 182, 216), (330, 182, 216), (322, 184, 212), (319, 188, 206)), inset=.85)
for s in 'LR': bake('thumb' + s, front=R('s', (300, 236, 250), (310, 236, 250), (320, 238, 252), (330, 240, 252), (334, 242, 250)))
cv2.imwrite(D + 'body.webp', np.clip(out, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90]); cv2.imwrite('/tmp/b3/atlas.png', np.clip(out, 0, 255).astype(np.uint8))

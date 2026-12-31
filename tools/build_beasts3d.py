#!/usr/bin/env python3
"""v.0631 (GM: "id like to start adding real 3d models of the mobs"): the game's 3D Mobs, made from their own painted sheets.
A beast is a few lofts (rings along a line) measured off its side view (`e.webp`) and top view (`top.webp`). Their pictures are laid on from the same two paintings: the side view on what faces sideways, the top view on what
faces up. The painted outlines and anything in front (legs over the belly) are painted out first, so no black lines end up in the middle of a model.
Run from the repo folder: python tools/build_beasts3d.py [NAME]
Writes assets/beasts/NAME.json (v: x y z nx ny nz u v, w: two bones and the first one's share, i, bones) and NAME.webp. Sizes are in squares, +z ahead, +x the animal's left, feet at 0."""
import os, json, sys, cv2, numpy as np
from scipy.ndimage import distance_transform_edt
from scipy.interpolate import PchipInterpolator as Pchip
OUT = 'assets/beasts/'; os.makedirs(OUT, exist_ok=True); N = 1024
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise(h, w, c, seed=1): r = np.random.RandomState(seed).rand(max(2, h // c), max(2, w // c)).astype(np.float32); return cv2.resize(r, (w, h), interpolation=cv2.INTER_CUBIC)
class Paint:  # a painting with everything but the wanted part filled in from its nearest wanted neighbour
    def __init__(s, path, keep=None, drop=(), edge=9, soft=5):
        im = cv2.imread(path, cv2.IMREAD_UNCHANGED); m = np.pad(im[..., 3] > 200, 1)[1:-1, 1:-1].astype(np.uint8); m[0], m[-1], m[:, 0], m[:, -1] = 0, 0, 0, 0
        if keep is not None: k = np.zeros_like(m); cv2.fillPoly(k, [np.int32(keep)], 1); m &= k
        for d in drop: cv2.fillPoly(m, [np.int32(d)], 0)
        m = cv2.erode(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (edge * 2 + 1,) * 2)); i = distance_transform_edt(m == 0, return_distances=False, return_indices=True); a = im[..., :3][i[0], i[1]].astype(np.float32); b = cv2.GaussianBlur(a, (0, 0), soft); s.im = np.where(m[..., None] > 0, a, b)
    def __call__(s, x, y): return cv2.remap(s.im, x.astype(np.float32), y.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
class Beast:
    def __init__(s, name, bones, px, ground, mid): s.n, s.bones, s.px, s.g, s.mid, s.img, s.v, s.w, s.i, s.x, s.y, s.row = name, bones, px, ground, mid, np.zeros((N, N, 3), np.float32), [], [], [], 0, 0, 0
    def cell(s, w, h):
        if s.x + w > N: s.x, s.y, s.row = 0, s.y + s.row, 0
        assert s.y + h <= N, (s.n, 'picture full'); c = (s.x, s.y, w, h); s.x += w; s.row = max(s.row, h); return c
    def sheet(s, P, c, col, bone, flip=False):  # a grid of places in painting pixels (x left, y down, z to the right); col(p, n) paints it, bone(p) says who moves it
        P = np.asarray(P, float); R, K = P.shape[:2]; du, dv = np.gradient(P, axis=1), np.gradient(P, axis=0)
        if np.allclose(P[:, 0], P[:, -1]): du[:, 0] = du[:, -1] = (P[:, 1] - P[:, -2]) / 2
        n = np.cross(du, dv); ln = np.linalg.norm(n, axis=2, keepdims=True); bad = ln[..., 0] < 1e-6; n = n / np.maximum(ln, 1e-9)
        for r in np.where(bad.any(1))[0]: n[r][bad[r]] = (lambda q: q / (np.linalg.norm(q) + 1e-9))(n[min(max(r, 1), R - 2)].mean(0)) if 0 < r < R - 1 else (P[r].mean(0) - P[1 if r == 0 else R - 2].mean(0)) / (np.linalg.norm(P[r].mean(0) - P[1 if r == 0 else R - 2].mean(0)) + 1e-9)
        mid = P.mean((0, 1)); 
        if ((P - P.mean(1, keepdims=True)) * n).sum() < 0 if not flip else False: n = -n if not bad.any() else np.where(bad[..., None], n, -n)
        x, y, w, h = c; gu, gv = np.meshgrid(np.linspace(0, K - 1, w), np.linspace(0, R - 1, h)); big = lambda A: cv2.remap(A.astype(np.float32), gu.astype(np.float32), gv.astype(np.float32), cv2.INTER_LINEAR); s.img[y:y + h, x:x + w] = col(big(P), big(n), gu / (K - 1), gv / (R - 1)); b = len(s.v) // 8
        for r in range(R):
            for k in range(K): p, q = P[r, k], n[r, k]; s.v += [round(float(z), 4) for z in ((p[0]) * s.px, (s.g - p[1]) * s.px, (p[2] - s.mid) * s.px, q[0], -q[1], q[2], (x + .5 + k / (K - 1) * (w - 1)) / N, 1 - (y + .5 + r / (R - 1) * (h - 1)) / N)]; j, m, q2 = bone(p); s.w += [s.bi[j], s.bi[m], round(float(q2), 3)]
        for r in range(R - 1):
            for k in range(K - 1):
                a, d, e, f = b + r * K + k, b + r * K + k + 1, b + (r + 1) * K + k, b + (r + 1) * K + k + 1
                for t in ((a, d, e), (d, f, e)):
                    q = [np.array(s.v[z * 8:z * 8 + 6]) for z in t]; g = np.cross(q[1][:3] - q[0][:3], q[2][:3] - q[0][:3]); 
                    if np.linalg.norm(g) > 1e-9: s.i += t if g @ (q[0][3:] + q[1][3:] + q[2][3:]) > 0 else (t[0], t[2], t[1])
    def loft(s, L, c, col, bone, K=12, sq=1., caps=True):  # rings: (x, y, z, half width, half height, slope): slope turns the ring to face along the line (radians, + = its top leans ahead)
        th = np.linspace(-np.pi, np.pi, K + 1); f = lambda a: np.sign(a) * np.abs(a) ** sq; L = [tuple(l) + (0,) * (6 - len(l)) for l in L]
        if caps: L = [L[0][:3] + (0, 0, L[0][5])] + L + [L[-1][:3] + (0, 0, L[-1][5])]
        s.sheet([[(x + f(np.sin(h)) * a, y - f(np.cos(h)) * b * np.cos(o), z + f(np.cos(h)) * b * np.sin(o)) for h in th] for x, y, z, a, b, o in L], c, col, bone)
    def limb(s, pts, c, col, bone, K=7):  # a leg, a tail, a tooth: (x, y, z, r, r2) along any line
        P = np.array([p[:3] for p in pts], float); D = np.gradient(P, axis=0); rows = []; th = np.linspace(-np.pi, np.pi, K + 1)
        for p, d, q in zip(P, D, pts): d = d / np.linalg.norm(d); u = np.cross(d, (0, 0, 1) if abs(d[2]) < .8 else (0, 1, 0)); u /= np.linalg.norm(u); v = np.cross(u, d); rows.append([p + u * np.sin(h) * q[3] + v * np.cos(h) * (q[4] if len(q) > 4 else q[3]) for h in th])
        rows = [[P[0]] * (K + 1)] + rows + [[P[-1]] * (K + 1)]; s.sheet(rows, c, col, bone)
    def ball(s, at, r, c, col, bone, K=10, M=6): x, y, z = at; r = np.broadcast_to(r, 3); s.sheet([[(x + r[0] * np.sin(a) * np.sin(h), y - r[1] * np.cos(a), z + r[2] * np.sin(a) * np.cos(h)) for h in np.linspace(-np.pi, np.pi, K + 1)] for a in np.linspace(.001, np.pi - .001, M + 1)], c, col, bone)
    def done(s):
        used = s.y + s.row; cv2.imwrite(OUT + s.n + '.webp', np.clip(s.img, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90])
        json.dump({'bones': {k: [p, [round(a[0] * s.px, 4), round((s.g - a[1]) * s.px, 4), round((a[2] - s.mid) * s.px, 4)]] for k, (p, a) in s.bones.items()}, 'v': s.v, 'w': s.w, 'i': [int(q) for q in s.i]}, open(OUT + s.n + '.json', 'w'), separators=(',', ':'))
        print(s.n, len(s.i) // 3, 'triangles, picture used to', used, os.path.getsize(OUT + s.n + '.json') // 1024, 'KB +', os.path.getsize(OUT + s.n + '.webp') // 1024, 'KB')
    bi = property(lambda s: {k: i for i, k in enumerate(s.bones)})
rgb = lambda r, g, b: np.array([b, g, r], np.float32)
plain = lambda c, amt=.12, seed=1: lambda p, n, u, v: rgb(*c) * (1 - amt + 2 * amt * noise(*p.shape[:2], 6, seed))[..., None] * (.86 + .14 * -n[..., 1:2])
along = lambda B: lambda p: (lambda z: next(((b0, b1, 1 - float(sm(z0, z1, z))) for (z0, z1, b0, b1) in B if z <= z1), (B[-1][3], B[-1][3], 1.)))(p[2])  # who moves a place of the trunk, by how far along it is
def curve(Z, *C): F = [Pchip([c[0] for c in C_], [c[1] for c in C_]) for C_ in C]; return [[float(f(z)) for f in F] for z in Z]

def gator():
    D = 'assets/figures/gobblin-gators/'; B = Beast('gobblin-gators', {'hips': [None, (0, 400, 300)], 'chest': ['hips', (0, 380, 420)], 'head': ['chest', (0, 315, 545)], 'jaw': ['head', (0, 338, 560)], 'tail1': ['hips', (0, 385, 205)], 'tail2': ['tail1', (0, 395, 110)],
        **{k: [p, a] for q, sg in (('L', 1), ('R', -1)) for k, p, a in (('foreA' + q, 'chest', (sg * 118, 420, 468)), ('foreB' + q, 'foreA' + q, (sg * 190, 455, 462)), ('hindA' + q, 'hips', (sg * 112, 415, 262)), ('hindB' + q, 'hindA' + q, (sg * 188, 445, 258)))}}, 1.22 / 863, 556, 430)
    legs = [[(195, 345), (300, 345), (335, 420), (320, 560), (200, 560)], [(410, 385), (505, 385), (520, 460), (570, 570), (400, 570)]]
    side = Paint(D + 'e.webp', [(0, 100), (545, 100), (545, 300), (520, 330), (520, 480), (0, 520)], legs, 7); skull = Paint(D + 'e.webp', [(500, 150), (863, 150), (863, 256), (700, 296), (612, 285), (540, 300), (500, 330)], [[(604, 208), (662, 208), (668, 262), (600, 262)]], 6); low = Paint(D + 'e.webp', [(520, 330), (612, 318), (625, 360), (700, 392), (830, 396), (863, 400), (863, 450), (520, 480)], [(630, 330), (720, 372), (840, 392), (840, 350), (640, 300)], 5); leg = [Paint(D + 'e.webp', q, (), 7) for q in ([(205, 365), (290, 360), (318, 430), (315, 556), (205, 556)], [(415, 400), (495, 395), (505, 470), (560, 556), (430, 540)])]
    top = Paint(D + 'top.webp', None, [[(0, 130), (64, 130), (86, 260), (0, 262)], [(338, 130), (272, 130), (252, 260), (338, 262)], [(0, 300), (68, 300), (72, 395), (0, 440)], [(338, 300), (268, 300), (264, 395), (338, 440)], [(200, 432), (240, 432), (240, 486), (200, 486)], [(98, 432), (138, 432), (138, 486), (98, 486)]], 7); T = lambda p: top(169 + p[..., 0] / 1.348, p[..., 2] / 1.348)
    def skin(S, a=.30, b=.72): return lambda p, n, u, v: (lambda k: S(p[..., 2], p[..., 1]) * (1 - k) + T(p) * k)(sm(a, b, -n[..., 1])[..., None])
    Z = [6, 24, 50, 80, 110, 140, 170, 200, 230, 262, 295, 330, 365, 400, 435, 468, 500, 530, 556, 580]
    hi = [(6, 384), (45, 376), (86, 366), (130, 346), (173, 318), (215, 290), (260, 262), (302, 246), (345, 239), (432, 242), (475, 240), (518, 228), (556, 232), (580, 262)]; lo = [(6, 392), (45, 428), (86, 446), (130, 456), (215, 460), (262, 468), (302, 485), (345, 492), (432, 488), (475, 480), (518, 470), (556, 448), (580, 400)]; wd = [(6, 5), (45, 20), (86, 30), (173, 62), (230, 92), (262, 112), (330, 140), (400, 143), (432, 138), (475, 128), (530, 118), (556, 100), (580, 52)]
    who = along([(60, 150, 'tail2', 'tail1'), (165, 250, 'tail1', 'hips'), (300, 420, 'hips', 'chest'), (505, 575, 'chest', 'head')]); B.loft([(0, (a + b) / 2, z, w, (b - a) / 2) for z, (a, b, w) in zip(Z, curve(Z, hi, lo, wd))], B.cell(640, 512), lambda p, n, u, v: (lambda k: skin(side)(p, n, u, v) * (1 - k) + rgb(104, 40, 46) * k)((sm(548, 566, p[..., 2]) * sm(268, 290, p[..., 1]))[..., None]), who, 18, .88)  # the throat is red
    one = lambda b: lambda p: (b, b, 1.)
    Z = [528, 560, 592, 622, 652, 682, 715, 750, 780, 808, 832, 850, 859]; ht = [(528, 225), (560, 205), (600, 190), (652, 186), (690, 199), (740, 203), (780, 200), (808, 188), (832, 188), (859, 212)]; hb = [(528, 325), (560, 318), (600, 300), (622, 291), (660, 296), (690, 296), (715, 282), (760, 276), (800, 257), (840, 248), (859, 232)]; hw = [(528, 96), (560, 112), (600, 114), (652, 108), (690, 92), (740, 78), (800, 66), (832, 58), (850, 44), (859, 26)]
    def pink(p, n, base): k = sm(.45, .8, n[..., 1])[..., None]; r = np.abs(np.sin(p[..., 2] * .16))[..., None]; return base * (1 - k) + (rgb(150, 66, 72) * (.8 + .25 * r)) * k
    B.loft([(0, (a + b) / 2, z, w, (b - a) / 2) for z, (a, b, w) in zip(Z, curve(Z, ht, hb, hw))], B.cell(384, 384), lambda p, n, u, v: pink(p, n, skin(skull)(p, n, u, v)), one('head'), 16, .78)
    Z = [540, 575, 610, 650, 690, 730, 770, 805, 828, 840]; jt = [(540, 345), (575, 338), (610, 340), (650, 362), (690, 380), (730, 392), (770, 398), (828, 396), (840, 402)]; jb = [(540, 455), (575, 456), (610, 448), (650, 432), (690, 428), (770, 432), (828, 432), (840, 424)]; jw = [(540, 98), (575, 112), (610, 114), (650, 104), (690, 88), (730, 74), (770, 66), (805, 58), (828, 42), (840, 22)]
    def maw(p, n, u, v): k = sm(.5, .8, -n[..., 1])[..., None]; g = np.exp(-(p[..., 0] / 34.) ** 2)[..., None]; return low(p[..., 2], np.maximum(p[..., 1], 398 + 0 * p[..., 1])) * (1 - k) + (rgb(140, 58, 66) * (1 - g) + rgb(196, 104, 108) * g) * k
    B.loft([(0, (a + b) / 2, z, w, (b - a) / 2) for z, (a, b, w) in zip(Z, curve(Z, jt, jb, jw))], B.cell(384, 256), maw, lambda p: ('head', 'jaw', float(1 - sm(545, 600, p[2]))), 14, .8)
    B.limb([(0, 382, 600, 30, 10), (0, 388, 660, 38, 11), (0, 388, 720, 34, 10), (0, 392, 765, 20, 6)], B.cell(96, 64), plain((204, 112, 116)), one('jaw'), 8)  # tongue
    tooth = B.cell(24, 24); ivory = plain((236, 226, 196), .05); up, dn, wu, wl = Pchip(*zip(*hb)), Pchip(*zip(*jt)), Pchip(*zip(*hw)), Pchip(*zip(*jw))
    # v.0646 (GM: "some of the teeth in the crocs mouth are floating in the air … mostly the top teeth towards the back"): the snout is round, so out at the side its gum is higher than its lowest point: a tooth starts inside the gum right there, and still ends where it did
    gum = lambda k, x, w, b, sq: k * b * float(np.cos(np.arcsin(min(1, abs(x) / w) ** (1 / sq))) ** sq); tp, bt = Pchip(*zip(*ht)), Pchip(*zip(*jb))
    for sg in (1, -1):
        for z, l in ((650, 13), (680, 17), (708, 14), (738, 24), (764, 15), (790, 17), (815, 26), (838, 15)): x = sg * (wu(z) * .86 - 2); r0 = float((up(z) + tp(z)) / 2 + gum(1, x, wu(z), (up(z) - tp(z)) / 2, .78)) - 7; B.limb([(x * .97, r0, z, 6.5), (x, (r0 + up(z) + l) / 2, z, 4.6), (x * .98, up(z) + l, z + 1, .6)], tooth, ivory, one('head'), 5)
        for z, l in ((665, 13), (695, 18), (725, 14), (752, 22), (780, 14), (806, 24), (824, 15)): x = sg * (wl(z) * .84 - 2); r0 = float((dn(z) + bt(z)) / 2 + gum(-1, x, wl(z), (bt(z) - dn(z)) / 2, .8)) + 7; B.limb([(x * .97, r0, z, 6.5), (x, (r0 + dn(z) - l) / 2, z, 4.6), (x * .98, dn(z) - l, z + 1, .6)], tooth, ivory, one('jaw'), 5)
        # eyes on their bumps: gold with a slit
        B.ball((sg * 74, 204, 630), (34, 26, 40), B.cell(96, 64), skin(skull, .1, .5), one('head'))
        def eye(p, n, u, v): q = np.stack([(p[..., 2] - 636) / 17, (p[..., 1] - 204) / 15], -1); r = np.linalg.norm(q, axis=-1); o = np.where((r < 1)[..., None], rgb(236, 190, 52) * (1.1 - .4 * r)[..., None], rgb(26, 28, 18)); o = np.where(((np.abs(q[..., 0]) < .2 * np.sqrt(np.clip(1 - q[..., 1] ** 2, 0, 1)) + .02) & (r < .95))[..., None], rgb(16, 14, 10), o); return np.where((np.hypot(q[..., 0] + .35, q[..., 1] + .4) < .2)[..., None], rgb(255, 250, 230), o)
        B.ball((sg * 92, 206, 636), (20, 17, 21), B.cell(64, 64), eye, one('head'), 12, 8)
        B.ball((sg * 24, 184, 838), (13, 9, 13), B.cell(32, 32), lambda p, n, u, v: np.where((np.hypot((p[..., 0] - sg * 26) / 6, (p[..., 2] - 842) / 7) < 1)[..., None] & (n[..., 1:2] < 0), rgb(30, 34, 22), T(p)), one('head'), 8, 5)
        # legs: out to the side and down, then a flat foot with claws
        q = 'L' if sg > 0 else 'R'
        for pn, S, A in (('fore', leg[1], [(84, 408, 470, 34, 40), (120, 418, 468, 36, 40), (160, 436, 463, 33, 34), (190, 458, 462, 29, 28), (196, 495, 474, 24, 22), (196, 526, 494, 21, 19), (197, 541, 512, 25, 14), (198, 546, 536, 30, 9), (199, 549, 552, 22, 6)]), ('hind', leg[0], [(72, 400, 262, 44, 56), (112, 410, 262, 48, 56), (152, 424, 262, 42, 48), (184, 448, 256, 34, 36), (190, 490, 250, 26, 26), (190, 524, 258, 22, 21), (192, 541, 278, 26, 14), (194, 546, 304, 31, 9), (195, 549, 320, 23, 6)])):
            bn = (lambda pn: lambda p: (pn + 'A' + q, pn + 'B' + q, float(1 - sm(150, 195, abs(p[0])) * sm(425, 470, p[1]))))(pn); root = 'chest' if pn == 'fore' else 'hips'
            B.limb([(sg * x, y, z, a, b) for x, y, z, a, b in A], B.cell(160, 160), (lambda S: lambda p, n, u, v: S(p[..., 2], p[..., 1]) * (1 - .12 * np.clip(n[..., 1:2], 0, 1)))(S), bn, 9)
            for k in (-1.5, -.5, .5, 1.5): x, y, z = sg * A[-1][0] + k * 14, 547, A[-1][2] - 6; B.limb([(x, y - 3, z, 8, 6), (x + k * 4, y - 1, z + 16, 6, 5), (x + k * 6, y + 5, z + 29, .8)], B.cell(24, 24) if k == -1.5 and pn == 'fore' and sg > 0 else tooth, plain((96, 60, 48), .1) if 0 else ivory, one(pn + 'B' + q), 5)
        # the ridges down the back
        rid = B.cell(16, 16)
        for z in range(30, 520, 30):
            a, b, w = curve([z], hi, lo, wd)[0]; h = (b - a) / 2
            for k in ((.30,) if z < 200 else (.24, .62)): t = k * np.pi / 2 * 1.05; x, y = np.sin(t) ** .88 * w, (a + b) / 2 - np.cos(t) ** .88 * h; r = 6 + 9 * min(1, w / 120); d = np.array([np.sin(t) * .5, -1, 0]); B.limb([(sg * x, y + 5, z, r * .55, r), (sg * (x + d[0] * r * .7), y - r * .55, z - 3, r * .34, r * .62), (sg * (x + d[0] * r), y - r * .95, z - 7, .6)], rid, plain((86, 104, 62), .1), who, 5)
    B.done()

def rat():
    D = 'assets/figures/pack-rat/'; F = lambda X, Y: ((X - 20) / 1.124, Y / 1.125); tail = [(0, 318, 128), (0, 338, 92), (6, 392, 40), (22, 438, 2), (44, 462, -45), (52, 470, -95), (36, 473, -145), (4, 474, -190), (-28, 475, -232)]
    B = Beast('pack-rat', {'hips': [None, (0, 300, 250)], 'chest': ['hips', (0, 260, 440)], 'head': ['chest', (0, 235, 585)], 'jaw': ['head', (0, 290, 690)], 'tail1': ['hips', tail[0]], 'tail2': ['tail1', tail[3]], 'tail3': ['tail2', tail[5]], 'earL': ['head', (62, 190, 612)], 'earR': ['head', (-62, 190, 612)],
        **{k: [p, a] for q, sg in (('L', 1), ('R', -1)) for k, p, a in (('foreA' + q, 'chest', (sg * 74, 315, 478)), ('foreB' + q, 'foreA' + q, (sg * 88, 405, 505)), ('hindA' + q, 'hips', (sg * 96, 320, 262)), ('hindB' + q, 'hindA' + q, (sg * 112, 405, 225)))}}, .00098, 482, 400)
    e = lambda L: [F(*p) for p in L]
    side = Paint(D + 'e.webp', e([(155, 60), (600, 60), (930, 200), (930, 330), (700, 370), (600, 410), (470, 405), (400, 420), (250, 440), (165, 380)]), [e([(640, 150), (735, 110), (780, 170), (745, 215), (720, 262), (655, 255)]), e([(330, 60), (595, 60), (595, 150), (320, 170)])], 6); leg = [Paint(D + 'e.webp', e(q), (), 6) for q in ([(210, 260), (400, 260), (405, 420), (330, 470), (400, 520), (330, 550), (215, 460)], [(530, 260), (640, 260), (610, 400), (640, 480), (700, 520), (650, 545), (590, 520), (510, 400)])]
    top = Paint(D + 'top.webp', None, [[(215 / 490 * a, 640 - 0 - (640 - b)) for a, b in q] for q in ()] or [[(0, 235), (30, 235), (36, 300), (0, 420)], [(215, 235), (185, 235), (179, 300), (215, 420)], [(60, 92), (45, 130), (40, 140), (72, 140), (72, 96)], [(155, 92), (170, 130), (175, 140), (143, 140), (143, 96)], [(0, 140), (50, 140), (40, 230), (0, 230)], [(215, 140), (165, 140), (175, 230), (215, 230)]], 5); T = lambda p: top(107.5 - p[..., 0] / 1.573, (808 - p[..., 2]) / 1.573)
    fur = lambda S, a=.35, b=.75: lambda p, n, u, v: (lambda k: (S(p[..., 2], p[..., 1]) * (1 - k) + T(p) * k) * (1 - .22 * sm(.2, .9, n[..., 1]))[..., None])(sm(a, b, -n[..., 1])[..., None])
    hi = [(X, Y) for X, Y in map(lambda q: F(*q), [(162, 325), (200, 250), (240, 188), (290, 150), (340, 136), (400, 134), (470, 134), (530, 138), (590, 154), (640, 167), (680, 166), (720, 170), (760, 174), (800, 191), (840, 213), (880, 246), (905, 271), (924, 290)])]; lo = [(X, Y) for X, Y in map(lambda q: F(*q), [(162, 372), (200, 402), (240, 428), (290, 440), (340, 432), (400, 420), (470, 408), (530, 408), (590, 398), (640, 384), (680, 364), (720, 352), (760, 349), (800, 347), (840, 345), (880, 340), (905, 330), (924, 310)])]
    wd = [(805, 7), (795, 20), (781, 31), (753, 42), (719, 55), (684, 63), (657, 66), (615, 68), (588, 72), (560, 84), (519, 104), (450, 112), (408, 108), (374, 106), (339, 110), (284, 124), (229, 122), (181, 92), (146, 50), (125, 20)][::-1]
    Z = [126, 140, 160, 185, 215, 250, 285, 320, 355, 390, 425, 460, 495, 530, 560, 590, 620, 650, 680, 710, 735, 758, 778, 794, 804]; who = along([(190, 380, 'hips', 'hips'), (300, 430, 'hips', 'chest'), (540, 625, 'chest', 'head')]); one = lambda b: lambda p: (b, b, 1.)
    B.loft([(0, (a + b) / 2, z, w, (b - a) / 2) for z, (a, b, w) in zip(Z, curve(Z, hi, lo, wd))], B.cell(704, 512), fur(side), who, 18, .95)
    ring = lambda p, n, u, v: rgb(214, 142, 134) * (.80 + .22 * (np.abs((v * 34) % 1 - .5) * 2 > .28) * (.9 + .2 * noise(*u.shape, 5)))[..., None] * (.9 + .1 * -n[..., 1:2]); tz = [q[2] for q in tail]
    B.limb([(*q, r) for q, r in zip(tail, (19, 18, 15.5, 13.5, 11.5, 9.5, 7.5, 5, 1.5))], B.cell(64, 384), ring, lambda p: ('hips', 'tail1', 1 - float(sm(130, 95, p[2]))) if p[2] > 60 else ('tail1', 'tail2', 1 - float(sm(40, -20, p[2]))) if p[2] > -25 else ('tail2', 'tail3', 1 - float(sm(-60, -110, p[2]))), 8)
    pinkc = (208, 134, 124); claw = B.cell(32, 32); toe = plain((222, 156, 146), .06)
    for sg in (1, -1):
        q = 'L' if sg > 0 else 'R'
        # a cupped ear, open to the front and side
        def ear(p, n, u, v): r = np.abs(v * 2 - 1) if 0 else v; return rgb(120, 62, 66) * (1 - sm(.15, .75, r))[..., None] + rgb(222, 146, 140) * sm(.15, .75, r)[..., None]
        ax = np.array([sg * .55, -.25, .80]); ax /= np.linalg.norm(ax); u_ = np.cross((0, 1, 0), ax); u_ /= np.linalg.norm(u_); w_ = np.cross(ax, u_); ctr = np.array([sg * 80, 152, 604]); th = np.linspace(-np.pi, np.pi, 13); ec = B.cell(64, 64)
        disc = lambda depth: [[ctr + (u_ * np.sin(h) * 37 + w_ * np.cos(h) * 45) * r - ax * depth(r) for h in th] for r in (0.001, .4, .75, 1)]
        B.sheet(disc(lambda r: 14 * (1 - r * r)), ec, ear, one('ear' + q), True); B.sheet(disc(lambda r: 14 * (1 - r * r) + 5 * (1 - r ** 4)), B.cell(64, 64), plain((150, 112, 104)), one('ear' + q), True)
        B.ball((sg * 48, 226, 690), (15, 15, 15), B.cell(48, 48), lambda p, n, u, v: np.where((np.hypot(p[..., 2] - 695, p[..., 1] - 219) < 4.5)[..., None], rgb(250, 250, 245), rgb(24, 18, 18) + 26 * np.clip(-n[..., 1:2], 0, 1)), one('head'), 10, 7)
        B.limb([(sg * 5, 300, 776, 5, 4), (sg * 5, 312, 777, 4.5, 3), (sg * 4, 323, 774, 3, 1.5)], claw if 0 else B.cell(16, 16), plain((244, 232, 200), .04), one('head'), 5)
        for k in (0, 1, 2): wy = 278 + k * 9; B.limb([(sg * 22, wy, 768, .9), (sg * 58, wy - 10 + k * 9, 762, .8), (sg * 92, wy - 8 + k * 17, 744, .3)], B.cell(16, 16), plain((206, 196, 184), .04), one('head'), 3)
        for pn, S, A in (('fore', leg[1], [(60, 285, 470, 34, 50), (76, 320, 478, 32, 44), (86, 362, 490, 25, 30), (90, 402, 506, 18, 20), (90, 436, 524, 13, 14), (91, 460, 540, 14, 11), (92, 471, 560, 17, 8), (92, 474, 576, 14, 6)]), ('hind', leg[0], [(74, 285, 262, 44, 74), (100, 322, 268, 42, 70), (112, 365, 262, 34, 54), (114, 402, 236, 23, 32), (114, 430, 224, 15, 18), (115, 454, 240, 14, 13), (116, 470, 272, 17, 9), (117, 474, 304, 14, 6)])):
            bn = (lambda pn: lambda p: (pn + 'A' + q, pn + 'B' + q, float(1 - sm(380, 425, p[1]))))(pn)
            def fl(p, n, u, v, S=S, h=425 if pn == 'fore' else 415): k = sm(h - 14, h + 14, p[..., 1] + 14 * (noise(*u.shape, 5, 3) - .5))[..., None]; return S(p[..., 2], np.minimum(p[..., 1], h - 20)) * (1 - k) + rgb(*pinkc) * (.9 + .2 * noise(*u.shape, 7))[..., None] * k
            B.limb([(sg * x, y, z, a, b) for x, y, z, a, b in A], B.cell(128, 160), fl, bn, 9)
            for k in (-1.5, -.5, .5, 1.5): x, z = sg * A[-1][0] + k * 7.5, A[-1][2] - 4; B.limb([(x, 474, z, 4.6, 4), (x + k * 3, 474, z + 15, 4, 3.6), (x + k * 4.5, 478, z + 27, .8)], claw, toe, one(pn + 'B' + q), 5)
    jz = [(676, 296, 16, 14), (700, 303, 24, 13), (725, 305, 22, 11), (750, 303, 17, 9), (770, 299, 12, 7), (782, 296, 6, 4)]  # the lower jaw: fur below, pink inside
    B.loft([(0, y, z, w, h) for z, y, w, h in jz], B.cell(96, 64), lambda p, n, u, v: (lambda k: side(p[..., 2], np.full_like(p[..., 1], 284)) * .86 * (1 - k) + rgb(150, 70, 76) * k)(sm(.4, .8, -n[..., 1])[..., None]), one('jaw'), 10)
    for sg in (1, -1): B.limb([(sg * 3, 294, 776, 3, 2.5), (sg * 3, 286, 777, 1.2)], claw, toe, one('jaw'), 5)
    B.ball((0, 268, 802), (11, 10, 9), B.cell(32, 32), plain((222, 128, 128), .05), one('head'), 8, 5)
    # what it has picked up, tied on: a bottle cap, half a nut, a marble, a spoon, and the cord round it all
    def cap(p, n, u, v): f = -n[..., 1:2]; return np.where(f > .6, rgb(198, 200, 196) * (.85 + .25 * noise(*u.shape, 8))[..., None], rgb(128, 128, 126) * (.6 + .6 * (np.sin(u * 2 * np.pi * 21) > 0))[..., None])
    yy = Pchip(*zip(*hi)); seat = lambda x, z: float(yy(z)) + 60 * (abs(x) / 108.) ** 2.2
    x, z = 14, 338; y = seat(x, z); B.loft([(x, y + 6, z, 46, 46, np.pi / 2 - .12), (x, y - 14, z + 2, 47, 47, np.pi / 2 - .12), (x, y - 22, z + 3, 43, 43, np.pi / 2 - .12), (x, y - 22.5, z + 3, 36, 36, np.pi / 2 - .12)], B.cell(128, 64), lambda p, n, u, v: np.where((v > .72)[..., None], rgb(204, 206, 200) * (.88 + .2 * noise(*u.shape, 8))[..., None], rgb(136, 136, 132) * (.62 + .55 * (np.sin(u * 2 * np.pi * 21) > 0))[..., None]), who, 16)
    B.ball((2, seat(2, 448) - 4, 446), (30, 20, 40), B.cell(96, 64), lambda p, n, u, v: rgb(196, 128, 66) * (.72 + .3 * ((np.sin(p[..., 2] * .42) * np.sin(p[..., 0] * .42 + 1)) > -.25) + .1 * noise(*u.shape, 4))[..., None], who)
    B.ball((-6, seat(6, 396) - 10, 396), (18, 18, 18), B.cell(48, 48), lambda p, n, u, v: rgb(150, 156, 164) * (.6 + .6 * np.clip(-n[..., 1:2], 0, 1)), who)
    B.ball((-66, seat(66, 456) - 2, 474), (15, 8, 26), B.cell(48, 48), lambda p, n, u, v: rgb(170, 174, 180) * (.75 + .3 * np.clip(-n[..., 1:2], 0, 1)), who, 10, 5); B.limb([(-62, seat(62, 440) - 3, 450, 4), (-54, seat(54, 400) - 5, 400, 3.5), (-48, seat(48, 360) - 6, 360, 5)], B.cell(16, 32), plain((166, 170, 176)), who, 5)
    rope = B.cell(64, 32)
    for z0, dz in ((372, 30), (414, -22), (404, 10)):
        th = np.linspace(-np.pi, np.pi, 25); R = []
        for h in th: z = z0 + dz * np.cos(h) * np.sign(1); a, b, w = curve([z], hi, lo, wd)[0]; H = (b - a) / 2; k = 1.03; up_ = 15 * max(0, np.cos(h)) ** 3; R.append(np.array([np.sin(h) * w * k, (a + b) / 2 - np.cos(h) * (H * k + up_), z]))
        R = np.array(R); rows = [[R[i] + (lambda o: o * np.cos(t) * 4.2 + np.array([0, 0, 1.]) * np.sin(t) * 4.2)((lambda o: o / np.linalg.norm(o))(R[i] * [1, 1, 0] - [0, 290, 0])) for i in range(25)] for t in np.linspace(-np.pi, np.pi, 6)]; B.sheet(np.array(rows).transpose(1, 0, 2), rope, lambda p, n, u, v: rgb(120, 82, 50) * (.7 + .5 * (np.abs((v * 40 + u * 2) % 1 - .5) * 2))[..., None], who)
    B.done()
[f() for k, f in {'gobblin-gators': gator, 'pack-rat': rat}.items() if len(sys.argv) < 2 or sys.argv[1] == k]

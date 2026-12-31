#!/usr/bin/env python3
"""v.0639 (GM: "can we add in 3d models for the remaining models in bogbricks"): the rest of the Bogbricks' Mobs in 3D, like the Gator and the Pack Rat (build_beasts3d.py, whose tools it uses).
Four walk on two legs (Scat Thug, Trash Princess, Riff Roughers, the Crib Daddy) and share a skeleton: hips, chest, head, legA/legB, armA/armB/hand each side, tail1-3, ears. The Rayzer flies. Captain Splatter and Count Coati are
their kind's shape with what hangs on their doors: a captain's cap; a red coat and a gold mask. Shapes are measured off the front and side paintings; the front, back and side paintings are laid on by whichever way a place faces.
Run from the repo folder: python tools/build_bogbricks3d.py [NAME]   Writes assets/beasts/NAME.json and .webp. How they move: 1626-game-beasts.js."""
import os, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build_beasts3d.py')).read(); exec(src[:src.index('def gator():')])
_P0 = Paint.__init__
def _paint(s, path, keep=None, drop=(), edge=9, soft=5):  # the cut-out's purple edge counts as outside, and what's left is a little crisper
    im = cv2.imread(path, cv2.IMREAD_UNCHANGED); b, g, r = [im[..., k].astype(int) for k in range(3)]; pink = (np.minimum(r, b) - g > 5) & (cv2.dilate((im[..., 3] < 200).astype(np.uint8), np.ones((21, 21))) > 0); im[..., 3][pink] = 0
    c = im[..., :3].astype(np.float32); c = np.clip(c + .8 * (c - cv2.GaussianBlur(c, (0, 0), 2.2)), 0, 255); lo = c[..., 1] * 1.0; pk = np.clip((np.minimum(c[..., 2], c[..., 0]) - lo) / 12, 0, 1); c[..., 0] -= (c[..., 0] - lo * .92) * pk * (c[..., 0] > lo * .92); im[..., :3] = np.clip(c, 0, 255).astype(np.uint8)
    q = f'/tmp/_paint{os.getpid()}.png'; cv2.imwrite(q, im); _P0(s, q, keep, drop, edge, soft); os.remove(q)
Paint.__init__ = _paint
I = lambda pts: (lambda P: lambda y: np.interp(y, P[:, 0], P[:, 1]))(np.array(sorted(pts), float))
one = lambda b: lambda p: (b, b, 1.)
def strip(S, P2, k=.55, dark=.16):  # a limb wearing the painting of one: P2 = where each ring is in the painting (x, y, half width there)
    P2 = np.array(P2, float); D = np.gradient(P2[:, :2], axis=0); D /= np.linalg.norm(D, axis=1, keepdims=True) + 1e-9; n = len(P2)
    def col(p, nn, u, v):
        q = np.clip(v * (n + 1) - 1, 0, n - 1); g = lambda A: np.interp(q, np.arange(n), A); s = np.sin((u - .5) * 2 * np.pi) * g(P2[:, 2]) * k; return S(g(P2[:, 0]) - g(D[:, 1]) * s, g(P2[:, 1]) + g(D[:, 0]) * s) * (1 - dark * np.clip(nn[..., 1:2], 0, 1))
    return col
class Walker(Beast):
    def cell(s, w, h):  # tidier than the Beast's: into the free place it fits best, whose rest stays free
        S = s.__dict__.setdefault('free_', [(0, 0, N, N)]); R = [r for r in S if r[2] >= w and r[3] >= h]; assert R, (s.n, 'picture full', w, h); r = min(R, key=lambda q: min(q[2] - w, q[3] - h)); S.remove(r); x, y, W_, H_ = r
        S += [(x + w, y, W_ - w, h), (x, y + h, W_, H_ - h)] if W_ - w < H_ - h else [(x + w, y, W_ - w, H_), (x, y + h, w, H_ - h)]; s.y, s.row = max(s.y, y + h), 0; return (x, y, w, h)
    def limb(s, pts, c, col, bone, K=7):  # like the Beast's, but the rings never turn over where a line bends (an ankle)
        P = np.array([p[:3] for p in pts], float); D = np.gradient(P, axis=0); rows = []; th = np.linspace(-np.pi, np.pi, K + 1); u = None
        for p, d, q in zip(P, D, pts):
            d = d / (np.linalg.norm(d) + 1e-9); u = np.cross(d, (0, 0, 1) if abs(d[2]) < .8 else (0, -1, 0)) if u is None else u - d * (u @ d); u /= np.linalg.norm(u) + 1e-9; v = np.cross(u, d); rows.append([p + u * np.sin(h) * q[3] + v * np.cos(h) * (q[4] if len(q) > 4 else q[3]) for h in th])
        s.sheet([[P[0]] * (K + 1)] + rows + [[P[-1]] * (K + 1)], c, col, bone)
    def proj(s, F, K, S, cf, ck, fy=None, ky=None, sh=2.2, under=.3):  # front, back and side paintings, by which way it faces
        fy, ky = fy or (lambda y: y), ky or (lambda y: y)
        def col(p, n, u, v):
            x, y, z = p[..., 0], p[..., 1], p[..., 2]; w = [np.clip(n[..., 2], 0, 1) ** sh, np.clip(-n[..., 2], 0, 1) ** sh, np.abs(n[..., 0]) ** sh + .25 * np.abs(n[..., 1])]; c = [F(cf + x, fy(y)), K(ck - x, ky(y)), S(z, y)]
            return sum(a[..., None] * b for a, b in zip(w, c)) / (sum(w)[..., None] + 1e-6) * (1 - under * np.clip(n[..., 1:2], 0, 1))
        return col
    def stack(s, rows, c, col, bone, K=18, sq=1., caps=(1, 1)):  # rings lying flat, one under another: (y, middle x, middle z, half width, half depth[, half depth behind])
        th = np.linspace(-np.pi, np.pi, K + 1); f = lambda a: np.sign(a) * np.abs(a) ** sq; R = [tuple(r) + ((r[4],) if len(r) < 6 else ()) for r in rows]
        if caps[0]: R = [(R[0][0], R[0][1], R[0][2], 0, 0, 0)] + R
        if caps[1]: R = R + [(R[-1][0], R[-1][1], R[-1][2], 0, 0, 0)]
        s.sheet([[(x + f(np.sin(h)) * a, y, z + f(np.cos(h)) * (b if np.cos(h) > 0 else d)) for h in th] for y, x, z, a, b, d in R], c, col, bone)
    def shell(s, rows, c, col, bone, K=22, flip=False):  # cloth round something, open where you like: rows of (y or y(angle), x, z, half width, half depth, first angle, last angle)
        s.sheet([[(x + np.sin(h) * a, y(h) if callable(y) else y, z + np.cos(h) * b) for h in np.linspace(h0, h1, K)] for y, x, z, a, b, h0, h1 in rows], c, col, bone, flip)
    def ear(s, at, ax, r, c, outer, inner, rim, bone, deep=13):
        ax = np.array(ax, float); ax /= np.linalg.norm(ax); u_ = np.cross((0, 1, 0), ax); u_ /= np.linalg.norm(u_); w_ = np.cross(ax, u_); w_ = -w_ if w_[1] > 0 else w_; ctr = np.array(at, float); th = np.linspace(-np.pi, np.pi, 15)
        disc = lambda depth: [[ctr + (u_ * np.sin(h) * r[0] * (1 - .28 * max(np.cos(h), 0) ** 2) + w_ * np.cos(h) * r[1]) * q - ax * depth(q) for h in th] for q in (.001, .4, .72, 1)]
        ins = lambda p, n, u, v: rgb(*inner) * (1 - sm(.55, .8, v))[..., None] * (.75 + .25 * v)[..., None] + rgb(*rim) * sm(.55, .8, v)[..., None]
        s.sheet(disc(lambda q: deep * (1 - q * q)), s.cell(c, c), ins, one(bone), True); s.sheet(disc(lambda q: deep * (1 - q * q) + 6 * (1 - q ** 4)), s.cell(c, c), plain(outer), one(bone), True)
    def tufts(s, L, c, col, bone):  # tips of fur standing off the outline: (place, which way, how long, how wide)
        for at, d, l, w in L: at, d = np.array(at, float), np.array(d, float); d /= np.linalg.norm(d); P3 = [at - d * l * .35, at + d * l * .35, at + d * l * .8, at + d * l]; P3[2][1] += l * .12; P3[3][1] += l * .24; s.limb([(*q, w * k, w * k * .5) for q, k in zip(P3, (1, .8, .38, .04))], c, col(at), bone, 5)
    def ruff(s, Z, prof, a0, a1, n, l, w, c, F, bone='head', back=.75, seed=2):  # cheek fur, from the head's own colors
        r = np.random.RandomState(seed); L = []; _, hi, lo, wd = prof
        for z in Z:
            (a, b, q), = curve([z], hi, lo, wd)
            for sg in (1, -1):
                for t in np.linspace(a0, a1, n): t = t + r.uniform(-.09, .09); L.append(((sg * np.sin(t) * q * .97, (a + b) / 2 - np.cos(t) * (b - a) / 2 * .97, z + r.uniform(-7, 7)), (sg * np.sin(t) * .42, -np.cos(t) * .42 + .22, -1.), l * r.uniform(.75, 1.2), w))
        s.tufts(L, c, F, one(bone))
    def eye(s, at, r, c, bone, white=None, look=(.3, -.25), iris=(38, 24, 18)):
        def col(p, n, u, v):
            q = np.stack([(p[..., 0] - at[0]) / r * np.sign(at[0]), (p[..., 1] - at[1]) / r], -1); d = np.hypot(q[..., 0] - .15, q[..., 1]); o = np.broadcast_to(rgb(16, 12, 14), p.shape).copy()
            if white: o = np.where((d > .62)[..., None], rgb(*white), np.where((d > .34)[..., None], rgb(*iris), o))
            return np.where((np.hypot(q[..., 0] - look[0], q[..., 1] - look[1]) < .24)[..., None], rgb(255, 252, 244), o)
        s.ball(at, (r, r, r * .8), s.cell(c, c), col, one(bone), 12, 8)
    def toes(s, x, y, z, w, l, c, col, bone, k=(-1, 0, 1), claw=None):
        for q in k: s.limb([(x + q * w, y - 5, z - 4, w * .52, 5), (x + q * w * 1.25, y - 4, z + l * .6, w * .46, 5), (x + q * w * 1.3, y - 1.5, z + l, w * .2, 2)], c, col, one(bone), 6)
def bones(hips, chest, head, leg, shin, sho, elb, hand, tail, ear):
    B = {'hips': [None, hips], 'chest': ['hips', chest], 'head': ['chest', head], 'tail1': ['hips', tail[0]], 'tail2': ['tail1', tail[1]], 'tail3': ['tail2', tail[2]]}
    for q, sg in (('L', 1), ('R', -1)):
        for n, p, a in (('legA', 'hips', leg), ('legB', 'legA' + q, shin), ('armA', 'chest', sho), ('armB', 'armA' + q, elb), ('hand', 'armB' + q, hand), ('ear', 'head', ear)): B[n + q] = [p, (sg * a[0], a[1], a[2])]
    return B
down = lambda y0, y1, a, b: lambda p: (a, b, 1 - float(sm(y0, y1, p[1])))
trunk = lambda y0, y1: lambda p: ('chest', 'hips', 1 - float(sm(y0, y1, p[1])))
def tailer(B, T, rs, S, P2, c):  # the ringed tail, in three pieces
    z = [t[2] for t in T]; y = [t[1] for t in T]; d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.array(T, float), axis=0), axis=1))]; A = np.array(T, float)
    def who(p): k = float(d[int(((A - p) ** 2).sum(1).argmin())]) / d[-1]; return ('hips', 'tail1', 1 - float(sm(0, .2, k))) if k < .2 else ('tail1', 'tail2', 1 - float(sm(.3, .5, k))) if k < .55 else ('tail2', 'tail3', 1 - float(sm(.6, .8, k)))
    B.limb([(*t, r) for t, r in zip(T, rs)], c, strip(S, P2), who, 11)
fur_ = lambda c, seed=1, amt=.16: lambda p, n, u, v: rgb(*c) * (1 - amt + 2 * amt * noise(*u.shape, 5, seed) * .6 + 2 * amt * noise(*u.shape, 14, seed + 1) * .4)[..., None] * (.80 + .20 * -n[..., 1:2] + .06)
def rope(B, y, cx, cz, rx, rz, r, c, bone, tilt=0, K=26, col=(178, 136, 84)):
    th = np.linspace(-np.pi, np.pi, K + 1); C = [np.array([cx + np.sin(h) * rx, y + tilt * np.cos(h), cz + np.cos(h) * rz]) for h in th]; o = [np.array([np.sin(h), 0, np.cos(h)]) for h in th]
    B.sheet([[C[i] + o[i] * np.cos(t) * r + np.array([0, 1., 0]) * np.sin(t) * r for t in np.linspace(-np.pi, np.pi, 7)] for i in range(K + 1)], c, lambda p, n, u, v: rgb(*col) * (.55 + .55 * np.abs(((v * 34 + u * 1.) % 1) - .5) * 2)[..., None], bone)

RAC = 'assets/figures/scat-thug/'
def racHead(B, D, s=1., eye=None, noseC=(34, 28, 30), S=None, F=None, K=None, cf=240, ck=213, ey=None, off=(0, 0, 0), fy=None, ky=None, prof=None, ears=None, eyeAt=(43, 107, 383), eyeR=10, nose=(0, 130, 452), white=None, tuft=None, ruffZ=(270, 300, 326), rl=46):
    Z, hi, lo, wd = prof; C = B.cell(512, 384); col = B.proj(F, K, S, cf, ck, fy, ky, 2.0, .25); B.loft([(0, (a + b) / 2, z, w, (b - a) / 2) for z, (a, b, w) in zip(Z, curve(Z, hi, lo, wd))], C, col, one('head'), 22, .94)
    B.ruff(ruffZ, (Z, hi, lo, wd), 1.25, 2.25, 4, rl, rl * .37, B.cell(48, 48), lambda at: lambda p, n, u, v: rgb(*(tuft or (150, 134, 116))) * (1.12 - .42 * (1 - v))[..., None] * (.86 + .28 * noise(*u.shape, 5))[..., None] * (1 - .2 * np.clip(n[..., 1:2], 0, 1)))
    for sg in (1, -1): B.eye((sg * eyeAt[0], eyeAt[1], eyeAt[2]), eyeR, 40, 'head', white)
    B.ball(nose, (13, 11, 11), B.cell(40, 40), lambda p, n, u, v: np.where((np.hypot((p[..., 0] + 4) / 5, (p[..., 1] - nose[1] + 6) / 3) < 1)[..., None], rgb(150, 140, 142), rgb(*noseC) * (.8 + .5 * np.clip(-n[..., 1:2], 0, 1))), one('head'), 10, 6)
    for sg in (1, -1): B.ear((sg * ears[0], ears[1], ears[2]), (sg * .42, -.10, .9), ears[3], 72, ears[4], (92, 74, 74), (206, 190, 182), 'ear' + ('L' if sg > 0 else 'R'))

def thug(name='scat-thug', captain=False):
    T = [(0, 402, 152), (0, 432, 122), (4, 468, 88), (12, 500, 52), (22, 522, 18), (34, 536, -14)]
    B = Walker(name, bones((0, 415, 240), (0, 330, 240), (0, 190, 275), (64, 430, 242), (98, 515, 236), (98, 222, 246), (128, 296, 236), (122, 372, 272), (T[0], T[2], T[4]), (76, 74, 300)), 1.05 * .62 / 590, 597, 245)
    e, s_, n_ = RAC + 'e.webp', RAC + 's.webp', RAC + 'n.webp'
    hs = Paint(e, [(228, 105), (245, 65), (300, 38), (345, 50), (462, 118), (462, 152), (425, 184), (345, 200), (300, 196), (236, 150)], [[(266, 0), (338, 0), (338, 60), (322, 86), (272, 86)]], 5); hf = Paint(s_, [(122, 105), (160, 62), (240, 28), (315, 62), (354, 110), (347, 160), (292, 197), (240, 206), (188, 196), (130, 165)], [[(125, 0), (205, 0), (198, 64), (150, 92)], [(355, 0), (275, 0), (282, 64), (330, 92)]], 5); hk = Paint(n_, [(100, 60), (330, 60), (325, 150), (100, 150)], [[(100, 0), (170, 0), (160, 70), (100, 80)], [(325, 0), (255, 0), (262, 70), (325, 80)]], 5)
    prof = ([206, 220, 238, 260, 285, 310, 335, 352, 368, 384, 402, 420, 438, 450, 458], [(206, 118), (220, 86), (238, 64), (260, 50), (285, 42), (310, 42), (335, 52), (352, 66), (368, 82), (384, 98), (402, 110), (420, 117), (438, 121), (450, 124), (458, 131)], [(206, 134), (220, 152), (238, 170), (260, 184), (285, 194), (310, 198), (335, 196), (352, 191), (368, 186), (384, 183), (402, 180), (420, 176), (438, 166), (450, 152), (458, 138)], [(206, 16), (220, 48), (238, 74), (260, 94), (285, 106), (310, 108), (335, 100), (352, 86), (368, 70), (384, 56), (402, 44), (420, 35), (438, 26), (450, 16), (458, 6)])
    racHead(B, RAC, S=hs, F=hf, K=hk, fy=I([(5, 12), (45, 35), (107, 118), (131, 157), (162, 182), (197, 203)]), ky=I([(35, 45), (110, 95), (197, 150)]), prof=prof, ears=(76, 50, 298, (33, 42), (134, 118, 102)))
    # the body, then the vest over it
    tf = Paint(s_, [(150, 190), (328, 190), (335, 400), (380, 470), (340, 485), (290, 478), (235, 470), (228, 430), (205, 380), (150, 335)], [[(330, 330), (410, 330), (410, 470), (325, 470)], [(268, 355), (300, 355), (300, 425), (258, 425)]], 6); tk = Paint(n_, [(112, 165), (310, 165), (318, 330), (330, 440), (258, 440), (240, 415), (170, 415), (150, 440), (105, 440), (110, 330)], [[(60, 335), (165, 335), (165, 445), (60, 445)], [(280, 355), (335, 355), (335, 460), (280, 460)]], 6); ts = Paint(e, [(146, 160), (340, 190), (335, 330), (350, 440), (300, 470), (210, 520), (140, 430)], [[(186, 180), (285, 180), (300, 420), (225, 420)], [(80, 300), (480, 390), (480, 470), (80, 350)], [(140, 350), (225, 350), (225, 455), (140, 455)]], 6)
    body = B.proj(tf, tk, ts, 240, 213, lambda y: np.maximum(y, 300), lambda y: y - 6); rows = [(178, 0, 268, 54, 56, 60), (200, 0, 256, 84, 72, 78), (225, 0, 246, 95, 86, 88), (260, 0, 242, 96, 94, 92), (300, 0, 240, 97, 96, 92), (340, 0, 238, 101, 95, 92), (380, 0, 240, 106, 98, 96), (415, 0, 242, 108, 98, 97), (445, 0, 244, 100, 92, 92), (470, 0, 246, 78, 76, 78), (486, 0, 247, 44, 50, 52)]
    B.stack(rows, B.cell(448, 320), body, trunk(300, 400), 22, .92); a = lambda y: np.interp(y, [r[0] for r in rows], [r[3] for r in rows]); d = lambda y: np.interp(y, [r[0] for r in rows], [r[4] for r in rows])
    op = I([(196, .18), (230, .30), (290, .46), (346, .58)]); rag = lambda y0: lambda h: y0 + 5 * np.sin(h * 9) + 3 * np.sin(h * 23)
    B.shell([(y, 0, 240 + (8 if q < 230 else 0) * 1., a(q) + g, d(q) + g, op(q), 2 * np.pi - op(q)) for y, q, g in ((196, 200, 5), (215, 215, 8), (245, 245, 9), (280, 280, 10), (315, 315, 11), (rag(346), 346, 13))], B.cell(448, 192), lambda p, n, u, v: B.proj(Paint(s_, [(136, 195), (190, 190), (192, 345), (136, 335)], (), 5), tk, ts, 240, 213, None, lambda y: y - 14)(np.stack([-np.abs(p[..., 0]) if 1 else 0, p[..., 1], p[..., 2]], -1), np.stack([n[..., 0], n[..., 1], n[..., 2]], -1), u, v) * (1 - .35 * sm(.94, 1, np.abs(u * 2 - 1)) - .3 * sm(.95, 1, v))[..., None], trunk(300, 400), 30)
    # neckerchief: a roll round the neck with a point in front and a knot behind
    green = Paint(s_, [(170, 185), (305, 185), (238, 288)], (), 6); gcol = lambda p, n, u, v: np.where((n[..., 2:3] > .05), green(240 + p[..., 0], np.clip(p[..., 1], 196, 280)), rgb(98, 122, 62) * (.8 + .3 * noise(*u.shape, 6))[..., None]) * (1 - .25 * np.clip(n[..., 1:2], 0, 1))
    tip = lambda y0, k: lambda h: y0 + k * max(0, np.cos(h)) ** 3; B.shell([(tip(176, 2), 0, 270, 60, 58, -np.pi, np.pi), (tip(182, 6), 0, 266, 78, 74, -np.pi, np.pi), (tip(196, 26), 0, 260, 95, 88, -np.pi, np.pi), (tip(206, 60), 0, 256, 99, 96, -np.pi, np.pi), (tip(210, 78), 0, 254, 95, 97, -np.pi, np.pi)], B.cell(256, 128), gcol, one('chest'), 26)
    lf = B.cell(48, 48); leaf = plain((104, 130, 66), .15)
    for sg, dx, dy in ((1, 34, 12), (-1, 34, 12), (1, 16, 44), (-1, 16, 44)): B.limb([(0, 194, 170, 7, 7), (sg * dx * .6, 194 + dy * .5, 158, 13, 4), (sg * dx, 194 + dy, 152, 9, 3), (sg * dx * 1.25, 194 + dy * 1.3, 150, 1, 1)], lf, leaf, one('chest'), 6)
    rp = B.cell(48, 256); [rope(B, y, 0, 241, a(y) + 6, d(y) + 6, 6.2, rp, one('hips'), t) for y, t in ((368, 5), (382, -3))]
    for x, l in ((34, 46), (46, 34)): B.limb([(x, 376, 344, 5), (x + 2, 376 + l * .5, 350, 4.5), (x - 2, 376 + l, 348, 4), (x - 2, 382 + l, 348, 1)], rp, plain((168, 128, 80), .2), one('hips'), 6)
    for k in range(3): r = 30 - 4 * k; B.sheet([[(-(a(420) + 6 + 3 * k) + np.cos(t) * 2.4, 424 + np.sin(h) * r * 1.15 + np.sin(t) * 2.4 * np.sin(h), 214 + np.cos(h) * r + np.sin(t) * 2.4 * np.cos(h)) for t in np.linspace(-np.pi, np.pi, 6)] for h in np.linspace(-np.pi, np.pi, 17)], B.cell(24, 24) if not k else lf, plain((112, 104, 96), .1), one('hips'))
    B.ball((70, 420, 168), (36, 42, 30), B.cell(96, 96), fur_((150, 104, 62), 5, .2), one('hips')); B.limb([(70, 384, 168, 9), (70, 372, 166, 15), (70, 366, 166, 1)], lf, plain((140, 96, 58)), one('hips'), 8)
    limbs(B, Paint(s_, [(60, 190), (150, 200), (135, 300), (115, 400), (60, 400), (55, 280)], [[(0, 290), (70, 290), (110, 350), (110, 420), (0, 420)]] and [], 4), [(118, 212, 30), (104, 240, 30), (90, 275, 24), (88, 310, 22), (90, 345, 20), (88, 368, 18), (86, 385, 18)], [(84, 208, 250, 34, 36), (106, 236, 244, 31, 34), (124, 272, 238, 25, 28), (128, 302, 238, 23, 25), (126, 336, 254, 19, 21), (123, 360, 268, 18, 18), (121, 378, 276, 18, 19), (120, 392, 280, 13, 14)], (60, 50, 46),
        Paint(s_, [(255, 420), (390, 420), (385, 500), (335, 545), (390, 597), (300, 597), (295, 530), (255, 480)], (), 5), [(322, 430, 52), (335, 460, 48), (338, 490, 38), (325, 520, 22), (318, 548, 14), (320, 572, 14), (330, 588, 16), (344, 590, 12)], [(62, 418, 242, 52, 62), (76, 452, 246, 52, 58), (90, 486, 246, 41, 44), (99, 516, 236, 25, 28), (103, 545, 230, 17, 19), (105, 570, 238, 18, 17), (107, 586, 262, 23, 11), (108, 589, 288, 22, 8)], (62, 52, 48))
    tailer(B, T, (24, 28, 31, 32, 26, 6), Paint(e, [(0, 540), (60, 470), (120, 400), (165, 390), (165, 450), (110, 520), (40, 560), (0, 560)], [[(80, 300), (200, 330), (200, 372), (80, 350)]], 4), [(150, 412, 24), (126, 440, 27), (92, 470, 30), (58, 498, 30), (30, 520, 24), (10, 534, 10)], B.cell(160, 256))
    # the spear, at the hip, and a pellet in the other fist
    dv = np.array([0, .30, .95]); h0 = np.array([-120, 384, 282]); sp = lambda q: tuple(h0 + dv * q); B.limb([(*sp(-150), 6.5), (*sp(-148), 7), (*sp(0), 7), (*sp(150), 6.5)], B.cell(48, 192), lambda p, n, u, v: rgb(140, 78, 58) * (.75 + .3 * noise(*u.shape, 5) + .1 * np.sin(u * 40))[..., None], one('handR'), 8)
    B.limb([(*sp(128), 8.5), (*sp(140), 10), (*sp(152), 8.5)], rp, plain((190, 160, 110), .2), one('handR'), 8); B.limb([(*sp(146), 5, 4), (*sp(162), 14, 5), (*sp(196), 9, 3.5), (*sp(232), .8, .6)], B.cell(48, 64), lambda p, n, u, v: rgb(226, 212, 182) * (.78 + .3 * noise(*u.shape, 7))[..., None], one('handR'), 6)
    B.ball((120, 398, 296), (15, 14, 15), B.cell(40, 40), fur_((176, 106, 62), 8), one('handL'))
    if captain: capHat(B)
    B.done()
def limbs(B, SA, a2, A, ac, SL, l2, L, lc):  # arms and legs, both sides from one painting; hands and feet with fingers
    ca, cl, cf, ct = B.cell(128, 224), B.cell(160, 224), B.cell(48, 48), B.cell(48, 48)
    for sg in (1, -1):
        q = 'L' if sg > 0 else 'R'; ey, wy, ky = B.bones['armB' + q][1][1], B.bones['hand' + q][1][1], B.bones['legB' + q][1][1]
        arm = lambda p: ('chest', 'armA' + q, 1 - float(sm(B.bones['armA' + q][1][0] * sg - 22, B.bones['armA' + q][1][0] * sg - 2, abs(p[0])))) if p[1] < ey - 45 else ('armA' + q, 'armB' + q, 1 - float(sm(ey - 16, ey + 16, p[1]))) if p[1] < (ey + wy) / 2 else ('armB' + q, 'hand' + q, 1 - float(sm(wy - 12, wy + 6, p[1])))
        B.limb([(sg * x, y, z, r, r2) for x, y, z, r, r2 in A], ca, strip(SA, a2), arm, 11); x, y, z = A[-1][:3]; f = fur_(ac, 3)
        for k in (-1.2, -.4, .4, 1.2): B.limb([(sg * (x + 6), y - 4, z + k * 9 - 2, 5.5), (sg * (x - 2), y + 12, z + k * 8, 5), (sg * (x - 14), y + 8, z + k * 7, 3.5), (sg * (x - 16), y + 4, z + k * 7, 1)], cf, f, one('hand' + q), 6)
        leg = lambda p: ('hips', 'legA' + q, 1 - float(sm(L[0][1] - 10, L[1][1] + 6, p[1]))) if p[1] < L[1][1] + 6 else ('legA' + q, 'legB' + q, 1 - float(sm(ky - 20, ky + 16, p[1])))
        B.limb([(sg * x, y, z, r, r2) for x, y, z, r, r2 in L], cl, strip(SL, l2), leg, 11); x, y, z = L[-1][:3]; B.toes(sg * x, y + 6, z + 2, L[-1][3] * .62, 24, ct, fur_(lc, 4), 'legB' + q)
def capHat(B):  # a captain's cap, a size too small
    w = lambda p, n, u, v: rgb(236, 232, 220) * (.80 + .16 * noise(*u.shape, 9) + .08 * -n[..., 1])[..., None]; c = B.cell(160, 96)
    B.stack([(22, 0, 300, 78, 70), (26, 0, 300, 86, 78), (34, 0, 300, 80, 72), (44, 0, 300, 66, 62)], c, w, one('head'), 20, 1., (1, 0)); band = lambda p, n, u, v: np.where((np.abs(v - .5) < .16)[..., None], rgb(206, 164, 70) * (.7 + .5 * np.abs(((u * 40) % 1) - .5) * 2)[..., None], rgb(30, 30, 40))
    B.stack([(40, 0, 300, 68, 64), (62, 0, 300, 72, 68)], B.cell(192, 32), band, one('head'), 20, 1., (0, 0)); th = np.linspace(-1.1, 1.1, 13); B.sheet([[(np.sin(h) * (70 + 30 * q), 62 + 12 * q + 10 * q * abs(np.sin(h)) ** 2 * -1, 300 + np.cos(h) * (66 + 34 * q)) for h in th] for q in (0, .5, 1)], B.cell(96, 32), lambda p, n, u, v: rgb(26, 26, 32) * (1 + .9 * np.exp(-((v - .5) / .15) ** 2))[..., None], one('head'))
    B.ball((0, 44, 366), (13, 15, 6), B.cell(32, 32), lambda p, n, u, v: rgb(224, 182, 78) * (.7 + .5 * np.clip(-n[..., 1:2], 0, 1)), one('head'), 10, 5)
PRI = 'assets/figures/trash-princess/'
def princess():
    T = [(0, 470, 118), (4, 490, 92), (10, 512, 58), (18, 532, 24), (28, 546, -8), (38, 552, -34)]
    B = Walker('trash-princess', bones((0, 415, 180), (0, 300, 176), (0, 200, 186), (52, 470, 196), (60, 530, 192), (74, 248, 172), (104, 322, 178), (98, 394, 204), (T[0], T[2], T[4]), (68, 84, 198)), 1.05 * .60 / 598, 612, 180)
    e, s_, n_ = PRI + 'e.webp', PRI + 's.webp', PRI + 'n.webp'
    hs = Paint(e, [(140, 150), (150, 110), (185, 82), (240, 82), (280, 100), (338, 160), (336, 178), (300, 196), (240, 208), (190, 198), (150, 180)], [[(172, 40), (222, 40), (222, 122), (186, 122)]], 5); hf = Paint(s_, [(118, 150), (150, 100), (218, 78), (286, 100), (318, 150), (296, 186), (218, 208), (140, 186)], [[(120, 40), (175, 40), (172, 100), (140, 118)], [(312, 40), (262, 40), (264, 100), (296, 118)], [(180, 0), (290, 0), (284, 92), (190, 92)]], 5); hk = Paint(n_, [(70, 110), (240, 110), (250, 165), (200, 200), (120, 200), (68, 165)], [[(60, 40), (118, 40), (116, 110), (74, 116)], [(250, 40), (192, 40), (194, 110), (236, 116)]], 5)
    prof = ([128, 140, 156, 176, 200, 222, 242, 258, 272, 288, 304, 318, 328, 336], [(128, 142), (140, 116), (156, 96), (176, 84), (200, 78), (222, 80), (242, 90), (258, 102), (272, 116), (288, 130), (304, 142), (318, 150), (328, 154), (336, 160)], [(128, 154), (140, 172), (156, 186), (176, 198), (200, 206), (222, 206), (242, 204), (258, 201), (272, 197), (288, 192), (304, 186), (318, 180), (328, 174), (336, 166)], [(128, 14), (140, 46), (156, 72), (176, 92), (200, 101), (222, 97), (242, 84), (258, 68), (272, 54), (288, 42), (304, 33), (318, 25), (328, 17), (336, 6)])
    racHead(B, PRI, S=hs, F=hf, K=hk, cf=217, ck=160, fy=I([(60, 60), (84, 82), (142, 145), (160, 175), (178, 188), (206, 206)]), ky=I([(80, 90), (140, 130), (206, 190)]), prof=prof, ears=(70, 92, 196, (29, 33), (118, 102, 90)), eyeAt=(33, 142, 262), eyeR=13, nose=(0, 162, 333), white=(240, 236, 226), ruffZ=(182, 202, 220), rl=38, tuft=(140, 124, 110))
    # black bin-bag dress: a bodice, a full skirt, and a petticoat of old newspaper
    df = Paint(s_, [(158, 260), (262, 260), (258, 330), (345, 450), (320, 470), (110, 440), (170, 330)], [[(170, 215), (270, 215), (262, 320), (170, 320)], [(235, 300), (330, 290), (330, 390), (235, 392)], [(285, 380), (375, 340), (375, 450), (296, 440)]], 6); bag_ = lambda p, n, u, v: (df(217 + p[..., 0] * .9, p[..., 1]) * .5 + rgb(38, 40, 48) * .62) * (.80 + .55 * np.clip(np.sin(p[..., 0] * .11 + p[..., 1] * .045 + 2 * noise(*u.shape, 40)), 0, 1) ** 6 + .25 * np.clip(-n[..., 1], 0, 1))[..., None]
    B.stack([(212, 0, 178, 30, 32), (228, 0, 178, 52, 44), (240, 0, 178, 70, 50)], B.cell(192, 64), fur_((126, 110, 98), 4), one('chest'), 18, .95, (1, 0))
    B.stack([(238, 0, 180, 69, 52, 48), (262, 0, 184, 72, 60, 50), (290, 0, 182, 64, 54, 48), (318, 0, 179, 56, 47, 46), (334, 0, 178, 54, 46, 46)], B.cell(256, 128), bag_, trunk(300, 345), 20, .95, (0, 0)); rope(B, 336, 0, 178, 57, 49, 4.5, B.cell(24, 96), one('hips'), 0, 20, (54, 56, 64))
    th = np.linspace(-np.pi, np.pi, 41); skirtBone = lambda p: ('hips', 'legA' + ('L' if p[0] > 0 else 'R'), 1 - .5 * float(sm(380, 480, p[1])) * min(1, abs(p[0]) / 60)); fold = lambda k: [1 + k * np.cos(9 * h) for h in th]
    def skirt(rows, c, col, saw): B.sheet([[(np.sin(h) * a * f, y + saw(h) * (i == len(rows) - 1), 178 + np.cos(h) * b * f) for h, f in zip(th, fold(k))] for i, (y, a, b, k) in enumerate(rows)], c, col, skirtBone)
    skirt([(334, 54, 46, 0), (352, 72, 62, .02), (385, 92, 80, .04), (420, 106, 93, .055), (448, 114, 100, .065), (466, 117, 103, .07)], B.cell(512, 192), bag_, lambda h: 9 * np.sin(7 * h + 1) + 5 * np.sin(17 * h)); skirt([(420, 92, 80, .03), (462, 110, 96, .06), (500, 121, 106, .08)], B.cell(512, 96), lambda p, n, u, v: (lambda t: rgb(226, 212, 176) * (.62 + .30 * np.sin(u * 2 * np.pi * 9) * .4 + .22 * v)[..., None] * (1 - .42 * t[..., None]))(((v * 26) % 1 < .32) * (np.sin(u * 420 + np.floor(v * 26) * 3) > -.4) * ((u * 18 % 1) > .16)), lambda h: 7 * np.sin(13 * h) + 4 * np.sin(29 * h))
    # a yellow curtain for a cape
    ck_ = Paint(n_, [(90, 205), (235, 205), (285, 420), (50, 420)], [[(60, 430), (240, 430), (240, 400), (60, 400)]], 6); cr = lambda p, n, u, v: np.where(n[..., 2:3] < 1, ck_(160 - p[..., 0] * 1.02, p[..., 1] + 4), 0)
    rag = lambda y0: lambda h: y0 + 9 * np.sin(h * 11) + 6 * np.sin(h * 23 + 1); B.shell([(224, 0, 176, 66, 54, 1.0, 2 * np.pi - 1.0), (240, 0, 172, 84, 62, 1.35, 2 * np.pi - 1.35), (290, 0, 160, 92, 76, 1.75, 2 * np.pi - 1.75), (350, 0, 146, 104, 88, 1.9, 2 * np.pi - 1.9), (rag(414), 0, 128, 122, 98, 1.95, 2 * np.pi - 1.95)], B.cell(320, 256), cr, lambda p: ('chest', 'hips', 1 - .6 * float(sm(260, 420, p[1]))), 22)
    B.shell([(210, 0, 184, 46, 44, -np.pi, np.pi), (218, 0, 184, 64, 56, -np.pi, np.pi), (228, 0, 182, 72, 62, -np.pi, np.pi), (234, 0, 180, 68, 58, -np.pi, np.pi)], B.cell(192, 48), lambda p, n, u, v: rgb(212, 164, 62) * (.72 + .3 * np.sin(u * 60) * .4 + .2 * -n[..., 1])[..., None], one('chest'), 22)
    gold = lambda p, n, u, v: rgb(208, 158, 66) * (.62 + .5 * np.clip(-n[..., 1:2], 0, 1) + .3 * noise(*u.shape, 6)[..., None]); gc, sc = B.cell(48, 48), B.cell(32, 32); steel_ = plain((168, 174, 182), .14)
    for t in np.linspace(-1, 1, 9): B.ball((44 * t, 246 + 34 * (1 - t * t), 230 + 8 * (1 - t * t)), (6.5, 6.5, 4), gc if int(round((t + 1) * 4)) % 2 else sc, gold if int(round((t + 1) * 4)) % 2 else steel_, one('chest'), 7, 4)
    B.ball((0, 298, 241), (9, 13, 5), gc, gold, one('chest'), 7, 4)
    # her crown, with a bottle cap on it
    n = 41; th2 = np.linspace(-np.pi, np.pi, n); zig = lambda h: 30 + 16 * np.abs(((h / (2 * np.pi) * 7) % 1) * 2 - 1); X0, Z0 = 14, 208
    cc = lambda p, n_, u, v: rgb(214, 164, 70) * (.60 + .35 * noise(*u.shape, 7) + .30 * (np.abs(v - .85) < .06) + .12 * (np.sin(u * 60) > .6))[..., None]; B.sheet([[(X0 + np.sin(h) * r, y0 - (zig(h) if k == 2 else 0), Z0 + np.cos(h) * r) for h in th2] for k, (y0, r) in enumerate(((90, 38), (76, 39), (76, 45)))][::-1], B.cell(256, 64), cc, one('head')); B.sheet([[(X0 + np.sin(h) * 37 * q, 84, Z0 + np.cos(h) * 37 * q) for h in th2] for q in (.01, 1)], B.cell(24, 24), plain((120, 40, 40)), one('head'))
    B.loft([(X0 - 16, 34, Z0 - 34, 25, 25), (X0 - 16, 34, Z0 - 28, 26, 26)], B.cell(64, 48), lambda p, n, u, v: np.where((np.abs(n[..., 2:3]) > .7), rgb(178, 184, 190) * (.8 + .3 * noise(*u.shape, 6))[..., None], rgb(120, 126, 134)), one('head'), 14)
    limbs(B, Paint(e, [(174, 235), (240, 235), (246, 330), (236, 400), (170, 330)], (), 4), [(205, 250, 26), (203, 275, 24), (200, 300, 20), (204, 322, 18), (214, 345, 16), (224, 372, 15), (229, 390, 16)], [(68, 240, 174, 25, 27), (86, 270, 172, 22, 25), (100, 300, 172, 19, 21), (105, 326, 178, 18, 19), (104, 356, 188, 15, 16), (101, 382, 198, 15, 16), (98, 402, 205, 14, 17), (96, 414, 208, 10, 11)], (226, 212, 184),
        Paint(s_, [(240, 505), (300, 505), (330, 610), (240, 610)], (), 4), [(278, 530, 22), (277, 545, 20), (276, 560, 14), (278, 575, 13), (284, 590, 15), (296, 602, 12)], [(50, 480, 190, 27, 30), (55, 510, 192, 24, 27), (58, 540, 190, 16, 18), (60, 568, 188, 13, 14), (61, 590, 198, 15, 15), (62, 602, 214, 17, 9), (62, 604, 234, 15, 7)], (104, 72, 66))
    tailer(B, T, (22, 26, 30, 30, 24, 5), Paint(e, [(0, 540), (40, 490), (100, 470), (140, 480), (135, 530), (60, 572), (0, 572)], [[(110, 470), (150, 470), (150, 520), (128, 520)]], 4), [(130, 500, 24), (108, 506, 27), (76, 516, 30), (48, 532, 28), (24, 545, 20), (8, 550, 9)], B.cell(160, 256))
    # a dead goldfish to throw, and her handbag (a small bin bag)
    F_ = lambda p, n, u, v: np.where((v < .30)[..., None], rgb(140, 156, 142), rgb(206, 134, 56)) * (.70 + .3 * noise(*u.shape, 4) + .2 * -n[..., 1])[..., None]; h = np.array([-97, 416, 212]); B.limb([(*(h + q), r, r2) for q, r, r2 in (((0, -34, 12), 5, 7), ((0, -26, 10), 11, 14), ((0, -8, 5), 12, 17), ((0, 14, 0), 9, 12), ((0, 28, -4), 5, 6), ((0, 44, -8), 4, 17), ((0, 54, -10), 1.5, 21))], B.cell(64, 96), F_, one('handR'), 9)
    bk = B.cell(96, 96); sh_ = lambda p, n, u, v: rgb(34, 36, 42) * (.8 + 1.5 * np.clip(np.sin(p[..., 0] * .3 + p[..., 1] * .2), 0, 1) ** 6)[..., None]; B.ball((122, 398, 196), (28, 32, 27), bk, sh_, one('armBL')); B.limb([(120, 372, 194, 8), (119, 362, 193, 12), (118, 356, 192, 2)], bk, sh_, one('armBL'), 7); B.limb([(120, 364, 192, 2.6), (128, 332, 186, 2.6), (112, 312, 176, 2.6), (92, 326, 178, 2.6), (106, 360, 190, 2.6)], bk, sh_, one('armBL'), 5)
    B.done()

DAD = 'assets/figures/hide-hitter-crib-daddy/'
def daddy():
    T = [(0, 440, 140), (0, 464, 112), (6, 490, 78), (14, 512, 46), (24, 526, 18), (34, 532, -6)]
    B = Walker('hide-hitter-crib-daddy', bones((0, 420, 255), (0, 310, 245), (0, 190, 262), (74, 460, 250), (96, 530, 244), (112, 230, 236), (152, 312, 240), (146, 392, 272), (T[0], T[2], T[4]), (82, 78, 278)), 1.05 * .98 / 592, 600, 250)
    e, s_, n_ = DAD + 'e.webp', DAD + 's.webp', DAD + 'n.webp'
    hs = Paint(e, [(206, 140), (212, 105), (250, 85), (350, 92), (395, 128), (396, 146), (360, 168), (320, 176), (250, 172), (212, 160)], [[(200, 0), (380, 0), (380, 82), (300, 84), (200, 72)], [(248, 40), (300, 40), (300, 120), (268, 120)]], 5); hf = Paint(s_, [(110, 130), (135, 95), (210, 85), (285, 95), (312, 130), (296, 170), (210, 190), (128, 170)], [[(100, 0), (320, 0), (300, 70), (210, 92), (120, 96)]], 5); hk = Paint(n_, [(112, 100), (290, 100), (300, 140), (110, 140)], (), 5)
    prof = ([196, 208, 224, 246, 270, 294, 314, 330, 344, 358, 372, 384, 392, 398], [(196, 118), (208, 92), (224, 72), (246, 58), (270, 52), (294, 56), (314, 68), (330, 84), (344, 100), (358, 112), (372, 120), (384, 125), (392, 128), (398, 133)], [(196, 134), (208, 154), (224, 168), (246, 180), (270, 188), (294, 190), (314, 188), (330, 184), (344, 180), (358, 176), (372, 170), (384, 160), (392, 150), (398, 140)], [(196, 16), (208, 54), (224, 78), (246, 95), (270, 103), (294, 101), (314, 90), (330, 74), (344, 60), (358, 48), (372, 38), (384, 28), (392, 18), (398, 6)])
    racHead(B, DAD, S=hs, F=hf, K=hk, cf=210, ck=214, fy=I([(50, 60), (85, 95), (108, 113), (130, 142), (155, 165), (190, 190)]), ky=I([(60, 100), (110, 115), (190, 140)]), prof=prof, ears=(80, 74, 276, (28, 32), (128, 112, 98)), eyeAt=(35, 108, 334), eyeR=10, nose=(0, 136, 396), white=(226, 206, 120), ruffZ=(244, 268, 290), rl=44)
    tf = Paint(s_, [(95, 200), (150, 180), (275, 180), (325, 215), (330, 330), (345, 420), (330, 470), (250, 500), (170, 500), (95, 460), (80, 420), (100, 330)], [[(138, 170), (282, 170), (240, 235), (242, 380), (182, 380), (180, 235)], [(300, 150), (420, 150), (420, 330), (322, 330)], [(0, 370), (150, 440), (150, 490), (0, 420)]], 7); tk = Paint(n_, [(90, 180), (310, 180), (320, 320), (330, 420), (250, 480), (245, 430), (165, 430), (90, 470), (75, 400), (90, 320)], (), 7); ts = Paint(e, [(170, 190), (330, 210), (370, 300), (380, 420), (330, 470), (180, 470), (150, 380)], [[(180, 190), (285, 190), (300, 450), (190, 440)], [(180, 390), (400, 390), (400, 450), (180, 450)], [(300, 200), (400, 230), (400, 370), (340, 350)]], 6)
    body = B.proj(tf, tk, ts, 210, 200, None, lambda y: y - 4); rows = [(168, 0, 258, 62, 58, 58), (190, 0, 250, 96, 78, 74), (215, 0, 242, 114, 90, 82), (250, 0, 240, 118, 100, 88), (290, 0, 246, 118, 112, 92), (330, 0, 252, 122, 124, 96), (370, 0, 254, 128, 130, 100), (405, 0, 254, 130, 128, 104), (440, 0, 252, 124, 118, 104), (470, 0, 250, 104, 96, 92), (494, 0, 250, 66, 62, 62), (504, 0, 250, 30, 32, 32)]
    B.stack(rows, B.cell(512, 384), body, trunk(290, 410), 24, .93)
    # his tie, his hat, his sticks
    red = lambda p, n, u, v: rgb(176, 44, 46) * (.66 + .3 * noise(*u.shape, 8) + .28 * -n[..., 1] + .14 * np.clip(n[..., 2], 0, 1))[..., None]; rc = B.cell(96, 96); th = np.linspace(-np.pi, np.pi, 23); vee = lambda y0, k: lambda h: y0 + k * max(0, np.cos(h)) ** 2.4
    B.shell([(vee(172, 26), 0, 256, 78, 76, -np.pi, np.pi), (vee(178, 32), 0, 253, 100, 90, -np.pi, np.pi), (vee(190, 38), 0, 250, 110, 96, -np.pi, np.pi), (vee(196, 38), 0, 249, 104, 90, -np.pi, np.pi)], rc, red, one('chest'), 24)
    B.ball((0, 236, 344), (15, 15, 11), rc, red, one('chest'), 9, 5); B.limb([(0, 246, 344, 9, 5), (0, 270, 356, 15, 5), (0, 310, 372, 20, 5), (0, 345, 384, 24, 5), (0, 372, 388, 13, 5), (0, 386, 389, 1, 1)], rc, red, trunk(290, 410), 7)
    hat = lambda p, n, u, v: rgb(58, 92, 158) * (.62 + .22 * noise(*u.shape, 9) + .34 * np.clip(-n[..., 1], 0, 1) + .18 * np.clip(n[..., 2], 0, 1))[..., None]; hc = B.cell(256, 96); tilt = lambda y: lambda z: y - .10 * (z - 280)
    dent = lambda h, q: 12 * np.exp(-(np.sin(h) / .35) ** 2) * q; KT = np.linspace(-np.pi, np.pi, 25); ring_ = lambda y, a, b, z0=276, q=0: [(np.sin(h) * a, y - .08 * np.cos(h) * b + dent(h, q), z0 + np.cos(h) * b) for h in KT]
    B.sheet([ring_(74, 104, 104), ring_(66, 98, 98), ring_(66, 66, 70)][::-1], B.cell(256, 48), hat, one('head')); B.sheet([ring_(76, 104, 104), ring_(74, 64, 66)], hc, hat, one('head'), True); B.sheet([[(0, 14 + 12, 276)] * 25, ring_(10, 30, 34, q=1), ring_(8, 46, 50, q=.8), ring_(16, 54, 58), ring_(40, 61, 65), ring_(66, 66, 70)], B.cell(256, 128), hat, one('head')); B.sheet([ring_(48, 64.5, 68.5), ring_(66, 68, 72)], B.cell(192, 24), plain((26, 28, 38)), one('head'))
    st = B.cell(32, 160); wood = lambda p, n, u, v: rgb(214, 160, 104) * (.75 + .3 * noise(*u.shape, 6))[..., None]
    for sg, q in ((-1, 'handR'), (1, 'handL')):
        h0, dv = np.array([sg * 146, 408, 282]), np.array([-sg * .12, .16, .98]); P_ = lambda t: tuple(h0 + dv * t); B.limb([(*P_(-62), 7), (*P_(-60), 8), (*P_(60), 7), (*P_(112), 5), (*P_(120), 8), (*P_(134), 7.5), (*P_(140), 2)], st, wood, one(q), 8)
    limbs(B, Paint(s_, [(20, 200), (120, 190), (120, 300), (80, 430), (15, 430), (25, 290)], [[(0, 370), (150, 440), (150, 490), (0, 430)]], 5), [(96, 205, 30), (88, 215, 36), (72, 245, 36), (58, 285, 32), (48, 320, 27), (44, 350, 23), (42, 380, 20), (42, 402, 20)], [(76, 198, 240, 26, 30), (98, 214, 238, 40, 44), (124, 246, 238, 39, 43), (146, 284, 238, 34, 37), (154, 318, 242, 30, 33), (152, 352, 254, 26, 28), (148, 382, 268, 23, 25), (146, 404, 278, 22, 25), (144, 420, 284, 16, 18)], (66, 54, 50),
        Paint(s_, [(245, 440), (345, 430), (340, 500), (330, 555), (360, 602), (265, 602), (260, 550)], (), 5), [(290, 455, 52), (295, 480, 48), (300, 505, 40), (304, 530, 30), (304, 552, 22), (308, 574, 20), (320, 588, 18), (334, 594, 14)], [(74, 440, 252, 58, 70), (88, 474, 254, 56, 64), (96, 508, 252, 47, 51), (99, 538, 246, 35, 38), (100, 562, 244, 26, 28), (101, 580, 256, 27, 20), (102, 590, 282, 29, 12), (102, 592, 306, 26, 9)], (60, 50, 46))
    tailer(B, T, (28, 34, 38, 38, 30, 7), Paint(e, [(0, 530), (40, 470), (110, 430), (150, 420), (165, 470), (110, 520), (40, 552), (0, 552)], [[(140, 400), (190, 400), (190, 500), (150, 490)]], 4), [(142, 450, 26), (122, 462, 30), (90, 482, 34), (58, 506, 34), (30, 520, 26), (10, 526, 12)], B.cell(192, 224))
    B.done()

RIF = 'assets/figures/riff-roughers/'
def coati(name='riff-roughers', count=False):
    T = [(0, 350, 108), (0, 356, 66), (0, 326, 26), (0, 270, 14), (0, 200, 18), (0, 140, 40), (0, 90, 50), (0, 50, 36), (0, 20, 14)]
    B = Walker(name, bones((0, 370, 150), (0, 260, 146), (0, 170, 160), (46, 392, 160), (72, 480, 162), (74, 200, 138), (104, 280, 146), (108, 345, 186), (T[1], T[3], T[5]), (54, 92, 176)), 1.05 * .84 / 622, 628, 152)
    e, s_, n_ = RIF + 'e.webp', RIF + 's.webp', RIF + 'n.webp'; coat = (124, 42, 46) if count else (72, 98, 138)
    def redden(S):  # the Count's coat: the same painting, blue turned to a deep red
        if not count: return S
        return lambda x, y: (lambda c: (lambda k, l: c * (1 - k) + np.stack([l * .40, l * .36, l * 1.12], -1) * k)(np.clip((c[..., 0:1] - c[..., 2:3] + 4) / 26, 0, 1), c.mean(-1)))(S(x, y))
    hs = Paint(e, [(150, 100), (175, 78), (245, 84), (300, 122), (338, 140), (336, 152), (300, 176), (240, 178), (170, 168), (150, 140)], [[(168, 68), (208, 68), (208, 118), (172, 118)], [(100, 0), (320, 0), (310, 68), (240, 92), (110, 106)]], 4); hf = Paint(s_, [(128, 130), (140, 84), (195, 74), (250, 84), (264, 130), (230, 172), (195, 190), (160, 172)], [[(80, 0), (310, 0), (300, 78), (195, 82), (90, 80)]], 4); hk = Paint(n_, [(85, 105), (210, 105), (205, 145), (90, 145)], (), 4)
    prof = ([134, 146, 160, 178, 198, 216, 232, 248, 264, 282, 300, 316, 328, 336, 341], [(134, 112), (146, 88), (160, 76), (178, 70), (198, 70), (216, 74), (232, 82), (248, 92), (264, 102), (282, 113), (300, 122), (316, 129), (328, 133), (336, 136), (341, 141)], [(134, 134), (146, 152), (160, 162), (178, 170), (198, 174), (216, 176), (232, 177), (248, 177), (264, 176), (282, 173), (300, 169), (316, 163), (328, 157), (336, 151), (341, 146)], [(134, 14), (146, 42), (160, 56), (178, 64), (198, 66), (216, 62), (232, 54), (248, 45), (264, 37), (282, 30), (300, 25), (316, 20), (328, 16), (336, 11), (341, 4)])
    Z, hi, lo, wd = prof; col = B.proj(hf, hk, hs, 195, 147, I([(70, 78), (100, 112), (142, 152), (176, 185)]), I([(70, 106), (110, 120), (176, 142)]), 2.0, .25)
    B.loft([(0, (a + b) / 2, z, w, (b - a) / 2) for z, (a, b, w) in zip(Z, curve(Z, hi, lo, wd))], B.cell(448, 320), col, one('head'), 20, .94)
    for sg in (1, -1): B.eye((sg * 30, 107, 244), 8.5, 40, 'head', None if count else (190, 168, 134), look=(.2, -.3), iris=(70, 40, 22)); B.ear((sg * 58, 92, 176), (sg * .55, -.05, .8), (19, 21), 56, (150, 78, 46), (92, 54, 50), (206, 150, 116), 'ear' + ('L' if sg > 0 else 'R'), 8)
    B.ball((0, 142, 338), (12, 11, 11), B.cell(40, 40), lambda p, n, u, v: rgb(52, 40, 42) * (.8 + .9 * np.clip(-n[..., 1:2], 0, 1) ** 2), one('head'), 10, 6)
    # shirt and yellow waistcoat, breeches
    tf = Paint(s_, [(150, 185), (245, 185), (245, 360), (150, 360)], (), 5); br = Paint(s_, [(120, 365), (195, 360), (270, 365), (300, 480), (240, 470), (195, 400), (150, 470), (90, 480)], (), 5); W_ = lambda p, n, u, v: np.where((p[..., 1:2] < 358), tf(197 + np.clip(p[..., 0], -46, 46), np.maximum(p[..., 1], 196)), rgb(96, 74, 56) * (.78 + .34 * noise(*u.shape, 9))[..., None]) * (1 - .3 * np.clip(n[..., 1:2], 0, 1)); rows = [(166, 0, 160, 38, 40), (186, 0, 154, 56, 48), (210, 0, 150, 66, 54), (250, 0, 148, 64, 56), (290, 0, 148, 60, 54), (330, 0, 150, 62, 54), (356, 0, 151, 66, 56), (385, 0, 152, 70, 58), (410, 0, 153, 56, 48), (424, 0, 154, 26, 30)]
    B.stack(rows, B.cell(320, 256), W_, trunk(270, 350), 20, .93); a = lambda y: np.interp(y, [r[0] for r in rows], [r[3] for r in rows]); d = lambda y: np.interp(y, [r[0] for r in rows], [r[4] for r in rows])
    # the long coat: open in front, slit behind, brass buttons
    cf = redden(Paint(s_, [(105, 185), (165, 170), (150, 340), (130, 380), (75, 445), (110, 340)], (), 5)); cb = redden(Paint(n_, [(80, 150), (215, 150), (225, 300), (255, 450), (40, 450), (70, 300)], [[(40, 330), (105, 330), (105, 380), (40, 380)]], 5)); cs = redden(Paint(e, [(110, 180), (200, 180), (215, 300), (210, 460), (60, 440), (90, 300)], [[(120, 210), (240, 220), (240, 360), (120, 330)]], 5)); cp = B.proj(cf, cb, cs, 195, 147, None, lambda y: y - 6, 2.2, .2)
    def coatC(p, n, u, v): o = cp(np.stack([-np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1), np.stack([n[..., 0], n[..., 1], n[..., 2]], -1), u, v); ed = np.abs(u * 2 - 1); o = np.where((np.abs(ed - .975) < .022)[..., None], rgb(190, 160, 100) * .8, o); o = o * (1 - .45 * np.exp(-((u - .5) / .006) ** 2) * (v > .5))[..., None]; b_ = np.hypot((ed - .915) * 9, ((v * 9) % 1 - .5) * 1.) < .20; return np.where((b_ & (v > .12) & (v < .72))[..., None], rgb(226, 184, 92), o)
    hemB = lambda p: (lambda k, l: ('hips', 'legA' + ('L' if p[0] > 0 else 'R'), 1 - .35 * k * l) if p[1] > 370 else trunk(270, 350)(p))(float(sm(370, 440, p[1])), min(1, abs(p[0]) / 40)); rag = lambda y0: lambda h: y0 + 5 * np.sin(h * 8) + 4 * np.sin(h * 21)
    B.shell([(178, 0, 154, 50, 46, .62, 2 * np.pi - .62), (192, 0, 152, 68, 56, .60, 2 * np.pi - .60), (215, 0, 148, a(215) + 12, d(215) + 10, .58, 2 * np.pi - .58), (260, 0, 146, a(260) + 12, d(260) + 11, .62, 2 * np.pi - .62), (300, 0, 146, a(300) + 13, d(300) + 12, .70, 2 * np.pi - .70), (345, 0, 144, a(345) + 20, d(345) + 18, .84, 2 * np.pi - .84), (390, 0, 138, 100, 82, 1.05, 2 * np.pi - 1.05), (rag(446), 0, 130, 118, 96, 1.22, 2 * np.pi - 1.22)], B.cell(448, 320), coatC, hemB, 32)
    cc = B.cell(192, 32); B.shell([(168, 0, 152, 50, 46, .9, 2 * np.pi - .9), (180, 0, 148, 66, 58, .8, 2 * np.pi - .8), (194, 0, 146, 74, 64, .7, 2 * np.pi - .7)], cc, lambda p, n, u, v: rgb(*coat) * (.8 + .3 * noise(*u.shape, 8))[..., None] * (1 - .4 * (v > .88))[..., None], one('chest'), 22)  # collar
    lace = B.cell(64, 96); lc = lambda p, n, u, v: rgb(238, 226, 200) * (.66 + .34 * np.abs(np.sin(p[..., 0] * .22 + v * 5)))[..., None]; B.limb([(0, 178, 204, 16, 9), (0, 194, 210, 20, 8), (0, 218, 212, 25, 7), (0, 240, 210, 20, 6), (0, 250, 208, 3, 2)], lace, lc, one('chest'), 9)
    # arms in sleeves with big cuffs; hands; legs in breeches and boots
    limbs2(B, redden(Paint(s_, [(265, 195), (300, 190), (345, 260), (330, 300), (285, 340), (262, 300), (290, 260)], (), 4)), [(276, 200, 18), (282, 205, 22), (298, 232, 24), (318, 262, 22), (312, 285, 20), (296, 302, 20), (284, 316, 18)], [(48, 184, 146, 18, 22), (66, 194, 141, 26, 30), (86, 226, 138, 26, 29), (102, 262, 140, 23, 26), (108, 290, 150, 22, 24), (109, 312, 166, 21, 23), (108, 328, 178, 22, 24)], coat, Paint(s_, [(200, 365), (270, 365), (312, 470), (250, 480)], (), 5), [(246, 385, 30), (258, 410, 34), (272, 440, 32), (280, 465, 26)], [(44, 392, 160, 38, 44), (56, 424, 164, 37, 42), (66, 456, 166, 32, 36), (72, 482, 164, 27, 30), (74, 500, 162, 24, 27)])
    tailer(B, T, (17, 18, 20, 21, 21, 20, 19, 18, 10), Paint(e, [(0, 0), (60, 20), (80, 90), (60, 200), (55, 280), (95, 330), (90, 384), (40, 370), (0, 260), (10, 130)], (), 4), [(92, 350, 16), (72, 348, 18), (42, 318, 19), (28, 262, 20), (32, 196, 20), (50, 138, 20), (56, 88, 19), (38, 46, 18), (12, 20, 12)], B.cell(96, 416))
    # tricorn: a round crown with the brim turned up on three sides
    hatC = (74, 46, 34) if count else (56, 56, 60); hat = lambda p, n, u, v: rgb(*hatC) * (.66 + .34 * noise(*u.shape, 8) + .5 * np.clip(-n[..., 1], 0, 1))[..., None]; K = np.linspace(-np.pi, np.pi, 37); up = lambda h: .5 - .5 * np.cos(3 * h + np.pi) ; z0 = 184
    B.sheet([[(0, 14, z0)] * 37] + [[(np.sin(h) * r, y, z0 + np.cos(h) * r * 1.1) for h in K] for y, r in ((15, 24), (22, 42), (40, 54), (74, 60))], B.cell(192, 96), hat, one('head'))
    brim = lambda q, o=0: [(np.sin(h) * (58 + 50 * q * (1 - .42 * up(h)) + o), 80 - 4 * q - 46 * q ** 1.4 * up(h), z0 + np.cos(h) * (62 + 50 * q * (1 - .42 * up(h)) + o)) for h in K]; B.sheet([brim(0), brim(.35), brim(.7), brim(1)], B.cell(320, 64), lambda p, n, u, v: np.where((v > .9)[..., None], rgb(206, 170, 84) if count else rgb(142, 130, 104), hat(p, n, u, v)), one('head'), True)
    if count:  # the gold mask from his doors
        zz = np.linspace(196, 322, 9); g = lambda p, n, u, v: (lambda k: np.where((np.hypot((np.abs(p[..., 0]) - 33) / 15, (p[..., 1] - 106) / 10) < 1)[..., None], rgb(24, 16, 16), rgb(188, 138, 62) * (.42 + .62 * np.clip(-n[..., 1:2], 0, 1) + .22 * np.clip(n[..., 2:3], 0, 1) + .22 * np.exp(-((np.abs(np.sin(p[..., 2] * .09 + 1.6 * np.sin(p[..., 1] * .10))) - .5) / .12) ** 2)[..., None])))(0)
        F_ = curve(zz, hi, lo, wd); B.sheet([[(np.sin(t) * (w + 4.5), (a_ + b_) / 2 - np.cos(t) * ((b_ - a_) / 2 + 4.5), z) for t in np.linspace(-1.95, 1.95, 19)] for z, (a_, b_, w) in zip(zz, F_)], B.cell(256, 160), g, one('head'))
    # the cutlass
    h0, dv = np.array([-108, 356, 196]), np.array([0, -.52, .85]); up_ = np.array([0, -.85, -.52]); stl = B.cell(64, 224); blade = lambda p, n, u, v: rgb(196, 202, 210) * (.62 + .30 * noise(*u.shape, 9) + .35 * (np.abs(((u * 2) % 1) - .5) > .33))[..., None]
    pts = [(24, 0, 9), (60, 2, 10), (100, 6, 11), (140, 13, 12.5), (175, 23, 13), (200, 33, 9), (218, 43, 1)]; B.sheet([[tuple(h0 + dv * t + up_ * (c + np.cos(q) * w) + np.array([1., 0, 0]) * np.sin(q) * 2.2) for q in np.linspace(-np.pi, np.pi, 9)] for t, c, w in pts], stl, blade, one('handR'))
    br_ = B.cell(48, 48); brass = lambda p, n, u, v: rgb(206, 162, 78) * (.6 + .6 * np.clip(-n[..., 1:2], 0, 1) + .2 * noise(*u.shape, 5)[..., None]); B.limb([(*(h0 - dv * 20), 6), (*(h0 + dv * 20), 6)], br_, plain((84, 54, 40)), one('handR'), 7); B.limb([(*(h0 - dv * 24 - up_ * 2), 4.5), (*(h0 - dv * 14 - up_ * 20), 4.5), (*(h0 + dv * 8 - up_ * 26), 5), (*(h0 + dv * 24 - up_ * 12), 5), (*(h0 + dv * 24 + up_ * 14), 4)], br_, brass, one('handR'), 7); B.ball(tuple(h0 - dv * 25), 8, br_, brass, one('handR'), 7, 4)
    B.done()
def limbs2(B, SA, a2, A, coat, SL, l2, L):  # dressed: sleeve, cuff, hand; breeches, boot with a turned-down top
    ca, cu, cl, cb, cf = B.cell(128, 160), B.cell(128, 40), B.cell(160, 128), B.cell(160, 160), B.cell(48, 48); hand = fur_((104, 62, 46), 3)
    boot = lambda p, n, u, v: rgb(88, 74, 68) * (.62 + .35 * noise(*u.shape, 7) + .22 * np.clip(-n[..., 1], 0, 1) + .12 * np.sin(p[..., 1] * .35))[..., None]
    for sg in (1, -1):
        q = 'L' if sg > 0 else 'R'; ey, wy, ky = B.bones['armB' + q][1][1], B.bones['hand' + q][1][1], B.bones['legB' + q][1][1]; sx = B.bones['armA' + q][1][0] * sg
        arm = lambda p: ('chest', 'armA' + q, 1 - float(sm(sx - 22, sx - 2, abs(p[0])))) if p[1] < ey - 45 else ('armA' + q, 'armB' + q, 1 - float(sm(ey - 16, ey + 16, p[1]))); lb = lambda p: ('hips', 'legA' + q, 1 - float(sm(385, 425, p[1]))) if p[1] < 430 else ('legA' + q, 'legB' + q, 1 - float(sm(ky - 18, ky + 14, p[1])))
        B.limb([(sg * x, y, z, r, r2) for x, y, z, r, r2 in A], ca, strip(SA, a2), arm, 11); x, y, z, r, r2 = A[-1]; B.limb([(sg * x, y - 26, z - 16, r + 5, r2 + 5), (sg * x, y - 24, z - 15, r + 8, r2 + 8), (sg * x, y - 2, z - 1, r + 6, r2 + 6), (sg * x, y + 1, z + 1, r - 2, r2 - 2)], cu, lambda p, n, u, v: np.where((np.abs(v - .32) < .07)[..., None], rgb(206, 172, 96), rgb(*coat) * (.78 + .34 * noise(*u.shape, 7))[..., None]), one('armB' + q), 11)
        B.limb([(sg * x, y, z + 1, r - 3, r2 - 2), (sg * x, y + 10, z + 7, r - 2, r2 - 1), (sg * x, y + 13, z + 9, 8, 8)], cf, plain((236, 224, 200)), one('hand' + q), 9); B.ball((sg * x, y + 24, z + 14), (15, 17, 18), cf, hand, one('hand' + q), 9, 6)
        B.limb([(sg * x_, y_, z_, r_, r3) for x_, y_, z_, r_, r3 in L], cl, strip(SL, l2), lb, 11); x, y, z = 76, 500, 162
        B.limb([(sg * x, 482, z, 33, 36), (sg * x, 486, z, 37, 40), (sg * (x + 1), 512, z, 34, 37), (sg * (x + 1), 516, z, 26, 28)], cb, boot, one('legB' + q), 11); B.limb([(sg * x, 505, z, 25, 27), (sg * (x + 1), 540, z - 2, 22, 24), (sg * (x + 2), 575, z - 2, 21, 23), (sg * (x + 2), 598, z + 4, 23, 25), (sg * (x + 3), 614, z + 24, 25, 15), (sg * (x + 4), 618, z + 52, 23, 11), (sg * (x + 4), 620, z + 66, 14, 7)], cb, boot, one('legB' + q), 11)

RAY = 'assets/figures/rayzer/'
def ray():
    T = [(0, 0, 286), (0, 1, 222), (3, 12, 160), (9, 34, 112), (16, 66, 72), (20, 104, 40), (18, 144, 18), (10, 182, 6), (2, 206, 0)]
    B = Walker('rayzer', {'hips': [None, (0, 0, 420)], 'chest': ['hips', (0, 0, 470)], 'head': ['chest', (0, 0, 530)], 'tail1': ['hips', T[0]], 'tail2': ['tail1', T[2]], 'tail3': ['tail2', T[4]], 'tail4': ['tail3', T[6]], **{k + q: [p + (q if p[:4] == 'wing' else ''), (sg * a[0], a[1], a[2])] for q, sg in (('L', 1), ('R', -1)) for k, p, a in (('wingA', 'chest', (62, 0, 430)), ('wingB', 'wingA', (140, 0, 420)), ('stalk', 'head', (42, -10, 576)))}}, .00205, 330, 420)
    top = Paint(RAY + 'top.webp', None, [[(170, 575), (215, 575), (215, 640), (160, 640)], [(270, 575), (320, 575), (330, 640), (270, 640)], [(225, 0), (262, 0), (262, 215), (225, 215)]], 6, 4); low = Paint(RAY + 's.webp', [(0, 60), (170, 70), (253, 85), (335, 70), (503, 90), (400, 240), (300, 225), (253, 260), (205, 225), (110, 230)], (), 6, 4)
    Tp = lambda p: top(242 + p[..., 0], p[..., 2]); Lw = lambda p: low(253 + p[..., 0] * 1.04, np.interp(p[..., 2], [260, 420, 585], [262, 150, 88]))
    skin = lambda p, n, u, v: (lambda k: Tp(p) * k + Lw(p) * (1 - k))(sm(-.15, .2, -n[..., 1])[..., None]) * (.94 + .06 * -n[..., 1:2])
    lead, trail, thick = I([(0, 582), (45, 578), (62, 562), (85, 540), (120, 512), (160, 478), (200, 440), (232, 412)]), I([(0, 252), (30, 258), (52, 292), (70, 306), (100, 318), (140, 342), (180, 366), (215, 388), (234, 402)]), I([(0, 46), (30, 44), (55, 36), (75, 25), (110, 14), (160, 8), (210, 4), (234, 1.5)]); X = [0, 14, 28, 42, 55, 68, 84, 104, 128, 152, 176, 200, 220, 234]; X = [-x for x in X[:0:-1]] + X
    prof = lambda c: 1.0 * np.sin(np.pi * np.clip(c, 0, 1) ** .72) ** .8; dih = I([(0, 0), (60, 0), (120, -6), (180, -20), (234, -42)]); rows = []
    for x in X:
        a = abs(x); z0, z1, t = trail(a), lead(a), thick(a); c = np.linspace(0, 1, 13); up_ = [(x, dih(a) - t * prof(q) * 1.05, z0 + (z1 - z0) * q) for q in c]; dn_ = [(x, dih(a) + t * prof(q) * .72, z0 + (z1 - z0) * q) for q in c[::-1]]; rows.append(up_ + dn_[1:])
    def who(p):
        a, q = abs(p[0]), 'L' if p[0] > 0 else 'R'
        if a < 88: return ('chest' if p[2] > 380 else 'hips', 'wingA' + q, 1 - float(sm(46, 88, a)))
        return ('wingA' + q, 'wingB' + q, 1 - float(sm(110, 175, a)))
    B.sheet(rows, B.cell(1024, 448), skin, who); eyeC, stC = B.cell(64, 64), B.cell(48, 96); grey = lambda p, n, u, v: rgb(138, 142, 132) * (.72 + .3 * noise(*u.shape, 7) + .22 * -n[..., 1])[..., None]
    B.limb([(*t, r, r2) for t, r, r2 in zip(T, (15, 15, 12, 9.5, 8, 7, 6, 4.5, 1), (13, 13, 11, 9, 8, 7, 6, 4.5, 1))], B.cell(64, 384), lambda p, n, u, v: rgb(142, 140, 134) * (.70 + .25 * noise(*u.shape, 9) + .22 * -n[..., 1])[..., None], lambda p: ('hips', 'tail1', 1 - float(sm(262, 230, p[2])) if p[2] < 262 else 1.) if p[2] > 200 else ('tail1', 'tail2', 1 - float(sm(180, 130, p[2]))) if p[2] > 115 else ('tail2', 'tail3', 1 - float(sm(90, 55, p[2]))) if p[2] > 45 else ('tail3', 'tail4', 1 - float(sm(30, 10, p[2]))), 9)
    for sg in (1, -1):
        q = 'L' if sg > 0 else 'R'; fin = [[(sg * (x + (1 if k else -1) * 0), -2 + (4 if k else 0), z) for x, z in ((14, 300), (40, 296), (58, 262))] for k in (0, 1)]; B.sheet([[(sg * x, y, z) for x, z in ((12, 312), (34, 306), (56, 268))] for y in (-6, 0)] + [[(sg * x, y, z) for x, z in ((12, 272), (30, 268), (50, 260))] for y in (0,)], B.cell(48, 48) if sg > 0 else stC, grey, one('hips'))
        B.limb([(sg * 38, -8, 570, 13, 12), (sg * 42, -14, 584, 8.5), (sg * 47, -26, 604, 7), (sg * 50, -36, 618, 7.5)], stC, grey, one('stalk' + q), 8); c = np.array([sg * 51, -42, 626])
        def ey(p, n, u, v): d = n[..., 2] * .92 - n[..., 1] * .1 + n[..., 0] * sg * .25; o = np.where((d > .55)[..., None], rgb(244, 196, 62) * (.75 + .4 * d)[..., None], rgb(186, 84, 56) * (.8 + .3 * -n[..., 1:2])); o = np.where((d > .80)[..., None] & (np.abs(n[..., 1:2]) < .55), rgb(24, 14, 12), o); return np.where(((n[..., 1] < -.35) & (n[..., 0] * sg < 0) & (d > .5))[..., None], rgb(255, 250, 230), o)
        B.ball(tuple(c), (17, 17, 17), eyeC if sg > 0 else B.cell(64, 64), ey, one('stalk' + q), 14, 9)
        B.ball((sg * 48, -28, 524), (13, 13, 17), B.cell(48, 48), lambda p, n, u, v: np.where((np.abs(n[..., 1:2]) < .45) & (n[..., 0:1] * sg > .5), rgb(40, 30, 20), rgb(182, 176, 128) * (.8 + .2 * -n[..., 1:2])), one('head'), 10, 6)
    B.done()
MAKE = {'scat-thug': thug, 'captain-splatter': lambda: thug('captain-splatter', True), 'trash-princess': princess, 'hide-hitter-crib-daddy': daddy, 'riff-roughers': coati, 'count-coati': lambda: coati('count-coati', True), 'rayzer': ray}
if __name__ == '__main__': [f() for k, f in MAKE.items() if len(sys.argv) < 2 or sys.argv[1] in (k, 'all')]

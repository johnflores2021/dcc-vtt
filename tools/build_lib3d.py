"""The tools build_lowlight3d.py shapes the Mobs with: Paint (a painting whose background is filled in), Beast (four legs: loft, limb, ball, sheet) and Walker (two legs: stack, shell, proj, ear, eye, rope). Made for v.0631 and v.0639, on their own since v.0669."""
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


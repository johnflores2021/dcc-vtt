#!/usr/bin/env python3
"""v.0638 (GM: "jazz up the character models and hair and armor to look better i feel like the 3d mobs look cooler than the players"; "simply the starding wizard robe to just be a brown robe"): the game's own set of looks.
Starts from the table app's armor and hair (build_armor3d.py, build_robe3d.py, build_mh_head3d.py), which stay as they are, and writes richer ones to assets/bodies/game/ :
  armor   narrower shoulders, belts, a surcoat and thigh plates (plate), a cowl, a shoulder strap and pouches (leather), a rope and a hood (rough = the plain brown robe), and every picture worn in: rubbed edges, grime, scratches
  hair    locks that stand off the head, laid over the old shape on the same grid, so a style still fits every face
  clothes the same shapes with dirt on them
Pictures are 1024 x 1280: the first 896 rows as before, 896-1023 left free (what's held goes there), then room for the new pieces, each slot its own (EXTRA; keep it the same as FIG_CELLS in 1632).
Run from the repo folder: python tools/build_fig3d.py"""
import os, sys, json, cv2, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import build_armor3d as BA; from mh_fit import smooth, vn, packW
SRC, OUT = 'assets/bodies/armor/', 'assets/bodies/game/'; os.makedirs(OUT, exist_ok=True); W, X, Y, Z = BA.W, *np.eye(3); line = lambda d, r: np.exp(-(d / r) ** 2); rng = np.random.default_rng(7)
EXTRA = dict(torso=(0, 1024, 512, 256), head=(512, 1024, 256, 128), arms=(768, 1024, 256, 128), legs=(512, 1152, 256, 128), feet=(768, 1152, 256, 128))
arr = lambda m: np.array(m['v'], float).reshape(-1, 8); wts = lambda m: np.array(m['w']).reshape(-1, 6); back = lambda m, v: {**m, 'v': [round(float(x), 4) for x in np.asarray(v).ravel()]}
class Skin:  # the outside of what's worn already: how far out it is, how high, and which bones move it
    def __init__(s, *ms): s.V = np.vstack([arr(m)[:, :3] for m in ms]); s.w = np.vstack([wts(m) for m in ms]); s.a, s.r = np.arctan2(s.V[:, 0], s.V[:, 2]), np.hypot(s.V[:, 0], s.V[:, 2])
    def R(s, y, th, h=.020, a=.24): i = (np.abs((s.a - th + np.pi) % (2 * np.pi) - np.pi) < a) & (np.abs(s.V[:, 1] - y) < h); return s.r[i].max() if i.any() else s.R(y, th, h * 1.5, a * 1.4) if h < .2 else .1
    def top(s, x, z, r=.022): i = np.hypot(s.V[:, 0] - x, s.V[:, 2] - z) < r; return s.V[i, 1].max() if i.any() else .74
    def near(s, P): P = np.asarray(P); return s.w[((P[:, None] - s.V[None]) ** 2).sum(2).argmin(1)]
def sheet(P, cell, skin=None, wt=None, closed=True):
    BA.CELL['_'] = cell; m = BA.sheet(np.array(P, float), '_', wt or (lambda p, r: W(spine=1)), closed=closed)
    if skin is not None and wt is None: m['w'] = [int(x) for x in skin.near(arr(m)[:, :3]).ravel()]
    return m
def ring(skin, y, lift, K=33, sm=2):
    th = np.linspace(-np.pi, np.pi, K); r = np.array([skin.R(y, h) for h in th]); r[0] = r[-1] = max(r[0], r[-1])
    for _ in range(sm): e = np.r_[r[-2], r, r[1]]; r = np.maximum(r, (e[:-2] + 2 * e[1:-1] + e[2:]) / 4)
    return np.stack([np.sin(th) * (r + lift), y + 0 * th, np.cos(th) * (r + lift)], 1)
def belt(skin, y, h, lift, cell): return sheet([ring(skin, y + d * h, lift + q) for d, q in ((.5, 0), (.46, .0045), (-.46, .0045), (-.5, 0))], cell, skin)
def box(c, r, u, f, a, b, d, cell, skin, sq=.45):  # a rounded lump: pouches and buckles. r, u, f: right, up and out; a, b, d: half sizes
    th = np.linspace(-np.pi, np.pi, 13); p = lambda x: np.sign(x) * np.abs(x) ** sq; P = [[c + f * o + r * p(np.sin(t)) * a * k + u * p(np.cos(t)) * b * k for t in th] for o, k in ((0, 1.02), (d * .6, 1.04), (d * .95, .92), (d * 1.1, .7), (d * 1.12, 0))]; return sheet(P, cell, skin)
def at(skin, y, th, lift=0): r = skin.R(y, th) + lift; return np.array([np.sin(th) * r, y, np.cos(th) * r])
def pouch(skin, y, th, a, b, d, cell): f = np.array([np.sin(th), 0, np.cos(th)]); return box(at(skin, y, th, .002), np.array([np.cos(th), 0, -np.sin(th)]), Y, f, a, b, d, cell, skin)
def strap(skin, path, w, lift, cell):  # a flat band lying on the body along a list of (y, angle)
    n = 26; t = np.linspace(0, 1, n); q = np.linspace(0, 1, len(path)); ys, th = np.interp(t, q, [p[0] for p in path]), np.interp(t, q, [p[1] for p in path]); C = np.array([at(skin, y, h, lift) for y, h in zip(ys, th)])
    for _ in range(3): C[1:-1] = (C[:-2] + 2 * C[1:-1] + C[2:]) / 4
    O = C * [1, 0, 1]; O /= np.linalg.norm(O, axis=1, keepdims=True); D = np.gradient(C, axis=0); S = np.cross(O, D); S /= np.linalg.norm(S, axis=1, keepdims=True); return sheet(np.stack([C - S * w - O * .003, C - S * w * .9 + O * .002, C + S * w * .9 + O * .002, C + S * w - O * .003], 1), cell, skin, closed=False)
def cowl(skin, cell, big=1.):  # a hood lying down: a soft roll round the neck and a sack behind
    K = 33; th = np.linspace(-np.pi, np.pi, K); bk = smooth(1.7, 3.0, np.abs(th)); fr = smooth(1.0, 0, np.abs(th)); rows = []
    for r, y, o, sag in ((.052, .792, 0, 0), (.060, .808, 0, 0), (.074, .813, .006, .002), (.092, .806, .020, .010), (.106, .790, .034, .030), (.108, .772, .040, .058), (.098, .758, .034, .078), (.086, .752, .020, .086)):
        R = (r * big + o * bk) * (1 - .10 * fr) + .003 * np.cos(9 * th + r * 60); x, z = np.sin(th) * R * 1.10, np.cos(th) * R - .012; low = np.array([skin.top(a, b) for a, b in zip(x, z)]); y_ = y - sag * bk - .030 * fr * smooth(.052, .106, r); y_ = np.maximum(y_, low + .006) if r > .08 else y_; y_[0] = y_[-1]
        for _ in range(2): e = np.r_[y_[-2], y_, y_[1]]; y_ = (e[:-2] + 2 * e[1:-1] + e[2:]) / 4
        rows.append(np.stack([x, y_, z], 1))
    return sheet(rows, cell, wt=lambda p, r: W(spine=1))
A0, B0 = np.array([.125, .735, 0]), np.array([.268, .440, .008]); D0 = (B0 - A0) / np.linalg.norm(B0 - A0)
def cap(m, taper, flat, flare=0):  # a shoulder piece drawn in toward the arm, its top less of a ball
    v = arr(m).copy(); p = v[:, :3] - A0; s = p @ D0; ax = A0 + np.outer(s, D0); r = v[:, :3] - ax; k = 1 - taper * smooth(-.01, .10, s) + flare * smooth(.085, .115, s); out = r * k[:, None]; v[:, :3] = ax + out; hi = np.maximum(v[:, 1] - .770, 0); v[:, 1] -= hi * flat; return back(m, v)
def shift(m, f): v = arr(m).copy(); v[:, :3] = f(v[:, :3], v[:, 3:6]); return back(m, v)
leg = lambda s, a: (lambda p, r: W(**{'hips': 1 - a * smooth(0, .4, r), 'leg' + s: a * smooth(0, .4, r)}))
def halves(a): return lambda p, r: (lambda k, l: W(hips=1 - k, legL=k * l, legR=k * (1 - l)))(a * smooth(-.05, .7, r), float(np.clip(.5 + p[0] / .16, 0, 1)))
def panel(skin, th0, y0, y1, w0, w1, out, cell, a=.7):  # cloth hanging from the belt
    rows = []; f = np.array([np.sin(th0), 0, np.cos(th0)]); r = np.array([np.cos(th0), 0, -np.sin(th0)]); rmax = 0
    for s in np.linspace(0, 1, 9):
        y = y0 + (y1 - y0) * s; w = w0 + (w1 - w0) * s; rr = max(skin.R(max(y, .355), th0) + .009 + out * s, rmax); rmax = rr; rows.append([f * (rr - .028 * (x * w / .06) ** 2 + .004 * s * np.cos(x * 7)) + r * x * w + Y * (y - .010 * s * (1 - x * x) * 0 + .008 * s * abs(x)) for x in np.linspace(-1, 1, 9)])
    return sheet(rows, cell, wt=halves(a), closed=False)
def tasset(skin, sg, cell):  # a plate over the thigh
    rows = []
    for s in np.linspace(0, 1, 7): y = .372 - .118 * s; wd = (.52 - .24 * s ** 2); rows.append([at(skin, max(y, .352), sg * (.86 + x * wd), .011 + .016 * s + .004 * (1 - x * x)) * [1, 0, 1] + Y * y for x in np.linspace(-1, 1, 8)])
    return sheet(rows, cell, wt=leg('L' if sg > 0 else 'R', .62), closed=False)
def tube(P, r, cell, skin, seg=8): 
    P = np.array(P, float); D = np.gradient(P, axis=0); D /= np.linalg.norm(D, axis=1, keepdims=True) + 1e-9; th = np.linspace(-np.pi, np.pi, seg + 1); rows = []
    for p, d in zip(P, D): u = np.cross(d, Y if abs(d[1]) < .9 else X); u /= np.linalg.norm(u); v = np.cross(d, u); rows.append([p + (u * np.sin(h) + v * np.cos(h)) * r for h in th])
    return sheet(rows, cell, skin)
# ----- the pictures -----
def uv(c, z=2): return np.meshgrid((np.arange(c[2] * z) + .5) / (c[2] * z), (np.arange(c[3] * z) + .5) / (c[3] * z))
def put(big, c, o, al=None): big[c[1]:c[1] + c[3], c[0]:c[0] + c[2]] = cv2.resize(np.dstack([np.clip(o[..., ::-1], 0, 255), np.full(o.shape[:2], 255.) if al is None else al * 255]).astype(np.uint8), (c[2], c[3]), interpolation=cv2.INTER_AREA)
def over(o, k, c): k = np.clip(k, 0, 1)[..., None]; return o * (1 - k) + np.asarray(c, float) * k
def wool(u, t, c, asp=1., f=1.): g = .5 * (np.sin(u * 420 * asp) * .5 + .5) * (np.sin(t * 420 + 2 * np.sin(u * 40)) * .5 + .5); return np.array(c) * (.80 + .22 * g + .16 * (vn(u * 7 * asp * f, t * 7, 3.) - .5) + .20 * (vn(u * 40 * asp, t * 34, 9.) - .5))[..., None]
def hide(u, t, c, asp=1.): return np.array(c) * (.84 + .36 * (vn(u * 8 * asp, t * 8, 5.) - .5) + .30 * (vn(u * 60 * asp, t * 60, 2.) - .5))[..., None]
def frame(u, t, w, asp): d = np.minimum(np.minimum(u, 1 - u) * asp, np.minimum(t, 1 - t)); return smooth(w * 1.15, w * .85, d)
def worn(im, kind, seed=1):  # years of use: hollows dirty, edges rubbed bright, scratches, stains
    r = np.random.default_rng(seed); o = im[..., :3].astype(float); al = im[..., 3:]; L = o.mean(2); H, Wd = L.shape; big = cv2.GaussianBlur(L, (0, 0), 9); d = L - big; yy, xx = np.mgrid[0:H, 0:Wd] / 100.
    n1, n2, n3 = vn(xx * 1.3, yy * 1.3, 4.), vn(xx * 5, yy * 5, 7.), vn(xx * 18, yy * 18, 1.); con, dirt, rub = dict(plate=(1.9, .55, .9), mail=(.75, .5, .15), leather=(1.7, .5, .8), robe=(1.35, .32, .35), rough=(1.25, .12, .25), shoe=(2.0, .5, .1), cloth=(1.35, .45, .3))[kind]
    o = np.clip(big[..., None] / (L[..., None] + 1), .4, 2.5) * 0 + o * ((big + d * con) / (L + 1))[..., None]; k = np.clip((n1 - .5) * 1.8 + (n2 - .5) * .9 + .12, 0, 1) * dirt; mud = np.array([44, 58, 78.])[None, None] * .8; o = o * (1 - k[..., None] * .75) + mud * k[..., None] * .22
    e = np.clip(cv2.GaussianBlur(np.maximum(d, 0), (0, 0), 1.) / 14 - .4, 0, 1) * np.clip((n2 - .32) * 3, 0, 1) * rub; o = o + e[..., None] * (np.array([255, 252, 246.]) - o) * (.55 if kind == 'plate' else .3)
    if kind in ('plate', 'leather'):
        sc = np.zeros((H, Wd), np.float32)
        for _ in range(260 if kind == 'plate' else 120): x, y = r.uniform(0, Wd), r.uniform(0, H); a, l = r.normal(.5, .7), r.uniform(6, 34); cv2.line(sc, (int(x), int(y)), (int(x + np.cos(a) * l), int(y + np.sin(a) * l)), float(r.uniform(.3, 1)), 1, cv2.LINE_AA)
        o = o * (1 + .34 * sc[..., None] * (n3[..., None] > .4)) - 26 * np.roll(sc, 1, 0)[..., None]
    if kind == 'plate': o = o * np.array([.80, .76, .72])[None, None] * (.92 + .22 * (n1 - .5))[..., None]
    if kind == 'mail': o = o * np.array([.70, .68, .66])[None, None]
    if kind == 'shoe': o = o * np.array([.70, .76, .80])[None, None]
    if kind == 'leather': o = o * np.array([.72, .74, .80])[None, None] * (.94 + .5 * (n1 - .5))[..., None]
    return np.dstack([np.clip(o, 0, 255), al]).astype(np.uint8)
STEEL, GOLD = np.array([128, 134, 146.]), np.array([196, 150, 74.])
def picture(ty):
    src = 'robe' if ty == 'rough' else ty; im = cv2.imread(SRC + src + '.webp', cv2.IMREAD_UNCHANGED); im = im if im.shape[2] == 4 else np.dstack([im, np.full(im.shape[:2], 255, np.uint8)]); big = np.zeros((1280, 1024, 4), np.uint8); big[:min(896, im.shape[0])] = im[:896]
    if ty == 'rough': big[:896] = rough(big[:896]); return extras(big, ty)
    if ty == 'plate': engrave(big)
    big[:896] = worn(big[:896], ty, len(ty)); return extras(big, ty)
def engrave(big):  # a rolled, gilt-edged border and a sunburst on the breastplate; a band of scrollwork over each shoulder
    c = BA.CELL['torso']; u, t = uv(c, 1); o = big[c[1]:c[1] + c[3], c[0]:c[0] + c[2], 2::-1].astype(float); a = (u - .5) * 576 / 400; r = np.hypot(a, t - .30); an = np.arctan2(a, t - .30); ray = smooth(.02, .05, r) * smooth(.155, .145, r) * (np.cos(an * 12) > .30 + 2.2 * r); o = over(o, smooth(.034, .028, r) + ray * .85, GOLD * 1.05); o = over(o, line(r - .168, .004) * .8, GOLD * .7); o = o * (1 - .55 * line(np.abs(np.abs(u - .5) - .125 - .05 * np.sin(np.clip(t * 2.4, 0, 1) * np.pi)), .0035) * smooth(.62, .50, t))[..., None]; big[c[1]:c[1] + c[3], c[0]:c[0] + c[2], 2::-1] = np.clip(o, 0, 255).astype(np.uint8)
    c = BA.CELL['cap']; u, t = uv(c, 1); o = big[c[1]:c[1] + c[3], c[0]:c[0] + c[2], 2::-1].astype(float); q = line(t - .24 - .030 * np.sin(u * 2 * np.pi * 9), .012) + line(t - .24 + .030 * np.sin(u * 2 * np.pi * 9), .012); o = over(o, q * .75, GOLD * .85); big[c[1]:c[1] + c[3], c[0]:c[0] + c[2], 2::-1] = np.clip(o, 0, 255).astype(np.uint8)
BROWN, DARK = np.array([138, 100, 64.]), np.array([84, 58, 40.])
def rough(src):  # the plain robe: brown wool, coarse stitches, a frayed and muddy hem
    big = np.zeros_like(src); C = BA.CELL; seam = lambda o, u, t, x, w=.004: o * (1 - .55 * line(u - x, w) * 1)[..., None]
    c = C['torso']; u, t = uv(c); asp = c[2] / c[3]; o = wool(u, t, BROWN, asp) * (.96 + .10 * np.cos(u * 2 * np.pi * 9 + 2 * vn(u * 5, t * 4, 2.)))[..., None]; lap = .010 + .060 * smooth(.34, .02, t); o = over(o, smooth(lap + .006, lap - .002, np.abs(u - .5)), DARK * .9); o = o * (1 - .4 * line(np.abs(u - .5) - lap - .008, .004))[..., None]
    for x in (.25, .75): o = seam(o, u, t, x)
    put(big, c, o)
    c = C['skirt']; u, t = uv(c); asp = c[2] / c[3]; f = .5 + .5 * np.cos((u - .5) * 2 * np.pi * 11); o = wool(u, t, BROWN, asp) * (.66 + .46 * f)[..., None]; mud = smooth(.70, 1.0, t + .16 * (vn(u * 26, t * 3, 3.) - .5)); o = over(o, mud * .72, DARK * .72); o = o * (1 - .45 * line(t - .90, .010) * (np.sin(u * 900) > -.2))[..., None]; al = 1 - smooth(.93, .955, t) * (vn(u * 150, t * 6, 1.) > .5); put(big, c, o, al)
    for k in ('cap', 'arm'): c = C[k]; u, t = uv(c); o = wool(u, t, BROWN, c[2] / c[3]) * (.92 + .14 * np.cos(u * 2 * np.pi * 6))[..., None]; o = o * (1 - .45 * line(t - .90, .010) * (np.sin(u * 300) > -.2))[..., None]; o = over(o, smooth(.86, 1, t) * .5, DARK); put(big, c, o)
    e = (864, 768, 128, 128); u, t = uv(e); put(big, e, wool(u, t, DARK * 1.15)); c = C['collar']; u, t = uv(c); put(big, c, wool(u, t, DARK, 6.)); c = C['hand']; u, t = uv(c); put(big, c, hide(u, t, (96, 70, 48), 2.)); c = C['cuff']; u, t = uv(c); put(big, c, hide(u, t, (70, 48, 34), 4.))
    for k in ('leg', 'hips', 'cop'): c = C[k]; u, t = uv(c); put(big, c, wool(u, t, DARK * 1.2, c[2] / c[3]))
    c = C['foot']; u, t = uv(c); o = hide(u, t, (92, 64, 42), 1.5); o = over(o, smooth(.80, .82, t), (44, 32, 26)); o = over(o, smooth(.05, .0, np.abs((t * 5 + u * 2) % 1 - .5) - .42) * (t < .6), (58, 40, 30)); put(big, c, o)
    c = (576, 0, 448, 176); u, t = uv(c); o = wool(u, t, (108, 78, 52), 2.5); o = o * (1 - .30 * line((t * 5 + .4 * vn(u * 6, t * 3, 2.)) % 1 - .5, .10))[..., None]; bd = smooth(.05, .07, t) * smooth(.17, .15, t); o = over(o, bd, np.array([48, 34, 26])); put(big, c, o); c = (576, 176, 448, 80); u, t = uv(c); o = wool(u, t, (100, 72, 48), 5.); o = o * (1 - .5 * line(t - .90, .02) * (np.sin(u * 500) > -.2))[..., None]; put(big, c, o)
    return worn(big, 'rough', 5)
def buckle(o, u, t, x, w, h, asp): q = np.maximum(np.abs(u - x) * asp / w, np.abs(t - .5) / h); o = over(o, smooth(1.05, .97, q) * smooth(.62, .70, q), (214, 176, 96)); return over(o, (np.abs(t - .5) < .05) * (np.abs(u - x) * asp < w), (200, 160, 84))
T0 = EXTRA['torso']; cell = lambda x, y, w, h: (T0[0] + x, T0[1] + y, w, h)
C_PANEL, C_BELT, C_TAS, C_COWL, C_STRAP, C_POUCH, C_ROPE, C_BUCK = cell(0, 0, 128, 256), cell(128, 0, 384, 32), cell(128, 32, 112, 96), cell(0, 0, 384, 104), cell(0, 104, 384, 32), cell(0, 136, 96, 96), cell(0, 104, 256, 24), cell(256, 32, 48, 48)
def extras(big, ty):
    if ty == 'plate':
        u, t = uv(C_PANEL); red = np.array([140, 34, 34.]); o = wool(u, t, red, .5) * (.86 + .18 * np.cos((u - .5) * 14))[..., None]; o = over(o, frame(u, t, .035, .5) * (t > .03), GOLD * .95); q = np.hypot((u - .5) * .5, t - .52); an = np.arctan2((u - .5) * .5, t - .52); o = over(o, smooth(.055, .048, q) + smooth(.07, .08, q) * smooth(.135, .125, q) * (np.cos(an * 8) > .35), GOLD); o = over(o, smooth(.80, 1, t + .1 * (vn(u * 9, t * 9, 3.) - .5)) * .6, (52, 30, 26)); put(big, C_PANEL, o)
        u, t = uv(C_TAS); o = STEEL * np.array([.80, .84, .90]) * (.52 + .36 * np.sin(u * np.pi) ** 2 + .10 * (vn(u * 60, t * 6, 3.) - .5))[..., None]; o = o * (1 - .55 * line((t * 3) % 1 - .04, .05))[..., None] + 40 * line((t * 3) % 1 - .12, .05)[..., None]; o = over(o, smooth(.93, .95, t), GOLD); put(big, C_TAS, o); belt_(big, (64, 40, 30))
        u, t = uv(C_BUCK); r = np.hypot(u - .5, t - .5); o = np.array(GOLD) * (.8 + .5 * smooth(.5, 0, r) + .3 * (np.cos(np.arctan2(u - .5, t - .5) * 8) > .3) * (r > .2))[..., None]; put(big, C_BUCK, o)
    if ty in ('leather', 'rough'):
        c0 = np.array([64, 74, 50.]) if ty == 'leather' else BROWN * .84; u, t = uv(C_COWL); o = wool(u, t, c0, 3.5) * (.80 + .26 * np.cos(u * 2 * np.pi * 9 + 5 * t))[..., None]; o = o * (1 - .5 * line(t - .94, .02) * (np.sin(u * 700) > -.2) - .35 * smooth(.2, 0, t))[..., None]; put(big, C_COWL, o)
    if ty == 'leather':
        u, t = uv(C_STRAP); o = hide(u, t, (70, 44, 30), 12.); o = over(o, (np.abs(np.abs(t - .5) - .36) < .035) * ((u * 70) % 1 > .4), (176, 140, 92)); o = buckle(o, u, t, .30, .42, .42, 12.); put(big, C_STRAP, o); belt_(big, (54, 34, 24), C_ROPE2)
        u, t = uv(C_POUCH); o = hide(u, t, (98, 64, 40)); o = o * (1 - .6 * line(t - .45 + .10 * np.abs(u * 2 % 1 - .5), .03))[..., None]; put(big, C_POUCH, o)
    if ty == 'rough': u, t = uv(C_ROPE); tw = .5 + .5 * np.sin((u * 60 + t * 2) * 2 * np.pi); o = np.array([176, 146, 100.]) * (.52 + .5 * tw + .2 * (vn(u * 200, t * 9, 2.) - .5))[..., None]; put(big, C_ROPE, o)
    return big
C_ROPE2 = cell(128, 144, 384, 32)
def belt_(big, c, at=None): at = at or C_BELT; u, t = uv(at); o = hide(u, t, c, 12.); o = o * (1 + .25 * line(np.abs(t - .5) - .38, .05))[..., None]; o = buckle(o, u, t, .5, .55, .46, 12.); o = over(o, smooth(.14, .10, np.hypot(((u * 24) % 1 - .5) * .5, t - .5)) * (np.abs(u - .5) > .08), (190, 160, 104)); put(big, at, o)
# ----- the shapes -----
def dress(sex, ty):
    J = json.load(open(f'{SRC}{sex}-{"robe" if ty == "rough" else ty}.json')); T = J['torso']; sk = Skin(T['top'], T['skirt']); legs = Skin(J['legs']['hips'], J['legs']['pantL'], J['legs']['pantR'], T['skirt']) if ty == 'plate' else None
    if ty in ('plate', 'leather', 'mail'): k = dict(plate=(.17, .30, .10), leather=(.20, .30, .02), mail=(.12, .2, 0))[ty]; T['capL'] = cap(T['capL'], *k); T['capR'] = BA.mirror(T['capL'])
    if ty == 'plate':
        def chest(p, n): f = np.maximum(p[:, 2], 0) / .1; k = np.exp(-((p[:, 1] - .655) / .055) ** 2) * np.clip(f, 0, 1); w = np.exp(-((p[:, 1] - .515) / .035) ** 2); q = p + n * (.007 * k - .008 * w)[:, None]; return q
        T['top'] = shift(T['top'], chest); sk = Skin(T['top'], T['skirt']); T['belt'] = belt(sk, .447, .024, .004, C_BELT); T['front'] = panel(sk, 0, .436, .185, .050, .058, .012, C_PANEL); T['rear'] = panel(sk, np.pi, .436, .165, .055, .066, .016, C_PANEL); T['tasL'] = tasset(sk, 1, C_TAS); T['tasR'] = tasset(sk, -1, C_TAS); T['buck'] = box(at(sk, .447, 0, .007), X, Y, Z, .017, .017, .006, C_BUCK, sk, 1.)
    if ty == 'leather':
        T['cowl'] = cowl(sk, C_COWL); T['strap'] = strap(sk, [(.735, -.95), (.66, -.45), (.56, .35), (.47, 1.25), (.50, 2.2), (.60, 3.1), (.70, 4.0), (.735, 4.7)], .0125, .004, C_STRAP); T['belt'] = belt(sk, .438, .024, .005, C_ROPE2)
        for i, (th, a, b, d) in enumerate(((.95, .023, .026, .024), (-1.15, .019, .022, .020), (-2.1, .026, .028, .024))): T[f'pouch{i}'] = pouch(sk, .418, th, a, b, d, C_POUCH)
    if ty == 'rough':
        T['cowl'] = cowl(sk, C_COWL, 1.02); r1, r2 = ring(sk, .447, .006, 41), ring(sk, .437, .007, 41); T['rope'], T['rope2'] = tube(r1, .0062, C_ROPE, sk), tube(r2, .0062, C_ROPE, sk); k = at(sk, .440, .32, .012); T['knot'] = tube([k + [0, .012, 0], k + [.006, .004, .008], k + [-.004, -.004, .008], k + [0, -.014, .002]], .009, C_ROPE, sk)
        for i, (dx, l) in enumerate(((-.012, .135), (.014, .165))): T[f'end{i}'] = {**(m := tube([k + [dx * s, -.008 - l * s, .006 + .022 * s + .004 * np.sin(s * 6)] for s in np.linspace(0, 1, 8)], .0052, C_ROPE, sk)), 'w': [int(x) for x in packW(np.array([halves(.75)(p, .3 + .7 * (k[1] - p[1]) / l) for p in arr(m)[:, :3]]))]}
    if ty in ('rough',):  # a soft old hat: the point slumps
        def slump(p, n): h = np.clip((p[:, 1] - .955) / .15, 0, 1); q = p.copy(); q[:, 1] -= .050 * h ** 1.4; q[:, 2] -= .030 * h ** 2; q[:, 0] += .020 * h ** 2; return q
        J['head']['crown'] = shift(J['head']['crown'], slump)
    json.dump(J, open(f'{OUT}{sex}-{ty}.json', 'w'), separators=(',', ':')); print(sex, ty, sum(len(m['i']) // 3 for q in J.values() for m in q.values() if isinstance(m, dict)), 'triangles', os.path.getsize(f'{OUT}{sex}-{ty}.json') // 1024, 'KB')
for ty in ('plate', 'leather', 'mail', 'robe', 'rough'):
    for sex in ('male', 'female'): dress(sex, ty)
    cv2.imwrite(f'{OUT}{ty}.webp', picture(ty), [cv2.IMWRITE_WEBP_QUALITY, 90])
for n in ('tshirt', 'hoodie', 'jacket', 'shirt', 'jeans', 'cargos', 'sweats', 'shorts', 'sneakers', 'hikers', 'boots', 'dress'):
    im = cv2.imread(f'assets/bodies/clothes/{n}.webp', cv2.IMREAD_UNCHANGED); im = im if im.shape[2] == 4 else np.dstack([im, np.full(im.shape[:2], 255, np.uint8)]); cv2.imwrite(f'{OUT}{n}.webp', worn(im, 'shoe' if n in ('sneakers', 'hikers', 'boots', 'dress') else 'cloth', len(n)), [cv2.IMWRITE_WEBP_QUALITY, 90])
# ----- hair: locks over the old shape -----
G = np.array(json.load(open('assets/bodies/heads/male-0.json'))['grid']).reshape(-1, 41, 3); NR = G.shape[0]
def P(r, c): c = c % 40; r = min(max(r, 0), NR - 1.001); a, b = int(r), int(c); f, g = r - a, c - b; return (G[a, b] * (1 - g) + G[a, b + 1] * g) * (1 - f) + (G[a + 1, b] * (1 - g) + G[a + 1, b + 1] * g) * f
MID = np.array([0, .905, .0])
def node(p, rmax): D = ((G[:rmax, :40] - p) ** 2).sum(2); i = int(D.argmin()); r, c = divmod(i, 40); return r * 41 + c, p - G[r, c]
def lock(r0, c0, dr, dc, w, lift, curl, u0, uw, v0, v1, seed, hang=0, stop=99, n=7):  # from a root along the head, tapering to a point; past `stop` rows it hangs straight down by `hang`
    r = np.random.default_rng(seed); C = []; ph = r.uniform(0, 6)
    for k in range(n + 1):
        s = k / n; row, col = r0 + dr * s * (1 if not hang else 1), c0 + dc * s ** 1.3 + .35 * np.sin(s * 4 + ph) * curl
        if hang and row > stop: q = P(stop, col); q = q + [0, -hang * (row - stop) / max(r0 + dr - stop, 1e-6), 0]
        else: q = P(row, col)
        o = q - MID; o[1] *= .75; o /= np.linalg.norm(o); C.append((q + o * (.006 + lift * np.sin(np.pi * min(s * .62 + .12, 1)) + curl * .004 * np.sin(s * 5 + ph)), o))
    Q = np.array([a for a, _ in C]); O = np.array([b for _, b in C]); D = np.gradient(Q, axis=0); S = np.cross(D, O); S /= np.linalg.norm(S, axis=1, keepdims=True) + 1e-9; v, idx = [], []
    for k in range(n + 1):
        s = k / n; ww = w * (.55 + .9 * s) * (1 - s ** 2.4) + .0008
        for x, up in ((-1, -.25), (-.4, .55), (.4, .55), (1, -.25)): p = Q[k] + S[k] * x * ww + O[k] * up * ww; i, d = node(p, min(int(stop) + 2, NR) if hang else NR); v.append([i, *(round(float(z), 4) for z in d), round(u0 + (x * .5 + .5) * uw, 1), round(v0 + (v1 - v0) * s, 1)])
    for k in range(n):
        for j in range(3): a = k * 4 + j; idx += [a, a + 1, a + 4, a + 1, a + 5, a + 4]
    return v, idx
def grow(name, L):
    q = json.load(open(f'assets/bodies/hair/{name}.json')); v, i = list(q['v']), list(q['i'])
    for lv, li in L: b = len(v) // 6; v += [z for p in lv for z in p]; i += [b + k for k in li]
    q['v'], q['i'] = v, i; json.dump(q, open(f'{OUT}hair-{name}.json', 'w'), separators=(',', ':')); print('hair', name, len(i) // 3, 'triangles', os.path.getsize(f'{OUT}hair-{name}.json') // 1024, 'KB')
line_ = lambda c: 5.4 if abs((c % 40) - 20) < 13 else 11.5 if abs((c % 40) - 20) < 15 else 20.  # how far down the hair reaches there
def mop(k, seed, crown=0):
    r = np.random.default_rng(seed); L = []
    for ring_, n in ((1.2, 9), (2.6, 13), (4.0, 17), (7.5, 9), (11, 9), (14.5, 9)):
        for j in range(n):
            c = (j + r.uniform(-.35, .35)) * 40 / n; lim = line_(c)
            if ring_ > lim - .8: continue
            front = abs((c % 40) - 20) < 11; dr = r.uniform(3.2, 4.6) if ring_ < 5 else r.uniform(4.5, 6.5); dr = min(dr, lim - ring_ + (2.0 if front else 2.6)); u = r.uniform(6, 78); L.append(lock(ring_, c, dr, r.uniform(1.2, 3.4) * (1 if (c % 40) < 22 else -1) if front else r.uniform(-1, 1), r.uniform(.0085, .0125), r.uniform(.008, .016) * k, r.uniform(.4, 1), u, 26, 1024 + 70, 1024 + 246, int(r.integers(1e6))))
    return L
grow('short', mop(1.15, 11))
def mane(seed):
    r = np.random.default_rng(seed); L = []
    for c in [*np.linspace(-7.4, 7.4, 19), 9.0, -9.0, 10.6, -10.6]:
        for rep in range(2): cc = c + r.uniform(-.5, .5); side = abs(cc) > 8; L.append(lock(r.uniform(3.5, 7), cc % 40, 34, r.uniform(-.7, .7), r.uniform(.010, .015), r.uniform(.010, .018), r.uniform(.8, 1.5), r.uniform(150, 190) if r.random() < .5 else r.uniform(440, 470), 30, 1024 + 130, 1024 + 318, int(r.integers(1e6)), hang=r.uniform(.135, .175) if not side else r.uniform(.10, .15), stop=15, n=11))
    for c, s in ((17.5, -1), (15.8, -1), (22.5, 1), (24.2, 1)): L.append(lock(1.0, c, 9, s * 5.5, .011, .010, .5, 160 if s < 0 else 440, 28, 1024 + 100, 1024 + 300, int(r.integers(1e6)), n=9))
    for j in range(9): c = (j + .5) * 40 / 9; L.append(lock(.8, c, 5, r.uniform(-1.5, 1.5), .011, .009, .6, r.uniform(150, 190), 28, 1024 + 120, 1024 + 280, int(r.integers(1e6))))
    return L
grow('long', mane(4))
def tail(seed):
    r = np.random.default_rng(seed); L = []
    for c, s in ((17, -1), (15, -1), (23, 1), (25, 1)): L.append(lock(1.6, c, 7.5, s * 4.2, .0075, .013, .9, r.uniform(10, 80), 22, 1024 + 80, 1024 + 246, int(r.integers(1e6)), n=8))
    for j in range(12): c = (j + .5) * 40 / 12; L.append(lock(1.0, c, 4.6, (0 - ((c + 20) % 40 - 20)) * .0 + r.uniform(-1, 1), .0095, .006, .3, r.uniform(8, 80), 24, 1024 + 70, 1024 + 220, int(r.integers(1e6))))
    return L
grow('ponytail', tail(9))
def whisk(rows, cols, seed, n, ln, lift=.009):
    r = np.random.default_rng(seed); L = []
    for j in range(n): c = np.interp(j / (n - 1), [0, 1], cols) + r.uniform(-.3, .3); L.append(lock(r.uniform(*rows), c, r.uniform(*ln), r.uniform(-.5, .5) + (20 - c) * .06, r.uniform(.0055, .008), r.uniform(.6, 1.1) * lift, .6, r.uniform(180, 420), 22, 1344 + 120, 1344 + 236, int(r.integers(1e6)), n=6))
    return L
grow('beard', whisk((20, 24), (9.5, 30.5), 3, 26, (4.5, 7.5)) + whisk((23, 26), (15, 25), 5, 12, (4, 6), .014)); grow('longbeard', whisk((20, 24), (9.5, 30.5), 3, 24, (4.5, 7)) + [lock(q.uniform(25, 28), 20 + c, 6.9, -c * .10, .0085, .012, .7, q.uniform(180, 420), 24, 1344 + 110, 1344 + 236, int(q.integers(1e6)), hang=q.uniform(.07, .125) - abs(c) * .006, stop=29, n=8) for q in [np.random.default_rng(12)] for c in np.linspace(-5, 5, 15)]); grow('goatee', whisk((23, 25.5), (17, 23), 6, 11, (4, 6), .012)); grow('chops', whisk((15, 21), (8.5, 12), 8, 9, (4, 6)) + whisk((15, 21), (28, 31.5), 9, 9, (4, 6)))

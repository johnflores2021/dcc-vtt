#!/usr/bin/env python3
"""v.0552: clothes for the made-up 3D figures, from the GM's sheets (drawn on a flat green mannequin, magenta behind).

A garment is a loose shell over the body's own rings (made in the app, so it fits both bodies); this makes its picture: every tube of
the garment unrolled from the front and back drawings. Green (the mannequin) becomes see-through, so necklines show skin.
Writes assets/bodies/clothes/NAME.webp and one list, clothes.json. Run from the repo folder: python tools/build_clothes3d.py"""
import json, os, sys, cv2, numpy as np
D = 'assets/bodies/clothes/'; os.makedirs(D, exist_ok=True); info = {}
def load(path):
    im = cv2.imread(path); b, g, r = [im[..., i].astype(np.float32) for i in range(3)]; gn = np.clip((g - np.maximum(r, b) - 20) / 150, 0, 1); mg = np.clip((np.minimum(r, b) - g - 20) / 150, 0, 1); m = ((gn < .1) & (mg < .1)).astype(np.uint8); return im.astype(np.float32), gn, m
def fill(im, m, er=3):  # the cloth's own colours carried outward, so no edge picks up green or magenta
    k = cv2.erode(m, np.ones((3, 3), np.uint8), iterations=er); _, L = cv2.distanceTransformWithLabels(1 - k, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ys, xs = np.nonzero(k); i = np.zeros(L.max() + 1, np.int64); i[L[ys, xs]] = np.arange(len(ys)); q = i[L]; return im[ys[q], xs[q]]
def tube(F, B, cx, cy, hx, hy, w, alpha=None):  # rows: middle and half-width vector on each drawing; F, B = (picture, holes)
    h = len(cx[0]); th = ((np.arange(w) + .5) / w * 2 - 1)[None] * np.pi; sn, cs = np.sin(th), np.cos(th); s = (sn + np.arcsin(np.clip(sn, -1, 1)) / (np.pi / 2)) / 2 * .95; o = []
    for k, (im, hole) in enumerate((F, B)): sg = 1 if k == 0 else -1; u = (cx[k][:, None] + sg * s * hx[k][:, None]).astype(np.float32); v = (cy[k][:, None] + sg * s * hy[k][:, None]).astype(np.float32); o.append(np.dstack([cv2.remap(im, u, v, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE), 255 * (1 - cv2.remap(hole, u, v, cv2.INTER_LINEAR)) if alpha else np.full((h, w), 255, np.float32)]))
    k = np.clip(cs / .16 * .5 + .5, 0, 1)[..., None]; return o[0] * k + o[1] * (1 - k)
def save(name, img, **k): cv2.imwrite(D + name + '.webp', np.clip(img, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90]); info[name] = k; print(name, img.shape, k, os.path.getsize(D + name + '.webp') // 1024, 'KB')
# ----- tops: the body of it (512 wide), then the two sleeves (192 each) -----
im, gn, m = load('assets/skin/source/gemini-tops.webp'); k = im.shape[1] / 2576; W = im.shape[1] // 4; H2 = int(725 * k); hole = cv2.GaussianBlur(gn, (0, 0), 1)
for i, (nm, hem, hy, pit, ease) in enumerate((('tshirt', 632, .418, 362, .006), ('hoodie', 626, .414, 372, .012), ('jacket', 608, .42, 372, .011), ('shirt', 640, .402, 372, .008))):
    views = []; M = []
    for r in (0, 1): a = slice(int(r * 725 * k), int(r * 725 * k) + H2); c = slice(i * W, (i + 1) * W); mm = m[a, c]; n_, la, st, _ = cv2.connectedComponentsWithStats(mm); mm = (la == 1 + np.argmax(st[1:, 4])).astype(np.uint8); M.append(mm); views.append((fill(im[a, c], mm), hole[a, c]))
    cx = 322 * k; y0 = {'tshirt': .784, 'hoodie': .796}.get(nm, .806); y = np.linspace(y0, hy, 256); py = np.interp(-y, [-.806, -.775, -.64, -hy], [106 * k, 150 * k, pit * k, (hem - 4) * k]); mid = int(470 * k); row = np.flatnonzero(M[0][mid, int(cx - 150 * k):int(cx + 150 * k)]); half = (row[-1] - row[0]) / 2
    # how wide the drawing is at each height: measured below the armpits, and in the body's own proportions above them
    hw = np.array([half if yy > .64 else max(half * .9, min(half * 1.15, (lambda q: (q[-1] - q[0]) / 2 if len(q) else half)(np.flatnonzero(M[0][int(min(p, (hem - 8) * k)), int(cx - 150 * k):int(cx + 150 * k)])))) for yy, p in zip(y, py)]); hw = cv2.GaussianBlur(hw[:, None].astype(np.float32), (1, 41), 9).ravel()
    hw *= np.interp(-y, [-.806, -.78, -.772, -.762, -.75, -.735, -.71, -.68, -.64, 0], [.44, .46, .6, .76, .86, .92, .965, .985, 1, 1]); one = np.ones(256)
    T = tube(*views, [cx * one] * 2, [py, py], [hw, hw], [0 * hw, 0 * hw], 512, True)
    Ax = np.array([(120, 200), (150, 262), (180, 345), (207, 440), (232, 520), (252, 585)], np.float64); seg = np.r_[0, np.cumsum(np.hypot(*np.diff(Ax, axis=0).T))]; seg /= seg[-1]; ax = lambda f: np.array([np.interp(f, seg, Ax[:, 0]), np.interp(f, seg, Ax[:, 1])])
    on = [f for f in np.linspace(0, 1.05, 211) if M[0][int(ax(min(f, 1))[1] * k), int(cx + ax(min(f, 1))[0] * k)]]; fe = float(min(on[-1], 1.0)); S = []
    for sg in (1, -1):
        C = [[], []]; HX = [[], []]; f_ = np.linspace(0, fe, 256)
        for v in (0, 1):
            vs = sg if v == 0 else -sg
            for f in f_:
                p, d = ax(min(f, fe - .012)), ax(min(1, f + .06)) - ax(max(0, f - .06)); d /= np.hypot(*d); n = np.array([-d[1], d[0]]); n *= -1 if n[0] < 0 else 1; e = []
                for q, lim in ((1, 62), (-1, 34 if f < .16 else 60)):
                    j = 0
                    while j < lim and M[v][int(np.clip((p[1] + n[1] * j * q) * k, 0, H2 - 1)), int(cx + (p[0] + n[0] * j * q) * k * vs)]: j += 1
                    e.append(j)
                o = (e[0] - e[1]) / 2; hh = max(12, (e[0] + e[1]) / 2 - 1); C[v].append((cx + (p[0] + n[0] * o) * k * vs, (p[1] + n[1] * o) * k)); HX[v].append((n[0] * hh * k, n[1] * hh * k * vs))
        C = [cv2.GaussianBlur(np.array(c, np.float32), (1, 31), 6) for c in C]; HX = [cv2.GaussianBlur(np.array(c, np.float32), (1, 31), 6) for c in HX]
        # on the back drawing the figure's left is on the picture's left, and tube() already turns that half round
        S.append(tube(*views, [c[:, 0] for c in C], [c[:, 1] for c in C], [h_[:, 0] for h_ in HX], [HX[0][:, 1], HX[1][:, 1]], 192))
    save(nm, np.hstack([T, *S]), slot='top', y=[y0, hy], ease=ease, f=round(fe, 3), hood=1 if nm == 'hoodie' else 0, tint=nm in ('tshirt', 'hoodie'))
# ----- pants: legs (256 each), then the hips (512) -----
src = 'assets/skin/source/gemini-bottoms.webp'
if os.path.exists('/tmp/doll/bottoms.png') and not os.path.exists(src):  # the sneaker came back with a real brand's mark on it: painted out before it goes in this public repo
    q = cv2.imread('/tmp/doll/bottoms.png'); kk = q.shape[1] / 2212; mk = np.zeros(q.shape[:2], np.uint8); cv2.fillPoly(mk, [(np.array([(118, 1478), (150, 1462), (215, 1480), (262, 1450), (298, 1452), (300, 1500), (262, 1528), (215, 1528), (160, 1512)]) * kk).astype(np.int32)], 255); q = cv2.inpaint(q, mk, 7, cv2.INPAINT_TELEA); cv2.imwrite(src, q, [cv2.IMWRITE_WEBP_QUALITY, 93])
im, gn, m = load(src); k = im.shape[1] / 2212; W = im.shape[1] // 4; hole = np.zeros_like(gn); R2 = int(645 * k)
for i, (nm, ease) in enumerate((('jeans', .004), ('cargos', .007), ('sweats', .007), ('shorts', .008))):
    views = []; M = []
    for r in (0, 1): y0 = int((r * 650) * k); a = slice(y0, y0 + R2); c = slice(i * W, (i + 1) * W); mm = m[a, c]; n_, la, st, _ = cv2.connectedComponentsWithStats(mm); mm = (la == 1 + np.argmax(st[1:, 4])).astype(np.uint8); M.append(mm); views.append((fill(im[a, c], mm), hole[a, c]))
    cx = 276.5 * k; S = 1197 * k; PY = lambda y: 623 * k - y * S; rows = np.flatnonzero(M[0].any(1)); top, bot = rows[0], rows[-1]; hemy = (623 * k - bot) / S + .004; crotch = next(y for y in range(int(150 * k), int(320 * k)) if not M[0][y, int(cx)]); cy = (623 * k - crotch) / S
    def sp(mm, y, sg): x = np.flatnonzero(mm[int(np.clip(y, top + 12 * k, bot - 7 * k))]); x = x[(x - cx) * sg > 0] if y > crotch + 2 else x; return (x[0], x[-1]) if len(x) else (cx - 20, cx + 20)
    legs = []; Y = np.linspace(.40, hemy, 192)
    for sg in (1, -1):
        C, X = [], []
        for v in (0, 1):
            q = []
            for y in Y:
                a, b = sp(M[v], PY(y), sg if v == 0 else -sg)
                if PY(y) <= crotch + 2: a, b = (cx, b) if (sg if v == 0 else -sg) > 0 else (a, cx)
                q.append(((a + b) / 2, (b - a) / 2))
            q = cv2.GaussianBlur(np.array(q, np.float32), (1, 21), 4); C.append(q[:, 0]); X.append(q[:, 1] - 2)
        legs.append(tube(*views, C, [PY(np.minimum(Y, 1))] * 2, X, [0 * X[0]] * 2, 256))
    Yp = np.linspace(.458, cy - .02, 192); q = [np.array([sp(M[v], min(PY(y), crotch - 2), 1) for y in Yp], np.float32) for v in (0, 1)]; yy = np.array([min(PY(y), crotch - 2) for y in Yp])
    hips = tube(*views, [(a[:, 0] + a[:, 1]) / 2 for a in q], [yy, yy], [(a[:, 1] - a[:, 0]) / 2 - 2 for a in q], [0 * yy] * 2, 512); save(nm, np.hstack([*legs, hips]), slot='bottom', hem=round(float(hemy), 4), ease=ease, hips=[.458, round(float(cy - .02), 4)], tint=nm == 'sweats')
# ----- shoes: the side view, laid along the foot on both sides -----
for i, (nm, ln) in enumerate((('sneakers', .178), ('hikers', .184), ('boots', .182), ('dress', .18))):
    a = slice(int(1300 * k), int(1658 * k)); c = slice(i * W, (i + 1) * W); mm = m[a, c]; n_, la, st, _ = cv2.connectedComponentsWithStats(mm); mm = (la == 1 + np.argmax(st[1:, 4])).astype(np.uint8); P = fill(im[a, c], mm, 2); xs = np.flatnonzero(mm.sum(0) > 6); x0, x1 = xs[0], xs[-1]; s = ln / (x1 - x0); yb = np.flatnonzero(mm.any(1))[-1]; ring = []
    for t in np.linspace(0, 1, 18): col = np.flatnonzero(mm[:, int(round(np.clip(x0 + t * (x1 - x0), x0 + 2, x1 - 2)))]); ring.append([round(float(t), 4), round(float((yb - col[-1]) * s), 4), round(float((yb - col[0]) * s), 4)])
    h, w = 128, 256; T = (np.arange(h) + .5) / h; th = ((np.arange(w) + .5) / w * 2 - 1)[None] * np.pi; R = np.array(ring); lo, hi = np.interp(T, R[:, 0], R[:, 1])[:, None], np.interp(T, R[:, 0], R[:, 2])[:, None]; yv = (lo + hi) / 2 + np.cos(th) * (hi - lo) / 2 * .97
    save(nm, cv2.remap(P, (x0 + T[:, None] * (x1 - x0) + 0 * th).astype(np.float32), (yb - yv / s).astype(np.float32), cv2.INTER_LINEAR), slot='shoes', rings=ring, len=ln)
json.dump(info, open(D + 'clothes.json', 'w'), separators=(',', ':'))

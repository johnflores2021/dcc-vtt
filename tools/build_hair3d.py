#!/usr/bin/env python3
"""v.0552: hair and beards for the made-up 3D figures, from the GM's sheets (neutral grey on a flat green head, magenta behind).

Hair is a shell round the head: how far it stands out comes from its outline in the front and side views, and its picture (with see-
through edges) is laid round it from the front, side and back views. The app keeps every shell a little outside whichever head wears it
and tints the grey. Writes assets/bodies/hair/NAME.json and .webp. Run from the repo folder: python tools/build_hair3d.py"""
import json, os, cv2, numpy as np
D = 'assets/bodies/hair/'; os.makedirs(D, exist_ok=True)
head = json.load(open('assets/bodies/male/body.json'))['parts']['head']['rings']; HR = np.array([[r[1], r[3], r[2] - r[4], r[2] + r[4], r[9]] for r in head]); H = lambda y, k: np.interp(y, HR[:, 0], HR[:, k])
noseZ = H(.867, 3) + H(.867, 4)
def unkey(im):  # hair colour and how solid it is, with the green head and the magenta behind taken out
    b, g, r = [im[..., i].astype(np.float32) for i in range(3)]; gn = np.clip((g - np.maximum(r, b)) / 235, 0, 1); mg = np.clip((np.minimum(r, b) - g) / 235, 0, 1); a = 1 - np.maximum(gn, mg); key = np.where((gn >= mg)[..., None], np.float32([0, 255, 0]), np.float32([255, 0, 255]))
    c = (im - key * (1 - a)[..., None]) / np.maximum(a, .08)[..., None]; l = np.clip(c.min(2) * .5 + np.median(c, 2) * .5, 0, 255); a = np.clip((a - .06) / .84, 0, 1); K = np.ones((7, 7), np.uint8); a[(cv2.dilate((gn > .6).astype(np.uint8), K) & cv2.dilate((mg > .6).astype(np.uint8), K)) > 0] = 0; return l, a, gn > .5
def grow(l, a):  # carry the hair's own shade outwards, so soft edges don't pick up black
    w = cv2.GaussianBlur(a, (0, 0), 3) + 1e-4; return np.where(a > .6, l, cv2.GaussianBlur(l * a, (0, 0), 3) / w)
def rows(a, y): R = np.flatnonzero(np.diff(np.concatenate([[0], (a[int(y)] > .45).astype(int), [0]]))); return [(R[i], R[i + 1]) for i in range(0, len(R), 2) if R[i + 1] - R[i] > 5]
def build(name, F, Sd, Bk, S, tf, ts, tb, cx, cz, cbx, y1, y0, cw, ch, beard=False, tail=None):
    PF, PS, PB = [lambda y, t=t: t + (1 - y) * S for t in (tf, ts, tb or 0)]; Y = np.linspace(y1, y0, 34); prof = []
    for y in Y:
        fr = rows(F[1], np.clip(PF(y), 0, F[1].shape[0] - 1)); sd = rows(Sd[1], np.clip(PS(y), 0, Sd[1].shape[0] - 1)); rx = max([0] + [max(abs(p - cx), abs(q - cx)) / S for p, q in fr]); z0 = min([9] + [(p - cz) / S for p, q in sd]); z1 = max([-9] + [(q - cz) / S for p, q in sd])
        if tail: z0 = max(z0, H(y, 2) - .012) if z0 < 8 else z0
        prof.append([rx if rx else np.nan, z0 if z0 < 8 else np.nan, z1 if z1 > -8 else np.nan])
    prof = np.array(prof); m = prof.copy()
    for i in range(len(Y)):
        with np.errstate(all='ignore'):
            import warnings; warnings.simplefilter('ignore'); m[i] = np.nanmedian(prof[max(0, i - 2):i + 3], axis=0)
    e = .0035 if beard else .0045; R = []
    for y, (rx, z0, z1) in zip(Y, m):
        hx, h0, h1, hn = [H(y, k) for k in (1, 2, 3, 4)]
        if y > .9995: hx, h0, h1 = 0, -.02, -.02
        rx = max(hx + e, 0 if np.isnan(rx) else rx * .985); z0 = min(h0 - e, 9 if np.isnan(z0) else z0 + .004); z1 = max(h1 + e, -9 if np.isnan(z1) else z1 - .004)
        if beard and y < .805: z0 = max(z0, -.03)
        R.append([y, rx, z0, z1, hn])
    if not beard: q = R[0]; c = (q[2] + q[3]) / 2; R.insert(0, [q[0] + .004, q[1] * .6, c - (c - q[2]) * .6, c + (q[3] - c) * .6, 0]); R.insert(0, [q[0] + .006, .002, c - .002, c + .002, 0])
    frontOnly = name in ('moustache', 'goatee')  # small ones: the front drawing has all of it
    def paint(R, w, h, ponytail=False):
        A = np.array(R); t = np.linspace(0, len(R) - 1, h); I = lambda k: np.interp(t, range(len(R)), A[:, k])[:, None]; th = ((np.arange(w) + .5) / w * 2 - 1)[None] * np.pi; sn, cs = np.sin(th), np.cos(th)
        y, px = I(0) + 0 * th, sn * I(1); zc, rz = (I(2) + I(3)) / 2, (I(3) - I(2)) / 2; pz = zc + cs * rz + I(4) * np.exp(-(th / .2) ** 2); nx, nz = sn / np.maximum(I(1), .004), cs / np.maximum(rz, .004); l = np.hypot(nx, nz); nz = nz / l; st = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
        wf = st(np.where(cs > 0, 1 - np.abs(sn), 0), .1, .26) if beard else st(nz, .5, .72); wb = st(-nz, .5, .72); ws = np.clip(1 - wf - wb, 0, 1) * (0 if frontOnly else 1); wf = (cs > .12) * 1. + 0 * y if frontOnly else wf; v = [(F, cx + px * S, PF(y), wf), (Sd, cz + pz * S, PS(y), ws), (Bk, cbx - px * S if tb else None, PB(y), wb)]
        if ponytail: v = [(Sd, cz + pz * S, PS(y), np.abs(sn) ** 3), (Bk, cbx - px * S, PB(y), 1 - np.abs(sn) ** 3)]
        L = np.zeros((h, w), np.float32); al = L.copy()
        for im, u, vv, k in v:
            if u is None: continue
            gl, ga = [cv2.remap(q.astype(np.float32), u.astype(np.float32), vv.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0) for q in im[:2]]; L += gl * ga * k; al += ga * k
        if ponytail: al = np.clip(al * 1.5, 0, 1)
        if not beard and not ponytail:  # the crown is solid hair: the drawings see it edge-on, which left a bald patch from above
            top = int(np.argmax(A[:, 0][np.minimum(np.round(t).astype(int), len(R) - 1)] < .968)); ga = al[top:top + 26]; sh = L[top:top + 26] / np.maximum(ga, 1e-3); ok = (ga > .7).astype(np.uint8); _, near_ = cv2.distanceTransformWithLabels(1 - ok, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); yy_, xx_ = np.nonzero(ok); ix = np.zeros(near_.max() + 1, np.int64); ix[near_[yy_, xx_]] = np.arange(len(yy_)); sh = sh[yy_[ix[near_]], xx_[ix[near_]]]; L[top:top + 14] = np.where(ga[:14] < .7, sh[:14], L[top:top + 14]); al[top:top + 14] = np.maximum(al[top:top + 14], np.linspace(1, 0, 14)[:, None] ** .5)
            for r_ in range(top): q = np.clip((top - r_) / 8, 0, 1); src_ = sh[(top - 1 - r_) % 26 if ((top - 1 - r_) // 26) % 2 == 0 else 25 - (top - 1 - r_) % 26]; L[r_] = L[r_] * (1 - q) + src_ * q; al[r_] = al[r_] * (1 - q) + q
        return np.dstack([np.clip(L / np.maximum(al, 1e-3), 0, 255)] * 3 + [al * 255]).astype(np.uint8)
    sheet = np.zeros((ch, 768, 4), np.uint8); sheet[:ch, :cw] = paint(R, cw, ch); out = {'rings': [[round(float(v), 4) for v in r] for r in R]}
    if tail: T = [[y, w_, *tail(y, lambda y_: rows(Sd[1], PS(y_)), cz, S), 0] for y, w_ in ((.936, .006), (.93, .013), (.915, .022), (.89, .028), (.86, .031), (.83, .032), (.8, .029), (.775, .022), (.752, .012), (.738, .003))]; sheet[:ch, 640:768] = paint(T, 128, ch, True); out['tail'] = [[round(float(v), 4) for v in r] for r in T]
    cv2.imwrite(D + name + '.webp', sheet, [cv2.IMWRITE_WEBP_QUALITY, 90]); json.dump(out, open(D + name + '.json', 'w'), separators=(',', ':')); print(name, len(R), 'rings', os.path.getsize(D + name + '.webp') // 1024, 'KB')
def tailz(y, rw, cz, S):
    q = rw(y); p = q[0] if q else (cz - .15 * S, cz - .13 * S); a, b = (p[0] - cz) / S, (p[1] - cz) / S; b = min(b, a + .062); return a, b
im = cv2.imread('assets/skin/source/gemini-hair.webp'); k = im.shape[1] / 2576; l, a, gr = unkey(im); l = grow(l, a); W = im.shape[1] // 4; S = 1500 * k
for i, nm in enumerate(('short', 'buzz', 'long', 'ponytail')):
    cut = lambda y0, y1: (l[int(y0 * k):int(y1 * k), i * W:(i + 1) * W], a[int(y0 * k):int(y1 * k), i * W:(i + 1) * W]); g = gr[:, i * W:(i + 1) * W]
    b = np.flatnonzero(g[int(445 * k)]); cx = (b[0] + b[-1]) / 2; bb = np.flatnonzero(g[int(1400 * k)]); cb = (bb[0] + bb[-1]) / 2; nose = np.flatnonzero(g[int(750 * k)])[-1]; cz = nose - noseZ * S
    lo = {'short': .8, 'buzz': .815, 'long': .735, 'ponytail': .815}[nm]; hi = {'short': 1.012, 'buzz': 1.004, 'long': 1.006, 'ponytail': 1.004}[nm]
    build(nm, cut(0, 480), cut(480, 960), cut(960, 1449), S, 62 * k, 64 * k, 62 * k, cx, cz, cb, hi, lo, 640, 320, tail=tailz if nm == 'ponytail' else None)
im = cv2.imread('assets/skin/source/gemini-beards.webp'); k = im.shape[1] / 2576; l, a, gr = unkey(im); l = grow(l, a); W = im.shape[1] / 6; S = 1880 * k; mid = int(560 * k)
for i, nm in enumerate(('stubble', 'moustache', 'goatee', 'beard', 'longbeard', 'chops')):
    x0, x1 = int(i * W), int((i + 1) * W); g = gr[:, x0:x1]; b = np.flatnonzero(g[int(100 * k)]); cx = (b[0] + b[-1]) / 2; nose = max(np.flatnonzero(g[y])[-1] for y in range(int(825 * k), int(860 * k))); cz = nose - noseZ * S
    lo = {'stubble': .78, 'moustache': .825, 'goatee': .778, 'beard': .775, 'longbeard': .728, 'chops': .79}[nm]; build(nm, (l[:mid, x0:x1], a[:mid, x0:x1]), (l[mid:, x0:x1], a[mid:, x0:x1]), None, S, 29 * k, 595 * k - mid, None, cx, cz, None, .915 if nm not in ('moustache', 'goatee') else .862, lo, 640, 256, beard=True)

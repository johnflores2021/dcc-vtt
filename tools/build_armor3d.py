#!/usr/bin/env python3
"""v.0562 (GM: "lets start with each type of armor … cloth / leather / mail / plate"): armor for the 3D crawlers, in the six slots a crawler can wear it: head, torso, arms, legs, feet, gloves.
Torso, sleeves and legs are the body itself pushed outward, exactly like the clothes, so they bend with it and have no joins. Helms, shoulder caps, skirts, boots, cuffs and the knee and elbow
guards are shapes made here, measured from the body so they always clear it. One helm fits every face: it's sized to the largest of all the heads.
Each slot has its own fixed place in the picture (CELL), the same for all four types, so pieces of different types can be worn together.
Run from the repo folder: python tools/build_mh_body3d.py MPFB2 NODE_FOLDER armor   Writes assets/bodies/armor/SEX-TYPE.json and TYPE.webp (all painted here, no outside art)."""
import os, json, glob, cv2, numpy as np
from mh_fit import BONES, smooth, packW, vn
OUT = 'assets/bodies/armor/'; TYPES = ['cloth', 'leather', 'mail', 'plate']
EASE = dict(cloth=.011, leather=.0105, mail=.0095, plate=.0135)
SHELLS = {}
for t_ in TYPES:
    SHELLS[t_ + '-top'] = dict(slot='top', y=[.784 if t_ == 'leather' else .800, .420], ease=EASE[t_], f=1.0, hood=0, tris=760)
    SHELLS[t_ + '-bottom'] = dict(slot='bottom', hem=.055, ease=EASE[t_] - .003, hips=[.458, .31])
CELL = dict(torso=(0, 0, 576, 400), skirt=(0, 400, 576, 176), head=(576, 0, 448, 256), arm=(576, 256, 224, 320), cap=(800, 256, 224, 160), hand=(800, 416, 224, 112), cuff=(800, 528, 224, 48), leg=(0, 576, 288, 320), hips=(288, 576, 448, 192), foot=(736, 576, 288, 192), cop=(736, 768, 128, 128), elbow=(864, 768, 128, 128), collar=(288, 768, 448, 72))
SIZE = dict(torso=(.80, .385), skirt=(.86, .115), head=(.72, .27), arm=(.27, .36), cap=(.36, .15), hand=(.17, .135), cuff=(.30, .085), leg=(.36, .345), hips=(.82, .15), foot=(.48, .19), cop=(.08, .08), elbow=(.08, .08), collar=(.48, .055))  # how big each really is, round and down
BI = {b: i for i, b in enumerate(BONES)}
def mirror(m):  # the right side is the left one seen in a mirror
    v = np.array(m['v']).reshape(-1, 8).copy(); v[:, 0] *= -1; v[:, 3] *= -1; w = np.array(m['w']).reshape(-1, 6).copy(); sw = {i: BI[b[:-1] + 'R'] for b, i in BI.items() if b[-1] == 'L'}
    for k in (0, 2, 4): w[:, k] = [sw.get(int(x), int(x)) for x in w[:, k]]
    return {'v': [round(float(x), 4) for x in v.ravel()], 'w': [int(x) for x in w.ravel()], 'i': [int(x) for x in np.array(m['i']).reshape(-1, 3)[:, ::-1].ravel()]}
def remap(m, src, cell, push=None):  # a shell from the clothes builder, moved to its place in the armor picture
    v = np.array(m['v']).reshape(-1, 8).copy(); u, w = (v[:, 6] - src[0]) / src[2], (v[:, 7] - src[1]) / src[3]; c = CELL[cell]
    if push is not None: v[:, :3] += v[:, 3:6] * push(u, w)[:, None]
    v[:, 6], v[:, 7] = c[0] + u * c[2], c[1] + w * c[3]; return {'v': [round(float(x), 4) for x in v.ravel()], 'w': m['w'], 'i': m['i']}
def sheet(G, cell, wt, keep=None, closed=True):  # a grid of points (rows, columns round) as a shape
    R, K = G.shape[:2]; du = np.roll(G, -1, 1) - np.roll(G, 1, 1) if 0 else np.gradient(G, axis=1)
    if closed: du[:, 0] = du[:, -1] = G[:, 1] - G[:, -2]
    n = np.cross(np.gradient(G, axis=0), du); l = np.linalg.norm(n, axis=2, keepdims=True); n = n / (l + 1e-12); c0 = G.mean((0, 1)); n[l[..., 0] < 1e-9] = [0, 1, 0]
    if (n * (G - G.mean(1, keepdims=True))).sum() < 0: n = -n; flip = True
    else: flip = False
    c = CELL[cell]; vs, w = [], []
    for r in range(R):
        for k in range(K): vs += [*(round(float(x), 4) for x in G[r, k]), *(round(float(x), 2) for x in n[r, k]), round(c[0] + 1 + k / (K - 1) * (c[2] - 2), 1), round(c[1] + 1 + r / (R - 1) * (c[3] - 2), 1)]; w.append(wt(G[r, k], r / (R - 1)))
    I = []
    for r in range(R - 1):
        for k in range(K - 1):
            a, b, d, e = r * K + k, r * K + k + 1, (r + 1) * K + k, (r + 1) * K + k + 1
            for t in ((a, d, b), (b, d, e)):
                p = [G[i // K, i % K] for i in t]
                if np.linalg.norm(np.cross(p[1] - p[0], p[2] - p[0])) < 1e-8 or (keep is not None and not keep(r, k)): continue
                I += t if not flip else t[::-1]
    N = np.cross(*(lambda p: (p[1] - p[0], p[2] - p[0]))([np.array(vs[I[j] * 8:I[j] * 8 + 3]) for j in range(3)])); 
    q = np.array(I).reshape(-1, 3); V = np.array(vs).reshape(-1, 8); fn = np.cross(V[q[:, 1], :3] - V[q[:, 0], :3], V[q[:, 2], :3] - V[q[:, 0], :3])
    if (fn * V[q[:, 0], 3:6]).sum() < 0: q = q[:, ::-1]
    return {'v': vs, 'w': packW(np.array(w)), 'i': [int(x) for x in q.ravel()]}
def W(**k): o = np.zeros(len(BONES)); [o.__setitem__(BI[b], x) for b, x in k.items()]; return o
def helmGrid(type_, top):  # rows from the crown down, sized to the largest of all the heads
    H = np.vstack([np.array(json.load(open(f))['head']['v']).reshape(-1, 8)[:, :3] for f in sorted(glob.glob('assets/bodies/heads/*male-*.json'))]); H = H[H[:, 1] > .775]; c = np.array([0, .915, -.004]); K = 29; th = np.linspace(-np.pi, np.pi, K); e = dict(cloth=.013, leather=.012, mail=.012, plate=.018)[type_]
    q = H - c; ql = np.linalg.norm(q, axis=1); qd = q / ql[:, None]; hth, hr = np.arctan2(H[:, 0], H[:, 2]), np.hypot(H[:, 0], H[:, 2])
    def ray(t, f): d = np.array([np.sin(t) * np.cos(f), np.sin(f), np.cos(t) * np.cos(f)]); k = qd @ d; i = k > .965; return (ql[i] * k[i]).max() + e
    def ring(t, y): i = (np.abs((hth - t + np.pi) % (2 * np.pi) - np.pi) < .28) & (np.abs(H[:, 1] - y) < .02); return hr[i].max() + e if i.any() else .06 + e
    rows = []
    for f in np.radians([90, 76, 62, 48, 35, 22, 10, 0]): rows.append([[np.sin(t) * np.cos(f) * ray(t, f), c[1] + np.sin(f) * ray(t, f), c[2] + np.cos(t) * np.cos(f) * ray(t, f)] for t in th])
    R0 = np.hypot(np.array(rows[-1])[:, 0], np.array(rows[-1])[:, 2]); drape = type_ in ('cloth', 'mail')
    for y in ((.885, .860, .835, .815) if drape else (.890, .868, .846) if type_ == 'plate' else (.893, .874, .858)):
        k = smooth(.90, .815, y); rows.append([[np.sin(t) * r, y, np.cos(t) * r] for t, r0 in zip(th, R0) for r in [max(ring(t, y), r0 * (1 - .22 * k)) + (.006 + .012 * smooth(1.8, 3, abs(t))) * smooth(.875, .846, y) * (type_ == 'plate')]])
    if drape:  # over the shoulders like a small cape
        for rr, dy in ((.082, 0), (.104, 0), (.124, 0)):
            row = []
            for t in th:
                sc = .80 + .20 * abs(np.sin(t)); x, z = np.sin(t) * rr * (1.12 if abs(np.sin(t)) > .5 else 1), np.cos(t) * rr * sc - .008; i = np.hypot(top[:, 0] - x, top[:, 2] - z) < .022; y = top[i, 1].max() if i.any() else .745; row.append([x, min(max(y, .742) + .016, .818), z])
            row = np.array(row); ys = row[:, 1]; ys = (np.roll(ys, 1) + 2 * ys + np.roll(ys, -1)) / 4; ys[0] = ys[-1] = (ys[0] + ys[-1]) / 2; row[:, 1] = ys; rows.append(row.tolist())
    G = np.array(rows); G[0] = G[0].mean(0)
    for _ in range(2): G[1:, 1:-1] = .5 * G[1:, 1:-1] + .25 * (G[1:, :-2] + G[1:, 2:]); m = (G[1:, 1] + G[1:, -2]) / 2; G[1:, 0] = G[1:, -1] = .5 * G[1:, 0] + .5 * m
    if type_ == 'plate': G[0:8, :, :] += np.array([0, 1, 0]) * (.007 * np.exp(-(G[0:8, :, 0:1] / .012) ** 2))  # a low ridge front to back
    return G, th
HELM = {}
def openFace(type_, G):  # the face stays in view: 1 where the helm is, 0 where it's open, for every dot of its picture
    c = CELL['head']; W_, H_ = c[2] * 2, c[3] * 2; P = cv2.resize(G.astype(np.float32), None, fx=1, fy=1); r = np.linspace(0, G.shape[0] - 1, H_); k = np.linspace(0, G.shape[1] - 1, W_); P = cv2.remap(G.astype(np.float32), np.tile(k[None], (H_, 1)).astype(np.float32), np.tile(r[:, None], (1, W_)).astype(np.float32), cv2.INTER_LINEAR); u = (np.linspace(0, 1, W_)[None] * 2 - 1) * np.pi * np.ones((H_, 1)); y = P[..., 1]; a = np.abs(u)
    if type_ == 'plate': w_ = np.interp(y, [.84, .87, .90, .925], [.62, .74, .92, .90]); d = np.minimum((w_ - a) * .10, (.934 - .012 * (a / .9) ** 2) - y)  # a visorless helm: eyes, nose and mouth show, cheeks are guarded
    elif type_ == 'leather': w_ = np.interp(y, [.86, .885, .905, .94], [1.15, 1.10, .98, .95]); d = np.minimum((w_ - a) * .10, (.938 - .010 * (a / .9) ** 2) - y)
    else: cy, ry, rx = .8725, .0695, 1.02 if type_ == 'cloth' else .94; q = np.sqrt((a / rx) ** 2 + ((y - cy) / ry) ** 2); d = (1 - q) * .07
    return -d, P  # how far outside the opening, in the figure's own size
def finish(sex, SH, v, S, P, ax, legAx, along):
    os.makedirs(OUT, exist_ok=True); arm = P['armL'] + P['foreL'] + P['fore2L']; a0, e0, w0 = ax['L']; la, le = np.linalg.norm(e0 - a0), np.linalg.norm(w0 - e0); L = la + le; bodyV = v[:13380]
    def C(t): d = t * L; return (a0 + (e0 - a0) * d / la, (e0 - a0) / la) if d < la else (e0 + (w0 - e0) * (d - la) / le, (w0 - e0) / le)
    def frame(D): X = np.array([-D[1], D[0], 0]); X /= np.linalg.norm(X); X = X if X[0] > 0 else -X; return X, np.cross(X, D) * np.sign(np.cross(X, D)[2])
    ai = np.flatnonzero(arm > .5); at = along(v, 'L')
    def rArm(th, t): c, D = C(max(t, 0)); X, Z = frame(D); q = v[ai] - c; tt = np.abs(at[ai] - max(t, .03)) < .05; q = q[tt]; r = np.hypot(q @ X, q @ Z); a = np.arctan2(q @ X, q @ Z); i = np.abs((a - th + np.pi) % (2 * np.pi) - np.pi) < .4; return r[i].max() if i.any() else r.mean()
    def limb(ts, ease, K): th = np.linspace(-np.pi, np.pi, K); return np.array([[(lambda c, D: (lambda X, Z: c + (X * np.sin(h) + Z * np.cos(h)) * (rArm(h, t) + e))(*frame(D)))(*C(t)) for h in th] for t, e in zip(ts, ease)])
    for ty in TYPES:
        E = EASE[ty]; top = np.array(SH[ty + '-top']['top']['v']).reshape(-1, 8); o = {}
        # ----- torso: the shell, a cap over each shoulder, a skirt over the hips -----
        def push(u, w):
            a = (u - .5) * 2 * np.pi; f = np.maximum(np.cos(a), 0)
            cin = -.013 * np.exp(-((w - (.70 if ty == 'plate' else .79)) / .085) ** 2) * (1 if ty != 'plate' else .75)  # in at the waist
            if ty == 'plate': return cin + .003 + .013 * f ** .7 * np.exp(-((w - .36) / .22) ** 2) + .007 * np.exp(-(a / .16) ** 2) * smooth(.12, .25, w) * smooth(.95, .7, w) + .004 * np.abs(np.sin(a)) ** 4 * smooth(.6, .3, w)
            if ty == 'leather': return cin + .002 + .003 * f * np.exp(-((w - .35) / .2) ** 2)
            return cin + .0015
        to = {'top': remap(SH[ty + '-top']['top'], (0, 1600, 512, 256), 'torso', push)}
        K = 15; th = np.linspace(-np.pi, np.pi, K); big = dict(cloth=.004, leather=.008, mail=.004, plate=.013)[ty]; steps = dict(cloth=[(.06, 0), (.16, .001), (.25, .003)], leather=[(.05, 0), (.13, .003), (.131, .006), (.22, .009)], mail=[(.06, 0), (.17, .002), (.30, .005)], plate=[(.04, 0), (.10, .002), (.101, .006), (.17, .007), (.171, .011), (.24, .013)])[ty]
        body_ = limb([t for t, _ in steps], [E + .005 + big + q for _, q in steps], K); c, D = C(.0); X, Z = frame(D); c = c - D * -.004; dome = []
        for f in np.radians([0, 28, 52, 72]): dome.append([c - D * np.cos(f) * (.053 + E + big) + (X * np.sin(h) + Z * np.cos(h)) * np.sin(f) ** .75 * (np.linalg.norm(body_[0, k] - C(steps[0][0])[0])) for k, h in enumerate(th)])
        G = np.vstack([np.array(dome), body_]); cap = sheet(G, 'cap', lambda p, r: W(armL=.35 + .6 * smooth(.1, .7, r), spine=.65 - .6 * smooth(.1, .7, r)), keep=lambda r, k: not (r >= 2 and np.sin((th[k] + th[k + 1]) / 2) < -.72)); to['capL'], to['capR'] = cap, mirror(cap)
        tops = top[:, :3] + 0; nz = -.014; K = 25; th = np.linspace(-np.pi, np.pi, K); up = dict(cloth=.006, leather=.004, mail=.004, plate=.012)[ty]; row = []; hd = np.vstack([np.array(json.load(open(f))['head']['v']).reshape(-1, 8)[:, :3] for f in glob.glob(f'assets/bodies/heads/{sex}-*.json')]); hd = hd[(hd[:, 1] > .772) & (hd[:, 1] < .800)]; na, nr = np.arctan2(hd[:, 0], hd[:, 2] - nz), np.hypot(hd[:, 0], hd[:, 2] - nz)
        def onTop(x, z): i = np.hypot(tops[:, 0] - x, tops[:, 2] - z) < .020; return tops[i, 1].max() if i.any() else .75
        ta, tr_ = np.arctan2(tops[:, 0], tops[:, 2] - nz), np.hypot(tops[:, 0], tops[:, 2] - nz); C_ = []
        for h in th:  # from the neck out to where the shell's own neckline is, and a little over it
            i = (np.abs((na - h + np.pi) % (2 * np.pi) - np.pi) < .3) & (hd[:, 1] < .786 if np.cos(h) > .2 else True); n_ = min(np.percentile(nr[i], 60) if i.any() else .056, .064); j = np.flatnonzero((np.abs((ta - h + np.pi) % (2 * np.pi) - np.pi) < .22) & (tops[:, 1] > .70)); e_ = np.sort(tr_[j])[:3].mean(); ey = tops[j[np.argsort(tr_[j])[:3]], 1].mean(); e_ = max(e_, n_ + .012); C_.append((n_, e_, ey, max(onTop(np.sin(h) * (e_ + .016), nz + np.cos(h) * (e_ + .016)), ey - .016)))
        C_ = np.array(C_)
        for _ in range(3): ex = np.vstack([C_[-2:-1], C_, C_[1:2]]); C_ = (ex[:-2] + 2 * ex[1:-1] + ex[2:]) / 4
        hy = np.minimum(C_[:, 2] + .012 + up, .806 - .022 * np.maximum(np.cos(th), 0)); P5 = [(C_[:, 0] + .0035, hy), (C_[:, 0] + .0075, hy - .001), (C_[:, 0] * .5 + C_[:, 1] * .5 + .003, hy * .4 + (C_[:, 2] + .007) * .6), (C_[:, 1] + .003, C_[:, 2] + .0075), (C_[:, 1] + .018, C_[:, 3] + .0035)]; row = [np.stack([np.sin(th) * q, y_, nz + np.cos(th) * q], 1) for q, y_ in P5]
        to['collar'] = sheet(np.array(row), 'collar', lambda p, r: W(spine=1))
        hem = dict(cloth=.318, leather=.345, mail=.322, plate=.352)[ty]; ys = np.linspace(.432, hem, 5) if ty != 'plate' else np.array([.432, .408, .4075, .382, .3815, hem]); K = 29; th = np.linspace(-np.pi, np.pi, K); hp = bodyV[(P['torso'] + P['legL'] + P['legR'])[:13380] > .5]; hs = np.vstack([np.array(SH[ty + '-bottom'][k]['v']).reshape(-1, 8)[:, :3] for k in ('hips', 'pantL', 'pantR')]); hz = .004; ha, hr = np.arctan2(hs[:, 0], hs[:, 2] - hz), np.hypot(hs[:, 0], hs[:, 2] - hz); row = []; rp = np.zeros(K)
        for j, y in enumerate(ys):
            rr = np.array([(lambda i: hr[i].max() if i.any() else .1)((np.abs((ha - h + np.pi) % (2 * np.pi) - np.pi) < .24) & (np.abs(hs[:, 1] - y) < .018)) for h in th]) + .0065 + .012 * (j / (len(ys) - 1)) + (.0035 * (j // 2) if ty == 'plate' else 0); rr[0] = rr[-1] = max(rr[0], rr[-1]); rr = np.maximum(rr, rp * (1 if j else 0)); ex = np.r_[rr[-2], rr, rr[1]]; rr = (ex[:-2] + 2 * ex[1:-1] + ex[2:]) / 4; rp = rr; row.append([[np.sin(h) * r, y, hz + np.cos(h) * r] for h, r in zip(th, rr)])
        def sw(p, r): k = .95 * smooth(-.15, .55, r); l = np.clip(.5 + p[0] / .055, 0, 1); return W(hips=1 - k, legL=k * l, legR=k * (1 - l))
        to['skirt'] = sheet(np.array(row), 'skirt', sw); o['torso'] = to
        # ----- arms and legs: the shells, with guards on elbows and knees for plate and leather -----
        def lame(n, d): return lambda u, w: d * (1 - ((w * n) % 1)) if ty == 'plate' else 0 * w
        sl = remap(SH[ty + '-top']['sleeveL'], (512, 1600, 192, 256), 'arm', lambda u, w: (.004 * smooth(.56, .62, w) * smooth(1.02, .9, w) if ty == 'leather' else .003 * smooth(.55, .62, w) if ty == 'plate' else 0 * w)); o['arms'] = {'sleeveL': sl, 'sleeveR': mirror(sl)}
        pl = remap(SH[ty + '-bottom']['pantL'], (0, 1856, 256, 192), 'leg', lambda u, w: (.003 * smooth(.58, .64, w) if ty in ('leather', 'plate') else 0 * w)); o['legs'] = {'hips': remap(SH[ty + '-bottom']['hips'], (512, 1856, 512, 192), 'hips'), 'pantL': pl, 'pantR': mirror(pl)}
        if ty in ('leather', 'plate'):
            def cop(c, d, up, R, h, wt, cell='cop'): X = np.cross(up, d); K = 11; th = np.linspace(-np.pi, np.pi, K); return sheet(np.array([[c + d * h * np.cos(f) + (X * np.sin(q) * R * .92 + up * np.cos(q) * R) * np.sin(f) - d * .020 * (f > 1.4) for q in th] for f in (0, .6, 1.1, 1.571)]), cell, wt)
            k_ = legAx['L'][1]; r = np.array([.0, 0, 1.]); sh = np.array(pl['v']).reshape(-1, 8)[:, :3]; i = np.abs(sh[:, 1] - k_[1]) < .02; zf = sh[i, 2].max(); kn = cop(np.array([k_[0] + .001, k_[1] + .004, zf - .005]), r, np.array([0, 1., 0]), .038 if ty == 'plate' else .034, .026 if ty == 'plate' else .017, lambda p, r: W(legL=.5, shinL=.5)); o['legs']['kneeL'], o['legs']['kneeR'] = kn, mirror(kn)
            if ty == 'plate': c, D = C(la / L); sv = np.array(sl['v']).reshape(-1, 8)[:, :3]; i = np.abs((sv - c) @ D) < .02; zb = sv[i, 2].min(); el = cop(np.array([c[0], c[1], zb + .006]), np.array([.25, 0, -.97]), -D, .031, .022, lambda p, r: W(armL=.5, foreL=.5), 'elbow'); o['arms']['copL'], o['arms']['copR'] = el, mirror(el)
        # ----- boots: rings stacked up from the sole -----
        ft = bodyV[((P['footL'] + P['shinL'])[:13380] > .5) & (bodyV[:, 1] < .22)]; K = 21; w_ = np.linspace(-1, 1, K); th = np.pi * (.55 * w_ + .45 * w_ ** 3); hi = dict(cloth=.115, leather=.168, mail=.150, plate=.160)[ty]; row = []
        for y in (.0, .010, .026, .042, .058, .078, .100, .100 + (hi - .1) * .5, hi):
            k = smooth(.035, .10, y); cx, cz = .0735 + .001 * k, .020 * (1 - k) - .007 * k; a, r = np.arctan2(ft[:, 0] - cx, ft[:, 2] - cz), np.hypot(ft[:, 0] - cx, ft[:, 2] - cz); yy = max(y, .012); e = .0075 + (.004 if y < .02 else 0) + .013 * smooth(.07, .16, y) + (.004 if ty == 'plate' else 0)
            rr = np.array([(lambda i: r[i].max() if i.any() else .03)((np.abs((a - h + np.pi) % (2 * np.pi) - np.pi) < (.16 if abs(h) < .5 else .3)) & (np.abs(ft[:, 1] - yy) < .013)) for h in th]) + e; ex = np.r_[rr[-2], rr, rr[1]]; rr = (ex[:-2] + 2 * ex[1:-1] + ex[2:]) / 4; rr[0] = rr[-1] = (rr[0] + rr[-1]) / 2; row.append([[cx + np.sin(h) * q, y, cz + np.cos(h) * q] for h, q in zip(th, rr)])
        G = np.array(row); G[2:-1] = .5 * G[2:-1] + .25 * (G[1:-2] + G[3:]); G[2:-1, :, 1] = np.array(row)[2:-1, :, 1]; bt = sheet(G, 'foot', lambda p, r: W(shinL=1)); o['feet'] = {'bootL': bt, 'bootR': mirror(bt), 'high': hi, 'in': round(float(min(np.hypot(G[j, :, 0] - .0745, G[j, :, 2] + .007).min() for j in (-1, -2))) - .003, 4)}
        # ----- gloves: the hand is the body's own (made in the app); here only the cuff -----
        ts, es = dict(cloth=([.86, .93, 1.0], [.003, .002, 0]), leather=([.80, .90, 1.0], [.007, .003, 0]), mail=([.84, .92, 1.0], [.004, .002, 0]), plate=([.76, .86, .95, 1.01], [.014, .007, .002, .001]))[ty]; cf = sheet(limb(ts, [EASE['plate'] + .0055 + q - (.004 if t > .97 else 0) for t, q in zip(ts, es)], 13), 'cuff', lambda p, r: W(foreL=1)); o['gloves'] = {'cuffL': cf, 'cuffR': mirror(cf)}
        tp = np.vstack([np.array(SH[k + '-top']['top']['v']).reshape(-1, 8)[:, :3] for k in TYPES]); G, th = helmGrid(ty, tp); d, _ = openFace(ty, G); H_, W_ = d.shape
        def kp(r, k, G=G, d=d): R, K = G.shape[:2]; q = d[int(r / (R - 1) * (H_ - 1)):int((r + 1) / (R - 1) * (H_ - 1)) + 1, int(k / (K - 1) * (W_ - 1)):int((k + 1) / (K - 1) * (W_ - 1)) + 1]; return (q > -.001).any()
        o['head'] = {'helm': sheet(G, 'head', lambda p, r: (lambda k: W(head=k, spine=1 - k))(float(np.clip((p[1] - .765) / .05, 0, 1))), keep=kp)}; HELM[ty] = G
        json.dump(o, open(f'{OUT}{sex}-{ty}.json', 'w'), separators=(',', ':')); print(sex, ty, {s_: sum(len(m['i']) // 3 for m in q.values() if isinstance(m, dict)) for s_, q in o.items()}, os.path.getsize(f'{OUT}{sex}-{ty}.json') // 1024, 'KB', flush=True)
        if sex == 'male': picture(ty, G)
# ----- the pictures: every material is a bumpy surface lit from above, so stitches, rings and rivets have a light and a dark side -----
def picture(ty, G):
    Z = 2; big = np.zeros((1024, 1024, 4), np.uint8)
    for pc, (x0, y0, w, h) in CELL.items():
        W_, H_ = w * Z, h * Z; Lx, Ly = SIZE[pc]; u, t = np.meshgrid((np.arange(W_) + .5) / W_, (np.arange(H_) + .5) / H_); a, l = (u - .5) * Lx, t * Ly; an = (u - .5) * 2 * np.pi; px = Lx / W_, Ly / H_; alpha = np.ones((H_, W_)); face = None
        if pc == 'head': face, _ = openFace(ty, G); alpha = smooth(-.001, .0005, face); edge = face
        hgt = np.zeros((H_, W_)); col = np.ones((H_, W_, 3)); n1 = vn(a * 60 + 9, l * 60, 3.); n2 = vn(a * 260 + 3, l * 260, 7.); n3 = vn(a * 18 + 5, l * 14, 2.)
        def line(d, r): return np.exp(-(d / r) ** 2)
        def rivets(da, dl, cond=True, r=.0032): q = np.sqrt(da ** 2 + dl ** 2); return np.sqrt(np.clip(1 - (q / r) ** 2, 0, 1)) * r * .9 * cond
        rep = lambda x, p: (x / p - np.round(x / p)) * p
        trim = np.zeros((H_, W_)); metal = np.zeros((H_, W_)); dark = np.ones((H_, W_)); belt = np.zeros((H_, W_)); end = Ly - l
        if ty == 'cloth':
            base = np.array([74, 98, 122.]); p = .030 if pc in ('torso', 'skirt', 'hips', 'head') else .024; q1, q2 = np.abs(rep(a + l * 1.0, p)) * 2 / p, np.abs(rep(a - l * 1.0, p)) * 2 / p
            if pc in ('arm', 'leg', 'cap', 'cuff'): q = 1 - np.abs(rep(l + .004 * np.sin(a * 30), .021)) * 2 / .021; hgt += .0045 * np.sqrt(np.clip(q, 0, 1)); dark *= 1 - .35 * smooth(.25, 0, q)
            elif pc in ('hand', 'foot', 'cop', 'elbow'): q = np.abs(rep(l + a * .55, .017)) * 2 / .017; hgt += .0022 * (1 - q ** 3); dark *= 1 - .3 * smooth(.8, 1, q); base = np.array([150, 130, 100.])  # wrapped strips
            else: q = np.maximum(1 - 0 * q1, 0) * np.sqrt(np.clip(np.minimum(1 - q1, 1 - q2) * 2.2, 0, 1)); hgt += .0050 * q; dark *= 1 - .38 * smooth(.28, 0, q)
            col = base * (.90 + .14 * n1 + .10 * (n2 - .5))[..., None]; weave = .5 + .5 * np.sin(a * 2 * np.pi / .0026) * np.sin(l * 2 * np.pi / .0026); col *= (.96 + .06 * weave)[..., None]; trimc = np.array([178, 152, 108.])
            if pc in ('torso',): trim = np.maximum(smooth(.012, .010, np.abs(a)), smooth(.014, .012, l)); hgt += .001 * trim; tog = rivets(np.abs(a) - 0, rep(l - .03, .036), l < .30, .0062); hgt += tog; col = np.where((tog > 0)[..., None], np.array([96, 62, 36.]), col); belt = smooth(.012, .0105, np.abs(l - .305))
            if pc in ('skirt', 'cuff', 'cap'): trim = smooth(.013, .011, end)
            if pc == 'skirt': alpha = np.where(np.abs(a) < .006 + .035 * t, 0, 1.); trim = np.maximum(trim, smooth(.014, .012, np.abs(a) - .006 - .035 * t))
        elif ty == 'leather':
            base = np.array([122, 78, 46.]); base2 = np.array([84, 54, 36.]); col = base * (.80 + .24 * n3 + .14 * n1 + .12 * (n2 - .5))[..., None]; hgt += .0006 * n2 + .0008 * n1; trimc = np.array([66, 42, 28.])
            def seam(d): return -.0022 * line(d, .0016), .6 * line(d, .0022)
            def stitch(d, along_): return .0012 * line(np.abs(d) - .0048, .0011) * (np.abs(rep(along_, .0075)) < .0025)
            if pc == 'torso':
                for d in (np.abs(a) - .105, np.abs(a) - .30): h_, k_ = seam(d); hgt += h_; dark *= 1 - k_ * .6; hgt += stitch(d, l)
                d = l - .175; k = np.abs(a) < .105; hgt += np.where(k, .0018 * smooth(.001, -.001, d), 0); dark *= 1 - .4 * line(d - .002, .003) * k
                gap = smooth(.006, .004, np.abs(a)); hgt -= .004 * gap; dark *= 1 - .6 * gap; zz = np.abs(a - .012 * (np.abs(rep(l, .032)) / .008 - 1)); lace = smooth(.0026, .0016, zz) * (np.abs(a) < .0125) * (l > .02) * (l < .29); hgt += .003 * lace; col = col * (1 - lace[..., None]) + np.array([196, 160, 112.]) * lace[..., None]; belt = smooth(.0125, .011, np.abs(l - .305)); trim = smooth(.009, .0075, l)
            if pc == 'skirt':  # hanging straps
                s_ = .043; d = np.abs(rep(a, s_)); hgt += .002 * smooth(s_ / 2, s_ / 2 - .004, d); dark *= 1 - .75 * smooth(s_ / 2 - .0035, s_ / 2 - .001, d); alpha = np.where((d > s_ / 2 - .0016) & (t > .3) | (end < .007 * (d / (s_ / 2)) ** 2 * 1.6), 0, 1.); riv = rivets(d, end - .016) + rivets(d, end - .045); hgt += riv; metal = np.maximum(metal, riv > 0); belt = smooth(.016, .014, l)
            if pc == 'arm': up = smooth(.205, .200, l); col = col * (1 - up[..., None]) + np.array([112, 100, 82.]) * (.86 + .2 * n1 + .06 * np.sin(l * 900))[..., None] * up[..., None]; hgt += .003 * (1 - up); q = 1 - np.abs(rep(l, .026)) * 2 / .026; hgt += .002 * np.sqrt(np.clip(q, 0, 1)) * up; ed = smooth(.008, .006, np.abs(l - .208)); trim = np.maximum(ed, smooth(.009, .007, end)); st = sum(smooth(.0065, .0055, np.abs(l - z)) for z in (.245, .285, .322)); belt = st * .999; 
            if pc == 'leg': 
                h_, k_ = seam(np.abs(np.abs(a) - .09)); hgt += h_ + stitch(np.abs(a) - .09, l); dark *= 1 - k_ * .5; gr = smooth(.205, .210, l) * smooth(.075, .072, np.abs(a)); hgt += .003 * gr; dark *= 1 - .4 * line(np.abs(np.abs(a) - .076), .003) * (l > .205); belt = sum(smooth(.006, .005, np.abs(l - z)) for z in (.235, .285)); col = col * (1 - .25 * (1 - gr))[..., None]
            if pc == 'cap': s = [.55, .77]; [None for _ in s]; d1 = end; trim = smooth(.009, .0075, end); r_ = rivets(rep(a, .036), end - .0165); hgt += r_; metal = np.maximum(metal, r_ > 0); dark *= 1 - .55 * line(t - .74, .018); hgt += stitch(l - Ly * .70, a)
            if pc == 'foot': sole = smooth(.022, .019, end * 0 + (1 - t) * .19 * 0 + (Ly - l)) * 0; belt = smooth(.007, .006, np.abs(t * .16 - .055)); lace = 0; trim = np.zeros_like(t); dark *= 1 - .55 * smooth(.06, .02, t) * 0; hgt += stitch(l - .07, a)
            if pc == 'hand': hgt += stitch(l - .05, a); dark *= 1 - .3 * smooth(.55, .95, t) * n1
            if pc == 'head': h_, k_ = seam(np.abs(a)); hgt += h_ + stitch(np.abs(a), l); dark *= 1 - .5 * k_; d = np.abs(np.abs(an) - 1.57) * .115; h_, k_ = seam(d); hgt += h_ + stitch(d, l); dark *= 1 - .5 * k_; trim = np.maximum(smooth(.009, .0075, face), smooth(.010, .0085, end)); r_ = rivets(rep(a, .030), end - .018); hgt += r_; metal = np.maximum(metal, r_ > 0)
            if pc == 'cuff': trim = np.maximum(smooth(.008, .0065, l), smooth(.012, .010, end))
            if pc in ('cop', 'elbow'): trim = smooth(.012, .010, end)
        elif ty == 'mail':
            p = .0125 if pc != 'hand' else .010; r_ = l / (p * .80); row_ = np.floor(r_); ex = (a / p + .5 * (row_ % 2)) % 1 - .5; ey = (r_ % 1 - .5) * .80; best = np.zeros_like(a)
            for dj in (-1, 0, 1):  # overlapping rings, row over row
                rw = row_ + dj; ex = (a / p + .5 * (rw % 2) + .5) % 1 - .5; ey = (r_ - rw - .5) * .80; d = np.abs(np.hypot(ex, ey * 1.05) - .43); best = np.maximum(best, np.sqrt(np.clip(1 - (d / .135) ** 2, 0, 1)) * (.75 + .25 * smooth(.4, -.4, ey)))
            hgt += .0030 * best; col = np.ones_like(col) * np.array([150, 153, 160.]) * (.88 + .16 * n3)[..., None]; dark *= .30 + .70 * smooth(.05, .55, best); metal = smooth(.2, .5, best) * .55; trimc = np.array([92, 60, 38.])
            if pc == 'torso': belt = smooth(.0145, .013, np.abs(l - .300)); trim = smooth(.012, .0105, l)
            if pc in ('skirt',): d_ = np.abs(rep(a, .025)) * 2 / .025; alpha = np.where(end < .010 * d_, 0, 1.)
            if pc == 'cap': alpha = np.where(end < .008 * np.abs(rep(a, .025)) * 2 / .025, 0, 1.)
            if pc == 'head': trim = np.maximum(smooth(.008, .0068, face), 0); alpha = alpha * np.where(end < .008 * np.abs(rep(a, .03)) * 2 / .03, 0, 1.)
            if pc in ('foot',): k = smooth(.50, .47, 1 - t) * 0 + smooth(.42, .46, t); 
            if pc in ('cuff', 'arm', 'leg'): trim = smooth(.009, .0075, end) if pc != 'cuff' else np.maximum(smooth(.010, .0085, l), smooth(.012, .010, end))
        else:
            refl = .5 + .28 * np.sin(an * 2 + .9) + .16 * np.sin(an * 5 + 2.1) + .10 * np.cos(an * 9); base = np.array([150, 156, 168.]); col = np.ones_like(col) * base * (.74 + .46 * refl + .06 * (n1 - .5) + .05 * (vn(a * 30, l * 900, 5.) - .5))[..., None]; metal = np.ones_like(a) * 1.; trimc = np.array([188, 146, 72.])
            def lames(edges, over=.0035):  # plates lapping over one another: a bright lip, a shadow under it
                nonlocal_h = np.zeros_like(l); k = np.ones_like(l)
                for e_ in edges: nonlocal_h += .0022 * smooth(.0012, -.0012, l - e_); k *= 1 - .62 * np.where(l > e_, np.exp(-(l - e_) / over), 0); k *= 1 + .35 * line(l - e_ + .002, .0016)
                return nonlocal_h, k
            if pc == 'torso': k = .16 + .02 * np.cos(an); hg, k_ = lames([.262, .300, .338]); hgt += hg; dark *= k_; trim = 0 * l; dark *= 1 + .22 * line(a, .004) * (l < .26) - .22 * line(np.abs(a) - .010, .006) * (l < .26); r_ = rivets(np.abs(a) - .155, rep(l - .275, .0375), l > .262); hgt += r_
            if pc == 'skirt': hg, k_ = lames([Ly * .40, Ly * .78]); hgt += hg; dark *= k_; trim = smooth(.007, .0058, end); r_ = rivets(rep(a, .105), rep(l - .012, .042)); hgt += r_
            if pc == 'arm': hg, k_ = lames([.055, .092, .128, .222]); hgt += hg; dark *= k_; m_ = line(l - .175, .024); trim = np.maximum(smooth(.004, .003, np.abs(l - .218)), smooth(.007, .006, end)); dark *= 1 + .18 * line(np.abs(an) - 1.57, .10) * (l > .222)
            if pc == 'leg': hg, k_ = lames([.060, .098, .200]); hgt += hg; dark *= k_; trim = np.maximum(smooth(.004, .003, np.abs(l - .204)), smooth(.007, .006, end)); dark *= 1 + .25 * line(an, .06) - .18 * line(np.abs(an) - .16, .09)
            if pc == 'cap': hg, k_ = lames([Ly * .56, Ly * .78]); hgt += hg; dark *= k_; trim = smooth(.007, .0058, end); r_ = rivets(rep(a + .02, .06), l - Ly * .52) + rivets(rep(a + .02, .06), l - Ly * .74); hgt += r_
            if pc == 'hand': hg, k_ = lames([.030, .046, .062, .076, .090, .104, .116]); hgt += hg; dark *= k_
            if pc == 'cuff': trim = smooth(.0075, .0062, l); hg, k_ = lames([.062]); hgt += hg; dark *= k_
            if pc == 'foot': hg, k_ = lames([.085, .108, .130, .150]); hgt += hg; dark *= k_
            if pc == 'head': trim = np.maximum(smooth(.0065, .0052, face), smooth(.008, .0066, end)); dark *= 1 + .28 * line(a, .004) * (t < .55) - .2 * line(np.abs(a) - .010, .006) * (t < .55); r_ = rivets(rep(a, .036), end - .0145); hgt += r_; dark *= 1 - .35 * line(l - Ly * .57, .0022)
            if pc in ('cop', 'elbow'): trim = smooth(.010, .0085, end); dark *= 1 + .3 * line(np.abs(an) % np.pi, .25)
            if pc == 'hips': dark *= .7
        if pc == 'collar': col = np.ones_like(col) * (trimc if ty != 'plate' else np.array([164, 170, 182.])) * (.86 + (.22 if ty != 'plate' else .08) * n1)[..., None]; hgt = .0006 * n2 * (ty != 'plate'); dark = np.ones_like(dark) * (1 - .25 * line(t - .62, .05)); trim = smooth(.30, .26, t) * (ty == 'plate') + 0 * t; alpha = np.ones_like(t)
        if pc == 'foot':  # rows run from the sole up
            alpha = np.ones_like(t); fl = lambda q: q[::-1]
        if np.any(trim > 0): col = col * (1 - trim[..., None]) + trimc * (.86 + .22 * n1)[..., None] * trim[..., None]; hgt = hgt * (1 - trim) + (.0045 + .0005 * n2) * trim; dark = dark * (1 - trim) + trim; metal = metal * (1 - trim) + trim * (ty == 'plate') * .9
        if np.any(belt > 0):
            col = col * (1 - belt[..., None]) + np.array([72, 45, 29.]) * (.84 + .25 * n1)[..., None] * belt[..., None]; hgt = hgt * (1 - belt) + .0065 * belt; dark = dark * (1 - belt) + belt; metal = metal * (1 - belt)
            if pc in ('torso', 'arm', 'leg', 'foot'):
                cen = {'torso': [.303], 'arm': [.245, .285, .322], 'leg': [.235, .285], 'foot': [.0653]}[pc]; bw, bh = (.017, .0165) if pc == 'torso' else (.0078, .0078); off = 0 if pc in ('torso', 'leg') else Lx * .22
                for z in cen: d = np.maximum(np.abs(a - off) / bw, np.abs(l - z) / bh); fr = smooth(1.05, .95, d) * smooth(.52, .62, d); pin = smooth(.0016, .001, np.abs(l - z)) * (np.abs(a - off) < bw * .9); b_ = np.maximum(fr, pin); col = col * (1 - b_[..., None]) + np.array([196, 158, 84.]) * b_[..., None]; hgt += .003 * b_; metal = np.maximum(metal, b_ * .8)
        if ty in ('cloth', 'leather', 'mail') and pc == 'foot' or pc == 'foot':  # a sole and welt; upside down in the picture, since the rings run upward
            sl = smooth(.115, .095, t); col = col * (1 - sl[..., None]) + np.array([46, 36, 30.]) * (.85 + .3 * n1)[..., None] * sl[..., None]; metal = metal * (1 - sl); dark = dark * (1 - sl) + sl; hgt = hgt * (1 - sl) + .004 * sl; cu = smooth(.90, .93, t); col = col * (1 - .35 * cu[..., None])
        if ty == 'mail' and pc == 'foot': k = smooth(.60, .57, t)[..., None]; lt = np.array([98, 64, 40.]) * (.82 + .3 * n1 + .1 * n2)[..., None]; col = np.where(sl[..., None] > .5, col, col * (1 - k) + lt * k); kk = k[..., 0]; hgt = hgt * (1 - kk) + (.003 + .0008 * n1) * kk; dark = dark * (1 - kk) + kk; metal = metal * (1 - kk)
        if ty == 'mail' and pc == 'hand': pass
        hgt = cv2.GaussianBlur(hgt, (0, 0), .9); gx, gy = cv2.Sobel(hgt, cv2.CV_64F, 1, 0, ksize=3) / 8 / px[0], cv2.Sobel(hgt, cv2.CV_64F, 0, 1, ksize=3) / 8 / px[1]
        if pc == 'foot': gy = -gy
        nz = 1 / np.sqrt(1 + gx ** 2 + gy ** 2); nd = (gx * -.35 * -1 + gy * .75 + 1.0) * nz / 1.25; nd = np.clip((-(-gx) * .35 + gy * .75 + 1) * nz / 1.0, .25, 1.75); sp = np.clip((gx * .35 + gy * .85 + .55) * nz, 0, 2) ** 6; c_ = col * (dark * (.30 + .70 * nd))[..., None] + (metal * np.clip(sp, 0, 1.6) * 62 * np.clip(dark, 0, 1))[..., None]
        if pc == 'torso': c_ *= (1 - .22 * smooth(.02, .0, np.abs(l - .325)) * (l > .318))[..., None]
        img = np.dstack([np.clip(c_, 0, 255)[..., ::-1], alpha * 255]).astype(np.uint8); big[y0:y0 + h, x0:x0 + w] = cv2.resize(img, (w, h), interpolation=cv2.INTER_AREA)
    solid = big[..., 3] > 0; hole = (big[..., 3] < 40).astype(np.uint8); _, lab = cv2.distanceTransformWithLabels(hole, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ys, xs = np.nonzero(hole == 0); pk = np.zeros((lab.max() + 1, 2), int); pk[lab[ys, xs]] = np.stack([ys, xs], 1); q = pk[lab]; big[..., :3] = big[q[..., 0], q[..., 1], :3]  # no dark fringe round the cut-outs
    cv2.imwrite(f'{OUT}{ty}.webp', big[:896], [cv2.IMWRITE_WEBP_QUALITY, 90]); print('  ', ty, 'picture', os.path.getsize(f'{OUT}{ty}.webp') // 1024, 'KB', flush=True)

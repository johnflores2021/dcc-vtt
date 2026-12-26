#!/usr/bin/env python3
"""v.0605 (GM: "can we swap the starting cloth and cloth in general to appear as robes and wizard gear"): the 'robe' look, beside cloth, leather, mail and plate.
A long robe with bell sleeves and a sash, a pointed hat, pointed shoes, loose trousers, gloves. The parts that follow the body start from the cloth look's own shapes (assets/bodies/armor/SEX-cloth.json), so
they bend and join like it does; the long skirt, the hat and all the pictures are made here (no outside art). Every slot keeps its fixed place in the picture, as in build_armor3d.py.
Run from the repo folder, after build_armor3d.py: python tools/build_robe3d.py   Writes assets/bodies/armor/SEX-robe.json and robe.webp."""
import os, json, sys, cv2, numpy as np
sys.path.insert(0, os.path.dirname(__file__)); import build_armor3d as BA; from mh_fit import smooth, vn
CELL, OUT, W, BI = dict(BA.CELL), BA.OUT, BA.W, BA.BI; FOLDS = 11; line = lambda d, r: np.exp(-(d / r) ** 2)
HAT, BRIM = (576, 0, 448, 176), (576, 176, 448, 80); Y0, HEM = .436, .050
arr = lambda m: np.array(m['v']).reshape(-1, 8); back = lambda m, v: {**m, 'v': [round(float(x), 4) for x in v.ravel()]}
def recell(v, a, b): v[:, 6] = b[0] + 1 + (v[:, 6] - a[0]) / a[2] * (b[2] - 2); v[:, 7] = b[1] + 1 + (v[:, 7] - a[1]) / a[3] * (b[3] - 2)
def bell(m, cell):  # the sleeve, wider and wider toward the hand
    v = arr(m).copy(); c = CELL['arm']; t = (v[:, 7] - c[1]) / c[3]; A, B = np.array([.125, .735, 0]), np.array([.268, .440, .008]); D = (B - A) / np.linalg.norm(B - A); q = v[:, :3] - A; ax = A + np.outer(q @ D, D); r = v[:, :3] - ax; l = np.linalg.norm(r, axis=1, keepdims=True) + 1e-9
    k = smooth(.35, 1.0, t)[:, None]; hang = np.array([0, -.35, -.9]); v[:, :3] += r / l * (.004 * smooth(.02, .3, t)[:, None] + .030 * k) + np.maximum((r / l) @ hang, 0)[:, None] * hang * .028 * k + D * .018 * k; recell(v, c, cell); return back(m, v)
def skirt(m):  # from the waist to the ankles, in folds
    v = arr(m); top = v[np.abs(v[:, 1] - v[:, 1].max()) < .004]; th = np.linspace(-np.pi, np.pi, 45); a, r = np.arctan2(top[:, 0], top[:, 2] - .004), np.hypot(top[:, 0], top[:, 2] - .004); o = np.argsort(a); r0 = np.interp(th, a[o], r[o], period=2 * np.pi) + .004; rows = []
    for s in np.linspace(0, 1, 10):
        y = Y0 + (HEM - Y0) * s; f = smooth(0, .5, s); R = r0 * (1 + .10 * f) + .058 * s + .010 * smooth(0, .12, s) + .0085 * f * np.cos(FOLDS * th); rows.append(np.stack([np.sin(th) * R, y + .006 * s * np.cos(FOLDS * th), .004 - .006 * s + np.cos(th) * R * (1 + .06 * s)], 1))
    def wt(p, s): k = .80 * smooth(-.05, .45, s); l = float(np.clip(.5 + p[0] / .13, 0, 1)); sh = .30 * smooth(.55, 1, s); return W(hips=1 - k, legL=k * l * (1 - sh), legR=k * (1 - l) * (1 - sh), shinL=k * l * sh, shinR=k * (1 - l) * sh)
    return BA.sheet(np.array(rows), 'skirt', wt)
def shoe(m):  # a long toe that curls up
    v = arr(m).copy(); k = np.clip((v[:, 2] - .075) / .06, 0, 1); cx = .0735; v[:, 0] = cx + (v[:, 0] - cx) * (1 - .55 * k ** 1.5); v[:, 1] += .030 * k ** 3 - (v[:, 1] - .02) * .35 * k ** 2; v[:, 2] += .052 * k ** 2; return back(m, v)
def hat():
    g, th = BA.helmGrid('leather', np.zeros((1, 3))); b = g[6]; sn, cs = np.sin(th), np.cos(th); by = .934; R = lambda k, y, dz=0, dx=0: np.stack([b[:, 0] * k + dx, y + 0 * th, (b[:, 2] + .004) * k - .004 + dz], 1); rows = []
    for s in np.linspace(0, 1, 11): bend = smooth(.45, 1, s); crease = 1 + .05 * np.sin(s * 19) * (1 - s) * smooth(.1, .3, s); rows.append(R(max(1.02 * (1 - s) ** .92 * crease, .012), by + .185 * s - .030 * bend ** 2, -.075 * bend ** 1.5, .022 * bend ** 1.5))
    BA.CELL['head'] = HAT; H = {'crown': BA.sheet(np.array(rows), 'head', lambda p, r: W(head=1))}; br = [R(1.0 + s * (.80 - .20 * np.clip(cs, 0, 1) ** 2), by - .002 + s ** 1.5 * (.010 * sn ** 2 - .016 * np.clip(-cs, 0, 1) ** 2 + .020 * np.clip(cs, 0, 1) ** 2) + .004 * s * np.sin(3 * th + .6)) for s in (0, .3, .62, .92, 1)]
    BA.CELL['_'] = BRIM; H['brim'] = BA.sheet(np.array(br), '_', lambda p, r: W(head=1)); BA.CELL['head'] = CELL['head']; return H
def band(m, cell):  # the wide embroidered cuff of the Arms slot, over the sleeve's end
    v = arr(m); c = CELL['cap']; t = (v[:, 7] - c[1]) / c[3]; keep = t > .60; q = np.array(m['i']).reshape(-1, 3); q = q[keep[q].all(1)]; use = np.unique(q); new = -np.ones(len(v), int); new[use] = np.arange(len(use)); u = v[use].copy(); w = np.array(m['w']).reshape(-1, 6)[use]
    A, B = np.array([.125, .735, 0]), np.array([.268, .440, .008]); D = (B - A) / np.linalg.norm(B - A); p = u[:, :3] - A; r = p - np.outer(p @ D, D); u[:, :3] += r / (np.linalg.norm(r, axis=1, keepdims=True) + 1e-9) * .0045 + D * .002; tt = (u[:, 7] - c[1]) / c[3]; u[:, 7] = cell[1] + 1 + (tt - .60) / .40 * (cell[3] - 2); u[:, 6] = cell[0] + 1 + (u[:, 6] - c[0]) / c[2] * (cell[2] - 2); return {'v': [round(float(x), 4) for x in u.ravel()], 'w': [int(x) for x in w.ravel()], 'i': [int(x) for x in new[q].ravel()]}
def shoulder(m):  # the cloth look's shoulder, drawn in: it closes the seam between robe and sleeve
    v = arr(m).copy(); c = CELL['cap']; v[:, :3] -= v[:, 3:6] * .0035; v[:, 7] = c[1] + 1 + (v[:, 7] - c[1]) * .55; return back(m, v)
ELB = (864, 768, 128, 128)  # the elbow guard's place: the cuff's here
for sex in ('male', 'female'):
    C = json.load(open(f'{OUT}{sex}-cloth.json')); T = C['torso']; sl = bell(C['arms']['sleeveL'], CELL['cap']); cuff = band(sl, ELB); own = bell(C['arms']['sleeveL'], CELL['arm']); gl = C['gloves']
    o = {'torso': {'top': T['top'], 'collar': T['collar'], 'skirt': skirt(T['skirt']), 'capL': shoulder(T['capL']), 'capR': shoulder(T['capR']), 'sleeveL': sl, 'sleeveR': BA.mirror(sl)}, 'arms': {'sleeveL': own, 'sleeveR': BA.mirror(own), 'bandL': cuff, 'bandR': BA.mirror(cuff)}, 'legs': C['legs'], 'feet': {**C['feet'], 'bootL': (b := shoe(C['feet']['bootL'])), 'bootR': BA.mirror(b)}, 'gloves': gl, 'head': hat()}
    json.dump(o, open(f'{OUT}{sex}-robe.json', 'w'), separators=(',', ':')); print(sex, {s: sum(len(m['i']) // 3 for m in q.values() if isinstance(m, dict)) for s, q in o.items()}, os.path.getsize(f'{OUT}{sex}-robe.json') // 1024, 'KB')
# ----- the picture -----
big = np.zeros((896, 1024, 4), np.uint8); BLUE, GOLD, WINE = np.array([50, 56, 122.]), np.array([206, 164, 82.]), np.array([112, 44, 66.])
def uv(c, z=2): return np.meshgrid((np.arange(c[2] * z) + .5) / (c[2] * z), (np.arange(c[3] * z) + .5) / (c[3] * z))
def silk(u, t, n, amp=.22, c=BLUE): f = np.cos(u * 2 * np.pi * n + 1.2 * (vn(u * 4, t * 3, 2.) - .5)); return np.array(c) * (.92 + amp * f + .16 * (vn(u * 90, t * 60, 5.) - .5) + .14 * (vn(u * 7, t * 5, 9.) - .5))[..., None]
def over(o, k, c): k = np.clip(k, 0, 1)[..., None]; return o * (1 - k) + np.asarray(c, float) * k
def gold(u, t, n): return np.array(GOLD) * (.86 + .20 * np.sin(u * 2 * np.pi * n) * np.sin(t * 2 * np.pi) + .2 * (vn(u * 200, t * 30, 3.) - .5))[..., None]
def star(u, t, cu, ct, r, asp, pts=5): x, y = (u - cu) * asp, t - ct; a, q = np.arctan2(x, -y), np.hypot(x, y) / r; e = .42 + .58 * np.abs(((a / (2 * np.pi) * pts) % 1) * 2 - 1) ** 1.6; return smooth(e + .06, e - .06, q)
def moon(u, t, cu, ct, r, asp): x, y = (u - cu) * asp, t - ct; return smooth(1.05, .95, np.hypot(x, y) / r) * smooth(.80, .90, np.hypot(x - r * .45, y + r * .12) / r)
def sprinkle(o, u, t, c, n, lo, hi, size, seed):
    rng = np.random.default_rng(seed); asp = c[2] / c[3]; pts = []
    for i in range(n * 30):
        p = (rng.uniform(.03, .97), rng.uniform(lo, hi))
        if len(pts) < n and all(np.hypot((p[0] - q[0]) * asp, p[1] - q[1]) > size * 3.4 for q in pts): pts.append(p)
    for i, (a, b) in enumerate(pts): s = size * rng.uniform(.65, 1.1); o = over(o, moon(u, t, a, b, s, asp) if i % 5 == 2 else star(u, t, a, b, s, asp), GOLD * 1.08)
    return o
def put(c, o): big[c[1]:c[1] + c[3], c[0]:c[0] + c[2]] = cv2.resize(np.dstack([np.clip(o[..., ::-1], 0, 255), np.full(o.shape[:2], 255.)]).astype(np.uint8), (c[2], c[3]), interpolation=cv2.INTER_AREA)
c = CELL['torso']; u, t = uv(c); a = np.abs(u - .5); o = silk(u, t, 9, .12); lap = .012 + .085 * smooth(.42, .02, t); o = over(o, smooth(lap + .004, lap - .004, a), WINE); o = over(o, smooth(.0075, .0055, np.abs(a - lap)) * (t < .80), GOLD); o = sprinkle(o, u, t, c, 12, .12, .66, .028, 3); o = o * (1 - .35 * line(t - .705, .02) - .35 * line(t - .86, .02))[..., None]; sash = smooth(.715, .725, t) * smooth(.855, .845, t); o = over(o, sash, WINE * 1.05); o = np.where((sash > .5)[..., None], o * (.9 + .25 * np.sin(t * 190 + 2.5 * np.sin(u * 40)))[..., None], o); o = over(o, line(t - .722, .006) + line(t - .848, .006), GOLD); knot = np.hypot((u - .5) * 576 / 400, t - .785); o = over(o, smooth(.050, .044, knot), GOLD); o = over(o, smooth(.030, .025, knot), (84, 150, 190)); put(c, o)
c = CELL['skirt']; u, t = uv(c); a = np.abs(u - .5); o = silk(u, t, FOLDS, .24); f = .5 + .5 * np.cos((u - .5) * 2 * np.pi * FOLDS); o *= (.80 + .28 * f)[..., None]; w = .020 + .018 * t; o = over(o, smooth(w + .003, w - .003, a), WINE * .95); o = over(o, smooth(.0060, .0042, np.abs(a - w)), GOLD); o = sprinkle(o, u, t, c, 26, .14, .78, .052, 8); hem = smooth(.865, .875, t); o = np.where(hem[..., None] > .5, gold(u, t * 9, 60) * (.86 + .2 * f)[..., None], o); o = over(o, line(t - .935, .020) * (np.sin(u * 2 * np.pi * 44) > 0), WINE); o = o * (1 - .4 * line(t, .03))[..., None]; put(c, o)
for c, m in ((CELL['cap'], 1), (CELL['arm'], 1)): u, t = uv(c); o = silk(u, t, 6, .16); o = o * (1 - .10 * line((t * 5) % 1 - .5, .2))[..., None]; o = np.where((t > .88)[..., None], gold(u, t * 8, 26), o); o = over(o, line(t - .87, .010), WINE); put(c, o)
u, t = uv(ELB); o = gold(u, t * 3, 14); o = over(o, smooth(.14, .16, t) * smooth(.86, .84, t), WINE); o = over(o, sum(star(u, t, x, .5, .20, 2.0) for x in (.1, .3, .5, .7, .9)), GOLD * 1.1); put(ELB, o)
c = CELL['collar']; u, t = uv(c); o = silk(u, t, 5, .06, WINE); o = over(o, line(t - .12, .08) + line(t - .93, .07), GOLD); put(c, o)
c = CELL['hand']; u, t = uv(c); put(c, silk(u, t, 5, .08, WINE)); c = CELL['cuff']; u, t = uv(c); put(c, gold(u, t * 2, 22))
c = CELL['leg']; u, t = uv(c); put(c, silk(u, t, 5, .18, BLUE * .82)); c = CELL['hips']; u, t = uv(c); put(c, silk(u, t, 9, .14, BLUE * .82)); c = CELL['cop']; u, t = uv(c); put(c, silk(u, t, 3, .1))
c = CELL['foot']; u, t = uv(c); o = silk(u, t, 3, .06, WINE); o = over(o, smooth(.80, .82, t), (58, 40, 34)); o = over(o, line(t - .78, .018) + smooth(.10, .08, t), GOLD); put(c, o)
c = HAT; u, t = uv(c); o = silk(u, t, 7, .14); o = o * (1 + .10 * np.sin((1 - t) * 19 * 1.0))[..., None]; b_ = smooth(.05, .06, t) * smooth(.205, .195, t); o = over(o, b_, WINE); o = over(o, line(t - .055, .010) + line(t - .20, .010), GOLD); bk = np.maximum(np.abs(u - .5) * 448 / 176 / .115, np.abs(t - .128) / .085); o = over(o, smooth(1.03, .97, bk) * smooth(.60, .66, bk), GOLD * 1.08); o = sprinkle(o, u, t, c, 13, .30, .72, .055, 21); put(c, o)
c = BRIM; u, t = uv(c); o = silk(u, t, 12, .10); o = o * (1 - .4 * line(t, .10))[..., None]; o = over(o, smooth(.90, .92, t), GOLD); put(c, o)
cv2.imwrite(OUT + 'robe.webp', big, [cv2.IMWRITE_WEBP_QUALITY, 90]); print(os.path.getsize(OUT + 'robe.webp') // 1024, 'KB')

#!/usr/bin/env python3
"""v.0560 (GM: "wire up the body top to bottom … mostly seamless"): the body under every 3D crawler, and the clothes that fit it, from MakeHuman's person (CC0; see mh_fit.py).
Skin is one mesh from the neck to the toes, with real hands; a shirt or trousers is that same mesh pushed outward and smoothed, so shoulders, sleeves and hips are one piece and
move with the body. The pictures on the clothes are still the GM's drawings (build_clothes3d.py). From the repo folder: python tools/build_mh_body3d.py MPFB2 NODE_FOLDER [male female]
Writes assets/bodies/SEX/body.json + .webp and assets/bodies/clothes/SEX-NAME.json."""
import sys, os, json, cv2, numpy as np
sys.path.insert(0, os.path.dirname(__file__)); from mh_fit import *
NODE = sys.argv[2]; C = json.load(open('assets/bodies/clothes/clothes.json')); NECK = .774; ARM = 'armor' in sys.argv
if ARM: import build_armor3d as BA; sys.argv.remove('armor'); C = BA.SHELLS  # v.0562: the same shells, for armor: python tools/build_mh_body3d.py MPFB2 NODE_FOLDER armor
def r3(a, n=4): return [round(float(x), n) for x in np.ravel(a)]
def polar(p, a, b):  # round a limb from a to b: angle (0 = front, + = the figure's left), like the drawings' tubes
    d = (b - a)[:2]; d = d / np.linalg.norm(d); X = np.array([-d[1], d[0]]); X = X if X[0] > 0 else -X; t = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), -.3, 1.3)[..., None]; q = p - (a + (b - a) * t); return np.arctan2(q[..., 0] * X[0] + q[..., 1] * X[1], q[..., 2])
def clip(V, I, f):  # keep where f > 0, cutting triangles cleanly along the line; V: every number a corner carries
    keep = f[I] > 0; n = keep.sum(1); out = [I[n == 3]]; new = []; made = {}; base = len(V)
    def cut(a, b):
        k = (min(a, b), max(a, b))
        if k not in made: t = f[k[0]] / (f[k[0]] - f[k[1]]); made[k] = base + len(new); new.append(V[k[0]] * (1 - t) + V[k[1]] * t)
        return made[k]
    ex = []
    for t, k in zip(I[(n > 0) & (n < 3)], keep[(n > 0) & (n < 3)]):
        r = int(np.argmax(k)) if k.sum() == 1 else int(np.argmin(k)); a, b, c = t[r], t[(r + 1) % 3], t[(r + 2) % 3]
        if k.sum() == 1: ex.append((a, cut(a, b), cut(a, c)))
        else: q, s = cut(a, b), cut(a, c); ex += [(q, b, c), (q, c, s)]
    return (np.vstack([V, np.array(new)]) if new else V), np.vstack([out[0], np.array(ex, int).reshape(-1, 3)])
for nm, c in C.items():  # round the back and sides a collar has no gaps: only the open front of the neck is see-through
    if c['slot'] != 'top' or ARM: continue
    f_ = f'assets/bodies/clothes/{nm}.webp'; q_ = cv2.imread(f_, cv2.IMREAD_UNCHANGED); u_ = np.abs((np.arange(512) + .5) / 512 - .5); side = (u_ > (.15 if nm == 'tshirt' else .11)); a_ = q_[:, :512, 3]; bad = side[None] & (a_ < 250) & (np.arange(q_.shape[0]) < 90)[:, None]
    if bad.any(): m_ = np.zeros(q_.shape[:2], np.uint8); m_[:, :512][bad] = 255; rgb = cv2.inpaint(q_[..., :3].copy(), cv2.dilate(m_, np.ones((5, 5), np.uint8)), 4, cv2.INPAINT_TELEA); q_ = np.dstack([rgb, np.where(m_ > 0, 255, q_[..., 3])]); cv2.imwrite(f_, q_, [cv2.IMWRITE_WEBP_QUALITY, 92])
for sex in sys.argv[3:] or ['male', 'female']:
    S = Fit(sys.argv[1], sex); v = S.fit(S.base); T = fan(S.body)[..., 0]; n = normals(v, T); ao = hollows(v, n, T); Q = S.appW(v); P = S.P; ax = S.ax; A = {k: q[1] for k, q in S.app.items()}
    hd = v[T][:, :, 1].mean(1); wt = P['torso'] + P['head']; isT = wt[T].mean(1) > .5; T = T[~(isT & (hd > NECK))]  # above that is the head's
    grp = np.stack([wt, P['armL'] + P['foreL'] + P['fore2L'], P['armR'] + P['foreR'] + P['fore2R'], P['handL'], P['handR'], P['legL'] + P['shinL'], P['legR'] + P['shinR'], P['footL'], P['footR']], 1); own = grp[T].mean(1).argmax(1); names = ['torso', 'armL', 'armR', 'handL', 'handR', 'legL', 'legR', 'footL', 'footR']
    along = lambda p, sd: (lambda a, e, w: np.where(((p - e) @ (e - a) / np.linalg.norm(e - a) + (p - e) @ (w - e) / np.linalg.norm(w - e)) < 0, np.clip((p - a) @ (e - a) / ((e - a) @ (e - a)), -1, 1) * np.linalg.norm(e - a), np.linalg.norm(e - a) + np.clip((p - e) @ (w - e) / ((w - e) @ (w - e)), 0, 1.4) * np.linalg.norm(w - e)) / (np.linalg.norm(e - a) + np.linalg.norm(w - e)))(*ax[sd])  # 0 at the shoulder, 1 at the wrist
    def armAng(p, sd): a, e, w = ax[sd]; lo = along(p, sd) > np.linalg.norm(e - a) / (np.linalg.norm(e - a) + np.linalg.norm(w - e)); return np.where(lo, polar(p, e, w), polar(p, a, e))
    legAx = {sd: (np.array([A['leg' + sd][0], .41, .012]), np.array([A['shin' + sd][0], .225, .004]), np.array([.0735 * (1 if sd == 'L' else -1), .06, -.012])) for sd in 'LR'}
    def legAng(p, sd): h, k, f = legAx[sd]; Y = p[..., 1]; c = np.where((Y > k[1])[..., None], k + (h - k) * ((Y - k[1]) / (h[1] - k[1]))[..., None], k + (f - k) * ((k[1] - Y) / (k[1] - f[1]))[..., None]); return np.arctan2(p[..., 0] - c[..., 0], p[..., 2] - c[..., 2])
    torsoAng = lambda p: np.arctan2(p[..., 0], p[..., 2] + np.interp(p[..., 1], [.3, .42, .60, .72, .775], [-.002, .010, 0, .012, .016]))
    # hands seen from the back and from the palm
    hands = {}
    for sd, sg in (('L', 1), ('R', -1)): w = ax[sd][2]; k2, k5 = (v[S.W[:, S.names.index(f'finger{i}-1.{sd}')] > .5].mean(0) for i in (2, 5)); d = (k2 + k5) / 2 - w; d /= np.linalg.norm(d); a = k2 - k5; a -= d * (a @ d); a /= np.linalg.norm(a); hands[sd] = (w, d, a, np.cross(d, a))
    CELL = dict(torso=(640, 64, 384, 256), armL=(0, 320, 256, 256), armR=(256, 320, 256, 256), handL=(0, 576, 256, 128), handR=(256, 576, 256, 128), fistR=(512, 576, 256, 128), legL=(512, 320, 192, 256), legR=(704, 320, 192, 256), footL=(0, 704, 256, 128), footR=(256, 704, 256, 128)); PAD = .10
    def place(nm, p, nor):  # picture place of a triangle's corners, 0-1 in its cell
        sd = nm[-1]
        if nm[:4] in ('hand', 'fist'):
            w, d, a, up = hands[sd]; pl = nor.mean(0) @ up; q = p - w; along_ = np.clip((q @ d + .022) / .135, .01, .99); acr = np.clip((q @ a + .042) / .084, .02, .98); return np.stack([acr * .5 + (.5 if pl > 0 else 0), along_], 1)
        if nm == 'torso': u, vv = torsoAng(p), (.80 - p[:, 1]) / .50
        elif nm[:3] == 'arm': u, vv = armAng(p, sd), (along(p, sd) + .12) / 1.2
        elif nm[:3] == 'leg': u, vv = legAng(p, sd), (.43 - p[:, 1]) / .39
        else: c = np.array([.0745 * (1 if sd == 'L' else -1), .03, 0]); u, vv = np.arctan2(p[:, 0] - c[0], p[:, 1] - c[1]), (p[:, 2] + .075) / .22
        u = u / np.pi * .5 + .5; u = np.where((u < .3) & (u.max() - u.min() > .5), u + 1, u); return np.stack([u * (1 - 2 * PAD) + PAD, np.clip(vv, .004, .996)], 1)
    ZOOM = 2; sheet = np.zeros((1024, 1024, 4), np.float32); body = {}
    nkd = lambda p: np.linalg.norm(p - np.array([0, .79, -.015]), axis=-1)  # how far from the middle of the neck
    def paint(p, N, ao, nm):
        c = np.ones(p.shape[:-1] + (3,)) * SKIN * mottle(p); y = p[..., 1]; x = np.abs(p[..., 0]); front = N[..., 2] > 0
        joints = sum(np.exp(-(np.linalg.norm(p - q, axis=-1) / r) ** 2) for sd in 'LR' for q, r in ((ax[sd][1], .035), (legAx[sd][1], .04), (hands[sd][0] + hands[sd][1] * .055, .03), (np.array([legAx[sd][2][0], .02, .08]), .03))); c *= 1 - .45 * np.clip(joints, 0, 1)[..., None] * np.array([.02, .15, .18])
        c = shade(c, N, np.where(y < .07, np.maximum(ao, .45), ao)); g = shade(np.ones_like(c) * 196 * (1 + .05 * (vn(p[..., 0] * 160, y * 40, p[..., 2] * 160) - .5))[..., None], N, ao * .5 + .5); scoop = np.where(front, .735 - .038 * np.clip(1 - (x / .05) ** 2, 0, 1), .755 - .012 * np.clip(1 - (x / .05) ** 2, 0, 1)); tank = smooth(0, .003, scoop - y) * smooth(0, .003, np.where(y < .665, 9, .083 - x - np.clip(y - .69, 0, 1) * .28)) * smooth(.40, .403, y); trunks = smooth(.268, .271, y) * smooth(.462, .459, y) * (x < .135); k = np.maximum(tank * (y > .40) * (nm == 'torso'), trunks * (nm == 'torso' or nm[:3] == 'leg'))[..., None]; armp = np.zeros_like(k); return c, g, k
    def bake(nm, tris, v_, n_, ao_, cloth=True):
        cx, cy, cw, ch = CELL[nm]; W, H = cw * ZOOM, ch * ZOOM; img = np.zeros((H, W, 8), np.float32); uvs = []
        for t in tris: uvs.append(place(nm, v_[t], n_[t]))
        order = np.argsort([np.linalg.norm(v_[t].mean(0)[[0, 2]]) for t in tris]) if nm == 'torso' else range(len(tris))
        for q in order:
            t = tris[q]; pts = np.hstack([v_[t], n_[t], ao_[t][:, None], np.ones((3, 1))])
            for sh in (0, -1, 1) if nm[:4] not in ('hand', 'fist') and (uvs[q][:, 0].max() > 1 - 2 * PAD or uvs[q][:, 0].min() < 2 * PAD) else (0,):
                Z = (uvs[q] + [sh * (1 - 2 * PAD), 0]) * [W, H]; x0, y0 = np.maximum(np.floor(Z.min(0) - 1).astype(int), 0); x1, y1 = np.minimum(np.ceil(Z.max(0) + 2).astype(int), (W, H))
                if x1 <= x0 or y1 <= y0: continue
                M = np.vstack([Z.T, np.ones(3)])
                if abs(np.linalg.det(M)) < 1e-7: continue
                xx, yy = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); B = np.linalg.inv(M) @ np.stack([xx.ravel(), yy.ravel(), np.ones(xx.size)]); ok = B.min(0) > -1e-4; s = img[y0:y1, x0:x1].reshape(-1, 8); s[ok] = (B.T @ pts)[ok]; img[y0:y1, x0:x1] = s.reshape(y1 - y0, x1 - x0, 8)
        hole = (img[..., 7] < .5).astype(np.uint8); _, lab = cv2.distanceTransformWithLabels(hole, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ys, xs = np.nonzero(hole == 0); pk = np.zeros((lab.max() + 1, 2), int); pk[lab[ys, xs]] = np.stack([ys, xs], 1); q = pk[lab]; img = img[q[..., 0], q[..., 1]]; N = img[..., 3:6]; N = N / (np.linalg.norm(N, axis=2, keepdims=True) + 1e-9); c, g, k = paint(img[..., :3], N, np.clip(img[..., 6], 0, 1), nm); c = c * (1 - k) + g * k if cloth else c
        sheet[cy:cy + ch, cx:cx + cw, :3] = cv2.resize(np.clip(c, 0, 255).astype(np.float32), (cw, ch), interpolation=cv2.INTER_AREA)[..., ::-1]; sheet[cy:cy + ch, cx:cx + cw, 3] = 255
    def out(nm, tris, v_, n_, Q_, val=None, cell=None, uv=None):  # corners with their picture place in the whole picture's pixels
        vs, w, idx, key = [], [], [], {}; cx, cy, cw, ch = cell or CELL[nm]
        for t in tris:
            z = place(nm, v_[t], n_[t]) if uv is None else uv(t)
            for k, i in enumerate(t):
                q = (int(i), round(float(z[k][0]), 3), round(float(z[k][1]), 3))
                if q not in key: key[q] = len(vs); vs.append(r3(v_[i]) + r3(n_[i], 2) + [round(cx + float(z[k][0]) * cw, 1), round(cy + float(z[k][1]) * ch, 1)]); w.append(Q_[i])
                idx.append(key[q])
        o = {'v': [a for q in vs for a in q], 'w': packW(w), 'i': idx}
        if val is not None: o['q'] = r3(val(v_[tris]), 3)
        if nm == 'torso': o['n'] = r3(nkd(v_[tris]).min(1), 3)
        return o
    TG = dict(torso=640, armL=300, armR=300, handL=520, handR=520, legL=260, legR=260, footL=260, footR=260)
    for j, nm in enumerate(names):
        t = T[own == j]; bake(nm, t, v, n, ao); s = slim(NODE, v, n, t, TG[nm]); val = {'t': lambda p: p[..., 1].max(1), 'l': lambda p: p[..., 1].min(1)}.get(nm[0]) if nm[:3] != 'arm' else (lambda p, sd=nm[-1]: along(p, sd).max(1)); body[nm] = out(nm, s, v, n, Q, val)
    # a fist for whatever the right hand holds. The app turns that hand so a stick stands upright: undo that turn here, so the fist joins the forearm when it does
    fv = S.fit(S.base, curl=(52, 78, 46), thumb=(22, 40, 34)); h = np.array(A['handR']); rx, rz = .93, -.27; Rx = np.array([[1, 0, 0], [0, np.cos(rx), -np.sin(rx)], [0, np.sin(rx), np.cos(rx)]]); Rz = np.array([[np.cos(rz), -np.sin(rz), 0], [np.sin(rz), np.cos(rz), 0], [0, 0, 1]]); Rh = Rx @ Rz; t = T[own == names.index('handR')]; w, d, a, up = hands['R']; edge = np.zeros(len(v), bool); edge[np.intersect1d(np.unique(t), np.unique(T[own == names.index('armR')]))] = True; k = smooth(.004, .030, (fv - w) @ d); k[edge] = 0
    ki = lambda f, i: fv[S.W[:, S.names.index(f'finger{f}-{i}.R')] > .5].mean(0); axis = Rh.T @ (ki(2, 2) - ki(5, 2)); axis /= np.linalg.norm(axis); axis = axis if axis[1] > 0 else -axis; c_ = np.cross(axis, [0, 1, 0]); s_, q_ = np.linalg.norm(c_), axis[1]; c_ /= s_; K = np.array([[0, -c_[2], c_[1]], [c_[2], 0, -c_[0]], [-c_[1], c_[0], 0]]); fix = np.eye(3) + s_ * K + (1 - q_) * K @ K; mid = np.mean([ki(f, i) for f in (2, 3, 4, 5) for i in (1, 2, 3)], 0) * .62 + (w + d * .040 - up * .014) * .38; W0 = w
    fr = fv.copy(); u_ = np.unique(t)
    for i in u_: H = (1 - k[i]) * np.eye(3) + k[i] * Rh; tt = k[i] * (h - Rh @ h); fr[i] = np.linalg.solve(H, fv[i] - tt)
    wr = h + Rh.T @ (W0 - h); fr[u_] = np.where(k[u_][:, None] > 0, fr[u_] + k[u_][:, None] * ((fr[u_] - wr) @ (fix.T - np.eye(3))), fr[u_]); fn = normals(fr, t); fn[edge] = n[edge]; fq = Q.copy(); fq[u_] = 0; fq[u_, BONES.index('foreR')] = 1 - k[u_]; fq[u_, BONES.index('handR')] = k[u_]; pn = normals(fv, t); pn[edge] = n[edge]; fao = hollows(fv, pn, t)
    keep = hands['R']; place_ = place
    def fplace(nm, p, nor): return place_(nm, p, nor)
    bake('fistR', t, fv, pn, fao, False); s = slim(NODE, fv, pn, t, 480); z = {i: q for i, q in enumerate(s)}; uvF = lambda tr: place('fistR', fv[tr], pn[tr]); body['fistR'] = out('fistR', s, fr, fn, fq, uv=uvF); g = h + Rh.T @ (mid - h); g = wr + fix @ (g - wr) if k.max() > 0 else g; body['grip'] = r3(g); print(sex, 'grip', body['grip'], 'grip axis off by', round(float(np.degrees(np.arccos(q_))), 1))
    ft = v[np.unique(T[own == names.index('footL')])]; body['foot'] = r3([.0745, ft[:, 2].min(), ft[:, 2].max()]); body['arm'] = 1
    if not ARM: os.makedirs(f'assets/bodies/{sex}', exist_ok=True); json.dump(body, open(f'assets/bodies/{sex}/body.json', 'w'), separators=(',', ':')); cv2.imwrite(f'assets/bodies/{sex}/body.webp', np.clip(sheet, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90]); print(sex, {k_: len(q['i']) // 3 for k_, q in body.items() if isinstance(q, dict)})
    # ----- clothes -----
    SH = {}
    nb = {}
    for a_, b_, c__ in T:
        for i, j_ in ((a_, b_), (b_, c__), (c__, a_)): nb.setdefault(i, set()).add(j_); nb.setdefault(j_, set()).add(i)
    def shell(tr, ease, passes, loose=None):
        ids = np.unique(tr); L = [np.array([q for q in nb[i]]) for i in ids]; p = v.copy(); p[ids] += n[ids] * ease; inn = np.zeros(len(v), bool); inn[ids] = True; L = [q[inn[q]] for q in L]
        for _ in range(passes):
            m = np.array([p[q].mean(0) for q in L]); p[ids] = p[ids] * .45 + m * .55; dep = ((p[ids] - v[ids]) * n[ids]).sum(1); p[ids] += n[ids] * np.maximum(ease * .85 - dep, 0)[:, None]
        if loose: p[ids] = loose(p[ids])
        for _ in range(2): m = np.array([p[q].mean(0) for q in L]); p[ids] = p[ids] * .6 + m * .4; dep = ((p[ids] - v[ids]) * n[ids]).sum(1); p[ids] += n[ids] * np.maximum(ease * .7 - dep, 0)[:, None]
        return p
    armW = {sd: P['arm' + sd] + P['fore' + sd] + P['fore2' + sd] + P['hand' + sd] for sd in 'LR'}; fL = along(v, 'L'), along(v, 'R')
    allT = fan(S.body)[..., 0]; bodyT = allT[(v[allT][:, :, 1].max(1) < .84)]
    for t in bodyT:
        for i, j_ in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])): nb.setdefault(i, set()).add(j_); nb.setdefault(j_, set()).add(i)
    n_full = normals(v, allT); n = n_full
    for nm, c in C.items():
        if c['slot'] == 'shoes': continue
        parts = {}
        def region(V, I, cell, uvf, tg, key):  # V: position 3, normal 3, bones
            p_, n_, q_ = V[:, :3], V[:, 3:6] / (np.linalg.norm(V[:, 3:6], axis=1, keepdims=True) + 1e-9), V[:, 6:6 + len(BONES)]; I = I[np.linalg.norm(np.cross(p_[I[:, 1]] - p_[I[:, 0]], p_[I[:, 2]] - p_[I[:, 0]]), axis=1) > 1e-9]; s = slim(NODE, p_, n_, I, tg, k=.2)
            a_ = uvf(p_)[0]; x_ = (a_[s].max(1) - a_[s].min(1)) > np.pi; X_ = np.hstack([p_, n_, q_])  # triangles across the back seam are cut along it, so the drawing's two edges meet cleanly
            if x_.any(): Va, Ia = clip(X_, s[x_], np.sin(a_)); a2 = uvf(Va[:, :3])[0]; Vb, Ib = clip(Va, s[x_], -np.sin(a2)); s = np.vstack([s[~x_], Ia, Ib]); p_, n_, q_ = Vb[:, :3], Vb[:, 3:6], Vb[:, 6:6 + len(BONES)]
            def uv(t): u, w_ = uvf(p_[t]); sd_ = np.sign(u[np.argmin(np.abs(np.abs(u) - np.pi / 2))]); u = np.where((np.abs(u) > 2.6) & (u * sd_ < 0), sd_ * np.pi, u); u = np.clip(u / np.pi * .5 + .5, .003, .997); return np.stack([u, np.clip(w_, .003, .997)], 1)
            parts[key] = out(None, s, p_, n_, q_, cell=cell, uv=uv)
        if c['slot'] == 'top':
            y0, y1 = c['y']; f = c['f']; tr = bodyT[(v[bodyT][:, :, 1].max(1) > y1 - .02) & ((armW['L'] + armW['R'])[bodyT].mean(1) > .4) | (v[bodyT][:, :, 1].max(1) > y1 - .02) & ((P['torso'] + P['head'] + P['legL'] + P['legR'])[bodyT].mean(1) > .5)]
            chest = {}
            def loose(p):  # hangs from the chest instead of hugging the waist
                th = torsoAng(p); y = p[:, 1]; r = np.hypot(p[:, 0], p[:, 2]); arm = np.interp(np.arange(len(p)), np.arange(len(p)), 0 * y); w_ = smooth(.665, .60, y) * (np.abs(p[:, 0]) < .125); ref = np.array([np.max(np.where((np.abs(((th - a + np.pi) % (2 * np.pi)) - np.pi) < .22) & (np.abs(y - .665) < .03) & (np.abs(p[:, 0]) < .115), r, 0)) for a in th[w_ > 0]]) if (w_ > 0).any() else []; o = p.copy(); i = np.flatnonzero(w_ > 0); k_ = np.maximum(1, ref * (.985 if nm != 'hoodie' else 1.0) / np.maximum(r[i], 1e-6)); k_ = 1 + (np.minimum(k_, 1.5) - 1) * w_[i] * .8; o[i, 0] *= k_; o[i, 2] *= k_; o[i, 1] = p[i, 1]; return o
            p = shell(tr, c['ease'] + .003, 10, loose)
            if c['hood']: k_ = np.clip(np.sin((p[:, 1] - .655) / .16 * np.pi), 0, 1) * ((p[:, 1] > .655) & (p[:, 1] < .815)) * np.clip(-n[:, 2] * 1.3, 0, 1) * np.clip(1 - np.abs(p[:, 0]) / .09, 0, 1); p[:, 2] -= k_ * .036
            nn = normals(p, tr); collar = y0 > .79
            def high(p):  # up on the shoulders the drawing is laid by how near the neck it is, so the neckline runs evenly round it
                d_ = nkd(p)
                if ARM: return np.minimum(p[:, 1], y0 - (d_ - .062))  # armor's pattern is measured along the surface, so rings and quilting keep their size over the shoulders
                top_ = .779 if collar else y0; e = np.interp(d_, [.060 if collar else .062, .108], [top_, .712]); k_ = smooth(.695, .735, p[:, 1]); y_ = p[:, 1] * (1 - k_) + e * k_; return np.where(collar & (p[:, 1] > .779) & (np.hypot(p[:, 0], p[:, 2] + .015) < .085), np.maximum(y_, p[:, 1]), y_)
            V = np.hstack([p, nn, Q, armW['L'][:, None], armW['R'][:, None]]); V, I = clip(V, tr, V[:, 1] - y1); V, I = clip(V, I, y0 + (0 if collar else .025) - V[:, 1]); V, I = clip(V, I, nkd(V[:, :3]) - (.052 if collar else .066)); V, I = clip(V, I, np.where((V[:, 1] > .779) & (V[:, 2] > .015) & (np.abs(V[:, 0]) < .062), (.070 if collar else .040) - np.hypot(V[:, 0] * .92, V[:, 2] + .018), .02)); aL, aR = 6 + len(BONES), 7 + len(BONES)
            V1, I1 = clip(V, I, .45 - np.maximum(V[:, aL], V[:, aR])); region(V1, I1, (0, 1600, 512, 256), lambda p: (torsoAng(p), (y0 - high(p)) / (y0 - y1)), c.get('tris', 680), 'top')
            for sd, x0, aa in (('L', 512, aL), ('R', 704, aR)): V2, I2 = clip(V, I, V[:, aa] - .45); V2, I2 = clip(V2, I2, f * .97 - along(V2[:, :3], sd)); region(V2, I2, (x0, 1600, 192, 256), lambda p, sd=sd: (armAng(p, sd), along(p, sd) / (f * .97)), 160 + 170 * f, 'sleeve' + sd)
        else:
            hem, (h0, h1) = c['hem'], c['hips']; SP = .335; g_ = P['torso'] + P['legL'] + P['legR'] + P['shinL'] + P['shinR'] + P['footL'] + P['footR']; tr = bodyT[(v[bodyT][:, :, 1].min(1) < h0 + .02) & (g_[bodyT].mean(1) > .5) & (v[bodyT][:, :, 1].max(1) > min(hem, .03) - .02)]
            foot = P['footL'] + P['footR']
            def loose(p):  # trouser legs hang from the thigh, and open out over the shoe
                o = p.copy()
                for sd, sg in (('L', 1), ('R', -1)): i = (p[:, 0] * sg > 0) & (p[:, 1] < .30); q = p[i]; h, k_, f_ = legAx[sd]; Y = q[:, 1]; cx = np.interp(Y, [.02, .06, .225, .41], [f_[0], f_[0], k_[0], h[0]]); cz = np.interp(Y, [.02, .06, .225, .41], [-.014, -.012, .002, .010]); a, b = q[:, 0] - cx, q[:, 2] - cz; r = np.hypot(a, b) + 1e-9; want = np.interp(Y, [.02, .09, .20, .28], [.047, .043, .044, .050]) + c['ease']; rr = np.where(Y < .10, want, np.maximum(r, want)); o[i, 0] = cx + a / r * rr; o[i, 2] = cz + b / r * rr * np.where(Y < .1, 1.06, 1)
                return o
            p = shell(tr, c['ease'] + .0015, 8, loose); nn = normals(p, tr); V = np.hstack([p, nn, Q]); V, I = clip(V, tr, h0 - V[:, 1]); V, I = clip(V, I, V[:, 1] - hem - (.048 * smooth(-.07, .035, V[:, 2]) if hem < .1 else 0)); V1, I1 = clip(V, I, V[:, 1] - SP); region(V1, I1, (512, 1856, 512, 192), lambda p: (torsoAng(p), (h0 - p[:, 1]) / (h0 - h1)), 330, 'hips'); V2, I2 = clip(V, I, SP - V[:, 1])
            for sd, x0 in (('L', 0), ('R', 256)): s_ = 1 if sd == 'L' else -1; region(V2, I2[(V2[I2][:, :, 0].mean(1) * s_) > 0], (x0, 1856, 256, 192), lambda p, sd=sd: (legAng(p, sd), (.4 - p[:, 1]) / (.4 - hem)), 300 if hem < .1 else 150, 'pant' + sd)
        if ARM: SH[nm] = parts; continue
        json.dump(parts, open(f'assets/bodies/clothes/{sex}-{nm}.json', 'w'), separators=(',', ':')); print('  ', nm, {k_: len(q['i']) // 3 for k_, q in parts.items()}, os.path.getsize(f'assets/bodies/clothes/{sex}-{nm}.json') // 1024, 'KB')
    if ARM: BA.finish(sex, SH, v, S, P, ax, legAx, along)

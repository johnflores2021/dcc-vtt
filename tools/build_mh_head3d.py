#!/usr/bin/env python3
"""v.0557-0560 (GM: weird alignment on the stitched faces; "is there a better source"; "wire up the body top to bottom"; "scrap the old hair models"): every 3D crawler's head, hair and beard,
from MakeHuman's real 3D person (CC0, public domain: github.com/makehumancommunity/mpfb2) on the one body of mh_fit.py, so the neck has no join.

The full-detail head is only used to paint from: its shape, hollows and light go into the picture, and the app gets a slim copy (~2,000 triangles). Every head's picture is laid out the same way
(eyes, mouth and chin always at the same height), and every head carries a grid of points over its scalp and jaw; a hairstyle or beard is made once, as distances from that grid, so it fits them all.
Needs a clone of mpfb2 and `npm i meshoptimizer`. From the repo folder: python tools/build_mh_head3d.py MPFB2 NODE_FOLDER [names]
Writes assets/bodies/heads/SEX-N.json/.webp (one pair a face), eye.webp, and assets/bodies/hair/STYLE.json/.webp."""
import sys, os, json, cv2, numpy as np
sys.path.insert(0, os.path.dirname(__file__)); from mh_fit import *
NODE = sys.argv[2]; OUT = 'assets/bodies/heads/'; HAIR = 'assets/bodies/hair/'; os.makedirs(OUT, exist_ok=True); os.makedirs(HAIR, exist_ok=True); m = 'macrodetails/'
def both(n, k): return {f"{n.split('/')[0]}/{s}-{n.split('/')[1]}": k for s in 'lr'}
# men's brows pulled back and foreheads a little forward (v.0558, GM: "a bit of a caveman forehead")
BROW = {'eyebrows/eyebrows-trans-backward': .7, 'eyebrows/eyebrows-trans-up': .35, 'forehead/forehead-trans-forward': .5, 'forehead/forehead-temple-incr': .3}; EYES = lambda k: both('eyes/eye-scale-incr', k)
def race(sex, **k): q = 1 - sum(k.values()); return {m + f'caucasian-{sex}-young': q, **{m + f"{r.replace('_', '-').replace('caucasian-old', 'caucasian')}-{sex}-{'old' if r == 'caucasian_old' else 'young'}": w for r, w in k.items()}}
WHO = {
  'male-0': dict(age=.45, mix={**race('male', caucasian_old=.35), **BROW, **EYES(.45), 'head/head-square': .3, 'nose/nose-scale-depth-decr': .3, 'chin/chin-width-incr': .3, 'mouth/mouth-scale-horiz-incr': .2, **both('cheek/cheek-volume-incr', .3)}),
  'male-1': dict(age=0, mix={**race('male'), **BROW, **EYES(.6), 'head/head-square': .55, 'chin/chin-width-incr': .8, 'chin/chin-prominent-incr': .5, 'chin/chin-cleft-incr': .6, 'nose/nose-scale-depth-decr': .5, 'nose/nose-point-up': .4, 'nose/nose-hump-decr': .5, **both('cheek/cheek-bones-incr', .5), 'mouth/mouth-scale-horiz-incr': .35}),
  'male-2': dict(age=.7, mix={**race('male', caucasian_old=.4, african=.2), **BROW, **EYES(.35), 'head/head-fat-incr': .55, 'head/head-square': .5, 'head/head-scale-horiz-incr': .35, 'nose/nose-scale-horiz-incr': .8, 'nose/nose-volume-incr': .4, 'chin/chin-width-incr': .7, 'mouth/mouth-scale-horiz-incr': .5}),
  'male-3': dict(age=.1, mix={**race('male'), **BROW, **EYES(.5), 'head/head-oval': .7, 'head/head-fat-decr': .5, 'chin/chin-width-decr': .4, 'nose/nose-scale-vert-incr': .25, 'nose/nose-scale-horiz-decr': .4, **both('cheek/cheek-bones-incr', .4)}),
  'male-4': dict(age=1.2, brow=(132, 122, 112), mix={**race('male', caucasian_old=.9), **BROW, **EYES(.3), 'nose/nose-scale-vert-incr': .3, 'head/head-fat-decr': .3}),
  'male-5': dict(age=0, mix={**race('male'), **BROW, **EYES(.55), 'nose/nose-point-up': .55, 'nose/nose-scale-depth-decr': .35, 'nose/nose-hump-decr': .4, 'nose/nose-scale-vert-decr': .3, 'chin/chin-width-incr': .55, 'chin/chin-prominent-incr': .35, 'chin/chin-bones-incr': .3, **both('cheek/cheek-bones-incr', .35), **both('cheek/cheek-volume-incr', .3), 'mouth/mouth-scale-horiz-incr': .3}),
  'female-0': dict(age=.3, mix={**race('female', caucasian_old=.25), **EYES(.45), 'head/head-square': .25, 'nose/nose-scale-depth-decr': .2, **both('cheek/cheek-bones-incr', .4)}),
  'female-1': dict(age=0, mix={**race('female'), **EYES(.75), 'head/head-oval': .3, 'nose/nose-point-up': .6, 'nose/nose-scale-depth-decr': .45, 'nose/nose-scale-horiz-decr': .3, 'mouth/mouth-upperlip-volume-incr': .4, 'mouth/mouth-lowerlip-volume-incr': .4, **both('cheek/cheek-volume-incr', .3)}),
  'female-2': dict(age=0, brow=(34, 26, 24), mix={**race('female', african=.85), **EYES(.55), **both('cheek/cheek-bones-incr', .4)}),
  'female-3': dict(age=0, brow=(34, 28, 28), mix={**race('female', asian=.85), **EYES(.5), 'chin/chin-triangle': .3}),
  'female-4': dict(age=1.1, brow=(132, 122, 112), mix={**race('female', caucasian_old=.9), **EYES(.35)})}
W, H, PAD, CY, A0, UC = 1280, 640, .07, .893, .52, .0092  # painted at twice the size it's kept at; UC = one "unit" of the fixed heights below
CANON = [.757, .793, .8378, .8968, 1.]  # collar, chin, mouth, eyes, crown: where every head's go in the picture
COLS, ROWS = 40, 34; GU, GV = np.linspace(PAD, 1 - PAD, COLS + 1), np.linspace(.004, .996, ROWS + 1)
def uvOf(p, lm):  # round the head and up it: the face gets the most of the picture
    th = np.arctan2(p[..., 0], p[..., 2]) / np.pi; t = np.linspace(-1, 1, 4001); u = np.interp(th, A0 * t + (1 - A0) * t ** 3, t) * .5 + .5; y = np.interp(p[..., 1], lm, CANON)
    ph = np.degrees(np.arctan2(y - CY, np.hypot(p[..., 0], p[..., 2]))) - 600 * np.clip(.795 - y, 0, 1); return u, 1 - np.interp(ph, [-95, -60, 15, 50, 90], [0, .13, .70, .88, 1])
FIT = {}
def head(who, o):
    sex = who.split('-')[0]; S = FIT.get(sex) or FIT.setdefault(sex, Fit(sys.argv[1], sex)); fem = sex == 'female'; v = S.head(o['mix']); full = fan(S.body); n = normals(v, full[..., 0]); ao = hollows(v, n, np.vstack([full[..., 0], fan(S.balls)[..., 0]])); Q = S.appW(v); P_ = S.P; eye = S.J(v, 'l-eye'); E = fan(S.balls); Ei = E[..., 0]
    def mask(k): I = cv2.imread(S.R + f'textures/mpfb_{k}.jpg', 0).astype(np.float32) / 255; h = I.shape[0]; return I[np.clip(((1 - S.VT[:, 1]) * h).astype(int), 0, h - 1), np.clip((S.VT[:, 0] * h).astype(int), 0, h - 1)]
    MK = np.stack([mask(k) for k in ('lips', 'eyelids', 'ears', 'inside-mouth')], 1); T = full[((P_['torso'] + P_['head'])[full[..., 0]].mean(1) > .5) & (v[full[..., 0]][:, :, 1].mean(1) > .774 if sex == 'x' else S.canon[full[..., 0]][:, :, 1].mean(1) > .774)]; Ti = T[..., 0]
    lp = np.unique(Ti[(MK[T[..., 1], 0].min(1) > .5)]); lp = lp[(np.abs(v[lp, 0]) < .006) & (v[lp, 2] > v[lp, 2].max() - .012)]; ly = (v[lp, 1].min() + v[lp, 1].max()) / 2; lm = [.757, .793, ly, eye[1], 1.]; er = np.linalg.norm(v[np.unique(Ei)][v[np.unique(Ei)][:, 0] > 0] - eye, axis=1).max()
    fn = np.cross(v[Ti[:, 1]] - v[Ti[:, 0]], v[Ti[:, 2]] - v[Ti[:, 0]]); mid_ = v[Ti].mean(1); vis = (ao[Ti].mean(1) > .16) & (MK[T[..., 1], 3].min(1) < .5) | (mid_[:, 1] < .80); T, Ti, fn, mid_ = T[vis], Ti[vis], fn[vis], mid_[vis]; ear = MK[T[..., 1], 2].mean(1) > .4
    def raster(sel, img):  # corners -> picture: position, normal, hollows, masks
        axv = mid_ * [1, 0, 1] + (mid_ - [0, CY, 0]) * [0, 1, 0]; face = (fn * axv).sum(1) > 0; order = np.lexsort((np.linalg.norm(axv, axis=1), face)); order = order[sel[order]]  # inner skin first, what shows last
        for t in T[order]:
            a = t[:, 0]; u, vv = uvOf(v[a], lm); u = np.where((u < .3) & (u.max() - u.min() > .5), u + 1, u); pts = np.hstack([v[a], n[a], ao[a][:, None], MK[t[:, 1], :3], np.ones((3, 1))])
            for sh in (0, -1) if u.max() > 1 - PAD else (0, 1) if u.min() < PAD else (0,):
                Z = np.stack([((u + sh) * (1 - 2 * PAD) + PAD) * W, vv * H], 1); x0, y0 = np.maximum(np.floor(Z.min(0) - 1).astype(int), 0); x1, y1 = np.minimum(np.ceil(Z.max(0) + 2).astype(int), (W, H))
                if x1 <= x0 or y1 <= y0: continue
                M = np.vstack([Z.T, np.ones(3)])
                if abs(np.linalg.det(M)) < 1e-7: continue
                xx, yy = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); B = np.linalg.inv(M) @ np.stack([xx.ravel(), yy.ravel(), np.ones(xx.size)]); ok = B.min(0) > -1e-4; s = img[y0:y1, x0:x1].reshape(-1, 11); s[ok] = (B.T @ pts)[ok]; img[y0:y1, x0:x1] = s.reshape(y1 - y0, x1 - x0, 11)
    def close(img): hole = (img[..., 10] < .5).astype(np.uint8); _, lab = cv2.distanceTransformWithLabels(hole, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ys, xs = np.nonzero(hole == 0); pk = np.zeros((lab.max() + 1, 2), int); pk[lab[ys, xs]] = np.stack([ys, xs], 1); q = pk[lab]; return img[q[..., 0], q[..., 1]], hole
    base = np.zeros((H, W, 11), np.float32); raster(~ear, base); bald, hole = close(base); sm = cv2.GaussianBlur(bald, (0, 0), 16); k = cv2.GaussianBlur(cv2.dilate(hole, np.ones((9, 9))).astype(np.float32), (0, 0), 5)[..., None]; k = k * (bald[..., 1:2] > .84) * (bald[..., 2:3] < .03); bald = bald * (1 - k) + sm * k  # the head as if it had no ears: what hair and beards grow on
    pic = base.copy(); raster(ear & (np.abs(fn[:, 0]) > .15 * np.linalg.norm(fn, axis=1)) & (fn[:, 0] * mid_[:, 0] > 0), pic); pic, _ = close(pic); p, N, AO = pic[..., :3], pic[..., 3:6], np.clip(pic[..., 6], 0, 1); N = N / (np.linalg.norm(N, axis=2, keepdims=True) + 1e-9); LIP, LID, EAR = pic[..., 7], pic[..., 8], pic[..., 9]
    un = eye[0] / 3.1; kd = 6.35 / ((eye[1] - ly) / un)  # units: 3.1 from the middle to an eye; heights below the eyes stretched so the mouth is at -6.35
    y = (p[..., 1] - eye[1]) / un; y = np.where(y < 0, y * kd, y); x, z, sx = np.abs(p[..., 0]) / un, (p[..., 2] - eye[2]) / un, p[..., 0] / un; ym = y + 6.35; C = np.ones((H, W, 3)) * SKIN * mottle(p)
    red = .8 * np.exp(-((x - 4.1) / 1.9) ** 2 - ((y + 2.9) / 1.6) ** 2) * (z > -2) + .8 * np.exp(-(x / 1.3) ** 2 - ((y + 3.3) / 1.1) ** 2) * (z > 1.5) + .7 * EAR + .25 * np.exp(-(x / 1.8) ** 2 - ((ym + 2.4) / 1) ** 2) * (z > 0) + .5 * LID + .3 * np.exp(-((x - 3.1) / 2.0) ** 2 - ((y + .5) / 1.1) ** 2) * (z > -1); C *= 1 - red[..., None] * np.array([.02, .17, .20]) * (.8 if fem else 1)
    age = o['age']; C *= (1 - (.10 if fem else .15) * (1 + .5 * age) * np.exp(-((x - 3.1) / 1.8) ** 2 - ((y + .85) / .6) ** 2) * (z > -1))[..., None]; L = np.clip(LIP * 1.1, 0, 1)[..., None]; lk = .90 if fem and age < .8 else .72; C = C * (1 - L * lk) + (np.array([192, 92, 88]) if fem else np.array([186, 108, 94])) * L * lk
    if age > .25:
        for i in range(3):
            yy = 4.0 + i * 1.05 + .12 * np.sin(sx * 1.3 + i) + .05 * np.sin(sx * 3.1 + i * 2); C *= (1 - smooth(.15, 0, np.abs(y - yy)) * smooth(4.4, 2.6, x) * .24 * min(age, 1) * (z > -1))[..., None]; dx = x - 4.95; yy = -.05 + (i - 1) * .3 + (i - 1) * .32 * dx; C *= (1 - smooth(.12, 0, np.abs(y - yy)) * smooth(0, .25, dx) * smooth(1.6, .7, dx) * .30 * min(age, 1) * (z > -4))[..., None]
        t = np.clip((-3.6 - y) / 2.6, 0, 1); C *= (1 - smooth(.28, 0, np.abs(x - (1.55 + 1.35 * t))) * smooth(-3.2, -3.9, y) * smooth(-6.9, -5.6, y) * .30 * min(age, 1) * (z > -1))[..., None]
    bx = (x - .95) / 4.0; bc = (1.62 + 1.55 * bx - 1.55 * bx * bx) if not fem else (1.70 + 1.75 * bx - 1.75 * bx * bx); bt = (.27 if fem else .40) * (1 - .74 * bx * bx) * np.where(bx < .12, .7 + 2.5 * bx, 1); wob = (vn(x * 7 - y * 4.5, y * 1.5 + x * 1.2, 2.) - .5) * (.2 if fem else .30); bw = (smooth(.12, -.12, np.abs(y - bc) - bt + wob) * smooth(-.09, .05, bx) * smooth(1.04, .9, bx) * (z > -2.5))[..., None]; C = C * (1 - bw * .92) + np.array(o.get('brow', (58, 40, 30))) * (.8 + .4 * vn(x * 9 - y * 6, y * 2 + x * 1.4, 7.))[..., None] * bw * .92
    C = shade(C, N, AO); dE = np.sqrt((np.abs(p[..., 0]) - eye[0]) ** 2 + (p[..., 1] - eye[1]) ** 2 + (p[..., 2] - eye[2]) ** 2); C = C * (1 - np.where(p[..., 1] > eye[1] - .002, .93, .28) * smooth(er * (1.22 if fem else 1.15), er * 1.03, dE))[..., None]
    cv2.imwrite(OUT + who + '.webp', cv2.resize(np.clip(C[..., ::-1], 0, 255).astype(np.uint8), (W // 2, H // 2), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 92])
    dl = np.sqrt((np.abs(v[:, 0]) - eye[0]) ** 2 + (v[:, 1] - eye[1]) ** 2 + (v[:, 2] - eye[2]) ** 2); I = slim(NODE, v, n, Ti, 2050, lock=dl < er * 1.09)
    def corners(I, uv=None, cell=(0, 0, 640, 320)):
        vs, w, key, idx = [], [], {}, []
        for t in I:
            if uv is None:
                u, w_ = uvOf(v[t], lm); u = np.where((u < .3) & (u.max() - u.min() > .5), u + 1, u); pole = np.hypot(v[t][:, 0], v[t][:, 2]) < .004; u = np.where(pole, u[~pole].mean(), u) if pole.any() else u; u = u * (1 - 2 * PAD) + PAD
            else: u, w_ = uv(v[t])
            for j, i in enumerate(t):
                q = (int(i), round(float(u[j]), 3))
                if q not in key: key[q] = len(vs); vs.append([*(round(float(a), 4) for a in v[i]), *(round(float(a), 2) for a in n[i]), round(cell[0] + float(u[j]) * cell[2], 1), round(cell[1] + float(w_[j]) * cell[3], 1)]); w.append(Q[i])
                idx.append(key[q])
        return {'v': [a for q in vs for a in q], 'w': packW(w), 'i': idx}
    c = lambda q: np.stack([np.sign(q[:, 0]) * eye[0], np.full(len(q), eye[1]), np.full(len(q), eye[2])], 1); n[np.unique(Ei)] = normals(v, Ei)[np.unique(Ei)]; ie = Ei[((v[Ei].reshape(-1, 3) - c(v[Ei].reshape(-1, 3)))[:, 2].reshape(-1, 3) / er).min(1) > .28]
    grid = bald[np.clip((GV * H).astype(int), 0, H - 1)][:, np.clip((GU * W).astype(int), 0, W - 1), :3].copy(); grid[:, 0] = grid[:, -1] = (grid[:, 0] + grid[:, -1]) / 2; o_ = {'head': corners(I), 'eyes': corners(ie, lambda q: ((lambda d: (.5 + d[:, 0] * .5, .5 - d[:, 1] * .5))((q - c(q)) / er)), (640, 0, 64, 64)), 'grid': [round(float(a), 4) for a in grid.ravel()]}
    json.dump(o_, open(OUT + who + '.json', 'w'), separators=(',', ':')); print(who, 'triangles', len(I), '+ eyes', len(ie), 'mouth', round(float(ly), 4), 'eyes', round(float(eye[1]), 4), os.path.getsize(OUT + who + '.json') // 1024, 'KB', flush=True); return bald, grid, eye, ly, EAR, lm
only = sys.argv[3:]; maps = None
for who, o in WHO.items():
    if not only or who in only or (who == 'male-5' and 'hair' in only): r = head(who, o); maps = r if who == 'male-5' else maps
# ----- the eye -----
S_ = 256; yy, xx = np.mgrid[0:S_, 0:S_]; dx, dy = (xx + .5) / S_ * 2 - 1, 1 - (yy + .5) / S_ * 2; r = np.hypot(dx, dy); a = np.arctan2(dy, dx); w = smooth(.52, .48, r)[..., None]; fi = .8 + .4 * vn(a * 7 + 20, r * 6, 3.); ir = np.stack([112 * fi, 78 * fi, 48 * fi], -1) * (1.1 - .6 * dy)[..., None] * (1 - .62 * smooth(.35, .5, r))[..., None]; im = np.array([226, 217, 208]) * (1 - w) + ir * w; k = smooth(.21, .18, r)[..., None]; im = im * (1 - k) + 14 * k; im = im * (.42 + .58 * smooth(.55, .05, dy))[..., None]; k = smooth(.12, .085, np.hypot(dx + .15, dy - .20))[..., None]; im = im * (1 - k) + 252 * k
cv2.imwrite(OUT + 'eye.webp', cv2.resize(np.clip(im[..., ::-1], 0, 255).astype(np.uint8), (64, 64), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 95])
if maps is None: sys.exit()
# ----- hair and beards, once, measured from the grid -----
bald, grid, eye, ly, EAR, lm = maps; bp, bn = bald[..., :3], bald[..., 3:6] / (np.linalg.norm(bald[..., 3:6], axis=2, keepdims=True) + 1e-9); un = eye[0] / 3.1; kd = 6.35 / ((eye[1] - ly) / un); y = (bp[..., 1] - eye[1]) / un; y = np.where(y < 0, y * kd, y); x, z, sx = np.abs(bp[..., 0]) / un, (bp[..., 2] - eye[2]) / un, bp[..., 0] / un; ym = y + 6.35
em = EAR > .3; ez = np.median(z[em]); up = np.clip(.5 + .5 * (bn[..., 1] * .7 + bn[..., 2] * .45), 0, 1); az = np.arctan2(bp[..., 0], bp[..., 2]); bao = np.clip(bald[..., 6], 0, 1); lip = np.sqrt((x / 2.75) ** 2 + (ym / np.where(ym > 0, .92, 1.12)) ** 2) - 1; ch0 = (.793 - eye[1]) / un * kd
def beardIn(k):
    cl = np.where(z > -1.2, -3.1 - 1.8 * smooth(-1.2, 1.0, z), -.2 - 2.9 * smooth(ez + 2.4, -1.4, z)); edge = ez + 1.35 + .55 * np.clip(-6.5 - y, 0, 9); jaw = np.minimum(np.minimum(np.minimum(cl - y, (z - edge) * 1.1), (y - (ch0 - 1.1)) * 1.1), lip * .95); jaw = np.where((ym > .6) & (x < 2.7) & (z > 0), -1, jaw)
    mu = np.minimum(np.minimum(ym - .58, -3.85 - .05 * x * x - y), (3.1 - x) * 1.2); mu = np.maximum(mu, np.minimum(np.minimum(x - 2.15, 3.45 - x), np.minimum(ym + 1.1, 1.5 - ym))); mu = np.where(z > -.8, mu, -1); sp = np.where(z > 0, np.minimum(.62 - x * .9, np.minimum(-1.0 - ym, ym + 2.8)), -1); gt = np.where(z > -2.5, np.minimum(np.minimum(3.2 - x, .5 - ym), np.minimum(lip, y - (ch0 - .8))), -1)
    if k == 'chops': return np.where(z > -.5, np.minimum(jaw, (x - 2.9 - .25 * np.clip(-6 - y, 0, 9))), jaw)
    return {'moustache': mu, 'goatee': np.maximum(np.maximum(gt, mu), sp)}.get(k, np.maximum(np.maximum(jaw, mu), sp))
def hairIn(k):
    top = 6.0 if k == 'ponytail' else 5.0; t = top - .20 * np.clip(x - 2.6, 0, 9) ** 1.3; side = 2.2 + (3.2 + top - 5.0) * smooth(ez + 3.4, -2.4, z); hl = np.where(z > -2.4, t, side); burn = (z < ez + 3.3) & (z > ez + 1.0); hl = np.where(burn & (k != 'ponytail'), np.minimum(hl, -1.2 + 4.2 * smooth(ez + 2.6, ez + 3.3, z)), hl); hl = np.where(z <= ez + 1.0, 1.9 - (6.5 if k == 'ponytail' else 9.0) * smooth(ez + .7, ez - 1.6, z), hl); return y - hl
def picture(lum, al, size, path): cv2.imwrite(path, cv2.merge([cv2.resize(np.clip(lum, 0, 245).astype(np.uint8), size, interpolation=cv2.INTER_AREA)] * 3 + [cv2.resize((al * 255).clip(0, 255).astype(np.uint8), size, interpolation=cv2.INTER_AREA)]), [cv2.IMWRITE_WEBP_QUALITY, 88])
def node(i, j): return j * (COLS + 1) + i
def coverOf(deep): return ''.join('1' if deep[int(GV[j] * H):int(GV[j + 1] * H) + 1, int(GU[i] * W):int(GU[i + 1] * W) + 1].all() else '0' for j in range(ROWS) for i in range(COLS))
def save(k, vs, idx, cover, **q): json.dump({'v': [a for r in vs for a in r], 'i': idx, 'cover': cover, **q}, open(HAIR + k + '.json', 'w'), separators=(',', ':')); print('  ', k, len(idx) // 3, 'triangles', os.path.getsize(HAIR + k + '.json') // 1024, 'KB', flush=True)
for k in ('beard', 'stubble', 'goatee', 'moustache', 'longbeard', 'chops', 'short', 'buzz', 'ponytail'):
    hair = k in ('short', 'buzz', 'ponytail'); inn = hairIn(k) if hair else beardIn(k); cell = (0, 1024, 640, 320) if hair else (0, 1344, 640, 256)
    if k == 'short': cx, cz2 = sx - 1.6, z + 9.5; A = np.arctan2(cx, cz2); Rr = np.hypot(cx, cz2) + (9 - y) * .8; ac, al = A * 9 + .8 * np.sin(Rr * .42 + A * 2), Rr * .28
    elif k == 'ponytail': q = np.stack([bp[..., 0], bp[..., 1] - .925, bp[..., 2] + .10], -1); ac, al = np.arctan2(q[..., 0], q[..., 1] + .02) * 9 + .5 * np.sin(az * 5), np.linalg.norm(q, axis=2) / un * .22
    else: ac, al = az * 9 + .45 * (.35 * np.sin(y * .9 + az * 3) + .22 * np.sin(y * 2.1 + az * 7)), y * .36 + x * .12
    f1, f2, f3 = vn(ac * 1.7 + 40, al, 4.), vn(ac * 4.4, al * 1.4, 8.), vn(ac * 9.5, al * 1.9, 12.); st = .42 * f1 + .34 * f2 + .24 * f3; lum = (60 + 150 * smooth(.22, .80, st)) * (1 + .25 * (f3 - .5)) * (.60 + .58 * up) * (.66 + .34 * smooth(-.2, 1.5, inn)) * (.7 + .3 * bao)
    if k in ('stubble', 'buzz'):
        gr = vn(*(bp[..., i] / un * 7 for i in range(3))) * .6 + vn(*(bp[..., i] / un * 13 for i in range(3))) * .5; al8 = smooth(-.7, 1.1, inn + (f2 - .5) * .5) * (.9 if hair else .62) * (.62 + .6 * gr) * (1 - np.clip(EAR * 1.5, 0, 1)); picture(100 * (.6 + .58 * up) * (.8 + .4 * gr), al8, (640, 320), HAIR + k + '.webp'); json.dump({'paint': 1}, open(HAIR + k + '.json', 'w')); continue  # drawn onto the skin itself
    if k == 'short': al8 = smooth(-.15, .30, inn + (f2 - .5) * 2.4 + (f3 - .5) * 1.4 + (f1 - .5) * 1.6); th = smooth(-.9, 2.2, inn) * (.75 + 1.15 * smooth(3.6, 8.5, y) + .55 * smooth(-2, 1.5, z) * smooth(4.5, 7, y) + 1.5 * (f1 - .5) + .5 * (f2 - .5))
    elif k == 'ponytail': al8 = smooth(-.12, .25, inn + (f2 - .5) * .7 + (f3 - .5) * .5); th = smooth(-.3, 1.4, inn) * (.62 + .5 * (f1 - .5) + .5 * smooth(5, 9, y))
    else: al8 = smooth(-.12, .34, inn + (f2 - .5) * .9 + (f3 - .5) * .6); th = smooth(-.3, 1.2, inn) * ({'moustache': .42, 'chops': .85}.get(k, .58) + .42 * smooth(ch0 + 2.4, ch0 + .3, y) * smooth(-3, 0, z)) * (.8 + .4 * f1); lum = lum * (.72 + .28 * smooth(ch0 - 1, ch0 + 2.5, y)) if k != 'longbeard' else lum
    if hair and k != 'buzz': lum = lum + 26 * np.exp(-((bn[..., 1] - .62) / .2) ** 2)
    picture(lum, al8, cell[2:], HAIR + k + '.webp'); d = cv2.GaussianBlur((th * un).astype(np.float32), (0, 0), 6)[..., None] * bn + bn * .0008
    if k == 'longbeard': dr = smooth(ch0 + 2.6, ch0 + .2, y) * smooth(-3.2, .5, z) * smooth(4.6, 2.0, x); d = d + np.stack([-bp[..., 0] * .35 * dr, -.085 * dr * (.85 + .3 * f1), .012 * dr], -1)
    lines = cv2.dilate((al8 > .06).astype(np.uint8), np.ones((3, 3))); vs, idx, at = [], [], {}
    def pt(i, j):
        if (i, j) not in at: a, b = min(W - 1, int(GU[i] * W)), min(H - 1, int(GV[j] * H)); q = d[b, a] if 0 < i < COLS else (d[b, int(PAD * W)] + d[b, int((1 - PAD) * W)]) / 2; at[i, j] = len(vs); vs.append([node(i, j), *(round(float(c), 4) for c in q), round(cell[0] + GU[i] * cell[2], 1), round(cell[1] + GV[j] * cell[3], 1)])
        return at[i, j]
    for j in range(ROWS):
        for i in range(COLS):
            if lines[int(GV[j] * H):int(GV[j + 1] * H) + 1, int(GU[i] * W):int(GU[i + 1] * W) + 1].any(): a, b, c_, e = pt(i, j), pt(i + 1, j), pt(i, j + 1), pt(i + 1, j + 1); idx += [a, c_, b, b, c_, e]
    if k == 'ponytail':  # the tail: a tube from the back of the head
        M = [(.925, -.088, .012), (.932, -.112, .022), (.915, -.132, .024), (.88, -.142, .025), (.84, -.143, .024), (.80, -.139, .021), (.765, -.133, .014), (.74, -.129, .003)]; n0 = node(0, int(np.argmin(np.abs(grid[:, 0, 1] - .92)))); g0 = grid.reshape(-1, 3)[n0]; b0 = len(vs); SEG = 9
        for q, (yy_, zz_, rr) in enumerate(M):
            t_ = np.array(M[min(q + 1, len(M) - 1)][:2]) - np.array(M[max(q - 1, 0)][:2]); t_ = t_ / np.linalg.norm(t_)
            for s in range(SEG + 1): th_ = s / SEG * 2 * np.pi; c1, s1 = np.cos(th_) * rr, np.sin(th_) * rr; p_ = np.array([s1, yy_ - t_[1] * c1, zz_ + t_[0] * c1]); vs.append([n0, *(round(float(a), 4) for a in p_ - g0), round(640 + 2 + s / SEG * 124, 1), round(1024 + 2 + q / (len(M) - 1) * 316, 1)])
        for q in range(len(M) - 1):
            for s in range(SEG): a = b0 + q * (SEG + 1) + s; c_ = a + SEG + 1; idx += [a, c_, a + 1, a + 1, c_, c_ + 1]
        yy, xx = np.mgrid[0:640, 0:256]; ac, al = xx / 256 * 14, yy / 640 * 3; s1 = .45 * vn(ac, al, 3.) + .35 * vn(ac * 2.4, al * 1.3, 6.) + .2 * vn(ac * 5, al * 1.6, 9.); picture((60 + 150 * smooth(.22, .8, s1)) * (1 - .35 * smooth(.12, 0, yy / 640)), smooth(1.0, .82, yy / 640 + .25 * (vn(ac * 2, 1., 1.) - .5)), (128, 320), HAIR + 'tail.webp')
    save(k, vs, idx, coverOf(inn > (1.5 if hair else .8)))
# long hair: parted in the middle, down over the ears to the shoulders and back
TH = np.arctan2(bp[..., 0], bp[..., 2]); NA, NS = 30, 15; G = grid.reshape(-1, 3); vs, idx = [], []
def skull(th, yy):  # how far out the skull is that way at that height
    k_ = np.abs(((TH - th + np.pi) % (2 * np.pi)) - np.pi) < .09; q = bp[k_]; q = q[np.argsort(q[:, 1])]; return float(np.interp(yy, q[:, 1], np.hypot(q[:, 0], q[:, 2])))
for i in range(NA + 1):
    a = i / NA
    for j in range(NS + 1):
        s = j / NS; bot = .775 - .075 * np.clip(np.sin(np.pi * a) * 1.5 - .4, 0, 1); yy_ = 1.0 - .055 * (s / .22) ** 2 if s < .22 else np.interp(s, [.22, .45, 1], [.945, .895, bot]); op = np.interp(yy_, [.77, .84, .895, .935, .955, .985, 1.0], [.78, .90, .98, .74, .42, .06, .02]); th = op + a * (2 * np.pi - 2 * op); wv = .004 * np.sin(a * 40 + s * 5) * smooth(.3, .8, s)
        if s < .22: rr = skull(th, min(.996, max(yy_, .945))) * np.interp(s, [0, .05, .12, .22], [.10, .48, .82, 1.0]); yy_ = np.interp(s, [0, .05, .12, .22], [1.0075, 1.006, .990, .950]); rr = max(rr, 0) + .009
        else: rr = max(skull(th, max(yy_, .875)), .062) + .013 + wv - .004 * smooth(.85, .78, yy_)
        p_ = np.array([np.sin(th) * rr, yy_, np.cos(th) * rr]); 
        if yy_ < .80 and p_[2] < 0: p_[2] -= .008 * smooth(.80, .76, yy_)
        nd = int(np.argmin(((G - [np.sin(th) * rr * .93, max(yy_, .865), np.cos(th) * rr * .93]) ** 2).sum(1))); vs.append([nd, *(round(float(c), 4) for c in p_ - G[nd]), round(2 + a * 636, 1), round(1024 + 2 + s * 316, 1)])
for i in range(NA):
    for j in range(NS): a = i * (NS + 1) + j; c_ = a + NS + 1; idx += [a, a + 1, c_, c_, a + 1, c_ + 1]
yy, xx = np.mgrid[0:640, 0:1280]; a, s = xx / 1280, yy / 640; ac, al = a * 46 + .8 * np.sin(s * 5 + a * 9), s * 2.6; f1, f2, f3 = vn(ac * .8, al, 4.), vn(ac * 2.1, al * 1.4, 8.), vn(ac * 4.8, al * 1.9, 12.); st = .42 * f1 + .34 * f2 + .24 * f3; lum = (58 + 155 * smooth(.22, .8, st)) * (1 + .22 * (f3 - .5)) * (.72 + .38 * np.exp(-((s - .20) / .13) ** 2)) * (.80 + .2 * smooth(0, .05, s)); al8 = smooth(1.0, .93, s + .16 * (f2 - .5) + .10 * (f3 - .5)) * smooth(0, .012, np.minimum(a, 1 - a) + .02 * (f2 - .35)); picture(lum, al8, (640, 320), HAIR + 'long.webp')
inn = hairIn('short'); save('long', vs, idx, coverOf((inn > 1.6) & (y > -1)), ears=0)

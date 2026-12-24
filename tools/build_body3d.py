#!/usr/bin/env python3
"""v.0552: a 3D body from the GM's three-view sheet (front, right-facing side, back on magenta; arms held out from the body).

The outline in the front view gives how wide every part is at each height, the side view how deep, so the 3D body follows the
drawing. The same drawing is then wrapped round it: every point of the skin is looked up in the view that sees it best.
Writes assets/bodies/NAME/body.json (parts: tubes made of rings, on the shared skeleton) and body.webp (the unrolled skin).
Run from the repo folder: python tools/build_body3d.py assets/skin/source/gemini-body-male.webp male"""
import json, os, sys, cv2, numpy as np
src, name = sys.argv[1:3]; im = cv2.imread(src).astype(np.float32); H, W = im.shape[:2]; b, g, r = im[..., 0], im[..., 1], im[..., 2]
solid = ((np.minimum(r, b) - g) < 60).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(solid); keep = [i for i in range(1, n) if st[i, 4] > 20000]; keep.sort(key=lambda i: st[i, 0]); assert len(keep) == 3, 'needs three figures'
M = [(lab == i) for i in keep]; top = min(st[i, 1] for i in keep); bot = max(st[i, 1] + st[i, 3] for i in keep); S = float(bot - top); Y = lambda y: (bot - y) / S; PY = lambda y: bot - y * S  # 1 = the figure's height
def runs(m, y): x = np.flatnonzero(np.diff(np.concatenate([[0], m[int(round(np.clip(y, 0, H - 1)))].astype(int), [0]]))); return [(x[i], x[i + 1]) for i in range(0, len(x), 2)]
def span(m, y, c=None):
    R = [q for q in runs(m, y) if q[1] - q[0] > 3]
    if c is not None: R = [q for q in R if q[0] <= c <= q[1]] or sorted(R, key=lambda q: min(abs(q[0] - c), abs(q[1] - c)))[:1]
    return (R[0][0], R[-1][1]) if R else (0, 0)
CX = [sum(span(M[0], PY(.95))) / 2, None, sum(span(M[2], PY(.95))) / 2]; CX[1] = sum(span(M[1], PY(.6))) / 2  # where x = 0 (front, back) and z = 0 (side) are
fx = lambda y, c=0: tuple((v - CX[0]) / S for v in span(M[0], PY(y), CX[0] + c * S)); fz = lambda y: tuple((v - CX[1]) / S for v in span(M[1], PY(y)))
def bridge(f, a, b):  # the outline with a bump (nose, ears) between two heights left out
    A, B = f(a), f(b); return lambda y: f(y) if y >= a or y <= b else tuple(B[i] + (A[i] - B[i]) * (y - b) / (a - b) for i in (0, 1))
P = {}
def part(nm, kind, cell, rings, views, **k): P[nm] = dict(kind=kind, cell=cell, rings=[[round(v, 4) if isinstance(v, (float, np.floating)) else v for v in r] for r in rings], views=views, **k)
# ----- head and neck in one: rings from the shirt up, the nose kept apart as its own bump, the ears as little parts -----
HY = [.755, .775, .79, .8, .806, .812, .82, .83, .84, .85, .858, .866, .874, .884, .896, .91, .925, .94, .955, .97, .982, .991, .997, 1.0]
def make_head(fx, fz, ears, neck=None):  # neck: the body's own rings below the chin, for a loose head from a face sheet
    hx = bridge(fx, .912, .845); brow, lip = .915, .846; zf = lambda y: fz(y)[1]; flat = lambda y: zf(brow) + (zf(lip) - zf(brow)) * (brow - y) / (brow - lip); rings = []; nw = abs(fx(.803)[0]), abs(fx(.803)[1])
    for y in HY:
        if neck and y < .795: rings.append(next(r for r in neck if abs(r[1] - y) < 1e-6)); continue
        a, c = hx(y) if y > .803 else (-nw[0], nw[1]); z0, z1 = fz(max(y, .8)) if y < .9995 else (0, 0); nose = 0.
        if y < .8: z0, z1 = fz(.8); z1 -= (.8 - y) * .25
        if neck and y < .85: k = float(np.clip((.85 - y) / .05, 0, 1)) ** .8; q = neck[2]; z0 += (q[2] - q[4] - z0) * k; a, c = (-q[3], q[3]) if y <= .803 else (a, c)  # the nape runs down into the body's neck
        if lip < y < brow: nose = max(0., z1 - flat(y)); z1 -= nose
        if y >= .9995: a, c = -.004, .004; z0, z1 = [sum(fz(.997)) / 2 + q for q in (-.004, .004)]
        rings.append([(a + c) / 2, y, (z0 + z1) / 2, (c - a) / 2 * (1 + max(0, .8 - y) * 4.5), (z1 - z0) / 2 * (1 + max(0, .8 - y) * 4), 'spine' if y < .8 else 'head', 'head', 1. if y >= .8 else .0, 0, nose])
    part('head', 'up', [0, 0, 640, 320], rings, 'fsb', seg=28); e0 = abs(hx(.88)[1])
    for s, sg in (('L', 1), ('R', -1)): part('ear' + s, 'up', [640 if s == 'L' else 704, 0, 64, 64], [[sg * (e0 + dx), y, ears + dz, rx, rz] for y, dx, dz, rx, rz in ((.852, -.004, .008, .002, .002), (.856, -.002, .007, .006, .009), (.866, .003, .004, .008, .014), (.88, .008, 0, .009, .018), (.894, .010, -.003, .009, .019), (.902, .008, -.004, .007, .015), (.907, .004, -.004, .002, .003))], 'fsb', bone='head', seg=10)
make_head(fx, fz, -.013); make_head(fx, fz, -.013, [r[:] for r in P['head']['rings']])  # twice: the nape needs to know the neck it runs into
# ----- torso: the vest. Above the armpits the outline is the arms', so its width narrows to the shoulders by itself -----
hem = .428; pit = next(y for y in np.arange(.5, .75, .002) if len([q for q in runs(M[0], PY(y)) if q[1] - q[0] > 12]) < 3) - .006; pw = (fx(pit)[1] - fx(pit)[0]) / 2; rings = []
for y in [hem - .003, hem, .45, .48, .51, .54, .57, .6, .62, pit]: a, c = fx(y); z0, z1 = fz(y); rings.append([(a + c) / 2, y, (z0 + z1) / 2, (c - a) / 2 * (.97 if y < hem else 1), (z1 - z0) / 2 * (.95 if y < hem else 1), 'hips', 'spine', float(np.clip((y - .44) / .16, 0, 1))])
for y, k in ((.68, .985), (.71, .965), (.735, .92), (.75, .86), (.762, .76), (.772, .6), (.78, .42)): z0, z1 = fz(y); rings.append([0., y, (z0 + z1) / 2, pw * k, (z1 - z0) / 2, 'spine', 'spine', 1.])
part('torso', 'up', [640, 64, 384, 256], sorted(rings, key=lambda r: r[1]), 'fb', bone='spine', seg=28)
# ----- arms: a line down the middle of the arm; the width is measured across it -----
Ln = [(.118, .737), (.15, .712), (.178, .635), (.203, .575), (.232, .505), (.257, .457), (.275, .415), (.29, .373)]; L = [(CX[0] + x * S, PY(y)) for x, y in Ln]
def across(p, d, lim):
    n = np.array([d[1], -d[0]]); o = []  # n points up and out, away from the body
    for sg in (1, -1):
        k = 0
        while k < lim[0 if sg > 0 else 1] and M[0][int(p[1] + n[1] * k * sg), int(p[0] + n[0] * k * sg)]: k += 1
        o.append(k)
    return p + n * (o[0] - o[1]) / 2, sum(o) / 2 / S
arm = []; T = [0, .35, .75, 1.1, 1.5, 1.9, 2.3, 2.7, 3.05, 3.5, 4, 4.5, 4.9, 5.2, 5.5, 5.9, 6.3, 6.65, 6.88]; deep = np.interp(T, [0, 1, 2, 3, 4, 5, 5.4, 6, 6.6, 6.9], [.036, .046, .04, .032, .031, .0205, .021, .03, .025, .008])
for t, dz in zip(T, deep):
    i = min(int(t), 6); A, B = np.array(L[i]), np.array(L[i + 1]); p = A + (B - A) * (t - i); q0, q1 = np.array(L[max(0, i - (t - i < .3))]), np.array(L[min(7, i + 1 + (t - i > .7))]); d = (q1 - q0) / np.linalg.norm(q1 - q0)
    p, w = across(p, d, (70, 38 if t < .3 else 48 if t < 1.3 else 70)); x, y = (p[0] - CX[0]) / S, Y(p[1]); w = max(w, .006); bn = ('spine', 'arm', float(np.clip(.35 + t * .7, 0, 1))) if t < 1 else ('arm', 'fore', float(np.clip((t - 2.65) / .8, 0, 1))) if t < 5.3 else ('fore', 'fing', float(np.clip((t - 5.3) / .7, 0, 1)))
    arm.append([x, y, .002 + .012 * max(0, t - 3) / 4, w, dz, *bn])
arm[:0] = [[.07, .742, 0., .008, .012, 'spine', 'arm', .05], [.09, .746, 0., .026, .032, 'spine', 'arm', .15]]; e = arm[-1]; arm.append([e[0] + .003, e[1] - .008, e[2], .002, .002, *e[5:]])
thumb = [[.262, .462, .016, .003, .004], [.264, .452, .024, .0095, .010], [.27, .432, .034, .0095, .010], [.276, .413, .037, .008, .0085], [.278, .404, .037, .002, .002]]
# ----- legs, shorts, feet -----
crotch = next(y for y in np.arange(.3, .4, .001) if len(runs(M[0], PY(y))) < 2); cuff = next(y for y in np.arange(.31, .2, -.001) if fx(y, .065)[1] - fx(y, .065)[0] < (fx(y + .012, .065)[1] - fx(y + .012, .065)[0]) * .86) + .004
def legring(y, k=1., bone=None): a, c = fx(y, .065); z0, z1 = fz(y); return [(a + c) / 2, y, (z0 + z1) / 2, (c - a) / 2 * k, (z1 - z0) / 2 * k, *bone]
hipz = lambda y: fz(y); pel = []
for y, k in ((crotch - .012, .35), (crotch - .002, .8), (crotch + .015, .985), (.37, 1), (.4, 1), (.425, .985), (.45, .93)): yy = max(y, crotch + .004); yy = min(yy, .42); a, c = fx(yy); z0, z1 = fz(yy); pel.append([0., y, (z0 + z1) / 2, (c - a) / 2 * k, (z1 - z0) / 2 * k])
part('pelvis', 'up', [512, 576, 384, 80], pel, 'fb', bone='hips', seg=28)
lw = lambda y: ('leg', 'shin', float(np.clip((.262 - y) / .05, 0, 1))); leg = [legring(cuff - .01, 1, lw(cuff))]; leg.insert(0, [*leg[0][:1], cuff + .03, *leg[0][2:]])
for y in (.25, .235, .215, .19, .165, .14, .115, .09, .07, .055): leg.append(legring(y, 1, lw(y)))
leg = sorted(leg, key=lambda r: r[1]); a, c = fx(crotch - .02, .065); sho = [[*legring(cuff, 1, ('leg', 'leg', 1.))]]; sho.insert(0, [*sho[0][:1], cuff + .004, *sho[0][2:3], sho[0][3] * .75, sho[0][4] * .8, 'leg', 'leg', 1.])
for y in (cuff + .02, cuff + .045, crotch - .012): sho.append(legring(y, 1, ('leg', 'leg', 1.)))
q = sho[-1]; sho.append([q[0] - .004, crotch + .02, q[2], q[3] * .96, q[4], 'hips', 'leg', .6]); sho.append([q[0] - .008, .4, q[2], q[3] * .85, q[4] * .93, 'hips', 'leg', .2])
zs = np.linspace(*[(v - CX[1]) / S for v in span(M[1], PY(.02))], 12); foot = []; ax = leg[0][0]
for i, z in enumerate(zs):
    col = np.flatnonzero(M[1][int(PY(.075)):bot, int(np.clip(CX[1] + z * S, 0, W - 1))]); t = i / 11; h = (len(col) / S if len(col) else .004); w = float(np.interp(t, [0, .06, .2, .45, .75, .9, 1], [.006, .02, .029, .031, .04, .037, .008])); h = max(.006, min(h, .07)); foot.append([ax + .02 * max(0, t - .3) / .7, h / 2, float(z), w, h / 2])
for s, sg in (('L', 1), ('R', -1)):
    mir = lambda R, sfx=True: [[r[0] * sg, *r[1:5], *[(v + s if v in ('arm', 'fore', 'fing', 'leg', 'shin') else v) for v in r[5:]]] for r in R]
    part('arm' + s, 'path', [0 if s == 'L' else 256, 320, 256, 384], mir(arm), 'fsb', seg=14); part('thumb' + s, 'up', [896, 320 if s == 'L' else 384, 64, 64], mir(thumb), 'f', bone='fing' + s, seg=8)
    part('leg' + s, 'up', [512 if s == 'L' else 704, 320, 192, 256], mir(leg), 'fsb', seg=16); part('shorts' + s, 'up', [512 if s == 'L' else 704, 656, 192, 96], mir(sho), 'fsb', seg=18)
    part('foot' + s, 'fwd', [0 if s == 'L' else 256, 704, 256, 128], mir(foot), 'fsb', bone='shin' + s, seg=14)
# ----- the skin -----
def fill(m):  # paint a little way in from the outline (no ink line), carried outward so an edge never picks up magenta
    k = cv2.erode(m.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=5); _, L_ = cv2.distanceTransformWithLabels(1 - k, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ys, xs = np.nonzero(k); idx = np.zeros(L_.max() + 1, np.int64); idx[L_[ys, xs]] = np.arange(len(ys)); q = idx[L_]; return im[ys[q], xs[q]]
V = [fill(m) for m in M]; sk = M[1] & (r - b > 45); sk[:int(PY(.77))] = 0; sk[int(PY(.36)):] = 0; _, la = cv2.connectedComponents(cv2.erode(sk.astype(np.uint8), np.ones((5, 5), np.uint8))); ARM = fill(la == la[int(PY(.6)), int(CX[1]) - 4]); SKIN = [fill(m & (r - b > 38)) for m in M]  # the arm on its own, so the vest beside it never lands on the skin
joinAt = lambda y: np.interp(y, [.7995, .803, .812, .836, .862, .876, .926, .962], [.99, .4, .42, .84, .87, .985, .985, .66])  # how far round the front view reaches: past the mouth and well past the eyes and brows (the side view has an eye of its own, which showed up as a second one), but not into the shaded temples and jaw
joinW = lambda y: np.interp(y, [.862, .876, .926, .962], [.16, .08, .08, .2])  # and how soft the join is
def even(A, C, sn, cs, y):  # the front drawing is shaded dark towards its edges: bring it to the tone of the side view it runs into
    k = np.clip((np.abs(sn) - .6) / .26, 0, 1) * (cs > 0) + 0 * y; k = (k * k * (3 - 2 * k))[..., None]; o = A.copy(); h, w = A.shape[:2]
    for sg in (-1, 1):
        near = ((sn * sg > .955) & (cs > -.12)).ravel(); far = (sn * sg > 0).ravel(); ref = cv2.GaussianBlur(np.median(C[:, near], axis=1)[:, None, :].astype(np.float32), (1, 61), 14).reshape(h, 1, 3)
        g = np.clip(ref / np.maximum(cv2.GaussianBlur(A, (0, 0), 9), 1), .8, 1.9); o = np.where(far[None, :, None], A * (1 + (g - 1) * k), o)
    return o.astype(np.float32)
def bake(P, V, CX, S, PY, back=True, low=None):
  N = 1024; out = np.zeros((N, N, 3), np.float32)
  for nm, q in P.items():
      x0, y0, w, h = q['cell']; R = np.array([[*r[:5], (r[9] if len(r) > 9 else 0)] for r in q['rings']], np.float64); m = len(R); t = np.linspace(0, m - 1, h); I = lambda k: np.interp(t, range(m), R[:, k])[:, None]
      th = ((np.arange(w) + .5) / w * 2 - 1)[None] * np.pi; sn, cs = np.sin(th), np.cos(th); X, Yy, Z = I(0), I(1), I(2); rx, rz = I(3), I(4); f3 = 's' in q['views']; fold = np.arcsin(np.clip(sn, -1, 1)) / (np.pi / 2); sf = sn if f3 else (sn + fold) / 2 * .97
      if q['kind'] == 'path': d = np.gradient(R[:, :2], axis=0); d /= np.linalg.norm(d, axis=1)[:, None] + 1e-9; dx, dy = np.interp(t, range(m), d[:, 0])[:, None], np.interp(t, range(m), d[:, 1])[:, None]; px, py, pz = X - dy * sf * rx, Yy + dx * sf * rx, Z + cs * rz + 0 * sn
      elif q['kind'] == 'fwd': px, py, pz = X + sn * rx, Yy + cs * rz, Z + 0 * th
      else: px, py, pz = X + sf * rx, Yy + 0 * th, Z + cs * rz + I(5) * np.exp(-(th / .2) ** 2)
      nx, nz = sn / np.maximum(rx, 1e-3), cs / np.maximum(rz, 1e-3); ln = np.hypot(nx, nz); nx, nz = nx / ln, nz / ln; ups = 0
      if q['kind'] == 'fwd': nx, up = sn + 0 * X, cs + 0 * X; fz_ = np.clip((np.linspace(0, 1, h)[:, None] - .45) * 3, 0, 1); wf, ws, wb = np.clip(up, 0, 1) ** 2 * fz_ * 3, np.abs(nx) + .25, np.zeros_like(nx)
      else: wf, ws, wb = np.clip(nz, 0, 1) ** 4 + 1e-6, (np.abs(nx) ** 4 if f3 else 0 * nx), np.clip(-nz, 0, 1) ** 4 + 1e-6
      if nm[:3] == 'ear': wf = 0 * nx; ws = 0 * nx + 1; wb = 0 * nx
      if q['views'] == 'f': wb, wf = 0 * nx, 0 * nx + 1
      if nm == 'head': kf = np.clip((joinAt(Yy) - np.abs(sn)) / joinW(Yy), 0, 1) * (cs > 0); kf = kf * kf * (3 - 2 * kf) + 0 * X; wf = kf + 1e-6; ws = np.where(nz < 0, np.abs(nx) ** 4, 1 - kf); ws = ws * np.clip((py - .80) / .01, 0, 1) + 0 * px
      acc = np.zeros((h, w, 3), np.float32); tot = np.zeros((h, w, 1), np.float32)
      fyy = PY(py) if q['kind'] != 'fwd' else PY(.062 - .058 * np.linspace(0, 1, h)[:, None] ** 1.2 + 0 * th)
      pick = [((SKIN[0] if nm[:3] == 'arm' else V[0]), CX[0] + px * S, fyy, wf), (ARM if nm[:3] == 'arm' else V[1], CX[1] + pz * S, PY(py), ws), (SKIN[2] if nm[:3] == 'arm' else V[2], CX[2] - px * S, PY(py), wb)]
      got = [cv2.remap(img, np.broadcast_to(u, (h, w)).astype(np.float32), np.broadcast_to(vv, (h, w)).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) for img, u, vv, _ in pick]
      if nm == 'head': got[0] = even(got[0], got[1], sn, cs, Yy)
      for o_, (_, _, _, k) in zip(got, pick): k = np.broadcast_to(k, (h, w)).astype(np.float32)[..., None]; acc += o_ * k; tot += k
      out[y0:y0 + h, x0:x0 + w] = acc / np.maximum(tot, 1e-9)
  return out
bodyHead = bake(P, V, CX, S, PY)
if __name__ == '__main__':
  out = bodyHead
  D = f'assets/bodies/{name}'; os.makedirs(D, exist_ok=True)
  for q in P.values(): q.pop('views')
  json.dump({'size': 1024, 'parts': P}, open(D + '/body.json', 'w'), separators=(',', ':')); cv2.imwrite(D + '/body.webp', np.clip(out, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90]); cv2.imwrite(f'/tmp/doll/atlas-{name}.png', np.clip(out, 0, 255).astype(np.uint8))
  print(name, 'pit', round(pit, 3), 'crotch', round(crotch, 3), 'cuff', round(cuff, 3), 'height px', S, 'centres', CX, os.path.getsize(D + '/body.webp') // 1024, 'KB')

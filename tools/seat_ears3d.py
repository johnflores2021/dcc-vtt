#!/usr/bin/env python3
"""v.0554 (GM: "you have floating ears"): grows the ears of every made-up 3D head out of its skull, and paints out the flat ear behind each.

Run after build_body3d.py, build_heads3d.py or build_head_wrap3d.py, from the repo folder: python tools/seat_ears3d.py [FILES]
(no files = every head and both bodies; running it twice changes nothing more to the shape)."""
import glob, json, os, sys, cv2, numpy as np
for f in sys.argv[1:] or sorted(glob.glob('assets/bodies/heads/*.json')) + ['assets/bodies/male/body.json', 'assets/bodies/female/body.json']:
    f = f.rsplit('.', 1)[0]; D = json.load(open(f + '.json')); P = D['parts']; HR = [r for r in P['head']['rings']]; Y = np.array([r[1] for r in HR]); at = lambda y, k: float(np.interp(y, Y, [r[k] for r in HR]))
    skull = lambda y, z: at(y, 3) * np.sqrt(max(0, 1 - ((z - at(y, 2)) / at(y, 4)) ** 2))  # half the head's width at this height and depth
    im = cv2.imread(f + '.webp', cv2.IMREAD_UNCHANGED); x0, y0, w, hh = P['head']['cell']; T = im[y0:y0 + hh, x0:x0 + w].astype(np.float32); t = np.linspace(0, len(HR) - 1, hh); ry = np.interp(t, range(len(HR)), Y)
    for nm, sg in (('earL', 1), ('earR', -1)):
        R = P[nm]['rings']; n = len(R); dep = max(r[4] for r in R); thick = [.3, .7, .85, 1, 1, .8, .3]
        for i, r in enumerate(R):
            q = thick[round(i * 6 / (n - 1))]; back = skull(r[1], r[2] - r[4] * .8); out = skull(r[1], r[2]) + .0125 * q  # from inside the skull behind it, to a little way off its side
            r[0], r[3] = round(sg * (back + out - .002) / 2, 4), round((out - back + .002) / 2, 4)
        # the painted ear: each row runs smoothly from the skin in front of it to the skin behind it
        ys = [r[1] for r in R]; m = .013; new = T.copy(); hit = np.zeros(T.shape[:2], np.float32); cx = lambda th: (sg * th / np.pi + 1) / 2 * w
        for j in np.flatnonzero((ry > ys[0] - .005) & (ry < ys[-1] + m)):
            y = np.clip(ry[j], ys[0], ys[-1]); z = np.interp(y, ys, [r[2] for r in R]); d = dep + .009; k = at(ry[j], 4); a, b = (np.arccos(np.clip((v - at(ry[j], 2)) / k, -.93, .93)) for v in (z + d, z - d)); xa, xb = sorted((int(cx(a)), int(cx(b)))); xa, xb = max(xa, 6), min(xb, w - 7)
            A, B = T[j, xa - 5:xa].mean(0), T[j, xb:xb + 5].mean(0); s = np.linspace(0, 1, xb - xa)[:, None]; new[j, xa:xb] = A * (1 - s) + B * s; fade = min(1, (ry[j] - ys[0] + .005) / .012); new[j, xa:xb] = new[j, xa:xb] * fade + T[j, xa:xb] * (1 - fade); hit[j, xa:xb] = fade
        soft = cv2.GaussianBlur(new, (0, 0), sigmaX=2, sigmaY=6); e = cv2.GaussianBlur(hit, (0, 0), 1.5)[..., None]; T = new * (1 - e) + soft * e
    if not D.get('earsSeated'): im[y0:y0 + hh, x0:x0 + w] = np.clip(T, 0, 255); cv2.imwrite(f + '.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 92]); D['earsSeated'] = 1
    json.dump(D, open(f + '.json', 'w'), separators=(',', ':')); print(f)

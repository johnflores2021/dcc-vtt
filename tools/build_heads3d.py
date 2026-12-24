#!/usr/bin/env python3
"""v.0552: 3D heads from a face sheet (four heads: front views on top, right-facing side views below, on magenta).

Each head gets its own shape from its own outline (jaw, skull, nose) and its own skin, and fits the neck of the body it's made for.
Writes assets/bodies/heads/NAME-1..4.json and .webp (the top left 768x320 of the body's skin picture).
Run from the repo folder: python tools/build_heads3d.py assets/skin/source/gemini-heads-male.webp male"""
import importlib.util, json, os, sys, cv2, numpy as np
sheet, sex = sys.argv[1:3]
sys.argv = ['', f'assets/skin/source/gemini-body-{sex}.webp', sex]; sp = importlib.util.spec_from_file_location('b', 'tools/build_body3d.py'); B = importlib.util.module_from_spec(sp); sp.loader.exec_module(B)
neck = [r[:] for r in B.P['head']['rings']]; bz = sum(B.fz(.93)) / 2; bodyIm = B.im
im = cv2.imread(sheet).astype(np.float32); H, W = im.shape[:2]; b, g, r = im[..., 0], im[..., 1], im[..., 2]; n, lab, st, ce = cv2.connectedComponentsWithStats(((np.minimum(r, b) - g) < 60).astype(np.uint8))
big = sorted([i for i in range(1, n) if st[i, 4] > 20000], key=lambda i: (ce[i, 1] > H / 2, st[i, 0])); assert len(big) == 8, len(big)
os.makedirs('assets/bodies/heads', exist_ok=True); B.im = im; picks = []; tops = [st[i, 1] for i in big]
S = 2109 * W / 3061  # pixels for a whole figure's height, from the eyes: 0.101 below the top of the head on the body; picks = []
for h in range(4):
    F, Sd = lab == big[h], lab == big[h + 4]; tf, ts = tops[h], tops[h + 4]; PF = lambda y: tf + (1 - y) * S; PS = lambda y: ts + (1 - y) * S
    s0 = B.span(F, PF(.95)); cx = sum(s0) / 2; q = B.span(Sd, PS(.93)); cz = sum(q) / 2 - bz * S
    fx = lambda y: tuple((v - cx) / S for v in B.span(F, PF(y), cx)); fz = lambda y: tuple((v - cz) / S for v in B.span(Sd, PS(y)))
    # where the ear is in the side view: the reddest patch behind the middle, at ear height
    red = cv2.GaussianBlur((im[..., 2] - im[..., 1]) * Sd, (0, 0), S * .008); y0, y1 = int(PS(.9)), int(PS(.862)); x0, x1 = int(cz - .05 * S), int(cz + .02 * S); ear = (x0 + np.argmax(red[y0:y1, x0:x1].mean(0)) - cz) / S - .003
    B.P.clear(); B.make_head(fx, fz, float(ear), neck)
    pic = {'f': (F, PF, cx), 's': (Sd, PS, cz)}; fill = {k: B.fill(v[0]) for k, v in pic.items()}
    # the bust ends below the chin, so what's lower repeats the neck; the back of the head comes from the side view, mirrored
    out = np.zeros((1024, 1024, 3), np.float32); P = {k: dict(v) for k, v in B.P.items()}
    for nm, p in P.items():
        x, y, w, hh = p['cell']; R = np.array([[*r_[:5], (r_[9] if len(r_) > 9 else 0)] for r_ in p['rings']], np.float64); t = np.linspace(0, len(R) - 1, hh); I = lambda k: np.interp(t, range(len(R)), R[:, k])[:, None]
        th = ((np.arange(w) + .5) / w * 2 - 1)[None] * np.pi; sn, cs = np.sin(th), np.cos(th); fold = np.arcsin(np.clip(cs, -1, 1)) / (np.pi / 2); Y = np.maximum(I(1), .782) + 0 * th; px = I(0) + sn * I(3); pz = I(2) + (np.where(cs < 0, (cs + fold) / 2 * .96, cs)) * I(4) + I(5) * np.exp(-(th / .2) ** 2)
        nx, nz = sn / np.maximum(I(3), 1e-3), cs / np.maximum(I(4), 1e-3); l = np.hypot(nx, nz); kf = np.clip((B.joinAt(I(1)) - np.abs(sn)) / B.joinW(I(1)), 0, 1) * (cs > 0) + 0 * nz; wf = kf * kf * (3 - 2 * kf) * (1 if nm == 'head' else 0); ws = 1 - wf + 1e-9  # a narrow join, past the corners of the mouth, so the side view's nose never ghosts onto a cheek
        a = cv2.remap(fill['f'], (cx + px * S).astype(np.float32), PF(Y).astype(np.float32), cv2.INTER_LINEAR); c = cv2.remap(fill['s'], (cz + pz * S).astype(np.float32), PS(Y).astype(np.float32), cv2.INTER_LINEAR); k = (wf / (wf + ws))[..., None]; a = B.even(a, c, sn, cs, I(1)) if nm == 'head' else a; o = a * k + c * (1 - k)
        if nm == 'head': body = B.bodyHead[y:y + hh, x:x + w]; m = np.clip((I(1) - .782) / .016, 0, 1)[..., None]; o = o * m + body * (1 - m)  # into the body's own neck
        out[y:y + hh, x:x + w] = o
    for p in B.P.values(): p.pop('views')
    f = f'assets/bodies/heads/{sex}-{h + 1}'; json.dump({'parts': B.P}, open(f + '.json', 'w'), separators=(',', ':')); cv2.imwrite(f + '.webp', np.clip(out[:320, :768], 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 92]); picks.append(np.clip(out[:320, :640], 0, 255).astype(np.uint8)); print(f, 'ear', round(float(ear), 3), os.path.getsize(f + '.webp') // 1024, 'KB')
cv2.imwrite(f'/tmp/doll/heads-{sex}.png', np.vstack([np.hstack(picks[:2]), np.hstack(picks[2:])]))

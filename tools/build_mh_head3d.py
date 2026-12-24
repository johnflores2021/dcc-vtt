#!/usr/bin/env python3
"""v.0557 (GM: weird alignment on the stitched faces; "is there a better source"; "lets test it out on cody"): a crawler's head from MakeHuman's real 3D
person (CC0, public domain: github.com/makehumancommunity/mpfb2), instead of a front and a side painting stitched together.

The full-detail head is only used to paint from: its shape, hollows and light go into the picture, and the app gets a slim copy. Beards and short hair are grown
from the same skin, so they always fit it. Needs a clone of mpfb2 and `npm i meshoptimizer` (the slimming). From the repo folder:
  python tools/build_mh_head3d.py MPFB2_FOLDER FOLDER_WITH_NODE_MODULES
Writes assets/bodies/heads/male-5.json/.webp and one pair per grown style (male-5-beard, -short, ...)."""
import numpy as np, gzip, json, cv2, os, sys, subprocess, tempfile
R = sys.argv[1] + '/src/mpfb/data/'; NODE = sys.argv[2]; OUT = 'assets/bodies/heads/'; TMP = tempfile.mkdtemp()
m = 'macrodetails/'; WHO = {'male-5': dict(sex='male', skin=(214, 160, 126), brow=(58, 40, 30), mix={m + 'caucasian-male-young': 1, m + 'universal-male-young-averagemuscle-averageweight': 1,
  'eyes/l-eye-scale-incr': .55, 'eyes/r-eye-scale-incr': .55, 'nose/nose-point-up': .55, 'nose/nose-scale-depth-decr': .35, 'nose/nose-hump-decr': .4, 'nose/nose-scale-vert-decr': .3, 'chin/chin-width-incr': .55, 'chin/chin-prominent-incr': .35, 'chin/chin-bones-incr': .3,
  'cheek/l-cheek-bones-incr': .35, 'cheek/r-cheek-bones-incr': .35, 'cheek/l-cheek-volume-incr': .3, 'cheek/r-cheek-volume-incr': .3, 'mouth/mouth-scale-horiz-incr': .3, 'eyebrows/eyebrows-trans-backward': .7, 'eyebrows/eyebrows-trans-up': .35, 'forehead/forehead-trans-forward': .5, 'forehead/forehead-temple-incr': .3})}
V, VT, F, g = [], [], [], ''
for l in open(R + '3dobjs/base.obj'):
    s = l.split()
    if not s: continue
    if s[0] == 'v': V.append([float(x) for x in s[1:4]])
    elif s[0] == 'vt': VT.append([float(x) for x in s[1:3]])
    elif s[0] == 'g': g = s[1]
    elif s[0] == 'f': F.append((g, [tuple(int(x) - 1 for x in q.split('/')[:2]) for q in s[1:]]))
V0, VT = np.array(V), np.array(VT)
def target(n):
    o = np.zeros_like(V0)
    for l in gzip.open(R + 'targets/' + n + '.target.gz', 'rt'):
        a = l.split()
        if a and l[0] != '#': o[int(a[0])] = [float(x) for x in a[1:4]]
    return o
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
LAT = np.random.RandomState(4).rand(64, 64, 64).astype(np.float32)
def vn(*p):  # smooth noise
    p = np.stack(np.broadcast_arrays(*p), -1); i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f); o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): o = o + (f[..., 0] if a else 1 - f[..., 0]) * (f[..., 1] if b else 1 - f[..., 1]) * (f[..., 2] if c else 1 - f[..., 2]) * LAT[(i[..., 0] + a) & 63, (i[..., 1] + b) & 63, (i[..., 2] + c) & 63]
    return o
AOC = r'''#include <stdio.h>
#include <stdlib.h>
#include <math.h>
int main(int c,char**a){int n,m;FILE*f=fopen(a[1],"rb");if(!fread(&n,4,1,f)||!fread(&m,4,1,f))return 1;float*v=malloc(n*24);int*t=malloc(m*12);if(!fread(v,24,n,f)||!fread(t,12,m,f))return 1;fclose(f);float*o=malloc(n*4);const float L=.11f;
#pragma omp parallel for schedule(dynamic,16)
for(int i=0;i<n;i++){float*p=v+i*6,*N=p+3,hit=0,tot=0;for(int k=0;k<96;k++){float z=1-2*(k+.5f)/96,b=k*2.39996f,s=sqrtf(1-z*z),d[3]={s*cosf(b),z,s*sinf(b)},q=d[0]*N[0]+d[1]*N[1]+d[2]*N[2];if(q<.05f)continue;tot+=q;float O[3]={p[0]+N[0]*.001f,p[1]+N[1]*.001f,p[2]+N[2]*.001f},best=L;
for(int j=0;j<m;j++){float*A=v+t[j*3]*6,*B=v+t[j*3+1]*6,*C=v+t[j*3+2]*6,e[3],g[3],h[3],w[3],r[3];for(int x=0;x<3;x++){e[x]=B[x]-A[x];g[x]=C[x]-A[x];w[x]=O[x]-A[x];}h[0]=d[1]*g[2]-d[2]*g[1];h[1]=d[2]*g[0]-d[0]*g[2];h[2]=d[0]*g[1]-d[1]*g[0];float y=e[0]*h[0]+e[1]*h[1]+e[2]*h[2];if(fabsf(y)<1e-12f)continue;float u=(w[0]*h[0]+w[1]*h[1]+w[2]*h[2])/y;if(u<0||u>1)continue;r[0]=w[1]*e[2]-w[2]*e[1];r[1]=w[2]*e[0]-w[0]*e[2];r[2]=w[0]*e[1]-w[1]*e[0];float V=(d[0]*r[0]+d[1]*r[1]+d[2]*r[2])/y;if(V<0||u+V>1)continue;float T=(g[0]*r[0]+g[1]*r[1]+g[2]*r[2])/y;if(T>.0002f&&T<best)best=T;}hit+=q*(best<L?1-best/L:0);}o[i]=1-hit/tot;}
f=fopen(a[2],"wb");fwrite(o,4,n,f);return 0;}'''
open(TMP + '/ao.c', 'w').write(AOC); subprocess.check_call(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', TMP + '/ao.c', '-o', TMP + '/ao', '-lm'])
SLIM = r'''import fs from 'fs';import {createRequire} from 'module';const {MeshoptSimplifier:M}=await import(process.argv[3]+'/node_modules/meshoptimizer/meshopt_simplifier.js');await M.ready;const d=JSON.parse(fs.readFileSync(process.argv[2]));
const [r,e]=M.simplifyWithAttributes(new Uint32Array(d.idx),new Float32Array(d.pos),3,new Float32Array(d.nor),3,[.35,.35,.35],new Uint8Array(d.lock),d.target*3,.5,['LockBorder']);console.log(JSON.stringify([...r]));'''
open(TMP + '/slim.mjs', 'w').write(SLIM)
def slim(pos, nor, idx, lock, n):
    json.dump(dict(pos=pos.ravel().tolist(), nor=nor.ravel().tolist(), idx=idx.ravel().tolist(), lock=lock.astype(int).tolist(), target=n), open(TMP + '/s.json', 'w')); return np.array(json.loads(subprocess.check_output(['node', TMP + '/slim.mjs', TMP + '/s.json', NODE]))).reshape(-1, 3)
NECK = [(.755, -.0058, .0575, .0485), (.775, -.0040, .0555, .0500), (.79, -.0032, .0514, .0478)]; CY = .893  # the bodies' own neck: height, middle, half width, half depth
A0 = .52  # how much of the picture's width goes to the sides and back (less = more face)
def uvOf(p):  # round the head and up it: the face gets the most of the picture
    th = np.arctan2(p[..., 0], p[..., 2]) / np.pi; t = np.linspace(-1, 1, 4001); u = np.interp(th, A0 * t + (1 - A0) * t ** 3, t) * .5 + .5
    ph = np.degrees(np.arctan2(p[..., 1] - CY, np.hypot(p[..., 0], p[..., 2]))) - 600 * np.clip(.795 - p[..., 1], 0, 1); return u, 1 - np.interp(ph, [-95, -60, 15, 50, 90], [0, .13, .70, .88, 1])
W, H, PAD = 1280, 640, .07  # painted at twice the size it's kept at
for who, o in WHO.items():
    v = V0 + sum(k * target(n) for n, k in o['mix'].items()); vg = json.load(open(R + 'mesh_metadata/basemesh_vertex_groups.json')); J = lambda n: v[np.concatenate([np.arange(a, b + 1) for a, b in vg['joint-' + n]])].mean(0)
    body, balls = [f for q, f in F if q == 'body'], [f for q, f in F if q in ('helper-l-eye', 'helper-r-eye')]
    # into the figure's own size and place: chin and crown where the other heads have them, eyes ahead, the neck brought onto the body's neck
    mid = np.abs(v[:13380, 0]) < .12; hv = v[:13380]; crown = hv[:, 1].max(); fr = hv[mid & (hv[:, 1] > J('neck')[1] - .3)]; lipz = fr[(fr[:, 1] > J('l-eye')[1] - .75) & (fr[:, 1] < J('l-eye')[1] - .55)][:, 2].max(); chin = fr[fr[:, 2] > lipz - .30][:, 1].min(); s = .207 / (crown - chin)
    sk = hv[(hv[:, 1] > J('l-eye')[1] + .4)]; cz = (sk[:, 2].min() + sk[:, 2].max()) / 2; v = np.stack([v[:, 0] * s, 1 - (crown - v[:, 1]) * s, (v[:, 2] - cz) * s], 1)
    def J2(n): return v[np.concatenate([np.arange(a, b + 1) for a, b in vg['joint-' + n]])].mean(0)
    eye = J2('l-eye'); CUT = .757; hf = [f for f in body if max(v[a][1] for a, _ in f) > CUT and max(abs(v[a][0]) for a, _ in f) < .14]
    q = v.copy(); Y = np.maximum(q[:, 1], CUT); w = smooth(.792, .772, Y); an = np.arctan2(q[:, 0], q[:, 2] - np.interp(Y, [.757, .79], [-.012, -.004])); z0, rx, rz = (np.interp(Y, [n[0] for n in NECK], [n[k] for n in NECK]) for k in (1, 2, 3)); r = 1 / np.sqrt((np.sin(an) / rx) ** 2 + (np.cos(an) / rz) ** 2)
    v[:, 0] = q[:, 0] * (1 - w) + np.sin(an) * r * w; v[:, 2] = q[:, 2] * (1 - w) + (z0 + np.cos(an) * r) * w; v[:, 1] = Y
    fan = lambda fs: np.array([[f[0], f[k], f[k + 1]] for f in fs for k in range(1, len(f) - 1)]); T, E = fan(hf), fan(balls); Ti, Ei = T[..., 0], E[..., 0]
    n = np.zeros_like(v)
    for I in (Ti, Ei): c = np.cross(v[I[:, 1]] - v[I[:, 0]], v[I[:, 2]] - v[I[:, 0]]); [np.add.at(n, I[:, k], c) for k in range(3)]
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12; low = v[:, 1] < CUT + .004; n[low, 1] = 0; n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    ids = np.unique(np.concatenate([Ti, Ei])); back = np.zeros(len(v), int); back[ids] = np.arange(len(ids)); X = np.concatenate([back[Ti], back[Ei]]).astype(np.int32)
    open(TMP + '/a', 'wb').write(np.array([len(ids), len(X)], np.int32).tobytes() + np.hstack([v[ids], n[ids]]).astype(np.float32).tobytes() + X.tobytes()); subprocess.check_call([TMP + '/ao', TMP + '/a', TMP + '/b']); ao = np.ones(len(v)); ao[ids] = np.fromfile(TMP + '/b', np.float32)
    # MakeHuman's own masks, read at each corner
    def mask(k): I = cv2.imread(R + f'textures/mpfb_{k}.jpg', 0).astype(np.float32) / 255; h = I.shape[0]; return I[np.clip(((1 - VT[:, 1]) * h).astype(int), 0, h - 1), np.clip((VT[:, 0] * h).astype(int), 0, h - 1)]
    MK = np.stack([mask(k) for k in ('lips', 'eyelids', 'ears', 'inside-mouth')], 1); inside = np.zeros(len(v)); er = np.linalg.norm(v[np.unique(Ei)][v[np.unique(Ei)][:, 0] > 0] - eye, axis=1).max()
    fn = np.cross(v[Ti[:, 1]] - v[Ti[:, 0]], v[Ti[:, 2]] - v[Ti[:, 0]]); mid_ = v[Ti].mean(1); vis = (ao[Ti].mean(1) > .16) & (MK[T[..., 1], 3].min(1) < .5); T, Ti, fn, mid_ = T[vis], Ti[vis], fn[vis], mid_[vis]  # the inside of the mouth and sockets is never seen
    ear = MK[T[..., 1], 2].mean(1) > .4
    def raster(sel, img):  # corners -> picture: position, normal, hollows, masks
        ax = mid_ * [1, 0, 1] + (mid_ - [0, CY, 0]) * [0, 1, 0]; face = (fn * ax).sum(1) > 0; order = np.lexsort((np.linalg.norm(ax, axis=1), face)); order = order[sel[order]]  # inner skin first, what shows last
        for t in T[order]:
            a = t[:, 0]; u, vv = uvOf(v[a]); u = np.where((u < .3) & (u.max() - u.min() > .5), u + 1, u); pts = np.hstack([v[a], n[a], ao[a][:, None], MK[t[:, 1], :3], np.ones((3, 1))])
            for sh in (0, -1) if u.max() > 1 - PAD else (0, 1) if u.min() < PAD else (0,):
                Q = np.stack([((u + sh) * (1 - 2 * PAD) + PAD) * W, vv * H], 1); x0, y0 = np.maximum(np.floor(Q.min(0) - 1).astype(int), 0); x1, y1 = np.minimum(np.ceil(Q.max(0) + 2).astype(int), (W, H))
                if x1 <= x0 or y1 <= y0: continue
                A = np.vstack([Q.T, np.ones(3)])
                if abs(np.linalg.det(A)) < 1e-7: continue
                xx, yy = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); B = np.linalg.inv(A) @ np.stack([xx.ravel(), yy.ravel(), np.ones(xx.size)]); ok = B.min(0) > -1e-4; S = img[y0:y1, x0:x1].reshape(-1, 11); S[ok] = (B.T @ pts)[ok]; img[y0:y1, x0:x1] = S.reshape(y1 - y0, x1 - x0, 11)
    def close(img):  # empty spots take what's nearest
        hole = (img[..., 10] < .5).astype(np.uint8); _, lab = cv2.distanceTransformWithLabels(hole, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ys, xs = np.nonzero(hole == 0); pk = np.zeros((lab.max() + 1, 2), int); pk[lab[ys, xs]] = np.stack([ys, xs], 1); q = pk[lab]; return img[q[..., 0], q[..., 1]], hole
    base = np.zeros((H, W, 11), np.float32); raster(~ear, base); bald, hole = close(base); sm = cv2.GaussianBlur(bald, (0, 0), 16); k = cv2.GaussianBlur(cv2.dilate(hole, np.ones((9, 9))).astype(np.float32), (0, 0), 5)[..., None]; earhole = k * (bald[..., 1:2] > .84) * (bald[..., 2:3] < .03); bald = bald * (1 - earhole) + sm * earhole  # the head as if it had no ears: what hair and beards grow on
    full = base.copy(); face = n[Ti].mean(1); raster(ear & (np.abs(face[:, 0]) > .15) & (face[:, 0] * v[Ti][:, :, 0].mean(1) > 0), full); full, _ = close(full)
    p, N, AO = full[..., :3], full[..., 3:6], np.clip(full[..., 6], 0, 1); N = N / (np.linalg.norm(N, axis=2, keepdims=True) + 1e-9); LIP, LID, EAR = full[..., 7], full[..., 8], full[..., 9]
    # measured in tenths of the way from eye to middle, 3.1 of them; heights below the eyes stretched so the mouth is at -6.35
    un = eye[0] / 3.1; mm = (LIP > .5) & (np.abs(p[..., 0]) < .004) & (p[..., 2] > p[..., 2][LIP > .5].max() - .012); ly = (p[..., 1][mm].min() + p[..., 1][mm].max()) / 2; kd = 6.35 / ((eye[1] - ly) / un)
    def coords(p): y = (p[..., 1] - eye[1]) / un; return np.abs(p[..., 0]) / un, np.where(y < 0, y * kd, y), (p[..., 2] - eye[2]) / un, p[..., 0] / un
    x, y, z, sx = coords(p); ym = y + 6.35; skin = np.array(o['skin'], np.float64); C = np.ones((H, W, 3)) * skin
    red = .8 * np.exp(-((x - 4.1) / 1.9) ** 2 - ((y + 2.9) / 1.6) ** 2) * (z > -2) + .8 * np.exp(-(x / 1.3) ** 2 - ((y + 3.3) / 1.1) ** 2) * (z > 1.5) + .7 * EAR + .25 * np.exp(-(x / 1.8) ** 2 - ((ym + 2.4) / 1) ** 2) * (z > 0) + .5 * LID + .3 * np.exp(-((x - 3.1) / 2.0) ** 2 - ((y + .5) / 1.1) ** 2) * (z > -1)
    C *= 1 - red[..., None] * np.array([.02, .17, .20]); f = p / un; C *= (1 + .13 * (vn(*(f[..., k] * .38 + 9 for k in range(3))) * .6 + vn(*(f[..., k] * .85 for k in range(3))) * .4 - .5) + .06 * (vn(*(f[..., k] * 2.4 for k in range(3))) - .5))[..., None]
    C *= (1 - .15 * np.exp(-((x - 3.1) / 1.8) ** 2 - ((y + .85) / .6) ** 2) * (z > -1))[..., None]; L = np.clip(LIP * 1.1, 0, 1)[..., None]; C = C * (1 - L * .72) + np.array([186, 108, 94]) * L * .72
    bx = (x - .95) / 4.0; bc = 1.62 + 1.55 * bx - 1.55 * bx * bx; bt = .40 * (1 - .74 * bx * bx) * np.where(bx < .12, .7 + 2.5 * bx, 1); wob = (vn(x * 7 - y * 4.5, y * 1.5 + x * 1.2, 2.) - .5) * .30; bw = (smooth(.12, -.12, np.abs(y - bc) - bt + wob) * smooth(-.09, .05, bx) * smooth(1.04, .9, bx) * (z > -2.5))[..., None]; C = C * (1 - bw * .92) + np.array(o['brow']) * (.8 + .4 * vn(x * 9 - y * 6, y * 2 + x * 1.4, 7.))[..., None] * bw * .92
    up = np.clip(.5 + .5 * (N[..., 1] * .66 + N[..., 2] * .55), 0, 1); shine = np.clip(N[..., 1] * .45 + N[..., 2] * .9, 0, 1) ** 20; sh = .47 + .68 * up + .13 * shine; ho = .16 + .84 * np.clip(AO * 1.12, 0, 1) ** 1.45; C = C * sh[..., None] * np.stack([ho ** .70, ho, ho ** 1.1], -1)
    dE = np.sqrt((np.abs(p[..., 0]) - eye[0]) ** 2 + (p[..., 1] - eye[1]) ** 2 + (p[..., 2] - eye[2]) ** 2); rim = smooth(er * 1.15, er * 1.03, dE); C = C * (1 - np.where(p[..., 1] > eye[1] - .002, .9, .28) * rim)[..., None]
    ref = cv2.imread(f"assets/bodies/{o['sex']}/body.webp")[2:16, 200:440, ::-1].reshape(-1, 3).mean(0); lowp = smooth(.79, .765, p[..., 1])[..., None]; mine = C[(p[..., 1] < .775)].mean(0); C = C * (1 + (ref / mine - 1) * lowp)  # the neck runs into the body's own skin colour
    small = lambda a, w=W // 2, h=H // 2: cv2.resize(np.clip(a, 0, 255).astype(np.uint8), (w, h), interpolation=cv2.INTER_AREA); cv2.imwrite(OUT + who + '.webp', small(C[..., ::-1]), [cv2.IMWRITE_WEBP_QUALITY, 92])
    # --- the slim copy ---
    uq, inv = np.unique(Ti, return_inverse=True); inv = inv.reshape(-1, 3); P, Nn = v[uq], n[uq]; lipv = np.zeros(len(v)); np.maximum.at(lipv, T[..., 0].ravel(), MK[T[..., 1].ravel(), 0]); dl = np.sqrt((np.abs(P[:, 0]) - eye[0]) ** 2 + (P[:, 1] - eye[1]) ** 2 + (P[:, 2] - eye[2]) ** 2); lock = (dl < er * 1.09) | (P[:, 1] < .772)
    I = slim(P, Nn, inv, lock, int(o.get('tris', 2000))); xx, yy, zz, _ = coords(P); print(who, 'full', len(Ti), 'slim', len(I))
    def tri(I, P, Nn, uv=None):  # corners, with the picture's place worked out from where they are; the join runs down the back
        vs, key, idx = [], {}, []
        for t in I:
            if uv is None:
                u, w_ = uvOf(P[t]); u = np.where((u < .3) & (u.max() - u.min() > .5), u + 1, u); pole = np.hypot(P[t][:, 0], P[t][:, 2]) < .004
                if pole.any(): u = np.where(pole, u[~pole].mean(), u)
                u = u * (1 - 2 * PAD) + PAD
            else: u, w_ = uv[t].T
            for k, i in enumerate(t):
                q = (int(i), round(float(u[k]), 4))
                if q not in key: key[q] = len(vs); vs.append([*(round(float(a), 4) for a in P[i]), *(round(float(a), 2) for a in Nn[i]), round(float(u[k]), 4), round(float(w_[k]), 4)])
                idx.append(key[q])
        return {'v': [a for q in vs for a in q], 'i': idx}
    # eyes: only the front of each ball
    ue, ie = np.unique(Ei, return_inverse=True); ie = ie.reshape(-1, 3); Pe = v[ue]; ce = np.stack([np.sign(Pe[:, 0]) * eye[0], np.full(len(Pe), eye[1]), np.full(len(Pe), eye[2])], 1); de = (Pe - ce) / er; ie = ie[(de[ie][:, :, 2].min(1) > .28)]; uvE = np.stack([.5 + de[:, 0] * .5, .5 - de[:, 1] * .5], 1)
    def picEye():
        S = 256; yy, xx = np.mgrid[0:S, 0:S]; dx, dy = (xx + .5) / S * 2 - 1, 1 - (yy + .5) / S * 2; r = np.hypot(dx, dy); a = np.arctan2(dy, dx); w = smooth(.52, .48, r)[..., None]; fi = .8 + .4 * vn(a * 7 + 20, r * 6, 3.); ir = np.stack([112 * fi, 78 * fi, 48 * fi], -1) * (1.1 - .6 * dy)[..., None] * (1 - .62 * smooth(.35, .5, r))[..., None]; im = np.array([226, 217, 208]) * (1 - w) + ir * w; k = smooth(.21, .18, r)[..., None]; im = im * (1 - k) + 14 * k; im = im * (.42 + .58 * smooth(.55, .05, dy))[..., None]; k = smooth(.12, .085, np.hypot(dx + .15, dy - .20))[..., None]; return im * (1 - k) + 252 * k
    cv2.imwrite(OUT + who + '-eye.webp', small(picEye()[..., ::-1], 64, 64), [cv2.IMWRITE_WEBP_QUALITY, 95])
    # --- what grows on it: a grid laid over the skin of the ear-less head ---
    bp, bn = bald[..., :3], bald[..., 3:6] / (np.linalg.norm(bald[..., 3:6], axis=2, keepdims=True) + 1e-9); x, y, z, sx = coords(bp); ym = y + 6.35; U, D = (np.arange(W) + .5) / W, (np.arange(H) + .5) / H; em = (EAR > .3); ez = np.median(z[em]); ey = np.median(y[em]); up = np.clip(.5 + .5 * (bn[..., 1] * .7 + bn[..., 2] * .45), 0, 1); az = np.arctan2(bp[..., 0], bp[..., 2]); bao = np.clip(bald[..., 6], 0, 1)
    lip = np.sqrt((x / 2.75) ** 2 + (ym / np.where(ym > 0, .92, 1.12)) ** 2) - 1; ch0 = float(coords(np.array([0, .793, .07]))[1])
    def beardIn(k):
        cl = np.where(z > -1.2, -3.1 - 1.8 * smooth(-1.2, 1.0, z), -.2 - 2.9 * smooth(ez + 2.4, -1.4, z)); edge = ez + 1.35 + .55 * np.clip(-6.5 - y, 0, 9); jaw = np.minimum(np.minimum(np.minimum(cl - y, (z - edge) * 1.1), (y - (ch0 - 1.1)) * 1.1), lip * .95); jaw = np.where((ym > .6) & (x < 2.7) & (z > 0), -1, jaw)
        mu = np.minimum(np.minimum(ym - .58, -3.85 - .05 * x * x - y), (3.1 - x) * 1.2); mu = np.maximum(mu, np.minimum(np.minimum(x - 2.15, 3.45 - x), np.minimum(ym + 1.1, 1.5 - ym))); mu = np.where(z > -.8, mu, -1); sp = np.where(z > 0, np.minimum(.62 - x * .9, np.minimum(-1.0 - ym, ym + 2.8)), -1); gt = np.where(z > -2.5, np.minimum(np.minimum(3.2 - x, .5 - ym), np.minimum(lip, y - (ch0 - .8))), -1); return {'moustache': mu, 'goatee': np.maximum(np.maximum(gt, mu), sp)}.get(k, np.maximum(np.maximum(jaw, mu), sp))
    def hairIn(k):
        t = 5.0 - .20 * np.clip(x - 2.6, 0, 9) ** 1.3; side = 2.2 + 3.2 * smooth(ez + 3.4, -2.4, z); hl = np.where(z > -2.4, t, side); burn = (z < ez + 3.3) & (z > ez + 1.0); hl = np.where(burn, np.minimum(hl, -1.2 + 4.2 * smooth(ez + 2.6, ez + 3.3, z)), hl); hl = np.where(z <= ez + 1.0, 1.9 - 9.0 * smooth(ez + .7, ez - 1.6, z), hl); return y - hl
    grown = {}
    for k in ('beard', 'stubble', 'goatee', 'moustache', 'short', 'buzz'):
        hair = k in ('short', 'buzz'); inn = hairIn(k) if hair else beardIn(k)
        if k == 'short': cx, cz2 = sx - 1.6, z + 9.5; A = np.arctan2(cx, cz2); Rr = np.hypot(cx, cz2) + (9 - y) * .8; ac, al = A * 9 + .8 * np.sin(Rr * .42 + A * 2), Rr * .28
        else: ac, al = az * 9 + .45 * (.35 * np.sin(y * .9 + az * 3) + .22 * np.sin(y * 2.1 + az * 7)), y * .36 + x * .12
        f1, f2, f3 = vn(ac * 1.7 + 40, al, 4.), vn(ac * 4.4, al * 1.4, 8.), vn(ac * 9.5, al * 1.9, 12.); st = .42 * f1 + .34 * f2 + .24 * f3; clump = np.clip(1 - np.abs(f2 * 2 - 1) * 1.3, 0, 1)
        lum = (60 + 150 * smooth(.22, .80, st)) * (1 + .25 * (f3 - .5)) * (.60 + .58 * up) * (.66 + .34 * smooth(-.2, 1.5, inn)) * (.7 + .3 * bao)
        if k in ('stubble', 'buzz'): gr = vn(*(bp[..., i] / un * 7 for i in range(3))) * .6 + vn(*(bp[..., i] / un * 13 for i in range(3))) * .5; al8 = smooth(-.7, 1.1, inn + (f2 - .5) * .5) * (.9 if hair else .62) * (.62 + .6 * gr); lum = 100 * (.6 + .58 * up) * (.8 + .4 * gr); thick = None; al8 = al8 * (1 - np.clip(EAR * 1.5, 0, 1))
        elif hair: al8 = smooth(-.15, .30, inn + (f2 - .5) * 2.4 + (f3 - .5) * 1.4 + (f1 - .5) * 1.6); thick = smooth(-.9, 2.2, inn) * (.75 + 1.15 * smooth(3.6, 8.5, y) + .55 * smooth(-2, 1.5, z) * smooth(4.5, 7, y) + 1.5 * (f1 - .5) + .5 * (f2 - .5)); lum = lum + 26 * np.exp(-((bn[..., 1] - .62) / .2) ** 2)
        else: al8 = smooth(-.12, .34, inn + (f2 - .5) * .9 + (f3 - .5) * .6); thick = smooth(-.3, 1.2, inn) * ({'moustache': .42}.get(k, .58) + .42 * smooth(ch0 + 2.4, ch0 + .3, y) * smooth(-3, 0, z)) * (.8 + .4 * f1); lum = lum * (.72 + .28 * smooth(ch0 - 1, ch0 + 2.5, y))
        cv2.imwrite(OUT + f'{who}-{k}.webp', cv2.merge([*[cv2.resize(np.clip(lum, 0, 245).astype(np.uint8), (640, 320), interpolation=cv2.INTER_AREA)] * 3, cv2.resize((al8 * 255).clip(0, 255).astype(np.uint8), (640, 320), interpolation=cv2.INTER_AREA)]), [cv2.IMWRITE_WEBP_QUALITY, 88])
        if k in ('stubble', 'buzz'): grown[k] = {'paint': 1}; json.dump(grown[k], open(OUT + f'{who}-{k}.json', 'w')); continue  # drawn onto the skin itself
        # the shell: more columns over the face, only where something grows
        th = cv2.GaussianBlur(thick.astype(np.float32), (0, 0), 6) * un + .0006; Sh = bp + bn * th[..., None]; cols, rows = (34, 30) if hair else (40, 34); gu = np.linspace(PAD, 1 - PAD, cols + 1); gv = np.linspace(.004, .996, rows + 1); al2 = cv2.dilate((al8 > .06).astype(np.uint8), np.ones((3, 3))); vs, idx, at = [], [], {}
        sN = np.cross(cv2.GaussianBlur(np.gradient(Sh, axis=1), (0, 0), 6), cv2.GaussianBlur(np.gradient(Sh, axis=0), (0, 0), 6)); sN /= np.linalg.norm(sN, axis=2, keepdims=True) + 1e-12; sN *= np.sign((sN * bn).sum(2))[..., None]
        def pt(i, j):
            if (i, j) not in at: a, b = min(W - 1, int(gu[i] * W)), min(H - 1, int(gv[j] * H)); a2 = a if 0 < i < cols else int((PAD if i == 0 else 1 - PAD) * W); at[i, j] = len(vs); vs.append([*(round(float(c), 4) for c in (Sh[b, a2] if 0 < i < cols else (Sh[b, int(PAD * W)] + Sh[b, int((1 - PAD) * W)]) / 2)), *(round(float(c), 2) for c in (sN[b, a2] if 0 < i < cols else (sN[b, int(PAD * W)] + sN[b, int((1 - PAD) * W)]) / 2)), round(float(gu[i]), 4), round(float(gv[j]), 4)])
            return at[i, j]
        for j in range(rows):
            for i in range(cols):
                c = al2[int(gv[j] * H):int(gv[j + 1] * H) + 1, int(gu[i] * W):int(gu[i + 1] * W) + 1]
                if c.any(): a, b, c_, d = pt(i, j), pt(i + 1, j), pt(i, j + 1), pt(i + 1, j + 1); idx += [a, c_, b, b, c_, d]
        grown[k] = {'v': [a for q in vs for a in q], 'i': idx}; json.dump(grown[k], open(OUT + f'{who}-{k}.json', 'w'), separators=(',', ':'))
        if k in ('short', 'beard'):  # skin well under it isn't built (GM: hide what's covered)
            uu, vv = uvOf(P); deep = cv2.erode((inn > (1.5 if hair else .75)).astype(np.uint8), np.ones((3, 3)), iterations=3)[np.clip((vv * H).astype(int), 0, H - 1), np.clip(((uu * (1 - 2 * PAD) + PAD) * W).astype(int), 0, W - 1)] > 0; ev = np.zeros(len(v)); np.maximum.at(ev, T[..., 0].ravel(), MK[T[..., 1].ravel(), 2]); deep &= ev[uq] < .2; cover = deep[I].all(1); grown[k + '_cover'] = cover
        print('  ', k, len(idx) // 3)
    c1, c2 = grown['short_cover'], grown['beard_cover']; Y = np.array([.755, .775, .79, .8, .812, .83, .85, .866, .884, .896, .91, .925, .94, .955, .97, .982, .991, .997, 1.]); rings = []
    for yy in Y:  # its size at each height, for hair and collars made for the drawn heads
        if yy < .795: a = [np.interp(yy, [n_[0] for n_ in NECK], [n_[k] for n_ in NECK]) for k in (1, 2, 3)]; rings.append([0, yy, *map(float, a)]); continue
        b = bald[np.abs(bald[..., 1] - yy) < .004][:, :3]; nz = b[np.abs(b[:, 0]) > .02]; b0 = nz if len(nz) else b; rings.append([0, yy, float((b0[:, 2].min() + b0[:, 2].max()) / 2), float(np.abs(b[:, 0]).max()), float((b0[:, 2].max() - b0[:, 2].min()) / 2) + .004] if len(b) else [0, yy, 0, .004, .004])
    rings = [[round(a, 4) for a in r[:5]] + ['spine', 'head', 0.0 if r[1] < .795 else 1.0, 0, 0.0] for r in rings]
    head = {'rings': rings, 'mesh': tri(I[~c1 & ~c2], P, Nn), 'scalp': tri(I[c1], P, Nn), 'jaw': tri(I[c2 & ~c1], P, Nn), 'eyes': tri(ie, Pe, n[ue], uvE)}
    json.dump({'mesh': 1, 'grown': ['beard', 'stubble', 'goatee', 'moustache', 'short', 'buzz'], 'head': head}, open(OUT + who + '.json', 'w'), separators=(',', ':')); print({k: len(a['i']) // 3 for k, a in head.items() if k != 'rings'}, 'KB', sum(os.path.getsize(OUT + f) for f in os.listdir(OUT) if f.startswith(who)) // 1024)

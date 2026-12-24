"""v.0560 (GM: "wire up the body top to bottom … make sure everything is mostly seamless"): MakeHuman's person (CC0) brought into our figure's own size and joints.
One mesh, one fit, for heads, body, hands and clothes, so whatever is cut from it joins exactly. Every bone of MakeHuman's skeleton belongs to one of our
parts; each part is moved, turned and sized onto our joints and its own weights blend the parts, so there are no steps between them. Used by build_mh_head3d.py and build_mh_body3d.py."""
import numpy as np, gzip, json, subprocess, tempfile, os
BONES = ['hips', 'spine', 'head', 'armL', 'foreL', 'armR', 'foreR', 'fingL', 'fingR', 'handR', 'handL', 'legL', 'shinL', 'legR', 'shinR']  # the app's order (body3d.json)
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
class Fit:
    def __init__(S, mpfb, sex='male'):
        S.R = mpfb + '/src/mpfb/data/'; V, VT, F, g = [], [], [], ''
        for l in open(S.R + '3dobjs/base.obj'):
            s = l.split()
            if not s: continue
            if s[0] == 'v': V.append([float(x) for x in s[1:4]])
            elif s[0] == 'vt': VT.append([float(x) for x in s[1:3]])
            elif s[0] == 'g': g = s[1]
            elif s[0] == 'f': F.append((g, [tuple(int(x) - 1 for x in q.split('/')[:2]) for q in s[1:]]))
        S.V0, S.VT, S.F = np.array(V), np.array(VT), F; S.body = [f for q, f in F if q == 'body']; S.balls = [f for q, f in F if q in ('helper-l-eye', 'helper-r-eye')]; S.vg = json.load(open(S.R + 'mesh_metadata/basemesh_vertex_groups.json')); S.app = json.load(open('assets/figures/body3d.json'))['bones']
        m = 'macrodetails/'; S.base = {m + f'caucasian-{sex}-young': 1, m + f'universal-{sex}-young-averagemuscle-averageweight': .6, m + f'universal-{sex}-young-maxmuscle-averageweight': .4}
        W = json.load(open(S.R + 'rigs/standard/weights.default.json'))['weights']; S.rig = json.load(open(S.R + 'rigs/standard/rig.default.json')); names = [k for k in W if W[k]]; S.names = names; S.W = np.zeros((len(V), len(names)))
        for j, k in enumerate(names):
            for i, w in W[k]: S.W[i, j] = w
        S.W /= S.W.sum(1, keepdims=True) + 1e-12; S.canon = None; S.sex = sex
    def target(S, n):
        o = np.zeros_like(S.V0)
        for l in gzip.open(S.R + 'targets/' + n + '.target.gz', 'rt'):
            a = l.split()
            if a and l[0] != '#': o[int(a[0])] = [float(x) for x in a[1:4]]
        return o
    def J(S, v, n): return v[np.concatenate([np.arange(a, b + 1) for a, b in S.vg['joint-' + n]])].mean(0)
    def fit(S, mix, curl=(12, 18, 12), thumb=(4, 8, 8)):
        """mix: MakeHuman's face and body options. curl: how far each finger joint bends, in degrees."""
        v = S.V0 + sum(k * S.target(n) for n, k in mix.items()); W, N = S.W, S.names; bj = lambda b: S.J(v, S.rig[b]['head']['cube_name'].replace('joint-', '')) if S.rig[b]['head'].get('cube_name') else v[S.rig[b]['head']['vertex_indices']].mean(0)
        col = lambda *ks: sum(W[:, N.index(k)] for k in ks if k in N)
        def rot(ax, a): ax = ax / np.linalg.norm(ax); c, s = np.cos(a), np.sin(a); x, y, z = ax; K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + s * K + (1 - c) * K @ K
        # fingers first, still on MakeHuman's own hand
        for sd, sg in (('L', 1), ('R', -1)):
            wr = bj('wrist.' + sd); k1 = [bj(f'finger{i}-1.{sd}') for i in (2, 5)]; along = (k1[0] + k1[1]) / 2 - wr; palm = np.cross(k1[1] - k1[0], along) * sg; palm /= np.linalg.norm(palm)
            for f in range(1, 6):
                jt = [bj(f'finger{f}-{i}.{sd}') for i in (1, 2, 3)]; tip = v[np.argsort(-W[:, N.index(f'finger{f}-3.{sd}')] * np.linalg.norm(v - jt[2], axis=1))[:6]].mean(0); d = tip - jt[0]; ax = np.cross(d, palm); M = np.eye(4); out = v.copy()
                if f == 1: ax = np.cross(d, palm * .7 + (k1[1] - k1[0]) / np.linalg.norm(k1[1] - k1[0]) * .7)
                Ms = []
                for i in range(3): R = rot(ax, np.radians((thumb if f == 1 else curl)[i])); A = np.eye(4); A[:3, :3] = R; A[:3, 3] = jt[i] - R @ jt[i]; M = M @ A; Ms.append(M.copy())
                cc = [col(f'finger{f}-{i}.{sd}') for i in (1, 2, 3)]; rest = 1 - sum(cc); out = v * rest[:, None] + sum(c[:, None] * (v @ m_[:3, :3].T + m_[:3, 3]) for c, m_ in zip(cc, Ms)); v = out
        A = {k: np.array(q[1], float) for k, q in S.app.items()}; hv = v[:13380]; T = {}; eyeL = S.J(v, 'l-eye'); mid = np.abs(hv[:, 0]) < .12; crown = hv[:, 1].max(); fr = hv[mid & (hv[:, 1] > S.J(v, 'neck')[1] - .3)]; lz = fr[(fr[:, 1] > eyeL[1] - .75) & (fr[:, 1] < eyeL[1] - .55)][:, 2].max(); chin = fr[fr[:, 2] > lz - .30][:, 1].min(); s = .207 / (crown - chin); sk = hv[hv[:, 1] > eyeL[1] + .4]; cz = (sk[:, 2].min() + sk[:, 2].max()) / 2
        T['head'] = (np.eye(3) * s, np.array([0, 1 - crown * s, -cz * s]))
        hip, sho = bj('upperleg01.L'), bj('upperarm01.L'); ky = (A['armL'][1] - A['legL'][1]) / (sho[1] - hip[1]); kx = .0664; adx = np.array([A['armL'][0] - sho[0] * kx, 0, 0]); tz = v[:13380][(np.abs(hv[:, 0]) < .8) & (np.abs(hv[:, 1] - (sho[1] - 1.2)) < .4)][:, 2]; kz = .0735; T['torso'] = (np.diag([kx * .97, ky, kz]), np.array([0, A['legL'][1] - hip[1] * ky, -.004 - (tz.min() + tz.max()) / 2 * kz])); S.scale = dict(torso=(kx, ky, kz), head=s)
        def limb(a, b, A0, B0, k, roll=None):  # a..b onto A0..B0; k = how thick
            d, D = b - a, B0 - A0; l, L = np.linalg.norm(d), np.linalg.norm(D); d, D = d / l, D / L; c = np.cross(d, D); R = rot(c, np.arctan2(np.linalg.norm(c), d @ D)) if np.linalg.norm(c) > 1e-6 else np.eye(3); St = np.eye(3) * k + (L / l - k) * np.outer(d, d); M = R @ St
            if roll: M = rot(D, roll) @ M
            return M, A0 - M @ a
        for sd, sg in (('L', 1), ('R', -1)):
            a, e, w = bj('upperarm01.' + sd), bj('lowerarm01.' + sd), bj('wrist.' + sd); a0, e0, w0 = A['arm' + sd] - adx * sg, A['fore' + sd] - adx * sg, np.array([.262 * sg, .452, .006]) - adx * sg; S.ax = getattr(S, 'ax', {}); S.ax[sd] = (a0, e0, w0); T['arm' + sd] = limb(a, e, a0, e0, .076)
            kn = [bj(f'finger{i}-1.{sd}') for i in (2, 5)]; pl = np.cross(kn[1] - kn[0], (kn[0] + kn[1]) / 2 - w) * sg; pl /= np.linalg.norm(pl); base = limb(e, w, e0, w0, .069)[0]; D = (w0 - e0) / np.linalg.norm(w0 - e0); n = base @ pl; n -= D * (n @ D); n /= np.linalg.norm(n); want = np.array([-sg * 1.0, 0, -.30]); want -= D * (want @ D); want /= np.linalg.norm(want); r = np.arctan2(np.cross(n, want) @ D, n @ want)
            T['fore' + sd] = limb(e, w, e0, w0, .069, r * .25); T['fore2' + sd] = limb(e, w, e0, w0, .066, r * .7); hb = limb(e, w, e0, w0, 1, r)[0]; hb = hb / np.linalg.norm(hb, axis=0) if 0 else hb
            u, _, vt = np.linalg.svd(hb); hd = (kn[0] + kn[1]) / 2 - w; hd /= np.linalg.norm(hd); Rh = u @ vt; g = Rh @ hd; c = np.cross(g, D); Rh = rot(c, .75 * np.arctan2(np.linalg.norm(c), g @ D)) @ Rh; T['hand' + sd] = (Rh * .050, w0 - Rh @ w * .050)
            h, k, f = bj('upperleg01.' + sd), bj('lowerleg01.' + sd), bj('foot.' + sd); h0, k0, f0 = A['leg' + sd], A['shin' + sd], np.array([.0735 * sg, .062, -.006]); T['leg' + sd] = limb(h, k, h0, k0, .069); T['shin' + sd] = limb(k, f, k0, f0, .067)
            ft = v[:13380][(hv[:, 0] * sg > 0) & (hv[:, 1] < f[1])]; toe = ft[np.argmax(ft[:, 2])]; dx = np.arctan2(toe[0] - f[0], toe[2] - f[2]); Rf = rot(np.array([0, 1., 0]), .10 * sg - dx); kf = .0655; kfy = (f0[1] - .002) / (f[1] - ft[:, 1].min()); Mf = np.diag([kf, kfy, kf]) @ Rf; T['foot' + sd] = (Mf, f0 - Mf @ f)
        G = {}  # which of MakeHuman's bones move with which part
        for k in N:
            b, _, sd = k.partition('.')
            if b.startswith(('finger', 'metacarpal', 'wrist')): p = 'hand' + sd
            elif b == 'lowerarm02': p = 'fore2' + sd
            elif b == 'lowerarm01': p = 'fore' + sd
            elif b.startswith('upperarm'): p = 'arm' + sd
            elif b.startswith('upperleg'): p = 'leg' + sd
            elif b.startswith('lowerleg'): p = 'shin' + sd
            elif b.startswith(('foot', 'toe')): p = 'foot' + sd
            elif b.startswith(('spine', 'pelvis', 'root', 'clavicle', 'shoulder', 'breast')): p = 'torso'
            elif b in ('neck01', 'special01'): p = 'neck'
            else: p = 'head'
            G.setdefault(p, []).append(k)
        P = {p: col(*ks) for p, ks in G.items()}; nk = P.pop('neck'); P['torso'] = P['torso'] + nk * .55; P['head'] = P['head'] + nk * .45; o = np.zeros_like(v)
        for p, w in P.items(): M, t = T[p]; o += w[:, None] * (v @ M.T + t)
        bare = S.W.sum(1) < .5; M, t = T['head']; o[bare] = v[bare] @ M.T + t; o[:, 1] = np.maximum(o[:, 1], np.where(P['footL'] + P['footR'] > .3, .001, -9)); S.P = P; S.T = T; S.crown = crown; return o
    def head(S, mix):  # a head on the one body: the same below the jaw whatever the face
        if S.canon is None: S.canon = S.fit(S.base)
        v = S.fit({**S.base, **mix}); k = smooth(.772, .800, S.canon[:, 1])[:, None]; far = (S.P['torso'] + S.P['head'] < .7)[:, None]; return np.where(far, S.canon, S.canon * (1 - k) + v * k)
    def appW(S, v):  # the app's own bones: the few that matter most at each point
        P = S.P; Q = np.zeros((len(v), len(BONES))); B = BONES.index; t = P['torso']; k = np.clip((v[:, 1] - .44) / .16, 0, 1); Q[:, B('hips')] = t * (1 - k); Q[:, B('spine')] = t * k; hk = np.clip((v[:, 1] - .762) / .035, 0, 1); Q[:, B('spine')] += P['head'] * (1 - hk); Q[:, B('head')] = P['head'] * hk; Q[:, B('spine')] += 0
        for sd in 'LR':
            Q[:, B('arm' + sd)] = P['arm' + sd]; Q[:, B('fore' + sd)] = P['fore' + sd] + P['fore2' + sd]; Q[:, B('leg' + sd)] = P['leg' + sd]; Q[:, B('shin' + sd)] = P['shin' + sd] + P['foot' + sd]; fw = sum(S.W[:, S.names.index(f'finger{f}-{i}.{sd}')] for f in range(2, 6) for i in (1, 2, 3)); Q[:, B('fing' + sd)] = np.minimum(fw, P['hand' + sd]); Q[:, B('fore' + sd)] += P['hand' + sd] - Q[:, B('fing' + sd)]
        # the neck turns a little with the head above the collar
        nk = P['torso'] * smooth(.765, .80, v[:, 1]) * .5; Q[:, B('spine')] -= np.minimum(nk, Q[:, B('spine')]); Q[:, B('head')] += nk; Q = np.maximum(Q, 0); th = np.sort(Q, 1)[:, -3][:, None]; Q = np.where(Q >= th, Q, 0); return Q / Q.sum(1, keepdims=True)
def fan(fs): return np.array([[f[0], f[k], f[k + 1]] for f in fs for k in range(1, len(f) - 1)])
def normals(v, *Is):
    n = np.zeros_like(v)
    for I in Is: c = np.cross(v[I[:, 1]] - v[I[:, 0]], v[I[:, 2]] - v[I[:, 0]]); [np.add.at(n, I[:, k], c) for k in range(3)]
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
AOC = r"""#include <stdio.h>
#include <stdlib.h>
#include <math.h>
int main(int c,char**a){int n,m;FILE*f=fopen(a[1],"rb");if(!fread(&n,4,1,f)||!fread(&m,4,1,f))return 1;float*v=malloc(n*24);int*t=malloc(m*12);if(!fread(v,24,n,f)||!fread(t,12,m,f))return 1;fclose(f);float*o=malloc(n*4),*bc=malloc(m*16);const float L=.11f;
for(int j=0;j<m;j++){float x[3]={0,0,0},r=0;for(int k=0;k<3;k++)for(int d=0;d<3;d++)x[d]+=v[t[j*3+k]*6+d]/3;for(int k=0;k<3;k++){float q=0;for(int d=0;d<3;d++){float e=v[t[j*3+k]*6+d]-x[d];q+=e*e;}if(q>r)r=q;}for(int d=0;d<3;d++)bc[j*4+d]=x[d];bc[j*4+3]=sqrtf(r);}
#pragma omp parallel
{int*near_=malloc(m*4);
#pragma omp for schedule(dynamic,16)
for(int i=0;i<n;i++){float*p=v+i*6,*N=p+3,hit=0,tot=0;int nn=0;for(int j=0;j<m;j++){float*b=bc+j*4,x=b[0]-p[0],y=b[1]-p[1],z=b[2]-p[2],R=b[3]+L;if(x*x+y*y+z*z<R*R&&x*N[0]+y*N[1]+z*N[2]>-b[3])near_[nn++]=j;}
for(int k=0;k<96;k++){float z=1-2*(k+.5f)/96,b=k*2.39996f,s=sqrtf(1-z*z),d[3]={s*cosf(b),z,s*sinf(b)},q=d[0]*N[0]+d[1]*N[1]+d[2]*N[2];if(q<.05f)continue;tot+=q;float O[3]={p[0]+N[0]*.001f,p[1]+N[1]*.001f,p[2]+N[2]*.001f},best=L;
for(int J=0;J<nn;J++){int j=near_[J];float*A=v+t[j*3]*6,*B=v+t[j*3+1]*6,*C=v+t[j*3+2]*6,e[3],g[3],h[3],w[3],r[3];for(int x=0;x<3;x++){e[x]=B[x]-A[x];g[x]=C[x]-A[x];w[x]=O[x]-A[x];}h[0]=d[1]*g[2]-d[2]*g[1];h[1]=d[2]*g[0]-d[0]*g[2];h[2]=d[0]*g[1]-d[1]*g[0];float y=e[0]*h[0]+e[1]*h[1]+e[2]*h[2];if(fabsf(y)<1e-12f)continue;float u=(w[0]*h[0]+w[1]*h[1]+w[2]*h[2])/y;if(u<0||u>1)continue;r[0]=w[1]*e[2]-w[2]*e[1];r[1]=w[2]*e[0]-w[0]*e[2];r[2]=w[0]*e[1]-w[1]*e[0];float V=(d[0]*r[0]+d[1]*r[1]+d[2]*r[2])/y;if(V<0||u+V>1)continue;float T=(g[0]*r[0]+g[1]*r[1]+g[2]*r[2])/y;if(T>.0002f&&T<best)best=T;}hit+=q*(best<L?1-best/L:0);}o[i]=1-hit/tot;}}
f=fopen(a[2],"wb");fwrite(o,4,n,f);return 0;}"""
SLIM = r"""import fs from 'fs';const {MeshoptSimplifier:M}=await import(process.argv[3]+'/node_modules/meshoptimizer/meshopt_simplifier.js');await M.ready;const d=JSON.parse(fs.readFileSync(process.argv[2]));
const [r]=M.simplifyWithAttributes(new Uint32Array(d.idx),new Float32Array(d.pos),3,new Float32Array(d.nor),3,[d.k,d.k,d.k],new Uint8Array(d.lock),d.target*3,.025,['LockBorder']);console.log(JSON.stringify([...r]));"""
TMP = tempfile.mkdtemp(); open(TMP + '/ao.c', 'w').write(AOC); open(TMP + '/slim.mjs', 'w').write(SLIM); subprocess.check_call(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', TMP + '/ao.c', '-o', TMP + '/ao', '-lm'])
def hollows(v, n, I):  # how open each point is to the light, 0-1
    ids = np.unique(I); back = np.zeros(len(v), int); back[ids] = np.arange(len(ids)); open(TMP + '/a', 'wb').write(np.array([len(ids), len(I)], np.int32).tobytes() + np.hstack([v[ids], n[ids]]).astype(np.float32).tobytes() + back[I].astype(np.int32).tobytes()); subprocess.check_call([TMP + '/ao', TMP + '/a', TMP + '/b']); o = np.ones(len(v)); o[ids] = np.fromfile(TMP + '/b', np.float32); return o
def slim(node, pos, nor, idx, target, lock=None, k=.35):  # fewer triangles; open edges stay exactly as they are, so neighbours still meet
    uq, inv = np.unique(idx, return_inverse=True); inv = inv.reshape(-1, 3); lk = np.zeros(len(uq), int) if lock is None else lock[uq].astype(int)
    json.dump(dict(pos=pos[uq].ravel().tolist(), nor=nor[uq].ravel().tolist(), idx=inv.ravel().tolist(), lock=lk.tolist(), target=int(target), k=k), open(TMP + '/s.json', 'w')); return uq[np.array(json.loads(subprocess.check_output(['node', TMP + '/slim.mjs', TMP + '/s.json', node]))).reshape(-1, 3)]
LAT = np.random.RandomState(4).rand(64, 64, 64).astype(np.float32)
def vn(*p):  # smooth noise
    p = np.stack(np.broadcast_arrays(*p), -1); i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f); o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): o = o + (f[..., 0] if a else 1 - f[..., 0]) * (f[..., 1] if b else 1 - f[..., 1]) * (f[..., 2] if c else 1 - f[..., 2]) * LAT[(i[..., 0] + a) & 63, (i[..., 1] + b) & 63, (i[..., 2] + c) & 63]
    return o
SKIN = np.array((214, 160, 126), np.float64); UN = .0092
def mottle(p): f = p / UN; return (1 + .13 * (vn(*(f[..., k] * .38 + 9 for k in range(3))) * .6 + vn(*(f[..., k] * .85 for k in range(3))) * .4 - .5) + .06 * (vn(*(f[..., k] * 2.4 for k in range(3))) - .5))[..., None]
def shade(C, N, ao):  # light worked into the paint, the same on heads and bodies
    up = np.clip(.5 + .5 * (N[..., 1] * .66 + N[..., 2] * .55), 0, 1); shine = np.clip(N[..., 1] * .45 + N[..., 2] * .9, 0, 1) ** 20; sh = .47 + .68 * up + .13 * shine; ho = .16 + .84 * np.clip(ao * 1.12, 0, 1) ** 1.45; return C * sh[..., None] * np.stack([ho ** .70, ho, ho ** 1.1], -1)
def packW(Q):  # the three bones that move a point: [bone, share, bone, share, bone, share]
    o = []
    for q in Q: b = np.argsort(-q)[:3]; w = np.round(q[b] * 100).astype(int); w[0] += 100 - w.sum(); o += [int(x) for p in zip(b, w) for x in p]
    return o

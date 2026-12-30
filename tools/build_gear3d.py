#!/usr/bin/env python3
"""v.0563 (GM: "use existing gear and art to make the gear the characters already have look correct and function in this system"): what crawlers hold, and the party's own hats and extras.
Shapes are lofts (rings along a line) made here, looking like the party's painted sheets; the hand-emblem shield wears the GM's own drawing of it. Held things are made once, upright round the
fist (y up, z ahead of the crawler), for the right hand; the app moves them to each body's grip and mirrors them for the left.
Run from the repo folder, after build_armor3d.py: python tools/build_gear3d.py
Writes assets/bodies/gear/gear.json, one picture a held thing (384x128), extras.webp (256x128), and two hats as head-only armor looks: assets/bodies/armor/SEX-{ball,bush}.json + .webp."""
import os, json, sys, cv2, numpy as np
sys.path.insert(0, os.path.dirname(__file__)); import build_armor3d as BA; from mh_fit import smooth, vn
OUT = 'assets/bodies/gear/'; os.makedirs(OUT, exist_ok=True); PW, PH = 384, 128; G = {}
line = lambda d, r: np.exp(-(d / r) ** 2); rep = lambda x, p: (x / p - np.round(x / p)) * p
# ----- materials: u round, t along, 0-1 (h: how many times taller than wide the piece is) -----
def uv(w, h): return np.meshgrid((np.arange(w * 2) + .5) / (w * 2), (np.arange(h * 2) + .5) / (h * 2))
def lit(hgt, col, k=1.): gy, gx = np.gradient(cv2.GaussianBlur(hgt, (0, 0), .8)); return col * np.clip(1 + k * (gy * 1.1 + gx * .45), .35, 1.7)[..., None]
def rnd(u): return (.82 + .26 * np.cos((u - .5) * 2 * np.pi) * .5 + .10)[..., None]  # a touch rounder than the light alone makes it
def wood(u, t, c=(150, 104, 62), k=1): g = vn(u * 26 + 3, t * 5 * k, 3.); f = vn(u * 70, t * 12 * k, 8.); return np.array(c) * (.74 + .34 * g + .16 * f)[..., None]
def leather(u, t, c=(96, 62, 40), wrap=0): n = vn(u * 20, t * 30, 5.); o = np.array(c) * (.8 + .34 * n)[..., None]; return lit(6 * np.abs(((t * wrap + u) % 1) - .5) ** .5, o) if wrap else o
def steel(u, t, c=(158, 164, 176)): a = (u - .5) * 2 * np.pi; r = .5 + .3 * np.sin(a * 2 + .9) + .14 * np.sin(a * 5 + 2) + .06 * (vn(u * 9, t * 120, 5.) - .5); return np.array(c) * (.66 + .56 * r)[..., None]
def croc(u, t, n=9, c=(82, 104, 56)): p, q = (u * n) % 1 - .5, (t * n * 1.3 + .5 * (np.floor(u * n) % 2)) % 1 - .5; h = np.sqrt(np.clip(.25 - np.maximum(np.abs(p), np.abs(q)) ** 2, 0, 1)); return lit(h * 14, np.array(c) * (.62 + .8 * h + .2 * vn(u * 8, t * 9, 2.))[..., None])
def band(col, t, at, w, c): k = smooth(w, w * .75, np.abs(t - at))[..., None]; return col * (1 - k) + np.array(c) * (.8 + .35 * smooth(w, -w, t - at))[..., None] * k
class Thing:
    def __init__(s, name): s.n, s.img, s.parts, s.x, s.y, s.row = name, np.zeros((PH, PW, 4), np.uint8), [], 0, 0, 0
    def cell(s, w, h):
        if s.x + w > PW: s.x, s.y, s.row = 0, s.y + s.row, 0
        assert s.y + h <= PH, (s.n, 'picture full'); c = (s.x, s.y, w, h); s.x += w; s.row = max(s.row, h); return c
    def paint(s, c, f): u, t = uv(c[2], c[3]); o = f(u, t); o = o if o.shape[2] == 4 else np.dstack([o, np.full(u.shape, 255.)]); s.img[c[1]:c[1] + c[3], c[0]:c[0] + c[2]] = cv2.resize(np.clip(o[..., [2, 1, 0, 3]], 0, 255).astype(np.uint8), (c[2], c[3]), interpolation=cv2.INTER_AREA); return c
    def add(s, P, c, closed=True): BA.CELL['_'] = c; m = BA.sheet(np.array(P, float), '_', lambda p, r: BA.W(spine=1), closed=closed); s.parts.append({'v': m['v'], 'i': m['i']}); return c
    def loft(s, rings, U, V, c, K=8, sq=1., cap=True):  # rings: (middle, half width along U, half width along V)
        th = np.linspace(-np.pi, np.pi, K + 1); f = lambda x: np.sign(x) * np.abs(x) ** sq; R = [(np.array(m, float), a, b) for m, a, b in rings]
        if cap: R = [(R[0][0], 0, 0)] + R + [(R[-1][0], 0, 0)]
        return s.add([[m + np.array(U) * f(np.sin(h)) * a + np.array(V) * f(np.cos(h)) * b for h in th] for m, a, b in R], c)
    def quad(s, a, b, d, e, c): return s.add([[a, b], [d, e]], c, closed=False)
    def done(s, hold): 
        cv2.imwrite(OUT + s.n + '.webp', s.img, [cv2.IMWRITE_WEBP_QUALITY, 92]); v, i = [], []
        for p in s.parts: b = len(v) // 8; v += p['v']; i += [x + b for x in p['i']]
        G[s.n] = {'hold': hold, 'v': [round(float(x), 4) for x in v], 'i': i}; print(s.n, len(i) // 3, 'triangles', flush=True)
X, Y, Z = np.eye(3); up = lambda y, r, r2=None, x=0, z=0: ((x, y, z), r, r2 or r)
def handle(T, y0, y1, r, f): T.loft([up(y0, r), up((y0 + y1) / 2, r * .92), up(y1, r)], X, Z, T.paint(T.cell(24, 64), f), 7)
grip = lambda u, t: leather(u, t, (84, 54, 36), 7)
# ----- melee -----
T = Thing('club'); T.loft([up(-.055, .0125), up(-.045, .0165), up(-.036, .0105), up(.05, .0105), up(.13, .0145), up(.22, .0205), up(.29, .0235), up(.315, .020), up(.322, .010)], X, Z, T.paint(T.cell(96, 128), lambda u, t: band(band(wood(u, t, (164, 112, 62), 1), t, .22, .10, (104, 70, 44)), t, .315, .008, (70, 48, 32)))); T.done('up')
def sword(n, L, w, c, guard, two=0):
    T = Thing(n); g = -.05 - .05 * two; handle(T, g, .034, .0098, grip); T.loft([up(g - .016, .011), up(g - .008, .015), up(g + .002, .010)], X, Z, T.paint(T.cell(24, 24), lambda u, t: steel(u, t, (186, 148, 76))), 7)
    T.loft([((0, .038, -guard), .006, .008), ((0, .036, 0), .010, .009), ((0, .038, guard), .006, .008)], X, Y, T.paint(T.cell(24, 40), lambda u, t: steel(u, t, (186, 148, 76))), 6)
    def bl(u, t): a = np.abs(((u * 2) % 1) - .5) * 2; return np.array(c) * (.80 + .34 * smooth(.72, .8, a) - .24 * line(a, .16) * (t < .8) + .10 * (vn(u * 5, t * 40, 4.) - .5) + .12 * ((u % .5) < .25))[..., None]
    T.loft([up(.044, .0045, w), up(L * .5, .0040, w * .93), up(L * .86, .0034, w * .78), up(L * .95, .0026, w * .46), up(L, .001, .001)], X, Z, T.paint(T.cell(64, 128), bl), 4); T.done('up')
sword('sword', .46, .0185, (186, 192, 204), .055); sword('greatsword', .60, .023, (182, 188, 200), .075, 1); sword('dagger', .24, .0150, (186, 192, 204), .034)
# v.0630 (GM: "id also like to add a rapier instead of reusing the long sword"): a long needle of a blade, thin crossbars, a round steel cup over the hand and a bow curving back to the pommel
T = Thing('rapier'); gold, st_ = lambda u, t: steel(u, t, (186, 148, 76)), lambda u, t: steel(u, t, (176, 182, 194)); handle(T, -.058, .030, .0088, lambda u, t: leather(u, t, (58, 40, 44), 8)); T.loft([up(-.082, .004), up(-.074, .0125), up(-.064, .0125), up(-.056, .007)], X, Z, T.paint(T.cell(24, 24), gold), 8)
T.loft([up(.030, .030), up(.034, .0315), up(.044, .0270), up(.052, .0170), up(.056, .0060)], X, Z, T.paint(T.cell(48, 32), lambda u, t: band(st_(u, t), t, .16, .07, (186, 148, 76))), 14)
gd = T.paint(T.cell(24, 40), gold); T.loft([((0, .030, -.074), .0050, .0050), ((0, .028, -.066), .0030, .0030), ((0, .029, 0), .0040, .0040), ((0, .028, .066), .0030, .0030), ((0, .030, .074), .0050, .0050)], X, Y, gd, 6)
T.loft([((0, .030, .030), .0030, .0030), ((0, .008, .046), .0030, .0030), ((0, -.022, .046), .0030, .0030), ((0, -.052, .030), .0030, .0030), ((0, -.070, .006), .0030, .0030)], X, np.array([0, .4, .92]), gd, 6)
T.loft([up(.050, .0058, .0088), up(.10, .0044, .0074), up(.34, .0034, .0056), up(.52, .0024, .0036), up(.565, .0006, .0006)], X, Z, T.paint(T.cell(32, 128), lambda u, t: np.array((196, 202, 214)) * (.78 + .36 * (np.abs(((u * 2) % 1) - .5) * 2 > .5) - .20 * line(((u * 2) % 1) - .5, .08) * (t < .35) + .10 * ((u % .5) < .25))[..., None]), 4); T.done('up')
T = Thing('axe'); handle(T, -.10, .30, .0105, lambda u, t: band(wood(u, t, (140, 92, 54), 2), t, .74, .06, (92, 60, 40))); T.add([[(x * s_, y, z) for x, y, z in ((0, .305, -.02), (.010, .30, 0), (.012, .27, .012), (.010, .24, 0), (0, .235, -.02), (-.010, .24, 0), (-.012, .27, .012), (-.010, .30, 0), (0, .305, -.02))] for s_ in (1,)] + [[(0, .315, .045), (.007, .31, .045), (.008, .27, .045), (.007, .23, .045), (0, .225, .045), (-.007, .23, .045), (-.008, .27, .045), (-.007, .31, .045), (0, .315, .045)], [(0, .345, .085), (.001, .33, .088), (.001, .27, .102), (.001, .21, .088), (0, .195, .085), (-.001, .21, .088), (-.001, .27, .102), (-.001, .33, .088), (0, .345, .085)]], T.paint(T.cell(64, 64), lambda u, t: steel(u, t, (150, 154, 164)) * (1 + .45 * smooth(.72, .8, t))[..., None])); T.done('up')
T = Thing('hammer'); handle(T, -.10, .27, .0105, lambda u, t: band(wood(u, t, (140, 92, 54), 2), t, .74, .06, (92, 60, 40))); T.loft([((0, .285, -.058), .024, .024), ((0, .285, -.046), .029, .029), ((0, .285, -.034), .024, .024), ((0, .285, .034), .024, .024), ((0, .285, .046), .029, .029), ((0, .285, .058), .024, .024)], X, Y, T.paint(T.cell(64, 64), lambda u, t: steel(u, t, (142, 146, 156))), 8, .6); T.done('up')
T = Thing('spear'); T.loft([up(-.40, .0085), up(0, .0095), up(.40, .0085)], X, Z, T.paint(T.cell(32, 128), lambda u, t: band(band(wood(u, t, (146, 100, 60), 4), t, .5, .06, (84, 54, 36)), t, .97, .025, (150, 60, 50))), 7); T.loft([up(.39, .011), up(.415, .006, .010), up(.45, .005, .022), up(.50, .004, .016), up(.56, .001, .001)], X, Z, T.paint(T.cell(40, 64), steel), 6); T.done('up')
T = Thing('staff'); T.loft([up(-.42, .0100), up(-.2, .0110), up(0, .0100), up(.25, .0115), up(.40, .0135), up(.415, .009)], X, Z, T.paint(T.cell(32, 128), lambda u, t: band(band(band(wood(u, t, (120, 78, 46), 4), t, .5, .07, (84, 54, 36)), t, .03, .03, (160, 164, 172)), t, .97, .03, (160, 164, 172))), 8); T.done('up')
T = Thing('wand'); T.loft([up(-.075, .0080), up(-.066, .0112), up(-.05, .0088), up(.03, .0082), up(.05, .0100), up(.06, .0068), up(.16, .0056), up(.235, .0044)], X, Z, T.paint(T.cell(24, 96), lambda u, t: band(band(wood(u, t, (92, 58, 40), 3), t, .40, .03, (186, 148, 76)), t, .04, .04, (186, 148, 76))), 7); T.loft([up(.232, .004), up(.250, .0115), up(.268, .0105), up(.292, .0015)], X, Z, T.paint(T.cell(32, 32), lambda u, t: np.array((150, 112, 232)) * (.7 + .6 * (((u * 6) % 1) < .5) * .4 + .5 * smooth(.3, .5, t) * (t < .7))[..., None]), 6); T.done('up')  # v.0604
T = Thing('fist'); T.loft([((0, .002, .008), .011, .026), ((0, .002, .022), .012, .031), ((0, .002, .028), .009, .026)], X, Y, T.paint(T.cell(32, 32), steel), 8, .6); T.done('up')
# ----- guns: the grip in the fist, the barrel ahead of it -----
def pistol(n, metal, wd, L=.15, r=.0085, twist=0, jaws=0, brass=(186, 148, 76)):
    T = Thing(n); w_ = T.paint(T.cell(40, 64), lambda u, t: wood(u, t, wd, 1)); T.loft([((0, -.052, -.028), .013, .012), ((0, -.043, -.024), .0165, .015), ((0, -.030, -.016), .011, .011), ((0, .010, -.004), .0105, .012), ((0, .034, .008), .011, .013), ((0, .040, .040), .0105, .010), ((0, .041, .085), .0085, .007)], X, np.array([0, .35, .94]), w_, 8)
    def bar(u, t): o = steel(u, t, metal); o = o * (1 - .45 * smooth(.35, .5, np.abs(((u * 2 + t * 6) % 1) - .5) * 2 * .5 + .25)[..., None]) if twist else o; return band(band(o, t, .04, .035, brass if not twist else metal), t, .97, .03, metal if twist else brass)
    T.loft([((0, .051, .012), r * 1.15, r * 1.15), ((0, .051, L * .5), r, r), ((0, .051, L - .008), r * .95, r * .95), ((0, .051, L), r * 1.2, r * 1.2)], X, Y, T.paint(T.cell(40, 96), bar), 8)
    s_ = T.paint(T.cell(24, 24), lambda u, t: steel(u, t, metal if twist else brass)); T.loft([((.012, .044, -.004), .003, .006), ((.013, .046, .022), .0035, .009), ((.012, .046, .040), .002, .005)], X, Y, s_, 6); T.loft([((.012, .052, .000), .003, .0035), ((.012, .068, -.007), .003, .004), ((.012, .072, .003), .002, .003)], X, Z, s_, 5); T.loft([((.012, .054, .020), .002, .004), ((.012, .068, .017), .003, .005)], X, Z, s_, 5)  # the lock: plate, hammer, frizzen
    if jaws:  # a croc's head for a muzzle
        def skin(u, t): o = croc(u, t, 7); return band(o, t, .02, .03, brass)
        hd = T.paint(T.cell(64, 96), skin); jw = T.paint(T.cell(48, 96), lambda u, t: croc(u, t, 6, (112, 136, 66))); te = T.paint(T.cell(48, 24), lambda u, t: np.dstack([np.full(u.shape + (3,), 236.) * np.array([1, .97, .86]) * (.75 + .25 * t)[..., None], 255. * (t < 1 - np.abs(((u * 7) % 1) - .5) * 2)]))
        z = L - .035; T.loft([((0, .052, z), .012, .012), ((0, .056, z + .018), .018, .0155), ((0, .058, z + .034), .0185, .013), ((0, .057, z + .055), .013, .0075), ((0, .0575, z + .082), .012, .0065), ((0, .057, z + .092), .008, .004)], X, Y, hd, 9); T.loft([((0, .045, z + .010), .011, .006), ((0, .038, z + .034), .0155, .0055), ((0, .029, z + .058), .0115, .0045), ((0, .021, z + .082), .009, .0035)], X, Y, jw, 8)
        for sg in (1, -1): T.loft([((sg * .011, .070, z + .028), .005, .005), ((sg * .011, .076, z + .030), .0035, .0035)], X, Z, T.paint(T.cell(12, 12), lambda u, t: np.ones(u.shape + (3,)) * np.array([222, 178, 60]) * (.3 + .7 * (np.abs(u - .5) > .1))[..., None]), 5)
        for sg in (1, -1): T.quad((sg * .0145, .049, z + .034), (sg * .0095, .053, z + .088), (sg * .0140, .038, z + .036), (sg * .0092, .0425, z + .088), te); T.quad((sg * .0125, .0365, z + .040), (sg * .0075, .024, z + .080), (sg * .0125, .0465, z + .040), (sg * .0075, .0335, z + .080), te)
    T.done('gun')
pistol('pistol', (150, 142, 128), (122, 78, 46)); pistol('gator', (170, 174, 182), (176, 122, 64), .135, jaws=1); pistol('deathroll', (98, 104, 118), (86, 56, 40), .185, .0092, twist=1)
T = Thing('rifle'); T.loft([((0, -.012, -.150), .010, .032), ((0, .004, -.130), .011, .034), ((0, .024, -.050), .010, .016), ((0, .034, .010), .011, .014), ((0, .038, .100), .010, .011), ((0, .040, .230), .008, .008)], X, Y, T.paint(T.cell(48, 128), lambda u, t: wood(u, t, (128, 82, 48), 2)), 8, .8); T.loft([((0, .054, .02), .0085, .0085), ((0, .054, .36), .0075, .0075)], X, Y, T.paint(T.cell(32, 128), lambda u, t: steel(u, t, (112, 116, 126))), 8); T.loft([((0, -.030, -.004), .008, .009), ((0, .022, .006), .009, .011)], X, Z, T.paint(T.cell(24, 32), lambda u, t: wood(u, t, (110, 70, 42))), 6); T.done('gun')
T = Thing('crossbow'); T.loft([((0, .030, -.120), .009, .022), ((0, .034, -.04), .010, .013), ((0, .040, .05), .011, .011), ((0, .042, .160), .010, .010)], X, Y, T.paint(T.cell(48, 96), lambda u, t: wood(u, t, (122, 78, 46), 2)), 8, .75); T.loft([((0, -.030, -.004), .008, .009), ((0, .026, .004), .009, .011)], X, Z, T.paint(T.cell(24, 32), lambda u, t: wood(u, t, (110, 70, 42))), 6); T.loft([((-.150, .046, .090), .004, .007), ((-.085, .046, .138), .006, .009), ((0, .046, .156), .008, .011), ((.085, .046, .138), .006, .009), ((.150, .046, .090), .004, .007)], Z, Y, T.paint(T.cell(24, 96), steel), 6)
st = T.paint(T.cell(8, 8), lambda u, t: np.full(u.shape + (3,), 214.)); T.loft([((-.148, .048, .090), .0016, .0016), ((0, .050, .010), .0016, .0016), ((.148, .048, .090), .0016, .0016)], Z, Y, st, 3, cap=False); T.done('gun')
# ----- the bow, as on Donny's sheet: a dark recurve, pale wraps at the grip, a coil of fuse cord under it -----
T = Thing('bow'); ts = np.linspace(-1, 1, 15); f = lambda q: (.40 * q, -.095 * abs(q) ** 1.7 + .055 * max(0, abs(q) - .78) / .22); pts = [(f(q), .0042 + .0062 * (1 - abs(q)) ** .6 + .002 * (abs(q) < .1)) for q in ts]
T.loft([((0, y, z), r * 1.15, r) for (y, z), r in pts], X, Z, T.paint(T.cell(48, 128), lambda u, t: band(band(band(band(wood(u, t, (124, 74, 44), 3), t, .5, .062, (206, 188, 152)), t, .5, .028, (96, 62, 40)), t, .02, .02, (60, 38, 26)), t, .98, .02, (60, 38, 26))), 7)
(y0, z0), (y1, z1) = pts[0][0], pts[-1][0]; T.loft([((0, y0 + .006, z0), .0015, .0015), ((0, 0, z0 - .002), .0015, .0015), ((0, y1 - .006, z1), .0015, .0015)], X, Z, T.paint(T.cell(8, 8), lambda u, t: np.full(u.shape + (3,), 210.)), 3, cap=False)
fu = T.paint(T.cell(24, 24), lambda u, t: leather(u, t, (196, 176, 134), 5))
for a, r in ((0, .024), (.5, .019)): th = np.linspace(0, 2 * np.pi, 9); T.add([[np.array([np.sin(q) * (r + .0026 * np.cos(h)) * np.cos(a) + .010, -.085 - r + np.cos(q) * (r + .0026 * np.cos(h)), .002 + .0026 * np.sin(h) + np.sin(q) * r * np.sin(a)]) for h in np.linspace(-np.pi, np.pi, 5)] for q in th], fu)
T.done('bow')
# ----- shields: a dished disc held by a grip behind the boss; faces ahead (z) -----
def shield(n, front, R=.142):
    T = Thing(n); c = T.cell(128, 128); T.img[:, c[0]:c[0] + 128] = front; K = 24; th = np.linspace(-np.pi, np.pi, K + 1); rows = [(0, .040), (.012, .0385), (.024, .031), (.030, .021), (.034, .0195), (.080, .016), (R - .018, .009), (R - .016, .012), (R - .004, .009), (R, .003)]; vs, idx = [], []
    P = np.array([[[np.sin(h) * r, np.cos(h) * r, z + .012] for h in th] for r, z in rows]); m = BA.sheet(P, '_' if '_' in BA.CELL else BA.CELL.setdefault('_', c) and '_', lambda p, r: BA.W(spine=1)); v = np.array(m['v']).reshape(-1, 8); v[:, 6] = c[0] + 64 - v[:, 0] / R * 62.5; v[:, 7] = c[1] + 64 - v[:, 1] / R * 62.5
    if v[:, 5].mean() < 0: v[:, 3:6] *= -1
    T.parts.append({'v': v.ravel().tolist(), 'i': m['i']}); bk = T.paint(T.cell(64, 64), lambda u, t: wood(t, u, (112, 76, 46)) * (1 - .5 * line(rep(u, .2), .008))[..., None]); B = np.array([[[np.sin(h) * r, np.cos(h) * r, z] for h in th[::2]] for r, z in ((0, .012), (R - .006, .012))]); BA.CELL['_'] = bk; m = BA.sheet(B, '_', lambda p, r: BA.W(spine=1)); v = np.array(m['v']).reshape(-1, 8); v[:, 6] = bk[0] + 32 + v[:, 0] / R * 30; v[:, 7] = bk[1] + 32 - v[:, 1] / R * 30; v[:, 3:6] = [0, 0, -1]; T.parts.append({'v': v.ravel().tolist(), 'i': m['i']})
    T.loft([((0, -.045, .010), .005, .005), ((0, -.035, 0), .006, .006), ((0, .035, 0), .006, .006), ((0, .045, .010), .005, .005)], X, Z, T.paint(T.cell(16, 32), grip), 6); T.done('shield')
S = cv2.imread('assets/skin/source/gemini-alyssa-v2.webp'); s_ = 1344 / 2000; r0 = 109; sh = S[int(180 * s_) + r0:int(335 * s_) + r0, int(1505 * s_):int(1670 * s_)]; cx, cy, rr = 330 / 6, 316 / 6, 284 / 6; M = np.float32([[rr / 63, 0, cx - 64 * rr / 63], [0, rr / 63, cy - 64 * rr / 63]]); hand = cv2.warpAffine(sh, M, (128, 128), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP); hand = cv2.addWeighted(hand, 1.5, cv2.GaussianBlur(hand, (0, 0), 1.2), -.5, 0); u, t = np.meshgrid((np.arange(128) + .5) / 64 - 1, (np.arange(128) + .5) / 64 - 1); q = np.hypot(u, t)
rim = (q > .955)[..., None]; hand = np.where(rim, np.array([120, 116, 112], np.uint8), hand); shield('handshield', np.dstack([hand, np.full((128, 128), 255, np.uint8)]).astype(np.uint8))
u2, t2 = np.meshgrid((np.arange(256) + .5) / 128 - 1, (np.arange(256) + .5) / 128 - 1); q = np.hypot(u2, t2); a = np.arctan2(u2, -t2); o = wood(u2 * .5 + .5, t2 * .3, (128, 58, 46)); o *= (1 - .5 * line(rep(u2, .27), .012))[..., None]; k = np.maximum(smooth(.085, .075, np.abs(u2)), smooth(.085, .075, np.abs(t2))) * (q < .9); mt = np.array([150, 154, 164.]) * (.85 + .25 * vn(u2 * 9, t2 * 9, 3.) - .3 * t2 * (q > .8))[..., None]; k = np.maximum(k, smooth(.845, .86, q)); k = np.maximum(k, smooth(.26, .25, q)); o = o * (1 - k[..., None]) + mt * k[..., None]; o *= (1 + .5 * line(np.hypot(u2 + .06, t2 + .08), .10) - .45 * line(q - .265, .02) - .4 * line(q - .84, .02))[..., None]; rv = np.min([np.hypot(u2 - .92 * np.sin(z), t2 - .92 * np.cos(z)) for z in np.arange(8) * np.pi / 4], 0); o *= (1 - .5 * line(rv - .035, .012) + .3 * (rv < .025))[..., None]
shield('shield', cv2.resize(np.dstack([np.clip(o[..., ::-1], 0, 255), np.full(q.shape, 255.)]).astype(np.uint8), (128, 128), interpolation=cv2.INTER_AREA))
# ----- worn extras (extras.webp, 256x128): eye patch (shaped to each face in the app), bandolier, quiver -----
E = Thing('extras'); E.img = np.zeros((128, 256, 4), np.uint8); PW = 256; pc = E.paint(E.cell(40, 40), lambda u, t: leather(u, t, (40, 36, 36)) * (1 - .35 * line(np.hypot(u - .5, t - .5) - .40, .035))[..., None])
def bando(u, t):  # rounds in loops on croc skin; t runs round the body, u across the strap
    o = croc(u, t * 5, 4, (84, 88, 48)); ed = smooth(.40, .43, np.abs(u - .5)); o *= (1 - .45 * ed)[..., None]; p = 25; x = (t * p) % 1 - .5; on = (np.abs(u - .5) < .34) & (t > .10) & (t < .90); b = np.sqrt(np.clip(1 - (x / .40) ** 2, 0, 1)); k = (b * on)[..., None]; tip = (u - .5) > .20; cc = np.where(tip[..., None], np.array([186, 108, 66]), np.array([202, 164, 84])); o = np.where(k > .05, cc * (.35 + .75 * k), o); lp = (np.abs(u - .47) < .09) & on; return np.where(lp[..., None], np.array([92, 82, 44]) * (.6 + .5 * b)[..., None], o)
sc = E.cell(40, 88) if 0 else (40, 0, 48, 128); E.paint(sc, bando); qc = E.paint((88, 0, 64, 128), lambda u, t: band(band(band(leather(u, t, (118, 72, 46)), t, .05, .05, (84, 52, 34)), t, .60, .035, (84, 52, 34)), t, .96, .05, (84, 52, 34))); ac = E.paint((152, 0, 40, 128), lambda u, t: np.dstack([np.where((np.abs(u - .5) < .07)[..., None], np.array([150, 116, 76.]), np.array([206, 196, 172.]) * (.72 + .4 * np.abs(np.sin(t * 60 + np.abs(u - .5) * 14)))[..., None]), 255. * ((np.abs(u - .5) < .07) | ((t > .10) & (t < .78) & (np.abs(u - .5) < .46 * smooth(.08, .20, t))))])); dc = E.paint((192, 0, 32, 64), lambda u, t: band(np.array([190, 44, 38.]) * (.8 + .3 * vn(u * 5, t * 6, 2.))[..., None], t, .5, .10, (206, 190, 150))); E.paint((0, 40, 40, 16), lambda u, t: leather(u, t, (44, 40, 40)))
CL = [np.array(json.load(open(f'assets/bodies/clothes/{x}-{n}.json'))['top']['v']).reshape(-1, 8)[:, :3] for x in ('male', 'female') for n in ('tshirt', 'shirt')]; out = {}
for x, L in (('male', CL[:2]), ('female', CL[2:])):
    V = np.vstack(L); hi, lo = np.array([.078, .782, -.004]), np.array([-.118, .505, 0]); c = (hi + lo) / 2; A = (hi - lo) / np.linalg.norm(hi - lo); N = np.cross(A, Z); q = V - c; d = q @ N; pa, pz = q @ A, q @ Z; th = np.linspace(-np.pi, np.pi, 33); rows = []
    for s in (-.021, -.012, .012, .021):
        r = []
        for h in th: a_ = np.arctan2(pa, pz); i = (np.abs(d - s) < .022) & (np.abs((a_ - h + np.pi) % (2 * np.pi) - np.pi) < .24); r.append(np.hypot(pa, pz)[i].max() if i.any() else np.nan)
        r = np.array(r); r = np.interp(th, th[~np.isnan(r)], r[~np.isnan(r)]); 
        for _ in range(2): e = np.r_[r[-2], r, r[1]]; r = np.maximum((e[:-2] + 2 * e[1:-1] + e[2:]) / 4, r * .985)
        rows.append([c + N * s + (A * np.sin(h) + Z * np.cos(h)) * (k + (.0065 if abs(s) < .02 else .003)) for h, k in zip(th, r)])
    P = np.array(rows).transpose(1, 0, 2); BA.CELL['_'] = sc; m = BA.sheet(P, '_', lambda p, r: BA.W(spine=1 if p[1] > .56 else .5, hips=0 if p[1] > .56 else .5), closed=False); v = np.array(m['v']).reshape(-1, 8); ctr = np.array([-.01, 0, 0])
    if (v[:, 3:6] * (v[:, :3] - c)).sum() < 0: v[:, 3:6] *= -1; m['i'] = np.array(m['i']).reshape(-1, 3)[:, ::-1].ravel().tolist()
    out[x] = {'v': [round(float(z), 4) for z in v.ravel()], 'w': m['w'], 'i': m['i']}
Q = Thing('quiver'); top, bot = np.array([-.082, .815, -.158]), np.array([.045, .575, -.150]); D = (top - bot) / np.linalg.norm(top - bot); U = np.cross(D, Z); U /= np.linalg.norm(U); V_ = np.cross(U, D); Q.loft([(bot, .024, .021), (bot + D * .015, .029, .025), (top - D * .02, .031, .027), (top, .033, .029)], U, V_, qc, 10, cap=False); Q.loft([(bot, .024, .021), (bot - D * .002, .001, .001)], U, V_, qc, 10, cap=False)
for i, (a, b) in enumerate(((-.016, -.008), (.002, -.013), (.017, -.004), (-.010, .010), (.010, .011))):
    p = top + U * a + V_ * b - D * .05; e = top + U * a * 1.5 + V_ * b * 1.5 + D * (.085 + .012 * (i % 3)); w = .0115
    for ax in (U, V_): Q.quad(e - ax * w, e + ax * w, p - ax * w, p + ax * w, ac)
Q.loft([(bot + D * .06 - V_ * .030 * np.sign(V_ @ Z), .0085, .0085), (bot + D * .15 - V_ * .033 * np.sign(V_ @ Z), .0085, .0085)], U, V_, dc, 7)
v, i = [], []
for p in Q.parts: b = len(v) // 8; v += p['v']; i += [z + b for z in p['i']]
cv2.imwrite(OUT + 'extras.webp', E.img, [cv2.IMWRITE_WEBP_QUALITY, 92]); json.dump({'held': G, 'sash': out, 'quiver': {'v': [round(float(z), 4) for z in v], 'i': i}}, open(OUT + 'gear.json', 'w'), separators=(',', ':')); print('quiver', len(i) // 3, 'sash', len(out['male']['i']) // 3, os.path.getsize(OUT + 'gear.json') // 1024, 'KB')
# ----- hats: head-only looks beside cloth, leather, mail and plate; sized to the largest head like the helms -----
hw = lambda p, r: BA.W(head=1)
def hat(n, paint):
    big = np.zeros((896, 1024, 4), np.uint8); H = {}
    paint(big, H); cv2.imwrite(f'{BA.OUT}{n}.webp', big, [cv2.IMWRITE_WEBP_QUALITY, 92]); [json.dump({'head': H}, open(f'{BA.OUT}{x}-{n}.json', 'w'), separators=(',', ':')) for x in ('male', 'female')]; print(n, sum(len(m['i']) // 3 for m in H.values()), 'triangles')
def put(big, c, rgb, al=None): im = np.dstack([np.clip(rgb[..., ::-1], 0, 255), np.full(rgb.shape[:2], 255.) if al is None else al * 255]).astype(np.uint8); big[c[1]:c[1] + c[3], c[0]:c[0] + c[2]] = cv2.resize(im, (c[2], c[3]), interpolation=cv2.INTER_AREA)
def ball(big, H):  # Alyssa's batting helmet
    c, c2 = (576, 0, 448, 190), (576, 192, 224, 62); BA.CELL['head'] = c; BA.CELL['_'] = c2; g, th = BA.helmGrid('leather', np.zeros((1, 3))); ctr = np.array([0, .915, -.004]); g = ctr + (g - ctr) * 1.035; d, P = BA.openFace('leather', g); h_, w_ = d.shape; u = (np.linspace(0, 1, w_)[None] * 2 - 1) * np.pi * np.ones((h_, 1)); a = np.abs(u); y = P[..., 1]; low = np.interp(a, [0, 1.0, 1.25, 1.75, 2.05, np.pi], [.935, .905, .862, .858, .889, .884]); d = np.minimum((a - np.interp(y, [.86, .90, .94], [1.22, 1.10, .92])) * .10 * 1., 9); d = np.where(y > .936, np.maximum(d, (y - .936)), d); d = np.minimum(d, y - low)
    def keep(r, k, R=g.shape[0], K=g.shape[1]): return (d[int(r / (R - 1) * (h_ - 1)):int((r + 1) / (R - 1) * (h_ - 1)) + 1, int(k / (K - 1) * (w_ - 1)):int((k + 1) / (K - 1) * (w_ - 1)) + 1] > -.001).any()
    H['shell'] = BA.sheet(g, 'head', hw, keep=keep); col = np.array([38, 52, 88.]) * (.92 + .10 * vn(u * 3, y * 60, 2.))[..., None]; col *= (1 + .55 * smooth(.93, 1.02, y))[..., None]; col += 85 * (line(np.hypot((a - .75) * .8, (y - .985) / .030), .55) * .55)[..., None]
    for z in (.45, 1.25): k = line(a - z - (y - .98) * 3, .045) * smooth(.955, .965, y) * smooth(1.004, .996, y); col = col * (1 - .8 * k[..., None])
    ear = np.hypot((a - 1.62) * .115, y - .888); col = col * (1 - .85 * smooth(.0125, .010, ear))[..., None] * (1 - .3 * line(ear - .015, .003))[..., None]; col = col * (1 - .4 * line(d - .0015, .002))[..., None]; put(big, c, col, smooth(-.0008, .0006, d))
    t = np.linspace(-1.02, 1.02, 13); rim = lambda z: np.array([np.interp(z, th, g[6][:, k]) * .5 + np.interp(z, th, g[5][:, k]) * .5 for k in range(3)]); rows = []
    for s in (0, .35, .7, 1): rows.append([(lambda p, o: [p[0] * (1 + .10 * s * o), .944 - .006 * s - .010 * s * (1 - o), p[2] + .058 * s * o])(rim(z), np.cos(z / 1.02 * np.pi / 2) ** .55) for z in t])
    H['peak'] = BA.sheet(np.array(rows), '_', hw, closed=False); u, t_ = uv(224, 62); put(big, c2, np.array([40, 55, 92.]) * (1.0 + .25 * line(t_ - .4, .25) - .45 * smooth(.93, 1, t_))[..., None])
def bush(big, H):  # Frank's hat: a pinched crown, a wide brim turned up at the sides, croc teeth in the band
    c, c2 = (576, 0, 448, 150), (576, 150, 448, 104); BA.CELL['head'] = c; BA.CELL['_'] = c2; g, th = BA.helmGrid('leather', np.zeros((1, 3))); b = g[6].copy(); sn, cs = np.sin(th), np.cos(th); by = .936 + .004 * np.cos(2 * th) * 0 - .004 * cs; mid = np.array([0, 0, -.004]); R = lambda k, y: np.stack([b[:, 0] * k, y, (b[:, 2] - mid[2]) * k + mid[2]], 1); dent = lambda P, q: P - np.array([0, 1, 0]) * (q * np.exp(-(P[:, 0:1] / .022) ** 2))
    rows = [R(1.0, by), R(.985, by + .020), R(.94, by + .050), R(.86, by + .080), dent(R(.74, by + .092), .010), dent(R(.42, by + .092), .017), dent(R(0, by + .088), .015)]; pinch = lambda P: P * np.stack([1 - .10 * np.clip(cs, 0, 1) ** 2, np.ones_like(cs), np.ones_like(cs)], 1); rows = rows[:2] + [pinch(P) for P in rows[2:]]; H['crown'] = BA.sheet(np.array(rows), 'head', hw)
    br = []
    for s in (0, .3, .65, .93, 1): k = 1 + s * .72; y = by - .003 + s ** 1.6 * (.034 * sn ** 2 - .014 * cs ** 2) ; br.append(R(k * (1 if s else .99), y))
    H['brim'] = BA.sheet(np.array(br), '_', hw)
    u, t = uv(448, 150); a = (u - .5) * .74; felt = lambda u, t: np.array([128, 88, 56.]) * (.80 + .26 * vn(u * 24, t * 10, 3.) + .10 * vn(u * 120, t * 50, 6.))[..., None]; o = felt(u, t); k = smooth(.030, .045, t) * smooth(.255, .240, t); o = o * (1 - k[..., None]) + np.array([70, 44, 30.]) * (.85 + .3 * vn(u * 60, t * 20, 4.))[..., None] * k[..., None]; x = rep(a, .037); fr = np.abs(a) < .26; tw = .0062 * np.clip((.235 - t) / .165, 0, 1) ** .7; tooth = smooth(tw + .0008, tw - .0008, np.abs(x)) * (t > .06) * (t < .235) * fr; o = o * (1 - .5 * line(np.abs(x) - tw - .001, .0016) * (t > .055) * (t < .24) * fr)[..., None]; o = o * (1 - tooth[..., None]) + np.array([236, 226, 198.]) * (1 - .25 * np.abs(x) / .005)[..., None] * tooth[..., None]; o *= (1 - .3 * smooth(.6, .95, t))[..., None]; put(big, c, o)
    u, t = uv(448, 104); o = felt(u, t) * (1 - .35 * smooth(.12, 0, t) - .3 * smooth(.93, .97, t) + .15 * line(t - .7, .2))[..., None]; put(big, c2, o)
hat('ball', ball); hat('bush', bush)
# ----- Frank's shirt: the plaid shirt's shape and folds, with palm leaves on cream instead -----
q = cv2.imread('assets/bodies/clothes/shirt.webp', cv2.IMREAD_UNCHANGED); h_, w_ = q.shape[:2]; lum = cv2.GaussianBlur(q[..., :3].mean(2), (0, 0), 9); lum = np.clip(lum / np.median(lum), .72, 1.18); k = 3; im = np.full((h_ * k, w_ * k, 3), (196, 220, 228), np.uint8); rs = np.random.RandomState(4); px = []
for _ in range(600):
    x, y = rs.uniform(0, w_), rs.uniform(0, h_)
    if any((x - a) ** 2 + (y - b) ** 2 < 47 ** 2 for a, b in px): continue
    px.append((x, y)); a = rs.uniform(0, 6.28); s = rs.uniform(33, 42) * k; col = [(92, 142, 74), (104, 168, 112), (70, 118, 62), (128, 186, 140)][len(px) % 4]; dk = tuple(int(c * .72) for c in col); d, n = np.array([np.cos(a), np.sin(a)]), np.array([-np.sin(a), np.cos(a)]); c = np.array([x, y]) * k
    if len(px) % 2:  # a split leaf
        P = []; ts = np.linspace(0, 1, 9)
        for sg in (1, -1):
            e = [c + d * s * (t - .5) * 1.25 + n * sg * s * .52 * np.sin(np.pi * t ** .8) * (1 if j % 2 else .52) for j, t in enumerate(ts)]; P += e if sg > 0 else e[::-1]
        cv2.fillPoly(im, [np.array(P, np.int32)], col, cv2.LINE_AA)
    else:  # a palm frond
        for t in np.linspace(.05, .95, 9):
            for sg in (1, -1): b = c + d * s * (t - .5) * 1.3; e = b + (n * sg * .75 + d * .55) * s * .55 * np.sin(np.pi * (t * .8 + .15)); cv2.line(im, tuple(int(z) for z in b), tuple(int(z) for z in e), col, 2 * k, cv2.LINE_AA)
    cv2.line(im, tuple(int(z) for z in c - d * s * .62), tuple(int(z) for z in c + d * s * .55), dk, k, cv2.LINE_AA)
im = cv2.resize(im, (w_, h_), interpolation=cv2.INTER_AREA).astype(float) * lum[..., None]; im[:, 255:258] *= .72; [cv2.circle(im, (256, y), 2, (70, 96, 120), -1, cv2.LINE_AA) for y in range(56, 240, 34)]; cv2.imwrite('assets/bodies/clothes/hawaiian.webp', np.dstack([np.clip(im, 0, 255), q[..., 3]]).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 92])

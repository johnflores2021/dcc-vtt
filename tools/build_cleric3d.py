#!/usr/bin/env python3
"""v.0637 (GM: "starting equipment 1h mace and a libram in there off hand should present in game like an open book"): the Cleric's two things, made like the rest of the held gear (build_gear3d.py; run this after it, from the repo folder).
Adds `mace` and `libram` to assets/bodies/gear/gear.json and writes their pictures. The libram lies open on the palm, tipped toward whoever holds it."""
import json, os
src = open(os.path.join(os.path.dirname(__file__), 'build_gear3d.py')).read(); __file__ = os.path.abspath(__file__); exec(src[:src.index('# ----- melee -----')])  # the same tools
gold, stl = lambda u, t: steel(u, t, (196, 158, 78)), lambda u, t: steel(u, t, (168, 174, 186))
# ----- the mace: a wrapped grip, a steel shaft, six flanges and a gilt knob -----
T = Thing('mace'); handle(T, -.075, .035, .0105, lambda u, t: leather(u, t, (92, 52, 40), 7)); g_ = T.paint(T.cell(24, 24), gold); T.loft([up(-.098, .006), up(-.090, .0150), up(-.080, .0150), up(-.073, .009)], X, Z, g_, 8); T.loft([up(.034, .013), up(.042, .016), up(.050, .011)], X, Z, g_, 8)
s_ = T.paint(T.cell(24, 64), stl); T.loft([up(.045, .0085), up(.14, .0080), up(.215, .0095)], X, Z, s_, 8); T.loft([up(.205, .012), up(.222, .021), up(.262, .025), up(.300, .021), up(.312, .012)], X, Z, s_, 10); T.loft([up(.308, .008), up(.322, .0135), up(.336, .010), up(.346, .003)], X, Z, g_, 8); T.loft([up(.196, .012), up(.204, .017), up(.212, .012)], X, Z, g_, 8)
f_ = T.paint(T.cell(32, 48), lambda u, t: stl(u, t) * (1 + .35 * line(np.abs(((u * 2) % 1) - .5) - .5, .1))[..., None])
for k in range(6):
    a = k * np.pi / 3; r, q = np.array([np.sin(a), 0, np.cos(a)]), np.array([np.cos(a), 0, -np.sin(a)]); T.loft([(r * m + Y * y, w, .0042) for y, m, w in ((.210, .016, .004), (.228, .026, .014), (.258, .034, .020), (.284, .032, .019), (.300, .022, .010), (.308, .016, .004))], r, q, f_, 6, .8)
T.done('up')
# ----- the libram -----
A = .72; EV, NV, C = np.array([0, np.sin(A), np.cos(A)]), np.array([0, np.cos(A), -np.sin(A)]), np.array([0, .046, .012]); W, H = .150, .108; T = Thing('libram'); lift = lambda x: .20 * x
def block(xs, tops, lows, h, c, sg):  # a slab across x with this top and underside, h long each way
    top = [(x, a) for x, a in zip(xs, tops)]; bot = [(x, a) for x, a in zip(xs, lows)][::-1]; L = top + bot + top[:1]; mid = (np.mean(xs), np.mean([*tops, *lows])); P = lambda x, n, v: C + X * sg * x + NV * n + EV * v
    T.add([[P(*mid, -h)] * len(L)] + [[P(x, n, v) for x, n in L] for v in (-h, -h * .5, 0, h * .5, h)] + [[P(*mid, h)] * len(L)], c); return len(L)
def cover(u, t):  # the underside is what the world sees: dark red leather, a gilt frame and a sun
    q = np.clip((u - .43) / .43, 0, 1); o = leather(u * 3, t * 2, (128, 34, 36)); d = np.minimum(np.minimum(q, 1 - q) * 1.35, np.minimum(t, 1 - t) * 1.6); k = np.maximum(line(d - .13, .028), smooth(.17, .13, np.hypot((q - .5) * 1.35, (t - .5) * 1.6)))
    an = np.arctan2(t - .5, (q - .5) * .85); rr = np.hypot((q - .5) * 1.35, (t - .5) * 1.6); k = np.maximum(k, smooth(.36, .33, rr) * smooth(.17, .20, rr) * (np.cos(an * 8) > .45)); k = np.maximum(k, smooth(.05, .03, np.minimum(q, 1 - q) * 1.35) * smooth(.24, .2, np.minimum(t, 1 - t) * 1.6)); return o * (1 - k[..., None]) + np.array([214, 172, 84.]) * (.75 + .4 * vn(u * 20, t * 20, 5.))[..., None] * k[..., None]
def page(seed, first):  # u: across the page from the spine, then its cut edge and underside. t: from the reader up
    rs = np.random.RandomState(seed); ends = rs.uniform(.72, .93, 40); ends[::7] = .5
    def f(u, t):
        x = u / .64; y = 1 - t; o = np.array([236, 220, 180.]) * (.86 + .12 * vn(u * 14, t * 9, 4.) + .10 * np.clip(x * 5, 0, 1))[..., None]; o = o * (1 - .28 * smooth(.10, 0, x) - .14 * smooth(.90, 1, x))[..., None]
        n = np.floor(y * 15).astype(int); row = np.abs((y * 15) % 1 - .5) < .20; col = (x > .12) & (x < ends[np.clip(n, 0, 39)]) & (y > .11) & (y < .90); word = np.sin(x * 60 + n * 2.3) + np.sin(x * 97 + n) > -.9
        if first: col &= ~((x < .40) & (y < .40))
        o = np.where((row & col & word)[..., None], o * .42 + np.array([20, 8, 6]), o)
        if first: b = np.maximum(np.abs(x - .25) / .115, np.abs(y - .25) / .115); o = np.where((b < 1)[..., None], np.array([170, 38, 40.]), o); o = np.where((np.abs(b - 1.02) < .13)[..., None], np.array([222, 178, 78.]), o); o = np.where(((b < .8) & (np.minimum(np.abs(x - .25), np.abs(y - .25)) < .026))[..., None], np.array([240, 206, 110.]), o)
        e = x >= 1; return np.where(e[..., None], np.array([222, 200, 152.]) * (.78 + .22 * (np.sin(t * 6 + u * 260) > 0))[..., None], o)
    return f
cv, pg = T.paint(T.cell(96, 96), cover), [T.paint(T.cell(136, 112), page(3, True)), T.paint(T.cell(136, 112), page(8, False))]; xs = np.linspace(.003, W, 4); px = np.array([.002, .008, .018, .034, .056, .080, .106, .134])
for i, sg in enumerate((1, -1)):
    block(xs, [lift(x) + .004 for x in xs], [lift(x) - .004 for x in xs], H, cv, sg); block(px, [lift(x) + .005 + .030 * (1 - np.exp(-x / .011)) * (1 - .62 * x / .134) for x in px], [lift(x) + .0045 for x in px], H * .93, pg[i], sg)
r_ = T.paint(T.cell(16, 40), lambda u, t: np.array([176, 34, 40.]) * (.7 + .4 * vn(u * 4, t * 9, 3.))[..., None]); T.loft([(C + NV * n + EV * v, .007, .0016) for n, v in ((.022, H * .9), (.018, 0), (.020, -H * .9), (.012, -H * 1.05), (-.030, -H * 1.12), (-.055, -H * 1.08))], X, NV, r_, 6); T.loft([(C - NV * .002 + EV * v, .012, .008) for v in (-H, 0, H)], X, NV, cv, 6)
T.done('up')
J = json.load(open(OUT + 'gear.json')); J['held'].update(G); json.dump(J, open(OUT + 'gear.json', 'w'), separators=(',', ':'))

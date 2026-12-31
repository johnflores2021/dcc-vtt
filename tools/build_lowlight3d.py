#!/usr/bin/env python3
"""v.0666 (GM: "lets get started feel free to send over prompts"): the Mobs of Lowlight in 3D, from the GM's own sheets: front, side (facing left) and back in a row, what it carries at the far right.
cut() takes a sheet apart (the grey behind it goes, the side is turned to face right) and keeps the pieces in assets/figures/NAME/. The shapes use the tools of build_bogbricks3d.py.
In a shape: x = its left (from the middle), y = down, z = ahead, all in the sheet's pixels at 1800 wide. Run from the repo folder: python tools/build_lowlight3d.py NAME [SHEET.jpeg]"""
import os, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build_bogbricks3d.py')).read(); exec(src[:src.index("RAC = ")].replace("os.path.dirname(os.path.abspath(__file__))", repr(os.path.dirname(os.path.abspath(__file__)))))
Paint.__init__ = _P0  # these have a clean grey background, not a purple one
def cut(name, sheet, V):  # V: piece: (x0, x1) in pixels at 1800 wide
    im = cv2.imread(sheet); im = cv2.resize(im, (1800, round(im.shape[0] * 1800 / im.shape[1])), interpolation=cv2.INTER_AREA); h, w = im.shape[:2]; f = im.copy(); m = np.zeros((h + 2, w + 2), np.uint8)
    for x in range(0, w, 60):
        for y in (0, h - 1):
            if m[y + 1, x + 1] == 0: cv2.floodFill(f, m, (x, y), 0, (3, 3, 3), (3, 3, 3), 4 | cv2.FLOODFILL_MASK_ONLY | (255 << 8))
    a = np.where(m[1:-1, 1:-1] > 0, 0, 255).astype(np.uint8); bg = np.abs(im.astype(int) - im[2, 2].astype(int)).max(2) < 9; bg[:int(h * .6)] = False; a[cv2.morphologyEx(bg.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)) > 0] = 0  # a gap between the legs that's closed all round
    a = cv2.morphologyEx(a, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); D = f'assets/figures/{name}/'; os.makedirs(D, exist_ok=True)
    for k, (x0, x1) in V.items():
        p = np.dstack([im, a])[:, x0:x1]; p = p[:, ::-1] if k == 'side' else p; cv2.imwrite(D + k + '.webp', p, [cv2.IMWRITE_WEBP_QUALITY, 92])
def quad(B, path, src, P4, c, bone, flip=False, n=5):  # a flat board with a piece of the painting on it: src and P4 = top left, top right, bottom right, bottom left
    im = cv2.imread(path, cv2.IMREAD_UNCHANGED)[..., :3]; W, H = c[2], c[3]; t = cv2.warpPerspective(im, cv2.getPerspectiveTransform(np.float32(src), np.float32([(0, 0), (W, 0), (W, H), (0, H)])), (W, H), flags=cv2.INTER_LINEAR).astype(np.float32); P = np.array(P4, float)
    B.sheet([[(P[0] * (1 - u) + P[1] * u) * (1 - v) + (P[3] * (1 - u) + P[2] * u) * v for u in np.linspace(0, 1, n)] for v in np.linspace(0, 1, n)], c, lambda p, n_, u, v: t, one(bone), flip)
def two(hips, chest, head, leg, shin, sho, elb, hand):  # the skeleton of anything on two legs, without a tail
    B = {'hips': [None, hips], 'chest': ['hips', chest], 'head': ['chest', head]}
    for q, sg in (('L', 1), ('R', -1)):
        for n, p, a in (('legA', 'hips', leg), ('legB', 'legA' + q, shin), ('armA', 'chest', sho), ('armB', 'armA' + q, elb), ('hand', 'armB' + q, hand)): B[n + q] = [p, (sg * a[0], a[1], a[2])]
    return B
def armBone(B, q):
    s, e, w = (B.bones[n + q][1] for n in ('armA', 'armB', 'hand')); return lambda p: ('chest', 'armA' + q, 1 - float(sm(abs(s[0]) - 22, abs(s[0]) + 4, abs(p[0])))) if p[1] < (s[1] + e[1]) / 2 else ('armA' + q, 'armB' + q, 1 - float(sm(e[1] - 18, e[1] + 18, p[1]))) if p[1] < (e[1] + w[1]) / 2 else ('armB' + q, 'hand' + q, 1 - float(sm(w[1] - 10, w[1] + 8, p[1])))

def wickman():
    D = 'assets/figures/wickman/'; f, s_, k = D + 'front.webp', D + 'side.webp', D + 'back.webp'; CF, CK = 367 - 140, 1351 - 1130; Z = lambda x: 1040 - x  # a place in the sheet's side view
    B = Walker('wickman', two((0, 560, Z(925)), (0, 440, Z(922)), (0, 292, Z(850)), (52, 640, Z(915)), (62, 792, Z(912)), (98, 350, Z(925)), (128, 478, Z(930)), (146, 588, Z(908))), 1.0 / 907, 962, Z(915))
    H = 'head'; iron = lambda p, n, u, v: rgb(66, 62, 60) * (.70 + .34 * noise(*u.shape, 9, 3) + .30 * np.clip(-n[..., 1], 0, 1))[..., None]
    # his head: a lantern with four sides, nodding forward a little, each side its own painting
    c0 = np.array([0, 292, Z(818)]); ct, st = np.cos(.13), np.sin(.13); tilt = lambda x, y, z: (x, c0[1] + (y - c0[1]) * ct + (z) * st, c0[2] - (y - c0[1]) * st + (z) * ct); ring = lambda y, a: [tilt(sx * a, y, sz * a) for sx, sz in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
    T, Bt = ring(150, 70), ring(294, 57); g = lambda: B.cell(160, 176); L = lambda P, x0: [(x - x0, y) for x, y in P]
    quad(B, f, L([(296, 153), (439, 153), (424, 300), (310, 294)], 140), [T[0], T[1], Bt[1], Bt[0]], g(), H); quad(B, k, L([(1281, 152), (1423, 152), (1410, 262), (1292, 262)], 1130), [T[2], T[3], Bt[3], Bt[2]], B.cell(128, 112), H)
    sd = [(1040 - x, y) for x, y in ((872, 152), (741, 160), (766, 300), (866, 288))]; sg_ = g(); quad(B, s_, [sd[1], sd[0], sd[3], sd[2]], [T[1], T[2], Bt[2], Bt[1]], sg_, H, True) if 0 else quad(B, s_, [sd[1], sd[0], sd[3], sd[2]], [T[1], T[2], Bt[2], Bt[1]], sg_, H); quad(B, s_, [sd[0], sd[1], sd[2], sd[3]], [T[3], T[0], Bt[0], Bt[3]], g(), H)
    box = lambda rows, c, col, K=1: [B.sheet([[np.array(ring(y, a)[i]) * (1 - t) + np.array(ring(y, a)[(i + 1) % 4]) * t for t in np.linspace(0, 1, 5)] for y, a in rows], c, col, one(H)) for i in range(4)]
    ic = B.cell(128, 96); box([(300, 48), (292, 64)], ic, iron); box([(154, 70), (152, 83), (141, 83), (138, 79), (118, 48), (110, 30)], ic, iron); box([(294, 0.5), (300, 48)], ic, iron)
    for sx, sz in ((-1, 1), (1, 1), (1, -1), (-1, -1)): B.limb([(*tilt(sx * 71, 150, sz * 71), 5), (*tilt(sx * 58, 296, sz * 58), 5)], ic, iron, one(H), 6); B.ball(tilt(sx * 78, 136, sz * 78), 6, ic, iron, one(H), 6, 4)
    th = np.linspace(-np.pi, np.pi, 15); B.sheet([[tilt(np.sin(h) * r, y, np.cos(h) * r) for h in th] for y, r in ((112, 27), (84, 26), (90, 39), (84, 37), (74, 22), (68, 8), (66, 11), (58, 13), (50, 9), (47, .1))], B.cell(160, 128), lambda p, n, u, v: iron(p, n, u, v) * (1 - .55 * ((np.abs(v - .06) < .05) & ((u * 12) % 1 < .45)))[..., None], one(H))
    # the coat: a trunk down to a ragged hem, then the trousers and boots under it
    cf = Paint(f, L([(262, 322), (472, 322), (470, 560), (496, 768), (244, 768), (264, 560)], 140), [L([(330, 300), (450, 300), (440, 520), (380, 520), (330, 380)], 140)] and [], 4, 3); ck_ = Paint(k, L([(1262, 300), (1442, 300), (1444, 560), (1478, 775), (1226, 775), (1258, 560)], 1130), (), 5, 3)
    side = lambda z, y: ck_(CK + 44 + np.abs(z - Z(925)) * .55, y)  # under the arms: more of the back
    coat = B.proj(cf, ck_, side, CF, CK, None, None, 2.0, .22); zc = lambda a, b: ((Z(a) + Z(b)) / 2, abs(a - b) / 2); rows = []
    for y, a, x0, x1 in ((292, 46, 868, 950), (308, 78, 858, 966), (326, 101, 854, 978), (350, 108, 852, 986), (400, 101, 850, 992), (450, 97, 850, 996), (505, 97, 850, 999), (560, 103, 848, 1002), (620, 111, 845, 1006), (690, 118, 842, 1012), (735, 122, 839, 1016)): c, d = zc(x0, x1); rows.append((y, 0, c, a, d))
    who = lambda p: ('chest', 'hips', 1 - float(sm(410, 540, p[1]))) if p[1] < 560 else ('hips', 'legA' + ('L' if p[0] > 0 else 'R'), 1 - .55 * float(sm(600, 770, p[1])) * min(1, abs(p[0]) / 50)); B.stack(rows, B.cell(512, 448), coat, who, 26, .93, (1, 0))
    hem = lambda y0: lambda h: y0 + 9 * np.sin(h * 11 + .6) + 6 * np.sin(h * 23); c, d = zc(839, 1016); B.shell([(735, 0, c, 122, d, -np.pi, np.pi), (hem(764), 0, c, 126, d + 3, -np.pi, np.pi)], B.cell(512, 40), coat, who, 40); B.shell([(735, 0, c, 119, d - 3, -np.pi, np.pi), (hem(762), 0, c, 122, d - 1, -np.pi, np.pi)], B.cell(64, 24), plain((34, 34, 44)), who, 40, True); B.sheet([[(np.sin(h) * 118 * q, 733, c + np.cos(h) * d * .96 * q) for h in np.linspace(-np.pi, np.pi, 21)] for q in (.01, 1)], B.cell(24, 24), plain((30, 28, 34)), who)
    # the scarf: wound twice, high behind and low in front, one end hanging
    wool = lambda p, n, u, v: rgb(146, 120, 92) * (.62 + .22 * noise(*u.shape, 7, 5) + .16 * np.abs(np.sin(u * 95 + v * 9)) + .24 * np.clip(-n[..., 1], 0, 1) - .10 * np.clip(n[..., 1], 0, 1))[..., None]; sc = B.cell(256, 96); Zs = Z(868)
    for y0, a, b, r, lean in ((300, 78, 68, 24, 24), (326, 92, 74, 23, 34)):
        th = np.linspace(-np.pi, np.pi, 23); B.sheet([[(np.sin(h) * (a + np.cos(t) * r), y0 + np.cos(h) * lean + np.sin(t) * r * 1.05 + 3 * np.sin(h * 5 + y0), Zs + (Z(888) - Zs) * (y0 > 310) + np.cos(h) * (b + np.cos(t) * r)) for t in np.linspace(-np.pi, np.pi, 9)] for h in th], sc, wool, one('chest'))
    B.limb([(34, 350, Z(842), 22, 9), (42, 400, Z(836), 23, 8), (45, 460, Z(836), 22, 7), (43, 512, Z(838), 24, 6), (43, 514, Z(838), 4, 2)], B.cell(48, 128), lambda p, n, u, v: rgb(142, 116, 90) * (.66 + .30 * noise(*u.shape, 6) - .25 * (np.abs(((v * 9) % 1) - .5) < .07) * (v > .3) - .3 * (v > .93) * ((u * 14) % 1 < .5))[..., None], one('chest'), 8)
    # sleeves, turned-back cuffs, fingerless gloves
    sl = Paint(f, L([(440, 330), (480, 325), (580, 545), (520, 590), (455, 430)], 140), (), 4, 3); ca, cc, cg, cn = B.cell(128, 256), B.cell(128, 48), B.cell(64, 64), B.cell(32, 32); cl_ = Paint(f, L([(505, 520), (574, 500), (582, 552), (520, 584)], 140), (), 3, 3)
    tr, bt = Paint(f, L([(395, 770), (456, 770), (452, 838), (400, 838)], 140), (), 3, 3), B.cell(256, 192); cb = B.cell(128, 96); boot = lambda p, n, u, v: rgb(56, 52, 52) * (.70 + .36 * noise(*u.shape, 8, 7) + .34 * np.clip(-n[..., 1], 0, 1) + .55 * ((p[..., 2] > Z(888)) & (np.abs(((p[..., 1] / 11) % 1) - .5) < .12) & (np.abs(np.abs(p[..., 0]) - 68) < 13) & (p[..., 1] < 925)))[..., None] * np.where(p[..., 1:2] > 951, .55, 1)
    for sg in (1, -1):
        q = 'L' if sg > 0 else 'R'; who = armBone(B, q); A = [(84, 336, 925, 34, 40), (100, 358, 928, 35, 40), (113, 410, 932, 32, 35), (125, 462, 934, 30, 32), (132, 495, 930, 30, 31), (138, 530, 920, 30, 31), (140, 545, 917, 26, 27)]
        B.limb([(sg * x, y, Z(z), r, r2) for x, y, z, r, r2 in A], ca, strip(sl, L([(462, 345), (474, 365), (492, 410), (512, 462), (522, 495), (535, 528), (542, 545)], 140) and [(462 - 140, 345, 26), (474 - 140, 365, 28), (492 - 140, 410, 27), (512 - 140, 462, 26), (522 - 140, 495, 26), (535 - 140, 528, 26), (542 - 140, 545, 24)], .5), who, 11)
        B.limb([(sg * 137, 518, Z(921), 33, 34), (sg * 137, 520, Z(921), 37, 38), (sg * 142, 554, Z(914), 35, 36), (sg * 142, 556, Z(914), 25, 26)], cc, lambda p, n, u, v: rgb(62, 70, 90) * (.62 + .34 * noise(*u.shape, 9, 4) + .2 * np.clip(-n[..., 1], 0, 1) - .3 * (np.abs(v - .5) > .42))[..., None], one('armB' + q), 11)
        glove = plain((92, 80, 62), .16, 3); B.limb([(sg * 142, 552, Z(914), 20, 21), (sg * 145, 578, Z(908), 19, 20), (sg * 146, 600, Z(902), 19, 25), (sg * 145, 622, Z(897), 16, 24), (sg * 144, 628, Z(896), 9, 14)], cg, glove, one('hand' + q), 9); grip = 1 if sg < 0 else .3
        for i in (-1.3, -.45, .45, 1.3): z = Z(897) + i * 12; B.limb([(sg * 150, 616, z, 7.5), (sg * (150 - 2 * grip), 632, z, 7), (sg * (146 - 14 * grip), 641, z, 6.2), (sg * (142 - 20 * grip), 634 + 14 * (1 - grip), z, 5), (sg * (142 - 20 * grip), 632 + 14 * (1 - grip), z, 1)], cn, plain((196, 142, 118), .1), one('hand' + q), 6)
        B.limb([(sg * 132, 596, Z(894), 8), (sg * 124, 614, Z(886), 7), (sg * 126, 628, Z(882), 5.5), (sg * 126, 631, Z(882), 1)], cn, plain((196, 142, 118), .1), one('hand' + q), 6)
        lb = lambda p, q=q: ('hips', 'legA' + q, .15) if p[1] < 720 else ('legA' + q, 'legB' + q, 1 - float(sm(776, 812, p[1]))); B.limb([(sg * 48, 690, Z(918), 38, 40), (sg * 56, 770, Z(916), 34, 36), (sg * 61, 808, Z(912), 30, 32), (sg * 64, 832, Z(911), 33, 35), (sg * 66, 850, Z(911), 27, 28)], cb, strip(tr, [(425 - 140, 772, 26), (425 - 140, 790, 26), (425 - 140, 806, 24), (425 - 140, 822, 24), (425 - 140, 832, 22)], .8), lb, 11)
        B.stack([(836, sg * 66, Z(910), 26, 28), (836, sg * 66, Z(910), 35, 37), (846, sg * 66, Z(910), 35, 37), (850, sg * 66, Z(910), 31, 34), (880, sg * 67, Z(911), 29, 32), (908, sg * 68, Z(908), 29, 36, 32), (926, sg * 69, Z(906), 31, 56, 36), (940, sg * 70, Z(906), 33, 76, 40), (951, sg * 70, Z(906), 34, 82, 42), (952, sg * 70, Z(906), 36, 85, 44), (962, sg * 70, Z(906), 36, 85, 44)], bt, boot, one('legB' + q), 18, .92)
    # his pole, upright in the right hand, with its two hooks
    X, Zp = -128, Z(890); brass = lambda p, n, u, v: rgb(150, 114, 58) * (.56 + .22 * noise(*u.shape, 11, 6) + .5 * np.clip(np.sin((u - .1) * 2 * np.pi), 0, 1) ** 3)[..., None]; pc = B.cell(32, 384); hb = B.cell(48, 96); R = 'handR'; Y = lambda y: 940 - (845 - y) * 1.02
    B.limb([(X, Y(845), Zp, 7), (X, Y(820), Zp, 7.5), (X, Y(560), Zp, 7), (X, Y(330), Zp, 6.5)], pc, brass, one(R), 8); B.limb([(X, Y(332), Zp, 10), (X, Y(318), Zp, 11), (X, Y(290), Zp, 8), (X, Y(272), Zp, 10), (X, Y(262), Zp, 6)], hb, brass, one(R), 8)
    B.limb([(X, Y(268), Zp, 6), (X, Y(256), Zp + 14, 6.5), (X, Y(238), Zp + 25, 6.5), (X, Y(214), Zp + 27, 6), (X, Y(196), Zp + 30, 4.5), (X, Y(182), Zp + 40, 1)], hb, brass, one(R), 7); B.limb([(X, Y(266), Zp, 5), (X, Y(256), Zp - 18, 6), (X, Y(238), Zp - 28, 5.5), (X, Y(222), Zp - 32, 5), (X, Y(214), Zp - 42, 4), (X, Y(222), Zp - 50, 1.5)], hb, brass, one(R), 7)
    B.done()
MAKE = {'wickman': wickman}; CUTS = {'wickman': {'front': (140, 600), 'side': (700, 1040), 'back': (1130, 1580)}}
if __name__ == '__main__':
    n = sys.argv[1]
    if len(sys.argv) > 2: cut(n, sys.argv[2], CUTS[n])
    MAKE[n]()

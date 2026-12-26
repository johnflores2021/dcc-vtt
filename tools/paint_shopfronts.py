"""v.0600: paints the Gaslamp shop fronts' pictures (lit windows, signs, painted wood) into the props picture.
    python tools/paint_shopfronts.py        needs cairocffi, numpy, Pillow
The top left 1024 x 512 of assets/tiles/gaslamp/gaslamp_props.webp (the first 32 swatches) is kept as it is; everything else is drawn here.
RECTS must match KIT_RECTS in src/js/screens/1598-gaslamp-kit.js: name -> x, y, w, h in the 2048 x 1024 picture."""
import math, os, random
import cairocffi as C, numpy as np
from PIL import Image, ImageFilter
D = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets/tiles/gaslamp/'); W, H = 2048, 1024
LOOKS = ['music', 'tonics', 'bar', 'hats', 'bread', 'pawn']
SIGNS = [('HORNS & KEYS', '#123f45', '#e9c46a'), ('ODD TONICS', '#1f3d24', '#efe3b8'), ('LAST CALL', '#4a1218', '#f0b84a'), ('FINE HATS', '#1b2546', '#ead9a6'), ('HOT BREAD', '#8a5a14', '#fff0cc'), ('WE BUY TEETH', '#1c1a1c', '#d8b04c')]
R = {f'win{i}': (1024 + (i % 3) * 341, (i // 3) * 256, 341, 256) for i in range(6)}
R.update({f'sign{i}': ((i % 4) * 512, 704 + (i // 4) * 80, 512, 80) for i in range(6)})
R.update({f'paint{i}': (i * 128, 512, 128, 128) for i in range(6)}); R.update({'doorglass': (768, 512, 128, 176), 'curtain': (896, 512, 128, 176), 'fan': (1024, 512, 256, 128), 'roadwork': (1280, 512, 128, 128), 'detour': (1408, 512, 192, 128), 'grate': (1600, 512, 128, 128), 'cover': (1728, 512, 128, 128), 'water': (1856, 512, 128, 128)})
s = C.ImageSurface(C.FORMAT_ARGB32, W, H); c = C.Context(s); rnd = random.Random(7)
def col(h, a=1): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)) + (a,)
def fill(h, a=1): c.set_source_rgba(*col(h, a)); c.fill()
def box(x, y, w, h, f, a=1): c.rectangle(x, y, w, h); fill(f, a)
def disc(x, y, r, f, a=1, sy=1): c.save(); c.translate(x, y); c.scale(1, sy); c.arc(0, 0, r, 0, 7); c.restore(); fill(f, a)
def line(p, w, f, a=1): c.set_line_width(w); c.set_line_cap(C.LINE_CAP_ROUND); c.set_line_join(C.LINE_JOIN_ROUND); c.move_to(*p[0]); [c.line_to(*q) for q in p[1:]]; c.set_source_rgba(*col(f, a)); c.stroke()
def poly(p, f, a=1): c.move_to(*p[0]); [c.line_to(*q) for q in p[1:]]; c.close_path(); fill(f, a)
def glow(x, y, r, f, a): g = C.RadialGradient(x, y, 0, x, y, r); g.add_color_stop_rgba(0, *col(f, a)); g.add_color_stop_rgba(1, *col(f, 0)); c.set_source(g); c.arc(x, y, r, 0, 7); c.fill()
def shade(x, y, w, h, a, b): g = C.LinearGradient(0, y, 0, y + h); g.add_color_stop_rgba(0, *a); g.add_color_stop_rgba(1, *b); c.rectangle(x, y, w, h); c.set_source(g); c.fill()
def label(t, x, y, w, h, f, a=1):
    c.select_font_face('DejaVu Serif', C.FONT_SLANT_NORMAL, C.FONT_WEIGHT_BOLD); c.set_font_size(h); e = c.text_extents(t); k = min(1, w / e[2]); c.save(); c.translate(x - (e[0] + e[2] / 2) * k, y - (e[1] + e[3] / 2)); c.scale(k, 1); c.set_source_rgba(*col(f, a)); c.move_to(0, 0); c.show_text(t); c.restore(); c.new_path()
def bottle(x, y, h, f, neck=.34): w = h * .3; c.move_to(x - w / 2, y); c.line_to(x - w / 2, y - h * .55); c.curve_to(x - w / 2, y - h * .72, x - w * .16, y - h * .7, x - w * .16, y - h); c.line_to(x + w * .16, y - h); c.curve_to(x + w * .16, y - h * .7, x + w / 2, y - h * .72, x + w / 2, y - h * .55); c.line_to(x + w / 2, y); c.close_path(); fill(f); box(x - w * .32, y - h * .5, w * .14, h * .42, '#ffffff', .35); box(x - w * .5, y - h * .34, w, h * .2, '#f3e7c4', .75)
def shelf(x, y, w): box(x, y, w, 7, '#5a3416'); box(x, y + 7, w, 7, '#000000', .35)
def room(x, y, w, h, wall='#a9682a', lamp=True): # the inside of a lit shop
    shade(x, y, w, h, col('#ffcf7a'), col(wall)); [box(x + i, y, 2, h, '#3a1c08', .16) for i in range(0, int(w), 22)]
    if lamp: glow(x + w * .5, y + h * .16, w * .6, '#fff3c8', .8)
def items(i, x, y, w, h):
    B = y + h
    if i == 0: # horns and a piano
        room(x, y, w, h, '#8c4d1e'); shelf(x + 14, y + 104, w - 28)
        for q, f in ((62, '#e0a92e'), (160, '#f0c457')): line([(x + q - 34, y + 78), (x + q + 14, y + 78)], 7, f); poly([(x + q + 12, y + 74), (x + q + 40, y + 54), (x + q + 40, y + 102), (x + q + 12, y + 82)], f); line([(x + q - 18, y + 78), (x + q - 18, y + 94), (x + q + 4, y + 94), (x + q + 4, y + 78)], 6, f); [line([(x + q + d, y + 74), (x + q + d, y + 62)], 5, f) for d in (-14, -6, 2)]
        box(x + 24, B - 100, 150, 92, '#2a1408'); box(x + 18, B - 68, 162, 12, '#140a04'); [box(x + 24 + k * 10.6, B - 66, 9, 13, '#f4ead0') for k in range(14)]; [box(x + 31 + k * 10.6, B - 66, 5, 8, '#111111') for k in range(13) if k % 7 not in (2, 6)]
        disc(x + 276, B - 42, 36, '#7a3410'); disc(x + 276, B - 92, 26, '#7a3410'); disc(x + 276, B - 46, 9, '#1a0a04'); box(x + 248, B - 178, 8, 90, '#2a1408'); line([(x + 276, B - 30), (x + 276, B - 172)], 1.5, '#f3e7c4')
    if i == 1: # tonics
        room(x, y, w, h, '#4d6a34'); F = ['#2f8f5b', '#c8502a', '#3b6fb0', '#c99a1e', '#7a3b8f', '#d9d2b0', '#9c2030']
        for r, yy in enumerate((92, 166, 240)):
            shelf(x + 12, y + yy, w - 24); q = 28
            while q < w - 24: hh = rnd.uniform(38, 60); bottle(x + q, y + yy, hh, rnd.choice(F)); q += rnd.uniform(20, 30)
        disc(x + w * .5, B - 40, 24, '#d9f2c0', .9); disc(x + w * .5, B - 34, 19, '#79c94f'); box(x + w * .5 - 8, B - 80, 16, 22, '#d9f2c0', .9); disc(x + w * .5 - 4, B - 34, 6, '#f7f7e6'); disc(x + w * .5 - 3, B - 34, 3, '#111111')
    if i == 2: # the bar
        room(x, y, w, h, '#7c2a1a'); F = ['#8a4a12', '#2f6f4b', '#b8781e', '#5a2a10', '#d8b46a']
        for yy in (84, 146):
            shelf(x + 12, y + yy, w - 24); [bottle(x + 26 + k * 21, y + yy, rnd.uniform(40, 54), rnd.choice(F)) for k in range(15)]
        box(x, B - 74, w, 74, '#4a220c'); box(x, B - 82, w, 12, '#8a4a1c'); [box(x + 10 + k * 66, B - 60, 54, 48, '#33160a') for k in range(5)]
        for q in (70, 180, 262): poly([(x + q - 13, B - 116), (x + q + 13, B - 116), (x + q + 10, B - 82), (x + q - 10, B - 82)], '#f0b13a'); disc(x + q, B - 117, 14, '#fff6dc', 1, .45)
        for q in (118, 226): disc(x + q, B - 146, 17, '#1d0d08'); poly([(x + q - 34, B - 82), (x + q - 24, B - 124), (x + q + 24, B - 124), (x + q + 34, B - 82)], '#1d0d08'); box(x + q - 24, B - 163, 48, 6, '#1d0d08'); box(x + q - 15, B - 182, 30, 20, '#1d0d08')
    if i == 3: # hats
        room(x, y, w, h, '#54648c'); shelf(x + 14, y + 100, w - 28)
        for q, yy, f, b in ((60, 100, '#232838', '#b03030'), (170, 100, '#6b4322', '#1d120a'), (280, 100, '#d9cfae', '#2f6f6b'), (112, 246, '#7a1f28', '#e0b040'), (228, 246, '#2c4a34', '#d8c890')):
            Y = y + yy; yy > 200 and line([(x + q, Y), (x + q, Y - 62)], 7, '#3a1f0c'); Y -= 60 if yy > 200 else 8; disc(x + q, Y, 44, f, 1, .24); poly([(x + q - 24, Y - 2), (x + q - 22, Y - 38), (x + q - 6, Y - 32), (x + q + 8, Y - 40), (x + q + 24, Y - 34), (x + q + 25, Y - 2)], f); poly([(x + q - 24, Y - 4), (x + q - 23.5, Y - 14), (x + q + 24.5, Y - 14), (x + q + 25, Y - 4)], b)
    if i == 4: # bread
        room(x, y, w, h, '#b06a24'); 
        for yy in (98, 176, 246):
            shelf(x + 12, y + yy, w - 24)
            for k in range(6): q = x + 40 + k * 53; (disc(q, y + yy - 13, 23, '#a85c1c', 1, .62), disc(q, y + yy - 17, 19, '#dc9440', 1, .5), [line([(q + d - 4, y + yy - 13), (q + d + 3, y + yy - 23)], 3, '#f7dfae') for d in (-9, 0, 9)]) if (k + yy) % 2 else (disc(q, y + yy - 12, 17, '#c07626', 1, .8), disc(q, y + yy - 21, 13, '#f6e6cf', 1, .6), disc(q, y + yy - 29, 4, '#c21f2f'))
    if i == 5: # pawn: teeth, a clock, a skull, coins
        room(x, y, w, h, '#4a3c50'); shelf(x + 14, y + 112, w - 28); shelf(x + 14, y + 238, w - 28); disc(x + 64, y + 66, 40, '#c79a34'); disc(x + 64, y + 66, 32, '#f6efd8'); line([(x + 64, y + 66), (x + 64, y + 44)], 4, '#111111'); line([(x + 64, y + 66), (x + 80, y + 74)], 4, '#111111')
        for q in (150, 214, 278): poly([(x + q - 18, y + 72), (x + q - 8, y + 66), (x + q, y + 71), (x + q + 8, y + 66), (x + q + 18, y + 72), (x + q + 15, y + 92), (x + q + 9, y + 111), (x + q + 3, y + 94), (x + q - 3, y + 94), (x + q - 9, y + 111), (x + q - 15, y + 92)], '#fbf4e0'); q == 214 and poly([(x + q + 2, y + 69), (x + q + 9, y + 66), (x + q + 18, y + 72), (x + q + 15, y + 88), (x + q + 3, y + 88)], '#e8b02c')
        disc(x + 78, y + 192, 34, '#efe6cc'); box(x + 58, y + 206, 40, 32, '#efe6cc'); disc(x + 65, y + 194, 9, '#1a1016'); disc(x + 91, y + 194, 9, '#1a1016'); [line([(x + q, y + 222), (x + q, y + 237)], 2, '#1a1016') for q in (68, 78, 88)]
        for q in range(150, 320, 26): [disc(x + q, y + 234 - k * 6, 11, '#e0ac30' if k % 2 else '#b98318', 1, .45) for k in range(3 + q % 5)]
    c.set_line_width(1)
    shade(x, y, w, h * .22, (0, 0, 0, .55), (0, 0, 0, 0)); g = C.LinearGradient(x, 0, x + w, 0); [g.add_color_stop_rgba(p, 0, 0, 0, a) for p, a in ((0, .5), (.12, 0), (.88, 0), (1, .5))]; c.rectangle(x, y, w, h); c.set_source(g); c.fill()
    poly([(x + w * .62, y), (x + w * .76, y), (x + w * .5, y + h), (x + w * .36, y + h)], '#ffffff', .07) # a streak on the glass
for i in range(6):
    x, y, w, h = R[f'win{i}']; c.save(); c.rectangle(x, y, w, h); c.clip(); items(i, x, y, w, h); c.restore()
    x, y, w, h = R[f'sign{i}']; t, bg, fg = SIGNS[i]; box(x, y, w, h, bg); [line([(x, y + rnd.uniform(0, h)), (x + w, y + rnd.uniform(0, h))], rnd.uniform(1, 3), '#000000', .1) for _ in range(9)]; c.rectangle(x + 9, y + 8, w - 18, h - 16); c.set_line_width(3); c.set_source_rgba(*col(fg, .9)); c.stroke(); label(t, x + w / 2 + 2, y + h / 2 + 3, w - 90, 47, '#000000', .6); label(t, x + w / 2, y + h / 2, w - 90, 47, fg); [disc(x + (22 if k else w - 22), y + h / 2, 5, fg) for k in (0, 1)]
    x, y, w, h = R[f'paint{i}']; box(x, y, w, h, ['#1d6570', '#2f6038', '#8a2630', '#30427a', '#b88428', '#343036'][i]); [line([(x, y + v), (x + 64, y + v + rnd.uniform(-2, 2)), (x + w, y + v)], rnd.uniform(.6, 2), rnd.choice(['#000000', '#ffffff']), .1) for v in np.arange(0, h, 3.4)]; [disc(x + rnd.uniform(6, 122), y + rnd.uniform(6, 122), rnd.uniform(1, 4), '#8d7a62', .55) for _ in range(9)]
x, y, w, h = R['doorglass']; c.reset_clip(); c.rectangle(x, y, w, h); c.clip(); shade(x, y, w, h, col('#ffd98a'), col('#c07a30')); glow(x + 64, y + 60, 80, '#fff6d0', .8); [poly([(x + a, y), (x + a + 34 * d, y), (x + a + 8 * d, y + 120), (x + a, y + h)], '#a83a30', .85) for a, d in ((0, 1), (128, -1))]; box(x + 34, y + 84, 60, 32, '#f4ead0'); label('OPEN', x + 64, y + 100, 52, 17, '#7a1a1a')
x, y, w, h = R['curtain']; c.reset_clip(); c.rectangle(x, y, w, h); c.clip(); shade(x, y, w, h, col('#ffdc92'), col('#d08a3a')); [(poly([(x + a, y), (x + a + 60 * d, y), (x + a + 46 * d, y + 60), (x + a + 14 * d, y + 118), (x + a + 26 * d, y + h), (x + a, y + h)], '#f2e6cc', .95), [line([(x + a + q * d, y), (x + a + q * .55 * d, y + 118), (x + a + q * .7 * d, y + h)], 2, '#9a7a4a', .5) for q in (12, 26, 40)]) for a, d in ((0, 1), (128, -1))]; box(x, y, w, 12, '#8a2630')
x, y, w, h = R['fan']; c.reset_clip(); c.rectangle(x, y, w, h); c.clip(); box(x, y, w, h, '#ffd98a'); glow(x + 128, y + h, 130, '#fff6d0', .9); [line([(x + 128, y + h), (x + 128 + 200 * math.cos(a), y + h - 200 * math.sin(a))], 6, '#2a1a10') for a in (.52, 1.05, 1.57, 2.09, 2.62)]
def clip(n): x, y, w, h = R[n]; c.reset_clip(); c.rectangle(x, y, w, h); c.clip(); return x, y, w, h
x, y, w, h = clip('roadwork'); box(x, y, w, h, '#ee8a1c'); c.rectangle(x + 7, y + 7, 114, 114); c.set_line_width(5); c.set_source_rgba(*col('#17120e')); c.stroke() # hangs on its corner, so what's on it is turned to match
c.save(); c.translate(x + 64, y + 64); c.rotate(math.pi / 4); disc(-6, -34, 9, '#17120e'); line([(-8, -22), (4, 4), (-10, 32)], 10, '#17120e'); line([(4, 4), (16, 32)], 10, '#17120e'); line([(-6, -18), (18, -4)], 8, '#17120e'); line([(2, -14), (34, 18)], 5, '#17120e'); poly([(28, 32), (50, 32), (39, 14)], '#17120e'); c.restore()
x, y, w, h = clip('detour'); box(x, y, w, h, '#ee8a1c'); c.rectangle(x + 6, y + 6, w - 12, h - 12); c.set_line_width(5); c.set_source_rgba(*col('#17120e')); c.stroke(); label('DETOUR', x + 96, y + 38, 150, 34, '#17120e'); line([(x + 34, y + 88), (x + 132, y + 88)], 15, '#17120e'); poly([(x + 124, y + 62), (x + 164, y + 88), (x + 124, y + 114)], '#17120e')
x, y, w, h = clip('grate'); box(x, y, w, h, '#0a0a0b'); [box(x + 13 + k * 17.5, y + 8, 9, 112, '#5b6066') for k in range(6)]; [box(x + 13 + k * 17.5, y + 8, 3, 112, '#8c9299') for k in range(6)]; [box(x + a, y + b, m, n, '#565b61') for a, b, m, n in ((0, 0, 128, 11), (0, 117, 128, 11), (0, 0, 11, 128), (117, 0, 11, 128), (0, 59, 128, 9))]; [disc(x + q, y + v, rnd.uniform(2, 6), '#7a4424', .5) for q, v in ((9, 30), (60, 6), (118, 90), (40, 121), (90, 63))]
x, y, w, h = clip('cover'); box(x, y, w, h, '#4c5157'); [(disc(x + 64, y + 64, a, '#2b2e32'), disc(x + 64, y + 64, a - 3, '#5e646b')) for a in (60, 47, 24)]; [disc(x + 64 + math.cos(a) * rr, y + 64 + math.sin(a) * rr, 4, '#2b2e32') for rr, n in ((35.5, 12), (13, 6)) for a in [k * 6.283 / n for k in range(n)]]; [disc(x + rnd.uniform(15, 113), y + rnd.uniform(15, 113), rnd.uniform(2, 7), '#7a4424', .3) for _ in range(9)]
x, y, w, h = clip('water'); box(x, y, w, h, '#1f5a5c'); [disc(x + 64, y + 64, a, '#7fc4bd' if k % 2 else '#1f5a5c', .5) for k, a in enumerate(range(62, 8, -7))]
P = np.ndarray((H, W, 4), np.uint8, s.get_data())[..., 2::-1].copy(); new = Image.fromarray(P); old = Image.open(D + 'gaslamp_props.webp').convert('RGB').crop((0, 0, 1024, 512)); g0 = Image.open(D + 'gaslamp_props_glow.webp').convert('RGB')
g0 = (g0 if g0.size == (512, 256) else g0.crop((0, 0, 512, 256))); new.paste(old, (0, 0)); lit = Image.new('RGB', (W, H)) # what shines by itself: the glass, at a little under full strength, so the fog and the night around it still read
for n, k in [(f'win{i}', .62) for i in range(6)] + [('doorglass', .6), ('curtain', .55), ('fan', .6)] + [(f'sign{i}', .3) for i in range(6)] + [('roadwork', .16), ('detour', .16), ('water', .12)]: x, y, w, h = R[n]; lit.paste(new.crop((x, y, x + w, y + h)).point(lambda v: int(v * k)), (x, y))
lit = lit.resize((1024, 512), Image.LANCZOS); lit.paste(g0, (0, 0)); new.save(D + 'gaslamp_props.webp', quality=88, method=6); lit.save(D + 'gaslamp_props_glow.webp', quality=82, method=6); print({k: list(v) for k, v in R.items()}); new.save('/tmp/atlas.png')

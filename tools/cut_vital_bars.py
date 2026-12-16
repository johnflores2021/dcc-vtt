#!/usr/bin/env python3
"""Cuts the GM's Gemini-made Health / Mana / Actions bars into pieces for the deck (assets/skin/bars/).
Usage: python3 tools/cut_vital_bars.py hp-mana.png ap.jpg
  hp-frame.png   the Health frame with its segments taken out (empty trough)      + hp-<l|m|r>-<g|y|r|off>.png segments
  mp-frame.png   the Mana frame with its bar taken out                             + mp-fill.png the glowing blue bar
  ap-frame.png   the Actions frame with its two blocks taken out                   + ap-<l|m|r>-<on|off>.png blocks
Health segments come in the three Health Bar colours (green, yellow, red: recoloured from the red art) and a dark 'off'.
The numbers at the bottom (frame boxes, where the segments sit) are what 1551-deck-vital-bars.js uses."""
import sys, os, json
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'skin', 'bars'); os.makedirs(OUT, exist_ok=True)
hpm = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32)
apa = np.asarray(Image.open(sys.argv[2]).convert('RGB')).astype(np.float32)
SC = 4  # output pixels per CSS pixel at the size the deck draws them

def outside_alpha(a, box):
    """alpha for a frame crop: solid inside the drawn shape, glow fades out (black background removed)"""
    x0, y0, x1, y1 = box; c = a[y0:y1, x0:x1]; L = c.max(2)
    m = Image.fromarray(((L > 14) * 255).astype(np.uint8)).copy()
    for pt in [(0, 0), (m.width - 1, 0), (0, m.height - 1), (m.width - 1, m.height - 1)]: ImageDraw.floodfill(m, pt, 128)
    ins = np.asarray(Image.fromarray(((np.asarray(m) != 128) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1))).astype(np.float32) / 255
    return np.maximum(ins, np.clip((L - 24) / 110, 0, 1))
def save(rgb, alpha, name, h_css):
    im = Image.fromarray(np.dstack([np.clip(rgb / np.maximum(alpha[..., None], 1e-3) * (alpha[..., None] > 0), 0, 255), alpha * 255]).astype(np.uint8), 'RGBA')
    H = round(h_css * SC); W = round(im.width * H / im.height); im.resize((W, H), Image.LANCZOS).save(os.path.join(OUT, name)); return W, H
def tile_cols(a, box, src):  # fill box with copies of a thin column strip (src = x0, x1)
    x0, y0, x1, y1 = box; strip = a[y0:y1, src[0]:src[1]].copy(); w = src[1] - src[0]
    for x in range(x0, x1, w): ww = min(w, x1 - x); a[y0:y1, x:x + ww] = strip[:, :ww]
def hue(rgb, target, src=0, tol=40, smin=.3):
    f = rgb / 255; mx, mn = f.max(2), f.min(2); d = mx - mn; r, g, b = f[..., 0], f[..., 1], f[..., 2]
    h = np.where(d == 0, 0, np.where(mx == r, ((g - b) / np.maximum(d, 1e-6)) % 6, np.where(mx == g, (b - r) / np.maximum(d, 1e-6) + 2, (r - g) / np.maximum(d, 1e-6) + 4))) * 60
    s = np.where(mx > 0, d / np.maximum(mx, 1e-6), 0); sel = (np.abs(((h - src + 180) % 360) - 180) < tol) & (s > smin)
    H = np.where(sel, target, h) / 60; i = np.floor(H).astype(int) % 6; ff = H - np.floor(H); V = mx; S = s
    p, q, t = V * (1 - S), V * (1 - S * ff), V * (1 - S * (1 - ff)); out = np.zeros_like(f)
    for n, (R, G, B) in enumerate([(V, t, p), (q, V, p), (p, V, t), (p, q, V), (t, p, V), (V, p, q)]):
        m = i == n; out[..., 0][m], out[..., 1][m], out[..., 2][m] = R[m], G[m], B[m]
    return out * 255
def dark_fill(a, box, k=0, top=(16, 22, 31), bot=(8, 11, 17)):  # an empty trough: plain dark, soft vertical gradient, corners cut by k
    x0, y0, x1, y1 = box; t = np.linspace(0, 1, y1 - y0)[:, None, None]; fill = np.array(top) * (1 - t) + np.array(bot) * t
    mk = Image.new('L', (x1 - x0, y1 - y0), 0); w, h = mk.size
    ImageDraw.Draw(mk).polygon([(k, 0), (w - k, 0), (w, k), (w, h - k), (w - k, h), (k, h), (0, h - k), (0, k)], fill=255)
    m = (np.asarray(mk.filter(ImageFilter.GaussianBlur(1))).astype(np.float32) / 255)[..., None]
    a[y0:y1, x0:x1] = a[y0:y1, x0:x1] * (1 - m) + fill * m
def shape_alpha(c, kind):  # just the glowing block: its colour-dominant outline and everything inside it
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    m = ((r > np.maximum(g, b) + 35) & (g < r * .62)) if kind == 'red' else ((r > b + 60) & (g > b + 20))
    im = Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)).copy()
    for pt in [(0, 0), (im.width - 1, 0), (0, im.height - 1), (im.width - 1, im.height - 1)]:
        if np.asarray(im)[pt[1], pt[0]] == 0: ImageDraw.floodfill(im, pt, 128)
    ins = (np.asarray(im) != 128).astype(np.uint8) * 255
    return np.asarray(Image.fromarray(ins).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255
def off(rgb):  # an empty segment: dark and greyish, faint outline left
    g = rgb.mean(2, keepdims=True); return (rgb * .35 + g * .65) * .3 + np.array([6, 10, 16])
geo = {}
# ---------------- Health ----------------
F = (328, 415, 2392, 836); T = (414, 500, 2308, 750)
a = hpm.copy(); dark_fill(a, (T[0] - 2, T[1] - 2, T[2] + 2, T[3] + 2), k=64)
al = outside_alpha(hpm, F); x0, y0, x1, y1 = F
H_HP = 40; w, h = save(a[y0:y1, x0:x1], al, 'hp-frame.png', H_HP)
sc = H_HP / (y1 - y0)
geo['hp'] = {'h': H_HP, 'side': round(410 * sc, 2), 'pad': [round((T[1] - y0) * sc, 2), round((x1 - T[2]) * sc, 2), round((y1 - T[3]) * sc, 2), round((T[0] - x0) * sc, 2)], 'gap': round(20 * sc, 2)}
SEG = {'l': (414, 598), 'm': (1176, 1354), 'r': (2121, 2308)}; SY = (500, 750)
for k, (sx0, sx1) in SEG.items():
    c = hpm[SY[0]:SY[1], sx0:sx1]; alpha = shape_alpha(c, 'red')
    for band, tgt in (('r', None), ('y', 46), ('g', 128)):
        save(c if tgt is None else hue(c, tgt, tol=60, smin=.12), alpha, f'hp-{k}-{band}.png', SY[1] - SY[0] and (SY[1] - SY[0]) * sc)
    save(off(c), alpha, f'hp-{k}-off.png', (SY[1] - SY[0]) * sc)
# ---------------- Mana ----------------
F = (328, 873, 2392, 1116); FILL = (403, 946, 2316, 1038)
a = hpm.copy(); dark_fill(a, FILL, k=18)
al = outside_alpha(hpm, F); x0, y0, x1, y1 = F
H_MP = 24; save(a[y0:y1, x0:x1], al, 'mp-frame.png', H_MP); sc = H_MP / (y1 - y0)
geo['mp'] = {'h': H_MP, 'side': round(400 * sc, 2), 'pad': [round((FILL[1] - y0) * sc, 2), round((x1 - FILL[2]) * sc, 2), round((y1 - FILL[3]) * sc, 2), round((FILL[0] - x0) * sc, 2)],
             'fillSide': round(40 * sc, 2)}
c = hpm[FILL[1]:FILL[3], FILL[0]:FILL[2]]; save(c, np.ones(c.shape[:2], np.float32), 'mp-fill.png', (FILL[3] - FILL[1]) * sc)
# ---------------- Actions ----------------
F = (311, 393, 2266, 1057); T = (425, 505, 2150, 942)
a = apa.copy(); dark_fill(a, (T[0] - 2, T[1] - 2, T[2] + 2, T[3] + 2), k=40)
al = outside_alpha(apa, F); x0, y0, x1, y1 = F
H_AP = 34; save(a[y0:y1, x0:x1], al, 'ap-frame.png', H_AP); sc = H_AP / (y1 - y0)
geo['ap'] = {'h': H_AP, 'side': round(390 * sc, 2), 'pad': [round((T[1] - y0) * sc, 2), round((x1 - T[2]) * sc, 2), round((y1 - T[3]) * sc, 2), round((T[0] - x0) * sc, 2)], 'gap': round(35 * sc, 2)}
L = apa[505:942, 425:1270]; R = apa[505:942, 1305:2150]
M = np.concatenate([R[:, :R.shape[1] // 2], L[:, L.shape[1] // 2:]], axis=1)
for k, c in (('l', L), ('m', M), ('r', R)):
    al1 = shape_alpha(c, 'gold'); save(c, al1, f'ap-{k}-on.png', (942 - 505) * sc); save(off(c), al1, f'ap-{k}-off.png', (942 - 505) * sc)
print(json.dumps(geo))

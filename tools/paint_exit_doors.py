#!/usr/bin/env python3
"""Paint the game's way-out doors (v.0639, GM: "change that from a portal to a door"; "lets make a unique saferoom door art").

Usage:  python3 tools/paint_exit_doors.py
Writes: assets/tiles/doors/exitdoor_{safe,guild,plain}.webp (the leaf, 768 x 1056) and exitsign_{safe,guild}.webp (the board over it, 768 x 176)

Each is built as a relief (planks, straps, rivets, an arched window) plus colours, then lit from the top left, so it sits with the painted
boss doors. To swap in a picture from elsewhere, save it over exitdoor_safe.webp: one closed door, edge to edge, no frame, about 8 wide by 11 high.
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd

W, H, OUT = 768, 1056, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'tiles', 'doors')
rgb = lambda *c: np.array(c, float)


def noise(h, w, sy, sx, seed):
    a = nd.gaussian_filter(np.random.default_rng(seed).standard_normal((h, w)), (sy, sx), mode='wrap'); a -= a.min(); return a / a.max()


def mask(h, w, draw):  # smooth-edged shape
    im = Image.new('L', (w * 2, h * 2), 0); draw(ImageDraw.Draw(im), 2); return np.asarray(im.resize((w, h), Image.LANCZOS), float) / 255


def bevel(m, r): return np.clip(nd.distance_transform_edt(m > .5) / r, 0, 1) ** .6


class Relief:
    def __init__(s, h, w): s.h, s.w = h, w; s.z = np.zeros((h, w)); s.c = np.zeros((h, w, 3)); s.gloss = np.zeros((h, w)); s.lit = np.zeros((h, w, 3)); s.k = np.zeros((h, w))
    def lay(s, m, col, up, r=6, gloss=0., rough=0., seed=1):  # a piece on top of what's there
        b = bevel(m, r) * up + rough * noise(s.h, s.w, 3, 3, seed); top = nd.maximum_filter(np.where(m > .5, 0, 0) + s.z, 1); s.z = np.where(m > .5, np.maximum(top, 0) * .25 + 14 + b, s.z); k = m[..., None]; s.c = s.c * (1 - k) + col * k; s.gloss = s.gloss * (1 - m) + gloss * m
    def cut(s, m, down): s.z = np.where(m > .5, -down, s.z)
    def render(s):
        z = nd.gaussian_filter(s.z, .8); gy, gx = np.gradient(z); n = np.stack([-gx, -gy, np.full_like(z, 2.2)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); L = np.array([-.42, -.62, .66]); L /= np.linalg.norm(L)
        d = np.clip(n @ L, 0, 1); ao = np.clip((nd.gaussian_filter(z, 16) - z) / 26, 0, .55) + np.clip((nd.gaussian_filter(z, 5) - z) / 14, 0, .4); sh = np.clip((np.roll(nd.gaussian_filter(z, 3), (9, 6), (0, 1)) - z - 3) / 22, 0, .5)
        hv = L + np.array([0, 0, 1]); hv /= np.linalg.norm(hv); sp = np.clip(n @ hv, 0, 1) ** 26 * s.gloss; out = s.c * (.40 + .92 * d - .0)[..., None] * (1 - np.clip(ao + sh, 0, .78))[..., None] + (sp * 150)[..., None] * rgb(1, .93, .78)
        out = out * (1 - s.k[..., None]) + s.lit * s.k[..., None]; halo = nd.gaussian_filter(s.lit * s.k[..., None], (34, 34, 0)); return np.clip(out + halo * .62 * (1 - s.k[..., None]), 0, 255)


def wood(R, paint, bare, wear, planks=5, seed=3):
    h, w = R.h, R.w; x = np.arange(w)[None].repeat(h, 0).astype(float); y = np.arange(h)[:, None].repeat(w, 1).astype(float); rng = np.random.default_rng(seed); e = np.linspace(0, w, planks + 1) + np.r_[0, rng.uniform(-12, 12, planks - 1), 0]; i = np.clip(np.searchsorted(e, x[0], 'right') - 1, 0, planks - 1); near = np.minimum(x[0] - e[i], e[i + 1] - x[0])[None].repeat(h, 0)
    grain = np.zeros((h, w))
    for k in range(planks):
        q = noise(h, w, 90, 2.2, seed * 10 + k) * .6 + noise(h, w, 40, 7, seed * 20 + k) * .4; warp = (noise(h, w, 60, 30, seed * 30 + k) - .5) * 60; rings = .5 + .5 * np.sin((x + warp) * .30 + k * 2 + 3 * noise(h, w, 120, 20, seed * 40 + k)); grain = np.where(i[None] == k, q * .65 + rings * .35, grain)
    edge = 1 - np.clip(near / 26, 0, 1); damp = np.clip((y - h * .78) / (h * .22), 0, 1); worn = np.clip((noise(h, w, 26, 6, seed + 5) - .60 + wear * .5 * edge + .16 * damp + .10 * (grain - .5)) * 9, 0, 1); tone = (rng.uniform(.88, 1.1, planks))[i][None, :, None]
    R.z = 10 * np.clip(near / 9, 0, 1) ** .5 + 3.4 * grain - 2.0 * worn + 1.2 * noise(h, w, 2, 2, seed + 9); R.c = ((paint * (.80 + .34 * grain)[..., None]) * (1 - worn[..., None]) + bare * (.62 + .62 * grain)[..., None] * worn[..., None]) * tone * (1 - .22 * damp)[..., None]; R.gloss = .10 * (1 - worn)


def metal(R, m, col, up, seed, gloss=.7, r=7):
    n = noise(R.h, R.w, 6, 6, seed); rust = np.clip((noise(R.h, R.w, 14, 14, seed + 1) - .62) * 6, 0, 1)[..., None]; R.lay(m, col * (.72 + .5 * n)[..., None] * (1 - rust * .55) + rgb(112, 66, 36) * rust * .55, up, r, gloss, 1.6, seed)


def rivet(R, x, y, r, col): metal(R, mask(R.h, R.w, lambda d, k: d.ellipse([(x - r) * k, (y - r) * k, (x + r) * k, (y + r) * k], fill=255)), col, 12, int(x + y), .9, r)


def strap(R, y, x1, col, t=30):  # a long hinge with a spear tip
    m = mask(R.h, R.w, lambda d, k: (d.polygon([(-4 * k, (y - t) * k), ((x1 - 90) * k, (y - t * .62) * k), ((x1 - 74) * k, (y - t * 1.05) * k), (x1 * k, y * k), ((x1 - 74) * k, (y + t * 1.05) * k), ((x1 - 90) * k, (y + t * .62) * k), (-4 * k, (y + t) * k)], fill=255))); metal(R, m, col, 11, y, .5); [rivet(R, x, y, 10, col * 1.15) for x in (44, x1 * .36, x1 * .62, x1 - 66)]


def window(R, cx, y0, y1, hw, frame, lit):
    arch = lambda g: lambda d, k: (d.pieslice([(cx - hw - g) * k, (y0 - g) * k, (cx + hw + g) * k, (y0 + 2 * hw + g) * k], 180, 360, fill=255), d.rectangle([(cx - hw - g) * k, (y0 + hw) * k, (cx + hw + g) * k, (y1 + g) * k], fill=255)); big, gl = mask(R.h, R.w, arch(30)), mask(R.h, R.w, arch(0)); metal(R, big, frame, 16, 77, .35, 12)
    y, x = np.mgrid[0:R.h, 0:R.w].astype(float); g = np.exp(-(((x - cx) / (hw * 1.1)) ** 2 + ((y - (y1 - 70)) / (hw * 1.7)) ** 2)); pane = noise(R.h, R.w, 12, 12, 8); col = lit[0] * (1 - g[..., None]) + lit[1] * g[..., None]; a, b = (x - cx + (y - y0)) / 62, (x - cx - (y - y0)) / 62; tint = (np.floor(a) * 7 + np.floor(b) * 13) % 5 / 5; col = col * (.72 + .22 * pane + .16 * tint)[..., None]; lead = np.minimum(np.abs(a - np.round(a)), np.abs(b - np.round(b))) * 62 < 4.6
    edge = np.clip(nd.distance_transform_edt(gl > .5) / 16, 0, 1); R.lit = np.where((lead & (gl > .5))[..., None], rgb(44, 32, 26), col * (.45 + .55 * edge)[..., None]); R.k = np.maximum(R.k, gl); [rivet(R, cx + s * (hw + 15), yy, 8, frame * 1.2) for s in (-1, 1) for yy in (y0 + hw + 10, y1 - 10)]


def handle(R, x, y, col):
    metal(R, mask(R.h, R.w, lambda d, k: d.rounded_rectangle([(x - 30) * k, (y - 84) * k, (x + 30) * k, (y + 92) * k], 22 * k, fill=255)), col * .85, 10, 5, .8); ring = mask(R.h, R.w, lambda d, k: (d.ellipse([(x - 46) * k, (y - 34) * k, (x + 46) * k, (y + 58) * k], fill=255), d.ellipse([(x - 29) * k, (y - 17) * k, (x + 29) * k, (y + 41) * k], fill=0))); metal(R, ring, col * 1.15, 20, 6, 1, 9); rivet(R, x, y - 34, 17, col * 1.2)
    key = mask(R.h, R.w, lambda d, k: (d.ellipse([(x - 8) * k, (y + 62) * k, (x + 8) * k, (y + 78) * k], fill=255), d.polygon([((x - 4) * k, (y + 70) * k), ((x + 4) * k, (y + 70) * k), ((x + 8) * k, (y + 88) * k), ((x - 8) * k, (y + 88) * k)], fill=255))); R.c = R.c * (1 - key[..., None] * .9)


def crest(R, cx, cy, col, inner):  # a shield with a heart: nobody hurts you in here
    s = lambda g: lambda d, k: d.polygon([(px * k, py * k) for px, py in [(cx + sg * (92 + g) * f, cy + (v + (g if v > 0 else -g))) for sg, L in ((-1, [(0, -92), (.55, -100), (1, -112), (1.02, -30), (.90, 30), (.60, 82), (0, 128)]), (1, [(0, 128), (.60, 82), (.90, 30), (1.02, -30), (1, -112), (.55, -100), (0, -92)])) for f, v in L]], fill=255)
    metal(R, mask(R.h, R.w, s(16)), col, 16, 21, .9, 10); m = mask(R.h, R.w, s(-6)); R.lay(m, inner * (.8 + .3 * noise(R.h, R.w, 8, 8, 4))[..., None], 5, 5, .15, 1)
    t = np.linspace(0, 2 * np.pi, 80); hx, hy = 16 * np.sin(t) ** 3, -(13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t)); metal(R, mask(R.h, R.w, lambda d, k: d.polygon([((cx + a * 3.5) * k, (cy - 4 + b * 3.5) * k) for a, b in zip(hx, hy)], fill=255)), col * 1.1, 17, 22, 1, 20)


def save(R, name): os.makedirs(OUT, exist_ok=True); Image.fromarray(R.render().astype('uint8')).save(f'{OUT}/{name}.webp', quality=88, method=6); print(name)


def door(name, paint, bare, wear, iron, brass, lit, badge=None, seed=3):
    R = Relief(H, W); wood(R, paint, bare, wear, 5, seed); metal(R, mask(H, W, lambda d, k: d.rectangle([0, (H - 104) * k, W * k, H * k], fill=255)), brass * .8, 9, 31, .5); [rivet(R, x, y, 9, brass) for x in np.linspace(34, W - 34, 9) for y in (H - 82, H - 24)]
    strap(R, 548, 560, iron); strap(R, 872, 560, iron); window(R, W / 2, 92, 430, 128, brass, lit) if lit else strap(R, 190, 560, iron)
    if badge is not None: crest(R, W / 2 - 40, 700, brass, badge)
    handle(R, W - 100, 640, brass); save(R, 'exitdoor_' + name)


def sign(name, text, paint, ink):
    h, w = 176, 768; R = Relief(h, w); wood(R, paint, rgb(120, 84, 52), .25, 1, 12); fr = mask(h, w, lambda d, k: (d.rectangle([0, 0, w * k, h * k], fill=255), d.rectangle([16 * k, 16 * k, (w - 16) * k, (h - 16) * k], fill=0))); metal(R, fr, rgb(190, 146, 72), 10, 9, .8); f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf', 196); sp = 10
    def letters(d, k):
        ws = [d.textlength(c, font=f) + sp * k for c in text]; x = (w * k - sum(ws)) / 2
        for c, a in zip(text, ws): d.text((x, h * k / 2 + 4), c, font=f, fill=255, anchor='lm'); x += a
    m = mask(h, w, letters); R.lay(m, ink * np.ones((h, w, 1)), 9, 5, .5); save(R, 'exitsign_' + name)


if __name__ == '__main__':
    amber = (rgb(214, 120, 34), rgb(255, 226, 140)); iron, brass = rgb(74, 72, 78), rgb(196, 150, 74)
    door('safe', rgb(38, 104, 92), rgb(136, 98, 62), .34, iron, brass, amber, rgb(120, 34, 34), 3)
    door('guild', rgb(46, 74, 122), rgb(128, 94, 62), .38, iron, brass, amber, rgb(40, 48, 84), 7)
    door('plain', rgb(120, 78, 46), rgb(92, 60, 38), .3, iron, rgb(128, 112, 92), None, None, 11)
    sign('safe', 'SAFEROOM', rgb(30, 66, 60), rgb(244, 208, 124)); sign('guild', 'GUILD', rgb(34, 46, 84), rgb(244, 208, 124))

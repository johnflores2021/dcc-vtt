#!/usr/bin/env python3
"""Draws the System AI Game Show skin pieces into assets/skin/show-*.png.
Run: python3 tools/make_show_skin.py   (needs: pip install cairocffi numpy)
Every piece is drawn at 2x and used as a 9-slice border-image; the slice numbers in
src/js/screens/1535-game-show-skin.js are in these pixels."""
import math, os, random
import numpy as np
import cairocffi as cairo

OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'skin')
CYAN = (0.13, 0.83, 0.93)
GOLD = (0.98, 0.75, 0.14)
RED = (0.96, 0.25, 0.37)
rng = np.random.default_rng(7)


def surf(w, h):
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, w, h)
    return s, cairo.Context(s)


def noise_surface(w, h, amt=26, streak=False):
    """grey grain (premultiplied ARGB) — optional horizontal brushed streaks"""
    n = rng.normal(0, 1, (h, w))
    if streak:
        n = 0.45 * n + 0.55 * np.repeat(rng.normal(0, 1, (h, 1)), w, axis=1)
    v = np.clip(128 + n * 60, 0, 255).astype(np.uint8)
    a = np.full((h, w), amt, np.uint8)
    pm = (v.astype(np.uint16) * a // 255).astype(np.uint8)
    arr = np.dstack([pm, pm, pm, a]).copy()
    s = cairo.ImageSurface.create_for_data(bytearray(arr.tobytes()), cairo.FORMAT_ARGB32, w, h, w * 4)
    s._keep = arr
    return s


def chamfer(c, x, y, w, h, k):
    c.new_path()
    c.move_to(x + k, y); c.line_to(x + w - k, y); c.line_to(x + w, y + k); c.line_to(x + w, y + h - k)
    c.line_to(x + w - k, y + h); c.line_to(x + k, y + h); c.line_to(x, y + h - k); c.line_to(x, y + k); c.close_path()


def rrect(c, x, y, w, h, r):
    c.new_path()
    c.arc(x + w - r, y + r, r, -math.pi / 2, 0); c.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    c.arc(x + r, y + h - r, r, math.pi / 2, math.pi); c.arc(x + r, y + r, r, math.pi, 1.5 * math.pi); c.close_path()


def hexes(c, w, h, size, alpha, col=CYAN):
    c.save(); c.set_source_rgba(*col, alpha); c.set_line_width(1)
    dx, dy = size * 1.5, size * math.sqrt(3)
    for i in range(-1, int(w / dx) + 2):
        for j in range(-1, int(h / dy) + 2):
            cx, cy = i * dx, j * dy + (dy / 2 if i % 2 else 0)
            for k in range(6):
                a1, a2 = math.pi / 3 * k, math.pi / 3 * (k + 1)
                c.move_to(cx + size * math.cos(a1), cy + size * math.sin(a1)); c.line_to(cx + size * math.cos(a2), cy + size * math.sin(a2))
    c.stroke(); c.restore()


def scan(c, w, h, alpha):
    c.save(); c.set_source_rgba(0, 0, 0, alpha)
    for y in range(0, h, 3): c.rectangle(0, y, w, 1)
    c.fill(); c.restore()


def fill_plate(c, path, w, h, top, bot, grain=24, hexa=0.05, hexcol=CYAN, streak=True):
    path(); c.save(); c.clip()
    g = cairo.LinearGradient(0, 0, 0, h); g.add_color_stop_rgb(0, *top); g.add_color_stop_rgb(1, *bot)
    c.set_source(g); c.paint()
    if hexa: hexes(c, w, h, 9, hexa, hexcol)
    c.set_source_surface(noise_surface(w, h, grain, streak)); c.paint()
    c.restore()


def gloss(c, path, w, h, a=0.16):
    path(); c.save(); c.clip()
    g = cairo.LinearGradient(0, 0, 0, h * 0.55); g.add_color_stop_rgba(0, 1, 1, 1, a); g.add_color_stop_rgba(1, 1, 1, 1, 0)
    c.set_source(g); c.rectangle(0, 0, w, h * 0.5); c.fill(); c.restore()


def rim(c, path, col, a, lw):
    path(); c.set_source_rgba(*col, a); c.set_line_width(lw); c.stroke()


def glow_rim(c, path, col, lw=2, a=0.9):
    for wdt, al in ((lw + 6, 0.08), (lw + 3, 0.18)):
        rim(c, path, col, al * a, wdt)
    rim(c, path, col, a, lw)


def save(s, name):
    s.write_to_png(os.path.join(OUT, name)); print('wrote', name, s.get_width(), 'x', s.get_height())


# ---------- buttons (slice 16) ----------
def button(name, top, bot, rimcol, rima, textlight=True, pressed=False, hexa=0.06, inner=None):
    W, H = 120, 48
    s, c = surf(W, H)
    p = lambda: chamfer(c, 2, 2, W - 4, H - 4, 8)
    fill_plate(c, p, W, H, top, bot, grain=22, hexa=hexa, hexcol=rimcol)
    if pressed:  # inner shadow
        p(); c.save(); c.clip()
        g = cairo.LinearGradient(0, 0, 0, 14); g.add_color_stop_rgba(0, 0, 0, 0, .55); g.add_color_stop_rgba(1, 0, 0, 0, 0)
        c.set_source(g); c.paint(); c.restore()
    else:
        gloss(c, p, W, H, .14 if textlight else .35)
    # inner bevel line
    chamfer(c, 4.5, 4.5, W - 9, H - 9, 6.5); c.set_source_rgba(1, 1, 1, .07 if textlight else .25); c.set_line_width(1); c.stroke()
    # bottom shade
    p(); c.save(); c.clip(); c.set_source_rgba(0, 0, 0, .35); c.rectangle(0, H - 8, W, 8); c.fill(); c.restore()
    glow_rim(c, p, rimcol, 1.6, rima)
    # corner ticks (the System AI "bracket" look)
    c.set_source_rgba(*(inner or rimcol), min(1, rima + .2)); c.set_line_width(2)
    for (x, y, dx, dy) in ((3, 13, 0, -1), (W - 3, 13, 0, -1), (3, H - 13, 0, 1), (W - 3, H - 13, 0, 1)):
        c.move_to(x, y); c.line_to(x, y + dy * 6)
    c.stroke()
    save(s, name)


button('show-btn.png', (0.11, 0.15, 0.22), (0.04, 0.06, 0.10), CYAN, .55)
button('show-btn-primary.png', (1.0, 0.84, 0.36), (0.80, 0.44, 0.04), (1.0, 0.92, 0.6), .95, textlight=False, hexa=0.07, inner=(1, 1, .85))
button('show-btn-pressed.png', (0.03, 0.05, 0.09), (0.08, 0.12, 0.18), CYAN, .95, pressed=True)
button('show-btn-danger.png', (0.38, 0.07, 0.13), (0.16, 0.02, 0.06), RED, .8)

# ---------- close button ----------
s, c = surf(64, 64)
p = lambda: chamfer(c, 6, 6, 52, 52, 12)
fill_plate(c, p, 64, 64, (0.40, 0.07, 0.13), (0.15, 0.02, 0.05), hexa=0.06, hexcol=RED)
gloss(c, p, 64, 64, .18); glow_rim(c, p, RED, 2, .9)
c.set_source_rgba(1, .9, .92, .95); c.set_line_width(5); c.set_line_cap(cairo.LINE_CAP_ROUND)
c.move_to(22, 22); c.line_to(42, 42); c.move_to(42, 22); c.line_to(22, 42); c.stroke()
save(s, 'show-btn-close.png')


# ---------- frames ----------
def frame(name, W, k, col, lw, bracket, fillA=(0.06, 0.08, 0.13), fillB=(0.025, 0.035, 0.06), header=False):
    s, c = surf(W, W)
    p = lambda: chamfer(c, 4, 4, W - 8, W - 8, k)
    fill_plate(c, p, W, W, fillA, fillB, grain=16, hexa=0.045, streak=False)
    p(); c.save(); c.clip(); scan(c, W, W, .12); c.restore()
    # inner thin line
    chamfer(c, 4 + lw + 4, 4 + lw + 4, W - 16 - 2 * lw, W - 16 - 2 * lw, max(2, k - 6)); c.set_source_rgba(*col, .16); c.set_line_width(1); c.stroke()
    glow_rim(c, p, col, lw, .75)
    # gold corner brackets
    c.set_source_rgba(*GOLD, .95); c.set_line_width(3)
    b = bracket
    for (x, y, sx, sy) in ((4, 4, 1, 1), (W - 4, 4, -1, 1), (4, W - 4, 1, -1), (W - 4, W - 4, -1, -1)):
        c.move_to(x + sx * (k + b), y); c.line_to(x + sx * k, y); c.line_to(x, y + sy * k); c.line_to(x, y + sy * (k + b))
    c.stroke()
    save(s, name)


frame('show-frame-card.png', 64, 7, CYAN, 1.2, 6)
frame('show-frame-panel.png', 128, 14, CYAN, 1.6, 12)
frame('show-frame-modal.png', 160, 20, CYAN, 2.2, 18)


# ---------- tabs ----------
def tab(name, on):
    W, H = 120, 44
    s, c = surf(W, H)
    def p():
        c.new_path(); c.move_to(2, H); c.line_to(2, 10); c.line_to(10, 2); c.line_to(W - 10, 2); c.line_to(W - 2, 10); c.line_to(W - 2, H); c.close_path()
    if on:
        fill_plate(c, p, W, H, (0.10, 0.30, 0.38), (0.04, 0.10, 0.15), hexa=.08)
        gloss(c, p, W, H, .16); glow_rim(c, p, CYAN, 1.6, .95)
        c.set_source_rgba(*CYAN, 1); c.rectangle(14, H - 4, W - 28, 3); c.fill()
    else:
        fill_plate(c, p, W, H, (0.08, 0.10, 0.15), (0.04, 0.05, 0.08), hexa=.04)
        rim(c, p, CYAN, .28, 1.2)
    save(s, name)


tab('show-tab.png', False); tab('show-tab-on.png', True)


# ---------- toggles ----------
def toggle(name, on):
    W, H = 88, 40
    s, c = surf(W, H)
    p = lambda: rrect(c, 3, 6, W - 6, H - 12, 14)
    col = (0.20, 0.83, 0.60) if on else (0.35, 0.40, 0.50)
    fill_plate(c, p, W, H, (0.03, 0.05, 0.08), (0.08, 0.11, 0.16), hexa=0)
    if on:
        p(); c.save(); c.clip(); c.set_source_rgba(*col, .28); c.paint(); c.restore()
    rim(c, p, col, .8, 1.5)
    kx = W - 22 if on else 22
    g = cairo.RadialGradient(kx - 4, H / 2 - 5, 2, kx, H / 2, 15)
    g.add_color_stop_rgb(0, .95, .97, 1); g.add_color_stop_rgb(1, .45, .50, .58)
    c.arc(kx, H / 2, 13, 0, 2 * math.pi); c.set_source(g); c.fill_preserve(); c.set_source_rgba(0, 0, 0, .5); c.set_line_width(1); c.stroke()
    c.arc(kx, H / 2, 5, 0, 2 * math.pi); c.set_source_rgba(*col, 1 if on else .5); c.fill()
    save(s, name)


toggle('show-toggle-off.png', False); toggle('show-toggle-on.png', True)

# ---------- drop-down (slice 16 left / 40 right) ----------
W, H = 160, 44
s, c = surf(W, H)
p = lambda: chamfer(c, 2, 2, W - 4, H - 4, 7)
fill_plate(c, p, W, H, (0.05, 0.07, 0.11), (0.09, 0.12, 0.18), hexa=.04)
rim(c, p, CYAN, .5, 1.4)
c.set_source_rgba(*CYAN, .35); c.rectangle(W - 36, 8, 1, H - 16); c.fill()
c.set_source_rgba(*CYAN, .95); c.move_to(W - 25, 18); c.line_to(W - 13, 18); c.line_to(W - 19, 27); c.close_path(); c.fill()
save(s, 'show-dropdown.png')


# ---------- unit frames (party / hostile): 9-slice, left slice 20 ----------
def unit(name, col, accent):
    W, H = 200, 96
    s, c = surf(W, H)
    p = lambda: chamfer(c, 3, 3, W - 6, H - 6, 12)
    fill_plate(c, p, W, H, (0.07, 0.09, 0.14), (0.02, 0.03, 0.05), grain=18, hexa=.05, hexcol=col)
    gloss(c, p, W, H, .09)
    # coloured side strip
    p(); c.save(); c.clip()
    g = cairo.LinearGradient(0, 0, 26, 0); g.add_color_stop_rgba(0, *col, .35); g.add_color_stop_rgba(1, *col, 0)
    c.set_source(g); c.rectangle(0, 0, 26, H); c.fill(); c.restore()
    glow_rim(c, p, col, 1.5, .8)
    c.set_source_rgba(*accent, .95); c.set_line_width(3)
    c.move_to(3, 30); c.line_to(3, 15); c.line_to(15, 3); c.line_to(40, 3)
    c.move_to(W - 3, H - 30); c.line_to(W - 3, H - 15); c.line_to(W - 15, H - 3); c.line_to(W - 40, H - 3)
    c.stroke()
    save(s, name)


unit('show-unit-party.png', CYAN, GOLD)
unit('show-unit-hostile.png', RED, (1.0, 0.55, 0.30))
unit('show-unit-sel.png', GOLD, (1, 1, .8))

# ---------- portrait ring ----------
S = 96
s, c = surf(S, S)
cx = cy = S / 2
for r, w, col, a in ((44, 6, (0, 0, 0), .55), (42, 5, (0.55, 0.62, 0.72), 1), (42, 1.2, (1, 1, 1), .5), (38.5, 1.5, CYAN, .9)):
    c.arc(cx, cy, r, 0, 2 * math.pi); c.set_source_rgba(*col, a); c.set_line_width(w); c.stroke()
g = cairo.LinearGradient(0, 0, 0, S); g.add_color_stop_rgba(0, 1, 1, 1, .55); g.add_color_stop_rgba(.5, 1, 1, 1, 0)
c.arc(cx, cy, 42, math.pi * 1.1, math.pi * 1.9); c.set_source(g); c.set_line_width(4); c.stroke()
c.set_source_rgba(*GOLD, 1)
for ang in (-90, 30, 150):
    a = math.radians(ang); x, y = cx + 42 * math.cos(a), cy + 42 * math.sin(a)
    c.save(); c.translate(x, y); c.rotate(a + math.pi / 4); c.rectangle(-4, -4, 8, 8); c.fill(); c.restore()
save(s, 'show-ring.png')

# ---------- bar trough ----------
W, H = 64, 20
s, c = surf(W, H)
p = lambda: rrect(c, 1, 2, W - 2, H - 4, 4)
fill_plate(c, p, W, H, (0.02, 0.03, 0.05), (0.07, 0.09, 0.13), hexa=0)
rim(c, p, (0.4, 0.47, 0.58), .7, 1)
save(s, 'show-bar.png')

"""v.0615: more colours in the game's one props picture (assets/tiles/gaslamp/gaslamp_props.webp), in the free strip along its bottom, for the other Bogbricks quarters.
The places must match KIT_RECTS in src/js/screens/1598-gaslamp-kit.js. Run once more after tools/paint_shopfronts.py, which redraws that strip."""
import os
import numpy as np
from PIL import Image, ImageFilter
D = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets/tiles/gaslamp/'); Y, S = 880, 128
SW = {'bark': ((74, 66, 50), 'grain', 26), 'moss': ((86, 112, 44), 'blot', 34), 'drift': ((138, 126, 104), 'grain', 24), 'reed': ((112, 128, 62), 'grain', 26), 'orange2': ((238, 120, 34), 'petal', 30), 'yellow': ((244, 196, 56), 'petal', 26), 'magenta': ((198, 52, 120), 'petal', 30), 'blue': ((76, 92, 206), 'petal', 30),
      'violet': ((146, 72, 178), 'petal', 28), 'velvet': ((122, 20, 34), 'fold', 34), 'gold': ((206, 164, 74), 'blot', 30), 'navy': ((34, 48, 84), 'blot', 14), 'lacquer': ((22, 20, 22), 'blot', 8), 'ivory': ((226, 218, 196), 'blot', 10), 'mud': ((78, 62, 44), 'blot', 22), 'fungus': ((88, 206, 208), 'blot', 26)}
R = np.random.default_rng(5); im = Image.open(D + 'gaslamp_props.webp').convert('RGB'); gl = Image.open(D + 'gaslamp_props_glow.webp').convert('RGB'); print(im.size, gl.size); k = gl.width / im.width
print('was there anything here?', np.asarray(im.crop((0, Y, 2048, Y + S))).max(), np.asarray(im.crop((0, Y, 2048, Y + S))).std().round(1))
def blur(a, x, y): h, w = a.shape; b = Image.fromarray(((a - a.min()) / np.ptp(a) * 255).astype('uint8')).resize((w * 1, h * 1)); b = b.resize((max(1, w // x), max(1, h // y)), Image.BOX).resize((w, h), Image.BICUBIC); return np.asarray(b).astype(float) / 127.5 - 1
for i, (n, (c, how, v)) in enumerate(SW.items()):
    a = R.random((S, S)); u = np.linspace(-1, 1, S)
    t = {'grain': .7 * blur(a, 40, 3) + .5 * blur(R.random((S, S)), 14, 6), 'blot': .7 * blur(a, 16, 16) + .4 * blur(R.random((S, S)), 5, 5), 'petal': np.tile(np.cos(u * 14) * .25 - np.abs(u) * .5 + .2, (S, 1)) + np.linspace(.5, -.6, S)[:, None], 'fold': np.tile(np.sin(u * 19) * .8, (S, 1)) + .2 * blur(a, 9, 9)}[how]
    p = np.clip(np.array(c)[None, None, :] + t[..., None] * v, 0, 255).astype('uint8'); im.paste(Image.fromarray(p), (i * S, Y)); g = Image.fromarray((p * (.75 if n == 'fungus' else 0)).astype('uint8')).resize((round(S * k),) * 2); gl.paste(g, (round(i * S * k), round(Y * k)))
im.save(D + 'gaslamp_props.webp', quality=90, method=6); gl.save(D + 'gaslamp_props_glow.webp', quality=88, method=6); print({n: [i * S, Y, S, S] for i, n in enumerate(SW)})

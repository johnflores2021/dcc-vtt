#!/usr/bin/env python3
"""v.0632: the sewer pipes' rust (assets/tiles/drains/tex_pipe_1.webp), taken off the GM's own painted pipe in wall3d_rings.webp: its middle, with the painted shading evened out (the real light does that now) and mirrored so it repeats.
Run from the repo folder: python tools/cut_pipe.py"""
import cv2, numpy as np
im = cv2.imread('assets/tiles/drains/wall3d_rings.webp')[..., :3].astype(np.float32); L = [im[a:b, 103:146] for a, b in ((4, 158), (346, 436))]; out = []
for p in L: g = p.mean(2); col = cv2.GaussianBlur(g.mean(0)[None], (0, 0), 4)[0]; row = cv2.GaussianBlur(g.mean(1)[:, None], (0, 0), 14)[:, 0]; out.append(p * (g.mean() / col)[None, :, None] * (g.mean() / row)[:, None, None])
m = out[0].mean(); s = np.vstack([out[0], out[1] * m / out[1].mean()]); s = np.hstack([s, s[:, ::-1]]); s = np.vstack([s, s[::-1]]); s = cv2.resize(s, (256, 512), interpolation=cv2.INTER_CUBIC); s = np.clip((s - s.mean()) * 1.1 + s.mean() * 1.12, 0, 255)
cv2.imwrite('assets/tiles/drains/tex_pipe_1.webp', s.astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])

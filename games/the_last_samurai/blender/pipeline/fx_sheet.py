"""Packs the frames that fx_sim.py rendered into the one sheet the game loads (needs Python with Pillow and numpy).

  python blender/pipeline/fx_sheet.py <folder with flame/ blast/ puff/> <full-size.png> <game.webp> <quality>

1024 x 1024: flame, 32 frames of 64 x 128 (a loop) | blast, 24 of 128 x 128 | puff, 16 of 128 x 128.
"""
import sys, glob, os
import numpy as np
from PIL import Image
src, full, out, q = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
load = lambda n: [np.asarray(Image.open(f).convert('RGBA'), np.float32) / 255 for f in sorted(glob.glob(os.path.join(src, n, '*.png')))]
sheet = np.zeros((1024, 1024, 4), np.float32)

# Fire: the last frames fade into the ones before the first, so that it repeats without a jump.
F = [f[..., :3] for f in load('flame')]
loop = [F[i + 8] if i < 24 else F[i + 8] * (1 - (i - 23) / 9) + F[i - 24] * ((i - 23) / 9) for i in range(32)]
lit = np.max([f.max(axis=2) for f in loop], axis=0) > 0.06
ys, xs = np.where(lit)
bottom, h = min(256, ys.max() + 6), max(ys.max() - ys.min() + 12, (xs.max() - xs.min() + 8) * 2)
h += h % 2; cx = int(xs.min() + xs.max()) // 2
for i, f in enumerate(loop):
    big = np.zeros((512 + 256, 384, 3), np.float32); big[256:512, 128:256] = f
    c = big[256 + bottom - h:256 + bottom, 128 + cx - h // 4:128 + cx + h // 4]
    im = np.asarray(Image.fromarray((c * 255).astype(np.uint8)).resize((64, 128), Image.LANCZOS), np.float32) / 255
    x, y = (i % 16) * 64, (i // 16) * 128
    e = np.minimum(1, np.minimum(np.arange(64), 63 - np.arange(64)) / 5)[None, :, None]
    sheet[y:y + 128, x:x + 64, :3] = im * e; sheet[y:y + 128, x:x + 64, 3] = 1

def blur(v, r):
    g = np.exp(-0.5 * (np.arange(-2 * r, 2 * r + 1) / r) ** 2); g /= g.sum()
    for ax in (0, 1): v = np.apply_along_axis(lambda m: np.convolve(m, g, 'same'), ax, v)
    return v

# Clouds: the window follows the cloud, because the game moves it itself.
def cloud(frames, n, row, win):
    for i in range(n):
        f = frames[i]; a = f[..., 3]
        ys, xs = np.where(a > 0.05)
        cy, cx = (ys.min() + ys.max()) / 2, (xs.min() + xs.max()) / 2
        big = np.zeros((576, 576, 4), np.float32); big[192:384, 192:384] = f
        y0, x0 = int(192 + cy - win / 2), int(192 + cx - win / 2)
        c = big[y0:y0 + win, x0:x0 + win]
        rgb = c[..., :3] * c[..., 3:]; k = c[..., 3:]
        # Spread the color past the edge, or a dark line shows around the cloud.
        fill = np.zeros_like(rgb); fill[:] = rgb.sum((0, 1)) / max(1e-4, k.sum())
        for r in (16, 6, 2):
            br, bk = blur(rgb, r), blur(k, r); w = np.clip(bk * 8, 0, 1); fill = fill * (1 - w) + br / np.maximum(bk, 1e-4) * w
        col = np.where(k > 0.6, c[..., :3], fill)
        g = np.linspace(-1, 1, win); edge = np.clip((1 - np.maximum(np.abs(g)[None, :], np.abs(g)[:, None])) / 0.14, 0, 1)
        top = np.clip((np.arange(win) + y0 - 192) / 20, 0, 1)[:, None] if ys.min() < 3 else 1  # it left the picture here
        cell = np.dstack([col, c[..., 3] * edge * top])
        cell = np.stack([np.asarray(Image.fromarray(cell[..., j].astype(np.float32)).resize((128, 128), Image.LANCZOS)) for j in range(4)], 2)
        x, y = (i % 8) * 128, (row + i // 8) * 128
        sheet[y:y + 128, x:x + 128] = cell
cloud(load('blast'), 24, 2, 128)
cloud(load('puff'), 16, 5, 112)
sheet[896:, :, :] = 0
im = Image.fromarray((np.clip(sheet, 0, 1) * 255 + 0.5).astype(np.uint8))
im.save(full, optimize=True)
im.save(out, 'WEBP', quality=q, alpha_quality=80, exact=True, method=6)
print(out, os.path.getsize(out) // 1024, 'KB')

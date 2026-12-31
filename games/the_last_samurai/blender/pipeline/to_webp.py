"""Turns full-size PNG exports into the WebP files the game loads (needs Python with Pillow).

  python blender/pipeline/to_webp.py cutout <in.png> <out.webp> <size> <quality>
  python blender/pipeline/to_webp.py plain  <in.png> <out.webp> <width or 0> <quality>

"cutout" also spreads the color past the edges of each shape, so leaves get no dark outline.
"""
import sys
from PIL import Image, ImageFilter
mode, src, out, size, q = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5])
im = Image.open(src)
if mode == 'cutout':
    im = im.convert('RGBA')
    if size and size != im.width: im = im.resize((size, size), Image.LANCZOS)
    a = im.getchannel('A')
    pre = Image.new('RGB', im.size); pre.paste(im.convert('RGB'), mask=a)
    fill, w = pre, a
    for r in (48, 16, 6, 2):  # Wide blurs first, sharper ones over them.
        c, k = pre.filter(ImageFilter.GaussianBlur(r)), a.filter(ImageFilter.GaussianBlur(r))
        px = Image.merge('RGB', [Image.eval(ch, lambda v: v) for ch in c.split()])
        cp, kp = px.load(), k.load()
        lay = Image.new('RGBA', im.size); lp = lay.load()
        for y in range(im.height):
            for x in range(im.width):
                t = kp[x, y]
                if t > 1:
                    p = cp[x, y]; lp[x, y] = (min(255, p[0] * 255 // t), min(255, p[1] * 255 // t), min(255, p[2] * 255 // t), min(255, t * 8))
        if r == 48: base = Image.new('RGBA', im.size, (120, 120, 110, 255))
        base = Image.alpha_composite(base, lay)
    solid = a.point(lambda v: 255 if v > 200 else 0)
    base.paste(im.convert('RGB').convert('RGBA'), mask=solid)
    base = base.convert('RGB'); base.putalpha(a)
    base.save(out, 'WEBP', quality=q, alpha_quality=80, exact=True, method=6)
else:
    if size and size != im.width: im = im.resize((size, round(im.height * size / im.width)), Image.LANCZOS)
    im.save(out, 'WEBP', quality=q, alpha_quality=80, method=6)
import os
print(out, os.path.getsize(out) // 1024, 'KB')

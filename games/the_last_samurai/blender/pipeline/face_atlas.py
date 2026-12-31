"""The faces of the characters in one picture: assets/textures/characters/faces.webp.

Takes the unrolled skins from humans.py and paints brows, stubble, lines, lashes and Hiroshi's scar on
them, plus an iris for the eyes. Plain Python with Pillow: python face_atlas.py
"""
import os, math, random
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

HERE = os.path.dirname(os.path.abspath(__file__)); G = os.path.join(HERE, '..', '..')
SRC, OUT = os.path.join(HERE, '..', 'characters', 'humans'), os.path.join(G, 'assets', 'textures', 'characters')
C = 512
# name: cell (column, row from the top), brow color, brow weight, stubble, saturation, brightness
FACES = {'hiroshi': ((0, 0), (22, 15, 12), 1., .5, 1.02, .90), 'warrior': ((1, 0), (24, 17, 14), 1.25, .8, 1.05, .82), 'sumo': ((2, 0), (24, 16, 13), 1.1, .25, 1.05, .92),
         'elder': ((0, 1), (120, 112, 104), 1.2, .5, .9, .95), 'woman': ((1, 1), (30, 20, 18), .55, 0, 1., .97)}


def eyes_of(im):
    """The red eye holes tell where the eyes are."""
    px = im.load(); L, R = [], []
    for y in range(185, 238):
        for x in range(120, 400):
            r, g, b = px[x, y][:3]
            if r > 140 and g < 112 and b < 115 and r - g > 75: (L if x < 256 else R).append((x, y))
    c = lambda p: (sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p))
    return c(L), c(R)


def strokes(d, pts, n, length, color, rnd, width=1, spread=5):
    for _ in range(n):
        t = rnd.random(); k = min(int(t * (len(pts) - 1)), len(pts) - 2); f = t * (len(pts) - 1) - k
        x = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f; y = pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f
        thick = spread * math.sin(math.pi * min(.15 + t * .85, 1)) + .8
        y += rnd.uniform(-thick, thick); x += rnd.uniform(-1.5, 1.5)
        dx = pts[k + 1][0] - pts[k][0]; s = 1 if dx > 0 else -1
        a = math.radians(rnd.uniform(-38, -5) * (1 - t * .8))
        d.line([(x, y), (x + s * math.cos(a) * length, y + math.sin(a) * length)], fill=color + (rnd.randint(110, 215),), width=width)


atlas = Image.new('RGB', (C * 3, C * 2), (120, 90, 70))
for name, (cell, brow, bw, stub, sat, bri) in FACES.items():
    rnd = random.Random(name)
    src = Image.open(os.path.join(SRC, name + '_skin.png')).convert('RGBA'); rgb = src.convert('RGB')
    (lx, ly), (rx, ry) = eyes_of(rgb)
    # Fill what the scan left empty with skin, so no dark edge bleeds in.
    base = Image.new('RGB', (C, C), rgb.getpixel((256, 440 if name != 'sumo' else 420))); blur = rgb.filter(ImageFilter.GaussianBlur(3))
    base.paste(rgb, (0, 0), src.getchannel('A').filter(ImageFilter.MinFilter(5)))
    d = ImageDraw.Draw(base, 'RGBA')
    for x, y in ((lx, ly), (rx, ry)): d.ellipse((x - 22, y - 9, x + 22, y + 10), fill=(58, 34, 28, 255))
    base = ImageEnhance.Brightness(ImageEnhance.Color(base).enhance(sat)).enhance(bri)
    # Soft shading: deeper sockets, cheeks and jaw.
    sh = Image.new('L', (C, C), 0); q = ImageDraw.Draw(sh)
    for s, (x, y) in ((-1, (lx, ly)), (1, (rx, ry))):
        q.ellipse((x - 34, y - 24, x + 34, y + 18), fill=105)
        q.polygon([(x + s * 30, y + 60), (x + s * 8, y + 120), (x + s * 42, y + 96)], fill=22 if name == 'woman' else 72)
    if stub:
        q.ellipse((256 - 88, ly + 92, 256 + 88, ly + 212), fill=int(88 * stub))
    sh = sh.filter(ImageFilter.GaussianBlur(11)); base = Image.composite(Image.new('RGB', (C, C), (62, 38, 30)), base, sh)
    lay = Image.new('RGBA', (C, C), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    for s, (x, y) in ((-1, (lx, ly)), (1, (rx, ry))):
        drop = 0 if name in ('elder', 'woman') else 6  # Stern: the inner end sits lower.
        pts = [(x - s * 20, y - 21 + drop), (x - s * 4, y - 27 + drop * .4), (x + s * 14, y - 29), (x + s * 34, y - 20)]
        strokes(d, pts, int(330 * bw), 10, brow, rnd, 1, 4.6 * bw)
        d.arc((x - 23, y - 11, x + 23, y + 13), 195, 345, fill=(18, 11, 9, 235), width=3)  # Lash line.
        d.arc((x - 21, y - 9, x + 21, y + 12), 20, 160, fill=(50, 28, 22, 130), width=1)
    if stub:
        for _ in range(int(5200 * stub)):
            x, y = rnd.uniform(lx - 45, rx + 45), rnd.uniform(ly + 82, ly + 215)
            m = abs(x - 256) / 100; mouth = abs(x - 256) < 40 and abs(y - (ly + 133)) < 26
            jaw = y > ly + 105 + (1 - m) * 26 or y < ly + 112
            e = ((x - 256) / 96) ** 2 + ((y - (ly + 92)) / 122) ** 2
            if mouth or not jaw or rnd.random() < max(0, (e - .45) / .5): continue
            d.line([(x, y), (x + rnd.uniform(-1, 1), y + rnd.uniform(1.5, 3.5))], fill=brow + (rnd.randint(40, 120),), width=1)
    if name == 'hiroshi':  # The old cut over the left eye.
        cut = [(rx - 6, ry - 50), (rx + 1, ry - 24), (rx + 7, ry + 10), (rx + 13, ry + 46)]
        d.line(cut, fill=(150, 78, 66, 230), width=5, joint='curve'); d.line([(a + 1, b) for a, b in cut], fill=(226, 172, 150, 235), width=2)
    if name == 'warrior':
        for y in (0, 11, 23): d.arc((200, 122 + y, 312, 150 + y), 200, 340, fill=(84, 50, 38, 60), width=2)
    if name == 'woman':
        d.ellipse((256 - 25, ly + 117, 256 + 25, ly + 143), fill=(168, 44, 42, 55))
    lay = lay.filter(ImageFilter.GaussianBlur(.45)); base.paste(lay, (0, 0), lay)
    atlas.paste(base, (cell[0] * C, cell[1] * C))
# The eye: seen from the front it fills the middle of its cell.
e = Image.new('RGB', (C, C), (214, 204, 194)); d = ImageDraw.Draw(e, 'RGBA'); rnd = random.Random(4)
for _ in range(60):
    a = rnd.uniform(0, 6.28); d.line([(256 + math.cos(a) * 256, 256 + math.sin(a) * 256), (256 + math.cos(a + .1) * 150, 256 + math.sin(a + .1) * 150)], fill=(180, 90, 80, 40), width=2)
d.ellipse((256 - 122, 256 - 122, 256 + 122, 256 + 122), fill=(24, 13, 8, 255))
for i in range(260):
    a = i / 260 * 6.283; r = rnd.uniform(70, 112); k = rnd.randint(0, 46)
    d.line([(256 + math.cos(a) * 46, 256 + math.sin(a) * 46), (256 + math.cos(a) * r, 256 + math.sin(a) * r)], fill=(62 + k, 34 + k // 2, 16, 190), width=3)
d.ellipse((256 - 48, 256 - 48, 256 + 48, 256 + 48), fill=(6, 4, 4, 255)); d.ellipse((278, 190, 312, 224), fill=(255, 255, 255, 230))
atlas.paste(e.filter(ImageFilter.GaussianBlur(2)), (C * 2, C))
os.makedirs(OUT, exist_ok=True)
os.makedirs(os.path.join(HERE, '..', 'exports'), exist_ok=True)
atlas.save(os.path.join(HERE, '..', 'exports', 'faces.png'))
f = os.path.join(OUT, 'faces.webp'); atlas.resize((1152, 768), Image.LANCZOS).save(f, quality=78, method=6)
print(f, os.path.getsize(f) // 1024, 'KB')

"""Builds the game's shared surface library (assets/textures/surfaces).

Every prop, building, rock, tree trunk and suit of armour in the game is drawn with these surfaces.
Each one is a pair of WebP files:

  <name>_c.webp  color, normalized to one brightness so the game can tint it, and
  <name>_p.webp  a grey 2 x 2 mosaic: normal X | normal Y over roughness | height (with cavity).
                 A mosaic, because WebP stores color at half size, which ruins normal maps.

Sources: CC0 photo scans from Poly Haven (ids below; download each at 1k, JPG, into <raw>/<name>/),
and patterns made in this script. Run from the game's folder:

  blender --background --factory-startup --python blender/pipeline/surfaces.py -- <raw folder> [names]
"""
import sys, os, glob
import numpy as np
import bpy

ARGS = sys.argv[sys.argv.index('--') + 1:]
RAW = ARGS[0]
ONLY = set(ARGS[1:])
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'assets', 'textures', 'surfaces'))

# name: (Poly Haven id, how much of the photo's own hue is kept, large-scale evening-out)
SCANS = {
    'dirt': ('dirt_floor', .8, .6), 'grass': ('leafy_grass', .45, .6), 'litter': ('forrest_ground_01', .5, .6),
    'rock': ('rock_face_03', .7, .5), 'snow': ('snow_02', .3, .9), 'pave': ('pavement_01', .8, .7),
    'gravel': ('gravel_floor', .8, .7), 'granite': ('rock_01', .8, .8), 'ishigaki': ('japanese_stone_wall', .8, .5),
    'planks': ('japanese_cedar_planks', .1, .35), 'beam': ('raw_wooden_floor_01', .7, .7),
    'thatch': ('reed_roof_03', .7, .7), 'bark': ('japanese_camphor_bark', .8, .7),
    'plaster': ('painted_plaster_wall', .5, .5), 'cloth': ('rough_linen', 0, .9),
    'iron': ('metal_plate_02', .7, .5), 'ash': ('burned_ground_01', .8, .6),
}


# ------------------------------------------------------------------ image helpers (arrays run top to bottom)
def load(path, size=1024):
    im = bpy.data.images.load(path)
    im.colorspace_settings.name = 'Non-Color'
    if im.size[0] != size or im.size[1] != size:
        im.scale(size, size)
    a = np.empty(size * size * 4, np.float32)
    im.pixels.foreach_get(a)
    bpy.data.images.remove(im)
    return a.reshape(size, size, 4)[::-1, :, :3].copy()


def save(a, path, quality):
    h, w = a.shape[:2]
    rgba = np.ones((h, w, 4), np.float32)
    rgba[..., :3] = a if a.ndim == 3 else a[..., None]
    im = bpy.data.images.new('out', w, h, alpha=False, float_buffer=False)
    im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(np.clip(rgba[::-1], 0, 1).ravel())
    im.filepath_raw = path
    im.file_format = 'WEBP'
    im.save(quality=quality)
    bpy.data.images.remove(im)


def to_lin(c):
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def to_srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)


def blur(a, sigma):
    """Gaussian blur that wraps around the edges, so tiles stay seamless."""
    n, m = a.shape[:2]
    fy, fx = np.fft.fftfreq(n)[:, None], np.fft.rfftfreq(m)[None]
    k = np.exp(-2 * (np.pi * sigma) ** 2 * (fx ** 2 + fy ** 2))
    if a.ndim == 2:
        return np.fft.irfft2(np.fft.rfft2(a) * k, a.shape)
    return np.stack([np.fft.irfft2(np.fft.rfft2(a[..., i]) * k, (n, m)) for i in range(a.shape[2])], -1)


def half(a):
    return (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4


def normals(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * strength  # OpenGL (+Y up)
    k = 1 / np.sqrt(dx * dx + dy * dy + 1)
    return -dx * k, -dy * k


def norm01(a):
    lo, hi = np.percentile(a, .5), np.percentile(a, 99.5)
    return np.clip((a - lo) / max(hi - lo, 1e-6), 0, 1)


MEAN = .4  # Linear brightness every color map is levelled to; js/surfaces.js multiplies by 1 / MEAN.


def finish(name, color_lin, nx, ny, rough, height, ao):
    """color_lin: linear color of any brightness. Writes the 1k and 512 sets."""
    lum = color_lin @ np.array([.2126, .7152, .0722])
    color = color_lin / max(lum.mean(), 1e-4) * MEAN
    cav = np.clip(ao, 0, 1)
    h = norm01(height)
    for size, folder, qc, qp in ((1024, '1k', 68, 52), (512, '512', 70, 58)):
        d = os.path.join(OUT, folder)
        os.makedirs(d, exist_ok=True)
        c, x, y, r, hh, a = color, nx, ny, rough, h, cav
        if size == 512:
            c, x, y, r, hh, a = (half(v) for v in (c, x, y, r, hh, a))
        # Cavities go into the color: the lights never reach them.
        c = c * (.55 + .45 * a[..., None])
        save(to_srgb(c), os.path.join(d, name + '_c.webp'), qc)
        top = np.concatenate([x * .5 + .5, y * .5 + .5], 1)
        bot = np.concatenate([r, hh], 1)
        save(np.concatenate([top, bot], 0), os.path.join(d, name + '_p.webp'), qp)
    print('SURFACE', name)


def scan(name):
    pid, hue, even = SCANS[name]
    g = lambda k: glob.glob(os.path.join(RAW, name, f'{pid}_{k}_1k.jpg'))[0]
    c = to_lin(load(g('diff')))
    n = load(g('nor_gl')) * 2 - 1
    rough = load(g('rough'))[..., 0]
    h = load(g('disp'))[..., 0]
    ao = load(g('ao'))[..., 0]
    maps = [c, n[..., 0], n[..., 1], rough, h, ao]
    if name == 'beam':  # Turn the grain upright, like the planks.
        maps = [np.rot90(m).copy() for m in maps]
        maps[1], maps[2] = -maps[2], maps[1]
    if name in ('beam', 'planks'):  # The scans are almost flat: add grain from the color itself.
        g2 = maps[0] @ np.array([.2126, .7152, .0722])
        gx, gy = normals(g2 / g2.mean(), 1.1)
        maps[1], maps[2] = np.clip(maps[1] * 1.5 + gx, -1, 1), np.clip(maps[2] * 1.5 + gy, -1, 1)
    if name == 'thatch':  # Leave out the row of poles at the ridge, then blend the cut edges together.
        cut, fade = 300, 90
        def crop(m):
            m = m[cut:]
            t = np.linspace(0, 1, fade)
            t = (t * t * (3 - 2 * t)).reshape(-1, *([1] * (m.ndim - 1)))
            out = m[:-fade].copy()
            out[:fade] = m[-fade:] * (1 - t) + out[:fade] * t
            idx = (np.arange(1024) * out.shape[0] / 1024).astype(int)
            return out[idx]
        maps = [crop(m) for m in maps]
    c, nx, ny, rough, h, ao = maps
    low = blur(c, 110)
    c = c / (low * even + low.mean((0, 1)) * (1 - even) + 1e-4)
    lum = (c @ np.array([.2126, .7152, .0722]))[..., None]
    c = lum + (c - lum) * hue
    ao = np.clip(ao / max(np.percentile(ao, 90), .1), 0, 1)
    finish(name, c, nx, ny, rough, h, ao)


# ------------------------------------------------------------------ patterns
N = 1024
V, U = np.mgrid[0:N, 0:N] / N  # U right, V down, one tile = 0..1
RNG = np.random.default_rng(7)


def noise(cells, octaves=4, sx=1, sy=1, seed=0):
    r = np.random.default_rng(seed)
    out, amp, tot = np.zeros((N, N)), 1, 0
    for o in range(octaves):
        cx, cy = int(cells * sx * 2 ** o), int(cells * sy * 2 ** o)
        if max(cx, cy) > N // 2: break
        g = r.random((cy, cx))
        x, y = U * cx, V * cy
        xi, yi = x.astype(int), y.astype(int)
        fx, fy = x - xi, y - yi
        fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
        a, b = g[yi % cy, xi % cx], g[yi % cy, (xi + 1) % cx]
        c, d = g[(yi + 1) % cy, xi % cx], g[(yi + 1) % cy, (xi + 1) % cx]
        out += ((a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy) * amp
        tot += amp; amp *= .5
    return out / tot


def grey(v, warm=0.):
    return np.stack([v * (1 + warm), v, v * (1 - warm)], -1)


def ao_of(h, s=14, k=2.2):
    return np.clip(1 - np.maximum(blur(h, s) - h, 0) * k, .15, 1)


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def p_kawara():
    """Japanese roof: rows of round cover tiles over flat pans, each course overlapping the next (v runs down)."""
    cols, rows = 4, 4
    u, v = U * cols % 1, V * rows % 1
    d = np.abs(u - .5) / .5
    ridge = np.sqrt(np.clip(1 - (d / .42) ** 2, 0, 1))
    pan = .16 * d ** 2
    lap = 1 - v  # Each course rises toward its lower edge.
    h = np.maximum(ridge * .75, pan) + (v) * .22
    lip = ss(.93, .97, v)
    h = h - lip * .30 * (ridge > .05) - lip * .16
    rnd = noise(1, 1, cols, rows, 3)
    iu, iv = (U * cols).astype(int), (V * rows).astype(int)
    per = np.random.default_rng(4).random((rows, cols, 2))
    tone = .8 + .45 * per[iv, iu, 0 * iu] 
    tone = np.where(d < .42, tone, .72 + .3 * per[iv, iu, 0 * iu + 1])
    n1, n2 = noise(6, 5, seed=5), noise(40, 3, seed=6)
    ao = ao_of(h, 12, 2.0)
    c = grey(tone * (.75 + .35 * n1) * (.85 + .3 * n2), .015)
    lichen = ss(.66, .8, noise(9, 5, seed=8))[..., None]
    c = c * (1 - lichen * .5) + np.array([.95, .98, .8]) * lichen * .5
    nx, ny = normals(blur(h, 1.5) + n2 * .012, 60)
    finish('kawara', c, nx, ny, .42 + .28 * n1 + .1 * n2, h, ao)


def p_kozane():
    """Lamellar armour: rows of small lacquered scales with vertical silk lacing. The lacing is the bright
    part, the scales are dark; the tint colors the lacing."""
    rows, cols = 8, 16
    v = V * rows
    row = v.astype(int)
    fv = v % 1
    u = (U * cols) % 1
    scale_top = .5 - .5 * np.sqrt(np.clip(1 - ((u - .5) / .5) ** 2, 0, 1))  # Rounded scale heads.
    band = ss(.60, .64, fv)  # Lower part of each row: bare lacquered scales.
    cord_u = (U * cols * 1) % 1
    cord = np.sqrt(np.clip(1 - ((cord_u - .5) / .40) ** 2, 0, 1))
    braid = .5 + .5 * np.sin((V * rows * 9 + np.abs(cord_u - .5) * 2.2) * 2 * np.pi)
    hc = cord * (.62 + .12 * braid)
    hs = np.sqrt(np.clip(1 - ((u - .5) / .52) ** 2, 0, 1)) * .30 + .1
    h = hc * (1 - band) + hs * band + (1 - fv) * .15 + ss(.0, .06, fv) * .1
    gap = ss(.95, 1., fv)
    h = h * (1 - gap * .6)
    ao = ao_of(h, 9, 1.8)
    n2 = noise(50, 3, seed=11)
    lace = (.75 + .35 * braid) * (.85 + .3 * n2)
    c = grey(lace * (1 - band) * (cord > .02) + band * .12 + (1 - band) * (cord <= .02) * .1)
    rough = (.72 + .15 * n2) * (1 - band) + band * (.28 + .2 * n2)
    nx, ny = normals(blur(h, 1.2), 34)
    finish('kozane', c, nx, ny, rough, h, ao)


def p_lacquer():
    n1, n2 = noise(4, 5, seed=21), noise(60, 3, seed=22)
    scr = np.zeros((N, N))
    r = np.random.default_rng(23)
    for _ in range(70):
        x, y, a, L = r.random() * N, r.random() * N, r.random() * np.pi, r.uniform(20, 160)
        t = np.arange(0, L, .5)
        scr[(y + np.sin(a) * t).astype(int) % N, (x + np.cos(a) * t).astype(int) % N] = r.uniform(.4, 1)
    scr = blur(scr, .8) * 1.6
    h = n1 * .05 + n2 * .008 - scr * .02
    nx, ny = normals(h, 26)
    chips = ss(.70, .76, noise(14, 5, seed=24))
    c = grey(.9 + .2 * n1 - scr * .25) * (1 - chips[..., None] * .55)
    finish('lacquer', c, nx, ny, np.clip(.24 + .22 * n1 + scr * .3 + chips * .35, 0, 1), h - chips * .02, 1 - scr * .2)


def p_steel():
    n1 = noise(4, 5, seed=31)
    br = noise(6, 5, 1, 40, seed=32)
    h = br * .03 + n1 * .03
    nx, ny = normals(h, 22)
    stain = ss(.6, .8, noise(8, 5, seed=33))
    c = grey(.85 + .25 * br - stain * .25, .01)
    finish('steel', c, nx, ny, np.clip(.24 + .22 * br + .25 * stain, 0, 1), h, np.ones((N, N)))


def p_skin():
    pores = noise(90, 3, seed=41)
    n1 = noise(5, 4, seed=42)
    h = pores * .06 + n1 * .05
    nx, ny = normals(h, 16)
    red = noise(4, 4, seed=43)
    c = np.stack([1.0 + .10 * red, .94 - .03 * red + .06 * n1, .90 - .05 * red + .06 * n1], -1) * (.92 + .16 * pores)[..., None]
    finish('skin', c, nx, ny, .5 + .2 * pores, h, np.ones((N, N)))


def p_brocade():
    """Woven silk with the hemp-leaf star (asanoha)."""
    k = 4
    s3 = np.sqrt(3)
    x, y = U * k * 2, V * k * 2  # Stretched a little to fit a square tile.
    line = np.zeros((N, N)) + 9.
    def seg(ax, ay, bx, by):
        nonlocal line
        for ox in (-2, 0, 2):
            for oy in (-2, 0, 2):
                px, py = x % 2 - ax - ox, y % 2 - ay - oy
                dx, dy = bx - ax, by - ay
                t = np.clip((px * dx + py * dy) / (dx * dx + dy * dy), 0, 1)
                line = np.minimum(line, np.hypot(px - dx * t, py - dy * t))
    for cx, cy in ((0, 0), (1, 1)):
        R = 1
        pts = [(cx + np.sin(a) * R * (1 if True else 1), cy + np.cos(a) * R) for a in np.arange(6) * np.pi / 3]
        P = [(cx, cy + 1 * .667), (cx + 1, cy + .333), (cx + 1, cy - .333), (cx, cy - .667), (cx - 1, cy - .333), (cx - 1, cy + .333)]
        for i in range(6):
            a, b = P[i], P[(i + 1) % 6]
            seg(cx, cy, *a); seg(*a, *b)
            m = ((cx + a[0] + b[0]) / 3, (cy + a[1] + b[1]) / 3)
            seg(cx, cy, *m); seg(*a, *m); seg(*b, *m)
    pat = 1 - ss(.028, .05, line)
    wu, wv = U * 96, V * 96
    weave = .5 + .25 * np.sin(wu * 2 * np.pi) * np.sign(np.sin(wv * np.pi)) + .25 * np.sin(wv * 2 * np.pi)
    h = pat * .25 + weave * .10
    nx, ny = normals(h, 16)
    n1 = noise(5, 4, seed=52)
    c = grey((.78 + .55 * pat) * (.85 + .3 * weave) * (.85 + .3 * n1))
    finish('brocade', c, nx, ny, .82 - .22 * pat + .1 * weave, h, .8 + .2 * weave)


def p_washi():
    f = np.zeros((N, N))
    r = np.random.default_rng(61)
    for _ in range(420):
        x, y, a, L = r.random() * N, r.random() * N, r.random() * 2 * np.pi, r.uniform(40, 170)
        t = np.arange(0, L, .5)
        a = a + np.cumsum(r.normal(0, .012, t.size))
        f[(y + np.cumsum(np.sin(a)) * .5).astype(int) % N, (x + np.cumsum(np.cos(a)) * .5).astype(int) % N] += .8
    f = np.clip(blur(f, 1.2) * 1.8, 0, 1)
    n1, n2 = noise(5, 5, seed=62), noise(70, 3, seed=63)
    h = f * .1 + n2 * .05
    nx, ny = normals(h, 14)
    finish('washi', grey(.88 + .14 * n1 + .1 * f + .06 * n2, .02), nx, ny, .85 + .1 * n2, h, np.ones((N, N)))


def p_rope():
    """Twisted straw (v runs along the rope)."""
    t = (U * 2 + V * 4) % 1
    strand = np.sqrt(np.clip(1 - ((t - .5) / .5) ** 2, 0, 1))
    fib = noise(8, 4, 6, 6, seed=71)
    fine = .5 + .5 * np.sin((U * 2 - V * 1.0) * 2 * np.pi * 22 + fib * 9)
    h = strand * .8 + fine * .12
    ao = ao_of(h, 16, 1.6)
    nx, ny = normals(h, 40)
    finish('rope', grey((.7 + .3 * fine) * (.7 + .5 * fib), .05), nx, ny, .85 + .1 * fib, h, ao)


def p_leather():
    a = noise(24, 4, seed=81); b = noise(60, 3, seed=82)
    cr = np.abs(noise(16, 4, seed=83) - .5) * 2
    h = ss(0, .25, cr) * .4 + b * .2
    nx, ny = normals(blur(h, 1), 18)
    finish('leather', grey(.75 + .3 * a + .2 * ss(0, .3, cr), .03), nx, ny, .5 + .25 * b, h, .6 + .4 * ss(0, .2, cr))


PATTERNS = {k[2:]: f for k, f in list(globals().items()) if k.startswith('p_')}
for n in list(SCANS) + list(PATTERNS):
    if ONLY and n not in ONLY: continue
    PATTERNS[n]() if n in PATTERNS else scan(n)

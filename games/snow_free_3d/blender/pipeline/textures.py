"""Makes the 2D textures the game loads. Needs numpy, scipy and Pillow.
Usage: textures.py <what> <folder with ambientCG materials> <folder for check pictures>
what: fur, foliage, puffs, surfaces, mountains, maps (the baked rider and Bigfoot maps), impostors, logo
The surfaces come from ambientCG (CC0): Snow010A, Snow008A, Rock058, Bark014, Ice003, Planks012."""
import sys, os, math, glob
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); G = os.path.normpath(os.path.join(HERE, '..', '..')); TEX = os.path.join(G, 'assets', 'textures'); FX = os.path.join(G, 'assets', 'effects'); EXP = os.path.join(G, 'blender', 'exports')
what, SRC, OUT = sys.argv[1:4]; rng = np.random.default_rng(7)
def out(im, path, q=82, lossless=False):
    os.makedirs(os.path.dirname(path), exist_ok=True); im.save(path, 'WEBP', quality=q, method=6, lossless=lossless, exact=False); print(os.path.relpath(path, G), im.size, os.path.getsize(path) // 1024, 'KB')
def img(a): return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
def noise(n, cells, seed=0, octaves=4, wrap=True):
    r = np.random.default_rng(seed); s = np.zeros((n, n)); amp = 1; tot = 0
    for _ in range(octaves):
        g = r.normal(size=(cells, cells)); s += amp * nd.zoom(np.pad(g, 3, mode='wrap'), n / cells, order=3, mode='grid-wrap', grid_mode=True)[int(3 * n / cells):int(3 * n / cells) + n, int(3 * n / cells):int(3 * n / cells) + n]; tot += amp * amp; amp *= .5; cells *= 2
    return s / math.sqrt(tot)
def bleed(rgb, a, it=24): # spreads color under the transparent pixels, so edges don't get a dark rim
    w = (a > .5).astype(float); c = rgb * w[..., None]
    for s in (1, 2, 4, 8, 16, 32):
        b = nd.gaussian_filter(c, (s, s, 0)); bw = nd.gaussian_filter(w, s); f = b / np.maximum(bw, 1e-5)[..., None]; m = (w < .5) & (bw > 1e-3); c[m] = f[m]; w[m] = 1
    c[w < .5] = rgb[a > .5].mean(0); return np.where((a > .5)[..., None], rgb, c)
def normal_from(h, k): gy, gx = np.gradient(h); n = np.stack([-gx * k, gy * k, np.ones_like(h)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True)

if what == 'fur': # four clumps side by side, roots at the top
    W, H = 1024, 1024; im = Image.new('L', (W, H)); sh = Image.new('L', (W, H), 128); d = ImageDraw.Draw(im); ds = ImageDraw.Draw(sh)
    for c in range(4):
        x0 = (c + .5) * W / 4; n = 210; bend = rng.uniform(-.15, .15); tips = np.sort(rng.uniform(-.9, .9, 7)); long = rng.uniform(.62, 1, 7)
        for i in range(n):
            u = rng.uniform(-1, 1); g = int(np.argmin(abs(tips - u))); L = H * .98 * (1 - .20 * abs(u) ** 2) * long[g] * rng.uniform(.62, 1); tipx = u * .32 + tips[g] * .56 + bend + rng.normal(0, .05); sway = rng.normal(0, .06); w0 = rng.uniform(3.5, 7); tone = int(rng.uniform(80, 255)); pts = []
            for k in range(15): t = k / 14; x = x0 + W / 4 * .42 * (u * (1 - t) + tipx * t * 1.2 + sway * math.sin(t * 5)); pts.append((x, t * L))
            for k in range(14): w = max(1, w0 * (1 - k / 14) ** .8); d.line([pts[k], pts[k + 1]], fill=255, width=int(w)); ds.line([pts[k], pts[k + 1]], fill=int(tone * (.65 + .35 * k / 14)), width=int(w))
    a = np.asarray(im.resize((512, 512), Image.LANCZOS)) / 255.; s = np.asarray(sh.resize((512, 512), Image.LANCZOS)) / 255.
    rgb = bleed(np.repeat(s[..., None], 3, 2), a); out(img(np.dstack([rgb, a])), os.path.join(TEX, 'characters', 'bigfoot_fur.webp'), 70); img(rgb * a[..., None]).save(os.path.join(OUT, 'fur.png'))

if what == 'foliage':
    S = 2048; C = np.zeros((S, S, 3)); A = np.zeros((S, S))
    def frond(x0, y0, w, h, seed, snow, dens=1., sag=.0):
        """A spruce branch seen from above: a stem, side twigs that get shorter towards the tip, needles, then snow."""
        r = np.random.default_rng(seed); im = Image.new('RGB', (w, h)); al = Image.new('L', (w, h)); d = ImageDraw.Draw(im); da = ImageDraw.Draw(al); cy = h / 2; segs = []
        n = int(17 * dens)
        for i in range(n):
            t = .05 + .93 * i / n; L = h * .47 * (1 - t) ** .62 * (.55 + .45 * min(1, t * 5)) * r.uniform(.82, 1.08)
            for s in (1, -1):
                x, y = t * w * .96, cy; an = math.radians(r.uniform(44, 58)); p = [(x, y)]; m = 9
                for k in range(m): an -= .05; x += math.cos(an) * L / m; y += s * math.sin(an) * L / m; p.append((x, y))
                segs.append((p, L, t))
                for k in (3, 5, 7): # smaller side shoots
                    q = p[k]; a2 = an + .35; l2 = L * .30 * (1 - k / 11); segs.append(([q, (q[0] + math.cos(.15) * l2 * .5, q[1] + s * math.sin(.15) * l2 * .5), (q[0] + math.cos(.1) * l2, q[1] + s * math.sin(.1) * l2)], l2, t))
        segs.append(([(0, cy)] + [(w * .97 * k / 12, cy + math.sin(k) * 3) for k in range(1, 13)], w, .5)); pads = []
        for ps in (0, 1, 2):
            for p, L, t in segs:
                P = np.array(p); D = np.linalg.norm(np.diff(P, axis=0), axis=1); cum = np.concatenate([[0], np.cumsum(D)]); tot = cum[-1]; cnt = int(tot / 5.0)
                for i in range(cnt):
                    u = tot * (i + r.uniform()) / cnt; k = min(np.searchsorted(cum, u) - 1, len(D) - 1); k = max(k, 0); q = P[k] + (P[k + 1] - P[k]) * (u - cum[k]) / max(D[k], 1e-3); dr = (P[k + 1] - P[k]) / max(D[k], 1e-3)
                    for s in (1, -1):
                        a_ = r.uniform(.45, .95) * s; c_, s_ = math.cos(a_), math.sin(a_); e = np.array([dr[0] * c_ - dr[1] * s_, dr[0] * s_ + dr[1] * c_]); l_ = r.uniform(17, 30) * (.75 + .25 * (ps == 0)); b = [.45, .75, 1.12][ps] * r.uniform(.8, 1.2)
                        col = (int(24 * b + 6), int(52 * b + 8), int(38 * b + 6)); q2 = q + e * l_; d.line([tuple(q), tuple(q2)], fill=col, width=4 if ps == 0 else 3); da.line([tuple(q), tuple(q2)], fill=255, width=4 if ps == 0 else 3)
                if ps == 1: d.line([tuple(v) for v in p], fill=(58, 40, 28), width=7 if L == w else 4); da.line([tuple(v) for v in p], fill=255, width=7 if L == w else 4)
                if ps == 2: pads.append(P)
        # Snow lies along the twigs in soft clumps
        sn = Image.new('L', (w, h)); dn = ImageDraw.Draw(sn)
        for P in pads:
            for i in range(len(P) - 1):
                for u in np.linspace(0, 1, 5):
                    q = P[i] * (1 - u) + P[i + 1] * u
                    if r.uniform() < snow: rr = r.uniform(9, 24) * (1.05 - .5 * q[0] / w); dn.ellipse([q[0] - rr * 1.25, q[1] - rr * .8, q[0] + rr * 1.25, q[1] + rr * .8], fill=255)
        c = np.asarray(im) / 255.; a = np.asarray(al) / 255.; hgt = nd.gaussian_filter(np.asarray(sn) / 255., 5); lump = nd.gaussian_filter(r.normal(size=(h, w)), 7) * 9; hh = hgt * 1.15 + lump * .16; m = np.clip((hh - .42) / .12, 0, 1); dep = np.clip((hh - .4) / .6, 0, 1); gy, gx = np.gradient(nd.gaussian_filter(hh, 2)); lit = np.clip(.88 + (-gx * .7 - gy * 1.) * 3.2, .55, 1.08)
        sc = np.stack([.86 * lit, .91 * lit, .99 * lit ** .85], -1) * (.86 + .14 * dep[..., None]); c = c * (1 - m[..., None]) + sc * m[..., None]; a = np.maximum(a, m)
        C[y0:y0 + h, x0:x0 + w] = c; A[y0:y0 + h, x0:x0 + w] = a
    Q = S // 2; frond(8, 8, Q - 16, Q - 16, 1, .62); frond(Q + 8, 8, Q - 16, Q - 16, 2, .30); frond(8, Q + 8, Q - 16, Q - 16, 3, .05, 1.1)
    # A pad of snow, for the layer lying on top of the branches
    h, w = Q - 16, Q // 2 - 16; yy, xx = np.mgrid[0:h, 0:w]; u, v = xx / w * 2 - 1, yy / h; n_ = noise(Q, 6, 5)[:h, :w]; wid = .82 * np.clip(1 - v, 0, 1) ** .5 * np.clip(v * 7, 0, 1) ** .5; e = wid - np.abs(u) + n_ * .16; m = np.clip(e / .10, 0, 1); hh = np.clip(e / .6, 0, 1) ** .5 + noise(Q, 14, 6)[:h, :w] * .06; gy, gx = np.gradient(nd.gaussian_filter(hh, 4)); lit = np.clip(.95 + (-gx - gy) * 9, .7, 1.06)
    C[Q + 8:Q + 8 + h, Q + 8:Q + 8 + w] = np.stack([.90 * lit, .94 * lit, 1.0 * lit ** .9], -1); A[Q + 8:Q + 8 + h, Q + 8:Q + 8 + w] = m
    # A bare twig for dead trees
    x0 = Q + Q // 2 + 8; im = Image.new('L', (w, h)); d = ImageDraw.Draw(im); r = np.random.default_rng(9)
    def twig(x, y, an, L, wd, dep):
        for k in range(8): nx, ny = x + math.sin(an) * L / 8, y + math.cos(an) * L / 8; d.line([(x, y), (nx, ny)], fill=255, width=max(2, int(wd))); x, y = nx, ny; an += r.normal(0, .10); wd *= .92; (dep and k in (1, 3, 4, 6)) and twig(x, y, an + r.choice([-1, 1]) * r.uniform(.5, .9), L * .45, wd * .6, dep - 1)
    twig(w / 2, 4, 0, h * .95, 16, 2); a = np.asarray(im) / 255.; top = nd.shift(a, (0, -3)) * a; C[Q + 8:Q + 8 + h, x0:x0 + w] = np.array([.20, .16, .13]) * (.7 + .6 * nd.gaussian_filter(r.normal(size=(h, w)), 2)[..., None] * 3); A[Q + 8:Q + 8 + h, x0:x0 + w] = a
    im = Image.fromarray((np.clip(np.dstack([bleed(C, A), A]), 0, 1) * 255).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS); im.save(os.path.join(EXP, 'foliage_atlas.png')); out(im, os.path.join(TEX, 'environment', 'foliage.webp'), 80)
    b = Image.new('RGB', im.size, (120, 150, 190)); b.paste(im, mask=im.getchannel('A')); b.save(os.path.join(OUT, 'foliage.png'))

if what == 'puffs': # powder clouds with their own normals (RG), thickness (B) and alpha, so the game can light them
    n = 256; T = np.zeros((n * 2, n * 2, 4)); y, x = np.mgrid[-1:1:n * 1j, -1:1:n * 1j]
    for k in range(4):
        h = np.zeros((n, n)); r = np.random.default_rng(20 + k); wx, wy = noise(n, 5, 40 + k) * .10, noise(n, 5, 50 + k) * .10; X, Y = x + wx, y + wy
        for i in range(38): q = r.normal(0, .30, 2); q *= min(1, .60 / (np.linalg.norm(q) + 1e-6)); rr = r.uniform(.14, .36) * (1.1 - np.linalg.norm(q)); h = np.maximum(h, np.sqrt(np.clip(rr * rr - (X - q[0]) ** 2 - (Y - q[1]) ** 2, 0, None)) + .10 * (1 - np.hypot(*q)))
        h = nd.gaussian_filter(h, 2.2) + noise(n, 24, 60 + k) * .010; N = normal_from(h * 40, .55); a = np.clip(nd.gaussian_filter((h > .10).astype(float), 9) * 1.5 - .25, 0, 1) * np.clip((.97 - np.hypot(x, y)) * 5, 0, 1) * (.72 + .28 * np.clip(noise(n, 12, 70 + k) * .5 + .6, 0, 1)); j, i = divmod(k, 2)
        T[j * n:(j + 1) * n, i * n:(i + 1) * n] = np.dstack([N[..., 0] * .5 + .5, N[..., 1] * .5 + .5, np.clip(h * 2, 0, 1), a])
    out(img(T), os.path.join(FX, 'powder_puffs.webp'), 80); img(T[..., :3] * T[..., 3:]).save(os.path.join(OUT, 'puffs.png'))

if what == 'surfaces':
    def load(i, m, size=512): return np.asarray(Image.open(glob.glob(os.path.join(SRC, i, f'*{m}.jpg'))[0]).convert('RGB').resize((size, size), Image.LANCZOS)) / 255.
    # Snow: fine grain normal in RG, wind ripple normal in BA would need alpha, so two files.
    for i, n in (('Snow010A', 'snow_fine'), ('Snow008A', 'snow_ripple')):
        N = load(i, 'NormalGL'); H = load(i, 'Displacement')[..., :1]; H = (H - H.min()) / (H.max() - H.min()); out(img(np.dstack([N[..., :2], H])), os.path.join(TEX, 'snow', n + '_nh.webp'), 88)
    def surf(i, folder, n, tone=None, sat=1., size=512, gain=1.):
        c = load(i, 'Color', size); g = c.mean(-1, keepdims=True); c = g + (c - g) * sat
        if tone is not None: c = c / c.mean((0, 1)) * np.asarray(tone)
        r = load(i, 'Roughness', size)[..., :1]; N = load(i, 'NormalGL', size); out(img(c), os.path.join(TEX, folder, n + '_color.webp'), 78); out(img(np.dstack([N[..., :2], r])), os.path.join(TEX, folder, n + '_nr.webp'), 84)
    surf('Rock058', 'environment', 'rock', (.36, .37, .40), .35); surf('Bark014', 'wood', 'bark', (.30, .24, .20), .6); surf('Planks012', 'wood', 'planks', (.44, .31, .21), .8); surf('Ice003', 'ice', 'ice', (.42, .66, .80), .8)

if what == 'mountains': # ridgelines with spurs that branch and fall, then rain that cuts gullies between them
    W, H, TOP = 1024, 512, 300.; sheet = []
    for k, (peaks, seed) in enumerate((([(.10, .30), (.24, .58), (.33, .48), (.50, 1.), (.61, .66), (.72, .80), (.90, .28)], 11), ([(.10, .34), (.20, .62), (.36, .84), (.45, .64), (.60, .97), (.78, .60), (.90, .30)], 23), ([(.10, .30), (.22, .74), (.38, .58), (.52, .78), (.66, .92), (.80, .52), (.90, .30)], 37))):
        r = np.random.default_rng(seed); seg = []
        def line(p, h, d, L, drop, dep):
            """A ridge that wanders in direction d and loses height, with spurs on both sides."""
            n = max(2, int(L / 22)); st = L / n
            for q in range(n):
                d = d + r.normal(0, .16); p2 = p + st * np.array([math.cos(d), math.sin(d)]); h2 = h - drop * st * r.uniform(.4, 1.6); seg.append((*p, h, *p2, h2))
                if dep and q % 2 == 1 and h2 > 40: line(p2, h2, d + (1 if q % 4 == 1 else -1) * r.uniform(.6, 1.), L * r.uniform(.30, .45), drop * 1.05, dep - 1)
                p, h = p2, h2
                if h < 4: return
        P = [np.array([x * W, H * .5 + r.normal(0, 26)]) for x, _ in peaks]; Z = [h * TOP for _, h in peaks]
        for a, b, ha, hb in zip(P, P[1:], Z, Z[1:]):
            n = 7; pts = [a + (b - a) * t + (np.array([0, r.normal(0, 13)]) if 0 < t < 1 else 0) for t in np.linspace(0, 1, n)]; hs = [ha + (hb - ha) * t - .20 * min(ha, hb) * math.sin(math.pi * t) + (r.normal(0, 7) if 0 < t < 1 else 0) for t in np.linspace(0, 1, n)]
            for q in range(n - 1): seg.append((*pts[q], hs[q], *pts[q + 1], hs[q + 1]))
            for q in range(n):
                for s_ in (1, -1):
                    if r.uniform() < .85: line(pts[q], hs[q] * .985, s_ * math.pi / 2 + r.normal(0, .35), hs[q] * r.uniform(.9, 1.3), .74, 2)
        g2 = 2; yy, xx = np.mgrid[0:H:g2, 0:W:g2].astype(np.float32); wob = noise(1024, 24, seed, 3)[:H:g2, ::g2] * 4; h = np.zeros_like(xx) - 50
        for x1, y1, h1, x2, y2, h2 in seg:
            R = max(h1, h2) / 1.0 + 14; x0, x3, y0, y3 = [int(np.clip(v / g2, 0, m)) for v, m in ((min(x1, x2) - R, W // g2), (max(x1, x2) + R, W // g2), (min(y1, y2) - R, H // g2), (max(y1, y2) + R, H // g2))]
            if x3 <= x0 or y3 <= y0: continue
            X, Y = xx[y0:y3, x0:x3], yy[y0:y3, x0:x3]; dx, dy = x2 - x1, y2 - y1; t = np.clip(((X - x1) * dx + (Y - y1) * dy) / (dx * dx + dy * dy + 1e-6), 0, 1); d = np.hypot(X - x1 - t * dx, Y - y1 - t * dy); np.maximum(h[y0:y3, x0:x3], h1 + (h2 - h1) * t - 1.0 * d + wob[y0:y3, x0:x3] * np.clip(d / 12, 0, 1), out=h[y0:y3, x0:x3])
        h = np.maximum(h, 0); h = nd.zoom(h, g2, order=1, grid_mode=True, mode='nearest'); h += noise(1024, 50, seed + 1, 4)[:H] * .9 * np.clip(h / 40, 0, 1)
        n = 40000; px, py = r.uniform(2, W - 3, n), r.uniform(2, H - 3, n); vx = np.zeros(n); vy = np.zeros(n); sed = np.zeros(n)
        for st in range(72):
            if st % 4 == 0: gy, gx = np.gradient(nd.gaussian_filter(h, .8))
            ix, iy = px.astype(int), py.astype(int); vx = vx * .5 - gx[iy, ix]; vy = vy * .5 - gy[iy, ix]; sp = np.hypot(vx, vy) + 1e-6; h0 = h[iy, ix]; px = np.clip(px + vx / sp, 1, W - 2); py = np.clip(py + vy / sp, 1, H - 2); dh = h[py.astype(int), px.astype(int)] - h0; cap = np.clip(-dh, 0, 3) * np.minimum(sp, 3) * .5; ero = np.where(cap > sed, (cap - sed) * .10, -(sed - cap) * .16); ero = np.minimum(ero, np.maximum(-dh, 0) * .6); np.add.at(h, (iy, ix), -ero); sed += ero
        h = np.maximum(h * .55 + nd.gaussian_filter(h, 1) * .45, 0); y, x = np.mgrid[0:1:H * 1j, 0:1:W * 1j]; h *= nd.gaussian_filter((np.minimum(np.minimum(x, 1 - x) * 2, np.minimum(y, 1 - y)) > .05).astype(float), 14)
        N = normal_from(h, 1.); steep = 1 - N[..., 2]; rock = np.clip((nd.gaussian_filter(steep, .8) - .30) / .10 + noise(1024, 26, seed)[:H] * .35, 0, 1) * np.clip(h / 30, 0, 1); ao = np.clip(1 + (h - nd.gaussian_filter(h, 10)) * .045, .3, 1)
        sheet.append(np.dstack([N[..., 0] * .5 + .5, N[..., 1] * .5 + .5, np.clip(rock * .5 + (1 - ao) * .5, 0, 1)]))
        g = nd.zoom(nd.gaussian_filter(h, 2.2), (72 / H, 144 / W), order=1, grid_mode=True, mode='nearest'); g[0] = g[-1] = 0; g[:, 0] = g[:, -1] = 0; print('height', g.max(), 'ridges', len(seg)); (np.clip(g / TOP, 0, 1) * 65535).astype('<u2').tofile(os.path.join(G, 'assets', 'models', 'environment', f'mountain_{k + 1}.bin'))
    A = np.concatenate(sheet, 0); out(img(A), os.path.join(TEX, 'environment', 'mountains_nr.webp'), 84); n = np.dstack([A[..., 0] * 2 - 1, A[..., 1] * 2 - 1]); z = np.sqrt(np.clip(1 - (n ** 2).sum(-1), 0, 1)); s = np.clip(n[..., 0] * .55 + n[..., 1] * .45 + z * .7, 0, 1) * (1 - .6 * np.clip(A[..., 2] * 2 - .3, 0, 1)); img(np.repeat(s[..., None], 3, 2)).save(os.path.join(OUT, 'mountains.png'))

if what == 'maps':
    op = lambda n, s: np.asarray(Image.open(os.path.join(EXP, n + '.png')).convert('RGB').resize((s, s), Image.LANCZOS)) / 255.
    for w, s, mk in (('rider', 1024, 'mask'), ('bigfoot', 1024, 'msk')):
        N, ao, m = op(w + '_normal', s), op(w + '_ao', s), op(w + '_' + mk, s); c = Image.open(os.path.join(EXP, w + ('_color' if w == 'rider' else '_col') + '.png')).convert('RGB').resize((s, s), Image.LANCZOS)
        out(img(N), os.path.join(TEX, 'characters', w + '_normal.webp'), 88); out(img(np.dstack([ao[..., 0], m[..., 1], m[..., 0]])), os.path.join(TEX, 'characters', w + '_arm.webp'), 80); out(c, os.path.join(TEX, 'characters', w + '_color.webp'), 80)

if what == 'impostors': # far trees: color is spread under the transparent pixels, so their edges don't get a dark rim
    im = np.asarray(Image.open(os.path.join(EXP, 'tree_impostors.png')).convert('RGBA')).astype(float) / 255; al = im[..., 3:]; pm = im[..., :3] * al; acc, w = pm.copy(), al.copy()
    blur = lambda q, r: np.dstack([nd.gaussian_filter(q[..., k], r) for k in range(q.shape[2])])
    for r in (2, 6, 16, 40): b, bw = blur(pm, r), blur(al, r); m = w < .02; acc = np.where(m, np.where(bw > .004, b / np.maximum(bw, .004), 0), acc); w = np.where(m, (bw > .004) * 1., w)
    Image.fromarray((np.dstack([np.where(al > .02, im[..., :3], acc), al]) * 255).clip(0, 255).astype(np.uint8)).save(os.path.join(TEX, 'environment', 'tree_impostors.webp'), quality=80, exact=True, method=6)

if what == 'logo': # cut to the picture and 1000 pixels wide
    im = Image.open(os.path.join(EXP, 'ui_logo.png')).convert('RGBA'); im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()); im.thumbnail((1000, 1000), Image.LANCZOS); im.save(os.path.join(G, 'assets', 'ui', 'ui_logo.webp'), quality=82, method=6)

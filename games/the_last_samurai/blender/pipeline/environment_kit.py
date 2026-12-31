"""The Last Samurai's environment kit: buildings, temple pieces, trees, rocks and breakable props.

Writes six packs to assets/models/environment (kit_<pack>.glb in full detail, kit_<pack>_low.glb for phones)
and the editable scenes to blender/environment. Run from the game's folder:

  blender --background --factory-startup --python blender/pipeline/environment_kit.py -- [pack ...]

Sizes match the colliders in js/environments.js. Material names are "<surface>.<slot>".
"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from kitlib import *

GAME = os.path.normpath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(GAME, 'assets', 'models', 'environment')
SRC = os.path.join(GAME, 'blender', 'environment')
HQ = True
PACKS = {}


def piece(pack, name=None, **opts):
    def deco(fn):
        PACKS.setdefault(pack, []).append((name or fn.__name__, fn, opts)); return fn
    return deco


def bx(w, h, d, x=0, y=0, z=0, rx=0, ry=0, rz=0, b=.012, grain='auto'):
    return box(w, h, d, b if HQ else 0, grain).r(rx, ry, rz).t(x, y, z)


def cy(r0, r1, h, x=0, y=0, z=0, rx=0, ry=0, rz=0, seg=12, b=.012):
    return cyl(r0, r1, h, seg if HQ else max(6, seg * 5 // 8), b if HQ else 0).r(rx, ry, rz).t(x, y, z)


S = lambda hi, lo: hi if HQ else lo


# ------------------------------------------------------------------ roofs
def gable(P, W, H, ridge, eave, mat, thick, sag=.12, end_lift=.0, nu=None, nv=None, under='planks.dark', rafters=True):
    """Two slopes. W along X, H = half depth, heights at the ridge and the eave."""
    nu, nv = nu or S(10, 3), nv or S(7, 3)
    def slope(s):
        def fn(u, v, off=0.):
            x = (W / 2) * (1 - 2 * u) * s
            y = ridge + (eave - ridge) * v - sag * math.sin(v * math.pi) + end_lift * abs(2 * u - 1) ** 3
            return (x, y - off, s * H * v)
        return fn
    for s in (1, -1):
        f = slope(s)
        P.add(sheet(f, nu, nv, thick), mat, vary=.03)
        if under:
            P.add(sheet(lambda u, v: f(u, v * .985, thick + .012), S(4, 1), nv, .035), under)
        if rafters and HQ:
            n = int(W / .5)
            for i in range(n + 1):
                x = -W / 2 + .12 + i * (W - .24) / n
                pts = [(x, ridge + (eave - ridge) * v - sag * math.sin(v * math.pi) - thick - .085, s * H * v) for v in (.45, .7, .97)]
                for a, b in zip(pts, pts[1:]):
                    m = [(p + q) / 2 for p, q in zip(a, b)]
                    P.add(box(.07, math.dist(a, b) + .02, .08, 0).to(a, b).t(0, 0, 0), 'beam.dark')


def tile_ridge(P, W, y, z=0, scale=1., mat='kawara.roof'):
    for i, (w, h) in enumerate(((.34, .07), (.30, .06), (.26, .06))):
        P.add(bx(W, h * scale, w * scale, 0, y + (.03 + i * .062) * scale, z, b=.01), 'granite.roof', .8)
    P.add(tube([(-W / 2, y + .22 * scale, z), (W / 2, y + .22 * scale, z)], .1 * scale, S(10, 6)), 'granite.roof', .75)
    if HQ:
        for i in range(int(W / .32)): P.add(cyl(.112 * scale, .112 * scale, .03, 10, 0).r(0, 0, 90).t(-W / 2 + .2 + i * .32, y + .22 * scale, z), 'granite.roof', .6)
    for s in (1, -1):  # Onigawara end tiles.
        P.add(extrude([(-.2, -.12), (.2, -.12), (.25, .1), (.17, .33), (.06, .42), (0, .56), (-.06, .42), (-.17, .33), (-.25, .1)], .09, .02).s(scale).r(0, 90, 0).t(s * (W / 2 + .03), y + .02, z), 'granite.roof', .72)
        P.add(ball(.075 * scale, S(10, 6), S(6, 4)).t(s * (W / 2 + .08), y + .15 * scale, z), 'granite.roof', .62)


def eave_caps(P, W, y, z, s, pitch=.3, mat='granite.roof'):
    if not HQ: return
    for i in range(int(W / pitch) + 1):
        P.add(cyl(.062, .062, .05, 10, .008).r(90 * s, 0, 0).t(-W / 2 + .1 + i * pitch, y, z - .02 * s), mat, .78)


def hip(P, W, D, R, y0, h, lift=.5, thick=.10, mat='kawara.roof', nu=None, nv=None, top=0., rows=True):
    """Hipped roof whose corners sweep upward. R: ridge length. top: 0..1, where the slopes start."""
    nu, nv = nu or S(14, 6), nv or S(8, 4)
    prof = lambda v: h * (1 - v) ** 1.45
    def front(s):
        def fn(u, v, off=0.):
            v = top + (1 - top) * v
            k = 1 - 2 * u
            x = (R / 2 + (W / 2 - R / 2) * v) * k * s
            return (x, y0 + prof(v) + lift * abs(k) ** 4 * v ** 3 - off, s * D / 2 * v)
        return fn
    def side(s):
        def fn(u, v, off=0.):
            v = top + (1 - top) * v
            k = 1 - 2 * u
            return (s * (R / 2 + (W / 2 - R / 2) * v), y0 + prof(v) + lift * abs(k) ** 4 * v ** 3 - off, -s * D / 2 * v * k)
        return fn
    for s in (1, -1):
        for f in (front(s), side(s)):
            P.add(sheet(f, nu, nv, thick), mat, vary=.03)
            P.add(sheet(lambda u, v: f(u, .35 + v * .635, thick + .01), S(nu, 3), S(4, 2), .05), 'planks.dark', .9)
            if rows and HQ:  # Two rows of rafters.
                for vv, k, sz in ((.93, 0.10, .08), (.80, .22, .1)):
                    a0, a1 = np.array(f(0, vv)), np.array(f(1, vv))
                    n = int(np.linalg.norm(a1 - a0) / .42)
                    for i in range(1, n):
                        u = i / n
                        a, b = np.array(f(u, vv + .045)), np.array(f(u, vv - .28))
                        a[1] -= thick + k; b[1] -= thick + k
                        P.add(box(sz * .8, float(np.linalg.norm(a - b)), sz, 0).t(0, float(np.linalg.norm(a - b)) / 2, 0).to(b, a), 'beam.dark')
    for sx in (1, -1):  # Corner ridges, ending in an upturned tile.
        for sz in (1, -1):
            pts = []
            for i in range(S(9, 5) + 1):
                v = top + (1 - top) * i / S(9, 5)
                pts.append((sx * (R / 2 + (W / 2 - R / 2) * v), y0 + prof(v) + lift * v ** 3 + .05, sz * D / 2 * v))
            e = np.array(pts[-1]); d = e - np.array(pts[-2]); d /= np.linalg.norm(d)
            pts.append(tuple(e + d * .12 + np.array([0, .10, 0])))
            pts.append(tuple(e + d * .20 + np.array([0, .26, 0])))
            P.add(tube(pts, [.13] * (len(pts) - 2) + [.10, .03], S(8, 5)), 'granite.roof', .75)
    if R > .2: tile_ridge(P, R + .3, y0 + h - .02, 0, 1.5)


# ------------------------------------------------------------------ timber and wall helpers
def lattice(P, w, h, x, y, z, nx, ny, mat='beam.dark', t=.03, ry=0):
    def put(p): P.add(p.r(0, ry, 0).t(x, y, z), mat)
    for i in range(nx + 1): put(bx(t, h, t, -w / 2 + i * w / nx, 0, 0, b=.004))
    for i in range(ny + 1): put(bx(w, t, t * .8, 0, -h / 2 + i * h / ny, 0, b=.004))


def timber_wall(P, w, h, x, z, ry, y0=.45, win=None):
    """Boarded lower half, plastered upper half, framed in dark timber."""
    def put(p, m, c=1.): P.add(p.r(0, ry, 0).t(x, y0, z), m, c)
    n = S(int(w / .22), 1)
    for i in range(n):
        put(bx(w / n - .006, h * .43, .05, -w / 2 + (i + .5) * w / n, h * .215, .0 + P.r.uniform(0, .008), b=.008, grain=1), 'planks.wood', 1 + P.r.uniform(-.12, .12))
    put(slab(w, h * .53, .07, S(6, 1), S(3, 1), 1).t(0, h * .70, 0), 'plaster.plaster')
    put(bx(w + .1, .13, .15, 0, h * .45, 0), 'beam.dark')
    put(bx(w + .1, .17, .18, 0, h - .02, 0), 'beam.dark')
    put(bx(w + .1, .12, .16, 0, .05, 0), 'beam.dark')


def house_body(P, w, d, h, tile, ruin=False):
    # Footing stones and a raised floor.
    P.add(slab(w + .1, .34, d + .1, S(8, 2), 1, S(6, 2)).t(0, .17, 0), 'ishigaki.stone', .9)
    for i in range(S(9, 5)):
        for s in (1, -1): P.add(rock(i + 3, S(2, 1), 8).s(.34, .17, .22).t(-w / 2 + i * w / S(8, 4), .1, s * (d / 2 + .12)), 'granite.stone', .95)
    n = S(5, 2)  # Veranda boards.
    for i in range(n): P.add(bx(w + .5, .05, 1.1 / n - .012, 0, .47, d / 2 + .1 + (i + .5) * 1.1 / n), 'planks.wood', .95)
    for i in range(6 if HQ else 4): P.add(bx(.12, .44, .12, -w / 2 + .1 + i * (w - .2) / S(5, 3), .23, d / 2 + 1.05), 'beam.dark')
    P.add(bx(1.5, .2, .4, 0, .12, d / 2 + 1.45, b=.03), 'granite.stone')


@piece('village')
def house_thatch(P): house(P, False)


@piece('village')
def house_tile(P): house(P, True)


def house(P, tile):
    w, d, h = 6., 5., 2.6
    house_body(P, w, d, h, tile)
    for px in (-w / 2, -w / 6, w / 6, w / 2):
        for pz in (-d / 2, d / 2):
            P.add(bx(.2, h, .2, px, .45 + h / 2, pz + .02 * np.sign(pz)), 'beam.dark')
    timber_wall(P, w, h, 0, -d / 2, 180); timber_wall(P, d, h, w / 2, 0, 90); timber_wall(P, d, h, -w / 2, 0, -90)
    # Front: boarded sills, shoji windows, an open doorway with a curtain rail.
    z = d / 2
    y0, y1 = .45 + h * .44 + .07, .45 + h - .1
    for sx in (-1, 1):
        cx, ww = sx * w / 3, w / 3 - .2
        n = S(8, 1)
        for i in range(n): P.add(bx(ww / n - .006, h * .43, .05, cx - ww / 2 + (i + .5) * ww / n, .45 + h * .215, z, b=.008, grain=1), 'planks.wood', 1 + P.r.uniform(-.1, .1))
        P.add(slab(ww, y1 - y0, .02, S(3, 1), S(3, 1), 1).t(cx, (y0 + y1) / 2, z - .01), 'washi.shoji')
        lattice(P, ww, y1 - y0, cx, (y0 + y1) / 2, z + .03, 6, 4, t=.028)
        P.add(bx(.07, y1 - y0 + .1, .07, cx, (y0 + y1) / 2, z + .035), 'beam.dark')
    P.add(bx(w + .1, .13, .16, 0, .45 + h * .45, z), 'beam.dark') if False else None
    for sx in (-1, 1): P.add(bx(w / 3, .12, .17, sx * w / 3, .45 + h * .45, z), 'beam.dark')
    P.add(bx(w + .2, .18, .2, 0, .45 + h - .02, z), 'beam.dark')
    P.add(slab(w / 3 - .2, h * .86, .03, 1, S(3, 1), 1).t(0, .45 + h * .43, z - .32), 'planks.door')
    for s in (-1, 1): P.add(bx(.03, h * .86, .3, s * (w / 6 - .11), .45 + h * .43, z - .16), 'planks.dark')
    P.add(tube([(-w / 6 + .12, .45 + h * .87, z + .05), (w / 6 - .12, .45 + h * .87, z + .05)], .02, 6), 'beam.dark')
    for i in range(3):  # Noren curtain.
        x0 = -w / 6 + .16 + i * (w / 3 - .32) / 3
        ww = (w / 3 - .32) / 3 - .03
        P.add(sheet(lambda u, v: (x0 + ww * u, .45 + h * .87 - v * .62, z + .05 + .035 * math.sin(u * 5 + i) * v), S(5, 1), S(4, 1), 0), 'cloth.noren')
    P.add(cyl(.07, .07, h, S(8, 6)).t(-w / 2 - .3, .45, z + 1.0), 'beam.dark'); P.add(cyl(.07, .07, h, S(8, 6)).t(w / 2 + .3, .45, z + 1.0), 'beam.dark')
    P.add(bx(w + .9, .12, .12, 0, .45 + h * .93, z + 1.0), 'beam.dark')
    steep, over = (30, .9) if tile else (40, .7)
    half = d / 2 + over
    ridge = .45 + h + half * math.tan(steep * D) * .95
    eave = .45 + h - over * math.tan(steep * D) * .62
    if tile:
        gable(P, w + 1.8, half + .35, ridge, eave - .12, 'kawara.roof', .09, .14, .12)
        tile_ridge(P, w + 1.7, ridge - .02, 0, 1.25)
        for s in (1, -1):
            eave_caps(P, w + 1.7, eave - .12, s * (half + .35), s)
            for e in (1, -1):  # Descending ridges at the gable ends.
                pts = [(e * (w / 2 + .78), ridge + (eave - .12 - ridge) * v - .14 * math.sin(v * math.pi) + .10 + .12, s * (half + .35) * v) for v in (.04, .25, .5, .75, .97)]
                P.add(tube(pts, .085, S(8, 5)), 'granite.roof', .75)
    else:
        W = w + 1.4
        # Thatch: thick, rounded at the edges, with a trimmed eave.
        nu, nv = S(16, 6), S(12, 5)
        H = half + .3
        def surf(s, off):
            def fn(u, v):
                k = 1 - 2 * u
                x = (W / 2 - off * .5) * k * s
                edge = max(0, abs(k) - .86) / .14
                y = ridge + .20 + (eave - ridge - .06) * v + .10 * math.sin(v * math.pi) - edge ** 2 * .16 - off
                y += .045 * vnoise((x * 1.3, v * 5, s * 3)) * (1 if HQ else .5)
                return (x, y, s * (H * v - off * .15))
            return fn
        for s in (1, -1):
            P.add(sheet(surf(s, 0), nu, nv, .40, 50), 'thatch.roof', 1., .02)
            P.add(sheet(surf(s, .41), S(6, 2), S(5, 2), .03), 'planks.dark', .8)
            for i in range(S(12, 0)):  # Bamboo poles tied across the roof.
                pass
            for v in (.30, .62):
                pts = [surf(s, -.035)(u, v) for u in np.linspace(.03, .97, S(9, 4))]
                P.add(tube(pts, .035, S(6, 5)), 'beam.bamboo', 1.)
        # Ridge: a bundled roll under crossed poles.
        P.add(tube([(-W / 2 - .02, ridge + .26, 0), (0, ridge + .30, 0), (W / 2 + .02, ridge + .26, 0)], .24, S(12, 7), flat=1.15), 'thatch.roof', .85)
        for i in range(S(7, 5)):
            x = -W / 2 + .5 + i * (W - 1) / S(6, 4)
            for s in (1, -1):
                P.add(tube([(x + s * .04, ridge + .72, -s * .26), (x + s * .04, ridge + .02, s * .62)], .042, S(6, 5)), 'beam.dark')
            P.add(tube([(x, ridge + .33 + .27 * math.sin(a), .29 * math.cos(a)) for a in np.linspace(0, math.pi, 7)], .028, 5), 'rope.rope')
        P.add(tube([(-W / 2 + .1, ridge + .6, 0), (W / 2 - .1, ridge + .6, 0)], .05, S(7, 5)), 'beam.bamboo')
    tri = [(-d / 2, 0), (d / 2, 0), (0, (ridge - .45 - h) * .97)]
    for s in (1, -1):
        P.add(extrude(tri, .08).r(0, 90, 0).t(s * w / 2, .45 + h, 0), 'plaster.plaster')
        P.add(bx(.12, (ridge - .45 - h) * .95, .12, s * (w / 2 + .05), .45 + h + (ridge - .45 - h) * .47, 0), 'beam.dark')
        P.add(bx(.12, .12, d * .55, s * (w / 2 + .05), .45 + h + (ridge - .45 - h) * .42, 0), 'beam.dark')
        for e in (1, -1):  # Barge boards.
            a, b = (s * (w / 2 + (.72 if tile else .5)), ridge - .10, 0), (s * (w / 2 + (.72 if tile else .5)), eave + .02, e * (half + .1))
            P.add(box(.05, math.dist(a, b), .2, .01).to(tuple((p + q) / 2 for p, q in zip(a, b)), b), 'beam.dark')
    # A water jar and firewood by the wall.
    P.add(lathe([(0, 0), (.17, 0), (.26, .2), (.27, .42), (.2, .56), (.22, .6), (.18, .6), (.16, .5)], S(14, 8)).t(-w / 2 - .5, 0, -d / 2 + .8), 'granite.clay', .8)
    if HQ:
        for i in range(12): P.add(cyl(.06, .055, .5, 7).r(90, 90, 0).t(w / 2 + .42, .08 + (i // 4) * .115, -d / 2 + .7 + (i % 4) * .125), 'bark.firewood')


@piece('village')
def house_ruin(P):
    """What is left after the fire: a leaning frame, a fallen roof and rubble."""
    w, d, h = 6., 5., 2.6
    r = P.r
    house_body(P, w, d, h, False)
    for i, px in enumerate((-w / 2, -w / 6, w / 6, w / 2)):
        for pz in (-d / 2, d / 2):
            hh = h * r.uniform(.35, .95)
            P.add(bx(.2, hh, .2, 0, hh / 2, 0).r(r.uniform(-13, 13), 0, r.uniform(-13, 13)).t(px, .45, pz), 'beam.char')
    for sx, sz, ww, ry in ((0, -d / 2, w, 180), (w / 2, 0, d, 90), (-w / 2, 0, d, -90)):
        n = S(18, 6)
        for i in range(n):
            if r.random() < .3: continue
            hh = h * r.uniform(.12, .5)
            P.add(bx(ww / n - .02, hh, .05, -ww / 2 + (i + .5) * ww / n, hh / 2, 0, rz=r.uniform(-5, 5), grain=1).r(r.uniform(-6, 6), ry, 0).t(sx, .45, sz), 'planks.char', r.uniform(.6, 1.1))
    P.add(slab(ww * .5, .9, .07, 4, 2, 1).r(-14, 180, 6).t(-1, .85, -d / 2), 'plaster.plaster', .55)
    # The front half of the roof slid down in one piece, the back half broke up.
    def fall(u, v):
        k = 1 - 2 * u
        return (3.5 * k, 1.75 - 1.35 * v + .22 * math.sin(u * 7) * v + .12 * vnoise((u * 5, v * 4, 1)), -.5 + 3.0 * v + .25 * math.sin(u * 5))
    P.add(sheet(fall, S(16, 6), S(9, 4), .3, 45), 'thatch.roofchar', .8, .05)
    for i in range(S(26, 10)):
        L = r.uniform(1.1, 3.4)
        P.add(bx(.12 + r.random() * .06, .12, L).r(r.uniform(-22, 22), r.uniform(0, 180), 0).t(r.uniform(-w / 2, w / 2), r.uniform(.55, 1.2), r.uniform(-d / 2, d / 2 + 1)), 'beam.char', r.uniform(.5, 1))
    for i in range(S(20, 6)):
        P.add(rock(i + 40, 1, 8).s(r.uniform(.1, .3)).t(r.uniform(-w / 2, w / 2), .5, r.uniform(-d / 2, d / 2)), 'granite.stone', .5)


@piece('village')
def cart(P):
    r = P.r
    for i in range(5): P.add(bx(.27, .045, 2.2, -.55 + i * .275, .72, 0), 'planks.wood', r.uniform(.85, 1.1))
    for z in (-.8, 0, .8): P.add(bx(1.44, .09, .1, 0, .65, z), 'beam.dark')
    for s in (-1, 1):
        for y in (.86, 1.04): P.add(bx(.045, .14, 2.2, s * .68, y, 0), 'planks.wood')
        for z in (-1.02, -.35, .35, 1.02): P.add(bx(.07, .42, .07, s * .68, .92, z), 'beam.dark')
        P.add(tube([(s * .42, .66, -.9), (s * .42, .64, 1.1), (s * .40, .74, 2.1), (s * .38, .86, 2.6)], .045, S(8, 5)), 'beam.dark')
    for y in (.86, 1.04): P.add(bx(1.36, .14, .045, 0, y, -1.06), 'planks.wood')
    P.add(tube([(-.42, .84, 2.55), (.42, .84, 2.55)], .035, S(8, 5)), 'beam.dark')
    P.add(tube([(-.9, .5, 0), (.9, .5, 0)], .05, S(8, 5)), 'beam.dark')


@piece('village')
def wheel(P):
    """Cart wheel, standing in the YZ plane, centred."""
    n = S(20, 10)
    P.add(lathe([(.42, -.045), (.50, -.045), (.50, .045), (.42, .045), (.42, -.045)], n, 40).r(0, 0, 90), 'beam.dark')
    P.add(lathe([(.50, -.03), (.512, -.03), (.512, .03), (.50, .03)], n, 40).r(0, 0, 90), 'iron.iron')
    P.add(cyl(.085, .085, .2, 10).t(0, -.1, 0).r(0, 0, 90), 'beam.dark')
    for i in range(8): P.add(bx(.045, .36, .06, 0, .25, 0).r(i * 45, 0, 0), 'beam.wood')


@piece('village')
def sacks(P):
    for i, (x, z, a) in enumerate(((-.32, -.45, 0), (.28, -.4, 14), (0, .2, -10), (-.05, -.42, 80))):
        y = .98 if i < 3 else 1.3
        P.add(lathe([(0, -.36), (.12, -.36), (.19, -.28), (.205, 0), (.19, .28), (.12, .36), (0, .36)], S(14, 8), 60).r(90, a, 0).t(x, y, z), 'rope.straw')
        for q in (-.2, 0, .2): P.add(tube([(math.cos(t) * .21, math.sin(t) * .21, q) for t in np.linspace(0, 6.283, S(14, 8))], .014, 5).r(0, a, 0).t(x, y, z), 'rope.rope')


@piece('village')
def well(P):
    r = P.r
    for j in range(3):
        n = 11
        for i in range(n):
            a = (i + j * .5) / n * 360
            P.add(rock(i + j * 20, S(2, 1), 9, .05).s(.235, .15, .17).t(0, .14 + j * .25, .72).r(0, a, 0), 'granite.stone', r.uniform(.8, 1.1))
    P.add(lathe([(.62, .74), (.86, .74), (.86, .86), (.62, .86), (.62, .1)], S(18, 10), 30), 'granite.stone', .9)
    P.add(cyl(.6, .6, .05, 16, 0).t(0, .32, 0), 'lacquer.water', .3)
    for s in (-1, 1):
        P.add(bx(.13, 2.1, .13, s * .78, 1.05, 0), 'beam.dark')
        P.add(bx(.08, .7, .08, s * .78, 1.72, .2, rx=-35), 'beam.dark'); P.add(bx(.08, .7, .08, s * .78, 1.72, -.2, rx=35), 'beam.dark')
    P.add(tube([(-1, 1.86, 0), (1, 1.86, 0)], .055, 8), 'beam.dark')
    P.add(cyl(.13, .13, .12, 14).t(0, -.06, 0).r(0, 0, 90).t(0, 1.72, 0), 'beam.wood')
    P.add(tube([(.0, 1.6, .13), (.04, 1.35, .13), (0, 1.12, .12)], .012, 5), 'rope.rope')
    P.add(lathe([(0, 0), (.13, 0), (.155, .24), (.14, .24), (.12, .03)], 12).t(0, .88, .12), 'planks.wood')
    gable(P, 2.1, .8, 2.5, 2.05, 'thatch.roof', .12, .03, rafters=False)
    P.add(tube([(-1.08, 2.5, 0), (1.08, 2.5, 0)], .09, 8), 'thatch.roof', .8)


@piece('village')
def haystack(P):
    r = P.r
    P.add(lathe([(0, .0), (.98, .0), (1.12, .35), (1.08, .8), (.78, 1.35), (.38, 1.82), (.12, 2.05), (0, 2.08)], S(20, 10), 60).warp(lambda x, y, z: (x * (1 + .09 * vnoise((x * 2, y * 2, z * 2))), y + .06 * vnoise((x * 3, y, z * 3), 2), z * (1 + .09 * vnoise((x * 2, y * 2, z * 2), 1)))), 'thatch.straw')
    P.add(cyl(.05, .04, 2.6, 7), 'beam.dark')
    for i in range(S(46, 10)):
        a, y = r.random() * 6.28, r.uniform(.05, 1.6)
        R = 1.1 * (1 - max(0, y - .5) / 1.9)
        P.add(box(.02, r.uniform(.3, .6), .012, 0).r(r.uniform(25, 75), 0, r.uniform(-30, 30)).t(0, y, R).r(0, a / D, 0), 'thatch.straw', r.uniform(.8, 1.2))
    P.add(tube([(math.sin(t) * .62, 1.55, math.cos(t) * .62) for t in np.linspace(0, 6.283, 16)], .03, 5), 'rope.rope')


@piece('village')
def rice_rack(P):
    """2.5 m module of a drying rack."""
    L = 2.5
    for s in (-1, 1):
        for q in (-1, 1): P.add(tube([(s * L / 2, 0, q * .38), (s * L / 2, 1.85, -q * .08)], .04, S(7, 5)), 'beam.dark')
    for y in (1.05, 1.6): P.add(tube([(-L / 2 - .1, y, 0), (L / 2 + .1, y, 0)], .035, S(7, 5)), 'beam.bamboo')
    for y in (1.6, 1.05):
        n = S(13, 7)
        for i in range(n):
            x = -L / 2 + .1 + i * (L - .2) / (n - 1)
            for q in (1, -1):
                P.add(lathe([(0, 0), (.13, .02), (.11, .3), (.045, .52), (.06, .62), (0, .62)], S(7, 5), 60).s(1, 1, .6).r(q * -10, 0, P.r.uniform(-6, 6)).t(x, y - .57, q * .10), 'thatch.straw', P.r.uniform(.85, 1.2))


@piece('village')
def fence_post(P):
    P.add(bx(.12, 1.15, .12, 0, .56, 0), 'beam.wood')
    P.add(cyl(.085, .02, .08, 4, 0).r(0, 45, 0).t(0, 1.13, 0), 'beam.wood')


@piece('village')
def fence_rail(P):
    for y in (.4, .82): P.add(bx(2, .08, .05, 0, y, .02), 'beam.wood')
    for i in range(7): P.add(bx(.12, .92 + P.r.uniform(-.08, .08), .028, -.86 + i * .287, .52, .06, rz=P.r.uniform(-3, 3)), 'planks.wood', P.r.uniform(.8, 1.1))


@piece('village')
def watchtower(P):
    h = 6.5
    for sx in (-1, 1):
        for sz in (-1, 1):
            P.add(tube([(sx * 1.65, 0, sz * 1.65), (sx * 1.35, h, sz * 1.35), (sx * 1.33, h + 1.95, sz * 1.33)], .13, S(9, 6)), 'beam.wood')
    for y in (1.5, 3.4, 5.3):
        k = 1.65 - .3 * y / h
        for a in (0, 90, 180, 270):
            P.add(bx(2 * k + .3, .13, .13, 0, y, k).r(0, a, 0), 'beam.wood', .85)
            if y < 5: P.add(box(.1, math.hypot(2 * k, 1.9), .08, .01).r(0, 0, 58).t(0, y + .95, k - .04).r(0, a, 0), 'beam.wood', .8)
    for i in range(S(12, 5)): P.add(bx(3.5 / S(12, 5) - .012, .09, 3.5, -1.75 + (i + .5) * 3.5 / S(12, 5), h, 0), 'planks.wood', P.r.uniform(.85, 1.1))
    for a in (0, 90, 180, 270):
        for i in range(S(13, 5)): P.add(bx(3.3 / S(13, 5) - .012, .95, .05, -1.65 + (i + .5) * 3.3 / S(13, 5), h + .55, 1.62, grain=1).r(0, a, 0), 'planks.wood', P.r.uniform(.8, 1.05))
        P.add(bx(3.5, .1, .12, 0, h + 1.05, 1.62).r(0, a, 0), 'beam.wood')
    hip(P, 4.9, 4.9, .3, h + 1.8, 1.35, .16, .12, 'thatch.roof', S(10, 4), S(6, 3), rows=False)
    for i in range(14 if HQ else 7): P.add(bx(.5, .05, .06, 0, .4 + i * (h - .4) / S(13, 6), 1.72 - .3 * (i * h / S(13, 6)) / h), 'beam.wood')
    for s in (-1, 1): P.add(tube([(s * .26, 0, 1.75), (s * .26, h + .6, 1.45)], .04, 6), 'beam.bamboo')


@piece('village')
def shrine(P):
    P.add(slab(1.25, .5, 1.25, 3, 1, 3).t(0, .25, 0), 'ishigaki.stone'); P.add(bx(1.35, .1, 1.35, 0, .54, 0, b=.03), 'granite.stone')
    P.add(bx(.86, .78, .72, 0, 1.0, -.02), 'planks.wood')
    for sx in (-1, 1):
        for z in (-.36, .36): P.add(bx(.09, .92, .09, sx * .43, 1.03, z), 'beam.dark')
    for s in (-1, 1): P.add(bx(.38, .64, .03, s * .2, .98, .35), 'planks.dark'); lattice(P, .34, .3, s * .2, 1.12, .375, 4, 4, t=.016)
    P.add(bx(1.0, .05, .3, 0, .64, .5), 'planks.wood')
    gable(P, 1.55, .85, 1.98, 1.42, 'kawara.roof', .06, .05, .05, S(6, 2), S(5, 2), rafters=False)
    tile_ridge(P, 1.5, 1.95, 0, .55)
    rope = [(-.5 + i / 12, 1.40 - .10 * math.sin(i / 12 * math.pi), .52) for i in range(13)]
    P.add(tube(rope, [.02 + .035 * math.sin(i / 12 * math.pi) for i in range(13)], S(9, 5)), 'rope.rope')
    for i in range(4):  # Paper streamers.
        x = -.3 + i * .2
        for k in range(3): P.add(sheet(lambda u, v: (x + .035 * (u - .5) * 2 + (.03 if k % 2 else -.01), 1.32 - k * .075 - v * .08 - .1 * 0, .535 + k * .004), 1, 1), 'washi.paper')
    P.add(cyl(.06, .075, .06, 10).t(-.25, .665, .52), 'granite.stone'); P.add(cyl(.05, .035, .09, 10).t(.25, .665, .52), 'lacquer.offering')


@piece('village')
def paper_lantern(P):
    """Hangs from y = 0 downward; .7 m tall."""
    prof = []
    n = S(18, 9)
    for i in range(n + 1):
        t = i / n
        prof.append((.125 + .135 * math.sin(t * math.pi) ** .55 + (.007 if i % 2 else 0), -.62 + t * .52))
    P.add(lathe(prof, S(18, 10), 70), 'washi.lantern')
    for y in (-.66, -.11): P.add(lathe([(0, 0), (.135, 0), (.14, .045), (0, .045)], S(16, 9)).t(0, y, 0), 'lacquer.dark')
    P.add(tube([(0, -.07, 0), (0, 0, 0)], .01, 5), 'rope.dark')
    P.add(tube([(0, -.66, 0), (0, -.86, 0)], [.022, .008], 6), 'rope.rope')


@piece('village')
def lantern_post(P):
    P.add(bx(.12, 2.85, .12, 0, 1.42, 0), 'beam.dark'); P.add(bx(.85, .08, .09, .32, 2.68, 0), 'beam.dark')
    P.add(box(.06, .5, .06, .008).r(0, 0, 50).t(.2, 2.5, 0), 'beam.dark'); P.add(rock(5, S(2, 1), 9).s(.26, .16, .26).t(0, .05, 0), 'granite.stone')


@piece('village')
def brazier(P):
    for i in range(3):
        a = i * 120
        P.add(tube([(0, 0, .42), (0, .55, .2), (0, 1.02, .32)], .028, S(7, 5)).r(0, a, 0), 'iron.iron')
        P.add(ball(.045, 8, 5).t(0, .03, .42).r(0, a, 0), 'iron.iron')
    P.add(lathe([(.17 + .01, .55), (.21, .55), (.21, .59), (.17, .59), (.17, .55)], S(16, 8)), 'iron.iron')
    P.add(lathe([(0, .9), (.2, .92), (.4, 1.04), (.5, 1.28), (.53, 1.34), (.49, 1.35), (.44, 1.28), (.3, 1.18), (0, 1.16)], S(20, 10), 45), 'iron.iron')
    for i in range(S(16, 7)):
        a, q = P.r.random() * 6.28, P.r.random() ** .5 * .33
        P.add(rock(i, 1, 7).s(.09, .07, .09).t(math.cos(a) * q, 1.27, math.sin(a) * q), 'ash.coal', P.r.uniform(.6, 1.2))
    for i in range(5): P.add(cyl(.035, .03, .55, 6).r(P.r.uniform(55, 80), i * 72, 0).t(0, 1.3, 0), 'bark.char')


@piece('village')
def debris(P):
    r = P.r
    for i in range(S(9, 6)): P.add(bx(r.uniform(.1, .26), r.uniform(.03, .08), r.uniform(.6, 1.9), b=.008).r(r.uniform(-9, 9), r.uniform(0, 180), r.uniform(-8, 8)).t(r.uniform(-1.3, 1.3), r.uniform(.05, .12), r.uniform(-1.3, 1.3)), 'planks.wood', r.uniform(.55, 1.1))
    for i in range(S(14, 5)): P.add(rock(i + 7, 1, 7).s(r.uniform(.04, .13)).t(r.uniform(-1.5, 1.5), .03, r.uniform(-1.5, 1.5)), 'granite.wood', r.uniform(.6, 1))


# ------------------------------------------------------------------ temple
@piece('temple', ao_dist=2.6)
def temple(P):
    w, d, h = 16., 10., 4.2
    P.add(slab(w + 2, 1.0, d + 2, S(18, 6), 2, S(12, 4)).t(0, .5, 0), 'ishigaki.stone')
    P.add(bx(w + 2.3, .2, d + 2.3, 0, 1.1, 0, b=.04), 'granite.stone')
    for i in range(4): P.add(bx(4, .3, .7 + .0, 0, .15 + i * .3, d / 2 + 1.1 + (3 - i) * .6, b=.03), 'granite.stone', 1.05)
    for s in (-1, 1): P.add(bx(.35, .3, 3.0, s * 2.25, .75, d / 2 + 2.2, rx=26, b=.04), 'granite.stone')
    cols = [(-w / 2 + i * w / 5, z) for i in range(6) for z in (-d / 2, d / 2)] + [(x, -d / 2 + i * d / 3) for i in (1, 2) for x in (-w / 2, w / 2)]
    for x, z in cols:
        P.add(lathe([(0, 1.2), (.38, 1.2), (.40, 1.27), (.32, 1.36), (.24, 1.4), (.255, 1.4 + h * .5), (.225, 1.2 + h), (0, 1.2 + h)], S(16, 8)), 'lacquer.red') if False else None
        P.add(lathe([(0, 1.18), (.40, 1.18), (.42, 1.28), (.30, 1.38), (0, 1.38)], S(16, 8)).t(x, 0, z), 'granite.stone')
        P.add(lathe([(.25, 1.36), (.262, 1.2 + h * .45), (.225, 1.2 + h)], S(16, 8)).t(x, 0, z), 'lacquer.red')
        if HQ:  # Bracket blocks on each column.
            P.add(bx(.42, .22, .42, x, 1.2 + h + .10, z, b=.05), 'lacquer.red', .9)
            for a in (0, 90): P.add(bx(1.3, .16, .2, x, 1.2 + h + .28, z, ry=a, b=.03), 'lacquer.red', .85)
            for q in (-.55, .55):
                P.add(bx(.24, .16, .24, x + q, 1.2 + h + .43, z, b=.03), 'lacquer.red'); P.add(bx(.24, .16, .24, x, 1.2 + h + .43, z + q, b=.03), 'lacquer.red')
    for z in (-d / 2, d / 2):
        P.add(bx(w + .5, .3, .24, 0, 1.2 + h * .86, z), 'lacquer.red'); P.add(bx(w + .9, .24, .4, 0, 1.2 + h + .58, z), 'lacquer.red', .85)
    for x in (-w / 2, w / 2):
        P.add(bx(.24, .3, d + .5, x, 1.2 + h * .86, 0), 'lacquer.red'); P.add(bx(.4, .24, d + .9, x, 1.2 + h + .58, 0), 'lacquer.red', .85)
    iw, idp = w - 1.8, d - 1.8
    P.add(slab(iw, h, idp, S(12, 4), S(4, 2), S(8, 3)).t(0, 1.2 + h / 2, -.2), 'plaster.plaster')
    fz = -.2 + idp / 2
    for i in range(6): P.add(bx(.24, h, .16, -iw / 2 + i * iw / 5, 1.2 + h / 2, fz), 'beam.dark')
    for y in (.12, h * .62, h - .1): P.add(bx(iw + .1, .2, .2, 0, 1.2 + y, fz), 'beam.dark')
    bay = iw / 5
    for i in range(5):  # Lattice doors, lit from inside when the game asks for it.
        x = -iw / 2 + (i + .5) * bay
        P.add(slab(bay - .26, h * .56, .03, 1, 2, 1).t(x, 1.2 + h * .33, fz + .02), 'washi.shoji')
        lattice(P, bay - .26, h * .56, x, 1.2 + h * .33, fz + .06, S(10, 5), S(9, 4), t=.035)
        P.add(bx(.08, h * .58, .1, x, 1.2 + h * .33, fz + .07), 'beam.dark')
        if HQ: lattice(P, bay - .26, h * .28, x, 1.2 + h * .80, fz + .05, 14, 1, 'lacquer.red', .04)
    # Veranda and railing.
    P.add(bx(w + 1.2, .1, d + 1.2, 0, 1.28, 0), 'planks.wood')
    for y in (1.62, 1.95):
        for s in (-1, 1):
            P.add(tube([(s * 2.2, y, d / 2 + .5), (s * (w / 2 + .6), y, d / 2 + .5), ], .05, S(8, 5)), 'lacquer.red')
            P.add(tube([(s * (w / 2 + .5), y, d / 2 + .6), (s * (w / 2 + .5), y, -d / 2 - .6)], .05, S(8, 5)), 'lacquer.red')
    for s in (-1, 1):
        for i in range(S(6, 3)): P.add(bx(.09, .75, .09, s * (2.3 + i * (w / 2 - 1.8) / S(5, 2)), 1.65, d / 2 + .5), 'lacquer.red')
    y = 1.2 + h + .78
    hip(P, w + 5.2, d + 5.2, w * .62, y, 3.7, .75, .16, nu=S(22, 8), nv=S(10, 5), top=0)
    # Upper gable with a bargeboard.
    for s in (1, -1):
        P.add(extrude([(-1.7, 0), (1.7, 0), (0, 1.75)], .12).r(0, 90, 0).t(s * w * .31, y + 2.0, 0), 'plaster.plaster')
        P.add(ball(.14, 10, 6).t(s * (w * .31 + .1), y + 3.0, 0), 'steel.gold')
    # Golden shachihoko on the ridge ends.
    for s in (1, -1):
        pts = [(s * (w * .31 + .05), y + 3.9, 0), (s * (w * .31 - .12), y + 4.3, 0), (s * (w * .31 + .02), y + 4.7, 0), (s * (w * .31 + .3), y + 5.0, 0)]
        P.add(tube(pts, [.17, .19, .11, .03], S(10, 6)), 'steel.gold')
        P.add(extrude([(0, 0), (.4, .25), (.28, .02), (.42, -.14), (0, -.1)], .05, .01).s(s, 1, 1).t(s * (w * .31 + .22), y + 4.95, 0), 'steel.gold')
    P.add(bx(1.5, .85, .12, 0, 1.2 + h * .86, d / 2 + .16, b=.03), 'lacquer.dark'); P.add(bx(1.3, .65, .03, 0, 1.2 + h * .86, d / 2 + .235), 'steel.gold', .8)
    rope = [(-2.4 + i * 4.8 / 14, 1.2 + h * .72 - .35 * math.sin(i / 14 * math.pi), d / 2 + .1) for i in range(15)]
    P.add(tube(rope, [.05 + .13 * math.sin(i / 14 * math.pi) for i in range(15)], S(12, 6)), 'rope.rope')


@piece('temple', ao_dist=2.4)
def pagoda(P):
    base = 7.
    P.add(slab(base + 1.5, .85, base + 1.5, S(8, 3), 1, S(8, 3)).t(0, .42, 0), 'ishigaki.stone'); P.add(bx(base + 1.7, .17, base + 1.7, 0, .93, 0, b=.03), 'granite.stone')
    y = 1.
    for i in range(5):
        s, bh = base * (1 - i * .12), 2.6 if i == 0 else 1.6
        W = s * .62
        P.add(slab(W, bh, W, S(4, 2), S(3, 1), S(4, 2)).t(0, y + bh / 2, 0), 'plaster.plaster')
        for a in (0, 90, 180, 270):
            for k in range(4): P.add(bx(.2, bh, .2, -W / 2 + k * W / 3, y + bh / 2, W / 2).r(0, a, 0), 'lacquer.red')
            for q in (.1, bh * .55, bh - .1): P.add(bx(W + .25, .15, .22, 0, y + q, W / 2).r(0, a, 0), 'lacquer.red')
            p = slab(W / 3 - .2, bh * .42, .03).t(0, y + bh * .32, W / 2 + .03).r(0, a, 0); P.add(p, 'planks.dark')
            P.add(bx(W + 1.0, .12, .35, 0, y + bh + .02, W / 2 + .2).r(0, a, 0), 'lacquer.red', .85)
            if i: P.add(tube([(-W / 2 - .45, y + .5, W / 2 + .45), (W / 2 + .45, y + .5, W / 2 + .45)], .035, S(6, 4)).r(0, a, 0), 'lacquer.red')
        hip(P, s * 1.32, s * 1.32, 0, y + bh + .12, 1.35, .34, .10, nu=S(12, 5), nv=S(6, 3), top=.22 if i < 4 else 0, rows=i < 3)
        y += bh + .9
    P.add(cyl(.5, .42, .3, 12).t(0, y + .35, 0), 'steel.gold', .8)
    P.add(cyl(.07, .035, 4.2, 8).t(0, y + .4, 0), 'steel.gold')
    for i in range(9): P.add(lathe([(.34 - i * .018, 0), (.38 - i * .018, .03), (.34 - i * .018, .06), (.26 - i * .015, .03), (.34 - i * .018, 0)], S(16, 8)).t(0, y + 1.0 + i * .28, 0), 'steel.gold')
    P.add(ball(.13, 12, 8).t(0, y + 4.55, 0), 'steel.gold')


@piece('temple')
def torii(P):
    w, h = 5., 4.6
    for s in (-1, 1):
        P.add(lathe([(0, 0), (.33, 0), (.34, .42), (.29, .5), (0, .5)], S(18, 9)).t(s * w / 2, 0, 0), 'lacquer.dark')
        P.add(tube([(s * (w / 2 + .10), .4, 0), (s * (w / 2 - .02), h * .5, 0), (s * (w / 2 - .12), h + .05, 0)], [.235, .225, .2], S(18, 9)), 'lacquer.red')
        P.add(lathe([(.2, 0), (.28, .02), (.28, .1), (.2, .12)], S(18, 9)).t(s * (w / 2 - .11), h - .1, 0), 'lacquer.dark')
        for q in (-1, 1): P.add(extrude([(0, 0), (.34, .02), (.0, .14)], .1, .01).s(q, 1, 1).t(s * (w / 2 - .06) + q * .19, h * .78 + .12, 0), 'lacquer.red')
    P.add(bx(w + 1.1, .28, .2, 0, h * .78, 0, b=.02), 'lacquer.red')
    L = w / 2 + 1.35
    n = S(14, 6)
    top = [(x, .20 * abs(x / L) ** 2.4) for x in np.linspace(L, -L, n + 1)]
    def beam(dy, hh, over, dep, mat, b=.015):
        up = [(x * over, y + dy + hh) for x, y in top]; dn = [(x * over * .985, y + dy) for x, y in top[::-1]]
        P.add(extrude(up + dn, dep, b if HQ else 0, 30).t(0, h, 0), mat)
    beam(.02, .30, .96, .36, 'lacquer.red'); beam(.32, .20, 1.0, .48, 'lacquer.red'); beam(.52, .14, 1.03, .62, 'lacquer.dark')
    P.add(bx(.3, h * .2, .16, 0, h * .895, 0), 'lacquer.red')
    P.add(bx(.62, .82, .08, 0, h * .905, .14, rx=6, b=.02), 'lacquer.dark'); P.add(bx(.48, .66, .02, 0, h * .905, .19, rx=6, b=.004), 'steel.gold', .75)
    rope = [(-w / 2 + .3 + i * (w - .6) / 16, h * .74 - .22 * math.sin(i / 16 * math.pi), .02) for i in range(17)]
    P.add(tube(rope, [.03 + .07 * math.sin(i / 16 * math.pi) for i in range(17)], S(10, 6)), 'rope.rope')
    for i in range(4):
        x = -1.5 + i * 1.0
        y0 = h * .74 - .22 * math.sin((x + w / 2 - .3) / (w - .6) * math.pi) - .09
        for k in range(4): P.add(sheet(lambda u, v: (x + (.075 if k % 2 else 0) + .11 * u - .05, y0 - k * .13 - v * .14, .03 + k * .006), 1, 1), 'washi.paper')
        P.add(lathe([(0, 0), (.05, .0), (.035, .16), (.012, .2)], 6).t(x + .5, y0 - .22, .02), 'rope.rope') if HQ else None


@piece('temple', ao_dist=.7)
def stone_lantern(P):
    P.add(lathe([(0, 0), (.46, 0), (.46, .1), (.4, .16), (.26, .2), (.2, .24), (0, .24)], 6 * S(1, 1), 25), 'granite.stone')
    P.add(lathe([(.17, .2), (.15, .3), (.135, .5), (.16, .54), (.16, .6), (.135, .64), (.15, .84), (.18, .9), (0, .9)], S(18, 8)), 'granite.stone')
    P.add(lathe([(0, .88), (.2, .9), (.36, 1.0), (.36, 1.06), (0, 1.06)], 6, 25), 'granite.stone')
    for i in range(6): P.add(bx(.07, .36, .07, 0, 1.23, .235, b=.012).r(0, i * 60 + 30, 0), 'granite.stone')
    P.add(lathe([(0, 1.05), (.17, 1.05), (.17, 1.4), (0, 1.4)], 6, 25).r(0, 0, 0), 'washi.light')
    n = S(24, 12)
    def roof(u, v):
        a = (1 - u) * 2 * math.pi
        k = abs(math.cos(3 * a)) ** 6
        rr = .06 + (.50 + .06 * k) * v ** .9
        return (math.sin(a) * rr, 1.76 - .30 * v ** .8 + .10 * k * v ** 4, math.cos(a) * rr)
    P.add(sheet(roof, n, S(7, 4), .07, 45).r(0, 0, 0), 'granite.stone')
    P.add(lathe([(0, 1.40), (.30, 1.42), (.50, 1.44), (.3, 1.6), (0, 1.62)], 6, 25), 'granite.stone', .8)
    P.add(lathe([(0, 1.72), (.12, 1.74), (.09, 1.8), (.115, 1.87), (.08, 1.95), (0, 2.02)], S(14, 8), 60), 'granite.stone')


@piece('temple')
def jizo(P):
    P.add(bx(.5, .2, .46, 0, .1, 0, b=.03), 'granite.stone', .85)
    P.add(lathe([(0, .2), (.22, .2), (.24, .25), (.19, .29), (0, .29)], S(16, 8), 60), 'granite.stone')
    P.add(lathe([(0, .28), (.185, .28), (.2, .42), (.185, .62), (.14, .78), (.07, .84), (0, .85)], S(18, 9), 70, 1, .86), 'granite.stone')
    for s in (-1, 1): P.add(tube([(s * .15, .72, 0), (s * .19, .58, .06), (s * .1, .56, .155), (s * .015, .62, .175)], [.05, .055, .045, .03], S(9, 5)), 'granite.stone')
    P.add(ball(.145, S(18, 9), S(12, 6), 1, 1.12, 1).t(0, .98, .015), 'granite.stone')
    for s in (-1, 1): P.add(ball(.035, 7, 5, .5, 1.5, .8).t(s * .14, .97, .01), 'granite.stone')
    P.add(ball(.022, 7, 5, .7, 1.2, 1).t(0, .965, .155), 'granite.stone')
    P.add(lathe([(.10, .86), (.2, .78), (.225, .66), (.215, .64)], S(16, 9), 60, 1, .95).t(0, 0, .015), 'cloth.bib')


@piece('temple', ao_dist=1.2)
def buddha(P):
    """Seated figure, 1 unit = the game's size option."""
    n = S(26, 12)
    P.add(lathe([(0, 0), (1.45, 0), (1.5, .12), (1.38, .2), (1.32, .42), (1.42, .5), (1.42, .58), (0, .58)], S(28, 12), 35), 'granite.stone', .85)
    for i in range(S(18, 10)):  # Lotus petals.
        for row, (R, y, tilt) in enumerate(((1.22, .62, 38), (1.12, .74, 60))):
            P.add(ball(.22, 8, 6, 1, 1.35, .32).r(-tilt, 0, 0).t(0, y, R).r(0, (i + row * .5) * 360 / S(18, 10), 0), 'granite.stone', .92)
    P.add(lathe([(0, .6), (1.05, .6), (1.1, .85), (.9, .95), (0, .95)], n, 60, 1, .85), 'granite.stone')
    # Folded legs, robe, arms and hands.
    for s in (-1, 1):
        P.add(tube([(s * .35, 1.05, -.1), (s * .95, 1.08, .25), (s * .85, 1.05, .62), (s * .1, 1.08, .78)], [.32, .33, .28, .18], S(14, 8), smooth=80), 'granite.stone')
        P.add(tube([(s * .58, 2.25, -.05), (s * .82, 1.85, .05), (s * .68, 1.45, .38), (s * .16, 1.36, .66)], [.24, .24, .19, .13], S(12, 7), smooth=80), 'granite.stone')
    P.add(ball(.24, 12, 7, 1.4, .5, .9).t(0, 1.36, .68), 'granite.stone')
    P.add(lathe([(0, .9), (.82, .95), (.78, 1.3), (.72, 1.7), (.78, 2.1), (.62, 2.38), (.27, 2.52), (.22, 2.72), (0, 2.72)], n, 70, 1, .74), 'granite.stone')
    for k in range(S(6, 3)):  # Robe folds.
        P.add(tube([(-.68 + k * .05, 2.2 - k * .16, .28), (-.2, 1.85 - k * .14, .60), (.35 + k * .06, 1.55 - k * .05, .56)], .035, 6, smooth=80), 'granite.stone')
    P.add(ball(.42, n, S(16, 8), .92, 1.12, .95).t(0, 3.02, .03), 'granite.stone')
    P.add(ball(.23, 14, 8, 1, .9, 1).t(0, 3.52, -.03), 'granite.stone')
    if HQ:  # Snail-shell curls.
        for j in range(6):
            a = 12 + j * 14
            m = max(3, int(18 * math.cos(a * D)))
            for i in range(m):
                t = -200 + i * 220 / max(m - 1, 1) + 100 - 180 if j < 2 else i * 360 / m
                rr = .41
                p = np.array([math.sin(t * D) * math.cos(a * D) * rr * .95, 3.05 + math.sin(a * D) * rr * 1.12, .02 + math.cos(t * D) * math.cos(a * D) * rr * .97])
                if p[2] > .20 and p[1] < 3.28: continue
                P.add(ball(.062, 6, 4).t(*p), 'granite.stone', .92)
    for s in (-1, 1):
        P.add(tube([(s * .40, 3.18, 0), (s * .43, 3.0, .02), (s * .40, 2.72, .03)], [.05, .06, .05], 7), 'granite.stone')
        P.add(tube([(s * .08, 3.06, .40), (s * .2, 3.075, .375), (s * .3, 3.03, .30)], .02, 6), 'granite.stone', .6)
        P.add(tube([(s * .05, 3.14, .41), (s * .19, 3.19, .38), (s * .31, 3.13, .29)], .018, 6), 'granite.stone', .95)
    P.add(ball(.06, 9, 6, .8, 2.0, 1).t(0, 2.99, .42), 'granite.stone'); P.add(ball(.075, 9, 6, 1.5, .42, .6).t(0, 2.80, .39), 'granite.stone'); P.add(ball(.025, 7, 5).t(0, 3.2, .42), 'granite.stone')


@piece('temple', ao_dist=.9)
def komainu(P):
    """Seated guardian lion on a plinth."""
    P.add(slab(1.1, .5, 1.4, 3, 1, 3).t(0, .25, 0), 'granite.stone', .85); P.add(bx(1.25, .14, 1.55, 0, .55, 0, b=.035), 'granite.stone')
    y = .62
    k = lambda pts, r_, seg=12: P.add(tube(pts, r_, S(seg, seg // 2 + 1), smooth=80), 'granite.stone')
    k([(0, y + .25, -.50), (0, y + .45, -.35), (0, y + .72, -.05), (0, y + .95, .18), (0, y + 1.12, .28)], [.22, .33, .32, .29, .2], 16)
    for s in (-1, 1):
        k([(s * .2, y + .85, .25), (s * .25, y + .5, .34), (s * .235, y + .15, .36), (s * .235, y + .06, .44)], [.15, .115, .10, .11])
        P.add(ball(.13, 10, 6, 1, .62, 1.35).t(s * .235, y + .07, .47), 'granite.stone')
        P.add(ball(.29, 12, 8, .72, 1, 1.15).t(s * .28, y + .3, -.28), 'granite.stone'); P.add(ball(.12, 10, 6, 1, .6, 1.8).t(s * .32, y + .07, .02), 'granite.stone')
        for q in (-1, 0, 1): P.add(ball(.045, 6, 4).t(s * .235 + q * .07, y + .06, .62), 'granite.stone')
    H = np.array([0, y + 1.28, .36])
    P.add(ball(.31, S(18, 9), S(12, 7), 1, .95, .95).t(*H), 'granite.stone')
    P.add(bx(.36, .17, .26, 0, H[1] + .0, H[2] + .30, b=.06), 'granite.stone'); P.add(bx(.32, .10, .22, 0, H[1] - .19, H[2] + .26, rx=12, b=.035), 'granite.stone')
    P.add(bx(.26, .1, .1, 0, H[1] - .1, H[2] + .28), 'granite.stone', .3)
    P.add(ball(.075, 9, 6, 1.4, .8, .8).t(0, H[1] + .09, H[2] + .42), 'granite.stone')
    for s in (-1, 1):
        P.add(ball(.062, 9, 6).t(s * .14, H[1] + .11, H[2] + .26), 'granite.stone'); P.add(tube([(s * .04, H[1] + .19, H[2] + .30), (s * .16, H[1] + .22, H[2] + .27), (s * .26, H[1] + .15, H[2] + .16)], .04, 7), 'granite.stone')
        P.add(cyl(.09, .01, .2, 7, 0).r(-10, 0, s * -42).t(s * .22, H[1] + .22, H[2] + .02), 'granite.stone')
        for q in range(2): P.add(cyl(.022, .004, .075, 5, 0).r(180, 0, 0).t(s * (.10 - q * .05), H[1] - .07, H[2] + .41), 'granite.stone')
    r = P.r
    for i in range(S(34, 14)):  # Curled mane.
        a = r.uniform(-1, 1) * 125; e = r.uniform(-60, 65)
        p = np.array([math.sin((a + 180) * D) * math.cos(e * D), math.sin(e * D), math.cos((a + 180) * D) * math.cos(e * D)]) * .33
        P.add(ball(r.uniform(.07, .11), 7, 5).t(*(H + p + np.array([0, -.03, -.03]))), 'granite.stone', r.uniform(.88, 1.05))
    k([(0, y + .35, -.62), (0, y + .7, -.78), (.06, y + 1.0, -.72), (0, y + 1.2, -.60)], [.09, .15, .14, .03])


@piece('temple')
def bell_tower(P):
    P.add(slab(3.6, .5, 3.6, 5, 1, 5).t(0, .25, 0), 'ishigaki.stone'); P.add(bx(3.8, .12, 3.8, 0, .55, 0, b=.03), 'granite.stone')
    for sx in (-1, 1):
        for sz in (-1, 1):
            P.add(tube([(sx * 1.5, .6, sz * 1.5), (sx * 1.3, 4.0, sz * 1.3)], .15, S(12, 7)), 'lacquer.red'); P.add(cyl(.24, .2, .12, 12).t(sx * 1.5, .6, sz * 1.5), 'granite.stone')
    for a in (0, 90, 180, 270):
        P.add(bx(3.4, .16, .14, 0, 1.4, 1.46).r(0, a, 0), 'lacquer.red'); P.add(bx(3.3, .22, .2, 0, 3.75, 1.32).r(0, a, 0), 'lacquer.red')
        for q in (-.8, 0, .8): P.add(bx(.2, .3, .24, q, 3.98, 1.32).r(0, a, 0), 'lacquer.red', .85)
    P.add(bx(3.0, .24, .24, 0, 3.75, 0), 'beam.dark')
    hip(P, 5.5, 5.5, .8, 4.05, 1.9, .42, .11, nu=S(14, 6), nv=S(7, 4))


@piece('temple')
def temple_bell(P):
    """Bronze bell, hung from y = 0."""
    P.add(lathe([(.50, -1.35), (.56, -1.35), (.565, -1.2), (.52, -1.1), (.50, -.7), (.47, -.4), (.40, -.22), (.22, -.12), (0, -.1)], S(26, 12), 45), 'steel.bronze')
    P.add(lathe([(.46, -.8), (.46, -1.33), (.50, -1.35)][::-1], S(20, 10), 45).s(1), 'steel.bronze', .3)
    for y in (-1.18, -.98, -.52, -.3):
        rr = np.interp(-y, [.22, .4, .7, 1.1, 1.2], [.40, .47, .50, .52, .565])
        P.add(lathe([(rr, 0), (rr + .018, .012), (rr, .03)], S(26, 12)).t(0, y, 0), 'steel.bronze', .85)
    P.add(tube([(-.13, -.12, 0), (-.1, .02, 0), (.1, .02, 0), (.13, -.12, 0)], .045, 8), 'steel.bronze')
    if HQ:
        for i in range(16):
            for j in range(3): P.add(ball(.02, 6, 4).t(0, -.36 - j * .055, .465 + j * .01).r(0, i * 22.5, 0), 'steel.bronze')
        for a in (0, 180): P.add(cyl(.085, .085, .02, 14).r(90, 0, 0).t(0, -1.08, .515).r(0, a, 0), 'steel.bronze', 1.2)


@piece('temple')
def zen_rocks(P):
    r = P.r
    for i, (x, z, s) in enumerate(((-.9, .1, .8), (.35, -.5, .5), (1.2, .45, .62), (-.2, .7, .3))):
        P.add(rock(i + 70, S(3, 2), 13, .1, (1, r.uniform(.7, 1.15), .85)).s(s).r(0, i * 70, 0).t(x, .12 * s, z), 'rock.stone', r.uniform(.85, 1.1))


# ------------------------------------------------------------------ fortress
@piece('fortress', ao_dist=1.4)
def wall_base(P):
    """4 m of battered stone wall, 3 m high (ishigaki)."""
    prof = [(-1.6, 0), (1.6, 0), (1.28, 1.2), (1.05, 2.3), (.92, 3), (-.92, 3), (-1.05, 2.3), (-1.28, 1.2)]
    for s in (1, -1):
        def face(u, v):
            z = 1.6 - .68 * (1 - (1 - v) ** 1.6)
            x = 2 * (2 * u - 1)
            q = .05 * vnoise((x * 1.6, v * 5, s * 9)) * min(1, (2 - abs(x)) * 3) if HQ else 0
            return (x * s, 3 * v, s * (z + q))
        P.add(sheet(face, S(12, 2), S(9, 3)), 'ishigaki.stone', 1., .02)
    for s in (1, -1): P.add(sheet(lambda u, v: (s * 2, 3 * v, -s * (2 * u - 1) * (1.6 - .68 * (1 - (1 - v) ** 1.6))), 3, 4), 'ishigaki.stone')
    P.add(bx(4, .14, 1.95, 0, 3.0, 0, b=.02), 'granite.stone')


@piece('fortress')
def wall_top(P):
    """4 m of white plastered wall, 3 m high, with loopholes. Stands on y = 0."""
    P.add(slab(4, 3, .5, S(8, 2), S(5, 2), 1).t(0, 1.5, 0), 'plaster.plaster')
    P.add(bx(4, .32, .62, 0, .16, 0), 'beam.dark'); P.add(bx(4, .16, .6, 0, 2.86, 0), 'beam.dark')
    for x in (-2 + .001, 0): P.add(bx(.16, 3, .58, x, 1.5, 0), 'beam.dark')
    for x, tri in ((-1, False), (1, True)):
        for s in (1, -1):
            if tri: P.add(extrude([(-.2, 0), (.2, 0), (0, .36)], .03).t(x, 1.55, s * .245), 'planks.hole')
            else: P.add(bx(.2, .46, .03, x, 1.75, s * .245), 'planks.hole')


@piece('fortress')
def wall_roof(P):
    """4 m of tiled coping."""
    for s in (1, -1):
        P.add(sheet(lambda u, v: (2 * s * (1 - 2 * u), .50 - .42 * v - .03 * math.sin(v * 3.14), s * .72 * v), S(3, 1), S(4, 2), .07), 'kawara.roof', 1., 0)
        P.add(bx(4, .07, .5, 0, .06, s * .38), 'planks.dark'); eave_caps(P, 3.9, .06, s * .72, s)
    for i, (w, h) in enumerate(((.26, .07), (.21, .06))): P.add(bx(4, h, w, 0, .5 + i * .06, 0), 'granite.roof', .8, 0)
    P.add(tube([(-2, .63, 0), (2, .63, 0)], .085, S(8, 5)), 'granite.roof', .72, 0)


@piece('fortress', ao_dist=2)
def gatehouse(P):
    w, h = 8., 6.
    for s in (-1, 1):
        def face(z0, ry):
            return None
        P.add(slab(2.6, h * .5, 4, S(5, 2), S(5, 2), S(6, 2)).warp(lambda x, y, z: (x * (1.10 - .1 * (y / (h * .5) + .5) * 1.2), y, z * (1.12 - .12 * (y / (h * .5) + .5) * 1.2))).t(s * (w / 2 + 1.3), h * .25, 0), 'ishigaki.stone')
        for z in (1.25, -1.25):
            P.add(bx(.62, h, .62, s * w / 2, h / 2, z, b=.04), 'beam.dark')
            for y in (.5, 1.6, h - 1.0): P.add(bx(.67, .16, .67, s * w / 2, y, z, b=.01), 'iron.iron')
        P.add(slab(2.2, h * .42, 3.0, 3, 2, 3).t(s * (w / 2 + 1.35), h * .71, 0), 'plaster.plaster')
        for z in (1.5, -1.5): P.add(bx(2.3, .16, .1, s * (w / 2 + 1.35), h * .71, z), 'beam.dark')
    P.add(bx(w + 1.8, .75, .75, 0, h - .1, 1.25, b=.04), 'beam.dark'); P.add(bx(w + 1.8, .75, .75, 0, h - .1, -1.25, b=.04), 'beam.dark')
    for i in range(S(9, 5)): P.add(bx(.3, .3, 3.9, -w / 2 - .4 + i * (w + .8) / S(8, 4), h + .4, 0), 'beam.dark')
    P.add(slab(w + 3, 1.7, 3.6, S(9, 3), 2, S(3, 1)).t(0, h + 1.4, 0), 'plaster.plaster')
    for z in (1.82, -1.82):
        for y in (.55, 1.25, 2.25): P.add(bx(w + 3.2, .17, .12, 0, h + y, z), 'beam.dark')
        for i in range(6): P.add(bx(.18, 1.7, .13, -w / 2 - 1.5 + i * (w + 3) / 5, h + 1.4, z), 'beam.dark')
        for i in range(5):  # Slatted windows.
            x = -w / 2 - 1.5 + (i + .5) * (w + 3) / 5
            P.add(bx(1.3, .8, .04, x, h + 1.72, z), 'planks.hole')
            for k in range(S(8, 4)): P.add(bx(.07, .8, .07, x - .6 + k * 1.2 / S(7, 3), h + 1.72, z * 1.012), 'beam.dark')
    hip(P, w + 6.2, 7.0, w * .75, h + 2.35, 2.35, .42, .14, nu=S(20, 8), nv=S(8, 4))
    for s in (-1, 1): P.add(tube([(s * (w * .375 + .1), h + 4.8, 0), (s * (w * .375 - .05), h + 5.25, 0), (s * (w * .375 + .2), h + 5.6, 0)], [.16, .14, .03], 9), 'steel.gold')


@piece('fortress')
def gate_door(P):
    """One leaf, 3.9 m x 5.4 m, hinged at x = 0 and reaching toward +x. Front = +z."""
    w, h = 3.9, 5.4
    n = S(9, 4)
    for i in range(n): P.add(bx(w / n - .01, h, .16, (i + .5) * w / n, h / 2, 0, grain=1), 'planks.wood', P.r.uniform(.85, 1.1))
    for y in (.45, 1.9, 3.4, 4.9):
        P.add(bx(w, .26, .07, w / 2, y, .11), 'iron.iron'); P.add(bx(w, .3, .1, w / 2, y, -.12), 'beam.wood')
        for k in range(S(9, 5)): P.add(ball(.07, S(9, 6), 5, 1, 1, .7).t(.25 + k * (w - .5) / S(8, 4), y, .15), 'iron.iron', 1.2)
    P.add(bx(.12, h, .24, w - .06, h / 2, .02), 'iron.iron'); P.add(lathe([(.12, 0), (.16, .03), (.12, .06), (.09, .03), (.12, 0)], 16).r(90, 0, 0).t(w - .45, h * .42, .16), 'iron.iron')


@piece('fortress', ao_dist=3)
def castle_keep(P):
    def base(s, side):
        def fn(u, v):
            k = 1 - 2 * u
            hw, hd = 12 - 3 * (1 - (1 - v) ** 1.7), 10 - 2.6 * (1 - (1 - v) ** 1.7)
            return (hw * k * s, 8 * v, s * hd) if not side else (s * hw, 8 * v, -s * hd * k)
        return fn
    for s in (1, -1):
        for q in (False, True): P.add(sheet(lambda u, v: base(s, q)(1 - u, v), S(14, 4), S(8, 3)), 'ishigaki.stone')
    P.add(bx(18.2, .3, 15, 0, 8, 0, b=.05), 'granite.stone')
    y = 8.
    for i in range(4):
        w, d, h = 16 - i * 3.2, 12 - i * 2.4, 4 - i * .3
        P.add(slab(w, h, d, S(10, 3), S(4, 2), S(8, 3)).t(0, y + h / 2, 0), 'plaster.plaster')
        P.add(slab(w + .15, h * .42, d + .15, S(6, 1), 1, S(5, 1)).t(0, y + h * .21, 0), 'planks.dark')
        for z in (d / 2, -d / 2):
            n = 5 - i // 2
            for k in range(n):
                x = -w / 2 + (k + .5) * w / n
                P.add(bx(.95, 1.05, .08, x, y + h * .66, z), 'planks.hole')
                for q in range(S(5, 3)): P.add(bx(.09, 1.05, .1, x - .36 + q * .72 / S(4, 2), y + h * .66, z * 1.008), 'plaster.plaster', .9)
        for x in (w / 2, -w / 2):
            for k in range(3):
                z = -d / 2 + (k + .5) * d / 3
                P.add(bx(.08, 1.05, .95, x, y + h * .66, z), 'planks.hole')
                for q in range(S(5, 3)): P.add(bx(.1, 1.05, .09, x * 1.006, y + h * .66, z - .36 + q * .72 / S(4, 2)), 'plaster.plaster', .9)
        last = i == 3
        hip(P, w * 1.32, d * 1.40, w * (.55 if last else .3), y + h, 2.9 if last else 2.5, .6, .16, nu=S(16, 6), nv=S(7, 4), top=0 if last else .16, rows=HQ and i < 2)
        # Dormer gables front and back.
        if not last:
            for s in (1, -1):
                gz = d * .56
                P.add(extrude([(-2.1, 0), (2.1, 0), (0, 1.65)], .15).t(0, y + h + .5, s * gz), 'plaster.plaster')
                for e in (1, -1):
                    P.add(sheet(lambda u, v: (e * 2.75 * v, y + h + 2.45 - 1.95 * v - .22 * math.sin(v * 3.14) , (gz + .55 - (gz * .9) * (u if e * s > 0 else 1 - u)) * s), S(5, 2), S(6, 3), .14), 'kawara.roof')
                P.add(tube([(0, y + h + 2.5, s * (gz + .6)), (0, y + h + 2.5, s * gz * .15)], .14, S(8, 5)), 'granite.roof', .75)
                P.add(ball(.16, 9, 6, 1, 1.4, .5).t(0, y + h + 1.75, s * (gz + .12)), 'steel.gold')
        y += h + 2
    for s in (-1, 1):
        x = s * 6.4 * .275 * 1.15
        P.add(tube([(x, y + .95, 0), (x - s * .2, y + 1.6, 0), (x, y + 2.25, 0), (x + s * .5, y + 2.7, 0)], [.26, .28, .16, .04], S(10, 6)), 'steel.gold')
        P.add(extrude([(0, 0), (.65, .4), (.45, .03), (.68, -.22), (0, -.16)], .07, .01).s(s, 1, 1).t(x + s * .4, y + 2.6, 0), 'steel.gold')


@piece('fortress')
def banner(P):
    """Nobori banner, 4.5 m."""
    h = 4.5
    P.add(tube([(0, 0, 0), (.01, h * .5, 0), (0, h, 0)], [.05, .042, .032], S(8, 5)), 'beam.bamboo'); P.add(ball(.06, 9, 6).t(0, h + .03, 0), 'steel.gold')
    P.add(tube([(-.03, h - .1, 0), (.93, h - .08, 0)], .022, 6), 'beam.bamboo')
    L = h * .64
    P.add(sheet(lambda u, v: (.05 + .85 * u, h - .13 - L * v - .02 * math.sin(u * 3.14), .05 * math.sin(u * 4 + v * 7) * (.3 + v)), S(8, 3), S(16, 5)), 'cloth.flag', 1., 0)
    for i in range(6): P.add(lathe([(.032, 0), (.05, .01), (.032, .02)], 7).t(0, h - .3 - i * L / 6, 0), 'cloth.flag')
    # The clan mark: three commas in a ring.
    def mark(z, flip):
        n = S(28, 14)
        c = np.array([.475, h - .95])
        bend = lambda x, y: .05 * math.sin((x - .05) / .85 * 4 + (h - .13 - y) / L * 7) * (.3 + (h - .13 - y) / L) + z
        def ring(u, v):
            a = (u if flip else 1 - u) * 6.2832; rr = .27 + .045 * v
            x, y = c[0] + math.cos(a) * rr, c[1] + math.sin(a) * rr
            return (x, y, bend(x, y))
        P.add(sheet(ring, n, 1), 'cloth.mon', 1., 0)
        for k in range(3):
            def comma(u, v):
                t = u * 2.5
                R = .165 * (1 - .10 * u); wd = .085 * (1 - u) ** .75 * math.sin(min(1, u * 6 + .25) * 1.5708)
                a = (k * 2.0944 + t) * 1
                q = R + (v - .5) * 2 * wd
                x, y = c[0] + math.cos(a) * q, c[1] + math.sin(a) * q
                return (x, y, bend(x, y))
            f = comma if flip else (lambda u, v: comma(u, 1 - v))
            P.add(sheet(f, S(14, 7), 2), 'cloth.mon', 1., 0)
    mark(.008, True); mark(-.008, False)


@piece('fortress')
def weapon_katana(P):
    """Stuck in the ground, blade down."""
    P.add(tube([(0, 0, 0), (.012, .35, 0), (.0, .66, 0)], [.012, .017, .019], 6, flat=.35), 'steel.steel')
    P.add(cyl(.04, .04, .01, 12, 0).t(0, .66, 0), 'iron.iron'); P.add(tube([(0, .67, 0), (0, .93, .01)], .016, 7), 'cloth.wrap')


@piece('fortress')
def weapon_spear(P):
    P.add(tube([(0, 0, 0), (0, 2.1, .0)], .02, 7), 'lacquer.dark'); P.add(cyl(.028, .02, .12, 8).t(0, 2.05, 0), 'iron.iron')
    P.add(tube([(0, 2.15, 0), (0, 2.26, 0), (0, 2.5, 0)], [.014, .026, .002], 4, smooth=10), 'steel.steel')
    P.add(tube([(0, 2.0, 0), (.02, 1.86, 0)], [.03, .045], 7), 'rope.red')


@piece('fortress')
def weapon_arrows(P):
    for i in range(4):
        q = Piece('x'); a = P.r.uniform(-22, 22), P.r.uniform(-22, 22)
        for part, m in ((tube([(0, 0, 0), (0, .78, 0)], .007, 5), 'beam.bamboo'), *[(sheet(lambda u, v: (.028 * u, .62 + .13 * v, 0), 1, 1).r(0, k * 120, 0), 'cloth.fletch') for k in range(3)]):
            P.add(part.r(a[0], 0, a[1]).t(P.r.uniform(-.2, .2) if False else i * .11 - .16, 0, (i % 2) * .14), m)


@piece('fortress')
def spikes(P):
    """Spike trap teeth on a 2.2 m plate (stand on y = 0)."""
    for i in range(5):
        for k in range(5): P.add(tube([(0, 0, 0), (0, .16, 0), (0, .72, 0)], [.05, .055, .002], S(6, 4), smooth=20).r(P.r.uniform(-4, 4), 0, P.r.uniform(-4, 4)).t(-.85 + i * .42, 0, -.85 + k * .42), 'steel.steel', P.r.uniform(.8, 1.1))


@piece('fortress')
def spike_plate(P):
    for i in range(5): P.add(bx(.43, .07, 2.2, -.88 + i * .44, .035, 0), 'planks.wood', P.r.uniform(.8, 1))
    for z in (-1.04, 1.04): P.add(bx(2.24, .1, .1, 0, .05, z), 'iron.iron')
    for i in range(5):
        for k in range(5): P.add(cyl(.065, .06, .012, 8, 0).t(-.85 + i * .42, .07, -.85 + k * .42), 'planks.hole')


# ------------------------------------------------------------------ rocks and cliffs
for _i in range(5):
    def _mk(i):
        def fn(P): P.add(rock(200 + i * 7, S(4, 2), 15 + i, .13, (1.1, .78 + .1 * (i % 3), 1.0)), 'rock.stone', 1., 0)
        return fn
    PACKS.setdefault('rocks', []).append((f'rock_{_i}', _mk(_i), dict(ao_dist=.6)))


def cliff_fn(i):
    def fn(P):
        r = P.r
        L, H, T = 12., 8., 3.2
        def shape(x, y, z):
            t = y / H + .5
            p = (x, y, z)
            k = 1 - t * .35 + .10 * vnoise((x * .3, t * 2, i), 3)
            n = .9 * vnoise((x * .22, y * .20, z * .3 + i * 5), i) + .5 * vnoise((x * .55, y * .5, z * .6), i + 3) + .22 * vnoise((x * 1.5, y * 1.3, z * 1.4), i + 8)
            ledge = (abs((y * .62 + .5 * vnoise((x * .3, 0, i))) % 1 - .5) * 2) ** 3 * .35
            zz = z * k + np.sign(z) * (n * .75 + ledge)
            xx = x + (n * .3 if abs(x) < L / 2 - .1 else np.sign(x) * (n * .5 - .3 * t))
            top = (1.1 * vnoise((x * .28, i * 3, 0), 11) + .4 * vnoise((x * .8, 0, z))) * t ** 3
            return (xx, y + H / 2 - .5 + top, zz)
        p = slab(L, H, T, S(34, 12), S(22, 8), S(8, 3)).warp(shape)
        p.uv = box_uv(p.v, p.f); p.smooth = 32
        P.add(p, 'rock.stone', 1., 0)
        for k in range(S(12, 5)): P.add(rock(300 + k + i * 20, S(2, 1), 12).s(r.uniform(.35, 1.0)).t(r.uniform(-L / 2, L / 2), .1, r.choice((-1, 1)) * r.uniform(1.6, 2.4)), 'rock.stone', r.uniform(.85, 1.05))
    return fn


for _i in range(3): PACKS['rocks'].append((f'cliff_{_i}', cliff_fn(_i), dict(ao_dist=1.6)))


@piece('rocks', ao_dist=1.6)
def cave_mouth(P):
    r = P.r
    for i in range(11):
        a = math.pi * i / 10
        P.add(rock(400 + i, S(3, 2), 13).s(1.75, 1.6, 2.1).r(r.uniform(0, 60), r.uniform(0, 60), 0).t(math.cos(a) * 3.3, math.sin(a) * 3.1 + .4, r.uniform(-.2, .3)), 'rock.stone', r.uniform(.85, 1.1))
    P.add(sheet(lambda u, v: (2.9 * math.cos(u * math.pi) * (1 - v * .25), 3.0 * math.sin(u * math.pi) * (1 - v * .3), -.4 - 2.2 * v), S(14, 8), 4), 'rock.hole', .5)
    P.add(bx(5, 3.2, .1, 0, 1.6, -2.4), 'rock.hole', .2)


@piece('rocks')
def frozen_fall(P):
    r = P.r
    for i in range(S(17, 9)):
        x = -2.5 + 5 * i / S(16, 8)
        h = 12 * r.uniform(.62, 1)
        pts = [(x + .25 * vnoise((i, k * .7, 0)), h * (1 - k / 7), .35 * vnoise((i, k * .6, 4)) + .25 * k / 7) for k in range(8)]
        P.add(tube(pts, [r.uniform(.28, .42) * (1 + .3 * vnoise((k, i, 1))) * (.75 + .5 * k / 7) for k in range(8)], S(9, 6), smooth=70), 'steel.ice', r.uniform(.85, 1.1))
    for i in range(S(26, 10)):
        x, y = r.uniform(-2.5, 2.5), r.uniform(3, 11.5); L = r.uniform(.5, 1.8)
        P.add(cyl(.09, .004, L, 6, 0).r(180, 0, 0).t(x, y, r.uniform(.3, .7)), 'steel.ice')
    P.add(rock(9, 3, 10, .1, (3.6, .32, 2.2)).t(0, .02, 1.3), 'steel.ice')


@piece('rocks')
def icicles(P):
    """3 m row, hanging from y = 0."""
    r = P.r
    for i in range(S(26, 12)):
        L = r.uniform(.2, 1.05) * (.5 + .5 * math.sin(i * 1.7) ** 2)
        P.add(tube([(0, 0, 0), (r.uniform(-.01, .01), -L * .5, 0), (0, -L, 0)], [.05 + L * .025, .03, .002], S(7, 5), smooth=70).t(-1.5 + 3 * i / S(25, 11), .02, r.uniform(-.1, .1)), 'steel.ice')


@piece('rocks')
def snow_mound(P):
    P.add(sheet(lambda u, v: ((lambda a, q: (math.sin(a) * 2.1 * q, .46 * (1 - q ** 1.7) * (1 + .3 * vnoise((math.sin(a) * q * 2, math.cos(a) * q * 2, 1))) - .05, math.cos(a) * 1.6 * q))((1 - u) * 6.2832 * -1, v)), S(24, 10), S(7, 4), 0, 80), 'snow.snow', 1., 0)


# ------------------------------------------------------------------ trees
def card(P, c, size, axis, up, mat, center, col, bend=.12, asp=1., lift=.35):
    """One leaf card. The texture's bottom edge sits at the branch, its top points along axis."""
    c, axis, up = (np.array(q, float) for q in (c, axis, up))
    axis /= np.linalg.norm(axis)
    x = np.cross(axis, up); x /= max(np.linalg.norm(x), 1e-6)
    nz = np.cross(x, axis)
    n, m = 2, S(2, 1)
    v, f, uv = [], [], []
    for j in range(m + 1):
        for i in range(n + 1):
            a, b = i / n - .5, j / m
            v.append(c + x * a * size * asp + axis * (b * size) - nz * bend * size * ((2 * a) ** 2 * .6 + (b) ** 2 * .8))
    for j in range(m):
        for i in range(n):
            q = j * (n + 1) + i
            f.append((q, q + 1, q + n + 2, q + n + 1))
            uv.append([(i / n, j / m), ((i + 1) / n, j / m), ((i + 1) / n, (j + 1) / m), (i / n, (j + 1) / m)])
    p = Part(v, f, uv)
    o = np.array(v) - np.array(center)
    o = o / np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-6) + np.array([0, lift, 0])
    p.n = o / np.linalg.norm(o, axis=1, keepdims=True)
    P.add(p, mat, col, .10, occ=False)


def branch(P, a, d, L, r0, depth, rnd, tips, mat='bark.bark', up=.25, wob=.22, split=(2, 3), shrink=.68, seg=8, taper=.62, steps=4):
    """Recursive limb: bends, thins and splits. Collects the tips."""
    pts, rad = [np.array(a, float)], [r0]
    d = np.array(d, float) / np.linalg.norm(d)
    for i in range(steps):
        d = d + np.array([rnd.gauss(0, wob), rnd.gauss(0, wob) + up * .3, rnd.gauss(0, wob)]) * .55
        d /= np.linalg.norm(d)
        pts.append(pts[-1] + d * L / steps); rad.append(r0 * (1 - (1 - taper) * (i + 1) / steps))
    if depth == 0: rad[-1] = r0 * .15
    P.add(tube(pts, rad, max(S(seg, seg - 2), 3), cap=False, smooth=80), mat, 1., 0, occ=r0 > .06)
    if depth == 0:
        tips.append((pts[-1], d, pts[-3])); return
    n = rnd.randint(*split)
    base = rnd.random() * 6.28
    for i in range(n):
        ang = base + i * 6.2832 / n + rnd.uniform(-.4, .4)
        t = np.cross(d, (0, 1, .01)); t /= max(np.linalg.norm(t), 1e-6); b = np.cross(d, t)
        sp = rnd.uniform(.55, 1.0)
        nd = d + (t * math.cos(ang) + b * math.sin(ang)) * sp + np.array([0, up, 0])
        k = pts[-1] if i < 2 else pts[-2]
        branch(P, k, nd, L * shrink * rnd.uniform(.8, 1.15), rad[-1] * (.78 if n > 2 else .85), depth - 1, rnd, tips, mat, up, wob, split, shrink, max(seg - 2, 3), taper, max(steps - 1, 2))


def roots(P, r0, n, rnd):
    for i in range(n):
        a = i / n * 6.28 + rnd.uniform(-.3, .3)
        c, s_ = math.cos(a), math.sin(a)
        P.add(tube([(c * r0 * .3, .42, s_ * r0 * .3), (c * r0 * 1.0, .12, s_ * r0 * 1.0), (c * r0 * 2.1, -.08, s_ * r0 * 2.1)], [r0 * .55, r0 * .42, r0 * .1], S(7, 5), smooth=80), 'bark.bark', .95)


def canopy_color(center, R):
    return lambda p, rnd: np.clip(.45 + .55 * (np.linalg.norm((np.array(p) - center) / R)) ** 1.5 * .9 + .18 * (p[1] - center[1]) / R[1] * .5, .4, 1.05)


def broadleaf(i):
    """Cherry or maple: the game picks the leaves."""
    def fn(P):
        rnd = random.Random(500 + i)
        tips = []
        P.add(tube([(0, -.1, 0), (.03, .35, 0), (.10 * (i - 1), 1.1, .06), (.16 * (i - 1), 2.05, .1)], [.36, .27, .23, .20], S(12, 7), cap=False, smooth=80), 'bark.bark', 1., 0)
        roots(P, .34, S(6, 4), rnd)
        top = np.array([.16 * (i - 1), 2.0, .1])
        n = 5
        for k in range(n):
            a = k / n * 6.283 + rnd.uniform(-.3, .3)
            branch(P, top - np.array([0, rnd.uniform(0, .5), 0]), (math.cos(a), rnd.uniform(.5, 1.1), math.sin(a)), rnd.uniform(1.0, 1.35), .125, S(2, 1), rnd, tips, up=.12, split=(2, 3), shrink=.72, seg=7)
        branch(P, top, (.1, 1, 0), 1.2, .13, S(2, 1), rnd, tips, up=.3, seg=7)
        c, R = np.array([0, 3.5, 0]), np.array([2.7, 1.7, 2.7])
        shade = canopy_color(c, R)
        want = S(210, 90)
        k = 0
        while k < want:
            p, d, _ = tips[k % len(tips)]
            q = p + np.array([rnd.gauss(0, .38), rnd.gauss(0, .26), rnd.gauss(0, .38)]) * (1 if k >= len(tips) else .2)
            e = (q - c) / R
            if np.linalg.norm(e) > 1.15: q = c + e / np.linalg.norm(e) * R * 1.05
            ax = (q - c) * np.array([1, .5, 1]) + np.array([rnd.gauss(0, .9), rnd.gauss(.2, .6), rnd.gauss(0, .9)])
            card(P, q - ax / np.linalg.norm(ax) * .3, rnd.uniform(.85, 1.25) * S(1, 1.45), ax, (rnd.gauss(0, 1), rnd.gauss(.8, .6), rnd.gauss(0, 1)), 'leaf.leaf', c - np.array([0, .8, 0]), float(shade(q, rnd)))
            k += 1
    return fn


def pine(i):
    """Japanese black pine: a leaning, twisting trunk and flat clouds of needles."""
    def fn(P):
        rnd = random.Random(600 + i)
        lean = (-.5, .35, .7)[i]
        pts, rad = [], []
        n = 9
        for k in range(n):
            t = k / (n - 1)
            pts.append(np.array([lean * math.sin(t * 2.6) * .9 + .16 * math.sin(t * 9 + i), -.1 + 5.0 * t, .3 * math.sin(t * 5 + i * 2)])); rad.append(.30 * (1 - t) ** .75 + .035)
        P.add(tube(pts, rad, S(12, 7), cap=False, smooth=80), 'bark.bark', 1., 0)
        roots(P, .30, S(6, 4), rnd)
        clouds = S(9, 7)
        for k in range(clouds):
            t = .42 + .58 * k / (clouds - 1)
            j = t * (n - 1); a0 = pts[int(j)] + (pts[min(int(j) + 1, n - 1)] - pts[int(j)]) * (j % 1)
            ang = k * 2.4 + i
            reach = (1 - t) * 2.1 + .35 if k < clouds - 1 else .05
            e = a0 + np.array([math.cos(ang) * reach, .22 + rnd.uniform(-.1, .2), math.sin(ang) * reach])
            mid = (a0 + e) / 2 + np.array([0, -.12, 0])
            P.add(tube([a0, mid, e], [.10 * (1.2 - t), .07 * (1.25 - t), .025], S(7, 4), cap=False, smooth=80), 'bark.bark', .9, 0)
            R = (.75 + (1 - t) * 1.0)
            m = S(24, 10)
            for q in range(m):  # A shallow dome of upswept needle tufts.
                rr = math.sqrt((q + .5) / m) * R; aa = q * 2.39996
                p = e + np.array([math.cos(aa) * rr, .30 * (1 - (rr / R) ** 2) - .06, math.sin(aa) * rr * .85])
                out = np.array([math.cos(aa), 0, math.sin(aa)])
                ax = out * (.35 + 1.1 * rr / R) + np.array([rnd.gauss(0, .25), .75, rnd.gauss(0, .25)])
                card(P, p - np.array([0, .12, 0]), rnd.uniform(.55, .8) * S(1, 1.5), ax, np.cross(ax, (rnd.gauss(0, 1), 0, rnd.gauss(0, 1))), 'leaf.needle', e - np.array([0, R * .7, 0]), .62 + .4 * (rr / R) * .6 + .12, bend=.06, lift=.6)
    return fn


def fir(i):
    """Tall cedar with drooping boughs."""
    def fn(P):
        rnd = random.Random(700 + i)
        P.add(tube([(0, -.1, 0), (0, .4, 0), (.05, 3.5, 0), (0, 7.2, 0)], [.30, .21, .13, .02], S(10, 6), cap=False, smooth=80), 'bark.bark', .9, 0)
        roots(P, .24, S(5, 4), rnd)
        rows = S(17, 9)
        for k in range(rows):
            t = k / (rows - 1)
            y = 1.15 + 5.75 * t ** .92
            R = 2.15 * (1 - t) ** .85 + .22
            m = max(4, int(S(9, 7) * (1 - t * .55)))
            for q in range(m):
                a = q / m * 6.283 + k * .9 + rnd.uniform(-.2, .2)
                out = np.array([math.cos(a), 0, math.sin(a)])
                L = R * rnd.uniform(.85, 1.12)
                ax = out + np.array([0, -.28 - .25 * (1 - t) + .55 * t, 0])
                card(P, np.array([0, y, 0]) + out * .06, L, ax, (0, 1, 0), 'leaf.fir', np.array([0, y - 1.2, 0]), .72 + .28 * rnd.random(), bend=.16, asp=.82 if L > .8 else .9, lift=.3)
    return fn


def bare(i):
    def fn(P):
        rnd = random.Random(800 + i)
        tips = []
        P.add(tube([(0, -.1, 0), (.02, .4, 0), (.12 * (i * 2 - 1), 1.5, .08), (.22 * (i * 2 - 1), 2.5, 0)], [.36, .24, .19, .15], S(10, 6), cap=False, smooth=80), 'bark.bark', 1., 0)
        roots(P, .32, S(6, 4), rnd)
        top = np.array([.22 * (i * 2 - 1), 2.45, 0])
        for k in range(4): branch(P, top - np.array([0, k * .32, 0]), (math.cos(k * 1.7 + i), rnd.uniform(.5, 1.2), math.sin(k * 1.7 + i)), rnd.uniform(1.0, 1.4), .10, S(3, 2), rnd, tips, up=.12, wob=.3, split=(2, 2), shrink=.72, seg=6)
    return fn


def bush(i):
    def fn(P):
        rnd = random.Random(900 + i)
        c = np.array([0, .25, 0])
        for k in range(S(5, 3)): P.add(tube([(0, 0, 0), (rnd.gauss(0, .15), .3, rnd.gauss(0, .15)), (rnd.gauss(0, .4), .6, rnd.gauss(0, .4))], [.03, .02, .006], 4, cap=False), 'bark.bark')
        for k in range(S(46, 20)):
            d = np.array([rnd.gauss(0, 1), abs(rnd.gauss(.35, .6)), rnd.gauss(0, 1)]); d /= np.linalg.norm(d)
            q = c + d * np.array([.62, .5, .62]) * rnd.uniform(.45, 1)
            card(P, q - d * .2, rnd.uniform(.42, .62) * S(1, 1.45), d + np.array([rnd.gauss(0, .5), .3, rnd.gauss(0, .5)]), (rnd.gauss(0, 1), 1, rnd.gauss(0, 1)), 'leaf.bush', c - np.array([0, .3, 0]), .55 + .45 * np.linalg.norm((q - c) / .6))
    return fn


for _i in range(3):
    PACKS.setdefault('trees', []).append((f'broadleaf_{_i}', broadleaf(_i), dict(ao_dist=.8)))
    PACKS['trees'].append((f'pine_{_i}', pine(_i), dict(ao_dist=.8)))
for _i in range(2):
    PACKS['trees'].append((f'fir_{_i}', fir(_i), dict(ao_dist=.8)))
    PACKS['trees'].append((f'bare_{_i}', bare(_i), dict(ao_dist=.8)))
    PACKS['trees'].append((f'bush_{_i}', bush(_i), dict(ao_dist=.4)))


@piece('trees', ao_rays=0)
def bamboo_leaves(P):
    """The leafy crown of a 1 m tall bamboo stalk: the game stretches y."""
    rnd = P.r
    for k in range(S(15, 7)):
        t = .42 + .58 * (k + .5) / S(15, 7); a = k * 2.4
        out = np.array([math.cos(a), 0, math.sin(a)])
        card(P, out * .05 + np.array([0, t, 0]), rnd.uniform(1.1, 1.6) * S(1, 1.4), out + np.array([0, .35, 0]), (0, 1, 0), 'leaf.bamboo', (0, t - .6, 0), rnd.uniform(.75, 1.05), bend=.25)


# ------------------------------------------------------------------ breakable props
@piece('props')
def crate(P):
    s = .95
    for a in ((0, 0), (0, 90), (0, 180), (0, 270)):
        for i in range(4): P.add(bx(s / 4 - .008, s - .06, .04, -s / 2 + (i + .5) * s / 4, s / 2, s / 2 - .03, grain=1).r(0, a[1], 0), 'planks.wood', P.r.uniform(.82, 1.12))
        for y in (.07, .88): P.add(bx(1.0, .12, .05, 0, y, .475).r(0, a[1], 0), 'beam.dark')
        for x in (-.44, .44): P.add(bx(.1, .92, .05, x, .475, .476).r(0, a[1], 0), 'beam.dark')
        P.add(bx(.1, 1.02, .04, 0, .475, .468, rz=45).r(0, a[1], 0), 'beam.dark', .9)
        for x in (-.44, .44):
            for y in (.07, .88): P.add(ball(.016, 6, 4).t(x, y, .503).r(0, a[1], 0), 'iron.iron')
    for i in range(4): P.add(bx(s / 4 - .008, .04, s, -s / 2 + (i + .5) * s / 4, .935, 0), 'planks.wood', P.r.uniform(.82, 1.12))


def _barrel(P, slot):
    pr = [(0, .02), (.33, .02), (.355, 0), (.42, .25), (.445, .55), (.42, .85), (.355, 1.1), (.325, 1.1), (.325, 1.05), (0, 1.05)]
    P.add(lathe(pr, S(22, 12), 35), 'planks.' + slot)
    for y, r_ in ((.14, .398), (.32, .431), (.78, .431), (.96, .398)): P.add(lathe([(r_ - .01, -.03), (r_ + .012, -.026), (r_ + .012, .026), (r_ - .01, .03)], S(22, 12), 35).t(0, y, 0), 'rope.hoop' if slot == 'wood' else 'iron.iron')


@piece('props')
def barrel(P): _barrel(P, 'wood')


@piece('props')
def barrel_powder(P):
    _barrel(P, 'red')
    P.add(tube([(0, 1.05, 0), (.03, 1.2, .02), (.12, 1.3, .04), (.2, 1.28, .05)], .014, 6), 'rope.rope')
    P.add(sheet(lambda u, v: (math.sin((u - .5) * .75) * .452, .72 - .34 * v, math.cos((u - .5) * .75) * .452), 6, 2), 'washi.mark')


@piece('props')
def pot(P):
    P.add(lathe([(0, 0), (.17, 0), (.27, .12), (.345, .3), (.33, .48), (.23, .64), (.17, .7), (.195, .78), (.185, .8), (.15, .79), (.13, .7), (.15, .6), (0, .55)], S(24, 12), 60), 'granite.clay')
    for y, r_ in ((.40, .345), (.43, .342)): P.add(lathe([(r_ - .01, -.008), (r_ + .006, 0), (r_ - .01, .008)], S(24, 12)).t(0, y, 0), 'granite.clay', .6)
    P.add(tube([(math.sin(t) * .2, .665, math.cos(t) * .2) for t in np.linspace(0, 6.283, 14)], .015, 5), 'rope.rope')


@piece('props')
def lantern_stand(P):
    P.add(bx(.09, 2.4, .09, 0, 1.2, -.12), 'beam.dark'); P.add(bx(.34, .06, .34, 0, .03, -.05), 'beam.dark'); P.add(bx(.08, .08, .5, 0, 2.32, .05), 'beam.dark')
    for s in (-1, 1): P.add(box(.05, .42, .05, .008).r(0, 0, s * 32).t(s * .12, .22, -.12), 'beam.dark')


@piece('props')
def dummy(P):
    P.add(cyl(.065, .06, 1.95, S(9, 6)), 'beam.dark')
    P.add(lathe([(0, .72), (.2, .74), (.25, .95), (.235, 1.2), (.26, 1.4), (.2, 1.52), (.08, 1.56), (0, 1.56)], S(18, 9), 60), 'thatch.straw')
    P.add(tube([(-.62, 1.38, 0), (.62, 1.36, 0)], .045, 8), 'beam.dark')
    for s in (-1, 1): P.add(lathe([(0, 0), (.075, .0), (.085, .16), (.07, .34), (0, .34)], S(10, 6), 60).r(0, 0, s * 90).t(s * .56, 1.37, 0), 'thatch.straw')
    P.add(ball(.155, S(14, 8), 9, 1, 1.12, 1).t(0, 1.75, 0), 'rope.straw')
    for y, r_ in ((.86, .235), (1.12, .245), (1.40, .265), (1.62, .10)):
        for q in (0, .035): P.add(tube([(math.sin(t) * r_, y + q, math.cos(t) * r_) for t in np.linspace(0, 6.283, S(16, 9))], .018, 5), 'rope.red')
    for i in range(S(30, 8)):
        a = P.r.random() * 360; P.add(box(.014, .22, .008, 0).r(P.r.uniform(150, 175), 0, 0).t(0, .8, .2).r(0, a, 0), 'thatch.straw', P.r.uniform(.8, 1.2))


@piece('props')
def chest(P):
    P.add(bx(1.0, .5, .62, 0, .27, 0, b=.02), 'planks.lacquer')
    P.add(sheet(lambda u, v: ((v - .5) * -1.02, .52 + .2 * math.sin(u * math.pi), -.33 * math.cos(u * math.pi)), S(12, 6), 1, .03), 'planks.lacquer', 1.1)
    for s in (-1, 1):
        prof = [(-.31, 0)] + [(-.32 * math.cos(a), .19 * math.sin(a)) for a in np.linspace(.1, math.pi - .1, 9)] + [(.31, 0)]
        P.add(extrude(prof[::-1], .03).r(0, 90, 0).t(s * .5, .52, 0), 'planks.lacquer')
    for x in (-.46, 0, .46):
        P.add(bx(.075, .53, .66, x, .27, 0, b=.008), 'steel.gold')
        P.add(sheet(lambda u, v: (x + (v - .5) * -.075, .52 + .222 * math.sin(u * math.pi), -.352 * math.cos(u * math.pi)), S(12, 6), 1, .03), 'steel.gold')
    P.add(bx(.2, .22, .05, 0, .48, .345, b=.012), 'steel.gold'); P.add(cyl(.028, .028, .02, 9).r(90, 0, 0).t(0, .46, .37), 'iron.hole')
    for sx in (-1, 1):
        for z in (-.26, .26): P.add(bx(.1, .08, .1, sx * .43, .03, z), 'steel.gold')


@piece('props')
def shack(P):
    for sz, ry, ww in ((1.1, 0, 2.6), (-1.1, 180, 2.6)):
        for i in range(S(13, 5)):
            if sz > 0 and abs(-ww / 2 + (i + .5) * ww / S(13, 5)) < .45: continue
            P.add(bx(ww / S(13, 5) - .015, 1.85 + P.r.uniform(-.06, .04), .05, -ww / 2 + (i + .5) * ww / S(13, 5), .95, sz, rz=P.r.uniform(-1, 1), grain=1), 'planks.wood', P.r.uniform(.75, 1.1))
    for sx in (-1.3, 1.3):
        for i in range(S(11, 4)): P.add(bx(.05, 1.85, 2.2 / S(11, 4) - .015, sx, .95, -1.1 + (i + .5) * 2.2 / S(11, 4), grain=1), 'planks.wood', P.r.uniform(.75, 1.1))
        for z in (-1.1, 1.1): P.add(bx(.15, 2.0, .15, sx, 1.0, z), 'beam.dark')
        P.add(extrude([(-1.1, 0), (1.1, 0), (0, .68)], .05).r(0, 90, 0).t(sx, 1.88, 0), 'planks.wood')
    P.add(slab(.9, 1.45, .04, 1, 3, 1).t(0, .75, 1.0), 'planks.hole', .5); P.add(bx(1.05, .1, .12, 0, 1.53, 1.12), 'beam.dark')
    gable(P, 3.2, 1.55, 2.68, 1.72, 'planks.roof', .06, .03, rafters=False, under=None)
    for s in (1, -1):
        for i in range(3): P.add(rock(i + 80, 1, 8).s(.13).t(-1 + i, 2.25, s * .75), 'granite.stone')
    P.add(tube([(-1.62, 2.72, 0), (1.62, 2.7, 0)], .07, 7), 'beam.dark')


@piece('props')
def barricade(P):
    for i in range(7):
        s = 1 if i % 2 else -1
        P.add(tube([(-1.8 + i * .6, 0, -s * .62), (-1.8 + i * .6, 2.05, s * .52), (-1.8 + i * .6, 2.35, s * .68)], [.095, .08, .006], S(9, 6), smooth=30), 'bark.wood', P.r.uniform(.85, 1.1))
    for y in (.65, 1.2): P.add(tube([(-2.25, y, 0), (2.25, y + .03, 0)], .085, S(9, 6)), 'bark.wood', .75)
    for i in range(7):
        for y in (.65, 1.2): P.add(tube([(-1.8 + i * .6 + .11 * math.cos(t), y + .11 * math.sin(t) , .1 * math.sin(t * 2)) for t in np.linspace(0, 6.283, 9)], .02, 5), 'rope.rope')


@piece('props')
def rack(P):
    for s in (-1, 1):
        P.add(bx(.1, 1.5, .1, s * .8, .75, 0), 'beam.dark'); P.add(bx(.12, .08, .6, s * .8, .04, 0), 'beam.dark')
    for y in (.5, 1.3): P.add(bx(1.75, .09, .1, 0, y, 0), 'beam.dark')
    for i, x in enumerate((-.5, -.1, .3, .62)):
        if i == 1:
            P.add(tube([(x, .05, .09), (x + .05, 1.8, .05)], .018, 7), 'lacquer.red'); P.add(tube([(x + .05, 1.8, .05), (x + .053, 1.9, .05), (x + .058, 2.12, .05)], [.012, .024, .002], 4, smooth=10), 'steel.steel')
        else:
            P.add(tube([(x, .15, .10), (x + .035, .5, .09), (x + .05, .86, .08)], [.016, .021, .022], 7, flat=.5), 'lacquer.dark' if i % 2 else 'lacquer.red')
            P.add(cyl(.042, .042, .01, 12, 0).t(x + .05, .87, .08), 'steel.gold'); P.add(tube([(x + .05, .88, .08), (x + .065, 1.16, .07)], .017, 7), 'cloth.wrap')


@piece('props')
def koi(P):
    pr = [(.004, .30), (.05, .24), (.078, .10), (.075, -.05), (.05, -.2), (.018, -.33), (.004, -.36)]
    P.add(lathe(pr[::-1], S(12, 8), 80, .8, 1.15).r(90, 0, 0), 'lacquer.fish')
    P.add(sheet(lambda u, v: (.0, .13 * (v - .5) * (.4 + u) * 1.6, -.33 - .17 * u + .06 * abs(v - .5)), 3, 4), 'washi.fin')
    for s in (-1, 1): P.add(sheet(lambda u, v: (s * (.05 + .1 * u), -.02 - .02 * u, .12 - .06 * u - .08 * v), 2, 2), 'washi.fin')
    P.add(sheet(lambda u, v: (0, .07 + .05 * v * math.sin((u + .1) * 2.6), .1 - .26 * u), 4, 1), 'washi.fin')


@piece('props')
def lily(P):
    r = P.r
    for i in range(7):
        a, q, s = r.random() * 6.28, r.uniform(0, 1.7), r.uniform(.22, .42)
        x, z, b = math.cos(a) * q, math.sin(a) * q, r.random() * 6
        P.add(sheet(lambda u, v: (x + math.sin(b - (.15 + u * 5.98)) * s * v, .015 + .02 * v ** 3 + .008 * vnoise((u * 9, v * 2, i)), z + math.cos(b - (.15 + u * 5.98)) * s * v), S(18, 9), 2), 'leather.pad', r.uniform(.8, 1.15))
    for i in range(2):
        x, z = r.uniform(-1, 1), r.uniform(-1, 1)
        for ring, (n, tilt, L) in enumerate(((8, 60, .16), (7, 35, .15), (5, 12, .12))):
            for k in range(n): P.add(ball(.05, 6, 5, .8, L * 10, .3).t(0, L * .5, 0).r(tilt, 0, 0).t(0, .04, .02).r(0, k * 360 / n + ring * 20, 0).t(x, 0, z), 'washi.petal')
        P.add(ball(.03, 7, 5).t(x, .09, z), 'cloth.stamen')


# ------------------------------------------------------------------ build
def build(pack, hq):
    global HQ
    HQ = hq
    reset()
    objs, total = [], 0
    for i, (name, fn, opts) in enumerate(PACKS[pack]):
        P = Piece(name, 31 + i)
        fn(P)
        o = dict(ao_dist=1.6, ao_rays=26 if hq else 18); o.update(opts)
        ob = P.build(**o)
        objs.append(ob); total += P.tris
        print(f'KIT {pack}{"" if hq else " low"} {name}: {P.tris} tris')
    os.makedirs(OUT, exist_ok=True)
    f = os.path.join(OUT, f'kit_{pack}{"" if hq else "_low"}.glb')
    export(f, objs)
    print(f'KIT == {os.path.basename(f)} {total} tris, {os.path.getsize(f) // 1024} KB')
    if hq:  # Keep an editable scene, laid out in a row.
        x = 0
        for ob in objs:
            w = max(ob.dimensions.x, 1); ob.location.x = x + w / 2; x += w + 2
        os.makedirs(SRC, exist_ok=True)
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SRC, f'kit_{pack}.blend'), compress=True)


if __name__ == '__main__':
    names = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for k in names or PACKS:
        for q in (True, False): build(k, q)

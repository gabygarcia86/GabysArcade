"""The ridiculous things. Fronts face -Y (+Z in the game)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_style import *


def sandwich():
    """About 2.6 m across. Top lifts off to reveal the salesman standing on the lettuce."""
    br, cr = m('fabric', 'f0d6a0'), m('fabric', 'b9742f')

    def slab(n, w, z, t, mat, seed=0, amt=.02):
        o = [(x * w, y * w) for x, y in [(1, .72), (.94, .9), (.75, 1), (.3, 1.02), (0, .97), (-.3, 1.02), (-.75, 1), (-.94, .9), (-1, .72), (-.93, .4), (-.92, -.7), (-.8, -.82), (.8, -.82), (.92, -.7), (.93, .4)]]
        s = extrude(n, o, t, (0, 0, z), (90, 0, 0), bevel=min(.06, t * .35), segments=3, mat=mat)
        if amt:
            dent(s, amt, .4, seed=seed)
        return s
    low = [slab('b1', 1.25, .2, .3, cr, 1), slab('b1i', 1.19, .22, .3, br, 2)]
    ham = slab('hm', 1.3, .44, .08, m('skin', 'ef8f96'), 3, .04)
    chz = extrude('ch', [(1.35, 1.2), (-1.35, 1.2), (-1.3, -1.25), (1.3, -1.2)], .05, (0, 0, .53), (90, 0, 0), bevel=.015, mat=m('gloss', 'ffc83a'))
    dent(chz, 0, .4); warp(chz, lambda p: np.column_stack([p[:, 0], p[:, 1], p[:, 2] - .35 * np.clip(np.maximum(np.abs(p[:, 0]), np.abs(p[:, 1])) - 1.02, 0, 1)]))
    tom = [cylinder(f't{i}', .42, .08, (x, y, .62), sides=26, bevel=.02, mat=m('gloss', 'd93a2c')) for i, (x, y) in enumerate([(-.65, .5), (.1, .62), (.75, .45), (-.75, -.4), (.8, -.42)])]
    let = lathe('lt', [(0, 0), (.5, .02), (.9, .0), (1.3, .03), (1.32, .0), (.9, -.04), (0, -.04)], (0, 0, .72), sides=72, mat=m('rubber', '6fbe45'))
    dent(let, 0, .25); warp(let, lambda p: np.column_stack([p[:, 0], p[:, 1] * .95, p[:, 2] + .1 * np.clip(np.hypot(p[:, 0], p[:, 1]) - .7, 0, 1) * np.sin(np.arctan2(p[:, 1], p[:, 0]) * 14) / .6]))
    part(join('Bottom', [*low, ham, chz, *tom, let]), (0, 0, 0))
    top = [slab('b2', 1.25, 1.0, .34, cr, 4), slab('b2i', 1.2, .9, .2, br, 5)]
    warp(top[0], lambda p: np.column_stack([p[:, 0], p[:, 1], p[:, 2] + .16 * np.clip(1 - (p[:, 0] / 1.3) ** 2 - (p[:, 1] / 1.3) ** 2, 0, 1) * (p[:, 2] > 1.0)]))
    pick = [cylinder('pk', .025, 1.1, (.0, 0, 1.6), sides=10, mat=m('wood', 'e0c08e')), sphere('ol', (.12, .12, .15), (0, 0, 2.0), sides=18, mat=m('gloss', '7f9a3a')), sphere('pm', .045, (0, 0, 2.15), sides=12, mat=m('gloss', 'd2342c'))]
    part(join('Top', [*top, *pick]), (0, 1.15, .85))


def banana():
    y, d = m('rubber', 'ffdc3a'), m('rubber', '6b4a1a')
    P = [cylinder('st', .012, .05, (0, 0, .085), (0, 10, 0), sides=8, mat=d)]
    for i in range(4):
        a = math.radians(i * 90 + 20)
        s = extrude(f's{i}', [(-.028, 0), (.028, 0), (.03, .09), (.018, .17), (0, .2), (-.018, .17), (-.03, .09)], .008, (0, 0, 0), bevel=.003, mat=y)
        dent(s, 0, .12); ca, sa = math.cos(a), math.sin(a)

        def lay(p, ca=ca, sa=sa):
            u = p[:, 2]; r = .008 + u * .95; z = .075 * np.clip(1 - u / .12, 0, 1) ** 1.5 + .008 + .018 * np.clip((u - .14) / .06, 0, 1) + p[:, 1]
            return np.column_stack([ca * r - sa * p[:, 0], sa * r + ca * p[:, 0], z])
        warp(s, lay); P.append(s)
    part(join('Peel', P), (0, 0, 0))


def paper_plane():
    """Nose toward -Y."""
    w, w2 = m('paper', 'fbfbf8'), m('paper', 'dfe4ea')
    L = extrude('l', [(0, 0), (.1, .26), (.012, .26)], .003, (0, -.13, .0), (-90, 0, 0), bevel=0, mat=w)
    R = copy(L, 'r', mirror='x')
    k = extrude('k', [(0, 0), (.26, 0), (.26, -.05)], .003, (0, -.13, 0), (0, 0, 90), bevel=0, mat=w2)
    for o, s in ((L, 1), (R, -1)):
        warp(o, lambda p, s=s: np.column_stack([p[:, 0], -np.abs(p[:, 1] + .13) * np.sign(p[:, 1] + .131) - .13 if False else p[:, 1], p[:, 2] + np.abs(p[:, 0]) * .18]))
    part(join('Plane', [L, R, k]), (0, 0, 0))


def balloon():
    c = m('gloss', 'e8455a', 'Balloon')
    b = lathe('b', [(0, .0), (.02, .012), (.06, .05), (.125, .14), (.15, .24), (.135, .32), (.08, .37), (0, .385)], sides=24, mat=c)
    k = lathe('k', [(0, .01), (.012, .005), (.022, -.02), (0, -.018)], sides=12, mat=c)
    s = tube('s', [(0, 0, -.02), (.012, 0, -.2), (-.012, 0, -.42), (.008, 0, -.65)], .002, sides=4, mat=m('fabric', 'f1f1ee'))
    part(join('Balloon', [b, k, s]), (0, 0, 0))


def cake():
    """A 2 m tall birthday cake."""
    P = []
    cols = [('f7a8c4', 'ffffff'), ('fff3e0', 'f7a8c4'), ('9fd8f0', 'ffffff')]
    z = .08
    P.append(cylinder('pl', 1.15, .08, (0, 0, .04), sides=48, bevel=.02, mat=m('metal', 'd9b45a')))
    for i, (r, h) in enumerate([(.98, .62), (.7, .54), (.42, .46)]):
        c, ic = cols[i]
        P.append(cylinder(f'c{i}', r, h, (0, 0, z + h / 2), sides=48, bevel=.05, mat=m('gloss', c)))
        n = int(r * 26)
        for k in range(n):
            a = k * 2 * math.pi / n
            P.append(sphere(f'd{i}{k}', (.075, .075, .06), (math.cos(a) * r, math.sin(a) * r, z + .05), sides=10, mat=m('gloss', ic)))
            P.append(sphere(f'i{i}{k}', (.07, .07, .07 + .05 * (k % 3)), (math.cos(a) * (r - .015), math.sin(a) * (r - .015), z + h - .05 - .03 * (k % 3)), sides=10, mat=m('gloss', ic)))
        z += h
    sp = ['e94f37', 'f6c445', '3f88c5', '44bba4']
    r = np.random.default_rng(3)
    for k in range(60):
        a, zz = r.uniform(0, 6.28), r.uniform(.25, .5); P.append(rbox(f's{k}', (.05, .018, .018), (math.cos(a) * .985, math.sin(a) * .985, zz), (0, r.uniform(0, 90), math.degrees(a) + 90), r=.006, mat=m('gloss', sp[k % 4])))
    part(join('Cake', P), (0, 0, 0))
    cn = []
    for k in range(6):
        a = k * math.pi / 3; x, y = math.cos(a) * .27, math.sin(a) * .27
        cn += [cylinder(f'cn{k}', .025, .3, (x, y, z + .15), sides=12, mat=m('gloss', sp[k % 4])), sphere(f'fl{k}', (.025, .025, .05), (x, y, z + .35), sides=10, mat=m('glow', 'ffb52e'))]
    part(join('Candles', cn), (0, 0, z))


def inflatable_chair():
    c, s = m('gloss', 'ff5fa2', 'Vinyl'), m('gloss', 'ffd0e4')
    P = []
    for i in range(4):
        P.append(rbox(f's{i}', (.78, .24, .34), (0, -.36 + i * .22, .3), r=.11, seg=4, mat=c))
    for i in range(4):
        P.append(rbox(f'b{i}', (.24, .3, .85), (-.36 + i * .24, .52, .72), (-10, 0, 0), r=.115, seg=4, mat=c))
    P += [tube(f'a{x}', [(x * .54, -.5, .42), (x * .56, .1, .46), (x * .54, .5, .5)], [.15, .17, .16], sides=16, mat=c) for x in (1, -1)] + [sphere(f'e{x}', .15, (x * .54, -.5, .42), sides=16, mat=c) for x in (1, -1)]
    P += [cylinder('v', .03, .05, (.3, -.5, .3), (90, 0, 0), sides=12, mat=s)]
    part(join('Chair', P), (0, 0, 0))


def inflatable_flamingo():
    p, w = m('gloss', 'ff7fae', 'Vinyl'), m('gloss', 'ffffff')
    r = ring('r', .62, .25, (0, 0, .25), sides=36, tube_sides=16, mat=p)
    n = tube('n', [(0, -.6, .35), (0, -.86, .75), (0, -.8, 1.15), (0, -.6, 1.4), (0, -.72, 1.62), (0, -.95, 1.6)], [.17, .15, .13, .13, .14, .13], sides=16, mat=p)
    h = sphere('h', (.16, .2, .17), (0, -.92, 1.6), sides=20, mat=p)
    bk = [cylinder('bk', .09, .2, (0, -1.15, 1.54), (110, 0, 0), r2=.06, sides=16, mat=w), cylinder('bt', .062, .12, (0, -1.27, 1.48), (130, 0, 0), r2=.02, sides=16, mat=m('gloss', '1b1d21'))]
    e = [sphere(f'e{s}', (.015, .03, .035), (s * .145, -.99, 1.65), sides=12, mat=m('gloss', '111114')) for s in (1, -1)]
    t = sphere('t', (.2, .2, .28), (0, .82, .5), (-30, 0, 0), sides=18, mat=p)
    part(join('Float', [r, n, h, *bk, *e, t]), (0, 0, 0))


def poop():
    c = m('gloss', '8a5a34', 'Swirl')
    b = lathe('b', [(0, 0), (.2, 0), (.26, .04), (.27, .1), (.23, .16), (.2, .17), (.225, .21), (.215, .27), (.17, .31), (.145, .315), (.16, .35), (.14, .41), (.09, .46), (.05, .52), (.035, .56), (0, .565)], sides=36, mat=c)
    warp(b, lambda p: np.column_stack([p[:, 0] + np.clip(p[:, 2] - .44, 0, 1) * .5, p[:, 1], p[:, 2] + .02 * np.sin(np.arctan2(p[:, 1], p[:, 0])) * (p[:, 2] > .02)]))
    P = [b]
    for s in (1, -1):
        P += [sphere(f'w{s}', (.05, .03, .06), (s * .062, -.195, .25), sides=16, mat=m('gloss', 'ffffff')), sphere(f'p{s}', (.024, .016, .03), (s * .058, -.222, .25), sides=12, mat=m('gloss', '111114'))]
    P.append(tube('sm', [(-.09, -.245, .13), (-.05, -.262, .095), (0, -.268, .083), (.05, -.262, .095), (.09, -.245, .13)], .012, sides=8, mat=m('gloss', '3a1d10')))
    part(join('Poop', P), (0, 0, 0))


def disco_ball():
    n = 14; P = []
    P.append(sphere('c', .29, (0, 0, 0), sides=24, mat=m('metal', '5a5f68')))
    tiles = []
    for i in range(1, n):
        ph = math.pi * i / n; k = max(4, int(28 * math.sin(ph)))
        for j in range(k):
            th = 2 * math.pi * j / k
            t = box(f't{i}_{j}', (.055, .055, .012), (.3 * math.sin(ph) * math.cos(th), .3 * math.sin(ph) * math.sin(th), .3 * math.cos(ph)), (0, math.degrees(ph), math.degrees(th)), bevel=0, mat=m('metal', ('eef3f8', 'cfd8e4', 'ffffff')[(i + j) % 3]))
            tiles.append(t)
    P += tiles + [cylinder('r', .012, .5, (0, 0, .54), sides=8, mat=m('metal', '9aa0a8')), cylinder('cp', .05, .05, (0, 0, .31), sides=14, mat=m('metal', '9aa0a8'))]
    part(join('Ball', P), (0, 0, 0))


def hamster_wheel():
    """Axis along X; 2.4 m tall. Wheel turns about (0,0,1.25)."""
    me, rd = m('metal', 'a9b0ba'), m('gloss', 'e8663a')
    W = []
    for s in (1, -1):
        W.append(ring(f'r{s}', 1.1, .035, (s * .42, 0, 1.25), (0, 90, 0), sides=44, tube_sides=8, mat=rd))
        W += [tube(f'sp{s}{i}', [(s * .42, math.cos(a) * .06, 1.25 + math.sin(a) * .06), (s * .42, math.cos(a) * 1.1, 1.25 + math.sin(a) * 1.1)], .014, sides=6, mat=me) for i, a in enumerate([k * math.pi / 3 for k in range(6)])] if s == -1 else []
    for i in range(36):
        a = i * 2 * math.pi / 36
        W.append(rbox(f'b{i}', (.84, .1, .02), (0, math.cos(a) * 1.1, 1.25 + math.sin(a) * 1.1), (math.degrees(a) + 90, 0, 0), r=.005, mat=me if i % 6 else rd))
    W.append(cylinder('hb', .08, .12, (-.45, 0, 1.25), (0, 90, 0), sides=18, mat=rd))
    part(join('Wheel', W), (0, 0, 1.25))
    S = [tube('a1', [(-.56, -.75, .03), (-.56, 0, 1.25), (-.56, .75, .03)], .035, sides=10, mat=m('metal', '3a3f47')), tube('a2', [(-.56, -.8, .03), (-.56, .8, .03)], .03, sides=8, mat=m('metal', '3a3f47')), cylinder('ax', .04, .16, (-.5, 0, 1.25), (0, 90, 0), sides=14, mat=m('metal', '3a3f47'))]
    S += [rbox(f'f{s}', (1.2, .1, .05), (0, s * .7, .025), r=.012, mat=m('metal', '3a3f47')) for s in (1, -1)]
    part(join('Stand', S), (0, 0, 0))


def treadmill():
    d, g = m('plastic', '24272d'), m('metal', '8a9099')
    P = [rbox('b', (.8, 1.7, .16), (0, .1, .1), r=.03, seg=2, mat=d), rbox('bl', (.5, 1.5, .02), (0, .12, .185), r=.004, mat=m('rubber', '101113'))] + [rbox(f'r{s}', (.09, 1.5, .04), (s * .32, .12, .2), r=.012, mat=g) for s in (1, -1)]
    P += [tube(f'p{s}', [(s * .37, -.62, .15), (s * .37, -.74, 1.2), (s * .37, -.35, 1.14)], .028, sides=10, mat=g) for s in (1, -1)] + [rbox('c', (.8, .1, .34), (0, -.76, 1.28), (24, 0, 0), r=.03, seg=3, mat=d), rbox('s', (.36, .01, .18), (0, -.705, 1.29), (24, 0, 0), r=.004, mat=m('glow', '58e0ff'))]
    part(join('Treadmill', P), (0, 0, 0))


def dumbbells():
    P = []
    for i in range(3):
        z = .09 + (i % 1); y = -.2 + i * .2; R = .07 + i * .01
        P += [cylinder(f'b{i}', .016, .3, (0, y, R), (0, 90, 0), sides=12, mat=m('metal', 'c3c8ce'))] + [cylinder(f'h{i}{s}', R, .09, (s * .15, y, R), (0, 90, 0), sides=8, bevel=.012, mat=m('rubber', ('e8663a', '3f88c5', '44bba4')[i])) for s in (1, -1)]
    part(join('Weights', P), (0, 0, 0))


def fan_giant():
    """Blades turn about Y through (0,0,1.5)."""
    me, d = m('metal', '8a9099'), m('metal', '3a3f47')
    P = [ring('r', 1.3, .07, (0, 0, 1.5), (90, 0, 0), sides=48, tube_sides=10, mat=m('gloss', 'e0a030')), rbox('b', (1.8, .9, .12), (0, .1, .06), r=.03, mat=d), cylinder('mt', .22, .5, (0, .3, 1.5), (90, 0, 0), sides=24, bevel=.04, mat=d)] + [tube(f's{s}', [(s * .7, .1, .1), (s * 1.0, .05, .65)], .05, sides=10, mat=d) for s in (1, -1)]
    P += [ring(f'g{i}', .35 + i * .31, .01, (0, -.16, 1.5), (90, 0, 0), sides=40, tube_sides=5, mat=me) for i in range(3)] + [tube(f'w{i}', [(0, -.17, 1.5), (math.cos(a) * 1.3, -.1, 1.5 + math.sin(a) * 1.3)], .01, sides=5, mat=me) for i, a in enumerate([k * math.pi / 8 for k in range(16)])]
    P += [tube('bk', [(0, .3, .12), (0, .32, 1.35)], .07, sides=12, mat=d)]
    part(join('Cage', P), (0, 0, 0))
    B = [cylinder('h', .17, .14, (0, -.03, 1.5), (90, 0, 0), sides=24, bevel=.04, mat=d)]
    for i in range(5):
        b = extrude(f'b{i}', [(-.1, .12), (.1, .12), (.3, .9), (.22, 1.14), (-.12, 1.16), (-.2, .9)], .025, (0, 0, 0), (0, 0, 0), bevel=.008, mat=me)
        dent(b, 0, .3); a = i * 2 * math.pi / 5

        def tw(p, a=a):
            y = p[:, 1] + p[:, 0] * .5
            return np.column_stack([p[:, 0] * math.cos(a) + p[:, 2] * math.sin(a), y - .02, 1.5 - p[:, 0] * math.sin(a) + p[:, 2] * math.cos(a)])
        warp(b, tw); B.append(b)
    part(join('Blades', B), (0, 0, 1.5))


def coffee_machine():
    """2.4 m tall, with a face of dials, and very much out of order."""
    r, me, d = m('gloss', 'b3262c'), m('metal', 'c3c8ce'), m('plastic', '1f2227')
    P = [rbox('b', (2.0, 1.2, .5), (0, 0, .25), r=.08, seg=3, mat=r), rbox('bk', (2.0, .6, 1.5), (0, .3, 1.2), r=.08, seg=3, mat=r), rbox('t', (2.1, 1.3, .6), (0, 0, 2.1), r=.14, seg=4, mat=r), rbox('gr', (1.5, .9, .05), (0, -.08, .52), r=.01, mat=d), rbox('pl', (1.6, .03, .36), (0, -.65, 2.12), r=.012, mat=me)]
    P += [cylinder(f'n{s}', .11, .24, (s * .42, -.2, 1.72), sides=20, bevel=.02, mat=me) for s in (1, -1)] + [tube(f'sp{s}', [(s * .42, -.2, 1.62), (s * .42, -.26, 1.5)], .05, sides=12, mat=me) for s in (1, -1)]
    P += [cylinder(f'g{s}', .15, .05, (s * .45, -.66, 2.14), (90, 0, 0), sides=28, mat=m('paper', 'fbfaf5')) for s in (1, -1)] + [ring(f'gr{s}', .15, .02, (s * .45, -.69, 2.14), (90, 0, 0), sides=28, mat=d) for s in (1, -1)] + [cylinder(f'gp{s}', .055, .02, (s * .45 + .03, -.69, 2.14), (90, 0, 0), sides=18, mat=m('gloss', '111114')) for s in (1, -1)]
    P += [rbox('mw', (.5, .02, .08), (0, -.67, 2.02), r=.008, mat=m('gloss', '5a1520')), rbox('lg', (.3, .02, .08), (0, -.67, 2.25), r=.008, mat=m('glow', 'ff6a3a'))]
    P += [lathe('hp', [(.32, 2.4), (.5, 2.85), (.52, 2.88), (.46, 2.86), (.28, 2.42), (.32, 2.4)], sides=28, mat=m('metal', '9aa0a8')), tube('st', [(.95, -.2, 1.9), (1.15, -.35, 1.7), (1.15, -.4, 1.1)], .035, sides=10, mat=me)]
    part(join('Body', P), (0, 0, 0)); empty('SpoutL', (.42, -.28, 1.45)); empty('SpoutR', (-.42, -.28, 1.45))


def janitor_cart():
    y, g, d = m('plastic', 'f2c230'), m('metal', '8a9099'), m('plastic', '3a3f47')
    P = [rbox('b', (.5, 1.1, .08), (0, 0, .2), r=.02, mat=d), rbox('sh', (.5, .6, .05), (0, .22, .75), r=.012, mat=d)] + [tube(f'p{x}{v}', [(x * .23, v, .2), (x * .23, v, 1.0)], .018, sides=8, mat=g) for x in (1, -1) for v in (-.05, .52)]
    bag = blob('bg', [ball((0, .75, .55), (.24, .2, .34)), ball((0, .74, .82), (.21, .17, .08))], res=.03, mat=m('fabric', 'e7b93a'))
    P += [bag, tube('hn', [(-.23, .52, 1.0), (-.23, .72, 1.05), (.23, .72, 1.05), (.23, .52, 1.0)], .018, sides=8, mat=g), lathe('bk', [(0, .24), (.17, .24), (.2, .52), (.215, .53), (.19, .53), (.16, .28), (0, .28)], (0, -.32, 0), sides=24, mat=y), cylinder('wt', .18, .01, (0, -.32, .44), sides=24, mat=m('gloss', '6a8f86'))]
    P += [tube('mp', [(.05, -.3, .4), (.12, -.28, 1.65)], .014, sides=8, mat=m('wood', 'd2a468')), blob('mh', [ball((.045, -.3, .42), (.11, .1, .12))], res=.03, mat=m('fabric', 'e9e4d8'))]
    P += [cylinder(f's{i}', .04, .2, (-.12 + i * .12, .3, .88), sides=14, bevel=.008, mat=m('plastic', c)) for i, c in enumerate(('58b0e8', '7fd06a', 'e86a8a'))] + [cylinder(f'w{x}{v}', .07, .04, (x * .22, v, .07), (0, 90, 0), sides=16, bevel=.008, mat=d) for x in (1, -1) for v in (-.45, .45)]
    part(join('Cart', P), (0, 0, 0))


def toy_robot():
    r, g, y = m('gloss', '3f88c5'), m('metal', 'a9b0ba'), m('gloss', 'f6c445')
    P = [rbox('b', (.2, .14, .2), (0, 0, .24), r=.02, seg=2, mat=r), rbox('p', (.13, .01, .1), (0, -.072, .25), r=.004, mat=g), rbox('h', (.15, .12, .12), (0, 0, .42), r=.02, seg=2, mat=g), cylinder('a', .006, .07, (0, 0, .51), mat=g), sphere('t', .016, (0, 0, .55), mat=m('glow', 'ff5a4a'))]
    P += [sphere(f'e{s}', .02, (s * .035, -.058, .43), mat=m('glow', '7fffd0')) for s in (1, -1)] + [rbox(f'l{s}', (.06, .08, .14), (s * .055, 0, .07), r=.012, mat=y) for s in (1, -1)] + [tube(f'm{s}', [(s * .1, 0, .31), (s * .155, 0, .27), (s * .155, -.07, .2)], .018, sides=8, mat=g) for s in (1, -1)] + [cylinder(f'd{i}', .012, .01, (-.04 + i * .04, -.08, .25), (90, 0, 0), sides=12, mat=m('gloss', c)) for i, c in enumerate(('e94f37', 'f6c445', '44bba4'))]
    part(join('Robot', P), (0, 0, 0))


def toy_blocks():
    cs = ('e94f37', '3f88c5', 'f6c445', '44bba4', 'b46ae0')
    P = [rbox(f'b{i}', (.14, .14, .14), at, (0, 0, rz), r=.012, seg=2, mat=m('wood', cs[i % 5])) for i, (at, rz) in enumerate([((-.16, 0, .07), 8), ((.02, .03, .07), -12), ((.2, -.04, .07), 20), ((-.07, .01, .21), 25), ((.1, 0, .21), -5), ((.02, 0, .35), 12)])]
    part(join('Blocks', P), (0, 0, 0))


def toy_train():
    P = []
    for i, c in enumerate(('d2342c', '3f88c5', '44bba4')):
        y = i * .3
        P += [rbox(f'b{i}', (.14, .24, .05), (0, y, .065), r=.01, mat=m('wood', '5b3c26'))] + [cylinder(f'w{i}{s}{v}', .035, .02, (s * .08, y + v * .07, .035), (0, 90, 0), sides=16, bevel=.004, mat=m('gloss', 'f6c445')) for s in (1, -1) for v in (1, -1)]
        if i == 0:
            P += [cylinder('bo', .06, .16, (0, -.03, .15), (90, 0, 0), sides=20, bevel=.01, mat=m('gloss', c)), rbox('cb', (.13, .09, .15), (0, .08, .17), r=.012, mat=m('gloss', c)), cylinder('ch', .018, .08, (0, -.07, .23), r2=.03, sides=14, mat=m('gloss', '22262c')), rbox('rf', (.16, .12, .015), (0, .08, .25), r=.005, mat=m('gloss', '22262c'))]
        else:
            P += [rbox(f'bx{i}', (.13, .22, .1), (0, y, .14), r=.012, mat=m('gloss', c))] + [sphere(f'ld{i}{k}', .04, (-.03 + k * .06, y - .04 + k * .07, .2), sides=10, mat=m('rubber', ('f6c445', 'e07be0')[k])) for k in range(2)]
    part(join('Train', P), (0, 0, 0))


def ice_crystal():
    g, g2 = m('gloss', 'a6e6ff', 'Ice'), m('gloss', 'd8f6ff', 'Ice')
    P = []
    for i, (x, y, h, r, t, a) in enumerate([(0, 0, 1.8, .22, 0, 0), (.25, .1, 1.1, .16, 22, 20), (-.22, .08, 1.3, .17, -18, -15), (.05, -.22, .8, .13, 10, 100), (-.12, .24, .9, .13, -20, 60), (.3, -.15, .55, .1, 32, -40)]):
        P.append(lathe(f'c{i}', [(0, -.1), (r * .8, -.1), (r, h * .7), (0, h)], (x, y, 0), (0, t, a), sides=6, mat=g if i % 2 else g2))
    part(join('Ice', P), (0, 0, 0))


def snowman():
    w = m('fabric', 'f7fbff')
    P = [sphere('a', .42, (0, 0, .38), sides=28, mat=w), sphere('b', .31, (0, 0, .95), sides=26, mat=w), sphere('c', .23, (0, 0, 1.37), sides=24, mat=w), cylinder('n', .035, .22, (0, -.31, 1.37), (96, 0, 0), r2=.003, sides=12, mat=m('rubber', 'f08a2a'))]
    P += [sphere(f'e{s}', .025, (s * .08, -.212, 1.44), sides=10, mat=m('gloss', '15151a')) for s in (1, -1)] + [sphere(f'bt{i}', .025, (0, -.305 - .01 * (i == 1), .86 + i * .1), sides=10, mat=m('gloss', '15151a')) for i in range(3)]
    P += [extrude('tie', [(-.03, 0), (.03, 0), (.06, -.3), (0, -.36), (-.06, -.3)], .015, (0, -.335, 1.16), (4, 0, 0), bevel=.005, mat=m('fabric', '2a66c8'))] + [tube(f'ar{s}', [(s * .28, 0, 1.0), (s * .5, -.05, 1.18), (s * .66, -.05, 1.3)], [.018, .014, .008], sides=6, mat=m('wood', '5b3c26')) for s in (1, -1)]
    part(join('Snowman', P), (0, 0, 0))


def trophy():
    g = m('metal', 'f2c14a')
    P = [rbox('b', (.16, .16, .09), (0, 0, .045), r=.008, mat=m('wood', '5d3620')), lathe('c', [(0, .09), (.05, .09), (.02, .13), (.02, .18), (.06, .21), (.1, .28), (.115, .4), (.12, .41), (.105, .4), (.09, .29), (0, .23)], sides=28, mat=g)] + [tube(f'h{s}', [(s * .105, 0, .38), (s * .165, 0, .37), (s * .155, 0, .29), (s * .085, 0, .25)], .01, sides=8, mat=g) for s in (1, -1)]
    part(join('Trophy', P), (0, 0, 0))


def arcade_cabinet():
    """The star of the last room. Screen and Marquee get canvas textures in the game."""
    b, t, d = m('gloss', '16203c', 'Cabinet'), m('glow', '45e0ff', 'Trim'), m('plastic', '0b0f1a')
    side = [(-.42, 0), (.4, 0), (.4, 1.62), (.34, 1.86), (-.3, 1.86), (-.36, 1.64), (-.27, 1.56), (-.25, 1.14), (-.42, .98), (-.44, .86), (-.36, .8), (-.36, .1)]
    S = []
    for s in (1, -1):
        S.append(extrude(f's{s}', [(y, z) for y, z in side], .045, (s * .36, 0, 0), (0, 0, 90), bevel=.01, segments=2, mat=b))
        out = side + [side[0]]
        S.append(tube(f'tr{s}', [(s * .384, y, z) for y, z in side], .009, sides=6, closed=True, mat=t))
    P = [rbox('fr', (.69, .03, .72), (0, -.345, .45), r=.006, mat=b), rbox('bk', (.69, .03, 1.78), (0, .38, .92), r=.006, mat=b), rbox('tp', (.69, .66, .03), (0, .02, 1.85), r=.006, mat=b), rbox('ft', (.69, .7, .08), (0, .0, .06), r=.006, mat=d),
         rbox('cp', (.69, .36, .035), (0, -.265, 1.03), (14, 0, 0), r=.008, mat=m('plastic', '0e1629')), rbox('cpf', (.69, .03, .16), (0, -.42, .9), r=.008, mat=d),
         rbox('bz', (.69, .03, .56), (0, -.115, 1.36), (-12.5, 0, 0), r=.006, mat=d), rbox('mqb', (.69, .22, .24), (0, -.2, 1.74), r=.008, mat=d), rbox('spk', (.69, .18, .02), (0, -.22, 1.61), r=.004, mat=d)]
    P += [rbox('cd', (.34, .012, .34), (0, -.365, .36), r=.005, mat=d)] + [rbox(f'sl{s}', (.06, .014, .1), (s * .07, -.372, .4), r=.004, mat=m('metal', '9aa0a8')) for s in (1, -1)] + [rbox(f'sg{s}', (.028, .006, .04), (s * .07, -.381, .41), r=.002, mat=m('glow', 'ffc24a')) for s in (1, -1)]
    # controls sit on the slanted panel
    def on(x, v):  # v along the panel, front to back
        a = math.radians(14); return (x, -.265 + v * math.cos(a), 1.05 + v * math.sin(a))
    js = []
    for s in (-1,):
        x, y, z = on(-.2, 0)
        js += [cylinder('jb', .045, .012, (x, y, z + .002), sides=20, mat=m('metal', '3a3f47')), cylinder('js', .009, .1, (x, y, z + .05), sides=10, mat=m('metal', 'c3c8ce')), sphere('jk', .03, (x, y, z + .11), sides=18, mat=m('gloss', 'ff4a5a'))]
    cs = ('ff4a5a', 'ffc24a', '5ff0b2', '45e0ff', 'a283ff', 'ff7fd0')
    for i in range(6):
        x, y, z = on(.06 + (i % 3) * .075, .05 - (i // 3) * .08 + (i % 3) * .012)
        js += [cylinder(f'br{i}', .028, .012, (x, y, z + .002), (14, 0, 0), sides=20, bevel=.003, mat=m('plastic', '22262c')), cylinder(f'bt{i}', .021, .022, (x, y, z + .008), (14, 0, 0), sides=20, bevel=.005, mat=m('glow', cs[i]))]
    part(join('Cabinet', [*S, *P, *js]), (0, 0, 0))
    part(box('Screen', (.58, .006, .46), (0, -.134, 1.36), (-12.5, 0, 0), bevel=0, mat=m('gloss', '0c1016', 'Screen')), (0, 0, 0))
    part(box('Marquee', (.64, .006, .2), (0, -.314, 1.74), bevel=0, mat=m('gloss', '0c1016', 'Marquee')), (0, 0, 0))


MODELS = {k: v for k, v in list(globals().items()) if k in '''sandwich banana paper_plane balloon cake inflatable_chair inflatable_flamingo poop disco_ball hamster_wheel treadmill dumbbells
fan_giant coffee_machine janitor_cart toy_robot toy_blocks toy_train ice_crystal snowman trophy arcade_cabinet'''.split()}
if __name__ == '__main__':
    run(MODELS)

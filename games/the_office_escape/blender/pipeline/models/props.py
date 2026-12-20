"""Small office things. Fronts face -Y (+Z in the game)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_style import *

DK, MD, LT, ME = '1f2227', '4a4f58', 'd9dce0', '9aa0a8'


def monitor():
    """Screen node: the game puts a canvas texture on it."""
    p = m('plastic', DK)
    P = [rbox('b', (.58, .035, .36), (0, 0, .33), r=.012, mat=p), rbox('bk', (.34, .04, .22), (0, .03, .32), r=.018, mat=p), tube('nk', [(0, .05, .3), (0, .06, .16), (0, .02, .02)], [.022, .022, .028], mat=p), rbox('bs', (.24, .18, .014), (0, .01, .007), r=.006, mat=p), box('led', (.012, .004, .004), (.25, -.019, .162), mat=m('glow', '5dff9a'))]
    part(join('Case', P), (0, 0, 0))
    part(box('Screen', (.54, .004, .305), (0, -.0185, .338), bevel=0, mat=m('gloss', '0c1016', 'Screen')), (0, 0, 0))


def crt_retro():
    """The chunky white terminal with a navy bezel from the starting room."""
    wh, nv = m('plastic', 'f1f0ec'), m('plastic', '22345a')
    sh = rbox('sh', (.56, .42, .42), (0, .06, .3), r=.07, seg=5, mat=wh)
    warp(sh, lambda p: np.column_stack([p[:, 0] * (1 - .22 * np.clip((p[:, 1] - .05) / .2, 0, 1)), p[:, 1], .3 + (p[:, 2] - .3) * (1 - .25 * np.clip((p[:, 1] - .05) / .2, 0, 1))]))
    bz = rbox('bz', (.52, .05, .37), (0, -.15, .3), r=.04, seg=4, mat=nv)
    hole = rbox('hl', (.37, .03, .27), (-.04, -.168, .3), r=.03, seg=3, mat=m('gloss', '10151e'))
    kn = [cylinder(f'k{i}', .016, .03, (.205, -.175, .22 + i * .06), (90, 0, 0), sides=14, bevel=.004, mat=m('gloss', c)) for i, c in enumerate(('e9ecf0', '4a78c8', 'c8463c'))]
    dl = [cylinder(f'd{s}', .05, .03, (s * .285, .05, .3), (0, 90, 0), sides=20, bevel=.006, mat=nv) for s in (1, -1)]
    bs = rbox('bs', (.4, .34, .07), (0, .04, .035), r=.02, seg=3, mat=wh)
    part(join('Case', [sh, bz, hole, *kn, *dl, bs]), (0, 0, 0))
    sc = rbox('Screen', (.34, .02, .24), (-.04, -.178, .3), r=.008, mat=m('gloss', '0c1016', 'Screen'))
    part(sc, (0, 0, 0))


def keyboard():
    P = [rbox('b', (.44, .15, .016), (0, 0, .01), (2, 0, 0), r=.005, mat=m('plastic', DK))]
    for r in range(5):
        for c in range(14):
            if r == 0 and 3 <= c <= 8:
                if c == 3:
                    P.append(rbox('sp', (.165, .02, .01), (-.2 + 5.5 * .0307, -.055, .021), r=.003, mat=m('plastic', '3a3f47')))
                continue
            P.append(box(f'k{r}{c}', (.025, .02, .01), (-.2 + c * .0307, -.055 + r * .0265, .021 + r * .001), bevel=.002, mat=m('plastic', '3a3f47')))
    ms = blob('ms', [ball((.31, 0, .014), (.03, .05, .02))], res=.009, mat=m('plastic', DK))
    part(join('Keys', [*P, ms]), (0, 0, 0))


def printer():
    g, d = m('plastic', 'd6d8da'), m('plastic', '34383f')
    P = [rbox('b', (.5, .42, .24), (0, 0, .13), r=.02, seg=3, mat=g), rbox('t', (.46, .36, .05), (0, .02, .27), r=.015, seg=2, mat=d), rbox('tr', (.34, .2, .012), (0, -.28, .1), (6, 0, 0), r=.004, mat=d), rbox('sl', (.36, .02, .03), (0, -.205, .15), r=.004, mat=m('plastic', '15171b')),
         rbox('fd', (.32, .02, .24), (0, .17, .39), (-22, 0, 0), r=.004, mat=d), rbox('pp', (.28, .012, .22), (0, .155, .39), (-22, 0, 0), r=.002, mat=m('paper', 'fbfbf8')), rbox('pn', (.14, .06, .012), (.14, -.17, .293), (24, 0, 0), r=.004, mat=m('gloss', '111418')), box('ld', (.02, .004, .006), (.18, -.2, .295), mat=m('glow', '59ff8c'))]
    P.append(rbox('op', (.22, .2, .004), (0, -.27, .112), (6, 0, 0), r=.001, mat=m('paper', 'fbfbf8')))
    part(join('Body', P), (0, 0, 0))


def photocopier():
    g, d, w = m('plastic', 'd9dbdd'), m('plastic', '3a3f47'), m('plastic', 'f1f2f3')
    P = [rbox('b', (.9, .66, .82), (0, 0, .47), r=.02, seg=2, mat=g), rbox('t', (.96, .7, .1), (0, 0, .93), r=.025, seg=3, mat=w), rbox('ft', (.84, .6, .06), (0, 0, .03), r=.01, mat=d)]
    P += [rbox(f'd{i}', (.82, .02, .17), (0, -.335, .17 + i * .19), r=.008, mat=w) for i in range(2)] + [rbox(f'h{i}', (.22, .02, .03), (0, -.345, .21 + i * .19), r=.006, mat=d) for i in range(2)]
    P += [rbox('slot', (.5, .02, .08), (-.08, -.332, .68), r=.006, mat=m('plastic', '15171b')), rbox('pn', (.34, .16, .03), (.3, -.36, .985), (28, 0, 0), r=.008, mat=d), rbox('sc', (.13, .08, .006), (.22, -.372, 1.0), (28, 0, 0), r=.002, mat=m('glow', '7fd8ff')), cylinder('go', .018, .014, (.4, -.375, .998), (28, 0, 0), sides=14, mat=m('glow', '5dff8a'))]
    P += [rbox('ot', (.34, .5, .02), (-.64, 0, .62), (0, -12, 0), r=.006, mat=d)]
    part(join('Body', P), (0, 0, 0))
    part(join('Lid', [rbox('l', (.72, .56, .05), (-.08, .03, 1.01), r=.018, seg=3, mat=g), rbox('fe', (.5, .38, .06), (-.1, .06, 1.055), r=.02, seg=3, mat=d)]), (0, .32, .985))
    part(rbox('Glow', (.62, .42, .004), (-.08, .03, .981), r=.001, mat=m('glow', 'c9fff0')), (0, 0, 0))


def phone_desk():
    d = m('plastic', '23272d')
    P = [extrude('b', [(-.1, 0), (.1, 0), (.1, .055), (-.1, .025)], .22, (0, 0, 0), (0, 0, 90), bevel=.008, mat=d), rbox('sc', (.1, .05, .006), (.03, .035, .054), (0, 0, 0), r=.002, mat=m('glow', '9fe8b8'))]
    P += [rbox(f'k{r}{c}', (.022, .018, .008), (0 + c * .03, -.06 + r * .026, .038 + r * .004), r=.003, mat=m('plastic', 'cfd3d8')) for r in range(3) for c in range(3)]
    part(join('Body', P), (0, 0, 0))
    h = blob('Handset', [*limb([(-.075, -.08, .085), (-.075, 0, .095), (-.075, .08, .085)], [.014, .014, .014]), ball((-.075, -.09, .068), (.026, .026, .018)), ball((-.075, .09, .068), (.026, .026, .018))], res=.008, mat=d)
    part(h, (-.075, 0, .06))


def phone_old():
    """A red rotary telephone."""
    r, g = m('gloss', 'b3202c'), m('metal', 'd9b45a')
    b = lathe('b', [(0, .13), (.05, .125), (.085, .09), (.125, .03), (.135, .012), (.135, 0), (0, 0)], (0, 0, 0), (0, 0, 45), sides=4, mat=r)
    smooth(b, 2)
    di = [cylinder('d1', .068, .012, (0, -.072, .075), (42, 0, 0), sides=28, bevel=.003, mat=m('gloss', 'f7f1e4')), cylinder('d2', .03, .016, (0, -.074, .077), (42, 0, 0), sides=20, mat=g)]
    c, s = math.cos(math.radians(42)), math.sin(math.radians(42))
    for i in range(10):
        a = math.radians(60 + i * 30); x, y = .05 * math.cos(a), .05 * math.sin(a)
        di.append(cylinder(f'h{i}', .0095, .004, (x, -.0765 + y * c, .0795 + y * s), (42, 0, 0), sides=10, mat=m('gloss', '2a1012')))
    cr = [rbox(f'c{s_}', (.02, .05, .05), (s_ * .05, .0, .145), r=.006, mat=r) for s_ in (1, -1)]
    part(join('Body', [b, *di, *cr]), (0, 0, 0))
    h = blob('Handset', [*limb([(-.1, 0, .185), (-.04, 0, .2), (.04, 0, .2), (.1, 0, .185)], [.018, .017, .017, .018]), ball((-.115, -.0, .16), (.034, .034, .022)), ball((.115, 0, .16), (.034, .034, .022))], res=.0085, mat=r)
    part(h, (0, 0, .17))


def paper_stack():
    P = []; r = np.random.default_rng(2)
    for i in range(9):
        P.append(rbox(f'p{i}', (.215, .3, .012), (r.uniform(-.008, .008), r.uniform(-.008, .008), .007 + i * .0125), (0, 0, r.uniform(-5, 5)), r=.002, mat=m('paper', ('fdfdfb', 'f3f1ea', 'fbfaf4')[i % 3])))
    P.append(rbox('st', (.05, .05, .003), (.05, .08, .115), (0, 0, 8), r=.001, mat=m('paper', 'ffe25a')))
    part(join('Paper', P), (0, 0, 0))


def binders():
    P = []
    for i, c in enumerate(('2f62a8', 'b83a34', '2f62a8', 'e0a030', '3c8c5a')):
        x = -.14 + i * .07
        P += [rbox(f'b{i}', (.062, .26, .31), (x, 0, .155), (0, 4 if i == 4 else 0, 0), r=.006, mat=m('plastic', c)), rbox(f'l{i}', (.04, .004, .09), (x, -.131, .2), (0, 4 if i == 4 else 0, 0), r=.001, mat=m('paper', 'f6f2e6')), ring(f'r{i}', .012, .003, (x, -.132, .06), (90, 0, 0), sides=12, tube_sides=5, mat=m('metal', ME))]
    part(join('Binders', P), (0, 0, 0))


def mug():
    w = m('gloss', 'f4f0e6', 'Mug')
    b = lathe('b', [(0, 0), (.036, 0), (.04, .006), (.042, .09), (.0415, .095), (.037, .093), (.035, .012), (0, .01)], sides=28, mat=w)
    h = tube('h', [(.04, 0, .075), (.066, 0, .07), (.07, 0, .045), (.06, 0, .024), (.039, 0, .02)], .0065, sides=8, mat=w)
    c = cylinder('c', .036, .004, (0, 0, .078), sides=24, mat=m('gloss', '3a2012'))
    part(join('Mug', [b, h, c]), (0, 0, 0))


def stapler():
    r, g = m('gloss', 'c4242c'), m('metal', 'c3c8ce')
    P = [rbox('b', (.04, .17, .012), (0, 0, .007), r=.004, mat=m('plastic', '1b1d21')), rbox('an', (.03, .03, .004), (0, -.07, .015), r=.001, mat=g), rbox('mg', (.022, .15, .012), (0, 0, .034), (4, 0, 0), r=.002, mat=g), rbox('pv', (.036, .035, .05), (0, .07, .03), r=.006, mat=r)]
    t = rbox('Top', (.036, .165, .026), (0, -.003, .054), (5, 0, 0), r=.011, seg=3, mat=r)
    part(join('Base', P), (0, 0, 0)); part(t, (0, .07, .035))


def paperclip():
    """A giant golden paper clip: collectible."""
    pts = [(-.02, 0, .05), (-.02, 0, .16)] + [(-.02 + .03 - .03 * math.cos(a), 0, .16 + .03 * math.sin(a)) for a in [i * math.pi / 8 for i in range(1, 9)]] + [(.04, 0, .03)]
    pts += [(.04 * math.cos(a), 0, .03 - .04 * math.sin(a)) for a in [i * math.pi / 8 for i in range(1, 9)]] + [(-.04, 0, .19)]
    pts += [(-.04 + .045 - .045 * math.cos(a), 0, .19 + .045 * math.sin(a)) for a in [i * math.pi / 8 for i in range(1, 9)]] + [(.05, 0, .07)]
    part(tube('Clip', pts, .0075, sides=8, mat=m('metal', 'f2c14a')), (0, 0, 0))


def badge():
    P = [rbox('c', (.13, .012, .18), (0, 0, .11), r=.005, seg=2, mat=m('plastic', 'f6f8fb')), rbox('h', (.13, .014, .045), (0, 0, .178), r=.004, mat=m('plastic', '2a66c8')), rbox('ph', (.06, .004, .066), (0, -.0075, .11), r=.0015, mat=m('plastic', 'aac6ee')), sphere('hd', (.014, .004, .016), (0, -.01, .123), sides=12, mat=m('skin', 'f0c09a')), sphere('bd', (.024, .004, .016), (0, -.01, .092), sides=12, mat=m('fabric', '39435c')), rbox('n', (.08, .004, .008), (0, -.0075, .06), r=.001, mat=m('plastic', '3a3f47')), rbox('n2', (.055, .004, .006), (0, -.0075, .045), r=.001, mat=m('plastic', '9aa0a8'))]
    P += [ring('r', .014, .004, (0, 0, .215), (90, 0, 0), sides=14, tube_sides=6, mat=m('metal', 'd9b45a')), tube('ln', [(0, 0, .225), (-.03, 0, .27), (-.02, 0, .3), (.02, 0, .3), (.03, 0, .27), (0, 0, .225)], .005, sides=6, mat=m('fabric', 'd2342c'))]
    part(join('Badge', P), (0, 0, 0))


def document():
    P = [rbox('p', (.2, .006, .27), (0, 0, .14), r=.001, mat=m('paper', 'f3e3b8'))] + [box(f'l{i}', (.14 if i % 3 else .1, .003, .006), (-.01 if i % 3 else -.03, -.0035, .22 - i * .022), bevel=0, mat=m('paper', '4a4238')) for i in range(7)]
    P += [cylinder('sl', .024, .006, (.05, -.005, .05), (90, 0, 0), sides=18, mat=m('gloss', 'b3202c')), rbox('st', (.1, .003, .028), (-.02, -.0045, .235), (0, 8, 0), r=.001, mat=m('paper', 'd2342c'))]
    part(join('Doc', P), (0, 0, 0))


def trash_bin():
    P = [lathe('b', [(0, 0), (.12, 0), (.125, .01), (.155, .33), (.162, .34), (.155, .345), (.146, .33), (.115, .02), (0, .015)], sides=28, mat=m('metal', '565c66'))]
    r = np.random.default_rng(1)
    P += [rock(f'p{i}', .1, (r.uniform(-.06, .06), r.uniform(-.06, .06), .3 + r.uniform(0, .05)), seed=i, mat=m('paper', 'f6f5f0')) for i in range(4)]
    part(join('Bin', P), (0, 0, 0))


def water_cooler():
    w = m('plastic', 'eef1f3')
    P = [rbox('b', (.32, .32, .95), (0, 0, .49), r=.03, seg=3, mat=w), rbox('ft', (.3, .3, .03), (0, 0, .015), r=.005, mat=m('plastic', MD)), rbox('al', (.22, .02, .2), (0, -.155, .74), r=.008, mat=m('plastic', '2b2f36')), rbox('tr', (.2, .08, .02), (0, -.18, .63), r=.006, mat=m('plastic', '2b2f36')), cylinder('nk', .06, .06, (0, 0, .98), sides=20, mat=w)]
    P += [rbox(f't{i}', (.03, .04, .03), (-.05 + i * .1, -.18, .78), r=.005, mat=m('gloss', c)) for i, c in enumerate(('3a79d8', 'd2342c'))]
    part(join('Body', P), (0, 0, 0))
    part(lathe('Glass', [(0, 1.0), (.05, 1.0), (.06, 1.04), (.135, 1.08), (.14, 1.16), (.134, 1.18), (.14, 1.2), (.14, 1.34), (.12, 1.4), (0, 1.41)], sides=28, mat=m('glass', '8fd0f5')), (0, 0, 0))


def wall_clock():
    """Hands are parts that turn about the center. Origin at the center."""
    P = [cylinder('f', .17, .02, (0, 0, 0), (90, 0, 0), sides=40, mat=m('paper', 'fbfaf5')), ring('r', .172, .014, (0, -.004, 0), (90, 0, 0), sides=40, mat=m('gloss', DK))]
    for i in range(12):
        a = math.radians(i * 30); L = .03 if i % 3 == 0 else .016
        P.append(box(f't{i}', (.008 if i % 3 == 0 else .005, .004, L), (math.sin(a) * .138, -.012, math.cos(a) * .138), (0, i * 30, 0), bevel=0, mat=m('plastic', DK)))
    part(join('Face', P), (0, 0, 0))
    part(rbox('Hour', (.012, .004, .09), (0, -.016, .036), r=.001, mat=m('plastic', DK)), (0, 0, 0))
    part(rbox('Minute', (.008, .004, .13), (0, -.021, .055), r=.001, mat=m('plastic', DK)), (0, 0, 0))
    part(join('Second', [rbox('s', (.003, .003, .15), (0, -.026, .05), r=.0005, mat=m('gloss', 'd2342c')), cylinder('c', .01, .02, (0, -.02, 0), (90, 0, 0), sides=14, mat=m('gloss', 'd2342c'))]), (0, 0, 0))


def lamp():
    w = m('gloss', 'f0efe9', 'Lamp')
    P = [lathe('b', [(0, .03), (.07, .025), (.085, .01), (.085, 0), (0, 0)], mat=w), tube('a', [(0, 0, .02), (0, .05, .22), (0, 0, .4), (0, -.05, .43)], .009, sides=8, mat=w), sphere('j', .015, (0, .05, .22), sides=10, mat=w)]
    sh = lathe('s', [(.02, .06), (.035, .055), (.075, -.035), (.07, -.035), (.03, .045), (.015, .05)], (0, -.08, .42), (28, 0, 0), sides=24, mat=w)
    part(join('Lamp', [*P, sh]), (0, 0, 0)); part(sphere('Glow', .03, (0, -.09, .405), sides=14, mat=m('glow', 'ffe9b0')), (0, 0, 0))


def cardboard_box():
    c, t = m('paper', 'bf955c'), m('plastic', 'dfc79a')
    P = [rbox('b', (.6, .6, .6), (0, 0, .3), r=.008, mat=c), box('t', (.075, .605, .004), (0, 0, .6), mat=t), box('t2', (.075, .004, .14), (0, -.301, .53), mat=t), box('t3', (.075, .004, .14), (0, .301, .53), mat=t), rbox('lb', (.2, .004, .13), (.15, -.301, .36), r=.001, mat=m('paper', 'f6f5f0'))]
    P += [extrude(f'a{i}', [(-.02, 0), (.02, 0), (.02, .05), (.04, .05), (0, .09), (-.04, .05), (-.02, .05)], .003, (-.2 + i * .1, -.301, .08), bevel=0, mat=m('paper', '6b4a26')) for i in range(2)]
    part(join('Box', P), (0, 0, 0))


def fridge():
    """Door swings about its left edge; the inside is a portal in the Refrigerator Room."""
    w, s, dk = m('gloss', 'eceff1'), m('metal', 'b9bec6'), m('plastic', MD)
    P = [rbox(f's{x}', (.05, .75, 1.95), (x * .475, 0, 1.0), r=.01, mat=w) for x in (1, -1)] + [rbox('t', (1.0, .75, .06), (0, 0, 1.95), r=.012, mat=w), rbox('b', (1.0, .72, .08), (0, 0, .04), r=.01, mat=dk), rbox('bk', (.95, .03, 1.9), (0, .36, 1.0), r=.004, mat=w)]
    part(join('Case', P), (0, 0, 0))
    D = [rbox('d', (1.0, .07, 1.86), (0, -.41, 1.04), r=.025, seg=3, mat=w), tube('h', [(.4, -.445, .85), (.4, -.5, .87), (.4, -.5, 1.4), (.4, -.445, 1.42)], .014, sides=10, mat=s)]
    cs = ('e94f37', '3f88c5', 'f6c445', '44bba4')
    D += [cylinder(f'm{i}', .02, .01, (x, -.449, z), (90, 0, 0), sides=14, mat=m('gloss', cs[i])) for i, (x, z) in enumerate([(-.3, 1.55), (-.1, 1.5), (-.22, 1.2), (.1, 1.62)])] + [rbox('nt', (.14, .004, .18), (-.22, -.447, 1.42), (0, 5, 0), r=.001, mat=m('paper', 'fff3a8')), rbox('n2', (.16, .004, .2), (.06, -.447, 1.48), (0, -4, 0), r=.001, mat=m('paper', 'f6f5f0'))]
    part(join('Door', D), (-.5, -.375, 0))


def toilet():
    w = m('gloss', 'f7f9fa', 'Porcelain')
    b = blob('b', [ball((0, -.1, .34), (.19, .25, .09)), ball((0, -.02, .2), (.12, .17, .15)), ball((0, .02, .05), (.13, .2, .06)), ball((0, -.1, .42), (.135, .185, .1), hole=True)], res=.02, mat=w)
    P = [b, rbox('tk', (.42, .19, .36), (0, .25, .6), r=.03, seg=3, mat=w), rbox('tl', (.45, .22, .04), (0, .25, .8), r=.015, seg=2, mat=w), tube('h', [(-.17, .15, .72), (-.17, .13, .72), (-.11, .125, .71)], .008, mat=m('metal', 'c3c8ce')), rbox('cn', (.2, .16, .3), (0, .18, .3), r=.04, seg=3, mat=w)]
    P.append(cylinder('wt', .13, .01, (0, -.09, .33), sides=20, mat=m('gloss', '8fd0f5')))
    part(join('Bowl', P), (0, 0, 0))
    st = ring('Seat', .165, .03, (0, 0, 0), sides=32, mat=m('gloss', 'ffffff')); warp(st, lambda p: np.column_stack([p[:, 0] * 1.02, p[:, 1] * 1.3 - .1, p[:, 2] * .5 + .425]))
    part(st, (0, .12, .42))
    ld = cylinder('Lid', .195, .022, (0, 0, 0), sides=32, bevel=.008, mat=m('gloss', 'ffffff')); warp(ld, lambda p: np.column_stack([p[:, 0], p[:, 1] * 1.28 - .1, p[:, 2] + .45]))
    part(ld, (0, .14, .44))


def sink():
    w, s = m('gloss', 'f7f9fa'), m('metal', 'c3c8ce')
    c = rbox('c', (.6, .46, .14), (0, .02, .82), r=.04, seg=4, mat=w)
    cut(c, sphere('h', (.21, .15, .1), (0, -.02, .9), sides=24, mat=w))
    P = [c, lathe('p', [(.09, 0), (.1, .02), (.07, .1), (.06, .5), (.1, .76), (0, .78)], (0, .06, 0), sides=20, mat=w), tube('t', [(0, .19, .88), (0, .19, 1.0), (0, .12, 1.03), (0, .06, 1.0)], .014, sides=10, mat=s)] + [cylinder(f'k{x}', .02, .04, (x * .1, .19, .91), sides=12, bevel=.004, mat=s) for x in (1, -1)]
    part(join('Sink', P), (0, 0, 0))


def extinguisher():
    P = [lathe('b', [(0, 0), (.065, 0), (.07, .01), (.07, .36), (.05, .42), (.025, .44), (.02, .47), (0, .47)], sides=24, mat=m('gloss', 'cf2a2a')), rbox('l', (.1, .004, .14), (0, -.069, .22), r=.001, mat=m('paper', 'f6f5f0')), rbox('v', (.04, .05, .03), (0, 0, .48), r=.006, mat=m('metal', ME)), tube('h', [(0, 0, .5), (0, -.07, .53), (0, -.1, .52)], .008, mat=m('plastic', DK)), tube('hs', [(.02, 0, .48), (.1, 0, .46), (.11, -.01, .3), (.09, -.02, .16)], .01, mat=m('rubber', DK)), cylinder('n', .02, .08, (.088, -.021, .12), r2=.012, sides=12, mat=m('plastic', DK))]
    part(join('Ext', P), (0, 0, 0))


def plant():
    P = [lathe('p', [(0, 0), (.14, 0), (.19, .36), (.2, .38), (.18, .38), (.17, .34), (0, .34)], sides=28, mat=m('gloss', 'e9e4d8', 'Pot'))]
    P.append(cylinder('s', .168, .02, (0, 0, .345), sides=24, mat=m('rubber', '3a281a')))
    r = np.random.default_rng(6)
    for i in range(15):
        a = i * 2.4 + r.uniform(-.2, .2); h = r.uniform(.75, 1.45) if i % 3 else 1.5; o = r.uniform(.18, .46)
        x, y = math.cos(a), math.sin(a)
        P.append(tube(f's{i}', [(x * .03, y * .03, .34), (x * o * .4, y * o * .4, .34 + (h - .34) * .6), (x * o, y * o, h)], [.011, .008, .005], sides=5, mat=m('rubber', '4f7a3a')))
        lf = extrude(f'l{i}', [(0, 0), (.06, .09), (.065, .19), (0, .34), (-.065, .19), (-.06, .09)], .006, (0, 0, 0), bevel=.002, mat=m('rubber', ('3f8a45', '57a252', '2f7240')[i % 3]))
        ca, sa = math.cos(a), math.sin(a); t = math.radians(r.uniform(45, 85)); ox, oy, oz = x * o, y * o, h

        def bend(p, ca=ca, sa=sa, t=t, ox=ox, oy=oy, oz=oz):
            u, side, th = p[:, 2], p[:, 0], p[:, 1]
            f = u * np.sin(t); z = u * np.cos(t) - 1.4 * u ** 2 + .9 * np.abs(side)
            return np.column_stack([ox + ca * f - sa * side, oy + sa * f + ca * side, oz + z + th])
        dent(lf, 0, .2); warp(lf, bend); P.append(lf)
    part(join('Plant', P), (0, 0, 0))


def plant_small():
    b = sphere('b', (.05, .05, .07), (0, 0, .13), sides=14, mat=m('rubber', '5fa457'))
    P = [lathe('p', [(0, 0), (.045, 0), (.06, .09), (.063, .095), (.055, .095), (.05, .08), (0, .08)], sides=20, mat=m('gloss', 'c96a4a', 'Pot')), b]
    P += [scatter('sp', b, cylinder('c', .002, .02, r2=.0005, sides=4, mat=m('plastic', 'f1ecd0')), 60, seed=2), sphere('fl', (.018, .018, .012), (.01, 0, .2), sides=10, mat=m('rubber', 'f06aa0'))]
    part(join('Cactus', P), (0, 0, 0))


def portrait():
    """An empty gilded frame 0.8 x 1.0; the game paints the picture. Origin at the center, on the wall."""
    g = m('metal', 'c79a3e')
    P = [rbox(f'h{s}', (.9, .06, .09), (0, -.03, s * .5), r=.022, seg=3, mat=g) for s in (1, -1)] + [rbox(f'v{s}', (.09, .06, 1.08), (s * .405, -.03, 0), r=.022, seg=3, mat=g) for s in (1, -1)] + [sphere(f'c{x}{z}', (.06, .035, .06), (x * .41, -.05, z * .5), sides=14, mat=g) for x in (1, -1) for z in (1, -1)]
    part(join('Frame', P), (0, 0, 0))


def keypad():
    P = [rbox('b', (.16, .04, .26), (0, -.02, 0), r=.012, seg=2, mat=m('plastic', '2a2e35')), rbox('s', (.12, .006, .045), (0, -.042, .09), r=.002, mat=m('glow', 'ff5a4a'))] + [rbox(f'k{r}{c}', (.03, .014, .03), (-.038 + c * .038, -.043, .038 - r * .038), r=.005, mat=m('plastic', 'd8dbe0')) for r in range(4) for c in range(3)]
    part(join('Keypad', P), (0, 0, 0))


def card_reader():
    P = [rbox('b', (.12, .045, .2), (0, -.022, 0), r=.014, seg=3, mat=m('plastic', '22262c')), rbox('sl', (.02, .02, .16), (.035, -.042, 0), r=.002, mat=m('plastic', '0c0e10')), rbox('lt', (.03, .006, .012), (-.02, -.046, .07), r=.002, mat=m('glow', 'ffb52e'))]
    part(join('Reader', P), (0, 0, 0))


def keycard():
    P = [rbox('c', (.2, .008, .13), (0, 0, .1), r=.0035, seg=2, mat=m('gloss', 'ffb52e', 'Card')), rbox('s', (.2, .0095, .025), (0, 0, .135), r=.001, mat=m('plastic', '17181c')), rbox('ch', (.035, .01, .028), (-.05, 0, .09), r=.003, mat=m('metal', 'f2d27a'))]
    part(join('Card', P), (0, 0, 0))


def shredder():
    """The Form Feeder 3000: it wants Form 27-B."""
    P = [rbox('b', (.5, .4, .7), (0, 0, .36), r=.02, seg=2, mat=m('plastic', '4b525c')), rbox('t', (.56, .46, .16), (0, 0, .78), r=.03, seg=3, mat=m('plastic', '2a2e35')), rbox('s', (.36, .03, .012), (0, -.02, .862), r=.002, mat=m('plastic', '08090a')), rbox('m', (.3, .02, .3), (0, -.2, .34), r=.004, mat=m('paper', 'f3f1ea')), rbox('l', (.12, .006, .03), (.12, -.232, .78), r=.002, mat=m('glow', 'ffb52e')), rbox('e1', (.05, .006, .05), (-.16, -.232, .79), r=.0025, mat=m('glow', 'ffffff')), rbox('e2', (.05, .006, .05), (-.06, -.232, .79), r=.0025, mat=m('glow', 'ffffff'))]
    part(join('Body', P), (0, 0, 0))


def lever_machine():
    """A strange machine with three levers. Lever0..2 turn about their slots."""
    P = [rbox('b', (1.5, .5, 1.0), (0, .05, .5), r=.03, seg=2, mat=m('metal', '4f6b66')), rbox('t', (1.3, .34, .5), (0, .1, 1.25), r=.03, seg=2, mat=m('metal', '3f5652')), rbox('pl', (1.36, .02, .5), (0, -.205, .62), r=.008, mat=m('metal', 'c9a24a')), rbox('ft', (1.56, .56, .08), (0, .05, .04), r=.01, mat=m('metal', MD))]
    P += [cylinder(f'g{i}', .12, .03, (-.4 + i * .4, -.08, 1.3), (90, 0, 0), sides=26, mat=m('paper', 'f6f2e6')) for i in range(3)] + [ring(f'r{i}', .12, .014, (-.4 + i * .4, -.095, 1.3), (90, 0, 0), sides=26, mat=m('metal', 'c9a24a')) for i in range(3)]
    P += [rbox(f's{i}', (.05, .01, .34), (-.45 + i * .45, -.212, .62), r=.004, mat=m('plastic', '101214')) for i in range(3)]
    P += [tube('pp', [(.6, .1, 1.5), (.6, .1, 1.8), (.4, .15, 1.9), (.4, .25, 2.2)], .05, sides=14, mat=m('metal', 'b0703a')), tube('pq', [(-.55, .1, 1.5), (-.55, .15, 2.0), (-.55, .25, 2.2)], .035, sides=12, mat=m('metal', 'b0703a'))]
    part(join('Body', P), (0, 0, 0))
    for i in range(3):
        x = -.45 + i * .45
        part(join(f'Lever{i}', [cylinder(f'l{i}', .014, .3, (x, -.36, .62), (90, 0, 0), sides=12, mat=m('metal', 'c3c8ce')), sphere(f'k{i}', .045, (x, -.52, .62), sides=18, mat=m('gloss', ('d2342c', '2a66c8', 'f2b62e')[i]))]), (x, -.2, .62))


def server_rack():
    P = [rbox('b', (.7, .8, 2.0), (0, 0, 1.0), r=.012, mat=m('metal', '24282f')), rbox('in', (.6, .02, 1.86), (0, -.395, 1.0), r=.004, mat=m('plastic', '0e1013'))]
    for i in range(14):
        z = .16 + i * .128
        P.append(rbox(f'u{i}', (.57, .02, .105), (0, -.403, z), r=.004, mat=m('metal', '3a3f48')))
        P += [box(f'l{i}{k}', (.012, .004, .012), (-.24 + k * .03, -.4145, z + .02), bevel=0, mat=m('glow', ('49ff8a', '49c8ff', 'ffb52e')[(i * 3 + k * 5) % 3])) for k in range(4)]
        P += [box(f'v{i}{k}', (.2, .004, .008), (.12, -.4145, z - .025 + k * .022), bevel=0, mat=m('plastic', '0e1013')) for k in range(3)]
    part(join('Rack', P), (0, 0, 0))


MODELS = {k: v for k, v in list(globals().items()) if k in '''monitor crt_retro keyboard printer photocopier phone_desk phone_old paper_stack binders mug stapler
paperclip badge document trash_bin water_cooler wall_clock lamp cardboard_box fridge toilet sink extinguisher plant plant_small portrait keypad card_reader keycard shredder lever_machine server_rack'''.split()}
if __name__ == '__main__':
    run(MODELS)

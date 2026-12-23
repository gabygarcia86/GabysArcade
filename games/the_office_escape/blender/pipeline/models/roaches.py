"""Models for the Roach Room: the roaches, their champion and the ring he fights in.

Same rules as the other packs (see extras.py): meters, +Z up, -Y is the front, the ground is z=0.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_style import *

SHELL = '7a3a16'


def coat(shade=100, surface='gloss'):
    return m(surface, SHELL, 'Shell', shade)


def spines(tag, a, b, n, size, mat):
    """Little hairs down the back of a leg."""
    a, b = np.array(a, float), np.array(b, float)
    out = np.array([np.sign(a[0]) or 1, .5, .15]); out = out / np.linalg.norm(out)
    return [tube(f'{tag}{i}', [tuple(a + (b - a) * k), tuple(a + (b - a) * k + out * size)], [size * .13, size * .03], sides=4, mat=mat) for i, k in enumerate(np.linspace(.18, .86, n))]


def roach():
    """A cockroach on all sixes, 50 cm without its feelers. LegsA and LegsB are the two sets of three
    legs it stands on in turn; the game swings one against the other."""
    dark, leg = m('gloss', '2c1409'), coat(62)
    under = blob('under', [ball((0, .07, .078), (.092, .2, .04)), ball((0, -.1, .08), (.075, .09, .04))], res=.014, mat=dark)
    wings = []
    for s in (1, -1):
        w = blob(f'w{s}', [ball((s * .043, .02, .112), (.064, .13, .034)), ball((s * .04, .12, .102), (.06, .16, .03)), ball((s * .022, .235, .088), (.034, .06, .016))], res=.0125, mat=coat())
        paint(w, coat(135), where=lambda p, n, s=s: (np.abs(p[:, 0]) > .083 - .16 * np.maximum(0, p[:, 1] - .1)) & (p[:, 1] < .2))
        wings.append(w)
        wings += [tube(f'v{s}{i}', [(s * (.012 + i * .02), -.07, .146 - i * .003), (s * (.03 + i * .022), .05, .1475 - i * .006), (s * (.026 + i * .014), .17, .132 - i * .004)], [.002, .0028, .0015], sides=4, mat=coat(60)) for i in range(3)]
    # a pale neck shield with a dark plate set into it: two shapes, so the edge between them is clean
    shield = join('shield', [sphere('s1', (.1, .076, .04), (0, -.126, .112), sides=28, mat=m('gloss', 'd9a45c')), sphere('s2', (.079, .058, .04), (0, -.121, .1215), sides=26, mat=coat(78))])
    head = blob('head', [ball((0, -.2, .092), (.052, .042, .04)), ball((0, -.222, .07), (.034, .026, .026))], res=.011, mat=coat(70))
    face = []
    for s in (1, -1):
        face += [sphere(f'e{s}', .0275, (s * .036, -.222, .117), sides=14, mat=m('gloss', 'ffffff')), sphere(f'p{s}', (.0125, .007, .0135), (s * .034, -.2475, .119), sides=10, mat=m('gloss', '0b0a0c')),
                 tube(f'pp{s}', [(s * .014, -.242, .062), (s * .024, -.262, .046), (s * .018, -.268, .03)], [.005, .005, .003], sides=5, mat=leg),
                 tube(f'c{s}', [(s * .03, .255, .09), (s * .055, .3, .1)], [.0075, .002], sides=5, mat=leg)]
    part(join('Body', [under, *wings, shield, head, *face]), (0, 0, .08))
    feel = [tube(f'f{s}', [(s * .016, -.236, .118), (s * .045, -.3, .19), (s * .11, -.39, .235), (s * .18, -.47, .215), (s * .225, -.53, .165)], [.0048, .0042, .0034, .0026, .0014], sides=5, mat=leg) for s in (1, -1)]
    part(join('Feelers', feel), (0, -.23, .115), 'Body')
    rows = [((.06, -.12), (.165, -.2), (.215, -.3)), ((.075, -.01), (.2, -.03), (.29, .0)), ((.068, .08), (.19, .15), (.27, .3))]
    sets = {'A': [], 'B': []}
    for i, (hip, knee, toe) in enumerate(rows):
        for s in (1, -1):
            g = sets['A' if (i + (s > 0)) % 2 else 'B']
            h, k, t = (s * hip[0], hip[1], .078), (s * knee[0], knee[1], .135), (s * toe[0], toe[1], .012)
            g += [tube(f'l{i}{s}', [h, tuple((np.array(h) + k) / 2 + (0, 0, .012)), k], [.015, .019, .0105], sides=7, mat=leg), tube(f'm{i}{s}', [k, tuple(np.array(k) * .45 + np.array(t) * .55), t, (t[0] + s * .024, t[1] - .012, .006)], [.0095, .007, .005, .0035], sides=6, mat=coat(48)),
                  *spines(f'h{i}{s}', k, t, 4, .026, dark)]
    for k, g in sets.items():
        part(join(f'Legs{k}', g), (0, 0, .08), 'Body')


# ---------- the ones that stand up ----------
def eye(s, x, y, z, r, iris, sides=22):
    side = 'L' if s > 0 else 'R'
    c = (s * x, y, z)
    b = [sphere('e', r, c, sides=sides, mat=m('gloss', 'fffdf6')), sphere('i', (r * .56, r * .22, r * .58), (c[0] - s * r * .1, y - r * .87, z), sides=16, mat=m('gloss', iris)),
         sphere('p', (r * .33, r * .16, r * .35), (c[0] - s * r * .1, y - r * 1.0, z), sides=12, mat=m('gloss', '0a0a0c')), sphere('g', r * .1, (c[0] + r * .1, y - r * 1.1, z + r * .22), sides=8, mat=m('glow', 'ffffff'))]
    part(join(f'Eye{side}', b), c, 'Head')
    lid = sphere(f'Lid{side}', r * 1.09, c, sides=sides, mat=coat(84))
    cut(lid, box('c', (r * 4, r * 4, r * 4), (c[0], y, z - r * 2)))
    part(lid, c, 'Head')


def torso(detail=True, ribs_from=0):
    """The body of a roach on its hind legs: a ribbed belly, wing cases like a tailcoat and a neck shield."""
    res = .02 if detail else .034
    core = blob('core', [ball((0, .03, .6), (.215, .18, .19)), ball((0, .03, .85), (.225, .185, .22)), ball((0, .02, 1.08), (.205, .165, .2)), ball((0, .02, 1.26), (.15, .13, .12))], res=res, mat=coat(58))
    ribs = [sphere(f'r{i}', (w, .15, .062), (0, -.07 + abs(i - 2.2) * .008, .6 + i * .105), sides=26 if detail else 14, mat=m('gloss', c)) for i, (w, c) in enumerate(zip((.16, .178, .186, .182, .168, .142), ('b97a3c', 'c4854a', 'c98c4e', 'cc9054', 'c98c4e', 'c08044'))) if i >= ribs_from]
    out = [core, *ribs]
    for s in (1, -1):
        w = blob(f'w{s}', [ball((s * .115, .14, 1.12), (.155, .1, .2)), ball((s * .12, .185, .88), (.15, .085, .3)), ball((s * .1, .215, .6), (.112, .06, .24)), ball((s * .072, .235, .4), (.06, .036, .13))], res=res, mat=coat())
        paint(w, coat(135), where=lambda p, n, s=s: np.abs(p[:, 0]) > .232 - .5 * np.maximum(0, .8 - p[:, 2]) * .55)
        out.append(w)
        if detail:
            out += [tube(f'v{s}{i}', [(s * (.03 + i * .055), .236 - i * .022, 1.2), (s * (.05 + i * .06), .278 - i * .02, .92), (s * (.05 + i * .035), .277 - i * .008, .6)], [.004, .0055, .003], sides=5, mat=coat(60)) for i in range(3)]
    n = 40 if detail else 20
    return out + [sphere('sh', (.275, .175, .1), (0, .06, 1.33), sides=n, mat=m('gloss', 'd9a45c')), sphere('sd', (.228, .142, .118), (0, .07, 1.35), sides=n, mat=coat(80))]


def skull(detail=True):
    res = .017 if detail else .03
    h = blob('skull', [ball((0, -.03, 1.6), (.165, .145, .15)), ball((0, -.075, 1.5), (.125, .115, .09)), ball((0, .0, 1.42), (.075, .07, .08))], res=res, mat=coat(92))
    paint(h, coat(66), where=lambda p, n: (p[:, 2] > 1.665) & (p[:, 1] < .06))
    return h


def feeler(s, pts, bend=None):
    side = 'L' if s > 0 else 'R'
    n = len(pts)
    t = tube(f'Feeler{side}', [(s * x, y, z) for x, y, z in pts], [.0125 * (1 - .75 * i / (n - 1)) for i in range(n)], sides=7, mat=coat(50))
    return t


def glove(tag, c, r, mat, white):
    """A boxing glove hanging down from a wrist at c."""
    x, y, z = c
    s = np.sign(x)
    ball_ = blob(f'g{tag}', [ball((x, y - r * .1, z - r * 1.25), (r * .86, r * .95, r * .95)), ball((x, y - r * .3, z - r * 1.65), (r * .8, r * .82, r * .72)), ball((x, y, z - r * .5), (r * .62, r * .66, r * .6)),
                             *limb([(x - s * r * .55, y - r * .55, z - r * .75), (x - s * r * .72, y - r * .95, z - r * 1.35)], [r * .33, r * .34])], res=r * .15, mat=mat)
    cuff = lathe(f'c{tag}', [(r * .5, .0), (r * .7, .01), (r * .74, -r * .12), (r * .72, -r * .62), (r * .6, -r * .68), (r * .5, -r * .6)], (x, y, z + r * .12), sides=24, mat=white)
    band = lathe(f'b{tag}', [(r * .7, -r * .24), (r * .765, -r * .26), (r * .765, -r * .4), (r * .7, -r * .42)], (x, y, z + r * .12), sides=24, mat=mat)
    seam = tube(f's{tag}', [(x + s * r * .3, y - r * .9, z - r * .7), (x + s * r * .28, y - r * 1.12, z - r * 1.4), (x + s * r * .22, y - r * .92, z - r * 2.05)], r * .035, sides=5, mat=m('gloss', '8c1219'))
    return [ball_, cuff, band, seam]


def roach_boxer():
    """The champion, 1.8 m tall, 2.2 m with his feelers. Body carries Head and two pairs of arms
    (Arm1/Fore1 above, Arm2/Fore2 below, L and R); LegL and LegR carry ShinL and ShinR."""
    options(cull=False)  # the mouthguard only shows once the jaw drops
    red, white, gold, dark = m('gloss', 'd6222b', 'Glove'), m('fabric', 'f6f2ea'), m('metal', 'e6b84a'), m('gloss', '2c1409')
    leg, satin = coat(60), m('fabric', 'f2c230', 'Shorts')
    # shorts with a stripe, and the champion's belt
    shorts = lathe('shorts', [(.2, .42), (.236, .425), (.25, .5), (.246, .62), (.232, .7), (.215, .7), (.2, .6)], sides=36, mat=satin)
    warp(shorts, lambda p: np.column_stack([p[:, 0], .03 + p[:, 1] * .88 + .012 * np.sin(p[:, 0] * 60) * (p[:, 2] < .5), p[:, 2]]))
    band = lathe('band', [(.225, .672), (.246, .676), (.246, .728), (.225, .732)], sides=36, mat=white)
    warp(band, lambda p: np.column_stack([p[:, 0], .03 + p[:, 1] * .9, p[:, 2]]))
    stripes = [rbox(f'st{s}', (.014, .07, .22), (s * .243, .03, .56), (0, s * -2, 0), r=.004, mat=m('fabric', 'c22a36')) for s in (1, -1)]
    strap = lathe('strap', [(.23, .735), (.25, .74), (.25, .8), (.23, .805)], sides=36, mat=m('gloss', '2a1a14'))
    warp(strap, lambda p: np.column_stack([p[:, 0], .02 + p[:, 1] * .95, p[:, 2]]))
    star = [(r * math.sin(i * math.pi / 5), r * math.cos(i * math.pi / 5)) for i in range(10) for r in [(.046 if i % 2 == 0 else .019)]]
    belt = [cylinder('bp', .098, .022, (0, -.232, .77), (90, 0, 0), sides=32, bevel=.006, mat=gold), ring('br', .083, .006, (0, -.244, .77), (90, 0, 0), sides=30, tube_sides=6, mat=m('metal', 'fff0b8')),
            extrude('bs', star, .016, (0, -.246, .77), bevel=.002, mat=m('gloss', 'd6222b')), *[rbox(f'bq{s}', (.075, .02, .075), (s * .135, -.196, .77), (0, 0, s * 33), r=.008, mat=gold) for s in (1, -1)],
            *[sphere(f'bj{i}', .009, (.072 * math.cos(a), -.247, .77 + .072 * math.sin(a)), sides=8, mat=m('gloss', '3a79d8')) for i, a in enumerate(math.radians(k * 45 + 22.5) for k in range(8))]]
    part(join('Body', [*torso(ribs_from=3), shorts, band, *stripes, strap, *belt]), (0, .02, .5))

    # head: big eyes, a bent feeler, a plaster and a mouthguard
    aid = [rbox('a1', (.085, .012, .03), (-.075, -.142, 1.7), (-30, 28, -12), r=.006, mat=m('fabric', 'e9b98a')), rbox('a2', (.03, .014, .031), (-.075, -.1445, 1.7), (-30, 28, -12), r=.003, mat=m('fabric', 'f6dcc0'))]
    aid += [rbox('a3', (.03, .012, .085), (-.075, -.143, 1.7), (-30, 28, -12), r=.006, mat=m('fabric', 'e9b98a'))]
    lip = blob('lip', limb([(-.085, -.155, 1.497), (0, -.196, 1.508), (.085, -.155, 1.497)], [.018, .022, .018]), res=.011, mat=coat(60))
    part(join('Head', [skull(), *aid, lip]), (0, 0, 1.4), 'Body')
    for s in (1, -1):
        eye(s, .078, -.128, 1.625, .068, '9a5a14')
        side = 'L' if s > 0 else 'R'
        part(tube(f'Brow{side}', [(s * .022, -.215, 1.69), (s * .075, -.215, 1.715), (s * .118, -.172, 1.712)], [.015, .019, .01], sides=8, mat=dark), (s * .078, -.2, 1.7), 'Head')
    part(feeler(1, [(.06, -.05, 1.73), (.1, -.06, 1.88), (.2, -.02, 2.02), (.33, .06, 2.1), (.46, .1, 2.08)]), (.06, -.05, 1.73), 'Head')
    part(feeler(-1, [(.06, -.05, 1.73), (.09, -.06, 1.9), (.13, -.05, 2.05), (.22, -.1, 2.03), (.29, -.13, 1.93)]), (-.06, -.05, 1.73), 'Head')
    jaw = [blob('j1', [ball((0, -.1, 1.445), (.088, .075, .035)), ball((0, -.14, 1.45), (.06, .045, .028))], res=.0125, mat=coat(75)), rbox('j2', (.112, .03, .022), (0, -.166, 1.477), r=.009, mat=m('gloss', 'f4f8ff'), seg=3)]
    jaw += [rbox(f'j3{i}', (.003, .032, .018), ((i - 1.5) * .024, -.167, 1.478), r=.001, mat=m('gloss', '9fc4ea')) for i in range(4)]
    jaw += [tube(f'j4{s}', [(s * .07, -.13, 1.45), (s * .105, -.185, 1.43), (s * .082, -.215, 1.4)], [.012, .012, .005], sides=6, mat=dark) for s in (1, -1)]
    part(join('Jaw', jaw), (0, -.04, 1.47), 'Head')

    for s, side in ((1, 'L'), (-1, 'R')):
        for k, (sx, sz, ex, ez, gx, gz, r, u) in enumerate(((.225, 1.23, .315, 1.0, .325, .8, .118, .058), (.215, .98, .33, .8, .345, .635, .092, .046)), 1):
            up = blob(f'u{k}{side}', limb([(s * sx, 0, sz), (s * (sx + ex) / 2 + s * .015, .012, (sz + ez) / 2), (s * ex, .01, ez)], [u, u * 1.08, u * .72]), res=.0145, mat=coat(72))
            part(up, (s * sx, 0, sz), 'Body'); up.name = f'Arm{k}{side}'
            fo = blob(f'f{k}{side}', limb([(s * ex, .01, ez), (s * (ex + gx) / 2 + s * .006, .012, (ez + gz) / 2 + .01), (s * gx, 0, gz)], [u * .74, u * .82, u * .6]), res=.0135, mat=leg)
            part(join(f'Fore{k}{side}', [fo, *spines(f'q{k}{side}', (s * (ex + .02), .03, ez - .02), (s * (gx + .02), .02, gz + .03), 4, .05, dark), *glove(f'{k}{side}', (s * gx, 0, gz), r, red, white)]), (s * ex, .01, ez), f'Arm{k}{side}')
        th = blob(f'Leg{side}', limb([(s * .115, .03, .5), (s * .15, .0, .4), (s * .155, -.01, .3)], [.098, .086, .056]), res=.016, mat=coat(72))
        part(th, (s * .115, .03, .5))
        sh = blob(f'sh{side}', limb([(s * .155, -.01, .3), (s * .152, .012, .2), (s * .15, .012, .1)], [.056, .052, .044]), res=.0145, mat=leg)
        boot = blob(f'bo{side}', [*limb([(s * .15, .012, .19), (s * .15, .012, .08)], [.064, .062]), ball((s * .152, .01, .062), (.066, .075, .05)), ball((s * .158, -.09, .055), (.064, .09, .042))], res=.0135, mat=m('gloss', 'd6222b', 'Glove'))
        sole = sphere(f'so{side}', (.071, .134, .024), (s * .155, -.055, .02), sides=24, mat=white)
        cut(sole, box('c', (.4, .5, .1), (s * .155, -.055, -.05)))
        cuff = lathe(f'cu{side}', [(.06, .2), (.071, .2), (.073, .222), (.06, .226)], (s * .15, .012, 0), sides=20, mat=white)
        lace = [tube(f'la{side}{i}', [(s * .15 - .032, -.047 - i * .012 * (i > 1), .165 - i * .032), (s * .15, -.062 - i * .014 * (i > 1), .16 - i * .032), (s * .15 + .032, -.047 - i * .012 * (i > 1), .165 - i * .032)], .0045, sides=5, mat=white) for i in range(4)]
        part(join(f'Shin{side}', [sh, boot, sole, cuff, *lace, *spines(f'z{side}', (s * .2, .03, .3), (s * .2, .03, .2), 3, .045, dark)]), (s * .155, -.01, .3), f'Leg{side}')


def roach_fan():
    """A spectator, built at the champion's size (the game shows them at half of it): arms up, mouth open.
    Foam is a giant foam finger that only some of them brought."""
    dark, leg = m('gloss', '2c1409'), coat(58)
    P = [*torso(False), skull(False)]
    for s in (1, -1):
        P += [sphere(f'e{s}', .07, (s * .08, -.125, 1.625), sides=14, mat=m('gloss', 'fffdf6')), sphere(f'p{s}', (.03, .014, .032), (s * .075, -.193, 1.63), sides=10, mat=m('gloss', '0a0a0c'))]
        P += [tube(f'f{s}', [(s * .06, -.05, 1.73), (s * .1, -.07, 1.9), (s * .2, -.08, 2.05), (s * .34, -.05, 2.12)], [.0125, .01, .007, .004], sides=5, mat=leg)]
        P += [tube(f'a{s}', [(s * .2, 0, 1.23), (s * .36, -.05, 1.3), (s * .4, -.12, 1.58)], [.05, .05, .026], sides=8, mat=coat(70)), tube(f'b{s}', [(s * .4, -.12, 1.58), (s * .42, -.13, 1.66), (s * .39, -.14, 1.72)], [.026, .03, .008], sides=7, mat=leg)]
        P += [tube(f'c{s}', [(s * .2, 0, .98), (s * .36, -.08, .9), (s * .33, -.26, 1.06)], [.042, .04, .018], sides=7, mat=coat(70))]
        P += [tube(f'l{s}', [(s * .11, .03, .5), (s * .16, -.02, .3), (s * .15, .02, .06), (s * .16, -.12, .02)], [.09, .058, .036, .026], sides=8, mat=leg)]
    P += [sphere('mo', (.07, .03, .05), (0, -.178, 1.49), sides=14, mat=m('gloss', '4a0d12')), sphere('to', (.04, .02, .02), (0, -.196, 1.468), sides=10, mat=m('gloss', 'e0637a'))]
    part(join('Body', P), (0, 0, 0))
    foam = extrude('Foam', [(-.09, 0), (.09, 0), (.12, .1), (.13, .27), (.085, .3), (.045, .3), (.045, .52), (.02, .56), (-.02, .56), (-.045, .52), (-.045, .3), (-.1, .28), (-.17, .22), (-.18, .15), (-.13, .1)], .07, (-.4, -.14, 1.64), (0, -8, 0), bevel=.02, segments=2, mat=m('rubber', '2f7fe0', 'Foam'))
    part(foam, (-.4, -.14, 1.64), 'Body')


# ---------- the ring and the food ----------
def boxing_ring():
    """A 4.4 m ring on a 30 cm stage, with posts, pads and three ropes. One corner is red and one is blue."""
    canvas, skirt, metal, white = m('fabric', 'dfe6ea'), m('fabric', '7a1620'), m('metal', 'b9c0c8'), m('fabric', 'f6f2ea')
    P = [rbox('deck', (4.4, 4.4, .05), (0, 0, .285), r=.015, mat=canvas), box('core', (4.3, 4.3, .25), (0, 0, .135), bevel=.01, mat=skirt)]
    P += [ring('circle', .82, .014, (0, 0, .311), sides=48, tube_sides=4, mat=m('fabric', 'c22a36')), *[rbox(f'e{i}', (4.36 if i < 2 else .1, .1 if i < 2 else 4.36, .012), (0 if i < 2 else (i * 2 - 5) * 2.13, (i * 2 - 1) * 2.13 if i < 2 else 0, .309), r=.004, mat=m('fabric', '2a4f86')) for i in range(4)]]
    for i in range(4):  # pleats round the stage
        for k in range(22):
            u = -2.1 + k * .2
            x, y = ((u, -2.155), (u, 2.155), (-2.155, u), (2.155, u))[i]
            P.append(box(f'pl{i}{k}', (.1, .03, .24) if i < 2 else (.03, .1, .24), (x, y, .135), bevel=.012, mat=skirt if k % 2 else m('fabric', '93202b')))
    q = 1.98
    for i, (sx, sy) in enumerate(((1, -1), (-1, 1), (1, 1), (-1, -1))):
        c = ('d6222b', '2a66c8', 'f3efe4', 'f3efe4')[i]
        P += [cylinder(f'po{i}', .05, 1.36, (sx * q, sy * q, .96), sides=18, mat=m('gloss', 'aeb6c0')), sphere(f'pk{i}', .062, (sx * q, sy * q, 1.66), sides=16, mat=m('metal', 'd9b45a'))]
        P.append(rbox(f'pad{i}', (.2, .13, .98), (sx * (q - .1), sy * (q - .1), 1.02), (0, 0, 45 if sx * sy < 0 else -45), r=.045, mat=m('gloss', c), seg=3))
    for j, (z, c) in enumerate(((.66, '2a66c8'), (1.02, 'f3efe4'), (1.38, 'd6222b'))):
        for i in range(4):
            a, b = ((-q, -q), (q, -q), (q, q), (-q, q))[i], ((q, -q), (q, q), (-q, q), (-q, -q))[i]
            sag = .02 + j * .004
            P.append(tube(f'ro{i}{j}', [(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, z - 4 * sag * k * (1 - k)) for k in (.03, .2, .4, .6, .8, .97)], .021, sides=8, mat=m('fabric', c)))
    # a stool, a bucket and a towel in the blue corner
    P += [cylinder('s1', .16, .035, (-1.45, 1.45, .74), sides=22, bevel=.01, mat=m('gloss', '2a66c8')), *[tube(f's2{i}', [(-1.45 + .1 * math.cos(a), 1.45 + .1 * math.sin(a), .73), (-1.45 + .16 * math.cos(a), 1.45 + .16 * math.sin(a), .31)], .014, sides=7, mat=metal) for i, a in enumerate(math.radians(45 + 90 * k) for k in range(4))]]
    P += [lathe('b1', [(0, .312), (.085, .312), (.115, .5), (.122, .5), (.122, .51), (.106, .51), (.078, .33), (0, .33)], (-1.05, 1.68, 0), sides=22, mat=metal), cylinder('b2', .1, .01, (-1.05, 1.68, .47), sides=20, mat=m('gloss', '8fc4d8'))]
    P += [rbox('tw', (.2, .06, .3), (-1.1, 1.965, 1.28), r=.02, mat=white)]
    part(join('Body', P), (0, 0, 0))


def ring_bell():
    """A brass ringside bell on a wooden board, 26 cm tall. Hammer swings at its hinge."""
    wood, brass, dark = m('wood', '7a4a28'), m('metal', 'e6b84a'), m('metal', '6a7078')
    P = [rbox('base', (.3, .16, .03), (0, 0, .015), r=.008, mat=wood), rbox('back', (.3, .025, .23), (0, .065, .13), r=.008, mat=wood), cylinder('ax', .01, .07, (-.03, .025, .15), (90, 0, 0), sides=12, mat=dark),
         lathe('bell', [(0, .05), (.02, .05), (.05, .042), (.078, .018), (.088, 0), (.082, -.002), (.07, .014), (.045, .034), (0, .04)], (-.03, .02, .15), (90, 0, 0), sides=32, mat=brass), sphere('nut', .014, (-.03, -.034, .15), sides=12, mat=dark)]
    part(join('Body', P), (0, 0, 0))
    h = [tube('h1', [(.115, .02, .05), (.1, .02, .12), (.072, .01, .165)], .006, sides=8, mat=dark), sphere('h2', .017, (.068, .005, .172), sides=14, mat=dark)]
    part(join('Hammer', h), (.115, .02, .05), 'Body')


def pizza_box():
    """An open pizza box, 50 cm wide, with most of a pizza in it. Something has been at it."""
    card, crust, cheese, red = m('paper', 'c9a06a'), m('fabric', 'c98438'), m('gloss', 'f6bf45'), m('gloss', 'b8322a')
    P = [box('b0', (.5, .5, .008), (0, 0, .004), bevel=.001, mat=card)]
    P += [box(f'b{i}', (.5, .008, .055) if i < 2 else (.008, .5, .055), (0, (i * 2 - 1) * .247, .03) if i < 2 else ((i * 2 - 5) * .247, 0, .03), bevel=.001, mat=card) for i in range(4)]
    P += [box('lid', (.5, .008, .5), (0, .33, .29), (-18, 0, 0), bevel=.001, mat=card), box('print', (.34, .004, .3), (0, .323, .29), (-18, 0, 0), bevel=0, mat=m('paper', 'c23a30'))]
    a0, a1 = math.radians(-60), math.radians(255)  # one slice is gone
    arcp = [(.2 * math.cos(a0 + (a1 - a0) * i / 30), .2 * math.sin(a0 + (a1 - a0) * i / 30)) for i in range(31)]
    pie = extrude('pie', [(0, 0)] + arcp, .016, (0, 0, .018), (90, 0, 0), bevel=.003, mat=cheese)
    rim = tube('rim', [(x * 1.03, -y * 1.03, .022) for x, y in arcp], [.012] + [.019] * 29 + [.012], sides=8, mat=crust)
    pep = [cylinder(f'p{i}', .027, .006, (r * math.cos(a), -r * math.sin(a), .029), sides=16, bevel=.002, mat=red) for i, (r, a) in enumerate(((.12, .1), (.13, 1.0), (.12, 2.0), (.135, 2.9), (.11, 3.8), (.05, 1.5), (.055, 3.2)))]
    part(join('Body', [*P, pie, rim, *pep]), (0, 0, 0))


def bug_spray():
    """A spray can, 34 cm tall, with a crossed-out roach on the label."""
    body, metal, white = m('gloss', '2f8f4e', 'Can'), m('metal', 'c3c9d0'), m('paper', 'fbfaf3')
    P = [lathe('c', [(0, 0), (.05, 0), (.055, .006), (.055, .235), (.05, .25), (.034, .268), (0, .27)], sides=32, mat=body), *[lathe(f'r{i}', [(.05, z - .005), (.0575, z - .003), (.0575, z + .003), (.05, z + .005)], sides=32, mat=metal) for i, z in enumerate((.007, .238))],
         lathe('cap', [(.034, .262), (.036, .27), (.034, .318), (.022, .33), (0, .332)], sides=24, mat=m('gloss', 'd6222b')), cylinder('noz', .006, .014, (0, -.036, .305), (90, 0, 0), sides=10, mat=white),
         cylinder('lab', .042, .012, (0, -.0505, .135), (90, 0, 0), sides=30, bevel=.002, mat=white), sphere('bug', (.013, .004, .023), (0, -.0575, .135), sides=12, mat=m('gloss', '5b2a10')),
         ring('no', .036, .0045, (0, -.058, .135), (90, 0, 0), sides=28, tube_sides=6, mat=m('gloss', 'd6222b')), rbox('sl', (.07, .005, .008), (0, -.061, .135), (0, 45, 0), r=.002, mat=m('gloss', 'd6222b'))]
    P += [tube(f'l{s}{i}', [(s * .01, -.0575, .135 + (i - 1) * .011), (s * .026, -.057, .135 + (i - 1) * .018)], .0016, sides=4, mat=m('gloss', '5b2a10')) for s in (1, -1) for i in range(3)]
    part(join('Body', P), (0, 0, 0))


MODELS = {f.__name__: f for f in (roach, roach_boxer, roach_fan, boxing_ring, ring_bell, pizza_box, bug_spray)}
if __name__ == '__main__':
    run(MODELS)

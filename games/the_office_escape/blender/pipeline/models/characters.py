"""Everyone who works here. Parts are separate nodes that the game rotates (src/world/npc.js)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_style import *


def eyes(x, y, z, r, parent, iris='5a3a22', lids=None, gap=1.0, look=.0):
    """White eyeballs with iris and pupil, each its own part so it can look around."""
    for s, side in ((1, 'L'), (-1, 'R')):
        c = (s * x, y, z)
        ball_ = sphere(f'e{side}', r, c, sides=20, mat=m('gloss', 'ffffff'))
        ir = sphere(f'i{side}', (r * .56, r * .22, r * .56), (c[0] - s * r * look, y - r * .86, z), sides=16, mat=m('gloss', iris))
        pu = sphere(f'p{side}', (r * .32, r * .16, r * .32), (c[0] - s * r * look, y - r * 1.0, z), sides=12, mat=m('gloss', '0a0a0c'))
        gl = sphere(f'g{side}', r * .11, (c[0] - s * r * look + r * .18, y - r * 1.1, z + r * .2), sides=8, mat=m('glow', 'ffffff'))
        e = join(f'Eye{side}', [ball_, ir, pu, gl])
        part(e, c, parent)
        if lids:
            lid = sphere(f'Lid{side}', r * 1.1, c, sides=20, mat=lids)
            cutter = box('c', (r * 4, r * 4, r * 4), (c[0], y, z - r * 2))
            cut(lid, cutter)
            part(lid, c, parent)


def employee():
    skin = m('skin', 'f0c09a', 'Skin')
    shirt = m('fabric', 'a9c4ee', 'Shirt')
    pants = m('fabric', '2b303c', 'Pants')
    hips = m('fabric', '2b303c', 'Hips')
    tie = m('fabric', 'a4262c', 'Tie')
    hair = m('rubber', '3a2417', 'Hair')
    shoe = m('gloss', '2a1c14', 'Shoe')
    dark = m('gloss', '17181c')

    # torso
    torso = blob('torso', [ball((0, 0, .97), (.165, .125, .12)), ball((0, -.01, 1.08), (.17, .128, .13)),
                           ball((0, 0, 1.2), (.185, .12, .12)), ball((.14, 0, 1.25), .075), ball((-.14, 0, 1.25), .075),
                           ball((0, 0, 1.33), (.075, .07, .06))], res=.018, mat=shirt)
    collar = [extrude('cl', [(0, 0), (.085, .03), (.075, -.045)], .012, (.005, -.088, 1.335), (-18, 0, 12), bevel=.003, mat=shirt),
              extrude('cr', [(0, 0), (-.085, .03), (-.075, -.045)], .012, (-.005, -.088, 1.335), (-18, 0, -12), bevel=.003, mat=shirt)]
    belt = lathe('belt', [(.168, -.018), (.178, -.016), (.178, .016), (.168, .018)], (0, 0, .885), sides=24, mat=dark)
    warp(belt, lambda p: np.column_stack([p[:, 0], p[:, 1] * .78, p[:, 2]]))
    buckle = rbox('buckle', (.05, .012, .034), (0, -.142, .885), r=.004, mat=m('metal', 'd9b45a'))
    hipb = blob('hipb', [ball((0, 0, .83), (.165, .13, .085)), ball((.085, 0, .79), .09), ball((-.085, 0, .79), .09)], res=.02, mat=hips)
    pocket = rbox('pocket', (.07, .01, .075), (.085, -.134, 1.17), (-4, 0, 14), r=.004, mat=shirt)
    body = join('Body', [torso, *collar, belt, buckle, hipb, pocket])
    part(body, (0, 0, .85))
    knot = extrude('k', [(-.026, 0), (.026, 0), (.017, -.04), (-.017, -.04)], .026, (0, -.108, 1.32), (-12, 0, 0), bevel=.006, mat=tie)
    blade = extrude('b', [(-.017, 0), (.017, 0), (.04, -.3), (0, -.345), (-.04, -.3)], .012, (0, -.142, 1.285), (3, 0, 0), bevel=.004, mat=tie)
    part(join('Tie', [knot, blade]), (0, -.12, 1.31), 'Body')
    lany = tube('l1', [(.06, .04, 1.36), (.085, -.07, 1.31), (.075, -.135, 1.18), (.055, -.152, 1.05)], .006, sides=6, mat=m('fabric', '2a66c8'))
    lany2 = tube('l2', [(-.06, .04, 1.36), (-.075, -.07, 1.31), (-.03, -.145, 1.18), (.052, -.155, 1.05)], .006, sides=6, mat=m('fabric', '2a66c8'))
    card = rbox('card', (.062, .006, .085), (.055, -.158, 1.0), (2, 0, 6), r=.004, mat=m('plastic', 'f4f6fa'))
    cardf = rbox('cardf', (.034, .004, .034), (.053, -.1625, 1.012), (2, 0, 6), r=.003, mat=m('plastic', '3a79d8'))
    part(join('Badge', [lany, lany2, card, cardf]), (0, 0, 1.36), 'Body')

    # head
    head = blob('headb', [ball((0, 0, 1.56), (.165, .165, .165)), ball((0, -.02, 1.475), (.135, .135, .11)),
                          ball((0, -.055, 1.43), (.09, .09, .062)), *limb([(0, 0, 1.31), (0, 0, 1.42)], [.06, .065]),
                          ball((.168, .01, 1.52), (.022, .036, .045)), ball((-.168, .01, 1.52), (.022, .036, .045)),
                          ball((.075, -.1, 1.465), .055), ball((-.075, -.1, 1.465), .055)], res=.0165, mat=skin)
    nose = blob('nose', [ball((0, -.185, 1.505), (.03, .034, .028)), ball((0, -.165, 1.54), (.018, .02, .03))], res=.009, mat=skin)
    h = join('Head', [head, nose])
    part(h, (0, 0, 1.36), 'Body')
    eyes(.064, -.128, 1.568, .05, 'Head', lids=skin, look=.12)
    for s, side in ((1, 'L'), (-1, 'R')):
        b = tube(f'Brow{side}', [(s * .022, -.183, 1.64), (s * .065, -.185, 1.656), (s * .115, -.152, 1.638)], [.011, .013, .007], sides=8, mat=hair)
        part(b, (s * .065, -.18, 1.645), 'Head')
    mouth = sphere('mo', (.045, .014, .018), (0, 0, 0), sides=18, mat=m('gloss', '5a1520'))
    teeth = rbox('te', (.054, .012, .009), (0, -.007, .0095), r=.003, mat=m('gloss', 'ffffff'))
    mo = join('Mouth', [mouth, teeth])
    warp(mo, lambda p: np.column_stack([p[:, 0], p[:, 1] - .1735 + 2.2 * p[:, 0] ** 2, p[:, 2] + 1.425]))
    part(mo, (0, -.172, 1.425), 'Head')

    # hair styles (the game shows one)
    cap = [ball((0, .025, 1.61), (.178, .172, .155)), ball((0, .07, 1.53), (.168, .13, .13)),
           ball((.165, .03, 1.58), (.022, .04, .06)), ball((-.165, .03, 1.58), (.022, .04, .06))]
    face = [ball((0, -.17, 1.52), (.15, .16, .125), hole=True)]
    A = blob('HairQuiff', cap + [ball((-.06, -.1, 1.735), (.07, .075, .045)), ball((.03, -.13, 1.745), (.07, .07, .05)),
                                 ball((.1, -.08, 1.715), (.055, .07, .045)), ball((-.02, -.04, 1.765), (.1, .09, .04)),
                                 ball((.06, .05, 1.75), (.08, .08, .04))] + face, res=.0165, mat=hair)
    B = blob('HairBob', cap + [ball((.16, .02, 1.44), (.045, .085, .11)), ball((-.16, .02, 1.44), (.045, .085, .11)),
                               ball((0, .13, 1.43), (.14, .05, .12)), ball((.07, -.1, 1.715), (.1, .07, .035)), ball((-.07, -.09, 1.715), (.08, .07, .035)),
                               ball((.155, -.02, 1.35), (.04, .06, .035)), ball((-.155, -.02, 1.35), (.04, .06, .035))] + face, res=.0165, mat=hair)
    C = blob('HairBald', [ball((.16, .04, 1.53), (.03, .075, .055)), ball((-.16, .04, 1.53), (.03, .075, .055)),
                          ball((.1, .13, 1.52), (.07, .055, .055)), ball((-.1, .13, 1.52), (.07, .055, .055)), ball((0, .155, 1.52), (.08, .035, .055))], res=.0165, mat=hair)
    D = blob('HairBun', cap + [ball((0, .07, 1.79), .075), ball((.05, -.1, 1.71), (.11, .07, .03)), ball((-.06, -.1, 1.71), (.1, .07, .03))] + face, res=.0165, mat=hair)
    for o in (A, B, C, D):
        part(o, (0, 0, 1.36), 'Head')
    gl = [ring(f'g{s}', .063, .0085, (s * .068, -.186, 1.565), (90, 0, s * 8), sides=24, mat=dark) for s in (1, -1)]
    gl += [tube('gb', [(-.008, -.196, 1.575), (.008, -.196, 1.575)], .007, mat=dark)]
    gl += [tube(f'gt{s}', [(s * .13, -.176, 1.572), (s * .176, -.06, 1.575), (s * .178, .03, 1.555)], .0065, sides=6, mat=dark) for s in (1, -1)]
    part(join('Glasses', gl), (0, 0, 1.36), 'Head')
    mus = blob('Moustache', [*limb([(0, -.19, 1.463), (.05, -.182, 1.46), (.1, -.15, 1.44)], [.016, .021, .007]),
                             *limb([(0, -.19, 1.463), (-.05, -.182, 1.46), (-.1, -.15, 1.44)], [.016, .021, .007])], res=.009, mat=hair)
    part(mus, (0, 0, 1.36), 'Head')
    cm = m('fabric', '3e5a78', 'Cap')
    cp = lathe('cp', [(.188, 0), (.19, .05), (.165, .12), (.1, .16), (0, .172), (0, .165), (.09, .15), (.17, .05), (.175, 0), (.188, 0)], (0, .015, 1.63), (6, 0, 0), sides=24, mat=cm)
    br = extrude('br', [(-.13, 0)] + [(x, -z) for x, z in arc(0, 0, .15, 170, 10, 10)][0:0] + [(-.12, -.09), (-.06, -.13), (0, -.14), (.06, -.13), (.12, -.09), (.13, 0)], .012, (0, -.14, 1.645), (-82, 0, 0), bevel=.004, mat=cm)
    part(join('Cap', [cp, br]), (0, 0, 1.36), 'Head')
    ph = extrude('PaperHat', [(-.19, 0), (.19, 0), (.15, .1), (0, .17), (-.15, .1)], .2, (0, .01, 1.66), (4, 0, 90), bevel=.02, mat=m('paper', 'f6f2e6'))
    part(ph, (0, 0, 1.36), 'Head')
    pa = [cylinder('pc', .085, .2, (0, 0, 1.84), r2=.004, sides=20, mat=m('paper', 'e8457a')), sphere('pp', .028, (0, 0, 1.945), mat=m('fabric', 'ffd84a'))]
    pa += [ring(f'pr{i}', .083 - i * .027, .007, (0, 0, 1.755 + i * .06), sides=20, tube_sides=6, mat=m('paper', '58d8f0')) for i in range(3)]
    part(join('PartyHat', pa), (0, 0, 1.36), 'Head')

    # arms: shoulder, then elbow
    for s, side in ((1, 'L'), (-1, 'R')):
        up = blob(f'Arm{side}', limb([(s * .185, 0, 1.25), (s * .235, .005, 1.13), (s * .25, .005, 1.02)], [.066, .057, .052]), res=.016, mat=shirt)
        part(up, (s * .19, 0, 1.25), 'Body')
        sl = blob(f'sl{side}', limb([(s * .25, .005, 1.02), (s * .26, -.012, .9)], [.051, .046]), res=.016, mat=shirt)
        cuff = cylinder(f'cu{side}', .05, .035, (s * .262, -.014, .875), sides=16, bevel=.006, mat=shirt)
        hand = blob(f'ha{side}', [ball((s * .264, -.018, .82), (.028, .04, .042)), *limb([(s * .262, -.052, .83), (s * .256, -.07, .79)], [.015, .013]),
                                  *[q for k in range(4) for q in limb([(s * .266, -.045 + k * .019, .795), (s * .258, -.047 + k * .019, .745 + abs(k - 1.5) * .006)], [.0125, .0115])]], res=.0095, mat=skin)
        fa = join(f'Fore{side}', [sl, cuff, hand])
        part(fa, (s * .25, .005, 1.02), f'Arm{side}')
        if s == -1:
            w = cylinder('Watch', .056, .03, (s * .262, -.014, .9), sides=16, bevel=.005, mat=dark)
            part(w, (s * .25, .005, 1.02), f'Fore{side}')
        # legs: hip, then knee
        th = blob(f'Leg{side}', limb([(s * .085, 0, .8), (s * .092, -.005, .62), (s * .095, 0, .46)], [.088, .077, .066]), res=.018, mat=pants)
        part(th, (s * .085, 0, .8), 'Body')
        sh = blob(f'sh{side}', limb([(s * .095, 0, .46), (s * .097, .008, .28), (s * .098, .006, .11)], [.066, .062, .052]), res=.018, mat=pants)
        hem = cylinder(f'he{side}', .062, .05, (s * .098, .004, .105), sides=16, bevel=.008, mat=pants)
        sock = cylinder(f'so{side}', .042, .06, (s * .098, .004, .075), sides=12, mat=m('fabric', 'e9e4d8', 'Sock'))
        foot = blob(f'fo{side}', [ball((s * .1, .02, .045), (.05, .06, .044)), ball((s * .104, -.075, .04), (.052, .085, .038))], res=.0125, mat=shoe)
        sole = extrude(f'sl{side}', [(s * .1 - .05, .07), (s * .1 + .05, .07), (s * .104 + .056, -.06), (s * .104 + .045, -.14), (s * .104, -.165), (s * .104 - .045, -.14), (s * .104 - .056, -.06)], .018, (0, 0, .009), (90, 0, 0), bevel=.004, mat=m('rubber', '15110f'))
        # extrude lies in XZ; turned flat, its outline's z became -y, so mirror it back
        warp(sole, lambda p: np.column_stack([p[:, 0], -p[:, 1], p[:, 2]]))
        part(join(f'Shin{side}', [sh, hem, sock, foot, sole]), (s * .095, 0, .46), f'Leg{side}')
        bx = lathe(f'Boxer{side}', [(.085, .1), (.1, .06), (.112, -.1), (.104, -.1), (.09, .06), (.075, .1), (.085, .1)], (s * .09, 0, .74), sides=20, mat=m('fabric', 'f7f2e8', 'Boxer'))
        dots = scatter(f'dt{side}', bx, sphere('dot', (.016, .016, .005), mat=m('fabric', 'e0405a', 'Dots')), 14, seed=3, where=lambda p, n: np.hypot(p[:, 0] - s * .09, p[:, 1]) > .085)
        part(join(f'Boxer{side}', [bx, dots]), (s * .085, 0, .8), f'Leg{side}')


def dino():
    """An employee in an inflatable T. rex costume: a face looks out of the neck window."""
    g, b, d = m('gloss', '6fbf4a', 'Suit'), m('gloss', 'f3e3a0'), m('gloss', '3f8a35')
    bodyb = blob('b', [ball((0, .03, .85), (.36, .34, .4)), ball((0, 0, 1.25), (.26, .24, .28)), ball((0, -.02, 1.62), (.2, .2, .24)),
                       *limb([(0, .2, .7), (0, .55, .5), (0, .85, .48), (0, 1.02, .58)], [.26, .17, .1, .05])], res=.035, mat=g)
    tint(bodyb, (0, 0, 0), amount=0)
    paint(bodyb, b, where=lambda p, n: (p[:, 1] < -.1) & (np.abs(p[:, 0]) < .2 - .12 * np.abs(p[:, 2] - .85)) & (p[:, 2] < 1.25))
    spikes = [extrude(f's{i}', [(-.07, 0), (.07, 0), (0, .13)], .035, at, (rx, 0, 90), bevel=.01, mat=d) for i, (at, rx) in enumerate(
        [((0, .2, 1.72), -70), ((0, .25, 1.42), -75), ((0, .33, 1.12), -75), ((0, .4, .84), -50), ((0, .58, .64), -15), ((0, .8, .57), 5)])]
    hole = cylinder('h', .115, .05, (0, -.2, 1.5), (83, 0, 0), sides=24, mat=m('glass', 'bfe4ff'))
    rim = ring('r', .118, .016, (0, -.205, 1.5), (83, 0, 0), sides=24, mat=d)
    face = sphere('f', (.1, .06, .1), (0, -.16, 1.5), mat=m('skin', 'f0c09a'))
    smile = rbox('sm', (.05, .01, .012), (0, -.222, 1.46), r=.004, mat=m('gloss', '5a1520'))
    ey = [sphere(f'ey{s}', .017, (s * .035, -.215, 1.515), sides=10, mat=m('gloss', '111114')) for s in (1, -1)]
    valve = cylinder('v', .03, .04, (.25, .2, .95), (0, 90, 30), sides=12, mat=m('plastic', 'dddddd'))
    part(join('Body', [bodyb, *spikes, rim, face, smile, *ey, valve]), (0, 0, .45))
    part(hole, (0, 0, .45), 'Body'); hole.name = 'GlassFace'
    h = blob('h', [ball((0, -.02, 1.93), (.2, .22, .18)), ball((0, -.26, 1.9), (.155, .22, .1))], res=.03, mat=g)
    no = [sphere(f'n{s}', .018, (s * .06, -.46, 1.95), sides=8, mat=d) for s in (1, -1)]
    part(join('Head', [h, *no]), (0, .02, 1.82), 'Body')
    te = [cylinder(f't{i}', .018, .045, (math.cos(a) * .125, -.28 + math.sin(a) * .18, 1.815), r2=.001, rot=(180, 0, 0), sides=8, mat=m('gloss', 'ffffff')) for i, a in enumerate([math.radians(180 + k * 22.5) for k in range(9)])]
    part(join('Teeth', te), (0, .02, 1.82), 'Head')
    jaw = blob('Jaw', [ball((0, -.2, 1.77), (.135, .22, .05))], res=.028, mat=g)
    part(jaw, (0, 0, 1.78), 'Head')
    eyes(.11, -.12, 2.06, .055, 'Head', iris='d8a020', look=.1)
    for s, side in ((1, 'L'), (-1, 'R')):
        a = blob(f'Arm{side}', limb([(s * .22, -.12, 1.2), (s * .3, -.28, 1.12), (s * .27, -.38, 1.16)], [.07, .05, .045]), res=.025, mat=g)
        cl = [cylinder(f'c{side}{k}', .014, .05, (s * (.25 + k * .035), -.42, 1.17), (70, 0, 0), r2=.001, sides=6, mat=m('gloss', 'f7f3e2')) for k in range(2)]
        part(join(f'Arm{side}', [a, *cl]), (s * .22, -.1, 1.2), 'Body')
        le = blob(f'l{side}', [ball((s * .2, 0, .5), (.17, .2, .25)), *limb([(s * .21, 0, .3), (s * .22, -.02, .12)], [.12, .1]), ball((s * .23, -.1, .075), (.12, .2, .075))], res=.03, mat=g)
        cl = [sphere(f'tl{side}{k}', (.03, .045, .03), (s * .23 + (k - 1) * .07, -.29, .04), sides=8, mat=m('gloss', 'f7f3e2')) for k in range(3)]
        part(join(f'Leg{side}', [le, *cl]), (s * .2, 0, .55), 'Body')


def penguin():
    bk, wh, og = m('fabric', '1c2230'), m('fabric', 'f5f7fa'), m('gloss', 'f29a2e')
    suit = m('fabric', '39435c')
    b = blob('b', [ball((0, 0, .38), (.235, .215, .3)), ball((0, 0, .62), (.18, .17, .2))], res=.016, mat=suit)
    paint(b, m('fabric', 'fafafa'), where=lambda p, n: (p[:, 1] < -.08) & (np.abs(p[:, 0]) < .02 + .26 * (p[:, 2] - .25)) & (p[:, 2] > .28))
    paint(b, bk, where=lambda p, n: p[:, 2] < .16)
    bt = [sphere(f'bt{i}', .012, (0, -.222 - (.008 if i else 0), .24 - i * .07), sides=8, mat=m('metal', 'd9b45a')) for i in range(2)]
    lap = [extrude(f'lp{s}', [(0, 0), (s * .07, .04), (s * .085, .25), (s * .03, .3)], .018, (s * .012, -.2, .34), (-14, 0, s * 10), bevel=.005, mat=m('fabric', '2a3247')) for s in (1, -1)]
    knot = extrude('k', [(-.024, 0), (.024, 0), (.015, -.035), (-.015, -.035)], .024, (0, -.188, .67), (-10, 0, 0), bevel=.005, mat=m('fabric', 'c23038', 'Tie'))
    bl = extrude('bl', [(-.015, 0), (.015, 0), (.036, -.2), (0, -.24), (-.036, -.2)], .014, (0, -.2, .637), (-9, 0, 0), bevel=.004, mat=m('fabric', 'c23038', 'Tie'))
    tail = blob('t', limb([(0, .16, .12), (0, .27, .07)], [.06, .025]), res=.02, mat=bk)
    part(join('Body', [b, *bt, *lap, knot, bl, tail]), (0, 0, .08))
    h = blob('h', [ball((0, 0, .86), (.165, .16, .155)), ball((0, 0, .75), (.13, .125, .08))], res=.02, mat=bk)
    paint(h, wh, where=lambda p, n: (p[:, 1] < -.05) & (np.hypot(np.abs(p[:, 0]) - .06, (p[:, 2] - .84) * .75) < .075))
    bk1 = cylinder('bk', .048, .12, (0, -.2, .82), (96, 0, 0), r2=.008, sides=14, mat=og)
    part(join('Head', [h, bk1]), (0, 0, .74), 'Body')
    eyes(.06, -.128, .885, .034, 'Head', iris='27303f', lids=bk, look=.1)
    for s, side in ((1, 'L'), (-1, 'R')):
        w = blob(f'Arm{side}', [ball((s * .235, 0, .5), (.04, .085, .1)), ball((s * .27, 0, .37), (.032, .075, .13)), ball((s * .285, .0, .25), (.022, .05, .07))], res=.018, mat=suit)
        paint(w, bk, where=lambda p, n: p[:, 2] < .24)
        part(w, (s * .2, 0, .57), 'Body')
        f = blob(f'Leg{side}', [ball((s * .09, -.05, .03), (.06, .1, .028)), ball((s * .09 - .035, -.14, .025), (.025, .035, .022)), ball((s * .09, -.15, .025), (.025, .04, .022)), ball((s * .09 + .035, -.14, .025), (.025, .035, .022)), ball((s * .09, 0, .07), (.04, .04, .05))], res=.013, mat=og)
        part(f, (s * .09, 0, .1), 'Body')


def chicken():
    wh, rd, og = m('rubber', 'fbf7ee', 'Feather'), m('rubber', 'd8342f'), m('gloss', 'f0a030')
    b = blob('b', [ball((0, .02, .3), (.14, .18, .14)), ball((0, -.07, .36), (.11, .11, .12)), *limb([(0, .14, .36), (0, .24, .5)], [.1, .045]),
                   *limb([(.03, .14, .34), (.05, .25, .43)], [.08, .035]), *limb([(-.03, .14, .34), (-.05, .25, .43)], [.08, .035])], res=.016, mat=wh)
    part(b, (0, 0, .2)); b.name = 'Body'
    h = blob('h', [ball((0, -.12, .55), (.078, .08, .085)), *limb([(0, -.08, .4), (0, -.11, .5)], [.08, .06])], res=.013, mat=wh)
    comb = blob('c', [ball((0, -.14, .645), (.014, .03, .03)), ball((0, -.1, .66), (.014, .03, .038)), ball((0, -.06, .64), (.014, .028, .03)), ball((.016, -.19, .465), (.014, .014, .03)), ball((-.016, -.19, .465), (.014, .014, .03))], res=.008, mat=rd)
    bk = cylinder('bk', .026, .07, (0, -.215, .535), (98, 0, 0), r2=.003, sides=12, mat=og)
    part(join('Head', [h, comb, bk]), (0, -.07, .42), 'Body')
    eyes(.038, -.176, .572, .021, 'Head', iris='d08a20')
    kn = extrude('k', [(-.016, 0), (.016, 0), (.01, -.024), (-.01, -.024)], .016, (0, -.178, .425), (-8, 0, 0), bevel=.003, mat=m('fabric', 'c22a36', 'Tie'))
    tb = extrude('tb', [(-.01, 0), (.01, 0), (.026, -.13), (0, -.16), (-.026, -.13)], .01, (0, -.188, .4), (-4, 0, 0), bevel=.003, mat=m('fabric', 'c22a36', 'Tie'))
    part(join('Tie', [kn, tb]), (0, -.17, .42), 'Body')
    for s, side in ((1, 'L'), (-1, 'R')):
        w = blob(f'Arm{side}', [ball((s * .135, .0, .32), (.028, .1, .075)), ball((s * .145, .09, .3), (.022, .07, .045))], res=.013, mat=wh)
        part(w, (s * .12, -.06, .37), 'Body')
        lg = [cylinder(f'l{side}', .011, .17, (s * .055, .02, .1), sides=8, mat=og)] + [tube(f't{side}{k}', [(s * .055, .02, .014), (s * .055 + dx, dy, .01)], [.011, .006], sides=6, mat=og) for k, (dx, dy) in enumerate([(0, -.07), (.045, -.05), (-.045, -.05), (0, .07)])]
        part(join(f'Leg{side}', lg), (s * .055, .02, .19), 'Body')


def hamster():
    fu, be, pk = m('fabric', 'd99a55'), m('fabric', 'fdf0dc'), m('skin', 'f3a7a0')
    b = blob('b', [ball((0, 0, .24), (.22, .2, .24)), ball((0, -.02, .42), (.17, .16, .12))], res=.02, mat=fu)
    paint(b, be, where=lambda p, n: (p[:, 1] < -.07) & (np.abs(p[:, 0]) < .13))
    ves = lathe('ve', [(.2, .16), (.235, .25), (.215, .36), (.19, .4), (.205, .36), (.222, .25), (.19, .16), (.2, .16)], sides=28, mat=m('fabric', '3d4f6b'))
    cut(ves, box('c', (.14, .4, .6), (0, -.22, .3)))
    part(join('Body', [b, ves]), (0, 0, .05))
    h = blob('h', [ball((0, 0, .62), (.2, .18, .165)), ball((.09, -.1, .57), (.095, .085, .08)), ball((-.09, -.1, .57), (.095, .085, .08)), ball((0, -.15, .575), (.05, .05, .04))], res=.018, mat=fu)
    paint(h, be, where=lambda p, n: (p[:, 2] < .6) & (p[:, 1] < -.08))
    ear = []
    for s in (1, -1):
        ear += [sphere(f'e{s}', (.055, .022, .06), (s * .13, .02, .77), (0, s * 18, 0), sides=16, mat=fu), sphere(f'ei{s}', (.035, .014, .04), (s * .13, .0, .77), (0, s * 18, 0), sides=12, mat=pk)]
    no = sphere('n', (.022, .016, .016), (0, -.205, .59), sides=12, mat=pk)
    tt = [rbox(f'tt{s}', (.016, .008, .03), (s * .0085, -.192, .535), r=.002, mat=m('gloss', 'ffffff')) for s in (1, -1)]
    part(join('Head', [h, *ear, no, *tt]), (0, 0, .5), 'Body')
    eyes(.078, -.143, .655, .036, 'Head', iris='1a1210', lids=fu)
    gm = m('metal', 'd9b45a')
    gl = [ring(f'g{s}', .044, .0055, (s * .07, -.195, .63), (84, 0, s * 12), sides=20, mat=gm) for s in (1, -1)] + [tube('gb', [(-.028, -.206, .634), (.028, -.206, .634)], .005, mat=gm)]
    part(join('Glasses', gl), (0, -.18, .62), 'Head')
    for s, side in ((1, 'L'), (-1, 'R')):
        a = blob(f'Arm{side}', [*limb([(s * .17, -.06, .38), (s * .2, -.17, .33)], [.055, .045])], res=.016, mat=fu)
        pw = sphere(f'p{side}', .04, (s * .2, -.205, .32), sides=12, mat=pk)
        part(join(f'Arm{side}', [a, pw]), (s * .16, -.04, .4), 'Body')
        f = sphere(f'Leg{side}', (.06, .1, .035), (s * .11, -.14, .035), sides=14, mat=pk)
        part(f, (s * .11, 0, .05), 'Body')


def ghost():
    g = m('skin', 'cfe8ff', 'Ghost')
    b = lathe('b', [(0, 1.62), (.1, 1.6), (.17, 1.52), (.195, 1.4), (.2, 1.28), (.235, 1.12), (.25, .9), (.27, .6), (.32, .3), (.3, .28), (.25, .6), (.22, .9), (0, 1.1)], sides=36, mat=g)
    warp(b, lambda p: np.column_stack([p[:, 0], p[:, 1] * .85 + np.clip(.9 - p[:, 2], 0, 1) ** 2 * .35,
                                      p[:, 2] + np.clip(.75 - p[:, 2], 0, .5) * .34 * np.sin(np.arctan2(p[:, 1], p[:, 0]) * 6)]))
    part(b, (0, 0, .9)); b.name = 'Body'
    dk = m('gloss', '1b2a4a')
    face = [sphere(f'ey{s}', (.034, .02, .05), (s * .068, -.158, 1.44), sides=16, mat=dk) for s in (1, -1)] + [sphere('mo', (.028, .016, .034), (0, -.168, 1.33), sides=14, mat=dk)]
    face += [sphere(f'ch{s}', (.03, .012, .018), (s * .118, -.128, 1.365), sides=12, mat=m('skin', 'ff9ab8')) for s in (1, -1)]
    face += [sphere(f'hl{s}', .011, (s * .068 + .012, -.176, 1.46), sides=8, mat=m('glow', 'ffffff')) for s in (1, -1)]
    part(join('Face', face), (0, 0, 1.4), 'Body')
    hb = blob('HairBun', [ball((0, .03, 1.55), (.18, .16, .13)), ball((0, .04, 1.72), .075), ball((0, -.15, 1.47), (.16, .1, .1), hole=True)], res=.02, mat=m('skin', '9db9e8', 'Ghost'))
    part(hb, (0, 0, 1.4), 'Body')
    hs = [tube('h1', [(.195, 0, 1.45), (.16, 0, 1.6), (0, 0, 1.69), (-.16, 0, 1.6), (-.195, 0, 1.45)], .011, mat=dk), sphere('h2', (.03, .05, .05), (.195, 0, 1.43), sides=12, mat=dk), tube('h3', [(.2, -.02, 1.4), (.16, -.13, 1.33), (.06, -.19, 1.31)], .008, mat=dk), sphere('h4', .016, (.055, -.192, 1.31), sides=8, mat=dk)]
    part(join('Headset', hs), (0, 0, 1.4), 'Body')
    for s, side in ((1, 'L'), (-1, 'R')):
        a = blob(f'Arm{side}', limb([(s * .19, 0, 1.2), (s * .3, -.08, 1.08), (s * .34, -.2, 1.1)], [.07, .055, .05]), res=.022, mat=g)
        part(a, (s * .18, 0, 1.2), 'Body')


def mannequin():
    c, j = m('plastic', 'e9ddcb'), m('gloss', '8d7f6d')
    t = blob('t', [ball((0, 0, 1.0), (.14, .1, .13)), ball((0, 0, 1.2), (.17, .11, .13)), ball((.13, 0, 1.3), .06), ball((-.13, 0, 1.3), .06), *limb([(0, 0, 1.35), (0, 0, 1.47)], [.05, .045])], res=.02, mat=c)
    hp = blob('hp', [ball((0, 0, .88), (.145, .11, .1))], res=.02, mat=c)
    wr = cylinder('wr', .105, .02, (0, 0, .955), sides=20, mat=j)
    st = [cylinder('st', .015, .86, (0, .12, .43), sides=10, mat=m('metal', '9aa0a8')), cylinder('bs', .2, .02, (0, .05, .01), sides=24, bevel=.005, mat=m('metal', '9aa0a8'))]
    part(join('Body', [t, hp, wr, *st]), (0, 0, 0))
    h = blob('Head', [ball((0, 0, 1.63), (.095, .115, .135)), ball((0, -.03, 1.56), (.07, .085, .075)), ball((0, -.115, 1.62), (.018, .022, .035))], res=.014, mat=c)
    part(h, (0, 0, 1.48), 'Body')
    for s, side in ((1, 'L'), (-1, 'R')):
        jn = sphere(f'j{side}', .052, (s * .185, 0, 1.3), sides=14, mat=j)
        a = blob(f'a{side}', limb([(s * .2, 0, 1.27), (s * .225, 0, 1.05)], [.045, .036]), res=.016, mat=c)
        part(join(f'Arm{side}', [a, jn]), (s * .185, 0, 1.3), 'Body')
        f = blob(f'f{side}', [*limb([(s * .228, 0, 1.0), (s * .235, -.02, .82)], [.034, .027]), ball((s * .235, -.03, .75), (.018, .035, .05)), *limb([(s * .23, -.035, .73), (s * .225, -.04, .66)], [.018, .012])], res=.014, mat=c)
        part(join(f'Fore{side}', [f, sphere(f'fj{side}', .037, (s * .227, 0, 1.03), sides=12, mat=j)]), (s * .227, 0, 1.03), f'Arm{side}')
        l = blob(f'l{side}', [*limb([(s * .08, 0, .83), (s * .085, -.01, .5)], [.08, .052]), *limb([(s * .085, 0, .44), (s * .088, .01, .1)], [.05, .032]), ball((s * .09, -.05, .04), (.036, .09, .035))], res=.018, mat=c)
        part(join(f'Leg{side}', [l, sphere(f'k{side}', .052, (s * .085, -.005, .47), sides=12, mat=j)]), (s * .08, 0, .85), 'Body')


def spider():
    p, q = m('fabric', '7a5bd6', 'Fur'), m('fabric', 'f2c14e')
    b = blob('b', [ball((0, .3, .52), (.36, .4, .32)), ball((0, -.12, .46), (.24, .22, .2))], res=.035, mat=p)
    sp = scatter('sp', b, sphere('d', (.05, .05, .012), sides=12, mat=q), 16, seed=5, where=lambda pt, n: (pt[:, 1] > .2) & (n[:, 2] > .1))
    fu = tufts(f'fu', b, 220, .07, comb=(0, 1, .2), mat=p)
    part(join('Body', [b, sp, fu]), (0, 0, .45))
    h = blob('h', [ball((0, -.42, .52), (.24, .2, .21))], res=.03, mat=p)
    sm = tube('sm', [(-.1, -.6, .44), (-.05, -.618, .415), (.05, -.618, .415), (.1, -.6, .44)], .012, mat=m('gloss', '2a1038'))
    fg = [cylinder(f'f{s}', .018, .05, (s * .05, -.615, .39), (180, 0, 0), r2=.002, sides=8, mat=m('gloss', 'ffffff')) for s in (1, -1)]
    bl = [sphere(f'bl{s}', (.04, .02, .025), (s * .15, -.575, .47), sides=10, mat=m('skin', 'ff8ab0')) for s in (1, -1)]
    part(join('Head', [h, sm, *fg, *bl]), (0, -.28, .5), 'Body')
    eyes(.1, -.565, .6, .095, 'Head', iris='39b36b', lids=p, look=.12)
    for s in (1, -1):
        e = sphere(f'se{s}', .03, (s * .2, -.47, .71), sides=10, mat=m('gloss', '111118')); part(e, (s * .2, -.47, .71), 'Head')
    for i in range(4):
        for s, side in ((1, 'L'), (-1, 'R')):
            a = math.radians(-38 + i * 28); dx, dy = math.cos(a) * s, math.sin(a)
            l = tube(f'Leg{side}{i}', [(dx * .17, -.1 + dy * .15, .48), (dx * .5, -.08 + dy * .48, .86), (dx * .82, -.06 + dy * .82, .42), (dx * .95, -.05 + dy * .97, .0)], [.045, .04, .032, .02], sides=8, mat=p)
            k = sphere(f'kn{side}{i}', .055, (dx * .5, -.08 + dy * .48, .86), sides=10, mat=q)
            bt = sphere(f'bt{side}{i}', (.05, .06, .035), (dx * .95, -.06 + dy * .97, .03), sides=10, mat=m('gloss', 'e0455a'))
            part(join(f'Leg{side}{i}', [l, k, bt]), (dx * .17, -.1 + dy * .15, .48), 'Body')


def duck():
    y, o = m('gloss', 'ffd02e', 'Duck'), m('gloss', 'f58220')
    b = blob('b', [ball((0, .02, .2), (.24, .3, .17)), ball((0, -.05, .26), (.2, .2, .14)), *limb([(0, .22, .24), (0, .36, .38)], [.12, .05]), ball((.21, .05, .26), (.06, .17, .1)), ball((-.21, .05, .26), (.06, .17, .1))], res=.025, mat=y)
    cut(b, box('c', (2, 2, .2), (0, 0, -.085)))
    h = blob('h', [ball((0, -.12, .53), (.17, .17, .16)), *limb([(0, -.08, .3), (0, -.1, .42)], [.14, .12]), ball((0, -.08, .7), (.03, .04, .04))], res=.022, mat=y)
    bk = blob('bk', [ball((0, -.3, .52), (.085, .085, .022)), ball((0, -.3, .485), (.07, .065, .018)), ball((0, -.26, .51), (.06, .05, .035))], res=.013, mat=o)
    ey = []
    for s in (1, -1):
        ey += [sphere(f'e{s}', (.04, .02, .05), (s * .075, -.266, .6), sides=14, mat=m('gloss', '15151a')), sphere(f'g{s}', .013, (s * .075 + .012, -.287, .62), sides=8, mat=m('glow', 'ffffff'))]
    part(b, (0, 0, 0)); b.name = 'Body'
    part(join('Head', [h, bk, *ey]), (0, -.08, .38), 'Body')


def bear():
    f, l = m('fabric', 'a8703f'), m('fabric', 'e3bd8b')
    b = blob('b', [ball((0, 0, .24), (.17, .15, .19))], res=.02, mat=f)
    paint(b, l, where=lambda p, n: (p[:, 1] < -.04) & (np.hypot(p[:, 0], p[:, 2] - .23) < .1))
    bw = [extrude(f'bw{s}', [(0, .012), (s * .075, .045), (s * .075, -.045), (0, -.012)], .03, (0, -.165, .4), (-12, 0, 0), bevel=.01, mat=m('fabric', 'd23a4a')) for s in (1, -1)] + [sphere('bk', .02, (0, -.175, .4), sides=10, mat=m('fabric', 'a82636'))]
    part(join('Body', [b, *bw]), (0, 0, .05))
    h = blob('h', [ball((0, 0, .53), (.165, .145, .145)), ball((.12, .01, .655), (.055, .03, .055)), ball((-.12, .01, .655), (.055, .03, .055))], res=.018, mat=f)
    sn = sphere('sn', (.075, .055, .058), (0, -.135, .5), sides=16, mat=l)
    no = sphere('no', (.028, .018, .02), (0, -.188, .53), sides=12, mat=m('gloss', '15100c'))
    sm = tube('sm', [(-.035, -.183, .485), (0, -.19, .475), (.035, -.183, .485)], .005, mat=m('gloss', '15100c'))
    ey = [sphere(f'e{s}', .02, (s * .065, -.132, .575), sides=12, mat=m('gloss', '120c08')) for s in (1, -1)]
    part(join('Head', [h, sn, no, sm, *ey]), (0, 0, .4), 'Body')
    for s, side in ((1, 'L'), (-1, 'R')):
        part(blob(f'Arm{side}', limb([(s * .14, -.02, .35), (s * .25, -.07, .24)], [.06, .055]), res=.018, mat=f), (s * .13, 0, .36), 'Body')
        lg = blob(f'l{side}', limb([(s * .1, -.06, .09), (s * .15, -.24, .075)], [.075, .07]), res=.018, mat=f)
        pd = sphere(f'p{side}', (.045, .015, .045), (s * .155, -.31, .08), sides=12, mat=l)
        part(join(f'Leg{side}', [lg, pd]), (s * .1, -.05, .1), 'Body')


def creature():
    """The boss: a huge shaggy something in a shirt collar and tie, seen from the chest up."""
    f, d = m('fabric', '3f6f78'), m('gloss', '1c2c33')
    b = blob('b', [ball((0, 0, .55), (.95, .7, .75)), ball((0, -.02, 1.1), (.8, .6, .5)), ball((.7, 0, 1.2), .32), ball((-.7, 0, 1.2), .32)], res=.075, mat=f)
    fb = tufts('fb', b, 900, .22, comb=(0, .3, -1), mat=f, where=lambda p, n: p[:, 2] > .2)
    sh = [extrude(f'cl{s}', [(0, 0), (s * .34, .1), (s * .3, -.2)], .05, (s * .02, -.6, 1.42), (-18, 0, s * 12), bevel=.012, mat=m('fabric', 'f4f1e6')) for s in (1, -1)]
    kn = extrude('k', [(-.09, 0), (.09, 0), (.06, -.14), (-.06, -.14)], .1, (0, -.68, 1.4), (-10, 0, 0), bevel=.02, mat=m('fabric', 'b32430'))
    tb = extrude('tb', [(-.06, 0), (.06, 0), (.15, -.8), (0, -.95), (-.15, -.8)], .05, (0, -.74, 1.28), (4, 0, 0), bevel=.015, mat=m('fabric', 'b32430'))
    part(join('Body', [b, fb, *sh, kn, tb]), (0, 0, 0))
    h = blob('h', [ball((0, -.05, 1.95), (.62, .52, .5)), ball((0, -.3, 1.75), (.46, .36, .28)), ball((.5, 0, 2.2), .16), ball((-.5, 0, 2.2), .16)], res=.06, mat=f)
    fh = tufts('fh', h, 700, .18, comb=(0, 1, -.4), mat=f, where=lambda p, n: (p[:, 1] > -.42) | (p[:, 2] > 2.2))
    hn = [tube(f'hn{s}', [(s * .4, 0, 2.3), (s * .62, -.02, 2.52), (s * .66, -.1, 2.78), (s * .55, -.14, 2.95)], [.12, .095, .06, .0], sides=12, mat=m('gloss', 'e8dcc0')) for s in (1, -1)]
    no = sphere('no', (.13, .07, .09), (0, -.7, 1.9), sides=16, mat=d)
    gls = [ring(f'gl{s}', .2, .022, (s * .23, -.6, 2.08), (86, 0, s * 8), sides=28, mat=m('metal', 'd9b45a')) for s in (1, -1)] + [tube('glb', [(-.04, -.63, 2.1), (.04, -.63, 2.1)], .02, mat=m('metal', 'd9b45a'))]
    part(join('Head', [h, fh, *hn, no, *gls]), (0, 0, 1.5), 'Body')
    eyes(.23, -.46, 2.08, .14, 'Head', iris='e8b020', lids=f, look=.05)
    mo = sphere('mo', (.3, .08, .07), (0, -.6, 1.62), sides=20, mat=d)
    te = [cylinder(f'te{i}', .032, .09, (x, -.665 + abs(x) * .25, 1.655), (180, 0, 0), r2=.004, sides=8, mat=m('gloss', 'fff8e8')) for i, x in enumerate((-.2, -.1, 0, .1, .2))]
    part(join('Mouth', [mo, *te]), (0, -.6, 1.66), 'Head')
    for s, side in ((1, 'L'), (-1, 'R')):
        a = blob(f'a{side}', [*limb([(s * .8, -.05, 1.2), (s * 1.05, -.4, .9), (s * .85, -.95, .86)], [.24, .2, .17]), ball((s * .78, -1.12, .86), (.2, .2, .11))], res=.055, mat=f)
        ft = tufts(f'ft{side}', a, 260, .15, comb=(0, -.4, -1), mat=f)
        cl = [cylinder(f'c{side}{k}', .04, .14, (s * .78 + (k - 1) * .12, -1.34, .82), (80, 0, 0), r2=.004, sides=8, mat=m('gloss', 'e8dcc0')) for k in range(3)]
        part(join(f'Arm{side}', [a, ft, *cl]), (s * .75, 0, 1.2), 'Body')


MODELS = dict(employee=employee, dino=dino, penguin=penguin, chicken=chicken, hamster=hamster, ghost=ghost,
              mannequin=mannequin, spider=spider, duck=duck, bear=bear, creature=creature)
if __name__ == '__main__':
    run(MODELS)

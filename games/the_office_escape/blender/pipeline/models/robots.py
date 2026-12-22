"""The robots who make the games in The Office Cameo, and what they need to get through a day.

office_robot has the same joints as the employee in characters.py, so src/actors/actor.js moves both the
same way. It carries several heads and extras; the game shows one head and picks the extras.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_style import *

SHELL, TRIM, EYE, TIE = ('plastic', '6fb3c9', 'Shell'), ('gloss', 'f3efe4', 'Trim'), ('glow', '59d8ff', 'Eye'), ('fabric', 'c22a36', 'Tie')


def flex(name, a, b, r, n=6, deep=.8, sides=14, mat=None):
    """A ribbed rubber hose from a to b."""
    a, b = np.array(a, float), np.array(b, float)
    k = n * 2 + 1
    return tube(name, [tuple(a + (b - a) * i / (k - 1)) for i in range(k)], [r * (1 if i % 2 else deep) for i in range(k)], sides=sides, mat=mat)


def disc(name, r, h, at, mat, sides=24, bevel=.003):
    """A round button facing the front."""
    return cylinder(name, r, h, at, (90, 0, 0), sides=sides, bevel=bevel, mat=mat)


def office_robot():
    options(cull=False)  # the heads share one place, so they hide parts of each other here but not in the game
    shell, trim, eye, tie = m(*SHELL), m(*TRIM), m(*EYE), m(*TIE)
    metal, steel, dark, hose, screen = m('metal', 'c3c9d0'), m('metal', '7d858f'), m('plastic', '2b2f37'), m('rubber', '33373f'), m('gloss', '10151c')

    # ---- body: a bent-metal chest on a rubber waist
    chest = rbox('chest', (.4, .27, .39), (0, 0, 1.135), r=.055, mat=shell, seg=4)
    warp(chest, lambda p: np.column_stack([p[:, 0] * (.86 + .5 * (p[:, 2] - .94)), p[:, 1] * (.92 + .25 * (p[:, 2] - .94)), p[:, 2]]))
    seam = rbox('seam', (.372, .274, .012), (0, 0, 1.005), r=.004, mat=dark)
    waist = lathe('waist', [(0, .85)] + [(r, .853 + i * .03 + dz) for i in range(3) for r, dz in ((.1, 0), (.12, .006), (.126, .014), (.12, .022))] + [(.1, .945), (0, .945)], sides=24, mat=hose)
    warp(waist, lambda p: np.column_stack([p[:, 0], p[:, 1] * .82, p[:, 2]]))
    pelvis = rbox('pelvis', (.29, .21, .12), (0, 0, .79), r=.04, mat=shell, seg=3)
    belt = rbox('belt', (.27, .222, .026), (0, 0, .838), r=.008, mat=metal)
    collar = lathe('collar', [(0, 1.318), (.095, 1.318), (.098, 1.33), (.09, 1.345), (.066, 1.35), (0, 1.35)], sides=24, mat=metal)
    plate = rbox('plate', (.29, .02, .2), (0, -.138, 1.185), (-2, 0, 0), r=.009, mat=trim)
    rivets = [sphere(f'rv{x}{z}', (.0065, .004, .0065), (x * .13, -.15, 1.185 + z * .085), sides=8, mat=steel) for x in (1, -1) for z in (1, -1)]
    # a dial on one side, buttons on the other; the middle stays free for a tie
    gx = .086
    dial = [cylinder('gd', .042, .012, (gx, -.152, 1.215), (90, 0, 0), sides=24, bevel=.003, mat=metal), disc('gf', .034, .004, (gx, -.1595, 1.215), m('paper', 'fbfaf3'), bevel=0),
            rbox('gn', (.004, .003, .028), (gx + .007, -.163, 1.224), (0, 30, 0), r=.001, mat=m('gloss', 'd0312d')), disc('gp', .005, .006, (gx, -.163, 1.213), dark, 10, 0)]
    dial += [rbox(f'gt{i}', (.0025, .002, .007), (gx + .027 * math.sin(a), -.162, 1.215 + .027 * math.cos(a)), (0, math.degrees(a), 0), r=.0005, mat=dark) for i, a in enumerate(math.radians(d) for d in (-100, -50, 0, 50, 100))]
    lamps = [q for i, c in enumerate(('6be36b', 'ffc23d', 'ff5a4a')) for q in (disc(f'lr{i}', .0165, .01, (-gx + (i - 1) * .036, -.151, 1.238), steel, 14), sphere(f'll{i}', (.012, .008, .012), (-gx + (i - 1) * .036, -.157, 1.238), sides=12, mat=m('glow', c)))]
    knobs = [rbox(f'sw{i}', (.013, .014, .024), (-gx + (i - 1.5) * .025, -.153, 1.192), r=.003, mat=m('plastic', c)) for i, c in enumerate(('3a79d8', 'e8a13a', '3a79d8', 'd0312d'))]
    slots = [rbox(f'vs{i}', (.09, .008, .008), (gx * s, -.1495, 1.15 - i * .016), r=.003, mat=dark) for s in (1, -1) for i in range(3)]
    hatch = [rbox('ht', (.2, .012, .22), (0, .134, 1.16), (2, 0, 0), r=.01, mat=trim)] + [rbox(f'hv{i}', (.14, .01, .011), (0, .141, 1.21 - i * .024), r=.004, mat=dark) for i in range(5)]
    part(join('Body', [chest, seam, waist, pelvis, belt, collar, plate, *rivets, *dial, *lamps, *knobs, *slots, *hatch]), (0, 0, .85))

    # ---- extras on the body
    knot = extrude('k', [(-.027, 0), (.027, 0), (.017, -.042), (-.017, -.042)], .028, (0, -.158, 1.322), (-8, 0, 0), bevel=.006, mat=tie)
    blade = extrude('b', [(-.017, 0), (.017, 0), (.042, -.29), (0, -.34), (-.042, -.29)], .012, (0, -.17, 1.285), (0, 0, 0), bevel=.004, mat=tie)
    part(join('Tie', [knot, blade]), (0, -.14, 1.31), 'Body')
    card = [rbox('c1', (.066, .006, .088), (.105, -.146, 1.055), (0, 0, 0), r=.004, mat=m('plastic', 'f6f7fa')), rbox('c2', (.024, .008, .02), (.105, -.146, 1.103), r=.003, mat=metal),
            rbox('c3', (.066, .0075, .016), (.105, -.146, 1.087), r=.003, mat=m('plastic', '2a66c8'))]
    card += [rbox(f'cb{i}', (w, .003, .026), (.081 + x, -.1495, 1.032), r=.0004, mat=dark) for i, (x, w) in enumerate(((0, .003), (.007, .005), (.015, .002), (.021, .006), (.029, .003), (.035, .002), (.042, .005), (.048, .002)))]
    card += [rbox('cf', (.022, .003, .018), (.105, -.1495, 1.062), r=.002, mat=m('plastic', '6fb3c9')), rbox('ce', (.012, .002, .003), (.105, -.1515, 1.064), r=.0005, mat=dark)]
    part(join('Badge', card), (.105, -.14, 1.1), 'Body')
    shaft = cylinder('ks', .013, .11, (0, .195, 1.12), (90, 0, 0), sides=12, mat=m('metal', 'd9a93f'))
    bows = [ring(f'kb{s}', .043, .013, (s * .05, .255, 1.12), (90, 0, 0), sides=18, tube_sides=8, mat=m('metal', 'd9a93f')) for s in (1, -1)]
    part(join('Key', [shaft, *bows]), (0, .15, 1.12), 'Body')

    # ---- neck; every head hangs on it
    neck = flex('neck', (0, 0, 1.335), (0, 0, 1.43), .056, 4, .82, 18, hose)
    base = lathe('base', [(0, 1.415), (.085, 1.415), (.09, 1.425), (.085, 1.437), (0, 1.437)], sides=20, mat=metal)
    part(join('Head', [neck, base]), (0, 0, 1.36), 'Body')

    # a monitor
    case = rbox('s1', (.36, .2, .29), (0, -.03, 1.575), r=.038, mat=shell, seg=4)
    back = rbox('s2', (.26, .14, .21), (0, .115, 1.57), r=.045, mat=shell, seg=3)
    frame = rbox('s3', (.322, .02, .25), (0, -.128, 1.578), r=.018, mat=trim, seg=3)
    glassy = rbox('s4', (.282, .014, .205), (0, -.137, 1.585), r=.016, mat=screen, seg=3)
    ears = [q for s in (1, -1) for q in (cylinder(f'se{s}', .042, .026, (s * .19, -.02, 1.57), (0, 90, 0), sides=20, bevel=.006, mat=metal), cylinder(f'sf{s}', .024, .02, (s * .206, -.02, 1.57), (0, 90, 0), sides=16, bevel=.005, mat=trim))]
    vents = [rbox(f'sv{i}', (.17, .01, .009), (0, .183, 1.6 - i * .022), r=.003, mat=dark) for i in range(4)]
    led = disc('sl', .006, .006, (.125, -.139, 1.465), m('glow', '6be36b'), 10, 0)
    part(join('HeadScreen', [case, back, frame, glassy, *ears, *vents, led]), (0, 0, 1.44), 'Head')
    part(join('EyesScreen', [rbox(f'e{s}', (.045, .008, .07), (s * .066, -.1435, 1.605), r=.019, mat=eye, seg=3) for s in (1, -1)]), (0, -.143, 1.605), 'HeadScreen')
    part(rbox('MouthScreen', (.1, .008, .016), (0, -.1435, 1.525), r=.007, mat=eye), (0, -.143, 1.525), 'HeadScreen')
    ra = [cylinder('rb', .036, .024, (0, .02, 1.725), sides=18, bevel=.007, mat=dark)] + [q for s in (1, -1) for q in (tube(f'rt{s}', [(s * .012, .02, 1.73), (s * .1, .03, 1.9)], [.0055, .0035], sides=8, mat=metal), sphere(f'rs{s}', .0105, (s * .101, .03, 1.903), sides=10, mat=metal))]
    part(join('RabbitEars', ra), (0, .02, 1.725), 'HeadScreen')
    hs = [tube('hb', [(.202 * math.cos(math.radians(a)), -.02, 1.6 + .155 * math.sin(math.radians(a))) for a in range(0, 181, 15)], .011, sides=8, mat=dark)]
    hs += [cylinder(f'hp{s}', .05, .034, (s * .212, -.02, 1.575), (0, 90, 0), sides=20, bevel=.011, mat=dark) for s in (1, -1)]
    hs += [tube('hm', [(.222, -.04, 1.55), (.218, -.13, 1.49), (.15, -.185, 1.472), (.085, -.195, 1.475)], .0065, sides=8, mat=dark), sphere('ho', (.02, .014, .014), (.08, -.195, 1.476), sides=12, mat=m('rubber', 'd0312d'))]
    part(join('Headset', hs), (0, 0, 1.575), 'HeadScreen')

    # a toaster, with toast that pops up while it talks
    tb = rbox('t1', (.31, .23, .24), (0, 0, 1.56), r=.055, mat=metal, seg=4)
    ends = [rbox(f't2{s}', (.045, .245, .252), (s * .152, 0, 1.56), r=.02, mat=shell, seg=3) for s in (1, -1)]
    foot = rbox('t3', (.33, .24, .03), (0, 0, 1.45), r=.012, mat=dark)
    wells = [rbox(f't4{i}', (.21, .036, .012), (0, y, 1.678), r=.006, mat=screen) for i, y in enumerate((-.042, .042))]
    lever = [rbox('t5', (.012, .014, .11), (.178, -.01, 1.57), r=.004, mat=dark), rbox('t6', (.036, .05, .02), (.195, -.01, 1.61), r=.008, mat=trim)]
    cups = [q for s in (1, -1) for q in (cylinder(f'tc{s}', .054, .03, (s * .07, -.12, 1.595), (90, 0, 0), sides=26, bevel=.006, mat=trim), disc(f'td{s}', .043, .008, (s * .07, -.1345, 1.595), screen, 26, .002))]
    part(join('HeadToaster', [tb, *ends, foot, *wells, *lever, *cups]), (0, 0, 1.44), 'Head')
    part(join('EyesToaster', [disc(f'te{s}', .024, .008, (s * .07, -.14, 1.595), eye, 20, .002) for s in (1, -1)]), (0, -.138, 1.595), 'HeadToaster')
    part(join('MouthToaster', [rbox('tm', (.17, .01, .05), (0, -.114, 1.497), r=.012, mat=screen), *[rbox(f'tw{i}', (.15, .006, .006), (0, -.121, 1.512 - i * .015), r=.002, mat=m('glow', 'ff7a2e')) for i in range(3)]]), (0, -.118, 1.497), 'HeadToaster')
    out = [(-.085, 0), (.085, 0), (.085, .11), (.098, .13), (.092, .158), (.06, .17), (-.06, .17), (-.092, .158), (-.098, .13), (-.085, .11)]
    toast = [q for i, y in enumerate((-.042, .042)) for q in (extrude(f'tt{i}', out, .024, (0, y, 1.575 + i * .012), bevel=.005, segments=2, mat=m('fabric', 'a5652c')),
                                                             extrude(f'tu{i}', [(x * .82, .012 + z * .85) for x, z in out], .027, (0, y, 1.575 + i * .012), bevel=.003, mat=m('fabric', 'e3b06a')))]
    part(join('Toast', toast), (0, 0, 1.575), 'HeadToaster')

    # a dome with one big eye that slides along its visor
    dome = lathe('d1', [(0, 1.44), (.135, 1.44), (.158, 1.455), (.162, 1.48), (.162, 1.585)] + arc(0, 1.585, .162, 8, 90, 9), sides=32, mat=shell)
    bands = [lathe(f'd2{i}', [(.158, z - .011), (.168, z - .008), (.168, z + .008), (.158, z + .011)], sides=32, mat=metal) for i, z in enumerate((1.535, 1.645))]
    visor = lathe('d3', [(.156, 1.546), (.166, 1.546), (.166, 1.634), (.156, 1.634)], sides=32, mat=screen)
    cut(visor, box('dc', (.5, .3, .3), (0, .19, 1.59)))
    hub = [cylinder(f'd4{s}', .036, .03, (s * .165, .0, 1.49), (0, 90, 0), sides=18, bevel=.008, mat=metal) for s in (1, -1)]
    part(join('HeadDome', [dome, *bands, visor, *hub]), (0, 0, 1.44), 'Head')
    part(join('EyesDome', [cylinder('do', .04, .02, (0, -.166, 1.59), (90, 0, 0), sides=26, bevel=.005, mat=metal), disc('de', .029, .01, (0, -.176, 1.59), eye, 24, .004)]), (0, 0, 1.59), 'HeadDome')
    part(join('MouthDome', [rbox('dm', (.1, .016, .034), (0, -.16, 1.492), r=.008, mat=dark), *[rbox(f'dn{i}', (.008, .006, .022), ((i - 2) * .018, -.169, 1.492), r=.002, mat=eye) for i in range(5)]]), (0, -.16, 1.492), 'HeadDome')
    hair = m('fur', '6b4122', 'Hair')
    rug = sphere('hr', (.172, .172, .176), (0, .004, 1.59), sides=28, mat=hair)
    cut(rug, box('hc', (.6, .6, .4), (0, 0, 1.47), (-7, 0, 0)))  # a cap that fits the dome, lower at the back
    quiff = blob('hq', [ball((-.07, -.105, 1.712), (.06, .05, .034)), ball((-.01, -.125, 1.722), (.065, .05, .038)), ball((.055, -.112, 1.714), (.055, .05, .032)), ball((.1, -.07, 1.7), (.035, .06, .026)),
                        ball((-.01, -.06, 1.765), (.1, .08, .024)), ball((.02, .03, 1.775), (.09, .1, .02))], res=.0115, mat=hair)
    part(join('Toupee', [rug, quiff]), (0, 0, 1.7), 'HeadDome')
    mus = [q for s in (1, -1) for q in limb([(s * .004, -.176, 1.532), (s * .05, -.172, 1.524), (s * .098, -.142, 1.508)], [.0155, .021, .008])]
    part(blob('Moustache', mus, res=.0085, mat=m('fur', '6b4122', 'Hair')), (0, -.17, 1.525), 'HeadDome')

    # a filing cabinet: the bottom drawer is the mouth
    cab = rbox('f1', (.3, .27, .285), (0, .005, 1.582), r=.018, mat=shell, seg=3)
    face = rbox('f2', (.268, .014, .142), (0, -.134, 1.642), r=.008, mat=trim)
    gap = rbox('f3', (.268, .01, .1), (0, -.129, 1.505), r=.006, mat=screen)
    lab = [rbox('f4', (.09, .008, .024), (0, -.143, 1.692), r=.003, mat=metal), rbox('f5', (.078, .008, .016), (0, -.1455, 1.692), r=.001, mat=m('paper', 'fbfaf3'))]
    whites = [q for s in (1, -1) for q in (disc(f'fr{s}', .041, .012, (s * .064, -.143, 1.632), metal, 24), sphere(f'fe{s}', (.034, .014, .034), (s * .064, -.147, 1.632), sides=20, mat=m('gloss', 'fbfcff')))]
    part(join('HeadFile', [cab, face, gap, *lab, *whites]), (0, 0, 1.44), 'Head')
    part(join('EyesFile', [disc(f'fp{s}', .0165, .006, (s * .06, -.1615, 1.63), eye, 16, .002) for s in (1, -1)]), (0, -.16, 1.63), 'HeadFile')
    dr = [rbox('m1', (.26, .016, .092), (0, -.139, 1.505), r=.008, mat=trim), rbox('m2', (.23, .15, .006), (0, -.06, 1.468), r=.002, mat=steel)]
    dr += [rbox(f'm3{s}', (.006, .15, .05), (s * .114, -.06, 1.49), r=.002, mat=steel) for s in (1, -1)]
    dr += [tube('m4', [(-.045, -.146, 1.508), (-.04, -.168, 1.508), (.04, -.168, 1.508), (.045, -.146, 1.508)], .0065, sides=8, mat=metal)]
    dr += [rbox(f'm5{i}', (.2, .005, .06), (0, -.11 + i * .025, 1.503), (8, 0, 0), r=.001, mat=m('paper', c)) for i, c in enumerate(('f0d38a', 'fbfaf3', 'e8a5a0', 'f0d38a'))]
    part(join('MouthFile', dr), (0, -.13, 1.505), 'HeadFile')
    an = [cylinder('a1', .02, .022, (0, 0, 1.728), sides=16, bevel=.006, mat=metal), tube('a2', [(0, 0, 1.73), (.004, 0, 1.76), (-.004, 0, 1.79), (0, 0, 1.83)], .0055, sides=8, mat=metal), sphere('a3', .021, (0, 0, 1.845), sides=16, mat=m('glow', 'ff6a4a', 'Bulb'))]
    part(join('Antenna', an), (0, 0, 1.728), 'Head')

    # ---- arms: shoulder, then elbow
    for s, side in ((1, 'L'), (-1, 'R')):
        ball_ = sphere(f'sh{side}', (.062, .066, .066), (s * .212, 0, 1.25), sides=20, mat=shell)
        cap = cylinder(f'sc{side}', .03, .018, (s * .268, 0, 1.25), (0, 90, 0), sides=18, bevel=.005, mat=metal)
        up = flex(f'ua{side}', (s * .222, 0, 1.23), (s * .25, .003, 1.04), .042, 6, .8, 14, hose)
        part(join(f'Arm{side}', [ball_, cap, up]), (s * .2, 0, 1.25), 'Body')
        elbow = cylinder(f'el{side}', .043, .062, (s * .25, .003, 1.02), (0, 90, 0), sides=20, bevel=.008, mat=metal)
        x = s * .256
        fore = lathe(f'fa{side}', [(0, 1.0), (.04, 1.0), (.052, .985), (.056, .9), (.05, .884), (0, .884)], (x, -.006, 0), sides=20, mat=shell)
        cuff = lathe(f'cu{side}', [(.0, .89), (.058, .89), (.061, .884), (.061, .866), (.057, .86), (0, .86)], (x, -.006, 0), sides=20, mat=trim)
        wrist = cylinder(f'wr{side}', .03, .03, (x, -.008, .85), sides=16, mat=hose)
        palm = rbox(f'pa{side}', (.05, .075, .038), (x, -.014, .823), r=.013, mat=metal)
        fingers = [q for k, (dx, dy) in enumerate(((0, -.036), (0, -.012), (0, .012))) for q in
                   (tube(f'fi{side}{k}', [(x + s * .008, dy, .812), (x + s * .014, dy - .002, .782), (x + s * .002, dy - .006, .748)], [.0105, .0105, .009], sides=8, mat=steel), sphere(f'ft{side}{k}', .011, (x + s * .001, dy - .007, .746), sides=8, mat=hose))]
        thumb = [tube(f'th{side}', [(x - s * .008, -.045, .825), (x - s * .02, -.066, .8), (x - s * .02, -.07, .772)], [.0115, .011, .009], sides=8, mat=steel), sphere(f'tp{side}', .011, (x - s * .02, -.07, .77), sides=8, mat=hose)]
        part(join(f'Fore{side}', [elbow, fore, cuff, wrist, palm, *fingers, *thumb]), (s * .25, .003, 1.02), f'Arm{side}')
        # legs: hip, then knee
        hip = sphere(f'hi{side}', .062, (s * .085, 0, .785), sides=18, mat=metal)
        th = flex(f'tg{side}', (s * .086, 0, .77), (s * .094, 0, .49), .058, 7, .84, 16, hose)
        part(join(f'Leg{side}', [hip, th]), (s * .085, 0, .8), 'Body')
        knee = cylinder(f'kn{side}', .055, .082, (s * .095, 0, .46), (0, 90, 0), sides=20, bevel=.01, mat=metal)
        kcap = sphere(f'kc{side}', (.04, .03, .046), (s * .095, -.042, .46), sides=16, mat=shell)
        shin = lathe(f'si{side}', [(0, .43), (.045, .43), (.056, .415), (.06, .3), (.074, .125), (.07, .112), (0, .112)], (s * .097, .004, 0), sides=22, mat=shell)
        band = lathe(f'sb{side}', [(.06, .163), (.0745, .16), (.076, .14), (.06, .137)], (s * .097, .004, 0), sides=22, mat=trim)
        ankle = cylinder(f'an{side}', .042, .05, (s * .098, .004, .095), sides=16, mat=hose)
        foot = rbox(f'fo{side}', (.125, .235, .066), (s * .1, -.045, .049), r=.028, mat=shell, seg=4)
        toe = rbox(f'to{side}', (.131, .07, .05), (s * .1, -.132, .042), r=.02, mat=trim, seg=3)
        sole = rbox(f'so{side}', (.135, .245, .022), (s * .1, -.045, .011), r=.007, mat=hose)
        part(join(f'Shin{side}', [knee, kcap, shin, band, ankle, foot, toe, sole]), (s * .095, 0, .46), f'Leg{side}')


def coffee_bot():
    """A drinks trolley that drives itself, 1.15 m tall: a tank on two big wheels, a tray of mugs and one
    curious eye on a stalk. Body carries Head (with Eye), WheelL, WheelR and Steam-free pot Pot."""
    shell, trim, eye = m('gloss', 'e8743b', 'Shell'), m('gloss', 'f3efe4', 'Trim'), m(*EYE)
    metal, dark, hose, screen = m('metal', 'c3c9d0'), m('plastic', '2b2f37'), m('rubber', '33373f'), m('gloss', '10151c')
    tank = lathe('tank', [(0, .16), (.15, .16), (.2, .185), (.225, .24), (.232, .4), (.225, .56), (.2, .6), (0, .6)], sides=36, mat=shell)
    bands = [lathe(f'b{i}', [(.222, z - .014), (.238, z - .01), (.238, z + .01), (.222, z + .014)], sides=36, mat=trim) for i, z in enumerate((.27, .53))]
    tray = lathe('tray', [(0, .612), (.255, .612), (.27, .62), (.282, .65), (.274, .652), (.262, .628), (0, .626)], sides=36, mat=metal)
    under = cylinder('under', .19, .03, (0, 0, .6), sides=30, mat=dark)
    door = rbox('door', (.17, .02, .17), (0, -.226, .4), r=.012, mat=trim, seg=3)
    tap = [cylinder('t1', .012, .05, (0, -.25, .45), (90, 0, 0), sides=12, mat=metal), cylinder('t2', .011, .035, (0, -.268, .437), sides=12, mat=metal), rbox('t3', (.045, .012, .012), (0, -.262, .47), r=.004, mat=m('gloss', 'd0312d'))]
    grid = [rbox(f'g{i}', (.11, .008, .008), (0, -.237, .362 - i * .016), r=.003, mat=dark) for i in range(3)]
    lamps = [sphere(f'l{i}', (.011, .008, .011), ((i - 1) * .04, -.236, .495 - .015), sides=12, mat=m('glow', c)) for i, c in enumerate(('6be36b', 'ffc23d', '59d8ff'))]
    bumper = lathe('bump', [(.2, .15), (.235, .155), (.247, .175), (.235, .2), (.2, .205)], sides=36, mat=hose)
    caster = [sphere('ca', .045, (0, -.15, .046), sides=16, mat=hose), cylinder('cb', .032, .09, (0, -.15, .11), sides=14, mat=metal)]
    pot = [lathe('p1', [(0, .63), (.068, .63), (.074, .645), (.07, .75), (.05, .785), (.052, .8), (0, .8)], (-.12, .06, 0), sides=26, mat=metal), sphere('p2', .014, (-.12, .06, .812), sides=12, mat=dark),
           tube('p3', [(-.185, .06, .69), (-.215, .06, .74), (-.205, .06, .775)], [.015, .011, .009], sides=10, mat=metal), tube('p4', [(-.055, .06, .765), (-.012, .06, .76), (-.012, .06, .68), (-.05, .06, .67)], .009, sides=8, mat=dark)]
    mugs = []
    for i, (x, y, c) in enumerate(((.13, -.12, 'fbfaf3'), (.0, -.185, '6fb3c9'), (-.13, -.13, 'e9c04a'), (.19, .02, 'c23b3b'))):
        mugs += [lathe(f'u{i}', [(0, .628), (.034, .628), (.038, .634), (.039, .705), (.033, .705), (.032, .69), (0, .69)], (x, y, 0), sides=18, mat=m('gloss', c)),
                 cylinder(f'v{i}', .032, .003, (x, y, .692), sides=16, mat=m('gloss', '2a1a10')),
                 tube(f'w{i}', [(x + .036, y, .69), (x + .06, y, .685), (x + .06, y, .65), (x + .036, y, .645)], .0055, sides=6, mat=m('gloss', c))]
    axle = cylinder('axle', .03, .52, (0, .05, .165), (0, 90, 0), sides=14, mat=metal)
    stalk = flex('stalk', (.06, .12, .62), (.03, .08, .93), .03, 9, .8, 14, hose)
    part(join('Body', [tank, *bands, tray, under, door, *tap, *grid, *lamps, bumper, *caster, *pot, *mugs, axle, stalk]), (0, 0, .165))
    h = [rbox('h1', (.24, .17, .16), (.03, .05, 1.01), r=.05, mat=shell, seg=4), cylinder('h2', .072, .04, (.03, -.04, 1.012), (90, 0, 0), sides=30, bevel=.009, mat=trim), disc('h3', .058, .01, (.03, -.06, 1.012), screen, 30),
         *[cylinder(f'h4{s}', .03, .024, (.03 + s * .124, .05, 1.01), (0, 90, 0), sides=18, bevel=.006, mat=metal) for s in (1, -1)],
         tube('h5', [(.1, .08, 1.08), (.115, .085, 1.15)], .005, sides=8, mat=metal), sphere('h6', .015, (.116, .085, 1.16), sides=12, mat=m('glow', 'ff6a4a')),
         extrude('h7', [(-.045, 0), (0, .014), (.045, 0), (.045, .04), (0, .026), (-.045, .04)], .018, (.03, -.075, .915), bevel=.004, mat=m('fabric', '22262e'))]
    part(join('Head', h), (.03, .08, .93), 'Body')
    part(join('Eye', [disc('e1', .034, .008, (.03, -.068, 1.012), eye, 24, .002), disc('e2', .013, .008, (.03, -.073, 1.012), screen, 16, .001)]), (.03, -.065, 1.012), 'Head')
    for s, side in ((1, 'L'), (-1, 'R')):
        X = s * .272
        tire = lathe(f'w1{side}', [(.12, -.03), (.158, -.03), (.165, -.022), (.165, .022), (.158, .03), (.12, .03), (.12, -.03)], (X, .05, .165), (0, 90, 0), sides=32, mat=hose)
        rim = cylinder(f'w2{side}', .122, .042, (X, .05, .165), (0, 90, 0), sides=28, bevel=.006, mat=shell)
        cap = cylinder(f'w3{side}', .045, .066, (X, .05, .165), (0, 90, 0), sides=20, bevel=.01, mat=metal)
        spokes = [rbox(f'w4{side}{i}', (.05, .02, .19), (X, .05, .165), (i * 60, 0, 0), r=.006, mat=trim) for i in range(3)]
        part(join(f'Wheel{side}', [tire, rim, cap, *spokes]), (X, .05, .165), 'Body')


def charging_station():
    """Where robots have lunch: a post with a battery gauge, two sockets and a coiled cable. Back at y = 0.2."""
    body, trim, metal, dark, hose = m('plastic', '3f7f8c', 'Shell'), m('gloss', 'f3efe4'), m('metal', 'c3c9d0'), m('plastic', '2b2f37'), m('rubber', '33373f')
    P = [rbox('foot', (.56, .4, .06), (0, 0, .03), r=.018, mat=dark), rbox('post', (.44, .26, 1.44), (0, .05, .77), r=.045, mat=body, seg=4), rbox('top', (.48, .3, .05), (0, .05, 1.505), r=.02, mat=trim, seg=3),
         rbox('face', (.34, .02, .62), (0, -.082, 1.1), r=.016, mat=trim, seg=3), rbox('scr', (.27, .014, .34), (0, -.092, 1.21), r=.014, mat=m('gloss', '10151c'), seg=3)]
    P += [rbox('bt', (.05, .006, .018), (0, -.101, 1.358), r=.004, mat=m('glow', '8ff0b0')), *[rbox(f'bb{i}', (.15, .006, .042), (0, -.101, 1.09 + i * .056), r=.006, mat=m('glow', '46d977' if i < 4 else '1d4a33')) for i in range(5)]]
    for s in (1, -1):
        P += [disc(f'so{s}', .042, .014, (s * .085, -.096, .9), metal, 26, .004), disc(f'sd{s}', .034, .006, (s * .085, -.105, .9), dark, 24, .001), *[disc(f'sh{s}{k}', .006, .006, (s * .085 + k * .013, -.109, .9), m('gloss', '050506'), 10, 0) for k in (1, -1)]]
    P += [disc('plug', .032, .05, (.085, -.128, .9), hose, 22, .008), rbox('hook', (.05, .06, .03), (.232, -.0, 1.12), r=.01, mat=metal)]
    coil = [(.085, -.15, .9), (.09, -.19, .86), (.13, -.19, .72)] + [(.2 + .045 * math.cos(a), -.15 + .045 * math.sin(a), .72 - a * .0125) for a in [i * math.pi / 4 for i in range(4, 60)]] + [(.215, -.08, .12), (.2, -.05, .062)]
    P += [tube('cable', coil, .0095, sides=7, mat=m('rubber', 'e8743b'))]
    bolt = [(.032, .15), (-.068, -.015), (-.009, -.015), (-.03, -.15), (.068, .03), (.009, .03)]
    P += [extrude('bolt', bolt, .012, (0, -.084, .56), bevel=.002, mat=m('gloss', 'ffc23d')), *[rbox(f'v{i}', (.22, .008, .01), (0, -.082, .36 - i * .03), r=.003, mat=dark) for i in range(5)]]
    part(join('Body', P), (0, 0, 0))


def oil_can():
    """A robot's lunch, 24 cm: a squat can with a long thin spout and a thumb handle."""
    c, metal = m('gloss', 'd0312d', 'Can'), m('metal', 'c3c9d0')
    P = [lathe('b', [(0, 0), (.062, 0), (.066, .005), (.066, .07), (.06, .082), (.02, .118), (.016, .13), (0, .13)], sides=26, mat=c), lathe('r', [(.064, .012), (.069, .014), (.069, .022), (.064, .024)], sides=26, mat=metal),
         tube('s', [(0, 0, .125), (.012, 0, .16), (.05, 0, .2), (.098, 0, .235)], [.012, .0095, .007, .0045], sides=10, mat=metal), tube('h', [(-.012, 0, .118), (-.06, 0, .125), (-.092, 0, .09), (-.09, 0, .045), (-.062, 0, .035)], .0065, sides=8, mat=metal),
         rbox('l', (.05, .006, .036), (0, -.0645, .042), r=.002, mat=m('paper', 'fbfaf3')), sphere('d', (.009, .004, .011), (0, -.068, .04), sides=10, mat=m('gloss', '15161a'))]
    part(join('Body', P), (0, 0, 0))


MODELS = {f.__name__: f for f in (office_robot, coffee_bot, charging_station, oil_can)}
if __name__ == '__main__':
    run(MODELS)

"""Models for the themed rooms: the Cheese Room, the Blocky Room and the Toy Brick Room.

  blender --background --python themed.py -- <model>   (or WASD Engine's build_models)

Same rules as the other packs (see extras.py): meters, +Z up, -Y is the front, the ground is z=0.
"""
from kit_style import *  # noqa: F401,F403

CHEESE, DEEP, MELT = 'ffb325', 'cf7a12', 'ff8f14'


# ---------- cheese ----------
def bites(ob, holes, mat):
    """Carve round holes: [(x, y, z, r), ...]."""
    for i, (x, y, z, r) in enumerate(holes):
        cut(ob, sphere(f'hole{i}', r, (x, y, z), sides=18, mat=mat))
    return ob


def cheese_monster():
    """The Big Cheese: a wedge of Swiss about 2.7 m tall, 2.6 m across its arms. Body carries Jaw
    (slides up to chew), EyeL, EyeR (each turns to look, with LidL and LidR), BrowL, BrowR, ArmL, ArmR; LegL and LegR
    stand on their own."""
    ch, deep, melt = m('skin', CHEESE), m('skin', DEEP), m('gloss', MELT)
    dark, white, black = m('skin', '6b1f1a'), m('gloss', 'fbf7ea'), m('gloss', '17110d')
    side = (1, -1)
    # a wedge with its flat cut side as the face, wider at the bottom, sagging a little
    tri = [(-.98, .62), (.98, .62), (.9, .36), (.16, -.95), (-.16, -.95), (-.9, .36)]
    b = extrude('b', tri, 1.8, (0, 0, 1.28), (90, 0, 0), bevel=.11, segments=3, mat=ch)
    dent(b, .022, .5, seed=3)

    def sag(p):
        p = np.array(p, float)
        t = np.clip((p[:, 2] - .38) / 1.8, 0, 1)
        k = 1.13 - .2 * t + .05 * np.sin(t * math.pi)
        p[:, 0] *= k
        p[:, 1] = p[:, 1] * k - .1 * np.sin(t * math.pi) * (p[:, 1] < 0) * np.clip(1 - np.abs(p[:, 0]), 0, 1)
        p[:, 2] += .14 * np.clip(p[:, 1], -.6, 1) * t
        return p
    warp(b, sag)
    ys = -.72
    # the mouth: a wide grin with a dark inside
    grin = extrude('grin', [(-.62, .2), (-.5, -.12), (-.25, -.29), (0, -.33), (.25, -.29), (.5, -.12), (.62, .2), (.3, .13), (0, .11), (-.3, .13)], .95, (0, -.6, 1.13), bevel=.05, segments=2, mat=dark)
    cut(b, grin)
    bites(b, [(-.78, ys, 1.72, .17), (.83, ys, 1.5, .13), (-.86, ys - .02, .86, .15), (.72, ys - .02, .68, .19), (-.4, ys - .06, .6, .11), (.1, ys - .04, .56, .08), (.02, ys - .02, 1.62, .1), (.95, ys, 1.08, .08),
              (.78, .05, 1.2, .24), (.62, .42, .75, .2), (.7, .2, 1.8, .15), (.4, .7, 1.45, .22), (.9, -.2, .72, .15),
              (-.78, .05, 1.35, .22), (-.6, .45, .85, .24), (-.7, .25, 1.85, .14), (-.36, .75, 1.6, .17), (-.92, -.2, .95, .12),
              (.3, .1, 2.28, .19), (-.32, .32, 2.3, .15), (.05, .62, 2.33, .12), (-.55, -.12, 2.16, .1)], deep)
    simplify(b, 7600)
    teeth = []
    for i, x in enumerate((-.42, -.2, .02, .24, .44)):
        teeth.append(box(f'tu{i}', (.17, .1, .17 + .03 * (i % 2)), (x, -.66, 1.215 - .01 * (i % 2)), (0, 4 * (i - 2), 0), bevel=.03, segments=2, mat=white))
    # melted cheese running over the top edge like a fringe
    drips = [*limb([(-.8, -.6, 2.12), (-.4, -.68, 2.16), (.4, -.68, 2.16), (.8, -.6, 2.12)], [.11, .12, .12, .11])]
    for x, L, r in ((-.84, .52, .085), (-.62, .22, .07), (-.13, .3, .07), (.12, .2, .06), (.64, .26, .07), (.86, .62, .09)):
        drips += limb([(x, -.67, 2.12), (x * 1.02, -.735, 2.05 - L * .6), (x * 1.03, -.745, 2.1 - L)], [.085, r * .72, r])
    for s in side:
        drips += limb([(s * .8, -.55, 2.12), (s * .72, -.1, 2.2), (s * .62, .15, 2.24)], [.1, .1, .08])
        drips += limb([(s * .84, -.2, 2.12), (s * .95, -.18, 1.9), (s * .97, -.16, 1.7)], [.08, .06, .075])
    dr = blob('dr', drips, res=.032, mat=melt)
    simplify(dr, 2200)
    part(join('Body', [b, *teeth, dr]), (0, 0, .5))
    # the lower jaw slides up inside the mouth
    jaw = blob('jaw', [*limb([(-.44, -.6, .98), (-.22, -.64, .86), (0, -.65, .83), (.22, -.64, .86), (.44, -.6, .98)], [.09, .11, .115, .11, .09])], res=.03, mat=ch)
    simplify(jaw, 420)
    low = [box(f'tl{i}', (.15, .09, .15), (x, -.67, z), (0, a, 0), bevel=.028, segments=2, mat=white) for i, (x, z, a) in enumerate([(-.31, 1.0, 14), (-.1, .955, 4), (.12, .955, -4), (.32, 1.0, -14)])]
    tongue = blob('tongue', [ball((0, -.42, .93), (.27, .24, .07)), ball((0, -.56, .95), (.2, .12, .06))], res=.03, mat=m('skin', 'f08a92'))
    simplify(tongue, 260)
    part(join('Jaw', [jaw, *low, tongue]), (0, -.6, .9), 'Body')
    # googly eyes that sit on the top edge, one bigger than the other
    for s, r, tag in ((1, .27, 'L'), (-1, .22, 'R')):
        c = (s * .34, -.6, 2.3)
        ball_ = sphere(f'eb{tag}', r, c, sides=28, mat=white)
        iris = sphere(f'ir{tag}', (r * .52, r * .2, r * .52), (c[0], c[1] - r * .86, c[2]), sides=22, mat=m('gloss', '3f9b57'))
        pupil = sphere(f'pu{tag}', (r * .3, r * .12, r * .3), (c[0], c[1] - r * 1.0, c[2]), sides=18, mat=black)
        shine = sphere(f'sh{tag}', r * .1, (c[0] + r * .14, c[1] - r * 1.08, c[2] + r * .16), sides=10, mat=white)
        part(join(f'Eye{tag}', [ball_, iris, pupil, shine]), c, 'Body')
        # half a shell, turned back when open
        lid = sphere(f'l{tag}', r * 1.07, c, sides=24, mat=ch)
        cut(lid, box('lc', (2, 2, 2), (c[0], c[1], c[2] - 1.0), bevel=0, mat=ch))
        part(lid, c, 'Body'); lid.name = f'Lid{tag}'
        br = blob(f'br{tag}', limb([(c[0] - s * .24, c[1] - .1, c[2] + r + .06), (c[0], c[1] - .16, c[2] + r + .13), (c[0] + s * .24, c[1] - .08, c[2] + r + .1)], [.045, .06, .04]), res=.022, mat=m('gloss', 'd9791a'))
        simplify(br, 240)
        part(br, (c[0], c[1], c[2] + r), 'Body'); br.name = f'Brow{tag}'
    # arms of stretchy cheese with three fat fingers
    for s, tag in ((1, 'L'), (-1, 'R')):
        sh = (s * .98, -.12, 1.42)
        a = [*limb([sh, (s * 1.24, -.2, 1.16), (s * 1.3, -.42, .92)], [.15, .115, .13]), ball((s * 1.3, -.5, .88), (.17, .18, .15))]
        for f in (-1, 0, 1):
            a += limb([(s * 1.3 + f * .1, -.6, .88), (s * 1.3 + f * .15, -.76, .86 - .04 * abs(f)), (s * 1.3 + f * .15, -.85, .79 - .04 * abs(f))], [.075, .066, .06])
        for x, y, z, L in ((1.12, -.16, 1.2, .2), (1.27, -.32, .95, .26)):
            a += limb([(s * x, y, z), (s * x, y, z - L)], [.07, .05])
        g = blob(f'a{tag}', a, res=.03, mat=ch)
        simplify(g, 1300)
        bites(g, [(s * 1.4, -.24, 1.1, .06), (s * 1.17, -.3, 1.24, .05)], deep)
        part(g, sh, 'Body'); g.name = f'Arm{tag}'
        lg = blob(f'lg{tag}', [*limb([(s * .46, -.12, .5), (s * .47, -.16, .2)], [.2, .17]), ball((s * .48, -.28, .1), (.2, .28, .11)), *[ball((s * .48 + f * .13, -.52, .08), (.075, .09, .07)) for f in (-1, 0, 1)]], res=.032, mat=ch)
        simplify(lg, 700)
        part(lg, (s * .46, -.12, .5)); lg.name = f'Leg{tag}'


def swiss(name, tri, h, holes, slot, top=100):
    """A wedge with holes; everything takes the slot's color."""
    base, hole, rind = m('skin', CHEESE, slot, 96), m('skin', CHEESE, slot, 62), m('skin', CHEESE, slot, 80)
    b = extrude(name, tri, h, (0, 0, h / 2), (90, 0, 0), bevel=.018, segments=2, mat=base)
    bites(b, holes, hole)
    return b, rind


def cheese_wedge():
    """A 60 cm wedge of Swiss, its point to the front."""
    # outline (x, y) with y towards the front after the turn
    b, rind = swiss('b', [(0, .34), (.27, -.26), (.14, -.31), (0, -.325), (-.14, -.31), (-.27, -.26)], .3,
                    [(.17, -.02, .19, .062), (.1, -.16, .09, .045), (.24, .12, .1, .05), (.21, .16, .23, .032), (-.17, -.02, .1, .058), (-.1, -.17, .21, .04), (-.23, .12, .2, .055), (-.06, -.02, .3, .05), (.08, .14, .3, .06), (.02, -.17, .3, .028)], 'Cheese')
    paint(b, rind, lambda p, q: (q[:, 1] > .6) & (p[:, 1] > .2))
    simplify(b, 1500)
    part(b, (0, 0, 0)); b.name = 'Wedge'


def cheese_wheel():
    """A waxed wheel 1 m across and 30 cm high with a slice missing at the front."""
    wax, inside, hole = m('gloss', 'd8322c', 'Wax'), m('skin', 'ffd96b'), m('skin', 'e8b440')
    w = lathe('w', [(0, 0), (.4, 0), (.47, .03), (.5, .09), (.5, .21), (.47, .27), (.4, .3), (0, .3)], sides=40, mat=wax)
    cut(w, extrude('c', [(0, 0), (.42, .8), (-.42, .8)], 1, (0, 0, .15), (90, 0, 0), bevel=0, mat=inside))
    bites(w, [(.1, -.19, .19, .03), (.19, -.37, .1, .036), (.15, -.28, .22, .02), (-.1, -.2, .1, .034), (-.18, -.34, .2, .038), (-.14, -.27, .08, .018)], hole)
    label = cylinder('lb', .2, .004, (0, .08, .302), sides=28, mat=m('paper', 'fff4d2'))
    star = cylinder('st', .13, .004, (0, .08, .304), sides=5, mat=m('paper', 'e2b23c'))
    part(join('Wheel', [w, label, star]), (0, 0, 0))


def cheese_block():
    """A 70 cm block of cheddar with two slices leaning off its front."""
    base, cutc = m('skin', CHEESE, 'Cheese', 92), m('skin', CHEESE, 'Cheese')
    b = box('b', (.42, .5, .34), (0, .08, .17), bevel=.022, segments=2, mat=base)
    s1 = box('s1', (.42, .035, .335), (0, -.215, .162), (14, 0, 0), bevel=.01, segments=2, mat=cutc)
    s2 = box('s2', (.42, .035, .335), (.015, -.32, .13), (42, 0, 2), bevel=.01, segments=2, mat=cutc)
    part(join('Block', [b, s1, s2]), (0, 0, 0))


def cheese_blue():
    """Half a wheel of blue cheese, cut side to the front."""
    rind, pale, blue = m('paper', 'd9cfae'), m('skin', 'f6efd6'), m('skin', '5d7f9c')
    arc = [(.45 * math.cos(a), -.45 * math.sin(a)) for a in np.linspace(0, math.pi, 19)]
    w = extrude('w', arc, .28, (0, 0, .14), (90, 0, 0), bevel=.022, segments=2, mat=rind)
    face = box('f', (.88, .012, .25), (0, -.001, .14), bevel=.004, segments=1, mat=pale)
    rnd = np.random.default_rng(3)
    spots = [(rnd.uniform(-.38, .38), rnd.uniform(.045, .235), rnd.uniform(.01, .024)) for _ in range(22)]
    veins = [sphere(f'v{i}', (r * 1.6, .004, r), (x, -.007, z), (0, rnd.uniform(-60, 60), 0), sides=10, mat=blue) for i, (x, z, r) in enumerate(spots)]
    part(join('Blue', [w, face, *veins]), (0, 0, 0))


def cheese_drip():
    """Melted cheese running down a wall from the ceiling: 2 m wide, hangs down up to 1.1 m from the
    origin, which is at the ceiling against the wall. The ends match, so copies can stand side by side."""
    melt = m('gloss', MELT)
    P = [*limb([(-1.02, -.02, -.08), (1.02, -.02, -.08)], [.11, .11])]
    for x, L, r in ((-.86, .5, .06), (-.64, .92, .075), (-.42, .34, .05), (-.2, .66, .066), (.04, .26, .05), (.25, 1.02, .08), (.47, .46, .055), (.68, .72, .07), (.9, .3, .05)):
        P += limb([(x, -.02, -.1), (x, -.035, -.1 - L * .55), (x, -.04, -.05 - L)], [.1, r * .72, r])
        P.append(ball((x, -.045, -.05 - L), (r * 1.12, r * 1.05, r * 1.35)))
    d = blob('d', P, res=.03, mat=melt)
    cut(d, box('c', (4, 1, 4), (0, .5, 0), bevel=0, mat=melt))
    cut(d, box('c2', (1, 4, 4), (1.5, 0, 0), bevel=0, mat=melt)); cut(d, box('c3', (1, 4, 4), (-1.5, 0, 0), bevel=0, mat=melt)); cut(d, box('c4', (4, 4, 1), (0, 0, .5), bevel=0, mat=melt))
    simplify(d, 1300)
    part(d, (0, 0, 0)); d.name = 'Drip'


def fondue_fountain():
    """A three-tier fondue fountain, 1.75 m tall. Flow (the running cheese) can turn."""
    steel, dk = m('metal', 'dfe3ea'), m('plastic', '3a3f48')
    P = [cylinder('ft', .42, .06, (0, 0, .03), sides=36, bevel=.015, mat=dk), cylinder('fb', .3, .16, (0, 0, .13), sides=32, r2=.24, mat=steel),
         lathe('bowl', [(.18, .2), (.42, .26), (.6, .4), (.63, .42), (.6, .43), (.42, .31), (0, .28)], sides=44, mat=steel), cylinder('pole', .05, 1.3, (0, 0, .95), sides=18, mat=steel),
         lathe('t1', [(.04, .78), (.36, .84), (.42, .89), (.4, .9), (.04, .85)], sides=40, mat=steel), lathe('t2', [(.04, 1.16), (.24, 1.2), (.29, 1.245), (.27, 1.255), (.04, 1.21)], sides=36, mat=steel),
         lathe('t3', [(.04, 1.47), (.13, 1.49), (.165, 1.525), (.15, 1.53), (.04, 1.51)], sides=28, mat=steel), cylinder('bt', .025, .02, (.31, -.31, .1), (60, 0, 45), sides=12, mat=m('plastic', 'e23b3b'))]
    part(join('Stand', P), (0, 0, 0))
    melt = m('gloss', 'ffb52e')
    F = [lathe('pool', [(0, .385), (.575, .39)], sides=44, mat=melt)]
    for i, (r0, z0, r1, z1) in enumerate([(.42, .9, .47, .385), (.29, 1.255, .33, .87), (.165, 1.53, .195, 1.23), (.03, 1.72, .07, 1.5)]):
        prof = [(0, z0 + .035), (r0 * .8, z0 + .03), (r0 + .012, z0 + .01), (r0 + .03, z0 - .05), *[(r0 + .03 + (r1 - r0) * k / 6, z0 - .05 - (z0 - .05 - z1) * k / 6) for k in range(1, 7)]]
        c = lathe(f'c{i}', prof, sides=48, mat=melt)
        warp(c, lambda p, z0=z0, z1=z1, i=i: np.column_stack([p[:, 0] * (1 + .045 * np.sin(np.arctan2(p[:, 1], p[:, 0]) * (13 - 2 * i)) * np.clip((z0 - p[:, 2]) / (z0 - z1), 0, 1)), p[:, 1] * (1 + .045 * np.sin(np.arctan2(p[:, 1], p[:, 0]) * (13 - 2 * i)) * np.clip((z0 - p[:, 2]) / (z0 - z1), 0, 1)), p[:, 2]]))
        F.append(c)
    part(join('Flow', F), (0, 0, .4))


def cracker():
    """A square cracker, 30 cm, lying flat."""
    a, b = m('paper', 'e8b264'), m('paper', 'b9762f')
    zig = [(-.15 + .3 * i / 12, .15 + (.008 if i % 2 else 0)) for i in range(13)]
    o = [*zig, *[(y, -x) for x, y in zig][1:], *[(-x, -y) for x, y in zig][1:], *[(-y, x) for x, y in zig][1:-1]]
    c = extrude('c', o, .028, (0, 0, .014), (90, 0, 0), bevel=.005, segments=1, mat=a)
    dots = [cylinder(f'd{i}{j}', .008, .004, ((i - 1.5) * .075, (j - 1.5) * .075, .029), sides=8, mat=b) for i in range(4) for j in range(4)]
    part(join('Cracker', [c, *dots]), (0, 0, 0))


def mouse():
    """An office mouse of the other kind: 26 cm with its tail. One part; the fur is a slot."""
    fur, pale, pink = m('fur', 'a7a4a8', 'Fur', 86), m('fur', 'a7a4a8', 'Fur'), m('skin', 'f0a3ae')
    b = blob('b', [ball((0, .03, .05), (.042, .06, .045)), ball((0, -.045, .052), (.03, .04, .03)), ball((0, -.085, .044), (.015, .022, .014)), *[limb([(s * .02, -.035, .034), (s * .024, -.045, .012)], [.014, .011])[k] for s in (1, -1) for k in range(len(limb([(s * .02, -.035, .034), (s * .024, -.045, .012)], [.014, .011])))], *[ball((s * .034, .045, .014), (.015, .03, .013)) for s in (1, -1)]], res=.0085, mat=fur)
    simplify(b, 520)
    paint(b, pale, lambda p, q: q[:, 2] < -.2)
    P = [b]
    for s in (1, -1):
        P += [sphere(f'e{s}', (.024, .006, .024), (s * .03, -.03, .092), (-10, 0, s * 20), sides=12, mat=fur), sphere(f'i{s}', (.017, .004, .017), (s * .031, -.0355, .092), (-10, 0, s * 20), sides=10, mat=pink),
              sphere(f'y{s}', .0068, (s * .018, -.074, .062), sides=8, mat=m('gloss', '120d0c'))]
    P += [sphere('n', .006, (0, -.108, .046), sides=8, mat=m('skin', 'e07a8a')), tube('t', [(0, .08, .035), (.01, .12, .018), (.035, .15, .012), (.03, .19, .012), (.0, .215, .018)], [.007, .006, .005, .004, .001], sides=6, mat=pink)]
    part(join('Mouse', P), (0, 0, 0))


# ---------- toy bricks ----------
PITCH, HIGH = .4, .48  # one stud is 40 cm; a brick is 1.2 studs high


def brick(nx, ny, h=HIGH, slope=False):
    """A brick nx by ny studs, standing on its base, its middle at the origin. Studs is its own part,
    so the game can leave it out under another brick."""
    c = m('gloss', 'd7263d', 'Brick')
    w, d = nx * PITCH - .008, ny * PITCH - .008
    if slope:
        b = extrude('b', [(-d / 2, 0), (d / 2, 0), (d / 2, h), (d / 2 - PITCH + .01, h), (-d / 2, h * .16)], w, (0, 0, 0), (0, 0, 90), bevel=.014, segments=2, mat=c)
    else:
        b = box('b', (w, d, h - .004), (0, 0, h / 2), bevel=.014, segments=2, mat=c)
    part(b, (0, 0, 0)); b.name = 'Brick'
    S = []
    for i in range(nx):
        for j in range(ny):
            if slope and j < ny - 1:
                continue
            x, y = (i - (nx - 1) / 2) * PITCH, (j - (ny - 1) / 2) * PITCH
            S.append(lathe(f's{i}{j}', [(.121, h - .01), (.121, h + .066), (.111, h + .078), (0, h + .078)], (x, y, 0), sides=16, mat=c))
    part(join('Studs', S), (0, 0, h), 'Brick')


def brick_2x4(): brick(4, 2)
def brick_2x2(): brick(2, 2)
def brick_1x2(): brick(2, 1)
def brick_1x1(): brick(1, 1)
def brick_slope(): brick(2, 2, slope=True)


# ---------- the blocky people and birds ----------
def pixels(name, size, at, grid, color, px=None):
    """A box whose faces are grids of square pixels. color(face, i, j, nu, nv) gives '#rrggbb'; face is one
    of 'front back left right top bottom', i counts from the left as you look at it, j from the bottom."""
    sx, sy, sz = size
    x0, y0, z0 = at[0] - sx / 2, at[1] - sy / 2, at[2] - sz / 2
    X, Y, Z = np.array([1, 0, 0]), np.array([0, 1, 0]), np.array([0, 0, 1])
    O = np.array([x0, y0, z0])
    faces = {'front': (O, X * sx, Z * sz), 'back': (O + X * sx + Y * sy, -X * sx, Z * sz), 'right': (O + Y * sy, -Y * sy, Z * sz), 'left': (O + X * sx, Y * sy, Z * sz),
             'top': (O + Z * sz, X * sx, Y * sy), 'bottom': (O + Y * sy, X * sx, -Y * sy)}
    V, F, C = [], [], []
    for f, (o, u, v) in faces.items():
        nu, nv = max(1, round(np.linalg.norm(u) / grid)), max(1, round(np.linalg.norm(v) / grid))
        for j in range(nv):
            for i in range(nu):
                k = len(V)
                V += [tuple(o + u * (i + a) / nu + v * (j + b) / nv) for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))]
                F.append((k, k + 1, k + 2, k + 3)); C.append(color(f, i, j, nu, nv))
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], F); me.update()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    mats = {}
    for p, c in zip(me.polygons, C):
        if c not in mats:
            mats[c] = len(me.materials); me.materials.append(m('paper', c))
        p.material_index = mats[c]
    return ob


def speckle(seed, *tones):
    """Pick between tones, the same way every time."""
    rnd = np.random.default_rng(seed)
    return lambda: tones[int(rnd.integers(len(tones)))]


def block_boss():
    """The Block Manager, 1.9 m, all cubes: big glasses, a square moustache and a tie. Body carries
    Head, ArmL and ArmR; LegL and LegR swing at the hip."""
    G = .0625
    skin, hair, shirt, pants, shoe = speckle(1, 'd9a27a', 'd49b72', 'dea983'), speckle(2, '5a4632', '4f3d2b', '655039'), speckle(3, 'e8edf2', 'dfe6ed', 'f0f4f8'), speckle(4, '3b4a63', '35435a', '42526c'), speckle(5, '2a2320', '241e1b')

    def head(f, i, j, nu, nv):
        if f == 'top' or j >= nv - 2 and f != 'bottom' or (f == 'back' and j >= 3) or (f in ('left', 'right') and j >= 3 and (i < 4 if f == 'right' else i >= 4)):
            return hair()
        if f == 'front':
            if j in (4, 5) and i in (1, 2, 5, 6):
                return 'fbfbfb' if i in (1, 6) and j == 5 else ('2f6fb0' if i in (2, 5) else 'fbfbfb')
            if j == 2 and 1 <= i <= 6:
                return hair()
            if j == 1 and 3 <= i <= 4:
                return '8a3f38'
            if j == 3 and 3 <= i <= 4:
                return 'c68a63'
        return skin()

    def torso(f, i, j, nu, nv):
        if f == 'front':
            if i in (nu // 2 - 1, nu // 2):
                if j >= nv - 2 or (j >= 2 and (i + j) % 5):
                    return 'c23b3b' if j < nv - 1 else 'a52f2f'
                if j >= 2:
                    return 'e9c04a'
            if j == nv - 1 and abs(i - (nu - 1) / 2) < 2:
                return 'ffffff'
            if j in (7, 8) and i == nu - 2:
                return '3f7fd0'
        if j == 0:
            return '2c2622' if not (f == 'front' and i in (nu // 2 - 1, nu // 2)) else 'd9b84a'
        return shirt()
    t = pixels('t', (.5, .25, .75), (0, 0, 1.125), G, torso)
    part(t, (0, 0, .75)); t.name = 'Body'
    h = pixels('h', (.5, .5, .5), (0, 0, 1.75), G, head)
    frame = m('plastic', '1d1f24')
    specs = [box(f'g{s}{k}', sz, at, bevel=0, mat=frame) for s in (1, -1) for k, (sz, at) in enumerate([((.15, .02, .02), (s * .125, -.262, 1.888)), ((.15, .02, .02), (s * .125, -.262, 1.74)), ((.02, .02, .168), (s * .06, -.262, 1.814)), ((.02, .02, .168), (s * .19, -.262, 1.814)), ((.02, .3, .02), (s * .258, -.12, 1.83))])]
    specs.append(box('gb', (.1, .02, .02), (0, -.262, 1.83), bevel=0, mat=frame))
    nose = box('nose', (.09, .07, .12), (0, -.28, 1.7), bevel=0, mat=m('paper', 'cf9468'))
    part(join('Head', [h, *specs, nose]), (0, 0, 1.5), 'Body')
    for s, tag in ((1, 'L'), (-1, 'R')):
        a = pixels(f'a{tag}', (.25, .25, .75), (s * .376, 0, 1.125), G, lambda f, i, j, nu, nv: skin() if j < 3 or f == 'bottom' else 'ffffff' if j == 3 else shirt())
        part(a, (s * .376, 0, 1.4), 'Body'); a.name = f'Arm{tag}'
        g = pixels(f'l{tag}', (.249, .25, .75), (s * .125, 0, .375), G, lambda f, i, j, nu, nv: shoe() if j < 2 or f == 'bottom' else pants())
        part(g, (s * .125, 0, .75)); g.name = f'Leg{tag}'


def block_duck():
    """A cube duck, 60 cm tall. Body carries Head, WingL, WingR and Tail; LegL and LegR swing."""
    G = .05
    y, o = speckle(6, 'ffd93f', 'ffd02e', 'ffe05e'), speckle(7, 'f58a1f', 'ec7f16')
    b = pixels('b', (.3, .4, .25), (0, .02, .275), G, lambda f, i, j, nu, nv: y() if f != 'bottom' else 'f2c022')
    part(b, (0, 0, .25)); b.name = 'Body'

    def face(f, i, j, nu, nv):
        if f in ('left', 'right') and j in (2, 3) and (i == 1 if f == 'left' else i == nu - 2):
            return '1b1712' if j == 2 else 'ffffff'
        return y()
    h = pixels('h', (.2, .25, .25), (0, -.17, .5), G, face)
    bill = pixels('bl', (.2, .1, .05), (0, -.34, .475), G, lambda *a: o())
    low = pixels('bw', (.15, .08, .03), (0, -.33, .433), G, lambda *a: 'c9620e')
    part(join('Head', [h, bill, low]), (0, -.12, .4), 'Body')
    for s, tag in ((1, 'L'), (-1, 'R')):
        w = pixels(f'w{tag}', (.05, .25, .15), (s * .176, .05, .3), G, lambda f, i, j, nu, nv: 'f7c21e' if j else 'e8b012')
        part(w, (s * .155, .05, .37), 'Body'); w.name = f'Wing{tag}'
        g = join(f'Leg{tag}', [pixels(f'g{tag}', (.05, .05, .15), (s * .08, .02, .085), G, lambda *a: o()), pixels(f'f{tag}', (.12, .15, .025), (s * .08, -.03, .0125), G, lambda *a: o())])
        part(g, (s * .08, .02, .16))
    t = pixels('Tail', (.15, .1, .1), (0, .26, .37), G, lambda *a: y())
    part(t, (0, .21, .36), 'Body')


MODELS = {k: v for k, v in list(globals().items()) if k in ('cheese_monster cheese_wedge cheese_wheel cheese_block cheese_blue cheese_drip fondue_fountain cracker mouse '
                                                          'brick_2x4 brick_2x2 brick_1x2 brick_1x1 brick_slope block_boss block_duck').split()}
if __name__ == '__main__':
    run(MODELS)

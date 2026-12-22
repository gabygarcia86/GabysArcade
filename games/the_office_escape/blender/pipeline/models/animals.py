"""The bunnies and the unicorn, second version (extras_v2 pack).

  blender --background --python animals.py -- <model>   (or WASD Engine's build_models)

Same rules as the other packs (see extras.py). Every shape is thinned here, piece by piece, so
the face keeps its triangles and the back gives them up; packs.json then leaves the models alone.
"""
from kit_style import *  # noqa: F401,F403


def mix(a, b, t):
    """A color between two #rrggbb colors."""
    a, b = a.lstrip('#'), b.lstrip('#')
    return ''.join(f'{round(int(a[i:i + 2], 16) * (1 - t) + int(b[i:i + 2], 16) * t):02x}' for i in (0, 2, 4))


def ramp(ob, mats, fn):
    """Paint a gradient: fn(points, normals) from 0 to 1 picks a material from the list."""
    n = len(mats)
    for i, mt in enumerate(mats):
        paint(ob, mt, where=lambda p, q, i=i: (np.clip((np.clip(fn(p, q), 0, 1) * n).astype(int), 0, n - 1) == i))
    return ob


def near(p, c, r):
    """1 at the point c, falling to 0 at the radii r."""
    return np.clip(1 - np.sqrt((((p - np.array(c)) / np.array(r)) ** 2).sum(1)), 0, 1)


def curve(pts, n):
    """n points on a smooth curve through pts."""
    P = [np.array(p, float) for p in pts]
    P = [2 * P[0] - P[1], *P, 2 * P[-1] - P[-2]]
    out = []
    for k in range(n):
        u = k / (n - 1) * (len(pts) - 1)
        i = min(int(u), len(pts) - 2)
        t = u - i
        a, b, c, d = P[i:i + 4]
        out.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return out


def lock(name, pts, r, mat, n=9, sides=6, tip=.0):
    """A lock of hair: full in the middle, narrow at the root, pointed at the end."""
    rr = [r * (.55 + 1.1 * t) if t < .4 else r * max(tip, 1 - ((t - .4) / .6) ** 1.9) for t in [i / (n - 1) for i in range(n)]]
    return tube(name, curve(pts, n), rr, sides=sides, mat=mat)


# ---------- bunnies ----------
def rabbit(big):
    fur = [m('fur', 'f4efe6', 'Fur', s) for s in (100, 93, 86, 79, 72)]
    pink, nose = m('skin', 'eb9fae'), m('skin', 'd9738a')
    dark, glint = m('gloss', '1c110c'), m('gloss', 'ffffff')
    side = (1, -1)

    def coat(p, q):
        """Dark along the back, on the ears and brow; pale on the belly, cheeks, muzzle and paws."""
        v = .28 + .5 * smoothstep(-.1, .8, q[:, 2]) + .25 * smoothstep(.16, .27, p[:, 2])
        for s in side:
            v = v - 1.2 * near(p, (s * .03, -.165, .178), (.055, .06, .04)) - .9 * near(p, (s * .052, -.135, .222), (.04, .045, .04))
        return v - .9 * smoothstep(.05, .012, p[:, 2]) - .7 * near(p, (0, -.12, .1), (.09, .08, .09))

    # a crouching body: a round rump, a narrower chest, big thighs and long hind feet
    body = [ball((0, .055, .112), (.088, .108, .098)), ball((0, -.03, .105), (.066, .08, .08)), ball((0, -.085, .118), (.05, .045, .06))]
    for s in side:
        body += [ball((s * .066, .062, .078), (.038, .066, .06), rot=(18, 0, 0)),
                 *limb([(s * .078, .055, .02), (s * .076, -.055, .018)], [.019, .021]),
                 *limb([(s * .03, -.085, .09), (s * .031, -.108, .03)], [.021, .016]), ball((s * .032, -.123, .015), (.018, .027, .015))]
    # the head: a high forehead, full cheeks and a short muzzle
    hd = [ball((0, -.108, .212), (.054, .062, .054)), ball((0, -.092, .236), (.042, .045, .034)), ball((0, -.165, .186), (.021, .02, .017))]
    for s in side:
        hd += [ball((s * .027, -.132, .19), (.03, .034, .029)), ball((s * .012, -.172, .18), (.0155, .015, .0135))]
    res = .0055 if big else .007

    def ear(s):
        """A long leaf of an ear, hollow and pink at the front."""
        lean = (-8, s * 13, s * -8)
        turn = np.array(Matrix.Rotation(math.radians(lean[2]), 3, 'Z') @ Matrix.Rotation(math.radians(lean[1]), 3, 'Y') @ Matrix.Rotation(math.radians(lean[0]), 3, 'X'))
        e = sphere(f'ear{s}', (.023, .0105, .083), sides=36 if big else 12, mat=fur[2])

        def leaf(p):
            """Narrow at the root, widest above the middle, and set on the head."""
            p = np.array(p, float)
            p[:, 0] *= .8 + .28 * smoothstep(-.06, .02, p[:, 2])
            return p @ turn.T + np.array([s * .039, -.076, .318])
        warp(e, leaf)
        shade(e, 180)
        ramp(e, fur, lambda p, q: .2 + .75 * smoothstep(.27, .4, p[:, 2]))
        i = sphere(f'in{s}', (.0135, .0055, .056), (s * .0415, -.0825, .328), rot=lean, sides=16 if big else 8, mat=pink)
        return join(f'Ear{"L" if s > 0 else "R"}', [e, i])

    ears = {s: ear(s) for s in side}
    cotton = m('fur', 'f6f1e8')
    h = blob('h', hd, res=res, mat=fur[1])
    simplify(h, 3000 if big else 580)
    ramp(h, fur, coat)
    face = []
    for s in side:
        # the eye sits on the head's surface, a little sunk in, and looks the way the surface does
        _, hit, q, _ = h.closest_point_on_mesh(h.matrix_world.inverted() @ Vector((s * .046, -.15, .2195)))
        hit, q = np.array(h.matrix_world @ hit), np.array(q)
        turn = math.atan2(q[0], -q[1])
        u, up = np.array([math.cos(turn), math.sin(turn), 0]), np.array([0, 0, 1])
        out = np.array([math.sin(turn), -math.cos(turn), 0])
        rx, ry, rz = (.0135, .0085, .0165) if big else (.0135, .0085, .0155)
        c = hit - out * .0045

        def on_eye(a, b, lift=0.):
            """A point on the eyeball: a and b go from -1 to 1 across and up its front."""
            d = math.sqrt(max(0, 1 - a * a - b * b))
            return tuple(c + u * a * (rx + lift) + up * b * (rz + lift) + out * d * (ry + lift))
        face += [sphere(f'e{s}', (rx, ry, rz), tuple(c), rot=(0, 0, math.degrees(turn)), sides=24 if big else 10, mat=dark),
                 sphere(f'g{s}', .0038, on_eye(-.3, .42, -.0012), sides=10 if big else 6, mat=glint)]
        if big:
            face.append(sphere(f'gg{s}', .0019, on_eye(.4, -.42, -.0006), sides=8, mat=glint))
            # a heavy upper lid: the look of somebody in a long meeting
            lid = [on_eye(.93 * math.cos(math.radians(a)), .93 * math.sin(math.radians(a)) * .85, .0004) for a in range(0, 181, 18)]
            face.append(tube(f'lid{s}', lid, [.0006, .0014, .002, .0024, .0026, .0026, .0026, .0024, .002, .0014, .0006], sides=7, mat=fur[4]))
    nz = blob('nz', [ball((0, -.1865, .1925), (.0075, .005, .0042)), ball((0, -.1865, .1885), (.004, .0045, .004))], res=.0022 if big else .004, mat=nose)
    simplify(nz, 320 if big else 60)
    if big:
        # a split lip, whiskers, toes
        face.append(tube('lip', [(0, -.1885, .186), (0, -.189, .1785)], .0009, sides=5, mat=m('skin', '7a4a4e')))
        for s in side:
            face.append(tube(f'mo{s}', curve([(0, -.189, .1785), (s * .008, -.1875, .1735), (s * .017, -.1815, .1755)], 6), .0009, sides=5, mat=m('skin', '7a4a4e')))
            for k in range(4):
                a = (k - 1.5) * .22
                face.append(tube(f'wh{s}{k}', curve([(s * .02, -.182, .184 - k * .003), (s * .055, -.186 + k * .006, .19 - k * .007 + a * -.02), (s * .092, -.168 + k * .008, .186 - k * .014)], 6), [.0009, .0008, .0007, .0006, .0004, 0], sides=4, mat=m('plastic', 'fffaf2')))
    tail_balls = [ball((0, .165, .098), .03)] + [ball((.021 * math.cos(a), .172 + .008 * math.sin(a * 2), .1 + .021 * math.sin(a)), .017) for a in [k * math.pi / 3 for k in range(6)]]
    tail = blob('Tail', tail_balls, res=res, mat=cotton)
    simplify(tail, 700 if big else 130)

    if not big:
        b = blob('b', body, res=res, mat=fur[1]); simplify(b, 900); ramp(b, fur, coat)
        return part(join('Bunny', [b, h, *ears.values(), tail, nz, *face]), (0, 0, 0))

    b = blob('b', body, res=res, mat=fur[1]); simplify(b, 4200); ramp(b, fur, coat)
    # soft shapes that break the outline: a woolly chest and a cotton tail
    wool = []
    for k in range(24):
        u, a = (k + .5) / 24, k * 2.39996
        x, z = math.sqrt(u) * math.cos(a), math.sqrt(u) * math.sin(a)
        wool.append(ball((x * .036, -.127 + .022 * u * abs(x) - .004 * (k % 3), .122 + z * .032), .0125 - .003 * u))
    ruff = blob('ruff', wool, res=.0036, mat=fur[0]); simplify(ruff, 1300)
    fl = []
    for k in range(30):
        u, a = (k + .5) / 30, k * 2.39996
        q = math.sqrt(1 - (1 - 1.4 * u) ** 2)
        fl.append(ball((math.cos(a) * q * .029, .172 + (1 - 1.4 * u) * .027, .101 + math.sin(a) * q * .029), .0105))
    fluff = blob('fluff', [ball((0, .17, .101), .028), *fl], res=.0036, mat=cotton); simplify(fluff, 1500)
    for i, s in enumerate(side):
        for k in range(3):
            face.append(tube(f'toe{s}{k}', curve([(s * .076 + (k - 1) * .0095, -.0685, .03), (s * .076 + (k - 1) * .0098, -.0735, .0255), (s * .076 + (k - 1) * .01, -.0755, .019)], 5), [.0003, .0008, .001, .0008, .0003], sides=5, mat=fur[4]))
    toes = [f for f in face if f.name.startswith('toe')]
    face = [f for f in face if f not in toes]
    part(join('Body', [b, ruff, *toes]), (0, 0, 0))
    part(join('Head', [h, *face]), (0, -.075, .175), 'Body')
    part(nz, (0, -.18, .19), 'Head'); nz.name = 'Nose'
    for s in side:
        part(ears[s], (s * .027, -.084, .255), 'Head')
    part(join('Tail', [tail, fluff]), (0, .145, .1), 'Body')
    # management wears a tie
    red = m('gloss', 'b3202c')
    collar = tube('collar', [(math.cos(a) * .052, -.092 + math.sin(a) * .045, .163 + math.sin(a) * .012) for a in [math.pi * 2 * k / 24 for k in range(24)]], .0055, sides=8, closed=True, mat=m('paper', 'fbfbf7'))
    knot = extrude('knot', [(-.012, .008), (.012, .008), (.0075, -.012), (-.0075, -.012)], .013, at=(0, -.15, .152), rot=(-14, 0, 0), bevel=.003, segments=2, mat=red)
    tie = extrude('tie', [(-.0065, 0), (.0065, 0), (.0165, -.07), (0, -.088), (-.0165, -.07)], .006, at=(0, -.152, .142), rot=(-10, 0, 0), bevel=.0018, segments=2, mat=red)
    part(join('Tie', [tie, knot, collar]), (0, -.14, .16), 'Body')


def bunny_v2():
    """The small bunny: about 40 cm to the ear tips, one part, for a swarm of dozens."""
    rabbit(False)


def bunny_boss():
    """The bunny in charge: the same animal in close-up detail, with a tie. Body carries Head, Tail
    and Tie; Head carries EarL, EarR and Nose."""
    rabbit(True)


# ---------- unicorn ----------
def unicorn_v2():
    """A unicorn, 1.95 m to the tip of its horn. Body, with the neck and the mane, carries
    Head, Tail and the four legs (LegFL...); every leg carries its shin (ShinFL...), which bends at the knee or hock."""
    WHITE, LILAC, ROSE = 'f3eef8', 'c3a4e6', 'f0b3c6'
    coat = [m('skin', mix(WHITE, LILAC, t)) for t in (0, .14, .3, .48, .68)]
    blush = [m('skin', mix(WHITE, ROSE, t)) for t in (0, .25, .5, .75, 1)]
    gold, hoof, dark = m('metal', 'f0bf45'), m('gloss', '9a6fd0'), m('gloss', '2a1846')
    RB = ['ff3f66', 'ff8a2b', 'ffd42e', '43cf6b', '2f9dff', '7a56f5', 'e052d6']
    side = (1, -1)

    # the body: deep chest, a waist that tucks up, a round croup
    parts = [ball((0, -.3, .99), (.175, .2, .215)), ball((0, -.06, .965), (.19, .27, .195)), ball((0, .16, .985), (.18, .24, .18)), ball((0, .36, 1.01), (.185, .19, .195)), ball((0, -.33, 1.12), (.09, .15, .1))]
    line = [(0, -.32, 1.06), (0, -.43, 1.22), (0, -.53, 1.38), (0, -.585, 1.535)]
    rad = [.165, .12, .095, .086]
    parts += limb(curve(line, 7), list(np.interp(np.linspace(0, 3, 7), range(4), rad)))
    for s in side:
        parts += [ball((s * .095, -.32, .9), (.09, .12, .18), rot=(-14, 0, 0)), ball((s * .1, .37, .93), (.095, .15, .18), rot=(12, 0, 0))]
    b = blob('b', parts, res=.021, mat=coat[0])
    simplify(b, 3000)
    ramp(b, coat, lambda p, q: .62 * smoothstep(-.1, -1, q[:, 2]) + .25 * smoothstep(.9, .74, p[:, 2]))

    lc, rc = np.array(curve(line, 40)), np.interp(np.linspace(0, 3, 40), range(4), rad)

    def crest(z, a, off):
        """A point on the neck at height z, a radians around from its crest, off meters above it."""
        i = np.argmin(abs(lc[:, 2] - z))
        d = lc[min(i + 1, 39)] - lc[max(i - 1, 0)]
        d /= np.linalg.norm(d)
        back = np.cross(np.array([1, 0, 0]), d) * -1
        back = back if back[1] > 0 else -back
        return lc[i] + (rc[i] + off) * (math.cos(a) * back + math.sin(a) * np.array([1, 0, 0]))

    # the mane: long locks that swell off the crest, sweep back and curl at the ends. Most fall on the
    # left, some on the right, and a row along the crest covers the parting
    rnd = np.random.default_rng(4)
    mane = []

    def hair(name, z, s, fall, wide, back, r, c, sides=7):
        pts = [crest(z, s * .05, -.02), crest(z + .015, s * .42, .035), crest(z - fall * .3, s * wide, .05),
               crest(z - fall * .65, s * (wide + .25), .055) + np.array([0, back * .45, 0]), crest(z - fall * .9, s * (wide + .1), .06) + np.array([0, back, 0]),
               crest(z - fall, s * (wide - .15), .075) + np.array([0, back * 1.45, .02])]
        mane.append(lock(name, pts, r, m('rubber', c), n=12, sides=sides))
    n = 17
    for i in range(n):
        t = i / (n - 1)
        c = RB[min(6, int(t * 7))]
        c = mix(c, 'ffffff', .26) if i % 2 else c
        hair(f'ml{i}', 1.61 - .43 * t, 1, .34 + .07 * math.sin(i * 2.1), 1.15 + .3 * rnd.random(), .06 + .05 * rnd.random(), .036 + .008 * rnd.random(), c)
    for i in range(10):
        t = i / 9
        c = RB[min(6, int(t * 7))]
        hair(f'mr{i}', 1.6 - .42 * t, -1, .24 + .05 * math.sin(i * 1.7), 1.0 + .25 * rnd.random(), .06 + .04 * rnd.random(), .036, mix(c, 'ffffff', .26) if i % 2 == 0 else c)
    for i in range(9):
        t = i / 8
        z = 1.63 - .43 * t
        c = RB[min(6, int(t * 7))]
        pts = [crest(z, 0, -.015), crest(z - .035, .1, .035), crest(z - .1, -.05, .04), crest(z - .17, .12, .012)]
        mane.append(lock(f'mc{i}', pts, .036, m('rubber', mix(c, 'ffffff', .12)), n=8, sides=7))
    part(join('Body', [b, *mane]), (0, 0, .95))

    # the head: broad at the eyes, a straight nose, a soft rosy muzzle
    hp = [ball((0, -.6, 1.6), (.088, .11, .09)), *limb([(0, -.7, 1.565), (0, -.86, 1.44)], [.07, .05]), ball((0, -.885, 1.42), (.052, .052, .05)), ball((0, -.865, 1.383), (.036, .045, .026))]
    for s in side:
        hp += [ball((s * .035, -.65, 1.52), (.05, .082, .07)), ball((s * .024, -.905, 1.425), (.029, .03, .031)), ball((s * .052, -.695, 1.61), (.035, .045, .032))]
    hd = blob('hd', hp, res=.0125, mat=coat[0])
    simplify(hd, 2300)
    ramp(hd, blush, lambda p, q: 1.15 * near(p, (0, -.94, 1.4), (.14, .13, .13)) + sum(.75 * near(p, (s * .085, -.715, 1.515), (.05, .06, .045)) for s in side))
    H = [hd]
    for s in side:
        H += [sphere(f'ns{s}', (.0075, .008, .0125), (s * .0345, -.932, 1.434), rot=(20, 0, s * 35), sides=10, mat=m('skin', 'b56a86')),
              # large eyes: violet with a bright lower half, two glints, a lid and lashes
              sphere(f'ew{s}', (.017, .037, .041), (s * .0775, -.716, 1.578), rot=(-18, 0, s * 22), sides=22, mat=dark),
              sphere(f'ei{s}', (.0135, .025, .0225), (s * .083, -.7205, 1.5665), rot=(-18, 0, s * 22), sides=16, mat=m('gloss', '8a4df0')),
              sphere(f'eg{s}', (.006, .0095, .011), (s * .0915, -.7285, 1.594), sides=12, mat=m('gloss', 'ffffff')),
              sphere(f'eh{s}', (.004, .005, .0055), (s * .0935, -.7085, 1.5615), sides=8, mat=m('gloss', 'ffffff')),
              tube(f'lid{s}', curve([(s * .078, -.756, 1.57), (s * .0885, -.748, 1.603), (s * .0905, -.719, 1.622), (s * .086, -.687, 1.613), (s * .08, -.673, 1.59)], 11), [.001, .004, .0055, .006, .006, .006, .006, .006, .0055, .004, .001], sides=7, mat=m('skin', mix(WHITE, LILAC, .8)))]
        for k, (y, z, dy, dz) in enumerate([(-.70, 1.622, .012, .022), (-.686, 1.614, .022, .015), (-.676, 1.601, .026, .006)]):
            H.append(tube(f'la{s}{k}', curve([(s * .089, y, z), (s * .1, y + dy * .5, z + dz * .35), (s * .107, y + dy, z + dz)], 5), [.0036, .003, .0024, .0015, 0], sides=5, mat=dark))
        H.append(tube(f'sm{s}', curve([(s * .012, -.921, 1.388), (s * .034, -.905, 1.386), (s * .049, -.875, 1.396), (s * .053, -.857, 1.41)], 8), [.0006, .0018, .002, .002, .002, .002, .0018, .0006], sides=5, mat=m('skin', 'b56a86')))
        # leaf-shaped ears, pink inside
        lean = (-14, s * 20, s * -22)
        e = blob(f'ear{s}', [ball((s * .073, -.585, 1.735), (.031, .015, .065), rot=lean), ball((s * .058, -.59, 1.685), (.026, .02, .03), rot=lean)], res=.0085, mat=coat[0])
        simplify(e, 260)
        H += [e, sphere(f'in{s}', (.0185, .0075, .048), (s * .0765, -.5985, 1.733), rot=lean, sides=10, mat=m('skin', 'eb9db6'))]
    # the horn: a fluted cone, twisted like a unicorn's should be
    L, rows = .34, 30
    horn = lathe('horn', [(0, -.02)] + [(.034 * (1 - k / rows) ** .9 + .0015, L * k / rows) for k in range(rows + 1)] + [(0, L + .002)], sides=20, mat=gold)
    tilt = math.radians(30)

    def twist(p):
        p = np.array(p, float)
        a, r = np.arctan2(p[:, 1], p[:, 0]), np.hypot(p[:, 0], p[:, 1])
        r = r * (1 + .17 * np.cos(2 * a - p[:, 2] * 95))
        x, y, z = r * np.cos(a), r * np.sin(a), p[:, 2]
        return np.stack([x, -.672 + y * math.cos(tilt) - z * math.sin(tilt), 1.652 + y * math.sin(tilt) + z * math.cos(tilt)], 1)
    warp(horn, twist)
    shade(horn, 180)
    H.append(horn)
    # a forelock that parts around the horn, and tufts behind it to meet the mane
    fore = [[(.01, -.6, 1.685), (.022, -.66, 1.705), (.045, -.735, 1.672), (.04, -.785, 1.61), (.018, -.825, 1.55)],
            [(-.01, -.6, 1.685), (-.045, -.635, 1.712), (-.098, -.655, 1.685), (-.123, -.642, 1.61), (-.112, -.6, 1.525)],
            [(0, -.59, 1.69), (.05, -.62, 1.715), (.1, -.64, 1.685), (.123, -.632, 1.605), (.112, -.59, 1.52)],
            [(0, -.56, 1.69), (-.05, -.575, 1.71), (-.1, -.57, 1.655), (-.115, -.54, 1.57), (-.1, -.49, 1.5)],
            [(0, -.55, 1.685), (.05, -.55, 1.705), (.1, -.535, 1.64), (.112, -.5, 1.55), (.1, -.45, 1.48)],
            [(0, -.62, 1.69), (.012, -.6, 1.735), (.004, -.55, 1.735), (-.01, -.49, 1.67), (0, -.45, 1.58)]]
    for i, pts in enumerate(fore):
        c = [RB[6], RB[0], RB[0], RB[0], RB[1], RB[6]][i]
        H.append(lock(f'fl{i}', pts, .023 if i else .02, m('rubber', mix(c, 'ffffff', .28) if i % 2 else c), n=10, sides=7))
    part(join('Head', H), (0, -.585, 1.545), 'Body')

    # legs with real joints: a knee in front, a hock that points back behind
    for tag, s, front in (('FL', 1, True), ('FR', -1, True), ('BL', 1, False), ('BR', -1, False)):
        x = s * .115
        if front:
            top, mid, low = (x, -.33, .86), (x, -.345, .47), (x, -.335, .14)
            up = [*limb([top, (x, -.34, .64), mid], [.088, .06, .044]), ball(mid, (.046, .05, .055))]
        else:
            top, mid, low = (x, .37, .88), (x, .465, .5), (x, .42, .14)
            up = [*limb([top, (x, .355, .71), mid], [.105, .078, .043]), ball(mid, (.042, .055, .055))]
        g = blob(f'u{tag}', up, res=.0165, mat=coat[0]); simplify(g, 560)
        ramp(g, coat, lambda p, q: .42 * smoothstep(.85, .45, p[:, 2]))
        part(g, top, 'Body'); g.name = f'Leg{tag}'
        k2 = tuple(np.array(mid) * .5 + np.array(low) * .5)
        lo = blob(f'd{tag}', [ball(mid, (.042, .046, .05)), *limb([mid, k2, low], [.038, .03, .034]), ball(low, (.04, .044, .042)), *limb([low, (x, low[1] - .03, .085)], [.034, .042])], res=.0135, mat=coat[2]); simplify(lo, 520)
        ramp(lo, coat, lambda p, q: .42 + .55 * smoothstep(.45, .1, p[:, 2]))
        y = low[1] - .04
        hf = lathe(f'h{tag}', [(0, 0), (.063, 0), (.066, .006), (.054, .085), (.046, .096), (0, .096)], at=(x, y, 0), sides=18, mat=hoof)
        shoe = lathe(f's{tag}', [(.05, .083), (.0565, .08), (.0575, .09), (.052, .1), (.046, .1)], at=(x, y, 0), sides=18, mat=gold)
        # feathers of hair around the fetlock
        fe = []
        for k in range(9):
            a = math.radians(-10 + 200 * k / 8)
            cx, cy, d = math.cos(a), math.sin(a), .012 * (k % 2)
            fe.append(lock(f'f{tag}{k}', [(x + cx * .026, low[1] + cy * .026, .2), (x + cx * .044, low[1] - .004 + cy * .048, .16), (x + cx * .058, low[1] - .014 + cy * .064, .105 - d), (x + cx * .07, low[1] - .024 + cy * .078, .05 - d)], .0175, coat[1 if k % 2 else 0], n=7, sides=5))
        part(join(f'Shin{tag}', [lo, hf, shoe, *fe]), mid, f'Leg{tag}')

    # a long tail of the same rainbow, high at the root and sweeping back
    tl = []
    for i in range(21):
        a = i / 21 * math.pi * 2 * 1.62
        q = .35 + .65 * ((i * 7) % 21) / 20
        ox, oy = math.cos(a) * q, math.sin(a) * q
        c = RB[i % 7]
        L2 = .92 + .12 * math.sin(i * 1.7)
        pts = [(ox * .02, .5, 1.1 + oy * .012), (ox * .045, .6, 1.14 + oy * .035), (ox * .085, .7 + oy * .02, 1.02 + oy * .04), (ox * .115, .735 + oy * .05, .82), (ox * .125 + .02, .72 + oy * .06, 1.12 - L2 * .62), (ox * .1 + .035, .77 + oy * .05, 1.12 - L2 * .85), (ox * .06 + .03, .84 + oy * .03, 1.12 - L2 * .9)]
        tl.append(lock(f't{i}', pts, .032, m('rubber', mix(c, 'ffffff', .28) if i % 2 else c), n=13, sides=6))
    part(join('Tail', tl), (0, .5, 1.1), 'Body')


MODELS = dict(bunny_v2=bunny_v2, bunny_boss=bunny_boss, unicorn_v2=unicorn_v2)
if __name__ == '__main__':
    run(MODELS)

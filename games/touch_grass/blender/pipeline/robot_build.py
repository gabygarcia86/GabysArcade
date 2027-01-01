"""Builds the robot: the skeleton and every swappable body part, saves the .blend and exports the raw GLB.
  blender -b --factory-startup -P robot_build.py -- [--quick] [--shots folder]
Then run pack_models.mjs. Each object is called <slot>_<style> and is fixed rigidly to bones, as a real
machine would be. The game joins the chosen parts into one skinned mesh (src/player/Robot.js)."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
GAME = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))

reset()

# ---------------------------------------------------------------- Skeleton
J = {
    'hips': ((0, 0, .80), (0, 0, .88), None), 'spine': ((0, 0, .885), (0, 0, 1.0), 'hips'), 'chest': ((0, 0, 1.01), (0, 0, 1.2), 'spine'),
    'neck': ((0, .008, 1.215), (0, .004, 1.275), 'chest'), 'head': ((0, .002, 1.272), (0, 0, 1.6), 'neck'),
    'hat': ((0, .01, 1.648), (0, .01, 1.74), 'head'), 'pack': ((0, .10, 1.10), (0, .2, 1.10), 'chest'),
    'ear_L': ((.216, .012, 1.510), (.225, .02, 1.68), 'head'),
    'clav_L': ((.085, 0, 1.160), (.2, 0, 1.160), 'chest'), 'uparm_L': ((.250, 0, 1.150), (.250, 0, .890), 'clav_L'), 'pad_L': ((.250, 0, 1.150), (.33, 0, 1.150), 'clav_L'),
    'foarm_L': ((.250, 0, .890), (.250, 0, .650), 'uparm_L'), 'hand_L': ((.250, 0, .650), (.250, 0, .55), 'foarm_L'),
    'thigh_L': ((.112, 0, .765), (.112, 0, .435), 'hips'), 'shin_L': ((.112, 0, .435), (.112, 0, .108), 'thigh_L'), 'knee_L': ((.112, 0, .435), (.112, -.08, .435), 'thigh_L'),
    'foot_L': ((.112, 0, .108), (.112, -.09, .03), 'shin_L'), 'toe_L': ((.112, -.092, .030), (.112, -.16, .03), 'foot_L'),
}
FINGERS = {'f1': (-.034, .040, .034), 'f2': (-.0115, .044, .037), 'f3': (.0115, .042, .035), 'f4': (.033, .034, .029)}  # y, lengths
H = 1.22  # hands are drawn at normal size and enlarged around the wrist
WX, WZ = .250, .650
hand_at = lambda x, y, z: (WX + x * H, y * H, WZ + z * H)
for f, (y, l1, l2) in FINGERS.items():
    J[f + 'a_L'] = (hand_at(0, y, -.092), hand_at(0, y, -.092 - l1), 'hand_L')
    J[f + 'b_L'] = (hand_at(0, y, -.092 - l1), hand_at(0, y, -.092 - l1 - l2), f + 'a_L')
J['tha_L'] = (hand_at(-.006, -.036, -.033), hand_at(-.010, -.062, -.063), 'hand_L')
J['thb_L'] = (hand_at(-.010, -.062, -.063), hand_at(-.012, -.078, -.093), 'tha_L')
for k in [k for k in J if k.endswith('_L')]:
    h, t, p = J[k]
    J[k[:-2] + '_R'] = ((-h[0], h[1], h[2]), (-t[0], t[1], t[2]), p[:-2] + '_R' if p.endswith('_L') else p)

parts = []
def part(name):
    p = Part(name, J)
    parts.append(p)
    return p


# ---------------------------------------------------------------- Heads
def head(name, a=.218, b=.222, c=.202, e=2.45, jaw=.24, brow=(.30, 7), vis=(59, 20, -25), vn=2.7, n=56, crest='wedge', ears=None, cz=.170, dome=0):
    """The helmet is a set of rings around the face, so the rim of the visor is one clean loop.
    vis: how far the visor reaches in degrees: sideways, up, down. brow: how far its top dips in the middle."""
    P = part(name)
    C = np.array([0, -.004, cz])

    def surface(d, off=0):
        d = np.asarray(d, float)
        r = (np.abs(d[:, 0] / a) ** e + np.abs(d[:, 1] / b) ** e + np.abs(d[:, 2] / c) ** e) ** (-1 / e)
        p = d * (r + off)[:, None] if np.ndim(off) else d * (r + off)[:, None]
        low = np.clip(-p[:, 2] / c, 0, 1) ** 1.4
        p[:, 0] *= 1 - jaw * low
        p[:, 1] *= 1 - jaw * .35 * low * (p[:, 1] < 0)
        return p + C

    phi = np.radians(360 * np.arange(n) / n)  # 0 is the robot's left, 90 the top
    cs, sn = np.cos(phi), np.sin(phi)
    rr = (np.abs(cs) ** vn + np.abs(sn) ** vn) ** (-1 / vn)
    az = vis[0] * rr * cs
    dip = brow[1] * np.exp(-(cs / brow[0]) ** 2) if brow[0] else 0
    narrow = 1 - .16 * np.clip(-sn, 0, 1)
    el = np.where(sn > 0, vis[1] * rr * sn - dip * (sn > .2), -vis[2] * rr * sn)
    az = np.radians(az * narrow)
    el = np.radians(el)

    def face(s):
        A, E = az * s, el * s
        return np.stack([np.sin(A) * np.cos(E), -np.cos(A) * np.cos(E), np.sin(E)], 1)

    d0 = face(1)
    th0, ph = np.arccos(np.clip(-d0[:, 1], -1, 1)), np.arctan2(d0[:, 2], d0[:, 0])

    def back(s):
        t = th0 + (math.pi - th0) * s
        return np.stack([np.sin(t) * np.cos(ph), -np.cos(t), np.sin(t) * np.sin(ph)], 1)

    us = [360 * j / n for j in range(n + 1)]
    # the glass
    g = B()
    S = [.02, .16, .32, .48, .64, .80, .92, 1.0, 1.03]
    g.grid([surface(face(min(s, 1.03)), -.0085 + dome * (1 - s * s)) for s in S], S, 'visor', us=us)
    for ring, s in zip(g.rings, S):  # flat coordinates, so the game can draw the eyes on the glass
        for v, x, y in zip(ring, az * s, el * s):
            v[g.pu], v[g.pv] = x, y
    mid = g.bm.faces.new(g.rings[0][::-1])
    mid.material_index, mid.smooth = IDX['visor'], True
    X, Y = np.radians(vis[0]) * 1.05, np.radians(max(vis[1], -vis[2])) * 1.05
    for f in g.bm.faces:
        for l in f.loops:
            l[g.uv].uv = (l.vert[g.pu] / X * .5 + .5, l.vert[g.pv] / Y * .5 + .5)
    P.add(g, 'head')
    # the shell
    h = B()
    k = 21
    V = lambda *v: tuple(x if x <= 6 else 6 + (x - 6) * k / 15 for x in v)
    S = [(0, -.022), (0, -.003), (.004, .0012), (.018, .002), (.034, .0015), (.044, 0)] + [(.044 + (.988 - .044) * ((i + 1) / k) ** 1.05, 0) for i in range(k)]
    h.grid([surface(back(s), o) for s, o in S], list(range(len(S))), 'shell', us=us)
    end = h.bm.faces.new(h.rings[-1])  # part of the last panel, or its seam would run around the pole too
    end.smooth, end[h.base], end[h.v] = True, 1, 98
    h.paint(h.pick(v=V(0, 2)), 'trim')
    step = 360 / n
    if crest == 'wedge':
        w = h.pick(u=(90 - step * 3.1, 90 + step * 3.1), v=V(7, 14))
        h.plate(w, .0035, .003, 'trim')
        h.plate(h.pick(u=(90 - step * 2.1, 90 + step * 2.1), v=V(9, 13)), .003, .003, 'accent')
    if crest == 'fin':
        h.plate(h.pick(u=(90 - step * 2.1, 90 + step * 2.1), v=V(7, 13)), .004, .003, 'trim')
        f = B()
        f.loft([(-.105, 0, 0, .011, .012, 2.5), (-.06, 0, .012, .013, .034, 2.5), (.02, 0, .012, .013, .048, 2.5), (.09, 0, .004, .012, .040, 2.5), (.15, 0, -.012, .008, .016, 2.5)], 16, 3, 'accent')
        f.sink(f.pick(u=(60, 120), v=V(1, 3)), .002, .002, 'glow')
        f.sink(f.pick(u=(-120, -60), v=V(1, 3)), .002, .002, 'glow')
        P.add(f, 'head', at(0, .012, cz + c - .004) @ rot('X', 90))
    if crest == 'band':
        h.plate(h.pick(v=V(8, 10)), .003, .003, 'accent')
    h.seam(h.pick(v=V(15.5, 99)))
    h.seam(h.pick(u=(212, 328), v=V(5, 9)))
    for u0 in (218, 322 - step * 3):
        h.sink(h.pick(u=(u0, u0 + step * 3), v=V(6, 7.4)), .003, .002, 'glow')
    if crest != 'fin':
        for u0, u1 in ((38, 70), (110, 142)):
            h.seam(h.pick(u=(u0, u1), v=V(5, 13)))
    h.decal(h.pick(u=(14, 34), v=V(8, 11)), (0, 0), turn=1)
    P.add(h, 'head')
    # round ears, with a lit ring
    r = .066 if ears != 'big' else .078
    q = B()
    q.lathe([(r * .9, -.030), (r * 1.08, -.012), (r * 1.10, .004), (r * 1.02, .014), (r * .90, .016), (r * .86, .010), (r * .84, .010), (r * .60, .012), (r * .56, .012), (r * .52, .018), (r * .34, .021), (0, .022)], 32, 'trim',
            ['trim', 'trim', 'trim', 'trim', 'trim', 'glow', 'glow', 'glow', 'trim', 'shell', 'shell'])
    P.add(q, 'head', at(a * .965, .012, cz + .002) @ rot('Z', 0) @ ALONG_X, mirror=True)
    q = B()  # the port at the back
    q.lathe([(.046, -.008), (.050, .003), (.043, .007), (.038, .003), (.036, .003), (.030, .003), (.027, .006), (0, .008)], 28, 'trim', ['trim', 'trim', 'trim', 'glow', 'glow', 'trim', 'accent'])
    P.add(q, 'head', at(0, -.004 + b, cz) @ rot('X', -90))
    # what the head stands on
    q = B()
    q.lathe([(.062, .012), (.070, .004), (.064, -.010), (.050, -.014)], 24, 'joint')
    P.add(q, 'head', at(0, .004, .0))
    return P, surface

head('head_scout')
head('head_bubble', a=.222, b=.228, c=.214, e=2.05, jaw=.10, brow=(0, 0), vis=(84, 50, -40), vn=2.15, crest='band', dome=.006)
head('head_knight', a=.208, b=.228, c=.206, e=3.0, jaw=.36, brow=(.26, 6), vis=(66, 12, -15), vn=3.4, crest='fin')
P, S = head('head_cub', a=.236, b=.214, c=.190, e=2.6, jaw=.10, brow=(0, 0), vis=(60, 25, -24), vn=3.4, crest='band', ears='big')
q = B()  # cat ears
q.loft([(-.03, 0, 0, .064, .030, 2.2), (.02, .006, 0, .054, .026, 2.1), (.07, .016, .002, .030, .016, 2), (.108, .024, .004, .006, .005, 2)], 20, 4, 'shell')
q.sink(q.pick(u=(-52, 52), v=(1, 2.4)), .004, .004, 'glow')
P.add(q, 'head', at(.132, .004, .318) @ rot('Y', 24) @ Matrix.Scale(1.12, 4), mirror=True)


# ---------------------------------------------------------------- Torsos
def neck(P):
    q = B()
    prof = []
    for i in range(6):
        z = -.052 + i * .021
        prof += [(.047, z), (.052, z + .006), (.052, z + .011), (.047, z + .017)]
    q.lathe(prof, 24, 'rubber')
    P.add(q, 'neck')
    q = B()
    for x in (-1, 1):
        q.tube([(x * .056, .020, -.07), (x * .078, .030, -.02), (x * .064, .022, .055)], .0075, 8, 'joint', 3)
    P.add(q, 'neck')

def belly(P, w=1.0, plate='shell'):
    q = B()
    prof = []
    for i in range(5):
        z = -.055 + i * .031
        prof += [(z, 0, 0, .090 * w, .070 * w, 2.4), (z + .008, 0, 0, .099 * w, .078 * w, 2.4), (z + .018, 0, 0, .099 * w, .078 * w, 2.4), (z + .026, 0, 0, .090 * w, .070 * w, 2.4)]
    q.loft(prof, 32, 1, 'rubber', cap=(False, False))
    P.add(q, 'spine')

def pelvis(P, w=1.0, trim='trim'):
    q = B()
    q.loft([(-.100, 0, .004, .030, .042, 2.4), (-.075, 0, .003, .052, .066, 2.5), (-.03, 0, 0, .104 * w, .086 * w, 2.7), (.02, 0, 0, .122 * w, .094 * w, 2.7), (.052, 0, 0, .114 * w, .088 * w, 2.7), (.056, 0, 0, .104 * w, .080 * w, 2.7), (.036, 0, 0, .096 * w, .072 * w, 2.7)], 36, 3, 'shell', cap=(True, False))
    q.plate(q.pick(v=(3.0, 4.0)), .003, .002, trim)
    q.plate(q.pick(u=(-32, 32), v=(.7, 2.8)), .004, .003)
    q.plate(q.pick(u=(148, 212), v=(1, 2.8)), .004, .003, 'trim')
    q.sink(q.pick(u=(-12, 12), v=(3.2, 3.8)), .002, .001, 'glow')
    P.add(q, 'hips')
    q = B()
    q.lathe([(.030, -.02), (.044, -.012), (.047, 0), (.044, .012), (.030, .016), (.026, .013), (0, .013)], 24, 'joint', ['joint', 'joint', 'joint', 'joint', 'accent', 'accent'])
    P.add(q, 'hips', at(.118 * w, 0, -.018) @ ALONG_X, mirror=True)

def reactor(P, y, z, r=.034, mat='glow'):
    """The light in the chest."""
    q = B()
    q.lathe([(r * 1.34, -.02), (r * 1.36, .004), (r * 1.22, .010), (r * 1.08, .008), (r * 1.02, .000), (r * .7, .003), (0, .006)], 28, 'trim', ['trim', 'accent', 'trim', 'trim', mat, mat])
    P.add(q, 'chest', at(0, y, z) @ rot('X', 90) @ Matrix.Diagonal((1.25, .85, 1, 1)))

def torso(name, secs, front, n=44, sub=4, w=1, pel=1, light=(-.118, .035, .034), low='trim'):
    P = part(name)
    q = B()
    q.loft(secs, n, sub, 'shell', cap=(False, False))
    front(q)
    P.add(q, 'chest')
    q = B()  # inside, so that nobody looks through the collar
    q.loft([(-.05, 0, 0, .08, .07, 2.5), (.1, 0, 0, .13, .09, 2.6), (.17, 0, .004, .075, .065, 2.2), (.19, 0, .005, .05, .05, 2)], 24, 2, 'joint')
    P.add(q, 'chest')
    q = B()  # shoulder sockets
    q.lathe([(.040, -.05), (.050, -.02), (.050, .02), (.042, .034), (.030, .04)], 22, 'joint')
    P.add(q, 'chest', at(.150, 0, .148) @ ALONG_X, mirror=True)
    neck(P); belly(P, w); pelvis(P, pel)
    if light:
        reactor(P, *light)
    return P

def scout_front(q):
    q.paint(q.pick(v=(0, 1.5)), 'trim')
    q.plate(q.pick(u=(-38, 38), v=(1.0, 2.7)), .003, .004, 'trim')
    q.plate(q.pick(u=(-66, 66), v=(2.9, 4.7)), .006, .005)
    q.seam(q.pick(u=(118, 242), v=(2.0, 5)))
    for u in ((78, 104), (-104, -78)):
        q.sink(q.pick(u=u, v=(1.0, 1.9)), .004, .003, 'glow')
    q.paint(q.pick(v=(5.0, 6.8)), 'trim')
    q.decal(q.pick(u=(20, 46), v=(3.6, 4.3)), (1, 0))
torso('torso_scout', [(-.066, 0, 0, .092, .074, 2.6), (-.070, 0, 0, .106, .086, 2.6), (-.035, 0, -.004, .132, .104, 2.7), (.035, 0, -.008, .162, .124, 2.8), (.105, 0, -.004, .172, .124, 2.9), (.160, 0, .002, .140, .100, 2.7), (.186, 0, .006, .096, .078, 2.4), (.196, 0, .008, .080, .068, 2.2), (.190, 0, .008, .068, .058, 2.1), (.165, 0, .008, .064, .055, 2)], scout_front, light=(-.1215, -.026, .031))

def barrel_front(q):
    q.plate(q.pick(v=(1.0, 1.8)), .003, .003, 'trim')
    q.seam(q.pick(u=(-52, 52), v=(2.2, 4.6)))
    q.sink(q.pick(u=(-26, 26), v=(3.9, 4.3)), .003, .002, 'glow')
    q.seam(q.pick(u=(120, 240), v=(2.2, 4.6)))
    q.paint(q.pick(v=(5.4, 6.4)), 'accent')
    q.decal(q.pick(u=(-20, 20), v=(2.6, 3.6)), (2, 0))
torso('torso_barrel', [(-.072, 0, 0, .098, .086, 2.1), (-.080, 0, 0, .120, .106, 2.1), (-.045, 0, 0, .150, .130, 2.1), (.030, 0, -.004, .170, .150, 2.1), (.100, 0, -.002, .166, .142, 2.1), (.158, 0, .002, .130, .108, 2.1), (.188, 0, .006, .090, .078, 2.1), (.196, 0, .008, .078, .068, 2.1), (.178, 0, .008, .064, .055, 2)], barrel_front, w=1.12, pel=1.1, light=None)

def vanguard_front(q):
    q.paint(q.pick(u=(-14, 14), v=(1.6, 5)), 'trim')
    q.plate(q.pick(u=(17, 72), v=(2.0, 4.6)), .010, .007)
    q.plate(q.pick(u=(-72, -17), v=(2.0, 4.6)), .010, .007)
    q.plate(q.pick(u=(28, 58), v=(2.9, 4.2)), .005, .005, 'accent')
    q.plate(q.pick(u=(-58, -28), v=(2.9, 4.2)), .005, .005, 'accent')
    q.plate(q.pick(u=(125, 235), v=(1.5, 4.6)), .007, .005, 'trim')
    q.paint(q.pick(v=(0, 1.6)), 'trim')
    q.paint(q.pick(v=(5.0, 6.6)), 'trim')
torso('torso_vanguard', [(-.066, 0, 0, .090, .074, 2.8), (-.070, 0, 0, .104, .086, 2.8), (-.030, 0, -.004, .130, .104, 3.0), (.040, 0, -.012, .180, .132, 3.4), (.110, 0, -.008, .192, .132, 3.4), (.165, 0, .002, .150, .108, 3.0), (.200, 0, .006, .104, .088, 2.6), (.222, 0, .010, .094, .084, 2.4), (.216, 0, .010, .082, .073, 2.3), (.165, 0, .008, .066, .057, 2)], vanguard_front, light=(-.139, .060, .024))

def core_front(q):
    q.sink(q.pick(u=(-40, 40), v=(1.8, 4.4)), .012, .006, 'joint')
    q.plate(q.pick(u=(58, 140), v=(1.4, 4.6)), .005, .004)
    q.plate(q.pick(u=(-140, -58), v=(1.4, 4.6)), .005, .004)
    q.paint(q.pick(v=(0, 1.2)), 'trim')
    q.paint(q.pick(v=(5.0, 6.6)), 'accent')
P = torso('torso_core', [(-.066, 0, 0, .090, .074, 2.3), (-.070, 0, 0, .104, .086, 2.3), (-.030, 0, -.004, .134, .108, 2.4), (.040, 0, -.008, .164, .128, 2.5), (.110, 0, -.004, .168, .124, 2.6), (.162, 0, .002, .136, .100, 2.5), (.186, 0, .006, .096, .078, 2.4), (.196, 0, .008, .080, .068, 2.2), (.178, 0, .008, .064, .055, 2)], core_front, light=None)
q = B()
q.lathe([(.060, -.03), (.063, .004), (.056, .012), (.049, .008), (.046, .001), (.033, .004), (.030, .012), (.018, .016), (0, .017)], 32, 'trim', ['trim', 'accent', 'trim', 'trim', 'glow', 'trim', 'glow', 'glow'])
P.add(q, 'chest', at(0, -.124, .050) @ rot('X', 90))


# ---------------------------------------------------------------- Arms
def arm_joints(P, r=1.0):
    q = B(); q.ball(.050 * r, 'joint', 22); P.add(q, 'uparm_L', mirror=True)
    q = B(); q.lathe([(.024, -.25), (.028, -.23), (.028, -.03), (.024, 0)], 18, 'joint'); P.add(q, 'uparm_L', mirror=True)
    q = B()
    q.lathe([(0, -.044), (.022, -.044), (.030, -.041), (.034, -.034), (.040, -.030), (.041, 0), (.040, .030), (.034, .034), (.030, .041), (.022, .044), (0, .044)], 24, 'joint', ['accent', 'accent', 'joint', 'joint', 'rubber', 'rubber', 'joint', 'joint', 'accent', 'accent'])
    P.add(q, 'foarm_L', ALONG_X, mirror=True)
    q = B(); q.lathe([(.022, -.245), (.031, -.238), (.031, -.224), (.026, -.218), (.030, -.212), (.030, -.19), (.024, -.03), (.022, 0)], 20, 'joint'); P.add(q, 'foarm_L', mirror=True)
    q = B()
    for y in (-1, 1):
        q.tube([(.012, y * .026, -.215), (.016, y * .046, -.262), (.010, y * .032, -.305)], .0055, 8, 'rubber', 4)
    P.add(q, 'uparm_L', at(0, 0, .025), mirror=True)

def pad(P, r=.100, spread=88, tilt=46, e=2.3, scale=(1.05, 1.12, 1), glow=True, mat='shell', stripe='trim'):
    q = B(); q.dome(r, spread, 32, 7, mat, e, .009, scale)
    q.seam(q.pick(v=(0, 3.1)))
    q.plate(q.pick(v=(5.0, 6.0)), .003, .002, stripe)
    if glow:
        q.sink(q.pick(u=(48, 132), v=(3.2, 4.9)), .003, .003, 'glow')
    q.decal(q.pick(u=(-40, 40), v=(3.2, 4.9)), (3, 0))
    P.add(q, 'pad_L', at(-.006, 0, .002) @ rot('Y', tilt), mirror=True)

def arms(name, up, fore, up_detail, fore_detail, pads, n=28, r=1.0):
    P = part(name); arm_joints(P, r)
    if up:
        q = B(); q.loft(up, n, 3, 'shell', cap=(False, False)); up_detail(q); P.add(q, 'uparm_L', mirror=True)
    q = B(); q.loft(fore, n, 4, 'shell', cap=(False, False)); fore_detail(q); P.add(q, 'foarm_L', mirror=True)
    if pads is not None:
        pad(P, **pads)
    return P

WIDE = 1.16
widen = lambda S, k=WIDE: [(z, x, y, a * k, b * k, e) for z, x, y, a, b, e in S]

def up_scout(q):
    q.seam(q.pick(u=(28, 152), v=(1.2, 3.8)))
    q.plate(q.pick(u=(52, 128), v=(1.6, 2.6)), .003, .003, 'trim')
    q.paint(q.pick(v=(3.7, 5.2)), 'trim')
def fore_scout(q):
    q.paint(q.pick(v=(0, 1.1)), 'trim')
    q.seam(q.pick(u=(-150, 30), v=(1.4, 4.6)))
    q.sink(q.pick(u=(48, 118), v=(1.5, 3.3)), .004, .004, 'glow')
    q.plate(q.pick(u=(48, 118), v=(3.5, 4.5)), .003, .003, 'trim')
    q.sink(q.pick(u=(70, 96), v=(3.75, 4.25)), .002, .002, 'glow')
    q.paint(q.pick(v=(4.95, 7)), 'trim')
    q.decal(q.pick(u=(-60, -14), v=(2.0, 3.4)), (0, 1), turn=1)
UP = [(-.052, 0, 0, .034, .036, 2.5), (-.050, 0, 0, .044, .047, 2.5), (-.085, .001, 0, .051, .054, 2.7), (-.150, .001, 0, .052, .055, 2.8), (-.192, 0, 0, .045, .048, 2.7), (-.196, 0, 0, .037, .040, 2.6), (-.176, 0, 0, .032, .034, 2.5)]
FORE = [(-.034, 0, 0, .036, .040, 2.5), (-.030, 0, 0, .046, .050, 2.5), (-.062, .003, 0, .058, .063, 2.8), (-.118, .004, 0, .064, .068, 3.0), (-.176, .002, 0, .056, .060, 2.9), (-.208, 0, 0, .049, .052, 2.7), (-.212, 0, 0, .041, .044, 2.6), (-.192, 0, 0, .034, .036, 2.5)]
UP, FORE = widen(UP), widen(FORE)
arms('arms_scout', UP, FORE, up_scout, fore_scout, {})

def tubes(q):
    q.paint(q.pick(v=(0, 9)), 'rubber')
P = part('arms_tubes'); arm_joints(P, 1.06)
def ribs(z0, z1, r, k):
    out, d = [], (z1 - z0) / k
    for i in range(k):
        z = z0 + d * i
        out += [(r * .86, z), (r, z + d * .3), (r, z + d * .6), (r * .86, z + d * .9)]
    return out
q = B(); q.lathe(ribs(-.215, -.045, .038, 8), 24, 'rubber'); P.add(q, 'uparm_L', mirror=True)
q = B(); q.lathe(ribs(-.120, -.035, .040, 4), 24, 'rubber'); P.add(q, 'foarm_L', mirror=True)
q = B(); q.lathe([(.036, -.218), (.050, -.222), (.062, -.212), (.066, -.190), (.060, -.150), (.050, -.118), (.040, -.112)], 32, 'shell'); q.plate(q.pick(v=(2, 3)), .003, .003, 'accent'); P.add(q, 'foarm_L', mirror=True)
q = B(); q.lathe([(.057, -.166), (.0625, -.170), (.0625, -.177), (.058, -.180)], 32, 'glow'); P.add(q, 'foarm_L', mirror=True)
pad(P, .092, 100, 60, 2.0, (1, 1, 1), False, 'shell', 'accent')

def up_guard(q):
    q.plate(q.pick(u=(30, 150), v=(1.2, 3.6)), .006, .005, 'trim')
    q.paint(q.pick(v=(3.7, 5.2)), 'accent')
def fore_guard(q):
    q.plate(q.pick(u=(20, 160), v=(.9, 4.6)), .010, .007)
    q.plate(q.pick(u=(48, 132), v=(1.5, 4.0)), .006, .005, 'accent')
    q.sink(q.pick(u=(78, 102), v=(1.8, 3.7)), .003, .003, 'glow')
    q.plate(q.pick(u=(-150, -30), v=(1.4, 4.4)), .003, .003, 'trim')
    q.decal(q.pick(u=(-14, 14), v=(2.0, 3.6)), (1, 1), turn=1)
grow = lambda S, k: [(z, x, y, a * k, b * k, e + .5) for z, x, y, a, b, e in S]
arms('arms_guard', grow(UP, 1.06), grow(FORE, 1.14), up_guard, fore_guard, dict(r=.122, spread=84, tilt=48, e=3.0, scale=(1.05, 1.15, .92), stripe='accent'))

def up_fin(q):
    q.sink(q.pick(u=(70, 110), v=(1.0, 3.8)), .002, .002, 'glow')
    q.seam(q.pick(u=(150, 210), v=(1.0, 3.8)))
def fore_fin(q):
    q.sink(q.pick(u=(80, 100), v=(1.0, 4.6)), .002, .002, 'glow')
    q.paint(q.pick(u=(-150, -30)), 'trim')
P = arms('arms_fins', grow(UP, .92), grow(FORE, .88), up_fin, fore_fin, dict(r=.094, spread=76, tilt=56, e=2.0, scale=(1, 1.2, 1), glow=False, stripe='accent'))
q = B(); q.loft([(-.215, .0, 0, .004, .012, 2), (-.15, .012, .012, .006, .022, 2.2), (-.08, .010, .038, .006, .028, 2.2), (-.02, .004, .066, .004, .016, 2), (.012, 0, .078, .002, .004, 2)], 16, 4, 'accent'); P.add(q, 'foarm_L', at(.004, .040, -.01), mirror=True)


# ---------------------------------------------------------------- Hands
def hands(name, style):
    P = part(name)
    BIG = Matrix.Scale(H, 4)
    q = B(); q.ball(.026, 'joint', 18); P.add(q, 'hand_L', BIG, mirror=True)
    fat = {'scout': 1, 'mitts': 1.42, 'fine': .84}[style]
    q = B()
    q.loft([(-.004, 0, 0, .016 * fat, .024, 3), (-.018, 0, 0, .021 * fat, .038, 3.4), (-.062, 0, 0, .021 * fat, .046, 3.6), (-.090, 0, 0, .015 * fat, .042, 3.4), (-.094, 0, 0, .010, .034, 3)], 28, 3, {'scout': 'joint', 'mitts': 'rubber', 'fine': 'trim'}[style])
    P.add(q, 'hand_L', BIG, mirror=True)
    q = B()  # the plate on the back of the hand
    if style == 'scout':
        q.loft([(-.008, .010, 0, .017, .030, 3.2), (-.022, .012, 0, .021, .043, 3.4), (-.060, .012, 0, .020, .0495, 3.6), (-.084, .010, 0, .014, .046, 3.4)], 28, 4, 'shell')
        q.seam(q.pick(u=(52, 128), v=(.8, 2.4)))
        q.sink(q.pick(u=(78, 102), v=(1.2, 2.0)), .002, .002, 'glow')
        P.add(q, 'hand_L', BIG, mirror=True)
    elif style == 'mitts':
        q.lathe([(.034, .010), (.048, .004), (.052, -.010), (.047, -.024), (.036, -.028)], 28, 'shell'); P.add(q, 'hand_L', BIG @ at(0, 0, .010), mirror=True)
        q = B(); q.dome(.036, 70, 24, 5, 'shell', 2.4, .005, (1.05, .9, .55)); q.seam(q.pick(v=(0, 3))); P.add(q, 'hand_L', BIG @ at(.016, 0, -.052) @ rot('Y', 90), mirror=True)
    else:
        q.loft([(-.006, .008, 0, .013, .022, 3), (-.03, .010, 0, .016, .034, 3), (-.07, .009, 0, .014, .040, 3), (-.086, .007, 0, .009, .036, 3)], 24, 3, 'accent')
        q.sink(q.pick(u=(60, 120), v=(.5, 2.4)), .002, .002, 'glow'); P.add(q, 'hand_L', BIG, mirror=True)

    def segment(bone, L, r, tip, m=None):
        core = B(); core.lathe([(r * .74, -L + .002), (r * .78, -.004), (r * .5, .004)], 12, 'joint'); P.add(core, bone, BIG @ (m or Matrix()), mirror=True)
        k = B(); k.ball(r * 1.0, 'joint', 12); P.add(k, bone, BIG @ (m or Matrix()), mirror=True)
        s = B()
        if style == 'mitts':
            s.loft([(-.002, 0, 0, r * .9, r * .9, 2), (-L * .4, 0, 0, r * 1.16, r * 1.16, 2), (-L * .85, 0, 0, r * 1.08, r * 1.08, 2)] + ([(-L * 1.04, 0, 0, r * .7, r * .7, 2), (-L * 1.12, 0, 0, r * .15, r * .15, 2)] if tip else []), 14, 3, 'rubber' if not tip else 'shell')
        else:
            z1 = -L * (1.02 if tip else .86)
            s.loft([(-.006, r * .12, 0, r * .92, r * .98, 3), (-.010, r * .16, 0, r * 1.10, r * 1.14, 3.2), (z1 * .72, r * .14, 0, r * 1.02, r * 1.06, 3.2), (z1, r * .04, 0, r * (.56 if tip else .92), r * (.66 if tip else .98), 2.8)], 14, 2, 'shell' if style == 'scout' else 'trim')
            if style == 'fine' and tip:
                s.paint(s.pick(v=(1.9, 9)), 'glow')
            elif style == 'scout':
                s.paint(s.pick(u=(-140, -40)), 'joint')
        P.add(s, bone, BIG @ (m or Matrix()), mirror=True)

    for f, (y, l1, l2) in FINGERS.items():
        r = .0100 * (fat if style == 'mitts' else (.86 if style == 'fine' else 1)) * (.90 if f == 'f4' else 1)
        segment(f + 'a_L', l1, r, False)
        segment(f + 'b_L', l2, r * .93, True)
    d1 = Vector(J['tha_L'][1]) - Vector(J['tha_L'][0]); d2 = Vector(J['thb_L'][1]) - Vector(J['thb_L'][0])
    r = .0112 * (1.3 if style == 'mitts' else 1)
    for b, d, tip in (('tha_L', d1, False), ('thb_L', d2, True)):
        segment(b, d.length / H, r, tip, (-d).to_track_quat('Z', 'Y').to_matrix().to_4x4())

hands('hands_scout', 'scout'); hands('hands_mitts', 'mitts'); hands('hands_fine', 'fine')


# ---------------------------------------------------------------- Legs
def leg_joints(P):
    q = B(); q.ball(.056, 'joint', 22); P.add(q, 'thigh_L', mirror=True)
    q = B(); q.lathe([(.030, -.32), (.036, -.30), (.036, -.03), (.030, 0)], 18, 'joint'); P.add(q, 'thigh_L', mirror=True)
    q = B()
    q.lathe([(0, -.056), (.028, -.056), (.037, -.052), (.041, -.042), (.047, -.036), (.048, 0), (.047, .036), (.041, .042), (.037, .052), (.028, .056), (0, .056)], 26, 'joint', ['accent', 'accent', 'joint', 'joint', 'rubber', 'rubber', 'joint', 'joint', 'accent', 'accent'])
    P.add(q, 'shin_L', ALONG_X, mirror=True)
    q = B(); q.lathe([(.026, -.325), (.034, -.316), (.034, -.296), (.028, -.288), (.030, -.05), (.026, 0)], 18, 'joint'); P.add(q, 'shin_L', mirror=True)
    q = B()
    for x in (-1, 1):
        q.tube([(x * .020, .030, .05), (x * .024, .062, 0), (x * .020, .036, -.06)], .007, 8, 'rubber', 4)
    P.add(q, 'shin_L', mirror=True)

def kneecap(P, r=.066, mat='shell', scale=(1, 1.12, .8), glow=False, e=2.6):
    q = B(); q.dome(r, 74, 24, 5, mat, e, .007, scale); q.seam(q.pick(v=(0, 2.6)))
    if glow:
        q.sink(q.pick(v=(0, 1.6)), .002, .002, 'glow')
    P.add(q, 'knee_L', at(0, -.024, 0) @ rot('X', 90), mirror=True)

def legs(name, thigh, shin, td, sd, knee, n=30):
    P = part(name); leg_joints(P)
    q = B(); q.loft(thigh, n, 4, 'shell', cap=(False, False)); td(q); P.add(q, 'thigh_L', mirror=True)
    q = B(); q.loft(shin, n, 4, 'shell', cap=(False, False)); sd(q); P.add(q, 'shin_L', mirror=True)
    kneecap(P, **knee)
    return P

TH = [(-.044, 0, 0, .044, .048, 2.6), (-.040, .002, 0, .056, .062, 2.6), (-.085, .006, -.002, .069, .078, 2.8), (-.170, .006, -.004, .071, .080, 2.9), (-.245, .003, -.002, .061, .068, 2.8), (-.280, 0, 0, .053, .058, 2.7), (-.284, 0, 0, .044, .049, 2.6), (-.262, 0, 0, .038, .042, 2.5)]
SH = [(-.050, 0, 0, .040, .042, 2.6), (-.046, 0, 0, .050, .053, 2.6), (-.085, .002, .004, .062, .070, 2.8), (-.145, .003, .010, .067, .078, 2.9), (-.215, .002, .008, .060, .068, 2.9), (-.272, 0, .002, .052, .056, 2.7), (-.278, 0, .002, .043, .047, 2.6), (-.256, 0, .002, .036, .040, 2.5)]
def th_scout(q):
    q.paint(q.pick(u=(-150, -34), v=(1.2, 5.0)), 'trim')
    q.plate(q.pick(u=(24, 156), v=(1.4, 4.4)), .004, .004)
    q.sink(q.pick(u=(80, 104), v=(2.0, 3.6)), .002, .002, 'trim')
    q.paint(q.pick(v=(4.9, 7)), 'trim')
    q.decal(q.pick(u=(-22, 14), v=(2.0, 3.2)), (2, 1))
def sh_scout(q):
    q.plate(q.pick(u=(-30, 30), v=(1.3, 4.5)), .005, .004)
    q.sink(q.pick(u=(54, 104), v=(1.5, 3.0)), .003, .003, 'glow')
    q.paint(q.pick(u=(128, 232), v=(1.2, 5)), 'trim')
    q.plate(q.pick(u=(150, 210), v=(1.6, 3.8)), .004, .004, 'accent')
    q.paint(q.pick(v=(4.9, 7)), 'trim')
TH, SH = widen(TH, 1.14), widen(SH, 1.17)
legs('legs_scout', TH, SH, th_scout, sh_scout, {})

def th_slim(q):
    q.sink(q.pick(u=(78, 102), v=(1.2, 4.6)), .002, .002, 'glow')
    q.seam(q.pick(u=(-40, 40), v=(1.2, 4.6)))
    q.paint(q.pick(u=(140, 220)), 'trim')
def sh_slim(q):
    q.plate(q.pick(v=(1.2, 2.2)), .003, .003, 'accent')
    q.sink(q.pick(u=(-12, 12), v=(2.6, 4.8)), .002, .002, 'glow')
    q.paint(q.pick(u=(120, 240), v=(2.4, 7)), 'trim')
legs('legs_strider', grow(TH, .84), grow(SH, .82), th_slim, sh_slim, dict(r=.050, mat='accent', glow=True, e=2))

def th_titan(q):
    q.plate(q.pick(u=(10, 170), v=(1.1, 4.8)), .010, .007)
    q.plate(q.pick(u=(48, 132), v=(1.8, 4.0)), .005, .005, 'accent')
    q.paint(q.pick(u=(-160, -20)), 'trim')
def sh_titan(q):
    q.plate(q.pick(u=(-58, 58), v=(1.0, 4.9)), .012, .008)
    q.sink(q.pick(u=(-16, 16), v=(2.0, 4.2)), .004, .004, 'glow')
    q.plate(q.pick(u=(112, 248), v=(1.0, 4.4)), .009, .007, 'accent')
    q.decal(q.pick(u=(70, 104), v=(1.8, 3.2)), (3, 1))
legs('legs_titan', grow(TH, 1.08), grow(SH, 1.14), th_titan, sh_titan, dict(r=.076, e=3.2, scale=(1, 1.1, .9)))


# ---------------------------------------------------------------- Feet
def feet(name, style):
    P = part(name)
    q = B(); q.ball(.036, 'joint', 18); P.add(q, 'foot_L', mirror=True)
    # built lying down: z runs to the toes, y is up. The ground is 0.108 below the ankle.
    w = {'scout': 1.12, 'round': 1.28, 'hover': 1.05}[style]
    e = {'scout': 3.0, 'round': 2.2, 'hover': 2.6}[style]
    G = -.108
    def shoe(secs, mat='shell', n=30, sub=4):
        q = B(); q.loft([(z, 0, G + lo + h / 2, a * w, h / 2, e) for z, a, h, lo in secs], n, sub, mat); return q
    toe = Vector(J['toe_L'][0]) - Vector(J['foot_L'][0])
    if style != 'hover':
        q = shoe([(-.082, .012, .020, .030), (-.076, .036, .050, .018), (-.045, .049, .084, .014), (.010, .052, .100, .014), (.058, .054, .074, .014), (.092, .053, .054, .014), (.097, .045, .044, .018)])
        q.plate(q.pick(u=(120, 240), v=(3.2, 5.0)), .004, .004, 'trim')  # u 180 is the top of the shoe
        q.plate(q.pick(u=(60, 112), v=(1.4, 3.2)), .004, .003, 'trim'); q.plate(q.pick(u=(-112, -60), v=(1.4, 3.2)), .004, .003, 'trim')
        q.sink(q.pick(u=(72, 98), v=(1.8, 2.8)), .002, .002, 'glow'); q.sink(q.pick(u=(-98, -72), v=(1.8, 2.8)), .002, .002, 'glow')
        P.add(q, 'foot_L', ALONG_FRONT, mirror=True)
        q = B(); q.loft([(-.084, 0, G + .012, .030 * w, .010, 4), (-.070, 0, G + .011, .048 * w, .011, 4), (.02, 0, G + .011, .056 * w, .011, 4), (.094, 0, G + .011, .057 * w, .011, 4)], 28, 3, 'rubber'); P.add(q, 'foot_L', ALONG_FRONT, mirror=True)
        q = shoe([(.098, .044, .040, .018), (.102, .053, .052, .014), (.130, .052, .046, .014), (.158, .043, .036, .014), (.176, .024, .020, .016), (.180, .008, .008, .020)], 'shell' if style == 'scout' else 'accent')
        if style == 'scout':
            q.seam(q.pick(u=(110, 250), v=(1.3, 3)))
        q.move(at(0, 0, 0)); P.add(q, 'toe_L', at(*(-toe)) @ ALONG_FRONT, mirror=True)
        q = B(); q.loft([(.098, 0, G + .011, .057 * w, .011, 4), (.140, 0, G + .012, .052 * w, .011, 4), (.172, 0, G + .015, .032 * w, .010, 3.4), (.182, 0, G + .020, .010 * w, .005, 3)], 28, 3, 'rubber'); P.add(q, 'toe_L', at(*(-toe)) @ ALONG_FRONT, mirror=True)
        q = B(); q.loft([(-.040, 0, .004, .040, .046, 2.5), (-.018, 0, .003, .050 * w, .056, 2.5), (.012, 0, .002, .049 * w, .053, 2.5), (.018, 0, .002, .042 * w, .046, 2.5), (0, 0, .002, .036, .040, 2.5)], 28, 3, 'trim' if style == 'scout' else 'shell', cap=(False, False)); P.add(q, 'foot_L', mirror=True)
    else:
        q = B(); q.lathe([(.028, .020), (.046, .008), (.052, -.020), (.064, -.052), (.070, -.074), (.066, -.082), (.050, -.082), (.044, -.074), (.0, -.070)][::-1], 32, 'shell'); q.plate(q.pick(v=(4, 5)), .003, .003, 'accent')
        for ring in q.rings:
            for v in ring:
                v.co.y = v.co.y * 1.22 - .012
        P.add(q, 'foot_L', mirror=True)
        q = B(); q.lathe([(.040, -.086), (.058, -.086), (.062, -.080), (.056, -.074), (.040, -.074)], 32, 'glow')
        for ring in q.rings:
            for v in ring:
                v.co.y = v.co.y * 1.22 - .012
        P.add(q, 'foot_L', mirror=True)
        q = B(); q.loft([(.066, .0, G + .040, .030, .012, 3), (.10, 0, G + .034, .034, .012, 3), (.15, 0, G + .028, .022, .008, 2.6), (.162, 0, G + .027, .006, .003, 2)], 20, 3, 'trim'); P.add(q, 'toe_L', at(*(-toe)) @ ALONG_FRONT, mirror=True)

feet('feet_scout', 'scout'); feet('feet_round', 'round'); feet('feet_hover', 'hover')


# ---------------------------------------------------------------- Antennas, on the ears
EAR = .118  # the middle of the ear is this far under the bone's top end
P = part('antenna_scout')
q = B(); q.loft([(-.012, 0, 0, .011, .020, 2.6), (.012, .001, .001, .012, .023, 2.6), (.060, .004, .006, .0095, .0175, 2.6), (.120, .009, .016, .0065, .0115, 2.5), (.168, .013, .026, .003, .005, 2.2)], 18, 4, 'accent')
q.sink(q.pick(u=(48, 132), v=(1.7, 3.6)), .0012, .001, 'glow'); q.sink(q.pick(u=(-52, 40), v=(1.9, 3.6)), .0008, .001, 'glow')
P.add(q, 'ear_L', mirror=True)
P = part('antenna_ball')
q = B(); q.tube([(0, 0, -.015), (.004, 0, .05), (.012, .004, .12)], [.006, .0045, .0035], 10, 'joint', 4); P.add(q, 'ear_L', mirror=True)
q = B(); q.lathe([(.010, -.02), (.017, -.012), (.017, .004), (.009, .010)], 18, 'trim'); P.add(q, 'ear_L', mirror=True)
q = B(); q.ball(.019, 'glow', 18); P.add(q, 'ear_L', at(.013, .005, .136), mirror=True)
P = part('antenna_bunny')
q = B(); q.loft([(-.016, 0, 0, .014, .014, 2), (.03, .002, 0, .024, .013, 2.2), (.10, .008, .004, .034, .014, 2.3), (.18, .016, .012, .030, .012, 2.2), (.236, .022, .022, .010, .006, 2)], 22, 5, 'shell')
q.sink(q.pick(u=(-50, 50), v=(1.0, 3.3)), .004, .004, 'glow'); P.add(q, 'ear_L', mirror=True)
P = part('antenna_dish')
q = B(); q.tube([(0, 0, -.015), (.006, 0, .04), (.02, 0, .07)], .006, 10, 'joint', 3); P.add(q, 'ear_L', mirror=True)
q = B(); q.lathe([(.006, 0), (.022, .004), (.038, .014), (.046, .026), (.044, .029), (.036, .018), (.021, .009), (0, .006)], 26, 'shell', ['shell', 'shell', 'shell', 'accent', 'trim', 'trim', 'trim']); P.add(q, 'ear_L', at(.022, 0, .074) @ rot('Y', 62), mirror=True)
q = B(); q.lathe([(.003, .006), (.003, .034), (.007, .038), (.006, .046), (0, .049)], 12, 'glow', ['joint', 'glow', 'glow', 'glow']); P.add(q, 'ear_L', at(.022, 0, .074) @ rot('Y', 62), mirror=True)


# ---------------------------------------------------------------- Backs
P = part('back_pack')
q = B(); q.loft([(-.100, 0, .035, .070, .034, 3), (-.090, 0, .036, .088, .044, 3.2), (-.03, 0, .040, .104, .054, 3.4), (.045, 0, .040, .106, .054, 3.4), (.092, 0, .034, .086, .042, 3.2), (.100, 0, .032, .070, .032, 3)], 36, 4, 'shell')
q.plate(q.pick(u=(132, 170), v=(1.3, 3.7)), .005, .004, 'trim'); q.plate(q.pick(u=(190, 228), v=(1.3, 3.7)), .005, .004, 'trim')
q.sink(q.pick(u=(140, 164), v=(1.8, 3.3)), .003, .003, 'glow'); q.sink(q.pick(u=(196, 220), v=(1.8, 3.3)), .003, .003, 'glow')
q.plate(q.pick(u=(74, 112), v=(1.3, 3.6)), .004, .004, 'accent'); q.plate(q.pick(u=(-112, -74), v=(1.3, 3.6)), .004, .004, 'accent')
q.decal(q.pick(u=(172, 188), v=(1.6, 3.4)), (0, 2), turn=1); P.add(q, 'pack')
P = part('back_jets')
q = B(); q.loft([(-.07, 0, .022, .050, .022, 3), (-.06, 0, .024, .064, .030, 3), (.06, 0, .024, .064, .030, 3), (.07, 0, .022, .050, .022, 3)], 28, 3, 'trim'); q.sink(q.pick(u=(160, 200), v=(1.1, 1.9)), .003, .003, 'glow'); P.add(q, 'pack')
q = B(); q.lathe([(.020, -.128), (.036, -.132), (.040, -.118), (.032, -.092), (.036, -.080), (.046, -.060), (.048, .040), (.040, .078), (.020, .102), (0, .108)], 28, 'shell', ['trim', 'joint', 'joint', 'joint', 'trim', 'shell', 'shell', 'accent', 'accent']); q.plate(q.pick(v=(5.2, 6)), .002, .002)
P.add(q, 'pack', at(.092, .046, .0) @ rot('Y', -7), mirror=False)
q2 = B(); q2.lathe([(.0, -.124), (.026, -.124), (.024, -.112), (0, -.11)], 24, 'glow')
for s in (1, -1):
    if s == -1:
        q = B(); q.lathe([(.020, -.128), (.036, -.132), (.040, -.118), (.032, -.092), (.036, -.080), (.046, -.060), (.048, .040), (.040, .078), (.020, .102), (0, .108)], 28, 'shell', ['trim', 'joint', 'joint', 'joint', 'trim', 'shell', 'shell', 'accent', 'accent'])
        P.add(q, 'pack', at(-.092, .046, .0) @ rot('Y', 7))
    P.add(q2, 'pack', at(s * .092, .046, 0) @ rot('Y', -7 * s))
P = part('back_wings')
q = B(); q.loft([(-.06, 0, .020, .040, .020, 3), (-.05, 0, .022, .050, .028, 3), (.05, 0, .022, .050, .028, 3), (.06, 0, .020, .040, .020, 3)], 24, 3, 'trim'); q.sink(q.pick(u=(150, 210), v=(1.1, 1.9)), .003, .003, 'glow'); P.add(q, 'pack')
for s in (1, -1):
    for i, (L, up) in enumerate(((.36, 40), (.31, 14), (.22, -12))):
        q = B(); q.loft([(0, 0, 0, .012, .020, 2.4), (L * .25, 0, 0, .010, .042, 2.4), (L * .7, 0, 0, .007, .034, 2.4), (L, 0, .004, .002, .004, 2)], 16, 4, 'shell' if i != 1 else 'accent')
        q.paint(q.pick(u=(150, 210), v=(.6, 2.7)), 'glow')
        P.add(q, 'pack', at(s * .040, .046 + i * .006, .035 - i * .032) @ rot('Y', s * (90 - up)) @ rot('Z', 90))
P = part('back_leaf')  # a big leaf as a cape
rows = []
for i in range(13):
    t = i / 12
    w = .150 * math.sin(math.pi * min(1, t * .86 + .10)) ** .8 * (1 - .25 * t)
    rows.append([(x * w, .040 + .095 * t ** 1.3 + .040 * abs(x) ** 1.6 * w / .15 - .006 * (abs(abs(x) * 5 % 1 - .5)), .105 - .44 * t - .03 * abs(x)) for x in np.linspace(-1, 1, 13)])
q = B(); q.grid([np.array(r) for r in rows], list(range(13)), 'accent', close=False, us=list(np.linspace(-90, 90, 13)))
q.bm.normal_update()
for f in list(q.bm.faces):
    pass
bmesh.ops.solidify(q.bm, geom=list(q.bm.faces), thickness=.005)
P.add(q, 'pack')
q = B(); q.tube([(0, .040, .120), (0, .060, .02), (0, .100, -.14), (0, .132, -.31)], [.008, .007, .005, .002], 8, 'glow', 5); P.add(q, 'pack', at(0, .001, 0))
q = B(); q.lathe([(.018, -.004), (.024, .004), (.018, .012), (0, .014)], 18, 'trim'); P.add(q, 'pack', at(0, .030, .100) @ rot('X', -90))


# ---------------------------------------------------------------- Hats
P = part('hat_sprout')
q = B(); q.lathe([(.024, -.014), (.030, -.004), (.024, .006), (.008, .010)], 20, 'trim'); P.add(q, 'hat')
q = B(); q.tube([(0, 0, 0), (.003, 0, .04), (0, 0, .085)], [.0055, .0045, .004], 8, 'accent', 4); P.add(q, 'hat')
for s, k in ((1, 1), (-1, .8)):
    q = B(); q.loft([(0, 0, 0, .003, .003, 2), (.02, 0, .003, .020, .0035, 2), (.05, 0, .012, .029, .0035, 2), (.085, 0, .014, .017, .003, 2), (.108, 0, .008, .002, .001, 2)], 14, 4, 'accent')
    P.add(q, 'hat', at(0, 0, .082) @ rot('Y', s * 58) @ Matrix.Scale(k, 4))
P = part('hat_flowers')
q = B()
ring = [(.150 * math.cos(a), .150 * math.sin(a), .010 * math.sin(3 * a)) for a in np.linspace(0, 2 * math.pi, 25)]
q.tube(ring, .010, 8, 'accent', 2); P.add(q, 'hat', at(0, 0, -.052))
for i in range(10):
    a = 2 * math.pi * i / 10 + .2
    m = at(.155 * math.cos(a), .155 * math.sin(a), -.046 + .010 * math.sin(3 * a)) @ rot('Z', math.degrees(a)) @ rot('Y', 56) @ Matrix.Scale(1.15 if i % 2 else .86, 4)
    for k in range(6):
        q = B(); q.loft([(.004, 0, 0, .004, .002, 2), (.016, 0, .002, .0095, .0025, 2), (.030, 0, .004, .0085, .002, 2), (.036, 0, .005, .002, .001, 2)], 8, 2, 'shell'); P.add(q, 'hat', m @ rot('Z', 60 * k) @ rot('X', 78))
    q = B(); q.ball(.0085, 'glow', 10, (1, 1, .7)); P.add(q, 'hat', m @ at(0, 0, .003))
P = part('hat_propeller')
q = B(); q.dome(.150, 66, 32, 6, 'accent', 2.0, .008, (1, 1.02, .74)); q.paint([f for f in q.pick() if int((f[q.u] + 180) / 60) % 2], 'shell'); P.add(q, 'hat', at(0, 0, -.098))
q = B(); q.lathe([(.007, -.01), (.007, .030), (.016, .034), (.016, .044), (0, .048)], 14, 'trim'); P.add(q, 'hat', at(0, 0, .012))
for s in (0, 180):
    q = B(); q.loft([(0, 0, 0, .008, .004, 2), (.03, 0, 0, .018, .003, 2), (.09, 0, 0, .020, .0025, 2), (.115, 0, 0, .008, .002, 2)], 12, 3, 'glow'); P.add(q, 'hat', at(0, 0, .052) @ rot('Z', s) @ rot('Y', 90) @ rot('Z', 20))
P = part('hat_halo')
q = B(); q.tube([(.105 * math.cos(a), .105 * math.sin(a), 0) for a in np.linspace(0, 2 * math.pi, 33)], .0085, 12, 'glow', 2); P.add(q, 'hat', at(0, .01, .085) @ rot('X', -8))
P = part('hat_phones')
q = B(); q.tube([(.222 * math.cos(a), 0, .200 * math.sin(a)) for a in np.linspace(.12, math.pi - .12, 15)], .0125, 12, 'trim', 3, squash=1.5); P.add(q, 'hat', at(0, 0, -.176))
for s in (1, -1):
    q = B(); q.lathe([(.040, -.020), (.062, -.016), (.068, .0), (.064, .016), (.052, .024), (.046, .020), (.030, .022), (0, .024)], 28, 'accent', ['rubber', 'rubber', 'accent', 'accent', 'glow', 'shell', 'shell']); P.add(q, 'hat', at(s * .218, .002, -.186) @ (ALONG_X if s == 1 else rot('Z', 180) @ ALONG_X))


# ---------------------------------------------------------------- Finish
rig = armature('robot_rig', J)
obs = [p.finish(rig) for p in parts]
print('PARTS', {o.name: tris(o) for o in obs}, 'total', sum(map(tris, obs)))
DEFAULT = ['head_scout', 'torso_scout', 'arms_scout', 'hands_scout', 'legs_scout', 'feet_scout', 'antenna_scout', 'back_pack']
for o in obs:  # nothing may stick out further than a robot is large
    big = max(max(abs(c) for c in v.co) for v in o.data.vertices)
    if big > 2.05: print('TOO BIG', o.name, round(big, 2))
print('SCOUT', sum(tris(o) for o in obs if o.name in DEFAULT))
if '--quick' not in ARGS:
    bake_ao(obs)
if '--shots' in ARGS:
    out = ARGS[ARGS.index('--shots') + 1]
    sets = {'scout': DEFAULT,
            'bubble': ['head_bubble', 'torso_barrel', 'arms_tubes', 'hands_mitts', 'legs_strider', 'feet_round', 'antenna_ball', 'back_jets', 'hat_sprout'],
            'knight': ['head_knight', 'torso_vanguard', 'arms_guard', 'hands_scout', 'legs_titan', 'feet_scout', 'back_wings', 'antenna_dish'],
            'cub': ['head_cub', 'torso_core', 'arms_fins', 'hands_fine', 'legs_scout', 'feet_hover', 'antenna_scout', 'back_leaf', 'hat_flowers']}
    want = ARGS[ARGS.index('--only') + 1].split(',') if '--only' in ARGS else sets
    body = [((0, 0, .86), (.45, -1, .10), 5.6), ((0, 0, .86), (1, -.05, .05), 5.6), ((0, 0, .86), (-.6, 1, .15), 5.6)]
    for k in want:
        hide = [o for o in obs if o.name not in sets[k]]
        shots(os.path.join(out, f'robot_{k}.jpg'), body + ([((0, 0, 1.40), (.35, -1, .06), 1.6), ((.25, 0, .62), (.9, -1, .15), 1.3)] if k == 'scout' else []), size=(520, 860), hide=hide)
if '--noexport' not in ARGS:
    save(os.path.join(GAME, 'blender', 'characters', 'character_robot.blend'))
    export(os.path.join(GAME, 'blender', 'exports', 'character_robot_raw.glb'), [rig, *(o for o in obs if o.name in DEFAULT)])
    export(os.path.join(GAME, 'blender', 'exports', 'character_robot_parts_raw.glb'), [rig, *(o for o in obs if o.name not in DEFAULT)])
print('DONE')

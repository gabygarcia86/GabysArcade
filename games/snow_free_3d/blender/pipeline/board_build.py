"""The snowboard and its bindings. One shape for every design: the game paints the 30 graphics on it.
The board lies along X (nose at +X), its base at z = 0. Feet stand at x = +-0.26.
Usage: board_build.py -- <folder for check pictures>"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
OUT = args()[0]; clear()
top = mat('board', (.12, .25, .6), .25); edge = mat('board_edge', (.35, .36, .38), .3, .9); wall = mat('board_wall', (.02, .02, .022), .5); blk = mat('binding', (.022, .022, .026), .5); acc = mat('binding_accent', (.5, .03, .03), .4); met = mat('binding_metal', (.6, .6, .62), .28, 1)
L, TIP = 1.56, .215
def half(x): # half width: sidecut in the middle, round tips
    a = abs(x); c = L / 2 - TIP
    if a <= c: return .1245 + .024 * (a / c) ** 2
    t = (a - c) / TIP; return .1485 * max(0, 1 - t ** 2.35) ** .5
def rise(x): a = max(0, abs(x) - (L / 2 - TIP * 1.12)); return .95 * a * a * 1.25 + .0
xs = np.concatenate([-(L / 2) * np.cos(np.linspace(0, math.pi / 2, 9))[:-1] ** .5 * 0 - L / 2 + TIP * (1 - np.cos(np.linspace(0, math.pi / 2, 11)))[:-1], np.linspace(-L / 2 + TIP, L / 2 - TIP, 17), (L / 2 - TIP * (1 - np.cos(np.linspace(0, math.pi / 2, 11))))[:-1][::-1]][0:] if False else [-L / 2 + TIP * (1 - np.cos(np.linspace(0, math.pi / 2, 12)))[:-1], np.linspace(-L / 2 + TIP, L / 2 - TIP, 17), (L / 2 - TIP * (1 - np.cos(np.linspace(0, math.pi / 2, 12))))[:-1][::-1]])
C = np.linspace(-1, 1, 7); th = .0095; v, uv, f, mi = [], [], [], []
def grid(zf, uvf, flip, m, inset=0):
    b = len(v)
    for x in xs:
        w = max(half(x) - inset, .0004)
        for c in C: v.append((x * (1 - inset * .8), c * w, zf(x, c))); uv.append(uvf(x, c * w))
    k = len(C)
    for i in range(len(xs) - 1):
        for j in range(k - 1): q = (b + i * k + j, b + (i + 1) * k + j, b + (i + 1) * k + j + 1, b + i * k + j + 1); f.append(q[::-1] if flip else q); mi.append(m)
grid(lambda x, c: rise(x) + th, lambda x, y: ((x + L / 2) / L, .75 + y / .30 * .46), False, 0, .0022)
grid(lambda x, c: rise(x), lambda x, y: ((x + L / 2) / L, .25 + y / .30 * .46), True, 0, .0014)
def loop(z, inset): 
    b = len(v); P = [(x, 1) for x in xs] + [(x, -1) for x in xs[::-1]]
    for x, s in P: v.append((x * (1 - inset * .8), s * max(half(x) - inset, .0004), rise(x) + z)); uv.append((0, 0))
    return b, len(P)
rings = [loop(0, .0014), loop(.0002, 0), loop(.0024, 0), loop(.0024, .0006), loop(.0082, .0006), loop(th, .0022)]
for i, ((a, n), (b, _)) in enumerate(zip(rings, rings[1:])):
    for k in range(n): f.append((a + k, b + k, b + (k + 1) % n, a + (k + 1) % n)); mi.append(1 if i < 3 else 2)
bd = new('snowboard', v, f, None, uv); 
for m in (top, edge, wall): bd.data.materials.append(m)
bd.data.polygons.foreach_set('material_index', mi); bm = bmesh.new(); bm.from_mesh(bd.data); bmesh.ops.dissolve_degenerate(bm, dist=1e-5, edges=bm.edges); bm.to_mesh(bd.data); bm.free(); shade(bd, 40)

def binding(X, yaw):
    o = []; z0 = th
    o.append(box('disc', (0, -.02, z0 + .006), (.115, .24, .012), blk, .005))
    o.append(tube('disk', [(0, -.03, z0 + .010), (0, -.03, z0 + .017)], .05, 24, met))
    for s in (1, -1): o.append(box('rail', (s * .056, -.03, z0 + .022), (.009, .20, .034), blk, .003))
    n = 15; hv = [] # highback: a curved shield behind the calf
    for j in range(7):
        t = j / 6; zz = z0 + .045 + t * .215; r = .058 + .008 * t - .012 * max(0, t - .7); lean = .052 - .035 * t; w = 1.25 - .55 * t ** 3
        for i in range(n): a = (i / (n - 1) * 2 - 1) * w; hv.append((math.sin(a) * r, lean + math.cos(a) * r - .012, zz - .02 * t * abs(i / (n - 1) * 2 - 1) ** 2))
    hb = new('highback', hv, [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(6) for i in range(n - 1)], blk); mod(hb, 'SOLIDIFY', thickness=.007, offset=1); mod(hb, 'BEVEL', width=.002, segments=1); apply(hb); shade(hb, 40); o.append(hb)
    a = np.linspace(-1.35, 1.35, 15); o.append(tube('heelcup', [(math.sin(t) * .062, .045 + math.cos(t) * .045 - .01, z0 + .042) for t in a], .007, 8, met))
    def strap(y, zt, rx, m, w): # straps go over the boot from side to side
        t = np.linspace(-1.75, 1.75, 17); return tube('strap', [(math.sin(q) * rx, y + (1 - abs(q) / 1.75) * -.012, z0 + .030 + max(0, math.cos(q * .9)) * zt) for q in t], w, 8, m, squash=(1, .28), up=(0, 1, 0))
    o.append(strap(-.052, .128, .068, blk, .024)); o.append(strap(-.056, .1315, .069, acc, .013)); o.append(strap(-.165, .072, .066, blk, .019)); o.append(strap(-.167, .0745, .067, acc, .009))
    for y, z in ((-.05, .098), (-.165, .062)): o.append(box('buckle', (.070, y, z0 + z), (.012, .034, .026), met, .003))
    o.append(box('pad', (0, -.03, z0 + .0145), (.095, .22, .009), blk, .003))
    for x in o:
        if x.name.startswith('highback'): continue
    b = join('b', o); P = co(b); c, s = math.cos(yaw), math.sin(yaw); co(b, np.stack([P[:, 0] * c - P[:, 1] * s + X, P[:, 0] * s + P[:, 1] * c, P[:, 2]], 1)); return b
bi = join('bindings', [binding(.26, math.radians(14)), binding(-.26, math.radians(-8))])
shot(os.path.join(OUT, 'board.jpg'), (0, 0, .05), ((.3, -1, .7), (1, .6, .5), (0, -.2, -1)), 3.4, (560, 420), samples=12)
export(os.path.join(EXP, 'snowboard_raw.glb'), [bd, bi], export_vertex_color='NONE'); save(os.path.join(BL, 'items', 'snowboard.blend'))

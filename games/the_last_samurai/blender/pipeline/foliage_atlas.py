"""Models sprigs of leaves, needles, blossom and grass and renders them to one 4 x 4 cut-out atlas.

Colors are close to white so the game can tint them (cherry pink, maple red, cedar green...).
Writes blender/exports/foliage_atlas.png; to_webp.py turns it into assets/textures/foliage.webp.

  blender --background --factory-startup --python blender/pipeline/foliage_atlas.py
"""
import sys, os, math, random
import numpy as np
import bpy
GAME = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
CELLS = ['needle', 'fir', 'leaf', 'maple', 'bush', 'bamboo', 'fern', 'grass', 'susuki', 'flower', 'tuft', 'twig', 'stalk']
bpy.ops.wm.read_factory_settings(use_empty=True)
V, F, C = [], [], []
Z = [0.]


def poly(pts, col):
    """Flat shape in cell space (0..1, y up). Later shapes lie on top."""
    Z[0] += .0002
    o = len(V)
    for i, p in enumerate(pts):
        V.append((OX + .03 + p[0] * .94, OY + .015 + p[1] * .94, Z[0]))
        C.append(col[i] if hasattr(col[0], '__len__') else col)
    F.append(tuple(range(o, o + len(pts))))


def leaf(x, y, a, L, W, col, tip=.62, vein=True, curl=0.):
    """Pointed leaf from (x, y) in direction a, with a lighter half and a mid-rib."""
    d, n = np.array([math.cos(a), math.sin(a)]), np.array([-math.sin(a), math.cos(a)])
    P = lambda t, w: np.array([x, y]) + d * L * t + n * (w * W + curl * L * t * t)
    ts = np.linspace(0, 1, 9)
    wd = [math.sin(math.pi * t ** tip) ** .85 * .5 for t in ts]
    c = np.array(col)
    for s, k in ((1, 1.10), (-1, .86)):
        up = [P(t, s * w) for t, w in zip(ts, wd)]; mid = [P(t, 0) for t in ts[::-1][1:-1]]
        shade = [c * k * (.80 + .28 * t) for t in ts] + [c * k * .92 for _ in mid]
        poly(up + mid, [tuple(q) for q in shade])
    if vein: line([P(t, 0) for t in (0, .5, .95)], .004 * (W / .1) ** .5, c * .70)


def line(pts, w, col, w1=None):
    w1 = w * .3 if w1 is None else w1
    pts = [np.array(p, float) for p in pts]
    L, R = [], []
    for i, p in enumerate(pts):
        d = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]; d /= max(np.linalg.norm(d), 1e-9)
        n = np.array([-d[1], d[0]]); k = w + (w1 - w) * i / (len(pts) - 1)
        L.append(p + n * k); R.append(p - n * k)
    poly(L + R[::-1], tuple(col))


def curve(a, b, bend=0., n=9):
    a, b = np.array(a, float), np.array(b, float)
    m = np.array([-(b - a)[1], (b - a)[0]]) * bend
    return [a + (b - a) * t + m * math.sin(t * math.pi) for t in np.linspace(0, 1, n)]


def var(r, base=(.86, .86, .86), v=.16, hue=.06):
    k = 1 + r.uniform(-v, v)
    return tuple(min(1, max(0, b * k * (1 + r.uniform(-hue, hue)))) for b in base)


BARK = (.30, .24, .20)


def needle(r):
    stems = [curve((.5, 0), (.5 + dx, h), b) for dx, h, b in ((0, .62, .05), (-.25, .46, .12), (.26, .48, -.12), (-.12, .30, .1), (.14, .33, -.1))]
    for s in stems: line(s, .012, BARK, .005)
    for s in stems:
        for t in (.45, .72, 1.):
            p = s[int(t * 8)]
            for i in range(44):
                a = math.pi / 2 + r.gauss(0, .85) ; L = r.uniform(.18, .34) * (.8 + .4 * t)
                q = p + np.array([math.cos(a), math.sin(a)]) * L
                q[0] = min(max(q[0], .01), .99); q[1] = min(max(q[1], .01), .99)
                line(curve(p, q, r.uniform(-.08, .08), 4), .0042, var(r, (.80, .84, .74), .28), .0012)


def fir(r):
    def spray(a, b, w, n):
        s = curve(a, b, r.uniform(-.05, .05), 12)
        line(s, w, (.42, .36, .26), w * .3)
        d = (np.array(b) - np.array(a)); d /= np.linalg.norm(d); m = np.array([-d[1], d[0]])
        for i in range(n):
            t = i / n; p = np.array(s[0]) + (np.array(s[-1]) - np.array(s[0])) * t
            for q in (1, -1):
                L = .052 * (1 - .45 * t) * r.uniform(.8, 1.2)
                line([p, p + (d * .8 + m * q) * L], .0052, var(r, (.82, .86, .74), .24), .002)
    for i in range(13):
        t = i / 12
        for q in (1, -1):
            L = (.10 + .37 * (1 - t) ** .8) * min(1, .55 + t * 3) * r.uniform(.88, 1.08)
            y = .05 + t * .78
            spray((.5, y), (.5 + q * L, min(y + L * .62, .985)), .006, 24)
    spray((.5, 0), (.5, .985), .011, 40)


def flower5(x, y, R, r, tilt):
    c = var(r, (.97, .92, .94), .06, .02)
    for k in range(5):
        a = tilt + k * 1.2566
        pts = []
        for t, w in ((0, 0), (.35, .26), (.7, .40), (.96, .26), (.86, 0), (.96, -.26), (.7, -.40), (.35, -.26)):
            pts.append((x + R * (math.cos(a) * t - math.sin(a) * w), y + R * (math.sin(a) * t + math.cos(a) * w)))
        inner = tuple(q * k2 for q, k2 in zip(c, (.92, .66, .74)))
        poly(pts, [inner, c, c, c, c, c, c, c] if r.random() < .8 else [tuple(q * .86 for q in c)] * 8)
    for k in range(6):
        a = tilt + k * 1.047 + .3
        line([(x, y), (x + math.cos(a) * R * .38, y + math.sin(a) * R * .38)], R * .025, (.95, .72, .45))


def blossom(r):
    tw = [curve((.5, 0), (.52, .78), .08), curve((.5, .2), (.16, .62), .1), curve((.5, .28), (.86, .66), -.1), curve((.5, .5), (.3, .9), .05), curve((.5, .5), (.74, .9), -.05)]
    for s in tw: line(s, .012, BARK, .005)
    pts = []
    for s in tw:
        for t in np.linspace(.25, 1, 7):
            p = s[int(t * 8)]
            for _ in range(3): pts.append((p[0] + r.gauss(0, .065), p[1] + r.gauss(0, .06)))
    for x, y in pts:
        R = r.uniform(.058, .085)
        flower5(min(max(x, R), 1 - R), min(max(y, R), 1 - R), R, r, r.random() * 6)


def maple_leaf(x, y, a, L, col):
    c = np.array(col)
    lobes = [(0, 1.), (.62, .86), (-.62, .86), (1.25, .62), (-1.25, .62), (2.0, .34), (-2.0, .34)]
    order = sorted(lobes, key=lambda q: q[0])
    pts, cs = [], []
    for i, (da, k) in enumerate(order):
        ang = a + da
        if i: 
            m = a + (order[i - 1][0] + da) / 2
            pts.append((x + math.cos(m) * L * .27, y + math.sin(m) * L * .27)); cs.append(tuple(c * .82))
        for off, q in ((-.17, .62), (0, 1.), (.17, .62)):
            pts.append((x + math.cos(ang + off) * L * k * q, y + math.sin(ang + off) * L * k * q)); cs.append(tuple(c * (1.08 if off <= 0 else .92)))
    pts.append((x - math.cos(a) * L * .05, y - math.sin(a) * L * .05)); cs.append(tuple(c * .8))
    poly(pts, cs)
    for da, k in lobes[:5]: line([(x, y), (x + math.cos(a + da) * L * k * .85, y + math.sin(a + da) * L * k * .85)], .003, c * .72)


def maple(r):
    tw = [curve((.5, 0), (.5, .72), .06), curve((.5, .22), (.17, .56), .1), curve((.5, .3), (.84, .6), -.1), curve((.5, .5), (.3, .84), .05), curve((.5, .52), (.72, .84), -.05)]
    for s in tw: line(s, .010, BARK, .004)
    for s in tw:
        for t in np.linspace(.3, 1, 6):
            p = s[int(t * 8)]
            a = r.uniform(-.6, math.pi + .6); L = r.uniform(.10, .165)
            x, y = p[0] + r.gauss(0, .05), p[1] + r.gauss(0, .05)
            maple_leaf(min(max(x, L), 1 - L), min(max(y, L * .8), 1 - L), a, L, var(r, (.9, .84, .78), .2, .1))


def bush(r):
    tw = [curve((.5, 0), (.5, .8), .05), curve((.5, .12), (.14, .55), .12), curve((.5, .18), (.87, .56), -.12), curve((.5, .4), (.27, .86), .06), curve((.5, .42), (.76, .86), -.06)]
    for s in tw: line(s, .011, BARK, .004)
    for s in tw:
        for t in np.linspace(.22, 1, 9):
            p = s[int(t * 8)]
            for q in (1, -1):
                L = r.uniform(.12, .175); a = math.pi / 2 + q * r.uniform(.3, 1.25)
                e = p + np.array([math.cos(a), math.sin(a)]) * L
                if not (.02 < e[0] < .98 and .02 < e[1] < .98): continue
                leaf(p[0], p[1], a, L, L * .52, var(r, (.86, .88, .80), .2, .07))


def bamboo(r):
    tw = [curve((.5, 0), (.5, .72), .05), curve((.5, .15), (.2, .52), .1), curve((.5, .24), (.82, .56), -.1), curve((.5, .45), (.34, .80), .05), curve((.5, .45), (.68, .82), -.05)]
    for s in tw: line(s, .007, (.62, .62, .42), .003)
    for s in tw:
        for t in (.5, .75, 1.):
            p = s[int(t * 8)]
            for i in range(5):
                a = math.pi / 2 + (p[0] - .5) * -1.2 + (i - 2) * .52 + r.gauss(0, .12); L = r.uniform(.19, .29)
                e = p + np.array([math.cos(a), math.sin(a)]) * L
                if not (.01 < e[0] < .99 and .01 < e[1] < .99): continue
                leaf(p[0], p[1], a, L, .036, var(r, (.88, .90, .74), .2, .06), .42, curl=r.uniform(-.12, .12))


def fern(r):
    for k in range(7):
        a = math.pi / 2 + (k - 3) * .38; L = .90 - abs(k - 3) * .10
        e = (.5 + math.cos(a) * L * .62, max(.12, math.sin(a) * L * (.98 if k == 3 else .86)))
        s = curve((.5, 0), e, (k - 3) * -.09, 26)
        line(s, .006, (.5, .48, .34), .002)
        for i in range(3, 26):
            t = i / 25; p = np.array(s[i]); d = p - np.array(s[i - 1]); d /= np.linalg.norm(d)
            for q in (1, -1):
                l = .12 * math.sin(math.pi * min(1, t * .92 + .12)) + .012
                an = math.atan2(d[1], d[0]) + q * 1.15
                x, y = p + np.array([math.cos(an), math.sin(an)]) * l
                if .0 < x < 1 and .0 < y < 1: leaf(p[0], p[1], an, l, .028, var(r, (.84, .88, .74), .18, .06), .5, vein=False)


def blades(r, n, h0, h1, spread, base=(.86, .88, .74), w=.0095):
    for i in range(n):
        x = .5 + r.gauss(0, .15); x = min(max(x, .06), .94)
        h = r.uniform(h0, h1); dx = (x - .5) * spread + r.gauss(0, .10)
        e = (min(max(x + dx, .01), .99), h)
        s = curve((x, 0), e, r.uniform(-.10, .10) - dx * .3, 8)
        c = np.array(var(r, base, .2, .07))
        L, R = [], []
        for j, p in enumerate(s):
            k = w * (1 - (j / 7) ** 1.6); L.append((p[0] - k, p[1])); R.append((p[0] + k, p[1]))
        shade = [tuple(c * (.45 + .62 * j / 7)) for j in range(8)]
        poly(L + R[::-1], shade + shade[::-1])


def grass(r): blades(r, 95, .45, .97, .9)


def tuft(r): blades(r, 60, .25, .62, 1.3, w=.013)


def susuki(r):
    blades(r, 46, .3, .72, 1.2, (.84, .80, .62))
    for i in range(7):
        x = .5 + (i - 3) * .045; e = (min(max(.5 + (i - 3) * .125 + r.gauss(0, .02), .06), .94), r.uniform(.72, .90))
        s = curve((x, 0), e, (i - 3) * -.05, 14); line(s, .0045, (.72, .66, .45), .002)
        for k in range(80):
            t = r.uniform(.70, 1.0); p = np.array(s[int(t * 13)]) + np.array([r.gauss(0, .006), r.gauss(0, .02)])
            a = math.pi / 2 + (i - 3) * -.30 + r.gauss(0, .5); l = r.uniform(.04, .09)
            q = p + np.array([math.cos(a) * l, math.sin(a) * l])
            if 0 < q[0] < 1 and q[1] < .995: line([p, q], .0024, var(r, (1., .97, .90), .10, .02), .001)


def flower(r):
    blades(r, 26, .15, .45, 1.0)
    for i in range(12):
        x = .5 + r.gauss(0, .16); e = (min(max(x + r.gauss(0, .12), .09), .91), r.uniform(.42, .90))
        line(curve((min(max(x, .05), .95), 0), e, r.uniform(-.08, .08)), .005, (.40, .46, .26), .003)
        n, R = r.choice((8, 10, 12)), r.uniform(.050, .078)
        c = var(r, (1., .98, .98), .05, .02)
        for k in range(n):
            a = k / n * 6.283; leaf(e[0], e[1], a, R, R * .42, c, .75, vein=False)
        poly([(e[0] + math.cos(t) * R * .28, e[1] + math.sin(t) * R * .28) for t in np.linspace(0, 6.0, 9)], (.92, .74, .30))


def twig(r):
    def go(p, a, L, w, d):
        q = p + np.array([math.cos(a), math.sin(a)]) * L
        q = np.clip(q, .02, .98)
        line(curve(p, q, r.uniform(-.1, .1), 5), w, var(r, (.74, .70, .66), .12, .03), w * .6)
        if d:
            for _ in range(3): go(p + (q - p) * r.uniform(.45, 1), a + r.gauss(0, .65), L * r.uniform(.55, .8), w * .55, d - 1)
    go(np.array([.5, 0.]), math.pi / 2, .38, .013, 4)


def stalk(r):
    # Bamboo cane: fills the whole cell, one joint at the bottom edge.
    n, m = 24, 40
    for j in range(m):
        for i in range(n):
            x0, x1, y0, y1 = i / n, (i + 1) / n, j / m, (j + 1) / m
            k = .80 + .10 * math.sin(i * 1.7) + r.uniform(-.03, .03)
            if y0 < .05: k *= .62
            elif y0 < .09: k *= 1.22
            elif y0 < .2: k *= 1.08
            c = (.88 * k, .92 * k, .66 * k)
            f = lambda x, y: ((x - .03) / .94 * 1.0 if 0 else (x * 1.0 - .03) / .94, (y - .015) / .94)
            poly([f(x0, y0), f(x1, y0), f(x1, y1), f(x0, y1)], c)


FN = dict(stalk=stalk, needle=needle, fir=fir, leaf=blossom, maple=maple, bush=bush, bamboo=bamboo, fern=fern, grass=grass, susuki=susuki, flower=flower, tuft=tuft, twig=twig)
for i, name in enumerate(CELLS):
    OX, OY = i % 4, 3 - i // 4
    Z[0] = 0.
    FN[name](random.Random(40 + i))
me = bpy.data.meshes.new('foliage'); me.from_pydata(V, [], F)
ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
ca.data.foreach_set('color', np.array([(*np.clip(c, 0, 1), 1) for c in C], np.float32).ravel())
m = bpy.data.materials.new('leaf'); m.use_nodes = True
nt = m.node_tree; nt.nodes.clear()
out, em, at = nt.nodes.new('ShaderNodeOutputMaterial'), nt.nodes.new('ShaderNodeEmission'), nt.nodes.new('ShaderNodeVertexColor')
at.layer_name = 'Color'
nt.links.new(at.outputs[0], em.inputs[0]); nt.links.new(em.outputs[0], out.inputs[0])
me.materials.append(m)
ob = bpy.data.objects.new('foliage', me); sc = bpy.context.scene; sc.collection.objects.link(ob)
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 4; co = bpy.data.objects.new('c', cam); co.location = (2, 2, 5); sc.collection.objects.link(co); sc.camera = co
sc.render.resolution_x = sc.render.resolution_y = 2048; sc.render.film_transparent = True
sc.view_settings.view_transform = 'Raw' if 'Raw' in [i.identifier for i in sc.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Standard'
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
os.makedirs(os.path.join(GAME, 'blender', 'exports'), exist_ok=True)
sc.render.filepath = os.path.join(GAME, 'blender', 'exports', 'foliage_atlas.png')
bpy.ops.render.render(write_still=True)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(GAME, 'blender', 'environment', 'foliage_atlas.blend'), compress=True)
print('ATLAS', len(F), 'shapes')

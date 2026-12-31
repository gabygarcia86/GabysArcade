# Builds the scenery: palms, jungle trees, plants, rocks, buildings, wrecks and course markers.
# Coordinates in this file are the game's: x = right, y = up, z = forward. They are turned for Blender at the end.
# A material's name says what it is made of; js/scenery.js picks its texture, roughness and shine.
# UVs count texture tiles. Colours are tints and hold baked ambient occlusion.
import bpy, bmesh, math, os
import numpy as np
from mathutils import Vector, Matrix, noise, Quaternion
from mathutils.bvhtree import BVHTree

GAME = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
CELLS = dict(frond=(0, 0, 320, 1024), leavesA=(320, 0, 352, 352), leavesB=(672, 0, 352, 352), fern=(320, 352, 352, 352),
             banana=(672, 352, 176, 352), vine=(848, 352, 176, 352), grass=(320, 704, 352, 320), hibiscus=(672, 704, 352, 320))
V = Vector


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)


def mul(c, k): return tuple(x * k for x in c)
def mix(a, b, t): return tuple(x + (y - x) * t for x, y in zip(a, b))


class Model:
    """Collects polygons with a material, UVs and vertex colours."""
    def __init__(self, name, seed=1):
        self.name = name; self.v = []; self.c = []; self.f = []; self.r = np.random.default_rng(seed); self.n = {}

    def vert(self, p, c):
        self.v.append(V(p)); self.c.append(tuple(c)); return len(self.v) - 1

    def face(self, idx, uv, mat, smooth=True): self.f.append((tuple(idx), [tuple(u) for u in uv], mat, smooth))

    def tube(self, pts, rad, sides, mat, col, tile=1.2, caps=(False, False), smooth=True, twist=0, around=None, squash=1):
        """Round tube along points. rad: number, list or function(t, angle). col: colour or function(t, angle)."""
        pts = [V(p) for p in pts]; n = len(pts); rings = []; L = 0; up = None; vs = []
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
            if up is None:
                up = d.orthogonal().normalized()
            up = (up - d * up.dot(d)).normalized(); side = d.cross(up)
            if i: L += (p - pts[i - 1]).length
            t = i / (n - 1); vs.append(L); ring = []
            for k in range(sides):
                a = k / sides * 2 * math.pi + twist * t
                r = rad(t, a) if callable(rad) else rad[i] if isinstance(rad, (list, tuple)) else rad
                q = p + (up * math.cos(a) + side * math.sin(a) * squash) * r
                ring.append(self.vert(q, col(t, a) if callable(col) else col))
            rings.append(ring)
        r0 = rad(0, 0) if callable(rad) else rad[0] if isinstance(rad, (list, tuple)) else rad
        around = around or max(1, round(2 * math.pi * r0 / tile))
        for i in range(n - 1):
            for k in range(sides):
                k2 = (k + 1) % sides
                self.face((rings[i][k], rings[i][k2], rings[i + 1][k2], rings[i + 1][k]),
                          [(k / sides * around, vs[i] / tile), ((k + 1) / sides * around, vs[i] / tile), ((k + 1) / sides * around, vs[i + 1] / tile), (k / sides * around, vs[i + 1] / tile)], mat, smooth)
        for e, on in enumerate(caps):
            if not on: continue
            ring = rings[-1 if e else 0]; p = pts[-1 if e else 0]
            c = self.vert(p, self.c[ring[0]]); cv = [self.vert(self.v[q], self.c[q]) for q in ring]
            for k in range(sides):
                a, b = cv[k], cv[(k + 1) % sides]
                u = lambda q: ((self.v[q] - p).dot(V((1, 0, .3))) / tile + .5, (self.v[q] - p).dot(V((0, 1, .7))) / tile + .5)
                self.face((c, a, b) if e else (c, b, a), [(.5, .5), u(a), u(b)] if e else [(.5, .5), u(b), u(a)], mat, False)
        return rings

    def box(self, c, s, mat, col, tile=2.4, rot=None, grain=0, bevel=0, taper=1):
        """Box with centre c and size s. grain: the axis (0-2) along which the texture runs."""
        c = V(c); M = rot.to_matrix() if isinstance(rot, Quaternion) else (Matrix.Rotation(rot, 3, 'Y') if rot else Matrix.Identity(3))
        h = [x / 2 for x in s]; ou, ov = self.r.random(2); axes = [V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))]
        def corner(sx, sy, sz, inset):
            k = taper if sy > 0 else 1
            p = [sx * h[0] * k, sy * h[1], sz * h[2] * k]
            for i in inset: p[i] -= math.copysign(min(bevel, h[i] * .45), p[i])
            return M @ V(p) + c
        def uv(p, ax):
            q = M.transposed() @ (p - c); a, b = [i for i in range(3) if i != ax]
            if b == grain: a, b = b, a
            return (q[a] / tile + ou, q[b] / tile + ov)
        P = {}
        for ax in range(3):
            for sg in (1, -1):
                a, b = [i for i in range(3) if i != ax]; loop = []
                for sa, sb in ((1, 1), (-1, 1), (-1, -1), (1, -1)):
                    q = [0, 0, 0]; q[ax] = sg; q[a] = sa; q[b] = sb
                    p = corner(*q, (a, b) if bevel else ()); i = self.vert(p, col); loop.append(i); P[ax, tuple(q)] = i
                nr = (self.v[loop[1]] - self.v[loop[0]]).cross(self.v[loop[2]] - self.v[loop[1]])
                if nr.dot(M @ (axes[ax] * sg)) < 0: loop.reverse()
                self.face(loop, [uv(self.v[i], ax) for i in loop], mat, False)
        if bevel:
            for e in range(3):
                a, b = [i for i in range(3) if i != e]
                for sa in (1, -1):
                    for sb in (1, -1):
                        q0 = [0, 0, 0]; q0[a] = sa; q0[b] = sb; q1 = q0[:]; q0[e] = 1; q1[e] = -1
                        loop = [P[a, tuple(q0)], P[a, tuple(q1)], P[b, tuple(q1)], P[b, tuple(q0)]]
                        nr = (self.v[loop[1]] - self.v[loop[0]]).cross(self.v[loop[2]] - self.v[loop[1]])
                        if nr.dot(M @ (axes[a] * sa + axes[b] * sb)) < 0: loop.reverse()
                        bright = mul(col, 1.12); loop = [self.vert(self.v[i], bright) for i in loop]
                        self.face(loop, [uv(self.v[i], a) for i in loop], mat, False)

    def plank(self, a, b, w, t, col, up=(0, 1, 0), mat='planks', tile=2.4):
        """A board from a to b, w wide and t thick."""
        a, b = V(a), V(b); d = b - a; L = d.length; d.normalize(); u = V(up); s = u.cross(d).normalized(); u = d.cross(s)
        q = Matrix((s, u, d)).transposed().to_quaternion(); k = .84 + self.r.random() * .3
        self.box((a + b) / 2, (w, t, L), mat, mul(col, k), tile, q, 2)

    def lathe(self, prof, sides, mat, col, tile=3, y0=0, around=None, smooth=True, centre=(0, 0)):
        """Turns a profile [(radius, y[, colour])] around the y axis."""
        rings = []; L = 0; vs = []
        for i, p in enumerate(prof):
            if i: L += math.hypot(p[0] - prof[i - 1][0], p[1] - prof[i - 1][1])
            vs.append(L); cc = p[2] if len(p) > 2 else col
            rings.append([self.vert((centre[0] + math.cos(k / sides * 2 * math.pi) * p[0], y0 + p[1], centre[1] - math.sin(k / sides * 2 * math.pi) * p[0]), cc) for k in range(sides)])
        around = around or max(1, round(2 * math.pi * max(p[0] for p in prof) / tile))
        for i in range(len(prof) - 1):
            for k in range(sides):
                j = (k + 1) % sides
                self.face((rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]),
                          [(k / sides * around, vs[i] / tile), ((k + 1) / sides * around, vs[i] / tile), ((k + 1) / sides * around, vs[i + 1] / tile), (k / sides * around, vs[i + 1] / tile)], mat, smooth)

    def card(self, cell, base, right, up, col, bend=0, segs=1, mat='leaf', centre=None, k=1.0):
        """A plant picture. base = middle of its lower edge; right and up span it; bend curls it back."""
        x, y, w, h = CELLS[cell]; base, right, up = V(base), V(right), V(up); n = right.cross(up).normalized(); g = []
        for i in range(segs + 1):
            t = i / segs
            for s in (-.5, .5):
                p = base + right * s + up * t + n * (bend * up.length * t * t); g.append(self.vert(p, mul(col, .72 + .28 * t if not centre else 1) if k == 1 else mul(col, k)))
        for i in range(segs):
            uv = lambda s, t: ((x + 2 + s * (w - 4)) / 1024, 1 - (y + h - 2 - t * (h - 4)) / 1024)
            a = i * 2; t0, t1 = i / segs, (i + 1) / segs
            self.face((g[a], g[a + 1], g[a + 3], g[a + 2]), [uv(0, t0), uv(1, t0), uv(1, t1), uv(0, t1)], mat, True)
        if centre is not None:
            for q in g: self.n[q] = (self.v[q] - V(centre)).normalized()
        return g

    def build(self, ao=.6, dist=1.2, rays=20):
        if ao:
            tris = [f[0] for f in self.f if f[2] not in ('leaf', 'glow')]
            if tris:
                tree = BVHTree.FromPolygons(self.v, tris); r = np.random.default_rng(3); N = [V((0, 0, 0)) for _ in self.v]
                for idx, _, _, _ in self.f:
                    q = (self.v[idx[1]] - self.v[idx[0]]).cross(self.v[idx[-1]] - self.v[idx[0]])
                    for i in idx: N[i] += q
                dirs = r.normal(size=(rays, 3)); dirs /= np.linalg.norm(dirs, axis=1)[:, None]
                for i, p in enumerate(self.v):
                    if N[i].length < 1e-9: continue
                    n = N[i].normalized(); o = 0
                    for d in dirs:
                        d = V(d) + n * 1.02; d.normalize(); hit = tree.ray_cast(p + n * .015 + d * .01, d, dist)
                        if hit[0] is not None: o += 1 - hit[3] / dist
                    self.c[i] = mul(self.c[i], 1 - ao * min(1, o / rays * 1.7))
        me = bpy.data.meshes.new(self.name)
        me.from_pydata([(p.x, -p.z, p.y) for p in self.v], [], [f[0] for f in self.f])
        names = []; uvl = me.uv_layers.new(name='UVMap'); k = 0
        for p, (idx, uv, mat, sm) in zip(me.polygons, self.f):
            if mat not in names: names.append(mat)
            p.material_index = names.index(mat); p.use_smooth = sm
            for u in uv: uvl.data[k].uv = u; k += 1
        for n in names: me.materials.append(bpy.data.materials.get(n) or material(n))
        at = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        for i, c in enumerate(self.c): at.data[i].color = (*[min(1, x) for x in c], 1)
        me.validate(); me.update()
        if self.n:
            nn = [V(v.normal) for v in me.vertices]
            for i, d in self.n.items(): nn[i] = V((d.x, -d.z, d.y))
            me.normals_split_custom_set_from_vertices(nn)
        ob = bpy.data.objects.new(self.name, me); bpy.context.scene.collection.objects.link(ob)
        return ob


def material(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); a = m.node_tree.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'
    if name == 'leaf':
        t = m.node_tree.nodes.new('ShaderNodeTexImage'); p = os.path.join(GAME, 'art_source', 'foliage', 'texture_foliage.png')
        t.image = bpy.data.images.load(p, check_existing=True); m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color']); m.node_tree.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
        try: m.surface_render_method = 'DITHERED'
        except Exception: pass
    else: m.node_tree.links.new(a.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .8
    return m


# ---------------------------------------------------------------- Palms
def palm(name, seed, lean, height=6.5, fronds=14, sides=8, segs=6, rings=9):
    m = Model(name, seed); r = m.r; bark = srgb('#9a8264')
    P = lambda t: V((lean * t ** 2.1, height * t, .35 * lean * math.sin(t * 2.4) * .35))
    pts = [P(i / rings) for i in range(rings + 1)]
    def rad(t, a):
        flare = .16 * math.exp(-t * 14)                      # swollen foot
        return (.21 - .07 * t + flare) * (1 + .05 * math.sin(a * 3 + seed))
    m.tube([pts[0] - V((0, .6, 0))] + pts, lambda t, a: rad(max(0, t * 1.09 - .09), a), sides, 'palmbark', lambda t, a: mul(bark, .8 + .3 * t + .06 * math.sin(a * 2)), 1.0, around=1)
    top = pts[-1]; dirn = (pts[-1] - pts[-2]).normalized()
    # The heart where the fronds grow out of, and the brown fibre around it.
    m.tube([top - dirn * .35, top - dirn * .05, top + dirn * .32, top + dirn * .5], [.15, .24, .16, .03], sides, 'palmbark', mul(srgb('#7a6038'), .8), 1.0, around=1)
    for k in range(fronds):
        u = k / fronds; a = k * 2.39996 + r.random() * .3; tier = u                       # 0 = top and young, 1 = old and hanging
        dry = tier > .9
        L = (3.3 + r.random() * .7) * (.82 + .3 * math.sin(math.pi * min(1, tier + .25))); elev = 1.05 - tier * 1.35; W = 1.25 * (.9 + r.random() * .2)
        o = V((math.cos(a), 0, math.sin(a))); side = V((-o.z, 0, o.x)); p = top + dirn * (.22 - tier * .25) + o * .1; cx, cy, cw, ch = CELLS['frond']; g = []
        tilt = (r.random() - .5) * .5; col = mix((1.0, 1.0, .92), (.62, .72, .55), tier) if not dry else (1.5, .95, .5)
        for i in range(segs + 1):
            t = i / segs; e = elev - (1.25 + tier * .35) * t ** 1.25; d = o * math.cos(e) + V((0, 1, 0)) * math.sin(e)
            if i: p = p + d * (L / segs)
            up = side.cross(d).normalized(); up = up if up.y > 0 else -up; w = W * .5; fold = .30 + .25 * t
            sd = side * math.cos(tilt * t) + up * math.sin(tilt * t)
            for s in (-1, 0, 1): g.append((m.vert(p + sd * (s * w) - up * (abs(s) * w * fold), mul(col, (.62 + .38 * min(1, t * 2.2)) * (1 if s else .92))), s, t))
            if i == 0: base = p
        for i in range(segs):
            for s in range(2):
                q = [g[i * 3 + s], g[i * 3 + s + 1], g[i * 3 + s + 4], g[i * 3 + s + 3]]
                m.face([x[0] for x in q], [((cx + cw / 2 + x[1] * (cw / 2 - 6)) / 1024, 1 - (cy + ch - 6 - x[2] * (ch - 130)) / 1024) for x in q], 'leaf')
        for v, s, t in g: m.n[v] = (V((0, .75, 0)) + (m.v[v] - (top - V((0, .7, 0)))).normalized() + side * s * .25).normalized()
    if sides > 5:
        for k in range(5):
            a = k * 1.3 + r.random(); c = top + V((math.cos(a) * .24, -.18 - r.random() * .12, math.sin(a) * .24)); ball(m, c, .13, 'paint', mix(srgb('#5d7a2a'), srgb('#8a5a2a'), r.random()), 1, (1, 1.2, 1))
    return m.build(.5, .8)


def ball(m, c, r, mat, col, sub=1, scale=(1, 1, 1), tile=1.0):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); ids = [m.vert(V((v.co.x * scale[0], v.co.y * scale[1], v.co.z * scale[2])) * r + V(c), col) for v in bm.verts]
    for f in bm.faces: m.face([ids[v.index] for v in f.verts], [((v.co.x + 1) * r / tile, (v.co.y + v.co.z + 2) * r / tile) for v in f.verts], mat)
    bm.free()


# ---------------------------------------------------------------- Jungle trees: branches split from seeds
def tree(name, seed, height, levels, clusters, sides=7, crown=(3.6, 2.4), cell=('leavesA', 'leavesB'), quads=3, vines=3):
    m = Model(name, seed); r = m.r; bark = srgb('#6e5a48'); tips = []
    def grow(p, d, L, rad, lv, s):
        n = 5 if lv == 0 else 3; pts = [p]
        for i in range(n):
            d = (d + V(r.normal(size=3)) * (.05 if lv == 0 else .13) + V((0, .06, 0))).normalized(); pts.append(pts[-1] + d * (L / n))
        def rr(t, a):
            w = rad * (1 - .42 * t)
            if lv == 0: w += rad * 1.1 * math.exp(-t * 9) * (.45 + .55 * max(0, math.cos(a * 4 + seed)) ** 2)   # buttress roots
            return w
        m.tube(pts, rr, s, 'bark', lambda t, a: mul(bark, .75 + .35 * (t if lv == 0 else 1)), 1.3, around=max(1, 2 - lv))
        if lv >= levels: tips.append(pts[-1]); return
        kids = 4 if lv == 0 else 3; ph = r.random() * 6.28
        for k in range(kids):
            a = ph + k / kids * 6.283 + r.random() * .5; side = d.orthogonal().normalized(); side.rotate(Quaternion(d, a))
            sp = .95 if lv == 0 else .7; grow(pts[-1 if k % 2 or lv else -2], (d * (1 - sp * .45) + side * sp).normalized(), L * (.42 if lv == 0 else .68) * (.85 + r.random() * .3), rad * .52, lv + 1, max(3, s - 2))
        tips.append(pts[-1])
    grow(V((0, -.5, 0)), V((0, 1, 0)), height * .72, height * .036, 0, sides)
    top = sum((t for t in tips), V((0, 0, 0))) / len(tips); mid = top + V((0, .3, 0))
    spots = tips[:]
    while len(spots) < clusters:
        a, z = r.random() * 6.283, r.random() * 1.5 - .55; q = math.sqrt(max(0, 1 - z * z * .8)); spots.append(mid + V((math.cos(a) * q * crown[0], z * crown[1], math.sin(a) * q * crown[0])) * (.72 + r.random() * .28))
    for i, p in enumerate(spots[:clusters]):
        o = p - mid; o.y *= 1.4; o = o.normalized() if o.length > .1 else V((0, 1, 0)); S = (2.5 + r.random() * 1.0) * height / 10
        shade = .55 + .5 * max(0, min(1, (p.y - mid.y) / (crown[1] * 2) + .5)); warm = r.random(); col = (shade * (.88 + .25 * warm), shade, shade * (.85 + .1 * warm))
        for k in range(quads):
            n = (o + V(r.normal(size=3)) * .55).normalized() if k == 0 else V(r.normal(size=3)).normalized(); x = n.orthogonal().normalized(); x.rotate(Quaternion(n, r.random() * 6.28)); y = n.cross(x)
            m.card(cell[(i + k) % 2], p - y * S / 2, x * S, y * S, col, .12 if quads > 2 else 0, 2 if quads > 2 else 1, centre=mid - V((0, crown[1] * .9, 0)))
    for k in range(vines):
        p = spots[k * 2 % len(spots)] + V((0, -.5, 0)); a = r.random() * 6.28; L = 2.2 + r.random() * 1.6
        m.card('vine', p - V((0, L, 0)), V((math.cos(a), 0, math.sin(a))) * L * .5, V((0, L, 0)), (.7, .78, .6), centre=mid)
    return m.build(.45, 1.4)


def plant(name, seed, kind):
    m = Model(name, seed); r = m.r
    if kind in ('leavesB', 'hibiscus'):
        c = V((0, -.15, 0))
        for k in range(9):
            a = k * 2.4; z = (k % 3) * .28; o = V((math.cos(a) * .42, .42 + z, math.sin(a) * .42)); n = (o * .8 + V(r.normal(size=3)) * .25).normalized()
            x = n.orthogonal().normalized(); y = n.cross(x); S = 1.15 + r.random() * .3; sh = .62 + z * .6
            m.card(kind if k % 3 != 1 else 'leavesA', o - y * S / 2, x * S, y * S, (sh, sh, sh * .95), centre=c)
    elif kind == 'banana':
        for k in range(7):
            a = k * 2.4 + r.random() * .4; o = V((math.cos(a), 0, math.sin(a))); L = 1.9 + r.random() * .7
            m.card('banana', V((0, .1, 0)) + o * .08, V((-o.z, 0, o.x)) * L * .5, (o * (.45 + .1 * (k % 3)) + V((0, 1, 0))).normalized() * L, (.95, 1, .85), -.55, 4, centre=(0, -.6, 0))
    else:
        n = 4 if kind == 'fern' else 3
        for k in range(n):
            a = k / n * math.pi + r.random() * .3; S = 1.0 if kind == 'grass' else 1.3; o = V((math.cos(a), 0, math.sin(a)))
            m.card(kind, V((0, -.06, 0)), o * S, V((0, S * .85, 0)) + V((-o.z, 0, o.x)) * .15, (1, 1, 1), .12, 2, centre=(0, -1.6, 0))
    return m.build(0)


# ---------------------------------------------------------------- Rocks: cut by random planes, worn by noise
def rock(name, seed, tris, cuts=15, scale=(1, 1, 1), rough=.10, strata=0, shape=None, sub=5, mat='rock'):
    r = np.random.default_rng(seed); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    planes = [(V(d / np.linalg.norm(d)), .66 + r.random() * .26) for d in r.normal(size=(cuts, 3))]; off = V(r.random(3) * 40)
    for v in bm.verts:
        p = v.co.copy() * 1.06
        for n, d in planes:
            h = p.dot(n) - d
            if h > 0: p -= n * h * .93
        if shape: p = shape(p)
        k = noise.fractal(p * 1.7 + off, .9, 2.1, 5) * rough + abs(noise.noise(p * 3.1 + off)) * -rough * .8
        if strata: k += (abs(((p.y * strata + noise.noise(p * 1.3 + off) * .5) % 1) - .5) - .25) * rough * 1.6
        q = V((p.x, 0, p.z)) if strata else p
        p += (q.normalized() if q.length > .01 else p) * k; v.co = V((p.x * scale[0], p.y * scale[1], p.z * scale[2]))
    me = bpy.data.meshes.new('tmp'); bm.to_mesh(me); bm.free(); hi = bpy.data.objects.new('tmp', me); bpy.context.scene.collection.objects.link(hi)
    md = hi.modifiers.new('d', 'DECIMATE'); md.ratio = tris / len(me.polygons); dg = bpy.context.evaluated_depsgraph_get(); lo = bpy.data.meshes.new_from_object(hi.evaluated_get(dg))
    # Cracks and ledges are darker than the bumps: read from the dense model.
    tree = BVHTree.FromObject(hi, dg); m = Model(name, seed); bpy.data.objects.remove(hi)
    for v in lo.vertices:
        n = v.normal; o = 0
        for d in r.normal(size=(24, 3)):
            d = (V(d).normalized() + n * 1.02).normalized(); h = tree.ray_cast(v.co + n * .02, d, .6)
            if h[0] is not None: o += 1 - h[3] / .6
        m.vert(v.co, (max(.35, 1 - o / 24 * 1.6),) * 3)
    for p in lo.polygons: m.face(p.vertices, [(0, 0)] * len(p.vertices), mat, True)
    ob = m.build(0); return ob


# ---------------------------------------------------------------- Buildings and boats
WOOD = srgb('#a07a50'); GREY = srgb('#8d7b66'); DARK = srgb('#4a3626'); ROPE = srgb('#c8b080')


def rope(m, a, b, sag, r=.05, n=8, col=ROPE):
    a, b = V(a), V(b); m.tube([a.lerp(b, i / n) - V((0, sag * 4 * (i / n) * (1 - i / n), 0)) for i in range(n + 1)], r, 5, 'cloth', col, .4)


def hut():
    m = Model('hut', 3); r = m.r
    for x in range(8): m.plank((-1.85 + x * .53, .42, -2.3), (-1.85 + x * .53, .42, 2.0), .5, .1, WOOD)
    for x in (-1.6, 1.6):
        for z in (-1.6, 1.6): m.tube([(x, -1, z), (x, 2.65, z)], .11, 7, 'bark', srgb('#8a6c4a'), .8)
        m.tube([(x * 1.12, -1, -2.2), (x * 1.12, 2.35, -2.2)], .08, 6, 'bark', srgb('#8a6c4a'), .8)
    m.box((0, 1.5, .0), (2.9, 2.1, 2.9), 'paint', (.012, .010, .008))                                      # dark inside
    # Walls of split bamboo, with a door at the front (-z) and windows at the sides.
    for s, ax in ((1, 0), (-1, 0), (1, 1), (-1, 1)):
        n = 15
        for i in range(n):
            u = -1.5 + 3.0 * (i + .5) / n; front = ax == 1 and s < 0
            spans = [(.48, 2.6)]
            if front and abs(u + .1) < .5: spans = [(2.25, 2.6)]
            elif not front and abs(u) < .55: spans = [(.48, 1.25), (2.05, 2.6)]
            for y0, y1 in spans:
                p = (s * 1.52, 0, u) if ax == 0 else (u, 0, s * 1.52); k = .82 + r.random() * .32
                m.tube([(p[0], y0, p[2]), (p[0], y1, p[2])], .105, 5, 'planks', mul(srgb('#c9a468'), k), 2.4)
    for s in (1, -1):
        m.box((s * 1.6, 1.22, 0), (.16, .08, 1.3), 'planks', WOOD, grain=2); m.box((s * 1.6, 2.08, 0), (.16, .08, 1.3), 'planks', WOOD, grain=2)
        m.box((s * 1.95, 2.0, 0), (.75, .05, 1.2), 'thatch', srgb('#c8a45c'), 1.5, Quaternion((0, 0, 1), -s * .5), 0)                       # shutters
    m.box((-.1, 2.2, -1.62), (1.15, .1, .14), 'planks', WOOD); [m.box((-.1 + s * .56, 1.35, -1.62), (.1, 1.8, .14), 'planks', WOOD, grain=1) for s in (1, -1)]
    # Thatched roof in three shaggy tiers.
    for k, (y, half, rise, inner) in enumerate(((2.35, 2.75, 1.05, 1.62), (3.05, 2.0, .95, 1.0), (3.75, 1.3, 1.05, .10))):
        N = 9
        for q in range(4):
            ca, sa = [(1, 0), (0, 1), (-1, 0), (0, -1)][q]; T = lambda x, y_, z: (x * ca + z * sa, y_, -x * sa + z * ca); lo, hi, un = [], [], []
            for i in range(N + 1):
                u = i / N * 2 - 1; j = r.random() * .16; droop = .10 * (1 - abs(u))
                lo.append(m.vert(T(u * half, y - .12 - j + droop, half), mul(srgb('#b98f4a'), .7 + r.random() * .25))); hi.append(m.vert(T(u * inner, y + rise, inner), srgb('#d9b468')))
                un.append(m.vert(T(u * half * .93, y + .02, half * .93), mul(srgb('#6a4c26'), .5)))
            for i in range(N):
                uv = lambda a, b: (a / N * half * 2 / 1.5, b)
                m.face((lo[i], lo[i + 1], hi[i + 1], hi[i]), [uv(i, 0), uv(i + 1, 0), uv(i + 1, 1.1), uv(i, 1.1)], 'thatch'); m.face((un[i + 1], un[i], lo[i], lo[i + 1])[::-1] and (lo[i + 1], lo[i], un[i], un[i + 1]), [uv(i + 1, 0), uv(i, 0), uv(i, .2), uv(i + 1, .2)], 'thatch')
    ball(m, (0, 4.82, 0), .2, 'thatch', srgb('#a8803c'), 1, (1, 1.4, 1))
    for i in range(3): m.box((-.1, .30 - i * .2, -2.5 - i * .3), (1.3, .08, .34), 'planks', WOOD)
    m.tube([(1.15, 1.95, -2.2), (1.15, 1.7, -2.2)], .012, 4, 'paint', DARK); ball(m, (1.15, 1.58, -2.2), .13, 'glow', srgb('#ffd27a'), 1, (1, 1.2, 1))
    return m.build(.7, 1.0)


def dock():
    """Five metres of pier, from z = 0 to 5."""
    m = Model('dock', 5); r = m.r
    for i in range(12): m.plank((-1.55 - r.random() * .06, 1.5 + r.random() * .015, .21 + i * .4167), (1.55 + r.random() * .06, 1.5 + r.random() * .015, .21 + i * .4167), .385, .09, GREY)
    for x in (-1.15, 1.15): m.box((x, 1.34, 2.5), (.16, .24, 5), 'planks', mul(GREY, .7), grain=2)
    for x in (-1.42, 1.42):
        m.tube([(x, -3.2, .3), (x, .4, .3), (x * 1.005, 2.15, .3)], [.19, .18, .165], 9, 'bark', lambda t, a: mul(srgb('#8a7258'), .45 if t < .55 else 1), .9, (False, True))
        for k in range(3): m.tube([(x + math.cos(a) * .19, 1.92 + k * .055, .3 + math.sin(a) * .19) for a in np.linspace(0, 6.283, 11)], .03, 4, 'cloth', ROPE, .3)
        rope(m, (x, 1.98, .3), (x, 1.98, 5.3), .42, .032)
    m.box((0, 1.1, .3), (2.8, .2, .14), 'planks', mul(GREY, .65))
    return m.build(.65, .8)


def lighthouse():
    m = Model('lighthouse', 7); red, white = srgb('#c62f28'), srgb('#f1ece0'); S = 24
    m.lathe([(4.6, -3), (4.6, .5), (4.3, .75), (3.75, .8)], S, 'blocks', srgb('#9a948a'), 3)
    H = 21.6; n = 24; R = lambda y: 3.45 - 1.25 * (y / H) ** .82
    for i in range(6):
        y0, y1 = .8 + i * (H - .8) / 6, .8 + (i + 1) * (H - .8) / 6; c = white if i % 2 == 0 else red
        m.lathe([(R(y0), y0), (R((y0 + y1) / 2), (y0 + y1) / 2), (R(y1), y1)], S, 'plaster', c, 3)
    m.lathe([(R(H), H), (2.5, H + .1), (3.15, H + .42), (3.25, H + .5), (3.25, H + .72), (1.75, H + .74)], S, 'plaster', white, 3)
    for k in range(12):                                                                                   # brackets, railing
        a = k / 12 * 6.283; d = V((math.cos(a), 0, math.sin(a))); m.box(d * 2.72 + V((0, H + .02, 0)), (.75, .55, .16), 'plaster', mul(white, .85), rot=-a)
        m.tube([d * 3.1 + V((0, H + .7, 0)), d * 3.1 + V((0, H + 1.75, 0))], .045, 5, 'metal', srgb('#33383d'))
    for y, q in ((H + 1.75, .055), (H + 1.25, .03)): m.tube([(math.cos(a) * 3.1, y, math.sin(a) * 3.1) for a in np.linspace(0, 6.283, 25)], q, 5, 'metal', srgb('#33383d'))
    m.lathe([(1.85, H + .7), (1.85, H + 1.3), (1.7, H + 1.35)], 12, 'metal', red); m.lathe([(1.1, H + 1.35), (1.1, H + 3.2)], 12, 'glow', srgb('#fff0b8'))
    for k in range(12): a = k / 12 * 6.283; m.tube([(math.cos(a) * 1.7, H + 1.3, math.sin(a) * 1.7), (math.cos(a) * 1.7, H + 3.35, math.sin(a) * 1.7)], .05, 4, 'metal', srgb('#33383d'))
    m.lathe([(2.05, H + 3.3), (2.05, H + 3.42), (1.75, H + 3.9), (1.1, H + 4.45), (.35, H + 4.75), (.18, H + 5.1), (.05, H + 5.12), (.03, H + 6.3)], 18, 'metal', red); ball(m, (0, H + 5.1, 0), .26, 'metal', red)
    for y, a in ((4.6, .3), (8.4, 2.4), (12.2, 4.4), (16, .6)):                                              # windows
        d = V((math.cos(a), 0, math.sin(a))); m.box(d * (R(y) - .1) + V((0, y, 0)), (.5, 1.35, .95), 'plaster', mul(white, .8), rot=-a, bevel=.06); m.box(d * (R(y) + .05) + V((0, y, 0)), (.25, 1.05, .65), 'paint', (.02, .03, .045), rot=-a)
    m.box((0, 1.95, -3.35), (1.9, 2.6, .8), 'blocks', srgb('#9a948a'), 3, bevel=.08); m.box((0, 1.85, -3.62), (1.3, 2.2, .35), 'planks', srgb('#7a2a20'), grain=1); [m.box((0, .62 - i * .25, -4.3 - i * .4), (2.2, .3, .5), 'blocks', srgb('#9a948a'), 3) for i in range(3)]
    return m.build(.5, 1.6)


def shipwreck():
    m = Model('shipwreck', 11); r = m.r; L = 18; wood = srgb('#6e543c'); old = srgb('#8d7a64')
    half = lambda t: 2.9 * max(0, math.sin(math.pi * min(1, .12 + t * .86))) ** .62; keel = lambda t: -1.9 + 1.5 * max(0, t - .72) ** 1.5 * 6 + 1.1 * max(0, .16 - t) * 4
    rail = lambda t: 1.75 + 2.6 * (t - .45) ** 2 * (2.4 if t > .45 else 3.4)
    def P(t, k, off=0):                                                                                    # k 0 = keel, 1 = rail
        a = k * math.pi / 2; w = half(t) + off; y0, y1 = keel(t), rail(t)
        return V((w * math.sin(a) ** .72, y0 + (y1 - y0) * (1 - math.cos(a)) ** 1.05 - off * .3, -L / 2 + L * t))
    rows, n = 11, 9
    for s in (1, -1):
        for j in range(rows):
            for i in range(n):
                t0, t1 = i / n, (i + 1) / n; mid = (t0 + t1) / 2
                hole = (s > 0 and .38 < mid < .66 and j > 3 and r.random() < .85) or r.random() < .09 or (j > 8 and r.random() < .3)  # broken side
                if hole: continue
                k0, k1 = j / rows + .004, (j + 1) / rows - .006; c = mul(mix(wood, old, r.random() * .7), .7 + r.random() * .4); q = []
                for t, k in ((t0, k0), (t1, k0), (t1, k1), (t0, k1)):
                    for off in (.09, 0): p = P(t, k, off); q.append(m.vert((p.x * s, p.y, p.z), c))
                o = r.random(); uv = [(t0 * 7 + o, j / 6), (t1 * 7 + o, j / 6), (t1 * 7 + o, (j + 1) / 6), (t0 * 7 + o, (j + 1) / 6)]
                A, B = [q[0], q[2], q[4], q[6]], [q[1], q[3], q[5], q[7]]
                m.face(A[::-1] if s > 0 else A, uv[::-1] if s > 0 else uv, 'planks', False); m.face(B if s > 0 else B[::-1], uv if s > 0 else uv[::-1], 'planks', False)
                for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)): m.face((A[a], A[b], B[b], B[a]) if s > 0 else (A[b], A[a], B[a], B[b]), [uv[a], uv[b], uv[b], uv[a]], 'planks', False)
        for i in range(12):                                                                               # ribs
            t = .07 + i * .078; top = 1.0 + r.random() * .16 if r.random() < .8 else .75
            m.tube([(lambda p: (p.x * s, p.y, p.z))(P(t, k / 7 * top, -.10)) for k in range(8)], .11, 5, 'planks', mul(wood, .75), 2.4)
        m.tube([(lambda p: (p.x * s, p.y, p.z))(P(t, 1, .05)) for t in np.linspace(.02, .40 if s > 0 else .98, 9)], .12, 5, 'planks', wood)
    m.tube([(0, keel(t) - .1, -L / 2 + L * t) for t in np.linspace(0, 1, 10)] + [(0, rail(1) + .5, L / 2 + .5), (0, rail(1) + 1.1, L / 2 + 2.6)], .2, 6, 'planks', mul(wood, .8))
    for i in range(9):
        if i in (3, 5): continue
        z = -7.4 + i * 1.0; t = (z + L / 2) / L; w = half(t) * .93; m.plank((-w, 1.0 + (z < -4.5) * 1.3, z), (w * (1 if i % 2 else .55), 1.0 + (z < -4.5) * 1.3, z), .85, .1, old)
    m.tube([(0, -1.4, 1.5), (.3, 4, 1.8), (.7, 9.6, 2.2)], [.3, .26, .2], 9, 'bark', srgb('#7d664c'), 1.2, (False, True)); m.tube([(-3.0, 6.9, 1.3), (3.9, 8.4, 2.6)], [.10, .13], 6, 'bark', srgb('#7d664c'), 1.2, (True, True)); m.tube([(.2, 1.1, -4.2), (-.1, 4.6, -4.7)], [.24, .2], 8, 'bark', srgb('#7d664c'), 1.2, (False, True))
    # A torn sail hanging from the yard.
    G = 9; rows2 = 7; g = {}
    for i in range(G):
        u = i / (G - 1); cut = .35 + .6 * abs(math.sin(u * 7 + 1)) * (.6 + .4 * r.random())
        for j in range(rows2):
            v = j / (rows2 - 1) * cut; p = V((-2.7, 6.9, 1.35)).lerp(V((3.5, 8.25, 2.5)), u) + V((.25 * math.sin(v * 3), -5.2 * v, .55 * math.sin(v * 3.1 + u * 3) + .2 * math.sin(u * 14))); g[i, j] = m.vert(p, mul(srgb('#cfc3a4'), .75 + .3 * r.random()))
    for i in range(G - 1):
        for j in range(rows2 - 1): m.face((g[i, j], g[i + 1, j], g[i + 1, j + 1], g[i, j + 1]), [(i / 3, j / 3), ((i + 1) / 3, j / 3), ((i + 1) / 3, (j + 1) / 3), (i / 3, (j + 1) / 3)], 'cloth2')
    rope(m, (.6, 9.3, 2.2), (0, rail(1) + 1, L / 2 + 2.4), .6, .04); rope(m, (.6, 9.2, 2.2), (-2.4, 1.8, -2.5), .5, .04)
    return m.build(.7, 1.6)


def bridge():
    m = Model('bridge', 13); r = m.r; L = 44; y = lambda u: 8 - math.cos(u * math.pi) * 2.5 + 2.5; n = 74
    for i in range(n):
        u = (i + .5) / n - .5
        if i in (21, 48): continue
        m.plank((u * L, y(u) + (r.random() - .5) * .04, -1.5 - r.random() * .1), (u * L, y(u) + (r.random() - .5) * .04, 1.5 + r.random() * .1), .5, .1, WOOD)
    for s in (-1.42, 1.42):
        m.tube([(u * L, y(u) - .1, s) for u in np.linspace(-.5, .5, 23)], .09, 6, 'cloth', ROPE, .5); m.tube([(u * L, y(u) + 1.35 - .25 * math.cos(u * math.pi), s * 1.03) for u in np.linspace(-.5, .5, 23)], .07, 6, 'cloth', ROPE, .5)
        for i in range(23): u = (i + .5) / 23 - .5; m.tube([(u * L, y(u) - .1, s), (u * L, y(u) + 1.35 - .25 * math.cos(u * math.pi), s * 1.03)], .028, 4, 'cloth', ROPE, .4)
        for e in (-1, 1): m.tube([(e * L / 2, -2, s * 1.1), (e * L / 2, 12.3, s * 1.06)], [.46, .34], 9, 'bark', srgb('#7a624a'), 1.2, (False, True)); [m.tube([(e * L / 2 + math.cos(a) * .4, 11.4 + k * .1, s * 1.07 + math.sin(a) * .4) for a in np.linspace(0, 6.283, 11)], .055, 4, 'cloth', ROPE, .3) for k in range(4)]
    for s in (-.95, .95): m.tube([(u * L, y(u) - .36, s) for u in np.linspace(-.5, .5, 19)], .17, 7, 'bark', srgb('#8a6f54'), 1.2)       # log beams, cross logs and knee braces
    for i in range(13): u = (i + .5) / 13 - .5; m.tube([(u * L, y(u) - .17, -1.75), (u * L, y(u) - .17, 1.75)], .1, 6, 'bark', srgb('#7a624a'), 1.2, (True, True))
    for e in (-1, 1): [m.tube([(e * L / 2, 6.6, s * 1.06), (e * (L / 2 - 3.6), y(.5 - 3.6 / L) - .45, s * .95)], .15, 6, 'bark', srgb('#7a624a'), 1.2, (True, True)) for s in (-1, 1)]
    for e in (-1, 1): m.tube([(e * L / 2, 11.9, -2.3), (e * L / 2, 11.9, 2.3)], .22, 7, 'bark', srgb('#7a624a'), 1.2, (True, True))
    return m.build(.5, .9)


def temple():
    m = Model('temple', 17); r = m.r; st = srgb('#9b9880'); moss = srgb('#6f7d4a')
    for k in range(4):
        w = 18 - k * 4; m.box((0, 2 + k * 3 - (.6 if k == 0 else 0), 0), (w, 3 + (1.2 if k == 0 else 0), w), 'blocks', mix(st, moss, .15 + .1 * (k % 2)), 3.2, bevel=.18, taper=.955); m.box((0, 3.45 + k * 3, 0), (w * .985, .35, w * .985), 'stone', mix(st, moss, .45), 3, bevel=.08)
    for i in range(24): m.box((0, .7 + i * .475, 9.6 - i * .37), (4.2, .5, .75), 'stone', mul(mix(st, moss, r.random() * .4), .9), 3)
    for s in (1, -1):
        for i in range(4): m.box((s * 2.5, 2.1 + i * 3, 9.2 - i * 2.35), (.8, 3.0, 2.9), 'blocks', mix(st, moss, .3), 3.2, bevel=.1)
        ball(m, (s * 2.5, 4.3, 9.3), .75, 'stone', mix(st, moss, .3), 2, (1, 1.1, 1.1), 2); m.box((s * 2.5, 4.25, 9.95), (.6, .5, .5), 'stone', mix(st, moss, .3), 2, bevel=.08); [ball(m, (s * 2.5 + e * .27, 4.55, 9.95), .13, 'paint', (.03, .03, .02)) for e in (1, -1)]  # guardian heads
    for sx in (1, -1):
        for sz in (1, -1): m.box((sx * 1.9, 14.3, sz * 1.9), (.9, 3.0, .9), 'blocks', st, 3.2, bevel=.08)
    m.box((0, 14, -.6), (3.4, 2.6, 2.2), 'paint', (.02, .02, .015)); m.box((0, 16.1, 0), (6.2, .7, 6.2), 'stone', mix(st, moss, .5), 3, bevel=.15); m.box((0, 16.9, 0), (4.2, 1.0, 4.2), 'blocks', mix(st, moss, .35), 3.2, bevel=.15, taper=.7)
    for k in range(6):
        x = -10 + k * 4; h = [6.8, 5.2, 7.0, 2.6, 6.4, 3.8][k]; lean = (r.random() - .5) * .22; b = V((x, 0, 12)); d = V((math.sin(lean), math.cos(lean), .04))
        m.box(b + V((0, .35, 0)), (2.3, 1.6, 2.3), 'stone', mix(st, moss, .4), 3, bevel=.1); m.tube([b + d * (1 + (h - 1) * i / 6) for i in range(7)], lambda t, a: .86 - .08 * t + .05 * math.cos(a * 8), 16, 'stone', mix(st, moss, .2), 2.5, (False, True))
        if h > 6: m.box(b + d * (h + .3), (2.1, .6, 2.1), 'stone', mix(st, moss, .4), 3, Quaternion((0, 0, 1), -lean), bevel=.1)
        elif k == 3: m.tube([(x + 1.4, .7, 13.8), (x + 5.4, .75, 15.6)], .8, 14, 'stone', mix(st, moss, .4), 2.5, (True, True))
    for k in range(16):                                                                                   # creepers over the steps
        a = r.integers(4); lv = r.integers(1, 4); w = (18 - lv * 4 + 4) / 2 * .99; u = (r.random() - .5) * w * 1.7; L = 2.4 + r.random(); o = [V((1, 0, 0)), V((-1, 0, 0)), V((0, 0, 1)), V((0, 0, -1))][a]; t = V((o.z, 0, -o.x))
        if a == 2 and abs(u) < 3.4: continue
        m.card('vine', o * (w + .12) + t * u + V((0, .5 + lv * 3 - L + .25, 0)), t * L * .55, V((0, L, 0)), (.8, .85, .7), centre=(0, 2, 0))
    return m.build(.7, 1.8)


def barge():
    m = Model('barge', 19); navy = srgb('#27303d'); white = srgb('#eef1f4'); seat = srgb('#2aa8d8')
    m.box((0, .35, 0), (40, 2.3, 12), 'metal', navy, 3, bevel=.35); m.box((0, 1.15, 0), (40.3, .3, 12.3), 'paint', srgb('#f5b91e'), bevel=.08); m.box((0, 1.56, 0), (39, .08, 11.2), 'planks', GREY)
    for i in range(9): [m.tube([(-18 + i * 4.5, .1, s * 6.12), (-18 + i * 4.5, .1, s * 6.45)], .5, 10, 'paint', (.02, .02, .022), 1, (True, True)) for s in (1, -1)]                    # tyres
    for row in range(4):
        y, z = 2 + row * 1.2, -3 + row * 2.2; m.box((0, y, z), (38, 1, 2.4), 'paint', mul(white, .85), bevel=.05); m.box((0, y + .56, z), (37.6, .10, 1.2), 'paint', seat)
        for k in range(20): m.box((-18.3 + k * 1.925, y + .82, z + .52), (1.5, .5, .08), 'paint', mix(seat, white, .5 * (k % 2)))
    for i in range(7):
        x = -18.6 + i * 6.2; m.tube([(x, 1.6, 5.6), (x, 10.4, 5.6), (x, 11.2, 4.4), (x, 11.2, -3.8)], .13, 6, 'metal', white)
        for z0, z1 in ((4.4, 1.7), (1.7, -1.0), (-1.0, -3.8)): m.tube([(x, 11.2, z0), (x, 10.7, (z0 + z1) / 2), (x, 11.2, z1)], .05, 4, 'metal', white)
    N, K = 24, 5; g = {}                                                                                       # striped canvas roof
    for i in range(N + 1):
        for k in range(K + 1): u = i / N * 4 % 1; g[i, k] = (-19.4 + 38.8 * i / N, 11.25 + .55 * math.sin(math.pi * k / K) + .12 * math.cos(u * 6.28), 5.4 - 9.9 * k / K)
    for i in range(N):
        c = [srgb('#ff4f8f'), white][i % 2]
        for k in range(K): q = [m.vert(g[a], c) for a in ((i, k), (i + 1, k), (i + 1, k + 1), (i, k + 1))]; m.face(q, [(0, 0), (1, 0), (1, 1), (0, 1)], 'cloth2')
    m.tube([(-19, 2.9, -5.4), (19, 2.9, -5.4)], .05, 5, 'metal', white); [m.tube([(-19 + i * 3.8, 1.6, -5.4), (-19 + i * 3.8, 2.9, -5.4)], .05, 5, 'metal', white) for i in range(11)]
    for s in (1, -1): m.box((s * 14, 8.9, 5.9), (5, 2.6, .25), 'glow', srgb('#18d6ff')); m.box((s * 14, 8.9, 5.95), (5.4, 3, .2), 'paint', (.02, .025, .03))
    return m.build(.6, 1.6)


def person(name, seed, cheer):
    """A spectator. The shirt takes the instance colour."""
    m = Model(name, seed); skin = srgb(['#8d5a3a', '#e0ac86'][seed % 2]); hair = srgb(['#1c1512', '#6b4526'][seed % 2]); W = (1, 1, 1)
    m.tube([(0, .45, 0), (0, .62, 0), (0, .95, 0), (0, 1.08, 0)], [.17, .19, .21, .09], 7, 'tint', W, squash=.62); m.tube([(0, 1.05, 0), (0, 1.16, 0)], .055, 5, 'paint', skin); ball(m, (0, 1.29, 0), .125, 'paint', skin, 1, (.88, 1.12, 1)); ball(m, (0, 1.345, .02), .13, 'paint', hair, 1, (.95, .9, 1))
    for s in (1, -1):
        m.tube([(s * .09, .5, 0), (s * .10, .22, -.02), (s * .10, -.35, .02)], [.095, .075, .06], 5, 'paint', srgb('#2c3a52'))
        hand = [(s * .42, 1.62, -.05), (s * .36, 1.3, -.02)] if cheer else [(s * .20, .62, -.24), (s * .30, .78, -.05)]
        m.tube([(s * .2, 1.0, 0), hand[1], hand[0]], [.07, .055, .045], 5, 'paint', skin); ball(m, hand[0], .055, 'paint', skin, 1)
    return m.build(.5, .5)


# ---------------------------------------------------------------- Course: buoys, pylons, obstacles, shells
def buoy():
    m = Model('buoy', 23); W = (1, 1, 1); D = (.03, .032, .036)
    m.lathe([(.02, -.55), (.42, -.5), (.60, -.32), (.62, -.05), (.60, .12), (.52, .26)], 10, 'tint', W); m.lathe([(.61, -.10), (.655, -.07), (.655, .03), (.61, .06)], 10, 'rubber', D); m.lathe([(.52, .26), (.44, .62), (.42, .66)], 10, 'tint', W)
    m.lathe([(.425, .64), (.40, .85), (.385, .87)], 10, 'reflect', srgb('#f4f6f8')); m.lathe([(.385, .86), (.22, 1.42), (.16, 1.46), (.12, 1.47)], 10, 'tint', W); m.lathe([(.13, 1.46), (.13, 1.54), (.10, 1.56)], 10, 'metal', srgb('#9aa2aa')); m.lathe([(.09, 1.55), (.09, 1.66), (.05, 1.72), (.01, 1.73)], 10, 'glow', srgb('#fff0b0'))
    for k in range(3): a = k * 2.094; d = V((math.cos(a), 0, math.sin(a))); m.tube([d * .5 + V((0, .27, 0)), d * .58 + V((0, .42, 0)), d * .44 + V((0, .52, 0))], .022, 5, 'metal', srgb('#9aa2aa'))
    return m.build(.5, .5)


def pylon():
    """An inflatable marker, 6 m tall. The bands marked glow light up when it is the next gate."""
    m = Model('pylon', 29); blue = (1, 1, 1); W = srgb('#f4f7fa'); N = 13   # the game colours the bands
    R = lambda y: 1.12 * (1 - (y / 6.05)) ** .78 + .05
    cells = 9
    for i in range(cells):
        y0, y1 = 5.95 * i / cells, 5.95 * (i + 1) / cells; c = W if i in (2, 5) else blue
        m.lathe([(R(y0) * .955, y0), (R(y0 + .15 * (y1 - y0)), y0 + .15 * (y1 - y0)), (R((y0 + y1) / 2) * 1.02, (y0 + y1) / 2), (R(y1 - .15 * (y1 - y0)), y1 - .15 * (y1 - y0)), (R(y1) * .955, y1)], N, 'glowtint' if i not in (2, 5) else 'vinyl', c, 2, -.25)   # quilted air chambers
    m.lathe([(1.0, -.55), (1.30, -.45), (1.38, -.2), (1.30, .02), (1.05, .06)], N, 'rubber', srgb('#1d232c')); ball(m, (0, 5.78, 0), .16, 'vinyl', W, 1)
    for k in range(4): a = k * 1.571 + .4; d = V((math.cos(a), 0, math.sin(a))); m.box(d * 1.36 + V((0, -.12, 0)), (.1, .28, .2), 'metal', srgb('#9aa2aa'), rot=-a)
    return m.build(.45, .8)


def log():
    m = Model('log', 31); r = m.r; c = srgb('#7d6046')
    m.tube([(-2.25, 0, 0), (-1.2, .03, .04), (0, -.02, -.03), (1.2, .04, .03), (2.25, 0, .05)], lambda t, a: .39 + .035 * math.sin(a * 3 + t * 5) - .05 * t, 10, 'bark', c, 1.2); [m.tube([(x, 0, z), (x + s * .02, 0, z)], .37 - (s > 0) * .05, 10, 'wood', srgb('#c79c66'), .74, (s < 0, s > 0)) for x, s, z in ((-2.25, -1, 0), (2.25, 1, .05))]
    m.tube([(.7, .2, .1), (.95, .75, .3), (1.05, .95, .35)], [.12, .08, .06], 6, 'bark', c, 1.2, (False, True)); m.tube([(-.9, .15, -.2), (-1.0, .4, -.62)], [.1, .07], 6, 'bark', c, 1.2, (False, True))
    return m.build(.5, .5)


def barrel():
    m = Model('barrel', 37); r = m.r; n = 14; R = lambda y: .455 - .5 * y * y * .28
    ys = [-.55, -.3, 0, .3, .55]
    for k in range(n):
        a0, a1 = (k + .03) / n * 6.283, (k + .97) / n * 6.283; c = mul(srgb('#9a6c40'), .78 + r.random() * .4); u = r.random(); g = []
        for y in ys: g += [m.vert((math.cos(a) * R(y), y, -math.sin(a) * R(y)), c) for a in (a0, a1)]
        for i in range(4): m.face((g[i * 2], g[i * 2 + 1], g[i * 2 + 3], g[i * 2 + 2]), [((ys[i] + 1) / 2.4, u), ((ys[i] + 1) / 2.4, u + .08), ((ys[i + 1] + 1) / 2.4, u + .08), ((ys[i + 1] + 1) / 2.4, u)], 'planks')
    m.lathe([(.30, -.4), (.40, -.4), (.40, .4), (.30, .4)], n, 'paint', (.02, .014, .01))
    for s in (1, -1): m.box((0, s * .5, 0), (.62, .05, .62), 'planks', WOOD); m.lathe([(.44, s * .5 - .025), (.44, s * .5 + .025)] if s > 0 else [(.44, -.525), (.44, -.475)], n, 'planks', mul(WOOD, .7)); m.tube([(math.cos(a) * .41, s * .5, math.sin(a) * .41) for a in np.linspace(0, 6.283, 13)], .035, 4, 'planks', WOOD)
    for y in (-.44, -.2, .2, .44): m.lathe([(R(y - .03) + .002, y - .032), (R(y) + .016, y - .03), (R(y) + .016, y + .03), (R(y + .03) + .002, y + .032)], n, 'metal', srgb('#5a4a40'))
    return m.build(.5, .4)


def crate():
    m = Model('crate', 41); c = srgb('#b48a56'); X, Y, Z = .6, .5, .6
    m.box((0, 0, 0), (1.10, .90, 1.10), 'planks', mul(c, .8), 2.4)
    for s in (1, -1):
        for y in (1, -1): m.box((s * (X - .05), y * (Y - .06), 0), (.1, .12, 1.2), 'planks', c, grain=2, bevel=.012); m.box((0, y * (Y - .06), s * (Z - .05)), (1.0, .12, .1), 'planks', c, bevel=.012)
        for z in (1, -1): m.box((s * (X - .045), 0, z * (Z - .06)), (.11, .78, .12), 'planks', c, grain=1, bevel=.012); m.box((s * (X - .17), 0, z * (Z - .045)), (.12, .78, .1), 'planks', c, grain=1)
        m.box((s * (X - .05), 0, 0), (.06, .11, 1.25), 'planks', c, rot=Quaternion((1, 0, 0), .66), grain=2); m.box((0, 0, s * (Z - .05)), (1.25, .11, .06), 'planks', c, rot=Quaternion((0, 0, 1), .66))
        m.box((0, s * (Y - .03), 0), (1.0, .05, .12), 'planks', c)
    return m.build(.65, .35)


def shell():
    """A golden scallop, about 2 units wide, facing z."""
    m = Model('shell', 43); gold = srgb('#ffcf4a'); deep = srgb('#e0862a'); A, B = 45, 9; ribs = 11
    for s in (1, -1):
        g = {}
        for j in range(B + 1):
            t = j / B
            for i in range(A + 1):
                u = i / A * 2 - 1; a = u * 1.28; rib = .5 + .5 * math.cos(u * ribs * math.pi); rr = 1.72 * t * (1 - .10 * u * u + .035 * rib * t) * (1 + .05 * math.cos(a))
                z = s * (.34 * math.sin(math.pi * min(1, t * .97)) ** .75 * (1 - .75 * u * u) + .075 * rib * t * (1 - .5 * abs(u)) * math.sin(math.pi * min(1, t * .985)) ** .3 + .012 * math.sin(t * 40) * t)
                g[i, j] = m.vert((math.sin(a) * rr, math.cos(a) * rr - .86, z), mul(mix(deep, gold, .35 + .65 * t), .72 + .4 * rib))
        for j in range(B):
            for i in range(A): q = (g[i, j], g[i, j + 1], g[i + 1, j + 1], g[i + 1, j]); m.face(q[::-1] if s < 0 else q, [(0, 0)] * 4, 'gold')
    for s in (1, -1): m.box((s * .3, -.78, 0), (.5, .3, .16), 'gold', mix(deep, gold, .6), bevel=.06, rot=Quaternion((0, 0, 1), -s * .35))
    ball(m, (0, -.86, 0), .17, 'gold', gold, 1)
    return m.build(.4, .5)


def rock_arch(name, seed, R=10, tube=2.7, tris=1500):
    r = np.random.default_rng(seed); N, K = 90, 40; off = V(r.random(3) * 30); m0 = Model('tmp', seed); g = {}
    for i in range(N + 1):
        a = -.12 + (math.pi + .24) * i / N; c = V((math.cos(a) * R, math.sin(a) * R * .98, 0)); d = V((math.cos(a), math.sin(a), 0)); t = i / N
        w = tube * (1.18 - .42 * math.sin(math.pi * t) + .25 * noise.noise(V((t * 5, seed, 0))))
        for k in range(K): b = k / K * 6.283; q = d * math.cos(b) + V((0, 0, 1)) * math.sin(b) * 1.1; p = c + q * w; n = noise.fractal(p * .28 + off, .9, 2.1, 6) * 1.1 - abs(noise.noise(p * .5 + off)) * .8; g[i, k] = m0.vert(p + q * n, (1, 1, 1))
    for i in range(N):
        for k in range(K): m0.face((g[i, k], g[i + 1, k], g[i + 1, (k + 1) % K], g[i, (k + 1) % K]), [(0, 0)] * 4, 'rock')
    hi = m0.build(0); md = hi.modifiers.new('d', 'DECIMATE'); md.ratio = tris / (N * K * 2); dg = bpy.context.evaluated_depsgraph_get(); lo = bpy.data.meshes.new_from_object(hi.evaluated_get(dg)); tree = BVHTree.FromObject(hi, dg); m = Model(name, seed)
    for v in lo.vertices:
        o = 0; n = v.normal
        for d in r.normal(size=(20, 3)):
            h = tree.ray_cast(v.co + n * .05, (V(d).normalized() + n * 1.02).normalized(), 3)
            if h[0] is not None: o += 1 - h[3] / 3
        m.vert((v.co.x, v.co.z, -v.co.y), (max(.35, 1 - o / 20 * 1.5),) * 3)
    for p in lo.polygons: m.face(p.vertices, [(0, 0)] * len(p.vertices), 'rock')
    bpy.data.objects.remove(hi); return m.build(0)


def column(p):
    """A sea stack: straight, broken sides, a little narrower at the top and undercut at the waterline."""
    y = max(-1, min(1, p.y)); w = (.80 - .20 * y + .10 * abs(y) ** 3) / math.sqrt(max(.16, 1 - y * y * .97)); lim = lambda v: math.copysign(min(abs(v * w), 1.0), v)
    return V((lim(p.x), p.y, lim(p.z)))


def everything():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    o = [palm('palm_a', 1, 1.1), palm('palm_b', 2, 1.9, 6.2), palm('palm_c', 5, .5, 7.2, 15), palm('palm_far', 3, 1.2, 6.5, 9, 4, 3, 3),
         tree('tree_a', 3, 10.5, 2, 26), tree('tree_b', 8, 9, 2, 22, crown=(3.0, 2.7), cell=('leavesB', 'leavesB')), tree('tree_c', 21, 13, 2, 30, crown=(4.4, 2.0)), tree('tree_far', 4, 10.5, 0, 13, 4, (2.7, 1.9), quads=2, vines=0),
         plant('bush_leaf', 2, 'leavesB'), plant('bush_hibiscus', 4, 'hibiscus'), plant('fern', 3, 'fern'), plant('grass', 5, 'grass'), plant('banana', 6, 'banana'),
         rock('rock_a', 3, 420), rock('rock_b', 9, 420, 19), rock('rock_c', 14, 420, 12, rough=.13), rock('rock_stack', 6, 760, 12, rough=.13, strata=5, shape=column),
         rock_arch('rock_arch', 5), hut(), dock(), lighthouse(), shipwreck(), bridge(), temple(), barge(), person('fan_a', 0, True), person('fan_b', 1, False), buoy(), pylon(), log(), barrel(), crate(), shell()]
    info = {x.name: (sum(p.loop_total - 2 for p in x.data.polygons), [m.name for m in x.data.materials]) for x in o}
    return o, info


def export(path):
    o, info = everything()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(GAME, 'blender', 'environment', 'environment_scenery.blend'), compress=True)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True, export_materials='EXPORT', export_image_format='NONE', export_animations=False,
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_normals=True, export_texcoords=True)
    return info

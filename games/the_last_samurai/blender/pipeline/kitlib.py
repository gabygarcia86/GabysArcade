"""Modelling helpers shared by the environment kit and the character pipeline.

Everything is authored in the game's space: metres, Y up, front = +Z. Parts carry UVs in metres, so the
shared surface library (surfaces.py) tiles at one real-world size on every model. A material is named
"<surface>.<slot>": the surface picks the texture, the slot lets the game choose the color.
"""
import math, random
import numpy as np
import bpy
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree

D = math.pi / 180


def rot_m(rx=0, ry=0, rz=0):
    """Same order as the game's xf(): 'YXZ', in degrees."""
    cx, sx, cy, sy, cz, sz = (f(a * D) for a in (rx, ry, rz) for f in (math.cos, math.sin))
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Y @ X @ Z


class Part:
    def __init__(self, v, f, uv, smooth=50):
        self.v = np.asarray(v, float).reshape(-1, 3)
        self.f = [tuple(x) for x in f]
        self.uv = uv  # One list of (u, v) per face.
        self.smooth = smooth
        self.n = None  # Optional custom normal per vertex.

    def t(self, x=0, y=0, z=0):
        self.v = self.v + np.array([x, y, z]); return self

    def r(self, rx=0, ry=0, rz=0):
        m = rot_m(rx, ry, rz)
        self.v = self.v @ m.T
        if self.n is not None: self.n = self.n @ m.T
        return self

    def s(self, x=1, y=None, z=None):
        if y is None: y = z = x
        self.v = self.v * np.array([x, y, z])
        if x * y * z < 0:
            self.f = [f[::-1] for f in self.f]; self.uv = [u[::-1] for u in self.uv]
        return self

    def to(self, a, b, up=None):
        """Turn the +Y axis along a -> b and move the origin to a."""
        a, b = np.array(a, float), np.array(b, float)
        y = (b - a) / max(np.linalg.norm(b - a), 1e-9)
        ref = np.array(up if up is not None else ([0, 0, 1] if abs(y[2]) < .9 else [1, 0, 0]), float)
        x = np.cross(y, ref); x /= max(np.linalg.norm(x), 1e-9)
        m = np.stack([x, y, np.cross(x, y)], 1)
        self.v = self.v @ m.T + a
        if self.n is not None: self.n = self.n @ m.T
        return self

    def warp(self, fn):
        self.v = np.array([fn(*p) for p in self.v]); return self

    def copy(self):
        p = Part(self.v.copy(), list(self.f), [list(u) for u in self.uv], self.smooth)
        p.n = None if self.n is None else self.n.copy()
        return p

    def mirror(self):
        return self.copy().s(-1, 1, 1)


def _proj(p, n, grain):
    a = int(np.argmax(np.abs(n)))
    if a == 0: u, v, ua, va = p[2] * (1 if n[0] < 0 else -1), p[1], 2, 1
    elif a == 1: u, v, ua, va = p[0], -p[2], 0, 2
    else: u, v, ua, va = p[0] * (1 if n[2] > 0 else -1), p[1], 0, 1
    if grain is not None and ua == grain: u, v = v, u
    return (u, v)


def box_uv(v, f, grain=None, off=(0, 0)):
    out = []
    for face in f:
        p = [np.array(v[i]) for i in face]
        n = np.cross(p[1] - p[0], p[2] - p[0])
        if np.linalg.norm(n) < 1e-12 and len(p) > 3: n = np.cross(p[2] - p[0], p[3] - p[0])
        out.append([(q[0] + off[0], q[1] + off[1]) for q in (_proj(x, n, grain) for x in p)])
    return out


_rnd = random.Random(1)


def box(w, h, d, b=.012, grain='auto'):
    """Bevelled box, centred. Wood grain runs along its longest side."""
    dims = (w, h, d)
    if grain == 'auto': grain = int(np.argmax(dims))
    b = min(b, min(dims) * .3)
    off = (_rnd.random() * 5, _rnd.random() * 5)
    hx, hy, hz = w / 2, h / 2, d / 2
    if b <= 0:
        v = [(x, y, z) for x in (-hx, hx) for y in (-hy, hy) for z in (-hz, hz)]
        f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        return Part(v, f, box_uv(v, f, grain, off), 30)
    v, idx = [], {}
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                for a in range(3):
                    q = [sx * (hx - b), sy * (hy - b), sz * (hz - b)]
                    q[a] = (sx * hx, sy * hy, sz * hz)[a]
                    idx[(sx, sy, sz, a)] = len(v); v.append(tuple(q))
    f = []
    I = lambda sx, sy, sz, a: idx[(sx, sy, sz, a)]
    def quad(c, want):
        p = [np.array(v[i]) for i in c]
        if np.dot(np.cross(p[1] - p[0], p[2] - p[0]), want) < 0: c = c[::-1]
        f.append(tuple(c))
    for a in range(3):
        o = [i for i in range(3) if i != a]
        for s in (-1, 1):
            c = []
            for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                k = [0, 0, 0]; k[a] = s; k[o[0]] = p; k[o[1]] = q
                c.append(I(*k, a))
            w_ = [0, 0, 0]; w_[a] = s
            quad(c, w_)
        for p in (-1, 1):  # Edges parallel to axis a.
            for q in (-1, 1):
                k0, k1 = [0] * 3, [0] * 3
                k0[a], k1[a] = -1, 1
                k0[o[0]] = k1[o[0]] = p; k0[o[1]] = k1[o[1]] = q
                w_ = [0, 0, 0]; w_[o[0]] = p; w_[o[1]] = q
                quad([I(*k0, o[0]), I(*k1, o[0]), I(*k1, o[1]), I(*k0, o[1])], w_)
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                c = [I(sx, sy, sz, a) for a in range(3)]
                p = [np.array(v[i]) for i in c]
                if np.dot(np.cross(p[1] - p[0], p[2] - p[0]), (sx, sy, sz)) < 0: c = c[::-1]
                f.append(tuple(c))
    return Part(v, f, box_uv(v, f, grain, off), 60)


def slab(w, h, d, nx=1, ny=1, nz=1, grain=None):
    """Box cut into a grid, for walls that are bent or need finer occlusion. Centred."""
    v, f, ids = [], [], {}
    def vid(i, j, k):
        if (i, j, k) not in ids:
            ids[(i, j, k)] = len(v)
            v.append((w * (i / nx - .5), h * (j / ny - .5), d * (k / nz - .5)))
        return ids[(i, j, k)]
    for i in range(nx):
        for j in range(ny):
            f.append((vid(i, j, nz), vid(i + 1, j, nz), vid(i + 1, j + 1, nz), vid(i, j + 1, nz)))
            f.append((vid(i + 1, j, 0), vid(i, j, 0), vid(i, j + 1, 0), vid(i + 1, j + 1, 0)))
    for k in range(nz):
        for j in range(ny):
            f.append((vid(nx, j, k + 1), vid(nx, j, k), vid(nx, j + 1, k), vid(nx, j + 1, k + 1)))
            f.append((vid(0, j, k), vid(0, j, k + 1), vid(0, j + 1, k + 1), vid(0, j + 1, k)))
    for i in range(nx):
        for k in range(nz):
            f.append((vid(i, ny, k + 1), vid(i + 1, ny, k + 1), vid(i + 1, ny, k), vid(i, ny, k)))
            f.append((vid(i, 0, k), vid(i + 1, 0, k), vid(i + 1, 0, k + 1), vid(i, 0, k + 1)))
    return Part(v, f, box_uv(v, f, grain, (_rnd.random() * 3, _rnd.random() * 3)), 30)


def lathe(prof, seg=16, smooth=40, sx=1, sz=1, arc=360):
    """Turn a profile [(radius, y), ...] around Y (listed from bottom to top on the outside)."""
    closed = arc >= 360
    n = seg if closed else seg + 1
    v, f, uv = [], [], []
    L = [0]
    for a, b in zip(prof, prof[1:]): L.append(L[-1] + math.dist(a, b))
    R = max(p[0] for p in prof)
    for r_, y in prof:
        for i in range(n):
            a = i / seg * arc * D
            v.append((math.sin(a) * r_ * sx, y, math.cos(a) * r_ * sz))
    per = R * arc * D
    for j in range(len(prof) - 1):
        for i in range(seg):
            a, b = j * n + i, j * n + (i + 1) % n
            c, d = b + n, a + n
            u0, u1 = i / seg * per, (i + 1) / seg * per
            q, t = [a, b, c, d], [(u0, L[j]), (u1, L[j]), (u1, L[j + 1]), (u0, L[j + 1])]
            if prof[j][0] < 1e-6: q, t = [a, c, d], [t[0], t[2], t[3]]
            elif prof[j + 1][0] < 1e-6: q, t = [a, b, d], [t[0], t[1], t[3]]
            f.append(tuple(q)); uv.append(t)
    return Part(v, f, uv, smooth)


def cyl(r0, r1, h, seg=12, b=.012):
    """Cylinder standing on y = 0; r0 below, r1 above."""
    b = min(b, h * .3, r0 * .4 + 1e-4)
    if b <= 0: return lathe([(0, 0), (r0, 0), (r1, h), (0, h)], seg)
    return lathe([(0, 0), (r0 - b, 0), (r0, b), (r1, h - b), (max(r1 - b, 0), h), (0, h)], seg, 50)


def ball(r, seg=14, rings=8, sx=1, sy=1, sz=1, lo=0, hi=1):
    pr = []
    for i in range(rings + 1):
        a = -90 + 180 * (lo + (hi - lo) * i / rings)
        pr.append((max(math.cos(a * D) * r, 0), math.sin(a * D) * r))
    return lathe(pr, seg, 80).s(sx, sy, sz)


def tube(pts, rad, seg=8, cap=True, smooth=60, flat=1):
    """Sweep a circle along points. rad: number or list."""
    P = [np.array(p, float) for p in pts]
    rad = [rad] * len(P) if not hasattr(rad, '__len__') else rad
    v, f, uv = [], [], []
    ref = np.array([0, 0, 1.]) if abs((P[-1] - P[0])[2]) < .8 * np.linalg.norm(P[-1] - P[0]) else np.array([1., 0, 0])
    L, prev = 0, None
    Ls = []
    for i, p in enumerate(P):
        t = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]
        t = t / max(np.linalg.norm(t), 1e-9)
        x = np.cross(ref, t); x /= max(np.linalg.norm(x), 1e-9)
        z = np.cross(t, x); ref = z
        if i: L += np.linalg.norm(p - P[i - 1])
        Ls.append(L)
        for k in range(seg):
            a = -k / seg * 2 * math.pi
            v.append(p + (x * math.cos(a) + z * math.sin(a) * flat) * rad[i])
    per = 2 * math.pi * max(rad)
    for j in range(len(P) - 1):
        for i in range(seg):
            a, b = j * seg + i, j * seg + (i + 1) % seg
            f.append((a, b, b + seg, a + seg))
            uv.append([(i / seg * per, Ls[j]), ((i + 1) / seg * per, Ls[j]), ((i + 1) / seg * per, Ls[j + 1]), (i / seg * per, Ls[j + 1])])
    if cap:
        for base, order in ((0, -1), ((len(P) - 1) * seg, 1)):
            c = tuple(base + i for i in range(seg))[::order]
            f.append(c); uv.append([(math.cos(i / seg * 6.283) * max(rad), math.sin(i / seg * 6.283) * max(rad)) for i in range(seg)][::order])
    # Make sure the skin faces outward.
    a, b, c = (np.array(v[i]) for i in f[0][:3])
    if np.dot(np.cross(b - a, c - a), a - P[0]) < 0:
        f = [x[::-1] for x in f]; uv = [x[::-1] for x in uv]
    return Part(v, f, uv, smooth)


def extrude(poly, depth, b=0., smooth=35):
    """Extrude an XY outline (counter-clockwise) along Z, centred, with an optional bevel."""
    P = [np.array(p, float) for p in poly]
    n = len(P)
    area = sum(P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1] for i in range(n))
    if area < 0: P = P[::-1]
    def inset(k):
        out = []
        for i in range(n):
            e0, e1 = P[i] - P[i - 1], P[(i + 1) % n] - P[i]
            e0, e1 = e0 / max(np.linalg.norm(e0), 1e-9), e1 / max(np.linalg.norm(e1), 1e-9)
            n0, n1 = np.array([-e0[1], e0[0]]), np.array([-e1[1], e1[0]])
            m = n0 + n1
            out.append(P[i] + m / max(np.dot(m, m) / 2, .35) * k)
        return out
    rings = [(-depth / 2, inset(b)), (-depth / 2 + b, P), (depth / 2 - b, P), (depth / 2, inset(b))] if b > 0 else [(-depth / 2, P), (depth / 2, P)]
    v = [(q[0], q[1], z) for z, r in rings for q in r]
    f = []
    for j in range(len(rings) - 1):
        for i in range(n):
            a, c = j * n + i, j * n + (i + 1) % n
            f.append((a, c, c + n, a + n))
    from mathutils.geometry import tessellate_polygon
    last = (len(rings) - 1) * n
    for t in tessellate_polygon([[Vector((q[0], q[1], 0)) for q in rings[0][1]]]):
        q = [rings[0][1][i] for i in t]
        cr = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[2][0] - q[0][0]) * (q[1][1] - q[0][1])
        t = t if cr > 0 else t[::-1]
        f.append(tuple(last + i for i in t)); f.append(tuple(i for i in t[::-1]))
    return Part(v, f, box_uv(v, f, None, (_rnd.random() * 3, _rnd.random() * 3)), smooth)


def sheet(fn, nu, nv, thick=0., smooth=60, both=False):
    """Surface from fn(u, v) -> point, u and v in 0..1. UVs follow the real length along the surface."""
    g = [[np.array(fn(i / nu, j / nv), float) for i in range(nu + 1)] for j in range(nv + 1)]
    U = np.zeros((nv + 1, nu + 1)); V = np.zeros((nv + 1, nu + 1))
    for j in range(nv + 1):
        for i in range(1, nu + 1): U[j, i] = U[j, i - 1] + np.linalg.norm(g[j][i] - g[j][i - 1])
    for i in range(nu + 1):
        for j in range(1, nv + 1): V[j, i] = V[j - 1, i] + np.linalg.norm(g[j][i] - g[j - 1][i])
    v = [p for row in g for p in row]
    w = nu + 1
    f, uv = [], []
    um = U[:, -1:] / 2
    U = U - um
    for j in range(nv):
        for i in range(nu):
            f.append((j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i))
            uv.append([(U[j, i], V[j, i]), (U[j, i + 1], V[j, i + 1]), (U[j + 1, i + 1], V[j + 1, i + 1]), (U[j + 1, i], V[j + 1, i])])
    if thick:
        p = Part(v, f, uv)
        nrm = vert_normals(p)
        base = len(v)
        v = v + [q - m * thick for q, m in zip(v, nrm)]
        nf = len(f)
        for k in range(nf):
            f.append(tuple(base + i for i in f[k][::-1])); uv.append(uv[k][::-1])
        rim = [j for j in range(w)] + [j * w + nu for j in range(1, nv + 1)] + [nv * w + i for i in range(nu - 1, -1, -1)] + [j * w for j in range(nv - 1, 0, -1)]
        L = 0
        for a, b in zip(rim, rim[1:] + rim[:1]):
            d = np.linalg.norm(np.array(v[a]) - np.array(v[b]))
            f.append((b, a, base + a, base + b)); uv.append([(L + d, 0), (L, 0), (L, thick), (L + d, thick)]); L += d
    return Part(v, f, uv, smooth)


def ico(sub=2):
    import bmesh
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    v = [tuple(x.co) for x in bm.verts]; f = [tuple(x.index for x in q.verts) for q in bm.faces]
    bm.free()
    return v, f


def vnoise(p, seed=0):
    from mathutils import noise
    return noise.noise(Vector((p[0] + seed * 13.7, p[1] - seed * 7.1, p[2] + seed * 3.3)))


def rock(seed, sub=3, cuts=14, rough=.10, squash=(1, 1, 1)):
    """Boulder: a sphere cut by random planes, then worn by noise."""
    r = random.Random(seed)
    v, f = ico(sub)
    planes = []
    for _ in range(cuts):
        n = np.array([r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1)]); n /= np.linalg.norm(n)
        planes.append((n, r.uniform(.62, .92)))
    out = []
    for p in v:
        p = np.array(p)
        for n, d in planes:
            k = p @ n
            if k > d: p = p - n * (k - d) * .92
        m = vnoise(p * 1.7, seed) * .5 + vnoise(p * 4.1, seed + 5) * .28 + vnoise(p * 9, seed + 9) * .14
        p = p * (1 + m * rough * 2)
        out.append(p * np.array(squash))
    return Part(out, f, box_uv(out, f), 38)


def face_normals(p):
    out = []
    for f in p.f:
        a = p.v[list(f)]
        n = np.zeros(3)
        for i in range(1, len(f) - 1): n += np.cross(a[i] - a[0], a[i + 1] - a[0])
        out.append(n)
    return np.array(out) if out else np.zeros((0, 3))


def vert_normals(p):
    n = np.zeros((len(p.v), 3))
    for f, m in zip(p.f, face_normals(p)):
        for i in f: n[i] += m
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


def loop_normals(p):
    """Smooth normals, weighted by face area, that keep edges sharper than p.smooth degrees."""
    if p.n is not None: return [p.n[i] for f in p.f for i in f]
    fn = face_normals(p)
    ln = fn / np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)
    adj = [[] for _ in p.v]
    for k, f in enumerate(p.f):
        for i in f: adj[i].append(k)
    lim = math.cos(p.smooth * D)
    out = []
    for k, f in enumerate(p.f):
        for i in f:
            n = np.zeros(3)
            for j in adj[i]:
                if j == k or ln[j] @ ln[k] >= lim: n += fn[j]
            L = np.linalg.norm(n)
            out.append(n / L if L > 1e-12 else ln[k])
    return out


# ------------------------------------------------------------------ pieces
class Piece:
    """One exported model, built from parts."""

    def __init__(self, name, seed=1):
        self.name = name
        self.r = random.Random(seed)
        self.parts = []  # (part, material, (r, g, b), bone weights or None, casts occlusion)

    def add(self, part, mat, c=1., vary=.07, bone=None, occ=True):
        k = 1 + self.r.uniform(-vary, vary)
        c = (c, c, c) if not hasattr(c, '__len__') else c
        self.parts.append((part, mat, tuple(x * k for x in c), bone, occ))
        return self

    def build(self, ao_dist=1.6, ao_rays=28, ground=True, ao_min=.28, color_fn=None):
        V, F, UV, N, M, C, B = [], [], [], [], [], [], []
        mats, solid_f = {}, []
        for part, mat, c, bone, occ in self.parts:
            o = len(V)
            V.extend(part.v); N.extend(loop_normals(part))
            mi = mats.setdefault(mat, len(mats))
            for f, u in zip(part.f, part.uv):
                g = tuple(i + o for i in f)
                F.append(g); UV.extend(u); M.append(mi)
                if occ: solid_f.append(g)
            C.extend([c] * len(part.v))
            B.extend([bone] * len(part.v))
        V = np.array(V)
        ao = self._occlusion(V, F, N, solid_f, ao_dist, ao_rays, ground)
        col = np.array(C) * (ao_min + (1 - ao_min) * ao)[:, None]
        if color_fn: col = color_fn(V, col)
        me = bpy.data.meshes.new(self.name)
        # Game space (Y up) to Blender space (Z up).
        me.from_pydata([(p[0], -p[2], p[1]) for p in V], [], F)
        uvl = me.uv_layers.new(name='UVMap')
        uvl.data.foreach_set('uv', np.array(UV, np.float32).ravel())
        ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        ca.data.foreach_set('color', np.concatenate([np.clip(col, 0, 1), np.ones((len(V), 1))], 1).astype(np.float32).ravel())
        me.color_attributes.active_color = ca
        me.polygons.foreach_set('material_index', M)
        me.polygons.foreach_set('use_smooth', [True] * len(F))
        for m in mats: me.materials.append(material(m))
        me.normals_split_custom_set([(n[0], -n[2], n[1]) for n in N])
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(ob)
        self.obj, self.V, self.B = ob, V, B
        return ob

    def _occlusion(self, V, F, N, solid, dist, rays, ground):
        if not rays: return np.ones(len(V))
        vn = np.zeros((len(V), 3)); k = 0
        for f in F:
            for i in f: vn[i] += N[k]; k += 1
        vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-9)
        tree = BVHTree.FromPolygons([tuple(p) for p in V], solid) if solid else None
        dirs = []
        for i in range(rays):  # Even, cosine-weighted directions.
            u, a = (i + .5) / rays, i * 2.399963
            dirs.append((math.sqrt(u) * math.cos(a), math.sqrt(u) * math.sin(a), math.sqrt(1 - u)))
        out = np.ones(len(V))
        eps = min(.012, dist * .01)
        for i, (p, n) in enumerate(zip(V, vn)):
            t = np.cross(n, (0, 1, 0) if abs(n[1]) < .9 else (1, 0, 0)); t /= max(np.linalg.norm(t), 1e-9)
            b = np.cross(n, t)
            o = Vector(p + n * eps)
            hit = 0.
            for d in dirs:
                w = t * d[0] + b * d[1] + n * d[2]
                h = 0
                if tree:
                    _, _, _, q = tree.ray_cast(o, Vector(w), dist)
                    if q is not None: h = 1 - .5 * q / dist
                if ground and w[1] < -.02:
                    q = (p[1] + .02) / -w[1]
                    if 0 <= q < dist: h = max(h, (1 - q / dist) * .8)
                hit += h
            out[i] = 1 - hit / rays
        return np.clip(out, 0, 1) ** 1.15

    @property
    def tris(self):
        return sum(len(f) - 2 for p in self.parts for f in p[0].f)


_mats = {}


def material(name):
    if name in _mats: return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_backface_culling = True
    try: m.use_nodes = True
    except Exception: pass
    _mats[name] = m
    return m


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()


def export(path, objects, **kw):
    for o in bpy.context.scene.objects: o.select_set(o in objects)
    opt = dict(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=False,
               export_normals=True, export_texcoords=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False,
               export_materials='EXPORT', export_image_format='NONE', export_animations=False,
               export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
               export_draco_position_quantization=14, export_draco_normal_quantization=9,
               export_draco_texcoord_quantization=12, export_draco_color_quantization=8, export_draco_generic_quantization=10)
    opt.update(kw)
    bpy.ops.export_scene.gltf(**opt)

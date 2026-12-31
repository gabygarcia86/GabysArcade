# Builds the eight jet skis. Every hull is one dense, watertight loft with moulded footwells, engine cover and
# seat pedestal; the other parts sit on that surface, so nothing floats or leaves gaps.
# Coordinates in this file are the game's: x = left, y = up, z = forward. They are turned for Blender at the end.
import bpy, bmesh, math, json, os
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

# nose = share of the length that tapers, rake = how far the keel climbs to the bow tip, style picks the details.
SKIS = {
    'paradise100': dict(len=3.05, width=1.16, deck=.62, rake=.36, nose=.55, seats=2, bars='touring', cowl='round', fins=0, wing=0, vents=0, sponsons=0),
    'waverunner': dict(len=2.95, width=1.08, deck=.58, rake=.42, nose=.45, seats=2, bars='sport', cowl='round', fins=1, wing=0, vents=1, sponsons=0),
    'oceanbeast': dict(len=3.35, width=1.26, deck=.70, rake=.30, nose=.62, seats=3, bars='touring', cowl='angular', fins=0, wing=0, vents=1, sponsons=1),
    'turbosplash': dict(len=3.0, width=1.04, deck=.56, rake=.46, nose=.4, seats=1, bars='race', cowl='angular', fins=1, wing=1, vents=1, sponsons=0),
    'aquaracer': dict(len=3.1, width=1.10, deck=.57, rake=.40, nose=.42, seats=1, bars='race', cowl='round', fins=1, wing=0, vents=1, sponsons=1),
    'stormchaser': dict(len=3.25, width=1.20, deck=.66, rake=.33, nose=.58, seats=2, bars='sport', cowl='angular', fins=1, wing=1, vents=1, sponsons=1),
    'hydrox': dict(len=3.15, width=1.06, deck=.54, rake=.50, nose=.36, seats=1, bars='race', cowl='angular', fins=1, wing=1, vents=1, sponsons=1),
    'ultimatepro': dict(len=3.2, width=1.12, deck=.58, rake=.44, nose=.4, seats=1, bars='race', cowl='round', fins=1, wing=1, vents=1, sponsons=1),
}
KEEL = -.28


def ss(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def bump(x, c, w): return np.exp(-((np.asarray(x, float) - c) / w) ** 2)


class Hull:
    """The shape as a function: point(t, k). t runs from stern (0) to bow (1), k around one side: 0 = keel, 1 = deck centre."""
    def __init__(self, d):
        self.d = d; self.L = d['len']; self.hw = d['width'] / 2
        self.deck = .12 + d['deck'] * .35            # height of the gunwale line, as in the first version of the game
        self.seat = self.deck + .25                   # top of the rider's seat
        self.floor = self.seat - .385                 # footwells
        self.ang = 1.0 if d['cowl'] == 'angular' else 0.0

    def z(self, t): return -self.L / 2 + np.asarray(t) * self.L
    def t(self, z): return (np.asarray(z) + self.L / 2) / self.L

    def half(self, t):
        b = np.clip((t - (1 - self.d['nose'])) / self.d['nose'], 0, 1)
        w = self.hw * (.90 + .10 * ss(0, .16, t)) * np.sqrt(np.clip(1 - b ** (2.35 if self.ang else 2.6), 0, 1)) ** (1.12 if self.ang else 1.0)
        return np.maximum(w, .012)

    def keel(self, t):
        b = np.clip((t - (1 - self.d['nose'] * 1.02)) / (self.d['nose'] * 1.02), 0, 1)
        tip = self.deck - .155 + .115 - .055          # just under the rail at the very front
        return KEEL + (tip - KEEL) * b ** (1.9 + (.5 - self.d['rake']) * 5) + .012 * ss(.1, 0, t)

    def bond(self, t):                                # height of the rubber rail between hull and deck
        b = np.clip((t - .45) / .55, 0, 1)
        return self.deck - .155 + .115 * b ** 1.7

    def gunwale(self, t):
        b = np.clip((t - .5) / .5, 0, 1)
        return self.deck + .045 * np.sin(np.clip(b * 1.25, 0, 1) * math.pi) - .055 * b ** 3 - .03 * ss(.16, 0, t)

    def ridge(self, t):                               # centre line: platform, seat base, console, engine cover, bow
        z = self.z(t); L = self.L; g = self.gunwale(t)
        st = -.38 - .27 * (self.d['seats'] - 1)      # back end of the seat
        seat = self.seat - .085
        y = np.where(True, self.floor + .035, 0.0)
        y = y + (seat - y) * ss(st - .16, st + .02, z)
        cz = .62                                     # console just ahead of the handlebars
        y = y + (self.seat + .085 - y) * ss(.22, cz - .06, z)
        peak = self.seat + .075; bow = g + .012
        f = np.clip((z - cz) / (L / 2 - .02 - cz), 0, 1)
        prof = 1 - f ** (1.25 if self.ang else 1.7)
        y2 = bow + (peak - bow) * prof
        return np.where(z > cz, y2, y)

    def core(self, t):                                # half width of the seat base / engine cover
        z = self.z(t); w = self.half(t)
        seat = .150 + .012 * (self.d['seats'] - 1)
        a = seat + (.335 - seat) * ss(.18, .72, z)
        a = a + (.05) * ss(-.75, -1.3, z)
        return np.minimum(a, np.maximum(w - .055, w * .72))

    def well(self, t):                                # 1 where the footwells are
        z = self.z(t); return ss(-self.L / 2 + .10, -self.L / 2 + .30, z) * ss(.74, .50, z)


def ring(h, t, nk):
    """One side of a cross section, from the keel (first point) up to the centre of the deck (last point).
    Returns points and the kind of surface each one belongs to."""
    w = float(h.half(t)); ky = float(h.keel(t)); by = float(h.bond(t)); gy = float(h.gunwale(t)); ry = float(h.ridge(t)); c = float(h.core(t)); z = float(h.z(t))
    by = max(by, ky + .03); gy = max(gy, by + .03); well = float(h.well(t)); fl = h.floor
    P = []
    def add(x, y, kind): P.append((x, y, kind))
    # Hull: V bottom with two spray rails, a hard chine and flared topsides.
    chx = w * .80; chy = ky + min((by - ky) * .50, .150) * (1 - .15 * ss(.7, 1, t))
    ns = 7
    for i in range(ns):
        f = i / (ns - 1); x = chx * f; y = ky + (chy - ky) * (f ** 1.12)
        add(x, y, 'hull')
        if i in (2, 4): add(x + .014, y - .010 * ss(.98, .8, t), 'hull'); add(x + .018, y + .008, 'hull')
    add(chx + .030 * min(1, w / .3), chy - .004, 'hull'); add(chx + .036 * min(1, w / .3), chy + .014, 'hull')
    x0 = chx + .036 * min(1, w / .3)
    for i in range(1, 5):
        f = i / 4; add(x0 + (w - x0) * (f ** .75), chy + .014 + (by - .022 - chy - .014) * f, 'hull')
    # Rubber rail.
    rb = .017 * min(1, w / .15)
    for a, b in ((.55, -.021), (1, -.012), (1, .012), (.55, .021)): add(w + rb * a, by + b, 'rail')
    # Topsides of the deck, leaning in with a crease.
    inset = .030 + .035 * ss(.5, .95, t)
    cr = .62 if h.ang else .5
    add(w - .004, by + .026, 'deck'); add(w - inset * .15, by + (gy - by) * cr, 'deck')
    add(w - inset * (.62 if h.ang else .5), by + (gy - by) * .86, 'deck'); add(w - inset, gy - .004, 'deck'); add(w - inset - .018, gy + .004, 'deck')
    gx = w - inset - .055 * min(1, w / .3); add(gx, gy + .002, 'deck')
    # Footwell: down the inner wall, across the floor, up the seat base. Ahead of it the same points form the hood.
    ci = min(c, gx - .02)
    def mix(a, b): return (a[0] * (1 - well) + b[0] * well, a[1] * (1 - well) + b[1] * well)
    def hood(f):                                      # rises from the gunwale to the engine cover
        x = gx + (ci - gx) * f; s = f * f * (3 - 2 * f) if not h.ang else f
        return x, gy + (side_y - gy) * s * .55
    side_y = gy + (ry - gy) * .62
    pts = [((gx - .012, gy - .012), 'deck'), ((gx - .022, fl + .055), 'well'), ((gx - .040, fl + .012), 'mat'), ((gx - .062, fl), 'mat')]
    fx0 = gx - .062; fx1 = ci + .040
    for f in (.33, .66): pts.append(((fx0 + (fx1 - fx0) * f, fl), 'mat'))
    pts += [((fx1, fl), 'mat'), ((ci + .018, fl + .014), 'mat'), ((ci + .006, fl + .06), 'well')]
    n = len(pts)
    for i, (p, k) in enumerate(pts):
        q = mix(hood((i + 1) / (n + 1)), p); add(q[0], q[1], k if well > .5 else 'deck')
    # Seat base / engine cover: a rounded, slightly pillowed section.
    top0 = P[-1]; m = 9; pw = (2.6 if h.ang else 2.1) + .5 * well
    ybase = max(top0[1] + .004, min(fl + .10, ry - .03) if well > .5 else top0[1] + .004)
    for i in range(1, m + 1):
        a = i / m * math.pi / 2; cx = abs(math.cos(a)) ** (2 / pw); sy = abs(math.sin(a)) ** (2 / pw)
        add(ci * cx if i < m else 0.0, ybase + (ry - ybase) * sy, 'deck')
    return P


def stations(h, n):
    """Closer together at the bow, where the shape turns fastest."""
    u = np.linspace(0, 1, n); t = u * .80 + .20 * (1 - (1 - u) ** 2.4)
    return np.unique(np.concatenate([[0, .004], t[1:-1], [.985, .994, 1.0]]))


def loft(h, n):
    T = stations(h, n); R = [ring(h, t, 0) for t in T]; k = len(R[0])
    P = np.array([[(p[0], p[1]) for p in r] for r in R]); kinds = [[p[2] for p in r] for r in R]
    return T, P, kinds


# ---------------------------------------------------------------- mesh building in game coordinates
class Part:
    def __init__(s): s.v = []; s.f = []; s.uv = []; s.m = []; s.sharp = []
    def verts(s, pts): i = len(s.v); s.v += [tuple(map(float, p)) for p in pts]; return i
    def face(s, idx, mat, uv=None): s.f.append(tuple(idx)); s.m.append(mat); s.uv.append(uv or [(0, 0)] * len(idx))


MATS = ['paint', 'paint2', 'black', 'mat', 'seat', 'bar', 'grip', 'exhaust', 'metal', 'glass', 'light', 'screen', 'carbon', 'seat2', 'side']


def to_object(name, p, smooth=True, sharp=32, bevel=0, weld=1e-4):
    me = bpy.data.meshes.new(name)
    me.from_pydata([(x, -z, y) for x, y, z in p.v], [], p.f)
    for m in MATS: me.materials.append(material(m))
    uv = me.uv_layers.new(name='UVMap'); li = 0
    me.polygons.foreach_set('material_index', [MATS.index(m) for m in p.m])
    uv.data.foreach_set('uv', [c for f in p.uv for q in f for c in q])
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    bm = bmesh.new(); bm.from_mesh(me)
    if weld: bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=weld)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(40)]
        bmesh.ops.bevel(bm, geom=es, offset=bevel, segments=2, profile=.6, affect='EDGES', clamp_overlap=True)
    for f in bm.faces: f.smooth = smooth
    lim = math.radians(sharp)
    for e in bm.edges:
        e.smooth = not (len(e.link_faces) == 2 and e.calc_face_angle(0) > lim)
    bm.to_mesh(me); bm.free()
    return ob


def material(n):
    m = bpy.data.materials.get(n)
    if m: return m
    cols = dict(paint=(.8, .82, .85), paint2=(.02, .35, .55), side=(.02, .35, .55), black=(.02, .02, .025), mat=(.05, .055, .065), seat=(.03, .035, .045), seat2=(.02, .35, .55), bar=(.05, .05, .06), grip=(.015, .015, .015),
                exhaust=(.8, .8, .82), metal=(.6, .62, .65), glass=(.03, .05, .07), light=(1, .95, .8), screen=(.02, .06, .09), carbon=(.03, .03, .035))
    m = bpy.data.materials.new(n)
    try: m.use_nodes = True
    except Exception: pass
    b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*cols[n], 1)
    b.inputs['Roughness'].default_value = dict(paint=.2, paint2=.2, side=.2, exhaust=.12, metal=.25, glass=.05, screen=.1).get(n, .6)
    b.inputs['Metallic'].default_value = dict(exhaust=1, metal=1).get(n, 0)
    # Shows the baked shading in previews.
    vc = m.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'; mx = m.node_tree.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'
    mx.inputs[0].default_value = 1
    cs = [i for i in mx.inputs if i.type == 'RGBA']; cs[0].default_value = (*cols[n], 1); m.node_tree.links.new(vc.outputs[0], cs[1])
    m.node_tree.links.new([o for o in mx.outputs if o.type == 'RGBA'][0], b.inputs['Base Color'])
    return m


def tube(p, pts, r, mat, k=10, caps=True, up=(0, 1, 0), uvs=1.0):
    pts = [Vector(q) for q in pts]; n = len(pts); rs = r if hasattr(r, '__len__') else [r] * n; rings = []; dist = 0
    pu = None
    for i, q in enumerate(pts):
        d = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
        u = pu - d * pu.dot(d) if pu else Vector(up) - d * Vector(up).dot(d)
        if u.length < .05: u = Vector((1, 0, 0)) - d * d.x
        u.normalize(); pu = u; s = d.cross(u); rr = rs[i] if hasattr(rs[i], '__len__') else (rs[i], rs[i])
        a = [q + s * (math.cos(2 * math.pi * j / k) * rr[0]) + u * (math.sin(2 * math.pi * j / k) * rr[1]) for j in range(k)]
        if i: dist += (q - pts[i - 1]).length
        rings.append((p.verts(a), dist))
    for i in range(n - 1):
        a, da = rings[i]; b, db = rings[i + 1]
        for j in range(k):
            j2 = (j + 1) % k
            p.face((a + j, a + j2, b + j2, b + j), mat, [(j / k * uvs, da * 4), ((j + 1) / k * uvs, da * 4), ((j + 1) / k * uvs, db * 4), (j / k * uvs, db * 4)])
    if caps: p.face([rings[0][0] + j for j in range(k)][::-1], mat); p.face([rings[-1][0] + j for j in range(k)], mat)


def lathe(p, axis_o, axis_d, prof, mat, k=20, up=(0, 1, 0)):
    """prof: list of (distance along the axis, radius[, material])"""
    o = Vector(axis_o); d = Vector(axis_d).normalized(); u = (Vector(up) - d * Vector(up).dot(d)).normalized(); s = d.cross(u); prev = None
    for q in prof:
        i = p.verts([o + d * q[0] + (s * math.cos(2 * math.pi * j / k) + u * math.sin(2 * math.pi * j / k)) * q[1] for j in range(k)])
        if prev is not None:
            for j in range(k): p.face((prev + j, prev + (j + 1) % k, i + (j + 1) % k, i + j), q[2] if len(q) > 2 else mat)
        prev = i


def box(p, c, size, mat, rot=None, taper=(1, 1)):
    c = Vector(c); sx, sy, sz = (a / 2 for a in size); R = rot or Matrix.Identity(3)
    q = [(-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1), (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)]
    pts = [c + R @ Vector((x * sx * (taper[0] if z > 0 else 1), y * sy * (taper[1] if z > 0 else 1), z * sz)) for x, y, z in q]
    i = p.verts(pts)
    for f in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (1, 2, 6, 5), (0, 4, 7, 3)): p.face([i + a for a in f], mat, [(0, 0), (1, 0), (1, 1), (0, 1)])


def rx(a): return Matrix.Rotation(a, 3, 'X')
def ry(a): return Matrix.Rotation(a, 3, 'Y')
def rz(a): return Matrix.Rotation(a, 3, 'Z')


# ---------------------------------------------------------------- the parts
def livery_v(kinds_row, arc, side):
    """Texture row for the paint: 0.5 is the centre of the deck, 0 / 1 the rubber rail on the left / right."""
    return .5 - .5 * arc if side > 0 else .5 + .5 * arc


def hull_part(h, n):
    T, P, K = loft(h, n); p = Part(); k = P.shape[1]
    iR = next(i for i in range(k) if K[len(T) // 2][i] == 'rail'); jD = max(i for i in range(k) if K[len(T) // 2][i] == 'rail') + 1
    # Distance along each section from the deck centre to the rail, as a share: the livery's v coordinate.
    arc = np.zeros((len(T), k))
    for s in range(len(T)):
        d = np.linalg.norm(np.diff(P[s], axis=0), axis=1); acc = np.concatenate([[0], np.cumsum(d)]); a = acc[-1] - acc; arc[s] = np.clip(a / max(a[jD], 1e-6), 0, 1)
    # Even out v along the length so the graphics do not wobble at the footwells.
    ref = np.linspace(1, 0, k - jD); 
    idx = np.zeros((len(T), 2 * k - 1), int)
    for s, t in enumerate(T):
        z = float(h.z(t)); L = [(P[s][i][0], P[s][i][1], z) for i in range(k)]; Rr = [(-x, y, z) for x, y, z in L[1:-1]][::-1]
        i0 = p.verts(L + Rr)
        idx[s] = list(range(i0, i0 + k)) + list(range(i0 + k, i0 + 2 * k - 2)) + [i0]
    m = 2 * k - 2
    def vv(s, j):
        if j < k: return livery_v(None, arc[s][j], 1)
        return livery_v(None, arc[s][m - j], -1)
    def hy(s, j):
        jj = j if j < k else m - j
        return P[s][jj][1]
    for s in range(len(T) - 1):
        for j in range(m):
            jj = j if j < k - 1 else m - 1 - j
            kind = [K[s][jj], K[s][jj + 1]] if K[s].count('mat') else [K[s + 1][jj], K[s + 1][jj + 1]]
            if jj < iR - 5: mt = 'paint2'
            elif jj < iR: mt = 'side'
            elif jj < jD: mt = 'black'
            elif 'mat' in kind and h.well(T[s]) > .5 and h.well(T[s + 1]) > .5: mt = 'mat'
            else: mt = 'paint'
            a, b, c, d = idx[s][j], idx[s][j + 1], idx[s + 1][j + 1], idx[s + 1][j]
            if mt == 'mat': uv = [(p.v[q][0] * 5, p.v[q][2] * 5) for q in (a, b, c, d)]
            elif mt == 'side':
                # The flat side of the hull, for the name and number: u from stern to bow, v from the chine to the rail.
                half_ = .5 if j < k - 1 else 0.0
                g = lambda q, jq: (T[q], half_ + .5 * ((jq if j < k - 1 else m - jq) - (iR - 5)) / 5)
                uv = [g(s, j), g(s, j + 1), g(s + 1, j + 1), g(s + 1, j)]
            elif mt == 'paint2': uv = [(T[s], hy(s, j)), (T[s], hy(s, j + 1)), (T[s + 1], hy(s + 1, j + 1)), (T[s + 1], hy(s + 1, j))]
            else: uv = [(T[s], vv(s, j)), (T[s], vv(s, j + 1)), (T[s + 1], vv(s + 1, j + 1)), (T[s + 1], vv(s + 1, j))]
            p.face((a, b, c, d), mt, uv)
    # Transom and the tip of the bow.
    p.face([idx[0][j] for j in range(m)], 'paint2', [(P[0][j if j < k else m - j][0] * (1 if j < k else -1), P[0][j if j < k else m - j][1]) for j in range(m)])
    p.face([idx[-1][j] for j in range(m)][::-1], 'black')
    return p


def seat_part(h):
    """A stepped, stitched seat that follows the ridge of the deck."""
    p = Part(); d = h.d; L = h.L; back = -.38 - .27 * (d['seats'] - 1); front = .30
    N = 40; M = 19; w0 = .158 + .012 * (d['seats'] - 1)
    zs = np.linspace(back, front, N)
    def top(z):
        y = h.seat - .006 + .035 * ss(.05, front, z)
        if d['seats'] >= 2: y += .055 * ss(-.34, -.44, z)
        if d['seats'] >= 3: y += .035 * ss(-.62, -.70, z)
        if d['seats'] == 1: y += .070 * ss(-.24, -.40, z)
        y -= .020 * bump(z, -.12, .16)
        return y - .05 * ss(back + .10, back, z) ** 2 - .045 * ss(front - .08, front, z) ** 2
    def half(z): return (w0 - .035 * ss(-.05, front, z) + .018 * bump(z, -.35 if d['seats'] > 1 else -.2, .16)) * (1 - .22 * ss(back + .09, back, z) ** 2 - .15 * ss(front - .06, front, z) ** 2)
    rows = []
    for z in zs:
        t = float(h.t(z)); base = float(h.ridge(t)); y1 = float(top(z)); y0 = min(base - .095, y1 - .12); w = float(half(z)); row = []
        for j in range(M):
            a = math.pi * j / (M - 1); c, s = math.cos(a), math.sin(a)
            x = w * math.copysign(abs(c) ** .62, c); y = y0 + (y1 - y0) * abs(s) ** .50
            # Grooves: piping where the top meets the sides, stitched channels across the top.
            u = abs(c)
            y -= .0055 * float(bump(u, .80, .035)) 
            if u < .72:
                g = max(float(bump((z - back) % .115, .0575, .006)), 0) * (1 if d['cowl'] == 'round' else .0)
                if d['cowl'] == 'angular': g = float(bump((z - back + abs(x) * .7) % .105, .052, .006))
                y -= .006 * g
            row.append((x, y, float(z)))
        rows.append(p.verts(row))
    for i in range(N - 1):
        for j in range(M - 1):
            u = abs(math.cos(math.pi * (j + .5) / (M - 1)))
            mt = 'seat2' if .80 < u < .93 and d['bars'] != 'touring' else 'seat'
            q = (rows[i] + j, rows[i + 1] + j, rows[i + 1] + j + 1, rows[i] + j + 1)
            p.face(q, mt, [(p.v[a][0] * 4 + (p.v[a][1]) * 4 * u, p.v[a][2] * 4) for a in q])
    p.face([rows[0] + j for j in range(M)], 'seat'); p.face([rows[-1] + j for j in range(M)][::-1], 'seat')
    h.seat_back = back; h.seat_top_back = float(top(back + .12))
    return p


def surf(tree, x, z, y=2.0):
    """Height of the deck at a point, with its normal (game axes)."""
    loc, no, _, _ = tree.ray_cast(Vector((x, -z, y)), Vector((0, 0, -1)))
    if loc is None: return None
    return Vector((loc.x, loc.z, -loc.y)), Vector((no.x, no.z, -no.y))


def plate(p, tree, outline, lift, thick, mat, bev=.006, rings=3, uv=True, mirror=True):
    """A moulded panel that follows the deck: outline is a list of (x, z) on the left side."""
    for sd in ((1, -1) if mirror else (1,)):
        c = np.mean(outline, 0); R = []
        for r in range(rings + 1):
            f = (1, .955, .93, .55, .04)[r] if rings == 4 else (1, .94, .5, .04)[r]; row = []
            for x, z in outline:
                q = c + (np.array([x, z]) - c) * f; s = surf(tree, q[0], q[1])
                if s is None: s = (Vector((q[0], 0, q[1])), Vector((0, 1, 0)))
                e = lift + (thick if r else 0) * (1 if r > 1 else .8); a = s[0] + s[1] * (e if r else -.012); row.append((a.x * sd, a.y, a.z))
            R.append(p.verts(row))
        n = len(outline)
        for r in range(rings):
            for j in range(n):
                q = [R[r] + j, R[r] + (j + 1) % n, R[r + 1] + (j + 1) % n, R[r + 1] + j]
                p.face(q if sd > 0 else q[::-1], mat, [(p.v[a][2] * .5 + .5, abs(p.v[a][0])) for a in (q if sd > 0 else q[::-1])])
        q = [R[-1] + j for j in range(n)]; p.face(q if sd > 0 else q[::-1], mat, [(p.v[a][2] * .5 + .5, abs(p.v[a][0])) for a in (q if sd > 0 else q[::-1])])


def fittings(h, tree):
    p = Part(); d = h.d; L = h.L; ang = h.ang
    zb = L / 2
    # Side fairings in the second colour, swept along the engine cover.
    if ang: o = [(.13, .60), (.28, .56), (.305, .74), (.265, 1.02), (.13, 1.24), (.085, 1.18), (.12, .95), (.10, .76)]
    else: o = [(.12, .64), (.23, .56), (.295, .63), (.305, .80), (.265, 1.00), (.19, 1.18), (.10, 1.25), (.075, 1.17), (.135, .98), (.145, .80)]
    k = (zb - (.50 if ang else .47)) / 1.24
    o = [(x, .52 + (z - .52) * (k * 1.24 - .52) / (1.24 - .52)) for x, z in o]
    # Round the outline off.
    q = np.array(o)
    for _ in range(2): q = np.concatenate([np.stack([q * .75 + np.roll(q, -1, 0) * .25, q * .25 + np.roll(q, -1, 0) * .75], 1).reshape(-1, 2)])
    plate(p, tree, [tuple(a) for a in q], .002, .012, 'paint2')
    # Headlights let into the front of the cover.
    lz = zb - (.40 if ang else .385); wk = min(1.0, float(h.half(float(h.t(lz - .04)))) / .40)
    ol = [(.045, lz + .085), (.085, lz + .080), (.215, lz - .035), (.250, lz - .115), (.150, lz - .055), (.055, lz + .035)] if ang else [(.060, lz + .075), (.110, lz + .070), (.190, lz + .015), (.235, lz - .065), (.225, lz - .100), (.150, lz - .055), (.070, lz + .015)]
    ol = [(x * wk, z) for x, z in ol]
    q = np.array(ol)
    for _ in range(2): q = np.stack([q * .75 + np.roll(q, -1, 0) * .25, q * .25 + np.roll(q, -1, 0) * .75], 1).reshape(-1, 2)
    c = q.mean(0)
    plate(p, tree, [tuple(c + (a - c) * 1.18) for a in q], .002, .010, 'black'); plate(p, tree, [tuple(a) for a in q], .010, .005, 'glass')
    # Inside the lens: a round main beam and an LED strip toward the outer corner.
    x0, x1 = q[:, 0].min(), q[:, 0].max(); low = []
    for f in np.linspace(.50, .90, 7):
        x_ = x0 + (x1 - x0) * f; zz_ = [a[1] + (b_[1] - a[1]) * (x_ - a[0]) / (b_[0] - a[0]) for a, b_ in zip(q, np.roll(q, -1, 0)) if (a[0] - x_) * (b_[0] - x_) < 0]
        if len(zz_) >= 2: low.append((x_, (min(zz_) + max(zz_)) / 2))
    for sd in (1, -1):
        g = []
        for a_ in low:
            x_, z_ = a_; sf = surf(tree, x_, z_); g.append(((sf[0].x + sf[1].x * .0155) * sd, sf[0].y + sf[1].y * .0155, sf[0].z + sf[1].z * .0155))
        tube(p, smooth_line(g, 2), .0042, 'light', 6)
        m_ = c + (np.array([-.028, .018]) if not ang else np.array([-.034, .030])) * wk; sf = surf(tree, m_[0], m_[1]); no = Vector((sf[1].x * sd, sf[1].y, sf[1].z)); o_ = Vector((sf[0].x * sd, sf[0].y, sf[0].z)) + no * .008
        lathe(p, o_, no, [(0, .017, 'metal'), (.010, .017, 'metal'), (.0105, .0135, 'light'), (.012, .001, 'light')], 'light', 14)
    # Air intakes.
    if d['vents']:
        for i in range(3):
            z0 = .60 + i * .095; x0 = .20 + .012 * i
            q = [(x0 - .055, z0 + .05), (x0 + .035, z0 + .005), (x0 + .045, z0 + .028), (x0 - .045, z0 + .073)]
            plate(p, tree, q, .013, .009, 'black')
    # Windshield and instrument hood.
    cz = .585; s = surf(tree, 0, cz)[0]; N = 15; rows = []
    tall = {'touring': .17, 'sport': .125, 'race': .085}[d['bars']]; wd = {'touring': .235, 'sport': .21, 'race': .19}[d['bars']]
    for i in range(6):
        f = i / 5; row = []
        for j in range(N):
            a = (j / (N - 1) * 2 - 1); x = a * wd * (1 - .28 * f); z = cz + .125 - .22 * f * (tall / .13) ** .5 - .13 * abs(a) ** 2.2; sf = surf(tree, x, cz + .125 - .13 * abs(a) ** 2.2)
            y0 = sf[0].y if sf else s.y; row.append((x, y0 - .012 + (tall * (1 - .35 * abs(a) ** 2.5)) * f ** .85, z))
        rows.append(p.verts(row))
    for i in range(5):
        for j in range(N - 1): p.face((rows[i] + j, rows[i] + j + 1, rows[i + 1] + j + 1, rows[i + 1] + j), 'glass')
    tube(p, [Vector(p.v[rows[5] + j]) for j in range(N)], .0045, 'black', 6)
    # Mirrors on short arms.
    if d['bars'] != 'race':
        for sd in (1, -1):
            a = surf(tree, .235, .66)[0]; b = a + Vector((.10, .115, -.02)); tube(p, [(a.x * sd, a.y - .01, a.z), ((a.x + .05) * sd, a.y + .045, a.z), (b.x * sd, b.y, b.z)], [(.016, .010), (.012, .009), (.010, .009)], 'black', 8)
            m = []; 
            for r, (sc, dz, mt) in enumerate(((.55, .045, 'paint'), (.92, .028, 'paint'), (1, .006, 'paint'), (.94, -.004, 'black'), (.86, .002, 'metal'))):
                row = [];
                for j in range(16):
                    t = 2 * math.pi * j / 16; x = abs(math.cos(t)) ** .7 * math.copysign(1, math.cos(t)); y = abs(math.sin(t)) ** .7 * math.copysign(1, math.sin(t)); row.append(((b.x + .035 + x * .072 * sc + y * .012) * sd, b.y + .02 + y * .040 * sc, b.z + dz))
                m.append((p.verts(row), mt))
            for r in range(4):
                for j in range(16): q = [m[r][0] + j, m[r][0] + (j + 1) % 16, m[r + 1][0] + (j + 1) % 16, m[r + 1][0] + j]; p.face(q, m[r + 1][1])
            p.face([m[0][0] + j for j in range(16)], 'paint'); p.face([m[4][0] + j for j in range(16)], 'metal')
    # Bow: rubber bumper with a tow eye and grab handle.
    bz = zb - .035; by = float(h.bond(.985)); tube(p, [(x, by - .012 - 2.0 * x * x * .2, bz + .032 - 3.2 * x * x) for x in np.linspace(-.14, .14, 13)], [(.024, .017)] * 13, 'black', 10)
    s = surf(tree, 0, zb - .20)[0]
    tube(p, [s + Vector((0, -.01, .055)), s + Vector((0, .030, .042)), s + Vector((0, .030, -.042)), s + Vector((0, -.01, -.055))], .0085, 'metal', 8)
    # Stern: boarding platform, step, pump, steering nozzle, reverse bucket, exhaust, drain plugs, tow hook.
    zs = -zb; fl = h.floor
    w = h.hw * .80; yb = float(h.bond(0))
    tube(p, [(x, yb + .02 - .02 * (x / w) ** 2, zs - .055 + .055 * (abs(x) / w) ** 2.4) for x in np.linspace(-w, w, 19)], [(.055, .022)] * 19, 'black', 12, up=(0, 1, 0))
    tube(p, [(-.17, yb - .05, zs - .01), (-.17, yb - .17, zs - .06), (-.14, yb - .20, zs - .075), (.14, yb - .20, zs - .075), (.17, yb - .17, zs - .06), (.17, yb - .05, zs - .01)], .011, 'metal', 8)
    ny = KEEL + .14
    lathe(p, (0, ny, zs + .02), (0, 0, -1), [(0, .150, 'black'), (.012, .150, 'black'), (.016, .132, 'black'), (.018, .125, 'metal'), (.10, .118, 'metal'), (.11, .124, 'metal'), (.122, .124, 'metal'), (.128, .108, 'metal')], 'metal', 24)
    lathe(p, (0, ny, zs - .10), (0, 0, -1), [(0, .112, 'exhaust'), (.03, .112, 'exhaust'), (.05, .100, 'exhaust'), (.16, .080, 'exhaust'), (.168, .084, 'exhaust'), (.18, .084, 'exhaust'), (.181, .070, 'black'), (.06, .066, 'black'), (.055, .001, 'black')], 'exhaust', 24)
    tube(p, [(.145, ny + .06, zs), (.150, ny + .075, zs - .10), (.115, ny + .11, zs - .20)], .011, 'black', 8); tube(p, [(-.145, ny + .06, zs), (-.150, ny + .075, zs - .10), (-.115, ny + .11, zs - .20)], .011, 'black', 8)
    for i in range(7):                                # reverse bucket, raised
        a0 = math.radians(18 + i * 20.5); a1 = math.radians(18 + (i + 1) * 20.5); r = .128
        q = p.verts([(math.cos(a0) * r, ny + .015 + math.sin(a0) * r, zs - .13), (math.cos(a1) * r, ny + .015 + math.sin(a1) * r, zs - .13), (math.cos(a1) * r * .96, ny + .035 + math.sin(a1) * r, zs - .235), (math.cos(a0) * r * .96, ny + .035 + math.sin(a0) * r, zs - .235)]); p.face((q, q + 1, q + 2, q + 3), 'black')
        q = p.verts([(math.cos(a0) * (r + .009), ny + .015 + math.sin(a0) * (r + .009), zs - .13), (math.cos(a1) * (r + .009), ny + .015 + math.sin(a1) * (r + .009), zs - .13), (math.cos(a1) * (r + .009) * .96, ny + .035 + math.sin(a1) * (r + .009), zs - .235), (math.cos(a0) * (r + .009) * .96, ny + .035 + math.sin(a0) * (r + .009), zs - .235)]); p.face((q + 3, q + 2, q + 1, q), 'black')
    ex = d['width'] * .27; ey = KEEL + .30
    for sd in ((1, -1) if d['bars'] == 'race' or d['seats'] == 3 else (1,)):
        lathe(p, (ex * sd, ey, zs + .04), (0, -.10, -1), [(0, .058, 'black'), (.044, .062, 'black'), (.047, .050, 'exhaust'), (.13, .050, 'exhaust'), (.138, .054, 'exhaust'), (.150, .054, 'exhaust'), (.152, .043, 'exhaust'), (.06, .041, 'black'), (.055, .001, 'black')], 'exhaust', 20)
    s = surf(tree, 0, zs + .14)
    if s: tube(p, [s[0] + Vector((-.045, -.01, 0)), s[0] + Vector((-.045, .035, 0)), s[0] + Vector((0, .052, 0)), s[0] + Vector((.045, .035, 0)), s[0] + Vector((.045, -.01, 0))], .009, 'metal', 8)
    # Grab rail behind the seat.
    zz = h.seat_back - .015; yy = h.seat_top_back - .055
    if d['seats'] >= 2: tube(p, [(-.150, yy - .05, zz + .12), (-.155, yy - .015, zz + .02), (-.11, yy + .005, zz - .055), (0, yy + .012, zz - .078), (.11, yy + .005, zz - .055), (.155, yy - .015, zz + .02), (.150, yy - .05, zz + .12)], [(.013, .010)] * 7, 'black', 10)
    return p


def extras(h, tree):
    p = Part(); d = h.d; L = h.L; zb = L / 2; w = h.hw
    if d['sponsons']:
        for sd in (1, -1):
            row = []
            for i in range(11):
                f = i / 10; z = -zb + .10 + f * .62; hh = .052 * math.sin(math.pi * min(1, f * 1.15 + .02) ** .6 * .98) + .008; t = float(h.t(z)); ww = float(h.half(t)); ya = -.035 + .05 * f ** 2
                a = [(ww - .035, ya + hh * .6, z), (ww + .012, ya + hh, z), (ww + .036, ya + hh * .4, z), (ww + .040, ya - hh, z), (ww + .022, ya - hh * 1.7, z), (ww - .035, ya - hh * .7, z)]
                row.append(p.verts([(x * sd, y, zz) for x, y, zz in a]))
            for i in range(10):
                for j in range(6): q = [row[i] + j, row[i] + (j + 1) % 6, row[i + 1] + (j + 1) % 6, row[i + 1] + j]; p.face(q, 'carbon' if j in (3, 4) else 'paint2')
            p.face([row[0] + j for j in range(6)], 'paint2'); p.face([row[-1] + j for j in range(6)], 'paint2')
    if d['fins']:
        for sd in (1, -1):
            z0 = -zb + .40; base = surf(tree, w - .085, z0)[0]; n = 9; A = []; B = []
            for i in range(n):
                f = i / (n - 1); z = z0 - .20 + .42 * f; s = surf(tree, w - .085, z)[0]; hh = .155 * (1 - f) ** .8 + .01; lean = .035
                A.append([(w - .098, s.y - .015, z), (w - .074, s.y - .015, z)]); B.append([(w - .092 + lean * hh / .16, s.y + hh, z - .075 * (1 - f)), (w - .082 + lean * hh / .16, s.y + hh, z - .075 * (1 - f))])
            rows = [p.verts([(q[0] * sd, q[1], q[2]) for q in (A[i][0], B[i][0], B[i][1], A[i][1])]) for i in range(n)]
            for i in range(n - 1):
                for j in range(3): p.face((rows[i] + j, rows[i] + j + 1, rows[i + 1] + j + 1, rows[i + 1] + j), 'paint2')
            p.face([rows[0] + j for j in range(4)], 'paint2'); p.face([rows[-1] + j for j in range(4)], 'paint2')
    if d['wing']:
        zc = -zb + .17; yc = h.seat + .07; hs = w * .84; n = 21; rows = []
        foil = [(.5, 0), (.36, .012), (.10, .020), (-.20, .016), (-.5, .003), (-.5, -.003), (-.15, -.004), (.25, -.008), (.46, -.007)]
        for i in range(n):
            a = i / (n - 1) * 2 - 1; ch = .19 * (1 - .28 * abs(a) ** 2.5); rows.append(p.verts([(a * hs, yc - .045 * a * a + y - z * .10 * ch / .19 * 0 + (-.16 * (-z)) * ch * -.6, zc - .05 * a * a + z * ch) for z, y in foil]))
        m = len(foil)
        for i in range(n - 1):
            for j in range(m): p.face((rows[i] + j, rows[i] + (j + 1) % m, rows[i + 1] + (j + 1) % m, rows[i + 1] + j), 'paint2' if h.ang else 'carbon')
        p.face([rows[0] + j for j in range(m)], 'carbon'); p.face([rows[-1] + j for j in range(m)], 'carbon')
        for sd in (1, -1):
            x = hs; box(p, (x * sd, yc - .045, zc - .05), (.010, .105, .215), 'paint2', rz(-.12 * sd))
            s = surf(tree, w * .52, zc + .02)[0]; y0 = s.y - .02; y1 = yc - .016
            r = [p.verts([((w * .52 + dx) * sd, y, zc + z) for dx, z in ((-.011, -.05 - .02 * f), (.011, -.05 - .02 * f), (.011, .055 - .04 * f), (-.011, .055 - .04 * f))]) for f, y in ((0, y0), (.5, (y0 + y1) / 2), (1, y1))]
            for a, b in zip(r, r[1:]):
                for j in range(4): p.face((a + j, a + (j + 1) % 4, b + (j + 1) % 4, b + j), 'carbon')
    return p


def bars_part(h):
    """Built around the steering axis. The grips are where the rider's hands are modelled (see rider_body.py)."""
    p = Part(); d = h.d; gx, gy, gz = .33, .27, .55; py, pz = .10, .47      # pivot, measured from the seat top
    y = gy - py; z = gz - pz - .15; dy, dz = y, z
    G = lambda x, a=0.0, b=0.0: (x, dy + a, dz + b)
    end = {'race': .42, 'sport': .405, 'touring': .40}[d['bars']]
    bend = .035 if d['bars'] == 'race' else .02
    # Column shroud and clamp.
    tube(p, [(0, -.10, .10), (0, -.02, .055), (0, .06, .0), (0, dy - .035, dz + .055)], [(.105, .10), (.085, .075), (.062, .055), (.055, .040)], 'black', 16)
    bar = [(-end, dy, dz), (-.215, dy, dz), (-.15, dy - .012, dz + bend), (-.085, dy - .005, dz + .055), (.085, dy - .005, dz + .055), (.15, dy - .012, dz + bend), (.215, dy, dz), (end, dy, dz)]
    tube(p, [Vector(a) for a in smooth_line(bar, 3)], .0135, 'bar', 12)
    if d['bars'] != 'touring': tube(p, [(-.150, dy + .012, dz + .035), (-.10, dy + .040, dz + .045), (.10, dy + .040, dz + .045), (.150, dy + .012, dz + .035)], .009, 'bar', 8)
    for sd in (1, -1):
        prof = [(0, .022, 'black'), (.006, .024, 'black'), (.010, .0185, 'grip')]
        for i in range(12): a = .012 + i * .0098; prof += [(a, .0168, 'grip'), (a + .002, .0186, 'grip'), (a + .0068, .0186, 'grip'), (a + .0085, .0168, 'grip')]
        prof += [(.133, .0168, 'grip'), (.134, .0215, 'black'), (.143, .0215, 'black'), (.146, .012, 'black'), (.147, .001, 'black')]
        lathe(p, ((end - .146) * sd, dy, dz), (sd, 0, 0), prof, 'grip', 14)
        # Lever housing and lever.
        box(p, ((end - .172) * sd, dy + .002, dz + .012), (.042, .040, .052), 'black', None, (.8, .8))
        tube(p, smooth_line([((end - .180) * sd, dy - .004, dz + .040), ((end - .150) * sd, dy - .010, dz + .066), ((end - .08) * sd, dy - .012, dz + .070), ((end - .03) * sd, dy - .012, dz + .060)], 3), [(.0062, .0042)] * 10, 'metal', 8)
        # Cables down to the column.
        tube(p, smooth_line([((end - .185) * sd, dy - .002, dz + .034), ((end - .26) * sd, dy + .008, dz + .115), (.07 * sd, dy - .05, dz + .13), (.030 * sd, dy - .13, dz + .12)], 3), .0042, 'black', 6)
    # Pad and display.
    box(p, (0, dy + .012, dz + .048), (.150, .048, .062), 'black', rx(-.55), (.9, .85))
    box(p, (0, dy + .036, dz + .026), (.104, .006, .042), 'screen', rx(-.55))
    # Safety lanyard: a coiled cord in the accent colour.
    c = []
    for i in range(46): a = i * .72; f = i / 45; c.append((-.115 - .02 * f + math.cos(a) * .008, dy - .015 - .075 * f + math.sin(a) * .008, dz + .02 - .05 * f))
    tube(p, c, .0026, 'paint2', 5)
    return p, (0, h.seat + py, pz - .15)


def smooth_line(pts, sub):
    """Catmull-Rom through the points."""
    P = [Vector(a) for a in pts]; out = []; n = len(P)
    for i in range(n - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, n - 1)]
        for k in range(sub): t = k / sub; out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [P[-1]]


def gauge(h, tree):
    """Dashboard under the windshield."""
    p = Part(); s = surf(tree, 0, .54)[0]
    box(p, (0, s.y + .012, .545), (.165, .035, .085), 'black', rx(-.5), (.85, .8)); box(p, (0, s.y + .032, .537), (.118, .004, .055), 'screen', rx(-.5))
    return p


# ---------------------------------------------------------------- finishing
def bake_ao(ob, tree, dist=.42, rays=40, lo=.30, skip=()):
    me = ob.data; n = len(me.vertices); co = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    no = np.empty(n * 3, np.float32); me.vertices.foreach_get('normal', no); no = no.reshape(-1, 3)
    M = ob.matrix_world; rng = np.random.default_rng(1); D = rng.normal(size=(rays, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); col = np.ones((n, 4), np.float32)
    for i in range(n):
        q = M @ Vector(co[i]) + Vector(no[i]) * .004; hit = tot = 0.0
        for r in D:
            c = float(r @ no[i]); v = r if c > 0 else r - 2 * c * no[i]; c = abs(c); tot += c; h = tree.ray_cast(q, Vector(v), dist)
            if h[0] is not None: hit += c * (1 - h[3] / dist) ** .7
        a = 1 - hit / tot; col[i, :3] = lo + (1 - lo) * min(1, a * 1.06)
    at = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', col.ravel()); me.color_attributes.active_color = at
    me.color_attributes.render_color_index = me.color_attributes.active_color_index


def world_tree(obs):
    V = []; F = []
    for o in obs:
        b = len(V); V += [o.matrix_world @ v.co for v in o.data.vertices]; F += [[b + i for i in q.vertices] for q in o.data.polygons]
    return BVHTree.FromPolygons(V, F)


def join(obs, name):
    with bpy.context.temp_override(active_object=obs[0], object=obs[0], selected_objects=obs, selected_editable_objects=obs): bpy.ops.object.join()
    obs[0].name = name; obs[0].data.name = name; return obs[0]


def tris(o): return sum(q.loop_total - 2 for q in o.data.polygons)


def build(sid, stations_n=64):
    h = Hull(SKIS[sid]); seat = seat_part(h)
    hull = to_object('hull', hull_part(h, stations_n), sharp=27)
    bpy.context.view_layer.update()
    tree = world_tree([hull])
    obs = [hull, to_object('seat', seat, sharp=50), to_object('fit', fittings(h, tree), sharp=35, bevel=0), to_object('ex', extras(h, tree), sharp=38, bevel=.003), to_object('dash', gauge(h, tree), sharp=30, bevel=.004)]
    bp, piv = bars_part(h); bars = to_object('bars', bp, sharp=40)
    bars.location = (piv[0], -piv[2], piv[1]); bpy.context.view_layer.update()
    full = world_tree(obs + [bars])
    for o in obs + [bars]: bake_ao(o, full)
    body = join(obs, sid + '_body'); bars.name = sid + '_bars'; bars.data.name = bars.name
    info = dict(seat=h.seat, floor=h.floor, pivot=piv, grip=(.33, h.seat + .27, .55 - .15), deck=h.deck)
    return body, bars, info


# ---------------------------------------------------------------- export
FAR_SKIP = ('metal',)


def far_version(ob, target):
    o = ob.copy(); o.data = ob.data.copy(); bpy.context.scene.collection.objects.link(o)
    bm = bmesh.new(); bm.from_mesh(o.data)
    # Tiny loose pieces (cables, screws) cannot be seen from a distance.
    seen = set(); dead = []
    for f in bm.faces:
        if f in seen: continue
        st = [f]; seen.add(f); isl = []
        while st:
            x = st.pop(); isl.append(x)
            for e in x.edges:
                for y in e.link_faces:
                    if y not in seen: seen.add(y); st.append(y)
        vs = {v for x in isl for v in x.verts}; c = [v.co for v in vs]; sz = [max(q[i] for q in c) - min(q[i] for q in c) for i in range(3)]
        if sorted(sz)[1] < .035 or max(sz) < .06: dead += isl
    bmesh.ops.delete(bm, geom=dead, context='FACES'); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(o.data); bm.free()
    n = tris(o); md = o.modifiers.new('d', 'DECIMATE'); md.ratio = min(1, target / n); md.use_collapse_triangulate = True
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); o.modifiers.clear(); o.data = me
    me.validate(); return o


def export(sid, path):
    b, br, info = build(sid); b2 = far_version(b, 3400); b2.name = sid + '_body_far'; br2 = far_version(br, 420); br2.name = sid + '_bars_far'
    for o in bpy.data.objects: o.select_set(o in (b, br, b2, br2))
    import logging; logging.disable(logging.INFO)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_materials='EXPORT', export_animations=False,
                              export_attributes=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_morph=False, export_skins=False)
    return dict(info, tris=[tris(b), tris(br), tris(b2), tris(br2)])

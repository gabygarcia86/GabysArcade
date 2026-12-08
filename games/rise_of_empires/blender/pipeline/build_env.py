"""
Battlefield environments: one GLB per map with the terrain, background architecture and
scenery around the board (the board itself is board.glb and is shared by every map).

Each environment exports:
    env_<map>          merged scenery mesh (one draw call per material)
    env_<map>_flags    the team banners (ROE_BannerA / ROE_BannerB, recolored to team colors)
    light_<n>          empties marking warm light sources (custom props color, power, range)
Everything stands around the board footprint (|x|, |y| < 7, plus the dice tray at +X).
The flat ground is at GROUND_Z (build_board.py).
"""
import math, random
import bmesh
from mathutils import Vector, noise

ENV_LIGHTS = []
ENV_P = "XX_"


def M(name):
    return ENV_P + name


def palette(prefix, cols):
    global ENV_P
    ENV_P = prefix
    for k, v in cols.items():
        if isinstance(v, str):
            define_mat(prefix + k, v, rough=0.85)  # noqa: F821
        else:
            define_mat(prefix + k, v[0], metal=v[1] if len(v) > 1 else 0.0, rough=v[2] if len(v) > 2 else 0.85,  # noqa: F821
                       emit=v[3] if len(v) > 3 else None, strength=v[4] if len(v) > 4 else 4.0)


def light(pos, color="#ffb060", power=1.0, rng=6.0):
    ENV_LIGHTS.append((pos, color, power, rng))


def _split_emit(bm, pick, M_=None):
    """Emit one part per material: pick(face) -> material name."""
    groups = {}
    for f in bm.faces:
        groups.setdefault(pick(f), []).append(f.index)
    for mat, idxs in groups.items():
        b2 = bm.copy()
        b2.faces.ensure_lookup_table()
        keep = set(idxs)
        bmesh.ops.delete(b2, geom=[f for f in b2.faces if f.index not in keep], context="FACES")
        _emit(b2, mat, M_)  # noqa: F821
    bm.free()


def _jitter(bm, amt, seed, scale=1.3):
    off = Vector((seed * 7.13, seed * 3.71, seed * 1.93))
    for v in bm.verts:
        n = noise.noise(v.co * scale + off)
        v.co += v.co.normalized() * n * amt if v.co.length > 1e-5 else Vector()


# ------------------------------------------------------------------ terrain
def terrain(size, seg, hfun, mat, mat2=None, pick2=None):
    bm = _new_bm()  # noqa: F821
    uvl = bm.loops.layers.uv.active
    step = size / seg
    vs = []
    for j in range(seg + 1):
        row = []
        for i in range(seg + 1):
            x = -size / 2 + i * step
            y = -size / 2 + j * step
            row.append(bm.verts.new((x, y, hfun(x, y))))
        vs.append(row)
    for j in range(seg):
        for i in range(seg):
            f = bm.faces.new([vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]])
            for lp in f.loops:
                lp[uvl].uv = (lp.vert.co.x / 4, lp.vert.co.y / 4)
    if mat2:
        _split_emit(bm, lambda f: mat2 if pick2(f) else mat)
    else:
        _emit(bm, mat, None)  # noqa: F821


def smooth(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def hills(flat=10.5, rise=2.5, amp=1.2, far=40.0, freq=0.07, seed=0.0, bowl=1.0):
    def h(x, y):
        r = math.hypot(x, y)
        t = smooth(flat, flat + 14, r)
        n = noise.noise(Vector((x * freq + seed, y * freq - seed, seed)))
        return GROUND_Z - 0.01 + t * (rise * bowl + amp * n) + smooth(far * 0.6, far, r) * rise * 1.5  # noqa: F821
    return h


# ------------------------------------------------------------------ scenery kit
def rock(loc, size, mat, seed=1, sub=1, rot=0.0):
    bm = _new_bm()  # noqa: F821
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0, calc_uvs=True)
    _jitter(bm, 0.35, seed)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts[:])
    _emit(bm, mat, mtx(loc, (0, 0, rot)))  # noqa: F821


def peak(x, y, r, h, mat, snow=None, seed=1, base_z=None, seg=9, snow_at=0.62):
    bm = _new_bm()  # noqa: F821
    bmesh.ops.create_cone(bm, cap_ends=False, cap_tris=False, segments=seg, radius1=1.0, radius2=0.04, depth=1.0, calc_uvs=True)
    bmesh.ops.translate(bm, vec=Vector((0, 0, 0.5)), verts=bm.verts[:])
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=2, use_grid_fill=True)
    off = Vector((seed * 3.1, seed * 1.7, 0))
    for v in bm.verts:
        k = 0.28 * (1 - v.co.z * 0.6)
        n = noise.noise(v.co * 2.2 + off)
        v.co.x += v.co.x * n * k + 0.08 * noise.noise(v.co * 5 + off)
        v.co.y += v.co.y * n * k
    bmesh.ops.scale(bm, vec=Vector((r, r, h)), verts=bm.verts[:])
    bz = GROUND_Z - 0.5 if base_z is None else base_z  # noqa: F821
    if snow:
        _split_emit(bm, lambda f: snow if f.calc_center_median().z > h * snow_at else mat, mtx((x, y, bz)))  # noqa: F821
    else:
        _emit(bm, mat, mtx((x, y, bz)))  # noqa: F821


def blob(loc, radii, mat, seed=1, sub=2, amt=0.18):
    bm = _new_bm()  # noqa: F821
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0, calc_uvs=True)
    _jitter(bm, amt, seed, 1.8)
    bmesh.ops.scale(bm, vec=Vector(radii), verts=bm.verts[:])
    _emit(bm, mat, mtx(loc))  # noqa: F821


def flag(x, y, z_top, w, h, mat, pole_mat, pole_h=None, face=0.0, wave=0.12, finial="M_Gold"):
    """A pole with a waving swallow-tail banner; the banner flies toward local +X."""
    ph = pole_h or (z_top - GROUND_Z)  # noqa: F821
    cyl(0.05, ph, loc=(x, y, z_top - ph / 2), mat=pole_mat, seg=8)  # noqa: F821
    sphere(0.09, loc=(x, y, z_top + 0.06), mat=finial, seg=8, rings=5)  # noqa: F821
    bm = _new_bm()  # noqa: F821
    uvl = bm.loops.layers.uv.active
    nx, nz = 8, 3
    grid = []
    for i in range(nx + 1):
        u = i / nx
        col_ = []
        for k in range(nz + 1):
            v = k / nz
            xx = u * w
            zz = -v * h
            if i == nx and k not in (0, nz):
                xx -= w * 0.18
            col_.append(bm.verts.new((xx, math.sin(u * 5.5 + face * 3) * wave * u, zz)))
        grid.append(col_)
    for i in range(nx):
        for k in range(nz):
            f = bm.faces.new([grid[i][k], grid[i + 1][k], grid[i + 1][k + 1], grid[i][k + 1]])
            for lp in f.loops:
                lp[uvl].uv = (lp.vert.co.x / w, -lp.vert.co.z / h)
    _emit(bm, mat, mtx((x, y, z_top - 0.08), (0, 0, face)))  # noqa: F821


def hanging_banner(x, y, z_top, w, h, mat, face, trim="M_Gold"):
    """A long banner hanging flat on a wall, facing direction angle `face`."""
    rot = (0, 0, face - math.pi / 2)
    flat([(-w / 2, 0), (w / 2, 0), (w / 2, -h), (0, -h - w * 0.35), (-w / 2, -h)], 0.03, loc=(x, y, z_top), rot=rot, mat=mat)  # noqa: F821
    box((w + 0.25, 0.08, 0.08), loc=(x, y, z_top + 0.02), rot=rot, mat=trim)  # noqa: F821
    flat([(-w * 0.22, -h * 0.25), (w * 0.22, -h * 0.25), (w * 0.2, -h * 0.5), (0, -h * 0.62), (-w * 0.2, -h * 0.5)], 0.045, loc=(x, y, z_top), rot=rot, mat=trim)  # noqa: F821


def face_to_center(x, y):
    return math.atan2(-y, -x)


def merlons(p1, p2, z, t, mat, w=0.45, gap=0.45, h=0.45):
    a, b = Vector(p1), Vector(p2)
    d = b - a
    L = d.length
    ang = math.atan2(d.y, d.x)
    n = max(1, int(L / (w + gap)))
    for k in range(n):
        p = a + d * ((k + 0.5) / n)
        box((w, t, h), loc=(p.x, p.y, z + h / 2), rot=(0, 0, ang), mat=mat)  # noqa: F821


def wall(p1, p2, h, t, mat, cap=None, z0=None):
    a, b = Vector(p1), Vector(p2)
    d = b - a
    L = d.length
    ang = math.atan2(d.y, d.x)
    z0 = GROUND_Z - 0.3 if z0 is None else z0  # noqa: F821
    mid = (a + b) / 2
    box((L, t, h), loc=(mid.x, mid.y, z0 + h / 2), rot=(0, 0, ang), mat=mat)  # noqa: F821
    box((L, t + 0.3, 0.25), loc=(mid.x, mid.y, z0 + h - 0.1), rot=(0, 0, ang), mat=cap or mat)  # noqa: F821
    merlons(p1, p2, z0 + h + 0.02, t + 0.2, cap or mat)
    return z0 + h


def tower(x, y, r, h, mat, roof=None, trim=None, win="M_Black", roof_h=None, seg=14, z0=None, banner=None):
    z0 = GROUND_Z - 0.3 if z0 is None else z0  # noqa: F821
    cyl(r, h, loc=(x, y, z0 + h / 2), mat=mat, seg=seg, r2=r * 0.92)  # noqa: F821
    cyl(r * 1.12, 0.35, loc=(x, y, z0 + h + 0.1), mat=trim or mat, seg=seg)  # noqa: F821
    top = z0 + h + 0.27
    if roof:
        rh = roof_h or r * 2.6
        cone(r * 1.2, rh, loc=(x, y, top), mat=roof, seg=seg)  # noqa: F821
        if banner:
            flag(x, y, top + rh + 1.4, 1.4, 0.7, banner, "M_Iron", pole_h=1.6, face=face_to_center(x, y) + math.pi / 2)
    else:
        for k in range(seg // 2):
            a = k * math.tau / (seg // 2)
            box((0.42, 0.35, 0.45), loc=(x + math.cos(a) * r * 1.05, y + math.sin(a) * r * 1.05, top + 0.2), rot=(0, 0, a), mat=trim or mat)  # noqa: F821
    a = face_to_center(x, y)
    for k, zz in enumerate((0.45, 0.72)):
        for da in (-0.45, 0.45) if k == 0 else (0.0,):
            aa = a + da
            flat([(-0.17, 0), (0.17, 0), (0.17, 0.5), (0, 0.68), (-0.17, 0.5)], 0.12,  # noqa: F821
                 loc=(x + math.cos(aa) * r * 0.98, y + math.sin(aa) * r * 0.98, z0 + h * zz), rot=(0, 0, aa - math.pi / 2), mat=win)
    return top


def keep(x, y, w, d, h, mat, roof, trim, win="M_Black", banner=None):
    z0 = GROUND_Z - 0.3  # noqa: F821
    box((w, d, h), loc=(x, y, z0 + h / 2), mat=mat, bevel=0.05)  # noqa: F821
    box((w + 0.3, d + 0.3, 0.3), loc=(x, y, z0 + h), mat=trim)  # noqa: F821
    hw, hd = w / 2 + 0.05, d / 2 + 0.05
    for (p1, p2) in (((-hw, -hd), (hw, -hd)), ((hw, -hd), (hw, hd)), ((hw, hd), (-hw, hd)), ((-hw, hd), (-hw, -hd))):
        merlons((x + p1[0], y + p1[1]), (x + p2[0], y + p2[1]), z0 + h + 0.15, 0.35, trim)
    # pitched roof
    rp = [(-w / 2 + 0.3, 0), (w / 2 - 0.3, 0), (0, min(w, d) * 0.55)]
    flat(rp, d - 0.6, loc=(x, y, z0 + h + 0.15), mat=roof)  # noqa: F821
    for sx in (-1, 1):
        for sy in (-1, 1):
            tower(x + sx * w / 2, y + sy * d / 2, 0.9, h + 2.2, mat, roof=roof, trim=trim, win=win, z0=z0, seg=12,
                  banner=banner if sy < 0 else None)
    # windows on the face toward the board
    for k in range(3):
        for row in range(2):
            flat([(-0.25, 0), (0.25, 0), (0.25, 0.8), (0, 1.05), (-0.25, 0.8)], 0.1,  # noqa: F821
                 loc=(x + (k - 1) * w * 0.28, y - d / 2 - 0.02, z0 + h * (0.35 + row * 0.3)), mat=win)
    return z0 + h


def gatehouse(x, y, w, h, mat, trim, roof, banner_a=None):
    z0 = GROUND_Z - 0.3  # noqa: F821
    box((w, 2.2, h), loc=(x, y, z0 + h / 2), mat=mat)  # noqa: F821
    merlons((x - w / 2, y - 1.15), (x + w / 2, y - 1.15), z0 + h, 0.35, trim)
    flat([(-1.2, 0), (1.2, 0), (1.2, 2.3), (0, 3.2), (-1.2, 2.3)], 0.2, loc=(x, y - 1.12, z0 + 0.3), mat="M_Black")  # noqa: F821
    for k in range(6):
        box((0.06, 0.08, 2.6), loc=(x - 1.0 + k * 0.4, y - 1.2, z0 + 1.6), mat="M_Iron")  # noqa: F821
    for k in range(3):
        box((2.4, 0.08, 0.06), loc=(x, y - 1.2, z0 + 0.9 + k * 0.9), mat="M_Iron")  # noqa: F821
    flat([(-1.45, 0), (1.45, 0), (1.45, 2.45), (0, 3.45), (-1.45, 2.45)], 0.12, loc=(x, y - 1.08, z0 + 0.25), mat=trim)  # noqa: F821
    for sx in (-1, 1):
        tower(x + sx * (w / 2 + 0.4), y, 1.25, h + 1.8, mat, roof=roof, trim=trim, seg=14, banner=banner_a)


def pine(x, y, h, leaf, trunk, snow=None, layers=4, seg=7):
    cyl(h * 0.05, h * 0.35, loc=(x, y, GROUND_Z + h * 0.15), mat=trunk, seg=6)  # noqa: F821
    for k in range(layers):
        t = k / layers
        r = h * (0.32 - t * 0.2)
        z = GROUND_Z + h * (0.2 + t * 0.62)  # noqa: F821
        cone(r, h * 0.38, loc=(x, y, z), rot=(0, 0, k * 0.7), mat=leaf, seg=seg)  # noqa: F821
        if snow:
            cone(r * 0.62, h * 0.24, loc=(x, y, z + h * 0.15), rot=(0, 0, k * 0.7), mat=snow, seg=seg)  # noqa: F821


def oak(x, y, h, leaf, trunk, seed=1, leaf2=None):
    rng = random.Random(seed)
    tube((x, y, GROUND_Z - 0.1), (x, y, GROUND_Z + h * 0.55), h * 0.07, r2=h * 0.045, mat=trunk, seg=7)  # noqa: F821
    for k in range(3):
        a = rng.uniform(0, math.tau)
        tube((x, y, GROUND_Z + h * 0.4), (x + math.cos(a) * h * 0.25, y + math.sin(a) * h * 0.25, GROUND_Z + h * 0.68), h * 0.03, r2=h * 0.015, mat=trunk, seg=5)  # noqa: F821
    for k in range(4):
        a = k * math.tau / 4 + rng.uniform(-0.4, 0.4)
        rr = h * 0.2
        blob((x + math.cos(a) * rr, y + math.sin(a) * rr, GROUND_Z + h * (0.68 + rng.uniform(-0.05, 0.08))), (h * 0.27, h * 0.27, h * 0.22),  # noqa: F821
             leaf2 if (leaf2 and k % 2) else leaf, seed=seed * 10 + k, sub=1, amt=0.25)
    blob((x, y, GROUND_Z + h * 0.88), (h * 0.3, h * 0.3, h * 0.22), leaf, seed=seed * 10 + 9, sub=1, amt=0.25)  # noqa: F821


def dead_tree(x, y, h, mat, seed=1):
    rng = random.Random(seed)
    base = Vector((x, y, GROUND_Z - 0.1))  # noqa: F821
    top = Vector((x + rng.uniform(-0.4, 0.4), y + rng.uniform(-0.4, 0.4), GROUND_Z + h * 0.6))  # noqa: F821
    tube(base, top, h * 0.06, r2=h * 0.035, mat=mat, seg=6)

    def branch(p, d, L, r, depth):
        q = p + d * L
        tube(p, q, r, r2=r * 0.55, mat=mat, seg=5)
        if depth > 0:
            for _ in range(2):
                nd = (d + Vector((rng.uniform(-0.8, 0.8), rng.uniform(-0.8, 0.8), rng.uniform(-0.1, 0.5)))).normalized()
                branch(q, nd, L * 0.65, r * 0.55, depth - 1)

    for k in range(3):
        a = k * math.tau / 3 + rng.uniform(0, 1)
        branch(top, Vector((math.cos(a), math.sin(a), 0.9)).normalized(), h * 0.3, h * 0.03, 2)


def palm(x, y, h, trunk, leaf, seed=1):
    rng = random.Random(seed)
    lean = Vector((rng.uniform(-0.6, 0.6), rng.uniform(-0.6, 0.6), 0))
    prev = Vector((x, y, GROUND_Z - 0.1))  # noqa: F821
    for k in range(1, 7):
        t = k / 6
        p = Vector((x, y, GROUND_Z + h * t)) + lean * (t * t) * h * 0.3  # noqa: F821
        tube(prev, p, h * 0.045 * (1.15 - t * 0.4), mat=trunk, seg=6)
        prev = p
    for k in range(7):
        a = k * math.tau / 7 + rng.uniform(-0.2, 0.2)
        d = Vector((math.cos(a), math.sin(a), 0))
        pts = []
        L = h * 0.45
        for s in range(5):
            u = s / 4
            pts.append(prev + d * L * u + Vector((0, 0, math.sin(u * 2.2) * h * 0.12 - u * u * h * 0.2)))
        for s in range(4):
            tube(pts[s], pts[s + 1], h * 0.05 * (1 - s / 4.5), r2=h * 0.04 * (1 - (s + 1) / 4.5) + 0.01, mat=leaf, seg=4)
    for k in range(3):
        sphere(h * 0.035, loc=(prev.x + math.cos(k * 2.1) * 0.15, prev.y + math.sin(k * 2.1) * 0.15, prev.z - 0.15), mat=trunk, seg=6, rings=4)  # noqa: F821


def bush(x, y, s, mat, seed=1, mat2=None):
    for k in range(3):
        a = k * 2.1 + seed
        blob((x + math.cos(a) * s * 0.4, y + math.sin(a) * s * 0.4, GROUND_Z + s * 0.25), (s * 0.55, s * 0.55, s * 0.42),  # noqa: F821
             mat2 if (mat2 and k == 1) else mat, seed=seed * 3 + k, sub=1, amt=0.3)


def mushroom(x, y, s, cap, stem="M_White", glow=None):
    cyl(s * 0.12, s * 0.6, loc=(x, y, GROUND_Z + s * 0.3), mat=stem, seg=8, r2=s * 0.09)  # noqa: F821
    lathe([(0, 0), (s * 0.45, 0), (s * 0.42, s * 0.12), (s * 0.28, s * 0.26), (0, s * 0.32)], seg=12, loc=(x, y, GROUND_Z + s * 0.55), mat=cap, cap_bottom=True)  # noqa: F821
    if glow:
        light((x, y, GROUND_Z + s * 0.9), glow, 0.5, 4.0)  # noqa: F821


def tombstone(x, y, s, mat, kind=0, rot=0.0, lean=0.0):
    r = (lean, 0, rot)
    if kind == 0:
        flat([(-0.3, 0), (0.3, 0), (0.3, 0.55), (0.2, 0.72), (0, 0.78), (-0.2, 0.72), (-0.3, 0.55)], 0.12, loc=(x, y, GROUND_Z - 0.08), rot=r, mat=mat, bevel=0.02)  # noqa: F821
    elif kind == 1:
        box((0.12, 0.12, 1.0 * s), loc=(x, y, GROUND_Z + 0.4 * s), rot=r, mat=mat)  # noqa: F821
        box((0.55 * s, 0.12, 0.12), loc=(x, y, GROUND_Z + 0.62 * s), rot=r, mat=mat)  # noqa: F821
    else:
        box((0.5 * s, 0.32 * s, 0.4 * s), loc=(x, y, GROUND_Z + 0.12 * s), rot=r, mat=mat, bevel=0.03)  # noqa: F821
        cyl(0.18 * s, 0.6 * s, loc=(x, y, GROUND_Z + 0.55 * s), rot=r, mat=mat, seg=8, r2=0.1 * s)  # noqa: F821
    box((0.6, 0.9, 0.06), loc=(x + math.sin(rot) * -0.45, y + math.cos(rot) * -0.45, GROUND_Z), rot=(0, 0, rot), mat=M("Soil"))  # noqa: F821


def column(x, y, h, r, mat, cap=None, broken=False):
    z0 = GROUND_Z  # noqa: F821
    box((r * 2.6, r * 2.6, 0.3), loc=(x, y, z0 + 0.15), mat=cap or mat, bevel=0.03)  # noqa: F821
    hh = h * (0.55 if broken else 1.0)
    cyl(r, hh, loc=(x, y, z0 + 0.3 + hh / 2), mat=mat, seg=12, r2=r * 0.9)  # noqa: F821
    for k in range(6):
        a = k * math.tau / 6
        # fluting suggestion
        pass
    if not broken:
        lathe([(r * 0.9, 0), (r * 1.4, 0.2), (r * 1.45, 0.3), (0, 0.3)], seg=12, loc=(x, y, z0 + 0.3 + hh), mat=cap or mat, cap_bottom=True)  # noqa: F821
        box((r * 3.0, r * 3.0, 0.22), loc=(x, y, z0 + 0.3 + hh + 0.4), mat=cap or mat)  # noqa: F821
    else:
        cyl(r * 0.9, 0.3, loc=(x, y, z0 + 0.3 + hh + 0.1), rot=(0.25, 0.1, 0), mat=mat, seg=7)  # noqa: F821
    return z0 + 0.3 + hh + 0.5


def brazier(x, y, h, mat, fire="M_Fire", glow="#ff9040"):
    z0 = GROUND_Z  # noqa: F821
    for k in range(3):
        a = k * math.tau / 3
        tube((x + math.cos(a) * 0.3, y + math.sin(a) * 0.3, z0), (x + math.cos(a) * 0.12, y + math.sin(a) * 0.12, z0 + h), 0.03, mat=mat, seg=5)
    lathe([(0.05, 0), (0.35, 0.05), (0.42, 0.25), (0.36, 0.25), (0.3, 0.1), (0, 0.1)], seg=10, loc=(x, y, z0 + h), mat=mat, closed=True)  # noqa: F821
    cone(0.25, 0.45, loc=(x, y, z0 + h + 0.12), mat=fire, seg=6)  # noqa: F821
    cone(0.15, 0.35, loc=(x + 0.08, y - 0.05, z0 + h + 0.12), rot=(0, 0, 0.5), mat=fire, seg=5)  # noqa: F821
    light((x, y, z0 + h + 0.7), glow, 1.2, 9.0)


def crystal(x, y, h, mat, tilt=(0, 0), z=None, seg=6):
    zz = GROUND_Z - 0.05 if z is None else z  # noqa: F821
    cyl(h * 0.16, h * 0.7, loc=(x, y, zz + h * 0.35), rot=(tilt[0], tilt[1], 0), mat=mat, seg=seg)  # noqa: F821
    d = Vector((0, 0, 1))
    d.rotate(Euler((tilt[0], tilt[1], 0)))  # noqa: F821
    cone(h * 0.16, h * 0.3, loc=(x + d.x * h * 0.7, y + d.y * h * 0.7, zz + d.z * h * 0.7), rot=(tilt[0], tilt[1], 0), mat=mat, seg=seg)  # noqa: F821


def crystal_cluster(x, y, s, mat, seed=1, z=None):
    rng = random.Random(seed)
    for k in range(5):
        crystal(x + rng.uniform(-0.3, 0.3) * s, y + rng.uniform(-0.3, 0.3) * s, s * rng.uniform(0.6, 1.3), mat,
                tilt=(rng.uniform(-0.45, 0.45), rng.uniform(-0.45, 0.45)), z=z)


def cloud(x, y, z, s, mat, seed=1):
    rng = random.Random(seed)
    for k in range(5):
        blob((x + (k - 2) * s * 0.55 + rng.uniform(-0.2, 0.2) * s, y + rng.uniform(-0.3, 0.3) * s, z + rng.uniform(-0.1, 0.2) * s),
             (s * rng.uniform(0.6, 0.9), s * rng.uniform(0.5, 0.7), s * rng.uniform(0.35, 0.5)), mat, seed=seed * 7 + k, sub=1, amt=0.2)


def fence(p1, p2, h, mat, n=None):
    a, b = Vector(p1), Vector(p2)
    L = (b - a).length
    n = n or max(2, int(L / 0.5))
    ang = math.atan2((b - a).y, (b - a).x)
    for k in range(n + 1):
        p = a + (b - a) * (k / n)
        cyl(0.03, h, loc=(p.x, p.y, GROUND_Z + h / 2), mat=mat, seg=5)  # noqa: F821
        cone(0.055, 0.14, loc=(p.x, p.y, GROUND_Z + h), mat=mat, seg=4)  # noqa: F821
    for zz in (0.25, 0.8):
        mid = (a + b) / 2
        box((L, 0.04, 0.04), loc=(mid.x, mid.y, GROUND_Z + h * zz), rot=(0, 0, ang), mat=mat)  # noqa: F821


def team_banners(pole):
    """Tall banners at the four corners of the board: side A at -Y, side B at +Y."""
    for sx in (-1, 1):
        base = 0.0 if sx > 0 else math.pi
        flag(sx * 7.6, -7.4, 4.2, 1.5, 2.1, "ROE_BannerA", pole, face=base - sx * 0.3)
        flag(sx * 7.6, 7.4, 4.2, 1.5, 2.1, "ROE_BannerB", pole, face=base + sx * 0.3)
        cyl(0.3, 0.25, loc=(sx * 7.6, -7.4, GROUND_Z + 0.12), mat=pole, seg=8)  # noqa: F821
        cyl(0.3, 0.25, loc=(sx * 7.6, 7.4, GROUND_Z + 0.12), mat=pole, seg=8)  # noqa: F821


def scatter(rng, n, rmin, rmax, avoid=None, arc=None):
    out = []
    tries = 0
    while len(out) < n and tries < n * 50:
        tries += 1
        a = rng.uniform(0, math.tau) if not arc else rng.uniform(*arc)
        r = math.sqrt(rng.uniform(rmin * rmin, rmax * rmax))
        x, y = math.cos(a) * r, math.sin(a) * r
        if abs(x) < 9.5 and abs(y) < 9.5:
            continue
        if avoid and avoid(x, y):
            continue
        out.append((x, y))
    return out


def paving(r_in, r_out, mats, seed=1, slab=1.0):
    rng = random.Random(seed)
    n = int(r_out / slab) + 1
    for i in range(-n, n + 1):
        for j in range(-n, n + 1):
            x, y = i * slab + (j % 2) * slab * 0.5, j * slab
            r = max(abs(x), abs(y))
            if r < r_in or math.hypot(x, y) > r_out:
                continue
            box((slab * 0.94, slab * 0.94, 0.08), loc=(x, y, GROUND_Z + rng.uniform(-0.01, 0.02)), mat=mats[rng.randrange(len(mats))], bevel=0.02)  # noqa: F821


# ------------------------------------------------------------------ maps
ENV_BUILDERS = {}


def env(fn):
    ENV_BUILDERS[fn.__name__.replace("env_", "")] = fn
    return fn


@env
def env_royal_courtyard():
    palette("RC_", dict(Grass="#4d7a36", Stone="#b3ada0", Stone2="#9a958a", Dark="#6a665f", Roof="#2c4a86", Pave="#a49c8a", Pave2="#8d8576",
                        Leaf="#3d7a30", Leaf2="#4f8f3a", Bark="#5b4130", Water=("#3a78a8", 0.0, 0.08), Hedge="#2f6128", Soil="#5c4632",
                        Flower="#d8436a", Flower2="#f0d050"))
    rng = random.Random(11)
    terrain(140, 56, hills(flat=13, rise=1.5, amp=1.0, seed=1.3), M("Grass"))
    paving(0, 12.5, [M("Pave"), M("Pave2"), M("Stone2")], seed=3, slab=1.25)
    # castle: curtain wall with gatehouse ahead, keep behind, side walls
    wall((-22, 17), (-4, 17), 5.5, 1.2, M("Stone"), cap=M("Stone2"))
    wall((4, 17), (22, 17), 5.5, 1.2, M("Stone"), cap=M("Stone2"))
    gatehouse(0, 17, 6.0, 6.5, M("Stone"), M("Stone2"), M("Roof"), banner_a="ROE_BannerB")
    for x in (-22, 22):
        tower(x, 17, 2.0, 8.0, M("Stone"), roof=M("Roof"), trim=M("Stone2"), seg=16, banner="ROE_BannerB")
        wall((x, 17), (x, -14), 5.0, 1.2, M("Stone"), cap=M("Stone2"))
        tower(x, -14, 1.8, 7.0, M("Stone"), roof=M("Roof"), trim=M("Stone2"), seg=16, banner="ROE_BannerA")
    for x in (-12, 12):
        tower(x, 17, 1.6, 7.2, M("Stone"), roof=None, trim=M("Stone2"), seg=14)
    keep(0, 27, 14, 8, 13, M("Stone"), M("Roof"), M("Stone2"), banner="ROE_BannerB")
    tower(0, 27, 2.4, 19, M("Stone2"), roof=M("Roof"), trim=M("Stone"), seg=16, banner="ROE_BannerB")
    for x in (-15, -9, 9, 15):
        hanging_banner(x, 16.35, GROUND_Z + 4.8, 1.3, 2.6, "ROE_BannerB", -math.pi / 2)  # noqa: F821
    for y in (-6, 2, 10):
        for x in (-21.35, 21.35):
            hanging_banner(x, y, GROUND_Z + 4.3, 1.2, 2.3, "ROE_BannerA" if y < 2 else "ROE_BannerB", 0 if x < 0 else math.pi)  # noqa: F821
    # fountains on both flanks
    for sx in (-1, 1):
        fx = sx * 15.5
        lathe([(0, 0), (2.2, 0), (2.3, 0.55), (2.0, 0.6), (1.95, 0.3), (0, 0.3)], seg=24, loc=(fx, 0, GROUND_Z), mat=M("Stone2"), closed=True)  # noqa: F821
        cyl(1.95, 0.05, loc=(fx, 0, GROUND_Z + 0.45), mat=M("Water"), seg=24)  # noqa: F821
        cyl(0.25, 1.6, loc=(fx, 0, GROUND_Z + 1.0), mat=M("Stone"), seg=10)  # noqa: F821
        lathe([(0, 0), (0.9, 0.05), (0.95, 0.25), (0, 0.2)], seg=16, loc=(fx, 0, GROUND_Z + 1.7), mat=M("Stone2"), closed=True)  # noqa: F821
        cyl(0.85, 0.04, loc=(fx, 0, GROUND_Z + 1.9), mat=M("Water"), seg=16)  # noqa: F821
        sphere(0.25, loc=(fx, 0, GROUND_Z + 2.2), mat="M_Gold", seg=10, rings=6)  # noqa: F821
    # hedges and flower beds along the plaza
    for sx in (-1, 1):
        for k in range(5):
            y = -9 + k * 4.5
            box((1.0, 3.2, 1.0), loc=(sx * 13.2, y, GROUND_Z + 0.45), mat=M("Hedge"), bevel=0.25, segs=2)  # noqa: F821
            for f in range(5):
                sphere(0.12, loc=(sx * 12.4, y - 1.2 + f * 0.6, GROUND_Z + 0.12), mat=M("Flower") if f % 2 else M("Flower2"), seg=6, rings=4)  # noqa: F821
    for (x, y) in scatter(rng, 26, 25, 50, avoid=lambda x, y: y > 12 and abs(x) < 30):
        oak(x, y, rng.uniform(4.5, 7.5), M("Leaf"), M("Bark"), seed=rng.randrange(999), leaf2=M("Leaf2"))
    for (x, y) in ((-9.5, -11), (9.5, -11), (-9.5, 11), (9.5, 11)):
        brazier(x, y, 1.1, "M_Iron")
    team_banners("M_DarkWood")


@env
def env_frozen_fortress():
    palette("FF_", dict(Snow=("#e9f0f5", 0, 0.6), Snow2="#d5e1ea", Stone="#5f6873", Stone2="#4a525c", Roof=("#9cc9e4", 0.2, 0.35), Ice=("#bfe6ff", 0.1, 0.08, "#7fcfff", 0.6),
                        Pine="#26443a", Bark="#4a3a2e", Rock="#6c757e", Wood="#5b4636", Soil="#8f9aa3", FrozenLake=("#a8d6f0", 0.1, 0.05)))
    rng = random.Random(21)
    terrain(150, 60, hills(flat=12, rise=3.0, amp=2.0, seed=4.1), M("Snow"))
    cyl(9, 0.04, loc=(-24, -8, GROUND_Z + 0.02), mat=M("FrozenLake"), seg=28, scale=(1.0, 0.6, 1))  # noqa: F821
    # mountains ring
    for k in range(13):
        a = k * math.tau / 13 + 0.2
        r = rng.uniform(60, 72)
        peak(math.cos(a) * r, math.sin(a) * r, rng.uniform(13, 22), rng.uniform(22, 36), M("Rock"), snow=M("Snow"), seed=k + 1, snow_at=0.5)
    # dark fortress with ice spires
    wall((-20, 18), (-4.5, 18), 6, 1.4, M("Stone"), cap=M("Stone2"))
    wall((4.5, 18), (20, 18), 6, 1.4, M("Stone"), cap=M("Stone2"))
    gatehouse(0, 18, 6.0, 7.0, M("Stone"), M("Stone2"), M("Roof"), banner_a="ROE_BannerB")
    for x in (-20, 20):
        tower(x, 18, 2.2, 9, M("Stone"), roof=M("Roof"), trim=M("Stone2"), roof_h=7, banner="ROE_BannerB")
    keep(0, 28, 12, 8, 14, M("Stone"), M("Roof"), M("Stone2"), win="M_Ice", banner="ROE_BannerB")
    tower(0, 28, 2.2, 21, M("Stone2"), roof=M("Roof"), trim=M("Stone"), roof_h=8, banner="ROE_BannerB")
    for x in (-13, 13):
        hanging_banner(x, 17.25, GROUND_Z + 5.4, 1.4, 3.0, "ROE_BannerB", -math.pi / 2)  # noqa: F821
    # watchtower on the near side
    for sx in (-1, 1):
        tower(sx * 18, -16, 1.6, 7, M("Stone"), roof=M("Roof"), trim=M("Stone2"), banner="ROE_BannerA")
    # ice crystals and snowy rocks
    for (x, y) in scatter(rng, 14, 11, 22):
        crystal_cluster(x, y, rng.uniform(0.9, 2.2), M("Ice"), seed=rng.randrange(999))
    for (x, y) in scatter(rng, 18, 11, 30):
        s = rng.uniform(0.6, 1.8)
        rock((x, y, GROUND_Z + 0.1), (s * 1.3, s, s * 0.7), M("Rock"), seed=rng.randrange(99))  # noqa: F821
        blob((x, y, GROUND_Z + s * 0.55), (s * 1.0, s * 0.8, s * 0.25), M("Snow2"), seed=rng.randrange(99), sub=1)  # noqa: F821
    for (x, y) in scatter(rng, 70, 14, 55, avoid=lambda x, y: y > 13 and abs(x) < 26):
        pine(x, y, rng.uniform(4, 8), M("Pine"), M("Bark"), snow=M("Snow"))
    for (x, y) in ((-9.5, -11), (9.5, -11), (-9.5, 11), (9.5, 11)):
        brazier(x, y, 1.1, "M_Iron", glow="#ffa860")
    team_banners(M("Wood"))


@env
def env_enchanted_forest():
    palette("EF_", dict(Grass="#3b6a2c", Moss="#4d8034", Bark="#4b3627", Bark2="#3a2a1f", Leaf="#2f7a35", Leaf2="#4f9a3c", Leaf3="#2a5f3f",
                        Stone="#7f8a79", Rune=("#7ff0d0", 0.0, 0.4, "#5fe8c0", 3.0), Glow=("#7ee6ff", 0, 0.4, "#5ad8ff", 3.0),
                        Glow2=("#ff8fd0", 0, 0.4, "#ff6ac0", 2.5), Cap="#b8342e", Petal="#f2b6d6", Soil="#4a3a26", Water=("#2f6f72", 0, 0.05),
                        Elf=("#e6e2d6", 0, 0.5), ElfRoof=("#3f8f5a", 0.1, 0.4)))
    rng = random.Random(31)
    terrain(140, 56, hills(flat=12, rise=1.2, amp=1.4, seed=7.7), M("Grass"))
    cyl(11.6, 0.03, loc=(0, 0, GROUND_Z + 0.005), mat=M("Moss"), seg=40)  # noqa: F821
    # standing stone circle with glowing runes
    for k in range(12):
        a = k * math.tau / 12 + 0.13
        x, y = math.cos(a) * 12.5, math.sin(a) * 12.5
        h = 2.6 + (k % 3) * 0.5
        box((0.9, 0.55, h), loc=(x, y, GROUND_Z + h / 2 - 0.1), rot=(0, 0, a + math.pi / 2), mat=M("Stone"), bevel=0.12)  # noqa: F821
        box((0.3, 0.6, 0.6), loc=(x, y, GROUND_Z + h * 0.6), rot=(0, 0, a + math.pi / 2), mat=M("Rune"))  # noqa: F821
    # elven tower beyond the trees
    for (x, y, h) in ((0, 34, 22), (-9, 30, 14), (9, 30, 15)):
        cyl(2.0 if h > 20 else 1.4, h, loc=(x, y, GROUND_Z + h / 2), mat=M("Elf"), seg=14, r2=1.4 if h > 20 else 1.0)  # noqa: F821
        lathe([(0, 0), (2.6 if h > 20 else 1.9, 0), (0.15, 6 if h > 20 else 4.5), (0, 6.2 if h > 20 else 4.6)], seg=14, loc=(x, y, GROUND_Z + h), mat=M("ElfRoof"), cap_bottom=True)  # noqa: F821
        torus(1.8 if h > 20 else 1.3, 0.15, loc=(x, y, GROUND_Z + h * 0.7), mat="M_Gold", seg=16, seg2=5)  # noqa: F821
        flag(x, y, GROUND_Z + h + 8, 1.6, 0.8, "ROE_BannerB", "M_Gold", pole_h=2.5)  # noqa: F821
    # giant trees ring
    for (x, y) in scatter(rng, 34, 17, 50, avoid=lambda x, y: y > 26 and abs(x) < 14):
        h = rng.uniform(8, 15)
        oak(x, y, h, M("Leaf"), M("Bark"), seed=rng.randrange(999), leaf2=M("Leaf3"))
        for k in range(3):
            a = rng.uniform(0, math.tau)
            tube((x, y, GROUND_Z + 0.6), (x + math.cos(a) * h * 0.18, y + math.sin(a) * h * 0.18, GROUND_Z - 0.2), h * 0.035, r2=h * 0.01, mat=M("Bark2"), seg=5)  # noqa: F821
    for (x, y) in scatter(rng, 30, 11, 30):
        bush(x, y, rng.uniform(0.8, 1.6), M("Leaf2"), seed=rng.randrange(99), mat2=M("Leaf"))
    for (x, y) in scatter(rng, 22, 10.5, 22):
        s = rng.uniform(0.5, 1.4)
        g = rng.random() < 0.6
        mushroom(x, y, s, M("Glow") if g else M("Cap"), glow=None)
    for (x, y) in ((-10, -10), (10, 10), (11, -9), (-11, 9)):
        mushroom(x, y, 1.6, M("Glow2"), glow="#ff80c8")
    for (x, y) in scatter(rng, 10, 10.5, 18):
        rock((x, y, GROUND_Z), (0.8, 0.7, 0.5), M("Stone"), seed=rng.randrange(99))  # noqa: F821
        blob((x, y, GROUND_Z + 0.35), (0.7, 0.6, 0.18), M("Moss"), seed=rng.randrange(99), sub=1)  # noqa: F821
    # a still pond
    cyl(4.5, 0.04, loc=(-19, -6, GROUND_Z + 0.02), mat=M("Water"), seg=24, scale=(1, 0.7, 1))  # noqa: F821
    for k in range(6):
        sphere(0.35, loc=(-19 + math.cos(k) * 2.5, -6 + math.sin(k) * 1.6, GROUND_Z + 0.05), mat=M("Leaf2"), seg=8, rings=3, scale=(1, 1, 0.15))  # noqa: F821
    light((0, 0, GROUND_Z + 8), "#9effd8", 0.6, 22)  # noqa: F821
    team_banners(M("Bark"))


@env
def env_volcanic_wasteland():
    palette("VW_", dict(Ash=("#2c2422", 0, 0.95), Rock=("#1c1817", 0, 0.9), Rock2="#3a302c", Obsidian=("#120e14", 0.3, 0.18),
                        Lava=("#ff5a10", 0, 0.5, "#ff4a00", 6.0), Ember=("#ff8a2a", 0, 0.5, "#ff6a10", 3.0), Dead="#2a2320", Iron=("#3a3538", 0.8, 0.5),
                        Soil="#3a2c26"))
    rng = random.Random(41)
    terrain(150, 60, hills(flat=11.5, rise=2.5, amp=2.2, seed=2.2), M("Ash"))
    # volcano with a glowing crater and lava flows
    peak(10, 70, 32, 40, M("Rock"), snow=M("Rock2"), seed=3, snow_at=0.75, seg=11)
    cyl(4.5, 0.6, loc=(10, 70, GROUND_Z - 0.5 + 40 * 0.95), mat=M("Lava"), seg=12)  # noqa: F821
    for k in range(9):
        a = k * math.tau / 9 + 0.4
        r = rng.uniform(42, 60)
        peak(math.cos(a) * r, math.sin(a) * r, rng.uniform(9, 16), rng.uniform(12, 22), M("Rock"), snow=M("Rock2"), seed=k + 10, snow_at=0.7)
    # lava rivers (wandering strips that keep clear of the board)
    for (x0, y0, a0, sx) in ((-30, 30, -0.9, 1), (32, 26, -2.2, -1), (-40, -14, 0.3, 1)):
        p = Vector((x0, y0))
        a = a0
        for k in range(26):
            a += rng.uniform(-0.25, 0.25)
            q = p + Vector((math.cos(a), math.sin(a))) * 2.0
            if q.length < 16:
                a += 0.9 * sx
                continue
            mid = (p + q) / 2
            box((2.3, 1.4 + k * 0.03, 0.06), loc=(mid.x, mid.y, GROUND_Z + 0.06 + max(0, (mid.length - 23)) * 0.04), rot=(0, 0, a), mat=M("Lava"))  # noqa: F821
            p = q
    # obsidian spikes and jagged rocks
    for (x, y) in scatter(rng, 26, 11, 26):
        s = rng.uniform(1.0, 3.5)
        cone(s * 0.4, s * 1.6, loc=(x, y, GROUND_Z - 0.2), rot=(rng.uniform(-0.3, 0.3), rng.uniform(-0.3, 0.3), rng.uniform(0, 3)), mat=M("Obsidian"), seg=5)  # noqa: F821
    for (x, y) in scatter(rng, 26, 11, 40):
        s = rng.uniform(0.8, 2.6)
        rock((x, y, GROUND_Z + 0.1), (s * 1.2, s, s * 0.8), M("Rock2"), seed=rng.randrange(99))  # noqa: F821
    for (x, y) in scatter(rng, 16, 13, 35):
        dead_tree(x, y, rng.uniform(3.5, 6.5), M("Dead"), seed=rng.randrange(999))
    # ruined dark fortress
    wall((-18, 20), (-6, 20), 5, 1.3, M("Rock2"), cap=M("Rock"))
    wall((6, 20), (18, 20), 4, 1.3, M("Rock2"), cap=M("Rock"))
    for x, h in ((-18, 9), (-6, 7), (6, 6.5), (18, 10)):
        tower(x, 20, 1.8, h, M("Rock2"), roof=M("Obsidian") if h > 8 else None, trim=M("Rock"), win="M_Fire", roof_h=6, banner="ROE_BannerB" if h > 8 else None)
    for x in (-12, 12):
        hanging_banner(x, 19.25, GROUND_Z + 4.4, 1.2, 2.6, "ROE_BannerB", -math.pi / 2, trim="M_Iron")  # noqa: F821
    # lava pools and ember braziers near the board
    for (x, y) in ((-14, -4), (14.5, 5), (-12, 13)):
        cyl(1.8, 0.05, loc=(x, y, GROUND_Z + 0.03), mat=M("Lava"), seg=14, scale=(1, 0.7, 1))  # noqa: F821
        light((x, y, GROUND_Z + 1.2), "#ff5a10", 1.5, 10)  # noqa: F821
    for (x, y) in ((-9.5, -11), (9.5, -11), (-9.5, 11), (9.5, 11)):
        brazier(x, y, 1.1, M("Iron"), glow="#ff7030")
    team_banners(M("Iron"))


@env
def env_desert_kingdom():
    palette("DK_", dict(Sand=("#d8b679", 0, 0.95), Sand2="#c9a466", Stone="#d1b07a", Stone2="#b8915a", Dark="#8a6a42", Dome=("#d9b23c", 1.0, 0.3),
                        Dome2=("#2f7fa8", 0.3, 0.35), Palm="#5a8a34", Trunk="#7a5a3a", Cloth="#e8e0cc", Cloth2="#b8342e", Water=("#2f8fb0", 0, 0.05),
                        Soil="#b8915a"))
    rng = random.Random(51)
    terrain(160, 64, hills(flat=12, rise=2.0, amp=2.8, freq=0.05, seed=5.5), M("Sand"))
    # pyramids
    for (x, y, s) in ((-38, 55, 26), (-6, 72, 34), (34, 58, 22)):
        cone(s * 0.75, s * 0.68, loc=(x, y, GROUND_Z - 1), rot=(0, 0, math.pi / 4), mat=M("Stone2"), seg=4)  # noqa: F821
        cone(s * 0.12, s * 0.1, loc=(x, y, GROUND_Z - 1 + s * 0.58), rot=(0, 0, math.pi / 4), mat=M("Dome"), seg=4)  # noqa: F821
    # palace with golden domes
    z0 = GROUND_Z  # noqa: F821
    box((24, 9, 7), loc=(0, 25, z0 + 3.4), mat=M("Stone"), bevel=0.1)  # noqa: F821
    box((24.6, 9.6, 0.5), loc=(0, 25, z0 + 7), mat=M("Stone2"))  # noqa: F821
    for k in range(9):
        x = -10 + k * 2.5
        flat([(-0.5, 0), (0.5, 0), (0.5, 1.6), (0, 2.3), (-0.5, 1.6)], 0.12, loc=(x, 20.45, z0 + 1.2), mat=M("Dark"))  # noqa: F821
        column(x, 19.6, 4.6, 0.32, M("Stone"), cap=M("Stone2"))
    lathe([(0, 0), (5.0, 0), (4.9, 1.8), (3.8, 4.0), (1.5, 5.6), (0.2, 6.6), (0, 7.0)], seg=24, loc=(0, 25, z0 + 7.2), mat=M("Dome"), cap_bottom=True)  # noqa: F821
    cyl(5.2, 1.2, loc=(0, 25, z0 + 7.6), mat=M("Stone"), seg=24)  # noqa: F821
    flag(0, 25, z0 + 16.5, 2.0, 1.0, "ROE_BannerB", "M_Gold", pole_h=2.5)
    for sx in (-1, 1):
        x = sx * 10.5
        cyl(1.6, 4, loc=(x, 25, z0 + 9), mat=M("Stone"), seg=16)  # noqa: F821
        lathe([(0, 0), (2.0, 0), (1.9, 1.0), (1.2, 2.4), (0.15, 3.2), (0, 3.4)], seg=16, loc=(x, 25, z0 + 11), mat=M("Dome2"), cap_bottom=True)  # noqa: F821
        # minarets
        mx = sx * 15
        cyl(0.9, 17, loc=(mx, 22, z0 + 8.5), mat=M("Stone"), seg=12, r2=0.7)  # noqa: F821
        cyl(1.2, 0.5, loc=(mx, 22, z0 + 14), mat=M("Stone2"), seg=12)  # noqa: F821
        lathe([(0, 0), (1.0, 0), (0.9, 0.8), (0.1, 2.4), (0, 2.6)], seg=12, loc=(mx, 22, z0 + 17), mat=M("Dome"), cap_bottom=True)  # noqa: F821
        hanging_banner(sx * 6, 20.4, z0 + 6.4, 1.4, 3.6, "ROE_BannerB", -math.pi / 2)
    # obelisks along the approach
    for sx in (-1, 1):
        for y in (-12, 0, 12):
            x = sx * 13
            box((1.1, 1.1, 0.5), loc=(x, y, z0 + 0.2), mat=M("Stone2"))  # noqa: F821
            cyl(0.62, 6.5, loc=(x, y, z0 + 3.6), rot=(0, 0, math.pi / 4), mat=M("Stone"), seg=4, r2=0.42)  # noqa: F821
            cone(0.42, 0.7, loc=(x, y, z0 + 6.85), rot=(0, 0, math.pi / 4), mat=M("Dome"), seg=4)  # noqa: F821
    # oasis with palms
    cyl(6, 0.05, loc=(-22, -10, GROUND_Z + 0.03), mat=M("Water"), seg=24, scale=(1, 0.7, 1))  # noqa: F821
    for k in range(7):
        a = k * math.tau / 7
        palm(-22 + math.cos(a) * 7, -10 + math.sin(a) * 5, rng.uniform(5, 8), M("Trunk"), M("Palm"), seed=k + 3)
    for (x, y) in scatter(rng, 16, 15, 45, avoid=lambda x, y: (y > 16 and abs(x) < 20) or math.hypot(x + 22, y + 10) < 9):
        palm(x, y, rng.uniform(5, 8), M("Trunk"), M("Palm"), seed=rng.randrange(999))
    # tents of the camp
    for (x, y, c) in ((18, -8, "Cloth"), (21, -2, "Cloth2"), (17, 4, "Cloth"), (-17, 6, "Cloth2")):
        cone(2.2, 2.6, loc=(x, y, GROUND_Z), mat=M(c), seg=8)  # noqa: F821
        cyl(0.05, 3.4, loc=(x, y, GROUND_Z + 1.7), mat="M_Wood", seg=5)  # noqa: F821
    for (x, y) in scatter(rng, 14, 12, 36):
        rock((x, y, GROUND_Z), (1.2, 0.9, 0.6), M("Stone2"), seed=rng.randrange(99))  # noqa: F821
    for (x, y) in ((-9.5, -11), (9.5, -11), (-9.5, 11), (9.5, 11)):
        brazier(x, y, 1.1, "M_Gold")
    team_banners("M_Gold")


@env
def env_haunted_graveyard():
    palette("HG_", dict(Grass="#2b3327", Soil="#3a3028", Stone="#6a6c6e", Stone2="#4c4e52", Moss="#3c4a30", Dead="#2e2622", Iron=("#26262a", 0.7, 0.5),
                        Roof="#2a2c3a", Candle=("#ffe6a0", 0, 0.5, "#ffc860", 4.0), Wisp=("#8fffc0", 0, 0.5, "#6affb0", 3.0), Win=("#9fffa0", 0, 0.5, "#6aff80", 2.5)))
    rng = random.Random(61)
    terrain(140, 56, hills(flat=11.5, rise=2.0, amp=1.6, seed=9.1), M("Grass"))
    # gothic chapel with spire
    z0 = GROUND_Z  # noqa: F821
    box((9, 14, 8), loc=(0, 28, z0 + 4), mat=M("Stone2"), bevel=0.08)  # noqa: F821
    flat([(-5.0, 0), (5.0, 0), (0, 5.5)], 14.2, loc=(0, 28, z0 + 8), mat=M("Roof"))  # noqa: F821
    box((5, 5, 14), loc=(0, 20, z0 + 7), mat=M("Stone2"), bevel=0.06)  # noqa: F821
    cone(3.6, 11, loc=(0, 20, z0 + 14), rot=(0, 0, math.pi / 4), mat=M("Roof"), seg=4)  # noqa: F821
    box((0.25, 0.25, 2.0), loc=(0, 20, z0 + 25.6), mat=M("Iron"))  # noqa: F821
    box((1.2, 0.25, 0.25), loc=(0, 20, z0 + 26.0), mat=M("Iron"))  # noqa: F821
    flat([(-1.0, 0), (1.0, 0), (1.0, 3.0), (0, 4.4), (-1.0, 3.0)], 0.15, loc=(0, 17.45, z0), mat="M_Black")  # noqa: F821
    for zz in (6.0, 10.0):
        flat([(-0.6, 0), (0.6, 0), (0.6, 1.6), (0, 2.4), (-0.6, 1.6)], 0.12, loc=(0, 17.45, z0 + zz), mat=M("Win"))  # noqa: F821
    for y in (24, 28, 32):
        for sx in (-1, 1):
            flat([(-0.5, 0), (0.5, 0), (0.5, 2.2), (0, 3.0), (-0.5, 2.2)], 0.12, loc=(sx * 4.52, y, z0 + 2.5), rot=(0, 0, math.pi / 2), mat=M("Win"))  # noqa: F821
            tower(sx * 4.8, 21.3, 0.6, 9, M("Stone2"), roof=M("Roof"), trim=M("Stone"), seg=8, z0=z0, roof_h=3)
    hanging_banner(-1.6, 17.4, z0 + 12, 1.1, 3.0, "ROE_BannerB", -math.pi / 2, trim=M("Iron"))  # noqa: F821
    hanging_banner(1.6, 17.4, z0 + 12, 1.1, 3.0, "ROE_BannerB", -math.pi / 2, trim=M("Iron"))  # noqa: F821
    # mausoleums
    for (x, y) in ((-17, 12), (18, 14), (-20, -12)):
        box((4, 5, 3.4), loc=(x, y, z0 + 1.7), mat=M("Stone"), bevel=0.05)  # noqa: F821
        flat([(-2.4, 0), (2.4, 0), (0, 1.8)], 5.4, loc=(x, y, z0 + 3.4), mat=M("Stone2"))  # noqa: F821
        for sx in (-1, 1):
            column(x + sx * 1.6, y - 2.8, 2.6, 0.22, M("Stone"), cap=M("Stone2"))
        flat([(-0.8, 0), (0.8, 0), (0.8, 1.8), (0, 2.4), (-0.8, 1.8)], 0.1, loc=(x, y - 2.52, z0), mat="M_Black")  # noqa: F821
    # tombstones in rows on both flanks and behind
    for sx in (-1, 1):
        for row in range(3):
            for k in range(6):
                x = sx * (11.5 + row * 2.6) + rng.uniform(-0.3, 0.3)
                y = -9 + k * 3.4 + rng.uniform(-0.4, 0.4)
                tombstone(x, y, rng.uniform(0.9, 1.3), M("Stone") if rng.random() < 0.6 else M("Stone2"), kind=rng.randrange(3),
                          rot=sx * math.pi / 2 + rng.uniform(-0.2, 0.2), lean=rng.uniform(-0.15, 0.15))
    for (x, y) in scatter(rng, 30, 14, 40, avoid=lambda x, y: y > 16 and abs(x) < 8):
        tombstone(x, y, rng.uniform(0.9, 1.3), M("Stone2"), kind=rng.randrange(3), rot=rng.uniform(0, math.tau), lean=rng.uniform(-0.2, 0.2))
    # iron fence around the grounds
    for (p1, p2) in (((-24, -16), (24, -16)), ((-24, -16), (-24, 18)), ((24, -16), (24, 18))):
        fence(p1, p2, 1.6, M("Iron"))
    for (x, y) in scatter(rng, 22, 12, 45, avoid=lambda x, y: y > 16 and abs(x) < 8):
        dead_tree(x, y, rng.uniform(4, 8), M("Dead"), seed=rng.randrange(999))
    # candles and green wisps
    for (x, y) in scatter(rng, 18, 10.3, 14):
        for c in range(3):
            cyl(0.06, 0.25 + c * 0.1, loc=(x + c * 0.15, y, GROUND_Z + 0.12 + c * 0.05), mat=M("Candle"), seg=6)  # noqa: F821
    for (x, y) in ((-10, -10), (10, -10), (-10, 10), (10, 10), (-15, 0), (15, 0)):
        light((x, y, GROUND_Z + 1.2), "#7aff9a", 0.8, 8)  # noqa: F821
        sphere(0.18, loc=(x, y, GROUND_Z + 1.3), mat=M("Wisp"), seg=8, rings=5)  # noqa: F821
    team_banners(M("Iron"))


@env
def env_dwarven_stronghold():
    palette("DS_", dict(Rock=("#4d4641", 0, 0.9), Rock2="#5f5650", Carved=("#7c7166", 0, 0.75), Floor=("#5a524b", 0, 0.8), Floor2="#4b443e",
                        Iron=("#4a4a4e", 0.85, 0.45), Bronze=("#b07a3a", 1.0, 0.35), Gold=("#d9b23c", 1.0, 0.3), Fire=("#ff7a1a", 0, 0.5, "#ff6a10", 6.0),
                        Rune=("#6fd0ff", 0, 0.4, "#4ab8ff", 3.0), Soil="#3a332e", Wood="#5b4130"))
    rng = random.Random(71)
    terrain(140, 56, hills(flat=13, rise=4.0, amp=2.5, seed=3.3, bowl=2.0), M("Rock"))
    paving(0, 12.5, [M("Floor"), M("Floor2"), M("Carved")], seed=7, slab=1.5)
    # mountain wall surrounding the hall, with a carved gateway at +Y
    for k in range(16):
        a = k * math.tau / 16
        if abs(a - math.pi / 2) < 0.35:
            continue
        r = rng.uniform(30, 38)
        peak(math.cos(a) * r, math.sin(a) * r, rng.uniform(10, 14), rng.uniform(18, 30), M("Rock"), snow=M("Rock2"), seed=k + 4, snow_at=0.7)
    z0 = GROUND_Z  # noqa: F821
    box((30, 6, 22), loc=(0, 30, z0 + 10), mat=M("Rock2"))  # noqa: F821
    flat([(-6, 0), (6, 0), (6, 9), (4.5, 11), (0, 12.5), (-4.5, 11), (-6, 9)], 0.6, loc=(0, 26.8, z0), mat=M("Carved"))  # noqa: F821
    flat([(-4.8, 0), (4.8, 0), (4.8, 8), (0, 11), (-4.8, 8)], 0.6, loc=(0, 26.5, z0), mat="M_Black")  # noqa: F821
    for sx in (-1, 1):
        box((2.4, 0.4, 9.5), loc=(sx * 2.45, 26.2, z0 + 4.75), mat=M("Bronze"), bevel=0.05)  # noqa: F821
        for k in range(5):
            box((2.5, 0.5, 0.25), loc=(sx * 2.45, 26.0, z0 + 1 + k * 2), mat=M("Iron"))  # noqa: F821
        # guardian statues: stylised dwarf kings
        x = sx * 9.5
        box((3.4, 3.4, 1.4), loc=(x, 26.5, z0 + 0.7), mat=M("Carved"), bevel=0.08)  # noqa: F821
        cyl(1.6, 6.5, loc=(x, 26.5, z0 + 4.6), mat=M("Carved"), seg=8, r2=1.2)  # noqa: F821
        sphere(1.1, loc=(x, 26.3, z0 + 8.6), mat=M("Carved"), seg=10, rings=7)  # noqa: F821
        cone(1.4, 3.2, loc=(x, 25.4, z0 + 4.4), rot=(math.pi, 0, 0), mat=M("Rock2"), seg=8)  # noqa: F821
        cyl(1.2, 0.6, loc=(x, 26.4, z0 + 9.6), mat=M("Gold"), seg=8)  # noqa: F821
        box((0.5, 0.5, 7.5), loc=(x + sx * 1.9, 26.2, z0 + 4.5), mat=M("Iron"))  # noqa: F821
        box((1.8, 0.8, 1.2), loc=(x + sx * 1.9, 26.2, z0 + 8.4), mat=M("Iron"), bevel=0.05)  # noqa: F821
        hanging_banner(sx * 5.4, 26.6, z0 + 15, 2.0, 6.0, "ROE_BannerB", -math.pi / 2, trim=M("Gold"))
    for k in range(7):
        box((0.6, 0.3, 0.6), loc=(-6 + k * 2, 26.7, z0 + 13.8), rot=(0, math.pi / 4, 0), mat=M("Rune"))  # noqa: F821
    # great stone pillars around the hall
    for k in range(10):
        a = k * math.tau / 10 + math.pi / 10
        x, y = math.cos(a) * 23, math.sin(a) * 23
        if y > 18:
            continue
        cyl(1.1, 16, loc=(x, y, z0 + 8), mat=M("Carved"), seg=8)  # noqa: F821
        cyl(1.5, 1.2, loc=(x, y, z0 + 0.6), mat=M("Rock2"), seg=8)  # noqa: F821
        cyl(1.4, 0.4, loc=(x, y, z0 + 5), mat=M("Bronze"), seg=8)  # noqa: F821
        box((0.8, 0.25, 0.8), loc=(x - math.cos(a) * 1.05, y - math.sin(a) * 1.05, z0 + 3.2), rot=(0, 0, a + math.pi / 2), mat=M("Rune"))  # noqa: F821
    # forges and anvils
    for (x, y, sx) in ((-14, -3, 1), (14, 4, -1)):
        box((3.2, 2.4, 2.2), loc=(x, y, z0 + 1.1), mat=M("Rock2"), bevel=0.1)  # noqa: F821
        flat([(-0.9, 0), (0.9, 0), (0.9, 0.9), (0, 1.4), (-0.9, 0.9)], 0.4, loc=(x + sx * 1.45, y, z0 + 0.3), rot=(0, 0, math.pi / 2), mat=M("Fire"))  # noqa: F821
        cyl(0.6, 4.5, loc=(x, y, z0 + 4.4), mat=M("Rock2"), seg=8, r2=0.4)  # noqa: F821
        light((x + sx * 2.0, y, z0 + 1.2), "#ff7a20", 1.6, 10)
        ax = x + sx * 3.2
        box((0.5, 0.5, 0.7), loc=(ax, y + 1.8, z0 + 0.35), mat=M("Wood"))  # noqa: F821
        box((1.1, 0.45, 0.3), loc=(ax, y + 1.8, z0 + 0.85), mat=M("Iron"), bevel=0.05)  # noqa: F821
        cone(0.22, 0.5, loc=(ax + 0.55, y + 1.8, z0 + 0.85), rot=(0, math.pi / 2, 0), mat=M("Iron"), seg=6)  # noqa: F821
        for k in range(4):
            box((0.9, 0.9, 0.9), loc=(x + rng.uniform(-3, 3), y + sx * rng.uniform(-4, -2.5), z0 + 0.45), rot=(0, 0, rng.uniform(0, 1)), mat=M("Wood"), bevel=0.05)  # noqa: F821
    # gold and gem piles
    for (x, y) in ((-20, 10), (20, -10), (-6, 22), (6, 22)):
        blob((x, y, z0), (1.6, 1.4, 0.7), M("Gold"), seed=int(x + y) % 17, sub=2, amt=0.25)
        crystal_cluster(x + 0.6, y, 0.7, M("Rune"), seed=int(abs(x)), z=z0)
    for (x, y) in scatter(rng, 18, 13, 26):
        rock((x, y, z0), (rng.uniform(0.8, 2), rng.uniform(0.8, 1.6), rng.uniform(0.6, 1.4)), M("Rock2"), seed=rng.randrange(99))  # noqa: F821
    for (x, y) in ((-9.5, -11), (9.5, -11), (-9.5, 11), (9.5, 11), (-13, 13), (13, 13), (-13, -13), (13, -13)):
        brazier(x, y, 1.3, M("Iron"))
    team_banners(M("Iron"))


@env
def env_celestial_temple():
    palette("CT_", dict(Marble=("#eef0f4", 0, 0.35), Marble2=("#d6dae4", 0, 0.4), Gold=("#e0bf52", 1.0, 0.25), Cloud=("#ffffff", 0, 0.95),
                        Cloud2="#e4ebf7", Rock=("#8e8aa0", 0, 0.8), Holy=("#fff2b8", 0, 0.4, "#ffe28a", 4.0), Crystal=("#bfe2ff", 0.1, 0.05, "#a8d8ff", 2.0),
                        Water=("#9fd6ff", 0, 0.03), Soil="#c8cfdc", Leaf="#7fc06a"))
    rng = random.Random(81)
    z0 = GROUND_Z  # noqa: F821
    # floating marble island: top platform, rocky underside, cloud sea below
    lathe([(0, 0), (18, 0), (18.3, -0.25), (18, -0.6), (17, -0.8)], seg=48, loc=(0, 0, z0), mat=M("Marble2"), cap_bottom=False)  # noqa: F821
    cyl(18, 0.02, loc=(0, 0, z0 - 0.005), mat=M("Marble"), seg=48)  # noqa: F821
    peak(0, 0, 17.2, -16, M("Rock"), seed=5, base_z=z0 - 0.8, seg=16)
    torus(14.6, 0.08, loc=(0, 0, z0 + 0.01), mat=M("Gold"), seg=64, seg2=4)  # noqa: F821
    paving(0, 11.5, [M("Marble"), M("Marble2")], seed=9, slab=1.5)
    for k in range(16):
        a = k * math.tau / 16
        box((1.4, 0.18, 0.04), loc=(math.cos(a) * 12.4, math.sin(a) * 12.4, z0 + 0.03), rot=(0, 0, a), mat=M("Gold"))  # noqa: F821
    # colonnade ring with a lintel
    for k in range(20):
        a = k * math.tau / 20 + 0.1
        if abs(math.sin(a)) < 0.25 and math.cos(a) < 0:
            continue
        x, y = math.cos(a) * 16.5, math.sin(a) * 16.5
        column(x, y, 6.5, 0.45, M("Marble"), cap=M("Gold"), broken=(k % 7 == 3))
    # temple at +Y on its own floating island
    lathe([(0, 0), (10, 0), (10.3, -0.3), (9.8, -0.8)], seg=36, loc=(0, 30, z0 + 2), mat=M("Marble2"))  # noqa: F821
    cyl(10, 0.02, loc=(0, 30, z0 + 1.995), mat=M("Marble"), seg=36)  # noqa: F821
    peak(0, 30, 9.6, -10, M("Rock"), seed=8, base_z=z0 + 1.2, seg=12)
    tz = z0 + 2
    for k in range(3):
        box((14 - k * 1.2, 9 - k * 1.2, 0.4), loc=(0, 30, tz + 0.2 + k * 0.4), mat=M("Marble"))  # noqa: F821
    for sx in range(-3, 4):
        for y in (26.5, 33.5):
            x = sx * 1.9
            cyl(0.4, 7, loc=(x, y, tz + 1.2 + 3.5), mat=M("Marble"), seg=12)  # noqa: F821
            box((1.0, 1.0, 0.3), loc=(x, y, tz + 8.3), mat=M("Gold"))  # noqa: F821
    box((14, 8.6, 1.0), loc=(0, 30, tz + 8.9), mat=M("Marble2"))  # noqa: F821
    flat([(-7.4, 0), (7.4, 0), (0, 2.6)], 9.0, loc=(0, 30, tz + 9.4), mat=M("Marble"))  # noqa: F821
    flat([(-5.5, 0.3), (5.5, 0.3), (0, 2.0)], 0.2, loc=(0, 25.45, tz + 9.4), mat=M("Gold"))  # noqa: F821
    lathe([(0, 0), (3.2, 0), (3.0, 1.6), (2.0, 3.0), (0.2, 3.7), (0, 3.8)], seg=20, loc=(0, 30, tz + 11.9), mat=M("Gold"), cap_bottom=True)  # noqa: F821
    flag(0, 30, tz + 18.6, 2.2, 1.1, "ROE_BannerB", M("Gold"), pole_h=2.8, finial=M("Holy"))
    sphere(0.8, loc=(0, 30, tz + 6), mat=M("Holy"), seg=14, rings=8)  # noqa: F821
    light((0, 30, tz + 6), "#ffe9a0", 2.0, 18)
    for sx in (-1, 1):
        hanging_banner(sx * 4.5, 25.2, tz + 8.2, 1.2, 4.0, "ROE_BannerB", -math.pi / 2, trim=M("Gold"))
    # floating crystal islets
    for k in range(9):
        a = k * math.tau / 9 + 0.3
        r = rng.uniform(26, 36)
        x, y, z = math.cos(a) * r, math.sin(a) * r, z0 + rng.uniform(-2, 8)
        if y > 22 and abs(x) < 13:
            continue
        s = rng.uniform(1.5, 3.2)
        cyl(s, 0.4, loc=(x, y, z), mat=M("Marble2"), seg=10)  # noqa: F821
        peak(x, y, s * 0.95, -s * 2.2, M("Rock"), seed=k + 20, base_z=z - 0.2, seg=8)
        crystal_cluster(x, y, s * 0.6, M("Crystal"), seed=k, z=z)
    # cloud sea
    for k in range(34):
        a = rng.uniform(0, math.tau)
        r = rng.uniform(21, 60)
        cloud(math.cos(a) * r, math.sin(a) * r, z0 - rng.uniform(4, 10), rng.uniform(4, 9), M("Cloud") if k % 3 else M("Cloud2"), seed=k)
    for k in range(10):
        a = rng.uniform(0, math.tau)
        r = rng.uniform(40, 70)
        cloud(math.cos(a) * r, math.sin(a) * r, z0 + rng.uniform(4, 18), rng.uniform(4, 8), M("Cloud"), seed=k + 50)
    # holy braziers
    for (x, y) in ((-9.5, -11), (9.5, -11), (-9.5, 11), (9.5, 11)):
        brazier(x, y, 1.2, M("Gold"), fire=M("Holy"), glow="#fff0b0")
    team_banners(M("Gold"))


def build_env(map_id, col):
    ENV_LIGHTS.clear()
    push()  # noqa: F821
    push()  # noqa: F821
    ENV_BUILDERS[map_id]()
    # move the team flags into their own object
    parts = _stack[-1]  # noqa: F821
    flags = [p for p in parts if p[1] in ("ROE_BannerA", "ROE_BannerB")]
    rest = [p for p in parts if p[1] not in ("ROE_BannerA", "ROE_BannerB")]
    _stack[-1] = flags  # noqa: F821
    _stack[-2].extend(rest)  # noqa: F821
    fob = pop_join(f"env_{map_id}_flags")  # noqa: F821
    ob = pop_join(f"env_{map_id}")  # noqa: F821
    link(ob, col)  # noqa: F821
    link(fob, col)  # noqa: F821
    objs = [ob, fob]
    for i, (pos, color, power, rng) in enumerate(ENV_LIGHTS):
        e = bpy.data.objects.new(f"light_{i}", None)  # noqa: F821
        e.location = pos
        e["color"] = color
        e["power"] = power
        e["range"] = rng
        link(e, col)  # noqa: F821
        objs.append(e)
    return objs


def export_envs(ids=None):
    import os
    ids = ids or list(ENV_BUILDERS.keys())
    out = os.path.join(GAME, "assets", "models", "environment")  # noqa: F821
    os.makedirs(out, exist_ok=True)
    os.makedirs(os.path.join(GAME, "blender", "environment"), exist_ok=True)  # noqa: F821
    for mid in ids:
        col = collection("ENV_" + mid)  # noqa: F821
        objs = build_env(mid, col)
        path = os.path.join(out, f"{mid}.glb")
        export_glb(objs, path, draco=True)  # noqa: F821
        bpy.data.libraries.write(os.path.join(GAME, "blender", "environment", f"{mid}.blend"), set(objs), fake_user=True, compress=True)  # noqa: F821
        print(f"ENV {mid:20s} {tri_count(objs):7d} tris {os.path.getsize(path) / 1024:7.1f} KB  lights {len(ENV_LIGHTS)}")  # noqa: F821
        for o in objs:
            bpy.data.objects.remove(o, do_unlink=True)  # noqa: F821
        purge_orphans()  # noqa: F821

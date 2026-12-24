"""
Builds the ice: the seven block types, debris shards, crack overlays and the ice mallet.

Every block is 0.96 x 0.96 on the grid with its top at z = 0 and its bottom at z = -0.55,
so the game can drop one into any cell. Blocks sit in a row here for previewing; the game
moves each template back to the origin before cloning it.
"""
import bpy, bmesh, math, random
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

BLOCK = 0.96
HEIGHT = 0.55
ICE_TYPES = ["Standard", "Cracked", "Reinforced", "Slippery", "Bonus", "Explosive", "Unstable"]


# ----------------------------------------------------------------------------- textures
def tile_noise(size, scale, seed):
    """Tileable fractal noise in 0..1 made by filtering white noise in frequency space."""
    rng = np.random.default_rng(seed)
    white = rng.standard_normal((size, size))
    fy = np.fft.fftfreq(size)[:, None]
    fx = np.fft.fftfreq(size)[None, :]
    f = np.sqrt(fx * fx + fy * fy) + 1e-6
    spectrum = np.fft.fft2(white) / (f ** scale)
    spectrum[0, 0] = 0
    n = np.real(np.fft.ifft2(spectrum))
    n = (n - n.min()) / (n.max() - n.min())
    return n


def frost_texture(path, size=256):
    """Greyscale frost: soft clouds plus fine scratches. Used to vary ice colour and roughness."""
    n = tile_noise(size, 1.6, 7) * 0.7 + tile_noise(size, 0.9, 11) * 0.3
    rng = random.Random(5)
    yy, xx = np.mgrid[0:size, 0:size]
    scratches = np.zeros((size, size))
    for _ in range(70):
        x0, y0 = rng.uniform(0, size), rng.uniform(0, size)
        ang = rng.uniform(0, math.pi)
        ln = rng.uniform(10, 55)
        dx, dy = math.cos(ang), math.sin(ang)
        # distance from each pixel to the segment, with wrap-around for tiling
        px = (xx - x0 + size / 2) % size - size / 2
        py = (yy - y0 + size / 2) % size - size / 2
        t = np.clip(px * dx + py * dy, 0, ln)
        d = np.sqrt((px - t * dx) ** 2 + (py - t * dy) ** 2)
        scratches = np.maximum(scratches, np.clip(1 - d / 0.9, 0, 1) * rng.uniform(0.3, 0.8))
    v = np.clip(n * 0.85 + scratches * 0.35, 0, 1)
    v = 0.8 + 0.2 * v  # a gentle variation, never dirty
    px = np.ones((size, size, 4))
    px[..., 0] = px[..., 1] = px[..., 2] = v
    return save_image("BI_FrostTex", px, size, path)  # noqa: F821


# ----------------------------------------------------------------------------- helpers
def base_block(bm, seed, size=BLOCK, height=HEIGHT, bevel=0.075, top_jitter=0.012, mat=0, chip=None):
    """Chunky bevelled ice block, top at z=0, with a hand-carved wobble."""
    v, f = box(bm, (0, 0, -height / 2), (size, size, height), mat_index=mat)  # noqa: F821
    if chip:
        # knock a corner off: pull the chosen top corner down and in
        cx, cy = chip
        for vert in v:
            if vert.co.z > -0.01 and vert.co.x * cx > 0 and vert.co.y * cy > 0:
                vert.co.z -= 0.14
                vert.co.x -= 0.09 * cx
                vert.co.y -= 0.09 * cy
    edges = list({e for vert in v for e in vert.link_edges})
    res = bmesh.ops.bevel(bm, geom=edges + v, offset=bevel, segments=2, affect="EDGES", profile=0.6)
    allv = list({x for x in bm.verts if -height - 0.01 <= x.co.z <= 0.01 and abs(x.co.x) <= size and abs(x.co.y) <= size})
    rnd = random.Random(seed)
    for x in allv:
        if x.co.z > -0.02:
            x.co.z += rnd.uniform(-top_jitter, top_jitter * 0.4)
        x.co.x += rnd.uniform(-0.008, 0.008)
        x.co.y += rnd.uniform(-0.008, 0.008)
    faces = list({fc for x in allv for fc in x.link_faces})
    for fc in faces:
        fc.material_index = mat
    box_uv(bm, faces, 1.0)  # noqa: F821
    return allv, faces


def blob(bm, centre, radius, z, mat, seed, points=14, lift=0.012, wobble=0.25):
    """A flat irregular patch (snow, puddle) lying on the top face."""
    rnd = random.Random(seed)
    ring = []
    for i in range(points):
        a = math.tau * i / points
        r = radius * (1 + rnd.uniform(-wobble, wobble))
        ring.append(bm.verts.new((centre[0] + math.cos(a) * r, centre[1] + math.sin(a) * r, z + lift)))
    c = bm.verts.new((centre[0], centre[1], z + lift * 1.6))
    faces = []
    for i in range(points):
        f = bm.faces.new((ring[i], ring[(i + 1) % points], c))
        f.material_index = mat
        faces.append(f)
    # soft rim dropping to the surface
    rim = []
    for i in range(points):
        p = ring[i].co
        d = (p.xy - Vector(centre[:2])).normalized()
        rim.append(bm.verts.new((p.x + d.x * 0.02, p.y + d.y * 0.02, z - 0.004)))
    for i in range(points):
        f = bm.faces.new((rim[i], rim[(i + 1) % points], ring[(i + 1) % points], ring[i]))
        f.material_index = mat
        faces.append(f)
    box_uv(bm, faces, 1.0)  # noqa: F821
    return faces


def strip(bm, pts, width, z, mat, lift=0.006):
    """Flat ribbon along a polyline, used for cracks and swirls."""
    vs = []
    for i, p in enumerate(pts):
        p = Vector((p[0], p[1]))
        a = Vector(pts[max(0, i - 1)][:2])
        b = Vector(pts[min(len(pts) - 1, i + 1)][:2])
        d = (b - a).normalized()
        nrm = Vector((-d.y, d.x))
        w = width * (1 - abs(i / (len(pts) - 1) - 0.5) * 1.2)
        vs.append((bm.verts.new((p.x + nrm.x * w, p.y + nrm.y * w, z + lift)),
                   bm.verts.new((p.x - nrm.x * w, p.y - nrm.y * w, z + lift))))
    faces = []
    for i in range(len(vs) - 1):
        f = bm.faces.new((vs[i][0], vs[i][1], vs[i + 1][1], vs[i + 1][0]))
        f.material_index = mat
        faces.append(f)
    box_uv(bm, faces, 1.0)  # noqa: F821
    return faces


def crack_paths(seed, count, length, start=(0, 0)):
    rnd = random.Random(seed)
    paths = []
    for k in range(count):
        ang = math.tau * k / count + rnd.uniform(-0.4, 0.4)
        p = Vector(start)
        pts = [tuple(p)]
        steps = rnd.randint(3, 5)
        for s in range(steps):
            ang += rnd.uniform(-0.6, 0.6)
            p = p + Vector((math.cos(ang), math.sin(ang))) * length / steps
            p.x = max(-0.43, min(0.43, p.x))
            p.y = max(-0.43, min(0.43, p.y))
            pts.append(tuple(p))
        paths.append(pts)
        if rnd.random() < 0.6 and len(pts) > 2:
            mid = Vector(pts[len(pts) // 2])
            a2 = ang + rnd.choice((-1, 1)) * rnd.uniform(0.7, 1.2)
            paths.append([tuple(mid), tuple(mid + Vector((math.cos(a2), math.sin(a2))) * length * 0.35)])
    return paths


# ----------------------------------------------------------------------------- cracks
# A crack is a thin dark core line inside a wider pale band (the fracture catching the
# light). Both are ribbons laid onto the block itself: every vertex is dropped onto the
# surface below it, so a crack dips into bumps, rolls over the bevelled edge and stops
# where the block ends instead of hanging in the air.
def crack_tree(seed, count, length, start=(0, 0), limit=0.47):
    """Branching crack paths from start. A path that reaches the block's edge ends there."""
    rnd = random.Random(seed)
    paths = []
    for k in range(count):
        ang = math.tau * k / count + rnd.uniform(-0.4, 0.4)
        p = Vector(start)
        pts = [p.copy()]
        steps = rnd.randint(3, 5)
        for _ in range(steps):
            ang += rnd.uniform(-0.6, 0.6)
            q = p + Vector((math.cos(ang), math.sin(ang))) * length / steps
            over = max(abs(q.x), abs(q.y))
            if over > limit:
                # stop exactly at the edge
                t = (limit - max(abs(p.x), abs(p.y))) / max(1e-6, over - max(abs(p.x), abs(p.y)))
                pts.append(p + (q - p) * max(0.0, min(1.0, t)))
                break
            p = q
            pts.append(p.copy())
        if len(pts) < 2:
            continue
        paths.append(pts)
        if rnd.random() < 0.6 and len(pts) > 2:
            mid = pts[len(pts) // 2]
            a2 = ang + rnd.choice((-1, 1)) * rnd.uniform(0.7, 1.2)
            end = mid + Vector((math.cos(a2), math.sin(a2))) * length * 0.35
            end.x = max(-limit, min(limit, end.x))
            end.y = max(-limit, min(limit, end.y))
            paths.append([mid.copy(), end])
    return paths


def jagged(pts, seed, step=0.018, jag=0.0055):
    """Resample a path every step metres with a little sideways zig-zag."""
    rnd = random.Random(seed)
    out = [Vector(pts[0][:2])]
    for a, b in zip(pts, pts[1:]):
        a, b = Vector(a[:2]), Vector(b[:2])
        d = b - a
        n = max(1, int(d.length / step))
        perp = Vector((-d.y, d.x)).normalized() if d.length > 1e-6 else Vector((0, 0))
        for k in range(1, n + 1):
            q = a + d * (k / n)
            if k < n:
                q = q + perp * rnd.uniform(-jag, jag)
            out.append(q)
    return out


def surface_of(bm):
    """surf(x, y) -> (point, normal) on the top of what's in bm so far, or None off the block."""
    bm.normal_update()
    tree = BVHTree.FromBMesh(bm)

    def surf(x, y):
        loc, nrm, _, _ = tree.ray_cast(Vector((x, y, 1.0)), Vector((0, 0, -1)))
        if loc is None or nrm.z < 0.15:
            return None
        return loc, nrm
    return surf


def crack_ribbon(bm, pts, width, mat, surf, lift):
    """A ribbon along pts, tapering to a point, laid on surf. Stops where it leaves the block."""
    n = len(pts)
    rows = []
    for i, p in enumerate(pts):
        a, b = pts[max(0, i - 1)], pts[min(n - 1, i + 1)]
        d = b - a
        d = d.normalized() if d.length > 1e-9 else Vector((1, 0))
        side = Vector((-d.y, d.x))
        t = i / max(1, n - 1)
        w = max(width * 0.06, width * (1 - t) ** 0.8)
        row = []
        for sgn in (1, -1):
            q = p + side * w * sgn
            hit = surf(q.x, q.y)
            if hit is None:
                break
            row.append(hit[0] + hit[1] * lift)
        if len(row) < 2:
            break
        rows.append(row)
    vs = [[bm.verts.new(c) for c in r] for r in rows]
    faces = []
    for i in range(len(vs) - 1):
        f = bm.faces.new((vs[i][0], vs[i][1], vs[i + 1][1], vs[i + 1][0]))
        f.material_index = mat
        faces.append(f)
    box_uv(bm, faces, 1.0)  # noqa: F821
    return faces


def lay_cracks(bm, paths, surf, core, halo, I, seed):
    """Each path as a pale fracture band with a dark line down its middle."""
    for k, pts in enumerate(paths):
        line = jagged(pts, seed * 100 + k)
        crack_ribbon(bm, line, halo, I["BI_CrackGlow"], surf, 0.004)
        crack_ribbon(bm, line, core, I["BI_Crack"], surf, 0.007)


# ----------------------------------------------------------------------------- blocks
def build_blocks(col, M):
    objs = []

    def make(name, builder, idx):
        bm = new_bm()  # noqa: F821
        builder(bm)
        ob = bm_to_object(bm, "Ice_" + name, col, MATS_LIST, smooth=False)  # noqa: F821
        ob.location = (idx * 1.3 - 3.9, 0, 0)
        ob["iceType"] = name.lower()
        objs.append(ob)
        return ob

    I = {n: i for i, n in enumerate(MAT_NAMES)}

    def standard(bm):
        base_block(bm, 1, mat=I["BI_Ice"])
        blob(bm, (0.2, -0.16), 0.17, 0.0, I["BI_Snow"], 3)
        blob(bm, (-0.25, 0.24), 0.09, 0.0, I["BI_Snow"], 4)

    def cracked(bm):
        base_block(bm, 2, mat=I["BI_IceCracked"], chip=(1, -1), top_jitter=0.02)
        surf = surface_of(bm)
        lay_cracks(bm, crack_tree(21, 4, 0.46, start=(0.05, 0.02)), surf, 0.012, 0.036, I, 21)
        blob(bm, (-0.22, 0.2), 0.08, 0.0, I["BI_Snow"], 8)

    def reinforced(bm):
        base_block(bm, 3, mat=I["BI_IceDeep"], bevel=0.09)
        # frost bands wrapped round the sides
        for z in (-0.17, -0.38):
            v, f = box(bm, (0, 0, z), (BLOCK + 0.02, BLOCK + 0.02, 0.05), mat_index=I["BI_Frost"])  # noqa: F821
            bmesh.ops.bevel(bm, geom=list({e for x in v for e in x.link_edges}), offset=0.03, segments=2, affect="EDGES")
        # raised shield emblem on top with a frost diamond
        cylinder(bm, (0, 0, 0.02), 0.27, 0.24, 0.05, segs=6, mat_index=I["BI_Frost"], matrix=rot(0, 0, 30))  # noqa: F821
        cylinder(bm, (0, 0, 0.05), 0.15, 0.1, 0.025, segs=4, mat_index=I["BI_IceDeep"])  # noqa: F821
        # packed-snow studs on the corners
        for sx in (-1, 1):
            for sy in (-1, 1):
                ellipsoid(bm, (sx * 0.36, sy * 0.36, 0.0), (0.06, 0.06, 0.035), segs=8, rings=5, mat_index=I["BI_Frost"])  # noqa: F821

    def slippery(bm):
        base_block(bm, 4, mat=I["BI_IceSlick"], top_jitter=0.004)
        blob(bm, (0.0, 0.0), 0.3, 0.0, I["BI_Water"], 12, points=18, lift=0.006, wobble=0.18)
        rnd = random.Random(9)
        for k in range(3):
            a0 = k * math.tau / 3 + 0.4
            pts = [(math.cos(a0 + t * 1.6) * (0.36 - t * 0.12), math.sin(a0 + t * 1.6) * (0.36 - t * 0.12))
                   for t in (i / 6 for i in range(7))]
            strip(bm, pts, 0.014, 0.0, I["BI_Frost"], lift=0.01)

    def bonus(bm):
        base_block(bm, 5, mat=I["BI_IceClear"], top_jitter=0.006)
        # a golden fish frozen inside
        body_v, _ = ellipsoid(bm, (0, 0, -0.24), (0.27, 0.1, 0.15), segs=16, rings=10, mat_index=I["BI_Gold"],  # noqa: F821
                              matrix=rot(0, 0, 30))  # noqa: F821
        for v in body_v:
            pass
        tail = rot(0, 0, 30) @ Matrix.Translation((0.31, 0, 0))  # noqa: F821
        cylinder(bm, (0, 0, -0.24), 0.15, 0.01, 0.14, segs=4, mat_index=I["BI_Gold"],  # noqa: F821
                 matrix=Matrix.Translation(tail.to_translation()) @ rot(0, 90, 30) @ Matrix.Diagonal((1, 0.25, 1, 1)))  # noqa: F821
        eye = (rot(0, 0, 30) @ Vector((-0.17, -0.085, 0.04, 1))).to_3d() + Vector((0, 0, -0.24))  # noqa: F821
        ellipsoid(bm, eye, (0.022, 0.012, 0.022), segs=8, rings=6, mat_index=I["BI_Crack"])  # noqa: F821
        fin = (rot(0, 0, 30) @ Vector((0.02, 0, 0.1, 1))).to_3d() + Vector((0, 0, -0.24))  # noqa: F821
        ellipsoid(bm, fin, (0.07, 0.012, 0.04), segs=8, rings=5, mat_index=I["BI_Gold"], matrix=rot(0, -20, 30))  # noqa: F821
        # sparkle studs on top
        for (x, y) in ((0.28, 0.25), (-0.3, -0.2), (0.25, -0.3)):
            cylinder(bm, (x, y, 0.01), 0.035, 0.0, 0.05, segs=4, mat_index=I["BI_Gold"])  # noqa: F821

    def explosive(bm):
        base_block(bm, 6, mat=I["BI_IceClear"], top_jitter=0.006)
        # glowing core crystal cluster
        for k, (x, y, s, tilt) in enumerate(((0, 0, 1.0, 0), (0.12, 0.08, 0.6, 25), (-0.1, -0.1, 0.65, -22), (-0.08, 0.13, 0.5, 30))):
            cylinder(bm, (x, y, -0.27), 0.1 * s, 0.0, 0.42 * s, segs=6, mat_index=I["BI_Core"], matrix=rot(tilt, tilt * 0.5, k * 20))  # noqa: F821
            cylinder(bm, (x, y, -0.27 - 0.42 * s * 0.5), 0.0, 0.1 * s, 0.14 * s, segs=6, mat_index=I["BI_Core"], matrix=rot(tilt, tilt * 0.5, k * 20))  # noqa: F821
        # warning chevrons around the top edge
        for k in range(4):
            a = k * math.pi / 2
            m = rot(0, 0, math.degrees(a))  # noqa: F821
            pts = [(m @ Vector((x, y, 0))).xy for (x, y) in ((-0.12, 0.3), (0.0, 0.38), (0.12, 0.3))]
            strip(bm, [tuple(p) for p in pts], 0.03, 0.0, I["BI_Warn"], lift=0.012)
        # crystal spikes poking out of the top
        for (x, y, h) in ((0.3, 0.3, 0.12), (-0.32, 0.28, 0.09), (0.28, -0.31, 0.1), (-0.3, -0.3, 0.13)):
            cylinder(bm, (x, y, h / 2 - 0.01), 0.045, 0.0, h, segs=5, mat_index=I["BI_Core"])  # noqa: F821

    def unstable(bm):
        base_block(bm, 7, size=0.92, height=0.5, mat=I["BI_Slush"], top_jitter=0.03, bevel=0.06)
        # tilt the whole block slightly: it doesn't sit square
        bmesh.ops.transform(bm, matrix=rot(4, -3, 6), verts=bm.verts[:])  # noqa: F821
        surf = surface_of(bm)
        blob(bm, (0.15, 0.1), 0.2, 0.0, I["BI_SlushDark"], 13, lift=0.01, wobble=0.35)
        blob(bm, (-0.25, -0.22), 0.11, 0.0, I["BI_SlushDark"], 14, lift=0.012, wobble=0.35)
        lay_cracks(bm, crack_tree(31, 2, 0.8, start=(-0.4, 0.0), limit=0.43), surf, 0.014, 0.04, I, 31)
        # bubbles of slush on the sides
        rnd = random.Random(17)
        for k in range(10):
            a = rnd.uniform(0, math.tau)
            ellipsoid(bm, (math.cos(a) * 0.47, math.sin(a) * 0.47, rnd.uniform(-0.45, -0.1)), (0.035, 0.035, 0.035),  # noqa: F821
                      segs=6, rings=4, mat_index=I["BI_Frost"])

    for i, (n, fn) in enumerate(zip(ICE_TYPES, (standard, cracked, reinforced, slippery, bonus, explosive, unstable))):
        make(n, fn, i)
    return objs


def build_shards(col):
    I = {n: i for i, n in enumerate(MAT_NAMES)}
    objs = []
    rnd = random.Random(42)
    for k in range(5):
        bm = new_bm()  # noqa: F821
        pts = []
        sx, sy, sz = rnd.uniform(0.16, 0.3), rnd.uniform(0.12, 0.24), rnd.uniform(0.1, 0.22)
        for _ in range(11):
            pts.append(bm.verts.new((rnd.uniform(-sx, sx), rnd.uniform(-sy, sy), rnd.uniform(-sz, sz))))
        bmesh.ops.convex_hull(bm, input=pts)
        for v in [v for v in bm.verts if not v.link_faces]:
            bm.verts.remove(v)
        for f in bm.faces:
            f.material_index = I["BI_Ice"]
        box_uv(bm, bm.faces[:], 1.0)  # noqa: F821
        ob = bm_to_object(bm, f"Shard_{k}", col, MATS_LIST, smooth=False)  # noqa: F821
        ob.location = (k * 0.6 - 1.2, 2.0, 0)
        objs.append(ob)
    return objs


def build_cracks(col):
    """Damage overlays for the top face: three stages, each adding to the last.
    They're laid on a standard block here; the game re-fits them to each block type's own
    top (see Platform.crackFor) and turns them in quarter turns so they stay on the block."""
    I = {n: i for i, n in enumerate(MAT_NAMES)}
    ref = new_bm()  # noqa: F821
    base_block(ref, 1, mat=I["BI_Ice"])
    surf = surface_of(ref)
    objs = []
    seeds = [(51, 3, 0.3), (52, 5, 0.42), (53, 7, 0.5)]
    acc = []
    for stage, (seed, count, ln) in enumerate(seeds):
        acc.append(crack_tree(seed, count, ln, start=(random.Random(seed).uniform(-0.05, 0.05), 0.0)))
        bm = new_bm()  # noqa: F821
        for k, paths in enumerate(acc):
            # older cracks widen as the block takes more hits
            lay_cracks(bm, paths, surf, 0.01 + stage * 0.003, 0.03 + stage * 0.007, I, 50 + k)
        ob = bm_to_object(bm, f"Crack_{stage + 1}", col, MATS_LIST, smooth=False)  # noqa: F821
        ob.location = (stage * 1.3 - 1.3, -2.0, 0)
        objs.append(ob)
    return objs


def build_hammer(col):
    """Cartoon ice mallet. Origin at the bottom of the grip; head along +Z, striking face toward -Y."""
    I = {n: i for i, n in enumerate(MAT_NAMES)}
    bm = new_bm()  # noqa: F821
    cylinder(bm, (0, 0, 0.42), 0.032, 0.028, 0.84, segs=12, mat_index=I["TL_Wood"])  # noqa: F821
    cylinder(bm, (0, 0, 0.12), 0.042, 0.042, 0.22, segs=12, mat_index=I["TL_Grip"])  # noqa: F821
    for z in (0.04, 0.09, 0.14, 0.19):
        cylinder(bm, (0, 0, z), 0.046, 0.046, 0.012, segs=12, mat_index=I["TL_GripDark"])  # noqa: F821
    ellipsoid(bm, (0, 0, -0.005), (0.05, 0.05, 0.03), segs=12, rings=6, mat_index=I["TL_Grip"])  # noqa: F821
    # the head: a chunky barrel lying along Y with steel caps and a blue band
    head = rot(90, 0, 0)  # noqa: F821
    cylinder(bm, (0, 0, 0.86), 0.13, 0.13, 0.38, segs=20, mat_index=I["TL_Steel"], matrix=head)  # noqa: F821
    cylinder(bm, (0, 0, 0.86), 0.138, 0.138, 0.08, segs=20, mat_index=I["TL_Band"], matrix=head)  # noqa: F821
    for s in (-1, 1):
        cylinder(bm, (0, s * 0.2, 0.86), 0.118, 0.105, 0.04, segs=20, mat_index=I["TL_SteelDark"], matrix=head)  # noqa: F821
    ob = bm_to_object(bm, "IceHammer", col, MATS_LIST, smooth=True)  # noqa: F821
    ob.location = (4.5, 2.0, 0)
    return ob


MAT_NAMES = ["BI_Ice", "BI_IceCracked", "BI_IceDeep", "BI_Frost", "BI_Snow", "BI_Crack", "BI_CrackGlow", "BI_IceSlick",
             "BI_Water", "BI_IceClear", "BI_Gold", "BI_Core", "BI_Warn", "BI_Slush", "BI_SlushDark",
             "TL_Wood", "TL_Grip", "TL_GripDark", "TL_Steel", "TL_SteelDark", "TL_Band"]
MATS_LIST = []


def build_ice():
    global MATS_LIST
    sc = use_scene("BTI_Ice")  # noqa: F821
    clear_scene(sc)  # noqa: F821
    purge_orphans()  # noqa: F821
    col = collection(sc, "BI_Ice")  # noqa: F821
    frost = frost_texture(os.path.join(GAME, "blender", "textures", "ice_frost.png"))  # noqa: F821
    spec = {
        "BI_Ice": dict(color="#8fd8f7", rough=0.12, base_img=frost),
        "BI_IceCracked": dict(color="#bfe8fa", rough=0.3, base_img=frost),
        "BI_IceDeep": dict(color="#3a7fd0", rough=0.1, base_img=frost),
        "BI_Frost": dict(color="#eaf8ff", rough=0.75),
        "BI_Snow": dict(color="#f8fcff", rough=0.9),
        "BI_Crack": dict(color="#1d5a8e", rough=0.4),
        "BI_CrackGlow": dict(color="#e9fbff", rough=0.3, emit="#bff3ff", strength=0.6),
        "BI_IceSlick": dict(color="#5fe3f2", rough=0.03, base_img=frost),
        "BI_Water": dict(color="#2fa8e6", rough=0.0, emit="#0b4f7a", strength=0.25),
        "BI_IceClear": dict(color="#d2f3ff", rough=0.05, alpha=0.42),
        "BI_Gold": dict(color="#ffc53a", metal=1.0, rough=0.22, emit="#7a4d00", strength=0.4),
        "BI_Core": dict(color="#ff5a1f", rough=0.2, emit="#ff3a00", strength=3.0),
        "BI_Warn": dict(color="#ffb21f", rough=0.4, emit="#ff8a00", strength=0.8),
        "BI_Slush": dict(color="#a9c9c9", rough=0.55, base_img=frost),
        "BI_SlushDark": dict(color="#7fa5a8", rough=0.7),
        "TL_Wood": dict(color="#a8693a", rough=0.6),
        "TL_Grip": dict(color="#d83a3a", rough=0.5),
        "TL_GripDark": dict(color="#8e1f24", rough=0.55),
        "TL_Steel": dict(color="#c7d3df", metal=0.9, rough=0.28),
        "TL_SteelDark": dict(color="#7f8d9b", metal=0.9, rough=0.35),
        "TL_Band": dict(color="#29a8e8", rough=0.35, emit="#0e5f8f", strength=0.3),
    }
    MATS_LIST = []
    for n in MAT_NAMES:
        s = dict(spec[n])
        MATS_LIST.append(material(n, s.pop("color"), s.pop("metal", 0.0), s.pop("rough", 0.5), **s))  # noqa: F821
    globals()["MATS_LIST"] = MATS_LIST
    blocks = build_blocks(col, None)
    shards = build_shards(col)
    cracks = build_cracks(col)
    hammer = build_hammer(col)
    return sc, blocks + shards + cracks + [hammer]


def export_ice(sc, objs):
    path = os.path.join(GAME, "assets", "models", "ice.glb")  # noqa: F821
    return path, export_glb(sc, path, objs)  # noqa: F821

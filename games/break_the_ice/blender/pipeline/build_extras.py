"""
Builds the extras: score power-ups that appear on the ice, and the environmental hazards.

Power-ups (origin at the bottom centre, about 0.5 tall, front toward -Y):
  PU_Fish     golden fish          +250 points
  PU_Gem      ice diamond          +750 points
  PU_Star     combo star           combo +2
  PU_Double   x2 coin              double points for a while

Hazards:
  HZ_Fish     leaping fish, head toward -Y, with a separate HZ_FishTail child to flap
  HZ_Wave     a curling wave crest 9 wide, rolling toward -Y, water line at z = 0
  HZ_Berg     a small iceberg that drifts into the floe, water line at z = 0
"""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix

MAT_SPEC = {
    "PU_Gold": dict(color="#ffc53a", metal=1.0, rough=0.2, emit="#a86a00", strength=0.6),
    "PU_GoldDeep": dict(color="#e08a12", metal=1.0, rough=0.3, emit="#5a3200", strength=0.3),
    "PU_Gem": dict(color="#8af0ff", metal=0.2, rough=0.04, emit="#27b8ff", strength=1.2),
    "PU_GemDeep": dict(color="#4f7cff", metal=0.2, rough=0.06, emit="#2244ff", strength=0.9),
    "PU_Star": dict(color="#ffe14a", metal=0.6, rough=0.25, emit="#ffb400", strength=1.4),
    "PU_Red": dict(color="#ff4a5c", rough=0.35, emit="#a0102a", strength=0.4),
    "PU_White": dict(color="#ffffff", rough=0.35, emit="#ffffff", strength=0.4),
    "PU_Dark": dict(color="#13213f", rough=0.4),
    "HZ_FishBody": dict(color="#4c86c8", metal=0.55, rough=0.3),
    "HZ_FishBelly": dict(color="#e8f4ff", metal=0.2, rough=0.35),
    "HZ_FishFin": dict(color="#ff8a3a", rough=0.45),
    "HZ_Eye": dict(color="#ffffff", rough=0.2),
    "HZ_Pupil": dict(color="#0c1424", rough=0.1),
    "HZ_Mouth": dict(color="#7a2238", rough=0.6),
    "HZ_Water": dict(color="#2ea6e6", rough=0.04, emit="#0a5c96", strength=0.35),
    "HZ_WaterDeep": dict(color="#0f62ad", rough=0.06, emit="#062f5c", strength=0.25),
    "HZ_Foam": dict(color="#f4fbff", rough=0.8, emit="#cfefff", strength=0.15),
    "HZ_Snow": dict(color="#f6fbff", rough=0.85),
    "HZ_BergIce": dict(color="#9fe0fa", rough=0.18),
    "HZ_BergShade": dict(color="#4ea3d8", rough=0.25),
}
MAT_NAMES = list(MAT_SPEC)
I = {n: i for i, n in enumerate(MAT_NAMES)}
MATS = []


def obj(bm, name, col, smooth=True, loc=(0, 0, 0)):
    ob = bm_to_object(bm, name, col, MATS, smooth=smooth)  # noqa: F821
    ob.location = loc
    return ob


def recolor(faces, index):
    for f in faces:
        f.material_index = index


# ----------------------------------------------------------------------------- power-ups
def pu_fish(col):
    bm = new_bm()  # noqa: F821
    zc = 0.26
    ellipsoid(bm, (0, 0, zc), (0.21, 0.075, 0.13), segs=20, rings=12, mat_index=I["PU_Gold"])  # noqa: F821
    # tail fin: a flattened, flared cone at +X
    cylinder(bm, (0.27, 0, zc), 0.02, 0.13, 0.14, segs=12, mat_index=I["PU_GoldDeep"],  # noqa: F821
             matrix=rot(0, 90, 0) @ Matrix.Diagonal((1, 0.22, 1, 1)))  # noqa: F821
    ellipsoid(bm, (0.02, 0, zc + 0.13), (0.09, 0.014, 0.05), segs=10, rings=6, mat_index=I["PU_GoldDeep"], matrix=rot(0, -18, 0))  # noqa: F821
    ellipsoid(bm, (0.02, 0, zc - 0.12), (0.06, 0.012, 0.035), segs=10, rings=6, mat_index=I["PU_GoldDeep"], matrix=rot(0, 20, 0))  # noqa: F821
    for s in (-1, 1):
        ellipsoid(bm, (-0.12, s * 0.06, zc + 0.035), (0.032, 0.02, 0.032), segs=10, rings=6, mat_index=I["PU_White"])  # noqa: F821
        ellipsoid(bm, (-0.128, s * 0.077, zc + 0.035), (0.017, 0.008, 0.019), segs=8, rings=5, mat_index=I["PU_Dark"])  # noqa: F821
        # gill stripe
        ellipsoid(bm, (-0.06, s * 0.066, zc), (0.012, 0.012, 0.08), segs=8, rings=5, mat_index=I["PU_GoldDeep"])  # noqa: F821
    ellipsoid(bm, (-0.205, 0, zc - 0.02), (0.018, 0.03, 0.012), segs=8, rings=5, mat_index=I["PU_Dark"])  # noqa: F821
    return obj(bm, "PU_Fish", col, loc=(0, 0, 0))


def pu_gem(col):
    """A brilliant-cut diamond, flat shaded, standing on its tip."""
    bm = new_bm()  # noqa: F821
    n = 8
    lift = 0.06
    table = [bm.verts.new((math.cos(math.tau * i / n) * 0.11, math.sin(math.tau * i / n) * 0.11, lift + 0.4)) for i in range(n)]
    crown = [bm.verts.new((math.cos(math.tau * (i + 0.5) / n) * 0.19, math.sin(math.tau * (i + 0.5) / n) * 0.19, lift + 0.33)) for i in range(n)]
    gird = [bm.verts.new((math.cos(math.tau * i / n) * 0.22, math.sin(math.tau * i / n) * 0.22, lift + 0.27)) for i in range(n)]
    culet = bm.verts.new((0, 0, lift))
    faces = [bm.faces.new(table)]
    for i in range(n):
        j = (i + 1) % n
        faces.append(bm.faces.new((table[i], crown[i], table[j])))
        faces.append(bm.faces.new((crown[i], gird[j], table[j])))
        faces.append(bm.faces.new((gird[i], gird[j], crown[i])))
        faces.append(bm.faces.new((table[i], gird[i], crown[i])))
        faces.append(bm.faces.new((gird[j], gird[i], culet)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    for f in bm.faces:
        f.normal_update()
        f.material_index = I["PU_Gem"] if f.normal.z > -0.2 else I["PU_GemDeep"]
    return obj(bm, "PU_Gem", col, smooth=False, loc=(0.8, 0, 0))


def pu_star(col):
    """A chunky five-point star standing up, facing -Y, with a bevelled rim."""
    bm = new_bm()  # noqa: F821
    pts = []
    for k in range(10):
        a = math.pi / 2 + k * math.tau / 10
        r = 0.25 if k % 2 == 0 else 0.11
        pts.append((math.cos(a) * r, math.sin(a) * r))
    zc = 0.28
    depth = 0.05
    front = [bm.verts.new((x, -depth, zc + y)) for x, y in pts]
    back = [bm.verts.new((x, depth, zc + y)) for x, y in pts]
    cf = bm.verts.new((0, -depth - 0.045, zc))
    cb = bm.verts.new((0, depth + 0.045, zc))
    for k in range(10):
        j = (k + 1) % 10
        bm.faces.new((front[k], front[j], cf))
        bm.faces.new((back[j], back[k], cb))
        bm.faces.new((front[j], front[k], back[k], back[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    recolor(bm.faces, I["PU_Star"])
    for s in (-1, 1):
        ellipsoid(bm, (s * 0.045, -depth - 0.03, zc + 0.03), (0.018, 0.012, 0.03), segs=8, rings=5, mat_index=I["PU_Dark"])  # noqa: F821
    # a little smile
    cylinder(bm, (0, -depth - 0.028, zc - 0.035), 0.04, 0.04, 0.01, segs=12, mat_index=I["PU_Dark"],  # noqa: F821
             matrix=rot(90, 0, 0) @ Matrix.Diagonal((1, 0.45, 1, 1)))  # noqa: F821
    return obj(bm, "PU_Star", col, smooth=False, loc=(1.6, 0, 0))


def pu_double(col):
    """A thick gold coin standing up, facing -Y, with a raised red x2 on both faces."""
    bm = new_bm()  # noqa: F821
    zc = 0.27
    face = rot(90, 0, 0)  # noqa: F821
    cylinder(bm, (0, 0, zc), 0.24, 0.24, 0.07, segs=32, mat_index=I["PU_Gold"], matrix=face)  # noqa: F821
    for s in (-1, 1):
        cylinder(bm, (0, s * 0.036, zc), 0.2, 0.2, 0.012, segs=32, mat_index=I["PU_GoldDeep"], matrix=face)  # noqa: F821
    ob = obj(bm, "PU_Double", col, smooth=True, loc=(2.4, 0, 0))
    # raised "x2" text on both sides, merged into the coin
    for s in (-1, 1):
        cu = bpy.data.curves.new("PU_x2_text", "FONT")
        cu.body = "x2"
        cu.align_x = "CENTER"
        cu.align_y = "CENTER"
        cu.size = 0.24
        cu.extrude = 0.018
        cu.bevel_depth = 0.004
        t = bpy.data.objects.new("PU_x2_tmp", cu)
        col.objects.link(t)
        t.rotation_euler = (math.radians(90), 0, 0 if s < 0 else math.pi)
        t.location = (2.4, s * 0.06, zc + 0.005)
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(t.evaluated_get(dg))
        me.transform(t.matrix_world)
        me.transform(ob.matrix_world.inverted())
        bm2 = bmesh.new()
        bm2.from_mesh(ob.data)
        n0 = len(bm2.verts)
        bm2.from_mesh(me)
        bm2.verts.ensure_lookup_table()
        new_faces = {f for v in bm2.verts[n0:] for f in v.link_faces}
        recolor(new_faces, I["PU_Red"])
        bm2.to_mesh(ob.data)
        bm2.free()
        bpy.data.objects.remove(t, do_unlink=True)
        bpy.data.curves.remove(cu)
        bpy.data.meshes.remove(me)
    for p in ob.data.polygons:
        p.use_smooth = p.material_index != I["PU_Red"]
    return ob


# ----------------------------------------------------------------------------- hazards
def hz_fish(col):
    """A big silly fish, about 0.9 long, head toward -Y. The tail is a child so it can flap."""
    bm = new_bm()  # noqa: F821
    verts, faces = ellipsoid(bm, (0, 0, 0), (0.17, 0.42, 0.21), segs=24, rings=14, mat_index=I["HZ_FishBody"])  # noqa: F821
    for f in faces:
        f.normal_update()
        cz = sum(v.co.z for v in f.verts) / len(f.verts)
        if cz < -0.06:
            f.material_index = I["HZ_FishBelly"]
    # taper toward the tail
    for v in verts:
        if v.co.y > 0:
            k = 1 - 0.45 * (v.co.y / 0.42) ** 2
            v.co.x *= k
            v.co.z *= k
    ellipsoid(bm, (0, 0.06, 0.2), (0.025, 0.17, 0.11), segs=10, rings=6, mat_index=I["HZ_FishFin"], matrix=rot(-20, 0, 0))  # dorsal  # noqa: F821
    ellipsoid(bm, (0, 0.16, -0.17), (0.02, 0.09, 0.06), segs=8, rings=5, mat_index=I["HZ_FishFin"], matrix=rot(25, 0, 0))  # noqa: F821
    for s in (-1, 1):
        ellipsoid(bm, (s * 0.16, -0.05, -0.06), (0.12, 0.05, 0.022), segs=10, rings=6, mat_index=I["HZ_FishFin"],  # noqa: F821
                  matrix=rot(0, s * -35, s * 25))  # noqa: F821
        ellipsoid(bm, (s * 0.115, -0.24, 0.07), (0.055, 0.06, 0.06), segs=12, rings=8, mat_index=I["HZ_Eye"])  # noqa: F821
        ellipsoid(bm, (s * 0.155, -0.27, 0.07), (0.026, 0.03, 0.034), segs=10, rings=6, mat_index=I["HZ_Pupil"])  # noqa: F821
    # open mouth with lips
    ellipsoid(bm, (0, -0.41, -0.03), (0.075, 0.035, 0.055), segs=12, rings=8, mat_index=I["HZ_Mouth"])  # noqa: F821
    ellipsoid(bm, (0, -0.4, 0.02), (0.085, 0.04, 0.025), segs=12, rings=6, mat_index=I["HZ_FishFin"])  # noqa: F821
    ellipsoid(bm, (0, -0.39, -0.085), (0.075, 0.035, 0.022), segs=12, rings=6, mat_index=I["HZ_FishFin"])  # noqa: F821
    fish = obj(bm, "HZ_Fish", col, loc=(0, 3.0, 0.6))

    bt = new_bm()  # noqa: F821
    for s in (-1, 1):
        ellipsoid(bt, (0, 0.13, s * 0.09), (0.02, 0.14, 0.07), segs=10, rings=6, mat_index=I["HZ_FishFin"],  # noqa: F821
                  matrix=rot(s * 32, 0, 0))  # noqa: F821
    ellipsoid(bt, (0, 0.02, 0), (0.05, 0.07, 0.07), segs=10, rings=6, mat_index=I["HZ_FishBody"])  # noqa: F821
    tail = obj(bt, "HZ_FishTail", col)
    tail.parent = fish
    tail.location = (0, 0.36, 0)
    return fish, tail


def hz_wave(col):
    """
    A curling crest, 9 long on X. Cross-section in YZ: a long back slope rising from the
    water to the crest, then the lip curling forward (-Y) and down. Ends taper to nothing.
    """
    prof = [(1.9, -0.25), (1.3, 0.05), (0.8, 0.35), (0.35, 0.68), (0.0, 0.9), (-0.3, 0.98), (-0.55, 0.9),
            (-0.7, 0.72), (-0.68, 0.52), (-0.55, 0.42), (-0.4, 0.38), (-0.3, 0.1), (-0.22, -0.25)]
    foam_from, foam_to = 4, 7
    nx = 40
    half = 4.5
    rnd = random.Random(4)
    bm = new_bm()  # noqa: F821
    uvl = bm.loops.layers.uv.active
    grid = []
    for i in range(nx + 1):
        x = -half + 2 * half * i / nx
        t = abs(x) / half
        s = max(0.04, math.cos(t * math.pi / 2) ** 0.8)
        wob = math.sin(x * 1.3) * 0.08 + math.sin(x * 2.7 + 1) * 0.04
        row = []
        for (y, z) in prof:
            zz = -0.25 + (z + 0.25) * s
            row.append(bm.verts.new((x, y * (0.55 + 0.45 * s) + wob, zz)))
        grid.append(row)
    for i in range(nx):
        for j in range(len(prof) - 1):
            f = bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))
            f.material_index = I["HZ_Foam"] if foam_from <= j < foam_to else (I["HZ_WaterDeep"] if j < 2 or j >= len(prof) - 3 else I["HZ_Water"])
            for lp, (u, v) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                lp[uvl].uv = (u / nx * 6, v / len(prof))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    # foam clumps riding the lip
    for i in range(1, nx):
        x = -half + 2 * half * i / nx
        t = abs(x) / half
        s = math.cos(t * math.pi / 2) ** 0.8
        if s < 0.35:
            continue
        for _ in range(2):
            y = rnd.uniform(-0.65, -0.2) * (0.55 + 0.45 * s)
            z = -0.25 + (rnd.uniform(0.8, 1.0) + 0.25) * s
            r = rnd.uniform(0.07, 0.15) * s
            ellipsoid(bm, (x + rnd.uniform(-0.1, 0.1), y, z), (r * 1.3, r, r * 0.8), segs=8, rings=5, mat_index=I["HZ_Foam"])  # noqa: F821
    ob = obj(bm, "HZ_Wave", col, loc=(0, 6.0, 0))
    return ob


def hz_berg(col):
    """A small faceted iceberg, about 2.8 across and 1.5 above the water line."""
    rnd = random.Random(21)
    bm = new_bm()  # noqa: F821
    segs, rings = 10, 6
    base_z, height, radius = -1.1, 1.0, 1.3
    ring_verts = []
    for j in range(rings + 1):
        t = j / rings
        z = base_z + (height - base_z) * t
        r = radius * (1.05 - 0.45 * t ** 1.5) if t < 1 else radius * 0.45
        ring = []
        for i in range(segs):
            a = math.tau * i / segs + rnd.uniform(-0.2, 0.2)
            rr = r * rnd.uniform(0.8, 1.18)
            ring.append(bm.verts.new((math.cos(a) * rr + 0.25 * t * radius, math.sin(a) * rr * 0.8, z + rnd.uniform(-0.1, 0.1) * t)))
        ring_verts.append(ring)
    for j in range(rings):
        for i in range(segs):
            bm.faces.new((ring_verts[j][i], ring_verts[j][(i + 1) % segs], ring_verts[j + 1][(i + 1) % segs], ring_verts[j + 1][i]))
    top = bm.faces.new(ring_verts[-1])
    bot = bm.faces.new(list(reversed(ring_verts[0])))
    bmesh.ops.triangulate(bm, faces=[top, bot])
    # a second, smaller peak
    peak = bmesh.ops.create_cone(bm, cap_ends=True, segments=7, radius1=0.55, radius2=0.12, depth=0.7)
    bmesh.ops.translate(bm, verts=peak["verts"], vec=(-0.35, 0.15, 1.2))
    jitter(peak["verts"], 0.05, seed=3)  # noqa: F821
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    for f in bm.faces:
        f.normal_update()
        f.material_index = I["HZ_Snow"] if f.normal.z > 0.55 else (I["HZ_BergIce"] if f.normal.z > -0.1 else I["HZ_BergShade"])
    box_uv(bm, bm.faces, 0.3)  # noqa: F821
    return obj(bm, "HZ_Berg", col, smooth=False, loc=(0, 10.0, 0))


# ----------------------------------------------------------------------------- build
def build_extras():
    global MATS
    sc = use_scene("BTI_Extras")  # noqa: F821
    clear_scene(sc)  # noqa: F821
    col = collection(sc, "BTI_Extras_Objects")  # noqa: F821
    MATS = []
    for n in MAT_NAMES:
        s = dict(MAT_SPEC[n])
        MATS.append(material(n, s.pop("color"), s.pop("metal", 0.0), s.pop("rough", 0.5), **s))  # noqa: F821
    for n in ("HZ_Water", "HZ_WaterDeep", "HZ_Foam"):
        bpy.data.materials[n].use_backface_culling = False
    globals()["MATS"] = MATS
    objs = [pu_fish(col), pu_gem(col), pu_star(col), pu_double(col)]
    fish, tail = hz_fish(col)
    objs += [fish, tail, hz_wave(col), hz_berg(col)]
    return sc, objs


def export_extras(sc, objs):
    path = os.path.join(GAME, "assets", "models", "extras.glb")  # noqa: F821
    return path, export_glb(sc, path, objs)  # noqa: F821

"""
Builds the arctic scenery around the play area: icebergs, a distant glacier wall,
floating floes, ice chunks and a small igloo camp.

Layout is in Blender coordinates (Z up). The game's camera looks toward Blender +Y
(three.js -Z), so the big pieces sit mostly on that side. The platform itself is
not here: it's made of ice blocks at runtime and spans about x, y in [-3.5, 3.5].

Objects named FLOE_* and CHUNK_* bob on the water in the game; BERG_* drift very slowly.
"""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix


def faceted_mass(bm, seed, radius, height, segs=9, rings=5, top_flat=0.55, lean=0.0, snow=0, ice=1, shade=2,
                 base_z=-1.5, squash=1.0):
    """An iceberg-like faceted lump: wide base, irregular rings, flattened snowy top."""
    rnd = random.Random(seed)
    ring_verts = []
    for j in range(rings + 1):
        t = j / rings
        z = base_z + (height - base_z) * t
        r = radius * (1.05 - 0.75 * t ** 1.6) if t < 1 else radius * (1 - top_flat) * 0.6
        ring = []
        for i in range(segs):
            a = math.tau * i / segs + rnd.uniform(-0.18, 0.18)
            rr = r * rnd.uniform(0.78, 1.18)
            ring.append(bm.verts.new((math.cos(a) * rr + lean * t * radius, math.sin(a) * rr * squash, z + rnd.uniform(-0.3, 0.3) * t * height * 0.08)))
        ring_verts.append(ring)
    faces = []
    for j in range(rings):
        for i in range(segs):
            f = bm.faces.new((ring_verts[j][i], ring_verts[j][(i + 1) % segs], ring_verts[j + 1][(i + 1) % segs], ring_verts[j + 1][i]))
            faces.append(f)
    top = bm.faces.new(ring_verts[-1])
    faces.append(top)
    bmesh.ops.triangulate(bm, faces=[top])
    allf = list({f for r in ring_verts for v in r for f in v.link_faces})
    for f in allf:
        f.normal_update()
        if f.normal.z > 0.55:
            f.material_index = snow
        elif f.normal.z > 0.05:
            f.material_index = ice
        else:
            f.material_index = shade
    box_uv(bm, allf, 0.25)  # noqa: F821
    return allf


def flat_floe(bm, seed, radius, thick=0.35, segs=10, snow=0, ice=1):
    rnd = random.Random(seed)
    top, bot = [], []
    for i in range(segs):
        a = math.tau * i / segs
        r = radius * rnd.uniform(0.7, 1.15)
        x, y = math.cos(a) * r, math.sin(a) * r
        top.append(bm.verts.new((x, y, thick * 0.35 + rnd.uniform(-0.03, 0.03))))
        bot.append(bm.verts.new((x * 0.9, y * 0.9, -thick)))
    ft = bm.faces.new(top)
    ft.material_index = snow
    fb = bm.faces.new(list(reversed(bot)))
    fb.material_index = ice
    sides = []
    for i in range(segs):
        f = bm.faces.new((bot[i], bot[(i + 1) % segs], top[(i + 1) % segs], top[i]))
        f.material_index = ice
        sides.append(f)
    # a little snow lip around the top edge
    bmesh.ops.inset_region(bm, faces=[ft], thickness=radius * 0.08, depth=0.04)
    allf = list({f for v in top + bot for f in v.link_faces})
    box_uv(bm, allf, 0.5)  # noqa: F821
    return allf


def igloo(bm, centre, radius, snow, shade, dark):
    cx, cy, cz = centre
    segs, rings = 20, 7
    rv = []
    for j in range(rings + 1):
        t = j / rings
        a = t * math.pi / 2
        r = math.cos(a) * radius
        z = math.sin(a) * radius * 0.92
        rv.append([bm.verts.new((cx + math.cos(math.tau * i / segs) * r, cy + math.sin(math.tau * i / segs) * r, cz + z))
                   for i in range(segs)])
    for j in range(rings):
        for i in range(segs):
            f = bm.faces.new((rv[j][i], rv[j][(i + 1) % segs], rv[j + 1][(i + 1) % segs], rv[j + 1][i]))
            # staggered "snow brick" shading
            f.material_index = shade if (i + (j % 2)) % 2 else snow
    cap = bm.faces.new(rv[-1])
    cap.material_index = snow
    # entrance tunnel facing -Y (toward the camera)
    v, f = cylinder(bm, (cx, cy - radius * 0.95, cz + radius * 0.3), radius * 0.4, radius * 0.4, radius * 0.7, segs=12,  # noqa: F821
                    mat_index=snow, matrix=rot(90, 0, 0))  # noqa: F821
    v2, f2 = cylinder(bm, (cx, cy - radius * 1.31, cz + radius * 0.27), radius * 0.27, radius * 0.27, 0.04, segs=12,  # noqa: F821
                      mat_index=dark, matrix=rot(90, 0, 0))  # noqa: F821


def build_environment():
    sc = use_scene("BTI_Environment")  # noqa: F821
    clear_scene(sc)  # noqa: F821
    col = collection(sc, "EN_Environment")  # noqa: F821
    names = ["EN_Snow", "EN_Berg", "EN_BergShade", "EN_SnowShade", "EN_Dark", "EN_Wood", "EN_Flag", "EN_Rock", "EN_Orange"]
    M = [
        material("EN_Snow", "#f6fbff", 0.0, 0.85),  # noqa: F821
        material("EN_Berg", "#bfe9fb", 0.0, 0.25),  # noqa: F821
        material("EN_BergShade", "#6fbde8", 0.0, 0.2),  # noqa: F821
        material("EN_SnowShade", "#d8ecf7", 0.0, 0.85),  # noqa: F821
        material("EN_Dark", "#20324a", 0.0, 0.8),  # noqa: F821
        material("EN_Wood", "#8a5a33", 0.0, 0.7),  # noqa: F821
        material("EN_Flag", "#ff4f5e", 0.0, 0.6),  # noqa: F821
        material("EN_Rock", "#4a5566", 0.0, 0.85),  # noqa: F821
        material("EN_Orange", "#ff9b2f", 0.0, 0.5),  # noqa: F821
    ]
    SNOW, BERG, SHADE, SNOWSH, DARK, WOOD, FLAG, ROCK, ORANGE = range(9)
    objs = []

    def obj(name, bm, loc=(0, 0, 0), rz=0.0, smooth=False):
        ob = bm_to_object(bm, name, col, M, smooth=smooth)  # noqa: F821
        ob.location = loc
        ob.rotation_euler = (0, 0, math.radians(rz))
        objs.append(ob)
        return ob

    # ---- icebergs (radius, height) around the far side, a couple behind for the menu orbit
    bergs = [
        ((-28, 38), 7.5, 9.0, 0), ((22, 46), 9.0, 13.0, 1), ((52, 22), 6.5, 7.5, 2), ((-54, 14), 7.0, 6.5, 3),
        ((4, 72), 12.0, 16.0, 4), ((-62, 52), 10.0, 11.0, 5), ((70, 58), 11.0, 12.0, 6), ((-36, -38), 6.0, 7.0, 7),
        ((40, -42), 7.0, 8.0, 8), ((-14, 26), 3.2, 3.6, 9), ((16, 24), 2.6, 2.4, 10),
    ]
    for k, ((x, y), r, h, seed) in enumerate(bergs):
        bm = new_bm()  # noqa: F821
        faceted_mass(bm, 100 + seed, r, h, segs=10 if r > 5 else 8, rings=5 if r > 5 else 4, lean=random.Random(seed).uniform(-0.2, 0.2),
                     snow=SNOW, ice=BERG, shade=SHADE, base_z=-2.0)
        # a secondary peak on the big ones
        if r > 6:
            rnd = random.Random(seed + 50)
            before = set(bm.verts)
            faceted_mass(bm, 200 + seed, r * 0.55, h * rnd.uniform(0.55, 0.8), segs=8, rings=4, snow=SNOW, ice=BERG,
                         shade=SHADE, base_z=-1.0)
            off = Vector((rnd.uniform(-0.6, 0.6) * r, rnd.uniform(0.2, 0.6) * r, 0))
            bmesh.ops.translate(bm, verts=[v for v in bm.verts if v not in before], vec=off)
        obj(f"BERG_{k}", bm, (x, y, 0), rz=seed * 37)

    # ---- glacier wall far away
    bm = new_bm()  # noqa: F821
    rnd = random.Random(77)
    xs = [-140 + i * 10 for i in range(29)]
    front, top_v, back = [], [], []
    for x in xs:
        h = 14 + rnd.uniform(-4, 10) + 8 * math.sin(x * 0.03)
        yv = 110 + rnd.uniform(-6, 6) - abs(x) * 0.15
        front.append(bm.verts.new((x, yv, -2)))
        top_v.append(bm.verts.new((x + rnd.uniform(-2, 2), yv + 4 + rnd.uniform(0, 4), h)))
        back.append(bm.verts.new((x, yv + 20, h * 0.8)))
    for i in range(len(xs) - 1):
        f = bm.faces.new((front[i], front[i + 1], top_v[i + 1], top_v[i]))
        f.material_index = BERG if i % 3 else SHADE
        f2 = bm.faces.new((top_v[i], top_v[i + 1], back[i + 1], back[i]))
        f2.material_index = SNOW
    # mid-height snow ledges split the cliff faces
    box_uv(bm, bm.faces[:], 0.1)  # noqa: F821
    obj("GLACIER_Wall", bm)

    # ---- floating floes, some with charm on them
    floes = [((-11.5, 13.0), 3.2, 0), ((9.5, 11.0), 2.2, 1), ((-8.5, -7.5), 1.8, 2), ((10.5, -6.0), 2.0, 3),
             ((14.0, 3.0), 1.5, 4), ((-15.0, 2.0), 1.7, 5), ((3.0, 17.0), 1.4, 6), ((-4.5, 9.5), 0.9, 7),
             ((6.5, 7.0), 0.8, 8), ((-7.0, 4.5), 0.7, 9), ((7.5, -2.5), 0.6, 10), ((-5.5, -4.0), 0.55, 11)]
    for k, ((x, y), r, seed) in enumerate(floes):
        bm = new_bm()  # noqa: F821
        flat_floe(bm, 300 + seed, r, thick=0.32 + r * 0.05, snow=SNOW, ice=BERG)
        if k == 0:
            # the igloo camp
            igloo(bm, (0.4, 0.6, 0.12), 1.15, SNOW, SNOWSH, DARK)
            cylinder(bm, (-1.4, -0.4, 0.9), 0.035, 0.035, 1.6, segs=6, mat_index=WOOD)  # noqa: F821
            v, f = box(bm, (-1.1, -0.4, 1.45), (0.6, 0.02, 0.36), mat_index=FLAG)  # noqa: F821
            for vv in v:
                vv.co.z += 0.06 * math.sin((vv.co.x + 1.4) * 6)
            # ice-fishing hole with a little rod
            cylinder(bm, (-1.0, -1.5, 0.14), 0.32, 0.32, 0.03, segs=14, mat_index=DARK)  # noqa: F821
            cylinder(bm, (-0.75, -1.3, 0.5), 0.018, 0.012, 0.9, segs=5, mat_index=WOOD, matrix=rot(0, -35, 0))  # noqa: F821
            # snowman-ish pile of snowballs (no face, just a cairn)
            for (zz, rr) in ((0.32, 0.3), (0.72, 0.22), (1.0, 0.15)):
                ellipsoid(bm, (1.6, -1.2, zz), (rr, rr, rr * 0.92), segs=10, rings=7, mat_index=SNOW)  # noqa: F821
            cylinder(bm, (1.6, -1.36, 1.0), 0.03, 0.0, 0.14, segs=6, mat_index=ORANGE, matrix=rot(90, 0, 0))  # noqa: F821
            ellipsoid(bm, (1.6, -1.18, 0.73), (0.24, 0.24, 0.05), segs=10, rings=4, mat_index=FLAG)  # noqa: F821
        elif k == 1:
            for (dx, dy, s) in ((0.3, 0.2, 0.45), (-0.4, -0.3, 0.3), (0.6, -0.5, 0.25)):
                v, f = ellipsoid(bm, (dx, dy, 0.25), (s, s * 0.8, s * 0.7), segs=7, rings=4, mat_index=ROCK)  # noqa: F821
                jitter(v, s * 0.15, seed=int(s * 100))  # noqa: F821
                for ff in f:
                    ff.normal_update()
                    if ff.normal.z > 0.6:
                        ff.material_index = SNOW
        elif k in (2, 3):
            faceted_mass(bm, 400 + k, r * 0.5, r * 0.9, segs=7, rings=3, snow=SNOW, ice=BERG, shade=SHADE, base_z=0.0)
        name = f"FLOE_{k}" if r > 1.0 else f"CHUNK_{k}"
        obj(name, bm, (x, y, 0), rz=seed * 53)
    sc.frame_start, sc.frame_end = 0, 1
    return sc, objs


def export_environment(sc, objs):
    path = os.path.join(GAME, "assets", "models", "environment.glb")  # noqa: F821
    return path, export_glb(sc, path, objs)  # noqa: F821

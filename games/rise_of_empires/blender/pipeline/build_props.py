"""
Props: the six-sided battle die and the projectiles thrown during combat.

dice.glb: object "die", a 1 m rounded cube centred on its origin (the game scales it).
Pip layout in Blender axes (the game reads faces in three.js axes, Y up):
    +Z (three +Y) = 1      -Z (three -Y) = 6
    +X (three +X) = 2      -X (three -X) = 5
    -Y (three +Z) = 3      +Y (three -Z) = 4
Opposite faces add up to 7. ROE_DieBody / ROE_DiePip / ROE_DieOne are recolored per faction.

structures.glb: barricade and thicket (built by the Engineer and the Treant), one square each.
projectiles.glb: arrow, bolt, javelin, boulder, fireball, frost_shard: each points along -Y
(three.js +Z) with its origin at the centre.
"""
import math, os
from mathutils import Vector

FACE_DIRS = {1: (0, 0, 1), 6: (0, 0, -1), 2: (1, 0, 0), 5: (-1, 0, 0), 3: (0, -1, 0), 4: (0, 1, 0)}
PIPS = {
    1: [(0, 0)],
    2: [(-1, -1), (1, 1)],
    3: [(-1, -1), (0, 0), (1, 1)],
    4: [(-1, -1), (1, -1), (-1, 1), (1, 1)],
    5: [(-1, -1), (1, -1), (0, 0), (-1, 1), (1, 1)],
    6: [(-1, -1), (-1, 0), (-1, 1), (1, -1), (1, 0), (1, 1)],
}


def build_die(col):
    define_mat("ROE_DieBody", "#f1e9d2", rough=0.35)  # noqa: F821
    define_mat("ROE_DiePip", "#1d1a1f", rough=0.4)  # noqa: F821
    define_mat("ROE_DieOne", "#b0141b", rough=0.35)  # noqa: F821
    push()  # noqa: F821
    box((1.0, 1.0, 1.0), mat="ROE_DieBody", bevel=0.14, segs=4)  # noqa: F821
    for n, d in FACE_DIRS.items():
        d = Vector(d)
        # two in-plane axes for the face
        u = Vector((0, 0, 1)).cross(d) if abs(d.z) < 0.5 else Vector((1, 0, 0))
        u.normalize()
        v = d.cross(u)
        rot = Vector((0, 0, 1)).rotation_difference(d).to_euler()
        for (a, b) in PIPS[n]:
            p = d * 0.5 + u * a * 0.25 + v * b * 0.25
            r = 0.13 if n == 1 else 0.085
            # a shallow dished pip: a flattened sphere sunk into the face
            sphere(r, loc=tuple(p - d * 0.012), rot=tuple(rot), mat="ROE_DieOne" if n == 1 else "ROE_DiePip", seg=14, rings=7, scale=(1, 1, 0.3))  # noqa: F821
    ob = pop_join("die")  # noqa: F821
    link(ob, col)  # noqa: F821
    return ob


def build_projectiles(col):
    objs = []

    def done(name):
        ob = pop_join(name)  # noqa: F821
        link(ob, col)  # noqa: F821
        objs.append(ob)

    # arrow
    push()  # noqa: F821
    tube((0, 0.35, 0), (0, -0.3, 0), 0.012, mat="M_Wood", seg=6)  # noqa: F821
    cone(0.035, 0.09, loc=(0, -0.3, 0), rot=(math.pi / 2, 0, 0), mat="M_Steel", seg=4)  # noqa: F821
    for k in range(3):
        a = k * math.tau / 3
        flat([(0, 0), (0.05, 0.03), (0.05, 0.14), (0, 0.12)], 0.004, loc=(0, 0.2, 0), rot=(math.pi / 2, a, 0), mat="M_White")  # noqa: F821
    done("arrow")
    # bolt
    push()  # noqa: F821
    tube((0, 0.22, 0), (0, -0.2, 0), 0.018, mat="M_DarkWood", seg=6)  # noqa: F821
    cone(0.045, 0.1, loc=(0, -0.2, 0), rot=(math.pi / 2, 0, 0), mat="M_Iron", seg=4)  # noqa: F821
    for k in range(2):
        flat([(0, 0), (0.05, 0.02), (0.05, 0.09), (0, 0.08)], 0.004, loc=(0, 0.13, 0), rot=(math.pi / 2, k * math.pi, 0), mat="M_Red")  # noqa: F821
    done("bolt")
    # javelin
    push()  # noqa: F821
    tube((0, 0.6, 0), (0, -0.5, 0), 0.018, mat="M_Wood", seg=6)  # noqa: F821
    cone(0.04, 0.16, loc=(0, -0.5, 0), rot=(math.pi / 2, 0, 0), mat="M_Steel", seg=4)  # noqa: F821
    torus(0.022, 0.008, loc=(0, 0.1, 0), rot=(math.pi / 2, 0, 0), mat="M_Rope", seg=8, seg2=4)  # noqa: F821
    done("javelin")
    # boulder
    push()  # noqa: F821
    rock((0, 0, 0), (0.22, 0.2, 0.19), "M_Stone", seed=4, sub=2)  # noqa: F821
    done("boulder")
    # fireball
    push()  # noqa: F821
    sphere(0.16, mat="M_Fire", seg=12, rings=8)  # noqa: F821
    cone(0.15, 0.4, loc=(0, 0.05, 0), rot=(-math.pi / 2, 0, 0), mat="M_Fire", seg=8)  # noqa: F821
    done("fireball")
    # frost shard
    push()  # noqa: F821
    cyl(0.06, 0.3, rot=(math.pi / 2, 0, 0), mat="M_Ice", seg=6)  # noqa: F821
    cone(0.06, 0.18, loc=(0, -0.15, 0), rot=(math.pi / 2, 0, 0), mat="M_Ice", seg=6)  # noqa: F821
    cone(0.06, 0.1, loc=(0, 0.15, 0), rot=(-math.pi / 2, 0, 0), mat="M_Ice", seg=6)  # noqa: F821
    done("frost_shard")
    # holy orb / magic bolt
    push()  # noqa: F821
    sphere(0.12, mat="M_Magic", seg=12, rings=8)  # noqa: F821
    torus(0.17, 0.015, rot=(math.pi / 2, 0, 0), mat="M_Magic", seg=16, seg2=4)  # noqa: F821
    done("magic_orb")
    return objs


def build_structures(col):
    """Battlefield structures built by abilities: each fills one square, standing on z = 0."""
    import random
    objs = []
    # barricade: a plank wall braced by sharpened stakes
    push()  # noqa: F821
    for k in range(5):
        x = (k - 2) * 0.17
        box((0.15, 0.08, 0.62 + (k % 2) * 0.06), loc=(x, 0.05, 0.31), rot=(0.12, 0, 0), mat="M_Wood", bevel=0.012)  # noqa: F821
        cone(0.075, 0.1, loc=(x, 0.05 + 0.04, 0.62 + (k % 2) * 0.06), rot=(0.12, 0, 0), mat="M_Wood", seg=4)  # noqa: F821
    for z in (0.18, 0.46):
        box((0.86, 0.05, 0.07), loc=(0, -0.0, z), rot=(0.12, 0, 0), mat="M_DarkWood", bevel=0.01)  # noqa: F821
    for sx in (-1, 1):
        tube((sx * 0.3, 0.3, 0.0), (sx * 0.3, -0.25, 0.55), 0.035, mat="M_Wood", seg=6)  # noqa: F821
        cone(0.035, 0.1, loc=(sx * 0.3, -0.25, 0.55), rot=aim_rot((0, -0.55, 0.55)), mat="M_Iron", seg=5)  # noqa: F821
    for k in range(4):
        sphere(0.02, loc=((k - 1.5) * 0.22, -0.03, 0.46), mat="M_Iron", seg=6, rings=4)  # noqa: F821
    torus(0.04, 0.012, loc=(0.3, 0.02, 0.18), rot=(math.pi / 2, 0, 0), mat="M_Rope", seg=10, seg2=4)  # noqa: F821
    ob = pop_join("barricade")  # noqa: F821
    link(ob, col)  # noqa: F821
    objs.append(ob)
    # thicket: a tangle of thorny roots with leaves
    push()  # noqa: F821
    rng = random.Random(5)
    for k in range(7):
        a = k * math.tau / 7 + rng.uniform(-0.3, 0.3)
        p0 = (math.cos(a) * 0.38, math.sin(a) * 0.38, 0.0)
        p1 = (math.cos(a + 1.2) * 0.12, math.sin(a + 1.2) * 0.12, 0.35 + rng.uniform(0, 0.25))
        p2 = (math.cos(a + 2.4) * 0.3, math.sin(a + 2.4) * 0.3, 0.55 + rng.uniform(0, 0.2))
        limb(p0, p1, 0.05, 0.035, mat="M_Bark", seg=6)  # noqa: F821
        tube(p1, p2, 0.035, r2=0.012, mat="M_Bark", seg=6)  # noqa: F821
        for t in (0.3, 0.7):
            q = along(p1, unit_vec(p1, p2), t * (Vector(p2) - Vector(p1)).length)  # noqa: F821
            cone(0.018, 0.08, loc=q, rot=(rng.uniform(-1.4, 1.4), rng.uniform(-1.4, 1.4), 0), mat="M_Bone", seg=4)  # noqa: F821
        ellipsoid(p2, (0.07, 0.05, 0.03), mat="M_Leaf", rot=(0.3, 0.2, a), seg=6, rings=4)  # noqa: F821
    blob_r = [(0.0, 0.0, 0.05, 0.22)]
    for (x, y, z, r) in blob_r:
        ellipsoid((x, y, z), (r * 1.6, r * 1.6, r * 0.5), mat="M_Moss", seg=12, rings=6)  # noqa: F821
    ob = pop_join("thicket")  # noqa: F821
    link(ob, col)  # noqa: F821
    objs.append(ob)
    return objs


def export_props():
    out = os.path.join(GAME, "assets", "models", "props")  # noqa: F821
    os.makedirs(out, exist_ok=True)
    os.makedirs(os.path.join(GAME, "blender", "props"), exist_ok=True)  # noqa: F821
    col = collection("PROPS")  # noqa: F821
    die = build_die(col)
    export_glb([die], os.path.join(out, "dice.glb"), draco=False)  # noqa: F821
    pro = build_projectiles(col)
    for k, o in enumerate(pro):
        o.location = (k * 0.6, 0, 0)
    export_glb(pro, os.path.join(out, "projectiles.glb"), draco=True)  # noqa: F821
    st = build_structures(col)
    for k, o in enumerate(st):
        o.location = (k * 1.2, 2, 0)
    export_glb(st, os.path.join(out, "structures.glb"), draco=True)  # noqa: F821
    bpy.data.libraries.write(os.path.join(GAME, "blender", "props", "props.blend"), set([die] + pro + st), fake_user=True, compress=True)  # noqa: F821
    print(f"PROPS die {tri_count([die])} tris, projectiles {tri_count(pro)} tris")  # noqa: F821

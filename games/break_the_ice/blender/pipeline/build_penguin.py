"""
Builds Pebble, the Break The Ice penguin: one skinned mesh, a 14-bone rig, the
skin accessories (each its own skinned mesh, hidden or shown by the game) and the
animation clips, one NLA track per clip.

Rig (Blender, Z up, facing -Y):
  root > hips > chest > head > (tuft, jaw, eye.L/R, lid.L/R, brow.L/R)
                chest > wing.L/R        hips > tail        root > foot.L/R
"""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix, Quaternion, Euler

# ----------------------------------------------------------------------------- shape
PROFILE = [  # (z, radius) bottom to top
    (0.030, 0.000), (0.034, 0.090), (0.048, 0.170), (0.075, 0.232), (0.120, 0.278), (0.185, 0.305),
    (0.260, 0.313), (0.335, 0.302), (0.405, 0.280), (0.465, 0.255), (0.515, 0.238), (0.560, 0.234),
    (0.610, 0.236), (0.660, 0.232), (0.710, 0.214), (0.755, 0.182), (0.792, 0.135), (0.818, 0.080),
    (0.831, 0.030), (0.834, 0.000),
]
SY = 0.9  # front-back squash
SEGS = 40


def body_offset(z, th):
    """Belly bulges forward, the face pushes forward a touch."""
    front = max(0.0, math.cos(th))
    belly = math.exp(-((z - 0.24) / 0.13) ** 2) * 0.035
    face = math.exp(-((z - 0.63) / 0.07) ** 2) * 0.014
    return 0.0, -(belly + face) * front ** 1.5


def radius_at(z):
    for (z0, r0), (z1, r1) in zip(PROFILE, PROFILE[1:]):
        if z0 <= z <= z1:
            t = (z - z0) / max(1e-6, z1 - z0)
            return r0 + (r1 - r0) * t
    return 0.0


def surface(z, th, push=0.0):
    """Point on the body surface at height z and angle th (0 = front), plus its outward normal."""
    r = radius_at(z) + push
    dx, dy = body_offset(z, th)
    p = Vector((r * math.sin(th) + dx, -r * SY * math.cos(th) + dy, z))
    n = Vector((math.sin(th) / 1.0, -math.cos(th) / SY, 0.0)).normalized()
    # tilt the normal up/down with the profile slope
    dz = 0.01
    slope = (radius_at(z + dz) - radius_at(z - dz)) / (2 * dz)
    n = (n - Vector((0, 0, slope))).normalized()
    return p, n


def face_angle(th):
    return min(th, math.tau - th)  # 0 at the front, pi at the back


def belly_mask(z, th):
    """True where the cream belly / face patch is."""
    d = face_angle(th)
    if z < 0.06:
        return d < 0.9
    if z < 0.47:
        return d < 1.02 + 0.08 * math.sin((z - 0.06) / 0.41 * math.pi)
    if z < 0.545:  # neck narrows
        return d < 0.80
    if z < 0.775:  # heart-shaped face: two lobes around the eyes, a dark notch between
        lobe = 0.96 - max(0.0, (z - 0.70)) * 6.0
        if z > 0.66 and d < 0.16 + (z - 0.66) * 2.2:
            return False
        return d < lobe
    return False


BELLY_Z = [0.030, 0.060, 0.200, 0.350, 0.470, 0.520, 0.560, 0.620, 0.680, 0.720, 0.755, 0.785]
BELLY_W = [0.860, 0.960, 1.090, 1.090, 0.960, 0.800, 0.840, 0.950, 0.960, 0.860, 0.560, 0.000]


def belly_soft(z, d, eps=0.014):
    """Smooth version of the belly / face patch for the colour texture (numpy arrays)."""
    w = np.interp(z, BELLY_Z, BELLY_W)
    m1 = np.clip((w - d) / eps + 0.5, 0, 1)
    notch = np.clip((z - 0.655) * 3.3, 0, None)
    m2 = np.where(notch > 0, np.clip((d - notch) / eps + 0.5, 0, 1), 1.0)
    return m1 * m2


def body_color_map(path, w=1024, h=512):
    """Lathe UVs: u = angle (0 = front), v = height. Navy back, cream belly and face."""
    v, u = np.mgrid[0:h, 0:w]
    th = (u + 0.5) / w * math.tau
    z = PROFILE[0][0] + (v + 0.5) / h * (PROFILE[-1][0] - PROFILE[0][0])
    d = np.minimum(th, math.tau - th)
    m = belly_soft(z, d)
    navy = np.array([0.0144, 0.0242, 0.0648])     # #1f2b48 linear
    navy_rim = np.array([0.0273, 0.0452, 0.115])  # lighter edge next to the belly
    cream = np.array([0.930, 0.896, 0.807])        # #f7f3e8 linear
    shadow = np.array([0.70, 0.74, 0.82])
    edge = np.clip(1.0 - np.abs(d - np.interp(z, BELLY_Z, BELLY_W)) / 0.35, 0, 1) ** 2
    back = navy[None, None, :] * (1 - edge[..., None]) + navy_rim[None, None, :] * edge[..., None]
    inner = np.clip((np.interp(z, BELLY_Z, BELLY_W) - d) / 0.25, 0, 1)
    belly = cream[None, None, :] * (shadow + (1 - shadow) * inner[..., None] ** 0.5)
    rgb = back * (1 - m[..., None]) + belly * m[..., None]
    px = np.ones((h, w, 4))
    px[..., :3] = np.power(rgb, 1 / 2.2)  # stored as sRGB
    img = bpy.data.images.get("PG_BodyColor")
    if img is not None:
        bpy.data.images.remove(img)
    img = bpy.data.images.new("PG_BodyColor", w, h, alpha=False)
    img.pixels.foreach_set(px.astype("float32").ravel())
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    img.pack()
    return img


EYE_Z, EYE_TH = 0.640, 0.385
EYE_R = (0.060, 0.030, 0.073)  # sclera radii in eye space (x side, y depth, z up)


def eye_frame(side):
    th = EYE_TH if side > 0 else math.tau - EYE_TH
    p, n = surface(EYE_Z, th)
    n.z *= 0.4
    n.normalize()
    # eye space: -Y points out of the face, +Z up, X to the character's left
    yaxis = -n
    xaxis = yaxis.cross(Vector((0, 0, 1))).normalized()
    zaxis = xaxis.cross(yaxis).normalized()
    rmat = Matrix((xaxis, yaxis, zaxis)).transposed().to_4x4()
    centre = p + n * 0.004
    return centre, rmat, n


# ----------------------------------------------------------------------------- textures
def feather_normal_map(path, size=256):
    """Overlapping scallop feathers, 4 x 4 per tile, as a tangent-space normal map."""
    yy, xx = np.mgrid[0:size, 0:size] / size
    rows = 4
    h = np.zeros((size, size))
    for row in range(-1, rows + 1):
        for k in range(-1, 5):
            cx = (k + 0.5 + (0.5 if row % 2 else 0.0)) / 4
            cy = (row + 0.85) / rows
            for ox in (-1, 0, 1):
                for oy in (-1, 0, 1):
                    dx = (xx - cx - ox) * 4
                    dy = (yy - cy - oy) * rows
                    d = np.sqrt(dx * dx + (dy * 0.85) ** 2)
                    bump = np.clip(1.0 - d / 0.62, 0, 1)
                    bump = np.where(dy < 0, bump ** 0.6, bump ** 1.8)  # sharp lower edge
                    h = np.maximum(h, bump * (0.6 + 0.4 * np.clip(-dy, 0, 1)))
    gy, gx = np.gradient(h)
    strength = 3.2
    nx, ny, nz = -gx * strength * size / 64, -gy * strength * size / 64, np.ones_like(h)
    ln = np.sqrt(nx * nx + ny * ny + nz * nz)
    px = np.zeros((size, size, 4))
    px[..., 0] = nx / ln * 0.5 + 0.5
    px[..., 1] = ny / ln * 0.5 + 0.5
    px[..., 2] = nz / ln * 0.5 + 0.5
    px[..., 3] = 1.0
    return save_image("PG_FeatherNormal", px, size, path)  # noqa: F821


# ----------------------------------------------------------------------------- bones
BONES = [
    # name, head, tail, parent
    ("root", (0, 0, 0), (0, 0, 0.12), None),
    ("hips", (0, 0, 0.12), (0, 0, 0.34), "root"),
    ("chest", (0, 0, 0.34), (0, 0, 0.54), "hips"),
    ("head", (0, 0, 0.54), (0, 0, 0.80), "chest"),
    ("tuft", (0, 0, 0.80), (0, 0, 0.93), "head"),
    ("jaw", (0, -0.205, 0.578), (0, -0.30, 0.566), "head"),
    ("tail", (0, 0.235, 0.12), (0, 0.33, 0.06), "hips"),
    ("wing.L", (0.262, 0.012, 0.485), (0.385, 0.03, 0.22), "chest"),
    ("wing.R", (-0.262, 0.012, 0.485), (-0.385, 0.03, 0.22), "chest"),
    ("foot.L", (0.105, -0.035, 0.05), (0.11, -0.175, 0.02), "root"),
    ("foot.R", (-0.105, -0.035, 0.05), (-0.11, -0.175, 0.02), "root"),
]


def face_bones():
    out = []
    for side, s in ((1, "L"), (-1, "R")):
        c, rmat, n = eye_frame(side)
        out.append((f"eye.{s}", tuple(c), tuple(c - n * -0.05), "head"))
        out.append((f"lid.{s}", tuple(c), tuple(c - n * -0.05), "head"))
        bc = c + Vector((0, 0, 0.094)) + n * 0.006
        out.append((f"brow.{s}", tuple(bc), tuple(bc - n * -0.03), "head"))
    return out


# ----------------------------------------------------------------------------- mesh
def build_body(bm, dl, gi):
    """Body + head lathe, weighted smoothly hips -> chest -> head."""
    rings = lathe(bm, PROFILE, segs=SEGS, sx=1.0, sy=SY, offset=body_offset, urep=1.0, vrep=1.0)  # noqa: F821

    def ss(a, b, x):
        t = min(1.0, max(0.0, (x - a) / (b - a)))
        return t * t * (3 - 2 * t)

    for v in bm.verts:
        z = v.co.z
        wh = ss(0.49, 0.60, z)
        wc = ss(0.22, 0.38, z) - wh
        wp = 1.0 - wh - wc
        for g, w in (("hips", wp), ("chest", wc), ("head", wh)):
            if w > 0.001:
                v[dl][gi[g]] = w
    return rings


def tag(bm, verts, dl, gi, bone, w=1.0):
    for v in verts:
        v[dl].clear()
        v[dl][gi[bone]] = w


def build_parts(bm, dl, gi):
    M_BODY, M_BELLY, M_BEAK, M_FEET, M_EYE, M_PUPIL, M_SHINE, M_CHEEK, M_DARK = range(9)
    for side, s in ((1, "L"), (-1, "R")):
        c, rmat, n = eye_frame(side)
        # sclera
        v, f = ellipsoid(bm, c, EYE_R, segs=20, rings=12, matrix=rmat, mat_index=M_EYE)  # noqa: F821
        tag(bm, v, dl, gi, "head")
        # pupil, a little toward the nose for a friendly look
        pc = c + rmat.to_3x3() @ Vector((-0.010 * side, -EYE_R[1] * 0.78, -0.004))
        v, f = ellipsoid(bm, pc, (0.036, 0.016, 0.046), segs=16, rings=10, matrix=rmat, mat_index=M_PUPIL)  # noqa: F821
        tag(bm, v, dl, gi, f"eye.{s}")
        for off, r in (((0.012 * side, -0.0, 0.020), 0.0125), ((-0.008 * side, 0.0, -0.016), 0.0065)):
            hc = pc + rmat.to_3x3() @ Vector((off[0], -0.016 * 0.9, off[2]))
            v, f = ellipsoid(bm, hc, (r, r * 0.5, r), segs=8, rings=6, matrix=rmat, mat_index=M_SHINE)  # noqa: F821
            tag(bm, v, dl, gi, f"eye.{s}")
        # eyelid: the back half of a slightly larger shell, hidden in the head until the
        # lid bone swings it over the eye
        v, f = ellipsoid(bm, (0, 0, 0), (EYE_R[0] * 1.13, EYE_R[1] * 1.35, EYE_R[2] * 1.1), segs=20, rings=12,  # noqa: F821
                         mat_index=M_DARK)
        drop = [x for x in v if x.co.y < -1e-4]
        keep = [x for x in v if x.co.y >= -1e-4]
        bmesh.ops.delete(bm, geom=drop, context="VERTS")
        bmesh.ops.transform(bm, matrix=Matrix.Translation(c) @ rmat, verts=keep)
        tag(bm, keep, dl, gi, f"lid.{s}")
        # brow: a short curved bar
        bc = c + Vector((0, 0, 0.094)) + n * 0.006
        verts = []
        for i in range(11):
            t = (i / 10 - 0.5)
            p = bc + rmat.to_3x3() @ Vector((t * 0.085, 0, -abs(t) * 0.028 + 0.004))
            bv, bf = ellipsoid(bm, p, (0.012, 0.007, 0.0095 * (1 - abs(t) * 0.8)), segs=8, rings=5, matrix=rmat, mat_index=M_PUPIL)  # noqa: F821
            verts += bv
        tag(bm, verts, dl, gi, f"brow.{s}")
        # cheek blush
        th = 0.66 if side > 0 else math.tau - 0.66
        p, nn = surface(0.565, th, push=-0.004)
        q = Vector((0, -1, 0)).rotation_difference(nn).to_matrix().to_4x4()
        v, f = ellipsoid(bm, p, (0.042, 0.010, 0.026), segs=12, rings=6, matrix=q, mat_index=M_CHEEK)  # noqa: F821
        tag(bm, v, dl, gi, "head")

    # beak: upper part fixed to the head, lower part on the jaw
    base, _ = surface(0.585, 0.0, push=-0.012)
    upper = []
    lower = []
    for (zoff, hh, length, lst, droop) in ((0.012, 0.042, 0.145, upper, -0.028), (-0.014, 0.026, 0.105, lower, 0.008)):
        segs = 14
        n_rings = 8
        ring_verts = []
        for j in range(n_rings + 1):
            t = j / n_rings
            w = 0.062 * (1 - t) ** 0.85 + 0.003
            h = hh * (1 - t) ** 0.9 + 0.002
            cy = base.y - length * t
            cz = base.z + zoff + droop * t * t
            ring = []
            for i in range(segs):
                a = math.tau * i / segs
                sz = math.sin(a)
                # flat-bottomed upper beak, flat-topped lower beak
                if lst is upper:
                    sz = sz if sz > 0 else sz * 0.25
                else:
                    sz = sz if sz < 0 else sz * 0.25
                ring.append(bm.verts.new((w * math.cos(a), cy, cz + h * sz)))
            ring_verts.append(ring)
        for j in range(n_rings):
            for i in range(segs):
                f = bm.faces.new((ring_verts[j][i], ring_verts[j + 1][i], ring_verts[j + 1][(i + 1) % segs],
                                  ring_verts[j][(i + 1) % segs]))
                f.material_index = M_BEAK
        tip = bm.verts.new((0, base.y - length - 0.006, base.z + zoff + droop))
        for i in range(segs):
            f = bm.faces.new((ring_verts[-1][i], tip, ring_verts[-1][(i + 1) % segs]))
            f.material_index = M_BEAK
        allv = [v for r in ring_verts for v in r] + [tip]
        lst.extend(allv)
    tag(bm, upper, dl, gi, "head")
    tag(bm, lower, dl, gi, "jaw")

    # wings: flattened teardrop flippers, dark outside, pale underside
    for side, s in ((1, "L"), (-1, "R")):
        verts = []
        prof = [(0.0, 0.01), (0.02, 0.045), (0.06, 0.062), (0.12, 0.066), (0.18, 0.058), (0.23, 0.042),
                (0.27, 0.024), (0.295, 0.008), (0.30, 0.0)]
        segs = 16
        rings_v = []
        for (d, r) in prof:
            ring = []
            for i in range(segs):
                a = math.tau * i / segs
                ring.append(bm.verts.new((math.cos(a) * r * 0.42, math.sin(a) * r, -d)))
            rings_v.append(ring)
        faces = []
        for j in range(len(rings_v) - 1):
            for i in range(segs):
                f = bm.faces.new((rings_v[j][i], rings_v[j][(i + 1) % segs], rings_v[j + 1][(i + 1) % segs],
                                  rings_v[j + 1][i]))
                faces.append(f)
        cap = bm.faces.new(list(reversed(rings_v[0])))
        faces.append(cap)
        bmesh.ops.recalc_face_normals(bm, faces=faces)
        verts = [v for r in rings_v for v in r]
        # curve the flipper slightly back and hang it from the shoulder
        for v in verts:
            d = -v.co.z
            v.co.y += 0.25 * d * d
        m = Matrix.Translation((0.262 * side, 0.012, 0.485)) @ rot(-6, -27 * side, 0)  # noqa: F821
        bmesh.ops.transform(bm, matrix=m, verts=verts)
        for f in faces:
            f.normal_update()
            inward = f.normal.x * side < -0.35
            f.material_index = M_BELLY if inward else M_DARK
        tag(bm, verts, dl, gi, f"wing.{s}")

    # feet: a webbed palm and three toes, planted just in front of the body
    for side, s in ((1, "L"), (-1, "R")):
        verts = []
        base = Vector((0.105 * side, -0.10, 0.022))
        v, f = ellipsoid(bm, base, (0.070, 0.085, 0.024), segs=14, rings=8, mat_index=M_FEET)  # noqa: F821
        verts += v
        for k, ang in enumerate((-28, 0, 28)):
            a = math.radians(ang)
            d = Vector((math.sin(a), -math.cos(a), 0))
            p = base + d * 0.075 + Vector((0, 0, -0.002))
            q = Vector((0, -1, 0)).rotation_difference(d).to_matrix().to_4x4()
            v, f = ellipsoid(bm, p, (0.026, 0.05, 0.020), segs=10, rings=6, matrix=q, mat_index=M_FEET)  # noqa: F821
            verts += v
        tag(bm, verts, dl, gi, f"foot.{s}")

    # tail
    v, f = ellipsoid(bm, (0, 0.265, 0.085), (0.075, 0.07, 0.022), segs=12, rings=6, matrix=rot(-28, 0, 0),  # noqa: F821
                     mat_index=M_DARK)
    tag(bm, v, dl, gi, "tail")

    # head tuft: three curled feathers
    verts = []
    for k, (ang, lean, ln) in enumerate(((-24, 18, 0.07), (0, 26, 0.095), (24, 18, 0.07))):
        p = Vector((math.sin(math.radians(ang)) * 0.03, 0.01, 0.822))
        for i in range(5):
            t = i / 4
            pt = p + Vector((math.sin(math.radians(ang)) * t * 0.05, 0.02 * t - 0.03 * t * t, ln * t))
            r = 0.024 * (1 - t * 0.75)
            bv, bf = ellipsoid(bm, pt, (r, r * 0.6, r * 1.3), segs=8, rings=5,  # noqa: F821
                               matrix=rot(-lean * t, ang * 0.6, 0), mat_index=M_DARK)  # noqa: F821
            verts += bv
    tag(bm, verts, dl, gi, "tuft")


# ----------------------------------------------------------------------------- accessories
def build_accessories(col, arm, mats):
    """Skin accessories. Each is its own skinned mesh bound to one bone, named ACC_<id>."""
    out = []

    def make(name, bone, builder, smooth=True):
        bm = new_bm()  # noqa: F821
        builder(bm)
        ob = bm_to_object(bm, name, col, [mats[k] for k in ACC_MATS], smooth=smooth)  # noqa: F821
        vg = ob.vertex_groups.new(name=bone)
        vg.add(list(range(len(ob.data.vertices))), 1.0, "REPLACE")
        mod = ob.modifiers.new("Armature", "ARMATURE")
        mod.object = arm
        ob.parent = arm
        out.append(ob)
        return ob

    G, GEM, RED, FUR, KHAKI, BLACK, GLASS, WHITE, ORANGE, KNIT, BOARD, BROWN, LENS, TEAL = range(14)
    top = 0.834

    def crown(bm):
        cylinder(bm, (0, 0.01, top + 0.012), 0.105, 0.112, 0.05, segs=20, mat_index=G)  # noqa: F821
        for i in range(5):
            a = math.tau * i / 5 + math.pi
            p = Vector((math.sin(a) * 0.105, 0.01 - math.cos(a) * 0.105, top + 0.06))
            cylinder(bm, p, 0.026, 0.002, 0.06, segs=6, mat_index=G, matrix=rot(0, 0, math.degrees(a)))  # noqa: F821
            ellipsoid(bm, p + Vector((0, 0, 0.034)), (0.011, 0.011, 0.011), segs=8, rings=6, mat_index=G)  # noqa: F821
            gp = Vector((math.sin(a) * 0.111, 0.01 - math.cos(a) * 0.111, top + 0.012))
            ellipsoid(bm, gp, (0.012, 0.012, 0.014), segs=8, rings=6, mat_index=GEM)  # noqa: F821
        # scale up a little and tilt the crown jauntily
        bmesh.ops.transform(bm, matrix=Matrix.Translation((0, 0, top - 0.02)) @ rot(-8, 10, 0) @ Matrix.Diagonal((1.3, 1.3, 1.3, 1))
                            @ Matrix.Translation((0, 0, -top)),  # noqa: F821
                            verts=bm.verts[:])

    def mantle(bm):
        # red velvet collar resting on the shoulders with an ermine trim
        segs = 32
        rows = [(0.50, 0.262), (0.47, 0.292), (0.43, 0.318), (0.40, 0.330)]
        rv = []
        for (z, r) in rows:
            ring = []
            for i in range(segs):
                a = math.tau * i / segs
                ring.append(bm.verts.new((math.sin(a) * r, -math.cos(a) * r * SY, z)))
            rv.append(ring)
        for j in range(len(rv) - 1):
            for i in range(segs):
                f = bm.faces.new((rv[j][i], rv[j][(i + 1) % segs], rv[j + 1][(i + 1) % segs], rv[j + 1][i]))
                f.material_index = RED
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.012)
        v, f = [], []
        for i in range(segs):
            a = math.tau * i / segs
            p = Vector((math.sin(a) * 0.334, -math.cos(a) * 0.334 * SY, 0.395))
            ellipsoid(bm, p, (0.032, 0.032, 0.026), segs=8, rings=6, mat_index=FUR)  # noqa: F821
            if i % 4 == 0:
                ellipsoid(bm, p + Vector((math.sin(a), -math.cos(a) * SY, 0)) * 0.03, (0.008, 0.008, 0.012), segs=6,  # noqa: F821
                          rings=4, mat_index=BLACK)
        # gold clasp
        ellipsoid(bm, (0, -0.255, 0.49), (0.03, 0.012, 0.03), segs=10, rings=6, mat_index=G)  # noqa: F821

    def pith_helmet(bm):
        prof = [(0.0, 0.0), (0.035, 0.08), (0.07, 0.115), (0.10, 0.128), (0.115, 0.13)]
        segs = 24
        # dome
        dome = []
        for (h, r) in [(0.0, 0.135), (0.03, 0.13), (0.06, 0.118), (0.09, 0.094), (0.112, 0.062), (0.124, 0.03), (0.128, 0.0)]:
            ring = [bm.verts.new((math.sin(math.tau * i / segs) * r, -math.cos(math.tau * i / segs) * r, top - 0.02 + h))
                    for i in range(segs)]
            dome.append(ring)
        for j in range(len(dome) - 1):
            for i in range(segs):
                f = bm.faces.new((dome[j][i], dome[j][(i + 1) % segs], dome[j + 1][(i + 1) % segs], dome[j + 1][i]))
                f.material_index = KHAKI
        # brim
        cylinder(bm, (0, 0.0, top - 0.02), 0.205, 0.205, 0.012, segs=28, mat_index=KHAKI)  # noqa: F821
        cylinder(bm, (0, 0.0, top + 0.008), 0.137, 0.137, 0.028, segs=24, mat_index=BROWN)  # noqa: F821
        ellipsoid(bm, (0, 0, top + 0.108), (0.016, 0.016, 0.01), segs=8, rings=5, mat_index=KHAKI)  # noqa: F821
        bmesh.ops.transform(bm, matrix=Matrix.Translation((0, 0, top)) @ rot(-10, 0, 0) @ Matrix.Translation((0, 0, -top)),  # noqa: F821
                            verts=bm.verts[:])

    def tube(bm, pts, radius, matidx, segs=10, flat=1.0):
        """Smooth tube through pts; radius may be a function of t (0..1)."""
        rings = []
        n = len(pts)
        for i, p in enumerate(pts):
            p = Vector(p)
            t = i / (n - 1)
            fwd = (Vector(pts[min(n - 1, i + 1)]) - Vector(pts[max(0, i - 1)])).normalized()
            up = Vector((0, 0, 1)) if abs(fwd.z) < 0.9 else Vector((1, 0, 0))
            sx = fwd.cross(up).normalized()
            sy = sx.cross(fwd).normalized()
            r = radius(t) if callable(radius) else radius
            rings.append([bm.verts.new(p + (sx * math.cos(a) * flat + sy * math.sin(a)) * r)
                          for a in (math.tau * k / segs for k in range(segs))])
        for j in range(n - 1):
            for k in range(segs):
                f = bm.faces.new((rings[j][k], rings[j][(k + 1) % segs], rings[j + 1][(k + 1) % segs], rings[j + 1][k]))
                f.material_index = matidx
        for ring, rev in ((rings[0], True), (rings[-1], False)):
            f = bm.faces.new(list(reversed(ring)) if rev else ring)
            f.material_index = matidx

    def scarf(bm, matidx):
        def b(bm2):
            segs = 36
            pts = []
            for i in range(segs + 1):
                a = math.tau * i / segs
                pts.append((math.sin(a) * 0.252, -math.cos(a) * 0.252 * SY, 0.505 + 0.012 * math.sin(a * 2)))
            tube(bm2, pts, 0.042, matidx, segs=12, flat=1.15)
            # knitted ridges
            for i in range(0, segs, 2):
                a = math.tau * i / segs
                p = Vector((math.sin(a) * 0.262, -math.cos(a) * 0.262 * SY, 0.505 + 0.012 * math.sin(a * 2)))
                ellipsoid(bm2, p, (0.012, 0.012, 0.045), segs=6, rings=4, matrix=rot(0, 0, math.degrees(a)), mat_index=matidx)  # noqa: F821
            # a tail hanging down the front-left, fluttering out a little
            tail = [(0.10 + 0.012 * t, -0.245 - 0.05 * t * t, 0.48 - 0.2 * t) for t in (k / 7 for k in range(8))]
            tube(bm2, tail, lambda t: 0.036 - 0.006 * t, matidx, segs=10, flat=1.6)
            for k in range(4):
                ellipsoid(bm2, (0.098 + (k - 1.5) * 0.016, -0.30, 0.265), (0.006, 0.006, 0.022), segs=6, rings=4,  # noqa: F821
                          mat_index=matidx)
        return b

    def tricorn(bm):
        base = top - 0.075
        # crown of the hat, sitting down over the head
        cylinder(bm, (0, 0.0, base + 0.06), 0.19, 0.165, 0.12, segs=28, mat_index=BLACK)  # noqa: F821
        ellipsoid(bm, (0, 0, base + 0.115), (0.165, 0.165, 0.06), segs=24, rings=10, mat_index=BLACK)  # noqa: F821
        # three upturned brim flaps forming the triangle
        for i in range(3):
            a = math.tau * i / 3 + math.pi
            d = Vector((math.sin(a), -math.cos(a), 0))
            side = Vector((d.y, -d.x, 0))
            for k in range(9):
                t = (k / 8 - 0.5)
                p = d * (0.185 - abs(t) * 0.05) + side * t * 0.36 + Vector((0, 0, base + 0.05 + abs(t) * 0.07))
                m = rot(0, 0, math.degrees(a)) @ rot(-28, 0, 0)  # noqa: F821
                ellipsoid(bm, p, (0.05, 0.02, 0.06), segs=8, rings=5, matrix=m, mat_index=BLACK)  # noqa: F821
                ellipsoid(bm, p + d * 0.022 + Vector((0, 0, 0.052)), (0.048, 0.009, 0.008), segs=8, rings=4,  # noqa: F821
                          matrix=rot(0, 0, math.degrees(a)), mat_index=G)  # noqa: F821
        # gold badge on the front flap
        ellipsoid(bm, (0, -0.215, base + 0.11), (0.032, 0.012, 0.032), segs=10, rings=6, mat_index=G)  # noqa: F821
        ellipsoid(bm, (0, -0.226, base + 0.11), (0.014, 0.008, 0.014), segs=8, rings=5, mat_index=GEM)  # noqa: F821
        bmesh.ops.transform(bm, matrix=Matrix.Translation((0, 0, top)) @ rot(-6, -8, 0) @ Matrix.Translation((0, 0, -top)),  # noqa: F821
                            verts=bm.verts[:])

    def eyepatch(bm):
        c, rmat, n = eye_frame(-1)  # over the right eye
        ellipsoid(bm, c + n * 0.022, (0.07, 0.012, 0.082), segs=16, rings=8, matrix=rmat, mat_index=BLACK)  # noqa: F821
        # strap around the head
        segs = 28
        for i in range(segs):
            a = math.tau * i / segs
            z = 0.70 - 0.11 * math.cos(a - 0.4)
            r = radius_at(z) + 0.006
            p = Vector((math.sin(a) * r, -math.cos(a) * r * SY, z))
            if face_angle(a) < 0.5:
                continue
            ellipsoid(bm, p, (0.012, 0.012, 0.007), segs=6, rings=4, mat_index=BLACK)  # noqa: F821

    def bubble_helmet(bm):
        ellipsoid(bm, (0, -0.012, 0.645), (0.29, 0.29, 0.27), segs=28, rings=16, mat_index=GLASS)  # noqa: F821
        cylinder(bm, (0, -0.0, 0.47), 0.285, 0.27, 0.06, segs=28, mat_index=WHITE)  # noqa: F821
        cylinder(bm, (0, -0.0, 0.47), 0.29, 0.29, 0.022, segs=28, mat_index=ORANGE)  # noqa: F821
        ellipsoid(bm, (0.2, -0.17, 0.74), (0.035, 0.015, 0.05), segs=8, rings=5, matrix=rot(0, 30, 40), mat_index=WHITE)  # noqa: F821

    def jetpack(bm):
        v, f = box(bm, (0, 0.30, 0.34), (0.30, 0.12, 0.30), mat_index=WHITE)  # noqa: F821
        bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.verts[0] in v and e.verts[1] in v], offset=0.03, segments=3,
                        affect="EDGES")
        for s in (-1, 1):
            cylinder(bm, (s * 0.085, 0.375, 0.34), 0.05, 0.05, 0.26, segs=14, mat_index=ORANGE)  # noqa: F821
            cylinder(bm, (s * 0.085, 0.375, 0.195), 0.04, 0.03, 0.04, segs=12, mat_index=BLACK)  # noqa: F821
        ellipsoid(bm, (0, 0.24, 0.46), (0.04, 0.01, 0.025), segs=8, rings=5, mat_index=TEAL)  # noqa: F821

    def beanie(bm):
        segs = 24
        rows = [(top - 0.07, 0.205), (top - 0.03, 0.198), (top + 0.01, 0.178), (top + 0.05, 0.142), (top + 0.08, 0.098),
                (top + 0.098, 0.05), (top + 0.103, 0.0)]
        rv = []
        for (z, r) in rows:
            rv.append([bm.verts.new((math.sin(math.tau * i / segs) * r, -math.cos(math.tau * i / segs) * r * SY, z))
                       for i in range(segs)])
        for j in range(len(rv) - 1):
            for i in range(segs):
                f = bm.faces.new((rv[j][i], rv[j][(i + 1) % segs], rv[j + 1][(i + 1) % segs], rv[j + 1][i]))
                f.material_index = KNIT if j != 2 else WHITE
        # rolled cuff
        for i in range(segs):
            a = math.tau * i / segs
            p = Vector((math.sin(a) * 0.212, -math.cos(a) * 0.212 * SY, top - 0.055))
            ellipsoid(bm, p, (0.032, 0.03, 0.03), segs=8, rings=5, mat_index=KNIT)  # noqa: F821
        ellipsoid(bm, (0, 0.0, top + 0.12), (0.05, 0.05, 0.05), segs=12, rings=8, mat_index=WHITE)  # noqa: F821
        bmesh.ops.transform(bm, matrix=Matrix.Translation((0, 0, top)) @ rot(-6, 6, 0) @ Matrix.Translation((0, 0, -top)),  # noqa: F821
                            verts=bm.verts[:])

    def goggles(bm):
        z = 0.765
        segs = 30
        for i in range(segs):
            a = math.tau * i / segs
            r = radius_at(z) + 0.01
            p = Vector((math.sin(a) * r, -math.cos(a) * r * SY, z))
            ellipsoid(bm, p, (0.018, 0.018, 0.014), segs=6, rings=4, mat_index=BLACK)  # noqa: F821
        for s in (-1, 1):
            th = 0.36 if s > 0 else math.tau - 0.36
            p, n = surface(z, th, push=0.03)
            q = Vector((0, -1, 0)).rotation_difference(n).to_matrix().to_4x4()
            ellipsoid(bm, p, (0.07, 0.03, 0.05), segs=14, rings=8, matrix=q, mat_index=WHITE)  # noqa: F821
            ellipsoid(bm, p + n * 0.016, (0.058, 0.02, 0.04), segs=14, rings=8, matrix=q, mat_index=LENS)  # noqa: F821

    def snowboard(bm):
        v, f = box(bm, (0, -0.08, -0.006), (0.86, 0.30, 0.024), mat_index=BOARD)  # noqa: F821
        for vv in v:
            t = abs(vv.co.x) / 0.43
            vv.co.z += max(0, t - 0.74) * 0.3
            vv.co.y = -0.08 + (vv.co.y + 0.08) * (1.0 - 0.12 * math.cos(t * math.pi / 2))
        for s_ in (-1, 1):
            box(bm, (s_ * 0.105, -0.10, 0.012), (0.12, 0.17, 0.016), mat_index=BLACK)  # noqa: F821
            box(bm, (s_ * 0.105, -0.025, 0.04), (0.11, 0.02, 0.06), mat_index=BLACK)  # noqa: F821
        box(bm, (0, -0.08, 0.0065), (0.80, 0.05, 0.002), mat_index=ORANGE)  # noqa: F821

    make("ACC_Crown", "head", crown)
    make("ACC_Mantle", "chest", mantle)
    make("ACC_PithHelmet", "head", pith_helmet)
    make("ACC_ScarfRed", "chest", scarf(None, RED))
    make("ACC_Tricorn", "head", tricorn)
    make("ACC_Eyepatch", "head", eyepatch)
    make("ACC_Bubble", "head", bubble_helmet)
    make("ACC_JetPack", "chest", jetpack)
    make("ACC_Beanie", "head", beanie)
    make("ACC_Goggles", "head", goggles)
    make("ACC_Snowboard", "root", snowboard, smooth=False)
    return out


ACC_MATS = ["PS_Gold", "PS_Gem", "PS_Red", "PS_Fur", "PS_Khaki", "PS_Black", "PS_Glass", "PS_White", "PS_Orange",
            "PS_Knit", "PS_Board", "PS_Brown", "PS_Lens", "PS_Teal"]


# ----------------------------------------------------------------------------- animation
def pose_key(arm, action_name, length, keys, mirror=True):
    """
    keys: {bone: {frame: {"r": (x, y, z) deg in rest armature axes, "l": (x, y, z), "s": (x, y, z)}}}
    .L bones are mirrored onto .R unless .R has its own keys.
    """
    ad = arm.animation_data or arm.animation_data_create()
    act = bpy.data.actions.get(action_name)
    if act:
        bpy.data.actions.remove(act)
    act = bpy.data.actions.new(action_name)
    act.use_fake_user = True
    ad.action = act
    keys = dict(keys)
    if mirror:
        for b in list(keys):
            if b.endswith(".L") and b[:-2] + ".R" not in keys:
                mk = {}
                for fr, ch in keys[b].items():
                    c = {}
                    if "r" in ch:
                        x, y, z = ch["r"]
                        c["r"] = (x, -y, -z)
                    if "l" in ch:
                        x, y, z = ch["l"]
                        c["l"] = (-x, y, z)
                    if "s" in ch:
                        c["s"] = ch["s"]
                    mk[fr] = c
                keys[b[:-2] + ".R"] = mk
    for bname, frames in keys.items():
        pb = arm.pose.bones[bname]
        pb.rotation_mode = "QUATERNION"
        rest = pb.bone.matrix_local.to_3x3()
        rinv = rest.inverted()
        chans = set()
        for ch in frames.values():
            chans |= set(ch)
        # fill both ends so every clip loops and every keyed channel starts defined
        for fr in sorted(frames):
            ch = frames[fr]
            if "r" in chans:
                r = ch.get("r")
                if r is None:
                    continue
                if isinstance(r, Quaternion):
                    q = r
                else:
                    q = Euler(tuple(math.radians(a) for a in r), "XYZ").to_quaternion()
                ql = (rinv @ q.to_matrix() @ rest).to_quaternion()
                pb.rotation_quaternion = ql
                pb.keyframe_insert("rotation_quaternion", frame=fr, group=bname)
        for fr in sorted(frames):
            ch = frames[fr]
            if "l" in ch:
                pb.location = rinv @ Vector(ch["l"])
                pb.keyframe_insert("location", frame=fr, group=bname)
            if "s" in ch:
                pb.scale = ch["s"]
                pb.keyframe_insert("scale", frame=fr, group=bname)
    # reset pose so the next action starts clean
    for pb in arm.pose.bones:
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)
        pb.scale = (1, 1, 1)
    ad.action = None
    track = ad.nla_tracks.new()
    track.name = action_name
    strip = track.strips.new(action_name, 0, act)
    strip.action_frame_start = 0
    strip.action_frame_end = length
    track.mute = True
    return act


def lid_q(side, deg):
    """Rotation that swings an eyelid closed by deg degrees about the eye's side axis."""
    c, rmat, n = eye_frame(side)
    axis = rmat.to_3x3() @ Vector((1, 0, 0))
    return Quaternion(axis, math.radians(deg))


def F(*pairs):
    return dict(pairs)


def animations(arm):
    A = {}
    LID_SHUT = 168  # degrees to fully cover the eye

    def lids(frames):
        """frames: {frame: closed_degrees} -> keys for both lids."""
        return ({f: {"r": lid_q(1, d)} for f, d in frames.items()},
                {f: {"r": lid_q(-1, d)} for f, d in frames.items()})

    # ---- Idle: breathing, a gentle sway, one blink
    lL, lR = lids({0: 0, 40: 0, 42: LID_SHUT, 45: 0, 60: 0})
    A["Idle"] = (60, {
        "root": {0: {"l": (0, 0, 0)}, 60: {"l": (0, 0, 0)}},
        "hips": {0: {"r": (0, 0, 0)}, 15: {"r": (0, 2.5, 0)}, 45: {"r": (0, -2.5, 0)}, 60: {"r": (0, 0, 0)}},
        "chest": {0: {"l": (0, 0, 0), "r": (0, 0, 0)}, 30: {"l": (0, 0, 0.009), "r": (-2, 0, 0)}, 60: {"l": (0, 0, 0), "r": (0, 0, 0)}},
        "head": {0: {"r": (0, 0, 0)}, 20: {"r": (3, 0, 5)}, 40: {"r": (-2, 0, -4)}, 60: {"r": (0, 0, 0)}},
        "wing.L": {0: {"r": (0, -5, 0)}, 30: {"r": (0, -10, 0)}, 60: {"r": (0, -5, 0)}},
        "tuft": {0: {"r": (0, 0, 0)}, 12: {"r": (9, 0, 0)}, 26: {"r": (-6, 0, 0)}, 42: {"r": (3, 0, 0)}, 60: {"r": (0, 0, 0)}},
        "lid.L": lL, "lid.R": lR,
    })

    # ---- Walk: a proper waddle
    A["Walk"] = (24, {
        "root": {0: {"l": (0, 0, 0)}, 6: {"l": (0, 0, 0.025)}, 12: {"l": (0, 0, 0)}, 18: {"l": (0, 0, 0.025)}, 24: {"l": (0, 0, 0)}},
        "hips": {0: {"r": (4, 0, 0)}, 6: {"r": (4, -10, -4)}, 12: {"r": (4, 0, 0)}, 18: {"r": (4, 10, 4)}, 24: {"r": (4, 0, 0)}},
        "head": {0: {"r": (-3, 0, 0)}, 6: {"r": (-3, 7, 3)}, 12: {"r": (-3, 0, 0)}, 18: {"r": (-3, -7, -3)}, 24: {"r": (-3, 0, 0)}},
        "foot.L": {0: {"l": (0, 0, 0), "r": (0, 0, 0)}, 6: {"l": (0, -0.035, 0.05), "r": (-18, 0, 0)}, 12: {"l": (0, 0, 0), "r": (0, 0, 0)}, 24: {"l": (0, 0, 0), "r": (0, 0, 0)}},
        "foot.R": {0: {"l": (0, 0, 0), "r": (0, 0, 0)}, 12: {"l": (0, 0, 0), "r": (0, 0, 0)}, 18: {"l": (0, -0.035, 0.05), "r": (-18, 0, 0)}, 24: {"l": (0, 0, 0), "r": (0, 0, 0)}},
        "wing.L": {0: {"r": (0, -16, 0)}, 6: {"r": (0, -26, 0)}, 12: {"r": (0, -16, 0)}, 18: {"r": (0, -9, 0)}, 24: {"r": (0, -16, 0)}},
        "wing.R": {0: {"r": (0, 16, 0)}, 6: {"r": (0, 9, 0)}, 12: {"r": (0, 16, 0)}, 18: {"r": (0, 26, 0)}, 24: {"r": (0, 16, 0)}},
        "tuft": {0: {"r": (0, 0, 0)}, 6: {"r": (-9, 0, 0)}, 12: {"r": (0, 0, 0)}, 18: {"r": (-9, 0, 0)}, 24: {"r": (0, 0, 0)}},
        "tail": {0: {"r": (0, 0, 0)}, 6: {"r": (0, 0, 14)}, 12: {"r": (0, 0, 0)}, 18: {"r": (0, 0, -14)}, 24: {"r": (0, 0, 0)}},
    })

    # ---- Slide: belly toboggan, head up, flippers swept back
    A["Slide"] = (20, {
        "root": {0: {"l": (0, 0, 0.265), "r": (80, 0, 0)}, 10: {"l": (0, 0, 0.27), "r": (79, 3, 0)}, 20: {"l": (0, 0, 0.265), "r": (80, 0, 0)}},
        "head": {0: {"r": (-78, 0, 0)}, 10: {"r": (-74, 0, 5)}, 20: {"r": (-78, 0, 0)}},
        "wing.L": {0: {"r": (-8, -22, 0)}, 5: {"r": (-8, -30, 0)}, 10: {"r": (-8, -22, 0)}, 15: {"r": (-8, -28, 0)}, 20: {"r": (-8, -22, 0)}},
        "foot.L": {0: {"r": (-75, 0, 0)}, 10: {"r": (-65, 0, 0)}, 20: {"r": (-75, 0, 0)}},
        "foot.R": {0: {"r": (-65, 0, 0)}, 10: {"r": (-75, 0, 0)}, 20: {"r": (-65, 0, 0)}},
        "jaw": {0: {"r": (12, 0, 0)}, 20: {"r": (12, 0, 0)}},
        "tuft": {0: {"r": (-30, 0, 0)}, 5: {"r": (-38, 0, 0)}, 10: {"r": (-30, 0, 0)}, 15: {"r": (-38, 0, 0)}, 20: {"r": (-30, 0, 0)}},
    })

    # ---- Slip: feet shoot forward, arms flail
    A["Slip"] = (24, {
        "root": {0: {"l": (0, 0, 0.02)}, 24: {"l": (0, 0, 0.02)}},
        "hips": {0: {"r": (-18, 0, 0)}, 6: {"r": (-24, 6, 0)}, 12: {"r": (-15, -6, 0)}, 18: {"r": (-23, 4, 0)}, 24: {"r": (-18, 0, 0)}},
        "head": {0: {"r": (8, 0, 8)}, 12: {"r": (12, 0, -8)}, 24: {"r": (8, 0, 8)}},
        "foot.L": {0: {"r": (40, 0, 0), "l": (0, -0.05, 0.05)}, 12: {"r": (25, 0, 0), "l": (0, -0.03, 0.03)}, 24: {"r": (40, 0, 0), "l": (0, -0.05, 0.05)}},
        "foot.R": {0: {"r": (20, 0, 0), "l": (0, -0.02, 0.02)}, 12: {"r": (42, 0, 0), "l": (0, -0.06, 0.05)}, 24: {"r": (20, 0, 0), "l": (0, -0.02, 0.02)}},
        "wing.L": {0: {"r": (0, -70, 0)}, 6: {"r": (20, -115, 0)}, 12: {"r": (0, -60, 0)}, 18: {"r": (-20, -105, 0)}, 24: {"r": (0, -70, 0)}},
        "wing.R": {0: {"r": (0, 105, 0)}, 6: {"r": (-20, 62, 0)}, 12: {"r": (0, 115, 0)}, 18: {"r": (20, 70, 0)}, 24: {"r": (0, 105, 0)}},
        "jaw": {0: {"r": (22, 0, 0)}, 24: {"r": (22, 0, 0)}},
        "brow.L": {0: {"l": (0, 0, 0.012), "r": (0, 14, 0)}, 24: {"l": (0, 0, 0.012), "r": (0, 14, 0)}},
    })

    # ---- Fall: frantic flapping all the way down
    A["Fall"] = (20, {
        "hips": {0: {"r": (-12, 0, 0)}, 10: {"r": (-6, 0, 6)}, 20: {"r": (-12, 0, 0)}},
        "head": {0: {"r": (-22, 0, 0)}, 10: {"r": (-26, 0, 6)}, 20: {"r": (-22, 0, 0)}},
        "wing.L": {0: {"r": (0, -40, 0)}, 5: {"r": (0, -150, 0)}, 10: {"r": (0, -40, 0)}, 15: {"r": (0, -150, 0)}, 20: {"r": (0, -40, 0)}},
        "foot.L": {0: {"r": (35, 0, 0)}, 5: {"r": (-30, 0, 0)}, 10: {"r": (35, 0, 0)}, 15: {"r": (-30, 0, 0)}, 20: {"r": (35, 0, 0)}},
        "foot.R": {0: {"r": (-30, 0, 0)}, 5: {"r": (35, 0, 0)}, 10: {"r": (-30, 0, 0)}, 15: {"r": (35, 0, 0)}, 20: {"r": (-30, 0, 0)}},
        "jaw": {0: {"r": (34, 0, 0)}, 10: {"r": (26, 0, 0)}, 20: {"r": (34, 0, 0)}},
        "brow.L": {0: {"l": (0, 0, 0.02), "r": (0, 18, 0)}, 20: {"l": (0, 0, 0.02), "r": (0, 18, 0)}},
        "tuft": {0: {"r": (25, 0, 0)}, 5: {"r": (-25, 0, 0)}, 10: {"r": (25, 0, 0)}, 15: {"r": (-25, 0, 0)}, 20: {"r": (25, 0, 0)}},
    })

    # ---- Wobble: teetering on an edge, windmilling
    A["Wobble"] = (30, {
        "hips": {0: {"r": (14, 0, 0)}, 8: {"r": (-12, 3, 0)}, 15: {"r": (16, -3, 0)}, 23: {"r": (-10, 3, 0)}, 30: {"r": (14, 0, 0)}},
        "head": {0: {"r": (-10, 0, 0)}, 8: {"r": (10, 0, 5)}, 15: {"r": (-12, 0, -5)}, 23: {"r": (8, 0, 4)}, 30: {"r": (-10, 0, 0)}},
        "wing.L": {0: {"r": (0, -85, 0)}, 7: {"r": (55, -85, 0)}, 15: {"r": (0, -85, 0)}, 22: {"r": (-55, -85, 0)}, 30: {"r": (0, -85, 0)}},
        "wing.R": {0: {"r": (0, 85, 0)}, 7: {"r": (-55, 85, 0)}, 15: {"r": (0, 85, 0)}, 22: {"r": (55, 85, 0)}, 30: {"r": (0, 85, 0)}},
        "jaw": {0: {"r": (16, 0, 0)}, 15: {"r": (24, 0, 0)}, 30: {"r": (16, 0, 0)}},
        "brow.L": {0: {"l": (0, 0, 0.014), "r": (0, 16, 0)}, 30: {"l": (0, 0, 0.014), "r": (0, 16, 0)}},
        "foot.L": {0: {"r": (0, 0, 0)}, 8: {"r": (-15, 0, 0)}, 15: {"r": (0, 0, 0)}, 30: {"r": (0, 0, 0)}},
    })

    # ---- Celebrate: happy hops and flapping
    A["Celebrate"] = (30, {
        "root": {0: {"l": (0, 0, 0)}, 8: {"l": (0, 0, 0.2)}, 14: {"l": (0, 0, 0.26)}, 21: {"l": (0, 0, 0.1)}, 25: {"l": (0, 0, 0)}, 30: {"l": (0, 0, 0)}},
        "hips": {0: {"s": (1.08, 0.9, 1.08)}, 6: {"s": (0.95, 1.08, 0.95)}, 22: {"s": (1, 1, 1)}, 26: {"s": (1.09, 0.88, 1.09)}, 30: {"s": (1.08, 0.9, 1.08)}},
        "head": {0: {"r": (-14, 0, 8)}, 15: {"r": (-18, 0, -8)}, 30: {"r": (-14, 0, 8)}},
        "wing.L": {0: {"r": (0, -120, 0)}, 5: {"r": (0, -155, 0)}, 10: {"r": (0, -110, 0)}, 15: {"r": (0, -155, 0)}, 20: {"r": (0, -110, 0)}, 25: {"r": (0, -155, 0)}, 30: {"r": (0, -120, 0)}},
        "jaw": {0: {"r": (26, 0, 0)}, 30: {"r": (26, 0, 0)}},
        "brow.L": {0: {"l": (0, 0, 0.015)}, 30: {"l": (0, 0, 0.015)}},
        "foot.L": {0: {"r": (0, 0, 0)}, 12: {"r": (-25, 0, 0)}, 25: {"r": (0, 0, 0)}, 30: {"r": (0, 0, 0)}},
        "tuft": {0: {"r": (0, 0, 0)}, 8: {"r": (-25, 0, 0)}, 16: {"r": (20, 0, 0)}, 26: {"r": (-10, 0, 0)}, 30: {"r": (0, 0, 0)}},
    })

    # ---- LookAround: curious glance left and right
    lL, lR = lids({0: 0, 42: 0, 44: LID_SHUT, 47: 0, 90: 0})
    A["LookAround"] = (90, {
        "head": {0: {"r": (0, 0, 0)}, 14: {"r": (-4, 6, 42)}, 34: {"r": (-4, 6, 42)}, 50: {"r": (-4, -6, -42)}, 70: {"r": (-4, -6, -42)}, 84: {"r": (0, 0, 0)}, 90: {"r": (0, 0, 0)}},
        "chest": {0: {"r": (0, 0, 0)}, 16: {"r": (0, 0, 12)}, 34: {"r": (0, 0, 12)}, 52: {"r": (0, 0, -12)}, 70: {"r": (0, 0, -12)}, 86: {"r": (0, 0, 0)}, 90: {"r": (0, 0, 0)}},
        "eye.L": {0: {"r": (0, 0, 0)}, 8: {"r": (0, 0, 24)}, 34: {"r": (0, 0, 24)}, 44: {"r": (0, 0, -24)}, 70: {"r": (0, 0, -24)}, 80: {"r": (0, 0, 0)}, 90: {"r": (0, 0, 0)}},
        "eye.R": {0: {"r": (0, 0, 0)}, 8: {"r": (0, 0, 24)}, 34: {"r": (0, 0, 24)}, 44: {"r": (0, 0, -24)}, 70: {"r": (0, 0, -24)}, 80: {"r": (0, 0, 0)}, 90: {"r": (0, 0, 0)}},
        "tuft": {0: {"r": (0, 0, 0)}, 18: {"r": (0, 0, -12)}, 30: {"r": (0, 0, 4)}, 54: {"r": (0, 0, 12)}, 66: {"r": (0, 0, -4)}, 90: {"r": (0, 0, 0)}},
        "lid.L": lL, "lid.R": lR,
    }, False)

    # ---- Shiver: brrr
    A["Shiver"] = (12, {
        "hips": {0: {"s": (1.04, 0.95, 1.04)}, 12: {"s": (1.04, 0.95, 1.04)}},
        "chest": {0: {"r": (6, 0, 3)}, 3: {"r": (6, 0, -3)}, 6: {"r": (6, 0, 3)}, 9: {"r": (6, 0, -3)}, 12: {"r": (6, 0, 3)}},
        "head": {0: {"r": (4, 0, -4)}, 3: {"r": (4, 0, 4)}, 6: {"r": (4, 0, -4)}, 9: {"r": (4, 0, 4)}, 12: {"r": (4, 0, -4)}},
        "wing.L": {0: {"r": (-10, 7, 0)}, 3: {"r": (-10, 4, 0)}, 6: {"r": (-10, 7, 0)}, 9: {"r": (-10, 4, 0)}, 12: {"r": (-10, 7, 0)}},
        "jaw": {0: {"r": (0, 0, 0)}, 2: {"r": (9, 0, 0)}, 4: {"r": (0, 0, 0)}, 6: {"r": (9, 0, 0)}, 8: {"r": (0, 0, 0)}, 10: {"r": (9, 0, 0)}, 12: {"r": (0, 0, 0)}},
        "brow.L": {0: {"l": (0, 0, 0.01), "r": (0, 14, 0)}, 12: {"l": (0, 0, 0.01), "r": (0, 14, 0)}},
        "tuft": {0: {"r": (0, 0, 6)}, 3: {"r": (0, 0, -6)}, 6: {"r": (0, 0, 6)}, 9: {"r": (0, 0, -6)}, 12: {"r": (0, 0, 6)}},
    })

    # ---- Hop: startled jump when ice breaks nearby
    A["Hop"] = (16, {
        "root": {0: {"l": (0, 0, 0)}, 3: {"l": (0, 0, 0)}, 7: {"l": (0, 0, 0.17)}, 11: {"l": (0, 0, 0.04)}, 13: {"l": (0, 0, 0)}, 16: {"l": (0, 0, 0)}},
        "hips": {0: {"s": (1, 1, 1)}, 3: {"s": (1.12, 0.84, 1.12)}, 7: {"s": (0.94, 1.1, 0.94)}, 13: {"s": (1.08, 0.9, 1.08)}, 16: {"s": (1, 1, 1)}},
        "wing.L": {0: {"r": (0, 0, 0)}, 6: {"r": (0, -70, 0)}, 11: {"r": (0, -40, 0)}, 16: {"r": (0, 0, 0)}},
        "jaw": {0: {"r": (0, 0, 0)}, 6: {"r": (24, 0, 0)}, 16: {"r": (0, 0, 0)}},
        "brow.L": {0: {"l": (0, 0, 0)}, 6: {"l": (0, 0, 0.02)}, 16: {"l": (0, 0, 0)}},
        "tuft": {0: {"r": (0, 0, 0)}, 7: {"r": (30, 0, 0)}, 12: {"r": (-15, 0, 0)}, 16: {"r": (0, 0, 0)}},
    }, False)

    # ---- Nervous: peering down over the edge
    A["Nervous"] = (40, {
        "hips": {0: {"r": (8, 0, 0)}, 40: {"r": (8, 0, 0)}},
        "head": {0: {"r": (26, 0, 0)}, 10: {"r": (28, 0, 5)}, 20: {"r": (26, 0, 0)}, 30: {"r": (28, 0, -5)}, 40: {"r": (26, 0, 0)}},
        "eye.L": {0: {"r": (22, 0, 0)}, 40: {"r": (22, 0, 0)}},
        "eye.R": {0: {"r": (22, 0, 0)}, 40: {"r": (22, 0, 0)}},
        "wing.L": {0: {"r": (-14, 6, 0)}, 10: {"r": (-14, 2, 0)}, 20: {"r": (-14, 6, 0)}, 30: {"r": (-14, 2, 0)}, 40: {"r": (-14, 6, 0)}},
        "brow.L": {0: {"l": (0, 0, 0.012), "r": (0, 18, 0)}, 40: {"l": (0, 0, 0.012), "r": (0, 18, 0)}},
        "jaw": {0: {"r": (6, 0, 0)}, 20: {"r": (10, 0, 0)}, 40: {"r": (6, 0, 0)}},
    })
    return A


# ----------------------------------------------------------------------------- build
def build_penguin():
    sc = use_scene("BTI_Penguin")  # noqa: F821
    clear_scene(sc)  # noqa: F821
    col = collection(sc, "PG_Penguin")  # noqa: F821

    tex_dir = os.path.join(GAME, "blender", "textures")  # noqa: F821
    feather = feather_normal_map(os.path.join(tex_dir, "penguin_feathers_normal.png"))
    body_tex = body_color_map(os.path.join(tex_dir, "penguin_body_color.png"))

    mats = {
        "PG_Body": material("PG_Body", "#ffffff", 0.0, 0.58, base_img=body_tex, normal_img=feather, normal_scale=0.2,  # noqa: F821
                            normal_repeat=(7, 5)),
        "PG_Belly": material("PG_Belly", "#f7f3e8", 0.0, 0.68),  # noqa: F821
        "PG_Dark": material("PG_Dark", "#1f2b48", 0.0, 0.5),  # noqa: F821
        "PG_Beak": material("PG_Beak", "#ff9b2f", 0.0, 0.38),  # noqa: F821
        "PG_Feet": material("PG_Feet", "#ff8a24", 0.0, 0.5),  # noqa: F821
        "PG_EyeWhite": material("PG_EyeWhite", "#ffffff", 0.0, 0.18),  # noqa: F821
        "PG_Pupil": material("PG_Pupil", "#10131c", 0.0, 0.12),  # noqa: F821
        "PG_Shine": material("PG_Shine", "#ffffff", 0.0, 0.2, emit="#ffffff", strength=1.5),  # noqa: F821
        "PG_Cheek": material("PG_Cheek", "#ff8fa6", 0.0, 0.6),  # noqa: F821
        "PS_Gold": material("PS_Gold", "#ffc93c", 1.0, 0.28),  # noqa: F821
        "PS_Gem": material("PS_Gem", "#e0245e", 0.1, 0.15, emit="#7a0f2f", strength=0.6),  # noqa: F821
        "PS_Red": material("PS_Red", "#c8283a", 0.0, 0.6),  # noqa: F821
        "PS_Fur": material("PS_Fur", "#fbf8f1", 0.0, 0.9),  # noqa: F821
        "PS_Khaki": material("PS_Khaki", "#d7b878", 0.0, 0.75),  # noqa: F821
        "PS_Black": material("PS_Black", "#1b1d24", 0.0, 0.55),  # noqa: F821
        "PS_Glass": material("PS_Glass", "#cfefff", 0.0, 0.05, alpha=0.22),  # noqa: F821
        "PS_White": material("PS_White", "#f1f3f6", 0.0, 0.45),  # noqa: F821
        "PS_Orange": material("PS_Orange", "#ff7a1a", 0.0, 0.45),  # noqa: F821
        "PS_Knit": material("PS_Knit", "#18b6a8", 0.0, 0.85),  # noqa: F821
        "PS_Board": material("PS_Board", "#7356ff", 0.2, 0.35),  # noqa: F821
        "PS_Brown": material("PS_Brown", "#6b4423", 0.0, 0.7),  # noqa: F821
        "PS_Lens": material("PS_Lens", "#ff9e2c", 0.9, 0.08, emit="#ff6a00", strength=0.25),  # noqa: F821
        "PS_Teal": material("PS_Teal", "#38e0ff", 0.0, 0.3, emit="#38e0ff", strength=1.2),  # noqa: F821
    }

    # armature
    arm_data = bpy.data.armatures.new("PenguinRig")
    arm = bpy.data.objects.new("PenguinRig", arm_data)
    col.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    arm.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones
    for name, h, t, parent in BONES + face_bones():
        b = eb.new(name)
        b.head = h
        b.tail = t
        b.roll = 0.0
        if parent:
            b.parent = eb[parent]
            b.use_connect = False
        b.use_deform = True
    bpy.ops.object.mode_set(mode="OBJECT")
    bone_names = [b.name for b in arm_data.bones]
    gi = {n: i for i, n in enumerate(bone_names)}

    # body mesh with procedural weights
    bm = new_bm()  # noqa: F821
    dl = bm.verts.layers.deform.verify()
    build_body(bm, dl, gi)
    build_parts(bm, dl, gi)
    order = ["PG_Body", "PG_Belly", "PG_Beak", "PG_Feet", "PG_EyeWhite", "PG_Pupil", "PG_Shine", "PG_Cheek", "PG_Dark"]
    body = bm_to_object(bm, "Penguin", col, [mats[k] for k in order], smooth=True)  # noqa: F821
    for n in bone_names:
        body.vertex_groups.new(name=n)
    mod = body.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    body.parent = arm

    accs = build_accessories(col, arm, mats)
    if "build_skin_accessories" in globals():  # build_skins.py: the 25 unlockable penguins
        skin_materials(mats)  # noqa: F821
        looks = body_looks(mats, tex_dir, feather)  # noqa: F821
        accs += build_skin_accessories(col, arm, mats)  # noqa: F821
        accs.append(material_library(col, arm, looks, mats))  # noqa: F821

    # animations
    clips = animations(arm)
    for name, spec in clips.items():
        length, keys = spec[0], spec[1]
        pose_key(arm, name, length, keys)
    sc.frame_start, sc.frame_end = 0, 60
    return sc, arm, body, accs


def export_penguin(sc, arm, body, accs):
    # full size and not published: compress_penguin.mjs makes the copy the game loads
    path = os.path.join(GAME, "blender", "exports", "penguin.glb")  # noqa: F821
    for t in arm.animation_data.nla_tracks:
        t.mute = False
    # accessories are plain colours, so their UVs would only add weight to the file
    for ob in accs:
        if ob.name.startswith("ACC_"):
            while ob.data.uv_layers:
                ob.data.uv_layers.remove(ob.data.uv_layers[0])
    size = export_glb(sc, path, [arm, body] + accs, animations=True)  # noqa: F821
    for t in arm.animation_data.nla_tracks:
        t.mute = True
    return path, size

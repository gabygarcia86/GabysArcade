"""
The first 25 extra penguins (the rest are in build_skins_more.py): their outfits (accessory meshes) and their body looks (alternate
body materials and textures).

Loaded by run.py next to build_penguin.py and called from build_penguin(), so everything
here shares its namespace (surface, radius_at, eye_frame, BONES, face_bones, SY, ...).

Accessories
  Each is a skinned mesh named ACC_<Name>. Most follow one bone; garments that hug the
  body (coats, robes, armour, bandages) use the same smooth hips > chest > head weights
  as the body, and anything on a flipper or a foot follows that bone.

Body looks
  Alternate materials named PV_<Look><Part>. They ride along in penguin.glb on a hidden
  PG_MatLib mesh; the game swaps them onto the body (see SKINS in js/game/skins.js).
"""
import bpy, bmesh, math, os, random
import numpy as np
from mathutils import Vector, Matrix

TOP = 0.834  # top of the head


# ============================================================================ materials
SKIN_MAT_SPEC = {
    # name: (colour, metal, rough[, emission colour, strength][, alpha])
    "PS_HeroBlue": ("#2452d8", 0.0, 0.45),
    "PS_HeroRed": ("#e0262f", 0.0, 0.5),
    "PS_Yellow": ("#ffd21f", 0.0, 0.45),
    "PS_Steel": ("#d3dae3", 1.0, 0.26),
    "PS_DarkSteel": ("#5f6976", 1.0, 0.36),
    "PS_Wood": ("#9b6a3b", 0.0, 0.72),
    "PS_Leather": ("#29211f", 0.0, 0.4),
    "PS_Tan": ("#c9a167", 0.0, 0.72),
    "PS_Tweed": ("#8b6b47", 0.0, 0.88),
    "PS_Purple": ("#6c3fd2", 0.0, 0.55),
    "PS_DeepPurple": ("#36196f", 0.0, 0.6),
    "PS_Star": ("#ffe36b", 0.0, 0.4, "#ffd23a", 2.5),
    "PS_GlowGreen": ("#9dff7a", 0.0, 0.3, "#6dff4a", 3.0),
    "PS_GlowCyan": ("#8ff7ff", 0.0, 0.2, "#3ff0ff", 3.0),
    "PS_GlowRed": ("#ff6a5a", 0.0, 0.3, "#ff2a1a", 3.0),
    "PS_GlowPurple": ("#d89bff", 0.0, 0.3, "#b04dff", 3.0),
    "PS_Green": ("#4cbb47", 0.0, 0.5),
    "PS_DarkGreen": ("#2b6e34", 0.0, 0.6),
    "PS_Bandage": ("#ebe2c9", 0.0, 0.92),
    "PS_Pink": ("#ff5fb0", 0.0, 0.42),
    "PS_Sequin": ("#e13bd0", 0.85, 0.22),
    "PS_Silver": ("#dfe6ee", 0.85, 0.32),
    "PS_Rubber": ("#25262b", 0.0, 0.72),
    "PS_Ball": ("#ef6a1c", 0.0, 0.66),
    "PS_JerseyRed": ("#d8232f", 0.0, 0.62),
    "PS_Crystal": ("#a8e8ff", 0.0, 0.06, "#4fd0ff", 1.4, 0.8),
    "PS_BeeWing": ("#eef8ff", 0.0, 0.08, None, 0.0, 0.42),
    "PS_Vest": ("#ff7417", 0.0, 0.55),
    "PS_HiVis": ("#e9ff3c", 0.0, 0.32, "#b8ff00", 0.35),
    "PS_Reflect": ("#dde2e8", 0.85, 0.22),
    "PS_Copper": ("#c46a2c", 1.0, 0.34),
    "PS_Ivory": ("#f3ead2", 0.0, 0.5),
    "PS_Membrane": ("#9b2a3c", 0.0, 0.6),
    "PS_Charcoal": ("#23242b", 0.0, 0.62),
    "PS_Denim": ("#4f6f94", 0.0, 0.82),
    "PS_LabWhite": ("#f7f9fc", 0.0, 0.62),
    "PS_Gray": ("#8a8f98", 0.0, 0.6),
    "PS_Afro": ("#2b1a12", 0.0, 0.96),
    "PS_Glow": ("#ffffff", 0.0, 0.3, "#ffffff", 2.0),
}


def skin_materials(mats):
    for name, spec in SKIN_MAT_SPEC.items():
        col, metal, rough = spec[:3]
        emit = spec[3] if len(spec) > 3 else None
        strength = spec[4] if len(spec) > 4 else 1.0
        alpha = spec[5] if len(spec) > 5 else None
        mats[name] = material(name, col, metal, rough, emit=emit, strength=strength, alpha=alpha)  # noqa: F821
    return mats


# ============================================================================ body looks
def _variant_px(back, belly, face=None, rim=None, w=512, h=256):
    """Lathe-UV body texture like body_color_map, with separate belly and face colours."""
    v, u = np.mgrid[0:h, 0:w]
    th = (u + 0.5) / w * math.tau
    z = PROFILE[0][0] + (v + 0.5) / h * (PROFILE[-1][0] - PROFILE[0][0])  # noqa: F821
    d = np.minimum(th, math.tau - th)
    m = belly_soft(z, d)  # noqa: F821
    lin = lambda c: np.array(hexcol(c)[:3])  # noqa: F821
    back_c, belly_c = lin(back), lin(belly)
    face_c = lin(face) if face else belly_c
    rim_c = lin(rim) if rim else back_c
    edge = np.clip(1.0 - np.abs(d - np.interp(z, BELLY_Z, BELLY_W)) / 0.35, 0, 1) ** 2  # noqa: F821
    back_px = back_c * (1 - edge[..., None]) + rim_c * edge[..., None]
    fz = np.clip((z - 0.47) / 0.06, 0, 1)[..., None]
    inner = np.clip((np.interp(z, BELLY_Z, BELLY_W) - d) / 0.25, 0, 1)  # noqa: F821
    belly_px = (belly_c * (1 - fz) + face_c * fz) * (0.78 + 0.22 * inner[..., None] ** 0.5)
    rgb = back_px * (1 - m[..., None]) + belly_px * m[..., None]
    return rgb, z, th, d, m


def _noise(u, v, seed, octaves=4):
    """Cheap tileable value-ish noise from sums of sines (u wraps at 2pi)."""
    rnd = random.Random(seed)
    out = np.zeros_like(u)
    amp = 1.0
    for o in range(octaves):
        k = 2 ** o
        for _ in range(3):
            a, b, ph = rnd.randint(1, 3) * k, rnd.uniform(4, 9) * k, rnd.uniform(0, 6.28)
            out += amp * np.sin(u * a + v * b + ph)
        amp *= 0.5
    return out / 3.0


def _voronoi_edges(th, z, n, seed, zscale=7.0):
    """Distance to the nearest cell border (F2 - F1), wrapping around the body."""
    rnd = random.Random(seed)
    pts = [(rnd.uniform(0, math.tau), rnd.uniform(0.0, 0.85) * zscale) for _ in range(n)]
    zz = z * zscale
    f1 = np.full(th.shape, 9.0)
    f2 = np.full(th.shape, 9.0)
    for px, pz in pts:
        for wrap in (-math.tau, 0.0, math.tau):
            d = np.sqrt((th - px - wrap) ** 2 + (zz - pz) ** 2)
            f2 = np.where(d < f1, f1, np.minimum(f2, d))
            f1 = np.minimum(f1, d)
    return f2 - f1


def _save_px(name, rgb, path):
    h, w = rgb.shape[:2]
    px = np.ones((h, w, 4))
    px[..., :3] = np.power(np.clip(rgb, 0, 1), 1 / 2.2)
    img = bpy.data.images.get(name)
    if img is not None:
        bpy.data.images.remove(img)
    img = bpy.data.images.new(name, w, h, alpha=False)
    img.pixels.foreach_set(px.astype("float32").ravel())
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    img.pack()
    return img


def _emissive(mat, img, color, strength):
    """Adds an emission texture (white where it glows) tinted by color."""
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.location = (-600, -600)
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = strength
    return mat


def body_looks(mats, tex_dir, feather):
    """Every alternate body material. Returns the list of PV_ names."""
    out = []

    def body(name, rgb, metal=0.0, rough=0.58, alpha=None, normal=True):
        img = _save_px(f"PV_{name}Tex", rgb, os.path.join(tex_dir, f"penguin_{name.lower()}_color.png"))
        mats[f"PV_{name}Body"] = material(f"PV_{name}Body", "#ffffff", metal, rough, base_img=img, alpha=alpha,  # noqa: F821
                                          normal_img=feather if normal else None, normal_scale=0.2, normal_repeat=(7, 5))
        out.append(f"PV_{name}Body")
        return mats[f"PV_{name}Body"]

    def plain(name, col, metal=0.0, rough=0.55, emit=None, strength=1.0, alpha=None):
        mats[name] = material(name, col, metal, rough, emit=emit, strength=strength, alpha=alpha)  # noqa: F821
        out.append(name)

    # superhero: blue suit, lighter blue chest
    rgb, z, th, d, m = _variant_px("#1d3fb8", "#4f7cf2", face="#f7f3e8", rim="#2c55dc")
    body("Hero", rgb)
    plain("PV_HeroDark", "#1d3fb8")
    plain("PV_HeroBelly", "#4f7cf2")
    plain("PV_HeroBoots", "#e0262f", rough=0.4)

    # ninja: charcoal everywhere except a band across the eyes
    rgb, z, th, d, m = _variant_px("#17181e", "#2a2c34", face="#2a2c34")
    band = ((z > 0.595) & (z < 0.70) & (d < 1.15)).astype(float)
    band = np.clip(band, 0, 1)[..., None]
    rgb = rgb * (1 - band) + np.array(hexcol("#f7f3e8")[:3]) * band  # noqa: F821
    body("Ninja", rgb)
    plain("PV_NinjaDark", "#17181e")
    plain("PV_NinjaBelly", "#2a2c34")

    # vampire: midnight feathers, pale front
    rgb, *_ = _variant_px("#1a1424", "#e4dfe9", face="#ece8f0", rim="#2a2040")
    body("Vamp", rgb)
    plain("PV_VampDark", "#1a1424")
    plain("PV_VampBelly", "#e4dfe9")

    # robot: brushed panels, rivets
    rgb, z, th, d, m = _variant_px("#7f8a99", "#c6cfda", face="#d5dde6", rim="#98a3b2")
    lines = (np.abs(((th / (math.tau / 12)) % 1) - 0.5) > 0.47) | (np.abs(((z / 0.09) % 1) - 0.5) > 0.46)
    rgb = np.where(lines[..., None], rgb * 0.45, rgb)
    ru = ((th / (math.tau / 12)) % 1)
    rz = ((z / 0.09) % 1)
    rivet = ((ru - 0.12) ** 2 * 900 + (rz - 0.2) ** 2 * 1400) < 1
    rgb = np.where(rivet[..., None], rgb * 1.25, rgb)
    rgb *= (0.92 + 0.08 * np.sin(th * 90))[..., None]  # brushed
    body("Robot", rgb, metal=0.9, rough=0.32, normal=False)
    plain("PV_RobotDark", "#6c7684", metal=1.0, rough=0.35)
    plain("PV_RobotBelly", "#c6cfda", metal=1.0, rough=0.3)
    plain("PV_RobotBeak", "#d47b2f", metal=1.0, rough=0.3)

    # mummy: wrapped linen
    rgb, z, th, d, m = _variant_px("#cdbf9f", "#e6dcc2", face="#e6dcc2", rim="#d6c9aa")
    wrap = np.abs((((z + 0.018 * np.sin(th * 2) + th * 0.012) / 0.045) % 1) - 0.5) > 0.42
    rgb = np.where(wrap[..., None], rgb * 0.72, rgb)
    rgb *= (0.9 + 0.1 * _noise(th, z * 6, 3))[..., None]
    body("Mummy", rgb, rough=0.9, normal=False)
    plain("PV_MummyDark", "#bfb091", rough=0.9)
    plain("PV_MummyBelly", "#e6dcc2", rough=0.9)

    # dragon: green scales, golden belly plates
    rgb, z, th, d, m = _variant_px("#2f8f3a", "#f0c95c", face="#f6dc8a", rim="#47aa45")
    su = th / (math.tau / 36)
    sz = z / 0.032
    row = np.floor(sz)
    fu = (su + 0.5 * (row % 2)) % 1 - 0.5
    fz = sz % 1
    scale_edge = np.clip((np.sqrt(fu ** 2 + (fz - 0.1) ** 2) - 0.42) * 8, 0, 1)
    plates = np.abs((z / 0.05) % 1 - 0.5) > 0.44
    shade = np.where(m[..., None] > 0.5, np.where(plates[..., None], 0.75, 1.0), 1.0 - 0.45 * scale_edge[..., None])
    rgb = rgb * shade
    body("Dragon", rgb)
    plain("PV_DragonDark", "#2f8f3a")
    plain("PV_DragonBelly", "#f0c95c")

    # zombie: sickly green, blotches and stitches
    rgb, z, th, d, m = _variant_px("#4a6640", "#a9c48f", face="#b7cf9b", rim="#5b7a4c")
    blot = _noise(th, z * 7, 11) > 0.45
    rgb = np.where(blot[..., None], rgb * np.array([0.82, 0.7, 0.9]), rgb)
    stitch = (np.abs(th - 2.2) < 0.012) & (z > 0.2) & (z < 0.45)
    cross = (np.abs(th - 2.2) < 0.05) & (np.abs(((z / 0.03) % 1) - 0.5) < 0.12) & (z > 0.2) & (z < 0.45)
    rgb = np.where((stitch | cross)[..., None], np.array([0.05, 0.04, 0.04]), rgb)
    body("Zombie", rgb)
    plain("PV_ZombieDark", "#4a6640")
    plain("PV_ZombieBelly", "#a9c48f")
    plain("PV_ZombieEye", "#eef3c0", rough=0.3)

    # bumblebee: yellow with black stripes
    rgb, z, th, d, m = _variant_px("#ffc81a", "#ffd84a", face="#fff1b8")
    stripe = (np.floor((z - 0.05) / 0.085) % 2 == 1) & (z < 0.53)
    rgb = np.where(stripe[..., None], np.array(hexcol("#18161a")[:3]), rgb)  # noqa: F821
    head = (z > 0.56) & (m < 0.5)
    rgb = np.where(head[..., None], np.array(hexcol("#18161a")[:3]), rgb)  # noqa: F821
    body("Bee", rgb)
    plain("PV_BeeDark", "#18161a")
    plain("PV_BeeBelly", "#ffd84a")

    # dinosaur suit
    rgb, *_ = _variant_px("#47a83c", "#c9ea8c", face="#f7f3e8", rim="#5bbd4a")
    body("Dino", rgb)
    plain("PV_DinoDark", "#47a83c")
    plain("PV_DinoBelly", "#c9ea8c")

    # alien
    rgb, *_ = _variant_px("#36b956", "#b9f2a2", face="#c8f7b0", rim="#4fd06a")
    body("Alien", rgb)
    plain("PV_AlienDark", "#2f9e4b")
    plain("PV_AlienBelly", "#b9f2a2")
    plain("PV_AlienEye", "#0b0d12", rough=0.06)

    # golden: polished gold all over
    rgb, *_ = _variant_px("#d9971f", "#ffd76a", face="#ffe08a", rim="#e8ac2a")
    body("Gold", rgb, metal=1.0, rough=0.2)
    plain("PV_GoldDark", "#c8891a", metal=1.0, rough=0.22)
    plain("PV_GoldBelly", "#ffd76a", metal=1.0, rough=0.2)
    plain("PV_GoldBright", "#ffcd45", metal=1.0, rough=0.16)

    # crystal: see-through glacier ice, glowing blue
    rgb, *_ = _variant_px("#6fc8f5", "#dff6ff", face="#eefbff", rim="#9fe0ff")
    mat = body("Crystal", rgb, rough=0.08, alpha=0.78, normal=False)
    _set(_bsdf(mat), ["Emission Color"], hexcol("#4fc8ff"))  # noqa: F821
    _set(_bsdf(mat), ["Emission Strength"], 0.6)  # noqa: F821
    plain("PV_CrystalDark", "#5ab8f0", rough=0.06, emit="#3fb0ff", strength=0.8, alpha=0.8)
    plain("PV_CrystalBelly", "#dff6ff", rough=0.06, emit="#8fdcff", strength=0.4, alpha=0.8)
    plain("PV_CrystalBright", "#bdeeff", rough=0.05, emit="#5fd0ff", strength=1.6, alpha=0.85)

    # shadow: dark feathers with a violet sheen
    rgb, *_ = _variant_px("#120c1d", "#2b1c41", face="#352452", rim="#2a1648")
    mat = body("Shadow", rgb, rough=0.45)
    _set(_bsdf(mat), ["Emission Color"], hexcol("#3a1466"))  # noqa: F821
    _set(_bsdf(mat), ["Emission Strength"], 0.35)  # noqa: F821
    plain("PV_ShadowDark", "#0f0a18", rough=0.45, emit="#2a0e4a", strength=0.4)
    plain("PV_ShadowBelly", "#2b1c41", rough=0.45)

    # lava: volcanic rock split by glowing cracks
    rgb, z, th, d, m = _variant_px("#2b2422", "#3a302b", face="#41352f", rim="#332a26")
    rgb *= (0.75 + 0.25 * _noise(th, z * 8, 21))[..., None]
    edges = _voronoi_edges(th, z, 34, 5)
    crack = np.clip(1 - edges / 0.06, 0, 1) ** 1.5
    glow = np.clip(1 - edges / 0.16, 0, 1) ** 3 * 0.35 + crack
    rgb = rgb * (1 - crack[..., None]) + np.array([1.0, 0.32, 0.03]) * crack[..., None]
    mat = body("Lava", rgb, rough=0.85, normal=False)
    em = np.zeros(rgb.shape)
    em[..., 0], em[..., 1], em[..., 2] = glow, glow * 0.38, glow * 0.05
    emi = _save_px("PV_LavaGlow", em, os.path.join(tex_dir, "penguin_lava_glow.png"))
    _emissive(mat, emi, None, 4.0)
    plain("PV_LavaDark", "#241e1c", rough=0.85, emit="#ff4a0a", strength=0.25)
    plain("PV_LavaBelly", "#3a302b", rough=0.85)
    plain("PV_LavaBeak", "#ff8a1a", rough=0.4, emit="#ff5a00", strength=1.6)

    # glowing eyes (mummy, robot, shadow, lava) and dark sclera behind them
    plain("PV_EyeDark", "#1b1820", rough=0.25)
    plain("PV_GlowYellow", "#fff28a", rough=0.3, emit="#ffe94a", strength=4.0)
    plain("PV_GlowCyanEye", "#8ff7ff", rough=0.2, emit="#3ff0ff", strength=4.0)
    plain("PV_GlowPurpleEye", "#e3b0ff", rough=0.3, emit="#c25bff", strength=4.0)
    plain("PV_GlowOrangeEye", "#ffd08a", rough=0.3, emit="#ff8a1a", strength=4.0)
    if "more_looks" in globals():  # the second set, from build_skins_more.py
        more_looks(body, plain, tex_dir)  # noqa: F821
    return out


def material_library(col, arm, names, mats):
    """A hidden mesh holding one tiny triangle per body-look material, so they export."""
    bm = new_bm()  # noqa: F821
    for i, n in enumerate(names):
        a = bm.verts.new((0, 0.05, 0.3 + i * 1e-4))
        b = bm.verts.new((0.001, 0.05, 0.3 + i * 1e-4))
        c = bm.verts.new((0, 0.05, 0.301 + i * 1e-4))
        f = bm.faces.new((a, b, c))
        f.material_index = i
    ob = bm_to_object(bm, "PG_MatLib", col, [mats[n] for n in names], smooth=False)  # noqa: F821
    vg = ob.vertex_groups.new(name="root")
    vg.add(list(range(len(ob.data.vertices))), 1.0, "REPLACE")
    mod = ob.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    ob.parent = arm
    return ob


# ============================================================================ building blocks
class Acc:
    """One accessory being built: a bmesh, its materials and per-vertex bones."""

    def __init__(self, mats):
        self.bm = new_bm()  # noqa: F821
        self.dl = self.bm.verts.layers.deform.verify()
        self.flag = self.bm.verts.layers.int.new("bound")
        self.mats = mats
        self.used = []

    def m(self, name):
        if name not in self.mats:
            raise KeyError(f"no material {name}")
        if name not in self.used:
            self.used.append(name)
        return self.used.index(name)

    def bind(self, verts, bone):
        gi = BONE_GI[bone]
        for v in verts:
            v[self.dl].clear()
            v[self.dl][gi] = 1.0
            v[self.flag] = 1

    def new_verts(self, before):
        return [v for v in self.bm.verts if v.index >= before or v.index < 0]

    def mark(self):
        self.bm.verts.index_update()
        return len(self.bm.verts)

    def since(self, mark):
        """Verts created after mark (call mark() first)."""
        self.bm.verts.index_update()
        return [v for v in self.bm.verts if v.index >= mark]


BONE_GI = {}


def _smooth_weights(dl, v):
    def ss(a, b, x):
        t = min(1.0, max(0.0, (x - a) / (b - a)))
        return t * t * (3 - 2 * t)
    z = v.co.z
    wh = ss(0.49, 0.60, z)
    wc = ss(0.22, 0.38, z) - wh
    wp = 1.0 - wh - wc
    v[dl].clear()
    for g, w in (("hips", wp), ("chest", wc), ("head", wh)):
        if w > 0.001:
            v[dl][BONE_GI[g]] = w


def make_acc(col, arm, mats, out, name, bone, builder, smooth=True):
    """bone: a bone name for the whole piece, or "body" for the body's smooth weights."""
    A = Acc(mats)
    builder(A)
    bm = A.bm
    for v in bm.verts:
        if v[A.flag]:
            continue
        if bone == "body":
            _smooth_weights(A.dl, v)
        else:
            v[A.dl].clear()
            v[A.dl][BONE_GI[bone]] = 1.0
    bm.verts.layers.int.remove(A.flag)
    ob = bm_to_object(bm, name, col, [mats[n] for n in A.used], smooth=smooth)  # noqa: F821
    for n in BONE_ORDER:
        ob.vertex_groups.new(name=n)
    mod = ob.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    ob.parent = arm
    out.append(ob)
    return ob


def tube(A, pts, radius, mi, segs=10, flat=1.0, caps=True, twist_up=None):
    """A smooth tube through pts; radius may be a function of t (0..1)."""
    bm = A.bm
    rings = []
    n = len(pts)
    for i, p in enumerate(pts):
        p = Vector(p)
        t = i / max(1, n - 1)
        fwd = (Vector(pts[min(n - 1, i + 1)]) - Vector(pts[max(0, i - 1)])).normalized()
        up = Vector(twist_up) if twist_up else (Vector((0, 0, 1)) if abs(fwd.z) < 0.9 else Vector((1, 0, 0)))
        sx = fwd.cross(up).normalized()
        sy = sx.cross(fwd).normalized()
        r = radius(t) if callable(radius) else radius
        rings.append([bm.verts.new(p + (sx * math.cos(a) * flat + sy * math.sin(a)) * r)
                      for a in (math.tau * k / segs for k in range(segs))])
    for j in range(n - 1):
        for k in range(segs):
            f = bm.faces.new((rings[j][k], rings[j][(k + 1) % segs], rings[j + 1][(k + 1) % segs], rings[j + 1][k]))
            f.material_index = mi
    if caps:
        for ring, rev in ((rings[0], True), (rings[-1], False)):
            f = bm.faces.new(list(reversed(ring)) if rev else ring)
            f.material_index = mi
    return [v for r in rings for v in r]


def shell(A, z0, z1, push, mi, rows=10, segs=40, keep=None, thick=0.01, flare=0.0, hem=None, top_hem=None,
          th0=0.0, th1=math.tau, closed=True):
    """A garment hugging the body between heights z0 and z1.
    keep(z, th) -> False leaves a gap; flare pushes the hem out; hem(th) drops the bottom
    edge (ragged or curved hems); th0..th1 limits it to part of the way round."""
    bm = A.bm
    cols = segs if closed else segs + 1
    grid = []
    for j in range(rows + 1):
        t = j / rows
        row = []
        for i in range(cols):
            th = th0 + (th1 - th0) * i / segs
            lo = z0 - (hem(th) if hem else 0.0)
            hi = z1 + (top_hem(th) if top_hem else 0.0)
            z = lo + (hi - lo) * t
            zz = max(0.035, min(0.828, z))
            p, n = surface(zz, th % math.tau, push + flare * (1 - t) ** 2)  # noqa: F821
            p.z = z
            row.append(bm.verts.new(p))
        grid.append(row)
    faces = []
    for j in range(rows):
        for i in range(segs):
            i2 = (i + 1) % cols if closed else i + 1
            th = (th0 + (th1 - th0) * (i + 0.5) / segs) % math.tau
            zc = (grid[j][i].co.z + grid[j + 1][i].co.z) / 2
            if keep and not keep(zc, th):
                continue
            f = bm.faces.new((grid[j][i], grid[j][i2], grid[j + 1][i2], grid[j + 1][i]))
            f.material_index = mi
            faces.append(f)
    loose = [v for row in grid for v in row if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context="VERTS")
    verts = {v for f in faces for v in f.verts}
    if thick and faces:
        res = bmesh.ops.solidify(bm, geom=faces, thickness=thick)
        verts |= {g for g in res["geom"] if isinstance(g, bmesh.types.BMVert)}
    return faces, list(verts)


def head_point(z, th, push=0.0):
    p, n = surface(z, th % math.tau, push)  # noqa: F821
    return p, n


def on_surface(z, th, push=0.0):
    """Matrix that puts a flat decoration (built facing -Y) onto the body surface."""
    p, n = surface(z, th % math.tau, push)  # noqa: F821
    q = Vector((0, -1, 0)).rotation_difference(n).to_matrix().to_4x4()
    return Matrix.Translation(p) @ q


def flat_shape(A, pts2d, depth, mi, matrix):
    """An extruded flat polygon (points in XZ, facing -Y) placed by matrix."""
    bm = A.bm
    front = [bm.verts.new(matrix @ Vector((x, -depth / 2, z))) for x, z in pts2d]
    back = [bm.verts.new(matrix @ Vector((x, depth / 2, z))) for x, z in pts2d]
    n = len(pts2d)
    faces = [bm.faces.new(front), bm.faces.new(list(reversed(back)))]
    for i in range(n):
        j = (i + 1) % n
        faces.append(bm.faces.new((front[j], front[i], back[i], back[j])))
    for f in faces:
        f.material_index = mi
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    return front + back


def star_pts(n, r_out, r_in, rot=0.0):
    return [((r_out if k % 2 == 0 else r_in) * math.sin(rot + math.pi * k / n),
             (r_out if k % 2 == 0 else r_in) * math.cos(rot + math.pi * k / n)) for k in range(2 * n)]


def cone(A, base, tip, r, mi, segs=8):
    bm = A.bm
    base, tip = Vector(base), Vector(tip)
    ax = (tip - base).normalized()
    up = Vector((0, 0, 1)) if abs(ax.z) < 0.9 else Vector((1, 0, 0))
    sx = ax.cross(up).normalized()
    sy = sx.cross(ax).normalized()
    ring = [bm.verts.new(base + (sx * math.cos(a) + sy * math.sin(a)) * r) for a in (math.tau * k / segs for k in range(segs))]
    t = bm.verts.new(tip)
    for k in range(segs):
        f = bm.faces.new((ring[k], ring[(k + 1) % segs], t))
        f.material_index = mi
    f = bm.faces.new(list(reversed(ring)))
    f.material_index = mi
    return ring + [t]


def place(A, mark, matrix):
    """Transforms everything built since mark."""
    vs = A.since(mark)
    bmesh.ops.transform(A.bm, matrix=matrix, verts=vs)
    return vs


def about(pivot, m):
    pivot = Vector(pivot)
    return Matrix.Translation(pivot) @ m @ Matrix.Translation(-pivot)


# ---- flippers and feet
WING_PROF = [(0.0, 0.01), (0.02, 0.045), (0.06, 0.062), (0.12, 0.066), (0.18, 0.058), (0.23, 0.042),
             (0.27, 0.024), (0.295, 0.008), (0.30, 0.0)]


def wing_matrix(side):
    return Matrix.Translation((0.262 * side, 0.012, 0.485)) @ rot(-6, -27 * side, 0)  # noqa: F821


def wing_r(d):
    return float(np.interp(d, [p[0] for p in WING_PROF], [p[1] for p in WING_PROF]))


def wing_point(side, d, lx=0.0, ly=0.0):
    return wing_matrix(side) @ Vector((lx, ly + 0.25 * d * d, -d))


def sleeve(A, side, d0, d1, mi, pad=0.014, segs=14, rings=5, flare=0.0, thick=0.0):
    bm = A.bm
    m = wing_matrix(side)
    rv = []
    for k in range(rings):
        t = k / (rings - 1)
        d = d0 + (d1 - d0) * t
        r = wing_r(d)
        rx, ry = r * 0.42 + pad + flare * t, r + pad + flare * t
        rv.append([bm.verts.new(m @ Vector((math.cos(a) * rx, math.sin(a) * ry + 0.25 * d * d, -d)))
                   for a in (math.tau * i / segs for i in range(segs))])
    faces = []
    for k in range(rings - 1):
        for i in range(segs):
            f = bm.faces.new((rv[k][i], rv[k + 1][i], rv[k + 1][(i + 1) % segs], rv[k][(i + 1) % segs]))
            f.material_index = mi
            faces.append(f)
    verts = {v for r in rv for v in r}
    if thick:
        res = bmesh.ops.solidify(bm, geom=faces, thickness=thick)
        verts |= {g for g in res["geom"] if isinstance(g, bmesh.types.BMVert)}
    A.bind(verts, f"wing.{'L' if side > 0 else 'R'}")
    return list(verts)


def foot_pos(side):
    return Vector((0.105 * side, -0.10, 0.022))


def shoe(A, side, mi, sole_mi=None, h=0.05, lift=0.0, toe=0.0):
    """A shoe over Pebble's foot. lift adds a platform underneath."""
    mk = A.mark()
    c = foot_pos(side)
    vs, _ = ellipsoid(A.bm, (c.x, -0.135 - toe * 0.5, 0.032 + lift), (0.088, 0.125 + toe, h), segs=16, rings=10, mat_index=mi)  # noqa: F821
    for v in vs:
        v.co.z = max(v.co.z, 0.004 + lift)
    if sole_mi is not None:
        box(A.bm, (c.x, -0.135 - toe * 0.5, 0.006 + lift * 0.5), (0.16, 0.24 + toe * 2, 0.012 + lift), mat_index=sole_mi)  # noqa: F821
    A.bind(A.since(mk), f"foot.{'L' if side > 0 else 'R'}")


def eye_hole(z, th, eyes_r=0.30, zr=0.085):
    """True when (z, th) is over one of the eyes."""
    for et in (EYE_TH, math.tau - EYE_TH):  # noqa: F821
        dt = math.atan2(math.sin(th - et), math.cos(th - et))
        if (dt / eyes_r) ** 2 + ((z - EYE_Z) / zr) ** 2 < 1:  # noqa: F821
            return True
    return False


def hat_tilt(A, mark, x=-6, y=0, z=0):
    place(A, mark, about((0, 0, TOP), rot(x, y, z)))  # noqa: F821


# ============================================================================ the outfits
def build_skin_accessories(col, arm, mats):
    global BONE_ORDER, BONE_GI
    BONE_ORDER = [b[0] for b in BONES] + [b[0] for b in face_bones()]  # noqa: F821
    BONE_GI = {n: i for i, n in enumerate(BONE_ORDER)}
    out = []

    def acc(name, bone, smooth=True):
        def deco(fn):
            make_acc(col, arm, mats, out, name, bone, fn, smooth=smooth)
            return fn
        return deco

    # ------------------------------------------------------------------ 1 superhero
    @acc("ACC_HeroCape", "chest")
    def _(A):
        red = A.m("PS_HeroRed")
        bm = A.bm
        rows, segs = 10, 16
        grid = []
        for j in range(rows + 1):
            t = j / rows
            z = 0.53 - 0.47 * t
            span = math.radians(70 + 45 * t)
            row = []
            for i in range(segs + 1):
                th = math.pi - span + 2 * span * i / segs
                p, n = surface(max(0.05, z), th % math.tau, 0.03 + 0.11 * t * t)  # noqa: F821
                p.z = z
                p.y += 0.05 * t + 0.02 * math.sin(i / segs * math.pi * 3) * t
                row.append(bm.verts.new(p))
            grid.append(row)
        faces = []
        for j in range(rows):
            for i in range(segs):
                f = bm.faces.new((grid[j][i], grid[j + 1][i], grid[j + 1][i + 1], grid[j][i + 1]))
                f.material_index = red
                faces.append(f)
        bmesh.ops.solidify(bm, geom=faces, thickness=0.01)
        # gold clasps at the shoulders
        for s in (-1, 1):
            p, n = surface(0.52, (math.pi - math.radians(74) * s) % math.tau, 0.03)  # noqa: F821
            ellipsoid(bm, p, (0.026, 0.012, 0.026), segs=10, rings=6, mat_index=A.m("PS_Gold"))  # noqa: F821

    @acc("ACC_HeroMask", "head")
    def _(A):
        def keep(z, th):
            d = min(th, math.tau - th)
            if eye_hole(z, th, 0.24, 0.07):
                return False
            tip = 0.02 * max(0.0, d - 0.9) * 10
            return d < 1.18 and abs(z - EYE_Z - tip * 0.3) < 0.055 - max(0.0, d - 0.95) * 0.18  # noqa: F821
        shell(A, EYE_Z - 0.075, EYE_Z + 0.075, 0.016, A.m("PS_Black"), rows=8, segs=64, keep=keep, thick=0.006)  # noqa: F821

    @acc("ACC_HeroEmblem", "chest")
    def _(A):
        m = on_surface(0.33, 0.0, 0.016)
        flat_shape(A, [(0, 0.075), (0.075, 0.0), (0, -0.075), (-0.075, 0.0)], 0.012, A.m("PS_Yellow"), m)
        bolt = [(-0.012, 0.055), (0.03, 0.055), (0.004, 0.012), (0.028, 0.012), (-0.022, -0.06), (-0.002, -0.006), (-0.026, -0.006)]
        flat_shape(A, bolt, 0.02, A.m("PS_HeroRed"), m @ Matrix.Translation((0, -0.006, 0)))

    @acc("ACC_HeroBelt", "body")
    def _(A):
        shell(A, 0.155, 0.19, 0.022, A.m("PS_Yellow"), rows=2, segs=40, thick=0.008)
        flat_shape(A, [(-0.035, 0.025), (0.035, 0.025), (0.035, -0.025), (-0.035, -0.025)], 0.016, A.m("PS_Gold"),
                   on_surface(0.172, 0.0, 0.03))

    # ------------------------------------------------------------------ 2 ninja
    @acc("ACC_NinjaHeadband", "head")
    def _(A):
        red = A.m("PS_HeroRed")
        shell(A, 0.705, 0.745, 0.014, red, rows=2, segs=40, thick=0.008)
        # the knot and two tails streaming out behind
        p, n = surface(0.725, math.pi, 0.03)  # noqa: F821
        ellipsoid(A.bm, p, (0.03, 0.02, 0.026), segs=10, rings=6, mat_index=red)  # noqa: F821
        for s in (-1, 1):
            pts = [p + Vector((s * (0.02 + 0.05 * t), 0.02 + 0.16 * t, -0.03 * t - 0.09 * t * t)) for t in (k / 6 for k in range(7))]
            tube(A, pts, lambda t: 0.012, red, segs=6, flat=2.4, twist_up=(0, 0, 1))

    @acc("ACC_NinjaSword", "chest", smooth=False)
    def _(A):
        mk = A.mark()
        cylinder(A.bm, (0, 0, 0.0), 0.024, 0.024, 0.36, segs=10, mat_index=A.m("PS_Black"))  # noqa: F821 scabbard
        cylinder(A.bm, (0, 0, 0.215), 0.03, 0.03, 0.012, segs=12, mat_index=A.m("PS_Gold"))  # noqa: F821 guard
        cylinder(A.bm, (0, 0, 0.285), 0.016, 0.016, 0.13, segs=8, mat_index=A.m("PS_HeroRed"))  # noqa: F821 grip
        for k in range(5):
            ellipsoid(A.bm, (0, 0, 0.235 + k * 0.024), (0.019, 0.019, 0.006), segs=8, rings=4, mat_index=A.m("PS_Black"))  # noqa: F821
        ellipsoid(A.bm, (0, 0, 0.355), (0.02, 0.02, 0.012), segs=8, rings=5, mat_index=A.m("PS_Gold"))  # noqa: F821
        place(A, mk, Matrix.Translation((0.0, 0.31, 0.40)) @ rot(10, -38, 0))

    @acc("ACC_NinjaSash", "body")
    def _(A):
        red = A.m("PS_HeroRed")
        shell(A, 0.16, 0.205, 0.02, red, rows=2, segs=40, thick=0.008)
        p, n = surface(0.18, 0.55, 0.035)  # noqa: F821
        ellipsoid(A.bm, p, (0.025, 0.018, 0.022), segs=8, rings=5, mat_index=red)  # noqa: F821
        tube(A, [p, p + Vector((0.02, -0.01, -0.06)), p + Vector((0.03, -0.012, -0.11))], 0.011, red, segs=6, flat=2.2)

    # ------------------------------------------------------------------ 3 firefighter
    @acc("ACC_FireHelmet", "head")
    def _(A):
        red = A.m("PS_HeroRed")
        mk = A.mark()
        prof = [(TOP - 0.10, 0.222), (TOP - 0.05, 0.218), (TOP, 0.2), (TOP + 0.05, 0.16), (TOP + 0.09, 0.1), (TOP + 0.108, 0.0)]
        lathe(A.bm, prof, segs=28, sy=SY, mat_fn=lambda z, th, n: red)  # noqa: F821
        # the long back brim and short front brim
        bm = A.bm
        segs = 32
        inner, outer = [], []
        for i in range(segs):
            th = math.tau * i / segs
            back = 0.5 - 0.5 * math.cos(th)  # 0 front, 1 back
            r_out = 0.25 + 0.1 * back
            inner.append(bm.verts.new((math.sin(th) * 0.2, -math.cos(th) * 0.2 * SY, TOP - 0.095)))  # noqa: F821
            outer.append(bm.verts.new((math.sin(th) * r_out, -math.cos(th) * r_out * SY, TOP - 0.10 - 0.06 * back)))  # noqa: F821
        faces = []
        for i in range(segs):
            f = bm.faces.new((inner[i], outer[i], outer[(i + 1) % segs], inner[(i + 1) % segs]))
            f.material_index = red
            faces.append(f)
        bmesh.ops.solidify(bm, geom=faces, thickness=0.012)
        # crest and front badge
        box(bm, (0, 0.0, TOP + 0.09), (0.03, 0.3, 0.03), mat_index=red)  # noqa: F821
        flat_shape(A, [(0, 0.06), (0.05, 0.02), (0.04, -0.045), (-0.04, -0.045), (-0.05, 0.02)], 0.012, A.m("PS_Gold"),
                   Matrix.Translation((0, -0.2, TOP - 0.01)) @ rot(-18, 0, 0))  # noqa: F821
        flat_shape(A, star_pts(5, 0.022, 0.01), 0.018, A.m("PS_White"), Matrix.Translation((0, -0.206, TOP - 0.008)) @ rot(-18, 0, 0))  # noqa: F821
        hat_tilt(A, mk, -8, 0, 0)

    @acc("ACC_FireJacket", "body")
    def _(A):
        coat = A.m("PS_Tan")
        def keep(z, th):
            return min(th, math.tau - th) > 0.07  # zipped front: a thin seam
        shell(A, 0.07, 0.5, 0.022, coat, rows=12, segs=44, keep=keep, flare=0.035)
        for z in (0.17, 0.33):
            shell(A, z, z + 0.035, 0.031, A.m("PS_HiVis"), rows=1, segs=44, thick=0.004, keep=keep)
            shell(A, z + 0.035, z + 0.045, 0.031, A.m("PS_Reflect"), rows=1, segs=44, thick=0.004, keep=keep)
        # collar
        shell(A, 0.49, 0.53, 0.03, coat, rows=2, segs=40, keep=lambda z, th: min(th, math.tau - th) > 0.55, flare=-0.01)
        for s in (-1, 1):
            sleeve(A, s, 0.0, 0.17, coat, pad=0.016)
            sleeve(A, s, 0.13, 0.155, A.m("PS_HiVis"), pad=0.02, rings=2)

    @acc("ACC_OxygenTank", "chest")
    def _(A):
        for s in (-1, 1):
            cylinder(A.bm, (s * 0.065, 0.33, 0.33), 0.06, 0.06, 0.28, segs=16, mat_index=A.m("PS_Yellow"))  # noqa: F821
            ellipsoid(A.bm, (s * 0.065, 0.33, 0.47), (0.06, 0.06, 0.035), segs=16, rings=6, mat_index=A.m("PS_Yellow"))  # noqa: F821
            cylinder(A.bm, (s * 0.065, 0.33, 0.51), 0.018, 0.018, 0.04, segs=8, mat_index=A.m("PS_Steel"))  # noqa: F821
        box(A.bm, (0, 0.30, 0.33), (0.2, 0.03, 0.06), mat_index=A.m("PS_Black"))  # noqa: F821
        # hose over the shoulder
        pts = [(0.065, 0.33, 0.53), (0.12, 0.25, 0.58), (0.2, 0.05, 0.54), (0.19, -0.14, 0.44), (0.12, -0.22, 0.36)]
        tube(A, pts, 0.014, A.m("PS_Black"), segs=8)
        for s in (-1, 1):  # straps from the tanks over each shoulder
            pts = [surface(z, (th * s) % math.tau, 0.03)[0] for z, th in ((0.3, 0.75), (0.45, 0.95), (0.535, 1.5), (0.52, 2.4))]  # noqa: F821
            tube(A, pts, 0.012, A.m("PS_Black"), segs=6, flat=2.2)

    # ------------------------------------------------------------------ 4 construction
    @acc("ACC_HardHat", "head")
    def _(A):
        y = A.m("PS_Yellow")
        mk = A.mark()
        prof = [(TOP - 0.07, 0.215), (TOP - 0.03, 0.21), (TOP + 0.02, 0.19), (TOP + 0.07, 0.14), (TOP + 0.1, 0.07), (TOP + 0.11, 0.0)]
        lathe(A.bm, prof, segs=28, sy=SY, mat_fn=lambda z, th, n: y)  # noqa: F821
        bm = A.bm
        segs = 28
        inner, outer = [], []
        for i in range(segs):
            th = math.tau * i / segs
            front = max(0.0, math.cos(th)) ** 2
            r_out = 0.235 + 0.09 * front
            inner.append(bm.verts.new((math.sin(th) * 0.212, -math.cos(th) * 0.212 * SY, TOP - 0.07)))  # noqa: F821
            outer.append(bm.verts.new((math.sin(th) * r_out, -math.cos(th) * r_out * SY, TOP - 0.075 + 0.01 * front)))  # noqa: F821
        faces = []
        for i in range(segs):
            f = bm.faces.new((inner[i], outer[i], outer[(i + 1) % segs], inner[(i + 1) % segs]))
            f.material_index = y
            faces.append(f)
        bmesh.ops.solidify(bm, geom=faces, thickness=0.012)
        for x in (-0.05, 0.0, 0.05):
            box(bm, (x, 0.0, TOP + 0.085 - abs(x) * 0.3), (0.016, 0.34, 0.03), mat_index=y)  # noqa: F821
        hat_tilt(A, mk, -6, 5, 0)

    @acc("ACC_SafetyVest", "body")
    def _(A):
        vest = A.m("PS_Vest")
        def keep(z, th):
            d = min(th, math.tau - th)
            arm = abs(abs(math.atan2(math.sin(th), math.cos(th))) - math.pi / 2) < 0.35 and z > 0.4
            return d > 0.22 and not arm
        shell(A, 0.17, 0.52, 0.024, vest, rows=10, segs=44, keep=keep)
        for z in (0.25, 0.37):
            shell(A, z, z + 0.035, 0.032, A.m("PS_HiVis"), rows=1, segs=44, keep=keep, thick=0.004)

    @acc("ACC_ToolBelt", "body")
    def _(A):
        brown = A.m("PS_Brown")
        shell(A, 0.13, 0.17, 0.028, brown, rows=2, segs=40, thick=0.01)
        for th, w in ((0.9, 0.07), (-0.9, 0.06), (2.4, 0.07)):
            m = on_surface(0.11, th, 0.045)
            box(A.bm, m @ Vector((0, 0, 0)), (0.07, 0.04, 0.08), mat_index=brown, matrix=m.to_3x3().to_4x4())  # noqa: F821
        # a hammer and a wrench tucked in
        p, n = surface(0.12, 0.9, 0.07)  # noqa: F821
        cylinder(A.bm, p + Vector((0, 0, 0.06)), 0.009, 0.009, 0.14, segs=8, mat_index=A.m("PS_Wood"))  # noqa: F821
        box(A.bm, p + Vector((0, 0, 0.13)), (0.07, 0.025, 0.03), mat_index=A.m("PS_DarkSteel"))  # noqa: F821
        p, n = surface(0.12, -0.9, 0.07)  # noqa: F821
        box(A.bm, p + Vector((0, 0, 0.05)), (0.016, 0.01, 0.13), mat_index=A.m("PS_Steel"))  # noqa: F821
        cylinder(A.bm, p + Vector((0, 0, 0.12)), 0.024, 0.024, 0.012, segs=10, mat_index=A.m("PS_Steel"),  # noqa: F821
                 matrix=rot(90, 0, 0))  # noqa: F821
        box(A.bm, surface(0.15, 0.0, 0.04)[0], (0.05, 0.015, 0.04), mat_index=A.m("PS_Steel"))  # noqa: F821

    # ------------------------------------------------------------------ 5 chef
    @acc("ACC_ChefHat", "head")
    def _(A):
        w = A.m("PS_LabWhite")
        mk = A.mark()
        cylinder(A.bm, (0, 0, TOP - 0.02), 0.19, 0.2, 0.1, segs=28, mat_index=w)  # noqa: F821
        rnd = random.Random(4)
        for k in range(9):
            a = math.tau * k / 9
            ellipsoid(A.bm, (math.sin(a) * 0.12, -math.cos(a) * 0.12, TOP + 0.13 + rnd.uniform(-0.01, 0.02)),  # noqa: F821
                      (0.1, 0.1, 0.1), segs=12, rings=8, mat_index=w)
        ellipsoid(A.bm, (0, 0, TOP + 0.16), (0.14, 0.14, 0.11), segs=16, rings=10, mat_index=w)  # noqa: F821
        hat_tilt(A, mk, -4, 8, 0)

    @acc("ACC_Apron", "body")
    def _(A):
        w = A.m("PS_LabWhite")
        shell(A, 0.07, 0.5, 0.026, w, rows=12, segs=60, keep=lambda z, th: min(th, math.tau - th) < 0.95 - max(0, z - 0.3) * 1.2)
        shell(A, 0.2, 0.225, 0.03, w, rows=1, segs=40, thick=0.006)  # waist tie
        m = on_surface(0.15, 0.0, 0.04)
        flat_shape(A, [(-0.06, 0.03), (0.06, 0.03), (0.06, -0.035), (-0.06, -0.035)], 0.008, w, m)  # pocket
        # red neckerchief
        red = A.m("PS_HeroRed")
        shell(A, 0.5, 0.53, 0.02, red, rows=1, segs=36, thick=0.008)
        flat_shape(A, [(-0.05, 0.0), (0.05, 0.0), (0.0, -0.07)], 0.014, red, on_surface(0.505, 0.0, 0.03))

    @acc("ACC_Spoon", "wing.R")
    def _(A):
        tip = wing_point(-1, 0.27, 0, -0.02)
        mk = A.mark()
        cylinder(A.bm, (0, 0, 0.0), 0.011, 0.009, 0.26, segs=8, mat_index=A.m("PS_Wood"))  # noqa: F821
        ellipsoid(A.bm, (0, 0, 0.16), (0.04, 0.016, 0.055), segs=12, rings=8, mat_index=A.m("PS_Wood"))  # noqa: F821
        place(A, mk, Matrix.Translation(tip) @ rot(0, -20, 0))

    # ------------------------------------------------------------------ 6 detective
    @acc("ACC_DetectiveHat", "head")
    def _(A):
        tw = A.m("PS_Tweed")
        mk = A.mark()
        prof = [(TOP - 0.08, 0.212), (TOP - 0.03, 0.205), (TOP + 0.03, 0.17), (TOP + 0.07, 0.11), (TOP + 0.09, 0.0)]
        lathe(A.bm, prof, segs=28, sy=SY, mat_fn=lambda z, th, n: tw)  # noqa: F821
        for s in (-1, 1):  # front and back bills
            ellipsoid(A.bm, (0, s * 0.2, TOP - 0.07), (0.13, 0.11, 0.014), segs=16, rings=6, mat_index=tw)  # noqa: F821
        for s in (-1, 1):  # ear flaps tied up
            ellipsoid(A.bm, (s * 0.2, 0, TOP - 0.02), (0.02, 0.07, 0.06), segs=10, rings=6, mat_index=tw,  # noqa: F821
                      matrix=rot(0, -30 * s, 0))  # noqa: F821
        ellipsoid(A.bm, (0, 0, TOP + 0.09), (0.02, 0.02, 0.015), segs=8, rings=5, mat_index=A.m("PS_Brown"))  # noqa: F821
        hat_tilt(A, mk, -5, -6, 0)

    @acc("ACC_TrenchCoat", "body")
    def _(A):
        coat = A.m("PS_Tan")
        def keep(z, th):
            d = min(th, math.tau - th)
            return d > 0.16 + max(0.0, z - 0.32) * 1.5  # open front with a V neck
        shell(A, 0.05, 0.53, 0.024, coat, rows=12, segs=48, keep=keep, flare=0.05)
        shell(A, 0.26, 0.295, 0.034, coat, rows=1, segs=44, thick=0.008)  # belt
        box(A.bm, surface(0.278, 0.0, 0.05)[0], (0.05, 0.012, 0.04), mat_index=A.m("PS_Gold"))  # noqa: F821
        for s in (-1, 1):  # lapels
            for z in (0.36, 0.42, 0.48):
                th = (0.3 + (z - 0.32) * 1.5) * s
                ellipsoid(A.bm, surface(z, th % math.tau, 0.036)[0], (0.012, 0.008, 0.012), segs=8, rings=5,  # noqa: F821
                          mat_index=A.m("PS_Brown"))
            sleeve(A, s, 0.0, 0.2, coat, pad=0.016, flare=0.01)
        shell(A, 0.5, 0.55, 0.035, coat, rows=2, segs=40, keep=lambda z, th: min(th, math.tau - th) > 0.75, flare=-0.02)

    @acc("ACC_MagnifyingGlass", "wing.L")
    def _(A):
        tip = wing_point(1, 0.27, 0, -0.02)
        mk = A.mark()
        cylinder(A.bm, (0, 0, 0.0), 0.012, 0.012, 0.13, segs=8, mat_index=A.m("PS_Wood"))  # noqa: F821
        ring = []
        for k in range(25):
            a = math.tau * k / 24
            ring.append((math.cos(a) * 0.065, 0.0, 0.13 + math.sin(a) * 0.065))
        tube(A, ring, 0.011, A.m("PS_Gold"), segs=8, caps=False)
        cylinder(A.bm, (0, 0, 0.13), 0.062, 0.062, 0.006, segs=20, mat_index=A.m("PS_Glass"), matrix=rot(90, 0, 0))  # noqa: F821
        place(A, mk, Matrix.Translation(tip) @ rot(-10, 25, 0))

    # ------------------------------------------------------------------ 7 vampire
    @acc("ACC_VampCape", "chest")
    def _(A):
        bm = A.bm
        for push, mat, flip in ((0.04, A.m("PS_Black"), False), (0.032, A.m("PS_HeroRed"), True)):
            rows, segs = 10, 18
            grid = []
            for j in range(rows + 1):
                t = j / rows
                z = 0.53 - 0.48 * t
                span = math.radians(80 + 40 * t)
                grid.append([])
                for i in range(segs + 1):
                    th = math.pi - span + 2 * span * i / segs
                    p, n = surface(max(0.05, z), th % math.tau, push + 0.1 * t * t)  # noqa: F821
                    p.z = z
                    p.y += 0.04 * t
                    grid[-1].append(bm.verts.new(p))
            for j in range(rows):
                for i in range(segs):
                    q = (grid[j][i], grid[j + 1][i], grid[j + 1][i + 1], grid[j][i + 1])
                    f = bm.faces.new(tuple(reversed(q)) if flip else q)
                    f.material_index = mat
        # the tall pointed collar
        for push, mat in ((0.05, A.m("PS_Black")), (0.044, A.m("PS_HeroRed"))):
            grid = []
            rows, segs = 4, 18
            for j in range(rows + 1):
                t = j / rows
                grid.append([])
                for i in range(segs + 1):
                    th = math.pi - 1.75 + 3.5 * i / segs
                    tip = 1.0 + 0.6 * abs(math.sin((i / segs) * math.pi * 2))
                    p, n = surface(0.53, th % math.tau, push + 0.1 * t)  # noqa: F821
                    p.z = 0.52 + 0.2 * t * tip
                    grid[-1].append(bm.verts.new(p))
            for j in range(rows):
                for i in range(segs):
                    f = bm.faces.new((grid[j][i], grid[j + 1][i], grid[j + 1][i + 1], grid[j][i + 1]))
                    f.material_index = mat
        ellipsoid(bm, surface(0.49, 0.0, 0.03)[0], (0.028, 0.014, 0.028), segs=10, rings=6, mat_index=A.m("PS_Gem"))  # noqa: F821

    @acc("ACC_Fangs", "head")
    def _(A):
        for s in (-1, 1):  # hanging from the corners of the beak, past the lower jaw
            p = Vector((s * 0.056, -0.245, 0.592))
            cone(A, p, p + Vector((s * 0.004, -0.012, -0.06)), 0.013, A.m("PS_LabWhite"), segs=8)

    @acc("ACC_SlickHair", "head")
    def _(A):
        hair = A.m("PS_Leather")
        def top_hem(th):
            d = min(th, math.tau - th)
            return 0.0
        def hem(th):
            d = min(th, math.tau - th)
            return 0.03 * max(0.0, 1 - d / 0.25)  # widow's peak at the front
        shell(A, 0.725, 0.834, 0.008, hair, rows=8, segs=40, hem=hem, thick=0.006)
        for k in range(-3, 4):  # combed-back ridges
            pts = [surface(z, (math.pi * 0.0 + k * 0.17 * (1 - (z - 0.74) * 2)) % math.tau if z < 0.82 else 0.0, 0.016)[0]  # noqa: F821
                   for z in (0.74, 0.78, 0.81)]
            pts.append(Vector((k * 0.015, 0.06, TOP + 0.012)))
            pts.append(Vector((k * 0.02, 0.16, TOP - 0.03)))
            tube(A, pts, 0.008, hair, segs=6)

    # ------------------------------------------------------------------ 8 wizard
    @acc("ACC_WizardHat", "head")
    def _(A):
        pur = A.m("PS_Purple")
        mk = A.mark()
        bm = A.bm
        # wide brim
        cylinder(bm, (0, 0, TOP - 0.05), 0.33, 0.33, 0.014, segs=32, mat_index=pur)  # noqa: F821
        # a tall cone, its tip flopping over
        pts = []
        for k in range(12):
            t = k / 11
            bend = max(0.0, t - 0.55) / 0.45
            pts.append((0, 0.05 * t + 0.14 * bend * bend, TOP - 0.05 + 0.42 * t - 0.12 * bend * bend))
        tube(A, pts, lambda t: 0.2 * (1 - t) ** 1.1 + 0.006, pur, segs=20)
        cylinder(bm, (0, 0, TOP - 0.01), 0.198, 0.19, 0.04, segs=28, mat_index=A.m("PS_Gold"))  # noqa: F821
        for (z, th) in ((TOP + 0.08, 0.3), (TOP + 0.18, -0.4), (TOP + 0.04, 2.6), (TOP + 0.14, 1.6)):
            r = 0.2 * (1 - (z - TOP + 0.05) / 0.42) ** 1.1 + 0.012
            p = Vector((math.sin(th) * r, -math.cos(th) * r + 0.03, z))
            q = Vector((0, -1, 0)).rotation_difference(Vector((math.sin(th), -math.cos(th), 0.3)).normalized()).to_matrix().to_4x4()
            flat_shape(A, star_pts(5, 0.032, 0.014), 0.008, A.m("PS_Star"), Matrix.Translation(p) @ q)
        hat_tilt(A, mk, -6, 8, 0)

    @acc("ACC_WizardRobe", "body")
    def _(A):
        pur = A.m("PS_Purple")
        shell(A, 0.035, 0.53, 0.022, pur, rows=12, segs=48, flare=0.06)
        shell(A, 0.035, 0.06, 0.088, A.m("PS_Gold"), rows=1, segs=48, thick=0.006)
        for (z, th) in ((0.32, 0.5), (0.18, -0.6), (0.42, -0.35), (0.12, 0.85), (0.26, 2.4), (0.2, 3.6)):
            flat_shape(A, star_pts(5, 0.03, 0.013), 0.006, A.m("PS_Star"), on_surface(z, th, 0.036 + 0.05 * max(0, 0.3 - z)))
        for s in (-1, 1):
            sleeve(A, s, 0.0, 0.22, pur, pad=0.016, flare=0.05, thick=0.006)

    @acc("ACC_WizardStaff", "wing.R")
    def _(A):
        tip = wing_point(-1, 0.25, 0, -0.03)
        mk = A.mark()
        pts = [(0.006 * math.sin(k * 1.7), 0.006 * math.cos(k * 1.3), -0.2 + k * 0.06) for k in range(10)]
        tube(A, pts, lambda t: 0.013 + 0.004 * (1 - t), A.m("PS_Wood"), segs=8)
        ellipsoid(A.bm, (0, 0, 0.38), (0.045, 0.045, 0.045), segs=14, rings=10, mat_index=A.m("PS_GlowCyan"))  # noqa: F821
        for k in range(4):
            a = math.tau * k / 4
            tube(A, [(0, 0, 0.33), (math.cos(a) * 0.04, math.sin(a) * 0.04, 0.37), (math.cos(a) * 0.025, math.sin(a) * 0.025, 0.42)],
                 0.007, A.m("PS_Wood"), segs=6)
        place(A, mk, Matrix.Translation(tip) @ rot(0, -8, 0))

    # ------------------------------------------------------------------ 9 knight
    @acc("ACC_KnightHelmet", "head")
    def _(A):
        steel = A.m("PS_Steel")
        def keep(z, th):
            d = min(th, math.tau - th)
            return not (d < 0.95 and z < 0.73)  # open face
        shell(A, 0.53, 0.834, 0.024, steel, rows=10, segs=40, keep=keep, thick=0.012)
        p = Vector((0, 0, TOP + 0.02))
        ellipsoid(A.bm, p, (0.06, 0.06, 0.03), segs=12, rings=6, mat_index=steel)  # noqa: F821
        # nose guard and a red plume
        box(A.bm, surface(0.71, 0.0, 0.03)[0] + Vector((0, 0, -0.03)), (0.026, 0.02, 0.1), mat_index=steel)  # noqa: F821
        red = A.m("PS_HeroRed")
        for k in range(7):
            t = k / 6
            ellipsoid(A.bm, (0, 0.02 + 0.2 * t, TOP + 0.06 + 0.08 * math.sin(t * 2.6) - 0.05 * t), (0.035, 0.05, 0.04),  # noqa: F821
                      segs=10, rings=6, mat_index=red)

    @acc("ACC_Armor", "body")
    def _(A):
        steel = A.m("PS_Steel")
        shell(A, 0.2, 0.52, 0.03, steel, rows=10, segs=44, thick=0.01)
        for z in (0.12, 0.165):  # tassets
            shell(A, z, z + 0.05, 0.05 + (0.17 - z) * 0.4, steel, rows=1, segs=44, thick=0.008)
        flat_shape(A, [(-0.02, 0.07), (0.02, 0.07), (0.02, 0.02), (0.07, 0.02), (0.07, -0.02), (0.02, -0.02), (0.02, -0.08),
                       (-0.02, -0.08), (-0.02, -0.02), (-0.07, -0.02), (-0.07, 0.02), (-0.02, 0.02)], 0.01, A.m("PS_HeroRed"),
                   on_surface(0.35, 0.0, 0.044))
        for s in (-1, 1):  # pauldrons on the flippers
            mk = A.mark()
            vs, _ = ellipsoid(A.bm, (0, 0, 0), (0.09, 0.1, 0.06), segs=14, rings=8, mat_index=steel)  # noqa: F821
            for v in vs:
                v.co.z = max(v.co.z, -0.01)
            place(A, mk, wing_matrix(s) @ Matrix.Translation((0, 0, -0.02)) @ rot(0, 0, 0))
            A.bind(A.since(mk), f"wing.{'L' if s > 0 else 'R'}")

    @acc("ACC_Shield", "wing.L")
    def _(A):
        tip = wing_point(1, 0.2, 0.03, -0.06)
        mk = A.mark()
        pts = [(-0.11, 0.1), (0.11, 0.1), (0.11, -0.02), (0.0, -0.14), (-0.11, -0.02)]
        flat_shape(A, pts, 0.02, A.m("PS_HeroBlue"), Matrix.Identity(4))
        flat_shape(A, [(x * 1.12, z * 1.12 - 0.004) for x, z in pts], 0.014, A.m("PS_Steel"), Matrix.Translation((0, 0.008, 0)))
        flat_shape(A, [(-0.016, 0.07), (0.016, 0.07), (0.016, 0.0), (0.06, 0.0), (0.06, -0.03), (0.016, -0.03), (0.016, -0.09),
                       (-0.016, -0.09), (-0.016, -0.03), (-0.06, -0.03), (-0.06, 0.0), (-0.016, 0.0)], 0.03, A.m("PS_Gold"),
                   Matrix.Identity(4))
        place(A, mk, Matrix.Translation(tip + Vector((0.05, -0.02, 0))) @ rot(0, 0, 35))

    @acc("ACC_KnightSword", "wing.R", smooth=False)
    def _(A):
        tip = wing_point(-1, 0.27, 0, -0.02)
        mk = A.mark()
        flat_shape(A, [(-0.016, 0.0), (0.016, 0.0), (0.016, 0.24), (0.0, 0.28), (-0.016, 0.24)], 0.008, A.m("PS_Steel"),
                   Matrix.Identity(4))
        box(A.bm, (0, 0, -0.005), (0.11, 0.022, 0.018), mat_index=A.m("PS_Gold"))  # noqa: F821
        cylinder(A.bm, (0, 0, -0.045), 0.012, 0.012, 0.07, segs=8, mat_index=A.m("PS_Brown"))  # noqa: F821
        ellipsoid(A.bm, (0, 0, -0.085), (0.018, 0.018, 0.018), segs=8, rings=6, mat_index=A.m("PS_Gold"))  # noqa: F821
        place(A, mk, Matrix.Translation(tip) @ rot(0, -15, 0))

    # ------------------------------------------------------------------ 10 cowboy
    @acc("ACC_CowboyHat", "head")
    def _(A):
        hat = A.m("PS_Brown")
        mk = A.mark()
        bm = A.bm
        segs = 36
        inner, outer = [], []
        for i in range(segs):
            th = math.tau * i / segs
            side = abs(math.sin(th))
            r = 0.36
            inner.append(bm.verts.new((math.sin(th) * 0.2, -math.cos(th) * 0.2, TOP - 0.05)))
            outer.append(bm.verts.new((math.sin(th) * r, -math.cos(th) * r * 0.85, TOP - 0.06 + 0.1 * side ** 3 - 0.02 * (1 - side))))
        faces = []
        for i in range(segs):
            f = bm.faces.new((inner[i], outer[i], outer[(i + 1) % segs], inner[(i + 1) % segs]))
            f.material_index = hat
            faces.append(f)
        bmesh.ops.solidify(bm, geom=faces, thickness=0.012)
        prof = [(TOP - 0.06, 0.2), (TOP + 0.02, 0.19), (TOP + 0.09, 0.165), (TOP + 0.13, 0.12), (TOP + 0.14, 0.0)]
        rings = lathe(bm, prof, segs=24, sy=0.8, mat_fn=lambda z, th, n: hat)  # noqa: F821
        for ring in rings[2:]:
            for v in ring:
                if abs(v.co.x) < 0.04:
                    v.co.z -= 0.035  # the pinch down the middle
        cylinder(bm, (0, 0, TOP - 0.02), 0.198, 0.196, 0.03, segs=24, mat_index=A.m("PS_Black"))  # noqa: F821
        hat_tilt(A, mk, -8, 6, 0)

    @acc("ACC_Bandana", "body")
    def _(A):
        red = A.m("PS_HeroRed")
        shell(A, 0.495, 0.535, 0.016, red, rows=1, segs=40, thick=0.008)
        flat_shape(A, [(-0.1, 0.0), (0.1, 0.0), (0.0, -0.13)], 0.014, red, on_surface(0.5, 0.0, 0.03) @ rot(14, 0, 0))
        for (x, z) in ((0.0, -0.04), (-0.04, -0.012), (0.04, -0.012), (0.0, -0.085)):
            ellipsoid(A.bm, on_surface(0.5, 0.0, 0.03) @ rot(14, 0, 0) @ Vector((x, -0.009, z)), (0.008, 0.003, 0.008), segs=6,  # noqa: F821
                      rings=4, mat_index=A.m("PS_LabWhite"))

    @acc("ACC_CowboyBoots", "foot.L")
    def _(A):
        for s in (-1, 1):
            mk = A.mark()
            shoe(A, s, A.m("PS_Brown"), sole_mi=A.m("PS_Black"), h=0.055)
            c = foot_pos(s)
            box(A.bm, (c.x, -0.04, 0.02), (0.07, 0.04, 0.04), mat_index=A.m("PS_Black"))  # noqa: F821 heel
            flat_shape(A, star_pts(5, 0.022, 0.009), 0.006, A.m("PS_Gold"), Matrix.Translation((c.x + 0.06 * s, -0.03, 0.05)) @ rot(0, 0, 90 * s))
            A.bind(A.since(mk), f"foot.{'L' if s > 0 else 'R'}")

    @acc("ACC_SheriffBadge", "chest")
    def _(A):
        m = on_surface(0.4, 0.55, 0.025)
        flat_shape(A, star_pts(6, 0.05, 0.028), 0.01, A.m("PS_Gold"), m)
        for k in range(6):
            a = math.pi * 2 * k / 6
            ellipsoid(A.bm, m @ Vector((math.sin(a) * 0.05, -0.006, math.cos(a) * 0.05)), (0.008, 0.008, 0.008), segs=6, rings=4,  # noqa: F821
                      mat_index=A.m("PS_Gold"))
        ellipsoid(A.bm, m @ Vector((0, -0.008, 0)), (0.016, 0.006, 0.016), segs=8, rings=4, mat_index=A.m("PS_Steel"))  # noqa: F821

    # ------------------------------------------------------------------ 11 rockstar
    @acc("ACC_LeatherJacket", "body")
    def _(A):
        lea = A.m("PS_Leather")
        def keep(z, th):
            return min(th, math.tau - th) > 0.3 + max(0.0, z - 0.38) * 2.0
        shell(A, 0.2, 0.53, 0.024, lea, rows=10, segs=48, keep=keep)
        for s in (-1, 1):
            sleeve(A, s, 0.0, 0.24, lea, pad=0.016)
            # zip line and lapel
            for z in (0.24, 0.28, 0.32, 0.36):
                ellipsoid(A.bm, surface(z, (0.3 * s) % math.tau, 0.034)[0], (0.006, 0.004, 0.012), segs=6, rings=4,  # noqa: F821
                          mat_index=A.m("PS_Silver"))
            for k in range(5):  # shoulder studs
                p, n = surface(0.5, (math.pi / 2 * s + (k - 2) * 0.14) % math.tau, 0.034)  # noqa: F821
                cone(A, p, p + n * 0.022, 0.01, A.m("PS_Silver"), segs=6)
        shell(A, 0.51, 0.58, 0.035, lea, rows=2, segs=40, keep=lambda z, th: min(th, math.tau - th) > 0.7, flare=-0.02)

    @acc("ACC_Shades", "head")
    def _(A):
        blk = A.m("PS_Black")
        for s in (-1, 1):
            c, rmat, n = eye_frame(s)  # noqa: F821
            ellipsoid(A.bm, c + n * 0.03, (0.072, 0.012, 0.05), segs=16, rings=8, matrix=rmat, mat_index=A.m("PS_Lens"))  # noqa: F821
            ellipsoid(A.bm, c + n * 0.026, (0.08, 0.012, 0.058), segs=16, rings=8, matrix=rmat, mat_index=blk)  # noqa: F821
            pts = [surface(0.665, (EYE_TH + 0.3) * s % math.tau, 0.02)[0], surface(0.67, (math.pi / 2 + 0.3) * s % math.tau, 0.012)[0],  # noqa: F821
                   surface(0.67, (math.pi * 0.8) * s % math.tau, 0.01)[0]]  # noqa: F821
            tube(A, pts, 0.007, blk, segs=6)
        tube(A, [surface(0.67, 0.25, 0.04)[0], surface(0.672, 0.0, 0.045)[0], surface(0.67, math.tau - 0.25, 0.04)[0]], 0.008, blk, segs=6)  # noqa: F821

    @acc("ACC_Guitar", "chest", smooth=False)
    def _(A):
        mk = A.mark()
        red = A.m("PS_HeroRed")
        body_pts = [(math.cos(a) * (0.11 + 0.02 * math.cos(2 * a)), math.sin(a) * 0.09 - 0.03 * math.sin(a) ** 3) for a in
                    (math.tau * k / 20 for k in range(20))]
        flat_shape(A, body_pts, 0.04, red, Matrix.Identity(4))
        flat_shape(A, [(-0.02, 0.0), (0.06, 0.04), (0.08, -0.02), (0.0, -0.06)], 0.046, A.m("PS_LabWhite"), Matrix.Identity(4))
        box(A.bm, (0.0, -0.025, 0.0), (0.05, 0.01, 0.012), mat_index=A.m("PS_Black"))  # noqa: F821
        box(A.bm, (-0.24, 0.0, 0.02), (0.3, 0.02, 0.03), mat_index=A.m("PS_Wood"))  # noqa: F821 neck
        box(A.bm, (-0.42, 0.0, 0.025), (0.07, 0.02, 0.045), mat_index=A.m("PS_Black"))  # noqa: F821 head
        for k in range(3):
            box(A.bm, (-0.1 - k * 0.12, -0.012, 0.02), (0.004, 0.004, 0.03), mat_index=A.m("PS_Silver"))  # noqa: F821
        place(A, mk, Matrix.Translation((0.09, -0.37, 0.22)) @ rot(0, 34, 0))  # noqa: F821
        strap = [surface(0.2, 0.6, 0.06)[0], surface(0.45, 1.3, 0.05)[0], surface(0.53, 2.6, 0.04)[0],  # noqa: F821
                 surface(0.5, 3.6, 0.04)[0], surface(0.42, 4.9, 0.05)[0], surface(0.32, 5.7, 0.07)[0]]  # noqa: F821
        tube(A, strap, 0.01, A.m("PS_Black"), segs=6, flat=2.0)

    # ------------------------------------------------------------------ 12 mad scientist
    @acc("ACC_LabCoat", "body")
    def _(A):
        w = A.m("PS_LabWhite")
        def keep(z, th):
            return min(th, math.tau - th) > 0.22 + max(0.0, z - 0.35) * 1.6
        shell(A, 0.04, 0.53, 0.024, w, rows=12, segs=48, keep=keep, flare=0.045)
        for s in (-1, 1):
            sleeve(A, s, 0.0, 0.22, w, pad=0.016, flare=0.012)
        shell(A, 0.51, 0.585, 0.034, w, rows=2, segs=40, keep=lambda z, th: min(th, math.tau - th) > 0.6, flare=-0.02)
        m = on_surface(0.36, 0.62, 0.035)
        flat_shape(A, [(-0.045, 0.03), (0.045, 0.03), (0.045, -0.04), (-0.045, -0.04)], 0.008, w, m)
        for k, mat in enumerate(("PS_HeroBlue", "PS_HeroRed", "PS_Black")):
            box(A.bm, m @ Vector((-0.025 + k * 0.022, -0.012, 0.045)), (0.008, 0.008, 0.06), mat_index=A.m(mat))  # noqa: F821

    @acc("ACC_LabGoggles", "head")
    def _(A):
        blk = A.m("PS_Rubber")
        shell(A, 0.755, 0.785, 0.012, blk, rows=1, segs=40, thick=0.006)
        for s in (-1, 1):
            p, n = surface(0.77, (0.36 * s) % math.tau, 0.03)  # noqa: F821
            q = Vector((0, -1, 0)).rotation_difference(n).to_matrix().to_4x4() @ rot(-25, 0, 0)
            cylinder(A.bm, p, 0.055, 0.05, 0.04, segs=16, mat_index=A.m("PS_Copper"), matrix=q @ rot(90, 0, 0))  # noqa: F821
            cylinder(A.bm, p + n * 0.021, 0.044, 0.044, 0.006, segs=16, mat_index=A.m("PS_GlowGreen"), matrix=q @ rot(90, 0, 0))  # noqa: F821

    @acc("ACC_CrazyHair", "head")
    def _(A):
        w = A.m("PS_LabWhite")
        rnd = random.Random(8)
        for k in range(26):
            th = rnd.uniform(0.9, math.tau - 0.9)
            z = rnd.uniform(0.62, 0.8)
            p, n = surface(z, th, -0.01)  # noqa: F821
            n2 = (n + Vector((0, 0, rnd.uniform(0.2, 0.9)))).normalized()
            cone(A, p, p + n2 * rnd.uniform(0.08, 0.14), rnd.uniform(0.025, 0.04), w, segs=6)
        for k in range(8):
            th = rnd.uniform(0, math.tau)
            p = Vector((math.sin(th) * 0.08, -math.cos(th) * 0.08, TOP - 0.03))
            cone(A, p, p + Vector((math.sin(th) * 0.05, -math.cos(th) * 0.05, rnd.uniform(0.07, 0.12))), 0.03, w, segs=6)

    @acc("ACC_Flask", "wing.L")
    def _(A):
        tip = wing_point(1, 0.26, 0, -0.04)
        mk = A.mark()
        vs, _ = ellipsoid(A.bm, (0, 0, 0.06), (0.06, 0.06, 0.058), segs=14, rings=10, mat_index=A.m("PS_Glass"))  # noqa: F821
        cylinder(A.bm, (0, 0, 0.14), 0.018, 0.022, 0.07, segs=10, mat_index=A.m("PS_Glass"))  # noqa: F821
        vs, _ = ellipsoid(A.bm, (0, 0, 0.05), (0.052, 0.052, 0.046), segs=14, rings=10, mat_index=A.m("PS_GlowGreen"))  # noqa: F821
        for v in vs:
            v.co.z = min(v.co.z, 0.075)
        cylinder(A.bm, (0, 0, 0.185), 0.016, 0.018, 0.025, segs=8, mat_index=A.m("PS_Wood"))  # noqa: F821
        place(A, mk, Matrix.Translation(tip + Vector((0.02, -0.03, 0))) @ rot(0, 10, 0))

    # ------------------------------------------------------------------ 13 mummy
    @acc("ACC_Bandages", "body")
    def _(A):
        lin = A.m("PS_Bandage")
        rnd = random.Random(13)
        z = 0.07
        while z < 0.81:
            tilt = rnd.uniform(-0.03, 0.03)
            ph = rnd.uniform(0, math.tau)
            w = rnd.uniform(0.03, 0.042)
            def keep(zc, th, z=z):
                if eye_hole(zc, th, 0.36, 0.09):
                    return False
                d = min(th, math.tau - th)
                return not (d < 0.32 and 0.55 < zc < 0.62)  # the beak
            zz = z
            shell(A, zz, zz + w, 0.012 + rnd.uniform(0.0, 0.008), lin, rows=1, segs=44, keep=keep, thick=0.004,
                  hem=lambda th, tilt=tilt, ph=ph: tilt * math.sin(th + ph) * 3,
                  top_hem=lambda th, tilt=tilt, ph=ph: -tilt * math.sin(th + ph) * 3)
            z += w * rnd.uniform(0.82, 1.05)
        # loose ends dangling
        for (zs, th, ln) in ((0.3, 2.3, 0.16), (0.68, 3.6, 0.12), (0.18, 5.4, 0.12)):
            p, n = surface(zs, th, 0.02)  # noqa: F821
            pts = [p + n * 0.02 * t + Vector((0, 0, -ln * t)) + n * 0.03 * t * t for t in (k / 5 for k in range(6))]
            tube(A, pts, 0.016, lin, segs=6, flat=0.25)
        for s in (-1, 1):
            sleeve(A, s, 0.02, 0.27, lin, pad=0.008, rings=7)

    # ------------------------------------------------------------------ 14 dragon
    @acc("ACC_DragonHorns", "head")
    def _(A):
        ivory = A.m("PS_Ivory")
        for s in (-1, 1):
            base = Vector((s * 0.1, 0.02, TOP - 0.04))
            pts = [base + Vector((s * 0.06 * t, 0.12 * t * t, 0.15 * t - 0.03 * t * t)) for t in (k / 7 for k in range(8))]
            tube(A, pts, lambda t: 0.035 * (1 - t) + 0.003, ivory, segs=10)
        for k in range(3):
            p = Vector((0, 0.05 + 0.07 * k, TOP - 0.01 - 0.05 * k))
            cone(A, p, p + Vector((0, 0.04, 0.05 - 0.01 * k)), 0.02, A.m("PS_Vest"), segs=6)

    @acc("ACC_DragonWings", "chest")
    def _(A):
        mem = A.m("PS_Membrane")
        bone = A.m("PS_DarkGreen")
        bm = A.bm
        for s in (-1, 1):
            root = Vector((s * 0.09, 0.27, 0.45))
            tips = [Vector((s * 0.42, 0.42, 0.62)), Vector((s * 0.48, 0.44, 0.42)), Vector((s * 0.38, 0.4, 0.26))]
            elbow = Vector((s * 0.3, 0.38, 0.62))
            tube(A, [root, elbow, tips[0]], 0.014, bone, segs=6)
            for t in tips[1:]:
                tube(A, [elbow, t], 0.009, bone, segs=6)
            # membrane fan between the fingers, scalloped
            rim = [tips[0]]
            for a, b in zip(tips, tips[1:]):
                mid = (a + b) / 2
                rim.append(mid + (root - mid) * 0.16)
                rim.append(b)
            rim.append(root + Vector((s * 0.05, 0.02, -0.12)))
            c = bm.verts.new((root + elbow) / 2)
            rv = [bm.verts.new(p) for p in [root] + rim]
            for i in range(len(rv) - 1):
                f = bm.faces.new((c, rv[i], rv[i + 1]) if s > 0 else (c, rv[i + 1], rv[i]))
                f.material_index = mem
            f = bm.faces.new((c, rv[-1], rv[0]) if s > 0 else (c, rv[0], rv[-1]))
            f.material_index = mem

    @acc("ACC_DragonTail", "tail")
    def _(A):
        g = A.m("PS_DarkGreen")
        pts = [(0, 0.24, 0.09), (0, 0.36, 0.05), (0.04, 0.48, 0.03), (0.1, 0.58, 0.035), (0.17, 0.63, 0.06)]
        tube(A, pts, lambda t: 0.06 * (1 - t) + 0.008, g, segs=10)
        for k, p in enumerate(pts[1:]):
            cone(A, Vector(p) + Vector((0, 0, 0.03 - k * 0.005)), Vector(p) + Vector((0, 0.01, 0.07 - k * 0.01)), 0.02 - k * 0.003,
                 A.m("PS_Vest"), segs=6)
        flat_shape(A, [(0, 0.05), (0.04, 0.0), (0, -0.05), (-0.04, 0.0)], 0.012, A.m("PS_Vest"),
                   Matrix.Translation(pts[-1]) @ rot(0, 0, -60) @ rot(90, 0, 0))

    @acc("ACC_DragonSpikes", "body")
    def _(A):
        for k in range(9):
            z = 0.78 - k * 0.08
            p, n = surface(z, math.pi, -0.005)  # noqa: F821
            h = 0.06 + 0.02 * math.sin(k * 0.9)
            cone(A, p, p + n * h + Vector((0, 0.02, 0.01)), 0.028, A.m("PS_Vest"), segs=6)

    # ------------------------------------------------------------------ 15 robot
    @acc("ACC_RobotParts", "body", smooth=False)
    def _(A):
        steel, dark = A.m("PS_Steel"), A.m("PS_DarkSteel")
        # antenna with a glowing tip
        cylinder(A.bm, (0, 0, TOP + 0.06), 0.008, 0.008, 0.12, segs=8, mat_index=steel)  # noqa: F821
        cylinder(A.bm, (0, 0, TOP + 0.005), 0.04, 0.05, 0.02, segs=12, mat_index=dark)  # noqa: F821
        ellipsoid(A.bm, (0, 0, TOP + 0.13), (0.024, 0.024, 0.024), segs=10, rings=8, mat_index=A.m("PS_GlowRed"))  # noqa: F821
        # ear bolts
        for s in (-1, 1):
            p, n = surface(0.67, (math.pi / 2 * s) % math.tau, 0.0)  # noqa: F821
            q = Vector((0, 0, 1)).rotation_difference(n).to_matrix().to_4x4()
            cylinder(A.bm, p + n * 0.012, 0.045, 0.045, 0.03, segs=6, mat_index=dark, matrix=q)  # noqa: F821
            cylinder(A.bm, p + n * 0.03, 0.022, 0.022, 0.02, segs=10, mat_index=steel, matrix=q)  # noqa: F821
        # neck ring with rivets
        shell(A, 0.5, 0.535, 0.016, dark, rows=1, segs=36, thick=0.008)
        for k in range(12):
            ellipsoid(A.bm, surface(0.518, math.tau * k / 12, 0.026)[0], (0.008, 0.008, 0.008), segs=6, rings=4, mat_index=steel)  # noqa: F821
        # chest panel: a little screen and three lights
        m = on_surface(0.33, 0.0, 0.02)
        flat_shape(A, [(-0.08, 0.06), (0.08, 0.06), (0.08, -0.06), (-0.08, -0.06)], 0.012, dark, m)
        flat_shape(A, [(-0.06, 0.045), (0.06, 0.045), (0.06, 0.0), (-0.06, 0.0)], 0.016, A.m("PS_GlowCyan"), m)
        for k, mat in enumerate(("PS_GlowRed", "PS_Star", "PS_GlowGreen")):
            ellipsoid(A.bm, m @ Vector((-0.04 + k * 0.04, -0.01, -0.03)), (0.012, 0.008, 0.012), segs=8, rings=5, mat_index=A.m(mat))  # noqa: F821

    # ------------------------------------------------------------------ 16 zombie
    @acc("ACC_TornClothes", "body")
    def _(A):
        rnd = random.Random(16)
        jag = [rnd.uniform(0.0, 0.06) for _ in range(48)]
        holes = {(rnd.randrange(10), rnd.randrange(48)) for _ in range(7)}
        cloth = A.m("PS_Denim")
        def keep(z, th):
            i = int(th / math.tau * 48) % 48
            j = int((z - 0.15) / 0.035)
            return (j, i) not in holes
        shell(A, 0.15, 0.51, 0.022, cloth, rows=10, segs=48, keep=keep,
              hem=lambda th: jag[int(th / math.tau * 48) % 48])
        # one ragged sleeve
        sleeve(A, 1, 0.0, 0.14, cloth, pad=0.016)
        # a patch
        flat_shape(A, [(-0.04, 0.035), (0.045, 0.03), (0.04, -0.04), (-0.035, -0.035)], 0.008, A.m("PS_Tan"), on_surface(0.3, 5.6, 0.032))

    # ------------------------------------------------------------------ 17 bumblebee
    @acc("ACC_Antennae", "head")
    def _(A):
        blk = A.m("PS_Black")
        for s in (-1, 1):
            pts = [Vector((s * 0.05, -0.02, TOP - 0.02)), Vector((s * 0.08, -0.05, TOP + 0.08)), Vector((s * 0.14, -0.07, TOP + 0.15)),
                   Vector((s * 0.18, -0.04, TOP + 0.18))]
            tube(A, pts, 0.009, blk, segs=6)
            ellipsoid(A.bm, pts[-1], (0.024, 0.024, 0.024), segs=10, rings=8, mat_index=blk)  # noqa: F821

    @acc("ACC_BeeWings", "chest")
    def _(A):
        wing = A.m("PS_BeeWing")
        for s in (-1, 1):
            for (size, ang, z) in ((1.0, 30, 0.47), (0.7, -10, 0.38)):
                mk = A.mark()
                pts = [(s * (math.cos(a) * 0.17 * size + 0.17 * size), math.sin(a) * 0.075 * size) for a in (math.tau * k / 18 for k in range(18))]
                flat_shape(A, pts if s > 0 else pts[::-1], 0.004, wing, Matrix.Identity(4))
                # tilt the wing up, then sweep it back
                place(A, mk, Matrix.Translation((s * 0.05, 0.28, z)) @ rot(0, 0, 30 * s) @ rot(0, -ang * s, 0))  # noqa: F821
        # a little stinger on the tail
        mk = A.mark()
        cone(A, (0, 0.27, 0.075), (0, 0.36, 0.05), 0.025, A.m("PS_Black"), segs=8)
        A.bind(A.since(mk), "tail")

    # ------------------------------------------------------------------ 18 dinosaur
    @acc("ACC_DinoHood", "head")
    def _(A):
        g = A.m("PS_Green")
        def keep(z, th):
            d = min(th, math.tau - th)
            return d > 1.05 or z > 0.74
        shell(A, 0.5, 0.834, 0.03, g, rows=10, segs=40, keep=keep, thick=0.012)
        ellipsoid(A.bm, (0, 0.0, TOP + 0.015), (0.08, 0.08, 0.035), segs=12, rings=6, mat_index=g)  # noqa: F821
        # snout brim over the forehead with a row of teeth
        ellipsoid(A.bm, surface(0.76, 0.0, 0.05)[0] + Vector((0, -0.02, 0.0)), (0.17, 0.1, 0.04), segs=16, rings=8, mat_index=g)  # noqa: F821
        for k in range(7):
            th = (k - 3) * 0.2
            p, n = surface(0.735, th % math.tau, 0.07 - abs(k - 3) * 0.008)  # noqa: F821
            cone(A, p + Vector((0, 0, 0.012)), p + Vector((0, -0.005, -0.03)), 0.014, A.m("PS_LabWhite"), segs=6)
        for s in (-1, 1):  # eyes on top of the hood
            p = surface(0.8, (0.45 * s) % math.tau, 0.06)[0]  # noqa: F821
            ellipsoid(A.bm, p, (0.032, 0.03, 0.03), segs=10, rings=8, mat_index=A.m("PS_LabWhite"))  # noqa: F821
            ellipsoid(A.bm, p + Vector((0, -0.024, 0.004)), (0.015, 0.01, 0.017), segs=8, rings=6, mat_index=A.m("PS_Black"))  # noqa: F821

    @acc("ACC_DinoSpikes", "body")
    def _(A):
        for k in range(10):
            z = 0.84 - k * 0.075
            p, n = surface(min(0.82, z), math.pi, -0.004)  # noqa: F821
            if z > 0.82:
                p = Vector((0, 0.05, TOP + 0.02))
                n = Vector((0, 0.3, 1)).normalized()
            cone(A, p, p + n * (0.07 - 0.003 * k), 0.035 - 0.0015 * k, A.m("PS_Vest"), segs=6)

    @acc("ACC_DinoTail", "tail")
    def _(A):
        g = A.m("PS_Green")
        pts = [(0, 0.22, 0.12), (0, 0.34, 0.07), (0, 0.46, 0.04), (0.02, 0.56, 0.025), (0.05, 0.64, 0.02)]
        tube(A, pts, lambda t: 0.085 * (1 - t) ** 0.8 + 0.01, g, segs=12)
        for p in pts[1:4]:
            cone(A, Vector(p) + Vector((0, 0, 0.04)), Vector(p) + Vector((0, 0.02, 0.09)), 0.022, A.m("PS_Vest"), segs=6)

    # ------------------------------------------------------------------ 19 basketball
    @acc("ACC_Jersey", "body")
    def _(A):
        red = A.m("PS_JerseyRed")
        def keep(z, th):
            side = abs(abs(math.atan2(math.sin(th), math.cos(th))) - math.pi / 2)
            if z > 0.36 and side < 0.5:
                return False  # armholes
            d = min(th, math.tau - th)
            return not (z > 0.48 and d < 0.55)  # scoop neck
        shell(A, 0.13, 0.53, 0.022, red, rows=11, segs=48, keep=keep)
        shell(A, 0.13, 0.15, 0.03, A.m("PS_LabWhite"), rows=1, segs=48, thick=0.004)
        # number 23 in white blocks
        m = on_surface(0.3, 0.0, 0.034)
        segs7 = {"2": "abged", "3": "abgcd"}
        geo = {"a": (0, 0.05, 0.05, 0.012), "b": (0.022, 0.025, 0.012, 0.05), "c": (0.022, -0.025, 0.012, 0.05),
               "d": (0, -0.05, 0.05, 0.012), "e": (-0.022, -0.025, 0.012, 0.05), "g": (0, 0.0, 0.05, 0.012)}
        for k, ch in enumerate("23"):
            ox = (k - 0.5) * 0.07
            for sg in segs7[ch]:
                x, z, w, h = geo[sg]
                box(A.bm, m @ Vector((ox + x, -0.004, z)), (w, 0.01, h), mat_index=A.m("PS_LabWhite"),  # noqa: F821
                    matrix=m.to_3x3().to_4x4())

    @acc("ACC_Sweatbands", "head")
    def _(A):
        shell(A, 0.72, 0.755, 0.012, A.m("PS_LabWhite"), rows=1, segs=40, thick=0.008)
        shell(A, 0.733, 0.742, 0.02, A.m("PS_JerseyRed"), rows=1, segs=40, thick=0.003)
        for s in (-1, 1):
            sleeve(A, s, 0.16, 0.2, A.m("PS_LabWhite"), pad=0.012, rings=3, thick=0.006)

    @acc("ACC_Sneakers", "foot.L")
    def _(A):
        for s in (-1, 1):
            mk = A.mark()
            shoe(A, s, A.m("PS_LabWhite"), sole_mi=A.m("PS_Rubber"), h=0.05)
            c = foot_pos(s)
            flat_shape(A, [(-0.05, 0.0), (0.03, 0.02), (0.05, 0.005), (-0.03, -0.012)], 0.004, A.m("PS_JerseyRed"),
                       Matrix.Translation((c.x + 0.085 * s, -0.13, 0.04)) @ rot(0, 0, 90 * s))
            A.bind(A.since(mk), f"foot.{'L' if s > 0 else 'R'}")

    @acc("ACC_Basketball", "wing.L")
    def _(A):
        tip = wing_point(1, 0.27, 0.0, -0.03)
        c = tip + Vector((0.07, -0.03, -0.02))
        ellipsoid(A.bm, c, (0.085, 0.085, 0.085), segs=20, rings=14, mat_index=A.m("PS_Ball"))  # noqa: F821
        for (ax, sc) in ((rot(0, 0, 0), 1), (rot(90, 0, 0), 1), (rot(0, 90, 0), 1)):
            ring = [c + ax.to_3x3() @ Vector((math.cos(a) * 0.087, 0.0, math.sin(a) * 0.087)) for a in (math.tau * k / 24 for k in range(25))]
            tube(A, ring, 0.004, A.m("PS_Black"), segs=5, caps=False)

    # ------------------------------------------------------------------ 20 disco
    @acc("ACC_DiscoSuit", "body")
    def _(A):
        seq = A.m("PS_Sequin")
        def keep(z, th):
            return min(th, math.tau - th) > 0.28 + max(0.0, z - 0.3) * 1.8
        shell(A, 0.22, 0.53, 0.024, seq, rows=10, segs=48, keep=keep)
        shell(A, 0.03, 0.235, 0.024, A.m("PS_LabWhite"), rows=6, segs=48, flare=0.07)  # flares
        for s in (-1, 1):
            sleeve(A, s, 0.0, 0.25, seq, pad=0.016, flare=0.045, thick=0.005)
        shell(A, 0.5, 0.6, 0.034, A.m("PS_LabWhite"), rows=2, segs=40, keep=lambda z, th: min(th, math.tau - th) > 0.45, flare=-0.03)
        # medallion
        tube(A, [surface(0.5, (0.45 * s) % math.tau, 0.03)[0] for s in (-1, 0, 1)] , 0.006, A.m("PS_Gold"), segs=6)
        ellipsoid(A.bm, surface(0.38, 0.0, 0.03)[0], (0.032, 0.01, 0.032), segs=12, rings=6, mat_index=A.m("PS_Gold"))  # noqa: F821

    @acc("ACC_DiscoShades", "head")
    def _(A):
        pink = A.m("PS_Pink")
        for s in (-1, 1):
            c, rmat, n = eye_frame(s)  # noqa: F821
            ring = [c + n * 0.035 + rmat.to_3x3() @ Vector((math.cos(a) * 0.085, 0, math.sin(a) * 0.085)) for a in
                    (math.tau * k / 24 for k in range(25))]
            tube(A, ring, 0.014, pink, segs=8, caps=False)
            ellipsoid(A.bm, c + n * 0.033, (0.08, 0.008, 0.08), segs=16, rings=6, matrix=rmat, mat_index=A.m("PS_Lens"))  # noqa: F821
        tube(A, [surface(0.66, 0.2, 0.05)[0], surface(0.665, 0.0, 0.055)[0], surface(0.66, math.tau - 0.2, 0.05)[0]], 0.01, pink, segs=6)  # noqa: F821

    @acc("ACC_PlatformShoes", "foot.L")
    def _(A):
        for s in (-1, 1):
            mk = A.mark()
            shoe(A, s, A.m("PS_Gold"), sole_mi=A.m("PS_Pink"), h=0.05, lift=0.0)
            c = foot_pos(s)
            box(A.bm, (c.x, -0.13, -0.02), (0.17, 0.25, 0.045), mat_index=A.m("PS_Pink"))  # noqa: F821
            A.bind(A.since(mk), f"foot.{'L' if s > 0 else 'R'}")

    @acc("ACC_DiscoAfro", "head")
    def _(A):
        rnd = random.Random(20)
        for k in range(46):
            th = rnd.uniform(0, math.tau)
            z = rnd.uniform(0.66, 0.9)
            d = min(th, math.tau - th)
            if d < 0.75 and z < 0.76:
                continue
            r = radius_at(min(0.82, z)) * 0.6 + 0.12 if z < 0.82 else 0.12 * (1 - (z - 0.82) * 4)  # noqa: F821
            p = Vector((math.sin(th) * r, -math.cos(th) * r * 0.95 + 0.03, z + 0.06))
            ellipsoid(A.bm, p, (0.075, 0.075, 0.07), segs=8, rings=6, mat_index=A.m("PS_Afro"))  # noqa: F821

    # ------------------------------------------------------------------ 22 crystal
    @acc("ACC_Crystals", "body", smooth=False)
    def _(A):
        rnd = random.Random(22)
        spots = [(TOP - 0.01, 0.0, 0.0, (0, 0.0, 1.0), 5), (0.52, math.pi / 2, 0.0, None, 3), (0.52, -math.pi / 2, 0.0, None, 3),
                 (0.42, math.pi, 0.0, None, 4), (0.25, math.pi + 0.5, 0.0, None, 2)]
        for (z, th, push, up, n) in spots:
            if up:
                base, nrm = Vector((0, 0.02, z)), Vector(up)
            else:
                base, nrm = surface(z, th % math.tau, -0.01)  # noqa: F821
            for k in range(n):
                d = (nrm + Vector((rnd.uniform(-0.5, 0.5), rnd.uniform(-0.5, 0.5), rnd.uniform(0.1, 0.6)))).normalized()
                ln = rnd.uniform(0.07, 0.15)
                b = base + Vector((rnd.uniform(-0.03, 0.03), rnd.uniform(-0.03, 0.03), 0))
                cone(A, b, b + d * ln, rnd.uniform(0.018, 0.032), A.m("PS_Crystal"), segs=6)

    # ------------------------------------------------------------------ 25 alien
    @acc("ACC_AlienAntennae", "head")
    def _(A):
        for s in (-1, 1):
            pts = [Vector((s * 0.06, 0.0, TOP - 0.02)), Vector((s * 0.09, 0.0, TOP + 0.08)), Vector((s * 0.1, -0.02, TOP + 0.15))]
            tube(A, pts, 0.01, A.m("PS_Green"), segs=6)
            ellipsoid(A.bm, pts[-1] + Vector((0, 0, 0.02)), (0.03, 0.03, 0.03), segs=10, rings=8, mat_index=A.m("PS_GlowGreen"))  # noqa: F821

    @acc("ACC_AlienSuit", "body")
    def _(A):
        sil = A.m("PS_Silver")
        shell(A, 0.1, 0.5, 0.022, sil, rows=10, segs=44)
        shell(A, 0.49, 0.54, 0.03, A.m("PS_DarkSteel"), rows=1, segs=40, thick=0.012)
        for z in (0.2, 0.34):
            shell(A, z, z + 0.012, 0.03, A.m("PS_GlowCyan"), rows=1, segs=44, thick=0.003)
        flat_shape(A, [(0, 0.05), (0.045, 0.0), (0, -0.05), (-0.045, 0.0)], 0.014, A.m("PS_GlowCyan"), on_surface(0.42, 0.0, 0.035))
        for s in (-1, 1):
            sleeve(A, s, 0.0, 0.12, sil, pad=0.016)
            mk = A.mark()
            vs, _ = ellipsoid(A.bm, (0, 0, 0), (0.08, 0.09, 0.05), segs=12, rings=8, mat_index=A.m("PS_DarkSteel"))  # noqa: F821
            for v in vs:
                v.co.z = max(v.co.z, -0.005)
            place(A, mk, wing_matrix(s) @ Matrix.Translation((0, 0, -0.02)))
            A.bind(A.since(mk), f"wing.{'L' if s > 0 else 'R'}")

    if "more_outfits" in globals():  # the second set, from build_skins_more.py
        more_outfits(acc)  # noqa: F821
    return out

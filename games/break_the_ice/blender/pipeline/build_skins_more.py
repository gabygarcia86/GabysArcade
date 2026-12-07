"""
The second set of penguins: 4 regulars (Viking, Pilot, Sumo, Rainbow) and 10 legendaries
(Silver, Galaxy, Diamond, Thunder, Phoenix, Samurai, Cyberpunk, Mecha Titan, Royal Emperor,
Grim Reaper).

Loaded by run.py after build_skins.py and shares its namespace: build_skin_accessories()
calls more_outfits(acc) and body_looks() calls more_looks(body, plain, tex_dir), so the
new pieces land in the same penguin.glb as the first set.
"""
import bpy, bmesh, math, os, random
import numpy as np
from mathutils import Vector, Matrix

SKIN_MAT_SPEC.update({  # noqa: F821
    "PS_Ginger": ("#d8742a", 0.0, 0.85),
    "PS_FurBrown": ("#6e4a2c", 0.0, 0.96),
    "PS_BomberBrown": ("#7a4826", 0.0, 0.5),
    "PS_Fleece": ("#efe3cb", 0.0, 0.97),
    "PS_Mawashi": ("#20295a", 0.0, 0.7),
    "PS_RbRed": ("#ff3b3b", 0.0, 0.45),
    "PS_RbOrange": ("#ff9a1f", 0.0, 0.45),
    "PS_RbYellow": ("#ffe11f", 0.0, 0.45),
    "PS_RbGreen": ("#3fd15a", 0.0, 0.45),
    "PS_RbBlue": ("#2f8cff", 0.0, 0.45),
    "PS_RbViolet": ("#8a4dff", 0.0, 0.45),
    "PS_Cloud": ("#ffffff", 0.0, 0.9),
    "PS_StormCloud": ("#596278", 0.0, 0.95),
    "PS_Bolt": ("#fff27a", 0.0, 0.3, "#ffe000", 4.0),
    "PS_RingGlow": ("#ffd9a8", 0.1, 0.35, "#ffae5a", 1.2),
    "PS_Moon": ("#9fd6ff", 0.0, 0.4, "#4aa8ff", 1.6),
    "PS_PlanetPink": ("#ff7ad9", 0.0, 0.4, "#ff3fc0", 1.4),
    "PS_Diamond": ("#9fdcff", 0.0, 0.02, "#4fbcff", 0.9, 0.8),
    "PS_Flame": ("#ffa018", 0.0, 0.4, "#ff7000", 1.5),
    "PS_FlameRed": ("#f0300c", 0.0, 0.4, "#ff2200", 1.2),
    "PS_FlameCore": ("#ffe25a", 0.0, 0.4, "#ffc800", 2.0),
    "PS_Lacquer": ("#b3121d", 0.0, 0.28),
    "PS_LacquerBlack": ("#16161a", 0.2, 0.25),
    "PS_Blade": ("#dfe6ee", 0.45, 0.2),
    "PS_NeonPink": ("#ff6ae0", 0.0, 0.3, "#ff2ad0", 3.0),
    "PS_Visor": ("#6ff6ff", 0.0, 0.08, "#2fe8ff", 2.2, 0.62),
    "PS_MechaWhite": ("#eef1f6", 0.25, 0.32),
    "PS_MechaBlue": ("#2a5cff", 0.25, 0.35),
    "PS_Gunmetal": ("#3c434d", 0.9, 0.35),
    "PS_GoldCloth": ("#e9b43c", 0.55, 0.38),
    "PS_Velvet": ("#7a1030", 0.0, 0.78),
    "PS_Robe": ("#141218", 0.0, 0.92),
    "PS_Rope": ("#77705f", 0.0, 0.95),
    "PS_DarkWood": ("#3b2a1e", 0.0, 0.8),
})


# ============================================================================ body looks
def _segments_dist(px, pz, segs):
    """Distance from every pixel (px, pz in metres) to a list of 2D segments."""
    best = np.full(px.shape, 9.0)
    for (ax, az), (bx, bz) in segs:
        dx, dz = bx - ax, bz - az
        ll = dx * dx + dz * dz or 1e-9
        t = np.clip(((px - ax) * dx + (pz - az) * dz) / ll, 0, 1)
        d = np.hypot(px - ax - t * dx, pz - az - t * dz)
        best = np.minimum(best, d)
    return best


def more_looks(body, plain, tex_dir):
    lin = lambda c: np.array(hexcol(c)[:3])  # noqa: F821
    R = 0.25  # metres per radian of th, roughly, for patterns that should look round

    # rainbow: bands of colour round the back, cream front
    rgb, z, th, d, m = _variant_px("#ff3b3b", "#fff6ea", face="#fffbf4")  # noqa: F821
    bands = np.array([lin(c) for c in ("#8a4dff", "#2f8cff", "#3fd15a", "#ffe11f", "#ff9a1f", "#ff3b3b")])
    k = np.clip(((z + 0.03 * np.sin(th * 3)) / 0.84 * 6).astype(int), 0, 5)
    back = bands[k]
    rgb = back * (1 - m[..., None]) + rgb * m[..., None]
    body("Rainbow", rgb)
    plain("PV_RainbowDark", "#8a4dff")
    plain("PV_RainbowBelly", "#fff6ea")

    # silver: polished chrome
    rgb, *_ = _variant_px("#9aa4b0", "#e8edf2", face="#f3f6f9", rim="#b9c2cc")  # noqa: F821
    body("Silver", rgb, metal=1.0, rough=0.16)
    plain("PV_SilverDark", "#8a94a0", metal=1.0, rough=0.18)
    plain("PV_SilverBelly", "#e8edf2", metal=1.0, rough=0.15)
    plain("PV_SilverBright", "#f6f8fb", metal=1.0, rough=0.1)

    # galaxy: a nebula full of stars, and the stars glow
    rgb, z, th, d, m = _variant_px("#160f40", "#271a5a", face="#33246e", rim="#22185c")  # noqa: F821
    n1 = np.clip(_noise(th, z * 1.6, 31) * _noise(th * 2, z * 2.2, 34) * 2.2 + 0.3, 0, 1)  # noqa: F821
    n2 = np.clip(_noise(th * 2, z * 2.6, 32) * 1.1, 0, 1)  # noqa: F821
    rgb = rgb + n1[..., None] * np.array([0.32, 0.05, 0.38]) * 0.7 + n2[..., None] * np.array([0.02, 0.16, 0.42]) * 0.6
    h, w = rgb.shape[:2]
    stars = np.zeros((h, w))
    rnd = random.Random(33)
    for _ in range(420):
        y, x = rnd.randrange(h), rnd.randrange(w)
        b = rnd.uniform(0.4, 1.0)
        stars[y, x] = max(stars[y, x], b)
        if rnd.random() < 0.18:  # a few bigger ones with a little cross
            for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                yy, xx = (y + dy) % h, (x + dx) % w
                stars[yy, xx] = max(stars[yy, xx], b * 0.6)
    tint = np.ones((h, w, 3))
    rgb = np.maximum(rgb, stars[..., None] * tint)
    mat = body("Galaxy", rgb, rough=0.4, normal=False)
    em = stars[..., None] * np.array([1.0, 0.95, 0.9]) + n1[..., None] * np.array([0.25, 0.04, 0.3]) * 0.35
    _emissive(mat, _save_px("PV_GalaxyGlow", em, os.path.join(tex_dir, "penguin_galaxy_glow.png")), None, 3.0)  # noqa: F821
    plain("PV_GalaxyDark", "#140f38", rough=0.4, emit="#3a1a8a", strength=0.5)
    plain("PV_GalaxyBelly", "#271a5a", rough=0.4)

    # diamond: clear, faceted, glinting
    rgb, z, th, d, m = _variant_px("#7cc6ff", "#cdeeff", face="#eaf8ff", rim="#9ad6ff")  # noqa: F821
    edges = _voronoi_edges(th, z, 70, 41, zscale=9.0)  # noqa: F821
    line = np.clip(1 - edges / 0.05, 0, 1)
    facet = np.floor((_noise(th, z * 6, 42) + 1.2) * 3) / 6  # noqa: F821
    rgb = rgb * (0.7 + 0.4 * facet[..., None]) + line[..., None] * 0.4
    mat = body("Diamond", rgb, rough=0.04, alpha=0.72, normal=False)
    _set(_bsdf(mat), ["Emission Color"], hexcol("#cfefff"))  # noqa: F821
    _set(_bsdf(mat), ["Emission Strength"], 0.2)  # noqa: F821
    plain("PV_DiamondDark", "#7cc6ff", rough=0.04, emit="#5fbfff", strength=0.4, alpha=0.76)
    plain("PV_DiamondBelly", "#cdeeff", rough=0.04, emit="#9fdcff", strength=0.2, alpha=0.76)
    plain("PV_DiamondBright", "#e8f8ff", rough=0.03, emit="#8fd8ff", strength=0.8, alpha=0.86)

    # thunder: storm clouds with lightning running through them
    rgb, z, th, d, m = _variant_px("#25304d", "#8ea2c4", face="#b7c6dd", rim="#33456a")  # noqa: F821
    rgb = rgb * (0.8 + 0.25 * _noise(th, z * 6, 51))[..., None]  # noqa: F821
    rnd = random.Random(52)
    segs = []
    for b in range(9):
        x = rnd.uniform(1.4, math.tau - 1.4) * R if b < 6 else rnd.uniform(0, math.tau) * R
        zz = rnd.uniform(0.55, 0.82)
        for s in range(rnd.randint(4, 7)):
            nx, nz = x + rnd.uniform(-0.05, 0.05), zz - rnd.uniform(0.04, 0.08)
            segs.append(((x, zz), (nx, nz)))
            if rnd.random() < 0.3:  # a fork
                segs.append(((nx, nz), (nx + rnd.uniform(-0.06, 0.06), nz - rnd.uniform(0.03, 0.06))))
            x, zz = nx, nz
    px = th * R
    dist = _segments_dist(px, z, segs)
    for wrap in (-math.tau * R, math.tau * R):
        dist = np.minimum(dist, _segments_dist(px + wrap, z, segs))
    bolt = np.clip(1 - dist / 0.007, 0, 1)
    glow = np.clip(1 - dist / 0.04, 0, 1) ** 2
    yel = lin("#fff27a")
    rgb = rgb * (1 - bolt[..., None]) + yel * bolt[..., None] + glow[..., None] * np.array([0.25, 0.25, 0.1])
    mat = body("Thunder", rgb, rough=0.6)
    em = (bolt + glow * 0.45)[..., None] * np.array([1.0, 0.85, 0.2])
    _emissive(mat, _save_px("PV_ThunderGlow", em, os.path.join(tex_dir, "penguin_thunder_glow.png")), None, 4.0)  # noqa: F821
    plain("PV_ThunderDark", "#1e2842", rough=0.6)
    plain("PV_ThunderBelly", "#8ea2c4", rough=0.6)

    # phoenix: crimson to gold, layered flame feathers
    rgb, z, th, d, m = _variant_px("#d62a12", "#ffc23a", face="#ffd86a", rim="#ff6a1a")  # noqa: F821
    t = np.clip(z / 0.84, 0, 1)[..., None]
    grad = lin("#ffb31a") * (1 - t) ** 2 + lin("#e8381a") * 2 * t * (1 - t) + lin("#a80f22") * t * t
    su = th / (math.tau / 30)
    sz = z / 0.045
    row = np.floor(sz)
    fu = (su + 0.5 * (row % 2)) % 1 - 0.5
    fz = sz % 1
    tip = np.clip((np.sqrt((fu * 1.3) ** 2 + (fz - 0.05) ** 2) - 0.36) * 6, 0, 1)
    back = grad * (1 - 0.2 * tip[..., None]) + lin("#ffe07a") * (0.18 * (1 - fz) ** 8)[..., None]
    rgb = back * (1 - m[..., None]) + rgb * m[..., None]
    mat = body("Phoenix", rgb, rough=0.5)
    em = (1 - m[..., None]) * (0.25 + 0.35 * (1 - fz) ** 6)[..., None] * grad * 0.8
    _emissive(mat, _save_px("PV_PhoenixGlow", em, os.path.join(tex_dir, "penguin_phoenix_glow.png")), None, 2.5)  # noqa: F821
    plain("PV_PhoenixDark", "#c81e12", emit="#ff4a00", strength=0.5)
    plain("PV_PhoenixBelly", "#ffc23a")
    plain("PV_PhoenixBeak", "#ffd23a", rough=0.3, emit="#ffa000", strength=1.2)

    # cyberpunk: dark, with neon circuit traces
    rgb, z, th, d, m = _variant_px("#15131f", "#2a2540", face="#e6e2f0", rim="#1f1b2e")  # noqa: F821
    rnd = random.Random(61)
    pink, cyan = [], []
    for k in range(34):
        x = rnd.uniform(0, math.tau) * R
        zz = rnd.uniform(0.06, 0.8)
        pts = [(x, zz)]
        for s in range(3):
            if s % 2 == 0:
                x += rnd.choice((-1, 1)) * rnd.uniform(0.03, 0.09)
            else:
                zz += rnd.choice((-1, 1)) * rnd.uniform(0.03, 0.08)
            pts.append((x, zz))
        (pink if k % 2 else cyan).extend(zip(pts, pts[1:]))
    px = th * R
    em = np.zeros(rgb.shape)
    for segs, col in ((pink, "#ff3ad8"), (cyan, "#2ff0ff")):
        dist = _segments_dist(px, z, segs)
        for wrap in (-math.tau * R, math.tau * R):
            dist = np.minimum(dist, _segments_dist(px + wrap, z, segs))
        ends = np.full(px.shape, 9.0)
        for (a, b) in segs:
            ends = np.minimum(ends, np.hypot(px - b[0], z - b[1]))
        tr = np.clip(1 - dist / 0.005, 0, 1)
        pad = np.clip(1 - ends / 0.011, 0, 1)
        tr = np.maximum(tr, (pad > 0.3).astype(float))
        tr = tr * (1 - m * 0.6)  # fainter over the face and belly
        c = lin(col)
        rgb = rgb * (1 - tr[..., None]) + c * tr[..., None]
        em += tr[..., None] * c
    mat = body("Cyber", rgb, rough=0.35)
    _emissive(mat, _save_px("PV_CyberGlow", em, os.path.join(tex_dir, "penguin_cyber_glow.png")), None, 3.0)  # noqa: F821
    plain("PV_CyberDark", "#15131f", rough=0.35, emit="#ff2ad0", strength=0.15)
    plain("PV_CyberBelly", "#2a2540", rough=0.35)

    # mecha titan: white armour panels, gunmetal front
    rgb, z, th, d, m = _variant_px("#e9edf3", "#4a525e", face="#d4dae2", rim="#cfd6df")  # noqa: F821
    lines = (np.abs(((th / (math.tau / 10)) % 1) - 0.5) > 0.475) | (np.abs(((z / 0.11) % 1) - 0.5) > 0.465)
    rgb = np.where(lines[..., None], rgb * 0.4, rgb)
    stripe = (np.abs(z - 0.42) < 0.018) & (m < 0.5)
    rgb = np.where(stripe[..., None], lin("#2a5cff"), rgb)
    body("Mecha", rgb, metal=0.35, rough=0.32, normal=False)
    plain("PV_MechaDark", "#2a5cff", metal=0.3, rough=0.35)
    plain("PV_MechaBelly", "#4a525e", metal=0.8, rough=0.35)
    plain("PV_MechaBeak", "#ffc21a", metal=0.4, rough=0.3)

    # grim reaper: black, with a pale bony face
    rgb, *_ = _variant_px("#0d0c10", "#16141b", face="#e4dfcf", rim="#1a1820")  # noqa: F821
    body("Reaper", rgb, rough=0.7)
    plain("PV_ReaperDark", "#0d0c10", rough=0.7)
    plain("PV_ReaperBelly", "#16141b", rough=0.7)
    plain("PV_ReaperBeak", "#3a3640", rough=0.5)
    plain("PV_ReaperFace", "#e4dfcf", rough=0.6)
    plain("PV_GlowGreenEye", "#6dff86", rough=0.3, emit="#2aff4e", strength=1.8)


# ============================================================================ the outfits
def _gem(A, c, d, ln, r, mi, segs=8):
    """A cut gem: a short crown and a long pointed pavilion along direction d."""
    c, d = Vector(c), Vector(d).normalized()
    cone(A, c, c + d * ln * 0.35, r, mi, segs=segs)  # noqa: F821
    cone(A, c, c - d * ln, r, mi, segs=segs)  # noqa: F821


def _feather(w, ln):
    """A flame-shaped feather outline in XZ, pointing up +Z."""
    return [(0, 0), (w * 0.55, ln * 0.15), (w, ln * 0.45), (w * 0.75, ln * 0.7), (w * 0.2, ln * 0.85), (0, ln),
            (-w * 0.25, ln * 0.78), (-w * 0.7, ln * 0.55), (-w * 0.8, ln * 0.3), (-w * 0.45, ln * 0.1)]


def _aim(d):
    """Rotation turning +Z to direction d."""
    return Vector((0, 0, 1)).rotation_difference(Vector(d).normalized()).to_matrix().to_4x4()


def more_outfits(acc):
    TAU = math.tau

    def side_of(th):
        return abs(abs(math.atan2(math.sin(th), math.cos(th))) - math.pi / 2)

    def front(th):
        return min(th, TAU - th)

    # ------------------------------------------------------------------ viking
    @acc("ACC_VikingHelmet", "head")
    def _(A):
        steel, dark = A.m("PS_Steel"), A.m("PS_DarkSteel")
        shell(A, 0.70, 0.834, 0.022, steel, rows=8, segs=40, thick=0.012)  # noqa: F821
        ellipsoid(A.bm, (0, 0, TOP + 0.012), (0.075, 0.075, 0.032), segs=14, rings=6, mat_index=steel)  # noqa: F821
        shell(A, 0.69, 0.728, 0.038, dark, rows=1, segs=40, thick=0.01)  # noqa: F821 rim band
        for k in range(12):
            ellipsoid(A.bm, surface(0.709, TAU * k / 12, 0.05)[0], (0.009, 0.009, 0.009), segs=6, rings=4, mat_index=steel)  # noqa: F821
        for th in (0.0, math.pi):  # a strap over the top, front to back
            pts = [surface(z, th, 0.033)[0] for z in (0.72, 0.77, 0.81)] + [Vector((0, 0, TOP + 0.045))]  # noqa: F821
            tube(A, pts, 0.012, dark, segs=6, flat=2.4)  # noqa: F821
        box(A.bm, surface(0.71, 0.0, 0.03)[0] + Vector((0, 0, -0.03)), (0.026, 0.02, 0.1), mat_index=steel)  # noqa: F821
        ivory = A.m("PS_Ivory")
        for s in (-1, 1):
            base, n = surface(0.76, (math.pi / 2 * s) % TAU, 0.0)  # noqa: F821
            pts = [base + Vector((s * (0.02 + 0.1 * t), -0.04 * t, 0.02 * t + 0.17 * t * t)) for t in (k / 8 for k in range(9))]
            tube(A, pts, lambda t: 0.042 * (1 - t) ** 0.9 + 0.004, ivory, segs=10)  # noqa: F821
            ellipsoid(A.bm, base + n * 0.03, (0.04, 0.04, 0.04), segs=10, rings=6, mat_index=dark)  # noqa: F821

    @acc("ACC_VikingBeard", "body")
    def _(A):
        gin = A.m("PS_Ginger")
        rnd = random.Random(31)
        jag = [rnd.uniform(0, 0.03) for _ in range(48)]

        def keep(z, th):
            return front(th) < 0.6 - max(0.0, z - 0.5) * 2.5

        shell(A, 0.42, 0.56, 0.028, gin, rows=8, segs=48, keep=keep, thick=0.022,  # noqa: F821
              hem=lambda th: 0.07 * max(0.0, 1 - front(th) / 0.6) + jag[int(th / TAU * 48) % 48])
        for s in (-1, 1):  # two braids with steel rings
            p = surface(0.4, (0.16 * s) % TAU, 0.05)[0]  # noqa: F821
            pts = [p + Vector((s * 0.01 * t, -0.012 * t, -0.11 * t)) for t in (k / 5 for k in range(6))]
            tube(A, pts, lambda t: 0.024 * (1 - 0.35 * t), gin, segs=8)  # noqa: F821
            for k in (2, 4):
                ellipsoid(A.bm, pts[k], (0.026, 0.026, 0.01), segs=10, rings=4, mat_index=A.m("PS_Steel"))  # noqa: F821
        # a moustache under the beak
        for s in (-1, 1):
            pts = [Vector((s * 0.02, -0.26, 0.555)), Vector((s * 0.07, -0.25, 0.54)), Vector((s * 0.11, -0.22, 0.51))]
            tube(A, pts, lambda t: 0.02 * (1 - 0.6 * t), gin, segs=8)  # noqa: F821

    @acc("ACC_VikingFur", "body")
    def _(A):
        fur = A.m("PS_FurBrown")
        rnd = random.Random(32)
        jag = [rnd.uniform(0, 0.035) for _ in range(48)]
        shell(A, 0.42, 0.54, 0.03, fur, rows=4, segs=48, keep=lambda z, th: front(th) > 0.62, flare=0.04, thick=0.03,  # noqa: F821
              hem=lambda th: jag[int(th / TAU * 48) % 48])
        for k in range(24):
            th = 0.66 + (TAU - 1.32) * k / 23
            ellipsoid(A.bm, surface(0.535, th, 0.05)[0], (0.045, 0.045, 0.032), segs=8, rings=5, mat_index=fur)  # noqa: F821
        for s in (-1, 1):
            ellipsoid(A.bm, surface(0.5, (0.66 * s) % TAU, 0.065)[0], (0.03, 0.014, 0.03), segs=10, rings=6, mat_index=A.m("PS_Gold"))  # noqa: F821
        shell(A, 0.17, 0.21, 0.025, A.m("PS_Brown"), rows=1, segs=40, thick=0.008)  # noqa: F821
        box(A.bm, surface(0.19, 0.0, 0.035)[0], (0.05, 0.014, 0.045), mat_index=A.m("PS_Gold"))  # noqa: F821

    @acc("ACC_VikingShield", "wing.L")
    def _(A):
        tip = wing_point(1, 0.18, 0.03, -0.04)  # noqa: F821
        mk = A.mark()
        wood, red = A.m("PS_Wood"), A.m("PS_HeroRed")
        cylinder(A.bm, (0, 0, 0), 0.15, 0.15, 0.02, segs=28, mat_index=wood, matrix=rot(90, 0, 0))  # noqa: F821
        for k in (0, 2):
            a0 = math.pi / 4 + k * math.pi / 2
            pts = [(0.0, 0.0)] + [(math.cos(a0 + math.pi / 2 * i / 6) * 0.135, math.sin(a0 + math.pi / 2 * i / 6) * 0.135) for i in range(7)]
            flat_shape(A, pts, 0.004, red, Matrix.Translation((0, -0.011, 0)))  # noqa: F821
        ring = [(math.cos(a) * 0.15, 0.0, math.sin(a) * 0.15) for a in (TAU * k / 28 for k in range(29))]
        tube(A, ring, 0.012, A.m("PS_DarkSteel"), segs=6, caps=False)  # noqa: F821
        ellipsoid(A.bm, (0, -0.012, 0), (0.045, 0.03, 0.045), segs=12, rings=8, mat_index=A.m("PS_Steel"))  # noqa: F821
        place(A, mk, Matrix.Translation(tip + Vector((0.07, -0.02, 0))) @ rot(0, 0, 55))  # noqa: F821

    @acc("ACC_VikingAxe", "wing.R", smooth=False)
    def _(A):
        tip = wing_point(-1, 0.27, 0, -0.02)  # noqa: F821
        mk = A.mark()
        cylinder(A.bm, (0, 0, 0.05), 0.012, 0.012, 0.36, segs=8, mat_index=A.m("PS_Wood"))  # noqa: F821
        for z in (-0.06, -0.03):
            cylinder(A.bm, (0, 0, z), 0.016, 0.016, 0.02, segs=8, mat_index=A.m("PS_Leather"))  # noqa: F821
        blade = [(0.0, 0.16), (-0.06, 0.13), (-0.1, 0.1), (-0.115, 0.17), (-0.11, 0.25), (-0.08, 0.28), (-0.05, 0.24), (0.0, 0.22)]
        flat_shape(A, blade, 0.012, A.m("PS_Steel"), Matrix.Identity(4))  # noqa: F821
        place(A, mk, Matrix.Translation(tip) @ rot(0, -15, 0))  # noqa: F821

    # ------------------------------------------------------------------ pilot
    @acc("ACC_AviatorCap", "head")
    def _(A):
        lea = A.m("PS_BomberBrown")

        def keep(z, th):
            if front(th) < 0.92 and z < 0.73:
                return False  # open face
            return not (z < 0.67 and side_of(th) > 0.42)  # only the ear flaps hang down

        shell(A, 0.55, 0.834, 0.018, lea, rows=11, segs=40, keep=keep, thick=0.01)  # noqa: F821
        ellipsoid(A.bm, (0, 0, TOP + 0.008), (0.07, 0.07, 0.026), segs=12, rings=6, mat_index=lea)  # noqa: F821
        fl = A.m("PS_Fleece")
        shell(A, 0.715, 0.74, 0.03, fl, rows=1, segs=40, keep=lambda z, th: front(th) < 1.0, thick=0.012)  # noqa: F821
        for s in (-1, 1):  # chin straps hanging loose
            p = surface(0.56, (math.pi / 2 * s) % TAU, 0.03)[0]  # noqa: F821
            tube(A, [p, p + Vector((0, -0.02, -0.05)), p + Vector((-s * 0.01, -0.05, -0.09))], 0.009, lea, segs=6, flat=2.0)  # noqa: F821
            ellipsoid(A.bm, p + Vector((-s * 0.01, -0.05, -0.09)), (0.014, 0.014, 0.014), segs=6, rings=4, mat_index=A.m("PS_Gold"))  # noqa: F821

    @acc("ACC_AviatorGoggles", "head")
    def _(A):
        shell(A, 0.752, 0.78, 0.034, A.m("PS_Rubber"), rows=1, segs=40, thick=0.006)  # noqa: F821
        for s in (-1, 1):
            p, n = surface(0.775, (0.36 * s) % TAU, 0.045)  # noqa: F821
            q = Vector((0, -1, 0)).rotation_difference(n).to_matrix().to_4x4() @ rot(-30, 0, 0)  # noqa: F821
            cylinder(A.bm, p, 0.055, 0.05, 0.036, segs=16, mat_index=A.m("PS_Gold"), matrix=q @ rot(90, 0, 0))  # noqa: F821
            cylinder(A.bm, p + n * 0.019, 0.045, 0.045, 0.006, segs=16, mat_index=A.m("PS_Lens"), matrix=q @ rot(90, 0, 0))  # noqa: F821
        tube(A, [surface(0.775, 0.2, 0.06)[0], surface(0.778, 0.0, 0.064)[0], surface(0.775, TAU - 0.2, 0.06)[0]], 0.009,  # noqa: F821
             A.m("PS_Gold"), segs=6)

    @acc("ACC_PilotScarf", "chest")
    def _(A):
        w = A.m("PS_LabWhite")
        shell(A, 0.49, 0.545, 0.032, w, rows=2, segs=40, thick=0.014)  # noqa: F821
        p = surface(0.5, 0.55, 0.055)[0]  # noqa: F821
        ellipsoid(A.bm, p, (0.026, 0.02, 0.024), segs=10, rings=6, mat_index=w)  # noqa: F821
        tail = [p + Vector((0.09 * t + 0.03 * math.sin(t * 6), 0.33 * t, -0.07 * t + 0.03 * math.sin(t * 9))) for t in (k / 10 for k in range(11))]
        tube(A, tail, lambda t: 0.028 * (1 - 0.3 * t), w, segs=8, flat=0.3, twist_up=(0, 0, 1))  # noqa: F821

    @acc("ACC_BomberJacket", "body")
    def _(A):
        lea = A.m("PS_BomberBrown")

        def keep(z, th):
            return front(th) > 0.12 + max(0.0, z - 0.4) * 1.6

        shell(A, 0.16, 0.52, 0.024, lea, rows=11, segs=48, keep=keep)  # noqa: F821
        shell(A, 0.15, 0.19, 0.03, A.m("PS_Knit"), rows=1, segs=48, keep=keep, thick=0.01)  # noqa: F821
        fl = A.m("PS_Fleece")
        shell(A, 0.47, 0.545, 0.04, fl, rows=2, segs=40, keep=lambda z, th: front(th) > 0.62, flare=0.01, thick=0.018)  # noqa: F821
        for s in (-1, 1):
            sleeve(A, s, 0.0, 0.22, lea, pad=0.017, flare=0.008)  # noqa: F821
            sleeve(A, s, 0.19, 0.22, A.m("PS_Knit"), pad=0.024, rings=2)  # noqa: F821
        m = on_surface(0.38, 0.62, 0.03)
        wing = [(0.0, 0.012), (0.07, 0.03), (0.06, 0.012), (0.075, 0.004), (0.05, -0.004), (0.0, -0.012),
                (-0.05, -0.004), (-0.075, 0.004), (-0.06, 0.012), (-0.07, 0.03)]
        flat_shape(A, wing, 0.008, A.m("PS_Gold"), m)  # noqa: F821
        ellipsoid(A.bm, m @ Vector((0, -0.006, 0)), (0.016, 0.008, 0.016), segs=8, rings=5, mat_index=A.m("PS_HeroRed"))  # noqa: F821

    # ------------------------------------------------------------------ sumo
    @acc("ACC_Mawashi", "body")
    def _(A):
        belt = A.m("PS_Mawashi")
        shell(A, 0.05, 0.2, 0.028, belt, rows=4, segs=48, thick=0.022)  # noqa: F821
        shell(A, 0.115, 0.14, 0.052, belt, rows=1, segs=48, thick=0.01)  # noqa: F821 the folded band
        for k in range(-4, 5):  # sagari: stiff cords hanging at the front
            p = surface(0.08, (k * 0.12) % TAU, 0.06)[0]  # noqa: F821
            cylinder(A.bm, p + Vector((0, -0.005, -0.03)), 0.009, 0.007, 0.075, segs=6, mat_index=belt)  # noqa: F821
        p = surface(0.16, math.pi, 0.06)[0]  # noqa: F821 the knot at the back
        box(A.bm, p, (0.12, 0.05, 0.09), mat_index=belt)  # noqa: F821
        box(A.bm, p + Vector((0, 0.02, -0.08)), (0.07, 0.03, 0.12), mat_index=belt)  # noqa: F821
        # the champion's rope with paper zigzags hanging from it
        wht = A.m("PS_LabWhite")
        ring = [surface(0.215, TAU * i / 40, 0.06)[0] for i in range(41)]  # noqa: F821
        for k in range(2):  # two twisted strands
            tw = [p0 + Vector((0, 0, 0.012 * math.sin(i * 1.4 + k * math.pi))) for i, p0 in enumerate(ring)]
            tube(A, tw, 0.024, wht, segs=8, caps=False)  # noqa: F821
        zig = [(-0.02, 0.0), (0.02, 0.0), (0.02, -0.03), (0.035, -0.03), (0.035, -0.065), (0.05, -0.065), (0.05, -0.1),
               (0.01, -0.1), (0.01, -0.07), (-0.005, -0.07), (-0.005, -0.035), (-0.02, -0.035)]
        for th in (-0.55, 0.0, 0.55):
            flat_shape(A, zig, 0.004, wht, on_surface(0.19, th % TAU, 0.08))  # noqa: F821

    @acc("ACC_Topknot", "head")
    def _(A):
        blk = A.m("PS_Black")

        def hem(th):
            return 0.03 * max(0.0, 1 - front(th) / 0.4)

        shell(A, 0.74, 0.834, 0.006, blk, rows=8, segs=40, hem=hem, thick=0.004)  # noqa: F821
        ellipsoid(A.bm, (0, 0.0, TOP + 0.004), (0.06, 0.06, 0.02), segs=12, rings=6, mat_index=blk)  # noqa: F821
        # the folded topknot lying forward over the crown
        pts = [(0, 0.06, TOP + 0.01), (0, 0.02, TOP + 0.05), (0, -0.04, TOP + 0.06), (0, -0.08, TOP + 0.045)]
        tube(A, pts, lambda t: 0.03 - 0.008 * t, blk, segs=10, flat=1.3)  # noqa: F821
        cylinder(A.bm, (0, 0.03, TOP + 0.038), 0.032, 0.032, 0.016, segs=12, mat_index=A.m("PS_LabWhite"), matrix=rot(-45, 0, 0))  # noqa: F821

    # ------------------------------------------------------------------ rainbow
    @acc("ACC_RainbowArc", "head")
    def _(A):
        cols = ("PS_RbRed", "PS_RbOrange", "PS_RbYellow", "PS_RbGreen", "PS_RbBlue", "PS_RbViolet")
        c = Vector((0, 0.03, TOP - 0.07))
        for k, mat in enumerate(cols):
            r = 0.27 - k * 0.021
            pts = [c + Vector((math.cos(a) * r, 0, math.sin(a) * r)) for a in (math.pi * i / 20 for i in range(21))]
            tube(A, pts, 0.022, A.m(mat), segs=8, flat=0.5, twist_up=(0, 1, 0))  # noqa: F821
        rnd = random.Random(71)
        for s in (-1, 1):  # a fluffy cloud at each end
            base = c + Vector((s * 0.215, 0, 0.0))
            for k in range(6):
                off = Vector((rnd.uniform(-0.06, 0.06), rnd.uniform(-0.04, 0.04), rnd.uniform(-0.02, 0.03)))
                rr = rnd.uniform(0.04, 0.06)
                ellipsoid(A.bm, base + off, (rr, rr, rr * 0.85), segs=10, rings=6, mat_index=A.m("PS_Cloud"))  # noqa: F821

    # ------------------------------------------------------------------ galaxy
    @acc("ACC_GalaxyRing", "chest", smooth=False)
    def _(A):
        bm = A.bm
        mk = A.mark()
        segs = 48
        ring_mat = A.m("PS_RingGlow")
        for (r0, r1) in ((0.44, 0.5), (0.515, 0.56)):
            inner = [bm.verts.new((math.cos(a) * r0, math.sin(a) * r0, 0)) for a in (TAU * k / segs for k in range(segs))]
            outer = [bm.verts.new((math.cos(a) * r1, math.sin(a) * r1, 0)) for a in (TAU * k / segs for k in range(segs))]
            faces = []
            for i in range(segs):
                f = bm.faces.new((inner[i], outer[i], outer[(i + 1) % segs], inner[(i + 1) % segs]))
                f.material_index = ring_mat
                faces.append(f)
            bmesh.ops.solidify(bm, geom=faces, thickness=0.008)
        for (a, r, rad, mat) in ((0.6, 0.47, 0.045, "PS_Moon"), (2.9, 0.54, 0.032, "PS_PlanetPink"), (4.6, 0.47, 0.026, "PS_Star")):
            ellipsoid(bm, (math.cos(a) * r, math.sin(a) * r, 0.0), (rad, rad, rad), segs=12, rings=8, mat_index=A.m(mat))  # noqa: F821
        place(A, mk, Matrix.Translation((0, 0.02, 0.36)) @ rot(16, -10, 0))  # noqa: F821

    # ------------------------------------------------------------------ diamond
    @acc("ACC_Diamonds", "body", smooth=False)
    def _(A):
        dia = A.m("PS_Diamond")
        rnd = random.Random(81)
        # a crown of gems on the head
        for k in range(5):
            a = (k - 2) * 0.32
            base = Vector((math.sin(a) * 0.08, -math.cos(a) * 0.05 + 0.02, TOP - 0.01))
            d = Vector((math.sin(a) * 0.5, -0.15, 1.0))
            _gem(A, base + d.normalized() * 0.07, d, 0.16 - abs(k - 2) * 0.025, 0.045 - abs(k - 2) * 0.005, dia, segs=6)
        for (z, th, n) in ((0.52, math.pi / 2, 3), (0.52, -math.pi / 2, 3), (0.44, math.pi, 4), (0.26, math.pi + 0.6, 2), (0.3, math.pi - 0.7, 2)):
            base, nrm = surface(z, th % TAU, 0.0)  # noqa: F821
            for k in range(n):
                d = (nrm + Vector((rnd.uniform(-0.4, 0.4), rnd.uniform(-0.4, 0.4), rnd.uniform(0.2, 0.6)))).normalized()
                ln = rnd.uniform(0.08, 0.13)
                b = base + Vector((rnd.uniform(-0.03, 0.03), rnd.uniform(-0.03, 0.03), rnd.uniform(-0.02, 0.02)))
                _gem(A, b + d * ln * 0.55, d, ln, rnd.uniform(0.022, 0.032), dia, segs=6)

    # ------------------------------------------------------------------ thunder
    BOLT = [(-0.02, 0.12), (0.045, 0.12), (0.012, 0.04), (0.05, 0.04), (-0.035, -0.11), (-0.006, -0.012), (-0.045, -0.012)]

    @acc("ACC_ThunderCloud", "head")
    def _(A):
        cloud = A.m("PS_StormCloud")
        rnd = random.Random(91)
        c = Vector((0.0, 0.03, TOP + 0.2))
        for k in range(9):
            off = Vector((rnd.uniform(-0.13, 0.13), rnd.uniform(-0.06, 0.06), rnd.uniform(-0.02, 0.03)))
            rr = rnd.uniform(0.05, 0.075) * (1.15 - abs(off.x) * 2)
            ellipsoid(A.bm, c + off, (rr, rr, rr * 0.8), segs=10, rings=6, mat_index=cloud)  # noqa: F821
        bolt = A.m("PS_Bolt")
        for (x, ang, sc) in ((-0.07, 15, 0.55), (0.06, -10, 0.45)):
            flat_shape(A, [(px * sc, pz * sc) for px, pz in BOLT], 0.01, bolt,  # noqa: F821
                       Matrix.Translation(c + Vector((x, -0.04, -0.09))) @ rot(0, ang, 0))  # noqa: F821

    @acc("ACC_ThunderBolts", "head")
    def _(A):
        bolt = A.m("PS_Bolt")
        for s in (-1, 1):  # lightning bolts sticking up like ears
            p, n = surface(0.76, (math.pi / 2 * s) % TAU, 0.0)  # noqa: F821
            m = Matrix.Translation(p + Vector((-s * 0.02, -0.03, 0.1))) @ rot(0, 22 * s, 0)  # noqa: F821
            flat_shape(A, [(px * 0.9 * s, pz * 0.9) for px, pz in BOLT][::s], 0.018, bolt, m)  # noqa: F821
        mk = A.mark()  # and one on the chest
        flat_shape(A, [(px * 0.8, pz * 0.8) for px, pz in BOLT], 0.012, bolt, on_surface(0.33, 0.0, 0.012))  # noqa: F821
        A.bind(A.since(mk), "chest")

    # ------------------------------------------------------------------ phoenix
    @acc("ACC_PhoenixWings", "chest")
    def _(A):
        for s in (-1, 1):
            root = Vector((s * 0.09, 0.26, 0.47))
            for k, a in enumerate((-15, 5, 25, 45, 65)):
                ar = math.radians(a)
                d = Vector((s * math.cos(ar), 0.45, math.sin(ar) + 0.25)).normalized()
                ln = 0.34 + 0.06 * math.sin(k / 4 * math.pi)
                m = Matrix.Translation(root) @ _aim(d)
                flat_shape(A, _feather(0.075, ln), 0.008, A.m("PS_FlameRed"), m)  # noqa: F821
                flat_shape(A, _feather(0.045, ln * 0.78), 0.016, A.m("PS_Flame"), m @ Matrix.Translation((0, 0, 0.03)))  # noqa: F821
                flat_shape(A, _feather(0.02, ln * 0.5), 0.022, A.m("PS_FlameCore"), m @ Matrix.Translation((0, 0, 0.05)))  # noqa: F821

    @acc("ACC_PhoenixCrest", "head")
    def _(A):
        mats = ("PS_FlameRed", "PS_Flame", "PS_FlameCore", "PS_Flame", "PS_FlameRed")
        for k, mat in enumerate(mats):
            x = (k - 2) * 0.035
            h = 0.2 - abs(k - 2) * 0.04
            base = Vector((x, 0.0 + abs(k - 2) * 0.02, TOP - 0.03))
            pts = [base + Vector((x * 0.8 * t, 0.12 * t * t, h * t - 0.03 * t * t)) for t in (i / 7 for i in range(8))]
            tube(A, pts, lambda t: 0.034 * (1 - t) ** 0.8 + 0.003, A.m(mat), segs=8)  # noqa: F821

    @acc("ACC_PhoenixTail", "tail")
    def _(A):
        for k in range(5):
            a = (k - 2) * 0.28
            pts = []
            for i in range(9):
                t = i / 8
                pts.append(Vector((math.sin(a) * 0.5 * t, 0.22 + math.cos(a) * 0.5 * t, 0.1 - 0.08 * t + 0.07 * math.sin(t * math.pi))))
            mat = A.m("PS_FlameRed" if k % 2 == 0 else "PS_Flame")
            tube(A, pts, lambda t: 0.028 * (1 - 0.4 * t), mat, segs=8, flat=2.6, twist_up=(0, 0, 1))  # noqa: F821
            ellipsoid(A.bm, pts[-1], (0.04, 0.05, 0.016), segs=10, rings=6, mat_index=A.m("PS_FlameCore"))  # noqa: F821

    # ------------------------------------------------------------------ samurai
    @acc("ACC_Kabuto", "head")
    def _(A):
        blk, red, gold = A.m("PS_LacquerBlack"), A.m("PS_Lacquer"), A.m("PS_Gold")
        shell(A, 0.69, 0.834, 0.024, blk, rows=8, segs=40, thick=0.012)  # noqa: F821
        ellipsoid(A.bm, (0, 0, TOP + 0.014), (0.08, 0.08, 0.034), segs=14, rings=6, mat_index=blk)  # noqa: F821
        for k in range(16):  # ridges down the bowl
            th = TAU * k / 16
            pts = [surface(z, th, 0.038)[0] for z in (0.70, 0.75, 0.8)]  # noqa: F821
            tube(A, pts, 0.006, gold if k % 4 == 0 else blk, segs=5)  # noqa: F821
        ellipsoid(A.bm, (0, 0, TOP + 0.05), (0.025, 0.025, 0.012), segs=10, rings=4, mat_index=gold)  # noqa: F821
        # shikoro: tiered neck guard flaring round the back and sides
        for k in range(3):
            z1 = 0.7 - k * 0.05
            shell(A, z1 - 0.06, z1, 0.045 + k * 0.035, red, rows=2, segs=40, keep=lambda z, th: front(th) > 1.05,  # noqa: F821
                  flare=0.04, thick=0.01)
            shell(A, z1 - 0.062, z1 - 0.052, 0.05 + k * 0.035 + 0.04, gold, rows=1, segs=40,  # noqa: F821
                  keep=lambda z, th: front(th) > 1.05, thick=0.006)
        # fukigaeshi: the turned-back flaps at the temples
        for s in (-1, 1):
            m = on_surface(0.69, (1.05 * s) % TAU, 0.05) @ rot(0, 0, -40 * s)  # noqa: F821
            flat_shape(A, [(-0.05, 0.04), (0.05, 0.04), (0.06, -0.04), (-0.04, -0.05)], 0.012, red, m)  # noqa: F821
        # kuwagata: the great golden crescent on the brow
        m = on_surface(0.75, 0.0, 0.045) @ rot(-20, 0, 0)  # noqa: F821
        outer = [(math.cos(a) * 0.22, math.sin(a) * 0.22 + 0.22) for a in (math.radians(200 + 140 * i / 16) for i in range(17))]
        inner = [(math.cos(a) * 0.17, math.sin(a) * 0.17 + 0.25) for a in (math.radians(340 - 140 * i / 16) for i in range(17))]
        flat_shape(A, outer + inner, 0.01, gold, m @ Matrix.Translation((0, 0, -0.02)))  # noqa: F821
        flat_shape(A, star_pts(8, 0.03, 0.02), 0.02, red, m)  # noqa: F821

    @acc("ACC_SamuraiArmor", "body")
    def _(A):
        red, blk, gold = A.m("PS_Lacquer"), A.m("PS_LacquerBlack"), A.m("PS_Gold")
        shell(A, 0.2, 0.5, 0.03, red, rows=10, segs=44, thick=0.012)  # noqa: F821
        for z in (0.26, 0.32, 0.38, 0.44):
            shell(A, z, z + 0.008, 0.044, gold, rows=1, segs=44, thick=0.003)  # noqa: F821
        shell(A, 0.48, 0.52, 0.045, blk, rows=1, segs=40, thick=0.01)  # noqa: F821
        # kusazuri: a skirt of hanging plates
        for k in range(8):
            c = TAU * k / 8
            shell(A, 0.07, 0.2, 0.045, red, rows=3, segs=6, th0=c - 0.32, th1=c + 0.32, closed=False, flare=0.05, thick=0.01)  # noqa: F821
            shell(A, 0.1, 0.108, 0.058, gold, rows=1, segs=6, th0=c - 0.32, th1=c + 0.32, closed=False, flare=0.03, thick=0.003)  # noqa: F821
        shell(A, 0.19, 0.225, 0.04, A.m("PS_Purple"), rows=1, segs=40, thick=0.01)  # noqa: F821 the sash
        for s in (-1, 1):  # sode: big square shoulder plates
            mk = A.mark()
            for k in range(3):
                box(A.bm, (s * 0.07, 0.0, -0.02 - k * 0.05), (0.022, 0.2, 0.05), mat_index=red)  # noqa: F821
                box(A.bm, (s * 0.075, 0.0, -0.045 - k * 0.05), (0.024, 0.202, 0.008), mat_index=gold)  # noqa: F821
            place(A, mk, wing_matrix(s))  # noqa: F821
            A.bind(A.since(mk), f"wing.{'L' if s > 0 else 'R'}")

    @acc("ACC_Katana", "wing.R", smooth=False)
    def _(A):
        tip = wing_point(-1, 0.27, 0, -0.02)  # noqa: F821
        mk = A.mark()
        edge, back = [], []
        for i in range(13):
            t = i / 12
            z = 0.02 + 0.4 * t
            x = 0.035 * t * t
            w = 0.018 * (1 - 0.3 * t)
            edge.append((x + w, z))
            back.append((x - w * 0.6, z))
        edge[-1] = (edge[-1][0] - 0.02, edge[-1][1] + 0.01)
        flat_shape(A, edge + back[::-1], 0.006, A.m("PS_Blade"), Matrix.Identity(4))  # noqa: F821
        cylinder(A.bm, (0, 0, 0.01), 0.04, 0.04, 0.012, segs=14, mat_index=A.m("PS_Gold"))  # noqa: F821 tsuba
        cylinder(A.bm, (0, 0, -0.065), 0.015, 0.016, 0.14, segs=8, mat_index=A.m("PS_LacquerBlack"))  # noqa: F821
        for k in range(5):
            ellipsoid(A.bm, (0, -0.012, -0.11 + k * 0.024), (0.008, 0.006, 0.008), segs=6, rings=4, mat_index=A.m("PS_LabWhite"))  # noqa: F821
        place(A, mk, Matrix.Translation(tip) @ rot(0, -20, 0))  # noqa: F821

    # ------------------------------------------------------------------ cyberpunk
    @acc("ACC_NeonVisor", "head")
    def _(A):
        shell(A, EYE_Z - 0.05, EYE_Z + 0.05, 0.058, A.m("PS_Visor"), rows=3, segs=56,  # noqa: F821
              keep=lambda z, th: front(th) < 1.25, thick=0.006)
        for z in (EYE_Z - 0.056, EYE_Z + 0.05):  # noqa: F821
            shell(A, z, z + 0.008, 0.06, A.m("PS_DarkSteel"), rows=1, segs=56, keep=lambda zz, th: front(th) < 1.3, thick=0.006)  # noqa: F821
        shell(A, EYE_Z - 0.012, EYE_Z + 0.012, 0.012, A.m("PS_Black"), rows=1, segs=40, keep=lambda z, th: front(th) > 1.2,  # noqa: F821
              thick=0.006)
        for s in (-1, 1):
            p, n = surface(EYE_Z, (math.pi / 2 * s) % TAU, 0.0)  # noqa: F821
            q = Vector((0, 0, 1)).rotation_difference(n).to_matrix().to_4x4()
            cylinder(A.bm, p + n * 0.03, 0.05, 0.045, 0.03, segs=14, mat_index=A.m("PS_DarkSteel"), matrix=q)  # noqa: F821
            cylinder(A.bm, p + n * 0.047, 0.035, 0.035, 0.006, segs=14, mat_index=A.m("PS_NeonPink"), matrix=q)  # noqa: F821

    @acc("ACC_CyberMohawk", "head")
    def _(A):
        for k in range(9):
            t = k / 8
            ang = -0.2 + t * 2.6  # from the brow over the top to the back
            z = 0.62 + 0.21 * math.sin(min(ang, math.pi / 2)) if ang < math.pi / 2 else TOP - 0.1 * (ang - math.pi / 2) ** 2
            y = -0.17 * math.cos(ang) if ang < math.pi / 2 else 0.17 * math.sin(ang - math.pi / 2) * 1.2
            p = Vector((0, y * 0.8, min(z, TOP - 0.01)))
            n = Vector((0, y * 1.5, 1.0)).normalized()
            h = 0.11 + 0.09 * math.sin(t * math.pi)
            cone(A, p, p + n * h, 0.036, A.m("PS_NeonPink" if k % 2 else "PS_GlowCyan"), segs=4)  # noqa: F821

    @acc("ACC_CyberJacket", "body")
    def _(A):
        lea = A.m("PS_Leather")

        def keep(z, th):
            return front(th) > 0.3 + max(0.0, z - 0.38) * 2.0

        shell(A, 0.24, 0.53, 0.024, lea, rows=10, segs=48, keep=keep)  # noqa: F821
        shell(A, 0.24, 0.255, 0.032, A.m("PS_NeonPink"), rows=1, segs=48, keep=keep, thick=0.004)  # noqa: F821
        for s in (-1, 1):
            edge = [surface(z, ((0.3 + max(0.0, z - 0.38) * 2.0) * s) % TAU, 0.032)[0] for z in (0.25, 0.32, 0.38, 0.44, 0.5)]  # noqa: F821
            tube(A, edge, 0.007, A.m("PS_GlowCyan"), segs=6)  # noqa: F821
            sleeve(A, s, 0.0, 0.2, lea, pad=0.016)  # noqa: F821
            sleeve(A, s, 0.17, 0.19, A.m("PS_NeonPink"), pad=0.021, rings=2)  # noqa: F821
        shell(A, 0.51, 0.6, 0.036, lea, rows=2, segs=40, keep=lambda z, th: front(th) > 0.7, flare=-0.02)  # noqa: F821
        shell(A, 0.595, 0.605, 0.03, A.m("PS_GlowCyan"), rows=1, segs=40, keep=lambda z, th: front(th) > 0.7, thick=0.004)  # noqa: F821

    # ------------------------------------------------------------------ mecha titan
    @acc("ACC_MechaHelmet", "head")
    def _(A):
        wht, blu = A.m("PS_MechaWhite"), A.m("PS_MechaBlue")

        def keep(z, th):
            return not (front(th) < 0.95 and z < 0.74)

        shell(A, 0.54, 0.834, 0.028, wht, rows=10, segs=40, keep=keep, thick=0.014)  # noqa: F821
        box(A.bm, (0, 0.02, TOP + 0.02), (0.05, 0.3, 0.06), mat_index=blu)  # noqa: F821 crest ridge
        m = on_surface(0.765, 0.0, 0.045) @ rot(-15, 0, 0)  # noqa: F821
        vfin = [(0.0, -0.02), (0.2, 0.13), (0.2, 0.16), (0.0, 0.03), (-0.2, 0.16), (-0.2, 0.13)]
        flat_shape(A, vfin, 0.012, A.m("PS_Yellow"), m)  # noqa: F821
        ellipsoid(A.bm, m @ Vector((0, -0.01, 0.0)), (0.028, 0.016, 0.028), segs=10, rings=6, mat_index=A.m("PS_GlowRed"))  # noqa: F821
        # chin guard
        shell(A, 0.54, 0.6, 0.036, blu, rows=2, segs=40, keep=lambda z, th: 0.95 < front(th) < 1.8, thick=0.012)  # noqa: F821

    @acc("ACC_MechaArmor", "body")
    def _(A):
        wht, blu, gun = A.m("PS_MechaWhite"), A.m("PS_MechaBlue"), A.m("PS_Gunmetal")
        shell(A, 0.26, 0.52, 0.045, blu, rows=8, segs=44, thick=0.02)  # noqa: F821
        m = on_surface(0.39, 0.0, 0.06)
        box(A.bm, m @ Vector((0, 0, 0.0)), (0.22, 0.03, 0.18), mat_index=wht, matrix=m.to_3x3().to_4x4())  # noqa: F821
        for k in range(3):
            box(A.bm, m @ Vector((0, -0.02, -0.05 + k * 0.035)), (0.14, 0.015, 0.014), mat_index=A.m("PS_Yellow"), matrix=m.to_3x3().to_4x4())  # noqa: F821
        ellipsoid(A.bm, m @ Vector((0, -0.02, 0.06)), (0.035, 0.012, 0.035), segs=12, rings=6, mat_index=A.m("PS_GlowCyan"))  # noqa: F821
        shell(A, 0.14, 0.26, 0.04, gun, rows=3, segs=44, thick=0.012)  # noqa: F821 waist
        for s in (-1, 1):  # huge square shoulders and big boots
            mk = A.mark()
            box(A.bm, (0, 0, 0), (0.17, 0.24, 0.12), mat_index=wht)  # noqa: F821
            box(A.bm, (0, 0, 0.068), (0.18, 0.25, 0.022), mat_index=blu)  # noqa: F821
            box(A.bm, (s * 0.087, 0, 0.0), (0.012, 0.13, 0.05), mat_index=A.m("PS_Yellow"))  # noqa: F821
            place(A, mk, Matrix.Translation((s * 0.29, 0.02, 0.535)) @ rot(0, 22 * s, 0))  # noqa: F821
            A.bind(A.since(mk), "chest")
            shoe(A, s, blu, sole_mi=gun, h=0.06, toe=0.01)  # noqa: F821

    @acc("ACC_MechaCannons", "chest", smooth=False)
    def _(A):
        wht, gun = A.m("PS_MechaWhite"), A.m("PS_Gunmetal")
        box(A.bm, (0, 0.3, 0.42), (0.26, 0.1, 0.22), mat_index=wht)  # noqa: F821 backpack
        for s in (-1, 1):
            cylinder(A.bm, (s * 0.08, 0.36, 0.3), 0.04, 0.05, 0.06, segs=12, mat_index=gun)  # noqa: F821 thrusters
            cylinder(A.bm, (s * 0.08, 0.36, 0.265), 0.032, 0.032, 0.008, segs=12, mat_index=A.m("PS_GlowCyan"))  # noqa: F821
            x, z = s * 0.3, 0.71
            box(A.bm, (x, 0.22, z), (0.08, 0.14, 0.08), mat_index=wht)  # noqa: F821
            tube(A, [(s * 0.1, 0.34, 0.52), (s * 0.2, 0.3, 0.64), (x, 0.24, z - 0.03)], 0.025, gun, segs=8)  # noqa: F821
            cylinder(A.bm, (x, 0.0, z + 0.01), 0.042, 0.036, 0.42, segs=14, mat_index=gun, matrix=rot(90, 0, 0))  # noqa: F821
            cylinder(A.bm, (x, -0.21, z + 0.01), 0.052, 0.052, 0.05, segs=12, mat_index=A.m("PS_MechaBlue"), matrix=rot(90, 0, 0))  # noqa: F821
            cylinder(A.bm, (x, -0.237, z + 0.01), 0.028, 0.028, 0.006, segs=12, mat_index=A.m("PS_GlowCyan"), matrix=rot(90, 0, 0))  # noqa: F821

    # ------------------------------------------------------------------ royal emperor
    @acc("ACC_EmperorCrown", "head")
    def _(A):
        gold = A.m("PS_Gold")
        mk = A.mark()
        zb = TOP - 0.06
        prof = [(zb, 0.2), (zb + 0.04, 0.205), (zb + 0.09, 0.215), (zb + 0.1, 0.0)]
        lathe(A.bm, prof, segs=32, mat_fn=lambda z, th, n: gold)  # noqa: F821
        ellipsoid(A.bm, (0, 0, zb + 0.1), (0.19, 0.19, 0.12), segs=20, rings=10, mat_index=A.m("PS_Velvet"))  # noqa: F821
        for k in range(8):
            th = TAU * k / 8
            out = Vector((math.sin(th), -math.cos(th), 0))
            p = out * 0.212 + Vector((0, 0, zb + 0.09))
            pts = [(-0.06, 0.0), (0.06, 0.0), (0.0, 0.13)] if k % 2 == 0 else [(-0.04, 0.0), (0.04, 0.0), (0.0, 0.08)]
            flat_shape(A, pts, 0.014, gold, Matrix.Translation(p) @ rot(0, 0, math.degrees(th)) @ rot(-8, 0, 0))  # noqa: F821
            tipz = 0.13 if k % 2 == 0 else 0.08
            ellipsoid(A.bm, p + out * 0.01 + Vector((0, 0, tipz + 0.012)), (0.016, 0.016, 0.016), segs=8, rings=6,  # noqa: F821
                      mat_index=A.m("PS_LabWhite"))
            gem = ("PS_Gem", "PS_HeroBlue", "PS_Green", "PS_HeroBlue")[k % 4]
            ellipsoid(A.bm, out * 0.215 + Vector((0, 0, zb + 0.045)), (0.024, 0.012, 0.024), segs=10, rings=6,  # noqa: F821
                      mat_index=A.m(gem), matrix=rot(0, 0, math.degrees(th)))  # noqa: F821
        for k in range(4):  # arches meeting over the top
            th = TAU * k / 4 + math.pi / 4
            pts = [Vector((math.sin(th) * 0.205 * (1 - t ** 2), -math.cos(th) * 0.205 * (1 - t ** 2), zb + 0.09 + 0.15 * math.sin(t * math.pi / 2)))
                   for t in (i / 8 for i in range(9))]
            tube(A, pts, 0.014, gold, segs=8)  # noqa: F821
        ellipsoid(A.bm, (0, 0, zb + 0.28), (0.04, 0.04, 0.04), segs=14, rings=10, mat_index=gold)  # noqa: F821
        box(A.bm, (0, 0, zb + 0.35), (0.016, 0.016, 0.08), mat_index=gold)  # noqa: F821
        box(A.bm, (0, 0, zb + 0.36), (0.055, 0.016, 0.016), mat_index=gold)  # noqa: F821
        # ermine band
        ring = [Vector((math.sin(a) * 0.205, -math.cos(a) * 0.205, zb + 0.005)) for a in (TAU * i / 32 for i in range(33))]
        tube(A, ring, 0.026, A.m("PS_Fur"), segs=8, caps=False)  # noqa: F821
        for k in range(10):
            a = TAU * k / 10
            ellipsoid(A.bm, (math.sin(a) * 0.232, -math.cos(a) * 0.232, zb + 0.005), (0.008, 0.008, 0.012), segs=6, rings=4,  # noqa: F821
                      mat_index=A.m("PS_Black"))
        hat_tilt(A, mk, -6, 6, 0)

    @acc("ACC_EmperorRobe", "body")
    def _(A):
        gold, fur = A.m("PS_GoldCloth"), A.m("PS_Fur")

        def keep(z, th):
            return front(th) > 0.1 + max(0.0, z - 0.3) * 0.9

        shell(A, 0.03, 0.5, 0.024, gold, rows=12, segs=48, keep=keep, flare=0.07)  # noqa: F821
        shell(A, 0.03, 0.06, 0.098, fur, rows=1, segs=48, keep=keep, thick=0.012)  # noqa: F821
        for s in (-1, 1):
            sleeve(A, s, 0.0, 0.22, gold, pad=0.016, flare=0.04, thick=0.005)  # noqa: F821
            sleeve(A, s, 0.19, 0.23, fur, pad=0.05, rings=2, thick=0.008)  # noqa: F821
        # ermine cape over the shoulders
        shell(A, 0.4, 0.56, 0.04, fur, rows=4, segs=48, flare=0.05, thick=0.022, keep=lambda z, th: front(th) > 0.32)  # noqa: F821
        rnd = random.Random(101)
        for k in range(26):
            th = rnd.uniform(0.45, TAU - 0.45)
            ellipsoid(A.bm, surface(rnd.uniform(0.42, 0.54), th, 0.07)[0], (0.008, 0.008, 0.013), segs=6, rings=4,  # noqa: F821
                      mat_index=A.m("PS_Black"))
        ellipsoid(A.bm, surface(0.52, 0.0, 0.05)[0], (0.032, 0.014, 0.032), segs=10, rings=6, mat_index=A.m("PS_Gem"))  # noqa: F821
        # a long velvet train spilling out behind
        bm = A.bm
        rows, segs = 12, 18
        grid = []
        for j in range(rows + 1):
            t = j / rows
            z = max(0.012, 0.52 - 0.6 * t)
            span = math.radians(75 + 40 * t)
            row = []
            for i in range(segs + 1):
                th = math.pi - span + 2 * span * i / segs
                p, n = surface(max(0.05, min(0.52, z)), th % TAU, 0.05 + 0.08 * t * t)  # noqa: F821
                p.z = z
                p.y += 0.2 * max(0.0, t - 0.6) / 0.4 + 0.03 * t
                row.append(bm.verts.new(p))
            grid.append(row)
        faces = []
        for j in range(rows):
            for i in range(segs):
                f = bm.faces.new((grid[j][i], grid[j + 1][i], grid[j + 1][i + 1], grid[j][i + 1]))
                f.material_index = A.m("PS_Velvet")
                faces.append(f)
        bmesh.ops.solidify(bm, geom=faces, thickness=0.01)

    @acc("ACC_Sceptre", "wing.R", smooth=False)
    def _(A):
        gold = A.m("PS_Gold")
        tip = wing_point(-1, 0.27, 0, -0.02)  # noqa: F821
        mk = A.mark()
        cylinder(A.bm, (0, 0, 0.08), 0.012, 0.014, 0.4, segs=8, mat_index=gold)  # noqa: F821
        for z in (-0.1, 0.0, 0.2):
            ellipsoid(A.bm, (0, 0, z), (0.022, 0.022, 0.014), segs=8, rings=5, mat_index=gold)  # noqa: F821
        ellipsoid(A.bm, (0, 0, 0.3), (0.038, 0.038, 0.03), segs=12, rings=8, mat_index=gold)  # noqa: F821
        for k in range(4):
            a = TAU * k / 4
            tube(A, [(0, 0, 0.3), (math.cos(a) * 0.05, math.sin(a) * 0.05, 0.34), (math.cos(a) * 0.03, math.sin(a) * 0.03, 0.39)],
                 0.007, gold, segs=6)  # noqa: F821
        _gem(A, (0, 0, 0.385), (0, 0, 1), 0.06, 0.03, A.m("PS_Gem"), segs=8)
        place(A, mk, Matrix.Translation(tip) @ rot(0, -12, 0))  # noqa: F821
        # the orb in the other flipper
        mk = A.mark()
        tipl = wing_point(1, 0.27, 0, -0.03)  # noqa: F821
        c = tipl + Vector((0.05, -0.03, 0.01))
        ellipsoid(A.bm, c, (0.055, 0.055, 0.055), segs=16, rings=10, mat_index=gold)  # noqa: F821
        ring = [c + Vector((math.cos(a) * 0.057, math.sin(a) * 0.057, 0)) for a in (TAU * i / 20 for i in range(21))]
        tube(A, ring, 0.007, A.m("PS_Gem"), segs=5, caps=False)  # noqa: F821
        box(A.bm, c + Vector((0, 0, 0.075)), (0.012, 0.012, 0.045), mat_index=gold)  # noqa: F821
        box(A.bm, c + Vector((0, 0, 0.08)), (0.035, 0.012, 0.012), mat_index=gold)  # noqa: F821
        A.bind(A.since(mk), "wing.L")

    # ------------------------------------------------------------------ grim reaper
    @acc("ACC_ReaperRobe", "body")
    def _(A):
        robe = A.m("PS_Robe")
        rnd = random.Random(111)
        jag = [rnd.uniform(0.0, 0.05) for _ in range(48)]
        shell(A, 0.03, 0.53, 0.028, robe, rows=12, segs=48, flare=0.09, thick=0.012,  # noqa: F821
              keep=lambda z, th: front(th) > 0.05 + max(0.0, z - 0.42) * 2.4,
              hem=lambda th: -jag[int(th / TAU * 48) % 48])
        for s in (-1, 1):
            sleeve(A, s, 0.0, 0.25, robe, pad=0.018, flare=0.07, thick=0.008)  # noqa: F821
        shell(A, 0.2, 0.225, 0.04, A.m("PS_Rope"), rows=1, segs=40, thick=0.012)  # noqa: F821
        p = surface(0.21, 0.5, 0.05)[0]  # noqa: F821
        tube(A, [p, p + Vector((0.01, -0.01, -0.08)), p + Vector((0.02, -0.012, -0.15))], 0.01, A.m("PS_Rope"), segs=6)  # noqa: F821

    @acc("ACC_ReaperHood", "head")
    def _(A):
        robe = A.m("PS_Robe")

        def keep(z, th):
            d = front(th)
            return not ((d / 1.05) ** 2 + ((z - 0.63) / 0.15) ** 2 < 1)  # an oval opening for the face

        shell(A, 0.48, 0.834, 0.05, robe, rows=12, segs=44, keep=keep, thick=0.016, flare=0.02)  # noqa: F821
        ellipsoid(A.bm, (0, 0.03, TOP + 0.012), (0.15, 0.16, 0.05), segs=16, rings=6, mat_index=robe)  # noqa: F821
        cone(A, (0, 0.1, TOP + 0.01), (0, 0.26, TOP - 0.07), 0.09, robe, segs=12)  # noqa: F821 the peak, drooping back

    @acc("ACC_Scythe", "wing.R", smooth=False)
    def _(A):
        tip = wing_point(-1, 0.27, 0, -0.02)  # noqa: F821
        mk = A.mark()
        pts = [(0.008 * math.sin(k * 1.3), 0.0, -0.3 + k * 0.08) for k in range(11)]
        tube(A, pts, 0.014, A.m("PS_DarkWood"), segs=8)  # noqa: F821
        cylinder(A.bm, (0, 0, 0.5), 0.022, 0.022, 0.04, segs=8, mat_index=A.m("PS_DarkSteel"))  # noqa: F821
        outer = [(-math.sin(a) * 0.34, 0.5 + 0.18 * math.sin(a * 2) * 0.5 - (1 - math.cos(a)) * 0.12) for a in (i / 14 * 1.4 for i in range(15))]
        inner = [(-math.sin(a) * 0.27, 0.44 + 0.18 * math.sin(a * 2) * 0.5 - (1 - math.cos(a)) * 0.24) for a in (i / 14 * 1.4 for i in range(15))]
        blade = [(0.02, 0.53)] + outer[1:] + inner[1:-1][::-1] + [(0.02, 0.47)]
        flat_shape(A, blade, 0.008, A.m("PS_Blade"), Matrix.Identity(4))  # noqa: F821
        edge = [Vector((x, 0.0, z - 0.004)) for x, z in inner[1:]]
        tube(A, edge, 0.005, A.m("PS_GlowGreen"), segs=5)  # noqa: F821
        place(A, mk, Matrix.Translation(tip) @ rot(0, -8, 0))  # noqa: F821

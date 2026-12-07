"""
Builds the six battle arenas from blender/pipeline/arenas.json (written from
src/data/arenas.js). Every cover piece is modeled to fill its collider exactly.

Coordinates: arena data uses three.js ground coordinates (x, z). glTF export maps
Blender (x, y, z) -> three (x, z, -y), so a point (x, z) in the data is Blender (x, -z).

Arena materials are named AR_* and are not repainted by the game (except AR_Lava and
AR_Glow*, whose glow the game animates).
"""
import json, math, random, os

ARENA_MATS = {
    "AR_Concrete": ("#6d7178", 0.0, 0.85), "AR_Steel": ("#8a939d", 0.9, 0.38), "AR_DarkSteel": ("#30353d", 0.8, 0.5),
    "AR_Hazard": ("#e7b31c", 0.2, 0.55), "AR_HazardDark": ("#1d1f22", 0.2, 0.6), "AR_Rust": ("#7a3f22", 0.5, 0.75),
    "AR_RustLight": ("#a3613a", 0.4, 0.7), "AR_Sand": ("#d9b27a", 0.0, 0.95), "AR_SandDark": ("#b58a55", 0.0, 0.95),
    "AR_Rock": ("#8a6a52", 0.0, 0.9), "AR_Snow": ("#eef5fb", 0.0, 0.7), "AR_Ice": ("#9fd2ef", 0.1, 0.08),
    "AR_Basalt": ("#25201f", 0.1, 0.8), "AR_Deck": ("#4a5160", 0.7, 0.45), "AR_DeckLight": ("#727b8c", 0.75, 0.35),
    "AR_Rubber": ("#151515", 0.0, 0.8), "AR_Canvas": ("#8f7d58", 0.0, 0.95), "AR_Paint": ("#2a6f8f", 0.3, 0.5),
    "AR_PaintRed": ("#8f2a22", 0.3, 0.5), "AR_Window": ("#0b1320", 0.3, 0.05), "AR_Planet": ("#2c5d8a", 0.0, 0.8),
    "AR_PlanetLand": ("#3f7f4a", 0.0, 0.9), "AR_Floor": ("#585d66", 0.5, 0.6),
}
ARENA_GLOW = {
    "AR_Glow": ("#5cf2ff", 5.0), "AR_GlowWarm": ("#ffae3d", 5.0), "AR_Lava": ("#ff5a1a", 7.0),
    "AR_GlowRed": ("#ff2a3d", 5.0), "AR_GlowIce": ("#9fe8ff", 3.0),
}


def arena_mats():
    for k, (c, m, r) in ARENA_MATS.items():
        define_mat(k, c, m, r)
    for k, (c, s) in ARENA_GLOW.items():
        define_mat(k, c, 0.0, 0.4, emit=c, strength=s)


def B(x, z):
    """three.js ground (x, z) -> Blender (x, y)."""
    return (x, -z)


def plane(w, d, loc, mat, uv=4.0, nx=1, ny=1):
    """Flat grid plane with world-scaled UVs (1 UV unit = uv metres)."""
    import bmesh
    bm = _new_bm()  # noqa
    uvl = bm.loops.layers.uv.active
    verts = [[bm.verts.new((-w / 2 + w * i / nx, -d / 2 + d * j / ny, 0)) for j in range(ny + 1)] for i in range(nx + 1)]
    for i in range(nx):
        for j in range(ny):
            f = bm.faces.new([verts[i][j], verts[i + 1][j], verts[i + 1][j + 1], verts[i][j + 1]])
            for lp in f.loops:
                lp[uvl].uv = ((lp.vert.co.x + loc[0]) / uv, (lp.vert.co.y + loc[1]) / uv)
    return _emit(bm, mat, mtx(loc))  # noqa


def rocky(r, h, loc, mat, seed=1, seg=9, rings=4, squash=1.0, peak=False):
    rnd = random.Random(seed)
    prof = []
    for k in range(rings + 1):
        t = k / rings
        shape = (1.0 - t) ** 0.75 if peak else (1.0 - 0.75 * t ** 1.6)
        rr = r * shape * (0.9 + 0.2 * rnd.random())
        prof.append((max(0.0, rr) if k < rings else 0.0, h * t))
    me = lathe(prof, seg=seg, loc=loc, mat=mat, cap_bottom=True, scale=(1, squash, 1))
    for v in me.vertices:
        if v.co.z > 0.02:
            n = rnd.random() * 0.18 - 0.09
            v.co.x *= 1 + n
            v.co.y *= 1 - n
    return me


def stripes(x, y, z, w, d, h, n=6, axis="x"):
    """Hazard stripes band on a box face."""
    for k in range(n):
        if axis == "x":
            box((w / n * 0.5, d, h), (x - w / 2 + (k + 0.5) * w / n, y, z), (0, 0.6, 0), "AR_HazardDark")
    box((w, d * 0.9, h), (x, y, z), (0, 0, 0), "AR_Hazard")


# ------------------------------------------------------------------ cover pieces
# Each takes the obstacle dict and builds geometry centred on Blender (x, -z).
def o_press(o):
    x, y = B(o["x"], o["z"]); w, d, h = o["w"], o["d"], o["h"]
    box((w, d, 0.4), (x, y, 0.2), (0, 0, 0), "AR_DarkSteel", bevel=0.04)
    for sx in (-1, 1):
        for sy in (-1, 1):
            box((0.35, 0.35, h - 0.4), (x + sx * (w / 2 - 0.25), y + sy * (d / 2 - 0.3), 0.4 + (h - 0.4) / 2), (0, 0, 0), "AR_Steel", bevel=0.03)
    box((w, d, 0.6), (x, y, h - 0.3), (0, 0, 0), "AR_Hazard", bevel=0.05)
    box((w * 0.7, d * 0.75, 0.7), (x, y, h - 0.85), (0, 0, 0), "AR_DarkSteel", bevel=0.04)
    box((w * 1.01, d * 0.4, 0.08), (x, y, h - 0.62), (0, 0, 0), "AR_HazardDark")
    cyl(0.25, 0.5, (x, y, h - 1.45), (0, 0, 0), "AR_Steel", seg=16)
    box((w * 0.82, d * 0.85, h - 2.1), (x, y, 0.4 + (h - 2.1) / 2), (0, 0, 0), "AR_Steel", bevel=0.03)
    box((w * 0.86, d * 0.89, 0.12), (x, y, h - 1.72), (0, 0, 0), "AR_DarkSteel", bevel=0.02)
    for k in range(4):
        box((w * 0.84, 0.05, 0.06), (x, y - d * 0.3 + k * d * 0.2, 0.75), (0, 0, 0), "AR_DarkSteel")
    for k in range(3):
        cyl(0.07, 0.06, (x + w / 2 + 0.02, y - d / 3 + k * d / 3, h - 0.3), (0, math.pi / 2, 0), "AR_GlowWarm", seg=10)


def o_conveyor(o):
    x, y = B(o["x"], o["z"]); w, d, h = o["w"], o["d"], o["h"]
    box((w, d, 0.12), (x, y, h - 0.15), (0, 0, 0), "AR_Rubber")
    for sy in (-1, 1):
        box((w, 0.08, h), (x, y + sy * (d / 2 - 0.04), h / 2), (0, 0, 0), "AR_Hazard", bevel=0.015)
    n = int(w / 0.5)
    for k in range(n):
        cyl(0.07, d - 0.16, (x - w / 2 + 0.25 + k * (w - 0.5) / max(1, n - 1), y, h - 0.24), (math.pi / 2, 0, 0), "AR_Steel", seg=10)
    for k in range(4):
        box((0.12, d * 0.9, h - 0.3), (x - w / 2 + 0.3 + k * (w - 0.6) / 3, y, (h - 0.3) / 2), (0, 0, 0), "AR_DarkSteel")
    for k in range(2):
        box((0.5, 0.5, 0.4), (x - 1.2 + k * 2.2, y, h + 0.2), (0, 0, 0.3 * k), "AR_Canvas", bevel=0.03)


def o_tank(o):
    x, y = B(o["x"], o["z"]); r, h = o["r"], o["h"]
    lathe([(r * 0.95, 0.0), (r, 0.1), (r, h - r * 0.5), (r * 0.7, h - 0.12), (0.2, h), (0.0, h)], seg=28,
          loc=(x, y, 0), mat="AR_Paint", cap_bottom=True)
    for z in (0.4, h * 0.5, h - r * 0.6):
        torus(r + 0.02, 0.04, loc=(x, y, z), seg=28, seg2=6, mat="AR_DarkSteel")
    cyl(0.12, 0.5, (x, y, h + 0.2), (0, 0, 0), "AR_Steel", seg=10)
    tube((x + r, y, 0.6), (x + r + 0.5, y, 0.6), 0.1, "AR_Steel", seg=10)
    tube((x + r + 0.5, y, 0.6), (x + r + 0.5, y, 0.0), 0.1, "AR_Steel", seg=10)
    box((0.5, 0.05, 0.3), (x, y - r - 0.01, h * 0.5), (0, 0, 0), "AR_Hazard")


def o_crate(o):
    x, y = B(o["x"], o["z"]); w, d, h = o["w"], o["d"], o["h"]
    box((w * 0.94, d * 0.94, h * 0.94), (x, y, h / 2), (0, 0, 0), "AR_Canvas", bevel=0.02)
    for sx in (-1, 1):
        for sy in (-1, 1):
            box((0.08, 0.08, h), (x + sx * (w / 2 - 0.04), y + sy * (d / 2 - 0.04), h / 2), (0, 0, 0), "AR_DarkSteel")
    for z in (0.04, h - 0.04):
        box((w, d, 0.08), (x, y, z), (0, 0, 0), "AR_DarkSteel")
    box((w * 0.5, 0.02, 0.18), (x, y - d / 2 - 0.005, h * 0.6), (0, 0, 0), "AR_Hazard")


def o_pillar(o):
    x, y = B(o["x"], o["z"]); r, h = o["r"], o["h"]
    cyl(r, 0.3, (x, y, 0.15), (0, 0, 0), "AR_DarkSteel", seg=8, bevel=0.03)
    cyl(r * 0.75, h, (x, y, h / 2), (0, 0, 0), "AR_Concrete", seg=8)
    for k in range(4):
        box((r * 1.45, 0.06, 0.2), (x, y, 0.5 + k * 0.4), (0, 0, k * math.pi / 4), "AR_Hazard" if k % 2 == 0 else "AR_HazardDark")
    cyl(r, 0.25, (x, y, h - 0.12), (0, 0, 0), "AR_DarkSteel", seg=8)
    cyl(r * 0.3, 0.1, (x, y, h + 0.05), (0, 0, 0), "AR_GlowWarm", seg=10)


def o_wreck(o):
    x, y = B(o["x"], o["z"]); w, d, h = o["w"], o["d"], o["h"]
    rnd = random.Random(int(o["x"] * 13 + o["z"] * 7))
    box((w, d, h * 0.55), (x, y, h * 0.3), (0, 0, 0.05), "AR_Rust", bevel=0.06)
    box((w * 0.45, d * 0.9, h * 0.5), (x - w * 0.22, y, h * 0.75), (0.08, 0.05, 0), "AR_RustLight", bevel=0.05)
    box((w * 0.3, d * 0.85, h * 0.04), (x - w * 0.22, y, h * 0.62), (0, 0, 0), "AR_Window")
    for sx in (-0.35, 0.35):
        for sy in (-1, 1):
            torus(0.32, 0.13, loc=(x + sx * w, y + sy * (d / 2 + 0.02), 0.32), rot=(math.pi / 2, 0, 0), seg=14, seg2=6, mat="AR_Rubber")
    for k in range(6):
        box((rnd.uniform(0.3, 0.8), rnd.uniform(0.2, 0.5), rnd.uniform(0.05, 0.2)),
            (x + rnd.uniform(-w / 2, w / 2), y + rnd.uniform(-d / 2, d / 2), h * 0.58 + rnd.uniform(0, 0.1)),
            (rnd.uniform(-0.4, 0.4), rnd.uniform(-0.4, 0.4), rnd.uniform(0, 3)), "AR_Steel")


def o_junkpile(o):
    x, y = B(o["x"], o["z"]); r, h = o["r"], o["h"]
    rnd = random.Random(int(o["x"] * 31 + o["z"] * 17))
    rocky(r, h, (x, y, 0), "AR_Rust", seed=int(abs(o["x"]) * 3 + 1), seg=10, rings=5, peak=True)
    for k in range(18):
        a = rnd.uniform(0, math.tau)
        rr = rnd.uniform(0.25, r * 0.9)
        z = h * (1 - (rr / r) ** (1 / 0.75)) * 0.92
        mat = rnd.choice(["AR_Steel", "AR_RustLight", "AR_DarkSteel", "AR_Paint", "AR_PaintRed"])
        if rnd.random() < 0.5:
            box((rnd.uniform(0.3, 0.9), rnd.uniform(0.2, 0.6), rnd.uniform(0.08, 0.3)), (x + rr * math.cos(a), y + rr * math.sin(a), z),
                (rnd.uniform(-0.7, 0.7), rnd.uniform(-0.7, 0.7), rnd.uniform(0, 3)), mat)
        else:
            cyl(rnd.uniform(0.08, 0.25), rnd.uniform(0.4, 1.0), (x + rr * math.cos(a), y + rr * math.sin(a), z),
                (rnd.uniform(0, 1.5), rnd.uniform(-0.6, 0.6), rnd.uniform(0, 3)), mat, seg=10)


def o_barrier(o):
    x, y = B(o["x"], o["z"]); w, d, h = o["w"], o["d"], o["h"]
    along_x = w >= d
    L = w if along_x else d
    W = d if along_x else w
    n = max(1, int(L / 2.0))
    for k in range(n):
        c = -L / 2 + (k + 0.5) * L / n
        pts = [(-W / 2, 0), (W / 2, 0), (W * 0.3, h * 0.35), (W * 0.18, h), (-W * 0.18, h), (-W * 0.3, h * 0.35)]
        if along_x:
            prism(pts, L / n - 0.06, "YZ", loc=(x + c, y, 0), rot=(0, 0, math.pi / 2), mat="AR_Concrete", bevel=0.02)
        else:
            prism(pts, L / n - 0.06, "XZ", loc=(x, y + c, 0), rot=(0, 0, 0), mat="AR_Concrete", bevel=0.02)
        box((0.4, 0.02, 0.15) if along_x else (0.02, 0.4, 0.15), (x + (c if along_x else W * 0.22), y + (-W * 0.22 if along_x else c), h * 0.6), (0, 0, 0), "AR_Hazard")


def o_crusher(o):
    x, y = B(o["x"], o["z"]); w, d, h = o["w"], o["d"], o["h"]
    box((w, d, h * 0.6), (x, y, h * 0.3), (0, 0, 0), "AR_DarkSteel", bevel=0.06)
    box((w * 1.04, d * 1.04, 0.2), (x, y, h * 0.62), (0, 0, 0), "AR_Hazard")
    box((w * 0.8, d * 0.8, h * 0.35), (x, y, h * 0.8), (0, 0, 0), "AR_Rust", bevel=0.04)
    cyl(0.25, h * 0.4, (x, y, h * 0.9), (0, 0, 0), "AR_Steel", seg=12)
    for k in range(3):
        box((w * 0.9, 0.05, 0.08), (x, y - d / 2 - 0.02, 0.4 + k * 0.3), (0, 0, 0), "AR_Steel")
    box((0.3, 0.05, 0.2), (x + w * 0.3, y - d / 2 - 0.03, h * 0.45), (0, 0, 0), "AR_GlowRed")


def o_tire(o):
    x, y = B(o["x"], o["z"]); r, h = o["r"], o["h"]
    n = max(1, int(h / 0.35))
    for k in range(n):
        torus(r * 0.68, r * 0.3, loc=(x + 0.05 * (k % 2), y, 0.17 + k * 0.32), seg=18, seg2=8, mat="AR_Rubber")


def o_rock(o):
    x, y = B(o["x"], o["z"]); r, h = o["r"], o["h"]
    rocky(r, h, (x, y, 0), "AR_Rock", seed=int(abs(o["x"] * 7 + o["z"] * 3)) + 2, seg=11, rings=5)
    rocky(r * 0.55, h * 0.5, (x + r * 0.7, y + r * 0.3, 0), "AR_Rock", seed=5, seg=8, rings=3)


def o_bunker(o):
    x, y = B(o["x"], o["z"]); w, d, h = o["w"], o["d"], o["h"]
    box((w, d, h * 0.85), (x, y, h * 0.425), (0, 0, 0), "AR_SandDark", bevel=0.12)
    box((w * 1.1, d * 1.1, h * 0.15), (x, y, h * 0.925), (0, 0, 0), "AR_Concrete", bevel=0.05)
    for sy in (-1, 1):
        box((w * 0.6, 0.05, 0.18), (x, y + sy * (d / 2 + 0.01), h * 0.62), (0, 0, 0), "AR_Window")
    for sx in (-1, 1):
        box((0.05, d * 0.6, 0.18), (x + sx * (w / 2 + 0.01), y, h * 0.62), (0, 0, 0), "AR_Window")
    cyl(0.04, 1.4, (x + w * 0.3, y + d * 0.3, h + 0.7), (0, 0, 0), "AR_Steel", seg=6)
    cyl(0.08, 0.06, (x + w * 0.3, y + d * 0.3, h + 1.4), (0, 0, 0), "AR_GlowRed", seg=8)


def o_sandbag(o):
    x, y = B(o["x"], o["z"]); w, d, h = o["w"], o["d"], o["h"]
    along_x = w >= d
    L = w if along_x else d
    rows = max(1, int(h / 0.28))
    for r_ in range(rows):
        n = int(L / 0.6)
        for k in range(n):
            c = -L / 2 + (k + 0.5 + (0.5 if r_ % 2 else 0)) * L / (n + (1 if r_ % 2 else 0))
            px, py = (x + c, y) if along_x else (x, y + c)
            box((0.58, 0.42, 0.26) if along_x else (0.42, 0.58, 0.26), (px, py, 0.13 + r_ * 0.26), (0, 0, 0), "AR_Canvas", bevel=0.09, segs=2)


def o_tower(o):
    x, y = B(o["x"], o["z"]); r, h = o["r"], o["h"]
    cyl(r, 0.5, (x, y, 0.25), (0, 0, 0), "AR_Concrete", seg=8, bevel=0.04)
    for k in range(4):
        a = k * math.tau / 4 + math.pi / 4
        tube((x + r * 0.8 * math.cos(a), y + r * 0.8 * math.sin(a), 0.5), (x + 0.2 * math.cos(a), y + 0.2 * math.sin(a), h), 0.06, "AR_Steel", seg=6)
    for z in (1.5, 3.0, 4.3):
        f = 1 - z / h * 0.75
        torus(r * 0.8 * f + 0.1, 0.04, loc=(x, y, z), seg=8, seg2=4, mat="AR_Steel")
    cyl(0.25, 0.4, (x, y, h), (0, 0, 0), "AR_DarkSteel", seg=10)
    lathe([(0.0, 0.0), (0.6, 0.18), (0.62, 0.22), (0.0, 0.06)], seg=20, closed=True, loc=(x, y - 0.2, h + 0.5), rot=(1.2, 0, 0), mat="AR_Steel")
    cyl(0.07, 0.05, (x, y, h + 0.25), (0, 0, 0), "AR_GlowRed", seg=8)


def o_container(o):
    x, y = B(o["x"], o["z"]); w, d, h = o["w"], o["d"], o["h"]
    box((w, d, h), (x, y, h / 2), (0, 0, 0), "AR_PaintRed", bevel=0.03)
    n = int(w / 0.18)
    for k in range(n):
        box((0.06, d + 0.03, h * 0.88), (x - w / 2 + 0.1 + k * (w - 0.2) / max(1, n - 1), y, h / 2), (0, 0, 0), "AR_PaintRed")
    box((w + 0.02, d + 0.02, 0.08), (x, y, h - 0.04), (0, 0, 0), "AR_DarkSteel")
    box((w * 0.3, 0.02, h * 0.2), (x, y - d / 2 - 0.02, h * 0.7), (0, 0, 0), "AR_Hazard")


def o_lab(o):
    x, y = B(o["x"], o["z"]); w, d, h = o["w"], o["d"], o["h"]
    box((w, d, h * 0.9), (x, y, h * 0.45), (0, 0, 0), "AR_DeckLight", bevel=0.1)
    box((w * 1.04, d * 1.04, h * 0.14), (x, y, h * 0.93), (0, 0, 0), "AR_Snow", bevel=0.07, segs=2)
    for sy in (-1, 1):
        for k in range(3):
            box((w * 0.22, 0.04, h * 0.25), (x - w / 3 + k * w / 3, y + sy * (d / 2 + 0.01), h * 0.55), (0, 0, 0), "AR_GlowIce")
    box((w + 0.04, d + 0.04, 0.2), (x, y, 0.1), (0, 0, 0), "AR_DarkSteel")
    for k in range(5):
        cyl(0.03, 0.25 + 0.1 * (k % 3), (x - w / 2 + 0.3 + k * (w - 0.6) / 4, y - d / 2 - 0.03, h * 0.83 - 0.12), (0, 0, 0), "AR_Ice", seg=6, r2=0.0)


def o_crystal(o):
    x, y = B(o["x"], o["z"]); r, h = o["r"], o["h"]
    rnd = random.Random(int(o["x"] * 5 + o["z"] * 11 + 99))
    lathe([(0.0, 0.0), (r * 0.6, 0.0), (r * 0.65, h * 0.7), (0.0, h)], seg=6, loc=(x, y, 0), mat="AR_Ice", cap_bottom=True)
    for k in range(5):
        a = rnd.uniform(0, math.tau)
        hh = rnd.uniform(0.4, 0.7) * h
        rr = r * rnd.uniform(0.2, 0.35)
        lathe([(0.0, 0.0), (rr, 0.0), (rr, hh * 0.75), (0.0, hh)], seg=6,
              loc=(x + r * 0.55 * math.cos(a), y + r * 0.55 * math.sin(a), 0), rot=(rnd.uniform(-0.35, 0.35), rnd.uniform(-0.35, 0.35), 0),
              mat="AR_GlowIce" if k == 0 else "AR_Ice", cap_bottom=True)
    rocky(r * 1.05, 0.35, (x, y, 0), "AR_Snow", seed=3, seg=10, rings=2)


def o_snowbank(o):
    x, y = B(o["x"], o["z"]); w, d, h = o["w"], o["d"], o["h"]
    along_x = w >= d
    L, W = (w, d) if along_x else (d, w)
    n = max(2, int(L / 1.2))
    for k in range(n):
        c = -L / 2 + (k + 0.5) * L / n
        px, py = (x + c, y) if along_x else (x, y + c)
        sphere(1.0, (px, py, 0.0), mat="AR_Snow", seg=14, rings=8,
               scale=((L / n) * 0.75, W * 0.6, h) if along_x else (W * 0.6, (L / n) * 0.75, h))
    box((w * 0.6, d * 0.6, 0.2) if along_x else (w * 0.6, d * 0.6, 0.2), (x, y, h * 0.9), (0, 0, 0.1), "AR_Ice", bevel=0.05)


def o_frozenmachine(o):
    x, y = B(o["x"], o["z"]); r, h = o["r"], o["h"]
    cyl(r, h * 0.7, (x, y, h * 0.35), (0, 0, 0), "AR_DarkSteel", seg=16, bevel=0.04)
    lathe([(r * 1.02, 0.0), (r * 1.05, 0.0), (r * 0.6, 0.45), (0.0, 0.55)], seg=16, loc=(x, y, h * 0.7), mat="AR_Snow")
    for k in range(10):
        a = k * math.tau / 10
        cyl(0.05, 0.3 + 0.12 * (k % 3), (x + r * math.cos(a), y + r * math.sin(a), h * 0.7 - 0.2), (0, 0, 0), "AR_Ice", seg=5, r2=0.0)
    box((r * 0.9, 0.06, 0.3), (x, y - r, h * 0.4), (0, 0, 0), "AR_GlowIce")
    tube((x + r, y, 0.3), (x + r + 0.6, y, 0.3), 0.12, "AR_Steel", seg=8)


def o_crucible(o):
    x, y = B(o["x"], o["z"]); r, h = o["r"], o["h"]
    lathe([(r * 0.7, 0.0), (r, h * 0.55), (r * 1.05, h * 0.92), (r * 0.9, h), (r * 0.8, h * 0.95)], seg=24,
          loc=(x, y, 0), mat="AR_DarkSteel", cap_bottom=True)
    cyl(r * 0.82, 0.06, (x, y, h * 0.95), (0, 0, 0), "AR_Lava", seg=24)
    for k in range(4):
        a = k * math.tau / 4
        box((0.35, 0.35, h * 0.7), (x + r * 0.95 * math.cos(a), y + r * 0.95 * math.sin(a), h * 0.35), (0, 0, a), "AR_Rust", bevel=0.04)
    torus(r * 1.02, 0.08, loc=(x, y, h * 0.6), seg=24, seg2=6, mat="AR_Steel")
    box((0.5, 0.8, 0.12), (x, y - r - 0.2, h * 0.92), (0.2, 0, 0), "AR_DarkSteel")


def o_slagwall(o):
    x, y = B(o["x"], o["z"]); w, d, h = o["w"], o["d"], o["h"]
    rnd = random.Random(int(o["x"] * 3 + o["z"]))
    along_x = w >= d
    L, W = (w, d) if along_x else (d, w)
    n = max(3, int(L / 0.8))
    for k in range(n):
        c = -L / 2 + (k + 0.5) * L / n
        px, py = (x + c, y) if along_x else (x, y + c)
        rocky(W * 0.62, h * rnd.uniform(0.85, 1.05), (px, py, 0), "AR_Basalt", seed=k + 7, seg=7, rings=3)
    box((w * 0.9, 0.05, 0.08) if along_x else (0.05, d * 0.9, 0.08), (x, y - (W / 2 if along_x else 0), 0.25), (0, 0, 0), "AR_Lava")


def o_furnace(o):
    x, y = B(o["x"], o["z"]); w, d, h = o["w"], o["d"], o["h"]
    box((w, d, h * 0.75), (x, y, h * 0.375), (0, 0, 0), "AR_Rust", bevel=0.06)
    box((w * 0.5, 0.06, h * 0.3), (x, y - d / 2 - 0.01, h * 0.3), (0, 0, 0), "AR_Lava")
    box((w * 0.6, 0.1, 0.12), (x, y - d / 2 - 0.02, h * 0.48), (0, 0, 0), "AR_DarkSteel")
    cyl(0.4, h * 0.6, (x + w * 0.2, y + d * 0.2, h * 0.75 + h * 0.3), (0, 0, 0), "AR_DarkSteel", seg=12)
    cyl(0.45, 0.15, (x + w * 0.2, y + d * 0.2, h * 1.35), (0, 0, 0), "AR_Steel", seg=12)
    for k in range(3):
        box((w + 0.04, d + 0.04, 0.08), (x, y, 0.5 + k * h * 0.22), (0, 0, 0), "AR_DarkSteel")


def o_basalt(o):
    x, y = B(o["x"], o["z"]); r, h = o["r"], o["h"]
    rnd = random.Random(int(o["x"] * 9 + o["z"] * 4))
    cyl(r * 0.55, h, (x, y, h / 2), (0, 0, 0), "AR_Basalt", seg=6)
    for k in range(6):
        a = k * math.tau / 6 + 0.3
        hh = h * rnd.uniform(0.45, 0.9)
        cyl(r * 0.33, hh, (x + r * 0.62 * math.cos(a), y + r * 0.62 * math.sin(a), hh / 2), (0, 0, rnd.uniform(0, 1)), "AR_Basalt", seg=6)
    cyl(r * 0.2, 0.05, (x, y, h + 0.02), (0, 0, 0), "AR_Lava", seg=6)


def o_ingots(o):
    x, y = B(o["x"], o["z"]); w, d, h = o["w"], o["d"], o["h"]
    box((w, d, 0.15), (x, y, 0.075), (0, 0, 0), "AR_DarkSteel")
    layers = max(1, int((h - 0.15) / 0.22))
    for L in range(layers):
        for k in range(3):
            if L % 2 == 0:
                box((w * 0.95, d / 3 * 0.85, 0.2), (x, y - d / 3 + k * d / 3, 0.25 + L * 0.22), (0, 0, 0), "AR_Lava" if L == layers - 1 and k == 1 else "AR_Steel", bevel=0.03)
            else:
                box((w / 3 * 0.85, d * 0.95, 0.2), (x - w / 3 + k * w / 3, y, 0.25 + L * 0.22), (0, 0, 0), "AR_Steel", bevel=0.03)


def o_bulkhead(o):
    x, y = B(o["x"], o["z"]); w, d, h = o["w"], o["d"], o["h"]
    box((w, d, h), (x, y, h / 2), (0, 0, 0), "AR_Deck", bevel=0.08)
    box((w * 1.06, d * 1.02, 0.2), (x, y, h - 0.1), (0, 0, 0), "AR_DeckLight", bevel=0.04)
    box((w * 1.06, d * 1.02, 0.2), (x, y, 0.1), (0, 0, 0), "AR_DarkSteel", bevel=0.04)
    for sx in (-1, 1):
        box((0.03, d * 0.8, 0.08), (x + sx * (w / 2 + 0.01), y, h * 0.6), (0, 0, 0), "AR_Glow")
        for k in range(3):
            box((0.03, d * 0.2, h * 0.25), (x + sx * (w / 2 + 0.005), y - d / 3 + k * d / 3, h * 0.32), (0, 0, 0), "AR_DeckLight")


def o_reactor(o):
    x, y = B(o["x"], o["z"]); r, h = o["r"], o["h"]
    cyl(r, 0.4, (x, y, 0.2), (0, 0, 0), "AR_DarkSteel", seg=20, bevel=0.04)
    cyl(r * 0.7, h - 0.6, (x, y, 0.4 + (h - 0.6) / 2), (0, 0, 0), "AR_Glow", seg=20)
    for k in range(6):
        a = k * math.tau / 6
        box((0.18, 0.18, h - 0.4), (x + r * 0.85 * math.cos(a), y + r * 0.85 * math.sin(a), 0.2 + (h - 0.4) / 2), (0, 0, a), "AR_Deck")
    for z in (0.9, 1.7, 2.4):
        torus(r * 0.86, 0.06, loc=(x, y, z), seg=20, seg2=6, mat="AR_DeckLight")
    cyl(r, 0.35, (x, y, h - 0.17), (0, 0, 0), "AR_DarkSteel", seg=20, bevel=0.04)


def o_cargo(o):
    x, y = B(o["x"], o["z"]); w, d, h = o["w"], o["d"], o["h"]
    box((w, d, h), (x, y, h / 2), (0, 0, 0), "AR_DeckLight", bevel=0.06)
    for sx in (-1, 1):
        box((0.04, d * 0.7, h * 0.15), (x + sx * (w / 2 + 0.01), y, h * 0.7), (0, 0, 0), "AR_GlowWarm")
    box((w * 0.8, d * 0.8, 0.06), (x, y, h + 0.03), (0, 0, 0), "AR_DarkSteel")
    box((w * 0.4, 0.02, h * 0.3), (x, y - d / 2 - 0.01, h * 0.45), (0, 0, 0), "AR_Hazard")


def o_railing(o):
    x, y = B(o["x"], o["z"]); w, d, h = o["w"], o["d"], o["h"]
    box((w, d, 0.2), (x, y, 0.1), (0, 0, 0), "AR_DarkSteel")
    for k in range(4):
        cyl(0.05, h, (x - w / 2 + 0.1 + k * (w - 0.2) / 3, y, h / 2), (0, 0, 0), "AR_Steel", seg=8)
    box((w, 0.08, 0.06), (x, y, h), (0, 0, 0), "AR_Steel")
    box((w * 0.95, 0.03, h * 0.6), (x, y, h * 0.55), (0, 0, 0), "AR_Glow")


def o_pylon(o):
    x, y = B(o["x"], o["z"]); r, h = o["r"], o["h"]
    cyl(r, 0.3, (x, y, 0.15), (0, 0, 0), "AR_DarkSteel", seg=8)
    cyl(r * 0.5, h, (x, y, h / 2), (0, 0, 0), "AR_Deck", seg=8)
    for k in range(5):
        box((r * 1.1, r * 1.1, 0.06), (x, y, 0.5 + k * (h - 0.8) / 4), (0, 0, math.pi / 4), "AR_Glow" if k % 2 else "AR_DeckLight")
    sphere(r * 0.5, (x, y, h), mat="AR_Glow", seg=12, rings=6)


STYLE = {fn.__name__[2:]: fn for fn in [o_press, o_conveyor, o_tank, o_crate, o_pillar, o_wreck, o_junkpile, o_barrier, o_crusher,
                                        o_tire, o_rock, o_bunker, o_sandbag, o_tower, o_container, o_lab, o_crystal, o_snowbank,
                                        o_frozenmachine, o_crucible, o_slagwall, o_furnace, o_basalt, o_ingots, o_bulkhead,
                                        o_reactor, o_cargo, o_railing, o_pylon]}


# ------------------------------------------------------------------ floors, walls, backdrops
def floor_grid(half, mat, line_mat, step=4.0, line=0.05, margin=6):
    size = 2 * (half + margin)
    plane(size, size, (0, 0, 0), mat, uv=4.0, nx=4, ny=4)
    n = int(half / step)
    for k in range(-n, n + 1):
        box((2 * half, line, 0.012), (0, k * step, 0.006), (0, 0, 0), line_mat)
        box((line, 2 * half, 0.012), (k * step, 0, 0.006), (0, 0, 0), line_mat)


def perimeter(half, seg_fn, spacing=4.0):
    """Call seg_fn(x, y, rotZ, length) for wall segments around the square."""
    n = int(round(2 * half / spacing))
    L = 2 * half / n
    for k in range(n):
        c = -half + (k + 0.5) * L
        seg_fn(c, -half - 0.4, 0.0, L)
        seg_fn(c, half + 0.4, math.pi, L)
        seg_fn(-half - 0.4, c, -math.pi / 2, L)
        seg_fn(half + 0.4, c, math.pi / 2, L)


def wall_factory(x, y, rz, L):
    import mathutils
    def P(dx, dy):
        v = mathutils.Matrix.Rotation(rz, 3, "Z") @ mathutils.Vector((dx, dy, 0))
        return (x + v.x, y + v.y)
    box((L, 0.5, 3.2), (*P(0, -0.1), 1.6), (0, 0, rz), "AR_DarkSteel", bevel=0.03)
    box((L * 0.96, 0.08, 2.2), (*P(0, 0.17), 1.5), (0, 0, rz), "AR_Steel")
    box((L, 0.55, 0.35), (*P(0, -0.1), 0.18), (0, 0, rz), "AR_Hazard")
    box((0.2, 0.6, 3.4), (*P(-L / 2 + 0.1, -0.1), 1.7), (0, 0, rz), "AR_Concrete")
    box((L * 0.6, 0.1, 0.08), (*P(0, 0.22), 2.8), (0, 0, rz), "AR_GlowWarm")


def wall_scrap(x, y, rz, L):
    import mathutils
    rnd = random.Random(int(x * 10 + y * 3))
    def P(dx, dy):
        v = mathutils.Matrix.Rotation(rz, 3, "Z") @ mathutils.Vector((dx, dy, 0))
        return (x + v.x, y + v.y)
    box((L, 0.3, 2.4), (*P(0, 0), 1.2), (0, 0, rz), "AR_Rust", bevel=0.02)
    for k in range(4):
        box((rnd.uniform(0.6, 1.4), 0.1, rnd.uniform(0.4, 1.2)), (*P(rnd.uniform(-L / 2, L / 2), 0.18), rnd.uniform(0.5, 2.0)),
            (0, rnd.uniform(-0.3, 0.3), rz), rnd.choice(["AR_Steel", "AR_RustLight", "AR_Paint"]))
    cyl(0.08, 2.8, (*P(-L / 2, 0), 1.4), (0, 0, 0), "AR_DarkSteel", seg=6)


def wall_desert(x, y, rz, L):
    import mathutils
    def P(dx, dy):
        v = mathutils.Matrix.Rotation(rz, 3, "Z") @ mathutils.Vector((dx, dy, 0))
        return (x + v.x, y + v.y)
    box((L, 0.6, 1.6), (*P(0, 0), 0.8), (0, 0, rz), "AR_SandDark", bevel=0.12, segs=2)
    box((L, 0.7, 0.12), (*P(0, 0), 1.62), (0, 0, rz), "AR_Concrete", bevel=0.03)


def wall_frozen(x, y, rz, L):
    import mathutils
    def P(dx, dy):
        v = mathutils.Matrix.Rotation(rz, 3, "Z") @ mathutils.Vector((dx, dy, 0))
        return (x + v.x, y + v.y)
    sphere(1.0, (*P(0, 0.3), 0.0), (0, 0, rz), "AR_Snow", seg=14, rings=8, scale=(L * 0.65, 1.2, 1.8))
    lathe([(0.0, 0.0), (0.4, 0.0), (0.4, 1.4), (0.0, 2.2)], seg=6, loc=(*P(L * 0.3, 0.2), 0.0), mat="AR_Ice", cap_bottom=True)


def wall_volcanic(x, y, rz, L):
    import mathutils
    def P(dx, dy):
        v = mathutils.Matrix.Rotation(rz, 3, "Z") @ mathutils.Vector((dx, dy, 0))
        return (x + v.x, y + v.y)
    rocky(L * 0.55, 2.6, (*P(0, 0.5), 0.0), "AR_Basalt", seed=int(abs(x) + abs(y)), seg=8, rings=3)
    box((L * 0.8, 0.1, 0.06), (*P(0, -0.3), 0.04), (0, 0, rz), "AR_Lava")


def wall_orbital(x, y, rz, L):
    import mathutils
    def P(dx, dy):
        v = mathutils.Matrix.Rotation(rz, 3, "Z") @ mathutils.Vector((dx, dy, 0))
        return (x + v.x, y + v.y)
    box((L, 0.4, 0.35), (*P(0, 0), 0.17), (0, 0, rz), "AR_DarkSteel", bevel=0.04)
    box((L, 0.06, 1.3), (*P(0, 0), 0.95), (0, 0, rz), "AR_Glow")
    box((0.18, 0.4, 1.8), (*P(-L / 2, 0), 0.9), (0, 0, rz), "AR_DeckLight", bevel=0.03)
    box((L, 0.12, 0.1), (*P(0, 0), 1.6), (0, 0, rz), "AR_Steel")


def backdrop(arena):
    aid = arena["id"]
    h = arena["half"]
    rnd = random.Random(len(aid) * 17)
    if aid == "factory":
        for k in range(8):
            a = k * math.tau / 8 + 0.3
            R = h + 12
            box((7, 5, rnd.uniform(9, 15)), (R * math.cos(a), R * math.sin(a), 6), (0, 0, a), "AR_DarkSteel")
            box((7.2, 0.1, 0.3), (R * math.cos(a), R * math.sin(a) - 0.0, rnd.uniform(4, 9)), (0, 0, a), "AR_GlowWarm")
        for k in range(6):
            box((2 * h + 20, 0.6, 0.8), (0, -h - 6 + k * (2 * h + 12) / 5, 11), (0, 0, 0), "AR_Steel")
    elif aid == "scrapyard":
        for k in range(14):
            a = k * math.tau / 14
            R = h + rnd.uniform(5, 9)
            rocky(rnd.uniform(3, 6), rnd.uniform(3, 7), (R * math.cos(a), R * math.sin(a), 0), rnd.choice(["AR_Rust", "AR_RustLight"]), seed=k)
        for k in range(3):
            a = k * 2.1
            cyl(0.4, 12, ((h + 10) * math.cos(a), (h + 10) * math.sin(a), 6), (0, 0.15, 0), "AR_DarkSteel", seg=8)
    elif aid == "desert":
        for k in range(12):
            a = k * math.tau / 12 + 0.2
            R = h + rnd.uniform(10, 18)
            sphere(1.0, (R * math.cos(a), R * math.sin(a), 0.0), mat="AR_Sand", seg=16, rings=8, scale=(rnd.uniform(8, 14), rnd.uniform(5, 9), rnd.uniform(2, 5)))
        for k in range(4):
            a = k * 1.6 + 0.5
            rocky(rnd.uniform(4, 7), rnd.uniform(8, 14), ((h + 26) * math.cos(a), (h + 26) * math.sin(a), 0), "AR_Rock", seed=k + 30, seg=9)
    elif aid == "frozen":
        for k in range(10):
            a = k * math.tau / 10
            R = h + rnd.uniform(14, 22)
            lathe([(0.0, 0.0), (rnd.uniform(6, 10), 0.0), (0.0, rnd.uniform(10, 18))], seg=7, loc=(R * math.cos(a), R * math.sin(a), 0), mat="AR_Snow", cap_bottom=True)
        for k in range(3):
            a = k * 2.0 + 1.0
            box((4, 3, 3), ((h + 7) * math.cos(a), (h + 7) * math.sin(a), 1.5), (0, 0, a), "AR_DeckLight", bevel=0.2)
    elif aid == "volcanic":
        for k in range(9):
            a = k * math.tau / 9
            R = h + rnd.uniform(12, 20)
            lathe([(0.0, 0.0), (rnd.uniform(7, 11), 0.0), (3.0, rnd.uniform(9, 15)), (0.0, rnd.uniform(8, 12))], seg=9,
                  loc=(R * math.cos(a), R * math.sin(a), 0), mat="AR_Basalt", cap_bottom=True)
        # molten channels outside the play area
        for s in (-1, 1):
            box((2 * h + 8, 1.6, 0.05), (0, s * (h + 2.2), 0.02), (0, 0, 0), "AR_Lava")
            box((1.6, 2 * h + 8, 0.05), (s * (h + 2.2), 0, 0.02), (0, 0, 0), "AR_Lava")
    elif aid == "orbital":
        sphere(60, (40, 160, -60), mat="AR_Planet", seg=48, rings=24)
        for k in range(10):
            a = rnd.uniform(0, math.tau)
            sphere(rnd.uniform(6, 12), (40 + 50 * math.cos(a), 160 - 52, -60 + 50 * math.sin(a)), mat="AR_PlanetLand", seg=12, rings=6,
                   scale=(1.4, 0.25, 1.0))
        for s in (-1, 1):
            box((3, 2 * h + 10, 1.2), (s * (h + 4), 0, -0.6), (0, 0, 0), "AR_DarkSteel")
            for k in range(6):
                box((0.4, 0.4, 7), (s * (h + 4), -h + k * (2 * h) / 5, 3.5), (0, 0, 0), "AR_Deck")
        box((2 * h + 14, 2 * h + 14, 0.5), (0, 0, -0.3), (0, 0, 0), "AR_DarkSteel")


def floor_for(arena):
    aid, h = arena["id"], arena["half"]
    if aid == "factory":
        floor_grid(h, "AR_Floor", "AR_DarkSteel", step=4.0)
        for s in (-1, 1):
            box((2 * h, 0.25, 0.015), (0, s * (h - 1.5), 0.008), (0, 0, 0), "AR_Hazard")
        cyl(3.2, 0.02, (0, 0, 0.01), (0, 0, 0), "AR_DarkSteel", seg=32)
        torus(3.2, 0.06, loc=(0, 0, 0.02), seg=40, seg2=4, mat="AR_GlowWarm")
    elif aid == "scrapyard":
        plane(2 * (h + 10), 2 * (h + 10), (0, 0, 0), "AR_SandDark", uv=6.0, nx=4, ny=4)
        rnd = random.Random(4)
        for k in range(40):
            box((rnd.uniform(0.2, 0.7), rnd.uniform(0.1, 0.4), 0.04), (rnd.uniform(-h, h), rnd.uniform(-h, h), 0.02),
                (0, 0, rnd.uniform(0, 3)), rnd.choice(["AR_Rust", "AR_Steel", "AR_RustLight"]))
    elif aid == "desert":
        plane(2 * (h + 30), 2 * (h + 30), (0, 0, 0), "AR_Sand", uv=8.0, nx=4, ny=4)
        box((4.6, 4.6, 0.05), (0, 0, 0.025), (0, 0, 0), "AR_Concrete")
        for s in (-1, 1):
            box((1.6, 2 * h, 0.03), (s * 6, 0, 0.015), (0, 0, 0), "AR_SandDark")
    elif aid == "frozen":
        plane(2 * (h + 30), 2 * (h + 30), (0, 0, 0), "AR_Snow", uv=6.0, nx=4, ny=4)
        rnd = random.Random(8)
        for k in range(8):
            box((rnd.uniform(2, 5), rnd.uniform(1.5, 3.5), 0.03), (rnd.uniform(-h + 3, h - 3), rnd.uniform(-h + 3, h - 3), 0.015),
                (0, 0, rnd.uniform(0, 3)), "AR_Ice")
    elif aid == "volcanic":
        # basalt sits 1 cm below the steel deck plate so the two never share a height
        plane(2 * (h + 30), 2 * (h + 30), (0, 0, -0.01), "AR_Basalt", uv=5.0, nx=4, ny=4)
        floor_grid(h - 3, "AR_DarkSteel", "AR_Rust", step=3.0, margin=0)
        rnd = random.Random(2)
        for k in range(14):
            box((rnd.uniform(1, 3), 0.08, 0.02), (rnd.uniform(-h, h), rnd.uniform(-h, h), 0.012), (0, 0, rnd.uniform(0, 3)), "AR_Lava")
    elif aid == "orbital":
        floor_grid(h, "AR_Deck", "AR_DarkSteel", step=3.0, margin=2)
        for k in range(-3, 4):
            box((0.12, 2 * h, 0.014), (k * 6, 0, 0.008), (0, 0, 0), "AR_Glow" if k % 2 else "AR_DeckLight")
        torus(4, 0.08, loc=(0, 0, 0.02), seg=48, seg2=4, mat="AR_Glow")


WALLS = {"factory": wall_factory, "scrapyard": wall_scrap, "desert": wall_desert, "frozen": wall_frozen,
         "volcanic": wall_volcanic, "orbital": wall_orbital}


def build_arena(arena, row):
    arena_mats()
    col = collection("AR_" + arena["id"])
    # floor + markings (one object), walls (one), cover (one), backdrop (one): few draw calls
    push(); floor_for(arena); fl = pop_join(arena["id"] + "__floor"); link(fl, col)
    push(); perimeter(arena["half"], WALLS[arena["id"]]); wl = pop_join(arena["id"] + "__walls"); link(wl, col)
    push()
    for o in arena["obstacles"]:
        STYLE[o["style"]](o)
    cv = pop_join(arena["id"] + "__cover"); link(cv, col)
    push(); backdrop(arena); bd = pop_join(arena["id"] + "__backdrop"); link(bd, col)
    # spawn markers (empties) for reference
    for i, (sx, sz, ry) in enumerate(arena["spawns"]):
        e = bpy.data.objects.new(f"{arena['id']}__spawn{i}", None)
        e.location = (sx, -sz, 0.0)
        e.empty_display_type = "SINGLE_ARROW"
        col.objects.link(e)
    return col


def build_arenas(only=None):
    data = json.load(open(os.path.join(PIPELINE_DIR, "arenas.json")))  # noqa: F821
    out = {}
    for row, a in enumerate(data):
        if only and a["id"] not in only:
            continue
        out[a["id"]] = build_arena(a, row)
    return out


def export_arenas(only=None):
    sizes = {}
    data = json.load(open(os.path.join(PIPELINE_DIR, "arenas.json")))  # noqa: F821
    for a in data:
        if only and a["id"] not in only:
            continue
        col = bpy.data.collections["AR_" + a["id"]]
        # Hide other arenas so only this one is visible while exporting / saving
        glb = os.path.join(GAME, "assets/models/arenas", a["id"] + ".glb")  # noqa: F821
        export_glb(list(col.all_objects), glb)
        save_collection_blend(col, os.path.join(GAME, "blender/arenas", a["id"] + ".blend"))  # noqa: F821
        sizes[a["id"]] = os.path.getsize(glb)
    return sizes

"""
Scenery of the seven areas. Three pieces per area can be stretched by the game without distorting
their edges (it moves everything beyond the middle outwards):
  block_<area>   2 x 2 x 2, top at z = 0: ground and towers
  slab_<area>    2 x 2 x 0.5: floating platforms
  disc_<area>    2 across, 0.5 high: round platforms (stretched from the center)
Everything else is a prop that stands on z = 0.
"""
import math, random
from mathutils import Vector
from bskit import S
from make_enemies import glow, DARK, BLACK, WHITE, STEEL, GOLD, TAU
PALE, NAVY = S("#e9eef8", 0.34), S("#22305c", 0.36)
COPPER = S("#ff9a5c", 0.28, 1.0, tex="metal")

# top, side, edge trim, glow, dark parts
AREAS = {
    "hub": dict(top=S("#4a6fb8", 0.42, tex="panel"), side=S("#2b3f78", 0.4, 0.2, tex="panel"), rim=S("#dfe8f8", 0.3), lit=glow("#45d8ff"), dark=DARK),
    "w1": dict(top=S("#2fbf74", 0.42, tex="pcb"), side=S("#16573f", 0.5, tex="pcb"), rim=S("#ffc84a", 0.24, 0.9, tex="metal"), lit=glow("#8dff5a"), dark=S("#0f3329", 0.5)),
    "w2": dict(top=S("#7fa0ff", 0.32, tex="memory"), side=S("#4450b8", 0.4, tex="memory"), rim=S("#f0f4ff", 0.26), lit=glow("#4fe0ff"), dark=S("#252a66", 0.45)),
    "w3": dict(top=S("#b98aff", 0.3, tex="pixel"), side=S("#5a34b8", 0.36, tex="facet"), rim=S("#ff8ad8", 0.26), lit=glow("#ff4fd0"), dark=S("#2a1660", 0.4)),
    "w4": dict(top=S("#ff9c62", 0.3, 0.75, tex="core"), side=S("#6e3a44", 0.42, 0.3, tex="panel"), rim=S("#d5dcea", 0.24, 0.95, tex="metal"), lit=glow("#ffb02e"), dark=S("#3a1a26", 0.45)),
    "w5": dict(top=S("#a9c0e8", 0.28, 0.6, tex="sector"), side=S("#2f4a86", 0.34, 0.5, tex="sector"), rim=S("#f4f7ff", 0.2, 0.8, tex="metal"), lit=glow("#3ae0ff"), dark=S("#14244a", 0.4)),
    "w6": dict(top=S("#2a5a48", 0.2, tex="code"), side=S("#1a2c44", 0.24, tex="code"), rim=S("#9a4dff", 0.2, 0.2), lit=glow("#4dff7a"), dark=S("#0c1420", 0.25)),
}


def corners(k, a, z, fn):
    for x in (-1, 1):
        for y in (-1, 1):
            fn(x, y, z)


def trim_bits(k, key, a, z=0.0):
    """Corner fittings, different in every area. Corners keep their shape when a piece is stretched."""
    if key == "w1":
        corners(k, a, z, lambda x, y, z: (k.cyl(GOLD, 0.12, 0.05, (0.82 * x, 0.82 * y, z + 0.01), n=18, bev=0.012), k.cyl(DARK, 0.06, 0.06, (0.82 * x, 0.82 * y, z + 0.012), n=12, bev=0)))
    elif key == "w2":
        corners(k, a, z, lambda x, y, z: k.box(a["rim"], (0.24, 0.24, 0.1), (0.9 * x, 0.9 * y, z - 0.02), r=0.04, seg=3))
    elif key == "w3":
        corners(k, a, z, lambda x, y, z: k.box(a["lit"], (0.13, 0.13, 0.13), (0.95 * x, 0.95 * y, z - 0.05), r=0.02, seg=1))
    elif key == "w4":
        corners(k, a, z, lambda x, y, z: (k.box(a["rim"], (0.34, 0.34, 0.07), (0.85 * x, 0.85 * y, z), r=0.03), k.cyl(STEEL, 0.075, 0.07, (0.85 * x, 0.85 * y, z + 0.05), n=6, bev=0.01)))
    elif key == "w5":
        corners(k, a, z, lambda x, y, z: (k.cyl(a["rim"], 0.16, 0.05, (0.84 * x, 0.84 * y, z + 0.005), n=22, bev=0.012), k.cyl(DARK, 0.07, 0.056, (0.84 * x, 0.84 * y, z + 0.006), n=6, bev=0)))
    elif key == "w6":
        corners(k, a, z, lambda x, y, z: (k.box(a["rim"], (0.18, 0.18, 0.18), (0.97 * x, 0.97 * y, z - 0.12), r=0.01, seg=1), k.box(a["lit"], (0.09, 0.09, 0.09), (1.08 * x, 0.9 * y, z - 0.3), r=0.005, seg=1)))
    else:
        corners(k, a, z, lambda x, y, z: k.box(a["rim"], (0.3, 0.3, 0.12), (0.88 * x, 0.88 * y, z - 0.03), r=0.05, seg=3))


def block(key):
    def make(k):
        a = AREAS[key]
        r = 0.02 if key in ("w3", "w6") else 0.09
        k.box(a["top"], (2, 2, 0.32), (0, 0, -0.16), r=r, seg=3)
        k.box(a["lit"], (1.93, 1.93, 0.05), (0, 0, -0.36), r=0.012, seg=1)
        k.box(a["rim"], (1.98, 1.98, 0.09), (0, 0, -0.43), r=0.03)
        k.box(a["side"], (1.86, 1.86, 1.5), (0, 0, -1.2), r=0.05)
        k.box(a["dark"], (2, 2, 0.16), (0, 0, -1.92), r=0.04)
        trim_bits(k, key, a)
        return dict(ground=False, reach=0.35)
    return make


def slab(key):
    def make(k):
        a = AREAS[key]
        r = 0.02 if key in ("w3", "w6") else 0.08
        k.box(a["top"], (2, 2, 0.24), (0, 0, -0.12), r=r, seg=3)
        k.box(a["lit"], (1.92, 1.92, 0.05), (0, 0, -0.265), r=0.012, seg=1)
        k.box(a["rim"], (1.96, 1.96, 0.08), (0, 0, -0.32), r=0.03)
        k.box(a["dark"], (1.6, 1.6, 0.16), (0, 0, -0.42), r=0.05, taper=(1.12, 1.12))
        trim_bits(k, key, a)
        corners(k, a, 0, lambda x, y, z: k.cyl(a["lit"], 0.09, 0.05, (0.62 * x, 0.62 * y, -0.51), n=14, bev=0.01))
        return dict(ground=False, reach=0.3)
    return make


def disc(key):
    def make(k):
        a = AREAS[key]
        n = 44
        k.lathe(a["top"], [(0.01, 0), (0.6, 0), (0.93, 0), (0.985, -0.03), (1, -0.08), (1, -0.2), (0.97, -0.23)], n=n)
        k.ring(a["lit"], 0.965, 0.028, (0, 0, -0.27), n=n, m=6)
        k.lathe(a["rim"], [(0.5, -0.28), (0.96, -0.28), (0.98, -0.33), (0.94, -0.38), (0.5, -0.38)], n=n)
        k.lathe(a["dark"], [(0.4, -0.36), (0.86, -0.36), (0.74, -0.5), (0.4, -0.5)], n=n)
        k.ring(a["rim"], 0.9, 0.022, (0, 0, 0.0), n=n, m=6)
        return dict(ground=False, reach=0.3)
    return make


# ---------------------------------------------------------------- World 1: motherboard
def capacitor(k, c="#3f6bff", h=2.4, r=0.6):
    k.cyl(DARK, r * 1.12, 0.14, (0, 0, 0.07), n=32, bev=0.04)
    k.cyl(S(c, 0.26), r, h, (0, 0, h / 2 + 0.1), n=32, bev=0.09)
    k.box(PALE, (r * 0.5, 0.03, h * 0.82), (0, -r * 0.985, h / 2 + 0.08), r=0.01, seg=1)
    for i in range(4):
        k.box(DARK, (r * 0.26, 0.036, 0.05), (0, -r * 0.99, h * 0.3 + i * h * 0.15), r=0.01, seg=1)
    k.cyl(S("#dfe6f2", 0.22, 1, tex="metal"), r * 0.86, 0.05, (0, 0, h + 0.1), n=32, bev=0.02)
    for a in (0, 60, 120):
        k.box(S("#8a94aa", 0.3, 0.8), (r * 1.3, 0.04, 0.03), (0, 0, h + 0.13), (0, 0, a), 0.01, 1)
    k.ring(S(c, 0.26), r * 0.93, 0.035, (0, 0, h + 0.08), n=32)


def capacitor_gold(k):
    capacitor(k, "#ff8a2e", 1.3, 0.42)


def chip(k):
    k.box(S("#3a4058", 0.5, tex="chip", uv=2.6), (2.6, 2.6, 0.5), (0, 0, 0.42), r=0.06, seg=3)
    for i in range(7):
        for r in range(4):
            a, t = math.radians(r * 90), (i - 3) * 0.34
            x, y = math.cos(a) * 1.42 - math.sin(a) * t, math.sin(a) * 1.42 + math.cos(a) * t
            k.box(GOLD, (0.3, 0.13, 0.07), (x, y, 0.36), (0, 0, r * 90), 0.02, 1)
            k.box(GOLD, (0.07, 0.13, 0.36), (x + math.cos(a) * 0.15, y + math.sin(a) * 0.15, 0.18), (0, 0, r * 90), 0.02, 1)


def resistor(k):
    k.tube(S("#e8c98a", 0.45), [(-0.75, 0, 0.55), (-0.6, 0, 0.55), (-0.4, 0, 0.55), (0.4, 0, 0.55), (0.6, 0, 0.55), (0.75, 0, 0.55)], [0.1, 0.32, 0.25, 0.25, 0.32, 0.1], 18, sub=3)
    for x, c in ((-0.34, "#d83a3a"), (-0.14, "#8a4ae0"), (0.06, "#2a2a34"), (0.36, "#ffc648")):
        k.cyl(S(c, 0.4), 0.262, 0.1, (x, 0, 0.55), (0, 90, 0), n=20, bev=0.01)
    for s in (1, -1):
        k.tube(STEEL, [(0.7 * s, 0, 0.55), (1.0 * s, 0, 0.52), (1.08 * s, 0, 0.3), (1.08 * s, 0, 0)], 0.05, 8)


def coil(k):
    k.box(DARK, (1.7, 1.7, 0.2), (0, 0, 0.1), r=0.06, seg=3)
    k.ring(S("#4a5068", 0.6), 0.55, 0.24, (0, 0, 0.5), n=36, m=12)
    for i in range(18):
        a = i * TAU / 18
        k.ring(COPPER, 0.28, 0.05, (0.55 * math.cos(a), 0.55 * math.sin(a), 0.5), (90, 0, math.degrees(a)), 14, 6)


def led(k):
    k.lathe(S("#ff4d7a", 0.1, 0, 0.6), [(0.34, 0.3), (0.34, 0.9), (0.27, 1.16), (0.14, 1.3), (0.02, 1.34)], n=26)
    k.cyl(PALE, 0.42, 0.14, (0, 0, 0.28), n=26, bev=0.03)
    for x in (-0.14, 0.14):
        k.cyl(STEEL, 0.035, 0.3, (x, 0, 0.12), n=8)


def circuit_tree(k, seed=3, leaf="#6dff9a", trunk=S("#ff9a5c", 0.28, 1.0, tex="metal")):
    """A tree of copper traces. Every branch splits into smaller ones."""
    rnd = random.Random(seed)
    lits = [S(leaf, 0.16, 0, 0.55), S(leaf, 0.2, 0, 0.25)]

    def grow(p, d, L, r, n):
        q = p + d * L * 0.5 + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), 0.4)) * L * 0.07
        e = p + d * L
        k.tube(trunk, [p, q, e], [r, r * 0.84, r * 0.68], 8 if n > 2 else 6, sub=2)
        if n == 0:
            k.rock(rnd.choice(lits), (rnd.uniform(0.24, 0.36),) * 2 + (0.2,), e, (0, 0, rnd.uniform(0, 360)), rnd.random() * 9, 0.3, 1)
            return
        k.ball(GOLD, r * 1.05, e, sub=1)
        side = d.orthogonal().normalized()
        side.rotate(__import__("mathutils").Quaternion(d, rnd.uniform(0, TAU)))
        m = 3 if n >= 2 else 2
        for i in range(m):
            s = side.copy()
            s.rotate(__import__("mathutils").Quaternion(d, i * TAU / m))
            nd = (d * 0.75 + s * rnd.uniform(0.5, 0.75) + Vector((0, 0, 0.18))).normalized()
            grow(e, nd, L * rnd.uniform(0.66, 0.8), r * 0.62, n - 1)
    k.lathe(trunk, [(0.4, 0), (0.3, 0.06), (0.2, 0.2), (0.16, 0.34)], n=14)
    grow(Vector((0, 0, 0.2)), Vector((0, 0, 1)), 1.35, 0.17, 3)
    return dict(reach=0.8)


def socket(k):
    """A processor in its socket, a big landmark."""
    k.box(PALE, (6, 6, 0.5), (0, 0, 0.25), r=0.12, seg=3)
    k.box(DARK, (5.3, 5.3, 0.56), (0, 0, 0.3), r=0.06)
    k.box(S("#2fbf74", 0.42, tex="pcb"), (4.7, 4.7, 0.3), (0, 0, 0.66), r=0.05)
    k.box(S("#d5dcea", 0.2, 0.95, tex="metal"), (3.5, 3.5, 0.34), (0, 0, 0.94), r=0.14, seg=4)
    k.box(glow("#8dff5a"), (1.5, 0.2, 0.06), (0, 0.3, 1.11), r=0.02, seg=1)
    k.box(glow("#8dff5a"), (0.9, 0.2, 0.06), (-0.3, -0.2, 1.11), r=0.02, seg=1)
    k.tube(STEEL, [(3.1, -2.4, 0.4), (3.2, 0, 0.55), (3.1, 2.4, 0.5), (2.6, 2.9, 0.6)], 0.09, 10)
    for i in range(16):
        k.box(GOLD, (0.14, 0.3, 0.06), (-2.2 + i * 0.29, -2.14, 0.82), r=0.02, seg=1)
        k.box(GOLD, (0.14, 0.3, 0.06), (-2.2 + i * 0.29, 2.14, 0.82), r=0.02, seg=1)


def heatsink(k, c=S("#dfe6f2", 0.24, 1, tex="metal")):
    k.box(DARK, (2.6, 2.6, 0.24), (0, 0, 0.12), r=0.05)
    for i in range(9):
        k.box(c, (0.11, 2.4, 1.7), (-1.12 + i * 0.28, 0, 1.0), r=0.03, seg=1)
    for y in (-0.7, 0.7):
        k.tube(COPPER, [(-1.4, y, 0.3), (-1.55, y, 1.2), (0, y, 1.98), (1.55, y, 1.2), (1.4, y, 0.3)], 0.1, 10)


def usb_port(k):
    k.box(STEEL, (3.2, 2.0, 1.7), (0, 0, 0.85), r=0.12, seg=3)
    k.box(BLACK, (2.7, 0.3, 1.2), (0, -0.92, 0.85), r=0.05)
    k.box(S("#3f8bff", 0.35), (2.3, 0.5, 0.36), (0, -0.85, 1.1), r=0.04)
    for i in range(4):
        k.box(GOLD, (0.26, 0.52, 0.06), (-0.78 + i * 0.52, -0.86, 0.9), r=0.015, seg=1)


# ---------------------------------------------------------------- World 2: memory
def ram_stick(k, c="#2f58d8"):
    k.box(S(c, 0.42, tex="pcb"), (4.2, 0.24, 2.0), (0, 0, 1.25), r=0.05)
    for i in range(4):
        for s in (1, -1):
            k.box(S("#2a2f48", 0.5, tex="chip", uv=0.85), (0.8, 0.16, 1.0), (-1.5 + i, 0.17 * s, 1.45), r=0.03)
    for i in range(18):
        if i != 8:
            k.box(GOLD, (0.15, 0.27, 0.36), (-1.95 + i * 0.23, 0, 0.36), r=0.02, seg=1)
    k.box(DARK, (4.6, 0.7, 0.3), (0, 0, 0.15), r=0.06)
    for s in (1, -1):
        k.box(PALE, (0.22, 0.5, 0.9), (2.24 * s, 0, 0.5), r=0.06)
    k.box(glow("#4fe0ff"), (3.8, 0.28, 0.08), (0, 0, 2.24), r=0.03)


def ram_rgb(k):
    ram_stick(k, "#7a3ce0")
    k.box(glow("#ff6ae0"), (4.0, 0.36, 0.3), (0, 0, 2.36), r=0.1, seg=3)


def memory_tower(k):
    for i in range(5):
        w = 2.4 - i * 0.24
        k.box(S("#5b6ff0" if i % 2 else "#eef2ff", 0.34, tex="memory"), (w, w, 1.0), (0, 0, 0.55 + i * 1.1), (0, 0, i * 8), 0.09, 3)
        k.box(glow("#4fe0ff" if i % 2 else "#ff8ae8"), (w * 0.94, w * 0.94, 0.12), (0, 0, 1.1 + i * 1.1), (0, 0, i * 8), 0.03, 1)
    k.cyl(STEEL, 0.05, 1.0, (0, 0, 6.0), n=10)
    k.ball(glow("#ff8ae8"), 0.14, (0, 0, 6.5), sub=2)


def data_cube(k):
    """Floats. A cube of cubes with a light inside."""
    k.box(glow("#4fe0ff"), (0.7, 0.7, 0.7), r=0.05)
    for x in (-1, 1):
        for y in (-1, 1):
            for z in (-1, 1):
                k.box(S("#eef2ff", 0.22), (0.5, 0.5, 0.5), (0.34 * x, 0.34 * y, 0.34 * z), r=0.09, seg=3)
    return dict(ground=False)


def memory_bush(k):
    rnd = random.Random(5)
    for i in range(14):
        a, r = rnd.uniform(0, TAU), rnd.uniform(0.05, 0.6)
        w = rnd.uniform(0.2, 0.44)
        k.box(S(rnd.choice(["#8aa4ff", "#c4d2ff", "#ff9ae4", "#6ae6ff"]), 0.25, 0, rnd.choice([0, 0, 0.5])), (w, w, w), (r * math.cos(a), r * math.sin(a), w / 2 + rnd.uniform(0, 0.5) * (1 - r)), (0, 0, rnd.uniform(0, 90)), 0.05)


def memory_arch(k):
    for s in (1, -1):
        k.box(S("#4450b8", 0.4, tex="memory"), (0.9, 1.0, 3.6), (2.0 * s, 0, 1.8), r=0.1, seg=3)
        k.box(glow("#4fe0ff"), (0.94, 0.3, 3.0), (2.0 * s, 0, 1.8), r=0.03, seg=1)
    k.box(S("#eef2ff", 0.3, tex="memory"), (5.2, 1.2, 0.8), (0, 0, 3.9), r=0.12, seg=3)
    k.box(glow("#ff8ae8"), (4.4, 1.24, 0.12), (0, 0, 3.9), r=0.03, seg=1)


# ---------------------------------------------------------------- World 3: graphics
def gpu_fan(k):
    k.box(S("#33285e", 0.34), (3.6, 0.9, 3.6), (0, 0, 1.9), r=0.3, seg=4)
    for i, c in enumerate(("#ff4fd0", "#ffb02e", "#4dffb8", "#4fb8ff", "#a45aff", "#ff5a7a")):
        k.ring(glow(c), 1.5, 0.07, (0, -0.44, 1.9), (90, 0, 0) if False else (90, i * 60, 0), 12, 6, arc=58)
    k.cyl(BLACK, 1.42, 0.1, (0, -0.44, 1.9), (90, 0, 0), n=40, bev=0)
    for i in range(9):
        a = i * TAU / 9
        k.box(S("#5a4a9a", 0.3), (1.05, 0.05, 0.42), (0.82 * math.cos(a), -0.52, 1.9 + 0.82 * math.sin(a)), (24, -math.degrees(a), 0), 0.02, 1)
    k.cyl(PALE, 0.36, 0.2, (0, -0.52, 1.9), (90, 0, 0), n=26, bev=0.05)
    k.cyl(glow("#ff4fd0"), 0.2, 0.24, (0, -0.52, 1.9), (90, 0, 0), n=20)


def crystal(k, c1="#ff8ad8", c2="#8a5aff"):
    for i, (x, y, h, r, t) in enumerate(((0, 0, 2.6, 0.5, 0), (0.55, 0.1, 1.7, 0.36, 16), (-0.5, 0.2, 1.4, 0.32, -18), (0.1, -0.5, 1.1, 0.3, 6), (-0.2, 0.55, 1.5, 0.32, -6))):
        s = S(c1 if i % 2 else c2, 0.08, 0, 0.18)
        k.cyl(s, r, h * 0.75, (x, y, h * 0.37), (0, t, i * 40), r * 0.86, 6, 0, smooth=False)
        k.cyl(s, r * 0.86, h * 0.3, (x + math.sin(math.radians(t)) * h * 0.52, y, h * 0.37 + math.cos(math.radians(t)) * h * 0.52), (0, t, i * 40), 0.02, 6, 0, smooth=False)


def crystal_teal(k):
    crystal(k, "#4dffd0", "#2f8aff")


def poly_tree(k):
    k.cyl(S("#7a4ad8", 0.5), 0.2, 1.3, (0, 0, 0.6), n=6, r2=0.13, bev=0, smooth=False)
    for i, (z, r) in enumerate(((1.4, 1.05), (2.2, 0.8), (2.9, 0.5))):
        k.cyl(S(("#2fe0b0", "#4dffc8", "#a0ffe4")[i], 0.35), r, 1.1, (0, 0, z), (0, 0, i * 25), 0.03, 7, 0, smooth=False)


def pixel_cloud(k):
    for x, y, z, w, h in ((0, 0, 0, 2.4, 0.8), (0.9, 0.2, 0.4, 1.3, 1.0), (-0.7, 0.1, 0.55, 1.5, 1.2), (0.1, 0.1, 0.9, 1.0, 0.8), (-1.5, 0, 0, 0.8, 0.5), (1.6, 0, 0, 0.7, 0.45)):
        k.box(S("#ffffff", 0.5, 0, 0.15), (w, 1.1, h), (x, y, z), r=0.02, seg=1)
    return dict(ground=False)


def primitives(k):
    """The first things anybody ever renders."""
    k.box(PALE, (3.2, 1.5, 0.3), (0, 0, 0.15), r=0.06)
    k.box(S("#ff5a7a", 0.2), (0.9, 0.9, 0.9), (-1.0, 0, 0.78), (0, 0, 28), 0.03)
    k.ball(S("#4fb8ff", 0.05, 0.9), 0.5, (0.05, 0, 0.8), sub=4)
    k.cyl(S("#ffd23c", 0.25), 0.5, 1.1, (1.05, 0, 0.85), n=28, r2=0.01, bev=0)


def rgb_pole(k):
    k.cyl(DARK, 0.3, 0.2, (0, 0, 0.1), n=20, bev=0.04)
    for i, c in enumerate(("#ff3a5a", "#4dff7a", "#3f8bff", "#ff3a5a", "#4dff7a", "#3f8bff")):
        k.cyl(glow(c), 0.12, 0.42, (0, 0, 0.45 + i * 0.46), n=16)
        k.ring(STEEL, 0.13, 0.03, (0, 0, 0.67 + i * 0.46), n=18, m=6)


def easel(k):
    """A half-painted texture."""
    for x, y in ((-0.8, 0), (0.8, 0), (0, 0.8)):
        k.tube(S("#c98a4a", 0.6), [(x, y, 0), (x * 0.3, y * 0.2, 3.1)], 0.07, 8, sub=1)
    k.box(PALE, (2.2, 0.12, 1.7), (0, -0.1, 1.9), (-8, 0, 0), 0.03)
    for i in range(5):
        for j in range(4):
            if (i + j * 2) % 5 != 0:
                k.box(S(("#ff6ad0", "#7a5cff", "#4dffd0", "#ffd23c")[(i * j + i) % 4], 0.4), (0.38, 0.05, 0.36), (-0.8 + i * 0.4, -0.18 + (j - 1.5) * 0.055, 1.33 + j * 0.38), (-8, 0, 0), 0.01, 1)


# ---------------------------------------------------------------- World 4: processor
def gear(k, c=S("#d5a05a", 0.3, 0.9, tex="metal"), r=1.6, n=14):
    pts = []
    for i in range(n):
        for t, q in ((0.0, 0.84), (0.2, 1.0), (0.5, 1.0), (0.7, 0.84)):
            a = (i + t) * TAU / n
            pts.append((r * q * math.cos(a), r * q * math.sin(a)))
    k.plate(c, pts, 0.4, (0, 0, 0), (90, 0, 0), 0.03, seg=1)
    k.ring(DARK, r * 0.62, 0.07, (0, 0, 0.2), n=36, m=6)
    k.ring(DARK, r * 0.62, 0.07, (0, 0, -0.2), n=36, m=6)
    k.cyl(STEEL, r * 0.24, 0.6, n=24, bev=0.04)
    for i in range(6):
        a = i * TAU / 6
        for z in (0.2, -0.2):
            k.cyl(BLACK, r * 0.13, 0.03, (r * 0.43 * math.cos(a), r * 0.43 * math.sin(a), z), n=16, bev=0)
    return dict(ground=False)


def gear_steel(k):
    return gear(k, S("#b8c4da", 0.26, 1, tex="metal"), 1.2, 10)


def clock_tower(k):
    k.box(S("#6e3a44", 0.42, 0.3, tex="panel"), (3.0, 3.0, 6.4), (0, 0, 3.2), r=0.16, seg=3, taper=(0.84, 0.84))
    for z in (0.3, 3.0, 6.3):
        k.box(STEEL, (3.2 - z * 0.06, 3.2 - z * 0.06, 0.3), (0, 0, z), r=0.08)
    k.box(S("#8a4a50", 0.4, 0.3, tex="panel"), (3.0, 3.0, 2.8), (0, 0, 7.9), r=0.2, seg=3)
    for r in range(4):
        a = math.radians(r * 90)
        x, y = math.sin(a) * 1.52, -math.cos(a) * 1.52
        k.cyl(GOLD, 1.18, 0.14, (x, y, 7.9), (90, 0, r * 90), n=36, bev=0.04)
        k.cyl(S("#fff2d0", 0.3, 0, 0.55), 1.0, 0.18, (x, y, 7.9), (90, 0, r * 90), n=36, bev=0.01)
        X, Y = math.sin(a) * 1.63, -math.cos(a) * 1.63
        k.box(BLACK, (0.1, 0.05, 0.8), (X, Y, 8.2), (0, 0, r * 90), 0.02, 1)
        k.box(BLACK, (0.55, 0.05, 0.1), (X + math.cos(a) * 0.25, Y + math.sin(a) * 0.25, 7.9), (0, 0, r * 90), 0.02, 1)
    k.cyl(COPPER, 2.2, 2.0, (0, 0, 10.2), (0, 0, 45), 0.08, 4, 0.0, smooth=False)
    k.ball(glow("#ffb02e"), 0.24, (0, 0, 11.3), sub=2)
    return dict(reach=1.2)


def cooler_tower(k):
    k.box(DARK, (2.8, 2.0, 0.4), (0, 0, 0.2), r=0.08)
    for i in range(16):
        k.box(S("#dfe6f2", 0.22, 1, tex="metal"), (3.0, 1.9, 0.06), (0, 0, 0.6 + i * 0.26), r=0.015, seg=1)
    for x in (-1.0, -0.35, 0.35, 1.0):
        k.cyl(COPPER, 0.12, 4.9, (x, 0.2, 2.7), n=14)
        k.ball(COPPER, 0.13, (x, 0.2, 5.15), sub=2)
    k.box(S("#33405e", 0.35), (2.9, 0.5, 3.0), (0, -1.2, 2.4), r=0.12, seg=3)
    k.ring(glow("#ffb02e"), 1.24, 0.05, (0, -1.46, 2.4), (90, 0, 0), 40, 6)
    k.cyl(BLACK, 1.2, 0.06, (0, -1.44, 2.4), (90, 0, 0), n=36, bev=0)
    for i in range(7):
        a = i * TAU / 7
        k.box(S("#7a8ab0", 0.3), (0.86, 0.05, 0.4), (0.7 * math.cos(a), -1.5, 2.4 + 0.7 * math.sin(a)), (24, -math.degrees(a), 0), 0.02, 1)


def pipe_stack(k):
    for i, (x, h, c) in enumerate(((-0.7, 2.6, "#ff7a4a"), (0, 3.4, "#d5dcea"), (0.7, 2.1, "#ff7a4a"))):
        s = S(c, 0.25, 0.9, tex="metal")
        k.tube(s, [(x, 0, 0), (x, 0, h * 0.6), (x, 0, h), (x, -0.4, h + 0.3), (x, -1.0, h + 0.3)], 0.24, 14)
        for z in (0.2, h * 0.55):
            k.ring(STEEL, 0.26, 0.07, (x, 0, z), n=20)
        k.cyl(STEEL, 0.32, 0.12, (x, -1.05, h + 0.3), (90, 0, 0), n=20)
    k.ring(S("#d83a3a", 0.35), 0.26, 0.05, (0, -0.36, 1.7), (90, 0, 0), 20, 8)
    k.tube(STEEL, [(0, 0, 1.7), (0, -0.36, 1.7)], 0.05, 8, sub=1)


def piston(k):
    k.cyl(DARK, 0.9, 0.5, (0, 0, 0.25), n=30, bev=0.08)
    k.cyl(S("#8a4a50", 0.35, 0.5, tex="metal"), 0.66, 1.6, (0, 0, 1.2), n=30, bev=0.06)
    k.cyl(STEEL, 0.34, 1.5, (0, 0, 2.4), n=24)
    k.cyl(COPPER, 0.76, 0.36, (0, 0, 3.2), n=30, bev=0.07)
    k.ring(glow("#ffb02e"), 0.67, 0.04, (0, 0, 1.5), n=32, m=6)


def furnace(k):
    k.box(S("#5a2a36", 0.45, 0.3, tex="panel"), (2.4, 2.0, 2.3), (0, 0, 1.15), r=0.16, seg=3)
    k.box(BLACK, (1.5, 0.2, 1.0), (0, -0.95, 0.9), r=0.05)
    k.box(glow("#ff7a1e"), (1.3, 0.16, 0.8), (0, -0.98, 0.9), r=0.05)
    for i in range(5):
        k.box(DARK, (0.08, 0.1, 1.0), (-0.56 + i * 0.28, -1.08, 0.9), r=0.02, seg=1)
    k.tube(DARK, [(0.6, 0.3, 2.2), (0.6, 0.3, 3.4)], [0.3, 0.24], 16, sub=1)
    k.ring(STEEL, 0.27, 0.06, (0.6, 0.3, 3.3), n=22)


# ---------------------------------------------------------------- World 5: storage
def platter_stack(k):
    k.cyl(DARK, 2.0, 0.4, (0, 0, 0.2), n=48, bev=0.08)
    for i in range(4):
        k.cyl(S("#dfe8fa", 0.06, 1), 2.3, 0.1, (0, 0, 0.8 + i * 0.7), n=56, bev=0.02)
        k.ring(glow("#3ae0ff"), 2.3, 0.025, (0, 0, 0.8 + i * 0.7), n=56, m=6)
    k.cyl(STEEL, 0.6, 3.0, (0, 0, 1.6), n=28, bev=0.06)
    k.cyl(GOLD, 0.3, 0.2, (0, 0, 3.15), n=20)
    for i in range(4):
        k.plate(STEEL, [(0, -0.2), (2.2, -0.08), (2.2, 0.08), (0, 0.2)], 0.07, (2.7, 0.6, 0.95 + i * 0.7), (90, 0, 200), 0.02)
    k.cyl(DARK, 0.3, 3.2, (2.8, 0.64, 1.7), n=20)


def server_rack(k):
    k.box(S("#1c2a50", 0.35, 0.4), (2.2, 1.6, 4.6), (0, 0, 2.3), r=0.1, seg=3)
    for i in range(8):
        z = 0.55 + i * 0.5
        k.box(S("#5a6ea8", 0.34, 0.5, tex="metal"), (1.9, 0.14, 0.42), (0, -0.8, z), r=0.04)
        for j in range(3):
            k.box(glow(("#3ae0ff", "#4dffa0", "#ffb02e")[(i * 2 + j) % 3]), (0.1, 0.05, 0.07), (0.45 + j * 0.17, -0.88, z), r=0.012, seg=1)
        k.box(BLACK, (0.9, 0.05, 0.16), (-0.36, -0.87, z), r=0.02, seg=1)


def folder(k):
    y, y2 = S("#ffc23c", 0.5), S("#ffdf8a", 0.5)
    k.plate(y, [(-1.3, 0), (1.3, 0), (1.3, 1.7), (-0.2, 1.7), (-0.4, 1.95), (-1.3, 1.95)], 0.16, (0, 0.14, 0.02), (8, 0, 0), 0.03)
    k.box(WHITE, (2.3, 0.06, 1.6), (0, 0.0, 0.95), (3, 0, 2), 0.01, 1)
    k.box(y2, (2.6, 0.14, 1.5), (0, -0.16, 0.77), (-8, 0, 0), 0.04)


def file_sheet(k):
    """A floating document."""
    k.plate(WHITE, [(-0.7, -0.9), (0.7, -0.9), (0.7, 0.55), (0.35, 0.9), (-0.7, 0.9)], 0.08, r=0.015)
    k.plate(S("#a9c0e8", 0.4), [(0.35, 0.55), (0.7, 0.55), (0.35, 0.9)], 0.1, r=0.01)
    for i, w in enumerate((0.7, 1.0, 0.9, 1.0, 0.5)):
        k.box(S("#3f6bd8", 0.4), (w, 0.1, 0.07), (-0.5 + w / 2, 0, 0.4 - i * 0.25), r=0.01, seg=1)
    return dict(ground=False)


def ssd(k):
    k.box(S("#22305c", 0.3, 0.5, tex="metal"), (2.8, 1.9, 0.5), (0, 0, 0.25), r=0.08, seg=3)
    k.box(S("#ffffff", 0.4), (1.8, 1.2, 0.52), (-0.2, 0, 0.255), r=0.03, seg=1)
    k.box(glow("#3ae0ff"), (1.8, 0.2, 0.53), (-0.2, -0.36, 0.256), r=0.02, seg=1)
    for i in range(10):
        k.box(GOLD, (0.3, 0.08, 0.06), (1.35, -0.7 + i * 0.155, 0.3), r=0.01, seg=1)


def recycle_bin(k):
    k.lathe(S("#8fd8ff", 0.2, 0.1), [(0.62, 0), (0.86, 1.7), (0.92, 1.76), (0.86, 1.82), (0.78, 1.74), (0.56, 0.1), (0.01, 0.08)], n=30)
    k.ring(PALE, 0.88, 0.06, (0, 0, 1.76), n=34)
    for i in range(3):
        a = math.radians(i * 120 - 90)
        k.plate(S("#2f7ad8", 0.35), [(-0.26, -0.08), (0.1, -0.08), (0.1, -0.2), (0.32, 0.03), (0.1, 0.24), (0.1, 0.1), (-0.26, 0.1)], 0.05, (0.26 * math.cos(a), -0.8, 0.9 + 0.26 * math.sin(a)), (-6, 120 * i, 0), 0.01, seg=1)
    k.rock(WHITE, 0.4, (0.1, 0.1, 1.75), seed=3)
    k.rock(S("#ffe9a8", 0.6), 0.34, (-0.3, -0.1, 1.8), seed=8)


def tape_reel(k):
    k.ring(S("#5a3a2a", 0.4), 0.8, 0.26, (0, 0, 1.5), (90, 0, 0), 40, 12, scale=(1, 1, 0.8))
    for y in (-0.26, 0.26):
        k.ring(STEEL, 1.3, 0.07, (0, y, 1.5), (90, 0, 0), 44, 8)
        k.cyl(STEEL, 0.32, 0.08, (0, y, 1.5), (90, 0, 0), n=26)
        for i in range(3):
            k.box(STEEL, (1.1, 0.06, 0.3), (0.75 * math.cos(i * TAU / 3 + 0.5), y, 1.5 + 0.75 * math.sin(i * TAU / 3 + 0.5)), (0, -math.degrees(i * TAU / 3 + 0.5), 0), 0.03, 1)
    k.box(DARK, (1.4, 1.0, 0.3), (0, 0, 0.12), r=0.06)


# ---------------------------------------------------------------- The Matrix
def broken_window(k):
    k.box(S("#22305c", 0.3), (2.6, 0.16, 1.9), (0, 0, 0.95), (0, 7, 0), 0.05, 3)
    k.box(S("#7a4dff", 0.2, 0, 0.5), (2.4, 0.18, 1.45), (0.02, 0, 0.82), (0, 7, 0), 0.02, 1)
    k.box(glow("#4dff7a"), (2.4, 0.18, 0.18), (-0.1, 0, 1.68), (0, 7, 0), 0.02, 1)
    for i in range(5):
        k.box(S("#4dff7a", 0.2, 0, 0.8), (0.24, 0.24, 0.24), (1.5 + 0.3 * (i % 2), 0.1 * i, 0.3 + i * 0.42), (i * 20, i * 30, 0), 0.01, 1)
    return dict(ground=False)


def code_pillar(k):
    for i in range(7):
        k.box(S("#2a5a48" if i % 2 else "#4a2a8a", 0.2, tex="code", uv=1.6), (1.1 + 0.2 * (i % 3), 1.1 + 0.2 * ((i + 1) % 3), 0.9), (0.12 * ((i * 7) % 3 - 1), 0.12 * ((i * 5) % 3 - 1), 0.45 + i * 0.92), (0, 0, (i * 37) % 24 - 12), 0.02, 1)
        k.box(glow("#4dff7a" if i % 3 else "#ff4fd0"), (1.0, 1.0, 0.05), (0, 0, 0.92 + i * 0.92), r=0.01, seg=1)


def giant_floppy(k):
    k.plate(S("#7a45e8", 0.3), [(-2, 0), (2, 0), (2, 3.6), (1.5, 4), (-2, 4)], 0.36, r=0.06)
    k.box(STEEL, (2.0, 0.44, 1.2), (0, 0, 3.4), r=0.05)
    k.box(BLACK, (0.5, 0.46, 0.8), (0.5, 0, 3.4), r=0.03, seg=1)
    k.box(WHITE, (3.0, 0.42, 1.9), (0, 0, 1.1), r=0.05)
    k.box(glow("#ff4fd0"), (3.0, 0.44, 0.3), (0, 0, 1.9), r=0.03, seg=1)


def glitch_shard(k):
    rnd = random.Random(12)
    for i in range(16):
        w = rnd.uniform(0.15, 0.8)
        k.box(S(rnd.choice(["#4dff7a", "#9a4dff", "#22305c", "#0c1420", "#ff4fd0"]), 0.15, 0, rnd.choice([0, 0.6, 0])), (w, rnd.uniform(0.1, 0.5), rnd.uniform(0.1, 0.9)), (rnd.uniform(-1, 1), rnd.uniform(-0.6, 0.6), rnd.uniform(0.2, 2.6)), r=0.01, seg=1)


def crt(k):
    k.box(S("#d8d0b8", 0.5), (2.2, 1.9, 1.8), (0, 0.1, 1.3), r=0.24, seg=4)
    k.box(DARK, (1.8, 0.2, 1.4), (0, -0.82, 1.34), r=0.14, seg=3)
    k.box(S("#4dff7a", 0.2, 0, 0.6), (1.56, 0.2, 1.16), (0, -0.86, 1.34), r=0.12, seg=3)
    for i in range(4):
        k.box(BLACK, (1.1 - 0.2 * (i % 2), 0.2, 0.07), (-0.1, -0.872, 1.66 - i * 0.2), r=0.01, seg=1)
    k.box(S("#d8d0b8", 0.5), (1.5, 1.2, 0.4), (0, 0.1, 0.2), r=0.08, seg=3)


# ---------------------------------------------------------------- Hub
def cable_bundle(k):
    for i, c in enumerate(("#ff5a4a", "#ffd23c", "#3f8bff", "#38d47a", "#1b2033", "#ff8ad8")):
        y = (i - 2.5) * 0.24
        k.tube(S(c, 0.4), [(-3, y, 0.12), (-1.6, y * 1.3, 0.5 + 0.12 * (i % 3)), (0, y * 0.8, 1.7 + 0.16 * (i % 2)), (1.6, y * 1.2, 0.6 + 0.1 * (i % 3)), (3, y, 0.12)], 0.13, 9, sub=5)
    k.box(DARK, (0.24, 1.6, 0.5), (0, 0, 1.75), r=0.06)


def hologram(k):
    k.cyl(DARK, 1.1, 0.24, (0, 0, 0.12), n=34, bev=0.06)
    k.ring(glow("#45d8ff"), 0.9, 0.04, (0, 0, 0.25), n=40, m=6)
    k.cyl(PALE, 0.5, 0.2, (0, 0, 0.3), n=26, bev=0.04)
    for i in range(3):
        k.ring(glow("#45d8ff"), 0.9 - i * 0.2, 0.02, (0, 0, 1.9), (i * 60, i * 40, 0), 44, 6)
    k.ball(S("#45d8ff", 0.1, 0, 0.8), 0.32, (0, 0, 1.9))


def lamp(k):
    k.cyl(DARK, 0.26, 0.16, (0, 0, 0.08), n=20, bev=0.04)
    k.tube(PALE, [(0, 0, 0.1), (0, 0, 2.2), (0, -0.2, 2.7), (0, -0.7, 2.8)], [0.07, 0.06, 0.06, 0.06], 10)
    k.box(PALE, (0.34, 0.6, 0.12), (0, -0.85, 2.8), r=0.05, seg=3)
    k.box(S("#fff2c8", 0.3, 0, 1), (0.26, 0.5, 0.05), (0, -0.86, 2.73), r=0.02, seg=1)


def cpu_tower(k):
    """The heart of the hub: the processor's tower, 26 meters high."""
    a = AREAS["hub"]
    for i in range(6):
        w = 11 - i * 1.5
        z = i * 3.6
        k.box(a["side"] if i % 2 else S("#5a78c0", 0.38, 0.1, tex="panel"), (w, w, 3.3), (0, 0, z + 1.65), (0, 0, i * 7.5), 0.3, 3)
        k.box(a["rim"], (w + 0.5, w + 0.5, 0.35), (0, 0, z + 3.4), (0, 0, i * 7.5), 0.12)
        k.box(glow("#45d8ff" if i % 2 else "#ffb02e"), (w + 0.1, w + 0.1, 0.18), (0, 0, z + 3.12), (0, 0, i * 7.5), 0.03, 1)
        for r in range(4):
            q = math.radians(r * 90 + i * 7.5)
            k.box(glow("#45d8ff"), (0.5, 0.12, 1.5), (math.sin(q) * (w / 2 + 0.01), -math.cos(q) * (w / 2 + 0.01), z + 1.5), (0, 0, r * 90 + i * 7.5), 0.04, 1)
    k.cyl(GOLD, 1.5, 0.8, (0, 0, 22.2), n=30, bev=0.12)
    k.ball(glow("#45d8ff"), 1.2, (0, 0, 23.8))
    for i in range(3):
        k.ring(GOLD, 1.9 + i * 0.35, 0.09, (0, 0, 23.8), (i * 58, i * 33, 0), 48, 8)
    return dict(reach=2.0)


def far_tower(k):
    """Seen from far away only."""
    rnd = random.Random(2)
    for i in range(7):
        w, h = rnd.uniform(1.6, 3.4), rnd.uniform(5, 15)
        x, y = rnd.uniform(-4, 4), rnd.uniform(-3, 3)
        k.box(S("#7f8cc0", 0.6), (w, w, h), (x, y, h / 2), r=0.1, seg=1)
        for j in range(int(h / 1.6)):
            k.box(S("#ffffff", 0.3, 0, 0.8), (w * 0.7, w + 0.06, 0.16), (x, y, 1 + j * 1.6), r=0, seg=1)
    return dict(ao=False)


MODELS = {}
for key in AREAS:
    MODELS.update({f"block_{key}": block(key), f"slab_{key}": slab(key), f"disc_{key}": disc(key)})
PROPS = {
    "hub": (cable_bundle, hologram, lamp, cpu_tower, far_tower), "w1": (capacitor, capacitor_gold, chip, resistor, coil, led, circuit_tree, socket, heatsink, usb_port), "w2": (ram_stick, ram_rgb, memory_tower, data_cube, memory_bush, memory_arch),
    "w3": (gpu_fan, crystal, crystal_teal, poly_tree, pixel_cloud, primitives, rgb_pole, easel), "w4": (gear, gear_steel, clock_tower, cooler_tower, pipe_stack, piston, furnace), "w5": (platter_stack, server_rack, folder, file_sheet, ssd, recycle_bin, tape_reel),
    "w6": (broken_window, code_pillar, giant_floppy, glitch_shard, crt),
}
for key, fns in PROPS.items():
    for f in fns:
        MODELS[f"prop_{f.__name__}"] = f

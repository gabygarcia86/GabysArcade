"""Collectibles and everything in a level that does something. Moving parts are models of their own."""
import math
import re
from bskit import S
from make_enemies import glow, DARK, BLACK, WHITE, STEEL, GOLD, TAU
NAVY, PALE = S("#27407f", 0.34, 0.2), S("#f1f4fb", 0.3)
CY, PINK, LIME, RED, AMB = glow("#35d8ff"), glow("#ff5ad2"), glow("#8dff5a"), glow("#ff3348"), glow("#ffb02e")


def byte(k):
    """A byte: a little gem with eight bits around it. White, so the game can tint it."""
    k.box(S("#ffffff", 0.12, 0.1, 0.62), (0.2, 0.2, 0.2), r=0.045, seg=2)
    for x in (-1, 1):
        for y in (-1, 1):
            for z in (-1, 1):
                k.box(S("#dfe8ff", 0.16, 0.6), (0.075, 0.075, 0.075), (0.105 * x, 0.105 * y, 0.105 * z), r=0.016, seg=1)
    return dict(ao=False)


def byte_big(k):
    k.cyl(GOLD, 0.34, 0.12, rot=(90, 0, 0), n=28, bev=0.03)
    k.cyl(S("#ffdf7a", 0.2, 0.9, tex="metal"), 0.26, 0.14, rot=(90, 0, 0), n=28, bev=0.01)
    for x, z in ((-0.06, 0),):
        k.box(CY, (0.05, 0.17, 0.26), (x - 0.02, 0, z), r=0.012, seg=1)
    for z in (0.065, -0.065):
        k.ring(CY, 0.062, 0.022, (0.035, 0, z), (90, 0, 0), 14, 6)
        k.ring(CY, 0.062, 0.022, (0.035, -0.066, z), (90, 0, 0), 14, 6)
        k.ring(CY, 0.062, 0.022, (0.035, 0.066, z), (90, 0, 0), 14, 6)
    return dict(ground=False)


def disk(k):
    """A purple floppy disk."""
    pu, dk = S("#7a45e8", 0.3), S("#4a2a9a", 0.35)
    k.plate(pu, [(-0.33, -0.34), (0.33, -0.34), (0.33, 0.26), (0.25, 0.34), (-0.33, 0.34)], 0.07, r=0.018)
    k.box(STEEL, (0.34, 0.085, 0.2), (0.0, 0, 0.235), r=0.012)
    k.box(dk, (0.08, 0.09, 0.13), (0.09, 0, 0.235), r=0.008, seg=1)
    k.box(WHITE, (0.5, 0.082, 0.31), (0, 0, -0.16), r=0.014)
    k.box(PINK, (0.5, 0.086, 0.06), (0, 0, -0.03), r=0.008, seg=1)
    for z in (-0.13, -0.19, -0.25):
        k.box(S("#9aa3c0", 0.6), (0.36, 0.088, 0.014), (0, 0, z), r=0.004, seg=1)
    k.box(BLACK, (0.05, 0.075, 0.05), (-0.27, 0, 0.27), r=0.006, seg=1)
    return dict(ground=False)


def heart(k):
    s = S("#ff3f66", 0.16, 0, 0.25)
    for x in (1, -1):
        k.ball(s, (0.16, 0.11, 0.17), (0.105 * x, 0, 0.07), (0, 24 * x, 0))
    k.box(s, (0.25, 0.17, 0.25), (0, 0, -0.045), (0, 45, 0), 0.075, 4)
    k.ball(glow("#ffd8e2"), (0.045, 0.03, 0.03), (-0.13, -0.09, 0.14), (0, 30, 0), 2)
    return dict(ground=False)


def heart_max(k):
    heart(k)
    k.ring(GOLD, 0.36, 0.035, (0, 0, 0), (90, 0, 0), 36, 10)
    for i in range(8):
        a = i * TAU / 8
        k.box(AMB if i % 2 else GOLD, (0.07, 0.08, 0.07), (0.36 * math.cos(a), 0, 0.36 * math.sin(a)), (0, 45, 0), 0.012)
    return dict(ground=False)


def shield(k):
    b, seam = S("#e0582e", 0.38), S("#ffe0b0", 0.5)
    k.plate(seam, [(-0.26, 0.24), (0, 0.32), (0.26, 0.24), (0.25, -0.04), (0, -0.32), (-0.25, -0.04)], 0.08, r=0.02)
    for z, n, w in ((0.15, 2, 0.2), (0.05, 3, 0.13), (-0.05, 2, 0.17), (-0.15, 1, 0.2)):
        for i in range(n):
            k.box(b, (w, 0.11, 0.08), ((i - (n - 1) / 2) * (w + 0.016), 0, z), r=0.018)
    return dict(ground=False)


def energy(k):
    k.cyl(DARK, 0.13, 0.36, n=20, bev=0.02)
    k.cyl(LIME, 0.137, 0.2, n=20, bev=0.01)
    for z in (0.14, -0.14):
        k.ring(STEEL, 0.13, 0.024, (0, 0, z), n=22)
    k.cyl(GOLD, 0.055, 0.08, (0, 0, 0.21), n=14)
    return dict(ground=False)


def checkpoint(k):
    """An aerial with a save light."""
    k.lathe(PALE, [(0.42, 0), (0.42, 0.08), (0.3, 0.16), (0.16, 0.2), (0.1, 0.3)], n=26)
    k.ring(S("#7f8fb4", 0.24, 0.9, tex="metal"), 0.42, 0.035, (0, 0, 0.05), n=30)
    k.cyl(STEEL, 0.055, 1.5, (0, 0, 0.95), n=12, r2=0.035)
    for z in (0.5, 0.8, 1.1):
        k.ring(NAVY, 0.075, 0.025, (0, 0, z), n=18)
    k.cyl(DARK, 0.09, 0.08, (0, 0, 1.7), n=16)


def checkpoint_top(k):
    k.box(S("#ffffff", 0.3), (0.62, 0.09, 0.44), r=0.05, seg=3)
    k.box(S("#ffffff", 0.2, 0, 1), (0.5, 0.1, 0.32), r=0.03)
    k.box(BLACK, (0.24, 0.11, 0.24), (0, 0, 0), r=0.02)
    k.box(S("#ffffff", 0.2, 0, 1), (0.13, 0.12, 0.08), (0, 0, 0.065), r=0.008, seg=1)
    k.box(S("#ffffff", 0.2, 0, 1), (0.16, 0.12, 0.09), (0, 0, -0.055), r=0.008, seg=1)
    return dict(ground=False)


def portal(k):
    """The way out of a level: a ring of chips. The swirl inside is made by the game."""
    k.ring(DARK, 1.5, 0.2, (0, 0, 1.75), (90, 0, 0), 48, 12)
    for i in range(16):
        a = i * TAU / 16
        k.box(PALE if i % 2 else NAVY, (0.34, 0.5, 0.22), (1.62 * math.cos(a), 0, 1.75 + 1.62 * math.sin(a)), (0, 90 - math.degrees(a), 0), 0.05, 3)
        k.box(CY if i % 2 else AMB, (0.16, 0.53, 0.06), (1.7 * math.cos(a), 0, 1.75 + 1.7 * math.sin(a)), (0, 90 - math.degrees(a), 0), 0.02)
    k.ring(CY, 1.33, 0.035, (0, 0, 1.75), (90, 0, 0), 48, 6)
    k.box(NAVY, (2.2, 1.3, 0.24), (0, 0, 0.05), r=0.08, seg=3)
    k.box(PALE, (1.7, 1.45, 0.1), (0, 0, 0.13), r=0.04)
    for s in (1, -1):
        k.tube(DARK, [(1.1 * s, 0.4, 0.1), (1.7 * s, 0.4, 0.5), (1.85 * s, 0.2, 1.3)], 0.09, 10)


def spring_base(k):
    k.box(DARK, (1.1, 1.1, 0.16), (0, 0, 0.08), r=0.05, seg=3)
    for i in range(3):
        k.ring(STEEL, 0.3, 0.035, (0, 0, 0.2 + i * 0.09), (6 * (1 - 2 * (i % 2)), 0, 0), 24, 8)


def spring_cap(k):
    """A giant key cap."""
    k.box(S("#ff5a8a", 0.28), (1.0, 1.0, 0.3), (0, 0, 0.15), r=0.1, seg=4, taper=(0.82, 0.82))
    k.box(S("#ff86aa", 0.3), (0.72, 0.72, 0.04), (0, 0, 0.295), r=0.018)
    for i, z in enumerate((0.0, 0.17)):
        k.plate(WHITE, [(-0.2, -0.06), (0, 0.1), (0.2, -0.06), (0.2, -0.13), (0, 0.03), (-0.2, -0.13)], 0.03, (0, -0.06 + z, 0.318), (-90, 0, 0), 0.006, seg=1)
    return dict(ground=False)


def crate(k):
    b, t = S("#4a7be8", 0.36), S("#dfe7fa", 0.32)
    k.box(b, (0.9, 0.9, 0.9), (0, 0, 0.47), r=0.06, seg=3)
    for x in (-1, 1):
        for y in (-1, 1):
            k.box(t, (0.16, 0.16, 0.95), (0.4 * x, 0.4 * y, 0.475), r=0.04)
        for z in (0.09, 0.86):
            k.box(t, (0.16, 0.95, 0.16), (0.4 * x, 0, z), r=0.04)
            k.box(t, (0.95, 0.16, 0.16), (0, 0.4 * x, z), r=0.04)
    for r in ((0, 0, 0), (0, 0, 90), (0, 0, 180), (0, 0, 270)):
        a = math.radians(r[2])
        k.box(AMB, (0.24, 0.04, 0.24), (0.455 * math.sin(a), -0.455 * math.cos(a), 0.475), (0, 45, r[2]), 0.02)


def crack(k):
    """A weak wall panel, 2 x 2 meters. Shoot it."""
    k.box(S("#8d97b8", 0.5, tex="panel"), (2, 0.4, 2), (0, 0, 1), r=0.05)
    pts = [[(-0.7, 1.9), (-0.35, 1.45), (-0.5, 1.1), (0.0, 0.85), (-0.15, 0.4), (0.2, 0.1)], [(-0.02, 0.85), (0.4, 1.0), (0.55, 1.4), (0.85, 1.55)], [(-0.5, 1.1), (-0.85, 0.85)], [(-0.12, 0.42), (-0.55, 0.3)]]
    for p in pts:
        for y in (-0.2, 0.2):
            k.tube(BLACK, [(x, y, z) for x, z in p], [0.05] * (len(p) - 1) + [0.015], 6, sub=1)
            k.tube(S("#ff9a3a", 0.3, 0, 0.9), [(x, y * 1.06, z) for x, z in p], [0.018] * (len(p) - 1) + [0.006], 5, sub=1)
    for x, z in ((-0.75, 0.25), (0.75, 0.3), (0.7, 1.75)):
        k.rock(S("#6a7494", 0.6), 0.12, (x, -0.22, z), seed=x)


def switch_base(k):
    k.cyl(DARK, 0.62, 0.14, (0, 0, 0.07), n=30, bev=0.04)
    k.ring(STEEL, 0.5, 0.05, (0, 0, 0.14), n=34)


def switch_cap(k):
    k.lathe(S("#ffffff", 0.22, 0, 0.35), [(0.44, 0), (0.44, 0.1), (0.38, 0.18), (0.2, 0.21), (0.01, 0.215)], n=30)
    k.ring(S("#ffffff", 0.2, 0, 1), 0.24, 0.02, (0, 0, 0.205), n=26, m=6)
    return dict(ground=False)


def terminal(k):
    """An old computer that likes to talk."""
    beige = S("#e8dfc6", 0.5)
    k.box(beige, (0.86, 0.7, 0.5), (0, 0.05, 0.27), r=0.07, seg=3)
    k.box(DARK, (0.5, 0.04, 0.05), (0.1, -0.31, 0.38), r=0.012)
    k.box(LIME, (0.05, 0.03, 0.05), (-0.3, -0.305, 0.38), r=0.01, seg=1)
    k.box(beige, (0.78, 0.6, 0.66), (0, 0.06, 0.92), r=0.1, seg=4)
    k.box(DARK, (0.64, 0.06, 0.5), (0, -0.23, 0.94), r=0.04)
    k.box(glow("#5affa0"), (0.55, 0.06, 0.41), (0, -0.245, 0.94), r=0.03)
    k.box(BLACK, (0.05, 0.07, 0.24), (0, -0.252, 0.98), r=0.01, seg=1)
    k.box(BLACK, (0.05, 0.07, 0.05), (0, -0.252, 0.8), r=0.01, seg=1)
    k.box(beige, (0.8, 0.3, 0.08), (0, -0.46, 0.06), (8, 0, 0), 0.03)
    for i in range(24):
        k.box(S("#c9bd9c", 0.5), (0.07, 0.06, 0.03), (-0.31 + (i % 8) * 0.088, -0.55 + (i // 8) * 0.085, 0.1 + (i // 8) * 0.012), (8, 0, 0), 0.008, 1)


def laser_post(k):
    k.box(DARK, (0.44, 0.44, 0.3), (0, 0, 0.15), r=0.06, seg=3)
    k.box(S("#d83a3a", 0.32), (0.34, 0.34, 1.7), (0, 0, 1.1), r=0.06, seg=3)
    for z in (0.5, 1.0, 1.5):
        k.ring(STEEL, 0.13, 0.04, (0, 0, z), (0, 90, 0), 20)
        k.cyl(RED, 0.09, 0.42, (0, 0, z), (0, 90, 0), n=16)
    k.cyl(AMB, 0.1, 0.1, (0, 0, 2.0), n=16)
    for i in range(3):
        k.box(BLACK, (0.35, 0.35, 0.07), (0, 0, 0.72 + i * 0.5), r=0.02, seg=1)


def laser_post_v2(k):
    """A laser emitter that looks like it means it: an armored tower with claws around a red-hot lens. The lens looks at -Y, 0.58 up."""
    gun, plate, hot, core = S("#363d54", 0.38, 0.7, tex="metal"), S("#76819f", 0.32, 0.7, tex="metal"), glow("#ff2a2a"), glow("#ff8a70")
    yel = S("#ffc21f", 0.42)
    # Base with hazard stripes
    k.box(gun, (0.62, 0.62, 0.16), (0, 0, 0.08), r=0.05, seg=3, taper=(0.92, 0.92))
    k.box(yel, (0.55, 0.55, 0.12), (0, 0, 0.2), r=0.02)
    for a in range(4):
        for i in range(3):
            x, y = -0.17 + i * 0.17, -0.279
            c, s = math.cos(a * math.pi / 2), math.sin(a * math.pi / 2)
            k.box(BLACK, (0.065, 0.012, 0.095), (x * c - y * s, x * s + y * c, 0.2), (0, 32, a * 90), 0.002, 1)
    for x in (-1, 1):
        for y in (-1, 1):
            k.cyl(STEEL, 0.035, 0.05, (0.24 * x, 0.24 * y, 0.17), n=6, bev=0.006)
    # Tower: a dark core with red light in the gaps between the armor plates
    k.box(gun, (0.3, 0.3, 1.5), (0, 0.04, 1.0), r=0.04, taper=(0.72, 0.72))
    for x in (-1, 1):
        k.box(hot, (0.03, 0.05, 1.12), (0.139 * x, 0.02, 1.02), (0, -2.0 * x, 0), 0.01, 1)
        for i in range(4):
            z = 0.62 + i * 0.3
            k.box(plate, (0.07, 0.36 - i * 0.03, 0.2), (0.165 * x - 0.008 * i * x, 0.04, z), (0, -9 * x, 0), 0.02, 2)
        # Swept fins at the back
        k.plate(gun, [(0, 0), (0.24, -0.1), (0.3, 0.3), (0.05, 0.78), (0, 0.8)], 0.04, (0.05 * x, 0.18, 0.5), (0, 0, 90 - 14 * x), 0.012)
    for i in range(3):
        k.box(hot, (0.13, 0.03, 0.045), (0, -0.108 + i * 0.006, 1.06 + i * 0.2), r=0.01, seg=1)
        k.box(plate, (0.24 - i * 0.02, 0.05, 0.08), (0, -0.1 + i * 0.006, 1.16 + i * 0.2), (-12, 0, 0), 0.015)
    # Emitter: housing, cooling rings, lens, and four claws that hold the beam
    k.cyl(gun, 0.2, 0.26, (0, -0.16, 0.58), (90, 0, 0), n=28, bev=0.03)
    k.ring(plate, 0.2, 0.035, (0, -0.2, 0.58), (90, 0, 0), 30, 8)
    k.ring(hot, 0.165, 0.022, (0, -0.292, 0.58), (90, 0, 0), 30, 8)
    k.ball(core, (0.115, 0.06, 0.115), (0, -0.285, 0.58), sub=3)
    for i in range(4):
        a = math.radians(45 + i * 90)
        P = [(math.cos(a) * r, y, 0.58 + math.sin(a) * r) for r, y in ((0.2, -0.16), (0.27, -0.28), (0.235, -0.41), (0.13, -0.5))]
        k.tube(plate, P, [0.045, 0.042, 0.03, 0.004], 7)
    # Warning light in a cage
    k.cyl(gun, 0.15, 0.08, (0, 0.04, 1.78), n=20)
    k.ball(hot, (0.095, 0.095, 0.12), (0, 0.04, 1.88), sub=3)
    for i in range(4):
        a = math.radians(i * 90 + 45)
        k.tube(STEEL, [(math.cos(a) * r, 0.04 + math.sin(a) * r, z) for r, z in ((0.13, 1.8), (0.135, 1.93), (0.08, 2.03), (0.0, 2.05))], 0.013, 6)


def crusher(k):
    """A falling block with a grudge. 2 x 2 x 2 meters, hangs with its bottom at 0."""
    b, t = S("#5a6a94", 0.3, 0.6, tex="metal"), S("#ffb42e", 0.35)
    k.box(b, (1.9, 1.9, 1.7), (0, 0, 1.0), r=0.12, seg=3)
    k.box(DARK, (2.0, 2.0, 0.24), (0, 0, 0.16), r=0.06)
    for i in range(9):
        a, e = -0.8 + i % 3 * 0.8, -0.8 + i // 3 * 0.8
        k.cyl(STEEL, 0.2, 0.22, (a, e, 0.0), (180, 0, 0), 0.02, 8, 0)
    for s in (1, -1):
        for i in range(4):
            k.box(t, (0.3, 0.05, 0.16), (-0.72 + i * 0.48, 0.955 * s, 0.38), (0, 30, 0), 0.01, 1)
        k.box(RED, (0.4, 0.07, 0.16), (0.42 * s, -0.95, 1.25), (0, -18 * s, 0), 0.03)
    k.box(BLACK, (1.0, 0.06, 0.24), (0, -0.95, 0.78), r=0.04)
    for i in range(6):
        k.box(WHITE, (0.13, 0.07, 0.11), (-0.4 + i * 0.16, -0.96, 0.83 - 0.1 * (i % 2)), r=0.02, seg=1)
    k.cyl(STEEL, 0.16, 0.4, (0, 0, 2.0), n=16)
    return dict(ground=False)


def fan_frame(k):
    k.ring(DARK, 1.3, 0.16, (0, 0, 0.2), n=48, m=10)
    k.ring(STEEL, 1.42, 0.07, (0, 0, 0.32), n=48, m=8)
    for x in (-1, 1):
        for y in (-1, 1):
            k.box(NAVY, (0.6, 0.6, 0.36), (1.08 * x, 1.08 * y, 0.18), r=0.07, seg=3)
            k.cyl(GOLD, 0.11, 0.1, (1.15 * x, 1.15 * y, 0.37), n=14)
    k.box(DARK, (2.7, 0.18, 0.08), (0, 0, 0.05), r=0.02)
    k.box(DARK, (0.18, 2.7, 0.08), (0, 0, 0.05), r=0.02)
    k.ring(S("#ffffff", 0.3, 0, 0.9), 1.17, 0.03, (0, 0, 0.36), n=48, m=6)


def fan_blades(k):
    k.cyl(NAVY, 0.3, 0.2, n=26, bev=0.04)
    k.cyl(CY, 0.16, 0.22, n=20)
    for i in range(7):
        a = i * TAU / 7
        o = k.box(S("#7fd8ff", 0.2, 0, 0.15), (0.78, 0.44, 0.03), (0.66 * math.cos(a), 0.66 * math.sin(a), 0), (26, 0, math.degrees(a)), 0.012, 1)
    return dict(ground=False)


def sweeper(k):
    """A drive's read arm that sweeps over the floor. Reaches 5 meters along +x."""
    k.cyl(DARK, 0.5, 0.7, (0, 0, 0.35), n=28, bev=0.06)
    k.cyl(GOLD, 0.3, 0.8, (0, 0, 0.42), n=24, bev=0.04)
    k.plate(STEEL, [(-0.5, -0.32), (0.4, -0.38), (4.4, -0.14), (5, -0.1), (5, 0.1), (4.4, 0.14), (0.4, 0.38), (-0.5, 0.32)], 0.16, (0, 0, 0.55), (90, 0, 0), 0.03)
    for x, r in ((1.3, 0.16), (2.1, 0.13), (2.8, 0.1)):
        k.cyl(BLACK, r, 0.18, (x, 0, 0.55), n=18, bev=0)
    k.box(S("#d83a3a", 0.3), (0.5, 0.34, 0.24), (4.8, 0, 0.45), r=0.05)
    k.box(RED, (0.3, 0.38, 0.06), (4.8, 0, 0.36), r=0.02)
    for i in range(6):
        k.box(AMB if i % 2 else BLACK, (0.24, 0.3, 0.17), (3.2 + i * 0.22, 0, 0.55), (0, 0, 20), 0.01, 1)


def zapper(k):
    k.cyl(DARK, 0.42, 0.18, (0, 0, 0.09), n=26, bev=0.04)
    k.cyl(GOLD, 0.16, 1.1, (0, 0, 0.7), n=18, r2=0.12)
    for i in range(6):
        k.ring(S("#ff9a5c", 0.28, 1.0, tex="metal"), 0.2 - i * 0.012, 0.04, (0, 0, 0.32 + i * 0.13), n=26)
    k.ball(STEEL, 0.26, (0, 0, 1.36))
    k.ring(glow("#9af4ff"), 0.27, 0.03, (0, 0, 1.36), n=28, m=6)


def spikes(k):
    """Corrupted crystals that grow out of broken data."""
    for i in range(11):
        a, r = i * 2.4, 0.13 * math.sqrt(i) * 1.5
        h = 1.05 - r * 0.7 + 0.2 * (i % 3 == 0)
        c = S("#c02ee8", 0.12, 0, 0.35) if i % 3 else S("#3a1a6a", 0.12)
        k.cyl(c, 0.17, h, (r * math.cos(a), r * math.sin(a), h * 0.45), (-r * 34 * math.sin(a), r * 34 * math.cos(a), i * 30), 0.01, 5, 0, smooth=False)


def warp(k):
    k.cyl(DARK, 0.9, 0.14, (0, 0, 0.07), n=36, bev=0.04)
    k.ring(S("#ffffff", 0.2, 0, 1), 0.74, 0.04, (0, 0, 0.14), n=40, m=6)
    k.ring(STEEL, 0.55, 0.05, (0, 0, 0.14), n=34)
    k.cyl(S("#ffffff", 0.2, 0, 0.7), 0.42, 0.05, (0, 0, 0.13), n=30)


def level_gate(k):
    """A door to a level: a big monitor frame. The game puts a picture in it."""
    k.box(DARK, (3.0, 1.0, 0.3), (0, 0, 0.05), r=0.08, seg=3)
    for s in (1, -1):
        k.box(PALE, (0.5, 0.7, 3.2), (1.4 * s, 0, 1.6), r=0.12, seg=3)
        k.box(S("#ffffff", 0.25, 0, 0.9), (0.1, 0.74, 2.2), (1.4 * s, 0, 1.7), r=0.03)
        k.cyl(NAVY, 0.3, 0.9, (1.4 * s, 0, 0.35), (90, 0, 0), n=24, bev=0.05)
    k.box(PALE, (3.4, 0.8, 0.6), (0, 0, 3.3), r=0.16, seg=3)
    k.box(DARK, (1.7, 0.84, 0.36), (0, 0, 3.3), r=0.05)
    k.tube(DARK, [(1.2, 0.2, 3.5), (0.9, 0.5, 4.0), (0.2, 0.9, 3.9), (0, 1.0, 0.2)], 0.09, 8)
    k.cyl(STEEL, 0.05, 0.6, (-1.1, 0, 3.85), n=10)
    k.ball(S("#ffffff", 0.2, 0, 1), 0.12, (-1.1, 0, 4.2), sub=2)


def world_gate(k):
    """The arch at the entrance of a world, made of two memory towers and a processor."""
    for s in (1, -1):
        k.box(DARK, (1.5, 1.7, 0.6), (3.6 * s, 0, 0.3), r=0.12, seg=3)
        k.box(PALE, (1.1, 1.2, 5.6), (3.6 * s, 0, 3.0), r=0.16, seg=3)
        for i in range(5):
            k.box(BLACK, (1.16, 0.8, 0.62), (3.6 * s, 0, 1.4 + i * 0.86), r=0.05)
            k.box(S("#ffffff", 0.2, 0, 1), (1.2, 0.5, 0.08), (3.6 * s, 0, 1.4 + i * 0.86), r=0.02, seg=1)
        k.tube(DARK, [(4.2 * s, 0.3, 0.3), (4.8 * s, 0.6, 2.6), (4.0 * s, 0.4, 5.6)], 0.14, 10)
        k.tube(S("#ff5a4a", 0.4), [(4.2 * s, 0.0, 0.3), (5.0 * s, 0.2, 2.8), (4.0 * s, 0.1, 5.9)], 0.1, 10)
    k.box(NAVY, (8.8, 1.5, 1.2), (0, 0, 6.2), r=0.24, seg=4)
    k.box(GOLD, (3.0, 1.7, 1.9), (0, 0, 6.5), r=0.14, seg=3)
    k.box(BLACK, (2.5, 1.8, 1.4), (0, 0, 6.5), r=0.08)
    for i in range(7):
        for s in (1, -1):
            k.box(GOLD, (0.16, 0.3, 0.42), (-3.9 + i * 0.32 if s < 0 else 2.0 + i * 0.32, -0.75, 5.75), r=0.03, seg=1)


def boss_gate(k):
    """A skull made of a broken monitor. Nobody sensible goes in."""
    d, p = S("#241a3a", 0.35, 0.3), S("#55307a", 0.35)
    k.box(d, (6.2, 1.6, 5.2), (0, 0.5, 2.6), r=0.4, seg=4)
    k.box(BLACK, (3.2, 1.8, 3.0), (0, 0.3, 1.4), r=0.14, seg=3)
    for s in (1, -1):
        k.plate(RED, [(-0.7, 0.0), (0.65, 0.4), (0.5, -0.3), (-0.3, -0.35)], 0.3, (1.35 * s, -0.36, 3.95), (0, 0, 0 if s > 0 else 180), 0.04)
        k.tube(p, [(2.7 * s, 0.4, 4.6), (3.9 * s, 0.4, 5.4), (3.8 * s, 0.1, 6.8), (3.2 * s, 0, 7.4)], [0.6, 0.5, 0.3, 0.02], 12, sub=5)
        k.box(p, (0.8, 2.0, 3.0), (2.5 * s, 0.2, 1.5), r=0.16, seg=3)
    for i in range(7):
        x = (i - 3) * 0.44
        k.cyl(WHITE, 0.2, 0.62 - 0.06 * abs(i - 3), (x, -0.5, 2.72), (180, 0, 0), 0.02, 8, 0)
        if abs(i - 3) > 1:
            k.cyl(WHITE, 0.17, 0.4, (x, -0.5, 0.2), n=8, r2=0.02, bev=0)


def station(k):
    """The upgrade workshop: a round desk with a claw and tools."""
    k.cyl(DARK, 2.0, 0.24, (0, 0, 0.12), n=44, bev=0.08)
    k.ring(CY, 1.86, 0.045, (0, 0, 0.25), n=52, m=6)
    k.cyl(PALE, 1.0, 0.16, (0, 0, 0.3), n=36, bev=0.04)
    k.ring(AMB, 0.8, 0.03, (0, 0, 0.385), n=36, m=6)
    k.lathe(NAVY, [(0.55, 0), (0.4, 0.5), (0.36, 2.6), (0.5, 3.0)], (0, 1.5, 0.2), n=22)
    k.box(PALE, (1.8, 1.4, 0.4), (0, 1.0, 3.3), r=0.16, seg=3)
    k.ring(AMB, 0.42, 0.06, (0, 0.55, 3.08), n=28)
    for i in range(3):
        a = math.radians(90 + i * 120)
        k.tube(STEEL, [(0.3 * math.cos(a), 0.55 + 0.3 * math.sin(a), 3.1), (0.75 * math.cos(a), 0.55 + 0.75 * math.sin(a), 2.7), (0.5 * math.cos(a), 0.55 + 0.5 * math.sin(a), 2.3)], [0.07, 0.06, 0.02], 8)
    for s in (1, -1):
        k.box(DARK, (1.0, 0.14, 0.75), (1.6 * s, 0.9, 1.65), (0, 0, -34 * s), 0.05)
        k.box(CY, (0.86, 0.14, 0.6), (1.575 * s, 0.875, 1.65), (0, 0, -34 * s), 0.03)
        k.cyl(STEEL, 0.06, 1.2, (1.62 * s, 0.95, 0.8), n=12)
        k.box(S("#ff5a4a", 0.35), (0.7, 0.5, 0.5), (1.5 * s, -0.55, 0.45), r=0.07, seg=3)
        k.box(STEEL, (0.3, 0.08, 0.1), (1.5 * s, -0.55, 0.74), r=0.03)
    # A wrench on top of the sign
    k.tube(GOLD, [(-0.6, 0.6, 3.85), (0.5, 0.6, 3.85)], 0.1, 10, sub=1)
    k.ring(GOLD, 0.24, 0.1, (0.75, 0.6, 3.85), (90, 30, 0), 20, 8, arc=290)


# ---------------------------------------------------------------- Props for Byte's silly gags in the main menu
def banana(k):
    """A banana peel, lying in wait."""
    out, inn, tip = S("#ffe23b", 0.42, 0, 0.12), S("#fff3b8", 0.7), S("#6b4a1c", 0.7)
    k.lathe(out, [(0.075, 0.1), (0.07, 0.15), (0.05, 0.2), (0.032, 0.25), (0.026, 0.3)], n=8)
    k.cyl(tip, 0.028, 0.04, (0, 0, 0.31), (6, 0, 0), 0.022, 8, 0.006)
    for i, (l, w) in enumerate(((0.34, 1), (0.3, 0.9), (0.36, 1), (0.28, 0.95))):
        a = TAU * (i / 4 + 0.06)
        p = [(0.05, 0.16), (0.13, 0.15), (0.21, 0.08), (l, 0.03), (l + 0.07, 0.022)]
        k.tube(out, [(math.cos(a) * r, math.sin(a) * r, z) for r, z in p], [0.05 * w, 0.06 * w, 0.058 * w, 0.042, 0.012], 8, sub=3)
        k.tube(inn, [(math.cos(a) * r, math.sin(a) * r, z + 0.022) for r, z in p[:4]], [0.036 * w, 0.046 * w, 0.044 * w, 0.028], 6, sub=2)


def whoopee(k):
    """A whoopee cushion."""
    pink, dark = S("#ff6fa8", 0.5), S("#d63d7c", 0.55)
    k.ball(pink, (0.27, 0.27, 0.085), (0, 0, 0.085), sub=4)
    k.ring(dark, 0.27, 0.014, (0, 0, 0.085), n=32, m=6)
    k.box(pink, (0.12, 0.17, 0.03), (0, 0.33, 0.085), r=0.012, taper=(1, 1))
    k.box(dark, (0.17, 0.035, 0.036), (0, 0.42, 0.085), r=0.014)
    for x, y in ((-0.075, -0.05), (0.075, -0.05)):  # a cheeky face, printed on top
        k.ball(dark, (0.022, 0.032, 0.012), (x, y + 0.08, 0.163), sub=1)
    k.tube(dark, [(-0.1, -0.03, 0.158), (-0.05, -0.08, 0.16), (0, -0.095, 0.158), (0.05, -0.08, 0.16), (0.1, -0.03, 0.158)], 0.011, 6)
    k.ball(S("#ff9cc6", 0.5), (0.03, 0.035, 0.012), (0.035, -0.115, 0.152), sub=1)


def tutu(k):
    """A pink ballet skirt. Its middle is where the hips are."""
    k.ring(S("#ff4fa3", 0.4), 0.165, 0.026, (0, 0, 0.02), n=28, m=8, scale=(1, 0.86, 1))
    for row, (r, z, n, tilt, c) in enumerate(((0.3, 0.0, 16, 8, "#ffa9d8"), (0.28, 0.025, 15, -4, "#ffc7e6"), (0.24, 0.045, 13, -18, "#ffe2f3"))):
        for i in range(n):
            a = 360 * (i + row * 0.5) / n
            k.ball(S(c, 0.75, 0, 0.08), (0.14, 0.066, 0.017), (math.cos(math.radians(a)) * r, math.sin(math.radians(a)) * r * 0.92, z + (0.012 if i % 2 else -0.012)), (0, tilt, a), 1)
    bow = S("#ff4fa3", 0.4)
    for s in (-1, 1):
        k.ball(bow, (0.055, 0.02, 0.036), (0.052 * s, -0.17, 0.03), (0, 18 * s, 0), 2)
    k.ball(bow, 0.022, (0, -0.178, 0.03), sub=2)


def disco(k):
    """A disco ball on a cable that ends far above the picture."""
    k.ball(S("#5a6488", 0.3, 0.8, tex="metal"), 0.232, sub=2)
    tint = [S("#ffffff", 0.08, 0.75, 0.12), S("#cfe6ff", 0.08, 0.75, 0.1), S("#ff9be0", 0.1, 0.5, 0.45), S("#8df3ff", 0.1, 0.5, 0.45), S("#ffe07a", 0.1, 0.5, 0.4)]
    for row in range(1, 9):  # rows of little mirrors
        a = math.pi * row / 9
        n = max(5, round(17 * math.sin(a)))
        for i in range(n):
            q = TAU * (i + row % 2 * 0.5) / n
            k.box(tint[(0, 1, 0, 2, 1, 0, 3, 1, 4)[(i * 5 + row * 7) % 9]], (0.076, 0.074, 0.016), (0.234 * math.sin(a) * math.cos(q), 0.234 * math.sin(a) * math.sin(q), 0.234 * math.cos(a)), (0, math.degrees(a), math.degrees(q)), r=0.003, seg=1)
    k.cyl(GOLD, 0.045, 0.05, (0, 0, 0.25), n=14)
    k.cyl(DARK, 0.008, 4, (0, 0, 2.25), n=6, bev=0)
    return dict(ground=False)


def shades(k):
    """Sunglasses made of pixels. They sit on Byte's screen."""
    px, blk, lit = 0.036, S("#0b0d16", 0.12), S("#f6f9ff", 0.2, 0, 0.4)
    rows = ("################", " ####### #######", " #oo#### #oo####", " ##oo### ##oo###", "  #####   ##### ")
    for r, line in enumerate(rows):
        for m in re.finditer(r"#+|o+", line):
            w = len(m.group())
            k.box(lit if m.group()[0] == "o" else blk, (px * w, 0.05, px), ((m.start() + w / 2 - 8) * px, 0, (2 - r) * px), r=0.004, seg=1)
    for s in (-1, 1):
        k.box(blk, (0.024, 0.34, px), (0.3 * s, 0.17, 2 * px), r=0.004, seg=1)
    return dict(ground=False, ao=False)


def throne(k):
    """The throne: where a robot goes for a core dump."""
    por, seat, trim = S("#f7faff", 0.1), S("#4f8dff", 0.25), S("#35456f", 0.4)
    k.lathe(por, [(0.17, 0), (0.175, 0.03), (0.13, 0.07), (0.115, 0.13), (0.15, 0.2), (0.215, 0.255), (0.225, 0.285), (0.15, 0.29), (0.12, 0.2), (0.02, 0.17)], (0, 0, 0), n=26)
    k.ring(seat, 0.185, 0.034, (0, 0, 0.297), n=30, m=8, scale=(1, 1.06, 0.6))
    k.ball(S("#7fd8ff", 0.05, 0, 0.35), (0.15, 0.15, 0.012), (0, 0, 0.215), sub=2)
    k.box(por, (0.2, 0.16, 0.24), (0, 0.24, 0.17), r=0.05, seg=3)
    k.box(por, (0.46, 0.2, 0.36), (0, 0.32, 0.47), r=0.06, seg=3)
    k.box(por, (0.5, 0.24, 0.06), (0, 0.32, 0.67), r=0.025, seg=3)
    k.cyl(CY, 0.04, 0.03, (0.1, 0.32, 0.705), n=16)
    k.cyl(trim, 0.052, 0.014, (0.1, 0.32, 0.703), n=16)
    k.box(seat, (0.36, 0.045, 0.36), (0, 0.19, 0.47), (-7, 0, 0), r=0.05, seg=3)
    k.box(PALE, (0.05, 0.12, 0.05), (-0.26, 0.3, 0.45), r=0.012)  # the roll
    k.cyl(WHITE, 0.075, 0.13, (-0.34, 0.24, 0.45), (0, 90, 0), n=20)
    k.cyl(S("#b98a55", 0.8), 0.028, 0.136, (-0.34, 0.24, 0.45), (0, 90, 0), n=12, bev=0.004)
    k.box(WHITE, (0.118, 0.008, 0.17), (-0.34, 0.166, 0.37), r=0.003, seg=1)


def duck(k):
    """A rubber duck. Every programmer has one."""
    y, o = S("#ffd62e", 0.22), S("#ff8a1e", 0.3)
    k.ball(y, (0.15, 0.19, 0.115), (0, 0.02, 0.1), sub=3)
    k.ball(y, 0.105, (0, -0.08, 0.265), sub=3)
    k.tube(y, [(0, 0.13, 0.12), (0, 0.2, 0.17), (0, 0.225, 0.23)], [0.075, 0.05, 0.012], 8)
    k.ball(o, (0.055, 0.06, 0.02), (0, -0.19, 0.252), (-8, 0, 0), 2)
    k.ball(o, (0.042, 0.045, 0.016), (0, -0.178, 0.228), (10, 0, 0), 2)
    for s in (-1, 1):
        k.ball(y, (0.035, 0.1, 0.06), (0.135 * s, 0.04, 0.125), (14, 0, 0), 2)
        k.ball(WHITE, (0.026, 0.014, 0.034), (0.045 * s, -0.17, 0.3), sub=2)
        k.ball(BLACK, (0.015, 0.01, 0.021), (0.043 * s, -0.183, 0.299), sub=1)


def fedora(k):
    """A hat for the moonwalk. It sits on z = 0."""
    felt = S("#23253a", 0.85)
    k.lathe(felt, [(0.2, -0.014), (0.42, 0.012), (0.437, 0.026), (0.42, 0.034), (0.275, 0.012), (0.262, 0.05), (0.25, 0.15), (0.215, 0.21), (0.1, 0.19), (0.01, 0.175)], n=32)
    k.ring(S("#f4f6ff", 0.6), 0.252, 0.03, (0, 0, 0.05), n=32, m=8, scale=(1, 1, 1.1))
    return dict(ground=False)


def news(k):
    """The Daily Byte, wide open. The headline is on the outside, so the reader is behind it."""
    paper, ink = S("#f2ecd9", 0.9), S("#39405c", 0.9)
    for s in (-1, 1):
        k.box(paper, (0.25, 0.008, 0.34), (0.121 * s, -0.018, 0), (0, 0, -12 * s), r=0.003, seg=1)
        for i, (w, z, h) in enumerate(((0.2, 0.125, 0.034), (0.2, 0.07, 0.01), (0.2, 0.045, 0.01), (0.09, -0.02, 0.09), (0.2, -0.09, 0.01), (0.2, -0.115, 0.01), (0.15, -0.14, 0.01))):
            k.box(CY if i == 3 and s > 0 else ink, (w, 0.004, h), (0.121 * s - (0.2 - w) / 2 * s, -0.024 - (0.2 - w) * 0.1, z), (0, 0, -12 * s), r=0.001, seg=1)
    return dict(ground=False)


def clothespin(k):
    """For Pip's nose. If he had one."""
    wood = S("#e8b877", 0.65)
    for s in (-1, 1):
        k.box(wood, (0.032, 0.04, 0.17), (0.022 * s, 0, 0), (0, -7 * s, 0), r=0.008)
    k.ring(STEEL, 0.026, 0.009, (0, 0, 0.02), (90, 0, 0), 14, 6)
    return dict(ground=False)


def baton(k):
    """For the conductor of the orchestra in his pants."""
    k.cyl(WHITE, 0.011, 0.34, (0, 0, 0.2), r2=0.006, n=8, bev=0.002)
    k.ball(S("#b5532a", 0.4), (0.026, 0.026, 0.045), (0, 0, 0.02), sub=2)
    return dict(ground=False)


MODELS = {f"item_{f.__name__}": f for f in (byte, byte_big, disk, heart, heart_max, shield, energy, banana, whoopee, tutu, disco, shades, throne, duck, fedora, news, clothespin, baton)}
MODELS.update({f"object_{f.__name__}": f for f in (checkpoint, checkpoint_top, portal, spring_base, spring_cap, crate, crack, switch_base, switch_cap, terminal, laser_post, laser_post_v2, crusher, fan_frame, fan_blades, sweeper, zapper, spikes, warp, level_gate, world_gate, boss_gate, station)})

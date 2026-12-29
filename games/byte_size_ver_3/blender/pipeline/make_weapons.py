"""The five AV Guns and the firewall armor. The grip is at 0,0,0 and the barrel points at -Y."""
import math
from bskit import S
from make_enemies import glow, DARK, BLACK, WHITE, STEEL, GOLD
NAVY, PALE = S("#27407f", 0.34, 0.2), S("#f1f4fb", 0.3)


def grip(k, c=DARK):
    k.box(c, (0.06, 0.08, 0.15), (0, 0.01, -0.02), (-14, 0, 0), 0.02)
    k.ring(DARK, 0.04, 0.009, (0, -0.06, 0.0), (0, 90, 0), 14, 6)


def blaster(k):
    g = glow("#35d8ff")
    grip(k)
    k.box(PALE, (0.13, 0.32, 0.13), (0, -0.05, 0.1), r=0.045, seg=3)
    k.box(NAVY, (0.137, 0.12, 0.137), (0, -0.02, 0.1), r=0.045, seg=3)
    k.cyl(DARK, 0.052, 0.14, (0, -0.26, 0.1), (90, 0, 0), n=18)
    k.lathe(PALE, [(0.05, 0), (0.07, 0.02), (0.074, 0.07), (0.056, 0.085), (0.042, 0.06), (0.04, 0.02)], (0, -0.3, 0.1), (90, 0, 0), 20)
    k.cyl(g, 0.04, 0.02, (0, -0.35, 0.1), (90, 0, 0), n=16)
    k.box(g, (0.143, 0.09, 0.024), (0, -0.13, 0.11), r=0.008)
    k.cyl(g, 0.028, 0.08, (0, 0.03, 0.178), (90, 0, 0), n=12)
    k.empty("muzzle", (0, -0.4, 0.1))


def rapid(k):
    g = glow("#9dff4a")
    grip(k)
    k.box(S("#2f8f4e", 0.32), (0.14, 0.28, 0.13), (0, 0.0, 0.1), r=0.04, seg=3)
    k.cyl(DARK, 0.085, 0.05, (0, -0.15, 0.1), (90, 0, 0), n=20)
    for i in range(6):
        a = i * math.pi / 3
        k.cyl(STEEL, 0.02, 0.28, (0.052 * math.cos(a), -0.28, 0.1 + 0.052 * math.sin(a)), (90, 0, 0), n=10)
        k.cyl(g, 0.012, 0.012, (0.052 * math.cos(a), -0.42, 0.1 + 0.052 * math.sin(a)), (90, 0, 0), n=8, bev=0)
    k.cyl(PALE, 0.08, 0.03, (0, -0.36, 0.1), (90, 0, 0), n=20)
    k.cyl(PALE, 0.075, 0.1, (0, 0.05, -0.0), (0, 90, 0), n=18)
    k.cyl(g, 0.045, 0.108, (0, 0.05, -0.0), (0, 90, 0), n=14)
    k.empty("muzzle", (0, -0.46, 0.1))


def spread(k):
    g = glow("#ff8af0")
    grip(k)
    k.box(S("#7a3ce0", 0.28), (0.18, 0.26, 0.13), (0, -0.02, 0.1), r=0.05, seg=3)
    for i in (-1, 0, 1):
        x = i * 0.065
        k.tube(PALE, [(x * 0.6, -0.12, 0.1), (x * 1.1, -0.24, 0.1), (x * 1.9, -0.34, 0.1)], [0.036, 0.036, 0.05], 12, sub=2)
        k.cyl(g, 0.036, 0.02, (x * 1.93, -0.345, 0.1), (90, 0, math.degrees(math.atan(i * 0.6))), n=12)
    k.box(PALE, (0.2, 0.05, 0.05), (0, -0.17, 0.165), r=0.02)
    for x in (-0.05, 0, 0.05):
        k.ball(g, 0.018, (x, -0.04, 0.166), sub=2)
    k.empty("muzzle", (0, -0.42, 0.1))


def pulse(k):
    g = glow("#ffd23c")
    grip(k)
    k.box(S("#33405e", 0.3, 0.6, tex="metal"), (0.15, 0.3, 0.14), (0, 0.02, 0.11), r=0.04, seg=3)
    k.cyl(DARK, 0.06, 0.34, (0, -0.26, 0.11), (90, 0, 0), n=18)
    for i in range(4):
        k.ring(GOLD, 0.075 + i * 0.006, 0.017, (0, -0.16 - i * 0.07, 0.11), (90, 0, 0), 22, 8)
    k.lathe(S("#33405e", 0.3, 0.6, tex="metal"), [(0.07, 0), (0.11, 0.06), (0.115, 0.1), (0.085, 0.1), (0.06, 0.03)], (0, -0.39, 0.11), (90, 0, 0), 22)
    k.ball(g, 0.06, (0, -0.44, 0.11), sub=2)
    k.box(g, (0.03, 0.2, 0.03), (0, 0.03, 0.185), r=0.01)
    k.empty("muzzle", (0, -0.54, 0.11))


def firewall(k):
    g = glow("#ff7a2e")
    grip(k)
    k.box(S("#d8402c", 0.32), (0.19, 0.3, 0.17), (0, -0.02, 0.12), r=0.05, seg=3)
    for i in range(3):  # bricks on the side
        for s in (1, -1):
            k.box(S("#ff8a4a", 0.5), (0.02, 0.075, 0.035), (0.096 * s, -0.12 + i * 0.085, 0.145 - (i % 2) * 0.045), r=0.008)
    k.box(DARK, (0.24, 0.14, 0.16), (0, -0.24, 0.12), r=0.05, seg=3)
    k.box(PALE, (0.27, 0.05, 0.19), (0, -0.32, 0.12), r=0.022)
    k.box(g, (0.2, 0.03, 0.11), (0, -0.345, 0.12), r=0.014)
    k.cyl(STEEL, 0.045, 0.18, (0, 0.06, 0.24), (90, 0, 0), n=14)
    k.empty("muzzle", (0, -0.44, 0.12))


def armor(tier):
    """Firewall plates for Byte's chest. Every tier adds to the one before."""
    def make(k):
        brick, seam, g = S("#d8502e", 0.42), S("#ffd9a0", 0.6), glow("#ff9a3a")
        z = lambda v: v - 0.4  # measured from the chest bone
        if tier == 1:
            k.box(seam, (0.25, 0.05, 0.19), (0, -0.142, z(0.5)), r=0.022, seg=3)
            for r in range(3):
                for c in range(3 if r % 2 else 2):
                    w = 0.072 if r % 2 else 0.112
                    k.box(brick, (w, 0.05, 0.052), ((c - (1 if r % 2 else 0.5)) * (w + 0.008), -0.151, z(0.44 + r * 0.06)), r=0.01)
        if tier == 2:
            m = k.mark()
            k.lathe(brick, [(0.13, -0.03), (0.135, 0.02), (0.11, 0.075), (0.05, 0.1), (0.01, 0.104)], (0.25, 0, z(0.545)), (0, 30, 0), 18)
            k.ring(g, 0.133, 0.012, (0.245, 0, z(0.535)), (0, 30, 0), 22, 6)
            k.cyl(STEEL, 0.03, 0.12, (0.31, 0, z(0.66)), (0, 24, 0), 0.004, 10, 0)
            k.mirror(m)
        if tier == 3:
            for a in range(8):  # a ring of floating shield tiles
                t = a * math.pi / 4 + math.pi / 8
                k.plate(brick, [(-0.07, -0.08), (0.07, -0.08), (0.08, 0.05), (0, 0.1), (-0.08, 0.05)], 0.025, (0.5 * math.cos(t), 0.5 * math.sin(t), z(0.34)), (0, 0, math.degrees(t) + 90), 0.008)
                k.box(g, (0.05, 0.034, 0.014), (0.5 * math.cos(t), 0.5 * math.sin(t), z(0.34)), (0, 0, math.degrees(t) + 90), 0.004, 1)
        return dict(ground=False, reach=0.2)
    return make


MODELS = {"weapon_blaster": blaster, "weapon_rapid": rapid, "weapon_spread": spread, "weapon_pulse": pulse, "weapon_firewall": firewall, "armor_1": armor(1), "armor_2": armor(2), "armor_3": armor(3)}

"""
Faction miniature bases. One per faction, built at radius 0.4 (the game scales them to
0.34 / 0.4 / 0.46). Bottom at z = 0, top at z = BASE_H. ROE_Team is the glowing team ring.
"""
import math

BASE_R = 0.4
BASE_H = 0.07

BASE_MATS = {
    "valor": dict(top="#8f8f8a", side="#3b3f48", band="M_Gold"),
    "shadow": dict(top="#26242a", side="#121114", band="M_Red"),
    "frostborn": dict(top="#e8f0f6", side="#6e8796", band="M_Ice"),
    "emerald": dict(top="#4f7a33", side="#4b3826", band="M_Gold"),
    "ironforge": dict(top="#4a4a4e", side="#6b4a2c", band="M_Gold"),
    "sunfire": dict(top="#d9b77a", side="#b48a4e", band="M_Gold"),
    "undying": dict(top="#3a3530", side="#1d1a1f", band="M_Necro"),
    "dragoncrest": dict(top="#1c1716", side="#120e0e", band="M_Gold"),
    "savage": dict(top="#6b4b2e", side="#3c2c1e", band="M_Bone"),
    "celestial": dict(top="#eef0f5", side="#c8cfdc", band="M_Holy"),
}


def plinth(fid, seg=40):
    m = BASE_MATS[fid]
    top = define_mat(f"M_Base_{fid}_top", m["top"], rough=0.85)  # noqa: F821
    side = define_mat(f"M_Base_{fid}_side", m["side"], metal=0.2, rough=0.55)  # noqa: F821
    R, H = BASE_R, BASE_H
    s = 6 if fid == "ironforge" else seg
    lathe([(0.0, 0.0), (R, 0.0), (R, 0.012), (R * 0.985, 0.02), (R * 0.965, H - 0.012), (R * 0.95, H - 0.004), (R * 0.93, H)], seg=s, mat=top.name if False else side.name, cap_bottom=True)  # noqa: F821
    cyl(R * 0.93, 0.004, loc=(0, 0, H - 0.002), mat=top.name, seg=s)  # noqa: F821
    torus(R * 0.99, 0.009, loc=(0, 0, 0.01), mat="ROE_Team", seg=s, seg2=6)  # noqa: F821
    torus(R * 0.955, 0.0045, loc=(0, 0, H - 0.008), mat=m["band"], seg=s, seg2=5)  # noqa: F821
    return top.name, side.name


def build_base(fid, col):
    push()  # noqa: F821
    topm, sidem = plinth(fid)
    R, H = BASE_R, BASE_H
    rnd = [0.13, 0.71, 0.37, 0.93, 0.55, 0.21, 0.84, 0.46, 0.08, 0.66]
    if fid == "valor":
        for k in range(8):
            a = k * math.tau / 8
            box((0.18, 0.004, 0.003), loc=(math.cos(a) * 0.17, math.sin(a) * 0.17, H + 0.001), rot=(0, 0, a + math.pi / 2), mat="M_DarkStone")  # noqa: F821
        torus(0.2, 0.003, loc=(0, 0, H + 0.001), mat="M_DarkStone", seg=32, seg2=4)  # noqa: F821
        flat([(-0.03, 0.045), (0.03, 0.045), (0.028, 0.02), (0, 0.004), (-0.028, 0.02)], 0.01, loc=(0, -R * 0.975, 0), mat="M_Gold")  # noqa: F821
    elif fid == "shadow":
        for k in range(10):
            a = k * math.tau / 10
            cone(0.014, 0.045, loc=(math.cos(a) * R * 0.86, math.sin(a) * R * 0.86, H), rot=(math.sin(a) * -0.5, math.cos(a) * 0.5, 0), mat="M_Iron", seg=5)  # noqa: F821
        torus(R * 0.7, 0.006, loc=(0, 0, H + 0.001), mat="M_Red", seg=40, seg2=4)  # noqa: F821
    elif fid == "frostborn":
        for k in range(6):
            a = k * 1.1 + 0.3
            ellipsoid((math.cos(a) * 0.26, math.sin(a) * 0.26, H), (0.05, 0.04, 0.018), mat="M_White", seg=8, rings=5)  # noqa: F821
        for a, h in ((2.3, 0.09), (2.6, 0.06), (5.6, 0.07)):
            cone(0.022, h, loc=(math.cos(a) * 0.3, math.sin(a) * 0.3, H - 0.005), rot=(0.25, 0.2, a), mat="M_Ice", seg=5)  # noqa: F821
    elif fid == "emerald":
        for k in range(14):
            a = k * 0.45
            r = 0.2 + 0.13 * rnd[k % 10]
            cone(0.012, 0.035 + 0.02 * rnd[(k + 3) % 10], loc=(math.cos(a) * r, math.sin(a) * r, H - 0.003), rot=(0.2 * rnd[k % 10], 0.2, a), mat="M_Leaf", seg=4)  # noqa: F821
        for a in (2.4, 5.2):
            cyl(0.008, 0.03, loc=(math.cos(a) * 0.3, math.sin(a) * 0.3, H + 0.015), mat="M_White", seg=6)  # noqa: F821
            ellipsoid((math.cos(a) * 0.3, math.sin(a) * 0.3, H + 0.032), (0.025, 0.025, 0.012), mat="M_Red", seg=10, rings=6)  # noqa: F821
        tube((0.1, 0.3, H), (0.25, 0.15, H + 0.005), 0.012, r2=0.005, mat="M_Bark", seg=6)  # noqa: F821
    elif fid == "ironforge":
        for k in range(6):
            a = k * math.tau / 6
            sphere(0.012, loc=(math.cos(a) * R * 0.97, math.sin(a) * R * 0.97, H * 0.55), mat="M_Gold", seg=8, rings=5)  # noqa: F821
            sphere(0.008, loc=(math.cos(a + 0.52) * R * 0.78, math.sin(a + 0.52) * R * 0.78, H + 0.002), mat="M_Iron", seg=6, rings=4)  # noqa: F821
        for k in range(3):
            a = k * math.tau / 3
            box((0.3, 0.004, 0.003), loc=(0, 0, H + 0.001), rot=(0, 0, a), mat="M_Black")  # noqa: F821
    elif fid == "sunfire":
        for k in range(12):
            a = k * math.tau / 12
            flat([(-0.012, 0.016), (0.012, 0.016), (0, 0.05)], 0.004, loc=(math.cos(a) * R * 0.975, math.sin(a) * R * 0.975, 0), rot=(0, 0, a + math.pi / 2), mat="M_Gold")  # noqa: F821
        for k in range(5):
            a = k * 1.3 + 0.4
            ellipsoid((math.cos(a) * 0.27, math.sin(a) * 0.27, H), (0.05, 0.03, 0.01), rot=(0, 0, a), mat=f"M_Base_{fid}_side", seg=8, rings=4)  # noqa: F821
    elif fid == "undying":
        for a in (2.1, 4.3, 5.4):
            tube((math.cos(a) * 0.28, math.sin(a) * 0.28, H + 0.006), (math.cos(a + 0.25) * 0.3, math.sin(a + 0.25) * 0.3, H + 0.006), 0.007, mat="M_Bone", seg=5)  # noqa: F821
        sphere(0.022, loc=(math.cos(3.4) * 0.3, math.sin(3.4) * 0.3, H + 0.015), mat="M_Bone", seg=8, rings=6)  # noqa: F821
        box((0.08, 0.025, 0.09), loc=(0.15, 0.27, H + 0.035), rot=(0.15, 0.1, 0.4), mat="M_DarkStone", bevel=0.012)  # noqa: F821
        torus(R * 0.7, 0.004, loc=(0, 0, H + 0.001), mat="M_Necro", seg=40, seg2=4)  # noqa: F821
    elif fid == "dragoncrest":
        for k in range(7):
            a = k * 0.9 + 0.2
            p0 = (math.cos(a) * 0.08, math.sin(a) * 0.08, H + 0.001)
            p1 = (math.cos(a + 0.2) * 0.33, math.sin(a + 0.2) * 0.33, H + 0.001)
            tube(p0, p1, 0.004, mat="M_Lava", seg=4)  # noqa: F821
        for k in range(8):
            a = k * math.tau / 8
            box((0.012, 0.004, 0.04), loc=(math.cos(a) * R * 0.97, math.sin(a) * R * 0.97, 0.035), rot=(0, 0, a + math.pi / 2), mat="M_Lava")  # noqa: F821
    elif fid == "savage":
        for k in range(6):
            box((0.11, 0.6, 0.006), loc=(-0.28 + k * 0.112, 0, H + 0.002), mat="M_Wood", bevel=0.003)  # noqa: F821
        cyl(R * 0.93, 0.004, loc=(0, 0, H + 0.0), mat=topm, seg=40)  # noqa: F821
        for k in range(8):
            a = k * math.tau / 8 + 0.2
            cone(0.012, 0.05, loc=(math.cos(a) * R * 0.88, math.sin(a) * R * 0.88, H), rot=(math.sin(a) * -0.4, math.cos(a) * 0.4, 0), mat="M_Bone", seg=5)  # noqa: F821
    elif fid == "celestial":
        for k in range(8):
            a = k * math.tau / 8
            flat([(-0.01, 0), (0.01, 0), (0, 0.04)], 0.003, loc=(math.cos(a) * 0.12, math.sin(a) * 0.12, H + 0.002), rot=(math.pi / 2, 0, a - math.pi / 2), mat="M_Holy")  # noqa: F821
        torus(0.1, 0.004, loc=(0, 0, H + 0.002), mat="M_Gold", seg=32, seg2=4)  # noqa: F821
        for k in range(4):
            a = k * math.tau / 4 + 0.4
            sphere(0.01, loc=(math.cos(a) * R * 0.75, math.sin(a) * R * 0.75, H + 0.004), mat="M_Holy", seg=6, rings=4)  # noqa: F821
    ob = pop_join("base_" + fid)  # noqa: F821
    col.objects.link(ob)
    return ob


FACTION_IDS = ["valor", "shadow", "frostborn", "emerald", "ironforge", "sunfire", "undying", "dragoncrest", "savage", "celestial"]

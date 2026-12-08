"""
The 60 RISE OF EMPIRES units. Each u_<id>(fig) function composes the building blocks
from build_figures.py. build_all_units() builds every unit into its own collection.
"""
import math
from mathutils import Vector, Matrix

UPF = (0, -0.35, 1)     # weapon pointing up and forward
UP = (0, 0, 1)
FWD = (0, -1, 0.25)


def merge(fig, other, M):
    """Add another Fig's groups to fig, transformed by M (used to seat riders)."""
    for name, parts in other.groups.items():
        for me, _m in parts:
            me.transform(M)
        fig.groups.setdefault(name, []).extend(parts)
        if name in other.pivots and name not in fig.pivots:
            fig.pivots[name] = tuple(M @ Vector(other.pivots[name]))


def rider(fig, opts, saddle, s=0.82, y=0.02):
    r = Fig("tmp")  # noqa: F821
    o = dict(opts)
    o.setdefault("legs", "mounted")
    humanoid(r, o)  # noqa: F821
    merge(fig, r, Matrix.Translation(Vector((0, y, saddle - 0.25 * s))) @ Matrix.Diagonal((s, s, s, 1)))


def arrow_fn(fire=False):
    def fn():
        cyl(0.004, 0.3, loc=(0, 0, 0.13), mat="M_Wood", seg=5)
        cone(0.009, 0.03, loc=(0, 0, 0.28), mat="M_Fire" if fire else "M_Steel", seg=6)
        if fire:
            sphere(0.02, loc=(0, 0, 0.3), mat="M_Fire", seg=8, rings=6)
        for k in range(3):
            a = k * math.tau / 3
            flat([(0, 0), (0.012, 0.01), (0.012, 0.04), (0, 0.04)], 0.002, loc=(0, 0, 0.0), rot=(0, 0, a), mat="M_Feather")
    return fn


def orb_fn(mat, r=0.04, sparks=0):
    def fn():
        sphere(r, loc=(0, 0, r * 0.6), mat=mat, seg=16, rings=10)
        for k in range(sparks):
            a = k * math.tau / max(1, sparks)
            cone(0.01, 0.05, loc=(math.cos(a) * r, math.sin(a) * r, r * 0.6), rot=(math.sin(a) * 1.2, -math.cos(a) * 1.2, 0), mat=mat, seg=5)
    return fn


def wheel(c, r=0.08, axis="x", w=0.025, spokes=6, mat="M_Wood"):
    rot = (0, math.pi / 2, 0) if axis == "x" else (math.pi / 2, 0, 0)
    torus(r, w * 0.5, loc=c, rot=rot, mat="M_Iron", seg=20, seg2=6)
    torus(r * 0.9, w * 0.45, loc=c, rot=rot, mat=mat, seg=20, seg2=6)
    cyl(r * 0.22, w * 1.4, loc=c, rot=rot, mat="M_Iron", seg=10)
    for k in range(spokes):
        a = k * math.tau / spokes
        if axis == "x":
            p = (c[0], c[1] + math.cos(a) * r * 0.85, c[2] + math.sin(a) * r * 0.85)
        else:
            p = (c[0] + math.cos(a) * r * 0.85, c[1], c[2] + math.sin(a) * r * 0.85)
        tube(c, p, w * 0.22, mat=mat, seg=5)


# ================================================================== INFANTRY
def u_swordsman(f):
    humanoid(f, dict(torso="mail", head="open", pauldrons="round", right=("forward", lambda: w_sword(), UPF),
                     left=("shield", shield_on_arm("kite"), UP)))


def u_spearman(f):
    humanoid(f, dict(torso="mail", head="kettle", pauldrons="layered", right=("forward", lambda: w_spear(), (0, -0.2, 1)),
                     left=("shield", shield_on_arm("round", r=0.09), UP)))


def u_axeman(f):
    humanoid(f, dict(torso="mail", head="horned", pauldrons="fur", cape="fur", cape_len=0.3,
                     right=("raise", lambda: w_axe(L=0.38, head=1.15), (0, 0.35, 1)),
                     left=("shield", shield_on_arm("round", r=0.085), UP)))


def u_mace_warrior(f):
    humanoid(f, dict(torso="plate", head="great", pauldrons="layered", right=("forward", lambda: w_mace(), UPF),
                     left=("shield", shield_on_arm("heater"), UP)))


def u_duelist(f):
    humanoid(f, dict(torso="cloth", tabard=False, head="cap", cape=True, cape_len=0.26, legs_mat="ROE_Leather",
                     body_extra=[lambda: torus(0.09, 0.012, loc=(0, 0, 0.44), mat="M_White", seg=18, seg2=6, scale=(1, 0.8, 0.6))],
                     right=("point", lambda: w_rapier(), (0, -1, 0.35)),
                     left=("down", lambda: w_dagger(), (0, -0.4, 1))))


def u_shield_guard(f):
    humanoid(f, dict(torso="plate", bulk=1.1, head="great", plume="ROE_Cloth", pauldrons="round", legs="skirt",
                     right=("forward", lambda: w_sword(L=0.22), UPF),
                     left=("shield", shield_on_arm("tower", s=1.05), UP, (1, 0, 0), (0, -0.03, -0.04))))


# ================================================================== RANGED
def u_archer(f):
    humanoid(f, dict(torso="leather", tabard=False, head="hood_open", quiver=True, cape=True, cape_len=0.3,
                     legs_mat="ROE_Leather", left_is_shield=False,
                     left=("bow", lambda: w_bow(), UP),
                     right=("draw", arrow_fn(), (0, -1, 0.0))))


def u_crossbowman(f):
    def pavise():
        box((0.16, 0.025, 0.26), loc=(0, 0.11, 0.33), rot=(-0.12, 0, 0), mat="ROE_Cloth", bevel=0.01)
        box((0.03, 0.03, 0.24), loc=(0, 0.125, 0.33), rot=(-0.12, 0, 0), mat="ROE_Trim")
    humanoid(f, dict(torso="mail", head="kettle", pauldrons="round", body_extra=[pavise],
                     two_hand=("two_r", "two_l", lambda: w_crossbow(), UP)))


def u_mounted_archer(f):
    h = horse(f, coat="M_Horse")
    rider(f, dict(torso="leather", tabard=False, head="hood_open", quiver=True, left_is_shield=False,
                  left=("bow", lambda: w_bow(H=0.42), UP), right=("draw", arrow_fn(), (0, -1, 0.0))), h)


def u_javelin_thrower(f):
    def bundle():
        for k in range(4):
            tube((0.03 + k * 0.012, 0.09, 0.2), (0.0 + k * 0.012, 0.11, 0.62), 0.006, mat="M_Wood", seg=5)
            cone(0.01, 0.04, loc=(0.0 + k * 0.012, 0.11, 0.62), mat="M_Steel", seg=5)
    humanoid(f, dict(torso="leather", tabard=False, head="open", pauldrons="round", body_extra=[bundle],
                     right=("throw", lambda: w_javelin(), (0, -1, 0.35)),
                     left=("shield", shield_on_arm("round", r=0.075), UP)))


def u_slinger(f):
    humanoid(f, dict(torso="cloth", tabard=False, head="bare", hair="M_Hair", legs_mat="ROE_Leather", satchel=True,
                     right=("raise", lambda: w_sling(), UP), left=("cast", None, UP), left_is_shield=False))


def u_fire_archer(f):
    def pot():
        cyl(0.03, 0.05, loc=(0.09, -0.02, 0.24), mat="M_Iron", seg=10)
        sphere(0.025, loc=(0.09, -0.02, 0.27), mat="M_Fire", seg=8, rings=6)
    humanoid(f, dict(torso="leather", tabard=False, head="hood_open", quiver=True, fletch="M_Red", body_extra=[pot],
                     left_is_shield=False, legs_mat="ROE_Leather",
                     left=("bow", lambda: w_bow(), UP), right=("draw", arrow_fn(fire=True), (0, -1, 0.0))))


# ================================================================== CAVALRY
def u_knight_cavalry(f):
    h = horse(f, coat="M_Horse", barding="ROE_Cloth")
    rider(f, dict(torso="plate", head="great", plume="ROE_Cloth", pauldrons="round",
                  right=("forward", lambda: w_spear(L=0.8, lance=True), (0, -1, 0.2)),
                  left=("shield", shield_on_arm("kite", s=0.9), UP)), h)


def u_light_cavalry(f):
    h = horse(f, coat="M_HorseDark", mane="M_Mane")
    rider(f, dict(torso="leather", tabard=False, head="turban", cape=True, cape_len=0.25,
                  right=("raise", lambda: w_sword(L=0.28, W=0.04), (0, 0.2, 1)), left=("rein", None, UP), left_is_shield=False), h)


def u_heavy_horseman(f):
    h = horse(f, coat="M_HorseDark", barding="ROE_Cloth", armored=True, scale=1.1)
    rider(f, dict(torso="plate", bulk=1.1, head="great", pauldrons="layered",
                  right=("raise", lambda: w_mace(L=0.34), (0, 0.3, 1)),
                  left=("shield", shield_on_arm("heater"), UP)), h, s=0.88)


def u_royal_cavalier(f):
    h = horse(f, coat="M_HorseWhite", barding="ROE_Cloth", armored=True, mane="M_White")
    rider(f, dict(torso="plate", head="great", crest=True, plume="M_White", pauldrons="layered", cape=True, cape_len=0.3,
                  right=("forward", lambda: w_spear(L=0.85, lance=True), (0, -1, 0.25)),
                  left=("shield", shield_on_arm("kite", s=0.95), UP)), h, s=0.86)


def u_charioteer(f):
    with f.part("body"):
        # cart
        lathe([(0.0, 0.12), (0.15, 0.12), (0.16, 0.3), (0.0, 0.3)], seg=16, loc=(0, 0.17, 0), mat="M_Wood", a0=0, a1=math.pi, closed=True, scale=(1, 0.9, 1))
        box((0.3, 0.2, 0.025), loc=(0, 0.2, 0.12), mat="M_DarkWood", bevel=0.005)
        torus(0.155, 0.01, loc=(0, 0.17, 0.3), mat="ROE_Trim", seg=16, seg2=5, a0=0, a1=math.pi, scale=(1, 0.9, 1))
        for sx in (-1, 1):
            wheel((sx * 0.18, 0.2, 0.11), r=0.11, axis="x")
            cone(0.012, 0.12, loc=(sx * 0.21, 0.2, 0.11), rot=(0, sx * math.pi / 2, 0), mat="M_Steel", seg=6)
        cyl(0.012, 0.42, loc=(0, -0.05, 0.16), rot=(math.pi / 2 + 0.15, 0, 0), mat="M_DarkWood", seg=8)
        box((0.26, 0.02, 0.02), loc=(0, -0.24, 0.22), mat="M_DarkWood")
        flat([(-0.06, 0.13), (0.06, 0.13), (0.07, 0.29), (-0.07, 0.29)], 0.01, loc=(0, 0.035, 0), mat="ROE_Cloth")
    hf = Fig("tmp")  # noqa: F821
    horse(hf, coat="M_Horse", barding="ROE_Cloth", scale=0.75)
    merge(f, hf, Matrix.Translation(Vector((0, -0.22, 0))))
    d = Fig("tmp")  # noqa: F821
    humanoid(d, dict(torso="plate", head="open", legs="legs", cape=True, cape_len=0.25,
                     right=("raise", lambda: w_spear(L=0.55), (0, -0.2, 1)), left=("rein", None, UP), left_is_shield=False))
    merge(f, d, Matrix.Translation(Vector((0, 0.18, 0.12))) @ Matrix.Diagonal((0.85, 0.85, 0.85, 1)))


def u_wolf_rider(f):
    h = quadruped(f, "wolf", scale=1.3)
    rider(f, dict(torso="leather", tabard=False, head="horned", pauldrons="fur",
                  right=("raise", lambda: w_axe(L=0.3), (0, 0.3, 1)), left=("rein", None, UP), left_is_shield=False), h, s=0.8, y=0.04)


# ================================================================== HEAVY
def u_warhammer_brute(f):
    humanoid(f, dict(torso="plate", bulk=1.3, head="horned", pauldrons="fur", cape="fur", cape_len=0.3,
                     two_hand=("two_r", "two_l", lambda: w_hammer(L=0.62, big=1.2), (0.35, -0.15, 1))))


def u_greatsword_knight(f):
    humanoid(f, dict(torso="plate", bulk=1.1, head="great", crest=True, pauldrons="layered", cape=True,
                     two_hand=("two_r", "two_l", lambda: w_greatsword(), (0.1, -0.3, 1))))


def u_berserker(f):
    humanoid(f, dict(torso="bare", bulk=1.12, head="wild", pauldrons="fur", legs_mat="M_Fur", tabard=False,
                     body_extra=[lambda: torus(0.1, 0.015, loc=(0, 0, 0.452), mat="M_Fur", seg=16, seg2=6, scale=(1.1, 0.85, 0.7))],
                     right=("raise", lambda: w_axe(L=0.34), (0, 0.4, 1)),
                     left=("forward", lambda: w_axe(L=0.3), (0.2, -0.4, 1))))


def u_paladin(f):
    def sun():
        sphere(0.03, loc=(0, -0.1, 0.38), mat="M_Holy", seg=10, rings=6, scale=(1, 0.3, 1))
    humanoid(f, dict(torso="plate", bulk=1.1, head="great", crest=True, plume="M_White", pauldrons="layered", cape=True,
                     body_extra=[sun],
                     right=("raise", lambda: w_hammer(L=0.4, big=0.6), (0, 0.2, 1)),
                     left=("shield", shield_on_arm("kite"), UP)))


def u_black_knight(f):
    humanoid(f, dict(torso="plate", bulk=1.15, head="visor", pauldrons="spiked", cape=True, cape_len=0.44, legs="skirt",
                     right=("forward", lambda: w_greatsword(L=0.42), (0.05, -0.3, 1)),
                     left=("shield", shield_on_arm("heater", s=1.05), UP)))


def u_executioner(f):
    humanoid(f, dict(torso="bare", bulk=1.18, head="hood", legs_mat="ROE_Leather", tabard=False,
                     body_extra=[lambda: flat([(-0.07, 0.27), (0.07, 0.27), (0.05, 0.12), (-0.05, 0.12)], 0.01, loc=(0, -0.085, 0), mat="ROE_Leather")],
                     two_hand=("two_r", "two_l", lambda: w_axe(L=0.62, head=1.7), (0.3, -0.2, 1))))


# ================================================================== SUPPORT
def u_standard_bearer(f):
    humanoid(f, dict(torso="plate", head="open", pauldrons="round",
                     right=("side", lambda: w_banner(), UP),
                     left=("shield", shield_on_arm("round", r=0.07), UP)))


def u_field_medic(f):
    def flask():
        sphere(0.025, loc=(0, 0, 0.03), mat="M_Ice", seg=10, rings=8)
        cyl(0.009, 0.03, loc=(0, 0, 0.065), mat="M_Ice", seg=8)
        cyl(0.011, 0.012, loc=(0, 0, 0.083), mat="M_Wood", seg=8)
    humanoid(f, dict(torso="cloth", head="hood_open", satchel=True, legs_mat="ROE_Leather",
                     right=("forward", flask, UP), left=("cast", lambda: cyl(0.025, 0.06, rot=(0, math.pi / 2, 0), mat="M_White", seg=12), UP),
                     left_is_shield=False))


def u_war_horn(f):
    humanoid(f, dict(torso="mail", head="horned", pauldrons="fur", cape="fur", cape_len=0.35,
                     left=("horn", lambda: w_horn(), UP), left_is_shield=False,
                     right=("side", lambda: w_axe(L=0.28), UP)))


def u_commander(f):
    def scroll():
        cyl(0.014, 0.1, rot=(0, math.pi / 2, 0), mat="M_Canvas", seg=10)
    humanoid(f, dict(torso="plate", head="open", plume="ROE_Cloth", pauldrons="layered", cape=True,
                     body_extra=[lambda: [ellipsoid((0, 0.01, 0.635 + k * 0.025), (0.012, 0.03, 0.02), mat="ROE_Cloth", seg=8, rings=6) for k in range(3)]],
                     right=("point", lambda: w_sword(L=0.26), (0, -1, 0.5)),
                     left=("down", scroll, UP), left_is_shield=False))


def u_engineer(f):
    def wrench():
        cyl(0.01, 0.2, loc=(0, 0, 0.08), mat="M_Wood", seg=8)
        box((0.09, 0.04, 0.045), loc=(0, 0, 0.19), mat="M_Iron", bevel=0.008)
        cone(0.014, 0.03, loc=(0.045, 0, 0.19), rot=(0, math.pi / 2, 0), mat="M_Iron", seg=6)
    humanoid(f, dict(torso="leather", head="kettle", backpack="planks", tabard=False, satchel=True,
                     body_extra=[lambda: flat([(-0.08, 0.42), (0.08, 0.42), (0.09, 0.14), (-0.09, 0.14)], 0.01, loc=(0, -0.088, 0), mat="ROE_Leather")],
                     right=("raise", wrench, (0, 0.3, 1)), left=("down", None, UP), left_is_shield=False))


def u_battle_monk(f):
    def beads():
        torus(0.07, 0.008, loc=(0, -0.02, 0.43), rot=(0.5, 0, 0), mat="M_DarkWood", seg=16, seg2=5)
    humanoid(f, dict(torso="robe", legs="robe", head="bald", tabard=False, body_extra=[beads],
                     two_hand=("two_r", "two_l", lambda: w_staff(L=0.8, top="plain"), (0.6, -0.2, 1))))


# ================================================================== SIEGE
def u_battering_ram(f):
    with f.part("body"):
        for sx in (-1, 1):
            box((0.03, 0.62, 0.04), loc=(sx * 0.16, 0, 0.1), mat="M_DarkWood", bevel=0.006)
            for sy in (-0.2, 0.2):
                wheel((sx * 0.2, sy, 0.085), r=0.085, axis="x")
            for sy in (-0.25, 0.0, 0.25):
                tube((sx * 0.16, sy, 0.1), (sx * 0.02, sy, 0.42), 0.014, mat="M_Wood", seg=6)
        box((0.36, 0.04, 0.03), loc=(0, -0.28, 0.12), mat="M_DarkWood")
        box((0.36, 0.04, 0.03), loc=(0, 0.28, 0.12), mat="M_DarkWood")
        for sx in (-1, 1):
            box((0.23, 0.68, 0.014), loc=(sx * 0.092, 0, 0.36), rot=(0, sx * 0.62, 0), mat="ROE_Leather", bevel=0.004)
        box((0.03, 0.7, 0.03), loc=(0, 0, 0.43), mat="M_DarkWood", bevel=0.005)
        for k in range(6):
            tube((-0.17, -0.3 + k * 0.12, 0.2), (0.0, -0.3 + k * 0.12, 0.43), 0.006, mat="M_Wood", seg=5)
            tube((0.17, -0.3 + k * 0.12, 0.2), (0.0, -0.3 + k * 0.12, 0.43), 0.006, mat="M_Wood", seg=5)
        flat([(-0.08, 0.36), (0.08, 0.36), (0.0, 0.43)], 0.02, loc=(0, -0.32, 0), mat="ROE_Trim")
    with f.part("rig_weapon", pivot=(0, 0.0, 0.32)):
        cyl(0.045, 0.7, loc=(0, -0.05, 0.22), rot=(math.pi / 2, 0, 0), mat="M_Bark", seg=12)
        ellipsoid((0, -0.43, 0.22), (0.06, 0.07, 0.06), mat="M_Iron", seg=14, rings=8)
        for sx in (-1, 1):
            cone(0.025, 0.05, loc=(sx * 0.03, -0.45, 0.22 + 0.03), rot=(math.pi / 2, 0, sx * 0.4), mat="M_Iron", seg=6)
        for y in (-0.3, 0.1):
            torus(0.048, 0.008, loc=(0, y, 0.22), rot=(math.pi / 2, 0, 0), mat="ROE_Trim", seg=14, seg2=5)
            tube((0, y, 0.26), (0, y, 0.4), 0.004, mat="M_Iron", seg=4)


def u_trebuchet(f):
    with f.part("body"):
        for sx in (-1, 1):
            box((0.04, 0.6, 0.04), loc=(sx * 0.15, 0, 0.06), mat="M_DarkWood", bevel=0.006)
            for sy in (-0.24, 0.24):
                wheel((sx * 0.19, sy, 0.07), r=0.07, axis="x")
            tube((sx * 0.15, -0.2, 0.08), (sx * 0.1, 0.0, 0.62), 0.016, mat="M_Wood", seg=6)
            tube((sx * 0.15, 0.2, 0.08), (sx * 0.1, 0.0, 0.62), 0.016, mat="M_Wood", seg=6)
            tube((sx * 0.14, -0.12, 0.3), (sx * 0.14, 0.12, 0.3), 0.01, mat="M_Wood", seg=5)
        for sy in (-0.27, 0.0, 0.27):
            box((0.34, 0.035, 0.035), loc=(0, sy, 0.08), mat="M_DarkWood", bevel=0.005)
        cyl(0.02, 0.26, loc=(0, 0, 0.62), rot=(0, math.pi / 2, 0), mat="M_Iron", seg=10)
        flat([(-0.06, 0.5), (0.06, 0.5), (0.0, 0.6)], 0.02, loc=(0.0, 0.0, 0.0), rot=(0, 0, math.pi / 2), mat="ROE_Cloth")
    with f.part("rig_arm", pivot=(0, 0, 0.62)):
        tube((0, 0.16, 0.6), (0, -0.48, 0.78), 0.018, r2=0.01, mat="M_Wood", seg=8)
        box((0.12, 0.12, 0.13), loc=(0, 0.2, 0.5), mat="M_DarkWood", bevel=0.01)
        box((0.13, 0.125, 0.02), loc=(0, 0.2, 0.56), mat="M_Iron")
        box((0.13, 0.125, 0.02), loc=(0, 0.2, 0.45), mat="M_Iron")
        tube((0, -0.48, 0.78), (0, -0.44, 0.62), 0.003, mat="M_Rope", seg=4)
        sphere(0.04, loc=(0, -0.44, 0.6), mat="M_Stone", seg=10, rings=8)


def u_siege_tower(f):
    with f.part("body"):
        prof = [(0.27, 0.05), (0.24, 0.85), (0.27, 0.86), (0.27, 0.95)]
        lathe(prof, seg=4, loc=(0, 0, 0), rot=(0, 0, math.pi / 4), mat="M_Wood", closed=False, cap_top=True)
        for z in (0.2, 0.42, 0.64, 0.86):
            lathe([(0.27 - z * 0.035, z - 0.015), (0.285 - z * 0.035, z), (0.27 - z * 0.035, z + 0.015)], seg=4, rot=(0, 0, math.pi / 4), mat="M_DarkWood", closed=True)
        for sx in (-1, 1):
            for sy in (-1, 1):
                tube((sx * 0.19, sy * 0.19, 0.05), (sx * 0.17, sy * 0.17, 0.95), 0.015, mat="M_DarkWood", seg=6)
        for k in range(4):
            a = k * math.pi / 2
            for c in (-1, 1):
                box((0.06, 0.06, 0.06), loc=(math.cos(a) * 0.17 + math.sin(a) * c * 0.11, math.sin(a) * 0.17 - math.cos(a) * c * 0.11, 0.98), mat="M_Wood", bevel=0.005)
        for sx in (-1, 1):
            flat([(-0.15, 0.25), (0.15, 0.25), (0.13, 0.62), (-0.13, 0.62)], 0.01, loc=(sx * 0.255, 0, 0), rot=(0, 0, math.pi / 2), mat="ROE_Leather")
        box((0.26, 0.03, 0.34), loc=(0, -0.27, 0.72), rot=(0.25, 0, 0), mat="M_DarkWood", bevel=0.006)
        for k in range(5):
            box((0.25, 0.012, 0.01), loc=(0, -0.29 - 0.0, 0.58 + k * 0.06), rot=(0.25, 0, 0), mat="M_Iron")
        for sx in (-1, 1):
            for sy in (-1, 1):
                wheel((sx * 0.29, sy * 0.15, 0.07), r=0.07, axis="x")
        cyl(0.008, 0.3, loc=(0.0, 0.0, 1.1), mat="M_DarkWood", seg=6)
        flat([(0, 1.24), (0.16, 1.2), (0, 1.14)], 0.006, rot=(0, 0, math.pi / 2), mat="ROE_Cloth")


def u_ballista(f):
    with f.part("body"):
        for a in (0, 2.1, 4.2):
            tube((0, 0, 0.26), (math.cos(a) * 0.2, math.sin(a) * 0.2, 0.02), 0.016, mat="M_DarkWood", seg=6)
        cyl(0.04, 0.06, loc=(0, 0, 0.27), mat="M_Iron", seg=10)
        wheel((0.13, 0.12, 0.33), r=0.05, axis="x", spokes=4)
    with f.part("rig_weapon", pivot=(0, 0, 0.32)):
        box((0.06, 0.5, 0.04), loc=(0, -0.05, 0.33), mat="M_Wood", bevel=0.008)
        for sx in (-1, 1):
            pts = [(sx * 0.02, -0.22, 0.34), (sx * 0.15, -0.2, 0.36), (sx * 0.27, -0.12, 0.37)]
            tube(pts[0], pts[1], 0.016, mat="M_DarkWood", seg=6)
            tube(pts[1], pts[2], 0.013, r2=0.008, mat="M_DarkWood", seg=6)
            tube(pts[2], (0, 0.08, 0.37), 0.003, mat="M_White", seg=4)
            box((0.05, 0.05, 0.07), loc=(sx * 0.04, -0.22, 0.34), mat="M_Iron", bevel=0.006)
        cyl(0.01, 0.5, loc=(0, -0.12, 0.37), rot=(math.pi / 2, 0, 0), mat="M_Wood", seg=6)
        cone(0.02, 0.06, loc=(0, -0.37, 0.37), rot=(math.pi / 2, 0, 0), mat="M_Steel", seg=6)
        for k in range(3):
            flat([(0, 0), (0.016, 0.0), (0.016, 0.04)], 0.002, loc=(0, 0.12, 0.37), rot=(math.pi / 2, k * 2.1, 0), mat="M_Feather")
        flat([(-0.03, 0.36), (0.03, 0.36), (0, 0.42)], 0.01, loc=(0, -0.29, 0.0), mat="ROE_Trim")


def u_catapult(f):
    with f.part("body"):
        for sx in (-1, 1):
            box((0.035, 0.56, 0.04), loc=(sx * 0.14, 0, 0.08), mat="M_DarkWood", bevel=0.006)
            for sy in (-0.2, 0.2):
                wheel((sx * 0.18, sy, 0.075), r=0.075, axis="x")
            tube((sx * 0.14, -0.08, 0.09), (sx * 0.12, -0.05, 0.36), 0.016, mat="M_Wood", seg=6)
        box((0.3, 0.035, 0.035), loc=(0, -0.06, 0.36), mat="ROE_Leather", bevel=0.005)
        for sy in (-0.24, 0.05, 0.24):
            box((0.3, 0.03, 0.03), loc=(0, sy, 0.09), mat="M_DarkWood")
        cyl(0.04, 0.26, loc=(0, 0.12, 0.12), rot=(0, math.pi / 2, 0), mat="M_Rope", seg=10)
    with f.part("rig_arm", pivot=(0, 0.12, 0.12)):
        tube((0, 0.12, 0.12), (0, -0.04, 0.4), 0.02, r2=0.016, mat="M_Wood", seg=8)
        lathe([(0.0, 0.0), (0.06, 0.01), (0.07, 0.05)], seg=12, loc=(0, -0.06, 0.4), rot=(0.5, 0, 0), mat="M_Iron")
        sphere(0.045, loc=(0, -0.07, 0.44), mat="M_Fire", seg=10, rings=8)


def u_war_wagon(f):
    with f.part("body"):
        box((0.34, 0.6, 0.2), loc=(0, 0, 0.23), mat="M_Wood", bevel=0.01)
        for sx in (-1, 1):
            for sy in (-0.2, 0.2):
                wheel((sx * 0.19, sy, 0.09), r=0.09, axis="x")
            for k in range(4):
                box((0.012, 0.13, 0.16), loc=(sx * 0.175, -0.21 + k * 0.14, 0.27), mat="ROE_Armor", bevel=0.005)
                sphere(0.01, loc=(sx * 0.183, -0.21 + k * 0.14, 0.32), mat="ROE_Trim", seg=6, rings=4)
            box((0.01, 0.5, 0.018), loc=(sx * 0.182, 0, 0.29), mat="M_Black")
            for k in range(3):
                cone(0.012, 0.06, loc=(sx * 0.18, -0.2 + k * 0.2, 0.17), rot=(0, sx * math.pi / 2, 0), mat="M_Iron", seg=6)
        lathe([(0.0, 0.33), (0.2, 0.33), (0.18, 0.43), (0.0, 0.47)], seg=4, rot=(0, 0, math.pi / 4), mat="ROE_Armor", scale=(1.0, 1.6, 1), cap_bottom=True)
        torus(0.2, 0.008, loc=(0, 0, 0.335), rot=(0, 0, math.pi / 4), mat="ROE_Trim", seg=4, seg2=4, scale=(1, 1.6, 1))
        box((0.3, 0.04, 0.16), loc=(0, -0.31, 0.22), mat="ROE_Armor", bevel=0.008)
        cone(0.02, 0.08, loc=(0, -0.33, 0.22), rot=(math.pi / 2, 0, 0), mat="M_Iron", seg=6)
        cyl(0.006, 0.2, loc=(0, 0.1, 0.55), mat="M_DarkWood", seg=6)
        flat([(0, 0.65), (0.12, 0.62), (0, 0.58)], 0.006, rot=(0, 0, math.pi / 2), loc=(0, 0.1, 0), mat="ROE_Cloth")


# ================================================================== FANTASY
def u_fire_mage(f):
    humanoid(f, dict(torso="robe", legs="robe", head="wizard", tabard=False, cape=True,
                     right=("side", lambda: w_staff(top="orb", orb_mat="M_Fire"), UP),
                     left=("cast", orb_fn("M_Fire", 0.035, sparks=5), UP), left_is_shield=False))


def u_ice_mage(f):
    def shards():
        for k in range(5):
            a = k * math.tau / 5
            cone(0.012, 0.07, loc=(math.cos(a) * 0.03, math.sin(a) * 0.03, 0.0), rot=(math.sin(a) * 0.8, -math.cos(a) * 0.8, 0), mat="M_Ice", seg=5)
    humanoid(f, dict(torso="robe", legs="robe", head="hood_open", tabard=False, cape=True,
                     body_extra=[lambda: torus(0.09, 0.016, loc=(0, 0, 0.45), mat="M_White", seg=16, seg2=6, scale=(1.1, 0.85, 0.7))],
                     right=("side", lambda: w_staff(top="crystal", orb_mat="M_Ice"), UP),
                     left=("cast", shards, UP), left_is_shield=False))


def u_storm_mage(f):
    def bolts():
        sphere(0.03, loc=(0, 0, 0.03), mat="M_Magic", seg=12, rings=8)
        for k in range(3):
            a = k * math.tau / 3
            p0 = (0, 0, 0.03)
            pts = [p0]
            for j in range(1, 4):
                pts.append((math.cos(a) * 0.03 * j + (0.012 if j % 2 else -0.012), math.sin(a) * 0.03 * j, 0.03 + 0.03 * j))
            for j in range(3):
                tube(pts[j], pts[j + 1], 0.005, mat="M_Magic", seg=4)
    humanoid(f, dict(torso="robe", legs="robe", head="wizard", tabard=False,
                     right=("side", lambda: w_staff(top="orb", orb_mat="M_Magic"), UP),
                     left=("cast", bolts, UP), left_is_shield=False))


def u_druid(f):
    def antlers():
        for s in (-1, 1):
            p = [(s * 0.04, 0, 0.58), (s * 0.08, 0.0, 0.65), (s * 0.1, 0.01, 0.72)]
            tube(p[0], p[1], 0.008, mat="M_Horn", seg=5)
            tube(p[1], p[2], 0.006, mat="M_Horn", seg=5)
            tube(p[1], (s * 0.12, -0.02, 0.66), 0.005, mat="M_Horn", seg=4)
        for k in range(8):
            a = 0.1 * math.pi + k * 0.11 * math.pi
            ellipsoid((math.cos(a) * 0.12, math.sin(a) * 0.1, 0.44), (0.03, 0.02, 0.02), rot=(0, 0, a), mat="M_Leaf", seg=8, rings=5)
    humanoid(f, dict(torso="robe", legs="robe", head="bare", hair="M_Hair", beard="M_White", tabard=False, cape=True,
                     body_extra=[antlers],
                     right=("side", lambda: w_staff(top="branch", orb_mat="M_Necro", wood="M_Bark"), UP),
                     left=("cast", orb_fn("M_Necro", 0.025), UP), left_is_shield=False))


def u_necromancer(f):
    humanoid(f, dict(torso="robe", legs="robe", head="hood", glow_eyes=True, tabard=False, cape=True, cape_len=0.45,
                     pauldrons="spiked",
                     right=("side", lambda: w_staff(top="skull", orb_mat="M_Necro"), UP),
                     left=("cast", orb_fn("M_Necro", 0.03, sparks=4), UP), left_is_shield=False))


def u_battle_mage(f):
    humanoid(f, dict(torso="plate", legs="robe", head="open", pauldrons="round", cape=True,
                     right=("forward", lambda: w_sword(L=0.34, glow="M_Magic"), UPF),
                     left=("cast", orb_fn("M_Magic", 0.03, sparks=4), UP), left_is_shield=False))


# ================================================================== UNIQUE
def u_stone_golem(f):
    rock = "M_Stone"
    with f.part("body"):
        for sx in (-1, 1):
            box((0.11, 0.12, 0.2), loc=(sx * 0.08, 0.0, 0.1), mat=rock, bevel=0.025)
        box((0.3, 0.2, 0.15), loc=(0, 0, 0.25), rot=(0.05, 0, 0), mat=rock, bevel=0.03)
        box((0.36, 0.24, 0.24), loc=(0, 0.01, 0.43), rot=(0.12, 0, 0), mat=rock, bevel=0.04)
        box((0.14, 0.13, 0.11), loc=(0, -0.07, 0.6), mat=rock, bevel=0.025)
        for sx in (-1, 1):
            sphere(0.014, loc=(sx * 0.03, -0.135, 0.61), mat="M_Magic", seg=8, rings=6)
        box((0.05, 0.01, 0.12), loc=(0, -0.13, 0.43), mat="M_Magic")
        box((0.14, 0.01, 0.02), loc=(0, -0.13, 0.46), mat="M_Magic")
        for k in range(5):
            ellipsoid((-0.12 + k * 0.06, 0.08, 0.56), (0.04, 0.03, 0.02), mat="M_Moss", seg=8, rings=5)
        box((0.3, 0.02, 0.03), loc=(0, -0.11, 0.31), mat="ROE_Trim", bevel=0.005)
    for side, grp in ((-1, "rig_weapon"), (1, "rig_shield")):
        with f.part(grp, pivot=(side * 0.2, 0.0, 0.5)):
            ellipsoid((side * 0.22, 0.0, 0.52), (0.09, 0.09, 0.08), mat=rock, seg=10, rings=6)
            box((0.1, 0.1, 0.2), loc=(side * 0.25, -0.02, 0.38), rot=(0.2, 0, 0), mat=rock, bevel=0.025)
            box((0.13, 0.13, 0.12), loc=(side * 0.26, -0.06, 0.24), mat=rock, bevel=0.035)
            box((0.012, 0.06, 0.012), loc=(side * 0.31, -0.06, 0.38), mat="M_Magic")


def u_dragon_rider(f):
    with f.part("body"):
        flight_stand(0.22)
        ellipsoid((0, 0.05, 0.42), (0.14, 0.26, 0.13), mat="M_Dragon", seg=20, rings=12)
        ellipsoid((0, 0.02, 0.38), (0.11, 0.22, 0.09), mat="M_DragonBelly", seg=16, rings=10)
        for sx in (-1, 1):
            for sy, z in ((-1, 0.36), (1, 0.38)):
                top = (sx * 0.1, sy * 0.14 + 0.04, z)
                knee = (sx * 0.14, sy * 0.16 + 0.04, 0.3)
                foot = (sx * 0.13, sy * 0.15, 0.24)
                limb(top, knee, 0.045, 0.03, mat="M_Dragon", seg=10)
                limb(knee, foot, 0.03, 0.022, mat="M_Dragon", seg=8)
                for c in range(3):
                    cone(0.008, 0.03, loc=(foot[0] + (c - 1) * 0.015, foot[1] - 0.02, foot[2] - 0.01), rot=(math.pi / 2 + 0.6, 0, 0), mat="M_Bone", seg=5)
        pts = [(0, 0.28, 0.42), (0, 0.42, 0.36), (0.06, 0.55, 0.3), (0.12, 0.64, 0.34), (0.14, 0.7, 0.42)]
        for i in range(4):
            limb(pts[i], pts[i + 1], 0.07 - i * 0.015, 0.055 - i * 0.015, mat="M_Dragon", seg=10)
        flat([(-0.05, 0), (0.05, 0), (0, 0.08)], 0.01, loc=pts[4], rot=(0.4, 0, 0.8), mat="M_Dragon")
        for k in range(8):
            cone(0.018, 0.05, loc=(0, -0.12 + k * 0.06, 0.54 - 0.01 * abs(k - 3)), rot=(0.3, 0, 0), mat="M_Horn", seg=5)
        lathe([(0.0, 0.53), (0.08, 0.53), (0.09, 0.55), (0.1, 0.56)], seg=14, loc=(0, -0.02, 0), mat="ROE_Leather", scale=(1, 1.3, 1))
        flat([(-0.1, 0.38), (0.1, 0.38), (0.08, 0.5), (-0.08, 0.5)], 0.008, loc=(0, -0.04, 0), rot=(0, 0, 0), mat="ROE_Cloth")
    with f.part("rig_head", pivot=(0, -0.18, 0.5)):
        pts = [(0, -0.16, 0.48), (0, -0.25, 0.58), (0, -0.3, 0.68), (0, -0.38, 0.74)]
        for i in range(3):
            limb(pts[i], pts[i + 1], 0.06 - i * 0.01, 0.05 - i * 0.01, mat="M_Dragon", seg=10)
        ellipsoid((0, -0.44, 0.75), (0.055, 0.08, 0.05), mat="M_Dragon", seg=14, rings=8)
        ellipsoid((0, -0.51, 0.72), (0.04, 0.06, 0.03), mat="M_Dragon", seg=12, rings=6)
        ellipsoid((0, -0.49, 0.695), (0.035, 0.055, 0.015), mat="M_DragonBelly", seg=10, rings=6)
        for s in (-1, 1):
            tube((s * 0.03, -0.42, 0.78), (s * 0.06, -0.34, 0.86), 0.012, r2=0.002, mat="M_Horn", seg=6)
            tube((s * 0.04, -0.4, 0.76), (s * 0.08, -0.33, 0.78), 0.009, r2=0.002, mat="M_Horn", seg=6)
            sphere(0.011, loc=(s * 0.035, -0.49, 0.765), mat="M_Eye", seg=6, rings=4)
        for k in range(4):
            cone(0.006, 0.02, loc=((k - 1.5) * 0.015, -0.55, 0.705), rot=(math.pi, 0, 0), mat="M_White", seg=4)
    with f.part("rig_wingL", pivot=(0.1, -0.02, 0.5)):
        begin()
        wing(1, 0.5, "membrane", "M_Membrane")
        end(Matrix.Translation(Vector((0.1, -0.02, 0.5))))
    with f.part("rig_wingR", pivot=(-0.1, -0.02, 0.5)):
        begin()
        wing(-1, 0.5, "membrane", "M_Membrane")
        end(Matrix.Translation(Vector((-0.1, -0.02, 0.5))))
    r = Fig("tmp")  # noqa: F821
    humanoid(r, dict(torso="plate", head="great", crest=True, plume="ROE_Cloth", pauldrons="layered", legs="mounted", cape=True, cape_len=0.25,
                     right=("raise", lambda: w_spear(L=0.6), (0, -0.6, 1)), left=("rein", None, UP), left_is_shield=False))
    merge(f, r, Matrix.Translation(Vector((0, -0.02, 0.38))) @ Matrix.Diagonal((0.72, 0.72, 0.72, 1)))


def u_war_bear(f):
    quadruped(f, "bear", scale=1.45, armor=True)


def u_skeleton_warrior(f):
    with f.part("body"):
        for s in (-1, 1):
            limb((s * 0.04, 0, 0.24), (s * 0.045, -0.01, 0.13), 0.012, mat="M_Bone", seg=6)
            limb((s * 0.045, -0.01, 0.13), (s * 0.048, 0.0, 0.035), 0.011, mat="M_Bone", seg=6)
            ellipsoid((s * 0.048, -0.02, 0.018), (0.02, 0.04, 0.014), mat="M_Bone", seg=8, rings=5)
            sphere(0.018, loc=(s * 0.045, -0.012, 0.13), mat="M_Bone", seg=8, rings=6)
        ellipsoid((0, 0, 0.25), (0.06, 0.04, 0.03), mat="M_Bone", seg=10, rings=6)
        for k in range(7):
            sphere(0.015, loc=(0, 0.02, 0.27 + k * 0.028), mat="M_Bone", seg=6, rings=4)
        for k in range(5):
            torus(0.07 - abs(k - 2) * 0.008, 0.008, loc=(0, -0.005, 0.32 + k * 0.03), mat="M_Bone", seg=14, seg2=4, scale=(1, 0.78, 1), a0=-0.15 * math.pi, a1=1.15 * math.pi)
        tube((0, -0.05, 0.31), (0, -0.06, 0.44), 0.01, mat="M_Bone", seg=6)
        flat([(-0.06, 0.29), (0.06, 0.29), (0.05, 0.16), (0.02, 0.18), (0, 0.13), (-0.03, 0.17), (-0.05, 0.15)], 0.006, loc=(0, -0.05, 0), mat="ROE_Cloth")
        cyl(0.012, 0.05, loc=(0, 0.01, 0.48), mat="M_Bone", seg=6)
        begin()
        head_skull()
        lathe([(0.0, 0.07), (0.04, 0.065), (0.058, 0.04), (0.062, 0.01)], seg=16, mat="M_Iron")
        end(Matrix.Translation(Vector((0, 0, 0.53))))
    with f.part("rig_weapon", pivot=(-0.1, 0, 0.43)):
        limb((-0.1, 0, 0.43), (-0.13, -0.02, 0.34), 0.011, mat="M_Bone", seg=6)
        limb((-0.13, -0.02, 0.34), (-0.12, -0.09, 0.3), 0.01, mat="M_Bone", seg=6)
        begin()
        w_sword(L=0.24, mat="M_Iron", guard="M_Iron", grip="M_DarkWood")
        end(frame((-0.12, -0.09, 0.3), UPF))
    with f.part("rig_shield", pivot=(0.1, 0, 0.43)):
        limb((0.1, 0, 0.43), (0.14, -0.05, 0.36), 0.011, mat="M_Bone", seg=6)
        limb((0.14, -0.05, 0.36), (0.12, -0.11, 0.35), 0.01, mat="M_Bone", seg=6)
        begin()
        sh_round(r=0.075, mat="ROE_Cloth", boss="M_Iron", rim="M_Iron")
        end(frame((0.12, -0.14, 0.34), UP))


def u_assassin(f):
    humanoid(f, dict(torso="leather", tabard=False, head="hood", cape=True, cape_len=0.3, legs_mat="ROE_Leather", arms_mat="ROE_Leather",
                     body_extra=[lambda: flat([(-0.05, 0.47), (0.05, 0.47), (0.04, 0.44), (-0.04, 0.44)], 0.04, loc=(0, -0.05, 0.03), mat="M_Black")],
                     right=("forward", lambda: w_dagger(L=0.17), (0, -0.6, 0.6)),
                     left=("cast", lambda: w_dagger(L=0.15), (0, -0.3, -1))))


def u_troll(f):
    sk = "M_Troll"
    with f.part("body"):
        for s in (-1, 1):
            limb((s * 0.07, 0.03, 0.22), (s * 0.09, -0.02, 0.11), 0.05, 0.04, mat=sk, seg=10)
            limb((s * 0.09, -0.02, 0.11), (s * 0.09, 0.0, 0.035), 0.04, 0.035, mat=sk, seg=10)
            ellipsoid((s * 0.09, -0.04, 0.02), (0.045, 0.07, 0.022), mat=sk, seg=10, rings=6)
        ellipsoid((0, 0.0, 0.3), (0.15, 0.12, 0.13), mat=sk, seg=18, rings=10)
        ellipsoid((0, 0.02, 0.45), (0.17, 0.13, 0.13), rot=(0.4, 0, 0), mat=sk, seg=18, rings=10)
        lathe([(0.15, 0.17), (0.14, 0.26), (0.13, 0.28)], seg=16, mat="ROE_Leather", scale=(1, 0.85, 1))
        for k in range(5):
            sphere(0.012, loc=(-0.06 + k * 0.03, -0.11, 0.48 - abs(k - 2) * 0.012), mat="M_Bone", seg=6, rings=4)
        for k in range(6):
            cone(0.02, 0.05, loc=(-0.08 + k * 0.032, 0.08, 0.55), rot=(0.6, 0, 0), mat="M_Hair", seg=5)
        begin()
        ellipsoid((0, 0, 0), (0.07, 0.07, 0.06), mat=sk, seg=14, rings=8)
        ellipsoid((0, -0.07, -0.005), (0.02, 0.05, 0.02), rot=(-0.3, 0, 0), mat=sk, seg=8, rings=6)
        box((0.09, 0.05, 0.03), loc=(0, -0.04, -0.045), mat=sk, bevel=0.01)
        for s in (-1, 1):
            sphere(0.011, loc=(s * 0.03, -0.06, 0.02), mat="M_Eye", seg=6, rings=4)
            cone(0.009, 0.04, loc=(s * 0.03, -0.065, -0.04), rot=(-0.3, 0, 0), mat="M_Tusk", seg=5)
            cone(0.02, 0.07, loc=(s * 0.07, 0.0, 0.01), rot=(0, s * 1.4, 0), mat=sk, seg=5)
        end(Matrix.Translation(Vector((0, -0.09, 0.53))))
    with f.part("rig_weapon", pivot=(-0.17, 0.0, 0.48)):
        limb((-0.17, 0.0, 0.48), (-0.22, -0.04, 0.32), 0.045, 0.035, mat=sk, seg=10)
        limb((-0.22, -0.04, 0.32), (-0.2, -0.1, 0.2), 0.035, 0.03, mat=sk, seg=10)
        sphere(0.04, loc=(-0.2, -0.1, 0.2), mat=sk, seg=10, rings=6)
        begin()
        w_club(L=0.42, r=0.055)
        end(frame((-0.2, -0.1, 0.2), (0, -0.4, 1)))
    with f.part("rig_shield", pivot=(0.17, 0.0, 0.48)):
        limb((0.17, 0.0, 0.48), (0.22, -0.02, 0.3), 0.045, 0.035, mat=sk, seg=10)
        limb((0.22, -0.02, 0.3), (0.2, -0.06, 0.15), 0.035, 0.03, mat=sk, seg=10)
        ellipsoid((0.2, -0.07, 0.13), (0.045, 0.05, 0.04), mat=sk, seg=10, rings=6)


def u_falconer(f):
    def falcon():
        ellipsoid((0, 0, 0.04), (0.025, 0.03, 0.04), rot=(0.3, 0, 0), mat="M_Griffin", seg=10, rings=6)
        sphere(0.02, loc=(0, -0.015, 0.085), mat="M_Feather", seg=10, rings=6)
        cone(0.008, 0.02, loc=(0, -0.035, 0.085), rot=(math.pi / 2 + 0.4, 0, 0), mat="M_Beak", seg=5)
        for s in (-1, 1):
            flat([(0, 0.0), (s * 0.08, 0.05), (s * 0.1, 0.02), (s * 0.06, -0.01)], 0.004, loc=(s * 0.015, 0.0, 0.05), rot=(0.2, 0, 0), mat="M_Griffin")
        flat([(-0.015, 0.0), (0.015, 0.0), (0.0, -0.05)], 0.004, loc=(0, 0.03, 0.02), rot=(-0.8, 0, 0), mat="M_Griffin")
    humanoid(f, dict(torso="leather", tabard=False, head="hood_open", cape=True, cape_len=0.32, legs_mat="ROE_Leather",
                     right=("down", lambda: w_sword(L=0.18), (0, -0.2, 1)),
                     left=("perch", falcon, UP), left_is_shield=False))


def u_champion(f):
    humanoid(f, dict(torso="plate", bulk=1.15, head="great", crest=True, plume="ROE_Cloth", pauldrons="layered", cape=True, cape_len=0.45,
                     right=("raise", lambda: w_greatsword(L=0.46), (0, 0.12, 1)),
                     left=("shield", shield_on_arm("heater", s=1.05), UP)))


def u_boar_rider(f):
    h = quadruped(f, "boar", scale=1.35)
    rider(f, dict(torso="leather", tabard=False, head="horned", pauldrons="fur",
                  right=("forward", lambda: w_spear(L=0.62), (0, -0.7, 0.6)), left=("rein", None, UP), left_is_shield=False), h, s=0.78, y=0.04)


def u_minotaur(f):
    sk = "M_Bull"
    with f.part("body"):
        for s in (-1, 1):
            limb((s * 0.06, 0, 0.24), (s * 0.075, 0.02, 0.13), 0.042, 0.032, mat="M_Fur", seg=10)
            limb((s * 0.075, 0.02, 0.13), (s * 0.075, 0.0, 0.04), 0.03, 0.025, mat="M_Fur", seg=8)
            cyl(0.03, 0.04, loc=(s * 0.075, -0.01, 0.02), mat="M_Black", seg=8)
        lathe([(0.12, 0.17), (0.115, 0.22), (0.1, 0.27)], seg=16, mat="ROE_Leather", scale=(1, 0.85, 1))
        torus(0.1, 0.014, loc=(0, 0, 0.27), mat="ROE_Trim", seg=16, seg2=5, scale=(1, 0.85, 1))
        lathe([(0.1, 0.26), (0.13, 0.33), (0.15, 0.42), (0.13, 0.48), (0.06, 0.52)], seg=18, mat=sk, scale=(1, 0.8, 1), cap_top=True)
        pauldron(-1, "spiked", 1.2)
        begin()
        ellipsoid((0, 0, 0), (0.06, 0.07, 0.065), mat=sk, seg=14, rings=8)
        ellipsoid((0, -0.07, -0.025), (0.045, 0.05, 0.04), mat=sk, seg=12, rings=6)
        torus(0.018, 0.005, loc=(0, -0.115, -0.04), rot=(0, math.pi / 2, 0), mat="M_Gold", seg=12, seg2=4)
        for s in (-1, 1):
            sphere(0.01, loc=(s * 0.035, -0.055, 0.02), mat="M_Eye", seg=6, rings=4)
            pts = [(s * 0.05, 0, 0.03), (s * 0.1, -0.01, 0.05), (s * 0.13, -0.03, 0.1), (s * 0.12, -0.06, 0.14)]
            for i in range(3):
                tube(pts[i], pts[i + 1], 0.018 - i * 0.005, r2=0.013 - i * 0.005 if i < 2 else 0.002, mat="M_Bone", seg=8)
            cone(0.015, 0.035, loc=(s * 0.06, 0.02, 0.0), rot=(0, s * 1.3, 0), mat=sk, seg=5)
        end(Matrix.Translation(Vector((0, -0.03, 0.57))))
    with f.part("rig_weapon", pivot=(0, 0, 0.45)):
        for s, pose in ((-1, "two_r"), (1, "two_l")):
            arm(s, pose, sk, thick=1.35, bare=sk)
        begin()
        w_axe(L=0.62, head=1.3, double=True)
        end(frame((0, -0.14, 0.305), (0.35, -0.15, 1)))
    f.pivots["rig_weapon"] = (0, 0, 0.45)


def u_griffin_rider(f):
    with f.part("body"):
        flight_stand(0.18)
        ellipsoid((0, 0.06, 0.36), (0.11, 0.22, 0.11), mat="M_Griffin", seg=18, rings=10)
        ellipsoid((0, -0.1, 0.4), (0.12, 0.12, 0.12), mat="M_Griffin", seg=16, rings=10)
        for k in range(5):
            flat([(-0.03, 0), (0.03, 0), (0, -0.07)], 0.006, loc=((k - 2) * 0.04, -0.2, 0.42 - abs(k - 2) * 0.01), rot=(0.3, 0, 0), mat="M_Feather")
        for sx in (-1, 1):
            limb((sx * 0.07, 0.18, 0.32), (sx * 0.09, 0.2, 0.24), 0.04, 0.025, mat="M_Griffin", seg=8)
            limb((sx * 0.09, 0.2, 0.24), (sx * 0.08, 0.17, 0.2), 0.025, 0.02, mat="M_Griffin", seg=8)
            limb((sx * 0.07, -0.12, 0.32), (sx * 0.08, -0.16, 0.24), 0.03, 0.02, mat="M_Beak", seg=8)
            for c in range(3):
                cone(0.006, 0.03, loc=(sx * 0.08 + (c - 1) * 0.012, -0.17, 0.22), rot=(math.pi / 2 + 0.5, 0, 0), mat="M_Black", seg=5)
        for i in range(5):
            t = i / 4
            sphere(0.02 - 0.008 * t, loc=(0, 0.26 + 0.07 * t, 0.36 - 0.06 * t), mat="M_Griffin", seg=8, rings=5)
        ellipsoid((0, 0.6 - 0.2, 0.3), (0.03, 0.04, 0.03), mat="M_Hair", seg=8, rings=5)
        lathe([(0.0, 0.47), (0.07, 0.47), (0.085, 0.455)], seg=14, loc=(0, 0.02, 0), mat="ROE_Leather", scale=(1, 1.3, 1))
    with f.part("rig_head", pivot=(0, -0.15, 0.45)):
        limb((0, -0.15, 0.45), (0, -0.25, 0.52), 0.055, 0.04, mat="M_Feather", seg=10)
        ellipsoid((0, -0.28, 0.54), (0.04, 0.05, 0.045), mat="M_Feather", seg=12, rings=8)
        cone(0.02, 0.06, loc=(0, -0.31, 0.535), rot=(math.pi / 2 + 0.5, 0, 0), mat="M_Beak", seg=8)
        for s in (-1, 1):
            sphere(0.008, loc=(s * 0.026, -0.31, 0.555), mat="M_Black", seg=6, rings=4)
            flat([(0, 0), (s * 0.02, 0.05), (s * 0.03, 0.02)], 0.004, loc=(s * 0.02, -0.26, 0.57), rot=(0.5, 0, 0), mat="M_Feather")
    with f.part("rig_wingL", pivot=(0.09, -0.05, 0.45)):
        begin()
        wing(1, 0.42, "feather", "M_Griffin")
        end(Matrix.Translation(Vector((0.09, -0.05, 0.45))))
    with f.part("rig_wingR", pivot=(-0.09, -0.05, 0.45)):
        begin()
        wing(-1, 0.42, "feather", "M_Griffin")
        end(Matrix.Translation(Vector((-0.09, -0.05, 0.45))))
    r = Fig("tmp")  # noqa: F821
    humanoid(r, dict(torso="plate", head="great", plume="M_White", pauldrons="round", legs="mounted",
                     right=("forward", lambda: w_spear(L=0.7, lance=True), (0, -1, 0.3)),
                     left=("shield", shield_on_arm("kite", s=0.85), UP)))
    merge(f, r, Matrix.Translation(Vector((0, 0.03, 0.31))) @ Matrix.Diagonal((0.74, 0.74, 0.74, 1)))


def u_shadow_ranger(f):
    def leafcloak():
        for k in range(9):
            a = 0.15 * math.pi + k * 0.085 * math.pi
            ellipsoid((math.cos(a) * 0.14, math.sin(a) * 0.12, 0.25 + (k % 3) * 0.06), (0.03, 0.012, 0.025), rot=(0, 0, a), mat="M_Leaf", seg=6, rings=4)
    humanoid(f, dict(torso="leather", tabard=False, head="hood", quiver=True, cape=True, cape_len=0.42, legs_mat="ROE_Leather",
                     arms_mat="ROE_Leather", body_extra=[leafcloak], left_is_shield=False,
                     left=("bow", lambda: w_bow(H=0.52, mat="M_DarkWood"), UP), right=("draw", arrow_fn(), (0, -1, 0.0))))


def u_ogre(f):
    sk = "M_Ogre"
    with f.part("body"):
        for s in (-1, 1):
            limb((s * 0.09, 0.0, 0.22), (s * 0.1, -0.01, 0.1), 0.06, 0.05, mat=sk, seg=10)
            limb((s * 0.1, -0.01, 0.1), (s * 0.1, 0.0, 0.035), 0.05, 0.045, mat=sk, seg=10)
            ellipsoid((s * 0.1, -0.04, 0.02), (0.055, 0.08, 0.025), mat="ROE_Leather", seg=10, rings=6)
        ellipsoid((0, -0.02, 0.32), (0.19, 0.17, 0.17), mat=sk, seg=20, rings=12)
        ellipsoid((0, 0.0, 0.48), (0.17, 0.13, 0.1), mat=sk, seg=18, rings=10)
        torus(0.175, 0.025, loc=(0, -0.02, 0.24), mat="ROE_Leather", seg=20, seg2=6, scale=(1, 0.95, 1))
        box((0.09, 0.03, 0.07), loc=(0, -0.19, 0.24), mat="ROE_Armor", bevel=0.01)
        flat([(-0.1, 0.23), (0.1, 0.23), (0.08, 0.1), (-0.08, 0.1)], 0.012, loc=(0, -0.16, 0), mat="ROE_Cloth")
        ellipsoid((0.17, 0.0, 0.52), (0.08, 0.08, 0.05), mat="ROE_Armor", seg=12, rings=6)
        for k in range(3):
            cone(0.014, 0.05, loc=(0.19, -0.03 + k * 0.03, 0.56), rot=(0, 0.5, 0), mat="ROE_Trim", seg=5)
        begin()
        ellipsoid((0, 0, 0), (0.065, 0.06, 0.06), mat=sk, seg=14, rings=8)
        box((0.09, 0.05, 0.035), loc=(0, -0.035, -0.04), mat=sk, bevel=0.012)
        ellipsoid((0, -0.06, 0.0), (0.022, 0.02, 0.02), mat=sk, seg=8, rings=6)
        for s in (-1, 1):
            sphere(0.01, loc=(s * 0.025, -0.055, 0.02), mat="M_Black", seg=6, rings=4)
            cone(0.01, 0.03, loc=(s * 0.03, -0.06, -0.045), mat="M_Tusk", seg=5)
        end(Matrix.Translation(Vector((0, -0.05, 0.6))))
    with f.part("rig_weapon", pivot=(-0.19, 0.0, 0.48)):
        limb((-0.19, 0.0, 0.48), (-0.24, -0.04, 0.33), 0.055, 0.045, mat=sk, seg=10)
        limb((-0.24, -0.04, 0.33), (-0.22, -0.1, 0.22), 0.045, 0.04, mat=sk, seg=10)
        sphere(0.045, loc=(-0.22, -0.1, 0.22), mat=sk, seg=10, rings=6)
        begin()
        w_club(L=0.5, r=0.07)
        end(frame((-0.22, -0.1, 0.22), (0.1, -0.2, 1)))
    with f.part("rig_shield", pivot=(0.19, 0.0, 0.48)):
        limb((0.19, 0.0, 0.46), (0.24, -0.04, 0.32), 0.055, 0.045, mat=sk, seg=10)
        limb((0.24, -0.04, 0.32), (0.22, -0.08, 0.2), 0.045, 0.04, mat=sk, seg=10)
        ellipsoid((0.22, -0.09, 0.18), (0.05, 0.05, 0.045), mat=sk, seg=10, rings=6)


def u_treant(f):
    with f.part("body"):
        lathe([(0.0, 0.0), (0.2, 0.0), (0.13, 0.08), (0.11, 0.3), (0.12, 0.5), (0.1, 0.62), (0.0, 0.66)], seg=10, mat="M_Bark", scale=(1, 0.9, 1))
        for k in range(6):
            a = k * math.tau / 6 + 0.3
            pts = [(math.cos(a) * 0.1, math.sin(a) * 0.1, 0.08), (math.cos(a) * 0.2, math.sin(a) * 0.2, 0.03), (math.cos(a) * 0.27, math.sin(a) * 0.27, 0.01)]
            tube(pts[0], pts[1], 0.035, r2=0.022, mat="M_Bark", seg=6)
            tube(pts[1], pts[2], 0.022, r2=0.006, mat="M_Bark", seg=6)
        for k in range(8):
            a = k * 0.8
            tube((math.cos(a) * 0.11, math.sin(a) * 0.1, 0.12 + k * 0.05), (math.cos(a) * 0.12, math.sin(a) * 0.11, 0.2 + k * 0.05), 0.012, mat="M_Bark", seg=5)
        for s in (-1, 1):
            sphere(0.018, loc=(s * 0.04, -0.1, 0.48), mat="M_Necro", seg=8, rings=6)
            box((0.05, 0.02, 0.012), loc=(s * 0.04, -0.105, 0.5), rot=(0, s * 0.4, 0), mat="M_Bark")
        box((0.07, 0.02, 0.025), loc=(0, -0.105, 0.39), mat="M_Black", bevel=0.006)
        for k, (x, y, z, r) in enumerate([(0, 0, 0.74, 0.16), (0.12, 0.03, 0.68, 0.11), (-0.12, 0.02, 0.69, 0.11), (0.05, 0.1, 0.8, 0.1), (-0.05, -0.08, 0.78, 0.1), (0, 0.02, 0.86, 0.09)]):
            ellipsoid((x, y, z), (r, r, r * 0.75), mat="M_Leaf", seg=12, rings=8)
        for k in range(6):
            ellipsoid((-0.1 + k * 0.04, -0.09 + (k % 2) * 0.02, 0.14 + k * 0.03), (0.03, 0.015, 0.02), mat="M_Moss", seg=6, rings=4)
    for s, grp in ((-1, "rig_weapon"), (1, "rig_shield")):
        with f.part(grp, pivot=(s * 0.1, 0.0, 0.55)):
            pts = [(s * 0.1, 0.0, 0.55), (s * 0.22, -0.04, 0.48), (s * 0.28, -0.1, 0.33), (s * 0.27, -0.12, 0.24)]
            for i in range(3):
                tube(pts[i], pts[i + 1], 0.045 - i * 0.01, r2=0.035 - i * 0.01, mat="M_Bark", seg=8)
            for c in range(4):
                a = c * 1.4
                tube(pts[3], (pts[3][0] + math.cos(a) * 0.05, pts[3][1] - 0.03, pts[3][2] - 0.05 + math.sin(a) * 0.02), 0.012, r2=0.004, mat="M_Bark", seg=5)
            ellipsoid((pts[1][0] + s * 0.02, pts[1][1], pts[1][2] + 0.06), (0.06, 0.06, 0.05), mat="M_Leaf", seg=10, rings=6)


def u_holy_guardian(f):
    def helm_wings():
        for s in (-1, 1):
            for k in range(4):
                flat([(0, 0), (0.012, 0.0), (0.006, 0.07 - k * 0.012)], 0.004, loc=(s * (0.06 + k * 0.004), 0.01 + k * 0.012, 0.56 + 0.005 * k), rot=(-0.4, s * 0.5, 0), mat="M_White")
        torus(0.06, 0.006, loc=(0, 0.0, 0.68), mat="M_Holy", seg=24, seg2=5)
    humanoid(f, dict(torso="plate", bulk=1.12, head="great", pauldrons="layered", cape=True, cape_len=0.45, legs="skirt",
                     body_extra=[helm_wings],
                     right=("forward", lambda: w_sword(L=0.38, glow="M_Holy"), UPF),
                     left=("shield", shield_on_arm("tower"), UP, (1, 0, 0), (0, -0.02, -0.03))))


def u_spectral_knight(f):
    f.remap = {"ROE_Armor": "M_Ghost", "ROE_Leather": "M_Ghost", "M_Iron": "M_Ghost"}
    humanoid(f, dict(torso="plate", head="great", pauldrons="spiked", cape=True, cape_len=0.4, legs="wisp",
                     right=("forward", lambda: w_sword(L=0.34, glow="M_Magic"), UPF),
                     left=("shield", shield_on_arm("heater"), UP)))


def u_phoenix(f):
    with f.part("body"):
        flight_stand(0.2)
        ellipsoid((0, 0.02, 0.4), (0.07, 0.13, 0.08), rot=(0.25, 0, 0), mat="M_Gold", seg=16, rings=10)
        ellipsoid((0, -0.04, 0.42), (0.065, 0.08, 0.075), mat="M_Fire", seg=14, rings=8)
        for k in range(7):
            a = (k - 3) * 0.16
            flat([(-0.018, 0), (0.018, 0), (0.01, 0.3 + 0.08 * (3 - abs(k - 3))), (0, 0.36 + 0.08 * (3 - abs(k - 3))), (-0.01, 0.3)], 0.006,
                 loc=(0, 0.12, 0.38), rot=(-1.9, 0, a), mat="M_Fire" if k % 2 else "M_Gold")
        for s in (-1, 1):
            limb((s * 0.03, 0.02, 0.33), (s * 0.03, 0.0, 0.26), 0.012, mat="M_Beak", seg=6)
            for c in range(3):
                cone(0.005, 0.025, loc=(s * 0.03 + (c - 1) * 0.01, -0.01, 0.25), rot=(math.pi / 2 + 0.6, 0, 0), mat="M_Black", seg=4)
    with f.part("rig_head", pivot=(0, -0.08, 0.45)):
        limb((0, -0.07, 0.45), (0, -0.12, 0.55), 0.035, 0.028, mat="M_Fire", seg=8)
        sphere(0.04, loc=(0, -0.14, 0.58), mat="M_Gold", seg=12, rings=8)
        cone(0.016, 0.05, loc=(0, -0.17, 0.575), rot=(math.pi / 2 + 0.4, 0, 0), mat="M_Beak", seg=6)
        for s in (-1, 1):
            sphere(0.008, loc=(s * 0.022, -0.17, 0.595), mat="M_Black", seg=6, rings=4)
        for k in range(5):
            flat([(-0.01, 0), (0.01, 0), (0, 0.08 + 0.02 * (2 - abs(k - 2)))], 0.005, loc=(0, -0.12, 0.6), rot=(-0.7 + k * 0.08, 0, (k - 2) * 0.25), mat="M_Fire")
    with f.part("rig_wingL", pivot=(0.06, -0.02, 0.45)):
        begin()
        wing(1, 0.44, "fire")
        end(Matrix.Translation(Vector((0.06, -0.02, 0.45))))
    with f.part("rig_wingR", pivot=(-0.06, -0.02, 0.45)):
        begin()
        wing(-1, 0.44, "fire")
        end(Matrix.Translation(Vector((-0.06, -0.02, 0.45))))


def u_king(f):
    humanoid(f, dict(torso="plate", legs="robe", head="crown", pauldrons="round", cape="fur", cape_len=0.47, bulk=1.08,
                     right=("forward", lambda: w_sword(L=0.34), UPF),
                     left=("cast", lambda: w_scepter(), UP), left_is_shield=False))


# ================================================================== registry
UNIT_SCALE = {
    # overall scale of the finished model; default 1.0 (about 0.62 m tall)
    "warhammer_brute": 1.06, "troll": 1.15, "ogre": 1.12, "minotaur": 1.08, "treant": 1.05, "stone_golem": 1.12,
    "dragon_rider": 1.1, "war_bear": 1.0, "siege_tower": 0.95, "slinger": 0.95, "assassin": 0.97, "skeleton_warrior": 0.97,
}

# base size: s / m / l (radius 0.34 / 0.4 / 0.46 on a 1 m square)
UNIT_BASE = {
    "s": ["swordsman", "spearman", "axeman", "mace_warrior", "duelist", "archer", "crossbowman", "javelin_thrower", "slinger",
          "fire_archer", "standard_bearer", "field_medic", "war_horn", "commander", "engineer", "battle_monk", "fire_mage",
          "ice_mage", "storm_mage", "druid", "necromancer", "skeleton_warrior", "assassin", "falconer", "shadow_ranger", "battle_mage"],
    "m": ["shield_guard", "berserker", "greatsword_knight", "paladin", "black_knight", "executioner", "holy_guardian",
          "spectral_knight", "champion", "king", "ballista", "phoenix"],
    "l": ["mounted_archer", "knight_cavalry", "light_cavalry", "heavy_horseman", "royal_cavalier", "charioteer", "wolf_rider",
          "warhammer_brute", "battering_ram", "trebuchet", "siege_tower", "catapult", "war_wagon", "stone_golem", "dragon_rider",
          "war_bear", "troll", "boar_rider", "minotaur", "griffin_rider", "ogre", "treant"],
}


def base_size(uid):
    for k, ids in UNIT_BASE.items():
        if uid in ids:
            return k
    return "s"


def build_unit(uid, col):
    f = Fig(uid)  # noqa: F821
    f.remap = {}
    globals()["u_" + uid](f)
    if f.remap:
        for name, parts in f.groups.items():
            f.groups[name] = [(me, f.remap.get(m, m)) for me, m in parts]
    s = UNIT_SCALE.get(uid, 1.0)
    root = f.build(col, Matrix.Diagonal((s, s, s, 1)), extras={"base": base_size(uid)})
    return root


ALL_UNITS = [n[2:] for n in list(globals().keys()) if n.startswith("u_")]

"""
Main-menu factory hall. The player's droid stands on the turntable at the origin.

Animated nodes (driven by src/scenes/menuScene.js):
  factory__turntable            spins (Z)
  factory__armN_base            yaw (Z)  -> child factory__armN_upper  pitch (X)
                                          -> child factory__armN_fore   pitch (X)
                                          -> child factory__armN_tool   with empty factory__armN__S_tip
  factory__beltN                conveyor belt surfaces (the game scrolls items along them)
  factory__holoN                holographic screens (AR_Glow; the game draws on them)
  factory__standN               empty: where a partially built droid is placed
Front of the hall faces the camera (three.js +Z = Blender -Y).
"""
import math


def arm(col, idx, base_loc, yaw0=0.0):
    push()
    cyl(0.45, 0.25, (0, 0, 0.125), (0, 0, 0), "AR_DarkSteel", seg=20, bevel=0.03)
    cyl(0.32, 0.5, (0, 0, 0.5), (0, 0, 0), "AR_Hazard", seg=20, bevel=0.03)
    box((0.5, 0.36, 0.3), (0, 0, 0.85), (0, 0, 0), "AR_Hazard", bevel=0.05)
    cyl(0.2, 0.62, (0, 0, 0.95), (0, math.pi / 2, 0), "AR_DarkSteel", seg=16)
    base = pop_join(f"factory__arm{idx}_base")
    link(base, col, None, base_loc)
    base.rotation_euler = (0, 0, yaw0)
    push()
    box((0.22, 0.22, 1.2), (0, 0, 0.6), (0, 0, 0), "AR_Hazard", bevel=0.04)
    box((0.24, 0.05, 0.9), (0, -0.12, 0.6), (0, 0, 0), "AR_HazardDark")
    tube((0.15, 0.08, 0.1), (0.15, 0.08, 1.1), 0.035, "AR_Steel", seg=8)
    cyl(0.16, 0.36, (0, 0, 1.2), (0, math.pi / 2, 0), "AR_DarkSteel", seg=16)
    up = pop_join(f"factory__arm{idx}_upper")
    link(up, col, base, (0, 0, 0.95))
    up.rotation_euler = (-0.5, 0, 0)
    push()
    box((0.18, 0.18, 1.0), (0, 0, 0.5), (0, 0, 0), "AR_Hazard", bevel=0.03)
    tube((-0.12, 0.06, 0.1), (-0.12, 0.06, 0.9), 0.025, "AR_Steel", seg=8)
    cyl(0.12, 0.26, (0, 0, 1.0), (0, math.pi / 2, 0), "AR_DarkSteel", seg=14)
    fo = pop_join(f"factory__arm{idx}_fore")
    link(fo, col, up, (0, 0, 1.2))
    fo.rotation_euler = (1.4, 0, 0)
    push()
    cyl(0.09, 0.18, (0, 0, 0.09), (0, 0, 0), "AR_DarkSteel", seg=12)
    cyl(0.05, 0.25, (0, 0, 0.3), (0, 0, 0), "AR_Steel", seg=10, r2=0.025)
    for a in (0, 2.1, 4.2):
        box((0.02, 0.02, 0.14), (0.06 * math.cos(a), 0.06 * math.sin(a), 0.22), (0, 0, a), "AR_DarkSteel")
    sphere(0.025, (0, 0, 0.44), mat="AR_GlowWarm", seg=8, rings=5)
    tool = pop_join(f"factory__arm{idx}_tool")
    link(tool, col, fo, (0, 0, 1.0))
    tool.rotation_euler = (0.4, 0, 0)
    e = bpy.data.objects.new(f"factory__arm{idx}__S_tip", None)
    e.location = (0, 0, 0.46)
    link(e, col, tool)


def conveyor(col, idx, loc, length, rot_z=0.0):
    push()
    x, y, z = 0, 0, 0
    box((length, 1.4, 0.12), (0, 0, 0.78), (0, 0, 0), "AR_Rubber")
    for sy in (-1, 1):
        box((length, 0.1, 0.25), (0, sy * 0.75, 0.82), (0, 0, 0), "AR_Hazard", bevel=0.02)
    n = int(length / 1.6)
    for k in range(n + 1):
        px = -length / 2 + k * length / n
        for sy in (-1, 1):
            box((0.12, 0.12, 0.72), (px, sy * 0.6, 0.36), (0, 0, 0), "AR_DarkSteel")
    for k in range(int(length / 0.4)):
        cyl(0.06, 1.3, (-length / 2 + 0.2 + k * 0.4, 0, 0.66), (math.pi / 2, 0, 0), "AR_Steel", seg=8)
    belt = pop_join(f"factory__belt{idx}")
    link(belt, col, None, loc)
    belt.rotation_euler = (0, 0, rot_z)


def holo(col, idx, loc, w, h, rot_z=0.0, tilt=0.0):
    push()
    box((w + 0.16, 0.08, h + 0.16), (0, 0.05, 0), (0, 0, 0), "AR_DarkSteel", bevel=0.02)
    hs = pop_join(f"factory__holoframe{idx}")
    link(hs, col, None, loc)
    hs.rotation_euler = (tilt, 0, rot_z)
    push()
    box((w, 0.01, h), (0, 0, 0), (0, 0, 0), "AR_Glow")
    sc = pop_join(f"factory__holo{idx}")
    link(sc, col, hs, (0, -0.005, 0))


def machine(x, y, w, d, h, accent="AR_GlowWarm"):
    box((w, d, h), (x, y, h / 2), (0, 0, 0), "AR_DarkSteel", bevel=0.05)
    box((w * 1.02, d * 1.02, 0.15), (x, y, h * 0.15), (0, 0, 0), "AR_Hazard")
    for k in range(3):
        box((w * 0.6, 0.04, 0.06), (x, y - d / 2 - 0.01, h * 0.5 + k * 0.18), (0, 0, 0), accent if k == 1 else "AR_Steel")
    box((w * 0.3, 0.04, h * 0.2), (x - w * 0.25, y - d / 2 - 0.02, h * 0.8), (0, 0, 0), "AR_Window")


def build_factory():
    arena_mats()  # noqa: F821
    col = collection("ENV_factory")
    # ---- static hall
    push()
    plane(40, 40, (0, 4, 0), "AR_Floor", uv=4.0, nx=4, ny=4)  # noqa: F821
    for k in range(-5, 6):
        box((40, 0.05, 0.012), (0, 4 + k * 4, 0.006), (0, 0, 0), "AR_DarkSteel")
        box((0.05, 40, 0.012), (k * 4, 4, 0.006), (0, 0, 0), "AR_DarkSteel")
    # back wall with ribs and windows
    box((40, 0.6, 12), (0, 12, 6), (0, 0, 0), "AR_DarkSteel")
    for k in range(-6, 7):
        box((0.5, 0.8, 12), (k * 3, 11.7, 6), (0, 0, 0), "AR_Steel")
        box((2.2, 0.1, 1.2), (k * 3 + 1.5, 11.65, 8.5), (0, 0, 0), "AR_Window")
        box((2.2, 0.12, 0.08), (k * 3 + 1.5, 11.6, 7.8), (0, 0, 0), "AR_GlowWarm")
    # side walls
    for s in (-1, 1):
        box((0.6, 30, 12), (s * 14, 0, 6), (0, 0, 0), "AR_DarkSteel")
        for k in range(8):
            box((0.8, 0.5, 12), (s * 13.7, -12 + k * 3.6, 6), (0, 0, 0), "AR_Steel")
    # ceiling girders + lamps
    for k in range(6):
        box((28, 0.4, 0.8), (0, -6 + k * 3.6, 10), (0, 0, 0), "AR_Steel")
        for s in (-1, 1):
            cyl(0.5, 0.3, (s * 5, -6 + k * 3.6, 9.4), (0, 0, 0), "AR_DarkSteel", seg=12)
            cyl(0.42, 0.05, (s * 5, -6 + k * 3.6, 9.24), (0, 0, 0), "AR_GlowWarm", seg=12)
    # catwalk on the back wall
    box((26, 1.6, 0.15), (0, 10.8, 4.0), (0, 0, 0), "AR_DarkSteel")
    box((26, 0.06, 0.06), (0, 10.05, 5.0), (0, 0, 0), "AR_Hazard")
    for k in range(14):
        cyl(0.03, 1.0, (-13 + k * 2, 10.05, 4.5), (0, 0, 0), "AR_Steel", seg=6)
    # turntable base
    cyl(1.5, 0.12, (0, 0, 0.06), (0, 0, 0), "AR_DarkSteel", seg=40, bevel=0.03)
    torus(1.52, 0.04, loc=(0, 0, 0.1), seg=48, seg2=6, mat="AR_GlowWarm")
    # machines around the hall
    machine(-9, 6, 3, 2.5, 3.2)
    machine(9, 6, 3, 2.5, 3.2, "AR_Glow")
    machine(-11, -1, 2, 3, 2.4, "AR_Glow")
    machine(11, -1, 2, 3, 2.4)
    for s in (-1, 1):
        lathe([(1.0, 0.0), (1.05, 0.2), (1.05, 3.2), (0.6, 3.8), (0.2, 4.0), (0.0, 4.0)], seg=24, loc=(s * 11.5, 9.5, 0), mat="AR_Paint", cap_bottom=True)
        for z in (0.8, 2.0, 3.0):
            torus(1.07, 0.05, loc=(s * 11.5, 9.5, z), seg=24, seg2=6, mat="AR_DarkSteel")
        tube((s * 10.4, 9.5, 2.5), (s * 8, 9.5, 2.5), 0.15, "AR_Steel", seg=10)
    # parts racks
    for s in (-1, 1):
        for lvl in range(3):
            box((2.6, 0.8, 0.08), (s * 6.5, 10.2, 0.6 + lvl * 0.9), (0, 0, 0), "AR_Steel")
        for px in (-1.25, 1.25):
            box((0.08, 0.8, 2.6), (s * 6.5 + px, 10.2, 1.3), (0, 0, 0), "AR_DarkSteel")
        for lvl in range(3):
            for k in range(3):
                cyl(0.25, 0.3, (s * 6.5 - 0.8 + k * 0.8, 10.2, 0.8 + lvl * 0.9), (0, 0, 0), "AR_Paint" if (k + lvl) % 2 else "AR_DeckLight", seg=12)
    # assembly stands under the arms
    for s in (-1, 1):
        cyl(0.7, 0.4, (s * 4.2, 3.2, 0.2), (0, 0, 0), "AR_DarkSteel", seg=20, bevel=0.03)
        torus(0.72, 0.03, loc=(s * 4.2, 3.2, 0.4), seg=32, seg2=4, mat="AR_Glow")
    static = pop_join("factory__static")
    link(static, col)
    # turntable top (spins)
    push()
    cyl(1.3, 0.06, (0, 0, 0.0), (0, 0, 0), "AR_DeckLight", seg=40)
    for k in range(8):
        a = k * math.tau / 8
        box((0.5, 0.04, 0.012), (0.9 * math.cos(a), 0.9 * math.sin(a), 0.035), (0, 0, a), "AR_DarkSteel")
    tt = pop_join("factory__turntable")
    link(tt, col, None, (0, 0, 0.15))
    # stands for partially built droids
    for i, s in enumerate((-1, 1)):
        e = bpy.data.objects.new(f"factory__stand{i}", None)
        e.location = (s * 4.2, 3.2, 0.4)
        col.objects.link(e)
    # robotic arms (two per stand)
    arm(col, 0, (-5.6, 4.6, 0), yaw0=-2.2)
    arm(col, 1, (-2.8, 1.8, 0), yaw0=0.9)
    arm(col, 2, (5.6, 4.6, 0), yaw0=2.2)
    arm(col, 3, (2.8, 1.8, 0), yaw0=-0.9)
    # conveyors
    conveyor(col, 0, (0, 8.2, 0), 22)
    conveyor(col, 1, (-9.5, 1.8, 0), 9, rot_z=math.pi / 2)
    # hologram screens
    holo(col, 0, (0, 11.2, 6.5), 6.0, 2.6)
    holo(col, 1, (-7.5, 11.2, 6.2), 3.4, 2.0)
    holo(col, 2, (7.5, 11.2, 6.2), 3.4, 2.0)
    holo(col, 3, (-3.0, 4.2, 2.6), 1.6, 0.9, rot_z=0.35, tilt=0.2)
    holo(col, 4, (3.0, 4.2, 2.6), 1.6, 0.9, rot_z=-0.35, tilt=0.2)
    return col


def export_factory():
    import os
    col = bpy.data.collections["ENV_factory"]
    glb = os.path.join(GAME, "assets/models/environments/factory.glb")  # noqa: F821
    export_glb(list(col.all_objects), glb)
    save_collection_blend(col, os.path.join(GAME, "blender/environments/factory.blend"))  # noqa: F821
    return os.path.getsize(glb)

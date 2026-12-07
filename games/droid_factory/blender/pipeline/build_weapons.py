"""
Builds all 24 weapons. Conventions:
  * Origin = the mounting clamp, which bolts onto a body's S_weaponR socket.
  * Built for the droid's RIGHT side; the game mirrors them (scale x = -1) for the left.
  * Barrels point forward (-Y). Muzzles are empties '<id>__S_muzzle' (and S_muzzle2).
  * Spinning barrels are children '<id>__spinY_*'.
  * DF_Primary on weapons is driven by the player's "Weapons" paint channel.
"""
import math

HALF_PI = math.pi / 2
ALONG_Y = (HALF_PI, 0, 0)  # cylinder axis -> Y


def clamp(w=0.08):
    box((0.07, 0.1, 0.07), (0.03, 0.0, 0.0), (0, 0, 0), "DF_Secondary", bevel=0.01)
    for sy in (-0.03, 0.03):
        cyl(0.01, 0.075, (0.03, sy, 0.0), (0, HALF_PI, 0), "DF_Metal", seg=8)


def barrel(x, z, y0, length, r, mat="DF_Metal", seg=16, r2=None):
    cyl(r, length, (x, y0 - length / 2, z), ALONG_Y, mat, seg=seg, r2=r2)


def muzzle_ring(x, z, y, r, mat="DF_Secondary", depth=0.03):
    cyl(r, depth, (x, y, z), ALONG_Y, mat, seg=16, bevel=0.004)


def side_profile(points, width, x=-0.04, mat="DF_Primary", bevel=0.008):
    """Housing from a side silhouette: points are (y, z), extruded across X."""
    prism(points, width, "YZ", loc=(x, 0, 0), mat=mat, bevel=bevel)


WEAPON_SCALE = 1.35


def scale_top(s=WEAPON_SCALE):
    """Scale everything on the current build stack about the mount point."""
    from mathutils import Matrix
    for me, _m in _stack[-1]:
        me.transform(Matrix.Scale(s, 4))


def wfinish(col, cid, pos, muzzles):
    scale_top()
    ob = finish(col, cid, pos)
    for k, m in enumerate(muzzles):
        socket(col, ob, cid, "muzzle" if k == 0 else f"muzzle{k + 1}", tuple(c * WEAPON_SCALE for c in m))
    return ob


def wchild(col, ob, cid, role, loc):
    scale_top()
    return child(col, ob, cid, role, tuple(c * WEAPON_SCALE for c in loc))


# ---------------------------------------------------------------- energy
def w_laser(col, pos):
    cid = "w_laser"
    clamp()
    side_profile([(0.14, -0.05), (-0.16, -0.05), (-0.2, 0.0), (-0.16, 0.06), (0.12, 0.06), (0.16, 0.02)], 0.1)
    barrel(-0.04, 0.0, -0.18, 0.22, 0.024)
    muzzle_ring(-0.04, 0.0, -0.39, 0.034)
    box((0.012, 0.16, 0.035), (-0.092, 0.0, 0.0), (0, 0, 0), "DF_Glow")
    for k in range(4):
        box((0.08, 0.012, 0.03), (-0.04, 0.06 - k * 0.04, 0.075), (0, 0, 0), "DF_Secondary")
    box((0.04, 0.06, 0.03), (-0.04, 0.1, -0.06), (0, 0, 0), "DF_Panel", bevel=0.005)
    return wfinish(col, cid, pos, [(-0.04, -0.41, 0.0)])


def w_rapid(col, pos):
    cid = "w_rapid"
    clamp()
    side_profile([(0.12, -0.05), (-0.08, -0.05), (-0.1, 0.05), (0.1, 0.06)], 0.11)
    cyl(0.07, 0.05, (-0.04, -0.12, 0.0), ALONG_Y, "DF_Secondary", seg=16, bevel=0.005)
    cyl(0.07, 0.08, (-0.04, 0.0, -0.12), (0, HALF_PI, 0), "DF_Panel", seg=20, bevel=0.006)  # drum mag
    cyl(0.03, 0.09, (-0.04, 0.0, -0.12), (0, HALF_PI, 0), "DF_Metal", seg=12)
    ob = wfinish(col, cid, pos, [(-0.04, -0.38, 0.0)])
    push()
    for k in range(3):
        a = k * math.tau / 3
        barrel(0.028 * math.cos(a), 0.028 * math.sin(a), 0.0, 0.22, 0.014, seg=10)
    cyl(0.05, 0.02, (0, -0.2, 0), ALONG_Y, "DF_Secondary", seg=14)
    cyl(0.045, 0.02, (0, -0.08, 0), ALONG_Y, "DF_Secondary", seg=14)
    wchild(col, ob, cid, "spinY_barrels", (-0.04, -0.145, 0.0))
    return ob


def w_burst(col, pos):
    cid = "w_burst"
    clamp()
    side_profile([(0.14, -0.06), (-0.12, -0.06), (-0.2, -0.02), (-0.2, 0.05), (-0.08, 0.08), (0.14, 0.07)], 0.1)
    for k in range(3):
        barrel(-0.04, -0.03 + k * 0.03, -0.2, 0.14, 0.012, seg=10)
    box((0.11, 0.03, 0.12), (-0.04, -0.33, 0.0), (0, 0, 0), "DF_Secondary", bevel=0.008)
    box((0.012, 0.2, 0.012), (-0.092, -0.02, 0.04), (0, 0, 0), "DF_Glow")
    prism([(0.0, 0.0), (0.08, 0.0), (0.06, 0.05)], 0.02, "YZ", loc=(-0.04, 0.02, 0.08), mat="DF_Accent")
    return wfinish(col, cid, pos, [(-0.04, -0.36, 0.0)])


def w_dual(col, pos):
    cid = "w_dual"
    clamp()
    box((0.2, 0.16, 0.08), (-0.08, 0.04, 0.0), (0, 0, 0), "DF_Secondary", bevel=0.012)
    for x in (-0.02, -0.14):
        side_profile([(0.12, -0.04), (-0.18, -0.04), (-0.2, 0.0), (-0.18, 0.05), (0.1, 0.05)], 0.07, x=x)
        barrel(x, 0.0, -0.2, 0.18, 0.02)
        muzzle_ring(x, 0.0, -0.38, 0.03)
        box((0.01, 0.12, 0.02), (x - 0.04, -0.02, 0.0), (0, 0, 0), "DF_Glow")
    return wfinish(col, cid, pos, [(-0.02, -0.4, 0.0), (-0.14, -0.4, 0.0)])


def w_rifle(col, pos):
    cid = "w_rifle"
    clamp()
    side_profile([(0.2, -0.04), (-0.12, -0.04), (-0.16, 0.0), (-0.12, 0.04), (0.2, 0.03)], 0.075)
    barrel(-0.04, 0.0, -0.14, 0.38, 0.016)
    for k in range(4):
        cyl(0.026, 0.02, (-0.04, -0.2 - k * 0.07, 0.0), ALONG_Y, "DF_Glow" if k % 2 == 0 else "DF_Secondary", seg=12)
    muzzle_ring(-0.04, 0.0, -0.53, 0.024, depth=0.04)
    # scope
    cyl(0.022, 0.18, (-0.04, -0.02, 0.08), ALONG_Y, "DF_Secondary", seg=14)
    cyl(0.018, 0.01, (-0.04, -0.115, 0.08), ALONG_Y, "DF_Lens", seg=12)
    box((0.02, 0.03, 0.04), (-0.04, -0.02, 0.05), (0, 0, 0), "DF_Metal")
    return wfinish(col, cid, pos, [(-0.04, -0.56, 0.0)])


def w_plasma(col, pos):
    cid = "w_plasma"
    clamp()
    sphere(0.1, (-0.06, 0.0, 0.0), mat="DF_Glow", seg=20, rings=10)
    for k in range(6):
        a = k * math.tau / 6
        tube((-0.06 + 0.11 * math.cos(a), 0.12, 0.11 * math.sin(a)), (-0.06 + 0.11 * math.cos(a), -0.12, 0.11 * math.sin(a)), 0.014, "DF_Primary", seg=8)
    cyl(0.12, 0.04, (-0.06, 0.12, 0.0), ALONG_Y, "DF_Secondary", seg=20, bevel=0.006)
    cyl(0.12, 0.04, (-0.06, -0.12, 0.0), ALONG_Y, "DF_Secondary", seg=20, bevel=0.006)
    cyl(0.05, 0.12, (-0.06, -0.2, 0.0), ALONG_Y, "DF_Primary", seg=18, r2=0.075)
    cyl(0.07, 0.012, (-0.06, -0.265, 0.0), ALONG_Y, "DF_Glow", seg=18)
    return wfinish(col, cid, pos, [(-0.06, -0.28, 0.0)])


def w_arc(col, pos):
    cid = "w_arc"
    clamp()
    side_profile([(0.12, -0.05), (-0.1, -0.05), (-0.12, 0.05), (0.1, 0.05)], 0.1)
    for k in range(4):
        torus(0.045, 0.012, loc=(-0.04, -0.06 + k * 0.045, 0.0), rot=(HALF_PI, 0, 0), seg=16, seg2=6, mat="DF_Accent")
    for z in (0.04, -0.04):
        tube((-0.04, -0.1, z), (-0.04, -0.3, z * 0.6), 0.012, "DF_Metal", seg=8)
        sphere(0.018, (-0.04, -0.3, z * 0.6), mat="DF_Metal", seg=10, rings=6)
    sphere(0.03, (-0.04, -0.3, 0.0), mat="DF_Glow", seg=14, rings=8)
    return wfinish(col, cid, pos, [(-0.04, -0.33, 0.0)])


def w_beam(col, pos):
    cid = "w_beam"
    clamp()
    side_profile([(0.14, -0.06), (-0.06, -0.06), (-0.1, 0.0), (-0.06, 0.06), (0.14, 0.06)], 0.12)
    cyl(0.06, 0.18, (-0.04, -0.17, 0.0), ALONG_Y, "DF_Primary", seg=20, r2=0.035)
    for k in range(3):
        cyl(0.068 - k * 0.01, 0.015, (-0.04, -0.1 - k * 0.06, 0.0), ALONG_Y, "DF_Secondary", seg=20)
    cyl(0.032, 0.02, (-0.04, -0.27, 0.0), ALONG_Y, "DF_Glow", seg=16)
    cyl(0.04, 0.12, (-0.04, 0.05, 0.08), ALONG_Y, "DF_Panel", seg=14)
    return wfinish(col, cid, pos, [(-0.04, -0.29, 0.0)])


# ---------------------------------------------------------------- explosive
def w_grenade(col, pos):
    cid = "w_grenade"
    clamp()
    barrel(-0.05, 0.0, 0.0, 0.32, 0.055, mat="DF_Primary", seg=20)
    cyl(0.075, 0.1, (-0.05, 0.08, 0.0), ALONG_Y, "DF_Secondary", seg=8, bevel=0.008)
    for k in range(6):
        a = k * math.tau / 6
        cyl(0.018, 0.102, (-0.05 + 0.05 * math.cos(a), 0.08, 0.05 * math.sin(a)), ALONG_Y, "DF_Dark", seg=8)
    muzzle_ring(-0.05, 0.0, -0.31, 0.065)
    cyl(0.035, 0.012, (-0.05, -0.33, 0.0), ALONG_Y, "DF_Dark", seg=14)
    box((0.02, 0.12, 0.03), (-0.05, -0.12, 0.07), (0, 0, 0), "DF_Accent")
    return wfinish(col, cid, pos, [(-0.05, -0.34, 0.0)])


def w_rocket(col, pos):
    cid = "w_rocket"
    clamp()
    box((0.18, 0.4, 0.1), (-0.08, -0.06, 0.0), (0, 0, 0), "DF_Primary", bevel=0.015)
    for x in (-0.03, -0.13):
        barrel(x, 0.01, 0.16, 0.48, 0.042, mat="DF_Secondary", seg=18)
        cyl(0.032, 0.012, (x, -0.32, 0.01), ALONG_Y, "DF_Dark", seg=14)
        cyl(0.03, 0.05, (x, -0.29, 0.01), ALONG_Y, "DF_Accent", seg=14, r2=0.012)  # rocket tip
        cyl(0.05, 0.04, (x, 0.18, 0.01), ALONG_Y, "DF_Metal", seg=16, r2=0.06)
    box((0.03, 0.06, 0.05), (-0.08, -0.12, 0.08), (0, 0, 0), "DF_Panel")
    box((0.02, 0.006, 0.02), (-0.08, -0.152, 0.09), (0, 0, 0), "DF_Glow")
    return wfinish(col, cid, pos, [(-0.03, -0.33, 0.01), (-0.13, -0.33, 0.01)])


def w_egrenade(col, pos):
    cid = "w_egrenade"
    clamp()
    barrel(-0.05, 0.0, 0.1, 0.4, 0.05, mat="DF_Primary", seg=20)
    for k in range(3):
        cyl(0.06, 0.03, (-0.05, 0.02 - k * 0.08, 0.0), ALONG_Y, "DF_Glow", seg=20)
    muzzle_ring(-0.05, 0.0, -0.3, 0.062)
    box((0.06, 0.12, 0.06), (-0.05, 0.05, -0.08), (0, 0, 0), "DF_Secondary", bevel=0.01)
    return wfinish(col, cid, pos, [(-0.05, -0.33, 0.0)])


def w_mortar(col, pos):
    cid = "w_mortar"
    clamp()
    box((0.16, 0.2, 0.06), (-0.07, 0.0, -0.03), (0, 0, 0), "DF_Secondary", bevel=0.012)
    cyl(0.05, 0.18, (-0.07, 0.02, 0.02), (0, HALF_PI, 0), "DF_Metal", seg=16)
    tilt = (HALF_PI - 0.75, 0, 0)
    cyl(0.075, 0.34, (-0.07, -0.08, 0.12), tilt, "DF_Primary", seg=22, bevel=0.008)
    cyl(0.088, 0.04, (-0.07, -0.18, 0.21), tilt, "DF_Secondary", seg=22)
    cyl(0.06, 0.01, (-0.07, -0.19, 0.225), tilt, "DF_Dark", seg=18)
    cyl(0.088, 0.04, (-0.07, 0.04, 0.02), tilt, "DF_Panel", seg=22)
    return wfinish(col, cid, pos, [(-0.07, -0.2, 0.24)])


def w_guided(col, pos):
    cid = "w_guided"
    clamp()
    box((0.18, 0.3, 0.16), (-0.09, -0.02, 0.02), (0, 0, 0), "DF_Primary", bevel=0.015)
    box((0.16, 0.02, 0.14), (-0.09, -0.17, 0.02), (0, 0, 0), "DF_Secondary")
    for k, (x, z) in enumerate(((-0.05, 0.06), (-0.13, 0.06), (-0.09, -0.02))):
        cyl(0.03, 0.02, (x, -0.18, z), ALONG_Y, "DF_Dark", seg=14)
        cyl(0.018, 0.022, (x, -0.185, z), ALONG_Y, "DF_Accent", seg=12)
    cyl(0.006, 0.14, (-0.02, 0.06, 0.16), (0, 0, 0), "DF_Metal", seg=6)
    sphere(0.012, (-0.02, 0.06, 0.23), mat="DF_Glow", seg=8, rings=5)
    box((0.012, 0.2, 0.012), (-0.182, -0.02, 0.06), (0, 0, 0), "DF_Glow")
    return wfinish(col, cid, pos, [(-0.09, -0.2, 0.04)])


def w_cluster(col, pos):
    cid = "w_cluster"
    clamp()
    lathe([(0.0, -0.16), (0.09, -0.16), (0.1, -0.12), (0.1, 0.14), (0.08, 0.17), (0.0, 0.17)], seg=6,
          loc=(-0.08, 0.0, 0.03), rot=(HALF_PI, 0, 0), mat="DF_Primary", cap_bottom=True, bevel=0.006)
    for k in range(6):
        a = k * math.tau / 6
        cyl(0.022, 0.02, (-0.08 + 0.05 * math.cos(a), -0.17, 0.03 + 0.05 * math.sin(a)), ALONG_Y, "DF_Dark", seg=10)
    cyl(0.022, 0.02, (-0.08, -0.17, 0.03), ALONG_Y, "DF_Accent", seg=10)
    torus(0.1, 0.012, loc=(-0.08, -0.05, 0.03), rot=(HALF_PI, 0, 0), seg=6, seg2=6, mat="DF_Secondary")
    return wfinish(col, cid, pos, [(-0.08, -0.19, 0.03)])


def w_swarm(col, pos):
    cid = "w_swarm"
    clamp()
    box((0.2, 0.24, 0.16), (-0.1, 0.0, 0.02), (0, 0, 0), "DF_Primary", bevel=0.015)
    box((0.18, 0.02, 0.14), (-0.1, -0.12, 0.02), (0, 0, 0), "DF_Secondary")
    for i in range(3):
        for j in range(2):
            x, z = -0.04 - i * 0.06, -0.01 + j * 0.06
            cyl(0.02, 0.02, (x, -0.13, z), ALONG_Y, "DF_Dark", seg=10)
            cyl(0.012, 0.022, (x, -0.135, z), ALONG_Y, "DF_Glow", seg=8)
    prism([(0.0, 0.0), (0.16, 0.0), (0.12, 0.05)], 0.02, "YZ", loc=(-0.1, 0.0, 0.11), mat="DF_Accent")
    return wfinish(col, cid, pos, [(-0.1, -0.15, 0.03)])


# ---------------------------------------------------------------- special
def w_pburst(col, pos):
    cid = "w_pburst"
    clamp()
    side_profile([(0.12, -0.05), (-0.14, -0.06), (-0.2, -0.04), (-0.2, 0.05), (0.1, 0.05)], 0.13)
    box((0.15, 0.04, 0.09), (-0.04, -0.21, 0.0), (0, 0, 0), "DF_Secondary", bevel=0.008)
    for i in range(3):
        for j in range(2):
            cyl(0.012, 0.01, (-0.08 + i * 0.04, -0.232, -0.018 + j * 0.036), ALONG_Y, "DF_Glow", seg=8)
    box((0.012, 0.18, 0.02), (-0.108, -0.02, 0.0), (0, 0, 0), "DF_Panel")
    return wfinish(col, cid, pos, [(-0.04, -0.24, 0.0)])


def w_flame(col, pos):
    cid = "w_flame"
    clamp()
    cyl(0.06, 0.24, (-0.06, 0.04, -0.04), ALONG_Y, "DF_Panel", seg=18, bevel=0.01)
    torus(0.062, 0.008, loc=(-0.06, 0.0, -0.04), rot=(HALF_PI, 0, 0), seg=18, seg2=6, mat="DF_Secondary")
    torus(0.062, 0.008, loc=(-0.06, 0.1, -0.04), rot=(HALF_PI, 0, 0), seg=18, seg2=6, mat="DF_Secondary")
    side_profile([(0.06, 0.02), (-0.14, 0.02), (-0.16, 0.06), (0.04, 0.08)], 0.06, x=-0.06)
    barrel(-0.06, 0.04, -0.14, 0.14, 0.022)
    cyl(0.03, 0.06, (-0.06, -0.31, 0.04), ALONG_Y, "DF_Secondary", seg=14, r2=0.042)
    tube((-0.06, 0.1, -0.0), (-0.06, -0.12, 0.03), 0.01, "DF_Dark", seg=6)
    sphere(0.01, (-0.06, -0.3, 0.0), mat="DF_Accent", seg=8, rings=5)
    return wfinish(col, cid, pos, [(-0.06, -0.35, 0.04)])


def w_cryo(col, pos):
    cid = "w_cryo"
    clamp()
    side_profile([(0.14, -0.05), (-0.14, -0.05), (-0.16, 0.0), (-0.12, 0.05), (0.14, 0.05)], 0.1)
    barrel(-0.04, 0.0, -0.15, 0.2, 0.026)
    for k in range(3):
        cyl(0.04, 0.012, (-0.04, -0.2 - k * 0.04, 0.0), ALONG_Y, "DF_Secondary", seg=16)
    for x in (-0.0, -0.08):
        cyl(0.022, 0.16, (x, 0.04, 0.07), ALONG_Y, "DF_Glow", seg=12)
        cyl(0.026, 0.02, (x, 0.13, 0.07), ALONG_Y, "DF_Metal", seg=12)
    muzzle_ring(-0.04, 0.0, -0.36, 0.034)
    return wfinish(col, cid, pos, [(-0.04, -0.38, 0.0)])


def w_mine(col, pos):
    cid = "w_mine"
    clamp()
    box((0.16, 0.22, 0.14), (-0.08, 0.02, 0.0), (0, 0, 0), "DF_Primary", bevel=0.014)
    box((0.1, 0.1, 0.06), (-0.08, 0.14, -0.06), (-0.5, 0, 0), "DF_Secondary", bevel=0.008)
    for k in range(3):
        cyl(0.04, 0.016, (-0.08, -0.04 + k * 0.05, 0.085), (0, 0, 0), "DF_Dark", seg=16)
        cyl(0.014, 0.018, (-0.08, -0.04 + k * 0.05, 0.088), (0, 0, 0), "DF_Glow", seg=10)
    box((0.012, 0.12, 0.02), (-0.162, 0.0, 0.0), (0, 0, 0), "DF_Accent")
    return wfinish(col, cid, pos, [(-0.08, 0.2, -0.08)])


def w_sonic(col, pos):
    cid = "w_sonic"
    clamp()
    side_profile([(0.12, -0.05), (-0.04, -0.05), (-0.04, 0.05), (0.12, 0.05)], 0.1)
    prof = [(0.03, 0.0), (0.05, -0.06), (0.09, -0.14), (0.12, -0.18), (0.11, -0.19), (0.08, -0.15), (0.04, -0.07), (0.0, -0.02)]
    lathe([(r, z) for (r, z) in prof], seg=24, loc=(-0.04, -0.04, 0.0), rot=(-HALF_PI, 0, 0), mat="DF_Primary", closed=True)
    for k in range(3):
        torus(0.05 + k * 0.025, 0.006, loc=(-0.04, -0.1 - k * 0.035, 0.0), rot=(HALF_PI, 0, 0), seg=20, seg2=5, mat="DF_Glow")
    sphere(0.03, (-0.04, -0.07, 0.0), mat="DF_Secondary", seg=12, rings=6)
    return wfinish(col, cid, pos, [(-0.04, -0.24, 0.0)])


def w_shock(col, pos):
    cid = "w_shock"
    clamp()
    side_profile([(0.14, -0.05), (-0.1, -0.05), (-0.12, 0.05), (0.12, 0.06)], 0.1)
    barrel(-0.04, 0.0, -0.1, 0.24, 0.022, mat="DF_Dark")
    for k in range(5):
        torus(0.036, 0.01, loc=(-0.04, -0.13 - k * 0.04, 0.0), rot=(HALF_PI, 0, 0), seg=16, seg2=6, mat="DF_Accent")
    for a in (0.0, math.pi):
        tube((-0.04 + 0.05 * math.cos(a), -0.1, 0.05 * math.sin(a) + 0.01), (-0.04 + 0.04 * math.cos(a), -0.36, 0.0), 0.007, "DF_Metal", seg=6)
    sphere(0.016, (-0.04, -0.35, 0.0), mat="DF_Glow", seg=10, rings=6)
    return wfinish(col, cid, pos, [(-0.04, -0.37, 0.0)])


def w_emp(col, pos):
    cid = "w_emp"
    clamp()
    barrel(-0.05, 0.0, 0.12, 0.3, 0.05, mat="DF_Primary", seg=20)
    for k in range(3):
        torus(0.06, 0.012, loc=(-0.05, 0.06 - k * 0.07, 0.0), rot=(HALF_PI, 0, 0), seg=18, seg2=6, mat="DF_Secondary")
    sphere(0.045, (-0.05, -0.2, 0.0), mat="DF_Glow", seg=16, rings=8)
    torus(0.05, 0.008, loc=(-0.05, -0.2, 0.0), rot=(0, HALF_PI, 0), seg=18, seg2=5, mat="DF_Metal")
    box((0.03, 0.1, 0.06), (-0.11, 0.06, 0.0), (0, 0, 0), "DF_Panel", bevel=0.006)
    return wfinish(col, cid, pos, [(-0.05, -0.24, 0.0)])


def w_shockwave(col, pos):
    cid = "w_shockwave"
    clamp()
    cyl(0.12, 0.08, (-0.1, 0.0, 0.03), (0, 0, 0), "DF_Primary", seg=24, bevel=0.01)
    torus(0.12, 0.012, loc=(-0.1, 0.0, 0.075), seg=28, seg2=6, mat="DF_Glow")
    for k in range(8):
        a = k * math.tau / 8
        box((0.04, 0.012, 0.05), (-0.1 + 0.12 * math.cos(a), 0.12 * math.sin(a), 0.03), (0, 0, a), "DF_Dark")
    cyl(0.06, 0.04, (-0.1, 0.0, 0.09), (0, 0, 0), "DF_Secondary", seg=18)
    sphere(0.035, (-0.1, 0.0, 0.11), mat="DF_Glow", seg=12, rings=6)
    return wfinish(col, cid, pos, [(-0.1, 0.0, 0.12)])


def w_rail(col, pos):
    cid = "w_rail"
    clamp()
    side_profile([(0.18, -0.05), (-0.04, -0.05), (-0.06, 0.05), (0.18, 0.05)], 0.11)
    for z in (0.035, -0.035):
        box((0.04, 0.5, 0.018), (-0.04, -0.28, z), (0, 0, 0), "DF_Primary", bevel=0.004)
        box((0.044, 0.44, 0.006), (-0.04, -0.28, z * 0.7), (0, 0, 0), "DF_Metal")
    for k in range(5):
        box((0.03, 0.04, 0.05), (-0.04, -0.1 - k * 0.09, 0.0), (0, 0, 0), "DF_Glow" if k % 2 == 0 else "DF_Secondary")
    cyl(0.04, 0.12, (-0.04, 0.12, 0.08), ALONG_Y, "DF_Panel", seg=16)
    return wfinish(col, cid, pos, [(-0.04, -0.54, 0.0)])


WEAPON_FNS = [w_laser, w_rapid, w_burst, w_dual, w_rifle, w_plasma, w_arc, w_beam,
              w_grenade, w_rocket, w_egrenade, w_mortar, w_guided, w_cluster, w_swarm,
              w_pburst, w_flame, w_cryo, w_mine, w_sonic, w_shock, w_emp, w_shockwave, w_rail]


def build_weapons():
    col = collection("DF_Weapons")
    roots = []
    for i, fn in enumerate(WEAPON_FNS):
        roots.append(fn(col, ((i % 8) * 0.9, 9.0 + (i // 8) * 0.9, 0.5)))
    return col, roots

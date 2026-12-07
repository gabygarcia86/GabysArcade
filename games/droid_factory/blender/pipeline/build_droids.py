"""
Builds every droid component (bodies, domes, mobility, accessories, armor) into the
current Blender file, one collection per category, laid out on a grid for preview.

Run with blender/pipeline/run.py (or exec df_lib.py first, then this file).

Attachment standard (local coordinates of each part, Z up, front = -Y):
  mobility  origin on the ground. S_body = where the body's bottom sits (z = H).
            Side legs are children '<id>__legL' / '<id>__legR' with their origin at the
            shoulder hub; the game moves them onto the body's shoulder sockets.
  body      origin at its bottom centre. Shoulders at z = 0.44 (S_shoulderL/R).
            S_dome on top (ring radius 0.33), S_weaponL/R, S_front, S_back.
  dome      origin at its base centre. S_top, S_side.
  accessory origin at its mount point.
  armor     origin at the body origin, sized for a body of radius 0.34 (prop 'radius').
"""
import math
from math import sin, cos, radians as rad

SHOULDER_Z = 0.44
RING_R = 0.33


# ---------------------------------------------------------------- small details
def bolts(r, z, count, a0=0.0, a1=TAU, size=0.012, mat="DF_Metal", full=True):
    def f(a, i):
        x, y, _ = polar(r, a)
        cyl(size, 0.012, (x, y, z), (0, math.pi / 2, a), mat, seg=8)
    ring_of(count, f, a0, a1, full)


def light(loc, r=0.018, mat="DF_Glow", rot=(math.pi / 2, 0, 0), depth=0.02):
    cyl(r, depth, loc, rot, mat, seg=12)


def front_light(r_surface, a, z, size=0.02, mat="DF_Glow"):
    x, y, _ = polar(r_surface, a)
    cyl(size, 0.02, (x, y, z), (math.pi / 2, 0, a + math.pi / 2), mat, seg=12)


def shoulder_boss(rs, z=SHOULDER_Z, rr=0.085, depth=0.05, mat="DF_Secondary"):
    for s in (1, -1):
        cyl(rr, depth, (s * (rs - depth / 2 + 0.01), 0, z), (0, math.pi / 2, 0), mat, seg=20, bevel=0.006)
        cyl(rr * 0.55, depth + 0.012, (s * (rs - depth / 2 + 0.012), 0, z), (0, math.pi / 2, 0), "DF_Metal", seg=16)


def panel(r, z0, z1, a_center, width, mat="DF_Panel", t=0.012, inset=-0.005):
    shell(r + inset, r + inset + t, z0, z1, a_center - width / 2, a_center + width / 2, seg=8, mat=mat)


def body_sockets(col, ob, cid, rs, top, wx, wz, fy, fz, by, bz):
    socket(col, ob, cid, "shoulderL", (rs, 0, SHOULDER_Z))
    socket(col, ob, cid, "shoulderR", (-rs, 0, SHOULDER_Z))
    socket(col, ob, cid, "dome", (0, 0, top))
    socket(col, ob, cid, "weaponL", (wx, 0, wz))
    socket(col, ob, cid, "weaponR", (-wx, 0, wz))
    socket(col, ob, cid, "front", (0, -fy, fz))
    socket(col, ob, cid, "back", (0, by, bz))
    socket(col, ob, cid, "armor", (0, 0, 0))


def weapon_pylons(wx, wz, r_body, mat="DF_Secondary"):
    """Short mounting pylons from the body side out to the weapon sockets."""
    for s in (1, -1):
        box((wx - r_body + 0.02, 0.07, 0.05), (s * (r_body + wx) / 2, 0, wz), (0, 0, 0), mat, bevel=0.008)


# ================================================================== BODIES
def body_standard(col, pos):
    cid = "body_standard"
    r, top = 0.335, 0.62
    lathe([(0.30, 0.0), (0.33, 0.03), (r, 0.06), (r, top - 0.05), (0.335, top - 0.02), (RING_R, top)],
          seg=40, cap_bottom=True, cap_top=True, mat="DF_Primary")
    torus(RING_R + 0.004, 0.012, loc=(0, 0, top - 0.004), seg=40)
    lathe([(0.305, -0.005), (0.345, 0.005), (0.345, 0.05), (0.31, 0.06)], seg=40, closed=True, mat="DF_Secondary")
    # front panel cluster
    panel(r, 0.30, 0.50, FRONT, 0.55, "DF_Panel")
    panel(r, 0.12, 0.26, FRONT - 0.32, 0.36, "DF_Secondary")
    panel(r, 0.12, 0.26, FRONT + 0.32, 0.36, "DF_Secondary")
    panel(r, 0.52, 0.56, FRONT, 1.4, "DF_Accent", t=0.008)
    for k in range(4):
        box((0.11, 0.012, 0.012), (0, -r - 0.012, 0.33 + k * 0.045), (0, 0, 0), "DF_Dark")
    front_light(r + 0.012, FRONT - 0.55, 0.42, 0.022)
    front_light(r + 0.012, FRONT + 0.55, 0.42, 0.016, "DF_Accent")
    # back panels & vents
    panel(r, 0.16, 0.52, BACK, 0.7, "DF_Secondary")
    vents((0, r + 0.014, 0.40), 5, 0.16, 0.014, 0.035, axis="z", mat="DF_Dark")
    panel(r, 0.08, 0.2, LEFT + 0.6, 0.3, "DF_Panel")
    panel(r, 0.08, 0.2, RIGHT - 0.6, 0.3, "DF_Panel")
    bolts(r + 0.004, 0.09, 16)
    shoulder_boss(r + 0.02)
    wx, wz = r + 0.13, 0.50
    weapon_pylons(wx, wz, r)
    ob = finish(col, cid, pos, {"radius": r})
    body_sockets(col, ob, cid, r + 0.02, top, wx, wz, r + 0.012, 0.30, r + 0.01, 0.36)
    return ob


def body_light(col, pos):
    cid = "body_light"
    r, top = 0.31, 0.60
    # inner core
    lathe([(0.22, 0.04), (0.23, 0.08), (0.23, top - 0.08), (0.22, top - 0.04)], seg=24, cap_bottom=True, cap_top=True, mat="DF_Dark")
    cyl(0.13, top - 0.2, (0, 0, top / 2), mat="DF_Glow", seg=16)
    # rings
    lathe([(0.24, 0.0), (r, 0.0), (r, 0.07), (0.24, 0.07)], seg=36, closed=True, mat="DF_Primary", bevel=0.006)
    lathe([(0.25, top - 0.07), (RING_R, top - 0.07), (RING_R, top), (0.25, top)], seg=36, closed=True, mat="DF_Primary", bevel=0.006)
    torus(r - 0.005, 0.014, loc=(0, 0, top * 0.5), seg=36, mat="DF_Secondary")
    # ribs
    def rib(a, i):
        x, y, _ = polar(r - 0.02, a)
        box((0.035, 0.05, top - 0.12), (x, y, top / 2), (0, 0, a), "DF_Primary", bevel=0.008)
        x2, y2, _ = polar(r - 0.002, a)
        box((0.012, 0.03, top - 0.2), (x2, y2, top / 2), (0, 0, a), "DF_Panel")
    ring_of(8, rib, a0=math.pi / 8)
    # front sensor plate + back battery
    panel(r - 0.01, 0.30, 0.46, FRONT, 0.6, "DF_Primary", t=0.02)
    front_light(r + 0.012, FRONT, 0.38, 0.03)
    box((0.16, 0.08, 0.22), (0, r - 0.04, 0.30), (0, 0, 0), "DF_Secondary", bevel=0.01)
    for k in range(3):
        cyl(0.018, 0.2, (-0.05 + k * 0.05, r + 0.01, 0.30), (0, 0, 0), "DF_Accent", seg=10)
    shoulder_boss(r + 0.02, rr=0.075)
    wx, wz = r + 0.13, 0.50
    weapon_pylons(wx, wz, r)
    ob = finish(col, cid, pos, {"radius": r})
    body_sockets(col, ob, cid, r + 0.02, top, wx, wz, r + 0.01, 0.30, r + 0.05, 0.36)
    return ob


def body_reinforced(col, pos):
    cid = "body_reinforced"
    r, top = 0.35, 0.64
    lathe([(0.31, 0.0), (r, 0.04), (r, top - 0.05), (RING_R + 0.01, top - 0.01), (RING_R, top)], seg=40, cap_bottom=True, cap_top=True)
    for z in (0.08, 0.32, top - 0.07):
        lathe([(r - 0.005, z - 0.035), (r + 0.025, z - 0.03), (r + 0.025, z + 0.03), (r - 0.005, z + 0.035)], seg=40, closed=True, mat="DF_Secondary")
        bolts(r + 0.026, z, 20, size=0.011)
    panel(r, 0.12, 0.28, FRONT, 0.7, "DF_Panel", t=0.014)
    panel(r, 0.37, 0.55, FRONT, 0.5, "DF_Panel", t=0.014)
    panel(r, 0.37, 0.55, FRONT - 0.5, 0.3, "DF_Secondary", t=0.01)
    panel(r, 0.37, 0.55, FRONT + 0.5, 0.3, "DF_Secondary", t=0.01)
    front_light(r + 0.016, FRONT, 0.46, 0.03)
    front_light(r + 0.016, FRONT + 0.5, 0.46, 0.016, "DF_Accent")
    panel(r, 0.37, 0.55, BACK, 0.9, "DF_Secondary", t=0.014)
    vents((0, r + 0.02, 0.46), 4, 0.2, 0.016, 0.035, axis="z")
    shoulder_boss(r + 0.03, rr=0.095)
    wx, wz = r + 0.14, 0.52
    weapon_pylons(wx, wz, r)
    ob = finish(col, cid, pos, {"radius": r})
    body_sockets(col, ob, cid, r + 0.03, top, wx, wz, r + 0.015, 0.20, r + 0.02, 0.46)
    return ob


def body_heavy(col, pos):
    cid = "body_heavy"
    r, top = 0.40, 0.66
    lathe([(0.34, 0.0), (r, 0.05), (r, top - 0.14), (0.37, top - 0.06), (RING_R, top)], seg=8, a0=math.pi / 8,
          a1=math.pi / 8 + TAU, cap_bottom=True, cap_top=True, bevel=0.01)
    # armor slabs on each facet
    def slab(a, i):
        x, y, _ = polar(r + 0.012, a)
        box((0.25, 0.03, 0.34), (x, y, 0.28), (0, 0, a + math.pi / 2), "DF_Secondary" if i % 2 else "DF_Panel", bevel=0.01)
        for dz in (-0.14, 0.14):
            for dx in (-0.1, 0.1):
                px, py, _ = polar(r + 0.03, a)
                tx, ty = -math.sin(a) * dx, math.cos(a) * dx
                cyl(0.011, 0.012, (px + tx, py + ty, 0.28 + dz), (math.pi / 2, 0, a + math.pi / 2), "DF_Metal", seg=8)
    ring_of(8, slab, a0=math.pi / 4 + math.pi / 8 - math.pi / 8)
    lathe([(0.36, top - 0.1), (0.385, top - 0.1), (0.36, top - 0.02), (0.34, top - 0.02)], seg=40, closed=True, mat="DF_Metal")
    box((0.22, 0.04, 0.08), (0, -r - 0.04, 0.53), (0, 0, 0), "DF_Dark", bevel=0.01)
    for k in range(3):
        box((0.04, 0.012, 0.03), (-0.06 + k * 0.06, -r - 0.062, 0.53), (0, 0, 0), "DF_Glow")
    vents((0, r + 0.035, 0.5), 3, 0.24, 0.02, 0.04, axis="z")
    shoulder_boss(r + 0.03, rr=0.11, depth=0.06)
    wx, wz = r + 0.15, 0.55
    weapon_pylons(wx, wz, r)
    ob = finish(col, cid, pos, {"radius": r})
    body_sockets(col, ob, cid, r + 0.03, top, wx, wz, r + 0.04, 0.30, r + 0.04, 0.34)
    return ob


def body_combat(col, pos):
    cid = "body_combat"
    top = 0.63
    a0 = -math.pi / 2 + math.pi / 6
    lathe([(0.29, 0.0), (0.33, 0.06), (0.37, 0.30), (0.37, 0.44), (0.35, top - 0.04), (RING_R, top)], seg=6,
          a0=a0, a1=a0 + TAU, cap_bottom=True, cap_top=True, bevel=0.008)
    lathe([(0.365, 0.285), (0.39, 0.29), (0.39, 0.315), (0.365, 0.32)], seg=6, a0=a0, a1=a0 + TAU, closed=True, mat="DF_Secondary")
    lathe([(0.345, 0.0), (0.36, 0.0), (0.36, 0.035), (0.345, 0.035)], seg=6, a0=a0, a1=a0 + TAU, closed=True,
          loc=(0, 0, top - 0.035), mat="DF_Metal")
    r = 0.37
    # chevron plates front
    prism([(-0.16, 0.0), (0.0, -0.08), (0.16, 0.0), (0.16, 0.06), (0.0, -0.02), (-0.16, 0.06)], 0.03, "XZ",
          loc=(0, -0.33, 0.24), rot=(0, 0, 0), mat="DF_Panel", bevel=0.005)
    prism([(-0.16, 0.0), (0.0, -0.08), (0.16, 0.0), (0.16, 0.06), (0.0, -0.02), (-0.16, 0.06)], 0.03, "XZ",
          loc=(0, -0.335, 0.37), mat="DF_Accent", bevel=0.005)
    box((0.22, 0.03, 0.035), (0, -0.33, 0.50), (0, 0, 0), "DF_Dark", bevel=0.006)
    box((0.18, 0.02, 0.012), (0, -0.348, 0.50), (0, 0, 0), "DF_Glow")
    # side armor fins
    for s in (1, -1):
        prism([(-0.1, 0.0), (0.12, 0.0), (0.16, 0.16), (-0.06, 0.2)], 0.03, "YZ",
              loc=(s * 0.37, 0.05, 0.06), rot=(0, s * -0.12, 0), mat="DF_Secondary", bevel=0.006)
    vents((0, 0.335, 0.42), 4, 0.2, 0.016, 0.035, axis="z")
    panel(0.30, 0.04, 0.2, BACK, 0.8, "DF_Panel", t=0.02)
    shoulder_boss(r + 0.03, rr=0.09)
    wx, wz = r + 0.14, 0.52
    weapon_pylons(wx, wz, r)
    ob = finish(col, cid, pos, {"radius": r})
    body_sockets(col, ob, cid, r + 0.03, top, wx, wz, 0.34, 0.30, 0.33, 0.30)
    return ob


def body_speed(col, pos):
    cid = "body_speed"
    top = 0.62
    lathe([(0.0, 0.0), (0.2, 0.0), (0.27, 0.06), (0.33, 0.2), (0.355, 0.4), (0.345, 0.54), (RING_R, top)],
          seg=40, cap_top=True, mat="DF_Primary")
    r = 0.355
    # racing intakes
    for s in (1, -1):
        prism([(-0.16, 0.0), (0.1, 0.03), (0.12, 0.12), (-0.12, 0.1)], 0.06, "YZ", loc=(s * 0.35, 0.0, 0.26),
              mat="DF_Secondary", bevel=0.008)
        box((0.012, 0.16, 0.05), (s * 0.382, -0.02, 0.32), (0, 0, 0), "DF_Glow")
        box((0.03, 0.2, 0.012), (s * 0.37, 0.0, 0.18), (0, 0, 0), "DF_Panel")
    # rear fins
    for s in (1, -1):
        prism([(0.0, 0.0), (0.24, 0.12), (0.26, 0.2), (0.0, 0.18)], 0.025, "YZ", loc=(s * 0.12, 0.28, 0.32),
              rot=(0, 0, s * 0.25), mat="DF_Panel", bevel=0.005)
    panel(0.345, 0.42, 0.50, FRONT, 1.0, "DF_Accent", t=0.01)
    panel(0.3, 0.08, 0.2, FRONT, 0.9, "DF_Panel", t=0.012)
    front_light(0.36, FRONT, 0.33, 0.028)
    cyl(0.07, 0.06, (0, 0.33, 0.18), (math.pi / 2, 0, 0), "DF_Dark", seg=16)
    cyl(0.045, 0.065, (0, 0.335, 0.18), (math.pi / 2, 0, 0), "DF_Glow", seg=16)
    shoulder_boss(r + 0.02, rr=0.08)
    wx, wz = r + 0.13, 0.50
    weapon_pylons(wx, wz, r)
    ob = finish(col, cid, pos, {"radius": r})
    body_sockets(col, ob, cid, r + 0.02, top, wx, wz, 0.33, 0.14, 0.36, 0.42)
    return ob


def body_experimental(col, pos):
    cid = "body_experimental"
    top = 0.64
    r = 0.35
    lathe([(0.0, 0.0), (0.3, 0.0), (0.33, 0.05), (0.33, 0.1), (0.0, 0.1)], seg=36, closed=True, mat="DF_Secondary")
    lathe([(0.0, top - 0.1), (0.33, top - 0.1), (0.34, top - 0.05), (RING_R, top), (0.0, top)], seg=36, closed=True, mat="DF_Secondary")
    cyl(0.2, top - 0.18, (0, 0, top / 2), mat="DF_Glow", seg=24)
    for z in (0.2, 0.32, 0.44):
        torus(0.215, 0.018, loc=(0, 0, z), seg=28, mat="DF_Metal")
    # four curved shell plates with gaps
    def plate(a, i):
        shell(0.30, 0.335, 0.12, top - 0.12, a - 0.55, a + 0.55, seg=10, mat="DF_Primary")
        shell(0.335, 0.345, 0.2, top - 0.2, a - 0.3, a + 0.3, seg=6, mat="DF_Panel")
    ring_of(4, plate, a0=math.pi / 4)
    # coolant tubes
    def tubef(a, i):
        x, y, _ = polar(0.33, a)
        tube((x, y, 0.1), (x, y, top - 0.1), 0.016, "DF_Accent", seg=8)
    ring_of(4, tubef, a0=0)
    shoulder_boss(r + 0.02, rr=0.085)
    wx, wz = r + 0.13, 0.52
    weapon_pylons(wx, wz, 0.33)
    ob = finish(col, cid, pos, {"radius": r})
    body_sockets(col, ob, cid, r + 0.02, top, wx, wz, 0.345, 0.32, 0.345, 0.32)
    return ob


def body_advanced(col, pos):
    cid = "body_advanced"
    top = 0.66
    r = 0.36
    lathe([(0.3, 0.0), (0.34, 0.04), (0.35, 0.1), (0.35, top - 0.06), (RING_R + 0.01, top - 0.02), (RING_R, top)], seg=40,
          cap_bottom=True, cap_top=True, mat="DF_Secondary")
    # layered composite plates (two layers, offset)
    def l1(a, i):
        shell(0.35, 0.37, 0.08, 0.36, a - 0.36, a + 0.36, seg=8, mat="DF_Primary", taper=0.01)
        shell(0.35, 0.37, 0.40, top - 0.08, a - 0.30, a + 0.30, seg=8, mat="DF_Primary", taper=-0.01)
    ring_of(6, l1, a0=-math.pi / 2)
    def l2(a, i):
        shell(0.37, 0.385, 0.16, 0.30, a - 0.2, a + 0.2, seg=6, mat="DF_Panel")
    ring_of(6, l2, a0=-math.pi / 2 + math.pi / 6)
    def seam(a, i):
        x, y, _ = polar(0.352, a)
        box((0.01, 0.01, top - 0.2), (x, y, top / 2), (0, 0, a), "DF_Glow")
    ring_of(6, seam, a0=-math.pi / 2 + math.pi / 6)
    # angular shoulder armor
    for s in (1, -1):
        prism([(-0.14, 0.0), (0.14, 0.0), (0.1, 0.1), (-0.1, 0.1)], 0.05, "YZ", loc=(s * 0.37, 0, 0.52),
              rot=(0, s * 0.35, 0), mat="DF_Panel", bevel=0.008)
    box((0.2, 0.025, 0.05), (0, -0.375, 0.39), (0, 0, 0), "DF_Dark", bevel=0.006)
    box((0.16, 0.012, 0.016), (0, -0.39, 0.39), (0, 0, 0), "DF_Glow")
    torus(RING_R + 0.006, 0.014, loc=(0, 0, top - 0.006), seg=40)
    shoulder_boss(r + 0.04, rr=0.1)
    wx, wz = r + 0.16, 0.56
    weapon_pylons(wx, wz, r)
    ob = finish(col, cid, pos, {"radius": r})
    body_sockets(col, ob, cid, r + 0.04, top, wx, wz, 0.385, 0.23, 0.385, 0.23)
    return ob


# ================================================================== DOMES
def dome_cap(r=RING_R, h=None, seg=40, mat="DF_Primary", el0=0.0):
    h = r if h is None else h
    prof = []
    n = 12
    for k in range(n + 1):
        t = el0 + (math.pi / 2 - el0) * k / n
        prof.append((r * math.cos(t), h * math.sin(t)))
    prof[-1] = (0.0, h)
    lathe(prof, seg=seg, cap_bottom=True, mat=mat)


def dome_panel(r, el0, el1, a_center, width, mat="DF_Panel", t=0.01, h=None):
    h = r if h is None else h
    n = 4
    outer = [((r + t) * math.cos(el0 + (el1 - el0) * k / n), (h + t) * math.sin(el0 + (el1 - el0) * k / n)) for k in range(n + 1)]
    inner = [((r - 0.004) * math.cos(el1 - (el1 - el0) * k / n), (h - 0.004) * math.sin(el1 - (el1 - el0) * k / n)) for k in range(n + 1)]
    lathe(outer + inner, seg=6, closed=True, a0=a_center - width / 2, a1=a_center + width / 2, mat=mat)


def on_dome(r, el, az, h=None):
    h = r if h is None else h
    return (r * math.cos(el) * math.cos(az), r * math.cos(el) * math.sin(az), h * math.sin(el))


def eye(loc, a, r=0.06, depth=0.05, lens="DF_Lens"):
    """Optic housing pointing outward at azimuth a."""
    rot = (math.pi / 2, 0, a + math.pi / 2)
    cyl(r, depth, loc, rot, "DF_Dark", seg=20, bevel=0.005)
    x, y, z = loc
    ox, oy = math.cos(a) * depth * 0.5, math.sin(a) * depth * 0.5
    cyl(r * 0.72, 0.012, (x + ox, y + oy, z), rot, lens, seg=20)
    cyl(r * 0.28, 0.014, (x + ox * 1.02, y + oy * 1.02, z), rot, "DF_Glow", seg=12)


def dome_collar(r=RING_R, h=0.04, mat="DF_Metal"):
    lathe([(r - 0.01, 0.0), (r + 0.01, 0.0), (r + 0.01, h), (r - 0.01, h)], seg=40, closed=True, mat=mat)


def dome_sockets(col, ob, cid, top, side):
    socket(col, ob, cid, "top", (0, 0, top))
    socket(col, ob, cid, "side", side)


def dome_standard(col, pos):
    cid = "dome_standard"
    dome_collar()
    dome_cap(RING_R, mat="DF_Primary")
    for k in range(6):
        dome_panel(RING_R, 0.12, 0.62, FRONT + (k - 2.5) * 1.05, 0.5, "DF_Panel" if k % 2 else "DF_Secondary")
    e = on_dome(RING_R, 0.55, FRONT)
    eye(e, FRONT, r=0.06)
    p = on_dome(RING_R + 0.005, 0.3, FRONT + 0.55)
    light(p, 0.022, "DF_Accent", rot=(math.pi / 2 - 0.3, 0, FRONT + 0.55 + math.pi / 2))
    p = on_dome(RING_R + 0.005, 0.3, FRONT - 0.6)
    light(p, 0.016, "DF_Glow", rot=(math.pi / 2 - 0.3, 0, FRONT - 0.6 + math.pi / 2))
    cyl(0.06, 0.02, (0, 0, RING_R), mat="DF_Metal", seg=20)
    ob = finish(col, cid, pos)
    dome_sockets(col, ob, cid, RING_R + 0.01, on_dome(RING_R, 0.6, FRONT - 0.8))
    return ob


def dome_reinforced(col, pos):
    cid = "dome_reinforced"
    dome_collar(h=0.06, mat="DF_Secondary")
    dome_cap(RING_R, mat="DF_Primary")
    for k in range(4):
        a = FRONT + math.pi / 4 + k * math.pi / 2
        prof_o = [((RING_R + 0.025) * math.cos(t), (RING_R + 0.025) * math.sin(t)) for t in (j * (math.pi / 2) / 8 for j in range(9))]
        prof_i = [((RING_R - 0.003) * math.cos(t), (RING_R - 0.003) * math.sin(t)) for t in (j * (math.pi / 2) / 8 for j in reversed(range(9)))]
        lathe(prof_o + prof_i, seg=2, closed=True, a0=a - 0.06, a1=a + 0.06, mat="DF_Secondary")
    bolts(RING_R + 0.012, 0.03, 16)
    eye(on_dome(RING_R, 0.45, FRONT), FRONT, r=0.065, depth=0.06)
    dome_panel(RING_R, 0.75, 1.1, FRONT, 1.2, "DF_Panel")
    cyl(0.07, 0.03, (0, 0, RING_R + 0.01), mat="DF_Secondary", seg=20, bevel=0.005)
    ob = finish(col, cid, pos)
    dome_sockets(col, ob, cid, RING_R + 0.025, on_dome(RING_R + 0.01, 0.55, FRONT - 0.85))
    return ob


def dome_flat(col, pos):
    cid = "dome_flat"
    h = 0.2
    lathe([(RING_R, 0.0), (RING_R, h - 0.04), (RING_R - 0.03, h), (0.0, h)], seg=40, cap_bottom=True, mat="DF_Primary")
    shell(RING_R - 0.004, RING_R + 0.01, 0.07, 0.13, FRONT - 0.9, FRONT + 0.9, seg=14, mat="DF_Lens")
    shell(RING_R + 0.008, RING_R + 0.012, 0.095, 0.105, FRONT - 0.6, FRONT + 0.6, seg=10, mat="DF_Glow")
    lathe([(0.0, h), (0.22, h), (0.22, h + 0.012), (0.0, h + 0.012)], seg=32, closed=True, mat="DF_Secondary")
    for k in range(7):
        box((0.32, 0.012, 0.01), (0, -0.15 + k * 0.05, h + 0.016), (0, 0, 0), "DF_Dark")
    panel(RING_R, 0.02, 0.06, BACK, 2.2, "DF_Panel")
    dome_collar(h=0.03)
    ob = finish(col, cid, pos)
    dome_sockets(col, ob, cid, h + 0.015, on_dome(RING_R, 0.35, FRONT - 0.9, h=h))
    return ob


def dome_tactical(col, pos):
    cid = "dome_tactical"
    h = 0.3
    lathe([(RING_R, 0.0), (RING_R + 0.01, 0.1), (0.26, 0.22), (0.12, h), (0.0, h)], seg=8, a0=FRONT, a1=FRONT + TAU,
          cap_bottom=True, mat="DF_Primary", bevel=0.006)
    # slit visor
    box((0.2, 0.06, 0.035), (0, -0.30, 0.15), (0.35, 0, 0), "DF_Dark", bevel=0.005)
    box((0.17, 0.02, 0.012), (0, -0.325, 0.152), (0.35, 0, 0), "DF_Glow")
    # side fins
    for s in (1, -1):
        prism([(0.0, 0.0), (0.16, 0.0), (0.12, 0.12), (0.03, 0.1)], 0.02, "YZ", loc=(s * 0.27, 0.0, 0.12),
              rot=(0, s * 0.4, 0), mat="DF_Panel", bevel=0.004)
    # target designator
    cyl(0.025, 0.14, (-0.17, -0.22, 0.2), (math.pi / 2, 0, 0), "DF_Metal", seg=10)
    cyl(0.014, 0.01, (-0.17, -0.295, 0.2), (math.pi / 2, 0, 0), "DF_Glow", seg=8)
    dome_collar(h=0.03, mat="DF_Secondary")
    ob = finish(col, cid, pos)
    dome_sockets(col, ob, cid, h, (0.17, -0.2, 0.2))
    return ob


def dome_armored(col, pos):
    cid = "dome_armored"
    h = 0.28
    dome_cap(RING_R + 0.01, h=h, mat="DF_Primary")
    # brim
    lathe([(RING_R - 0.02, 0.07), (RING_R + 0.06, 0.06), (RING_R + 0.06, 0.09), (RING_R - 0.02, 0.12)], seg=24,
          closed=True, a0=FRONT - 1.0, a1=FRONT + 1.0, mat="DF_Secondary")
    eye((0, -RING_R + 0.02, 0.04), FRONT, r=0.045, depth=0.05)
    for k in range(5):
        dome_panel(RING_R + 0.01, 0.2, 0.7, BACK + (k - 2) * 0.62, 0.5, "DF_Panel" if k % 2 == 0 else "DF_Secondary", t=0.018, h=h)
    bolts(RING_R + 0.02, 0.02, 20)
    box((0.06, 0.18, 0.04), (0, 0.0, h + 0.01), (0, 0, 0), "DF_Secondary", bevel=0.01)
    dome_collar(h=0.03, mat="DF_Metal")
    ob = finish(col, cid, pos)
    dome_sockets(col, ob, cid, h + 0.03, on_dome(RING_R + 0.02, 0.5, FRONT - 0.95, h=h))
    return ob


def dome_sensor(col, pos):
    cid = "dome_sensor"
    dome_cap(RING_R, mat="DF_Primary")
    dome_collar()
    for k in range(4):
        dome_panel(RING_R, 0.1, 0.5, BACK + (k - 1.5) * 0.9, 0.6, "DF_Secondary")
    cluster = [(0.0, 0.45, 0.055), (-0.42, 0.35, 0.035), (0.42, 0.35, 0.035), (-0.22, 0.75, 0.03), (0.22, 0.75, 0.03), (0.0, 0.15, 0.03)]
    for (da, el, rr) in cluster:
        a = FRONT + da
        eye(on_dome(RING_R, el, a), a, r=rr, depth=0.04)
    for s in (1, -1):
        p = on_dome(RING_R, 0.35, s * 0.0 + (LEFT if s > 0 else RIGHT))
        cyl(0.05, 0.02, p, (0, math.pi / 2, 0), "DF_Metal", seg=16, r2=0.07)
    ob = finish(col, cid, pos)
    dome_sockets(col, ob, cid, RING_R, on_dome(RING_R, 0.5, FRONT - 1.05))
    return ob


def dome_scanner(col, pos):
    cid = "dome_scanner"
    h = 0.22
    dome_cap(RING_R, h=h, mat="DF_Primary")
    dome_collar(h=0.035, mat="DF_Secondary")
    eye(on_dome(RING_R, 0.35, FRONT, h=h), FRONT, r=0.05)
    cyl(0.05, 0.07, (0, 0, h + 0.02), mat="DF_Metal", seg=16)
    ob = finish(col, cid, pos)
    # rotating crown
    push()
    lathe([(0.16, 0.0), (0.2, 0.0), (0.2, 0.08), (0.12, 0.1), (0.1, 0.1), (0.1, 0.02)], seg=32, closed=True, mat="DF_Secondary")
    shell(0.198, 0.206, 0.03, 0.05, 0, TAU - 0.001, seg=32, mat="DF_Glow")
    for k in range(3):
        a = k * TAU / 3
        x, y, _ = polar(0.2, a)
        box((0.05, 0.07, 0.06), (x, y, 0.05), (0, 0, a), "DF_Panel", bevel=0.006)
        x2, y2, _ = polar(0.23, a)
        cyl(0.012, 0.03, (x2, y2, 0.05), (0, math.pi / 2, a), "DF_Glow", seg=8)
    child(col, ob, cid, "spinZ_crown", (0, 0, h + 0.03))
    dome_sockets(col, ob, cid, h + 0.13, on_dome(RING_R, 0.5, FRONT - 0.9, h=h))
    return ob


def dome_prism(col, pos):
    cid = "dome_prism"
    h = 0.2
    lathe([(RING_R, 0.0), (RING_R, 0.08), (0.28, 0.16), (0.18, h), (0.0, h)], seg=40, cap_bottom=True, mat="DF_Primary")
    dome_collar(h=0.03, mat="DF_Secondary")
    for k in range(3):
        a = FRONT + k * TAU / 3
        x, y, _ = polar(0.19, a)
        box((0.03, 0.03, 0.2), (x, y, h + 0.07), (0.2 * math.cos(a), -0.2 * math.sin(a), 0), "DF_Metal", bevel=0.006)
    eye(on_dome(RING_R, 0.25, FRONT, h=0.16), FRONT, r=0.045, depth=0.04)
    ob = finish(col, cid, pos)
    push()
    lathe([(0.0, -0.12), (0.11, 0.0), (0.0, 0.16)], seg=6, mat="DF_Glow")
    child(col, ob, cid, "spinZ_prism", (0, 0, h + 0.13))
    dome_sockets(col, ob, cid, h + 0.3, on_dome(RING_R, 0.3, FRONT - 0.9, h=0.16))
    return ob


def dome_halo(col, pos):
    cid = "dome_halo"
    h = 0.3
    lathe([(RING_R, 0.0), (RING_R, 0.12), (0.3, 0.22), (0.2, 0.28), (0.0, h)], seg=40, cap_bottom=True, mat="DF_Primary")
    shell(RING_R - 0.003, RING_R + 0.006, 0.05, 0.1, FRONT - 1.2, FRONT + 1.2, seg=16, mat="DF_Lens")
    shell(RING_R + 0.004, RING_R + 0.008, 0.07, 0.08, FRONT - 0.9, FRONT + 0.9, seg=12, mat="DF_Glow")
    dome_collar(h=0.03)
    cyl(0.02, 0.08, (0, 0, h + 0.03), mat="DF_Metal", seg=10)
    ob = finish(col, cid, pos)
    push()
    torus(0.24, 0.022, seg=40, seg2=8, mat="DF_Secondary")
    def seg_glow(a, i):
        torus(0.24, 0.026, seg=4, seg2=6, a0=a, a1=a + 0.5, mat="DF_Glow")
    ring_of(4, seg_glow)
    child(col, ob, cid, "spinZ_halo", (0, 0, h + 0.09))
    dome_sockets(col, ob, cid, h + 0.12, on_dome(RING_R, 0.5, FRONT - 0.95, h=0.26))
    return ob


# ================================================================== MOBILITY
def side_leg(s, hub_z, style):
    """Builds one side leg relative to its hub (origin). s=+1 left (+X), -1 right."""
    L = hub_z
    st = style
    w = st.get("w", 0.09)
    out = st.get("out", 0.06)
    foot_x = s * (out + 0.02)
    hub_r = st.get("hub", 0.09)
    cyl(hub_r, 0.06, (s * 0.03, 0, 0), (0, math.pi / 2, 0), st.get("hubmat", "DF_Secondary"), seg=20, bevel=0.006)
    cyl(hub_r * 0.5, 0.075, (s * 0.04, 0, 0), (0, math.pi / 2, 0), "DF_Metal", seg=14)
    # upper strut (flat leg plate). kb pushes the knee backwards (+Y) for a reverse-jointed leg.
    top = 0.0
    knee = -L * st.get("knee", 0.55)
    kb = st.get("kb", 0.0)
    leg_th = st.get("th", 0.05)
    lx = s * (0.07 + leg_th / 2)
    prism([(-w, top + 0.06), (w, top + 0.06), (kb + w * 0.85, knee), (kb - w * 0.85, knee)], leg_th, "YZ",
          loc=(s * (0.06 + leg_th / 2), 0, 0), mat="DF_Primary", bevel=0.008)
    # lower strut
    prism([(kb - w * 0.8, knee + 0.02), (kb + w * 0.8, knee + 0.02), (w * 0.7, -L + 0.12), (-w * 0.7, -L + 0.12)], leg_th * 0.9, "YZ",
          loc=(lx, 0, 0), mat=st.get("lowmat", "DF_Primary"), bevel=0.008)
    # leg panel + knee
    prism([(-w * 0.6, -0.04), (w * 0.6, -0.04), (kb * 0.85 + w * 0.5, knee + 0.04), (kb * 0.85 - w * 0.5, knee + 0.04)], 0.012, "YZ",
          loc=(s * (0.06 + leg_th + 0.004), 0, 0), mat="DF_Panel")
    cyl(st.get("kneer", 0.04), 0.07, (lx, kb, knee), (0, math.pi / 2, 0), "DF_Metal", seg=14)
    # ankle + foot
    fz = -L
    cyl(0.035, 0.08, (lx, 0, fz + 0.12), (0, math.pi / 2, 0), "DF_Dark", seg=12)
    if st.get("pad"):
        # repulsor pad instead of a foot: armored disc with a glowing ring underneath
        pr = st["pad"]
        cyl(0.03, 0.08, (lx, 0, fz + 0.09), mat="DF_Metal", seg=10)
        cyl(pr, 0.05, (lx, 0, fz + 0.055), mat=st.get("footmat", "DF_Secondary"), seg=24, r2=pr * 0.8, bevel=0.008)
        cyl(pr * 0.7, 0.012, (lx, 0, fz + 0.026), mat="DF_Dark", seg=24)
        torus(pr * 0.72, 0.012, loc=(lx, 0, fz + 0.022), seg=24, seg2=6, mat="DF_Glow")
    else:
        fl, fw, fh = st.get("foot", (0.3, 0.13, 0.07))
        prism([(-fl / 2, 0.0), (fl / 2, 0.0), (fl / 2 - 0.04, fh), (-fl / 2 + 0.06, fh + 0.02)], fw, "YZ",
              loc=(lx, -0.02, fz), mat=st.get("footmat", "DF_Secondary"), bevel=0.01)
        box((fw * 0.8, fl * 0.5, 0.02), (lx, -0.02, fz + fh + 0.02), (0, 0, 0), "DF_Metal", bevel=0.004)
        if st.get("claws"):
            for dx in (-0.035, 0.035):
                prism([(0.0, 0.0), (-0.09, 0.0), (0.0, 0.05)], 0.022, "YZ", loc=(lx + dx, -0.02 - fl / 2 + 0.01, fz), mat="DF_Accent")
    if st.get("outrigger"):
        # stabilizer strut braced out to the side, with its own small footpad
        ox = s * (0.07 + leg_th + 0.2)
        tube((lx + s * leg_th / 2, 0.0, knee * 0.6), (ox, 0.0, fz + 0.05), 0.024, "DF_Secondary", seg=10)
        tube((lx + s * leg_th / 2, 0.0, knee * 0.6), (ox, 0.0, fz + 0.05), 0.012, "DF_Metal", seg=8)
        cyl(0.07, 0.04, (ox, 0.0, fz + 0.02), mat="DF_Dark", seg=16, r2=0.055, bevel=0.005)
    if st.get("spur"):
        prism([(0.0, 0.0), (0.1, 0.02), (0.0, 0.08)], 0.02, "YZ", loc=(s * (0.07 + leg_th + 0.01), 0.12, fz + 0.04),
              rot=(0, 0, 0), mat="DF_Accent")
    if st.get("piston"):
        tube((s * (0.07 + leg_th + 0.02), 0.06, -0.05), (s * (0.07 + leg_th + 0.02), 0.04 + kb, knee - 0.05), 0.016, "DF_Metal", seg=8)
        tube((s * (0.07 + leg_th + 0.02), 0.04 + kb, knee - 0.05), (s * (0.07 + leg_th + 0.02), 0.04, fz + 0.15), 0.022, "DF_Dark", seg=8)
    if st.get("twin"):
        # a second piston pair on the front edge, with an accent-coloured collar
        px = s * (0.07 + leg_th + 0.02)
        tube((px, -0.06, -0.05), (px, -0.05, knee - 0.05), 0.016, "DF_Metal", seg=8)
        tube((px, -0.05, knee - 0.05), (px, -0.05, fz + 0.15), 0.022, "DF_Dark", seg=8)
        cyl(0.03, 0.03, (px, -0.05, knee - 0.06), mat="DF_Accent", seg=10)
        cyl(0.03, 0.03, (px, 0.04, knee - 0.06), mat="DF_Accent", seg=10)
    if st.get("armor"):
        prism([(-w * 1.1, -0.02), (w * 1.1, -0.02), (w * 0.9, knee * 0.8), (-w * 0.9, knee * 0.8)], 0.025, "YZ",
              loc=(s * (0.07 + leg_th + 0.02), 0, 0), mat="DF_Secondary", bevel=0.006)


def center_leg(H, style):
    foot = style.get("cfoot", (0.18, 0.16, 0.06))
    cw = style.get("cw", 1.0)
    cyl(0.07 * cw, 0.06, (0, 0, H - 0.03), mat="DF_Secondary", seg=16, bevel=0.005)
    box((0.08 * cw, 0.1 * cw, H - 0.12), (0, 0.0, H / 2 + 0.02), (0, 0, 0), "DF_Primary", bevel=0.01)
    box((0.06 * cw, 0.012, H * 0.5), (0, -0.05 * cw - 0.006, H / 2 + 0.02), (0, 0, 0), "DF_Panel")
    if style.get("pad"):
        pr = style["pad"] * 0.85
        cyl(pr, 0.05, (0, 0, 0.055), mat="DF_Secondary", seg=24, r2=pr * 0.8, bevel=0.008)
        cyl(pr * 0.7, 0.012, (0, 0, 0.026), mat="DF_Dark", seg=24)
        torus(pr * 0.72, 0.012, loc=(0, 0, 0.022), seg=24, seg2=6, mat="DF_Glow")
        return
    prism([(-foot[0] / 2, 0.0), (foot[0] / 2, 0.0), (foot[0] / 2 - 0.03, foot[2]), (-foot[0] / 2 + 0.03, foot[2])], foot[1], "YZ",
          loc=(0, 0, 0), mat="DF_Secondary", bevel=0.01)


def legs_part(col, pos, cid, H, style):
    hub_z = H + SHOULDER_Z
    center_leg(H, style)
    ob = finish(col, cid, pos, {"bodyHeight": H, "mobility": "legs"})
    socket(col, ob, cid, "body", (0, 0, H))
    for s, nm in ((1, "legL"), (-1, "legR")):
        push()
        side_leg(s, hub_z, style)
        child(col, ob, cid, nm, (s * 0.36, 0, hub_z))
    return ob


def legs_standard(col, pos):
    return legs_part(col, pos, "legs_standard", 0.32, {})


def legs_reinforced(col, pos):
    return legs_part(col, pos, "legs_reinforced", 0.32, {"w": 0.1, "th": 0.06, "piston": True, "foot": (0.34, 0.16, 0.08), "hub": 0.1})


def legs_light(col, pos):
    return legs_part(col, pos, "legs_light", 0.34, {"w": 0.06, "th": 0.035, "foot": (0.24, 0.1, 0.05), "hub": 0.075, "knee": 0.5})


def legs_extended(col, pos):
    return legs_part(col, pos, "legs_extended", 0.5, {"w": 0.075, "th": 0.045, "piston": True, "knee": 0.45, "foot": (0.3, 0.13, 0.07), "cfoot": (0.2, 0.16, 0.06)})


def legs_heavy(col, pos):
    return legs_part(col, pos, "legs_heavy", 0.32, {"w": 0.13, "th": 0.075, "piston": True, "armor": True,
                                                     "foot": (0.4, 0.2, 0.1), "hub": 0.115, "cfoot": (0.24, 0.22, 0.08)})


def legs_combat(col, pos):
    return legs_part(col, pos, "legs_combat", 0.33, {"w": 0.1, "th": 0.055, "armor": True, "spur": True,
                                                      "foot": (0.34, 0.15, 0.08), "lowmat": "DF_Secondary"})


def legs_strider(col, pos):
    """Hydraulic Strider: twin piston pairs on every strut."""
    return legs_part(col, pos, "legs_strider", 0.36, {"w": 0.085, "th": 0.05, "piston": True, "twin": True,
                                                       "foot": (0.32, 0.14, 0.07), "hub": 0.095, "kneer": 0.048})


def legs_raptor(col, pos):
    """Raptor-Joint: knees bent backwards, slim struts, clawed toes."""
    return legs_part(col, pos, "legs_raptor", 0.36, {"w": 0.065, "th": 0.04, "kb": 0.13, "knee": 0.5, "claws": True,
                                                      "foot": (0.26, 0.11, 0.06), "hub": 0.08, "kneer": 0.045,
                                                      "lowmat": "DF_Secondary", "cfoot": (0.16, 0.13, 0.05)})


def legs_hover(col, pos):
    """Hover-Pad: glowing repulsor discs instead of feet."""
    return legs_part(col, pos, "legs_hover", 0.36, {"w": 0.07, "th": 0.045, "pad": 0.13, "knee": 0.5, "hub": 0.085,
                                                     "kneer": 0.045, "cw": 0.85})


def legs_siege(col, pos):
    """Siege Anchor: massive armored struts with outrigger stabilizers."""
    return legs_part(col, pos, "legs_siege", 0.3, {"w": 0.145, "th": 0.085, "piston": True, "armor": True, "outrigger": True,
                                                    "foot": (0.44, 0.22, 0.1), "hub": 0.125, "kneer": 0.055,
                                                    "cfoot": (0.28, 0.26, 0.09), "cw": 1.3, "lowmat": "DF_Secondary"})


def wheel(r, w, mat_tire="DF_Dark"):
    cyl(r, w, (0, 0, 0), (0, math.pi / 2, 0), mat_tire, seg=24, bevel=0.012)
    cyl(r * 0.62, w + 0.01, (0, 0, 0), (0, math.pi / 2, 0), "DF_Metal", seg=16)
    for k in range(5):
        a = k * TAU / 5
        box((w + 0.012, r * 0.18, r * 0.9), (0, 0, 0), (a, 0, 0), "DF_Secondary")
    cyl(r * 0.2, w + 0.03, (0, 0, 0), (0, math.pi / 2, 0), "DF_Panel", seg=12)
    # tread blocks
    for k in range(16):
        a = k * TAU / 16
        box((w * 0.9, 0.03, 0.02), (0, r * math.cos(a), r * math.sin(a)), (a, 0, 0), mat_tire)


def mob_wheels(col, pos):
    cid = "mob_wheels"
    H = 0.30
    # bogie frame
    box((0.5, 0.62, 0.07), (0, 0, 0.2), (0, 0, 0), "DF_Secondary", bevel=0.015)
    box((0.36, 0.4, 0.08), (0, 0, H - 0.04), (0, 0, 0), "DF_Primary", bevel=0.015)
    for sy in (1, -1):
        box((0.62, 0.06, 0.05), (0, sy * 0.24, 0.17), (0, 0, 0), "DF_Metal", bevel=0.008)
    for sx in (1, -1):
        box((0.04, 0.5, 0.12), (sx * 0.26, 0, 0.22), (0, 0, 0), "DF_Primary", bevel=0.01)
        box((0.012, 0.3, 0.05), (sx * 0.282, 0, 0.22), (0, 0, 0), "DF_Panel")
    box((0.14, 0.04, 0.05), (0, -0.33, 0.2), (0, 0, 0), "DF_Dark", bevel=0.006)
    for sx in (1, -1):
        cyl(0.02, 0.012, (sx * 0.05, -0.355, 0.2), (math.pi / 2, 0, 0), "DF_Glow", seg=10)
    ob = finish(col, cid, pos, {"bodyHeight": H, "mobility": "wheels"})
    socket(col, ob, cid, "body", (0, 0, H))
    k = 0
    for sx in (1, -1):
        for sy in (1, -1):
            push()
            wheel(0.13, 0.09)
            child(col, ob, cid, f"spinX_wheel{k}", (sx * 0.33, sy * 0.24, 0.13))
            k += 1
    return ob


def mob_treads(col, pos):
    cid = "mob_treads"
    H = 0.30
    box((0.4, 0.5, 0.08), (0, 0, 0.18), (0, 0, 0), "DF_Secondary", bevel=0.012)
    box((0.34, 0.38, 0.08), (0, 0, H - 0.04), (0, 0, 0), "DF_Primary", bevel=0.012)
    for sx in (1, -1):
        x = sx * 0.3
        # track belt (stadium shape)
        prof = []
        R, Lh = 0.11, 0.25
        for k in range(10):
            t = -math.pi / 2 + math.pi * k / 9
            prof.append((Lh + R * math.cos(t), R * math.sin(t)))
        for k in range(10):
            t = math.pi / 2 + math.pi * k / 9
            prof.append((-Lh + R * math.cos(t), R * math.sin(t)))
        prism(prof, 0.15, "YZ", loc=(x, 0, 0.11), mat="DF_Dark")
        # tread grousers
        for k in range(14):
            yy = -0.25 + k * (0.5 / 13)
            box((0.16, 0.025, 0.018), (x, yy, 0.0 + 0.009), (0, 0, 0), "DF_Metal")
            box((0.16, 0.025, 0.018), (x, yy, 0.22 - 0.009 + 0.012), (0, 0, 0), "DF_Metal")
        # armored side skirt
        prism([(-0.38, 0.06), (0.38, 0.06), (0.3, 0.24), (-0.32, 0.24)], 0.03, "YZ", loc=(x + sx * 0.095, 0, 0.0),
              mat="DF_Primary", bevel=0.008)
        prism([(-0.25, 0.1), (0.25, 0.1), (0.22, 0.18), (-0.22, 0.18)], 0.012, "YZ", loc=(x + sx * 0.115, 0, 0.0), mat="DF_Panel")
    ob = finish(col, cid, pos, {"bodyHeight": H, "mobility": "treads"})
    socket(col, ob, cid, "body", (0, 0, H))
    k = 0
    for sx in (1, -1):
        for yy in (-0.25, 0.0, 0.25):
            push()
            cyl(0.075, 0.1, (0, 0, 0), (0, math.pi / 2, 0), "DF_Metal", seg=16)
            cyl(0.03, 0.11, (0, 0, 0), (0, math.pi / 2, 0), "DF_Secondary", seg=10)
            child(col, ob, cid, f"spinX_roller{k}", (sx * 0.3, yy, 0.11))
            k += 1
    return ob


def mob_gyro(col, pos):
    cid = "mob_gyro"
    H = 0.34
    # yoke
    lathe([(0.0, H - 0.06), (0.26, H - 0.06), (0.3, H - 0.02), (0.3, H), (0.0, H)], seg=32, closed=True, mat="DF_Secondary")
    for s in (1, -1):
        prism([(-0.06, 0.0), (0.06, 0.0), (0.04, H - 0.05), (-0.04, H - 0.05)], 0.04, "YZ",
              loc=(s * 0.24, 0, 0.08), mat="DF_Primary", bevel=0.008)
        cyl(0.05, 0.05, (s * 0.22, 0, 0.17), (0, math.pi / 2, 0), "DF_Metal", seg=16)
    # stabilizer fins
    for s in (1, -1):
        prism([(0.0, 0.0), (0.18, 0.02), (0.2, 0.08), (0.02, 0.12)], 0.02, "YZ", loc=(s * 0.16, 0.22, H - 0.12),
              rot=(0, 0, s * 0.5), mat="DF_Panel", bevel=0.004)
    torus(0.27, 0.012, loc=(0, 0, H - 0.04), seg=32, mat="DF_Glow")
    ob = finish(col, cid, pos, {"bodyHeight": H, "mobility": "gyro"})
    socket(col, ob, cid, "body", (0, 0, H))
    push()
    sphere(0.17, mat="DF_Dark", seg=28, rings=16)
    torus(0.171, 0.012, rot=(0, math.pi / 2, 0), seg=32, mat="DF_Glow")
    torus(0.171, 0.01, rot=(0, math.pi / 2, math.pi / 2), seg=32, mat="DF_Panel")
    for k in range(8):
        a = k * TAU / 8
        box((0.06, 0.05, 0.02), (0, 0.172 * math.cos(a), 0.172 * math.sin(a)), (a, 0, 0), "DF_Metal")
    child(col, ob, cid, "spinX_ball", (0, 0, 0.17))
    return ob


# ================================================================== ACCESSORIES
def acc_antenna(col, pos):
    cid = "acc_antenna"
    cyl(0.03, 0.03, (0, 0, 0.015), mat="DF_Secondary", seg=12)
    cyl(0.01, 0.42, (0, 0, 0.24), mat="DF_Metal", seg=8, r2=0.004)
    sphere(0.014, (0, 0, 0.45), mat="DF_Glow", seg=10, rings=6)
    for z in (0.12, 0.22, 0.32):
        cyl(0.018, 0.008, (0, 0, z), mat="DF_Accent", seg=8)
    return finish(col, cid, pos)


def acc_pennant(col, pos):
    cid = "acc_pennant"
    cyl(0.025, 0.025, (0, 0, 0.012), mat="DF_Secondary", seg=12)
    cyl(0.008, 0.36, (0, 0, 0.19), mat="DF_Metal", seg=8)
    sphere(0.014, (0, 0, 0.375), mat="DF_Accent", seg=10, rings=6)
    prism([(0.0, 0.0), (0.18, -0.04), (0.0, -0.11)], 0.006, "XZ", loc=(0.0, 0, 0.36), rot=(0, 0, math.pi / 2), mat="DF_Panel")
    return finish(col, cid, pos)


def acc_warning_light(col, pos):
    cid = "acc_warning_light"
    cyl(0.05, 0.03, (0, 0, 0.015), mat="DF_Secondary", seg=16, bevel=0.004)
    cyl(0.035, 0.07, (0, 0, 0.065), mat="DF_Lens", seg=16)
    sphere(0.035, (0, 0, 0.1), mat="DF_Lens", seg=16, rings=8)
    for k in range(4):
        a = k * TAU / 4
        x, y, _ = polar(0.038, a)
        box((0.006, 0.006, 0.08), (x, y, 0.07), (0, 0, a), "DF_Metal")
    ob = finish(col, cid, pos)
    push()
    box((0.05, 0.012, 0.03), (0.012, 0, 0), (0, 0, 0), "DF_Accent")
    box((0.012, 0.03, 0.03), (0, 0, 0), (0, 0, 0), "DF_Glow")
    child(col, ob, cid, "spinZ_beacon", (0, 0, 0.07))
    return ob


def acc_radar(col, pos):
    cid = "acc_radar"
    cyl(0.04, 0.04, (0, 0, 0.02), mat="DF_Secondary", seg=14)
    cyl(0.015, 0.12, (0, 0, 0.1), mat="DF_Metal", seg=8)
    ob = finish(col, cid, pos)
    push()
    prof = [(0.0, 0.0)] + [(0.14 * k / 6, 0.05 * (k / 6) ** 2) for k in range(1, 7)] + [(0.14, 0.058)] + \
           [(0.14 * k / 6 - 0.004, 0.05 * (k / 6) ** 2 + 0.008) for k in reversed(range(1, 7))] + [(0.0, 0.008)]
    lathe(prof, seg=24, closed=True, loc=(0, -0.02, 0.06), rot=(math.pi / 2 + 0.35, 0, 0), mat="DF_Primary")
    cyl(0.008, 0.1, (0, -0.06, 0.07), (math.pi / 2 + 0.35, 0, 0), "DF_Metal", seg=6)
    sphere(0.014, (0, -0.1, 0.085), mat="DF_Glow", seg=8, rings=6)
    box((0.03, 0.03, 0.04), (0, 0.0, 0.02), (0, 0, 0), "DF_Secondary")
    child(col, ob, cid, "spinZ_dish", (0, 0, 0.16))
    return ob


def acc_comm_array(col, pos):
    cid = "acc_comm_array"
    cyl(0.06, 0.03, (0, 0, 0.015), mat="DF_Secondary", seg=16, bevel=0.004)
    for k in range(3):
        a = k * TAU / 3
        x, y, _ = polar(0.035, a)
        hgt = 0.22 + 0.08 * k
        cyl(0.008, hgt, (x, y, hgt / 2 + 0.03), mat="DF_Metal", seg=6)
        for j in range(3):
            box((0.07 - j * 0.015, 0.006, 0.006), (x, y, 0.08 + j * 0.06 + k * 0.03), (0, 0, a), "DF_Accent")
        sphere(0.012, (x, y, hgt + 0.03), mat="DF_Glow", seg=8, rings=5)
    box((0.08, 0.05, 0.04), (0, 0, 0.05), (0, 0, 0), "DF_Panel", bevel=0.006)
    return finish(col, cid, pos)


def acc_spotlight(col, pos):
    cid = "acc_spotlight"
    box((0.04, 0.04, 0.05), (0, 0, 0.025), (0, 0, 0), "DF_Secondary", bevel=0.006)
    cyl(0.012, 0.09, (0, 0, 0.07), (0, math.pi / 2, 0), "DF_Metal", seg=8)
    cyl(0.05, 0.1, (0, -0.02, 0.08), (math.pi / 2, 0, 0), "DF_Primary", seg=18, r2=0.04, bevel=0.005)
    cyl(0.046, 0.012, (0, -0.072, 0.08), (math.pi / 2, 0, 0), "DF_Glow", seg=18)
    for k in range(3):
        box((0.11, 0.006, 0.006), (0, -0.075, 0.06 + k * 0.02), (0, 0, 0), "DF_Metal")
    return finish(col, cid, pos)


def acc_camera(col, pos):
    cid = "acc_camera"
    box((0.035, 0.035, 0.04), (0, 0, 0.02), (0, 0, 0), "DF_Secondary")
    box((0.07, 0.11, 0.07), (0, -0.02, 0.07), (0, 0, 0), "DF_Primary", bevel=0.01)
    cyl(0.03, 0.06, (0, -0.1, 0.07), (math.pi / 2, 0, 0), "DF_Dark", seg=16, r2=0.034)
    cyl(0.024, 0.01, (0, -0.132, 0.07), (math.pi / 2, 0, 0), "DF_Lens", seg=16)
    light((0.025, -0.075, 0.1), 0.007, "DF_Accent", (math.pi / 2, 0, 0))
    box((0.04, 0.03, 0.02), (0, 0.0, 0.115), (0, 0, 0), "DF_Panel")
    return finish(col, cid, pos)


def acc_sensor_module(col, pos):
    cid = "acc_sensor_module"
    box((0.03, 0.03, 0.04), (0, 0, 0.02), (0, 0, 0), "DF_Secondary")
    box((0.14, 0.06, 0.06), (0, -0.01, 0.07), (0, 0, 0), "DF_Primary", bevel=0.01)
    for sx in (1, -1):
        cyl(0.022, 0.03, (sx * 0.04, -0.05, 0.07), (math.pi / 2, 0, 0), "DF_Dark", seg=14)
        cyl(0.016, 0.01, (sx * 0.04, -0.066, 0.07), (math.pi / 2, 0, 0), "DF_Glow", seg=12)
    box((0.1, 0.012, 0.01), (0, -0.04, 0.105), (0, 0, 0), "DF_Accent")
    return finish(col, cid, pos)


def acc_deco_panel(col, pos):
    cid = "acc_deco_panel"
    prism([(-0.1, -0.08), (0.1, -0.08), (0.12, 0.06), (0.0, 0.11), (-0.12, 0.06)], 0.02, "XZ",
          loc=(0, -0.01, 0), mat="DF_Accent", bevel=0.005)
    prism([(-0.06, -0.04), (0.06, -0.04), (0.07, 0.04), (0.0, 0.07), (-0.07, 0.04)], 0.012, "XZ",
          loc=(0, -0.024, 0), mat="DF_Panel")
    cyl(0.022, 0.01, (0, -0.032, 0.0), (math.pi / 2, 0, 0), "DF_Glow", seg=6)
    for sx in (1, -1):
        cyl(0.008, 0.01, (sx * 0.09, -0.024, -0.06), (math.pi / 2, 0, 0), "DF_Metal", seg=8)
    return finish(col, cid, pos)


def acc_utility(col, pos):
    cid = "acc_utility"
    box((0.22, 0.07, 0.16), (0, -0.03, 0), (0, 0, 0), "DF_Secondary", bevel=0.012)
    box((0.1, 0.012, 0.13), (-0.05, -0.068, 0), (0, 0, 0), "DF_Panel")
    box((0.1, 0.012, 0.13), (0.055, -0.068, 0), (0, 0, 0), "DF_Primary")
    box((0.03, 0.02, 0.012), (0.03, -0.078, 0.0), (0, 0, 0), "DF_Metal")
    for k in range(3):
        cyl(0.012, 0.012, (-0.08 + k * 0.025, -0.078, 0.05), (math.pi / 2, 0, 0), "DF_Glow" if k == 0 else "DF_Accent", seg=8)
    return finish(col, cid, pos)


def acc_holo_display(col, pos):
    cid = "acc_holo_display"
    box((0.16, 0.05, 0.05), (0, -0.02, -0.05), (0, 0, 0), "DF_Secondary", bevel=0.008)
    cyl(0.02, 0.012, (0, -0.05, -0.024), (0, 0, 0), "DF_Glow", seg=10)
    ob = finish(col, cid, pos)
    push()
    box((0.2, 0.004, 0.14), (0, 0, 0.0), (0, 0, 0), "DF_Glow")
    for k in range(4):
        box((0.16, 0.006, 0.006), (0, -0.003, -0.05 + k * 0.03), (0, 0, 0), "DF_Accent")
    child(col, ob, cid, "holo", (0, -0.09, 0.06))
    return ob


def acc_fin(col, pos):
    cid = "acc_fin"
    prism([(0.0, -0.12), (0.08, -0.12), (0.26, 0.22), (0.18, 0.24), (0.0, 0.04)], 0.03, "YZ", loc=(0, 0.0, 0.0),
          mat="DF_Accent", bevel=0.008)
    prism([(0.02, -0.08), (0.06, -0.08), (0.18, 0.14), (0.14, 0.15)], 0.034, "YZ", loc=(0, 0.0, 0.0), mat="DF_Panel")
    return finish(col, cid, pos)


def acc_exhaust(col, pos):
    cid = "acc_exhaust"
    box((0.24, 0.06, 0.14), (0, 0.03, 0), (0, 0, 0), "DF_Secondary", bevel=0.012)
    for sx in (1, -1):
        cyl(0.045, 0.12, (sx * 0.06, 0.1, -0.01), (math.pi / 2 - 0.25, 0, 0), "DF_Metal", seg=16, r2=0.055)
        cyl(0.036, 0.125, (sx * 0.06, 0.102, -0.012), (math.pi / 2 - 0.25, 0, 0), "DF_Glow", seg=16, r2=0.046)
        cyl(0.05, 0.02, (sx * 0.06, 0.15, -0.025), (math.pi / 2 - 0.25, 0, 0), "DF_Dark", seg=16)
    return finish(col, cid, pos)


def acc_mech_arm(col, pos):
    cid = "acc_mech_arm"
    box((0.12, 0.06, 0.12), (0, 0.03, 0), (0, 0, 0), "DF_Secondary", bevel=0.01)
    cyl(0.04, 0.1, (0, 0.07, 0.02), (0, math.pi / 2, 0), "DF_Metal", seg=14)
    tube((0, 0.07, 0.02), (0.0, 0.16, 0.22), 0.025, "DF_Primary", seg=10)
    cyl(0.035, 0.08, (0, 0.16, 0.22), (0, math.pi / 2, 0), "DF_Metal", seg=12)
    tube((0.0, 0.16, 0.22), (0.0, 0.05, 0.36), 0.02, "DF_Primary", seg=10)
    box((0.05, 0.05, 0.05), (0, 0.05, 0.36), (0, 0, 0), "DF_Panel", bevel=0.006)
    for sx in (1, -1):
        box((0.012, 0.05, 0.012), (sx * 0.02, 0.02, 0.39), (0.6, 0, 0), "DF_Metal")
    tube((0.02, 0.08, 0.04), (0.02, 0.14, 0.2), 0.008, "DF_Dark", seg=6)
    return finish(col, cid, pos)


# ================================================================== ARMOR (for radius 0.34)
def armor_plates(col, pos):
    cid = "armor_plates"
    for s in (1, -1):
        a = LEFT if s > 0 else RIGHT
        shell(0.355, 0.385, 0.48, 0.6, a - 0.55, a + 0.55, seg=10, mat="DF_Primary", taper=0.02)
        shell(0.385, 0.392, 0.53, 0.57, a - 0.4, a + 0.4, seg=8, mat="DF_Accent")
    return finish(col, cid, pos, {"radius": 0.34})


def armor_side(col, pos):
    cid = "armor_side"
    for s in (1, -1):
        a = LEFT if s > 0 else RIGHT
        shell(0.35, 0.38, 0.12, 0.36, a - 0.75, a - 0.3, seg=6, mat="DF_Primary")
        shell(0.35, 0.38, 0.12, 0.36, a + 0.3, a + 0.75, seg=6, mat="DF_Primary")
        shell(0.35, 0.39, 0.48, 0.6, a - 0.6, a + 0.6, seg=10, mat="DF_Primary", taper=0.02)
    lathe([(0.345, 0.0), (0.39, -0.02), (0.39, 0.08), (0.345, 0.1)], seg=40, closed=True, mat="DF_Secondary")
    bolts(0.392, 0.04, 24)
    return finish(col, cid, pos, {"radius": 0.34})


def armor_heavy(col, pos):
    cid = "armor_heavy"
    for s in (1, -1):
        a = LEFT if s > 0 else RIGHT
        shell(0.35, 0.4, 0.06, 0.34, a - 0.8, a - 0.28, seg=6, mat="DF_Primary")
        shell(0.35, 0.4, 0.06, 0.34, a + 0.28, a + 0.8, seg=6, mat="DF_Primary")
        shell(0.4, 0.42, 0.1, 0.3, a - 0.7, a - 0.38, seg=4, mat="DF_Secondary")
        shell(0.4, 0.42, 0.1, 0.3, a + 0.38, a + 0.7, seg=4, mat="DF_Secondary")
        shell(0.35, 0.42, 0.48, 0.64, a - 0.7, a + 0.7, seg=12, mat="DF_Primary", taper=0.03)
    shell(0.35, 0.39, 0.06, 0.22, FRONT - 0.5, FRONT + 0.5, seg=8, mat="DF_Primary")
    shell(0.39, 0.4, 0.09, 0.19, FRONT - 0.35, FRONT + 0.35, seg=6, mat="DF_Accent")
    bolts(0.41, 0.2, 20, size=0.013)
    return finish(col, cid, pos, {"radius": 0.34})


def armor_reactive(col, pos):
    cid = "armor_reactive"
    rows = [(0.08, 0.2), (0.22, 0.34), (0.48, 0.6)]
    for ri, (z0, z1) in enumerate(rows):
        n = 14
        for k in range(n):
            a = k * TAU / n + (ri % 2) * (TAU / n / 2)
            if abs(math.atan2(math.sin(a - FRONT), math.cos(a - FRONT))) < 0.45 and ri < 2:
                continue
            shell(0.355, 0.378, z0, z1, a - TAU / n * 0.42, a + TAU / n * 0.42, seg=3, mat="DF_Primary")
            shell(0.378, 0.383, z0 + 0.03, z1 - 0.03, a - TAU / n * 0.2, a + TAU / n * 0.2, seg=2, mat="DF_Glow")
    return finish(col, cid, pos, {"radius": 0.34})


# ================================================================== driver
GROUPS = [
    ("DF_Bodies", [body_standard, body_light, body_reinforced, body_heavy, body_combat, body_speed, body_experimental, body_advanced]),
    ("DF_Domes", [dome_standard, dome_reinforced, dome_flat, dome_tactical, dome_armored, dome_sensor, dome_scanner, dome_prism, dome_halo]),
    ("DF_Mobility", [legs_standard, legs_reinforced, legs_light, legs_extended, legs_heavy, legs_combat,
                     legs_strider, legs_raptor, legs_hover, legs_siege, mob_wheels, mob_treads, mob_gyro]),
    ("DF_Accessories", [acc_antenna, acc_pennant, acc_warning_light, acc_radar, acc_comm_array, acc_spotlight, acc_camera,
                        acc_sensor_module, acc_deco_panel, acc_utility, acc_holo_display, acc_fin, acc_exhaust, acc_mech_arm]),
    ("DF_Armor", [armor_plates, armor_side, armor_heavy, armor_reactive]),
]


def build_group(gname, fns, row):
    col = collection(gname)
    roots = []
    for i, fn in enumerate(fns):
        roots.append(fn(col, (i * 1.3, row * 1.6, 0)))
    return col, roots


def build_all(only=None):
    out = {}
    for row, (gname, fns) in enumerate(GROUPS):
        if only and gname not in only:
            continue
        out[gname] = build_group(gname, fns, row)
    return out

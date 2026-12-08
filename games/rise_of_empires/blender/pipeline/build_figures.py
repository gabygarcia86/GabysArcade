"""
Figure building blocks for RISE OF EMPIRES miniatures: weapons, shields, helmets, the
humanoid figure, mounts, beasts. build_units.py composes these into the 60 units.

All parts are built at "miniature scale": a standard soldier is about 0.62 m tall on a
1 m board square, standing at z = 0 (the top of its base) and facing -Y.
"""
import math
from mathutils import Vector, Matrix, Euler


# ------------------------------------------------------------------ frames
def begin():
    push()  # noqa: F821 (roe_lib)


def end(M):
    """Transform everything built since begin() by M and hand it to the enclosing build."""
    parts = _stack.pop()  # noqa: F821
    for me, _m in parts:
        me.transform(M)
    _stack[-1].extend(parts)  # noqa: F821


def frame(origin, zdir, xhint=(1, 0, 0), scale=1.0):
    """Matrix placing a local frame at origin with +Z along zdir (X kept near xhint)."""
    z = Vector(zdir).normalized()
    xh = Vector(xhint)
    if abs(z.dot(xh.normalized())) > 0.95:
        xh = Vector((0, 1, 0)) if abs(z.y) < 0.9 else Vector((1, 0, 0))
    x = (xh - z * xh.dot(z)).normalized()
    y = z.cross(x)
    R = Matrix((x, y, z)).transposed().to_4x4()
    S = Matrix.Diagonal((scale, scale, scale, 1))
    return Matrix.Translation(Vector(origin)) @ R @ S


class Fig:
    """Collects parts into named groups (body, rig_weapon, ...) with pivots."""

    def __init__(self, uid):
        self.uid = uid
        self.groups = {}
        self.pivots = {}
        self.cur = None

    def part(self, name, pivot=None):
        fig = self

        class _Ctx:
            def __enter__(self_):
                push()  # noqa: F821
                fig.cur = name
                if pivot is not None:
                    fig.pivots[name] = tuple(pivot)
                return fig

            def __exit__(self_, *a):
                parts = _stack.pop()  # noqa: F821
                fig.groups.setdefault(name, []).extend(parts)
                fig.cur = None
                return False

        return _Ctx()

    def build(self, col, M=None, extras=None):
        """Join groups into objects parented to an empty 'unit_<id>' and link to col."""
        root = bpy.data.objects.new("unit_" + self.uid, None)  # noqa: F821
        root.empty_display_type = "PLAIN_AXES"
        col.objects.link(root)
        M = M or Matrix.Identity(4)
        for name, parts in self.groups.items():
            if not parts:
                continue
            for me, _m in parts:
                me.transform(M)
            push()  # noqa: F821
            _stack[-1].extend(parts)  # noqa: F821
            pv = M @ Vector(self.pivots.get(name, (0, 0, 0)))
            ob = pop_group(f"{self.uid}__{name}", tuple(pv))  # noqa: F821
            col.objects.link(ob)
            ob.parent = root
        for k, v in (extras or {}).items():
            root[k] = v
        return root


# ------------------------------------------------------------------ weapons (local frame: grip at 0, length along +Z)
def w_sword(L=0.32, W=0.045, mat="M_Steel", guard="ROE_Trim", grip="ROE_Leather", glow=None):
    cyl(0.011, 0.075, loc=(0, 0, 0.0), mat=grip, seg=10)
    sphere(0.017, loc=(0, 0, -0.045), mat=guard, seg=12, rings=8)
    box((0.1 * W / 0.045, 0.02, 0.018), loc=(0, 0, 0.045), mat=guard, bevel=0.004)
    sphere(0.012, loc=(0.05 * W / 0.045, 0, 0.045), mat=guard, seg=8, rings=6)
    sphere(0.012, loc=(-0.05 * W / 0.045, 0, 0.045), mat=guard, seg=8, rings=6)
    b0 = 0.055
    pts = [(-W / 2, b0), (W / 2, b0), (W / 2 * 0.9, b0 + L * 0.8), (0, b0 + L), (-W / 2 * 0.9, b0 + L * 0.8)]
    flat(pts, 0.009, mat=glow or mat, bevel=0.002)
    box((W * 0.18, 0.011, L * 0.7), loc=(0, 0, b0 + L * 0.4), mat="M_Iron")


def w_greatsword(L=0.5, glow=None):
    cyl(0.012, 0.16, loc=(0, 0, -0.02), mat="ROE_Leather", seg=10)
    sphere(0.02, loc=(0, 0, -0.105), mat="ROE_Trim", seg=12, rings=8)
    box((0.16, 0.024, 0.022), loc=(0, 0, 0.065), mat="ROE_Trim", bevel=0.005)
    for s in (-1, 1):
        cone(0.014, 0.03, loc=(s * 0.08, 0, 0.065), rot=(0, s * math.pi / 2, 0), mat="ROE_Trim", seg=8)
    b0 = 0.077
    W = 0.06
    pts = [(-W / 2, b0), (W / 2, b0), (W / 2 * 0.95, b0 + L * 0.85), (0, b0 + L), (-W / 2 * 0.95, b0 + L * 0.85)]
    flat(pts, 0.011, mat=glow or "M_Steel", bevel=0.002)
    box((0.012, 0.013, L * 0.75), loc=(0, 0, b0 + L * 0.42), mat="M_Iron")


def w_axe(L=0.36, head=1.0, double=False):
    cyl(0.012, L, loc=(0, 0, L / 2 - 0.08), mat="M_Wood", seg=10)
    top = L - 0.1
    for s in ((1, -1) if double else (1,)):
        pts = [(0, top - 0.025 * head), (0.05 * head, top - 0.06 * head), (0.085 * head, top - 0.055 * head),
               (0.095 * head, top), (0.085 * head, top + 0.055 * head), (0.05 * head, top + 0.06 * head), (0, top + 0.025 * head)]
        pts = [(s * x, z) for (x, z) in pts]
        if s < 0:
            pts = list(reversed(pts))
        flat(pts, 0.014, mat="M_Steel", bevel=0.003)
    cyl(0.018, 0.06 * head, loc=(0, 0, top), mat="M_Iron", seg=10)
    cone(0.012, 0.03, loc=(0, 0, L - 0.08), mat="M_Iron", seg=8)


def w_mace(L=0.3):
    cyl(0.012, L, loc=(0, 0, L / 2 - 0.06), mat="M_Wood", seg=10)
    top = L - 0.06
    sphere(0.035, loc=(0, 0, top), mat="M_Iron", seg=14, rings=10)
    for i in range(6):
        a = i * math.tau / 6
        box((0.012, 0.05, 0.06), loc=(math.cos(a) * 0.03, math.sin(a) * 0.03, top), rot=(0, 0, a + math.pi / 2), mat="M_Steel", bevel=0.003)
    cone(0.01, 0.03, loc=(0, 0, top + 0.03), mat="M_Steel", seg=8)
    torus(0.016, 0.006, loc=(0, 0, top - 0.045), mat="ROE_Trim", seg=12, seg2=6)


def w_hammer(L=0.55, big=1.0):
    cyl(0.016, L, loc=(0, 0, L / 2 - 0.1), mat="M_DarkWood", seg=10)
    top = L - 0.12
    box((0.2 * big, 0.1 * big, 0.11 * big), loc=(0, 0, top), mat="M_Iron", bevel=0.012)
    for s in (-1, 1):
        box((0.02 * big, 0.11 * big, 0.12 * big), loc=(s * 0.085 * big, 0, top), mat="ROE_Trim", bevel=0.004)
    box((0.06, 0.06, 0.04), loc=(0, 0, top + 0.07 * big), mat="M_Iron", bevel=0.008)
    for k in range(3):
        torus(0.019, 0.005, loc=(0, 0, 0.02 + k * 0.06), mat="ROE_Leather", seg=10, seg2=5)


def w_spear(L=0.78, tip=0.1, lance=False):
    if lance:
        cone(0.03, L, loc=(0, 0, -0.08), mat="M_Wood", seg=12, r2=0.008)
        cone(0.05, 0.08, loc=(0, 0, -0.02), rot=(math.pi, 0, 0), mat="ROE_Trim", seg=12, r2=0.015)
        flat([(0, L - 0.2), (0.04, L - 0.14), (0, L - 0.1)], 0.004, mat="ROE_Cloth")
        return
    cyl(0.01, L, loc=(0, 0, L / 2 - 0.25), mat="M_Wood", seg=8)
    top = L - 0.25
    flat([(0, top), (0.024, top + tip * 0.35), (0, top + tip), (-0.024, top + tip * 0.35)], 0.008, mat="M_Steel", bevel=0.002)
    cyl(0.014, 0.03, loc=(0, 0, top - 0.005), mat="M_Iron", seg=8)


def w_javelin(L=0.48):
    cyl(0.008, L, loc=(0, 0, L / 2 - 0.15), mat="M_Wood", seg=8)
    cone(0.014, 0.07, loc=(0, 0, L - 0.15), mat="M_Steel", seg=8)
    torus(0.011, 0.004, loc=(0, 0, 0.0), mat="ROE_Leather", seg=10, seg2=5)


def w_dagger(L=0.13, mat="M_Steel"):
    cyl(0.009, 0.05, loc=(0, 0, 0), mat="ROE_Leather", seg=8)
    box((0.05, 0.015, 0.012), loc=(0, 0, 0.03), mat="ROE_Trim")
    flat([(-0.016, 0.035), (0.016, 0.035), (0, 0.035 + L)], 0.007, mat=mat)


def w_rapier(L=0.36):
    cyl(0.009, 0.06, loc=(0, 0, 0), mat="ROE_Leather", seg=8)
    sphere(0.014, loc=(0, 0, -0.036), mat="ROE_Trim", seg=10, rings=6)
    torus(0.035, 0.005, loc=(0, -0.01, 0.03), rot=(math.pi / 2, 0, 0), mat="ROE_Trim", seg=16, seg2=5, a0=0, a1=math.pi)
    box((0.08, 0.01, 0.01), loc=(0, 0, 0.04), mat="ROE_Trim")
    flat([(-0.008, 0.045), (0.008, 0.045), (0.003, 0.045 + L), (-0.003, 0.045 + L)], 0.006, mat="M_Steel")


def w_bow(H=0.5, curve=0.07, mat="M_Wood"):
    """Bow in the local YZ plane, grip at origin, limbs bending toward -Y; string at +Y."""
    n = 6
    pts = []
    for i in range(-n, n + 1):
        t = i / n
        pts.append((0.0, curve * t * t, t * H / 2))
    for i in range(len(pts) - 1):
        r = 0.011 * (1 - 0.5 * abs(i - n) / n) + 0.004
        tube(pts[i], pts[i + 1], r, mat=mat, seg=8)
    tube(pts[0], pts[-1], 0.002, mat="M_White", seg=4)
    cyl(0.014, 0.06, loc=(0, 0, 0), mat="ROE_Leather", seg=8)
    for p in (pts[0], pts[-1]):
        sphere(0.009, loc=p, mat="ROE_Trim", seg=8, rings=6)


def w_crossbow():
    box((0.03, 0.26, 0.035), loc=(0, -0.05, 0), mat="M_Wood", bevel=0.006)
    pts = []
    for i in range(-5, 6):
        t = i / 5
        pts.append((t * 0.16, -0.17 + 0.04 * (1 - t * t), 0.01))
    for i in range(len(pts) - 1):
        tube(pts[i], pts[i + 1], 0.008, mat="M_Iron", seg=6)
    tube(pts[0], (0, -0.06, 0.02), 0.002, mat="M_White", seg=4)
    tube(pts[-1], (0, -0.06, 0.02), 0.002, mat="M_White", seg=4)
    tube((0, -0.06, 0.025), (0, -0.24, 0.025), 0.005, mat="M_Wood", seg=6)
    cone(0.009, 0.03, loc=(0, -0.24, 0.025), rot=(math.pi / 2, 0, 0), mat="M_Steel", seg=6)
    torus(0.02, 0.005, loc=(0, -0.2, -0.005), rot=(0, math.pi / 2, 0), mat="M_Iron", seg=10, seg2=5)


def w_staff(L=0.78, top="orb", orb_mat="M_Magic", wood="M_DarkWood"):
    cyl(0.012, L, loc=(0, 0, L / 2 - 0.3), mat=wood, seg=8)
    tz = L - 0.3
    if top == "orb":
        for i in range(4):
            a = i * math.tau / 4
            tube((0, 0, tz - 0.02), (math.cos(a) * 0.03, math.sin(a) * 0.03, tz + 0.05), 0.006, mat="ROE_Trim", seg=6)
        sphere(0.034, loc=(0, 0, tz + 0.05), mat=orb_mat, seg=16, rings=10)
    elif top == "crystal":
        cone(0.028, 0.07, loc=(0, 0, tz + 0.035), mat=orb_mat, seg=6)
        cone(0.028, 0.04, loc=(0, 0, tz + 0.035), rot=(math.pi, 0, 0), mat=orb_mat, seg=6)
        torus(0.022, 0.006, loc=(0, 0, tz), mat="ROE_Trim", seg=12, seg2=6)
    elif top == "skull":
        sphere(0.034, loc=(0, 0, tz + 0.04), mat="M_Bone", seg=14, rings=10, scale=(1, 1.1, 1))
        box((0.04, 0.04, 0.02), loc=(0, -0.012, tz + 0.012), mat="M_Bone", bevel=0.006)
        for s in (-1, 1):
            sphere(0.009, loc=(s * 0.013, -0.03, tz + 0.045), mat=orb_mat, seg=8, rings=6)
        for s in (-1, 1):
            cone(0.01, 0.06, loc=(s * 0.03, 0, tz + 0.06), rot=(0, s * 0.6, 0), mat="M_Horn", seg=6)
    elif top == "branch":
        for i in range(5):
            a = i * math.tau / 5
            tube((0, 0, tz - 0.03), (math.cos(a) * 0.05, math.sin(a) * 0.05, tz + 0.07), 0.007, mat="M_Bark", seg=6)
            ellipsoid((math.cos(a) * 0.055, math.sin(a) * 0.055, tz + 0.08), (0.02, 0.02, 0.012), mat="M_Leaf", seg=8, rings=6)
        sphere(0.025, loc=(0, 0, tz + 0.05), mat=orb_mat, seg=12, rings=8)
    elif top == "plain":
        cyl(0.016, 0.03, loc=(0, 0, tz), mat="M_Iron", seg=8)
        cyl(0.016, 0.03, loc=(0, 0, -0.29), mat="M_Iron", seg=8)


def w_banner(L=0.92, flag=0.22):
    cyl(0.011, L, loc=(0, 0, L / 2 - 0.2), mat="M_DarkWood", seg=8)
    tz = L - 0.2
    cyl(0.007, flag + 0.04, loc=(0.0, flag / 2 - 0.01, tz - 0.02), rot=(math.pi / 2, 0, 0), mat="ROE_Trim", seg=6)
    # the flag hangs from the crossbar toward +Y (behind the bearer)
    pts = [(0.0, tz - 0.02), (0.0, tz - 0.3), (flag * 0.5, tz - 0.25), (flag, tz - 0.3), (flag, tz - 0.02)]
    flat([(x, z) for x, z in pts], 0.006, loc=(0, 0, 0), rot=(0, 0, math.pi / 2), mat="ROE_Cloth")
    flat([(0.02, tz - 0.08), (flag - 0.02, tz - 0.08), (flag - 0.02, tz - 0.12), (0.02, tz - 0.12)], 0.008, rot=(0, 0, math.pi / 2), mat="ROE_Trim")
    flat([(flag * 0.35, tz - 0.14), (flag * 0.65, tz - 0.14), (flag * 0.5, tz - 0.22)], 0.009, rot=(0, 0, math.pi / 2), mat="ROE_Trim")
    sphere(0.02, loc=(0, 0, tz + 0.02), mat="ROE_Trim", seg=10, rings=8)
    cone(0.012, 0.05, loc=(0, 0, tz + 0.035), mat="ROE_Trim", seg=8)


def w_horn():
    pts = []
    for i in range(8):
        t = i / 7
        pts.append((0.0, -0.02 - 0.12 * t, 0.12 * t * t + 0.0))
    for i in range(7):
        r1 = 0.008 + 0.03 * (i / 7) ** 1.6
        r2 = 0.008 + 0.03 * ((i + 1) / 7) ** 1.6
        tube(pts[i], pts[i + 1], r1, r2=r2, mat="M_Bone", seg=12)
    torus(0.022, 0.005, loc=pts[5], rot=(0.8, 0, 0), mat="ROE_Trim", seg=12, seg2=5)
    torus(0.038, 0.006, loc=pts[7], rot=(0.4, 0, 0), mat="ROE_Trim", seg=14, seg2=5)


def w_club(L=0.42, r=0.05, spikes=True):
    cone(r * 0.35, L, loc=(0, 0, -0.06), mat="M_Bark", seg=10, r2=r)
    sphere(r, loc=(0, 0, L - 0.06), mat="M_Bark", seg=12, rings=8)
    if spikes:
        for i in range(7):
            a = i * 2.4
            z = L * (0.45 + 0.08 * (i % 4))
            rr = r * (0.5 + 0.5 * z / L)
            cone(0.01, 0.04, loc=(math.cos(a) * rr, math.sin(a) * rr, z), rot=(math.sin(a) * -1.4, math.cos(a) * 1.4, 0), mat="M_Iron", seg=6)
    torus(r * 0.4, 0.006, loc=(0, 0, 0.04), mat="ROE_Leather", seg=10, seg2=5)


def w_sling():
    tube((0, 0, 0), (0.02, 0.0, 0.16), 0.003, mat="M_Rope", seg=4)
    tube((0, 0, 0), (-0.02, 0.0, 0.16), 0.003, mat="M_Rope", seg=4)
    ellipsoid((0, 0, 0.17), (0.026, 0.012, 0.02), mat="ROE_Leather", seg=10, rings=6)
    sphere(0.016, loc=(0, 0, 0.18), mat="M_Stone", seg=8, rings=6)


def w_scepter():
    cyl(0.01, 0.26, loc=(0, 0, 0.05), mat="M_Gold", seg=8)
    sphere(0.026, loc=(0, 0, 0.19), mat="M_Gold", seg=12, rings=8)
    for i in range(4):
        a = i * math.tau / 4
        cone(0.008, 0.04, loc=(math.cos(a) * 0.018, math.sin(a) * 0.018, 0.2), rot=(-math.sin(a) * 0.6, math.cos(a) * 0.6, 0), mat="M_Gold", seg=6)
    sphere(0.014, loc=(0, 0, 0.225), mat="M_Red", seg=10, rings=6)


# ------------------------------------------------------------------ shields (local frame: center at 0, face toward -Y)
def sh_kite(s=1.0, mat="ROE_Cloth"):
    pts = [(-0.075, 0.08), (0.075, 0.08), (0.08, 0.02), (0.05, -0.07), (0, -0.13), (-0.05, -0.07), (-0.08, 0.02)]
    pts = [(x * s, z * s) for x, z in pts]
    flat(pts, 0.016, loc=(0, 0, 0), mat="ROE_Trim", bevel=0.004)
    inner = [(x * 0.86, z * 0.86 + 0.003) for x, z in pts]
    flat(inner, 0.012, loc=(0, -0.006, 0), mat=mat, bevel=0.002)
    box((0.016 * s, 0.006, 0.17 * s), loc=(0, -0.013, -0.01 * s), mat="ROE_Trim")
    box((0.11 * s, 0.006, 0.016 * s), loc=(0, -0.013, 0.03 * s), mat="ROE_Trim")
    sphere(0.016 * s, loc=(0, -0.014, 0.03 * s), mat="ROE_Trim", seg=10, rings=6, scale=(1, 0.6, 1))


def sh_heater(s=1.0, mat="ROE_Cloth"):
    pts = [(-0.08, 0.08), (0.08, 0.08), (0.078, 0.0), (0.05, -0.06), (0, -0.095), (-0.05, -0.06), (-0.078, 0.0)]
    pts = [(x * s, z * s) for x, z in pts]
    flat(pts, 0.016, mat="ROE_Trim", bevel=0.004)
    flat([(x * 0.85, z * 0.85 + 0.004) for x, z in pts], 0.012, loc=(0, -0.006, 0), mat=mat)
    flat([(-0.06 * s, 0.05 * s), (0.06 * s, 0.05 * s), (0, -0.04 * s)], 0.006, loc=(0, -0.013, 0), mat="ROE_Trim")


def sh_round(r=0.085, mat="ROE_Cloth", boss="ROE_Trim", rim="M_Iron"):
    cyl(r, 0.016, rot=(math.pi / 2, 0, 0), mat=mat, seg=24)
    torus(r, 0.008, rot=(math.pi / 2, 0, 0), mat=rim, seg=24, seg2=6)
    sphere(r * 0.28, loc=(0, -0.01, 0), mat=boss, seg=12, rings=8, scale=(1, 0.7, 1))
    for i in range(8):
        a = i * math.tau / 8
        sphere(0.006, loc=(math.cos(a) * r * 0.7, -0.009, math.sin(a) * r * 0.7), mat=rim, seg=6, rings=4)


def sh_tower(s=1.0, mat="ROE_Cloth"):
    w, h = 0.11 * s, 0.17 * s
    box((w * 2, 0.022, h * 2), loc=(0, 0, 0), mat="ROE_Trim", bevel=0.01)
    box((w * 1.8, 0.022, h * 1.85), loc=(0, -0.004, 0), mat=mat, bevel=0.006)
    box((w * 0.3, 0.01, h * 1.7), loc=(0, -0.016, 0), mat="ROE_Trim", bevel=0.003)
    box((w * 1.7, 0.01, 0.03 * s), loc=(0, -0.016, 0.04 * s), mat="ROE_Trim", bevel=0.003)
    sphere(0.025 * s, loc=(0, -0.02, 0.04 * s), mat="ROE_Trim", seg=10, rings=6, scale=(1, 0.6, 1))
    for sx in (-1, 1):
        for sz in (-1, 1):
            sphere(0.008, loc=(sx * w * 0.8, -0.016, sz * h * 0.85), mat="M_Iron", seg=6, rings=4)


def sh_buckler(r=0.05):
    sh_round(r=r, mat="ROE_Trim", boss="M_Steel", rim="ROE_Trim")


SHIELDS = {"kite": sh_kite, "heater": sh_heater, "round": sh_round, "tower": sh_tower, "buckler": sh_buckler}


# ------------------------------------------------------------------ heads (head center at origin, radius ~0.055)
def head_face(skin="M_Skin", beard=None, hair=None, eyes=False):
    ellipsoid((0, 0, 0), (0.05, 0.052, 0.058), mat=skin, seg=16, rings=10)
    sphere(0.011, loc=(0, -0.05, -0.003), mat=skin, seg=8, rings=6)
    for s in (-1, 1):
        sphere(0.0075 if eyes else 0.0062, loc=(s * 0.019, -0.045, 0.012), mat="M_Eye" if eyes else "M_Black", seg=6, rings=4)
        box((0.02, 0.006, 0.005), loc=(s * 0.019, -0.047, 0.024), rot=(0, s * -0.15, 0), mat=beard or hair or "M_Hair")
        sphere(0.009, loc=(s * 0.049, 0.0, 0.0), mat=skin, seg=6, rings=4, scale=(0.5, 1, 1.2))
    if beard:
        ellipsoid((0, -0.03, -0.035), (0.042, 0.03, 0.045), mat=beard, seg=12, rings=8)
    if hair:
        ellipsoid((0, 0.008, 0.015), (0.054, 0.054, 0.052), mat=hair, seg=14, rings=8)


def helm_great(plume=None, crest=False):
    lathe([(0.0, -0.07), (0.058, -0.068), (0.062, -0.02), (0.062, 0.03), (0.055, 0.06), (0.0, 0.072)], seg=20, mat="ROE_Armor", cap_bottom=True)
    box((0.07, 0.02, 0.012), loc=(0, -0.056, 0.01), mat="M_Black")
    box((0.012, 0.018, 0.08), loc=(0, -0.058, -0.015), mat="ROE_Trim")
    torus(0.06, 0.006, loc=(0, 0, 0.03), mat="ROE_Trim", seg=20, seg2=5)
    for i in range(5):
        sphere(0.004, loc=(-0.01 + (i % 2) * 0.02, -0.058, -0.035 + (i // 2) * 0.01), mat="M_Black", seg=4, rings=3)
    if plume:
        for i in range(5):
            t = i / 4
            ellipsoid((0, 0.01 + 0.03 * t, 0.085 + 0.02 * math.sin(t * 3)), (0.012, 0.03, 0.02), mat=plume, seg=8, rings=6)
    if crest:
        flat([(-0.002, 0.06), (0.0, 0.13), (0.02, 0.1), (0.0, 0.06)], 0.012, rot=(0, 0, math.pi / 2), mat="ROE_Trim")


def helm_open(nasal=True, mat="ROE_Armor"):
    head_face()
    lathe([(0.0, 0.075), (0.03, 0.07), (0.055, 0.045), (0.062, 0.01), (0.063, -0.005)], seg=20, mat=mat)
    torus(0.062, 0.006, loc=(0, 0, -0.005), mat="ROE_Trim", seg=20, seg2=5)
    if nasal:
        box((0.012, 0.012, 0.05), loc=(0, -0.06, -0.02), mat=mat)
    cone(0.008, 0.025, loc=(0, 0, 0.07), mat="ROE_Trim", seg=8)


def helm_kettle():
    head_face(beard="M_Hair")
    lathe([(0.0, 0.07), (0.04, 0.065), (0.06, 0.035), (0.065, 0.015), (0.098, 0.0), (0.1, -0.008), (0.06, 0.0)], seg=24, mat="ROE_Armor", closed=True)
    torus(0.063, 0.005, loc=(0, 0, 0.016), mat="ROE_Trim", seg=20, seg2=5)


def helm_horned(horns="M_Horn"):
    head_face(beard="M_Hair")
    lathe([(0.0, 0.075), (0.035, 0.07), (0.058, 0.04), (0.063, 0.005)], seg=20, mat="ROE_Armor")
    torus(0.062, 0.007, loc=(0, 0, 0.005), mat="ROE_Trim", seg=20, seg2=5)
    for s in (-1, 1):
        pts = [(s * 0.055, 0, 0.03), (s * 0.085, 0, 0.05), (s * 0.1, 0, 0.09), (s * 0.095, 0, 0.12)]
        for i in range(3):
            tube(pts[i], pts[i + 1], 0.016 - i * 0.005, r2=0.011 - i * 0.005 if i < 2 else 0.002, mat=horns, seg=8)


def helm_visor():
    lathe([(0.0, -0.075), (0.06, -0.07), (0.066, -0.02), (0.064, 0.04), (0.045, 0.07), (0.0, 0.08)], seg=8, mat="ROE_Armor", cap_bottom=True)
    box((0.08, 0.02, 0.01), loc=(0, -0.06, 0.012), mat="M_Black")
    box((0.012, 0.02, 0.05), loc=(0, -0.06, -0.01), mat="M_Black")
    for s in (-1, 1):
        cone(0.012, 0.06, loc=(s * 0.05, 0, 0.05), rot=(0, s * 0.7, 0), mat="ROE_Trim", seg=6)
    cone(0.01, 0.05, loc=(0, 0.0, 0.075), mat="ROE_Trim", seg=6)


def helm_crown(royal=True):
    head_face(beard="M_Hair" if royal else None, hair="M_Hair")
    torus(0.055, 0.01, loc=(0, 0, 0.04), mat="M_Gold", seg=20, seg2=6)
    for i in range(8):
        a = i * math.tau / 8
        cone(0.012, 0.04 if i % 2 == 0 else 0.026, loc=(math.cos(a) * 0.055, math.sin(a) * 0.055, 0.045), mat="M_Gold", seg=6)
        if i % 2 == 0:
            sphere(0.008, loc=(math.cos(a) * 0.058, math.sin(a) * 0.058 - 0.002, 0.04), mat="M_Red", seg=6, rings=4)
    ellipsoid((0, 0, 0.045), (0.045, 0.045, 0.03), mat="ROE_Cloth", seg=12, rings=6)


def hood(face_dark=True, mat="ROE_Cloth", glow_eyes=False):
    # open at the front (-Y) so the face (or the shadow inside) shows
    prof = [(0.0, 0.1), (0.035, 0.085), (0.065, 0.04), (0.07, -0.01), (0.075, -0.06), (0.09, -0.085)]
    inner = [(max(0.0, r - 0.008), z) for r, z in reversed(prof)]
    lathe(prof + inner, seg=18, mat=mat, closed=True, a0=-math.pi / 2 + 0.75, a1=1.5 * math.pi - 0.75)
    torus(0.068, 0.008, loc=(0, -0.0, -0.075), mat=mat, seg=18, seg2=5)
    if face_dark:
        ellipsoid((0, -0.035, -0.005), (0.042, 0.03, 0.048), mat="M_Black", seg=12, rings=8)
    if glow_eyes:
        for s in (-1, 1):
            sphere(0.008, loc=(s * 0.017, -0.06, 0.005), mat="M_Necro" if glow_eyes is True else glow_eyes, seg=6, rings=4)


def hat_wizard(mat="ROE_Cloth"):
    head_face(beard="M_White")
    cyl(0.1, 0.008, loc=(0, 0, 0.035), mat=mat, seg=24)
    cone(0.058, 0.16, loc=(0, 0, 0.035), rot=(0.25, 0, 0), mat=mat, seg=16)
    torus(0.058, 0.007, loc=(0, 0, 0.045), mat="ROE_Trim", seg=18, seg2=5)


def head_skull():
    ellipsoid((0, 0, 0.005), (0.048, 0.052, 0.056), mat="M_Bone", seg=14, rings=10)
    box((0.05, 0.04, 0.03), loc=(0, -0.02, -0.04), mat="M_Bone", bevel=0.008)
    for s in (-1, 1):
        sphere(0.013, loc=(s * 0.018, -0.042, 0.005), mat="M_Black", seg=8, rings=6)
        sphere(0.006, loc=(s * 0.018, -0.05, 0.005), mat="M_Necro", seg=6, rings=4)
    box((0.03, 0.01, 0.008), loc=(0, -0.055, -0.03), mat="M_Black")


def turban(mat="ROE_Cloth"):
    head_face(beard="M_Hair")
    for i in range(3):
        torus(0.052 - i * 0.008, 0.016, loc=(0, 0.003, 0.03 + i * 0.016), mat=mat, seg=18, seg2=8)
    sphere(0.03, loc=(0, 0.003, 0.07), mat=mat, seg=12, rings=8)
    sphere(0.01, loc=(0, -0.05, 0.04), mat="M_Red", seg=8, rings=6)
    cone(0.006, 0.04, loc=(0, -0.05, 0.045), rot=(-0.3, 0, 0), mat="M_Feather", seg=6)


def cap_feather():
    head_face(hair="M_Hair")
    ellipsoid((0, 0, 0.035), (0.065, 0.06, 0.022), mat="ROE_Cloth", seg=16, rings=8)
    flat([(0, 0), (0.015, 0.06), (0.03, 0.13), (0.01, 0.1)], 0.004, loc=(0.03, 0.02, 0.04), rot=(0, -0.5, 0.4), mat="M_Feather")


HEADS = {
    "great": lambda o: helm_great(plume=o.get("plume"), crest=o.get("crest", False)),
    "open": lambda o: helm_open(),
    "kettle": lambda o: helm_kettle(),
    "horned": lambda o: helm_horned(),
    "visor": lambda o: helm_visor(),
    "crown": lambda o: helm_crown(),
    "hood": lambda o: hood(glow_eyes=o.get("glow_eyes", False)),
    "hood_open": lambda o: (head_face(skin=o.get("skin", "M_Skin")), hood(face_dark=False)),
    "wizard": lambda o: hat_wizard(),
    "skull": lambda o: head_skull(),
    "turban": lambda o: turban(),
    "cap": lambda o: cap_feather(),
    "bare": lambda o: head_face(skin=o.get("skin", "M_Skin"), beard=o.get("beard"), hair=o.get("hair", "M_Hair")),
    "bald": lambda o: head_face(skin=o.get("skin", "M_Skin"), beard=o.get("beard")),
    "wild": lambda o: (head_face(skin=o.get("skin", "M_Skin"), beard="M_Hair", hair="M_Hair"),
                       [ellipsoid((0.0, 0.03, 0.03 - i * 0.03), (0.04, 0.03, 0.03), mat="M_Hair", seg=8, rings=6) for i in range(3)]),
}


# ------------------------------------------------------------------ humanoid figure
ARM_POSES = {
    # side multiplier s: right = -1, left = +1. (elbow, hand) offsets in figure space at scale 1.
    "forward": lambda s: ((s * 0.155, -0.03, 0.34), (s * 0.135, -0.105, 0.31)),
    "raise": lambda s: ((s * 0.17, -0.02, 0.52), (s * 0.15, -0.05, 0.62)),
    "down": lambda s: ((s * 0.14, 0.0, 0.335), (s * 0.135, -0.02, 0.245)),
    "shield": lambda s: ((s * 0.165, -0.06, 0.36), (s * 0.13, -0.12, 0.35)),
    "bow": lambda s: ((s * 0.11, -0.13, 0.43), (s * 0.06, -0.24, 0.43)),
    "draw": lambda s: ((s * 0.16, 0.02, 0.44), (s * 0.04, -0.02, 0.47)),
    "throw": lambda s: ((s * 0.17, 0.05, 0.52), (s * 0.15, 0.06, 0.6)),
    "side": lambda s: ((s * 0.16, -0.01, 0.34), (s * 0.16, -0.06, 0.3)),
    "horn": lambda s: ((s * 0.14, -0.08, 0.42), (s * 0.05, -0.1, 0.5)),
    "cast": lambda s: ((s * 0.16, -0.08, 0.42), (s * 0.13, -0.19, 0.45)),
    "two_r": lambda s: ((s * 0.13, -0.08, 0.34), (-0.015, -0.14, 0.33)),
    "two_l": lambda s: ((s * 0.13, -0.08, 0.31), (0.015, -0.14, 0.28)),
    "perch": lambda s: ((s * 0.17, -0.05, 0.47), (s * 0.15, -0.13, 0.55)),
    "point": lambda s: ((s * 0.16, -0.1, 0.45), (s * 0.15, -0.2, 0.5)),
    "rein": lambda s: ((s * 0.12, -0.08, 0.33), (s * 0.05, -0.15, 0.32)),
}

SHOULDER = (0.115, 0.0, 0.43)


def arm(side, pose, mat_upper="ROE_Armor", mat_hand="ROE_Leather", thick=1.0, bare=None):
    s = side
    sh = (s * SHOULDER[0], SHOULDER[1], SHOULDER[2])
    el, ha = ARM_POSES[pose](s)
    up = bare or mat_upper
    limb(sh, el, 0.029 * thick, 0.025 * thick, mat=up, seg=10)
    limb(el, ha, 0.025 * thick, 0.02 * thick, mat=up, seg=10)
    if not bare:
        tube(along(el, unit_vec(el, ha), 0.03), along(el, unit_vec(el, ha), 0.075), 0.027 * thick, r2=0.023 * thick, mat=mat_hand, seg=10)
    sphere(0.024 * thick, loc=ha, mat=mat_hand if not bare else bare, seg=10, rings=8)
    return sh, el, ha


def pauldron(side, kind="round", thick=1.0):
    s = side
    c = (s * 0.12, 0.0, 0.445)
    if kind == "round":
        ellipsoid(c, (0.055 * thick, 0.05 * thick, 0.035 * thick), mat="ROE_Armor", seg=14, rings=8)
        torus(0.047 * thick, 0.006, loc=(c[0], c[1], c[2] - 0.012), rot=(0, s * 0.25, 0), mat="ROE_Trim", seg=16, seg2=5)
    elif kind == "layered":
        for i in range(3):
            ellipsoid((c[0] + s * 0.008 * i, c[1], c[2] - 0.018 * i), (0.056 - 0.004 * i, 0.052, 0.025), mat="ROE_Armor" if i else "ROE_Trim", seg=14, rings=6)
    elif kind == "spiked":
        ellipsoid(c, (0.058 * thick, 0.052 * thick, 0.038 * thick), mat="ROE_Armor", seg=12, rings=8)
        for k in range(3):
            cone(0.012, 0.05, loc=(c[0] + s * 0.02, c[1] - 0.02 + k * 0.02, c[2] + 0.02), rot=(0, s * 0.5, 0), mat="ROE_Trim", seg=6)
    elif kind == "fur":
        ellipsoid((c[0] - s * 0.01, c[1], c[2] + 0.005), (0.065 * thick, 0.06 * thick, 0.038 * thick), mat="M_Fur", seg=10, rings=6)


def torso(kind="plate", bulk=1.0, tabard=True, belt=True, skin="M_Skin"):
    prof = [(0.086, 0.255), (0.094, 0.3), (0.108, 0.37), (0.112, 0.405), (0.098, 0.44), (0.055, 0.462), (0.03, 0.47)]
    prof = [(r * bulk, z) for r, z in prof]
    mat = {"plate": "ROE_Armor", "mail": "M_Iron", "cloth": "ROE_Cloth", "leather": "ROE_Leather", "robe": "ROE_Cloth", "bare": skin}[kind]
    lathe(prof, seg=20, mat=mat, scale=(1, 0.82, 1), cap_top=True)
    if kind == "plate":
        # breastplate ridge and trim
        torus(0.108 * bulk, 0.006, loc=(0, 0, 0.405), mat="ROE_Trim", seg=22, seg2=5, scale=(1, 0.82, 1))
        box((0.012, 0.01, 0.13), loc=(0, -0.088 * bulk, 0.35), mat="ROE_Trim")
    if kind == "bare":
        for s in (-1, 1):
            ellipsoid((s * 0.045 * bulk, -0.065 * bulk, 0.385), (0.04 * bulk, 0.02, 0.03), mat=skin, seg=10, rings=6)
        ellipsoid((0, -0.07 * bulk, 0.32), (0.05 * bulk, 0.02, 0.05), mat=skin, seg=10, rings=6)
        tube((-0.09 * bulk, -0.06, 0.44), (0.07 * bulk, -0.07, 0.27), 0.012, mat="ROE_Leather", seg=6)
    if tabard:
        w = 0.075 * bulk
        flat([(-w, 0.43), (w, 0.43), (w * 0.95, 0.15), (0, 0.12), (-w * 0.95, 0.15)], 0.008, loc=(0, -0.083 * bulk, 0), mat="ROE_Cloth")
        # heraldic lozenge on the chest and a trimmed hem
        flat([(0, 0.395), (w * 0.42, 0.345), (0, 0.295), (-w * 0.42, 0.345)], 0.006, loc=(0, -0.089 * bulk, 0), mat="ROE_Trim")
        flat([(-w * 0.98, 0.175), (w * 0.98, 0.175), (w * 0.95, 0.15), (0, 0.12), (-w * 0.95, 0.15)], 0.006, loc=(0, -0.089 * bulk, 0), mat="ROE_Trim")
        flat([(-w, 0.43), (w, 0.43), (w * 0.95, 0.15), (-w * 0.95, 0.15)], 0.008, loc=(0, 0.075 * bulk, 0), mat="ROE_Cloth")
    if belt:
        torus(0.089 * bulk, 0.012, loc=(0, 0, 0.262), mat="ROE_Leather", seg=22, seg2=6, scale=(1, 0.84, 1))
        box((0.03, 0.012, 0.024), loc=(0, -0.077 * bulk, 0.262), mat="ROE_Trim", bevel=0.003)
    cyl(0.03, 0.04, loc=(0, 0, 0.475), mat=skin if kind in ("bare", "cloth", "robe", "leather") else "M_Iron", seg=10)


def legs(kind="legs", bulk=1.0, mat="ROE_Armor", boots="ROE_Leather"):
    if kind == "legs":
        for s in (-1, 1):
            hip = (s * 0.045 * bulk, 0.0, 0.25)
            knee = (s * 0.05 * bulk, -0.012, 0.135)
            ank = (s * 0.052 * bulk, 0.005, 0.04)
            limb(hip, knee, 0.034 * bulk, 0.028 * bulk, mat=mat, seg=10)
            limb(knee, ank, 0.028 * bulk, 0.022 * bulk, mat=mat, seg=10)
            sphere(0.024 * bulk, loc=(knee[0], knee[1] - 0.012, knee[2]), mat="ROE_Trim" if mat == "ROE_Armor" else mat, seg=8, rings=6)
            ellipsoid((s * 0.052 * bulk, -0.02, 0.022), (0.03 * bulk, 0.055 * bulk, 0.024), mat=boots, seg=10, rings=6)
        # tasset skirt
        lathe([(0.105 * bulk, 0.17), (0.1 * bulk, 0.2), (0.09 * bulk, 0.265)], seg=20, mat="ROE_Cloth", scale=(1, 0.85, 1))
        torus(0.104 * bulk, 0.005, loc=(0, 0, 0.172), mat="ROE_Trim", seg=20, seg2=4, scale=(1, 0.85, 1))
    elif kind == "robe":
        lathe([(0.0, 0.0), (0.13 * bulk, 0.0), (0.125 * bulk, 0.03), (0.105 * bulk, 0.14), (0.09 * bulk, 0.265)], seg=24, mat="ROE_Cloth", scale=(1, 0.9, 1))
        torus(0.128 * bulk, 0.008, loc=(0, 0, 0.012), mat="ROE_Trim", seg=24, seg2=5, scale=(1, 0.9, 1))
        for s in (-1, 1):
            ellipsoid((s * 0.045, -0.105, 0.016), (0.03, 0.04, 0.02), mat="ROE_Leather", seg=8, rings=6)
    elif kind == "skirt":
        # chess-piece style armored skirt over boots
        lathe([(0.0, 0.0), (0.12 * bulk, 0.0), (0.118 * bulk, 0.02), (0.1 * bulk, 0.1), (0.092 * bulk, 0.265)], seg=24, mat=mat, scale=(1, 0.88, 1))
        for z in (0.03, 0.1, 0.17):
            torus((0.117 - (z * 0.12)) * bulk, 0.005, loc=(0, 0, z), mat="ROE_Trim", seg=22, seg2=4, scale=(1, 0.88, 1))
    elif kind == "mounted":
        for s in (-1, 1):
            hip = (s * 0.05 * bulk, 0.0, 0.25)
            knee = (s * 0.12 * bulk, -0.07, 0.2)
            ank = (s * 0.125 * bulk, -0.03, 0.07)
            limb(hip, knee, 0.033 * bulk, 0.028 * bulk, mat=mat, seg=10)
            limb(knee, ank, 0.028 * bulk, 0.022 * bulk, mat=mat, seg=10)
            ellipsoid((ank[0], ank[1] - 0.02, ank[2] - 0.015), (0.026, 0.05, 0.022), mat=boots, seg=8, rings=6)
    elif kind == "wisp":
        lathe([(0.0, 0.0), (0.02, 0.02), (0.06, 0.08), (0.1, 0.18), (0.09 * bulk, 0.265)], seg=20, mat="M_Ghost", scale=(1, 0.9, 1))


def cape(bulk=1.0, length=0.42, mat="ROE_Cloth", fur=False):
    top = 0.455
    prof = [(0.17 * bulk, top - length), (0.15 * bulk, top - length * 0.6), (0.12 * bulk, top - 0.08), (0.1 * bulk, top)]
    prof2 = [(r - 0.01, z) for r, z in reversed(prof)]
    lathe(prof + prof2, seg=14, mat=mat, closed=True, a0=0.15 * math.pi, a1=0.85 * math.pi, scale=(1, 0.85, 1))
    if fur:
        torus(0.1 * bulk, 0.028, loc=(0, 0.01, top - 0.005), mat="M_White", seg=18, seg2=8, scale=(1.1, 0.85, 0.7))
        for i in range(7):
            a = 0.2 * math.pi + i * 0.1 * math.pi
            sphere(0.006, loc=(math.cos(a) * 0.115 * bulk, math.sin(a) * 0.095 * bulk + 0.01, top - 0.0), mat="M_Black", seg=4, rings=3)


def humanoid(fig, o):
    """Build a standing (or mounted) figure. o: dict of options (see build_units.py)."""
    bulk = o.get("bulk", 1.0)
    skin = o.get("skin", "M_Skin")
    tk = o.get("torso", "plate")
    arm_mat = {"plate": "ROE_Armor", "mail": "M_Iron", "cloth": "ROE_Cloth", "leather": "ROE_Leather", "robe": "ROE_Cloth", "bare": skin}[tk]
    if o.get("arms_mat"):
        arm_mat = o["arms_mat"]
    bare_arms = skin if tk == "bare" or o.get("bare_arms") else None
    with fig.part("body"):
        legs(o.get("legs", "legs"), bulk=bulk, mat=o.get("legs_mat", "ROE_Armor" if tk == "plate" else "ROE_Leather"),
             boots=o.get("boots", "ROE_Leather"))
        torso(tk, bulk=bulk, tabard=o.get("tabard", tk in ("plate", "mail")), skin=skin)
        if o.get("cape"):
            cape(bulk, length=o.get("cape_len", 0.42), fur=o.get("cape") == "fur")
        if o.get("pauldrons"):
            for s in (-1, 1):
                pauldron(s, o["pauldrons"], thick=bulk)
        begin()
        HEADS[o.get("head", "bare")](o)
        hs = o.get("head_scale", 1.15)
        end(Matrix.Translation(Vector((0, 0, 0.53 + (bulk - 1) * 0.05))) @ Matrix.Diagonal((hs, hs, hs, 1)))
        if o.get("quiver"):
            box((0.06, 0.04, 0.2), loc=(0.04, 0.09, 0.4), rot=(0.25, 0, 0.3), mat="ROE_Leather", bevel=0.01)
            for k in range(5):
                tube((0.03 + k * 0.006, 0.1 + 0.02, 0.48), (0.03 + k * 0.006, 0.12 + 0.03, 0.56), 0.003, mat="M_Wood", seg=4)
                flat([(0, 0), (0.012, 0.02), (0, 0.035), (-0.012, 0.02)], 0.003, loc=(0.03 + k * 0.006, 0.15, 0.55), rot=(0.3, 0, 0), mat=o.get("fletch", "M_Feather"))
        if o.get("backpack") == "planks":
            for k in range(3):
                box((0.03, 0.02, 0.28), loc=(-0.03 + k * 0.03, 0.1, 0.4), rot=(0.15, 0, 0), mat="M_Wood", bevel=0.004)
            tube((-0.06, 0.1, 0.34), (0.06, 0.1, 0.34), 0.008, mat="M_Rope", seg=6)
        if o.get("satchel"):
            box((0.07, 0.035, 0.06), loc=(0.085, -0.04, 0.24), rot=(0, 0, -0.3), mat="ROE_Leather", bevel=0.01)
            tube((-0.09, -0.06, 0.44), (0.085, -0.04, 0.27), 0.007, mat="ROE_Leather", seg=6)
            sphere(0.012, loc=(0.085, -0.06, 0.26), mat="ROE_Trim", seg=6, rings=4)
        for extra in o.get("body_extra", []):
            extra()
    # arms and weapons
    wr = o.get("right")  # (pose, weapon_fn, dir, opts)
    wl = o.get("left")
    two = o.get("two_hand")
    if two:
        pose_r, pose_l, wfn, wdir = two
        with fig.part("rig_weapon", pivot=(0, 0, 0.43)):
            _, _, ha = arm(-1, pose_r, arm_mat, thick=bulk, bare=bare_arms)
            _, _, hb = arm(1, pose_l, arm_mat, thick=bulk, bare=bare_arms)
            begin()
            wfn()
            mid = tuple((ha[i] + hb[i]) / 2 for i in range(3))
            end(frame(mid, wdir, (1, 0, 0)))
    else:
        if wr:
            pose, wfn, wdir = wr[:3]
            xh = wr[3] if len(wr) > 3 else (1, 0, 0)
            sh = (-SHOULDER[0], SHOULDER[1], SHOULDER[2])
            with fig.part("rig_weapon", pivot=sh):
                _, _, ha = arm(-1, pose, arm_mat, thick=bulk, bare=bare_arms)
                if wfn:
                    begin()
                    wfn()
                    end(frame(ha, wdir, xh))
        if wl:
            pose, wfn, wdir = wl[:3]
            xh = wl[3] if len(wl) > 3 else (1, 0, 0)
            sh = (SHOULDER[0], SHOULDER[1], SHOULDER[2])
            grp = "rig_shield" if o.get("left_is_shield", True) else "body"
            with fig.part(grp, pivot=sh):
                _, _, ha = arm(1, pose, arm_mat, thick=bulk, bare=bare_arms)
                if wfn:
                    begin()
                    wfn()
                    off = wl[4] if len(wl) > 4 else (0, 0, 0)
                    end(frame(tuple(ha[i] + off[i] for i in range(3)), wdir, xh))


def shield_on_arm(kind, **kw):
    """Returns a weapon_fn that builds a shield facing -Y (frame z = up)."""
    def fn():
        begin()
        SHIELDS[kind](**kw)
        end(Matrix.Rotation(0, 4, "X"))
    return fn


# ------------------------------------------------------------------ mounts and beasts
def horse(fig, coat="M_Horse", barding=None, armored=False, scale=1.0, mane="M_Mane", tack="ROE_Leather"):
    """A horse facing -Y, hooves at z = 0, saddle top at about z = 0.4 * scale."""
    S = scale
    with fig.part("body"):
        ellipsoid((0, 0.04 * S, 0.33 * S), (0.105 * S, 0.24 * S, 0.11 * S), mat=coat, seg=20, rings=12)
        ellipsoid((0, -0.13 * S, 0.34 * S), (0.1 * S, 0.1 * S, 0.11 * S), mat=coat, seg=16, rings=10)
        ellipsoid((0, 0.18 * S, 0.34 * S), (0.1 * S, 0.1 * S, 0.105 * S), mat=coat, seg=16, rings=10)
        for sx in (-1, 1):
            for sy, z0 in ((-1, 0.3), (1, 0.31)):
                top = (sx * 0.06 * S, sy * 0.15 * S + 0.02 * S, z0 * S)
                knee = (sx * 0.065 * S, sy * 0.16 * S + (0.0 if sy < 0 else 0.03 * S), 0.15 * S)
                hoof = (sx * 0.065 * S, sy * 0.16 * S, 0.035 * S)
                limb(top, knee, 0.035 * S, 0.022 * S, mat=coat, seg=10)
                limb(knee, hoof, 0.02 * S, 0.018 * S, mat=coat, seg=8)
                cyl(0.024 * S, 0.035 * S, loc=(hoof[0], hoof[1], 0.017 * S), mat="M_Black", seg=10)
                if armored:
                    cyl(0.028 * S, 0.06 * S, loc=(knee[0], knee[1], knee[2] + 0.02 * S), mat="ROE_Armor", seg=10)
        # tail
        for i in range(5):
            t = i / 4
            sphere((0.03 - 0.012 * t) * S, loc=(0, (0.28 + 0.03 * t) * S, (0.37 - 0.15 * t) * S), mat=mane, seg=8, rings=6)
        # saddle
        lathe([(0.0, 0.43 * S), (0.07 * S, 0.43 * S), (0.09 * S, 0.42 * S), (0.1 * S, 0.4 * S)], seg=16, loc=(0, 0.03 * S, 0), mat=tack, scale=(1, 1.3, 1))
        box((0.06 * S, 0.03 * S, 0.05 * S), loc=(0, -0.06 * S, 0.45 * S), mat=tack, bevel=0.01)
        if barding:
            # caparison: draped cloth over the body, with trim
            prof = [(0.125 * S, 0.17 * S), (0.122 * S, 0.24 * S), (0.115 * S, 0.33 * S), (0.1 * S, 0.43 * S)]
            prof2 = [(r - 0.008, z) for r, z in reversed(prof)]
            lathe(prof + prof2, seg=20, loc=(0, 0.03 * S, 0), mat=barding, closed=True, scale=(1, 2.55, 1))
            torus(0.125 * S, 0.008 * S, loc=(0, 0.03 * S, 0.17 * S), mat="ROE_Trim", seg=24, seg2=5, scale=(1, 2.55, 1))
            for sx in (-1, 1):
                sphere(0.03 * S, loc=(sx * 0.125 * S, 0.03 * S, 0.3 * S), mat="ROE_Trim", seg=10, rings=6, scale=(0.4, 1, 1))
        if armored:
            ellipsoid((0, -0.15 * S, 0.37 * S), (0.11 * S, 0.08 * S, 0.1 * S), mat="ROE_Armor", seg=14, rings=8)
    with fig.part("rig_head", pivot=(0, -0.2 * S, 0.4 * S)):
        limb((0, -0.17 * S, 0.38 * S), (0, -0.27 * S, 0.53 * S), 0.065 * S, 0.045 * S, mat=coat, seg=12)
        ellipsoid((0, -0.33 * S, 0.54 * S), (0.045 * S, 0.1 * S, 0.05 * S), rot=(0.55, 0, 0), mat=coat, seg=14, rings=8)
        ellipsoid((0, -0.4 * S, 0.5 * S), (0.038 * S, 0.04 * S, 0.035 * S), mat=coat, seg=10, rings=6)
        for sx in (-1, 1):
            cone(0.014 * S, 0.04 * S, loc=(sx * 0.025 * S, -0.27 * S, 0.585 * S), rot=(0.2, sx * 0.2, 0), mat=coat, seg=6)
            sphere(0.008 * S, loc=(sx * 0.038 * S, -0.34 * S, 0.56 * S), mat="M_Black", seg=6, rings=4)
        for i in range(6):
            t = i / 5
            ellipsoid((0, (-0.17 - 0.1 * t) * S + 0.02 * S, (0.43 + 0.13 * t) * S + 0.02 * S), (0.012 * S, 0.035 * S, 0.03 * S), mat=mane, seg=8, rings=6)
        torus(0.04 * S, 0.005 * S, loc=(0, -0.37 * S, 0.52 * S), rot=(1.0, 0, 0), mat=tack, seg=12, seg2=4, scale=(1, 1, 1))
        tube((0.04 * S, -0.37 * S, 0.52 * S), (0.05 * S, -0.12 * S, 0.46 * S), 0.003 * S, mat=tack, seg=4)
        tube((-0.04 * S, -0.37 * S, 0.52 * S), (-0.05 * S, -0.12 * S, 0.46 * S), 0.003 * S, mat=tack, seg=4)
        if armored or barding:
            # chanfron (head armor)
            ellipsoid((0, -0.34 * S, 0.56 * S), (0.05 * S, 0.09 * S, 0.035 * S), rot=(0.55, 0, 0), mat="ROE_Armor" if armored else barding, seg=12, rings=6)
            if armored:
                cone(0.01 * S, 0.06 * S, loc=(0, -0.33 * S, 0.6 * S), rot=(-0.6, 0, 0), mat="ROE_Trim", seg=6)
    return 0.43 * S


def quadruped(fig, kind="wolf", scale=1.0, armor=False):
    """Wolf, bear or boar facing -Y. Returns the saddle height."""
    S = scale
    spec = {
        "wolf": dict(mat="M_Wolf", body=(0.09, 0.22, 0.09), bz=0.27, leg=0.27, head=(0.055, 0.08, 0.055), hz=0.36, snout=0.07, ears=True),
        "bear": dict(mat="M_Bear", body=(0.15, 0.25, 0.14), bz=0.3, leg=0.25, head=(0.08, 0.08, 0.075), hz=0.36, snout=0.05, ears=True),
        "boar": dict(mat="M_Boar", body=(0.12, 0.2, 0.12), bz=0.24, leg=0.18, head=(0.075, 0.09, 0.07), hz=0.26, snout=0.06, ears=True),
    }[kind]
    m = spec["mat"]
    bx, by, bz_ = spec["body"]
    with fig.part("body"):
        ellipsoid((0, 0.03 * S, spec["bz"] * S), (bx * S, by * S, bz_ * S), mat=m, seg=20, rings=12)
        ellipsoid((0, -0.1 * S, (spec["bz"] + 0.02) * S), (bx * 1.05 * S, by * 0.5 * S, bz_ * 1.05 * S), mat=m, seg=16, rings=10)
        for sx in (-1, 1):
            for sy in (-1, 1):
                top = (sx * bx * 0.65 * S, sy * by * 0.62 * S + 0.02 * S, (spec["bz"] - 0.02) * S)
                foot = (sx * bx * 0.7 * S, sy * by * 0.65 * S, 0.03 * S)
                mid = ((top[0] + foot[0]) / 2, (top[1] + foot[1]) / 2 + (0.02 if sy > 0 else -0.01) * S, (top[2] + foot[2]) / 2)
                limb(top, mid, (0.04 if kind == "bear" else 0.03) * S, 0.026 * S, mat=m, seg=10)
                limb(mid, foot, 0.026 * S, 0.022 * S, mat=m, seg=8)
                ellipsoid((foot[0], foot[1] - 0.015 * S, 0.018 * S), (0.028 * S, 0.035 * S, 0.018 * S), mat=m if kind != "boar" else "M_Black", seg=8, rings=6)
                if kind == "bear":
                    for c in range(3):
                        cone(0.005 * S, 0.02 * S, loc=(foot[0] + (c - 1) * 0.012 * S, foot[1] - 0.045 * S, 0.012 * S), rot=(math.pi / 2, 0, 0), mat="M_Bone", seg=5)
        if kind == "wolf":
            for i in range(5):
                t = i / 4
                sphere((0.03 - 0.015 * t) * S, loc=(0, (0.24 + 0.08 * t) * S, (0.3 + 0.02 * math.sin(t * 3)) * S), mat=m, seg=8, rings=6)
            for i in range(6):
                cone(0.02 * S, 0.05 * S, loc=(0, (-0.12 + i * 0.05) * S, (spec["bz"] + bz_ - 0.01) * S), rot=(0.4, 0, 0), mat="M_Fur", seg=6)
        if kind == "boar":
            for i in range(7):
                cone(0.016 * S, 0.06 * S, loc=(0, (-0.12 + i * 0.045) * S, (spec["bz"] + bz_ - 0.01) * S), rot=(0.2, 0, 0), mat="M_Black", seg=5)
            sphere(0.02 * S, loc=(0, 0.22 * S, 0.27 * S), mat=m, seg=8, rings=6)
        if kind == "bear" and armor:
            ellipsoid((0, -0.02 * S, (spec["bz"] + 0.05) * S), (bx * 1.08 * S, by * 0.75 * S, bz_ * 0.9 * S), mat="ROE_Armor", seg=16, rings=8)
            for k in range(4):
                torus(bx * 1.04 * S, 0.008 * S, loc=(0, (-0.14 + k * 0.08) * S, (spec["bz"] + 0.03) * S), rot=(math.pi / 2, 0, 0), mat="ROE_Trim", seg=18, seg2=4, a0=0.1, a1=math.pi - 0.1)
            for k in range(5):
                cone(0.014 * S, 0.05 * S, loc=(0, (-0.16 + k * 0.07) * S, (spec["bz"] + bz_ + 0.02) * S), mat="ROE_Trim", seg=6)
    with fig.part("rig_head", pivot=(0, -0.18 * S, spec["hz"] * S)):
        hx, hy, hzr = spec["head"]
        hy0 = -(by * 0.85 + 0.05) * S
        ellipsoid((0, hy0, spec["hz"] * S), (hx * S, hy * S, hzr * S), mat=m, seg=14, rings=10)
        ellipsoid((0, hy0 - (hy + spec["snout"] * 0.6) * S, (spec["hz"] - 0.02) * S), (hx * 0.6 * S, spec["snout"] * S, hzr * 0.6 * S), mat=m, seg=12, rings=8)
        sphere(0.012 * S, loc=(0, hy0 - (hy + spec["snout"] * 1.5) * S, (spec["hz"] - 0.01) * S), mat="M_Black", seg=8, rings=6)
        for sx in (-1, 1):
            sphere(0.01 * S, loc=(sx * hx * 0.55 * S, hy0 - hy * 0.7 * S, (spec["hz"] + 0.025) * S), mat="M_Eye", seg=6, rings=4)
            if spec["ears"]:
                cone(0.018 * S, (0.05 if kind == "wolf" else 0.03) * S, loc=(sx * hx * 0.6 * S, hy0 + 0.01 * S, (spec["hz"] + hzr * 0.8) * S), rot=(0.2, sx * 0.3, 0), mat=m, seg=6)
            if kind == "boar":
                pts = [(sx * 0.03 * S, hy0 - 0.13 * S, (spec["hz"] - 0.04) * S), (sx * 0.05 * S, hy0 - 0.17 * S, (spec["hz"] - 0.0) * S), (sx * 0.045 * S, hy0 - 0.18 * S, (spec["hz"] + 0.04) * S)]
                tube(pts[0], pts[1], 0.012 * S, r2=0.009 * S, mat="M_Tusk", seg=6)
                tube(pts[1], pts[2], 0.009 * S, r2=0.002 * S, mat="M_Tusk", seg=6)
            if kind == "wolf":
                for k in range(3):
                    cone(0.004 * S, 0.018 * S, loc=(sx * 0.012 * S + k * 0.0, hy0 - (hy + spec["snout"] * 1.2) * S, (spec["hz"] - 0.045) * S), rot=(math.pi, 0, 0), mat="M_White", seg=4)
        if kind == "bear" and armor:
            ellipsoid((0, hy0 - 0.01 * S, (spec["hz"] + 0.04) * S), (hx * 1.05 * S, hy * 0.9 * S, 0.035 * S), mat="ROE_Armor", seg=12, rings=6)
            cone(0.012 * S, 0.05 * S, loc=(0, hy0 - 0.03 * S, (spec["hz"] + 0.06) * S), rot=(-0.4, 0, 0), mat="ROE_Trim", seg=6)
    return (spec["bz"] + bz_ - 0.01) * S


def wing(side, length=0.42, kind="feather", mat="M_Feather", root=(0, 0, 0)):
    """A spread wing on +X (side 1) or -X (side -1), root at origin, sweeping up and out."""
    s = side
    if kind == "feather":
        bone = [(0, 0, 0), (s * length * 0.35, 0.02, length * 0.25), (s * length * 0.7, 0.05, length * 0.35), (s * length, 0.1, length * 0.3)]
        for i in range(3):
            limb(bone[i], bone[i + 1], 0.022 - i * 0.005, 0.017 - i * 0.005, mat=mat, seg=8)
        for k in range(9):
            t = k / 8
            p = (s * length * (0.15 + 0.85 * t), 0.03 + 0.07 * t, length * (0.22 + 0.15 * math.sin(t * 2.6)))
            fl = length * (0.42 - 0.18 * t)
            flat([(-0.022, 0), (0.022, 0), (0.012, -fl), (0, -fl - 0.03), (-0.012, -fl)], 0.006, loc=p, rot=(0.15, s * (0.25 + 0.5 * t), 0), mat=mat)
    elif kind == "membrane":
        b = [(0, 0, 0), (s * length * 0.4, 0.05, length * 0.35), (s * length * 0.75, 0.1, length * 0.5), (s * length, 0.18, length * 0.42)]
        for i in range(3):
            limb(b[i], b[i + 1], 0.024 - i * 0.006, 0.018 - i * 0.006, mat="M_Dragon", seg=8)
        fingers = [(s * length * 0.55, 0.15, -length * 0.05), (s * length * 0.8, 0.22, 0.0), (s * length * 0.98, 0.3, length * 0.1)]
        for f in fingers:
            tube(b[2], f, 0.007, mat="M_Dragon", seg=6)
        pts3 = [b[0], b[1], b[2], b[3], fingers[2], fingers[1], fingers[0], (s * length * 0.2, 0.12, -length * 0.02)]
        # membrane as a triangle fan
        bm = _new_bm()  # noqa: F821
        vs = [bm.verts.new(p) for p in pts3]
        c = bm.verts.new((s * length * 0.55, 0.12, length * 0.2))
        for i in range(len(vs)):
            try:
                bm.faces.new([c, vs[i], vs[(i + 1) % len(vs)]])
            except ValueError:
                pass
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])  # noqa: F821
        dup = bmesh.ops.duplicate(bm, geom=bm.faces[:] + bm.verts[:] + bm.edges[:])  # noqa: F821
        dv = [g for g in dup["geom"] if isinstance(g, bmesh.types.BMVert)]  # noqa: F821
        bmesh.ops.translate(bm, vec=Vector((0, 0.004, 0)), verts=dv)  # noqa: F821
        bmesh.ops.reverse_faces(bm, faces=[g for g in dup["geom"] if isinstance(g, bmesh.types.BMFace)])  # noqa: F821
        _emit(bm, mat, None)  # noqa: F821
    elif kind == "fire":
        bone = [(0, 0, 0), (s * length * 0.4, 0.02, length * 0.3), (s * length * 0.8, 0.06, length * 0.38), (s * length, 0.1, length * 0.32)]
        for i in range(3):
            limb(bone[i], bone[i + 1], 0.02 - i * 0.004, 0.016 - i * 0.004, mat="M_Gold", seg=8)
        for k in range(10):
            t = k / 9
            p = (s * length * (0.12 + 0.88 * t), 0.03 + 0.07 * t, length * (0.24 + 0.14 * math.sin(t * 2.6)))
            fl = length * (0.45 - 0.2 * t)
            flat([(-0.02, 0), (0.02, 0), (0.014, -fl * 0.7), (0, -fl - 0.04), (-0.014, -fl * 0.7)], 0.006, loc=p,
                 rot=(0.15, s * (0.25 + 0.5 * t), 0), mat="M_Fire" if k % 2 else "M_Gold")


def flight_stand(height=0.3, kind="rock"):
    """A stand that lifts a flying model off its base (miniature style)."""
    if kind == "rock":
        for i in range(4):
            a = i * 1.7
            ellipsoid((math.cos(a) * 0.04, math.sin(a) * 0.04, 0.03), (0.06, 0.05, 0.04), rot=(0.3, 0.2, a), mat="M_Stone", seg=8, rings=6)
        cone(0.035, height, loc=(0, 0, 0.03), mat="M_Stone", seg=8, r2=0.02)
    else:
        cyl(0.012, height, loc=(0, 0, height / 2), mat="M_Ice", seg=8)

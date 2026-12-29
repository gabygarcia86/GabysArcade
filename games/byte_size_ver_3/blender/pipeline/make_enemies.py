"""The 22 enemies: bugs, viruses, junk mail, glitches and malware. Clips: idle, move, attack, hurt, die."""
import math
from bskit import S, wave, bounce, squash, spin

DARK, BLACK, WHITE = S("#20263c", 0.45), S("#0d1120", 0.3), S("#fafbff", 0.18)
STEEL, GOLD = S("#c4cede", 0.25, 1, tex="metal"), S("#ffc648", 0.24, 1, tex="metal")
TOOTH, TONGUE, PUPIL = S("#fff8e6", 0.35), S("#ff6d8a", 0.45), S("#0a0d18", 0.1)
glow = lambda c: S(c, 0.3, 0, 1)
TAU = 2 * math.pi


def eye(k, at, r, bone, iris="#ff3355", look=(0, 0), brow=None, lid=0, col=WHITE):
    x, y, z = at
    k.ball(col, r, at, bone=bone, sub=2)
    k.ball(S(iris, 0.15, 0, 0.6), (r * 0.6, r * 0.3, r * 0.6), (x + look[0] * r, y - r * 0.8, z + look[1] * r), bone=bone, sub=2)
    k.ball(PUPIL, (r * 0.34, r * 0.2, r * 0.36), (x + look[0] * r, y - r * 1.02, z + look[1] * r), bone=bone, sub=2)
    k.ball(glow("#ffffff"), r * 0.13, (x + look[0] * r + r * 0.18, y - r * 1.17, z + look[1] * r + r * 0.2), bone=bone, sub=1)
    if brow:
        k.box(brow[0], (r * 1.9, r * 0.7, r * 0.5), (x, y - r * 0.55, z + r * 0.86), (0, brow[1] * (-1 if x > 0 else 1), 0), r * 0.2, bone=bone)


def eyes(k, x, y, z, r, bone, iris="#ff3355", brow=None, look=(0, 0)):
    for s in (1, -1):
        eye(k, (x * s, y, z), r, bone, iris, (look[0] * s, look[1]), brow)


def grin(k, w, y, z, bone, teeth=6, h=0.05, curve=0.03):
    k.ball(BLACK, (w, 0.05, h), (0, y, z), bone=bone, sub=2)
    for i in range(teeth):
        t = (i + 0.5) / teeth * 2 - 1
        k.cyl(TOOTH, w / teeth * 0.8, h * 1.1, (t * w * 0.82, y - 0.042 + abs(t) * 0.02, z + h * 0.45 - (1 - t * t) * curve * 0.3), (180, 0, 0), 0.002, 6, 0, bone)


def common(k, body="body", idle=None, move=None, attack=None, die=None, hop=0.05, lead=0.6, fly=False, extra=None):
    """Clips every enemy shares. The dictionaries add to or replace the body's own motion."""
    e = extra or {}
    k.clip("idle", 1.2, {body: {"l": wave(0.05 if fly else 0.012, "z"), "s": squash(0.03 if fly else 0.045)}, **e.get("all", {}), **(idle or {})})
    k.clip("move", lead, {body: {"l": bounce(hop, 2), "r": wave(5, "y")}, **e.get("all", {}), **(move or {})})
    k.clip("attack", 0.8, attack or {body: {"l": [(0, 0, 0, 0), (0.3, 0, 0.12, 0), (0.42, 0, -0.3, 0.05), (0.8, 0, 0, 0)], "r": [(0, 0, 0, 0), (0.3, -22, 0, 0), (0.42, 24, 0, 0), (0.8, 0, 0, 0)], "s": [(0, 1), (0.3, 0.9), (0.42, 1.12), (0.8, 1)]}, **e.get("all", {})}, False)
    k.clip("hurt", 0.3334, {body: {"l": [(0, 0, 0, 0), (0.07, 0, 0.14, 0.05), (0.3334, 0, 0, 0)], "r": [(0, 0, 0, 0), (0.07, -26, 14, 0), (0.18, 10, -8, 0), (0.3334, 0, 0, 0)], "s": [(0, 1, 1, 1), (0.07, 1.2, 1.2, 0.72), (0.2, 0.92, 0.92, 1.12), (0.3334, 1, 1, 1)]}}, False)
    k.clip("die", 0.8, die or {body: {"l": [(0, 0, 0, 0), (0.2, 0, 0.2, 0.55), (0.5, 0, 0.36, 0.1), (0.8, 0, 0.38, 0.02)], "r": [(0, 0, 0, 0), (0.25, -120, 30, 40), (0.5, -180, 0, 60), (0.8, -180, 0, 60)], "s": [(0, 1), (0.1, 1.25), (0.5, 0.9), (0.8, 0.05)]}}, False)


def legs(k, n, body_r, z, col, tip, reach=0.24, bone="body", thick=0.028, lift=0.12):
    """n legs per side, each on its own bone. Returns their walking motion (tripod gait) and scuttle."""
    m, walk, fuss = {}, {}, {}
    for s, sx in (("L", 1), ("R", -1)):
        for i in range(n):
            y = (i - (n - 1) / 2) * body_r * 1.15 / max(1, n - 1) * 1.6
            b = f"leg{i}{s}"
            k.bone(b, (body_r * 0.72 * sx, y, z), bone)
            x0, x1, x2 = body_r * 0.66, body_r + reach * 0.45, body_r + reach
            k.tube(col, [(x0 * sx, y, z), (x1 * sx, y * 1.15, z + lift), (x2 * sx, y * 1.35, 0.03)], [thick, thick * 1.05, thick * 0.55], 7, b, sub=3)
            k.ball(tip, thick * 1.35, (x1 * sx, y * 1.15, z + lift), bone=b, sub=1)
            k.ball(tip, thick * 0.95, (x2 * sx, y * 1.35, 0.03), bone=b, sub=1)
            ph = 0.5 * ((i + (sx > 0)) % 2)
            walk[b] = {"r": lambda t, p=ph, q=sx: (0, -q * 16 * max(0, math.cos(TAU * (t + p))), q * 22 * math.sin(TAU * (t + p)))}
            fuss[b] = {"r": lambda t, p=ph, q=sx: (0, -q * 3 * max(0, math.sin(TAU * (t * 2 + p))), 0)}
    return walk, fuss


def base(k, z=0.3):
    k.bone("root", (0, 0, 0))
    k.bone("body", (0, 0, z), "root")


def feelers(k, x, y, z, col, tip, bone, h=0.24, out=0.12):
    for s in (1, -1):
        k.tube(col, [(x * s, y, z), ((x + out * 0.4) * s, y - 0.06, z + h * 0.7), ((x + out) * s, y - 0.16, z + h)], [0.018, 0.013, 0.01], 6, bone)
        k.ball(tip, 0.032, ((x + out) * s, y - 0.16, z + h), bone=bone, sub=1)


def bug_crawler(k):
    base(k, 0.26)
    red, wing = S("#ff5a3c", 0.22), S("#c92f2f", 0.18)
    k.ball(DARK, (0.3, 0.36, 0.2), (0, 0.03, 0.28), bone="body")
    k.ball(red, (0.31, 0.36, 0.25), (0, 0.06, 0.31), bone="body")
    k.box(BLACK, (0.016, 0.6, 0.02), (0, 0.08, 0.553), r=0.006, seg=1, bone="body")
    for x, y in ((0.15, -0.05), (0.18, 0.16), (0.1, 0.3)):
        for s in (1, -1):
            k.cyl(glow("#7af0ff"), 0.042, 0.02, (x * s, y, 0.31 + 0.25 * math.sqrt(max(0, 1 - (x / 0.31) ** 2 - ((y - 0.06) / 0.36) ** 2)) + 0.002), (math.degrees(-(y - 0.06) * 1.5), math.degrees(x * s * 2.4), 0), n=12, bev=0.004, bone="body")
    k.ball(DARK, (0.2, 0.15, 0.15), (0, -0.3, 0.3), bone="body")
    eyes(k, 0.095, -0.4, 0.36, 0.075, "body", "#ffcf3a", (DARK, 22))
    grin(k, 0.09, -0.43, 0.24, "body", 5, 0.034)
    feelers(k, 0.08, -0.36, 0.42, DARK, glow("#7af0ff"), "body")
    w, f = legs(k, 3, 0.3, 0.24, DARK, STEEL)
    common(k, idle=f, move=w, hop=0.025, lead=0.4)


def bug_flyer(k):
    base(k, 0.4)
    y = S("#ffd23c", 0.25)
    k.ball(DARK, (0.17, 0.18, 0.17), (0, -0.14, 0.42), bone="body")
    k.ball(y, (0.2, 0.2, 0.19), (0, 0.1, 0.42), bone="body")
    for i, (yy, r) in enumerate(((0.03, 0.196), (0.15, 0.194), (0.25, 0.142))):
        k.ring(BLACK, r, 0.022, (0, yy, 0.42), (90, 0, 0), 22, 6, "body")
    k.cyl(STEEL, 0.05, 0.18, (0, 0.36, 0.4), (-90, 0, 0), 0.004, 10, 0, "body")
    eyes(k, 0.085, -0.26, 0.47, 0.08, "body", "#ff3355", (DARK, 24))
    grin(k, 0.075, -0.3, 0.35, "body", 4, 0.03)
    feelers(k, 0.05, -0.2, 0.55, DARK, glow("#ff7a3c"), "body", 0.18)
    flap = {}
    for s, sx in (("L", 1), ("R", -1)):
        for i, (yy, L) in enumerate(((-0.02, 0.42), (0.1, 0.3))):
            b = f"wing{i}{s}"
            k.bone(b, (0.1 * sx, yy, 0.56), "body")
            k.plate(S("#9fe8ff", 0.1, 0, 0.45), [(0, 0), (L * 0.5 * sx, 0.1), (L * sx, 0.06), (L * 0.96 * sx, -0.04), (L * 0.4 * sx, -0.06)][::sx], 0.014, (0.1 * sx, yy, 0.57), (74, 0, 0), 0.004, b, 1)
            flap[b] = {"r": lambda t, q=sx, p=i * 0.25: (0, -q * (18 + 38 * math.sin(TAU * (t * 6 + p))), 0)}
    for i in range(3):
        for s in (1, -1):
            k.tube(DARK, [(0.08 * s, -0.1 + i * 0.09, 0.3), (0.13 * s, -0.1 + i * 0.09, 0.22), (0.1 * s, -0.08 + i * 0.09, 0.15)], 0.014, 6, "body")
    common(k, fly=True, extra={"all": flap}, hop=0.04, attack={"body": {"r": [(0, 0, 0, 0), (0.3, 40, 0, 0), (0.45, -62, 0, 0), (0.8, 0, 0, 0)], "l": [(0, 0, 0, 0), (0.3, 0, 0.2, 0.2), (0.45, 0, -0.35, -0.1), (0.8, 0, 0, 0)]}, **flap})


def bug_bomb(k):
    base(k, 0.36)
    k.ball(S("#2a3150", 0.28), 0.27, (0, 0, 0.4), bone="body", sub=4)
    k.ring(S("#ffb42e", 0.35), 0.262, 0.03, (0, 0, 0.4), (0, 0, 0), 28, 8, "body")
    for i in range(8):
        a = i * TAU / 8
        k.ball(GOLD, 0.026, (0.282 * math.cos(a), 0.282 * math.sin(a), 0.4), bone="body", sub=1)
    k.cyl(STEEL, 0.09, 0.06, (0, 0, 0.68), n=16, bone="body")
    k.bone("fuse", (0, 0, 0.7), "body")
    k.tube(S("#d8b98a", 0.8, tex="weave"), [(0, 0, 0.7), (0.03, 0, 0.8), (0.1, 0.02, 0.86)], 0.022, 8, "fuse")
    k.ball(glow("#ffdd55"), 0.05, (0.115, 0.02, 0.875), bone="fuse", sub=1)
    eyes(k, 0.1, -0.225, 0.47, 0.078, "body", "#ff8a1f", (S("#ffb42e", 0.35), 16))
    grin(k, 0.09, -0.245, 0.32, "body", 5, 0.036)
    w, f = legs(k, 2, 0.24, 0.3, DARK, GOLD, 0.16, thick=0.032, lift=0.06)
    common(k, idle=f, move={**w, "fuse": {"r": wave(20, "x", 0, 0, 2)}}, hop=0.05, lead=0.4,
           attack={"body": {"s": lambda t: (1 + 0.34 * t * abs(math.sin(TAU * 3 * t)),) * 3, "r": wave(8, "y", 0, 0, 5)}, "fuse": {"s": lambda t: (1 + t * 2,) * 3}})


def bug_armored(k):
    base(k, 0.32)
    plate, hot = S("#7f8fb4", 0.24, 0.9, tex="metal"), glow("#ff9a2e")
    k.ball(DARK, (0.36, 0.42, 0.2), (0, 0, 0.32), bone="body")
    for i, (y, w, h) in enumerate(((0.34, 0.3, 0.26), (0.16, 0.42, 0.34), (-0.04, 0.44, 0.36), (-0.22, 0.38, 0.32))):
        k.lathe(plate, [(w, 0), (w * 0.98, 0.08), (w * 0.72, h * 0.8), (w * 0.3, h), (0.02, h * 1.02)], (0, y, 0.3), (-14 + i * 6, 0, 0), 20, "body")
        k.ring(GOLD, w, 0.014, (0, y, 0.31), (-14 + i * 6, 0, 0), 24, 6, "body")
    for x in (0.16, 0, -0.16):
        k.box(hot, (0.05, 0.16, 0.03), (x, 0.06, 0.66 - abs(x) * 0.4), (0, x * 90, 0), 0.01, 1, "body")
    k.bone("head", (0, -0.36, 0.32), "body")
    k.box(plate, (0.3, 0.22, 0.24), (0, -0.44, 0.33), r=0.06, seg=3, bone="head")
    k.cyl(STEEL, 0.065, 0.3, (0, -0.6, 0.47), (62, 0, 0), 0.005, 12, 0, "head")
    eyes(k, 0.09, -0.545, 0.37, 0.05, "head", "#ff9a2e", (DARK, 26))
    for s in (1, -1):
        k.tube(DARK, [(0.09 * s, -0.54, 0.24), (0.14 * s, -0.66, 0.2), (0.05 * s, -0.75, 0.18)], [0.034, 0.03, 0.008], 7, "head")
    w, f = legs(k, 3, 0.4, 0.28, DARK, GOLD, 0.2, thick=0.04, lift=0.08)
    common(k, idle={**f, "head": {"r": wave(6, "z")}}, move=w, hop=0.02, lead=0.5, attack={"body": {"l": [(0, 0, 0, 0), (0.35, 0, 0.2, -0.04), (0.5, 0, -0.4, 0), (0.8, 0, 0, 0)]}, "head": {"r": [(0, 0, 0, 0), (0.35, 26, 0, 0), (0.5, -44, 0, 0), (0.8, 0, 0, 0)]}, **w})


def bug_giant(k):
    """A mechanical stag beetle, twice Byte's size."""
    base(k, 0.7)
    shell, g = S("#3a4fc4", 0.2, 0.5), glow("#4dffdc")
    k.ball(DARK, (0.62, 0.78, 0.36), (0, 0.1, 0.72), bone="body")
    k.ball(shell, (0.66, 0.78, 0.48), (0, 0.2, 0.76), bone="body", sub=4)
    k.box(g, (0.03, 1.2, 0.03), (0, 0.24, 1.232), r=0.01, seg=1, bone="body")
    for i in range(3):
        for s in (1, -1):
            k.box(g, (0.28, 0.04, 0.03), (0.3 * s, 0.0 + i * 0.24, 1.17 - i * 0.02), (0, 24 * s, 18 * s), 0.01, 1, "body")
            k.cyl(STEEL, 0.05, 0.3, (0.3 * s, 0.7, 0.98 + i * 0.001), (-50, 0, 0), n=10, bone="body") if i == 0 else None
    k.cyl(GOLD, 0.16, 0.08, (0, 0.42, 1.23), (-8, 0, 0), n=18, bone="body")
    k.bone("head", (0, -0.6, 0.74), "body")
    k.box(shell, (0.62, 0.42, 0.4), (0, -0.72, 0.74), r=0.13, seg=3, bone="head")
    eyes(k, 0.2, -0.9, 0.84, 0.12, "head", "#4dffdc", (DARK, 24))
    grin(k, 0.2, -0.915, 0.62, "head", 8, 0.07)
    jaw = {}
    for s, sx in (("L", 1), ("R", -1)):
        k.bone("jaw" + s, (0.24 * sx, -0.86, 0.68), "head")
        k.tube(STEEL, [(0.24 * sx, -0.86, 0.68), (0.46 * sx, -1.12, 0.74), (0.34 * sx, -1.42, 0.8), (0.1 * sx, -1.5, 0.82)], [0.09, 0.085, 0.06, 0.01], 9, "jaw" + s, sub=5)
        k.cyl(STEEL, 0.045, 0.18, (0.3 * sx, -1.22, 0.78), (0, -80 * sx, 0), 0.004, 8, 0, "jaw" + s)
        jaw["jaw" + s] = [(0, 0, 0, 0), (0.35, 0, 0, 34 * sx), (0.5, 0, 0, -14 * sx), (0.8, 0, 0, 0)]
    w, f = legs(k, 3, 0.68, 0.62, DARK, GOLD, 0.42, thick=0.075, lift=0.22)
    common(k, idle={**f, "jawL": {"r": wave(8, "z")}, "jawR": {"r": wave(-8, "z")}}, move=w, hop=0.03, lead=0.9, attack={"body": {"l": [(0, 0, 0, 0), (0.35, 0, 0.3, 0), (0.5, 0, -0.5, 0), (0.8, 0, 0, 0)]}, "jawL": {"r": jaw["jawL"]}, "jawR": {"r": jaw["jawR"]}})
    return dict(reach=0.9)


def bug_glitch(k):
    base(k, 0.24)
    for i, (c, d) in enumerate((("#ff2ea6", -0.035), ("#2ef0ff", 0.035))):  # misprinted colors
        k.ball(S(c, 0.2, 0, 0.7), (0.2, 0.33, 0.12), (d, 0.04, 0.27 - i * 0.02), bone="body", sub=2)
    k.ball(S("#1b1030", 0.12), (0.2, 0.34, 0.15), (0, 0.04, 0.27), bone="body")
    for i, (x, y, z, c) in enumerate(((0.12, 0.2, 0.42, "#ff2ea6"), (-0.14, 0.05, 0.44, "#2ef0ff"), (0.02, 0.36, 0.4, "#b8ff3c"), (-0.05, -0.12, 0.45, "#ff2ea6"))):
        k.bone(f"bit{i}", (x, y, z), "body")
        k.box(glow(c), (0.07, 0.07, 0.07), (x, y, z), r=0.008, seg=1, bone=f"bit{i}")
    eyes(k, 0.08, -0.29, 0.34, 0.07, "body", "#b8ff3c")
    w, f = legs(k, 3, 0.2, 0.22, S("#1b1030", 0.2), glow("#2ef0ff"), 0.24, thick=0.02, lift=0.15)
    bits = {f"bit{i}": {"l": (lambda t, i=i: (0.06 * (math.floor(t * 8 + i * 3) % 3 - 1), 0.05 * (math.floor(t * 8 + i) % 3 - 1), 0.05 * (math.floor(t * 8 + i * 2) % 3)))} for i in range(4)}
    common(k, idle=f, move=w, hop=0.03, lead=0.2667, extra={"all": bits})


def virus(k, r, col, spike, tip, n=18, z=0.5, bone="body", ln=0.16, sub=4, skip=0.45):
    k.ball(col, r, (0, 0, z), bone=bone, sub=sub)
    for i in range(n):
        u = 1 - 2 * (i + 0.5) / n
        a = i * 2.399963
        q = math.sqrt(1 - u * u)
        d = (q * math.cos(a), q * math.sin(a), u)
        if d[1] < -skip and abs(d[2]) < 0.75:
            continue  # leaves room for the face
        p0, p1 = [tuple((0, 0, z)[j] + d[j] * r * f for j in range(3)) for f in (0.92, 1 + ln / r)]
        k.tube(spike, [p0, p1], [r * 0.15, r * 0.075], 7, bone, sub=1)
        k.ball(tip, r * 0.13, p1, bone=bone, sub=1)


def virus_basic(k):
    base(k, 0.42)
    red = S("#ff3348", 0.3)
    virus(k, 0.29, red, S("#d11f3c", 0.35), S("#ff8a5a", 0.3), 18, 0.45)
    for x, y, zz, rr in ((0.16, 0.18, 0.6, 0.07), (-0.2, 0.05, 0.62, 0.05), (-0.1, 0.24, 0.4, 0.06)):
        k.ball(S("#b01232", 0.4), rr, (x, y, zz), bone="body", sub=2)
    eyes(k, 0.105, -0.245, 0.53, 0.088, "body", "#ffd23c", (S("#d11f3c", 0.35), 24))
    grin(k, 0.12, -0.262, 0.36, "body", 6, 0.05)
    step = {}
    for s, sx in (("L", 1), ("R", -1)):
        k.bone("foot" + s, (0.12 * sx, 0, 0.16), "root")
        k.ball(S("#d11f3c", 0.35), (0.09, 0.13, 0.065), (0.12 * sx, -0.03, 0.065), bone="foot" + s, sub=2)
        step["foot" + s] = {"l": lambda t, p=(sx > 0) * 0.5: (0, 0.13 * math.cos(TAU * (t + p)), 0.1 * max(0, math.sin(TAU * (t + p))))}
    common(k, move=step, hop=0.06, lead=0.5)


def virus_float(k):
    base(k, 0.5)
    pu = S("#a14dff", 0.2)
    virus(k, 0.25, pu, S("#7a2ee0", 0.3), glow("#ff7af0"), 16, 0.56)
    k.cyl(DARK, 0.17, 0.05, (0, 0, 0.31), n=18, bone="body")
    k.bone("rotor", (0, 0, 0.92), "body")
    k.cyl(STEEL, 0.02, 0.12, (0, 0, 0.87), n=8, bone="body")
    for a in (0, 120, 240):
        k.box(S("#ff7af0", 0.25), (0.34, 0.07, 0.016), (0.17 * math.cos(math.radians(a)), 0.17 * math.sin(math.radians(a)), 0.93), (10, 0, a), 0.006, 1, "rotor")
    k.ball(STEEL, 0.035, (0, 0, 0.94), bone="rotor", sub=1)
    eye(k, (0, -0.2, 0.58), 0.13, "body", "#ff7af0", brow=(S("#7a2ee0", 0.3), 0))
    grin(k, 0.08, -0.232, 0.42, "body", 4, 0.03)
    common(k, fly=True, hop=0.05, extra={"all": {"rotor": {"r": spin("z", 2)}}}, attack={"body": {"r": [(0, 0, 0, 0), (0.35, -20, 0, 0), (0.45, 16, 0, 0), (0.8, 0, 0, 0)], "s": [(0, 1), (0.35, 1.2), (0.45, 0.85), (0.8, 1)]}, "rotor": {"r": spin("z", 5)}})


def virus_armored(k):
    base(k, 0.5)
    virus(k, 0.3, S("#ff8a2e", 0.3), STEEL, GOLD, 14, 0.52, skip=0.3)
    k.lathe(S("#5a6a94", 0.22, 0.9, tex="metal"), [(0.35, 0.02), (0.355, 0.1), (0.3, 0.24), (0.16, 0.345), (0.02, 0.37)], (0, 0.02, 0.5), (-12, 0, 0), 22, "body")
    k.ring(GOLD, 0.35, 0.02, (0, 0.02, 0.53), (-12, 0, 0), 26, 6, "body")
    k.box(S("#5a6a94", 0.22, 0.9, tex="metal"), (0.08, 0.1, 0.24), (0, -0.315, 0.55), (12, 0, 0), 0.02, bone="body")
    eyes(k, 0.12, -0.265, 0.5, 0.075, "body", "#ff3355", (DARK, 26))
    grin(k, 0.13, -0.27, 0.35, "body", 6, 0.046)
    k.bone("shield", (0, -0.42, 0.42), "body")
    k.plate(S("#46568a", 0.25, 0.8, tex="metal"), [(-0.22, 0.2), (0.22, 0.2), (0.22, -0.04), (0, -0.26), (-0.22, -0.04)], 0.05, (0.3, -0.36, 0.34), (0, 0, 28), 0.02, "shield")
    k.ball(glow("#ff8a2e"), (0.07, 0.03, 0.07), (0.325, -0.4, 0.36), bone="shield", sub=2)
    step = {}
    for s, sx in (("L", 1), ("R", -1)):
        k.bone("foot" + s, (0.14 * sx, 0, 0.16), "root")
        k.box(S("#5a6a94", 0.22, 0.9, tex="metal"), (0.17, 0.25, 0.14), (0.14 * sx, -0.03, 0.07), r=0.04, bone="foot" + s)
        step["foot" + s] = {"l": lambda t, p=(sx > 0) * 0.5: (0, 0.12 * math.cos(TAU * (t + p)), 0.09 * max(0, math.sin(TAU * (t + p))))}
    common(k, move=step, hop=0.04, lead=0.7, attack={"body": {"l": [(0, 0, 0, 0), (0.35, 0, 0.16, 0), (0.48, 0, -0.35, 0.05), (0.8, 0, 0, 0)]}, "shield": {"l": [(0, 0, 0, 0), (0.35, 0, 0.05, 0.1), (0.48, -0.2, -0.25, 0.05), (0.8, 0, 0, 0)]}})


def virus_split(k):
    base(k, 0.45)
    g = S("#58e04a", 0.18)
    for x in (0.15, -0.15):
        k.ball(g, 0.27, (x, 0, 0.44), bone="body")
        k.ball(S("#d8ff7a", 0.15, 0, 0.5), 0.1, (x, 0.06, 0.56), bone="body", sub=2)
    k.ring(glow("#eaff5a"), 0.215, 0.016, (0, 0, 0.44), (0, 90, 0), 24, 6, "body")
    for i, a in enumerate((20, 65, 115, 160, 250, 290)):
        r = math.radians(a)
        k.tube(S("#2fae3a", 0.3), [(0.36 * math.cos(r), 0.06, 0.44 + 0.22 * math.sin(r)), (0.5 * math.cos(r), 0.08, 0.44 + 0.38 * math.sin(r))], [0.045, 0.02], 7, "body", sub=1)
        k.ball(glow("#eaff5a"), 0.035, (0.5 * math.cos(r), 0.08, 0.44 + 0.38 * math.sin(r)), bone="body", sub=1)
    eyes(k, 0.17, -0.215, 0.5, 0.085, "body", "#ff5ad2", (S("#2fae3a", 0.3), 20))
    for s in (1, -1):
        k.ball(BLACK, (0.075, 0.03, 0.035), (0.17 * s, -0.25, 0.34), bone="body", sub=2)
        k.cyl(TOOTH, 0.02, 0.04, (0.17 * s, -0.277, 0.355), (180, 0, 0), 0.002, 6, 0, "body")
        k.ball(S("#2fae3a", 0.3), (0.12, 0.16, 0.08), (0.16 * s, -0.01, 0.13), bone="body", sub=2)
    common(k, hop=0.2, lead=0.6, move={"body": {"l": bounce(0.2, 1), "s": squash(0.12, 1, 0.75)}})


def virus_warp(k):
    base(k, 0.55)
    c = S("#241a5c", 0.15)
    virus(k, 0.26, c, S("#5a3cff", 0.2), glow("#6af0ff"), 16, 0.6)
    ring = {}
    for i, (r, tilt) in enumerate(((0.44, 20), (0.52, -28))):
        k.bone(f"ring{i}", (0, 0, 0.6), "body")
        k.ring(glow("#6af0ff" if i else "#b06aff"), r, 0.014, (0, 0, 0.6), (tilt, 12, 0), 36, 6, f"ring{i}")
        k.box(STEEL, (0.06, 0.06, 0.06), (r * math.cos(0.3), r * math.sin(0.3), 0.6 + 0.04 * (1 - 2 * i)), (0, 0, 20), 0.012, bone=f"ring{i}")
        ring[f"ring{i}"] = {"r": spin("z", 1 if i else -1)}
    eyes(k, 0.095, -0.215, 0.65, 0.08, "body", "#6af0ff", (S("#5a3cff", 0.2), 20))
    k.tube(glow("#6af0ff"), [(-0.09, -0.24, 0.5), (-0.03, -0.262, 0.475), (0.03, -0.262, 0.495), (0.1, -0.24, 0.52)], 0.011, 6, "body")
    common(k, fly=True, extra={"all": ring}, hop=0.03, attack={"body": {"s": [(0, 1, 1, 1), (0.3, 0.2, 0.2, 2.2), (0.4, 0.2, 0.2, 2.2), (0.55, 1.2, 1.2, 0.8), (0.8, 1, 1, 1)]}, **ring})


def virus_giant(k):
    base(k, 1.1)
    virus(k, 0.85, S("#e0264a", 0.28), S("#a0143c", 0.34), S("#ffb03c", 0.25, 0, 0.5), 30, 1.15, ln=0.34, skip=0.5)
    for i in range(9):
        a, b = i * 2.4, 0.5 + (i % 3) * 0.5
        k.ball(S("#8f1038", 0.45), 0.13 + 0.03 * (i % 3), (0.78 * math.cos(a) * math.sin(b), 0.2 + 0.6 * abs(math.sin(a)) * math.sin(b), 1.15 + 0.78 * math.cos(b)), bone="body", sub=2)
    eyes(k, 0.3, -0.72, 1.4, 0.25, "body", "#ffd23c", (S("#a0143c", 0.34), 24))
    k.ball(BLACK, (0.46, 0.14, 0.24), (0, -0.74, 0.86), bone="body")
    k.ball(TONGUE, (0.24, 0.12, 0.09), (0, -0.79, 0.72), bone="body", sub=2)
    for i in range(7):
        t = (i + 0.5) / 7 * 2 - 1
        k.cyl(TOOTH, 0.075, 0.17, (t * 0.4, -0.85 + abs(t) * 0.09, 0.98 - abs(t) * 0.05), (180, 0, 0), 0.004, 8, 0, "body")
    step = {}
    for s, sx in (("L", 1), ("R", -1)):
        k.bone("foot" + s, (0.36 * sx, 0, 0.4), "root")
        k.ball(S("#a0143c", 0.34), (0.26, 0.36, 0.18), (0.36 * sx, -0.08, 0.18), bone="foot" + s)
        step["foot" + s] = {"l": lambda t, p=(sx > 0) * 0.5: (0, 0.3 * math.cos(TAU * (t + p)), 0.24 * max(0, math.sin(TAU * (t + p))))}
    common(k, move=step, hop=0.12, lead=0.9, attack={"body": {"l": [(0, 0, 0, 0), (0.35, 0, 0.2, 0.7), (0.5, 0, -0.2, -0.2), (0.8, 0, 0, 0)], "s": [(0, 1, 1, 1), (0.35, 0.9, 0.9, 1.15), (0.5, 1.2, 1.2, 0.75), (0.8, 1, 1, 1)]}})
    return dict(reach=1.0)


def mail_flyer(k):
    base(k, 0.45)
    paper = S("#fff1d2", 0.6)
    k.box(paper, (0.58, 0.09, 0.38), (0, 0, 0.45), r=0.028, bone="body")
    k.plate(S("#f0d9a8", 0.6), [(-0.28, 0.18), (0.28, 0.18), (0.02, -0.03), (-0.02, -0.03)], 0.03, (0, -0.052, 0.45), r=0.008, bone="body")
    for i in range(7):
        k.box(S("#ff4d5e" if i % 2 else "#3f7bff", 0.5), (0.06, 0.094, 0.026), ((i - 3) * 0.08, 0, 0.275), (0, 30, 0), 0.006, 1, "body")
    k.box(S("#38c172", 0.5), (0.09, 0.012, 0.1), (0.21, -0.052, 0.335), r=0.005, seg=1, bone="body")
    k.cyl(S("#ff3b4e", 0.3), 0.045, 0.03, (0, -0.07, 0.42), (90, 0, 0), n=14, bone="body")
    eyes(k, 0.12, -0.07, 0.54, 0.075, "body", "#ff3b4e", (S("#b98a4a", 0.6), 24))
    flap = {}
    for s, sx in (("L", 1), ("R", -1)):
        k.bone("wing" + s, (0.27 * sx, 0.02, 0.5), "body")
        for i in range(4):
            L = 0.4 - i * 0.07
            k.plate(WHITE, [(0, 0.03), (L * sx, 0.12 - i * 0.05), (L * 0.96 * sx, 0.05 - i * 0.05), (0, -0.05)][::sx], 0.022, (0.26 * sx, 0.02 + i * 0.012, 0.52 - i * 0.05), r=0.008, bone="wing" + s, seg=1)
        flap["wing" + s] = {"r": lambda t, q=sx: (0, -q * (10 + 42 * math.sin(TAU * t * 3)), 0)}
    common(k, fly=True, hop=0.05, extra={"all": flap}, attack={"body": {"r": [(0, 0, 0, 0), (0.3, -30, 0, 0), (0.44, 34, 0, 0), (0.8, 0, 0, 0)], "l": [(0, 0, 0, 0), (0.3, 0, 0.18, 0.1), (0.44, 0, -0.2, 0), (0.8, 0, 0, 0)]}, **flap})


def mail_spam(k):
    """A can of spam that spits letters."""
    base(k, 0.5)
    can = S("#3f6bff", 0.25, 0.4)
    k.cyl(can, 0.34, 0.56, (0, 0, 0.46), n=26, bev=0.03, bone="body")
    for z in (0.21, 0.71):
        k.ring(STEEL, 0.335, 0.028, (0, 0, z), (0, 0, 0), 28, 8, "body")
    k.cyl(S("#ffd23c", 0.35), 0.346, 0.2, (0, 0, 0.36), n=26, bev=0, bone="body")
    k.bone("lid", (0, 0.3, 0.76), "body")
    k.cyl(STEEL, 0.32, 0.03, (0, 0, 0.785), n=26, bone="lid")
    k.ring(STEEL, 0.07, 0.014, (0, -0.1, 0.81), (0, 0, 0), 16, 6, "lid")
    for i in range(5):
        a = i * 1.3
        k.box(S("#fff1d2", 0.6), (0.2, 0.02, 0.14), (0.12 * math.cos(a), 0.12 * math.sin(a), 0.78), (20 * math.cos(a), 24 * math.sin(a), i * 40), 0.006, 1, "body")
    eyes(k, 0.13, -0.31, 0.6, 0.09, "body", "#ff3b4e", (S("#2745b0", 0.3), 22))
    grin(k, 0.17, -0.335, 0.37, "body", 8, 0.06)
    step = {}
    for s, sx in (("L", 1), ("R", -1)):
        k.bone("foot" + s, (0.16 * sx, 0, 0.16), "root")
        k.ball(DARK, (0.11, 0.16, 0.08), (0.16 * sx, -0.04, 0.08), bone="foot" + s, sub=2)
        step["foot" + s] = {"l": lambda t, p=(sx > 0) * 0.5: (0, 0.12 * math.cos(TAU * (t + p)), 0.1 * max(0, math.sin(TAU * (t + p))))}
    common(k, move={**step, "lid": {"r": wave(-8, "x", 0, -8, 2)}}, hop=0.04, attack={"body": {"s": [(0, 1, 1, 1), (0.35, 1.12, 1.12, 0.8), (0.45, 0.9, 0.9, 1.2), (0.8, 1, 1, 1)]}, "lid": {"r": [(0, 0, 0, 0), (0.35, 0, 0, 0), (0.42, -100, 0, 0), (0.65, -90, 0, 0), (0.8, 0, 0, 0)]}})


def window(k, w, h, z, bar, bone="body", face="#e9eefc", d=0.1):
    k.box(S("#2b3350", 0.3), (w, d, h), (0, 0, z), r=0.035, seg=3, bone=bone)
    k.box(S(face, 0.35), (w - 0.06, d, h - 0.17), (0, -0.012, z - 0.055), r=0.014, bone=bone)
    k.box(bar, (w - 0.06, d, 0.085), (0, -0.014, z + h / 2 - 0.075), r=0.012, bone=bone)
    k.box(glow("#ff4d5e"), (0.055, d, 0.05), (w / 2 - 0.075, -0.022, z + h / 2 - 0.075), r=0.012, bone=bone)
    k.box(glow("#ffd23c"), (0.055, d, 0.05), (w / 2 - 0.145, -0.022, z + h / 2 - 0.075), r=0.012, bone=bone)


def popup(k):
    """A notification that won't go away."""
    base(k, 0.5)
    window(k, 0.78, 0.62, 0.55, S("#3f6bff", 0.3, 0, 0.3))
    eyes(k, 0.13, -0.07, 0.6, 0.085, "body", "#3f6bff", (DARK, 22))
    grin(k, 0.13, -0.065, 0.45, "body", 6, 0.04)
    k.bone("btn", (0, -0.08, 0.32), "body")
    k.box(S("#38d47a", 0.3, 0, 0.4), (0.3, 0.08, 0.09), (0, -0.06, 0.325), r=0.03, bone="btn")
    k.bone("bell", (0, 0, 0.88), "body")
    k.lathe(GOLD, [(0.12, 0), (0.1, 0.03), (0.085, 0.11), (0.05, 0.16), (0.015, 0.175)], (0, 0, 0.9), n=18, bone="bell")
    k.ball(GOLD, 0.03, (0, 0, 0.895), bone="bell", sub=1)
    step = {}
    for s, sx in (("L", 1), ("R", -1)):
        k.bone("foot" + s, (0.18 * sx, 0, 0.24), "root")
        k.tube(DARK, [(0.18 * sx, 0, 0.27), (0.18 * sx, 0, 0.1)], 0.026, 8, "foot" + s, sub=1)
        k.ball(S("#3f6bff", 0.3), (0.085, 0.13, 0.055), (0.18 * sx, -0.04, 0.055), bone="foot" + s, sub=2)
        step["foot" + s] = {"l": lambda t, p=(sx > 0) * 0.5: (0, 0.12 * math.cos(TAU * (t + p)), 0.09 * max(0, math.sin(TAU * (t + p))))}
        k.bone("hand" + s, (0.46 * sx, -0.06, 0.48), "body")
        k.ball(WHITE, 0.075, (0.47 * sx, -0.06, 0.48), bone="hand" + s, sub=2)
    ding = {"bell": {"r": wave(26, "y", 0, 0, 3)}}
    common(k, idle=ding, move=step, hop=0.05, attack={"body": {"s": [(0, 1, 1, 1), (0.3, 0.7, 1, 0.7), (0.42, 1.4, 1, 1.4), (0.8, 1, 1, 1)], "l": [(0, 0, 0, 0), (0.42, 0, -0.15, 0.1), (0.8, 0, 0, 0)]}, **ding})


def ad_walker(k):
    """A walking billboard: BUY NOW!"""
    base(k, 0.7)
    pink = S("#ff4fa0", 0.3)
    k.box(DARK, (1.02, 0.12, 0.66), (0, 0, 0.92), r=0.04, seg=3, bone="body")
    k.box(pink, (0.92, 0.12, 0.56), (0, -0.014, 0.92), r=0.02, bone="body")
    for i in range(22):  # chasing lights around the frame
        t = i / 22 * 4
        x, z = ((-0.48 + t * 0.96, 0.31) if t < 1 else (0.48, 0.31 - (t - 1) * 0.62) if t < 2 else (0.48 - (t - 2) * 0.96, -0.31) if t < 3 else (-0.48, -0.31 + (t - 3) * 0.62))
        k.ball(glow("#ffe45a" if i % 2 else "#ffffff"), 0.024, (x, -0.07, 0.92 + z), bone="body", sub=1)
    k.plate(glow("#ffe45a"), [(math.sin(j * math.pi / 8) * (0.2 if j % 2 else 0.13), math.cos(j * math.pi / 8) * (0.2 if j % 2 else 0.13)) for j in range(16)], 0.05, (-0.27, -0.08, 0.99), r=0.006, bone="body", seg=1)
    k.box(WHITE, (0.03, 0.03, 0.13), (-0.27, -0.12, 1.0), r=0.008, seg=1, bone="body")
    k.box(WHITE, (0.11, 0.03, 0.03), (-0.27, -0.12, 0.985), r=0.008, seg=1, bone="body")
    eye(k, (0.02, -0.08, 0.99), 0.095, "body", "#7a2ee0", brow=(DARK, 20))
    eye(k, (0.27, -0.08, 0.99), 0.095, "body", "#7a2ee0", brow=(DARK, 20))
    grin(k, 0.17, -0.075, 0.8, "body", 7, 0.055)
    walk = {}
    for s, sx in (("L", 1), ("R", -1)):
        k.bone("leg" + s, (0.24 * sx, 0, 0.62), "body")
        k.tube(STEEL, [(0.24 * sx, 0, 0.62), (0.26 * sx, 0.03, 0.34), (0.24 * sx, 0, 0.08)], 0.034, 8, "leg" + s)
        k.ball(S("#ffe45a", 0.3), (0.12, 0.18, 0.075), (0.24 * sx, -0.05, 0.075), bone="leg" + s, sub=2)
        walk["leg" + s] = {"r": lambda t, p=(sx > 0) * 0.5: (30 * math.sin(TAU * (t + p)), 0, 0)}
        k.cyl(STEEL, 0.07, 0.14, (0.4 * sx, -0.02, 1.32), (62, 0, 0), 0.03, 12, bone="body")
        k.ball(glow("#fff6c0"), 0.05, (0.4 * sx, -0.08, 1.285), bone="body", sub=1)
    common(k, move=walk, hop=0.05, lead=0.6, attack={"body": {"r": [(0, 0, 0, 0), (0.3, -14, 0, 0), (0.42, 22, 0, 0), (0.8, 0, 0, 0)], "s": [(0, 1), (0.3, 0.95), (0.42, 1.12), (0.8, 1)]}})


def glitch_blob(k):
    """A pile of cubes that forgot what it was supposed to be."""
    base(k, 0.35)
    cols = ["#ff2ea6", "#2ef0ff", "#7a3cff", "#1b1030", "#b8ff3c", "#1b1030", "#7a3cff"]
    parts, jit = [(0, 0, 0.36, 0.36), (0.22, 0.08, 0.26, 0.22), (-0.22, 0.05, 0.3, 0.24), (0.1, 0.12, 0.62, 0.22), (-0.12, 0.02, 0.7, 0.18), (0.02, 0.22, 0.2, 0.26), (0.24, -0.05, 0.55, 0.12), (-0.28, -0.08, 0.56, 0.11), (0.18, -0.16, 0.14, 0.16), (-0.18, -0.12, 0.14, 0.18)], {}
    for i, (x, y, z, w) in enumerate(parts):
        k.bone(f"c{i}", (x, y, z), "body")
        k.box(S(cols[i % 7], 0.18, 0, 0.75 if i % 7 in (0, 1, 4) and i else 0.1), (w, w, w), (x, y, z), (0, 0, i * 13), 0.02, 2, f"c{i}")
        jit[f"c{i}"] = {"l": lambda t, i=i: (0.045 * (math.floor(t * 10 + i * 1.7) % 3 - 1), 0.03 * (math.floor(t * 10 + i) % 3 - 1), 0.04 * (math.floor(t * 10 + i * 2.3) % 3 - 1)), "r": lambda t, i=i: (0, 0, 90 * (math.floor(t * 4 + i * 0.6) % 2))} if i else {}
    eyes(k, 0.09, -0.2, 0.42, 0.075, "c0", "#b8ff3c")
    k.box(BLACK, (0.2, 0.03, 0.05), (0, -0.185, 0.29), r=0.006, seg=1, bone="c0")
    for i in range(3):
        k.box(TOOTH, (0.03, 0.03, 0.03), (-0.06 + i * 0.06, -0.192, 0.3 - 0.012 * (i % 2)), r=0.004, seg=1, bone="c0")
    jit.pop("c0")
    common(k, extra={"all": jit}, hop=0.07, lead=0.5, die={f"c{i}": {"l": [(0, 0, 0, 0), (0.8, p[0] * 4, p[1] * 4, p[2] * 1.4 + 0.2)], "s": [(0, 1), (0.8, 0.05)], "r": [(0, 0, 0, 0), (0.8, 200, 160, 90)]} for i, p in enumerate(parts)})


def security_bot(k):
    """An antivirus guard that switched sides."""
    base(k, 0.6)
    navy, red = S("#34466e", 0.28, 0.5), glow("#ff3348")
    k.box(navy, (0.5, 0.36, 0.42), (0, 0, 0.72), r=0.09, seg=3, bone="body", taper=(1.12, 1))
    k.plate(GOLD, [(-0.1, 0.1), (0.1, 0.1), (0.1, -0.02), (0, -0.12), (-0.1, -0.02)], 0.04, (0, -0.19, 0.72), r=0.012, bone="body")
    k.box(red, (0.03, 0.05, 0.13), (0, -0.2, 0.715), (0, 45, 0), 0.006, 1, "body")
    k.box(red, (0.03, 0.05, 0.13), (0, -0.2, 0.715), (0, -45, 0), 0.006, 1, "body")
    k.lathe(DARK, [(0.06, 0.2), (0.2, 0.28), (0.24, 0.4), (0.16, 0.5)], n=20, bone="body")
    k.cyl(glow("#ff8a5a"), 0.1, 0.06, (0, 0, 0.19), n=16, r2=0.14, bone="body")
    k.bone("head", (0, 0, 0.96), "body")
    k.box(navy, (0.36, 0.3, 0.24), (0, 0, 1.08), r=0.08, seg=3, bone="head")
    k.box(BLACK, (0.3, 0.05, 0.11), (0, -0.14, 1.09), r=0.03, bone="head")
    k.bone("scan", (0, -0.165, 1.09), "head")
    k.ball(red, (0.05, 0.02, 0.035), (0, -0.168, 1.09), bone="scan", sub=2)
    k.cyl(red, 0.05, 0.05, (0, 0, 1.225), n=14, bone="head")
    arms = {}
    for s, sx in (("L", 1), ("R", -1)):
        k.bone("arm" + s, (0.32 * sx, 0, 0.84), "body")
        k.ball(GOLD, 0.095, (0.32 * sx, 0, 0.84), bone="arm" + s, sub=2)
        k.tube(DARK, [(0.33 * sx, 0, 0.84), (0.38 * sx, -0.03, 0.62), (0.36 * sx, -0.18, 0.54)], 0.045, 8, "arm" + s)
        k.cyl(navy, 0.075, 0.22, (0.36 * sx, -0.27, 0.53), (84, 0, 0), 0.085, 14, bone="arm" + s)
        k.cyl(red, 0.05, 0.03, (0.36 * sx, -0.39, 0.518), (84, 0, 0), n=12, bone="arm" + s)
        arms["arm" + s] = {"r": [(0, 0, 0, 0), (0.3, -12, 0, 0), (0.4, 22, 0, 0), (0.8, 0, 0, 0)]}
    look = {"scan": {"l": wave(0.09, "x")}, "head": {"r": wave(16, "z", 0.1)}}
    common(k, fly=True, extra={"all": look}, hop=0.03, attack={**arms, "body": {"l": [(0, 0, 0, 0), (0.4, 0, 0.12, 0), (0.8, 0, 0, 0)]}})


def data_thief(k):
    """A masked imp with a sack full of stolen bytes."""
    base(k, 0.42)
    suit, sack = S("#3a3f55", 0.6, tex="weave"), S("#c89a5a", 0.75, tex="weave")
    k.ball(suit, (0.19, 0.17, 0.22), (0, 0, 0.36), bone="body")
    for i in range(3):
        k.ring(S("#f2f4fb", 0.6), 0.182 - abs(i - 1) * 0.018, 0.016, (0, 0, 0.27 + i * 0.085), (0, 0, 0), 20, 6, "body")
    k.bone("head", (0, 0, 0.56), "body")
    k.ball(S("#7fd6a0", 0.35), (0.21, 0.19, 0.18), (0, -0.01, 0.7), bone="head")
    k.ring(BLACK, 0.187, 0.045, (0, -0.012, 0.735), (6, 0, 0), 22, 8, "head", scale=(1.08, 1, 1.2))
    eyes(k, 0.078, -0.19, 0.74, 0.058, "head", "#3f3f3f")
    k.lathe(suit, [(0.2, 0), (0.18, 0.1), (0.1, 0.17), (0.02, 0.19)], (0, 0, 0.78), n=20, bone="head")
    k.ball(WHITE, 0.045, (0, 0.02, 0.98), bone="head", sub=2)
    grin(k, 0.07, -0.18, 0.62, "head", 4, 0.024)
    k.bone("sack", (0.1, 0.16, 0.5), "body")
    k.ball(sack, (0.23, 0.21, 0.25), (0.06, 0.28, 0.46), bone="sack")
    k.tube(sack, [(0.05, 0.2, 0.68), (0.02, 0.1, 0.72)], [0.07, 0.05], 10, "sack", sub=1)
    k.box(glow("#ffd23c"), (0.09, 0.09, 0.09), (0.12, 0.2, 0.69), (30, 20, 0), 0.016, bone="sack")
    run = {}
    for s, sx in (("L", 1), ("R", -1)):
        k.bone("leg" + s, (0.09 * sx, 0, 0.24), "body")
        k.tube(suit, [(0.09 * sx, 0, 0.24), (0.1 * sx, 0, 0.09)], 0.05, 8, "leg" + s, sub=1)
        k.ball(BLACK, (0.065, 0.11, 0.05), (0.1 * sx, -0.03, 0.05), bone="leg" + s, sub=2)
        run["leg" + s] = {"r": lambda t, p=(sx > 0) * 0.5: (52 * math.sin(TAU * (t + p)), 0, 0)}
        k.bone("arm" + s, (0.17 * sx, 0, 0.46), "body")
        k.tube(suit, [(0.17 * sx, 0, 0.46), (0.25 * sx, -0.02, 0.36), (0.25 * sx, -0.1, 0.3)], 0.038, 8, "arm" + s)
        k.ball(S("#7fd6a0", 0.35), 0.05, (0.25 * sx, -0.12, 0.29), bone="arm" + s, sub=2)
        run["arm" + s] = {"r": lambda t, p=(sx < 0) * 0.5: (40 * math.sin(TAU * (t + p)) - 20, 0, 0)}
    common(k, idle={"head": {"r": wave(28, "z")}}, move={**run, "sack": {"r": wave(10, "x", 0, 0, 2)}, "body": {"l": bounce(0.06, 2), "r": [(0, 14, 0, 0), (0.4, 14, 0, 0)]}}, lead=0.4, attack={"armL": {"r": [(0, 0, 0, 0), (0.3, -40, 0, 30), (0.42, -100, 0, -30), (0.8, 0, 0, 0)]}, "armR": {"r": [(0, 0, 0, 0), (0.3, -40, 0, -30), (0.42, -100, 0, 30), (0.8, 0, 0, 0)]}, "body": {"l": [(0, 0, 0, 0), (0.42, 0, -0.25, 0.1), (0.8, 0, 0, 0)]}})


def malware_mimic(k):
    """Looks like a harmless crate of bytes until somebody comes close."""
    base(k, 0.06)
    box, trim = S("#3a6fd8", 0.35), GOLD
    k.box(box, (0.7, 0.7, 0.36), (0, 0, 0.24), r=0.04, bone="body")
    for x in (0.3, -0.3):
        k.box(trim, (0.09, 0.73, 0.38), (x, 0, 0.24), r=0.02, bone="body")
    k.bone("lid", (0, 0.32, 0.43), "body")
    k.box(box, (0.7, 0.7, 0.2), (0, 0, 0.53), r=0.05, seg=3, bone="lid")
    for x in (0.3, -0.3):
        k.box(trim, (0.09, 0.73, 0.22), (x, 0, 0.53), r=0.02, bone="lid")
    k.box(trim, (0.15, 0.06, 0.15), (0, -0.355, 0.47), r=0.02, bone="lid")
    k.box(BLACK, (0.6, 0.6, 0.05), (0, 0, 0.415), r=0.01, seg=1, bone="body")
    for s in (1, -1):
        eye(k, (0.13 * s, -0.12, 0.47), 0.085, "lid", "#ff3348")
    for i in range(7):
        x = (i - 3) * 0.088
        k.cyl(TOOTH, 0.036, 0.1, (x, -0.32, 0.45), n=7, r2=0.002, bev=0, bone="body")
        if i < 6:
            k.cyl(TOOTH, 0.034, 0.09, (x + 0.044, -0.325, 0.42), (180, 0, 0), 0.002, 7, 0, "lid")
    k.bone("tongue", (0, -0.1, 0.42), "body")
    k.tube(TONGUE, [(0, -0.05, 0.42), (0, -0.25, 0.44), (0.03, -0.42, 0.38)], [0.09, 0.08, 0.05], 10, "tongue", scale=(1, 1, 1))
    chomp = {"lid": {"r": lambda t: (-34 * abs(math.sin(TAU * t)), 0, 0)}, "tongue": {"r": wave(12, "z")}}
    k.clip("hide", 1.0, {"lid": {"r": [(0, 0, 0, 0), (1, 0, 0, 0)]}, "tongue": {"s": [(0, 0.05), (1, 0.05)]}})
    common(k, idle={"lid": {"r": wave(6, "x", 0, -14)}}, move={**chomp, "body": {"l": bounce(0.22, 1), "s": squash(0.1, 1, 0.75)}}, lead=0.5, attack={"lid": {"r": [(0, -10, 0, 0), (0.3, -84, 0, 0), (0.42, 0, 0, 0), (0.8, -10, 0, 0)]}, "body": {"l": [(0, 0, 0, 0), (0.3, 0, 0.1, 0.1), (0.42, 0, -0.4, 0.05), (0.8, 0, 0, 0)]}})


def parasite(k):
    """A leech that clings to cables and spits."""
    base(k, 0.1)
    skin, belly = S("#5a2f8a", 0.22), S("#ff8ad0", 0.3)
    pts = [(0, 0.42, 0.12), (0, 0.26, 0.15), (0, 0.08, 0.17), (0, -0.06, 0.28), (0, -0.1, 0.46), (0, -0.12, 0.62)]
    for i, (x, y, z) in enumerate(pts):
        k.bone(f"s{i}", (x, y, z), f"s{i-1}" if i else "body")
        r = (0.09, 0.13, 0.16, 0.17, 0.16, 0.17)[i]
        k.ball(skin, (r, r * 1.05, r), (x, y, z), bone=f"s{i}")
        k.ring(belly, r * 0.96, 0.016, (x, y, z), (90 if i < 3 else 20, 0, 0), 18, 6, f"s{i}")
        for s in (1, -1):
            k.ball(glow("#c8ff4a"), 0.024, (r * 0.8 * s, y, z + r * 0.62), bone=f"s{i}", sub=1)
    k.ball(belly, (0.12, 0.05, 0.12), (0, -0.265, 0.6), bone="s5", sub=2)
    k.ball(BLACK, (0.085, 0.05, 0.085), (0, -0.283, 0.6), bone="s5", sub=2)
    for i in range(8):
        a = i * TAU / 8
        k.cyl(TOOTH, 0.018, 0.05, (0.075 * math.cos(a), -0.32, 0.6 + 0.075 * math.sin(a)), (90, 0, 0), 0.002, 6, 0, "s5")
    eyes(k, 0.11, -0.2, 0.75, 0.055, "s5", "#c8ff4a", (skin, 22))
    wig = {f"s{i}": {"r": lambda t, i=i: (4 * math.sin(TAU * (t + i * 0.15)), 0, 9 * math.sin(TAU * (t - i * 0.14)))} for i in range(1, 6)}
    common(k, idle=wig, move={f"s{i}": {"r": lambda t, i=i: (12 * math.sin(TAU * (t - i * 0.18)), 0, 0)} for i in range(6)}, hop=0.04, lead=0.7, attack={"s3": {"r": [(0, 0, 0, 0), (0.35, -40, 0, 0), (0.46, 34, 0, 0), (0.8, 0, 0, 0)]}, "s5": {"r": [(0, 0, 0, 0), (0.35, -20, 0, 0), (0.46, 20, 0, 0), (0.8, 0, 0, 0)], "s": [(0, 1), (0.35, 1.3), (0.46, 0.9), (0.8, 1)]}})


def spark_imp(k):
    """A stray bit of electricity with a bad temper."""
    base(k, 0.45)
    y = S("#fff04a", 0.2, 0, 0.8)
    k.ball(y, (0.19, 0.17, 0.2), (0, 0, 0.45), bone="body")
    bolt = [(0, 0.3), (0.1, 0.1), (0.04, 0.1), (0.12, -0.12), (-0.04, 0.03), (0.02, 0.04), (-0.05, 0.22)]
    tw = {}
    for i in range(6):
        a = i * 60 + 30
        k.bone(f"b{i}", (0, 0, 0.45), "body")
        r = math.radians(a)
        k.plate(glow("#ffe02e" if i % 2 else "#9af4ff"), [(x, z + 0.16) for x, z in bolt], 0.03, (0.06 * math.sin(r), 0.05, 0.45 + 0.06 * math.cos(r)), (0, a, 0), 0.004, f"b{i}", 1)
        tw[f"b{i}"] = {"s": lambda t, i=i: (1, 1, 0.8 + 0.35 * (math.floor(t * 9 + i * 1.7) % 3) / 2)}
    eyes(k, 0.08, -0.15, 0.49, 0.066, "body", "#ff5a1f", (S("#e8a800", 0.3), 24))
    grin(k, 0.085, -0.16, 0.36, "body", 5, 0.034)
    common(k, fly=True, extra={"all": tw}, hop=0.09, lead=0.4)


MODELS = {f"enemy_{f.__name__}": f for f in (bug_crawler, bug_flyer, bug_bomb, bug_armored, bug_giant, bug_glitch, virus_basic, virus_float, virus_armored, virus_split, virus_warp, virus_giant, mail_flyer, mail_spam, popup, ad_walker, glitch_blob, security_bot, data_thief, malware_mimic, parasite, spark_imp)}

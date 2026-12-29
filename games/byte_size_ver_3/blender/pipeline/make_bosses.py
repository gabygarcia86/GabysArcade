"""The five bosses. Clips: idle, move, tell, slam, shoot, special, stun, hurt, roar, die. The Trojan Horse also has laser and open.
A boss can only be hurt while its red virus core shows, which is in stun (and open). In every other clip the core is hidden."""
import math
from bskit import S, wave, bounce, squash, spin
from make_enemies import eye, eyes, grin, glow, DARK, BLACK, WHITE, STEEL, GOLD, TOOTH, TONGUE, TAU


def virus_core(k, at, r, parent):
    """The glowing weak spot that every boss hides: a hot ball with spikes. It has its own bone, `core`."""
    k.bone("core", at, parent)
    k.ball(glow("#ff2e55"), r, at, bone="core")
    k.ring(glow("#ffb27a"), r * 1.02, r * 0.09, at, (90, 0, 0), 26, 6, "core")
    for i in range(18):
        u = 1 - 2 * (i + 0.5) / 18
        a = i * 2.399963
        q = math.sqrt(1 - u * u)
        d = (q * math.cos(a), q * math.sin(a), u)
        k.tube(S("#ff7a8a", 0.3, 0, 0.7), [tuple(at[j] + d[j] * r * e for j in range(3)) for e in (0.9, 1.45)], [r * 0.17, r * 0.03], 6, "core", sub=1)


HIDDEN = {"s": [(0, 0.02), (0.3, 0.02)]}


def popped(base=1.0):
    """The core beats while it can be hit."""
    return {"s": lambda t: (base * (1 + 0.14 * math.sin(TAU * t * 4)),) * 3}


def boss_clips(k, body, over, core=True):
    """Default motions, so every boss has the full set. `over` replaces or extends single clips."""
    b = {
        "idle": (2.0, {body: {"l": wave(0.08, "z"), "s": squash(0.015)}}, True),
        "move": (1.0, {body: {"l": bounce(0.12, 2), "r": wave(3, "y")}}, True),
        "tell": (1.0, {body: {"r": [(0, 0, 0, 0), (0.7, -14, 0, 0), (1, -16, 0, 0)], "l": [(0, 0, 0, 0), (0.7, 0, 0.4, 0.1), (1, 0, 0.45, 0.1)]}}, False),
        "slam": (1.0, {body: {"l": [(0, 0, 0.4, 0.4), (0.2, 0, -0.5, -0.25), (0.35, 0, -0.5, -0.1), (1, 0, 0, 0)], "r": [(0, -16, 0, 0), (0.2, 16, 0, 0), (0.35, 10, 0, 0), (1, 0, 0, 0)]}}, False),
        "shoot": (0.8, {body: {"r": [(0, 0, 0, 0), (0.25, -10, 0, 0), (0.35, 8, 0, 0), (0.8, 0, 0, 0)]}}, False),
        "special": (1.6, {body: {"s": [(0, 1), (0.4, 0.93), (0.7, 1.08), (1.2, 1.05), (1.6, 1)]}}, False),
        "stun": (1.6, {body: {"r": lambda t: (12 + 3 * math.sin(TAU * t), 7 * math.sin(TAU * t), 0), "l": [(0, 0, 0, -0.2), (1.6, 0, 0, -0.2)]}}, True),
        "hurt": (0.3334, {body: {"r": [(0, 0, 0, 0), (0.07, -9, 5, 0), (0.18, 4, -3, 0), (0.3334, 0, 0, 0)]}}, False),
        "roar": (1.8, {body: {"r": lambda t: (-18 * math.sin(math.pi * min(1, t * 1.6)) if t < 0.62 else 0, 0, 2.5 * math.sin(TAU * t * 10) * (0.25 < t < 0.75)), "l": [(0, 0, 0, 0), (0.4, 0, 0.2, 0.3), (1.3, 0, 0.2, 0.3), (1.8, 0, 0, 0)]}}, False),
        "die": (3.0, {body: {"r": lambda t: (22 * t, 8 * math.sin(TAU * t * 7) * (1 - t), 40 * t * t), "l": lambda t: (0.08 * math.sin(TAU * t * 11), 0, -0.5 * t), "s": [(0, 1), (2.2, 1), (2.5, 1.18), (3, 0.02)]}}, False),
    }
    for name in over:  # clips that only this boss has
        if name not in b:
            b[name] = (1.0, {}, True)
    for name, (length, keys, loop) in b.items():
        o = over.get(name)
        if o:
            length, keys = o[0] or length, {**keys, **o[1]}
        if core and "core" not in keys:
            keys = {**keys, "core": HIDDEN if name != "die" else {"s": [(0, 1), (1.6, 1.5), (2.4, 0.02)]}}
        k.clip(name, length, keys, loop)


def digit(k, one, at, h, s, bone, rot=(90, 0, 0)):
    """A 1 or a 0 standing upright."""
    if one:
        k.box(s, (h * 0.2, h * 0.14, h), at, (rot[0] - 90, rot[1], rot[2]), h * 0.03, 1, bone)
        k.box(s, (h * 0.24, h * 0.14, h * 0.16), (at[0] - h * 0.12, at[1], at[2] + h * 0.36), (rot[0] - 90, rot[1] - 35, rot[2]), h * 0.03, 1, bone)
    else:
        k.ring(s, h * 0.36, h * 0.09, at, rot, 16, 6, bone, scale=(0.8, 1.12, 1))


def trojan(k):
    """A wooden gift horse on wheels. The hatch in its belly hides the virus inside."""
    wood, plank, red = S("#c98242", 0.62), S("#a05f2b", 0.7), S("#d8322e", 0.3)
    wood.vary = plank.vary = 0.5
    k.bone("root", (0, 0, 0))
    k.bone("body", (0, 0, 1.6), "root")
    # Barrel of planks
    for i in range(12):
        a = i * TAU / 12
        k.box(wood if i % 2 else plank, (0.56, 2.7, 0.2), (0.93 * math.sin(a), 0.2, 2.15 + 0.93 * math.cos(a)), (0, math.degrees(a), 0), 0.05, bone="body")
    k.ball(plank, (0.86, 0.34, 0.86), (0, -1.1, 2.15), bone="body")
    k.ball(plank, (0.86, 0.34, 0.86), (0, 1.5, 2.15), bone="body")
    for y in (-0.85, 0.2, 1.25):
        k.ring(GOLD, 1.03, 0.06, (0, y, 2.15), (90, 0, 0), 32, 8, "body")
        for i in range(8):
            a = i * TAU / 8 + 0.2
            k.ball(STEEL, 0.06, (1.09 * math.sin(a), y, 2.15 + 1.09 * math.cos(a)), bone="body", sub=1)
    # Hatch with the core behind it
    k.ball(BLACK, (0.6, 0.12, 0.6), (0, -1.36, 2.1), bone="body")
    k.bone("core", (0, -1.4, 2.1), "body")
    k.ball(glow("#ff2e55"), 0.36, (0, -1.38, 2.1), bone="core")
    for i in range(10):
        a = i * TAU / 10
        k.cyl(S("#ff7a8a", 0.3, 0, 0.6), 0.05, 0.2, (0.42 * math.cos(a), -1.44, 2.1 + 0.42 * math.sin(a)), (0, 90 - math.degrees(a), 0), 0.005, 7, 0, "core")
    k.bone("hatch", (0, -1.5, 1.5), "body")
    k.lathe(plank, [(0.02, 0.1), (0.4, 0.09), (0.62, 0.04), (0.64, -0.04), (0.02, -0.05)], (0, -1.54, 2.1), (90, 0, 0), 20, "hatch")
    k.ring(GOLD, 0.62, 0.05, (0, -1.56, 2.1), (90, 0, 0), 28, 8, "hatch")
    k.box(red, (0.18, 0.08, 1.2), (0, -1.65, 2.1), r=0.03, bone="hatch")
    k.box(red, (1.2, 0.08, 0.18), (0, -1.655, 2.1), r=0.03, bone="hatch")
    for s in (1, -1):  # the gift bow
        k.ring(red, 0.2, 0.06, (0.2 * s, -1.72, 2.25), (90, 24 * s, 0), 18, 8, "hatch", scale=(1.2, 0.7, 1))
    k.ball(red, 0.1, (0, -1.74, 2.18), bone="hatch", sub=2)
    # Neck and head
    k.bone("neck", (0, -0.9, 2.7), "body")
    k.tube(wood, [(0, -0.75, 2.6), (0, -1.15, 3.2), (0, -1.45, 3.9)], [0.62, 0.5, 0.42], 14, "neck")
    for i in range(3):
        k.ring(GOLD, 0.56 - i * 0.06, 0.045, (0, -0.98 - i * 0.2, 2.95 + i * 0.38), (-32, 0, 0), 26, 8, "neck")
    k.bone("head", (0, -1.4, 3.95), "neck")
    k.box(wood, (0.8, 1.0, 0.86), (0, -1.6, 4.15), (14, 0, 0), 0.24, 4, "head")
    k.box(plank, (0.62, 0.9, 0.46), (0, -2.3, 3.98), (12, 0, 0), 0.17, 4, "head")
    k.box(red, (0.84, 0.14, 0.9), (0, -1.86, 4.1), (14, 0, 0), 0.06, bone="head")
    k.box(red, (0.7, 0.16, 0.52), (0, -2.44, 3.96), (12, 0, 0), 0.06, bone="head")
    k.bone("jaw", (0, -1.9, 3.78), "head")
    k.box(plank, (0.54, 0.86, 0.2), (0, -2.2, 3.66), (12, 0, 0), 0.08, 3, "jaw")
    for s in (1, -1):
        for i in range(4):
            k.box(TOOTH, (0.1, 0.12, 0.16), (0.2 * s, -2.02 - i * 0.16, 3.74 - i * 0.035), r=0.03, bone="jaw")
        k.ball(BLACK, (0.07, 0.05, 0.09), (0.16 * s, -2.72, 4.0), bone="head", sub=2)
        eye(k, (0.36 * s, -1.72, 4.36), 0.2, "head", "#ff2e2e", look=(0.25 * s, 0), brow=(DARK, 26))
        k.plate(wood, [(-0.12, 0), (0.12, 0), (0.05, 0.42), (-0.03, 0.44)], 0.12, (0.26 * s, -1.35, 4.5), (0, 10 * s, 0), 0.03, "head")
    for i in range(9):  # a mane of ribbon cable
        t = i / 8
        c = ("#ff4d5e", "#ffd23c", "#38d47a", "#3f8bff")[i % 4]
        k.box(S(c, 0.4), (0.16, 0.5, 0.2), (0, -1.12 + t * 0.62, 4.62 - t * 1.6), (-58 + 26 * t, 0, 0), 0.05, bone="neck" if i > 1 else "head")
    k.bone("tail", (0, 1.7, 2.6), "body")
    for i, c in enumerate(("#ff4d5e", "#ffd23c", "#38d47a", "#3f8bff", "#c05aff")):
        x = (i - 2) * 0.09
        k.tube(S(c, 0.4), [(x, 1.68, 2.6), (x * 1.4, 2.2, 2.7), (x * 2.2, 2.5, 2.0), (x * 3, 2.56, 1.4)], [0.06, 0.06, 0.055, 0.03], 7, "tail", sub=4)
    # Legs with wheels
    roll = {}
    for n, x, y in (("FL", 0.62, -0.75), ("FR", -0.62, -0.75), ("BL", 0.62, 1.15), ("BR", -0.62, 1.15)):
        k.bone("leg" + n, (x, y, 1.6), "body")
        k.tube(wood, [(x, y, 1.75), (x * 1.12, y, 1.1), (x * 1.12, y, 0.5)], [0.32, 0.22, 0.2], 12, "leg" + n)
        k.ring(GOLD, 0.225, 0.04, (x * 1.12, y, 1.0), (0, 0, 0), 20, 6, "leg" + n)
        k.bone("wheel" + n, (x * 1.5, y, 0.42), "leg" + n)
        k.cyl(red, 0.42, 0.2, (x * 1.5, y, 0.42), (0, 90, 0), n=26, bev=0.04, bone="wheel" + n)
        k.cyl(GOLD, 0.16, 0.26, (x * 1.5, y, 0.42), (0, 90, 0), n=16, bone="wheel" + n)
        for i in range(4):
            k.box(plank, (0.22, 0.09, 0.7), (x * 1.5, y, 0.42), (i * 45, 0, 0), 0.02, 1, "wheel" + n)
        roll["wheel" + n] = {"r": lambda t: (360 * t, 0, 0)}
    k.cyl(DARK, 0.1, 2.0, (0, -0.75, 0.42), (0, 90, 0), n=10, bone="body")
    k.cyl(DARK, 0.1, 2.0, (0, 1.15, 0.42), (0, 90, 0), n=10, bone="body")
    opened = {"hatch": {"r": [(0, 0, 0, 0), (0.35, 128, 0, 0), (1.3, 128, 0, 0), (1.6, 0, 0, 0)]}, "core": {"s": [(0, 1), (0.4, 1.4), (1.2, 1.3), (1.6, 1)]}}
    boss_clips(k, "body", {
        "idle": (None, {"head": {"r": wave(5, "x", 0.2)}, "jaw": {"r": wave(5, "x", 0, 4)}, "tail": {"r": wave(12, "z")}, "core": {"s": squash(0.12, 3)}}),
        "move": (0.8, {**roll, "head": {"r": wave(6, "x", 0, 6, 2)}, "tail": {"r": wave(10, "x", 0, 14, 2)}}),
        "tell": (None, {"body": {"r": [(0, 0, 0, 0), (0.5, -26, 0, 0), (1, -30, 0, 0)], "l": [(0, 0, 0, 0), (0.5, 0, 0.3, 0.5), (1, 0, 0.3, 0.55)]}, "legFL": {"r": [(0, 0, 0, 0), (0.5, -44, 0, 0), (0.75, -20, 0, 0), (1, -50, 0, 0)]}, "legFR": {"r": [(0, 0, 0, 0), (0.5, -20, 0, 0), (0.75, -50, 0, 0), (1, -26, 0, 0)]}, "legBL": {"r": [(0, 0, 0, 0), (0.5, 26, 0, 0), (1, 30, 0, 0)]}, "legBR": {"r": [(0, 0, 0, 0), (0.5, 26, 0, 0), (1, 30, 0, 0)]}, "jaw": {"r": [(0, 0, 0, 0), (0.5, 26, 0, 0), (1, 26, 0, 0)]}}),
        "slam": (None, {"body": {"r": [(0, -30, 0, 0), (0.18, 9, 0, 0), (0.4, -3, 0, 0), (1, 0, 0, 0)], "l": [(0, 0, 0.3, 0.55), (0.18, 0, -0.1, -0.2), (0.5, 0, 0, 0), (1, 0, 0, 0)]}, "legFL": {"r": [(0, -40, 0, 0), (0.18, -9, 0, 0), (1, 0, 0, 0)]}, "legFR": {"r": [(0, -30, 0, 0), (0.18, -9, 0, 0), (1, 0, 0, 0)]}}),
        "shoot": (None, {"head": {"r": [(0, 0, 0, 0), (0.25, -26, 0, 0), (0.36, 24, 0, 0), (0.8, 0, 0, 0)]}, "jaw": {"r": [(0, 0, 0, 0), (0.3, 34, 0, 0), (0.55, 34, 0, 0), (0.8, 0, 0, 0)]}}),
        # Both eyes fire: head low, front legs braced, a tremble from the power
        "laser": (0.8, {"body": {"r": lambda t: (7 + 0.7 * math.sin(TAU * t * 8), 0, 0), "l": [(0, 0, 0.12, -0.1), (0.8, 0, 0.12, -0.1)]}, "neck": {"r": [(0, 10, 0, 0), (0.8, 10, 0, 0)]}, "head": {"r": lambda t: (6 + 1.2 * math.sin(TAU * t * 6), 0, 0)}, "jaw": {"r": [(0, 30, 0, 0), (0.8, 30, 0, 0)]}, "legFL": {"r": [(0, -20, 0, 0), (0.8, -20, 0, 0)]}, "legFR": {"r": [(0, -20, 0, 0), (0.8, -20, 0, 0)]}, "legBL": {"r": [(0, 16, 0, 0), (0.8, 16, 0, 0)]}, "legBR": {"r": [(0, 16, 0, 0), (0.8, 16, 0, 0)]}, "tail": {"r": wave(14, "z", 0, 0, 2)}}),
        # Out of breath: he leans back, the hatch hangs open and the core sticks out
        "open": (1.6, {"body": {"r": wave(2, "x", 0, -7, 2), "l": wave(0.05, "z", 0, 0.02, 2)}, "neck": {"r": wave(3, "x", 0, -12, 2)}, "head": {"r": lambda t: (-10 + 4 * math.sin(TAU * t * 2), 12 * math.sin(TAU * t), 0)}, "jaw": {"r": wave(8, "x", 0, 20, 2)}, "hatch": {"r": wave(5, "x", 0, 128, 2)}, "core": {"s": lambda t: (1.35 * (1 + 0.14 * math.sin(TAU * t * 4)),) * 3, "l": [(0, 0, -0.16, 0), (1.6, 0, -0.16, 0)]}, "legFL": {"r": [(0, 7, 0, 0), (1.6, 7, 0, 0)]}, "legFR": {"r": [(0, 7, 0, 0), (1.6, 7, 0, 0)]}, "legBL": {"r": [(0, 7, 0, 0), (1.6, 7, 0, 0)]}, "legBR": {"r": [(0, 7, 0, 0), (1.6, 7, 0, 0)]}}),
        "special": (None, opened), "stun": (None, {"hatch": {"r": [(0, 128, 0, 0), (1.6, 128, 0, 0)]}, "core": {"s": lambda t: (1.35 * (1 + 0.14 * math.sin(TAU * t * 4)),) * 3, "l": [(0, 0, -0.16, 0), (1.6, 0, -0.16, 0)]}, "head": {"r": wave(16, "z", 0, 0)}, "neck": {"r": wave(5, "y", 0.2)}, "jaw": {"r": [(0, 28, 0, 0), (1.6, 28, 0, 0)]}}),
        "roar": (None, {"jaw": {"r": [(0, 0, 0, 0), (0.4, 40, 0, 0), (1.3, 40, 0, 0), (1.8, 0, 0, 0)]}, "head": {"r": [(0, 0, 0, 0), (0.4, -26, 0, 0), (1.3, -26, 0, 0), (1.8, 0, 0, 0)]}}),
    }, core=False)
    k.empty("weak", (0, -1.7, 2.1), "body")
    for s, n in ((1, "eyeL"), (-1, "eyeR")):  # where the lasers come from
        k.empty(n, (0.42 * s, -1.94, 4.36), "head")
    return dict(reach=1.2)


def email(k):
    """THE EMAIL SCAM: a giant envelope with a prince's crown and very sincere hands."""
    paper, edge = S("#f6e3b8", 0.6), S("#e2c58a", 0.65)
    k.bone("root", (0, 0, 0))
    k.bone("body", (0, 0, 2.6), "root")
    k.box(paper, (4.0, 0.7, 2.5), (0, 0, 2.6), r=0.16, seg=3, bone="body")
    for i in range(24):
        for z in (1.42, 3.78):
            k.box(S("#ff4d5e" if i % 2 else "#3f7bff", 0.45), (0.15, 0.74, 0.12), (-1.84 + i * 0.16, 0, z), (0, 28, 0), 0.02, 1, "body")
    k.bone("flap", (0, -0.36, 3.82), "body")
    k.plate(edge, [(-1.9, 0), (1.9, 0), (0.16, -1.12), (-0.16, -1.12)], 0.12, (0, -0.42, 3.8), r=0.04, bone="flap")
    k.cyl(S("#e0243c", 0.25), 0.3, 0.12, (0, -0.52, 2.78), (90, 0, 0), n=24, bev=0.04, bone="flap")
    k.ring(S("#ff6a78", 0.25), 0.19, 0.03, (0, -0.6, 2.78), (90, 0, 0), 20, 6, "flap")
    eyes(k, 0.95, -0.46, 3.15, 0.38, "body", "#ff2e4a", (S("#8a5a20", 0.6), 24))
    virus_core(k, (0, -0.62, 2.86), 0.4, "body")
    k.box(BLACK, (2.5, 0.2, 0.78), (0, -0.32, 1.98), r=0.09, seg=3, bone="body")
    k.bone("jaw", (0, -0.3, 1.75), "body")
    k.ball(TONGUE, (0.7, 0.16, 0.16), (0, -0.44, 1.74), bone="jaw")
    for i in range(9):
        x = (i - 4) * 0.27
        k.box(TOOTH, (0.22, 0.14, 0.26), (x, -0.42, 2.26), r=0.05, bone="body")
        k.box(TOOTH, (0.22, 0.14, 0.22), (x, -0.43, 1.68), r=0.05, bone="jaw")
    k.cyl(GOLD, 0.62, 0.3, (0, 0, 4.0), n=24, r2=0.7, bone="body")  # crown
    for i in range(7):
        a = i * TAU / 7 + 0.3
        k.cyl(GOLD, 0.14, 0.5, (0.64 * math.cos(a), 0.64 * math.sin(a), 4.35), n=8, r2=0.02, bone="body")
        k.ball(glow("#ff5ad2" if i % 2 else "#4dffdc"), 0.09, (0.66 * math.cos(a), 0.66 * math.sin(a), 4.64), bone="body", sub=1)
    k.bone("at", (0, 0, 5.0), "body")
    k.ring(glow("#ffd23c"), 0.34, 0.075, (0, 0, 5.05), (90, 0, 0), 28, 8, "at", 320)
    k.ring(glow("#ffd23c"), 0.14, 0.06, (0, 0, 5.05), (90, 0, 0), 18, 8, "at")
    k.box(S("#38c172", 0.5), (0.5, 0.06, 0.6), (1.55, -0.38, 3.25), (0, 6, 0), 0.03, 1, "body")
    for s, sx in (("L", 1), ("R", -1)):
        k.bone("hand" + s, (2.7 * sx, -0.5, 2.0), "root")
        k.cyl(S("#7a2ee0", 0.35), 0.4, 0.4, (2.7 * sx, -0.4, 1.62), n=18, r2=0.34, bone="hand" + s)
        k.cyl(GOLD, 0.42, 0.1, (2.7 * sx, -0.4, 1.84), n=18, bone="hand" + s)
        k.ball(WHITE, (0.44, 0.3, 0.44), (2.7 * sx, -0.5, 2.2), bone="hand" + s)
        for i in range(3):
            x = 2.7 * sx + (i - 1) * 0.28
            k.tube(WHITE, [(x, -0.5, 2.45), (x + (i - 1) * 0.06, -0.55, 2.8), (x + (i - 1) * 0.08, -0.62, 3.02)], [0.14, 0.14, 0.12], 9, "hand" + s)
        k.tube(WHITE, [(2.4 * sx, -0.6, 2.2), (2.15 * sx, -0.75, 2.42), (2.12 * sx, -0.78, 2.6)], [0.14, 0.13, 0.1], 9, "hand" + s)
        k.ring(glow("#ffd23c"), 0.15, 0.04, (2.7 * sx, -0.52, 2.62), (0, 0, 0), 14, 6, "hand" + s)
    H = lambda a: {"handL": a, "handR": {kk: ([(p[0], -p[1], p[2], p[3]) if kk == "l" else (p[0], p[1], -p[2], -p[3]) for p in v] if isinstance(v, list) else (lambda t, v=v, kk=kk: ((-v(t)[0], v(t)[1], v(t)[2]) if kk == "l" else (v(t)[0], -v(t)[1], -v(t)[2])))) for kk, v in a.items()}}
    boss_clips(k, "body", {
        "idle": (None, {"body": {"l": wave(0.22, "z")}, **H({"l": lambda t: (0.1 * math.sin(TAU * t), 0, 0.2 * math.sin(TAU * t + 1)), "r": wave(8, "y")}), "at": {"r": spin("z")}, "flap": {"r": wave(-7, "x", 0, -7)}, "jaw": {"l": wave(0.05, "z")}}),
        "move": (None, {**H({"l": wave(0.3, "z", 0.2)}), "body": {"r": wave(6, "y"), "l": wave(0.2, "z", 0, 0, 2)}}),
        "tell": (None, H({"l": [(0, 0, 0, 0), (0.6, 0.3, 0.8, 2.4), (1, 0.3, 0.8, 2.6)], "r": [(0, 0, 0, 0), (0.6, -40, 0, 0), (1, -46, 0, 0)]})),
        "slam": (None, {"body": {"l": [(0, 0, 0, 0), (0.2, 0, -0.3, -0.4), (1, 0, 0, 0)]}, **H({"l": [(0, 0.3, 0.8, 2.6), (0.18, -0.6, -1.6, -1.4), (0.5, -0.6, -1.6, -1.4), (1, 0, 0, 0)], "r": [(0, -46, 0, 0), (0.18, 84, 0, 0), (0.5, 84, 0, 0), (1, 0, 0, 0)]})}),
        "shoot": (None, {"flap": {"r": [(0, 0, 0, 0), (0.25, -110, 0, 0), (0.6, -100, 0, 0), (0.8, 0, 0, 0)]}, "jaw": {"l": [(0, 0, 0, 0), (0.25, 0, 0, -0.35), (0.6, 0, 0, -0.3), (0.8, 0, 0, 0)]}, **H({"l": [(0, 0, 0, 0), (0.25, 0.3, 0.4, 0.6), (0.4, -0.2, -0.9, 0.3), (0.8, 0, 0, 0)]})}),
        "special": (None, {**H({"l": [(0, 0, 0, 0), (0.4, 0.4, 0.2, 1.8), (1.2, 0.5, 0.2, 2), (1.6, 0, 0, 0)], "r": [(0, 0, 0, 0), (0.4, 0, 30, 0), (1.2, 0, 34, 0), (1.6, 0, 0, 0)]}), "at": {"r": spin("z", 4), "s": [(0, 1), (0.5, 2.2), (1.2, 2.2), (1.6, 1)]}}),
        "stun": (None, {"body": {"l": [(0, 0, 0, -1.0), (1.6, 0, 0, -1.0)], "r": wave(7, "y", 0, 0)}, "flap": {"r": wave(-20, "x", 0, -120)}, "core": popped(), "at": {"r": spin("z", 2)}, "jaw": {"l": [(0, 0, 0, -0.3), (1.6, 0, 0, -0.3)]}, **H({"l": lambda t: (0.1, 0, -1.2 + 0.08 * math.sin(TAU * t))})}),
        "roar": (None, {"jaw": {"l": [(0, 0, 0, 0), (0.4, 0, 0, -0.45), (1.3, 0, 0, -0.45), (1.8, 0, 0, 0)]}, "flap": {"r": [(0, 0, 0, 0), (0.4, -80, 0, 0), (1.3, -80, 0, 0), (1.8, 0, 0, 0)]}, **H({"l": [(0, 0, 0, 0), (0.4, 0.8, 0, 1.4), (1.3, 0.8, 0, 1.4), (1.8, 0, 0, 0)]})}),
    })
    k.empty("weak", (0, -0.75, 2.86), "body")
    return dict(reach=1.2)


def binary(k):
    """THE BINARY BEAST: a lion of black cubes and glowing digits that can fold itself into other shapes."""
    hide, hide2, lit, dim = S("#1c2340", 0.24, 0.2), S("#2b3666", 0.28, 0.2), glow("#46ff8c"), S("#1fae5c", 0.3, 0, 0.55)
    k.bone("root", (0, 0, 0))
    k.bone("body", (0, 0, 1.8), "root")
    blocks = {"chest": ((0, -0.6, 1.95), (1.7, 1.2, 1.5)), "belly": ((0, 0.45, 1.85), (1.35, 1.1, 1.15)), "rump": ((0, 1.4, 1.95), (1.5, 1.1, 1.25))}
    for n, (at, sz) in blocks.items():
        k.bone(n, at, "body")
        k.box(hide, sz, at, r=0.14, seg=3, bone=n)
        for i in range(3):
            for s in (1, -1):
                digit(k, (i + (s > 0)) % 2, (at[0] + s * (sz[0] / 2 + 0.02), at[1] + (i - 1) * sz[1] * 0.3, at[2] + 0.1), 0.5, lit if i % 2 else dim, n, (90, 0, 90))
        for i in range(2):
            k.box(hide2, (sz[0] * 0.5, 0.3, 0.3), (at[0], at[1] - 0.25 + i * 0.5, at[2] + sz[2] / 2 + 0.05), (0, 45, 0), 0.05, bone=n)
    virus_core(k, (0, 0.45, 2.92), 0.44, "belly")
    k.bone("neck", (0, -1.2, 2.4), "chest")
    k.box(hide2, (0.95, 0.8, 0.95), (0, -1.35, 2.55), (24, 0, 0), 0.14, 3, "neck")
    k.bone("head", (0, -1.7, 2.9), "neck")
    k.box(hide, (1.3, 1.0, 1.0), (0, -1.95, 3.05), r=0.18, seg=3, bone="head")
    k.box(hide2, (0.86, 0.7, 0.5), (0, -2.55, 2.88), r=0.12, seg=3, bone="head")
    k.bone("jaw", (0, -2.0, 2.65), "head")
    k.box(hide2, (0.78, 0.95, 0.2), (0, -2.4, 2.5), r=0.07, seg=3, bone="jaw")
    for i in range(6):
        x = (i - 2.5) * 0.14
        k.cyl(lit, 0.05, 0.18, (x, -2.82, 2.6), (180, 0, 0), 0.005, 6, 0, "head")
        k.cyl(lit, 0.05, 0.16, (x + 0.05, -2.8, 2.64), n=6, r2=0.005, bev=0, bone="jaw")
    for s in (1, -1):
        k.box(BLACK, (0.4, 0.1, 0.3), (0.34 * s, -2.42, 3.24), (0, -18 * s, 0), 0.05, bone="head")
        k.box(lit, (0.3, 0.1, 0.12), (0.34 * s, -2.46, 3.24), (0, -24 * s, 0), 0.03, bone="head")
        k.box(hide2, (0.3, 0.2, 0.5), (0.5 * s, -1.75, 3.65), (0, 14 * s, 0), 0.07, bone="head", taper=(0.4, 0.6))
        k.ball(lit, 0.05, (0.16 * s, -2.91, 2.98), bone="head", sub=1)
    for i in range(14):  # a mane of digits
        a = math.radians(-120 + i * 240 / 13)
        b = f"mane{i % 4}"
        if i < 4:
            k.bone(b, (0, -1.4, 2.95), "neck")
        digit(k, i % 2, (1.0 * math.sin(a), -1.42 + 0.1 * (i % 2), 3.0 + 0.95 * math.cos(a)), 0.6, lit if i % 3 else dim, b, (90, math.degrees(a), 0))
    walk, tuck = {}, {}
    for n, x, y in (("FL", 0.62, -0.75), ("FR", -0.62, -0.75), ("BL", 0.55, 1.45), ("BR", -0.55, 1.45)):
        sx = 1 if x > 0 else -1
        k.bone("leg" + n, (x, y, 1.6), "body")
        k.bone("shin" + n, (x * 1.15, y, 0.85), "leg" + n)
        k.box(hide2, (0.56, 0.62, 0.95), (x * 1.12, y, 1.3), r=0.12, seg=3, bone="leg" + n)
        k.box(hide, (0.42, 0.46, 0.8), (x * 1.15, y - 0.02, 0.5), r=0.09, seg=3, bone="shin" + n)
        k.box(hide2, (0.58, 0.76, 0.26), (x * 1.15, y - 0.14, 0.14), r=0.08, seg=3, bone="shin" + n)
        digit(k, sx > 0, (x * 1.12 + 0.3 * sx, y, 1.35), 0.42, lit, "leg" + n, (90, 0, 90))
        for i in range(3):
            k.cyl(lit, 0.06, 0.24, (x * 1.15 + (i - 1) * 0.17, y - 0.56, 0.1), (100, 0, 0), 0.005, 7, 0, "shin" + n)
        ph = 0 if n in ("FL", "BR") else 0.5
        walk["leg" + n] = {"r": lambda t, p=ph: (30 * math.sin(TAU * (t + p)), 0, 0)}
        walk["shin" + n] = {"r": lambda t, p=ph: (34 * max(0, math.cos(TAU * (t + p))), 0, 0)}
        tuck["leg" + n] = {"r": [(0, 0, 0, 0), (0.35, 80 if y > 0 else -80, 0, 0), (1.25, 80 if y > 0 else -80, 0, 0), (1.6, 0, 0, 0)], "s": [(0, 1), (0.35, 0.55), (1.25, 0.55), (1.6, 1)]}
    k.bone("tail", (0, 1.95, 2.3), "rump")
    for i in range(6):
        k.bone(f"t{i}", (0, 2.1 + i * 0.32, 2.4 + i * 0.22), f"t{i-1}" if i else "tail")
        digit(k, i % 2, (0, 2.1 + i * 0.32, 2.4 + i * 0.22), 0.5 - i * 0.03, lit if i % 2 else dim, f"t{i}", (90, 0, 90))
    tail = {f"t{i}": {"r": lambda t, i=i: (6 * math.sin(TAU * (t - i * 0.1)), 0, 14 * math.sin(TAU * (t - i * 0.12)))} for i in range(6)}
    mane = {f"mane{i}": {"r": lambda t, i=i: (0, 5 * math.sin(TAU * (t + i * 0.25)), 0), "s": squash(0.07, 2, i * 0.25)} for i in range(4)}
    boss_clips(k, "body", {
        "idle": (None, {**tail, **mane, "head": {"r": wave(5, "x", 0.2)}, "jaw": {"r": wave(5, "x", 0, 6)}, "belly": {"s": squash(0.03)}}),
        "move": (0.7, {**walk, **tail, "body": {"l": bounce(0.14, 2), "r": wave(3, "x", 0, 0, 2)}, "head": {"r": wave(6, "x", 0.3, 0, 2)}}),
        "tell": (None, {"body": {"l": [(0, 0, 0, 0), (0.6, 0, 0.7, -0.45), (1, 0, 0.8, -0.5)], "r": [(0, 0, 0, 0), (0.6, 10, 0, 0), (1, 12, 0, 0)]}, "head": {"r": [(0, 0, 0, 0), (0.6, -12, 0, 0), (1, -12, 0, 0)]}, "legFL": {"r": [(0, 0, 0, 0), (0.6, -40, 0, 0), (1, -44, 0, 0)]}, "legFR": {"r": [(0, 0, 0, 0), (0.6, -40, 0, 0), (1, -44, 0, 0)]}, "shinBL": {"r": [(0, 0, 0, 0), (0.6, 50, 0, 0), (1, 55, 0, 0)]}, "shinBR": {"r": [(0, 0, 0, 0), (0.6, 50, 0, 0), (1, 55, 0, 0)]}, "tail": {"r": [(0, 0, 0, 0), (1, -40, 0, 0)]}}),
        "slam": (None, {"legFL": {"r": [(0, -90, 0, 0), (0.18, -20, 0, 0), (0.5, 0, 0, 0), (1, 0, 0, 0)]}, "legFR": {"r": [(0, -90, 0, 0), (0.18, -20, 0, 0), (0.5, 0, 0, 0), (1, 0, 0, 0)]}, "jaw": {"r": [(0, 30, 0, 0), (0.2, 0, 0, 0), (1, 0, 0, 0)]}}),
        "shoot": (None, {"head": {"r": [(0, 0, 0, 0), (0.28, -26, 0, 0), (0.4, 14, 0, 0), (0.8, 0, 0, 0)]}, "jaw": {"r": [(0, 0, 0, 0), (0.3, 40, 0, 0), (0.6, 36, 0, 0), (0.8, 0, 0, 0)]}, **{m: {"s": [(0, 1), (0.28, 1.35), (0.8, 1)]} for m in mane}}),
        "special": (None, {**tuck, "body": {"r": [(0, 0, 0, 0), (0.35, 0, 0, 0), (0.6, 360, 0, 0), (0.85, 720, 0, 0), (1.1, 1080, 0, 0), (1.25, 1080, 0, 0), (1.6, 1080, 0, 0)], "l": [(0, 0, 0, 0), (0.35, 0, 0, -0.5), (1.25, 0, 0, -0.5), (1.6, 0, 0, 0)]}, "neck": {"r": [(0, 0, 0, 0), (0.35, 90, 0, 0), (1.25, 90, 0, 0), (1.6, 0, 0, 0)], "s": [(0, 1), (0.35, 0.7), (1.25, 0.7), (1.6, 1)]}, "tail": {"s": [(0, 1), (0.35, 0.2), (1.25, 0.2), (1.6, 1)]}, "rump": {"l": [(0, 0, 0, 0), (0.35, 0, -0.5, 0), (1.25, 0, -0.5, 0), (1.6, 0, 0, 0)]}, "chest": {"l": [(0, 0, 0, 0), (0.35, 0, 0.45, 0), (1.25, 0, 0.45, 0), (1.6, 0, 0, 0)]}}),
        "stun": (None, {"legFL": {"r": [(0, -60, 20, 0), (1.6, -60, 20, 0)]}, "legFR": {"r": [(0, -60, -20, 0), (1.6, -60, -20, 0)]}, "body": {"l": [(0, 0, 0, -0.8), (1.6, 0, 0, -0.8)]}, "legBL": {"r": [(0, 60, 0, 0), (1.6, 60, 0, 0)]}, "legBR": {"r": [(0, 60, 0, 0), (1.6, 60, 0, 0)]}, "core": {**popped(1.2), "l": wave(0.08, "z", 0, 0.75, 2)}, **{m: {"s": [(0, 0.45), (1.6, 0.45)]} for m in mane}, "head": {"r": lambda t: (16, 0, 20 * math.sin(TAU * t))}, "jaw": {"r": [(0, 30, 0, 0), (1.6, 30, 0, 0)]}}),
        "roar": (None, {"jaw": {"r": [(0, 0, 0, 0), (0.4, 44, 0, 0), (1.3, 44, 0, 0), (1.8, 0, 0, 0)]}, "head": {"r": [(0, 0, 0, 0), (0.4, -34, 0, 0), (1.3, -34, 0, 0), (1.8, 0, 0, 0)]}, **{m: {"s": [(0, 1), (0.4, 1.5), (1.3, 1.5), (1.8, 1)]} for m in mane}}),
        "die": (None, {n: {"l": [(0, 0, 0, 0), (1.8, 0, 0, 0), (3, (i % 3 - 1) * 2.5, (i % 2) * 2 - 1, 2.0)], "r": [(0, 0, 0, 0), (1.8, 0, 0, 0), (3, 200, 160, 0)]} for i, n in enumerate(("chest", "belly", "rump", "legFL", "legFR", "legBL", "legBR"))}),
    })
    k.empty("weak", (0, 0.45, 2.92), "core")
    return dict(reach=1.1)


def hiv(k):
    """H.I.V., the Hacker-Invaded Virus: a hooded hacker who drives a walking virus."""
    red, dk, hood, cy = S("#d81f3f", 0.26), S("#8f1030", 0.35), S("#23283e", 0.75, tex="weave"), glow("#ff3a4d")
    k.bone("root", (0, 0, 0))
    k.bone("body", (0, 0, 1.9), "root")
    k.ball(red, (1.35, 1.25, 0.95), (0, 0, 1.9), bone="body", sub=4)
    for i in range(22):
        u = 1 - 2 * (i + 0.5) / 22
        a = i * 2.399963
        q = math.sqrt(1 - u * u)
        d = (q * math.cos(a), q * math.sin(a), u)
        if u > 0.55 or (d[1] < -0.45 and abs(u) < 0.6):
            continue
        p = [(1.35 * d[0] * f, 1.25 * d[1] * f, 1.9 + 0.95 * d[2] * f) for f in (0.92, 1.34)]
        k.tube(dk, p, [0.17, 0.09], 8, "body", sub=1)
        k.ball(S("#ffb03c", 0.25, 0, 0.5), 0.15, p[1], bone="body", sub=2)
    k.ball(BLACK, (0.72, 0.3, 0.38), (0, -1.05, 1.72), bone="body")
    virus_core(k, (0, -1.5, 1.8), 0.42, "body")
    k.bone("jaw", (0, -1.0, 1.6), "body")
    for i in range(8):
        t = (i + 0.5) / 8 * 2 - 1
        k.cyl(TOOTH, 0.09, 0.26, (t * 0.62, -1.3 + abs(t) * 0.16, 1.94 - abs(t) * 0.06), (180, 0, 0), 0.005, 8, 0, "body")
        k.cyl(TOOTH, 0.08, 0.2, (t * 0.56, -1.28 + abs(t) * 0.15, 1.52 + abs(t) * 0.05), n=8, r2=0.005, bev=0, bone="jaw")
    for s in (1, -1):
        eye(k, (0.62 * s, -0.92, 2.32), 0.24, "body", "#ffb03c", brow=(dk, 24))
    # The cockpit: hacker, keyboard and screens
    k.cyl(DARK, 0.78, 0.24, (0, 0.05, 2.78), n=28, bone="body")
    k.ring(cy, 0.76, 0.035, (0, 0.05, 2.88), (0, 0, 0), 32, 6, "body")
    k.bone("hacker", (0, 0.1, 2.85), "body")
    k.lathe(hood, [(0.55, 0), (0.6, 0.25), (0.5, 0.7), (0.3, 0.95), (0.2, 1.0)], (0, 0.15, 2.85), n=20, bone="hacker")
    k.bone("head", (0, 0.1, 3.8), "hacker")
    k.ball(hood, (0.44, 0.46, 0.5), (0, 0.12, 4.08), bone="head", sub=4)
    k.plate(hood, [(-0.2, 0), (0.2, 0), (0, 0.42)], 0.34, (0, 0.24, 4.36), (-22, 0, 0), 0.08, "head")
    k.ball(BLACK, (0.32, 0.2, 0.36), (0, -0.2, 4.04), bone="head")
    for s in (1, -1):
        k.box(cy, (0.17, 0.05, 0.07), (0.13 * s, -0.39, 4.12), (0, -20 * s, 0), 0.015, bone="head")
    k.tube(cy, [(-0.15, -0.36, 3.93), (-0.07, -0.4, 3.88), (0, -0.4, 3.93), (0.07, -0.4, 3.88), (0.15, -0.36, 3.93)], 0.018, 6, "head", sub=1)
    k.box(DARK, (1.0, 0.36, 0.08), (0, -0.62, 3.2), (24, 0, 0), 0.03, bone="body")
    for i in range(24):
        k.box(cy if i % 7 == 0 else STEEL, (0.07, 0.06, 0.04), (-0.4 + (i % 8) * 0.115, -0.72 + (i // 8) * 0.1, 3.21 + (i // 8) * 0.045), (24, 0, 0), 0.01, 1, "body")
    for s, sx in (("L", 1), ("R", -1)):
        k.bone("arm" + s, (0.48 * sx, 0.1, 3.5), "hacker")
        k.tube(hood, [(0.45 * sx, 0.1, 3.55), (0.72 * sx, -0.15, 3.3), (0.36 * sx, -0.55, 3.32)], [0.17, 0.15, 0.12], 10, "arm" + s, sub=4)
        k.ball(S("#5fd68a", 0.4), 0.14, (0.33 * sx, -0.62, 3.32), bone="arm" + s, sub=2)
        k.bone("screen" + s, (1.2 * sx, 0.2, 3.7), "body")
        k.tube(STEEL, [(0.6 * sx, 0.4, 2.8), (1.1 * sx, 0.4, 3.2), (1.2 * sx, 0.25, 3.6)], 0.05, 8, "screen" + s)
        k.box(DARK, (0.95, 0.1, 0.66), (1.25 * sx, 0.1, 3.8), (0, 0, 24 * sx), 0.04, bone="screen" + s)
        k.box(S("#ff3a4d", 0.3, 0, 0.8), (0.85, 0.1, 0.55), (1.25 * sx - 0.008 * sx, 0.085, 3.8), (0, 0, 24 * sx), 0.02, bone="screen" + s)
        for i in range(4):
            k.box(BLACK, (0.6 - i * 0.11, 0.1, 0.035), (1.2 * sx - 0.02 * sx, 0.07, 3.97 - i * 0.11), (0, 0, 24 * sx), 0.008, 1, "screen" + s)
    walk = {}
    for i in range(6):
        sx = 1 if i % 2 else -1
        y = (-0.75, 0.05, 0.85)[i // 2]
        n = f"leg{i}"
        k.bone(n, (1.0 * sx, y * 0.7, 1.75), "body")
        p = [(0.95 * sx, y * 0.7, 1.75), (1.9 * sx, y * 1.25, 2.65), (2.5 * sx, y * 1.9, 0.12)]
        k.tube(STEEL, [p[0], p[1]], [0.14, 0.12], 10, n, sub=1)
        k.tube(DARK, [p[1], p[2]], [0.13, 0.05], 10, n, sub=1)
        k.ball(GOLD, 0.2, p[1], bone=n, sub=2)
        k.cyl(cy, 0.16, 0.06, (p[1][0] * 0.99, p[1][1], p[1][2]), (90, 0, 0), n=12, bone=n)
        k.ball(GOLD, 0.11, p[2], bone=n, sub=2)
        ph = 0.5 * ((i // 2 + i) % 2)
        walk[n] = {"r": lambda t, p=ph, q=sx: (0, -q * 15 * max(0, math.cos(TAU * (t + p))), q * 14 * math.sin(TAU * (t + p)))}
    typing = {"armL": {"r": wave(5, "x", 0, 0, 4)}, "armR": {"r": wave(-5, "x", 0, 0, 4)}, "head": {"r": wave(6, "z")}, "screenL": {"r": wave(4, "z")}, "screenR": {"r": wave(-4, "z")}}
    up = {f"leg{i}": {"r": [(0, 0, 0, 0), (0.6, 0, (-28 if i % 2 else 28), 0), (1, 0, (-32 if i % 2 else 32), 0)]} for i in (0, 1)}
    boss_clips(k, "body", {
        "idle": (None, {**typing, "jaw": {"r": wave(5, "x", 0, 6)}}), "move": (0.9, {**walk, **typing}), "tell": (None, {**up, "jaw": {"r": [(0, 0, 0, 0), (1, 24, 0, 0)]}, "head": {"r": [(0, 0, 0, 0), (1, 14, 0, 0)]}}),
        "slam": (None, {"leg0": {"r": [(0, 0, 32, 0), (0.18, 0, -6, 0), (1, 0, 0, 0)]}, "leg1": {"r": [(0, 0, -32, 0), (0.18, 0, 6, 0), (1, 0, 0, 0)]}}),
        "shoot": (None, {"jaw": {"r": [(0, 0, 0, 0), (0.25, 34, 0, 0), (0.6, 30, 0, 0), (0.8, 0, 0, 0)]}, "armR": {"r": [(0, 0, 0, 0), (0.25, -40, 0, 0), (0.35, 0, 0, 0), (0.8, 0, 0, 0)]}}),
        "special": (None, {"armL": {"r": [(0, 0, 0, 0), (0.3, -100, 0, 0), (1.2, -110, 0, 0), (1.6, 0, 0, 0)]}, "armR": {"r": [(0, 0, 0, 0), (0.3, -100, 0, 0), (1.2, -110, 0, 0), (1.6, 0, 0, 0)]}, "head": {"r": [(0, 0, 0, 0), (0.3, -24, 0, 0), (1.2, -24, 0, 0), (1.6, 0, 0, 0)]}, "screenL": {"s": [(0, 1), (0.5, 1.3), (1.2, 1.3), (1.6, 1)]}, "screenR": {"s": [(0, 1), (0.5, 1.3), (1.2, 1.3), (1.6, 1)]}}),
        "stun": (None, {"body": {"l": [(0, 0, 0, -0.9), (1.6, 0, 0, -0.9)], "r": wave(6, "y")}, "core": popped(), "jaw": {"r": [(0, 46, 0, 0), (1.6, 46, 0, 0)]}, "hacker": {"r": wave(12, "y", 0, 0)}, "head": {"r": lambda t: (26, 14 * math.sin(TAU * t), 0)}, "armL": {"r": [(0, 30, 0, 0), (1.6, 30, 0, 0)]}, "armR": {"r": [(0, 30, 0, 0), (1.6, 30, 0, 0)]}, **{f"leg{i}": {"r": [(0, 0, 16 if i % 2 else -16, 0), (1.6, 0, 16 if i % 2 else -16, 0)]} for i in range(6)}}),
        "roar": (None, {"jaw": {"r": [(0, 0, 0, 0), (0.4, 40, 0, 0), (1.3, 40, 0, 0), (1.8, 0, 0, 0)]}, "armL": {"r": [(0, 0, 0, 0), (0.4, -120, 0, 0), (1.3, -120, 0, 0), (1.8, 0, 0, 0)]}, "armR": {"r": [(0, 0, 0, 0), (0.4, -120, 0, 0), (1.3, -120, 0, 0), (1.8, 0, 0, 0)]}}),
    })
    k.empty("weak", (0, -1.6, 1.8), "body")
    return dict(reach=1.1)


def master(k):
    """THE MASTER CORRUPTOR: a cracked monitor skull on a trunk of stolen cables, with two huge claws."""
    dk, pu, lit, li2 = S("#1d1430", 0.25, 0.3), S("#4a2a8a", 0.28, 0.2), glow("#ff3ad6"), glow("#8a5aff")
    k.bone("root", (0, 0, 0))
    k.bone("body", (0, 0, 2.4), "root")
    cols = ["#1d1430", "#4a2a8a", "#7a1f6a", "#2a2f5a", "#1d1430", "#6a2ab0"]
    for i in range(18):  # trunk of cables
        a = i * TAU / 18
        r0, r1 = 1.7 + 0.35 * (i % 3), 0.75
        k.tube(S(cols[i % 6], 0.35), [(r0 * 1.7 * math.cos(a), r0 * 1.7 * math.sin(a), -0.2), (r0 * math.cos(a + 0.3), r0 * math.sin(a + 0.3), 0.7), (r1 * math.cos(a + 0.7), r1 * math.sin(a + 0.7), 2.0), (0.6 * math.cos(a + 1), 0.6 * math.sin(a + 1), 3.6)], [0.2, 0.2, 0.17, 0.15], 8, "body", blend=("root", "z", 1.8, 0.2), sub=4)
    k.lathe(dk, [(0.6, 0), (1.15, 0.3), (1.25, 0.8), (0.9, 1.25), (0.5, 1.4)], (0, 0, 3.0), n=26, bone="body")
    virus_core(k, (0, -1.1, 3.6), 0.42, "body")
    for n, q in (("shutL", 1), ("shutR", -1)):
        k.bone(n, (0.3 * q, -1.4, 3.6), "body")
        arc = [(0.62 * math.sin(math.radians(b)) * q, 0.62 * math.cos(math.radians(b))) for b in range(0, 181, 15)]
        k.plate(STEEL, [(0.015 * q, 0.62), *arc[1:-1], (0.015 * q, -0.62)][::q], 0.14, (0, -1.5, 3.6), r=0.03, bone=n)
        for b in (35, 90, 145):
            k.ball(GOLD, 0.06, (0.46 * math.sin(math.radians(b)) * q, -1.58, 3.6 + 0.46 * math.cos(math.radians(b))), bone=n, sub=1)
        k.box(lit, (0.035, 0.05, 0.9), (0.05 * q, -1.58, 3.6), r=0.01, seg=1, bone=n)
    k.ring(STEEL, 0.52, 0.09, (0, -1.02, 3.6), (90, 0, 0), 28, 8, "body")
    for s in (1, -1):
        for i in range(3):
            k.tube(pu, [(0.3 * s, -0.9, 3.3 + i * 0.32), (0.95 * s, -0.95, 3.35 + i * 0.34), (1.25 * s, -0.2, 3.3 + i * 0.36)], [0.07, 0.11, 0.09], 8, "body")
    k.bone("head", (0, 0, 4.6), "body")
    k.box(dk, (3.5, 1.9, 2.3), (0, 0, 5.8), r=0.32, seg=4, bone="head")
    k.box(pu, (3.0, 1.0, 1.8), (0, 0.9, 5.8), r=0.3, seg=3, bone="head")
    k.box(S("#120a24", 0.08), (3.0, 0.3, 1.45), (0, -0.88, 5.95), r=0.12, seg=3, bone="head")
    for s in (1, -1):
        k.plate(lit, [(-0.55, 0.05), (0.5, 0.32), (0.42, -0.2), (-0.25, -0.26)][::s], 0.16, (0.72 * s, -1.02, 6.05), (0, 0, 0), 0.03, "head") if s > 0 else k.plate(lit, [(0.55, 0.05), (-0.5, 0.32), (-0.42, -0.2), (0.25, -0.26)], 0.16, (-0.72, -1.02, 6.05), r=0.03, bone="head")
        k.ball(BLACK, (0.1, 0.1, 0.16), (0.7 * s, -1.11, 6.02), bone="head", sub=2)
        k.tube(pu, [(1.5 * s, 0, 6.7), (2.2 * s, -0.1, 7.3), (2.1 * s, -0.5, 8.1), (1.7 * s, -0.7, 8.5)], [0.4, 0.34, 0.2, 0.02], 12, "head", sub=5)  # horns
        k.ring(lit, 0.36, 0.05, (2.05 * s, -0.06, 7.1), (0, 50 * s, 0), 20, 6, "head")
        for i in range(3):
            k.box(li2, (0.06, 0.9, 0.09), (1.77 * s, -0.1, 5.5 + i * 0.28), r=0.02, seg=1, bone="head")
    crack = [(-0.5, 6.62), (-0.25, 6.3), (-0.38, 6.05), (0.02, 5.7), (-0.1, 5.4), (0.2, 5.24)]
    k.tube(S("#fff0ff", 0.2, 0, 1), [(x, -1.05, z) for x, z in crack], 0.035, 6, "head", sub=1)
    k.tube(li2, [(x * 0.8 + 0.5, -1.05, z * 0.6 + 2.5) for x, z in crack[1:4]], 0.022, 6, "head", sub=1)
    for i in range(7):  # crown of broken shards
        x = (i - 3) * 0.44
        h = 0.95 - abs(i - 3) * 0.12
        k.cyl(li2 if i % 2 else pu, 0.2, h, (x, 0.1 + 0.1 * (i % 2), 6.95 + h / 2), (0, x * 9, 0), 0.02, 6, 0, "head", smooth=False)
    k.bone("jaw", (0, 0, 4.95), "head")
    k.box(pu, (2.8, 1.5, 0.5), (0, -0.1, 4.5), r=0.16, seg=3, bone="jaw")
    for i in range(8):
        x = (i - 3.5) * 0.34
        k.box(TOOTH, (0.28, 0.22, 0.36), (x, -0.88, 5.02), r=0.05, bone="head", taper=(1, 1))
        k.box(TOOTH, (0.28, 0.22, 0.34), (x, -0.8, 4.8), r=0.05, bone="jaw")
    for s, sx in (("L", 1), ("R", -1)):
        k.bone("arm" + s, (1.2 * sx, 0, 3.9), "body")
        k.bone("hand" + s, (3.4 * sx, -1.2, 2.6), "arm" + s)
        for j in range(3):
            o = (j - 1) * 0.16
            k.tube(S(cols[j * 2], 0.35), [(1.1 * sx, o, 4.0 + o), (2.3 * sx, 0.2 + o, 4.5), (3.2 * sx, -0.6 + o, 3.6), (3.4 * sx, -1.1, 2.9 + o)], 0.17, 8, "arm" + s, sub=4)
        k.ball(pu, 0.5, (1.25 * sx, 0, 4.0), bone="arm" + s)
        k.box(dk, (1.1, 0.7, 1.0), (3.4 * sx, -1.2, 2.45), r=0.24, seg=3, bone="hand" + s)
        k.cyl(lit, 0.26, 0.74, (3.4 * sx, -1.2, 2.45), (90, 0, 0), n=20, bone="hand" + s)
        for i in range(4):
            x = 3.4 * sx + (i - 1.5) * 0.3
            k.tube(pu, [(x, -1.25, 2.05), (x, -1.55, 1.6), (x, -1.4, 1.05)], [0.16, 0.14, 0.12], 9, "hand" + s)
            k.cyl(li2, 0.11, 0.5, (x, -1.28, 0.82), (194, 0, 0), 0.01, 8, 0, "hand" + s)
    H = lambda a: {**{b + "L": v for b, v in a.items()}, **{b + "R": {kk: [(p[0], -p[1], p[2], p[3]) if kk == "l" else (p[0], p[1], -p[2], -p[3]) for p in v] for kk, v in d.items()} for b, d in a.items()}}
    sway = {"armL": {"r": wave(5, "x")}, "armR": {"r": wave(-5, "x")}, "handL": {"r": wave(7, "x", 0.2)}, "handR": {"r": wave(-7, "x", 0.2)}}
    boss_clips(k, "body", {
        "idle": (2.4, {**sway, "head": {"r": wave(4, "y"), "l": wave(0.08, "z", 0.2)}, "jaw": {"r": wave(4, "x", 0, 5)}}), "move": (None, sway),
        "tell": (None, H({"arm": {"r": [(0, 0, 0, 0), (0.6, -70, -20, 0), (1, -76, -22, 0)]}, "hand": {"r": [(0, 0, 0, 0), (0.6, -40, 0, 0), (1, -40, 0, 0)]}})),
        "slam": (None, H({"arm": {"r": [(0, -76, -22, 0), (0.18, 24, 8, 0), (0.55, 24, 8, 0), (1, 0, 0, 0)]}, "hand": {"r": [(0, -40, 0, 0), (0.18, 20, 0, 0), (0.55, 20, 0, 0), (1, 0, 0, 0)]}})),
        "shoot": (None, {"head": {"r": [(0, 0, 0, 0), (0.25, -16, 0, 0), (0.36, 14, 0, 0), (0.8, 0, 0, 0)]}, "jaw": {"r": [(0, 0, 0, 0), (0.25, 30, 0, 0), (0.6, 30, 0, 0), (0.8, 0, 0, 0)]}}),
        "special": (None, {**H({"arm": {"r": [(0, 0, 0, 0), (0.4, -30, -70, 0), (1.2, -34, -74, 0), (1.6, 0, 0, 0)]}}), "head": {"r": [(0, 0, 0, 0), (0.4, -22, 0, 0), (1.2, -22, 0, 0), (1.6, 0, 0, 0)]}}),
        "stun": (None, {**H({"arm": {"r": [(0, 26, 0, 0), (1.6, 26, 0, 0)]}}), "head": {"r": lambda t: (-24, 9 * math.sin(TAU * t), 0), "l": [(0, 0, 0.35, 0), (1.6, 0, 0.35, 0)]}, "jaw": {"r": [(0, 26, 0, 0), (1.6, 26, 0, 0)]}, "core": popped(1.3), "shutL": {"l": [(0, 0.85, 0.12, 0), (1.6, 0.85, 0.12, 0)], "r": [(0, 0, 0, 34), (1.6, 0, 0, 34)]}, "shutR": {"l": [(0, -0.85, 0.12, 0), (1.6, -0.85, 0.12, 0)], "r": [(0, 0, 0, -34), (1.6, 0, 0, -34)]}}),
        "roar": (None, {**H({"arm": {"r": [(0, 0, 0, 0), (0.4, -20, -60, 0), (1.3, -20, -60, 0), (1.8, 0, 0, 0)]}}), "jaw": {"r": [(0, 0, 0, 0), (0.4, 36, 0, 0), (1.3, 36, 0, 0), (1.8, 0, 0, 0)]}, "head": {"r": [(0, 0, 0, 0), (0.4, -24, 0, 0), (1.3, -24, 0, 0), (1.8, 0, 0, 0)]}}),
        "die": (4.0, {"head": {"r": lambda t: (40 * t, 12 * math.sin(TAU * t * 9) * (1 - t), 0)}, "shutL": {"l": [(0, 0.85, 0.12, 0), (4, 0.85, 0.12, 0)]}, "shutR": {"l": [(0, -0.85, 0.12, 0), (4, -0.85, 0.12, 0)]}, "core": {"s": [(0, 1), (2, 2.4), (3.4, 4), (4, 0.1)]}, "body": {"r": lambda t: (12 * t, 6 * math.sin(TAU * t * 8) * (1 - t), 0), "l": lambda t: (0.1 * math.sin(TAU * t * 13), 0, -1.6 * t * t), "s": [(0, 1), (3.4, 1), (3.6, 1.12), (4, 0.02)]}}),
    })
    k.empty("weak", (0, -1.5, 3.6), "body")
    return dict(reach=1.3)


MODELS = {"boss_trojan_horse": trojan, "boss_email_scam": email, "boss_binary_beast": binary, "boss_hiv": hiv, "boss_master_corruptor": master}

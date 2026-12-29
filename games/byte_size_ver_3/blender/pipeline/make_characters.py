"""Byte in five sizes, Pip the LED and the firewall armor."""
import math
from bskit import S, wave, bounce, squash, spin

DARK = S("#1b2033", 0.5)
JOINT = S("#2a3050", 0.6, tex="weave")
WHITE = S("#f4f6fb", 0.34)
GOLD = S("#ffc648", 0.24, 1.0, tex="metal")
STEEL = S("#c9d2e2", 0.26, 1.0, tex="metal")
COPPER = S("#ff9a5c", 0.28, 1.0, tex="metal")

FORMS = {
    "byte": dict(shell=S("#eef1fb", 0.3), trim=S("#8f9df0", 0.35), suit=S("#2b3f8f", 0.55, tex="weave"), glow=S("#35d8ff", 0.3, 0, 1), shoe=S("#4a63e8", 0.4)),
    "kilobyte": dict(shell=S("#1fb877", 0.36), trim=S("#ffb13d", 0.34), suit=S("#14523f", 0.55, tex="weave"), glow=S("#8dff5a", 0.3, 0, 1), shoe=S("#9be23c", 0.4)),
    "megabyte": dict(shell=S("#8a48e8", 0.28), trim=S("#ff7fd0", 0.32), suit=S("#3c1f7a", 0.55, tex="weave"), glow=S("#ff6ae0", 0.3, 0, 1), shoe=S("#ff8fd2", 0.4)),
    "gigabyte": dict(shell=S("#ff8a3c", 0.24, 0.25), trim=S("#dfe6f2", 0.22, 1.0, tex="metal"), suit=S("#5a2436", 0.5, tex="weave"), glow=S("#ffb02e", 0.3, 0, 1), shoe=S("#ff5b3a", 0.36)),
    "terabyte": dict(shell=S("#fbfaf4", 0.16, 0.05), trim=S("#ffc83d", 0.18, 1.0, tex="metal"), suit=S("#24408f", 0.45, tex="weave"), glow=S("#7af4ff", 0.3, 0, 1), shoe=S("#ffd25a", 0.22, 0.9, tex="metal")),
}


def rig(k):
    B = k.bone
    B("root", (0, 0, 0))
    B("hips", (0, 0, 0.33), "root")
    B("chest", (0, 0, 0.4), "hips")
    B("head", (0, 0, 0.56), "chest")
    B("top", (0, 0.02, 1.1), "head")
    for s, x in (("L", 1), ("R", -1)):
        B("arm" + s, (0.2 * x, 0, 0.52), "chest")
        B("fore" + s, (0.275 * x, 0, 0.415), "arm" + s)
        B("hand" + s, (0.32 * x, -0.01, 0.31), "fore" + s)
        B("leg" + s, (0.095 * x, 0, 0.32), "hips")
        B("shin" + s, (0.1 * x, 0, 0.21), "leg" + s)
        B("foot" + s, (0.1 * x, 0.01, 0.1), "shin" + s)
        B("wing" + s, (0.12 * x, 0.2, 0.55), "chest")


def hands(k):
    """The left glove is open. The right one is a fist around the grip of the gun, which sits at GRIP (see Hero.setWeapon)."""
    k.cyl(WHITE, 0.064, 0.05, (0.318, -0.01, 0.318), (0, -20, 0), 0.07, 14, 0.015, "handL")
    k.ball(WHITE, (0.072, 0.078, 0.07), (0.335, -0.012, 0.262), (0, -15, 0), 2, "handL")
    for i, y in enumerate((-0.052, -0.004, 0.044)):
        k.tube(WHITE, [(0.352, y - 0.004, 0.232), (0.357, y - 0.006, 0.196), (0.336, y - 0.008, 0.172)], [0.027, 0.028, 0.024], 8, "handL", sub=2)
    k.tube(WHITE, [(0.31, -0.055, 0.262), (0.292, -0.092, 0.236), (0.296, -0.105, 0.205)], [0.027, 0.027, 0.022], 8, "handL", sub=2)
    # With the arm down the barrel points at the floor, and the grip runs from front (-y) to back
    k.cyl(WHITE, 0.064, 0.05, (-0.318, -0.01, 0.318), (0, 20, 0), 0.07, 14, 0.015, "handR")
    k.ball(WHITE, (0.07, 0.085, 0.05), (-0.328, 0.012, 0.292), bone="handR", sub=2)
    k.ball(WHITE, (0.036, 0.08, 0.055), (-0.372, 0.014, 0.262), bone="handR", sub=2)
    for y in (-0.03, 0.022, 0.072):
        k.tube(WHITE, [(-0.378, y, 0.268), (-0.386, y, 0.226), (-0.36, y, 0.19), (-0.315, y, 0.18), (-0.276, y, 0.196), (-0.268, y, 0.226)], [0.026, 0.029, 0.028, 0.028, 0.027, 0.023], 8, "handR", sub=2)
    k.tube(WHITE, [(-0.29, 0.0, 0.295), (-0.262, -0.028, 0.258), (-0.262, -0.036, 0.208)], [0.03, 0.028, 0.023], 8, "handR", sub=2)


def limbs(k, c, big=1.0):
    m = k.mark()
    # Arm: sleeve, elbow, forearm with a light band, glove
    k.ball(c["trim"], 0.078 * big, (0.2, 0, 0.52), bone="armL", sub=2)
    k.tube(c["suit"], [(0.2, 0, 0.52), (0.24, 0, 0.465), (0.275, 0, 0.415)], [0.052, 0.05, 0.046], 10, "armL")
    k.ball(JOINT, 0.05, (0.275, 0, 0.415), bone="foreL", sub=2)
    k.tube(DARK, [(0.275, 0, 0.415), (0.3, -0.005, 0.365), (0.32, -0.01, 0.315)], [0.046, 0.055, 0.06], 10, "foreL")
    k.ring(c["glow"], 0.058, 0.009, (0.303, -0.006, 0.36), (0, -24, 0), 16, 6, "foreL")
    # Leg and sneaker
    k.tube(c["suit"], [(0.09, 0, 0.35), (0.095, 0, 0.27), (0.1, 0, 0.21)], [0.07, 0.066, 0.058], 10, "legL")
    k.tube(DARK, [(0.1, 0, 0.22), (0.1, 0.004, 0.16), (0.1, 0.008, 0.1)], [0.058, 0.054, 0.056], 10, "shinL")
    k.ring(c["glow"], 0.058, 0.008, (0.1, 0.004, 0.165), (0, 0, 0), 16, 6, "shinL")
    k.cyl(c["shoe"], 0.07, 0.055, (0.1, 0.012, 0.105), n=14, bone="footL")
    k.box(c["shoe"], (0.142, 0.22, 0.09), (0.103, -0.018, 0.07), r=0.04, seg=3, bone="footL", taper=(0.86, 0.72))
    k.ball(WHITE, (0.074, 0.075, 0.052), (0.104, -0.105, 0.052), sub=2, bone="footL")
    k.box(WHITE, (0.156, 0.262, 0.036), (0.103, -0.035, 0.024), r=0.017, bone="footL")
    k.box(c["glow"], (0.16, 0.12, 0.012), (0.103, 0.02, 0.026), r=0.004, seg=1, bone="footL")
    for y in (-0.062, -0.03):
        k.box(WHITE, (0.09, 0.016, 0.016), (0.103, y, 0.118 + (y + 0.062) * 0.35), (-18, 0, 0), 0.006, 1, "footL")
    k.mirror(m)


def torso(k, c, w=0.3, h=0.24):
    k.box(DARK, (w * 0.86, 0.21, 0.12), (0, 0, 0.345), r=0.05, seg=3, bone="hips")
    k.box(c["trim"], (w * 0.9, 0.222, 0.03), (0, 0, 0.395), r=0.012, bone="hips")
    k.box(STEEL, (0.07, 0.03, 0.045), (0, -0.112, 0.392), r=0.01, bone="hips")
    k.box(c["suit"], (w, 0.23, h), (0, 0, 0.5), r=0.07, seg=3, bone="chest", taper=(1.08, 1.05))
    k.box(c["shell"], (w * 0.72, 0.05, h * 0.66), (0, -0.108, 0.515), r=0.024, seg=3, bone="chest")
    k.cyl(c["trim"], 0.045, 0.03, (0, -0.134, 0.52), (90, 0, 0), n=20, bone="chest")
    k.cyl(c["glow"], 0.032, 0.034, (0, -0.136, 0.52), (90, 0, 0), n=20, bone="chest")
    # Power supply on the back
    k.box(DARK, (w * 0.75, 0.09, 0.2), (0, 0.14, 0.5), r=0.03, bone="chest")
    k.box(c["trim"], (w * 0.5, 0.03, 0.12), (0, 0.186, 0.5), r=0.012, bone="chest")
    for z in (0.47, 0.5, 0.53):
        k.box(c["glow"], (w * 0.36, 0.012, 0.012), (0, 0.203, z), r=0.004, seg=1, bone="chest")
    k.cyl(JOINT, 0.06, 0.06, (0, 0, 0.6), n=14, bone="chest")


def screen(k, c, w, h, z, y, frame=None):
    """The face: a glass screen in a recessed frame. The game draws eyes and mouth on it."""
    k.box(frame or DARK, (w + 0.07, 0.07, h + 0.07), (0, y + 0.012, z), r=0.034, seg=3, bone="head")
    k.box(S("#0a1330", 0.08, 0, 0, "face"), (w, 0.05, h), (0, y - 0.01, z), r=0.024, seg=3, bone="head")


def ears(k, c, x, z, r=0.085):
    m = k.mark()
    k.cyl(c["trim"], r, 0.05, (x + 0.015, 0.02, z), (0, 90, 0), n=20, bone="head")
    k.cyl(DARK, r * 0.72, 0.03, (x + 0.036, 0.02, z), (0, 90, 0), n=20, bone="head")
    k.ring(c["glow"], r * 0.5, 0.009, (x + 0.05, 0.02, z), (0, 90, 0), 20, 6, "head")
    k.mirror(m)


def antenna(k, c, x=0.0, h=0.17, tip=0.042, lean=0):
    k.cyl(c["trim"], 0.045, 0.03, (x, 0.02, 1.115), n=14, bone="top")
    k.tube(STEEL, [(x, 0.02, 1.11), (x + lean * 0.4, 0.025, 1.11 + h * 0.5), (x + lean, 0.02, 1.11 + h)], 0.012, 8, "top")
    k.ball(c["glow"], tip, (x + lean, 0.02, 1.12 + h), bone="top", sub=2)


def head_byte(k, c):
    k.box(c["shell"], (0.7, 0.5, 0.54), (0, 0.02, 0.85), r=0.1, seg=4, bone="head", taper=(0.97, 0.95))
    k.box(c["shell"], (0.52, 0.2, 0.4), (0, 0.26, 0.84), r=0.08, seg=3, bone="head")
    for z in (0.76, 0.8, 0.84, 0.88, 0.92):
        k.box(DARK, (0.3, 0.02, 0.016), (0, 0.358, z), r=0.005, seg=1, bone="head")
    screen(k, c, 0.52, 0.36, 0.865, -0.235)
    k.box(c["trim"], (0.12, 0.02, 0.022), (-0.18, -0.228, 0.634), r=0.008, bone="head")
    k.ball(c["glow"], 0.014, (0.2, -0.236, 0.634), bone="head", sub=1)
    k.box(c["trim"], (0.3, 0.3, 0.03), (0, 0.03, 1.108), r=0.014, bone="head")
    ears(k, c, 0.345, 0.85)
    antenna(k, c)


def head_kilobyte(k, c):
    k.box(c["shell"], (0.72, 0.46, 0.52), (0, 0.02, 0.85), r=0.06, seg=3, bone="head")
    k.box(S("#17905f", 0.4, 0, 0, "pcb"), (0.64, 0.05, 0.44), (0, 0.255, 0.85), r=0.02, bone="head")
    k.box(DARK, (0.24, 0.05, 0.2), (0, 0.29, 0.87), r=0.014, bone="head")
    screen(k, c, 0.52, 0.34, 0.85, -0.215)
    m = k.mark()
    for z in (0.68, 0.76, 0.84, 0.92, 1.0):  # chip legs
        k.box(GOLD, (0.05, 0.07, 0.03), (0.372, 0.13, z), r=0.008, seg=1, bone="head")
        k.box(GOLD, (0.022, 0.07, 0.05), (0.392, 0.13, z - 0.02), r=0.006, seg=1, bone="head")
    k.mirror(m)
    ears(k, c, 0.37, 0.86, 0.105)
    k.ring(c["trim"], 0.4, 0.034, (0, 0.02, 0.86), (90, 0, 0), 24, 8, "head", 180, (1, 1.08, 1))  # headset
    m = k.mark()
    antenna(k, c, 0.2, 0.12, 0.034, 0.06)
    k.mirror(m)


def head_megabyte(k, c):
    k.box(c["shell"], (0.72, 0.52, 0.54), (0, 0.02, 0.85), r=0.13, seg=4, bone="head")
    k.box(c["trim"], (0.735, 0.44, 0.07), (0, 0.03, 1.02), r=0.03, bone="head")
    screen(k, c, 0.52, 0.34, 0.83, -0.24)
    # A spinning platter instead of a hat
    k.cyl(DARK, 0.25, 0.04, (0, 0.03, 1.13), n=28, bone="head")
    k.lathe(STEEL, [(0.235, 0), (0.24, 0.012), (0.235, 0.022), (0.06, 0.026)], (0, 0.03, 1.155), n=32, bone="top")
    k.ring(c["glow"], 0.17, 0.008, (0, 0.03, 1.183), (0, 0, 0), 32, 6, "top")
    k.cyl(c["trim"], 0.06, 0.05, (0, 0.03, 1.19), n=18, bone="top")
    k.box(DARK, (0.06, 0.05, 0.012), (0.12, 0.03, 1.184), r=0.004, seg=1, bone="top")
    m = k.mark()
    k.box(c["trim"], (0.07, 0.3, 0.32), (0.365, 0.03, 0.84), r=0.03, seg=3, bone="head")
    for z in (0.76, 0.82, 0.88):
        k.box(c["glow"], (0.02, 0.18, 0.022), (0.4, 0.03, z), r=0.007, seg=1, bone="head")
    k.mirror(m)
    k.cyl(c["shell"], 0.12, 0.08, (0, 0.29, 0.84), (90, 0, 0), n=20, bone="head")
    k.cyl(c["glow"], 0.07, 0.09, (0, 0.295, 0.84), (90, 0, 0), n=20, bone="head")


def head_gigabyte(k, c):
    k.box(c["shell"], (0.74, 0.52, 0.5), (0, 0.02, 0.83), r=0.07, seg=3, bone="head")
    screen(k, c, 0.54, 0.33, 0.82, -0.24, c["trim"])
    k.box(COPPER, (0.62, 0.44, 0.05), (0, 0.03, 1.1), r=0.015, bone="head")
    for i in range(9):  # heatsink fins, highest in the middle
        x = (i - 4) * 0.068
        h = 0.2 - abs(i - 4) * 0.022
        k.box(COPPER, (0.022, 0.4, h), (x, 0.03, 1.11 + h / 2), r=0.007, seg=1, bone="head")
    m = k.mark()
    k.tube(c["trim"], [(0.24, 0.12, 1.1), (0.4, 0.14, 1.06), (0.43, 0.14, 0.86), (0.36, 0.13, 0.7)], 0.034, 10, "head")  # heat pipes
    k.box(DARK, (0.08, 0.2, 0.26), (0.375, -0.02, 0.84), r=0.026, bone="head")
    k.box(c["glow"], (0.02, 0.12, 0.18), (0.413, -0.02, 0.84), r=0.008, seg=1, bone="head")
    k.box(c["trim"], (0.16, 0.05, 0.07), (0.2, -0.262, 1.045), (0, 14, 0), 0.02, bone="head")  # brows
    k.mirror(m)
    k.box(DARK, (0.4, 0.06, 0.28), (0, 0.29, 0.84), r=0.02, bone="head")
    k.ring(c["glow"], 0.1, 0.012, (0, 0.322, 0.84), (90, 0, 0), 24, 6, "head")


def head_terabyte(k, c):
    k.box(c["shell"], (0.74, 0.52, 0.52), (0, 0.02, 0.85), r=0.12, seg=4, bone="head")
    k.box(c["trim"], (0.75, 0.2, 0.09), (0, -0.1, 1.05), r=0.03, bone="head")
    screen(k, c, 0.54, 0.35, 0.835, -0.24, c["trim"])
    # The crown: a golden ring of heat fins with a core
    k.ring(c["trim"], 0.23, 0.03, (0, 0.03, 1.15), n=30, bone="top")
    for i in range(12):
        a = i * math.pi / 6
        h = 0.17 if i % 3 == 0 else 0.1
        k.box(c["trim"], (0.05, 0.022, h), (0.23 * math.cos(a), 0.03 + 0.23 * math.sin(a), 1.16 + h / 2), (0, 0, math.degrees(a) + 90), 0.009, bone="top", taper=(0.3, 0.8))
        if i % 3 == 0:
            k.ball(c["glow"], 0.026, (0.23 * math.cos(a), 0.03 + 0.23 * math.sin(a), 1.18 + h), bone="top", sub=1)
    k.ball(c["glow"], (0.1, 0.1, 0.07), (0, 0.03, 1.15), bone="top")
    ears(k, c, 0.37, 0.86, 0.1)
    m = k.mark()
    for i in range(3):  # swept fins behind the ears
        k.plate(c["trim"], [(0, 0), (0.05, 0.02), (0.2 - i * 0.03, 0.16), (0.02, 0.08)], 0.02, (0.38, 0.1 + i * 0.05, 0.86 + i * 0.05), (0, 0, 35), 0.007, "head")
    # Wings of fiber glass, one bone per side
    for i in range(6):
        a = math.radians(66 - i * 23)
        L = 0.62 - i * 0.055
        p = [(0.12, 0.2, 0.56 - i * 0.018)]
        for t in (0.35, 0.7, 1):
            p.append((0.12 + math.cos(a) * L * t, 0.2 + 0.1 * t, 0.56 + math.sin(a) * L * t + 0.12 * math.sin(t * 3.1)))
        k.tube(c["shell"] if i % 2 == 0 else c["trim"], p, [0.024, 0.034, 0.03, 0.006], 6, "wingL", sub=4)
        k.ball(c["glow"], 0.02, p[-1], bone="wingL", sub=1)
    k.ball(c["trim"], 0.06, (0.12, 0.19, 0.55), bone="wingL", sub=2)
    k.mirror(m)


def clips(k):
    two = lambda name, f: {name + "L": f(0.0), name + "R": f(0.5)}
    HOLD = {"armR": (-22, 0, -4), "foreR": (-62, 0, 0)}  # the gun points forward even when he just stands there

    def hold(d, t0=0, t1=1.0):
        for b, r in HOLD.items():
            d.setdefault(b, {"r": [(t0, *r), (t1, *r)]})
        return d
    k.clip("idle", 2.0, hold({
        "hips": {"l": lambda t: (0, 0, -0.012 + 0.012 * math.sin(2 * math.pi * t))}, "chest": {"r": wave(2.5, "x", 0.1), "s": squash(0.018)},
        "head": {"r": lambda t: (2 * math.sin(2 * math.pi * t), 0, 4 * math.sin(2 * math.pi * t))}, "top": {"r": wave(5, "y", 0.2)},
        "armL": {"r": lambda t: (4 * math.sin(2 * math.pi * t), -10, 0)}, "foreL": {"r": wave(5, "x", 0.1, -16)}, "wingL": {"r": wave(8, "y", 0, -4)}, "wingR": {"r": wave(-8, "y", 0, 4)}}))
    k.clip("idle2", 4.0, hold({  # looks around, scratches his screen, shrugs
        "head": {"r": [(0, 0, 0, 0), (0.4, 0, 0, 38), (1.1, 4, 0, 40), (1.5, 0, 0, -36), (2.1, 4, 6, -38), (2.6, -6, 0, 0), (3.2, 4, 12, 0), (4, 0, 0, 0)]},
        "armL": {"r": [(0, 0, -10, 0), (2.3, 0, -10, 0), (2.7, -128, -14, 24), (3.5, -128, -14, 24), (4, 0, -10, 0)]}, "foreL": {"r": [(0, -16, 0, 0), (2.3, -16, 0, 0), (2.7, -66, 0, 0), (2.9, -80, 0, 0), (3.1, -62, 0, 0), (3.3, -80, 0, 0), (3.5, -66, 0, 0), (4, -16, 0, 0)]},
        "chest": {"r": [(0, 0, 0, 0), (0.5, 0, 0, 10), (1.6, 0, 0, -10), (2.6, 0, 0, 0), (4, 0, 0, 0)]}, "hips": {"l": wave(0.008, "z", 0, -0.008, 2)}}))

    def gait(name, length, leg, knee, arm, lean, hop, sway):
        L = 2 * math.pi
        k.clip(name, length, hold({
            "hips": {"l": lambda t: (0, 0, hop * abs(math.sin(L * t + 0.4)) - hop * 0.6), "r": lambda t: (0, sway * math.sin(L * t), sway * 1.4 * math.sin(L * t))},
            "chest": {"r": lambda t: (lean + 2 * math.sin(2 * L * t), 0, -sway * 2.2 * math.sin(L * t))}, "head": {"r": lambda t: (-lean * 0.7 + 3 * math.sin(2 * L * t + 1), 0, sway * math.sin(L * t))}, "top": {"r": lambda t: (12 * math.sin(2 * L * t), 0, 0)},
            "armL": {"r": lambda t: (arm * math.sin(L * t), -12, 0)}, "foreL": {"r": lambda t: (-48 - 24 * math.sin(L * t + 0.6), 0, 0)}, "armR": {"r": lambda t: (-24 - arm * 0.35 * math.sin(L * t), 0, -4)}, "foreR": {"r": lambda t: (-62 + 8 * math.sin(2 * L * t), 0, 0)},
            **two("leg", lambda p: {"r": lambda t, p=p: (-lean * 0.4 - leg * math.sin(L * (t + p)), 0, 0)}), **two("shin", lambda p: {"r": lambda t, p=p: (knee * max(0, math.cos(L * (t + p))) + 6, 0, 0)}), **two("foot", lambda p: {"r": lambda t, p=p: (18 * math.sin(L * (t + p) + 0.9), 0, 0)}),
            "wingL": {"r": wave(12, "y", 0, 8, 2)}, "wingR": {"r": wave(-12, "y", 0, -8, 2)}}))
    # A leg swings forward with a negative x rotation and a knee bends with a positive one
    gait("walk", 0.8, 30, 42, 26, 4, 0.03, 3)
    gait("run", 0.5334, 52, 88, 58, 13, 0.075, 5)
    k.clip("jump", 0.4, hold({"hips": {"l": [(0, 0, 0, -0.06), (0.1, 0, 0, 0.02), (0.4, 0, 0, 0)]}, "chest": {"r": [(0, 14, 0, 0), (0.12, -8, 0, 0), (0.4, -4, 0, 0)]}, "head": {"r": [(0, 8, 0, 0), (0.12, -14, 0, 0), (0.4, -8, 0, 0)]},
        "armL": {"r": [(0, 30, -10, 0), (0.13, -150, -20, 0), (0.4, -140, -24, 0)]}, "foreL": {"r": [(0, -30, 0, 0), (0.13, -20, 0, 0), (0.4, -26, 0, 0)]},
        "legL": {"r": [(0, -40, 0, 0), (0.12, 14, 0, 0), (0.4, -48, 0, 0)]}, "shinL": {"r": [(0, 70, 0, 0), (0.12, 6, 0, 0), (0.4, 66, 0, 0)]}, "legR": {"r": [(0, -40, 0, 0), (0.12, 20, 0, 0), (0.4, 18, 0, 0)]}, "shinR": {"r": [(0, 70, 0, 0), (0.12, 10, 0, 0), (0.4, 40, 0, 0)]}, "footR": {"r": [(0, 0, 0, 0), (0.4, 30, 0, 0)]},
        "wingL": {"r": [(0, 0, 20, 0), (0.15, 0, -40, 0), (0.4, 0, -20, 0)]}, "wingR": {"r": [(0, 0, -20, 0), (0.15, 0, 40, 0), (0.4, 0, 20, 0)]}}), False)
    k.clip("fall", 0.5334, hold({"chest": {"r": wave(3, "x", 0, 6)}, "head": {"r": wave(3, "x", 0.3, 10)}, "armL": {"r": lambda t: (-120 + 22 * math.sin(2 * math.pi * t), -34, 0)}, "foreL": {"r": wave(16, "x", 0.2, -26)},
        "legL": {"r": wave(12, "x", 0, -30)}, "shinL": {"r": wave(10, "x", 0.1, 44)}, "legR": {"r": wave(-12, "x", 0, 6)}, "shinR": {"r": wave(10, "x", 0.6, 34)}, "top": {"r": wave(10, "x", 0, -10, 2)}, "wingL": {"r": wave(26, "y", 0, -16, 1)}, "wingR": {"r": wave(-26, "y", 0, 16, 1)}}))
    k.clip("double", 0.4667, hold({"root": {}, "hips": {"r": [(0, 0, 0, 0), (0.12, 100, 0, 0), (0.24, 200, 0, 0), (0.36, 310, 0, 0), (0.4667, 360, 0, 0)], "l": [(0, 0, 0, 0), (0.2, 0, 0, 0.18), (0.4667, 0, 0, 0)]},
        "legL": {"r": [(0, -30, 0, 0), (0.15, -100, 0, 0), (0.32, -100, 0, 0), (0.4667, -20, 0, 0)]}, "legR": {"r": [(0, 0, 0, 0), (0.15, -100, 0, 0), (0.32, -100, 0, 0), (0.4667, 10, 0, 0)]}, "shinL": {"r": [(0, 40, 0, 0), (0.15, 110, 0, 0), (0.32, 110, 0, 0), (0.4667, 40, 0, 0)]}, "shinR": {"r": [(0, 40, 0, 0), (0.15, 110, 0, 0), (0.32, 110, 0, 0), (0.4667, 40, 0, 0)]},
        "armL": {"r": [(0, -120, -20, 0), (0.15, -60, 0, 0), (0.4667, -110, -40, 0)]}, "foreL": {"r": [(0, -20, 0, 0), (0.15, -90, 0, 0), (0.4667, -20, 0, 0)]}, "chest": {"r": [(0, 0, 0, 0), (0.15, 22, 0, 0), (0.4667, 0, 0, 0)]}}), False)
    k.clip("land", 0.3334, hold({"hips": {"l": [(0, 0, 0, -0.03), (0.07, 0, 0, -0.13), (0.3334, 0, 0, 0)]}, "chest": {"r": [(0, 6, 0, 0), (0.07, 24, 0, 0), (0.3334, 0, 0, 0)], "s": [(0, 1, 1, 1), (0.07, 1.1, 1.1, 0.84), (0.2, 0.97, 0.97, 1.05), (0.3334, 1, 1, 1)]}, "head": {"r": [(0, 0, 0, 0), (0.09, 16, 0, 0), (0.3334, 0, 0, 0)]}, "armL": {"r": [(0, -60, -60, 0), (0.09, 10, -58, 0), (0.3334, 0, -10, 0)]},
        **{b + s: {"r": [(0, a * 0.3, 0, 0), (0.07, a, 0, 0), (0.3334, 0, 0, 0)]} for s in "LR" for b, a in (("leg", -62), ("shin", 104), ("foot", -42))}}), False)
    k.clip("shoot", 0.2667, {"armR": {"r": [(0, -88, 0, 8), (0.06, -98, 0, 8), (0.2667, -88, 0, 8)]}, "foreR": {"r": [(0, -4, 0, 0), (0.06, -26, 0, 0), (0.2667, -4, 0, 0)]}, "handR": {"r": [(0, 2, 0, 0), (0.06, -8, 0, 0), (0.2667, 2, 0, 0)]}, "chest": {"r": [(0, 2, 0, 14), (0.06, -4, 0, 20), (0.2667, 2, 0, 14)]}, "head": {"r": [(0, 0, 0, -14), (0.06, 3, 0, -18), (0.2667, 0, 0, -14)]}, "armL": {"r": [(0, -62, 16, -22), (0.2667, -62, 16, -22)]}, "foreL": {"r": [(0, -50, 0, -26), (0.2667, -50, 0, -26)]}})
    k.clip("swap", 0.4, {"armR": {"r": [(0, -22, 0, -4), (0.12, -150, 0, -10), (0.28, -120, 0, 0), (0.4, -22, 0, -4)]}, "foreR": {"r": [(0, -62, 0, 0), (0.12, -110, 0, 0), (0.28, -20, 0, 0), (0.4, -62, 0, 0)]}, "handR": {"r": [(0, 0, 0, 0), (0.4, -360, 0, 0)]}, "head": {"r": [(0, 0, 0, 0), (0.15, -12, 0, 16), (0.4, 0, 0, 0)]}}, False)
    k.clip("hurt", 0.4, hold({"hips": {"l": [(0, 0, 0, 0), (0.08, 0, 0.12, 0.05), (0.4, 0, 0, 0)]}, "chest": {"r": [(0, 0, 0, 0), (0.08, -30, 0, 14), (0.4, 0, 0, 0)]}, "head": {"r": [(0, 0, 0, 0), (0.08, -24, 10, -20), (0.2, 14, -8, 10), (0.4, 0, 0, 0)]}, "armL": {"r": [(0, 0, -10, 0), (0.08, -70, -80, 0), (0.4, 0, -10, 0)]}, "legL": {"r": [(0, 0, 0, 0), (0.08, -46, 0, 0), (0.4, 0, 0, 0)]}, "legR": {"r": [(0, 0, 0, 0), (0.08, -20, 0, 0), (0.4, 0, 0, 0)]}}), False)
    k.clip("defeat", 1.6, {"hips": {"l": [(0, 0, 0, 0), (0.2, 0, 0.1, 0.3), (0.55, 0, 0.35, -0.2), (0.7, 0, 0.36, -0.14), (0.85, 0, 0.36, -0.2), (1.6, 0, 0.36, -0.2)], "r": [(0, 0, 0, 0), (0.2, -40, 0, 0), (0.55, -88, 0, 0), (0.7, -80, 0, 0), (0.85, -88, 0, 0), (1.6, -88, 0, 0)]},
        "armL": {"r": [(0, 0, -10, 0), (0.3, -120, -60, 0), (0.6, -20, -80, 0), (1.6, -20, -80, 0)]}, "armR": {"r": [(0, 0, 10, 0), (0.3, -120, 60, 0), (0.6, -20, 80, 0), (1.6, -20, 80, 0)]}, "legL": {"r": [(0, 0, 0, 0), (0.3, -60, 0, 0), (0.6, -10, -14, 0), (0.9, -40, -14, 0), (1.05, -6, -14, 0), (1.6, -6, -14, 0)]}, "legR": {"r": [(0, 0, 0, 0), (0.3, -40, 0, 0), (0.6, -6, 14, 0), (1.6, -6, 14, 0)]}, "head": {"r": [(0, 0, 0, 0), (0.3, 20, 0, 0), (0.6, -10, 0, 0), (0.9, 0, 0, 18), (1.6, 0, 0, 18)]}}, False)
    k.clip("victory", 1.3334, {"hips": {"l": lambda t: (0, 0, 0.26 * max(0, math.sin(4 * math.pi * t)) - 0.05 * max(0, -math.sin(4 * math.pi * t))), "r": lambda t: (0, 0, 14 * math.sin(2 * math.pi * t))}, "armR": {"r": lambda t: (-160 + 14 * math.sin(4 * math.pi * t), 10, 0)}, "foreR": {"r": wave(14, "x", 0, -18, 2)}, "armL": {"r": lambda t: (-150 - 16 * math.sin(4 * math.pi * t), -14, 0)}, "foreL": {"r": wave(-18, "x", 0, -30, 2)},
        "legL": {"r": lambda t: (-34 * max(0, math.sin(4 * math.pi * t)), 0, 0)}, "shinL": {"r": lambda t: (70 * max(0, math.sin(4 * math.pi * t)), 0, 0)}, "shinR": {"r": lambda t: (40 * max(0, math.sin(4 * math.pi * t)), 0, 0)}, "head": {"r": lambda t: (-10, 9 * math.sin(2 * math.pi * t), 0)}, "wingL": {"r": wave(28, "y", 0, -18, 2)}, "wingR": {"r": wave(-28, "y", 0, 18, 2)}})
    k.clip("evolve", 2.0, {"hips": {"l": lambda t: (0, 0, 0.1 + 0.05 * math.sin(2 * math.pi * t)), "r": wave(4, "y")}, "chest": {"r": wave(3, "x", 0, -14)}, "head": {"r": wave(4, "x", 0.2, -22)}, "armL": {"r": lambda t: (-26, -62 + 7 * math.sin(4 * math.pi * t), 0)}, "armR": {"r": lambda t: (-26, 62 - 7 * math.sin(4 * math.pi * t), 0)}, "foreL": {"r": wave(6, "x", 0, -20, 2)}, "foreR": {"r": wave(-6, "x", 0, -20, 2)},
        "legL": {"r": wave(6, "x", 0, -14)}, "legR": {"r": wave(-6, "x", 0, 4)}, "shinL": {"r": wave(6, "x", 0, 34)}, "shinR": {"r": wave(6, "x", 0.5, 22)}, "footL": {"r": [(0, 34, 0, 0), (2, 34, 0, 0)]}, "footR": {"r": [(0, 34, 0, 0), (2, 34, 0, 0)]}, "wingL": {"r": wave(16, "y", 0, -26, 2)}, "wingR": {"r": wave(-16, "y", 0, 26, 2)}, "top": {"s": squash(0.12, 4)}})
    k.clip("special", 0.6, {"hips": {"l": [(0, 0, 0, 0), (0.2, 0, 0.06, -0.09), (0.32, 0, -0.08, 0), (0.6, 0, 0, 0)]}, "chest": {"r": [(0, 0, 0, 0), (0.2, -16, 0, 26), (0.32, 16, 0, 6), (0.6, 0, 0, 0)]}, "armR": {"r": [(0, -22, 0, -4), (0.2, -70, 0, 20), (0.3, -112, 0, 10), (0.45, -88, 0, 8), (0.6, -22, 0, -4)]}, "foreR": {"r": [(0, -62, 0, 0), (0.2, -80, 0, 0), (0.3, -6, 0, 0), (0.6, -62, 0, 0)]}, "armL": {"r": [(0, 0, -10, 0), (0.2, -60, 10, -30), (0.32, -40, -70, 0), (0.6, 0, -10, 0)]}, "legL": {"r": [(0, 0, 0, 0), (0.2, -30, 0, 0), (0.6, 0, 0, 0)]}, "legR": {"r": [(0, 0, 0, 0), (0.2, 26, 0, 0), (0.6, 0, 0, 0)]}}, False)
    k.clip("dash", 0.3334, hold({"hips": {"r": [(0, 20, 0, 0), (0.1, 58, 0, 0), (0.3334, 50, 0, 0)], "l": [(0, 0, 0, 0.05), (0.3334, 0, 0, 0.05)]}, "head": {"r": [(0, -10, 0, 0), (0.1, -46, 0, 0), (0.3334, -42, 0, 0)]}, "armL": {"r": [(0, 20, -12, 0), (0.1, 74, -18, 0), (0.3334, 70, -18, 0)]}, "legL": {"r": [(0, 0, 0, 0), (0.1, 22, 0, 0), (0.3334, 16, 0, 0)]}, "legR": {"r": [(0, 0, 0, 0), (0.1, 34, 0, 0), (0.3334, 30, 0, 0)]}, "wingL": {"r": [(0, 0, 40, 0), (0.3334, 0, 50, 0)]}, "wingR": {"r": [(0, 0, -40, 0), (0.3334, 0, -50, 0)]}}))
    k.clip("hover", 0.8, hold({"hips": {"l": wave(0.03, "z"), "r": wave(5, "y")}, "armL": {"r": lambda t: (-20, -84 + 12 * math.sin(4 * math.pi * t), 0)}, "head": {"r": wave(4, "x", 0.2, -6)}, "legL": {"r": wave(14, "x", 0, -16)}, "legR": {"r": wave(-14, "x", 0, -6)}, "shinL": {"r": wave(12, "x", 0, 30)}, "shinR": {"r": wave(-12, "x", 0, 30)}, "top": {"r": spin("z")}, "wingL": {"r": wave(34, "y", 0, -10, 2)}, "wingR": {"r": wave(-34, "y", 0, 10, 2)}}))
    k.clip("wave", 1.0667, hold({"armL": {"r": [(0, -160, -26, 0), (1.0667, -160, -26, 0)]}, "foreL": {"r": lambda t: (-14, 30 * math.sin(4 * math.pi * t), 0)}, "head": {"r": lambda t: (0, 8 * math.sin(2 * math.pi * t), 8)}, "hips": {"l": bounce(0.03, 2, 0, -0.01)}, "chest": {"r": wave(4, "y")}}))
    k.clip("scared", 0.5334, {"hips": {"l": lambda t: (0.008 * math.sin(12 * math.pi * t), 0.05, -0.06)}, "chest": {"r": [(0, -14, 0, 0), (0.5334, -14, 0, 0)]}, "head": {"r": wave(5, "z", 0, 0, 4)}, "armL": {"r": wave(6, "x", 0, -118, 4)}, "armR": {"r": wave(-6, "x", 0, -118, 4)}, "foreL": {"r": [(0, -96, 0, -20), (0.5334, -96, 0, -20)]}, "foreR": {"r": [(0, -96, 0, 20), (0.5334, -96, 0, 20)]}, "legL": {"r": wave(5, "x", 0, -24, 4)}, "legR": {"r": wave(-5, "x", 0, -24, 4)}, "shinL": {"r": [(0, 44, 0, 0), (0.5334, 44, 0, 0)]}, "shinR": {"r": [(0, 44, 0, 0), (0.5334, 44, 0, 0)]}, "footL": {"r": [(0, -20, 0, 0), (0.5334, -20, 0, 0)]}, "footR": {"r": [(0, -20, 0, 0), (0.5334, -20, 0, 0)]}})


HEADS = dict(byte=head_byte, kilobyte=head_kilobyte, megabyte=head_megabyte, gigabyte=head_gigabyte, terabyte=head_terabyte)


def hero(form):
    def make(k):
        c = FORMS[form]
        n = list(FORMS).index(form)
        rig(k)
        torso(k, c, 0.3 + n * 0.012)
        limbs(k, c, 1 + n * 0.12)
        hands(k)
        HEADS[form](k, c)
        m = k.mark()
        if n >= 2:  # shoulder pads from Megabyte on
            k.lathe(c["shell"], [(0.1, -0.05), (0.115, -0.02), (0.1, 0.045), (0.05, 0.078), (0.01, 0.085)], (0.225, 0, 0.535), (0, 28, 0), 16, "armL")
            k.ring(c["trim"], 0.112, 0.014, (0.21, 0, 0.508), (0, 28, 0), 18, 6, "armL")
        if n >= 3:
            k.box(c["trim"], (0.05, 0.16, 0.1), (0.31, -0.006, 0.372), (0, -22, 0), 0.02, bone="foreL")
            k.box(c["trim"], (0.12, 0.05, 0.12), (0.1, -0.05, 0.235), r=0.02, bone="shinL")
        k.mirror(m)
        # Byte brings the clips for all five forms, because their bones are the same
        if form == "byte":
            clips(k)
        k.empty("muzzle_hand", (-0.335, -0.01, 0.25), "handR")
        return dict(reach=0.3)
    return make


def pip(k):
    """Pip, the green LED with a bow tie who runs the help desk."""
    lens, metal = S("#4dff62", 0.12, 0, 0.55), S("#aeb8cc", 0.24, 1, tex="metal")
    k.bone("root", (0, 0, 0))
    k.bone("body", (0, 0, 0.18), "root")
    k.bone("handL", (0.3, -0.04, 0.3), "body")
    k.bone("handR", (-0.3, -0.04, 0.3), "body")
    k.lathe(lens, [(0.215, 0.2), (0.215, 0.42), (0.2, 0.52), (0.155, 0.61), (0.085, 0.665), (0.02, 0.68)], n=26, bone="body")
    k.lathe(S("#eafff0", 0.15, 0, 0.35), [(0.12, 0.605), (0.09, 0.655), (0.02, 0.69)], (0, 0, 0.004), n=22, bone="body")
    k.cyl(metal, 0.245, 0.07, (0, 0, 0.175), n=26, bone="body")
    m = k.mark()
    k.tube(metal, [(0.09, 0, 0.15), (0.1, -0.01, 0.07), (0.1, -0.03, 0.02)], 0.022, 8, "body")
    k.ball(S("#e23a4e", 0.5), (0.055, 0.08, 0.03), (0.1, -0.05, 0.03), bone="body", sub=2)
    k.ball(WHITE, 0.062, (0.3, -0.04, 0.3), bone="handL", sub=2)
    k.ball(S("#ffffff", 0.1), (0.055, 0.03, 0.075), (0.078, -0.198, 0.44), bone="body", sub=2)
    k.ball(S("#10182c", 0.08), (0.028, 0.02, 0.042), (0.074, -0.222, 0.436), bone="body", sub=2)
    k.ball(S("#ffffff", 0.1, 0, 1), 0.01, (0.084, -0.24, 0.456), bone="body", sub=1)
    k.plate(S("#e23a4e", 0.6, tex="weave"), [(0, 0.012), (0.1, 0.05), (0.1, -0.05), (0, -0.012)], 0.03, (0, -0.232, 0.235), r=0.008, bone="body")
    k.mirror(m)
    k.ball(S("#a81f35", 0.6), 0.024, (0, -0.242, 0.235), bone="body", sub=2)
    k.tube(DARK, [(-0.045, -0.212, 0.345), (0, -0.22, 0.325), (0.045, -0.212, 0.345)], 0.01, 6, "body")
    k.clip("idle", 1.6, {"body": {"l": wave(0.02, "z"), "r": wave(4, "y"), "s": squash(0.03)}, "handL": {"l": wave(0.03, "z", 0.2)}, "handR": {"l": wave(0.03, "z", 0.5)}})
    k.clip("talk", 0.8, {"body": {"l": bounce(0.05, 2), "r": wave(6, "z"), "s": squash(0.07, 2)}, "handL": {"l": lambda t: (0.02, -0.06, 0.1 + 0.07 * math.sin(4 * math.pi * t))}, "handR": {"l": lambda t: (-0.02, -0.06, 0.1 - 0.07 * math.sin(4 * math.pi * t))}})
    k.clip("cheer", 0.6, {"body": {"l": bounce(0.2, 1), "s": squash(0.1, 1, 0.25)}, "handL": {"l": lambda t: (0.02, 0, 0.32 + 0.05 * math.sin(4 * math.pi * t))}, "handR": {"l": lambda t: (-0.02, 0, 0.32 + 0.05 * math.sin(4 * math.pi * t))}})


def armor(k):
    """Three firewall layers. The game shows as many as were bought and hangs them on the chest."""
    hot, brick = S("#ff7a2e", 0.3, 0, 1), S("#c8452c", 0.6)
    return {}


MODELS = {**{f"character_{f}": hero(f) for f in FORMS}, "character_pip": pip}

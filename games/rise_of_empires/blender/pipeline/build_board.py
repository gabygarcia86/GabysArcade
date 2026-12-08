"""
The tabletop board: a 10 x 10 grid of engraved tiles in an ornate frame on a stepped plinth,
plus a felt dice tray beside it.

Layout (Blender, Z up): tile (x, y) of the game grid is centred on (x - 4.5, y - 4.5, 0).
Grid row 0 (side A, the first player's deployment rows) is at -Y, row 9 at +Y.
The tile tops are at z = 0. The plinth stands on z = GROUND_Z.

Materials recolored per map by the game (src/board/board.js):
    ROE_TileA, ROE_TileB   checkered tiles
    ROE_Grout              engraved lines between tiles
    ROE_Frame, ROE_FrameDark  frame and plinth
    ROE_Trim, ROE_Silver   gold and silver inlays
    ROE_BannerA, ROE_BannerB  team emblems on each side of the frame (team colors)
    ROE_Felt               dice tray lining
"""
import math

BOARD_N = 10
GROUND_Z = -0.62
FRAME_IN = 5.0
FRAME_OUT = 5.8
TRAY_POS = (7.55, -2.6)

BOARD_MATS = {
    "ROE_TileA": dict(color="#8a8780", rough=0.8),
    "ROE_TileB": dict(color="#5d5b57", rough=0.8),
    "ROE_Grout": dict(color="#1d1b1a", rough=0.9),
    "ROE_Frame": dict(color="#4a3320", rough=0.6),
    "ROE_FrameDark": dict(color="#2c1f15", rough=0.7),
    "ROE_Silver": dict(color="#cfd3da", metal=1.0, rough=0.25),
    "ROE_BannerA": dict(color="#2f6fe0", rough=0.55),
    "ROE_BannerB": dict(color="#c8312c", rough=0.55),
    "ROE_Felt": dict(color="#25402c", rough=1.0),
}


def _board_mats():
    for k, v in BOARD_MATS.items():
        define_mat(k, v["color"], metal=v.get("metal", 0.0), rough=v.get("rough", 0.5))  # noqa: F821


def emblem(loc, mat, s=1.0, rot_z=0.0):
    """A flat heater shield lying on the frame with a crown-and-sword device."""
    x, y, z = loc
    sh = [(-0.32, 0.3), (0.32, 0.3), (0.31, 0.0), (0.2, -0.22), (0, -0.36), (-0.2, -0.22), (-0.31, 0.0)]
    pts = [(a * s, b * s) for a, b in sh]
    prism(pts, 0.03 * s, plane="XY", loc=(x, y, z), rot=(0, 0, rot_z), mat="ROE_Trim", bevel=0.008)  # noqa: F821
    inner = [(a * s * 0.82, b * s * 0.82 + 0.01 * s) for a, b in sh]
    prism(inner, 0.03 * s, plane="XY", loc=(x, y, z + 0.012 * s), rot=(0, 0, rot_z), mat=mat, bevel=0.004)  # noqa: F821
    c, sn = math.cos(rot_z), math.sin(rot_z)

    def R(px, py):
        return (x + px * c - py * sn, y + px * sn + py * c)

    # sword
    p = R(0, -0.02 * s)
    box((0.035 * s, 0.4 * s, 0.012 * s), loc=(p[0], p[1], z + 0.03 * s), rot=(0, 0, rot_z), mat="ROE_Silver")  # noqa: F821
    p = R(0, -0.12 * s)
    box((0.16 * s, 0.03 * s, 0.014 * s), loc=(p[0], p[1], z + 0.032 * s), rot=(0, 0, rot_z), mat="ROE_Trim")  # noqa: F821
    # crown
    p = R(0, 0.14 * s)
    crown = [(-0.11, -0.04), (0.11, -0.04), (0.12, 0.05), (0.06, 0.0), (0.0, 0.07), (-0.06, 0.0), (-0.12, 0.05)]
    prism([(a * s, b * s) for a, b in crown], 0.016 * s, plane="XY", loc=(p[0], p[1], z + 0.034 * s), rot=(0, 0, rot_z), mat="ROE_Trim")  # noqa: F821


def build_tiles(col):
    push()  # noqa: F821
    for i in range(BOARD_N):
        for j in range(BOARD_N):
            m = "ROE_TileA" if (i + j) % 2 == 0 else "ROE_TileB"
            box((0.94, 0.94, 0.1), loc=(i - 4.5, j - 4.5, -0.05), mat=m, bevel=0.018, segs=2)  # noqa: F821
            # engraved corner marks
    ob = pop_join("board_tiles")  # noqa: F821
    link(ob, col)  # noqa: F821
    return ob


def build_frame(col):
    push()  # noqa: F821
    half = FRAME_IN
    # grout bed under the tiles (shows as engraved lines)
    box((10.04, 10.04, 0.14), loc=(0, 0, -0.105), mat="ROE_Grout")  # noqa: F821
    W = FRAME_OUT - FRAME_IN
    mid = (FRAME_IN + FRAME_OUT) / 2
    L = FRAME_OUT * 2
    # frame boards (mitred look via corner blocks)
    for sx, sy, rot in ((0, -1, 0), (0, 1, 0), (-1, 0, math.pi / 2), (1, 0, math.pi / 2)):
        p = (sx * mid, sy * mid)
        box((L - 2 * W, W, 0.22), loc=(p[0], p[1], -0.05), rot=(0, 0, rot), mat="ROE_Frame", bevel=0.03, segs=2)  # noqa: F821
        # inner gold beading and outer silver beading
        pi = (sx * (FRAME_IN + 0.05), sy * (FRAME_IN + 0.05))
        box((2 * FRAME_IN + 0.1, 0.05, 0.05), loc=(pi[0], pi[1], 0.07), rot=(0, 0, rot), mat="ROE_Trim", bevel=0.015)  # noqa: F821
        po = (sx * (FRAME_OUT - 0.08), sy * (FRAME_OUT - 0.08))
        box((L - 2 * W + 0.1, 0.04, 0.04), loc=(po[0], po[1], 0.065), rot=(0, 0, rot), mat="ROE_Silver", bevel=0.012)  # noqa: F821
        # carved recessed panel between the beads
        pc = (sx * mid, sy * mid)
        box((L - 2 * W - 0.6, W * 0.42, 0.02), loc=(pc[0], pc[1], 0.06), rot=(0, 0, rot), mat="ROE_FrameDark", bevel=0.006)  # noqa: F821
    # file / rank studs: one gold stud beside every column and row
    for k in range(BOARD_N):
        t = k - 4.5
        for (x, y) in ((t, -mid), (t, mid), (-mid, t), (mid, t)):
            cyl(0.06, 0.03, loc=(x, y, 0.075), mat="ROE_Trim", seg=12, bevel=0.008)  # noqa: F821
            cyl(0.035, 0.03, loc=(x, y, 0.085), mat="ROE_FrameDark", seg=10)  # noqa: F821
    # corner bastions with gems
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx, cy = sx * mid, sy * mid
            box((W + 0.1, W + 0.1, 0.32), loc=(cx, cy, -0.02), mat="ROE_FrameDark", bevel=0.04, segs=2)  # noqa: F821
            box((W - 0.1, W - 0.1, 0.06), loc=(cx, cy, 0.16), mat="ROE_Trim", bevel=0.02, segs=2)  # noqa: F821
            lathe([(0.0, 0.0), (0.16, 0.0), (0.14, 0.05), (0.08, 0.12), (0.0, 0.14)], seg=8, loc=(cx, cy, 0.19), mat="ROE_BannerA" if sy < 0 else "ROE_BannerB", cap_bottom=True)  # noqa: F821
            for a in range(4):
                ang = a * math.pi / 2 + math.pi / 4
                sphere(0.035, loc=(cx + math.cos(ang) * 0.24, cy + math.sin(ang) * 0.24, 0.2), mat="ROE_Silver", seg=8, rings=5)  # noqa: F821
    # team emblems at the middle of the two deployment sides
    emblem((0, -mid, 0.07), "ROE_BannerA", s=0.62)
    emblem((0, mid, 0.07), "ROE_BannerB", s=0.62, rot_z=math.pi)
    # small silver crests at the middle of the flanks
    for sx in (-1, 1):
        cyl(0.2, 0.03, loc=(sx * mid, 0, 0.08), mat="ROE_Silver", seg=20, bevel=0.01)  # noqa: F821
        cyl(0.13, 0.03, loc=(sx * mid, 0, 0.095), mat="ROE_FrameDark", seg=20)  # noqa: F821
        for a in range(8):
            ang = a * math.tau / 8
            box((0.025, 0.12, 0.012), loc=(sx * mid + math.cos(ang) * 0.075, math.sin(ang) * 0.075, 0.112), rot=(0, 0, ang + math.pi / 2), mat="ROE_Trim")  # noqa: F821
    # stepped plinth
    z = -0.16
    steps = [(FRAME_OUT + 0.05, 0.12, "ROE_FrameDark"), (FRAME_OUT + 0.25, 0.08, "ROE_Trim"), (FRAME_OUT + 0.35, 0.18, "ROE_FrameDark"),
             (FRAME_OUT + 0.55, 0.1, "ROE_Frame")]
    for half_w, h, m in steps:
        box((half_w * 2, half_w * 2, h), loc=(0, 0, z - h / 2), mat=m, bevel=0.02 if m != "ROE_Trim" else 0.01)  # noqa: F821
        z -= h
    # carved arch panels on the plinth sides
    hw = FRAME_OUT + 0.36
    for side in range(4):
        rot = side * math.pi / 2
        for k in range(7):
            t = (k - 3) * 1.55
            c, s_ = math.cos(rot), math.sin(rot)
            x = t * c - (-hw) * s_
            y = t * s_ + (-hw) * c
            flat([(-0.42, 0), (0.42, 0), (0.42, 0.06), (0.3, 0.12), (0, 0.15), (-0.3, 0.12), (-0.42, 0.06)], 0.03, loc=(x, y, -0.53), rot=(0, 0, rot), mat="ROE_Frame")  # noqa: F821
    # remaining height down to the ground
    rest = z - GROUND_Z
    if rest > 0.001:
        box(((FRAME_OUT + 0.65) * 2, (FRAME_OUT + 0.65) * 2, rest), loc=(0, 0, GROUND_Z + rest / 2), mat="ROE_FrameDark", bevel=0.02)  # noqa: F821
    ob = pop_join("board_frame")  # noqa: F821
    link(ob, col)  # noqa: F821
    return ob


def build_tray(col):
    push()  # noqa: F821
    R = 1.05
    seg = 8
    rot = (0, 0, math.pi / 8)
    lathe([(0, 0), (R, 0), (R + 0.06, 0.06), (R + 0.04, 0.24), (R - 0.05, 0.26), (R - 0.1, 0.12), (0, 0.12)], seg=seg, rot=rot, mat="ROE_Frame", closed=True, bevel=0.01)  # noqa: F821
    lathe([(0, 0.0), (R - 0.1, 0.0), (R - 0.1, 0.13), (0, 0.13)], seg=seg, rot=rot, mat="ROE_Felt", closed=True)  # noqa: F821
    torus(R + 0.0, 0.025, loc=(0, 0, 0.255), rot=rot, mat="ROE_Trim", seg=seg, seg2=6)  # noqa: F821
    for k in range(seg):
        a = k * math.tau / seg + math.pi / 8 + math.tau / 16
        sphere(0.05, loc=(math.cos(a) * (R + 0.07), math.sin(a) * (R + 0.07), 0.15), mat="ROE_Trim", seg=8, rings=5)  # noqa: F821
    # pedestal
    lathe([(0, -0.5), (0.5, -0.5), (0.55, -0.44), (0.32, -0.36), (0.22, -0.1), (0.4, -0.02), (0.6, 0.0), (0, 0.0)], seg=16, mat="ROE_FrameDark", closed=True)  # noqa: F821
    ob = pop_join("dice_tray")  # noqa: F821
    ob.location = (TRAY_POS[0], TRAY_POS[1], GROUND_Z + 0.5)
    # the felt top surface height is stored for the game
    ob["felt_z"] = GROUND_Z + 0.5 + 0.13
    link(ob, col)  # noqa: F821
    return ob


def build_board(col):
    _board_mats()
    objs = [build_tiles(col), build_frame(col), build_tray(col)]
    return objs


def export_board():
    import os
    col = collection("BOARD")  # noqa: F821
    objs = build_board(col)
    out = os.path.join(GAME, "assets", "models", "environment")  # noqa: F821
    os.makedirs(out, exist_ok=True)
    export_glb(objs, os.path.join(out, "board.glb"), draco=True)  # noqa: F821
    os.makedirs(os.path.join(GAME, "blender", "environment"), exist_ok=True)  # noqa: F821
    bpy.data.libraries.write(os.path.join(GAME, "blender", "environment", "board.blend"), set(objs), fake_user=True, compress=True)  # noqa: F821
    print(f"BOARD {tri_count(objs)} tris {os.path.getsize(os.path.join(out, 'board.glb')) / 1024:.1f} KB")  # noqa: F821

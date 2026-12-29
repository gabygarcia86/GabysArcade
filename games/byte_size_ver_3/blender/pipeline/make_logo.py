"""The title, set in key caps: BYTE SIZE VER. 3.0"""
from bskit import S
FONT = {"B": "11110 10001 10001 11110 10001 10001 11110", "Y": "10001 10001 01010 00100 00100 00100 00100", "T": "11111 00100 00100 00100 00100 00100 00100", "E": "11111 10000 10000 11110 10000 10000 11111",
        "S": "01111 10000 10000 01110 00001 00001 11110", "I": "111 010 010 010 010 010 111", "Z": "11111 00001 00010 00100 01000 10000 11111", "V": "10001 10001 10001 10001 01010 01010 00100", "R": "11110 10001 10001 11110 10100 10010 10001",
        ".": "0 0 0 0 0 0 1", "3": "11110 00001 00001 01110 00001 00001 11110", "0": "01110 10001 10001 10001 10001 10001 01110", " ": "0 0 0 0 0 0 0"}


def row(k, text, z, u, face, side, rim, depth, gap=1):
    """Letters of key caps: a solid colored body, a lighter rim, and a glossy cap on every cell."""
    w = sum(len(FONT[c].split()[0]) + gap for c in text) - gap
    x = -w / 2 * u
    for c in text:
        rows = FONT[c].split()
        for r, line in enumerate(rows):
            for i, bit in enumerate(line):
                if bit == "1":
                    X, Z = x + (i + 0.5) * u, z - (r + 0.5) * u
                    k.box(side(r), (u * 1.14, depth, u * 1.14), (X, depth * 0.08, Z), r=0)
                    k.box(rim, (u * 1.08, depth * 0.2, u * 1.08), (X, -depth * 0.42, Z), r=u * 0.14, seg=1)
                    k.box(face(r), (u * 0.9, depth * 0.34, u * 0.9), (X, -depth * 0.5, Z), r=u * 0.2, seg=2)
        x += (len(rows[0]) + gap) * u


def logo(k):
    top = [S(c, 0.14, 0, g) for c, g in (("#ffffff", 0.2), ("#c9f7ff", 0.2), ("#7febff", 0.22), ("#35d6ff", 0.24), ("#1fb0ff", 0.26), ("#2f86ff", 0.28), ("#5a62ff", 0.3))]
    blue = [S(c, 0.3, 0, 0.34) for c in ("#1d5fd6", "#1b56d2", "#1a4dcc", "#1a44c4", "#1c3bbb", "#2033b0", "#262ca6")]
    row(k, "BYTE SIZE", 0.92, 0.105, lambda r: top[r], lambda r: blue[r], S("#0d1c5c", 0.3, 0.2), 0.36)
    hot = [S(c, 0.16, 0, 0.34) for c in ("#fff6b8", "#ffe873", "#ffd23a", "#ffb422", "#ff9320", "#ff6d30", "#ff4757")]
    red = [S(c, 0.3, 0, 0.3) for c in ("#c8501e", "#c2461f", "#b93c24", "#ae322b", "#a32a34", "#98243e", "#8d2048")]
    u, z = 0.088, -0.015
    row(k, "VER. 3.0", z, u, lambda r: hot[r], lambda r: red[r], S("#4a1030", 0.3, 0.2), 0.32)
    # Loose bits that fly out on both sides of the version
    for i, (dx, dz, s, turn, c) in enumerate(((0.2, 0.1, 0.092, 14, "#35d6ff"), (0.36, 0.42, 0.07, -22, "#ff5ad2"), (0.5, 0.16, 0.078, 32, "#ffd23a"), (0.72, 0.36, 0.056, -12, "#35d6ff"), (0.92, 0.12, 0.05, 40, "#8dff5a"), (1.06, 0.4, 0.042, 18, "#ff5ad2"))):
        for q in (-1, 1):
            k.box(S(c, 0.16, 0, 0.5), (s, s, s), (q * (1.63 + dx * 0.68), -0.04, z - dz * 1.15), (q * turn, turn * 0.8, q * turn * 1.3), r=s * 0.2, seg=2)
    return dict(ground=False, reach=0.12)


MODELS = {"logo_byte_size_3": logo}

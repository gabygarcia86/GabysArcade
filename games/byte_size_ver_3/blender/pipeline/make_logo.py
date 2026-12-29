"""The title, set in key caps: BYTE SIZE VER. 3.0"""
from bskit import S
from make_enemies import glow, DARK, GOLD
FONT = {"B": "11110 10001 10001 11110 10001 10001 11110", "Y": "10001 10001 01010 00100 00100 00100 00100", "T": "11111 00100 00100 00100 00100 00100 00100", "E": "11111 10000 10000 11110 10000 10000 11111",
        "S": "01111 10000 10000 01110 00001 00001 11110", "I": "111 010 010 010 010 010 111", "Z": "11111 00001 00010 00100 01000 10000 11111", "V": "10001 10001 10001 10001 01010 01010 00100", "R": "11110 10001 10001 11110 10100 10010 10001",
        ".": "0 0 0 0 0 0 1", "3": "11110 00001 00001 01110 00001 00001 11110", "0": "01110 10001 10011 10101 11001 10001 01110", " ": "00 00 00 00 00 00 00"}


def row(k, text, z, u, face, side, depth, gap=1):
    w = sum(len(FONT[c].split()[0]) + gap for c in text) - gap
    x = -w / 2 * u
    for c in text:
        rows = FONT[c].split()
        for r, line in enumerate(rows):
            for i, bit in enumerate(line):
                if bit == "1":
                    X, Z = x + (i + 0.5) * u, z - (r + 0.5) * u
                    k.box(side, (u * 1.04, depth, u * 1.04), (X, 0, Z), r=u * 0.12, seg=1)
                    f = face(r)
                    k.box(f, (u * 0.86, depth * 0.3, u * 0.86), (X, -depth * 0.46, Z), r=u * 0.16, seg=2)
        x += (len(rows[0]) + gap) * u


def logo(k):
    top = [S(c, 0.18, 0, 0.12) for c in ("#e8fbff", "#c4f3ff", "#8fe6ff", "#5cd2ff", "#3cb4ff", "#3a90ff", "#4a70f5")]
    row(k, "BYTE SIZE", 0.9, 0.105, lambda r: top[r], S("#18235e", 0.3, 0.3), 0.34)
    hot = [S(c, 0.2, 0, 0.35) for c in ("#fff2a8", "#ffe27a", "#ffce4a", "#ffb52e", "#ff9a2a", "#ff7a35", "#ff5a4a")]
    row(k, "VER. 3.0", -0.02, 0.072, lambda r: hot[r], S("#5a1c3e", 0.3, 0.3), 0.3)
    return dict(ground=False, reach=0.2)


MODELS = {"logo_byte_size_3": logo}

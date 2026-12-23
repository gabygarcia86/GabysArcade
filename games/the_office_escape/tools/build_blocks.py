"""Paint the pixel textures of the Blocky Room: a sheet of 16 x 16 tiles, 8 across and 4 down.

  python tools/build_blocks.py        (needs Pillow)

Every tile is drawn here, from numbers and a fixed random seed, so this script is the editable
source of assets/textures/blocky_world/blocks_albedo.png. The order of the tiles is TILES in
src/rooms/funny_d.js. Nothing here is needed to play the game.
"""
import random
from pathlib import Path
from PIL import Image

N = 16
OUT = Path(__file__).resolve().parent.parent / "assets" / "textures" / "blocky_world"
rnd = random.Random(27)


def hexa(c, a=255):
    return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4)) + (a,)


def noise(*tones, seed=None):
    """A tile of random pixels; a tone listed twice comes up twice as often."""
    r = random.Random(seed) if seed is not None else rnd
    im = Image.new("RGBA", (N, N))
    for y in range(N):
        for x in range(N):
            im.putpixel((x, y), hexa(r.choice(tones)))
    return im


def clumps(im, tone, count, size=2):
    """Little groups of pixels in one tone."""
    for _ in range(count):
        x, y = rnd.randrange(N), rnd.randrange(N)
        for _ in range(size):
            im.putpixel((x % N, y % N), hexa(tone))
            if rnd.random() < .5:
                x += 1
            else:
                y += rnd.choice((-1, 1))
    return im


def draw(rows, legend, base=None):
    im = base.copy() if base else Image.new("RGBA", (N, N), (0, 0, 0, 0))
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch in legend:
                im.putpixel((x, y), hexa(legend[ch]))
    return im


def grass_top():
    return clumps(clumps(noise("6cb13f", "66a93a", "72b845", "6cb13f", "62a237"), "7ec452", 14), "579431", 9)


def dirt():
    return clumps(clumps(noise("8a6043", "845b3f", "926749", "8a6043"), "6f4a32", 11, 3), "a57b58", 7)


def stone():
    return clumps(clumps(noise("8b8f96", "868a91", "91959c", "8b8f96"), "747880", 10, 4), "a0a4ab", 8, 3)


def grass_side():
    im = dirt()
    top = noise("6cb13f", "66a93a", "72b845", "62a237")
    for x in range(N):
        for y in range(rnd.choice((3, 3, 4, 5, 6))):
            im.putpixel((x, y), top.getpixel((x, y)))
    return im


def cobble():
    im = Image.new("RGBA", (N, N), hexa("5c6067"))
    for x0, y0, w, h in ((0, 0, 5, 4), (6, 0, 6, 3), (13, 0, 3, 5), (0, 5, 3, 5), (4, 4, 5, 5), (10, 4, 2, 4), (10, 6, 5, 4), (0, 11, 6, 4), (7, 10, 4, 5), (12, 11, 4, 4)):
        t = rnd.choice((0, 8, -8))
        for y in range(y0, min(N, y0 + h)):
            for x in range(x0, min(N, x0 + w)):
                v = 138 + t + rnd.choice((-5, 0, 5)) + (14 if y == y0 else 0) - (16 if y == y0 + h - 1 else 0)
                im.putpixel((x, y), (v, v + 3, v + 9, 255))
    return im


def log_side():
    im = Image.new("RGBA", (N, N))
    tones = ["6b4b2f", "7a5737", "5e4128", "745233", "674729"]
    col = [rnd.choice(tones) for _ in range(N)]
    for x in range(N):
        for y in range(N):
            if rnd.random() < .16:
                col[x] = rnd.choice(tones)
            im.putpixel((x, y), hexa(col[x]))
    return im


def log_top():
    im = Image.new("RGBA", (N, N))
    for y in range(N):
        for x in range(N):
            d = int(max(abs(x - 7.5), abs(y - 7.5)))
            im.putpixel((x, y), hexa("6b4b2f" if d >= 7 else ("c79d63", "b1864f")[d % 2]))
    return im


def leaves():
    im = noise("3f8a35", "38802f", "479639", "2f7029")
    clumps(im, "5cae48", 12)
    return clumps(im, "24591f", 14)


def sand():
    return clumps(noise("e6d6a0", "e1cf97", "ebddab", "e6d6a0"), "d3bf84", 12)


def planks():
    im = Image.new("RGBA", (N, N))
    for y in range(N):
        b = y // 4
        for x in range(N):
            c = ("bb8d55", "b4864e", "c1945c")[(b + (x // 5)) % 3]
            if y % 4 == 3 or x == (3, 11, 6, 14)[b]:
                c = "8a6336"
            elif rnd.random() < .12:
                c = "a87a45"
            im.putpixel((x, y), hexa(c))
    return im


def water():
    im = noise("3f86d8", "3b80d1", "448cdf")
    for y in (2, 7, 12):
        x0 = rnd.randrange(N)
        for x in range(6):
            im.putpixel(((x0 + x) % N, y), hexa("7fb8f2"))
            im.putpixel(((x0 + x + 7) % N, (y + 2) % N), hexa("5a9fe8"))
    return im


def ore(tone, lite, shape):
    """Stone with something useful stuck in it."""
    return draw(shape, {"#": tone, "o": lite, ".": "6e727a"}, stone())


CLIP = ["", "   .####.       ", "   #o  #        ", "   # ## #       ", "   # #  #       ", "   #  ###       ", "    ##     .##. ", "          #o  # ", "          # ##  ", "  .##.    # #   ",
        " #o  #     ##   ", " # ##           ", " # #      .##.  ", "  ##     #o  #  ", "         # ##   ", "          ##    "]
BEAN = ["", "   .##.         ", "  #o#o#    .#.  ", "  ##o##   #o##  ", "   ###    ##o#  ", "           ##   ", "", " .#.            ", " #o##     .##.  ", " ##o#    #o#o#  ", "  ##     ##o##  ", "          ###   ",
        "    .##.        ", "   #o#o#        ", "   ##o##        ", "    ###         "]
GEM = ["", "    .##         ", "   #oo##   .#   ", "   #o###  #o##  ", "    ###   ##o#  ", "     #     ##   ", "", "  .#        .## ", " #o##      #oo##", " ###       #o###", "  #   .##   ### ", "     #oo#    #  ", "     #o###      ",
       "      ###       ", "       #        ", ""]


def path():
    return clumps(clumps(noise("b9a98c", "b0a083", "c1b296", "a89879"), "8f8068", 12, 2), "d4c7ad", 9)


def tint(im, k):
    return Image.eval(im.convert("RGB"), lambda v: min(255, int(v * k))).convert("RGBA")


def files():
    """A block of ring binders, seen from the front."""
    im = planks()
    cols = ["c94f4f", "3f6ea8", "e2b23c", "4f8a5b", "7d5aa8", "e8edf2"]
    for y0 in (1, 9):
        x = 1
        while x < 15:
            w, c = rnd.choice((2, 2, 3)), rnd.choice(cols)
            for xx in range(x, min(15, x + w)):
                for y in range(y0 + rnd.choice((0, 0, 1)), y0 + 6):
                    im.putpixel((xx, y), hexa(c))
            for xx in range(x, min(15, x + w)):
                im.putpixel((xx, y0 + 3), hexa("fff7e0"))
            x += w
    return im


def crate(front):
    im = noise("b98342", "b07b3b", "c08b4a")
    for i in range(N):
        for a, b in ((i, 0), (i, 15), (0, i), (15, i)):
            im.putpixel((a, b), hexa("4a3220"))
        im.putpixel((i, 6), hexa("4a3220"))
    if front:
        for y in range(5, 10):
            for x in range(7, 9):
                im.putpixel((x, y), hexa("dfe4ea" if y < 9 else "9aa2ad"))
    return im


def lamp():
    im = noise("ffe9a0", "ffdf86", "fff2bd")
    for i in range(N):
        for a, b in ((i, 0), (i, 15), (0, i), (15, i), (i, 7), (7, i)):
            im.putpixel((a, b), hexa("b98a3a"))
    return im


def flower(petal, eye):
    return draw(["", "", "", "", "      ##        ", "     ####       ", "    ##oo##      ", "    ##oo##      ", "     ####       ", "      ##        ", "       |        ", "    \\  |        ", "     \\ |  /     ", "      \\| /      ", "       |/       ", "       |        "],
                {"#": petal, "o": eye, "|": "3f8a35", "\\": "479639", "/": "479639"})


def blades():
    im = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    for x in range(1, 15):
        if rnd.random() < .7:
            h, lean, c = rnd.randrange(5, 14), rnd.choice((-1, 0, 1)), rnd.choice(("5fa53a", "6cb13f", "4f9330"))
            for y in range(h):
                im.putpixel((min(15, max(0, x + (lean if y > h * .6 else 0))), 15 - y), hexa(c))
    return im


def bricks():
    im = noise("a8503f", "a04a3a", "b05746")
    for y in range(N):
        for x in range(N):
            if y % 4 == 3 or (x + (8 if (y // 4) % 2 else 0)) % 8 == 7:
                im.putpixel((x, y), hexa("cfc3b2"))
    return im


def snow():
    return clumps(noise("f3f7fb", "edf2f8", "ffffff", "f3f7fb"), "dde6f0", 8)


def crack():
    im = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    for x0, y0, dx, dy, n in ((8, 8, 1, 0, 7), (8, 8, -1, 0, 7), (8, 8, 0, 1, 7), (8, 8, 0, -1, 8), (8, 8, 1, 1, 9), (8, 8, -1, -1, 9)):
        x, y = x0, y0
        for _ in range(n):
            if 0 <= x < N and 0 <= y < N:
                im.putpixel((x, y), hexa("1c1c22"))
            if rnd.random() < .7 or not dy:
                x += dx or rnd.choice((-1, 0, 1))
            if rnd.random() < .7 or not dx:
                y += dy or rnd.choice((-1, 0, 1))
    return im


TILES = [grass_top(), grass_side(), dirt(), stone(), cobble(), log_side(), log_top(), leaves(),
         sand(), planks(), water(), ore("cfd6df", "ffffff", CLIP), ore("4a2c18", "9a6a3f", BEAN), ore("2fc4b0", "b5fff2", GEM), path(), files(),
         crate(True), crate(False), lamp(), flower("ff5f6d", "ffd93f"), flower("5fa8ff", "fff2bd"), blades(), bricks(), snow(),
         crack(), noise("2b2d33", "26282e", "303239"), noise("ff8a1f", "ffb02e", "ff6f12", "ffd04a"), draw([], {}), draw([], {}), draw([], {}), draw([], {}), draw([], {})]
sheet = Image.new("RGBA", (8 * N, 4 * N), (0, 0, 0, 0))
for i, t in enumerate(TILES):
    sheet.paste(t, ((i % 8) * N, (i // 8) * N))
OUT.mkdir(parents=True, exist_ok=True)
sheet.save(OUT / "blocks_albedo.png", optimize=True)
print((OUT / "blocks_albedo.png").stat().st_size, "bytes")

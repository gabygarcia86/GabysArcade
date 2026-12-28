"""Draws the catalog icon from the game's own sprites. Run: python make_icon.py
Writes the whole set here. Copy the files into the game's icon/ folder to use them."""
import json, math, random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageChops
HERE = Path(__file__).parent
EXPORTS = HERE.parent / "sprite_stacker" / "exports"
N = 128  # drawn at 128 x 128, then enlarged by whole pixels
random.seed(7)

def sheet(name):
    data = json.loads((EXPORTS / f"{name}.json").read_text())["frames"]
    return Image.open(EXPORTS / f"{name}.png").convert("RGBA"), data

def sprite(name, frame):
    img, data = sheet(name)
    f = data[frame]["frame"]
    return img.crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"]))

def outlined(img, color=(10, 10, 32, 255)):
    big = Image.new("RGBA", (img.width + 2, img.height + 2))
    big.paste(img, (1, 1))
    a = big.getchannel("A").point(lambda v: 255 if v > 90 else 0)
    ring = Image.new("L", big.size)
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ring = ImageChops.lighter(ring, ImageChops.offset(a, dx, dy))
    out = Image.new("RGBA", big.size)
    out.paste(color, mask=ring)
    out.alpha_composite(big)
    return out

def glow(canvas, x, y, r, color, power):
    layer = Image.new("RGB", (N, N))
    px = layer.load()
    for j in range(N):
        for i in range(N):
            v = max(0, 1 - math.hypot(i - x, j - y) / r) ** 2 * power
            v = math.floor(v * 9 + ((i + j) % 2) * 0.5) / 9  # steps, like the game's pixel lights
            px[i, j] = tuple(int(c * v) for c in color)
    canvas.paste(ImageChops.add(canvas.convert("RGB"), layer))

# Backdrop: circuit lines running away behind Byte
im = Image.new("RGBA", (N, N))
px = im.load()
for j in range(N):
    for i in range(N):
        t = j / N
        px[i, j] = (int(16 + 22 * t), int(12 + 14 * t), int(48 + 46 * t), 255)
d = ImageDraw.Draw(im)
for k in range(-8, 18):
    x0, col = k * 12, random.choice([(38, 58, 140), (56, 40, 130), (30, 84, 150)])
    y0 = random.randint(-10, 50)
    ln = random.randint(16, 44)
    s = random.choice((1, -1))
    d.line([(x0, y0 - 40), (x0, y0)], fill=col)
    for a in range(ln):
        d.point((x0 + s * a, y0 + a // 2), fill=col)
    ex, ey = x0 + s * ln, y0 + ln // 2
    d.rectangle([ex - 1, ey - 1, ex + 1, ey + 1], fill=(90, 220, 255) if k % 2 else (255, 90, 200))
glow(im, 62, 56, 74, (40, 130, 255), 0.95)
glow(im, 116, 20, 46, (190, 40, 220), 0.55)

# Platform: the game's own floor textures, laid out the way the game does it
tiles, data = sheet("tilesets/tileset_gpu_color")
def texture(n):
    f = data[n]["frame"]
    return tiles.crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"])).load()
CORE = [texture("gpu_core_top"), texture("gpu_core_side")]
BOARD = [texture("gpu_board_top"), texture("gpu_board_side")]
CX, CY = 64, 124  # where the front corner of the platform is
def ground(tex, back, corner, height, dim=1.0):
    px = im.load()
    for j in range(N):
        for i in range(N):
            dx, dy = (i + 0.5 - corner[0]) / 64, (j + 0.5 - corner[1]) / 32
            x, y = dx + dy, dy - dx  # cells from the front corner; negative is on the platform
            if -back < x <= 0 and -back < y <= 0:
                c, light = tex[0][8 + int(x * 32) % 64, 8 + int(y * 32) % 64], 1
            else:
                side = -abs(dx)
                down = j + 0.5 - (corner[1] + side * 32)
                if abs(dx) > back / 2 or not 0 <= down < height: continue
                c, light = tex[1][8 + int(abs(dx) * 64) % 64, 16 + min(47, int(down))], 0.75 if dx < 0 else 0.95
            px[i, j] = tuple(min(255, int(v * light * dim)) for v in c[:3]) + (255,)
ground(BOARD, 4, (64, 132), 40, 0.5)
glow(im, 60, 52, 64, (30, 120, 255), 1.0)
ground(CORE, 1.75, (60, 113), 14, 0.95)
def paste(img, x, y):
    layer = Image.new("RGBA", (N, N))
    layer.paste(img, (x, y))
    im.alpha_composite(layer)

# Enemies, then the shot, then Byte
def put(img, x, y, flip=False):
    img = outlined(img)
    paste(img.transpose(Image.FLIP_LEFT_RIGHT) if flip else img, x, y)
put(sprite("enemies/enemies_w1", "byte_bug_move_SE_00"), 1, 87)
put(sprite("enemies/enemies_w1", "fan_bat_move_SE_00"), 0, 8)
put(sprite("enemies/enemies_w1", "virus_move_SW_00"), 90, 88)
put(sprite("items/items", "floppy_idle_00"), 91, 6)

hero = Image.open(HERE / "icon_byte.png").convert("RGBA")
hp = hero.load()
for j in range(hero.height):  # pure magenta marks the parts that take on the weapon's color
    for i in range(hero.width):
        r, g, b, a = hp[i, j]
        if r > 60 and g < r * 0.35 and abs(r - b) < 30:
            v = r / 255
            hp[i, j] = (int(40 * v), int(225 * v), int(255 * v), a)
box = hero.getbbox()
hero = hero.crop(box)
HX, HY = 16, 20
glow(im, HX + 76, HY + 48, 26, (60, 220, 255), 0.9)
paste(hero, HX, HY)
for k, size in enumerate((4, 3, 3, 2)):  # data bits streaming from the blaster into the virus
    x, y = HX + 75 + k * 6, HY + 50 + k * 6
    ImageDraw.Draw(im).rectangle([x, y, x + size, y + size], fill=(90, 230, 255) if k % 2 else (255, 255, 255), outline=(20, 120, 220))

big = im.convert("RGB").resize((512, 512), Image.NEAREST)
big.save(HERE / "icon-512.png", optimize=True)
for n in (256, 128, 114):
    big.resize((n, n), Image.LANCZOS if n == 114 else Image.NEAREST).save(HERE / f"icon-{n}.png", optimize=True)
face = big.crop((80, 76, 304, 300))  # the small sizes show Byte's face only
for n in (32, 16):
    face.resize((n, n), Image.LANCZOS).save(HERE / f"icon-{n}.png", optimize=True)
face.resize((48, 48), Image.LANCZOS).save(HERE / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])

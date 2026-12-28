"""Cuts the rendered materials into 32x32 tiles for the game. One row per material:
   8 colour tiles (top x4, wall x2, trim x2), 8 glow masks, 8 normal maps. Called by build_tiles.mjs."""
import json, os, sys
from PIL import Image
src, dst = sys.argv[1:3]
for tid in ["shared", "gpu", "ram", "cpu", "motherboard", "drive"]:
    f = f"{src}/tileset_{tid}"
    if not os.path.exists(f + "_color.json"): continue
    cj, nj = (json.load(open(f"{f}_{k}.json"))["frames"] for k in ("color", "normal"))
    ci, ni = (Image.open(f"{f}_{k}.png").convert("RGB") for k in ("color", "normal"))
    NS = next(k[k.index("_top") + 4:] for k in nj if "_top" in k)
    names = [k[:-4] for k in cj if k.endswith("_top")]
    out = Image.new("RGB", (768, 32 * len(names)))
    def tiles(img, frames, base, row, col, suffix=""):
        t, s = (frames[f"{base}_{p}{suffix}"]["frame"] for p in ("top", "side"))
        x, y = t["x"] + 8, t["y"] + 8
        for i, (a, b) in enumerate([(0, 0), (32, 0), (0, 32), (32, 32)]): out.paste(img.crop((x + a, y + b, x + a + 32, y + b + 32)), (col + i * 32, row))
        x, y = s["x"] + 8, s["y"] + 16
        for i in (0, 1):
            out.paste(img.crop((x + i * 32, y + 16, x + i * 32 + 32, y + 48)), (col + 128 + i * 32, row))
            out.paste(img.crop((x + i * 32, y, x + i * 32 + 32, y + 32)), (col + 192 + i * 32, row))
    for r, n in enumerate(names):
        tiles(ci, cj, n, r * 32, 0); tiles(ci, cj, n, r * 32, 256, "_glow"); tiles(ni, nj, n, r * 32, 512, NS)
    out.save(f"{dst}/tileset_{tid}.webp", lossless=True, quality=100, method=6)
    json.dump({"materials": names}, open(f"{dst}/tileset_{tid}.json", "w"))
    print(tid, out.size, round(os.path.getsize(f"{dst}/tileset_{tid}.webp") / 1024), "KB")

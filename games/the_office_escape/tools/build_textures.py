"""Turn the downloaded ambientCG (CC0) maps into the small WebP textures the game loads.

  python tools/build_textures.py <folder with the ambientCG downloads>

"grey" maps are desaturated and normalised to one brightness, so the game can tint a
single carpet or wood texture to any color. Nothing here is needed to play the game.
"""
import sys
from pathlib import Path
from PIL import Image, ImageOps, ImageStat

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent.parent / "assets" / "textures"
SETS = {  # name: (ambientCG id, size, grey, target mean)
    "carpet": ("Carpet016", 512, True, 205),
    "carpet_grid": ("Carpet004", 512, True, 150),
    "concrete": ("Concrete034", 512, True, 200),
    "corduroy": ("Fabric026", 256, True, 190),
    "wood": ("Wood092", 512, True, 200),
    "floorboards": ("WoodFloor051", 512, True, 195),
    "plaster": ("PaintedPlaster017", 512, True, 228),
    "tiles": ("Tiles107", 512, True, 235),
    "ceiling": ("OfficeCeiling001", 512, True, 235),
}
for name, (aid, size, grey, mean) in SETS.items():
    folder = SRC / aid
    color = Image.open(next(folder.glob("*Color.jpg"))).convert("RGB")
    if grey:
        g = ImageOps.grayscale(color)
        m = ImageStat.Stat(g).mean[0]
        k = mean / m
        color = g.point(lambda v: max(0, min(255, round(mean + (v - m) * max(1, k) ** 0.7)))).convert("RGB")
    color.resize((size, size), Image.LANCZOS).save(OUT / f"{name}_albedo.webp", quality=80, method=6)
    normal = Image.open(next(folder.glob("*NormalGL.jpg"))).convert("RGB")
    normal.resize((size, size), Image.LANCZOS).save(OUT / f"{name}_normal.webp", quality=82, method=6)
    print(name, *(f"{p.name}:{p.stat().st_size // 1024}KB" for p in OUT.glob(f"{name}_*.webp")))

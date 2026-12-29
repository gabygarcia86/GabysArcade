"""
Turns the exported maps of every surface into the three files the game loads (assets/textures/<name>/):
  _color.webp   albedo
  _normal.webp  OpenGL normal map
  _mask.webp    red: occlusion, green: roughness, blue: glow
Usage: python pack.py            Needs Pillow.
"""
import os, glob
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
SRC, OUT = os.path.join(HERE, "..", "exports"), os.path.join(HERE, "..", "..", "..", "assets", "textures")
total = 0
for d in sorted(os.listdir(SRC)):
    f = {k: glob.glob(os.path.join(SRC, d, "**", f"*{k}*.png"), recursive=True) for k in ("lbedo", "ormal", "oughness", "mission", "AO")}
    f["AO"] = f["AO"] or glob.glob(os.path.join(SRC, d, "**", "*cclusion*.png"), recursive=True) or glob.glob(os.path.join(SRC, d, "**", "*ao*.png"), recursive=True)
    im = {k: Image.open(v[0]) for k, v in f.items() if v}
    os.makedirs(os.path.join(OUT, d), exist_ok=True)
    p = lambda n: os.path.join(OUT, d, f"texture_{d}_{n}.webp")
    im["lbedo"].convert("RGB").resize((1024, 1024), Image.LANCZOS).save(p("color"), quality=74, method=6)
    im["ormal"].convert("RGB").resize((1024, 1024), Image.LANCZOS).save(p("normal"), quality=84, method=6)
    Image.merge("RGB", [im[k].convert("L").resize((512, 512), Image.LANCZOS) for k in ("AO", "oughness", "mission")]).save(p("mask"), quality=82, method=6)
    s = sum(os.path.getsize(p(n)) for n in ("color", "normal", "mask"))
    total += s
    print(d, f"{s // 1024} KB")
print("total", total // 1024, "KB")

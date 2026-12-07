"""
Rebuild and export every Droid Factory model.

In Blender: Scripting tab -> open this file -> Run Script.
From a terminal (from games/droid_factory):
    blender -b --python blender/pipeline/run.py
    blender -b --python blender/pipeline/run.py -- parts      (only droid parts + weapons)
    blender -b --python blender/pipeline/run.py -- arenas     (only arenas)
    blender -b --python blender/pipeline/run.py -- factory    (only the menu factory)

Run `node tools/export-arenas.mjs` first whenever src/data/arenas.js changes.
Work happens in a scene called "DroidFactory"; nothing in other scenes is touched.
"""
import bpy, os, sys

PIPELINE_DIR = os.path.dirname(os.path.abspath(__file__)) if "__file__" in dir() else bpy.path.abspath("//")
G = {"__name__": "df_build", "PIPELINE_DIR": PIPELINE_DIR}
for f in ("df_lib.py", "build_droids.py", "build_weapons.py", "preview_assembly.py", "build_arenas.py", "build_factory.py", "export_all.py"):
    exec(open(os.path.join(PIPELINE_DIR, f)).read(), G)

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
what = set(args) or {"parts", "arenas", "factory"}

sc = bpy.data.scenes.get("DroidFactory") or bpy.data.scenes.new("DroidFactory")
if bpy.context.window:
    bpy.context.window.scene = sc


def solo(name):
    for c in bpy.data.collections:
        if c.name.startswith(("AR_", "DF_", "ENV_")):
            c.hide_viewport = c.hide_render = (c.name != name)


if "parts" in what:
    G["build_all"]()
    G["build_weapons"]()
    G["purge_orphans"]()
    for cname in G["TARGETS"]:
        solo(cname)
        G["export_parts"]([cname])
if "arenas" in what:
    G["build_arenas"]()
    for aid in ("factory", "scrapyard", "desert", "frozen", "volcanic", "orbital"):
        solo("AR_" + aid)
        G["export_arenas"]([aid])
if "factory" in what:
    G["build_factory"]()
    solo("ENV_factory")
    G["export_factory"]()
print("Droid Factory export complete:", sorted(what))

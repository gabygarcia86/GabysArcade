"""
Rebuild and export RISE OF EMPIRES models.

From a terminal, in games/rise_of_empires:
    blender -b --factory-startup --python blender/pipeline/run.py -- units            every unit
    blender -b --factory-startup --python blender/pipeline/run.py -- units archer king   some units
    blender -b --factory-startup --python blender/pipeline/run.py -- bases
    blender -b --factory-startup --python blender/pipeline/run.py -- board
    blender -b --factory-startup --python blender/pipeline/run.py -- env              all 8 battlefields
    blender -b --factory-startup --python blender/pipeline/run.py -- props            dice
    blender -b --factory-startup --python blender/pipeline/run.py -- preview out.png archer king ...
Or in Blender's Scripting tab: open this file and Run Script (builds everything).

GLB files go to assets/models/, editable .blend files to blender/.
"""
import bpy, os, sys

PIPELINE_DIR = os.path.dirname(os.path.abspath(__file__)) if "__file__" in dir() else bpy.path.abspath("//")
GAME = os.path.normpath(os.path.join(PIPELINE_DIR, "..", ".."))
G = {"__name__": "roe_build", "PIPELINE_DIR": PIPELINE_DIR, "GAME": GAME}
for f in ("roe_lib.py", "build_figures.py", "build_units.py", "build_bases.py", "build_board.py", "build_env.py", "build_props.py", "export_all.py"):
    p = os.path.join(PIPELINE_DIR, f)
    if os.path.exists(p):
        exec(compile(open(p, encoding="utf8").read(), p, "exec"), G)

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
what = args[0] if args else "all"
rest = args[1:]

sc = bpy.context.scene
for o in list(sc.objects):
    bpy.data.objects.remove(o, do_unlink=True)

if what in ("units", "all"):
    G["export_units"](rest or None)
if what in ("bases", "all"):
    G["export_bases"]()
if what in ("board", "all") and "export_board" in G:
    G["export_board"]()
if what in ("env", "all") and "export_envs" in G:
    G["export_envs"](rest or None)
if what in ("props", "all") and "export_props" in G:
    G["export_props"]()
if what == "envpreview":
    G["preview_env"](rest[0], rest[1], tuple(rest[2:]) or ("game",))
if what == "preview":
    G["preview"](rest[0], rest[1:])
print("RoE pipeline done:", what, rest)

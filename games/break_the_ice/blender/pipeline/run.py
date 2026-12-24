"""
Rebuild and export every Break The Ice model.

In Blender: Scripting tab -> open this file -> Run Script.
From a terminal (from games/break_the_ice):
    blender -b blender/break_the_ice.blend --python blender/pipeline/run.py
    blender -b blender/break_the_ice.blend --python blender/pipeline/run.py -- penguin      (only the penguin)
    blender -b blender/break_the_ice.blend --python blender/pipeline/run.py -- ice          (only ice blocks + tools)
    blender -b blender/break_the_ice.blend --python blender/pipeline/run.py -- environment  (only the arctic scenery)
    blender -b blender/break_the_ice.blend --python blender/pipeline/run.py -- extras       (only power-ups + hazards)
    blender -b blender/break_the_ice.blend --python blender/pipeline/run.py -- logo         (only the title logo render)
Open the .blend as shown: the saved file keeps only the BTI_* scenes that exist, so a
partial rebuild started from an empty Blender would drop the scenes it didn't rebuild.

Outputs
  blender/exports/penguin.glb     Pebble the penguin: rig, 11 clips, skin accessories.
                                  The game loads assets/models/penguin_v2.glb instead: run
                                  compress_penguin.mjs after this to update it
  assets/models/ice.glb           ice block types, debris shards, crack overlays, ice hammer
  assets/models/environment.glb   icebergs, floes, cliffs, igloo camp
  assets/models/extras.glb        score power-ups and hazards (leaping fish, wave, iceberg)
  assets/ui/logo.webp             the 3D title logo, rendered with Cycles (a GPU helps)
  blender/textures/*.png          procedural textures (packed into the GLBs, so the game
                                  never loads these files)
  blender/break_the_ice.blend     editable source, one scene per asset group

Work happens in scenes called BTI_*; nothing in other scenes is touched.
"""
import bpy, os, sys

PIPELINE_DIR = os.path.dirname(os.path.abspath(__file__)) if "__file__" in dir() else bpy.path.abspath("//")
GAME = os.path.normpath(os.path.join(PIPELINE_DIR, "..", ".."))
G = {"__name__": "bti_build", "PIPELINE_DIR": PIPELINE_DIR, "GAME": GAME}
for f in ("bti_lib.py", "build_penguin.py", "build_skins.py", "build_skins_more.py", "build_ice.py", "build_environment.py", "build_extras.py", "build_logo.py"):
    p = os.path.join(PIPELINE_DIR, f)
    if os.path.exists(p):
        exec(compile(open(p, encoding="utf-8").read(), p, "exec"), G)

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
what = set(args) or {"penguin", "ice", "environment", "extras", "logo"}

if "penguin" in what:
    sc, arm, body, accs = G["build_penguin"]()
    print("penguin:", G["export_penguin"](sc, arm, body, accs))
if "ice" in what and "build_ice" in G:
    print("ice:", G["export_ice"](*G["build_ice"]()))
if "environment" in what and "build_environment" in G:
    print("environment:", G["export_environment"](*G["build_environment"]()))
if "extras" in what and "build_extras" in G:
    print("extras:", G["export_extras"](*G["build_extras"]()))
if "logo" in what and "build_logo" in G:
    print("logo:", G["render_logo"](G["build_logo"]()))

G["purge_orphans"]()
scenes = [bpy.data.scenes[n] for n in ("BTI_Penguin", "BTI_Ice", "BTI_Environment", "BTI_Extras", "BTI_Logo") if n in bpy.data.scenes]
G["save_blend"](os.path.join(GAME, "blender", "break_the_ice.blend"), scenes)
print("saved blend with", [s.name for s in scenes])

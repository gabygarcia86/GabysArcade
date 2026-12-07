"""
Exports the built collections to GLB and saves editable .blend files.

  GLB (game assets)                                   .blend (editable sources)
  assets/models/components/bodies.glb                 blender/droids/bodies.blend
  assets/models/components/domes.glb                  blender/droids/domes.blend
  assets/models/components/mobility.glb               blender/droids/mobility.blend
  assets/models/components/armor.glb                  blender/droids/armor.blend
  assets/models/accessories/accessories.glb           blender/accessories/accessories.blend
  assets/models/weapons/weapons.glb                   blender/weapons/weapons.blend
  assets/models/arenas/<id>.glb                       blender/arenas/<id>.blend
  assets/models/environments/factory.glb              blender/environments/factory.blend

Each .blend holds one scene with that category's collection, so it opens ready to edit.
"""
import bpy, os

GAME = os.path.normpath(os.path.join(os.path.dirname(PIPELINE_DIR), ".."))  # noqa: F821 (set by run.py)

TARGETS = {
    "DF_Bodies": ("assets/models/components/bodies.glb", "blender/droids/bodies.blend"),
    "DF_Domes": ("assets/models/components/domes.glb", "blender/droids/domes.blend"),
    "DF_Mobility": ("assets/models/components/mobility.glb", "blender/droids/mobility.blend"),
    "DF_Armor": ("assets/models/components/armor.glb", "blender/droids/armor.blend"),
    "DF_Accessories": ("assets/models/accessories/accessories.glb", "blender/accessories/accessories.blend"),
    "DF_Weapons": ("assets/models/weapons/weapons.glb", "blender/weapons/weapons.blend"),
}


def _all(col):
    return list(col.all_objects)


def save_collection_blend(col, path):
    """Write a .blend containing one scene that holds this collection (plus preview lights)."""
    sc = bpy.data.scenes.new("DF_Save_" + col.name)
    sc.collection.children.link(col)
    for nm in ("DF_Key", "DF_Fill", "DF_Rim"):
        ob = bpy.data.objects.get(nm)
        if ob:
            sc.collection.objects.link(ob)
    w = bpy.data.worlds.get("DF_World")
    if w:
        sc.world = w
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.data.libraries.write(path, {sc}, fake_user=False, compress=True)
    bpy.data.scenes.remove(sc)


def export_collection(cname, glb_rel, blend_rel, draco=True):
    col = bpy.data.collections[cname]
    glb = os.path.join(GAME, glb_rel)
    os.makedirs(os.path.dirname(glb), exist_ok=True)
    export_glb(_all(col), glb, draco=draco)  # noqa: F821 (df_lib)
    save_collection_blend(col, os.path.join(GAME, blend_rel))
    return os.path.getsize(glb)


def export_parts(names=None):
    out = {}
    for cname, (g, b) in TARGETS.items():
        if names and cname not in names:
            continue
        if bpy.data.collections.get(cname):
            out[cname] = export_collection(cname, g, b)
    return out

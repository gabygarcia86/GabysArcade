"""
Export and preview helpers.

  assets/models/units/<id>.glb            one miniature per unit (empty unit_<id> + parts)
  assets/models/units/bases/<faction>.glb faction bases
  blender/units/<category>.blend          editable sources, one file per unit category
  blender/units/bases.blend
"""
import bpy, os, math
from mathutils import Vector

UNIT_CATEGORY = {}


def _unit_categories():
    cats = {
        "infantry": ["swordsman", "spearman", "axeman", "mace_warrior", "duelist", "shield_guard"],
        "ranged": ["archer", "crossbowman", "mounted_archer", "javelin_thrower", "slinger", "fire_archer"],
        "cavalry": ["knight_cavalry", "light_cavalry", "heavy_horseman", "royal_cavalier", "charioteer", "wolf_rider"],
        "heavy": ["warhammer_brute", "greatsword_knight", "berserker", "paladin", "black_knight", "executioner"],
        "support": ["standard_bearer", "field_medic", "war_horn", "commander", "engineer", "battle_monk"],
        "siege": ["battering_ram", "trebuchet", "siege_tower", "ballista", "catapult", "war_wagon"],
        "fantasy": ["fire_mage", "ice_mage", "storm_mage", "druid", "necromancer", "battle_mage"],
        "unique": ["stone_golem", "dragon_rider", "war_bear", "skeleton_warrior", "assassin", "troll", "falconer", "champion",
                   "boar_rider", "minotaur", "griffin_rider", "shadow_ranger", "ogre", "treant", "holy_guardian",
                   "spectral_knight", "phoenix", "king"],
    }
    for c, ids in cats.items():
        for i in ids:
            UNIT_CATEGORY[i] = c
    return cats


def _save_blend(path, objs):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = set(objs)
    bpy.data.libraries.write(path, data, fake_user=True, compress=True)


def export_units(ids=None):
    cats = _unit_categories()
    ids = ids or [i for c in cats.values() for i in c]
    out_dir = os.path.join(GAME, "assets", "models", "units")  # noqa: F821
    os.makedirs(out_dir, exist_ok=True)
    by_cat = {}
    report = []
    for uid in ids:
        col = collection("U_" + uid)  # noqa: F821
        root = build_unit(uid, col)  # noqa: F821
        objs = tree(root)  # noqa: F821
        path = os.path.join(out_dir, uid + ".glb")
        export_glb(objs, path, draco=True)  # noqa: F821
        report.append((uid, tri_count(objs), os.path.getsize(path)))  # noqa: F821
        by_cat.setdefault(UNIT_CATEGORY.get(uid, "unique"), []).extend(objs)
    for cat, objs in by_cat.items():
        _save_blend(os.path.join(GAME, "blender", "units", cat + ".blend"), objs)  # noqa: F821
    for uid, tris, size in report:
        print(f"UNIT {uid:18s} {tris:6d} tris {size / 1024:6.1f} KB")
    purge_orphans()  # noqa: F821


def export_bases():
    out_dir = os.path.join(GAME, "assets", "models", "units", "bases")  # noqa: F821
    os.makedirs(out_dir, exist_ok=True)
    col = collection("BASES")  # noqa: F821
    objs = []
    for fid in FACTION_IDS:  # noqa: F821
        ob = build_base(fid, col)  # noqa: F821
        export_glb([ob], os.path.join(out_dir, fid + ".glb"), draco=True)  # noqa: F821
        objs.append(ob)
        print(f"BASE {fid} {tri_count([ob])} tris")  # noqa: F821
    _save_blend(os.path.join(GAME, "blender", "units", "bases.blend"), objs)  # noqa: F821


# ------------------------------------------------------------------ preview renders
def _setup_render(path, res=(1600, 900)):
    sc = bpy.context.scene
    for eng in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE", "BLENDER_WORKBENCH"):
        try:
            sc.render.engine = eng
            break
        except TypeError:
            continue
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.film_transparent = False
    sc.render.filepath = path
    w = sc.world or bpy.data.worlds.new("W")
    sc.world = w
    try:
        w.use_nodes = True
        bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
        bg.inputs[0].default_value = (0.18, 0.2, 0.24, 1)
        bg.inputs[1].default_value = 0.8
    except Exception:
        pass
    for name, energy, rot in (("Key", 4.0, (0.9, 0.2, -0.6)), ("Fill", 1.5, (1.0, -0.3, 2.4)), ("Rim", 2.5, (-1.0, 0.0, 3.4))):
        ld = bpy.data.lights.new(name, "SUN")
        ld.energy = energy
        lo = bpy.data.objects.new(name, ld)
        lo.rotation_euler = rot
        sc.collection.objects.link(lo)


def preview(out, ids):
    """Render a lineup of units (with valor bases) to a PNG for inspection."""
    cats = _unit_categories()
    ids = ids or [i for c in cats.values() for i in c][:12]
    sc = bpy.context.scene
    col = collection("PREVIEW")  # noqa: F821
    n = len(ids)
    cols = min(n, 4)
    for k, uid in enumerate(ids):
        root = build_unit(uid, col)  # noqa: F821
        x = (k % cols - (cols - 1) / 2) * 1.0
        y = (k // cols) * 1.2
        root.location = (x, y, 0.07)
        b = build_base(["valor", "shadow", "frostborn", "emerald", "ironforge", "sunfire", "undying", "dragoncrest", "savage", "celestial"][k % 10], col)  # noqa: F821
        b.location = (x, y, 0)
        sz = root.get("base", "s")
        sc_ = {"s": 0.85, "m": 1.0, "l": 1.15}[sz]
        b.scale = (sc_, sc_, sc_)
        root.location = (x, y, 0.07 * sc_)
    cam_d = bpy.data.cameras.new("Cam")
    cam_d.lens = 50
    cam = bpy.data.objects.new("Cam", cam_d)
    sc.collection.objects.link(cam)
    rows = (n + cols - 1) // cols
    cam.location = (0, -cols * 0.95 - 0.8 - rows * 0.5, 1.2 + rows * 0.6)
    target = Vector((0, (rows - 1) * 0.6, 0.3))
    d = target - cam.location
    cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    sc.camera = cam
    _setup_render(out)
    bpy.ops.render.render(write_still=True)
    print("PREVIEW written", out)


def preview_env(out, map_id, views=("game",)):
    """Render the board inside one environment from the default game camera."""
    sc = bpy.context.scene
    col = collection("PREV_ENV")  # noqa: F821
    build_board(col)  # noqa: F821
    build_env(map_id, col)  # noqa: F821
    cam_d = bpy.data.cameras.new("Cam")
    cam_d.lens = 28
    cam_d.clip_end = 400
    cam = bpy.data.objects.new("Cam", cam_d)
    sc.collection.objects.link(cam)
    sc.camera = cam
    _setup_render(out, res=(1280, 720))
    for v in views:
        if v == "game":
            cam.location = (0, -15.5, 14)
            target = Vector((0, 1.0, -0.5))
        elif v == "far":
            cam.location = (0, -30, 12)
            target = Vector((0, 15, 3))
        else:
            cam.location = (24, -16, 9)
            target = Vector((0, 6, 1))
        cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = out.replace(".png", f"_{v}.png")
        bpy.ops.render.render(write_still=True)
    print("ENV PREVIEW", out)

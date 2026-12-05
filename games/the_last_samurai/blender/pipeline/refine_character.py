"""
The Last Samurai: Blender character pipeline.

Takes a character exported from the game (tools/model-viewer.html > Export, mesh + skeleton +
every animation clip), refines it in Blender and writes:
  - the editable source:  blender/<category>/<name>.blend
  - the game-ready model: assets/models/<folder>/<name>.glb

Refinement steps:
  1. Import, remove import helpers, name the rig and mesh consistently.
  2. Weld vertices, smooth shading with sharp edges above 40 degrees (curved parts read smooth,
     armour plates stay crisp).
  3. Rebuild PBR materials: cloth/skin, lacquered metal, and emissive for glowing eyes and edges.
  4. Bake Cycles ambient occlusion (rest pose) into the vertex colours and add a hand-painted
     highlight on convex metal edges.
  5. Add a narrow edge bevel with hardened normals (live modifier, applied on export).
  6. Save the .blend (with every action) and export a lean GLB: mesh, skin and vertex colours.
  7. Export the shared animation library (rig + all actions) to assets/animations/.

Run inside Blender (Text Editor > Run Script, or exec from the MCP connection):
    REFINE_TYPES = ["hiroshi"]      # optional; defaults to every character
    RAW_DIR = r"C:/path/to/raw_glb"  # folder holding <type>.glb exports from the model viewer
    exec(open(r"<repo>/games/the_last_samurai/blender/pipeline/refine_character.py").read())
Bone names and action names are kept exactly, because the game drives them by name.
"""
import bpy
import bmesh
import math
import os

GAME = globals().get("GAME_DIR") or r"E:/GIT/GabysArcade/games/the_last_samurai"
RAW = globals().get("RAW_DIR")

CHARACTERS = {
    # type: (blender folder, models folder, file name)
    "hiroshi": ("characters", "player", "hiroshi_kage"),
    # Battle-worn stages: scratched plates, bandages, a torn scarf, a broken shoulder guard.
    "hiroshi_w1": ("characters", "player", "hiroshi_kage_worn1"),
    "hiroshi_w2": ("characters", "player", "hiroshi_kage_worn2"),
    "hiroshi_w3": ("characters", "player", "hiroshi_kage_worn3"),
    "samurai": ("enemies", "enemies", "samurai"),
    "ninja": ("enemies", "enemies", "ninja"),
    "heavy": ("enemies", "enemies", "heavy_samurai"),
    "sumo": ("enemies", "enemies", "sumo_warrior"),
    "elite": ("enemies", "enemies", "elite_samurai"),
    "shadow_assassin": ("bosses", "bosses", "shadow_assassin"),
    "iron_warlord": ("bosses", "bosses", "iron_warlord"),
    "crimson_blade": ("bosses", "bosses", "crimson_blade"),
    "dragon_general": ("bosses", "bosses", "dragon_general"),
    "lord_akuma": ("bosses", "bosses", "lord_akuma"),
}


def window_override():
    win = bpy.context.window_manager.windows[0]
    area = next((a for a in win.screen.areas if a.type == "VIEW_3D"), win.screen.areas[0])
    return bpy.context.temp_override(window=win, area=area, screen=win.screen)


def clear_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.armatures, bpy.data.materials, bpy.data.actions, bpy.data.images, bpy.data.collections):
        for item in list(coll):
            coll.remove(item)


def import_character(ctype):
    path = os.path.join(RAW, f"{ctype}.glb")
    with window_override():
        bpy.ops.import_scene.gltf(filepath=path, merge_vertices=True, import_shading="FLAT", bone_heuristic="BLENDER")
    root = bpy.data.objects.get(ctype)
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    mesh = next(o for o in bpy.data.objects if o.type == "MESH" and o.parent == arm)
    # Import helpers: the bone display shape and the sword-tip markers (the game adds its own).
    for o in list(bpy.data.objects):
        if o not in (root, arm, mesh):
            bpy.data.objects.remove(o, do_unlink=True)
    for c in list(bpy.data.collections):
        if c.name.startswith("glTF_not_exported"):
            bpy.data.collections.remove(c)
    arm.name = f"{ctype}_rig"
    arm.data.name = f"{ctype}_skeleton"
    mesh.name = f"{ctype}_mesh"
    mesh.data.name = f"{ctype}_mesh"
    return root, arm, mesh


def shade(mesh):
    me = mesh.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0004)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(40))


def add_bevel(mesh, width=0.006):
    """Narrow chamfer on hard edges so plate and box edges catch the light (applied on export)."""
    mod = mesh.modifiers.new("EdgeBevel", "BEVEL")
    mod.width = width
    mod.segments = 1
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(35)
    mod.harden_normals = True
    mod.use_clamp_overlap = True
    # Keep the armature last so the bevel is computed in rest pose.
    arm_mod = next((m for m in mesh.modifiers if m.type == "ARMATURE"), None)
    if arm_mod:
        with bpy.context.temp_override(object=mesh):
            bpy.ops.object.modifier_move_to_index(modifier=mod.name, index=0)
    return mod


def classify_materials(mesh):
    """Returns {slot_index: 'matte' | 'metal' | 'glow'} from the imported glTF materials."""
    kinds = {}
    for i, mat in enumerate(mesh.data.materials):
        kind = "matte"
        if mat and mat.use_nodes:
            bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
            if bsdf is None:
                kind = "glow"  # unlit materials come in without a Principled BSDF
            elif bsdf.inputs["Metallic"].default_value > 0.3:
                kind = "metal"
        kinds[i] = kind
    return kinds


def average_color(mesh, slot):
    me = mesh.data
    col = me.attributes["Color"].data
    total, n = [0.0, 0.0, 0.0], 0
    for poly in me.polygons:
        if poly.material_index != slot:
            continue
        for li in poly.loop_indices:
            c = col[li].color
            total[0] += c[0]; total[1] += c[1]; total[2] += c[2]
            n += 1
    return [t / max(1, n) for t in total]


def build_materials(mesh, ctype):
    kinds = classify_materials(mesh)
    for i, kind in kinds.items():
        mat = bpy.data.materials.new(f"{ctype}_{kind}")
        mat.use_nodes = True
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
        attr = nodes.new("ShaderNodeVertexColor")
        attr.layer_name = "Color"
        attr.location = (-400, 200)
        links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
        if kind == "matte":
            bsdf.inputs["Roughness"].default_value = 0.82
            bsdf.inputs["Metallic"].default_value = 0.0
        elif kind == "metal":
            bsdf.inputs["Roughness"].default_value = 0.36
            bsdf.inputs["Metallic"].default_value = 0.65
        else:
            avg = average_color(mesh, i)
            bsdf.inputs["Roughness"].default_value = 0.5
            bsdf.inputs["Emission Color"].default_value = (*avg, 1.0)
            bsdf.inputs["Emission Strength"].default_value = 4.0
        mesh.data.materials[i] = mat
    return kinds


def bake_ao_and_wear(mesh, arm, kinds, ao_strength=0.62, wear=1.22):
    scene = bpy.context.scene
    try:
        scene.render.engine = "CYCLES"
    except TypeError:
        pass
    scene.cycles.samples = 96
    scene.cycles.device = "CPU"
    if scene.world is None:
        scene.world = bpy.data.worlds.new("World")
    scene.world.light_settings.distance = 0.35
    me = mesh.data
    ao = me.color_attributes.new("AO", "BYTE_COLOR", "CORNER")
    me.color_attributes.active_color = ao
    arm.data.pose_position = "REST"
    for o in bpy.data.objects:
        if o.name in bpy.context.view_layer.objects:
            o.select_set(False)
    mesh.select_set(True)
    bpy.context.view_layer.objects.active = mesh
    with window_override():
        bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
    arm.data.pose_position = "POSE"

    # Convex edges on metal get a lighter, worn highlight.
    bm = bmesh.new()
    bm.from_mesh(me)
    convex = set()
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle_signed(0.0) > math.radians(35):
            convex.add(e.verts[0].index)
            convex.add(e.verts[1].index)
    bm.free()

    col = me.attributes["Color"].data
    aod = me.attributes["AO"].data
    for poly in me.polygons:
        metal = kinds.get(poly.material_index) == "metal"
        glow = kinds.get(poly.material_index) == "glow"
        for li in poly.loop_indices:
            if glow:
                continue
            a = aod[li].color[0]
            k = 1.0 - ao_strength * (1.0 - a)
            if metal and me.loops[li].vertex_index in convex:
                k *= wear
            c = col[li].color
            col[li].color = (min(1, c[0] * k), min(1, c[1] * k), min(1, c[2] * k), c[3])
    me.color_attributes.remove(me.color_attributes["AO"])
    me.color_attributes.active_color = me.color_attributes["Color"]
    me.color_attributes.render_color_index = me.color_attributes.active_color_index


def tidy_animation(arm):
    # Show the idle pose in the saved file; every action stays available for export.
    ad = arm.animation_data
    if ad:
        idle = bpy.data.actions.get("idle")
        if idle:
            ad.action = idle
        for a in bpy.data.actions:
            a.use_fake_user = True


def save_and_export(ctype):
    folder, models, name = CHARACTERS[ctype]
    blend_path = os.path.join(GAME, "blender", folder, f"{name}.blend")
    glb_path = os.path.join(GAME, "assets", "models", models, f"{name}.glb")
    os.makedirs(os.path.dirname(blend_path), exist_ok=True)
    os.makedirs(os.path.dirname(glb_path), exist_ok=True)
    try:
        bpy.context.scene.render.engine = "BLENDER_EEVEE"
    except TypeError:
        pass
    with window_override():
        # The .blend keeps the bevel as a live modifier; the export gets it applied.
        bpy.ops.wm.save_as_mainfile(filepath=blend_path, copy=True)
        for mesh in [o for o in bpy.data.objects if o.type == "MESH"]:
            for mod in [m for m in mesh.modifiers if m.type == "BEVEL"]:
                with bpy.context.temp_override(object=mesh, active_object=mesh):
                    bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.ops.export_scene.gltf(
            filepath=glb_path, export_format="GLB", export_skins=True, export_animations=False,
            export_animation_mode="ACTIONS", export_force_sampling=True, export_vertex_color="MATERIAL",
            export_all_vertex_colors=False, export_materials="EXPORT", export_yup=True, export_apply=False,
            export_texcoords=False, export_tangents=False, export_def_bones=False, export_leaf_bone=False,
            export_optimize_animation_size=True, use_selection=False,
            # Draco compression: the game decodes it with THREE.DRACOLoader.
            export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
            export_draco_position_quantization=14, export_draco_normal_quantization=10,
            export_draco_color_quantization=10, export_draco_generic_quantization=12,
        )
    return blend_path, glb_path


def export_animation_library():
    """One GLB with the shared rig and every action. All characters use the same skeleton, so the
    game plays these clips on every model. Edit an action in any character's .blend and re-run
    this to update the whole cast."""
    clear_scene()
    root, arm, mesh = import_character("hiroshi")
    bpy.data.objects.remove(mesh, do_unlink=True)
    tidy_animation(arm)
    path = os.path.join(GAME, "assets", "animations", "player", "samurai_rig_actions.glb")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with window_override():
        bpy.ops.export_scene.gltf(
            filepath=path, export_format="GLB", export_skins=True, export_animations=True,
            export_animation_mode="ACTIONS", export_force_sampling=False, export_optimize_animation_size=True,
            export_materials="NONE", export_yup=True, use_selection=False,
        )
    print(f"animation library: {len(bpy.data.actions)} actions -> {path} ({os.path.getsize(path)} bytes)")


def refine(ctype):
    clear_scene()
    root, arm, mesh = import_character(ctype)
    shade(mesh)
    kinds = build_materials(mesh, ctype)
    bake_ao_and_wear(mesh, arm, kinds)
    add_bevel(mesh)
    tidy_animation(arm)
    blend_path, glb_path = save_and_export(ctype)
    tris = sum(len(p.vertices) - 2 for p in mesh.data.polygons)
    print(f"{ctype}: {tris} tris, materials {sorted(set(kinds.values()))}, actions {len(bpy.data.actions)} -> {glb_path} ({os.path.getsize(glb_path)} bytes)")


for _t in globals().get("REFINE_TYPES") or list(CHARACTERS):
    refine(_t)
if globals().get("EXPORT_ANIMATIONS", True):
    export_animation_library()

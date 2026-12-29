"""
Builds the game's 3D models. Run from the blender/pipeline folder:
  blender --background --factory-startup --python build.py -- characters enemies ...
  ... -- enemies/enemy_byte_bug        only one model
  ... --look out.png                   also renders a contact sheet of the models that were built
Each model saves an editable .blend in blender/<category>/ and a full-size .glb in
blender/exports/<category>/. tools/pack-models.mjs then makes the small files the game loads.
"""
import sys, os, time, importlib, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
import bskit
GAME = os.path.normpath(os.path.join(HERE, "..", ".."))
GROUPS = ["characters", "enemies", "bosses", "weapons", "items", "environment", "logo"]


def clean():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def main(args):
    look = None
    if "--look" in args:
        i = args.index("--look")
        look = args[i + 1]
        del args[i:i + 2]
    done = []
    for a in args or GROUPS:
        group, _, only = a.partition("/")
        mod = importlib.import_module("make_" + group)
        for name, fn in mod.MODELS.items():
            if only and not name.startswith(only):
                continue
            t = time.time()
            clean()
            k = bskit.Kit(name)
            opts = fn(k) or {}
            cat = opts.pop("category", group)
            for d in (f"{GAME}/blender/{cat}", f"{GAME}/blender/exports/{cat}"):
                os.makedirs(d, exist_ok=True)
            glb = f"{GAME}/blender/exports/{cat}/{name}.glb"
            tris = k.finish(glb, f"{GAME}/blender/{cat}/{name}.blend", **opts)
            print(f"MODEL {cat}/{name}: {tris} triangles, {len(k.bones)} bones, {len(k.clips)} clips, {os.path.getsize(glb) // 1024} KB, {time.time() - t:.1f} s", flush=True)
            done.append(glb)
    if look:
        sheet(done, look)


def sheet(files, out):
    """One picture of the exported files, as a game would load them."""
    clean()
    n = len(files)
    cols = math.ceil(math.sqrt(n * 1.7))
    for i, f in enumerate(files):
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=f)
        new = [o for o in bpy.data.objects if o not in before]
        for o in [o for o in new if o.type == "MESH" and o.name.startswith("Icosphere")]:
            new.remove(o)
            bpy.data.objects.remove(o)
        bpy.context.view_layer.update()
        P = [o.matrix_world @ bskit.Vector(c) for o in new if o.type == "MESH" for c in o.bound_box]
        lo, hi = [min(p[k] for p in P) for k in range(3)], [max(p[k] for p in P) for k in range(3)]
        s = 1.7 / max(hi[0] - lo[0], hi[2] - lo[2], (hi[1] - lo[1]) * 0.8)
        hold = bpy.data.objects.new("hold", None)
        bpy.context.collection.objects.link(hold)
        for o in new:
            if o.parent is None:
                o.parent = hold
        hold.scale = (s, s, s)
        hold.rotation_euler = (0, 0, D25)
        hold.location = ((i % cols) * 2.1, 0, -(i // cols) * 2.2 - lo[2] * s)
        for m in bpy.data.materials:
            if m.node_tree and not m.get("done"):
                m["done"] = 1
                bs = next((x for x in m.node_tree.nodes if x.type == "BSDF_PRINCIPLED"), None)
                if not bs:
                    continue
                nt = m.node_tree
                vc = nt.nodes.new("ShaderNodeVertexColor")
                vc.layer_name = "Color"
                uv = nt.nodes.new("ShaderNodeUVMap")
                uv.uv_map = "UVMap.001"
                sp = nt.nodes.new("ShaderNodeSeparateXYZ")
                inv = nt.nodes.new("ShaderNodeMath")
                inv.operation = "SUBTRACT"
                inv.inputs[0].default_value = 1
                gl = nt.nodes.new("ShaderNodeMath")
                gl.operation = "MULTIPLY_ADD"
                gl.inputs[1].default_value = -3
                gl.inputs[2].default_value = 3
                L = nt.links.new
                L(vc.outputs["Color"], bs.inputs["Base Color"])
                L(vc.outputs["Color"], bs.inputs["Emission Color"])
                L(vc.outputs["Alpha"], gl.inputs[0])
                L(gl.outputs[0], bs.inputs["Emission Strength"])
                L(uv.outputs[0], sp.inputs[0])
                L(sp.outputs[0], bs.inputs["Roughness"])
                L(sp.outputs[1], inv.inputs[1])
                L(inv.outputs[0], bs.inputs["Metallic"])
                bs.inputs["Alpha"].default_value = 1
                for l in list(bs.inputs["Alpha"].links):
                    nt.links.remove(l)
    sc = bpy.context.scene
    rows = math.ceil(n / cols)
    cam = bpy.data.cameras.new("cam")
    co = bpy.data.objects.new("cam", cam)
    bpy.context.collection.objects.link(co)
    cam.type = "ORTHO"
    w, h = cols * 2.1, rows * 2.2
    cam.ortho_scale = max(w, h * (1500 / 1000) if False else w)
    co.location = ((cols - 1) * 1.05, -30, -(rows - 1) * 1.1 + 0.9 + 6)
    co.rotation_euler = (math.radians(90 - 11.3), 0, 0)
    sc.camera = co
    for rot, e, c in (((50, 0, -35), 3.4, (1, 0.96, 0.9)), ((70, 0, 130), 2.2, (0.5, 0.7, 1))):
        l = bpy.data.lights.new("sun", "SUN")
        l.energy, l.color, l.angle = e, c, 0.2
        o = bpy.data.objects.new("sun", l)
        o.rotation_euler = [math.radians(a) for a in rot]
        bpy.context.collection.objects.link(o)
    wd = bpy.data.worlds.new("w")
    sc.world = wd
    wd.use_nodes = True
    bg = next(x for x in wd.node_tree.nodes if x.type == "BACKGROUND")
    bg.inputs[0].default_value = (0.09, 0.11, 0.2, 1)
    bg.inputs[1].default_value = 1.4
    for e in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
        try:
            sc.render.engine = e
            break
        except TypeError:
            pass
    sc.view_settings.view_transform = "Standard"
    sc.render.resolution_x = 1500
    sc.render.resolution_y = int(1500 * h / w)
    sc.render.filepath = out
    bpy.ops.render.render(write_still=True)


D25 = math.radians(25)
if __name__ == "__main__":
    main(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])

"""Builds and renders the logo: robot-white letters with grass growing out of them.
Run: blender -b --factory-startup -P logo_build.py -- <Oxanium 800 font file> <out folder> [samples]
Writes ui_logo.png (full size, transparent) and saves ../ui/ui_logo.blend."""
import bpy, math, random, sys
from mathutils import Vector
from pathlib import Path

font_file, out = sys.argv[sys.argv.index('--') + 1:][:2]
samples = int(sys.argv[-1]) if sys.argv[-1].isdigit() else 160
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
font = bpy.data.fonts.load(font_file)


def mat(name, color, rough=0.4, metal=0.0, coat=0.0, glow=0.0, spec=0.5):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    if glow:
        b.inputs['Emission Color'].default_value = (*color, 1)
        b.inputs['Emission Strength'].default_value = glow
    return m


shell = mat('shell', (0.93, 0.95, 0.97), 0.26, 0.0, 1.0)
side = mat('side', (0.008, 0.012, 0.018), 0.4, 0.3, 0.4)
visor = mat('visor', (0.004, 0.006, 0.010), 0.08, 0.2, 1.0)
eye = mat('eye', (0.04, 0.36, 1.0), 0.3, glow=3.2)
greens = [mat(f'grass{i}', c, 0.55) for i, c in enumerate([(0.10, 0.30, 0.025), (0.17, 0.42, 0.035), (0.30, 0.55, 0.06), (0.05, 0.20, 0.02)])]


def letter(ch, x, z, size):
    """One letter as a front plate over a dark body. Returns the body, its left edge moved to x, and its width."""
    objs = []
    for extrude, bevel, y, m in ((0.17, 0.025, 0.0, side), (0.035, 0.022, -0.175, shell)):
        cu = bpy.data.curves.new(ch, 'FONT')
        cu.body, cu.font, cu.size = ch, font, size
        cu.extrude, cu.bevel_depth, cu.bevel_resolution, cu.resolution_u = extrude * size, bevel * size, 3, 10
        cu.offset = -0.004 if m is shell else 0.018 * size
        o = bpy.data.objects.new(ch, cu)
        scene.collection.objects.link(o)
        o.rotation_euler.x = math.pi / 2
        o.data.materials.append(m)
        o.location = (0, y * size, 0)
        objs.append(o)
    bpy.context.view_layer.update()
    xs = [(objs[0].matrix_world @ Vector(c)).x for c in objs[0].bound_box]
    for o in objs:
        o.location.x += x - min(xs)
        o.location.z += z
    bpy.context.view_layer.update()
    return objs, max(xs) - min(xs)


def line(text, z, size, gap):
    row, x = [], 0
    for ch in text:
        objs, w = letter(ch, x, z, size)
        row.append((ch, objs, x, w))
        x += w + gap
    total = x - gap
    for i, (ch, objs, x0, w) in enumerate(row):
        for o in objs:
            o.location.x -= total / 2
        row[i] = (ch, objs, x0 - total / 2, w)
    bpy.context.view_layer.update()
    return row, total


top, w1 = line('TOUCH', 1.06, 1.0, 0.085)
low, w2 = line('GRASS', 0.0, 1.28, 0.06)

# the O looks at you
for ch, objs, x, w in top:
    if ch != 'O':
        continue
    bb = [objs[0].matrix_world @ Vector(c) for c in objs[0].bound_box]
    z0, z1 = min(v.z for v in bb), max(v.z for v in bb)
    cx, cz = x + w / 2, (z0 + z1) / 2
    bpy.ops.mesh.primitive_cube_add(size=1, location=(cx, -0.17, cz), scale=(w * 0.70, 0.16, (z1 - z0) * 0.40))
    o = bpy.context.object
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(visor)
    mod = o.modifiers.new('round', 'BEVEL')
    mod.width, mod.segments, mod.harden_normals = 0.055, 5, True
    for p in o.data.polygons:
        p.use_smooth = True
    for s in (-1, 1):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(cx + s * w * 0.150, -0.262, cz), scale=(w * 0.19, 0.03, 0.062), rotation=(0, s * -0.34, 0))
        o = bpy.context.object
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        o.data.materials.append(eye)
        mod = o.modifiers.new('round', 'BEVEL')
        mod.width, mod.segments = 0.014, 3

# ---------------------------------------------------------------- grass
verts, faces, mats = [], [], []


def blade(p, h, wide, lean, m, twist):
    n, base = 6, len(verts)
    a = Vector((math.cos(twist), math.sin(twist), 0))
    for i in range(n + 1):
        t = i / n
        c = p + Vector((lean.x * h * t * t, lean.y * h * t * t, h * (t - 0.22 * t * t * lean.length)))
        w = wide * (1 - t ** 1.8) + 0.0004
        verts.extend([c - a * w, c + a * w])
    for i in range(n):
        k = base + i * 2
        faces.append((k, k + 1, k + 3, k + 2))
        mats.append(m)


def on_top(row, dens, tall, only=None):
    """Blades on every part of the letters that looks up."""
    dg = bpy.context.evaluated_depsgraph_get()
    for ch, objs, x, w in row:
        ev = objs[0].evaluated_get(dg)
        me = ev.to_mesh()
        me.calc_loop_triangles()
        mw = ev.matrix_world
        zs = [(mw @ v.co).z for v in me.vertices]
        hi, lo = max(zs), min(zs)
        for t in me.loop_triangles:
            a, b, c = (mw @ me.vertices[i].co for i in t.vertices)
            nrm = (b - a).cross(c - a)
            area = nrm.length / 2
            if area < 1e-9 or nrm.normalized().z < 0.55:
                continue
            up = ((a.z + b.z + c.z) / 3 - lo) / (hi - lo)
            if only and not only(up):
                continue
            want = area * dens
            for _ in range(int(want) + (random.random() < want % 1)):
                u, v = random.random(), random.random()
                if u + v > 1:
                    u, v = 1 - u, 1 - v
                p = a + (b - a) * u + (c - a) * v
                k = 0.55 + 0.45 * math.sin(p.x * 5.1 + 1) * math.sin(p.x * 2.3)
                h = tall * random.uniform(0.45, 1.15) * (0.55 + 0.65 * k)
                blade(p - Vector((0, 0, 0.015)), h, random.uniform(0.007, 0.014), Vector((random.uniform(-0.5, 0.7), random.uniform(-0.55, 0.15), 0)), random.choice([0, 1, 1, 2, 2, 3]), random.uniform(-0.6, 0.6))
        ev.to_mesh_clear()


on_top(low, 2600, 0.26, lambda up: up > 0.75)
on_top(low, 900, 0.13, lambda up: up <= 0.75)
on_top(top, 420, 0.12, lambda up: up > 0.75)
# a lawn at the feet of the lower word
for i in range(5200):
    x = random.uniform(-w2 / 2 - 0.16, w2 / 2 + 0.16)
    edge = min(1, (w2 / 2 + 0.2 - abs(x)) / 0.35)
    y = random.uniform(-0.62, -0.02)
    k = 0.6 + 0.4 * math.sin(x * 4.3 + 2) * math.sin(x * 1.7)
    blade(Vector((x, y, -0.05 - 0.13 * max(0, 1 - (x / (w2 / 2 + 0.16)) ** 2) * (-y / 0.62) - random.uniform(0, 0.04))), random.uniform(0.12, 0.36) * k * (0.45 + 0.55 * edge), random.uniform(0.007, 0.014), Vector((random.uniform(-0.6, 0.8), random.uniform(-0.5, 0.2), 0)), random.choice([0, 0, 1, 1, 2, 3]), random.uniform(-0.6, 0.6))
me = bpy.data.meshes.new('grass')
me.from_pydata(verts, [], faces)
for m in greens:
    me.materials.append(m)
me.polygons.foreach_set('material_index', mats)
me.polygons.foreach_set('use_smooth', [True] * len(faces))
scene.collection.objects.link(bpy.data.objects.new('grass', me))

# ---------------------------------------------------------------- light and camera
world = bpy.data.worlds.new('w')
scene.world = world
world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
bg.inputs[0].default_value, bg.inputs[1].default_value = (0.42, 0.60, 0.85, 1), 0.55


def area(loc, size, power, color):
    li = bpy.data.lights.new('l', 'AREA')
    li.size, li.energy, li.color = size, power, color
    o = bpy.data.objects.new('l', li)
    o.location = loc
    o.rotation_euler = (Vector((0, 0, 0.8)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(o)


area((-3.2, -4.2, 4.6), 2.2, 420, (1.0, 0.95, 0.86))
area((4.4, -3.4, 1.4), 3.0, 120, (0.62, 0.80, 1.0))
area((1.0, 3.6, 4.0), 2.4, 420, (0.90, 1.0, 0.72))
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
scene.collection.objects.link(cam)
scene.camera = cam
cam.data.lens = 70
target = Vector((0, 0, 0.90))
cam.location = (-0.55, -11.2, 0.35)
cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
wide = max(w1, w2) + 0.5
cam.data.angle = 2 * math.atan(wide / 2 / 11.2) * 1.02

r = scene.render
r.engine = 'CYCLES'
try:
    p = bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'OPTIX'
    p.get_devices()
    for d in p.devices:
        d.use = True
    scene.cycles.device = 'GPU'
except Exception as e:
    print('CPU', e)
scene.cycles.samples = samples
scene.cycles.use_denoising = True
r.film_transparent = True
r.resolution_x, r.resolution_y = 1400, 760
scene.view_settings.view_transform = 'AgX'
scene.view_settings.exposure = 0.55
scene.view_settings.look = next((i.identifier for i in bpy.types.ColorManagedViewSettings.bl_rna.properties['look'].enum_items if 'Punchy' in i.name), 'None')
r.image_settings.file_format = 'PNG'
r.image_settings.color_mode = 'RGBA'
r.filepath = str(Path(out).resolve() / 'ui_logo.png')
bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=str(Path(__file__).resolve().parents[1] / 'ui' / 'ui_logo.blend'), compress=True)

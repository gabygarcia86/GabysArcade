"""Shared helpers for the Snow Free 3D model scripts. Blender 5.3, run headless:
blender -b --factory-startup --python <script>.py -- <args>"""
import bpy, bmesh, math, os, sys
import numpy as np
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.normpath(os.path.join(HERE, '..', '..'))
BL = os.path.join(GAME, 'blender')
EXP = os.path.join(BL, 'exports')
def args(): return sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []

def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def new(name, verts, faces, mat=None, uv=None, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(int(i) for i in f) for f in faces])
    if uv is not None:  # per vertex
        l = me.uv_layers.new(name='UVMap')
        uv = np.asarray(uv, float)
        idx = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', idx)
        l.data.foreach_set('uv', uv[idx].ravel())
    me.validate(); me.update()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    if mat: me.materials.append(mat)
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return ob

def co(ob, v=None):
    me = ob.data
    if v is None:
        a = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', a); return a.reshape(-1, 3)
    me.vertices.foreach_set('co', np.asarray(v, float).ravel()); me.update()

def normals(ob):
    a = np.empty(len(ob.data.vertices) * 3); ob.data.vertices.foreach_get('normal', a); return a.reshape(-1, 3)

def active(ob, *more):
    bpy.ops.object.select_all(action='DESELECT')
    for o in (ob, *more): o.select_set(True)
    bpy.context.view_layer.objects.active = ob

def apply(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    old = ob.data; ob.modifiers.clear(); ob.data = me; me.name = ob.name
    if old.users == 0: bpy.data.meshes.remove(old)
    return ob

def mod(ob, kind, **k):
    m = ob.modifiers.new(kind, kind)
    for a, b in k.items(): setattr(m, a, b)
    return m

def remesh(ob, size, smooth=2):
    mod(ob, 'REMESH', mode='VOXEL', voxel_size=size, use_smooth_shade=True)
    if smooth: mod(ob, 'SMOOTH', factor=.5, iterations=smooth)
    return apply(ob)

def decimate(ob, tris):
    n = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    if n > tris:
        mod(ob, 'DECIMATE', ratio=tris / n, use_collapse_triangulate=True); apply(ob)
    ob.data.polygons.foreach_set('use_smooth', [True] * len(ob.data.polygons)); ob.data.update()
    return ob

def join(name, obs):
    active(obs[0], *obs[1:])
    if len(obs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = o.data.name = name
    return o

def dup(ob, name=None, mirror=False):
    o = ob.copy(); o.data = ob.data.copy(); o.name = name or ob.name + '_copy'; bpy.context.scene.collection.objects.link(o)
    if mirror:
        v = co(o); v[:, 0] *= -1; co(o, v); o.data.flip_normals()
    return o

def tris(ob): return sum(len(p.vertices) - 2 for p in ob.data.polygons)

# ---- shapes
def frame(d, up=(0, 0, 1)):
    d = np.asarray(d, float); d /= np.linalg.norm(d); up = np.asarray(up, float)
    if abs(d @ up) > .97: up = np.array([1., 0, 0])
    a = np.cross(up, d); a /= np.linalg.norm(a); return a, np.cross(d, a), d

def tube(name, pts, r, sides=12, mat=None, caps=True, up=(0, 0, 1), closed=False, squash=None):
    """Sweeps a round or squashed section along pts. r is a number or one per point."""
    P = np.asarray(pts, float); n = len(P); R = np.broadcast_to(np.asarray(r, float), (n,))
    v, f, uv = [], [], []; L = 0
    for i in range(n):
        d = P[(i + 1) % n] - P[i - 1] if closed else P[min(i + 1, n - 1)] - P[max(i - 1, 0)]
        a, b, _ = frame(d, up)
        if i: L += np.linalg.norm(P[i] - P[i - 1])
        for k in range(sides):
            t = 2 * math.pi * k / sides; s = squash or (1, 1)
            v.append(P[i] + a * math.cos(t) * R[i] * s[0] + b * math.sin(t) * R[i] * s[1]); uv.append((k / sides, L))
    m = n if closed else n - 1
    for i in range(m):
        j = (i + 1) % n
        for k in range(sides): q = (k + 1) % sides; f.append((i * sides + k, i * sides + q, j * sides + q, j * sides + k))
    if caps and not closed: f += [tuple(range(sides))[::-1], tuple((n - 1) * sides + k for k in range(sides))]
    return new(name, v, f, mat, uv)

def ball(name, c, r, mat=None, rot=None, seg=24):
    r = np.broadcast_to(np.asarray(r, float), (3,)); v, f = [], []; rings = seg // 2
    for i in range(rings + 1):
        p = math.pi * i / rings
        for k in range(seg): t = 2 * math.pi * k / seg; v.append((math.sin(p) * math.cos(t), math.sin(p) * math.sin(t), math.cos(p)))
    for i in range(rings):
        for k in range(seg): q = (k + 1) % seg; f.append((i * seg + k, (i + 1) * seg + k, (i + 1) * seg + q, i * seg + q))
    V = np.array(v) * r
    if rot is not None: V = V @ np.array(Matrix.Rotation(math.radians(rot[1]), 3, rot[0])).T
    o = new(name, V + np.asarray(c), f, mat)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bm.to_mesh(o.data); bm.free(); return o

def box(name, c, s, mat=None, bevel=0, seg=2, rot=None):
    s = np.asarray(s, float) / 2
    V = np.array([(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]) * s
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    o = new(name, V, f, mat, smooth=False)
    if bevel: mod(o, 'BEVEL', width=bevel, segments=seg, limit_method='NONE'); apply(o); shade(o, 40)
    V = co(o)
    for ax, deg in (rot or []): V = V @ np.array(Matrix.Rotation(math.radians(deg), 3, ax)).T
    co(o, V + np.asarray(c)); return o

def shade(ob, deg=35):
    active(ob); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(deg)); return ob

def fbm(P, scale=1, octaves=4, seed=0):
    return np.array([noise.fractal(Vector((p[0] * scale + seed * 7.3, p[1] * scale - seed * 3.1, p[2] * scale + seed)), 1.0, 2.0, octaves) for p in P])

def ss(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ---- materials
def mat(name, color=(.8, .8, .8), rough=.6, metal=0., emit=None, strength=1., alpha=1., double=False):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = bsdf(m); b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = strength
    if alpha < 1: b.inputs['Alpha'].default_value = alpha
    m.use_backface_culling = not double
    return m
def bsdf(m): return next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
def hexc(h): return tuple(((c / 255 + .055) / 1.055) ** 2.4 if c > 10 else c / 255 / 12.92 for c in bytes.fromhex(h.strip('#')))

def vcol(ob, name, values):
    """A per-vertex color (N x 3 or N x 4, linear)."""
    a = ob.data.color_attributes.get(name) or ob.data.color_attributes.new(name, 'FLOAT_COLOR', 'POINT')
    v = np.ones((len(ob.data.vertices), 4)); values = np.asarray(values, float)
    if values.ndim == 1: values = values[:, None].repeat(3, 1)
    v[:, :values.shape[1]] = values; a.data.foreach_set('color', v.ravel()); return a

# ---- UVs and baking
def unwrap(obs, angle=70, margin=.004, how='smart'):
    active(*obs) if len(obs) > 1 else active(obs[0])
    for o in obs:
        if not o.data.uv_layers: o.data.uv_layers.new(name='UVMap')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin, area_weight=.6)
    bpy.ops.object.mode_set(mode='OBJECT')

def pack(obs, margin=.004):
    active(*obs) if len(obs) > 1 else active(obs[0])
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=margin, rotate=True); bpy.ops.object.mode_set(mode='OBJECT')

def cycles(samples=16):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = samples; s.cycles.use_denoising = False; s.cycles.transparent_max_bounces = 96; s.cycles.max_bounces = 6
    try:
        p = bpy.context.preferences.addons['cycles'].preferences
        for kind in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
            try: p.compute_device_type = kind
            except TypeError: continue
            p.get_devices()
            if any(d.type == kind for d in p.devices):
                for d in p.devices: d.use = d.type == kind
                s.cycles.device = 'GPU'; break
    except Exception as e: print('GPU not used:', e)
    if not s.world: s.world = bpy.data.worlds.new('World')
    return s

def bake(low, high, kind, size, path, extrude=.02, dist=.05, samples=16, margin=8, color=True, keep=None):
    """Bakes kind (NORMAL, AO, EMIT) from the high objects onto low's UVs. low is a list, baked into one image."""
    cycles(samples)
    img = keep or bpy.data.images.new(os.path.basename(path), size, size, alpha=False, float_buffer=False)
    if not color: img.colorspace_settings.name = 'Non-Color'
    for i, o in enumerate(low):
        for m in o.data.materials:
            nt = m.node_tree; n = nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage'); n.name = 'BAKE'; n.image = img; nt.nodes.active = n
        hs = high[i] if high else []
        active(o, *hs)
        b = bpy.context.scene.render.bake
        b.use_selected_to_active = bool(hs); b.cage_extrusion = extrude; b.max_ray_distance = dist; b.margin = margin; b.use_clear = i == 0 and not keep
        bpy.ops.object.bake(type=kind, use_clear=b.use_clear, use_selected_to_active=bool(hs), cage_extrusion=extrude, max_ray_distance=dist, margin=margin, **({'normal_space': 'TANGENT'} if kind == 'NORMAL' else {}))
    img.filepath_raw = path; img.file_format = 'PNG'; img.save()
    for o in low:
        for m in o.data.materials:
            n = m.node_tree.nodes.get('BAKE')
            if n: m.node_tree.nodes.remove(n)
    return img

def emit_attr(ob, attr):
    """A material that shows a vertex color as light, for baking it."""
    m = bpy.data.materials.new('emit_' + attr); m.use_nodes = True; nt = m.node_tree
    out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); e = nt.nodes.new('ShaderNodeEmission'); a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = attr
    nt.links.new(a.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], out.inputs[0]); return m

# ---- rig
def armature(name, bones):
    """bones: {name: (head, tail, parent)}"""
    ad = bpy.data.armatures.new(name); ob = bpy.data.objects.new(name, ad); bpy.context.scene.collection.objects.link(ob)
    active(ob); bpy.ops.object.mode_set(mode='EDIT')
    for n, (h, t, p) in bones.items():
        b = ad.edit_bones.new(n); b.head = h; b.tail = t; b.roll = 0
        if p: b.parent = ad.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT'); return ob

def skin(ob, rig, names, W):
    ob.vertex_groups.clear()
    W = np.where(W < .02, 0, W); top = np.sort(W, 1)[:, -4][:, None] if W.shape[1] > 4 else 0
    W = np.where(W < top, 0, W); W = W / np.maximum(W.sum(1, keepdims=True), 1e-9)
    for j, n in enumerate(names):
        g = ob.vertex_groups.new(name=n)
        for i in np.nonzero(W[:, j])[0]: g.add([int(i)], float(W[i, j]), 'REPLACE')
    ob.parent = rig; m = ob.modifiers.new('Armature', 'ARMATURE'); m.object = rig

def near_weights(P, V, F, W):
    """Weights of the nearest place on a body mesh."""
    t = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(int(i) for i in f if i >= 0) for f in F])
    out = np.zeros((len(P), W.shape[1]))
    for i, p in enumerate(P):
        loc, n, k, d = t.find_nearest(tuple(p)); idx = [j for j in F[k] if j >= 0]
        w = np.array([1 / (np.linalg.norm(V[j] - np.array(loc)) + 1e-4) for j in idx]); out[i] = (W[idx] * w[:, None]).sum(0) / w.sum()
    return out

def smooth_field(ob, X, it=10):
    e = np.empty(len(ob.data.edges) * 2, int); ob.data.edges.foreach_get('vertices', e); e = e.reshape(-1, 2)
    n = np.zeros(len(X)); np.add.at(n, e[:, 0], 1); np.add.at(n, e[:, 1], 1); n = np.maximum(n, 1)
    for _ in range(it):
        s = np.zeros_like(X); np.add.at(s, e[:, 0], X[e[:, 1]]); np.add.at(s, e[:, 1], X[e[:, 0]])
        X = .4 * X + .6 * s / (n[:, None] if X.ndim > 1 else n)
    return X

# ---- files
def save(path): os.makedirs(os.path.dirname(path), exist_ok=True); bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=path, compress=True)
def export(path, obs, **k):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    active(*obs) if len(obs) > 1 else active(obs[0])
    o = dict(use_selection=True, export_format='GLB', export_yup=True, export_apply=False, export_animations=False, export_image_format='NONE', export_tangents=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    o.update(k)
    bpy.ops.export_scene.gltf(filepath=path, **o)
    print('EXPORT', os.path.basename(path), {x.name: tris(x) for x in obs if x.type == 'MESH'})

def shot(path, target=(0, 0, .9), views=((0, -1, .1), (1, -.3, .1), (0, 1, .1)), dist=4, size=(420, 640), lens=70, sun=3.2, samples=24, hide=()):
    """Renders a strip of views, to check the work."""
    s = cycles(samples); s.cycles.use_denoising = True; s.render.resolution_x, s.render.resolution_y = size; s.render.film_transparent = False
    s.world.use_nodes = True; bg = next(n for n in s.world.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.55, .68, .85, 1); bg.inputs[1].default_value = .7
    s.view_settings.view_transform = 'AgX'
    L = bpy.data.objects.new('_sun', bpy.data.lights.new('_sun', 'SUN')); L.data.energy = sun; L.data.angle = .05; L.rotation_euler = (math.radians(50), 0, math.radians(35)); s.collection.objects.link(L)
    c = bpy.data.objects.new('_cam', bpy.data.cameras.new('_cam')); c.data.lens = lens; c.data.sensor_fit = 'VERTICAL'; s.collection.objects.link(c); s.camera = c
    for o in hide: o.hide_render = True
    ims = []
    for v in views:
        d = Vector(v).normalized(); t = Vector(target); c.location = t + d * dist; c.rotation_euler = (t - c.location).to_track_quat('-Z', 'Y').to_euler()
        s.render.filepath = os.path.join(bpy.app.tempdir, '_v.png'); bpy.ops.render.render(write_still=True)
        i = bpy.data.images.load(s.render.filepath, check_existing=False); a = np.empty(size[0] * size[1] * 4, np.float32); i.pixels.foreach_get(a); ims.append(a.reshape(size[1], size[0], 4)); bpy.data.images.remove(i)
    A = np.concatenate(ims, 1); o = bpy.data.images.new('_strip', A.shape[1], A.shape[0]); o.pixels.foreach_set(A.astype(np.float32).ravel()); o.filepath_raw = path; o.file_format = 'JPEG' if path.endswith('jpg') else 'PNG'; o.save()
    for x in (L, c): bpy.data.objects.remove(x)
    for x in hide: x.hide_render = False

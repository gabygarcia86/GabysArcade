"""Turns WASD Engine's raw .glb models into one optimized pack for the game.

  blender --background --factory-startup --python postprocess.py -- <pack> <raw folder> <out.glb>

For every model in packs.json: thin out triangles to its budget, bake ambient occlusion
and the material colors into vertex colors, project UVs in meters, and merge materials by
surface, so most props reach the game as one or two draw calls.
"""
import json
import math
import re
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

pack, raw, out = sys.argv[sys.argv.index('--') + 1:][:3]
CONFIG = json.loads((Path(__file__).parent / 'packs.json').read_text())[pack]
NOT_OCCLUDING = re.compile(r'Hair|Cap|Hat|Glasses|Moustache|Boxer|Badge|Tie|Lid|Glass|Ghost|Glow|Toupee|RabbitEars|Headset|Antenna|Key')
HEADS = re.compile(r'Screen|Toast|Dome|File') if pack == 'robots' else None  # a robot shows one of its heads, so they must not shade each other
RAYS = 40
SOFT = pack == 'characters'
FLAT = pack in ('themed', 'robots')  # large faces stay flat up to their rounded edges
COATS = pack in ('extras_v2', 'roaches')  # soft edges between the shades of one slot, and between plain colors

rng = np.random.default_rng(7)
u, v = rng.random(RAYS), rng.random(RAYS)
HEMI = np.stack([np.sqrt(u) * np.cos(2 * np.pi * v), np.sqrt(u) * np.sin(2 * np.pi * v), np.sqrt(1 - u)], 1)


def srgb_to_linear(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]


def surface_material(surface, slot, color):
    name = f'{surface}|{slot}|{color}' if slot else surface
    mat = bpy.data.materials.get(name)
    if not mat:
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        bsdf.inputs['Base Color'].default_value = (1, 1, 1, 1)
    return mat


bpy.ops.wm.read_factory_settings(use_empty=True)
for model, spec in CONFIG.items():
    budget, ground = spec if isinstance(spec, list) else (spec, True)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(Path(raw) / f'{model}.glb'))
    objs = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in objs if o.type == 'MESH']
    bpy.context.view_layer.update()

    # triangle budget
    total = sum(len(o.data.polygons) for o in meshes)
    ratio = min(1, budget / max(1, total))
    for o in meshes:
        # weld the split vertices of the import, so thinning does not tear the surface
        bpy.context.view_layer.objects.active = o
        mod = o.modifiers.new('w', 'WELD'); mod.merge_threshold = 1e-5
        bpy.ops.object.modifier_apply(modifier=mod.name)
        if ratio < 1 and len(o.data.polygons) > 200:
            mod = o.modifiers.new('d', 'DECIMATE'); mod.ratio = max(ratio, 120 / len(o.data.polygons))
            bpy.ops.object.modifier_apply(modifier=mod.name)
        o.data.shade_smooth()
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
        bpy.ops.object.shade_auto_smooth(angle=math.radians(38)) if False else None
        for e in o.data.edges:
            e.use_edge_sharp = False
        o.data.set_sharp_from_angle(angle=math.radians(38))
        if FLAT:
            mod = o.modifiers.new('n', 'WEIGHTED_NORMAL'); mod.keep_sharp = True; mod.weight = 100
            bpy.ops.object.modifier_apply(modifier=mod.name)

    # occluders
    def head_of(o):
        hit = HEADS and HEADS.search(o.name)
        return hit.group() if hit else ''

    def occluders(head):
        V, F = [], []
        for o in meshes:
            if NOT_OCCLUDING.search(o.name) or head_of(o) not in ('', head):
                continue
            base = len(V)
            V += [o.matrix_world @ vt.co for vt in o.data.vertices]
            F += [[base + i for i in p.vertices] for p in o.data.polygons]
        if not V:
            V, F = [Vector((0, 0, -9)), Vector((1, 0, -9)), Vector((0, 1, -9))], [[0, 1, 2]]
        return V, BVHTree.FromPolygons(V, F)
    trees = {h: occluders(h) for h in {head_of(o) for o in meshes}}
    V = [p for vs, _ in trees.values() for p in vs]
    size = max((max(p[i] for p in V) - min(p[i] for p in V)) for i in range(3))
    reach = min(.6, max(.04, size * .35))

    for o in meshes:
        me, mw = o.data, o.matrix_world
        tree = trees[head_of(o)][1]
        nm = mw.to_3x3().inverted().transposed()
        n = len(me.vertices)
        # one AO value per vertex and flat side, so hard edges stay crisp
        cache = {}
        cn = me.corner_normals
        dims = [max((mw @ vt.co)[i] for vt in me.vertices) - min((mw @ vt.co)[i] for vt in me.vertices) for i in range(3)] if n else [0, 0, 0]
        tall = dims[2] > 1.15 * max(dims[0], dims[1])
        col = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
        uvl = me.uv_layers.active or me.uv_layers.new(name='UVMap')
        rgb, surf = [], []
        for mat in me.materials:
            parts = re.sub(r'\.\d{3}$', '', mat.name).split('|')
            s, hexa, slot = parts[0], parts[1] if len(parts) > 1 else 'cccccc', parts[2] if len(parts) > 2 else ''
            shade = int(parts[3]) / 100 if len(parts) > 3 else 1
            rgb.append((shade,) * 3 if slot else srgb_to_linear(hexa)); surf.append((s, slot, hexa))
        # faces painted in different colors share vertices: average there for a soft edge
        mix = {}
        for p in me.polygons:
            for vi in p.vertices:
                mix.setdefault((vi, surf[p.material_index][1]) if COATS else vi, []).append(rgb[p.material_index])
        mix = {k: tuple(sum(c[i] for c in cs) / len(cs) for i in range(3)) for k, cs in mix.items()}
        for p in me.polygons:
            s, slot, _ = surf[p.material_index]
            pn = (nm @ p.normal).normalized()
            ax = max(range(3), key=lambda i: abs(pn[i]))
            for li in p.loop_indices:
                vi = me.loops[li].vertex_index
                wn = (nm @ cn[li].vector).normalized()
                w = mw @ me.vertices[vi].co
                key = (vi, round(wn.x, 1), round(wn.y, 1), round(wn.z, 1))
                ao = cache.get(key)
                if ao is None:
                    if s in ('glow', 'glass'):
                        ao = 1
                    else:
                        t = wn.orthogonal().normalized(); b = wn.cross(t)
                        org = w + wn * .004 * max(1, size * .4)
                        occ = 0
                        for h in HEMI:
                            d = t * h[0] + b * h[1] + wn * h[2]
                            hit = tree.ray_cast(org, d, reach)[3]
                            if ground and d.z < -1e-3 and not hit:
                                g = -org.z / d.z
                                hit = g if 0 < g < reach else None
                            if hit:
                                occ += 1 - hit / reach * .8
                        ao = max(.22, 1 - occ / RAYS * 1.05)
                    cache[key] = ao
                c = mix[vi, slot] if COATS else mix[vi] if SOFT and not slot else rgb[p.material_index]
                col.data[li].color = (c[0] * ao, c[1] * ao, c[2] * ao, 1)
                uv = ((w.y, w.z) if ax == 0 else (w.x, w.z) if ax == 1 else (w.x, w.y))
                if tall and ax != 2:
                    uv = (uv[1], uv[0])
                uvl.data[li].uv = uv
        me.color_attributes.active_color = col
        me.color_attributes.render_color_index = 0
        # merge materials by surface
        keys = []
        remap = []
        for s, slot, hexa in surf:
            k = (s, slot, hexa if slot else '')
            if k not in keys:
                keys.append(k)
            remap.append(keys.index(k))
        idx = [remap[p.material_index] for p in me.polygons]
        me.materials.clear()
        for k in keys:
            me.materials.append(surface_material(*k))
        me.polygons.foreach_set('material_index', idx)
        if pack in ('robots', 'roaches') and not any(s in ('wood', 'fabric') for s, _, _ in keys):
            me.uv_layers.remove(me.uv_layers[0])  # only wood and fabric have a texture; the game fills in the rest

    root = bpy.data.objects.new(f'model__{model}', None)
    bpy.context.scene.collection.objects.link(root)
    for o in objs:
        if o.parent is None:
            o.parent = root
        o.name = f'{model}__{re.sub(r"[.][0-9]{3}$", "", o.name)}'
    print(f'[pack] {model}: {total} -> {sum(len(o.data.polygons) for o in meshes)} tris')

bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_animations=False,
                          export_vertex_color='ACTIVE', export_normals=True, export_materials='EXPORT',
                          export_extras=False, export_cameras=False, export_lights=False)

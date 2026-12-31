"""A quick studio picture of a character: front and back, three quarters."""
import bpy, math
from mathutils import Vector

ROUGH = dict(plain=.6, cloth=.9, kozane=.45, lacquer=.3, steel=.3, iron=.55, skin=.55, brocade=.7, washi=.9, rope=.85, leather=.6, thatch=.8, rock=.8)


def shoot(ob, path, w=1500, h=900, close=False):
    for m in ob.data.materials:
        t = m.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputMaterial'); a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'
        p = m.name.split('.')[0].split('|')
        b = t.nodes.new('ShaderNodeBsdfPrincipled'); t.links.new(b.outputs[0], o.inputs[0])
        if p[0] == 'face':
            i = t.nodes.new('ShaderNodeTexImage'); import os; i.image = bpy.data.images.load(os.path.join(os.path.dirname(__file__), '..', 'exports', 'faces.png'), check_existing=True); t.links.new(i.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .55; continue
        t.links.new(a.outputs[0], b.inputs['Base Color']); f = m.name.split('|')
        b.inputs['Roughness'].default_value = min(1, ROUGH.get(f[0], .7) * float(f[1])); b.inputs['Metallic'].default_value = float(f[2])
        if float(f[3].split('.0')[0]) > 0: t.links.new(a.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = float(f[3]) * 1.5
        if len(f) > 4 and not f[4].startswith('0'): m.use_nodes = True; b.inputs['Alpha'].default_value = 0; m.surface_render_method = 'BLENDED'
    sc = bpy.context.scene; ob2 = ob.copy(); sc.collection.objects.link(ob2); ob2.parent = None; ob2.modifiers.clear(); ob2.location = (1.55, 0, 0); ob2.rotation_euler = (0, 0, math.radians(180 + 28)); ob.parent = None; ob.modifiers.clear(); ob.rotation_euler = (0, 0, math.radians(28)); ob.location = (-.1, 0, 0)
    for loc, e, c in (((-2.5, -3.5, 3.5), 260, (1, .93, .82)), ((3.5, -3, 1.5), 90, (.7, .8, 1)), ((1, 3.2, 3), 330, (.8, .88, 1))):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.color = c; l.size = 1.6; q = bpy.data.objects.new('l', l); q.location = loc; q.rotation_euler = (Vector((.7, 0, 1)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(q)
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; bg = next((n for n in wd.node_tree.nodes if n.type == 'BACKGROUND'), None) or wd.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value = (.20, .22, .26, 1); bg.inputs[1].default_value = .7
    if not any(n.type == 'OUTPUT_WORLD' for n in wd.node_tree.nodes): wo = wd.node_tree.nodes.new('ShaderNodeOutputWorld'); wd.node_tree.links.new(bg.outputs[0], wo.inputs[0])
    cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.lens = 70
    tall = max(v.co.z for v in ob.data.vertices); wide = max(1.0, tall / 1.95)
    co.location = (.72, -7.4 * wide, 1.35); co.rotation_euler = (Vector((.72, 0, tall * .5 - .02)) - co.location).to_track_quat('-Z', 'Y').to_euler()
    for e in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
        try: sc.render.engine = e; break
        except TypeError: pass
    sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.filepath = path; sc.view_settings.view_transform = 'AgX'; bpy.ops.render.render(write_still=True)
    co.location = (.25, -2.2, 1.72); co.rotation_euler = (Vector((-.08, 0, 1.55)) - co.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.resolution_x = 700; sc.render.resolution_y = 700; sc.render.filepath = path.replace('.png', '_face.png'); bpy.ops.render.render(write_still=True)

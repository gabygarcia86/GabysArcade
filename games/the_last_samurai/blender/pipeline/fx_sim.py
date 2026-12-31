"""Fire, smoke and an explosion, simulated with Blender's fluid solver and rendered to sprite frames.

    blender --background --python blender/pipeline/fx_sim.py -- <work folder> [flame] [blast] [puff]

The simulation cache and the frames go to the work folder. fx_sheet.py packs the frames into
assets/textures/effects/fx_sim.webp. The scenes are saved in blender/effects/.
"""
import bpy, math, os, sys
from mathutils import Vector
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
args = sys.argv[sys.argv.index('--') + 1:]; WORK = os.path.abspath(args[0]); WHAT = args[1:] or ['flame', 'blast', 'puff']

# frames: the ones that are rendered. size: the domain in metres. res: voxels along its longest side.
SETS = {
    'flame': dict(size=(1.3, 1.3, 2.4), res=112, frames=range(44, 44 + 40), kind='FIRE', view=(1.18, 1.05), exposure=.9),
    'blast': dict(size=(4.4, 4.4, 4.4), res=104, frames=range(2, 2 + 25), kind='BOTH', view=(4.2, 2.05), exposure=1.),
    'puff': dict(size=(3, 3, 3), res=80, frames=range(4, 4 + 16 * 2, 2), kind='SMOKE', view=(2.7, 1.3), exposure=1.),
}


def make(name, d):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sx, sy, sz = d['size']; last = max(d['frames']) + 1
    sc.frame_start, sc.frame_end = 1, last; sc.render.fps = 30
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, sz / 2)); dom = bpy.context.object; dom.name = 'domain'; dom.scale = d['size']; bpy.ops.object.transform_apply(scale=True)
    m = dom.modifiers.new('fluid', 'FLUID'); m.fluid_type = 'DOMAIN'; s = m.domain_settings
    s.domain_type = 'GAS'; s.resolution_max = d['res']; s.cache_directory = os.path.join(WORK, 'cache_' + name); s.cache_type = 'ALL'; s.cache_frame_start, s.cache_frame_end = 1, last
    s.use_adaptive_domain = False; s.use_noise = True; s.noise_scale = 2; s.noise_strength = .9; s.vorticity = .3
    s.use_dissolve_smoke = name != 'flame'; s.dissolve_speed = 70 if name == 'blast' else 60; s.burning_rate = .62 if name == 'flame' else .34; s.flame_smoke = 1.; s.flame_vorticity = .7; s.flame_max_temp = 3.; s.flame_ignition = 1.25
    s.beta = 1.6 if name == 'flame' else 1.5 if name == 'blast' else .8; s.alpha = 0; s.time_scale = 1.4 if name == 'flame' else 2. if name == 'blast' else 1.8
    for side in ('front', 'back', 'left', 'right', 'top', 'bottom'): setattr(s, f'use_collision_border_{side}', side == 'bottom' and name != 'puff')
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius={'flame': .24, 'blast': .42, 'puff': .36}[name], location=(0, 0, {'flame': .16, 'blast': .75, 'puff': 1.}[name])); f = bpy.context.object; f.name = 'source'
    if name == 'flame': f.scale = (1, 1, .45)
    fm = f.modifiers.new('fluid', 'FLUID'); fm.fluid_type = 'FLOW'; w = fm.flow_settings; w.flow_type = d['kind']; w.flow_behavior = 'INFLOW'; w.fuel_amount = 1.0 if name == 'flame' else 3.; w.temperature = 1.; w.density = 1. if name != 'flame' else .2
    w.smoke_color = (.12, .11, .10) if name == 'blast' else (.7, .7, .7); w.surface_distance = .8
    t = bpy.data.textures.new('n', 'CLOUDS'); t.noise_scale = .22; t.noise_depth = 3; w.use_texture = True; w.noise_texture = t; w.texture_size = 1.; w.texture_offset = 0
    if name == 'flame':
        for fr in (1, last): w.texture_offset = fr * .10; w.keyframe_insert('texture_offset', frame=fr)
    else:
        w.use_initial_velocity = True; w.velocity_normal = 17 if name == 'blast' else 4; w.velocity_coord = (0, 0, 3. if name == 'blast' else .5)
        w.use_inflow = True; w.keyframe_insert('use_inflow', frame=1); off = 5; w.use_inflow = False; w.keyframe_insert('use_inflow', frame=off)
    f.hide_render = True
    # How the gas looks.
    mt = bpy.data.materials.new('gas'); mt.use_nodes = True; nt = mt.node_tree; nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial'); v = nt.nodes.new('ShaderNodeVolumePrincipled'); nt.links.new(v.outputs[0], o.inputs['Volume'])
    v.inputs['Density Attribute'].default_value = ''; a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'density'; k = nt.nodes.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = {'flame': .2, 'blast': 26., 'puff': 14.}[name]
    nt.links.new(a.outputs['Fac'], k.inputs[0]); nt.links.new(k.outputs[0], v.inputs['Density'])
    v.inputs['Anisotropy'].default_value = .25
    v.inputs['Color'].default_value = (.20, .17, .15, 1) if name == 'blast' else (.92, .92, .92, 1)
    if name != 'puff':
        a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'flame'; r = nt.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp; e.elements[0].position = 0.; e.elements[0].color = (0, 0, 0, 1); e.elements[1].position = 1.; e.elements[1].color = (1., .80, .36, 1)
        for p, c in ((.12, (.35, .02, .0, 1)), (.38, (1., .16, .015, 1)), (.68, (1., .42, .07, 1))): q = e.elements.new(p); q.color = c
        k = nt.nodes.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = 9. if name == 'flame' else 13.; nt.links.new(a.outputs['Fac'], r.inputs[0]); nt.links.new(a.outputs['Fac'], k.inputs[0]); nt.links.new(r.outputs[0], v.inputs['Emission Color']); nt.links.new(k.outputs[0], v.inputs['Emission Strength'])
    dom.data.materials.append(mt)
    # A key light from above, a dim one from the other side.
    if name != 'flame':
        for loc, en, c in (((-4, -5, 7), 1100, (1, .97, .92)), ((5, -1, 1), 160, (.6, .75, 1))): l = bpy.data.lights.new('l', 'AREA'); l.energy = en; l.size = 3; l.color = c; q = bpy.data.objects.new('l', l); q.location = loc; q.rotation_euler = (Vector((0, 0, sz * .4)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(q)
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = d['view'][0] * (2 if name == 'flame' else 1); co = bpy.data.objects.new('c', c); co.location = (0, -9, d['view'][1]); co.rotation_euler = (math.pi / 2, 0, 0); sc.collection.objects.link(co); sc.camera = co
    r = sc.render; r.engine = 'CYCLES'; r.film_transparent = name != 'flame'  # Fire is pure light: it's drawn on black and added to the picture in the game.
    r.resolution_x, r.resolution_y = (128, 256) if name == 'flame' else (192, 192); r.resolution_percentage = 100
    sc.cycles.samples = 96; sc.cycles.use_denoising = True; sc.cycles.volume_bounces = 2
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices(); [setattr(x, 'use', True) for x in pr.devices]; sc.cycles.device = 'GPU'
    except Exception as e: print('CPU', e)
    sc.view_settings.view_transform = 'Standard'; sc.view_settings.exposure = math.log2(d['exposure'])
    r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.image_settings.color_depth = '16'
    os.makedirs(os.path.join(ROOT, 'blender', 'effects'), exist_ok=True)
    bpy.context.view_layer.objects.active = dom; dom.select_set(True); bpy.ops.fluid.bake_all()
    os.makedirs(os.path.join(WORK, name), exist_ok=True)
    for i, fr in enumerate(d['frames']):
        sc.frame_set(fr); r.filepath = os.path.join(WORK, name, f'{i:03d}.png'); bpy.ops.render.render(write_still=True)
    s.cache_directory = '//cache_' + name; bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'blender', 'effects', f'effect_{name}.blend'), compress=True); print('DONE', name)


for n in WHAT: make(n, SETS[n])

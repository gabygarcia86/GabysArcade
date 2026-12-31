"""The logo: ice letters with snow on them, on a red snowboard, with "3D" in gold. Needs blender/pipeline/font.
blender -b --factory-startup --python logo_build.py -- <samples>
Then: textures.py logo . ."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
SAMPLES = int((args() or ['96'])[0]); clear(); sc = bpy.context.scene; font = bpy.data.fonts.load(os.path.join(HERE, 'font', 'barlow-condensed-800-italic.ttf'))

def principled(name, col, rough, metal=0., coat=0., emit=None, grad=None, sss=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; b.inputs['Subsurface Weight'].default_value = sss
    if emit: b.inputs['Emission Color'].default_value = (*emit[:3], 1); b.inputs['Emission Strength'].default_value = emit[3]
    if grad: # up the letter: z0, z1, then colors from the bottom to the top
        z0, z1, cs = grad; g = nt.nodes.new('ShaderNodeNewGeometry'); s = nt.nodes.new('ShaderNodeSeparateXYZ'); r = nt.nodes.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = z0; r.inputs['From Max'].default_value = z1; c = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(g.outputs['Position'], s.inputs[0]); nt.links.new(s.outputs[2], r.inputs['Value']); nt.links.new(r.outputs[0], c.inputs[0]); nt.links.new(c.outputs[0], b.inputs['Base Color'])
        e = c.color_ramp.elements; e[0].color = (*cs[0], 1); e[1].color = (*cs[-1], 1)
        for i, q in enumerate(cs[1:-1]): x = e.new((i + 1) / (len(cs) - 1)); x.color = (*q, 1)
    return m
def text(name, s, size, x, z, depth, bevel, mat, offset=0., y=0., space=1.):
    c = bpy.data.curves.new(name, 'FONT'); c.body = s; c.font = font; c.size = size; c.extrude = depth; c.bevel_depth = bevel; c.bevel_resolution = 3; c.offset = offset; c.space_character = space; c.resolution_u = 8; o = bpy.data.objects.new(name, c); sc.collection.objects.link(o); o.location = (x, y, z); o.rotation_euler = (math.pi / 2, 0, 0); active(o); bpy.ops.object.convert(target='MESH'); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); o = bpy.context.view_layer.objects.active; o.data.materials.clear(); o.data.materials.append(mat); return o
def snowcap(src, mat, name, thick=.055, minz=-9, seed=1):
    """Snow lying on everything that faces up."""
    d = dup(src, name); me = d.data; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces); bm.normal_update(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < .62 or f.calc_center_median().z < minz], context='FACES'); bm.to_mesh(me); bm.free(); me.materials.clear(); me.materials.append(mat)
    mod(d, 'SOLIDIFY', thickness=thick, offset=1.); mod(d, 'REMESH', mode='VOXEL', voxel_size=.012, use_smooth_shade=True); mod(d, 'SMOOTH', factor=.6, iterations=7); apply(d); v = co(d); n = normals(d); a = np.array([noise.noise(Vector((p[0] * 5 + seed, p[1] * 5, p[2] * 5))) for p in v]); b = np.array([noise.noise(Vector((p[0] * 17, p[1] * 17, p[2] * 17 + seed))) for p in v]); co(d, v + n * (a * .022 + .012 + b * .007)[:, None]); d.data.polygons.foreach_set('use_smooth', [True] * len(d.data.polygons)); return d

ice = principled('ice_front', (.5, .8, 1), .16, coat=1., grad=(0, .76, [(.055, .30, .72), (.22, .62, .95), (.80, .94, 1.), (.97, .99, 1.)])); navy = principled('navy', (.010, .030, .085), .35, coat=.5); snow = principled('snow', (.93, .96, 1.), .55, sss=.25); red = principled('red', (.72, .015, .035), .22, coat=1.); gold = principled('gold', (1., .56, .04), .25, coat=.8, grad=(-.42, .22, [(.90, .22, .01), (1., .55, .03), (1., .86, .30)])); white = principled('white', (.95, .97, 1), .3, coat=.6)
sp = .97; T = text('letters', 'SNOW FREE', 1.08, 0, 0, .13, .022, ice, space=sp); back = text('letters_back', 'SNOW FREE', 1.08, 0, 0, .11, .02, navy, offset=.045, y=.10, space=sp); v = co(T); x0, x1, top = v[:, 0].min(), v[:, 0].max(), v[:, 2].max(); print('SIZE', x0, x1, top)
capA = snowcap(T, snow, 'snow_letters')
# the snowboard under the letters
L = (x1 - x0) * .5 + .10; cx = (x0 + x1) / 2 - .10; n = 96
def outline(k, l): out = []; [out.append((cx + l * math.cos(a) * (abs(math.cos(a)) ** -.0), 0, 0)) for a in ()]; return [(cx + (l - k) * s + k * math.cos(a), k * math.sin(a)) for s, rng_ in ((1, (-90, 90)), (-1, (90, 270))) for a in np.radians(np.linspace(*rng_, n // 2))]
def slab(name, k, l, y0, y1, mat, z):
    P = [(x + zz * .18, zz) for x, zz in outline(k, l)]; m = len(P); up = lambda x: .20 * max(0, abs(x - cx) / l - .74) ** 1.7 * 11; V_ = [(x, y, zz + z + up(x)) for y in (y0, y1) for x, zz in P]; f = [tuple(range(m))[::-1], tuple(range(m, 2 * m))] + [(i, (i + 1) % m, m + (i + 1) % m, m + i) for i in range(m)]; o = new(name, V_, f, mat, smooth=False); mod(o, 'BEVEL', width=.018, segments=3, limit_method='ANGLE'); return apply(o)
edge = slab('board_edge', .158, L + .03, -.02, .13, navy, -.24); deck = slab('board', .125, L, -.07, .05, red, -.24)
for i in range(5): # slanted race stripes toward the nose
    a, b = x0 + .13 + i * .17, x0 + .22 + i * .17 - i * .012; h = .07; s_ = new('stripe', [(x + zz * .75, y, zz - .15) for y in (-.082, -.02) for x, zz in ((a, -h), (b, -h), (b, h), (a, h))], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], white, smooth=False)
w3 = text('d3', '3D', .92, x1 - .92, -.50, .16, .026, gold, y=-.20, space=.98); b3 = text('d3_back', '3D', .92, x1 - .92, -.50, .14, .02, navy, offset=.05, y=-.08, space=.98); capC = snowcap(w3, snow, 'snow_3d', .045, seed=9)
# light, camera, render
def area(p, to, size, power, col): l = bpy.data.lights.new('a', 'AREA'); l.size = size; l.energy = power; l.color = col; o = bpy.data.objects.new('a', l); sc.collection.objects.link(o); o.location = p; o.rotation_euler = (Vector(to) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
mid = Vector(((x0 + x1) / 2 + .02, 0, .12)); area((mid.x - 3, -4, 4), mid, 2.5, 330, (1, .95, .88)); area((mid.x + 4, -3, 1), mid, 3, 90, (.55, .78, 1)); area((mid.x, 2.5, 3.5), mid, 3, 260, (.65, .85, 1)); area((mid.x, -5, -1.5), mid, 4, 40, (.5, .7, 1))
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.45, .62, .85, 1); bg.inputs[1].default_value = .55
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 60; cam.data.clip_end = 100; cam.location = (mid.x - .55, -9.6, -.75); cam.rotation_euler = (mid + Vector((0, 0, .03)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.rotation_euler.rotate_axis('Z', math.radians(-3.5))
sc.render.engine = 'CYCLES'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True; sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y = 1800, 756; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = os.path.join(EXP, 'ui_logo.png'); bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BL, 'ui', 'ui_logo.blend'), compress=True)

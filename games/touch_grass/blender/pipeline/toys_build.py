"""Builds the toys for the robot's gags in the main menu: duck, whoopee cushion, butterfly, umbrella, daisy
and banana peel. Saves ../props/prop_gag_toys.blend and exports the raw GLB.
  blender -b --factory-startup -P toys_build.py -- [folder for a check picture]
Then run: node pack_models.mjs toys
Colors are painted on the corners, so all toys share one material and need no pictures. Parts that the game
moves on their own are separate objects with their origin at the hinge: wing_L, wing_R, daisy_1 to daisy_3."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from mathutils import Vector
import bmesh

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
GAME = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
reset()
TAU = math.tau
MAT = bpy.data.materials.new('toy')
MAT.use_nodes = True
_p = next(n for n in MAT.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
_p.inputs['Roughness'].default_value = 0.38
_c = MAT.node_tree.nodes.new('ShaderNodeVertexColor')
_c.layer_name = 'Color'
MAT.node_tree.links.new(_c.outputs['Color'], _p.inputs['Base Color'])


def rgb(h):
    v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v) + (1,)


def obj(name, bm, color, smooth=True):
    """color: a hex color, or a function of the place that gives one"""
    me = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(MAT)
    a = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER')
    for l in me.loops:
        co = me.vertices[l.vertex_index].co
        a.data[l.index].color = rgb(color(co) if callable(color) else color)
    for f in me.polygons:
        f.use_smooth = smooth
    return o


def ball(r, at=(0, 0, 0), scale=(1, 1, 1), seg=20, rings=12):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
    for v in bm.verts:
        v.co = Vector((v.co.x * scale[0] + at[0], v.co.y * scale[1] + at[1], v.co.z * scale[2] + at[2]))
    return bm


def join(name, obs, origin=(0, 0, 0)):
    active(*obs)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = o.data.name = name
    off = Vector(origin)
    for v in o.data.vertices:
        v.co -= off
    return o


def melt(obs, voxel, ratio):
    """Joins pieces into one soft shape, like molded rubber"""
    o = join('melt', obs)
    for kind, k in (('REMESH', dict(mode='VOXEL', voxel_size=voxel)), ('SMOOTH', dict(factor=.6, iterations=7)), ('DECIMATE', dict(ratio=ratio))):
        m = o.modifiers.new('m', kind)
        for n, v in k.items():
            setattr(m, n, v)
        bpy.ops.object.modifier_apply(modifier='m')
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bpy.data.objects.remove(o)
    return bm


def tube(points, radius, seg=10, caps=True):
    """A pipe along points. radius: a number, or one for each point"""
    bm, rows = bmesh.new(), []
    pts = [Vector(p) for p in points]
    side = None
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        side = (side - d * side.dot(d)).normalized() if side else d.orthogonal().normalized()
        up, r = d.cross(side), radius[i] if isinstance(radius, (list, tuple)) else radius
        rows.append([bm.verts.new(p + (side * math.cos(a * TAU / seg) + up * math.sin(a * TAU / seg)) * r) for a in range(seg)])
    for a, b in zip(rows, rows[1:]):
        for i in range(seg):
            bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    if caps:
        bm.faces.new(rows[0])
        bm.faces.new(rows[-1])
    return bm


# ---------------------------------------------------------------- Rubber duck: 30 cm, looks to -y (the front)
Y, O = '#ffc91f', '#ff7a1a'
body = melt([obj('a', ball(.115, (0, .01, .10), (1, 1.28, .86)), Y), obj('b', ball(.078, (0, -.085, .235)), Y), obj('c', ball(.055, (0, -.06, .175)), Y),
             obj('d', ball(.045, (0, .145, .165), (1.1, 1.2, .8)), Y), obj('e', ball(.022, (0, .185, .20), (1.2, 1, 1)), Y)], .008, .24)
parts = [obj('body', body, lambda c: '#ffb314' if c.z < .035 else Y)]
for s in (-1, 1):
    parts.append(obj('wing', ball(.06, (s * .108, .035, .125), (.34, 1.15, .68), 14, 9), '#ffbd1a'))
    parts.append(obj('eye', ball(.0165, (s * .036, -.148, .258), (.9, .6, 1.25), 12, 8), '#15171c'))
    parts.append(obj('glint', ball(.0055, (s * .033, -.1585, .266), seg=8, rings=6), '#ffffff'))
parts.append(obj('beak', ball(.034, (0, -.168, .222), (1.15, 1.0, .36), 14, 8), O))
parts.append(obj('beak2', ball(.029, (0, -.160, .208), (1.0, .9, .34), 14, 8), '#e8610c'))
duck = join('duck', parts)

# ---------------------------------------------------------------- Whoopee cushion: 46 cm wide, the nozzle points back (+y)
def pillow():
    bm = ball(.20, (0, 0, .07), (1, 1, .36), 32, 14)
    for v in bm.verts:
        r, a = math.hypot(v.co.x, v.co.y), math.atan2(v.co.y, v.co.x)
        v.co.z += .004 * math.sin(a * 16) * (r / .2) ** 4
    return bm
ring = [(math.cos(a * TAU / 40) * .205, math.sin(a * TAU / 40) * .205, .07) for a in range(41)]
bell = [(0, .17, .07), (0, .215, .072), (0, .25, .076), (0, .285, .08), (0, .305, .083), (0, .318, .085)]
cushion = join('cushion', [obj('pillow', pillow(), '#ff5f8f'), obj('seam', tube(ring, .010, 7, False), '#d93a6c'), obj('nozzle', tube(bell, [.060, .040, .030, .036, .052, .060], 16), lambda c: '#a81f4c' if c.y > .316 else '#e8467a'),
                           obj('dot', ball(.085, (0, 0, .131), (1, 1, .16), 24, 8), '#ffd0de')])

# ---------------------------------------------------------------- Butterfly: 26 cm, looks to -y. The wings hinge on the body
def wing_color(c):
    x, y = c.x, c.y
    edge = max(0, (math.hypot(x, y * .9) - .085) / .05)
    for px, py, r, h in ((.078, -.052, .014, '#fff4b8'), (.060, .050, .013, '#fff4b8'), (.100, -.030, .008, '#ffffff'), (.040, -.030, .020, '#ffb52e'), (.035, .032, .016, '#ffb52e')):
        if math.hypot(x - px, y - py) < r:
            return h
    return '#1b1f3a' if edge > .32 else ('#2f6bff' if edge > .02 else '#4fb4ff')


def wing():
    bm, n, m = bmesh.new(), 44, 13
    def out(a):  # the outline, seen from above: a big front wing and a smaller round one behind
        front = .138 * max(0, math.cos(a + .62)) ** .55
        back = .098 * max(0, math.cos(a - .80)) ** .5
        return max(front, back)
    rows = []
    for i in range(m):
        k = i / (m - 1)
        rows.append([bm.verts.new((math.cos(a) * out(a) * k, math.sin(a) * out(a) * k, .006 * math.sin(k * 3) + .004)) for a in [(-.5 + j / (n - 1)) * math.pi * .98 for j in range(n)]])
    for a, b in zip(rows, rows[1:]):
        for j in range(n - 1):
            try:
                bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
            except ValueError:
                pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0004)
    return bm


wl = obj('wing_L', wing(), wing_color)
bm = bmesh.new()
bm.from_mesh(wl.data)
for v in bm.verts:
    v.co.x = -v.co.x
wr = obj('wing_R', bm, lambda c: wing_color(Vector((-c.x, c.y, c.z))))
feel = lambda s: [(s * .004, -.045, .006), (s * .012, -.066, .022), (s * .024, -.080, .034), (s * .034, -.082, .040)]
fly = join('butterfly', [obj('b', ball(.010, (0, 0, 0), (1, 4.6, 1), 10, 10), '#2a2438'), obj('h', ball(.013, (0, -.048, .002), seg=12, rings=8), '#2a2438')]
           + [obj('f', tube(feel(s), .0016, 5), '#2a2438') for s in (-1, 1)] + [obj('t', ball(.004, feel(s)[-1], seg=8, rings=6), '#ffb52e') for s in (-1, 1)]
           + [obj('e', ball(.0045, (s * .009, -.056, .006), seg=8, rings=6), '#ffffff') for s in (-1, 1)])
wl.parent = wr.parent = fly

# ---------------------------------------------------------------- Umbrella: 1.3 m wide. The origin is where a hand holds it
def canopy():
    bm, n, m, rows = bmesh.new(), 64, 9, []
    for i in range(m + 1):
        t = i / m * 1.12
        row = []
        for j in range(n):
            a = j / n * TAU
            rib = abs(math.sin(a * 4))  # 0 on a rib, 1 between two
            r = .66 * math.sin(t) * (1 - .055 * rib * (i / m) ** 2) / math.sin(1.12)
            z = .80 + .42 * (math.cos(t) - math.cos(1.12)) + .045 * rib * (i / m) ** 3
            row.append(bm.verts.new((math.cos(a) * r, math.sin(a) * r, z)))
        rows.append(row)
    for a, b in zip(rows[1:], rows[2:]):
        for j in range(n):
            bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]))
    bm.faces.new(rows[1])
    for v in rows[0]:
        bm.verts.remove(v)
    return bm


shade_ = obj('canopy', canopy(), '#ff4a3d')
att = shade_.data.color_attributes['Color']
for f in shade_.data.polygons:
    c = f.center
    red = int((math.atan2(c.y, c.x) / TAU % 1) * 8) % 2
    for l in f.loop_indices:
        att.data[l].color = rgb('#ff4a3d' if red else '#fff7ea')
m = shade_.modifiers.new('m', 'SOLIDIFY')
m.thickness = .008
active(shade_)
bpy.ops.object.modifier_apply(modifier='m')
hook = [(0, 0, 1.06), (0, 0, .6), (0, 0, -.06)] + [(0, -.045 + .045 * math.cos(a), -.06 - .05 * math.sin(a)) for a in (.5, 1, 1.57, 2.1, 2.7, 3.3)]
umbrella = join('umbrella', [shade_, obj('pole', tube(hook[:3], .010, 8), '#c9ced6'), obj('grip', tube(hook[2:], .017, 10), '#8a4b22'), obj('tip', ball(.018, (0, 0, 1.07), (1, 1, 1.8), 10, 8), '#ffc91f')])

# ---------------------------------------------------------------- Daisy, 84 cm: three pieces of stem that can droop one after the other
GREEN = '#3f8f2e'
d1 = [obj('s', tube([(0, 0, 0), (0, 0, .15), (0, 0, .30)], .013, 8), GREEN)]
for s, h in ((1, .10), (-1, .17)):
    bm = ball(.085, (0, 0, 0), (1, .38, .07), 14, 8)
    for v in bm.verts:
        x = v.co.x + .085
        v.co = Vector((s * x, v.co.y, h + v.co.z + .30 * x - 1.2 * x * x))
    d1.append(obj('leaf', bm, '#57ad38'))
daisy1 = join('daisy_1', d1)
daisy2 = join('daisy_2', [obj('s', tube([(0, 0, 0), (0, 0, .12), (0, 0, .25)], .012, 8), GREEN)])
d3 = [obj('s', tube([(0, 0, 0), (0, 0, .10), (0, -.006, .20), (0, -.03, .245)], .011, 8), GREEN), obj('mid', ball(.042, (0, -.055, .25), (1, .55, 1), 16, 10), lambda c: '#ffc21a' if c.y < -.06 else '#e59a10')]
for i in range(13):
    a = i / 13 * TAU
    bm = ball(.05, (0, 0, 0), (.38, .13, 1), 10, 8)
    for v in bm.verts:
        z = v.co.z + .078
        y = v.co.y - .020 * math.sin(z * 14) - .046
        x = v.co.x
        v.co = Vector((x * math.cos(a) + z * math.sin(a), y, .25 + z * math.cos(a) - x * math.sin(a)))
    d3.append(obj('petal', bm, '#ffffff' if i % 2 else '#f4f1ff'))
daisy3 = join('daisy_3', d3)
daisy2.location.z = .30
daisy3.location.z = .25
daisy2.parent, daisy3.parent = daisy1, daisy2

# ---------------------------------------------------------------- Banana peel: lies flat, 34 cm
strips = []
for i in range(4):
    a, bm, rows = i / 4 * TAU + .35, bmesh.new(), []
    for k in range(9):
        t = k / 8
        r, z, w = .018 + .165 * t, .075 * (1 - t) ** 1.6 + .012 + .022 * math.sin(t * math.pi) + (.03 * max(0, t - .75) * 4 if i % 2 else 0), .034 * math.sin(.55 + t * 2.35) + .003
        row = []
        for s in (-1, -.5, 0, .5, 1):
            x, y = r, s * w
            row.append(bm.verts.new((x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a), z - .010 * s * s)))
        rows.append(row)
    for p, q in zip(rows, rows[1:]):
        for s in range(4):
            bm.faces.new((p[s], p[s + 1], q[s + 1], q[s]))
    o = obj('strip', bm, '#ffd83a')
    m = o.modifiers.new('m', 'SOLIDIFY')
    m.thickness, m.offset = .007, -1
    active(o)
    bpy.ops.object.modifier_apply(modifier='m')
    att = o.data.color_attributes['Color']
    for f in o.data.polygons:
        for l in f.loop_indices:
            c = o.data.vertices[o.data.loops[l].vertex_index].co
            far = math.hypot(c.x, c.y)
            att.data[l].color = rgb('#fff1b0' if f.normal.z < -.2 else '#6b4a18' if far > .176 else '#e0b41f' if (int(far * 300) + i * 7) % 11 == 0 else '#ffd83a')
    strips.append(o)
strips.append(obj('stalk', tube([(0, 0, .07), (.004, 0, .10), (.014, 0, .135), (.028, 0, .155)], [.024, .015, .011, .013], 9), lambda c: '#6b4a18' if c.z > .15 else '#dcb524'))
banana = join('banana', strips)

ALL = [duck, cushion, fly, wl, wr, umbrella, daisy1, daisy2, daisy3, banana]
for o in ALL:
    print('TOY', o.name, tris(o), 'triangles', [round(v, 3) for v in o.dimensions])
save(os.path.join(GAME, 'blender', 'props', 'prop_gag_toys.blend'))
export(os.path.join(GAME, 'blender', 'exports', 'prop_gag_toys_raw.glb'), ALL)
if ARGS:
    for o, x in ((duck, -1.1), (cushion, -.55), (fly, -.1), (banana, .35), (daisy1, .75), (umbrella, 1.6)):
        o.location.x = x
    fly.location.z = .25
    fly.rotation_euler.x = .9
    wl.rotation_euler.y, wr.rotation_euler.y = -.3, .3
    for o, k in ((duck, 2.2), (cushion, 1.7), (fly, 2.2), (banana, 1.8)):
        o.scale = (k, k, k)
    shots(os.path.join(ARGS[0], 'toys.jpg'), [((.2, 0, .42), (.25, -1, .38), 4.6)], size=(1500, 640), lens=50, samples=32)
print('DONE')

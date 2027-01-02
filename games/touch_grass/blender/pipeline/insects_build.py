"""Builds the insects: butterfly (also the moth), dragonfly, bee, beetle (also the ladybug), grasshopper and fly.
Saves ../creatures/insects.blend and exports the raw GLB.
  blender -b --factory-startup -P insects_build.py -- [folder for a check picture]
Then run: node pack_models.mjs insects
They are drawn by the dozen, so each is one small mesh. The game moves their wings and legs itself (world/Wildlife.js).
For that, the second UV map says for every point which part it belongs to (u: number / 16) and how far out on that
part it is (v: 0 at the hinge, 1 at the tip). Clear wings are an object of their own, called <name>_glass.
The origin is at the hinge of the wings, or on the ground below the beetle. Front is -y. Sizes are a little larger
than in nature, so that they can be seen from behind the robot."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from mathutils import Vector
import bmesh

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
GAME = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
PICTURE = os.path.join(GAME, 'art_source', 'vector', 'texture_insects.png')
TAU = math.tau
BODY, WING, KEEP, FEELER, LEGS_A, LEGS_B, KICK = range(7)  # the parts. Legs of A and B take turns. KEEP stays as it is when the body gets other colors
FUR, BEE, DRAGON, PALE, LADY, GREEN, HOPPER, DARK, FLY, EYE, RED, LEAF = range(12)  # the fields in the picture
reset()


def material(name, clear):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    p = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Roughness'].default_value = .45
    i = t.nodes.new('ShaderNodeTexImage')
    i.image = bpy.data.images.load(PICTURE, check_existing=True)
    t.links.new(i.outputs['Color'], p.inputs['Base Color'])
    t.links.new(i.outputs['Alpha'], p.inputs['Alpha'])
    return m


SOLID, GLASS = material('insect', False), material('insect_glass', True)


def piece(bm, field, part=BODY, weight=None, axis=1):
    """A mesh painted with one field of the picture. axis: the one that runs from head to tail"""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('p')
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new('p', me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(SOLID)
    co = [v.co for v in me.vertices]
    lo, hi = [min(c[k] for c in co) for k in range(3)], [max(c[k] for c in co) for k in range(3)]
    size = [max(1e-6, hi[k] - lo[k]) for k in range(3)]
    other = 0 if axis != 0 else 1
    uv, p2 = me.uv_layers.new(name='UVMap'), me.uv_layers.new(name='Part')
    for l in me.loops:
        c = co[l.vertex_index]
        a, b = (c[other] - lo[other]) / size[other], (c[axis] - lo[axis]) / size[axis]
        x, y = 768 + (field % 4) * 64 + 3 + a * 58, 256 + (field // 4) * 64 + 3 + b * 58
        uv.data[l.index].uv = (x / 1024, 1 - y / 512)
        p2.data[l.index].uv = (part / 16, 1 - (weight(c) if weight else 0))
    for f in me.polygons:
        f.use_smooth = True
    return o


def ball(r, at=(0, 0, 0), scale=(1, 1, 1), seg=8, rings=6):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
    for v in bm.verts:  # the poles look forward and back, so that stripes run around the body
        x, y, z = v.co
        v.co = Vector((x * scale[0] + at[0], z * scale[1] + at[1], y * scale[2] + at[2]))
    return bm


def tube(points, radius, seg=4, cap=True):
    bm, rows, side, pts = bmesh.new(), [], None, [Vector(p) for p in points]
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        side = (side - d * side.dot(d)).normalized() if side else d.orthogonal().normalized()
        up, r = d.cross(side), radius[i] if isinstance(radius, (list, tuple)) else radius
        rows.append([bm.verts.new(p + (side * math.cos(a * TAU / seg) + up * math.sin(a * TAU / seg)) * r) for a in range(seg)])
    for a, b in zip(rows, rows[1:]):
        for i in range(seg):
            bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    if cap:
        bm.faces.new(rows[0])
        bm.faces.new(rows[-1])
    return bm


def wing(cell, width, hinge, side, box, nx=4, ny=5, at=(0, 0, 0), camber=.05, mat=SOLID, turn=0):
    """A flat grid with one picture of a wing. hinge: its height in the picture, box: the part that is used"""
    me, k = bpy.data.meshes.new('w'), width / 256
    verts, faces, uvs, out = [], [], [], []
    cx, cy = (cell % 4) * 256, (cell // 4) * 256
    for j in range(ny + 1):
        for i in range(nx + 1):
            px, py = box[0] + (box[2] - box[0]) * i / nx, box[1] + (box[3] - box[1]) * j / ny
            x, y = px * k, (py - hinge) * k
            x, y = x * math.cos(turn) - y * math.sin(turn), x * math.sin(turn) + y * math.cos(turn)
            verts.append((side * (x + at[0]), y + at[1], at[2] + math.sin(px / 256 * math.pi) * camber * width))
            uvs.append(((cx + px) / 1024, 1 - (cy + py) / 512))
            out.append(px / 256)
    for j in range(ny):
        for i in range(nx):
            a, b, c, d = j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i
            faces.append((a, d, c, b) if side > 0 else (a, b, c, d))
    me.from_pydata(verts, [], faces)
    me.materials.append(mat)
    uv, p2 = me.uv_layers.new(name='UVMap'), me.uv_layers.new(name='Part')
    for l in me.loops:
        uv.data[l.index].uv = uvs[l.vertex_index]
        p2.data[l.index].uv = (WING / 16, 1 - out[l.vertex_index])
    for f in me.polygons:
        f.use_smooth = True
    o = bpy.data.objects.new('w', me)
    bpy.context.scene.collection.objects.link(o)
    return o


def join(name, obs):
    active(*obs)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = o.data.name = name
    return o


def strip(points, widths, field, part, weight):
    """A flat ribbon, for legs and feelers: two triangles for each stretch, one where it ends in a point (width 0).
    It is turned halfway up, so that it can be seen from above and from the side"""
    bm, rows, pts = bmesh.new(), [], [Vector(p) for p in points]
    for i, (p, w) in enumerate(zip(pts, widths)):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        flat = d.cross(Vector((0, 0, 1))).normalized()
        across = (flat + d.cross(flat).normalized() * .6).normalized()
        rows.append([bm.verts.new(p + across * w), bm.verts.new(p - across * w)] if w else [bm.verts.new(p)])
    for a, b in zip(rows, rows[1:]):
        bm.faces.new((*a, *reversed(b)))
    return piece(bm, field, part, weight, 2)


def along(points):
    """How far a place is from the first point to the last, 0 to 1"""
    a, b = Vector(points[0]), Vector(points[-1])
    return lambda c: max(0, min(1, (c - a).dot(b - a) / (b - a).length_squared))


def legs(field, r, hips, reach, knee, foot, bent=True):
    """Six legs, in two groups of three that step in turn. hips: y of each pair, reach: how far out, foot: height.
    bent: 3 triangles each, otherwise 1"""
    out = []
    for i, y in enumerate(hips):
        for s in (-1, 1):
            lean = (i - 1) * reach * .55
            p = [(s * reach * .18, y, 0), (s * reach * .62, y + lean * .6, knee), (s * reach, y + lean, foot)]
            p, w = (p, [r, r * .9, 0]) if bent else ([p[0], p[2]], [r * 1.3, 0])
            out.append(strip(p, w, field, LEGS_A if (i + (s > 0)) % 2 else LEGS_B, along(p)))
    return out


def feelers(field, r, start, tip):
    """One triangle each, wider toward the tip"""
    out = []
    for s in (-1, 1):
        p = [(s * start[0], start[1], start[2]), (s * tip[0], tip[1], tip[2])]
        out.append(strip(p, [0, r], field, FEELER, along(p)))
    return out


def top(bm, z):
    """Takes away the underside of a body that is only seen from above"""
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z < z], context='FACES')
    for v in bm.verts:
        v.co.z = max(v.co.z, z)
    return bm


# They are a few pixels high in the game, so every triangle has to show in the outline or in the movement.
# ball(seg=4, rings=2) is an octahedron: 8 triangles.
# ---------------------------------------------------------------- Butterfly: 21 cm from wing tip to wing tip
butterfly = join('butterfly', [piece(ball(.0068, (0, -.004, -.002), (1, 2.0, 1.05), 5, 3), FUR), piece(ball(.0048, (0, .026, -.004), (1, 4.6, 1), 4, 3), FUR), piece(ball(.0056, (0, -.019, -.001), (1, 1, 1), 4, 2), FUR),
                               *feelers(DARK, .0011, (.002, -.022, .002), (.016, -.046, .012)), *legs(DARK, .0006, (-.010, -.004, .002), .010, -.006, -.014, False),
                               *[wing(0, .105, 124, s, (2, 2, 254, 254), 2, 2, (.001, 0, .003)) for s in (1, -1)]])

# ---------------------------------------------------------------- Dragonfly: 11 cm long
dragonfly = join('dragonfly', [piece(ball(.0086, (0, -.004, -.004), (1, 1.5, 1.15), 5, 3), DRAGON), piece(tube([(0, .004, -.003), (0, .022, -.0025), (0, .070, -.004), (0, .083, -.005)], [.0050, .0032, .0040, .0018], 4, False), DRAGON),
                               *[piece(ball(.0064, (s * .0042, -.0200, -.0016), (1, 1, 1.1), 4, 2), EYE) for s in (-1, 1)], *legs(DARK, .0007, (-.013, -.009, -.005), .008, -.011, -.018, False)])
dragonfly_glass = join('dragonfly_glass', [wing(5, .080, 121, s, (2, 56, 254, 188), 2, 1, (.002, -.002, .002), .02, GLASS) for s in (1, -1)])

# ---------------------------------------------------------------- Bumblebee: 4 cm
bee = join('bee', [piece(ball(.0110, (0, -.003, -.005), (1, .95, .95), 5, 3), FUR), piece(ball(.0116, (0, .012, -.007), (1, 1.3, .95), 6, 4), BEE), piece(ball(.0074, (0, -.0145, -.008), (1, .8, 1), 4, 2), FUR),
                   *feelers(DARK, .0007, (.002, -.019, -.006), (.006, -.027, -.005)), *legs(DARK, .0011, (-.008, -.002, .005), .011, -.013, -.020, False)])
bee_glass = join('bee_glass', [wing(6, .032, 124, s, (2, 52, 254, 200), 1, 1, (.003, -.004, .002), 0, GLASS, .15) for s in (1, -1)])

# ---------------------------------------------------------------- Beetle: 5 cm. Shorter and with the other shell it is a ladybug
beetle = join('beetle', [piece(top(ball(.0182, (0, .006, .006), (1, 1.12, .88), 8, 5), .0055), GREEN), piece(top(ball(.0132, (0, -.0125, .0075), (1, .66, .68), 6, 3), .0055), DARK, KEEP), piece(ball(.0076, (0, -.0205, .0068), (1, .8, .75), 4, 2), DARK, KEEP),
                         *feelers(DARK, .0010, (.003, -.024, .008), (.011, -.033, .010)), *[(lambda o: (setattr(o, 'location', (0, 0, .006)), o)[1])(o) for o in legs(DARK, .0013, (-.011, .001, .011), .026, .005, -.006)]])

# ---------------------------------------------------------------- Grasshopper: 7 cm, sitting
long_legs = []
for s in (-1, 1):
    hip, knee, foot = Vector((s * .0060, -.002, -.006)), Vector((s * .0120, .026, .014)), Vector((s * .0130, .034, -.016))
    thigh, shin = along((hip, knee)), along((knee, foot))
    long_legs += [piece(tube([hip, knee], [.0048, .0014], 3, False), HOPPER, KICK, lambda c, f=thigh: f(c) * .5), strip([knee, foot], [.0016, 0], LEAF, KICK, lambda c, f=shin: .5 + f(c) * .5)]
grasshopper = join('grasshopper', [piece(ball(.0074, (0, .010, -.005), (.95, 4.1, 1.1), 5, 4), HOPPER), piece(ball(.0092, (0, -.016, -.004), (.92, 1.15, 1.1), 5, 3), HOPPER), piece(ball(.0082, (0, -.0275, -.0045), (.85, .72, 1.25), 4, 2), LEAF),
                                   *feelers(DARK, .0007, (.0025, -.031, .002), (.014, -.060, .020)), *legs(LEAF, .0010, (-.019, -.012), .014, -.004, -.016), *long_legs])

# ---------------------------------------------------------------- Fly: 1.6 cm. There are more than a hundred of them, each only a few pixels
fly = join('fly', [piece(ball(.0042, (0, .0015, -.0015), (1, 2.0, .95), 4, 2), FLY)])
fly_glass = join('fly_glass', [wing(6, .0125, 124, s, (2, 52, 254, 200), 1, 1, (.001, 0, .001), 0, GLASS, .5) for s in (1, -1)])

ALL = [butterfly, dragonfly, dragonfly_glass, bee, bee_glass, beetle, grasshopper, fly, fly_glass]
for o in ALL:
    active(o)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    print('INSECT', o.name, tris(o), 'triangles', [round(v, 4) for v in o.dimensions])
for d in (os.path.join(GAME, 'blender', 'creatures'), os.path.join(GAME, 'blender', 'exports')):
    os.makedirs(d, exist_ok=True)
save(os.path.join(GAME, 'blender', 'creatures', 'insects.blend'))
for m in (SOLID, GLASS):  # the game has its own material and loads the picture by itself
    t = m.node_tree
    for n in [n for n in t.nodes if n.type == 'TEX_IMAGE']:
        t.nodes.remove(n)
export(os.path.join(GAME, 'blender', 'exports', 'insects_raw.glb'), ALL)
if ARGS:
    for m in (SOLID, GLASS):
        t = m.node_tree
        p, i = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'), t.nodes.new('ShaderNodeTexImage')
        i.image = bpy.data.images.load(PICTURE, check_existing=True)
        t.links.new(i.outputs['Color'], p.inputs['Base Color'])
        t.links.new(i.outputs['Alpha'], p.inputs['Alpha'])
    spots = {'butterfly': (-.20, 0), 'dragonfly': (-.02, 0), 'bee': (.11, 0), 'beetle': (.20, 0), 'grasshopper': (.29, 0), 'fly': (.36, 0)}
    for o in ALL:
        o.location.x, o.location.z = spots[o.name.split('_')[0]][0], 0 if o.name == 'beetle' else .02
        if o.name.startswith('fly'):
            o.scale = (2, 2, 2)
    shots(os.path.join(ARGS[0], 'insects.jpg'), [((.06, 0, .01), (.35, -1, .9), .95)], size=(1500, 640), lens=50, samples=32)
print('DONE')

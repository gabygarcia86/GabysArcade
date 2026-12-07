"""
Break The Ice: the 3D title logo (scene BTI_Logo).

Rendered with Cycles to a transparent image, assets/ui/logo.webp (plus logo.png), which
the menu shows in place of plain text.

  BREAK  chunky white letters, deep blue extruded sides, a navy outline, snow drifts on top
  the    slanted orange, navy outline
  ICE    big translucent ice letters with real cracks cut through them: the broken chunks
         have shifted, the fresh fracture faces are frosty white, hairline cracks are cut
         into the front, and shards fly off

Font: Oxanium ExtraBold (blender/fonts, SIL Open Font License), the game's display face.
Run through run.py:  blender -b blender/break_the_ice.blend --python blender/pipeline/run.py -- logo
"""
import bpy, bmesh, math, os, random
from mathutils import Vector, Matrix, Euler

LOGO_SCENE = "BTI_Logo"
LOGO_FONT = os.path.join(GAME, "blender", "fonts", "Oxanium-ExtraBold.ttf")
LOGO_OUT = os.path.join(GAME, "assets", "ui")


# ------------------------------------------------------------------ materials
def _nodes(mat):
    mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes):
        if n.type not in ("BSDF_PRINCIPLED", "OUTPUT_MATERIAL"):
            nt.nodes.remove(n)
    return nt, _bsdf(mat)


def _ramp(nt, stops, coord="Generated", axis=2, loc=(-700, 300)):
    """A colour ramp along one axis of the object's bounding box (0 bottom, 1 top)."""
    tc = nt.nodes.new("ShaderNodeTexCoord")
    tc.location = (loc[0] - 500, loc[1])
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    sep.location = (loc[0] - 300, loc[1])
    nt.links.new(tc.outputs[coord], sep.inputs[0])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.location = loc
    cr = ramp.color_ramp
    while len(cr.elements) > len(stops):
        cr.elements.remove(cr.elements[-1])
    while len(cr.elements) < len(stops):
        cr.elements.new(0.5)
    for el, (pos, col) in zip(cr.elements, stops):
        el.position = pos
        el.color = hexcol(col)
    nt.links.new(sep.outputs[axis], ramp.inputs[0])
    return ramp


def _bump(nt, bsdf, scale, strength, detail=6.0, loc=(-500, -400)):
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.location = (loc[0] - 200, loc[1])
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = detail
    bump = nt.nodes.new("ShaderNodeBump")
    bump.location = loc
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = 0.02
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])


def logo_materials():
    M = {}

    # BREAK faces: snowy white, a touch of blue toward the bottom
    m = bpy.data.materials.get("LG_SnowFace") or bpy.data.materials.new("LG_SnowFace")
    nt, b = _nodes(m)
    ramp = _ramp(nt, [(0.0, "#6fb8ec"), (0.5, "#cdeaff"), (0.85, "#f4fbff"), (1.0, "#ffffff")])
    nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    _set(b, ["Roughness"], 0.3)
    _set(b, ["Subsurface Weight"], 0.2)
    _set(b, ["Subsurface Radius"], (0.4, 0.7, 1.0))
    _set(b, ["Subsurface Scale"], 0.05)
    _set(b, ["Coat Weight"], 0.4)
    _set(b, ["Coat Roughness"], 0.12)
    _bump(nt, b, 22.0, 0.06)
    M["snowface"] = m

    # extruded sides: deep arctic blue, darker at the bottom
    m = bpy.data.materials.get("LG_Side") or bpy.data.materials.new("LG_Side")
    nt, b = _nodes(m)
    ramp = _ramp(nt, [(0.0, "#082f5a"), (1.0, "#1f6fb8")])
    nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    _set(b, ["Roughness"], 0.35)
    _set(b, ["Coat Weight"], 0.5)
    _set(b, ["Coat Roughness"], 0.1)
    M["side"] = m

    # outline: the navy of the game's UI
    M["outline"] = material("LG_Outline", "#082f57", rough=0.45)

    # "the": warm orange
    m = bpy.data.materials.get("LG_Orange") or bpy.data.materials.new("LG_Orange")
    nt, b = _nodes(m)
    ramp = _ramp(nt, [(0.0, "#ff6a1f"), (1.0, "#ffbe4a")])
    nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    _set(b, ["Roughness"], 0.3)
    _set(b, ["Coat Weight"], 0.6)
    _set(b, ["Coat Roughness"], 0.08)
    M["orange"] = m
    M["orange_side"] = material("LG_OrangeSide", "#b8460f", rough=0.4)

    # snow drifts
    m = bpy.data.materials.get("LG_Snow") or bpy.data.materials.new("LG_Snow")
    nt, b = _nodes(m)
    _set(b, ["Base Color"], hexcol("#ffffff"))
    _set(b, ["Roughness"], 0.55)
    _set(b, ["Subsurface Weight"], 0.6)
    _set(b, ["Subsurface Radius"], (0.5, 0.8, 1.0))
    _set(b, ["Subsurface Scale"], 0.04)
    _set(b, ["Specular IOR Level"], 0.7)
    _bump(nt, b, 60.0, 0.25, detail=8.0)
    M["snow"] = m

    # ICE: translucent glacier ice, white at the top through cyan to deep blue
    m = bpy.data.materials.get("LG_Ice") or bpy.data.materials.new("LG_Ice")
    nt, b = _nodes(m)
    ramp = _ramp(nt, [(0.0, "#0d5fb4"), (0.35, "#2f9fe6"), (0.68, "#8fe0ff"), (1.0, "#f2fdff")])
    nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    _set(b, ["Roughness"], 0.08)
    _set(b, ["IOR"], 1.31)
    _set(b, ["Transmission Weight"], 0.45)
    _set(b, ["Subsurface Weight"], 0.35)
    _set(b, ["Subsurface Radius"], (0.3, 0.7, 1.0))
    _set(b, ["Subsurface Scale"], 0.08)
    _set(b, ["Coat Weight"], 1.0)
    _set(b, ["Coat Roughness"], 0.03)
    # a faint inner glow so the ice reads as lit from within
    _set(b, ["Emission Color"], hexcol("#6fd6ff"))
    _set(b, ["Emission Strength"], 0.12)
    _bump(nt, b, 9.0, 0.12, detail=10.0)
    M["ice"] = m

    # fresh fracture faces: frosty, bright, slightly glowing white-blue
    m = bpy.data.materials.get("LG_Fracture") or bpy.data.materials.new("LG_Fracture")
    nt, b = _nodes(m)
    _set(b, ["Base Color"], hexcol("#e9fbff"))
    _set(b, ["Roughness"], 0.6)
    _set(b, ["Subsurface Weight"], 0.4)
    _set(b, ["Subsurface Radius"], (0.5, 0.8, 1.0))
    _set(b, ["Subsurface Scale"], 0.03)
    _set(b, ["Emission Color"], hexcol("#c9f2ff"))
    _set(b, ["Emission Strength"], 0.35)
    _bump(nt, b, 80.0, 0.4, detail=4.0)
    M["fracture"] = m

    M["glint"] = material("LG_Glint", "#ffffff", emit="#ffffff", strength=12.0)
    return M


# ------------------------------------------------------------------ text to mesh
def _font():
    return bpy.data.fonts.load(LOGO_FONT, check_existing=True)


def fit_texspace(me):
    """Generated coordinates follow the mesh's own bounds (gradients run bottom to top)."""
    vs = [v.co for v in me.vertices]
    lo = Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs)))
    hi = Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
    me.use_auto_texspace = False
    me.texspace_location = (lo + hi) / 2
    me.texspace_size = [max(1e-4, d / 2) for d in (hi - lo)]


def _depsgraph(sc):
    dg = sc.view_layers[0].depsgraph
    dg.update()
    return dg


def text_mesh(sc, col, name, body, size, extrude, bevel, offset=0.0, shear=0.0, spacing=1.0):
    """Extruded text as a mesh, standing up in the XZ plane and facing -Y (the camera)."""
    cu = bpy.data.curves.new(name + "_curve", "FONT")
    cu.body = body
    cu.font = _font()
    cu.size = size
    cu.extrude = extrude
    cu.bevel_depth = bevel
    cu.bevel_resolution = 4
    cu.offset = offset
    cu.shear = shear
    cu.space_character = spacing
    cu.align_x = "CENTER"
    cu.align_y = "CENTER"
    cu.resolution_u = 10
    tmp = bpy.data.objects.new(name + "_tmp", cu)
    col.objects.link(tmp)
    dg = _depsgraph(sc)
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    me.name = name
    bpy.data.objects.remove(tmp, do_unlink=True)
    bpy.data.curves.remove(cu)
    me.transform(Matrix.Rotation(math.pi / 2, 4, "X"))  # local z (extrude) -> -Y
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(me)
    bm.free()
    fit_texspace(me)
    ob = bpy.data.objects.new(name, me)
    col.objects.link(ob)
    return ob


def assign_front_side(ob, front, side, extra=()):
    """Faces facing the camera get `front`, everything else `side`."""
    me = ob.data
    me.materials.clear()
    for m in (front, side, *extra):
        me.materials.append(m)
    for p in me.polygons:
        p.material_index = 0 if p.normal.y < -0.6 else 1
    for p in me.polygons:
        p.use_smooth = False
    ob.data.update()


def outline_for(sc, col, name, body, size, depth, offset, shear, mat, spacing=1.0):
    ob = text_mesh(sc, col, name, body, size, depth, 0.0, offset=offset, shear=shear, spacing=spacing)
    ob.data.materials.clear()
    ob.data.materials.append(mat)
    return ob


def islands(bm):
    """Groups of linked faces."""
    seen = set()
    out = []
    for f in bm.faces:
        if f.index in seen:
            continue
        stack = [f]
        group = []
        seen.add(f.index)
        while stack:
            g = stack.pop()
            group.append(g)
            for e in g.edges:
                for n in e.link_faces:
                    if n.index not in seen:
                        seen.add(n.index)
                        stack.append(n)
        out.append(group)
    return out


# ------------------------------------------------------------------ snow on top of BREAK
def snow_caps(sc, col, ob, mat, size, seed=3):
    rnd = random.Random(seed)
    mb = bpy.data.metaballs.new("LOGO_SnowBalls")
    mb.resolution = 0.018
    mb.render_resolution = 0.012
    mb.threshold = 0.6
    mbo = bpy.data.objects.new("LOGO_SnowBalls", mb)
    col.objects.link(mbo)
    from mathutils.bvhtree import BVHTree
    me = ob.data
    bvh = BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices for p in me.polygons])
    n = 0
    for p in me.polygons:
        if p.normal.z < 0.82 or p.area < 1e-5:
            continue
        # only ledges open to the sky (not the floors of closed holes like B's bowls)
        if bvh.ray_cast(p.center + Vector((0, 0, 0.003)), Vector((0, 0, 1)), 3.0)[0] is not None:
            continue
        vs = [me.vertices[i].co for i in p.vertices]
        x0, x1 = min(v.x for v in vs), max(v.x for v in vs)
        y0, y1 = min(v.y for v in vs), max(v.y for v in vs)
        z = max(v.z for v in vs)
        step = 0.034 * size
        x = x0 + rnd.uniform(0, step)
        while x <= x1 + 1e-6:
            for _ in range(2):
                el = mb.elements.new()
                el.co = (x + rnd.uniform(-0.01, 0.01), rnd.uniform(y0 - 0.01, y1 + 0.01), z + rnd.uniform(0.0, 0.025) * size)
                el.radius = rnd.uniform(0.05, 0.085) * size
                n += 1
            x += step
    dg = _depsgraph(sc)
    snow = bpy.data.meshes.new_from_object(mbo.evaluated_get(dg))
    snow.name = "LOGO_Snow"
    bpy.data.objects.remove(mbo, do_unlink=True)
    bpy.data.metaballs.remove(mb)
    so = bpy.data.objects.new("LOGO_Snow", snow)
    col.objects.link(so)
    snow.materials.append(mat)
    for p in snow.polygons:
        p.use_smooth = True
    return so, n


# ------------------------------------------------------------------ cracks in ICE
def _ribbon_prism(bm, pts, width, y0, y1, taper=True):
    """A thin zig-zag blade through the letters along a polyline in XZ."""
    left, right = [], []
    for i, p in enumerate(pts):
        a = pts[max(0, i - 1)]
        b = pts[min(len(pts) - 1, i + 1)]
        d = Vector((b[0] - a[0], b[1] - a[1])).normalized()
        nrm = Vector((-d.y, d.x))
        k = 1.0
        if taper:
            k = 0.35 + 0.65 * math.sin(math.pi * (0.15 + 0.7 * i / max(1, len(pts) - 1)))
        w = width * k / 2
        left.append((p[0] + nrm.x * w, p[1] + nrm.y * w))
        right.append((p[0] - nrm.x * w, p[1] - nrm.y * w))
    ring = left + right[::-1]
    front = [bm.verts.new((x, y0, z)) for x, z in ring]
    back = [bm.verts.new((x, y1, z)) for x, z in ring]
    n = len(ring)
    bm.faces.new(front[::-1])
    bm.faces.new(back)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((front[i], front[j], back[j], back[i]))


def _zigzag(rnd, a, b, segs, amp):
    a, b = Vector(a), Vector(b)
    d = b - a
    nrm = Vector((-d.y, d.x)).normalized()
    pts = []
    for i in range(segs + 1):
        t = i / segs
        off = 0.0 if i in (0, segs) else rnd.uniform(-amp, amp)
        p = a + d * t + nrm * off
        pts.append((p.x, p.y))
    return pts


def crack_ice(sc, col, ice, mats, seed=11):
    """Cuts cracks through the ICE letters, shifts the broken chunks, adds hairlines."""
    rnd = random.Random(seed)
    me = ice.data
    bm = bmesh.new()
    bm.from_mesh(me)
    letters = []
    for g in islands(bm):
        xs = [v.co.x for f in g for v in f.verts]
        zs = [v.co.z for f in g for v in f.verts]
        ys = [v.co.y for f in g for v in f.verts]
        letters.append((min(xs), max(xs), min(zs), max(zs), min(ys), max(ys)))
    bm.free()
    letters.sort(key=lambda b: b[0])
    print("ICE letters:", len(letters))

    def L(i, u, v):
        x0, x1, z0, z1 = letters[i][:4]
        return (x0 + (x1 - x0) * u, z0 + (z1 - z0) * v)

    y_front = min(l[4] for l in letters)
    deep = (y_front - 0.5, max(l[5] for l in letters) + 0.5)
    shallow = (y_front - 0.5, y_front + 0.045)

    # main cracks (straight through) as (letter, start uv, end uv, segments)
    main = [
        (0, (-0.4, 0.66), (1.4, 0.47), 6),   # I snapped across the middle
        (1, (-0.25, 0.30), (0.52, 0.55), 5),  # a chunk of the C's lower-left
        (2, (0.38, 1.25), (1.35, 0.60), 6),   # E's top-right corner breaking away
    ]
    hair = [
        (0, (0.5, 0.56), (0.15, 0.95), 5),
        (0, (0.45, 0.55), (0.8, 0.18), 5),
        (1, (0.25, 0.45), (0.12, 0.92), 6),
        (1, (0.3, 0.45), (0.55, 0.06), 5),
        (1, (0.7, 0.86), (0.95, 0.65), 3),
        (2, (0.75, 0.8), (0.3, 0.42), 5),
        (2, (0.3, 0.42), (0.05, 0.12), 4),
        (2, (0.62, 0.55), (0.95, 0.25), 3),
    ]
    cut = bmesh.new()
    mouths = []
    for li, a, b, segs in main:
        pts = _zigzag(rnd, L(li, *a), L(li, *b), segs, 0.06)
        _ribbon_prism(cut, pts, 0.045, *deep, taper=False)
        mouths.append((li, pts))
    for li, a, b, segs in hair:
        pts = _zigzag(rnd, L(li, *a), L(li, *b), segs, 0.045)
        _ribbon_prism(cut, pts, 0.022, *shallow)
    bmesh.ops.recalc_face_normals(cut, faces=cut.faces)  # outward, or the cut keeps the slivers
    cme = bpy.data.meshes.new("LOGO_CrackCutter")
    cut.to_mesh(cme)
    cut.free()
    cutter = bpy.data.objects.new("LOGO_CrackCutter", cme)
    col.objects.link(cutter)
    cme.materials.append(mats["fracture"])

    mod = ice.modifiers.new("cracks", "BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.solver = "EXACT"
    mod.object = cutter
    mod.material_mode = "TRANSFER"
    mod.use_self = True  # the blades overlap each other
    mod.use_hole_tolerant = True
    dg = _depsgraph(sc)
    new = bpy.data.meshes.new_from_object(ice.evaluated_get(dg))
    ice.modifiers.clear()
    old = ice.data
    ice.data = new
    new.name = "LOGO_Ice"
    bpy.data.meshes.remove(old)
    bpy.data.objects.remove(cutter, do_unlink=True)
    bpy.data.meshes.remove(cme)

    # the broken chunks shift a little, as if the ice is coming apart
    bm = bmesh.new()
    bm.from_mesh(new)
    groups = islands(bm)
    per_letter = {}
    for g in groups:
        verts = {v for f in g for v in f.verts}
        c = sum((v.co for v in verts), Vector()) / len(verts)
        li = min(range(len(letters)), key=lambda i: 0 if letters[i][0] - 0.05 <= c.x <= letters[i][1] + 0.05 else abs(c.x - (letters[i][0] + letters[i][1]) / 2))
        per_letter.setdefault(li, []).append((len(verts), verts, c))
    moved = 0
    for li, parts in per_letter.items():
        parts.sort(key=lambda p: -p[0])
        main_c = parts[0][2]
        for count, verts, c in parts[1:]:
            away = Vector((c.x - main_c.x, 0, c.z - main_c.z))
            away = away.normalized() if away.length > 1e-6 else Vector((0, 0, 1))
            shift = away * rnd.uniform(0.035, 0.06) + Vector((0, -rnd.uniform(0.03, 0.08), 0))
            rot = Euler((rnd.uniform(-0.12, 0.12), rnd.uniform(-0.06, 0.06), rnd.uniform(-0.1, 0.1))).to_matrix()
            for v in verts:
                v.co = rot @ (v.co - c) + c + shift
            moved += 1
    bm.to_mesh(new)
    bm.free()
    for p in new.polygons:
        p.use_smooth = False
    fit_texspace(new)
    print("ICE chunks shifted:", moved)
    return letters, mouths


def shards(col, mat, frac, mouths, letters, seed=5):
    """Little ice shards flying out of the crack mouths."""
    rnd = random.Random(seed)
    bm = bmesh.new()
    out = []
    for li, pts in mouths:
        x0, x1, z0, z1 = letters[li][:4]
        for end in (pts[0], pts[-1]):
            if x0 + 0.02 < end[0] < x1 - 0.02 and z0 + 0.02 < end[1] < z1 - 0.02:
                continue  # the crack ends inside the letter: nothing flies out there
            if end[1] > z1:
                continue  # nothing flies up into "the"
            cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
            d = Vector((end[0] - cx, end[1] - cz))
            d = d.normalized() if d.length > 1e-6 else Vector((1, 0))
            for k in range(rnd.randint(2, 4)):
                dist = rnd.uniform(0.12, 0.5)
                spread = Vector((-d.y, d.x)) * rnd.uniform(-0.18, 0.18)
                p = Vector((end[0], end[1])) + d * dist + spread
                out.append((Vector((p.x, rnd.uniform(-0.55, -0.25), p.y)), rnd.uniform(0.03, 0.065) * (1.2 - dist)))
    for center, s in out:
        pts = [center + Vector((rnd.uniform(-1, 1), rnd.uniform(-0.5, 0.5), rnd.uniform(-1, 1))) * s for _ in range(8)]
        # sharp and splintery: stretch one direction
        axis = Vector((rnd.uniform(-1, 1), rnd.uniform(-0.3, 0.3), rnd.uniform(-1, 1))).normalized()
        pts = [p + axis * (p - center).dot(axis) * 1.2 for p in pts]
        vs = [bm.verts.new(p) for p in pts]
        bmesh.ops.convex_hull(bm, input=vs)
    me = bpy.data.meshes.new("LOGO_Shards")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    me.materials.append(frac)
    for i, p in enumerate(me.polygons):
        p.use_smooth = False
        p.material_index = 1 if (i % 5 == 0) else 0
    ob = bpy.data.objects.new("LOGO_Shards", me)
    col.objects.link(ob)
    return ob, len(out)


def glint(col, mat, at, size, rot=0.0):
    """A four-point star sparkle facing the camera."""
    bm = bmesh.new()
    pts = []
    for i in range(8):
        a = rot + i * math.tau / 8
        r = size if i % 2 == 0 else size * 0.16
        pts.append(bm.verts.new((math.cos(a) * r, 0, math.sin(a) * r)))
    c = bm.verts.new((0, 0, 0))
    for i in range(8):
        bm.faces.new((c, pts[i], pts[(i + 1) % 8]))
    me = bpy.data.meshes.new("LOGO_Glint")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = bpy.data.objects.new("LOGO_Glint", me)
    ob.location = at
    col.objects.link(ob)
    return ob


# ------------------------------------------------------------------ the scene
def _world(sc):
    w = bpy.data.worlds.get("LG_World") or bpy.data.worlds.new("LG_World")
    w.use_nodes = True
    nt = w.node_tree
    for n in list(nt.nodes):
        if n.type != "OUTPUT_WORLD":
            nt.nodes.remove(n)
    out = next(n for n in nt.nodes if n.type == "OUTPUT_WORLD")
    # a soft arctic sky for the ice to reflect and refract: pale at the horizon, blue above
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Generated"], sep.inputs[0])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    cr.elements[0].position = 0.45
    cr.elements[0].color = hexcol("#e8f7ff")
    cr.elements[1].position = 0.75
    cr.elements[1].color = hexcol("#5fb6ea")
    nt.links.new(sep.outputs[2], ramp.inputs[0])
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 0.9
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs[0], out.inputs["Surface"])
    sc.world = w


def _light(col, name, kind, loc, target, power, color="#ffffff", size=3.0):
    li = bpy.data.lights.get(name) or bpy.data.lights.new(name, kind)
    li.energy = power
    li.color = hexcol(color)[:3]
    if kind == "AREA":
        li.size = size
    ob = bpy.data.objects.new(name, li)
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    col.objects.link(ob)
    return ob


def _render_settings(sc, width, height, samples):
    try:
        sc.render.engine = "CYCLES"
    except TypeError:
        pass
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 12
    sc.cycles.transmission_bounces = 12
    sc.cycles.transparent_max_bounces = 12
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        for kind in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
            try:
                prefs.compute_device_type = kind
            except TypeError:
                continue
            prefs.get_devices()
            gpus = [d for d in prefs.devices if d.type == kind]
            if gpus:
                for d in prefs.devices:
                    d.use = d.type == kind
                sc.cycles.device = "GPU"
                break
    except Exception as e:  # no GPU: the CPU is fine, just slower
        print("Cycles GPU not available:", e)
    sc.render.film_transparent = True
    sc.render.resolution_x = width
    sc.render.resolution_y = height
    sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = 0.0
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.color_depth = "8"


def build_logo(seed=7):
    random.seed(seed)
    sc = use_scene(LOGO_SCENE)
    clear_scene(sc)
    col = collection(sc, "BTI_Logo_Objects")
    M = logo_materials()
    parts = []

    # ---- BREAK
    s_b = 1.0
    brk = text_mesh(sc, col, "LOGO_Break", "BREAK", s_b, 0.17, 0.028, spacing=1.02)
    assign_front_side(brk, M["snowface"], M["side"])
    brk.location.z = 1.12
    brk_out = outline_for(sc, col, "LOGO_BreakOutline", "BREAK", s_b, 0.13, 0.085, 0.0, M["outline"], spacing=1.02)
    brk_out.location = (0, 0.07, 1.12)
    snow, n = snow_caps(sc, col, brk, M["snow"], s_b)
    snow.location.z = 1.12
    print("snow balls:", n)
    parts += [brk, brk_out, snow]

    # ---- the
    s_t = 0.4
    the = text_mesh(sc, col, "LOGO_The", "the", s_t, 0.06, 0.012, shear=0.28, spacing=1.05)
    assign_front_side(the, M["orange"], M["orange_side"])
    the.location = (-0.05, -0.05, 0.42)
    the_out = outline_for(sc, col, "LOGO_TheOutline", "the", s_t, 0.05, 0.042, 0.28, M["outline"], spacing=1.05)
    the_out.location = (-0.05, 0.0, 0.42)
    parts += [the, the_out]

    # ---- ICE
    s_i = 1.6
    ice = text_mesh(sc, col, "LOGO_Ice", "ICE", s_i, 0.24, 0.04, spacing=1.06)
    assign_front_side(ice, M["ice"], M["ice"], extra=(M["fracture"],))
    letters, mouths = crack_ice(sc, col, ice, M)
    ice.location.z = -0.55
    ice_out = outline_for(sc, col, "LOGO_IceOutline", "ICE", s_i, 0.16, 0.095, 0.0, M["outline"], spacing=1.06)
    ice_out.location = (0, 0.12, -0.55)
    sh, n = shards(col, M["ice"], M["fracture"], mouths, letters)
    sh.location.z = -0.55
    print("shards:", n)
    parts += [ice, ice_out, sh]

    # sparkles on the ice
    for at, size, r in [((-1.02, -0.32, 0.32), 0.16, 0.2), ((1.18, -0.33, -1.02), 0.11, 0.5), ((0.42, -0.3, 0.25), 0.08, 0.0)]:
        parts.append(glint(col, M["glint"], at, size, r))

    # everything on a root, tipped like the old logo
    root = bpy.data.objects.new("LOGO_Root", None)
    col.objects.link(root)
    for p in parts:
        p.parent = root
    root.rotation_euler = (0, math.radians(-3), 0)

    # ---- camera and light
    cam_data = bpy.data.cameras.get("LG_Camera") or bpy.data.cameras.new("LG_Camera")
    cam_data.lens = 85
    cam = bpy.data.objects.new("LOGO_Camera", cam_data)
    col.objects.link(cam)
    cam.location = (1.6, -14.0, 2.6)
    cam.rotation_euler = (Vector((0, 0, 0.2)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.camera = cam
    _light(col, "LOGO_Key", "AREA", (-5, -8, 7), (0, 0, 0.3), 1700, "#fff8ee", 5)
    _light(col, "LOGO_Rim", "AREA", (4, 6, 5), (0, 0, 0), 3200, "#9fe6ff", 6)
    _light(col, "LOGO_Fill", "AREA", (2, -9, -3), (0, 0, 0), 700, "#d9f3ff", 6)
    _world(sc)
    _render_settings(sc, 1800, 1300, 160)
    return sc


def _frame_camera(sc, margin=1.06):
    """Fits the camera's view to the logo (keeps its direction)."""
    cam = sc.camera
    dg = _depsgraph(sc)
    pts = []
    for ob in sc.objects:
        if ob.type != "MESH" or not ob.name.startswith("LOGO_"):
            continue
        ev = ob.evaluated_get(dg)
        pts += [ev.matrix_world @ Vector(c) for c in ev.bound_box]
    from bpy_extras.object_utils import world_to_camera_view
    for _ in range(6):
        cs = [world_to_camera_view(sc, cam, p) for p in pts]
        xs = [c.x for c in cs]
        ys = [c.y for c in cs]
        span = max(max(xs) - min(xs), max(ys) - min(ys) * 0 + max(ys) - min(ys))
        cx, cy = (max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2
        cam.data.shift_x += (cx - 0.5) * 1.0 * (sc.render.resolution_x / max(sc.render.resolution_x, sc.render.resolution_y))
        cam.data.shift_y += (cy - 0.5) * 1.0 * (sc.render.resolution_y / max(sc.render.resolution_x, sc.render.resolution_y))
        wx = (max(xs) - min(xs)) * margin
        wy = (max(ys) - min(ys)) * margin
        k = max(wx, wy)
        cam.data.lens /= k
        dg.update()


def _crop_save(src_png, out_png, out_webp, pad=10):
    """Trims transparent margins, then writes the PNG and a much smaller WebP."""
    import numpy as np
    img = bpy.data.images.load(src_png, check_existing=False)
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)
    ys, xs = np.nonzero(px[:, :, 3] > 0.01)
    x0, x1 = max(0, xs.min() - pad), min(w, xs.max() + 1 + pad)
    y0, y1 = max(0, ys.min() - pad), min(h, ys.max() + 1 + pad)
    crop = np.ascontiguousarray(px[y0:y1, x0:x1])
    out = bpy.data.images.new("LG_LogoCrop", x1 - x0, y1 - y0, alpha=True)
    out.colorspace_settings.name = img.colorspace_settings.name
    out.pixels.foreach_set(crop.ravel())
    out.filepath_raw = out_png
    out.file_format = "PNG"
    out.save()
    out.filepath_raw = out_webp
    out.file_format = "WEBP"
    out.save(quality=90)
    size = (x1 - x0, y1 - y0)
    bpy.data.images.remove(out)
    bpy.data.images.remove(img)
    return size


def render_logo(sc):
    os.makedirs(LOGO_OUT, exist_ok=True)
    if bpy.context.window:
        bpy.context.window.scene = sc
    sc.render.film_transparent = True
    _frame_camera(sc)
    raw = os.path.join(LOGO_OUT, "_logo_render.png")
    sc.render.filepath = raw
    bpy.ops.render.render(write_still=True, scene=sc.name)
    size = _crop_save(raw, os.path.join(LOGO_OUT, "logo.png"), os.path.join(LOGO_OUT, "logo.webp"))
    os.remove(raw)
    return {"size": size, "png": os.path.getsize(os.path.join(LOGO_OUT, "logo.png")), "webp": os.path.getsize(os.path.join(LOGO_OUT, "logo.webp"))}

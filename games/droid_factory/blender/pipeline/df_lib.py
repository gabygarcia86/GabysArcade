"""
Droid Factory Blender modeling library.

Run inside Blender (the build scripts exec this file). Everything is built with bmesh
from code, so every part can be regenerated, tweaked and re-exported.

Conventions (shared with src/droids/models.js):
  * Metres. Z up. Droids face -Y (glTF export turns that into +Z forward in three.js).
  * A droid's right side is -X, its left side is +X.
  * Each component is ONE mesh object named by its catalog id (e.g. "body_heavy").
  * Attachment points are empties named "<id>__S_<socket>".
  * Moving sub-parts are child mesh objects named "<id>__<role>" (spin / side legs / ...).
  * Recolorable materials are named DF_*; the game swaps them for the player's paint.
"""
import bpy, bmesh, math
from mathutils import Vector, Matrix, Euler

TAU = math.tau
PI = math.pi


# ------------------------------------------------------------------ materials
def _lin(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1.0,)


MATDEFS = {
    # recolorable droid materials
    "DF_Primary": dict(color="#d8dde3", metal=0.15, rough=0.42),
    "DF_Secondary": dict(color="#2b3440", metal=0.25, rough=0.5),
    "DF_Accent": dict(color="#ffb547", metal=0.2, rough=0.4),
    "DF_Panel": dict(color="#e8892b", metal=0.2, rough=0.45),
    "DF_Metal": dict(color="#9aa3ad", metal=1.0, rough=0.32),
    "DF_Dark": dict(color="#16191e", metal=0.3, rough=0.62),
    "DF_Glow": dict(color="#3ee8ff", metal=0.0, rough=0.3, emit="#3ee8ff", strength=6.0),
    "DF_Lens": dict(color="#05070b", metal=0.4, rough=0.04),
}


def get_mat(name, color=None, metal=None, rough=None, emit=None, strength=None):
    d = dict(MATDEFS.get(name, {}))
    for k, v in (("color", color), ("metal", metal), ("rough", rough), ("emit", emit), ("strength", strength)):
        if v is not None:
            d[k] = v
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name)
        try:
            m.use_nodes = True
        except Exception:
            pass
    bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = _lin(d.get("color", "#cccccc"))
    bsdf.inputs["Metallic"].default_value = d.get("metal", 0.0)
    bsdf.inputs["Roughness"].default_value = d.get("rough", 0.5)
    if d.get("emit"):
        bsdf.inputs["Emission Color"].default_value = _lin(d["emit"])
        bsdf.inputs["Emission Strength"].default_value = d.get("strength", 4.0)
    m.diffuse_color = _lin(d.get("color", "#cccccc"))
    return m


def define_mat(name, color, metal=0.0, rough=0.5, emit=None, strength=4.0):
    MATDEFS[name] = dict(color=color, metal=metal, rough=rough, emit=emit, strength=strength)
    return get_mat(name)


# ------------------------------------------------------------------ transforms
def mtx(loc=(0, 0, 0), rot=(0, 0, 0), scale=None):
    q = Euler(rot).to_quaternion()
    return Matrix.LocRotScale(Vector(loc), q, Vector(scale) if scale else None)


# The build stack: primitives append (mesh, material) pairs to the top list.
_stack = [[]]


def push():
    _stack.append([])


def _emit(bm, mat, M):
    if M is not None:
        bmesh.ops.transform(bm, matrix=M, verts=bm.verts[:])
    me = bpy.data.meshes.new("tmp_part")
    bm.to_mesh(me)
    bm.free()
    _stack[-1].append((me, mat))
    return me


def _new_bm():
    bm = bmesh.new()
    bm.loops.layers.uv.new("UVMap")
    return bm


def _bevel(bm, width, segs=1, edges=None):
    if width <= 0:
        return
    geom = edges if edges is not None else bm.edges[:]
    bmesh.ops.bevel(bm, geom=geom, offset=width, offset_type="OFFSET", segments=segs,
                    profile=0.5, affect="EDGES", clamp_overlap=True)


def _sharp_edges(bm, angle_deg=30):
    lim = math.radians(angle_deg)
    return [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > lim]


# ------------------------------------------------------------------ primitives
def box(size, loc=(0, 0, 0), rot=(0, 0, 0), mat="DF_Primary", bevel=0.0, segs=1):
    bm = _new_bm()
    bmesh.ops.create_cube(bm, size=1.0, calc_uvs=True)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts[:])
    _bevel(bm, bevel, segs)
    return _emit(bm, mat, mtx(loc, rot))


def cyl(r, h, loc=(0, 0, 0), rot=(0, 0, 0), mat="DF_Primary", seg=24, r2=None, bevel=0.0, segs=1, scale=None):
    bm = _new_bm()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r,
                          radius2=r if r2 is None else r2, depth=h, calc_uvs=True)
    if scale:
        bmesh.ops.scale(bm, vec=Vector(scale), verts=bm.verts[:])
    if bevel > 0:
        _bevel(bm, bevel, segs, _sharp_edges(bm, 40))
    return _emit(bm, mat, mtx(loc, rot))


def sphere(r, loc=(0, 0, 0), rot=(0, 0, 0), mat="DF_Primary", seg=24, rings=12, scale=None):
    bm = _new_bm()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r, calc_uvs=True)
    if scale:
        bmesh.ops.scale(bm, vec=Vector(scale), verts=bm.verts[:])
    return _emit(bm, mat, mtx(loc, rot))


def lathe(profile, seg=32, loc=(0, 0, 0), rot=(0, 0, 0), mat="DF_Primary", a0=0.0, a1=TAU,
          closed=False, cap_bottom=False, cap_top=False, scale=None, bevel=0.0):
    """Revolve a profile [(r, z), ...] (bottom to top, outside on the right) around Z.
    closed=True treats the profile as a closed loop (CCW in the r-z plane)."""
    bm = _new_bm()
    uvl = bm.loops.layers.uv.active
    full = abs(a1 - a0) >= TAU - 1e-6
    nr = seg if full else seg + 1
    grid = []
    for i in range(nr):
        a = a0 + (a1 - a0) * i / seg
        ca, sa = math.cos(a), math.sin(a)
        grid.append([bm.verts.new((r * ca, r * sa, z)) for (r, z) in profile])
    n = len(profile)
    jmax = n if closed else n - 1
    for i in range(seg):
        i2 = (i + 1) % nr
        for j in range(jmax):
            j2 = (j + 1) % n
            vs = [grid[i][j], grid[i2][j], grid[i2][j2], grid[i][j2]]
            uniq = []
            for v in vs:
                if v not in uniq and all((v.co - u.co).length > 1e-7 for u in uniq):
                    uniq.append(v)
            if len(uniq) < 3:
                continue
            try:
                f = bm.faces.new(uniq)
            except ValueError:
                continue
            uvs = [(i / seg, j / max(1, jmax)), ((i + 1) / seg, j / max(1, jmax)),
                   ((i + 1) / seg, (j + 1) / max(1, jmax)), (i / seg, (j + 1) / max(1, jmax))]
            for k, lp in enumerate(f.loops):
                lp[uvl].uv = uvs[min(k, 3)]

    def cap(ring_verts, want_dir):
        try:
            f = bm.faces.new(ring_verts)
        except ValueError:
            return
        f.normal_update()
        if f.normal.dot(Vector(want_dir)) < 0:
            f.normal_flip()

    if full:
        if cap_bottom and profile[0][0] > 1e-6:
            cap([grid[i][0] for i in range(nr)], (0, 0, -1))
        if cap_top and profile[-1][0] > 1e-6:
            cap([grid[i][n - 1] for i in range(nr)], (0, 0, 1))
    elif closed:
        for ring, d in ((grid[0], (math.sin(a0), -math.cos(a0), 0)), (grid[-1], (-math.sin(a1), math.cos(a1), 0))):
            cap(list(ring), d)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6)
    if closed:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if scale:
        bmesh.ops.scale(bm, vec=Vector(scale), verts=bm.verts[:])
    if bevel > 0:
        _bevel(bm, bevel, 1, _sharp_edges(bm, 50))
    return _emit(bm, mat, mtx(loc, rot))


def torus(R, r, loc=(0, 0, 0), rot=(0, 0, 0), mat="DF_Metal", seg=32, seg2=10, a0=0.0, a1=TAU):
    prof = [(R + r * math.cos(t), r * math.sin(t)) for t in (TAU * k / seg2 for k in range(seg2))]
    return lathe(prof, seg=seg, loc=loc, rot=rot, mat=mat, closed=True, a0=a0, a1=a1)


def shell(r_in, r_out, z0, z1, a0, a1, seg=12, loc=(0, 0, 0), rot=(0, 0, 0), mat="DF_Panel", taper=0.0):
    """A curved plate on a cylinder: radial thickness r_out-r_in between z0..z1 and angles a0..a1."""
    prof = [(r_in, z0), (r_out, z0), (r_out - taper, z1), (r_in - taper, z1)]
    return lathe(prof, seg=seg, loc=loc, rot=rot, mat=mat, closed=True, a0=a0, a1=a1)


def prism(points, depth, plane="XZ", loc=(0, 0, 0), rot=(0, 0, 0), mat="DF_Primary", bevel=0.0, segs=1):
    """Extrude a 2D polygon. plane XZ: points are (x, z), extruded along Y; YZ: (y, z) along X;
    XY: (x, y) along Z."""
    bm = _new_bm()
    uvl = bm.loops.layers.uv.active

    def P(u, v, w):
        if plane == "XZ":
            return (u, w, v)
        if plane == "YZ":
            return (w, u, v)
        return (u, v, w)

    a = [bm.verts.new(P(u, v, -depth / 2)) for (u, v) in points]
    b = [bm.verts.new(P(u, v, depth / 2)) for (u, v) in points]
    n = len(points)
    faces = [bm.faces.new(a), bm.faces.new(list(reversed(b)))]
    for k in range(n):
        k2 = (k + 1) % n
        faces.append(bm.faces.new([a[k], a[k2], b[k2], b[k]]))
    for f in bm.faces:
        for lp in f.loops:
            c = lp.vert.co
            lp[uvl].uv = (c.x + c.y, c.z)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if bevel > 0:
        _bevel(bm, bevel, segs)
    return _emit(bm, mat, mtx(loc, rot))


def tube(p1, p2, r, mat="DF_Metal", seg=12, r2=None):
    p1, p2 = Vector(p1), Vector(p2)
    d = p2 - p1
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    bm = _new_bm()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r,
                          radius2=r if r2 is None else r2, depth=d.length, calc_uvs=True)
    M = Matrix.LocRotScale((p1 + p2) / 2, q, None)
    return _emit(bm, mat, M)


def ring_of(count, fn, a0=0.0, a1=TAU, full=True):
    """Call fn(angle, index) for count evenly spaced angles."""
    for i in range(count):
        t = i / count if full else (i / max(1, count - 1))
        fn(a0 + (a1 - a0) * t, i)


def polar(r, a, z=0.0):
    return (r * math.cos(a), r * math.sin(a), z)


# Front of the droid is -Y. Angle helpers: a=-PI/2 is dead front, +PI/2 is the back,
# 0 is the left side (+X), PI is the right side (-X).
FRONT, BACK, LEFT, RIGHT = -PI / 2, PI / 2, 0.0, PI


def vents(center, count, w, h, gap, depth=0.02, axis="x", rot=(0, 0, 0), mat="DF_Dark"):
    """A row of slats around a local center; axis = direction the row runs."""
    cx, cy, cz = center
    for i in range(count):
        o = (i - (count - 1) / 2) * gap
        if axis == "x":
            box((w, depth, h), (cx + o, cy, cz), rot, mat)
        else:
            box((depth, w, h), (cx, cy, cz + o), rot, mat)


# ------------------------------------------------------------------ assembly
def pop_join(name):
    parts = _stack.pop()
    if not _stack:
        _stack.append([])
    mats = []
    bm = bmesh.new()
    bm.loops.layers.uv.new("UVMap")
    for me, matname in parts:
        m = get_mat(matname)
        if m not in mats:
            mats.append(m)
        idx = mats.index(m)
        for p in me.polygons:
            p.material_index = idx
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    out = bpy.data.meshes.new(name)
    bm.to_mesh(out)
    bm.free()
    for m in mats:
        out.materials.append(m)
    out.shade_smooth()
    out.set_sharp_from_angle(angle=math.radians(38))
    ob = bpy.data.objects.new(name, out)
    return ob


def collection(name, clear=True):
    col = bpy.data.collections.get(name)
    if col is None:
        col = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(col)
    elif clear:
        for o in list(col.all_objects):
            data = o.data
            bpy.data.objects.remove(o, do_unlink=True)
            if data is not None and getattr(data, "users", 1) == 0:
                if isinstance(data, bpy.types.Mesh):
                    bpy.data.meshes.remove(data)
    return col


def link(ob, col, parent=None, loc=None):
    col.objects.link(ob)
    if parent is not None:
        ob.parent = parent
    if loc is not None:
        ob.location = loc
    return ob


def socket(col, parent, comp_id, sname, loc, rot=(0, 0, 0)):
    e = bpy.data.objects.new(f"{comp_id}__S_{sname}", None)
    e.empty_display_type = "ARROWS"
    e.empty_display_size = 0.08
    e.location = loc
    e.rotation_euler = rot
    link(e, col, parent)
    return e


def child(col, parent, comp_id, role, loc=(0, 0, 0)):
    """Join the current stack into a child object '<id>__<role>' at loc (local to parent)."""
    ob = pop_join(f"{comp_id}__{role}")
    link(ob, col, parent, loc)
    return ob


def finish(col, comp_id, grid_pos, props=None):
    """Join the current stack into the component root object."""
    ob = pop_join(comp_id)
    link(ob, col, None, grid_pos)
    for k, v in (props or {}).items():
        ob[k] = v
    return ob


def tri_count(objs):
    t = 0
    for o in objs:
        if o.type == "MESH":
            for p in o.data.polygons:
                t += len(p.vertices) - 2
    return t


def _deselect_everywhere():
    for sc in bpy.data.scenes:
        for vl in sc.view_layers:
            for ob in sc.objects:
                try:
                    ob.select_set(False, view_layer=vl)
                except Exception:
                    pass


def export_glb(objs, path, draco=True):
    _deselect_everywhere()
    for o in objs:
        if o.type == "MESH" and o.data.name != o.name:
            other = bpy.data.meshes.get(o.name)
            if other is not None and other != o.data:
                other.name = o.name + "_stale"
            o.data.name = o.name
    for o in objs:
        o.hide_set(False)
        o.select_set(True)
    kw = dict(filepath=path, export_format="GLB", use_selection=True, export_apply=True,
              export_yup=True, export_extras=True, export_animations=False,
              export_texcoords=True, export_normals=True, export_materials="EXPORT")
    if draco:
        kw.update(export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
                  export_draco_position_quantization=14, export_draco_normal_quantization=10,
                  export_draco_texcoord_quantization=12)
    bpy.ops.export_scene.gltf(**kw)
    _deselect_everywhere()


def purge_orphans():
    for _ in range(3):
        for m in [m for m in bpy.data.meshes if m.users == 0]:
            bpy.data.meshes.remove(m)


def tree(root):
    out = [root]
    for c in root.children:
        out += tree(c)
    return out


def save_blend_copy(path, cols):
    """Save the given collections (with everything they use) as a standalone .blend."""
    data = set()
    for c in cols:
        data.add(c)
        for o in c.all_objects:
            data.add(o)
    bpy.data.libraries.write(path, data, fake_user=True, compress=True)


def setup_preview_world():
    sc = bpy.context.scene
    w = sc.world or bpy.data.worlds.new("World")
    sc.world = w
    try:
        w.use_nodes = True
    except Exception:
        pass
    bg = next((n for n in w.node_tree.nodes if n.type == "BACKGROUND"), None)
    if bg:
        bg.inputs[0].default_value = (0.05, 0.06, 0.08, 1)
        bg.inputs[1].default_value = 1.0

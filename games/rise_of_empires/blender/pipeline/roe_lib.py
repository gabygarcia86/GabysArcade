"""
RISE OF EMPIRES Blender modeling library (forked from Droid Factory's df_lib.py).

Run inside Blender (run.py execs this file). Every model is built with bmesh from code,
so each one can be regenerated, tweaked and re-exported.

Conventions (shared with src/units/models.js):
  * Metres; one board square is 1 m. Z up. Units face -Y (glTF export makes that +Z in
    three.js). A unit's right side is -X, its left side is +X.
  * A unit file holds one empty "unit_<id>" with mesh children:
        body          everything that doesn't move on its own
        rig_weapon    the weapon arm, origin at the shoulder (swings when attacking)
        rig_shield    the shield arm, origin at the shoulder (raised when blocking)
        rig_wingL/R   wings, origin at the wing root (flap)
        rig_arm       a siege engine's throwing arm, origin at its axle
        rig_head      a mount's head and neck (bobs while moving)
    The figure stands on z = 0; the faction base is a separate model underneath.
  * Materials named ROE_* are recolored per faction by the game:
        ROE_Armor, ROE_Cloth, ROE_Trim, ROE_Leather   (and M_Skin for some factions)
    ROE_Team on the bases becomes the owner's team color. M_* materials are fixed.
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
    # recolored per faction at runtime
    "ROE_Armor": dict(color="#b9bec8", metal=0.9, rough=0.3),
    "ROE_Cloth": dict(color="#2a52a0", metal=0.0, rough=0.72),
    "ROE_Trim": dict(color="#d4af37", metal=1.0, rough=0.3),
    "ROE_Leather": dict(color="#5a3b22", metal=0.0, rough=0.66),
    "ROE_Team": dict(color="#3d8bff", metal=0.2, rough=0.35, emit="#3d8bff", strength=1.5),
    # fixed
    "M_Skin": dict(color="#e2b48e", rough=0.6),
    "M_Hair": dict(color="#4a2f1c", rough=0.8),
    "M_Steel": dict(color="#d4d8de", metal=1.0, rough=0.2),
    "M_Iron": dict(color="#5d6066", metal=0.85, rough=0.48),
    "M_Wood": dict(color="#80562f", rough=0.75),
    "M_DarkWood": dict(color="#4a2f1c", rough=0.8),
    "M_Rope": dict(color="#b39d6b", rough=0.9),
    "M_Fur": dict(color="#8b7158", rough=0.95),
    "M_Bone": dict(color="#e6dcc2", rough=0.7),
    "M_Stone": dict(color="#8d8b85", rough=0.88),
    "M_DarkStone": dict(color="#4a4a4d", rough=0.85),
    "M_Moss": dict(color="#4f7d34", rough=0.95),
    "M_Bark": dict(color="#5b4130", rough=0.95),
    "M_Leaf": dict(color="#4b8f38", rough=0.8),
    "M_Horse": dict(color="#6e4a2e", rough=0.7),
    "M_HorseWhite": dict(color="#e8e4dc", rough=0.65),
    "M_HorseDark": dict(color="#2b2321", rough=0.7),
    "M_Mane": dict(color="#2a1d16", rough=0.85),
    "M_Wolf": dict(color="#7f8189", rough=0.9),
    "M_Bear": dict(color="#5c4433", rough=0.92),
    "M_Boar": dict(color="#4d3b31", rough=0.9),
    "M_Tusk": dict(color="#efe6cf", rough=0.5),
    "M_Horn": dict(color="#3a3028", rough=0.55),
    "M_Griffin": dict(color="#d8bd84", rough=0.8),
    "M_Feather": dict(color="#f2ead8", rough=0.75),
    "M_Beak": dict(color="#e0a531", rough=0.45),
    "M_Dragon": dict(color="#a01c1c", metal=0.15, rough=0.45),
    "M_DragonBelly": dict(color="#d9a060", rough=0.6),
    "M_Membrane": dict(color="#5e1212", rough=0.6),
    "M_Troll": dict(color="#6f7f68", rough=0.85),
    "M_Ogre": dict(color="#b08a64", rough=0.8),
    "M_Bull": dict(color="#5a3a28", rough=0.85),
    "M_Black": dict(color="#151517", metal=0.3, rough=0.6),
    "M_Gold": dict(color="#d9b23c", metal=1.0, rough=0.25),
    "M_Red": dict(color="#a3161b", rough=0.6),
    "M_White": dict(color="#f2efe6", rough=0.6),
    "M_Canvas": dict(color="#d8cba8", rough=0.9),
    "M_Fire": dict(color="#ff7a1a", emit="#ff6a10", strength=6.0),
    "M_Magic": dict(color="#7fb8ff", emit="#5aa0ff", strength=5.0),
    "M_Ice": dict(color="#bfe9ff", metal=0.1, rough=0.1, emit="#8fd8ff", strength=1.5),
    "M_Holy": dict(color="#fff0b0", emit="#ffe28a", strength=5.0),
    "M_Necro": dict(color="#8fe05a", emit="#6fd13a", strength=5.0),
    "M_Ghost": dict(color="#a8dcff", rough=0.3, emit="#6ab8ff", strength=1.2),
    "M_Eye": dict(color="#ffcf4a", emit="#ffb020", strength=4.0),
    "M_Lava": dict(color="#ff5a10", emit="#ff4a00", strength=7.0),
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
def box(size, loc=(0, 0, 0), rot=(0, 0, 0), mat="ROE_Armor", bevel=0.0, segs=1):
    bm = _new_bm()
    bmesh.ops.create_cube(bm, size=1.0, calc_uvs=True)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts[:])
    _bevel(bm, bevel, segs)
    return _emit(bm, mat, mtx(loc, rot))


def cyl(r, h, loc=(0, 0, 0), rot=(0, 0, 0), mat="ROE_Armor", seg=24, r2=None, bevel=0.0, segs=1, scale=None):
    bm = _new_bm()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r,
                          radius2=r if r2 is None else r2, depth=h, calc_uvs=True)
    if scale:
        bmesh.ops.scale(bm, vec=Vector(scale), verts=bm.verts[:])
    if bevel > 0:
        _bevel(bm, bevel, segs, _sharp_edges(bm, 40))
    return _emit(bm, mat, mtx(loc, rot))


def sphere(r, loc=(0, 0, 0), rot=(0, 0, 0), mat="ROE_Armor", seg=24, rings=12, scale=None):
    bm = _new_bm()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r, calc_uvs=True)
    if scale:
        bmesh.ops.scale(bm, vec=Vector(scale), verts=bm.verts[:])
    return _emit(bm, mat, mtx(loc, rot))


def lathe(profile, seg=32, loc=(0, 0, 0), rot=(0, 0, 0), mat="ROE_Armor", a0=0.0, a1=TAU,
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


def torus(R, r, loc=(0, 0, 0), rot=(0, 0, 0), mat="M_Steel", seg=32, seg2=10, a0=0.0, a1=TAU, scale=None):
    prof = [(R + r * math.cos(t), r * math.sin(t)) for t in (TAU * k / seg2 for k in range(seg2))]
    return lathe(prof, seg=seg, loc=loc, rot=rot, mat=mat, closed=True, a0=a0, a1=a1, scale=scale)


def shell(r_in, r_out, z0, z1, a0, a1, seg=12, loc=(0, 0, 0), rot=(0, 0, 0), mat="ROE_Cloth", taper=0.0):
    """A curved plate on a cylinder: radial thickness r_out-r_in between z0..z1 and angles a0..a1."""
    prof = [(r_in, z0), (r_out, z0), (r_out - taper, z1), (r_in - taper, z1)]
    return lathe(prof, seg=seg, loc=loc, rot=rot, mat=mat, closed=True, a0=a0, a1=a1)


def prism(points, depth, plane="XZ", loc=(0, 0, 0), rot=(0, 0, 0), mat="ROE_Armor", bevel=0.0, segs=1):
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


def tube(p1, p2, r, mat="M_Steel", seg=12, r2=None):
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


# Front of a unit is -Y. Angle helpers: a=-PI/2 is dead front, +PI/2 is the back,
# 0 is the left side (+X), PI is the right side (-X).
FRONT, BACK, LEFT, RIGHT = -PI / 2, PI / 2, 0.0, PI


def vents(center, count, w, h, gap, depth=0.02, axis="x", rot=(0, 0, 0), mat="M_Black"):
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


# ------------------------------------------------------------------ RoE additions
def limb(p1, p2, r1, r2=None, mat="ROE_Armor", seg=12, caps=True):
    """Tapered cylinder between two points, with ball joints at the ends when caps=True."""
    tube(p1, p2, r1, mat=mat, seg=seg, r2=r1 if r2 is None else r2)
    if caps:
        sphere(r1, loc=p1, mat=mat, seg=seg, rings=max(6, seg // 2))
        sphere(r1 if r2 is None else r2, loc=p2, mat=mat, seg=seg, rings=max(6, seg // 2))


def ellipsoid(loc, radii, mat="ROE_Armor", rot=(0, 0, 0), seg=20, rings=12):
    return sphere(1.0, loc=loc, rot=rot, mat=mat, seg=seg, rings=rings, scale=radii)


def cone(r, h, loc=(0, 0, 0), rot=(0, 0, 0), mat="ROE_Armor", seg=16, r2=0.0):
    """Cone standing on its base: base at loc, tip at +h (before rotation)."""
    bm = _new_bm()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r, radius2=max(r2, 0.0001),
                          depth=h, calc_uvs=True)
    bmesh.ops.translate(bm, vec=Vector((0, 0, h / 2)), verts=bm.verts[:])
    return _emit(bm, mat, mtx(loc, rot))


def flat(points, depth, loc=(0, 0, 0), rot=(0, 0, 0), mat="M_Steel", bevel=0.0):
    """A flat shape in the local XZ plane (points (x, z)), extruded along Y (thin by default)."""
    return prism(points, depth, plane="XZ", loc=loc, rot=rot, mat=mat, bevel=bevel)


def aim_rot(d):
    """Euler rotation that turns +Z toward direction d."""
    q = Vector((0, 0, 1)).rotation_difference(Vector(d).normalized())
    return q.to_euler()


def along(p, d, t):
    return tuple(p[i] + d[i] * t for i in range(3))


def unit_vec(a, b):
    v = Vector(b) - Vector(a)
    return tuple(v.normalized())


def pop_group(name, pivot=(0, 0, 0)):
    """Join the current stack into an object whose origin is at pivot."""
    ob = pop_join(name)
    me = ob.data
    pv = Vector(pivot)
    for v in me.vertices:
        v.co -= pv
    ob.location = pv
    return ob

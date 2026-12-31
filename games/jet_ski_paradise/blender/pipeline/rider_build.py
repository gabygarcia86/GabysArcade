# Step 2 of the rider build: turns a posed MakeHuman body into the rider parts the game mixes and matches.
#   body regions (only the skin that can show), tops, bottoms, vests, gloves, shoes, eyes, brows, lashes, hair
# Two sets of coordinates are kept for each point: A (standing, arms spread: used for straight hems, UVs and
# patterns) and P (riding pose: what is exported).
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
import rider_body as rb

BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR',
         'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']
PARENT = dict(spine='hips', chest='spine', neck='chest', head='neck', armL='chest', foreL='armL', handL='foreL',
              armR='chest', foreR='armR', handR='foreR', thighL='hips', shinL='thighL', footL='shinL',
              thighR='hips', shinR='thighR', footR='shinR')
HEADOF = dict(hips='pelvis', spine='spine_01', chest='spine_03', neck='neck_01', head='head',
              armL='upperarm_l', foreL='lowerarm_l', handL='hand_l', armR='upperarm_r', foreR='lowerarm_r', handR='hand_r',
              thighL='thigh_l', shinL='calf_l', footL='foot_l', thighR='thigh_r', shinR='calf_r', footR='foot_r')
EXPR = ['smile', 'grin', 'brows_down', 'brows_up', 'squint', 'mouth_wide']


def bone_of(n):
    s = 'L' if n.endswith('_l') else 'R'
    b = n[:-2]
    if n in ('pelvis',): return 'hips'
    if n in ('spine_01', 'spine_02'): return 'spine'
    if n == 'spine_03' or b == 'clavicle': return 'chest'
    if n == 'neck_01': return 'neck'
    if n == 'head' or 'eye' in n.lower() and 'joint' not in n and 'helper' not in n: return 'head'
    if b == 'upperarm': return 'arm' + s
    if b == 'lowerarm': return 'fore' + s
    if b in ('hand',) or b.split('_')[0] in ('index', 'middle', 'ring', 'pinky', 'thumb'): return 'hand' + s
    if b == 'thigh': return 'thigh' + s
    if b == 'calf': return 'shin' + s
    if b in ('foot', 'ball'): return 'foot' + s
    return None


def ev_mesh(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    return me


def coords(me, attr='co'):
    n = len(me.vertices)
    a = np.empty(n * 3, dtype=np.float32)
    me.vertices.foreach_get(attr, a)
    return a.reshape(n, 3)


def set_vec(me, name, arr):
    at = me.attributes.get(name) or me.attributes.new(name, 'FLOAT_VECTOR', 'POINT')
    at.data.foreach_set('vector', np.asarray(arr, dtype=np.float32).ravel())


def get_vec(me, name):
    a = np.empty(len(me.vertices) * 3, dtype=np.float32)
    me.attributes[name].data.foreach_get('vector', a)
    return a.reshape(-1, 3)


def set_co(me, arr):
    me.vertices.foreach_set('co', np.asarray(arr, dtype=np.float32).ravel())
    me.update()


def link(me, name):
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def weights(ob, me=None):
    me = me or ob.data
    names = [g.name for g in ob.vertex_groups]
    W = np.zeros((len(me.vertices), len(BONES)), dtype=np.float32)
    idx = [BONES.index(b) if b in BONES else -1 for b in (bone_of(n) if n not in BONES else n for n in names) ] if names else []
    for v in me.vertices:
        for g in v.groups:
            if g.group < len(idx) and idx[g.group] >= 0: W[v.index, idx[g.group]] += g.weight
    s = W.sum(1, keepdims=True)
    s[s == 0] = 1
    return W / s


def put_weights(ob, W):
    ob.vertex_groups.clear()
    for j, b in enumerate(BONES):
        g = ob.vertex_groups.new(name=b)
        nz = np.nonzero(W[:, j] > .004)[0]
        for i in nz: g.add([int(i)], float(W[i, j]), 'REPLACE')


def rebuild(me_src, W, name, extra):
    """A clean copy of an evaluated mesh: geometry, UVs, weights and stored vectors only."""
    me = me_src
    me.name = name
    ob = link(me, name)
    put_weights(ob, W)
    for k, v in extra.items(): set_vec(me, k, v)
    return ob


def capture(gender, m):
    body, rig = rb.make(gender, m)
    m.add_face(body, eye_bones=False)
    for o in [body] + list(rig.children):
        for md in o.modifiers:
            if md.type == 'ARMATURE': md.use_deform_preserve_volume = True
    parts = {}
    kids = [o for o in rig.children if o.type == 'MESH']
    want = {}
    for o in kids:
        n = o.name.lower()
        if o is body: want['body'] = o
        elif 'eyebrow' in n: want['brows'] = o
        elif 'eyelash' in n: want['lashes'] = o
        elif 'poly' in n: want['eyes'] = o
    def keys(o): return o.data.shape_keys.key_blocks if o.data.shape_keys else []
    def setk(name, v):
        for o in want.values():
            for kb in keys(o):
                if kb.name == name: kb.value = v
    bpy.context.view_layer.update()
    A = {k: coords(ev_mesh(o)) for k, o in want.items()}
    restJ = {b: Vector(rig.data.bones[HEADOF[b]].head_local) for b in BONES}
    rest_m = {k: rig.data.bones['foot_' + k].matrix_local.copy() for k in 'lr'}
    rb.ride_pose(rig)
    rb.grip_hands(rig)
    bpy.context.view_layer.update()
    out = {}
    for k, o in want.items():
        me = ev_mesh(o)
        if k == 'body':
            # MPFB packs the face into the right half of the UVs. Back to the layout of the MakeHuman skins:
            uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
            f = uv[:, :1] > .4985
            uv = np.where(f, (uv * [2, 1] - [1, 0]) * .284 + [.699, .341], uv * [2, 1])
            me.uv_layers[0].data.foreach_set('uv', uv.astype(np.float32).ravel())
        P = coords(me).copy()
        ex = {'A': A[k], 'P': P}
        for e in EXPR:
            setk(e, 1)
            bpy.context.view_layer.update()
            ex['E_' + e] = coords(ev_mesh(o)) - P
            setk(e, 0)
        bpy.context.view_layer.update()
        W = weights(o, me)
        out[k] = rebuild(me, W, gender + '_src_' + k, ex)
    joints = {b: Vector(rig.pose.bones[HEADOF[b]].head) for b in BONES}
    joints['hips'] = (joints['thighL'] + joints['thighR']) / 2
    tips = {'hand' + s: Vector(rig.pose.bones['middle_01_' + s.lower()].head) for s in 'LR'}
    tips.update({'foot' + s: Vector(rig.pose.bones['ball_' + s.lower()].head) for s in 'LR'})
    footM = {s: rig.pose.bones['foot_' + s.lower()].matrix @ rest_m[s.lower()].inverted() for s in 'LR'}
    headM = rig.pose.bones['head'].matrix @ rig.data.bones['head'].matrix_local.inverted()
    mats = {k: [mt.name for mt in o.data.materials if mt] for k, o in want.items()}
    for o in kids: o.hide_render = True; o.hide_viewport = True
    rig.hide_viewport = True
    return dict(src=out, joints=joints, restJ=restJ, tips=tips, footM=footM, headM=headM, rig=rig, body=body, kids=kids, mats=mats)


# ---------------------------------------------------------------- mesh helpers
def dup(ob, name):
    o = ob.copy()
    o.data = ob.data.copy()
    o.name = name
    o.data.name = name
    bpy.context.scene.collection.objects.link(o)
    o.hide_render = False
    o.hide_viewport = False
    return o


def apply_mod(ob, mtype, **kw):
    md = ob.modifiers.new('m', mtype)
    for k, v in kw.items(): setattr(md, k, v)
    me = ev_mesh(ob)
    old = ob.data
    ob.modifiers.clear()
    ob.data = me
    bpy.data.meshes.remove(old)
    return ob


def keep_faces(ob, mask):
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not mask[f.index]], context='FACES')
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context='VERTS')
    bm.to_mesh(ob.data); bm.free(); ob.data.update()


def face_mean(ob, val):
    me = ob.data
    tot = np.empty(len(me.polygons), dtype=np.int32); me.polygons.foreach_get('loop_total', tot)
    vi = np.empty(len(me.loops), dtype=np.int32); me.loops.foreach_get('vertex_index', vi)
    fi = np.repeat(np.arange(len(tot)), tot)
    s = np.zeros((len(tot),) + val.shape[1:])
    np.add.at(s, fi, val[vi])
    return s / tot.reshape((-1,) + (1,) * (val.ndim - 1))


def group_w(W, names): return W[:, [BONES.index(n) for n in names]].sum(1)


def cut(ob, planes, wfn=None):
    """Cut along planes while the mesh is in A coordinates. Each plane: (point, normal, which) removes the side
    the normal points to; `which` picks the faces it applies to ('L' arm, 'R' arm, 'body', 'legL', 'legR', 'all')."""
    for pt, no, which in planes:
        W = weights(ob)
        fw = {'L': face_mean(ob, group_w(W, ['armL', 'foreL', 'handL'])), 'R': face_mean(ob, group_w(W, ['armR', 'foreR', 'handR'])),
              'legL': face_mean(ob, group_w(W, ['thighL', 'shinL', 'footL'])), 'legR': face_mean(ob, group_w(W, ['thighR', 'shinR', 'footR']))}
        cen = face_mean(ob, coords(ob.data))
        if callable(which): sel = which(cen) & (fw['L'] < .5) & (fw['R'] < .5)
        elif which == 'all': sel = np.ones(len(cen), bool)
        elif which == 'body': sel = (fw['L'] < .5) & (fw['R'] < .5)
        elif which in ('legL', 'legR'): sel = (cen[:, 0] > 0) == (which == 'legL'); sel &= (fw['L'] < .5) & (fw['R'] < .5)
        else: sel = fw[which] >= .5
        bm = bmesh.new(); bm.from_mesh(ob.data); bm.faces.ensure_lookup_table()
        fs = [f for f in bm.faces if sel[f.index]]
        geom = set(fs)
        for f in fs: geom.update(f.edges); geom.update(f.verts)
        r = bmesh.ops.bisect_plane(bm, geom=list(geom), plane_co=pt, plane_no=no, clear_outer=False, dist=.0004)
        n = Vector(no).normalized(); p = Vector(pt)
        inside = {f for f in r['geom'] if isinstance(f, bmesh.types.BMFace) and f.is_valid} | {f for f in fs if f.is_valid}
        dead = [f for f in inside if (f.calc_center_median() - p).dot(n) > 0]
        bmesh.ops.delete(bm, geom=dead, context='FACES')
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        bm.to_mesh(ob.data); bm.free(); ob.data.update()


def cut_field(ob, fn):
    """Cuts along a curved line: keeps the points where fn(A) > 0 and splits the faces the line runs through."""
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.verts.ensure_lookup_table()
    f = fn(np.array([v.co for v in bm.verts]))
    f = np.where(np.abs(f) < 3e-4, 3e-4, f)
    val = {v: f[i] for i, v in enumerate(bm.verts)}
    new = set()
    for e in list(bm.edges):
        a, b = e.verts
        if a in new or b in new: continue
        if val[a] * val[b] < 0:
            t = val[a] / (val[a] - val[b])
            _, nv = bmesh.utils.edge_split(e, a, t)
            new.add(nv); val[nv] = 0.0
    for fc in list(bm.faces):
        on = [v for v in fc.verts if v in new]
        if len(on) == 2 and not any(set(e.verts) == set(on) for e in fc.edges):
            bmesh.utils.face_split(fc, on[0], on[1])
    dead = [fc for fc in bm.faces if sum(val[v] for v in fc.verts) < 0]
    bmesh.ops.delete(bm, geom=dead, context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(ob.data); bm.free(); ob.data.update()


def biggest_islands(ob, n=1):
    bm = bmesh.new(); bm.from_mesh(ob.data)
    seen = set(); isl = []
    for f in bm.faces:
        if f in seen: continue
        st = [f]; seen.add(f); g = []
        while st:
            x = st.pop(); g.append(x)
            for e in x.edges:
                for y in e.link_faces:
                    if y not in seen: seen.add(y); st.append(y)
        isl.append(g)
    isl.sort(key=len, reverse=True)
    bmesh.ops.delete(bm, geom=[f for g in isl[n:] for f in g], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(ob.data); bm.free(); ob.data.update()


def adjacency(ob):
    me = ob.data
    e = np.empty(len(me.edges) * 2, dtype=np.int32); me.edges.foreach_get('vertices', e)
    return e.reshape(-1, 2)


def boundary(ob):
    bm = bmesh.new(); bm.from_mesh(ob.data)
    b = np.zeros(len(bm.verts), bool)
    for e in bm.edges:
        if e.is_boundary: b[e.verts[0].index] = b[e.verts[1].index] = True
    bm.free()
    return b


def lap(co, edges, it, lam=.5, fix=None):
    n = len(co)
    deg = np.bincount(edges.ravel(), minlength=n).astype(np.float32); deg[deg == 0] = 1
    for _ in range(it):
        s = np.zeros_like(co)
        np.add.at(s, edges[:, 0], co[edges[:, 1]]); np.add.at(s, edges[:, 1], co[edges[:, 0]])
        d = s / deg[:, None] - co
        if fix is not None: d = d * fix[:, None]
        co = co + d * lam
    return co


def smooth_boundary(ob, co, it=12):
    """Evens out the hems along their own edge loops."""
    bm = bmesh.new(); bm.from_mesh(ob.data)
    ed = np.array([[v.index for v in e.verts] for e in bm.edges if e.is_boundary], dtype=np.int32)
    bm.free()
    if not len(ed): return co
    b = np.zeros(len(co), np.float32); b[ed.ravel()] = 1
    for _ in range(it): co = lap(co, ed, 1, .5, b)
    return co


def normals(ob):
    ob.data.update()
    return coords(ob.data, 'normal')


def bvh(ob):
    me = ob.data
    return BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices for p in me.polygons])


def push_out(co, tree, dist, mask=None):
    """Moves points that are inside the body, or closer than dist to it, back outside."""
    out = co.copy()
    d = np.broadcast_to(dist, (len(co),))
    for i in range(len(co)):
        if mask is not None and not mask[i]: continue
        p = Vector(co[i]); loc, no, fi, dd = tree.find_nearest(p)
        if loc is None: continue
        s = (p - loc).dot(no)
        if s < d[i]:
            q = loc + no * float(d[i]) if s < 0 or dd < 1e-5 else loc + (p - loc).normalized() * float(d[i])
            out[i] = q
    return out


def rim(ob, depth, name_attrs=('A',)):
    """Folds every open edge inward so that the cloth has a thickness."""
    n = normals(ob)
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.verts.ensure_lookup_table()
    nn = [Vector(x) for x in n]
    be = [e for e in bm.edges if e.is_boundary]
    r = bmesh.ops.extrude_edge_only(bm, edges=be)
    new = [v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)]
    for v in new:
        # The extruded vertex sits exactly on its source.
        src = next((e.other_vert(v) for e in v.link_edges if (e.other_vert(v).co - v.co).length < 1e-7 and e.other_vert(v).index < len(nn) and e.other_vert(v).index >= 0), None)
        if src is not None: v.co = src.co - nn[src.index] * depth
    bm.normal_update()
    bm.to_mesh(ob.data); bm.free(); ob.data.update()


def decimate(ob, tris, protect=None):
    me = ob.data
    cur = sum(p.loop_total - 2 for p in me.polygons)
    if cur <= tris: return ob
    kw = dict(ratio=tris / cur, use_collapse_triangulate=True)
    if protect is not None:
        g = ob.vertex_groups.new(name='prot')
        for i, w in enumerate(protect): g.add([i], float(w), 'REPLACE')
        kw.update(vertex_group='prot', invert_vertex_group=True, vertex_group_factor=1.0)
    apply_mod(ob, 'DECIMATE', **kw)
    if protect is not None: ob.vertex_groups.remove(ob.vertex_groups['prot'])
    return ob


# ---------------------------------------------------------------- finishing
ZONES = {'top': (-.64, 1.28, .80, .84), 'bottom': (-.32, .64, -.02, 1.16)}


def print_uv(ob, zone):
    """UV 0: the garment laid flat, front on the left half and back on the right half. UV 1: the body's own UVs."""
    x0, w, z0, h = ZONES[zone]
    me = ob.data
    A = get_vec(me, 'A')
    bm = bmesh.new(); bm.from_mesh(me)
    la = bm.verts.layers.float_vector['A']
    old = bm.loops.layers.uv[0]
    uv = bm.loops.layers.uv.new('Print')
    for f in bm.faces:
        ps = [l.vert[la] for l in f.loops]
        n = Vector((0, 0, 0))
        for i in range(1, len(ps) - 1): n += (ps[i] - ps[0]).cross(ps[i + 1] - ps[0])
        front = n.y <= 0
        for l, p in zip(f.loops, ps):
            u = min(1, max(0, (p.x - x0) / w)) * .5
            l[uv].uv = (u if front else 1 - u, (p.z - z0) / h)
    bm.to_mesh(me); bm.free()
    keep = me.uv_layers[0].name
    body = np.empty(len(me.loops) * 2, dtype=np.float32); me.uv_layers[keep].data.foreach_get('uv', body)
    pr = np.empty(len(me.loops) * 2, dtype=np.float32); me.uv_layers['Print'].data.foreach_get('uv', pr)
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    a = me.uv_layers.new(name='UVMap'); b = me.uv_layers.new(name='UV2')
    me.uv_layers['UVMap'].data.foreach_set('uv', pr); me.uv_layers['UV2'].data.foreach_set('uv', body)


def ao_color(ob, trees, tint=None, dist=.16, rays=28, lo=.35, bias=.004):
    """Vertex colour: soft shading where things meet (measured with rays), times an optional tint."""
    me = ob.data
    co = coords(me); no = coords(me, 'normal') if False else normals(ob)
    rng = np.random.default_rng(3)
    d = rng.normal(size=(rays, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True)
    col = np.ones((len(co), 4), np.float32)
    for i in range(len(co)):
        n = no[i]; p = Vector(co[i] + n * bias); hit = 0.0; tot = 0.0
        for r in d:
            c = float(r @ n)
            q = r if c > 0 else r - 2 * c * n
            c = abs(c); tot += c
            v = Vector(q)
            for t in trees:
                h = t.ray_cast(p, v, dist)
                if h[0] is not None: hit += c * (1 - h[3] / dist); break
        a = 1 - hit / max(tot, 1e-6)
        col[i, :3] = lo + (1 - lo) * min(1, a * 1.05)
    if tint is not None: col[:, :3] *= tint
    at = me.color_attributes.get('Color') or me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    at.data.foreach_set('color', col.ravel())
    me.color_attributes.active_color = at
    me.color_attributes.render_color_index = me.color_attributes.active_color_index


def shade(ob):
    for p in ob.data.polygons: p.use_smooth = True


def mat(name, color=(.8, .8, .8, 1), rough=.6):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name)
    try: m.use_nodes = True
    except Exception: pass
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = color
    b.inputs['Roughness'].default_value = rough
    return m


def one_mat(ob, name, color, rough=.6):
    ob.data.materials.clear()
    ob.data.materials.append(mat(name, color, rough))
    ob.data.polygons.foreach_set('material_index', np.zeros(len(ob.data.polygons), np.int32))

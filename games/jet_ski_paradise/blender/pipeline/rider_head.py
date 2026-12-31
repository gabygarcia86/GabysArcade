# Step 4 of the rider build: hair, headgear and eyewear. Everything here moves with the head bone, except long hair,
# whose ends follow the neck and back.
import bpy, bmesh, math, os
import numpy as np
from mathutils import Vector, Matrix, noise
from rider_build import *
from rider_clothes import smoothstep, to_P

HEAD = BONES.index('head')


def head_only(ob):
    W = np.zeros((len(ob.data.vertices), len(BONES)), np.float32); W[:, HEAD] = 1; put_weights(ob, W)


def head_frame(C):
    """The skull measured in riding-pose coordinates: centre, half sizes."""
    src = C['src']['body']; W = weights(src); P = get_vec(src.data, 'P'); A = get_vec(src.data, 'A')
    nk = C['restJ']['neck'].z
    m = (W[:, HEAD] > .7) & (A[:, 2] > nk + .02)
    p = P[m]; top = p[:, 2].max()
    ears = np.abs(p[:, 0]).max()
    sk = p[p[:, 2] > top - .12]
    front, back = sk[:, 1].min(), sk[:, 1].max(); half = np.abs(sk[:, 0]).max()
    e = coords(C['out']['eyes'].data); eye = e.mean(0); eyex = np.abs(e[:, 0]).mean()
    ey = e[:, 1].min()
    nose = p[np.argmin(p[:, 1])]
    chin = p[(p[:, 1] < front + .05)][:, 2].min()
    return dict(top=top, front=front, back=back, half=half, ears=ears, eye=eye, eyex=eyex, eyef=ey, nose=nose, chin=chin,
                c=np.array([0, (front + back) / 2, top - .105]))


def wrap_head(C):
    """Rotation of the head from standing to riding pose, for assets that are placed in the standing pose."""
    return C['headM']


def add_hair(C, m, style, asset, tris):
    """A CC0 MakeHuman hair style, fitted by MPFB to this head and moved into the riding pose."""
    opt = rb.LOOK[C['gender']]
    before = set(bpy.data.objects)
    b2 = m.human(C['gender'], quality='game', cc0=True, hair=asset, outfit=[], **opt)
    new = [o for o in bpy.data.objects if o not in before]
    h = next(o for o in new if o.type == 'MESH' and '.hair_' in o.name)
    for md in list(h.modifiers):
        if md.type == 'ARMATURE': h.modifiers.remove(md)
    me = ev_mesh(h)
    M = C['headM'] @ h.matrix_world
    co = coords(me); co = co @ np.array(M.to_3x3()).T + np.array(M.translation)
    img = next((n.image for mt in h.data.materials for n in mt.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and 'diffuse' in n.image.name), None)
    path = bpy.path.abspath(img.filepath) if img else ''
    ob = link(me, 'hair_' + style); ob.vertex_groups.clear(); set_co(me, co)
    for a in list(me.attributes):
        if a.name.startswith('E_'): me.attributes.remove(a)
    for o in new: bpy.data.objects.remove(o)
    set_vec(me, 'A', co); head_only(ob)
    return ob, path


def finish_hair(C, ob, tris, lo=.4):
    decimate(ob, tris); shade(ob)
    co = coords(ob.data); F = C['hf']
    # Darker toward the scalp and the nape, which gives the hair depth.
    ao_color(ob, [C['tree']], None, dist=.05, lo=lo)
    one_mat(ob, 'hair', (.1, .06, .03, 1), .6)


def settle(C, ob):
    """After simplifying: lifts whatever sank into a vest back out, so no strand is cut in two."""
    co = coords(ob.data); z = C['joints']['neck'].z; ed = adjacency(ob); low = smoothstep(z + .09, z + .02, co[:, 2])
    for _ in range(3):
        out = push_out(co, C['tree'], .016 * low, low > 0)
        for v in C['vesttrees']: out = push_out(out, v, .026 * low, low > 0)
        co = co + lap(out - co, ed, 3, .5)
        for v in C['vesttrees']: co = push_out(co, v, .017, low > .5)
    set_co(ob.data, co); shade(ob)


def drape(C, ob, trim=False):
    """Keeps long hair off the back and shoulders, over a life vest, and lets its ends follow the body."""
    co = coords(ob.data); J = C['joints']
    if trim:  # shoulder-blade length: shorten the fall below the neck
        z = J['neck'].z - .02; d = np.minimum(co[:, 2] - z, 0); co[:, 2] -= d * .45; set_co(ob.data, co)
    vest = C['vesttree']
    out = push_out(co, C['tree'], .012, co[:, 2] < J['head'].z + .02)
    for _ in range(3): out = push_out(out, vest, .008, out[:, 2] < J['neck'].z + .06)
    ed = adjacency(ob); mv = np.linalg.norm(out - co, axis=1)[:, None]
    out = co + lap(out - co, ed, 4, .5)
    set_co(ob.data, out)
    t = smoothstep(J['neck'].z + .05, J['neck'].z - .12, out[:, 2])
    W = np.zeros((len(out), len(BONES)), np.float32)
    W[:, HEAD] = 1 - t; W[:, BONES.index('neck')] = t * (1 - t) * .8; W[:, BONES.index('chest')] = t - t * (1 - t) * .8
    put_weights(ob, W)


def scalp_shell(C, name, lift, zcut, noise_amp=0):
    """A layer over the scalp: the base for the styles modelled here."""
    ob = dup(C['src']['body'], name)
    ob.data.uv_layers.remove(ob.data.uv_layers['WASD_Expression_Folds'])
    to_P(ob); F = C['hf']; co = coords(ob.data)
    cen = face_mean(ob, co); d = cen - F['c']
    # Hairline: high on the forehead, down behind the ears.
    line = zcut + .055 * smoothstep(.02, -.09, d[:, 1]) - .075 * smoothstep(.02, .075, d[:, 1])
    keep_faces(ob, (d[:, 2] > line) & (np.abs(cen[:, 0]) < F['half'] + .012) & (cen[:, 2] > F['chin'] + .03))
    biggest_islands(ob); apply_mod(ob, 'SUBSURF', levels=1)
    co = coords(ob.data); b = boundary(ob); ed = adjacency(ob)
    co = lap(smooth_boundary(ob, co, 8), ed, 6, .5, (~b).astype(np.float32)); set_co(ob.data, co)
    n = normals(ob); inner = np.where(b, .15, 1.0)
    set_co(ob.data, co + n * (lift * inner)[:, None])
    set_vec(ob.data, 'A', coords(ob.data)); head_only(ob)
    return ob


def tufts(C, base, name, specs, tex_v=(0, 1)):
    """Curved, tapered locks of hair. specs: list of (root, normal, direction, length, width, bend)."""
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); la = bm.verts.layers.float_vector.new('A')
    rng = np.random.default_rng(5)
    for root, nrm, dr, ln, wd, bend in specs:
        root, nrm, dr = Vector(root), Vector(nrm).normalized(), Vector(dr).normalized()
        side = dr.cross(nrm)
        if side.length < .1: side = dr.cross(Vector((1, 0, 0)))
        side.normalize(); up = side.cross(dr).normalized()
        rings = []; seg = 4; u0 = rng.random() * .7
        for i in range(seg + 1):
            t = i / seg; c = root + dr * ln * t + up * bend * ln * t * t * 1.0 - dr * .012
            r = wd * (1 - t ** 1.6) + .0006
            ring = []
            for k in range(5):
                a = k / 5 * 2 * math.pi
                v = bm.verts.new(c + side * math.cos(a) * r + up * math.sin(a) * r * .6); v[la] = v.co
                ring.append(v)
            rings.append(ring)
        for i in range(seg):
            for k in range(5):
                f = bm.faces.new((rings[i][k], rings[i][(k + 1) % 5], rings[i + 1][(k + 1) % 5], rings[i + 1][k]))
                for l, (kk, ii) in zip(f.loops, ((k, i), (k + 1, i), (k + 1, i + 1), (k, i + 1))): l[uvl].uv = (u0 + kk * .02, ii / seg)
    bm.normal_update(); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = link(me, name); head_only(ob)
    bmesh_fix(ob); return ob


def curls(C, name, specs):
    """Corkscrew curls: short coiled tubes. specs: list of (root, axis, length, coil radius, strand radius, turns, phase)."""
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); la = bm.verts.layers.float_vector.new('A')
    rng = np.random.default_rng(8)
    for root, ax, ln, cr, sr, turns, ph in specs:
        ax = Vector(ax).normalized(); x = ax.orthogonal().normalized(); y = ax.cross(x); root = Vector(root); u0 = rng.random() * .7
        N = max(6, int(round(turns * 5))); rings = []
        for i in range(N + 1):
            t = i / N; a = ph + t * turns * 2 * math.pi; e = min(1, t * 5) * (1 - .3 * t)
            rd = x * math.cos(a) + y * math.sin(a); c = root + ax * (ln * t) + rd * (cr * e)
            q = sr * (1 - max(0, t - .72) / .28 * .75); ring = []
            for k in range(3):
                b = k / 3 * 2 * math.pi; v = bm.verts.new(c + rd * math.cos(b) * q + ax * math.sin(b) * q * 1.25); v[la] = v.co; ring.append(v)
            rings.append(ring)
        for i in range(N):
            for k in range(3):
                f = bm.faces.new((rings[i][k], rings[i][(k + 1) % 3], rings[i + 1][(k + 1) % 3], rings[i + 1][k]))
                for l, (kk, ii) in zip(f.loops, ((k, i), (k + 1, i), (k + 1, i + 1), (k, i + 1))): l[uvl].uv = (u0 + kk * .025, .25 + .75 * ii / N)
    bm.normal_update(); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = link(me, name); head_only(ob); bmesh_fix(ob); return ob


def bmesh_fix(ob):
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free()


def plain_uv(ob, scale=6.0):
    """UVs that run front to back over the head, so the strand texture follows the hair."""
    me = ob.data
    while len(me.uv_layers) > 1: me.uv_layers.remove(me.uv_layers[1])
    if not me.uv_layers: me.uv_layers.new(name='UVMap')
    me.uv_layers[0].name = 'UVMap'
    return ob


def sample_scalp(C, ob, n, test, seed=2, mind=.011):
    co = coords(ob.data); no = normals(ob); idx = np.nonzero(test(co - C['hf']['c']))[0]
    rng = np.random.default_rng(seed); pick = []
    rng.shuffle(idx)
    for i in idx:
        if all(np.linalg.norm(co[i] - co[j]) > mind for j in pick): pick.append(i)
        if len(pick) >= n: break
    return [(co[i], no[i]) for i in pick], rng


def hairs(C, m, out, tex):
    F = C['hf']; g = C['gender']
    def lib(style, asset, tris, long=False):
        ob, path = add_hair(C, m, style, asset, tris)
        if long: drape(C, ob, style == 'long')
        tex[style] = path; finish_hair(C, ob, tris)
        if long: settle(C, ob)
        out['hair_' + style] = ob
    lib('short', 'short01' if g == 'male' else 'bob02', 2600)
    lib('ponytail', 'ponytail01', 3000, True)
    lib('long', 'long01', 3000, True)

    # Spiky: a tight base with locks swept up.
    base = scalp_shell(C, 'hair_spiky', .007, .006)
    pts, rng = sample_scalp(C, base, 105, lambda d: d[:, 2] > .02)
    sp = []
    for p, n in pts:
        d = p - F['c']; dirn = n * .8 + np.array([rng.normal() * .18, -.25 + rng.normal() * .15, .75])
        sp.append((p, n, dirn, .026 + .022 * smoothstep(.05, .1, d[2]) + rng.random() * .012, .0115, .15 + rng.random() * .3))
    lk = tufts(C, base, 'locks', sp); decimate(base, 700)
    for x in (base, lk): plain_uv(x); shade(x); ao_color(x, [C['tree']], None, dist=.04, lo=.4); one_mat(x, 'hair', (.1, .06, .03, 1), .6)
    out['hair_spiky'] = join_(base, lk); out['hair_spiky'].name = 'hair_spiky'

    # Curly: a rounded, springy crop of corkscrew curls, fuller on top than at the sides.
    base = scalp_shell(C, 'hair_curly', .012, .002)
    pts, rng = sample_scalp(C, base, 400, lambda d: d[:, 2] > -.2, 6, .0185)
    sp = []
    for p, n in pts:
        d = p - F['c']; top = smoothstep(-.02, .08, d[2]); j = rng.normal(size=3) * .38
        sp.append((p - n * .008, n + j + np.array([0, 0, -.25 + .3 * top]), .015 + .014 * top + rng.random() * .008, .0088 + rng.random() * .003, .0058, 1.3 + rng.random() * .5, rng.random() * 6.3))
    lk = curls(C, 'locks', sp); decimate(base, 500)
    for x in (base, lk): plain_uv(x); shade(x); ao_color(x, [C['tree']], None, dist=.035, lo=.32); one_mat(x, 'hair', (.1, .06, .03, 1), .6)
    out['hair_curly'] = join_(base, lk); out['hair_curly'].name = 'hair_curly'

    # Mohawk: a crest from the forehead to the nape. The sides are shaved (painted on the skin).
    base = scalp_shell(C, 'hair_mohawk', .004, .045)
    cen = face_mean(base, coords(base.data)); keep_faces(base, np.abs(cen[:, 0]) < .02)
    pts, rng = sample_scalp(C, base, 90, lambda d: np.abs(d[:, 0]) < .02, 4)
    sp = []
    for p, n in pts:
        d = p - F['c']; lean = np.array([-p[0] * 9, -.18 + rng.normal() * .1, .25])
        sp.append((p, n, n + lean, .062 + .02 * smoothstep(.07, .1, d[2]) + rng.random() * .012, .0105, .05 + rng.random() * .2))
    lk = tufts(C, base, 'locks', sp)
    for x in (base, lk): plain_uv(x); shade(x); ao_color(x, [C['tree']], None, dist=.04, lo=.45); one_mat(x, 'hair', (.1, .06, .03, 1), .6)
    out['hair_mohawk'] = join_(base, lk); out['hair_mohawk'].name = 'hair_mohawk'

    # Bun: the ponytail without its tail, tied up into a knot.
    ob, path = add_hair(C, m, 'bun', 'ponytail01', 0); tex['bun'] = path
    co = coords(ob.data); d = co - F['c']
    far = np.array([C['tree'].find_nearest(Vector(p))[3] for p in co]); cen = face_mean(ob, d); fd = face_mean(ob, far)
    keep_faces(ob, ~((cen[:, 1] > .03) & (fd > .021) & (cen[:, 2] < .075)) & ~(cen[:, 2] < -.13))
    finish_hair(C, ob, 1700)
    kn = bun(C); out['hair_bun'] = join_(ob, kn); out['hair_bun'].name = 'hair_bun'


def join_(a, b):
    from rider_clothes import join
    return join([a, b])


def bun(C):
    F = C['hf']; c = Vector(F['c']) + Vector((0, .098, .075)); ax = Vector((0, .75, .66)).normalized()
    x = Vector((1, 0, 0)); y = ax.cross(x)
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); la = bm.verts.layers.float_vector.new('A')
    # Three strands wound into a spiral.
    for s in range(3):
        rings = []; N = 40
        for i in range(N + 1):
            t = i / N; a = t * 2 * math.pi * 1.45 + s * 2.094; R = .034 * (1 - t) ** .75 + .004; h = .038 * math.sin(t * math.pi / 2) - .008
            p = c + (x * math.cos(a) + y * math.sin(a)) * R + ax * h
            r = .0165 * (1 - .35 * t); rd = (x * math.cos(a) + y * math.sin(a)); ring = []
            for k in range(8):
                b = k / 8 * 2 * math.pi; v = bm.verts.new(p + rd * math.cos(b) * r + ax * math.sin(b) * r); v[la] = v.co; ring.append(v)
            rings.append(ring)
        for i in range(N):
            for k in range(8):
                f = bm.faces.new((rings[i][k], rings[i][(k + 1) % 8], rings[i + 1][(k + 1) % 8], rings[i + 1][k]))
                for l, (kk, ii) in zip(f.loops, ((k, i), (k + 1, i), (k + 1, i + 1), (k, i + 1))): l[uvl].uv = (.2 + kk * .04, ii / N * .9)
    me = bpy.data.meshes.new('bun'); bm.to_mesh(me); bm.free(); ob = link(me, 'bun'); bmesh_fix(ob); head_only(ob)
    decimate(ob, 1100); shade(ob); ao_color(ob, [bvh(ob)], None, dist=.03, lo=.4); one_mat(ob, 'hair', (.1, .06, .03, 1), .6)
    return ob


# ---------------------------------------------------------------- headgear
def shell(C, name, radius, keep, thick, mat_name, color, rough, nu=72, nv=44, tris=2200, tintfn=None, bevel=.0022):
    """A hard shell around the head. radius(dir) gives the distance from the head centre, keep(dir) > 0 the solid part."""
    c = C['hf']['c']; bm = bmesh.new(); la = bm.verts.layers.float_vector.new('A')
    grid = []
    for j in range(nv + 1):
        ph = -math.pi * .5 + math.pi * j / nv; row = []
        for i in range(nu):
            th = 2 * math.pi * i / nu; d = Vector((math.cos(ph) * math.sin(th), -math.cos(ph) * math.cos(th), math.sin(ph)))
            v = bm.verts.new(d); row.append(v)
        grid.append(row)
    for j in range(nv):
        for i in range(nu): bm.faces.new((grid[j][i], grid[j][(i + 1) % nu], grid[j + 1][(i + 1) % nu], grid[j + 1][i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); ob = link(me, name); bmesh_fix(ob)
    cut_field(ob, lambda D: keep(D / np.linalg.norm(D, axis=1, keepdims=True)))
    biggest_islands(ob)
    D = coords(ob.data); D = D / np.linalg.norm(D, axis=1, keepdims=True); D = smooth_boundary(ob, D, 6)
    D = D / np.linalg.norm(D, axis=1, keepdims=True)
    r = radius(D); set_co(ob.data, c + D * r[:, None]); set_vec(ob.data, 'A', D)
    ob.data.update()
    if (np.einsum('ij,ij->i', normals(ob), D)).mean() < 0:
        bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.reverse_faces(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free()
    apply_mod(ob, 'SOLIDIFY', thickness=thick, offset=-1, use_rim=True)
    if bevel: apply_mod(ob, 'BEVEL', width=bevel, segments=2, limit_method='ANGLE', angle_limit=math.radians(50))
    # UV: around the head and up, for the painted pattern.
    A = get_vec(ob.data, 'A')
    uv = ob.data.uv_layers.new(name='UVMap'); vi = np.empty(len(ob.data.loops), np.int32); ob.data.loops.foreach_get('vertex_index', vi)
    q = coords(ob.data) - c; q /= np.linalg.norm(q, axis=1, keepdims=True)
    u = np.stack([q[:, 0] * .5 + .5, np.arcsin(np.clip(q[:, 2], -1, 1)) / np.pi + .5], 1)
    top = np.stack([q[:, 0] * .5 + .5, -q[:, 1] * .25 + (q[:, 2] > 0) * .25 + .25], 1)
    uv.data.foreach_set('uv', top[vi].astype(np.float32).ravel())
    decimate(ob, tris); shade(ob); head_only(ob)
    ao_color(ob, [bvh(ob)], tintfn(ob) if tintfn else None, dist=.04, lo=.45)
    one_mat(ob, mat_name, color, rough)
    return ob


def gear(C, out):
    F = C['hf']; c = F['c']
    hx, hy = F['half'], (F['back'] - F['front']) / 2; hz = F['top'] - c[2]
    def ell(D, a, b, z, p=2.0, zl=None):
        zz = np.where(D[:, 2] < 0, zl or z, z)
        return (np.abs(D[:, 0] / a) ** p + np.abs(D[:, 1] / b) ** p + np.abs(D[:, 2] / zz) ** p) ** (-1 / p)
    az = lambda D: np.degrees(np.arctan2(np.abs(D[:, 0]), -D[:, 1])); el = lambda D: np.degrees(np.arcsin(np.clip(D[:, 2], -1, 1)))
    white, dark = (.85, .85, .85, 1), (.02, .02, .025, 1)

    # Baseball cap: soft crown, curved peak, button and stitched panels.
    crown = shell(C, 'gear_cap', lambda D: ell(D, hx + .014, hy + .015, hz + .017) * (1 - .012 * np.abs(np.sin(np.arctan2(D[:, 0], -D[:, 1]) * 3)) ** .5 * 0 + 0),
                  lambda D: el(D) - (6 + 9 * np.clip((az(D) - 60) / 120, 0, 1) * -1), .0025, 'gear', white, .8, tris=1300, bevel=0)
    A = coords(crown.data) - c; an = np.arctan2(A[:, 0], -A[:, 1])
    seam = np.exp(-(np.sin(an * 3 + 0) / .1) ** 2) * (A[:, 2] > .01)
    set_co(crown.data, coords(crown.data) - normals(crown) * (seam * .0012)[:, None])
    bm = bmesh.new(); la = bm.verts.layers.float_vector.new('A'); uvl = bm.loops.layers.uv.new('UVMap'); rows = []
    fr = lambda a, r: ell(np.array([[math.sin(a), -math.cos(a), math.sin(math.radians(6))]]), hx + .015, hy + .016, hz + .018)[0]
    for i in range(17):
        a = math.radians(-62 + 124 * i / 16); s = math.sin(math.radians(6)); D = np.array([math.sin(a) , -math.cos(a), s]); D /= np.linalg.norm(D)
        p0 = c + D * ell(D[None], hx + .0135, hy + .0145, hz + .017)[0]; row = []
        ln = .078 * math.cos(a * .82) ** .8 if abs(a) < 1.9 else 0
        for j in range(6):
            t = j / 5; p = p0 + np.array([math.sin(a) * .18, -1, 0]) * ln * t
            p[2] += -.010 * t * t - .55 * (p[0]) ** 2 / .1 * (t) * .28; row.append(bm.verts.new(p))
        rows.append(row)
    for i in range(16):
        for j in range(5): bm.faces.new((rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]))
    for v in bm.verts: v[la] = v.co
    for f in bm.faces:
        for l in f.loops: l[uvl].uv = (.5 + (l.vert.co.x) * 4, .9)
    me = bpy.data.meshes.new('peak'); bm.to_mesh(me); bm.free(); pk = link(me, 'peak'); bmesh_fix(pk)
    apply_mod(pk, 'SOLIDIFY', thickness=.0035, offset=0); decimate(pk, 420); head_only(pk); shade(pk); ao_color(pk, [bvh(crown)], None, dist=.04); one_mat(pk, 'gear', white, .8)
    out['gear_cap'] = join_(crown, pk); out['gear_cap'].name = 'gear_cap'

    # Open-face helmet with ear cover, brow band and vents.
    r_open = lambda D: ell(D, hx + .034, hy + .032, hz + .034, 2.15, .15) + .004 * smoothstep(16, 24, el(D)) * smoothstep(70, 40, az(D)) * smoothstep(75, 50, el(D))
    def k_open(D):
        a, e = az(D), el(D)
        low = np.where(a < 58, 17.0, np.where(a < 74, 17 - (a - 58) / 16 * 58, -41 + np.clip((a - 120) / 60, 0, 1) * 8))
        return e - low
    def t_open(o):
        D = get_vec(o.data, 'A'); D = D / np.maximum(np.linalg.norm(D, axis=1, keepdims=True), 1e-6)
        v = (np.abs(np.abs(D[:, 0]) - .33) < .045) & (np.abs(el(D) - 47) < 9) & (az(D) < 80)
        return np.where(v, .06, 1.0)[:, None]
    out['gear_open'] = shell(C, 'gear_open', r_open, k_open, .02, 'gear', white, .3, 96, 60, 2600, t_open)
    chin_strap(C, out['gear_open'])

    # Full-face helmets: chin bar pushed forward, visor over the opening.
    def r_full(D):
        a, e = az(D), el(D)
        base = ell(D, hx + .037, hy + .034, hz + .036, 2.2, .165)
        jaw = smoothstep(75, 20, a) * smoothstep(2, -22, e) * smoothstep(-72, -48, e)
        return base + jaw * .035 + .005 * smoothstep(24, 32, e) * smoothstep(80, 50, a) * smoothstep(75, 50, e)
    def hole(D):
        a, e = az(D), el(D); x = a / 66; y = (e - 3) / 21
        return (np.abs(x) ** 3.2 + np.abs(y) ** 3.2) ** (1 / 3.2) - 1
    def k_full(D): return np.minimum(hole(D) * 20, el(D) + 58)
    def t_full(o):
        D = get_vec(o.data, 'A'); D = D / np.maximum(np.linalg.norm(D, axis=1, keepdims=True), 1e-6); a, e = az(D), el(D)
        v = ((a < 13) & (np.abs(e + 31) < 4)) | ((np.abs(a - 26) < 8) & (np.abs(e + 30) < 4.5)) | ((np.abs(np.abs(D[:, 0]) - .3) < .045) & (np.abs(e - 52) < 8) & (a < 80))
        return np.where(v, .05, 1.0)[:, None]
    full = shell(C, 'gear_full', r_full, k_full, .022, 'gear', white, .25, 120, 72, 3400, t_full)
    vis = shell(C, 'visor', lambda D: r_full(D) + .0015, lambda D: .13 - hole(D), .004, 'visor', dark, .05, 120, 72, 700, bevel=0)
    full2 = dup(full, 'gear_visor'); vis2 = dup(vis, 'visor2')
    out['gear_full'] = join_(full, vis); out['gear_full'].name = 'gear_full'
    # Motocross style: the same helmet with a peak.
    bm = bmesh.new(); la = bm.verts.layers.float_vector.new('A'); uvl = bm.loops.layers.uv.new('UVMap'); rows = []
    for i in range(15):
        a = math.radians(-56 + 112 * i / 14); e = math.radians(36); D = np.array([math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)])
        p0 = c + D * (r_full(D[None])[0] - .002); row = []
        ln = .098 * (math.cos(a * 1.1) ** .6 if abs(a * 1.1) < 1.57 else 0) + .01
        for j in range(6):
            t = j / 5; row.append(bm.verts.new(p0 + np.array([-math.sin(a) * .22, -1, .16 - .32 * t]) * ln * t + np.array([0, 0, .006 * math.cos(a * 3) * t])))
        rows.append(row)
    for i in range(14):
        for j in range(5):
            if not (j in (1, 2) and i in (4, 9)): bm.faces.new((rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]))
    for v in bm.verts: v[la] = v.co
    for f in bm.faces:
        for l in f.loops: l[uvl].uv = (.5 + l.vert.co.x * 3, .8)
    me = bpy.data.meshes.new('peak2'); bm.to_mesh(me); bm.free(); pk = link(me, 'peak2'); bmesh_fix(pk)
    apply_mod(pk, 'SOLIDIFY', thickness=.005, offset=0); apply_mod(pk, 'BEVEL', width=.0015, segments=1, limit_method='ANGLE')
    decimate(pk, 700); head_only(pk); shade(pk); ao_color(pk, [bvh(full2)], None, dist=.04); one_mat(pk, 'gear', white, .3)
    from rider_clothes import join
    out['gear_visor'] = join([full2, vis2, pk]); out['gear_visor'].name = 'gear_visor'
    eyewear(C, out)


def tube(pts, r, name, mat_name, color, rough, k=6, closed=False):
    bm = bmesh.new(); la = bm.verts.layers.float_vector.new('A'); uvl = bm.loops.layers.uv.new('UVMap'); rings = []; pts = [Vector(p) for p in pts]; n = len(pts)
    for i, p in enumerate(pts):
        a = pts[(i - 1) % n] if closed or i else p; b = pts[(i + 1) % n] if closed or i < n - 1 else p
        d = (b - a).normalized(); s = d.cross(Vector((0, 0, 1)));
        if s.length < .05: s = d.cross(Vector((0, 1, 0)))
        s.normalize(); u = s.cross(d); rr = r if isinstance(r, tuple) else (r, r)
        ring = []
        for j in range(k):
            t = (j + .5) / k * 2 * math.pi; v = bm.verts.new(p + s * math.cos(t) * rr[0] + u * math.sin(t) * rr[1]); v[la] = v.co; ring.append(v)
        rings.append(ring)
    for i in range(n if closed else n - 1):
        for j in range(k): bm.faces.new((rings[i][j], rings[i][(j + 1) % k], rings[(i + 1) % n][(j + 1) % k], rings[(i + 1) % n][j]))
    if not closed: bm.faces.new(rings[0]); bm.faces.new(rings[-1])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); ob = link(me, name); bmesh_fix(ob); shade(ob); head_only(ob); ao_color(ob, [], None); one_mat(ob, mat_name, color, rough)
    return ob


def chin_strap(C, helmet):
    F = C['hf']; pts = []; tr = C['tree']
    for i in range(15):
        a = math.pi * i / 14; p = Vector((math.cos(a) * (F['ears'] - .004), F['c'][1] - .012 - .03 * math.sin(a), F['c'][2] - .07 - math.sin(a) * (F['c'][2] - .07 - F['chin'] + .012)))
        loc, no, _, d = tr.find_nearest(p)
        if (p - loc).dot(no) < .003: p = loc + no * .003
        pts.append(p)
    s = tube(pts, (.0085, .0016), 'chin', 'strap', (.03, .03, .035, 1), .8, 6)
    join_(helmet, s)


def lens_patch(C, cx, half_w, half_h, shape, bulge, y0, tilt, name, mat_name, color, rough, wrap=.0, n=22, m=12, thick=.0016):
    """One curved lens. shape(angle) gives the outline as a share of the half sizes."""
    F = C['hf']; e = F['eye']; bm = bmesh.new(); la = bm.verts.layers.float_vector.new('A'); uvl = bm.loops.layers.uv.new('UVMap')
    cen = None; rings = []
    def pos(x, z):
        X = cx + x; y = y0 + bulge * ((x / half_w) ** 2 + (z / half_h) ** 2) * .5 + wrap * X * X + tilt * -z
        return Vector((X, y, e[2] + z))
    cv = bm.verts.new(pos(0, 0)); cv[la] = cv.co
    for j in range(1, m // 2 + 1):
        t = j / (m // 2); ring = []
        for i in range(n):
            a = 2 * math.pi * i / n; rx, rz = shape(a); v = bm.verts.new(pos(rx * half_w * t, rz * half_h * t)); v[la] = v.co; ring.append(v)
        rings.append(ring)
    for i in range(n): bm.faces.new((cv, rings[0][i], rings[0][(i + 1) % n]))
    for j in range(len(rings) - 1):
        for i in range(n): bm.faces.new((rings[j][i], rings[j + 1][i], rings[j + 1][(i + 1) % n], rings[j][(i + 1) % n]))
    outline = [v.co.copy() for v in rings[-1]]
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); ob = link(me, name)
    ob.data.update()
    if normals(ob)[:, 1].mean() > 0:
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.reverse_faces(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if thick: apply_mod(ob, 'SOLIDIFY', thickness=thick, offset=-1)
    shade(ob); head_only(ob); ao_color(ob, [], None); one_mat(ob, mat_name, color, rough)
    return ob, outline


def eyewear(C, out):
    from rider_clothes import join
    F = C['hf']; e = F['eye']; ex = F['eyex']; ear = F['ears']
    y0 = F['eyef'] - .017; dark = (.02, .02, .025, 1)
    def sq(p, dx=0): 
        def f(a):
            c, s = math.cos(a), math.sin(a); k = (abs(c) ** p + abs(s) ** p) ** (-1 / p); return c * k, s * k
        return f
    def temples(z, y_, col, mt, r=(.0012, .0032)):
        o = []
        for s in (1, -1):
            pts = []
            for i in range(9):
                t = i / 8; y = y_ + (F['c'][1] + .012 - y_) * t; x = s * (.066 + (ear - .012 - .066) * smoothstep(0, .55, t)); zz = z - .002 * t - (.018 * ((t - .85) / .15) if t > .85 else 0)
                p = Vector((x, y, zz)); loc, no, _, d = C['tree'].find_nearest(p)
                if (p - loc).dot(no) < .003: p = loc + no * .003
                pts.append(p)
            o.append(tube(pts, r, 'temple', mt, col, .4))
        return o
    # Wayfarer sunglasses.
    parts = []
    for s in (1, -1):
        lens, ol = lens_patch(C, s * ex, .0265, .0205, lambda a, s=s: (lambda q: (q[0] * (1 + .10 * q[1]), q[1]))(sq(3.2)(a)), .004, y0, .1, 'lens', 'lens', dark, .08, .55)
        parts += [lens, tube([p + Vector((0, -.0005, 0)) for p in ol], (.0024, .0026), 'rimg', 'frame', dark, .35, 6, True)]
    parts.append(tube([Vector((x, y0 - .001 + .55 * x * x - .003, e[2] + .009)) for x in np.linspace(-(ex - .025), ex - .025, 5)], .0026, 'bridge', 'frame', dark, .35))
    parts += temples(e[2] + .012, y0 + .55 * .066 ** 2 + .004, dark, 'frame', (.0016, .0045))
    out['eye_sunglasses'] = join(parts); out['eye_sunglasses'].name = 'eye_sunglasses'
    # Aviators: drop-shaped lenses in a thin metal frame.
    parts = []; gold = (.8, .55, .15, 1)
    for s in (1, -1):
        def dro(a, s=s):
            x, z = sq(2.4)(a); x *= s; z2 = z; k = 1 - .16 * max(0, -z) * (1 if x < 0 else .3); return s * (x * k + (.12 * -z if z < 0 else 0)), z2 * (1.12 if z < 0 else .86)
        lens, ol = lens_patch(C, s * (ex + .002), .0285, .0235, dro, .004, y0, .12, 'lens', 'lens', dark, .06, .5)
        parts += [lens, tube([p for p in ol], .0011, 'rimg', 'frame', gold, .25, 5, True)]
    for dz, r in ((.006, .0011), (.0165, .001)):
        parts.append(tube([Vector((x, y0 + .5 * x * x - .0015, e[2] + dz)) for x in np.linspace(-(ex - .018), ex - .018, 5)], r, 'bridge', 'frame', gold, .25, 5))
    parts += temples(e[2] + .011, y0 + .5 * .066 ** 2 + .003, gold, 'frame', (.0009, .0014))
    out['eye_aviators'] = join(parts); out['eye_aviators'].name = 'eye_aviators'
    # Goggles: one wide lens, a soft frame that seals against the face, and a strap around the head.
    def gog(a):
        x, z = sq(3)(a); notch = .30 * math.exp(-(x / .2) ** 2) if z < 0 else 0; return x, z * (1 - notch)
    wrapk = 2.6
    lens, ol = lens_patch(C, 0, .069, .029, gog, .0, y0 - .010, .06, 'lens', 'lens', dark, .06, wrapk, 44, 14)
    ring = [p for p in ol]
    parts = [lens, tube(ring, (.0055, .0042), 'gframe', 'frame', dark, .5, 8, True)]
    # Foam skirt back to the face.
    bm = bmesh.new(); la = bm.verts.layers.float_vector.new('A'); bm.loops.layers.uv.new('UVMap'); R0 = []
    for p in ring:
        loc, no, _, d = C['tree'].find_nearest(p + Vector((0, .02, 0)))
        R0.append((bm.verts.new(p), bm.verts.new(loc + no * .001)))
    for i in range(len(R0)): bm.faces.new((R0[i][0], R0[(i + 1) % len(R0)][0], R0[(i + 1) % len(R0)][1], R0[i][1]))
    for v in bm.verts: v[la] = v.co
    me = bpy.data.meshes.new('skirt'); bm.to_mesh(me); bm.free(); sk = link(me, 'skirt'); bmesh_fix(sk); shade(sk); head_only(sk); ao_color(sk, [], .7); one_mat(sk, 'frame', dark, .5); parts.append(sk)
    pts = []
    for i in range(33):
        a = math.radians(-118 + 236 * i / 32); D = Vector((math.sin(a), math.cos(a), 0)); p = Vector((F['c'][0], F['c'][1], e[2] + .004 + .012 * math.cos(a))) + D * .2
        h = C['tree'].ray_cast(p, -D, .3); q = (h[0] + D * .004) if h[0] is not None else p - D * .1; pts.append(q)
    end = [Vector((s * .0705, y0 - .010 + wrapk * .0705 ** 2, e[2])) for s in (-1, 1)]
    parts.append(tube([end[0]] + pts + [end[1]], (.0014, .0105), 'gstrap', 'gstrap', dark, .8, 6))
    out['eye_goggles'] = join(parts); out['eye_goggles'].name = 'eye_goggles'


def build_head(C, m, out):
    C['hf'] = head_frame(C)
    C['vesttree'] = bvh(out['vest_classic'])
    C['vesttrees'] = [bvh(out['vest_' + k]) for k in ('classic', 'race', 'pro')]
    tex = {}
    hairs(C, m, out, tex)
    gear(C, out)
    return tex

# Step 3 of the rider build: the clothes and gear. All of them are cut from the body's own surface.
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix, noise
from mathutils.kdtree import KDTree
from rider_build import *


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def to_A(ob):
    set_co(ob.data, get_vec(ob.data, 'A'))


def to_P(ob):
    set_co(ob.data, get_vec(ob.data, 'P'))


def start(C, name, which):
    """The part of the body a garment is cut from."""
    ob = dup(C['src']['body'], name)
    ob.data.uv_layers.remove(ob.data.uv_layers['WASD_Expression_Folds'])
    for e in EXPR: ob.data.attributes.remove(ob.data.attributes['E_' + e])
    to_A(ob)
    W = weights(ob)
    g = {'top': ['hips', 'spine', 'chest', 'neck', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'head'],
         'bottom': ['hips', 'spine', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'],
         'hand': ['foreL', 'handL', 'foreR', 'handR'], 'foot': ['shinL', 'footL', 'shinR', 'footR']}[which]
    keep_faces(ob, face_mean(ob, group_w(W, g)) > .02)
    return ob


def subdiv(ob, lv):
    return apply_mod(ob, 'SUBSURF', levels=lv, render_levels=lv, subdivision_type='CATMULL_CLARK', boundary_smooth='PRESERVE_CORNERS')


def bridge(ob, co, ed, it, inner):
    """Stretches the cloth over the hollows of the body, as real fabric and foam do. It never moves inward."""
    for k in range(it):
        if k % 10 == 0: set_co(ob.data, co); n = normals(ob)
        d = lap(co, ed, 1, .9, inner) - co
        co = co + n * np.maximum(0, (d * n).sum(1))[:, None]
    return co


def span(co, A, arm, strength, C):
    """Fills the hollows of each horizontal slice of the torso, so foam and loose cloth hang from the widest points."""
    J = C['restJ']; z0, z1 = J['hips'].z - .02, J['neck'].z - .06
    torso = arm < .3
    lv = np.linspace(z0, z1, 34); nth = 96; th = np.linspace(-np.pi, np.pi, nth, endpoint=False)
    ux = np.stack([np.cos(th), np.sin(th)], 1)
    R_ = np.zeros((len(lv), nth)); Cn = np.zeros((len(lv), 2))
    for i, z in enumerate(lv):
        m = torso & (np.abs(A[:, 2] - z) < .012)
        if m.sum() < 8: Cn[i] = Cn[i - 1]; R_[i] = R_[i - 1]; continue
        p = co[m][:, :2]; c = np.array([0, (p[:, 1].min() + p[:, 1].max()) / 2]); q = p - c; Cn[i] = c
        sup = (q @ ux.T).max(0)                              # support function of the slice
        # Radius of the convex outline in each direction.
        d = ux @ ux.T; R_[i] = np.where(d > .08, sup[None, :] / np.maximum(d, .08), 9).min(1)
    for _ in range(3):
        R_[1:-1] = (R_[:-2] + R_[1:-1] * 2 + R_[2:]) / 4; Cn[1:-1] = (Cn[:-2] + Cn[1:-1] * 2 + Cn[2:]) / 4
    f = np.clip((A[:, 2] - z0) / (z1 - z0) * (len(lv) - 1), 0, len(lv) - 1.001); i0 = f.astype(int); t = f - i0
    c = Cn[i0] * (1 - t)[:, None] + Cn[i0 + 1] * t[:, None]
    q = co[:, :2] - c; r = np.linalg.norm(q, axis=1); a = (np.arctan2(q[:, 1], q[:, 0]) + np.pi) / (2 * np.pi) * nth
    j0 = a.astype(int) % nth; j1 = (j0 + 1) % nth; u = a - np.floor(a)
    g = lambda i: R_[i, j0] * (1 - u) + R_[i, j1] * u
    rr = g(i0) * (1 - t) + g(i0 + 1) * t
    w = strength * smoothstep(.3, .05, arm) * smoothstep(z1 + .02, z1 - .06, A[:, 2]) * smoothstep(z0 - .01, z0 + .03, A[:, 2])
    add = np.clip(rr - r, 0, .08) * w
    out = co.copy(); out[:, :2] += q / np.maximum(r, 1e-5)[:, None] * add[:, None]
    return out


def armw(ob): return group_w(weights(ob), ['armL', 'foreL', 'handL', 'armR', 'foreR', 'handR'])


def over_bottoms(co, A, C):
    """Keeps a top outside the trousers and shorts it hangs over."""
    m = A[:, 2] < C['restJ']['hips'].z + .13
    for t in C['waists']: co = push_out(co, t, .0045, m)
    return co


def limb_dir(J, a, b): return (J[b] - J[a]).normalized()


def wrist_planes(J, back):
    out = []
    for s in 'LR':
        d = limb_dir(J, 'fore' + s, 'hand' + s)
        out.append((J['hand' + s] - d * back, d, s))
    return out


def ankle_planes(J, up):
    return [(J['foot' + s] + Vector((0, 0, up)), Vector((0, 0, -1)), 'leg' + s) for s in 'LR']


def cloth_sim(ob, C, pin, frames=34, grow=.0, stiff=12, bend=.4, press=None):
    body = C.get('collider')
    if not body:
        body = dup(C['src']['body'], 'collider'); to_P(body)
        body.modifiers.new('col', 'COLLISION')
        body.collision.thickness_outer = .003
        body.collision.cloth_friction = 12
        C['collider'] = body
    body.hide_viewport = False
    g = ob.vertex_groups.new(name='pin')
    for i, w in enumerate(pin):
        if w > .01: g.add([i], float(w), 'REPLACE')
    md = ob.modifiers.new('cloth', 'CLOTH')
    s = md.settings
    s.quality = 7; s.mass = .18; s.vertex_group_mass = 'pin'
    s.tension_stiffness = s.compression_stiffness = stiff; s.shear_stiffness = 4; s.bending_stiffness = bend
    s.air_damping = 2
    s.shrink_min = -grow
    c = md.collision_settings
    c.use_collision = True; c.distance_min = .003; c.collision_quality = 3; c.use_self_collision = False
    sc = bpy.context.scene
    md.point_cache.frame_start = 1; md.point_cache.frame_end = frames
    sc.frame_start = 1; sc.frame_end = frames
    for f in range(1, frames + 1): sc.frame_set(f)
    me = ev_mesh(ob)
    old = ob.data; ob.modifiers.clear(); ob.data = me; bpy.data.meshes.remove(old)
    ob.vertex_groups.remove(ob.vertex_groups['pin'])
    sc.frame_set(1)
    body.hide_viewport = True


def finish(ob, C, zone, tris, material, color, rough, tint=None, depth=.006, lod=.32, ao_extra=()):
    shade(ob)
    rim(ob, depth)
    print_uv(ob, zone)
    decimate(ob, tris)
    shade(ob)
    ao_color(ob, [C['tree']] + list(ao_extra), tint(ob) if callable(tint) else tint)
    one_mat(ob, material, color, rough)
    ob['tris'] = sum(p.loop_total - 2 for p in ob.data.polygons)
    return ob


# The outline of the life vest in A coordinates: how far inside it a point is (metres, negative = outside).
def vest_inside(J, A):
    nk = J['neck']; sh = J['armL'].x; ax = np.abs(A[:, 0])
    back = smoothstep(-.05, .02, A[:, 1])
    lo = nk.z - .105 + back * .075; hi = nk.z - .045 + back * .045
    hole = .098 * np.sqrt(np.clip((A[:, 2] - lo) / (hi - lo), 0, 1)) - .012 * (A[:, 2] < lo)
    return np.minimum.reduce([ax - hole, sh - .022 - ax + 6 * np.maximum(0, nk.z - .25 - A[:, 2]), A[:, 2] - (J['spine'].z - .012)])


def add_press(ob, C):
    """Stores how the cloth is pressed flat under a life vest."""
    co = coords(ob.data); A = get_vec(ob.data, 'A')
    m = smoothstep(-.004, .02, vest_inside(C['restJ'], A))
    out = co.copy()
    for i in np.nonzero(m > .001)[0]:
        loc, no, _, _ = C['tree'].find_nearest(Vector(co[i]))
        q = np.array(loc + no * .003)
        out[i] = co[i] * (1 - m[i]) + q * m[i]
    set_vec(ob.data, 'VEST', out - co)


def tops(C, out):
    J = C['restJ']; nk = J['neck']; hz = J['hips'].z
    # Fitted long sleeves: wetsuit, rash guard and pro suit.
    ob = start(C, 'top_fit', 'top')
    cut(ob, [((0, 0, nk.z + .028), (0, -.45, 1), 'body'), ((0, 0, hz + .045), (0, 0, -1), 'body')] + wrist_planes(J, .012))
    biggest_islands(ob)
    to_P(ob); subdiv(ob, 1)
    co = coords(ob.data); ed = adjacency(ob); b = boundary(ob)
    co = lap(smooth_boundary(ob, co), ed, 14, .5, (~b).astype(np.float32))
    co = bridge(ob, co, ed, 40, (~b).astype(np.float32)); co = span(co, get_vec(ob.data, 'A'), armw(ob), .45, C); set_co(ob.data, co)
    # Tension wrinkles at the elbows, armpits and waist.
    n = normals(ob); A = get_vec(ob.data, 'A'); W = weights(ob)
    wr = np.zeros(len(co))
    for s in 'LR':
        el = np.exp(-(np.linalg.norm(A - np.array(J['fore' + s]), axis=1) / .06) ** 2)
        d = np.array(limb_dir(J, 'arm' + s, 'fore' + s)); wr += el * np.sin((A - np.array(J['fore' + s])) @ d * 190 + A[:, 1] * 40) * .0022
        ap = np.exp(-(np.linalg.norm(A - np.array(J['arm' + s]) + np.array([0, 0, .07]), axis=1) / .08) ** 2)
        wr += ap * np.sin(A[:, 2] * 170 + A[:, 0] * 150) * .0018
    belly = np.exp(-((A[:, 2] - J['spine'].z - .03) / .06) ** 2) * (A[:, 1] < 0)
    wr += belly * np.sin(A[:, 2] * 210 + np.sin(A[:, 0] * 20)) * .0022
    col = .004 * smoothstep(nk.z - .03, nk.z, A[:, 2])
    set_co(ob.data, over_bottoms(push_out(co + n * (.0055 + wr + col)[:, None], C['tree'], .0045), A, C))
    finish(ob, C, 'top', 3600, 'cloth_top', (.1, .3, .7, 1), .75)
    add_press(ob, C); out['top_fit'] = ob

    # Loose race jersey.
    ob = start(C, 'top_jersey', 'top')
    cut(ob, [((0, 0, nk.z + .004), (0, -.4, 1), 'body'), ((0, 0, hz + .02), (0, 0, -1), 'body')] + wrist_planes(J, .02))
    biggest_islands(ob)
    to_P(ob); subdiv(ob, 1)
    co = coords(ob.data); ed = adjacency(ob); b = boundary(ob)
    co = lap(smooth_boundary(ob, co, 20), ed, 26, .5, (~b).astype(np.float32)); co = bridge(ob, co, ed, 130, (~b).astype(np.float32)); co = span(co, get_vec(ob.data, 'A'), armw(ob), .8, C); set_co(ob.data, co)
    A = get_vec(ob.data, 'A'); n = normals(ob)
    loose = .008 + .012 * smoothstep(hz + .02, hz + .2, A[:, 2])
    armd = np.minimum(np.linalg.norm(A - np.array(J['handL']), axis=1), np.linalg.norm(A - np.array(J['handR']), axis=1))
    loose *= .3 + .7 * smoothstep(.02, .12, armd)
    set_co(ob.data, push_out(co + n * loose[:, None], C['tree'], .005))
    pin = np.maximum(smoothstep(.05, .02, armd), smoothstep(nk.z - .03, nk.z + .0, A[:, 2] + A[:, 1] * .0) * (np.abs(A[:, 0]) < .1))
    pin = np.maximum(pin, smoothstep(hz + .05, hz + .025, A[:, 2]) * (np.abs(A[:, 0]) < .3) * (armd > .3) * .9)
    cloth_sim(ob, C, pin, 30, grow=.045, stiff=10, bend=.15)
    co = push_out(coords(ob.data), C['tree'], .0045); A = get_vec(ob.data, 'A'); co = co * .35 + span(co, A, armw(ob), .8, C) * .65
    set_co(ob.data, over_bottoms(lap(co, adjacency(ob), 2, .4), A, C))
    finish(ob, C, 'top', 4200, 'cloth_top', (.7, .2, .1, 1), .8)
    add_press(ob, C); out['top_jersey'] = ob

    # Open-collar holiday shirt with short sleeves.
    ob = start(C, 'top_shirt', 'top')
    zv = nk.z - .15
    pl = [((0, 0, nk.z - .004), (0, -.35, 1), 'body'), ((0, 0, hz + .0), (0, 0, -1), 'body')]
    for s in 'LR':
        d = limb_dir(J, 'arm' + s, 'fore' + s); pl.append((J['arm' + s] + (J['fore' + s] - J['arm' + s]) * .72, d, s))
    for s in (1, -1):
        n = Vector((-(nk.z - zv), 0, .062)) if s > 0 else Vector((nk.z - zv, 0, .062))
        pl.append(((0, 0, zv), n, (lambda c, s=s: (c[:, 1] < -.0) & (c[:, 0] * s > 0) & (np.abs(c[:, 0]) < .12) & (c[:, 2] > zv - .05))))
    cut(ob, pl)
    biggest_islands(ob)
    to_P(ob); subdiv(ob, 1)
    co = coords(ob.data); ed = adjacency(ob); b = boundary(ob)
    co = lap(smooth_boundary(ob, co, 10), ed, 26, .5, (~b).astype(np.float32)); co = bridge(ob, co, ed, 160, (~b).astype(np.float32)); co = span(co, get_vec(ob.data, 'A'), armw(ob), .85, C); set_co(ob.data, co)
    A = get_vec(ob.data, 'A'); n = normals(ob)
    loose = .009 + .02 * smoothstep(nk.z - .02, nk.z - .2, A[:, 2])
    set_co(ob.data, push_out(co + n * loose[:, None], C['tree'], .006))
    pin = smoothstep(nk.z - .055, nk.z - .02, A[:, 2] + np.maximum(0, -A[:, 1]) * .35) * (np.abs(A[:, 0]) < .13)
    cloth_sim(ob, C, pin, 34, grow=.05, stiff=8, bend=.12)
    co = push_out(coords(ob.data), C['tree'], .005); A = get_vec(ob.data, 'A'); co = co * .35 + span(co, A, armw(ob), .8, C) * .65
    set_co(ob.data, over_bottoms(lap(co, adjacency(ob), 2, .4), A, C))
    finish(ob, C, 'top', 4200, 'cloth_top', (.9, .5, .1, 1), .8)
    add_press(ob, C); out['top_shirt'] = ob


def bottoms(C, out):
    J = C['restJ']; hz = J['hips'].z
    waist = ((0, 0, hz + .095), (0, 0, 1), 'body')
    # Board shorts.
    ob = start(C, 'bottom_shorts', 'bottom')
    pl = [waist]
    for s in 'LR':
        d = limb_dir(J, 'thigh' + s, 'shin' + s); pl.append((J['shin' + s] - d * .085, d, 'leg' + s))
    cut(ob, pl); biggest_islands(ob)
    to_P(ob); subdiv(ob, 1)
    co = coords(ob.data); ed = adjacency(ob); b = boundary(ob)
    co = lap(smooth_boundary(ob, co, 16), ed, 24, .5, (~b).astype(np.float32)); co = bridge(ob, co, ed, 45, (~b).astype(np.float32)); set_co(ob.data, co)
    A = get_vec(ob.data, 'A'); n = normals(ob)
    loose = .003 + .017 * smoothstep(hz + .08, hz - .12, A[:, 2])
    set_co(ob.data, push_out(co + n * loose[:, None], C['tree'], .004))
    pin = smoothstep(hz + .05, hz + .08, A[:, 2])
    cloth_sim(ob, C, pin, 34, grow=.05, stiff=9, bend=.2)
    co = push_out(coords(ob.data), C['tree'], .0045); set_co(ob.data, lap(co, adjacency(ob), 1, .35))
    finish(ob, C, 'bottom', 3000, 'cloth_bottom', (.05, .3, .5, 1), .8); out['bottom_shorts'] = ob

    # Wetsuit legs.
    ob = start(C, 'bottom_suit', 'bottom')
    cut(ob, [waist] + ankle_planes(J, .045)); biggest_islands(ob)
    to_P(ob); subdiv(ob, 1)
    co = coords(ob.data); ed = adjacency(ob); b = boundary(ob)
    co = lap(smooth_boundary(ob, co), ed, 14, .5, (~b).astype(np.float32)); co = bridge(ob, co, ed, 14, (~b).astype(np.float32)); set_co(ob.data, co)
    A = get_vec(ob.data, 'A'); n = normals(ob); wr = np.zeros(len(co))
    for s in 'LR':
        k = np.exp(-(np.linalg.norm(A - np.array(J['shin' + s]), axis=1) / .08) ** 2)
        wr += k * np.sin(A[:, 2] * 175) * .0024
        k = np.exp(-(np.linalg.norm(A - np.array(J['thigh' + s]), axis=1) / .1) ** 2)
        wr += k * np.sin(A[:, 2] * 150 + np.abs(A[:, 0]) * 120) * .0022
    set_co(ob.data, push_out(co + n * (.004 + wr)[:, None], C['tree'], .0035))
    finish(ob, C, 'bottom', 2800, 'cloth_bottom', (.05, .1, .2, 1), .75); out['bottom_suit'] = ob

    # Race trousers with moulded knee pads.
    ob = start(C, 'bottom_race', 'bottom')
    cut(ob, [waist] + ankle_planes(J, .03)); biggest_islands(ob)
    to_P(ob); subdiv(ob, 1)
    co = coords(ob.data); ed = adjacency(ob); b = boundary(ob)
    co = lap(smooth_boundary(ob, co, 16), ed, 24, .5, (~b).astype(np.float32)); co = bridge(ob, co, ed, 45, (~b).astype(np.float32)); set_co(ob.data, co)
    A = get_vec(ob.data, 'A'); n = normals(ob)
    loose = .003 + .012 * smoothstep(hz + .08, hz - .1, A[:, 2]) * (.35 + .65 * smoothstep(.1, .24, A[:, 2]))
    set_co(ob.data, push_out(co + n * loose[:, None], C['tree'], .005))
    pin = np.maximum(smoothstep(hz + .05, hz + .08, A[:, 2]), smoothstep(.14, .11, A[:, 2]))
    cloth_sim(ob, C, pin, 26, grow=.035, stiff=14, bend=.5)
    co = push_out(coords(ob.data), C['tree'], .005); co = lap(co, adjacency(ob), 2, .4)
    set_co(ob.data, co); n = normals(ob); A = get_vec(ob.data, 'A')
    pad = np.zeros(len(co))
    for s in 'LR':
        c = np.array(J['shin' + s]); dx = (A[:, 0] - c[0]) / .062; dz = (A[:, 2] - c[2] + .01) / .115
        r = np.sqrt(np.abs(dx) ** 2.6 + np.abs(dz) ** 2.6); front = (A[:, 1] < c[1] + .02)
        p = smoothstep(1.0, .82, r) * front
        ribs = 1 - .35 * (np.abs(np.sin((A[:, 2] - c[2]) * 62)) < .22)
        co += n * (p * .013 * ribs)[:, None]; pad = np.maximum(pad, p)
    set_co(ob.data, co); set_vec(ob.data, 'PAD', np.stack([pad] * 3, 1))
    finish(ob, C, 'bottom', 3600, 'cloth_bottom', (.1, .1, .1, 1), .8,
           tint=lambda o: 1 - .82 * smoothstep(.25, .6, get_vec(o.data, 'PAD')[:, :1])); out['bottom_race'] = ob
    C['waists'] = [bvh(out[k]) for k in ('bottom_shorts', 'bottom_suit', 'bottom_race')]


VEST = {
    'classic': dict(T=.036, tris=4200),
    'race': dict(T=.027, tris=4400),
    'pro': dict(T=.031, tris=4800),
}


def vest(C, style, out):
    J = C['restJ']; o = VEST[style]
    ob = start(C, 'vest_' + style, 'top')
    subdiv(ob, 1); cut_field(ob, lambda A: vest_inside(J, A)); biggest_islands(ob)
    to_P(ob); subdiv(ob, 1)
    co = coords(ob.data); ed = adjacency(ob); b = boundary(ob); inner = (~b).astype(np.float32)
    co = smooth_boundary(ob, co, 40)
    co = lap(co, ed, 60, .5, inner); co = bridge(ob, co, ed, 200, inner); co = span(co, get_vec(ob.data, 'A'), armw(ob) * .3, .92, C); co = lap(co, ed, 40, .5, inner); set_co(ob.data, co)
    A = get_vec(ob.data, 'A'); n = normals(ob)
    kd = KDTree(int(b.sum()))
    for j, i in enumerate(np.nonzero(b)[0]): kd.insert(Vector(co[i]), j)
    kd.balance()
    edge = np.array([kd.find(Vector(p))[2] for p in co])
    z0 = J['spine'].z - .01; h = J['neck'].z - .03 - z0; z = (A[:, 2] - z0) / h
    front = A[:, 1] < -.01; ax = np.abs(A[:, 0])
    g = np.zeros(len(co))
    def groove(d, w=.006): return np.exp(-(d / w) ** 2)
    if style == 'classic':
        for t in (.27, .54): g = np.maximum(g, groove((z - t) * h, .007))
        g = np.maximum(g, groove(ax, .008) * front)
        g = np.maximum(g, groove(ax - .1, .005) * (z > .54) * .7)
    elif style == 'race':
        g = np.maximum(g, groove(ax - (.075 + .05 * np.clip(z - .3, 0, 1)), .006))
        g = np.maximum(g, groove((z - .42 - ax * .9) * h, .006) * (ax > .07))
        g = np.maximum(g, groove(ax, .006) * front)
        for t in (.2, .36, .52, .68): g = np.maximum(g, groove((z - t + (.0 if True else 0)) * h, .004) * (ax < .07) * (~front) * .9)
    else:
        for t in np.linspace(.1, .82, 6): g = np.maximum(g, groove((z - t - ax * .55 * np.where(front, 1, -1)) * h, .005))
        g = np.maximum(g, groove(ax - .062, .006))
        g = np.maximum(g, groove(ax, .005) * front)
    T = o['T'] * (.34 + .66 * np.sqrt(np.clip(edge / .03, 0, 1))) * (1 - .42 * g)
    side = smoothstep(.0, .035, np.abs(A[:, 1] + .0))          # thinner under the arms
    T *= .72 + .28 * side
    co2 = push_out(co + n * T[:, None], C['tree'], .012)
    set_co(ob.data, lap(co2, ed, 1, .4, inner))
    set_vec(ob.data, 'G', np.stack([g, z, front.astype(float)], 1))
    straps = []
    for i, t in enumerate({'classic': (.13, .405), 'race': (.12, .3), 'pro': (.17, .37)}[style]):
        straps.append(strap(C, ob, z0 + t * h, .019, i))
    def tint(o_):
        q = get_vec(o_.data, 'G')[:, 0:1]; return 1 - .55 * smoothstep(.35, .95, q)
    finish(ob, C, 'top', o['tris'], 'cloth_vest', (.9, .1, .1, 1), .6, tint=tint, depth=o['T'] * .5)
    t2 = bvh(ob)
    bits = []
    for st in straps:
        for piece, mt, col in st:
            shade(piece); print_uv(piece, 'top'); ao_color(piece, [], None)
            one_mat(piece, mt, col, .5); bits.append(piece)
    join([ob] + bits); out['vest_' + style] = ob


def join(obs):
    with bpy.context.temp_override(active_object=obs[0], object=obs[0], selected_objects=obs, selected_editable_objects=obs):
        bpy.ops.object.join()
    return obs[0]


def strap(C, vest_ob, z, w, i):
    """A webbing strap around the vest at one height, with a buckle at the front."""
    band = dup(vest_ob, 'strap%d' % i)
    wrap = coords(band.data).copy(); set_vec(band.data, 'P', wrap); to_A(band)
    cut(band, [((0, 0, z + w), (0, 0, 1), 'all'), ((0, 0, z - w), (0, 0, -1), 'all')])
    to_P(band)
    co = coords(band.data); ed = adjacency(band)
    co = lap(co, ed, 10, .5); set_co(band.data, co); n = normals(band)
    set_co(band.data, co + n * .0035)
    rim(band, .006); decimate(band, 420)
    # Buckle: a small rounded block facing forward.
    A = get_vec(vest_ob.data, 'A'); P = coords(vest_ob.data); N = normals(vest_ob)
    f = np.nonzero((A[:, 1] < 0) & (np.abs(A[:, 0]) < .012) & (np.abs(A[:, 2] - z) < .012))[0]
    c = P[f].mean(0); no = N[f].mean(0); no /= np.linalg.norm(no)
    f2 = np.nonzero((A[:, 1] < 0) & (np.abs(A[:, 0]) < .012) & (A[:, 2] - z > .01) & (A[:, 2] - z < .04))[0]
    up = P[f2].mean(0) - c; up -= no * (up @ no); up /= np.linalg.norm(up)
    x = np.cross(up, no)
    bm = bmesh.new()
    def block(cx, sx, sy, sz, lift):
        r = bmesh.ops.create_cube(bm, size=1)
        for v in r['verts']:
            v.co = Vector(c + x * (cx + v.co.x * sx) + up * (v.co.y * sy) + no * (lift + v.co.z * sz))
    block(-.014, .03, .04, .013, .008); block(.017, .03, .034, .011, .008); block(.002, .012, .026, .017, .008)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=.003, segments=2, affect='EDGES', profile=.6)
    bm.normal_update()
    me = bpy.data.meshes.new('buckle%d' % i)
    la = bm.verts.layers.float_vector.new('A')
    for v in bm.verts: v[la] = Vector((v.co.x, -.12, z))
    bm.loops.layers.uv.new('UVMap')
    bm.to_mesh(me); bm.free()
    bk = link(me, 'buckle%d' % i)
    Wv = weights(vest_ob)[f].mean(0); put_weights(bk, np.repeat(Wv[None], len(me.vertices), 0))
    return [(band, 'strap', (.03, .03, .035, 1)), (bk, 'buckle', (.05, .05, .055, 1))]


def gloves(C, out):
    J = C['restJ']
    ob = start(C, 'gloves', 'hand')
    pl = []
    for s in 'LR':
        d = limb_dir(J, 'fore' + s, 'hand' + s); pl.append((J['hand' + s] - d * .045, -d, s))
    cut(ob, pl); biggest_islands(ob, 2)
    to_P(ob)
    co = coords(ob.data); ed = adjacency(ob); b = boundary(ob)
    co = lap(smooth_boundary(ob, co, 10), ed, 2, .5, (~b).astype(np.float32)); set_co(ob.data, co); n = normals(ob)
    A = get_vec(ob.data, 'A'); t = np.full(len(co), .0024)
    pad = np.zeros(len(co))
    for s in 'LR':
        h = np.array(J['hand' + s]); d = np.array(limb_dir(J, 'fore' + s, 'hand' + s)); q = (A - h) @ d
        t += .0045 * smoothstep(-.012, -.03, q) * (np.linalg.norm(A - h, axis=1) < .12)      # cuff
        k = np.array(C['tips']['hand' + s]); dd = np.linalg.norm((co - k) * [1, 1, 1.4], axis=1)
        p = smoothstep(.048, .03, dd) * (n[:, 2] > .15); pad = np.maximum(pad, p); t += p * .0035
    set_co(ob.data, co + n * t[:, None]); set_vec(ob.data, 'PAD', np.stack([pad] * 3, 1))
    shade(ob); rim(ob, .006); print_uv(ob, 'top'); decimate(ob, 2600); shade(ob)
    ao_color(ob, [C['tree'], bvh(ob)], 1 - .7 * smoothstep(.3, .7, get_vec(ob.data, 'PAD')[:, :1]), dist=.05)
    one_mat(ob, 'glove', (.05, .05, .05, 1), .7); out['gloves'] = ob


def shoes(C, out):
    """Water shoes: the foot with the toes merged into one smooth shape, on a rubber sole."""
    J = C['restJ']; both = []
    for s in 'LR':
        ob = start(C, 'shoe' + s, 'foot')
        x = J['foot' + s].x
        cut(ob, [((0, 0, J['foot' + s].z + .035), (0, .12, 1), 'all')])
        cen = face_mean(ob, coords(ob.data)); keep_faces(ob, (cen[:, 0] > 0) == (s == 'L'))
        bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary]); bm.to_mesh(ob.data); bm.free()
        co = coords(ob.data); n = normals(ob); set_co(ob.data, co + n * .0095)
        apply_mod(ob, 'REMESH', mode='VOXEL', voxel_size=.0055, use_smooth_shade=True)
        ed = adjacency(ob); co = lap(coords(ob.data), ed, 16, .5)
        top = co[:, 2].max()
        co[:, 2] = np.maximum(co[:, 2], -.004)
        # The sole sticks out a little and is flat underneath.
        c = co.mean(0); sole = co[:, 2] < .017
        set_co(ob.data, co); n = normals(ob).copy(); n[:, 2] = 0
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)
        co += n * (sole * .0045 * (np.abs(normals(ob)[:, 2]) < .8))[:, None]
        set_co(ob.data, co)
        keep_faces(ob, face_mean(ob, co)[:, 2] < top - .006)
        co = coords(ob.data)
        set_vec(ob.data, 'A', co)
        q = np.array(C['footM'][s].to_3x3()); tr = np.array(C['footM'][s].translation)
        set_co(ob.data, co @ q.T + tr)
        W = np.zeros((len(co), len(BONES)), np.float32); W[:, BONES.index('foot' + s)] = 1
        sh = smoothstep(J['foot' + s].z + .0, J['foot' + s].z + .05, co[:, 2]) * .5
        W[:, BONES.index('shin' + s)] = sh; W[:, BONES.index('foot' + s)] -= sh
        put_weights(ob, W)
        if not ob.data.uv_layers: ob.data.uv_layers.new(name='UVMap')
        both.append(ob)
    ob = join(both); ob.name = 'shoes'
    shade(ob); rim(ob, .007); print_uv(ob, 'bottom'); decimate(ob, 1500); shade(ob)
    A = get_vec(ob.data, 'A'); z = A[:, 2:3]
    lace = (np.abs((A[:, 1:2] + .1) * 100 % 2.2 - 1.1) < .32) & (z > .035) & (A[:, 1:2] < -.03) & (A[:, 1:2] > -.12)
    tint = np.where(z < .0175, .22, 1.0) * np.where(lace, .45, 1.0)
    ao_color(ob, [bvh(ob)], tint, dist=.06, lo=.5)
    one_mat(ob, 'shoe', (.1, .1, .1, 1), .7); out['shoes'] = ob


def skin_parts(C, out):
    """Only the skin that the clothes can leave bare: head and neck, collar, arms, hands, legs below the shorts, feet."""
    J = C['restJ']; nk = J['neck']
    ob = dup(C['src']['body'], 'skin')
    ob.data.uv_layers.remove(ob.data.uv_layers['WASD_Expression_Folds'])
    to_A(ob)
    W = weights(ob); A = coords(ob.data)
    arm = face_mean(ob, group_w(W, ['armL', 'foreL', 'handL', 'armR', 'foreR', 'handR'])) > .5
    cen = face_mean(ob, A)
    leg = (cen[:, 2] < J['shinL'].z + .17) & ~arm
    # The inside of the mouth and the eye sockets never show; they have their own patches in the UV layout.
    uv = np.empty(len(ob.data.loops) * 2, np.float32); ob.data.uv_layers['UVMap'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    fu = np.array([uv[p.loop_start:p.loop_start + p.loop_total].mean(0) for p in ob.data.polygons])
    hidden = ((fu[:, 0] < .115) & (fu[:, 1] > .53) & (fu[:, 1] < .66)) | ((fu[:, 0] > .74) & (fu[:, 1] < .15))
    # Nothing below the collar bone and above the knee is kept.
    head = (cen[:, 2] > nk.z - .055 - np.where(cen[:, 1] < 0, .10, 0) * (np.abs(cen[:, 0]) < .085)) & ~arm & (np.abs(cen[:, 0]) < .135)
    mid = np.zeros(len(cen), bool)
    for s in 'LR':
        d = np.array(limb_dir(J, 'arm' + s, 'fore' + s)); t = (cen - np.array(J['arm' + s])) @ d / (J['fore' + s] - J['arm' + s]).length
        mid |= arm & ((cen[:, 0] > 0) == (s == 'L')) & (t > .5)
    keep_faces(ob, (head | leg | mid) & ~hidden)
    A = coords(ob.data); W = weights(ob); to_P(ob)
    # Detail stays in the face and hands.
    face = smoothstep(nk.z - .02, nk.z + .02, A[:, 2] - np.maximum(0, A[:, 1] + .1) * .4) * np.where(A[:, 1] < -.05, 1.0, .35)
    hand = group_w(W, ['handL', 'handR']) * .75
    bd = boundary(ob) * .8
    decimate(ob, 11500, np.maximum(np.maximum(np.maximum(face, hand), bd), .3))
    A = get_vec(ob.data, 'A'); W = weights(ob); cen = face_mean(ob, A)
    aw = face_mean(ob, W)
    reg = np.zeros(len(cen), np.int32)
    names = ['skin_head', 'skin_arm', 'skin_hand', 'skin_leg', 'skin_foot', 'skin_neck']
    fw = lambda l: aw[:, [BONES.index(b) for b in l]].sum(1)
    reg[fw(['armL', 'armR', 'foreL', 'foreR']) > .5] = 1
    reg[fw(['handL', 'handR']) > .5] = 2
    reg[cen[:, 2] < J['shinL'].z + .2] = 3
    reg[(cen[:, 2] < J['footL'].z + .02)] = 4
    # The neck and collar use the body texture, the head has a sharper one of its own.
    uv = np.empty(len(ob.data.loops) * 2, np.float32); ob.data.uv_layers['UVMap'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    fu = np.array([uv[p.loop_start:p.loop_start + p.loop_total].mean(0) for p in ob.data.polygons])
    reg[(reg == 0) & ~((fu[:, 0] > .635) & (fu[:, 1] > .15) & (fu[:, 1] < .83))] = 5
    ob.data.materials.clear()
    for k in names: ob.data.materials.append(mat(k, (.8, .6, .5, 1), .55))
    ob.data.polygons.foreach_set('material_index', reg)
    shade(ob)
    ao_color(ob, [C['tree']], None, dist=.07, lo=.55)
    out['skin'] = ob


def face_bits(C, out):
    for k, tris, name, col in (('eyes', 420, 'eyes', (1, 1, 1, 1)), ('brows', 900, 'brows', (.1, .05, .02, 1)), ('lashes', 500, 'lashes', (.02, .015, .01, 1))):
        ob = dup(C['src'][k], name); to_P(ob)
        if k == 'eyes':
            # MPFB packs each eye into one half of the UVs. Back to the two circles of the eye picture:
            uv = np.empty(len(ob.data.loops) * 2, np.float32); ob.data.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
            left = uv[:, :1] < .5
            uv = np.where(left, (uv - [.244, .562]) * [1.19, .666] + [.292, .290], (uv - [.756, .562]) * [1.19, .666] + [.708, .698])
            ob.data.uv_layers[0].data.foreach_set('uv', uv.astype(np.float32).ravel())
        decimate(ob, tris); shade(ob); ao_color(ob, [], None); one_mat(ob, name, col, .3 if k == 'eyes' else .7)
        out[name] = ob


def build(gender, m):
    C = capture(gender, m); C['gender'] = gender
    for o in C['src'].values(): o.hide_render = True; o.hide_viewport = True
    src = C['src']['body']; to_P(src); C['tree'] = bvh(src)
    out = {}
    C['out'] = out
    return C, out

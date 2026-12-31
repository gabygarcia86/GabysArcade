"""Everything that stands on the mountain: spruces, rocks, logs, ice, ramps and props.
Usage: env_build.py -- <group> <folder for check pictures>     group: trees, rocks, ramps, props
Models face -Y (downhill is +Y in Blender, -Z in the game), stand on z = 0 and have light versions: _l1, _l2."""
import sys, os, re; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
GROUP, OUT = args()[:2]; clear(); rng = np.random.default_rng(3); obs = []
def m_(n, c, r=.8, me=0): return mat(n, c, r, me)
def add(o, name=None): o.name = o.data.name = name or o.name; obs.append(o); return o
def planar(o, s=1., axis=None): # box-projected UVs, s repeats per metre
    me = o.data; l = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap'); 
    for p in me.polygons:
        n = np.abs(np.array(p.normal)); k = int(np.argmax(n)) if axis is None else axis
        for li in p.loop_indices: c = me.vertices[me.loops[li].vertex_index].co; l.data[li].uv = ((c.y, c.z), (c.x, c.z), (c.x, c.y))[k][0] * s, ((c.y, c.z), (c.x, c.z), (c.x, c.y))[k][1] * s
    return o
def ao(o, dist=1.2, n=24, floor=True, low=.25, tint=None): # how open each vertex is to the sky, as its color
    P, N = co(o), normals(o); t = BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get()); d = rng.normal(size=(n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; out = np.ones(len(P))
    for i, (p, q) in enumerate(zip(P, N)):
        D = d * np.sign(d @ q)[:, None]; h = sum((t.ray_cast(tuple(p + q * .02), tuple(e), dist)[0] is not None) or (floor and e[2] < 0 and p[2] / -e[2] < dist) for e in D); out[i] = 1 - (1 - low) * h / n
    out = smooth_field(o, out, 1); prev = o.data.color_attributes.get('Color'); base = np.ones((len(P), 3))
    if prev: a = np.empty(len(P) * 4); prev.data.foreach_get('color', a); base = a.reshape(-1, 4)[:, :3]
    vcol(o, 'Color', base * out[:, None]); o.data.color_attributes.active_color_index = 0; return o
def paint(o, c): vcol(o, 'Color', np.tile(c if len(c) == 3 else c[:3], (len(o.data.vertices), 1))); return o

if GROUP == 'trees':
    leaf = mat('foliage', (.1, .2, .12), .85, double=True); bark = m_('bark', (.2, .15, .12), .9)
    leaf.blend_method = 'CLIP' if hasattr(leaf, 'blend_method') else None
    # Where the pictures lie in the atlas (u0, v0, u1, v1 with v up; the stem runs along u, or down v for the pad and the twig)
    FR = {0: (0, .625, .5, .875), 1: (.5, .625, 1, .875), 2: (0, .125, .5, .375)}; PAD, TWIG = (.5, 0, .75, .5), (.75, 0, 1, .5)
    def spruce(name, h, rad, tiers, per, seed, snow, lod, bare=0.):
        r = np.random.default_rng(seed); v, f, uv, nn, col, mi = [], [], [], [], [], []
        def card(p, d, L, w, droop, pic, seg, cols, lift=0., fold=.16, shade=1.):
            """One branch: a strip along d that bends down, folded a little along its stem."""
            d = np.array([d[0], d[1], 0]); sd = np.array([-d[1], d[0], 0]); b = len(v); u0, v0, u1, v1 = pic; pad = pic is PAD
            for i in range(seg + 1):
                t = i / seg; c = p + d * L * t * (1 - .10 * t) + np.array([0, 0, L * (.16 * t - droop * t * t) + lift * (1 - .5 * t)])
                for j in range(cols + 1):
                    q = j / cols * 2 - 1; v.append(c + sd * q * w * .5 - np.array([0, 0, abs(q) * w * fold])); uv.append((u0 + (u1 - u0) * (q * .5 + .5), v1 + (v0 - v1) * t) if pad or pic is TWIG else (u0 + (u1 - u0) * t, v0 + (v1 - v0) * (q * .5 + .5)))
                    o = np.array([v[-1][0], v[-1][1], 0]); o = o / (np.linalg.norm(o) + 1e-6); n_ = o * .55 + np.array([0, 0, .9 if pad else .75]); nn.append(n_ / np.linalg.norm(n_)); a = (.42 + .58 * min(1, np.hypot(v[-1][0], v[-1][1]) / (rad * .62 * max(.25, 1 - v[-1][2] / h) + .05))) * shade; col.append((a, a, a))
            for i in range(seg):
                for j in range(cols): k = b + i * (cols + 1) + j; f.append((k + cols + 1, k + cols + 2, k + 1, k)); mi.append(0)
        def limb(p0, p1, p2, r0, sd):
            """A bare branch: a thin tube through three points."""
            b = len(v); P = [np.array(p0), np.array(p1), np.array(p2)]; d = P[2] - P[0]; d /= np.linalg.norm(d); s1 = np.cross(d, [0, 0, 1]); s1 /= np.linalg.norm(s1); s2 = np.cross(s1, d)
            for i, c in enumerate(P):
                for k in range(sd): a = 2 * math.pi * k / sd; q = s1 * math.cos(a) + s2 * math.sin(a); v.append(c + q * r0 * (1, .62, .16)[i]); uv.append((k / sd, i * .5)); nn.append(q + np.array([0, 0, .15])); col.append((.66,) * 3)
            for i in range(2):
                for k in range(sd): f.append((b + i * sd + k, b + i * sd + (k + 1) % sd, b + (i + 1) * sd + (k + 1) % sd, b + (i + 1) * sd + k)); mi.append(1)
        sides = (9, 6, 4)[lod]; zs = (0, .04, .3, .65, 1) if lod == 0 else (0, .3, .86); R0 = .021 * h + .03
        lean = np.array([r.normal(0, .012), r.normal(0, .012)]) * h; lean3 = lambda t: np.array([lean[0] * t * t, lean[1] * t * t, 0])
        for i, t in enumerate(zs):
            for k in range(sides): a = 2 * math.pi * k / sides; rr = R0 * ((1 - t) ** .8 if not bare else (1 - t) ** .5 * .8 + .025) * (1.45 if i == 0 else 1) + .006; v.append(np.array([math.cos(a) * rr + lean[0] * t * t, math.sin(a) * rr + lean[1] * t * t, h * t * .985 - (.5 if i == 0 else 0)])); uv.append((k / sides * 2, h * t * .5)); nn.append(np.array([math.cos(a), math.sin(a), .1])); col.append((.62 + .3 * (t < .1),) * 3)
        for i in range(len(zs) - 1):
            for k in range(sides): f.append((i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k)); mi.append(1)
        n = tiers if lod == 0 else int(tiers * .92); pr = per if lod == 0 else max(5, int(per * .67))
        for i in range(n):
            t = (i + .3) / n; z = h * (.075 + .90 * t ** .92); prof = rad * ((1 - t) ** .80 * .97 + .05) * (1 if t > .06 else .82); c = max(3, round(pr * (1 - .45 * t))); a0 = r.uniform(0, 6.28); base = np.array([lean[0] * t * t, lean[1] * t * t, z])
            for k in range(c):
                a = a0 + 2 * math.pi * (k + r.uniform(-.28, .28)) / c; L = prof * r.uniform(.80, 1.12); w = L * (.62 if lod == 0 else .92) + .12; dr = .42 + .20 * (1 - t) + r.uniform(-.06, .10); d = (math.cos(a), math.sin(a)); p = base + [0, 0, r.uniform(-.25, .25) * h / n]
                if bare:
                    if r.uniform() < bare:
                        D = np.array([d[0], d[1], 0]); L *= 1.1; dz = r.uniform(-.25, .12); q0 = p + D * .02; q1 = p + D * L * .5 + [0, 0, L * dz * .3]; q2 = p + D * L + [0, 0, L * dz]; w0 = .020 + .034 * (1 - t); limb(q0, q1, q2, w0, 4 if lod == 0 else 3)
                        for g in range(3 if lod == 0 else 1): m = q0 + (q2 - q0) * r.uniform(.3, .75); sd_ = np.array([-d[1], d[0], 0]) * (1 if g % 2 else -1); e = m + (D * .6 + sd_ * r.uniform(.5, .9)) * L * .42 + [0, 0, L * r.uniform(-.12, .2)]; limb(m, (m + e) / 2 + [0, 0, .03], e, w0 * .5, 3)
                    continue
                pic = FR[0 if r.uniform() < snow * (1 if lod == 0 else .66) else 1]
                if lod == 0:
                    card(p, d, L, w, dr, pic, 3, 2); card(p - [0, 0, .10 * L], d, L * .92, w * .92, dr * 1.25, FR[2], 2, 2, fold=.24, shade=.62)
                    if r.uniform() < snow * .9: card(p + [0, 0, .02], d, L * .80, w * .52, dr, PAD, 3, 2, lift=.055 * L ** .5 + .02, fold=.10)
                else: card(p, d, L, w, dr, pic, 2, 1 if i % 2 else 2, fold=.22)
        if not bare and lod: # a dark inside, so that the stem doesn't show between the branches
            u0, v0, u1, v1 = FR[2]; b = len(v)
            for i, t in enumerate((.02, .5, 1)):
                for k in range(8): a = 2 * math.pi * k / 7; q = np.array([math.cos(a), math.sin(a), 0]); v.append(q * rad * ((1 - t) ** .8 * .50 + .02) + lean3(t) + [0, 0, h * (.085 + .89 * t)]); uv.append((u0 + (u1 - u0) * (.15 + .7 * abs((k / 7 * 4) % 2 - 1)), v0 + (v1 - v0) * (.25 + .5 * (i % 2)))); nn.append(q * .8 + [0, 0, .5]); col.append((.62,) * 3)
            for i in range(2):
                for k in range(7): f.append((b + i * 8 + k, b + i * 8 + k + 1, b + i * 8 + k + 9, b + i * 8 + k + 8)); mi.append(0)
        if not bare: # the leader at the top
            for a in (0, 1.57): b = len(v); u0, v0, u1, v1 = FR[0]; s = rad * .10; z0 = h * .87; d = np.array([math.cos(a), math.sin(a), 0]); L2 = np.array([lean[0], lean[1], 0]); v += [L2 - d * s + [0, 0, z0], L2 + d * s + [0, 0, z0], L2 + d * s * .8 + [0, 0, h * 1.02], L2 - d * s * .8 + [0, 0, h * 1.02]]; uv += [(u0, v0), (u0, v1), (u1, v1), (u1, v0)]; nn += [np.array([d[0] * q, d[1] * q, .8]) for q in (-1, 1, 1, -1)]; col += [(1, 1, 1)] * 4; f.append((b, b + 1, b + 2, b + 3)); mi.append(0)
        o = new(name, v, f, None, uv); o.data.materials.append(leaf); o.data.materials.append(bark); o.data.polygons.foreach_set('material_index', mi); vcol(o, 'Color', col); o.data.color_attributes.active_color_index = 0; o.data.normals_split_custom_set_from_vertices([tuple(q / np.linalg.norm(q)) for q in nn]); return add(o, name)
    KIND = [('tree_spruce_a', 11.5, 2.5, 19, 9, 5, .85), ('tree_spruce_b', 15.5, 2.9, 23, 9, 8, .55), ('tree_fir_c', 7.6, 2.05, 14, 9, 13, .95), ('tree_young', 2.9, 1.05, 9, 7, 21, .8)]
    for n, h, rad, ti, per, sd, sn in KIND:
        for l in (0, 1): spruce(n + (f'_l{l}' if l else ''), h, rad, ti, per, sd, sn, l)
    for l in (0, 1): spruce('tree_dead' + (f'_l{l}' if l else ''), 8.2, 1.5, 11, 5, 31, 0, l, bare=.8)
    # Pictures of each tree for the far distance: rendered from the full model, lit evenly
    img = bpy.data.images.load(os.path.join(EXP, 'foliage_atlas.png')); nt = leaf.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; c = nt.nodes.new('ShaderNodeVertexColor'); c.layer_name = 'Color'; mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
    ins = [q for q in mx.inputs if q.type == 'RGBA']; nt.links.new(t.outputs[0], ins[0]); nt.links.new(c.outputs[0], ins[1]); res = next(q for q in mx.outputs if q.type == 'RGBA'); nt.links.new(res, bsdf(leaf).inputs['Base Color']); nt.links.new(t.outputs[1], bsdf(leaf).inputs['Alpha'])
    row = [o for o in obs if '_l' not in o.name]; x = 0
    for o in obs: o.location.x = 0; o.hide_render = True
    s = cycles(20); s.render.film_transparent = True; s.view_settings.view_transform = 'Standard'; s.world.use_nodes = True; bg = next(n for n in s.world.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = 1.05
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera = cam; cam.data.type = 'ORTHO'; s.render.resolution_x, s.render.resolution_y = 256, 512; A = np.zeros((512, 256 * 5, 4), np.float32)
    for i, o in enumerate(row):
        o.hide_render = False; h = max(q.co.z for q in o.data.vertices); cam.data.ortho_scale = h * 1.04; cam.location = (0, -40, h / 2); cam.rotation_euler = (math.pi / 2, 0, 0); s.render.filepath = os.path.join(bpy.app.tempdir, 'i.png'); bpy.ops.render.render(write_still=True); q = bpy.data.images.load(s.render.filepath, check_existing=False); a = np.empty(256 * 512 * 4, np.float32); q.pixels.foreach_get(a); A[:, i * 256:(i + 1) * 256] = a.reshape(512, 256, 4); o.hide_render = True; print('IMPOSTOR', o.name, round(h, 3))
    im = bpy.data.images.new('imp', 1280, 512, alpha=True); im.pixels.foreach_set(A.ravel()); im.filepath_raw = os.path.join(EXP, 'tree_impostors.png'); im.file_format = 'PNG'; im.save(); bpy.data.objects.remove(cam)
    for i, o in enumerate(row): o.hide_render = False; o.location.x = (i - 2) * 5.6
    ex = dict(export_normals=True)

if GROUP == 'rocks':
    rock = m_('rock', (.3, .31, .33), .85); bark = m_('bark', (.2, .15, .12), .9); cut_ = m_('wood_cut', (.55, .40, .25), .8); ice = mat('ice', (.45, .72, .88), .12); 
    def stone(name, size, seed, planes, buds=(1500, 380, 90), rough=.10):
        r = np.random.default_rng(seed); o = ball('s', (0, 0, 0), 1, rock, seg=48); mod(o, 'SUBSURF', levels=1); apply(o); P = co(o)
        for _ in range(planes): # knocks flat faces off, like broken rock
            n = r.normal(size=3); n[2] *= .6; n /= np.linalg.norm(n); d = r.uniform(.52, .86); e = P @ n - d; P = P - np.outer(np.maximum(e, 0) * .93, n)
        N = P / np.linalg.norm(P, axis=1)[:, None]; P = P + N * (fbm(P, 1.6, 4, seed) * rough * 1.6 + np.abs(fbm(P, 5, 4, seed + 1)) * -rough * .7)[:, None]; P *= np.array(size) / 2; P[:, 2] += size[2] * .30; co(o, P); planar(o, .5); outs = []
        for i, b in enumerate(buds): q = dup(o, name + (f'_l{i}' if i else '')); decimate(q, b); planar(q, .5); shade(q, 50); ao(q, max(size) * .5, 20 if i else 28, low=.35); add(q); outs.append(q)
        bpy.data.objects.remove(o)
    stone('rock_boulder_a', (3.4, 3.0, 3.2), 1, 13); stone('rock_boulder_b', (5.2, 4.2, 4.6), 5, 16); stone('rock_slab', (5.0, 3.2, 1.9), 9, 12); stone('rock_small', (1.5, 1.35, 1.1), 14, 10, (500, 160, 50)); stone('rock_spire', (5.5, 4.8, 13.5), 19, 18, (1900, 480, 120), .13)
    # Fallen trunk with broken branches, lying across the slope
    def trunk(name, L, r0, lod):
        n, s = (9, 14) if lod == 0 else (4, 7); P = [((i / (n - 1) - .5) * L, .10 * math.sin(i * 1.3) * (lod == 0), r0 * .72 + .03 * math.sin(i * 2.1)) for i in range(n)]; o = tube('t', P, [r0 * (1 - .28 * i / (n - 1)) * (1 + .05 * math.sin(i * 3)) for i in range(n)], s, bark, up=(0, 0, 1)); l = o.data.uv_layers[0].data
        for q in l: q.uv = (q.uv[0] * 2, q.uv[1] * .5)
        o.data.materials.append(cut_)
        for p in o.data.polygons:
            if len(p.vertices) > 4: p.material_index = 1; [setattr(l[li], 'uv', (.5, .5)) for li in p.loop_indices]
        parts = [o]; r = np.random.default_rng(6)
        for i in range(7 if lod == 0 else 3): x = r.uniform(-.42, .42) * L; a = r.uniform(-1.2, 1.2); d = np.array([.25, math.sin(a), math.cos(a)]); p = np.array([x, 0, r0 * .72]); ln = r.uniform(.35, .9); parts.append(tube('b', [p + d * r0 * .6, p + d * (r0 + ln * .5), p + d * (r0 + ln) + [.08, 0, 0]], [.065, .045, .02], 6 if lod == 0 else 4, bark))
        return add(ao(join('l', parts), 1, low=.4), name)
    trunk('log_fallen', 5.6, .40, 0); trunk('log_fallen_l1', 5.6, .40, 1)
    # Ice: leaning blades with cut facets, and a tall serac
    def blades(name, spec, seed, bev):
        r = np.random.default_rng(seed); parts = []
        for (x, y, h, w, lx, ly) in spec:
            n = 6; b = len(parts); ang = np.sort(r.uniform(0, 2 * math.pi, n)) + np.linspace(0, .6, n); ang = np.linspace(0, 2 * math.pi, n, endpoint=False) + r.uniform(-.3, .3, n); v = []
            for t, k in ((0, 1), (.62, .80), (.86, .48), (1, .05)):
                for a in ang: v.append((x + lx * t * h + math.cos(a) * w * k * r.uniform(.9, 1.1), y + ly * t * h + math.sin(a) * w * .75 * k * r.uniform(.9, 1.1), h * t - .4 * (t == 0)))
            f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(3) for i in range(n)] + [tuple(3 * n + i for i in range(n))]; o = new('i', v, f, ice, smooth=False); mod(o, 'BEVEL', width=bev, segments=1, angle_limit=.3); apply(o); parts.append(o)
        o = join('x', parts); planar(o, .35); P = co(o); g = .55 + .45 * ss(0, max(q[2] for q in spec) * .8, P[:, 2]); vcol(o, 'Color', np.stack([g, g, g], 1)); return add(shade(o, 25), name)
    blades('ice_blades', [(0, 0, 3.4, .75, .10, .02), (.9, .25, 2.3, .55, .22, .05), (-.85, .1, 2.6, .60, -.16, .04), (.3, -.7, 1.5, .5, .08, -.2), (-.4, .75, 1.7, .45, -.1, .2), (1.6, -.2, 1.2, .4, .3, 0), (-1.6, -.1, 1.3, .42, -.3, 0)], 2, .035)
    blades('ice_serac', [(0, 0, 8.5, 2.2, .03, .02), (2.3, .4, 6.2, 1.7, .10, .03), (-2.2, -.2, 6.8, 1.8, -.07, .02), (.8, -1.8, 4.2, 1.4, .02, -.1), (-1.2, 1.7, 4.8, 1.4, -.05, .12)], 8, .10)
    v = 0

if GROUP == 'ramps':
    snow = m_('snow', (.88, .92, .98), .9); wood = m_('planks', (.42, .30, .2), .75); ice = mat('ice', (.45, .72, .88), .12); prop = m_('prop', (1, 1, 1), .6)
    SH = {k: {a: float(b) for a, b in re.findall(r'(\w+): ([\d.]+)', body)} for k, body in re.findall(r'(\w+): \{ (length[^}]*) \}', open(os.path.join(GAME, 'js', 'gameplay', 'rampShapes.js')).read())}
    # In Blender the rider comes from -Y and leaves over the lip at y = +length.
    def snowy(name, s, body, skirt, lipc):
        L, Hh, W, c = s['length'], s['height'], s['width'], s['curve']; nu, nv = 15, 17; v, uv, col = [], [], []
        xs = np.concatenate([[-W / 2 - skirt, -W / 2 - skirt * .45], np.linspace(-W / 2, W / 2, nu - 4), [W / 2 + skirt * .45, W / 2 + skirt]])
        for j in range(nv + 3):
            t = min(j / (nv - 1), 1); h = Hh * t ** c; y = t * L; back = max(0, j - (nv - 1))
            for i, x in enumerate(xs):
                e = max(0, abs(x) - W / 2) / skirt; q = 1 - ss(0, 1, e); r_ = rng.normal(0, .02) * (e > 0); zz = h * q - .30 * (e >= 1) + r_; yy = y
                if back: zz = h * q * (1, .55, .16, 0)[back] - (.35 if back == 3 else 0); yy = L + (0, .22, .8, 1.5)[back] * Hh * .5
                if j == 0: zz = -.25 if e < 1 else -.4
                if j == 0: yy = -.6
                v.append((x, yy, zz)); uv.append((x * .25, yy * .25)); p = .82 + .18 * ss(.0, .5, t); b_ = lipc if (j == nv - 1 or j == nv - 2) and e == 0 and body == 'snow' else (1, 1, 1); col.append(tuple(np.array(b_) * (1 if not back else .86)))
        n = len(xs); f = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(nv + 2) for i in range(n - 1)]; o = new('r', v, f, snow if body == 'snow' else ice, uv); vcol(o, 'Color', col); o.data.color_attributes.active_color_index = 0; return o
    def flag(x, y, z, c, h=1.7): p = paint(tube('p', [(x, y, z - .4), (x, y, z + h)], .022, 6, prop), (.08, .08, .09)); q = paint(new('f', [(x, y, z + h), (x + .42, y + .05, z + h - .03), (x + .40, y - .04, z + h - .33), (x, y, z + h - .36)], [(0, 1, 2, 3)], prop), c); q2 = dup(q); q2.data.flip_normals(); return [p, q, q2]
    BLUE, RED, YEL, ORG = hexc('#1a62ff'), hexc('#e8202a'), hexc('#ffc21a'), hexc('#ff6a13')
    def done(name, parts, dist=2.): return add(ao(join(name, parts), dist, 20, low=.45), name)
    for n, sk, c in (('snow_small', 1.5, BLUE), ('snow_large', 2.6, BLUE), ('steep', 2.4, RED), ('mega', 4.6, ORG)):
        s = SH[n]; o = snowy(n, s, 'snow', sk, c); fl = []
        for q in (-1, 1): fl += flag(q * (s['width'] / 2 + .35), s['length'] * .98, s['height'] * .9, c, 1.5 if n == 'snow_small' else 2.1); fl += flag(q * (s['width'] / 2 + .35), s['length'] * .35, s['height'] * .05, c, 1.3)
        done('ramp_' + n, [o] + fl)
    s = SH['ice']; o = snowy('ice', s, 'ice', .9, BLUE); done('ramp_ice', [o] + [x for q in (-1, 1) for x in flag(q * (s['width'] / 2 + .5), s['length'] * .98, s['height'] * .8, hexc('#19d3ff'), 2)])
    # Wooden kicker: decking on a frame, with a banner under the lip
    s = SH['wood']; L, Hh, W, c = s['length'], s['height'], s['width'], s['curve']; parts = []; nb = 26
    for i in range(nb):
        t0, t1 = i / nb, (i + 1) / nb - .006; h0, h1 = Hh * t0 ** c, Hh * t1 ** c; w = W / 2 + rng.uniform(0, .06); k = rng.uniform(.72, 1.1); v = [(x, L * t, h - d) for t, h in ((t0, h0), (t1, h1)) for x in (-w, w) for d in (0, .07)]; o = new('d', v, [(0, 2, 6, 4), (1, 5, 7, 3), (0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6)], wood, smooth=False); planar(o, .5); parts.append(paint(o, (k, k * .97, k * .92)))
    for q in (-1, 1):
        parts.append(paint(planar(tube('st', [(q * (W / 2 - .15), L * t, max(-.2, Hh * t ** c - .16)) for t in np.linspace(.08, .99, 9)], .07, 4, wood), .5), (.7, .66, .6)))
        for t in (.45, .7, .97): parts.append(paint(planar(box('pt', (q * (W / 2 - .15), L * t, Hh * t ** c / 2 - .3), (.13, .13, Hh * t ** c + .5), wood), .5), (.75, .7, .64)))
        parts.append(paint(planar(box('br', (q * (W / 2 - .15), L * .83, Hh * .40), (.08, L * .32, .10), wood, rot=[('X', 24)]), .5), (.7, .66, .6)))
        parts += flag(q * (W / 2 + .3), L * .98, Hh, ORG, 1.6)
    parts.append(paint(box('bn', (0, L * .985, Hh * .52), (W * .86, .03, Hh * .55), prop), BLUE)); parts.append(paint(box('bn', (0, L * .985 + .02, Hh * .52), (W * .86, .02, Hh * .10), prop), (1, 1, 1)))
    ent = new('e', [(x, y, z) for y, z in ((-1.2, -.25), (-.4, .03), (.9, .02), (1.2, -.2)) for x in np.linspace(-W / 2 - .7, W / 2 + .7, 7)], [(j * 7 + i, j * 7 + i + 1, (j + 1) * 7 + i + 1, (j + 1) * 7 + i) for j in range(3) for i in range(6)], snow); planar(ent, .25); parts.append(paint(ent, (1, 1, 1))); done('ramp_wood', parts)

if GROUP == 'props':
    prop = m_('prop', (1, 1, 1), .6); wood = m_('planks', (.42, .30, .2), .75); metal = mat('metal', (.55, .57, .6), .35, .9); gold = mat('gold', (1, .62, .10), .22, 1.); gem = mat('gem', (.15, .65, 1.), .12, .2); snow = m_('snow', (.88, .92, .98), .9); glow = mat('window', (1, .62, .22), .5, emit=(1, .55, .18), strength=2.)
    def P(o, c, m=None): return paint(o, hexc(c) if isinstance(c, str) else c)
    def done(name, parts, dist=1.2): return add(ao(join(name, parts), dist, 20, low=.4), name)
    # Token: a thick coin with a raised rim and star, standing upright and facing -Y
    n = 40; prof = [(0, .028), (.262, .028), (.275, .055), (.325, .055), (.340, .036), (.340, -.036), (.325, -.055), (.275, -.055), (.262, -.028), (0, -.028)]; v = [(r_ * math.cos(2 * math.pi * k / n), -y, r_ * math.sin(2 * math.pi * k / n)) for r_, y in prof for k in range(n)]; coin = new('coin', v, [(j * n + k, (j + 1) * n + k, (j + 1) * n + (k + 1) % n, j * n + (k + 1) % n) for j in range(len(prof) - 1) for k in range(n)], gold); bm = bmesh.new(); bm.from_mesh(coin.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(coin.data); bm.free(); shade(coin, 30); stars = []
    for q in (-1, 1): sv = [(0, q * .072, 0)] + [((.20 if k % 2 == 0 else .088) * math.sin(math.pi * k / 5), q * .030, (.20 if k % 2 == 0 else .088) * math.cos(math.pi * k / 5)) for k in range(10)]; st = new('st', sv, [(0, 1 + k, 1 + (k + 1) % 10) if q < 0 else (0, 1 + (k + 1) % 10, 1 + k) for k in range(10)], gold, smooth=False); stars.append(st)
    t = join('token_star', [coin] + stars); paint(t, (1, 1, 1)); add(t, 'token_star')
    # Snowflake gem: six crystal arms
    parts = []
    for k in range(6):
        a = k * math.pi / 3; R = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
        def cry(p, q, w): p, q = np.array(p), np.array(q); d = q - p; L_ = np.linalg.norm(d); d /= L_; sd = np.cross(d, [0, 1, 0]); m = p + d * L_ * .72; v = [p, m + sd * w, m + np.array([0, w * .8, 0]), m - sd * w, m - np.array([0, w * .8, 0]), q]; o = new('c', np.array(v) @ R.T, [(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 1), (5, 2, 1), (5, 3, 2), (5, 4, 3), (5, 1, 4)], gem, smooth=False); return o
        parts += [cry((0, 0, 0), (0, 0, .40), .045), cry((0, 0, .17), (.12, 0, .29), .028), cry((0, 0, .17), (-.12, 0, .29), .028)]
    t = join('token_flake', parts); bm = bmesh.new(); bm.from_mesh(t.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(t.data); bm.free(); paint(t, (1, 1, 1)); add(t, 'token_flake')
    # Snowman
    ps = [P(ball('b', (0, 0, .52), (.62, .60, .56), prop), (.86, .91, .98)), P(ball('b', (0, 0, 1.28), (.45, .44, .42), prop), (.86, .91, .98)), P(ball('b', (0, 0, 1.86), (.31, .31, .30), prop), (.86, .91, .98)), P(tube('n', [(0, -.28, 1.86), (0, -.62, 1.83)], [.055, .008], 10, prop), '#ff7a1a'), P(tube('h', [(0, 0, 2.08), (0, 0, 2.11)], .34, 20, prop), '#20242c'), P(tube('h', [(0, 0, 2.10), (0, 0, 2.48)], [.225, .24], 20, prop), '#20242c'), P(tube('h', [(0, 0, 2.115), (0, 0, 2.19)], .232, 20, prop), '#d8232f')]
    for x in (-.11, .11): ps.append(P(ball('e', (x, -.275, 1.95), .035, prop, seg=10), '#101216'))
    for i in range(3): ps.append(P(ball('k', (0, -.435 + .03 * abs(i - 1), 1.12 + .16 * i), .037, prop, seg=10), '#101216'))
    for i in range(5): a = (i - 2) * .24; ps.append(P(ball('m', (math.sin(a) * .20, -.285 + .02 * abs(i - 2), 1.755 + .018 * abs(i - 2)), .02, prop, seg=8), '#101216'))
    for s in (1, -1): ps += [P(tube('a', [(s * .38, 0, 1.36), (s * .75, -.03, 1.55), (s * 1.02, -.02, 1.80)], [.03, .024, .012], 6, prop), '#4a3524'), P(tube('a', [(s * .78, -.03, 1.57), (s * .98, .0, 1.55)], [.016, .007], 5, prop), '#4a3524')]
    ps.append(P(tube('sc', [(.33 * math.cos(a), .32 * math.sin(a), 1.62 + .02 * math.sin(a * 2)) for a in np.linspace(0, 2 * math.pi, 22, endpoint=False)], .068, 8, prop, closed=True), '#d8232f')); ps.append(P(box('sc', (.16, -.40, 1.40), (.13, .05, .44), prop, .015, rot=[('X', -12)]), '#d8232f')); done('snowman', ps)
    # Signs, gates, fences
    def post(x, h, r=.045, c=(.30, .22, .15)): return paint(tube('p', [(x, 0, -.4), (x, 0, h)], r, 7, prop), c)
    dia = [(0, .52), (.52, 0), (0, -.52), (-.52, 0)]
    def plate(pts, y, z, c, d=.03): n = len(pts); v = [(x, y + o, z + q) for o in (0, d) for x, q in pts]; o = new('pl', v, [tuple(range(n))[::-1] if False else tuple(range(n)), tuple(range(n, 2 * n))[::-1]] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)], prop, smooth=False); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return P(o, c)
    foot = lambda s, x, z, k: [(x + s * a * k, z + b * k) for a, b in ((-.10, -.24), (.06, -.26), (.13, -.10), (.15, .10), (.05, .19), (-.09, .17), (-.13, .02))]
    ps = [post(0, 2.5), plate([(a * 1.10, b * 1.10) for a, b in dia], -.06, 1.95, '#15181f'), plate(dia, -.075, 1.95, '#ffc21a')]
    for s, x, z in ((-1, -.13, -.10), (1, .14, .11)): ps.append(plate(foot(s, x, z, .62), -.085, 1.95, '#15181f', .012)); ps += [plate([(x + s * (.07 - .055 * i) + .028 * math.cos(a), z + .155 - .008 * i + .032 * math.sin(a)) for a in np.linspace(0, 6.28, 7)[:-1]], -.085, 1.95, '#15181f', .012) for i in range(4)]
    done('sign_bigfoot', ps)
    for nm, c in (('gate_red', '#e8202a'), ('gate_blue', '#1a62ff')): ps = [paint(tube('p', [(x, 0, -.3), (x, 0, 1.9)], .024, 7, prop), hexc(c)) for x in (-.42, .42)] + [P(box('f', (0, 0, 1.42), (.82, .012, .55), prop), c), P(box('f', (0, 0, 1.42), (.82, .016, .10), prop), (1, 1, 1))]; done(nm, ps)
    ps = [post(x, 1.45, .05) for x in (-1.8, 0, 1.8)]
    for i in range(16): x = -1.85 + 3.7 * i / 15; k = rng.uniform(.75, 1.1); ps.append(paint(box('s', (x, -.06, .66 + rng.uniform(-.03, .03)), (.085, .02, 1.15), prop, rot=[('Y', rng.uniform(-3, 3))]), np.array(hexc('#d9512a')) * k))
    for z in (.32, .98): ps.append(P(box('w', (0, -.045, z), (3.8, .015, .025), prop), '#39404a'))
    done('fence_snow', ps)
    # Chairlift: pylon with a cross arm and wheels, and a chair for four
    ps = [paint(tube('t', [(0, 0, -1), (0, 0, 11)], [.34, .20], 14, metal), (.9, .92, .95)), paint(box('arm', (0, 0, 10.9), (5.6, .28, .30), metal, .03), (.85, .87, .9)), P(box('num', (0, -.36, 3), (.7, .03, .7), prop, .01), '#ffc21a')]
    for s in (1, -1): ps.append(paint(box('bar', (s * 2.6, 0, 11.10), (.12, 1.9, .14), metal, .02), (.8, .82, .85))); ps += [P(tube('w', [(s * 2.6 - .05, y, 11.24), (s * 2.6 + .05, y, 11.24)], .15, 14, prop), '#1b1e24') for y in np.linspace(-.8, .8, 5)]
    for i in range(18): ps.append(paint(tube('l', [(-.18, -.33 + .005 * i, 1.4 + .5 * i), (.18, -.33 + .005 * i, 1.4 + .5 * i)], .015, 5, metal), (.8, .8, .8)))
    done('lift_pylon', ps, 2.); ps = [paint(tube('h', [(0, 0, 0), (0, 0, -.35), (0, .32, -.9), (0, .32, -1.75)], .035, 8, metal), (.9, .9, .9)), P(box('seat', (0, -.10, -2.25), (2.1, .48, .07), prop, .02), '#1f4fbf'), P(box('back', (0, .20, -1.90), (2.1, .06, .55), prop, .02, rot=[('X', -10)]), '#1f4fbf'), paint(tube('bar', [(-1.05, .26, -1.72), (-1.05, -.45, -1.80), (1.05, -.45, -1.80), (1.05, .26, -1.72)], .022, 7, metal), (.9, .9, .9)), paint(tube('top', [(-1.05, .30, -1.70), (1.05, .30, -1.70)], .03, 7, metal), (.9, .9, .9)), paint(tube('ft', [(-.9, -.42, -2.75), (.9, -.42, -2.75)], .022, 6, metal), (.8, .8, .8)), paint(tube('ft', [(0, -.42, -1.80), (0, -.42, -2.75)], .022, 6, metal), (.8, .8, .8))]; done('lift_chair', ps)
    # Log cabin with snow on the roof, lit windows and a chimney
    ps = []; W_, D_, Hw = 6.4, 5.2, 2.7
    def logs(ax, a, b, off, z0, z1, gap=None):
        z = z0 + .13
        while z < z1:
            for lo_, hi_ in ([(a, b)] if not gap or not gap[2] < z < gap[3] else [(a, gap[0]), (gap[1], b)]): e = .22; p0, p1 = ((lo_ - e * (lo_ == a), off, z), (hi_ + e * (hi_ == b), off, z)) if ax == 'x' else ((off, lo_ - e, z), (off, hi_ + e, z)); o = tube('lg', [p0, p1], .145, 8, wood); [setattr(q, 'uv', (q.uv[1] * .5, q.uv[0] * .5)) for q in o.data.uv_layers[0].data]; k = rng.uniform(.6, .95); ps.append(paint(o, (k, k * .93, k * .86)))
            z += .262
    logs('x', -W_ / 2, W_ / 2, -D_ / 2, 0, Hw, (-.55, .55, -.1, 2.1)); logs('x', -W_ / 2, W_ / 2, D_ / 2, 0, Hw); logs('y', -D_ / 2, D_ / 2, -W_ / 2, .13, Hw); logs('y', -D_ / 2, D_ / 2, W_ / 2, .13, Hw)
    ps.append(P(box('door', (0, -D_ / 2 + .04, 1.0), (1.05, .08, 2.1), prop), '#5a2f1c')); ov = .75; rh = 2.5
    for s in (-1, 1): gb = new('gb', [(-W_ / 2, s * D_ / 2, Hw), (W_ / 2, s * D_ / 2, Hw), (0, s * D_ / 2, Hw + rh)], [(0, 1, 2) if s < 0 else (0, 2, 1)], wood, smooth=False); ps.append(paint(planar(gb, .5), (.75, .70, .64)))
    for s in (1, -1):
        for th_, off, m, c in ((.12, 0, wood, (.55, .5, .46)), (.36, .20, snow, (1, 1, 1))): L_ = math.hypot(W_ / 2 + ov, rh + ov * rh / (W_ / 2)); o = box('rf', (0, 0, 0), (L_, D_ + 1.5 - .1 * (m == snow), th_), m, .02 if m == wood else .16, 3); an = math.atan2(rh, W_ / 2); V_ = co(o); V_[:, 0] -= L_ / 2 - .05; V_[:, 2] += off; ca, sa = math.cos(-an), math.sin(-an); V_ = np.stack([V_[:, 0] * ca + V_[:, 2] * sa * 1, V_[:, 1], -V_[:, 0] * sa * -1 * -1 + V_[:, 2] * ca], 1) if False else np.stack([V_[:, 0] * math.cos(an) - V_[:, 2] * math.sin(an), V_[:, 1], V_[:, 0] * math.sin(an) + V_[:, 2] * math.cos(an)], 1); V_[:, 0] *= s; V_[:, 2] += Hw + rh + .06; co(o, V_); (s < 0) and o.data.flip_normals(); ps.append(paint(planar(o, .5), c))
    for x, y, sx, sy in ((-1.9, -D_ / 2 - .13, 1.1, .06), (1.9, -D_ / 2 - .13, 1.1, .06), (W_ / 2 + .13, 0, .06, 1.3), (-W_ / 2 - .13, 0, .06, 1.3)): ps.append(P(box('wf', (x, y, 1.45), (sx + .22 * (sx > .1), sy + .22 * (sy > .1), 1.12), prop), '#3d2718')); o = box('w', (x + math.copysign(.035, x) * (sx < .1), y - .035 * (sy < .1), 1.45), (sx, sy, .90), glow); ps.append(paint(o, (1, 1, 1))); ps.append(P(box('wc', (x + math.copysign(.05, x) * (sx < .1), y - .05 * (sy < .1), 1.45), (max(.05, sx * .05), max(.05, sy * .05), .92), prop), '#3d2718'))
    ps += [P(box('ch', (1.6, .9, Hw + 2.2), (.75, .75, 2.2), prop, .03), '#6b6660'), P(box('ch', (1.6, .9, Hw + 3.4), (.9, .9, .20), snow, .07), (1, 1, 1))]; done('cabin', ps, 2.5)

names = {o.name: tris(o) for o in obs}; print(names)
vis = [o for o in obs if not re.search(r'_l\d$', o.name)]
for o in obs: o.hide_render = o not in vis
if GROUP != 'trees':
    x = 0
    for o in vis: w = o.dimensions.x; o.location.x = x + w / 2 - (co(o)[:, 0].max() + co(o)[:, 0].min()) / 2; x += w + .8
    W0 = x
else: W0 = 28
hgt = max(o.dimensions.z for o in vis)
if GROUP == 'ramps': views = ((.25, -1, .45), (.3, 1, .35))
else: views = ((.1, -1, .22),)
A_ = []; asp = 1500 / 520; shot(os.path.join(OUT, f'env_{GROUP}.jpg'), (0 if GROUP == 'trees' else W0 / 2, 0, hgt * .42), views, max(W0 / asp, hgt * 1.1) * 3.4, (1500, 520), 85, samples=16)
for o in obs: o.location = (0, 0, 0); o.hide_render = False
export(os.path.join(EXP, f'environment_{GROUP}_raw.glb'), obs); save(os.path.join(BL, 'environment', f'environment_{GROUP}.blend'))

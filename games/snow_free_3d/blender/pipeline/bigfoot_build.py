"""Bigfoot: a 3 m tall ape sculpted from melted balls, with fur grain, tufts, teeth and a jaw that opens.
Usage: bigfoot_build.py -- <folder for check pictures> [bake]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
OUT = args()[0]; BAKE = 'bake' in args(); clear(); rng = np.random.default_rng(4)
def lerp(a, b, t): return np.asarray(a, float) * (1 - t) + np.asarray(b, float) * t
def limb(p, r):
    o = []
    for (a, ra), (b, rb) in zip(zip(p, r), zip(p[1:], r[1:])):
        ra, rb = np.broadcast_to(ra, 3), np.broadcast_to(rb, 3); n = max(2, int(np.linalg.norm(np.subtract(b, a)) / (min(ra.min(), rb.min()) * .3)))
        for i in range(n + 1): o.append(ball('b', lerp(a, b, i / n), lerp(ra, rb, i / n), seg=16))
    return o
J = {'hips': (0, .03, 1.36), 'spine': (0, .04, 1.56), 'chest': (0, .03, 1.86), 'neck': (0, -.08, 2.42), 'head': (0, -.18, 2.52), 'jaw': (0, -.20, 2.56)}
for s, L in ((1, 'L'), (-1, 'R')): J |= {'clav' + L: (.10 * s, -.02, 2.34), 'arm' + L: (.46 * s, .02, 2.28), 'fore' + L: (.84 * s, .03, 1.76), 'hand' + L: (1.10 * s, -.10, 1.28), 'thigh' + L: (.21 * s, .02, 1.32), 'shin' + L: (.27 * s, -.05, .74), 'foot' + L: (.29 * s, .05, .17)}
J = {k: np.array(v, float) for k, v in J.items()}
body = []; face = []
# Trunk: pelvis, belly, barrel chest, back and neck muscles
body += limb([(0, .04, 1.32), (0, .02, 1.60), (0, .02, 1.90), (0, .04, 2.16)], [(.29, .23, .22), (.29, .235, .22), (.38, .27, .24), (.40, .27, .22)])
for s in (1, -1):
    body += [ball('pec', (.17 * s, -.17, 2.10), (.20, .13, .15), seg=20), ball('lat', (.30 * s, .10, 1.98), (.17, .19, .28), seg=20), ball('glute', (.15 * s, .17, 1.28), (.18, .16, .19), seg=20), ball('delt', (.47 * s, .01, 2.27), (.20, .19, .21), seg=20)]
    body += limb([(0, .10, 2.44), (.24 * s, .07, 2.38), (.44 * s, .04, 2.33)], [.17, .16, .15])
    a, e, h = J['arm' + 'LR'[s < 0]], J['fore' + 'LR'[s < 0]], J['hand' + 'LR'[s < 0]]
    body += limb([a, lerp(a, e, .5) + [0, -.02, 0], e, lerp(e, h, .3), lerp(e, h, .75), h], [.175, .165, .125, .142, .108, .088]) + [ball('bic', lerp(a, e, .5) + [-.03 * s, -.07, 0], (.115, .11, .17), seg=16)]
    k, f = J['shin' + 'LR'[s < 0]], J['foot' + 'LR'[s < 0]]; t = J['thigh' + 'LR'[s < 0]]
    body += limb([t + [0, 0, -.02], lerp(t, k, .5) + [.01 * s, -.03, 0], k + [0, -.01, 0], lerp(k, f, .35) + [0, .04, 0], lerp(k, f, .8), f], [.215, .195, .140, .148, .105, .100])
    # Hand: palm, four fingers, thumb. Foot: long, with toes.
    d = (h - e) / np.linalg.norm(h - e); sd = np.array([0, -1., 0]); sd -= d * (sd @ d); sd /= np.linalg.norm(sd); nn = np.cross(d, sd)
    face += limb([h, h + d * .14], [(.075, .092, .075), (.07, .10, .07)])
    for i in range(4):
        q = h + d * .17 + sd * (.090 - .061 * i); g = [0, .9, 1, .8][i] * .02; cu = -nn * s
        face += limb([q, q + d * (.10 + g) + cu * .02, q + d * (.17 + g * 1.5) + cu * .075, q + d * (.20 + g) + cu * .13], [.031, .029, .027, .021])
    q = h + d * .05 + sd * .085; face += limb([q, q + d * .07 + sd * .05, q + d * .13 + sd * .065 - nn * s * .03], [.040, .035, .028])
    face += limb([f + [0, .05, -.08], f + [.01 * s, -.14, -.085], f + [.02 * s, -.27, -.105]], [(.095, .10, .085), (.105, .10, .075), (.12, .08, .055)])
    for i in range(5): face += limb([f + [(.02 + s * 0) * s + (.092 - .046 * i) * -s, -.31 + .012 * i, -.115], f + [.02 * s + (.098 - .048 * i) * -s, -.40 + .016 * i, -.125]], [.042 - .004 * i, .036 - .004 * i])
# Head: high crown, brow ridge, cheeks, broad nose, muzzle
hd = J['head']; H = lambda x, y, z: hd + [x, y, z]
head = [ball('skull', H(0, -.02, .16), (.165, .20, .185), seg=28), ball('crest', H(0, .03, .29), (.085, .14, .10), seg=20), ball('muz', H(0, -.20, .055), (.125, .10, .075), seg=24), ball('nose', H(0, -.265, .118), (.052, .045, .040), seg=16), ball('nb', H(0, -.215, .165), (.040, .045, .07), seg=16), ball('occ', H(0, .10, .06), (.15, .14, .16), seg=20)]
head += limb([H(-.135, -.130, .218), H(-.075, -.205, .214), H(0, -.222, .190), H(.075, -.205, .214), H(.135, -.130, .218)], [.036, .046, .042, .046, .036])
for s in (1, -1): head += [ball('cheek', H(.105 * s, -.135, .095), (.055, .06, .055), seg=16), ball('nos', H(.036 * s, -.268, .104), (.026, .026, .022), seg=12), ball('ear', H(.170 * s, .01, .15), (.022, .035, .048), seg=12), ball('lip', H(.055 * s, -.250, .030), (.06, .04, .024), seg=14)]
jaw = [ball('jw', H(0, -.155, -.035), (.112, .105, .050), seg=24), ball('chin', H(0, -.215, -.045), (.075, .055, .050), seg=16)] + limb([H(-.115, -.05, .01), H(-.085, -.17, -.02), H(0, -.235, -.012), H(.085, -.17, -.02), H(.115, -.05, .01)], [.036, .032, .030, .032, .036])
def holes(o, cuts):
    for c in cuts: m = mod(o, 'BOOLEAN', object=c, operation='DIFFERENCE', solver='EXACT'); apply(o); bpy.data.objects.remove(c)
hs = remesh(join('head', head), .0085, 3); holes(hs, [ball('e', H(.064 * s, -.212, .158), (.036, .042, .023), seg=20) for s in (1, -1)] + [ball('n', H(.030 * s, -.302, .098), (.014, .022, .012), seg=12) for s in (1, -1)] + [ball('m', H(0, -.20, -.010), (.098, .12, .040), seg=24)]); hs = remesh(hs, .0085, 2)
js = remesh(join('jaw', jaw), .0085, 3); holes(js, [ball('m', H(0, -.165, .018), (.082, .105, .042), seg=24)]); js = remesh(js, .0085, 2)
bs = remesh(join('body', body), .021, 4); fs = remesh(join('hands', face), .0095, 2)
print('high', [len(o.data.vertices) for o in (hs, js, bs, fs)])
FUR = {}
def sculpt(o, furry, amp):
    """Muscle grain, then fur: ridges that run down the body, broken up in clumps."""
    P = co(o); N = normals(o); fr = furry(P, N); big = fbm(P, 5, 3, 1); a = np.arctan2(P[:, 1], P[:, 0]); clump = fbm(P * [1, 1, .35], 16, 3, 2); fine = fbm(P * [1, 1, .22], 46, 2, 3)
    wr = fbm(P, 30, 3, 9); co(o, P + N * (big * .012 + fr * (np.abs(clump) * -1 * amp + fine * amp * .55 + amp * .4) + (1 - fr) * wr * .004)[:, None])
    tone = np.clip(.5 + clump * .9 + big * .5, 0, 1)[:, None]; fur = np.array([.085, .038, .016]) * (1 - tone) + np.array([.30, .150, .068]) * tone; light = ss(-.12, -.30, P[:, 1])[:, None] * .0
    skin_ = np.array([.105, .066, .050]) * (1 + .35 * wr[:, None]); c = fur * fr[:, None] + skin_ * (1 - fr[:, None]); vcol(o, 'col', np.clip(c, 0, 1)); vcol(o, 'msk', np.stack([fr, .92 * fr + .55 * (1 - fr), fr * 0], 1)); FUR[o.name] = fr
def fhead(P, N):
    p = P - hd; f = ss(.13, .165, np.hypot(p[:, 0] * 1.05, (p[:, 2] - .10) * .92)) ; f = np.maximum(f, ss(-.09, -.02, p[:, 1])); return np.clip(np.maximum(f, ss(.235, .262, p[:, 2])), 0, 1)
sculpt(hs, fhead, .014); sculpt(js, lambda P, N: np.clip(np.maximum(ss(-.035, -.07, (P - hd)[:, 2]), ss(-.10, -.03, (P - hd)[:, 1])), 0, 1), .014)
sculpt(bs, lambda P, N: np.clip(1 - .55 * np.exp(-(((P[:, 0]) / .22) ** 2 + ((P[:, 2] - 2.08) / .15) ** 2)) * (P[:, 1] < -.1), 0, 1), .024)
def fhand(P, N):
    r = np.zeros(len(P))
    for L in 'LR': r = np.maximum(r, ss(.10, .02, np.linalg.norm(P - J['hand' + L], axis=1))); r = np.maximum(r, ss(.02, .10, P[:, 2]) * (P[:, 2] < .4) * ss(-.24, -.10, P[:, 1]))
    return r
sculpt(fs, fhand, .012)
M = {n: mat(n, c, r) for n, c, r in (('fur', (.17, .08, .036), .9), ('eye', (.9, .55, .08), .15), ('tooth', (.75, .70, .55), .35), ('pupil', (.01, .006, .004), .1), ('mouth', (.16, .012, .016), .35), ('tuft', (.17, .08, .036), .9))}
# Light meshes
low, high = [], []
for o, n, b in ((bs, 'body', 4200), (hs, 'head', 1900), (js, 'jaw', 700), (fs, 'hands', 4400)):
    lo = dup(o, n + '_low'); 
    for a in list(lo.data.color_attributes): lo.data.color_attributes.remove(a)
    lo.data.materials.clear(); lo.data.materials.append(M['fur']); decimate(lo, b); low.append(lo); high.append(o)
# Bones and weights: by distance to each bone's line, softened over the surface
PAR = {'hips': None, 'spine': 'hips', 'chest': 'spine', 'neck': 'chest', 'head': 'neck', 'jaw': 'head'}; TIP = {'hips': J['spine'], 'spine': J['chest'], 'chest': J['neck'], 'neck': J['head'], 'head': H(0, -.02, .34), 'jaw': H(0, -.25, -.03)}
for s, L in ((1, 'L'), (-1, 'R')):
    PAR |= {'clav' + L: 'chest', 'arm' + L: 'clav' + L, 'fore' + L: 'arm' + L, 'hand' + L: 'fore' + L, 'thigh' + L: 'hips', 'shin' + L: 'thigh' + L, 'foot' + L: 'shin' + L}
    d = J['hand' + L] - J['fore' + L]; TIP |= {'clav' + L: J['arm' + L], 'arm' + L: J['fore' + L], 'fore' + L: J['hand' + L], 'hand' + L: J['hand' + L] + d / np.linalg.norm(d) * .3, 'thigh' + L: J['shin' + L], 'shin' + L: J['foot' + L], 'foot' + L: J['foot' + L] + np.array([.02 * s, -.34, -.12])}
NAMES = list(PAR); rig = armature('bigfoot_rig', {n: (J[n], TIP[n], PAR[n]) for n in NAMES}); RAD = {'hips': .30, 'spine': .30, 'chest': .38, 'neck': .20, 'clav': .22, 'arm': .17, 'fore': .13, 'hand': .1, 'thigh': .2, 'shin': .14, 'foot': .12}
def weights(P, only=None):
    X = np.zeros((len(P), len(NAMES)))
    for j, n in enumerate(NAMES):
        if n in ('head', 'jaw') or (only and n not in only): continue
        a, b = J[n], TIP[n]; t = np.clip((P - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1); d = np.linalg.norm(P - a - np.outer(t, b - a), axis=1) / RAD[n.rstrip('LR')]
        side = 1 if n[-1] == 'L' else -1 if n[-1] == 'R' else 0; X[:, j] = np.exp(-(d ** 2) * 2.6) * (1 if not side else (P[:, 0] * side > -.02))
    return X / np.maximum(X.sum(1, keepdims=True), 1e-9)
def one(P, b): X = np.zeros((len(P), len(NAMES))); X[:, NAMES.index(b)] = 1; return X
WT = [smooth_field(low[0], weights(co(low[0])), 5), None, one(co(low[2]), 'jaw'), smooth_field(low[3], weights(co(low[3]), [b + L for b in ('hand', 'fore', 'foot', 'shin') for L in 'LR']), 2)]
p = co(low[1]) - hd; k = ss(-.02, .10, p[:, 2] - p[:, 1] * .4)[:, None]; WT[1] = one(p, 'head') * k + one(p, 'neck') * (1 - k)
unwrap(low, 72, .003); pack(low, .003)
# Tufts: cards with a picture of hair on them, lying down along the body. Their color comes with the vertices.
tv, tf, tu, tw, tc = [], [], [], [], []
for li, cnt, ln in ((0, 2300, .30), (1, 420, .15), (2, 130, .20), (3, 220, .13)):
    lo, hi = low[li], high[li]; me = lo.data; me.calc_loop_triangles(); P = co(lo); tr = np.array([t.vertices for t in me.loop_triangles]); A = np.linalg.norm(np.cross(P[tr[:, 1]] - P[tr[:, 0]], P[tr[:, 2]] - P[tr[:, 0]]), axis=1); A /= A.sum()
    X = co(hi); fr = FUR[hi.name]; T_ = BVHTree.FromObject(hi, bpy.context.evaluated_depsgraph_get()); hp = [q.vertices[0] for q in hi.data.polygons]; hc = np.empty(len(X) * 4); hi.data.color_attributes['col'].data.foreach_get('color', hc); hc = hc.reshape(-1, 4)[:, :3]
    for i in rng.choice(len(tr), size=cnt, p=A):
        w = rng.dirichlet((1, 1, 1)); q = w @ P[tr[i]]; loc, nn, fi, _ = T_.find_nearest(tuple(q)); vi = hp[fi]
        if fr[vi] < .6: continue
        nn = np.array(nn); down = np.array([0, .30, -1.]) if li != 1 else np.array([(q[0]) * 2.5, .9, -.75 if q[2] < hd[2] + .22 else .15]); down = down + rng.normal(0, .16, 3); down -= nn * (down @ nn); down /= np.linalg.norm(down) + 1e-6; sd = np.cross(nn, down); l_ = ln * rng.uniform(.7, 1.3); wd = l_ * .30; b = len(tv); c_ = hc[vi] * rng.uniform(.8, 1.35); u0 = rng.integers(4) / 4; lift = rng.uniform(.16, .34)
        for t in (0, .5, 1):
            c = q + down * l_ * t - nn * .012 * (t == 0) + nn * l_ * lift * math.sin(t * 2.2)
            for g in (-1, 1): tv.append(c + sd * g * wd * (1 - .25 * t) + nn * -.018 * abs(g)); tu.append((u0 + (.125 + g * .12), 1 - t * .98 - .01)); tw.append(w @ WT[li][tr[i]]); tc.append(c_ * (.55 + .75 * t))
        tf += [(b, b + 1, b + 3, b + 2), (b + 2, b + 3, b + 5, b + 4)]
tuft = new('tufts', tv, tf, M['tuft'], tu); vcol(tuft, 'Color', np.clip(tc, 0, 1)); tuft.data.color_attributes.active_color_index = 0
nt = M['tuft'].node_tree; i = nt.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(os.path.join(GAME, 'assets', 'textures', 'characters', 'bigfoot_fur.webp')); a_ = nt.nodes.new('ShaderNodeVertexColor'); a_.layer_name = 'Color'; nt.links.new(a_.outputs[0], bsdf(M['tuft']).inputs['Base Color']); nt.links.new(i.outputs[1], bsdf(M['tuft']).inputs['Alpha']); M['tuft'].use_backface_culling = False
# Eyes, teeth, tongue
ex = []
for s in (1, -1): ex.append((ball('eye', H(.064 * s, -.186, .158), .026, M['eye'], seg=16), 'head')); ex.append((ball('pupil', H(.062 * s, -.2065, .157), (.0095, .0065, .0095), M['pupil'], seg=10), 'head'))
def tooth(p, up, h, r): return tube('tooth', [np.array(p), np.array(p) + [0, 0, h * .5 * up], np.array(p) + [0, .004, h * up]], [r, r * .8, .001], 6, M['tooth'])
for i in range(9):
    a = (i - 4) / 4 * 1.05; big = abs(i - 4) == 2; ex.append((tooth(H(math.sin(a) * .083, -.178 - math.cos(a) * .068, .022), -1, .046 if big else .024, .0125 if big else .011), 'head')); ex.append((tooth(H(math.sin(a) * .077, -.168 - math.cos(a) * .062, -.006), 1, .038 if abs(i - 4) == 3 else .020, .0115), 'jaw'))
ex.append((ball('tongue', H(0, -.150, .000), (.050, .085, .016), M['mouth'], seg=16), 'jaw')); ex.append((ball('palate', H(0, -.120, .010), (.088, .10, .035), M['mouth'], seg=16), 'head'))
if BAKE:
    os.makedirs(EXP, exist_ok=True)
    for h in high: h.data.materials.clear(); h.data.materials.append(mat('plain'))
    hs_ = [[h] for h in high]; bake(low, hs_, 'NORMAL', 1024, os.path.join(EXP, 'bigfoot_normal.png'), .035, .08, 1, color=False); bake(low, hs_, 'AO', 1024, os.path.join(EXP, 'bigfoot_ao.png'), .035, .08, 20, color=False)
    for at in ('col', 'msk'):
        for h in high: h.data.materials.clear(); h.data.materials.append(emit_attr(h, at))
        bake(low, hs_, 'EMIT', 1024, os.path.join(EXP, f'bigfoot_{at}.png'), .035, .08, 1, color=at == 'col')
for o, X in zip(low, WT): skin(o, rig, NAMES, X)
skin(tuft, rig, NAMES, np.array(tw))
for o, b in ex: skin(o, rig, NAMES, one(co(o), b))
if BAKE:
    for n_ in ('fur',):
        nt = M[n_].node_tree; i = nt.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images['bigfoot_col.png']; nt.links.new(i.outputs[0], bsdf(M[n_]).inputs['Base Color'])
    nt = M['fur'].node_tree; i = nt.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images['bigfoot_normal.png']; nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(i.outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], bsdf(M['fur']).inputs['Normal'])
for h in high: h.hide_render = True
shot(os.path.join(OUT, 'bigfoot.jpg'), (0, 0, 1.45), ((0, -1, .08), (.8, -.7, .12), (.3, 1, .2)), 8.4, (460, 700), samples=12); shot(os.path.join(OUT, 'bigfoot_head.jpg'), (0, -.2, 2.62), ((0, -1, .0), (.8, -.7, .05)), 2.6, (560, 480), samples=12)
A = join('bigfoot', low + [o for o, _ in ex]); A.data.validate()
export(os.path.join(EXP, 'creature_bigfoot_raw.glb'), [rig, A, tuft], export_skins=True, export_vertex_color='ACTIVE')
for h in high: bpy.data.objects.remove(h)
save(os.path.join(BL, 'creatures', 'creature_bigfoot.blend'))

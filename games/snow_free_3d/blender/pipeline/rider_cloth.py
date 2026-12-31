"""Step 2 of the rider: grows a jacket and pants around the body and lets Blender's cloth simulation
put real folds in them. Writes blender/characters/rider_cloth.blend with the detailed garments."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
which = args()[0]; BEND = float(args()[2]) if len(args()) > 2 else 2.; GRAV = float(args()[3]) if len(args()) > 3 else .2; TAG = args()[4] if len(args()) > 4 else ''
D = np.load(os.path.join(BL, 'characters', 'rider_human.npz')); V, F, W = D['V'], D['F'], D['W']; B = list(D['bones']); H = {b: h for b, h in zip(B, D['H'])}; T = {b: t for b, t in zip(B, D['T'])}
clear()
def wsum(*keys): return sum(W[:, i] for i, b in enumerate(B) if any(b.startswith(k) for k in keys))
polys = [tuple(int(i) for i in f if i >= 0) for f in F]
def part(name, keep, grow):
    """The part of the body where keep is true, pushed out by grow metres."""
    b = new('tmp', V, polys); n = normals(b); P = V + n * np.asarray(grow)[:, None]
    idx = np.nonzero(keep)[0]; m = -np.ones(len(V), int); m[idx] = range(len(idx))
    o = new(name, P[idx], [tuple(m[list(f)]) for f in polys if all(m[i] >= 0 for i in f)]); bpy.data.objects.remove(b); return o
def lerp(a, b, t): return np.asarray(a) * (1 - t) + np.asarray(b) * t
def limb(name, pts, r): # a chain of balls close enough to melt together in the remesh
    obs = []
    for (a, ra), (b, rb) in zip(zip(pts, r), zip(pts[1:], r[1:])):
        n = max(2, int(np.linalg.norm(np.asarray(b) - a) / (min(ra, rb) * .28)))
        for i in range(n + 1): obs.append(ball('b', lerp(a, b, i / n), ra + (rb - ra) * i / n, seg=16))
    return join(name, obs)

if which == 'jacket':
    z = V[:, 2]
    parts = []
    for s, l in ((1, 'l'), (-1, 'r')):
        sh, el, wr = H['upperarm_' + l], H['lowerarm_' + l], H['hand_' + l]
        parts.append(limb('arm', [sh + [-.035 * s, .004, -.012], lerp(sh, el, .45), el + [0, .008, 0], lerp(el, wr, .5), lerp(el, wr, .93)], [.088, .078, .069, .064, .057]))
    # The trunk: stacked ellipses, wider and longer than the body, straight at the hem.
    rings = [(.80, .186, .150, .004), (.86, .196, .158, .002), (.95, .190, .152, .004), (1.06, .176, .138, .010), (1.18, .180, .138, .010), (1.30, .192, .143, .010), (1.38, .188, .136, .010), (1.445, .150, .115, .006), (1.49, .100, .092, -.002), (1.53, .078, .080, -.012), (1.575, .080, .083, -.022)]
    v, f = [], []; S = 40
    for (zz, rx, ry, cy) in rings:
        for k in range(S):
            t = 2 * math.pi * k / S; c, sn = math.cos(t), math.sin(t); e = 2.5
            q = (abs(c) ** e + abs(sn) ** e) ** (-1 / e); v.append((c * q * rx, cy + sn * q * ry, zz))
    for i in range(len(rings) - 1):
        for k in range(S): f.append((i * S + k, i * S + (k + 1) % S, (i + 1) * S + (k + 1) % S, (i + 1) * S + k))
    f += [tuple(range(S))[::-1], tuple((len(rings) - 1) * S + k for k in range(S))]
    trunk = new('trunk', v, f); mod(trunk, 'SUBSURF', levels=2); apply(trunk); parts.append(trunk)
    # A hood lying on the back of the shoulders.
    parts.append(limb('hood', [(-.10, .045, 1.475), (-.075, .115, 1.445), (0, .145, 1.425), (.075, .115, 1.445), (.10, .045, 1.475)], [.042, .055, .062, .055, .042]))
    g = remesh(join('jacket', parts), .0085, 6)
    P = co(g); x, y, z = P.T
    armd = np.minimum(*[np.linalg.norm(P - H['hand_' + l], axis=1) for l in 'lr'])
    pin = np.maximum.reduce([ss(.835, .805, z), ss(1.535, 1.56, z), ss(.10, .055, armd)])
    grow, press, frames = -.12, 3.2, 30
else:
    parts = []
    for s, l in ((1, 'l'), (-1, 'r')):
        hp, kn, an = H['thigh_' + l], H['calf_' + l], H['foot_' + l]
        parts.append(limb('leg', [hp + [-.012 * s, .012, .03], lerp(hp, kn, .5), kn + [0, -.006, 0], lerp(kn, an, .5), lerp(kn, an, .80), an + [0, -.012, .075]], [.122, .112, .097, .094, .100, .104]))
    parts.append(limb('seat', [(-.075, .022, .955), (.075, .022, .955)], [.128, .128])); parts.append(limb('waist', [(-.06, .012, 1.05), (.06, .012, 1.05)], [.118, .118]))
    g = remesh(join('pants', parts), .0085, 6)
    P = co(g); x, y, z = P.T
    pin = np.maximum(ss(1.05, 1.10, z), ss(.085, .06, z) * .9)
    grow, press, frames = -.12, 2.6, 30
print('high', which, len(P))
col = part('body', np.ones(len(V), bool), np.full(len(V), .002)); remesh(col, .014, 1); mod(col, 'COLLISION'); col.collision.thickness_outer = .004; col.collision.cloth_friction = 12
vg = g.vertex_groups.new(name='pin')
for i in np.nonzero(pin > .01)[0]: vg.add([int(i)], float(pin[i]), 'REPLACE')
c = mod(g, 'CLOTH'); s = c.settings
s.quality = 5; s.mass = .25; s.vertex_group_mass = 'pin'; s.pin_stiffness = 1; s.tension_stiffness = 18; s.compression_stiffness = 18; s.shear_stiffness = 6; s.bending_stiffness = BEND
s.tension_damping = 12; s.compression_damping = 12; s.shear_damping = 8; s.air_damping = 3
s.shrink_min = grow; s.use_pressure = True; s.uniform_pressure_force = press; s.effector_weights.gravity = GRAV
c.collision_settings.use_self_collision = False; c.collision_settings.distance_min = .003
sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = frames; c.point_cache.frame_end = frames
import time; t0 = time.time()
for fr in range(1, frames + 1): sc.frame_set(fr)
print('sim', round(time.time() - t0, 1), 's')
apply(g); mod(g, 'SMOOTH', factor=.4, iterations=2); apply(g)
bpy.data.objects.remove(col)
g.data.materials.append(mat('red' if which == 'jacket' else 'black', (.55, .02, .02) if which == 'jacket' else (.03, .03, .035), .6))
np.savez_compressed(os.path.join(BL, 'characters', f'_{which}{TAG}.npz'), V=co(g), F=np.array([list(p.vertices) + [-1] * (4 - len(p.vertices)) for p in g.data.polygons if len(p.vertices) < 5]))
shot(args()[1], (0, 0, 1.2 if which == 'jacket' else .55), dist=2.6, size=(420, 480))

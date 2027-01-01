# Stones, mushrooms and a mossy log, all on one texture. Runs in WASD Engine's blender_build_models
# (its wasd_model library unwraps, bakes and exports). See README.md, "Asset pipeline".
from wasd_model import *
import random
options(density=230, max_atlas=2048, tris=15000, ao=.6)
stone = material('stone', '#a09a90', scale=1.3, wear=.35, dirt=.55, bump=1.3)
pale = material('stone', '#b5ab9b', scale=1.6, wear=.3, dirt=.5, bump=1.3)
slate = material('stone', '#838488', scale=1.1, wear=.4, dirt=.5, bump=1.4)
bark = material('bark', '#6b5138', scale=1.4, axis='x')
wood = material('wood', '#b58b5c', scale=1.5, axis='x')
cap = material('skin', '#c4482e', scale=2.2, wear=.05, dirt=.15, rough=.38, bump=.4)
stem = material('plain', '#efe4cf', wear=0, dirt=.4, rough=.8)
MOSS, LICHEN = '#5c7d28', '#a9ad6e'

def wob(p, s, k):
    return np.sin(p[:, 0] * s + k) * np.sin(p[:, 1] * s * 1.3 + k * 2.1) + .5 * np.sin(p[:, 0] * s * 2.7 - k) * np.sin((p[:, 2] + p[:, 1]) * s * 2.3 + k)

def mossy(ob, k, amount=.85, up=.55):
    tint(ob, MOSS, lambda p, n: smoothstep(up, up + .3, n[:, 2] + .30 * wob(p, 7, k)) * smoothstep(-.1, .55, wob(p, 4.5, k + 1)), amount)
    tint(ob, LICHEN, lambda p, n: smoothstep(.75, 1.0, wob(p, 13, k + 3)) * smoothstep(-.2, .4, n[:, 2]), .55)
    tint(ob, '#3d4a1e', lambda p, n: smoothstep(.10, -.02, p[:, 2] - .02 * wob(p, 9, k)), .6)

# flagstones for the paths: flat on top, uneven outlines. About 0.6 m across.
for i in range(6):
    r = random.Random(40 + i)
    k = r.choice([5, 6, 6, 7])
    pts = []
    for j in range(k):
        a = 2 * math.pi * (j + r.uniform(-.22, .22)) / k
        d = r.uniform(.27, .345)
        pts.append((d * math.cos(a), d * math.sin(a) * r.uniform(.86, 1.05)))
    ob = extrude(f'flag_{i + 1}', pts, .15, at=(i * 1.2, 0, .02), rot=(90, 0, 0), bevel=.022, segments=3, mat=[stone, pale, slate][i % 3])
    dent(ob, .010, .16, seed=i)
    tint(ob, MOSS, lambda p, n, q=i: smoothstep(.02, -.02, n[:, 2] - .72 - .25 * wob(p, 9, q)) * smoothstep(-.4, .5, wob(p, 6, q + 2)), .8)
    tint(ob, LICHEN, lambda p, n, q=i: smoothstep(.8, 1.05, wob(p, 15, q + 5)), .5)
    part(ob, (i * 1.2, 0, 0))

# rocks and boulders
for i, (size, m) in enumerate([((.34, .28, .22), stone), ((.55, .42, .34), slate), ((.8, .62, .46), pale), ((1.25, 1.0, .85), stone), ((2.3, 1.8, 1.35), slate)]):
    x = i * 2.6
    ob = rock(f'rock_{i + 1}', size, at=(x, 3.5, size[2] * .36), seed=11 + i * 7, mat=m)
    smooth(ob, 1)
    dent(ob, size[0] * .035, size[0] * .28, seed=i)
    mossy(ob, i * 1.7)
    part(ob, (x, 3.5, 0))

# mushrooms
for i, (h, r) in enumerate([(.13, .062), (.085, .045)]):
    x = i * .8
    a = tube('s', [(x, 6.5, -.02), (x + .006, 6.5, h * .5), (x + .012, 6.5, h)], [r * .30, r * .22, r * .20], sides=10, mat=stem)
    c = lathe('c', [(0, .0), (r * .5, -.006), (r * .92, -.004), (r, .006), (r * .92, r * .34), (r * .62, r * .62), (r * .26, r * .74), (0, r * .76)], at=(x + .012, 6.5, h), rot=(6, 8, 0), sides=20, mat=cap)
    tint(c, '#fff4df', lambda p, n, q=i: smoothstep(.62, .72, wob(p, 95, q + 1)) * smoothstep(.1, .3, n[:, 2]), .95)
    tint(c, '#e9dcc4', lambda p, n: smoothstep(-.3, -.6, n[:, 2]), .95)
    m = join(f'mushroom_{i + 1}', [a, c])
    part(m, (x, 6.5, 0))

# a fallen log
L = tube('l', [(-.9, 9, .17), (-.3, 9.03, .18), (.4, 9, .17), (.95, 8.96, .19)], [.20, .185, .18, .165], sides=16, mat=bark)
dent(L, .022, .16, seed=4)
paint(L, wood, lambda p, n: np.abs(n[:, 0]) > .8)
b = tube('b', [(.1, 8.94, .26), (.22, 8.80, .46), (.30, 8.76, .62)], [.06, .045, .028], sides=9, mat=bark)
log = join('log_1', [L, b])
tint(log, MOSS, lambda p, n: smoothstep(.35, .75, n[:, 2] + .3 * wob(p, 6, 2)) * smoothstep(-.3, .4, wob(p, 4, 1)), .9)
part(log, (0, 9, 0))

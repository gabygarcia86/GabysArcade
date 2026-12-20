"""Doors, elevators, stairs, windows and the starting room's modular pieces."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_style import *

ME = '9aa0a8'


def door():
    """Opening 1.0 x 2.1 m, wall 0.2 m thick, centered on the wall. Leaf turns about its hinge. Like the elevator and window, no two bars of the frame overlap."""
    f, w, me = m('metal', '4a4f58', 'DoorFrame'), m('wood', 'a8743f', 'Door'), m('metal', 'c3c8ce')
    P = [rbox(f's{s}', (.08, .24, 2.18), (s * .54, 0, 1.09), r=.008, mat=f) for s in (1, -1)] + [rbox('t', (1.0, .24, .08), (0, 0, 2.14), r=.008, mat=f)]
    P += [rbox(f'st{s}', (.02, .03, 2.1), (s * .495, .045, 1.05), r=.003, mat=f) for s in (1, -1)] + [rbox('th', (1.0, .2, .012), (0, 0, .006), r=.003, mat=me)]
    part(join('Frame', P), (0, 0, 0))
    leaf = rbox('lf', (.97, .045, 2.07), (0, 0, 1.05), r=.004, mat=w)
    L = [leaf]
    for y in (1, -1):
        L += [rbox(f'p{y}{i}', (.7, .012, h), (0, y * .024, z), r=.005, mat=w) for i, (z, h) in enumerate([(.5, .62)])]
        L += [rbox(f'kp{y}', (.9, .006, .16), (0, y * .024, .13), r=.002, mat=me), rbox(f'hp{y}', (.05, .008, .2), (.41, y * .026, 1.02), r=.004, mat=me), tube(f'h{y}', [(.41, y * .025, 1.05), (.41, y * .075, 1.05), (.28, y * .078, 1.05)], .011, sides=10, mat=me), cylinder(f'ky{y}', .012, .012, (.41, y * .032, .97), (90, 0, 0), sides=12, mat=m('metal', '3a3f47'))]
    L += [cylinder(f'hg{i}', .012, .1, (-.488, -.024, z), sides=10, mat=me) for i, z in enumerate((.3, 1.05, 1.8))]
    part(join('Leaf', L), (-.485, 0, 0))


def elevator():
    """Opening 1.3 x 2.15 m. DoorL and DoorR slide apart along x. The top bar ends at the posts: overlapping, they flicker."""
    s, d = m('metal', 'b9bec6'), m('metal', '3a3f47')
    P = [rbox(f's{x}', (.14, .28, 2.31), (x * .72, 0, 1.155), r=.01, mat=s) for x in (1, -1)] + [rbox('t', (1.3, .28, .16), (0, 0, 2.23), r=.01, mat=s), rbox('in', (.36, .02, .1), (0, -.145, 2.23), r=.006, mat=m('plastic', '101216')), rbox('th', (1.3, .24, .014), (0, 0, .007), r=.003, mat=d)]
    part(join('Frame', P), (0, 0, 0))
    for x, n in ((1, 'DoorR'), (-1, 'DoorL')):
        part(join(n, [rbox('l', (.66, .03, 2.14), (x * .33, 0, 1.08), r=.004, mat=s), rbox('g', (.5, .034, 1.7), (x * .33, 0, 1.12), r=.006, mat=m('metal', 'cdd2d9')), rbox('e', (.012, .036, 2.12), (x * .008, 0, 1.08), r=.002, mat=d)]), (0, 0, 0))
    B = [rbox('b', (.12, .03, .26), (1.0, -.115, 1.15), r=.008, mat=s)] + [cylinder(f'c{i}', .022, .014, (1.0, -.135, 1.19 - i * .08), (90, 0, 0), sides=18, mat=m('glow', 'ffb52e')) for i in range(2)]
    part(join('Buttons', B), (0, 0, 0))


def elevator_panel():
    """Floor selection panel for the inside of the car. Origin on the wall."""
    s = m('metal', 'c9ced6')
    P = [rbox('b', (.34, .03, .9), (0, -.015, 0), r=.01, mat=s), rbox('d', (.26, .012, .13), (0, -.032, .33), r=.004, mat=m('plastic', '0c0e12'))]
    P += [cylinder(f'b{i}', .032, .02, (-.06 + (i % 2) * .12, -.035, .17 - (i // 2) * .1), (90, 0, 0), sides=20, bevel=.004, mat=m('glow', 'ffe2a0' if i else 'ff6a4a')) for i in range(8)]
    part(join('Panel', P), (0, 0, 0))


def stairs():
    """One straight flight: 2 m wide, climbs 3 m over 5 m toward +Y."""
    c, n, me = m('rubber', '8f959d'), m('rubber', 'f2c230'), m('metal', '3a3f47')
    P = []; N = 18
    for i in range(N):
        P += [rbox(f's{i}', (2.0, 5 / N + .02, 3 / N), (0, (i + .5) * 5 / N, (i + .5) * 3 / N), r=.006, mat=c), box(f'n{i}', (1.96, .035, .006), (0, i * 5 / N + .02, (i + 1) * 3 / N + .002), mat=n)]
    side = extrude('sd', [(0, -.02), (5, 2.98), (5, 2.6), (.6, -.02)], 1.96, (0, 0, 0), (0, 0, 90), bevel=0, mat=c)
    P.append(side)
    for s in (1, -1):
        P += [tube(f'r{s}', [(s * .95, 0, .95), (s * .95, 5, 3.95), (s * .95, 5.3, 3.95)], .028, sides=10, mat=m('wood', 'a8743f'))] + [cylinder(f'p{s}{i}', .014, .95, (s * .95, .15 + i * .78, .15 * .6 + i * .78 * .6 + .48), sides=8, mat=me) for i in range(7)]
    part(join('Stairs', P), (0, 0, 0))


def window():
    """1.6 x 1.4 m window with blinds and a painted skyline glow behind. Origin at the sill center."""
    f, b = m('plastic', 'eef0f0'), m('plastic', 'f7f6f2')
    P = [rbox(f'v{x}', (.06, .1, 1.38), (x * .8, -.03, .75), r=.008, mat=f) for x in (1, -1, 0)] + [rbox(f'h{z}', (1.66, .1, .06), (0, -.03, z), r=.008, mat=f) for z in (.03, 1.47)] + [rbox('sl', (1.8, .2, .04), (0, -.08, -.01), r=.01, mat=f), rbox('hd', (1.6, .07, .07), (0, -.09, 1.45), r=.01, mat=b)]
    P += [rbox(f'b{i}', (1.54, .05, .003), (0, -.09, 1.38 - i * .052), (32, 0, 0), r=.001, mat=b) for i in range(15)] + [cylinder(f'c{x}', .0025, .8, (x * .6, -.09, 1.02), sides=4, mat=b) for x in (1, -1)]
    part(join('Window', P), (0, 0, 0))
    part(box('Sky', (1.56, .01, 1.42), (0, .0, .75), bevel=0, mat=m('glow', 'bfe0ff', 'Sky')), (0, 0, 0))


def light_panel():
    """Recessed 1.2 x 0.6 fluorescent troffer. Origin on the ceiling, facing down."""
    f = m('metal', 'dfe3e8')
    P = [rbox(f'x{s}', (1.24, .05, .035), (0, s * .31, -.012), r=.006, mat=f) for s in (1, -1)] + [rbox(f'y{s}', (.05, .62, .035), (s * .6, 0, -.012), r=.006, mat=f) for s in (1, -1)] + [rbox(f'l{i}', (.008, .58, .022), (-.45 + i * .15, 0, -.012), r=.001, mat=f) for i in range(7)]
    part(join('Frame', P), (0, 0, 0))
    part(box('Glow', (1.18, .58, .006), (0, 0, -.004), bevel=0, mat=m('glow', 'ffffff', 'Tube')), (0, 0, 0))


def vent():
    g, d = m('metal', 'b9bec6'), m('plastic', '14161a')
    P = [rbox(f'x{s}', (.7, .04, .05), (0, -.02, s * .22), r=.008, mat=g) for s in (1, -1)] + [rbox(f'y{s}', (.05, .04, .48), (s * .33, -.02, 0), r=.008, mat=g) for s in (1, -1)] + [box('bk', (.64, .01, .42), (0, -.004, 0), mat=d)] + [rbox(f'l{i}', (.6, .03, .004), (0, -.022, -.16 + i * .055), (35, 0, 0), r=.001, mat=g) for i in range(7)]
    part(join('Vent', P), (0, 0, 0))


def duct():
    """2 m of ceiling duct along x."""
    g = m('metal', 'a9b0ba')
    P = [rbox('b', (2.0, .62, .48), (0, 0, 0), r=.012, mat=g)] + [rbox(f'f{x}', (.05, .68, .54), (x, 0, 0), r=.008, mat=g) for x in (-.97, .97)] + [tube(f'x{y}', [(-.9, y * .312, -.2), (.9, y * .312, .2)], .006, sides=4, mat=g) for y in (1, -1)] + [rbox(f'h{x}', (.02, .02, 1.0), (x * .6, .2, .7), r=.002, mat=m('metal', '3a3f47')) for x in (1, -1)]
    part(join('Duct', P), (0, 0, 0))


# ---- the starting room, after references/starting_room ----
def coffer():
    """One 2 x 2 m cell of the coffered ceiling: sloped white sides up to a light, 0.45 m deep."""
    w, e = m('plastic', 'eceeeb'), m('plastic', 'c9d6cb')
    out, inn, h = 1.0, .58, .45
    P = []
    for k in range(4):
        a = math.radians(k * 90)
        q = extrude(f'q{k}', [(-out, 0), (out, 0), (inn, 1), (-inn, 1)], .02, (0, 0, 0), bevel=0, mat=w)
        dent(q, 0, 1.2)

        def slope(p, a=a):
            y = -(out + (inn - out) * p[:, 2]) + p[:, 1]; z = p[:, 2] * h
            return np.column_stack([p[:, 0] * math.cos(a) - y * math.sin(a), p[:, 0] * math.sin(a) + y * math.cos(a), z])
        warp(q, slope); P.append(q)
    P += [rbox(f'r{k}', (2.0, .035, .05), (math.sin(math.radians(k * 90)) * 1.0, -math.cos(math.radians(k * 90)) * 1.0, .0), (0, 0, k * 90), r=.006, mat=e) for k in range(4)]
    part(join('Coffer', P), (0, 0, 0))
    part(box('Glow', (1.2, 1.2, .01), (0, 0, .45), bevel=0, mat=m('glow', 'ffffff', 'Tube')), (0, 0, 0))


def wall_panel():
    """1 m of the white paneled wall, 2.5 m tall: navy skirting, vent strip, hairline gap. Front faces -Y."""
    w, nv = m('plastic', 'f4f4f1'), m('plastic', '1f2f4c')
    P = [rbox('p', (.988, .04, 2.12), (0, 0, 1.2), r=.004, mat=w), rbox('g', (1.0, .02, 2.14), (0, .012, 1.2), r=.001, mat=m('plastic', '3a3f47')), rbox('sk', (1.0, .055, .14), (0, -.004, .07), r=.004, mat=nv)]
    P += [rbox('vt', (1.0, .03, .2), (0, 0, 2.37), r=.003, mat=nv), rbox('v1', (1.0, .05, .025), (0, -.002, 2.275), r=.003, mat=w), rbox('v2', (1.0, .05, .03), (0, -.002, 2.485), r=.003, mat=w)] + [rbox(f'sl{i}', (.98, .012, .006), (0, -.018, 2.315 + i * .025), r=.001, mat=m('plastic', '35507a')) for i in range(6)] + [rbox(f'j{x}', (.012, .04, .2), (x, -.004, 2.37), r=.001, mat=w) for x in (-.494, 0)]
    part(join('Panel', P), (0, 0, 0))


def slat_panel():
    """1 m of dark vertical slats between floor and vent strip."""
    s, nv = m('plastic', '20242c'), m('plastic', '1f2f4c')
    P = [box('bk', (1.0, .01, 2.5), (0, .02, 1.25), mat=m('plastic', '7d9a86'))] + [rbox(f's{i}', (.04, .06, 2.14), (-.45 + i * .1, -.008, 1.2), r=.004, mat=s) for i in range(10)] + [rbox('sk', (1.0, .055, .14), (0, -.004, .07), r=.004, mat=nv), rbox('vt', (1.0, .03, .2), (0, 0, 2.37), r=.003, mat=nv)] + [rbox(f'sl{i}', (.98, .012, .006), (0, -.018, 2.315 + i * .025), r=.001, mat=m('plastic', '35507a')) for i in range(6)]
    part(join('Slats', P), (0, 0, 0))


def divider():
    """Dark green privacy screen with a white frame, 1.7 x 1.35 m."""
    P = [rbox('p', (1.62, .05, .95), (0, 0, .87), r=.012, mat=m('fabric', '1f4a33')), rbox('f', (1.7, .035, 1.03), (0, 0, .87), r=.016, seg=2, mat=m('plastic', 'f1f0ec')), rbox('b', (.3, .1, .36), (-.6, 0, .18), r=.015, mat=m('plastic', 'f1f0ec')), rbox('b2', (.3, .1, .36), (.6, 0, .18), r=.015, mat=m('plastic', 'f1f0ec'))]
    part(join('Divider', P), (0, 0, 0))


def floor_mat():
    """The puddle-shaped chair mat."""
    pts = [(math.cos(a) * (.62 + .07 * math.sin(a * 3 + 1) + .05 * math.cos(a * 2)), math.sin(a) * (.48 + .05 * math.sin(a * 2 + .5))) for a in [i * 2 * math.pi / 40 for i in range(40)]]
    part(extrude('Mat', pts, .008, (0, 0, .005), (90, 0, 0), bevel=.002, mat=m('gloss', '3a4440')), (0, 0, 0))


def tick_clock():
    """The minimalist clock: only ticks and hands on the wall. Origin at the center."""
    me = m('metal', 'a9b0ba')
    P = [rbox(f't{i}', (.012, .012, .09 if i % 3 == 0 else .06), (math.sin(math.radians(i * 30)) * .3, -.006, math.cos(math.radians(i * 30)) * .3), (0, i * 30, 0), r=.002, mat=me) for i in range(12)] + [cylinder('c', .025, .02, (0, -.01, 0), (90, 0, 0), sides=18, mat=me)]
    part(join('Face', P), (0, 0, 0))
    part(rbox('Hour', (.018, .006, .15), (0, -.022, .065), r=.002, mat=me), (0, 0, 0)); part(rbox('Minute', (.012, .006, .23), (0, -.03, .1), r=.002, mat=me), (0, 0, 0)); part(rbox('Second', (.004, .004, .26), (0, -.036, .1), r=.001, mat=m('gloss', 'd2342c')), (0, 0, 0))


MODELS = {k: v for k, v in list(globals().items()) if k in '''door elevator elevator_panel stairs window light_panel vent duct coffer wall_panel slat_panel divider floor_mat tick_clock'''.split()}
if __name__ == '__main__':
    run(MODELS)

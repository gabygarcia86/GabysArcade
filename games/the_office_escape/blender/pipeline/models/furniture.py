"""Office furniture. Fronts face -Y (+Z in the game). Origins are on the floor."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_style import *

OAK, WAL = 'd2a468', '7a4a2c'


def handle(n, at, w=.12, rot=(0, 0, 0), mat=None):
    x, y, z = at
    return tube(n, [(x - w / 2, y, z), (x - w / 2, y - .022, z), (x + w / 2, y - .022, z), (x + w / 2, y, z)], .006, sides=6, mat=mat or m('metal', 'b9bec6'))


def desk():
    """1.6 x 0.8 desk; sit on the +Y side, so the modesty panel faces the room."""
    w, me, dk = m('wood', OAK), m('metal', '4a4f58'), m('plastic', '30343b')
    top = rbox('top', (1.6, .8, .035), (0, 0, .7325), r=.008, mat=w)
    edge = rbox('edge', (1.61, .81, .01), (0, 0, .712), r=.003, mat=dk)
    panel = rbox('pan', (1.3, .018, .42), (-.05, -.33, .48), r=.004, mat=w)
    legs = [rbox(f'l{x}{y}', (.05, .05, .71), (x * .75, y * .35, .355), r=.008, mat=me) for x in (1, -1) for y in (1, -1)]
    rail = [rbox(f'r{x}', (.04, .66, .04), (x * .75, 0, .06), r=.008, mat=me) for x in (1, -1)]
    ped = rbox('ped', (.4, .6, .56), (.5, .04, .42), r=.008, mat=m('metal', 'c9ccd2'))
    dr = [rbox(f'd{i}', (.37, .02, z2), (.5, .345, z), r=.005, mat=m('metal', 'd8dbe0')) for i, (z, z2) in enumerate([(.62, .13), (.475, .13), (.27, .24)])]
    hn = [box(f'h{i}', (.11, .018, .014), (.5, .36, z), mat=me) for i, z in enumerate([.645, .5, .35])]
    gr = cylinder('gr', .035, .006, (-.55, .28, .752), sides=16, mat=dk)
    part(join('Desk', [top, edge, panel, *legs, *rail, ped, *dr, *hn, gr]), (0, 0, 0))


def desk_exec():
    w, w2, g = m('wood', WAL), m('wood', '5d3620'), m('metal', 'c9a24a')
    top = rbox('top', (2.2, 1.05, .06), (0, 0, .77), r=.018, seg=3, mat=w)
    lip = rbox('lip', (2.12, .97, .03), (0, 0, .727), r=.008, mat=w2)
    blot = rbox('blot', (.9, .5, .006), (0, .1, .803), r=.003, mat=m('rubber', '234034'))
    P = [rbox(f'p{s}', (.55, .86, .68), (s * .74, 0, .37), r=.012, mat=w) for s in (1, -1)]
    P += [rbox(f'b{s}', (.6, .92, .06), (s * .74, 0, .03), r=.012, mat=w2) for s in (1, -1)]
    fr = rbox('fr', (.95, .04, .6), (0, -.33, .41), r=.008, mat=w)
    ins = [rbox(f'i{x}', (.4, .02, .48), (x, -.43, .39), r=.012, mat=w2) for x in (-.74, .74)] + [rbox('im', (.72, .02, .44), (0, -.352, .41), r=.012, mat=w2)]
    ins += [rbox(f'j{x}', (.32, .02, .4), (x, -.436, .39), r=.016, mat=w) for x in (-.74, .74)]
    kn = [sphere(f'k{s}{i}', .018, (s * .74, .445, z), sides=12, mat=g) for s in (1, -1) for i, z in enumerate((.2, .4, .58))]
    dr = [rbox(f'd{s}{i}', (.46, .02, .17), (s * .74, .43, z), r=.008, mat=w2) for s in (1, -1) for i, z in enumerate((.2, .4, .58))]
    part(join('Desk', [top, lip, blot, *P, fr, *ins, *kn, *dr]), (0, 0, 0))


def desk_retro():
    """The white floating-drawer desk of the starting room."""
    wh, nv = m('plastic', 'f1f0ec'), m('plastic', '20304e')
    top = rbox('top', (1.7, .8, .06), (0, 0, .73), r=.018, seg=3, mat=wh)
    ped = rbox('ped', (.46, .72, .42), (.6, .02, .49), r=.022, seg=3, mat=wh)
    gap = [rbox('g1', (.4, .006, .006), (.6, .384, .52), r=.001, mat=m('plastic', '9a9a98'))]
    leg = [rbox('lg', (.07, .6, .68), (-.78, 0, .36), r=.02, mat=wh), rbox('lg2', (.07, .5, .3), (.6, 0, .15), r=.02, mat=wh)]
    foot = [rbox('ft', (.1, .72, .03), (-.78, 0, .015), r=.01, mat=nv), rbox('ft2', (.1, .66, .03), (.6, 0, .015), r=.01, mat=nv)]
    pen = [cylinder(f'c{i}', .014, .03, (-.35 + i * .07, .26, .775), sides=12, bevel=.003, mat=m('gloss', c)) for i, c in enumerate(('2c4fa0', 'c23a3a', '2c4fa0'))]
    part(join('Desk', [top, ped, *gap, *leg, *foot, *pen]), (0, 0, 0))


def chair_office():
    f, p, me = m('fabric', '2c3038', 'Seat'), m('plastic', '1d2025'), m('metal', '8a9099')
    seat = blob('seat', [ball((0, 0, .47), (.25, .24, .045)), ball((0, -.1, .475), (.24, .15, .04)), ball((.1, .06, .47), (.16, .18, .045)), ball((-.1, .06, .47), (.16, .18, .045))], res=.02, mat=f)
    back = blob('back', [ball((0, .25, .86), (.22, .04, .22)), ball((0, .235, .72), (.2, .045, .12)), ball((0, .26, .98), (.19, .035, .1))], res=.02, mat=f)
    sp = tube('sp', [(0, .12, .42), (0, .28, .44), (0, .31, .6), (0, .29, .8)], [.025, .025, .022, .018], sides=8, mat=p)
    pan = rbox('pan', (.3, .3, .025), (0, 0, .43), r=.008, mat=p)
    arms = []
    for s in (1, -1):
        arms += [tube(f'a{s}', [(s * .18, .06, .42), (s * .29, .06, .43), (s * .3, .05, .64)], .014, sides=8, mat=p), rbox(f'ap{s}', (.055, .25, .03), (s * .3, 0, .66), r=.012, seg=3, mat=p)]
    part(join('Seat', [seat, back, sp, pan, *arms]), (0, 0, .42))
    post = [cylinder('po', .025, .22, (0, 0, .31), sides=14, mat=me), cylinder('po2', .04, .14, (0, 0, .2), sides=14, bevel=.005, mat=p)]
    legs = []
    for i in range(5):
        a = math.radians(90 + i * 72); c, s = math.cos(a), math.sin(a)
        legs += [tube(f'l{i}', [(c * .03, s * .03, .14), (c * .17, s * .17, .115), (c * .28, s * .28, .085)], [.026, .02, .014], sides=8, mat=p),
                 cylinder(f'w{i}', .032, .04, (c * .28, s * .28, .034), (90, 0, math.degrees(a)), sides=14, bevel=.006, mat=p)]
    part(join('Base', [*post, *legs]), (0, 0, 0))


def chair_plain():
    """The chair. It has been expecting you."""
    w, me = m('wood', OAK, 'Seat'), m('metal', '3a3f47')
    seat = rbox('seat', (.44, .42, .025), (0, 0, .45), r=.011, seg=3, mat=w)
    dent(seat, 0, .12); warp(seat, lambda p: np.column_stack([p[:, 0], p[:, 1], p[:, 2] - .02 * np.exp(-((p[:, 0] / .14) ** 2 + (p[:, 1] / .14) ** 2)) + .02 * np.clip(-p[:, 1] - .15, 0, 1)]))
    back = rbox('back', (.42, .02, .2), (0, .215, .78), (-8, 0, 0), r=.009, seg=3, mat=w)
    dent(back, 0, .1); warp(back, lambda p: np.column_stack([p[:, 0], p[:, 1] - .35 * p[:, 0] ** 2 + .015, p[:, 2]]))
    fr = []
    for s in (1, -1):
        fr += [tube(f'b{s}', [(s * .19, .2, .0), (s * .185, .17, .44), (s * .18, .2, .68), (s * .175, .23, .87)], .012, sides=10, mat=me),
               tube(f'f{s}', [(s * .2, -.2, 0), (s * .18, -.16, .435), (s * .18, .16, .435)], .012, sides=10, mat=me)]
        fr += [cylinder(f'c{s}{y}', .016, .02, (s * .195, y, .01), sides=10, mat=m('rubber', '15161a')) for y in (.2, -.2)]
    fr.append(tube('cr', [(-.19, -.1, .42), (.19, -.1, .42)], .01, mat=me))
    part(join('Seat', [seat, back, *fr]), (0, 0, 0))


def conference_table():
    w, d = m('wood', '9a6238'), m('metal', '3b3f47')
    top = extrude('top', [(x * 2.1, y * 2.1) for x, y in []] or [(2.0 * np.sign(math.cos(a)) * abs(math.cos(a)) ** .45, .65 * np.sign(math.sin(a)) * abs(math.sin(a)) ** .6) for a in [i * 2 * math.pi / 40 for i in range(40)]], .05, (0, 0, .735), (90, 0, 0), bevel=.015, segments=2, mat=w)
    inl = extrude('inl', [(1.5 * np.sign(math.cos(a)) * abs(math.cos(a)) ** .45, .3 * np.sign(math.sin(a)) * abs(math.sin(a)) ** .6) for a in [i * 2 * math.pi / 40 for i in range(40)]], .006, (0, 0, .7625), (90, 0, 0), bevel=.001, mat=m('rubber', '2b2622'))
    P = []
    for s in (1, -1):
        P += [rbox(f'p{s}', (.12, .5, .66), (s * 1.15, 0, .37), r=.02, mat=d), rbox(f'q{s}', (.5, .8, .05), (s * 1.15, 0, .025), r=.015, mat=d)]
    P.append(rbox('br', (2.2, .06, .1), (0, 0, .3), r=.01, mat=d))
    part(join('Table', [top, inl, *P]), (0, 0, 0))


def reception_desk():
    """Curved counter. The receptionist sits at +Y."""
    w, wh, ac = m('wood', OAK), m('plastic', 'eceae4'), m('gloss', '2b5f73')
    n = 18; a0, a1 = 200, 340
    def sweep(name, r0, r1, z0, z1, mat):
        pts = [(r1 * math.cos(math.radians(a0 + (a1 - a0) * i / n)), r1 * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
        pts += [(r0 * math.cos(math.radians(a1 - (a1 - a0) * i / n)), r0 * math.sin(math.radians(a1 - (a1 - a0) * i / n))) for i in range(n + 1)]
        # extruded along Y, then laid flat: outline z -> y
        o = extrude(name, [(x, -y) for x, y in pts], z1 - z0, (0, .9, (z0 + z1) / 2), (90, 0, 0), bevel=.012, mat=mat)
        return o
    part(join('Desk', [sweep('front', 1.32, 1.4, .08, 1.02, w), sweep('kick', 1.3, 1.36, 0, .09, m('metal', '3b3f47')), sweep('ledge', 1.2, 1.46, 1.02, 1.06, wh),
                       sweep('band', 1.395, 1.41, .62, .7, ac), sweep('work', .75, 1.34, .7, .74, wh)]), (0, 0, 0))


def filing_cabinet():
    """Three drawers, each its own part, sliding out to the front."""
    c, d = m('metal', 'b7bcc4', 'Cabinet'), m('metal', '5a5f68')
    sides = [rbox('b', (.46, .02, 1.1), (0, .29, .57), r=.004, mat=c), rbox('t', (.46, .6, .02), (0, 0, 1.11), r=.005, mat=c), rbox('bt', (.46, .58, .05), (0, 0, .035), r=.004, mat=d)]
    sides += [rbox(f's{s}', (.016, .6, 1.1), (s * .222, 0, .56), r=.004, mat=c) for s in (1, -1)] + [rbox('in', (.43, .55, .012), (0, 0, .06 + i * .345), r=.002, mat=d) for i in range(1, 3)]
    part(join('Case', sides), (0, 0, 0))
    for i in range(3):
        z = .235 + i * .345
        f = [rbox(f'f{i}', (.425, .02, .33), (0, -.295, z), r=.006, mat=c), handle(f'h{i}', (0, -.305, z + .06), .14), rbox(f'lb{i}', (.1, .006, .045), (0, -.307, z + .115), r=.002, mat=m('paper', 'f6f2e6'))]
        f += [box(f'bx{i}a', (.4, .54, .01), (0, -.02, z - .14), mat=d)] + [box(f'bx{i}{s}', (.01, .54, .2), (s * .2, -.02, z - .05), mat=d) for s in (1, -1)] + [box(f'bx{i}b', (.4, .01, .2), (0, .25, z - .05), mat=d)]
        f += [rbox(f'fo{i}{k}', (.36, .012, .22 + (k % 3) * .01), (0, -.22 + k * .05, z - .02), (4, 0, 0), r=.002, mat=m('paper', ('e0b667', 'd9c08a', 'e8d9a8')[k % 3])) for k in range(8)]
        part(join(f'Drawer{i}', f), (0, 0, z))


def bookshelf():
    w = m('wood', '8a5a34')
    fr = [rbox(f's{s}', (.03, .32, 1.95), (s * .485, 0, .975), r=.004, mat=w) for s in (1, -1)] + [rbox(f'h{i}', (.95, .31, .028), (0, 0, z), r=.004, mat=w) for i, z in enumerate((.08, .46, .84, 1.22, 1.6, 1.94))] + [box('bk', (.96, .012, 1.9), (0, .15, 1.0), mat=m('wood', '6e4526'))]
    cols = ['b5392f', '2f5f9e', 'e0a030', '3c8c5a', '7a4a9a', 'e6dfd0', '2c3440', 'c96a2c', '5aa5b5']
    bk = []; rnd = np.random.default_rng(4); k = 0
    for z in (.094, .474, .854, 1.234, 1.614):
        x = -.46
        while x < .4:
            wd = rnd.uniform(.028, .06); h = rnd.uniform(.2, .3); 
            if rnd.random() < .1: x += .08; continue
            bk.append(rbox(f'b{k}', (wd, rnd.uniform(.17, .22), h), (x + wd / 2, -.02, z + h / 2 + .001), (0, 0, 0), r=.004, mat=m('paper', cols[rnd.integers(len(cols))]))); k += 1
            x += wd + .003
    part(join('Shelf', [*fr, *bk]), (0, 0, 0))


def shelf_metal():
    me, bx = m('metal', '8b929c'), m('paper', 'c39a62')
    fr = [rbox(f'p{x}{y}', (.035, .035, 2.0), (x * .6, y * .22, 1.0), r=.004, mat=me) for x in (1, -1) for y in (1, -1)] + [rbox(f'h{i}', (1.22, .48, .03), (0, 0, z), r=.005, mat=me) for i, z in enumerate((.12, .72, 1.32, 1.92))]
    it = []
    for i, (x, z, s) in enumerate([(-.35, .135, (.42, .36, .3)), (.2, .135, (.5, .38, .24)), (-.3, .735, (.5, .36, .26)), (.35, .735, (.36, .34, .34)), (-.38, 1.335, (.32, .32, .3)), (.15, 1.335, (.44, .36, .2))]):
        it += [rbox(f'b{i}', s, (x, 0, z + s[2] / 2), (0, 0, (i * 7) % 9 - 4), r=.006, mat=bx), box(f't{i}', (s[0] * .9, .05, .004), (x, 0, z + s[2] + .001), mat=m('plastic', 'e3cfa5'))]
    it += [cylinder(f'c{i}', .05, .2, (.48, -.1 + i * .12, 1.435), sides=16, bevel=.008, mat=m('plastic', ('3b79c0', 'd24a3a')[i])) for i in range(2)]
    part(join('Shelf', [*fr, *it]), (0, 0, 0))


def couch():
    f, l = m('fabric', '6d7f95', 'Seat'), m('wood', '5b3c26')
    P = [rbox('b', (1.95, .82, .26), (0, 0, .27), r=.05, seg=3, mat=f), rbox('bk', (1.95, .24, .55), (0, .32, .58), (-6, 0, 0), r=.08, seg=4, mat=f)]
    P += [rbox(f'a{s}', (.2, .84, .46), (s * .95, 0, .4), r=.07, seg=4, mat=f) for s in (1, -1)]
    P += [rbox(f'c{i}', (.83, .62, .17), ((i - .5) * .86, -.08, .45), r=.055, seg=4, mat=f) for i in range(2)]
    P += [rbox(f'd{i}', (.8, .18, .4), ((i - .5) * .86, .2, .7), (-10, 0, 0), r=.07, seg=4, mat=f) for i in range(2)]
    P += [cylinder(f'l{x}{y}', .03, .14, (x * .85, y * .32, .07), r2=.022, sides=10, mat=l) for x in (1, -1) for y in (1, -1)]
    P += [rbox('pl', (.4, .13, .38), (-.62, .02, .72), (-20, 14, 0), r=.06, seg=4, mat=m('fabric', 'e2a13a'))]
    part(join('Couch', P), (0, 0, 0))


def armchair():
    f = m('fabric', 'b5573c', 'Seat')
    P = [rbox('b', (.9, .8, .26), (0, 0, .27), r=.05, seg=3, mat=f), rbox('bk', (.9, .24, .62), (0, .32, .6), (-8, 0, 0), r=.09, seg=4, mat=f), rbox('c', (.56, .62, .18), (0, -.07, .45), r=.06, seg=4, mat=f)]
    P += [rbox(f'a{s}', (.19, .8, .44), (s * .37, -.01, .41), r=.08, seg=4, mat=f) for s in (1, -1)] + [cylinder(f'l{x}{y}', .028, .14, (x * .36, y * .31, .07), r2=.02, sides=10, mat=m('wood', '5b3c26')) for x in (1, -1) for y in (1, -1)]
    part(join('Couch', P), (0, 0, 0))


def round_table():
    top = cylinder('t', .5, .035, (0, 0, .73), sides=40, bevel=.01, mat=m('wood', 'e0c08e'))
    part(join('Table', [top, cylinder('ed', .503, .016, (0, 0, .728), sides=40, mat=m('plastic', '3a3f47')), cylinder('p', .035, .68, (0, 0, .37), sides=14, mat=m('metal', '9aa0a8')), lathe('b', [(0, .05), (.05, .045), (.26, .02), (.27, 0), (0, 0)], mat=m('metal', '9aa0a8'))]), (0, 0, 0))


def kitchen_counter():
    wh, st, dk = m('plastic', 'eef0f0'), m('metal', 'c3c8ce'), m('gloss', '5b6068')
    P = [rbox('b', (2.4, .6, .78), (0, .02, .49), r=.006, mat=wh), rbox('k', (2.36, .52, .1), (0, .04, .05), r=.003, mat=dk), rbox('t', (2.44, .66, .045), (0, 0, .9), r=.012, seg=2, mat=m('gloss', '74797f'))]
    for i in range(4):
        x = -.9 + i * .6
        P += [rbox(f'd{i}', (.57, .02, .72), (x, -.285, .49), r=.008, mat=wh), handle(f'h{i}', (x + (.2 if i % 2 == 0 else -.2), -.295, .76), .1, mat=st)]
        P += [rbox(f'u{i}', (.58, .34, .66), (x, .14, 1.78), r=.006, mat=wh), handle(f'uh{i}', (x + (.2 if i % 2 == 0 else -.2), -.03, 1.52), .1, mat=st)]
    sk = rbox('sk', (.56, .4, .02), (.55, 0, .922), r=.008, mat=st); cav = rbox('cv', (.48, .32, .03), (.55, 0, .925), r=.012, mat=m('gloss', '4a4f55'))
    tap = tube('tp', [(.55, .25, .92), (.55, .25, 1.14), (.55, .2, 1.2), (.55, .08, 1.19), (.55, .06, 1.13)], .013, sides=10, mat=st)
    mw = [rbox('mw', (.48, .36, .28), (-.8, .06, 1.065), r=.015, mat=m('plastic', '2a2d33')), rbox('mg', (.31, .01, .19), (-.85, -.124, 1.065), r=.004, mat=m('gloss', '0c0e12')), rbox('mk', (.07, .012, .03), (-.625, -.125, 1.14), r=.003, mat=m('glow', '6dffb0'))]
    part(join('Counter', [*P, sk, cav, tap, *mw]), (0, 0, 0))


def partition():
    f, a = m('fabric', '5e7f78', 'Panel'), m('metal', 'a5abb3')
    P = [rbox('p', (1.5, .05, 1.25), (0, 0, .72), r=.012, mat=f), rbox('t', (1.56, .07, .035), (0, 0, 1.36), r=.01, mat=a)] + [rbox(f's{s}', (.035, .07, 1.36), (s * .765, 0, .69), r=.01, mat=a) for s in (1, -1)] + [rbox(f'f{s}', (.06, .4, .03), (s * .6, 0, .015), r=.01, mat=a) for s in (1, -1)]
    part(join('Panel', P), (0, 0, 0))


def glass_partition():
    g, a = m('glass', 'cfeaf2'), m('metal', '3a3f47')
    P = [rbox('t', (2.0, .06, .05), (0, 0, 2.62), r=.006, mat=a), rbox('b', (2.0, .06, .08), (0, 0, .04), r=.006, mat=a), rbox('mid', (2.0, .045, .035), (0, 0, 1.0), r=.004, mat=a)] + [rbox(f's{x}', (.05, .06, 2.6), (x * .975, 0, 1.32), r=.006, mat=a) for x in (1, -1, 0)]
    part(join('Frame', P), (0, 0, 0))
    part(box('Glass', (1.95, .012, 2.55), (0, 0, 1.32), bevel=0, mat=g), (0, 0, 0))


def vending_machine():
    P = [rbox('b', (.95, .8, 1.9), (0, 0, .97), r=.03, seg=3, mat=m('gloss', 'c8333a', 'Body')), rbox('ft', (.85, .7, .05), (0, 0, .025), r=.005, mat=m('plastic', '17181c')), rbox('w', (.62, .02, 1.25), (-.12, -.4, 1.16), r=.01, mat=m('gloss', '0f1418')),
         rbox('sl', (.6, .03, .18), (-.12, -.4, .33), r=.01, mat=m('gloss', '101216')), rbox('pn', (.16, .02, .5), (.34, -.4, 1.2), r=.008, mat=m('plastic', '24272d')), rbox('scr', (.11, .012, .06), (.34, -.412, 1.38), r=.003, mat=m('glow', '58d8ff'))]
    cs = ['e94f37', 'f6c445', '3f88c5', '44bba4', 'e07be0', 'f39237']
    for r in range(5):
        P.append(rbox(f'sh{r}', (.58, .03, .015), (-.12, -.405, .6 + r * .23), r=.002, mat=m('metal', '9aa0a8')))
        P += [rbox(f'i{r}{c}', (.085, .03, .14), (-.35 + c * .115, -.412, .685 + r * .23), r=.012, mat=m('gloss', cs[(r * 2 + c) % 6])) for c in range(5)]
    P += [rbox(f'bt{r}{c}', (.03, .012, .03), (.305 + c * .035, -.412, 1.12 - r * .04), r=.004, mat=m('plastic', 'd8dbe0')) for r in range(4) for c in range(3)]
    part(join('Body', P), (0, 0, 0))


def whiteboard():
    P = [rbox('b', (1.8, .02, 1.1), (0, 0, 1.5), r=.004, mat=m('gloss', 'f8fafc'))] + [rbox(f'h{z}', (1.86, .035, .03), (0, 0, z), r=.006, mat=m('metal', 'a5abb3')) for z in (.94, 2.06)] + [rbox(f'v{s}', (.03, .035, 1.14), (s * .92, 0, 1.5), r=.006, mat=m('metal', 'a5abb3')) for s in (1, -1)]
    P += [rbox('tr', (.9, .07, .015), (0, -.045, .93), r=.005, mat=m('metal', 'a5abb3'))] + [cylinder(f'm{i}', .009, .12, (-.25 + i * .15, -.045, .947), (0, 90, 0), sides=8, mat=m('plastic', c)) for i, c in enumerate(('d23a3a', '2a66c8', '2e9a58'))] + [rbox('er', (.12, .045, .03), (.28, -.045, .953), r=.006, mat=m('fabric', '3a3f47'))]
    part(join('Board', P), (0, 0, 0))


MODELS = {k: v for k, v in list(globals().items()) if k in '''desk desk_exec desk_retro chair_office chair_plain conference_table reception_desk
filing_cabinet bookshelf shelf_metal couch armchair round_table kitchen_counter partition glass_partition vending_machine whiteboard'''.split()}
if __name__ == '__main__':
    run(MODELS)

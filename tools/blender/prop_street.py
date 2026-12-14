"""HARROW prop kit - street furniture."""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from prop_lib import Prop, cbox, lerp, run
from prop_parts import sandbag, mound


def lamp(b, path, head_rot, head_at, arm):
    n = 8
    rad = [lerp(0.105, 0.06, i / (len(path) - 1)) for i in range(len(path))]
    b.cyl('metal_dark', 0.19, 0.03, n=n)                                   # base flange
    b.cyl('metal_dark', 0.14, 0.5, at=(0, 0.03, 0), n=n, r2=0.11, caps=(False, False))
    b.box('metal_dark', (0.1, 0.22, 0.02), at=(0, 0.6, 0.1))                # access door
    b.tube('metal_bare', path, rad, n=n, caps=False)
    b.tube('metal_bare', arm, [0.05, 0.045, 0.04, 0.04], n=6, caps=False)
    with b.xf(at=head_at, rot=head_rot):
        b.box('metal_dark', (0.3, 0.12, 0.75), at=(0, -0.03, 0.3), bev=0.04, taper=(0.7, 0.85))
        b.box('emit_warm', (0.2, 0.012, 0.42), at=(0, -0.042, 0.36))
        b.cyl('metal_dark', 0.05, 0.1, at=(0, 0.09, 0.12), n=5, caps=(False, True))


def street_lamp():
    b = Prop('street_lamp', 400)
    path = [(0, 0.5, 0), (0, 3.5, 0), (0, 6.5, 0), (0, 8.6, 0)]
    arm = [(0, 8.5, 0), (0, 8.95, 0.25), (0, 9.05, 0.9), (0, 9.02, 1.55)]
    lamp(b, path, (-4, 0, 0), (0, 9.02, 1.4), arm)
    b.box('paint_white', (0.3, 0.42, 0.012), at=(0, 2.2, 0.1))             # faded notice
    b.box('metal_dark', (0.26, 0.06, 0.26), at=(0, 2.9, 0), anchor='c')     # banner clamp
    b.finish(colliders=[cbox(-0.14, 0.14, 0, 3.0, -0.14, 0.14)], cover='none')


def street_lamp_bent():
    b = Prop('street_lamp_bent', 400)
    # folded over at ~2.3 m by a tripod leg
    path = [(0, 0.5, 0), (0.02, 1.7, 0), (0.12, 2.25, 0.02), (0.5, 2.7, 0.06), (2.3, 3.75, 0.2), (4.6, 4.85, 0.25)]
    arm = [(4.5, 4.8, 0.25), (4.95, 4.95, 0.45), (5.2, 4.75, 1.0), (5.25, 4.4, 1.55)]
    lamp(b, path, (-28, 8, -12), (5.25, 4.42, 1.42), arm)
    b.rock('metal_dark', (0.25, 0.06, 0.2), at=(0.6, 0, 0.5), n=6)
    b.finish(colliders=[cbox(-0.14, 0.14, 0, 2.4, -0.14, 0.14), cbox(0.3, 5.3, 2.4, 5.0, -0.1, 1.6)], cover='none')


def traffic_light():
    b = Prop('traffic_light', 500)
    n = 8
    b.cyl('metal_dark', 0.2, 0.04, n=n)
    b.cyl('paint_yellow', 0.085, 3.6, at=(0, 0.04, 0), n=n, r2=0.07, caps=(False, True))
    b.cyl('metal_dark', 0.12, 0.6, at=(0, 0.04, 0), n=n, caps=(False, False), r2=0.1)

    def head(lenses, w=0.3, lh=0.3):
        H = lh * len(lenses) + 0.06
        b.box('plastic_dark', (w, H, 0.2), bev=0.03)
        b.box('plastic_dark', (w + 0.16, H + 0.16, 0.012), at=(0, -0.08, -0.1))       # backboard
        for i, m in enumerate(lenses):
            y = H - 0.03 - lh / 2 - i * lh
            b.cyl(m, 0.095, 0.01, at=(0, y, 0.1), axis='z', n=8, caps=(False, True))
            b.lathe('plastic_dark', [(0.115, 0), (0.115, 0.16)], n=4, at=(0, y, 0.1), axis='z', arc=200, rot=(0, 0, -10),
                    orient='right')
            b.lathe('plastic_dark', [(0.111, 0.16), (0.111, 0)], n=4, at=(0, y, 0.1), axis='z', arc=200, rot=(0, 0, -10),
                    orient='right')
    with b.xf(at=(0, 2.65, 0.19)):
        head(['paint_red', 'paint_yellow', 'paint_green_mil'])
    b.box('metal_dark', (0.06, 0.06, 0.12), at=(0, 3.0, 0.07))
    b.box('metal_dark', (0.06, 0.06, 0.12), at=(0, 3.35, 0.07))
    with b.xf(at=(0.2, 1.95, 0.0), rot=(0, 90, 0)):                         # pedestrian signal, knocked askew
        with b.xf(rot=(0, 0, 9)):
            head(['paint_red', 'paint_green_mil'], w=0.26, lh=0.26)
    b.box('paint_yellow', (0.12, 0.2, 0.08), at=(0, 1.05, 0.1), bev=0.015)  # push button box
    b.cyl('chrome', 0.03, 0.02, at=(0, 1.13, 0.14), axis='z', n=6, caps=(False, True))
    b.box('paint_white', (0.4, 0.5, 0.012), at=(-0.02, 1.4, -0.09), rot=(0, 0, 4))
    b.finish(colliders=[cbox(-0.12, 0.12, 0, 3.6, -0.12, 0.12)], cover='none')


def power_pole():
    b = Prop('power_pole', 500)
    H = 10.0
    b.tube('wood_dark', [(0, 0, 0), (0.015, 3.5, 0), (0.0, 7, 0.01), (0, H, 0)], [0.16, 0.145, 0.125, 0.105], n=8)
    b.box('wood_dark', (2.5, 0.12, 0.1), at=(0, H - 0.6, 0.11), rot=(0, 0, 4))         # crossarm, slipped
    for sx in (-1, 1):
        b.beam('metal_dark', (sx * 0.75, H - 0.55 + sx * 0.05, 0.13), (0, H - 1.35, 0.13), 0.04, 0.012)
    for x in (-1.1, 0.5, 1.1):
        y = H - 0.48 + x * 0.07
        b.cyl('metal_dark', 0.012, 0.14, at=(x, y, 0.11), n=3, caps=(False, False))
        b.lathe('paint_white', [(0.03, 0), (0.06, 0.03), (0.04, 0.08), (0, 0.11)], n=5, at=(x, y + 0.1, 0.11),
                orient='right')
    # transformer can + bracket + bushings
    with b.xf(at=(0, 6.6, -0.42)):
        b.cyl('metal_plate', 0.3, 1.0, n=10, bev=0.03)
        for a in (0, 90, 180):
            c, s_ = math.cos(math.radians(a)), math.sin(math.radians(a))
            b.box('metal_plate', (0.03, 0.7, 0.1), at=(-0.33 * s_, 0.15, -0.33 * c), rot=(0, a, 0))
        for x in (-0.14, 0.14):
            b.lathe('paint_white', [(0.035, 0), (0.05, 0.06), (0.035, 0.14), (0, 0.2)], n=5, at=(x, 1.0, 0),
                    orient='right')
        b.box('metal_dark', (0.1, 0.5, 0.2), at=(0, 0.25, 0.3))
        b.box('paint_yellow', (0.2, 0.14, 0.006), at=(0, 0.5, -0.305))
    b.beam('metal_dark', (-0.25, 7.5, 0.1), (0.25, 7.5, 0.1), 0.04, 0.3)                 # secondary rack
    for y in (7.4, 7.6):
        b.cyl('paint_white', 0.035, 0.06, at=(0.2, y - 0.03, 0.14), n=5)
    # snapped wires hanging
    b.tube('rubber', [(-1.1, H - 0.4, 0.11), (-1.25, 7.0, 0.3), (-1.0, 3.5, 0.5), (-1.3, 0.3, 0.8), (-2.2, 0.02, 1.2)], 0.012,
           n=3, caps=False)
    b.tube('rubber', [(1.1, H - 0.34, 0.11), (1.5, 8.6, 0.0), (2.6, 8.2, -0.3)], 0.012, n=3, caps=False)
    b.tube('rubber', [(0.14, 7.8, -0.42), (0.3, 8.6, -0.1), (0.5, H - 0.45, 0.1)], 0.01, n=3, caps=False)
    b.beam('metal_bare', (0.14, 0.2, 0.08), (0.11, 6.5, 0.07), 0.015)                    # earth strap
    b.finish(colliders=[cbox(-0.17, 0.17, 0, 4.0, -0.17, 0.17)], cover='none')


def bus_stop():
    b = Prop('bus_stop', 700)
    W, D, H = 3.4, 1.5, 2.45
    b.box('concrete', (W + 0.6, 0.1, D + 0.6), at=(0, 0, 0.1), bev=0.02, nobottom=True)
    for x in (-W / 2, -W / 6, W / 6, W / 2):                               # back posts
        b.box('metal_dark', (0.07, H, 0.07), at=(x, 0.1, -D / 2), nobottom=True)
    for x in (-W / 2, W / 2):
        b.box('metal_dark', (0.07, H, 0.07), at=(x, 0.1, D / 2 - 0.3), nobottom=True)
    # roof: shallow barrel
    prof = [(-D / 2 - 0.2, 0), (-D / 4, 0.12), (D / 4, 0.14), (D / 2 + 0.25, 0.02), (D / 2 + 0.25, -0.05), (-D / 2 - 0.2, -0.07)]
    with b.xf(at=(0, 0.1 + H + 0.05, 0), rot=(0, 90, 0)):
        b.prism('metal_plate', [(-z, y) for z, y in prof], -W / 2 - 0.15, W / 2 + 0.15, segs=2)
    b.box('metal_dark', (W, 0.06, 0.05), at=(0, 0.1 + H - 0.06, -D / 2))
    b.box('metal_dark', (W, 0.06, 0.05), at=(0, 0.42, -D / 2))
    # back glazing: 3 bays, one smashed
    for i, x in enumerate((-W / 3, 0, W / 3)):
        if i == 1:
            b.prism('glass', [(-0.5, 0), (0.5, 0), (0.5, 0.25), (0.2, 0.6), (0.05, 0.3), (-0.3, 0.85), (-0.5, 0.4)], -0.006,
                    0.006, at=(x, 0.48, -D / 2))
            continue
        b.box('glass', (W / 3 - 0.09, H - 0.5, 0.012), at=(x, 0.48, -D / 2))
    # end panel with advert case
    b.box('plastic_dark', (0.09, 1.9, 1.0), at=(-W / 2, 0.4, -0.1))
    b.box('paint_white', (0.012, 1.7, 0.84), at=(-W / 2 + 0.05, 0.5, -0.1))
    b.box('glass', (0.012, H - 0.5, D - 0.5), at=(W / 2, 0.48, -0.1))
    # bench
    for x in (-0.75, 0.75):
        b.box('metal_dark', (0.06, 0.42, 0.4), at=(x, 0.1, -D / 2 + 0.33), nobottom=True)
    for k in range(3):
        b.box('wood_planks', (2.0, 0.035, 0.115), at=(0, 0.52, -D / 2 + 0.2 + k * 0.13), bev=0.008)
    b.box('wood_planks', (2.0, 0.12, 0.03), at=(0, 0.82, -D / 2 + 0.1), rot=(-8, 0, 0))
    # stop flag pole + timetable, litter bin
    b.cyl('metal_bare', 0.035, 2.9, at=(W / 2 + 0.45, 0, D / 2 - 0.1), n=6, caps=(False, True))
    b.box('paint_yellow', (0.45, 0.45, 0.02), at=(W / 2 + 0.45, 2.45, D / 2 - 0.1), rot=(0, 0, 0))
    b.box('paint_white', (0.3, 0.42, 0.03), at=(W / 2 + 0.45, 1.3, D / 2 - 0.06))
    b.cyl('metal_dark', 0.2, 0.62, at=(-W / 2 - 0.45, 0.15, D / 2 - 0.15), n=8, caps=(True, False), r2=0.23)
    b.lathe('metal_dark', [(0.23, 0.62), (0.2, 0.62), (0.18, 0.2), (0, 0.2)], n=8, at=(-W / 2 - 0.45, 0.15, D / 2 - 0.15), orient='right')
    b.cyl('metal_dark', 0.04, 0.15, at=(-W / 2 - 0.45, 0, D / 2 - 0.15), n=5, caps=(False, False))
    b.box('cardboard', (0.3, 0.012, 0.42), at=(0.5, 0.1, 0.3), rot=(0, 30, 0))
    b.box('cardboard', (0.25, 0.14, 0.2), at=(-0.2, 0.555, -D / 2 + 0.3), rot=(0, 12, 0))
    b.finish(colliders=[cbox(-W / 2, W / 2, 0, 2.6, -D / 2 - 0.05, -D / 2 + 0.06), cbox(-W / 2 - 0.05, -W / 2 + 0.05, 0, 2.6, -D / 2, 0.45),
                        cbox(-1.0, 1.0, 0, 0.6, -D / 2, -D / 2 + 0.55), cbox(W / 2 - 0.04, W / 2 + 0.04, 0, 2.6, -D / 2, 0.45)],
             cover='high')


def bench():
    b = Prop('bench', 300)
    L = 1.8
    for sx in (-1, 1):
        x = sx * (L / 2 - 0.12)
        b.box('metal_dark', (0.05, 0.44, 0.06), at=(x, 0, 0.2), rot=(6, 0, 0), nobottom=True)
        b.box('metal_dark', (0.05, 0.86, 0.06), at=(x, 0, -0.2), rot=(-10, 0, 0), nobottom=True)
        b.box('metal_dark', (0.05, 0.05, 0.5), at=(x, 0.4, 0.0))
        b.box('metal_dark', (0.06, 0.04, 0.46), at=(x, 0.64, 0.04), bev=0.012)                    # arm rest
        b.box('metal_dark', (0.05, 0.22, 0.05), at=(x, 0.44, 0.24), nobottom=True)
    for k in range(4):
        if k == 2:
            continue
        b.box('wood_planks', (L, 0.035, 0.095), at=(0, 0.45, -0.14 + k * 0.115))
    b.box('wood_planks', (L * 0.55, 0.035, 0.095), at=(-0.36, 0.3, 0.12), rot=(0, 3, -19))    # snapped slat
    for k in range(3):
        b.box('wood_planks', (L, 0.095, 0.03), at=(0, 0.56 + k * 0.125, -0.245 - k * 0.024), rot=(-10, 0, 0))
    b.finish(colliders=[cbox(-L / 2, L / 2, 0, 0.5, -0.28, 0.28), cbox(-L / 2, L / 2, 0.5, 0.92, -0.33, -0.2)], cover='low')


def mailbox():
    b = Prop('mailbox', 150)
    W, D, H = 0.5, 0.48, 1.0
    side = [(-D / 2, 0), (D / 2, 0), (D / 2, 0.72), (D / 2 - 0.05, 0.88), (D / 2 - 0.17, 0.97), (0, 1.0), (-D / 2 + 0.17, 0.97),
            (-D / 2 + 0.05, 0.88), (-D / 2, 0.72)]
    with b.xf(at=(0, 0.18, 0), rot=(0, -90, 0)):
        b.prism('paint_red', side, -W / 2, W / 2)
    for sx in (-1, 1):
        for sz in (-1, 1):
            b.box('paint_red', (0.05, 0.2, 0.05), at=(sx * (W / 2 - 0.04), 0, sz * (D / 2 - 0.04)), nobottom=True, taper=(1, 1))
    with b.xf(at=(0, 0.92, D / 2 - 0.02), rot=(22, 0, 0)):                 # pull-down chute, left ajar
        b.box('paint_red', (W - 0.06, 0.2, 0.03), at=(0, 0, 0.02))
        b.box('metal_bare', (0.2, 0.025, 0.03), at=(0, 0.15, 0.05))
    b.box('paint_white', (0.3, 0.2, 0.006), at=(0, 0.5, D / 2 + 0.003))
    b.box('metal_dark', (0.06, 0.08, 0.01), at=(0.15, 0.32, D / 2 + 0.005))
    b.box('concrete', (0.62, 0.03, 0.6), at=(0, 0, 0), nobottom=True)
    b.finish(colliders=[cbox(-W / 2, W / 2, 0, 1.18, -D / 2, D / 2)], cover='low')


def hydrant():
    b = Prop('hydrant', 200)
    n = 7
    prof = [(0.15, 0), (0.15, 0.03), (0.095, 0.05), (0.095, 0.46), (0.125, 0.49), (0.1, 0.54), (0.075, 0.68),
            (0.03, 0.73), (0.03, 0.78), (0, 0.78)]
    b.lathe('paint_red', prof, n=n, orient='right')
    for sx in (-1, 1):
        b.cyl('paint_red', 0.055, 0.075, at=(sx * 0.09, 0.4, 0), axis='x', n=5, caps=(False, False), rot=(0, 0 if sx > 0 else 180, 0))
        b.cyl('metal_bare', 0.065, 0.03, at=(sx * 0.165, 0.4, 0), axis='x', n=5, rot=(0, 0 if sx > 0 else 180, 0),
              caps=(False, True))
    b.cyl('paint_red', 0.075, 0.09, at=(0, 0.36, 0.085), axis='z', n=5, caps=(False, False))
    b.cyl('metal_bare', 0.085, 0.035, at=(0, 0.36, 0.175), axis='z', n=5, caps=(False, True))
    b.finish(colliders=[cbox(-0.13, 0.13, 0, 0.78, -0.13, 0.13)], cover='none')


def dumpster():
    b = Prop('dumpster', 500)
    W, D = 1.85, 1.15
    side = [(-D / 2 + 0.08, 0.14), (D / 2 - 0.12, 0.14), (D / 2, 1.05), (D / 2, 1.1), (-D / 2, 1.35), (-D / 2, 1.3)]
    with b.xf(rot=(0, -90, 0)):
        b.prism('car_paint', side, -W / 2, W / 2)
        b.prism('metal_dark', [(-D / 2 + 0.06, 0.55), (D / 2 - 0.07, 0.55), (D / 2 - 0.05, 1.11), (-D / 2 + 0.05, 1.335)],
                -W / 2 + 0.05, W / 2 - 0.05, caps=False)                    # dark interior liner (inward faces)
    lin = b.parts[-1]
    lin['F'] = [tuple(reversed(f)) for f in lin['F'] if not all(lin['V'][i][1] > 1.04 for i in f)]
    # remove the body's top face so the interior shows
    body = b.parts[-2]
    body['F'] = [f for f in body['F'] if not all(body['V'][i][1] > 1.04 for i in f)]
    for sx in (-1, 1):
        x = sx * (W / 2 + 0.012)
        for z in (-0.3, 0.25):
            b.box('car_paint', (0.03, 0.95, 0.07), at=(x, 0.2, z))
        b.box('car_paint', (0.07, 0.14, 0.75), at=(sx * (W / 2 + 0.05), 0.72, -0.02))   # fork pockets
        b.box('metal_dark', (0.045, 0.09, 0.76), at=(sx * (W / 2 + 0.05), 0.745, -0.02))
    for x in (-0.55, 0, 0.55):
        b.box('car_paint', (0.07, 0.85, 0.03), at=(x, 0.2, D / 2 - 0.045), rot=(-7, 0, 0))
    b.box('car_paint', (W + 0.04, 0.05, 0.05), at=(0, 1.07, D / 2))
    b.cyl('metal_dark', 0.02, W + 0.12, at=(-W / 2 - 0.06, 1.345, -D / 2 - 0.02), axis='x', n=4)
    # lids: one shut, one thrown back
    lw = W / 2 - 0.02
    with b.xf(at=(-W / 4, 1.33, -D / 2), rot=(12.3, 0, 0)):
        b.box('plastic_dark', (lw, 0.035, D + 0.06), at=(0, 0, (D + 0.06) / 2), bev=0.012)
    with b.xf(at=(W / 4, 1.34, -D / 2 - 0.03), rot=(-100, 0, 0)):
        b.box('plastic_dark', (lw, 0.035, D + 0.06), at=(0, 0, (D + 0.06) / 2), bev=0.012)
    for sx in (-1, 1):
        for sz in (-1, 1):
            b.cyl('rubber', 0.08, 0.05, at=(sx * (W / 2 - 0.2) - 0.025, 0.08, sz * (D / 2 - 0.22)), axis='x', n=6)
    # rubbish
    b.sphere('plastic_dark', 0.26, at=(0.5, 1.02, 0.05), n=6, m=3, scale=(1.1, 0.7, 1))
    b.sphere('plastic_dark', 0.28, at=(-1.2, 0.2, 0.35), n=6, m=3, scale=(1, 0.75, 1.1))
    b.sphere('plastic_dark', 0.22, at=(-1.15, 0.16, -0.2), n=6, m=3, scale=(1, 0.75, 1))
    b.box('cardboard', (0.5, 0.35, 0.4), at=(1.25, 0, 0.3), rot=(0, 25, 0))
    b.box('cardboard', (0.6, 0.02, 0.45), at=(1.2, 0.0, -0.3), rot=(0, -15, 0))
    b.finish(colliders=[cbox(-W / 2, W / 2, 0, 1.35, -D / 2, D / 2)], cover='low')


def trash_bins():
    b = Prop('trash_bins', 300)

    def bin_(lid_open, body='plastic_dark', lid='paint_green_mil'):
        b.box(body, (0.5, 0.92, 0.56), at=(0, 0.05, 0), taper=(1.18, 1.18))
        b.box(body, (0.62, 0.04, 0.68), at=(0, 0.95, 0))
        with b.xf(at=(0, 0.99, -0.34), rot=(-lid_open, 0, 0)):
            b.box(lid, (0.62, 0.05, 0.7), at=(0, 0, 0.35), taper=(0.92, 0.92))
        b.box(body, (0.4, 0.035, 0.06), at=(0, 0.93, -0.4))
        for sx in (-1, 1):
            b.cyl('rubber', 0.1, 0.04, at=(sx * 0.27 - 0.02, 0.1, -0.24), axis='x', n=6)
        if lid_open > 30:
            b.box('metal_dark', (0.54, 0.005, 0.6), at=(0, 0.985, 0))
    with b.xf(at=(-0.4, 0, 0), rot=(0, 8, 0)):
        bin_(0, lid='paint_green_mil')
    with b.xf(at=(0.65, 0.33, 0.5), rot=(-90, -30, 0)):                     # tipped over, spilling
        bin_(75, lid='paint_yellow')
    b.sphere('plastic_dark', 0.24, at=(0.25, 0.14, 1.25), n=6, m=3, scale=(1, 0.7, 1.1))
    b.box('cardboard', (0.3, 0.2, 0.25), at=(0.9, 0, 1.4), rot=(0, 40, 0))
    b.box('paint_white', (0.21, 0.01, 0.3), at=(-0.1, 0, 1.0), rot=(0, 70, 0))
    b.ground(center=False)
    b.finish(colliders=[cbox(-0.72, -0.08, 0, 1.0, -0.36, 0.36), cbox(0.2, 1.1, 0, 0.62, -0.1, 1.0)], cover='low')


def billboard():
    b = Prop('billboard', 600)
    W, PH, Y0 = 8.0, 3.0, 5.2
    for x in (-2.4, 2.4):
        b.box('metal_rust', (0.3, Y0 + PH, 0.3), at=(x, 0, -0.3), nobottom=True)
        b.box('concrete', (0.9, 0.25, 0.9), at=(x, 0, -0.3), nobottom=True, taper=(0.85, 0.85))
        b.beam('metal_rust', (x, Y0 - 1.6, -0.3), (x + (1.3 if x < 0 else -1.3), Y0 + 0.1, -0.22), 0.1)
    for y in (Y0 + 0.1, Y0 + PH / 2, Y0 + PH - 0.1):
        b.box('metal_rust', (W, 0.12, 0.1), at=(0, y - 0.06, -0.1))
    for i in range(7):
        b.box('metal_rust', (0.07, PH, 0.06), at=(-W / 2 + 0.035 + i * (W - 0.07) / 6, Y0, -0.03))
    # sheet panels: 8 bays, some gone, some torn
    pw = W / 8
    r = b.rng
    state = ['full', 'full', 'torn', 'gone', 'full', 'torn', 'full', 'gone']
    for i, st in enumerate(state):
        x = -W / 2 + pw / 2 + i * pw
        if st == 'full':
            b.box('paint_white', (pw - 0.01, PH, 0.02), at=(x, Y0, 0.012))
        elif st == 'torn':
            out = [(-pw / 2, 0), (pw / 2, 0), (pw / 2, PH * r.uniform(0.3, 0.5)), (pw * 0.1, PH * r.uniform(0.55, 0.75)),
                   (-pw * 0.2, PH * r.uniform(0.3, 0.5)), (-pw / 2, PH * r.uniform(0.6, 0.8))]
            b.prism('paint_white', out, 0.002, 0.022, at=(x, Y0, 0))
            b.box('paint_white', (pw * 0.8, PH * 0.35, 0.012), at=(x, Y0 + PH, 0.03), rot=(155, 0, r.uniform(-8, 8)))
    b.box('paint_white', (pw - 0.01, PH * 0.9, 0.02), at=(1.0, 0.0, 1.6), rot=(90, 25, 0))      # fallen sheet
    # catwalk + rail, lamps, ladder
    b.box('metal_plate', (W, 0.04, 0.6), at=(0, Y0 - 0.25, 0.35))
    for x in (-2.4, 0, 2.4):
        b.beam('metal_rust', (x, Y0 - 0.26, -0.15), (x, Y0 - 0.26, 0.65), 0.06)
    b.tube('metal_rust', [(-W / 2, Y0 - 0.22, 0.63), (-W / 2, Y0 + 0.75, 0.63), (W / 2, Y0 + 0.75, 0.63),
                          (W / 2, Y0 - 0.22, 0.63)], 0.025, n=3, caps=False)
    for x in (-3, -1, 1, 3):
        b.beam('metal_dark', (x, Y0 - 0.24, 0.6), (x, Y0 - 0.1, 1.25), 0.035)
        b.box('metal_dark', (0.35, 0.1, 0.16), at=(x, Y0 - 0.12, 1.28), rot=(35, 0, 0))
    for sx in (-0.2, 0.2):
        b.beam('metal_rust', (2.4 + sx, 0.4, -0.5), (2.4 + sx, Y0 - 0.2, -0.5), 0.03)
    for i in range(8):
        b.beam('metal_rust', (2.2, 0.6 + i * 0.62, -0.5), (2.6, 0.6 + i * 0.62, -0.5), 0.022)
    b.finish(colliders=[cbox(-2.6, -2.2, 0, 5, -0.5, -0.1), cbox(2.2, 2.6, 0, 5, -0.55, -0.1)], cover='none')


def road_sign():
    b = Prop('road_sign', 150)
    with b.xf(rot=(0, 0, 7)):
        b.cyl('metal_bare', 0.03, 2.7, n=6, caps=(False, True))
        oct_ = [(0.375 * math.cos(math.radians(22.5 + 45 * i)), 0.375 * math.sin(math.radians(22.5 + 45 * i))) for i in range(8)]
        b.prism('paint_white', oct_, 0.032, 0.044, at=(0, 2.25, 0))
        b.prism('paint_red', [(x * 0.92, y * 0.92) for x, y in oct_], 0.044, 0.05, at=(0, 2.25, 0), caps=True)
        b.box('paint_white', (0.4, 0.09, 0.004), at=(0, 2.205, 0.05))
        b.box('paint_green_mil', (0.75, 0.16, 0.012), at=(0.05, 2.72, 0), rot=(0, 20, 0))
        b.box('paint_green_mil', (0.75, 0.16, 0.012), at=(0, 2.9, 0), rot=(0, 110, 0))
        tri = [(-0.3, 0), (0.3, 0), (0, 0.52)]
        b.prism('paint_yellow', tri, 0.032, 0.044, at=(0, 1.3, 0), rot=(0, 0, 6))
    b.box('concrete', (0.3, 0.06, 0.3), at=(0, 0, 0), nobottom=True, rot=(0, 0, 5))
    b.floor()
    b.finish(colliders=[cbox(-0.08, 0.08, 0, 2.6, -0.08, 0.08)], cover='none')


def phone_booth():
    b = Prop('phone_booth', 400)
    W, H = 0.92, 2.25
    b.box('concrete', (W + 0.16, 0.06, W + 0.16), nobottom=True)
    for sx in (-1, 1):
        for sz in (-1, 1):
            b.box('metal_bare', (0.05, H, 0.05), at=(sx * (W / 2 - 0.025), 0.06, sz * (W / 2 - 0.025)), nobottom=True)
    b.box('plastic_dark', (W + 0.06, 0.22, W + 0.06), at=(0, 0.06 + H, 0), bev=0.03)
    b.box('paint_white', (W - 0.1, 0.12, 0.012), at=(0, 0.11 + H, W / 2 + 0.032))
    b.box('paint_white', (0.012, 0.12, W - 0.1), at=(W / 2 + 0.032, 0.11 + H, 0))
    gh = H - 0.62
    for (x, z, sx_, sz_) in ((0, -W / 2 + 0.02, W - 0.1, 0.012), (-W / 2 + 0.02, 0, 0.012, W - 0.1)):
        b.box('metal_bare', (sx_ if sx_ > 0.1 else 0.02, 0.56, sz_ if sz_ > 0.1 else 0.02), at=(x, 0.06, z))
        b.box('glass', (sx_, gh, sz_), at=(x, 0.64, z))
    b.box('metal_bare', (0.02, 0.56, W - 0.1), at=(W / 2 - 0.02, 0.06, 0))
    b.prism('glass', [(-0.4, 0), (0.4, 0), (0.4, 0.5), (0.1, 0.9), (-0.1, 0.35), (-0.4, 1.1)], -0.006, 0.006,
            at=(W / 2 - 0.02, 0.64, 0), rot=(0, 90, 0))                     # smashed side pane
    with b.xf(at=(-W / 2 + 0.03, 0.06, W / 2 - 0.02), rot=(0, -70, 0)):     # door standing open
        for xx in (0.02, W - 0.1):
            b.box('metal_bare', (0.04, H - 0.02, 0.035), at=(xx, 0, 0), nobottom=True)
        for yy in (0, 0.56, H - 0.06):
            b.box('metal_bare', (W - 0.1, 0.04 if yy else 0.56, 0.03 if yy else 0.02), at=(W / 2 - 0.04, yy, 0))
        b.box('glass', (W - 0.14, H - 0.66, 0.01), at=(W / 2 - 0.04, 0.6, 0))
        b.box('chrome', (0.03, 0.3, 0.04), at=(W - 0.16, 1.0, 0.03))
    # phone
    b.box('metal_dark', (0.3, 0.5, 0.14), at=(0.1, 1.15, -W / 2 + 0.1), bev=0.015)
    b.box('metal_bare', (0.16, 0.14, 0.012), at=(0.12, 1.3, -W / 2 + 0.175))
    b.box('plastic_dark', (0.05, 0.22, 0.05), at=(-0.01, 1.32, -W / 2 + 0.19))
    b.tube('metal_bare', [(-0.01, 1.32, -W / 2 + 0.2), (-0.08, 0.95, -W / 2 + 0.25), (0.0, 0.62, -W / 2 + 0.3)], 0.01, n=3,
           caps=False)
    b.box('plastic_dark', (0.05, 0.2, 0.05), at=(0.0, 0.42, -W / 2 + 0.3), rot=(0, 0, 10))    # handset dangling
    b.box('metal_bare', (0.5, 0.02, 0.22), at=(0.05, 1.05, -W / 2 + 0.14))
    b.finish(colliders=[cbox(-W / 2, W / 2, 0, 2.5, -W / 2, W / 2)], cover='high')


def shopping_cart():
    b = Prop('shopping_cart', 500)
    M = 'metal_bare'
    # basket: front narrower/lower than the handle end (+z = front)
    top = [(-0.27, 1.0, -0.45), (0.27, 1.0, -0.45), (0.22, 0.95, 0.45), (-0.22, 0.95, 0.45)]
    bot = [(-0.22, 0.55, -0.38), (0.22, 0.55, -0.38), (0.17, 0.52, 0.4), (-0.17, 0.52, 0.4)]

    def loop(pts, r=0.008, n=3):
        b.tube(M, pts + [pts[0]], r, n=n, caps=False)
    loop(top, 0.011, 4)
    loop(bot)
    for k in (0.5,):
        loop([tuple(lerp(np.array(a), np.array(c), k)) for a, c in zip(bot, top)], 0.006)
    for e in range(4):
        a0, a1 = np.array(top[e]), np.array(top[(e + 1) % 4])
        c0, c1 = np.array(bot[e]), np.array(bot[(e + 1) % 4])
        nn = 6 if e % 2 else 4
        for i in range(nn):
            t = i / nn
            b.tube(M, [tuple(lerp(a0, a1, t)), tuple(lerp(c0, c1, t))], 0.005, n=3, caps=False)
    for i in range(1, 4):
        t = i / 4
        b.tube(M, [tuple(lerp(np.array(bot[0]), np.array(bot[1]), t)), tuple(lerp(np.array(bot[3]), np.array(bot[2]), t))],
               0.005, n=3, caps=False)
    for i in range(1, 5):
        t = i / 5
        b.tube(M, [tuple(lerp(np.array(bot[0]), np.array(bot[3]), t)), tuple(lerp(np.array(bot[1]), np.array(bot[2]), t))],
               0.005, n=3, caps=False)
    # chassis
    base = [(-0.26, 0.16, -0.4), (0.26, 0.16, -0.4), (0.2, 0.16, 0.42), (-0.2, 0.16, 0.42)]
    loop(base, 0.013, 4)
    for sx in (-1, 1):
        b.tube(M, [(sx * 0.26, 0.16, -0.4), (sx * 0.27, 0.62, -0.47), (sx * 0.27, 1.08, -0.53)], 0.013, n=4, caps=False)
        b.tube(M, [(sx * 0.24, 0.16, -0.1), (sx * 0.22, 0.55, -0.38)], 0.011, n=3, caps=False)
    b.cyl('paint_red', 0.018, 0.56, at=(-0.28, 1.08, -0.53), axis='x', n=5)
    b.box('paint_red', (0.4, 0.2, 0.01), at=(0, 0.72, -0.4), rot=(-12, 0, 0))                   # child seat flap
    for x, z in ((-0.26, -0.4), (0.26, -0.4), (-0.2, 0.42), (0.2, 0.42)):
        b.cyl('rubber', 0.06, 0.03, at=(x - 0.015, 0.06, z + 0.03), axis='x', n=6, rot=(0, 0 if z < 0 else 35, 0))
    # left-behind loot
    b.box('cardboard', (0.3, 0.2, 0.36), at=(0, 0.535, 0.02), rot=(0, 10, 0))
    b.cyl('paint_white', 0.05, 0.22, at=(0.1, 0.535, -0.27), n=6)
    b.finish(colliders=[cbox(-0.3, 0.3, 0, 1.05, -0.55, 0.47)], cover='none')


BUILD = dict(street_lamp=street_lamp, street_lamp_bent=street_lamp_bent, traffic_light=traffic_light,
             power_pole=power_pole, bus_stop=bus_stop, bench=bench, mailbox=mailbox, hydrant=hydrant, dumpster=dumpster,
             trash_bins=trash_bins, billboard=billboard, road_sign=road_sign, phone_booth=phone_booth,
             shopping_cart=shopping_cart)

if __name__ == '__main__':
    run(BUILD)

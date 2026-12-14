"""HARROW prop kit - industrial / camp / mission props."""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from prop_lib import Prop, cbox, lerp, run
from prop_parts import sandbag, drum, pallet, tyre, mound


def oil_drum():
    b = Prop('oil_drum', 200)
    drum(b, n=10, mat='car_paint', lid='metal_dark')
    b.finish(colliders=[cbox(-0.29, 0.29, 0, 0.88, -0.29, 0.29)], cover='low')


def oil_drums_group():
    b = Prop('oil_drums_group', 900)
    drum(b, at=(-0.35, 0, -0.32), mat='car_paint', n=9, lid='metal_dark')
    drum(b, at=(0.3, 0, -0.38), mat='metal_rust', n=9, open_top=True)
    drum(b, at=(-0.02, 0, 0.26), mat='paint_red', n=9, rot=(0, 40, 0))
    drum(b, at=(0.68, 0, 0.18), mat='car_paint', n=9, rot=(0, 110, 0))
    drum(b, at=(1.35, 0.29, 0.75), mat='metal_rust', n=9, rot=(0, 28, 90))            # tipped over
    b.cyl('metal_dark', 0.55, 0.006, at=(1.75, 0, 1.0), n=8, caps=(False, True))      # spill
    b.finish(colliders=[cbox(-0.65, 1.0, 0, 0.88, -0.68, 0.56), cbox(0.4, 1.4, 0, 0.58, 0.45, 1.25)], cover='low')


def pallet_():
    b = Prop('pallet', 150)
    pallet(b)
    b.finish(colliders=[cbox(-0.6, 0.6, 0, 0.144, -0.4, 0.4)], cover='none')


def pallet_stack():
    b = Prop('pallet_stack', 500)
    r = b.rng
    for i in range(4):
        pallet(b, at=(r.uniform(-0.03, 0.03), i * 0.146, r.uniform(-0.03, 0.03)), rot=(0, r.uniform(-4, 4) + (9 if i == 3 else 0), 0),
               bottom=(i == 0), boards=5 if i == 3 else 3, missing=(1,) if i == 3 else ())
    pallet(b, at=(0.86, 0.59, 0.0), rot=(0, 90, 76), bottom=False, boards=5, missing=(3,))     # leaning on the stack
    b.finish(colliders=[cbox(-0.62, 0.95, 0, 0.6, -0.62, 0.62)], cover='low')


def tire_stack():
    b = Prop('tire_stack', 400)
    r = b.rng
    for i in range(3):
        tyre(b, at=(r.uniform(-0.04, 0.04), i * 0.205, r.uniform(-0.04, 0.04)), rot=(0, r.uniform(0, 90), 0), inner=(i == 2))
    tyre(b, at=(0.56, 0.0, 0.1), rot=(0, 20, 68))
    b.ground(center=False)
    b.finish(colliders=[cbox(-0.36, 0.36, 0, 0.64, -0.36, 0.36), cbox(0.35, 0.8, 0, 0.6, -0.25, 0.4)], cover='low')


def generator():
    b = Prop('generator', 600)
    W, D, H = 0.95, 0.62, 0.66
    y0 = 0.13
    # tube frame
    for sz in (-1, 1):
        z = sz * D / 2
        b.tube('metal_dark', [(-W / 2, y0, z), (W / 2, y0, z), (W / 2, y0 + H, z), (-W / 2, y0 + H, z), (-W / 2, y0, z)], 0.02, n=4,
               caps=False)
    for x in (-W / 2, W / 2):
        for y in (y0, y0 + H):
            b.tube('metal_dark', [(x, y, -D / 2), (x, y, D / 2)], 0.02, n=4, caps=False)
    b.box('metal_dark', (W - 0.1, 0.03, D - 0.08), at=(0, y0 + 0.02, 0))
    # engine + alternator
    b.box('metal_dark', (0.36, 0.36, 0.42), at=(-0.18, y0 + 0.05, 0))
    for i in range(2):
        b.box('metal_bare', (0.3, 0.012, 0.46), at=(-0.18, y0 + 0.16 + i * 0.1, 0))
    b.cyl('paint_red', 0.17, 0.36, at=(0.03, y0 + 0.24, 0), axis='x', n=7, caps=(False, True))
    b.box('plastic_dark', (0.05, 0.3, 0.34), at=(0.42, y0 + 0.08, 0))                # end cover / outlets
    b.box('paint_yellow', (0.012, 0.2, 0.24), at=(0.452, y0 + 0.13, 0))
    for z in (-0.06, 0.06):
        b.cyl('plastic_dark', 0.025, 0.015, at=(0.455, y0 + 0.2, z), axis='x', n=5, caps=(False, True))
    b.box('emit_red', (0.008, 0.02, 0.02), at=(0.46, y0 + 0.29, 0.08))
    # tank on top, cap, air filter, muffler
    b.box('paint_red', (0.62, 0.17, D - 0.1), at=(-0.05, y0 + 0.47, 0), bev=0.045)
    b.cyl('metal_dark', 0.045, 0.04, at=(0.1, y0 + 0.63, 0.05), n=6)
    b.cyl('plastic_dark', 0.08, 0.16, at=(-0.36, y0 + 0.28, 0.3 - 0.16), axis='z', n=6)
    b.cyl('metal_rust', 0.07, 0.3, at=(-0.36, y0 + 0.1, -0.24), axis='z', n=6, bev=0.015)
    b.tube('metal_rust', [(-0.36, y0 + 0.17, 0.06), (-0.44, y0 + 0.17, 0.12), (-0.52, y0 + 0.2, 0.12)], 0.02, n=4)
    # wheels + handles + feet
    for sz in (-1, 1):
        b.cyl('rubber', 0.13, 0.06, at=(-W / 2 + 0.12, 0.13, sz * (D / 2 + 0.03) - 0.03), axis='z', n=7)
        b.box('metal_dark', (0.05, y0, 0.05), at=(W / 2 - 0.08, 0, sz * (D / 2 - 0.03)), nobottom=True)
        b.tube('metal_dark', [(W / 2, y0 + H, sz * (D / 2 - 0.06)), (W / 2 + 0.3, y0 + H - 0.12, sz * (D / 2 - 0.06))], 0.016, n=4)
    # jerry can + cable
    b.box('paint_green_mil', (0.17, 0.4, 0.34), at=(0.82, 0, 0.25), rot=(0, 25, 0), taper=(0.9, 0.85))
    b.cyl('metal_dark', 0.03, 0.06, at=(0.76, 0.4, 0.33), n=5)
    b.tube('rubber', [(0.46, y0 + 0.2, -0.06), (0.6, 0.03, -0.2), (0.4, 0.015, -0.65), (-0.3, 0.015, -0.8), (-0.9, 0.015, -0.6)], 0.014,
           n=3, caps=False)
    b.finish(colliders=[cbox(-W / 2, W / 2, 0, y0 + H, -D / 2, D / 2)], cover='low')


def gas_cylinders():
    b = Prop('gas_cylinders', 300)

    def cyl_(mat, n=8, shoulder='paint_white'):
        b.lathe(mat, [(0, 0), (0.115, 0), (0.115, 1.2)], n=n, orient='right')
        b.lathe(shoulder, [(0.115, 1.2), (0.09, 1.33), (0.04, 1.38), (0.04, 1.46), (0, 1.46)], n=n, orient='right')
        b.cyl('metal_bare', 0.02, 0.07, at=(0.03, 1.4, 0), axis='x', n=4)
    with b.xf(at=(-0.13, 0, 0)):
        cyl_('paint_red', shoulder='paint_red')
    with b.xf(at=(0.13, 0, 0.02), rot=(0, 40, 0)):
        cyl_('metal_dark')
    mk = b.mark()
    with b.xf(at=(0.2, 0.115, 0.55), rot=(88, -62, 0)):
        cyl_('paint_yellow', n=6, shoulder='metal_bare')
    lo, hi = b.bounds(mk)
    b.box('metal_dark', (0.6, 0.03, 0.02), at=(0, 0.85, 0.125))                    # chain bar / rack
    b.box('metal_dark', (0.6, 0.9, 0.02), at=(0, 0, -0.13))
    b.finish(colliders=[cbox(-0.28, 0.28, 0, 1.46, -0.15, 0.15), cbox(lo[0], hi[0], 0, 0.24, lo[2], hi[2])], cover='low')


def cable_spool():
    b = Prop('cable_spool', 300)
    R, w = 0.9, 1.0
    with b.xf(at=(-w / 2, R, 0), rot=(0, 0, 0)):
        for x in (0, w - 0.07):
            b.lathe('wood_planks', [(0.09, 0), (R, 0), (R, 0.07), (0.09, 0.07), (0.09, 0)], n=10, at=(x, 0, 0), axis='x', orient='right')
            b.cyl('metal_bare', 0.16, 0.012, at=(x - 0.012 if x == 0 else x + 0.07, 0, 0), axis='x', n=6,
                  caps=(x == 0, x != 0))
        b.lathe('plastic_dark', [(0.62, 0.07), (0.67, 0.45), (0.6, w - 0.07)], n=10, axis='x', orient='right')
    b.tube('plastic_dark', [(0.1, 2 * 0.66 + 0.22, 0.25), (0.14, 1.3, 0.72), (0.2, 0.3, 0.95), (0.5, 0.03, 1.3), (1.2, 0.03, 1.2)], 0.035, n=3)
    b.box('wood_planks', (0.3, 0.1, 0.16), at=(0, 0, 0.5), rot=(0, 0, 0), taper=(1, 0.3))           # chocks
    b.box('wood_planks', (0.3, 0.1, 0.16), at=(0, 0, -0.5), taper=(1, 0.3))
    b.finish(colliders=[cbox(-w / 2, w / 2, 0, 2 * R, -R, R)], cover='high')


def pipe_stack():
    b = Prop('pipe_stack', 300)
    L, R = 4.0, 0.31
    n = 10

    def pipe(x, y, rot=0.0, dz=0.0):
        with b.xf(at=(x, y, -L / 2 + dz), rot=(0, rot, 0)):
            b.lathe('metal_rust', [(R - 0.03, 0), (R, 0), (R, L), (R - 0.03, L), (R - 0.03, 0)], n=n, axis='z', orient='right')
    for i, x in enumerate((-0.32, 0.32)):
        pipe(x, R, dz=(0.1, -0.15)[i])
    pipe(0.0, R + 0.545, rot=3, dz=0.25)
    for z in (-1.3, 1.3):
        b.box('wood_planks', (1.6, 0.07, 0.12), at=(0, -0.07, z))
    b.ground(center=False)
    b.finish(colliders=[cbox(-0.64, 0.64, 0, 0.7, -2.2, 2.3), cbox(-0.32, 0.32, 0.7, 1.25, -1.8, 2.3)],
             cover='low')


def scaffold():
    b = Prop('scaffold', 600)
    L, D, lev = 4.0, 1.2, 2.0
    M = 'metal_bare'
    xs = (-L / 2, 0, L / 2)

    def t(p0, p1, r=0.024):
        b.tube(M, [p0, p1], r, n=4, caps=False)
    for x in xs:
        for z in (-D / 2, D / 2):
            t((x, 0.04, z), (x, 2 * lev + 1.0, z))
            b.box('metal_dark', (0.15, 0.04, 0.15), at=(x, 0, z), nobottom=True)
        for y in (0.3, lev, 2 * lev):
            t((x, y, -D / 2), (x, y, D / 2), 0.02)
    for z in (-D / 2, D / 2):
        for y in (lev, 2 * lev):
            t((-L / 2, y, z), (L / 2, y, z), 0.02)
    for y in (lev + 0.5, lev + 1.0, 2 * lev + 0.5, 2 * lev + 1.0):                # guard rails (front)
        t((-L / 2, y, D / 2), (L / 2, y, D / 2), 0.018)
    t((-L / 2, 0.3, -D / 2), (0, lev, -D / 2), 0.018)
    t((0, lev, -D / 2), (L / 2, 2 * lev, -D / 2), 0.018)
    t((0, 0.3, D / 2), (L / 2, lev, D / 2), 0.018)
    # decks: lower complete, upper with a board fallen
    for lv in (1, 2):
        for k in range(4):
            z = -D / 2 + 0.16 + k * 0.29
            if lv == 2 and k == 1:
                b.box('wood_planks', (L * 0.95, 0.04, 0.27), at=(0.4, lev + 0.75, 0.2), rot=(8, 6, -22))
                continue
            x0 = 0.0 if not (lv == 2 and k == 3) else -1.0
            ln = L - 0.02 if x0 == 0 else L / 2
            b.box('wood_planks', (ln, 0.04, 0.27), at=(x0, lv * lev + 0.025, z))
        b.box('wood_planks', (L, 0.15, 0.025), at=(0, lv * lev + 0.065, D / 2 - 0.03))        # toe board
    # ladder
    for sx in (-0.2, 0.2):
        t((L / 2 - 0.5 + sx, 0, D / 2 + 0.55), (L / 2 - 0.5 + sx, lev + 0.9, D / 2 + 0.06), 0.018)
    for i in range(8):
        k = (i + 0.7) / 9
        y, z = lerp(0, lev + 0.9, k), lerp(D / 2 + 0.55, D / 2 + 0.06, k)
        b.tube(M, [(L / 2 - 0.7, y, z), (L / 2 - 0.3, y, z)], 0.012, n=3, caps=False)
    # debris netting on one bay
    P = [[(x, y, -D / 2 - 0.03 - 0.06 * math.sin(i * 1.9 + j)) for i, x in enumerate((-L / 2, -1.3, -0.65, 0))]
         for j, y in enumerate((lev * 2 + 0.9, lev + 1.9, lev + 0.7, lev - 0.3))]
    b.surf('fabric', P, thick=0.012, tri=True)
    b.lathe('paint_yellow', [(0, 0), (0.11, 0), (0.14, 0.26)], n=6, at=(-1.2, lev + 0.045, 0.1), orient='right')    # bucket
    b.lathe('metal_dark', [(0.14, 0.26), (0.13, 0.26), (0.105, 0.02), (0, 0.02)], n=6, at=(-1.2, lev + 0.045, 0.1), orient='right')
    b.finish(colliders=[cbox(-L / 2, L / 2, lev - 0.05, lev + 0.07, -D / 2, D / 2), cbox(-L / 2, L / 2, 2 * lev - 0.05, 2 * lev + 0.07, -D / 2, D / 2),
                        cbox(-L / 2 - 0.04, -L / 2 + 0.04, 0, 5, -D / 2, D / 2), cbox(L / 2 - 0.04, L / 2 + 0.04, 0, 5, -D / 2, D / 2)],
             cover='none')


def portable_toilet():
    b = Prop('portable_toilet', 250)
    W, H = 1.12, 2.1
    b.box('plastic_dark', (W + 0.06, 0.12, W + 0.1), at=(0, 0, 0))
    b.box('car_paint', (W, H, W), at=(0, 0.12, 0), bev=0.03)
    for sx in (-1, 1):
        for sz in (-1, 1):
            b.box('car_paint', (0.1, H - 0.02, 0.1), at=(sx * (W / 2 - 0.035), 0.12, sz * (W / 2 - 0.035)))
    b.box('paint_white', (W + 0.08, 0.2, W + 0.08), at=(0, 0.12 + H - 0.02, 0), taper=(0.7, 0.7))     # translucent roof
    with b.xf(at=(-0.42, 0.2, W / 2 + 0.005), rot=(0, -24, 0)):                                         # door ajar
        b.box('paint_white', (0.84, 1.85, 0.035), at=(0.42, 0, 0.018))
        b.box('metal_bare', (0.05, 0.12, 0.03), at=(0.76, 0.95, 0.05))
        b.box('car_paint', (0.3, 0.2, 0.006), at=(0.42, 1.45, 0.04))
    b.box('metal_dark', (0.84, 1.85, 0.01), at=(0, 0.2, W / 2 + 0.002))                                 # dark doorway
    for sx in (-1, 1):
        for y in (1.75, 1.83):
            b.box('metal_dark', (0.006, 0.03, 0.5), at=(sx * (W / 2 + 0.002), y, 0))
    b.cyl('plastic_dark', 0.05, 0.4, at=(-0.35, 0.12 + H, -0.35), n=5)
    b.finish(colliders=[cbox(-W / 2, W / 2, 0, 2.3, -W / 2, W / 2)], cover='high')


def campfire():
    b = Prop('campfire', 400)
    r = b.rng
    for i in range(8):
        a = 2 * math.pi * i / 8 + r.uniform(-0.1, 0.1)
        b.rock('concrete_dirty', (r.uniform(0.2, 0.3), r.uniform(0.12, 0.2), r.uniform(0.16, 0.24)),
               at=(0.5 * math.cos(a), 0, 0.5 * math.sin(a)), rot=(0, r.uniform(0, 360), 0), n=7)
    b.cyl('dirt', 0.43, 0.02, n=8, caps=(False, True))
    for i in range(4):
        a = math.radians(20 + i * 87)
        b.cyl('wood_dark', 0.05, 0.5, at=(0.3 * math.cos(a), 0.04, 0.3 * math.sin(a)), axis='x', n=5, r2=0.035,
              rot=(0, -math.degrees(a) + 180, 14))
    for i in range(3):
        a = r.uniform(0, 6.28)
        b.rock('emit_warm', (0.09, 0.05, 0.08), at=(0.12 * math.cos(a), 0.035, 0.12 * math.sin(a)), n=6)
    # tripod + pot
    top = (0, 1.25, 0)
    for i in range(3):
        a = math.radians(90 + 120 * i)
        b.tube('metal_dark', [(0.62 * math.cos(a), 0, 0.62 * math.sin(a)), (-0.03 * math.cos(a), 1.32, -0.03 * math.sin(a))], 0.014,
               n=3, caps=False)
    b.tube('metal_dark', [top, (0, 0.72, 0)], 0.006, n=3, caps=False)
    b.lathe('metal_dark', [(0, 0.36), (0.1, 0.37), (0.15, 0.45), (0.155, 0.58), (0.14, 0.6)], n=8, orient='right')
    b.lathe('metal_dark', [(0.14, 0.6), (0.13, 0.56), (0, 0.55)], n=8, orient='right')
    b.tube('metal_dark', [(-0.15, 0.59, 0), (-0.09, 0.69, 0), (0, 0.72, 0), (0.09, 0.69, 0), (0.15, 0.59, 0)], 0.006, n=3, caps=False)
    # log seats, mug
    b.cyl('wood_dark', 0.17, 0.75, at=(-0.4, 0.17, 1.05), axis='x', n=7)
    b.cyl('wood_dark', 0.2, 0.42, at=(1.05, 0, -0.2), n=7)
    b.finish(colliders=[cbox(-0.62, 0.62, 0, 0.5, -0.62, 0.62)], cover='none')


def tent():
    b = Prop('tent', 400)
    # ridge tent with one collapsed corner (+z = door)
    L, W, H = 2.2, 1.5, 1.15
    xs = [-W / 2 - 0.1, -W / 4, 0, W / 4, W / 2 + 0.1]
    ys = [0.0, H * 0.58, H, H * 0.58, 0.0]
    P = []
    for i, z in enumerate((-L / 2, -L / 6, L / 6, L / 2)):
        row = []
        for x, y in zip(xs, ys):
            sag = 0.07 * math.sin(math.pi * i / 3) * (1 if 0 < y < H else 0.4 if y == H else 0)
            row.append((x * (1 - 0.03 * (i % 2)), max(0, y - sag), z))
        P.append(row)
    mk = b.mark()
    b.surf('fabric', P, flip=True)
    # back wall and front door flaps (one tied back)
    b.surf('fabric', [[(-W / 2 - 0.1, 0, -L / 2), (0, 0, -L / 2 - 0.02), (W / 2 + 0.1, 0, -L / 2)],
                      [(-W / 4, H * 0.58, -L / 2), (0, H * 0.6, -L / 2), (W / 4, H * 0.58, -L / 2)],
                      [(0, H, -L / 2), (0, H, -L / 2), (0, H, -L / 2)]], flip=True)
    b.surf('fabric', [[(-W / 2 - 0.1, 0, L / 2), (-0.03, 0, L / 2 + 0.02)], [(-W / 4, H * 0.58, L / 2), (-0.015, H * 0.6, L / 2)],
                      [(0, H, L / 2), (0, H, L / 2)]])
    b.surf('fabric', [[(W / 2 + 0.1, 0, L / 2), (0.5, 0, L / 2 + 0.25)], [(W / 4, H * 0.58, L / 2), (0.3, H * 0.6, L / 2 + 0.12)],
                      [(0, H, L / 2), (0, H, L / 2)]], flip=True)

    def slump(V):
        w = np.clip((V[:, 0] + 0.1) / 1.0, 0, 1) * np.clip((-V[:, 2] + 0.2) / 1.2, 0, 1)
        V[:, 1] *= 1 - 0.5 * w
        return V
    b.warp(mk, slump)
    b.solid(mk, 0.012)
    b.box('plastic_dark', (W + 0.1, 0.012, L - 0.05), at=(0, 0.0, 0))
    b.box('fabric', (0.6, 0.07, 1.8), at=(-0.3, 0.012, -0.1), bev=0.025)                # sleeping mat inside
    for z in (-L / 2, L / 2):
        b.tube('metal_bare', [(0, 0, z), (0, H + 0.08 if z > 0 else H * 0.8, z)], 0.012, n=3, caps=False)
    for (x, z, tx, tz) in ((-W / 2 - 0.1, L / 2, -1.25, L / 2 + 0.5), (-W / 2 - 0.1, -L / 2, -1.25, -L / 2 - 0.5),
                           (0, L / 2, 0, L / 2 + 1.0), (W / 2 + 0.1, L / 2, 1.25, L / 2 + 0.5)):
        y0 = H if x == 0 else 0.5
        b.tube('fabric', [(x * (0.6 if x else 1), y0, z), (tx, 0.0, tz)], 0.005, n=3, caps=False)
        b.box('metal_bare', (0.02, 0.1, 0.02), at=(tx, 0, tz), rot=(20, 0, 0), nobottom=True)
    b.cyl('metal_dark', 0.09, 0.13, at=(0.5, 0, L / 2 + 0.55), n=6)                     # cooking pot
    b.ground(center=False)
    b.finish(colliders=[cbox(-W / 2, W / 2, 0, 1.0, -L / 2, L / 2)], cover='low')


def sleeping_bags():
    b = Prop('sleeping_bags', 300)

    def bag(mat='fabric', n=6):
        mk = b.mark()
        prof = [(0, 0), (0.2, 0.04), (0.3, 0.3), (0.33, 0.6), (0.27, 1.3), (0.17, 1.85), (0, 1.9)]
        b.lathe(mat, prof, n=n, axis='z', scale=(1, 1, 0.3), at=(0, 0.07, -0.95), smooth=True)
    b.box('plastic_dark', (0.6, 0.02, 1.9), at=(-0.5, 0, 0))
    b.box('plastic_dark', (0.6, 0.02, 1.9), at=(0.45, 0, 0.1), rot=(0, 7, 0))
    with b.xf(at=(-0.5, 0.02, 0)):
        bag()
    with b.xf(at=(0.45, 0.02, 0.1), rot=(0, 7, 0)):
        bag()
        b.sphere('fabric', 0.16, at=(0, 0.1, -0.78), n=6, m=3, scale=(1.3, 0.5, 0.9))
    b.cyl('fabric', 0.13, 0.5, at=(-0.2, 0.13, 1.25), axis='x', n=8, rot=(0, 20, 0))    # rolled bag
    b.box('plastic_dark', (0.03, 0.27, 0.27), at=(0.05, 0.0, 1.17), rot=(0, 20, 0))
    b.cyl('metal_bare', 0.035, 0.2, at=(-0.05, 0, -1.1), n=5)
    b.box('cardboard', (0.25, 0.008, 0.18), at=(-0.05, 0, 0.3), rot=(0, 30, 0))
    b.ground(center=False)
    b.finish(colliders=[], cover='none')


def radio_set():
    b = Prop('radio_set', 600)
    G = 'paint_green_mil'
    TW, TD, TH = 1.3, 0.65, 0.76
    b.box('wood_planks', (TW, 0.035, TD), at=(0, TH - 0.035, 0), bev=0.008)
    for sx in (-1, 1):
        for sz in (-1, 1):
            b.tube('metal_dark', [(sx * (TW / 2 - 0.08), TH - 0.04, sz * (TD / 2 - 0.06)), (sx * (TW / 2 - 0.02), 0, sz * (TD / 2 - 0.02))],
                   0.014, n=4, caps=False)
        b.tube('metal_dark', [(sx * (TW / 2 - 0.05), 0.3, -TD / 2 + 0.04), (sx * (TW / 2 - 0.05), 0.3, TD / 2 - 0.04)], 0.01, n=3,
               caps=False)
    # main transceiver
    with b.xf(at=(-0.22, TH, -0.05), rot=(0, 6, 0)):
        b.box(G, (0.5, 0.3, 0.36), bev=0.02)
        b.box('metal_dark', (0.44, 0.24, 0.012), at=(0, 0.03, 0.182))
        b.box('glass', (0.16, 0.07, 0.006), at=(-0.1, 0.17, 0.19))
        b.box('emit_red', (0.02, 0.02, 0.008), at=(0.17, 0.22, 0.19))
        for x, y, rr in ((0.07, 0.2, 0.035), (0.15, 0.1, 0.025), (-0.12, 0.08, 0.022)):
            b.cyl('plastic_dark', rr, 0.03, at=(x, y, 0.188), axis='z', n=6, caps=(False, True))
        b.cyl('metal_dark', 0.02, 0.1, at=(0.2, 0.3, -0.12), n=5, caps=(False, False))
        b.tube('metal_dark', [(0.2, 0.4, -0.12), (0.21, 1.5, -0.13), (0.26, 2.5, -0.18)], [0.008, 0.006, 0.003], n=3)   # whip antenna
        b.box('fabric', (0.5, 0.012, 0.05), at=(0, 0.3, 0.0))
    # amplifier / power unit, handset, headphones, papers, mug
    b.box(G, (0.3, 0.2, 0.3), at=(0.3, TH, -0.1))
    b.box('metal_dark', (0.26, 0.16, 0.01), at=(0.3, TH + 0.02, 0.052))
    for x in (0.23, 0.37):
        b.cyl('plastic_dark', 0.025, 0.025, at=(x, TH + 0.1, 0.055), axis='z', n=5, caps=(False, True))
    b.box('plastic_dark', (0.06, 0.05, 0.2), at=(0.0, TH, 0.2), rot=(0, 30, 0))           # handset
    b.tube('plastic_dark', [(-0.05, TH + 0.02, 0.27), (-0.2, TH + 0.01, 0.3), (-0.3, TH + 0.06, 0.2), (-0.32, TH + 0.1, 0.13)], 0.007,
           n=3, caps=False)
    for sx in (-1, 1):
        b.cyl('plastic_dark', 0.045, 0.035, at=(0.48 + sx * 0.07, TH, 0.2), n=6)
    b.tube('plastic_dark', [(0.41, TH + 0.03, 0.2), (0.43, TH + 0.1, 0.2), (0.53, TH + 0.1, 0.2), (0.55, TH + 0.03, 0.2)], 0.008, n=3,
           caps=False)
    b.box('paint_white', (0.3, 0.004, 0.21), at=(0.32, TH, 0.22), rot=(0, -15, 0))
    b.box('cardboard', (0.15, 0.015, 0.2), at=(-0.5, TH, 0.2), rot=(0, 20, 0))
    b.cyl('metal_bare', 0.04, 0.09, at=(0.55, TH, -0.2), n=6)
    # battery + cable under the table, folding stool
    b.box('plastic_dark', (0.32, 0.22, 0.18), at=(-0.3, 0, -0.1), bev=0.015)
    for x in (-0.4, -0.2):
        b.cyl('metal_bare', 0.015, 0.03, at=(x, 0.22, -0.1), n=4)
    b.tube('rubber', [(-0.4, 0.24, -0.1), (-0.55, 0.45, -0.2), (-0.4, TH + 0.05, -0.24)], 0.008, n=3, caps=False)
    with b.xf(at=(0.1, 0, 0.75), rot=(0, 20, 0)):
        b.box('fabric', (0.38, 0.02, 0.34), at=(0, 0.44, 0))
        for sx in (-1, 1):
            b.tube('metal_dark', [(sx * 0.19, 0, -0.17), (sx * 0.19, 0.44, 0.17)], 0.012, n=3, caps=False)
            b.tube('metal_dark', [(sx * 0.19, 0, 0.17), (sx * 0.19, 0.44, -0.17)], 0.012, n=3, caps=False)
    b.finish(colliders=[cbox(-TW / 2, TW / 2, 0, 1.1, -TD / 2, TD / 2)], cover='low',
             markers=[{"type": "use", "p": [0, 0.5, 1.1]}])


def beacon():
    b = Prop('beacon', 600)
    # surveyor tripod
    hub = (0, 1.0, 0)
    for i in range(3):
        a = math.radians(90 + 120 * i)
        c, s_ = math.cos(a), math.sin(a)
        b.tube('wood_dark', [(0.55 * c, 0, 0.55 * s_), (0.06 * c, 1.0, 0.06 * s_)], 0.022, n=4)
        b.tube('metal_dark', [(0.3 * c, 0.46, 0.3 * s_), (0, 0.4, 0)], 0.008, n=3, caps=False)
        sandbag(b, (0.6 * c, 0, 0.6 * s_), yaw=-math.degrees(a) + 90, L=0.45, W=0.26, H=0.13)
    b.cyl('metal_dark', 0.09, 0.07, at=(0, 0.97, 0), n=6)
    b.cyl('metal_bare', 0.022, 0.62, at=(0, 1.0, 0), n=5, caps=(False, False))        # mast
    # dish (two-sided) with feed
    with b.xf(at=(0, 1.22, 0.06), rot=(-62, 25, 0)):
        prof = [(0, 0), (0.17, 0.02), (0.32, 0.085)]
        b.lathe('metal_bare', prof, n=10, orient='left')
        b.lathe('paint_white', [(0.32, 0.085), (0.17, 0.012), (0, -0.01)], n=10, orient='left')
        for k in range(3):
            a = math.radians(120 * k)
            b.tube('metal_dark', [(0.3 * math.cos(a), 0.08, 0.3 * math.sin(a)), (0, 0.33, 0)], 0.006, n=3, caps=False)
        b.cyl('metal_dark', 0.03, 0.06, at=(0, 0.3, 0), n=5)
    # lamp in a wire cage on top
    b.cyl('metal_dark', 0.05, 0.05, at=(0, 1.6 - 0.14, 0), n=6)
    b.sphere('emit_red', 0.05, at=(0, 1.6 - 0.045, 0), n=6, m=3)
    for k in range(3):
        a = math.radians(60 + 120 * k)
        c, s_ = math.cos(a), math.sin(a)
        b.tube('metal_bare', [(0.055 * c, 1.5, 0.055 * s_), (0.065 * c, 1.57, 0.065 * s_), (0, 1.615, 0)], 0.004, n=3, caps=False)
    # control box taped to the mast, battery, solar panel, cables
    b.box('plastic_dark', (0.16, 0.2, 0.09), at=(0, 1.05, -0.08), bev=0.012)
    b.box('emit_red', (0.015, 0.015, 0.006), at=(0.04, 1.2, -0.128))
    b.box('paint_yellow', (0.05, 0.03, 0.01), at=(-0.03, 1.12, -0.13))
    b.lathe('fabric', [(0.05, 0), (0.05, 0.04)], n=5, at=(0, 1.1, -0.03), orient='right', scale=(1.9, 1, 1.4))
    b.box('plastic_dark', (0.3, 0.2, 0.18), at=(0.25, 0, -0.42), rot=(0, 20, 0), bev=0.015)
    for x in (0.17, 0.33):
        b.cyl('metal_bare', 0.014, 0.03, at=(x, 0.2, -0.42 + (x - 0.25) * -0.36), n=4)
    b.tube('rubber', [(0.17, 0.22, -0.39), (0.1, 0.5, -0.3), (0.02, 1.06, -0.12)], 0.007, n=3, caps=False)
    b.tube('paint_red', [(0.33, 0.22, -0.45), (0.3, 0.6, -0.3), (0.05, 1.08, -0.12)], 0.007, n=3, caps=False)
    with b.xf(at=(-0.55, 0, -0.5), rot=(-58, -35, 0)):
        b.box('metal_bare', (0.6, 0.025, 0.42), at=(0, 0, 0.21))
        b.box('glass', (0.56, 0.008, 0.38), at=(0, 0.025, 0.21))
    b.tube('metal_dark', [(-0.42, 0.3, -0.25), (-0.35, 0, -0.1)], 0.01, n=3, caps=False)
    b.tube('rubber', [(-0.45, 0.02, -0.45), (-0.2, 0.015, -0.55), (0.12, 0.02, -0.48)], 0.007, n=3, caps=False)
    b.floor()
    b.finish(colliders=[cbox(-0.35, 0.35, 0, 1.6, -0.35, 0.35)], cover='none', markers=[{"type": "use", "p": [0, 0.5, 0.9]}])


def flare_box():
    b = Prop('flare_box', 150)
    W, H, D = 0.42, 0.16, 0.26
    t = 0.012
    b.box('paint_red', (W, H, D))
    body = b.parts[-1]
    body['F'] = [f for f in body['F'] if not all(body['V'][i][1] > H - 1e-4 for i in f)]
    x0, x1, z0, z1 = -W / 2 + t, W / 2 - t, -D / 2 + t, D / 2 - t
    V = [(x0, t, z0), (x1, t, z0), (x1, H, z0), (x0, H, z0), (x0, t, z1), (x1, t, z1), (x1, H, z1), (x0, H, z1),
         (-W / 2, H, -D / 2), (W / 2, H, -D / 2), (W / 2, H, D / 2), (-W / 2, H, D / 2)]
    F = [(0, 1, 2, 3), (5, 4, 7, 6), (4, 0, 3, 7), (1, 5, 6, 2), (4, 5, 1, 0),
         (3, 2, 9, 8), (2, 6, 10, 9), (6, 7, 11, 10), (7, 3, 8, 11)]
    b.add('paint_red', V, F, orient=False)
    with b.xf(at=(0, H, -D / 2), rot=(-112, 0, 0)):
        b.box('paint_red', (W + 0.01, 0.014, D + 0.005), at=(0, 0, D / 2))
        b.box('paint_white', (0.24, 0.004, 0.1), at=(0, -0.004, D / 2))
    for i in range(4):
        b.cyl('paint_yellow' if i == 2 else 'paint_red', 0.022, 0.3, at=(-0.15, 0.035 + (0.03 if i % 2 else 0), -0.07 + i * 0.047),
              axis='x', n=4, rot=(0, (i - 2) * 3, 0))
    b.cyl('paint_red', 0.022, 0.3, at=(0.1, 0.022, 0.3), axis='x', n=4, rot=(0, 40, 0))
    b.box('paint_white', (0.2, 0.07, 0.004), at=(0, 0.05, D / 2 + 0.002))
    b.finish(colliders=[], cover='none')


def corpse_bag():
    b = Prop('corpse_bag', 300)
    r = b.rng

    def bag(seed):
        mk = b.mark()
        prof = [(0, 0), (0.13, 0.03), (0.19, 0.22), (0.27, 0.5), (0.25, 0.95), (0.19, 1.5), (0.15, 1.9), (0, 1.95)]
        b.lathe('plastic_dark', prof, n=6, axis='z', at=(0, 0.11, -0.97), smooth=True, rot=(0, 0, 30))

        def sh(V):
            c = V.mean(0)
            V[:, 1] = np.maximum(0.0, 0.11 + (V[:, 1] - 0.11) * (0.62 + 0.1 * np.sin(V[:, 2] * 4 + seed)))
            V[:, 1] = np.where(V[:, 1] < 0.06, 0.0, V[:, 1])
            return V
        b.warp(mk, sh)
        b.box('metal_bare', (0.012, 0.006, 1.5), at=(0.0, 0.265, 0.05), rot=(-2.5, 0, 0))
        b.box('paint_white', (0.09, 0.004, 0.06), at=(0.1, 0.21, 0.75), rot=(8, 20, -28))
    for i, x in enumerate((-0.75, 0, 0.75)):
        with b.xf(at=(x, 0, r.uniform(-0.06, 0.06)), rot=(0, r.uniform(-4, 4), 0)):
            bag(i * 2.1)
    b.box('fabric', (0.5, 0.05, 0.35), at=(1.3, 0, 0.6), rot=(0, 15, 0))               # folded sheets
    b.finish(colliders=[cbox(-1.05, 1.05, 0, 0.3, -1.0, 1.0)], cover='none')


BUILD = dict(oil_drum=oil_drum, oil_drums_group=oil_drums_group, pallet=pallet_, pallet_stack=pallet_stack,
             tire_stack=tire_stack, generator=generator, gas_cylinders=gas_cylinders, cable_spool=cable_spool,
             pipe_stack=pipe_stack, scaffold=scaffold, portable_toilet=portable_toilet, campfire=campfire, tent=tent,
             sleeping_bags=sleeping_bags, radio_set=radio_set, beacon=beacon, flare_box=flare_box, corpse_bag=corpse_bag)

if __name__ == '__main__':
    run(BUILD)

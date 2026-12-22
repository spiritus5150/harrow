"""HARROW prop kit - loot containers (front = +Z, origin floor centre)."""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from prop_lib import Prop, cbox, lerp, run


def use(z, y=0.5):
    return [{"type": "use", "p": [0, y, round(z, 2)]}]


def loot_crate():
    b = Prop('loot_crate', 300)
    W, H, D = 0.9, 0.56, 0.6
    b.box('wood_planks', (W - 0.04, H, D - 0.04), bev=0.012)
    for sz in (-1, 1):                              # frame boards front/back
        z = sz * (D / 2 - 0.012)
        for sx in (-1, 1):
            b.box('wood_planks', (0.09, H, 0.03), at=(sx * (W / 2 - 0.045), 0, z))
        for y in (0, H - 0.09):
            b.box('wood_planks', (W - 0.18, 0.09, 0.03), at=(0, y, z))
    b.beam('wood_planks', (-W / 2 + 0.12, 0.1, D / 2 - 0.012), (W / 2 - 0.12, H - 0.1, D / 2 - 0.012), 0.09, 0.028,
           up=(0, 0, 1))                            # diagonal brace on the front
    for sx in (-1, 1):                              # end battens + rope handles
        x = sx * (W / 2 - 0.012)
        for z in (-D / 2 + 0.07, D / 2 - 0.07):
            b.box('wood_planks', (0.03, H, 0.09), at=(x, 0, z))
        b.tube('fabric', [(x, 0.36, -0.1), (x + sx * 0.05, 0.27, -0.05), (x + sx * 0.05, 0.27, 0.05), (x, 0.36, 0.1)],
               0.014, n=3, caps=False)
    # lid, prised open and skewed
    with b.xf(at=(0.02, H + 0.005, -D / 2 + 0.01), rot=(-9, 4, 0)):
        b.box('wood_planks', (W + 0.02, 0.035, D + 0.02), at=(0, 0, D / 2), bev=0.008)
    b.box('paint_white', (0.26, 0.14, 0.006), at=(-0.12, 0.2, D / 2 + 0.006))                 # stencil panel
    b.finish(colliders=[cbox(-W / 2, W / 2, 0, H + 0.05, -D / 2, D / 2)], cover='low', markers=use(D / 2 + 0.5))


def loot_military():
    b = Prop('loot_military', 400)
    W, D = 1.1, 0.5
    G = 'paint_green_mil'
    b.box(G, (W, 0.33, D), at=(0, 0.03, 0), bev=0.03)
    b.box('metal_dark', (W - 0.03, 0.02, D - 0.03), at=(0, 0.355, 0))                           # gasket gap
    b.box(G, (W, 0.15, D), at=(0, 0.37, 0), bev=0.035)
    for x in (-0.36, 0, 0.36):                                                                  # moulded ribs
        b.box(G, (0.07, 0.50, D + 0.024), at=(x, 0.025, 0))
    for x in (-0.38, 0.38):                                                                      # latches
        b.box('metal_dark', (0.1, 0.13, 0.014), at=(x - 0.18 * np.sign(x), 0.28, D / 2 + 0.007))
        b.box('metal_bare', (0.065, 0.10, 0.022), at=(x - 0.18 * np.sign(x), 0.30, D / 2 + 0.016), rot=(8, 0, 0))
    b.box('metal_bare', (0.065, 0.10, 0.022), at=(0.42, 0.33, D / 2 + 0.03), rot=(55, 0, 0))    # one latch popped
    b.box('metal_dark', (0.1, 0.13, 0.014), at=(0.42, 0.28, D / 2 + 0.007))
    b.tube('plastic_dark', [(-0.09, 0.2, D / 2 + 0.01), (-0.09, 0.17, D / 2 + 0.05), (0.09, 0.17, D / 2 + 0.05),
                            (0.09, 0.2, D / 2 + 0.01)], 0.014, n=4, caps=False)                # front handle
    for sx in (-1, 1):                                                                           # end handles
        x = sx * (W / 2)
        b.box('metal_dark', (0.012, 0.07, 0.2), at=(x + sx * 0.004, 0.2, 0))
        b.tube('plastic_dark', [(x, 0.25, -0.08), (x + sx * 0.035, 0.16, -0.07), (x + sx * 0.035, 0.16, 0.07),
                                (x, 0.25, 0.08)], 0.013, n=3, caps=False)
        for sz in (-1, 1):
            b.box('plastic_dark', (0.09, 0.03, 0.09), at=(sx * (W / 2 - 0.1), 0, sz * (D / 2 - 0.09)))
    b.box('paint_yellow', (0.2, 0.07, 0.005), at=(-0.18, 0.12, D / 2 + 0.004))                  # stencils
    b.box('paint_white', (0.12, 0.035, 0.005), at=(0.2, 0.44, D / 2 + 0.004))
    b.box('paint_white', (0.3, 0.004, 0.1), at=(0.18, 0.52, 0.05), rot=(0, 12, 0))
    b.finish(colliders=[cbox(-W / 2, W / 2, 0, 0.52, -D / 2, D / 2)], cover='low', markers=use(D / 2 + 0.5))


def loot_medical():
    b = Prop('loot_medical', 400)
    W, H, D = 0.62, 1.25, 0.36
    y0 = 0.14
    # cabinet shell (hollow), on legs
    t = 0.02
    b.box('paint_white', (W, H, t), at=(0, y0, -D / 2 + t / 2))
    for sx in (-1, 1):
        b.box('paint_white', (t, H, D), at=(sx * (W / 2 - t / 2), y0, 0))
    for y in (y0, y0 + H - t):
        b.box('paint_white', (W - 2 * t, t, D - t), at=(0, y, t / 2))
    for y in (0.55, 0.95):
        b.box('metal_bare', (W - 2 * t, 0.012, D - 0.06), at=(0, y, 0))
    b.box('paint_white', (W + 0.03, 0.03, D + 0.03), at=(0, y0 + H, 0), bev=0.01)
    for sx in (-1, 1):
        for sz in (-1, 1):
            b.box('metal_bare', (0.03, y0, 0.03), at=(sx * (W / 2 - 0.03), 0, sz * (D / 2 - 0.03)), nobottom=True)
    # left door closed with red cross, right door swung open
    dw = W / 2 - 0.004
    b.box('paint_white', (dw, H - 0.02, 0.018), at=(-W / 4, y0 + 0.01, D / 2 + 0.009))
    b.box('paint_red', (0.2, 0.065, 0.006), at=(-W / 4, y0 + H * 0.66, D / 2 + 0.02))
    b.box('paint_red', (0.065, 0.2, 0.006), at=(-W / 4, y0 + H * 0.66 - 0.068, D / 2 + 0.02))
    b.box('chrome', (0.016, 0.14, 0.02), at=(-0.03, y0 + H * 0.42, D / 2 + 0.026))
    with b.xf(at=(W / 2, y0 + 0.01, D / 2), rot=(0, 105, 0)):
        b.box('paint_white', (dw, H - 0.02, 0.018), at=(-dw / 2, 0, 0.009))
        b.box('chrome', (0.016, 0.14, 0.02), at=(-dw + 0.03, H * 0.42, 0.026))
    # contents
    b.box('paint_white', (0.2, 0.1, 0.16), at=(0.12, 0.562, 0.02), rot=(0, 10, 0))
    b.box('cardboard', (0.16, 0.14, 0.18), at=(0.14, 0.962, 0.0))
    b.cyl('paint_white', 0.035, 0.12, at=(-0.14, 0.962, 0.02), n=6)
    # trauma bag on the floor in front
    with b.xf(at=(-0.12, 0, D / 2 + 0.2), rot=(0, 18, 0)):
        b.box('paint_red', (0.52, 0.27, 0.26), bev=0.05)
        b.box('paint_white', (0.16, 0.05, 0.006), at=(0, 0.11, 0.132))
        b.box('paint_white', (0.05, 0.16, 0.006), at=(0, 0.055, 0.132))
        b.box('paint_red', (0.12, 0.2, 0.22), at=(0.3, 0.02, 0), taper=(0.8, 0.9))
        b.tube('plastic_dark', [(-0.14, 0.26, 0.05), (-0.1, 0.36, 0.0), (0.1, 0.36, 0.0), (0.14, 0.26, -0.05)], 0.014,
               n=3, caps=False)
        b.box('metal_bare', (0.5, 0.008, 0.012), at=(0, 0.27, 0.0))
    b.finish(colliders=[cbox(-W / 2, W / 2, 0, y0 + H, -D / 2, D / 2), cbox(-0.42, 0.2, 0, 0.3, D / 2, D / 2 + 0.38)],
             cover='low', markers=use(D / 2 + 0.75))


def loot_locker():
    b = Prop('loot_locker', 300)
    W, H, D = 0.62, 1.8, 0.46
    M = 'metal_plate'
    t = 0.015
    b.box(M, (W, H, t), at=(0, 0, -D / 2 + t / 2))
    for x in (-W / 2 + t / 2, 0, W / 2 - t / 2):
        b.box(M, (t, H, D), at=(x, 0, 0))
    b.box(M, (W, 0.03, D), at=(0, H - 0.03, 0))
    b.box(M, (W, 0.1, D), at=(0, 0, 0))
    b.box(M, (0.28, 0.012, D - 0.04), at=(0.15, 1.45, 0))                # shelf in the open bay
    b.box('fabric', (0.22, 0.1, 0.3), at=(0.15, 1.462, 0), taper=(0.9, 0.9))     # folded jacket
    b.cyl('fabric', 0.03, 0.5, at=(0.2, 0.85, 0.05), n=5, rot=(0, 0, 8))  # something hanging
    b.box('plastic_dark', (0.2, 0.12, 0.28), at=(0.15, 0.1, 0.02), rot=(0, 15, 0))   # boots
    dw = W / 2 - 0.006

    def door(ajar):
        b.box(M, (dw, H - 0.12, 0.016), at=(dw / 2, 0, 0.008))
        for y in (1.44, 1.52, 0.22):
            b.box('metal_dark', (0.16, 0.022, 0.006), at=(dw / 2, y, 0.018))
        b.box('metal_bare', (0.03, 0.1, 0.03), at=(dw - 0.045, 0.95, 0.03))
        b.box('paint_white', (0.1, 0.04, 0.004), at=(dw / 2, 1.62, 0.018))
    with b.xf(at=(-W / 2 + 0.003, 0.11, D / 2), rot=(0, 0, 0)):
        door(False)
        b.box('metal_bare', (0.045, 0.06, 0.02), at=(dw - 0.045, 0.86, 0.05))          # padlock
    with b.xf(at=(W / 2 - 0.003, 0.11, D / 2), rot=(0, 0, 0), scale=(-1, 1, 1)):
        with b.xf(rot=(0, -62, 0)):
            door(True)
    b.box('cardboard', (0.3, 0.2, 0.3), at=(-0.1, H, 0), rot=(0, 20, 0))
    mk = b.mark()
    b.finish(colliders=[cbox(-W / 2, W / 2, 0, H, -D / 2, D / 2)], cover='high', markers=use(D / 2 + 0.6))


def loot_toolbox():
    b = Prop('loot_toolbox', 400)
    W, D = 0.7, 0.46
    R = 'paint_red'
    y0 = 0.13
    b.box(R, (W, 0.52, D), at=(0, y0, 0), bev=0.012)                      # roller cabinet
    b.box(R, (W - 0.02, 0.33, D - 0.04), at=(0, y0 + 0.535, -0.01), bev=0.012)   # top chest
    ys = [(y0 + 0.03, 0.19), (y0 + 0.23, 0.13), (y0 + 0.37, 0.13), (y0 + 0.56, 0.11), (y0 + 0.68, 0.09)]
    for i, (y, h) in enumerate(ys):
        out = 0.17 if i == 2 else (0.03 if i == 4 else 0.0)
        wd = W - 0.06 if i < 3 else W - 0.08
        zf = D / 2 + out - (0.03 if i >= 3 else 0)
        b.box(R, (wd, h, 0.02), at=(0, y, zf + 0.004))
        b.box('chrome', (wd - 0.06, 0.018, 0.018), at=(0, y + h - 0.02, zf + 0.022))
        if out > 0.1:                                                  # open drawer body + tools
            b.box('metal_dark', (wd - 0.02, 0.012, out), at=(0, y + 0.01, D / 2 + out / 2))
            b.box('chrome', (0.3, 0.015, 0.03), at=(-0.05, y + 0.025, D / 2 + 0.09), rot=(0, 20, 0))
    # lid of the top chest, raised
    with b.xf(at=(0, y0 + 0.87, -D / 2 + 0.01), rot=(-58, 0, 0)):
        b.box(R, (W - 0.02, 0.035, D - 0.04), at=(0, 0, (D - 0.04) / 2))
    # side handle, casters
    b.tube('chrome', [(W / 2, y0 + 0.4, -0.14), (W / 2 + 0.06, y0 + 0.4, -0.12), (W / 2 + 0.06, y0 + 0.4, 0.12),
                      (W / 2, y0 + 0.4, 0.14)], 0.014, n=4, caps=False)
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * (W / 2 - 0.07), sz * (D / 2 - 0.07)
            b.cyl('rubber', 0.065, 0.04, at=(x - 0.02, 0.065, z), axis='x', n=6)
    b.finish(colliders=[cbox(-W / 2, W / 2, 0, y0 + 0.87, -D / 2, D / 2)], cover='low', markers=use(D / 2 + 0.6))


def loot_duffel():
    b = Prop('loot_duffel', 300)
    L = 0.85
    mk = b.mark()
    prof = [(0, 0), (0.15, 0.015), (0.2, 0.09), (0.215, 0.3), (0.205, 0.58), (0.19, L - 0.08), (0.14, L - 0.012), (0, L)]
    b.lathe('fabric', prof, n=9, at=(-L / 2, 0.2, 0), axis='x', smooth=True)

    for x in (-0.2, 0.19):                                                  # webbing straps round the bag
        b.lathe('plastic_dark', [(0.221, 0), (0.221, 0.045)], n=9, at=(x, 0.2, 0), axis='x', orient='right')

    def sag(V):
        k = np.where(V[:, 1] > 0.2, 0.74 + 0.14 * np.sin(V[:, 0] * 9 + 1) + 0.08 * np.sin(V[:, 2] * 14), 0.8)
        V[:, 1] = 0.2 + (V[:, 1] - 0.2) * k
        V[:, 1] = np.maximum(V[:, 1], 0.012)
        V[:, 2] *= 1.18 + 0.06 * np.sin(V[:, 0] * 6)
        return V
    b.warp(mk, sag)
    for x in (-0.2, 0.19):
        b.tube('plastic_dark', [(x + 0.02, 0.33, 0.1), (x + 0.05, 0.42, 0.03), (-x * 0.3, 0.44, 0.0)], 0.014, n=3, caps=False)
        b.tube('plastic_dark', [(x + 0.02, 0.33, -0.1), (x + 0.05, 0.36, -0.2), (-x * 0.3, 0.26, -0.27)], 0.014, n=3, caps=False)
    b.box('metal_bare', (0.5, 0.012, 0.02), at=(0, 0.34, 0.0))           # zip
    b.box('fabric', (0.22, 0.12, 0.03), at=(0.02, 0.14, 0.235), rot=(-14, 0, 0), bev=0.012)   # side pocket
    b.box('paint_white', (0.09, 0.05, 0.004), at=(-0.25, 0.2, 0.24), rot=(-10, 0, 0))
    b.tube('plastic_dark', [(-0.4, 0.25, 0.0), (-0.52, 0.03, 0.12), (-0.3, 0.012, 0.34), (0.1, 0.012, 0.36), (0.42, 0.02, 0.2),
                            (0.41, 0.24, 0.0)], 0.016, n=3, caps=False)    # shoulder strap on the ground
    b.ground(center=False)
    b.finish(colliders=[cbox(-L / 2, L / 2, 0, 0.4, -0.24, 0.24)], cover='none', markers=use(0.7))


def loot_fridge():
    b = Prop('loot_fridge', 250)
    W, H, D = 0.6, 1.72, 0.6
    Wm = 'paint_white'
    t = 0.035
    b.box(Wm, (W, H, t), at=(0, 0.03, -D / 2 + t / 2))
    for sx in (-1, 1):
        b.box(Wm, (t, H, D), at=(sx * (W / 2 - t / 2), 0.03, 0))
    for y in (0.03, 1.2, H - t + 0.03):
        b.box(Wm, (W - 2 * t, t if y != 0.03 else 0.12, D - t), at=(0, y, t / 2))
    for y in (0.5, 0.85):
        b.box('glass', (W - 2 * t, 0.01, D - 0.12), at=(0, y, 0))
    b.box('cardboard', (0.2, 0.12, 0.2), at=(-0.1, 0.51, 0), rot=(0, 20, 0))
    b.cyl('paint_green_mil', 0.04, 0.24, at=(0.14, 0.86, 0.05), n=6)
    b.box('metal_dark', (W - 0.08, 0.5, 0.02), at=(0, 0.25, -D / 2 - 0.01))     # coil guard
    dt = 0.055
    b.box('plastic_dark', (W - 0.1, 0.03, D - 0.1), at=(0, 0, 0))
    b.box(Wm, (W, H - 1.215, dt), at=(0, 1.245, D / 2 + dt / 2))      # freezer door (shut)
    b.box('chrome', (0.025, 0.25, 0.03), at=(-W / 2 + 0.05, 1.3, D / 2 + dt + 0.012))
    with b.xf(at=(W / 2, 0.035, D / 2), rot=(0, 48, 0)):                        # main door ajar
        b.box(Wm, (W, 1.195, dt), at=(-W / 2, 0, dt / 2), bev=0.012)
        b.box('chrome', (0.025, 0.4, 0.03), at=(-W + 0.05, 0.72, dt + 0.012))
        b.box(Wm, (W - 0.12, 0.07, 0.07), at=(-W / 2, 0.45, -0.035))           # door bin
    b.finish(colliders=[cbox(-W / 2, W / 2, 0, H, -D / 2, D / 2 + 0.06)], cover='high', markers=use(D / 2 + 0.7))


def loot_safe():
    b = Prop('loot_safe', 250)
    W, H, D = 0.52, 0.7, 0.5
    b.box('metal_dark', (W, H - 0.03, D), at=(0, 0.03, 0), bev=0.02)
    b.box('metal_dark', (W - 0.06, 0.03, D - 0.06), at=(0, 0, 0))
    b.box('metal_plate', (W - 0.07, H - 0.11, 0.03), at=(0, 0.07, D / 2 + 0.012), bev=0.01)
    # dial
    b.cyl('chrome', 0.055, 0.02, at=(-0.07, 0.48, D / 2 + 0.027), axis='z', n=10, caps=(False, True))
    b.cyl('metal_dark', 0.03, 0.03, at=(-0.07, 0.48, D / 2 + 0.047), axis='z', n=6, caps=(False, True))
    # 3 spoke handle
    b.cyl('chrome', 0.028, 0.045, at=(0.09, 0.33, D / 2 + 0.027), axis='z', n=6, caps=(False, True))
    for i in range(3):
        a = math.radians(90 + 25 + i * 120)
        b.beam('chrome', (0.09, 0.33, D / 2 + 0.06), (0.09 + 0.1 * math.cos(a), 0.33 + 0.1 * math.sin(a), D / 2 + 0.06),
               0.016)
    for y in (0.17, 0.57):
        b.cyl('metal_dark', 0.02, 0.1, at=(W / 2 - 0.045, y - 0.05, D / 2 + 0.03), n=4)
    b.box('paint_yellow', (0.12, 0.035, 0.004), at=(0.09, 0.6, D / 2 + 0.043))
    b.finish(colliders=[cbox(-W / 2, W / 2, 0, H, -D / 2, D / 2)], cover='low', markers=use(D / 2 + 0.55))


def loot_backpack():
    b = Prop('loot_backpack', 400)
    F = 'fabric'
    with b.xf(rot=(-10, 12, 3)):
        mk = b.mark()
        b.box(F, (0.36, 0.56, 0.24), at=(0, 0, 0), bev=0.07, taper=(0.88, 0.8))
        b.box(F, (0.37, 0.13, 0.27), at=(0, 0.52, 0.0), bev=0.05, rot=(6, 0, 0))                  # lid
        b.box(F, (0.26, 0.26, 0.09), at=(0, 0.08, 0.145), taper=(0.85, 0.6))                                # front pocket
        b.warp(mk, lambda V: V + 0.012 * np.sin(V * 23.0)[:, [1, 2, 0]])
        for sx in (-1, 1):
            b.box(F, (0.07, 0.2, 0.15), at=(sx * 0.2, 0.03, 0.0), taper=(0.8, 0.85))               # side pockets
            b.box('plastic_dark', (0.375, 0.02, 0.006), at=(0, 0.3 + sx * 0.1, 0.123))             # compression straps
            pts = [(sx * 0.11, 0.58, -0.11), (sx * 0.13, 0.5, -0.19), (sx * 0.15, 0.28, -0.2), (sx * 0.16, 0.06, -0.13)]
            for p0, p1 in zip(pts, pts[1:]):                                                         # shoulder straps
                b.beam(F, p0, p1, 0.06, 0.018, up=(0, 0, -1))
        b.cyl('metal_bare', 0.04, 0.24, at=(0.2, 0.08, 0.0), n=6)                                   # bottle
        b.cyl('plastic_dark', 0.025, 0.03, at=(0.2, 0.32, 0.0), n=5)
        b.cyl('plastic_dark', 0.075, 0.44, at=(-0.22, 0.72, 0.0), axis='x', n=8, bev=0.015)        # bedroll on top
        for x in (-0.13, 0.13):
            b.box(F, (0.022, 0.17, 0.165), at=(x, 0.64, 0.0))
        b.tube('fabric', [(-0.05, 0.645, -0.1), (0, 0.72, -0.13), (0.05, 0.645, -0.1)], 0.012, n=3, caps=False)   # haul loop
    b.box('plastic_dark', (0.3, 0.012, 0.04), at=(0.22, 0.0, -0.2), rot=(0, 35, 0))                # hip belt on ground
    b.box('plastic_dark', (0.3, 0.012, 0.04), at=(-0.24, 0.0, -0.18), rot=(0, -50, 0))
    b.ground(center=False)
    b.finish(colliders=[cbox(-0.24, 0.24, 0, 0.7, -0.22, 0.2)], cover='none', markers=use(0.65))


def loot_alien_core():
    b = Prop('loot_alien_core', 500, sharp=40)
    r = b.rng
    # cracked cradle: three wedges of a ring with gaps
    for i in range(3):
        a0 = math.radians(i * 120 + 12)
        pts = []
        dy = [0, 0.012, -0.02][i]
        tilt = [0, 0, 0.05][i]
        for k in range(5):
            a = a0 + math.radians(96) * k / 4
            c, s_ = math.cos(a), math.sin(a)
            for rr, yy in ((0.15, 0.0), (0.33, 0.0), (0.30, 0.09), (0.18, 0.12)):
                pts.append((rr * c, yy + dy + tilt * k, rr * s_))
        b.hull('alien_hull', pts, smooth='auto')
    b.rock('alien_hull', (0.1, 0.05, 0.08), at=(0.36, 0, 0.2), n=6)
    b.rock('alien_hull', (0.07, 0.04, 0.06), at=(-0.1, 0, 0.4), n=6)
    # claw arms holding the core; one snapped
    for i in range(3):
        a = math.radians(i * 120 + 60)
        c, s_ = math.cos(a), math.sin(a)
        top = 0.5 if i != 1 else 0.24
        pts = [(0.27 * c, 0.08, 0.27 * s_), (0.31 * c, 0.24, 0.31 * s_)]
        rad = [0.04, 0.032]
        if i != 1:
            pts += [(0.26 * c, 0.42, 0.26 * s_), (0.13 * c, 0.53, 0.13 * s_)]
            rad += [0.024, 0.008]
        b.tube('alien_joint', pts, rad, n=4)
        if i == 1:
            b.tube('alien_joint', [(0.42 * c, 0.02, 0.42 * s_ + 0.1), (0.52 * c, 0.03, 0.52 * s_ - 0.05),
                                   (0.6 * c, 0.015, 0.6 * s_ - 0.16)], [0.024, 0.018, 0.006], n=4)
    # the core: dark casing halves around a glowing waist, slightly tilted
    with b.xf(at=(0, 0.11, 0), rot=(7, 0, -9)):
        n = 8
        b.lathe('alien_hull', [(0, 0), (0.09, 0.02), (0.145, 0.1), (0.15, 0.17)], n=n, orient='right')
        b.lathe('emit_cyan', [(0.15, 0.17), (0.135, 0.19), (0.135, 0.25), (0.15, 0.27)], n=n, orient='right')
        b.lathe('alien_hull', [(0.15, 0.27), (0.14, 0.35), (0.08, 0.43), (0, 0.45)], n=n, orient='right')
        for k in range(4):                                             # glowing vents on the upper casing
            a = math.radians(k * 90 + 20)
            b.box('emit_cyan', (0.02, 0.07, 0.012), at=(0.142 * math.cos(a), 0.29, 0.142 * math.sin(a)),
                  rot=(0, -math.degrees(a) + 90, 0))
    # crystal growth where the casing cracked
    for k in range(7):
        a = r.uniform(0, 6.28)
        d = r.uniform(0.12, 0.3)
        h = r.uniform(0.08, 0.26)
        b.cyl('bloom_crystal', r.uniform(0.018, 0.04), h, at=(d * math.cos(a), 0.05, d * math.sin(a)), n=4, r2=0.004,
              rot=(r.uniform(-30, 30), r.uniform(0, 360), r.uniform(-30, 30)), smooth=False)
    b.ground(center=False)
    b.finish(colliders=[cbox(-0.33, 0.33, 0, 0.6, -0.33, 0.33)], cover='none', markers=use(0.7))


BUILD = dict(loot_crate=loot_crate, loot_military=loot_military, loot_medical=loot_medical, loot_locker=loot_locker,
             loot_toolbox=loot_toolbox, loot_duffel=loot_duffel, loot_fridge=loot_fridge, loot_safe=loot_safe,
             loot_backpack=loot_backpack, loot_alien_core=loot_alien_core)

if __name__ == '__main__':
    run(BUILD)

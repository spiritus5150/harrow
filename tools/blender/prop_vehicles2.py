"""HARROW prop kit - wreck, bus, trucks, APC, rail wagons, containers, boat."""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from prop_lib import Prop, cbox, interp, lerp, smoothstep, run
from prop_vehicles import car_body, car_details, car_wheels, wheel, SEDAN, car_colliders


def tint(b, mark, fn, end=None):
    """multiply baked AO by fn(V) (array) - soot / scorch."""
    for p in b.parts[mark:end]:
        sh = np.ones(len(p['V'])) if p['shade'] is None else p['shade']
        p['shade'] = sh * fn(p['V'])


def room(b, mat, x0, x1, y0, y1, z0, z1, open_side='-x'):
    """inward facing box (5 faces) with one side open."""
    V = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    faces = {'-z': (0, 1, 2, 3), '+z': (5, 4, 7, 6), '-x': (4, 0, 3, 7), '+x': (1, 5, 6, 2), '-y': (4, 5, 1, 0),
             '+y': (3, 2, 6, 7)}
    F = [f for k, f in faces.items() if k != open_side]
    b.add(mat, V, F, orient=False)


# ------------------------------------------------------------------ burnt sedan
def car_wreck():
    P = dict(SEDAN, noglass=True, paint='metal_rust', rocker='metal_rust', headlamp='metal_dark', grille='metal_dark',
             capdark='metal_dark', lamps=False, tyres=False, rim='metal_rust', hubcap='metal_rust', seams=[], narch=6,
             wreck=True, extra=[1.7 + 0.2 * i for i in range(12)], handles=[], fill=0.7, wn=10)
    b = Prop('car_wreck', 3000)
    info = car_body(b, P)
    nb = b.mark()
    zc, a = info['zf'] - 2.75, math.radians(58)
    ca, sa = math.cos(a), math.sin(a)

    def dl(V):
        return np.abs(V[:, 0] * sa - (V[:, 2] - zc) * ca)
    b.cull(0, lambda c, m: abs(c[0] * sa - (c[2] - zc) * ca) < 0.12 and c[1] > 0.93)
    car_details(b, P, info)
    b.remat(0, lambda m: 'metal_dark' if m in ('plastic_dark', 'chrome') else m)

    def melt(V):
        d = dl(V)
        w = np.exp(-(d / 0.40) ** 2) * np.clip((V[:, 1] - 0.72) / 0.45, 0, 1)
        V[:, 1] -= 0.30 * w * (1 + 0.35 * np.sin(V[:, 0] * 7.0 + V[:, 2] * 5.0))
        V[:, 0] *= 1 - 0.06 * w
        return V
    b.warp(0, melt)
    tint(b, 0, lambda V: 0.35 + 0.65 * np.clip((dl(V) - 0.1) / 0.9, 0, 1) ** 0.7)
    b.solid(0, 0.025, sel=lambda c: c[1] > 0.84, end=1, rim=True)
    # sagging, bonnet popped slightly
    drop = P['R'] * 0.38 - 0.02
    b.move(0, at=(0, -drop, 0), rot=(0.8, 0, 1.6))
    car_wheels(b, P, info)
    # bent bonnet edge + debris on ground
    for i in range(5):
        r = b.rng
        b.rock('metal_dark', (r.uniform(.15, .35), r.uniform(.03, .08), r.uniform(.15, .3)),
               at=(r.uniform(-1.3, 1.3), 0, r.uniform(-1.6, 1.2)), rot=(0, r.uniform(0, 360), 0), n=6)
    b.finish(colliders=[cbox(-.91, .91, 0.05, 0.85, -2.35, 2.35), cbox(-.75, .75, .85, 1.25, -1.7, .6)], cover='low')


# ------------------------------------------------------------------ city bus
def bus():
    L, W = 12.0, 2.55
    doors = [(0.92, 2.02), (5.60, 6.90)]
    bays = [(0.45, 0.84), (0.92, 2.02), (2.12, 3.50), (3.58, 4.96), (5.04, 5.52), (5.60, 6.90), (6.98, 8.36),
            (8.44, 9.82), (9.90, 11.2)]

    def capmat(end, ri, ci):
        outer, centre = ci in (0, 5), ci in (1, 2, 3, 4)
        if ri == 0:
            return 'plastic_dark'
        if end == 0:
            if ri == 1:
                return 'chrome' if outer else 'plastic_dark'
            if ri == 3:
                return 'glass'
            if ri == 4 and centre:
                return 'plastic_dark'
        else:
            if ri == 1:
                return 'plastic_dark'
            if ri == 2:
                return 'paint_red' if outer else ('plastic_dark' if ci in (2, 3) else None)
            if ri == 3 and centre:
                return 'glass'
        return None
    P = dict(L=L, W=W, R=0.48, tw=0.30, cl=0.30, foh=2.65, wb=5.95, tumble=0.07, archgap=0.09,
             top=[(0, 2.93), (0.3, 3.02), (11.75, 3.02), (12, 2.95)], belt=[(0, 2.30), (12, 2.30)], ysh=1.0,
             glassband=5, sideglass=bays, topglass=[], nose=(0.06, 0.35), tail=(0.05, 0.3), bulge=(0.07, 0.03),
             noselift=0.04, taillift=0.10, sill=0.36, seams=[11.3], fill=1.4, capmat=capmat, crown=1.6,
             lampy=((0.42, 0.58), (0.72, 0.98)), lightwrap=False, headlamp='car_paint')
    b = Prop('bus', 5000)
    info = car_body(b, P)
    zf = L / 2
    # open doors on the kerb side (-x)
    for a, c in doors:
        b.cull(0, lambda cc, m, a=a, c=c: cc[0] < -W / 2 + 0.12 and zf - c < cc[2] < zf - a and 0.36 < cc[1] < 2.31)
        z0, z1 = zf - c, zf - a
        room(b, 'plastic_dark', -W / 2 + 0.005, -W / 2 + 0.95, 0.36, 2.30, z0, z1)
        b.box('metal_plate', (0.5, 0.22, c - a - 0.04), at=(-W / 2 + 0.7, 0.36, (z0 + z1) / 2))
        for zz, sg in ((z0 + 0.03, 1), (z1 - 0.03, -1)):      # folded leaves
            b.box('car_paint', (0.52, 0.75, 0.04), at=(-W / 2 + 0.30, 0.40, zz), rot=(0, sg * 8, 0))
            b.box('glass', (0.46, 1.02, 0.025), at=(-W / 2 + 0.30, 1.18, zz), rot=(0, sg * 8, 0))
            b.box('car_paint', (0.52, 0.07, 0.04), at=(-W / 2 + 0.30, 2.2, zz), rot=(0, sg * 8, 0))
        b.cyl('paint_yellow', 0.02, 1.9, at=(-W / 2 + 0.5, 0.38, (z0 + z1) / 2), n=5, caps=(False, False))
    # interior
    b.box('plastic_dark', (W - 0.2, 0.04, L - 0.5), at=(0, 0.93, 0))
    room(b, 'plastic_dark', -W / 2 + 0.1, W / 2 - 0.1, 0.95, 2.94, -zf + 0.15, zf - 0.2, open_side='-y')   # liner
    for i in range(13):
        s = 2.4 + i * 0.72
        for sx in (-1, 1):
            if sx < 0 and any(a - 0.5 < s < c + 0.3 for a, c in doors):
                continue
            b.box('fabric', (0.86, 0.48, 0.07), at=(sx * 0.78, 0.97, zf - s), rot=(-8, 0, 0), nobottom=True)
    b.box('plastic_dark', (0.5, 0.6, 0.5), at=(0.75, 0.97, zf - 1.3), nobottom=True)        # driver seat
    b.cyl('plastic_dark', 0.22, 0.03, at=(0.75, 1.38, zf - 0.75), axis='z', n=8, rot=(40, 0, 0))
    # roof units, mirrors, bumpers
    b.box('paint_white', (1.7, 0.24, 2.4), at=(0, 3.04, -1.5), bev=0.06, nobottom=True)
    b.box('plastic_dark', (1.5, 0.05, 0.9), at=(0, 3.15, -1.5), nobottom=True)
    b.box('paint_white', (1.2, 0.16, 1.2), at=(0, 3.04, 3.2), bev=0.05, nobottom=True)
    for sx in (-1, 1):
        b.beam('plastic_dark', (sx * 1.2, 2.7, zf - 0.12), (sx * 1.55, 2.55, zf + 0.2), 0.035)
        b.box('plastic_dark', (0.2, 0.42, 0.06), at=(sx * 1.55, 2.12, zf + 0.2), bev=0.02)
    b.box('plastic_dark', (0.9, 0.012, 0.012), at=(0.2, 1.04, zf + 0.085), rot=(0, 0, 20))  # wiper
    b.box('plastic_dark', (0.9, 0.012, 0.012), at=(-0.6, 1.04, zf + 0.08), rot=(0, 0, 20))
    wheels = [(2.65, 1, False), (2.65, -1, True), (8.6, 1, False), (8.6, -1, False)]
    for s, sx, fl in wheels:
        wheel(b, 0.48, 0.30, sx * (W / 2 - 0.04), zf - s, sx, flat=fl, spokes=6, hub=0.58)
    b.finish(colliders=[cbox(-W / 2, W / 2, 0.25, 3.05, -6.0, 6.03)], cover='high')


# ------------------------------------------------------------------ shared heavy bits
def truck_wheel(b, R, tw, x, z, sx, dual=False, flat=False, tyre=True, rim='metal_bare', n=12):
    wheel(b, R, tw, x, z, sx, flat=flat, spokes=6, hub=0.56, rim=rim, tyre=tyre, n=n, cap='metal_dark')
    if dual:
        with b.xf(at=(x - sx * (tw + 0.03), R, z), scale=(sx, 1, 1)):
            b.lathe('rubber', [(0, -tw), (R - .035, -tw), (R, -tw + .035), (R, -.035), (R - .035, 0), (R * .55, 0)],
                    n=n, axis='x', orient='right')


def lorry_cab_params(paint='car_paint'):
    def capmat(end, ri, ci):
        outer = ci in (0, 5)
        if end == 1:
            return paint
        if ri == 0:
            return 'plastic_dark'
        if ri == 1:
            return 'chrome' if outer else 'plastic_dark'
        if ri == 2:
            return None if outer else 'plastic_dark'
        if ri == 3:
            return 'glass'
        return None
    return dict(L=2.25, W=2.42, R=0.50, tw=0.30, cl=0.42, foh=1.35, wb=100, tumble=0.07, archgap=0.09,
                top=[(0, 2.78), (0.18, 2.92), (2.2, 2.92), (2.25, 2.86)], belt=[(0, 2.45), (2.25, 2.45)], ysh=1.62,
                glassband=5, sideglass=[(0.22, 1.25)], topglass=[], nose=(0.07, 0.35), tail=(0.0, 0.3),
                bulge=(0.05, 0.0), noselift=0.0, taillift=0.0, sill=0.50, seams=[0.16, 1.32], fill=0.6, capmat=capmat,
                lampy=((0.52, 0.66), (0.5, 0.6)), lightwrap=False, headlamp=paint, paint=paint, crown=1.5,
                rocker='plastic_dark')


def truck():
    b = Prop('truck', 4000)
    P = lorry_cab_params()
    zc = 4.0 - P['L'] / 2
    with b.xf(at=(0, 0, zc)):
        info = car_body(b, P)
        # cab interior, mirrors, steps, visor
        b.box('plastic_dark', (2.2, 0.04, 1.9), at=(0, 1.55, 0))
        room(b, 'plastic_dark', -1.1, 1.1, 1.57, 2.86, -1.06, 1.0, open_side='-y')   # liner
        for sx in (-1, 1):
            b.box('plastic_dark', (0.55, 0.62, 0.12), at=(sx * 0.6, 1.58, -0.25), rot=(-8, 0, 0), nobottom=True)
            b.beam('plastic_dark', (sx * 1.2, 2.4, 0.95), (sx * 1.5, 2.3, 1.05), 0.03)
            b.box('plastic_dark', (0.16, 0.42, 0.05), at=(sx * 1.5, 1.86, 1.05), bev=0.02)
            b.box('metal_plate', (0.12, 0.04, 0.5), at=(sx * 1.2, 0.5, 0.15))
            b.box('car_paint', (0.02, 0.05, 0.14), at=(sx * 1.215, 1.45, -0.05))
        b.box('plastic_dark', (2.2, 0.05, 0.28), at=(0, 2.62, 1.2), rot=(18, 0, 0))
    W = 2.42
    # chassis
    for sx in (-1, 1):
        b.beam('metal_dark', (sx * 0.42, 0.92, 1.8), (sx * 0.42, 0.92, -3.9), 0.08, 0.22)
        b.beam('metal_bare', (sx * 1.2, 0.62, 1.2), (sx * 1.2, 0.62, -1.05), 0.03, 0.1)      # side guard
        b.beam('metal_bare', (sx * 1.2, 0.86, 1.2), (sx * 1.2, 0.86, -1.05), 0.03, 0.1)
        for z in (1.1, 0.0, -1.0):
            b.box('metal_bare', (0.03, 0.55, 0.05), at=(sx * 1.18, 0.57, z))
        b.box('plastic_dark', (0.36, 0.05, 1.5), at=(sx * 1.02, 1.07, -2.0))                  # mudguard
        b.box('plastic_dark', (0.34, 0.5, 0.03), at=(sx * 1.02, 0.5, -2.78))                  # flap
    for z in (1.4, -0.4, -3.6):
        b.box('metal_dark', (0.9, 0.12, 0.08), at=(0, 0.86, z))
    b.cyl('metal_bare', 0.27, 0.95, at=(0.86, 0.72, 0.15), axis='z', n=10, bev=0.03)        # fuel tank
    b.box('metal_dark', (0.45, 0.4, 0.6), at=(-0.9, 0.52, 0.5), bev=0.02)                    # battery box
    b.cyl('metal_dark', 0.16, 1.7, at=(-0.85, 0.5, -2.0), axis='x', n=8)                    # axle
    b.sphere('metal_dark', 0.26, at=(0, 0.5, -2.0), n=8, m=4)
    # wheels
    truck_wheel(b, 0.5, 0.30, W / 2 - 0.04, 4.0 - 1.35, 1, flat=True)
    truck_wheel(b, 0.5, 0.30, -(W / 2 - 0.04), 4.0 - 1.35, -1)
    for sx in (-1, 1):
        truck_wheel(b, 0.5, 0.28, sx * (W / 2 - 0.02), -2.0, sx, dual=True)
    # box body with frame, ribs and roller shutter
    mk = b.mark()
    bz0, bz1, by0, by1, bw = -3.95, 1.66, 1.12, 3.58, 2.5
    b.box('paint_white', (bw, by1 - by0, bz1 - bz0), at=(0, by0, (bz0 + bz1) / 2), bev=0.03)
    for sx in (-1, 1):
        for i in range(8):
            z = bz0 + 0.35 + i * (bz1 - bz0 - 0.7) / 7
            b.box('paint_white', (0.025, by1 - by0 - 0.24, 0.07), at=(sx * (bw / 2 + 0.008), by0 + 0.12, z))
        b.beam('metal_bare', (sx * bw / 2, by0 + 0.05, bz0), (sx * bw / 2, by0 + 0.05, bz1), 0.05, 0.12)
        b.beam('metal_bare', (sx * bw / 2, by1 - 0.04, bz0), (sx * bw / 2, by1 - 0.04, bz1), 0.05, 0.09)
        for z in (bz0, bz1):
            b.box('metal_bare', (0.09, by1 - by0, 0.09), at=(sx * (bw / 2 - 0.02), by0, z + (0.02 if z < 0 else -0.02)))
    b.box('metal_bare', (bw, 0.1, 0.06), at=(0, by1 - 0.1, bz0 - 0.005))
    b.box('metal_bare', (bw, 0.12, 0.06), at=(0, by0, bz0 - 0.005))
    b.box('corrugated', (bw - 0.2, by1 - by0 - 0.24, 0.03), at=(0, by0 + 0.12, bz0 - 0.006))
    b.box('metal_dark', (0.3, 0.05, 0.05), at=(0, by0 + 0.2, bz0 - 0.04))
    b.box('metal_dark', (2.3, 0.12, 0.1), at=(0, 0.55, -3.98), bev=0.02)                     # underrun bar
    for sx in (-1, 1):
        b.box('metal_dark', (0.07, 0.5, 0.07), at=(sx * 0.42, 0.6, -3.93))
        b.box('paint_red', (0.26, 0.11, 0.04), at=(sx * 0.95, 0.88, -3.97))
        b.box('emit_red', (0.07, 0.06, 0.02), at=(sx * 1.0, 0.905, -3.995))
    b.box('paint_white', (0.5, 0.11, 0.012), at=(0, 0.7, -4.035))
    b.box('paint_white', (0.9, 0.5, 1.1), at=(0, 2.95, 1.9), bev=0.12, taper=(0.9, 0.7))     # reefer / wind deflector
    b.warp(mk, lambda V: V + np.exp(-((np.linalg.norm(V - np.array([-1.3, 2.3, -1.2]), axis=1) / 0.9) ** 2))[:, None]
           * np.array([0.12, 0, 0]))
    b.finish(colliders=[cbox(-1.25, 1.25, 0.3, 3.58, -4.0, 1.66), cbox(-1.21, 1.21, 0.3, 2.95, 1.66, 4.05)], cover='high')


def military_truck():
    b = Prop('military_truck', 4500)
    G = 'paint_green_mil'

    def capmat(end, ri, ci):
        outer = ci in (0, 5)
        if end == 1:
            return 'glass' if (ri == 4 and not outer) else G
        if ri in (2, 3):
            return G if outer else 'metal_dark'
        return G
    P = dict(L=3.0, W=2.40, R=0.58, tw=0.36, cl=0.62, foh=0.88, wb=100, tumble=0.10, archgap=0.10, paint=G,
             top=[(0, 1.66), (0.07, 1.76), (1.22, 1.84), (1.58, 2.60), (2.9, 2.64), (3.0, 2.56)],
             belt=[(0, 1.78), (1.22, 1.80), (3.0, 1.86)], sideglass=[(1.58, 2.62)], topglass=[(1.22, 1.58)],
             nose=(0.12, 0.4), tail=(0.0, 0.3), bulge=(0.03, 0.0), noselift=0.0, taillift=0.0, sill=0.30,
             seams=[1.5, 2.7], fill=0.6, capmat=capmat, lamps=False, lightwrap=False, headlamp=G, rocker=G, capdark=G,
             crown=0.6, narch=7)
    zc = 3.85 - 1.5
    with b.xf(at=(0, 0, zc)):
        info = car_body(b, P)
        b.box('plastic_dark', (2.2, 0.04, 1.5), at=(0, 1.72, -0.75))
        room(b, 'plastic_dark', -1.08, 1.08, 1.74, 2.55, -1.44, 0.0, open_side='-y')   # liner
        for sx in (-1, 1):
            b.box('fabric', (0.6, 0.55, 0.12), at=(sx * 0.6, 1.74, -1.1), rot=(-6, 0, 0), nobottom=True)
            b.cyl('metal_dark', 0.11, 0.07, at=(sx * 0.78, 1.42, 1.50), axis='z', n=8)        # headlamps
            b.cyl('emit_white', 0.07, 0.012, at=(sx * 0.78, 1.42, 1.57), axis='z', n=6, caps=(False, True))
            b.beam('metal_dark', (sx * 1.16, 2.0, -0.05), (sx * 1.5, 2.05, 0.0), 0.03)
            b.box('metal_dark', (0.16, 0.34, 0.04), at=(sx * 1.5, 1.72, 0.0))
            b.box(G, (0.14, 0.05, 0.6), at=(sx * 1.2, 0.72, -0.6))                             # step
            b.box('metal_dark', (0.02, 0.05, 0.14), at=(sx * 1.2, 1.58, -1.05))
        b.box('metal_dark', (2.45, 0.24, 0.16), at=(0, 0.72, 1.58), bev=0.03)                  # bumper
        b.cyl('metal_dark', 0.11, 0.5, at=(-0.25, 0.84, 1.62), axis='x', n=8)                # winch
        for sx in (-1, 1):
            b.box('metal_dark', (0.06, 0.16, 0.12), at=(sx * 0.6, 0.94, 1.6))
        b.cyl('metal_dark', 0.05, 1.5, at=(-1.12, 1.9, -1.42), n=6)                           # exhaust stack
    # chassis
    for sx in (-1, 1):
        b.beam('metal_dark', (sx * 0.45, 1.05, 3.2), (sx * 0.45, 1.05, -3.7), 0.09, 0.26)
    for z in (2.97, -1.35, -2.75):
        b.cyl('metal_dark', 0.11, 1.5, at=(-0.75, 0.58, z), axis='x', n=6)
        b.sphere('metal_dark', 0.25, at=(0.1, 0.58, z), n=8, m=4)
    b.cyl(G, 0.28, 1.0, at=(1.0, 0.92, 0.05), axis='z', n=10, bev=0.03)                      # fuel tank
    b.box(G, (0.5, 0.45, 0.8), at=(-0.95, 0.72, 0.2), bev=0.02)                               # stowage box
    R, tw, x = 0.58, 0.36, 1.2 - 0.04
    for z, fl in ((2.97, (False, False)), (-1.35, (False, True)), (-2.75, (False, False))):
        for sx, f in zip((1, -1), fl):
            truck_wheel(b, R, tw, sx * x, z, sx, flat=f, rim=G)
    # cargo bed
    z0, z1, fy = -3.82, 0.72, 1.36
    b.box(G, (2.44, 0.12, z1 - z0), at=(0, fy, (z0 + z1) / 2))
    for sx in (-1, 1):
        b.box(G, (0.05, 0.55, z1 - z0), at=(sx * 1.195, fy + 0.12, (z0 + z1) / 2))
        for i in range(6):
            z = z0 + 0.15 + i * (z1 - z0 - 0.3) / 5
            b.box(G, (0.045, 0.72, 0.07), at=(sx * 1.235, fy - 0.05, z))
        b.box('wood_dark', (0.3, 0.05, z1 - z0 - 0.3), at=(sx * 1.0, fy + 0.5, (z0 + z1) / 2))  # troop bench
    b.box(G, (2.44, 0.6, 0.05), at=(0, fy + 0.12, z1 - 0.025))
    b.box(G, (2.44, 0.55, 0.05), at=(0, fy - 0.50, z0 - 0.06), rot=(8, 0, 0))                  # tailgate hanging open
    for sx in (-1, 1):
        b.box('plastic_dark', (0.38, 0.55, 0.03), at=(sx * 1.0, 0.55, -3.5))
        b.box('paint_red', (0.12, 0.08, 0.04), at=(sx * 0.9, 1.2, z0 - 0.0))
    # canvas tilt
    prof = [(-1.24, fy + 0.62), (-1.24, 2.72), (-0.92, 3.08), (-0.4, 3.22), (0.4, 3.22), (0.92, 3.08), (1.24, 2.72),
            (1.24, fy + 0.62)]
    nst = 9
    rows = []
    for i in range(nst):
        z = z1 - 0.02 - i * (z1 - z0 - 0.04) / (nst - 1)
        sag = 0.0 if i % 2 == 0 else 1.0
        rows.append([(x * (1 - 0.02 * sag), y - 0.05 * sag * (1 if y > 2.9 else 0.2), z) for x, y in prof])
    mk = b.mark()
    b.surf('fabric', rows, flip=False, smooth='auto')
    b.cull(mk, lambda c, m: (abs(c[2] + 1.6) < 0.5 and c[0] > 0.3 and c[1] > 2.9))        # torn panel
    b.solid(mk, 0.025, rim=True)
    b.poly('fabric', [(x, y, z1 - 0.02) for x, y in prof], 0.03)
    b.cyl('fabric', 0.09, 2.1, at=(-1.05, 3.02, z0 + 0.06), axis='x', n=6)                   # rolled rear flap
    for i in (0, 2, 4, 6, 8):                                                                 # bows
        z = z1 - 0.04 - i * (z1 - z0 - 0.08) / (nst - 1)
        b.tube('metal_dark', [(x * 0.975, y - 0.03, z) for x, y in prof], 0.022, n=3, caps=False)
    b.cyl('rubber', 0.55, 0.3, at=(0, 1.6, 0.84), axis='z', n=10, bev=0.05)                 # spare wheel
    b.finish(colliders=[cbox(-1.25, 1.25, 0.4, 3.22, -3.85, 0.75), cbox(-1.2, 1.2, 0.4, 2.65, 0.75, 4.05)], cover='high')


# ------------------------------------------------------------------ APC wreck
def apc_wreck():
    b = Prop('apc_wreck', 4000, sharp=38)
    L = 7.2
    zf = L / 2

    def ring(s):
        # (x, y) half profile bottom->top; nose wedge at the front, small rear taper
        k = smoothstep(0, 1.5, s)
        r_ = 1 - 0.08 * smoothstep(L - 0.6, L, s)
        yb = lerp(1.05, 0.52, k)
        ym = lerp(1.32, 1.22, k)
        yt = lerp(1.50, 2.08, smoothstep(0, 2.1, s))
        wb, wm, wt = lerp(0.9, 0.98, k) * r_, lerp(1.25, 1.42, k) * r_, lerp(1.0, 1.08, k) * r_
        return [(0, yb), (wb * .55, yb), (wb, yb + 0.03), (wm, ym), (wm - 0.02, ym + 0.12), (lerp(wm, wt, .5), lerp(ym, yt, .55)),
                (wt, yt), (wt * .5, yt + 0.015), (0, yt + 0.02)]
    S = [0, 0.35, 0.8, 1.5, 2.1] + [2.1 + 0.42 * i for i in range(1, 11)] + [6.6, 6.95, L]
    hole = np.array([0.95, 1.85, -0.3])
    V, F, fm = [], [], []
    nr = 9
    m = 2 * nr - 2
    for s in S:
        rg = ring(s)
        for x, y in rg:
            V.append((x, y, zf - s))
        for i in range(nr - 2, 0, -1):
            V.append((-rg[i][0], rg[i][1], zf - s))
    V = np.array(V)
    for k in range(len(S) - 1):
        for j in range(m):
            a, c = k * m + j, k * m + (j + 1) % m
            f = (a, a + m, c + m, c)
            cen = V[list(f)].mean(0)
            if np.linalg.norm((cen - hole) * [1, 1, 0.8]) < 0.62:
                continue
            F.append(f)
            fm.append('paint_green_mil' if (cen[2] < -1.9 and np.sin(cen[2] * 3 + cen[1] * 2) > -0.3) or
                      (cen[2] > 2.3 and cen[0] < 0) else 'metal_rust')
    # melt verts around the hole: sag + pull inward
    d = np.linalg.norm((V - hole) * [1, 1, 0.8], axis=1)
    w = np.exp(-(d / 0.75) ** 2)
    V2 = V.copy()
    V2[:, 1] -= 0.22 * w * (1 + 0.5 * np.sin(V[:, 2] * 6))
    V2[:, 0] -= 0.12 * w * np.sign(V[:, 0])
    shade = 0.3 + 0.7 * np.clip((d - 0.5) / 1.6, 0, 1) ** 0.8
    mk = b.mark()
    b.add('metal_rust', V2, F, orient=True, fmat=fm, shade=shade)
    b.solid(mk, 0.05, inner='metal_dark', sel=lambda c: np.linalg.norm(c - hole) < 2.2)
    for end, k in ((0, 0), (1, len(S) - 1)):                          # end plates
        idx = list(range(k * m, k * m + m))
        b.add('metal_rust', V2[idx], [tuple(range(m)) if end == 0 else tuple(reversed(range(m)))], orient=False)
    b.box('metal_dark', (1.9, 0.04, 5.2), at=(0, 0.62, -0.4))        # burnt floor
    for i in range(4):                                                # slag drips
        r = b.rng
        b.cyl('metal_dark', 0.035, r.uniform(0.15, 0.4), at=(hole[0] + r.uniform(-.25, .1), 1.2 + r.uniform(0, .2),
              hole[2] + r.uniform(-.4, .4)), n=4, r2=0.01)
    # wheels: 4 axles, burnt
    R, tw = 0.56, 0.36
    axles = [1.35, 2.75, 4.35, 5.75]
    state = {(0, 1): 'tyre', (0, -1): 'tyre', (1, 1): 'rim', (1, -1): 'flat', (2, 1): 'none', (2, -1): 'tyre',
             (3, 1): 'rim', (3, -1): 'flat'}
    for i, s in enumerate(axles):
        b.cyl('metal_dark', 0.09, 2.0, at=(-1.0, 0.52, zf - s), axis='x', n=5, caps=(False, False))
        for sx in (1, -1):
            stt = state[(i, sx)]
            if stt == 'none':
                b.cyl('metal_rust', 0.2, 0.1, at=(sx * 1.0, 0.52, zf - s), axis='x', n=8)
                continue
            yy = None if stt != 'rim' else 0.52
            truck_wheel(b, R, tw, sx * 1.38, zf - s, sx, flat=(stt == 'flat'), tyre=(stt != 'rim'), rim='metal_rust',
                        n=10)
    # turret + drooping autocannon
    b.lathe('metal_rust', [(0.78, 0), (0.7, 0.3), (0.5, 0.42), (0, 0.44)], n=8, at=(0, 2.08, 0.9), rot=(0, 22, 0))
    b.box('metal_rust', (0.3, 0.26, 0.5), at=(0.15, 2.16, 1.45), rot=(8, 25, 0))
    b.tube('metal_dark', [(0.28, 2.3, 1.72), (0.85, 2.2, 2.85), (1.05, 2.0, 3.25)], [0.055, 0.045, 0.045], n=6)
    b.cyl('metal_rust', 0.28, 0.05, at=(-0.3, 2.5, 0.75), n=8, rot=(0, 0, 0))
    b.cyl('metal_rust', 0.28, 0.04, at=(-0.55, 2.62, 0.55), n=8, rot=(0, 0, 70))             # open hatch lid
    # roof / hull fittings
    for x, z in ((-0.6, 2.2), (0.6, 2.2)):
        b.cyl('metal_rust', 0.27, 0.05, at=(x, 2.03, z), n=8)
        b.box('metal_dark', (0.2, 0.1, 0.08), at=(x, 2.06, z + 0.36))
    b.box('metal_rust', (1.9, 0.05, 0.7), at=(0, 1.42, zf - 0.55), rot=(-52, 0, 0))           # trim vane
    for sx in (-1, 1):
        b.box('metal_dark', (0.12, 0.12, 0.08), at=(sx * 0.8, 1.42, zf - 0.02))               # head lights
        b.box('metal_rust', (0.5, 0.3, 1.5), at=(sx * 1.2, 1.66, -1.6 if sx < 0 else -2.2), rot=(0, 0, sx * -27))
        b.box('metal_dark', (0.06, 0.1, 0.25), at=(sx * 0.7, 1.1, -zf - 0.03))                # tow hooks
    b.box('metal_dark', (0.75, 1.1, 0.05), at=(0, 0.75, -zf - 0.03))                          # rear door
    b.box('metal_rust', (0.75, 1.1, 0.05), at=(0.5, 0.74, -zf - 0.38), rot=(0, 62, 0))        # ...swung open
    b.tube('metal_dark', [(-0.9, 2.05, -2.6), (-0.92, 2.9, -2.65), (-0.6, 3.5, -3.0)], 0.012, n=3)   # bent antenna
    b.cyl('metal_dark', 0.08, 0.9, at=(-1.3, 1.5, -1.0), axis='z', n=6)                      # exhaust
    b.finish(colliders=[cbox(-1.45, 1.45, 0.3, 2.1, -3.6, 3.6), cbox(-0.75, 0.75, 2.1, 2.55, 0.2, 1.7)], cover='high')


# ------------------------------------------------------------------ rail wagons
def bogie(b, z, gauge=1.435):
    R = 0.46
    for dz in (-0.9, 0.9):
        b.cyl('metal_dark', 0.08, gauge + 0.5, at=(-(gauge + 0.5) / 2, R, z + dz), axis='x', n=6, caps=(False, False))
        for sx in (-1, 1):
            with b.xf(at=(sx * (gauge / 2 + 0.065), R, z + dz), scale=(sx, 1, 1)):
                b.lathe('metal_rust', [(0, -0.13), (R + 0.03, -0.13), (R + 0.03, -0.1), (R, -0.09), (R - 0.01, 0), (0.12, 0.0),
                                       (0, 0.04)], n=12, axis='x')
    for sx in (-1, 1):
        x = sx * (gauge / 2 + 0.25)
        b.box('metal_dark', (0.12, 0.22, 2.3), at=(x, 0.42, z), bev=0.03)
        b.box('metal_dark', (0.14, 0.2, 0.5), at=(x, 0.6, z))
        for dz in (-0.9, 0.9):
            b.box('metal_dark', (0.16, 0.26, 0.26), at=(x, 0.33, z + dz), bev=0.03)
        for dz in (-0.13, 0.13):
            b.cyl('metal_rust', 0.06, 0.2, at=(x, 0.34, z + dz), n=5, caps=(False, False))
    b.box('metal_dark', (2.2, 0.2, 0.4), at=(0, 0.68, z))


def underframe(b, L, y=0.98):
    b.box('metal_dark', (0.5, 0.3, L), at=(0, y - 0.3, 0))
    for sx in (-1, 1):
        b.box('metal_dark', (0.12, 0.22, L), at=(sx * 1.38, y - 0.2, 0))
    for sz in (-1, 1):
        z = sz * L / 2
        b.box('metal_dark', (2.9, 0.3, 0.14), at=(0, y - 0.28, z - sz * 0.07))
        b.box('metal_dark', (0.3, 0.26, 0.55), at=(0, y - 0.22, z + sz * 0.27), bev=0.04)      # coupler
        b.box('metal_dark', (0.2, 0.34, 0.2), at=(0, y - 0.27, z + sz * 0.55), bev=0.04)
        for sx in (-1, 1):                                                                     # corner steps + grabs
            b.box('metal_dark', (0.4, 0.03, 0.2), at=(sx * 1.25, 0.45, z - sz * 0.25))
            b.beam('metal_dark', (sx * 1.44, 0.46, z - sz * 0.16), (sx * 1.44, y - 0.2, z - sz * 0.16), 0.03)
    bogie(b, L / 2 - 2.1)
    bogie(b, -L / 2 + 2.1)
    b.cyl('metal_dark', 0.2, 1.6, at=(0.4, 0.5, -0.8), axis='z', n=8, bev=0.03)                # brake reservoir


def train_boxcar():
    b = Prop('train_boxcar', 4000)
    L, W, y0, H = 12.9, 2.95, 0.98, 2.85
    underframe(b, L, y0)
    t = 0.07
    dw = 2.7                                           # door opening (centre), both sides
    M = 'metal_rust'
    b.box('wood_planks', (W - 0.1, 0.08, L - 0.1), at=(0, y0, 0))
    for sz in (-1, 1):                                 # end walls with ribs
        z = sz * (L / 2 - t / 2)
        b.box(M, (W, H, t), at=(0, y0, z))
        for x in (-0.9, 0, 0.9):
            b.box(M, (0.1, H - 0.1, 0.05), at=(x, y0 + 0.05, z + sz * 0.05))
    seg = (L - dw) / 2
    for sx in (-1, 1):
        x = sx * (W / 2 - t / 2)
        for sz in (-1, 1):
            zc = sz * (dw / 2 + seg / 2)
            b.box(M, (t, H, seg), at=(x, y0, zc))
            for i in range(6):
                z = sz * (dw / 2 + 0.08 + i * (seg - 0.2) / 5)
                b.box(M, (0.05, H - 0.16, 0.09), at=(x + sx * 0.055, y0 + 0.08, z))
        # door slid open towards -z, on outer track
        dz = -dw / 2 - dw / 2 + 0.25 if sx > 0 else -dw / 2 - dw / 2 + 1.3
        xd = x + sx * 0.12
        b.box('corrugated', (0.05, H - 0.22, dw + 0.1), at=(xd, y0 + 0.1, dz))
        for k in (-1, 0, 1):
            b.box('metal_dark', (0.03, H - 0.22, 0.08), at=(xd + sx * 0.035, y0 + 0.1, dz + k * (dw / 2 - 0.02)))
        b.box('metal_dark', (0.03, 0.08, dw), at=(xd + sx * 0.035, y0 + 1.3, dz))
        b.box('metal_dark', (0.03, 0.3, 0.06), at=(xd + sx * 0.06, y0 + 1.0, dz + dw / 2 - 0.3))
        b.beam('metal_dark', (xd, y0 + H - 0.08, -L / 2 + 0.3), (xd, y0 + H - 0.08, dw / 2 + 0.1), 0.08, 0.07)
        b.beam('metal_dark', (xd, y0 + 0.05, -L / 2 + 0.3), (xd, y0 + 0.05, dw / 2 + 0.1), 0.08, 0.07)
        # ladder at the +z end
        for xx in (0, 0.42):
            b.beam('metal_dark', (x + sx * 0.06, y0 - 0.3, L / 2 - 0.25 - xx), (x + sx * 0.06, y0 + H, L / 2 - 0.25 - xx), 0.03)
        for i in range(7):
            yy = y0 - 0.2 + i * 0.45
            b.beam('metal_dark', (x + sx * 0.06, yy, L / 2 - 0.25), (x + sx * 0.06, yy, L / 2 - 0.67), 0.025)
    # arched roof (outer + ceiling)
    prof = [(-W / 2 - 0.04, y0 + H - 0.02), (-W / 2 + 0.25, y0 + H + 0.2), (-0.6, y0 + H + 0.33), (0.6, y0 + H + 0.33),
            (W / 2 - 0.25, y0 + H + 0.2), (W / 2 + 0.04, y0 + H - 0.02)]
    nz = 9
    rows = [[(x, y, L / 2 + 0.03 - i * (L + 0.06) / (nz - 1)) for x, y in prof] for i in range(nz)]
    mk = b.mark()
    b.surf('corrugated', rows, flip=False)
    b.solid(mk, 0.05, inner='metal_rust')
    for sz in (-1, 1):
        b.poly(M, [(x, y, sz * (L / 2 + 0.03)) for x, y in (prof if sz > 0 else prof[::-1])], 0.06)
    b.box('metal_dark', (0.5, 0.04, L - 0.4), at=(0, y0 + H + 0.33, 0))                         # running board
    # cargo left inside
    b.box('wood_planks', (1.1, 0.9, 1.1), at=(0.5, y0 + 0.08, 1.0), rot=(0, 12, 0), bev=0.02)
    b.box('cardboard', (0.6, 0.5, 0.6), at=(-0.6, y0 + 0.08, -0.6), rot=(0, -20, 0))
    b.floor()
    b.finish(colliders=[cbox(-W / 2, W / 2, 0.3, y0, -L / 2 - 0.5, L / 2 + 0.5),
                        cbox(-W / 2, W / 2, y0, 4.2, dw / 2, L / 2), cbox(-W / 2, W / 2, y0, 4.2, -L / 2, -dw / 2),
                        cbox(-W / 2, W / 2, y0 + H - 0.1, 4.2, -dw / 2, dw / 2)], cover='high', ao_dist=2.0)


def train_tanker():
    b = Prop('train_tanker', 4000)
    L, y0 = 12.9, 0.98
    underframe(b, L, y0)
    R, cy, TL = 1.42, 0.98 + 0.18 + 1.42, 11.6
    n = 18
    prof = [(0, 0), (R * 0.55, 0.12), (R * 0.9, 0.38), (R, 0.75)]
    for i in range(1, 6):
        prof.append((R, 0.75 + (TL - 1.5) * i / 5))
    prof += [(R * 0.9, TL - 0.38), (R * 0.55, TL - 0.12), (0, TL)]
    b.lathe('metal_plate', prof, n=n, at=(0, cy, -TL / 2), axis='z', smooth=True)
    for z in (-4.2, -1.5, 1.5, 4.2):                                      # straps + saddles
        b.lathe('metal_dark', [(R + 0.012, 0), (R + 0.012, 0.09)], n=n, at=(0, cy, z - 0.045), axis='z', orient='right')
        b.box('metal_dark', (2.0, 0.42, 0.3), at=(0, y0 - 0.02, z), taper=(1.15, 1))
    # dome / manway with open lid, valves
    b.cyl('metal_plate', 0.42, 0.4, at=(0, cy + R - 0.08, 0), n=10, bev=0.03)
    b.cyl('metal_dark', 0.36, 0.05, at=(0.3, cy + R + 0.5, 0), n=10, rot=(0, 0, -65))
    for z in (-0.9, 0.9):
        b.cyl('paint_red', 0.07, 0.22, at=(0, cy + R - 0.03, z), n=6)
        b.cyl('paint_red', 0.14, 0.03, at=(0, cy + R + 0.19, z), n=6)
    # walkway + handrail
    b.box('metal_bare', (1.5, 0.04, 2.8), at=(0, cy + R + 0.08, 0))
    for sx in (-1, 1):
        pts = [(sx * 0.73, cy + R + 0.1, -1.4), (sx * 0.73, cy + R + 0.95, -1.4), (sx * 0.73, cy + R + 0.95, 1.4),
               (sx * 0.73, cy + R + 0.1, 1.4)]
        b.tube('metal_bare', pts, 0.022, n=3, caps=False)
        b.beam('metal_bare', (sx * 0.73, cy + R + 0.1, 0), (sx * 0.73, cy + R + 0.95, 0), 0.03)
        # ladders
        for zz in (-0.25, 0.25):
            b.tube('metal_bare', [(sx * 1.5, 0.75, zz), (sx * 1.5, cy + 0.6, zz), (sx * 1.02, cy + R - 0.02, zz),
                                  (sx * 0.73, cy + R + 0.1, zz)], 0.022, n=3, caps=False)
        for i in range(7):
            yy = 0.95 + i * 0.4
            xx = sx * 1.5 if yy < cy + 0.6 else sx * lerp(1.5, 1.02, (yy - cy - 0.6) / (R - 0.62))
            b.beam('metal_bare', (xx, yy, -0.25), (xx, yy, 0.25), 0.025)
        b.box('paint_white', (0.02, 0.5, 0.5), at=(sx * (R + 0.005), cy - 0.3, 2.9), rot=(0, 0, 0))      # hazard placard
        b.box('paint_yellow', (0.02, 0.22, 1.6), at=(sx * (R + 0.004), cy - 0.1, -2.6))
    b.cyl('metal_dark', 0.16, 0.4, at=(0, cy - R - 0.3, 0), n=8)                                         # bottom outlet
    b.box('paint_red', (0.4, 0.06, 0.06), at=(0.25, cy - R - 0.2, 0))
    for sz in (-1, 1):                                                                                    # end platforms / rail
        b.box('metal_bare', (2.6, 0.04, 0.5), at=(0, y0 + 0.02, sz * (L / 2 - 0.3)))
        b.tube('metal_bare', [(-1.25, y0, sz * (L / 2 - 0.08)), (-1.25, y0 + 1.0, sz * (L / 2 - 0.08)),
                              (1.25, y0 + 1.0, sz * (L / 2 - 0.08)), (1.25, y0, sz * (L / 2 - 0.08))], 0.022, n=3, caps=False)
        b.cyl('metal_dark', 0.2, 0.05, at=(0.8, y0 + 0.7, sz * (L / 2 - 0.2)), axis='z', n=8)            # brake wheel
    b.floor()
    b.finish(colliders=[cbox(-1.45, 1.45, 0.3, y0 + 0.2, -L / 2 - 0.5, L / 2 + 0.5),
                        cbox(-1.42, 1.42, y0 + 0.2, cy + R, -TL / 2, TL / 2)], cover='high')


# ------------------------------------------------------------------ shipping containers
def container(name, budget, opened):
    b = Prop(name, budget)
    L, W, H = 6.058, 2.438, 2.591
    P = 'car_paint'
    px = 0.16                                    # corner post size
    # corrugated side walls (run along z) and closed end
    def wave(n, a, c, depth=0.036):
        pts = []
        per = (c - a) / n
        for i in range(n):
            u = a + i * per
            pts += [(u, 0), (u + per * 0.36, 0), (u + per * 0.5, -depth), (u + per * 0.86, -depth)]
        pts.append((c, 0))
        return pts
    y0, y1 = 0.16, H - 0.1
    mk = b.mark()
    for sx in (-1, 1):
        w = wave(18, -L / 2 + px, L / 2 - px)
        rows = [[(sx * (W / 2 - 0.012 + d), y, u) for u, d in w] for y in (y0, y1)]
        b.surf(P, rows, flip=(sx > 0))
    w = wave(7, -W / 2 + px, W / 2 - px)
    rows = [[(u, y, -L / 2 + 0.012 - d) for u, d in w] for y in (y0, y1)]
    b.surf(P, rows, flip=True)
    if opened:
        b.solid(mk, 0.03)
    # roof with shallow ribs, floor
    nrib = 10
    rp = []
    for i in range(nrib):
        z = -L / 2 + 0.1 + i * (L - 0.2) / nrib
        per = (L - 0.2) / nrib
        rp += [(z, H - 0.035), (z + per * .12, H - 0.012), (z + per * .88, H - 0.012)]
    rp.append((L / 2 - 0.1, H - 0.035))
    mk2 = b.mark()
    b.surf(P, [[(x, y, z) for z, y in rp] for x in (-W / 2 + 0.06, 0, W / 2 - 0.06)], flip=False)
    if opened:
        b.solid(mk2, 0.03)
        b.box('wood_planks', (W - 0.1, 0.03, L - 0.1), at=(0, 0.15, 0))
    b.box('metal_dark', (W - 0.1, 0.15, L - 0.1), at=(0, 0.01, 0))
    # frame
    for sx in (-1, 1):
        for sz in (-1, 1):
            b.box(P, (px, H, px), at=(sx * (W / 2 - px / 2), 0, sz * (L / 2 - px / 2)))
            for yy in (0, H - 0.118):
                b.box('metal_dark', (0.178, 0.118, 0.162), at=(sx * (W / 2 - 0.08), yy + (0.001 if yy else -0.0), sz * (L / 2 - 0.075)))
        b.box(P, (0.1, 0.16, L - 2 * px), at=(sx * (W / 2 - 0.05), 0, 0))
        b.box(P, (0.08, 0.1, L - 2 * px), at=(sx * (W / 2 - 0.04), H - 0.1, 0))
    for sz in (-1, 1):
        b.box(P, (W - 2 * px, 0.16, 0.1), at=(0, 0, sz * (L / 2 - 0.05)))
        b.box(P, (W - 2 * px, 0.11, 0.1), at=(0, H - 0.11, sz * (L / 2 - 0.05)))
    # doors at +Z
    dw, dh = (W - 2 * px) / 2 - 0.006, H - 0.29
    angs = (0, 0) if not opened else (-108, 172)
    for sx, ang in zip((-1, 1), angs):
        with b.xf(at=(sx * (W / 2 - px), 0.165, L / 2 - 0.03), rot=(0, sx * ang, 0)):
            cx = -sx * dw / 2
            b.box(P, (dw, dh, 0.045), at=(cx, 0, 0))
            for k in (0.28, 0.72):
                b.cyl('metal_bare', 0.018, dh + 0.06, at=(-sx * dw * k, -0.03, 0.04), n=4, caps=(False, False))
                for yy in (0.25, dh - 0.3):
                    b.box('metal_dark', (0.09, 0.05, 0.03), at=(-sx * dw * k, yy, 0.035))
                b.box('metal_bare', (0.3, 0.035, 0.02), at=(-sx * dw * k + sx * 0.12, 1.05, 0.06))
            for yy in (0.2, dh / 2, dh - 0.25):
                b.box('metal_dark', (0.12, 0.09, 0.03), at=(-sx * 0.03, yy, 0.03))               # hinges
            for yy in (0.6, 1.3, 2.0):
                b.box(P, (dw - 0.12, 0.05, 0.02), at=(cx, yy - 0.3, 0.025))
    if opened:
        t = 0.1
        cols = [cbox(-W / 2, -W / 2 + t, 0, H, -L / 2, L / 2), cbox(W / 2 - t, W / 2, 0, H, -L / 2, L / 2),
                cbox(-W / 2, W / 2, 0, H, -L / 2, -L / 2 + t), cbox(-W / 2, W / 2, H - t, H, -L / 2, L / 2)]
        b.finish(colliders=cols, cover='high', ao_dist=3.0)
    else:
        b.finish(colliders=[cbox(-W / 2, W / 2, 0, H, -L / 2, L / 2)], cover='high')


def shipping_container():
    container('shipping_container', 1200, False)


def shipping_container_open():
    container('shipping_container_open', 1600, True)


# ------------------------------------------------------------------ beached fishing boat
def boat():
    b = Prop('boat', 3000)
    L = 8.0
    S = [0, 0.25, 0.8, 1.6, 2.6, 3.8, 5.0, 6.2, 7.2, 7.8, 8.0]

    def sec(s):
        u = s / L
        bw = 1.45 * (1 - (1 - min(1, u / 0.42)) ** 2.2) * (1 - 0.18 * smoothstep(0.6, 1.0, u))   # beam half width
        sheer = 1.25 + 0.55 * (1 - min(1, u / 0.5)) ** 2 + 0.08 * smoothstep(0.7, 1, u)
        keel = 0.0 + 0.55 * (1 - min(1, u / 0.12)) ** 2
        return bw, sheer, keel
    rows = []
    for s in S:
        bw, sh, kl = sec(s)
        bw = max(bw, 0.03)
        z = L / 2 - s
        half = [(0.04, kl), (bw * 0.45, kl + 0.14), (bw * 0.86, kl + 0.42), (bw, lerp(kl, sh, 0.62)), (bw * 1.02, sh)]
        ring = [(-x, y, z) for x, y in half[::-1]] + [(x, y, z) for x, y in half]
        rows.append(ring)
    mk = b.mark()
    V = np.array(rows).reshape(-1, 3)
    nc = 10
    F, fm = [], []
    for i in range(len(S) - 1):
        for j in range(nc - 1):
            a = i * nc + j
            F.append((a, a + 1, a + nc + 1, a + nc))
            band = min(j, nc - 2 - j)             # 0 = sheer strake ... 3/4 = bottom
            fm.append('paint_white' if band <= 0 else ('paint_red' if band >= 2 else 'car_paint'))
    b.add('paint_white', V, F, orient=True, fmat=fm)
    b.solid(mk, 0.04, inner='wood_planks', sel=lambda c: c[1] > 0.95)
    # transom, keel, deck
    tr = rows[-1]
    b.poly('paint_white', tr, 0.05)
    b.box('paint_red', (0.09, 0.3, 6.6), at=(0, -0.28, -0.4))
    b.box('paint_red', (0.05, 0.75, 0.5), at=(0, -0.3, -L / 2 + 0.05))                             # rudder
    b.cyl('metal_bare', 0.2, 0.06, at=(0, -0.05, -L / 2 + 0.42), axis='z', n=6)                   # propeller
    drows = []
    for s in S[1:]:
        bw, sh, kl = sec(s)
        yd = 1.02
        hw = max(0.02, bw * 0.97 * min(1, 0.55 + 0.45 * (yd - kl) / max(0.3, sh - kl)))
        drows.append([(-hw, yd, L / 2 - s), (0, yd + 0.03, L / 2 - s), (hw, yd, L / 2 - s)])
    b.surf('wood_planks', drows, flip=False)
    for sx in (-1, 1):                                                                              # gunwale cap rail
        pts = []
        for s in S:
            bw, sh, kl = sec(s)
            pts.append((sx * max(bw, 0.03) * 1.02, sh + 0.02, L / 2 - s))
        b.tube('wood_dark', pts, 0.045, n=4, caps=True)
    # wheelhouse (aft of midships)
    with b.xf(at=(0, 1.03, -1.3)):
        b.box('paint_white', (1.7, 1.75, 2.0), bev=0.04, taper=(0.94, 0.94))
        b.box('car_paint', (2.0, 0.07, 2.4), at=(0, 1.75, 0.05), bev=0.02)
        for sx in (-1, 1):
            b.box('glass', (0.02, 0.5, 0.6), at=(sx * 0.83, 1.02, 0.45))
            b.box('glass', (0.02, 0.5, 0.5), at=(sx * 0.83, 1.02, -0.3))
            b.box('glass', (0.62, 0.55, 0.02), at=(sx * 0.4, 1.0, 0.975), rot=(0, 0, 0))
        b.box('wood_dark', (0.62, 1.5, 0.03), at=(0.3, 0.05, -0.99))                              # door
        b.cyl('metal_bare', 0.03, 1.4, at=(0, 1.8, 0.3), n=5)                                     # mast
        b.box('paint_white', (0.5, 0.12, 0.2), at=(0, 2.55, 0.3))                                 # radar
        b.beam('metal_bare', (0, 3.0, 0.3), (0, 1.9, -3.3), 0.035)                                # boom
        b.cyl('emit_red', 0.035, 0.05, at=(0, 3.2, 0.3), n=5)
    b.cyl('metal_rust', 0.28, 0.7, at=(-0.35, 1.2, 1.6), axis='x', n=8, bev=0.03)                 # net winch
    for sx in (-1, 1):
        b.box('metal_rust', (0.06, 0.5, 0.3), at=(sx * 0.42, 1.03, 1.6))
    b.sphere('fabric', 0.6, at=(0.4, 1.2, 0.3), n=7, m=4, scale=(1.0, 0.45, 1.3))                 # net heap
    b.box('paint_yellow', (0.5, 0.32, 0.7), at=(-0.6, 1.03, 0.4), rot=(0, 15, 0), bev=0.02)       # fish box
    for z in (1.8, 0.2, -1.6):                                                                    # tyre fenders
        bw, sh, kl = sec(L / 2 - z)
        b.lathe('rubber', [(0.14, -0.07), (0.27, -0.07), (0.27, 0.07), (0.14, 0.07), (0.14, -0.07)], n=8,
                at=(bw * 1.02 + 0.08, sh - 0.4, z), axis='x')
    b.tube('fabric', [(0.5, 1.9, 3.6), (0.2, 1.25, 3.0), (0.6, 1.2, 2.6)], 0.03, n=4)             # bow rope
    b.sphere('paint_red', 0.2, at=(0.9, 1.3, 2.4), n=6, m=4)                                      # buoy
    # heel over onto the bilge and settle on the ground
    b.move(0, rot=(0, 0, 24))
    b.move(0, rot=(0, 8, 0))
    b.ground()
    mn, mx = b.bounds()
    b.finish(colliders=[cbox(mn[0] + 0.35, mx[0] - 1.0, 0, 1.9, mn[2] + 0.3, mx[2] - 1.2),
                        cbox(-0.2, 1.7, 1.2, 3.1, -2.6, -0.3)], cover='high')


BUILD = dict(car_wreck=car_wreck, bus=bus, truck=truck, military_truck=military_truck, apc_wreck=apc_wreck,
             train_boxcar=train_boxcar, train_tanker=train_tanker, shipping_container=shipping_container,
             shipping_container_open=shipping_container_open, boat=boat)

if __name__ == '__main__':
    run(BUILD)

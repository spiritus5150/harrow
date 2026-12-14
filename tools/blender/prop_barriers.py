"""HARROW prop kit - barriers / cover."""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from prop_lib import Prop, cbox, lerp, run
from prop_parts import sandbag, drum, pallet, tyre, rebar, brick, slab, mound


def jersey_barrier():
    b = Prop('jersey_barrier', 150)
    L = 3.0
    half = [(0.305, 0.0), (0.305, 0.075), (0.165, 0.33), (0.085, 0.80), (0.07, 0.815)]
    prof = half + [(-x, y) for x, y in half[::-1]]
    r = b.rng

    def chip(V):
        d = np.linalg.norm(V - np.array([0.1, 0.81, L / 2]), axis=1)
        V[d < 0.2] += np.array([-0.03, -0.09, -0.07])
        V[:, 0] += 0.01 * np.sin(V[:, 2] * 3.0) * (V[:, 1] > 0.5)
        return V
    with b.xf(rot=(0, 90, 0)):
        b.prism('concrete', prof, -L / 2, L / 2, segs=3, fn=chip)
        for z in (-0.8, 0.8):                         # fork-lift slots
            b.box('concrete_dirty', (0.63, 0.06, 0.3), at=(0, -0.001, z))
        for z in (-1.0, 1.0):
            b.tube('metal_rust', [(0, 0.8, z - 0.06), (0, 0.87, z - 0.03), (0, 0.87, z + 0.03), (0, 0.8, z + 0.06)], 0.012,
                   n=3, caps=False)
        b.box('paint_yellow', (0.004, 0.18, 0.5), at=(0.2, 0.42, 0.2), rot=(0, 0, 16.5))
    b.finish(colliders=[cbox(-L / 2, L / 2, 0, 0.82, -0.3, 0.3)], cover='low')


def bag_wall(b, length, rows=6, x0=0.0, z0=0.0, yaw=0.0, skip=(), start=0, bl=0.76, bh=0.185, end_cap=False):
    r = b.rng
    c, s_ = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    for row in range(rows):
        off = (bl / 2 if (row + start) % 2 else 0.0)
        nb = int(round(length / bl))
        for i in range(nb + (1 if off and end_cap else 0)):
            if (row, i) in skip:
                continue
            u = -length / 2 + bl / 2 + i * bl - off + r.uniform(-0.02, 0.02)
            if off and not end_cap and i == 0:
                u += bl * 0.22
                ln = bl * 0.56
            else:
                ln = bl * r.uniform(0.96, 1.02)
            w = r.uniform(-0.02, 0.02)
            sandbag(b, (x0 + u * c + w * s_, row * bh - 0.004 * row, z0 - u * s_ + w * c), yaw=yaw + r.uniform(-5, 5),
                    L=ln, H=bh * 1.08, W=0.38, tilt=r.uniform(-2, 2))


def sandbag_wall():
    b = Prop('sandbag_wall', 900)
    bag_wall(b, 3.04, rows=6, skip={(5, 1), (5, 0)})
    sandbag(b, (-0.7, 0.0, 0.42), yaw=28, tilt=0)             # one fallen in front
    b.ground(center=False)
    b.finish(colliders=[cbox(-1.52, 1.52, 0, 1.1, -0.2, 0.2)], cover='low')


def sandbag_corner():
    b = Prop('sandbag_corner', 900)
    # two legs meeting at the origin corner: one along +x, one along +z
    bl = 0.76
    for row in range(6):
        r = b.rng
        alt = row % 2
        for leg in (0, 1):
            n = 2
            for i in range(n):
                if row == 5 and leg == 1 and i == 1:
                    continue
                # alternate which leg owns the corner bag
                start = 0.0 if (alt == leg) else 0.38
                u = start + bl / 2 + i * bl + r.uniform(-0.02, 0.02) - 0.19
                if leg == 0:
                    sandbag(b, (u, row * 0.181, r.uniform(-0.02, 0.02)), yaw=r.uniform(-5, 5), H=0.2, tilt=r.uniform(-2, 2))
                else:
                    sandbag(b, (r.uniform(-0.02, 0.02), row * 0.181, u), yaw=90 + r.uniform(-5, 5), H=0.2, tilt=r.uniform(-2, 2))
    b.ground(center=False)
    b.finish(colliders=[cbox(-0.2, 1.75, 0, 1.1, -0.2, 0.2), cbox(-0.2, 0.2, 0, 1.1, 0.2, 1.75)], cover='low')


def concrete_wall():
    b = Prop('concrete_wall', 300)
    W, H, T = 4.0, 2.5, 0.2
    out = [(-2, 0), (-1, 0), (0, 0), (1, 0), (2, 0), (2, 1.2), (2, 1.55), (1.75, 1.7), (1.6, 2.0), (1.3, 2.05), (1.1, 2.35),
           (0.8, 2.5), (0, 2.5), (-1, 2.5), (-2, 2.5), (-2, 1.25)]
    b.prism('concrete', out, -T / 2, T / 2)
    b.box('concrete', (W, 0.16, 0.7), at=(0, 0, 0), bev=0.03)                      # foot
    for x in (-1.2, 1.2):
        b.box('concrete_dirty', (0.14, 0.14, 0.012), at=(x, 2.05 if x < 0 else 1.2, T / 2 + 0.002))   # lifting pockets
    # impact crater on the face with exposed mesh
    b.box('concrete_dirty', (0.7, 0.5, 0.012), at=(-0.6, 0.9, T / 2 + 0.002), rot=(0, 0, 12))
    for (x, y), d in (((1.7, 1.75), (0.6, 0.8, 0.3)), ((1.45, 2.03), (0.3, 1, -0.4)), ((1.2, 2.2), (0.7, 0.6, 0.2)),
                      ((0.95, 2.42), (0.9, 0.5, -0.3)), ((1.9, 1.6), (1, 0.2, 0.5))):
        rebar(b, (x, y, 0), d, length=0.55)
    slab(b, 'concrete', (0.7, 0.2, 0.5), at=(1.9, 0.0, 0.55), rot=(0, 25, 8))
    slab(b, 'concrete', (0.45, 0.18, 0.35), at=(1.3, 0.0, 0.75), rot=(10, 70, 0))
    b.rock('rubble', (0.5, 0.2, 0.4), at=(1.6, 0, -0.5), n=8)
    b.rock('rubble', (0.25, 0.14, 0.2), at=(2.2, 0, 0.2), n=7)
    b.floor()
    b.finish(colliders=[cbox(-2, 2, 0, 2.5, -0.12, 0.12)], cover='high')


def fence_chainlink():
    b = Prop('fence_chainlink', 150)
    W, H = 4.0, 2.2
    for x in (-2 + 0.03, 0, 2 - 0.03):
        b.cyl('metal_bare', 0.03, H + 0.02, at=(x, 0, 0), n=5, caps=(False, True))
    mk = b.mark()
    b.tube('metal_bare', [(-2, H - 0.03, 0), (-0.7, H - 0.03, 0), (0.7, H - 0.03, 0), (2, H - 0.03, 0)], 0.02, n=4, caps=False)
    for z, fl in ((0.022, False), (0.018, True)):       # mesh sheet, both faces
        P = [[(x, y, z) for x in (-1.97, -0.7, 0.7, 1.97)] for y in (0.06, H - 0.05)]
        b.surf('metal_bare', P, flip=fl, tri=True)

    def dent(V):
        w = np.exp(-(((V[:, 0] - 0.7) / 0.8) ** 2)) * np.clip(V[:, 1] / H, 0, 1) ** 2
        V[:, 1] -= 0.22 * w
        V[:, 2] += 0.3 * w
        return V
    b.warp(mk, dent)
    b.tube('metal_bare', [(-2, 0.06, 0.02), (2, 0.06, 0.02)], 0.008, n=3, caps=False)
    for x in (-1.97, 0, 1.97):                           # barbed wire arms
        b.tube('metal_bare', [(x, H, 0), (x, H + 0.28, 0.2)], 0.015, n=3, caps=False)
    for k in (0.35, 0.95):
        b.tube('metal_rust', [(-1.97, H + 0.28 * k, 0.2 * k), (0, H + 0.28 * k - 0.04, 0.2 * k),
                              (1.97, H + 0.28 * k, 0.2 * k)], 0.006, n=3, caps=False)
    b.finish(colliders=[cbox(-2, 2, 0, H, -0.05, 0.05)], cover='none')


def fence_wood():
    b = Prop('fence_wood', 400)
    r = b.rng
    H = 1.8
    for x in (-1.95, 0, 1.95):
        b.box('wood_dark', (0.1, H + 0.05, 0.1), at=(x, 0, -0.06), nobottom=True)
        b.box('wood_dark', (0.13, 0.03, 0.13), at=(x, H + 0.05, -0.06), taper=(0.6, 0.6))
    for y in (0.35, 1.45):
        b.box('wood_planks', (4.0, 0.09, 0.04), at=(0, y, -0.005))
    n = 27
    missing = {5, 6, 13, 19, 20, 21}
    for i in range(n):
        x = -2 + 0.074 + i * (4 - 0.148) / (n - 1)
        if i in missing:
            continue
        h = H + r.uniform(-0.03, 0.02)
        rz = r.uniform(-1.2, 1.2)
        if i in (12, 22):                                   # snapped-off planks
            h = r.uniform(0.6, 0.95)
        if i == 18:                                         # hanging on one nail
            b.box('wood_planks', (0.135, H - 0.1, 0.02), at=(x, 1.5, 0.03), rot=(0, 0, 158), nobottom=True)
            continue
        b.box('wood_planks', (0.135, h, 0.02), at=(x, 0.04, 0.026), rot=(0, 0, rz), nobottom=True,
              taper=(0.5, 1) if h > 1.5 and i % 3 == 0 else None)
    b.box('wood_planks', (0.135, 1.75, 0.02), at=(-1.1, 0.0, 0.45), rot=(90, 20, 0))       # fallen planks
    b.box('wood_planks', (0.135, 1.2, 0.02), at=(0.9, 0.0, 0.5), rot=(90, -55, 0))
    b.box('wood_planks', (0.135, 1.7, 0.02), at=(0.95, 0.02, 0.1), rot=(72, 4, 0))
    b.floor()
    b.finish(colliders=[cbox(-2, 2, 0, H, -0.1, 0.06)], cover='high')


def barricade():
    b = Prop('barricade', 1200)
    r = b.rng
    # pallets propped upright as the spine
    pallet(b, at=(-1.05, 0.4, -0.12), rot=(82, 0, 0), bottom=False)
    pallet(b, at=(0.2, 0.4, -0.1), rot=(78, 0, 4), bottom=False, missing=(2,))
    # wardrobe on its side
    with b.xf(at=(1.55, 0, -0.05), rot=(0, 8, 0)):
        b.box('wood_dark', (1.5, 0.62, 0.5), bev=0.012)
        b.box('wood_dark', (0.72, 0.56, 0.02), at=(-0.37, 0.03, 0.26))
        b.box('wood_dark', (0.72, 0.56, 0.02), at=(0.4, 0.03, 0.3), rot=(0, 14, 0))
    # car door leaning on the front
    with b.xf(at=(-0.75, 0, 0.42), rot=(-17, 6, 0)):
        door = [(-0.55, 0), (0.5, 0), (0.56, 0.2), (0.56, 0.62), (0.42, 0.66), (0.2, 1.08), (-0.4, 1.08), (-0.55, 0.66)]
        b.prism('car_paint', door, -0.04, 0.04, fn=lambda V: V + np.array([0, 0, 1]) * 0.03 * np.sin(V[:, [0]] * 2 + 1))
        b.prism('plastic_dark', [(-0.48, 0.69), (0.36, 0.69), (0.17, 1.02), (-0.36, 1.02)], -0.05, 0.05)
        b.box('plastic_dark', (0.15, 0.03, 0.03), at=(0.33, 0.5, 0.05))
        b.box('plastic_dark', (0.14, 0.09, 0.12), at=(0.5, 0.68, 0.08))
    # table tipped forward, chair on top
    with b.xf(at=(0.75, 0, 0.5), rot=(-74, -8, 0)):
        b.box('wood_planks', (1.3, 0.04, 0.8), at=(0, 0.72, 0), bev=0.008)
        for sx in (-1, 1):
            for sz in (-1, 1):
                b.box('wood_planks', (0.06, 0.72, 0.06), at=(sx * 0.58, 0, sz * 0.33), nobottom=True)
    with b.xf(at=(1.5, 0.64, -0.05), rot=(12, 30, 95)):
        b.box('wood_dark', (0.42, 0.04, 0.42), at=(0, 0.44, 0))
        for sx in (-1, 1):
            b.box('wood_dark', (0.04, 0.44, 0.04), at=(sx * 0.18, 0, 0.18), nobottom=True)
            b.box('wood_dark', (0.04, 0.92, 0.04), at=(sx * 0.18, 0, -0.18), nobottom=True)
        b.box('wood_dark', (0.4, 0.2, 0.03), at=(0, 0.7, -0.18))
    # drum, tyres, sandbags, sheet metal
    drum(b, at=(-1.9, 0, 0.05), mat='metal_rust', n=8)
    tyre(b, at=(-1.9, 0.88, 0.05), n=8)
    tyre(b, at=(0.1, 0.0, 0.95), rot=(0, 0, 0), n=8)
    for i, (x, z, yw) in enumerate(((-0.3, 0.62, 5), (-1.45, 0.75, 30))):
        sandbag(b, (x, 0, z), yaw=yw)
    with b.xf(at=(-0.4, 0, -0.42), rot=(14, 3, 0)):
        P = [[(x, y, 0.02 * ((i % 2) * 2 - 1)) for i, x in enumerate(np.linspace(-0.9, 0.9, 11))] for y in (0, 1.5)]
        b.surf('corrugated', P, thick=0.012)
    # planks nailed across, barbed wire coil on top
    b.box('wood_planks', (2.9, 0.14, 0.03), at=(-0.4, 0.95, 0.08), rot=(4, 3, 5))
    b.box('wood_planks', (2.4, 0.12, 0.03), at=(0.6, 0.5, 0.24), rot=(-10, -4, -9))
    pts = []
    for i in range(40):
        t = i / 39
        a = t * 2 * math.pi * 6.5
        pts.append((-1.5 + 3.3 * t, 1.42 + 0.17 * math.sin(a) + 0.1 * math.sin(t * 9), -0.08 + 0.17 * math.cos(a)))
    b.tube('metal_rust', pts, 0.008, n=3, caps=False)
    b.ground(center=False)
    b.finish(colliders=[cbox(-2.2, 2.3, 0, 1.25, -0.45, 0.5)], cover='low')


def hesco():
    b = Prop('hesco', 300)
    r = b.rng
    W, D, H = 2.0, 1.0, 1.2
    # perimeter liner panels (bulging), 2 cells
    corners = [(-1, -0.5), (0, -0.5), (1, -0.5), (1, 0.5), (0, 0.5), (-1, 0.5)]
    nseg = 3
    P = []
    for y in (0, H * 0.5, H):
        row = []
        for i in range(6):
            a, c = np.array(corners[i]), np.array(corners[(i + 1) % 6])
            for k in range(nseg):
                p = lerp(a, c, k / nseg)
                edge = c - a
                nrm = np.array([edge[1], -edge[0]]) / np.linalg.norm(edge)
                bul = 0.07 * math.sin(math.pi * k / nseg) * (1.0 if y == H * 0.5 else (0.45 if y == 0 else 0.0)) * r.uniform(0.6, 1.2)
                row.append((p[0] + nrm[0] * bul, y, p[1] + nrm[1] * bul))
        P.append(row)
    b.surf('fabric', P, wrap=True, flip=True, smooth='auto')
    # fill
    top = [[(x, H + (r.uniform(-0.02, 0.1) if abs(z) < 0.4 and abs(x) < 0.9 else 0), z)
            for x in (-1.0, -0.5, 0, 0.5, 1.0)] for z in (-0.5, 0, 0.5)]
    b.surf('dirt', top, flip=True)
    # weld-mesh: corner/joint verticals + rings
    for (x, z) in corners:
        b.tube('metal_bare', [(x * 1.02, 0, z * 1.04), (x * 1.02, H + 0.02, z * 1.04)], 0.012, n=3, caps=False)
    for y in (0.02, 0.4, 0.8, H + 0.01):
        loop = [(x * 1.02, y, z * 1.04) for x, z in corners] + [(corners[0][0] * 1.02, y, corners[0][1] * 1.04)]
        b.tube('metal_bare', loop, 0.009, n=3, caps=False)
    b.tube('metal_bare', [(0, H + 0.01, -0.52), (0, H + 0.01, 0.52)], 0.009, n=3, caps=False)
    mound(b, 'dirt', 0.5, 0.35, 0.22, n=7, rings=2, at=(1.15, 0, 0.45))
    b.finish(colliders=[cbox(-1.05, 1.05, 0, H, -0.55, 0.55)], cover='high')


def tank_trap():
    b = Prop('tank_trap', 100)
    L, w, t = 1.9, 0.16, 0.022
    prof = [(0, 0), (w, 0), (w, t), (t, t), (t, w), (0, w)]
    for rot in ((45, 0, 0), (-45, 90, 0), (0, 0, 90)):
        with b.xf(at=(0, 0.62, 0), rot=rot if rot[2] == 0 else (0, 45, 0)):
            with b.xf(rot=(0, 0, 0) if rot[2] == 0 else (0, 0, 90)):
                with b.xf(rot=(0, 0, 0) if rot[2] else (0, 0, 0)):
                    b.prism('metal_rust', [(x - w / 2, y - w / 2) for x, y in prof], -L / 2, L / 2)
    b.box('metal_rust', (0.34, 0.03, 0.34), at=(0, 0.62, 0), anchor='c', rot=(35, 45, 20))
    b.ground(center=True)
    b.finish(cover='low')


BUILD = dict(jersey_barrier=jersey_barrier, sandbag_wall=sandbag_wall, sandbag_corner=sandbag_corner,
             concrete_wall=concrete_wall, fence_chainlink=fence_chainlink, fence_wood=fence_wood, barricade=barricade,
             hesco=hesco, tank_trap=tank_trap)

if __name__ == '__main__':
    run(BUILD)

"""HARROW prop kit - dead vegetation, rubble, crater, hatch, footprint."""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from prop_lib import Prop, cbox, lerp, run
from prop_parts import rebar, brick, slab, mound


def norm(v):
    v = np.array(v, float)
    return v / max(np.linalg.norm(v), 1e-9)


def branch(b, p, d, length, r0, depth, cfg, n, segs):
    """recursive leafless branch; returns nothing, adds tubes."""
    r = b.rng
    pts, rad = [np.array(p, float)], [r0]
    d = norm(d)
    for i in range(segs):
        d = norm(d + np.array([r.uniform(-1, 1), r.uniform(-0.3, 0.6), r.uniform(-1, 1)]) * cfg['wob'] * (1.5 if depth else 1))
        pts.append(pts[-1] + d * length / segs)
        rad.append(r0 * (1 - (i + 1) / segs * cfg['taper'][min(depth, 2)]))
    if depth == cfg['depth']:
        rad[-1] = r0 * 0.12
    b.tube('wood_dark', pts, rad, n=n, caps=(depth == 0), smooth=True)
    if depth >= cfg['depth']:
        return
    kids = cfg['kids'][depth]
    for k in range(kids):
        t = lerp(cfg['start'][depth], 0.98, (k + r.random() * 0.6) / kids)
        i = min(int(t * segs), segs - 1)
        f = t * segs - i
        q = lerp(pts[i], pts[i + 1], f)
        rq = lerp(rad[i], rad[i + 1], f)
        ax = pts[i + 1] - pts[i]
        side = np.cross(ax, [r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-1, 1)])
        side = norm(side)
        nd = norm(norm(ax) * cfg['fwd'] + side + np.array([0, cfg['up'], 0]))
        branch(b, q, nd, length * cfg['len'][depth] * r.uniform(0.7, 1.15), rq * cfg['rk'], depth + 1, cfg,
               max(3, n - 2 if depth == 0 else 3), max(2, segs - 1 if depth == 0 else 2))


def dead_tree(name, cfg, lean):
    b = Prop(name, 900)
    b.rng.seed(cfg['seed'])
    branch(b, (0, -0.05, 0), lean, cfg['h'], cfg['r'], 0, cfg, 7, cfg['segs'])
    # root flare
    for k in range(4):
        a = math.radians(30 + 90 * k + b.rng.uniform(-20, 20))
        c, s_ = math.cos(a), math.sin(a)
        b.tube('wood_dark', [(cfg['r'] * 0.5 * c, 0.45, cfg['r'] * 0.5 * s_), (cfg['r'] * 1.3 * c, 0.12, cfg['r'] * 1.3 * s_),
                             (cfg['r'] * 2.6 * c, -0.04, cfg['r'] * 2.6 * s_)], [cfg['r'] * 0.5, cfg['r'] * 0.42, cfg['r'] * 0.12], n=4, smooth=True)
    b.cull(0, lambda c, m: False)
    mn, mx = b.bounds()
    for p in b.parts:
        p['V'][:, 1] = np.maximum(p['V'][:, 1], -0.0)
    b.finish(colliders=[cbox(-cfg['r'] * 1.1, cfg['r'] * 1.1, 0, min(4.0, mx[1]), -cfg['r'] * 1.1, cfg['r'] * 1.1)], cover='none')


def dead_tree_a():
    dead_tree('dead_tree_a', dict(seed=11, h=8.6, r=0.24, segs=6, depth=2, kids=(7, 3), start=(0.34, 0.3), len=(0.42, 0.45), rk=0.55,
                                  taper=(0.72, 0.75, 0.9), wob=0.13, fwd=0.7, up=0.55), (0.03, 1, 0.02))


def dead_tree_b():
    # broader, forked, top burnt off
    dead_tree('dead_tree_b', dict(seed=29, h=6.2, r=0.3, segs=5, depth=2, kids=(6, 4), start=(0.42, 0.25), len=(0.62, 0.42), rk=0.62,
                                  taper=(0.5, 0.75, 0.9), wob=0.16, fwd=0.45, up=0.75), (-0.12, 1, 0.05))


def tree_stump():
    b = Prop('tree_stump', 150)
    r = b.rng
    n = 8
    rings = [(0.44, 0.0), (0.33, 0.14), (0.29, 0.45), (0.27, 0.62)]
    V, F = [], []
    for k, (rr, y) in enumerate(rings):
        for i in range(n):
            a = 2 * math.pi * i / n
            q = rr * (1 + r.uniform(-0.1, 0.1))
            yy = y + (r.uniform(-0.06, 0.28) if k == 3 else 0)
            V.append((q * math.cos(a), yy, q * math.sin(a)))
    for k in range(3):
        for i in range(n):
            j = (i + 1) % n
            F.append((k * n + j, k * n + i, (k + 1) * n + i, (k + 1) * n + j))
    V.append((0.03, 0.55, 0.02))
    for i in range(n):
        F.append((3 * n + (i + 1) % n, 3 * n + i, 4 * n))
    b.add('wood_dark', V, F, orient=False, smooth=True)
    for k in range(4):
        a = math.radians(20 + 90 * k + r.uniform(-25, 25))
        c, s_ = math.cos(a), math.sin(a)
        b.tube('wood_dark', [(0.25 * c, 0.2, 0.25 * s_), (0.5 * c, 0.07, 0.5 * s_), (0.85 * c, -0.03, 0.85 * s_)], [0.13, 0.1, 0.03], n=4,
               smooth=True)
    b.rock('wood_dark', (0.5, 0.12, 0.18), at=(0.7, 0, 0.6), rot=(0, 40, 0), n=6)        # splintered chunk
    for p in b.parts:
        p['V'][:, 1] = np.maximum(p['V'][:, 1], 0.0)
    b.finish(colliders=[cbox(-0.33, 0.33, 0, 0.7, -0.33, 0.33)], cover='low')


def bush_dead():
    b = Prop('bush_dead', 300)
    r = b.rng
    for k in range(7):
        a = 2 * math.pi * k / 7 + r.uniform(-0.3, 0.3)
        d = norm((math.cos(a) * 0.7, 1.0, math.sin(a) * 0.7))
        ln = r.uniform(0.9, 1.5)
        p0 = np.array((0.08 * math.cos(a), 0, 0.08 * math.sin(a)))
        p1 = p0 + d * ln * 0.4 + np.array((r.uniform(-.1, .1), 0, r.uniform(-.1, .1)))
        p2 = p1 + norm(d + (0, 0.3, 0)) * ln * 0.35
        p3 = p2 + norm(d + (r.uniform(-.5, .5), 0.2, r.uniform(-.5, .5))) * ln * 0.3
        b.tube('wood_dark', [p0, p1, p2, p3], [0.022, 0.016, 0.01, 0.003], n=3, caps=False)
        for q, t in ((p1, 0.5), (p2, 0.4)):
            side = norm(np.cross(d, (r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-1, 1))))
            e1 = q + norm(d * 0.6 + side) * ln * t * 0.5
            e2 = e1 + norm(d + side * 0.3 + (0, 0.4, 0)) * ln * t * 0.4
            b.tube('wood_dark', [q, e1, e2], [0.01, 0.007, 0.002], n=3, caps=False)
    b.floor()
    b.finish(colliders=[], cover='none')


def rubble_pile(name, rx, rz, h, seed, extras, colliders, cover='low'):
    b = Prop(name, 700)
    b.rng.seed(seed)
    r = b.rng
    mound(b, 'rubble', rx, rz, h, n=11, rings=3, noise=0.3)

    def on(x, z):
        """approx height of the mound at x,z"""
        t = min(1.0, math.hypot(x / rx, z / rz))
        return h * (1 - t ** 1.6) * 0.85
    return b, r, on


def scatter(b, r, on, rx, rz, nslab, nrock, nbrick, nbar, slabmat='concrete'):
    for i in range(nslab):
        a, d = r.uniform(0, 6.28), r.uniform(0.1, 0.8)
        x, z = rx * d * math.cos(a), rz * d * math.sin(a)
        sz = r.uniform(0.6, 1.5)
        slab(b, slabmat if i % 3 else 'concrete_dirty', (sz, r.uniform(0.12, 0.2), sz * r.uniform(0.5, 0.9)),
             at=(x, on(x, z) - 0.04, z), rot=(r.uniform(-28, 28), r.uniform(0, 360), r.uniform(-28, 28)), n=6)
        if i < nbar:
            rebar(b, (x, on(x, z) + 0.08, z), (r.uniform(-1, 1), r.uniform(0.3, 1), r.uniform(-1, 1)), length=r.uniform(0.6, 1.1))
    for i in range(nrock):
        a, d = r.uniform(0, 6.28), r.uniform(0.2, 1.08)
        x, z = rx * d * math.cos(a), rz * d * math.sin(a)
        s = r.uniform(0.22, 0.55)
        b.rock('rubble' if i % 2 else 'concrete', (s, s * r.uniform(0.4, 0.8), s * r.uniform(0.6, 1)), at=(x, max(0, on(x, z) - 0.05), z),
               rot=(r.uniform(-20, 20), r.uniform(0, 360), 0), n=7)
    for i in range(nbrick):
        a, d = r.uniform(0, 6.28), r.uniform(0.3, 1.15)
        x, z = rx * d * math.cos(a), rz * d * math.sin(a)
        brick(b, (x, max(0, on(x, z) - 0.01), z), rot=(r.uniform(-25, 25), r.uniform(0, 360), r.uniform(-25, 25)))


def rubble_a():
    b, r, on = rubble_pile('rubble_a', 1.6, 1.35, 0.75, 5, None, None)
    scatter(b, r, on, 1.6, 1.35, nslab=9, nrock=18, nbrick=16, nbar=5)
    b.cyl('metal_rust', 0.07, 1.6, at=(-0.9, 0.45, 0.4), axis='x', n=6, rot=(0, 25, 18))       # pipe
    b.ground(center=False)
    b.finish(colliders=[cbox(-1.1, 1.1, 0, 0.7, -0.95, 0.95)], cover='low')


def rubble_b():
    b, r, on = rubble_pile('rubble_b', 2.5, 1.5, 0.95, 17, None, None)
    scatter(b, r, on, 2.5, 1.5, nslab=8, nrock=16, nbrick=14, nbar=4)
    # big floor slab leaning on the heap with rebar fringe + steel beam
    with b.xf(at=(0.5, 0.25, 0.2), rot=(24, 30, 8)):
        slab(b, 'concrete', (2.4, 0.22, 1.7), at=(0, 0.5, 0), n=8, jag=0.2)
        for k in range(4):
            rebar(b, (-1.0 + k * 0.6, 0.6, 0.78), (0.1 * (k - 1.5), 0.1, 1), length=0.6)
    for sy, w in ((0.0, 0.2), (0.11, 0.02), (0.22, 0.2)):
        b.beam('metal_rust', (-2.3, 0.3 + sy * 0.9, -0.6), (0.4, 1.25 + sy * 0.9, -0.9), w, 0.02 if w > 0.1 else 0.2)
    b.ground(center=False)
    b.finish(colliders=[cbox(-1.8, 1.8, 0, 0.8, -1.0, 1.0), cbox(-0.5, 1.5, 0.8, 1.5, -0.6, 0.9)], cover='low')


def rubble_c():
    b, r, on = rubble_pile('rubble_c', 1.05, 0.95, 0.5, 23, None, None)
    scatter(b, r, on, 1.05, 0.95, nslab=6, nrock=16, nbrick=22, nbar=4, slabmat='concrete')
    # stub of brick pier still standing in the heap
    b.prism('brick', [(-0.3, 0), (0.3, 0), (0.3, 0.75), (0.1, 0.8), (0.05, 1.05), (-0.15, 1.0), (-0.3, 0.6)], -0.18, 0.18, at=(-0.2, 0.2, -0.1),
            rot=(0, 20, 0))
    b.tube('metal_rust', [(0.5, 0.3, 0.3), (0.9, 0.9, 0.5), (1.4, 0.95, 0.9)], 0.03, n=4)
    b.ground(center=False)
    b.finish(colliders=[cbox(-0.75, 0.75, 0, 0.6, -0.7, 0.7)], cover='low')


def rubble_wall():
    b = Prop('rubble_wall', 500)
    r = b.rng
    T = 0.3
    out = [(-1.5, 0), (-0.6, 0), (0.4, 0), (1.4, 0), (1.4, 0.35), (1.15, 0.42), (1.1, 0.75), (0.7, 0.8), (0.62, 1.12), (-0.1, 1.15),
           (-0.2, 1.38), (-0.7, 1.32), (-0.8, 1.05), (-1.25, 1.0), (-1.5, 0.6)]
    b.prism('brick', out, -T / 2, T / 2)
    b.box('plaster', (1.5, 0.6, 0.02), at=(-0.5, 0.3, -T / 2 - 0.008), rot=(0, 0, 3))        # plaster still clinging inside
    b.box('concrete', (1.3, 0.16, T + 0.04), at=(1.45, 0.0, 0.75), rot=(0, 60, 9))             # fallen lintel
    # toppled wall chunk lying in front
    with b.xf(at=(-0.5, 0.0, 0.95), rot=(78, 20, 0)):
        b.prism('brick', [(-0.6, 0), (0.5, 0), (0.6, 0.5), (0.2, 0.75), (-0.4, 0.7), (-0.65, 0.35)], -T / 2, T / 2)
    mound(b, 'rubble', 1.9, 0.85, 0.3, n=9, rings=2, at=(0, 0, 0.3), noise=0.3)
    for i in range(16):
        x, z = r.uniform(-1.8, 1.8), r.uniform(-0.5, 1.4)
        brick(b, (x, 0.02 if abs(z) > 0.25 else 0.0, z if abs(z) > 0.22 else 0.5), rot=(r.uniform(-20, 20), r.uniform(0, 360), r.uniform(-20, 20)))
    for i in range(11):
        x, z = r.uniform(-1.7, 1.7), r.uniform(0.3, 1.3) * (1 if i % 3 else -0.6)
        s = r.uniform(0.2, 0.42)
        b.rock('rubble', (s, s * 0.6, s * 0.8), at=(x, 0, z), rot=(0, r.uniform(0, 360), 0), n=7)
    for x, y in ((0.66, 1.1), (1.12, 0.6), (-0.75, 1.15)):
        rebar(b, (x, y, 0), (r.uniform(-0.4, 0.4), 1, r.uniform(-0.5, 0.5)), length=0.5)
    b.tube('metal_rust', [(-1.3, 0.9, -0.05), (-1.3, 1.45, -0.05), (-1.0, 1.7, 0.15)], 0.025, n=4)      # conduit
    b.ground(center=False)
    b.finish(colliders=[cbox(-1.5, 1.4, 0, 1.05, -0.18, 0.18), cbox(-1.2, 0.2, 0, 0.4, 0.5, 1.4)], cover='low')


def crater_rim():
    b = Prop('crater_rim', 900)
    r = b.rng
    n = 26
    prof = [(3.35, -0.12), (3.85, 0.42), (4.5, 0.85), (5.2, 0.42), (6.0, 0.0)]
    P = []
    for k, (rr, y) in enumerate(prof):
        row = []
        for i in range(n):
            a = 2 * math.pi * i / n
            q = rr * (1 + (r.uniform(-0.05, 0.05) if 0 < k < 4 else r.uniform(-0.02, 0.02)))
            yy = y * (1 + r.uniform(-0.35, 0.35)) if y > 0.05 else y
            row.append((q * math.cos(a), yy, q * math.sin(a)))
        P.append(row)
    b.surf('dirt', P, wrap=True, flip=False, smooth='auto')
    # asphalt road slabs heaved up on the outer slope, leaning outwards
    ns = 18
    for i in range(ns):
        a = 2 * math.pi * (i + r.uniform(-0.25, 0.25)) / ns
        rr = r.uniform(4.9, 5.55)
        sz = r.uniform(1.0, 1.9)
        with b.xf(at=(rr * math.cos(a), 0.3 + r.uniform(-0.05, 0.12), rr * math.sin(a)), rot=(0, -math.degrees(a), 0)):
            slab(b, 'asphalt', (sz * 0.8, 0.13, sz), at=(0, 0, 0), rot=(r.uniform(-8, 8), r.uniform(-25, 25), -r.uniform(18, 42)), n=6, jag=0.3)
    for i in range(20):
        a = r.uniform(0, 6.28)
        rr = r.uniform(3.7, 5.9)
        s = r.uniform(0.3, 0.7)
        yy = 0.85 * max(0, 1 - abs(rr - 4.5) / 1.4) * 0.8
        b.rock('dirt' if i % 3 else 'concrete', (s, s * 0.6, s * 0.8), at=(rr * math.cos(a), yy, rr * math.sin(a)), rot=(0, r.uniform(0, 360), 0), n=7)
    cols = [cbox(-3.2, 3.2, 0, 0.8, 3.8, 5.2), cbox(-3.2, 3.2, 0, 0.8, -5.2, -3.8), cbox(3.8, 5.2, 0, 0.8, -3.2, 3.2),
            cbox(-5.2, -3.8, 0, 0.8, -3.2, 3.2)]
    b.finish(colliders=cols, cover='low', ground=False, ao_dist=1.2)


def hatch():
    b = Prop('hatch', 500)
    O, C = 1.2, 2.2                    # opening, collar size
    hc = 0.14
    t = (C - O) / 2
    # concrete collar: 4 chamfered segments
    for k in range(4):
        with b.xf(rot=(0, 90 * k, 0)):
            prof = [(O / 2, 0), (C / 2, 0), (C / 2, hc * 0.45), (C / 2 - 0.1, hc), (O / 2, hc)]
            V, F = [], []
            for x, y in prof:
                e = x          # mitre: half-length equals its x
                V += [(x, y, -e), (x, y, e)]
            m = len(prof)
            for i in range(1, m - 1):
                F.append((2 * i + 1, 2 * i, 2 * i + 2, 2 * i + 3))
            b.add('concrete', V, F, orient=False)
    # steel frame + shaft
    D = 3.0
    fr = 0.05
    for k in range(4):
        with b.xf(rot=(0, 90 * k, 0)):
            b.box('metal_dark', (fr, 0.03, O + 2 * fr), at=(O / 2 + fr / 2, hc, 0))
            b.box('paint_yellow', (0.1, 0.006, O), at=(O / 2 + fr + 0.06, hc, 0))
            # shaft wall, three rings for AO gradient
            ys = [hc, -0.5, -1.5, -D]
            P = [[(O / 2, y, -O / 2), (O / 2, y, 0), (O / 2, y, O / 2)] for y in ys]
            b.surf('concrete_dirty', P, flip=True)
    b.add('concrete_dirty', [(-O / 2, -D, -O / 2), (O / 2, -D, -O / 2), (O / 2, -D, O / 2), (-O / 2, -D, O / 2)], [(0, 3, 2, 1)], orient=False)
    # ladder on the back wall (-z), descending
    for sx in (-0.2, 0.2):
        b.box('metal_bare', (0.04, D + 0.9, 0.02), at=(sx, -D + 0.0, -O / 2 + 0.1))
    for i in range(10):
        b.tube('metal_bare', [(-0.2, 0.75 - i * 0.33, -O / 2 + 0.1), (0.2, 0.75 - i * 0.33, -O / 2 + 0.1)], 0.014, n=3, caps=False)
    for sx in (-0.2, 0.2):
        b.box('metal_bare', (0.03, 0.03, 0.1), at=(sx, -0.6, -O / 2 + 0.05))
    # double doors, hinged on the +-x edges, standing open
    for sx, ang in ((-1, 98), (1, 112)):
        with b.xf(at=(sx * (O / 2 + fr), hc + 0.03, 0), rot=(0, 0, -sx * ang)):
            w = O / 2 + fr - 0.005
            b.box('metal_plate', (w, 0.03, O + 2 * fr), at=(-sx * w / 2, 0, 0))
            for z in (-0.4, 0.4):
                b.box('metal_dark', (w - 0.08, 0.035, 0.05), at=(-sx * w / 2, -0.035, z))
            b.box('paint_yellow', (0.07, 0.006, O), at=(-sx * (w - 0.05), 0.03, 0))
            b.tube('metal_bare', [(-sx * (w - 0.14), 0.03, -0.1), (-sx * (w - 0.14), 0.08, -0.07), (-sx * (w - 0.14), 0.08, 0.07),
                                  (-sx * (w - 0.14), 0.03, 0.1)], 0.01, n=3, caps=False)
            for z in (-0.45, 0.45):
                b.cyl('metal_dark', 0.025, 0.14, at=(0, 0.0, z - 0.07), axis='z', n=4, caps=(False, False))
        # stay arm
        b.beam('metal_bare', (sx * (O / 2 - 0.03), hc - 0.05, O / 2 - 0.05), (sx * (O / 2 + 0.22), hc + 0.42, O / 2 - 0.05), 0.02)
    b.box('emit_warm', (0.12, 0.06, 0.03), at=(0.35, -0.9, -O / 2 + 0.02))            # work light down the shaft
    cols = [cbox(-O / 2 - 0.2, -O / 2, 0, 0.75, -0.65, 0.65), cbox(O / 2, O / 2 + 0.35, 0, 0.75, -0.65, 0.65)]
    b.finish(colliders=cols, cover='low', ground=False, ao_dist=1.6, markers=[{"type": "extract", "p": [0, 0, 1.2]}])


def footprint():
    b = Prop('footprint', 300)
    r = b.rng
    n = 27

    def R(a):
        v = 0.5
        for k in range(3):
            d = (a - (math.pi / 2 + k * 2 * math.pi / 3) + math.pi) % (2 * math.pi) - math.pi
            v = max(v, 0.5 + 0.8 * math.exp(-(d / 0.33) ** 2))
        return v
    rings = [(0.45, 0.02, 'dirt', 0.4), (0.82, 0.028, 'dirt', 0.45), (1.0, 0.11, 'asphalt', 0.85), (1.2, 0.012, 'asphalt', 1.0)]
    V, sh = [(0, 0.016, 0)], [0.38]
    for k, (f, y, m, s_) in enumerate(rings):
        for i in range(n):
            a = 2 * math.pi * i / n
            rr = R(a) * f * (1 + (r.uniform(-0.04, 0.04) if k >= 2 else 0))
            yy = y * (1 + r.uniform(-0.4, 0.5)) if k == 2 else y
            V.append((rr * math.cos(a), yy, rr * math.sin(a)))
            sh.append(s_)
    F, fm = [], []
    for i in range(n):
        j = (i + 1) % n
        F.append((0, 1 + j, 1 + i))
        fm.append('dirt')
        for k in range(3):
            a_, b_ = 1 + k * n + i, 1 + k * n + j
            F.append((a_, b_, b_ + n, a_ + n))
            fm.append('dirt' if k == 0 else 'asphalt')
    b.add('asphalt', V, F, orient=False, fmat=fm, shade=sh)
    for k in range(6):
        a = r.uniform(0, 6.28)
        rr = R(a) * 1.02
        with b.xf(at=(rr * math.cos(a), 0.03, rr * math.sin(a)), rot=(0, -math.degrees(a), 0)):
            slab(b, 'asphalt', (0.3, 0.06, 0.45), at=(0, 0, 0), rot=(0, r.uniform(0, 40), -r.uniform(15, 35)), n=5)
    b.finish(colliders=[], cover='none', ground=False)


BUILD = dict(dead_tree_a=dead_tree_a, dead_tree_b=dead_tree_b, tree_stump=tree_stump, bush_dead=bush_dead,
             rubble_a=rubble_a, rubble_b=rubble_b, rubble_c=rubble_c, rubble_wall=rubble_wall, crater_rim=crater_rim,
             hatch=hatch, footprint=footprint)

if __name__ == '__main__':
    run(BUILD)

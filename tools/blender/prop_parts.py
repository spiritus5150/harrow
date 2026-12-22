"""HARROW prop kit - small reusable sub-assemblies (sandbag, drum, pallet, tyre, rubble bits)."""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from prop_lib import lerp


def sandbag(b, at, yaw=0, L=0.74, W=0.38, H=0.2, mat='fabric', n=6, tilt=0.0, roll=0.0):
    r = b.rng
    with b.xf(at=at, rot=(roll, yaw, tilt)):
        mk = b.mark()
        prof = [(0, 0), (0.78, 0.07 * L), (1, 0.33 * L), (1, 0.67 * L), (0.78, 0.93 * L), (0, L)] if n > 6 else \
            [(0, 0), (0.8, 0.08 * L), (1, 0.5 * L), (0.8, 0.92 * L), (0, L)]
        b.lathe(mat, prof, n=n, at=(-L / 2, H / 2, 0), axis='x', scale=(W / 2, 1, H / 2 * 1.12), smooth=True)
    sag = r.uniform(0.0, 0.03)

    def fn(V):
        c = V.mean(0)
        V[:, 1] += -sag * np.abs(V[:, 0] - c[0]) / (L / 2) + 0.012 * np.sin(V[:, 0] * 31 + V[:, 2] * 17)
        return V
    b.warp(mk, fn)


def drum(b, at=(0, 0, 0), rot=(0, 0, 0), mat='car_paint', n=10, lid=None, open_top=False):
    R, H = 0.29, 0.88
    prof = [(0, 0), (R, 0), (R - .005, .285), (R + .008, .30), (R - .005, .315), (R - .005, .565), (R + .008, .58),
            (R - .005, .595), (R, H)]
    with b.xf(at=at, rot=rot):
        b.lathe(mat, prof, n=n, orient='right')
        if open_top:
            b.lathe('metal_dark', [(R, H), (R - .02, H), (R - .02, H - .5), (0, H - .5)], n=n, orient='right')
        else:
            b.lathe(lid or mat, [(R, H), (R - .02, H - .012), (0, H - .012)], n=n, orient='right')
            b.cyl('metal_dark', 0.03, 0.02, at=(0.17, H - .012, 0.05), n=4, caps=(False, True))


def pallet(b, at=(0, 0, 0), rot=(0, 0, 0), boards=5, bottom=True, mat='wood_planks', missing=()):
    W, D = 1.2, 0.8
    with b.xf(at=at, rot=rot):
        for z in (-D / 2 + 0.05, 0, D / 2 - 0.05):
            b.box(mat, (W, 0.1, 0.1 if z else 0.14), at=(0, 0.022 if bottom else 0, z), nobottom=not bottom)
        if bottom:
            for x in (-W / 2 + 0.05, 0, W / 2 - 0.05):
                b.box(mat, (0.1, 0.022, D), at=(x, 0, 0))
        for i in range(boards):
            if i in missing:
                continue
            x = -W / 2 + 0.06 + i * (W - 0.12) / (boards - 1)
            b.box(mat, (0.12 if 0 < i < boards - 1 else 0.14, 0.022, D), at=(x, 0.122 if bottom else 0.1, 0),
                  nobottom=True)


def tyre(b, at=(0, 0, 0), rot=(0, 0, 0), R=0.33, w=0.21, n=8, inner=True, mat='rubber'):
    """tyre lying flat (axis y), origin at centre of its underside."""
    ri = R * 0.58
    prof = [(ri, w * 0.12), (R - 0.04, 0), (R, w * 0.25), (R, w * 0.75), (R - 0.04, w), (ri, w * 0.88)]
    if inner:
        prof.append(prof[0])
    with b.xf(at=at, rot=rot):
        b.lathe(mat, prof, n=n, orient='right', smooth='auto')


def rebar(b, p, d, length=0.6, mat='metal_rust', r=0.012, bend=0.4):
    """bent bar starting at p going along d."""
    rr = b.rng
    p = np.array(p, float)
    d = np.array(d, float)
    d /= np.linalg.norm(d)
    side = np.cross(d, [rr.uniform(-1, 1), rr.uniform(-1, 1), rr.uniform(-1, 1)])
    side /= max(np.linalg.norm(side), 1e-6)
    p1 = p + d * length * 0.5
    p2 = p1 + (d * (1 - bend) + side * bend + np.array([0, -0.3 * bend, 0])) * length * 0.5
    b.tube(mat, [p, p1, p2], r, n=3, caps=False)


def brick(b, at, rot=(0, 0, 0), mat='brick'):
    b.box(mat, (0.215, 0.065, 0.1025), at=at, rot=rot, nobottom=True)


def slab(b, mat, size, at, rot=(0, 0, 0), jag=0.25, n=7):
    """broken slab: jagged polygon outline (size x by z) with thickness size y, lying in xz plane."""
    r = b.rng
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n + r.uniform(-0.25, 0.25)
        k = 1 - jag * r.random()
        # superellipse-ish outline so it still reads as a slab
        c, s_ = math.cos(a), math.sin(a)
        m = max(abs(c), abs(s_))
        pts.append((size[0] / 2 * c / m * k, size[2] / 2 * s_ / m * k))
    with b.xf(at=at, rot=rot):
        with b.xf(rot=(-90, 0, 0)):
            b.prism(mat, pts, 0, size[1], smooth=False)


def mound(b, mat, rx, rz, h, n=10, rings=3, at=(0, 0, 0), noise=0.25, smooth='auto'):
    """irregular low heap (radial grid), flat bottom open."""
    r = b.rng
    V = [(0, h * (1 + r.uniform(-noise, 0) * 0.5), 0)]
    F = []
    for k in range(1, rings + 1):
        t = k / rings
        for i in range(n):
            a = 2 * math.pi * i / n
            rr = t * (1 + r.uniform(-noise, noise) * (0.6 if k < rings else 1.0))
            y = h * (1 - t ** 1.6) * (1 + r.uniform(-noise, noise)) if k < rings else 0.0
            V.append((rx * rr * math.cos(a), y, rz * rr * math.sin(a)))
    for i in range(n):
        j = (i + 1) % n
        F.append((0, 1 + j, 1 + i))
        for k in range(rings - 1):
            a_, b_ = 1 + k * n + i, 1 + k * n + j
            F.append((a_, b_, b_ + n, a_ + n))
    with b.xf(at=at):
        b.add(mat, V, F, smooth=smooth, orient=False)

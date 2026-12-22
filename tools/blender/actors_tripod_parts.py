"""HARROW tripod - part builders (game space MB meshes). Shared by actors_tripod.py and
actors_wreck.py. Original design: a telescoping hooded carapace over a ribbed abdomen,
three long insect legs, recessed cyclopean lens.
"""
import math
import numpy as np
from actors_common import *

RX = R('x', math.pi / 2)  # lathe axis (+Y) -> +Z

HULL, JOINT, DARK, CYAN, GLASS, BARE = 'alien_hull', 'alien_joint', 'metal_dark', 'emit_cyan', 'glass', 'metal_bare'

HIP_R, HIP_Y = 2.6, -1.2
HIP_AZ = {'A': 0.0, 'B': math.radians(120), 'C': math.radians(-120)}


def hip_pos(k):
    a = HIP_AZ[k]
    return (HIP_R * math.sin(a), HIP_Y, HIP_R * math.cos(a))


EYE_POS = (0.0, 0.12, 3.18)
EMITTER_POS = (-1.55, -1.42, 1.55)
SEARCH_POS = (1.5, -0.42, 3.0)
TENT_L = (1.05, -1.95, 0.75)
TENT_R = (-1.05, -1.95, 0.75)

# ---- carapace section keys (u: 0 rear .. 1 front)
KW = [(0, 0.14), (0.1, 1.55), (0.3, 2.9), (0.55, 3.2), (0.8, 2.9), (1, 2.25)]
KT = [(0, 0.5), (0.1, 1.3), (0.3, 1.95), (0.55, 2.08), (0.8, 1.85), (1, 1.3)]
KC = [(0, 0.2), (0.3, -0.1), (0.6, -0.2), (1, 0.12)]
KL = [(0, 0.12), (0.15, 0.8), (0.5, 1.0), (1, 0.95)]
KR = [(0, -0.2), (0.5, 0.15), (0.8, 0.6), (1, 1.3)]
KB = [(0, 0.0), (0.12, -0.9), (0.3, -1.6), (0.55, -1.85), (0.8, -1.62), (1, -1.3)]
ZC0, ZC1 = -3.85, 2.72
SE = 2.7


def _p(v, e):
    return math.copysign(abs(v) ** (2 / e), v)


def shell_pt(u, th, d=0.0):
    W = cr(u, KW) + d; yt = cr(u, KT) + d; yc = cr(u, KC); Hl = cr(u, KL) + d
    s, c = math.sin(th), math.cos(th)
    x = W * _p(s, SE)
    yt += 0.13 * math.exp(-(th / 0.22) ** 2) * smooth((u - 0.08) / 0.25)
    y = yc + ((yt - yc) if c >= 0 else Hl) * _p(c, SE)
    z = lerp(ZC0, ZC1, u) + cr(u, KR) * (0.5 + 0.5 * c) ** 1.5
    return np.array((x, y, z))


def core_pt(u, ph, rib=0.0):
    """belly body, ph measured from straight down."""
    W = cr(u, KW) * 0.86 + rib; yc = cr(u, KC); yb = cr(u, KB) - rib
    s, c = math.sin(ph), math.cos(ph)
    x = W * _p(s, 2.3)
    y = yc - (yc - yb) * _p(c, 2.3) if c >= 0 else yc - 0.9 * _p(c, 2.3)
    z = lerp(ZC0 + 0.15, 2.5, u)
    return np.array((x, y, z))


def hull_shell(lod=1.0, glow=True):
    nv = max(8, int(44 * lod) // 2 * 2)
    TH = math.radians(122)
    seams = [0.2, 0.42, 0.64, 0.84]; lip = 0.10
    bnd = [0] + seams + [1]
    rows = []  # (points, kind)
    def row(u, d):
        arc = [shell_pt(u, -TH + 2 * TH * i / nv, d) for i in range(nv + 1)]
        ctr = np.array((0, cr(u, KC) + 0.2, arc[0][2]))
        def inner(p, k, up):
            v = ctr - p; v[2] = 0; L = np.linalg.norm(v)
            q = p + v / L * min(k, L * 0.8); q[1] += up; return q
        l1, l2 = inner(arc[0], 0.16, 0.0), inner(arc[0], 0.8, 0.3)
        r1, r2 = inner(arc[-1], 0.16, 0.0), inner(arc[-1], 0.8, 0.3)
        return [l2, l1] + arc + [r1, r2]
    for k in range(len(bnd) - 1):
        u0, u1 = bnd[k], bnd[k + 1]
        nr = max(2, int(round((u1 - u0) * 30 * lod)))
        for i in range(nr + 1):
            t = i / nr
            d = lip * smooth((t - 0.35) / 0.65) ** 1.4
            rows.append((row(lerp(u0, u1, t), d), 'seam' if (i == nr and k < len(bnd) - 2) else 'skin'))
    # brow edge thickness and inner liner
    rows[-1] = (rows[-1][0], 'edge')
    rows.append((row(1.0, -0.14), 'liner'))
    rows.append((row(0.9, -0.2), 'liner'))
    rows.append((row(0.78, -0.35), 'end'))
    m = MB()
    nc = len(rows[0][0])
    for pts, _ in rows:
        m.v.extend(tuple(p) for p in pts)
    for r in range(len(rows) - 1):
        kind = rows[r][1]
        for i in range(nc - 1):
            lipcol = i < 2 or i >= nc - 3
            if lipcol and kind in ('edge', 'liner'):
                continue
            th = -TH + 2 * TH * (i - 2 + 0.5) / nv
            if kind == 'seam':
                mat = CYAN if (glow and not lipcol and 0.55 < abs(th) < 1.75) else DARK
            elif kind == 'liner':
                mat = DARK
            elif kind == 'edge':
                mat = HULL
            else:
                mat = DARK if lipcol else HULL
            m.f.append(((r * nc + i, (r + 1) * nc + i, (r + 1) * nc + i + 1, r * nc + i + 1), mat))
    # tail cap
    c = len(m.v); m.v.append(tuple(np.mean(np.array(rows[0][0]), 0)))
    for i in range(nc - 1):
        m.f.append(((c, i, i + 1), HULL))
    # bulkhead closing the hood interior behind the eye
    o = (len(rows) - 1) * nc
    ctr = np.mean(np.array(rows[-1][0]), 0) + (0, -0.2, -0.5)
    c = len(m.v); m.v.append(tuple(ctr))
    for i in range(2, nc - 3):
        m.f.append(((c, o + i + 1, o + i), DARK))
    m.f.append(((c, o + 2, o + nc - 3), DARK))
    return m


def hull_core(lod=1.0):
    n = max(8, int(16 * lod)); PH = math.radians(112)
    us = []
    u = 0.0
    while u < 1.0001:
        us.append(u)
        u += (0.022 if 0.07 < u < 0.5 else 0.05) / lod
    us[-1] = 1.0
    rings = []; mats = []
    k = 0
    for u in us:
        ribbed = 0.07 < u < 0.5
        rib = 0.075 * (k % 2) if ribbed else 0.0
        k += 1 if ribbed else 0
        rings.append([tuple(core_pt(u, -PH + 2 * PH * i / n, rib)) for i in range(n + 1)])
        mats.append(JOINT if u < 0.5 else HULL)
    m = loft(rings, JOINT, cap0=True, cap1=True, closed=True, mats=mats[:-1] + [HULL])
    return m


def hip_pod(k, lod=1.0):
    """outrigger arm + socket collar for hip k, in hull space."""
    H = np.array(hip_pos(k)); az = HIP_AZ[k]
    rad = np.array((math.sin(az), 0, math.cos(az)))
    axis = rad * 0.72 + np.array((0, -0.7, 0)); axis /= np.linalg.norm(axis)
    n = max(8, int(12 * lod))
    m = MB()
    # ribbed outrigger from the core to behind the collar
    root = rad * 0.9 + np.array((0, -0.75, 0))
    end = H - axis * 0.55
    L = np.linalg.norm(end - root)
    prof = [(0.78, 0.0)] + ribbed_profile(0.15, L - 0.1, 0.56, max(3, int(6 * lod)), 0.09, 0.5) + [(0.6, L)]
    m.merge(lathe(prof, n, JOINT, cap0=False, cap1=False), T(*root) @ align_y(end - root))
    # collar: armoured flange with recessed cup
    prof = [(0.5, -0.62), (0.68, -0.5), (0.74, -0.2), (0.86, -0.12), (0.9, 0.0), (0.8, 0.07), (0.62, 0.07)]
    cm = lathe(prof, n + 4, HULL, cap0=True, cap1=False)
    cm.merge(lathe([(0.62, 0.07), (0.55, -0.12), (0.5, -0.3), (0.2, -0.42)], n + 4, DARK, cap0=False, cap1=True))
    # clamp lugs
    for j in range(3):
        a = 2 * math.pi * j / 3 + 0.5
        cm.merge(box(0.3, 0.34, 0.2, JOINT, 0.04), T(0.84 * math.sin(a), -0.1, 0.84 * math.cos(a)) @ R('y', a))
    m.merge(cm, T(*H) @ align_y(axis))
    return m


def keel(lod=1.0):
    n = max(10, int(20 * lod))
    yb = cr(0.5, KB)
    m = lathe([(1.05, yb - 0.1), (1.12, yb - 0.26), (1.3, yb - 0.2), (1.42, yb + 0.02), (1.35, yb + 0.35)],
              n, HULL, cap0=False, cap1=False)
    m.merge(lathe([(0.62, yb - 0.1), (1.05, yb - 0.1)], n, CYAN, cap0=False, cap1=False))
    m.merge(lathe([(0.15, yb - 0.43), (0.42, yb - 0.4), (0.6, yb - 0.3), (0.62, yb - 0.1)], n, JOINT, cap0=True, cap1=False))
    for j in range(max(4, int(8 * lod))):
        a = 2 * math.pi * j / max(4, int(8 * lod))
        m.merge(box(0.07, 0.2, 0.5, DARK), T(0.83 * math.sin(a), yb - 0.16, 0.83 * math.cos(a)) @ R('y', a))
    return m.xf(T(0, 0, -0.35))


def hull_details(lod=1.0, glow=True):
    m = MB()
    n = max(5, int(8 * lod))
    # socket wall behind the eye, gimbal ring and struts
    ex, ey, ez = EYE_POS
    m.merge(torus(1.02, 0.13, max(10, int(22 * lod)), 6, JOINT), T(ex, ey, ez - 0.42) @ RX)
    for j in range(3):
        a = math.pi / 2 + 2 * math.pi * j / 3 + math.pi
        d = np.array((math.cos(a), math.sin(a), 0))
        m.merge(sweep([d * 1.05 + (0, 0, -0.42), d * 1.7 + (0, 0, -0.7), d * 2.2 + (0, 0, -1.2)], [0.1, 0.12, 0.16],
                      [0.16, 0.2, 0.26], 6, JOINT, up=(0, 0, 1)), T(ex, ey, ez))
    # searchlight pod (left cheek) - housing only, the engine adds the cone
    sx, sy, sz = SEARCH_POS
    m.merge(lathe([(0.2, -0.75), (0.3, -0.6), (0.34, -0.1), (0.4, -0.04), (0.4, 0.0), (0.33, 0.0)], 10, HULL, cap0=True, cap1=False),
            T(sx, sy, sz) @ RX)
    m.merge(lathe([(0.33, 0.0), (0.3, -0.03), (0.05, -0.05)], 10, GLASS, cap0=False, cap1=True), T(sx, sy, sz) @ RX)
    m.merge(lathe([(0.33, -0.01), (0.26, -0.16), (0.08, -0.3)], 10, BARE, cap0=False, cap1=True), T(sx, sy, sz) @ RX)
    if glow:
        m.merge(sphere(0.07, 6, CYAN, rings=3), T(sx, sy, sz - 0.2))
    m.merge(sweep([(sx, sy, sz - 0.5), (sx - 0.15, sy + 0.3, sz - 0.9), (sx - 0.4, sy + 0.4, sz - 1.4)], 0.12, 0.12, 6, JOINT, up=(1, 0, 0)))
    # emitter shoulder mount + tentacle root collars
    px, py, pz = EMITTER_POS
    m.merge(lathe([(0.36, -0.05), (0.46, 0.0), (0.42, 0.12), (0.5, 0.3), (0.55, 0.75)], 10, JOINT, cap0=True, cap1=False),
            T(px, py + 0.42, pz))
    for tx, ty, tz in (TENT_L, TENT_R):
        m.merge(lathe([(0.2, -0.04), (0.34, 0.0), (0.3, 0.1), (0.4, 0.16), (0.42, 0.5)], 10, JOINT, cap0=True, cap1=False),
                T(tx, ty, tz))
        m.merge(torus(0.36, 0.05, 10, 4, HULL), T(tx, ty + 0.22, tz))
    # belly conduits from keel to rear hip pods and forward to the chin
    for sx_ in (1, -1):
        hb = np.array(hip_pos('B' if sx_ > 0 else 'C'))
        for off, r in ((0.0, 0.1), (0.24, 0.07)):
            p0 = (sx_ * (1.0 + off), cr(0.5, KB) + 0.05, -0.6 - off)
            p3 = hb + (-sx_ * 0.75, 0.25 + off * 0.5, 0.45 - off)
            path = bezier(p0, (sx_ * (1.9 + off), -2.1, -0.9), tuple(hb + (-sx_ * 0.5, -0.75, 0.3)), tuple(p3), max(4, int(8 * lod)))
            m.merge(tube(path, r, 5 if lod < 1 else 6, DARK))
        path = bezier((sx_ * 0.55, -1.95, 0.55), (sx_ * 0.75, -2.15, 1.4), (sx_ * 0.6, -1.95, 2.0), (sx_ * 0.42, -1.3, 2.35), max(4, int(7 * lod)))
        m.merge(tube(path, 0.085, 6, DARK))
    # rear exhaust: louvred box under the tail
    ev = MB()
    ev.merge(box(1.7, 0.5, 1.0, HULL, 0.06))
    if glow:
        ev.merge(box(1.4, 0.04, 0.8, CYAN), T(0, -0.235, 0))
    for j in range(5):
        ev.merge(box(1.5, 0.05, 0.13, DARK), T(0, -0.28, -0.36 + 0.18 * j) @ R('x', -0.5))
    m.merge(ev, T(0, cr(0.13, KB) - 0.12, lerp(ZC0, 2.5, 0.14)) @ R('x', -0.42))
    # tail stingers
    for sx_ in (1, -1):
        # swept-back sensor vanes rising from behind the brow
        a0 = shell_pt(0.74, sx_ * 0.62, 0.0)
        path = bezier(tuple(a0 + (0, -0.1, 0)), tuple(a0 + (sx_ * 0.25, 0.75, -0.7)), tuple(a0 + (sx_ * 0.5, 1.0, -2.2)), tuple(a0 + (sx_ * 0.62, 1.05, -4.0)), 9)
        aa = [0.22, 0.2, 0.17, 0.14, 0.115, 0.09, 0.07, 0.05, 0.03, 0.008]
        m.merge(sweep(path, aa, [v * 0.45 for v in aa], 6, HULL, up=(0, 1, 0), e=2.0))
        m.merge(lathe([(0.34, -0.06), (0.3, 0.1), (0.2, 0.2)], 8, JOINT, cap0=False, cap1=True), T(*a0) @ align_y((sx_ * 0.45, 0.8, -0.1)))
    return m


def build_hull(lod=1.0, glow=True):
    m = MB()
    m.merge(hull_shell(lod, glow))
    m.merge(hull_core(lod))
    for k in 'ABC':
        m.merge(hip_pod(k, lod))
    m.merge(keel(lod))
    m.merge(hull_details(lod, glow))
    return m


def build_eye(lod=1.0, glow=True):
    """origin at lens centre, looks along +Z."""
    n = max(10, int(24 * lod))
    m = MB()
    # gimbal ball behind
    m.merge(sphere(0.8, max(8, int(16 * lod)), JOINT, rings=max(4, int(7 * lod))), T(0, 0, -0.55))
    # barrel with ribbed sleeve and bezel
    prof = [(0.62, -0.75)] + ribbed_profile(-0.62, -0.2, 0.74, 3, 0.05) + [(0.8, -0.12), (0.88, 0.05), (0.9, 0.2), (0.84, 0.27), (0.72, 0.27)]
    m.merge(lathe(prof, n, HULL, cap0=False, cap1=False), RX)
    m.merge(lathe([(0.72, 0.27), (0.69, 0.16)], n, DARK, cap0=False, cap1=False), RX)
    m.merge(lathe([(0.69, 0.16), (0.52, 0.13)], n, CYAN if glow else DARK, cap0=False, cap1=False), RX)
    # iris steps + emissive pupil
    m.merge(lathe([(0.52, 0.13), (0.52, 0.19), (0.46, 0.19), (0.42, 0.02)], n, JOINT, cap0=False, cap1=False), RX)
    m.merge(lathe([(0.42, 0.02), (0.3, 0.03), (0.2, 0.0)], n, DARK, cap0=False, cap1=False), RX)
    m.merge(lathe([(0.2, 0.0), (0.12, 0.05), (0.04, 0.06)], n, CYAN if glow else DARK, cap0=False, cap1=True), RX)
    # glass dome
    m.merge(lathe([(0.46, 0.19), (0.4, 0.3), (0.28, 0.37), (0.14, 0.41), (0.04, 0.42)], n, GLASS, cap0=False, cap1=True), RX)
    # three eyelid petals hugging the barrel
    for j in range(3):
        a0 = 2 * math.pi * j / 3 + math.pi / 6
        rings = []
        for z, r0, r1, half in ((-0.5, 0.86, 0.9, 0.62), (0.0, 0.93, 1.0, 0.55), (0.3, 0.92, 0.99, 0.4), (0.52, 0.8, 0.84, 0.16)):
            ring = []
            for rr in (r1, r0):
                for s in ((-1, -0.5, 0, 0.5, 1) if rr == r1 else (1, 0.5, 0, -0.5, -1)):
                    a = a0 + s * half
                    ring.append((rr * math.cos(a), rr * math.sin(a), z))
            rings.append(ring)
        m.merge(loft(rings, HULL, cap0=True, cap1=True))
    return m


def build_emitter(lod=1.0, glow=True):
    """heat-ray projector: origin at pivot, barrel along +Z, tip at z=2.5."""
    n = max(6, int(12 * lod))
    m = MB()
    m.merge(sphere(0.34, n, JOINT, rings=5))
    prof = [(0.26, 0.1)] + ribbed_profile(0.2, 0.55, 0.22, 3, 0.05) + [(0.3, 0.6)]
    m.merge(lathe(prof, n, JOINT, cap0=False, cap1=False), RX)
    # shroud with stepped plates
    prof = [(0.3, 0.6), (0.36, 0.7), (0.37, 1.0), (0.33, 1.12), (0.29, 1.12), (0.3, 1.35), (0.26, 1.55), (0.2, 1.6), (0.12, 1.62)]
    m.merge(lathe(prof, n, HULL, cap0=False, cap1=True), RX)
    # cooling fins
    nf = max(4, int(8 * lod))
    for j in range(nf):
        a = 2 * math.pi * j / nf
        m.merge(box(0.03, 0.2, 0.34, DARK), T(0.4 * math.cos(a), 0.4 * math.sin(a), 0.86) @ R('z', a - math.pi / 2))
    # three tines converging on the focus, emissive core between
    for j in range(3):
        a = 2 * math.pi * j / 3 + math.pi / 2
        d = np.array((math.cos(a), math.sin(a), 0))
        path = [d * 0.3 + (0, 0, 1.2), d * 0.33 + (0, 0, 1.6), d * 0.25 + (0, 0, 2.05), d * 0.1 + (0, 0, 2.5)]
        m.merge(sweep(path, [0.09, 0.08, 0.06, 0.02], [0.07, 0.06, 0.045, 0.015], 6, HULL, up=tuple(d), e=3))
    m.merge(cyl(0.06, 0.72, 6, CYAN if glow else DARK, 1.62).xf(RX))
    m.merge(lathe([(0.1, 2.3), (0.13, 2.34), (0.1, 2.4), (0.04, 2.42)], 8, DARK, cap0=True, cap1=True), RX)
    m.merge(torus(0.27, 0.035, n, 4, JOINT), T(0, 0, 1.95) @ RX)
    return m


def _beam(st, n, mat, e=2.6, mats=None, cap0=True, cap1=True):
    """loft superellipse sections; st = [(y, half_x, half_z, z_off)]."""
    rings = [[(p[0], y, p[2] + zo) for p in superellipse(a, b, n, e)] for y, a, b, zo in st]
    return loft(rings, mat, cap0, cap1, True, mats)


def build_leg_upper(lod=1.0, glow=True):
    """+Y from hip ball (y=0) to knee hinge (y=11, axis X)."""
    n = max(6, int(10 * lod))
    m = MB()
    m.merge(sphere(0.44, max(8, int(12 * lod)), JOINT, rings=6))
    m.merge(torus(0.45, 0.05, max(8, int(12 * lod)), 4, DARK), T(0, 0.12, 0))
    m.merge(lathe([(0.3, 0.25)] + ribbed_profile(0.38, 1.05, 0.3, max(2, int(4 * lod)), 0.07, 0.27) + [(0.33, 1.12)], n, JOINT, cap0=False, cap1=False))
    # femur: three overlapping plates, thick at the hip, wasp-waisted, flaring to the knee
    KA = [(1.0, 0.36), (2.2, 0.33), (5.5, 0.21), (8.6, 0.24), (10.0, 0.3)]
    KBz = [(1.0, 0.42), (2.4, 0.42), (5.5, 0.25), (8.6, 0.3), (10.0, 0.38)]
    seams = [1.0, 3.6, 7.2, 10.0]
    for k in range(3):
        y0, y1 = seams[k], seams[k + 1]
        st = []
        nr = max(3, int(6 * lod))
        for i in range(nr + 1):
            t = i / nr; y = lerp(y0, y1 + (0.12 if k < 2 else 0), t)
            d = 0.035 * (1 - t) if k else 0.0
            st.append((y, cr(y, KA) + d, cr(y, KBz) + d, 0.03 * math.sin(y * 0.5)))
        m.merge(_beam(st, n, HULL))
    if glow:  # slim light slit down the front of the first plate
        m.merge(box(0.05, 1.5, 0.03, CYAN), T(0, 2.35, cr(2.35, KBz) + 0.012))
    # hydraulic ram on the back
    zb = -0.62
    m.merge(cyl_between((0, 1.5, zb), (0, 4.4, zb + 0.08), 0.12, 8, DARK))
    m.merge(cyl_between((0, 4.4, zb + 0.08), (0, 7.3, zb + 0.22), 0.06, 6, BARE))
    m.merge(torus(0.12, 0.035, 8, 4, JOINT), T(0, 4.4, zb + 0.08))
    for y, z in ((1.5, zb), (7.3, zb + 0.22)):
        m.merge(box(0.22, 0.3, 0.42, JOINT, 0.04), T(0, y, z + 0.2))
        m.merge(cyl_between((-0.15, y, z), (0.15, y, z), 0.09, 6, DARK))
    # cable pair along the front, clamped
    for sx_ in (1, -1):
        path = [(sx_ * 0.16, y, cr(y, KBz) * 0.86 + 0.05 + (0.05 if 4 < y < 9 else 0)) for y in (1.05, 2.0, 3.4, 4.6, 6.0, 7.4, 8.8, 9.9)]
        m.merge(tube(path, 0.05, 5, DARK))
    for y in (3.3, 6.1, 8.9):
        m.merge(box(0.52, 0.12, 0.14, JOINT, 0.02), T(0, y, cr(y, KBz) * 0.9 + 0.06))
    # knee clevis: two cheeks with bosses around the hinge axis
    for sx_ in (1, -1):
        prof = [(-0.3, 9.7), (0.3, 9.7), (0.42, 10.7), (0.4, 11.2), (0.2, 11.42), (-0.2, 11.42), (-0.4, 11.2), (-0.42, 10.7)]
        m.merge(extrude_poly(prof, 0.13, HULL, 0.03), T(sx_ * 0.33, 0, 0))
        m.merge(cyl_between((sx_ * 0.38, 11, 0), (sx_ * 0.47, 11, 0), 0.3, 10, JOINT, r1=0.24))
        m.merge(cyl_between((sx_ * 0.46, 11, 0), (sx_ * 0.5, 11, 0), 0.12, 6, BARE))
    m.merge(_beam([(9.9, 0.3, 0.36, 0), (10.25, 0.4, 0.3, 0), (10.4, 0.4, 0.2, 0)], n, JOINT))
    return m


def build_leg_lower(lod=1.0, glow=True):
    """+Y from knee hinge (y=0) to ankle ball (y=13)."""
    n = max(6, int(10 * lod))
    m = MB()
    # hinge knuckle (axis X) with ribs
    kn = lathe([(0.2, -0.26), (0.34, -0.26), (0.34, -0.2), (0.38, -0.17), (0.38, -0.1), (0.33, -0.07), (0.33, 0.07),
                (0.38, 0.1), (0.38, 0.17), (0.34, 0.2), (0.34, 0.26), (0.2, 0.26)], max(8, int(14 * lod)), JOINT)
    m.merge(kn, R('z', math.pi / 2))
    # tibia: blade-like, with a knee spur behind and a long taper
    KA = [(0.2, 0.2), (1.2, 0.2), (6.0, 0.14), (12.3, 0.085)]
    KBz = [(0.2, 0.26), (1.0, 0.36), (2.5, 0.3), (6.0, 0.2), (12.3, 0.11)]
    seams = [0.15, 4.2, 8.4, 12.35]
    for k in range(3):
        y0, y1 = seams[k], seams[k + 1]
        st = []; nr = max(3, int(6 * lod))
        for i in range(nr + 1):
            t = i / nr; y = lerp(y0, y1 + (0.1 if k < 2 else 0), t)
            d = 0.028 * (1 - t) if k else 0.0
            st.append((y, cr(y, KA) + d, cr(y, KBz) + d, -0.06 * smooth(1 - y / 3.0)))
        m.merge(_beam(st, n, HULL, e=2.2))
    # knee spur (insect-like heel behind the hinge)
    m.merge(sweep([(0, 0.9, -0.3), (0, 0.3, -0.5), (0, -0.35, -0.62), (0, -0.95, -0.6)], [0.2, 0.17, 0.1, 0.02], [0.13, 0.11, 0.07, 0.015], 6, HULL, up=(0, 0, -1)))
    if glow:
        for sx_ in (1, -1):
            m.merge(box(0.025, 1.7, 0.06, CYAN), T(sx_ * (cr(2.2, KA) + 0.004), 2.2, 0.02))
    # tendon rod
    m.merge(cyl_between((0, 0.7, 0.42), (0, 4.6, 0.3), 0.045, 5, BARE))
    m.merge(box(0.16, 0.2, 0.3, JOINT, 0.03), T(0, 0.75, 0.33))
    m.merge(box(0.14, 0.18, 0.2, JOINT, 0.03), T(0, 4.6, 0.24))
    # ankle boot + ball
    m.merge(lathe([(0.1, 12.3)] + ribbed_profile(12.38, 12.8, 0.13, max(2, int(3 * lod)), 0.04, 0.15) + [(0.12, 12.86)], 8, JOINT, cap0=False, cap1=False))
    m.merge(sphere(0.22, 8, JOINT, rings=5), T(0, 13, 0))
    return m


def build_foot(lod=1.0):
    """origin on the ground; ankle joint centre at y=0.9; three splayed toes."""
    n = max(8, int(14 * lod))
    m = MB()
    m.merge(lathe([(0.22, 0.3), (0.5, 0.4), (0.56, 0.55), (0.5, 0.66), (0.42, 0.7), (0.46, 0.86), (0.42, 1.02), (0.34, 1.08)], n, HULL, cap0=True, cap1=False))
    m.merge(lathe([(0.34, 1.08), (0.28, 1.0), (0.1, 0.92)], n, DARK, cap0=False, cap1=True))
    m.merge(torus(0.47, 0.045, n, 4, JOINT), T(0, 0.78, 0))
    m.merge(lathe([(0.24, 0.0), (0.27, 0.1), (0.18, 0.17), (0.2, 0.34)], 8, JOINT, cap0=True, cap1=True))
    for j in range(3):
        a = 2 * math.pi * j / 3
        t = MB()
        # proximal armoured segment: hub -> knuckle
        t.merge(sweep([(0, 0.5, 0.38), (0, 0.66, 0.62), (0, 0.68, 0.86)], [0.15, 0.16, 0.14], [0.2, 0.2, 0.17], 8, HULL, up=(0, 1, 0), e=3))
        t.merge(cyl_between((-0.24, 0.64, 0.9), (0.24, 0.64, 0.9), 0.17, 8, JOINT))
        t.merge(cyl_between((-0.27, 0.64, 0.9), (0.27, 0.64, 0.9), 0.08, 6, BARE))
        # distal claw: broad blade arching down to a spade tip on the ground
        t.merge(sweep([(0, 0.66, 0.9), (0, 0.58, 1.08), (0, 0.32, 1.2), (0, 0.1, 1.2), (0, 0.0, 1.12)],
                      [0.13, 0.15, 0.13, 0.09, 0.03], [0.15, 0.2, 0.22, 0.2, 0.1], 8, HULL, up=(0, 0.6, 1), e=3))
        t.merge(box(0.36, 0.06, 0.3, JOINT, 0.02), T(0, 0.03, 1.08))
        # knuckle guard plate and ram
        t.merge(sweep([(0, 0.82, 0.62), (0, 0.9, 0.9), (0, 0.76, 1.1)], [0.03, 0.035, 0.02], [0.17, 0.2, 0.12], 6, HULL, up=(0, 1, 0.2), e=3))
        for sx_ in (1, -1):
            t.merge(cyl_between((sx_ * 0.13, 0.36, 0.42), (sx_ * 0.13, 0.34, 1.02), 0.04, 5, BARE))
            t.merge(cyl_between((sx_ * 0.13, 0.36, 0.42), (sx_ * 0.13, 0.35, 0.75), 0.06, 6, DARK))
        m.merge(t, R('y', a))
    return m


def build_tentacle_seg():
    """1 m ribbed segment along +Y, r ~0.16, <=150 tris."""
    prof = [(0.12, 0.0), (0.165, 0.06), (0.165, 0.2), (0.125, 0.27), (0.125, 0.4), (0.165, 0.47), (0.165, 0.6),
            (0.125, 0.67), (0.125, 0.8), (0.16, 0.87), (0.12, 1.0)]
    mats = [JOINT, HULL, JOINT, JOINT, JOINT, HULL, JOINT, JOINT, JOINT, HULL]
    return lathe(prof, 6, HULL, cap0=True, cap1=True, mats=mats)


def build_tentacle_claw():
    """1.2 m three-finger gripper along +Y."""
    m = MB()
    m.merge(lathe([(0.12, 0.0), (0.17, 0.05), (0.18, 0.2), (0.13, 0.28)], 8, JOINT, cap0=True, cap1=True))
    m.merge(sphere(0.12, 6, CYAN, rings=3), T(0, 0.34, 0))
    for j in range(3):
        a = 2 * math.pi * j / 3
        f = MB()
        f.merge(sweep([(0, 0.18, 0.12), (0, 0.45, 0.26), (0, 0.7, 0.28)], [0.05, 0.06, 0.05], [0.07, 0.075, 0.06], 6, HULL, up=(0, 0, 1)))
        f.merge(cyl_between((-0.08, 0.7, 0.28), (0.08, 0.7, 0.28), 0.065, 6, JOINT))
        f.merge(sweep([(0, 0.7, 0.28), (0, 0.95, 0.2), (0, 1.12, 0.08), (0, 1.2, 0.015)], [0.045, 0.04, 0.03, 0.008], [0.055, 0.05, 0.035, 0.01], 5, HULL, up=(0, 0, 1)))
        m.merge(f, R('y', a))
    return m

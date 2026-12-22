"""HARROW alien props -> drone.glb, harvest_pod.glb, bloom_a/b/c.glb, tripod_wreck.glb
python3 actors_props.py [--preview] [drone|pod|bloom|wreck ...]
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy
import actors_common as C
from actors_common import MB, T, R, S, box, lathe, loft, cyl_between, sweep, tube, torus, sphere, cr, bezier, ribbed_profile, align_y
import actors_tripod_parts as P

HULL, JOINT, DARK, CYAN, GLASS, BARE, CRY = 'alien_hull', 'alien_joint', 'metal_dark', 'emit_cyan', 'glass', 'metal_bare', 'bloom_crystal'
RX = R('x', math.pi / 2)


# ------------------------------------------------------------------ Lantern scout drone
def drone():
    C.reset_scene()
    b = MB()
    # ribbed core
    b.merge(lathe([(0.02, -0.34), (0.12, -0.32)] + ribbed_profile(-0.28, -0.02, 0.2, 4, 0.025, 0.26) + [(0.27, 0.02), (0.25, 0.12), (0.2, 0.16)], 14, JOINT, True, True), RX)
    # hooded carapace over the top: open shell with rolled brow
    rows = []
    TH = math.radians(115)
    for u, d in ((0, 0), (0.12, 0), (0.3, 0), (0.5, 0), (0.7, 0), (0.86, 0), (1.0, 0.012), (1.0, -0.03), (0.86, -0.05)):
        z = -0.5 + 0.78 * u
        w = cr(u, [(0, 0.03), (0.15, 0.2), (0.45, 0.33), (0.8, 0.34), (1, 0.3)]) + d
        h = cr(u, [(0, 0.04), (0.2, 0.2), (0.55, 0.3), (1, 0.27)]) + d
        rk = cr(u, [(0, 0), (0.6, 0.02), (1, 0.16)])
        row = []
        for i in range(15):
            th = -TH + 2 * TH * i / 14
            s, c = math.sin(th), math.cos(th)
            row.append((w * math.copysign(abs(s) ** 0.8, s), 0.04 + (h if c > 0 else h * 0.7) * math.copysign(abs(c) ** 0.8, c), z + rk * (0.5 + 0.5 * c) ** 1.5))
        rows.append(row)
    sh = loft(rows, HULL, False, False, closed=False).flip()
    # close the underside of the shell with a liner so no back faces show
    inner = [[(x * 0.9, y * 0.9 - 0.01, z) for x, y, z in r] for r in rows[:7]]
    sh.merge(loft(inner, DARK, False, False, closed=False))
    for k in (0, 14):
        strip = [[rows[r][k], inner[r][k]] for r in range(7)]
        m = loft(strip, DARK, False, False, closed=False)
        sh.merge(m if k == 0 else m.flip())
    b.merge(sh)
    # cyan gill slits on the flanks
    for sx in (1, -1):
        for i in range(3):
            b.merge(box(0.012, 0.035, 0.11, CYAN, 0, (sx * 0.262, 0.0 - i * 0.0, -0.2 + i * 0.13)), R('z', 0.0))
    # three trailing tendril fins
    for j in range(3):
        a = math.pi / 2 + 2 * math.pi * j / 3 + math.pi
        d = np.array((math.cos(a), math.sin(a), 0))
        p0 = d * 0.12 + (0, 0, -0.3); p1 = d * 0.3 + (0, -0.02, -0.5); p2 = d * 0.34 + (0, -0.12, -0.72); p3 = d * 0.2 + (0, -0.3, -0.9)
        path = bezier(tuple(p0), tuple(p1), tuple(p2), tuple(p3), 8)
        rad = [0.05, 0.045, 0.04, 0.034, 0.028, 0.022, 0.016, 0.01, 0.003]
        b.merge(sweep(path, rad, [r * 0.8 for r in rad], 6, JOINT, up=tuple(d)))
        for k in (2, 4, 6):
            b.merge(torus(rad[k] * 1.25, 0.008, 6, 4, HULL), T(*path[k]) @ align_y(np.array(path[k + 1]) - np.array(path[k - 1])))
        # blade fin along the outer edge
        fin = [[tuple(np.array(path[k]) + d * rad[k] * 0.6), tuple(np.array(path[k]) + d * (rad[k] + 0.1 * math.sin(math.pi * k / 8) + 0.004) + (0, 0, -0.03))] for k in range(9)]
        thick = np.cross(d, (0, 0, 1.0)) * 0.006
        rings = [[tuple(np.array(a_) - thick), tuple(np.array(b_) - thick * 0.2), tuple(np.array(b_) + thick * 0.2), tuple(np.array(a_) + thick)] for a_, b_ in fin]
        b.merge(loft(rings, HULL, True, True))
    body = b.to_object('Body')
    e = MB()
    e.merge(lathe([(0.17, -0.1), (0.2, -0.02), (0.2, 0.04), (0.17, 0.07), (0.155, 0.07)], 14, HULL, True, False), RX)
    e.merge(lathe([(0.155, 0.07), (0.15, 0.045), (0.11, 0.04)], 14, CYAN, False, False), RX)
    e.merge(lathe([(0.11, 0.04), (0.105, 0.055), (0.09, 0.02), (0.04, 0.01)], 14, DARK, False, True), RX)
    e.merge(lathe([(0.105, 0.055), (0.08, 0.085), (0.04, 0.1), (0.01, 0.103)], 14, GLASS, False, True), RX)
    eye = e.to_object('Eye', parent=body, loc=(0, 0.0, 0.18))
    C.finish([body, eye], ao_dist=0.35)
    tris = C.scene_stats()[0]
    assert tris <= 3000, tris
    C.export_and_register('drone.glb', {'eye': [0, 0, 0.18], 'colliders': [{'c': [0, 0, -0.15], 'h': [0.36, 0.34, 0.6], 'yaw': 0}]})
    return ((30, 10), (-100, 5), (160, 25), (20, -30))


# ------------------------------------------------------------------ harvest pod
def pod():
    C.reset_scene()
    m = MB()
    prof = [(0.05, 0.25), (0.35, 0.33), (0.58, 0.6), (0.68, 1.0), (0.66, 1.4), (0.52, 1.85), (0.3, 2.15), (0.08, 2.28)]
    m.merge(lathe(prof, 12, CRY, True, True))
    # base cradle + three claw feet
    m.merge(lathe([(0.3, 0.0), (0.5, 0.04), (0.55, 0.2), (0.46, 0.38), (0.36, 0.42), (0.3, 0.36)], 12, HULL, True, True))
    m.merge(lathe([(0.56, 0.2), (0.6, 0.23), (0.56, 0.27)], 12, CYAN, False, False))
    for j in range(3):
        a = 2 * math.pi * j / 3 + 0.4
        d = np.array((math.sin(a), 0, math.cos(a)))
        m.merge(sweep([tuple(d * 0.45 + (0, 0.25, 0)), tuple(d * 0.72 + (0, 0.3, 0)), tuple(d * 0.86 + (0, 0.12, 0)), tuple(d * 0.88 + (0, 0.0, 0))],
                      [0.09, 0.08, 0.06, 0.03], [0.1, 0.09, 0.07, 0.04], 6, JOINT, up=(0, 1, 0)))
    # crown with emitter node
    m.merge(lathe([(0.34, 2.08), (0.4, 2.16), (0.3, 2.34), (0.12, 2.44), (0.03, 2.5)], 12, HULL, True, True))
    m.merge(lathe([(0.405, 2.13), (0.43, 2.16), (0.4, 2.19)], 12, CYAN, False, False))
    # ribs: six armoured staves hugging the shell, alternate ones split by a cyan seam
    for j in range(6):
        a = 2 * math.pi * j / 6
        d = np.array((math.sin(a), 0, math.cos(a)))
        pts = [(cr(y, [(p[1], p[0]) for p in prof]), y) for y in (0.36, 0.6, 0.9, 1.2, 1.5, 1.8, 2.05, 2.16)]
        path = [tuple(d * (r + 0.035) + (0, y, 0)) for r, y in pts]
        wd = [0.1, 0.13, 0.15, 0.15, 0.14, 0.12, 0.1, 0.08]
        m.merge(sweep(path, 0.05, wd, 6, HULL, up=tuple(d), e=3))
        if j % 2 == 0:
            path2 = [tuple(d * (r + 0.088) + (0, y, 0)) for r, y in pts[1:-1]]
            m.merge(sweep(path2, 0.008, 0.018, 4, CYAN, up=tuple(d), e=4))
    # two ribbed hoops
    for y in (0.75, 1.62):
        r = cr(y, [(p[1], p[0]) for p in prof]) + 0.05
        m.merge(torus(r, 0.04, 14, 5, JOINT), T(0, y, 0))
    ob = m.to_object('HarvestPod')
    C.finish([ob], ao_dist=0.5, floor=0.0)
    assert C.scene_stats()[0] <= 2000, C.scene_stats()[0]
    C.export_and_register('harvest_pod.glb', {'colliders': [{'c': [0, 1.25, 0], 'h': [0.75, 1.25, 0.75], 'yaw': 0}]})
    return ((30, 8), (150, 20), (-80, 3))


# ------------------------------------------------------------------ Bloom crystal lattice
def crystal(base, tip, r, n=5, mat=CRY, tw=0.0):
    base = np.asarray(base, float); tip = np.asarray(tip, float)
    d = tip - base; L = np.linalg.norm(d)
    prof = [(r * 0.75, 0.0), (r, L * 0.18), (r * 0.82, L * 0.78), (0.004, L)]
    m = lathe(prof, n, mat, True, True, phase=tw)
    return m.xf(T(*base) @ align_y(d))


def bloom(seed, kind):
    C.reset_scene()
    rng = random.Random(seed)
    m = MB()
    spires = []
    if kind == 'a':     # tall spire cluster
        specs = [((0, 0, 0), (0.25, 3.9, 0.15), 0.3)] + [((rng.uniform(-0.6, 0.6), 0, rng.uniform(-0.6, 0.6)), None, rng.uniform(0.1, 0.22)) for _ in range(6)]
    elif kind == 'b':   # low wide carpet
        specs = [((rng.uniform(-1.3, 1.3), 0, rng.uniform(-1.0, 1.0)), None, rng.uniform(0.08, 0.2)) for _ in range(8)]
    else:               # leaning arch
        specs = [((-0.7, 0, 0), (0.9, 2.6, 0.2), 0.26), ((0.9, 0, -0.3), (0.1, 2.0, 0.1), 0.2)] + \
                [((rng.uniform(-1.1, 1.2), 0, rng.uniform(-0.7, 0.7)), None, rng.uniform(0.08, 0.17)) for _ in range(6)]
    for base, tip, r in specs:
        base = np.array(base, float)
        if tip is None:
            hgt = {'a': rng.uniform(1.0, 2.6), 'b': rng.uniform(0.5, 1.5), 'c': rng.uniform(0.7, 1.7)}[kind] * (0.6 + r * 3)
            lean = np.array((base[0] * 0.5 + rng.uniform(-0.3, 0.3), 0, base[2] * 0.5 + rng.uniform(-0.3, 0.3)))
            tip = base + lean * (hgt / 2.0) + (0, hgt, 0)
        tip = np.array(tip, float)
        base = base - (tip - base) / np.linalg.norm(tip - base) * 0.12
        m.merge(crystal(base, tip, r, 5, CRY, rng.random()))
        spires.append((base, tip, r))
        # glowing core shard inside, poking out of the tip
        m.merge(crystal(base + (tip - base) * 0.25, base + (tip - base) * 1.04, r * 0.3, 3, CYAN, rng.random()))
        # side branches
        for k in range(rng.randint(1, 2) if r > 0.12 else rng.randint(0, 1)):
            t = rng.uniform(0.25, 0.7); p = base + (tip - base) * t
            dirn = np.array((rng.uniform(-1, 1), rng.uniform(0.3, 1.0), rng.uniform(-1, 1))); dirn /= np.linalg.norm(dirn)
            ln = np.linalg.norm(tip - base) * rng.uniform(0.18, 0.4)
            m.merge(crystal(p, p + dirn * ln, r * rng.uniform(0.3, 0.5), 3, CRY, rng.random()))
    # lattice struts between neighbouring spires
    cnt = 0
    for i in range(len(spires)):
        for j in range(i + 1, len(spires)):
            if cnt >= 4: break
            bi, ti, ri = spires[i]; bj, tj, rj = spires[j]
            pi = bi + (ti - bi) * rng.uniform(0.3, 0.6); pj = bj + (tj - bj) * rng.uniform(0.3, 0.6)
            if 0.3 < np.linalg.norm(pi - pj) < 1.3:
                mid = (pi + pj) / 2
                m.merge(crystal(pi, mid + (0, 0.02, 0), 0.035, 3, CYAN if cnt % 2 else CRY))
                m.merge(crystal(pj, mid - (0, 0.02, 0), 0.035, 3, CYAN if cnt % 2 else CRY))
                cnt += 1
    # crusted root mound
    for _ in range(4):
        p = np.array((rng.uniform(-0.9, 0.9), -0.05, rng.uniform(-0.8, 0.8)))
        m.merge(crystal(p, p + (rng.uniform(-0.2, 0.2), rng.uniform(0.15, 0.35), rng.uniform(-0.2, 0.2)), rng.uniform(0.1, 0.2), 4, CRY, rng.random()))
    name = 'bloom_%s.glb' % kind
    ob = m.to_object('Bloom' + kind.upper(), sharp=10)
    C.finish([ob], ao_dist=0.6, floor=0.0, ao_strength=0.8)
    tris, size, _ = C.scene_stats()
    assert tris <= 1200, (kind, tris)
    lo, hi = m.bounds()
    C.export_and_register(name, {'colliders': [{'c': [round(float((lo[0] + hi[0]) / 2), 2), round(float(hi[1] / 2), 2), round(float((lo[2] + hi[2]) / 2), 2)],
                                                'h': [round(float((hi[0] - lo[0]) / 2 * 0.7), 2), round(float(hi[1] / 2), 2), round(float((hi[2] - lo[2]) / 2 * 0.7), 2)], 'yaw': 0}]})
    return ((30, 12), (150, 25), (-90, 5))


# ------------------------------------------------------------------ downed tripod
def dent(mb, centre, radius, depth, toward):
    c = np.asarray(centre, float); t = np.asarray(toward, float); t /= np.linalg.norm(t)
    out = []
    for i, p in enumerate(mb.v):
        p = np.asarray(p); d = np.linalg.norm(p - c)
        if d < radius:
            k = (1 - d / radius) ** 2
            p = p + t * depth * k + 0.25 * depth * k * np.array((math.sin(p[0] * 9 + p[1] * 7), math.sin(p[1] * 11 + p[2] * 5), math.sin(p[2] * 8 + p[0] * 6)))
        out.append(tuple(p))
    mb.v = out
    return mb


def wreck():
    C.reset_scene()
    lod = 0.5
    hull = P.build_hull(lod, glow=False)
    hull.merge(P.build_eye(0.5, glow=False), T(*P.EYE_POS) @ R('x', 0.5) @ R('y', -0.3))
    hull = dent(hull, (2.6, 0.2, 1.2), 2.6, 0.9, (-1, -0.2, -0.1))
    hull = dent(hull, (-1.0, 1.9, -1.5), 1.8, 0.6, (0.2, -1, 0))
    hull = dent(hull, (0.5, -1.5, 2.8), 1.8, 0.5, (0, 0.6, -1))
    Mh = T(0.4, 1.55, 0.0) @ R('z', math.radians(-24)) @ R('x', math.radians(13)) @ R('y', math.radians(20))
    w = MB(); w.merge(hull, Mh)
    def hipw(k):
        return (Mh @ np.array((*P.hip_pos(k), 1.0)))[:3]
    lu = P.build_leg_upper(lod, glow=False); ll = P.build_leg_lower(lod, glow=False); ft = P.build_foot(0.6)
    def place(mb, origin, direction, roll=0.0):
        return mb.xf(T(*origin) @ align_y(direction) @ R('y', roll))
    # leg B: sprawled along the ground, knee jack-knifed upward
    hb = hipw('B'); kb = hb + np.array((6.5, 2.2, -8.4)); kb[1] = 3.4
    d = kb - hb; kb = hb + d / np.linalg.norm(d) * 11
    w.merge(place(lu, hb, kb - hb, 0.4))
    ab = kb + np.array((-9.0, 0, 8.5)); ab[1] = 0.35; dd = ab - kb; ab = kb + dd / np.linalg.norm(dd) * 13
    w.merge(place(ll, kb, ab - kb, 1.0))
    w.merge(ft.xf(T(*(ab + (0.5, -ab[1] + 0.35, -0.6))) @ R('x', 1.3) @ R('y', 0.7)))
    # leg A: snapped - upper leg stub bent over the hull front, lower leg lying apart
    ha = hipw('A'); ka = ha + np.array((-3.0, 1.2, 9.0)); ka[1] = 0.5; d = ka - ha; ka = ha + d / np.linalg.norm(d) * 11; ka[1] = max(ka[1], 0.45)
    w.merge(place(lu, ha, ka - ha, 2.0))
    p0 = ka + np.array((2.2, -0.15, 0.6)); p1 = p0 + np.array((9.0, 0.0, -9.4)); d = p1 - p0
    w.merge(place(ll, p0, d, 0.5).xf(T(0, 0.02, 0)))
    w.merge(ft.xf(T(*(p0 + d / np.linalg.norm(d) * 13.4 + (0, 0.3, 0))) @ R('z', 1.45) @ R('y', 0.3)))
    # leg C: folded under the hull
    hc = hipw('C'); kc = hc + np.array((-7.5, 0, -7.6)); kc[1] = 0.6; d = kc - hc; kc = hc + d / np.linalg.norm(d) * 11; kc[1] = 0.6
    w.merge(place(lu, hc, kc - hc, -0.5))
    ac = kc + np.array((8.8, 0, 9.3)); ac[1] = 0.35; d = ac - kc
    w.merge(place(ll, kc, d, 1.2))
    # ploughed earth around the impact
    rng = random.Random(4)
    for i in range(9):
        a = -0.6 + i * 0.42; r = 3.4 + rng.uniform(-0.4, 0.6)
        c = (0.6 + math.sin(a) * r * 1.0 - 1.2, -0.15, math.cos(a) * r * 1.3 - 0.3)
        w.merge(sphere(1.0, 7, 'rubble', rings=4).xf(T(*c) @ S(rng.uniform(1.0, 1.7), rng.uniform(0.45, 0.8), rng.uniform(1.0, 1.7)) @ R('y', rng.random() * 3)))
    lo, hi = w.bounds()
    cx, cz = (lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2
    w = w.xf(T(-cx, 0, -cz))
    # drop everything below ground slightly under the floor is fine; budget clamp
    if w.tris() > 14800:
        w = w.triangulate().decimate(14700 / w.tris())
    ob = w.to_object('TripodWreck', sharp=40)
    C.finish([ob], ao_dist=2.0, floor=0.0)
    # scorch: darken AO around burn centres
    cols = C.get_vcol(ob)
    burns = [((Mh @ np.array((2.4, 0.5, 1.0, 1)))[:3] - (cx, 0, cz), 3.0), ((Mh @ np.array((-0.5, 2.0, -1.5, 1)))[:3] - (cx, 0, cz), 2.2), (ka - (cx, 0, cz), 1.6)]
    for i, v in enumerate(ob.data.vertices):
        g = np.array((v.co.x, v.co.z, -v.co.y)); k = 1.0
        for c, r in burns:
            d = np.linalg.norm(g - c)
            if d < r: k = min(k, 0.3 + 0.7 * (d / r) ** 1.5)
        k *= 0.92 + 0.08 * math.sin(g[0] * 3.1 + g[2] * 2.3) * math.sin(g[1] * 4.0)
        cols[i, :3] = np.clip(cols[i, :3] * k, 0.12, 1.0)
    C.set_vcol(ob, cols)
    tris = C.scene_stats()[0]
    assert tris <= 15000, tris
    def col(c, h, yaw=0.0):
        return {'c': [round(float(v), 2) for v in c], 'h': [round(float(v), 2) for v in h], 'yaw': round(yaw, 3)}
    off = np.array((cx, 0, cz))
    def seg(a, b, th=0.6):
        a = np.asarray(a) - off; b = np.asarray(b) - off; mid = (a + b) / 2; d = b - a
        L = math.hypot(d[0], d[2]); yaw = math.atan2(d[0], d[2])
        return col((mid[0], max(a[1], b[1]) / 2 + 0.2, mid[2]), (th, max(a[1], b[1]) / 2 + 0.5, L / 2), yaw)
    colliders = [col(np.array((0.4, 2.0, 0.0)) - off, (3.3, 2.3, 4.2), math.radians(20)),
                 seg(hb, kb), seg(kb, ab, 0.45), seg(ha, ka), seg(p0, p1, 0.45), seg(hc, kc), seg(kc, ac, 0.45)]
    C.export_and_register('tripod_wreck.glb', {'colliders': colliders})
    return ((30, 14), (150, 20), (-70, 35), (95, 8))

WRECK_CLOSE = True


BUILD = {'drone': [('drone', drone, ())], 'pod': [('harvest_pod', pod, ())],
         'bloom': [('bloom_a', bloom, (11, 'a')), ('bloom_b', bloom, (23, 'b')), ('bloom_c', bloom, (37, 'c'))],
         'wreck': [('tripod_wreck', wreck, ())]}

if __name__ == '__main__':
    names = [a for a in sys.argv[1:] if not a.startswith('--')] or list(BUILD)
    for n in names:
        for fname, fn, args in BUILD[n]:
            views = fn(*args)
            if '--preview' in sys.argv:
                C.reset_scene(); C.import_glb(os.path.join(C.OUT, fname + '.glb'))
                if n == 'wreck':
                    C.render_views(os.path.join(C.SCRATCH, 'prev_tripod_wreck_close.png'), views=((40, 12), (-140, 15)), samples=24, floor_y=0.0,
                                   human_at=(5, 0, 5), res=(800, 560), cols=2, radius=9.0, bright=1.6)
                    C.reset_scene(); C.import_glb(os.path.join(C.OUT, fname + '.glb'))
                C.render_views(os.path.join(C.SCRATCH, 'prev_%s.png' % fname), views=views, samples=24, floor_y=0.0 if n != 'drone' else -0.9,
                               human_at=(6, 0, 6) if n == 'wreck' else ((1.3, 0, 0.3) if n in ('pod',) else None), res=(640, 520), cols=4 if len(views) == 4 else 3)

"""HARROW survivor -> game/public/models/actors/survivor.glb  (player + rival scavengers)
python3 actors_survivor.py [--preview] [--src /path/to/AnimationLibrary_Godot_Standard.glb]

Rig + animation clips: Quaternius "Universal Animation Library" (CC0), Standard GLB.
The library mannequin is discarded (only its hand topology/weights are reused, decimated, as
gloves); everything else - hooded jacket, cargo trousers, boots, chest rig, pack with bedroll,
respirator and goggles - is generated here around the rest pose and skinned with analytic
weights. Rifle clips, which the library lacks, are authored procedurally (two-bone IK on top
of the library's idle / walk / jog).
"""
import sys, os, math, json, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy, bmesh
from mathutils import Matrix, Vector, Quaternion
import actors_common as C
from actors_common import MB, T, R, S, box, lathe, loft, cyl_between, sweep, tube, torus, sphere, cr, superellipse, extrude_poly

CA, CB, GEAR, SKIN, MGLASS, RUB = 'char_cloth_a', 'char_cloth_b', 'char_gear', 'char_skin', 'char_mask_glass', 'char_rubber'
RX = R('x', math.pi / 2)

DEFAULT_SRC = os.path.join(C.SCRATCH, 'ual1', 'Animation Library[Standard]', 'Godot', 'AnimationLibrary_Godot_Standard.glb')

# canonical clip -> (library clip, loop)
CLIPS = {
    'idle': ('Idle_Loop', True), 'walk': ('Walk_Loop', True), 'run': ('Jog_Fwd_Loop', True),
    'sprint': ('Sprint_Loop', True), 'crouch_idle': ('Crouch_Idle_Loop', True),
    'crouch_walk': ('Crouch_Fwd_Loop', True), 'pistol_idle': ('Pistol_Idle_Loop', True),
    'fire': ('Pistol_Shoot', False), 'hit': ('Hit_Chest', False), 'death': ('Death01', False),
    'roll': ('Roll', False), 'interact': ('Interact', False), 'pickup': ('PickUp_Table', False),
    'search': ('Fixing_Kneeling', True), 'sit': ('Sitting_Idle_Loop', True),
}
# authored: canonical -> (base canonical clip, loop)
AUTHORED = {'rifle_idle': ('idle', True), 'rifle_walk': ('walk', True), 'rifle_run': ('run', True),
            'rifle_crouch_idle': ('crouch_idle', True), 'rifle_crouch_walk': ('crouch_walk', True)}

# weapon grip frame in the REST pose, game space (weapon: origin grip, +Z barrel, +Y up)
ATTACH_POS = (-0.812, 1.410, -0.066)
ATTACH_X, ATTACH_Y, ATTACH_Z = (0, -1, 0), (0, 0, 1), (-1, 0, 0)


def sm(a, b, x):
    if a == b: return 1.0 if x >= b else 0.0
    t = (x - a) / (b - a); t = min(1.0, max(0.0, t)); return t * t * (3 - 2 * t)


def _p(v, e):
    return math.copysign(abs(v) ** (2 / e), v)


# ------------------------------------------------------------------ body sections
TORSO = [  # y, a (half width), b (half depth), zc
    (0.875, 0.198, 0.136, -0.027), (0.893, 0.207, 0.144, -0.026), (0.915, 0.200, 0.139, -0.025), (0.98, 0.194, 0.134, -0.02),
    (1.08, 0.186, 0.128, -0.018), (1.18, 0.194, 0.134, -0.014), (1.28, 0.208, 0.143, -0.010), (1.36, 0.214, 0.142, -0.014),
    (1.42, 0.208, 0.130, -0.02), (1.47, 0.168, 0.116, -0.018), (1.505, 0.118, 0.104, -0.012)]
TE = 2.35


def torso_sec(y):
    return (cr(y, [(s[0], s[1]) for s in TORSO]), cr(y, [(s[0], s[2]) for s in TORSO]), cr(y, [(s[0], s[3]) for s in TORSO]))


def torso_pt(y, t, off=0.0):
    """t = angle from front (+Z) toward +X."""
    a, b, zc = torso_sec(y)
    s, c = math.sin(t), math.cos(t)
    p = np.array((a * _p(s, TE), y, zc + b * _p(c, TE)))
    if off:
        n = np.array((_p(s, TE) / a, 0, _p(c, TE) / b)); n /= np.linalg.norm(n)
        p = p + n * off
    return p


def wr(t, s, amp, seed=0.0):
    """cloth wrinkle multiplier."""
    return 1.0 + amp * (0.5 * math.sin(3 * t + 9 * s + seed) + 0.32 * math.sin(5 * t - 15 * s + 1.3 + seed * 2) + 0.3 * math.sin(21 * s + 2 * t + seed * 3))


def ytube(st, n, mat, e=2.0, amp=0.0, seed=0.0, cap0=True, cap1=True, mats=None):
    """tube along Y. st: (y, a, b, xc, zc)."""
    rings = []
    for y, a, b, xc, zc in st:
        ring = []
        for k in range(n):
            t = 2 * math.pi * k / n
            m = wr(t, y * 6, amp, seed)
            ring.append((xc + a * _p(math.sin(t), e) * m, y, zc + b * _p(math.cos(t), e) * m))
        rings.append(ring)
    return loft(rings, mat, cap0, cap1, True, mats)


def xtube(st, n, mat, e=2.0, amp=0.0, seed=0.0, mats=None):
    """tube along X. st: (x, ry, rz, yc, zc)."""
    rings = []
    for x, ry, rz, yc, zc in st:
        ring = []
        for k in range(n):
            t = 2 * math.pi * k / n
            m = wr(t, x * 7, amp, seed)
            ring.append((x, yc + ry * _p(math.cos(t), e) * m, zc + rz * _p(math.sin(t), e) * m))
        rings.append(ring)
    return loft(rings, mat, True, True, True, mats)


def torso_patch(t0, t1, y0, y1, off, mat, nt=4, ny=3, back=0.035):
    """slab lying on the jacket: outer face at `off`, skirt back into the jacket."""
    m = MB()
    rows = []
    for j in range(ny + 1):
        y = C.lerp(y0, y1, j / ny)
        rows.append([torso_pt(y, C.lerp(t0, t1, i / nt), off) for i in range(nt + 1)])
    w = nt + 1
    for r in rows: m.v.extend(tuple(p) for p in r)
    for j in range(ny):
        for i in range(nt):
            m.f.append(((j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i), mat))
    # skirt
    border = [(0, i) for i in range(w)] + [(j, nt) for j in range(1, ny + 1)] + [(ny, i) for i in range(nt - 1, -1, -1)] + [(j, 0) for j in range(ny - 1, 0, -1)]
    o = len(m.v)
    for (j, i) in border:
        y = C.lerp(y0, y1, j / ny); t = C.lerp(t0, t1, i / nt)
        m.v.append(tuple(torso_pt(y, t, -back)))
    nb = len(border)
    for k in range(nb):
        k2 = (k + 1) % nb
        a = border[k][0] * w + border[k][1]; b = border[k2][0] * w + border[k2][1]
        m.f.append(((a, o + k, o + k2, b), mat))
    c = len(m.v); m.v.append(tuple(np.mean(np.asarray(m.v[o:o + nb]), 0)))   # close the back -> solid
    for k in range(nb):
        m.f.append(((o + k, c, o + (k + 1) % nb), mat))
    return m.fix()


def orient(m, ctr):
    """flip an open shell so that it faces away from ctr."""
    a = np.asarray(m.v, float); c = np.asarray(ctr, float); tot = 0.0
    for f, _ in m.f:
        p = a[list(f)]; n = np.cross(p[1] - p[0], p[2] - p[0])
        tot += float(np.dot(n, p.mean(0) - c))
    if tot < 0: m.flip()
    return m


# ------------------------------------------------------------------ weights
SP = ['DEF-hips', 'DEF-spine.001', 'DEF-spine.002', 'DEF-spine.003']


def w_spine(y):
    t1, t2, t3 = sm(0.99, 1.10, y), sm(1.12, 1.23, y), sm(1.26, 1.37, y)
    return {SP[0]: 1 - t1, SP[1]: t1 * (1 - t2), SP[2]: t2 * (1 - t3), SP[3]: t3}


def w_scale(w, k):
    return {b: v * k for b, v in w.items()}


def w_add(w, b, v):
    w[b] = w.get(b, 0.0) + v; return w


def w_torso(p):
    x, y, z = p; sd = 'L' if x >= 0 else 'R'
    w = w_spine(y)
    ws = sm(0.09, 0.2, abs(x)) * sm(1.33, 1.43, y) * 0.5
    wn = sm(1.47, 1.53, y) * 0.5
    wt = (1 - sm(0.90, 1.03, y)) * sm(0.03, 0.11, abs(x)) * (0.22 + 0.38 * sm(-0.06, 0.08, z))
    w = w_scale(w, 1 - ws - wn - wt)
    w_add(w, 'DEF-shoulder.' + sd, ws); w_add(w, 'DEF-neck', wn); w_add(w, 'DEF-thigh.' + sd, wt)
    return w


def w_pelvis(p):
    x, y, z = p; sd = 'L' if x >= 0 else 'R'
    w = w_spine(y)
    wt = (1 - sm(0.80, 0.94, y)) * sm(0.015, 0.075, abs(x)) * 0.85
    w = w_scale(w, 1 - wt); w_add(w, 'DEF-thigh.' + sd, wt)
    return w


def w_leg(sd):
    def f(p):
        x, y, z = p
        w_shin = 1 - sm(0.485, 0.58, y)
        w_foot = 1 - sm(0.075, 0.17, y)
        w_hip = sm(0.83, 0.96, y) * 0.6
        w = {'DEF-thigh.' + sd: (1 - w_shin) * (1 - w_hip), 'DEF-hips': (1 - w_shin) * w_hip,
             'DEF-shin.' + sd: w_shin * (1 - w_foot), 'DEF-foot.' + sd: w_shin * w_foot}
        return w
    return f


def w_boot(sd):
    def f(p):
        x, y, z = p
        w_foot = 1 - sm(0.085, 0.19, y)
        w_toe = sm(0.10, 0.155, z) * (1 - sm(0.07, 0.12, y))
        return {'DEF-shin.' + sd: 1 - w_foot, 'DEF-foot.' + sd: w_foot * (1 - w_toe), 'DEF-toe.' + sd: w_foot * w_toe}
    return f


def w_arm(sd):
    def f(p):
        x, y, z = p; u = abs(x)
        w_fore = sm(0.42, 0.51, u)
        w_hand = sm(0.72, 0.775, u)
        w_tor = 1 - sm(0.125, 0.255, u)
        sh = 0.45 + 0.3 * sm(1.40, 1.47, y)
        w = {'DEF-upper_arm.' + sd: (1 - w_fore) * (1 - w_tor), 'DEF-shoulder.' + sd: w_tor * sh, 'DEF-spine.003': w_tor * (1 - sh),
             'DEF-forearm.' + sd: w_fore * (1 - w_hand), 'DEF-hand.' + sd: w_fore * w_hand}
        return w
    return f


def w_cowl(p):
    x, y, z = p
    wh = sm(1.545, 1.6, y); wn = sm(1.47, 1.53, y) * (1 - wh)
    return {'DEF-head': wh, 'DEF-neck': wn, 'DEF-spine.003': 1 - wh - wn}


def rigid(b):
    return lambda p: {b: 1.0}


# ------------------------------------------------------------------ geometry parts -> list of (name, MB, weight fn)
def build_parts():
    P = []
    # ---- jacket body
    rings = []; n = 22
    ys = [0.872, 0.881, 0.893, 0.905, 0.925, 0.955, 0.99, 1.03, 1.075, 1.12, 1.17, 1.22, 1.27, 1.32, 1.365, 1.405, 1.44, 1.47, 1.495, 1.51]
    for y in ys:
        ring = []
        for k in range(n):
            t = 2 * math.pi * k / n
            amp = 0.012 * (0.4 + 0.6 * sm(1.25, 1.0, y)) * (1 - sm(1.4, 1.5, y))
            m = wr(t, y * 6, amp, 0.7)
            fold = 0.004 * math.sin((y - 1.0) * 70) * sm(1.2, 1.1, y) * sm(0.93, 1.0, y)
            p = torso_pt(y, t); a, b, zc = torso_sec(y)
            ring.append((p[0] * m + fold * math.sin(t), y, zc + (p[2] - zc) * m + fold * math.cos(t)))
        rings.append(ring)
    jacket = loft(rings, CA, True, True)
    # zip placket, hem pocket flaps, collar roll
    jacket.merge(sweep([tuple(torso_pt(y, 0.0, 0.004)) for y in (0.88, 0.95, 1.05, 1.15, 1.25, 1.35, 1.43, 1.49)], 0.008, 0.02, 4, CA, up=(0, 0, 1), e=4))
    for sx in (1, -1):
        jacket.merge(torso_patch(sx * 0.42, sx * 1.05, 0.935, 0.985, 0.011, CA, 3, 1, 0.02))
        jacket.merge(torso_patch(sx * 0.3, sx * 0.95, 1.335, 1.385, 0.009, CA, 3, 1, 0.02))
    P.append(('jacket', jacket, w_torso))
    # collar / hood drape around the neck
    cowl = ytube([(1.45, 0.165, 0.125, 0, -0.018), (1.5, 0.15, 0.128, 0, -0.012), (1.54, 0.125, 0.122, 0, -0.008), (1.575, 0.108, 0.118, 0, -0.006),
                  (1.61, 0.1, 0.11, 0, -0.005)], 16, CA, 2.2, 0.02, 2.0)
    P.append(('cowl', cowl, w_cowl))

    # ---- sleeves
    for sd, sx in (('L', 1), ('R', -1)):
        st = [(0.09, 0.098, 0.088, 1.395, -0.04), (0.16, 0.094, 0.085, 1.408, -0.045), (0.205, 0.083, 0.08, 1.424, -0.056), (0.25, 0.074, 0.074, 1.432, -0.063),
              (0.31, 0.068, 0.069, 1.436, -0.066), (0.37, 0.064, 0.066, 1.438, -0.068), (0.415, 0.061, 0.063, 1.439, -0.069),
              (0.444, 0.059, 0.062, 1.44, -0.07), (0.466, 0.061, 0.062, 1.44, -0.07), (0.49, 0.058, 0.06, 1.44, -0.07),
              (0.53, 0.056, 0.058, 1.44, -0.069), (0.59, 0.053, 0.055, 1.44, -0.068), (0.65, 0.049, 0.051, 1.44, -0.067),
              (0.70, 0.046, 0.048, 1.44, -0.066), (0.712, 0.051, 0.053, 1.44, -0.066), (0.738, 0.05, 0.052, 1.44, -0.066), (0.744, 0.04, 0.042, 1.44, -0.066)]
        m = xtube(st, 12, CA, 2.0, 0.035, 1.0 + sx)
        if sx < 0: m = m.mirror_x()
        P.append(('sleeve' + sd, m, w_arm(sd)))
        # glove cuff
        cuff = xtube([(0.728, 0.03, 0.034, 1.44, -0.066), (0.734, 0.046, 0.05, 1.44, -0.066), (0.772, 0.043, 0.048, 1.44, -0.066), (0.778, 0.03, 0.034, 1.44, -0.066)], 10, GEAR)
        if sx < 0: cuff = cuff.mirror_x()
        P.append(('cuff' + sd, cuff, rigid('DEF-hand.' + sd)))

    # ---- trousers
    pel = ytube([(0.765, 0.085, 0.085, 0, -0.02), (0.79, 0.15, 0.118, 0, -0.022), (0.83, 0.19, 0.13, 0, -0.024), (0.89, 0.197, 0.134, 0, -0.024),
                 (0.95, 0.192, 0.13, 0, -0.022), (1.01, 0.182, 0.124, 0, -0.02)], 18, CB, 2.4, 0.01, 3.0)
    P.append(('pelvis', pel, w_pelvis))
    for sd, sx in (('L', 1), ('R', -1)):
        x0 = 0.094
        st = [(0.94, 0.098, 0.108, x0 + 0.004, -0.014), (0.87, 0.102, 0.112, x0 + 0.006, -0.014), (0.80, 0.099, 0.108, x0 + 0.005, -0.012),
              (0.73, 0.093, 0.101, x0 + 0.003, -0.009), (0.66, 0.087, 0.094, x0 + 0.001, -0.006), (0.60, 0.081, 0.087, x0 - 0.001, -0.003),
              (0.565, 0.078, 0.083, x0 - 0.002, -0.001), (0.532, 0.076, 0.081, x0 - 0.003, 0.0), (0.50, 0.073, 0.078, x0 - 0.003, -0.004),
              (0.455, 0.07, 0.077, x0 - 0.004, -0.012), (0.40, 0.068, 0.076, x0 - 0.004, -0.021), (0.34, 0.064, 0.071, x0 - 0.004, -0.028),
              (0.29, 0.062, 0.067, x0 - 0.004, -0.032), (0.262, 0.067, 0.072, x0 - 0.004, -0.034), (0.238, 0.068, 0.073, x0 - 0.004, -0.035),
              (0.222, 0.056, 0.06, x0 - 0.004, -0.035)]
        m = ytube(st[::-1], 12, CB, 2.1, 0.03, 5.0 + sx)
        # cargo pocket + flap on the outer thigh
        m.merge(box(0.03, 0.15, 0.12, CB, 0.008, (x0 + 0.092, 0.68, -0.012)))
        m.merge(box(0.036, 0.045, 0.128, CB, 0.006, (x0 + 0.092, 0.745, -0.012)))
        if sx < 0: m = m.mirror_x()
        P.append(('leg' + sd, m, w_leg(sd)))
        # knee pad (rigid on the shin)
        rows = []
        for y, r, d in ((0.452, 0.06, 0.004), (0.475, 0.072, 0.02), (0.53, 0.076, 0.026), (0.578, 0.072, 0.02), (0.6, 0.06, 0.004)):
            zc_ = 0.0 if y > 0.5 else -0.006
            ts = (-1.0, -0.55, 0, 0.55, 1.0)
            outer = [(x0 - 0.003 + (r + d) * math.sin(t), y, zc_ + (r * 1.06 + d) * math.cos(t)) for t in ts]
            inner = [(x0 - 0.003 + (r - 0.02) * math.sin(t), y, zc_ + (r * 1.06 - 0.02) * math.cos(t)) for t in ts[::-1]]
            rows.append(outer + inner)
        kp = loft(rows, GEAR, True, True)
        if sx < 0: kp = kp.mirror_x()
        P.append(('knee' + sd, kp, rigid('DEF-shin.' + sd)))

        # ---- boots
        bx_ = 0.089
        shaft = ytube([(0.04, 0.043, 0.05, bx_, -0.046), (0.1, 0.047, 0.056, bx_, -0.041), (0.17, 0.05, 0.058, bx_, -0.038), (0.235, 0.054, 0.061, bx_, -0.036),
                       (0.262, 0.058, 0.065, bx_, -0.035), (0.276, 0.057, 0.064, bx_, -0.035), (0.28, 0.045, 0.05, bx_, -0.035)], 12, GEAR, 2.3)
        rings = []
        for z, w, h in ((-0.112, 0.03, 0.07), (-0.095, 0.041, 0.095), (-0.05, 0.047, 0.115), (0.0, 0.049, 0.112), (0.045, 0.051, 0.094), (0.095, 0.053, 0.076),
                        (0.14, 0.052, 0.066), (0.175, 0.046, 0.06), (0.197, 0.037, 0.052), (0.207, 0.022, 0.04)):
            yc = (h + 0.018) / 2; hh = (h - 0.018) / 2
            rings.append([(bx_ + w * _p(math.sin(t), 2.8), yc + hh * _p(math.cos(t), 2.8), z) for t in [2 * math.pi * k / 12 for k in range(12)]])
        vamp = loft(rings, GEAR, True, True)
        # toe cap seam + lace bars
        for i, z in enumerate((0.0, 0.03, 0.06)):
            vamp.merge(box(0.05, 0.008, 0.008, RUB, 0.002, (bx_, 0.112 - i * 0.012, z + 0.012)))
        srings = []
        for z, w in ((-0.124, 0.02), (-0.116, 0.036), (-0.09, 0.046), (-0.04, 0.05), (0.02, 0.05), (0.08, 0.054), (0.13, 0.055), (0.175, 0.05), (0.2, 0.04), (0.214, 0.022)):
            lift = 0.012 * sm(0.15, 0.215, z)
            srings.append([(bx_ - w, lift, z), (bx_ - w - 0.002, 0.014 + lift, z), (bx_ - w + 0.002, 0.03 + lift * 0.6, z), (bx_ + w - 0.002, 0.03 + lift * 0.6, z),
                           (bx_ + w + 0.002, 0.014 + lift, z), (bx_ + w, lift, z)])
        sole = loft(srings, RUB, True, True)
        boot = MB(); boot.merge(shaft); boot.merge(vamp); boot.merge(sole)
        if sx < 0: boot = boot.mirror_x()
        P.append(('boot' + sd, boot, w_boot(sd)))

    # ---- head: balaclava, hood, respirator, goggles (all rigid on the head)
    head = MB()
    hd = sphere(1.0, 14, CB, rings=8).xf(T(0, 1.69, 0.012) @ S(0.083, 0.108, 0.1))
    head.merge(hd)
    head.merge(lathe([(0.056, 1.5), (0.055, 1.6), (0.05, 1.64)], 10, CB), T(0, 0, -0.005))
    # hood: bullet shell open to the front, rim rolled inwards
    hrings = []
    for z, a, h, yc in ((-0.133, 0.028, 0.036, 1.705), (-0.122, 0.062, 0.08, 1.70), (-0.095, 0.094, 0.114, 1.692), (-0.05, 0.11, 0.129, 1.686),
                        (0.005, 0.114, 0.133, 1.684), (0.055, 0.112, 0.131, 1.684), (0.088, 0.107, 0.127, 1.684), (0.1, 0.101, 0.122, 1.684),
                        (0.103, 0.093, 0.114, 1.684), (0.092, 0.086, 0.108, 1.684), (0.06, 0.085, 0.107, 1.684), (0.03, 0.07, 0.09, 1.684), (0.0, 0.04, 0.05, 1.684)):
        ring = []
        for k in range(18):
            t = 2 * math.pi * k / 18
            droop = 0.012 * math.cos(t) if z > 0.08 else 0.0   # brim dips slightly over the brow
            m_ = wr(t, z * 9, 0.02 if z < 0.09 else 0.0, 4.0)
            ring.append((a * math.sin(t) * m_, yc + h * math.cos(t) * m_ - droop * 0.0, z + 0.014 * math.cos(t) * (1 if z > 0.08 else 0)))
        hrings.append(ring)
    hood = loft(hrings, CA, True, False)
    hood = orient(hood, (0, 1.69, 0.0))
    head.merge(hood)
    # respirator: moulded cup, exhale valve, twin cheek filters, straps
    cup = lathe([(0.062, -0.03), (0.064, 0.0), (0.058, 0.03), (0.044, 0.05), (0.03, 0.058)], 12, RUB, True, True).xf(S(1, 1, 1.12))
    head.merge(cup, T(0, 1.648, 0.085) @ RX)
    head.merge(lathe([(0.024, 0.0), (0.026, 0.012), (0.02, 0.018), (0.008, 0.02)], 10, GEAR, True, True), T(0, 1.642, 0.14) @ RX)
    for sx in (1, -1):
        d = np.array((sx * 0.8, -0.28, 0.52)); d /= np.linalg.norm(d)
        can = lathe([(0.03, 0.0), (0.04, 0.006), (0.041, 0.03), (0.036, 0.036), (0.036, 0.044), (0.041, 0.048), (0.041, 0.056), (0.03, 0.06), (0.012, 0.061)], 12, GEAR, True, True)
        head.merge(can, T(sx * 0.04, 1.638, 0.112) @ C.align_y(d))
        head.merge(sweep([(sx * 0.055, 1.66, 0.105), (sx * 0.083, 1.672, 0.07), (sx * 0.09, 1.69, 0.02)], 0.011, 0.004, 4, RUB, up=(0, 1, 0), e=4))
    # goggles: twin round lenses in a rubber frame + strap
    for sx in (1, -1):
        d = np.array((sx * 0.22, 0.05, 1.0)); d /= np.linalg.norm(d)
        fr = lathe([(0.034, -0.02), (0.038, 0.0), (0.037, 0.012), (0.031, 0.016), (0.029, 0.008), (0.026, -0.02)], 12, RUB, True, True)
        fr.merge(lathe([(0.002, 0.0), (0.03, 0.002), (0.029, 0.01), (0.02, 0.013), (0.002, 0.014)], 12, MGLASS, True, True))
        head.merge(fr, T(sx * 0.036, 1.716, 0.092) @ C.align_y(d))
        head.merge(sweep([(sx * 0.068, 1.716, 0.088), (sx * 0.086, 1.716, 0.06), (sx * 0.092, 1.716, 0.02)], 0.014, 0.004, 4, GEAR, up=(0, 1, 0), e=4))
    head.merge(box(0.02, 0.016, 0.012, RUB, 0.003, (0, 1.716, 0.103)))
    P.append(('head', head, rigid('DEF-head')))

    # ---- chest rig: front panel with magazine pouches, shoulder straps, belt
    rig = MB()
    rig.merge(torso_patch(-0.78, 0.78, 1.115, 1.3, 0.012, GEAR, 6, 3))
    for i, t in enumerate((-0.52, 0.0, 0.52)):
        p = torso_pt(1.2, t, 0.012); nrm = torso_pt(1.2, t, 0.05) - p; yaw = math.atan2(nrm[0], nrm[2])
        M = T(*p) @ R('y', yaw)
        rig.merge(box(0.074, 0.13, 0.036, GEAR, 0.006, (0, 0, 0.018)), M)
        rig.merge(box(0.08, 0.05, 0.042, GEAR, 0.005, (0, 0.045, 0.02)), M)
        rig.merge(box(0.02, 0.03, 0.008, RUB, 0.002, (0, 0.018, 0.043)), M)
    # small admin pouch + radio on the left chest
    p = torso_pt(1.34, 0.42, 0.012); M = T(*p) @ R('y', 0.42)
    rig.merge(box(0.045, 0.09, 0.03, GEAR, 0.005, (0, 0.0, 0.012)), M)
    rig.merge(cyl_between((0.012, 0.045, 0.012), (0.014, 0.13, 0.0), 0.0035, 4, RUB), M)
    for sx in (1, -1):
        path = [tuple(torso_pt(y, sx * 0.5, 0.01)) for y in (1.29, 1.35, 1.41)] + [(sx * 0.118, 1.468, 0.07), (sx * 0.112, 1.497, 0.0), (sx * 0.116, 1.478, -0.09)] + \
               [tuple(torso_pt(y, sx * 2.6, 0.012)) for y in (1.42, 1.36)]
        rig.merge(sweep(path, 0.006, 0.026, 4, GEAR, up=(0, 0, 1), e=4))
    P.append(('rig', rig, w_torso))
    belt = MB()
    brings = []
    for y, off in ((1.0, -0.004), (1.003, 0.012), (1.05, 0.012), (1.053, -0.004)):
        brings.append([tuple(torso_pt(y, 2 * math.pi * k / 22, off)) for k in range(22)])
    belt.merge(loft(brings, GEAR, True, True))
    belt.merge(box(0.05, 0.04, 0.012, RUB, 0.003, tuple(torso_pt(1.026, 0, 0.018))))
    P.append(('belt', belt, w_torso))
    bp = MB()
    p = torso_pt(1.0, 1.75, 0.012); M = T(*p) @ R('y', 1.75)
    bp.merge(box(0.1, 0.12, 0.05, GEAR, 0.012, (0, -0.02, 0.025)), M)
    bp.merge(box(0.104, 0.04, 0.054, GEAR, 0.008, (0, 0.03, 0.026)), M)
    p = torso_pt(1.0, -2.5, 0.012); M = T(*p) @ R('y', -2.5)
    bp.merge(lathe([(0.03, -0.1), (0.045, -0.085), (0.045, 0.03), (0.03, 0.045), (0.016, 0.05), (0.016, 0.065)], 8, GEAR), M @ T(0, 0, 0.04))
    P.append(('beltpouch', bp, rigid('DEF-spine.001')))

    # ---- backpack with bedroll (rigid on upper spine)
    pk = MB()
    prings = []
    for y, w, d, zc in ((1.065, 0.115, 0.06, -0.235), (1.085, 0.145, 0.085, -0.25), (1.2, 0.155, 0.095, -0.262), (1.34, 0.15, 0.09, -0.258),
                        (1.43, 0.14, 0.08, -0.248), (1.465, 0.12, 0.062, -0.238), (1.475, 0.08, 0.04, -0.232)):
        prings.append([(w * _p(math.sin(t), 4) * wr(t, y * 5, 0.012, 6.0), y, zc + d * _p(math.cos(t), 4)) for t in [2 * math.pi * k / 16 for k in range(16)]])
    pk.merge(loft(prings, GEAR, True, True))
    pk.merge(box(0.3, 0.07, 0.2, GEAR, 0.02, (0, 1.455, -0.25), 2))                           # lid
    pk.merge(box(0.21, 0.19, 0.06, GEAR, 0.018, (0, 1.2, -0.368), 2))                         # front pocket
    pk.merge(box(0.215, 0.05, 0.066, GEAR, 0.012, (0, 1.285, -0.37)))
    for sx in (1, -1):
        pk.merge(lathe([(0.03, 1.08), (0.042, 1.09), (0.042, 1.22), (0.03, 1.235), (0.018, 1.24), (0.018, 1.26)], 8, RUB if sx > 0 else GEAR), T(sx * 0.175, 0, -0.255))
        pk.merge(box(0.02, 0.08, 0.1, GEAR, 0.004, (sx * 0.175, 1.13, -0.255)))
        for y in (1.2, 1.36):                                                                # compression straps + buckles
            pk.merge(box(0.012, 0.022, 0.19, RUB, 0.002, (sx * 0.1, y + 0.0, -0.26 - 0.094 + 0.094)))
        pk.merge(box(0.03, 0.34, 0.03, GEAR, 0.003, (sx * 0.1, 1.3, -0.16)))
    # bedroll on top, two straps
    roll = lathe([(0.001, -0.188), (0.022, -0.188), (0.03, -0.2), (0.058, -0.195), (0.062, -0.1), (0.06, 0.0), (0.063, 0.1), (0.058, 0.195), (0.03, 0.2), (0.022, 0.188), (0.001, 0.188)], 10, CB)
    pk.merge(roll, T(0, 1.53, -0.262) @ R('z', math.pi / 2))
    for sx in (1, -1):
        pk.merge(torus(0.065, 0.007, 10, 4, RUB).xf(S(1, 2.2, 1)), T(sx * 0.1, 1.53, -0.262) @ R('z', math.pi / 2))
    P.append(('pack', pk, rigid('DEF-spine.003')))

    # ---- thigh holster rig (right) - rigid on the thigh
    hol = MB()
    hol.merge(box(0.035, 0.17, 0.085, GEAR, 0.008, (-0.198, 0.72, 0.0), 1))
    hol.merge(box(0.04, 0.05, 0.05, RUB, 0.006, (-0.2, 0.815, -0.012)))
    for y in (0.76, 0.66):
        r_ = cr(y, [(0.6, 0.076), (0.8, 0.094)]) + 0.006
        hol.merge(torus(1.0, 0.07, 12, 4, GEAR).xf(S(r_, 0.22, r_ * 1.08)), T(-0.096, y, -0.01))
    P.append(('holster', hol, rigid('DEF-thigh.R')))
    return P


# ------------------------------------------------------------------ assembling in blender
def load_library(src):
    C.reset_scene()
    bpy.context.scene.render.fps = 30
    objs = C.import_glb(src)
    arm = next(o for o in objs if o.type == 'ARMATURE')
    man = bpy.data.objects.get('Mannequin')
    for o in objs:
        if o.type == 'MESH' and o is not man:
            bpy.data.objects.remove(o)
    return arm, man


def make_hands(arm, man, target_tris=440):
    """decimated library hands as gloves, keeping the finger weights."""
    me = man.data
    bm = bmesh.new(); bm.from_mesh(me)
    kill = [v for v in bm.verts if abs(v.co.x) < 0.742]
    bmesh.ops.delete(bm, geom=kill, context='VERTS')
    bm.to_mesh(me); bm.free()
    tris = sum(len(p.vertices) - 2 for p in me.polygons)
    mod = man.modifiers.new('dec', 'DECIMATE'); mod.ratio = min(1.0, 2 * target_tris / tris)
    mod.use_symmetry = False
    idx = [m.name for m in man.modifiers].index('dec')
    with bpy.context.temp_override(object=man, active_object=man, selected_objects=[man]):
        while man.modifiers[0].name != 'dec':
            bpy.ops.object.modifier_move_up(modifier='dec')
        bpy.ops.object.modifier_apply(modifier='dec')
    me = man.data
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free(); me.update()
    for v in me.vertices:                                           # glove thickness
        v.co = v.co + v.normal * 0.0025
    me.materials.clear(); me.materials.append(C.get_material(GEAR))
    for p in me.polygons:
        p.material_index = 0; p.use_smooth = True
    for l in list(me.uv_layers): me.uv_layers.remove(l)
    for ca in list(me.color_attributes): me.color_attributes.remove(ca)
    man.name = 'Hands'
    return man


def skin_object(ob, arm, wfn):
    names = set()
    W = []
    for v in ob.data.vertices:
        p = (v.co.x, v.co.z, -v.co.y)
        w = {b: x for b, x in wfn(p).items() if x > 1e-3}
        top = sorted(w.items(), key=lambda kv: -kv[1])[:4]
        s = sum(x for _, x in top)
        W.append([(b, x / s) for b, x in top]); names.update(b for b, _ in top)
    for b in names:
        assert b in arm.data.bones, b
        ob.vertex_groups.new(name=b)
    for i, ws in enumerate(W):
        for b, x in ws:
            ob.vertex_groups[b].add([i], x, 'REPLACE')


def build_mesh(arm, man):
    hands = make_hands(arm, man)
    objs = []
    for name, mb, wfn in build_parts():
        ob = mb.to_object('p_' + name, sharp=42)
        skin_object(ob, arm, wfn)
        objs.append(ob)
    C.finish(objs + [hands], ao_dist=0.14, floor=0.0, ao_strength=0.9)
    # hands: mark sharp nothing; join everything into one skinned mesh
    for o in objs:
        o.parent = arm
    with bpy.context.temp_override(object=objs[0], active_object=objs[0], selected_objects=objs + [hands], selected_editable_objects=objs + [hands]):
        bpy.ops.object.join()
    body = objs[0]; body.name = 'Survivor'; body.data.name = 'Survivor'
    body.parent = arm
    for m in list(body.modifiers): body.modifiers.remove(m)
    mod = body.modifiers.new('Armature', 'ARMATURE'); mod.object = arm
    return body


# ------------------------------------------------------------------ animation
def set_action(arm, act):
    ad = arm.animation_data
    ad.action = act
    if act is not None:
        try: ad.action_slot = act.slots[0]
        except Exception: pass


def fcurves(act):
    return act.layers[0].strips[0].channelbag(act.slots[0]).fcurves


def prune_actions(arm):
    """keep + rename the wanted library clips, delete the rest."""
    ad = arm.animation_data
    for t in list(ad.nla_tracks): ad.nla_tracks.remove(t)
    ad.action = None
    keep = {}
    for canon, (src, loop) in CLIPS.items():
        a = bpy.data.actions[src]; keep[canon] = a
    for a in list(bpy.data.actions):
        if a not in keep.values():
            bpy.data.actions.remove(a)
    for canon, a in keep.items():
        a.name = canon
    for a in keep.values():
        fc = fcurves(a)
        for c in list(fc):
            # drop scale tracks; drop horizontal root translation (in-place locomotion)
            if c.data_path.endswith('.scale'):
                fc.remove(c)
            elif c.data_path == 'pose.bones["root"].location':
                fc.remove(c)
    return keep


def gmat(xa, ya, za, pos):
    m = Matrix.Identity(4)
    for i, a in enumerate((xa, ya, za)):
        for r in range(3): m[r][i] = a[r]
    for r in range(3): m[r][3] = pos[r]
    Cm = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    return Cm @ m @ Cm.inverted()


def attach_rest_b():
    return gmat(ATTACH_X, ATTACH_Y, ATTACH_Z, ATTACH_POS)


def two_bone(S_, Wt, l1, l2, pole):
    d = Wt - S_; L = d.length
    L = min(L, (l1 + l2) * 0.999)
    dn = d.normalized()
    a = (l1 * l1 + L * L - l2 * l2) / (2 * L)
    h = math.sqrt(max(l1 * l1 - a * a, 0.0))
    pv = pole - dn * pole.dot(dn)
    pv = pv.normalized() if pv.length > 1e-6 else dn.orthogonal().normalized()
    E = S_ + dn * a + pv * h
    W = S_ + dn * L
    return E, W


def swing_to(pb, new_dir):
    """world(armature)-space matrix for pose bone pb re-aimed so its Y axis points along new_dir,
    with minimal rotation from its current orientation."""
    M = pb.matrix.copy()
    cur = (M.to_3x3() @ Vector((0, 1, 0))).normalized()
    q = cur.rotation_difference(new_dir.normalized())
    R3 = q.to_matrix() @ M.to_3x3()
    out = R3.to_4x4(); out.translation = M.translation
    return out


def b2g(v):
    return np.array((v[0], v[2], -v[1]))


def g2bv(v):
    return Vector((v[0], -v[2], v[1]))


def roty(v, a):
    c, s_ = math.cos(a), math.sin(a)
    return np.array((v[0] * c + v[2] * s_, v[1], -v[0] * s_ + v[2] * c))


def unit(v):
    v = np.asarray(v, float); return v / np.linalg.norm(v)


def rifle_frames(pb, crouch=False, kick=0.0):
    """gun grip frame + hand targets for the current torso pose. Returns (Gun_b, left-hand displacement D_b)."""
    posL = b2g(pb['DEF-upper_arm.L'].matrix.translation); posR = b2g(pb['DEF-upper_arm.R'].matrix.translation)
    left = posL - posR; left[1] = 0; left = unit(left)
    up = np.array((0, 1.0, 0)); fwd = np.cross(left, up)
    aim = math.radians(16)
    left_g = roty(left, aim); fwd_g = roty(fwd, aim)
    pitch = math.radians(3.0)
    fwd_g = unit(fwd_g * math.cos(pitch) - up * math.sin(pitch))
    up_g = np.cross(fwd_g, left_g)
    butt = posR + left * 0.06 - up * 0.02 + fwd * 0.05
    grip = butt + fwd_g * (0.265 - kick) - up_g * 0.04
    Gun = gmat(left_g, up_g, fwd_g, grip)
    sp = grip + fwd_g * 0.25 + up_g * 0.022
    f = unit(-0.72 * left_g + 0.6 * fwd_g + 0.2 * up_g)
    pn = unit(up_g * 0.95 + left_g * 0.3); pn = unit(pn - f * np.dot(pn, f))
    th = np.cross(pn, f)
    c_rest = np.array((0.80, 1.424, -0.066))
    D = Matrix.Translation(g2bv(sp)) @ gmat(f, -pn, th, (0, 0, 0)) @ Matrix.Translation(g2bv(-c_rest))
    return Gun, D


def author_rifle_clips(arm, acts):
    sc = bpy.context.scene
    pb = arm.pose.bones
    rest = {b.name: b.matrix_local.copy() for b in arm.data.bones}
    Hr = rest['DEF-hand.R']; Hl = rest['DEF-hand.L']
    L_hand = Hr.inverted() @ attach_rest_b()                          # grip frame in right-hand bone space
    l1 = (rest['DEF-forearm.R'].translation - rest['DEF-upper_arm.R'].translation).length
    l2 = (rest['DEF-hand.R'].translation - rest['DEF-forearm.R'].translation).length
    # finger curl taken from the library's pistol grip (right hand), mirrored onto the left
    set_action(arm, acts['pistol_idle']); sc.frame_set(0)
    fing = {}
    for b in pb:
        if b.name.endswith('.R') and ('f_' in b.name or 'thumb' in b.name):
            q = b.rotation_quaternion.copy(); fing[b.name] = q
            fing[b.name[:-2] + '.L'] = Quaternion((q.w, q.x, -q.y, -q.z))
    spine_tw = [('DEF-spine.002', -10), ('DEF-spine.003', -15), ('DEF-neck', 10), ('DEF-head', 13)]
    arms = ['DEF-shoulder.R', 'DEF-shoulder.L', 'DEF-upper_arm.R', 'DEF-forearm.R', 'DEF-hand.R', 'DEF-upper_arm.L', 'DEF-forearm.L', 'DEF-hand.L']
    mods = [n for n, _ in spine_tw] + arms + list(fing)
    poles = {'R': g2bv((-0.75, -1.0, -0.25)), 'L': g2bv((0.4, -1.0, -0.05))}
    out = {}
    for canon, (base, loop) in AUTHORED.items():
        src = acts[base]
        act = src.copy(); act.name = canon
        set_action(arm, act)
        f0, f1 = int(src.frame_range[0]), int(round(src.frame_range[1]))
        crouch = 'crouch' in canon
        prev = {}
        for f in range(f0, f1 + 1):
            sc.frame_set(f)
            for bn, deg in spine_tw:                                  # blade the torso, keep the head forward
                b = pb[bn]
                ax = (b.matrix.to_3x3().inverted() @ Vector((0, 0, 1))).normalized()
                b.rotation_quaternion = b.rotation_quaternion @ Quaternion(ax, math.radians(deg * (0.7 if crouch else 1.0)))
                bpy.context.view_layer.update()
            for bn in arms:
                pb[bn].rotation_quaternion = Quaternion()
            bpy.context.view_layer.update()
            Gun, D = rifle_frames(pb, crouch)
            targets = {'R': Gun @ L_hand.inverted(), 'L': D @ Hl}
            for sd in ('R', 'L'):
                Ht = targets[sd]
                ua, fa, ha = pb['DEF-upper_arm.' + sd], pb['DEF-forearm.' + sd], pb['DEF-hand.' + sd]
                S_ = ua.matrix.translation.copy()
                E, W = two_bone(S_, Ht.translation, l1, l2, poles[sd])
                ua.matrix = swing_to(ua, E - S_); bpy.context.view_layer.update()
                fa.matrix = swing_to(fa, W - E); bpy.context.view_layer.update()
                rel = (fa.matrix.to_3x3().inverted() @ Ht.to_3x3()).to_quaternion()   # share wrist twist with the forearm
                tw = Quaternion((rel.w, 0, rel.y, 0))
                if tw.magnitude > 1e-6:
                    tw.normalize(); ang = 2 * math.atan2(tw.y, tw.w)
                    ang = (ang + math.pi) % (2 * math.pi) - math.pi
                    fa.rotation_quaternion = fa.rotation_quaternion @ Quaternion((0, 1, 0), ang * 0.5)
                    bpy.context.view_layer.update()
                Hm = Ht.copy(); Hm.translation = ha.matrix.translation
                ha.matrix = Hm; bpy.context.view_layer.update()
            for bn, q in fing.items():
                pb[bn].rotation_quaternion = q
            for bn in mods:
                b = pb[bn]; q = b.rotation_quaternion.copy()
                if bn in prev and prev[bn].dot(q) < 0:
                    q = -q; b.rotation_quaternion = q
                prev[bn] = q
                b.keyframe_insert('rotation_quaternion', frame=f)
        out[canon] = act
    return out


def push_nla(arm, acts):
    ad = arm.animation_data
    ad.action = None
    for t in list(ad.nla_tracks): ad.nla_tracks.remove(t)
    for name, a in acts.items():
        tr = ad.nla_tracks.new(); tr.name = name
        st = tr.strips.new(name, int(a.frame_range[0]), a)
        try: st.action_slot = a.slots[0]
        except Exception: pass
        tr.mute = True


# ------------------------------------------------------------------ glb helpers (pure python)
def glb_read(path):
    d = open(path, 'rb').read()
    l = struct.unpack('<I', d[12:16])[0]
    j = json.loads(d[20:20 + l])
    b = d[20 + l + 8:]
    return j, b


def node_world(j, name):
    nodes = j['nodes']; parent = {}
    for i, n in enumerate(nodes):
        for c in n.get('children', []): parent[c] = i
    def local(n):
        if 'matrix' in n: return np.array(n['matrix'], float).reshape(4, 4).T
        m = np.eye(4)
        if 'rotation' in n:
            x, y, z, w = n['rotation']
            m[:3, :3] = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                         [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
        if 'scale' in n: m[:3, :3] = m[:3, :3] @ np.diag(n['scale'])
        if 'translation' in n: m[:3, 3] = n['translation']
        return m
    i = next(k for k, n in enumerate(nodes) if n.get('name') == name)
    M = local(nodes[i])
    while i in parent:
        i = parent[i]; M = local(nodes[i]) @ M
    return M


def mat_to_quat(m):
    q = Matrix([list(r) for r in m[:3, :3]]).to_quaternion()
    return [round(q.x, 5), round(q.y, 5), round(q.z, 5), round(q.w, 5)]


def main():
    src = sys.argv[sys.argv.index('--src') + 1] if '--src' in sys.argv else DEFAULT_SRC
    arm, man = load_library(src)
    arm.name = 'Rig'
    body = build_mesh(arm, man)
    acts = prune_actions(arm)
    acts.update(author_rifle_clips(arm, acts))
    push_nla(arm, acts)
    tris, size, per = C.scene_stats([body])
    assert tris <= 14000, tris
    bpy.context.scene.frame_set(0)
    path = C.export_glb('survivor.glb', anim=True, export_animation_mode='ACTIONS', export_force_sampling=True,
                        export_optimize_animation_size=True, export_optimize_animation_keep_anim_armature=False,
                        export_anim_slide_to_zero=True, export_def_bones=False, export_frame_range=False,
                        export_influence_nb=4, export_reset_pose_bones=True, export_rest_position_armature=True)
    j, _ = glb_read(path)
    Jh = node_world(j, 'DEF-hand.R')
    Wg = np.eye(4)
    for i, a in enumerate((ATTACH_X, ATTACH_Y, ATTACH_Z)): Wg[:3, i] = a
    Wg[:3, 3] = ATTACH_POS
    Lg = np.linalg.inv(Jh) @ Wg
    acc = j['accessors']
    clips = {}
    for a in j.get('animations', []):
        dur = max(acc[s['input']]['max'][0] for s in a['samplers'])
        nm = a['name']
        loop = (CLIPS.get(nm) or AUTHORED.get(nm) or (None, False))[1]
        clips[nm] = {'duration': round(dur, 4), 'loop': loop, 'source': CLIPS[nm][0] if nm in CLIPS else 'authored from ' + AUTHORED[nm][0]}
    canon = ['idle', 'walk', 'run', 'sprint', 'crouch_idle', 'crouch_walk', 'rifle_idle', 'rifle_walk', 'rifle_run', 'pistol_idle', 'fire', 'hit',
             'death', 'roll', 'interact', 'sit']
    extra = {
        'skinnedMesh': 'Survivor', 'armature': 'Rig', 'height': size[1],
        'clipMap': {c: c for c in canon if c in clips},
        'extraClips': [c for c in clips if c not in canon],
        'clips': clips,
        'bones': {'rightHand': 'DEF-hand.R', 'leftHand': 'DEF-hand.L', 'head': 'DEF-head', 'chest': 'DEF-spine.003', 'spine': 'DEF-spine.002',
                  'hips': 'DEF-hips', 'root': 'root', 'neck': 'DEF-neck'},
        'weaponAttach': {'bone': 'DEF-hand.R', 'position': [round(float(v), 5) for v in Lg[:3, 3]], 'quaternion': mat_to_quat(Lg)},
        'materials': sorted({m.name for m in body.data.materials}),
        'colliders': [{'c': [0, 0.9, 0], 'h': [0.3, 0.9, 0.25], 'yaw': 0}],
    }
    tris2, size2, _ = C.scene_stats([body])
    e = {'tris': tris2, 'size': size2, 'nodes': ['Rig', 'Survivor'] + [b.name for b in arm.data.bones]}
    e.update(extra)
    C.manifest_update('survivor.glb', e)
    print('EXPORTED survivor.glb tris=%d size=%s bytes=%d clips=%s' % (tris2, size2, os.path.getsize(path), list(clips)))
    print('ATTACH', extra['weaponAttach'])


if __name__ == '__main__':
    main()
    if '--preview' in sys.argv:
        import actors_survivor_preview
        actors_survivor_preview.run()

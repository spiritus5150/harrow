"""HARROW weapons -> pistol / smg / carbine / shotgun / hunting_rifle / amr / emp_charge .glb
python3 actors_weapons.py [--preview] [name ...]
Convention: origin at the pistol grip (centre of the grip where the hand closes), barrel +Z,
up +Y, +X = left side. Child empty `Muzzle` at the muzzle. Generic, non-branded designs with
real-world dimensions (metres).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy
import actors_common as C
from actors_common import MB, T, R, S, box, lathe, cyl_between, extrude_poly, tube, torus, sphere, ribbed_profile

GM, GP, GW, MBARE, CY = 'gun_metal', 'gun_polymer', 'gun_wood', 'metal_bare', 'emit_cyan'
RX = R('x', math.pi / 2)


def prof(pts, w, mat, bevel=0.0, x=0.0, segs=1):
    m = extrude_poly(pts, w, mat, bevel, 'x', segs)
    return m.xf(T(x, 0, 0)) if x else m


def zl(profile, n, mat, y=0.0, x=0.0, cap0=True, cap1=True):
    """lathe around the Z axis: profile [(radius, z)]"""
    return lathe(profile, n, mat, cap0, cap1).xf(T(x, y, 0) @ RX)


def zc(z0, z1, r, n, mat, y=0.0, x=0.0, r1=None):
    return zl([(r, z0), (r if r1 is None else r1, z1)], n, mat, y, x)


def bx(c, s, mat, bevel=0.0, rot=None):
    m = box(s[0], s[1], s[2], mat, bevel)
    M = T(*c)
    if rot is not None:
        M = M @ rot
    return m.xf(M)


def rail(z0, z1, y, mat=GM, w=0.021, pitch=0.01):
    """picatinny-style rail: base strip + lugs"""
    m = bx((0, y + 0.003, (z0 + z1) / 2), (w * 0.75, 0.006, z1 - z0), mat)
    n = int((z1 - z0) / pitch)
    for i in range(n):
        if i % 2 == 0:
            m.merge(bx((0, y + 0.008, z0 + (i + 0.5) * pitch), (w, 0.005, pitch * 0.95), mat))
    return m


def trigger_group(z, y, mat=GM, guard_len=0.06, guard_drop=0.038, w=0.012):
    """trigger guard loop + trigger; (z, y) = rear top corner of the guard opening."""
    t = 0.004
    outer = [(z, y), (z + guard_len, y), (z + guard_len, y - guard_drop * 0.6), (z + guard_len - 0.012, y - guard_drop),
             (z + 0.004, y - guard_drop), (z, y - guard_drop + 0.006)]
    m = MB()
    # build the loop from thin bars
    pts = outer[1:] + [outer[0]]
    for a, b in zip(pts, pts[1:]):
        L = math.hypot(b[0] - a[0], b[1] - a[1]); ang = math.atan2(b[1] - a[1], b[0] - a[0])
        m.merge(bx(((a[0] + b[0]) / 2 * 0, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2), (w, t, L + t), mat, 0, R('x', -ang)))
    m.merge(prof([(z + 0.022, y), (z + 0.03, y), (z + 0.034, y - 0.012), (z + 0.03, y - 0.024), (z + 0.025, y - 0.024), (z + 0.027, y - 0.012)], 0.006, mat))
    return m


def grip_poly(top=0.03, bottom=-0.085, rake=0.03, front=0.02, back=-0.026):
    """pistol grip side profile (z, y), centred so the hand centre is at the origin."""
    k = rake / (top - bottom)
    def zf(y): return (y - 0) * k
    return [(back + zf(top) - 0.004, top), (back + zf(0.0), 0.0), (back + zf(bottom) + 0.002, bottom + 0.006), (back + zf(bottom) + 0.008, bottom),
            (front + zf(bottom) - 0.004, bottom), (front + zf(bottom * 0.5) + 0.002, bottom * 0.5), (front + zf(-0.012) + 0.003, -0.012), (front + zf(top), top)]


# ------------------------------------------------------------------ pistol
def pistol():
    m = MB()
    bore = 0.058
    m.merge(prof(grip_poly(0.034, -0.082, 0.032, 0.02, -0.028), 0.032, GP, 0.009, segs=2))
    m.merge(bx((0, -0.085, -0.03), (0.028, 0.01, 0.05), GP, 0.003, R('x', 0.0)))          # mag base plate
    # frame: dust cover + rail notches
    m.merge(prof([(-0.045, 0.036), (-0.05, 0.02), (-0.03, 0.012), (0.145, 0.016), (0.147, 0.036)], 0.028, GP, 0.003))
    for i in range(3):
        m.merge(bx((0, 0.013, 0.09 + i * 0.015), (0.022, 0.006, 0.007), GP))
    m.merge(trigger_group(0.024, 0.016, GP, 0.052, 0.04, 0.012))
    # slide
    m.merge(prof([(-0.05, 0.037), (0.15, 0.037), (0.15, 0.068), (0.143, 0.074), (-0.044, 0.074), (-0.05, 0.068)], 0.027, GM, 0.004))
    for i in range(6):
        for sx in (1, -1):
            m.merge(bx((sx * 0.0138, 0.056, -0.04 + i * 0.006), (0.0012, 0.026, 0.003), GM))
    m.merge(bx((-0.006, 0.0745, 0.07), (0.016, 0.002, 0.04), MBARE))                         # barrel hood in port
    m.merge(bx((-0.0136, 0.066, 0.07), (0.001, 0.012, 0.036), MBARE))
    m.merge(zl([(0.0075, 0.14), (0.0075, 0.156), (0.0045, 0.156), (0.0045, 0.146)], 10, MBARE, bore, cap0=False))
    m.merge(zc(0.1, 0.152, 0.005, 6, GM, 0.045))                                              # guide rod
    # sights
    m.merge(bx((0, 0.078, -0.038), (0.02, 0.007, 0.012), GM, 0.0015))
    m.merge(bx((0, 0.0775, 0.138), (0.004, 0.006, 0.009), GM))
    # controls
    m.merge(bx((0.0148, 0.03, 0.02), (0.002, 0.006, 0.03), GM))
    m.merge(bx((0.0148, 0.02, 0.0), (0.003, 0.007, 0.008), GM))
    return m, (0, bore, 0.158)


# ------------------------------------------------------------------ smg
def smg():
    m = MB()
    bore = 0.07
    m.merge(prof(grip_poly(0.03, -0.08, 0.028, 0.021, -0.027), 0.031, GP, 0.006, segs=2))
    # lower receiver (polymer) and upper tube receiver (steel)
    m.merge(prof([(-0.06, 0.028), (-0.06, 0.046), (0.19, 0.046), (0.19, 0.03), (0.13, 0.022), (0.03, 0.02)], 0.034, GP, 0.003))
    m.merge(trigger_group(0.03, 0.021, GP, 0.06, 0.04, 0.014))
    m.merge(prof([(-0.075, 0.046), (-0.075, 0.09), (-0.06, 0.098), (0.2, 0.098), (0.215, 0.085), (0.215, 0.046)], 0.042, GM, 0.006))
    m.merge(bx((-0.0215, 0.072, 0.1), (0.001, 0.02, 0.05), MBARE))                           # ejection port
    m.merge(zc(0.07, 0.2, 0.009, 6, GM, 0.088, 0.027))                                       # cocking tube (left)
    m.merge(zc(0.15, 0.17, 0.007, 6, GP, 0.088, 0.04))
    # magazine well + straight stick magazine ahead of the trigger guard
    m.merge(prof([(0.098, 0.03), (0.098, -0.02), (0.142, -0.03), (0.146, 0.03)], 0.034, GP, 0.003))
    m.merge(prof([(0.103, -0.02), (0.085, -0.2), (0.118, -0.203), (0.138, -0.027)], 0.024, GM, 0.003))
    # handguard + barrel + three-lug muzzle
    m.merge(prof([(0.215, 0.05), (0.215, 0.094), (0.33, 0.092), (0.34, 0.08), (0.34, 0.052), (0.33, 0.046)], 0.044, GP, 0.006))
    for i in range(4):
        for sx in (1, -1):
            m.merge(bx((sx * 0.0222, 0.072, 0.235 + i * 0.024), (0.001, 0.012, 0.014), GM))
    m.merge(zl([(0.009, 0.33), (0.009, 0.385), (0.012, 0.387), (0.012, 0.41), (0.006, 0.41), (0.006, 0.39)], 10, GM, bore, cap0=False))
    m.merge(rail(-0.06, 0.2, 0.098))
    m.merge(rail(0.24, 0.32, 0.043 - 0.012, GP))
    # sights
    m.merge(prof([(-0.055, 0.106), (-0.055, 0.128), (-0.04, 0.128), (-0.035, 0.106)], 0.018, GM, 0.002))
    m.merge(prof([(0.3, 0.092), (0.305, 0.126), (0.318, 0.126), (0.325, 0.092)], 0.014, GM, 0.002))
    # side-folding skeleton stock (extended)
    for y in (0.088, 0.05):
        m.merge(cyl_between((0.012, y, -0.075), (0.012, y - (0.0 if y > 0.06 else 0.03), -0.3), 0.006, 6, GM))
    m.merge(prof([(-0.3, 0.1), (-0.3, -0.02), (-0.315, -0.025), (-0.32, 0.1)], 0.03, GP, 0.004, x=0.012))
    m.merge(bx((0.012, 0.07, -0.085), (0.03, 0.05, 0.022), GM, 0.004))
    # controls
    m.merge(bx((0.018, 0.034, 0.012), (0.004, 0.008, 0.022), GM))
    m.merge(bx((0.0, 0.01, 0.094), (0.036, 0.01, 0.006), GM))
    return m, (0, bore, 0.412)


# ------------------------------------------------------------------ carbine
def carbine():
    m = MB()
    bore = 0.072
    m.merge(prof(grip_poly(0.028, -0.085, 0.034, 0.02, -0.026), 0.03, GP, 0.006, segs=2))
    # lower receiver with magwell
    m.merge(prof([(-0.055, 0.026), (-0.062, 0.05), (-0.03, 0.058), (0.155, 0.058), (0.155, -0.012), (0.105, -0.012), (0.1, 0.02), (0.03, 0.022)], 0.032, GM, 0.003))
    m.merge(trigger_group(0.03, 0.022, GM, 0.062, 0.04, 0.012))
    # upper receiver + forward assist + dust cover + brass deflector
    m.merge(prof([(-0.06, 0.058), (-0.06, 0.088), (-0.05, 0.097), (0.165, 0.097), (0.165, 0.058)], 0.034, GM, 0.004))
    m.merge(bx((-0.018, 0.07, 0.075), (0.002, 0.016, 0.06), MBARE))
    m.merge(prof([(0.03, 0.062), (0.03, 0.08), (0.042, 0.075), (0.048, 0.062)], 0.008, GM, 0, x=-0.02))
    m.merge(zc(-0.02, 0.012, 0.007, 6, GM, 0.074, -0.022))
    m.merge(bx((0, 0.092, -0.063), (0.03, 0.008, 0.012), GM, 0.002))                         # charging handle
    # 30 round curved magazine
    mag = []
    for i in range(6):
        t = i / 5; y = -0.005 - 0.175 * t; z = 0.128 + 0.04 * t * t - 0.004 * t
        mag.append((z, y))
    front = [(z + 0.03, y + 0.004) for z, y in mag]; back = [(z - 0.03, y) for z, y in mag]
    m.merge(prof(front + back[::-1], 0.023, GP, 0.002))
    # buffer tube, castle nut, collapsible stock
    m.merge(zc(-0.21, -0.058, 0.0145, 10, GM, 0.074))
    m.merge(zc(-0.072, -0.06, 0.02, 10, GM, 0.074))
    m.merge(prof([(-0.26, 0.098), (-0.26, -0.02), (-0.245, -0.03), (-0.2, 0.02), (-0.12, 0.05), (-0.12, 0.098)], 0.042, GP, 0.006))
    m.merge(bx((0, 0.03, -0.262), (0.04, 0.13, 0.008), GP, 0.003))
    # free-float handguard (octagonal) with slots and top rail
    hg = lathe([(0.027, 0.165), (0.027, 0.47), (0.023, 0.474), (0.014, 0.474)], 8, GM, True, True, phase=math.pi / 8)
    m.merge(hg, T(0, bore, 0) @ RX)
    for i in range(5):
        for a in (0, math.pi, math.pi / 2 * 0, -math.pi / 2):
            pass
        for sx in (1, -1):
            m.merge(bx((sx * 0.0252, bore, 0.2 + i * 0.055), (0.001, 0.012, 0.034), MBARE))
        m.merge(bx((0, bore - 0.0252, 0.2 + i * 0.055), (0.012, 0.001, 0.034), MBARE))
    m.merge(rail(-0.05, 0.47, 0.097))
    # barrel, gas block hidden, flash hider
    m.merge(zl([(0.009, 0.47), (0.009, 0.545), (0.011, 0.547), (0.011, 0.59), (0.006, 0.59), (0.006, 0.55)], 10, GM, bore, cap0=False))
    for i in range(3):
        a = i * 2 * math.pi / 3
        m.merge(bx((0.0112 * math.sin(a), bore + 0.0112 * math.cos(a), 0.57), (0.004, 0.001, 0.026), MBARE, 0, R('z', -a)))
    # folding sights + compact red dot
    m.merge(prof([(-0.045, 0.108), (-0.045, 0.14), (-0.036, 0.14), (-0.03, 0.108)], 0.016, GM, 0.002))
    m.merge(prof([(0.44, 0.108), (0.445, 0.14), (0.455, 0.14), (0.462, 0.108)], 0.012, GM, 0.002))
    m.merge(bx((0, 0.118, 0.06), (0.03, 0.016, 0.05), GM, 0.003))
    m.merge(zl([(0.017, 0.03), (0.019, 0.035), (0.019, 0.088), (0.017, 0.093)], 10, GM, 0.142))
    m.merge(zl([(0.014, 0.0935), (0.001, 0.0936)], 10, 'glass', 0.142, cap0=False, cap1=True))
    m.merge(zl([(0.016, 0.085), (0.001, 0.085)], 10, GP, 0.142, cap0=False, cap1=True))
    m.merge(lathe([(0.001, 0.036), (0.016, 0.036)], 10, GP, True, False).xf(T(0, 0.142, 0) @ RX))
    # controls
    m.merge(bx((0.017, 0.03, -0.012), (0.004, 0.006, 0.026), GM))
    m.merge(bx((-0.017, 0.035, 0.085), (0.004, 0.012, 0.01), GM))
    m.merge(bx((0.017, 0.045, 0.1), (0.003, 0.03, 0.01), GM))
    return m, (0, bore, 0.592)


# ------------------------------------------------------------------ pump shotgun
def shotgun():
    m = MB()
    bore = 0.055
    # stock with semi pistol grip wrist (polymer), origin at the wrist
    st = [(0.03, 0.02), (0.012, -0.022), (-0.02, -0.05), (-0.07, -0.045), (-0.33, -0.1), (-0.335, 0.025), (-0.12, 0.05), (-0.04, 0.045), (0.02, 0.05)]
    m.merge(prof(st, 0.04, GP, 0.012, segs=2))
    m.merge(bx((0, -0.037, -0.343), (0.04, 0.128, 0.018), GP, 0.006))                         # recoil pad
    # receiver
    m.merge(prof([(0.015, 0.012), (0.015, 0.078), (0.03, 0.084), (0.235, 0.084), (0.235, 0.012)], 0.04, GM, 0.005))
    m.merge(bx((-0.0205, 0.06, 0.15), (0.001, 0.02, 0.07), MBARE))                           # ejection port
    m.merge(bx((0, 0.0125, 0.16), (0.024, 0.002, 0.09), MBARE))                              # loading port
    m.merge(trigger_group(0.03, 0.012, GM, 0.065, 0.038, 0.012))
    # barrel + magazine tube + barrel clamp
    m.merge(zl([(0.0125, 0.235), (0.0125, 0.7), (0.0095, 0.7), (0.0095, 0.68)], 12, GM, bore + 0.012, cap0=False))
    m.merge(zl([(0.0125, 0.235), (0.0125, 0.63), (0.014, 0.632), (0.014, 0.65), (0.01, 0.654)], 12, GM, bore - 0.019))
    m.merge(bx((0, bore - 0.004, 0.6), (0.02, 0.052, 0.014), GM, 0.003))
    m.merge(zc(0.686, 0.692, 0.003, 6, MBARE, bore + 0.027))                                  # bead
    # ribbed pump forend
    fe = lathe([(0.02, 0.33)] + ribbed_profile(0.335, 0.5, 0.024, 7, 0.003) + [(0.02, 0.505)], 10, GP)
    m.merge(fe.xf(S(1.0, 1, 1.15)), T(0, bore - 0.019, 0) @ RX)
    for sx in (1, -1):
        m.merge(bx((sx * 0.017, bore - 0.004, 0.29), (0.003, 0.008, 0.12), GM))               # action bars
    # safety + rib
    m.merge(bx((0, 0.087, 0.04), (0.008, 0.004, 0.014), GM))
    return m, (0, bore + 0.012, 0.702)


# ------------------------------------------------------------------ scope
def scope(z0, length, y, tube_r=0.0135, obj_r=0.024, mat=GM):
    z1 = z0 + length
    p = [(tube_r * 1.25, z0), (tube_r * 1.4, z0 + 0.012), (tube_r * 1.4, z0 + 0.06), (tube_r, z0 + 0.085), (tube_r, z1 - length * 0.36),
         (obj_r, z1 - length * 0.22), (obj_r, z1 - 0.004), (obj_r * 0.9, z1)]
    m = zl(p, 12, mat, y, cap0=False, cap1=False)
    m.merge(zl([(obj_r * 0.9, z1), (obj_r * 0.88, z1 - 0.01), (0.001, z1 - 0.012)], 12, 'glass', y, cap0=False, cap1=True))
    m.merge(lathe([(0.001, z0 + 0.006), (tube_r * 1.2, z0 + 0.004), (tube_r * 1.25, z0)], 12, 'glass', True, False).xf(T(0, y, 0) @ RX))
    m.merge(lathe([(0.001, z0 + 0.012), (tube_r * 1.3, z0 + 0.012)], 12, GP, True, False).xf(T(0, y, 0) @ RX))
    m.merge(zl([(obj_r * 0.95, z1 - 0.02), (0.001, z1 - 0.02)], 12, GP, y, cap0=False, cap1=True))
    zt = z0 + length * 0.46
    m.merge(lathe([(0.011, 0.0), (0.011, 0.016), (0.009, 0.018)], 8, mat, False, True), T(0, y + tube_r, zt))
    m.merge(lathe([(0.011, 0.0), (0.011, 0.016), (0.009, 0.018)], 8, mat, False, True), T(-tube_r, y, zt) @ R('z', math.pi / 2))
    for zr in (z0 + length * 0.3, z0 + length * 0.6):
        m.merge(zc(zr - 0.008, zr + 0.008, tube_r + 0.004, 10, mat, y))
        m.merge(bx((0, y - tube_r - 0.008, zr), (0.018, 0.014, 0.016), mat, 0.002))
    return m


# ------------------------------------------------------------------ hunting rifle
def hunting_rifle():
    m = MB()
    bore = 0.062
    # one-piece wooden stock: butt, comb, wrist (origin), forend
    st = [(0.03, 0.03), (0.02, -0.01), (0.0, -0.035), (-0.03, -0.045), (-0.07, -0.035), (-0.36, -0.09), (-0.365, 0.04), (-0.22, 0.062),
          (-0.11, 0.058), (-0.06, 0.04), (-0.02, 0.046)]
    m.merge(prof(st, 0.042, GW, 0.014, segs=2))
    m.merge(bx((0, -0.025, -0.372), (0.04, 0.128, 0.016), GP, 0.005))
    fe = [(0.02, 0.046), (0.02, 0.005), (0.14, 0.012), (0.5, 0.03), (0.52, 0.04), (0.52, 0.056), (0.02, 0.056)]
    m.merge(prof(fe, 0.044, GW, 0.012, segs=2))
    # action: receiver tube, bolt shroud, bolt handle (right side = -X)
    m.merge(zl([(0.017, -0.02), (0.017, 0.2), (0.015, 0.205)], 12, GM, bore))
    m.merge(zl([(0.01, -0.06), (0.014, -0.05), (0.014, -0.02)], 10, GM, bore))
    m.merge(bx((-0.012, bore + 0.006, 0.09), (0.014, 0.012, 0.07), MBARE))                    # ejection port
    m.merge(cyl_between((-0.014, bore, 0.0), (-0.05, bore - 0.03, -0.012), 0.005, 6, MBARE))
    m.merge(sphere(0.011, 8, MBARE, rings=4), T(-0.054, bore - 0.034, -0.013))
    # barrel (sporter taper) + crown
    m.merge(zl([(0.015, 0.2), (0.0125, 0.3), (0.0095, 0.74), (0.0095, 0.76), (0.004, 0.76), (0.004, 0.75)], 12, GM, bore, cap0=False))
    m.merge(trigger_group(0.03, 0.006, GM, 0.062, 0.036, 0.012))
    m.merge(bx((0, 0.004, 0.12), (0.022, 0.004, 0.09), GM, 0.001))                            # floorplate
    # scope
    m.merge(scope(-0.02, 0.33, bore + 0.046))
    # sling studs
    m.merge(zc(-0.3, -0.29, 0.004, 6, MBARE, -0.085)); m.merge(zc(0.44, 0.45, 0.004, 6, MBARE, 0.022))
    return m, (0, bore, 0.762)


# ------------------------------------------------------------------ anti-materiel rifle
def amr():
    m = MB()
    bore = 0.085
    m.merge(prof(grip_poly(0.03, -0.095, 0.036, 0.022, -0.03), 0.034, GP, 0.007, segs=2))
    # receiver: long boxy chassis
    m.merge(prof([(-0.1, 0.03), (-0.1, 0.105), (-0.085, 0.118), (0.34, 0.118), (0.36, 0.1), (0.36, 0.04), (0.2, 0.03)], 0.052, GM, 0.006))
    m.merge(bx((-0.0265, 0.09, 0.2), (0.001, 0.028, 0.13), MBARE))                           # ejection port
    m.merge(cyl_between((-0.026, 0.09, 0.09), (-0.07, 0.07, 0.08), 0.007, 6, MBARE))          # bolt handle
    m.merge(sphere(0.014, 8, GP, rings=4), T(-0.076, 0.068, 0.08))
    m.merge(trigger_group(0.03, 0.03, GM, 0.07, 0.044, 0.014))
    # big box magazine ahead of the guard
    m.merge(prof([(0.125, 0.03), (0.11, -0.095), (0.24, -0.1), (0.25, 0.03)], 0.04, GM, 0.004))
    m.merge(bx((0, -0.03, 0.18), (0.042, 0.004, 0.11), GM))
    # skeleton stock with cheek rest, butt pad and monopod
    m.merge(prof([(-0.1, 0.105), (-0.1, 0.07), (-0.38, 0.07), (-0.38, 0.105)], 0.03, GM, 0.004))
    m.merge(prof([(-0.1, 0.045), (-0.1, 0.03), (-0.36, -0.045), (-0.38, -0.045), (-0.38, -0.02)], 0.022, GM, 0.003))
    m.merge(prof([(-0.33, 0.105), (-0.33, 0.125), (-0.16, 0.125), (-0.15, 0.105)], 0.042, GP, 0.008))   # cheek rest
    m.merge(bx((0, 0.03, -0.39), (0.045, 0.17, 0.022), GP, 0.007))
    m.merge(zc(-0.31, -0.29, 0.008, 6, GM, 0.0)); m.merge(cyl_between((0, -0.03, -0.3), (0, -0.105, -0.3), 0.007, 6, MBARE))
    m.merge(bx((0, -0.108, -0.3), (0.03, 0.006, 0.03), GP, 0.002))
    # handguard, fluted heavy barrel, muzzle brake
    hg = lathe([(0.034, 0.36), (0.034, 0.62), (0.03, 0.625), (0.02, 0.625)], 8, GM, True, True, phase=math.pi / 8)
    m.merge(hg, T(0, bore, 0) @ RX)
    for i in range(4):
        for sx in (1, -1):
            m.merge(bx((sx * 0.0318, bore, 0.4 + i * 0.058), (0.001, 0.016, 0.036), MBARE))
    m.merge(zl([(0.0165, 0.62), (0.0165, 0.99), (0.013, 0.995)], 10, GM, bore, cap0=False))
    for i in range(6):
        a = i * math.pi / 3
        m.merge(bx((0.0165 * math.sin(a), bore + 0.0165 * math.cos(a), 0.8), (0.005, 0.002, 0.3), MBARE, 0, R('z', -a)))
    m.merge(prof([(0.985, bore - 0.022), (0.985, bore + 0.022), (1.07, bore + 0.026), (1.075, bore + 0.02), (1.075, bore - 0.02), (1.07, bore - 0.026)], 0.056, GM, 0.004))
    for z in (1.005, 1.03, 1.055):
        m.merge(bx((0, bore, z), (0.058, 0.026, 0.012), MBARE))
    # top rail + large scope + carry handle
    m.merge(rail(-0.08, 0.6, 0.118, GM, 0.022, 0.012))
    m.merge(scope(0.0, 0.38, bore + 0.078, 0.017, 0.03))
    # bipod (deployed) from the front of the handguard
    piv = (0, bore - 0.04, 0.59)
    m.merge(bx(piv, (0.05, 0.02, 0.03), GM, 0.004))
    for sx in (1, -1):
        foot = (sx * 0.16, -0.19, 0.61)
        m.merge(cyl_between((sx * 0.02, piv[1], piv[2]), (sx * 0.1, -0.06, 0.602), 0.0085, 6, GM))
        m.merge(cyl_between((sx * 0.1, -0.06, 0.602), foot, 0.0065, 6, MBARE))
        m.merge(bx((foot[0], foot[1] - 0.004, foot[2]), (0.03, 0.008, 0.04), GP, 0.002))
    return m, (0, bore, 1.077)


# ------------------------------------------------------------------ improvised EMP charge
def emp_charge():
    m = MB()
    # car battery (origin at base centre)
    m.merge(bx((0, 0.085, 0), (0.24, 0.17, 0.175), GP, 0.008))
    m.merge(bx((0, 0.176, 0), (0.25, 0.022, 0.185), GP, 0.005))
    for i in range(6):
        m.merge(lathe([(0.012, 0.187), (0.012, 0.193), (0.008, 0.195)], 6, GP, False, True), T(-0.075 + i * 0.03, 0, 0.045))
    for sx in (1, -1):
        m.merge(lathe([(0.011, 0.187), (0.009, 0.21)], 8, MBARE, False, True), T(sx * 0.085, 0, -0.045))
        m.merge(bx((sx * 0.085, 0.203, -0.045), (0.03, 0.008, 0.016), MBARE, 0.002))
    # copper induction coil on a former, strapped on top
    coil = lathe([(0.02, -0.1), (0.045, -0.1), (0.045, -0.088)] + ribbed_profile(-0.085, 0.085, 0.036, 9, 0.006) + [(0.045, 0.088), (0.045, 0.1), (0.02, 0.1)], 10, MBARE)
    coil.f = [(f, GP if i < 30 or i >= len(coil.f) - 40 else MBARE) for i, (f, _) in enumerate(coil.f)]
    m.merge(coil, T(0, 0.245, 0.03) @ R('z', math.pi / 2))
    m.merge(lathe([(0.012, -0.12), (0.012, 0.12)], 6, GM), T(0, 0.245, 0.03) @ R('z', math.pi / 2))
    for x in (-0.09, 0.09):
        m.merge(bx((x, 0.215, 0.03), (0.012, 0.05, 0.07), GM, 0.002))
    # duct tape bands around battery and coil
    for x in (-0.055, 0.06):
        m.merge(bx((x, 0.1, 0), (0.045, 0.202, 0.19), GM))
    m.merge(bx((0, 0.09, 0), (0.246, 0.04, 0.181), GM))
    # detonator: taped box, toggle, antenna, cyan lamp
    m.merge(bx((0.05, 0.222, -0.05), (0.09, 0.045, 0.06), GP, 0.004))
    m.merge(bx((0.05, 0.224, -0.05), (0.03, 0.05, 0.064), GM))
    m.merge(lathe([(0.011, 0.244), (0.011, 0.25), (0.009, 0.262), (0.004, 0.268)], 8, CY, False, True), T(0.025, 0, -0.05))
    m.merge(cyl_between((0.08, 0.245, -0.04), (0.084, 0.262, -0.034), 0.003, 5, MBARE))
    m.merge(cyl_between((0.085, 0.244, -0.065), (0.1, 0.4, -0.07), 0.0018, 4, MBARE))
    # wiring: terminals -> detonator -> coil
    def wire(pts, r=0.004, mat=GP):
        return tube(pts, r, 5, mat)
    m.merge(wire(C.bezier((-0.085, 0.205, -0.045), (-0.09, 0.27, -0.09), (-0.01, 0.28, -0.1), (0.02, 0.235, -0.075), 7), 0.004, 'paint_red' if False else GP))
    m.merge(wire(C.bezier((0.085, 0.205, -0.045), (0.12, 0.26, -0.06), (0.11, 0.25, -0.02), (0.09, 0.23, -0.035), 6)))
    m.merge(wire(C.bezier((0.06, 0.24, -0.025), (0.07, 0.3, 0.0), (0.1, 0.31, 0.03), (0.1, 0.25, 0.03), 6), 0.0035, MBARE))
    m.merge(wire(C.bezier((0.01, 0.24, -0.03), (-0.06, 0.31, -0.02), (-0.11, 0.31, 0.02), (-0.1, 0.25, 0.03), 6), 0.0035, MBARE))
    # carry handle strap
    m.merge(tube(C.bezier((-0.118, 0.17, 0.085), (-0.1, 0.25, 0.14), (0.1, 0.25, 0.14), (0.118, 0.17, 0.085), 8), 0.006, 5, GP))
    return m, None


WEAPONS = {'pistol': pistol, 'smg': smg, 'carbine': carbine, 'shotgun': shotgun, 'hunting_rifle': hunting_rifle,
           'amr': amr, 'emp_charge': emp_charge}
NODE = {'pistol': 'Pistol', 'smg': 'Smg', 'carbine': 'Carbine', 'shotgun': 'Shotgun', 'hunting_rifle': 'HuntingRifle',
        'amr': 'Amr', 'emp_charge': 'EmpCharge'}


def build(name, preview=False):
    C.reset_scene()
    mb, muzzle = WEAPONS[name]()
    ob = mb.to_object(NODE[name], sharp=32)
    if muzzle:
        C.empty('Muzzle', muzzle, ob, 0.03)
    C.finish([ob], ao_dist=0.06 if name != 'emp_charge' else 0.12, floor=0.0 if name == 'emp_charge' else None)
    tris = C.scene_stats()[0]
    assert tris <= 2500, '%s over budget: %d' % (name, tris)
    extra = {'muzzle': [round(v, 4) for v in muzzle]} if muzzle else {}
    C.export_and_register(name + '.glb', extra)
    if preview:
        C.reset_scene(); C.import_glb(os.path.join(C.OUT, name + '.glb'))
        C.render_views(os.path.join(C.SCRATCH, 'prev_w_%s.png' % name), views=((-90, 4), (60, 22), (-125, 25)),
                       samples=24, cols=3, res=(760, 420), fov=22, bright=0.55)


if __name__ == '__main__':
    names = [a for a in sys.argv[1:] if not a.startswith('--')] or list(WEAPONS)
    for n in names:
        build(n, '--preview' in sys.argv)

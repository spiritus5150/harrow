"""Industrial / harbour models: warehouse, factory, silo_tank, crane, water_tower, radio_tower, pier, overpass."""
import math
import numpy as np
from bld_lib import *
from bld_common import *

HE = ('-x', '+x')       # hide beam ends


def P4(M, q):
    return (M @ np.array((q[0], q[1], q[2], 1.0)))[:3]


@model('warehouse', 8000, True, views=[dict(name='ext', az=30, el=16), dict(name='ext2', az=210, el=24), dict(name='int', az=10, el=60, clip_y=6.5, ortho=True)])
def warehouse(b):
    X, Z = 15.0, 9.0
    HE_ = 7.0; t = 0.15
    pitch = 12.5; rise = Z * math.tan(math.radians(pitch))
    b.box('concrete', (-X + 0.02, -0.06, -Z + 0.02), (X - 0.02, FLOOR, Z - 0.02), maxe=2.1, hide=('-y',), cut=False)
    b.box('concrete', (-9.5, -0.06, Z), (-0.5, 0.03, Z + 3.0), maxe=3.1, hide=('-y', '-z'), cut=False)
    hw = dict(kind='window', w=3.2, h=1.2, sill=4.6, frame='lite', fmat='metal_dark', mull=(3, 0), nocol=True, sillbox=False)
    b.rect_walls(-X, X, -Z, Z, 0, HE_, t, 'corrugated', 'corrugated',
                 front=[G(-5.0, 6.0, 5.2), dict(hw, at=3.0, style='dark'), dict(hw, at=9.5, style='broken', back=False), dict(hw, at=-12.0, style='dark')],
                 back=[D(9.0, 1.6, 2.3, lmat='metal_plate', fmat='metal_dark', leaf='ajar'), dict(hw, at=-9.0, style='broken', back=False), dict(hw, at=-2.0, style='dark'), dict(hw, at=4.5, style='dark')],
                 left=[], right=[D(3.0, 1.5, 2.3, lmat='metal_plate', fmat='metal_dark', leaf='open')], maxe=1.9, cap='metal_dark', rebar=False)
    # concrete plinth outside
    for (a, c) in (((-X - 0.05, 0, Z), (-8.0, 1.0, Z + 0.05)), ((-2.0, 0, Z), (X + 0.05, 1.0, Z + 0.05)), ((-X - 0.05, 0, -Z - 0.05), (8.2, 1.0, -Z)), ((9.8, 0, -Z - 0.05), (X + 0.05, 1.0, -Z)),
                   ((-X - 0.05, 0, -Z), (-X, 1.0, Z)), ((X, 0, -Z), (X + 0.05, 1.0, 2.25)), ((X, 0, 3.75), (X + 0.05, 1.0, Z))):
        b.box('concrete', a, c, hide=('-y',), maxe=5.0)
    b.gable_roof(-X, X, -Z, Z, HE_, pitch=pitch, oh=0.35, mat='corrugated', under='corrugated', fascia='metal_dark', th=0.08, gable_mat='corrugated', gable_in='corrugated', gable_t=t, maxe=3.1)
    # portal frames
    for x in np.arange(-X + 0.3, X, (2 * X - 0.6) / 6):
        for s in (-1, 1):
            b.box('metal_rust', (x - 0.1, FLOOR, s * (Z - t) - (0.3 if s > 0 else 0)), (x + 0.1, HE_, s * (Z - t) + (0.3 if s < 0 else 0)), hide=('-y', '+y'), maxe=3.6, cap='metal_rust')
            b.beam('metal_rust', (x, HE_ - 0.15, s * (Z - t)), (x, HE_ + rise - 0.25, 0), 0.2, 0.3, cut=False, hide=HE)
        if abs(x) < X - 1: b.col_box((x - 0.1, 0, Z - t - 0.3), (x + 0.1, HE_, Z - t)) if not (-8.0 < x < -2.0) else None
        if abs(x) < X - 1: b.col_box((x - 0.1, 0, -Z + t), (x + 0.1, HE_, -Z + t + 0.3))
    # sliding door leaf parked open + rail, ridge vents, downpipes
    b.box('corrugated', (-14.2, 0.1, Z + 0.08), (-8.1, 5.35, Z + 0.16), maxe=3.2, cap='metal_dark'); b.box('metal_dark', (-14.4, 5.35, Z + 0.04), (-1.8, 5.5, Z + 0.2))
    for xx in (-14.2, -11.1, -8.1 - 0.08): b.box('metal_dark', (xx, 0.1, Z + 0.16), (xx + 0.08, 5.35, Z + 0.19), hide=('-z',))
    b.box('paint_yellow', (-8.0, 0.0, Z + 0.02), (-7.85, 1.6, Z + 0.3), hide=('-y',)); b.box('paint_yellow', (-2.15, 0.0, Z + 0.02), (-2.0, 1.6, Z + 0.3), hide=('-y',))
    for x in (-9.0, 0.0, 9.0):
        b.cyl('metal_plate', (x, HE_ + rise + 0.1, 0), (x, HE_ + rise + 0.7, 0), 0.45, n=10); b.cyl('metal_plate', (x, HE_ + rise + 0.7, 0), (x, HE_ + rise + 0.95, 0), 0.6, 0.1, n=10)
    b.box('metal_dark', (X - 2.6, 3.4, Z + 0.02), (X - 1.4, 4.4, Z + 0.1)); b.box('emit_warm', (-1.2, 5.6, Z + 0.04), (-0.8, 5.72, Z + 0.3)); b.box('metal_dark', (-1.25, 5.72, Z + 0.02), (-0.75, 5.78, Z + 0.34))
    # racking: 3 rows
    def rack(x0, x1, zc, full=1.0):
        d = 0.55; n = int(round((x1 - x0) / 2.7))
        for k in range(n + 1):
            xx = x0 + (x1 - x0) * k / n
            for sz in (-d, d):
                b.box('paint_yellow' if False else 'metal_rust', (xx - 0.05, FLOOR, zc + sz - 0.05), (xx + 0.05, 5.2, zc + sz + 0.05), hide=('-y',))
            b.beam('metal_rust', (xx, 0.4, zc - d), (xx, 2.6, zc + d), 0.04, 0.04, hide=HE); b.beam('metal_rust', (xx, 2.6, zc - d), (xx, 4.9, zc + d), 0.04, 0.04, hide=HE)
        for lv in (1.5, 3.2, 4.8):
            for sz in (-d, d):
                b.box('paint_red', (x0, lv - 0.12, zc + sz - 0.03), (x1, lv, zc + sz + 0.03), hide=HE)
            for k in range(n):
                xa = x0 + (x1 - x0) * k / n
                if b.rng.random() < full and lv < 4.5:
                    hh = b.rng.uniform(0.7, 1.3); m = b.rng.choice(['cardboard', 'wood_planks', 'cardboard', 'plastic_dark', 'paint_white'])
                    b.box('wood_planks', (xa + 0.2, lv, zc - d - 0.05), (xa + 2.4, lv + 0.12, zc + d + 0.05))
                    b.box(m, (xa + 0.3, lv + 0.12, zc - d + 0.05), (xa + 2.3 - b.rng.uniform(0, 0.9), lv + 0.12 + hh, zc + d - 0.05), hide=('-y',))
        for k in range(n):
            xa = x0 + (x1 - x0) * k / n
            if b.rng.random() < full * 0.8:
                hh = b.rng.uniform(0.6, 1.2)
                b.box(b.rng.choice(['cardboard', 'wood_planks', 'plastic_dark']), (xa + 0.3, FLOOR, zc - d + 0.05), (xa + 2.2, FLOOR + hh, zc + d - 0.05), hide=('-y',))
        b.col_box((x0 - 0.05, 0, zc - d - 0.05), (x1 + 0.05, 5.2, zc + d + 0.05))
    rack(-0.5, 10.3, 4.6, 0.8); rack(-13.5, 8.1, -0.4, 0.7); rack(-13.5, 5.4, -5.4, 0.6)
    # office cabin in the back-right corner
    ox0, oz1 = 9.6, -4.2
    b.wall((X - t, oz1), (ox0, oz1), 0, 3.15, 0.12, 'plaster', 'plaster', [W(12.9, 2.2, 1.2, 1.0, frame='full', fmat='metal_dark', sillbox=False)], caps=(False, True), maxe=2.7)
    b.wall((ox0, oz1 - 0.12), (ox0, -Z + t), 0, 3.15, 0.12, 'plaster', 'plaster', [G(-7.4, 1.6, 2.3)], caps=(False, False), maxe=2.7)
    b.box('plaster', (ox0, 3.0, -Z + t), (X - t, 3.15, oz1), hide=(), mats={'+y': 'metal_plate'}, maxe=2.8)
    b.table(13.2, -6.2, 1.5, 0.75, 0.75); b.shelf(X - t - 0.45, -8.7, X - t - 0.02, -7.0, h=1.9, n=4); b.crate(10.4, -4.9, 0.6, mat='cardboard', col=False)
    # loose stock
    b.crate(11.5, 7.0, 1.1, 0.9); b.crate(12.8, 6.8, 1.1, 1.0, yaw=0.3); b.crate(12.0, 5.6, 1.0, 0.8, mat='cardboard', yaw=0.1)
    for k in range(3): b.cyl('paint_red' if k else 'metal_rust', (-13.6 + k * 0.75, FLOOR, 7.9 - (k % 2) * 0.5), (-13.6 + k * 0.75, 0.95, 7.9 - (k % 2) * 0.5), 0.3, n=10)
    # damage: roof punched in near the right end, back-left corner bitten to the ground
    b.bite((6.5, 10.2, 2.0), 4.6, scale=(1.3, 0.8, 1.1), scorch=0.9, rebar=0, colgap=False)
    b.bite((-15.8, 3.2, -9.8), 4.6, scale=(1, 1.3, 1), rebar=0)
    b.rubble_mound(-14.8, -8.8, 2.6, 2.2, 0.5); b.chunks(10, -17.5, -11.5, -11.5, -6.5, mats=('corrugated', 'concrete', 'metal_rust'), smax=0.8)
    b.box('corrugated', (-1.6, 0, -1.2), (1.6, 0.05, 1.2), M=TR(6.0, 0.5, 1.6, yaw=0.5, pitch=0.3, roll=0.25), cut=False, maxe=1.7)
    b.box('corrugated', (-1.4, 0, -1.0), (1.4, 0.05, 1.0), M=TR(8.2, 0.25, 2.8, yaw=-0.4, pitch=-0.12, roll=0.1), cut=False, maxe=1.7)
    b.chunks(6, 4.5, 9.0, 0.6, 3.6, mats=('metal_rust', 'corrugated', 'concrete_dirty'), y=FLOOR, smax=0.4)
    b.col_box((4.6, 0, 0.5), (9.4, 0.7, 3.8))
    b.wall_colliders()
    b.col_box((-X, HE_, -Z), (X, HE_ + rise, Z)); b.col_box((ox0, 3.0, -Z), (X, 3.15, oz1))
    b.door(-5.0, Z - 0.08, 0); b.door(9.0, -Z + 0.08, PI); b.door(X - 0.08, 3.0, PI / 2)
    b.loot('crate', 3.0, 8.3, PI); b.loot('tool', -14.3, 2.5, PI / 2); b.loot('weapon', 14.2, -7.6, -PI / 2) if False else b.loot('weapon', 12.2, -8.4, 0)
    b.loot('food', 14.3, 0.5, -PI / 2); b.loot('crate', -6.0, -8.3, 0); b.loot('medical', 10.2, -7.9, PI / 2) if False else b.loot('medical', 11.0, -4.8, PI)
    b.light('fire', -5.0, FLOOR, 3.0); b.light('lamp', -1.0, 5.55, Z + 0.2)
    b.spawn(-5.0, 6.0); b.spawn(11.0, 1.5)


@model('factory', 9000, False, views=[dict(name='ext', az=35, el=14), dict(name='ext2', az=215, el=22)])
def factory(b):
    rng = b.rng
    X, Z = 14.0, 8.0; H = 8.0; t = 0.35
    b.box('concrete_dirty', (-X + 0.3, -0.06, -Z + 0.3), (X - 0.3, 0.04, Z - 0.3), maxe=7.0, hide=('-y',), cut=False)
    def iw(at, st=None):
        st = st or rng.choice(['dark', 'dark', 'broken', 'dark'])
        return dict(kind='window', at=at, w=2.4, h=3.6, sill=2.2, frame='lite', fmat='metal_dark', mull=(3, 4), style=st, lintel='concrete', sillmat='concrete', back=True, shards=5)
    b.rect_walls(-X, X, -Z, Z, 0, H, t, 'brick', 'brick', front=[iw(x) for x in (-11.0, -7.0, -3.0, 1.0)], back=[iw(x) for x in (-10.5, -6.5, -2.5, 1.5, 5.5, 9.5)],
                 left=[iw(z) for z in (-4.0, 0.0, 4.0)], right=[iw(-4.0), iw(0.0)], maxe=3.4, col=False, rebar=True)
    # brick pilasters + plinth + cornice
    for x in np.arange(-X, X + 0.1, 4.0):
        for s in (-1, 1):
            if s > 0 and x > 3: continue
            b.box('brick', (x - 0.3, 0, s * Z - (0 if s > 0 else 0.12)), (x + 0.3, H, s * Z + (0.12 if s > 0 else 0)), hide=('-y', '-z' if s > 0 else '+z'), maxe=4.2)
    for s in (-1, 1):
        b.box('concrete', (-X - 0.1, H, min(s * Z, s * (Z + 0.1)) - 0.3 * (s > 0)), (X + 0.1, H + 0.3, max(s * Z, s * (Z + 0.1)) + 0.3 * (s < 0)), maxe=7.2, cap='concrete_dirty')
    # sawtooth roof (north lights face -x)
    NT = 4; TW = 2 * X / NT
    for k in range(NT):
        x0 = -X + k * TW
        b.prism('corrugated', [(x0, H + 0.3), (x0 + TW, H + 0.3), (x0 + 0.02, H + 3.2)], 'z', -Z + 0.05, Z - 0.05, side_mats=[HID, 'corrugated', 'plastic_dark'], cap_mats=('brick', 'brick'), cap='metal_dark')
        for j in range(6):
            za = -Z + 0.5 + j * (2 * Z - 1.0) / 6; zc = za + (2 * Z - 1.0) / 6 - 0.15
            if rng.random() < 0.75:
                b.quad('glass', [(x0 - 0.03, H + 0.7, za), (x0 - 0.03, H + 0.7, zc), (x0 - 0.03, H + 2.7, zc), (x0 - 0.03, H + 2.7, za)], n=(-1, 0, 0))
            b.box('metal_dark', (x0 - 0.06, H + 0.6, za - 0.15), (x0, H + 2.8, za), hide=('+x', '-y'))
        b.box('metal_dark', (x0 - 0.06, H + 2.7, -Z + 0.3), (x0, H + 2.85, Z - 0.3), hide=('+x',)); b.box('metal_dark', (x0 - 0.06, H + 0.55, -Z + 0.3), (x0, H + 0.7, Z - 0.3), hide=('+x',))
        b.beam('metal_rust', (x0 + 0.3, H + 0.2, -Z + t), (x0 + 0.3, H + 0.2, Z - t), 0.2, 0.3, cut=False, hide=HE)
        b.beam('metal_rust', (x0 + 0.15, H + 3.0, 0), (x0 + TW, H + 0.25, 0), 0.15, 0.25, cut=False, hide=HE)
        b.cyl('metal_plate', (x0 + 3.5, H + 1.6, 3.5 - k), (x0 + 3.5, H + 2.5, 3.5 - k), 0.35, n=8); b.cyl('metal_plate', (x0 + 3.5, H + 2.5, 3.5 - k), (x0 + 3.5, H + 2.7, 3.5 - k), 0.5, 0.1, n=8)
    # office annex (front right), loading dock (front), roller doors
    ax0, ax1, az0, az1 = 5.0, 14.0, Z, Z + 6.0
    wa = lambda at, st='dark': dict(kind='window', at=at, w=1.5, h=1.5, sill=1.0, frame='lite', fmat='paint_white', mull=(1, 1), style=st, back=True, lintel='concrete', sillmat='concrete')
    for fl in range(2):
        b.rect_walls(ax0, ax1, az0 - 0.3, az1, fl * 3.2, fl * 3.2 + 3.2, 0.3, 'brick', HID, sides='flr',
                     front=[wa(6.5), wa(9.5, 'boarded' if fl == 0 else 'broken'), wa(12.5)] if fl else [wa(6.5, 'boarded'), wa(12.5), dict(kind='window', at=9.5, w=1.3, h=2.2, sill=0.1, style='boarded', frame=None, sillbox=False, boards=5, back=True)],
                     left=[wa(Z + 3.0)], right=[wa(Z + 3.0, 'broken')], maxe=3.4, col=False, rebar=True)
    b.box('concrete', (ax0 - 0.15, 6.4, az0), (ax1 + 0.15, 6.7, az1 + 0.15), maxe=4.6, mats={'+y': 'concrete_dirty'}, rebar=True)
    b.box('concrete', (8.6, 0, az1), (10.4, 0.1, az1 + 1.0), hide=('-y', '-z')); b.box('concrete', (8.4, 2.5, az1), (10.6, 2.62, az1 + 1.1), hide=('-z',))
    b.ac_unit(7.0, 6.7, Z + 2.0); b.ac_unit(11.5, 6.7, Z + 3.5, yaw=0.3)
    b.box('concrete', (-12.5, 0, Z), (3.5, 1.1, Z + 3.0), maxe=4.2, hide=('-y', '-z'), rebar=True, bevel=0.0)                 # dock
    for xd in (-10.0, -5.0, 0.0):
        b.box('corrugated', (xd - 1.7, 1.1, Z + 0.01), (xd + 1.7, 4.3, Z + 0.06), hide=('-z', '-y'), maxe=3.5); b.box('metal_dark', (xd - 1.85, 1.1, Z + 0.005), (xd - 1.7, 4.45, Z + 0.1), hide=('-z',)); b.box('metal_dark', (xd + 1.7, 1.1, Z + 0.005), (xd + 1.85, 4.45, Z + 0.1), hide=('-z',)); b.box('metal_dark', (xd - 1.7, 4.3, Z + 0.005), (xd + 1.7, 4.45, Z + 0.1), hide=('-z',))
        for sx in (-1.4, 1.4): b.box('rubber', (xd + sx - 0.15, 0.55, Z + 3.0), (xd + sx + 0.15, 1.05, Z + 3.12), hide=('-z',))
    Md = frame((-12.8, 5.3, Z), (1, 0, 0), (0, math.cos(0.12), math.sin(0.12)))
    b.box('corrugated', (0, 0, 0), (16.6, 0.08, 3.6), M=Md, maxe=4.2, cap='metal_dark', mats={'+x': 'metal_dark', '-x': 'metal_dark', '+z': 'metal_dark'})
    for xd in (-12.5, -7.5, -2.5, 3.2): b.cyl('metal_dark', (xd, 1.1, Z + 2.8), (xd, 4.95, Z + 2.8), 0.07, n=6)
    b.stairs('concrete', 3.5, 4.8, Z + 1.2, 1.1, 0.0, run_dir=1, tread=0.3, n=6, solid_to=0.0)
    # chimney stack with square plinth, hoops, flue duct
    cxp, czp = -10.5, -12.5
    b.box('brick', (cxp - 2.0, 0, czp - 2.0), (cxp + 2.0, 3.2, czp + 2.0), maxe=4.2, hide=('-y',), bevel=0.05); b.box('concrete', (cxp - 2.1, 3.2, czp - 2.1), (cxp + 2.1, 3.5, czp + 2.1), bevel=0.05)
    b.cyl('brick', (cxp, 3.5, czp), (cxp, 29.6, czp), 1.55, 0.98, n=16, segs=7, cap='concrete_dirty', cap_mat='plastic_dark')
    for yy in (9.0, 15.0, 21.0):
        rr = 1.55 - 0.6 * (yy - 3.5) / 27.5
        b.cyl('metal_rust', (cxp, yy, czp), (cxp, yy + 0.18, czp), rr + 0.04, n=16, cut=False)
    b.cyl('metal_rust', (cxp, 5.2, czp + 1.3), (cxp, 5.2, -Z + 0.1), 0.6, n=10, caps=(False, False))
    for zz in (-10.0,): b.box('metal_rust', (cxp - 0.5, 0, zz - 0.08), (cxp + 0.5, 4.6, zz + 0.08), hide=('-y',))
    b.ladder(cxp + 1.6, czp, 3.5, 14.0, yaw=PI / 2)
    # yard tanks + pipe rack on the right side
    for k, zz in enumerate((-5.0, -1.5)):
        b.cyl('metal_plate', (X + 2.2, 0.5, zz), (X + 2.2, 5.5 - k, zz), 1.3, n=12); b.cyl('metal_plate', (X + 2.2, 5.5 - k, zz), (X + 2.2, 6.0 - k, zz), 1.3, 0.3, n=12); b.cyl('concrete', (X + 2.2, 0, zz), (X + 2.2, 0.5, zz), 1.5, n=12)
    b.rod('metal_rust', [(X + 2.2, 5.8, -5.0), (X + 2.2, 7.2, -5.0), (X - 0.2, 7.2, -5.0)], r=0.12, n=6); b.rod('metal_rust', [(X + 0.9, 3.0, -1.5), (X - 0.1, 3.0, -1.5)], r=0.12, n=6)
    b.col_box((X + 0.8, 0, -6.4), (X + 3.6, 6.0, -0.1))
    # damage: front-left roof/wall corner bitten out, chimney top sliced, hole in the roof
    b.bite((-15.0, 9.0, 9.0), 6.2, scale=(1, 1.0, 1), rebar=10)
    b.ray_cut((-16.0, 24.5, czp - 3.0), (-5.0, 30.5, czp + 3.0), 2.6, rebar=0)
    b.bite((6.0, 11.5, -3.0), 3.4, scale=(1.3, 0.8, 1.2), scorch=0.9, rebar=0)
    b.rubble_mound(-14.4, 9.2, 3.2, 2.6, 0.8, n=11); b.rubble_mound(-11.0, 4.5, 2.4, 2.0, 0.5, y=0.04); b.rubble_mound(cxp + 2.8, czp + 1.0, 2.0, 1.6, 0.5)
    b.chunks(14, -18.5, -10.5, 5.5, 12.5, mats=('brick', 'concrete', 'corrugated'), smax=0.9); b.chunks(6, cxp + 1.5, cxp + 5.0, czp - 1.5, czp + 3.0, mats=('brick',), smax=0.6)
    # colliders (non-enterable solids)
    b.col_box((-X, 0, -Z), (X, H + 3.2, Z)); b.col_box((ax0, 0, Z), (ax1, 6.7, az1)); b.col_box((-12.5, 0, Z), (3.5, 1.1, Z + 3.0)); b.col_box((3.5, 0, Z), (4.8, 1.1, Z + 3.0))
    b.col_box((-12.8, 5.1, Z), (3.8, 5.8, Z + 3.6)); b.col_box((cxp - 2.0, 0, czp - 2.0), (cxp + 2.0, 3.5, czp + 2.0)); b.col_box((cxp - 1.3, 3.5, czp - 1.3), (cxp + 1.3, 27.0, czp + 1.3))
    b.col_box((cxp - 0.6, 4.6, czp + 1.3), (cxp + 0.6, 5.8, -Z)); b.col_box((cxp - 0.5, 0, -10.08), (cxp + 0.5, 4.6, -9.92))
    for xd in (-12.5, -7.5, -2.5, 3.2): b.col_box((xd - 0.08, 1.1, Z + 2.72), (xd + 0.08, 5.1, Z + 2.88))
    b.col_box((-17.4, 0, 6.8), (-11.6, 0.8, 11.6))
    b.light('fire', 0.0, 0.0, Z + 6.0)


def oct_col(b, x, z, r, y0, y1):
    k = r * math.cos(PI / 8)
    b.col_box((x - k, y0, z - k * 0.4142), (x + k, y1, z + k * 0.4142)); b.col_box((x - k * 0.4142, y0, z - k), (x + k * 0.4142, y1, z + k))
    b.cols.append({'c': [round(x, 3), round((y0 + y1) / 2, 3), round(z, 3)], 'h': [round(k, 3), round((y1 - y0) / 2, 3), round(k * 0.4142, 3)], 'yaw': round(PI / 4, 4)})
    b.cols.append({'c': [round(x, 3), round((y0 + y1) / 2, 3), round(z, 3)], 'h': [round(k, 3), round((y1 - y0) / 2, 3), round(k * 0.4142, 3)], 'yaw': round(-PI / 4, 4)})


def ring_rail(b, cx, cy, cz, r, n=16, h=1.05, mat='metal_dark', skip=()):
    pts = [(cx + r * math.cos(2 * PI * k / n), cy, cz + r * math.sin(2 * PI * k / n)) for k in range(n + 1)]
    for k in range(n):
        if k in skip: continue
        a, c = np.array(pts[k]), np.array(pts[k + 1])
        b.box(mat, (a[0] - 0.02, cy, a[2] - 0.02), (a[0] + 0.02, cy + h, a[2] + 0.02), hide=('-y',))
        b.beam(mat, a + (0, h, 0), c + (0, h, 0), 0.04, 0.04, hide=HE); b.beam(mat, a + (0, h * 0.5, 0), c + (0, h * 0.5, 0), 0.03, 0.03, hide=HE)


@model('silo_tank', 4000, False, views=[dict(name='ext', az=30, el=14), dict(name='ext2', az=200, el=28)])
def silo_tank(b):
    R = 3.2
    tanks = [(-4.2, 0.0, 11.0), (4.2, 0.0, 9.0)]
    b.box('concrete', (-9.2, -0.06, -5.2), (9.2, 0.12, 5.2), maxe=4.7, hide=('-y',), cut=False)
    for (a, c) in (((-9.2, -5.2), (9.2, -4.95)), ((-9.2, 4.95), (9.2, 5.2)), ((-9.2, -4.95), (-8.95, 4.95)), ((8.95, -4.95), (9.2, 1.0)), ((8.95, 2.8), (9.2, 4.95))):      # bund wall with a gap
        b.box('concrete', (a[0], 0.12, a[1]), (c[0], 0.75, c[1]), maxe=4.7, hide=('-y',), rebar=True); b.col_box((a[0], 0, a[1]), (c[0], 0.75, c[1]))
    for i, (tx, tz, th) in enumerate(tanks):
        b.cyl('concrete', (tx, 0.12, tz), (tx, 0.5, tz), R + 0.25, n=16)
        b.cyl('metal_plate' if i == 0 else 'metal_rust', (tx, 0.5, tz), (tx, th, tz), R, n=16, segs=4, cap='plastic_dark', cap_mat='plastic_dark')
        b.cyl('metal_plate' if i == 0 else 'metal_rust', (tx, th, tz), (tx, th + 0.9, tz), R, 0.5, n=16, cap='plastic_dark')
        b.cyl('metal_dark', (tx, th + 0.9, tz), (tx, th + 1.25, tz), 0.5, 0.35, n=8)
        for yy in np.arange(2.6, th - 0.5, 2.1):
            b.cyl('metal_dark', (tx, yy, tz), (tx, yy + 0.08, tz), R + 0.03, n=16, caps=(False, False))
        ring_rail(b, tx, th, tz, R - 0.12, n=16, skip=(0, 8) if i == 0 else (8, 3, 4, 5))
        oct_col(b, tx, tz, R + 0.1, 0, th + 0.9)
        b.cyl('metal_rust', (tx - 0.0, 1.0, tz + R - 0.1), (tx, 1.0, tz + R + 0.7), 0.16, n=8); b.cyl('paint_red', (tx, 0.75, tz + R + 0.45), (tx, 1.25, tz + R + 0.45), 0.2, n=8)
    # caged ladder up tank A, catwalk A -> B (B is lower: short stair), manifold pipes
    b.ladder(-4.2 - R - 0.12, 0.0, 0.3, 12.1, yaw=-PI / 2)
    b.box('metal_dark', (-4.2 + R - 0.3, 10.95, -0.55), (4.2 - R + 0.9, 11.02, 0.55)); b.col_box((-1.3, 10.9, -0.6), (1.9, 12.1, 0.6))
    b.railing([(-4.2 + R - 0.2, 11.02, -0.5), (4.2 - R + 0.85, 11.02, -0.5)], h=1.05, post=1.2); b.railing([(-4.2 + R - 0.2, 11.02, 0.5), (4.2 - R + 0.85, 11.02, 0.5)], h=1.05, post=1.2)
    b.stairs('metal_dark', -0.45, 0.45, 0, 0, 0, n=1) if False else None
    b.beam('metal_dark', (4.2 - R + 0.85, 10.98, 0), (4.2 - R + 2.4, 9.95, 0), 0.9, 0.06)
    b.beam('metal_dark', (0.3, 10.95, 0), (0.3, 0.12, 0), 0.14, 0.14, hide=HE); b.col_box((0.2, 0, -0.1), (0.4, 10.95, 0.1))
    b.rod('metal_rust', [(-4.2, 1.0, R + 0.7), (-4.2, 1.0, 4.2), (4.2, 1.0, 4.2), (4.2, 1.0, R + 0.7)], r=0.16, n=8)
    b.rod('metal_rust', [(0.0, 1.0, 4.2), (0.0, 1.0, 5.6), (0.0, 0.1, 5.6)], r=0.16, n=8)
    for xx in (-2.0, 2.0): b.box('concrete', (xx - 0.2, 0.12, 4.0), (xx + 0.2, 0.84, 4.4), hide=('-y',))
    b.col_box((-4.5, 0, 4.0), (4.5, 1.2, 4.4))
    # damage: tank B ruptured by a heat ray, scorched, rim torn
    b.bite((7.6, 5.4, 2.6), 3.0, scale=(1, 1.25, 1), rebar=0)
    b.bite((3.0, 10.6, -2.8), 1.9, rebar=0)
    b.rubble_mound(7.6, 3.2, 1.8, 1.4, 0.3, mat='dirt'); b.chunks(7, 5.5, 10.5, 2.0, 6.5, mats=('metal_rust', 'metal_plate', 'concrete'), smax=0.6)
    b.light('fire', 8.0, 0.12, 3.6)


@model('crane', 7000, False, views=[dict(name='ext', az=55, el=10), dict(name='ext2', az=235, el=18)], footprint=[10.5, 30.0])
def crane(b):
    LX, LZ = 8.0, 6.5            # leg positions (+-)
    PT = 20.0                    # portal top
    YB = 23.0                    # boom / girder level (underside)
    col = 'paint_yellow'
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * LX, sz * LZ
            b.box(col, (x - 0.55, 1.5, z - 0.55), (x + 0.55, PT, z + 0.55), maxe=4.7, hide=('-y',), cap='metal_dark', rebar=True)
            b.box('metal_dark', (x - 2.2, 0.55, z - 0.5), (x + 2.2, 1.5, z + 0.5), bevel=0.06, cut=False)                       # bogie beam
            for k in (-1.7, -0.6, 0.6, 1.7):
                b.cyl('metal_dark', (x + k, 0.32, z - 0.22), (x + k, 0.32, z + 0.22), 0.32, n=10, cut=False)
            b.col_box((x - 2.2, 0, z - 0.55), (x + 2.2, 1.5, z + 0.55)); b.col_box((x - 0.55, 1.5, z - 0.55), (x + 0.55, PT, z + 0.55))
    for sz in (-1, 1):
        b.box('metal_rust', (-LX - 3, 0.0, sz * LZ - 0.08), (LX + 3, 0.16, sz * LZ + 0.08), hide=('-y',), cut=False, maxe=6.0)   # rails
        b.box(col, (-LX, 3.2, sz * LZ - 0.45), (LX, 4.3, sz * LZ + 0.45), maxe=4.1, cap='metal_dark', hide=HE); b.col_box((-LX, 3.2, sz * LZ - 0.45), (LX, 4.3, sz * LZ + 0.45))
        b.box(col, (-LX, PT - 1.4, sz * LZ - 0.5), (LX, PT, sz * LZ + 0.5), maxe=4.1, cap='metal_dark', hide=HE)
        b.beam(col, (-LX, 4.3, sz * LZ), (0, PT - 1.4, sz * LZ), 0.4, 0.4, hide=HE, cap='metal_dark'); b.beam(col, (LX, 4.3, sz * LZ), (0, PT - 1.4, sz * LZ), 0.4, 0.4, hide=HE, cap='metal_dark')
    for sx in (-1, 1):
        b.box(col, (sx * LX - 0.5, PT - 1.4, -LZ), (sx * LX + 0.5, PT, LZ), maxe=4.5, cap='metal_dark', hide=('-z', '+z'))
        b.beam(col, (sx * LX, 11.0, -LZ), (sx * LX, 11.0, LZ), 0.5, 0.5, hide=HE, cap='metal_dark')
        b.beam(col, (sx * LX, 11.0, -LZ), (sx * LX, PT - 1.4, LZ), 0.35, 0.35, hide=HE, cap='metal_dark')
    # girders: back reach z=-15 .. hinge z=17, then boom (broken, drooping) to z=30
    GX = 2.4
    for sx in (-1, 1):
        b.box(col, (sx * GX - 0.45, YB, -15.0), (sx * GX + 0.45, YB + 1.7, 17.0), maxe=4.6, cap='metal_dark', rebar=True)
        for z in (-LZ, LZ):
            b.box(col, (sx * GX - 0.5, PT, z - 0.6), (sx * GX + 0.5, YB, z + 0.6), cap='metal_dark')
    for z in np.arange(-14.0, 17.1, 5.0):
        b.box(col, (-GX + 0.45, YB + 0.3, z - 0.2), (GX - 0.45, YB + 1.0, z + 0.2), hide=HE, cap='metal_dark')
    for sx in (-1, 1):
        b.box('metal_dark', (sx * (GX + 0.45), YB + 1.6, -15.0), (sx * (GX + 1.35), YB + 1.66, 17.0), maxe=8.2)                    # walkways
        b.railing([(sx * (GX + 1.32), YB + 1.66, -15.0), (sx * (GX + 1.32), YB + 1.66, 17.0)], h=1.0, post=4.0, rails=1)
    Mb = TR(0, YB + 0.85, 17.4, pitch=0.95)          # drooping outer boom
    for sx in (-1, 1):
        b.box(col, (sx * GX - 0.45, -0.85, 0), (sx * GX + 0.45, 0.85, 13.0), M=Mb, maxe=4.6, cap='metal_dark', rebar=True)
    for z in (2.0, 7.0, 12.5):
        b.box(col, (-GX + 0.45, -0.4, z - 0.2), (GX - 0.45, 0.3, z + 0.2), M=Mb, hide=HE, cap='metal_dark')
    # A-frame, stays
    AP = (0.0, 36.0, 4.0)
    for sx in (-1, 1):
        b.beam(col, (sx * GX, YB + 1.7, LZ + 0.2), (sx * 0.6, AP[1], AP[2]), 0.6, 0.6, hide=HE, cap='metal_dark')
        b.beam(col, (sx * GX, YB + 1.7, -LZ), (sx * 0.6, AP[1], AP[2]), 0.45, 0.45, hide=HE, cap='metal_dark')
        b.rod('metal_dark', [(sx * 0.6, AP[1], AP[2]), (sx * GX, YB + 1.7, -14.5)], r=0.09, n=4)
        b.rod('metal_dark', [(sx * 0.6, AP[1], AP[2]), (sx * GX, YB + 1.7, 15.5)], r=0.09, n=4)
        tip = P4(Mb, (sx * GX, 0.85, 9.0))
        b.rod('metal_dark', [(sx * 0.6, AP[1], AP[2]), (sx * 1.2, 29.0, 12.0), (sx * 1.6 + 0.8, 22.0, 15.0 + sx), tuple(tip)], r=0.07, n=4)     # snapped forestay hanging
    b.box(col, (-0.9, AP[1] - 0.4, AP[2] - 0.5), (0.9, AP[1] + 0.5, AP[2] + 0.5), cut=False); b.box('emit_red', (-0.1, AP[1] + 0.5, AP[2] - 0.1), (0.1, AP[1] + 0.75, AP[2] + 0.1), cut=False)
    # machinery house, trolley + cab, hook block
    b.box('paint_white', (-3.6, YB + 1.75, -14.0), (3.6, YB + 6.0, -5.5), maxe=4.3, cap='metal_dark', mats={'+y': 'corrugated'}, bevel=0.0)
    for z in (-12.5, -9.8, -7.0):
        for sx in (-1, 1):
            b.box('plastic_dark', (sx * 3.6 - 0.02, YB + 3.4, z - 0.6), (sx * 3.6 + 0.02, YB + 4.6, z + 0.6))
    b.box('metal_dark', (-3.8, YB + 6.0, -14.2), (3.8, YB + 6.15, -5.3)); b.box('metal_plate', (-1.0, YB + 2.0, -14.06), (0.0, YB + 4.1, -14.0))
    b.box('metal_dark', (-GX - 0.3, YB - 0.5, 8.0), (GX + 0.3, YB, 11.5), cut=False)                                                 # trolley
    b.box('paint_white', (GX + 0.5, YB - 3.2, 8.6), (GX + 2.9, YB - 0.6, 11.0), cut=False, bevel=0.06, mats={'+z': 'glass', '-y': 'metal_dark'})
    b.box('metal_dark', (GX + 0.4, YB - 0.6, 8.5), (GX + 3.0, YB - 0.45, 11.1), cut=False)
    for sx in (-1.6, 1.6):
        for sz in (8.6, 10.9):
            b.rod('metal_dark', [(sx, YB - 0.5, sz), (sx, 13.2, sz + 0.0)], r=0.04, n=3)
    b.box(col, (-3.2, 12.6, 8.4), (3.2, 13.2, 11.1), cut=False, bevel=0.05)
    for sx in (-3.1, 3.1):
        for sz in (8.5, 11.0): b.box('metal_dark', (sx - 0.12, 12.2, sz - 0.12), (sx + 0.12, 12.6, sz + 0.12), cut=False)
    # access: ladder + platforms on the land-side left leg, stair to girder
    b.ladder(-LX - 0.6, -LZ, 1.5, PT, yaw=-PI / 2)
    for yy in (7.0, 13.0, PT):
        b.box('metal_dark', (-LX - 1.6, yy - 0.06, -LZ - 0.8), (-LX - 0.55, yy, -LZ + 0.8), cut=False)
        b.railing([(-LX - 1.57, yy, -LZ + 0.78), (-LX - 1.57, yy, -LZ - 0.78)], h=1.0, post=1.6, rails=1)
    b.box('paint_white', (LX + 0.56, 5.0, LZ - 0.45), (LX + 0.6, 6.2, LZ + 0.45)); b.box('paint_red', (-LX - 0.6, 5.0, LZ - 0.45), (-LX - 0.56, 6.2, LZ + 0.45))            # blank ID plates
    # damage: heat ray through the boom hinge, gouge across machinery house corner
    b.bite((0.0, YB + 0.8, 17.6), 2.4, scale=(2.2, 1.1, 0.75), rebar=10)
    b.bite((4.6, YB + 6.3, -14.6), 3.0, rebar=6)
    b.bite((-9.2, 12.0, 7.4), 1.5, scale=(1, 1.5, 1), rebar=3)
    b.col_box((-LX - 0.6, PT - 1.4, -LZ - 0.6), (LX + 0.6, PT, LZ + 0.6)); b.col_box((-4.0, YB, -15.0), (4.0, YB + 6.2, 17.0)); b.col_box((-3.3, 12.2, 8.3), (3.3, 13.3, 11.2))
    b.col_box((-3.0, 13.0, 17.4), (3.0, 24.0, 26.0))
    b.light('lamp', 0, AP[1] + 0.6, AP[2])


@model('water_tower', 3000, False, views=[dict(name='ext', az=30, el=8), dict(name='ext2', az=210, el=22)])
def water_tower(b):
    B0, B1, HT = 3.4, 2.5, 15.0
    R = 3.7
    lv = [0.3, 5.2, 10.1, HT]
    def leg(sx, sz, y):
        f = y / HT
        r = B0 + (B1 - B0) * f
        return np.array((sx * r, y, sz * r))
    corners = [(1, 1), (1, -1), (-1, -1), (-1, 1)]
    for (sx, sz) in corners:
        b.box('concrete', (sx * B0 - 0.5, 0, sz * B0 - 0.5), (sx * B0 + 0.5, 0.4, sz * B0 + 0.5), hide=('-y',), bevel=0.04, cut=False)
        b.col_box((sx * B0 - 0.5, 0, sz * B0 - 0.5), (sx * B0 + 0.5, 2.0, sz * B0 + 0.5))
        b.beam('metal_rust', leg(sx, sz, 0.3), leg(sx, sz, HT + 0.4), 0.32, 0.32, cap='metal_rust', hide=HE, maxe=5.2)
    for i in range(3):
        for k in range(4):
            a, c = corners[k], corners[(k + 1) % 4]
            b.beam('metal_rust', leg(*a, lv[i + 1] - 0.1), leg(*c, lv[i + 1] - 0.1), 0.2, 0.2, hide=HE, cap='metal_rust')
            if (i, k) == (1, 0):          # snapped brace hanging
                p = leg(*a, lv[i + 1] - 0.2)
                b.rod('metal_rust', [p, p + (-0.6, -3.6, -1.2)], r=0.05, n=4); continue
            b.rod('metal_rust', [leg(*a, lv[i] + 0.2), leg(*c, lv[i + 1] - 0.2)], r=0.05, n=4)
            b.rod('metal_rust', [leg(*c, lv[i] + 0.2), leg(*a, lv[i + 1] - 0.2)], r=0.05, n=4)
    # tank: conical bottom, drum, conical roof, balcony
    b.cyl('metal_plate', (0, HT - 2.2, 0), (0, HT + 0.3, 0), 0.6, R, n=16, cap='plastic_dark', cap_mat='plastic_dark')
    b.cyl('metal_plate', (0, HT + 0.3, 0), (0, HT + 5.3, 0), R, n=16, segs=3, cap='plastic_dark', cap_mat='plastic_dark')
    b.cyl('metal_rust', (0, HT + 5.3, 0), (0, HT + 6.9, 0), R + 0.12, 0.25, n=16, cap='plastic_dark')
    b.cyl('metal_dark', (0, HT + 6.9, 0), (0, HT + 7.6, 0), 0.25, 0.04, n=6)
    for yy in (HT + 0.3, HT + 2.0, HT + 3.7, HT + 5.2):
        b.cyl('metal_dark', (0, yy, 0), (0, yy + 0.1, 0), R + 0.03, n=16, caps=(False, False))
    b.cyl('metal_dark', (0, HT + 0.2, 0), (0, HT + 0.28, 0), R + 0.95, n=16, cap_mat='metal_dark')
    ring_rail(b, 0, HT + 0.28, 0, R + 0.9, n=16, skip=(5, 6))
    b.cyl('metal_rust', (0, 0, 0), (0, HT - 2.2, 0), 0.5, n=10, segs=2, caps=(False, False)); b.cyl('concrete', (0, 0, 0), (0, 0.5, 0), 0.9, n=10)
    b.col_box((-0.6, 0, -0.6), (0.6, HT, 0.6))
    b.cyl('paint_red', (0.75, 0.9, 0), (1.1, 0.9, 0), 0.22, n=8); b.rod('metal_rust', [(0.5, 0.9, 0), (1.5, 0.9, 0), (1.5, 0.1, 0)], r=0.1, n=6)
    # ladder up one leg to the balcony, then up the drum
    Ml = frame(leg(1, 1, 0.4) + (0.25, 0, 0.25), leg(1, 1, HT) - leg(1, 1, 0.4), (1, 0, 1))
    for s in (-1, 1): b.box('metal_dark', (0, -0.02, s * 0.22 - 0.02), (HT - 0.3, 0.02, s * 0.22 + 0.02), M=Ml, hide=HE)
    for k in range(1, 36): b.box('metal_dark', (k * 0.41 - 0.012, -0.012, -0.22), (k * 0.41 + 0.012, 0.012, 0.22), M=Ml, hide=('-z', '+z'))
    b.ladder((R + 0.08) * 0.7071, (R + 0.08) * 0.7071, HT + 0.3, HT + 5.6, yaw=PI / 4)
    # damage
    b.bite((2.9, HT + 3.0, 3.4), 2.3, scale=(1, 1.15, 1), rebar=0)
    b.chunks(6, 2.5, 6.5, 2.0, 6.0, mats=('metal_rust', 'metal_plate'), smax=0.7)
    b.col_box((-R - 0.9, HT - 2.2, -R - 0.9), (R + 0.9, HT + 6.9, R + 0.9))
    b.light('fire', -1.8, 0, 1.6)


@model('radio_tower', 6000, True, views=[dict(name='ext', az=35, el=6), dict(name='ext2', az=30, el=22, target=(1.5, 2.5, 0), rad=7.5), dict(name='int', az=10, el=60, clip_y=2.9, ortho=True, target=(4.6, 0, 0), rad=4.5)])
def radio_tower(b):
    MX = -3.2                     # mast centre
    B0, B1, HT = 2.3, 0.45, 54.0
    NS = 12; SH = HT / NS
    BEND = 10                     # sections >= BEND lean over
    Mk = TR(MX, BEND * SH, 0, yaw=0.5, pitch=0.0, roll=-0.75) @ TR(-MX, -BEND * SH, 0)
    hw = lambda y: B0 + (B1 - B0) * (y / HT)
    corners = [(1, 1), (1, -1), (-1, -1), (-1, 1)]
    def pt(c, y):
        return np.array((MX + c[0] * hw(y), y, c[1] * hw(y)))
    for s in range(NS):
        y0, y1 = s * SH, (s + 1) * SH
        M = Mk if s >= BEND else None
        T = (lambda q: P4(Mk, q)) if s >= BEND else (lambda q: q)
        wl = 0.2 if s < 4 else 0.14 if s < 8 else 0.1
        for k in range(4):
            a, c = corners[k], corners[(k + 1) % 4]
            b.beam('metal_bare', T(pt(a, y0)), T(pt(a, y1)), wl, wl, hide=HE, cap='metal_dark', rebar=False)
            b.beam('metal_bare', T(pt(a, y1)), T(pt(c, y1)), wl * 0.6, wl * 0.6, hide=HE, cap='metal_dark')
            if s == BEND and k in (0, 1): continue
            b.beam('metal_bare', T(pt(a, y0)), T(pt(c, y1)), wl * 0.5, wl * 0.5, hide=HE, cap='metal_dark')
            if s < 6: b.beam('metal_bare', T(pt(c, y0)), T(pt(a, y1)), wl * 0.5, wl * 0.5, hide=HE, cap='metal_dark')
    for c in corners:
        b.box('concrete', (MX + c[0] * B0 - 0.45, 0, c[1] * B0 - 0.45), (MX + c[0] * B0 + 0.45, 0.5, c[1] * B0 + 0.45), hide=('-y',), bevel=0.04, cut=False)
    # antennas: drums, panels (on the folded top), top pole + beacon, cable ladder
    for (yy, ang, r) in ((27.0, 0.6, 0.9), (31.0, 2.4, 0.6), (33.5, 4.2, 1.1)):
        d = np.array((math.sin(ang), 0, math.cos(ang))); p0 = np.array((MX, yy, 0)) + d * (hw(yy) + 0.15)
        b.cyl('paint_white', p0, p0 + d * 0.45, r, n=12, cap_mat='paint_white'); b.cyl('metal_dark', p0 - d * 0.3, p0, 0.12, n=6)
    for k in range(6):
        ang = k * PI / 3; yy = 49.5
        q = (MX + math.sin(ang) * 0.95, yy, math.cos(ang) * 0.95)
        b.box('paint_white', (-0.15, -1.1, -0.06), (0.15, 1.1, 0.06), M=Mk @ TR(q[0], q[1], q[2], yaw=ang), cut=False)
    b.cyl('metal_bare', P4(Mk, (MX, HT, 0)), P4(Mk, (MX, HT + 6.0, 0)), 0.07, 0.03, n=6, cut=False)
    b.box('emit_red', (MX - 0.1, 36.0, -0.1), (MX + 0.1, 36.25, 0.1), M=TR(hw(36) + 0.2, 0, hw(36) + 0.2), cut=False)
    b.ladder(MX, 0.0, 0.5, 44.5, yaw=0.0, w=0.4, mat='metal_dark')
    b.box('metal_dark', (MX + 0.3, 0.5, -0.05), (MX + 0.5, 44.5, 0.05), maxe=9.0)                                        # cable tray
    b.box('metal_dark', (MX - 1.2, 35.9, -1.2), (MX + 1.2, 35.98, 1.2), cut=False); b.railing([(MX - 1.15, 35.98, -1.15), (MX + 1.15, 35.98, -1.15), (MX + 1.15, 35.98, 1.15), (MX - 1.15, 35.98, 1.15), (MX - 1.15, 35.98, -1.15)], h=1.0, post=2.3, rails=1)
    b.col_box((MX - B0 - 0.2, 0, -B0 - 0.2), (MX + B0 + 0.2, 45.0, B0 + 0.2))
    tipc = P4(Mk, (MX, 50.0, 0))
    b.col_box((tipc[0] - 3.5, 45.0, tipc[2] - 3.0), (tipc[0] + 3.5, 53.0, tipc[2] + 3.0))
    # equipment hut (enterable)
    hx0, hx1, hz0, hz1 = 2.4, 6.8, -1.9, 1.9
    t = 0.2
    b.box('concrete', (hx0 + 0.02, -0.06, hz0 + 0.02), (hx1 - 0.02, FLOOR, hz1 - 0.02), hide=('-y',), maxe=2.3, cut=False)
    b.box('concrete', (hx0 - 0.3, -0.06, hz1), (hx1 + 0.3, 0.03, hz1 + 1.3), hide=('-y', '-z'), cut=False, maxe=3.0)
    b.rect_walls(hx0, hx1, hz0, hz1, 0, 3.2, t, 'concrete', 'plaster',
                 front=[D(3.7, 1.5, 2.3, lmat='metal_plate', fmat='metal_dark', leaf='open')], right=[W(0.0, 1.0, 0.6, 2.0, frame='lite', fmat='metal_dark', style='dark', nocol=True)], maxe=2.3, rebar=True)
    b.box('concrete', (hx0 - 0.25, 3.0, hz0 - 0.25), (hx1 + 0.25, 3.22, hz1 + 0.45), maxe=2.6, mats={'+y': 'concrete_dirty', '-y': 'plaster'}, rebar=True)
    b.box('metal_plate', (5.6, 0.5, hz1), (6.5, 1.3, hz1 + 0.35), bevel=0.02, hide=('-z',)); b.box('metal_dark', (5.7, 2.0, hz1 + 0.005), (6.4, 2.5, hz1 + 0.05), hide=('-z',))
    b.ac_unit(hx1 + 0.55, 0, -0.8, yaw=PI / 2); b.col_box((hx1, 0, -1.4), (hx1 + 1.1, 0.8, -0.2))
    b.box('metal_dark', (MX + 0.3, 3.3, -0.2), (hx0 + 0.5, 3.36, 0.2), maxe=6.0); b.box('metal_dark', (0.0, 0, -0.05), (0.1, 3.3, 0.05), hide=('-y',)); b.col_box((0.0, 0, -0.05), (0.1, 3.3, 0.05))
    b.shelf(hx0 + t + 0.02, hz0 + t + 0.02, hx0 + t + 0.62, 0.3, h=2.1, n=5, load=0.9); b.shelf(4.4, hz0 + t + 0.02, 6.5, hz0 + t + 0.6, h=2.1, n=5, load=0.9)
    b.table(5.9, 0.9, 1.0, 0.6, 0.75, yaw=PI / 2); b.box('plastic_dark', (5.7, 0.8, 0.6), (6.1, 1.05, 1.1)); b.box('emit_warm', (5.72, 1.06, 0.62), (5.78, 1.09, 0.68))
    # damage
    b.bite((MX + 1.4, BEND * SH + 0.2, 0.5), 1.2, rebar=0, colgap=False)
    b.bite((7.4, 3.6, -2.5), 1.6, rebar=4, colgap=False)
    b.rubble_mound(7.4, -2.6, 1.3, 1.0, 0.3); b.chunks(5, 6.4, 8.8, -4.0, -1.6, mats=('concrete', 'concrete_dirty'), smax=0.4)
    b.wall_colliders()
    b.col_box((hx0 - 0.25, 3.0, hz0 - 0.25), (hx1 + 0.25, 3.22, hz1 + 0.45))
    b.door(3.7, hz1 - 0.1, 0)
    b.loot('tool', 5.4, -1.0, 0); b.loot('crate', 3.6, -1.3, 0); b.loot('medical', 6.3, -0.4, -PI / 2) if False else None
    b.light('lamp', 5.75, 1.08, 0.65)
    b.spawn(4.4, 0.6)


@model('pier', 3000, True, views=[dict(name='ext', az=30, el=16), dict(name='ext2', az=205, el=30)], footprint=[10.0, 3.6])
def pier(b):
    X, Z = 10.0, 3.0
    b.ground_holes = [(-1e4, -1e4, 1e4, 1e4)]
    b.prev_ground = -3.0
    b.extra['deck_y'] = 0.0; b.extra['water_y_hint'] = -2.5
    for sz in (-1, 1):
        b.box('concrete', (-X, -0.7, sz * Z - (0.6 if sz > 0 else 0)), (X, 0.0, sz * Z + (0.6 if sz < 0 else 0)), maxe=2.6, rebar=True)
        b.box('wood_dark', (-X + 0.3, 0.12, sz * (Z - 0.3) - 0.11), (X - 0.3, 0.3, sz * (Z - 0.3) + 0.11), maxe=5.0, cap='wood_dark')             # bull rail
        for x in np.arange(-X + 0.8, X, 2.3):
            b.box('wood_dark', (x - 0.15, 0.0, sz * (Z - 0.3) - 0.1), (x + 0.15, 0.12, sz * (Z - 0.3) + 0.1), hide=('-y', '+y'))
        b.col_box((-X, 0, sz * Z - (0.45 if sz > 0 else 0)), (X, 0.3, sz * Z + (0.45 if sz < 0 else 0)))
    b.box('wood_planks', (-X, -0.18, -Z + 0.6), (X, 0.0, Z - 0.6), maxe=1.7, hide=('-z', '+z'), cap='wood_dark', rebar=False)
    for x in (-8.0, -4.0, 0.0, 4.0, 8.0):
        b.box('concrete_dirty', (x - 0.45, -1.3, -Z + 0.1), (x + 0.45, -0.18, Z - 0.1), maxe=3.0, hide=('+y',), cut=False)
        for sz in (-1, 1):
            b.cyl('concrete_dirty', (x, -6.5, sz * 2.3), (x, -1.3, sz * 2.3), 0.33, n=8, segs=2, caps=(False, False), cut=False)
            b.cyl('metal_rust', (x, -2.9, sz * 2.3), (x, -2.2, sz * 2.3), 0.37, n=8, caps=(False, False), cut=False)
    for z in (-1.5, 0.0, 1.5):
        b.beam('wood_dark', (-X, -0.33, z), (X, -0.33, z), 0.2, 0.3, hide=HE, cut=False, maxe=10.0)
    # bollards, fenders, ladder, lamp post, cleats
    for (x, sz) in ((-7.0, 1), (0.5, 1), (7.5, 1), (-3.5, -1), (5.0, -1)):
        z = sz * (Z - 0.32)
        b.cyl('metal_dark', (x, 0.3, z), (x, 0.72, z), 0.17, 0.14, n=10, cut=False); b.cyl('metal_dark', (x, 0.72, z), (x, 0.86, z), 0.26, 0.2, n=10, cut=False); b.cyl('metal_dark', (x, 0.3, z), (x, 0.34, z), 0.28, n=10, cut=False)
        b.col_box((x - 0.26, 0.3, z - 0.26), (x + 0.26, 0.86, z + 0.26))
    for (x, sz) in ((-8.5, 1), (-4.5, 1), (3.0, 1), (9.0, 1), (-7.0, -1), (1.0, -1), (8.0, -1)):
        z = sz * (Z + 0.02)
        b.cyl('rubber', (x, -0.75, z), (x, -0.75, z + sz * 0.26), 0.42, n=10, cut=False); b.rod('metal_rust', [(x, -0.35, z + sz * 0.13), (x, 0.05, z + sz * 0.05)], r=0.02)
    b.ladder(-1.5, Z + 0.06, -3.4, 0.55, yaw=0.0, mat='metal_rust')
    b.cyl('metal_dark', (6.2, 0.0, -Z + 0.85), (6.2, 4.6, -Z + 0.85), 0.07, 0.05, n=8); b.rod('metal_dark', [(6.2, 4.6, -Z + 0.85), (6.2, 4.75, -Z + 1.5)], r=0.04, n=5)
    b.box('metal_dark', (6.05, 4.68, -Z + 1.4), (6.35, 4.78, -Z + 1.9)); b.box('emit_warm', (6.1, 4.66, -Z + 1.45), (6.3, 4.68, -Z + 1.85)); b.col_box((6.1, 0, -Z + 0.75), (6.3, 4.6, -Z + 0.95))
    b.crate(-8.6, -1.6, 0.9, 0.8, y=0.0); b.crate(-8.5, -0.5, 0.7, 0.6, yaw=0.3, mat='plastic_dark', y=0.0)
    for k in range(3): b.cyl('rubber', (3.6 + 0.02 * k, 0.11 + 0.21 * k, 1.5), (3.6 + 0.02 * k, 0.31 + 0.21 * k, 1.5), 0.36, n=10, cut=False)
    b.col_box((3.2, 0, 1.1), (4.0, 0.75, 1.9))
    b.rod('rubber', [(0.5, 0.74, Z - 0.32), (0.9, 0.05, Z - 1.0), (2.2, 0.04, Z - 1.4), (2.8, 0.05, Z - 0.9)], r=0.035, n=4)
    # damage: heat-ray bite out of one outer corner (blocked off by collider)
    b.bite((10.6, 0.3, 3.5), 2.3, scale=(1, 0.9, 1), rebar=8, colgap=False)
    b.col_box((8.3, 0, 1.2), (X, 0.9, Z))
    b.loot('crate', -9.3, 0.9, PI / 2, y=0.0); b.loot('tool', 2.0, -2.2, 0, y=0.0)
    b.light('lamp', 6.2, 4.6, -Z + 1.65)
    b.spawn(-6.0, 0.0, y=0.0)


@model('overpass', 6000, False, views=[dict(name='ext', az=25, el=14), dict(name='ext2', az=205, el=24)], footprint=[17.0, 7.0])
def overpass(b):
    Z = 5.6; SO = 5.0; TOP = 6.3          # soffit, deck top
    XB = 5.0                               # break line
    def deck(x0, x1, M=None, cutit=True):
        prof = [(-Z, TOP), (Z, TOP), (Z, TOP - 0.35), (Z - 1.6, SO), (-Z + 1.6, SO), (-Z, TOP - 0.35)]
        p = b.prism('concrete', prof, 'x', x0, x1, side_mats=['asphalt', 'concrete', 'concrete', 'concrete_dirty', 'concrete', 'concrete'], M=M, rebar=True, cut=cutit)
        for sz in (-1, 1):
            pr = [(sz * Z, TOP), (sz * (Z - 0.45), TOP), (sz * (Z - 0.3), TOP + 0.3), (sz * (Z - 0.22), TOP + 0.9), (sz * (Z - 0.05), TOP + 0.9)]
            b.prism('concrete', pr, 'x', x0, x1, M=M, rebar=True, cut=cutit, side_mats=[HID, 'concrete', 'concrete', 'concrete', 'concrete'])
            b.box('paint_white', (x0 + 0.1, TOP, sz * (Z - 0.85)), (x1 - 0.1, TOP + 0.008, sz * (Z - 0.7)), M=M, hide=('-y',), cut=cutit)
        for xx in np.arange(x0 + 1.0, x1 - 2.0, 6.0):
            b.box('paint_white', (xx, TOP, -0.08), (xx + 3.0, TOP + 0.008, 0.08), M=M, hide=('-y',), cut=cutit)
    def pier_(x, h=SO, stub=False):
        b.box('concrete', (x - 0.8, 0, -1.5), (x + 0.8, h - 1.3 if not stub else h, 1.5), maxe=2.2, hide=('-y',), rebar=True, bevel=0.12 if False else 0.0)
        if not stub:
            b.prism('concrete', [(-1.5, h - 1.3), (1.5, h - 1.3), (Z - 1.2, h - 0.5), (Z - 1.2, h), (-Z + 1.2, h), (-Z + 1.2, h - 0.5)], 'x', x - 0.9, x + 0.9, rebar=True, cap_mats=('concrete', 'concrete'))
            for sz in (-2.8, 2.8): b.box('rubber', (x - 0.4, h - 0.02, sz - 0.4), (x + 0.4, h + 0.0, sz + 0.4)) if False else None
        b.cyl('metal_dark', (x + 0.86, 0, 1.2), (x + 0.86, h - 1.3 if not stub else h, 1.2), 0.07, n=6, caps=(False, False))
        b.col_box((x - 0.8, 0, -1.5), (x + 0.8, h if stub else SO, 1.5))
    deck(-15.0, XB)
    pier_(-10.0); pier_(2.0)
    b.box('concrete', (-10.9, 0, -2.0), (-9.1, 0.25, 2.0), hide=('-y',), cut=False); b.box('concrete', (1.1, 0, -2.0), (2.9, 0.25, 2.0), hide=('-y',), cut=False)
    b.box('metal_dark', (-4.2, TOP - 0.02, -Z + 0.5), (-4.0, TOP + 0.012, Z - 0.5), hide=('-y',))                # expansion joint
    # collapsed span: two cracked pieces hinged down from the break to the ground
    a1, a2 = math.radians(24), math.radians(41)
    L1, L2 = 6.2, 6.0
    M1 = TR(XB + 0.4, TOP - 0.25, 0, roll=-a1) @ TR(0, -TOP, 0)
    e1 = P4(M1, (L1, TOP, 0))
    M2 = TR(e1[0] + 0.25, e1[1] - 0.35, 0.3, yaw=0.06, roll=-a2) @ TR(0, -TOP, 0)
    deck(0.0, L1, M=M1, cutit=True); deck(0.0, L2, M=M2, cutit=True)
    pier_(13.6, h=2.6, stub=True)
    b.box('concrete', (-0.9, -0.5, -4.2), (0.9, 0.5, 4.2), M=TR(15.6, 0.7, 0.4, yaw=0.2, roll=0.5), cut=False, maxe=3.0, rebar=False)      # fallen cap beam
    # lamp posts, cantilever sign (blank), drain pipes
    for (x, bend) in ((-12.0, 0.0), (-1.0, 0.35)):
        M = TR(x, TOP + 0.9, -Z + 0.14, roll=bend)
        b.cyl('metal_dark', P4(M, (0, 0, 0)), P4(M, (0, 7.5, 0)), 0.09, 0.06, n=6, cut=False); b.rod('metal_dark', [P4(M, (0, 7.5, 0)), P4(M, (0, 7.9, 1.8))], r=0.05, n=5)
        b.box('metal_dark', (-0.15, 7.85, 1.5), (0.15, 7.95, 2.3), M=M, cut=False)
    b.box('emit_warm', (-12.1, TOP + 0.9 + 7.83, -Z + 0.14 + 1.6), (-11.9, TOP + 0.9 + 7.85, -Z + 0.14 + 2.2), cut=False)
    b.cyl('metal_bare', (-7.0, TOP + 0.9, Z - 0.14), (-7.0, TOP + 6.4, Z - 0.14), 0.14, n=8, cut=False); b.beam('metal_bare', (-7.0, TOP + 5.9, Z - 0.14), (-7.0, TOP + 5.9, -1.0), 0.2, 0.2, cut=False)
    b.box('paint_green_mil', (-7.12, TOP + 4.6, -0.6), (-7.04, TOP + 6.6, 4.6), cut=False, bevel=0.02); b.box('paint_white', (-7.14, TOP + 4.75, -0.45), (-7.12, TOP + 6.45, 4.45), cut=False, hide=('+x',)) if False else None
    b.box('metal_dark', (-7.3, 0, Z - 0.5), (-6.7, 0.0, Z + 0.2)) if False else None
    # damage: scorched bite at the break + through the first slab, rubble at the toe
    b.bite((XB + 0.6, TOP + 0.6, -1.0), 2.6, scale=(0.75, 1.0, 2.6), rebar=22)
    b.bite((e1[0] + 0.3, e1[1], 3.4), 1.9, scale=(0.8, 1, 1.2), rebar=8)
    b.bite((-15.6, TOP, 4.8), 1.6, rebar=4)
    b.rubble_mound(15.8, -1.0, 3.2, 4.6, 0.8, n=11, yaw=0.0); b.rubble_mound(10.2, 4.8, 2.0, 1.8, 0.5); b.rubble_mound(7.0, -3.4, 2.2, 1.8, 0.45)
    b.chunks(22, 5.5, 18.5, -6.5, 6.5, mats=('concrete', 'concrete_dirty', 'asphalt'), smax=1.0)
    # colliders: standing deck, stepped boxes under/over the collapsed pieces
    b.col_box((-15.0, SO, -Z), (XB, TOP + 0.9, Z))
    for k in range(5):
        xa = XB + 0.4 + k * 2.2; xb = xa + 2.2
        f0 = (xa - XB) / 11.0; f1 = (xb - XB) / 11.0
        top0 = TOP * (1 - f0); top1 = max(0.3, TOP * (1 - f1))
        bot = max(0.0, top1 - 1.9)
        b.col_box((xa, bot if bot > 2.0 else 0.0, -Z), (xb, top0 + 0.5, Z))
    b.col_box((14.4, 0, -4.4), (18.0, 0.9, 4.4))
    b.light('fire', -4.0, 0, 2.5)

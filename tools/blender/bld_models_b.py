"""Urban models: apartment_a, apartment_b, office_ruin, parking_deck, subway_entrance."""
import math
import numpy as np
from bld_lib import *
from bld_common import *


def apartment(b, variant):
    rng = b.rng
    t = 0.3
    X, Z = 9.0, 7.0
    G0 = 3.4; FH = 3.0; NF = 5
    TOP = G0 + NF * FH
    # ---------------- ground floor
    b.box('tiles_floor', (-X + 0.02, -0.06, -Z + 0.02), (2.0, FLOOR, Z - 0.02), maxe=2.4, hide=('-y',), cut=False)
    gw = dict(frame='full', fmat='metal_dark', sillmat='concrete', lintel='concrete')
    bd = dict(style='boarded', nocol=True, frame=None, sillmat='concrete')
    b.rect_walls(-X, X, -Z, Z, 0, G0, t, 'concrete', 'plaster',
                 front=[D(0, 1.8, 2.5, fmat='metal_dark', lmat='metal_dark', leaf='open', fw=0.07), W(-4.5, 1.6, 1.5, 1.0, **gw), W(-7.3, 1.6, 1.5, 1.0, style='empty', **gw),
                        W(4.5, 1.6, 1.5, 1.0, **bd), W(7.3, 1.6, 1.5, 1.0, **bd)],
                 back=[D(-3.4, 1.5, 2.3, lmat='metal_plate', fmat='metal_dark', leaf='ajar'), W(-6.8, 1.6, 1.5, 1.0, **gw), W(1.5, 1.2, 1.0, 1.5, **bd), W(5.5, 1.6, 1.5, 1.0, **bd)],
                 left=[W(-3.5, 1.6, 1.5, 1.0, **gw), W(3.5, 1.6, 1.5, 1.0, style='empty', **gw)],
                 right=[W(-3.5, 1.6, 1.5, 1.0, **bd), W(3.5, 1.6, 1.5, 1.0, **bd)], maxe=2.3, rebar=True)
    # lobby / flat partitions
    b.wall((-2.0, Z - t), (-2.0, -Z + t), 0, G0 - 0.2, 0.15, 'plaster', 'plaster', [G(4.2, 1.6, 2.3)], caps=(False, False), top=False, maxe=2.6, band=False)
    b.wall((2.0, -0.2), (2.0, Z - t), 0, G0 - 0.2, 0.15, 'plaster', 'plaster', [], caps=(False, False), top=False, maxe=2.6)
    b.wall((2.0, -0.2), (-1.85, -0.2), 0, G0 - 0.2, 0.15, 'plaster', 'plaster', [], caps=(False, False), top=False, maxe=2.6)
    b.wall((-X + t, 0.8), (-2.15, 0.8), 0, G0 - 0.2, 0.12, 'plaster', 'plaster', [G(-5.6, 1.8, 2.3)], caps=(False, False), top=False, maxe=2.6, band=False)
    # lift doors + blocked stair in lobby
    for xx in (-0.9, 0.9):
        b.box('metal_plate', (xx - 0.55, FLOOR, -0.2), (xx + 0.55, 2.2, -0.14), hide=('-z', '-y')); b.box('metal_dark', (xx - 0.02, FLOOR, -0.14), (xx + 0.02, 2.2, -0.13))
        b.box('metal_dark', (xx - 0.65, 2.2, -0.2), (xx + 0.65, 2.32, -0.12), hide=('-z',))
    b.box('metal_plate', (1.3, FLOOR + 0.9, 3.0), (1.85, 2.0, 5.2), hide=('+x',), bevel=0.02)                                   # mail boxes
    for k in range(3): b.box('metal_dark', (1.29, 1.2 + 0.27 * k, 3.05), (1.3, 1.22 + 0.27 * k, 5.15))
    b.col_box((1.3, 0.9, 3.0), (1.85, 2.0, 5.2))
    b.box('concrete', (-1.2, 2.75, Z), (1.2, 2.95, Z + 1.6), bevel=0.03, hide=('-z',), maxe=2.0)                                  # entrance canopy
    b.box('concrete', (-1.3, 0, Z), (1.3, 0.035, Z + 1.4), hide=('-y', '-z'))
    # flat furniture
    b.sofa(-7.9, 4.4, 2.0, yaw=PI / 2); b.table(-5.4, 4.6, 1.1, 0.6, 0.45, col=False)
    b.shelf(-4.4, 0.95, -2.6, 1.35, h=1.9, mat='wood_dark', board='wood_dark')
    b.counter(-8.68, -6.68, -5.0, -6.08); b.table(-6.4, -3.4, 1.3, 0.8, yaw=0.2, over=True)
    b.box('fabric', (-4.6, FLOOR, -2.2), (-2.6, 0.5, -0.2), bevel=0.05, hide=('-y',)); b.col_box((-4.6, 0, -2.2), (-2.6, 0.5, -0.2))
    b.crate(-2.5, 6.2, 0.6, mat='cardboard', col=False); b.crate(-8.3, 0.2, 0.7, col=False)
    # ---------------- upper floors
    xs = [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5]; zs = [-5.25, -1.75, 1.75, 5.25]
    def win(at, front=False):
        r = rng.random()
        st = 'dark' if r < 0.55 else 'broken' if r < 0.85 else 'boarded'
        return dict(kind='window', at=at, w=1.4, h=1.5, sill=0.95, style=st, frame='lite', fmat='paint_white', mull=(1, 0) if front else (0, 0), shards=3,
                    sillbox=front or rng.random() < 0.0, back=True)
    for f in range(NF):
        y0 = G0 + f * FH; y1 = y0 + FH
        fr = [win(x, True) for x in xs]
        for k in (1, 4):                      # balcony doors
            fr[k] = dict(kind='window', at=xs[k], w=1.4, h=2.2, sill=0.15, style=rng.choice(['dark', 'broken']), frame='lite', fmat='paint_white', mull=(1, 0), sillbox=False, back=True)
        b.rect_walls(-X, X, -Z, Z, y0, y1, t, 'brick', 'plaster' if (variant == 'b' or f >= 2) else HID, front=fr, back=[win(x) for x in xs],
                     left=[win(z) for z in zs], right=[win(z) for z in zs], maxe=3.2, col=False, top=(f == NF - 1), rebar=True)
        b.box('concrete', (-X + t, y0 - 0.2, -Z + t), (X - t, y0, Z - t), maxe=6.2, rebar=True, mats={'-y': 'plaster'})               # floor slab
        b.box('concrete', (-X - 0.04, y0 - 0.22, Z - 0.02), (X + 0.04, y0 + 0.02, Z + 0.05), hide=('-z',), maxe=9.1)                  # band (front)
        b.box('concrete', (-X - 0.04, y0 - 0.22, -Z - 0.05), (X + 0.04, y0 + 0.02, -Z + 0.02), hide=('+z',), maxe=9.1)
        for sx in (-1, 1):
            b.box('concrete', (min(sx * (X - 0.02), sx * (X + 0.05)), y0 - 0.22, -Z + 0.02), (max(sx * (X - 0.02), sx * (X + 0.05)), y0 + 0.02, Z - 0.02), hide=('-z', '+z'), maxe=7.1)
        for k in (1, 4):                      # balconies
            xc = xs[k]
            b.box('concrete', (xc - 1.3, y0 - 0.02, Z), (xc + 1.3, y0 + 0.14, Z + 1.2), hide=('-z',), rebar=True)
            if rng.random() < 0.8:
                b.box('metal_dark', (xc - 1.3, y0 + 0.2, Z + 1.14), (xc + 1.3, y0 + 1.1, Z + 1.18))
                for sx in (-1, 1): b.box('metal_dark', (xc + sx * 1.28 - 0.02, y0 + 0.2, Z), (xc + sx * 1.28 + 0.02, y0 + 1.1, Z + 1.14), hide=('-z', '+z'))
            else:
                b.railing([(xc - 1.28, y0 + 0.14, Z + 0.02), (xc - 1.28, y0 + 0.14, Z + 1.16), (xc + 0.6, y0 + 0.14, Z + 1.16)], h=1.0, post=1.3, rails=1)
        # partitions seen through damage
        if variant == 'b' or f >= 3:
            b.box('plaster', (-X + t, y0, -0.1), (X - t, y1 - 0.2, 0.05), hide=('-y', '+y', '-x', '+x'), maxe=9.0)
            for xx in (-3.0, 3.0, 6.0 if variant == 'b' else -6.0):
                b.box('plaster', (xx - 0.07, y0, -Z + t), (xx + 0.07, y1 - 0.2, Z - t), hide=('-y', '+y', '-z', '+z'), maxe=7.0)
    # ---------------- roof
    b.box('concrete_dirty', (-X + t, TOP - 0.2, -Z + t), (X - t, TOP, Z - t), maxe=3.5, rebar=True, mats={'-y': 'plaster'})
    PH = TOP + 0.9
    b.rect_walls(-X, X, -Z, Z, TOP, PH, t, 'brick', 'concrete', maxe=4.6, col=False, top=False, rebar=True)
    for (a, c) in (((-X - 0.05, PH, Z - t - 0.05), (X + 0.05, PH + 0.1, Z + 0.05)), ((-X - 0.05, PH, -Z - 0.05), (X + 0.05, PH + 0.1, -Z + t + 0.05)),
                   ((-X - 0.05, PH, -Z + t + 0.05), (-X + t + 0.05, PH + 0.1, Z - t - 0.05)), ((X - t - 0.05, PH, -Z + t + 0.05), (X + 0.05, PH + 0.1, Z - t - 0.05))):
        b.box('concrete', a, c, maxe=4.6)
    b.box('brick', (-2.0, TOP, -5.5), (2.0, TOP + 2.7, -1.0), maxe=2.6, hide=('-y',), mats={'+y': 'concrete_dirty'}, rebar=True)       # stair bulkhead
    b.box('metal_plate', (-0.5, TOP, -1.0), (0.5, TOP + 2.1, -0.95), hide=('-z', '-y'))
    b.box('concrete', (-2.15, TOP + 2.7, -5.65), (2.15, TOP + 2.85, -0.85), maxe=3.0)
    for (tx, tz) in ((5.5, -3.5),):                                                                                                    # water tank
        for sx in (-0.8, 0.8):
            for sz in (-0.8, 0.8):
                b.box('metal_rust', (tx + sx - 0.05, TOP, tz + sz - 0.05), (tx + sx + 0.05, TOP + 1.2, tz + sz + 0.05), hide=('-y', '+y'))
        b.cyl('metal_rust', (tx, TOP + 1.2, tz), (tx, TOP + 3.2, tz), 1.25, n=12, rebar=False); b.cyl('metal_rust', (tx, TOP + 3.2, tz), (tx, TOP + 3.7, tz), 1.3, 0.1, n=12)
    b.ac_unit(-5.5, TOP, 2.5, 1.4, 1.0, 0.9); b.ac_unit(-6.0, TOP, -3.5, 1.2, 1.0, 0.9, yaw=0.4); b.ac_unit(3.0, TOP, 3.5, 1.2, 1.0, 0.8)
    b.cyl('metal_dark', (0.5, TOP + 2.85, -3.0), (0.5, TOP + 6.5, -3.0), 0.04, n=5)
    for k in range(3): b.box('metal_dark', (0.5 - 0.5 + 0.1 * k, TOP + 5.2 + 0.4 * k, -3.02), (0.5 + 0.5 - 0.1 * k, TOP + 5.23 + 0.4 * k, -2.98))
    for xx in (-X + 0.5, X - 0.5):
        b.cyl('metal_dark', (xx, 0, -Z - 0.08), (xx, TOP, -Z - 0.08), 0.06, n=6, caps=(False, False))
    # fire escape on the left side
    for f in range(1, NF + 1):
        y = G0 + f * FH - FH + 0.02
        if f >= 1:
            b.box('metal_dark', (-X - 1.1, y - 0.06, -3.0), (-X, y, 0.4), hide=('+x',))
            b.box('metal_dark', (-X - 1.1, y + 0.15, -3.0), (-X - 1.06, y + 1.0, 0.4), hide=())
            if f < NF:
                b.beam('metal_dark', (-X - 0.55, y, -2.7), (-X - 0.55, y + FH, 0.1), 0.6, 0.06)
    # ---------------- damage
    if variant == 'a':
        b.bite((-9.8, TOP + 1.0, -7.6), 5.2, scale=(1, 1.1, 1), rebar=8)                       # roof corner, back-left
        b.ray_cut((2.0, 14.2, 11.0), (12.5, 10.6, 3.0), 2.3, rebar=6)                           # diagonal gouge through the front-right corner
        b.rubble_mound(-10.0, -7.4, 2.4, 2.0, 0.6); b.rubble_mound(9.6, 7.6, 2.2, 1.8, 0.5)
        b.chunks(10, -12.5, -8, -10, -5, mats=('brick', 'concrete', 'concrete_dirty')); b.chunks(9, 7, 12, 6, 10.5, mats=('brick', 'concrete', 'concrete_dirty'))
        b.col_box((-X, G0 - 0.2, -Z), (X, PH, Z))
    else:
        b.bite((11.5, 13.5, 9.0), 8.6, scale=(1.0, 1.45, 1.0), rebar=16, seg=18, rings=12)      # whole front-right corner sheared off
        b.bite((-9.5, 12.0, 7.6), 2.6, scale=(1, 1.3, 1), rebar=3)
        b.rubble_mound(10.0, 8.2, 3.6, 3.0, 0.9, n=11); b.rubble_mound(6.0, 9.0, 2.4, 1.8, 0.5); b.rubble_mound(10.8, 3.6, 1.8, 2.6, 0.5)
        b.chunks(10, 4.5, 14, 2.5, 12.5, mats=('brick', 'concrete', 'concrete_dirty'), smax=0.9)
        b.col_box((7.6, 0, 6.0), (12.4, 0.9, 10.4))
        b.box('concrete', (-1.6, -0.1, -0.1), (1.6, 0.1, 0.1), M=TR(9.5, 1.3, 9.0, yaw=0.6, pitch=0.5, roll=0.3), cut=False, maxe=2.0)
        # stepped collider approximation of the remaining upper volume
        b.col_box((-X, G0 - 0.2, -Z), (1.0, PH, Z)); b.col_box((1.0, G0 - 0.2, -Z), (X, PH, -0.5))
        b.col_box((1.0, G0 - 0.2, -0.5), (5.2, PH, 3.6)); b.col_box((1.0, G0 - 0.2, 3.6), (X, 6.6, Z)); b.col_box((5.2, G0 - 0.2, -0.5), (X, 8.2, 3.6))
    b.wall_colliders()
    b.prune_cols((2.0, 0, -Z), (X, G0, Z)); b.prune_cols((-1.85, 0, -Z), (X, G0, -0.2))
    b.col_box((2.0, 0, -Z), (X, G0, Z)); b.col_box((-1.85, 0, -Z), (2.0, G0, -0.2))
    for sx in (-1.05, 1.05): b.col_box((sx - 0.15, 2.75, Z), (sx + 0.15, 2.95, Z + 1.6)) if False else None
    b.door(0, Z - 0.15, 0); b.door(-3.4, -Z + 0.15, PI)
    b.loot('locker', 1.55, 1.2, -PI / 2); b.loot('food', -6.8, -5.7, 0) if False else b.loot('food', -4.2, -6.2, 0)
    b.loot('medical', -8.3, -1.6, PI / 2); b.loot('weapon', -2.6, 2.2, -PI / 2); b.loot('crate', -8.3, 6.2, PI / 2) if False else b.loot('crate', -6.2, 6.3, PI)
    b.light('fire', 0, FLOOR, 3.0)
    b.spawn(0, 4.6); b.spawn(-5.6, 3.2)


AV = [dict(name='ext', az=32, el=14), dict(name='ext2', az=212, el=24), dict(name='int', az=10, el=60, clip_y=3.1, ortho=True, rad=13, target=(-3, 0, 0))]


@model('apartment_a', 10000, True, views=AV)
def apartment_a(b):
    apartment(b, 'a')


@model('apartment_b', 10000, True, views=AV)
def apartment_b(b):
    apartment(b, 'b')


@model('office_ruin', 12000, True, views=[dict(name='ext', az=32, el=10), dict(name='ext2', az=215, el=20), dict(name='int', az=10, el=60, clip_y=4.2, ortho=True, rad=13)])
def office_ruin(b):
    rng = b.rng
    X = 8.0
    G0 = 4.6; FH = 3.6; NF = 10          # 4.6 + 10*3.6 = 40.6
    SK = 7                               # floors >= SK are skeleton only
    cols = [-8.0, -4.0, 0.0, 4.0, 8.0]
    TOP = G0 + NF * FH
    # ---- structure: perimeter columns, core, slabs
    for x in cols:
        for z in cols:
            if abs(x) < 8 and abs(z) < 8: continue
            h = TOP - rng.choice([0, 0, 1.2, 3.6, 4.8]) if not (x == 8 and z == 8) else TOP - 9
            b.box('concrete', (x - 0.3, 0, z - 0.3), (x + 0.3, h, z + 0.3), maxe=7.5, hide=('-y',), rebar=True)
            if z == 8 or abs(x) == 8 and abs(z) == 8: b.col_box((x - 0.3, 0, z - 0.3), (x + 0.3, G0, z + 0.3))
    b.box('concrete', (-3.0, 0, -3.5), (3.0, TOP - 5.0, 2.5), maxe=6.5, hide=('-y',), rebar=True)                  # core
    b.col_box((-3.0, 0, -3.5), (3.0, G0, 2.5))
    for xx in (-1.6, 0.0, 1.6):                                                                                     # lift doors
        b.box('metal_plate', (xx - 0.6, FLOOR, 2.5), (xx + 0.6, 2.3, 2.54), hide=('-z', '-y')); b.box('metal_dark', (xx - 0.015, FLOOR, 2.54), (xx + 0.015, 2.3, 2.55))
    b.box('metal_dark', (-2.4, 2.3, 2.5), (2.4, 2.5, 2.56), hide=('-z',))
    for f in range(NF + 1):
        y = G0 + f * FH
        if f < SK:
            b.box('concrete', (-X + 0.05, y - 0.3, -X + 0.05), (X - 0.05, y, X - 0.05), maxe=5.4 if f else 2.1, rebar=True, mats={'-y': 'plaster', '+y': 'concrete_dirty'})
        else:
            # skeleton: beams + scraps of slab
            for x in cols:
                b.beam('metal_rust', (x, y - 0.25, -X), (x, y - 0.25, X), 0.3, 0.5, cap='metal_rust', maxe=8.5)
            for z in cols:
                b.beam('metal_rust', (-X, y - 0.25, z), (X, y - 0.25, z), 0.3, 0.5, cap='metal_rust', maxe=8.5)
            if f < NF:
                qx = rng.choice([(-8, -8), (-8, 0), (0, -8), (-4, -4)])
                b.box('concrete', (qx[0], y - 0.02, qx[1]), (qx[0] + 8, y + 0.2, qx[1] + 8), maxe=4.2, rebar=True, mats={'-y': 'plaster', '+y': 'concrete_dirty'})
    # ---- curtain wall on floors 0..SK-1
    for f in range(SK):
        y0 = G0 + f * FH; y1 = y0 + FH
        for side in range(4):
            M = TR(yaw=side * PI / 2) @ TR(0, 0, X)
            b.box('metal_plate', (-X, y0 - 0.45, -0.02), (X, y0 + 0.75, 0.12), M=M, maxe=4.1, hide=('-z',), cap='metal_dark')       # spandrel
            for k in range(8):
                xa = -X + 2.0 * k
                r = rng.random()
                dmg = 0.25 + 0.5 * (f / SK)
                if r > dmg:
                    p = b.part(M=M, closed=False)
                    p.face([(xa + 0.05, y0 + 0.75, 0.05), (xa + 1.95, y0 + 0.75, 0.05), (xa + 1.95, y1 - 0.45, 0.05), (xa + 0.05, y1 - 0.45, 0.05)], 'glass')
                elif r > dmg * 0.5:
                    p = b.part(M=M, closed=False)
                    for s in range(3):
                        u = xa + rng.uniform(0.05, 1.3); w = rng.uniform(0.3, 0.6); h = rng.uniform(0.3, 1.2)
                        if s % 2: p.face([(u, y0 + 0.75, 0.05), (u + w, y0 + 0.75, 0.05), (u + w * 0.5, y0 + 0.75 + h, 0.05)], 'glass')
                        else: p.face([(u + w, y1 - 0.45, 0.05), (u, y1 - 0.45, 0.05), (u + w * 0.4, y1 - 0.45 - h, 0.05)], 'glass')
                if k > 0:
                    b.box('metal_dark', (xa - 0.04, y0 + 0.75, 0.0), (xa + 0.04, y1 - 0.45, 0.14), M=M, hide=('-y', '+y', '-z'), cap='metal_dark')
    # ---- ground floor lobby
    b.box('tiles_floor', (-X + 0.02, -0.06, -X + 0.02), (X - 0.02, FLOOR, X - 0.02), maxe=1.7, hide=('-y',), cut=False)
    b.box('concrete', (-X - 0.6, -0.06, X), (X + 0.6, 0.03, X + 2.4), maxe=4.5, hide=('-y', '-z'), cut=False)
    t = 0.3
    b.wall((-X + 0.3, -X + 0.02), (X - 0.3, -X + 0.02), 0, G0 - 0.3, t, 'concrete', 'plaster', [D(5.8, 1.6, 2.3, lmat='metal_plate', fmat='metal_dark', leaf='ajar')], maxe=2.7, caps=(False, False), top=False, rebar=True)
    for sx in (-1, 1):
        p0, p1 = ((sx * (X - 0.02), -X + 0.3), (sx * (X - 0.02), X - 0.3)) if sx > 0 else ((sx * (X - 0.02), X - 0.3), (sx * (X - 0.02), -X + 0.3))
        b.wall(p0, p1, 0, G0 - 0.3, t, 'concrete', 'plaster', [W(2.0, 3.0, 2.6, 0.5, frame='full', fmat='metal_dark', mull=(2, 0), shards=6), W(-4.2, 2.6, 2.6, 0.5, frame='full', fmat='metal_dark', mull=(1, 0), style='dark' if sx < 0 else 'broken')],
               maxe=2.7, caps=(False, False), top=False, rebar=True)
    # front: glazing frames between columns, revolving-door drum in the middle
    for k in range(4):
        xa, xb = cols[k] + 0.3, cols[k + 1] - 0.3
        b.box('metal_dark', (xa, 3.0, X - 0.1), (xb, 3.12, X + 0.02)); b.box('metal_dark', (xa, G0 - 0.42, X - 0.1), (xb, G0 - 0.3, X + 0.02))
        if k in (0, 3):
            b.box('concrete', (xa, 0, X - 0.2), (xb, 0.5, X + 0.05), hide=('-y',), maxe=2.0); b.col_box((xa, 0, X - 0.2), (xb, 0.5, X + 0.05))
            xm = (xa + xb) / 2
            b.box('metal_dark', (xm - 0.04, 0.5, X - 0.1), (xm + 0.04, 3.0, X + 0.02), hide=('-y', '+y'))
            p = b.part(closed=False)
            if k == 0: p.face([(xa, 0.5, X - 0.04), (xm - 0.04, 0.5, X - 0.04), (xm - 0.04, 3.0, X - 0.04), (xa, 3.0, X - 0.04)], 'glass')
            p.face([(xm + 0.04, 0.5, X - 0.04), (xm + 0.7, 0.5, X - 0.04), (xm + 0.3, 1.4, X - 0.04)], 'glass'); p.face([(xb - 0.9, 3.0, X - 0.04), (xb, 1.8, X - 0.04), (xb, 3.0, X - 0.04)], 'glass')
    b.cyl('metal_dark', (0, 2.6, X - 0.1), (0, 2.75, X - 0.1), 1.3, n=14, cut=False); b.cyl('metal_dark', (0, FLOOR, X - 0.1), (0, 2.6, X - 0.1), 0.05, n=6, cut=False)
    for a in (0.5, 2.1, 3.7):
        b.box('metal_dark', (0, FLOOR, -0.02), (1.25, 2.6, 0.02), M=TR(0, 0, X - 0.1, yaw=a), cut=False, mats={'+z': 'glass', '-z': 'glass'}, hide=('-y', '+y'))
    b.box('concrete', (-4.4, G0 - 1.1, X), (4.4, G0 - 0.85, X + 2.6), bevel=0.04, hide=('-z',), maxe=3.0, rebar=True)        # entrance canopy
    for sx in (-4.0, 4.0):
        b.cyl('metal_dark', (sx, 0, X + 2.3), (sx, G0 - 1.1, X + 2.3), 0.09, n=8); b.col_box((sx - 0.1, 0, X + 2.2), (sx + 0.1, G0 - 1.1, X + 2.4))
    # reception + furniture
    b.counter(-2.6, 4.3, 2.6, 5.0, h=1.1, mat='wood_dark', top='concrete'); b.counter(-2.6, 3.4, -2.0, 4.3, h=1.1, mat='wood_dark', top='concrete')
    b.sofa(-6.2, 5.6, 2.2, yaw=PI / 2); b.sofa(6.2, 2.0, 2.2, yaw=-PI / 2); b.table(5.0, 5.6, 1.2, 0.7, 0.45, yaw=0.4, over=True, col=False)
    for (px, pz) in ((-6.6, -1.0), (6.6, 6.0)):
        b.box('concrete', (px - 0.45, FLOOR, pz - 0.45), (px + 0.45, 0.7, pz + 0.45), bevel=0.04, hide=('-y',), mats={'+y': 'dirt'}); b.col_box((px - 0.45, 0, pz - 0.45), (px + 0.45, 0.7, pz + 0.45))
    b.shelf(3.4, -7.6, 5.0, -7.15, h=1.9, n=4); b.crate(-6.6, -6.6, 0.8); b.crate(-5.6, -6.8, 0.6, mat='cardboard', col=False)
    for k in range(3):                         # fallen ceiling panels / facade panel
        b.box('plaster', (-0.6, 0, -0.6), (0.6, 0.03, 0.6), M=TR(rng.uniform(-6, 6), FLOOR + 0.05, rng.uniform(3.2, 7), yaw=rng.uniform(0, 3), roll=rng.uniform(-0.1, 0.1)), cut=False)
    b.box('metal_plate', (-1.0, 0, -0.06), (1.0, 2.6, 0.06), M=TR(10.4, 0.25, 4.0, yaw=0.4, pitch=1.4), cut=False)
    # ---- damage
    b.bite((9.5, TOP - 3.5, 9.5), 9.0, scale=(1, 1.2, 1), rebar=14, seg=16, rings=10)
    b.bite((-9.5, TOP + 1.0, -2.0), 6.5, scale=(1, 1.0, 1.3), rebar=8)
    b.ray_cut((-12, 23.5, 12.0), (12.0, 19.0, 5.5), 2.2, rebar=10)
    b.bite((-9.0, 12.5, -9.0), 3.2, rebar=6)
    b.rubble_mound(9.6, 9.6, 3.2, 2.8, 0.8, n=11); b.rubble_mound(-9.6, 4.0, 2.2, 3.0, 0.6); b.rubble_mound(-9.4, -9.4, 2.4, 2.2, 0.6)
    b.chunks(14, 6, 13, 6, 13, mats=('concrete', 'concrete_dirty', 'metal_plate'), smax=0.9); b.chunks(8, -12.5, -8.5, -11, 7, mats=('concrete', 'metal_plate', 'concrete_dirty'), smax=0.8)
    b.col_box((8.3, 0, 8.3), (11.6, 0.8, 11.6))
    b.wall_colliders()
    b.col_box((-X, G0 - 0.3, -X), (X, TOP, X))
    b.door(0, X - 0.1, 0); b.door(5.8, -X + 0.15, PI)
    b.loot('locker', -3.4, -1.0, -PI / 2)
    b.loot('medical', 0.0, 3.9, PI); b.loot('weapon', 3.4, -0.5, PI / 2); b.loot('crate', -7.0, -3.6, PI / 2); b.loot('tool', 1.5, -7.1, 0); b.loot('food', 7.1, -3.0, -PI / 2)
    b.light('fire', -4.6, FLOOR, 1.5)
    b.spawn(0, 6.2); b.spawn(5.2, -5.2)


@model('parking_deck', 6000, True, views=[dict(name='ext', az=30, el=18), dict(name='ext2', az=210, el=28)])
def parking_deck(b):
    X, Z = 16.0, 8.5
    DY = 3.15; DT = 0.4          # deck underside / thickness -> top at 3.55
    b.box('concrete', (-X, -0.06, -Z), (X, 0.03, Z), maxe=4.1, hide=('-y',), cut=False)
    cx = [-15.6, -7.8, 0.0, 7.8, 15.6]; cz = [-8.1, 0.0, 8.1]
    for x in cx:
        for z in cz:
            b.box('concrete', (x - 0.3, 0.03, z - 0.3), (x + 0.3, DY, z + 0.3), maxe=1.7, hide=('-y', '+y'), rebar=True)
            b.box('paint_yellow', (x - 0.31, 0.03, z - 0.31), (x + 0.31, 1.0, z + 0.31), hide=('-y', '+y'))
            b.col_box((x - 0.31, 0, z - 0.31), (x + 0.31, DY, z + 0.31))
    for z in cz:
        b.box('concrete', (-X, DY - 0.45, z - 0.25), (X, DY, z + 0.25), maxe=4.0, hide=('+y',), rebar=True)
    # deck: main part + landing strip at the ramp head
    RZ0, RZ1 = -Z, -4.4
    b.box('concrete', (-X, DY, RZ1), (X, DY + DT, Z), maxe=2.9, rebar=True, mats={'+y': 'asphalt'})
    b.box('concrete', (-X, DY, RZ0), (-7.0, DY + DT, RZ1), maxe=2.9, rebar=True, mats={'+y': 'asphalt'}, hide=('+z',))
    b.box('concrete', (11.5, DY, RZ0), (X, DY + DT, RZ1), maxe=2.9, rebar=True, mats={'+y': 'asphalt'}, hide=('+z',))
    # ramp: ground at x=11 up to deck at x=-7
    b.prism('concrete', [(11.0, 0.03), (-7.0, DY + DT), (-7.0, DY + DT - 0.45), (9.0, 0.03)], 'z', RZ0 + 0.35, RZ1 - 0.2, rebar=True)
    for k in range(4):
        xa = 11.0 - 4.5 * k; xb = xa - 4.5
        h0 = (DY + DT) * (k) / 4; h1 = (DY + DT) * (k + 1) / 4
        b.col_box((xb, max(0, h0 - 0.6) if k else 0, RZ0), (xa, h1, RZ1))
    b.box('concrete', (-7.0, 0.03, RZ1 - 0.2), (11.0, 1.0, RZ1), hide=('-y',), maxe=3.0)             # kerb wall beside ramp at ground
    # jersey barriers blocking the ramp foot
    for k, zz in enumerate((-7.6, -6.1)):
        Mj = TR(11.9 + 0.3 * k, 0.03, zz, yaw=PI / 2 + 0.15 * (k * 2 - 1))
        b.prism('concrete', [(-0.3, 0), (0.3, 0), (0.12, 0.8), (-0.12, 0.8)], 'x', -1.0, 1.0, M=Mj, cut=False)
    b.col_box((11.5, 0, -8.5), (12.6, 0.85, -5.0))
    # perimeter: ground-level low walls (back + sides), upper parapets all round
    def pwall(a, c, y0, y1):
        b.box('concrete', (min(a[0], c[0]), y0, min(a[1], c[1])), (max(a[0], c[0]), y1, max(a[1], c[1])), maxe=4.2, hide=('-y',), rebar=True)
    for (a, c) in (((-X, -Z), (X, -Z + 0.2)), ((-X, -Z + 0.2), (-X + 0.2, Z)), ((X - 0.2, -Z + 0.2), (X, 3.0))):
        pwall(a, c, 0.03, 1.05); b.col_box((a[0], 0, a[1]), (c[0], 1.05, c[1]))
    for (a, c) in (((-X, -Z), (X, -Z + 0.2)), ((-X, Z - 0.2), (X, Z)), ((-X, -Z + 0.2), (-X + 0.2, Z - 0.2)), ((X - 0.2, -Z + 0.2), (X, Z - 0.2))):
        pwall(a, c, DY + DT, DY + DT + 1.1)
        b.box('metal_dark', (a[0] + 0.07, DY + DT + 1.25, a[1] + 0.07), (c[0] - 0.07, DY + DT + 1.31, c[1] - 0.07))
    pwall((-7.0, RZ1 - 0.2), (11.5, RZ1), DY + DT, DY + DT + 1.1)
    # front: two vehicle entries, low wall between with height bar
    for (xa, xb) in ((-X + 0.3, -11.5), (-4.5, 4.5), (11.5, X - 0.3)):
        pwall((xa, Z - 0.2), (xb, Z), 0.03, 1.05); b.col_box((xa, 0, Z - 0.2), (xb, 1.05, Z))
    for xc in (-8.0, 8.0):
        b.box('paint_yellow', (xc - 3.4, 2.45, Z - 0.1), (xc + 3.4, 2.6, Z - 0.02)); b.rod('metal_dark', [(xc - 3.2, 2.6, Z - 0.06), (xc - 3.2, DY, Z - 0.06)], r=0.015); b.rod('metal_dark', [(xc + 3.2, 2.6, Z - 0.06), (xc + 3.2, DY, Z - 0.06)], r=0.015)
    # stair tower (solid)
    b.box('concrete', (-X - 3.0, 0, 3.5), (-X, 6.6, Z), maxe=3.4, hide=('-y',), rebar=True, mats={'+y': 'concrete_dirty'}); b.col_box((-X - 3.0, 0, 3.5), (-X, 6.6, Z))
    b.box('metal_plate', (-X - 2.0, 0.03, Z), (-X - 1.0, 2.1, Z + 0.04), hide=('-z', '-y')); b.box('metal_dark', (-X - 2.1, 2.1, Z), (-X - 0.9, 2.2, Z + 0.06), hide=('-z',))
    b.box('concrete', (-X - 3.1, 6.6, 3.4), (-X + 0.1, 6.75, Z + 0.1))
    # paint + wheel stops + lamps
    for x in np.arange(-13.0, 14.0, 2.6):
        b.box('paint_white', (x - 0.05, 0.03, 3.2), (x + 0.05, 0.036, 7.9), hide=('-y',), cut=False)
        b.box('paint_white', (x - 0.05, DY + DT, 3.2), (x + 0.05, DY + DT + 0.006, 7.9), hide=('-y',))
        b.box('concrete', (x + 0.7, 0.03, 7.3), (x + 1.9, 0.15, 7.5), hide=('-y',), cut=False)
    for x in (-10.0, 2.0, 12.0):
        b.cyl('metal_dark', (x, DY + DT, 0), (x, DY + DT + 4.5, 0), 0.07, n=6)
        b.box('metal_dark', (x - 0.9, DY + DT + 4.5, -0.12), (x + 0.9, DY + DT + 4.58, 0.12))
    b.box('emit_warm', (-10.6, DY + DT + 4.47, -0.08), (-10.2, DY + DT + 4.5, 0.08))
    for x in (-3.9, 3.9, 11.7):
        b.box('metal_plate', (x - 0.6, DY - 0.12, 3.9), (x + 0.6, DY - 0.06, 4.2))
    # damage
    b.bite((16.5, 4.4, 9.0), 5.6, scale=(1, 0.9, 1), rebar=12)
    b.bite((2.5, 3.6, 2.5), 2.9, scale=(1.2, 0.7, 1), scorch=0.9, rebar=12, colgap=False)
    b.rubble_mound(15.0, 7.6, 3.0, 2.4, 0.7, n=11); b.rubble_mound(2.5, 2.5, 2.4, 2.0, 0.5, y=0.03)
    b.chunks(12, 11, 18.5, 4, 10.5, mats=('concrete', 'concrete_dirty', 'asphalt'), smax=0.9); b.chunks(8, 0.5, 4.5, 0.8, 4.4, mats=('concrete', 'asphalt'), y=0.03)
    b.box('concrete', (-2.0, -0.2, -1.6), (2.0, 0.2, 1.6), M=TR(13.6, 0.9, 5.2, yaw=0.3, pitch=0.5, roll=-0.35), cut=False, maxe=2.2, mats={'+y': 'asphalt'})
    b.col_box((11.8, 0, 3.6), (15.4, 1.6, 6.8)); b.col_box((1.3, 0, 1.5), (3.7, 0.5, 3.5))
    b.col_box((-X, DY, -Z), (11.0, DY + DT + 1.1, Z)); b.col_box((11.0, DY, -Z), (X, DY + DT + 1.1, 3.0))
    b.cols = [c for c in b.cols if not (abs(c['c'][0] - 15.6) < 0.01 and abs(c['c'][2] - 8.1) < 0.01)]
    b.loot('crate', -15.4, -4.0, PI / 2); b.loot('tool', 14.0, -3.9, 0); b.loot('weapon', -15.4, 2.0, PI / 2)
    b.light('lamp', -10.4, DY + DT + 4.45, 0)
    b.spawn(-8.0, 4.0); b.spawn(6.0, -1.5)


@model('subway_entrance', 3000, True, views=[dict(name='ext', az=28, el=20), dict(name='ext2', az=200, el=38)])
def subway_entrance(b):
    HX = 1.7                      # half clear width of stair
    z_top, z_back = 3.2, -5.4
    D = -3.06                     # platform landing level
    b.ground_holes = [(-HX, z_back, HX, z_top)]
    b.extra['ground_hole'] = [-HX, z_back, HX, z_top]
    b.extra['stairs'] = {'top': [0, 0, z_top], 'bottom': [0, D, -2.2], 'width': 2 * HX}
    t = 0.3
    # stairs descend toward -Z
    zb = b.stairs('concrete', -HX, HX, z_top, 0.0, D, run_dir=-1, tread=0.3, n=18, side_mat=HID, solid_to=D - 0.3)
    b.box('tiles_floor', (-HX, D - 0.3, z_back - 2.2), (HX, D, zb), hide=('-y', '+z', '-x', '+x', '-z'), maxe=2.0, cut=False)
    for k in (4, 9, 14):          # nosing strips
        b.box('paint_yellow', (-HX + 0.02, -k * 0.17 + 0.001, z_top - k * 0.3 - 0.06), (HX - 0.02, -k * 0.17 + 0.006, z_top - k * 0.3), hide=('-y',), cut=False)
    # pit walls (tiled) + parapet above ground on three sides
    for sx in (-1, 1):
        b.box('tiles_floor', (sx * HX, D, z_back), (sx * (HX + t), 0.0, z_top), hide=('+x' if sx > 0 else '-x', '-y', '+y'), maxe=2.2, cut=False)
        b.box('concrete', (min(sx * HX, sx * (HX + t)), 0.0, z_back - t), (max(sx * HX, sx * (HX + t)), 1.0, z_top + 0.2), hide=('-y',), maxe=2.2, rebar=True)
        b.box('concrete', (min(sx * (HX - 0.04), sx * (HX + t + 0.04)), 1.0, z_back - t - 0.04), (max(sx * (HX - 0.04), sx * (HX + t + 0.04)), 1.08, z_top + 0.24), maxe=4.5)
        b.col_box((min(sx * HX, sx * (HX + t)), 0, z_back - t), (max(sx * HX, sx * (HX + t)), 1.1, z_top + 0.2))
        b.rod('metal_bare', [(sx * (HX - 0.1), 0.95, z_top), (sx * (HX - 0.1), 0.95 + D, zb)], r=0.025, n=5)        # handrail
        for k in range(4):
            zz = z_top - 0.2 - k * 1.7; yy = -(z_top - zz) / 0.3 * 0.17
            b.rod('metal_bare', [(sx * (HX - 0.1), yy + 0.95, zz), (sx * (HX - 0.02), yy + 0.9, zz)], r=0.015, n=4)
    b.box('concrete', (-HX, 0.0, z_back - t), (HX, 1.0, z_back), hide=('-y', '-x', '+x'), maxe=2.2, rebar=True)
    b.box('concrete', (-HX - 0.0, 1.0, z_back - t - 0.04), (HX + 0.0, 1.08, z_back + 0.04), maxe=4.5, hide=('-x', '+x'))
    b.col_box((-HX, 0, z_back - t), (HX, 1.1, z_back))
    b.box('tiles_floor', (-HX, 2.4 + D, z_back - 0.02), (HX, 0.0, z_back), hide=('-z', '-x', '+x', '+y'), maxe=2.2, cut=False)     # header wall above tunnel mouth
    # tunnel mouth: dark recess with half-lowered gate
    b.box('plastic_dark', (-HX, D, z_back - 2.2), (HX, D + 2.4, z_back - 2.18), cut=False)
    for sx in (-1, 1):
        b.box('concrete_dirty', (sx * HX, D, z_back - 2.2), (sx * (HX + 0.05), D + 2.4, z_back), hide=('+x' if sx > 0 else '-x', '-y', '+y', '-z', '+z'), cut=False)
    b.box('concrete_dirty', (-HX, D + 2.4, z_back - 2.2), (HX, D + 2.45, z_back - 0.02), hide=('+y', '-z', '+z', '-x', '+x'), cut=False)
    for k in range(9):
        xx = -HX + 0.2 + k * (2 * HX - 0.4) / 8
        b.box('metal_dark', (xx - 0.02, D + 1.25, z_back - 0.3), (xx + 0.02, D + 2.4, z_back - 0.26), cut=False, hide=('+y',))
    b.box('metal_dark', (-HX, D + 1.2, z_back - 0.31), (HX, D + 1.28, z_back - 0.25), cut=False)
    b.box('emit_warm', (-0.5, D + 2.25, z_back - 0.9), (0.5, D + 2.3, z_back - 0.7), cut=False)
    # canopy: steel portal frames + glass roof, partly smashed
    PY = 2.85
    zs = [z_back - 0.15, -2.6, 0.3, 3.2]
    for z in zs:
        for sx in (-1, 1):
            b.box('metal_dark', (sx * (HX + t + 0.2) - 0.06, 0, z - 0.06), (sx * (HX + t + 0.2) + 0.06, PY, z + 0.06), hide=('-y',), cap='metal_dark')
            b.col_box((sx * (HX + t + 0.2) - 0.07, 0, z - 0.07), (sx * (HX + t + 0.2) + 0.07, PY, z + 0.07))
            b.beam('metal_dark', (sx * (HX + t + 0.5), PY - 0.05, z), (0, PY + 0.75, z), 0.1, 0.12, cap='metal_dark')
    for sx in (-1, 1):
        b.beam('metal_dark', (sx * (HX + t + 0.2), PY - 0.02, zs[0]), (sx * (HX + t + 0.2), PY - 0.02, zs[-1] + 0.5), 0.08, 0.12, cap='metal_dark')
    b.beam('metal_dark', (0, PY + 0.75, zs[0] - 0.2), (0, PY + 0.75, zs[-1] + 0.5), 0.1, 0.1, cap='metal_dark')
    for i in range(3):
        for sx in (-1, 1):
            if (i, sx) in ((2, 1), (1, -1)): continue
            za, zc = zs[i] + 0.06, zs[i + 1] - 0.06
            xo, xi = sx * (HX + t + 0.48), sx * 0.06
            b.quad('glass', [(xo, PY + 0.03, za), (xi, PY + 0.82, za), (xi, PY + 0.82, zc), (xo, PY + 0.03, zc)], n=(sx * 0.3, 1, 0))
    b.quad('glass', [(HX + t + 0.48, PY + 0.03, zs[2] + 0.06), (1.2, PY + 0.45, zs[2] + 0.06), (HX + t + 0.48, PY + 0.03, zs[2] + 1.6)], n=(0.3, 1, 0))
    # fascia sign over the mouth + totem with lamp
    b.box('paint_white', (-HX - t - 0.3, PY - 0.55, zs[-1] + 0.44), (HX + t + 0.3, PY - 0.05, zs[-1] + 0.52), bevel=0.02)
    b.box('paint_red', (-HX - t - 0.3, PY - 0.62, zs[-1] + 0.43), (HX + t + 0.3, PY - 0.55, zs[-1] + 0.53))
    b.box('metal_dark', (-1.2, PY - 0.42, zs[-1] + 0.52), (1.2, PY - 0.18, zs[-1] + 0.535), hide=('-z',))
    b.cyl('metal_dark', (3.1, 0, 4.0), (3.1, 3.6, 4.0), 0.07, n=8); b.col_box((3.0, 0, 3.9), (3.2, 3.6, 4.1))
    b.cyl('paint_red', (3.1, 3.3, 3.93), (3.1, 3.3, 4.07), 0.45, n=12, cut=False); b.box('paint_white', (2.55, 3.2, 3.9), (3.65, 3.4, 4.1), cut=False)
    b.cyl('emit_warm', (3.1, 3.82, 4.0), (3.1, 4.02, 4.0), 0.1, 0.08, n=8, cut=False); b.cyl('metal_dark', (3.1, 3.6, 4.0), (3.1, 3.82, 4.0), 0.06, 0.11, n=8, cut=False); b.cyl('metal_dark', (3.1, 4.02, 4.0), (3.1, 4.08, 4.0), 0.12, 0.03, n=8, cut=False)
    # survivors' touches: sandbag wall, plank sign, lantern
    for j in range(3):
        for k in range(4 - j % 2):
            b.box('fabric', (-3.9 + k * 0.62 + (j % 2) * 0.3, j * 0.22, 3.5), (-3.34 + k * 0.62 + (j % 2) * 0.3, j * 0.22 + 0.22, 3.95), bevel=0.05, cut=False)
    b.col_box((-3.9, 0, 3.5), (-1.45, 0.66, 3.95))
    b.box('wood_planks', (-0.6, 0, -0.02), (0.6, 0.4, 0.02), M=TR(-2.6, 1.25, 3.3, yaw=0.15, roll=0.08), cut=False)
    b.box('wood_dark', (-2.65, 0, 3.25), (-2.57, 1.3, 3.31), hide=('-y',), cut=False)
    b.box('metal_dark', (2.05, 1.08, 1.0), (2.2, 1.12, 1.15)); b.box('emit_warm', (2.07, 1.12, 1.02), (2.18, 1.3, 1.13)); b.box('metal_dark', (2.05, 1.3, 1.0), (2.2, 1.34, 1.15))
    # damage: heat-ray gouge clipping the rear canopy corner and parapet
    b.bite((-2.9, 2.3, -5.6), 2.2, scale=(1, 1.2, 1), rebar=5, colgap=False)
    b.rubble_mound(-3.4, -5.4, 1.5, 1.2, 0.35); b.chunks(6, -5, -2.2, -7, -3.8, mats=('concrete', 'concrete_dirty', 'metal_dark'), smax=0.4)
    b.door(0, z_top, 0, y=0.0)
    b.spawn(0, z_top + 1.6, y=0.0)
    b.light('lamp', 3.1, 3.92, 4.0); b.light('lamp', 2.12, 1.2, 1.07)

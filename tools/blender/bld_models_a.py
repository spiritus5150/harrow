"""Suburb models: house_a, house_b, house_ruin, shed, church, shop_row, gas_station."""
import math
import numpy as np
from bld_lib import *
from bld_common import *

EXT = [dict(name='ext', az=35, el=16), dict(name='ext2', az=215, el=20)]
INT = dict(name='int', az=15, el=58, clip_y=2.85, ortho=True)


def chimney(b, x0, x1, z0, z1, y1, mat='brick', cut=True):
    b.box(mat, (x0, 0, z0), (x1, y1, z1), maxe=2.5, hide=('-y',), bevel=0.03, cut=cut)
    b.box('concrete', (x0 - 0.07, y1, z0 - 0.07), (x1 + 0.07, y1 + 0.12, z1 + 0.07), bevel=0.02)
    cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    b.cyl('metal_rust', (cx, y1 + 0.12, cz), (cx, y1 + 0.55, cz), 0.13, 0.11, n=8)


def meter_box(b, M):
    b.box('metal_plate', (-0.25, 1.0, 0.0), (0.25, 1.7, 0.16), M=M, hide=('-z',), bevel=0.015)
    b.cyl('metal_dark', (M @ np.array((0, 1.0, 0.08, 1)))[:3], (M @ np.array((0, 0.0, 0.08, 1)))[:3], 0.025, n=5, caps=(False, False))


@model('house_a', 7000, True, views=EXT + [INT])
def house_a(b):
    t = 0.25
    X, Z = 5.0, 4.0
    floor_slab(b, -X + 0.02, X - 0.02, -Z + 0.02, Z - 0.02, maxe=1.2)
    lint = dict(lintel='concrete')
    b.rect_walls(-X, X, -Z, Z, 0, 3.2, t, 'brick', 'plaster',
                 front=[D(0, 1.6, 2.3, leaf='open', lmat='paint_white'), W(-3, 1.6, 1.4, **lint), W(3, 1.6, 1.4, style='empty', **lint)],
                 back=[D(-3.4, 1.5, 2.3, leaf='fallen'), W(3.0, 1.6, 1.1, sill=1.3, **lint)],
                 left=[W(-2.3, 1.3, 1.4, **lint), W(2.3, 1.3, 1.4, style='boarded', **lint)],
                 right=[W(1.6, 1.4, 1.4, **lint)], maxe=1.15)
    # partition living | kitchen
    b.wall((1.0, Z - t), (1.0, -Z + t), 0, 3.0, 0.12, 'plaster', 'plaster', [G(2.0, 2.0, 2.4)], caps=(False, False), top=False, maxe=2.0)
    # first floor slab + upper storey (facade)
    b.box('plaster', (-X + t, 3.0, -Z + t), (X - t, 3.2, Z - t), maxe=1.8, mats={'+y': 'wood_planks'}, rebar=True, cap='wood_dark')
    b.rect_walls(-X, X, -Z, Z, 3.2, 6.0, t, 'brick', 'plaster',
                 front=[W(-3, 1.3, 1.3, 0.9, style='dark'), W(0, 1.3, 1.3, 0.9, style='broken'), W(3, 1.3, 1.3, 0.9, style='dark')],
                 back=[W(-3, 1.3, 1.3, 0.9, style='boarded'), W(2.5, 1.3, 1.3, 0.9, style='dark')],
                 left=[W(-2.3, 1.2, 1.3, 0.9, style='dark'), W(2.3, 1.2, 1.3, 0.9, style='broken')],
                 right=[W(1.6, 1.2, 1.3, 0.9, style='dark'), W(-1.8, 1.2, 1.3, 0.9, style='broken')], maxe=1.3, col=False)
    # upper partition stub (seen through the bite)
    b.wall((1.0, Z - t), (1.0, -Z + t), 3.2, 5.9, 0.12, 'plaster', 'plaster', [G(1.5, 1.0, 2.1)], caps=(False, False), col=False, maxe=2.2)
    ridge = b.gable_roof(-X, X, -Z, Z, 6.0, pitch=35, oh=0.5, gable_mat='wood_planks', gable_in='wood_planks', maxe=1.7)
    for x in np.arange(-4.4, 4.5, 0.8):       # rafters (show through holes)
        for s in (1, -1):
            b.beam('wood_dark', (x, 6.0 + 2.8 - 0.07, 0), (x, 6.0 - 0.07, s * Z), 0.06, 0.14, cut=False)
    chimney(b, -X - 0.55, -X + 0.0, -0.55, 0.55, 9.6)
    band(b, -X, X, -Z, Z, 0.0, 0.45, 'concrete', gaps={'f': [(-2.6, 2.6)], 'b': [(-4.15, -2.65)], 'l': [(-0.55, 0.55)]})          # plinth
    band(b, -X, X, -Z, Z, 3.05, 3.2, 'concrete', gaps={'l': [(-0.55, 0.55)]})                                                     # string course
    b.cyl('metal_bare', (-X - 0.3, 10.15, 0), (-X - 0.3, 11.9, 0), 0.02, n=4); 
    for k in range(4): b.box('metal_bare', (-X - 0.3 - 0.45 + 0.07 * k, 11.0 + 0.25 * k, -0.012), (-X - 0.3 + 0.45 - 0.07 * k, 11.02 + 0.25 * k, 0.012))
    b.cyl('metal_dark', (2.5, 7.0, -2.2), (2.5, 7.9, -2.2), 0.06, n=6)                                                             # soil vent
    b.box('paint_white', (-0.45, 6.6, Z + 0.005), (0.45, 7.3, Z + 0.03), hide=('-z',)) if False else None
    for sx in (-1, 1):                                                                                                               # gable vents
        b.box('paint_white', (sx * X - 0.02, 6.9, -0.4), (sx * X + 0.03, 7.6, 0.4), hide=('-x' if sx > 0 else '+x',))
        for k in range(4): b.box('metal_dark', (sx * (X + 0.03) - 0.005, 6.98 + k * 0.15, -0.34), (sx * (X + 0.03) + 0.012, 7.05 + k * 0.15, 0.34))
    b.box('metal_dark', (0.95, 2.0, Z + 0.0), (1.1, 2.25, Z + 0.16), hide=('-z',)); b.box('emit_warm', (0.97, 1.92, Z + 0.03), (1.08, 2.0, Z + 0.14))   # porch lamp (still lit)
    b.light('lamp', 1.03, 1.95, Z + 0.1)
    b.railing([(2.5, FLOOR, Z + 0.05), (2.5, FLOOR, Z + 1.95)], h=0.9, mat='paint_white', post=1.0)
    b.box('wood_dark', (1.7, FLOOR, Z + 0.25), (2.3, 0.5, Z + 1.6), hide=('-y',)); b.box('wood_dark', (2.22, 0.5, Z + 0.25), (2.3, 0.95, Z + 1.6))       # porch bench
    # porch
    b.box('wood_planks', (-2.6, -0.05, Z), (2.6, FLOOR, Z + 2.1), hide=('-y', '-z'), maxe=1.8, mats={'+x': 'wood_dark', '-x': 'wood_dark', '+z': 'wood_dark'})
    for sx in (-2.45, 2.45):
        b.box('paint_white', (sx - 0.07, FLOOR, Z + 1.88), (sx + 0.07, 2.72, Z + 2.02), bevel=0.012, hide=('-y',))
        b.col_box((sx - 0.07, 0, Z + 1.88), (sx + 0.07, 2.7, Z + 2.02))
    b.box('paint_white', (-2.6, 2.72, Z + 1.85), (2.6, 2.9, Z + 2.05))
    Mr = frame((-2.8, 3.15, Z), (1, 0, 0), (0, math.cos(0.17), math.sin(0.17)))
    b.box('roof_shingle', (0, 0, 0), (5.6, 0.08, 2.35), M=Mr, maxe=1.9, mats={'-y': 'wood_planks', '+x': 'paint_white', '-x': 'paint_white', '+z': 'paint_white'}, cap='wood_dark')
    b.railing([(-2.5, FLOOR, Z + 1.95), (-2.5, FLOOR, Z + 0.05)], h=0.9, mat='paint_white', post=1.0)
    for xx in (-3, 3):                         # shutters
        for sx in (-1, 1):
            b.box('paint_white' if xx < 0 else 'wood_dark', (xx + sx * 0.83 - 0.02, 0.98, Z + 0.005), (xx + sx * 1.22 + 0.02 * sx, 2.42, Z + 0.045), hide=('-z',))
    b.box('paint_white', (4.3, FLOOR, -1.6 + 1.1), (4.74, 1.85, -0.55 + 1.1), bevel=0.02, hide=('-y',)); b.col_box((4.3, 0, -0.5), (4.74, 1.85, 0.55))   # fridge
    b.box('wood_dark', (1.2, 2.0, -3.74), (2.1, 2.7, -3.4)); b.box('wood_dark', (3.9, 2.0, -3.74), (4.74, 2.7, -3.4))    # wall cabinets
    b.box('concrete', (-1.1, 0.0, Z + 2.1), (1.1, 0.03, Z + 2.5), hide=('-y', '-z'))
    # services
    meter_box(b, TR(X, 0, -2.6, yaw=PI / 2))
    b.ac_unit(1.2, 0, -Z - 0.6, yaw=0.0); b.col_box((0.7, 0, -Z - 1.05), (1.7, 0.8, -Z - 0.15))
    # interior
    zb = b.stairs('wood_planks', -0.05, 0.92, -3.72, 3.0, FLOOR, run_dir=1, tread=0.27, n=17, side_mat='plaster', solid_to=FLOOR)
    b.col_box((-0.05, 0, -3.75), (0.92, 3.0, -1.4)); b.col_box((-0.05, 0, -1.4), (0.92, 1.5, 0.2)); b.col_box((-0.05, 0, 0.2), (0.92, 0.6, zb))
    b.counter(1.2, -3.74, 4.74, -3.14); b.counter(4.14, -3.14, 4.74, -0.55)
    b.table(2.6, 0.6, yaw=0.5, over=True)
    b.sofa(-1.6, -3.25, 1.8)
    b.shelf(-4.74, -0.85, -4.38, 0.85, h=1.9)
    b.crate(-4.2, 3.2, 0.7, mat='cardboard')
    b.box('fabric', (-3.4, FLOOR, 0.2), (-1.6, FLOOR + 0.012, 2.6), hide=('-y',), cut=False)       # rug
    # damage: heat-ray bite on the upper front-right corner, collapsed roof patch at the back
    b.bite((5.6, 7.3, 4.6), 3.3, scale=(1.0, 1.1, 1.0), rebar=6)
    b.bite((-2.4, 8.0, -2.3), 1.7, scale=(1.4, 0.8, 1.0), scorch=0.5, rebar=0)
    b.rubble_mound(5.6, 4.9, 2.0, 1.5, 0.45); b.rubble_mound(4.2, 5.6, 1.3, 1.0, 0.3)
    b.chunks(9, 3.2, 7.2, 4.3, 6.6, mats=('brick', 'concrete_dirty', 'roof_shingle'))
    b.chunks(4, -3.5, -1.5, -6.0, -4.3, mats=('roof_shingle', 'wood_dark'), smax=0.4)
    b.wall_colliders()
    b.col_box((-X, 3.0, -Z), (X, 6.0, Z)); b.col_box((-X, 6.0, -2.2), (X, 8.9, 2.2))
    b.col_box((-X - 0.55, 0, -0.55), (-X, 9.6, 0.55))
    b.door(0, Z - 0.12, 0.0); b.door(-3.4, -Z + 0.12, PI)
    b.loot('food', 4.45, 2.9, -PI / 2); b.loot('medical', 2.1, 3.4, PI); b.loot('weapon', -1.5, 3.4, PI)
    b.loot('tool', 1.45, -2.2, PI / 2)
    b.light('fire', -2.5, FLOOR, 1.2)
    b.spawn(-2.6, 0.2); b.spawn(3.0, 1.8)


@model('house_b', 6000, True, views=EXT + [INT])
def house_b(b):
    t = 0.25
    x0, x1, z0, z1 = -8.0, 4.0, -4.0, 4.0          # main block
    gx0, gx1, gz0, gz1 = 4.0, 8.6, -3.2, 3.2       # garage
    floor_slab(b, x0 + 0.02, x1 - 0.02, z0 + 0.02, z1 - 0.02, maxe=1.3)
    floor_slab(b, gx0 + 0.02, gx1 - 0.02, gz0 + 0.02, gz1 - 0.02, mat='concrete', maxe=2.3)
    lint = dict(sillmat='paint_white')
    b.rect_walls(x0, x1, z0, z1, 0, 3.2, t, 'plaster', 'plaster',
                 front=[D(-1.2, 1.5, 2.3, leaf='open', lmat='paint_red'), W(-5.2, 2.6, 1.5, 0.9, mull=(2, 0), **lint), W(1.9, 1.4, 1.3, **lint, style='boarded', nocol=True)],
                 back=[D(-5.2, 2.0, 2.3, fmat='metal_dark', leaf='none'), W(1.4, 1.5, 1.2, 1.1, **lint), W(-1.6, 0.8, 0.8, 1.5, **lint, style='dark', nocol=True)],
                 left=[W(0.3, 1.6, 1.4, **lint)],
                 right=[D(-1.0, 1.5, 2.3, leaf='ajar')], maxe=1.25)
    b.rect_walls(gx0, gx1, gz0, gz1, 0, 3.2, t, 'plaster', 'concrete', sides='fbr',
                 front=[G(6.3, 3.0, 2.45)], back=[D(6.3, 1.5, 2.3, leaf='fallen', lmat='metal_plate')],
                 right=[W(0.8, 1.2, 0.9, 1.3, style='dark', nocol=True)], maxe=1.4)
    # garage door half open: panels + track
    for k in range(3):
        b.box('paint_white', (4.82, 1.22 + k * 0.4, gz1 - 0.2), (7.78, 1.6 + k * 0.4, gz1 - 0.15))
    Mg = TR(4.82, 2.42, gz1 - 0.2, pitch=-0.06)
    b.box('paint_white', (0, 0, -1.25), (2.96, 0.05, 0), M=Mg)
    for xx in (4.86, 7.74):
        b.box('metal_dark', (xx - 0.03, FLOOR, gz1 - 0.24), (xx + 0.03, 2.5, gz1 - 0.2)); b.box('metal_dark', (xx - 0.03, 2.5, gz1 - 2.6), (xx + 0.03, 2.55, gz1 - 0.2))
    b.col_box((4.8, 1.2, gz1 - t), (7.8, 2.45, gz1))
    # partitions: living | hall-kitchen | bedroom
    b.wall((-2.6, z1 - t), (-2.6, z0 + t), 0, 3.0, 0.12, 'plaster', 'plaster', [G(1.6, 2.0, 2.4)], caps=(False, False), top=False, maxe=2.2, band=False)
    b.wall((-2.48, -0.6), (x1 - t, -0.6), 0, 3.0, 0.12, 'plaster', 'plaster', [G(0.3, 1.8, 2.4)], caps=(False, False), top=False, maxe=2.2, band=False)
    # ceilings
    b.box('plaster', (x0 + t, 3.0, z0 + t), (x1 - t, 3.15, z1 - t), maxe=2.0, hide=('+y',), rebar=True, cap='wood_dark')
    b.box('plaster', (gx0, 3.0, gz0 + t), (gx1 - t, 3.15, gz1 - t), maxe=2.3, hide=('+y',), cap='wood_dark')
    b.gable_roof(x0, x1, z0, z1, 3.2, pitch=27, oh=0.55, gable_mat='plaster', maxe=1.9)
    b.gable_roof(gx0 + 0.3, gx1, gz0, gz1, 3.2, pitch=22, oh=0.4, ridge='z', gable_mat='wood_planks', maxe=2.0, downpipes=False)
    for x in np.arange(-7.4, -2.0, 0.8):
        b.beam('wood_dark', (x, 3.2 + 2.04 - 0.07, 0), (x, 3.2 - 0.07, z0), 0.06, 0.14, cut=False)
    chimney(b, 1.6, 2.4, -1.0, -0.2, 6.4)
    band(b, x0, x1, z0, z1, 0.0, 0.5, 'brick', gaps={'f': [(-1.95, -0.45)], 'b': [(-6.2, -4.2)], 'r': [(gz0, gz1)]})
    band(b, gx0, gx1, gz0, gz1, 0.0, 0.5, 'brick', gaps={'f': [(4.8, 7.8)], 'b': [(5.55, 7.05)]}, sides='fbr')
    for xx in (-5.2,):                                   # shutters on the big window
        for sx in (-1, 1): b.box('wood_dark', (xx + sx * 1.33 - 0.02, 0.88, z1 + 0.005), (xx + sx * 1.75, 2.42, z1 + 0.045), hide=('-z',))
    b.box('metal_dark', (-0.25, 2.0, z1), (-0.1, 2.25, z1 + 0.16), hide=('-z',)); b.box('plastic_dark', (-0.23, 1.92, z1 + 0.03), (-0.12, 2.0, z1 + 0.14))
    b.cyl('metal_dark', (-6.5, 4.3, 2.0), (-6.5, 5.0, 2.0), 0.06, n=6)
    b.box('concrete', (-2.1, 0, z1), (-0.3, 0.035, z1 + 1.0), hide=('-y', '-z'))             # doorstep
    b.box('paint_white', (-2.2, 2.55, z1), (-0.2, 2.63, z1 + 0.9), mats={'+y': 'roof_shingle'}, hide=('-z',))   # door hood
    b.ac_unit(-8.0 - 0.55, 0, -2.4, yaw=PI / 2)
    b.cyl('paint_white', (-3.2, 4.45, 1.2), (-3.2, 5.3, 1.2), 0.03, n=5); b.cyl('metal_plate', (-3.2, 5.3, 1.25), (-3.0, 5.45, 1.75), 0.38, 0.05, n=10)
    meter_box(b, TR(gx1, 0, -1.8, yaw=PI / 2))
    # furniture
    b.sofa(-7.2, 0.6, 2.0, yaw=PI / 2)
    b.table(-5.0, 1.0, 1.1, 0.6, 0.45, col=False)
    b.shelf(-7.74, -3.5, -7.36, -1.9, h=1.9)
    b.counter(0.6, 3.14, 3.74, 3.74); b.counter(3.14, 0.9, 3.74, 3.14)
    b.table(0.6, 1.3, 1.3, 0.8, yaw=0.3, over=True, col=False)
    b.box('fabric', (1.3, FLOOR, -3.7), (3.3, 0.5, -1.7), bevel=0.05, hide=('-y',)); b.box('wood_dark', (1.2, FLOOR, -3.74), (3.4, 0.95, -3.64)); b.col_box((1.2, 0, -3.74), (3.4, 0.55, -1.7))   # bed
    b.shelf(-2.3, -3.74, -1.0, -3.3, h=1.9, mat='wood_dark', board='wood_dark')
    b.counter(gx1 - t - 0.65, -2.9, gx1 - t - 0.02, 0.0, top='wood_planks', mat='metal_dark')            # workbench
    b.shelf(4.3, gz0 + t + 0.02, 5.4, gz0 + t + 0.5, h=2.0)
    b.crate(4.6, 2.2, 0.7, col=False); b.crate(4.55, 1.45, 0.55, mat='cardboard', col=False); b.col_box((4.25, 0, 1.15), (4.95, 0.75, 2.55))
    # damage
    b.bite((-5.8, 5.6, -2.6), 2.6, scale=(1.35, 0.9, 1.0), scorch=0.9, rebar=5)       # roof + ceiling collapse over living room
    b.bite((9.3, 1.6, -3.9), 2.6, scale=(1, 1.3, 1), rebar=4)                          # garage rear corner breach
    b.rubble_mound(-5.9, -2.3, 1.5, 1.2, 0.4, y=FLOOR)
    b.rubble_mound(8.9, -3.6, 1.8, 1.5, 0.35); b.chunks(7, 7.2, 10.2, -5.4, -2.0, mats=('concrete_dirty', 'plaster', 'roof_shingle'))
    b.chunks(4, -7, -4.6, -3.4, -1.2, mats=('roof_shingle', 'wood_dark', 'plaster'), smax=0.45, y=FLOOR)
    b.wall_colliders()
    b.col_box((x0, 3.0, z0), (x1, 4.4, z1)); b.col_box((gx0, 3.0, gz0), (gx1, 4.2, gz1)); b.col_box((1.6, 0, -1.0), (2.4, 6.4, -0.2))
    b.door(-1.2, z1 - 0.12, 0); b.door(-5.2, z0 + 0.12, PI); b.door(6.3, gz0 + 0.12, PI)
    b.loot('food', 1.6, 2.9, PI); b.loot('medical', -1.6, -3.1, 0) ; b.loot('tool', 7.6, -1.4, -PI / 2)
    b.loot('crate', 5.2, 2.7, PI); b.loot('weapon', 3.5, -2.6, -PI / 2) if False else b.loot('weapon', 0.3, -3.4, 0)
    b.light('fire', -4.4, FLOOR, 2.4)
    b.spawn(-4.6, 0.2); b.spawn(6.3, 0.5)


@model('house_ruin', 5000, True, views=EXT + [dict(name='int', az=15, el=58, ortho=True)])
def house_ruin(b):
    t = 0.25
    X, Z = 4.5, 3.5
    b.box('concrete_dirty', (-X + 0.02, -0.06, -Z + 0.02), (X - 0.02, FLOOR, Z - 0.02), maxe=1.6, hide=('-y',), cut=False)
    wd = dict(style='empty', fmat='wood_dark', lintel='concrete')
    b.rect_walls(-X, X, -Z, Z, 0, 3.2, t, 'brick', 'plaster',
                 front=[D(0.6, 1.5, 2.3, leaf='none', fmat='wood_dark'), W(-2.6, 1.5, 1.4, **wd), W(3.0, 1.2, 1.4, style='empty', frame=None)],
                 back=[D(-1.5, 1.5, 2.3, leaf='fallen', fmat='wood_dark'), W(2.4, 1.6, 1.4, **wd)],
                 left=[W(0.0, 1.5, 1.4, **wd)], right=[W(-1.9, 1.3, 1.4, style='empty', frame=None)], maxe=1.1, rebar=True)
    b.wall((-0.9, Z - t), (-0.9, -Z + t), 0, 3.0, 0.12, 'plaster', 'plaster', [G(1.2, 1.8, 2.4)], caps=(False, False), maxe=1.2, band=False)
    # surviving upper storey fragment (back-left) with a scrap of floor
    b.rect_walls(-X, X, -Z, Z, 3.2, 5.9, t, 'brick', 'plaster', sides='bl', back=[W(-2.7, 1.2, 1.3, 0.9, **wd), W(1.6, 1.2, 1.3, 0.9, **wd)],
                 left=[W(-1.6, 1.2, 1.3, 0.9, **wd), W(1.5, 1.2, 1.3, 0.9, **wd)], maxe=1.1, col=False, rebar=True)
    b.box('wood_planks', (-X + t, 3.0, -Z + t), (0.6, 3.2, 0.4), maxe=1.2, mats={'-y': 'plaster'}, cap='wood_dark', rebar=True)
    chimney(b, X - 0.02, X + 0.6, -0.6, 0.6, 7.6, cut=False)
    for z in np.arange(-3.0, 3.1, 1.0):                # charred joists
        b.beam('wood_dark', (-X + t, 2.9, z), (-0.9 if z > 0.5 else 1.4 + 0.5 * math.sin(z * 5), 2.9, z), 0.08, 0.2, cut=False)
    for a, c in [((-4.0, 5.85, -3.2), (-0.2, 3.3, 0.9)), ((-3.0, 5.85, -3.3), (1.6, 0.3, -1.0)), ((-4.3, 3.2, 2.9), (-1.5, 0.3, 0.8)),
                 ((0.2, 3.1, -3.2), (3.4, 0.25, 1.9)), ((2.2, 2.4, 3.2), (3.9, 0.2, -0.9)), ((-4.2, 5.85, -0.2), (-4.2, 5.85, -3.3))]:
        b.beam('wood_dark', a, c, 0.1, 0.18, cut=False)
    # heat-ray scallops along the wall tops + one ground breach
    b.bite((5.0, 3.6, 4.0), 2.9, scale=(1, 1, 1), rebar=5)                         # front-right corner to the ground
    b.bite((-0.3, 4.3, 3.6), 2.2, scale=(1.5, 0.8, 1), scorch=0.8, rebar=3)        # front wall top
    b.bite((-4.6, 4.6, 2.6), 2.3, scale=(1, 1, 1.2), scorch=0.8, rebar=3)          # front-left upper corner
    b.bite((4.7, 4.4, -3.0), 2.2, scale=(1, 0.9, 1.6), scorch=0.8, rebar=3)        # right wall top / back corner
    b.bite((1.6, 6.3, -3.6), 2.6, scale=(1.5, 1, 1), scorch=0.7, rebar=3)          # upper back wall
    b.bite((-4.6, 6.6, 0.9), 2.4, scale=(1, 1, 1.3), scorch=0.7, rebar=3)          # upper left wall
    b.bite((1.2, 3.4, 0.9), 1.5, scale=(1.3, 0.9, 1.6), scorch=0.8, rebar=4)       # floor edge
    for (x, z, rx, rz, h) in [(4.7, 3.7, 2.3, 1.7, 0.5), (2.4, 0.9, 1.5, 1.2, 0.35), (-4.9, 3.0, 1.2, 1.5, 0.35), (-2.6, 1.4, 1.3, 1.0, 0.3), (0.5, -4.2, 1.6, 1.0, 0.3), (5.0, -3.2, 1.2, 1.5, 0.35)]:
        b.rubble_mound(x, z, rx, rz, h)
    b.chunks(22, -5.5, 6.2, -4.8, 5.4, mats=('brick', 'concrete_dirty', 'plaster', 'wood_dark', 'brick'))
    b.table(-3.0, -2.2, 1.2, 0.7, yaw=-0.4, over=True); b.counter(1.0, -3.24, 3.0, -2.7, mat='wood_dark', top='wood_dark')
    b.wall_colliders(top_band=False)
    b.col_box((X - 0.02, 0, -0.6), (X + 0.6, 7.6, 0.6))
    b.col_box((-X, 3.0, -Z), (0.6, 5.9, 0.4))
    b.door(0.6, Z - 0.12, 0); b.door(-1.5, -Z + 0.12, PI)
    b.loot('crate', -4.0, 0.9, PI / 2); b.loot('tool', 3.8, -1.2, -PI / 2); b.loot('food', 2.0, -2.5, 0)
    b.light('fire', 1.6, FLOOR, -1.0)
    b.spawn(0.6, 1.6); b.spawn(-2.8, -0.6)


@model('shed', 1500, True, views=[EXT[0], dict(name='int', az=15, el=58, clip_y=2.6, ortho=True)])
def shed(b):
    t = 0.12
    X, Z = 2.0, 2.5
    b.box('concrete', (-X - 0.25, -0.06, -Z - 0.25), (X + 0.25, FLOOR - 0.01, Z + 0.6), hide=('-y',), maxe=3.0, cut=False)
    b.rect_walls(-X, X, -Z, Z, FLOOR - 0.01, 2.95, t, 'wood_planks', 'wood_planks',
                 front=[D(0, 1.6, 2.3, leaf='open', leaf2=True, lmat='wood_planks', fmat='wood_dark')],
                 left=[W(0.3, 1.0, 0.9, 1.1, frame='lite', fmat='wood_dark', shards=2)], maxe=2.6, cap='wood_dark')
    b.gable_roof(-X, X, -Z, Z, 2.95, pitch=17, oh=0.3, ridge='z', mat='corrugated', th=0.05, under='corrugated', fascia='wood_dark',
                 gable_mat='wood_planks', gable_in='wood_planks', gable_t=0.12, maxe=3.0, gutter=False)
    for z in (-1.6, 0, 1.6):
        b.beam('wood_dark', (-X + t, 2.9, z), (X - t, 2.9, z), 0.07, 0.14, cut=False)
    b.counter(-X + t + 0.01, -Z + t + 0.01, X - t - 0.01, -Z + t + 0.62, h=0.9, mat='wood_dark', top='wood_planks')
    b.shelf(X - t - 0.42, -1.7, X - t - 0.02, 0.4, h=1.9, n=4)
    b.crate(-1.45, 1.2, 0.6)
    for sx in (-1, 1):                                   # corner trims, barge boards
        for sz in (-1, 1):
            b.box('wood_dark', (sx * X - 0.05 + 0.02 * sx, 0.04, sz * Z - 0.05 + 0.02 * sz), (sx * X + 0.05 + 0.02 * sx, 2.95, sz * Z + 0.05 + 0.02 * sz), hide=('-y',))
    b.cyl('paint_green_mil', (X + 0.42, 0.04, 1.4), (X + 0.42, 1.0, 1.4), 0.33, 0.36, n=10); b.col_box((X, 0, 1.0), (X + 0.8, 1.0, 1.8))     # water butt
    for k in range(5):                                   # wood pile against the left wall
        for j in range(3 - k // 2):
            b.cyl('wood_dark', (-X - 0.62, 0.14 + j * 0.24, -1.9 + k * 0.26 + (j % 2) * 0.12), (-X - 0.04, 0.14 + j * 0.24, -1.9 + k * 0.26 + (j % 2) * 0.12), 0.12, n=6, cap_mat='wood_planks')
    b.col_box((-X - 0.64, 0, -2.05), (-X, 0.8, -0.6))
    b.box('metal_rust', (-0.5, 1.5, Z + 0.005), (-0.46, 2.2, Z + 0.03)); b.box('wood_dark', (1.1, 0.04, Z + 0.02), (1.16, 1.5, Z + 0.07), M=TR(0, 0, 0, roll=0.0))    # tools leaning
    b.cyl('metal_rust', (-1.45, FLOOR, 0.2), (-1.45, 0.9, 0.2), 0.29, n=10); b.col_box((-1.74, 0, -0.09), (-1.16, 0.9, 0.49))
    b.box('metal_dark', (0.5, 0.94, -2.2), (0.62, 1.0, -2.08)); b.box('emit_warm', (0.52, 1.0, -2.18), (0.6, 1.14, -2.1)); b.box('metal_dark', (0.5, 1.14, -2.2), (0.62, 1.17, -2.08))
    b.bite((2.5, 3.6, -2.9), 1.5, scale=(1, 1, 1.2), rebar=0, colgap=False)
    b.rubble_mound(2.5, -2.9, 1.0, 0.8, 0.25, mat='rubble')
    b.wall_colliders()
    b.col_box((-X, 2.95, -Z), (X, 3.6, Z))
    b.door(0, Z - 0.06, 0)
    b.loot('tool', -0.8, -1.65, 0); b.loot('crate', -1.4, -0.9, PI / 2)
    b.light('lamp', 0.56, 1.07, -2.14)
    b.spawn(0.2, 0.5)


def pew(b, x0, x1, z, M=None):
    M = np.eye(4) if M is None else M
    b.box('wood_dark', (x0, 0.4, z - 0.22), (x1, 0.46, z + 0.2), M=M)
    b.box('wood_dark', (x0, 0.0, z - 0.28), (x1, 0.95, z - 0.22), M=M, hide=('-y',))
    for xx in (x0, x1 - 0.05):
        b.box('wood_dark', (xx, 0.0, z - 0.22), (xx + 0.05, 0.62, z + 0.22), M=M, hide=('-y',))


@model('church', 9000, True, views=[dict(name='ext', az=40, el=14), dict(name='ext2', az=215, el=22), dict(name='int', az=20, el=55, clip_y=5.5, ortho=True)])
def church(b):
    t = 0.4
    X = 4.6; zb, zf = -10.4, 5.6           # nave
    TX = 2.5; tz1 = 10.4                    # tower in front
    HN = 6.0
    b.box('tiles_floor', (-X + 0.02, -0.06, zb + 0.02), (X - 0.02, FLOOR, zf - 0.02), maxe=1.6, hide=('-y',), cut=False)
    b.box('tiles_floor', (-TX + 0.02, -0.06, zf - 0.02), (TX - 0.02, FLOOR, tz1 - 0.02), maxe=2.5, hide=('-y',), cut=False)
    lw = dict(frame='lite', fmat='metal_dark', mull=(1, 3), lintel='concrete', sillmat='concrete', shards=5)
    side = [W(z, 1.1, 3.2, 1.3, **lw) for z in (-7.2, -2.4, 2.4)]
    b.rect_walls(-X, X, zb, zf, 0, HN, t, 'brick', 'plaster',
                 front=[G(0, 2.2, 3.0)], back=[],
                 left=side, right=[dict(o, style='dark' if i == 0 else 'broken') for i, o in enumerate(side)], maxe=1.5, rebar=False)
    # buttresses
    for z in (-9.9, -4.8, 0.0, 5.1):
        for s in (-1, 1):
            b.box('concrete', (s * X, 0, z - 0.3), (s * (X + 0.7), 3.6, z + 0.3), hide=('-y',), maxe=2.0)
            b.prism('concrete', [(X, 3.6), (X + 0.7, 3.6), (X, 4.9)] if s > 0 else [(-X, 3.6), (-X - 0.7, 3.6), (-X, 4.9)], 'z', z - 0.3, z + 0.3)
            b.col_box((min(s * X, s * (X + 0.7)), 0, z - 0.3), (max(s * X, s * (X + 0.7)), 4.0, z + 0.3))
    ridge = b.gable_roof(-X, X, zb, zf, HN, pitch=50, oh=0.35, ridge='z', gable_mat='brick', gable_in='plaster', gable_t=t, maxe=2.2, th=0.16, downpipes=False)
    rise = X * math.tan(math.radians(50))
    for z in np.arange(zb + 2.0, zf - 1, 3.0):         # open timber trusses
        b.beam('wood_dark', (-X + t, HN - 0.1, z), (X - t, HN - 0.1, z), 0.16, 0.22, cut=False)
        b.beam('wood_dark', (0, HN, z), (0, HN + rise - 0.3, z), 0.14, 0.14, cut=False)
        for s in (-1, 1):
            b.beam('wood_dark', (s * (X - t), HN, z), (0, HN + rise - 0.25, z), 0.12, 0.2, cut=False)
    # tower
    TH = 14.0
    b.rect_walls(-TX, TX, zf - 0.01, tz1, 0, 4.2, 0.5, 'brick', 'plaster', sides='flr',
                 front=[D(0, 1.8, 2.7, lmat='wood_dark', fmat='wood_dark', leaf='open', leaf2=True, fw=0.1)], maxe=2.4)
    lv = dict(kind='window', w=1.1, h=2.4, sill=6.0, frame=None, style='boarded', boards=5, sillbox=True, lintel='concrete', nocol=True)
    b.rect_walls(-TX, TX, zf - 0.01, tz1, 4.2, TH, 0.5, 'brick', HID, sides='flr',
                 front=[dict(lv, at=0), dict(kind='window', at=0, w=1.0, h=1.6, sill=1.0, style='dark', frame='lite', fmat='metal_dark', lintel='concrete')],
                 left=[dict(lv, at=(zf + tz1) / 2)], right=[dict(lv, at=(zf + tz1) / 2)], maxe=2.6, col=False)
    b.wall((-TX + 0.5, zf - 0.01), (TX - 0.5, zf - 0.01), HN + 0.5, TH, 0.5, 'brick', HID, [dict(lv, at=0, sill=3.7)], col=False, maxe=2.6, caps=(False, False))
    for sx in (-1, 1): b.box('brick', (sx * TX, HN + 0.5, zf - 0.012), (sx * (TX - 0.5), TH, zf + 0.02), hide=('+z', '+y', '-y', '+x', '-x'), maxe=2.6)
    b.box('plaster', (-TX + 0.5, 4.2, zf), (TX - 0.5, 4.4, tz1 - 0.5), hide=('+y',))
    b.box('concrete', (-TX - 0.15, TH, zf - 0.15), (TX + 0.15, TH + 0.35, tz1 + 0.15), bevel=0.06, maxe=3.0)     # cornice
    b.box('concrete', (-TX - 0.08, 4.1, zf + 0.4), (TX + 0.08, 4.3, tz1 + 0.08), hide=('-z',))                      # string course
    cz = (zf + tz1) / 2
    for sx in (-1, 1):                                  # corner pinnacles, clock faces, plinth, eaves band, window hoods
        for sz in (zf + 0.2, tz1 - 0.2):
            b.cyl('concrete', (sx * (TX - 0.2), TH + 0.35, sz), (sx * (TX - 0.2), TH + 2.0, sz), 0.33, 0.03, n=4, phase=PI / 4, smooth=False, cut=False)
        Mc = TR(sx * (TX + 0.02), 11.9, cz, yaw=sx * PI / 2)
        b.cyl('paint_white', (Mc @ np.array((0, 0, 0, 1)))[:3], (Mc @ np.array((0, 0, 0.06, 1)))[:3], 0.75, n=14, cap_mat='paint_white')
        b.box('metal_dark', (-0.03, 0, 0.06), (0.03, 0.6, 0.08), M=Mc); b.box('metal_dark', (0, -0.03, 0.06), (0.42, 0.03, 0.08), M=Mc)
        b.box('concrete', (sx * X - 0.05 * (sx < 0) - 0.0, 0, zb), (sx * X + 0.05 * (sx > 0), 0.7, zf), hide=('-y',), maxe=4.0) if False else None
        for z in (-7.2, -2.4, 2.4):
            b.prism('concrete', [(z - 0.75, 4.55), (z + 0.75, 4.55), (z, 5.35)], 'x', sx * X - 0.02, sx * X + 0.07)
        b.box('concrete', (min(sx * X, sx * (X + 0.06)), HN - 0.3, zb), (max(sx * X, sx * (X + 0.06)), HN - 0.05, zf), maxe=4.0)
    Mc = TR(0, 11.9, tz1 + 0.02)
    b.cyl('paint_white', (0, 11.9, tz1 + 0.02), (0, 11.9, tz1 + 0.08), 0.75, n=14); b.box('metal_dark', (-0.03, 0, 0.06), (0.03, 0.6, 0.08), M=Mc); b.box('metal_dark', (0, -0.03, 0.06), (0.42, 0.03, 0.08), M=Mc)
    b.prism('concrete', [(-1.25, 2.75), (1.25, 2.75), (0, 4.0)], 'z', tz1 - 0.02, tz1 + 0.12)                      # door gable hood
    b.cyl('concrete', (0, 4.2, zb - 0.06), (0, 4.2, zb + 0.02), 1.15, n=14, cut=False)                              # rose window surround
    b.cyl('glass', (0, 4.2, zb - 0.08), (0, 4.2, zb - 0.06), 0.9, n=14, cut=False)
    b.box('wood_dark', (-0.06, 21.0 - 9.5 + 0.0, 0), (0.06, 21.0 - 9.5 + 0.0, 0)) if False else None
    b.cyl('roof_shingle', (0, TH + 0.35, cz), (0, TH + 10.5, cz), TX * 1.45, 0.06, n=4, phase=PI / 4, smooth=False, segs=4, cap='wood_dark')
    b.ray_cut((-5.5, TH + 2.2, cz - 4), (5.5, TH + 9.5, cz + 4.5), 2.6, scorch=1.0, rebar=0)
    b.ray_cut((-5.5, TH + 5.2, cz - 4), (5.5, TH + 12.5, cz + 4.5), 2.6, scorch=1.0, rebar=0)
    # fallen spire tip
    Ms = TR(5.9, 0.9, 8.2, yaw=0.5, roll=-1.35)
    a = (Ms @ np.array((0, 0, 0, 1)))[:3]; c = (Ms @ np.array((0, 4.6, 0, 1)))[:3]
    b.cyl('roof_shingle', a, c, 1.35, 0.05, n=4, smooth=False, cut=False, cap_mat='wood_dark')
    b.col_box((4.6, 0, 6.9), (9.6, 1.6, 9.6))
    b.rubble_mound(5.6, 8.4, 2.0, 1.6, 0.4); b.chunks(8, 3.2, 8.5, 6.0, 11.5, mats=('roof_shingle', 'brick', 'wood_dark'))
    for sx in (-1, 1):                               # entrance steps cheeks
        b.box('concrete', (sx * 1.5 - 0.2, 0, tz1), (sx * 1.5 + 0.2, 0.18, tz1 + 0.9), hide=('-y', '-z'), bevel=0.03)
    b.box('concrete', (-1.3, 0, tz1), (1.3, 0.04, tz1 + 1.2), hide=('-y', '-z'))
    # interior: pews, altar
    rows = [zb + 4.6 + 1.25 * k for k in range(8)]
    for k, z in enumerate(rows):
        for s in (-1, 1):
            x0, x1 = (0.9, 3.9) if s > 0 else (-3.9, -0.9)
            if (k, s) in ((2, 1), (3, 1)): continue                 # crushed under the roof fall
            if (k, s) == (6, -1):
                pew(b, -1.5, 1.5, 0, M=TR(-2.6, FLOOR + 0.05, z + 0.3, yaw=0.5, pitch=1.45)); continue
            pew(b, x0, x1, 0, M=TR(0, FLOOR, z))
    b.col_box((-3.9, 0, rows[0] - 0.3), (-0.9, 0.95, rows[5] + 0.25)); b.col_box((-3.9, 0, rows[6] - 0.5), (-0.9, 0.95, rows[7] + 0.25))
    b.col_box((0.9, 0, rows[0] - 0.3), (3.9, 0.95, rows[1] + 0.25)); b.col_box((0.9, 0, rows[4] - 0.3), (3.9, 0.95, rows[7] + 0.25))
    b.box('wood_planks', (-X + t, FLOOR, zb + t), (X - t, FLOOR + 0.12, zb + 3.4), hide=('-y', '-z'), maxe=2.4, mats={'+z': 'wood_dark'})     # chancel step (walk-over)
    b.box('concrete', (-1.1, FLOOR + 0.12, zb + 1.3), (1.1, 1.15, zb + 2.1), bevel=0.04, hide=('-y',)); b.col_box((-1.1, 0, zb + 1.3), (1.1, 1.15, zb + 2.1))
    b.box('fabric', (-1.2, 1.15, zb + 1.25), (1.2, 1.17, zb + 2.15))
    b.box('wood_dark', (-0.07, 2.2, zb + t), (0.07, 4.6, zb + t + 0.08), hide=('-z',)); b.box('wood_dark', (-0.6, 3.7, zb + t), (0.6, 3.84, zb + t + 0.08), hide=('-z',))
    b.box('wood_dark', (3.5, FLOOR + 0.12, zb + 2.6), (4.0, 1.3, zb + 3.1), hide=('-y',))
    b.cyl('metal_bare', (-0.8, 1.17, zb + 1.7), (-0.8, 1.45, zb + 1.7), 0.03, n=5); b.cyl('emit_warm', (-0.8, 1.45, zb + 1.7), (-0.8, 1.53, zb + 1.7), 0.025, 0.005, n=5)
    # damage: roof punched in over the right pews
    b.bite((3.6, 9.9, -2.2), 3.6, scale=(1.0, 1.2, 1.25), scorch=0.9, rebar=0, colgap=False)
    b.rubble_mound(2.4, rows[2] + 0.6, 1.7, 1.5, 0.4, y=FLOOR)
    b.chunks(8, 0.6, 4.0, rows[1], rows[4], mats=('roof_shingle', 'wood_dark', 'brick'), y=FLOOR)
    b.beam('wood_dark', (0.6, 0.3, -3.6), (3.9, 3.6, -1.2), 0.14, 0.2, cut=False)
    b.wall_colliders()
    b.col_box((-TX, 4.2, zf), (TX, TH + 4.0, tz1)); b.col_box((-X, HN, zb), (X, HN + 2.6, zf))
    b.door(0, tz1 - 0.25, 0)
    b.loot('medical', -4.0, zb + 1.2, PI / 2); b.loot('crate', 3.9, zb + 1.0, -PI / 2); b.loot('food', -1.7, 9.6, PI / 2) if False else b.loot('food', -1.75, 7.6, PI / 2)
    b.loot('locker', 1.75, 8.4, -PI / 2)
    b.light('lamp', -0.8, 1.5, zb + 1.7); b.light('fire', 0, FLOOR, 3.6)
    b.spawn(0, -1.0); b.spawn(0, 7.8)


def gondola(b, x0, z0, x1, z1, h=1.4):
    b.shelf(x0, z0, x1, z1, h=h, n=3, load=0.8)


@model('shop_row', 8000, True, views=[dict(name='ext', az=25, el=16), dict(name='ext2', az=200, el=22), dict(name='int', az=10, el=60, clip_y=3.3, ortho=True)])
def shop_row(b):
    t = 0.3
    X, Z = 11.0, 5.0
    H, HC = 4.5, 3.4
    ux = [-X, -X / 3, X / 3, X]
    b.box('tiles_floor', (-X + 0.02, -0.06, -Z + 0.02), (X - 0.02, FLOOR, Z - 0.02), maxe=1.6, hide=('-y',), cut=False)
    b.box('concrete', (-X - 0.3, -0.06, Z), (X + 0.3, 0.03, Z + 2.2), maxe=3.8, hide=('-y', '-z'), cut=False)        # pavement apron
    sw = dict(frame='full', fmat='metal_dark', sillmat='concrete', fw=0.06)
    front = []; doors = []
    for k in range(3):
        c = (ux[k] + ux[k + 1]) / 2
        dx = c + 2.3 if k != 1 else c
        doors.append(dx)
        front.append(D(dx, 1.6, 2.4, fmat='metal_dark', lmat='metal_dark', leaf=['open', 'none', 'fallen'][k], fw=0.06))
        if k == 1:
            front += [W(c - 2.2, 2.2, 1.9, 0.5, mull=(1, 0), shards=5, **sw), W(c + 2.2, 2.2, 1.9, 0.5, mull=(1, 0), style='boarded', boards=5, nocol=True, **sw)]
        else:
            front.append(W(c - 1.1, 4.0, 1.9, 0.5, mull=(2, 0), shards=7 if k == 0 else 3, **sw))
    hw = dict(kind='window', w=1.0, h=0.6, sill=2.2, frame='lite', fmat='metal_dark', style='dark', nocol=True)
    b.rect_walls(-X, X, -Z, Z, 0, H, t, 'brick', 'plaster', front=front,
                 back=[D(-9.2, 1.5, 2.3, lmat='metal_plate', fmat='metal_dark', leaf='ajar'), D(5.6, 1.5, 2.3, lmat='metal_plate', fmat='metal_dark', leaf='none'),
                       dict(hw, at=-5.5), dict(hw, at=-1.5), dict(hw, at=1.8), dict(hw, at=9.0)], maxe=1.5, rebar=True)
    for xx, gz in ((ux[1], -2.8), (ux[2], -2.2)):
        b.wall((xx - 0.09, Z - t), (xx - 0.09, -Z + t), 0, HC, 0.18, 'plaster', 'plaster', [G(gz, 2.0, 2.4)], caps=(False, False), top=False, maxe=2.4, band=False, rebar=True)
    # roof slab + parapet coping
    b.box('plaster', (-X + t, HC, -Z + t), (X - t, HC + 0.22, Z - t), maxe=2.3, mats={'+y': 'concrete_dirty'}, rebar=True)
    for (a, c) in (((-X - 0.04, H, Z - t - 0.04), (X + 0.04, H + 0.08, Z + 0.04)), ((-X - 0.04, H, -Z - 0.04), (X + 0.04, H + 0.08, -Z + t + 0.04)),
                   ((-X - 0.04, H, -Z + t + 0.04), (-X + t + 0.04, H + 0.08, Z - t - 0.04)), ((X - t - 0.04, H, -Z + t + 0.04), (X + 0.04, H + 0.08, Z - t - 0.04))):
        b.box('concrete', a, c, maxe=4.0)
    # fascia signs + awnings
    cols = ['paint_red', 'paint_white', 'paint_yellow']
    for k in range(3):
        x0, x1 = ux[k] + 0.35, ux[k + 1] - 0.35
        b.box(cols[k], (x0, 2.95, Z + 0.005), (x1, 3.95, Z + 0.14), hide=('-z',), bevel=0.02, maxe=3.8)
        b.box('metal_dark', (x0 + 0.5, 3.2, Z + 0.14), (x1 - 0.5, 3.7, Z + 0.16), hide=('-z',))            # blank lettering plate
        if k == 1:      # awning frame only, cloth burnt off
            for xx in np.linspace(x0, x1, 4):
                b.rod('metal_dark', [(xx, 2.92, Z + 0.02), (xx, 2.5, Z + 1.3)], r=0.02, n=4)
            b.rod('metal_dark', [(x0, 2.5, Z + 1.3), (x1, 2.5, Z + 1.3)], r=0.02, n=4)
        else:
            Ma = frame((x0, 2.92, Z + 0.01), (1, 0, 0), (0, math.cos(0.32), math.sin(0.32)))
            b.box('fabric', (0, 0, 0), (x1 - x0, 0.03, 1.4), M=Ma, maxe=2.5, cap='fabric')
            b.box('fabric', (x0, 2.25, Z + 1.34), (x1, 2.5, Z + 1.36), maxe=2.5)
    for k in range(3):                                   # roller-shutter housings, wall lamps, kick plates
        x0, x1 = ux[k] + 0.35, ux[k + 1] - 0.35
        b.box('metal_plate', (x0, 2.62, Z + 0.005), (x1, 2.92, Z + 0.2), hide=('-z',), maxe=3.8, bevel=0.02)
        if k == 0:
            b.box('corrugated', (doors[0] - 4.6, 1.75, Z + 0.03), (doors[0] - 0.9, 2.62, Z + 0.07), hide=('-z',), maxe=2.0)       # shutter stuck part-way
    for xx in (ux[1], ux[2]):
        b.box('brick', (xx - 0.3, 0, Z), (xx + 0.3, H, Z + 0.1), hide=('-z', '-y'), maxe=2.3); b.box('metal_dark', (xx - 0.1, 2.3, Z + 0.1), (xx + 0.1, 2.55, Z + 0.3), hide=('-z',))
    band(b, -X, X, -Z, Z, 0.0, 0.5, 'concrete', gaps={'b': [(-9.95, -8.45), (4.85, 6.35)]}, sides='blr', maxe=3.0)
    band(b, -X, X, -Z, Z, H - 0.5, H - 0.3, 'concrete', sides='blr', maxe=3.0)
    for xx in (-9.0, -5.5, -1.8, 1.8, 5.5):             # pavement bollards
        b.cyl('metal_dark', (xx, 0.03, Z + 1.95), (xx, 0.9, Z + 1.95), 0.07, n=6, cut=False)
    b.box('concrete', (-X - 0.3, -0.06, Z + 2.2), (X + 0.3, 0.03, Z + 2.4), hide=('-y', '-z'), maxe=3.8, cut=False, mats={'+y': 'concrete_dirty'})
    # services
    for xx in (-X + 0.5, 0.2, X - 0.6):
        b.cyl('metal_dark', (xx, 0, -Z - 0.07), (xx, H - 0.2, -Z - 0.07), 0.05, n=6, caps=(False, False))
    for k, xx in enumerate((-7.5, -1.0, 2.5)):
        b.ac_unit(xx, HC + 0.22, -1.5 + k * 0.8, 1.3, 1.0, 0.9, yaw=k * 0.2)
    b.box('metal_plate', (-4.6, HC + 0.22, 1.2), (-3.8, HC + 0.6, 2.0), bevel=0.03, hide=('-y',))
    b.cyl('metal_plate', (5.0, HC + 0.22, 0.5), (5.0, HC + 0.9, 0.5), 0.2, n=8); b.cyl('metal_plate', (5.0, HC + 0.9, 0.5), (5.0, HC + 1.0, 0.5), 0.32, 0.2, n=8)
    meter_box(b, TR(-X, 0, -2.5, yaw=-PI / 2)); meter_box(b, TR(-X, 0, -1.6, yaw=-PI / 2))
    b.box('metal_plate', (-6.8, 0, -Z - 1.2), (-4.6, 1.3, -Z - 0.2), bevel=0.04, hide=('-y',), mats={'+y': 'plastic_dark'}); b.col_box((-6.8, 0, -Z - 1.2), (-4.6, 1.3, -Z - 0.2))   # dumpster
    # unit 1: convenience store
    gondola(b, -9.2, -2.2, -8.5, 1.6); gondola(b, -6.9, -2.2, -6.2, 1.6)
    b.counter(-5.6, 2.6, -4.0, 3.3, h=1.0)
    b.shelf(-X + t + 0.02, -3.6, -X + t + 0.55, 2.8, h=2.1, n=5, load=0.7)
    # unit 2: cafe
    b.counter(-3.2, -3.0, -2.5, 0.8, h=1.05, top='wood_planks'); b.counter(-2.5, -3.0, 0.6, -2.4, h=1.05, top='wood_planks')
    b.table(1.6, 1.4, 0.9, 0.9, 0.75); b.table(-0.6, 2.6, 0.9, 0.9, 0.75, yaw=0.8, over=True, col=False)
    b.shelf(1.2, -Z + t + 0.02, 3.3, -Z + t + 0.5, h=2.0, n=4, mat='wood_dark', board='wood_dark')
    # unit 3: pharmacy (wrecked)
    b.counter(5.0, -1.9, 9.4, -1.3, h=1.0, mat='paint_white')
    b.shelf(X - t - 0.52, -4.3, X - t - 0.02, -0.4, h=2.1, n=5, mat='paint_white', board='paint_white', load=0.6)
    gondola(b, 5.4, 0.6, 6.1, 3.4)
    # damage: heat-ray bite on the front-right corner down to the ground + roof punched in over unit 3
    b.bite((11.6, 3.4, 5.6), 4.0, scale=(1, 1.15, 1), rebar=10)
    b.bite((7.6, 4.9, -0.6), 2.3, scale=(1.3, 0.8, 1.2), scorch=0.8, rebar=6)
    b.rubble_mound(10.6, 5.6, 2.8, 2.2, 0.55); b.rubble_mound(7.6, -0.2, 1.6, 1.4, 0.4, y=FLOOR); b.rubble_mound(9.4, 3.0, 1.3, 1.5, 0.35, y=FLOOR)
    b.chunks(12, 8.0, 13.5, 3.0, 8.0, mats=('brick', 'concrete_dirty', 'concrete')); b.chunks(6, 6.2, 9.0, -1.2, 1.2, mats=('concrete_dirty', 'plaster'), y=FLOOR)
    b.wall_colliders()
    b.col_box((-X, HC, -Z), (X, H, Z))
    for dx in doors: b.door(dx, Z - 0.15, 0)
    b.door(-9.2, -Z + 0.15, PI); b.door(5.6, -Z + 0.15, PI)
    b.loot('food', -7.7, -4.2, 0); b.loot('crate', -4.4, -4.2, 0); b.loot('food', -1.2, -4.2, 0) if False else b.loot('food', 0.0, -1.9, 0)
    b.loot('medical', 7.2, -4.2, 0); b.loot('medical', 4.2, -3.6, PI / 2) if False else b.loot('locker', 4.25, 3.6, PI / 2)
    b.loot('tool', -3.2, 3.9, PI) if False else b.loot('tool', 3.2, 0.6, -PI / 2)
    b.light('fire', 0.6, FLOOR, 3.2)
    b.spawn(-7.7, 3.2); b.spawn(0.0, 0.4)


def pump(b, x, z, M=None):
    M = TR(x, 0.18, z) if M is None else M
    b.box('paint_white', (-0.25, 0, -0.45), (0.25, 1.35, 0.45), M=M, bevel=0.03, hide=('-y',))
    b.box('paint_red', (-0.27, 1.35, -0.47), (0.27, 1.95, 0.47), M=M, bevel=0.03)
    for s in (-1, 1):
        b.box('plastic_dark', (s * 0.251 - 0.005, 1.45, -0.3), (s * 0.251 + 0.025 * s, 1.8, 0.3), M=M)
        b.box('metal_dark', (s * 0.26 - 0.01, 0.6, 0.2), (s * 0.26 + 0.07 * s, 1.1, 0.32), M=M)
        P = lambda q: (M @ np.array((*q, 1.0)))[:3]
        b.rod('rubber', [P((s * 0.3, 1.0, 0.26)), P((s * 0.42, 0.35, 0.1)), P((s * 0.3, 0.5, -0.3)), P((s * 0.27, 1.2, -0.38))], r=0.02, n=4)


@model('gas_station', 7000, True, views=[dict(name='ext', az=30, el=16), dict(name='ext2', az=205, el=22), dict(name='int', az=10, el=60, clip_y=3.2, ortho=True)])
def gas_station(b):
    t = 0.25
    # ---- canopy over two pump islands (front), kiosk behind
    cx0, cx1, cz0, cz1 = -7.5, 7.5, 0.6, 9.4
    CY = 5.0
    b.box('paint_white', (cx0, CY, cz0), (cx1, CY + 0.75, cz1), maxe=2.6, mats={'-y': 'metal_plate', '+y': 'concrete_dirty'}, cap='metal_dark', rebar=True)
    b.box('paint_red', (cx0 - 0.03, CY + 0.2, cz0 - 0.03), (cx1 + 0.03, CY + 0.5, cz1 + 0.03), maxe=3.0, hide=('-y', '+y'), cap='metal_dark')
    for ix in (-3.8, 3.8):
        b.box('concrete', (ix - 0.65, 0, 2.4), (ix + 0.65, 0.18, 7.6), bevel=0.05, hide=('-y',), maxe=2.8, cut=False)
        for z in (3.0, 7.0):
            b.box('paint_white', (ix - 0.2, 0.18, z - 0.2), (ix + 0.2, CY, z + 0.2), maxe=2.6, hide=('-y', '+y'), cap='metal_dark', rebar=True)
            b.box('paint_red', (ix - 0.23, 0.18, z - 0.23), (ix + 0.23, 1.2, z + 0.23), hide=('-y',))
            b.col_box((ix - 0.23, 0, z - 0.23), (ix + 0.23, CY, z + 0.23))
        for z in (4.2, 5.8):
            if ix > 0 and z > 5:
                pump(b, 0, 0, M=TR(ix + 1.3, 0.3, z + 0.4, yaw=0.5, roll=-1.5)); b.col_box((ix + 0.6, 0, z - 0.4), (ix + 2.9, 0.6, z + 1.0))
            else:
                pump(b, ix, z); b.col_box((ix - 0.28, 0, z - 0.48), (ix + 0.28, 2.0, z + 0.48))
        for z in (2.05, 7.95):         # bollards
            for sx in (-0.4, 0.4):
                b.cyl('paint_yellow', (ix + sx, 0, z), (ix + sx, 0.95, z), 0.07, n=6)
        b.box('metal_plate', (ix - 0.5, CY - 0.05, 4.0), (ix + 0.5, CY, 6.0), hide=('+y',))
    b.box('emit_warm', (-4.2, CY - 0.07, 4.6), (-3.4, CY - 0.05, 5.4), hide=('+y',))
    # price sign pylon
    b.box('metal_dark', (8.9, 0, 9.8), (9.2, 7.2, 10.1), hide=('-y',), maxe=3.8); b.col_box((8.9, 0, 9.8), (9.2, 7.2, 10.1))
    b.box('paint_red', (8.2, 5.4, 9.87), (9.9, 7.0, 10.03), bevel=0.03); b.box('paint_white', (8.3, 3.4, 9.89), (9.8, 5.2, 10.01), bevel=0.03)
    for k in range(3):
        b.box('plastic_dark', (8.4, 3.55 + k * 0.55, 9.88), (9.7, 3.95 + k * 0.55, 10.02))
    # ---- kiosk
    kx0, kx1, kz0, kz1 = -5.5, 5.5, -8.6, -2.2
    H, HC = 3.7, 3.1
    b.box('tiles_floor', (kx0 + 0.02, -0.06, kz0 + 0.02), (kx1 - 0.02, FLOOR, kz1 - 0.02), maxe=1.5, hide=('-y',), cut=False)
    b.box('concrete', (cx0 - 0.5, -0.06, cz0 - 0.4), (cx1 + 0.5, 0.025, cz1 + 0.4), maxe=2.6, hide=('-y',), cut=False)
    sw = dict(frame='full', fmat='metal_dark', sillmat='concrete', fw=0.06)
    b.rect_walls(kx0, kx1, kz0, kz1, 0, H, t, 'plaster', 'plaster',
                 front=[D(1.4, 1.7, 2.4, fmat='metal_dark', lmat='metal_dark', leaf='open', fw=0.06), W(-2.4, 4.2, 1.8, 0.6, mull=(2, 0), shards=7, **sw), W(4.0, 1.8, 1.8, 0.6, mull=(0, 0), style='boarded', boards=5, nocol=True, **sw)],
                 back=[D(3.6, 1.5, 2.3, lmat='metal_plate', fmat='metal_dark', leaf='ajar')],
                 left=[W(-5.0, 1.2, 0.7, 2.0, style='dark', frame='lite', fmat='metal_dark', nocol=True)], maxe=1.5, rebar=True)
    b.box('plaster', (kx0 + t, HC, kz0 + t), (kx1 - t, HC + 0.2, kz1 - t), maxe=2.3, mats={'+y': 'concrete_dirty'}, rebar=True)
    b.box('paint_red', (kx0 - 0.5, H, kz0 - 0.3), (kx1 + 0.5, H + 0.35, kz1 + 1.1), maxe=2.8, mats={'-y': 'metal_plate', '+y': 'concrete_dirty'}, cap='metal_dark', rebar=True)
    b.box('paint_white', (kx0 - 0.52, H + 0.1, kz0 - 0.32), (kx1 + 0.52, H + 0.22, kz1 + 1.12), maxe=3.0, hide=('-y', '+y'), cap='metal_dark')
    b.wall((-1.4, kz0 + t), (-1.4, -5.6), 0, HC, 0.12, 'plaster', 'plaster', [], caps=(False, True), top=False, maxe=2.4)       # store room stub wall
    b.ac_unit(-2.5, H + 0.35, -6.0, 1.3, 1.0, 0.9); b.ac_unit(2.6, H + 0.35, -5.0, 1.0, 0.9, 0.8, yaw=0.3)
    b.cyl('metal_dark', (kx1 + 0.06, 0, kz0 + 0.4), (kx1 + 0.06, H, kz0 + 0.4), 0.05, n=6, caps=(False, False))
    b.box('metal_plate', (kx0 - 1.3, 0, -7.6), (kx0 - 0.15, 1.7, -6.2), bevel=0.04, hide=('-y',)); b.col_box((kx0 - 1.3, 0, -7.6), (kx0 - 0.15, 1.7, -6.2))   # ice / propane cage
    for k in range(3): b.box('metal_dark', (kx0 - 1.32, 0.3 + k * 0.5, -7.58), (kx0 - 1.3, 0.34 + k * 0.5, -6.22))
    # interior
    b.counter(-0.2, -7.0, 3.0, -6.3, h=1.0); b.counter(-0.9, -7.0, -0.2, -4.9, h=1.0)
    b.shelf(-1.2, kz0 + t + 0.02, 2.4, kz0 + t + 0.5, h=2.1, n=5, load=0.7)
    gondola(b, -4.4, -6.6, -3.7, -3.6); gondola(b, -2.7, -5.0, -2.0, -3.0) if False else None
    b.shelf(kx0 + t + 0.02, -7.0, kx0 + t + 0.6, -3.2, h=2.0, n=4, mat='paint_white', board='metal_plate', load=0.4)       # fridge wall
    b.shelf(kx1 - t - 0.55, -6.4, kx1 - t - 0.02, -3.0, h=2.0, n=5, load=0.7)
    b.crate(4.6, -7.9, 0.6, mat='cardboard')
    # ---- damage: heat ray swept across the canopy corner and down the right-hand columns, kiosk rear corner bitten
    b.ray_cut((2.5, 9.5, 13.5), (11.5, 2.2, 3.6), 2.7, rebar=8)
    b.bite((-6.2, 3.9, -9.2), 2.7, scale=(1.2, 1, 1), rebar=6)
    b.rubble_mound(7.6, 7.6, 2.2, 1.8, 0.4); b.chunks(9, 5.0, 10.5, 5.5, 10.5, mats=('concrete_dirty', 'metal_plate', 'paint_white'))
    b.rubble_mound(-6.0, -9.0, 1.8, 1.4, 0.4); b.chunks(6, -8.0, -4.0, -10.5, -8.0, mats=('concrete_dirty', 'plaster', 'brick'))
    b.wall_colliders()
    b.col_box((kx0, HC, kz0), (kx1, H + 0.35, kz1)); b.col_box((cx0, CY, cz0), (cx1 - 3.5, CY + 0.75, cz1)); b.col_box((cx1 - 3.5, CY, cz0), (cx1, CY + 0.75, cz1 - 4.0))
    b.door(1.4, kz1 - 0.12, 0); b.door(3.6, kz0 + 0.12, PI)
    b.loot('food', -3.0, -8.0, 0) ; b.loot('medical', 1.2, -7.6, 0) if False else b.loot('locker', -4.9, -7.9, PI / 2) if False else None
    b.loot('crate', -4.6, -8.0, 0.3) if False else b.loot('crate', -2.2, -6.4, PI) if False else None
    b.loot('weapon', 1.4, -5.9, 0) if False else b.loot('weapon', 1.2, -7.4, 0)
    b.loot('tool', 4.6, -2.9, PI); b.loot('medical', 0.2, -2.9, PI) if False else b.loot('medical', -4.2, -2.9, PI)
    b.light('lamp', -3.8, CY - 0.08, 5.0); b.light('fire', 1.6, FLOOR, -4.0)
    b.spawn(1.4, -4.2); b.spawn(0, 5.0)

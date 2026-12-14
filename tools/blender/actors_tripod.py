"""HARROW tripod -> game/public/models/actors/tripod.glb
python3 actors_tripod.py [--preview]
Top-level nodes: Hull (children Eye, Emitter>EmitterTip, Searchlight, HipA/B/C, TentacleRootL/R),
LegUpper, LegLower, Foot, TentacleSeg, TentacleClaw.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy
from mathutils import Matrix, Vector
import actors_common as C
import actors_tripod_parts as P

BUDGET = {'Hull+Eye+Emitter': 14000, 'LegUpper': 2500, 'LegLower': 2500, 'Foot': 2000, 'TentacleSeg': 150, 'TentacleClaw': 600}


def build():
    C.reset_scene()
    hull = P.build_hull().to_object('Hull')
    eye = P.build_eye().to_object('Eye', parent=hull, loc=P.EYE_POS)
    emi = P.build_emitter().to_object('Emitter', parent=hull, loc=P.EMITTER_POS)
    C.empty('EmitterTip', (0, 0, 2.5), emi)
    C.empty('Searchlight', P.SEARCH_POS, hull)
    for k in 'ABC':
        C.empty('Hip' + k, P.hip_pos(k), hull, 0.5)
    C.empty('TentacleRootL', P.TENT_L, hull)
    C.empty('TentacleRootR', P.TENT_R, hull)
    C.finish([hull, eye, emi], ao_dist=2.2)
    parts = {}
    for name, mb, d in (('LegUpper', P.build_leg_upper(), 0.9), ('LegLower', P.build_leg_lower(), 0.8),
                        ('Foot', P.build_foot(), 0.6), ('TentacleSeg', P.build_tentacle_seg(), 0.3),
                        ('TentacleClaw', P.build_tentacle_claw(), 0.3)):
        ob = mb.to_object(name)
        C.finish([ob], ao_dist=d, floor=0.0 if name == 'Foot' else None)
        parts[name] = ob
    tris, size, per = C.scene_stats()
    groups = dict(per); groups['Hull+Eye+Emitter'] = per['Hull'] + per['Eye'] + per['Emitter']
    for k, b in BUDGET.items():
        assert groups[k] <= b, 'over budget %s: %d > %d' % (k, groups[k], b)
    hs = C.scene_stats([hull, eye, emi])[1]
    extra = {
        'parts': {k: {'tris': v} for k, v in per.items()},
        'hullSize': hs,
        'hips': {k: [round(v, 4) for v in P.hip_pos(k)] for k in 'ABC'},
        'legUpperLength': 11.0, 'legLowerLength': 13.0, 'ankleHeight': 0.9, 'kneeAxis': 'x',
        'eye': list(P.EYE_POS), 'emitter': list(P.EMITTER_POS), 'emitterTipLocal': [0, 0, 2.5],
        'searchlight': list(P.SEARCH_POS), 'tentacleRoots': {'L': list(P.TENT_L), 'R': list(P.TENT_R)},
        'suggestedHullHeight': 19.0,
        'colliders': [{'c': [0, 0, 0], 'h': [3.2, 2.2, 4.0], 'yaw': 0}],
    }
    C.export_and_register("tripod.glb", extra)
    print("GROUPS", groups)


Cm = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))


def gmat(xa, ya, za, pos):
    m = Matrix.Identity(4)
    for i, a in enumerate((xa, ya, za)):
        for r in range(3):
            m[r][i] = a[r]
    for r in range(3):
        m[r][3] = pos[r]
    return Cm @ m @ Cm.inverted()


def posed(hull_h=19.0, spread=9.5, lift=None):
    """import tripod.glb and assemble a standing pose (hull raised, legs solved with 2-bone IK)."""
    C.reset_scene()
    C.import_glb(os.path.join(C.OUT, 'tripod.glb'))
    ob = bpy.data.objects
    ob['Hull'].location = C.g2b((0, hull_h, 0))
    for k in 'ABC':
        hp = np.array(P.hip_pos(k)) + (0, hull_h, 0)
        az = P.HIP_AZ[k]
        r = np.array((math.sin(az), 0, math.cos(az)))
        foot = r * spread
        if lift and k == lift[0]:
            foot = foot + r * lift[1] + np.array((0, lift[2], 0))
        ank = foot + (0, 0.9, 0)
        d = ank - hp; L = np.linalg.norm(d); a, b = 11.0, 13.0
        ang = math.acos(max(-1, min(1, (a * a + L * L - b * b) / (2 * a * L))))
        xax = np.cross(np.array((0, 1.0, 0)), r)  # hinge axis
        dn = d / L
        up_dir = C.R(xax, -ang)[:3, :3] @ dn  # rotate toward up/out
        if up_dir[1] < (C.R(xax, ang)[:3, :3] @ dn)[1]:
            up_dir = C.R(xax, ang)[:3, :3] @ dn
        knee = hp + up_dir * a
        y1 = up_dir; z1 = np.cross(xax, y1)
        y2 = (ank - knee) / np.linalg.norm(ank - knee); z2 = np.cross(xax, y2)
        for src, mat in (('LegUpper', gmat(xax, y1, z1, hp)), ('LegLower', gmat(xax, y2, z2, knee)),
                         ('Foot', gmat(xax, (0, 1, 0), r, foot))):
            o = ob[src].copy(); bpy.context.scene.collection.objects.link(o)
            o.matrix_world = mat
    # tentacles hanging from the roots
    for nm, sway in (('TentacleRootL', 1), ('TentacleRootR', -1)):
        base = np.array(ob['Hull'].matrix_world @ ob[nm].location)
        base = np.array((base[0], base[2], -base[1]))
        pos = base; d = np.array((0, -1.0, 0))
        for i in range(9):
            ang = 0.09 * i * sway
            d = np.array((math.sin(ang) * 0.6, -1, 0.25 * math.sin(i * 0.5)))
            d /= np.linalg.norm(d)
            xa = np.cross(d, (0, 0, 1.0)); xa /= np.linalg.norm(xa)
            o = ob['TentacleSeg' if i < 8 else 'TentacleClaw'].copy(); bpy.context.scene.collection.objects.link(o)
            o.matrix_world = gmat(xa, d, np.cross(xa, d), pos)
            pos = pos + d * 1.0
    for n in ('LegUpper', 'LegLower', 'Foot', 'TentacleSeg', 'TentacleClaw'):
        bpy.data.objects.remove(ob[n])


def previews():
    s = C.SCRATCH
    if '--quick' in sys.argv:
        posed()
        C.render_views(os.path.join(s, 'prev_tripod_quick.png'), views=((14, -8), (-150, -25)),
                       focus=(0, 18.6, 0.4), radius=5.6, floor_y=0.0, samples=20)
        return
    posed()
    C.render_views(os.path.join(s, 'prev_tripod_posed.png'), views=((28, 4), (115, 10), (180, 2), (-50, -3)),
                   human_at=(3, 0, 6), floor_y=0.0, samples=24, fov=36)
    posed()
    C.render_views(os.path.join(s, 'prev_tripod_hull.png'), views=((30, -12), (150, 12), (0, -45), (-75, 3)),
                   focus=(0, 18.6, 0), radius=6.0, floor_y=0.0, samples=28)
    posed()
    C.render_views(os.path.join(s, 'prev_tripod_front.png'), views=((12, -8), (90, -20), (20, 35), (180, -30)),
                   focus=(0, 18.6, 0.4), radius=5.6, floor_y=0.0, samples=28)
    posed()
    C.render_views(os.path.join(s, 'prev_tripod_leg.png'), views=((40, 5), (120, 10)),
                   focus=(0, 1.2, 9.5), radius=3.0, floor_y=0.0, samples=24, human_at=(1.6, 0, 9.5))


if __name__ == '__main__':
    build()
    if '--preview' in sys.argv:
        previews()

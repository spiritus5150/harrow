"""Re-import every building GLB listed in manifest_buildings.json and check it against the asset contract.

  python3 bld_validate.py
"""
import os, sys, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
from bld_lib import ALLOWED, validate_glb
from bld_common import REG
import bld_models_a, bld_models_b, bld_models_c   # noqa

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'game', 'public', 'models', 'env')
man = json.load(open(os.path.join(OUT, 'manifest_buildings.json')))
bad = 0
print('%-16s %6s %6s  %-22s %4s %4s %5s  %s' % ('name', 'tris', 'budget', 'size', 'cols', 'mark', 'AOmin', 'issues'))
for name, r in REG.items():
    issues = []
    if name not in man:
        print(name, 'MISSING from manifest'); bad += 1; continue
    e = man[name]
    path = os.path.join(OUT, name + '.glb')
    v = validate_glb(path, r['budget'])
    issues += v['errors']
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    if len(meshes) != 1: issues.append('mesh objects %d' % len(meshes))
    if any(o.type in ('CAMERA', 'LIGHT') for o in bpy.data.objects): issues.append('camera/light in file')
    if len(bpy.data.images): issues.append('images present')
    tris = 0; aomin = 1.0; aomean = 0
    for o in meshes:
        me = o.data
        if not me.color_attributes: issues.append('no colour attribute')
        if not me.uv_layers: issues.append('no uv')
        for m in me.materials:
            if m.name not in ALLOWED: issues.append('material ' + m.name)
        me.calc_loop_triangles(); tris += len(me.loop_triangles)
        if me.color_attributes:
            a = me.color_attributes[0]; c = np.zeros(len(a.data) * 4, np.float32); a.data.foreach_get('color', c); c = c.reshape(-1, 4)
            aomin = float(c[:, 0].min()); aomean = float(c[:, 0].mean())
            if c[:, 0].max() - c[:, 0].min() < 0.2: issues.append('AO has no contrast')
            if np.abs(c[:, 0] - c[:, 1]).max() > 0.02: issues.append('AO not greyscale')
        # flipped-normal heuristic: faces whose normal points toward the mesh centroid AND are on the hull-ish exterior
        if any(abs(s - 1) > 1e-4 for s in o.scale) or any(abs(x) > 1e-5 for x in o.location): issues.append('transform not applied')
        dims = [round(x, 2) for x in (o.dimensions.x, o.dimensions.z, o.dimensions.y)]
        if any(abs(a - b_) > 0.06 for a, b_ in zip(dims, e['size'])): issues.append('size mismatch %s vs %s' % (dims, e['size']))
    if tris != e['tris']: issues.append('manifest tris %d != %d' % (e['tris'], tris))
    if len(e['colliders']) > 40: issues.append('colliders > 40')
    for c in e['colliders']:
        if min(c['h']) <= 0: issues.append('degenerate collider'); break
        if c['c'][1] - c['h'][1] < -3.5: issues.append('collider below ground')
    if e['enterable']:
        types = [m['type'] for m in e['markers']]
        nl = types.count('loot')
        if not (2 <= nl <= 6) and name not in ('subway_entrance',): issues.append('loot markers %d' % nl)
        if types.count('spawn') < 1: issues.append('no spawn')
        if types.count('door') < 1 and name not in ('parking_deck', 'pier', 'house_ruin'): issues.append('no door marker')
        if types.count('light') > 3: issues.append('lights > 3')
        # spawn / loot points must not sit inside a blocking collider
        for m in e['markers']:
            if m['type'] in ('spawn', 'loot'):
                x, y, z = m['p']
                for c in e['colliders']:
                    if c.get('yaw', 0): continue
                    if abs(x - c['c'][0]) < c['h'][0] + (0.4 if m['type'] == 'spawn' else 0.0) and abs(z - c['c'][2]) < c['h'][2] + (0.4 if m['type'] == 'spawn' else 0.0) \
                            and c['c'][1] - c['h'][1] < y + 1.7 and c['c'][1] + c['h'][1] > y + 0.1:
                        issues.append('%s marker at %s inside collider' % (m.get('kind', m['type']), m['p'])); break
    bad += bool(issues)
    print('%-16s %6d %6d  %-22s %4d %4d %5.2f  %s' % (name, tris, r['budget'], e['size'], len(e['colliders']), len(e['markers']), aomin, '; '.join(issues) or 'ok'))
print('models with issues:', bad)

"""Validate every actor GLB: re-import into a clean scene, check nodes, COLOR_0/UV0, material
names, embedded images, triangle budgets; cross-check manifest.json.  python3 actors_validate.py"""
import sys, os, json, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import actors_common as C

BUDGET = {'tripod.glb': {'Hull+Eye+Emitter': 14000, 'LegUpper': 2500, 'LegLower': 2500, 'Foot': 2000, 'TentacleSeg': 150, 'TentacleClaw': 600},
          'drone.glb': 3000, 'tripod_wreck.glb': 15000, 'harvest_pod.glb': 2000, 'bloom_a.glb': 1200, 'bloom_b.glb': 1200, 'bloom_c.glb': 1200,
          'survivor.glb': 14000, 'pistol.glb': 2500, 'smg.glb': 2500, 'carbine.glb': 2500, 'shotgun.glb': 2500, 'hunting_rifle.glb': 2500,
          'amr.glb': 2500, 'emp_charge.glb': 2500}
NODES = {'tripod.glb': ['Hull', 'Eye', 'Emitter', 'EmitterTip', 'Searchlight', 'HipA', 'HipB', 'HipC', 'TentacleRootL', 'TentacleRootR', 'LegUpper',
                        'LegLower', 'Foot', 'TentacleSeg', 'TentacleClaw'],
         'drone.glb': ['Body', 'Eye'], 'survivor.glb': ['Rig', 'Survivor', 'DEF-hand.R', 'DEF-hand.L', 'DEF-head', 'DEF-spine.003', 'DEF-hips']}
for w in ('pistol', 'smg', 'carbine', 'shotgun', 'hunting_rifle', 'amr'):
    NODES[w + '.glb'] = ['Muzzle']
CLIPS = ['idle', 'walk', 'run', 'sprint', 'crouch_idle', 'crouch_walk', 'rifle_idle', 'rifle_walk', 'rifle_run', 'pistol_idle', 'fire', 'hit', 'death',
         'roll', 'interact', 'sit']


def glb(path):
    d = open(path, 'rb').read(); l = struct.unpack('<I', d[12:16])[0]
    return json.loads(d[20:20 + l])


def main():
    man = json.load(open(C.MANIFEST)); ok = True
    for name, budget in BUDGET.items():
        path = os.path.join(C.OUT, name); errs = []
        if not os.path.exists(path):
            print('MISSING', name); ok = False; continue
        j = glb(path)
        names = [n.get('name') for n in j['nodes']]
        for n in NODES.get(name, []):
            if n not in names: errs.append('node missing: ' + n)
        if j.get('images') or j.get('textures'): errs.append('embedded textures')
        if j.get('cameras') or 'KHR_lights_punctual' in j.get('extensions', {}): errs.append('camera/light present')
        for m in j.get('materials', []):
            if m['name'] not in C.CONTRACT_MATERIALS: errs.append('material not in contract: ' + m['name'])
        acc = j['accessors']; per = {}
        mesh_node = {n['mesh']: n.get('name') for n in j['nodes'] if 'mesh' in n}
        for mi, m in enumerate(j.get('meshes', [])):
            t = 0
            for p in m['primitives']:
                a = p['attributes']
                for need in ('COLOR_0', 'TEXCOORD_0', 'NORMAL'):
                    if need not in a: errs.append('%s lacks %s' % (m['name'], need))
                if 'material' not in p: errs.append('%s primitive without material' % m['name'])
                t += acc[p['indices']]['count'] // 3
            per[mesh_node.get(mi, m['name'])] = t
        tot = sum(per.values())
        if isinstance(budget, dict):
            g = dict(per); g['Hull+Eye+Emitter'] = per.get('Hull', 0) + per.get('Eye', 0) + per.get('Emitter', 0)
            for k, b in budget.items():
                if g.get(k, 1e9) > b: errs.append('over budget %s %s>%s' % (k, g.get(k), b))
        elif tot > budget: errs.append('over budget %d>%d' % (tot, budget))
        if name == 'survivor.glb':
            an = [a['name'] for a in j.get('animations', [])]
            for c in CLIPS:
                if c not in an: errs.append('clip missing: ' + c)
            if len(j.get('skins', [])) != 1: errs.append('expected one skin')
            if os.path.getsize(path) > 6e6: errs.append('file > 6 MB')
        # clean re-import
        C.reset_scene()
        objs = C.import_glb(path)
        for o in objs:
            if o.type == 'MESH' and not o.name.startswith('Icosphere') and not o.data.color_attributes: errs.append('no colour attribute after import: ' + o.name)
        tr, size, _ = C.scene_stats([o for o in objs if o.type == 'MESH' and not o.name.startswith('Icosphere')])
        e = man.get(name)
        if not e: errs.append('not in manifest')
        elif e['tris'] != tot: errs.append('manifest tris %s != file %s' % (e['tris'], tot))
        print('%-18s %s tris=%-6d size=%s bytes=%d prims=%d mats=%s %s' % (name, 'OK ' if not errs else 'FAIL', tot, size, os.path.getsize(path),
              sum(len(m['primitives']) for m in j['meshes']), sorted(m['name'] for m in j.get('materials', [])), errs or ''))
        ok = ok and not errs
    print('ALL OK' if ok else 'PROBLEMS FOUND')


if __name__ == '__main__':
    main()

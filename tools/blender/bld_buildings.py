"""HARROW building kit generator.

  python3 bld_buildings.py                 # build everything, export GLBs + manifest
  python3 bld_buildings.py house_a shed    # only these
  python3 bld_buildings.py --render ...    # also Cycles preview renders + collider plans

Outputs: game/public/models/env/<name>.glb, game/public/models/env/manifest_buildings.json
Conventions: see tools/ASSET_CONTRACT.md and bld_lib.py.  Marker yaw: forward = (sin yaw, 0, cos yaw).
"""
import os, sys, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from bld_lib import *
import bld_lib as L

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'game', 'public', 'models', 'env')
MANIFEST = os.path.join(OUT, 'manifest_buildings.json')
PREV = os.environ.get('BLD_PREVIEW', '/tmp/claude-0/s/376282304167/scratchpad/buildings')
from bld_common import *
import bld_models_a, bld_models_b, bld_models_c   # noqa: register models


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    do_render = '--render' in sys.argv
    names = args or list(REG)
    man = {}
    if os.path.exists(MANIFEST):
        try: man = json.load(open(MANIFEST))
        except Exception: man = {}
    bad = []
    for n in names:
        r = REG[n]
        reset_scene()
        b = Builder(n, seed=abs(hash(n)) % 1000 if False else sum(map(ord, n)))
        r['fn'](b)
        b.finalize(OUT, r['budget'])
        v = validate_glb(b.path, r['budget'])
        if len(b.cols) > 40: v['errors'].append('colliders %d > 40' % len(b.cols))
        if v['errors']:
            bad.append((n, v['errors'])); print('   VALIDATION', v['errors'])
        print('   glb: tris=%d kb=%d lo=%s hi=%s mats=%s' % (v['tris'], v['kb'], v['lo'], v['hi'], ','.join(v['mats'])))
        e = b.manifest_entry(r['enterable'], r['footprint'])
        e['tris'] = v['tris']
        man[n] = e
        json.dump(man, open(MANIFEST, 'w'), separators=(',', ':'))
        pl = debug_plan(b, PREV)
        if do_render:
            views = r['views'] or [dict(name='ext', az=35, el=18)]
            ps = render_views(b, views, PREV)
            sheet(ps[:2], os.path.join(PREV, n + '_sheet.png'))
            if len(ps) > 2: sheet(ps[2:4], os.path.join(PREV, n + '_sheet2.png'))
    # stable ordering
    man = {k: man[k] for k in REG if k in man}
    json.dump(man, open(MANIFEST, 'w'), separators=(',', ':'))
    print('done; problems:', bad)


if __name__ == '__main__':
    main()

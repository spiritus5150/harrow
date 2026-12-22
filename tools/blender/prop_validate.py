"""Validate exported prop GLBs against the asset contract + manifest (reads the GLB container directly)."""
import json, os, struct, sys
sys.path.insert(0, os.path.dirname(__file__))
from prop_lib import MATS, OUT, MANIFEST

BUDGET = dict(
    car_sedan=3500, car_hatch=3000, car_suv=3500, car_pickup=3500, van=3500, car_wreck=3000, bus=5000, truck=4000,
    train_boxcar=4000, train_tanker=4000, shipping_container=1200, shipping_container_open=1600, boat=3000,
    military_truck=4500, apc_wreck=4000, street_lamp=400, street_lamp_bent=400, traffic_light=500, power_pole=500,
    bus_stop=700, bench=300, mailbox=150, hydrant=200, dumpster=500, trash_bins=300, billboard=600, road_sign=150,
    phone_booth=400, shopping_cart=500, jersey_barrier=150, sandbag_wall=900, sandbag_corner=900, concrete_wall=300,
    fence_chainlink=150, fence_wood=400, barricade=1200, hesco=300, tank_trap=100, loot_crate=300, loot_military=400,
    loot_medical=400, loot_locker=300, loot_toolbox=400, loot_duffel=300, loot_fridge=250, loot_safe=250,
    loot_backpack=400, loot_alien_core=500, oil_drum=200, oil_drums_group=900, pallet=150, pallet_stack=500,
    tire_stack=400, generator=600, gas_cylinders=300, cable_spool=300, pipe_stack=300, scaffold=600,
    portable_toilet=250, campfire=400, tent=400, sleeping_bags=300, radio_set=600, beacon=600, flare_box=150,
    corpse_bag=300, dead_tree_a=900, dead_tree_b=900, tree_stump=150, bush_dead=300, rubble_a=700, rubble_b=700,
    rubble_c=700, rubble_wall=500, crater_rim=900, hatch=500, footprint=300)
BELOW_OK = {'hatch': -3.1, 'crater_rim': -0.2, 'footprint': -0.1}


def read_glb(path):
    with open(path, 'rb') as f:
        magic, ver, length = struct.unpack('<4sII', f.read(12))
        assert magic == b'glTF'
        clen, ctype = struct.unpack('<II', f.read(8))
        return json.loads(f.read(clen))


def main():
    man = json.load(open(MANIFEST))
    bad = 0
    rows = []
    for name, budget in BUDGET.items():
        errs = []
        path = os.path.join(OUT, name + '.glb')
        if not os.path.exists(path):
            print(f'{name:26s} MISSING')
            bad += 1
            continue
        g = read_glb(path)
        if g.get('images') or g.get('textures'):
            errs.append('embedded textures')
        if g.get('cameras') or any('KHR_lights_punctual' in (n.get('extensions') or {}) for n in g.get('nodes', [])):
            errs.append('camera/light')
        mats = [m['name'] for m in g.get('materials', [])]
        for m in mats:
            if m not in MATS:
                errs.append('material ' + m)
        acc = g['accessors']
        tris = 0
        mn, mx = [1e9] * 3, [-1e9] * 3
        nprim = 0
        for me in g['meshes']:
            for p in me['primitives']:
                nprim += 1
                a = p['attributes']
                for need in ('POSITION', 'NORMAL', 'TEXCOORD_0', 'COLOR_0'):
                    if need not in a:
                        errs.append('no ' + need)
                tris += acc[p['indices']]['count'] // 3
                pa = acc[a['POSITION']]
                mn = [min(x, y) for x, y in zip(mn, pa['min'])]
                mx = [max(x, y) for x, y in zip(mx, pa['max'])]
        for n in g.get('nodes', []):
            if any(k in n for k in ('rotation', 'scale', 'translation', 'matrix')):
                errs.append('node transform not applied')
        if len(g['meshes']) != 1 or nprim != len(mats):
            errs.append(f'meshes {len(g["meshes"])} prims {nprim} mats {len(mats)}')
        if tris > budget:
            errs.append(f'tris {tris} > {budget}')
        if mn[1] < BELOW_OK.get(name, -0.011) or mn[1] > 0.03:
            errs.append(f'min y {mn[1]:.3f}')
        if not (mn[0] < 0.05 and mx[0] > -0.05 and mn[2] < 0.05 and mx[2] > -0.05):
            errs.append('origin outside footprint')
        e = man.get(name)
        if not e:
            errs.append('no manifest entry')
        else:
            if e['tris'] != tris:
                errs.append(f'manifest tris {e["tris"]} != {tris}')
            if e['cover'] not in ('none', 'low', 'high'):
                errs.append('cover')
            if len(e['colliders']) > 4:
                errs.append('too many colliders')
            for c in e['colliders']:
                for i in range(3):
                    if c['c'][i] - c['h'][i] < mn[i] - 0.3 or c['c'][i] + c['h'][i] > mx[i] + 0.3:
                        errs.append(f'collider outside bounds axis {i}')
                        break
            if name.startswith('loot_') and not any(m.get('type') == 'use' for m in e['markers']):
                errs.append('no use marker')
        size = [mx[i] - mn[i] for i in range(3)]
        rows.append((name, tris, budget, size, len(mats), os.path.getsize(path)))
        status = 'ok ' if not errs else 'ERR'
        bad += bool(errs)
        print(f'{status} {name:26s} {tris:5d}/{budget:<5d} {size[0]:6.2f} {size[1]:6.2f} {size[2]:6.2f}  mats {len(mats):2d} '
              f'{os.path.getsize(path) / 1024:6.0f} kB  {"; ".join(errs)}')
    extra = [k for k in man if k not in BUDGET]
    if extra:
        print('extra manifest entries:', extra)
    print(f'{len(rows)} models, {bad} with problems, total {sum(r[5] for r in rows) / 1e6:.2f} MB, {sum(r[1] for r in rows)} tris')
    return bad


if __name__ == '__main__':
    sys.exit(1 if main() else 0)

"""Rebuild every HARROW prop GLB + manifest_props.json, then validate.  python3 prop_all.py"""
import subprocess, sys, os
here = os.path.dirname(os.path.abspath(__file__))
for s in ['prop_vehicles', 'prop_vehicles2', 'prop_loot', 'prop_barriers', 'prop_street', 'prop_industrial', 'prop_nature', 'prop_validate']:
    r = subprocess.run([sys.executable, os.path.join(here, s + '.py')])
    if r.returncode:
        sys.exit(r.returncode)

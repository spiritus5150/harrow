"""Render a contact-sheet preview of exported actor GLBs (what the engine will actually load).

usage: python3 actors_preview.py <name.glb> [--views az,el;az,el...] [--human x,y,z] [--out file.png]
       [--samples n] [--bright f] [--fov deg] [--res w,h]
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import actors_common as C


def main():
    a = sys.argv[1:]
    name = a[0]
    def opt(k, d=None):
        return a[a.index(k) + 1] if k in a else d
    views = opt('--views')
    views = [tuple(float(x) for x in v.split(',')) for v in views.split(';')] if views else ((35, 12), (150, 18), (-90, 5), (0, 60))
    human = opt('--human')
    human = tuple(float(x) for x in human.split(',')) if human else None
    res = tuple(int(x) for x in opt('--res', '800,640').split(','))
    out = opt('--out', os.path.join(C.SCRATCH, 'prev_' + os.path.splitext(os.path.basename(name))[0] + '.png'))
    C.reset_scene()
    path = name if os.path.isabs(name) else os.path.join(C.OUT, name)
    C.import_glb(path)
    C.render_views(out, views=views, human_at=human, samples=int(opt('--samples', 28)),
                   bright=float(opt('--bright', 1.0)), fov=float(opt('--fov', 32)), res=res,
                   floor_y=float(opt('--floor')) if opt('--floor') else None)


if __name__ == '__main__':
    main()

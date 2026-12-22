"""HARROW actor assets - shared geometry / export / preview helpers.

All modelling code works in GAME space (metres, Y up, +Z front).  The helpers convert to
Blender space (Z up, -Y front) when creating objects so the glTF exporter (export_yup)
writes game-space coordinates unchanged.

Used by the actors_*.py generators; not meant to be run on its own.
"""
import bpy, bmesh, math, json, os, sys, struct, tempfile
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'game', 'public', 'models', 'actors')
SCRATCH = os.environ.get('ACTORS_SCRATCH', '/tmp/claude-0/s/376282304167/scratchpad/actors')
if not os.path.isdir(os.path.dirname(SCRATCH)):
    SCRATCH = os.path.join(tempfile.gettempdir(), 'harrow_actors')
os.makedirs(OUT, exist_ok=True)
os.makedirs(SCRATCH, exist_ok=True)
MANIFEST = os.path.join(OUT, 'manifest.json')

CONTRACT_MATERIALS = set('''concrete concrete_dirty asphalt brick plaster roof_shingle corrugated
wood_planks metal_rust metal_plate tiles_floor dirt rubble alien_hull car_paint metal_dark
metal_bare chrome rubber plastic_dark glass fabric paint_yellow paint_red paint_white
paint_green_mil wood_dark cardboard alien_joint bloom_crystal emit_warm emit_red emit_cyan
emit_white char_cloth_a char_cloth_b char_gear char_skin char_mask_glass char_rubber gun_metal
gun_polymer gun_wood'''.split())

# preview look: name -> (base rgb, metallic, roughness, emission strength, alpha)
PREVIEW = {
    'alien_hull': ((0.035, 0.040, 0.048), 0.9, 0.34, 0, 1),
    'alien_joint': ((0.075, 0.080, 0.090), 0.7, 0.55, 0, 1),
    'emit_cyan': ((0.35, 0.95, 1.0), 0, 0.4, 14, 1),
    'emit_warm': ((1.0, 0.7, 0.4), 0, 0.4, 8, 1),
    'emit_red': ((1.0, 0.1, 0.05), 0, 0.4, 8, 1),
    'emit_white': ((1.0, 1.0, 1.0), 0, 0.4, 8, 1),
    'metal_dark': ((0.045, 0.045, 0.05), 0.85, 0.5, 0, 1),
    'metal_bare': ((0.55, 0.55, 0.56), 1.0, 0.38, 0, 1),
    'metal_rust': ((0.25, 0.12, 0.06), 0.4, 0.8, 0, 1),
    'chrome': ((0.8, 0.8, 0.82), 1.0, 0.1, 0, 1),
    'glass': ((0.02, 0.03, 0.04), 0.0, 0.05, 0, 0.45),
    'bloom_crystal': ((0.05, 0.42, 0.42), 0.0, 0.12, 0.35, 0.8),
    'rubble': ((0.2, 0.19, 0.18), 0, 0.95, 0, 1),
    'dirt': ((0.13, 0.11, 0.09), 0, 0.95, 0, 1),
    'rubber': ((0.03, 0.03, 0.03), 0, 0.8, 0, 1),
    'plastic_dark': ((0.05, 0.05, 0.055), 0, 0.5, 0, 1),
    'paint_red': ((0.5, 0.05, 0.04), 0, 0.5, 0, 1),
    'paint_yellow': ((0.7, 0.5, 0.05), 0, 0.5, 0, 1),
    'char_cloth_a': ((0.16, 0.17, 0.13), 0, 0.9, 0, 1),
    'char_cloth_b': ((0.11, 0.10, 0.09), 0, 0.9, 0, 1),
    'char_gear': ((0.07, 0.065, 0.055), 0, 0.75, 0, 1),
    'char_skin': ((0.55, 0.38, 0.3), 0, 0.6, 0, 1),
    'char_mask_glass': ((0.02, 0.025, 0.03), 0.0, 0.06, 0, 1),
    'char_rubber': ((0.025, 0.025, 0.028), 0, 0.55, 0, 1),
    'gun_metal': ((0.04, 0.04, 0.045), 0.9, 0.42, 0, 1),
    'gun_polymer': ((0.035, 0.035, 0.035), 0, 0.62, 0, 1),
    'gun_wood': ((0.22, 0.11, 0.05), 0, 0.5, 0, 1),
}


# ------------------------------------------------------------------ maths
def T(x=0, y=0, z=0):
    m = np.eye(4); m[:3, 3] = (x, y, z); return m


def S(x=1, y=None, z=None):
    if y is None: y = x
    if z is None: z = x
    return np.diag([x, y, z, 1.0])


def R(axis, ang):
    """rotation matrix, axis 'x'|'y'|'z' or 3-vector, angle in radians (right handed)."""
    if isinstance(axis, str):
        axis = {'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}[axis]
    a = np.asarray(axis, float); a = a / np.linalg.norm(a)
    c, s = math.cos(ang), math.sin(ang)
    x, y, z = a
    m = np.eye(4)
    m[:3, :3] = [[c + x * x * (1 - c), x * y * (1 - c) - z * s, x * z * (1 - c) + y * s],
                 [y * x * (1 - c) + z * s, c + y * y * (1 - c), y * z * (1 - c) - x * s],
                 [z * x * (1 - c) - y * s, z * y * (1 - c) + x * s, c + z * z * (1 - c)]]
    return m


def align_y(d):
    """rotation taking +Y to direction d."""
    d = np.asarray(d, float); d = d / np.linalg.norm(d)
    y = np.array([0, 1.0, 0])
    ax = np.cross(y, d); n = np.linalg.norm(ax)
    if n < 1e-9:
        return np.eye(4) if d[1] > 0 else R('x', math.pi)
    return R(ax, math.atan2(n, float(np.dot(y, d))))


def align_z(d):
    d = np.asarray(d, float); d = d / np.linalg.norm(d)
    z = np.array([0, 0, 1.0])
    ax = np.cross(z, d); n = np.linalg.norm(ax)
    if n < 1e-9:
        return np.eye(4) if d[2] > 0 else R('y', math.pi)
    return R(ax, math.atan2(n, float(np.dot(z, d))))


def g2b(p):
    return Vector((p[0], -p[2], p[1]))


def lerp(a, b, t):
    return a + (b - a) * t


def smooth(t):
    t = min(1.0, max(0.0, t)); return t * t * (3 - 2 * t)


def interp(x, pts):
    """piecewise-linear lookup, pts = [(x, y), ...] sorted by x."""
    if x <= pts[0][0]: return pts[0][1]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        if x <= x1:
            return y0 + (y1 - y0) * (x - x0) / (x1 - x0) if x1 > x0 else y1
    return pts[-1][1]


# ------------------------------------------------------------------ mesh builder
class MB:
    """Minimal polygon soup builder (game space). Faces: (index tuple, material name)."""

    def __init__(self):
        self.v = []
        self.f = []

    def copy(self):
        m = MB(); m.v = [tuple(p) for p in self.v]; m.f = list(self.f); return m

    def add(self, verts, faces, mat):
        o = len(self.v)
        self.v.extend(tuple(map(float, p)) for p in verts)
        self.f.extend((tuple(o + i for i in f), mat) for f in faces)
        return self

    def merge(self, other, M=None):
        if other is None: return self
        o = len(self.v)
        ov = other.v
        if M is not None:
            a = np.asarray(ov, float).reshape(-1, 3)
            a = a @ M[:3, :3].T + M[:3, 3]
            flip = np.linalg.det(M[:3, :3]) < 0
            ov = [tuple(p) for p in a]
        else:
            flip = False
        self.v.extend(ov)
        for f, mat in other.f:
            f = tuple(o + i for i in f)
            self.f.append((f[::-1] if flip else f, mat))
        return self

    def xf(self, M):
        m = MB(); m.merge(self, M); return m

    def mirror_x(self):
        return self.xf(S(-1, 1, 1))

    def set_mat(self, mat, only=None):
        self.f = [(f, mat if (only is None or m == only) else m) for f, m in self.f]; return self

    def volume(self):
        a = np.asarray(self.v, float); vol = 0.0
        for f, _ in self.f:
            p0 = a[f[0]]
            for k in range(1, len(f) - 1):
                vol += float(np.dot(p0, np.cross(a[f[k]], a[f[k + 1]])))
        return vol / 6.0

    def flip(self):
        self.f = [(f[::-1], mt) for f, mt in self.f]; return self

    def tris(self):
        return sum(len(f) - 2 for f, _ in self.f)

    def bounds(self):
        a = np.asarray(self.v); return a.min(0), a.max(0)

    # --- bmesh round trips
    def _to_bm(self):
        bm = bmesh.new()
        mats = sorted({m for _, m in self.f})
        vs = [bm.verts.new(p) for p in self.v]
        for f, m in self.f:
            if len(set(f)) < 3: continue
            try:
                fa = bm.faces.new([vs[i] for i in f])
                fa.material_index = mats.index(m)
            except ValueError:
                pass
        bm.verts.ensure_lookup_table()
        return bm, mats

    @staticmethod
    def _from_bm(bm, mats):
        m = MB()
        bm.verts.index_update()
        m.v = [tuple(v.co) for v in bm.verts]
        m.f = [(tuple(v.index for v in f.verts), mats[f.material_index]) for f in bm.faces]
        bm.free()
        return m

    def fix(self, weld=None):
        """recalculate normals outward (per island), optionally weld."""
        bm, mats = self._to_bm()
        if weld:
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=weld)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return MB._from_bm(bm, mats)

    def bevel(self, width, angle=30, segments=1, profile=0.5):
        bm, mats = self._to_bm()
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        th = math.radians(angle)
        edges = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > th]
        if edges:
            bmesh.ops.bevel(bm, geom=edges, offset=width, offset_type='OFFSET', segments=segments,
                            profile=profile, affect='EDGES', clamp_overlap=True)
        return MB._from_bm(bm, mats)

    def triangulate(self):
        bm, mats = self._to_bm()
        bmesh.ops.triangulate(bm, faces=bm.faces)
        return MB._from_bm(bm, mats)

    def subdivide(self, cuts=1, smooth_=0.0):
        bm, mats = self._to_bm()
        bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=cuts, use_grid_fill=True, smooth=smooth_)
        return MB._from_bm(bm, mats)

    def decimate(self, ratio):
        """collapse decimate through a temporary object."""
        ob = self.to_object('_tmp_dec', sharp=None)
        mod = ob.modifiers.new('d', 'DECIMATE'); mod.ratio = ratio
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        mats = [m.name for m in me.materials]
        out = MB()
        out.v = [(v.co.x, v.co.z, -v.co.y) for v in me.vertices]
        out.f = [(tuple(p.vertices), mats[p.material_index]) for p in me.polygons]
        bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
        return out

    # --- to blender
    def to_object(self, name, sharp=38.0, flat_mats=(), parent=None, loc=(0, 0, 0), collection=None):
        bm, mats = self._to_bm()
        for v in bm.verts:
            v.co = g2b(v.co)
        _fix_closed_islands(bm)
        bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
        ngons = [f for f in bm.faces if len(f.verts) > 4]
        if ngons:
            bmesh.ops.triangulate(bm, faces=ngons)
        flat_idx = {mats.index(m) for m in flat_mats if m in mats}
        for f in bm.faces:
            f.smooth = True
        if sharp is not None:
            th = math.radians(sharp)
            for e in bm.edges:
                if len(e.link_faces) == 2:
                    a, b = e.link_faces
                    if e.calc_face_angle(0) > th or a.material_index in flat_idx or b.material_index in flat_idx:
                        e.smooth = False
                    elif a.material_index != b.material_index and e.calc_face_angle(0) > math.radians(12):
                        e.smooth = False
                else:
                    e.smooth = False
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me); bm.free()
        for m in mats:
            me.materials.append(get_material(m))
        ob = bpy.data.objects.new(name, me)
        (collection or bpy.context.scene.collection).objects.link(ob)
        ob.location = g2b(loc)
        if parent is not None:
            ob.parent = parent
        return ob


def _fix_closed_islands(bm):
    """flip any closed (manifold) island whose signed volume is negative."""
    bm.faces.ensure_lookup_table(); bm.faces.index_update()
    seen = set(); nfl = 0
    for f0 in bm.faces:
        if f0.index in seen: continue
        isl = []; stack = [f0]; seen.add(f0.index); closed = True
        while stack:
            f = stack.pop(); isl.append(f)
            for e in f.edges:
                if len(e.link_faces) != 2: closed = False
                for g in e.link_faces:
                    if g.index not in seen:
                        seen.add(g.index); stack.append(g)
        if not closed: continue
        vol = 0.0
        for f in isl:
            vs = [v.co for v in f.verts]
            for k in range(1, len(vs) - 1):
                vol += vs[0].dot(vs[k].cross(vs[k + 1]))
        if vol < 0:
            bmesh.ops.reverse_faces(bm, faces=isl); nfl += 1
    return nfl


# ------------------------------------------------------------------ primitives
def circle(r, n, y=0.0, phase=0.0, rx=None, rz=None):
    """ring in the XZ plane (around +Y), counter-clockwise seen from +Y."""
    rx = r if rx is None else rx; rz = r if rz is None else rz
    return [(rx * math.sin(phase + 2 * math.pi * i / n), y, rz * math.cos(phase + 2 * math.pi * i / n))
            for i in range(n)]


def superellipse(a, b, n, e=2.5, y=0.0):
    out = []
    for i in range(n):
        t = 2 * math.pi * i / n
        c, s = math.cos(t), math.sin(t)
        out.append((a * math.copysign(abs(s) ** (2 / e), s), y, b * math.copysign(abs(c) ** (2 / e), c)))
    return out


def loft(rings, mat, cap0=True, cap1=True, closed=True, mats=None):
    """connect consecutive rings (same vertex count). mats: optional per-span material."""
    m = MB()
    n = len(rings[0])
    for r in rings:
        m.v.extend(tuple(map(float, p)) for p in r)
    for k in range(len(rings) - 1):
        mt = mats[k] if mats else mat
        for i in range(n if closed else n - 1):
            j = (i + 1) % n
            m.f.append(((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i), mt))
    if cap0:
        c = len(m.v); m.v.append(tuple(np.mean(np.asarray(rings[0], float), 0)))
        for i in range(n):
            m.f.append(((c, (i + 1) % n, i), mats[0] if mats else mat))
    if cap1:
        c = len(m.v); m.v.append(tuple(np.mean(np.asarray(rings[-1], float), 0)))
        o = (len(rings) - 1) * n
        for i in range(n):
            m.f.append(((c, o + i, o + (i + 1) % n), mats[-1] if mats else mat))
    if cap0 and cap1 and closed and m.volume() < 0:
        m.f = [(f[::-1], mt) for f, mt in m.f]
    return m


def lathe(profile, n, mat, cap0=True, cap1=True, mats=None, phase=0.0, squash=(1, 1)):
    """revolve (radius, y) profile about +Y."""
    rings = [circle(r, n, y, phase, r * squash[0], r * squash[1]) for r, y in profile]
    return loft(rings, mat, cap0, cap1, True, mats)


def cyl(r, h, n, mat, y0=0.0, r1=None, cap0=True, cap1=True):
    return lathe([(r, y0), (r if r1 is None else r1, y0 + h)], n, mat, cap0, cap1)


def cyl_between(p0, p1, r, n, mat, r1=None, cap0=True, cap1=True):
    p0 = np.asarray(p0, float); p1 = np.asarray(p1, float)
    d = p1 - p0; L = float(np.linalg.norm(d))
    return cyl(r, L, n, mat, 0, r1, cap0, cap1).xf(T(*p0) @ align_y(d))


def sphere(r, n, mat, rings=None, y_scale=1.0, t0=0.0, t1=math.pi):
    rings = rings or max(3, n // 2)
    prof = []
    for k in range(rings + 1):
        t = t0 + (t1 - t0) * k / rings
        prof.append((max(1e-4, r * math.sin(t)), -r * math.cos(t) * y_scale))
    m = lathe(prof, n, mat, cap0=True, cap1=True)
    return m


def box(sx, sy, sz, mat, bevel=0.0, center=(0, 0, 0), segs=1):
    hx, hy, hz = sx / 2, sy / 2, sz / 2
    v = [(-hx, -hy, -hz), (hx, -hy, -hz), (hx, hy, -hz), (-hx, hy, -hz),
         (-hx, -hy, hz), (hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (1, 2, 6, 5), (3, 0, 4, 7)]
    m = MB().add(v, f, mat)
    if m.volume() < 0: m.flip()
    if bevel > 0:
        m = m.bevel(bevel, 30, segs)
    if any(center):
        m = m.xf(T(*center))
    return m


def frames_along(path):
    """parallel transport frames for a polyline: returns list of (tangent, n, b)."""
    P = [np.asarray(p, float) for p in path]
    tans = []
    for i in range(len(P)):
        a = P[max(i - 1, 0)]; b = P[min(i + 1, len(P) - 1)]
        t = b - a; t /= np.linalg.norm(t); tans.append(t)
    t0 = tans[0]
    ref = np.array([0, 0, 1.0]) if abs(t0[2]) < 0.9 else np.array([1.0, 0, 0])
    n = np.cross(t0, ref); n /= np.linalg.norm(n)
    out = []
    for t in tans:
        n = n - t * np.dot(n, t)
        if np.linalg.norm(n) < 1e-6:
            n = np.cross(t, [1, 0, 0])
        n /= np.linalg.norm(n)
        b = np.cross(t, n)
        out.append((t, n.copy(), b))
    return out


def tube(path, radii, n, mat, cap0=True, cap1=True, mats=None, twist=0.0, squash=1.0):
    """tube along a polyline; radii scalar or per-point list."""
    if not isinstance(radii, (list, tuple)):
        radii = [radii] * len(path)
    fr = frames_along(path)
    rings = []
    for k, (p, r, (t, nn, b)) in enumerate(zip(path, radii, fr)):
        p = np.asarray(p, float)
        ring = []
        for i in range(n):
            a = 2 * math.pi * i / n + twist * k
            ring.append(tuple(p + r * (math.cos(a) * nn * squash + math.sin(a) * b)))
        rings.append(ring)
    return loft(rings, mat, cap0, cap1, True, mats)


def ribbed_profile(y0, y1, r, ribs, depth, taper=None):
    """(r, y) profile with accordion ribs between y0 and y1."""
    prof = []
    for k in range(ribs * 2 + 1):
        t = k / (ribs * 2)
        rr = r if taper is None else lerp(r, taper, t)
        prof.append((rr + (depth if k % 2 else 0.0), lerp(y0, y1, t)))
    return prof


def bezier(p0, p1, p2, p3, n):
    P = [np.asarray(p, float) for p in (p0, p1, p2, p3)]
    out = []
    for i in range(n + 1):
        t = i / n; u = 1 - t
        out.append(tuple(u ** 3 * P[0] + 3 * u * u * t * P[1] + 3 * u * t * t * P[2] + t ** 3 * P[3]))
    return out


def extrude_poly(poly, width, mat, bevel=0.0, axis='x', segs=1):
    """extrude a 2D polygon [(a, b)] symmetric about the plane; axis 'x' -> points are (z, y)."""
    n = len(poly)
    area = sum(poly[i][0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * poly[i][1] for i in range(n))
    if area < 0:
        poly = poly[::-1]
    h = width / 2
    m = MB()
    if axis == 'x':
        m.v = [(-h, b, a) for a, b in poly] + [(h, b, a) for a, b in poly]
    elif axis == 'y':
        m.v = [(a, -h, b) for a, b in poly] + [(a, h, b) for a, b in poly]
    else:
        m.v = [(a, b, -h) for a, b in poly] + [(a, b, h) for a, b in poly]
    m.f.append((tuple(range(n)), mat))
    m.f.append((tuple(range(2 * n - 1, n - 1, -1)), mat))
    for i in range(n):
        j = (i + 1) % n
        m.f.append(((i, n + i, n + j, j), mat))
    m = m.fix()
    if bevel > 0:
        m = m.bevel(bevel, 25, segs)
    return m


# ------------------------------------------------------------------ blender scene
def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for blk in (bpy.data.meshes, bpy.data.materials, bpy.data.objects, bpy.data.actions):
        for b in list(blk):
            blk.remove(b)


def get_material(name):
    assert name in CONTRACT_MATERIALS, 'material not in contract: ' + name
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    col, metal, rough, emit, alpha = PREVIEW.get(name, ((0.5, 0.5, 0.5), 0, 0.6, 0, 1))
    bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = (*col, 1)
    bsdf.inputs['Metallic'].default_value = metal
    bsdf.inputs['Roughness'].default_value = rough
    if emit:
        bsdf.inputs['Emission Color'].default_value = (*col, 1)
        bsdf.inputs['Emission Strength'].default_value = min(emit, 1.0)
    if alpha < 1:
        bsdf.inputs['Alpha'].default_value = alpha
        try: m.surface_render_method = 'BLENDED'
        except Exception: pass
    m.diffuse_color = (*col, 1)
    return m


def empty(name, loc=(0, 0, 0), parent=None, size=0.2):
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = size
    bpy.context.scene.collection.objects.link(e)
    e.location = g2b(loc)
    if parent is not None:
        e.parent = parent
    return e


def box_uv(obj, scale=1.0):
    me = obj.data
    uv = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        n = p.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            if ax == 0: u, v = co.y, co.z
            elif ax == 1: u, v = co.x, co.z
            else: u, v = co.x, co.y
            uv.data[li].uv = (u * scale, v * scale)


def bake_ao(objs, dist=1.0, rays=28, floor=None, strength=1.0, seed=1, extra=()):
    """Approximate AO per vertex with BVH ray casts over all objs (world space), stored as COLOR_0.
    floor: game-space ground height (blender z) that also occludes, or None."""
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    verts = []; tris = []
    spans = []
    for ob in list(objs) + list(extra):
        me = ob.data; mw = ob.matrix_world
        o = len(verts)
        verts.extend(mw @ v.co for v in me.vertices)
        me.calc_loop_triangles()
        tris.extend((o + t.vertices[0], o + t.vertices[1], o + t.vertices[2]) for t in me.loop_triangles)
        spans.append((ob, o, len(me.vertices)))
    if floor is not None:
        o = len(verts); b = 500
        verts.extend(Vector(p) for p in ((-b, -b, floor), (b, -b, floor), (b, b, floor), (-b, b, floor)))
        tris.extend(((o, o + 1, o + 2), (o, o + 2, o + 3)))
    bvh = BVHTree.FromPolygons(verts, tris, all_triangles=True)
    rng = np.random.default_rng(seed)
    # cosine-weighted hemisphere samples (z up)
    u1 = (np.arange(rays) + rng.random(rays)) / rays; u2 = rng.random(rays)
    rr = np.sqrt(u1); ph = 2 * math.pi * u2
    hemi = np.stack([rr * np.cos(ph), rr * np.sin(ph), np.sqrt(1 - u1)], 1)
    for ob, o, cnt in spans[:len(objs)]:
        me = ob.data
        nm = ob.matrix_world.to_3x3()
        cols = np.ones((cnt, 4), np.float32)
        for i, v in enumerate(me.vertices):
            n = (nm @ v.normal).normalized()
            p = verts[o + i] + n * (0.004 + dist * 0.004)
            t = n.orthogonal().normalized(); b = n.cross(t)
            occ = 0.0
            for hx, hy, hz in hemi:
                d = t * hx + b * hy + n * hz
                hit = bvh.ray_cast(p, d, dist)
                if hit[0] is not None:
                    occ += 1.0 - 0.6 * (hit[3] / dist)
            a = 1.0 - strength * occ / rays
            a = 0.25 + 0.75 * max(0.0, min(1.0, a)) ** 1.15
            cols[i] = (a, a, a, 1)
        set_vcol(ob, cols)


def set_vcol(ob, cols):
    me = ob.data
    for ca in list(me.color_attributes):
        me.color_attributes.remove(ca)
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    ca.data.foreach_set('color', np.asarray(cols, np.float32).ravel())
    me.color_attributes.active_color = ca
    me.color_attributes.render_color_index = 0
    try: me.color_attributes.active_color_index = 0
    except Exception: pass


def get_vcol(ob):
    ca = ob.data.color_attributes[0]
    a = np.zeros(len(ca.data) * 4, np.float32); ca.data.foreach_get('color', a)
    return a.reshape(-1, 4)


def finish(objs, ao_dist=1.0, floor=None, uv_scale=1.0, ao_strength=1.0, extra=()):
    for ob in objs:
        box_uv(ob, uv_scale)
    bake_ao(objs, ao_dist, floor=floor, strength=ao_strength, extra=extra)


def scene_stats(objs=None):
    """tris and game-space size of mesh objects."""
    objs = objs or [o for o in bpy.context.scene.objects if o.type == 'MESH']
    bpy.context.view_layer.update()
    tris = 0; lo = np.full(3, 1e9); hi = np.full(3, -1e9)
    per = {}
    for ob in objs:
        me = ob.data
        t = sum(len(p.vertices) - 2 for p in me.polygons)
        per[ob.name] = t; tris += t
        if len(me.vertices):
            a = np.array([ob.matrix_world @ v.co for v in me.vertices])
            lo = np.minimum(lo, a.min(0)); hi = np.maximum(hi, a.max(0))
    sz = hi - lo
    return tris, [round(float(sz[0]), 3), round(float(sz[2]), 3), round(float(sz[1]), 3)], per


def export_glb(name, anim=False, **kw):
    path = os.path.join(OUT, name)
    args = dict(filepath=path, export_format='GLB', export_yup=True, export_apply=False,
                export_texcoords=True, export_normals=True, export_tangents=False,
                export_materials='EXPORT', export_vertex_color='ACTIVE', export_all_vertex_colors=False,
                export_active_vertex_color_when_no_material=True, export_cameras=False,
                export_lights=False, export_extras=False, export_animations=anim,
                export_skins=True, export_morph=False, export_image_format='NONE')
    args.update(kw)
    bpy.ops.export_scene.gltf(**args)
    return path


def manifest_update(name, entry):
    data = {}
    if os.path.exists(MANIFEST):
        try: data = json.load(open(MANIFEST))
        except Exception: data = {}
    data[name] = entry
    data = dict(sorted(data.items()))
    json.dump(data, open(MANIFEST, 'w'), indent=1)


def export_and_register(name, extra=None, anim=False, **kw):
    tris, size, per = scene_stats()
    nodes = [o.name for o in bpy.context.scene.objects]
    path = export_glb(name, anim=anim, **kw)
    e = {'tris': tris, 'size': size, 'nodes': nodes}
    if extra: e.update(extra)
    manifest_update(name, e)
    print('EXPORTED %s  tris=%d size=%s bytes=%d  %s' % (name, tris, size, os.path.getsize(path), per))
    return e


# ------------------------------------------------------------------ preview rendering
def preview_materials():
    """swap every material for a preview shader chosen by name (AO vertex colour multiplied in)."""
    for m in bpy.data.materials:
        base = m.name.split('.')[0]
        col, metal, rough, emit, alpha = PREVIEW.get(base, ((0.8, 0.0, 0.8), 0, 0.6, 0, 1))
        m.use_nodes = True
        nt = m.node_tree; nt.nodes.clear()
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        bs = nt.nodes.new('ShaderNodeBsdfPrincipled')
        att = nt.nodes.new('ShaderNodeVertexColor')
        mix = nt.nodes.new('ShaderNodeMixRGB'); mix.blend_type = 'MULTIPLY'; mix.inputs[0].default_value = 1.0
        mix.inputs[1].default_value = (*col, 1)
        nt.links.new(att.outputs['Color'], mix.inputs[2])
        nt.links.new(mix.outputs[0], bs.inputs['Base Color'])
        bs.inputs['Metallic'].default_value = metal
        bs.inputs['Roughness'].default_value = rough
        if emit:
            bs.inputs['Emission Color'].default_value = (*col, 1)
            bs.inputs['Emission Strength'].default_value = emit
        if alpha < 1:
            bs.inputs['Alpha'].default_value = alpha
        # flag back faces in magenta so flipped normals are visible in previews
        geo = nt.nodes.new('ShaderNodeNewGeometry')
        em = nt.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value = (1, 0, 1, 1); em.inputs[1].default_value = 3
        ms = nt.nodes.new('ShaderNodeMixShader')
        nt.links.new(geo.outputs['Backfacing'], ms.inputs[0])
        nt.links.new(bs.outputs[0], ms.inputs[1]); nt.links.new(em.outputs[0], ms.inputs[2])
        nt.links.new((bs if base in ('glass', 'bloom_crystal') else ms).outputs[0], out.inputs[0])


def render_views(out_png, views=((35, 12), (150, 18), (-90, 5)), res=(800, 640), samples=28,
                 floor_y=None, human_at=None, focus=None, radius=None, bright=1.0, cols=2, fov=32,
                 objs=None):
    """render the current scene from several (azimuth deg from +Z toward +X, elevation deg) views,
    tiled into one contact sheet. Coordinates here are game space."""
    from PIL import Image
    sc = bpy.context.scene
    preview_materials()
    meshes = objs or [o for o in sc.objects if o.type == 'MESH']
    bpy.context.view_layer.update()
    pts = np.array([o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box])
    lo, hi = pts.min(0), pts.max(0)
    ctr = Vector((lo + hi) / 2) if focus is None else g2b(focus)
    rad = float(np.linalg.norm(hi - lo)) / 2 if radius is None else radius
    if floor_y is None:
        floor_y = float(lo[2])
    # floor
    fm = bpy.data.meshes.new('_floor'); s = rad * 30
    fm.from_pydata([(-s, -s, floor_y), (s, -s, floor_y), (s, s, floor_y), (-s, s, floor_y)], [], [(0, 1, 2, 3)])
    fo = bpy.data.objects.new('_floor', fm); sc.collection.objects.link(fo)
    mat = bpy.data.materials.new('_floormat'); mat.use_nodes = True
    b = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (0.045, 0.045, 0.05, 1); b.inputs['Roughness'].default_value = 0.6
    fm.materials.append(mat)
    extra = [fo]
    if human_at is not None:
        hm = bpy.data.meshes.new('_human'); x, y, z = g2b(human_at)
        w, d, h = 0.25, 0.15, 1.8
        vs = [(x + sx * w, y + sy * d, z + sz * h) for sz in (0, 1) for sy in (-1, 1) for sx in (-1, 1)]
        hm.from_pydata(vs, [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
        ho = bpy.data.objects.new('_human', hm); sc.collection.objects.link(ho)
        m2 = bpy.data.materials.new('_humanmat'); m2.use_nodes = True
        b = next(n for n in m2.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        b.inputs['Base Color'].default_value = (0.9, 0.35, 0.05, 1)
        hm.materials.append(m2); extra.append(ho)
    # world
    w = bpy.data.worlds.new('_w'); w.use_nodes = True; sc.world = w
    nt = w.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputWorld'); bg = nt.nodes.new('ShaderNodeBackground')
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.42; ramp.color_ramp.elements[0].color = (0.03, 0.03, 0.035, 1)
    ramp.color_ramp.elements[1].position = 0.75; ramp.color_ramp.elements[1].color = (0.5, 0.55, 0.65, 1)
    mp = nt.nodes.new('ShaderNodeMapRange'); mp.inputs[1].default_value = -1; mp.inputs[2].default_value = 1
    nt.links.new(tc.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs['Z'], mp.inputs[0])
    nt.links.new(mp.outputs[0], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = 0.9 * bright
    nt.links.new(bg.outputs[0], o.inputs[0])
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = samples; sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 4; sc.cycles.device = 'CPU'
    sc.render.threads_mode = 'AUTO'
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.image_settings.file_format = 'PNG'
    sc.view_settings.view_transform = 'Filmic' if 'Filmic' in [i.identifier for i in sc.view_settings.bl_rna.properties['view_transform'].enum_items] else sc.view_settings.view_transform
    try: sc.view_settings.look = 'Medium High Contrast'
    except Exception: pass
    cam_d = bpy.data.cameras.new('_cam'); cam_d.angle = math.radians(fov)
    cam = bpy.data.objects.new('_cam', cam_d); sc.collection.objects.link(cam); sc.camera = cam
    extra.append(cam)
    lights = []
    def light(name, energy, size, col):
        ld = bpy.data.lights.new(name, 'AREA'); ld.energy = energy; ld.size = size; ld.color = col
        lo_ = bpy.data.objects.new(name, ld); sc.collection.objects.link(lo_); lights.append(lo_); return lo_
    key = light('_key', 900 * rad * rad * bright, rad * 1.5, (1, 0.96, 0.9))
    fill = light('_fill', 250 * rad * rad * bright, rad * 3, (0.7, 0.8, 1))
    rim = light('_rim', 700 * rad * rad * bright, rad * 1.5, (0.8, 0.9, 1))
    tiles = []
    dist = rad / math.sin(math.radians(fov) / 2) * 1.08 * max(1.0, res[0] / res[1]) ** 0.8
    cam_d.clip_start = dist * 0.01; cam_d.clip_end = dist * 20
    for k, (az, el) in enumerate(views):
        a = math.radians(az); e = math.radians(el)
        dirg = (math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e))
        cam.location = ctr + g2b(dirg) * dist
        cam.rotation_euler = (ctr - cam.location).to_track_quat('-Z', 'Y').to_euler()
        def place(l, daz, lel, dd):
            aa = a + math.radians(daz); ee = math.radians(lel)
            dg_ = (math.sin(aa) * math.cos(ee), math.sin(ee), math.cos(aa) * math.cos(ee))
            l.location = ctr + g2b(dg_) * rad * dd
            l.rotation_euler = (ctr - l.location).to_track_quat('-Z', 'Y').to_euler()
        place(key, 40, 45, 3.0); place(fill, -60, 15, 3.5); place(rim, 170, 35, 3.0)
        fp = out_png[:-4] + '_v%d.png' % k
        sc.render.filepath = fp
        bpy.ops.render.render(write_still=True)
        tiles.append(Image.open(fp).convert('RGB'))
    rows = (len(tiles) + cols - 1) // cols
    sheet = Image.new('RGB', (res[0] * min(cols, len(tiles)), res[1] * rows))
    for k, t in enumerate(tiles):
        sheet.paste(t, ((k % cols) * res[0], (k // cols) * res[1]))
    sheet.save(out_png)
    for k in range(len(tiles)):
        try: os.remove(out_png[:-4] + '_v%d.png' % k)
        except OSError: pass
    for o_ in extra + lights:
        bpy.data.objects.remove(o_)
    print('PREVIEW', out_png)
    return out_png


def import_glb(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]


# ------------------------------------------------------------------ extra modelling helpers
def cr(x, keys):
    """smooth (cubic Hermite, finite-difference tangents) interpolation through keys [(x, y)]."""
    n = len(keys)
    if x <= keys[0][0]: return keys[0][1]
    if x >= keys[-1][0]: return keys[-1][1]
    for i in range(n - 1):
        if x <= keys[i + 1][0]:
            break
    def tan(k):
        a = max(k - 1, 0); b = min(k + 1, n - 1)
        return (keys[b][1] - keys[a][1]) / (keys[b][0] - keys[a][0])
    x0, y0 = keys[i]; x1, y1 = keys[i + 1]
    h = x1 - x0; t = (x - x0) / h
    m0, m1 = tan(i) * h, tan(i + 1) * h
    return ((2 * t ** 3 - 3 * t * t + 1) * y0 + (t ** 3 - 2 * t * t + t) * m0 +
            (-2 * t ** 3 + 3 * t * t) * y1 + (t ** 3 - t * t) * m1)


def sweep(path, a, b, n, mat, up=(0, 1, 0), e=2.0, cap0=True, cap1=True, mats=None, phase=0.0):
    """superellipse section swept along a polyline. a = half size along 'up', b = half size sideways.
    a/b scalars or per-point lists."""
    P = [np.asarray(p, float) for p in path]
    if not isinstance(a, (list, tuple)): a = [a] * len(P)
    if not isinstance(b, (list, tuple)): b = [b] * len(P)
    up = np.asarray(up, float)
    rings = []
    for i, p in enumerate(P):
        t = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; t /= np.linalg.norm(t)
        nn = up - t * np.dot(up, t)
        if np.linalg.norm(nn) < 1e-6:
            nn = np.cross(t, [1.0, 0, 0])
        nn /= np.linalg.norm(nn); bb = np.cross(t, nn)
        ring = []
        for k in range(n):
            ang = phase + 2 * math.pi * k / n
            c, s = math.cos(ang), math.sin(ang)
            cc = math.copysign(abs(c) ** (2 / e), c); ss = math.copysign(abs(s) ** (2 / e), s)
            ring.append(tuple(p + nn * a[i] * cc + bb * b[i] * ss))
        rings.append(ring)
    return loft(rings, mat, cap0, cap1, True, mats)


def torus(R_, r, n, m, mat, squash=1.0):
    mb = MB()
    for i in range(n):
        a = 2 * math.pi * i / n
        for j in range(m):
            b = 2 * math.pi * j / m
            rr = R_ + r * math.cos(b)
            mb.v.append((rr * math.sin(a), r * math.sin(b) * squash, rr * math.cos(a)))
    for i in range(n):
        for j in range(m):
            i2 = (i + 1) % n; j2 = (j + 1) % m
            mb.f.append(((i * m + j, i2 * m + j, i2 * m + j2, i * m + j2), mat))
    return mb

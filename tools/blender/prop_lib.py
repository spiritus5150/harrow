"""HARROW prop kit - shared helpers (geometry builder, UV, AO, export, manifest).

All geometry is authored in *game* space: metres, Y up, +Z front.  It is converted to
Blender space (Z up) only when the mesh is created and exported with export_yup.
"""
import bpy, bmesh, json, math, os, random, sys, zlib
from contextlib import contextmanager
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'game', 'public', 'models', 'env')
MANIFEST = os.path.join(OUT, 'manifest_props.json')

# name: (rgb, metallic, roughness, emission strength)
MATS = {
    'concrete': ((.55, .55, .53), 0, .9, 0), 'concrete_dirty': ((.40, .39, .36), 0, .9, 0),
    'asphalt': ((.10, .10, .11), 0, .85, 0), 'brick': ((.45, .20, .15), 0, .9, 0),
    'plaster': ((.75, .72, .66), 0, .9, 0), 'roof_shingle': ((.20, .18, .17), 0, .9, 0),
    'corrugated': ((.50, .52, .53), .6, .5, 0), 'wood_planks': ((.45, .33, .20), 0, .8, 0),
    'metal_rust': ((.30, .15, .08), .3, .8, 0), 'metal_plate': ((.40, .42, .44), .7, .5, 0),
    'tiles_floor': ((.70, .70, .68), 0, .4, 0), 'dirt': ((.25, .19, .13), 0, 1, 0),
    'rubble': ((.45, .42, .38), 0, 1, 0), 'alien_hull': ((.05, .06, .08), .8, .3, 0),
    'car_paint': ((.22, .32, .46), .3, .35, 0), 'metal_dark': ((.08, .08, .09), .8, .5, 0),
    'metal_bare': ((.60, .60, .62), .9, .4, 0), 'chrome': ((.90, .90, .90), 1, .1, 0),
    'rubber': ((.03, .03, .03), 0, .9, 0), 'plastic_dark': ((.05, .05, .055), 0, .6, 0),
    'glass': ((.02, .03, .035), 0, .05, 0), 'fabric': ((.40, .38, .30), 0, 1, 0),
    'paint_yellow': ((.80, .60, .05), 0, .6, 0), 'paint_red': ((.60, .05, .04), 0, .5, 0),
    'paint_white': ((.85, .85, .83), 0, .5, 0), 'paint_green_mil': ((.20, .25, .13), 0, .7, 0),
    'wood_dark': ((.12, .08, .05), 0, .9, 0), 'cardboard': ((.55, .42, .27), 0, .9, 0),
    'alien_joint': ((.10, .10, .12), .6, .4, 0), 'bloom_crystal': ((.10, .70, .65), 0, .2, .3),
    'emit_warm': ((1, .6, .25), 0, .5, 4), 'emit_red': ((1, .08, .05), 0, .5, 4),
    'emit_cyan': ((.3, .95, 1), 0, .5, 4), 'emit_white': ((1, 1, 1), 0, .5, 3),
}


def rotm(rot):
    """degrees (rx, ry, rz) -> 3x3, applied roll(z), pitch(x), then yaw(y)."""
    rx, ry, rz = [math.radians(a) for a in rot]
    cx, sx, cy, sy, cz, sz = math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry), math.cos(rz), math.sin(rz)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Y @ X @ Z


def mat4(at=(0, 0, 0), rot=(0, 0, 0), scale=1):
    M = np.eye(4)
    sc = np.array([scale] * 3 if np.isscalar(scale) else scale, float)
    M[:3, :3] = rotm(rot) * sc
    M[:3, 3] = at
    return M


def _rev(f):
    f = tuple(f)
    return (f[0],) + f[:0:-1]


def _fnorm(V, f):
    p = V[list(f)]
    n = np.zeros(3)
    for i in range(len(p)):
        a, b = p[i], p[(i + 1) % len(p)]
        n += np.cross(a, b)
    return n * .5, p.mean(0)


def orient_out(V, F, c=None):
    """orient every face away from c (convex / star shaped parts)."""
    V = np.asarray(V, float)
    if c is None:
        c = V.mean(0)
    out = []
    for f in F:
        n, m = _fnorm(V, f)
        out.append(tuple(f) if np.dot(n, m - c) >= 0 else _rev(f))
    return out


def cbox(x0, x1, y0, y1, z0, z1, yaw=0):
    """collider from min/max."""
    return {"c": [round((x0 + x1) / 2, 3), round((y0 + y1) / 2, 3), round((z0 + z1) / 2, 3)],
            "h": [round(abs(x1 - x0) / 2, 3), round(abs(y1 - y0) / 2, 3), round(abs(z1 - z0) / 2, 3)], "yaw": yaw}


def smoothstep(a, b, x):
    t = min(1, max(0, (x - a) / (b - a))) if b != a else float(x >= a)
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def interp(pts, x):
    """piecewise linear through sorted (x, y) points."""
    if x <= pts[0][0]:
        return pts[0][1]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        if x <= x1:
            return y0 + (y1 - y0) * (x - x0) / (x1 - x0) if x1 != x0 else y1
    return pts[-1][1]


class Prop:
    def __init__(s, name, budget, sharp=50):
        s.name, s.budget, s.sharp = name, budget, sharp
        s.parts = []
        s.stack = [np.eye(4)]
        s.rng = random.Random(zlib.crc32(name.encode()))

    # ---- transforms -------------------------------------------------------------
    @property
    def M(s):
        return s.stack[-1]

    @contextmanager
    def xf(s, at=(0, 0, 0), rot=(0, 0, 0), scale=1):
        s.stack.append(s.M @ mat4(at, rot, scale))
        try:
            yield
        finally:
            s.stack.pop()

    def mark(s):
        return len(s.parts)

    def warp(s, mark, fn):
        """fn(V Nx3 world) -> V, applied to parts added since mark."""
        for p in s.parts[mark:]:
            p['V'] = np.asarray(fn(p['V'].copy()), float)

    def move(s, mark, at=(0, 0, 0), rot=(0, 0, 0), scale=1):
        M = mat4(at, rot, scale)
        flip = np.linalg.det(M[:3, :3]) < 0
        for p in s.parts[mark:]:
            p['V'] = p['V'] @ M[:3, :3].T + M[:3, 3]
            if flip:
                p['F'] = [_rev(f) for f in p['F']]

    def remat(s, mark, fn):
        for p in s.parts[mark:]:
            p['mat'] = fn(p['mat'])
            if p.get('fmat'):
                p['fmat'] = [fn(m) for m in p['fmat']]

    def cull(s, mark, fn):
        """delete faces for which fn(centroid, mat) is true."""
        for p in s.parts[mark:]:
            fm = p.get('fmat') or [p['mat']] * len(p['F'])
            keep = [k for k, f in enumerate(p['F']) if not fn(p['V'][list(f)].mean(0), fm[k])]
            p['F'] = [p['F'][k] for k in keep]
            if p.get('fmat'):
                p['fmat'] = [fm[k] for k in keep]
        s.parts[mark:] = [p for p in s.parts[mark:] if p['F']]

    def solid(s, mark, t=0.02, inner=None, sel=None, end=None, rim=False):
        """give open shells an inner skin (offset along -normal, flipped). sel(centroid)->bool filters faces."""
        for p in list(s.parts[mark:end]):
            V, F = p['V'], p['F']
            N = np.zeros_like(V)
            for f in F:
                n, _ = _fnorm(V, f)
                for i in f:
                    N[i] += n
            ln = np.linalg.norm(N, axis=1, keepdims=True)
            N = N / np.maximum(ln, 1e-9)
            fm = p.get('fmat')
            keep = [k for k, f in enumerate(F) if sel is None or sel(V[list(f)].mean(0))]
            if not keep:
                continue
            Vi, Fi = V - N * t, [_rev(F[k]) for k in keep]
            fmi = None if (inner or not fm) else [fm[k] for k in keep]
            shi = p['shade']
            if rim:
                cnt = {}
                for k in keep:
                    f = F[k]
                    for i in range(len(f)):
                        e = (f[i], f[(i + 1) % len(f)])
                        cnt[e] = cnt.get(e, 0) + 1
                nv = len(V)
                Vi = np.vstack([Vi, V])
                nrim = 0
                for (a_, b_) in cnt:
                    if (b_, a_) not in cnt:
                        Fi.append((b_ + nv, a_ + nv, a_, b_))
                        nrim += 1
                if fmi is not None:
                    fmi += [fmi[0]] * nrim
                if shi is not None:
                    shi = np.concatenate([shi, shi])
            s.parts.append(dict(mat=inner or p['mat'], V=Vi, F=Fi, smooth=p['smooth'], shade=shi, fmat=fmi))

    def ground(s, center=True, mark=0):
        """drop everything so min y = 0 and (optionally) centre the footprint on the origin."""
        A = np.vstack([p['V'] for p in s.parts[mark:]])
        mn, mx = A.min(0), A.max(0)
        d = np.array([-(mn[0] + mx[0]) / 2 if center else 0, -mn[1], -(mn[2] + mx[2]) / 2 if center else 0])
        for p in s.parts[mark:]:
            p['V'] = p['V'] + d

    def floor(s, mark=0):
        """clamp anything that dips below the ground plane."""
        for p in s.parts[mark:]:
            p['V'][:, 1] = np.maximum(p['V'][:, 1], 0.0)

    def bounds(s, mark=0):
        A = np.vstack([p['V'] for p in s.parts[mark:]])
        return A.min(0), A.max(0)

    # ---- raw add ----------------------------------------------------------------
    def add(s, mat, V, F, smooth='auto', orient=True, shade=None, local=None, fmat=None):
        assert mat in MATS, mat
        V = np.asarray(V, float).reshape(-1, 3)
        M = s.M if local is None else s.M @ local
        V = V @ M[:3, :3].T + M[:3, 3]
        keep = [k for k, f in enumerate(F) if len(set(f)) >= 3]
        F = [tuple(int(i) for i in F[k]) for k in keep]
        if fmat is not None:
            fmat = [fmat[k] for k in keep]
            for m_ in set(fmat):
                assert m_ in MATS, m_
        if not F:
            return
        if orient:
            c = V.mean(0)
            flux = 0.0
            for f in F:
                n, m = _fnorm(V, f)
                flux += np.dot(n, m - c)
            if flux < 0:
                F = [_rev(f) for f in F]
        elif np.linalg.det(M[:3, :3]) < 0:
            F = [_rev(f) for f in F]
        s.parts.append(dict(mat=mat, V=V, F=F, smooth=smooth, fmat=fmat,
                            shade=None if shade is None else np.asarray(shade, float)))

    # ---- primitives -------------------------------------------------------------
    def box(s, mat, size, at=(0, 0, 0), rot=(0, 0, 0), bev=0.0, anchor='b', taper=None, shear=None,
            nobottom=False, smooth='auto', local=None):
        """anchor 'b': `at` is bottom centre, 'c': centre. taper=(tx,tz) top scale. shear=(dx,dz) top offset."""
        h = [size[0] / 2, size[1] / 2, size[2] / 2]
        bev = min(bev, min(h) * .49)
        V, F = [], []
        if bev <= 0:
            for sx in (-1, 1):
                for sy in (-1, 1):
                    for sz in (-1, 1):
                        V.append([sx * h[0], sy * h[1], sz * h[2]])
            F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        else:
            idx = {}
            sg = [(a, b, c) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]
            for sgn in sg:
                for a in range(3):
                    p = [sgn[i] * (h[i] - bev) for i in range(3)]
                    p[a] = sgn[a] * h[a]
                    idx[(sgn, a)] = len(V)
                    V.append(p)
            for a in range(3):
                b_, c_ = (a + 1) % 3, (a + 2) % 3
                for sa in (-1, 1):
                    f = []
                    for sb, sc in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                        q = [0, 0, 0]
                        q[a], q[b_], q[c_] = sa, sb, sc
                        f.append(idx[(tuple(q), a)])
                    F.append(f)
                    for sb in (-1, 1):
                        q0 = [0, 0, 0]
                        q0[a], q0[b_], q0[c_] = sa, sb, -1
                        q1 = list(q0)
                        q1[c_] = 1
                        F.append([idx[(tuple(q0), a)], idx[(tuple(q1), a)], idx[(tuple(q1), b_)], idx[(tuple(q0), b_)]])
            for sgn in sg:
                F.append([idx[(sgn, 0)], idx[(sgn, 1)], idx[(sgn, 2)]])
        V = np.array(V, float)
        F = orient_out(V, F, np.zeros(3))
        if nobottom:
            F = [f for f in F if not all(V[i][1] < -h[1] + 1e-6 for i in f)]
        if taper is not None or shear is not None:
            t = (V[:, 1] + h[1]) / (2 * h[1])
            if taper is not None:
                V[:, 0] *= 1 + (taper[0] - 1) * t
                V[:, 2] *= 1 + (taper[1] - 1) * t
            if shear is not None:
                V[:, 0] += shear[0] * t
                V[:, 2] += shear[1] * t
        if anchor == 'b':
            V[:, 1] += h[1]
        L = mat4(at, rot)
        if local is not None:
            L = local @ L
        s.add(mat, V, F, smooth=smooth, orient=False, local=L)

    def beam(s, mat, p0, p1, w, h=None, up=(0, 1, 0), bev=0.0, nobottom=False):
        """rectangular bar from p0 to p1 (section w x h, h along `up`)."""
        h = w if h is None else h
        p0, p1 = np.array(p0, float), np.array(p1, float)
        d = p1 - p0
        ln = np.linalg.norm(d)
        if ln < 1e-6:
            return
        z = d / ln
        up = np.array(up, float)
        x = np.cross(up, z)
        if np.linalg.norm(x) < 1e-4:
            x = np.cross(np.array([1., 0, 0]), z)
        x /= np.linalg.norm(x)
        y = np.cross(z, x)
        L = np.eye(4)
        L[:3, 0], L[:3, 1], L[:3, 2], L[:3, 3] = x, y, z, (p0 + p1) / 2
        s.box(mat, (w, h, ln), anchor='c', bev=bev, local=L)

    def lathe(s, mat, prof, n=12, at=(0, 0, 0), rot=(0, 0, 0), axis='y', smooth='auto', scale=(1, 1, 1),
              arc=360.0, shade=None, orient='auto'):
        """revolve (r, h) profile around the axis starting at `at`.
        orient 'auto': closed/convex shapes; 'right'/'left': normals to the right/left of profile travel
        in the (r, h) plane (right = outward for a profile traced bottom -> outside -> top)."""
        V, rings = [], []
        full = arc >= 359.9
        m = n if full else n + 1
        for r, hh in prof:
            if r <= 1e-6:
                rings.append([len(V)])
                V.append([0, hh, 0])
            else:
                st = len(V)
                for i in range(m):
                    a = math.radians(arc) * i / n
                    V.append([r * math.cos(a), hh, r * math.sin(a)])
                rings.append(list(range(st, st + m)))
        F = []
        for A, B in zip(rings, rings[1:]):
            k = n if full else n
            for i in range(k):
                j = (i + 1) % m
                if len(A) == 1 and len(B) == 1:
                    continue
                if len(A) == 1:
                    F.append((A[0], B[i], B[j]))
                elif len(B) == 1:
                    F.append((A[j], A[i], B[0]))
                else:
                    F.append((A[j], A[i], B[i], B[j]))
        if orient == 'left':
            F = [_rev(f) for f in F]
        V = np.array(V, float) * np.array(scale, float)
        if axis == 'x':
            V = V[:, [1, 2, 0]]
        elif axis == 'z':
            V = V[:, [2, 0, 1]]
        s.add(mat, V, F, smooth=smooth, orient=(orient == 'auto'), local=mat4(at, rot), shade=shade)

    def cyl(s, mat, r, h, at=(0, 0, 0), axis='y', n=12, bev=0.0, r2=None, caps=(True, True), rot=(0, 0, 0),
            smooth='auto'):
        r2 = r if r2 is None else r2
        prof = []
        if caps[0]:
            prof.append((0, 0))
        if bev > 0:
            prof += [(r - bev, 0), (r, bev), (r2, h - bev), (r2 - bev, h)]
        else:
            prof += [(r, 0), (r2, h)]
        if caps[1]:
            prof.append((0, h))
        s.lathe(mat, prof, n=n, at=at, rot=rot, axis=axis, smooth=smooth)

    def sphere(s, mat, r, at=(0, 0, 0), n=8, m=5, scale=(1, 1, 1), rot=(0, 0, 0), smooth=True):
        prof = [(r * math.sin(math.pi * i / m), -r * math.cos(math.pi * i / m)) for i in range(m + 1)]
        prof[0], prof[-1] = (0, -r), (0, r)
        s.lathe(mat, prof, n=n, at=at, rot=rot, scale=scale, smooth=smooth)

    def tube(s, mat, pts, r, n=6, caps=True, smooth='auto', phase=0.0):
        """swept tube along pts; r scalar or per point list."""
        P = [np.array(p, float) for p in pts]
        R = [r] * len(P) if np.isscalar(r) else list(r)
        T = []
        for i in range(len(P)):
            d = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]
            T.append(d / max(np.linalg.norm(d), 1e-9))
        u = np.cross(T[0], [0, 1, 0])
        if np.linalg.norm(u) < 1e-3:
            u = np.cross(T[0], [1, 0, 0])
        u /= np.linalg.norm(u)
        V, F = [], []
        for i, p in enumerate(P):
            t = T[i]
            u = u - t * np.dot(u, t)
            u /= max(np.linalg.norm(u), 1e-9)
            v = np.cross(t, u)
            for k in range(n):
                a = 2 * math.pi * k / n + phase
                V.append(p + R[i] * (math.cos(a) * u + math.sin(a) * v))
        for i in range(len(P) - 1):
            for k in range(n):
                a, b = i * n + k, i * n + (k + 1) % n
                F.append((a, b, b + n, a + n))
        if caps:
            F.append(tuple(reversed(range(n))))
            F.append(tuple(range((len(P) - 1) * n, len(P) * n)))
        s.add(mat, V, F, smooth=smooth, orient=False)

    def hull(s, mat, pts, at=(0, 0, 0), rot=(0, 0, 0), smooth=False, scale=1):
        bm = bmesh.new()
        for p in pts:
            bm.verts.new(p)
        bmesh.ops.convex_hull(bm, input=bm.verts)
        vs = [v for v in bm.verts if v.link_faces]
        ix = {v: i for i, v in enumerate(vs)}
        V = [tuple(v.co) for v in vs]
        F = [tuple(ix[v] for v in f.verts) for f in bm.faces]
        bm.free()
        if not F:
            return
        V = np.array(V, float)
        s.add(mat, V, orient_out(V, F), smooth=smooth, orient=False, local=mat4(at, rot, scale))

    def rock(s, mat, size, at=(0, 0, 0), rot=(0, 0, 0), n=9, flat=0.0, smooth=False):
        """random convex chunk inside an ellipsoid/box of `size`; origin at its base."""
        r = s.rng
        pts = []
        for _ in range(n):
            while True:
                p = [r.uniform(-1, 1) for _ in range(3)]
                if sum(c * c for c in p) <= 1.0:
                    break
            d = math.sqrt(sum(c * c for c in p)) or 1
            k = lerp(1 / d, 1 / max(abs(c) for c in p), flat)  # push to sphere / towards box
            pts.append([p[0] * k * size[0] / 2, (p[1] * k * .5 + .5) * size[1], p[2] * k * size[2] / 2])
        s.hull(mat, pts, at=at, rot=rot, smooth=smooth)

    def surf(s, mat, P, flip=False, smooth='auto', thick=0.0, shade=None, wrap=False, tri=False):
        """quad grid from rows of points (rows x cols x 3)."""
        P = np.asarray(P, float)
        nr, nc = P.shape[:2]
        V = P.reshape(-1, 3)
        F = []
        for i in range(nr - 1):
            for j in range(nc if wrap else nc - 1):
                a, b = i * nc + j, i * nc + (j + 1) % nc
                for f in (((a, b, b + nc), (a, b + nc, a + nc)) if tri else ((a, b, b + nc, a + nc),)):
                    F.append(_rev(f) if flip else f)
        mk = s.mark()
        s.add(mat, V, F, smooth=smooth, orient=False, shade=shade)
        if thick > 0:
            s.solid(mk, thick, rim=not wrap)

    def poly(s, mat, pts, thick, smooth='auto'):
        """extrude convex planar polygon (list of 3d pts) by thick along its normal (both caps)."""
        P = np.asarray(pts, float)
        n, _ = _fnorm(P, range(len(P)))
        n = n / np.linalg.norm(n)
        k = len(P)
        V = np.vstack([P, P - n * thick])
        F = [tuple(range(k)), tuple(reversed(range(k, 2 * k)))]
        for i in range(k):
            j = (i + 1) % k
            F.append((j, i, i + k, j + k))
        s.add(mat, V, F, smooth=smooth, orient=True)

    def prism(s, mat, prof, z0, z1, segs=1, caps=True, at=(0, 0, 0), rot=(0, 0, 0), smooth='auto', fn=None):
        """extrude a closed 2D polygon (x, y) from z0 to z1 (local), concave ok. fn(V)->V optional warp."""
        from mathutils.geometry import tessellate_polygon
        k = len(prof)
        V = []
        for i in range(segs + 1):
            z = z0 + (z1 - z0) * i / segs
            V += [(x, y, z) for x, y in prof]
        F = []
        for i in range(segs):
            for j in range(k):
                a_, b_ = i * k + j, i * k + (j + 1) % k
                F.append((a_, b_, b_ + k, a_ + k))
        if caps:
            tri = tessellate_polygon([[Vector((x, y, 0)) for x, y in prof]])
            for t in tri:
                F.append((t[0], t[1], t[2]))
                F.append((t[2] + segs * k, t[1] + segs * k, t[0] + segs * k))
        V = np.array(V, float)
        # make winding consistent: side quads outward <=> polygon orientation
        area = sum(prof[i][0] * prof[(i + 1) % k][1] - prof[(i + 1) % k][0] * prof[i][1] for i in range(k))
        flip = (area > 0) != (z1 > z0)
        nside = segs * k
        Fs = [_rev(f) if flip else f for f in F[:nside]]
        Fc = []
        for f in F[nside:]:
            n, m = _fnorm(V, f)
            want = -1 if abs(m[2] - z0) < abs(m[2] - z1) else 1
            want *= 1 if z1 > z0 else -1
            Fc.append(f if n[2] * want > 0 else _rev(f))
        if fn is not None:
            V = fn(V)
        s.add(mat, V, Fs + Fc, smooth=smooth, orient=False, local=mat4(at, rot))

    # ---- finish -----------------------------------------------------------------
    def tris(s):
        return sum(len(f) - 2 for p in s.parts for f in p['F'])

    def finish(s, colliders=None, cover='none', markers=None, ground=True, ao_dist=None, ao_min=0.25):
        mats = []
        V_all, F_all, fm, fsm, vpart, vshade = [], [], [], [], [], []
        off = 0
        for pi, p in enumerate(s.parts):
            pm = p.get('fmat') or [p['mat']] * len(p['F'])
            V = p['V']
            V_all.append(V)
            for k, f in enumerate(p['F']):
                if pm[k] not in mats:
                    mats.append(pm[k])
                mi = mats.index(pm[k])
                F_all.append(tuple(i + off for i in f))
                fm.append(mi)
                fsm.append(p['smooth'])
            vpart += [pi] * len(V)
            vshade.append(np.ones(len(V)) if p['shade'] is None else p['shade'])
            off += len(V)
        G = np.vstack(V_all)                       # game space
        vshade = np.concatenate(vshade)
        mn, mx = G.min(0), G.max(0)
        size = mx - mn
        Bv = np.stack([G[:, 0], -G[:, 2], G[:, 1]], 1)  # blender space
        me = bpy.data.meshes.new(s.name)
        me.from_pydata(Bv.tolist(), [], F_all)
        me.update()
        for m in mats:
            mat = bpy.data.materials.get(m) or bpy.data.materials.new(m)
            col, metal, rough, emit = MATS[m]
            try:
                mat.use_nodes = True
            except Exception:
                pass
            bsdf = mat.node_tree.nodes.get('Principled BSDF') if mat.node_tree else None
            if bsdf:
                bsdf.inputs['Base Color'].default_value = (*col, 1)
                bsdf.inputs['Metallic'].default_value = metal
                bsdf.inputs['Roughness'].default_value = rough
            me.materials.append(mat)
        me.polygons.foreach_set('material_index', fm)
        me.polygons.foreach_set('use_smooth', [sm is not False for sm in fsm])
        me.set_sharp_from_angle(angle=math.radians(s.sharp))
        # parts flagged smooth=True: clear sharp edges inside them
        allsm = np.array([p['smooth'] is True for p in s.parts])
        if allsm.any() and 'sharp_edge' in me.attributes:
            ne = len(me.edges)
            ev = np.zeros(ne * 2, int)
            me.edges.foreach_get('vertices', ev)
            sh = np.zeros(ne, bool)
            me.attributes['sharp_edge'].data.foreach_get('value', sh)
            sh[allsm[np.array(vpart)[ev[0::2]]]] = False
            me.attributes['sharp_edge'].data.foreach_set('value', sh)
        me.update()
        nl = len(me.loops)
        lv = np.zeros(nl, int)
        me.loops.foreach_get('vertex_index', lv)
        ln = np.zeros(nl * 3)
        me.corner_normals.foreach_get('vector', ln)
        ln = ln.reshape(-1, 3)
        npoly = len(me.polygons)
        pn = np.zeros(npoly * 3)
        me.polygons.foreach_get('normal', pn)
        pn = pn.reshape(-1, 3)
        ls = np.zeros(npoly, int)
        lt = np.zeros(npoly, int)
        me.polygons.foreach_get('loop_start', ls)
        me.polygons.foreach_get('loop_total', lt)
        lpoly = np.repeat(np.arange(npoly), lt)
        # UV: box projection, 1 unit = 1 m (game axes)
        gn = np.stack([pn[:, 0], pn[:, 2], -pn[:, 1]], 1)[lpoly]
        gp = G[lv]
        ax = np.abs(gn).argmax(1)
        uv = np.where((ax == 1)[:, None], gp[:, [0, 2]], np.where((ax == 0)[:, None], gp[:, [2, 1]], gp[:, [0, 1]]))
        uvl = me.uv_layers.new(name='UVMap')
        uvl.data.foreach_set('uv', uv.astype(np.float32).ravel())
        # AO
        D = ao_dist or float(min(1.4, max(0.25, 0.45 * max(size))))
        polys = [tuple(p.vertices) for p in me.polygons]
        verts = [Vector(v) for v in Bv]
        nreal = len(polys)
        if ground:
            g0 = len(verts)
            e = 60.0
            verts += [Vector((-e, -e, 0)), Vector((e, -e, 0)), Vector((e, e, 0)), Vector((-e, e, 0))]
            polys.append((g0, g0 + 1, g0 + 2, g0 + 3))
        bvh = BVHTree.FromPolygons(verts, polys, all_triangles=False)
        K = 20
        rr = random.Random(7)
        dirs = []
        for i in range(K):
            u1, u2 = (i + rr.random()) / K, rr.random()
            r_, th = math.sqrt(u1), 2 * math.pi * u2
            dirs.append((r_ * math.cos(th), r_ * math.sin(th), math.sqrt(max(0, 1 - u1))))
        cache = {}
        ao = np.ones(nl)
        for li in range(nl):
            n = ln[li]
            vi = int(lv[li])
            key = (vi, int(round(n[0] * 6)), int(round(n[1] * 6)), int(round(n[2] * 6)))
            c = cache.get(key)
            if c is None:
                nv = Vector(n)
                fnv = Vector(pn[lpoly[li]])
                nv = (nv + fnv * 0.5).normalized()
                t = nv.orthogonal().normalized()
                b = nv.cross(t)
                o = verts[vi] + fnv * 0.006 + nv * 0.004
                occ = 0.0
                for dx, dy, dz in dirs:
                    d = t * dx + b * dy + nv * dz
                    hit = bvh.ray_cast(o, d, D)
                    if hit[0] is not None:
                        w = 1 - hit[3] / D
                        occ += w * (0.6 if hit[2] >= nreal else 1.0)
                c = max(0.0, 1 - 1.5 * occ / K)
                cache[key] = c
            ao[li] = c
        ao = (ao_min + (1 - ao_min) * ao) * vshade[lv]
        ao = np.clip(ao, 0.08, 1)
        ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
        ca.data.foreach_set('color', np.stack([ao, ao, ao, np.ones(nl)], 1).astype(np.float32).ravel())
        me.color_attributes.active_color = ca
        try:
            me.color_attributes.render_color_index = 0
        except Exception:
            pass
        ob = bpy.data.objects.new(s.name, me)
        bpy.context.scene.collection.objects.link(ob)
        md = ob.modifiers.new('wn', 'WEIGHTED_NORMAL')
        md.keep_sharp = True
        md.weight = 60
        for o in bpy.context.scene.objects:
            o.select_set(False)
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
        os.makedirs(OUT, exist_ok=True)
        path = os.path.join(OUT, s.name + '.glb')
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True,
                                  export_yup=True, export_normals=True, export_texcoords=True,
                                  export_vertex_color='ACTIVE', export_all_vertex_colors=False,
                                  export_active_vertex_color_when_no_material=True,
                                  export_materials='EXPORT', export_cameras=False, export_lights=False,
                                  export_animations=False, export_skins=False, export_morph=False)
        bpy.data.objects.remove(ob)
        bpy.data.meshes.remove(me)
        tris = s.tris()
        if colliders is None:
            colliders = [cbox(mn[0], mx[0], max(mn[1], 0), mx[1], mn[2], mx[2])]
        entry = {"tris": tris, "size": [round(float(v), 3) for v in size], "colliders": colliders,
                 "cover": cover, "markers": markers or []}
        try:
            man = json.load(open(MANIFEST))
        except Exception:
            man = {}
        man[s.name] = entry
        with open(MANIFEST, 'w') as f:
            json.dump(dict(sorted(man.items())), f, indent=1)
        flag = '' if tris <= s.budget else '   *** OVER BUDGET ***'
        print(f"{s.name:26s} tris {tris:5d}/{s.budget:<5d} size {size[0]:.2f} {size[1]:.2f} {size[2]:.2f} "
              f"min {mn[0]:.2f} {mn[1]:.2f} {mn[2]:.2f}{flag}", flush=True)
        return entry


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def run(builders):
    """builders: dict name -> fn.  argv names select a subset."""
    reset()
    want = [a for a in sys.argv[1:] if not a.startswith('-')]
    for name, fn in builders.items():
        if want and name not in want:
            continue
        fn()

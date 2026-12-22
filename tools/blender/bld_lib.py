"""HARROW building kit - procedural building library (headless bpy).

All generator code works in GAME space: metres, Y up, +Z front, origin at the
ground centre of the footprint.  Conversion to Blender space happens only when
the mesh is created (game (x,y,z) -> blender (x,-z,y)); the glTF exporter's
Y-up conversion then yields game space again.

Pipeline per model
  Builder primitives -> closed "parts" (welded shells, faces tagged by material)
  -> heat-ray cutters (exact boolean per part, caps get scorched material)
  -> rebar / rubble -> one mesh, one primitive per material
  -> box-projected UV0 (1 UV = 1 m) -> ray-cast AO + scorch into COLOR_0
  -> GLB export -> GLB validation -> Cycles preview + collider debug plot.
"""
import bpy, bmesh, math, json, os, random, struct, sys, time
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

FLOOR = 0.05          # finished ground-floor height of enterable buildings
HID = '__hidden'      # faces needed for closed shells, never exported
CAP = '__cap'         # faces created by a cutter

TILING = ['concrete', 'concrete_dirty', 'asphalt', 'brick', 'plaster', 'roof_shingle', 'corrugated',
          'wood_planks', 'metal_rust', 'metal_plate', 'tiles_floor', 'dirt', 'rubble', 'alien_hull']
SOLID = ['car_paint', 'metal_dark', 'metal_bare', 'chrome', 'rubber', 'plastic_dark', 'glass', 'fabric',
         'paint_yellow', 'paint_red', 'paint_white', 'paint_green_mil', 'wood_dark', 'cardboard',
         'alien_joint', 'bloom_crystal']
EMIT = ['emit_warm', 'emit_red', 'emit_cyan', 'emit_white']
ALLOWED = set(TILING + SOLID + EMIT)
MATS = TILING + SOLID + EMIT + [HID, CAP]
MIDX = {m: i for i, m in enumerate(MATS)}

PREVIEW = {  # base colour, roughness, metallic
    'concrete': ((0.50, 0.49, 0.47), 0.9, 0), 'concrete_dirty': ((0.30, 0.29, 0.27), 0.95, 0),
    'asphalt': ((0.08, 0.08, 0.085), 0.8, 0), 'brick': ((0.36, 0.17, 0.12), 0.9, 0),
    'plaster': ((0.62, 0.58, 0.50), 0.9, 0), 'roof_shingle': ((0.12, 0.11, 0.11), 0.85, 0),
    'corrugated': ((0.38, 0.42, 0.44), 0.55, 0.6), 'wood_planks': ((0.30, 0.21, 0.13), 0.8, 0),
    'metal_rust': ((0.28, 0.13, 0.07), 0.85, 0.4), 'metal_plate': ((0.33, 0.34, 0.35), 0.5, 0.8),
    'tiles_floor': ((0.45, 0.44, 0.40), 0.5, 0), 'dirt': ((0.18, 0.14, 0.10), 1, 0),
    'rubble': ((0.33, 0.30, 0.27), 1, 0), 'metal_dark': ((0.06, 0.06, 0.065), 0.5, 0.8),
    'metal_bare': ((0.55, 0.56, 0.58), 0.4, 0.9), 'chrome': ((0.8, 0.8, 0.8), 0.1, 1),
    'rubber': ((0.03, 0.03, 0.03), 0.9, 0), 'plastic_dark': ((0.025, 0.025, 0.03), 0.6, 0),
    'glass': ((0.04, 0.06, 0.07), 0.05, 0), 'fabric': ((0.25, 0.30, 0.22), 0.95, 0),
    'paint_yellow': ((0.70, 0.52, 0.05), 0.6, 0), 'paint_red': ((0.45, 0.06, 0.04), 0.6, 0),
    'paint_white': ((0.78, 0.77, 0.73), 0.6, 0), 'wood_dark': ((0.10, 0.065, 0.04), 0.8, 0),
    'cardboard': ((0.42, 0.31, 0.19), 0.9, 0), 'emit_warm': ((1.0, 0.7, 0.35), 0.5, 0),
    'emit_red': ((1, 0.1, 0.05), 0.5, 0), 'emit_white': ((1, 1, 1), 0.5, 0),
}


def g2b(p):
    return (p[0], -p[2], p[1])


def frame(origin=(0, 0, 0), x=(1, 0, 0), y=(0, 1, 0)):
    """4x4 matrix from origin + (unnormalised) x and y axes; z = x cross y."""
    x = np.array(x, float); x /= np.linalg.norm(x)
    y = np.array(y, float); y -= x * np.dot(x, y); y /= np.linalg.norm(y)
    z = np.cross(x, y)
    M = np.eye(4); M[:3, 0] = x; M[:3, 1] = y; M[:3, 2] = z; M[:3, 3] = origin
    return M


def TR(x=0, y=0, z=0, yaw=0.0, pitch=0.0, roll=0.0):
    """translate * Ry(yaw) * Rx(pitch) * Rz(roll)"""
    cy, sy = math.cos(yaw), math.sin(yaw)
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    cp, sp = math.cos(pitch), math.sin(pitch)
    Rx = np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]])
    cr, sr = math.cos(roll), math.sin(roll)
    Rz = np.array([[cr, -sr, 0], [sr, cr, 0], [0, 0, 1]])
    M = np.eye(4); M[:3, :3] = Ry @ Rx @ Rz; M[:3, 3] = (x, y, z)
    return M


class Part:
    def __init__(self, M=None, closed=True, cut=True, cap='concrete_dirty', rebar=False):
        self.v = []; self.f = []; self._d = {}
        self.M = None if M is None else np.array(M, float)
        self.flip = self.M is not None and np.linalg.det(self.M[:3, :3]) < 0
        self.closed = closed; self.cut = cut; self.cap = cap; self.rebar = rebar
        self.bb0 = None

    def vi(self, p):
        if self.M is not None:
            p = self.M[:3, :3] @ np.array(p, float) + self.M[:3, 3]
        k = (round(float(p[0]), 4), round(float(p[1]), 4), round(float(p[2]), 4))
        i = self._d.get(k)
        if i is None:
            i = len(self.v); self._d[k] = i; self.v.append(k)
        return i

    def face(self, pts, mat, smooth=False):
        idx = [self.vi(p) for p in pts]
        ded = [i for k, i in enumerate(idx) if i != idx[k - 1]]
        if len(ded) < 3:
            return
        if self.flip:
            ded.reverse()
        self.f.append((tuple(ded), mat, smooth))

    def grid(self, o, du, dv, nu, nv, mat, smooth=False):
        o = np.array(o, float); du = np.array(du, float) / nu; dv = np.array(dv, float) / nv
        for i in range(nu):
            for j in range(nv):
                a = o + du * i + dv * j
                self.face([a, a + du, a + du + dv, a + dv], mat, smooth)

    def bbox(self):
        a = np.array(self.v)
        return a.min(0), a.max(0)


def _ns(l, maxe):
    return 1 if not maxe else max(1, int(math.ceil(l / maxe - 1e-6)))


class Builder:
    def __init__(self, name, seed=1):
        self.name = name
        self.parts = []; self.cutters = []; self.cols = []; self.marks = []; self.walls = []
        self.rng = random.Random(seed)
        self.ground_holes = []     # (x0,z0,x1,z1) rects where there is no ground (AO)
        self.extra = {}

    # ------------------------------------------------------------- primitives
    def part(self, **kw):
        p = Part(**kw); self.parts.append(p); return p

    def box(self, mat, lo, hi, M=None, maxe=None, mats=None, hide=(), cut=True, cap=None,
            rebar=False, bevel=0.0):
        """Axis box lo..hi in local space of M. mats: per-face overrides {'+y': 'x', ...}."""
        x0, y0, z0 = lo; x1, y1, z1 = hi
        if x1 < x0: x0, x1 = x1, x0
        if y1 < y0: y0, y1 = y1, y0
        if z1 < z0: z0, z1 = z1, z0
        X, Y, Z = x1 - x0, y1 - y0, z1 - z0
        nx, ny, nz = _ns(X, maxe), _ns(Y, maxe), _ns(Z, maxe)
        p = self.part(M=M, cut=cut, cap=cap or (mat if mat in ('concrete', 'concrete_dirty', 'brick', 'wood_planks', 'wood_dark', 'rubble') else 'concrete_dirty'), rebar=rebar)
        mats = mats or {}
        def m(k):
            return HID if k in hide else mats.get(k, mat)
        p.grid((x1, y0, z0), (0, Y, 0), (0, 0, Z), ny, nz, m('+x'))
        p.grid((x0, y0, z0), (0, 0, Z), (0, Y, 0), nz, ny, m('-x'))
        p.grid((x0, y1, z0), (0, 0, Z), (X, 0, 0), nz, nx, m('+y'))
        p.grid((x0, y0, z0), (X, 0, 0), (0, 0, Z), nx, nz, m('-y'))
        p.grid((x0, y0, z1), (X, 0, 0), (0, Y, 0), nx, ny, m('+z'))
        p.grid((x0, y0, z0), (0, Y, 0), (X, 0, 0), ny, nx, m('-z'))
        if bevel > 0:
            self._bevel(p, bevel)
        return p

    def _bevel(self, p, w):
        bm = bmesh.new()
        vs = [bm.verts.new(v) for v in p.v]
        mats = []
        for idx, mat, sm in p.f:
            try:
                f = bm.faces.new([vs[i] for i in idx])
            except ValueError:
                continue
            if mat not in mats: mats.append(mat)
            f.material_index = mats.index(mat)
        bm.normal_update()
        es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.6]
        bmesh.ops.bevel(bm, geom=es, offset=w, segments=1, affect='EDGES', profile=0.5)
        p.v = []; p.f = []; p._d = {}
        M, p.M = p.M, None; fl, p.flip = p.flip, False
        for f in bm.faces:
            p.face([tuple(v.co) for v in f.verts], mats[f.material_index])
        p.M = M; p.flip = fl
        bm.free()

    def beam(self, mat, a, b, w, h=None, up=(0, 1, 0), **kw):
        """Box of section w x h along segment a->b."""
        h = h or w
        a = np.array(a, float); b = np.array(b, float); d = b - a; L = np.linalg.norm(d)
        if L < 1e-6: return None
        upv = np.array(up, float)
        if abs(np.dot(d / L, upv)) > 0.99: upv = np.array((1.0, 0, 0))
        M = frame(a, d, upv)
        return self.box(mat, (0, -h / 2, -w / 2), (L, h / 2, w / 2), M=M, **kw)

    def cyl(self, mat, a, b, r0, r1=None, n=10, caps=(True, True), smooth=True, cut=True,
            cap_mat=None, cap=None, rebar=False, segs=1, phase=0.0):
        r1 = r0 if r1 is None else r1
        a = np.array(a, float); b = np.array(b, float); d = b - a; L = np.linalg.norm(d)
        upv = np.array((0.0, 0, 1)) if abs(d[1] / L) > 0.99 else np.array((0.0, 1, 0))
        M = frame(a, d, upv)
        closed = caps[0] and caps[1]
        p = self.part(M=M, closed=True, cut=cut, cap=cap or 'metal_dark', rebar=rebar)
        cm = cap_mat or mat
        def ring(t):
            r = r0 + (r1 - r0) * t
            return [(L * t, r * math.cos(2 * math.pi * k / n + phase), r * math.sin(2 * math.pi * k / n + phase)) for k in range(n)]
        rings = [ring(i / segs) for i in range(segs + 1)]
        for s in range(segs):
            A, B = rings[s], rings[s + 1]
            for k in range(n):
                k2 = (k + 1) % n
                p.face([A[k], A[k2], B[k2], B[k]], mat, smooth)
        p.face(list(reversed(rings[0])), cm if caps[0] else HID)
        p.face(rings[-1], cm if caps[1] else HID)
        return p

    def prism(self, mat, poly, axis, a0, a1, cap_mats=None, side_mats=None, cut=True, cap=None,
              rebar=False, hide_caps=(False, False), M=None):
        """Extrude a 2D polygon along a world axis.
        axis 'y': poly=(x,z);  axis 'z': poly=(x,y);  axis 'x': poly=(z,y)."""
        from mathutils.geometry import tessellate_polygon
        def P(q, a):
            if axis == 'y': return (q[0], a, q[1])
            if axis == 'z': return (q[0], q[1], a)
            return (a, q[1], q[0])
        p = self.part(M=M, cut=cut, cap=cap or 'concrete_dirty', rebar=rebar)
        n = len(poly)
        # orientation: make side faces point outward using signed area
        area = sum(poly[i][0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * poly[i][1] for i in range(n)) / 2
        cen = np.mean([P(q, (a0 + a1) / 2) for q in poly], axis=0)
        tris = tessellate_polygon([[Vector((q[0], q[1], 0)) for q in poly]])
        cm = cap_mats or (mat, mat)
        def addf(pts, m):
            # orient away from centroid
            a, b, c = [np.array(x, float) for x in pts[:3]]
            nrm = np.cross(b - a, c - a)
            fc = np.mean(np.array(pts, float), axis=0)
            if np.dot(nrm, fc - cen) < 0: pts = list(reversed(pts))
            fl = p.flip; p.flip = False
            if p.M is not None and np.linalg.det(p.M[:3, :3]) < 0: pts = list(reversed(pts))
            p.face(pts, m); p.flip = fl
        for i in range(n):
            q0, q1 = poly[i], poly[(i + 1) % n]
            m = side_mats[i] if side_mats else mat
            # side faces: need true outward normal for concave polys -> use 2D winding
            pts = [P(q0, a0), P(q1, a0), P(q1, a1), P(q0, a1)]
            a, b, c = [np.array(x, float) for x in pts[:3]]
            nrm = np.cross(b - a, c - a)
            e = np.array(P(q1, 0)) - np.array(P(q0, 0))
            # outward 2D normal of edge for CCW polygon is (dy,-dx)
            o2 = (q1[1] - q0[1], -(q1[0] - q0[0])) if area > 0 else (-(q1[1] - q0[1]), (q1[0] - q0[0]))
            o3 = np.array(P(o2, 0)) - np.array(P((0, 0), 0))
            if np.dot(nrm, o3) < 0: pts.reverse()
            fl = p.flip; p.flip = False
            if p.M is not None and np.linalg.det(p.M[:3, :3]) < 0: pts.reverse()
            p.face(pts, m); p.flip = fl
        for t in tris:
            addf([P(poly[i], a0) for i in t], HID if hide_caps[0] else cm[0])
            addf([P(poly[i], a1) for i in t], HID if hide_caps[1] else cm[1])
        return p

    def quad(self, mat, pts, n=None, smooth=False):
        """Loose (non-closed) polygon; n = desired normal direction."""
        p = self.part(closed=False)
        pts = [tuple(q) for q in pts]
        if n is not None:
            a, b, c = [np.array(x, float) for x in pts[:3]]
            if np.dot(np.cross(b - a, c - a), n) < 0: pts.reverse()
        p.face(pts, mat, smooth)
        return p

    # ------------------------------------------------------------------ walls
    def wall(self, p0, p1, y0, y1, t=0.25, mo='brick', mi='plaster', ops=(), maxe=1.5,
             caps=(True, True), top=True, col=True, cap=None, rebar=False, fmat='paint_white',
             colgaps=(), band=True):
        """Wall with real openings. p0,p1 = (x,z) on the OUTER face line; outward normal is
        (dz,0,-dx) (walk the footprint front(+x->-x), left, back, right). Thickness goes inward.
        ops: dicts {kind:'window'|'door'|'gap', at|u, w, h, sill, style, frame, leaf...}
          at = world coordinate along the wall's dominant axis, u = distance from p0."""
        p0 = np.array(p0, float); p1 = np.array(p1, float)
        d = p1 - p0; L = float(np.linalg.norm(d)); d /= L
        n = np.array((d[1], -d[0]))
        ax = 0 if abs(d[0]) > abs(d[1]) else 1
        O = []
        for o in ops:
            o = dict(o)
            u = o['u'] if 'u' in o else (o['at'] - p0[ax]) / d[ax]
            w = o['w']
            o['ua'] = max(0.0, u - w / 2); o['ub'] = min(L, u + w / 2)
            kind = o.get('kind', 'window')
            sill = o.get('sill', 0.0 if kind != 'window' else 1.0)
            o['va'] = y0 + sill; o['vb'] = min(y1, o['va'] + o.get('h', 1.3)); o['kind'] = kind
            O.append(o)
        us = {0.0, L}; vs = {y0, y1}
        for o in O:
            us.update((o['ua'], o['ub'])); vs.update((o['va'], o['vb']))
        def subdiv(s):
            s = sorted(s); out = [s[0]]
            for a, b in zip(s, s[1:]):
                if b - a < 1e-4: continue
                k = _ns(b - a, maxe)
                out += [a + (b - a) * i / k for i in range(1, k + 1)]
            return out
        U = subdiv(us); V = subdiv(vs)
        nu, nv = len(U) - 1, len(V) - 1
        def solid(i, j):
            if i < 0 or i >= nu or j < 0 or j >= nv: return None
            uc = (U[i] + U[i + 1]) / 2; vc = (V[j] + V[j + 1]) / 2
            for o in O:
                if o['ua'] < uc < o['ub'] and o['va'] < vc < o['vb']: return False
            return True
        M = np.eye(4)
        M[:3, 0] = (d[0], 0, d[1]); M[:3, 1] = (0, 1, 0); M[:3, 2] = (n[0], 0, n[1]); M[:3, 3] = (p0[0], 0, p0[1])
        prt = self.part(M=M, cut=True, cap=cap or ('concrete_dirty' if mo != 'wood_planks' else 'wood_dark'), rebar=rebar)
        f = prt.face
        for i in range(nu):
            for j in range(nv):
                if not solid(i, j): continue
                a, b, c, e = U[i], U[i + 1], V[j], V[j + 1]
                f([(a, c, 0), (b, c, 0), (b, e, 0), (a, e, 0)], mo)
                f([(b, c, -t), (a, c, -t), (a, e, -t), (b, e, -t)], mi)
                s = solid(i - 1, j)
                if not s: f([(a, c, -t), (a, c, 0), (a, e, 0), (a, e, -t)], (mo if caps[0] else HID) if s is None else mo)
                s = solid(i + 1, j)
                if not s: f([(b, c, 0), (b, c, -t), (b, e, -t), (b, e, 0)], (mo if caps[1] else HID) if s is None else mo)
                s = solid(i, j - 1)
                if not s: f([(a, c, -t), (b, c, -t), (b, c, 0), (a, c, 0)], HID if s is None else mo)
                s = solid(i, j + 1)
                if not s: f([(a, e, 0), (b, e, 0), (b, e, -t), (a, e, -t)], (mo if top else HID) if s is None else mo)
        for o in O:
            self._dress(M, o, t, y0, fmat, mi)
        if col:
            self.walls.append(dict(p0=p0, d=d, n=n, L=L, t=t, y0=y0, y1=y1, ops=O, colgaps=list(colgaps), band=band))
        return prt

    def _dress(self, M, o, t, y0, fmat, mi):
        kind = o['kind']
        if kind == 'gap': return
        ua, ub, va, vb = o['ua'], o['ub'], o['va'], o['vb']
        W, H = ub - ua, vb - va
        fmat = o.get('fmat', fmat)
        rng = self.rng
        fr = o.get('frame', 'full')
        fw = o.get('fw', 0.07); fd = 0.07; sb = min(0.09, t * 0.4)   # frame width/depth/setback
        B = lambda mat, lo, hi, **kw: self.box(mat, lo, hi, M=M, **kw)
        if kind == 'door':
            if fr:
                B(fmat, (ua, va, -sb - fd), (ua + fw, vb, -sb), hide=('-y', '-x'))
                B(fmat, (ub - fw, va, -sb - fd), (ub, vb, -sb), hide=('-y', '+x'))
                B(fmat, (ua + fw, vb - fw, -sb - fd), (ub - fw, vb, -sb), hide=('+y', '-x', '+x'))
            leaf = o.get('leaf', 'open')
            lm = o.get('lmat', 'wood_dark')
            th = 0.045
            nl = 2 if W > 1.25 else 1
            lw = (W - 2 * fw) / nl
            def leaf_box(hinge_u, sign, ang, tilt=0.0):
                # hinge on inner side of frame, swings inward (-w); sign = +1 leaf extends toward +u when closed
                Mh = M @ TR(hinge_u, va, -sb - fd, yaw=sign * ang, roll=tilt)
                lo = (0, 0.02, -th) if sign > 0 else (-lw, 0.02, -th)
                hi = (lw, H - fw - 0.01, 0) if sign > 0 else (0, H - fw - 0.01, 0)
                self.box(lm, lo, hi, M=Mh, cut=True)
                # handle
                hx = (lw - 0.1) * (1 if sign > 0 else -1)
                self.box('metal_bare', (hx - 0.03, 1.0, -th - 0.05), (hx + 0.03, 1.12, 0.05), M=Mh)
            if leaf in ('open', 'ajar'):
                ang = math.radians(100 if leaf == 'open' else 55)
                leaf_box(ua + fw, +1, ang)
                if nl == 2 and o.get('leaf2', False):
                    leaf_box(ub - fw, -1, math.radians(97), tilt=0.0)
            elif leaf == 'fallen':
                Mf = M @ TR((ua + ub) / 2, va + 0.02, -t - 0.25 - H / 2, yaw=rng.uniform(-0.3, 0.3), pitch=math.pi / 2)
                self.box(lm, (-lw / 2, -H / 2, -th), (lw / 2, H / 2 - 0.1, 0), M=Mf)
            return
        # ---- window
        style = o.get('style', 'broken')
        if o.get('sillbox', True):
            sm = o.get('sillmat', 'concrete')
            B(sm, (ua - 0.06, va - 0.07, -sb), (ub + 0.06, va + 0.015, 0.06), hide=('-z',))
        if o.get('lintel'):
            B(o['lintel'], (ua - 0.12, vb + 0.03, -0.02), (ub + 0.12, vb + 0.23, 0.025), hide=('-z',))
        wf = -sb                      # frame front plane
        if fr == 'full':
            B(fmat, (ua, va, wf - fd), (ua + fw, vb, wf), hide=('-x',))
            B(fmat, (ub - fw, va, wf - fd), (ub, vb, wf), hide=('+x',))
            B(fmat, (ua + fw, vb - fw, wf - fd), (ub - fw, vb, wf), hide=('+y', '-x', '+x'))
            B(fmat, (ua + fw, va, wf - fd), (ub - fw, va + fw, wf), hide=('-y', '-x', '+x'))
            mull = o.get('mull', (1 if W > 0.9 else 0, 1 if H > 1.6 else 0))
            for k in range(mull[0]):
                uc = ua + W * (k + 1) / (mull[0] + 1)
                B(fmat, (uc - 0.025, va + fw, wf - fd + 0.01), (uc + 0.025, vb - fw, wf - 0.01), hide=('-y', '+y'))
            for k in range(mull[1]):
                vc = va + H * (k + 1) / (mull[1] + 1)
                B(fmat, (ua + fw, vc - 0.025, wf - fd + 0.012), (ub - fw, vc + 0.025, wf - 0.012), hide=('-x', '+x'))
        elif fr == 'lite':
            p = self.part(M=M, closed=False)
            a, b, c, e = ua, ub, va, vb
            w_ = wf - 0.02
            p.face([(a, c, w_), (b, c, w_), (b - fw, c + fw, w_), (a + fw, c + fw, w_)], fmat)
            p.face([(b, c, w_), (b, e, w_), (b - fw, e - fw, w_), (b - fw, c + fw, w_)], fmat)
            p.face([(b, e, w_), (a, e, w_), (a + fw, e - fw, w_), (b - fw, e - fw, w_)], fmat)
            p.face([(a, e, w_), (a, c, w_), (a + fw, c + fw, w_), (a + fw, e - fw, w_)], fmat)
            mull = o.get('mull', (0, 0))
            for k in range(mull[0]):
                uc = ua + W * (k + 1) / (mull[0] + 1)
                p.face([(uc - 0.03, c + fw, w_ + 0.01), (uc + 0.03, c + fw, w_ + 0.01), (uc + 0.03, e - fw, w_ + 0.01), (uc - 0.03, e - fw, w_ + 0.01)], fmat)
            for k in range(mull[1]):
                vc = va + H * (k + 1) / (mull[1] + 1)
                p.face([(a + fw, vc - 0.03, w_ + 0.01), (b - fw, vc - 0.03, w_ + 0.01), (b - fw, vc + 0.03, w_ + 0.01), (a + fw, vc + 0.03, w_ + 0.01)], fmat)
        if not fr: fw = 0.0
        a, b, c, e = ua + fw, ub - fw, va + fw, vb - fw
        wp = wf - 0.035 if fr == 'full' else wf - 0.022
        if style == 'dark':
            p = self.part(M=M, closed=False)
            p.face([(a, c, wp), (b, c, wp), (b, e, wp), (a, e, wp)], 'glass')
        if style in ('broken', 'shards'):
            p = self.part(M=M, closed=False)
            k = o.get('shards', 4)
            for s in range(k):
                side = rng.choice('bbltr')
                if side == 'b':
                    x = rng.uniform(a, b - 0.2); w = rng.uniform(0.15, min(0.6, b - x)); h = rng.uniform(0.1, 0.45 * (e - c))
                    p.face([(x, c, wp), (x + w, c, wp), (x + w * rng.uniform(0.2, 0.8), c + h, wp)], 'glass')
                elif side == 't':
                    x = rng.uniform(a, b - 0.2); w = rng.uniform(0.15, min(0.6, b - x)); h = rng.uniform(0.1, 0.4 * (e - c))
                    p.face([(x + w, e, wp), (x, e, wp), (x + w * rng.uniform(0.2, 0.8), e - h, wp)], 'glass')
                elif side == 'l':
                    y = rng.uniform(c, e - 0.2); h = rng.uniform(0.15, min(0.7, e - y)); w = rng.uniform(0.08, 0.35 * (b - a))
                    p.face([(a, y + h, wp), (a, y, wp), (a + w, y + h * rng.uniform(0.2, 0.8), wp)], 'glass')
                else:
                    y = rng.uniform(c, e - 0.2); h = rng.uniform(0.15, min(0.7, e - y)); w = rng.uniform(0.08, 0.35 * (b - a))
                    p.face([(b, y, wp), (b, y + h, wp), (b - w, y + h * rng.uniform(0.2, 0.8), wp)], 'glass')
        if o.get('back', style in ('dark', 'boarded') or mi == HID):
            wb = -t + 0.03 if mi == HID else wp - 0.06
            p = self.part(M=M, closed=False)
            p.face([(ua, va, wb), (ub, va, wb), (ub, vb, wb), (ua, vb, wb)], 'plastic_dark')
        if style == 'boarded':
            nb = o.get('boards', 3)
            for k in range(nb):
                vc = va + H * (k + 0.5) / nb + rng.uniform(-0.08, 0.08)
                Mb = M @ TR((ua + ub) / 2, vc, 0.0, roll=rng.uniform(-0.12, 0.12))
                self.box('wood_planks', (-W / 2 - 0.12, -0.09, 0.005), (W / 2 + 0.12, 0.09, 0.035), M=Mb, hide=('-z',))

    def rect_walls(self, x0, x1, z0, z1, y0, y1, t=0.25, mo='brick', mi='plaster',
                   front=(), back=(), left=(), right=(), sides='fblr', **kw):
        """Four walls of a rectangle; front/back run full width, sides butt between."""
        r = {}
        if 'f' in sides: r['f'] = self.wall((x1, z1), (x0, z1), y0, y1, t, mo, mi, front, **kw)
        if 'b' in sides: r['b'] = self.wall((x0, z0), (x1, z0), y0, y1, t, mo, mi, back, **kw)
        za, zb = z0 + (t if 'b' in sides else 0), z1 - (t if 'f' in sides else 0)
        kw2 = dict(kw); kw2['caps'] = ('f' not in sides, 'b' not in sides)
        if 'l' in sides: r['l'] = self.wall((x0, zb), (x0, za), y0, y1, t, mo, mi, left, **kw2)
        kw2['caps'] = ('b' not in sides, 'f' not in sides)
        if 'r' in sides: r['r'] = self.wall((x1, za), (x1, zb), y0, y1, t, mo, mi, right, **kw2)
        return r

    # ------------------------------------------------------------------ roofs
    def gable_roof(self, x0, x1, z0, z1, y, pitch=35, oh=0.45, ridge='x', mat='roof_shingle',
                   th=0.14, maxe=1.6, under='wood_planks', fascia='paint_white', gutter=True,
                   gable_mat='plaster', gable_t=0.25, downpipes=True, gable_in=None):
        """Gable roof over rect; y = eave (wall top) height. Returns ridge height."""
        if ridge == 'z':   # build in rotated frame: swap roles through a matrix
            R = TR(yaw=math.pi / 2)
            # local x -> world -z ; local z -> world x
            lx0, lx1, lz0, lz1 = -z1, -z0, x0, x1
        else:
            R = np.eye(4); lx0, lx1, lz0, lz1 = x0, x1, z0, z1
        pr = math.radians(pitch)
        half = (lz1 - lz0) / 2; zc = (lz0 + lz1) / 2
        rise = half * math.tan(pr)
        sl = (half + oh) / math.cos(pr)
        mats = {'+y': mat, '-y': under, '+x': fascia, '-x': fascia, '+z': fascia, '-z': fascia}
        for s in (1, -1):
            Mx = R @ frame((lx0 - oh, y + rise + 0.02, zc), (s, 0, 0), (0, math.cos(pr), s * math.sin(pr)))
            # local z = x cross y = down-slope
            L = lx1 - lx0 + 2 * oh
            lo = (0, 0, 0) if s > 0 else (-L, 0, 0)
            hi = (L, th, sl) if s > 0 else (0, th, sl)
            self.box(mat, lo, hi, M=Mx, mats=mats, maxe=maxe, cap='wood_dark')
            ez = zc + s * (half + oh); ey = y - oh * math.tan(pr)
            if gutter:
                self.box('metal_dark', (lx0 - oh, ey - 0.02, ez - 0.02 if s > 0 else ez - 0.1),
                         (lx1 + oh, ey + 0.08, ez + 0.1 if s > 0 else ez + 0.02), M=R)
                if downpipes:
                    for xx in (lx0 + 0.15, lx1 - 0.15):
                        zz = zc + s * (half + 0.07)
                        a = R @ np.array((xx, ey, ez + s * 0.04, 1)); b_ = R @ np.array((xx, ey - 0.35, zz, 1)); c = R @ np.array((xx, 0.0, zz, 1))
                        self.cyl('metal_dark', a[:3], b_[:3], 0.04, n=5, caps=(False, False))
                        self.cyl('metal_dark', b_[:3], c[:3], 0.04, n=5, caps=(False, False))
        # ridge cap
        self.box('metal_dark', (lx0 - oh, y + rise + th + 0.0, zc - 0.12), (lx1 + oh, y + rise + th + 0.07, zc + 0.12), M=R, cap='metal_dark')
        # gable infill walls
        if gable_mat:
            for xa, xb in ((lx0, lx0 + gable_t), (lx1 - gable_t, lx1)):
                poly = [(lz0, y), (lz1, y), (zc, y + rise + 0.02)]
                cm = (gable_mat, gable_in or HID) if xa == lx0 else (gable_in or HID, gable_mat)
                self.prism(gable_mat, poly, 'x', xa, xb, M=R, cap_mats=cm,
                           side_mats=[HID, HID, HID], cap='concrete_dirty')
        return y + rise + th

    # ---------------------------------------------------------------- details
    def rubble_mound(self, x, z, rx, rz, h, n=9, rings=3, mat='rubble', y=0.0, yaw=None):
        rng = self.rng
        yaw = rng.uniform(0, 6.28) if yaw is None else yaw
        p = self.part(closed=False, cut=False)
        top = (x + rng.uniform(-0.2, 0.2) * rx, y + h, z + rng.uniform(-0.2, 0.2) * rz)
        prev = None
        for r in range(rings, 0, -1):
            f = r / rings
            hh = h * (1 - f ** 1.6)
            ring = []
            for k in range(n):
                a = 2 * math.pi * k / n
                jr = rng.uniform(0.7, 1.2)
                lx, lz = rx * f * jr * math.cos(a), rz * f * jr * math.sin(a)
                ring.append((x + lx * math.cos(yaw) + lz * math.sin(yaw),
                             y + (hh * rng.uniform(0.45, 1.45) if r < rings else -0.03),
                             z - lx * math.sin(yaw) + lz * math.cos(yaw)))
            if prev is not None:
                for k in range(n):
                    k2 = (k + 1) % n
                    p.face([prev[k], ring[k2], prev[k2]], mat); p.face([prev[k], ring[k], ring[k2]], mat)
            prev = ring
        for k in range(n):
            p.face([prev[k], top, prev[(k + 1) % n]], mat)
        # flip check: faces should point up/out
        return p

    def chunks(self, n, x0, x1, z0, z1, smin=0.15, smax=0.6, mats=('concrete', 'brick', 'concrete_dirty'), y=0.0):
        rng = self.rng
        for _ in range(n):
            s = rng.uniform(smin, smax)
            M = TR(rng.uniform(x0, x1), y + s * 0.25, rng.uniform(z0, z1), yaw=rng.uniform(0, 6.28),
                   pitch=rng.uniform(-0.5, 0.5), roll=rng.uniform(-0.5, 0.5))
            self.box(rng.choice(mats), (-s * rng.uniform(0.4, 1), -s * 0.3, -s * rng.uniform(0.3, 0.8)),
                     (s * rng.uniform(0.4, 1), s * 0.3, s * rng.uniform(0.3, 0.8)), M=M, cut=False)

    def rod(self, mat, pts, r=0.02, n=3):
        for a, b in zip(pts, pts[1:]):
            self.cyl(mat, a, b, r, n=n, caps=(False, False), cut=False, smooth=False)

    # --------------------------------------------------------------- furniture
    def counter(self, x0, z0, x1, z1, h=0.95, mat='wood_dark', top='metal_plate', y=FLOOR, col=True):
        self.box(mat, (x0 + 0.03, y, z0 + 0.03), (x1 - 0.03, y + h - 0.04, z1 - 0.03), hide=('-y', '+y'), maxe=2.0)
        self.box(top, (x0, y + h - 0.04, z0), (x1, y + h, z1))
        if col: self.col_box((x0, 0, z0), (x1, y + h, z1))

    def shelf(self, x0, z0, x1, z1, h=1.9, n=4, mat='metal_dark', board='metal_plate', y=FLOOR, col=True, load=0.5, back=True):
        """Open shelving unit; long axis auto."""
        X, Z = x1 - x0, z1 - z0
        along_x = X >= Z
        for cx, cz in ((x0, z0), (x1, z0), (x0, z1), (x1, z1)):
            sx = 0.04 if cx == x0 else -0.04; sz = 0.04 if cz == z0 else -0.04
            self.box(mat, (cx, y, cz), (cx + sx, y + h, cz + sz), hide=('-y',))
        rng = self.rng
        for k in range(n):
            yy = y + 0.12 + (h - 0.2) * k / max(1, n - 1)
            self.box(board, (x0 + 0.01, yy, z0 + 0.01), (x1 - 0.01, yy + 0.035, z1 - 0.01))
            if k < n - 1 and rng.random() < load:
                L = X if along_x else Z
                a = rng.uniform(0.05, L * 0.5); b = min(L - 0.05, a + rng.uniform(0.3, 0.9))
                hh = min((h - 0.2) / max(1, n - 1) - 0.08, rng.uniform(0.18, 0.4))
                m = rng.choice(['cardboard', 'cardboard', 'paint_red', 'paint_white', 'plastic_dark'])
                if along_x: self.box(m, (x0 + a, yy + 0.035, z0 + 0.06), (x0 + b, yy + 0.035 + hh, z1 - 0.06), hide=('-y',))
                else: self.box(m, (x0 + 0.06, yy + 0.035, z0 + a), (x1 - 0.06, yy + 0.035 + hh, z0 + b), hide=('-y',))
        if col: self.col_box((x0, 0, z0), (x1, y + h, z1))

    def table(self, x, z, w=1.4, d=0.8, h=0.75, yaw=0.0, over=False, mat='wood_dark', y=FLOOR, col=True):
        if over:
            M = TR(x, y, z, yaw=yaw) @ TR(0, d / 2, 0, pitch=0.06)
            self.box(mat, (-w / 2, -d / 2, -0.04), (w / 2, d / 2, 0), M=M)
            for sx in (-1, 1):
                for sy in (-1, 1):
                    self.box(mat, (sx * (w / 2 - 0.08) - 0.03, sy * (d / 2 - 0.08) - 0.03, 0), (sx * (w / 2 - 0.08) + 0.03, sy * (d / 2 - 0.08) + 0.03, h), M=M, hide=('-z',))
            if col: self.col_yawbox((x + math.sin(yaw) * h / 2, 0, z + math.cos(yaw) * h / 2), (w / 2, 0, h / 2 + 0.03), yaw, y0=0, y1=y + d)
        else:
            M = TR(x, y, z, yaw=yaw)
            self.box(mat, (-w / 2, h - 0.04, -d / 2), (w / 2, h, d / 2), M=M)
            for sx in (-1, 1):
                for sz in (-1, 1):
                    self.box(mat, (sx * (w / 2 - 0.08) - 0.03, 0, sz * (d / 2 - 0.08) - 0.03), (sx * (w / 2 - 0.08) + 0.03, h - 0.04, sz * (d / 2 - 0.08) + 0.03), M=M, hide=('-y', '+y'))
            if col: self.col_yawbox((x, 0, z), (w / 2, 0, d / 2), yaw, y0=0, y1=y + h)

    def sofa(self, x, z, w=2.0, yaw=0.0, mat='fabric', y=FLOOR, col=True):
        M = TR(x, y, z, yaw=yaw)
        self.box(mat, (-w / 2 + 0.05, 0.08, -0.42), (w / 2 - 0.05, 0.45, 0.43), M=M, bevel=0.04)
        self.box(mat, (-w / 2 + 0.05, 0.3, -0.44), (w / 2 - 0.05, 0.9, -0.22), M=M, bevel=0.04)
        for s in (-1, 1):
            self.box(mat, (s * w / 2 - 0.1 * (s > 0) - 0.1 * (s > 0), 0.05, -0.45), (s * w / 2 + 0.2 * (s < 0), 0.65, 0.45), M=M)
        if col: self.col_yawbox((x, 0, z), (w / 2, 0, 0.45), yaw, y0=0, y1=y + 0.9)

    def crate(self, x, z, s=0.8, h=None, yaw=0.0, mat='wood_planks', y=FLOOR, col=True):
        h = h or s
        M = TR(x, y, z, yaw=yaw)
        self.box(mat, (-s / 2, 0, -s / 2), (s / 2, h, s / 2), M=M, hide=('-y',))
        if col: self.col_yawbox((x, 0, z), (s / 2, 0, s / 2), yaw, y0=0, y1=y + h)

    def ac_unit(self, x, y, z, w=1.0, d=0.9, h=0.8, yaw=0.0):
        M = TR(x, y, z, yaw=yaw)
        self.box('metal_plate', (-w / 2, 0.08, -d / 2), (w / 2, h, d / 2), M=M, bevel=0.03)
        self.cyl('metal_dark', (M @ np.array((0, h, 0, 1)))[:3], (M @ np.array((0, h + 0.05, 0, 1)))[:3], min(w, d) * 0.38, n=10)
        for sx in (-1, 1):
            self.box('metal_dark', (sx * (w / 2 - 0.1) - 0.04, 0, -d / 2), (sx * (w / 2 - 0.1) + 0.04, 0.08, d / 2), M=M, hide=('-y', '+y'))

    def ladder(self, x, z, y0, y1, yaw=0.0, w=0.45, mat='metal_dark', cage=False):
        M = TR(x, 0, z, yaw=yaw)
        for s in (-1, 1):
            self.box(mat, (s * w / 2 - 0.02, y0, -0.02), (s * w / 2 + 0.02, y1, 0.02), M=M)
        k = int((y1 - y0) / 0.4)
        for i in range(1, k):
            yy = y0 + (y1 - y0) * i / k
            self.box(mat, (-w / 2, yy - 0.012, -0.012), (w / 2, yy + 0.012, 0.012), M=M, hide=('-x', '+x'))
        if cage:
            yy = y0 + 2.4
            while yy < y1:
                pts = [(M @ np.array((0.38 * math.sin(a), yy, 0.38 - 0.38 * math.cos(a) + 0.0, 1)))[:3] for a in np.linspace(-math.pi / 2 - 0.3, math.pi / 2 + 0.3, 5)]
                pts = [(M @ np.array((0.36 * math.sin(a), yy, 0.36 * (1 + -math.cos(a)) * 1.0 + 0.0, 1)))[:3] for a in np.linspace(-2.0, 2.0, 5)]
                self.rod(mat, pts, r=0.015, n=3)
                yy += 1.2

    def railing(self, pts, h=1.05, mat='metal_dark', post=1.5, rails=2, r=0.022, y_from_pts=True):
        """Post + rail railing along polyline of (x,y,z) base points."""
        for a, b in zip(pts, pts[1:]):
            a = np.array(a, float); b = np.array(b, float)
            L = np.linalg.norm(b - a); k = max(1, int(round(L / post)))
            for i in range(k + 1):
                q = a + (b - a) * i / k
                self.box(mat, (q[0] - r, q[1], q[2] - r), (q[0] + r, q[1] + h, q[2] + r), hide=('-y',))
            for j in range(rails):
                hh = h * (j + 1) / rails
                self.beam(mat, a + (0, hh - r, 0), b + (0, hh - r, 0), 2 * r, 2 * r, hide=('-x', '+x'))

    def stairs(self, mat, x0, x1, z_top, y_top, y_bot, run_dir=1, tread=0.3, n=None, side_mat=None, solid_to=None):
        """Straight flight descending from (z_top,y_top) along run_dir*z. Returns z at bottom."""
        n = n or int(round((y_top - y_bot) / 0.17))
        rise = (y_top - y_bot) / n
        base = y_bot if solid_to is None else solid_to
        poly = [(z_top, y_top)]
        z = z_top; y = y_top
        for i in range(n):
            y -= rise; poly.append((z, y)); z += run_dir * tread; poly.append((z, y))
        poly.append((z, base - 0.0 if solid_to is not None else y - 0.25))
        poly.append((z_top, (base if solid_to is not None else y_top - 0.25 - rise)))
        self.prism(mat, poly, 'x', x0, x1, cap_mats=(side_mat or mat, side_mat or mat))
        return z

    # -------------------------------------------------------------- cutters
    def bite(self, c, r, scale=(1, 1, 1), scorch=1.0, rebar=10, seg=14, rings=8, yaw=0.0, pitch=0.0, colgap=True):
        """Ellipsoid heat-ray bite."""
        M = TR(c[0], c[1], c[2], yaw=yaw, pitch=pitch) @ np.diag((r * scale[0], r * scale[1], r * scale[2], 1.0))
        vs = [(0, 1, 0)]
        for i in range(1, rings):
            ph = math.pi * i / rings
            for k in range(seg):
                th = 2 * math.pi * k / seg
                vs.append((math.sin(ph) * math.cos(th), math.cos(ph), math.sin(ph) * math.sin(th)))
        vs.append((0, -1, 0))
        fs = []
        for k in range(seg):
            fs.append((0, 1 + (k + 1) % seg, 1 + k))
        for i in range(rings - 2):
            for k in range(seg):
                a = 1 + i * seg + k; b_ = 1 + i * seg + (k + 1) % seg
                fs.append((a, b_, b_ + seg, a + seg))
        last = len(vs) - 1; base = 1 + (rings - 2) * seg
        for k in range(seg):
            fs.append((last, base + k, base + (k + 1) % seg))
        V = [tuple((M @ np.array((*v, 1.0)))[:3]) for v in vs]
        Mi = np.linalg.inv(M)
        self.cutters.append(dict(kind='sph', M=M, Mi=Mi, V=V, F=fs, scorch=scorch, rebar=rebar,
                                 rmin=r * min(scale), colgap=colgap, c=np.array(c, float), r=r * max(scale)))

    def ray_cut(self, a, b, r, scorch=1.0, rebar=10, seg=14, colgap=True):
        """Cylindrical gouge (heat-ray sweep) from a to b with radius r."""
        a = np.array(a, float); b = np.array(b, float); L = np.linalg.norm(b - a)
        M = frame(a, b - a, (0, 1, 0) if abs((b - a)[1] / L) < 0.95 else (1, 0, 0))
        M = M @ np.diag((L, r, r, 1.0))
        vs = [(0, math.cos(2 * math.pi * k / seg), math.sin(2 * math.pi * k / seg)) for k in range(seg)]
        vs += [(1, v[1], v[2]) for v in vs]
        fs = [(k, (k + 1) % seg, seg + (k + 1) % seg, seg + k) for k in range(seg)]
        fs.append(tuple(reversed(range(seg)))); fs.append(tuple(range(seg, 2 * seg)))
        V = [tuple((M @ np.array((*v, 1.0)))[:3]) for v in vs]
        self.cutters.append(dict(kind='cyl', M=M, Mi=np.linalg.inv(M), V=V, F=fs, scorch=scorch, rebar=rebar,
                                 rmin=r, colgap=colgap, c=(a + b) / 2, r=max(r, L / 2)))

    def box_cut(self, lo, hi, M=None, scorch=0.0, colgap=True):
        """Plain box removal (collapsed section) in local space of M."""
        lo = np.array(lo, float); hi = np.array(hi, float)
        Mm = (np.eye(4) if M is None else M) @ TR(*((lo + hi) / 2)) @ np.diag((*((hi - lo) / 2), 1.0))
        vs = [(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
        fs = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        V = [tuple((Mm @ np.array((*v, 1.0)))[:3]) for v in vs]
        self.cutters.append(dict(kind='box', M=Mm, Mi=np.linalg.inv(Mm), V=V, F=fs, scorch=scorch, rebar=0,
                                 rmin=float(min((hi - lo) / 2)), colgap=colgap, c=(lo + hi) / 2, r=float(np.linalg.norm(hi - lo) / 2)))

    @staticmethod
    def _sdf(c, p):
        """approx signed distance (negative inside) of point p to cutter c"""
        q = c['Mi'][:3, :3] @ np.array(p, float) + c['Mi'][:3, 3]
        if c['kind'] == 'sph':
            return (np.linalg.norm(q) - 1.0) * c['rmin']
        if c['kind'] == 'cyl':
            rr = math.hypot(q[1], q[2]) - 1.0
            if 0 <= q[0] <= 1: return rr * c['rmin']
            return max(rr * c['rmin'], 0.0) + 5.0
        m = max(abs(q[0]), abs(q[1]), abs(q[2])) - 1.0
        return m * c['rmin']

    def inside_any(self, p):
        return any(self._sdf(c, p) < 0 for c in self.cutters)

    # -------------------------------------------------------- colliders/markers
    def col_box(self, lo, hi, yaw=0.0):
        lo = np.array(lo, float); hi = np.array(hi, float)
        c = (lo + hi) / 2; h = np.abs(hi - lo) / 2
        self.cols.append({'c': [round(float(x), 3) for x in c], 'h': [round(float(x), 3) for x in h], 'yaw': round(float(yaw), 4)})

    def col_yawbox(self, c, h, yaw, y0, y1):
        # snap near-axis yaws to axis aligned
        k = yaw / (math.pi / 2)
        if abs(k - round(k)) < 1e-3:
            hx, hz = (h[0], h[2]) if int(round(k)) % 2 == 0 else (h[2], h[0])
            self.col_box((c[0] - hx, y0, c[2] - hz), (c[0] + hx, y1, c[2] + hz))
        else:
            self.cols.append({'c': [round(c[0], 3), round((y0 + y1) / 2, 3), round(c[2], 3)],
                              'h': [round(h[0], 3), round((y1 - y0) / 2, 3), round(h[2], 3)], 'yaw': round(yaw, 4)})

    def prune_cols(self, lo, hi, eps=0.02):
        """drop collider boxes that lie entirely inside the solid block lo..hi"""
        lo = np.array(lo, float) - eps; hi = np.array(hi, float) + eps
        keep = []
        for c in self.cols:
            a = np.array(c['c']) - np.array(c['h']); b_ = np.array(c['c']) + np.array(c['h'])
            if not (np.all(a >= lo) and np.all(b_ <= hi)): keep.append(c)
        self.cols = keep

    def loot(self, kind, x, z, yaw, y=FLOOR):
        self.marks.append({'type': 'loot', 'kind': kind, 'p': [round(x, 3), round(y, 3), round(z, 3)], 'yaw': round(yaw, 4)})

    def light(self, kind, x, y, z):
        self.marks.append({'type': 'light', 'kind': kind, 'p': [round(x, 3), round(y, 3), round(z, 3)]})

    def door(self, x, z, yaw, y=FLOOR):
        self.marks.append({'type': 'door', 'p': [round(x, 3), round(y, 3), round(z, 3)], 'yaw': round(yaw, 4)})

    def spawn(self, x, z, y=FLOOR):
        self.marks.append({'type': 'spawn', 'p': [round(x, 3), round(y, 3), round(z, 3)]})

    def wall_colliders(self, top_band=True, min_len=0.12):
        """Thin boxes for every registered wall: gaps at doors and at cut-away stretches,
        low box under windows, piers between, band above heads."""
        for w in self.walls:
            p0, d, n, L, t, y0, y1 = w['p0'], w['d'], w['n'], w['L'], w['t'], w['y0'], w['y1']
            def pt(u, y):
                q = p0 + d * u - n * (t / 2)
                return (q[0], y, q[1])
            step = 0.1
            N = max(1, int(round(L / step)))
            HT = y1 - y0
            hq = np.zeros(N)            # remaining wall height per sample (0 = gap)
            ys = [y0 + 0.15 + 0.3 * k for k in range(int(HT / 0.3))]
            cuts = [c for c in self.cutters if c['colgap']]
            for i in range(N):
                u = (i + 0.5) * L / N
                gap = False
                for o in w['ops']:
                    if o['kind'] in ('door', 'gap') and o['va'] <= y0 + 0.4 and o['ua'] <= u <= o['ub']: gap = True
                for (ga, gb) in w['colgaps']:
                    if ga <= u <= gb: gap = True
                if gap: continue
                h = HT
                if cuts:
                    for k, yy in enumerate(ys):
                        if any(self._sdf(c, pt(u, yy)) < 0 for c in cuts):
                            h = k * 0.3; break
                if h < 0.45: h = 0.0
                elif h < HT - 0.4: h = max(0.6, round(h / 0.6) * 0.6)
                else: h = HT
                hq[i] = h
            spans = []; i = 0
            while i < N:
                if hq[i] == 0: i += 1; continue
                j = i
                while j < N and hq[j] == hq[i]: j += 1
                spans.append((i * L / N, j * L / N, hq[i])); i = j
            def emit(ua, ub, ya, yb):
                if ub - ua < min_len or yb - ya < 0.05: return
                a = p0 + d * ua; b = p0 + d * ub - n * t
                self.col_box((min(a[0], b[0]), ya, min(a[1], b[1])), (max(a[0], b[0]), yb, max(a[1], b[1])))
            wins = [o for o in w['ops'] if not o.get('nocol') and (o['kind'] == 'window' or (o['kind'] == 'gap' and o['va'] > y0 + 0.4))]
            heads = [o['vb'] for o in w['ops'] if not o.get('nocol')]
            head = max(heads) if heads else None
            full = [(a, b_) for a, b_, h in spans if h == HT]
            if top_band and w['band'] and head is not None and head < y1 - 0.05 and full:
                # band above all heads over stretches where the wall top still exists
                topm = hq == HT
                for o in w['ops']:
                    if o['kind'] in ('door', 'gap') and o['va'] <= y0 + 0.4:
                        for i in range(N):
                            u = (i + 0.5) * L / N
                            if o['ua'] <= u <= o['ub'] and not any(self._sdf(c, pt(u, (head + y1) / 2)) < 0 for c in cuts): topm[i] = True
                i = 0
                while i < N:
                    if not topm[i]: i += 1; continue
                    j = i
                    while j < N and topm[j]: j += 1
                    emit(i * L / N, j * L / N, head, y1); i = j
                ytop = head
            else:
                ytop = y1
            for (sa, sb, h) in spans:
                ws = sorted([o for o in wins if o['ub'] > sa + 0.05 and o['ua'] < sb - 0.05], key=lambda o: o['ua'])
                if h < HT:
                    sill = min([o['va'] for o in ws] + [y0 + h])
                    if not ws or sill >= y0 + h - 0.05:
                        emit(sa, sb, y0, y0 + h); continue
                    emit(sa, sb, y0, sill); cur = sa
                    for o in ws:
                        emit(cur, max(cur, o['ua']), sill, y0 + h); cur = max(cur, o['ub'])
                    emit(cur, sb, sill, y0 + h)
                    continue
                if not ws:
                    emit(sa, sb, y0, ytop); continue
                sill = min(o['va'] for o in ws)
                emit(sa, sb, y0, sill)
                cur = sa
                for o in ws:
                    emit(cur, max(cur, o['ua']), sill, ytop); cur = max(cur, o['ub'])
                    if o['vb'] < ytop - 0.05: emit(max(sa, o['ua']), min(sb, o['ub']), o['vb'], ytop)
                emit(cur, sb, sill, ytop)

    # ---------------------------------------------------------------- cutting
    def apply_cutters(self):
        if not self.cutters: return
        for p in self.parts:
            if p.v: p.bb0 = p.bbox()
        self._solids = [(p.bb0, p) for p in self.parts if p.rebar and p.v]
        scn = bpy.context.scene
        for c in self.cutters:
            cv = np.array(c['V']); cl, ch = cv.min(0), cv.max(0)
            cm = bpy.data.meshes.new('cut'); cm.from_pydata([g2b(v) for v in c['V']], [], [tuple(f) for f in c['F']])
            for m in MATS: cm.materials.append(_mat(m))
            for poly in cm.polygons: poly.material_index = MIDX[CAP]
            cm.update()
            co = bpy.data.objects.new('cut', cm); scn.collection.objects.link(co)
            newparts = []
            for p in self.parts:
                if not p.cut or not p.v:
                    newparts.append(p); continue
                lo, hi = p.bbox()
                if np.any(lo > ch) or np.any(hi < cl):
                    newparts.append(p); continue
                va = np.array(p.v)
                sd = [self._sdf(c, v) for v in p.v]
                if min(sd) > 0.02 and c['kind'] == 'sph' and not _bb_hits_sphere(lo, hi, c):
                    newparts.append(p); continue
                if max(sd) < 0:           # fully inside -> gone
                    continue
                if not p.closed:
                    keep = []
                    for f in p.f:
                        cen = va[list(f[0])].mean(0)
                        if self._sdf(c, cen) > 0: keep.append(f)
                    p.f = keep
                    if keep: newparts.append(p)
                    continue
                res = self._boolean(p, co)
                if res is not None:
                    if res.f: newparts.append(res)
                else:
                    newparts.append(p)
            self.parts = newparts
            bpy.data.objects.remove(co); bpy.data.meshes.remove(cm)
        self._rebar()

    def _boolean(self, p, co):
        me = bpy.data.meshes.new('p')
        faces = [f[0] for f in p.f]
        me.from_pydata([g2b(v) for v in p.v], [], faces)
        for m in MATS: me.materials.append(_mat(m))
        mi = [MIDX[f[1]] for f in p.f]
        me.polygons.foreach_set('material_index', mi)
        me.polygons.foreach_set('use_smooth', [f[2] for f in p.f])
        me.update()
        ob = bpy.data.objects.new('p', me); bpy.context.scene.collection.objects.link(ob)
        md = ob.modifiers.new('b', 'BOOLEAN'); md.operation = 'DIFFERENCE'; md.object = co
        md.solver = 'EXACT'; md.material_mode = 'INDEX'
        dg = bpy.context.evaluated_depsgraph_get(); dg.update()
        ev = ob.evaluated_get(dg); em = ev.to_mesh()
        out = Part(closed=True, cut=True, cap=p.cap, rebar=p.rebar)
        out.bb0 = p.bb0
        ok = True
        try:
            vs = [(v.co.x, v.co.z, -v.co.y) for v in em.vertices]
            em.calc_loop_triangles()
            polys = em.polygons
            for poly in polys:
                m = MATS[poly.material_index]
                if m == CAP: m = p.cap
                pts = [vs[i] for i in poly.vertices]
                if len(pts) <= 4:
                    out.face(pts, m, poly.use_smooth)
            for lt in em.loop_triangles:
                poly = polys[lt.polygon_index]
                if len(poly.vertices) > 4:
                    m = MATS[poly.material_index]
                    if m == CAP: m = p.cap
                    out.face([vs[i] for i in lt.vertices], m, poly.use_smooth)
        except Exception as e:
            print('boolean fail', e); ok = False
        ev.to_mesh_clear()
        bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
        return out if ok else None

    def _rebar(self):
        rng = self.rng
        for c in self.cutters:
            k = c['rebar']; tries = 0; made = 0
            if not k or not self._solids: continue
            while made < k and tries < 4000:
                tries += 1
                if c['kind'] == 'sph':
                    v = np.array([rng.gauss(0, 1) for _ in range(3)]); v /= np.linalg.norm(v)
                else:
                    a = rng.uniform(0, 6.283); v = np.array((rng.random(), math.cos(a), math.sin(a)))
                p = c['M'][:3, :3] @ v + c['M'][:3, 3]
                hit = None
                for (lo, hi), prt in self._solids:
                    if np.all(p > lo + 0.02) and np.all(p < hi - 0.02): hit = prt; break
                if hit is None: continue
                if any(cc is not c and self._sdf(cc, p) < 0 for cc in self.cutters): continue
                # direction: into the void
                q = c['Mi'][:3, :3] @ p + c['Mi'][:3, 3]
                if c['kind'] == 'sph': inward = -(c['M'][:3, :3] @ q)
                else: inward = -(c['M'][:3, :3] @ np.array((0, q[1], q[2])))
                inward /= np.linalg.norm(inward) + 1e-9
                inward[1] *= 0.3; inward /= np.linalg.norm(inward) + 1e-9
                l1 = rng.uniform(0.25, 0.6); l2 = rng.uniform(0.2, 0.6)
                a = p - inward * 0.05
                b_ = p + inward * l1 + np.array((rng.uniform(-.1, .1), rng.uniform(-.15, .05), rng.uniform(-.1, .1)))
                e = b_ + inward * l2 * 0.5 + np.array((rng.uniform(-.2, .2), -l2 * rng.uniform(0.4, 1.0), rng.uniform(-.2, .2)))
                self.rod('metal_rust', [a, b_, e], r=0.018)
                made += 1

    # ----------------------------------------------------------------- output
    def finalize(self, out_dir, budget=None):
        t0 = time.time()
        self.apply_cutters()
        verts = []; vd = {}; faces = []; fm = []; fs = []
        for p in self.parts:
            for idx, mat, sm in p.f:
                if mat == HID: continue
                assert mat in ALLOWED, mat
                ii = []
                for i in idx:
                    k = p.v[i]
                    j = vd.get(k)
                    if j is None:
                        j = len(verts); vd[k] = j; verts.append(k)
                    ii.append(j)
                if len(set(ii)) < 3: continue
                faces.append(ii); fm.append(mat); fs.append(sm)
        V = np.array(verts)
        # drop degenerate faces
        good = []
        for k, f in enumerate(faces):
            a, b, c = V[f[0]], V[f[1]], V[f[2]]
            ar = np.linalg.norm(np.cross(b - a, c - a))
            if len(f) == 4: ar += np.linalg.norm(np.cross(V[f[2]] - a, V[f[3]] - a))
            if ar > 1e-7: good.append(k)
        faces = [faces[k] for k in good]; fm = [fm[k] for k in good]; fs = [fs[k] for k in good]
        tris = sum(len(f) - 2 for f in faces)
        used = [m for m in MATS if m in set(fm)]
        me = bpy.data.meshes.new(self.name)
        me.from_pydata([g2b(v) for v in verts], [], faces)
        for m in used: me.materials.append(_mat(m))
        me.polygons.foreach_set('material_index', [used.index(m) for m in fm])
        me.polygons.foreach_set('use_smooth', fs)
        me.update()
        try: me.set_sharp_from_angle(angle=math.radians(50))
        except Exception as e: print('sharp', e)
        # --- UV + AO
        uv = me.uv_layers.new(name='UVMap')
        col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
        tri_v = []; tri_i = []
        for f in faces:
            for k in range(1, len(f) - 1): tri_i.append((f[0], f[k], f[k + 1]))
        bvh = BVHTree.FromPolygons([Vector(v) for v in verts], tri_i, all_triangles=True, epsilon=0.0)
        dirs = _hemi(24)
        cache = {}
        cols = np.ones(len(me.loops) * 4, np.float32); uvs = np.zeros(len(me.loops) * 2, np.float32)
        holes = self.ground_holes
        li = 0
        for fi, f in enumerate(faces):
            pts = V[f]
            nrm = np.cross(pts[1] - pts[0], pts[2] - pts[0])
            if len(f) == 4: nrm = nrm + np.cross(pts[2] - pts[0], pts[3] - pts[0])
            nl = np.linalg.norm(nrm); nrm = nrm / nl if nl > 0 else np.array((0, 1.0, 0))
            if abs(nrm[1]) > 0.999:
                tu = np.array((1.0, 0, 0)); tv = np.array((0, 0, 1.0))
            else:
                tu = np.cross((0, 1, 0), nrm); tu /= np.linalg.norm(tu); tv = np.cross(nrm, tu)
            cen = pts.mean(0)
            nk = (round(nrm[0], 1), round(nrm[1], 1), round(nrm[2], 1))
            for k, vi in enumerate(f):
                p = pts[k]
                uvs[2 * li] = np.dot(p, tu); uvs[2 * li + 1] = np.dot(p, tv)
                key = (vi, nk) if fs[fi] else (vi, nk, round(float(np.dot(nrm, p)), 2))
                a = cache.get(key)
                if a is None:
                    sp = p + (cen - p) * 0.12 + nrm * 0.03
                    a = self._ao(bvh, sp, nrm, tu, tv, dirs, holes)
                    for c in self.cutters:
                        if c['scorch'] > 0:
                            dd = self._sdf(c, p)
                            if dd < 3.0:
                                a *= 1.0 - min(0.93, 0.93 * c['scorch']) * math.exp(-max(dd, 0.0) / 0.85)
                    a = max(0.05, min(1.0, a))
                    cache[key] = a
                cols[4 * li:4 * li + 3] = a
                li += 1
        uv.data.foreach_set('uv', uvs)
        col.data.foreach_set('color', cols)
        me.color_attributes.active_color = col
        try: me.color_attributes.render_color_index = 0
        except Exception: pass
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(ob)
        self.obj = ob; self.tris = tris
        lo, hi = V.min(0), V.max(0)
        self.lo, self.hi = lo, hi
        self.size = [round(float(x), 2) for x in (hi - lo)]
        os.makedirs(out_dir, exist_ok=True)
        path = os.path.join(out_dir, self.name + '.glb')
        for o in bpy.context.scene.objects: o.select_set(False)
        ob.select_set(True); bpy.context.view_layer.objects.active = ob
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True,
                                  export_apply=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False,
                                  export_active_vertex_color_when_no_material=True, export_normals=True,
                                  export_texcoords=True, export_cameras=False, export_lights=False,
                                  export_animations=False, export_materials='EXPORT', export_image_format='NONE')
        self.path = path
        flag = '' if not budget or tris <= budget else '  **** OVER BUDGET %d ****' % budget
        print('%-16s tris=%5d size=%s cols=%d marks=%d  (%.1fs)%s' % (self.name, tris, self.size, len(self.cols), len(self.marks), time.time() - t0, flag))
        return path

    def _ao(self, bvh, p, n, tu, tv, dirs, holes):
        loc = 0.0; sky = 0.0; N = len(dirs)
        o = Vector(p)
        for d in dirs:
            w = tu * d[0] + tv * d[1] + n * d[2]
            h = bvh.ray_cast(o, Vector(w), 40.0)
            dist = h[3] if h[0] is not None else None
            if w[1] < -1e-4 and p[1] > -0.01:
                tg = p[1] / -w[1]
                if dist is None or tg < dist:
                    gx, gz = p[0] + w[0] * tg, p[2] + w[2] * tg
                    if not any(a <= gx <= c and b <= gz <= e for (a, b, c, e) in holes):
                        if tg < 3.0: loc += (1 - tg / 3.0)
                        sky += 0.6                      # ground bounce counts as mostly open
                        continue
            if dist is None: sky += 1.0
            elif dist < 3.0: loc += (1 - dist / 3.0)
        loc = max(0.0, 1.0 - loc / N); sky = sky / N
        return 0.16 + 0.84 * (loc ** 1.2) * (0.42 + 0.58 * sky ** 0.6)

    def manifest_entry(self, enterable, footprint=None):
        if footprint is None:
            footprint = [round(float(max(abs(self.lo[0]), abs(self.hi[0]))) + 0.3, 2), round(float(max(abs(self.lo[2]), abs(self.hi[2]))) + 0.3, 2)]
        e = {'tris': self.tris, 'size': self.size, 'enterable': bool(enterable), 'footprint': footprint,
             'colliders': self.cols, 'markers': self.marks}
        e.update(self.extra)
        return e


def _bb_hits_sphere(lo, hi, c):
    q = np.clip(c['c'], lo, hi)
    return np.linalg.norm(q - c['c']) < c['r']


def _hemi(n):
    out = []
    ga = math.pi * (3 - math.sqrt(5))
    for i in range(n):
        z = math.sqrt((i + 0.5) / n)        # cosine weighted
        r = math.sqrt(1 - z * z); a = i * ga
        out.append((r * math.cos(a), r * math.sin(a), z))
    return out


def _mat(name):
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name)
        c, r, mt = PREVIEW.get(name, ((0.5, 0.5, 0.5), 0.8, 0))
        m.diffuse_color = (*c, 1); m.roughness = r; m.metallic = mt
    return m


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


# ------------------------------------------------------------------ validation
def validate_glb(path, budget=None):
    with open(path, 'rb') as f:
        data = f.read()
    magic, ver, length = struct.unpack('<III', data[:12])
    clen, ctype = struct.unpack('<II', data[12:20])
    js = json.loads(data[20:20 + clen])
    errs = []
    if js.get('images') or js.get('textures'): errs.append('has textures')
    names = [m['name'] for m in js.get('materials', [])]
    for n in names:
        if n not in ALLOWED: errs.append('bad material ' + n)
    tris = 0; lo = [1e9] * 3; hi = [-1e9] * 3; prims = 0
    for m in js['meshes']:
        for pr in m['primitives']:
            prims += 1
            at = pr['attributes']
            for need in ('POSITION', 'NORMAL', 'TEXCOORD_0', 'COLOR_0'):
                if need not in at: errs.append('missing ' + need)
            tris += js['accessors'][pr['indices']]['count'] // 3
            acc = js['accessors'][at['POSITION']]
            lo = [min(a, b) for a, b in zip(lo, acc['min'])]; hi = [max(a, b) for a, b in zip(hi, acc['max'])]
    if prims != len(names): errs.append('prims %d != mats %d' % (prims, len(names)))
    if len(js.get('nodes', [])) != 1: errs.append('nodes %d' % len(js.get('nodes', [])))
    if budget and tris > budget: errs.append('tris %d > budget %d' % (tris, budget))
    return dict(tris=tris, lo=[round(x, 2) for x in lo], hi=[round(x, 2) for x in hi], mats=names, errors=errs,
                kb=len(data) // 1024)


# ------------------------------------------------------------------- preview
def _mul(nt, a, b):
    n = nt.nodes.new('ShaderNodeVectorMath'); n.operation = 'MULTIPLY'
    for k, x in enumerate((a, b)):
        if isinstance(x, tuple): n.inputs[k].default_value = x[:3]
        else: nt.links.new(x, n.inputs[k])
    return n.outputs[0]


def _mixc(nt, fac, c1, c2):
    n = nt.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'
    nt.links.new(fac, n.inputs[0])
    n.inputs[6].default_value = c1; n.inputs[7].default_value = c2
    return n.outputs[2]


def _render_mats():
    for m in bpy.data.materials:
        m.use_nodes = True
        nt = m.node_tree; nt.nodes.clear()
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        c, r, mt = PREVIEW.get(m.name, ((0.5, 0.5, 0.5), 0.8, 0))
        if m.name.startswith('emit'):
            e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*c, 1); e.inputs[1].default_value = 12
            nt.links.new(e.outputs[0], out.inputs[0]); continue
        b = nt.nodes.new('ShaderNodeBsdfPrincipled')
        at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Col'
        base = (*c, 1)
        uvn = nt.nodes.new('ShaderNodeUVMap')
        dk = (c[0] * 0.6, c[1] * 0.6, c[2] * 0.6, 1); lt = (min(1, c[0] * 1.15), min(1, c[1] * 1.15), min(1, c[2] * 1.15), 1)
        if m.name == 'brick':
            t = nt.nodes.new('ShaderNodeTexBrick'); t.inputs['Scale'].default_value = 1.0
            t.inputs['Color1'].default_value = (*c, 1); t.inputs['Color2'].default_value = (c[0] * 0.7, c[1] * 0.75, c[2] * 0.8, 1)
            t.inputs['Mortar'].default_value = (0.42, 0.40, 0.37, 1)
            t.inputs['Brick Width'].default_value = 0.24; t.inputs['Row Height'].default_value = 0.075
            t.inputs['Mortar Size'].default_value = 0.008
            nt.links.new(uvn.outputs[0], t.inputs[0]); base = t.outputs[0]
        elif m.name in ('corrugated', 'wood_planks', 'roof_shingle', 'tiles_floor'):
            t = nt.nodes.new('ShaderNodeTexWave'); t.wave_type = 'BANDS'
            t.bands_direction = 'X' if m.name != 'roof_shingle' else 'Y'
            t.inputs['Scale'].default_value = {'corrugated': 6.0, 'wood_planks': 2.2, 'roof_shingle': 1.6, 'tiles_floor': 1.0}[m.name]
            t.inputs['Distortion'].default_value = 0.0 if m.name != 'wood_planks' else 0.4
            nt.links.new(uvn.outputs[0], t.inputs[0]); base = _mixc(nt, t.outputs[0], dk, lt)
        elif m.name in TILING:
            t = nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 1.2; t.inputs['Detail'].default_value = 6
            nt.links.new(uvn.outputs[0], t.inputs[0]); base = _mixc(nt, t.outputs[0], dk, lt)
        nt.links.new(_mul(nt, base, at.outputs[0]), b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = mt
        nt.links.new(b.outputs[0], out.inputs[0])


def render_views(b, views, out_dir, samples=20, res=(960, 720)):
    """views: list of dicts {name, az, el, dist(optional), target(optional), clip_y(optional), ortho(optional)}"""
    os.makedirs(out_dir, exist_ok=True)
    scn = bpy.context.scene
    _render_mats()
    scn.render.engine = 'CYCLES'
    scn.cycles.device = 'CPU'; scn.cycles.samples = samples
    scn.cycles.use_denoising = True
    scn.cycles.max_bounces = 3
    scn.render.threads_mode = 'FIXED'; scn.render.threads = 3
    scn.render.resolution_x, scn.render.resolution_y = res
    scn.render.image_settings.file_format = 'PNG'
    try: scn.view_settings.view_transform = 'Standard'
    except Exception: pass
    w = bpy.data.worlds.new('w'); scn.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.62, 0.70, 0.82, 1); bg.inputs[1].default_value = 0.55
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 2.2; sun.angle = math.radians(4)
    so = bpy.data.objects.new('sun', sun); scn.collection.objects.link(so)
    so.rotation_euler = (math.radians(52), 0, math.radians(-35))
    # ground
    gm = bpy.data.meshes.new('ground')
    S = 150
    if b.ground_holes:
        x0, z0, x1, z1 = b.ground_holes[0]
        vs = [(-S, -S), (S, -S), (S, S), (-S, S), (x0, z0), (x1, z0), (x1, z1), (x0, z1)]
        fs = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    else:
        vs = [(-S, -S), (S, -S), (S, S), (-S, S)]; fs = [(0, 1, 2, 3)]
    gm.from_pydata([g2b((x, getattr(b, 'prev_ground', -0.01), z)) for x, z in vs], [], fs)
    gmat = bpy.data.materials.new('ground_prev'); gmat.diffuse_color = (0.12, 0.12, 0.115, 1); gmat.use_nodes = True
    gmat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.13, 0.13, 0.125, 1)
    gmat.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.7
    gm.materials.append(gmat)
    # fix ground normal up
    go = bpy.data.objects.new('ground', gm); scn.collection.objects.link(go)
    cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); scn.collection.objects.link(co); scn.camera = co
    lo, hi = b.lo, b.hi
    cen = (lo + hi) / 2; rad = float(np.linalg.norm(hi - lo)) / 2
    paths = []
    for v in views:
        ob = b.obj
        tmp = None
        if v.get('clip_y') is not None:
            me = b.obj.data.copy()
            bm = bmesh.new(); bm.from_mesh(me)
            cy = v['clip_y']
            dele = [f for f in bm.faces if f.calc_center_median().z > cy]
            bmesh.ops.delete(bm, geom=dele, context='FACES')
            bm.to_mesh(me); bm.free()
            tmp = bpy.data.objects.new('tmp', me); scn.collection.objects.link(tmp)
            b.obj.hide_render = True
        tgt = np.array(v.get('target', cen), float)
        r = v.get('rad', rad)
        az, el = math.radians(v.get('az', 35)), math.radians(v.get('el', 22))
        dirv = np.array((math.sin(az) * math.cos(el), math.sin(el), math.cos(az) * math.cos(el)))
        if v.get('ortho'):
            cam.type = 'ORTHO'; cam.ortho_scale = v.get('scale', r * 2.1); dist = r * 3 + 20
        else:
            cam.type = 'PERSP'; cam.lens = v.get('lens', 30)
            fov = 2 * math.atan(12.0 / cam.lens)   # vertical-ish
            dist = v.get('dist', r / math.tan(fov / 2) * 0.72)
        cam.clip_start = 0.05; cam.clip_end = 1000
        pos = tgt + dirv * dist
        co.location = g2b(pos)
        d = Vector(g2b(tgt)) - Vector(g2b(pos))
        co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        p = os.path.join(out_dir, '%s_%s.png' % (b.name, v['name']))
        scn.render.filepath = p
        bpy.ops.render.render(write_still=True)
        paths.append(p)
        if tmp is not None:
            me = tmp.data; bpy.data.objects.remove(tmp); bpy.data.meshes.remove(me); b.obj.hide_render = False
    return paths


def debug_plan(b, out_dir, ymax=2.6, px=40):
    """Top-down orthographic plot: mesh edges below ymax + colliders + markers."""
    from PIL import Image, ImageDraw
    lo, hi = b.lo, b.hi
    pad = 1.5
    x0, x1, z0, z1 = lo[0] - pad, hi[0] + pad, lo[2] - pad, hi[2] + pad
    px = min(px, int(1800 / max(x1 - x0, z1 - z0)))
    W, H = int((x1 - x0) * px), int((z1 - z0) * px)
    im = Image.new('RGB', (W, H), (250, 250, 250)); dr = ImageDraw.Draw(im, 'RGBA')
    T = lambda x, z: ((x - x0) * px, (z - z0) * px)
    for gx in range(int(math.floor(x0)), int(x1) + 1):
        dr.line([T(gx, z0), T(gx, z1)], fill=(225, 225, 235, 255) if gx % 5 else (190, 190, 210, 255))
    for gz in range(int(math.floor(z0)), int(z1) + 1):
        dr.line([T(x0, gz), T(x1, gz)], fill=(225, 225, 235, 255) if gz % 5 else (190, 190, 210, 255))
    dr.line([T(0, z0), T(0, z1)], fill=(120, 120, 200, 255)); dr.line([T(x0, 0), T(x1, 0)], fill=(120, 120, 200, 255))
    me = b.obj.data
    vs = [(v.co.x, v.co.z, -v.co.y) for v in me.vertices]
    for poly in me.polygons:
        pts = [vs[i] for i in poly.vertices]
        ys = [p[1] for p in pts]
        if max(ys) > ymax or max(ys) < 0.12 or min(ys) < -0.2: continue
        if abs(poly.normal.z) > 0.7 and max(ys) < 0.2: continue
        q = [T(p[0], p[2]) for p in pts]
        dr.polygon(q, fill=(90, 90, 90, 40), outline=(60, 60, 60, 110))
    for c in b.cols:
        cx, cy, cz = c['c']; hx, hy, hz = c['h']; yaw = c.get('yaw', 0)
        ylo, yhi = cy - hy, cy + hy
        if ylo >= 1.8: colr = (40, 90, 255); fill = (40, 90, 255, 25)
        elif yhi < 1.5: colr = (255, 140, 0); fill = (255, 140, 0, 70)
        else: colr = (230, 20, 20); fill = (230, 20, 20, 70)
        cs, sn = math.cos(yaw), math.sin(yaw)
        pts = []
        for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            lx, lz = sx * hx, sz * hz
            pts.append(T(cx + lx * cs + lz * sn, cz - lx * sn + lz * cs))
        dr.polygon(pts, fill=fill, outline=colr + (255,))
    mc = {'loot': (0, 160, 0), 'door': (200, 0, 200), 'spawn': (0, 170, 200), 'light': (230, 190, 0)}
    for m in b.marks:
        x, y, z = m['p']; cx, cz = T(x, z); colr = mc[m['type']]
        dr.ellipse([cx - 5, cz - 5, cx + 5, cz + 5], fill=colr + (255,), outline=(0, 0, 0, 255))
        if 'yaw' in m:
            dr.line([(cx, cz), (cx + math.sin(m['yaw']) * 18, cz + math.cos(m['yaw']) * 18)], fill=colr + (255,), width=2)
        dr.text((cx + 6, cz - 12), m.get('kind', m['type']), fill=(0, 0, 0, 255))
    dr.text((4, 4), '%s  red=full orange=low(<1.5m) blue=high(>=1.8m)  +Z(front) is DOWN, +X right' % b.name, fill=(0, 0, 0, 255))
    os.makedirs(out_dir, exist_ok=True)
    p = os.path.join(out_dir, b.name + '_plan.png'); im.save(p)
    return p


def sheet(paths, out):
    from PIL import Image
    ims = [Image.open(p).convert('RGB') for p in paths]
    h = 720
    ims = [im.resize((int(im.width * h / im.height), h)) for im in ims]
    W = sum(im.width for im in ims)
    sh = Image.new('RGB', (W, h), (255, 255, 255)); x = 0
    for im in ims:
        sh.paste(im, (x, 0)); x += im.width
    sh.save(out)
    return out

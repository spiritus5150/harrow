"""HARROW prop kit - road vehicles (lofted bodies with wheel arches, greenhouse, wheels)."""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from prop_lib import Prop, cbox, interp, lerp, smoothstep, run


# ------------------------------------------------------------------ wheels
def wheel(b, R, tw, x, z, side, n=12, flat=False, rim='metal_bare', hub=0.62, tyre=True, spokes=5, y=None,
          tread='rubber', cap='chrome'):
    """wheel with axis along x; x = outer face position, side = +1 / -1."""
    rr = R * hub
    cy = (R if tyre else rr) if y is None else y
    if flat:
        cy -= 0.07
    mk = b.mark()
    with b.xf(at=(x, cy, z), scale=(side, 1, 1)):
        at = (-tw, 0, 0)
        if tyre:
            b.lathe(tread, [(0, 0), (R - .035, 0), (R, .035), (R, tw - .035), (R - .035, tw), (rr, tw - .004)],
                    n=n, at=at, axis='x', smooth='auto', orient='right')
        else:
            b.lathe(rim, [(0, 0), (rr, 0.02), (rr, tw - .004)], n=n, at=at, axis='x', orient='right')
        b.lathe(rim, [(rr, tw - .004), (rr - .03, tw - .085)], n=n, at=at, axis='x', orient='right')
        b.lathe('metal_dark', [(rr - .03, tw - .085), (.07, tw - .07), (0, tw - .07)], n=n, at=at, axis='x', orient='right')
        for i in range(spokes):
            a = 2 * math.pi * i / spokes + 0.3
            c, s_ = math.cos(a), math.sin(a)
            b.beam(rim, (-.045, .05 * c, .05 * s_), (-.03, (rr - .02) * c, (rr - .02) * s_), .055, .03,
                   up=(-1, 0, 0), nobottom=True)
        b.cyl(cap, .06, .03, at=(-.065, 0, 0), axis='x', n=6, caps=(False, True))
    if flat:
        def squash(V):
            lowq = V[:, 1] < 0.03
            V[lowq, 0] += side * 0.035 * np.sign(V[lowq, 0] - (x - side * tw / 2)) * side
            V[:, 1] = np.maximum(V[:, 1], 0.0)
            return V
        b.warp(mk, squash)


# ------------------------------------------------------------------ car body loft
def car_body(b, P):
    L, W, R, tw, cl = P['L'], P['W'], P['R'], P['tw'], P['cl']
    zf = L / 2
    top, beltp = P['top'], P['belt']
    sa_f = P['foh']
    sa_r = sa_f + P['wb']
    Ra = R + P.get('archgap', 0.075)
    tumble = P.get('tumble', 0.17)
    bed = P.get('bed')
    nosecut = P.get('nose', (0.20, 0.5))
    tailcut = P.get('tail', (0.16, 0.45))
    wi = W / 2 - tw - 0.08

    def halfw(s):
        e = min(1, s / nosecut[1])
        f = min(1, (L - s) / tailcut[1])
        return W / 2 * (1 - nosecut[0] * (1 - e) ** 2.2 - tailcut[0] * (1 - f) ** 2.2
                        - 0.015 * abs(s / L - 0.45) * 2)

    def clr(s):
        return cl + P.get('noselift', 0.10) * (1 - smoothstep(0, sa_f - Ra, s)) \
            + P.get('taillift', 0.12) * smoothstep(sa_r + Ra, L, s)

    def arch(s):
        for sa in (sa_f, sa_r):
            d = abs(s - sa)
            if d < Ra:
                return R + math.sqrt(Ra * Ra - d * d)
        return None

    def ring(s, seam=False):
        w, c, t = halfw(s), clr(s), interp(top, s)
        bl = min(interp(beltp, s), t - 0.03)
        g = smoothstep(0.03, 0.30, t - interp(beltp, s))
        ya = arch(s)
        if ya is not None and ya < c + 0.03:
            ya = None
        y4 = c + P.get('sill', 0.20)
        lip = 0.0
        if ya is None:
            p2 = (w - 0.09, c)
            p3 = (w - 0.025, c + 0.035)
        else:
            lip = 0.014 * smoothstep(c + 0.03, c + 0.25, ya)
            p2 = (min(wi, w - 0.10), ya - 0.012)
            p3 = (w - 0.006 + lip, ya)
            y4 = max(y4, ya + 0.04)
        p4 = (w - 0.004 + lip, y4)
        ysh = max(P['ysh'] if 'ysh' in P else lerp(c + P.get('sill', 0.20), bl, 0.72), y4 + 0.04)
        bl = max(bl, ysh + 0.03)
        t = max(t, bl + 0.03)
        ins = 0.007 if seam else 0.0
        pts = [(0, c), (min(wi, w - 0.11) * 0.98, c), p2, (p3[0] - ins, p3[1]), (p4[0] - ins, p4[1]),
               (w - ins, ysh), (w - 0.022 - ins, bl)]
        wr = w - tumble
        if bed and bed[0] <= s <= bed[1]:
            pts += [(w - 0.03, t), (w - 0.10, t), (w - 0.10, bed[2]), (0, bed[2])]
        else:
            cr = lerp(0.018, 0.03, g) * P.get('crown', 1)
            x8 = lerp(w - 0.15, wr - 0.075, g)
            pts += [(lerp(w - 0.07, wr, g), t - lerp(0.022, 0.05, g)), (x8, t - lerp(0.006, 0.012, g)),
                    (x8 * 0.5, t + cr * 0.75), (0, t + cr)]
        return pts

    # stations
    st = {}
    def put(s, seam=False):
        st[round(min(max(s, 0), L), 4)] = seam
    for s in [0, 0.04, 0.12, 0.25, 0.4, L - 0.4, L - 0.25, L - 0.12, L - 0.04, L]:
        put(s)
    for s, _ in top:
        put(s)
    for sa in (sa_f, sa_r):
        c0 = cl + 0.03
        th0 = math.asin(max(-1, min(1, (c0 - R) / Ra)))
        na = P.get('narch', 7)
        for i in range(na):
            th = th0 + (math.pi - 2 * th0) * i / (na - 1)
            put(sa - Ra * math.cos(th))
        put(sa - Ra * math.cos(th0) - 0.03)
        put(sa + Ra * math.cos(th0) + 0.03)
    for a, c in P['sideglass'] + P['topglass']:
        put(a), put(c)
    if bed:
        put(bed[0] - 0.012), put(bed[0]), put(bed[1]), put(bed[1] + 0.012)
    for s in P.get('extra', []):
        put(s)
    keys = sorted(st)
    S = [keys[0]]
    for s in keys[1:]:
        if s - S[-1] > 0.022:
            S.append(s)
        elif s in (L,):
            S[-1] = s
    fill = P.get('fill', 0.62)
    S2 = [S[0]]
    for s in S[1:]:
        gap = s - S2[-1]
        k = int(gap // fill)
        for i in range(k):
            S2.append(S2[-1] + gap / (k + 1))
        S2.append(s)
    seams = P.get('seams', [])
    S3 = []
    for s in S2:
        S3.append((s, False))
    for sm in seams:
        S3 = [q for q in S3 if abs(q[0] - sm) > 0.035]
        S3 += [(sm - 0.014, False), (sm, True), (sm + 0.014, False)]
    S3.sort()

    rings = [ring(s, sm) for s, sm in S3]
    print('  stations', len(S3))
    nr = 11
    V, shade = [], []
    bulges = P.get('bulge', (0.10, 0.07))

    def zb(s, x):
        w = halfw(s)
        k = max(0.0, 1 - (x / w) ** 2)
        return zf - s + bulges[0] * k * (1 - smoothstep(0, 0.5, s)) - bulges[1] * k * smoothstep(L - 0.5, L, s)
    for (s, sm), rg in zip(S3, rings):
        for i, (x, y) in enumerate(rg):
            V.append((x, y, zb(s, x)))
            shade.append(0.3 if sm and 3 <= i <= 6 else 1.0)
        for i in range(nr - 2, 0, -1):
            V.append((-rg[i][0], rg[i][1], zb(s, rg[i][0])))
            shade.append(0.3 if sm and 3 <= i <= 6 else 1.0)
    m = 2 * nr - 2
    paint = P.get('paint', 'car_paint')
    rocker = P.get('rocker', paint)
    noglass = P.get('noglass', False)

    def inr(s0, s1, rngs):
        return any(a - 1e-3 <= s0 and s1 <= c + 1e-3 for a, c in rngs)

    F, fm = [], []
    for k in range(len(S3) - 1):
        s0, s1 = S3[k][0], S3[k + 1][0]
        inbed = bed and bed[0] - 1e-3 <= s0 and s1 <= bed[1] + 1e-3
        for j in range(m):
            band = j if j < nr - 1 else m - 1 - j
            a, c = k * m + j, k * m + (j + 1) % m
            mat = paint
            if band <= 2:
                mat = 'plastic_dark'
            elif band == 3:
                mat = rocker
            elif band == 5 and (k == 0 or (k == 1 and P.get('lightwrap', True))):
                mat = P.get('headlamp', 'chrome')
            elif band == 5 and k >= len(S3) - 3:
                mat = 'paint_red' if paint == 'car_paint' else paint
            elif band == P.get('glassband', 6) and inr(s0, s1, P['sideglass']):
                mat = 'glass'
            elif band >= 8 and inr(s0, s1, P['topglass']):
                mat = 'glass'
            elif band >= 8 and inbed:
                mat = 'plastic_dark'
            if mat == 'glass' and noglass:
                continue
            F.append((a, a + m, c + m, c))
            fm.append(mat)
    b.add(paint, V, F, smooth='auto', orient=True, shade=shade, fmat=fm)

    # end caps
    cols = [-1, -0.72, -0.5, 0, 0.5, 0.72, 1]
    for end in (0, 1):
        rg = rings[0] if end == 0 else rings[-1]
        zz = zf if end == 0 else zf - L
        sgn = 1 if end == 0 else -1
        bulge = bulges[end]
        send = 0 if end == 0 else L
        rows = [rg[i] for i in range(2, 9)]
        crown = rg[10][1] - rg[8][1]
        G = []
        for ri, (x, y) in enumerate(rows):
            row = []
            for t in cols:
                yy = y + (crown * (1 - t * t) if ri == len(rows) - 1 else 0)
                row.append((t * x, yy, zb(send, t * x)))
            G.append(row)
        Vc = [p for row in G for p in row]
        nc = len(cols)
        Fc, fc = [], []
        lowm = P.get('capdark', 'plastic_dark')
        for ri in range(len(rows) - 1):
            for ci in range(nc - 1):
                outer = ci in (0, nc - 2)
                centre = ci in (2, 3)
                mat = paint
                cm = P['capmat'](end, ri, ci) if 'capmat' in P else None
                if cm:
                    mat = cm
                elif ri == 0:
                    mat = lowm
                elif ri == 1 and not outer:
                    mat = lowm if (end == 0 or centre) else paint
                elif end == 0 and ri in (2, 3):
                    mat = P.get('headlamp', 'chrome') if outer else P.get('grille', 'plastic_dark')
                elif end == 1 and ri == 3 and outer:
                    mat = 'paint_red' if paint == 'car_paint' else paint
                elif end == 1 and ri == 4 and P.get('rearcapglass') and not outer:
                    mat = 'glass'
                if mat == 'glass' and noglass:
                    continue
                a = ri * nc + ci
                f = (a, a + 1, a + nc + 1, a + nc)
                Fc.append(f if end == 0 else tuple(reversed(f)))
                fc.append(mat)
        b.add(paint, Vc, Fc, smooth='auto', orient=False, fmat=fc)
        # small lit elements + plate
        if P.get('lamps', True):
            ylo, yhi = rows[2][1], rows[4][1]
            if end == 1:
                ylo = rows[3][1]
            ylo, yhi = P.get('lampy', ((ylo, yhi), (ylo, yhi)))[end]
            xm = rows[3][0] * 0.86
            zc = zb(send, xm)
            for sx in (-1, 1):
                b.box('emit_white' if end == 0 else 'emit_red', (0.10, (yhi - ylo) * 0.45, 0.02),
                      at=(sx * xm, (ylo + yhi) / 2, zc + sgn * 0.004), anchor='c', rot=(0, sgn * sx * 22, 0))
            py = rows[1][1] + 0.07 if end == 0 else (rows[2][1] + rows[3][1]) / 2
            b.box('paint_white', (0.50, 0.11, 0.012), at=(0, py, zb(send, 0) + sgn * 0.004), anchor='c')
    return dict(S=S3, halfw=halfw, top=lambda s: interp(top, s), belt=lambda s: interp(beltp, s), clr=clr,
                sa=(sa_f, sa_r), zf=zf)


def car_details(b, P, info):
    L, W, R, tw = P['L'], P['W'], P['R'], P['tw']
    zf = info['zf']
    sg = P['sideglass']
    s_cowl = P['topglass'][0][0]
    paint = P.get('paint', 'car_paint')
    wreck = P.get('wreck', False)
    # mirrors
    if P.get('mirrors', True):
        s = s_cowl + 0.22
        y = info['belt'](s) + 0.07
        for sx in (-1, 1):
            if wreck and sx > 0:
                continue
            x = sx * (info['halfw'](s) + 0.075)
            b.box(paint, (0.17, 0.11, 0.09), at=(x, y, zf - s), anchor='c', bev=0.025, rot=(0, sx * -12, 0))
            b.box('plastic_dark', (0.1, 0.03, 0.05), at=(x - sx * 0.09, y - 0.045, zf - s), anchor='c')
    # door handles
    for s in P.get('handles', []):
        y = lerp(info['clr'](s) + 0.2, info['belt'](s), 0.72) + 0.035
        for sx in (-1, 1):
            b.box(P.get('handle_mat', 'chrome'), (0.025, 0.03, 0.16), at=(sx * (info['halfw'](s) + 0.004), y, zf - s),
                  anchor='c')
    # interior
    a, c = P['topglass'][0][0], P['topglass'][-1][1]
    cab_end = P.get('cab_end', c)
    wI = W / 2 - 0.09
    yb = info['belt']((a + cab_end) / 2) - 0.06
    imat = 'metal_rust' if wreck else 'plastic_dark'
    b.box(imat, (wI * 2, 0.03, cab_end - a - 0.1), at=(0, yb, zf - (a + cab_end) / 2), anchor='c')
    if not wreck:
        # cabin liner: inward-facing dark shell so nothing is see-through behind the (single-sided) body and glass
        z0, z1 = zf - cab_end + 0.04, zf - a - 0.12
        sr0, sr1 = P['topglass'][0][1] + 0.08, min(P['topglass'][-1][0], cab_end) - 0.08   # roof span, inside the glass
        if sr1 < sr0 + 0.3:      # no rear screen (van): vertical bulkhead
            sr1 = cab_end - 0.08
        yt = min(info['top'](s) for s in (sr0, (sr0 + sr1) / 2, sr1)) - 0.06
        wb, wt = wI, W / 2 - 0.24
        zt0, zt1 = zf - sr1, zf - sr0
        LV = [(-wb, yb, z0), (wb, yb, z0), (wb, yb, z1), (-wb, yb, z1),
              (-wt, yt, zt0), (wt, yt, zt0), (wt, yt, zt1), (-wt, yt, zt1)]
        b.add('plastic_dark', LV, [(4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (1, 2, 6, 5), (3, 0, 4, 7)],
              orient=False, smooth=False)
    seat_s = [P['topglass'][0][1] + 0.55]
    if P.get('rearseat', True):
        seat_s.append(P['topglass'][0][1] + 1.45)
    for i, s in enumerate(seat_s):
        if s > cab_end - 0.2:
            continue
        for sx in (-1, 1):
            b.box(imat, (0.48, 0.24, 0.12), at=(sx * 0.37, yb, zf - s), taper=(.85, .7), rot=(-10, 0, 0), nobottom=True)
            b.box(imat, (0.22, 0.13, 0.09), at=(sx * 0.37, yb + 0.25, zf - s - 0.045), taper=(.8, .8), rot=(-10, 0, 0), nobottom=True)
    b.box(imat, (wI * 1.9, 0.08, 0.3), at=(0, yb, zf - a - 0.28), nobottom=True)       # dashboard
    if not wreck:
        b.cyl('plastic_dark', 0.17, 0.03, at=(0.37, yb + 0.12, zf - a - 0.5), axis='z', n=8, rot=(25, 0, 0))
        # wipers
        y0 = info['top'](a) + 0.012
        for sx in (-0.05, 0.55):
            b.beam('plastic_dark', (sx - 0.5, y0 + 0.01, zf - a - 0.03), (sx, y0 + 0.035, zf - a - 0.07), 0.025, 0.012)
    # exhaust
    b.cyl('metal_rust' if wreck else 'chrome', 0.035, 0.18, at=(-W / 2 + 0.45, info['clr'](L) - 0.02, zf - L + 0.02),
          axis='z', n=6)


def car_wheels(b, P, info, flat=()):
    L, W, R, tw = P['L'], P['W'], P['R'], P['tw']
    zf = info['zf']
    i = 0
    for sa in info['sa']:
        for sx in (1, -1):
            wheel(b, R, tw, sx * (W / 2 - 0.035), zf - sa, sx, flat=(i in flat), n=P.get('wn', 12),
                  rim=P.get('rim', 'metal_bare'), tyre=P.get('tyres', True), cap=P.get('hubcap', 'chrome'))
            i += 1


def car_colliders(P):
    L, W = P['L'], P['W']
    a, c = P['topglass'][0][0], P.get('cab_end', P['topglass'][-1][1])
    H = max(y for _, y in P['top'])
    yb = interp(P['belt'], (a + c) / 2)
    return [cbox(-W / 2, W / 2, 0.15, yb, -L / 2, L / 2),
            cbox(-W / 2 + 0.12, W / 2 - 0.12, yb, H, L / 2 - c, L / 2 - a - 0.3)]


SEDAN = dict(L=4.70, W=1.82, R=0.325, tw=0.215, cl=0.16, foh=0.92, wb=2.76,
             top=[(0, .66), (.08, .70), (.5, .79), (1.52, .96), (2.28, 1.395), (2.9, 1.45), (3.52, 1.40), (4.12, 1.08),
                  (4.58, 1.05), (4.70, .99)],
             belt=[(0, .90), (1.52, .915), (4.12, 1.0), (4.7, 1.0)],
             sideglass=[(1.52, 2.76), (2.86, 3.68)], topglass=[(1.52, 2.28), (3.52, 4.12)],
             seams=[1.45, 2.81, 3.74], handles=[2.66, 3.60])
HATCH = dict(L=4.05, W=1.76, R=0.31, tw=0.20, cl=0.15, foh=0.84, wb=2.55, wn=10, narch=6,
             top=[(0, .68), (.08, .73), (.45, .83), (1.34, .99), (2.04, 1.43), (2.65, 1.48), (3.42, 1.45), (3.86, 1.04),
                  (4.05, .94)],
             belt=[(0, .92), (1.34, .93), (3.86, 1.02), (4.05, 1.0)],
             sideglass=[(1.34, 2.50), (2.60, 3.30), (3.38, 3.66)], topglass=[(1.34, 2.04), (3.42, 3.86)],
             seams=[1.28, 2.55], handles=[2.42, 3.22], tail=(0.14, 0.4))
SUV = dict(L=4.78, W=1.93, R=0.375, tw=0.245, cl=0.22, foh=0.93, wb=2.82, tumble=0.14,
           top=[(0, .86), (.08, .93), (.5, 1.03), (1.50, 1.14), (2.16, 1.655), (2.9, 1.72), (4.22, 1.69), (4.66, 1.16),
                (4.78, 1.06)],
           belt=[(0, 1.06), (1.5, 1.08), (4.66, 1.16), (4.78, 1.14)],
           sideglass=[(1.50, 2.72), (2.82, 3.64), (3.74, 4.30)], topglass=[(1.50, 2.16), (4.22, 4.66)],
           seams=[1.43, 2.77, 3.69], handles=[2.62, 3.54], rocker='plastic_dark', sill=0.26, handle_mat='plastic_dark',
           tail=(0.12, 0.4))
PICKUP = dict(L=5.45, W=1.96, R=0.40, tw=0.265, cl=0.26, foh=0.96, wb=3.35, tumble=0.12,
              top=[(0, .98), (.08, 1.05), (.5, 1.13), (1.56, 1.22), (2.14, 1.77), (2.6, 1.81), (3.28, 1.78),
                   (3.42, 1.27), (3.47, 1.25), (5.45, 1.25)],
              belt=[(0, 1.16), (1.56, 1.18), (3.42, 1.22), (5.45, 1.22)],
              sideglass=[(1.56, 2.62), (2.72, 3.22)], topglass=[(1.56, 2.14), (3.28, 3.42)],
              seams=[1.49, 2.67, 3.44], handles=[2.54, 3.14], bed=(3.50, 5.38, 0.72), cab_end=3.36,
              sill=0.28, tail=(0.06, 0.3), nose=(0.14, 0.45), bulge=(0.07, 0.02), taillift=0.06, rocker='plastic_dark',
              handle_mat='plastic_dark')
VAN = dict(L=5.35, W=2.02, R=0.35, tw=0.225, cl=0.19, foh=0.98, wb=3.40, tumble=0.09,
           top=[(0, .86), (.06, .97), (.34, 1.10), (.78, 1.22), (1.46, 2.19), (1.95, 2.30), (5.12, 2.30), (5.29, 2.22),
                (5.35, 1.9)],
           belt=[(0, 1.18), (.78, 1.20), (5.35, 1.26)],
           sideglass=[(.78, 2.06)], topglass=[(.78, 1.46)], seams=[.72, 2.12, 3.42], handles=[1.98, 3.34],
           rearseat=False, cab_end=2.1, tail=(0.05, 0.25), bulge=(0.08, 0.015), rearcapglass=True, taillift=0.05,
           paint='car_paint', handle_mat='plastic_dark', rocker='plastic_dark', sill=0.22, crown=0.8, extra=[5.2])


def build_car(name, budget, P, flat=(), dent=None, extras=None):
    b = Prop(name, budget)
    info = car_body(b, P)
    if dent:
        b.warp(0, dent)
    car_details(b, P, info)
    car_wheels(b, P, info, flat=flat)
    if extras:
        extras(b, info)
    b.finish(colliders=car_colliders(P), cover='low' if max(y for _, y in P['top']) < 1.6 else 'high')
    return b


def dent_at(c, r, d):
    c, d = np.array(c, float), np.array(d, float)

    def fn(V):
        w = np.exp(-((np.linalg.norm(V - c, axis=1) / r) ** 2))
        return V + w[:, None] * d
    return fn


def car_sedan():
    build_car('car_sedan', 3500, SEDAN, flat=(1,), dent=dent_at((-0.9, 0.7, -1.9), 0.45, (0.09, -0.02, 0.05)))


def car_hatch():
    build_car('car_hatch', 3000, HATCH, flat=(2,))


def car_suv():
    def ex(b, info):
        for sx in (-1, 1):   # roof rails
            b.beam('plastic_dark', (sx * 0.66, 1.735, 0.05), (sx * 0.66, 1.72, -1.75), 0.04, 0.035, bev=0.01)
            for z in (0.0, -1.7):
                b.box('plastic_dark', (0.04, 0.04, 0.08), at=(sx * 0.66, 1.70, z))
    build_car('car_suv', 3500, SUV, flat=(), extras=ex, dent=dent_at((0.95, 0.9, 2.0), 0.4, (-0.07, -0.02, -0.04)))


def car_pickup():
    def ex(b, info):
        zf = info['zf']
        # bed clutter: toolbox + spare
        b.box('metal_plate', (1.5, 0.35, 0.45), at=(0, 0.72, zf - 3.82), bev=0.02)
        b.cyl('rubber', 0.36, 0.22, at=(0.25, 0.72, zf - 4.7), n=12, bev=0.04)
        # tow bar / rear bumper step
        b.box('chrome', (1.7, 0.14, 0.14), at=(0, 0.47, zf - 5.45 - 0.03), bev=0.03)
        b.box('chrome', (1.75, 0.14, 0.12), at=(0, 0.5, zf + 0.02), bev=0.03)
    build_car('car_pickup', 3500, PICKUP, flat=(3,), extras=ex)


def van():
    def ex(b, info):
        zf = info['zf']
        # roof rack with ladder
        for z in (zf - 2.3, zf - 3.4, zf - 4.6):
            b.beam('metal_dark', (-0.8, 2.40, z), (0.8, 2.40, z), 0.04)
            for sx in (-1, 1):
                b.box('metal_dark', (0.04, 0.09, 0.04), at=(sx * 0.78, 2.31, z))
        for sx in (-0.3, 0.1):
            b.beam('metal_bare', (sx, 2.44, zf - 2.2), (sx, 2.44, zf - 4.9), 0.05, 0.03)
        for i in range(6):
            z = zf - 2.4 - i * 0.45
            b.beam('metal_bare', (-0.3, 2.44, z), (0.1, 2.44, z), 0.03)
        # rear door split seam + handles
        b.box('plastic_dark', (0.02, 1.35, 0.01), at=(0, 0.55, zf - 5.35 - 0.012))
        b.box('plastic_dark', (0.12, 0.04, 0.03), at=(0.1, 1.05, zf - 5.35 - 0.02))
    build_car('van', 3500, VAN, flat=(0,), extras=ex)


BUILD = dict(car_sedan=car_sedan, car_hatch=car_hatch, car_suv=car_suv, car_pickup=car_pickup, van=van)

if __name__ == '__main__':
    run(BUILD)

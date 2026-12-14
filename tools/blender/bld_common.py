"""Shared registry + small helpers for the HARROW building generators."""
import math
from bld_lib import *

PI = math.pi
REG = {}


def model(name, budget, enterable, views=None, footprint=None):
    def deco(fn):
        REG[name] = dict(fn=fn, budget=budget, enterable=enterable, views=views, footprint=footprint)
        return fn
    return deco


W = lambda at, w=1.4, h=1.4, sill=1.0, **kw: dict(kind='window', at=at, w=w, h=h, sill=sill, **kw)
D = lambda at, w=1.6, h=2.3, **kw: dict(kind='door', at=at, w=w, h=h, **kw)
G = lambda at, w, h, sill=0.0, **kw: dict(kind='gap', at=at, w=w, h=h, sill=sill, **kw)


def floor_slab(b, x0, x1, z0, z1, mat='wood_planks', y=FLOOR, maxe=1.8):
    b.box(mat, (x0, -0.06, z0), (x1, y, z1), maxe=maxe, hide=('-y',), mats={'+x': 'concrete', '-x': 'concrete', '+z': 'concrete', '-z': 'concrete'}, cut=False)




def band(b, x0, x1, z0, z1, y0, y1, mat='concrete', proud=0.035, gaps=None, maxe=4.0, sides='fblr'):
    """String course / plinth band around a rectangle, optional gaps per side {'f': [(a, b)], ...}."""
    gaps = gaps or {}
    def runs(a, c, gs):
        out = []; cur = a
        for (ga, gb) in sorted(gs):
            if ga > cur: out.append((cur, min(ga, c)))
            cur = max(cur, gb)
        if cur < c: out.append((cur, c))
        return out
    for s in sides:
        if s in 'fb':
            for (a, c) in runs(x0 - proud, x1 + proud, gaps.get(s, [])):
                if s == 'f': b.box(mat, (a, y0, z1 - 0.01), (c, y1, z1 + proud), hide=('-z', '-y') if y0 <= 0.01 else ('-z',), maxe=maxe)
                else: b.box(mat, (a, y0, z0 - proud), (c, y1, z0 + 0.01), hide=('+z', '-y') if y0 <= 0.01 else ('+z',), maxe=maxe)
        else:
            for (a, c) in runs(z0, z1, gaps.get(s, [])):
                if s == 'l': b.box(mat, (x0 - proud, y0, a), (x0 + 0.01, y1, c), hide=('+x', '-y') if y0 <= 0.01 else ('+x',), maxe=maxe)
                else: b.box(mat, (x1 - 0.01, y0, a), (x1 + proud, y1, c), hide=('-x', '-y') if y0 <= 0.01 else ('-x',), maxe=maxe)

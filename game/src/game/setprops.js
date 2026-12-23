// SET PROPS — the big things the story campaign stages its scenes around, all made in code: the ironclad, the guns on the
// common, the fallen cylinder and the pit the Martians worked, barricades and the cordon, the camp, the lighthouse and the
// boats, the cellar, the harvest frame in the pens, and the painted and chalked things (banners, notices, the wall of names).
// Rules every builder here keeps (measured in test/setprops.js, listed in PROP_INFO at the bottom):
//  - returns { group, update(dt, t), dispose(), colliders: [{ c: [x, y, z], h: [hx, hy, hz], yaw }] in the prop's own space, ... }.
//    Forward is +Z for everything that has a front (bow, muzzle, lamp). Nothing is added to a scene here: the caller adds `group`.
//  - geometry is built once per kind (or per kind|size|seed, counted, for the ones that take a size) and shared; materials are
//    shared; dispose() frees only what the instance owns (canvas textures, a tinted clone, instance buffers). disposeSetprops()
//    drops the caches themselves when a mission is torn down.
//  - closed solids, wound outward, drawn single-sided (cloth is the one deliberate DoubleSide); flat-shaded, vertex-coloured,
//    weathered in the vertex colours. No point lights are made here: props expose `lights` (local position, colour, level)
//    and `emitters` (local position, kind, on) so the director can spend the fx light pool and particle budget as it sees fit.
//  - update() allocates nothing. Everything is deterministic: seeded generators only, never Math.random.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Mats } from '../core/assets.js';
import { tube } from './tripodmodel.js';
import { makeLightCone } from './fx.js';

const TAU = Math.PI * 2, HP = Math.PI / 2;
const rnd = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), sstep = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const _c = new THREE.Color(), _c2 = new THREE.Color(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _e = new THREE.Euler(), ONE = new THREE.Vector3(1, 1, 1), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0);

// ---- geometry kit. Everything ends as non-indexed position/normal/color/uv so any two parts merge.
// pt: one flat colour per triangle, varied by the seeded generator (v), darker underneath (lo) as cheap occlusion; fn(c, x, y, z, ny)
// sees each triangle's centre for weathering (soot, rust, waterline). UVs are box-projected in metres for the tiling alien hull.
function pt(g, hex, r, v = 0.18, fn = null, lo = 0.52) {
  if (g.index) g = g.toNonIndexed(); g.computeVertexNormals(); const P = g.attributes.position, N = g.attributes.normal, n = P.count, col = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i += 3) { const x = (P.getX(i) + P.getX(i + 1) + P.getX(i + 2)) / 3, y = (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3, z = (P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2)) / 3, nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
    _c.set(hex).multiplyScalar((lo + (1 - lo) * (ny * 0.5 + 0.5)) * (1 - v / 2 + r() * v)); if (fn) fn(_c, x, y, z, ny);
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    for (let k = i; k < i + 3; k++) { col[k * 3] = _c.r; col[k * 3 + 1] = _c.g; col[k * 3 + 2] = _c.b; if (ay >= ax && ay >= az) { uv[k * 2] = P.getX(k); uv[k * 2 + 1] = P.getZ(k); } else if (ax >= az) { uv[k * 2] = P.getZ(k); uv[k * 2 + 1] = P.getY(k); } else { uv[k * 2] = P.getX(k); uv[k * 2 + 1] = P.getY(k); } } }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv' && k !== 'color') g.deleteAttribute(k); return g;
}
const xf = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => { _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _w.set(sx, sy, sz)); g.applyMatrix4(_m); return g; };
const box = (r, col, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0, v, fn) => pt(xf(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz), col, r, v, fn);
const cyl = (r, col, rt, rb, h, seg, x, y, z, rx = 0, ry = 0, rz = 0, v, fn) => pt(xf(new THREE.CylinderGeometry(rt, rb, h, seg, 1), x, y, z, rx, ry, rz), col, r, v, fn);
function jit(g, r, amt) { g = g.index ? g.toNonIndexed() : g; const P = g.attributes.position, seen = new Map(); for (let i = 0; i < P.count; i++) { const k = Math.round(P.getX(i) * 40) + '_' + Math.round(P.getY(i) * 40) + '_' + Math.round(P.getZ(i) * 40); let d = seen.get(k); if (!d) { d = [(r() - 0.5) * amt, (r() - 0.5) * amt * 0.6, (r() - 0.5) * amt]; seen.set(k, d); } P.setXYZ(i, P.getX(i) + d[0], P.getY(i) + d[1], P.getZ(i) + d[2]); } return g; }
const blob = (r, col, rad, x, y, z, sx = 1, sy = 1, sz = 1, det = 1, amt = 0.3, v = 0.3, fn, ry = 0) => pt(xf(jit(new THREE.IcosahedronGeometry(rad, det), r, rad * amt), x, y, z, 0, ry, 0, sx, sy, sz), col, r, v, fn);
const tub = (r, col, pts, rad, sides = 5, segs = 8, v, fn, flat = 1) => pt(tube(pts, rad, sides, segs, flat), col, r, v, fn);
const tor = (r, col, R, t, x, y, z, rx = 0, ry = 0, rz = 0, seg = 14, ts = 5, arc = TAU, v) => pt(xf(new THREE.TorusGeometry(R, t, ts, seg, arc), x, y, z, rx, ry, rz), col, r, v);
// a solid of revolution from a profile of [radius, y]: walk it bottom-centre, out, up, and back in to the top and every face looks outward
// (walk back down the inside and you have a shell with thickness: the bell, the vats)
function lathe(pr, seg = 16, a0 = 0, a1 = TAU) { const p = []; for (let i = 0; i < pr.length - 1; i++) { const r0 = pr[i][0], y0 = pr[i][1], r1 = pr[i + 1][0], y1 = pr[i + 1][1]; for (let j = 0; j < seg; j++) { const A = a0 + (a1 - a0) * j / seg, B = a0 + (a1 - a0) * (j + 1) / seg, ca = Math.cos(A), sa = Math.sin(A), cb = Math.cos(B), sb = Math.sin(B);
  if (r0 > 1e-5) p.push(r0 * ca, y0, r0 * sa, r1 * ca, y1, r1 * sa, r0 * cb, y0, r0 * sb); if (r1 > 1e-5) p.push(r0 * cb, y0, r0 * sb, r1 * ca, y1, r1 * sa, r1 * cb, y1, r1 * sb); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g; }
const lat = (r, col, pr, seg, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, v, fn, a0, a1) => pt(xf(lathe(pr, seg, a0, a1), x, y, z, rx, ry, rz), col, r, v, fn);
// a skin through cross-sections (each the same number of [x, y, z], listed port side down round the keel and up to starboard, sections running +Z)
function loft(secs, capTop = true) { const p = [], S = secs.length, K = secs[0].length, put = (a, b, c) => p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  for (let s = 0; s < S - 1; s++) { for (let k = 0; k < K - 1; k++) { const a = secs[s][k], b = secs[s][k + 1], c = secs[s + 1][k], d = secs[s + 1][k + 1]; put(a, b, c); put(b, d, c); } if (capTop) { const a = secs[s][0], b = secs[s][K - 1], c = secs[s + 1][0], d = secs[s + 1][K - 1]; put(a, c, b); put(b, c, d); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g; }
// a flat panel with thickness from a 2D outline (and holes), standing in the XY plane, centred on z
function slab(outline, holes, th) { const s = new THREE.Shape(outline.map((p) => new THREE.Vector2(p[0], p[1]))); for (const h of holes || []) s.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p[0], p[1])))); const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, steps: 1 }); g.translate(0, 0, -th / 2); return g; }
function bake(parts) { const out = {}; for (const k in parts) if (parts[k].length) { const g = out[k] = mergeGeometries(parts[k]); g.computeBoundingSphere(); g.computeBoundingBox(); for (const q of parts[k]) q.dispose(); } return out; }
const col = (x, y, z, hx, hy, hz, yaw = 0) => ({ c: [x, y, z], h: [hx, hy, hz], yaw });

// ---- caches. `keep` kinds live until disposeSetprops(); sized/seeded kinds are counted and freed with their last user.
const GEO = new Map(), M = {}, EMPTY = new THREE.BufferGeometry(); let flareTex = null;
function geo(key, make, keep = true) { let e = GEO.get(key); if (!e) GEO.set(key, e = { g: make(), n: 0, keep }); e.n++; return e.g; }
function drop(key) { const e = GEO.get(key); if (!e || --e.n > 0 || e.keep) return; for (const k in e.g) if (e.g[k] && e.g[k].isBufferGeometry) e.g[k].dispose(); GEO.delete(key); }
function mats() {
  if (M.body) return M;
  M.body = new THREE.MeshStandardMaterial({ name: 'sp_body', vertexColors: true, flatShading: true, roughness: 0.93, metalness: 0 });
  M.metal = new THREE.MeshStandardMaterial({ name: 'sp_metal', vertexColors: true, flatShading: true, roughness: 0.5, metalness: 0.72 });
  M.alien = Mats.alien_hull || new THREE.MeshStandardMaterial({ name: 'sp_alien', color: 0x2b3138, vertexColors: true, roughness: 0.6, metalness: 0.8 }); M.alienOwn = M.alien !== Mats.alien_hull; // the Tripods' own plate, so what they build looks like them
  M.scorch = new THREE.MeshStandardMaterial({ name: 'sp_scorch', color: 0x9a9c9c, vertexColors: true, roughness: 0.84, metalness: 0.2, envMapIntensity: 0.14, emissive: 0x100905 }); // the fallen cylinder's shell only: the Tripods' plate under a night sky read red-purple; this is burnt grey-black iron with a little of its own heat left in it
  M.glow = new THREE.MeshBasicMaterial({ name: 'sp_glow', vertexColors: true });
  M.cloth = new THREE.MeshLambertMaterial({ name: 'sp_cloth', vertexColors: true, side: THREE.DoubleSide });
  return M;
}
export function disposeSetprops() { for (const e of GEO.values()) for (const k in e.g) if (e.g[k] && e.g[k].isBufferGeometry) e.g[k].dispose(); GEO.clear(); for (const k of ['body', 'metal', 'glow', 'cloth', 'glass', 'scorch', 'sand']) if (M[k]) M[k].dispose(); if (chalkAtlas) { chalkAtlas.t.dispose(); chalkAtlas.m.dispose(); chalkAtlas = null; } if (M.alienOwn && M.alien) M.alien.dispose(); for (const k in M) delete M[k]; if (flareTex) { flareTex.dispose(); flareTex = null; } }
// every instance starts here: own = things only it holds (disposed with it), keys = counted cache entries it took
function prop() { mats(); const o = { group: new THREE.Group(), colliders: [], emitters: [], lights: [], own: [], keys: [], update() {} };
  o.dispose = () => { if (o.gone) return; o.gone = true; if (o.group.parent) o.group.parent.remove(o.group); for (const d of o.own) d.dispose(); for (const k of o.keys) drop(k); o.own.length = 0; o.keys.length = 0; };
  o.take = (key, make, keep) => { if (keep === false) o.keys.push(key); return geo(key, make, keep); }; // (a kept kind is never dropped, so it is not listed)
  o.mesh = (g, m, parent = o.group, shadow = true) => { const x = new THREE.Mesh(g, m); x.castShadow = shadow; x.receiveShadow = shadow; parent.add(x); return x; };
  o.mine = (x) => { o.own.push(x); return x; };
  // where an emitter or a light is in the world right now (out: a Vector3 of the caller's). e.at is the node it rides on.
  o.worldOf = (e, out) => (e.at || o.group).localToWorld(out.copy(e.p));
  return o; }
const glowMat = (o, color = 0xffffff) => o.mine(new THREE.MeshBasicMaterial({ vertexColors: true, color }));
const text = (s, cap = 40) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]/g, '').slice(0, cap);

// a rectangle of one canvas: a PlaneGeometry whose UVs are a sub-rectangle (v measured from the canvas top), so several signs share one texture and one draw call
function quadUV(w, h, u0, v0, u1, v1) { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), 1 - v1 + uv.getY(i) * (v1 - v0)); return g.toNonIndexed(); }
// a canvas the instance owns, as a lit material (unlit paint glows at night); redraw() after drawing again
function paint(o, w, h, draw, opts = {}) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'); draw(x, w, h); const t = o.mine(new THREE.CanvasTexture(cv)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = o.mine(new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.08, side: opts.both ? THREE.DoubleSide : THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); return { cv, x, t, m, redraw: () => { t.needsUpdate = true; } }; }
const FONT = 'Georgia, "Times New Roman", serif';
// stencil or brush paint that has had a few winters: bite small holes out of what was just drawn
function wear(x, w, h, seed, n = 90) { const r = rnd(seed); x.save(); x.globalCompositeOperation = 'destination-out'; x.globalAlpha = 0.55; for (let i = 0; i < n; i++) x.fillRect(r() * w, r() * h, 2 + r() * 5, 1 + r() * 3); x.restore(); }

// ================================================================== 1. THE WARSHIP (HMS LINNET)
// A small grey destroyer of the fifties, seventy-five metres, kept by a preservation society: a striped gift-shop awning over the
// quarterdeck, a board at the gangway that says OPEN SUNDAYS, her name on the bridge boards and her number on the bow. One four-inch
// gun forward that still trains and fires; a stem built to be driven into things, and a state for after she has been.
// Origin on the waterline amidships, bow +Z, port (the side that lies to the quay) is +X.
const SHIP = { L: 75, deck: 2.4, gun: [0, 3.25, 24], trun: [0, 1.35, 0.3], muzzle: 4.25 };
const shipHb = (s) => Math.max(0.04, 4.6 * (s < 0.3 ? 1 - Math.pow((0.3 - s) / 0.3, 2.5) : s > 0.5 ? 1 - Math.pow((s - 0.5) / 0.5, 1.7) : 1)), shipDk = (s) => SHIP.deck + 1.7 * Math.pow(Math.max(0, (s - 0.6) / 0.4), 2), shipZ = (s) => -37 + 72 * s;
function shipGeo() {
  const r = rnd(1954), B = [], G = [], F = [], HULL = 0x6c7377, FOUL = 0x4e2a22, UP = 0x7f868a, FUN = 0x747b7f, DECK = 0x4f5350, IRON = 0x25282c, hb = shipHb, dk = shipDk, zs = shipZ;
  const HALF = [[0.93, 1], [1, 0], [0.9, -0.6], [0.5, -0.95], [0, -1]], RAM = [0, 1.2, 2.5, 1.2, 0], STERN = [-1.6, 0, 1, 2.4, 3.6], secs = [];
  for (let i = 0; i <= 28; i++) { const s = i / 28, h = hb(s), d = dk(s), bk = s > 0.8 ? Math.pow((s - 0.8) / 0.2, 2) : 0, sk = s < 0.12 ? Math.pow((0.12 - s) / 0.12, 2) : 0, ring = [];
    for (let k = 0; k < 9; k++) { const j = k < 5 ? k : 8 - k, sg = k < 4 ? 1 : k > 4 ? -1 : 0, [fx, fy] = HALF[j]; ring.push([sg * fx * h, fy > 0 ? fy * d : fy * 3.8 * (1 - 0.35 * sk), zs(s) + bk * RAM[j] + sk * STERN[j]]); } secs.push(ring); }
  const rust = (c) => { if (r() < 0.1) c.lerp(_c2.set(0x6a4a34), 0.12 + r() * 0.2); };
  B.push(pt(loft(secs), HULL, r, 0.14, (c, x, y, z, ny) => { if (ny > 0.9) { c.set(DECK).multiplyScalar(0.75 + r() * 0.4); return; } if (y < 0.3) c.set(y < 0.05 ? FOUL : 0x16171a).multiplyScalar(0.6 + r() * 0.5); else { rust(c); if (y < 1.1 && r() < 0.35) c.lerp(_c2.set(0x5a4636), 0.3); } }));
  const P = (g) => B.push(g), edge = (z) => hb((z + 37) / 72) * 0.93, dz = (z) => dk((z + 37) / 72);
  // deckhouse, the bridge on it with its wings and the name boards under them, the bandstand the gun stands on
  P(box(r, UP, 6, 2.3, 32, 0, 3.55, 2, 0, 0, 0, 0.12, (c, x, y) => { if (y < 2.9) c.multiplyScalar(0.72); rust(c); })); P(box(r, 0x5e6466, 6.6, 0.16, 32.6, 0, 4.78, 2));
  P(box(r, UP, 5, 2.5, 5, 0, 6.1, 14.5, 0, 0, 0, 0.12, (c) => rust(c))); P(box(r, 0x5e6466, 8.8, 0.14, 3.2, 0, 7.42, 15.6)); P(box(r, UP, 3.4, 1.5, 3, 0, 8.2, 14.2)); P(box(r, 0x5e6466, 3.9, 0.12, 3.5, 0, 9.0, 14.2));
  for (const sx of [1, -1]) { P(box(r, UP, 0.08, 1.0, 3.2, sx * 4.36, 7.95, 15.6)); P(box(r, UP, 1.9, 1.0, 0.08, sx * 3.45, 7.95, 17.16)); for (const z of [14.2, 17]) P(cyl(r, IRON, 0.06, 0.06, 2.6, 5, sx * 4.1, 6.05, z)); }
  P(cyl(r, 0x5e6466, 2.5, 2.7, 0.5, 16, 0, dz(24) + 0.22, 24)); P(box(r, 0x4a4f50, 1.0, 0.6, 1.6, 2.1, dz(24) + 0.75, 22.2, 0, 0.5)); // ready-use locker
  // two funnels: oval, raked, black-topped, a siren and a steam pipe on the fore one; the cap shut a little way down so it reads as a mouth
  for (const [z, hgt] of [[6.5, 7.6], [-3.5, 6.8]]) { const fn = (c, x, y) => { if (y > 4.8 + hgt - 1.3) c.set(0x141414).multiplyScalar(0.7 + r() * 0.6); else rust(c); };
    P(pt(xf(lathe([[0, 0], [1.5, 0], [1.5, 0.4], [1.32, 0.5], [1.26, hgt - 0.3], [1.36, hgt - 0.25], [1.36, hgt], [1.08, hgt], [1.08, hgt - 0.4], [0, hgt - 0.4]], 14), 0, 4.8, z, -0.1, 0, 0, 1, 1, 1.45), FUN, r, 0.12, fn)); P(cyl(r, IRON, 0.1, 0.1, hgt - 1, 5, 0, 4.8 + hgt / 2 - 0.3, z + 1.9, -0.1)); P(tor(r, IRON, 1.33, 0.05, 0, 4.8 + hgt * 0.55, z - 0.42, HP - 0.1, 0, 0, 14, 4)); }
  P(cyl(r, 0x8a7a3a, 0.09, 0.14, 0.7, 6, 0.5, 10.6, 8.2, HP)); // the siren
  for (const [x, z, h] of [[2.2, 10.8, 2.6], [-2.2, 10.8, 2.6], [2.2, -8.5, 2.2], [-2.2, -8.5, 2.2], [2.3, 1.5, 2.0], [-2.3, 1.5, 2.0]]) { P(tub(r, UP, [[x, 4.8, z], [x, 4.8 + h * 0.75, z], [x, 4.8 + h, z + 0.2], [x, 4.85 + h, z + 0.7]], (t) => 0.24 + (t > 0.7 ? (t - 0.7) * 0.8 : 0), 7, 7)); P(cyl(r, 0x100f0f, 0.42, 0.42, 0.05, 7, x, 4.85 + h, z + 0.74, HP)); } // cowl ventilators, mouths forward
  // the foremast is a tripod with a spotting top and a yard; a pole mast aft with a gaff for the ensign
  { const z = 11.2, top = 22; P(pt(xf(lathe([[0, 0], [0.26, 0], [0.18, top - 9], [0.1, top - 4.8], [0, top - 4.8]], 7), 0, 4.8, z), 0x70777a, r, 0.14)); for (const sx of [1, -1]) P(tub(r, 0x70777a, [[sx * 2.3, 4.8, z - 3.2], [0, 15.2, z - 0.1]], 0.13, 5, 1)); P(cyl(r, UP, 1.15, 0.95, 1.0, 10, 0, 15.6, z)); P(cyl(r, IRON, 1.22, 1.22, 0.08, 10, 0, 16.14, z)); P(cyl(r, 0x565c5e, 0.06, 0.06, 7.4, 5, 0, 18.4, z - 0.05, 0, 0, HP)); P(box(r, 0x565c5e, 2.6, 0.5, 0.12, 0, 17.1, z + 0.5)); P(cyl(r, 0x565c5e, 0.05, 0.05, 1.2, 5, 0, 16.6, z + 0.5));
    for (const sx of [1, -1]) P(tub(r, 0x15130f, [[sx * 3.6, 18.4, z - 0.05], [sx * edge(z + 3), dz(z + 3) + 0.3, z + 3]], 0.025, 3, 1)); P(tub(r, 0x15130f, [[0, top - 0.3, z], [0, dz(31) + 0.3, 31]], 0.03, 3, 1)); P(tub(r, 0x15130f, [[0, top - 0.6, z], [0, 14.6, -12]], 0.025, 3, 1)); }
  P(pt(xf(lathe([[0, 0], [0.2, 0], [0.1, 10], [0, 10]], 6), 0, 4.8, -12), 0x70777a, r, 0.14)); P(cyl(r, 0x565c5e, 0.05, 0.06, 4.6, 5, 0, 12.2, -13.8, 0.9)); P(box(r, 0xa9a59a, 0.05, 1.3, 2.2, 0, 12.1, -15.6, -0.1)); P(box(r, 0x7a1f1c, 0.07, 0.26, 2.2, 0, 12.1, -15.6, -0.1)); P(box(r, 0x7a1f1c, 0.07, 1.3, 0.26, 0, 12.1, -15.6, -0.1)); P(box(r, 0x1d2742, 0.08, 0.62, 1.05, 0, 12.48, -15.0, -0.1));
  // boats under their davits, the after gun (a dummy now: plugged, painted over), winch, bollards, anchors, torpedo tubes without torpedoes
  for (const sx of [1, -1]) { P(pt(xf(jit(new THREE.IcosahedronGeometry(1, 1), r, 0.05), sx * 3.5, 5.55, -8.5, 0, 0, 0, 0.8, 0.5, 2.9), 0x8d9396, r, 0.12, (c, x, y) => { if (y > 5.7) c.set(0x4f4a40); })); for (const d of [-2, 2]) P(tub(r, IRON, [[sx * 3.9, 4.8, -8.5 + d], [sx * 3.95, 6.6, -8.5 + d], [sx * 3.6, 6.95, -8.5 + d], [sx * 3.3, 6.7, -8.5 + d]], 0.055, 4, 6)); }
  P(cyl(r, 0x5e6466, 1.9, 2.0, 0.4, 14, 0, 5.0, -11.5)); P(cyl(r, UP, 0.45, 0.5, 1.0, 8, 0, 5.7, -11.5)); P(pt(xf(lathe([[1.4, 0], [1.4, 1.3], [1.1, 1.7], [1.04, 1.7], [1.34, 1.3], [1.34, 0], [1.4, 0]], 9, HP - 1.75, HP + 1.75), 0, 5.3, -11.5, 0, Math.PI), UP, r, 0.12, (c) => rust(c))); P(cyl(r, 0x34383b, 0.1, 0.16, 3.9, 7, 0, 6.55, -13.7, -HP + 0.06));
  for (const k of [0, 1, 2]) P(cyl(r, 0x5e6466, 0.3, 0.3, 5.6, 8, (k - 1) * 0.7, 5.25, 0.8, HP, 0.5)); P(cyl(r, 0x4a4f50, 1.2, 1.2, 0.3, 10, 0, 4.95, 0.8));
  P(cyl(r, IRON, 0.4, 0.55, 0.8, 8, 0, dz(30) + 0.4, 30)); for (const sx of [1, -1]) { P(cyl(r, IRON, 0.17, 0.17, 0.55, 6, sx * 1.4, dz(28) + 0.27, 28)); P(cyl(r, IRON, 0.17, 0.17, 0.55, 6, sx * 2.6, 2.67, -32)); P(cyl(r, IRON, 0.17, 0.17, 0.55, 6, sx * 3.6, 2.67, 20)); P(box(r, IRON, 0.22, 1.3, 0.8, sx * (edge(31.6) + 0.12), dz(31.6) - 0.9, 31.6, 0.2, sx * 0.3)); }
  // the rail: stanchions and two wires right round her
  { const N = 44, at = (i) => { const s = 0.035 + 0.94 * i / N; return [hb(s) * 0.9, dk(s), zs(s)]; }; for (const sx of [1, -1]) for (let i = 0; i < N; i++) { const a = at(i), b = at(i + 1); P(cyl(r, IRON, 0.028, 0.028, 0.95, 4, sx * a[0], a[1] + 0.47, a[2])); for (const h of [0.55, 0.95]) P(tub(r, IRON, [[sx * a[0], a[1] + h, a[2]], [sx * b[0], b[1] + h, b[2]]], 0.02, 3, 1)); } }
  // the Friends' quarterdeck: awning stanchions and ridge wire (the cloth is its own mesh, so it can burn), the gift-shop counter, a postcard rack, the gangway
  for (const sx of [1, -1]) for (const z of [-21, -26, -31]) P(cyl(r, 0xb9b6ae, 0.045, 0.045, 2.5, 5, sx * 3.1, 3.65, z)); P(tub(r, 0x15130f, [[0, 5.25, -20.6], [0, 5.25, -31.4]], 0.02, 3, 1)); for (const z of [-21, -31]) P(cyl(r, 0xb9b6ae, 0.045, 0.045, 2.85, 5, 0, 3.83, z));
  P(box(r, 0x6a4a34, 2.4, 0.95, 0.7, -1.2, 2.88, -28.5, 0, 0.1)); P(box(r, 0xcfc7b0, 2.5, 0.05, 0.8, -1.2, 3.38, -28.5, 0, 0.1)); P(box(r, 0x34383b, 0.5, 1.4, 0.3, 1.4, 3.1, -29.5, 0, -0.4)); for (let k = 0; k < 4; k++) P(box(r, [0x9a2f28, 0x2f5a7a, 0xc9b98a, 0x4a6a3a][k], 0.42, 0.14, 0.32, 1.4, 2.75 + k * 0.3, -29.48, 0.3, -0.4));
  P(box(r, 0x8a7a5a, 4.4, 0.1, 1.0, 5.7, 2.2, -19, 0, 0, -0.12)); for (const z of [-19.48, -18.52]) for (const x of [3.8, 5.7, 7.6]) P(cyl(r, 0xb9b6ae, 0.03, 0.03, 0.9, 4, x, 2.72 - (x - 5.7) * 0.12, z)); P(box(r, 0x4a3a2a, 0.07, 1.3, 0.07, 3.72, 3.0, -20.3)); P(box(r, 0x4a3a2a, 0.07, 1.3, 0.07, 3.72, 3.0, -21.7)); P(box(r, 0xd8d2c0, 0.05, 0.78, 1.56, 3.72, 3.3, -21)); // the gangway, and the board by it (lettered by the text mesh)
  // lights: red to port, green to starboard, white at the masthead and the stern, bridge windows, a few scuttles
  const L = (hex, x, y, z, s = 0.2) => G.push(pt(xf(new THREE.IcosahedronGeometry(s, 0), x, y, z), hex, r, 0, null, 1));
  L(0xff2a1a, 4.45, 8.1, 15.6, 0.2); L(0x22ff66, -4.45, 8.1, 15.6, 0.2); L(0xfff0c8, 0, 19.6, 11.5, 0.24); L(0xfff0c8, 0, 3.6, -36.3, 0.18); L(0xffd9a0, 0, 5.0, -26, 0.14);
  for (const sx of [1, -1]) for (let k = 0; k < 11; k++) if (r() < 0.55) G.push(pt(xf(new THREE.CircleGeometry(0.15, 8), sx * 3.012, 3.9, -12 + k * 2.6, 0, sx * HP), 0xb8802e, r, 0.3, null, 1));
  for (const x of [-1.5, -0.5, 0.5, 1.5]) G.push(pt(xf(new THREE.PlaneGeometry(0.7, 0.42), x * 1.0, 6.75, 17.012), 0x7a6030, r, 0.25, null, 1));
  // fires for when she is hit: tongues of flame, drawn only once setDamage lights them
  for (const [x, y, z, s] of [[0, 4.8, 15, 1.5], [-0.6, 4.8, 3, 1.9], [0.3, 2.5, -26, 1.9], [0.8, 2.8, 20.5, 1.2], [0, 4.8, -8, 1.4]]) for (let k = 0; k < 5; k++) { const a = r() * TAU, d = r() * 1.0 * s, h = (1.6 + r() * 2.2) * s; F.push(pt(xf(new THREE.ConeGeometry(0.42 * s, h, 5, 2), x + Math.cos(a) * d, y + h / 2, z + Math.sin(a) * d * 1.6, (r() - 0.5) * 0.25, r() * 3, (r() - 0.5) * 0.25), 0xff7a1c, r, 0.5, (c, px, py) => { const t = clamp((py - y) / h, 0, 1); c.lerp(_c2.set(0xffd27a), 1 - t).multiplyScalar(1.25 - t * 0.7); }, 1)); }
  const out = bake({ body: B, glow: G, fire: F });
  // the awning: stripes fore and aft, sagging between its stanchions, a scalloped valance down each side
  { const A = [], ar = rnd(7), g = new THREE.PlaneGeometry(6.4, 10.6, 16, 6); g.rotateX(-HP); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, 5.25 - Math.abs(x) * 0.12 - Math.sin((z / 10.6 + 0.5) * TAU) * 0.0 - (0.5 - Math.abs(Math.cos(z / 10.6 * TAU))) * 0.1 * (1 - Math.abs(x) / 3.2)); } g.translate(0, 0, -26);
    const stripe = (c, x) => { c.set(Math.floor((x + 3.2) / 0.8) % 2 ? 0xcfc6ae : 0x8e2c26).multiplyScalar(0.8 + ar() * 0.25); }; A.push(pt(g, 0xffffff, ar, 0, stripe, 0.75));
    for (const sx of [1, -1]) { const v = new THREE.PlaneGeometry(10.6, 0.5, 20, 1), q = v.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) < 0) q.setY(i, -0.25 - (Math.round(q.getX(i) / 0.53) % 2 ? 0.12 : 0)); A.push(pt(xf(v, sx * 3.2, 4.62, -26, 0, HP), 0x8e2c26, ar, 0.2, (c, x, y, z) => { if (Math.floor((z + 40) / 1.06) % 2) c.set(0xcfc6ae).multiplyScalar(0.85); }, 0.8)); } out.awning = bake({ a: A }).a; }
  // the gun: pedestal and a shield open at the back; the barrel and cradle apart from it, breech at the origin, so it can run back
  { const T = [], gr = rnd(77); T.push(cyl(gr, 0x5e6466, 0.5, 0.62, 1.1, 10, 0, 0.55, 0)); T.push(pt(lathe([[1.5, 0.35], [1.5, 1.75], [1.15, 2.15], [1.09, 2.15], [1.44, 1.72], [1.44, 0.35], [1.5, 0.35]], 10, HP - 1.8, HP + 1.8), 0x7f868a, gr, 0.12, (c) => { if (gr() < 0.15) c.lerp(_c2.set(0x6a4a34), 0.5); })); T.push(box(gr, 0x4a4f50, 0.5, 0.5, 0.4, -0.75, 1.2, 0.0)); T.push(box(gr, 0x4a4f50, 0.3, 0.06, 0.5, 0.75, 0.8, -0.5)); out.mount = bake({ a: T }).a; }
  { const T = [], gr = rnd(78); T.push(pt(xf(lathe([[0, -0.9], [0.21, -0.9], [0.21, 0], [0.16, 0.25], [0.1, 4.0], [0.135, 4.02], [0.135, 4.25], [0.06, 4.25], [0.06, 4.0], [0, 4.0]], 9), 0, 0, 0, HP), 0x33373a, gr, 0.12)); T.push(box(gr, 0x4a4f50, 0.5, 0.42, 1.3, 0, -0.1, 0.2)); out.gun = bake({ a: T }).a; }
  // what her stem looks like after it has been through a Tripod's legs: plates sprung and folded back, bare metal in the tears
  { const T = [], cr = rnd(79); for (let k = 0; k < 26; k++) { const z = 28.5 + cr() * 8.5, sx = cr() < 0.5 ? 1 : -1, e = edge(Math.min(34.5, z)) + 0.15, y = -0.2 + cr() * (dz(Math.min(34, z)) + 0.5); T.push(box(cr, cr() < 0.3 ? 0xa0a6a8 : cr() < 0.5 ? 0x6a4a34 : 0x3d4245, 0.9 + cr() * 1.5, 0.7 + cr() * 1.3, 0.06 + cr() * 0.1, sx * (e + cr() * 0.5), y, z, (cr() - 0.5) * 0.9, sx * (HP - 0.5 + cr() * 0.9), (cr() - 0.5) * 0.8, 0.3)); }
    T.push(blob(cr, 0x2c3033, 1.6, 0, 1.6, 36.3, 0.8, 1.6, 1.5, 1, 0.5, 0.4)); T.push(tub(cr, 0x25282c, [[0.5, 3.6, 33], [1.6, 4.4, 34.5], [2.4, 3.2, 36], [2.2, 1.6, 37.2]], 0.06, 4, 8)); out.crumple = bake({ a: T }).a; }
  // lettering, all on one canvas: name boards under the bridge wings and on the stern, her number on each bow, the board at the gangway
  { const T = [], yaw = Math.atan2(hb(0.86) - hb(0.74), 72 * 0.12), nb = (x, y, z, ry, w, h, v0, v1) => T.push(xf(quadUV(w, h, 0, v0, 1, v1), x, y, z, 0, ry));
    for (const sx of [1, -1]) { nb(sx * 4.41, 7.95, 15.6, sx * HP, 2.9, 0.62, 0, 0.3); nb(sx * (hb(0.8) + 0.06), 1.75, zs(0.8), sx * (HP + yaw) + (sx < 0 ? 0 : 0), 3.6, 1.45, 0.3, 0.62); } nb(3.75, 3.3, -21, HP, 1.5, 0.74, 0.62, 1); nb(0, 2.0, -37.02 - 1.2, Math.PI, 2.4, 0.5, 0, 0.3);
    const g = mergeGeometries(T); g.computeBoundingSphere(); out.text = g; }
  // foam: the bow wave turned over on each side of the stem, and the wake behind. RGBA vertex colours: alpha runs out with distance from the hull.
  { const W = [], crest = (sx) => tube([[sx * 0.3, 0.15, 37.5], [sx * 2.0, 1.0, 33.5], [sx * 4.6, 0.7, 25], [sx * 6.6, 0.3, 12], [sx * 8.5, 0.1, -4]], (t) => 0.2 + Math.sin(Math.min(1, t * 1.6) * Math.PI) * 0.8 * (1 - t * 0.5), 6, 12, 0.55); W.push(crest(1), crest(-1));
    const wk = new THREE.PlaneGeometry(1, 1, 4, 14); wk.rotateX(-HP); const p = wk.attributes.position; for (let i = 0; i < p.count; i++) { const t = 0.5 - p.getZ(i), w = 3.6 + t * 13; p.setXYZ(i, p.getX(i) * 2 * w, 0.14, -30 - t * 95); } W.push(wk);
    const g = mergeGeometries(W.map((x) => { const n = x.toNonIndexed(); n.deleteAttribute('uv'); n.computeVertexNormals(); return n; })), p2 = g.attributes.position, c4 = new Float32Array(p2.count * 4), fr = rnd(5);
    for (let i = 0; i < p2.count; i++) { const z = p2.getZ(i), x = Math.abs(p2.getX(i)), a = z > -30 ? clamp((z + 8) / 30, 0, 1) * 0.5 : clamp(1 - (-30 - z) / 95, 0, 1) * clamp(1.15 - x / (3.6 + (-30 - z) / 95 * 13), 0, 1) * 0.45, k = 0.42 + fr() * 0.16; c4[i * 4] = k; c4[i * 4 + 1] = k * 1.02; c4[i * 4 + 2] = k * 1.03; c4[i * 4 + 3] = a; }
    g.setAttribute('color', new THREE.BufferAttribute(c4, 4)); g.computeBoundingSphere(); out.foam = g; }
  return out;
}
export function ironclad(opts = {}) {
  const o = prop(), g = o.take('ship', shipGeo), hull = o.hull = new THREE.Group(); o.group.add(hull); const name = text(opts.name || 'LINNET', 14).toUpperCase(), num = text(opts.number || 'D54', 5).toUpperCase(), board = text(opts.board || 'OPEN SUNDAYS', 18).toUpperCase();
  o.mesh(g.body, M.body, hull); const lamps = o.mesh(g.glow, M.glow, hull, false), fireMat = glowMat(o), fires = o.mesh(g.fire, fireMat, hull, false); fires.visible = false;
  const awning = o.awning = o.mesh(g.awning, M.cloth, hull), crumple = o.mesh(g.crumple, M.body, hull); crumple.visible = false;
  const pn = paint(o, 512, 256, (x) => { x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#2a2420'; x.fillRect(0, 2, 512, 73); x.strokeStyle = '#b9a25a'; x.lineWidth = 3; x.strokeRect(4, 6, 504, 65); x.fillStyle = '#c9b46a'; x.font = `700 50px ${FONT}`; x.fillText('H M S   ' + name, 256, 41, 480);
    x.fillStyle = '#d6dadb'; x.font = '900 86px Arial, Helvetica, sans-serif'; x.fillText(num, 256, 121, 480); wear(x, 512, 160, 11, 60);
    x.fillStyle = '#d8d2c0'; x.fillRect(0, 160, 512, 96); x.strokeStyle = '#7a1f1c'; x.lineWidth = 5; x.strokeRect(6, 166, 500, 84); x.fillStyle = '#7a1f1c'; x.font = `700 46px ${FONT}`; x.fillText(board, 256, 196, 470); x.font = `italic 22px ${FONT}`; x.fillStyle = '#3a342c'; x.fillText('The Friends of HMS ' + name.charAt(0) + name.slice(1).toLowerCase(), 256, 232, 470); });
  o.mesh(g.text, pn.m, hull, false);
  const foamMat = o.mine(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, opacity: 0.9 })), foam = o.mesh(g.foam, foamMat, o.group, false); foam.renderOrder = 3;
  const tg = new THREE.Group(), bg = new THREE.Group(); tg.position.set(SHIP.gun[0], SHIP.gun[1], SHIP.gun[2]); bg.position.set(SHIP.trun[0], SHIP.trun[1], SHIP.trun[2]); hull.add(tg); tg.add(bg); o.mesh(g.mount, M.body, tg); const barrel = o.mesh(g.gun, M.metal, bg);
  const T = o.gun = { tg, bg, yaw: 0, want: 0, el: 0.03, wantEl: 0.03, rec: 0, bears: true };
  o.shot = { pos: new THREE.Vector3(), dir: new THREE.Vector3() }; o.damage = 0; o.speed = 1; o.rammed = 0; let lit = true, ramT = 0;
  o.emitters.push({ p: new THREE.Vector3(0, 12.6, 5.6), at: hull, kind: 'funnel', on: true, size: 3 }, { p: new THREE.Vector3(0, 11.8, -4.3), at: hull, kind: 'funnel', on: true, size: 3 });
  for (const [x, y, z, th] of [[0, 6, 15, 0.3], [-0.6, 6, 3, 0.45], [0.3, 4, -26, 0.15], [0.8, 4, 20.5, 0.6], [0, 6, -8, 0.7]]) o.emitters.push({ p: new THREE.Vector3(x, y, z), at: hull, kind: 'fire', on: false, size: 2.2, th });
  o.emitters.push({ p: new THREE.Vector3(0, 1, 37), at: hull, kind: 'spray', on: false, size: 5 }); // the stem, for the moment it goes in
  o.lights.push({ p: new THREE.Vector3(4.45, 8.1, 15.6), at: hull, color: 0xff2a1a, level: 1 }, { p: new THREE.Vector3(-4.45, 8.1, 15.6), at: hull, color: 0x22ff66, level: 1 }, { p: new THREE.Vector3(0, 19.6, 11.5), at: hull, color: 0xfff0c8, level: 1 }, { p: new THREE.Vector3(0, 7, 0), at: hull, color: 0xff7a2a, level: 0 });
  o.colliders.push(col(0, 1, 0, 4.5, 4, 24), col(0, 1, 30, 2.4, 4, 6), col(0, 1, -30, 3.4, 4, 6));
  o.mooring = [new THREE.Vector3(3.6, 2.9, 20), new THREE.Vector3(2.6, 2.9, -32)]; o.gangway = new THREE.Vector3(7.8, 2, -19); // where her shore lines and brow meet the quay, when she lies port side to
  // train the gun on a point in the world; it turns at its own rate in update(). True when it can bear (the bridge masks it dead astern).
  o.aim = (p) => { hull.updateWorldMatrix(true, false); _v.copy(p); hull.worldToLocal(_v); const dx = _v.x - tg.position.x, dzz = _v.z - tg.position.z, d = Math.hypot(dx, dzz), a = Math.atan2(dx, dzz); T.bears = Math.abs(a) < 2.3; T.want = clamp(a, -2.3, 2.3); T.wantEl = clamp(Math.atan2(_v.y - 4.6, d) + Math.min(0.22, d * 0.0005), -0.04, 0.42); return T.bears; };
  // fire: starts the recoil and gives back where the muzzle is and which way it points, for the flash, the smoke and the shell
  o.fire = () => { T.rec = 1; bg.updateWorldMatrix(true, false); bg.localToWorld(o.shot.pos.set(0, 0, SHIP.muzzle)); o.shot.dir.set(0, 0, 1).transformDirection(bg.matrixWorld); return o.shot; };
  o.setLights = (on) => { lit = !!on; o.setDamage(o.damage); };
  o.setSpeed = (s) => { o.speed = clamp(s, 0, 1); };
  // she has struck: the stem is stove in (twice makes it worse), she rears and shudders for a couple of seconds. Gives back the stem's world position.
  o.ram = () => { o.rammed = Math.min(2, o.rammed + 1); ramT = 1; crumple.visible = true; crumple.scale.set(1 + (o.rammed - 1) * 0.25, 1, 1); o.emitters[7].on = true; hull.updateWorldMatrix(true, false); return hull.localToWorld(o.shot.pos.set(0, 1, 37)); };
  // 0 sound; 0.15 the awning is alight; 0.3 it is gone and the bridge burns; by 0.6 she lists hard; from there she goes down by the head;
  // at 1 only the mast and the funnel tops are left above water
  o.setDamage = (d) => { o.damage = d = clamp(d, 0, 1); fires.visible = d > 0.14 && d < 0.97; lamps.visible = lit && d < 0.8; awning.visible = d < 0.3; for (const e of o.emitters) if (e.kind !== 'spray') e.on = e.kind === 'funnel' ? d < 0.85 : d > e.th && d < 0.93; o.lights[3].level = fires.visible ? sstep(0.14, 0.6, d) * (1 - sstep(0.85, 0.97, d)) : 0; for (let i = 0; i < 3; i++) o.lights[i].level = lamps.visible ? 1 : 0; };
  o.update = (dt, t) => { const d = o.damage, sea = 1 - sstep(0.5, 1, d); if (ramT > 0) { ramT = Math.max(0, ramT - dt / 2.4); if (ramT < 0.6) o.emitters[7].on = false; } const jolt = ramT * ramT;
    hull.rotation.z = sstep(0.05, 0.62, d) * 0.25 + Math.sin(t * 0.55) * 0.02 * sea + Math.sin(ramT * 19) * 0.03 * jolt; hull.rotation.x = sstep(0.45, 1, d) * 0.15 + Math.sin(t * 0.4 + 1) * 0.008 * sea - 0.07 * jolt * Math.sin(ramT * Math.PI); hull.position.y = -sstep(0.58, 1, d) * 8.6 + Math.sin(t * 0.7) * 0.12 * sea + 0.5 * jolt;
    { const s = 0.5 * dt * (1 - sstep(0.6, 0.9, d)); T.yaw += clamp(T.want - T.yaw, -s, s); T.el += clamp(T.wantEl - T.el, -s * 0.5, s * 0.5); tg.rotation.y = T.yaw; bg.rotation.x = -T.el; if (T.rec > 0) T.rec = Math.max(0, T.rec - dt / 1.3); const k = T.rec; barrel.position.z = -0.7 * (k > 0.9 ? (1 - k) / 0.1 : k * k / 0.81); }
    const sp = o.speed * (1 - sstep(0.75, 0.95, d)); foam.visible = sp > 0.02; foamMat.opacity = 0.9 * sp; foam.scale.set(1, 0.5 + 0.5 * sp + Math.sin(t * 1.7) * 0.05, 1);
    if (awning.visible) awning.scale.y = 1 + Math.sin(t * 1.3) * 0.004;
    if (fires.visible) { const k = sstep(0.14, 0.5, d); fires.scale.set(1, k * (0.9 + 0.1 * Math.sin(t * 6.1) + 0.06 * Math.sin(t * 9.7)), 1); fireMat.color.setScalar(0.85 + 0.15 * Math.sin(t * 4.3)); } };
  o.setDamage(0); return o;
}

// ================================================================== 2. THE GUNS
// A fifteen-pounder on its carriage with its limber behind. A battery is one instanced mesh each for carriages, barrels, wrecks
// and the heat left in them, so six guns cost what one does. Muzzle +Z, origin under the axle.
const GUN = { trun: [0, 1.0, 0.1], muzzle: 1.95, gap: 8 };
function gunGeo() {
  const r = rnd(1500), B = [], KH = 0x5d5b4a, WOOD = 0x54432f, IRON = 0x24272a, P = (g) => B.push(g);
  const wheel = (x, y, z, R, lean = 0, flat = 0) => { const rz = flat ? HP : lean; P(pt(xf(xf(new THREE.TorusGeometry(R, 0.05, 5, 14), 0, 0, 0, 0, HP), x, y, z, 0, 0, rz), IRON, r, 0.2)); P(pt(xf(new THREE.CylinderGeometry(0.11, 0.11, 0.3, 7), x, y, z, 0, 0, flat ? 0 : HP + lean), WOOD, r)); for (let k = 0; k < 6; k++) P(pt(xf(xf(new THREE.BoxGeometry(0.05, R * 2 - 0.08, 0.06), 0, 0, 0, k * Math.PI / 6), x, y, z, 0, 0, rz), WOOD, r, 0.25)); };
  for (const x of [-0.8, 0.8]) wheel(x, 0.72, 0, 0.7);
  P(cyl(r, IRON, 0.06, 0.06, 1.75, 6, 0, 0.72, 0, 0, 0, HP)); P(box(r, KH, 0.3, 0.2, 2.9, 0, 0.42, -1.36, -0.21)); P(box(r, IRON, 0.5, 0.3, 0.08, 0, 0.12, -2.8, 0.5)); P(tor(r, IRON, 0.1, 0.025, 0, 0.2, -2.95, HP)); // trail, spade, towing eye
  P(box(r, KH, 0.32, 0.26, 0.9, 0, 0.84, 0.15)); P(cyl(r, IRON, 0.05, 0.05, 0.5, 5, 0.22, 0.75, -0.35, 0.5)); // cradle, elevating screw
  for (const x of [-0.5, 0.5]) P(box(r, KH, 0.62, 0.95, 0.03, x, 1.08, 0.42, -0.12, 0, 0, 0.2, (c) => { if (r() < 0.2) c.multiplyScalar(0.7); })); P(box(r, KH, 0.4, 0.3, 0.03, 0, 1.42, 0.38, -0.12));
  // the limber: ammunition chest on an axle, pole on the ground, and what the detachment has laid out by the trail
  const lz = -6.4; for (const x of [-0.8, 0.8]) wheel(x, 0.72, lz, 0.7); P(cyl(r, IRON, 0.06, 0.06, 1.75, 6, 0, 0.72, lz, 0, 0, HP)); P(box(r, 0x4a4d3a, 1.3, 0.62, 0.78, 0, 1.12, lz, 0, 0, 0, 0.16)); P(box(r, 0x3c3f30, 1.34, 0.05, 0.82, 0, 1.45, lz)); P(box(r, WOOD, 0.1, 0.1, 2.6, 0, 0.5, lz - 1.7, 0.17)); P(box(r, WOOD, 1.2, 0.05, 0.3, 0, 0.8, lz + 0.55));
  P(box(r, 0x4a4d3a, 0.6, 0.3, 0.4, 1.35, 0.15, -1.3, 0, 0.3)); for (let k = 0; k < 5; k++) P(cyl(r, 0x9a7636, 0.035, 0.045, 0.34, 6, 1.0 + (k % 3) * 0.13, 0.17, -0.72 - Math.floor(k / 3) * 0.14)); P(box(r, WOOD, 0.05, 0.05, 1.7, -1.25, 0.03, -1.4, 0, 0.2)); // rammer
  const out = { carriage: bake({ a: B }).a };
  { const T = [], gr = rnd(1501); T.push(pt(xf(lathe([[0, -0.55], [0.125, -0.55], [0.125, -0.1], [0.1, 0], [0.072, 1.78], [0.09, 1.8], [0.09, 1.95], [0.045, 1.95], [0.045, 1.8], [0, 1.8]], 8), 0, 0, 0, HP), 0x2c3034, gr, 0.14)); T.push(box(gr, 0x2c3034, 0.3, 0.26, 0.2, 0, 0, -0.5)); T.push(cyl(gr, 0x1e2023, 0.05, 0.05, 0.36, 5, 0, 0, 0, 0, 0, HP)); out.barrel = bake({ a: T }).a; }
  { // what the Heat-Ray leaves: one wheel down, the shield buckled, the trail broken, the barrel run like wax and set again
    const wr = rnd(1502), W = [], G = [], sc = (c) => c.lerp(_c2.set(0x0e0d0c), 0.72 + wr() * 0.2), Q = (g) => W.push(g); B.length = 0;
    wheel(-0.8, 0.72, 0, 0.7, 0.12); wheel(0.95, 0.07, 0.2, 0.7, 0, 1);
    Q(box(wr, 0x1a1816, 0.06, 0.06, 1.75, 0.05, 0.42, 0, 0, 0, HP - 1.2 + 0.86)); Q(box(wr, KH, 0.3, 0.2, 1.5, 0, 0.3, -0.8, -0.25, 0.1, 0.2, 0.2, sc)); Q(box(wr, KH, 0.3, 0.2, 1.3, 0.25, 0.1, -2.3, 0, 0.35, 0, 0.2, sc)); Q(box(wr, KH, 0.62, 0.95, 0.03, -0.5, 0.82, 0.48, -0.75, 0.1, 0.2, 0.2, sc)); Q(box(wr, KH, 0.62, 0.95, 0.03, 0.62, 0.3, 0.75, -1.35, -0.2, 0, 0.2, sc));
    Q(tub(wr, 0x202326, [[0.05, 0.62, -0.6], [0, 0.72, 0.1], [-0.02, 0.7, 0.8], [-0.08, 0.42, 1.4], [-0.12, 0.1, 1.7]], (t) => 0.125 - t * 0.05, 7, 10, 0.3, (c, x, y, z) => { if (z > 0.6) c.lerp(_c2.set(0x3a2a22), 0.5); })); Q(blob(wr, 0x23211f, 0.55, -0.12, 0.03, 1.8, 1.2, 0.07, 1, 1, 0.2)); Q(blob(wr, 0x121110, 2.6, 0, 0.02, -0.5, 1, 0.008, 1.5, 1, 0.12, 0.5)); // slag, and the scorch she sits in
    Q(box(wr, 0x4a4d3a, 1.3, 0.62, 0.78, 0.1, 0.36, lz, 0, 0.2, 0.22, 0.2, sc)); wheel(-0.7, 0.07, lz - 0.3, 0.7, 0, 1); wheel(0.9, 0.6, lz + 0.1, 0.7, 0.5); for (const g of B) Q(pt(g, 0x1a1816, wr, 0.4)); B.length = 0;
    for (const [x, y, z, s] of [[-0.03, 0.66, 0.95, 0.1], [-0.09, 0.4, 1.42, 0.09], [-0.12, 0.13, 1.72, 0.12], [-0.2, 0.06, 2.0, 0.1], [0, 0.72, 0.4, 0.07]]) G.push(pt(xf(new THREE.IcosahedronGeometry(s, 0), x, y, z, 0, 0, 0, 1, 0.7, 1.6), 0xff5a14, wr, 0.5, null, 1));
    out.wreck = bake({ a: W }).a; out.heat = bake({ a: G }).a; }
  return out;
}
export function battery(n = 4) {
  n = clamp(n | 0, 1, 8); const o = prop(), g = o.take('gun', gunGeo), im = (geo2, mat, sh = true) => { const m = new THREE.InstancedMesh(geo2, mat, n); m.castShadow = m.receiveShadow = sh; m.frustumCulled = false; o.group.add(m); o.own.push(m); return m; };
  const car = im(g.carriage, M.body), bar = im(g.barrel, M.metal), wre = im(g.wreck, M.body), heat = im(g.heat, M.glow, false), jr = rnd(40 + n);
  const guns = o.guns = [], slots = o.crewSlots = []; o.shot = { pos: new THREE.Vector3(), dir: new THREE.Vector3() };
  for (let i = 0; i < n; i++) { const G2 = { x: (i - (n - 1) / 2) * GUN.gap, z: (i % 2) * 0.7, yaw: (jr() - 0.5) * 0.06, want: 0, el: 0.06, wantEl: 0.06, rec: 0, wrecked: false, heat: 0, dirty: true }; G2.want = G2.yaw; guns.push(G2);
    for (const [x, z, yaw, role, pose] of [[-0.62, -0.95, 0, 'layer', 'kneel'], [0.66, -1.1, -0.3, 'loader', 'kneel'], [-1.5, -2.7, 0.2, 'no1', 'stand'], [1.25, -5.6, 2.6, 'ammo', 'stand']]) slots.push({ gun: i, x: G2.x + x, z: G2.z + z, yaw, role, pose });
    o.colliders.push(col(G2.x, 0.7, G2.z - 0.6, 0.95, 0.7, 1.9), col(G2.x, 0.75, G2.z - 6.4, 0.95, 0.75, 0.7)); heat.setColorAt(i, _c.setScalar(0)); }
  const place = (i) => { const G2 = guns[i], k = G2.rec, back = k > 0.9 ? (1 - k) / 0.1 : k * k / 0.81; _q.setFromAxisAngle(AY, G2.yaw); _m.compose(_v.set(G2.x - Math.sin(G2.yaw) * back * 0.16, 0, G2.z - Math.cos(G2.yaw) * back * 0.16), _q, ONE);
    if (G2.wrecked) { car.setMatrixAt(i, ZERO); bar.setMatrixAt(i, ZERO); wre.setMatrixAt(i, _m); heat.setMatrixAt(i, _m); } else { car.setMatrixAt(i, _m); wre.setMatrixAt(i, ZERO); heat.setMatrixAt(i, ZERO); _q2.setFromAxisAngle(AX, -G2.el); _m2.compose(_v.set(GUN.trun[0], GUN.trun[1], GUN.trun[2]), _q2, ONE); _m.multiply(_m2); _m2.makeTranslation(0, 0, -back * 0.8); _m.multiply(_m2); bar.setMatrixAt(i, _m); }
    car.instanceMatrix.needsUpdate = bar.instanceMatrix.needsUpdate = wre.instanceMatrix.needsUpdate = heat.instanceMatrix.needsUpdate = true; G2.dirty = false; };
  // turn every sound gun on a point (the detachment heaves the trail round at walking pace); i >= 0 turns one only
  o.aim = (p, only = -1) => { o.group.updateWorldMatrix(true, false); _u.copy(p); o.group.worldToLocal(_u); for (let i = 0; i < n; i++) { if (only >= 0 && only !== i) continue; const G2 = guns[i], dx = _u.x - G2.x, dz = _u.z - G2.z; G2.want = Math.atan2(dx, dz); G2.wantEl = clamp(Math.atan2(_u.y - 1, Math.hypot(dx, dz)) + Math.min(0.2, Math.hypot(dx, dz) * 0.0006), -0.05, 0.4); } };
  o.fire = (i = 0) => { const G2 = guns[i % n]; if (G2.wrecked) return null; o.group.updateWorldMatrix(true, false); const ce = Math.cos(G2.el), sy = Math.sin(G2.yaw), cy = Math.cos(G2.yaw); o.shot.dir.set(sy * ce, Math.sin(G2.el), cy * ce); o.shot.pos.set(G2.x + sy * GUN.trun[2], GUN.trun[1], G2.z + cy * GUN.trun[2]).addScaledVector(o.shot.dir, GUN.muzzle); o.shot.pos.applyMatrix4(o.group.matrixWorld); o.shot.dir.transformDirection(o.group.matrixWorld); G2.rec = 1; return o.shot; };
  // hot: it has only just happened and the metal still glows (cools over about forty seconds)
  o.setWrecked = (i = 0, hot = true) => { if (i < 0) { for (let k = 0; k < n; k++) o.setWrecked(k, hot); return; } const G2 = guns[i % n]; G2.wrecked = true; G2.heat = hot ? 1 : 0; G2.rec = 0; G2.dirty = true; heat.setColorAt(i % n, _c.setScalar(G2.heat)); heat.instanceColor.needsUpdate = true; for (const s of slots) if (s.gun === i % n) s.dead = true; };
  o.update = (dt) => { for (let i = 0; i < n; i++) { const G2 = guns[i]; if (G2.wrecked) { if (G2.heat > 0) { G2.heat = Math.max(0, G2.heat - dt / 40); heat.setColorAt(i, _c.setScalar(G2.heat * G2.heat)); heat.instanceColor.needsUpdate = true; } } else { const s = 0.3 * dt, dy = Math.atan2(Math.sin(G2.want - G2.yaw), Math.cos(G2.want - G2.yaw)), de = G2.wantEl - G2.el; if (Math.abs(dy) > 1e-4 || Math.abs(de) > 1e-4) { G2.yaw += clamp(dy, -s, s); G2.el += clamp(de, -s, s); G2.dirty = true; } if (G2.rec > 0) { G2.rec = Math.max(0, G2.rec - dt / 1.2); G2.dirty = true; } } if (G2.dirty) place(i); } };
  for (let i = 0; i < n; i++) place(i); heat.instanceColor.needsUpdate = true; return o;
}
export function fieldGun() { const o = battery(1); o.gun = o.guns[0]; return o; }

// ================================================================== 3. THE CYLINDER, AND THE PIT THEY WORKED
// earthworks on flat ground: a bank walked from its outer toe over the crest and down the inside, broken for `gap` radians at `gapAt`
// (the way in), its cut ends heaped shut. The same bank is the crater's thrown-up rim and the terraces of the worked pit.
function bank(r, hex, pr, seg, gapAt, gap, amt, fn) { const a0 = gapAt + gap / 2, a1 = gapAt + TAU - gap / 2, out = [pt(jit(lathe(pr, seg, a0, a1), r, amt), hex, r, 0.14, fn)], rm = (pr[0][0] + pr[pr.length - 1][0]) / 2, hm = Math.max(...pr.map((p) => p[1]));
  for (const a of [a0, a1]) out.push(blob(r, hex, (pr[0][0] - pr[pr.length - 1][0]) * 0.5, Math.cos(a) * rm, 0, Math.sin(a) * rm, 1, hm / ((pr[0][0] - pr[pr.length - 1][0]) * 0.5) * 0.95, 0.7, 1, 0.25, 0.3, fn, -a)); return out; }
const ringCols = (o, R, n, gapAt, gap, hx, hy, hz) => { for (let i = 0; i < n; i++) { const a = i / n * TAU; let d = a - gapAt; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < gap / 2 + 0.12) continue; o.colliders.push(col(Math.cos(a) * R, hy, Math.sin(a) * R, hx, hy, hz, HP - a)); } };
// a length of the Martians' glass with something in it that can rise: glass tube and a core drawn only as far as `fill`
function pipe(o, parent, pts, rad, segs = 24) { if (!M.glass) M.glass = new THREE.MeshStandardMaterial({ name: 'sp_glass', color: 0x9fb3b0, transparent: true, opacity: 0.24, roughness: 0.08, metalness: 0.35, depthWrite: false });
  const gg = o.mine(tube(pts, rad, 7, segs)), cg = o.mine(tube(pts, rad * 0.72, 6, segs)); gg.computeVertexNormals(); cg.computeVertexNormals(); const cm = o.mine(new THREE.MeshBasicMaterial({ color: 0x8e1414 })), core = o.mesh(cg, cm, parent, false), glass = o.mesh(gg, M.glass, parent, false); glass.renderOrder = 2; cg.setDrawRange(0, 0);
  const P = { glass, core, fill: 0, setFill: (f, color) => { P.fill = f = clamp(f, 0, 1); cg.setDrawRange(0, Math.round(f * segs) * 36); core.visible = f > 0; if (color !== undefined) cm.color.set(color); } }; core.visible = false; return P; }
const CYL = { tilt: 0.72, at: [0, 5.2, 1], R: 14, mouth: 8.3, rise: 2.3 };
function cylGeo() {
  const r = rnd(1897), E = [], H = [], G = [], HT = [], R = CYL.R, scorch = (c, x, y, z) => { const k = 0.5 + 0.5 * Math.sin(x * 0.9 + Math.sin(z * 0.7) * 2) * Math.sin(y * 0.8 + x * 0.3); c.multiplyScalar(0.55 + 0.45 * k); if (r() < 0.12) c.multiplyScalar(0.45); else if (r() < 0.08) c.lerp(_c2.set(0xc8a070), 0.35); };
  // the hull, in its own frame (axis +Y, the end with the lid at y = 0): wall, the shoulder, the flat end, down the mouth to a floor
  const wall = []; for (let i = 0; i <= 7; i++) wall.push([R, -21 + i * 2.9]); wall.push([R - 0.25, -0.25], [R - 0.9, 0], [12, 0.04], [10.4, 0], [8.9, 0.1], [CYL.mouth, 0.1], [CYL.mouth, -2.6], [CYL.mouth - 0.5, -2.8], [CYL.mouth - 0.5, -5.2], [0, -5.2]);
  H.push(pt(jit(lathe(wall, 36), r, 0.1), 0xdad6cf, r, 0.2, (c, x, y, z) => { scorch(c, x, y, z); if (Math.hypot(x, z) < CYL.mouth + 0.1 && y < 0) c.multiplyScalar(0.4); }));
  for (const [rr, t] of [[12.9, 0.16], [10.9, 0.12], [9.2, 0.2]]) H.push(tor(r, 0xb9b4aa, rr, t, 0, 0.05, 0, HP, 0, 0, 40, 5)); for (let k = 0; k < 4; k++) H.push(tor(r, 0x8d8474, CYL.mouth - 0.02, 0.09, 0, -0.5 - k * 0.55, 0, HP, 0, 0, 30, 4)); // ribs on the end, and the thread the lid turned in
  for (let k = 0; k < 12; k++) { const a = k / 12 * TAU + 0.13; H.push(box(r, 0xb9b4aa, 0.5, 0.22, 2.1, Math.cos(a) * 11.9, 0.1, Math.sin(a) * 11.9, 0, HP - a + HP, 0, 0.2, scorch)); }
  for (let k = 0; k < 7; k++) { const a = r() * TAU, y = -2 - r() * 9; H.push(blob(r, 0x6a6660, 0.9 + r() * 0.9, Math.cos(a) * (R - 0.15), y, Math.sin(a) * (R - 0.15), 1, 1, 1, 1, 0.3, 0.4)); } // slag welded on by the fall
  // light from inside: a floor that is all glow, and its spill up the throat
  G.push(pt(new THREE.CircleGeometry(CYL.mouth - 0.55, 24).rotateX(-HP).translate(0, -5.1, 0), 0x7dffb0, r, 0.1, (c, x, y, z) => { const d = Math.hypot(x, z) / CYL.mouth; c.multiplyScalar(1.15 - d * 0.9); }, 1));
  G.push(pt(lathe([[CYL.mouth - 0.56, -2.9], [CYL.mouth - 0.56, -5.1]], 24), 0x2fbf6a, r, 0.1, (c, x, y) => c.multiplyScalar(clamp((-2.9 - y) / 2.2, 0, 1) * 0.8), 1));
  // heat still in the plate: patches that lie just proud of the wall and the end (additive, so cold is invisible)
  // (each patch is a mosaic that is brightest in its middle and gone at its edge: as three big faces of one red apiece they read as painted panels, not heat)
  const ember = (a, w, lo, hi, rad) => (c, x, y, z) => { let d = Math.atan2(z, x) - (a + w / 2); d = Math.atan2(Math.sin(d), Math.cos(d)) / (w / 2); const q = ((rad ? Math.hypot(x, z) : y) - (lo + hi) / 2) / ((hi - lo) / 2); c.multiplyScalar(Math.max(0, 1 - d * d) * Math.max(0, 1 - q * q)); };
  for (let k = 0; k < 34; k++) { const a = r() * TAU, w = 0.05 + r() * 0.12, y0 = -11 + r() * 8, h = 0.8 + r() * 2.0, pr = []; for (let i = 0; i <= 4; i++) pr.push([R + 0.14, y0 + h * i / 4]); HT.push(pt(jit(lathe(pr, 5, a, a + w), r, 0.12), 0x6a1e08, r, 0.3, ember(a, w, y0, y0 + h), 1)); }
  for (let k = 0; k < 16; k++) { const a = r() * TAU, w = 0.08 + r() * 0.14, r0 = 9 + r() * 3, dr = 0.6 + r() * 1.3, pr = []; for (let i = 0; i <= 3; i++) pr.push([r0 + dr * (1 - i / 3), 0.32]); HT.push(pt(jit(lathe(pr, 4, a, a + w), r, 0.08), 0x561806, r, 0.3, ember(a, w, r0, r0 + dr, true), 1)); }
  const out = bake({ hull: H, glow: G, heat: HT });
  out.seam = pt(lathe([[7.99, -2.5], [7.99, -0.15]], 30), 0x49e08a, r, 0.15, (c, x, y) => c.multiplyScalar(clamp((-0.15 - y) / 2.0, 0, 1)), 1); out.seam.computeBoundingSphere(); // the plug's flank, lit from below as it comes up out of the thread
  // the lid: a plug with a thread, lugs on its face so you can see it turn, one sector burnt darker than the rest
  { const L = [], lr = rnd(1899); L.push(pt(lathe([[0, -2.5], [7.95, -2.5], [7.95, 0.2], [7.6, 0.55], [5, 0.75], [0, 0.8]], 30), 0xdad6cf, lr, 0.2, (c, x, y, z) => { scorch(c, x, y, z); if (y > 0.1 && Math.atan2(z, x) > 0.3 && Math.atan2(z, x) < 1.5) c.multiplyScalar(0.45); }));
    for (let k = 0; k < 4; k++) L.push(tor(lr, 0x8d8474, 7.98, 0.09, 0, -0.5 - k * 0.5, 0, HP, 0, 0, 30, 4)); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; L.push(box(lr, 0xb9b4aa, 2.2, 0.35, 0.6, Math.cos(a) * 5.6, 0.85, Math.sin(a) * 5.6, 0, -a)); } L.push(cyl(lr, 0xb9b4aa, 1.4, 1.7, 0.5, 10, 0, 0.95, 0)); L.push(box(lr, 0x8d8474, 0.5, 0.3, 3.2, 3.4, 0.85, 1.2, 0, 0.7)); out.lid = bake({ a: L }).a; }
  // the ground: the rim it threw up (open to +Z, where it came in and ploughed its furrow), burnt sand inside, clods flung wide
  // (raw sand, thrown up pale and dry; burnt black where it faces the hole, the scorch thinning out over the crest)
  const SAND = 0xa8946a;
  E.push(pt(jit(new THREE.CircleGeometry(20.5, 26).rotateX(-HP).translate(0, 0.05, 0), r, 0.0), 0x15130f, r, 0.5, (c, x, y, z) => { if (r() < 0.15) c.set(0x1f2a26).multiplyScalar(0.6 + r()); }));
  E.push(pt(new THREE.PlaneGeometry(13, 38, 2, 6).rotateX(-HP).translate(0, 0.04, 41), 0x1c1915, r, 0.4));
  for (let k = 0; k < 16; k++) { const a = r() * TAU, d = 34 + r() * 16; if (Math.abs(Math.atan2(Math.sin(a - HP), Math.cos(a - HP))) < 0.5) continue; E.push(blob(r, 0x8f7c58, 0.5 + r() * 1.1, Math.cos(a) * d, 0.1, Math.sin(a) * d, 1.3, 0.6, 1, 1, 0.35, 0.4)); }
  out.earth = bake({ a: E }).a; out.sand = sandGeo(SAND); return out;
}
// The rim and the two banks of the furrow, as earth: a fine skin with soft edges (big flat facets read as folded card under the moon), slumped into gullies,
// paler where it dried on top, burnt black toward the hole. Same crest, toe and gap as the colliders in cylinder().
function sandGeo(hex) {
  const P = [], C = [], U = [], I = [], base = new THREE.Color(hex), c = new THREE.Color(), n2 = (x, z) => Math.sin(x * 0.61 + Math.sin(z * 0.47) * 1.7) * Math.sin(z * 0.53 + Math.sin(x * 0.39) * 1.3), n3 = (x, z) => Math.sin(x * 2.1 + Math.sin(z * 1.7) * 2) * Math.sin(z * 1.9 + Math.sin(x * 2.6)), pr = [[19, 0], [20.5, 0.3], [24, 2.0], [26.5, 2.3], [29.5, 1.1], [34, 0]];
  const H = (d) => { for (let i = 1; i < pr.length; i++) if (d <= pr[i][0]) { const a = pr[i - 1], b = pr[i], k = sstep(0, 1, (d - a[0]) / (b[0] - a[0])); return a[1] + (b[1] - a[1]) * k; } return 0; };
  const put = (x, y, z, edge) => { const d = Math.hypot(x, z), f = n2(x, z), q = n3(x, z); P.push(x, y, z); U.push(x * 0.3, z * 0.3); c.copy(base).multiplyScalar(0.82 + 0.14 * f + 0.1 * q + 0.1 * Math.min(1, y / 2)); if (q < -0.35) c.lerp(_c2.set(0x6d5434), 0.45); if (d < 29) c.lerp(_c2.set(0x15130f), clamp((28.2 + f * 1.2 - d) / 7, 0, 0.9)); if (edge) c.lerp(_c2.set(0x4a4a2c), 0.55); C.push(c.r, c.g, c.b); };
  const grid = (nu, nv, at) => { const s = P.length / 3; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) at(i / nu, j / nv); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = s + i * (nv + 1) + j, b = a + nv + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } };
  const gap = 0.5, a0 = HP + gap, a1 = HP + TAU - gap; grid(132, 15, (u, v) => { const a = a0 + (a1 - a0) * u, end = sstep(0, 0.035, Math.min(u, 1 - u)), wob = Math.sin(a * 5) * 0.5 + Math.sin(a * 11 + 1) * 0.3, d = 19 + 15.6 * v, e = v === 0 || v === 1, x = Math.cos(a) * d, z = Math.sin(a) * d, h = H(d + wob * Math.sin(v * Math.PI)), gully = Math.pow(Math.abs(Math.sin(a * 23 + Math.sin(a * 7) * 2)), 6) * 0.3 * sstep(26, 29.5, d) * (1 - sstep(31.5, 34, d)); put(x, e ? -0.06 : Math.max(-0.05, (h * (1 + 0.14 * n2(x, z)) - gully + 0.1 * n3(x, z) * Math.min(1, h)) * end + 0.02), z, v > 0.92); });
  for (const sx of [1, -1]) grid(34, 8, (u, v) => { const z = 22 + 38 * u, k = Math.max(0, 1 - u * 0.8), w = 3.3 * k + 0.3, mid = sx * (9.7 - 4.8 * u + Math.sin(z * 0.4) * 0.3), q = v * 2 - 1, x = mid + q * w * sx, y = 1.75 * k * sstep(0, 0.06, u) * (1 - q * q) * (1 + 0.2 * n2(x, z)) + 0.12 * n3(x, z) * (1 - q * q); put(x, v === 0 || v === 1 || u === 1 ? -0.06 : y, z, false); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
export function cylinder(opts = {}) {
  const o = prop(), g = o.take('cylinder', cylGeo), H = o.hull = new THREE.Group(); H.position.set(CYL.at[0], CYL.at[1], CYL.at[2]); H.rotation.x = CYL.tilt; o.group.add(H);
  if (!M.sand) M.sand = new THREE.MeshStandardMaterial({ name: 'sp_sand', vertexColors: true, roughness: 0.97, metalness: 0, side: THREE.DoubleSide, normalMap: Mats.dirt ? Mats.dirt.normalMap : null }); // (the ground's own grain, not its brown)
  o.mesh(g.earth, M.body); o.mesh(g.sand, M.sand); o.mesh(g.hull, M.scorch, H); const lid = o.lid = o.mesh(g.lid, M.scorch, H), gin = glowMat(o, 0x000000), heatM = o.mine(new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0x000000 }));
  const sm = glowMat(o, 0x000000); o.mesh(g.glow, gin, H, false); o.mesh(g.seam, sm, lid, false); const hm = o.mesh(g.heat, heatM, H, false); hm.renderOrder = 2;
  // where the lid ends up when it has come right out: tipped off the low side, leaning on the flank
  H.updateMatrix(); const rest = new THREE.Matrix4().compose(new THREE.Vector3(16.2, 2.6, 7.5), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.25, 0, -1.02)), ONE), inv = new THREE.Matrix4().copy(H.matrix).invert().multiply(rest), pB = new THREE.Vector3(), qB = new THREE.Quaternion(), qA = new THREE.Quaternion(); inv.decompose(pB, qB, new THREE.Vector3());
  o.open = -1; o.heat = 0; let tick = 2, tr = rnd(17); const tp = new THREE.Vector3(), mouth = new THREE.Vector3(0, 0.5, 0);
  o.lights.push({ p: mouth, at: H, color: 0x66ff9a, level: 0 }); o.emitters.push({ p: new THREE.Vector3(0, 1, 0), at: H, kind: 'shimmer', on: false, size: CYL.R }, { p: new THREE.Vector3(0, 0.5, 0), at: H, kind: 'steam', on: false, size: 2.5, tint: 'green' });
  ringCols(o, 26.5, 12, HP, 1.15, 7, 1.2, 3.6); o.colliders.push(col(0, 5, -3.5, 12.5, 7, 8), col(0, 1.2, 8, 12, 1.2, 4));
  if (opts.pipe) o.pipe = pipe(o, H, [[CYL.R + 0.5, -14, -2], [CYL.R + 0.55, -8, -1], [CYL.R + 0.5, -3, 0.5], [CYL.R - 0.6, 0.45, 1.2], [11, 0.5, 1.4]], 0.3, 24);
  // 0 shut; to 0.72 the lid turns two and a quarter times and rises on its thread; from there it tips off and falls clear. Light comes with the first turn.
  o.setOpen = (v) => { o.open = v = clamp(v, 0, 1); const u = Math.min(1, v / 0.72), w = sstep(0.72, 1, v); qA.setFromAxisAngle(AY, -u * TAU * 2.25); lid.position.set(0, u * CYL.rise, 0); lid.quaternion.copy(qA);
    if (w > 0) { lid.position.lerp(pB, w); lid.position.y += Math.sin(w * Math.PI) * 3.2; lid.quaternion.slerp(qB, w); } o.lights[0].level = sstep(0.04, 0.55, v); o.emitters[1].on = v > 0.1 && v < 0.98; };
  o.setHeat = (h) => { o.heat = clamp(h, 0, 1); o.emitters[0].on = o.heat > 0.05; };
  o.onTick = null; // (localPos Vector3, heat): the plate ticking as it cools; the director gives it a sound
  o.update = (dt, t) => { const k = o.lights[0].level; gin.color.setScalar(k * (0.86 + 0.1 * Math.sin(t * 1.9) + 0.04 * Math.sin(t * 5.3))); sm.color.setScalar(k * (1 - 0.9 * sstep(0.72, 0.9, o.open))); heatM.color.setScalar(o.heat * (0.62 + 0.08 * Math.sin(t * 0.8)));
    if (o.heat > 0.02) { tick -= dt * (0.4 + o.heat); if (tick <= 0) { tick = 0.5 + tr() * 3.5; if (o.onTick) { const a = tr() * TAU; H.localToWorld(tp.set(Math.cos(a) * CYL.R, -2 - tr() * 6, Math.sin(a) * CYL.R)); o.onTick(tp, o.heat); } } } };
  o.setOpen(opts.open || 0); o.setHeat(opts.heat || 0); return o;
}

// The pit after a fortnight: terraced, a furnace going, bars of the white metal stacked by it, a handling-frame swinging plate
// across, and in the middle a fighting-machine being put together on its cradle (setStage 0 ribs, 1 frame and boiler, 2 hood
// plated and the legs laid out beside it, 3 whole, folded, eye lit, waiting for someone to get in).
function domeG(w = 14, h = 6, cover = 0.5) { const th = Math.PI * cover, d = new THREE.CircleGeometry(Math.sin(th), w); d.rotateX(HP); d.translate(0, Math.cos(th), 0); return mergeGeometries([new THREE.SphereGeometry(1, w, h, 0, TAU, 0, th), d]); }
function pitGeo() {
  const r = rnd(1907), E = [], A = [], I = [], G = [], out = {}, AL = 0xd9d6d0, DK = 0x8f8d88, c0 = [0, 0, -1];
  const dirt = (c, x, y, z) => { if (y > 0.4 && r() < 0.25) c.lerp(_c2.set(0x7a6a52), 0.35); if (y < 0.3) c.multiplyScalar(0.7); if (r() < 0.05) c.lerp(_c2.set(0x2a4a34), 0.5); };
  E.push(...bank(r, 0x4a4136, [[23, 0], [20, 1.3], [18.4, 1.65], [16.8, 1.55], [16.4, 1.05], [14.9, 1.0], [14.5, 0.52], [13.1, 0.47], [12.7, 0]], 48, HP, 1.5, 0.22, dirt));
  E.push(pt(new THREE.CircleGeometry(13.2, 24).rotateX(-HP).translate(0, 0.05, 0), 0x2b2620, r, 0.4, (c) => { if (r() < 0.12) c.set(0x1c2a22); })); E.push(pt(new THREE.PlaneGeometry(9, 20, 2, 4).rotateX(-HP).translate(0, 0.045, 23), 0x2b2620, r, 0.4));
  for (let k = 0; k < 9; k++) { const a = r() * TAU, d = 23 + r() * 6; if (Math.abs(Math.atan2(Math.sin(a - HP), Math.cos(a - HP))) < 1.1) continue; E.push(blob(r, 0x4a4136, 1.5 + r() * 1.8, Math.cos(a) * d, 0.2, Math.sin(a) * d, 1.4, 0.8, 1.1, 1, 0.3, 0.25, dirt)); } // spoil
  out.earth = bake({ a: E }).a;
  // cradle: four claws that hold whatever is being built
  for (const sx of [1, -1]) for (const sz of [1, -1]) { A.push(tub(r, DK, [[sx * 3.9, 0, c0[2] + sz * 2.7], [sx * 4.0, 1.4, c0[2] + sz * 2.6], [sx * 3.3, 2.3, c0[2] + sz * 2.2], [sx * 2.2, 2.1, c0[2] + sz * 1.9]], (t) => 0.34 - t * 0.16, 6, 8)); A.push(pt(xf(domeG(8, 3), sx * 3.9, 0, c0[2] + sz * 2.7, 0, 0, 0, 0.7, 0.3, 0.7), DK, r)); } A.push(box(r, DK, 0.5, 0.4, 6.4, 0, 0.2, c0[2])); A.push(box(r, DK, 7.8, 0.3, 0.5, 0, 0.15, c0[2]));
  // the handling-frame: three squat legs, a column, and (apart from it, so it can swing) a jointed boom with a plate in its claw
  { const x = -8.6, z = 3.2; for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + 0.5; A.push(tub(r, DK, [[x + Math.cos(a) * 2.6, 0, z + Math.sin(a) * 2.6], [x + Math.cos(a) * 1.9, 1.5, z + Math.sin(a) * 1.9], [x + Math.cos(a) * 0.5, 2.2, z + Math.sin(a) * 0.5]], 0.26, 6, 6)); A.push(pt(xf(domeG(8, 3), x + Math.cos(a) * 2.6, 0, z + Math.sin(a) * 2.6, 0, 0, 0, 0.6, 0.25, 0.6), DK, r)); }
    A.push(lat(r, AL, [[0, 1.8], [1.1, 1.8], [1.2, 2.5], [0.6, 3.0], [0.45, 6.2], [0.9, 6.5], [0.9, 7.0], [0, 7.3]], 10, x, 0, z));
    const B = [], br = rnd(1908); B.push(tub(br, AL, [[0, 0, 0], [2.4, 1.9, 0], [5.2, 2.2, 0]], (t) => 0.36 - t * 0.12, 6, 8)); B.push(pt(xf(new THREE.IcosahedronGeometry(0.5, 1), 5.2, 2.2, 0), DK, br)); B.push(tub(br, AL, [[5.2, 2.2, 0], [7.4, 1.6, 0], [8.4, 0.2, 0]], (t) => 0.26 - t * 0.1, 6, 8));
    B.push(tub(br, 0x4a4a4a, [[8.4, 0.2, 0], [8.4, -1.6, 0]], 0.05, 4, 1)); for (let k = 0; k < 3; k++) { const a = k / 3 * TAU; B.push(tub(br, DK, [[8.4, -1.6, 0], [8.4 + Math.cos(a) * 0.8, -2.0, Math.sin(a) * 0.8], [8.4 + Math.cos(a) * 0.7, -2.7, Math.sin(a) * 0.7]], 0.08, 4, 5)); } B.push(pt(xf(domeG(10, 3, 0.3), 8.4, -4.9, 0, 0.2, 0, 0.1, 2.2, 2.2, 2.6), AL, br, 0.2)); out.boom = bake({ a: B }).a; }
  // the furnace: a squat retort with a mouth toward the work and a stack; hoppers of clay beside it
  { const x = 8.8, z = 2.4; A.push(lat(r, AL, [[0, 0], [2.7, 0], [3.1, 1.2], [2.6, 3.3], [1.3, 4.3], [0.95, 7.6], [1.15, 7.7], [1.15, 8.0], [0.6, 8.0], [0.6, 7.5], [0, 7.5]], 14, x, 0, z, 0, 0, 0, 0.2, (c, px, py) => { if (py > 6.8) c.multiplyScalar(0.35); else if (py < 3 && px < x - 1.2) c.multiplyScalar(0.55); }));
    A.push(tor(r, DK, 1.0, 0.2, x - 3.06, 1.35, z, 0, HP, 0, 14, 5)); for (let k = 0; k < 3; k++) A.push(tor(r, DK, 2.9 - k * 0.55, 0.1, x, 1.9 + k * 0.9, z, HP, 0, 0, 18, 4)); A.push(tub(r, DK, [[x + 2.4, 2.4, z], [x + 4, 3.2, z - 1], [x + 4.6, 1.2, z - 2.6], [x + 4.6, 0, z - 2.8]], 0.3, 6, 8)); A.push(box(r, DK, 2.2, 0.9, 1.6, x + 0.5, 0.45, z + 4.2, 0, 0.4)); A.push(blob(r, 0x8a8271, 0.9, x + 0.5, 0.95, z + 4.2, 1.1, 0.5, 0.8, 1, 0.2));
    G.push(pt(xf(new THREE.CircleGeometry(0.92, 12), x - 3.02, 1.35, z, 0, -HP), 0x7dffb0, r, 0.15, (c, px, py) => c.multiplyScalar(1.2 - Math.abs(py - 1.35) * 0.6), 1)); for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + 0.2; if (Math.cos(a) < -0.7) continue; G.push(pt(xf(new THREE.PlaneGeometry(0.16, 0.7), x + Math.cos(a) * 2.93, 2.3, z + Math.sin(a) * 2.93, 0, HP - a), 0x35c070, r, 0.3, null, 1)); }
    G.push(pt(xf(new THREE.CircleGeometry(0.58, 8), x, 7.52, z, -HP), 0x1f8a4c, r, 0.2, null, 1)); }
  out.alien = bake({ a: A }).a; out.glow = bake({ a: G }).a;
  // bars of the white metal: stacks laid crosswise, layer on layer
  for (const [x, z, ry, n] of [[10.8, -5.2, 0.3, 5], [8.2, -8, -0.2, 4], [11.5, -9, 1.1, 2]]) for (let l = 0; l < n; l++) for (let k = 0; k < 6; k++) { const cross = l % 2, u = (k - 2.5) * 0.3; if (l === n - 1 && r() < 0.35) continue; const dx = cross ? u : 0, dz2 = cross ? 0 : u, ca = Math.cos(ry), sa = Math.sin(ry); I.push(box(r, 0xc9ccd0, cross ? 0.24 : 1.7, 0.16, cross ? 1.7 : 0.24, x + dx * ca + dz2 * sa, 0.1 + l * 0.17, z - dx * sa + dz2 * ca, 0, ry, 0, 0.25)); }
  out.ingots = bake({ a: I }).a;
  // the machine, by stages
  const cz = c0[2], rib = (z, s = 1) => tor(r, DK, 2.5 * s, 0.13, 0, 2.3, z, 0, 0, 0, 12, 5, Math.PI), drum = () => [cyl(r, AL, 1.5, 1.5, 3.6, 12, 0, 2.5, cz, HP), ...[-1.2, 0, 1.2].map((d) => tor(r, DK, 1.52, 0.09, 0, 2.5, cz + d, 0, 0, 0, 14, 4))];
  const hood = () => { const h = [pt(xf(domeG(16, 7, 0.5), 0, 2.9, cz, 0, 0, 0, 3.1, 2.7, 3.9), AL, r, 0.14, (c, x, y, z) => { if (z > cz + 2.6 && y < 4.4) c.multiplyScalar(0.25); })]; h.push(pt(xf(domeG(14, 5, 0.42), 0, 3.5, cz - 1.2, -0.25, 0, 0, 3.3, 2.5, 3.2), DK, r, 0.14)); h.push(pt(xf(domeG(14, 5, 0.36), 0, 4.3, cz - 2.2, -0.45, 0, 0, 2.9, 2.0, 2.6), AL, r, 0.14)); h.push(box(r, 0x101112, 1.7, 1.5, 0.5, 0, 3.5, cz + 3.45)); h.push(tor(r, DK, 3.05, 0.12, 0, 2.95, cz, HP, 0, 0, 20, 4)); return h; };
  const leg = (hip, knee, foot) => [tub(r, AL, [hip, [(hip[0] + knee[0]) / 2, (hip[1] + knee[1]) / 2 + 0.2, (hip[2] + knee[2]) / 2], knee], (t) => 0.42 - t * 0.12, 6, 6), pt(xf(new THREE.IcosahedronGeometry(0.55, 1), knee[0], knee[1], knee[2]), DK, r), tub(r, AL, [knee, foot], (t) => 0.3 - t * 0.1, 6, 4), pt(xf(domeG(10, 3), foot[0], foot[1], foot[2], 0, 0, 0, 0.95, 0.4, 0.95), DK, r)];
  const S0 = [rib(cz - 2), rib(cz), rib(cz + 2), box(r, DK, 0.3, 0.3, 5.4, 0, 2.2, cz)]; for (let k = 0; k < 5; k++) S0.push(pt(xf(domeG(10, 3, 0.3), -5.2 + (k % 2) * 0.5, 0.25 + k * 0.42, -6.5, 0.05 * k, k * 0.7, 0, 1.8, 1.5, 2.2), AL, r, 0.2)); // plates waiting their turn
  const S1 = [rib(cz - 2), rib(cz - 1), rib(cz), rib(cz + 1), rib(cz + 2), ...drum(), tub(r, DK, [[0, 4.8, cz - 2.2], [0, 5.0, cz], [0, 4.6, cz + 2.4]], 0.16, 5, 6), tub(r, DK, [[-2.5, 2.3, cz - 2], [-2.5, 2.3, cz + 2]], 0.1, 4, 1), tub(r, DK, [[2.5, 2.3, cz - 2], [2.5, 2.3, cz + 2]], 0.1, 4, 1)]; for (let k = 0; k < 3; k++) S1.push(pt(xf(domeG(10, 3, 0.3), -5.2 + (k % 2) * 0.5, 0.25 + k * 0.42, -6.5, 0.05 * k, k * 0.7, 0, 1.8, 1.5, 2.2), AL, r, 0.2));
  const S2 = [...hood(), ...drum()]; for (let k = 0; k < 3; k++) { const z = -7.2 - k * 1.1; S2.push(...leg([-6, 0.75, z], [1.5, 0.8, z], [-5.2, 0.75, z + 0.55]).slice(0, 3)); } for (const x of [-4.5, 0]) S2.push(box(r, DK, 0.3, 0.45, 4, x, 0.22, -8.2));
  const S3 = [...hood(), ...drum()], EY = []; for (let k = 0; k < 3; k++) { const a = HP + k * TAU / 3, ca = Math.cos(a), sa = Math.sin(a); S3.push(...leg([ca * 2.5, 3.0, cz + sa * 2.5], [ca * 6.6, 9.6, cz + sa * 6.6], [ca * 9.2, 0, cz + sa * 9.2])); S3.push(tub(r, DK, [[ca * 3.2, 4.3, cz + sa * 3.2], [ca * 4.6, 5.2, cz + sa * 4.6], [ca * 5.6, 7.9, cz + sa * 5.6]], 0.12, 4, 6)); }
  EY.push(pt(xf(new THREE.PlaneGeometry(0.2, 1.15), 0, 3.5, cz + 3.71), 0x9dffc8, r, 0.1, null, 1));
  out.s0 = bake({ a: S0 }).a; out.s1 = bake({ a: S1 }).a; out.s2 = bake({ a: S2 }).a; out.s3 = bake({ a: S3 }).a; out.glow3 = mergeGeometries([out.glow, EY[0]]); out.glow3.computeBoundingSphere(); return out;
}
export function pitWorks(opts = {}) {
  const o = prop(), g = o.take('pit', pitGeo), gm = glowMat(o); o.mesh(g.earth, M.body); o.mesh(g.alien, M.alien); o.mesh(g.ingots, M.metal); const glow = o.mesh(g.glow, gm, o.group, false);
  const boom = o.boom = o.mesh(g.boom, M.alien); boom.position.set(-8.6, 6.9, 3.2); const work = o.mesh(g.s0, M.alien); o.stage = 0; o.running = true; let run = 1;
  o.emitters.push({ p: new THREE.Vector3(8.8, 8.3, 2.4), kind: 'smoke', on: true, size: 1.8, tint: 'green' }, { p: new THREE.Vector3(5.4, 1.4, 2.4), kind: 'sparks', on: true, size: 1 }); o.lights.push({ p: new THREE.Vector3(4.9, 1.6, 2.4), color: 0x4dff8a, level: 1 }, { p: new THREE.Vector3(0, 3.5, 3.4), color: 0x9dffc8, level: 0 });
  ringCols(o, 17.5, 14, HP, 1.5, 4.2, 0.85, 2.6); o.colliders.push(col(0, 1.5, -1, 3.4, 1.5, 4.2), col(-8.6, 1.5, 3.2, 1.6, 3.5, 1.6), col(8.8, 2, 2.4, 3.1, 4, 3.1), col(10, 0.5, -7, 2.4, 0.5, 2.8));
  o.setStage = (s) => { o.stage = s = clamp(s | 0, 0, 3); work.geometry = g['s' + s]; glow.geometry = s === 3 ? g.glow3 : g.glow; o.lights[1].level = s === 3 ? 0.6 : 0; };
  o.setRunning = (on) => { o.running = !!on; o.emitters[0].on = o.emitters[1].on = o.running; };
  o.update = (dt, t) => { run += clamp((o.running ? 1 : 0) - run, -dt * 0.5, dt * 0.5); const p = run * (0.72 + 0.2 * Math.sin(t * 1.3) + 0.08 * Math.sin(t * 3.7)); gm.color.setScalar(0.05 + p); o.lights[0].level = p;
    if (run > 0.01) { boom.rotation.y = Math.sin(t * 0.21) * 0.75 * run - 0.2; boom.rotation.z = Math.sin(t * 0.33 + 1) * 0.07 * run; } };
  o.setStage(opts.stage || 0); return o;
}

// ================================================================== 4. BARRICADES, THE CORDON, THE ROCKET TOWER
// a spoked wheel (axle along X) put anywhere at any angle: tyre, hub, six spokes through
function wheelAt(r, out, x, y, z, R, rx = 0, ry = 0, rz = 0, tyre = 0x24272a, wood = 0x54432f) { const g = [new THREE.TorusGeometry(R, R * 0.07, 5, 14).rotateY(HP), new THREE.CylinderGeometry(R * 0.16, R * 0.16, R * 0.4, 7).rotateZ(HP)]; for (let k = 0; k < 6; k++) g.push(new THREE.BoxGeometry(R * 0.07, R * 2 - 0.06, R * 0.08).rotateX(k * Math.PI / 6));
  g.forEach((q, i) => out.push(pt(xf(q, x, y, z, rx, ry, rz), i ? wood : tyre, r, 0.25))); }
function barricadeGeo(kind) {
  const r = rnd(kind === 'sandbags' ? 620 : 630), B = [], G = [], P = (g) => B.push(g), WOOD = 0x5a4a36, cols = [];
  if (kind === 'sandbags') {
    for (let c = 0; c < 4; c++) { const n = 13 - c, w = 0.74; for (let k = 0; k < n; k++) { const u = (k - (n - 1) / 2) * w + (c % 2) * 0.0, bend = u * u * 0.03; if (c === 3 && (k < 3 || k > n - 4 || (k > 4 && k < 7))) continue; P(pt(xf(jit(new THREE.IcosahedronGeometry(0.42, 1), r, 0.06), u, 0.17 + c * 0.3, -bend + (r() - 0.5) * 0.06, 0, (r() - 0.5) * 0.2, 0, 1, 0.42, 0.62), [0x7d7460, 0x857b64, 0x6f6855, 0x8a7f69][Math.floor(r() * 4)], r, 0.16, (cc, x, y) => { if (y < 0.25) cc.multiplyScalar(0.7); })); } }
    for (const sx of [1, -1]) for (let k = 0; k < 5; k++) P(pt(xf(jit(new THREE.IcosahedronGeometry(0.42, 1), r, 0.06), sx * 4.9, 0.17 + (k % 3) * 0.3, -0.75 - Math.floor(k / 3) * 0.6 - 0.3, 0, HP, 0, 1, 0.42, 0.62), 0x7d7460, r, 0.16)); // the returns at each end
    // wire: a belt of pickets with two coils through them, two metres out
    for (let k = 0; k < 6; k++) { const x = -4.5 + k * 1.8; P(box(r, 0x2f2a25, 0.05, 1.35, 0.05, x, 0.6, 2.2, 0.3, 0, 0.12 * (k % 2 ? 1 : -1))); P(box(r, 0x2f2a25, 0.05, 1.35, 0.05, x + 0.4, 0.6, 2.2, -0.3, 0, 0.1)); }
    for (const [z, ph] of [[2.0, 0], [2.5, 1.3]]) { const pts = []; for (let i = 0; i <= 150; i++) { const a = i / 150 * TAU * 15 + ph; pts.push([-5 + i / 15, 0.5 + Math.sin(a) * 0.42, z + Math.cos(a) * 0.42]); } P(tub(r, 0x3d3a36, pts, 0.014, 3, 300, 0.3)); }
    P(box(r, 0x4a4d3a, 0.7, 0.3, 0.4, 2.2, 0.15, -1.1, 0, 0.3)); P(box(r, 0x4a4d3a, 0.7, 0.3, 0.4, 2.3, 0.45, -1.15, 0, 0.1)); P(box(r, WOOD, 0.05, 1.5, 0.05, -2.4, 0.75, -0.7)); P(pt(xf(domeG(8, 3), -2.4, 1.48, -0.7, 0.2, 0, 0.1, 0.16, 0.14, 0.2), 0x4a4d3a, r)); // ammunition boxes, a helmet left on a stake
    P(cyl(r, 0x2a2a2c, 0.1, 0.12, 0.3, 6, 0.5, 1.45, -0.05)); G.push(pt(xf(new THREE.IcosahedronGeometry(0.07, 0), 0.5, 1.45, -0.05), 0xffb050, r, 0, null, 1)); // a hurricane lamp on the parapet
    cols.push(col(0, 0.6, -0.1, 4.9, 0.6, 0.5), col(4.9, 0.5, -1, 0.4, 0.5, 0.8), col(-4.9, 0.5, -1, 0.4, 0.5, 0.8), col(0, 0.5, 2.25, 5, 0.5, 0.6));
  } else { // 'carts': what a street could drag across itself in ten minutes
    const cart = (x, z, ry, rz) => { const U = []; U.push(box(r, WOOD, 3, 0.12, 1.5, 0, 0.9, 0), box(r, WOOD, 3, 0.5, 0.06, 0, 1.2, 0.75), box(r, WOOD, 3, 0.5, 0.06, 0, 1.2, -0.75), box(r, WOOD, 0.06, 0.5, 1.5, -1.5, 1.2, 0), box(r, 0x4a3d2c, 0.08, 0.08, 2.4, 2.4, 0.85, 0.5, 0, HP), box(r, 0x4a3d2c, 0.08, 0.08, 2.4, 2.4, 0.85, -0.5, 0, HP)); for (const sz of [1, -1]) wheelAt(r, U, 0, 0.62, sz * 0.9, 0.62, 0, HP); const g = mergeGeometries(U); for (const u of U) u.dispose(); xf(g, x, 0, z, 0, ry, rz); g.computeBoundingBox(); g.translate(0, -g.boundingBox.min.y, 0); P(g); };
    cart(-2.6, 0.1, 0.25, 1.25); cart(2.9, -0.2, Math.PI - 0.3, -0.35);
    P(box(r, 0x4a3324, 2.0, 0.62, 1.05, 0.2, 0.31, 0.3, 0, 0.12)); P(box(r, 0x3a2a1e, 0.9, 0.04, 0.9, -0.3, 0.64, 0.32, 0, 0.12)); P(box(r, 0x3a2a1e, 0.9, 0.04, 0.9, 0.7, 0.64, 0.3, 0, 0.12)); // a wardrobe on its back
    P(box(r, 0x1c1a19, 1.5, 1.25, 0.6, 0.4, 1.25, 0.15, 0.1, -0.2, 0.06)); P(box(r, 0x1c1a19, 1.5, 0.1, 0.3, 0.35, 1.3, 0.55, 0.1, -0.2, 0.06)); P(box(r, 0xd8d2c0, 1.3, 0.03, 0.14, 0.34, 1.36, 0.6, 0.1, -0.2, 0.06)); // the piano, of course
    P(box(r, WOOD, 1.6, 0.06, 1.0, -0.9, 1.1, -0.9, 1.3, 0.3)); for (const [a, b] of [[-0.7, -0.4], [0.7, -0.4], [-0.7, 0.4], [0.7, 0.4]]) P(box(r, WOOD, 0.07, 0.07, 0.8, -0.9 + a, 1.1 + b * 0.9, -1.3, 0.3, 0.3)); // a table on edge
    for (const [x, y, z, ry, rz] of [[1.7, 1.55, 0.3, 0.4, 0.5], [-1.6, 0.45, 1.0, 2, -1.5], [3.9, 0.45, 0.8, 1, 0.2]]) { const U = [box(r, WOOD, 0.45, 0.05, 0.45, 0, 0.45, 0), box(r, WOOD, 0.45, 0.5, 0.05, 0, 0.72, -0.2)]; for (const [a, b] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) U.push(box(r, WOOD, 0.05, 0.45, 0.05, a, 0.22, b)); const g = mergeGeometries(U); for (const u of U) u.dispose(); P(xf(g, x, y, z, 0, ry, rz)); }
    P(pt(xf(new THREE.BoxGeometry(1.9, 0.22, 0.95, 4, 1, 1), -0.2, 1.75, -0.35, 0.5, 0.1, -0.1), 0xa9a08a, r, 0.1, (c, x) => { if (Math.floor(x * 5) % 2) c.multiplyScalar(0.8); })); // mattress on top, in its ticking
    for (const [x, z] of [[4.3, -0.5], [-4.6, 0.2]]) { P(cyl(r, 0x4a3d2c, 0.36, 0.33, 0.95, 10, x, 0.475, z)); P(tor(r, 0x24272a, 0.37, 0.02, x, 0.7, z, HP, 0, 0, 10, 3)); P(tor(r, 0x24272a, 0.36, 0.02, x, 0.25, z, HP, 0, 0, 10, 3)); }
    for (let k = 0; k < 5; k++) P(box(r, 0x5a4a36, 0.14, 0.04, 2.4 + r() * 1.2, -3.5 + k * 1.8, 0.9 + r() * 0.5, 0.9, -0.5 - r() * 0.3, (r() - 0.5) * 0.5)); // planks jammed through, ends out toward whoever is coming
    P(box(r, 0x3c3a48, 0.9, 1.95, 0.05, -4.0, 0.95, -0.5, -0.2, 0.3, 0.1)); for (const sx of [1, -1]) P(tub(r, 0x2a2a2c, [[3.6 + sx * 0.5, 0, -1.0], [3.6 + sx * 0.5, 1.0, -1.0], [3.6 + sx * 0.5, 1.1, -0.9]], 0.025, 4, 4)); P(box(r, 0x2a2a2c, 1.0, 0.04, 0.04, 3.6, 0.8, -1.0)); // a door, a bedstead end
    cols.push(col(-2.6, 0.8, 0.1, 1.9, 0.8, 0.9), col(0.4, 0.9, 0.1, 1.4, 0.9, 0.8), col(3.3, 0.7, -0.2, 1.8, 0.7, 0.9));
  }
  const out = bake({ body: B, glow: G }); out.cols = cols; return out;
}
// the bus, done on its own: built standing (length on X), rolled onto its side belly-out, set a little askew
function busGeo() {
  const r = rnd(610), U = [], Q = (g) => U.push(g), RED = 0x74221e, L = 9.6, W = 2.5, Hh = 4.3, scor = (c, x) => { if (x > 2.6) c.lerp(_c2.set(0x100f0e), clamp((x - 2.6) / 2, 0, 0.9)); else if (r() < 0.12) c.lerp(_c2.set(0x3a2a22), 0.5); };
  Q(box(r, RED, L, Hh - 0.75, W, 0, 0.45 + (Hh - 0.75) / 2, 0, 0, 0, 0, 0.14, (c, x, y) => { if (y > 2.1 && y < 2.45) c.set(0xb9ae94).multiplyScalar(0.8); scor(c, x); })); Q(pt(xf(new THREE.CylinderGeometry(W / 2, W / 2, L, 12, 1, false, 0, Math.PI), 0, Hh - 0.32, 0, 0, 0, HP, 1, 1, 0.5), 0x9a9486, r, 0.14, scor)); // body, cream band, a rounded roof
  for (const sz of [1, -1]) for (const [y, h] of [[1.75, 0.75], [3.2, 0.7]]) for (let k = 0; k < 6; k++) Q(box(r, r() < 0.3 ? 0x2c3438 : 0x0d0f10, 1.25, h, 0.04, -3.9 + k * 1.5, y, sz * (W / 2 + 0.01))); for (const y of [1.75, 3.2]) Q(box(r, 0x0d0f10, 0.04, 0.72, 2.0, -L / 2 - 0.01, y, 0)); Q(box(r, 0x0d0f10, 0.04, 0.9, 2.0, L / 2 + 0.01, 1.7, 0)); Q(box(r, 0xcfc7b0, 0.05, 0.36, 1.3, L / 2 + 0.02, 2.6, 0));
  Q(box(r, 0x4a3b30, L - 0.4, 0.3, W - 0.3, 0, 0.3, 0, 0, 0, 0, 0.3)); for (const sz of [1, -1]) Q(box(r, 0x6a5444, L - 0.8, 0.14, 0.16, 0, 0.1, sz * 0.55)); for (let k = 0; k < 6; k++) Q(box(r, 0x6a5444, 0.12, 0.1, 1.2, -3.8 + k * 1.5, 0.1, 0)); for (const x of [-3.1, 3.2]) { Q(cyl(r, 0x77706a, 0.09, 0.09, W + 0.1, 6, x, 0.5, 0, HP)); Q(pt(xf(new THREE.IcosahedronGeometry(0.26, 0), x, 0.42, 0), 0x77706a, r)); for (const sz of [1, -1]) { Q(cyl(r, 0x1c1c1e, 0.52, 0.52, 0.34, 12, x, 0.5, sz * (W / 2 - 0.2), HP)); Q(cyl(r, 0x8d867a, 0.24, 0.24, 0.36, 8, x, 0.5, sz * (W / 2 - 0.2), HP)); } } Q(cyl(r, 0x3a2e26, 0.06, 0.06, 5.5, 5, -1, 0.22, 0.6, 0, 0, HP)); Q(box(r, 0x2a2a2c, 1.4, 0.4, 0.9, 3.4, 0.18, 0)); Q(box(r, 0x232324, 0.9, 0.35, 0.6, -3.6, 0.2, -0.5)); // chassis, axles, wheels, exhaust, sump, tank
  const g = mergeGeometries(U); for (const u of U) u.dispose(); g.rotateX(-HP); g.translate(0, W / 2, 2.15); g.rotateY(0.14); g.computeVertexNormals(); const E = [g]; // (flat-shaded: the baked tones were for standing, the light does the rest)
  for (let k = 0; k < 14; k++) E.push(box(r, 0x2c3438, 0.1 + r() * 0.25, 0.02, 0.1 + r() * 0.2, -4 + r() * 8, 0.02, -2.6 - r() * 1.6, 0, r() * 3)); // glass
  const out = bake({ body: E }); out.cols = [col(0, 1.25, 0, 4.9, 1.25, 2.25, 0.14)]; return out;
}
export function barricade(kind = 'carts') {
  kind = kind === 'bus' || kind === 'omnibus' ? 'bus' : kind === 'sandbags' || kind === 'wire' ? 'sandbags' : 'carts'; const o = prop(), g = o.take('barricade_' + kind, () => (kind === 'bus' ? busGeo() : barricadeGeo(kind)));
  o.kind = kind; o.mesh(g.body, M.body); if (g.glow) { o.mesh(g.glow, M.glow, o.group, false); o.lights.push({ p: new THREE.Vector3(0.5, 1.45, -0.05), color: 0xffb050, level: 0.5 }); } o.colliders.push(...g.cols.map((c) => col(c.c[0], c.c[1], c.c[2], c.h[0], c.h[1], c.h[2], c.yaw))); return o;
}

function checkpointGeo() {
  const r = rnd(640), B = [], G = [], P = (g) => B.push(g), out = {};
  // sentry box, striped the way they always are, roof boards, a bench inside (it has a back, a floor and an inside: it is a real box with a doorway)
  const stripe = (c, x, y, z) => { c.set(Math.floor((x + z + y * 0.9 + 20) / 0.42) % 2 ? 0x8f8a7c : 0x2b2d2e).multiplyScalar(0.8 + r() * 0.3); };
  P(box(r, 0, 0.08, 2.3, 1.3, -3.9, 1.15, -1.6, 0, 0, 0, 0, stripe)); P(box(r, 0, 0.08, 2.3, 1.3, -2.7, 1.15, -1.6, 0, 0, 0, 0, stripe)); P(box(r, 0, 1.28, 2.3, 0.08, -3.3, 1.15, -2.25, 0, 0, 0, 0, stripe)); P(box(r, 0x3a3630, 1.2, 0.08, 1.3, -3.3, 0.04, -1.6)); P(box(r, 0, 1.28, 0.5, 0.08, -3.3, 2.05, -0.95, 0, 0, 0, 0, stripe));
  for (const s of [1, -1]) P(box(r, 0x34302b, 0.95, 0.06, 1.7, -3.3 + s * 0.4, 2.55, -1.6, 0, 0, s * -0.6)); P(box(r, 0x4a3d2c, 1.1, 0.06, 0.35, -3.3, 0.5, -2.0));
  // the pivot post with its counterweight end, the fork the bar drops into, a hut stove pipe, concrete teeth on the verges
  P(box(r, 0x8f8a7c, 0.22, 1.25, 0.22, -2.2, 0.62, 0)); P(box(r, 0x8f8a7c, 0.16, 1.1, 0.16, 3.3, 0.55, 0)); P(box(r, 0x8f8a7c, 0.06, 0.3, 0.3, 3.2, 1.2, 0)); P(box(r, 0x8f8a7c, 0.06, 0.3, 0.3, 3.4, 1.2, 0));
  for (const [x, z] of [[4.6, 0.2], [5.7, -0.3], [-5.2, 0.4]]) P(pt(xf(new THREE.CylinderGeometry(0.25, 0.55, 1.0, 4, 1), x, 0.5, z, 0, 0.6 + x), 0x77736c, r, 0.2));
  // a low wall of bags by the box, an oil-drum brazier, the lamp on its pole, the notice (lettered by the text mesh)
  for (let c = 0; c < 3; c++) for (let k = 0; k < 4 - (c > 1 ? 1 : 0); k++) P(pt(xf(jit(new THREE.IcosahedronGeometry(0.42, 1), r, 0.06), -4.6 + k * 0.72 + (c % 2) * 0.3 - 2.2, 0.17 + c * 0.3, 0.9, 0, 0, 0, 1, 0.42, 0.62), [0x7d7460, 0x857b64, 0x6f6855][c], r, 0.16));
  P(lat(r, 0x2c2a28, [[0, 0], [0.3, 0], [0.3, 0.85], [0.26, 0.85], [0.26, 0.2], [0, 0.2]], 10, -1.6, 0, -1.9, 0, 0, 0, 0.3, (c, x, y) => { if (y > 0.5) c.lerp(_c2.set(0x5a3020), 0.5); })); for (let k = 0; k < 6; k++) G.push(pt(xf(new THREE.IcosahedronGeometry(0.09, 0), -1.6 + (r() - 0.5) * 0.36, 0.72 + r() * 0.1, -1.9 + (r() - 0.5) * 0.36), 0xff7a22, r, 0.5, null, 1));
  P(cyl(r, 0x2f2c28, 0.05, 0.07, 3.6, 6, 2.3, 1.8, -1.5)); P(tub(r, 0x2f2c28, [[2.3, 3.6, -1.5], [2.3, 3.85, -1.3], [2.3, 3.8, -0.9]], 0.035, 4, 5)); P(pt(xf(domeG(8, 3), 2.3, 3.62, -0.9, 0, 0, 0, 0.3, 0.2, 0.3), 0x2f2c28, r)); G.push(pt(xf(new THREE.IcosahedronGeometry(0.13, 0), 2.3, 3.58, -0.9), 0xffd9a0, r, 0, null, 1));
  P(box(r, 0x4a3d2c, 0.08, 2.3, 0.08, 4.1, 1.15, 0.9)); P(box(r, 0x4a3d2c, 0.08, 2.3, 0.08, 5.5, 1.15, 0.9)); P(box(r, 0xd3cdb9, 1.6, 1.2, 0.05, 4.8, 1.75, 0.95));
  out.body = bake({ a: B }).a; out.glow = bake({ a: G }).a;
  { const T = [], br = rnd(641); for (let k = 0; k < 9; k++) T.push(box(br, k % 2 ? 0xc9c4b4 : 0x8e2c26, 0.62, 0.13, 0.13, 0.31 + k * 0.62, 0, 0, 0, 0, 0, 0.2)); T.push(box(br, 0x2b2d2e, 0.9, 0.3, 0.3, -0.75, 0, 0)); T.push(box(br, 0x8f8a7c, 0.5, 0.13, 0.13, -0.25, 0, 0)); T.push(cyl(br, 0x8e2c26, 0.17, 0.17, 0.03, 10, 2.9, -0.2, 0.08, HP)); out.bar = bake({ a: T }).a; }
  out.text = quadUV(1.5, 1.1, 0, 0, 1, 1).translate(4.8, 1.75, 0.98); return out;
}
export function checkpoint(lines) {
  const o = prop(), g = o.take('checkpoint', checkpointGeo), L = (Array.isArray(lines) && lines.length ? lines : ['HALT', 'CORDON', 'NO ROAD BEYOND THIS POINT', 'BY ORDER']).slice(0, 5).map((s) => text(s, 26).toUpperCase());
  o.mesh(g.body, M.body); const gm = glowMat(o); o.mesh(g.glow, gm, o.group, false); const bar = o.bar = o.mesh(g.bar, M.body); bar.position.set(-2.2, 1.22, 0.2);
  const pn = paint(o, 256, 192, (x) => { x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#7a1f1c'; x.font = `900 58px ${FONT}`; x.fillText(L[0], 128, 36, 236); x.fillRect(14, 66, 228, 5); x.fillStyle = '#1e1c1a'; const n = L.length - 1; for (let i = 1; i < L.length; i++) { x.font = `700 ${n > 2 ? 21 : 26}px ${FONT}`; x.fillText(L[i], 128, 76 + (i - 0.5) * (108 / n), 232); } wear(x, 256, 192, 3, 50); }); o.mesh(g.text, pn.m, o.group, false);
  o.lights.push({ p: new THREE.Vector3(2.3, 3.5, -0.9), color: 0xffd9a0, level: 1 }, { p: new THREE.Vector3(-1.6, 0.9, -1.9), color: 0xff7a22, level: 0.6 }); o.emitters.push({ p: new THREE.Vector3(-1.6, 0.9, -1.9), kind: 'fire', on: true, size: 0.35 });
  o.colliders.push(col(-3.3, 1.2, -1.6, 0.7, 1.2, 0.7), col(-2.2, 0.6, 0, 0.15, 0.6, 0.15), col(3.3, 0.6, 0, 0.12, 0.6, 0.12), col(-6.2, 0.5, 0.9, 1.6, 0.5, 0.35), col(4.6, 0.5, 0.2, 0.4, 0.5, 0.4), col(5.7, 0.5, -0.3, 0.4, 0.5, 0.4), col(-5.2, 0.5, 0.4, 0.4, 0.5, 0.4), col(4.8, 1.1, 0.9, 0.8, 1.1, 0.1));
  const barCol = col(0.5, 0.9, 0.2, 2.8, 0.5, 0.12); o.colliders.push(barCol); o.barCollider = barCol; o.crewSlots = [{ x: -3.3, z: -1.5, yaw: 0, role: 'sentry', pose: 'stand' }, { x: -1.2, z: 1.2, yaw: 0, role: 'guard', pose: 'stand' }, { x: -1.9, z: -2.9, yaw: 0.6, role: 'warming', pose: 'stand' }];
  let want = 0, at = 0; o.open = 0; o.setOpen = (v) => { want = clamp(v, 0, 1); barCol.off = want > 0.5; }; // barCollider.off: the bar is up, walk under it
  o.update = (dt, t) => { at += clamp(want - at, -dt * 0.6, dt * 0.6); o.open = at; bar.rotation.z = at * 1.35; gm.color.setScalar(0.85 + 0.1 * Math.sin(t * 3.1) + 0.05 * Math.sin(t * 7.3)); }; return o;
}

function flareTexture() { if (flareTex) return flareTex; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.12, 'rgba(255,255,255,0.9)'); g.addColorStop(0.35, 'rgba(255,255,255,0.28)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (flareTex = new THREE.CanvasTexture(c)); }
function towerGeo() {
  const r = rnd(650), B = [], P = (g) => B.push(g), W = 0x5a4a36, H = 7.4;
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) P(tub(r, W, [[sx * 1.7, 0, sz * 1.7], [sx * 1.15, H, sz * 1.15]], 0.09, 5, 1));
  for (let l = 0; l < 3; l++) { const y0 = 0.4 + l * 2.3, y1 = y0 + 2.3, a = 1.7 - 0.55 * y0 / H, b = 1.7 - 0.55 * y1 / H; for (let s = 0; s < 4; s++) { const c = Math.cos(s * HP), sn = Math.sin(s * HP), p0 = [c * a - sn * a, y0, sn * a + c * a], p1 = [c * b + sn * b, y1, sn * b - c * b], q0 = [c * a + sn * a, y0, sn * a - c * a]; P(tub(r, W, [p0, p1], 0.045, 4, 1, 0.3)); P(tub(r, W, [p0, q0], 0.05, 4, 1, 0.3)); } }
  P(box(r, 0x6a5a44, 3.0, 0.1, 3.0, 0, H + 0.05, 0, 0, 0, 0, 0.3)); for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) P(box(r, W, 0.07, 1.05, 0.07, sx * 1.42, H + 0.6, sz * 1.42)); for (let s = 0; s < 4; s++) { if (s === 3) continue; P(box(r, W, 2.9, 0.06, 0.06, Math.sin(s * HP) * 1.42, H + 1.1, Math.cos(s * HP) * 1.42, 0, s * HP)); P(box(r, W, 2.9, 0.05, 0.05, Math.sin(s * HP) * 1.42, H + 0.6, Math.cos(s * HP) * 1.42, 0, s * HP)); }
  for (const sz of [0.25, -0.25]) P(tub(r, W, [[-1.95, 0, sz], [-1.5, H + 1.1, sz]], 0.04, 4, 1)); for (let k = 1; k < 20; k++) { const y = k * 0.4; P(box(r, W, 0.04, 0.04, 0.5, -1.95 + 0.45 * y / (H + 1.1), y, 0)); } // the ladder
  // the launching trough, a rack of rockets on their sticks, a box of them, a rag of flag on a pole
  P(box(r, 0x3a3630, 0.14, 0.06, 1.9, 0.5, H + 1.0, 0.3, -1.25)); P(box(r, W, 0.06, 0.9, 0.06, 0.5, H + 0.5, 0.6)); for (let k = 0; k < 4; k++) { P(box(r, 0xb9a98a, 0.015, 1.3, 0.015, -0.9 + k * 0.16, H + 0.75, -1.3, 0.12)); P(cyl(r, [0x8e2c26, 0x3a6a44, 0xc9c4b4, 0x8e2c26][k], 0.035, 0.035, 0.3, 6, -0.9 + k * 0.16, H + 1.32, -1.38, 0.12)); }
  P(box(r, 0x4a4d3a, 0.7, 0.3, 0.4, 0.8, H + 0.25, -0.9, 0, 0.4)); P(cyl(r, W, 0.03, 0.04, 2.6, 5, 1.42, H + 1.9, -1.42)); P(box(r, 0x7a7466, 0.03, 0.55, 0.9, 1.42, H + 2.85, -0.95, 0.15));
  return { body: bake({ a: B }).a };
}
const FLARE = { red: 0xff3a22, green: 0x49ff7a, white: 0xfff2d8 };
export function signalTower() {
  const o = prop(), g = o.take('tower', towerGeo), tex = flareTexture(); o.mesh(g.body, M.body); o.colliders.push(col(0, 4, 0, 1.6, 4.2, 1.6)); o.top = new THREE.Vector3(0.5, 8.9, 0.9); o.crewSlots = [{ x: -0.3, y: 7.5, z: -0.2, yaw: 0, role: 'signaller', pose: 'stand' }];
  const F = o.flares = []; for (let i = 0; i < 3; i++) { const m = o.mine(new THREE.SpriteMaterial({ map: tex, color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true })), s = new THREE.Sprite(m); s.visible = false; s.renderOrder = 6; o.group.add(s); const L = { p: s.position, color: 0xffffff, level: 0 }, E = { p: s.position, kind: 'flaresmoke', on: false, size: 0.6 }; o.lights.push(L); o.emitters.push(E); F.push({ s, m, L, E, t: -1, h: 110, pos: new THREE.Vector3(), level: 0, color: 0, wx: 1, wz: 0.4 }); }
  let next = 0;
  // send one up: 'red' | 'green' | 'white'. It climbs for two seconds, bursts, and hangs under its little parachute for twenty, drifting down the wind.
  // Gives back the flare record: .pos (world), .level 0..1, .color: light it with one of the fx pool's lights while level > 0.
  o.launch = (kind = 'red', opts = {}) => { const f = F[next++ % 3]; f.t = 0; f.h = opts.height || 110; f.color = FLARE[kind] || FLARE.red; f.kind = FLARE[kind] ? kind : 'red'; f.wx = opts.windX === undefined ? 1.2 : opts.windX; f.wz = opts.windZ === undefined ? 0.5 : opts.windZ; f.m.color.set(f.color); f.L.color = f.color; f.s.visible = true; f.s.position.copy(o.top); o.group.updateWorldMatrix(true, false); f.pos.copy(o.top).applyMatrix4(o.group.matrixWorld); return f; };
  o.onBurst = null; // (flare): the moment it opens, for the sound
  o.update = (dt, t) => { for (let i = 0; i < 3; i++) { const f = F[i]; if (f.t < 0) continue; const was = f.t; f.t += dt; const T = f.t, s = f.s; let lv, size;
    if (T < 2.2) { const u = T / 2.2, e = 1 - (1 - u) * (1 - u); s.position.set(o.top.x + e * 6 + Math.sin(T * 5) * 0.3 * u, o.top.y + e * f.h, o.top.z + e * 14); lv = 0.25; size = 1.6; }
    else { const d = T - 2.2; if (was < 2.2 && o.onBurst) o.onBurst(f); s.position.set(o.top.x + 6 + f.wx * d, o.top.y + f.h - 2.1 * d - 0.03 * d * d, o.top.z + 14 + f.wz * d); lv = Math.min(1, d / 0.35) * (1 - sstep(14, 22, d)) * (0.92 + 0.05 * Math.sin(t * 2.1 + i) + 0.03 * Math.sin(t * 3.7 + i * 2)); size = 4 + 9 * lv + 6 * Math.max(0, 1 - d / 0.6); if (d > 22 || s.position.y < 0.5) { f.t = -1; lv = 0; } }
    f.level = f.L.level = lv; f.E.on = lv > 0.05; s.visible = f.t >= 0; s.scale.setScalar(size); f.m.opacity = Math.min(1, lv * 1.4 + 0.1); f.pos.copy(s.position).applyMatrix4(o.group.matrixWorld); } }; return o;
}

// ================================================================== 5. THE CAMP
// n shelters round their cook-fires, laid out from a seed: ridge tents, tarpaulin lean-tos, blankets over a rope; a handcart or
// two, washing strung between posts, bedrolls, a notice board on the road side (+Z). Three versions of the same layout:
// lived-in, left in a hurry (fires cold, some tents down, things dropped), and burnt (poles, ash, what would not burn).
const CLOTH = [0x8a8468, 0x6d7461, 0x9a8f78, 0x596068, 0x7a705c], TARP = [0x3d5a78, 0x4a5a44, 0x53606a, 0x6a5a40];
function campLayout(n, seed) { const r = rnd(seed * 7919 + n * 31 + 5), F = Math.max(1, Math.round(n / 5)), fires = [], sh = [], span = F > 1 ? 9.5 : 0;
  for (let i = 0; i < F; i++) fires.push({ x: (i - (F - 1) / 2) * span + (r() - 0.5) * 2, z: (r() - 0.5) * 3 });
  for (let i = 0; i < n; i++) { const f = fires[i % F], k = Math.floor(i / F), per = Math.ceil(n / F), a = (k / per) * TAU + f.x * 0.37 + (r() - 0.5) * 0.4, d = 4.6 + (k % 2) * 2.6 + r() * 1.2; sh.push({ x: f.x + Math.cos(a) * d, z: f.z + Math.sin(a) * d * 0.9, yaw: Math.atan2(f.x - (f.x + Math.cos(a) * d), f.z - (f.z + Math.sin(a) * d * 0.9)) + (r() - 0.5) * 0.5, type: r() < 0.42 ? 0 : r() < 0.6 ? 1 : r() < 0.82 ? 2 : 3, c: Math.floor(r() * 5), down: r() < 0.38, gone: r() < 0.7, s: 0.85 + r() * 0.35 }); }
  // push shelters that landed on each other apart (a few passes are plenty at this size)
  for (let p = 0; p < 6; p++) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const dx = sh[j].x - sh[i].x, dz = sh[j].z - sh[i].z, d = Math.hypot(dx, dz) || 0.01; if (d < 3.6) { const m = (3.6 - d) / 2 / d; sh[i].x -= dx * m; sh[i].z -= dz * m; sh[j].x += dx * m; sh[j].z += dz * m; } }
  let R = 6; for (const s of sh) R = Math.max(R, Math.hypot(s.x, s.z) + 3); return { fires, sh, R, r }; }
function campGeo(n, seed, state) {
  const { fires, sh, R } = campLayout(n, seed), r = rnd(seed * 131 + 9), B = [], Cl = [], G = [], W = 0x5a4a36, CHAR = 0x161412, burnt = state === 2, left = state === 1;
  const put = (list, g, s) => { list.push(xf(g, s.x, 0, s.z, 0, s.yaw)); }, char = (c) => { c.lerp(_c2.set(CHAR), 0.8 + r() * 0.2); };
  for (const s of sh) { const col0 = (s.type === 1 || s.type === 3 ? TARP : CLOTH)[s.c % (s.type === 1 || s.type === 3 ? 4 : 5)], down = left && s.down, ash = burnt && s.gone;
    if (ash) { put(B, blob(r, 0x1d1a17, 1.6 * s.s, 0, 0.02, 0, 1, 0.05, 1.2, 1, 0.2, 0.5), s); for (let k = 0; k < 3; k++) put(B, box(r, CHAR, 0.06, 0.9 + r() * 0.9, 0.06, (r() - 0.5) * 1.6, 0.5, (r() - 0.5) * 2, (r() - 0.5) * 0.7, 0, (r() - 0.5) * 0.7, 0.5), s); for (let k = 0; k < 3; k++) put(G, pt(xf(new THREE.IcosahedronGeometry(0.06 + r() * 0.05, 0), (r() - 0.5) * 2, 0.08, (r() - 0.5) * 2), 0xd2551a, r, 0.6, null, 1), s); put(B, blob(r, 0x23201c, 0.4, (r() - 0.5), 0.12, (r() - 0.5), 1.5, 0.5, 1, 1, 0.3, 0.4), s); continue; }
    const fn = burnt ? char : (c, x, y) => { if (y < 0.3) c.multiplyScalar(0.75); };
    if (s.type === 0) { const w = 2.3 * s.s, h = (down ? 0.35 : 1.5) * s.s, l = 2.9 * s.s, g = slab([[-w / 2, 0], [w / 2, 0], [down ? w * 0.3 : 0, h]], null, l); put(Cl, pt(g, col0, r, 0.12, fn, 0.7), s); if (!down) { put(B, pt(xf(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.5, 0, 0), new THREE.Vector3(0.5, 0, 0), new THREE.Vector3(0, 1.25 * s.s, 0)]), 0, 0, l / 2 + 0.012), 0x14120f, r, 0.1), s); for (const sz of [1, -1]) put(B, box(r, W, 0.05, h + 0.12, 0.05, 0, h / 2 + 0.04, sz * (l / 2 + 0.02)), s); for (const sx of [1, -1]) for (const sz of [1, -1]) put(B, tub(r, 0x2a2622, [[sx * w * 0.3, h * 0.55, sz * l * 0.4], [sx * (w / 2 + 0.7), 0, sz * l * 0.45]], 0.012, 3, 1), s); } }
    else if (s.type === 1) { const w = 3 * s.s, g = new THREE.PlaneGeometry(w, 2.8, 4, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getY(i) / 2.8 + 0.5, x = p.getX(i); p.setXYZ(i, x, (down ? 0.12 : 0.1 + u * 1.75) - Math.sin(u * Math.PI) * 0.15 * (1 - Math.abs(x / w * 2) * 0.6), (0.5 - u) * 2.5 - 1.2); } put(Cl, pt(g, col0, r, 0.1, fn, 0.75), s); if (!down) for (const sx of [1, -1]) { put(B, box(r, W, 0.06, 1.9, 0.06, sx * (w / 2 - 0.05), 0.95, 0.05), s); put(B, tub(r, 0x2a2622, [[sx * (w / 2 - 0.05), 1.85, 0.05], [sx * (w / 2 + 0.3), 0, 1.3]], 0.012, 3, 1), s); } put(B, box(r, 0x6a6250, 1.8, 0.07, 0.7, 0, 0.04, -0.4, 0, 0.1), s); }
    else if (s.type === 2) { const l = 2.6 * s.s, g = new THREE.PlaneGeometry(l, 2.6, 4, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getY(i) / 1.3, x = p.getX(i); p.setXYZ(i, v * 0.95, (down ? 0.1 : 1.15 - Math.abs(v) * 1.1 - (0.5 - Math.abs(x / l)) * 0.12 * (1 - Math.abs(v))), x); } put(Cl, pt(g, [0x7a3b34, 0x55604a, 0x6b6a72, 0x8a7f5c, 0x4d5a6e][s.c], r, 0.12, fn, 0.75), s); if (!down) { for (const sz of [1, -1]) put(B, box(r, W, 0.05, 1.3, 0.05, 0, 0.62, sz * (l / 2 + 0.25)), s); put(B, tub(r, 0x2a2622, [[0, 1.22, -l / 2 - 0.25], [0, 1.1, 0], [0, 1.22, l / 2 + 0.25]], 0.012, 3, 4), s); } }
    else { const U = [box(r, W, 1.7, 0.08, 0.95, 0, 0.62, 0), box(r, W, 1.7, 0.28, 0.05, 0, 0.78, 0.47), box(r, W, 1.7, 0.28, 0.05, 0, 0.78, -0.47), box(r, W, 0.04, 0.04, 1.3, 1.45, 0.55, 0.4, 0, HP, 0.25), box(r, W, 0.04, 0.04, 1.3, 1.45, 0.55, -0.4, 0, HP, 0.25), blob(r, 0x7b7466, 0.34, -0.3, 0.92, 0, 1.4, 0.8, 1, 1, 0.25), box(r, 0x4a3324, 0.6, 0.35, 0.45, 0.4, 0.85, 0.05, 0, 0.3)]; for (const sz of [1, -1]) wheelAt(r, U, 0, 0.42, sz * 0.58, 0.42, 0, HP); for (const u of U) put(B, burnt ? pt(u, 0xffffff, r, 0, char) : u, s);
      if (!left && !burnt) { const g = new THREE.PlaneGeometry(2.2, 2.2, 2, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getY(i) / 2.2 + 0.5; p.setXYZ(i, p.getX(i), 1.6 - u * 0.5, (u - 0.5) * 2.2 - 1.0); } put(Cl, pt(g, col0, r, 0.1, null, 0.75), s); for (const sx of [1, -1]) put(B, box(r, W, 0.05, 1.15, 0.05, sx * 1.05, 0.57, -2.05), s); } }
    // what lies about a shelter: a bedroll, a bundle, a bucket or a crate
    if (r() < 0.8) put(B, pt(xf(new THREE.CylinderGeometry(0.15, 0.15, 0.75, 7), 1.5 + r() * 0.5, 0.15, 0.6 + r(), 0, r() * 3, HP), burnt ? CHAR : [0x55604a, 0x7a3b34, 0x4d5a6e][s.c % 3], r, 0.2), s);
    if (r() < 0.5) put(B, box(r, burnt ? CHAR : 0x4a3324, 0.5, 0.35, 0.4, -1.6 - r() * 0.4, 0.17, 0.9 + r(), 0, r() * 3), s); if (r() < 0.4) put(B, cyl(r, burnt ? CHAR : 0x6f7a80, 0.16, 0.13, 0.28, 8, -1.2, 0.14, 1.9 + r(), left ? HP : 0, r() * 3), s);
    if (left && r() < 0.6) for (let k = 0; k < 3; k++) put(B, blob(r, [0x7b7466, 0x5a2f2b, 0x39455a][k], 0.24, (r() - 0.5) * 3, 0.05, 1.5 + r() * 2, 1.5, 0.3, 1.1, 1, 0.3), s); // dropped on the way out
  }
  for (const f of fires) { for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; B.push(blob(r, 0x5d5a55, 0.16, f.x + Math.cos(a) * 0.55, 0.08, f.z + Math.sin(a) * 0.55, 1, 0.8, 1, 0, 0.3)); } for (let k = 0; k < 4; k++) B.push(cyl(r, 0x1c1815, 0.05, 0.06, 0.8, 5, f.x, 0.12, f.z, HP - 0.15, k * 0.8)); B.push(blob(r, 0x1a1816, 0.5, f.x, 0.02, f.z, 1, 0.06, 1, 1, 0.2));
    if (state === 0) { for (let k = 0; k < 5; k++) G.push(pt(xf(new THREE.IcosahedronGeometry(0.08, 0), f.x + (r() - 0.5) * 0.4, 0.14 + r() * 0.08, f.z + (r() - 0.5) * 0.4), 0xff6a1c, r, 0.5, null, 1)); for (let k = 0; k < 3; k++) { const a = k / 3 * TAU; B.push(tub(r, 0x24211e, [[f.x + Math.cos(a) * 0.6, 0, f.z + Math.sin(a) * 0.6], [f.x, 1.25, f.z]], 0.018, 3, 1)); } B.push(cyl(r, 0x1d1d1f, 0.17, 0.14, 0.24, 8, f.x, 0.62, f.z)); }
    else B.push(cyl(r, 0x1d1d1f, 0.17, 0.14, 0.24, 8, f.x + 0.6, 0.14, f.z + 0.3, HP, 1));
    for (const a of [0.6, 2.4, 4.4]) B.push(cyl(r, burnt ? CHAR : 0x4a3a2c, 0.17, 0.19, 1.3, 7, f.x + Math.cos(a) * 1.5, 0.18, f.z + Math.sin(a) * 1.5, HP, -a + HP)); } // logs to sit on
  // washing between two posts, one line to every six shelters or so; the board on the road side
  for (let k = 0; k < Math.max(1, Math.round(n / 6)); k++) { const a = 3.9 + k * 1.9, d = R * 0.72, x = Math.cos(a) * d, z = Math.sin(a) * d, ya = a + HP, c = Math.cos(ya), s = Math.sin(ya), L = 2.4; for (const e of [1, -1]) B.push(box(r, burnt ? CHAR : W, 0.06, 2.0, 0.06, x + c * L * e, 1.0, z + s * L * e)); if (burnt) continue;
    B.push(tub(r, 0x2a2622, [[x - c * L, 1.95, z - s * L], [x, 1.75, z], [x + c * L, 1.95, z + s * L]], 0.012, 3, 6)); if (!left) for (let i = 0; i < 6; i++) { const u = -0.8 + i * 0.32 + (r() - 0.5) * 0.08, w = 0.3 + r() * 0.3, h = 0.4 + r() * 0.5, g = new THREE.PlaneGeometry(w, h); Cl.push(pt(xf(g, x + c * L * u, 1.75 + u * u * 0.3 - h / 2, z + s * L * u, 0, -ya + (r() - 0.5) * 0.2), [0xc9c4b4, 0x7a3b34, 0x4d5a6e, 0xb9ae94, 0x55604a, 0xa9a08a][i], r, 0.12, null, 0.8)); } }
  const bx = 0, bz = R - 1; for (const e of [1, -1]) B.push(box(r, burnt ? CHAR : W, 0.08, 2.0, 0.08, bx + e * 0.8, 1.0, bz)); B.push(box(r, burnt ? 0x1c1916 : 0x6a5a44, 1.75, 1.15, 0.05, bx, 1.4, bz + 0.05, 0, 0, 0, 0.14));
  const out = bake({ body: B, cloth: Cl, glow: G }); out.text = quadUV(1.6, 1.02, 0, 0, 1, 1).translate(bx, 1.4, bz + 0.085); out.R = R; return out;
}
export function refugeeCamp(n = 8, opts = {}) {
  n = clamp(n | 0, 3, 24); const seed = (opts.seed | 0) || 1, o = prop(), lay = campLayout(n, seed); o.state = -1; o.R = lay.R; let key = null, g = null; const mB = o.mesh(EMPTY, M.body), mC = o.mesh(EMPTY, M.cloth), gm = glowMat(o), mG = o.mesh(EMPTY, gm, o.group, false);
  const L = (Array.isArray(opts.lines) && opts.lines.length ? opts.lines : ['WATER AT THE STANDPIPE 6 TO 8', 'BOIL IT', 'NO FIRES AFTER DARK', 'MISSING: see the list']).slice(0, 7).map((s) => text(s, 34)), title = text(opts.title || 'NOTICE', 20).toUpperCase();
  const pn = paint(o, 256, 164, (x) => { x.fillStyle = '#d9d2bd'; x.fillRect(8, 6, 240, 152); x.fillStyle = '#b9b29c'; x.fillRect(150, 96, 92, 58); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#1e1c1a'; x.font = `700 26px ${FONT}`; x.fillText(title, 128, 26, 220); x.fillRect(30, 44, 196, 2); x.textAlign = 'left'; const lh = Math.min(20, 104 / L.length); x.font = `${Math.round(lh * 0.8)}px ${FONT}`; L.forEach((s, i) => x.fillText(s, 18, 58 + i * lh, 222)); }); const mT = o.mesh(EMPTY, pn.m, o.group, false);
  for (const f of lay.fires) { o.emitters.push({ p: new THREE.Vector3(f.x, 0.3, f.z), kind: 'fire', on: true, size: 0.45 }); o.lights.push({ p: new THREE.Vector3(f.x, 0.7, f.z), color: 0xff8a3a, level: 1 }); }
  o.crewSlots = []; for (const f of lay.fires) for (let k = 0; k < 5; k++) { const a = 0.6 + k * 1.2; o.crewSlots.push({ x: f.x + Math.cos(a) * 1.5, z: f.z + Math.sin(a) * 1.5, yaw: Math.atan2(-Math.cos(a), -Math.sin(a)), role: 'fire', pose: 'sit' }); } for (const s of lay.sh) { o.crewSlots.push({ x: s.x + Math.sin(s.yaw) * 2, z: s.z + Math.cos(s.yaw) * 2, yaw: s.yaw, role: 'shelter', pose: 'stand' }); o.colliders.push(col(s.x, 0.6, s.z, 1.1, 0.6, 1.3, s.yaw)); } o.colliders.push(col(0, 1, lay.R - 1, 0.9, 1, 0.1)); o.board = new THREE.Vector3(0, 1.4, lay.R - 1);
  const set = (st) => { if (st === o.state) return; const k = `camp|${n}|${seed}|${st}`, ng = geo(k, () => campGeo(n, seed, st), false); if (key) { drop(key); o.keys.splice(o.keys.indexOf(key), 1); } key = k; o.keys.push(k); g = ng; o.state = st; mB.geometry = g.body; mC.geometry = g.cloth; mC.visible = !!g.cloth; mG.geometry = g.glow || g.body; mG.visible = !!g.glow; mT.geometry = g.text; mT.visible = st !== 2;
    lay.fires.forEach((f, i) => { o.emitters[i].on = st === 0; o.emitters[i].kind = 'fire'; o.lights[i].level = st === 0 ? 1 : 0; }); };
  o.setLivedIn = () => set(0); o.setAbandoned = () => set(1); o.setBurnt = () => { set(2); lay.fires.forEach((f, i) => { const s = lay.sh[i % lay.sh.length]; o.emitters[i].p.set(s.x, 0.4, s.z); o.emitters[i].kind = 'smoke'; o.emitters[i].on = true; }); };
  o.update = (dt, t) => { gm.color.setScalar(0.8 + 0.14 * Math.sin(t * 4.1) + 0.06 * Math.sin(t * 9.3)); }; set(opts.state === 'abandoned' ? 1 : opts.state === 'burnt' ? 2 : 0); return o;
}

// ================================================================== 6. THE COAST: LIGHTHOUSE, BELLS, BOATS, PIER
function lighthouseGeo() {
  const r = rnd(660), B = [], G = [], P = (g) => B.push(g), WH = 0xc9c4b4, DK = 0x2b2d30, band = (c, x, y) => { if ((y > 6.2 && y < 9.6) || (y > 14 && y < 17.2)) c.set(0x7a2a24).multiplyScalar(0.7 + r() * 0.35); else if (r() < 0.14) c.lerp(_c2.set(0x77736c), 0.5); if (y < 1.6) c.lerp(_c2.set(0x4a4f44), 0.5); };
  const prof = [[0, 0], [4.6, 0], [4.5, 1.2], [4.05, 1.3]]; for (const y of [3.7, 6.2, 7.9, 9.6, 11.8, 14, 15.6, 17.2, 19.8]) prof.push([4.05 - 1.5 * (1 - Math.pow(1 - Math.min(1, (y - 1.3) / 18.5), 1.6)), y]); prof.push([3.5, 20.1], [3.5, 20.4], [0, 20.4]); // (a row of the profile at each edge of a band: the paint is per triangle, and an edge inside a row is a saw-tooth)
  P(lat(r, WH, prof, 18, 0, 0, 0, 0, 0, 0, 0.1, band));
  P(lat(r, 0x1a2228, [[0, 0], [1.95, 0], [1.95, 2.6], [0, 2.6]], 8, 0, 20.4, 0, 0, 0, 0, 0.25)); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; P(box(r, DK, 0.1, 2.6, 0.1, Math.cos(a) * 1.98, 21.7, Math.sin(a) * 1.98, 0, -a)); } // the lantern: dark glass in eight astragals
  P(lat(r, DK, [[0, 0], [2.3, 0], [2.3, 0.15], [1.3, 1.1], [0.35, 1.7], [0.3, 2.0], [0, 2.1]], 10, 0, 23.0, 0, 0, 0, 0, 0.2)); P(cyl(r, DK, 0.03, 0.03, 1.6, 4, 0, 25.6, 0)); P(pt(xf(new THREE.IcosahedronGeometry(0.28, 0), 0, 25.1, 0), DK, r));
  P(tor(r, DK, 3.4, 0.04, 0, 21.5, 0, HP, 0, 0, 20, 4)); P(tor(r, DK, 3.4, 0.03, 0, 21.0, 0, HP, 0, 0, 20, 4)); for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; P(cyl(r, DK, 0.03, 0.03, 1.1, 4, Math.cos(a) * 3.4, 20.95, Math.sin(a) * 3.4)); }
  P(box(r, 0x231d18, 1.1, 2.1, 0.2, 0, 2.35, 4.02)); P(box(r, WH, 1.5, 0.25, 0.5, 0, 3.55, 3.95)); for (let k = 0; k < 4; k++) P(box(r, 0x77736c, 2.2, 0.26, 0.5, 0, 1.17 - k * 0.3, 4.4 + k * 0.45)); // door and its steps
  for (const [y, a] of [[6, 0.5], [10.5, 2.2], [15, 4.0], [18.2, 5.6]]) { const rr = 4.05 - 1.5 * (1 - Math.pow(1 - (y - 1.3) / 18.5, 1.6)); P(box(r, 0x14181b, 0.5, 0.95, 0.12, Math.sin(a) * (rr + 0.01), y, Math.cos(a) * (rr + 0.01), 0, a)); }
  // the keeper's cottage against the foot of it, slate roof, a chimney, one window with a lamp in it
  P(box(r, WH, 7, 3, 5, -6.6, 1.5, -0.5, 0, 0, 0, 0.1, (c, x, y) => { if (y < 0.6) c.multiplyScalar(0.7); })); P(pt(xf(slab([[-3, 0], [3, 0], [0, 2]], null, 7.4), -6.6, 3, -0.5, 0, HP), 0x3a3e44, r, 0.16)); P(box(r, 0x5a5650, 0.7, 1.5, 0.7, -8.6, 4.6, -0.5)); P(box(r, 0x231d18, 0.9, 1.9, 0.08, -5.2, 0.95, 2.02)); P(box(r, 0x14181b, 0.9, 0.9, 0.06, -9, 1.8, 2.01));
  G.push(pt(xf(new THREE.PlaneGeometry(0.9, 0.9), -7.4, 1.8, 2.02), 0xd9a04a, r, 0.2, null, 1)); for (let k = 0; k < 2; k++) G.push(pt(xf(new THREE.PlaneGeometry(0.03, 0.9), -7.4, 1.8, 2.025, 0, 0, k * HP), 0x231d18, r, 0, null, 1));
  for (let k = 0; k < 16; k++) { const a = r() * TAU, d = 5 + r() * 5; P(blob(r, 0x55524c, 1 + r() * 1.6, Math.cos(a) * d - (r() < 0.3 ? 5 : 0), 0.1, Math.sin(a) * d, 1.3, 0.55, 1, 1, 0.35, 0.3, (c, x, y) => { if (y > 0.5 && r() < 0.3) c.lerp(_c2.set(0x4f5a3c), 0.5); })); } // the rock it stands on
  const out = bake({ body: B, glow: G }); out.lamp = pt(new THREE.IcosahedronGeometry(0.85, 1).translate(0, 21.75, 0), 0xfff3cf, r, 0.1, null, 1); out.lamp.computeBoundingSphere(); return out;
}
export function lighthouse(opts = {}) {
  const o = prop(), g = o.take('lighthouse', lighthouseGeo); o.mesh(g.body, M.body); o.mesh(g.glow, M.glow, o.group, false); const lm = glowMat(o, 0x0b0c0d); o.mesh(g.lamp, lm, o.group, false);
  const head = o.head = new THREE.Group(); head.position.set(0, 21.75, 0); o.group.add(head); const cones = [0, 1].map((i) => { const c = makeLightCone(opts.reach || 150, opts.spread || 9, 0xfff0c4); c.rotation.y = i * Math.PI; c.rotation.x = 0.035; head.add(c); o.own.push(c.geometry, c.material); c.visible = false; return c; });
  o.lit = false; o.level = 0; o.period = opts.period || 20; o.lights.push({ p: new THREE.Vector3(0, 21.75, 0), color: 0xfff0c4, level: 0 }, { p: new THREE.Vector3(-7.4, 1.8, 2.4), color: 0xd9a04a, level: 0.4 });
  o.colliders.push(col(0, 10, 0, 3.6, 10.5, 3.6), col(-6.6, 2, -0.5, 3.5, 2.5, 2.5), col(0, 0.6, 4.9, 1.1, 0.6, 0.9)); o.door = new THREE.Vector3(0, 1.3, 5.6); o.lampRoom = new THREE.Vector3(0, 20.5, 0);
  o.setLit = (on) => { o.lit = !!on; }; // comes up over two seconds, like a mantle catching; never snaps
  o.beamDir = (out) => out.set(0, 0, 1).transformDirection(head.matrixWorld); // where beam 0 points just now (the other is opposite)
  o.update = (dt, t) => { o.level += clamp((o.lit ? 1 : 0) - o.level, -dt * 0.5, dt * 0.5); const k = o.level * o.level; lm.color.setScalar(0.045 + k * 1.1); o.lights[0].level = k; head.rotation.y = t * TAU / o.period; for (const c of cones) { c.visible = k > 0.003; c.material.uniforms.power.value = k * 1.15; } };
  if (opts.lit) { o.lit = true; o.level = 1; } return o;
}

// A bell is a shell with thickness (outside walked up to the crown, inside walked back down to the lip). bronze: gone green where rain sits.
function bellParts(r, R, cracked) {
  const H = R * 1.5, out = [], br = (c, x, y, z) => { if (r() < 0.28) c.lerp(_c2.set(0x3f6f62), 0.3 + r() * 0.35); if (y > -R * 0.2) c.multiplyScalar(0.8); }, O = [[1, 0], [0.94, 0.07], [0.8, 0.3], [0.66, 0.62], [0.58, 0.95], [0.55, 1.2], [0.5, 1.36], [0.3, 1.48], [0, 1.5]], I = [[0, 1.4], [0.28, 1.38], [0.45, 1.25], [0.5, 0.95], [0.59, 0.6], [0.74, 0.28], [0.9, 0.04], [1, 0]];
  out.push(pt(lathe(O.map((p) => [p[0] * R, p[1] * R - H]), 16), 0x7a6a44, r, 0.14, br), pt(lathe(I.map((p) => [p[0] * R, p[1] * R - H]), 16), 0x3a3222, r, 0.14)); for (const y of [0.1, 0.95, 1.22]) out.push(tor(r, 0x7a6a44, (y < 0.5 ? 0.93 : 0.565) * R, 0.022 * R, 0, y * R - H, 0, HP, 0, 0, 16, 4));
  for (let k = 0; k < 3; k++) out.push(tor(r, 0x5a4e34, 0.16 * R, 0.045 * R, 0, 0.06 * R, 0, 0, k * 1.05, 0, 8, 4, Math.PI)); // the canons it hangs by
  if (cracked) { let x = 0.1, y = 0.0; for (let k = 0; k < 7; k++) { const nx = x + (r() - 0.4) * 0.16, ny = y + 0.13 + r() * 0.06, prf = (v) => (v < 0.3 ? 1 - v * 0.67 : v < 0.62 ? 0.8 - (v - 0.3) * 0.44 : 0.66 - (v - 0.62) * 0.24), a = Math.atan2(nx - x, ny - y), ym = (y + ny) / 2, rr = prf(ym) * R + 0.012 * R; out.push(box(r, 0x0c0b0a, (0.07 - k * 0.007) * R, Math.hypot(nx - x, ny - y) * R * 1.15, 0.03 * R, (x + nx) / 2 * R * 0.5, ym * R - H, Math.sqrt(Math.max(0, rr * rr - Math.pow((x + nx) / 2 * R * 0.5, 2))), -0.5, 0, -a * 0.5)); x = nx; y = ny; } out.push(pt(xf(new THREE.ConeGeometry(0.14 * R, 0.3 * R, 3), 0.05 * R, 0.13 * R - H, 1.0 * R, 0, 0, Math.PI), 0x0c0b0a, r, 0)); }
  return out;
}
const clapperParts = (r, R) => [cyl(r, 0x2a2a2c, 0.03 * R, 0.03 * R, R * 1.05, 5, 0, -R * 0.62, 0), pt(xf(new THREE.IcosahedronGeometry(0.13 * R, 1), 0, -R * 1.18, 0, 0, 0, 0, 1, 1.3, 1), 0x2a2a2c, r)];
// what every swinging bell here shares: a damped pendulum on two axes (the church bell uses one), a clapper that lags it and
// strikes the sound-bow. onStrike(worldPos, loudness 0..1) is the director's cue for the note. Nothing here makes a sound.
function swinger(o, bell, clap, R, opts = {}) {
  const S = { th: [0, 0], om: [0, 0], ph: [0, 0], po: [0, 0], cool: 0, w2: opts.w2 || 9.81 / (R * 1.6), damp: opts.damp === undefined ? 0.35 : opts.damp, axes: opts.axes || 1, lim: opts.lim || 0.36, sp: new THREE.Vector3() }; o.swing = S; o.onStrike = null;
  o.kick = (ix = 1, iz = 0) => { S.om[0] += ix; if (S.axes > 1) S.om[1] += iz; };
  S.step = (dt) => { const n = dt > 0.02 ? 2 : 1, h = Math.min(dt, 0.066) / n; S.cool -= dt; for (let s = 0; s < n; s++) for (let a = 0; a < S.axes; a++) { S.om[a] += (-S.w2 * Math.sin(S.th[a]) - S.damp * S.om[a]) * h; S.th[a] += S.om[a] * h; S.po[a] += (-S.w2 * 2.6 * Math.sin(S.ph[a]) - 0.25 * S.po[a]) * h; S.ph[a] += S.po[a] * h; const d = S.ph[a] - S.th[a];
    if (Math.abs(d) > S.lim) { const v = Math.abs(S.po[a] - S.om[a]); S.ph[a] = S.th[a] + Math.sign(d) * S.lim; S.po[a] = S.om[a]; if (v > 0.25 && S.cool <= 0) { S.cool = 0.3; if (o.onStrike) { bell.updateWorldMatrix(true, false); o.onStrike(bell.localToWorld(S.sp.set(0, -R * 1.3, 0)), Math.min(1, v / 2.2)); } } } }
    bell.rotation.x = S.th[0]; bell.rotation.z = S.th[1]; clap.rotation.x = S.ph[0] - S.th[0]; clap.rotation.z = S.ph[1] - S.th[1]; };
  return S;
}
function churchBellGeo() {
  const r = rnd(670), B = [], W = 0x4a3a2a, P = (g) => B.push(g), R = 0.72, top = 2.75, out = {};
  for (const sx of [1, -1]) { for (const sz of [1, -1]) P(tub(r, W, [[sx * 1.25, 0, sz * 1.15], [sx * 1.25, top, sz * 0.12]], 0.09, 4, 1, 0.25)); P(box(r, W, 0.2, 0.2, 2.6, sx * 1.25, 0.1, 0)); P(box(r, W, 0.16, 0.16, 1.3, sx * 1.25, 1.4, 0)); P(box(r, 0x24272a, 0.22, 0.2, 0.34, sx * 1.25, top, 0)); } P(box(r, W, 2.7, 0.2, 0.2, 0, 0.1, 1.15)); P(box(r, W, 2.7, 0.2, 0.2, 0, 0.1, -1.15)); P(tub(r, 0x8a7a5a, [[1.02, top - 0.95, 0.9], [1.02, 0.9, 0.95], [1.02, 0.35, 0.9]], 0.022, 4, 5)); out.frame = bake({ a: B }).a;
  const H = [], hr = rnd(671); H.push(box(hr, W, 2.3, 0.34, 0.36, 0, 0.2, 0, 0, 0, 0, 0.2)); for (const sx of [1, -1]) H.push(cyl(hr, 0x24272a, 0.05, 0.05, 0.5, 6, sx * 1.2, 0.02, 0, 0, 0, HP)); H.push(...[0.25, -0.25].map((x) => box(hr, 0x24272a, 0.05, 0.5, 0.42, x, 0.12, 0)));
  H.push(pt(xf(new THREE.TorusGeometry(0.95, 0.035, 4, 18), 1.02, 0, 0, 0, HP), W, hr, 0.2)); for (let k = 0; k < 4; k++) H.push(box(hr, W, 0.04, 1.9, 0.05, 1.02, 0, 0, k * Math.PI / 4)); out.stock = bake({ a: H }).a; // headstock, gudgeons, straps, the wheel the rope runs on
  out.bell = bake({ a: bellParts(rnd(672), R, false) }).a; out.clap = bake({ a: clapperParts(rnd(673), R) }).a; out.R = R; out.top = top; return out;
}
// A bell in a timber frame that can stand on the ground or in a tower (opts.frame === false leaves the frame out, to hang it in a belfry).
// toll() swings it once; setTolling(true) keeps it going.
export function churchBell(opts = {}) {
  const o = prop(), g = o.take('churchbell', churchBellGeo); if (opts.frame !== false) { o.mesh(g.frame, M.body); o.colliders.push(col(0, 1.4, 0, 1.4, 1.5, 1.2)); }
  const bell = o.bell = new THREE.Group(), clap = new THREE.Group(); bell.position.set(0, g.top, 0); o.group.add(bell); o.mesh(g.stock, M.body, bell); o.mesh(g.bell, M.metal, bell); clap.position.set(0, -0.1 * g.R, 0); bell.add(clap); o.mesh(g.clap, M.metal, clap);
  const S = swinger(o, bell, clap, g.R, { w2: 5.5, damp: 0.22 }); let tolling = false, amp = 0.95; o.toll = (k = 1) => { o.kick((S.om[0] < 0 ? -1 : 1) * 2.1 * k); }; o.setTolling = (on, a = 0.95) => { tolling = !!on; amp = a; if (on && Math.abs(S.om[0]) < 0.2) o.toll(0.8); };
  o.update = (dt) => { if (tolling && Math.abs(S.th[0]) < 0.06 && Math.abs(S.om[0]) < amp * 2.2) S.om[0] += Math.sign(S.om[0] || 1) * 0.9 * dt * 12; S.step(dt); }; return o;
}
// THE BELLMAN'S BELL: a cracked tenor torn out of a tower with half its headstock, a strap and a length of rope still on it, to hang
// in a Gleaner's basket ribs. Origin is the point it hangs from; add `group` to the machine's hull and call kick(ix, iz) on each
// footfall (about 0.6-1.2) so it swings as the machine walks. Its toll is irregular because its swing is. opts.scale: 1 = 1.25 m across the mouth.
function bellmanGeo() {
  const r = rnd(680), R = 0.62, T = [], out = {}, W = 0x3d3024; T.push(...bellParts(r, R, true));
  T.push(pt(xf(jit(new THREE.BoxGeometry(1.5, 0.3, 0.32, 5, 1, 1), r, 0.07), 0.12, 0.2, 0, 0, 0.1, 0.12), W, r, 0.3, (c, x) => { if (Math.abs(x) > 0.6) c.lerp(_c2.set(0xb39a72), 0.5); })); for (const [x, s] of [[0.88, 1], [-0.66, -1]]) for (let k = 0; k < 3; k++) T.push(pt(xf(new THREE.ConeGeometry(0.05, 0.3 + r() * 0.25, 3), x + s * 0.12, 0.2 + (k - 1) * 0.08 + x * 0.12, (k - 1) * 0.09, 0, 0, -s * HP + (r() - 0.5) * 0.5), 0xb39a72, r, 0.3)); // the headstock, broken short both ends, splinters
  for (const x of [0.22, -0.2]) T.push(pt(xf(new THREE.TorusGeometry(0.24, 0.022, 4, 10), x, 0.16, 0, 0, HP, 0, 1, 1.25, 1), 0x24272a, r, 0.2)); T.push(tub(r, 0x24272a, [[0.3, 0.3, 0.1], [0.55, 0.62, 0.25], [0.3, 0.95, 0.05], [0.05, 1.15, -0.1]], 0.03, 4, 8, 0.2, null, 0.4)); T.push(tub(r, 0x24272a, [[-0.35, 0.3, -0.1], [-0.6, 0.7, -0.3], [-0.2, 1.0, 0], [0.05, 1.15, -0.1]], 0.03, 4, 8, 0.2, null, 0.4)); // straps wrenched open, twisted up to the hang point
  out.bell = bake({ a: T }).a; out.clap = bake({ a: clapperParts(rnd(681), R) }).a;
  const Rp = [], rr = rnd(682); Rp.push(tub(rr, 0x8a7a5a, [[0, 0, 0], [0.05, -0.5, 0.06], [-0.04, -1.1, 0], [0.06, -1.7, -0.05], [0, -2.2, 0.04]], (t) => 0.028 - t * 0.008, 4, 10)); for (let k = 0; k < 5; k++) Rp.push(tub(rr, 0x9a8a68, [[0, -2.15, 0.04], [(rr() - 0.5) * 0.2, -2.4 - rr() * 0.15, (rr() - 0.5) * 0.2]], 0.008, 3, 1)); Rp.push(cyl(rr, 0x7a2a24, 0.045, 0.045, 0.5, 6, 0, -1.2, 0)); out.rope = bake({ a: Rp }).a; out.R = R; return out; // the rope, sally and all, frayed where it parted
}
export function bellmanBell(opts = {}) {
  const o = prop(), g = o.take('bellman', bellmanGeo), sc = clamp(opts.scale || 1, 0.3, 3), bell = o.bell = new THREE.Group(), clap = new THREE.Group(), rope = new THREE.Group(); o.group.add(bell); bell.scale.setScalar(sc); bell.position.y = -1.15 * sc; // (the straps reach up to the origin)
  o.mesh(g.bell, M.metal, bell); clap.position.set(0, -0.06, 0); bell.add(clap); o.mesh(g.clap, M.metal, clap); rope.position.set(-0.55, 0.2, 0.1); bell.add(rope); o.mesh(g.rope, M.body, rope);
  const S = swinger(o, bell, clap, g.R, { w2: 7.5, damp: 0.3, axes: 2, lim: 0.17 }); let rx = 0, rz = 0; o.radius = g.R * sc; o.mouth = new THREE.Vector3(0, -(1.15 + g.R * 1.5) * sc, 0);
  o.toll = (k = 1) => { o.kick(1.5 * k * (S.th[0] > 0 ? -1 : 1), 0.5 * k * (S.th[1] > 0 ? -1 : 1)); };
  o.update = (dt) => { S.step(dt); rx += (-S.th[0] * 1.6 - rx) * Math.min(1, dt * 2.2); rz += (-S.th[1] * 1.6 - rz) * Math.min(1, dt * 2.2); rope.rotation.x = rx; rope.rotation.z = rz; }; return o;
}

// rowing boats, all of them two instanced meshes: hulls, and oars (four a boat). Each boat is steered by the caller (setBoat) and
// pulls at its own rate (setRowing: strokes a second, 0 = oars trailing). crewSlots are in the boat's own space; slotWorld() places a figure.
const BOAT = { L: 7.4, B: 1.05, oars: [[0.98, -1.5], [-0.98, -0.5], [0.98, 0.5], [-0.98, 1.5]] };
function boatGeo() {
  const r = rnd(690), P = [], N = 14, hb = (s) => Math.max(0.03, BOAT.B * Math.pow(Math.sin(Math.PI * clamp(s * 0.96 + 0.02, 0, 1)), 0.55)), sh = (s) => 0.62 + 0.4 * Math.pow(Math.abs(s - 0.5) * 2, 2.2), HALF = [[1, 1], [0.93, 0.45], [0.62, 0.08], [0, 0]], so = [], si = [], rp = [], rs = [];
  for (let i = 0; i <= N; i++) { const s = i / N, z = (s - 0.5) * BOAT.L, h = hb(s), top = sh(s), ro = [], ri = []; for (let k = 0; k < 7; k++) { const j = k < 4 ? k : 6 - k, sg = k < 3 ? 1 : k > 3 ? -1 : 0; ro.push([sg * HALF[j][0] * h, HALF[j][1] * top, z]); ri.push([sg * Math.max(0, HALF[j][0] * h - 0.06), j === 3 ? 0.16 : HALF[j][1] * top + (j === 0 ? 0 : 0.07), z * 0.985]); } so.push(ro); si.push(ri.slice().reverse()); rp.push([ro[0], ri[0]]); rs.push([ri[6], ro[6]]); }
  P.push(pt(loft(so, false), 0xb9b6ab, r, 0.12, (c, x, y) => { if (y > 0.5) c.set(0x33434e).multiplyScalar(0.8 + r() * 0.3); else if (y < 0.14) c.set(0x4e2a22); else if (r() < 0.15) c.lerp(_c2.set(0x77736c), 0.5); }), pt(loft(si, false), 0x6a5a44, r, 0.16), pt(loft(rp, false), 0x33434e, r, 0.1), pt(loft(rs, false), 0x33434e, r, 0.1));
  for (const z of [-1.5, -0.5, 0.5, 1.5]) P.push(box(r, 0x7a6a50, hb(z / BOAT.L + 0.5) * 1.86, 0.05, 0.26, 0, 0.5, z)); P.push(box(r, 0x7a6a50, 1.2, 0.05, 1.0, 0, 0.5, -2.75), box(r, 0x7a6a50, 0.9, 0.05, 0.8, 0, 0.55, 2.9), box(r, 0x5a4a36, 0.05, 0.75, 0.5, 0, 0.3, -BOAT.L / 2 - 0.2), box(r, 0x5a4a36, 0.04, 0.04, 0.9, 0, 0.95, -BOAT.L / 2 + 0.2)); // thwarts, stern sheets, bow sheets, rudder and tiller
  for (const [x, z] of BOAT.oars) P.push(box(r, 0x24272a, 0.05, 0.12, 0.08, x * hb(z / BOAT.L + 0.5) / BOAT.B * 0.98, sh(z / BOAT.L + 0.5) + 0.05, z)); P.push(box(r, 0x4a3d2c, 0.5, 0.3, 0.4, 0.2, 0.3, 2.2), blob(r, 0x7b7466, 0.25, -0.3, 0.3, -2.2, 1.3, 0.7, 1, 1, 0.3));
  const out = { hull: bake({ a: P }).a }, O = [], or = rnd(691); O.push(cyl(or, 0x9a8a68, 0.028, 0.035, 3.5, 5, 0.85, 0, 0, 0, 0, HP), box(or, 0x9a8a68, 0.75, 0.025, 0.16, 2.75, 0, 0), cyl(or, 0x4a3d2c, 0.045, 0.045, 0.3, 5, -0.8, 0, 0, 0, 0, HP)); out.oar = bake({ a: O }).a; return out; // an oar: loom along +X from the rowlock at the origin, blade outboard
}
export function lifeboats(n = 3) {
  n = clamp(n | 0, 1, 8); const o = prop(), g = o.take('boat', boatGeo), hulls = new THREE.InstancedMesh(g.hull, M.body, n), oars = new THREE.InstancedMesh(g.oar, M.body, n * 4); for (const m of [hulls, oars]) { m.castShadow = true; m.frustumCulled = false; o.group.add(m); o.own.push(m); }
  const B = o.boats = [], pr = rnd(692); for (let i = 0; i < n; i++) B.push({ x: (i - (n - 1) / 2) * 6.5, z: (i % 2) * 2, yaw: 0, rate: 0, ph: pr() * TAU, bob: pr() * TAU, y: 0, m: new THREE.Matrix4() });
  o.crewSlots = []; for (let i = 0; i < n; i++) { BOAT.oars.forEach(([x, z], k) => o.crewSlots.push({ boat: i, x: -x * 0.25, y: 0.52, z: z - 0.05, yaw: Math.PI, role: 'oar', oar: k, pose: 'sit' })); o.crewSlots.push({ boat: i, x: 0, y: 0.52, z: -2.9, yaw: 0, role: 'cox', pose: 'sit' }); for (const [x, z] of [[0.3, -2.4], [-0.3, 2.7], [0.25, 3.1], [-0.35, -1.0]]) o.crewSlots.push({ boat: i, x, y: 0.52, z, yaw: 0, role: 'passenger', pose: 'sit' }); }
  o.setBoat = (i, x, z, yaw = 0) => { const b = B[i]; if (b) { b.x = x; b.z = z; b.yaw = yaw; } }; o.setRowing = (i, rate) => { if (i < 0) { for (const b of B) b.rate = rate; } else if (B[i]) B[i].rate = rate; };
  // a slot's place in the world: out (Vector3) gets the position, the return is the yaw to face
  o.slotWorld = (s, out) => { const b = B[s.boat]; out.set(s.x, s.y + b.y, s.z).applyMatrix4(b.m).applyMatrix4(o.group.matrixWorld); return b.yaw + s.yaw + o.group.rotation.y; };
  o.update = (dt, t) => { for (let i = 0; i < n; i++) { const b = B[i]; b.ph += dt * b.rate * TAU; b.y = Math.sin(t * 1.1 + b.bob) * 0.07; _e.set(Math.sin(t * 0.9 + b.bob) * 0.03 - (b.rate > 0 ? Math.max(0, Math.sin(b.ph)) * 0.015 : 0), b.yaw, Math.sin(t * 1.3 + b.bob * 2) * 0.05, 'YXZ'); b.m.compose(_v.set(b.x, b.y - 0.1, b.z), _q.setFromEuler(_e), ONE); hulls.setMatrixAt(i, b.m);
    for (let k = 0; k < 4; k++) { const [ox, oz] = BOAT.oars[k], side = ox > 0 ? 1 : -1, row = b.rate > 0.01, sw = row ? Math.cos(b.ph) * 0.6 : -0.95, dip = row ? (Math.sin(b.ph) > 0 ? -0.2 - 0.08 * Math.sin(b.ph) : 0.06) : -0.12; _e.set(0, (side > 0 ? 0 : Math.PI) + side * sw, dip, 'YXZ'); _m2.compose(_w.set(ox, 0.86, oz), _q2.setFromEuler(_e), ONE); _m.multiplyMatrices(b.m, _m2); oars.setMatrixAt(i * 4 + k, _m); } }
    hulls.instanceMatrix.needsUpdate = oars.instanceMatrix.needsUpdate = true; };
  o.update(0, 0); return o;
}

// a timber pier running out along +Z from the shore at z = 0: piled bents every four metres with a clear way through underneath, a
// planked deck with boards missing (light comes through), rails, lamps, a shelter and bollards on the head, and a stair down the +X
// side to a landing at the water. opts.deckY: height of the deck above the prop's origin (the origin is the water/ground line).
function pierGeo(len, deckY) {
  const r = rnd(700 + len), B = [], G = [], P = (g) => B.push(g), W = 0x4a3f33, PL = 0x6a5e4e, hw = 1.9, bays = Math.round(len / 4), wet = (c, x, y) => { if (y < 0.5) c.lerp(_c2.set(0x1f2a22), 0.6); else if (y < 0.9 && r() < 0.5) c.lerp(_c2.set(0x8a8a7a), 0.3); };
  for (let i = 0; i <= bays; i++) { const z = i * 4, head = i >= bays - 1, w = head ? hw + 1.6 : hw; for (const sx of [1, -1]) P(cyl(r, W, 0.16, 0.19, deckY + 3.2, 7, sx * (w - 0.3), (deckY - 3.2) / 2 - 0.1, z, 0, 0, sx * 0.03, 0.2, wet)); P(box(r, W, w * 2, 0.22, 0.22, 0, deckY - 0.25, z)); if (i % 2 === 0) { P(tub(r, W, [[-(w - 0.3), deckY - 0.4, z], [w - 0.3, 0.5, z]], 0.07, 4, 1, 0.2)); P(tub(r, W, [[w - 0.3, deckY - 0.4, z + 0.1], [-(w - 0.3), 0.5, z + 0.1]], 0.07, 4, 1, 0.2)); } }
  for (const sx of [1, -1]) P(box(r, W, 0.2, 0.26, len, sx * (hw - 0.35), deckY - 0.26, len / 2)); P(box(r, W, 0.2, 0.26, len, 0, deckY - 0.26, len / 2));
  const stairZ = 8, gaps = []; for (let z = 0.13; z < len + 0.1; z += 0.26) { const i = Math.round(z / 0.26), head = z > (bays - 1) * 4 - 0.5, w = head ? hw + 1.6 : hw; if (i > 12 && !head && (i % 17 === 5 || i % 23 === 9 || (i % 31 === 14))) { gaps.push(z); continue; } P(box(r, PL, w * 2 - (r() < 0.1 ? 0.3 : 0), 0.05, 0.225, (r() - 0.5) * 0.06, deckY - 0.1, z, 0, (r() - 0.5) * 0.02, 0, 0.3)); }
  // rails both sides, open where the stair goes down; lamps every sixteen metres
  for (const sx of [1, -1]) { for (let z = 0; z <= (bays - 1) * 4; z += 2) { if (sx > 0 && z > stairZ - 0.5 && z < stairZ + 1.5) continue; P(box(r, W, 0.09, 1.1, 0.09, sx * (hw - 0.06), deckY + 0.47, z)); } for (const [a, b] of sx > 0 ? [[0, stairZ - 1], [stairZ + 2, (bays - 1) * 4]] : [[0, (bays - 1) * 4]]) for (const h of [0.55, 1.0]) P(box(r, W, 0.07, 0.07, b - a, sx * (hw - 0.06), deckY - 0.08 + h, (a + b) / 2)); }
  for (let z = 6; z < len - 6; z += 16) { const sx = (z / 16) % 2 < 1 ? -1 : 1; P(cyl(r, 0x2b2d30, 0.04, 0.06, 2.9, 6, sx * (hw - 0.06), deckY + 1.4, z)); P(tub(r, 0x2b2d30, [[sx * (hw - 0.06), deckY + 2.85, z], [sx * (hw - 0.2), deckY + 3.1, z], [sx * (hw - 0.55), deckY + 3.05, z]], 0.03, 4, 5)); P(pt(xf(domeG(8, 3), sx * (hw - 0.55), deckY + 2.86, z, 0, 0, 0, 0.26, 0.18, 0.26), 0x2b2d30, r)); G.push(pt(xf(new THREE.IcosahedronGeometry(0.11, 0), sx * (hw - 0.55), deckY + 2.82, z), 0xffd9a0, r, 0, null, 1)); }
  // the stair: a flight down the outside to a landing just above the water
  { const n = Math.max(3, Math.round((deckY - 0.3) / 0.2)), x = hw + 0.55; for (let k = 0; k < n; k++) P(box(r, PL, 1.0, 0.05, 0.3, x, deckY - 0.1 - (k + 1) * (deckY - 0.3) / n, stairZ + 0.5 + k * 0.3, 0, 0, 0, 0.3)); const ze = stairZ + 0.5 + n * 0.3; P(box(r, PL, 1.6, 0.06, 2.2, x + 0.2, 0.22, ze + 0.9)); for (const z of [stairZ + 0.4, ze + 0.1, ze + 1.9]) P(cyl(r, W, 0.1, 0.12, deckY + 2.4, 6, x + 0.55, (deckY - 2.4) / 2 + 0.3, z, 0, 0, 0, 0.2, wet)); P(tub(r, W, [[x + 0.55, deckY + 0.9, stairZ + 0.4], [x + 0.55, 1.2, ze + 0.1]], 0.04, 4, 1)); P(box(r, PL, 1.0, 0.05, 1.0, x, deckY - 0.1, stairZ)); }
  // the head: a shelter with a bench, two bollards, a life-ring on its board
  { const z = len - 3.2; P(box(r, 0x5a5448, 3.4, 2.2, 0.08, -1.2, deckY + 1.05, z - 1.3)); for (const sx of [1, -1]) P(box(r, 0x5a5448, 0.08, 2.2, 1.6, -1.2 + sx * 1.7, deckY + 1.05, z - 0.5)); P(box(r, 0x34383b, 3.8, 0.08, 2.2, -1.2, deckY + 2.2, z - 0.45, 0.12)); P(box(r, PL, 3.2, 0.06, 0.4, -1.2, deckY + 0.42, z - 1.0)); for (const x of [2.6, -3.0]) P(lat(r, 0x24272a, [[0, 0], [0.2, 0], [0.16, 0.35], [0.24, 0.42], [0.24, 0.5], [0, 0.55]], 8, x, deckY - 0.07, len - 0.6)); P(box(r, 0xc9c4b4, 0.7, 0.9, 0.05, 2.4, deckY + 1.2, z - 1.3)); P(tor(r, 0xb9412a, 0.26, 0.07, 2.4, deckY + 1.2, z - 1.25, 0, 0, 0, 12, 5)); for (const x of [2.1, 2.7]) P(box(r, W, 0.08, 1.7, 0.08, x, deckY + 0.8, z - 1.33)); }
  const out = bake({ body: B, glow: G }); out.gaps = gaps; out.stair = [hw + 0.55, stairZ, Math.max(3, Math.round((deckY - 0.3) / 0.2))]; return out;
}
export function pier(len = 48, opts = {}) {
  len = clamp(Math.round(len / 4) * 4, 16, 160); const deckY = clamp(opts.deckY === undefined ? 1.7 : opts.deckY, 0.6, 4), o = prop(), g = o.take(`pier|${len}|${deckY}`, () => pierGeo(len, deckY), false); o.mesh(g.body, M.body); if (g.glow) o.mesh(g.glow, M.glow, o.group, false);
  o.len = len; o.deckY = deckY; o.gaps = g.gaps; // z of each missing board: where a ray from above comes through as a bar of light
  o.walk = { y: deckY, x0: -1.84, x1: 1.84, z0: 0, z1: len }; o.under = { y: 0, x0: -1.5, x1: 1.5, z0: 2, z1: len - 9, headroom: deckY - 0.4 }; o.stair = { top: new THREE.Vector3(g.stair[0], deckY, g.stair[1]), foot: new THREE.Vector3(g.stair[0] + 0.2, 0.25, g.stair[1] + 0.5 + g.stair[2] * 0.3 + 0.9) }; o.head = new THREE.Vector3(0, deckY, len - 1.5);
  for (let z = 6; z < len - 6; z += 16) o.lights.push({ p: new THREE.Vector3(((z / 16) % 2 < 1 ? -1 : 1) * 1.35, deckY + 2.8, z), color: 0xffd9a0, level: 0.7 });
  for (let z = 0; z <= len; z += 4) for (const sx of [1, -1]) o.colliders.push(col(sx * 1.6, 0, z, 0.2, deckY, 0.2)); for (const sx of [1, -1]) o.colliders.push({ ...col(sx * 1.84, deckY + 0.5, (len - 4) / 2, 0.06, 0.55, (len - 4) / 2), deck: true }); o.colliders.push({ ...col(-1.2, deckY + 1, len - 4.5, 1.8, 1.1, 0.1), deck: true }); return o;
}

// ================================================================== 7. THE CELLAR
// Dressing for the ruined house you hide in, as separate pieces in one default arrangement (a room about 6 x 5 m, origin at the
// middle of the floor, the pit side is +Z): move, turn or hide any piece (o.pieces.x.group); colliders are listed per piece
// (in that piece's own space) and all together in o.colliders for the default arrangement.
function cellarGeo() {
  const out = {}, BR = [0x6a4a3c, 0x74513f, 0x5e4034, 0x7d5a48, 0x553a30];
  { // the front wall with the crack: laid brick by brick so the slot is ragged the way a real hole is; a dark core behind the faces
    const r = rnd(710), B = [], w = 3.4, h = 2.5, th = 0.34, bw = 0.225, bh = 0.075, slotY = 1.56, inSlot = (x, y) => Math.abs(y - slotY - Math.sin(x * 7) * 0.02) < 0.075 + 0.03 * Math.cos(x * 5) && Math.abs(x + 0.05) < 0.5 + 0.06 * Math.sin(y * 40);
    for (let c = 0; c < Math.round(h / bh); c++) { const y = c * bh + bh / 2, off = (c % 2) * bw / 2; for (let x = -w / 2 + off; x < w / 2 - 0.01; x += bw) { const cx = x + bw / 2; if (inSlot(cx, y) || inSlot(cx - 0.08, y) || inSlot(cx + 0.08, y)) continue; const top = h - 0.25 - 0.35 * Math.max(0, Math.sin(cx * 1.9 + 1)) - (cx > 0.9 ? (cx - 0.9) * 0.9 : 0); if (y > top) continue; const hdr = (c % 6 === 5); B.push(box(r, BR[Math.floor(r() * 5)], Math.min(bw, w / 2 - x) - 0.012, bh - 0.012, th + (r() - 0.5) * 0.02, x + Math.min(bw, w / 2 - x) / 2, y, 0, 0, 0, 0, hdr ? 0.3 : 0.2, (cc, px, py) => { if (py < 0.4) cc.multiplyScalar(0.7); if (r() < 0.1) cc.lerp(_c2.set(0x1a1816), 0.5); })); } }
    const core = slab([[-w / 2, 0], [w / 2, 0], [w / 2, 1.2], [0.9, 2.2], [-w / 2, 2.2]], [[[-0.62, slotY - 0.13], [0.52, slotY - 0.13], [0.52, slotY + 0.13], [-0.62, slotY + 0.13]]], th - 0.03); B.push(pt(core, 0x2a2622, r, 0.2));
    for (let k = 0; k < 14; k++) B.push(box(r, BR[k % 5], 0.2, 0.07, 0.1, -1.6 + r() * 3.2, 0.04 + r() * 0.1, (r() < 0.5 ? 1 : -1) * (0.3 + r() * 0.5), r(), r() * 3, r())); B.push(blob(r, 0x5a5048, 0.5, 1.2, 0.05, -0.35, 1.6, 0.35, 0.8, 1, 0.3)); out.wall = bake({ a: B }).a; }
  { // what came down: joists, a slope of brick and plaster, laths
    const r = rnd(711), B = []; B.push(blob(r, 0x5d554c, 1.5, 0, 0, 0, 1.2, 0.75, 1.0, 1, 0.3, 0.3, (c) => { if (r() < 0.3) c.set(BR[Math.floor(r() * 5)]); else if (r() < 0.2) c.set(0xa9a498); }));
    for (const [x, y, z, rx, ry, rz, l] of [[0.2, 1.1, 0.1, 0.5, 0.3, 0.1, 3.8], [-0.7, 0.9, 0.4, 0.62, -0.2, -0.1, 3.4], [0.9, 0.75, -0.3, 0.38, 0.9, 0.05, 3.0], [-0.1, 0.5, 1.0, 0.1, 1.5, 0.2, 2.6]]) B.push(box(r, 0x3f3226, 0.11, 0.23, l, x, y, z, -rx, ry, rz, 0.25, (c, px, py, pz) => { if (r() < 0.15) c.lerp(_c2.set(0x0f0e0d), 0.7); }));
    for (let k = 0; k < 9; k++) B.push(box(r, 0x6a5a44, 0.04, 0.012, 0.8 + r() * 0.6, (r() - 0.5) * 2.6, 0.5 + r() * 0.7, (r() - 0.5) * 2, (r() - 0.5), r() * 3, (r() - 0.5))); for (let k = 0; k < 16; k++) B.push(box(r, BR[k % 5], 0.2, 0.07, 0.1, (r() - 0.5) * 3.6, 0.04, (r() - 0.5) * 3, r(), r() * 3, r())); B.push(box(r, 0x8a8478, 1.3, 0.03, 0.9, -1.2, 0.3, 0.9, 0.3, 0.6, 0.15)); out.beams = bake({ a: B }).a; }
  { // the scullery pump over its stone sink, a bucket under the spout; the handle is its own mesh
    const r = rnd(712), B = [], ST = 0x77736c, IR = 0x1f2a2c; B.push(box(r, ST, 1.1, 0.1, 0.6, 0, 0.62, 0), box(r, ST, 1.1, 0.2, 0.07, 0, 0.77, 0.265), box(r, ST, 1.1, 0.2, 0.07, 0, 0.77, -0.265), box(r, ST, 0.07, 0.2, 0.46, 0.515, 0.77, 0), box(r, ST, 0.07, 0.2, 0.46, -0.515, 0.77, 0), box(r, BR[0], 0.2, 0.6, 0.5, -0.4, 0.3, 0), box(r, BR[1], 0.2, 0.6, 0.5, 0.4, 0.3, 0));
    B.push(lat(r, IR, [[0, 0], [0.1, 0], [0.085, 0.6], [0.12, 0.66], [0.12, 0.95], [0.07, 1.02], [0, 1.03]], 9, -0.78, 0.6, 0, 0, 0, 0, 0.25, (c) => { if (r() < 0.2) c.lerp(_c2.set(0x6a4a34), 0.5); })); B.push(cyl(r, IR, 0.06, 0.07, 0.6, 7, -0.78, 0.3, 0)); B.push(tub(r, IR, [[-0.7, 1.38, 0], [-0.5, 1.42, 0], [-0.38, 1.3, 0]], 0.035, 5, 5)); B.push(box(r, IR, 0.05, 0.22, 0.05, -0.86, 1.68, 0));
    B.push(lat(r, 0x6f7a80, [[0, 0], [0.13, 0], [0.16, 0.28], [0.145, 0.28], [0.12, 0.03], [0, 0.03]], 9, -0.38, 0.67, 0.02)); out.pump = bake({ a: B }).a; const H = [], hr = rnd(713); H.push(tub(hr, IR, [[0, 0, 0], [-0.25, 0.1, 0], [-0.55, -0.1, 0], [-0.75, -0.42, 0]], (t) => 0.03 - t * 0.008, 5, 8)); H.push(cyl(hr, IR, 0.02, 0.02, 0.4, 4, 0.06, -0.2, 0)); out.handle = bake({ a: H }).a; }
  { // coal: a heap in its corner, the shovel stuck in it, a scuttle
    const r = rnd(714), B = []; B.push(pt(xf(jit(new THREE.IcosahedronGeometry(1, 2), r, 0.22), 0, 0, 0, 0, 0, 0, 1.35, 0.72, 1.05), 0x16171a, r, 0.5, (c, x, y, z, ny) => { if (r() < 0.1) c.set(0x3a3f48); })); for (let k = 0; k < 18; k++) { const a = r() * TAU, d = 1.1 + r() * 0.7; B.push(pt(xf(new THREE.IcosahedronGeometry(0.05 + r() * 0.06, 0), Math.cos(a) * d, 0.04, Math.sin(a) * d * 0.8), 0x16171a, r, 0.6)); }
    B.push(cyl(r, 0x5a4a36, 0.02, 0.02, 1.0, 5, 0.5, 0.95, 0.3, 0.3, 0, -0.35)); B.push(box(r, 0x2a2c2e, 0.24, 0.3, 0.03, 0.33, 0.42, 0.14, 0.3, 0, -0.35)); B.push(lat(r, 0x2a2c2e, [[0, 0], [0.14, 0], [0.2, 0.32], [0.185, 0.32], [0.125, 0.03], [0, 0.03]], 8, -1.5, 0, 0.7)); out.coal = bake({ a: B }).a; }
  { // pantry shelves: tins with their labels still on, jars, one shelf let go at one end
    const r = rnd(715), B = [], W = 0x5a4a36, TIN = [0x8e2c26, 0x2f5a7a, 0xc9b98a, 0x4a6a3a, 0xb9b6ae, 0xc47a2a]; for (const sx of [1, -1]) B.push(box(r, W, 0.05, 1.9, 0.32, sx * 0.85, 0.95, 0)); B.push(box(r, 0x4a3d2c, 1.75, 1.9, 0.02, 0, 0.95, -0.15));
    for (let s = 0; s < 4; s++) { const y = 0.3 + s * 0.45, drop = s === 2; B.push(box(r, W, 1.66, 0.03, 0.3, 0, y - (drop ? 0.16 : 0), 0, 0, 0, drop ? -0.2 : 0)); if (drop) { for (let k = 0; k < 4; k++) B.push(cyl(r, TIN[k], 0.045, 0.045, 0.11, 8, 0.5 + r() * 0.4, 0.05, 0.3 + r() * 0.5, HP, r() * 3)); continue; }
      for (let x = -0.72; x < 0.74;) { const t = r(), rad = 0.04 + r() * 0.015, hh = 0.1 + r() * 0.06; if (t < 0.72) { const cc = TIN[Math.floor(r() * 6)]; B.push(pt(xf(new THREE.CylinderGeometry(rad, rad, hh, 8, 3), x + rad, y + 0.015 + hh / 2, (r() - 0.5) * 0.1), 0x9a9c9e, r, 0.15, (c, px, py) => { const v = (py - y - 0.015) / hh; if (v > 0.2 && v < 0.8) c.set(cc).multiplyScalar(0.8 + r() * 0.3); })); if (s < 3 && r() < 0.25) B.push(cyl(r, TIN[Math.floor(r() * 6)], rad, rad, hh, 8, x + rad, y + 0.015 + hh * 1.5, 0)); } else if (t < 0.86) B.push(lat(r, 0x5d7468, [[0, 0], [0.05, 0], [0.055, 0.12], [0.035, 0.15], [0.035, 0.17], [0, 0.17]], 7, x + 0.055, y + 0.015, 0)); x += rad * 2 + 0.02 + (r() < 0.25 ? 0.12 : 0); } }
    out.shelves = bake({ a: B }).a; }
  { // a curtain on a pole, gathered: something between you and the gap
    const r = rnd(716), g = new THREE.PlaneGeometry(1.5, 2.05, 18, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), k = 0.5 - y / 2.05; p.setXYZ(i, x * (0.86 + 0.1 * k), y - 1.03, Math.sin(x * 19) * 0.045 * (0.5 + k) + Math.sin(x * 7 + 1) * 0.03 * k); }
    out.curtain = bake({ a: [pt(g, 0x5a3b3a, r, 0.1, (c, x, y) => { if (y < -1.8) c.multiplyScalar(0.6); else if (r() < 0.08) c.multiplyScalar(0.75); }, 0.7), cyl(r, 0x2a2622, 0.018, 0.018, 1.7, 5, 0, 0, 0, 0, 0, HP), box(r, 0x2a2622, 0.04, 0.1, 0.1, 0.84, 0, -0.04), box(r, 0x2a2622, 0.04, 0.1, 0.1, -0.84, 0, -0.04)] }).a; }
  { // the hatch to the coal cellar: frame let into the floor, and its leaf (own mesh, hinged along -X)
    const r = rnd(717), B = [], W = 0x4a3d2c; for (const s of [1, -1]) { B.push(box(r, W, 1.1, 0.06, 0.08, 0, 0.03, s * 0.46)); B.push(box(r, W, 0.08, 0.06, 0.84, s * 0.51, 0.03, 0)); } B.push(pt(new THREE.PlaneGeometry(0.94, 0.84).rotateX(-HP).translate(0, 0.012, 0), 0x050505, r, 0)); for (let k = 0; k < 4; k++) B.push(box(r, W, 0.5, 0.03, 0.12, 0.1, -0.02 - k * 0.001, -0.3 + k * 0.2, 0, 0, 0.5)); out.hatch = bake({ a: B }).a;
    const L = [], lr = rnd(718); for (let k = 0; k < 5; k++) L.push(box(lr, 0x5a4a36, 0.185, 0.035, 0.84, 0.095 + k * 0.19, 0, 0, 0, 0, 0, 0.3)); for (const z of [0.28, -0.28]) L.push(box(lr, 0x3f3226, 0.9, 0.03, 0.09, 0.47, -0.03, z)); L.push(tor(lr, 0x24272a, 0.06, 0.012, 0.8, 0.035, 0, HP, 0, 0, 8, 4)); out.leaf = bake({ a: L }).a; }
  return out;
}
export function cellarSet() {
  const o = prop(), g = o.take('cellar', cellarGeo), pc = o.pieces = {}, piece = (name, x, y, z, yaw, cols) => { const G = new THREE.Group(); G.position.set(x, y, z); G.rotation.y = yaw; o.group.add(G); pc[name] = { group: G, colliders: cols }; const c = Math.cos(yaw), s = Math.sin(yaw); for (const k of cols) o.colliders.push({ ...col(x + k.c[0] * c + k.c[2] * s, y + k.c[1], z - k.c[0] * s + k.c[2] * c, k.h[0], k.h[1], k.h[2], yaw + k.yaw), piece: name }); return G; };
  o.mesh(g.wall, M.body, piece('peepWall', 0, 0, 2.5, 0, [col(0, 1.1, 0, 1.7, 1.1, 0.2)])); o.mesh(g.beams, M.body, piece('beams', -1.9, 0, -1.3, 0.5, [col(0, 0.6, 0, 1.5, 0.6, 1.1)]));
  const pg = piece('pump', 2.2, 0, -1.9, -HP, [col(-0.1, 0.5, 0, 0.75, 0.5, 0.33)]); o.mesh(g.pump, M.body, pg); const handle = o.mesh(g.handle, M.body, pg); handle.position.set(-0.86, 1.76, 0);
  o.mesh(g.coal, M.body, piece('coal', -2.1, 0, 1.4, 0.3, [col(0, 0.35, 0, 1.2, 0.35, 0.9)])); o.mesh(g.shelves, M.body, piece('shelves', 2.72, 0, 0.6, -HP, [col(0, 0.95, 0, 0.9, 0.95, 0.18)]));
  const cg = piece('curtain', 0.3, 2.1, -2.3, 0, []); const cur = o.mesh(g.curtain, M.cloth, cg);
  const hg = piece('hatch', 0.6, 0, 0.3, 0, []); o.mesh(g.hatch, M.body, hg); const leaf = o.mesh(g.leaf, M.body, hg); leaf.position.set(-0.47, 0.06, 0);
  // the crack: stand at peep.eye and look along peep.dir; slot is its size, for the camera's mask
  o.peep = { eye: new THREE.Vector3(-0.05, 1.56, 2.5 - 0.42), dir: new THREE.Vector3(0, 0, 1), slot: { w: 0.95, h: 0.13, y: 1.56 } }; o.hatch = 0; o.onSqueal = null;
  let pumpT = 0, want = 0, sw = 0; o.pumpStroke = () => { if (pumpT <= 0) { pumpT = 1; if (o.onSqueal) o.onSqueal(pg.getWorldPosition(_u)); } }; o.setHatch = (v) => { want = clamp(v, 0, 1); }; o.rustle = (k = 1) => { sw = Math.min(1.5, sw + k); }; // rustle: something went past the curtain
  o.update = (dt, t) => { if (pumpT > 0) pumpT = Math.max(0, pumpT - dt / 1.1); handle.rotation.z = -Math.sin(pumpT * Math.PI) * 0.75; o.hatch += clamp(want - o.hatch, -dt * 0.9, dt * 0.9); leaf.rotation.z = o.hatch * 1.75; sw = Math.max(0, sw - dt * 0.6); cur.rotation.x = Math.sin(t * 0.7) * 0.012 + Math.sin(t * 2.9) * 0.05 * sw; cur.scale.x = 1 + Math.sin(t * 2.1) * 0.03 * sw; };
  return o;
}

// ================================================================== 8. THE HARVEST FRAME
// What stands over the pens: a keel of metal ribs like something's chest, a spine along the top, cradles hanging from it in two
// rows, each on its hook with its harness slack, pipes of slow light running from every cradle along the spine and down into a
// vat at each end. Nothing in it but the shape of what it is for. 16 m long (X), 9 wide, 8 high.
function harvestGeo() {
  const r = rnd(720), A = [], out = {}, AL = 0xd9d6d0, DK = 0x8f8d88, N = 7, xs = (i) => -8 + i * 16 / (N - 1), G = [[], [], []];
  for (let i = 0; i < N; i++) { const x = xs(i); for (const sz of [1, -1]) { A.push(tub(r, AL, [[x, 0, sz * 4.4], [x + 0.2, 2.6, sz * 4.5], [x, 5.6, sz * 3.3], [x - 0.15, 7.2, sz * 1.5], [x, 7.7, 0]], (t) => 0.3 - t * 0.14, 6, 10, 0.2, null, 0.7)); A.push(pt(xf(domeG(8, 3), x, 0, sz * 4.4, 0, 0, 0, 0.7, 0.3, 0.7), DK, r)); A.push(tub(r, DK, [[x, 6.6, sz * 2.3], [x, 6.2, sz * 2.0], [x, 5.85, sz * 1.95]], 0.09, 4, 4)); } A.push(pt(xf(new THREE.IcosahedronGeometry(0.55, 1), x, 7.75, 0, 0, 0, 0, 1, 0.8, 1), DK, r)); }
  A.push(tub(r, AL, [[-9.6, 7.3, 0], [-8, 7.75, 0], [0, 7.95, 0], [8, 7.75, 0], [9.6, 7.3, 0]], 0.33, 7, 16)); for (const sz of [1, -1]) A.push(tub(r, DK, [[-8, 5.6, sz * 3.3], [0, 5.75, sz * 3.35], [8, 5.6, sz * 3.3]], 0.1, 4, 8)); // the spine, and a stringer down each flank
  // vats: a shut bulb on three claws at each end, a collar where the pipes go in
  for (const sx of [1, -1]) { const x = sx * 10.2; A.push(lat(r, AL, [[0, 0.5], [1.2, 0.6], [1.95, 1.7], [1.8, 3.0], [1.0, 3.9], [0.55, 4.1], [0.55, 4.5], [0, 4.5]], 14, x, 0, 0, 0, 0, 0, 0.16, (c, px, py) => { if (py < 1.4) c.multiplyScalar(0.6); })); for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + 0.5; A.push(tub(r, DK, [[x + Math.cos(a) * 2.1, 0, Math.sin(a) * 2.1], [x + Math.cos(a) * 2.2, 1.0, Math.sin(a) * 2.2], [x + Math.cos(a) * 1.5, 1.5, Math.sin(a) * 1.5]], 0.16, 5, 6)); } A.push(tor(r, DK, 0.6, 0.1, x, 4.45, 0, HP, 0, 0, 12, 4)); A.push(tor(r, DK, 1.93, 0.07, x, 1.9, 0, HP, 0, 0, 18, 4));
    for (const sz of [1, -1]) G[2].push(pt(xf(new THREE.PlaneGeometry(0.16, 1.3), x - sx * 1.2, 2.3, sz * 1.5, 0, sx * -0.9 * sz + (sz < 0 ? Math.PI : 0)), 0xd8e88a, r, 0.2, null, 1)); G[2].push(pt(xf(new THREE.PlaneGeometry(0.16, 1.3), x - sx * 1.93, 2.3, 0, 0, -sx * HP), 0xd8e88a, r, 0.2, null, 1)); } // sight slits
  // pipes of light: two mains under the spine in twelve lengths each, a dropper to every cradle, the falls into the vats; three sets, lit in turn
  const lite = (c) => c.multiplyScalar(0.8 + r() * 0.3);
  for (const sz of [1, -1]) { for (let k = 0; k < 12; k++) { const x0 = -8 + k * 16 / 12, x1 = x0 + 16 / 12, ph = sz > 0 ? (k < 6 ? 5 - k : k - 6) % 3 : (k < 6 ? 5 - k : k - 6) % 3; G[(ph + 3) % 3].push(tub(r, 0xb8d86a, [[x0, 7.18, sz * 0.75], [x1, 7.18, sz * 0.75]], 0.07, 5, 1, 0.2, lite)); }
    for (const sx of [1, -1]) G[2].push(tub(r, 0xb8d86a, [[sx * 8, 7.18, sz * 0.75], [sx * 9.4, 6.6, sz * 0.5], [sx * 10.1, 5.4, sz * 0.2], [sx * 10.2, 4.5, 0]], 0.07, 5, 8, 0.2, lite)); }
  out.cx = []; for (let i = 0; i < N - 1; i++) for (const sz of [1, -1]) { const x = (xs(i) + xs(i + 1)) / 2; out.cx.push([x, 5.7, sz * 1.95]); const d = Math.abs(i - 2.5); G[Math.round(2.5 - d + 3) % 3].push(tub(r, 0xb8d86a, [[x, 7.18, sz * 0.75], [x, 6.6, sz * 1.5], [x, 5.9, sz * 1.9]], 0.035, 4, 5, 0.2, lite)); A.push(tub(r, DK, [[x - 16 / 12, 6.0, sz * 2.05], [x, 5.8, sz * 1.95], [x + 16 / 12, 6.0, sz * 2.05]], 0.07, 4, 6)); }
  out.frame = bake({ a: A }).a; for (let k = 0; k < 3; k++) out['g' + k] = bake({ a: G[k] }).a;
  // one cradle, hanging from the origin: hook, a drop-shaped cage of four ribs and two hoops, harness straps left slack, a cup at the foot
  { const C = [], cr = rnd(721); C.push(tub(cr, DK, [[0, 0, 0], [0, -0.3, 0], [0.12, -0.42, 0], [0, -0.55, 0]], 0.04, 4, 6)); for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.4, ca = Math.cos(a), sa = Math.sin(a); C.push(tub(cr, AL, [[0, -0.55, 0], [ca * 0.42, -0.95, sa * 0.42], [ca * 0.56, -1.7, sa * 0.56], [ca * 0.4, -2.45, sa * 0.4], [0, -2.9, 0]], 0.03, 4, 10)); }
    C.push(tor(cr, AL, 0.5, 0.025, 0, -1.2, 0, HP, 0, 0, 12, 4), tor(cr, AL, 0.52, 0.025, 0, -2.0, 0, HP, 0, 0, 12, 4)); C.push(pt(xf(domeG(8, 3, 0.5), 0, -2.9, 0, Math.PI, 0, 0, 0.2, 0.16, 0.2), DK, cr)); for (const sx of [1, -1]) C.push(tub(cr, 0x3a3630, [[sx * 0.2, -0.75, 0.05], [sx * 0.26, -1.3, 0.12], [sx * 0.1, -1.75, 0.02], [sx * 0.2, -2.15, 0.1]], 0.014, 3, 8, 0.2, null, 2.5)); C.push(tub(cr, 0x3a3630, [[-0.26, -1.3, 0.12], [0, -1.42, 0.2], [0.26, -1.3, 0.12]], 0.014, 3, 5, 0.2, null, 2.5)); out.cradle = bake({ a: C }).a; }
  return out;
}
export function harvestFrame(opts = {}) {
  const o = prop(), g = o.take('harvest', harvestGeo), n = g.cx.length; o.mesh(g.frame, M.alien); const gm = [0, 1, 2].map((k) => { const m = glowMat(o, 0x000000); o.mesh(g['g' + k], m, o.group, false); return m; });
  const cr = new THREE.InstancedMesh(g.cradle, M.alien, n); cr.castShadow = true; cr.frustumCulled = false; o.group.add(cr); o.own.push(cr); o.running = false; o.tint = new THREE.Color(opts.color === undefined ? 0xffffff : opts.color); let run = 0, ph = 0;
  o.cradles = g.cx.map((c) => new THREE.Vector3(c[0], c[1], c[2])); // where each hangs from (prop space); a cradle is 2.9 m long
  o.lights.push({ p: new THREE.Vector3(-10.2, 2.4, 0), color: 0xb8d86a, level: 0 }, { p: new THREE.Vector3(10.2, 2.4, 0), color: 0xb8d86a, level: 0 }, { p: new THREE.Vector3(0, 7, 0), color: 0xb8d86a, level: 0 }); o.emitters.push({ p: new THREE.Vector3(-10.2, 4.7, 0), kind: 'steam', on: false, size: 0.8 }, { p: new THREE.Vector3(10.2, 4.7, 0), kind: 'steam', on: false, size: 0.8 });
  for (const sx of [1, -1]) { o.colliders.push(col(sx * 10.2, 2.2, 0, 2.1, 2.3, 2.1)); for (let i = 0; i < 7; i++) o.colliders.push(col(-8 + i * 16 / 6, 1.2, sx * 4.4, 0.45, 1.3, 0.45)); }
  o.setRunning = (on) => { o.running = !!on; o.emitters[0].on = o.emitters[1].on = o.running; }; o.setColor = (hex) => { o.tint.set(hex); };
  o.update = (dt, t) => { run += clamp((o.running ? 1 : 0) - run, -dt * 0.35, dt * 0.35); ph += dt * (0.25 + run * 0.55); for (let k = 0; k < 3; k++) { const p = 0.5 + 0.5 * Math.sin(ph * TAU / 3 * 1.0 - k * TAU / 3), lv = 0.07 + run * (0.2 + 0.8 * p * p); gm[k].color.copy(o.tint).multiplyScalar(lv); } o.lights[0].level = o.lights[1].level = run * (0.5 + 0.3 * Math.sin(ph * TAU / 3 - 2 * TAU / 3)); o.lights[2].level = run * 0.4;
    for (let i = 0; i < n; i++) { const c = g.cx[i], a = 0.012 + run * 0.05; _e.set(Math.sin(t * 0.9 + i * 1.7) * a, i * 0.9, Math.sin(t * 0.7 + i * 2.3) * a * 0.7, 'XZY'); _m.compose(_v.set(c[0], c[1], c[2]), _q.setFromEuler(_e), ONE); cr.setMatrixAt(i, _m); } cr.instanceMatrix.needsUpdate = true; };
  if (opts.running) { o.setRunning(true); run = 1; } o.update(0, 0); return o;
}

// ================================================================== 9. PAINTED AND CHALKED THINGS
// All text goes onto a canvas the instance owns (never into the page), stripped of control characters and cut to length.
const chalk = (x, s, px, py, size, color = '#e6e2d6', maxW, align = 'left') => { x.font = `${size}px "Comic Sans MS", "Segoe Print", "Bradley Hand", cursive`; x.textAlign = align; x.textBaseline = 'middle'; x.fillStyle = color; x.globalAlpha = 0.9; x.fillText(s, px, py, maxW); x.globalAlpha = 1; };
function bannerGeo(style) {
  const r = rnd(730), B = [], out = {}, w = style === 'wall' ? 3.2 : 4.4, h = 1.0, g = new THREE.PlaneGeometry(w, h, 12, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / w * 2, y = p.getY(i); p.setXYZ(i, p.getX(i), y + (style === 'wall' ? 1.6 : 3.0) - (1 - x * x) * (style === 'wall' ? 0.05 : 0.28) * (y > 0 ? 0.7 : 1.15), Math.sin(x * 5) * 0.04 * (style === 'wall' ? 0.3 : 1)); }
  g.deleteAttribute('normal'); const n = g.toNonIndexed(); n.computeVertexNormals(); out.cloth = n; g.dispose();
  if (style !== 'wall') { for (const sx of [1, -1]) { B.push(cyl(r, 0x5a4a36, 0.045, 0.06, 3.7, 6, sx * (w / 2 + 0.1), 1.85, 0, 0, 0, sx * -0.03)); B.push(blob(r, 0x5d5a55, 0.3, sx * (w / 2 + 0.1), 0.05, 0, 1, 0.6, 1, 0, 0.3)); for (const y of [3.45, 2.55]) B.push(tub(r, 0x2a2622, [[sx * (w / 2 - 0.02), y, 0], [sx * (w / 2 + 0.1), y + 0.08, 0]], 0.012, 3, 1)); } out.body = bake({ a: B }).a; } out.w = w; return out;
}
// a painted sheet. style 'cloth' (bed-sheet between two poles, red brush letters), 'black' (white on black: the Choir's), 'military'
// (stencil on drab), 'wall' (the sheet alone at chest height, to pin against a wall you place it on). setText() repaints it.
export function banner(str = 'HELP US', style = 'cloth') {
  const st = ['cloth', 'black', 'military', 'wall'].includes(style) ? style : 'cloth', o = prop(), g = o.take('banner_' + (st === 'wall' ? 'wall' : 'pole'), () => bannerGeo(st)); if (g.body) { o.mesh(g.body, M.body); for (const sx of [1, -1]) o.colliders.push(col(sx * (g.w / 2 + 0.1), 1.5, 0, 0.1, 1.5, 0.1)); }
  const bg = st === 'black' ? '#141312' : st === 'military' ? '#5d5b4a' : '#cfc8b4', fg = st === 'black' ? '#e9e4d4' : st === 'military' ? '#16140f' : '#7a1f1c';
  const draw = (x, W, H) => { const s = text(o.text, 44); x.clearRect(0, 0, W, H); x.fillStyle = bg; x.fillRect(0, 0, W, H); const rr = rnd(s.length * 7 + 3); x.globalAlpha = 0.12; x.fillStyle = '#2a2018'; for (let i = 0; i < 26; i++) x.fillRect(rr() * W, rr() * H, 20 + rr() * 90, 4 + rr() * 26); x.globalAlpha = 1; x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
    const words = s.split(' '), two = s.length > 20 && words.length > 1; let a = s, b = ''; if (two) { let best = 1e9; for (let i = 1; i < words.length; i++) { const l = words.slice(0, i).join(' '), d = Math.abs(l.length - (s.length - l.length)); if (d < best) { best = d; a = l; b = words.slice(i).join(' '); } } }
    x.font = `${st === 'military' ? '900' : '700'} ${two ? 78 : 120}px ${st === 'military' ? 'Arial, Helvetica, sans-serif' : FONT}`; if (two) { x.fillText(a.toUpperCase(), W / 2, H * 0.3, W - 60); x.fillText(b.toUpperCase(), W / 2, H * 0.71, W - 60); } else x.fillText(a.toUpperCase(), W / 2, H * 0.52, W - 60); if (st !== 'black') wear(x, W, H, 5, 120); };
  o.text = str; const pn = paint(o, 1024, 232, draw, { both: true }); pn.m.alphaTest = 0; pn.m.transparent = false; pn.m.polygonOffset = false; o.mesh(g.cloth, pn.m); o.setText = (s) => { o.text = s; draw(pn.x, 1024, 232); pn.redraw(); }; let k = 0; o.update = (dt, t) => { k = Math.sin(t * 1.1) * 0.02; o.group.children[o.group.children.length - 1].rotation.x = k; }; return o;
}
function boardGeo(kind) {
  const r = rnd(740), B = [], W = 0x4a3d2c, out = {};
  if (kind === 'notice') { for (const sx of [1, -1]) B.push(box(r, W, 0.1, 2.3, 0.1, sx * 0.95, 1.15, 0)); B.push(box(r, 0x5a4a36, 2.0, 1.4, 0.05, 0, 1.55, 0.06, 0, 0, 0, 0.12)); for (const s of [1, -1]) B.push(box(r, 0x34302b, 1.25, 0.06, 0.34, s * 0.52, 2.5, 0.03, 0, 0, s * -0.35)); out.text = quadUV(1.9, 1.3, 0, 0, 1, 1).translate(0, 1.55, 0.092); out.cols = [col(0, 1.2, 0, 1.05, 1.3, 0.1)]; }
  else if (kind === 'black') { B.push(box(r, 0x5a4a36, 0.64, 0.48, 0.025, 0, 0, 0, 0, 0, 0, 0.14)); out.text = quadUV(0.6, 0.44, 0, 0, 1, 1).translate(0, 0, 0.014); out.cols = []; }
  else if (kind === 'easel') { for (const sx of [1, -1]) B.push(box(r, W, 0.06, 1.9, 0.06, sx * 0.62, 0.93, 0.1, -0.2)); B.push(box(r, W, 0.06, 1.9, 0.06, 0, 0.93, -0.5, 0.3)); B.push(box(r, W, 1.4, 0.05, 0.1, 0, 0.72, 0.2)); B.push(box(r, 0x5a4a36, 1.5, 1.04, 0.03, 0, 1.28, 0.1, -0.2, 0, 0, 0.14)); out.text = xf(quadUV(1.42, 0.96, 0, 0, 1, 1), 0, 1.28, 0.118, -0.2); out.cols = [col(0, 0.9, -0.1, 0.75, 0.9, 0.4)]; }
  else { B.push(box(r, 0xb9b2a0, 4.2, 2.6, 0.1, 0, 1.3, -0.05, 0, 0, 0, 0.08, (c, x, y) => { if (y < 0.35) c.multiplyScalar(0.7); })); for (let k = 0; k < 18; k++) B.push(box(r, [0x6a4a3c, 0x74513f, 0x5e4034][k % 3], 0.225, 0.075, 0.03, -2 + r() * 4, r() < 0.5 ? 0.05 + r() * 0.3 : 2.3 + r() * 0.25, 0.005)); B.push(box(r, 0x5a4a36, 3.2, 0.05, 0.22, 0, 0.42, 0.1)); const G = []; for (let k = 0; k < 7; k++) { const x = -1.4 + k * 0.47 + (r() - 0.5) * 0.1, hh = 0.05 + r() * 0.12; B.push(cyl(r, 0xd8d2c0, 0.022, 0.026, hh, 6, x, 0.445 + hh / 2, 0.1)); if (k % 3 !== 1) G.push(pt(xf(new THREE.ConeGeometry(0.018, 0.06, 5), x, 0.475 + hh, 0.1), 0xffb050, r, 0.2, null, 1)); } out.glow = bake({ a: G }).a; out.text = quadUV(4.0, 1.9, 0, 0, 1, 1).translate(0, 1.5, 0.004); out.cols = [col(0, 1.3, -0.05, 2.1, 1.3, 0.12)]; }
  out.body = bake({ a: B }).a; return out;
}
// a board on posts with a sheet of paper on it: a title and up to nine lines. opts.struck: indices ruled through (the boat list).
export function noticeBoard(lines, opts = {}) {
  const o = prop(), g = o.take('board_notice', () => boardGeo('notice')); o.mesh(g.body, M.body); o.colliders.push(...g.cols.map((c) => ({ ...c }))); o.lines = lines || []; o.struck = new Set(opts.struck || []); o.title = opts.title || 'NOTICE';
  const draw = (x, W, H) => { x.clearRect(0, 0, W, H); const L = (Array.isArray(o.lines) ? o.lines : []).slice(0, opts.columns === 2 ? 18 : 9).map((s) => text(s, opts.columns === 2 ? 22 : 40)), two = opts.columns === 2; x.fillStyle = '#d9d2bd'; x.fillRect(22, 14, W - 44, H - 28); x.fillStyle = '#c4bca4'; x.fillRect(W - 150, H - 96, 120, 70); x.fillStyle = '#3a342c'; for (const [px, py] of [[36, 26], [W - 36, 26], [36, H - 26], [W - 36, H - 26]]) { x.beginPath(); x.arc(px, py, 5, 0, 6.3); x.fill(); }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#1e1c1a'; x.font = `700 40px ${FONT}`; x.fillText(text(o.title, 24).toUpperCase(), W / 2, 52, W - 90); x.fillRect(60, 80, W - 120, 3); x.textAlign = 'left'; const rows = two ? 9 : Math.max(4, L.length), lh = Math.min(40, (H - 120) / rows); x.font = `${Math.round(lh * 0.74)}px ${FONT}`;
    L.forEach((s, i) => { const cx = two ? 50 + Math.floor(i / 9) * (W / 2 - 30) : 50, cy = 104 + (two ? i % 9 : i) * lh + lh / 2, mw = two ? W / 2 - 70 : W - 100; x.fillStyle = o.struck.has(i) ? '#6a645a' : '#1e1c1a'; x.fillText(s, cx, cy, mw); if (o.struck.has(i)) { x.fillStyle = '#7a1f1c'; x.fillRect(cx - 4, cy - 1, Math.min(mw, x.measureText(s).width) + 8, 3); } }); };
  const pn = paint(o, 512, 352, draw); o.mesh(g.text, pn.m, o.group, false); o.setLines = (l, title) => { o.lines = l || []; if (title !== undefined) o.title = title; draw(pn.x, 512, 352); pn.redraw(); }; o.strike = (i, on = true) => { if (on) o.struck.add(i); else o.struck.delete(i); draw(pn.x, 512, 352); pn.redraw(); }; return o;
}
// chalk on black. kind 'hand': Odile's board, small enough to carry (origin at its middle); 'easel': the same on a stand.
// With opts.tally it is the hub's three numbers instead: setTally({ souls, rations, count }).
export function blackboard(lines, opts = {}) {
  const kind = opts.kind === 'easel' ? 'easel' : 'black', o = prop(), g = o.take('board_' + kind, () => boardGeo(kind)); o.mesh(g.body, M.body); o.colliders.push(...g.cols.map((c) => ({ ...c }))); o.lines = lines || []; o.tally = opts.tally || null;
  const draw = (x, W, H) => { x.clearRect(0, 0, W, H); x.fillStyle = '#161817'; x.fillRect(0, 0, W, H); const rr = rnd(9); x.globalAlpha = 0.06; x.fillStyle = '#e6e2d6'; for (let i = 0; i < 30; i++) x.fillRect(rr() * W, rr() * H, 30 + rr() * 120, 6 + rr() * 22); x.globalAlpha = 1;
    if (o.tally) { const T = o.tally, cols = [['SOULS', T.souls], ['RATIONS', T.rations], ['THE COUNT', T.count]]; cols.forEach(([k, v], i) => { const cx = W * (i + 0.5) / 3; chalk(x, k, cx, H * 0.2, 30, '#b9b6aa', W / 3 - 20, 'center'); chalk(x, text(v === undefined ? '—' : v, 6), cx, H * 0.6, 120, '#f0ecdf', W / 3 - 24, 'center'); if (i) { x.fillStyle = '#8a877c'; x.fillRect(W * i / 3 - 1, H * 0.12, 2, H * 0.76); } }); return; }
    const L = (Array.isArray(o.lines) ? o.lines : []).slice(0, 8).map((s) => text(s, 30)), lh = Math.min(64, (H - 30) / Math.max(3, L.length)); L.forEach((s, i) => chalk(x, s, 26, 15 + (i + 0.5) * lh, Math.round(lh * 0.66), '#e6e2d6', W - 52)); };
  const pn = paint(o, 512, 352, draw); pn.m.alphaTest = 0; pn.m.transparent = false; o.mesh(g.text, pn.m, o.group, false); o.setLines = (l) => { o.lines = l || []; o.tally = null; draw(pn.x, 512, 352); pn.redraw(); }; o.setTally = (t) => { o.tally = { ...t }; draw(pn.x, 512, 352); pn.redraw(); }; return o;
}
// THE WALL OF NAMES: a stretch of plastered wall, candle stubs on a shelf under it, names chalked in columns (up to 80). A crossed
// name is ruled through and goes grey. setCrossed(i, bool), addName(name) (gives back its index), setNames(names, crossed).
export function wallOfNames(names = [], crossed = [], opts = {}) {
  const o = prop(), g = o.take('board_wall', () => boardGeo('wall')); o.mesh(g.body, M.body); const gm = glowMat(o); o.mesh(g.glow, gm, o.group, false); o.colliders.push(...g.cols.map((c) => ({ ...c }))); o.names = []; o.crossed = new Set(); o.title = opts.title === undefined ? '' : opts.title; o.lights.push({ p: new THREE.Vector3(0, 0.7, 0.3), color: 0xffb050, level: 0.5 });
  const draw = (x, W, H) => { x.clearRect(0, 0, W, H); const n = o.names.length, top = o.title ? 70 : 16, cols = n <= 20 ? 2 : n <= 45 ? 3 : n <= 60 ? 4 : 5, rows = Math.max(8, Math.ceil(n / cols)), cw = (W - 40) / cols, lh = (H - top - 14) / rows, fs = Math.min(40, lh * 0.8), rr = rnd(77);
    if (o.title) { chalk(x, text(o.title, 30), W / 2, 36, 40, '#f0ecdf', W - 80, 'center'); x.fillStyle = 'rgba(240,236,223,0.7)'; x.fillRect(W * 0.2, 62, W * 0.6, 2); }
    o.names.forEach((s, i) => { const c = Math.floor(i / rows), px = 26 + c * cw + (rr() - 0.5) * 8, py = top + (i % rows + 0.5) * lh + (rr() - 0.5) * 3, dead = o.crossed.has(i); x.save(); x.translate(px, py); x.rotate((rr() - 0.5) * 0.03); chalk(x, s, 0, 0, fs, dead ? '#5f5c55' : ['#2a2622', '#3a2a22', '#22282e'][i % 3], cw - 22); if (dead) { x.strokeStyle = '#3a2a22'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(-4, 2); x.lineTo(Math.min(cw - 22, x.measureText(s).width) + 6, -2); x.stroke(); } x.restore(); }); };
  const pn = paint(o, 1024, 486, draw), re = () => { draw(pn.x, 1024, 486); pn.redraw(); }; o.mesh(g.text, pn.m, o.group, false);
  o.setNames = (list, cr) => { o.names = (list || []).slice(0, 80).map((s) => text(s, 22)); o.crossed = new Set((cr || []).map((v) => (typeof v === 'number' ? v : o.names.indexOf(text(v, 22)))).filter((v) => v >= 0)); re(); };
  o.setCrossed = (i, on = true) => { if (i < 0 || i >= o.names.length) return; if (on) o.crossed.add(i); else o.crossed.delete(i); re(); }; o.addName = (s) => { if (o.names.length >= 80) return -1; o.names.push(text(s, 22)); re(); return o.names.length - 1; };
  o.update = (dt, t) => { gm.color.setScalar(0.8 + 0.12 * Math.sin(t * 5.3) + 0.08 * Math.sin(t * 8.9)); }; o.setNames(names, crossed); return o;
}
// a row of n graves (up to 24): mounds of turned earth, a cross or a board or a stone at each head, things left on a few. opts.names
// letters the markers; opts.open leaves the last one dug and empty; opts.seed changes who got what.
function graveGeo(n, seed, open) {
  const r = rnd(seed * 97 + n), B = [], T = [], W = 0x5a4a36, cols = [];
  for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 1.5 + (r() - 0.5) * 0.15, z = (r() - 0.5) * 0.3, yaw = (r() - 0.5) * 0.12, kind = r(), fresh = r(), put = (g) => B.push(xf(g, x, 0, z, 0, yaw));
    if (open && i === n - 1) { put(pt(new THREE.PlaneGeometry(0.8, 1.9).rotateX(-HP).translate(0, 0.02, 0), 0x070605, r, 0)); put(blob(r, 0x4a3f33, 0.7, 0.95, 0.05, 0, 0.8, 0.6, 1.6, 1, 0.3)); put(box(r, W, 0.03, 1.2, 0.03, 0.9, 0.7, 0.5, 0.2, 0, -0.3)); put(box(r, 0x2a2c2e, 0.2, 0.26, 0.02, 0.72, 0.2, 0.62, 0.2, 0, -0.3)); continue; }
    put(pt(xf(jit(new THREE.IcosahedronGeometry(1, 1), r, 0.12), 0, 0.02, 0, 0, 0, 0, 0.45, 0.24 + fresh * 0.12, 1.0), 0x4a3f33, r, 0.2, (c, px, py) => { if (fresh < 0.4 && py > 0.12 && r() < 0.5) c.lerp(_c2.set(0x46572f), 0.6); }));
    const hz = -1.1; let py = 0.78, pw = 0.5;
    if (kind < 0.62) { put(box(r, W, 0.07, 1.1, 0.05, 0, 0.5, hz, 0, 0, (r() - 0.5) * 0.14)); put(box(r, W, 0.55, 0.07, 0.05, 0, 0.78, hz + 0.01, 0, 0, (r() - 0.5) * 0.14)); }
    else if (kind < 0.85) { put(box(r, 0x6a5a44, 0.42, 0.8, 0.04, 0, 0.4, hz, -0.06, 0, (r() - 0.5) * 0.1)); py = 0.6; pw = 0.38; }
    else { put(pt(xf(jit(new THREE.BoxGeometry(0.5, 0.75, 0.14, 2, 2, 1), r, 0.04), 0, 0.36, hz), 0x77736c, r, 0.14)); py = 0.5; pw = 0.44; }
    T.push(xf(quadUV(pw, 0.12, (i % 2) * 0.5, Math.floor(i / 2) / 12, (i % 2) * 0.5 + 0.5, (Math.floor(i / 2) + 1) / 12), x + Math.sin(yaw) * (hz + 0.045), py, z + Math.cos(yaw) * (hz + 0.045) + (kind >= 0.85 ? 0.045 : 0), 0, yaw));
    const left = r(); if (left < 0.2) put(lat(r, 0x5d7468, [[0, 0], [0.04, 0], [0.045, 0.1], [0, 0.1]], 6, 0.2, 0.2, -0.6)); else if (left < 0.32) put(pt(xf(domeG(8, 3), 0, 0.98, hz, 0.3, 0, 0.2, 0.15, 0.13, 0.18), 0x4a4d3a, r)); else if (left < 0.42) put(box(r, 0x241a14, 0.1, 0.06, 0.25, -0.15, 0.3, 0.3, 0, 1)); else if (left < 0.5) put(blob(r, 0x8a3a4a, 0.09, 0.05, 0.3, -0.7, 1.4, 0.6, 1, 0, 0.3));
    cols.push(col(x, 0.5, z + hz, 0.3, 0.5, 0.08, yaw)); }
  const out = bake({ body: B }); out.text = mergeGeometries(T); out.text.computeBoundingSphere(); out.cols = cols; return out;
}
export function graveRow(n = 6, opts = {}) {
  n = clamp(n | 0, 1, 24); const seed = (opts.seed | 0) || 1, open = !!opts.open, o = prop(), g = o.take(`graves|${n}|${seed}|${open ? 1 : 0}`, () => graveGeo(n, seed, open), false); o.mesh(g.body, M.body); o.colliders.push(...g.cols.map((c) => ({ ...c }))); o.names = [];
  const draw = (x, W, H) => { x.clearRect(0, 0, W, H); x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 0; i < n; i++) { const s = text(o.names[i], 16); if (!s) continue; x.fillStyle = 'rgba(20,16,12,0.9)'; x.font = `700 26px ${FONT}`; x.fillText(s, (i % 2) * 256 + 128, Math.floor(i / 2) * (H / 12) + H / 24, 236); } };
  const pn = paint(o, 512, 512, draw); o.mesh(g.text, pn.m, o.group, false); o.setNames = (l) => { o.names = (l || []).slice(0, n); draw(pn.x, 512, 512); pn.redraw(); }; o.setNames(opts.names || []); return o;
}
// CHALK RINGS on doors, all of them one mesh: marks = [{ x, y, z, yaw, kind }] with kind 'ring' | 'struck' (a ring with a stroke
// through it: burnt) | 'double' | 'none'. setKind(i, kind) re-marks one door. The three share one small canvas kept for the session.
let chalkAtlas = null;
function chalkMat() { if (chalkAtlas) return chalkAtlas; const cv = document.createElement('canvas'); cv.width = 384; cv.height = 128; const x = cv.getContext('2d'), rr = rnd(31); x.strokeStyle = '#ece8dc'; x.lineCap = 'round';
  const ring = (cx, R, w) => { for (let p = 0; p < 3; p++) { x.globalAlpha = 0.5; x.lineWidth = w * (0.6 + rr() * 0.6); x.beginPath(); for (let a = 0; a <= 6.5; a += 0.2) { const q = R + (rr() - 0.5) * 3; x.lineTo(cx + Math.cos(a + p) * q, 64 + Math.sin(a + p) * q); } x.stroke(); } x.globalAlpha = 1; };
  ring(64, 44, 7); ring(192, 44, 7); x.globalAlpha = 0.85; x.lineWidth = 8; x.beginPath(); x.moveTo(146, 106); x.lineTo(240, 20); x.stroke(); ring(320, 48, 6); ring(320, 30, 6); wear(x, 384, 128, 8, 160);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; chalkAtlas = { t, m: new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.05, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }) }; return chalkAtlas; }
const CHALK_U = { ring: 0, struck: 1, double: 2 };
export function chalkRings(marks = []) {
  const o = prop(), n = Math.min(400, marks.length), A = chalkMat(), pos = new Float32Array(n * 18), uv = new Float32Array(n * 12), nor = new Float32Array(n * 18), g = o.mine(new THREE.BufferGeometry()), Q = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]; o.marks = [];
  for (let i = 0; i < n; i++) { const m = marks[i], c = Math.cos(m.yaw || 0), s = Math.sin(m.yaw || 0), R = (m.size || 0.5) / 2; o.marks.push({ kind: 'none' }); for (let k = 0; k < 6; k++) { const [a, b] = Q[k]; pos.set([m.x + a * R * c + s * 0.012, (m.y === undefined ? 1.5 : m.y) + b * R, m.z - a * R * s + c * 0.012], i * 18 + k * 3); nor.set([s, 0, c], i * 18 + k * 3); } }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); if (n) g.computeBoundingSphere(); const mesh = o.mesh(g, A.m, o.group, false); mesh.visible = n > 0;
  o.setKind = (i, kind) => { if (i < 0 || i >= n) return; o.marks[i].kind = kind; const u = CHALK_U[kind]; for (let k = 0; k < 6; k++) { const [a, b] = Q[k]; uv[i * 12 + k * 2] = u === undefined ? 0 : (u + (a + 1) / 2) / 3; uv[i * 12 + k * 2 + 1] = u === undefined ? 0 : (b + 1) / 2; } g.attributes.uv.needsUpdate = true; }; // ('none': all six corners on one transparent texel)
  for (let i = 0; i < n; i++) o.setKind(i, marks[i].kind || 'ring'); return o;
}

// ================================================================== 10. WHAT THE CAMPAIGN ASKED FOR BESIDES
// THE ASH RING: a circle of grey fused ground (default 6 m across) at the end of a pen, or on the rim of the pit: where the ones who coughed were walked to.
function ashGeo(R) { const r = rnd(750 + Math.round(R * 10)), B = [], n = 28, ring = (r0, r1, y, hex, v, fn) => B.push(pt(lathe([[r1, y], [r0, y]], n), hex, r, v, fn));
  ring(0, R * 0.8, 0.035, 0x8d8c88, 0.22, (c, x, y, z) => { if (r() < 0.2) c.set(0x5a5e5c).multiplyScalar(0.7 + r() * 0.5); else if (r() < 0.12) c.set(0xb9b8b2); }); ring(R * 0.8, R, 0.03, 0x4a4947, 0.3); ring(R, R * 1.18, 0.022, 0x23211f, 0.4);
  for (let k = 0; k < 26; k++) { const a = r() * TAU, d = Math.sqrt(r()) * R * 0.95; B.push(blob(r, r() < 0.3 ? 0xc9c7c0 : 0x77756f, 0.07 + r() * 0.14, Math.cos(a) * d, 0.04, Math.sin(a) * d, 1.4, 0.3, 1, 0, 0.3)); } for (let k = 0; k < 5; k++) { const a = r() * TAU, d = r() * R * 0.7; B.push(blob(r, 0x1f2a26, 0.3 + r() * 0.4, Math.cos(a) * d, 0.035, Math.sin(a) * d, 1.3, 0.03, 1, 1, 0.2, 0.6)); }
  return bake({ body: B }); }
export function ashRing(radius = 3) { const R = clamp(Math.round(radius * 4) / 4, 1, 8), o = prop(), g = o.take('ash|' + R, () => ashGeo(R), false); o.mesh(g.body, M.body, o.group, false).receiveShadow = true; o.radius = R; o.emitters.push({ p: new THREE.Vector3(0, 0.1, 0), kind: 'ash', on: false, size: R }); return o; }

// THE RAMP UP TO THE STILL: a tongue of their plate, ribbed, a strip of light down each edge. Runs up along +Z from the origin to
// `rise` metres at `len`. walk describes the slope (y at a given z) for whoever moves figures up it.
function rampGeo(len, w, rise) { const r = rnd(760 + len), A = [], G = [], AL = 0xd9d6d0, DK = 0x8f8d88, a = Math.atan2(rise, len), L = Math.hypot(len, rise);
  A.push(pt(slab([[0, 0], [len, 0], [len, rise], [len - 0.4, rise], [0, 0.12]], null, w).rotateY(-HP), AL, r, 0.14, (c, x, y, z, ny) => { if (ny < 0.5) c.multiplyScalar(0.6); })); for (let k = 1; k < Math.floor(L / 0.9); k++) { const d = k * 0.9; A.push(box(r, DK, w - 0.5, 0.06, 0.14, 0, Math.sin(a) * d + 0.13, Math.cos(a) * d, -a)); }
  for (const sx of [1, -1]) { A.push(box(r, DK, 0.22, 0.34, L, sx * (w / 2 - 0.11), rise / 2 + 0.22, len / 2, -a)); G.push(pt(xf(new THREE.BoxGeometry(0.06, 0.05, L - 0.6), sx * (w / 2 - 0.11), rise / 2 + 0.42, len / 2, -a), 0xb8d86a, r, 0.2, null, 1)); for (let k = 0; k < 3; k++) { const z = len * (0.2 + k * 0.3); A.push(tub(r, DK, [[sx * (w / 2 + 0.9), 0, z], [sx * (w / 2 + 0.7), rise * z / len * 0.6, z], [sx * (w / 2), rise * z / len + 0.1, z]], 0.16, 5, 6)); } }
  return bake({ alien: A, glow: G }); }
export function stillRamp(opts = {}) { const len = clamp(Math.round(opts.len || 14), 6, 30), w = clamp(opts.width || 5, 2, 10), rise = clamp(opts.rise || 3.2, 0.5, 8), o = prop(), g = o.take(`ramp|${len}|${w}|${rise}`, () => rampGeo(len, w, rise), false), gm = glowMat(o); o.mesh(g.alien, M.alien); o.mesh(g.glow, gm, o.group, false);
  o.walk = { x0: -w / 2 + 0.3, x1: w / 2 - 0.3, z0: 0, z1: len, y0: 0.12, y1: rise, yAt: (z) => 0.12 + (rise - 0.12) * clamp(z / len, 0, 1) }; o.top = new THREE.Vector3(0, rise, len); for (const sx of [1, -1]) o.colliders.push(col(sx * (w / 2 - 0.1), rise / 2, len / 2, 0.15, rise / 2 + 0.4, len / 2)); o.lights.push({ p: new THREE.Vector3(0, rise * 0.6, len * 0.6), color: 0xb8d86a, level: 0.4 });
  o.update = (dt, t) => { gm.color.setScalar(0.35 + 0.3 * (0.5 + 0.5 * Math.sin(t * 0.9))); }; return o; }

// A length of their glass on its own (the trough along the Still's belly): setFill(0..1, colour) runs it full from the -X end; red, then clearing to pale amber.
export function glassTrough(len = 8, opts = {}) { len = clamp(len, 1, 30); const o = prop(), rad = opts.radius || 0.28, pts = [[-len / 2, 0, 0], [-len / 4, -0.06 * len / 8, 0], [0, -0.09 * len / 8, 0], [len / 4, -0.06 * len / 8, 0], [len / 2, 0, 0]]; o.pipe = pipe(o, o.group, pts, rad, 32); o.setFill = o.pipe.setFill; const c = glowMat(o); void c; o.colliders.push(col(0, 0, 0, len / 2, rad, rad)); return o; }

// THE STANDPIPE and its queue: an upright pipe with a tap, a puddle, buckets; a rail of posts and rope that folds the queue back on
// itself. queueSlots: where each person stands, first in the queue first (ask for as many as you have people: opts.queue, to 60).
function standpipeGeo() { const r = rnd(770), B = [], IR = 0x2f4a56, P = (g) => B.push(g);
  P(cyl(r, IR, 0.05, 0.06, 1.15, 7, 0, 0.57, 0, 0, 0, 0, 0.2, (c) => { if (r() < 0.2) c.lerp(_c2.set(0x6a4a34), 0.5); })); P(tub(r, IR, [[0, 1.1, 0], [0, 1.22, 0.05], [0, 1.2, 0.2], [0, 1.08, 0.24]], 0.035, 5, 6)); P(box(r, 0x8a7a3a, 0.16, 0.03, 0.04, 0, 1.27, 0.06)); P(cyl(r, 0x77736c, 0.3, 0.34, 0.1, 8, 0, 0.05, 0)); P(pt(new THREE.CircleGeometry(0.9, 12).rotateX(-HP).translate(0.2, 0.02, 0.5), 0x24292c, r, 0.3)); P(cyl(r, 0x5a5650, 0.24, 0.24, 0.03, 8, 0, 0.02, 0.26)); // a drain cover under the tap
  for (const [x, z, c] of [[0.5, 0.4, 0x6f7a80], [-0.45, 0.6, 0x8e2c26], [0.75, -0.2, 0x3a5a78]]) P(lat(r, c, [[0, 0], [0.12, 0], [0.15, 0.27], [0.135, 0.27], [0.11, 0.03], [0, 0.03]], 8, x, 0, z)); P(lat(r, 0x3a5a78, [[0, 0], [0.16, 0], [0.16, 0.36], [0.05, 0.42], [0.05, 0.46], [0, 0.46]], 8, -0.8, 0, 0.1)); // buckets, a water carrier
  // the rail: three lanes, each 9 m, posts every 3, a rope along the top and one at the knee
  for (let lane = 0; lane <= 3; lane++) { const x = 1.2 + lane * 1.1; for (let k = 0; k <= 3; k++) { if ((lane === 0 || lane === 3) || k > 0 || lane % 2 === 0) P(box(r, 0x5a4a36, 0.07, 1.05, 0.07, x, 0.52, 1 + k * 3)); } if (lane > 0 && lane < 3) { const z0 = lane % 2 ? 1 : 2.2, z1 = lane % 2 ? 8.8 : 10; for (const h of [1.0, 0.5]) P(tub(r, 0x8a7a5a, [[x, h, z0], [x, h - 0.06, (z0 + z1) / 2], [x, h, z1]], 0.014, 3, 6)); } else for (const h of [1.0, 0.5]) P(tub(r, 0x8a7a5a, [[x, h, 1], [x, h - 0.06, 5.5], [x, h, 10]], 0.014, 3, 6)); }
  P(box(r, 0xd3cdb9, 0.6, 0.4, 0.03, 1.2, 1.3, 1.0)); P(box(r, 0x5a4a36, 0.05, 0.6, 0.05, 1.2, 1.3, 0.98)); return bake({ body: B }); }
export function standpipe(opts = {}) { const o = prop(), g = o.take('standpipe', standpipeGeo); o.mesh(g.body, M.body); o.tap = new THREE.Vector3(0, 1.1, 0.24); o.colliders.push(col(0, 0.6, 0, 0.12, 0.6, 0.12)); for (let lane = 0; lane <= 3; lane++) o.colliders.push({ ...col(1.2 + lane * 1.1, 0.5, 5.5, 0.05, 0.5, lane === 0 || lane === 3 ? 4.5 : 3.9), rail: true });
  const n = clamp(opts.queue === undefined ? 14 : opts.queue | 0, 0, 60); o.queueSlots = []; // out of the tap, up lane one, back down lane two, up lane three, then a tail straggling away along +Z
  for (let i = 0; i < n; i++) { const d = i * 0.85; let x, z, yaw; if (d < 1.2) { x = 0.5 + d * 0.9; z = 0.9; yaw = -HP; } else if (d < 9.2) { x = 1.75; z = 1.5 + (d - 1.2); yaw = Math.PI; } else if (d < 17.2) { x = 2.85; z = 9.5 - (d - 9.2); yaw = 0; } else if (d < 25.2) { x = 3.95; z = 1.5 + (d - 17.2); yaw = Math.PI; } else { x = 3.95 + Math.sin((d - 25.2) * 0.3) * 1.5; z = 10.5 + (d - 25.2); yaw = Math.PI; } o.queueSlots.push({ x, z, yaw, role: 'queue', pose: 'stand' }); }
  o.crewSlots = o.queueSlots; o.emitters.push({ p: o.tap.clone(), kind: 'water', on: false, size: 0.2 }); o.setRunning = (on) => { o.emitters[0].on = !!on; }; return o; }

// THE CHAINED GATE on the east stair: iron bars in a frame, two leaves, a chain and a padlock through them. setChained(false) takes
// the chain off (it lies on the ground); setOpen(0..1) swings the leaves in (-Z). Opening `w` wide, 2.3 high.
function gateGeo(w) { const r = rnd(780), IR = 0x1f2224, F = [], out = {}, rust = (c) => { if (r() < 0.25) c.lerp(_c2.set(0x6a4a34), 0.45); };
  for (const sx of [1, -1]) F.push(box(r, IR, 0.12, 2.5, 0.12, sx * (w / 2 + 0.06), 1.25, 0, 0, 0, 0, 0.2, rust)); F.push(box(r, IR, w + 0.24, 0.12, 0.12, 0, 2.44, 0, 0, 0, 0, 0.2, rust)); for (let k = 0; k < Math.floor(w / 0.16); k++) F.push(pt(xf(new THREE.ConeGeometry(0.025, 0.14, 4), -w / 2 + 0.12 + k * 0.16, 2.57, 0), IR, r, 0.2)); out.frame = bake({ a: F }).a;
  const L = [], lw = w / 2 - 0.02; L.push(box(r, IR, lw, 0.07, 0.05, lw / 2, 0.12, 0, 0, 0, 0, 0.2, rust), box(r, IR, lw, 0.07, 0.05, lw / 2, 2.25, 0, 0, 0, 0, 0.2, rust), box(r, IR, lw, 0.06, 0.05, lw / 2, 1.2, 0, 0, 0, 0, 0.2, rust), box(r, IR, 0.07, 2.2, 0.05, 0.035, 1.18, 0), box(r, IR, 0.07, 2.2, 0.05, lw - 0.035, 1.18, 0)); for (let k = 1; k < Math.round(lw / 0.13); k++) L.push(cyl(r, IR, 0.014, 0.014, 2.1, 5, k * 0.13, 1.18, 0, 0, 0, 0, 0.3, rust)); L.push(tub(r, IR, [[0.1, 0.14, 0], [lw - 0.1, 2.2, 0]], 0.014, 4, 1)); out.leaf = bake({ a: L }).a;
  const C = [], cr = rnd(781); for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; C.push(pt(xf(new THREE.TorusGeometry(0.035, 0.009, 4, 7), Math.cos(a) * 0.14, 1.12 + Math.sin(a) * 0.1 - (Math.sin(a) < 0 ? 0.05 : 0), Math.sin(a * 2) * 0.03 + 0.03, k % 2 ? HP : 0, a), 0x4a4d50, cr, 0.3)); } C.push(box(cr, 0x8a7a3a, 0.07, 0.09, 0.035, 0, 0.93, 0.05)); C.push(tor(cr, 0x4a4d50, 0.03, 0.008, 0, 0.99, 0.05, 0, 0, 0, 8, 4, Math.PI)); out.chain = bake({ a: C }).a; return out; }
export function chainedGate(opts = {}) { const w = clamp(Math.round((opts.width || 2.4) * 5) / 5, 1.2, 5), o = prop(), g = o.take('gate|' + w, () => gateGeo(w), false); o.mesh(g.frame, M.metal); const leaves = [1, -1].map((sx) => { const m = o.mesh(g.leaf, M.metal); m.position.set(-sx * w / 2, 0, 0); m.rotation.y = sx > 0 ? 0 : Math.PI; return m; }), chain = o.mesh(g.chain, M.metal);
  const bar = { ...col(0, 1.2, 0, w / 2, 1.25, 0.08), gate: true }; o.colliders.push(col(w / 2 + 0.06, 1.25, 0, 0.07, 1.25, 0.07), col(-w / 2 - 0.06, 1.25, 0, 0.07, 1.25, 0.07), bar); o.chained = true; o.open = 0; let want = 0, rattle = 0;
  o.setChained = (on) => { o.chained = !!on; if (on) { chain.position.set(0, 0, 0); chain.rotation.set(0, 0, 0); want = 0; } else { chain.position.set(0.3, -1.0, 0.3); chain.rotation.set(HP, 0, 0.4); } }; o.setOpen = (v) => { if (!o.chained) want = clamp(v, 0, 1); }; o.shake = () => { rattle = 1; }; // shake: someone tries it (the director adds the sound)
  o.update = (dt, t) => { o.open += clamp(want - o.open, -dt * 0.7, dt * 0.7); rattle = Math.max(0, rattle - dt * 1.6); const j = Math.sin(t * 31) * 0.025 * rattle; leaves[0].rotation.y = o.open * 1.45 + j; leaves[1].rotation.y = Math.PI - o.open * 1.45 - j; bar.off = o.open > 0.6; if (o.chained) chain.rotation.z = Math.sin(t * 23) * 0.1 * rattle; }; o.setChained(opts.chained !== false); return o; }

// SHELL CRATES for "Six Rounds": stencilled boxes stacked two high, one open with the rounds standing in it. setCount(k) is how many
// are left to carry (0..count); o.rounds are their places, for the hand that takes one.
function crateGeo() { const r = rnd(790), B = [], OL = 0x4a4d3a, out = {}; const crate = (x, y, z, ry, open) => { const U = [box(r, OL, 0.9, open ? 0.3 : 0.36, 0.5, 0, open ? 0.15 : 0.18, 0, 0, 0, 0, 0.16)]; for (const sx of [1, -1]) U.push(box(r, 0x3c3f30, 0.04, 0.38, 0.52, sx * 0.3, 0.18, 0), tub(r, 0x8a7a5a, [[sx * 0.46, 0.22, -0.1], [sx * 0.52, 0.14, 0], [sx * 0.46, 0.22, 0.1]], 0.012, 3, 4)); if (open) { U.push(box(r, 0x14120f, 0.82, 0.02, 0.42, 0, 0.3, 0)); U.push(box(r, OL, 0.9, 0.04, 0.5, 0.1, 0.02, -0.75, 0, 0.3)); } const g = mergeGeometries(U); for (const u of U) u.dispose(); B.push(xf(g, x, y, z, 0, ry)); };
  crate(0, 0, 0, 0.05, false); crate(0.02, 0.36, 0, -0.04, false); crate(1.0, 0, 0.05, 0.12, false); crate(-1.05, 0, 0.1, -0.1, true); crate(0.95, 0.36, 0.0, 0.3, false); B.push(box(r, 0x5a4a36, 1.2, 0.1, 0.8, 0, -0.0, 0.9, 0, 0.2)); out.body = bake({ a: B }).a;
  out.shell = bake({ a: [pt(lathe([[0, 0], [0.05, 0], [0.05, 0.3], [0.052, 0.31], [0.05, 0.33], [0.035, 0.44], [0.012, 0.5], [0, 0.5]], 9), 0x9a7636, rnd(791), 0.12, (c, x, y) => { if (y > 0.33) c.set(0x4a4f52); else if (y > 0.3) c.set(0xb8742a); })] }).a;
  const T = []; for (const [x, y, z, ry] of [[0, 0.18, 0.252, 0.05], [0.02, 0.54, 0.252, -0.04], [1.0, 0.18, 0.302, 0.12], [0.95, 0.54, 0.252, 0.3]]) T.push(xf(quadUV(0.5, 0.2, 0, 0, 1, 1), x - Math.sin(ry) * 0, y, z + (ry > 0.2 ? 0.03 : 0), 0, ry)); out.text = mergeGeometries(T); out.text.computeBoundingSphere(); return out; }
export function shellCrates(opts = {}) { const count = clamp(opts.count === undefined ? 6 : opts.count | 0, 1, 12), o = prop(), g = o.take('crates', crateGeo); o.mesh(g.body, M.body); const sh = new THREE.InstancedMesh(g.shell, M.metal, count); sh.castShadow = true; o.group.add(sh); o.own.push(sh); o.rounds = [];
  for (let i = 0; i < count; i++) { const inBox = i < 6, x = inBox ? -1.05 - 0.3 + (i % 3) * 0.3 : -0.4 + (i - 6) * 0.14, z = inBox ? 0.1 - 0.1 + Math.floor(i / 3) * 0.2 : 0.95; o.rounds.push(new THREE.Vector3(x, inBox ? 0.3 : 0.05, z)); _m.compose(o.rounds[i], _q.setFromEuler(_e.set(inBox ? 0 : HP, inBox ? 0 : 0.2 * i, 0)), ONE); sh.setMatrixAt(i, _m); } sh.instanceMatrix.needsUpdate = true;
  const label = text(opts.label || '4 IN  H.E.', 12).toUpperCase(), pn = paint(o, 256, 96, (x) => { x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#d9d2a0'; x.font = '900 44px Arial, Helvetica, sans-serif'; x.fillText(label, 128, 34, 240); x.font = '700 22px Arial, Helvetica, sans-serif'; x.fillText(text(opts.sub || 'FUZED  ·  HANDLE WITH CARE', 30), 128, 76, 240); wear(x, 256, 96, 4, 70); }); o.mesh(g.text, pn.m, o.group, false);
  o.count = count; o.setCount = (k) => { o.count = sh.count = clamp(k | 0, 0, count); }; o.colliders.push(col(0.5, 0.36, 0, 1.0, 0.36, 0.3), col(-1.05, 0.15, 0.1, 0.47, 0.15, 0.27)); return o; }

// A LATCH WHEEL at the head of a pen (and the belly release on the gallery): a spoked ring of their metal on a stalk, a slot of
// light behind it that goes from amber to dark as it is turned. turn(0..1) sets how far round it is; three full turns in all.
function latchGeo() { const r = rnd(800), A = [], AL = 0xd9d6d0, DK = 0x8f8d88, out = {}; A.push(lat(r, DK, [[0, 0], [0.45, 0], [0.3, 0.2], [0.13, 0.4], [0.11, 1.15], [0.2, 1.25], [0.2, 1.5], [0, 1.55]], 9)); A.push(box(r, DK, 0.5, 0.5, 0.2, 0, 1.3, -0.12)); out.post = bake({ a: A }).a;
  const Wh = [], wr = rnd(801); Wh.push(pt(new THREE.TorusGeometry(0.42, 0.045, 6, 20), AL, wr, 0.14)); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; Wh.push(tub(wr, AL, [[0, 0, 0.02], [Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.08], [Math.cos(a + 0.5) * 0.42, Math.sin(a + 0.5) * 0.42, 0]], 0.028, 4, 6)); } Wh.push(pt(xf(domeG(8, 3), 0, 0, 0.0, HP, 0, 0, 0.1, 0.08, 0.1), DK, wr)); Wh.push(pt(xf(new THREE.IcosahedronGeometry(0.06, 0), 0.42, 0, 0.05), DK, wr)); out.wheel = bake({ a: Wh }).a;
  out.glow = bake({ a: [pt(xf(new THREE.PlaneGeometry(0.34, 0.07), 0, 1.3, -0.015), 0xffc060, r, 0.1, null, 1), pt(xf(new THREE.PlaneGeometry(0.05, 0.05), 0.19, 1.47, -0.015), 0xffc060, r, 0.1, null, 1), pt(xf(new THREE.PlaneGeometry(0.05, 0.05), -0.19, 1.47, -0.015), 0xffc060, r, 0.1, null, 1)] }).a; return out; }
export function latchWheel() { const o = prop(), g = o.take('latch', latchGeo), gm = glowMat(o); o.mesh(g.post, M.alien); o.mesh(g.glow, gm, o.group, false); const wh = o.wheel = o.mesh(g.wheel, M.alien); wh.position.set(0, 1.3, 0.1); o.turned = 0; let at = 0;
  o.colliders.push(col(0, 0.75, 0, 0.3, 0.75, 0.3)); o.use = new THREE.Vector3(0, 0, 0.8); o.lights.push({ p: new THREE.Vector3(0, 1.3, 0.2), color: 0xffc060, level: 0.3 }); o.turn = (k) => { o.turned = clamp(k, 0, 1); };
  o.update = (dt, t) => { at += clamp(o.turned - at, -dt * 0.5, dt * 0.5); wh.rotation.z = -at * TAU * 3; const lv = (1 - at) * (0.75 + 0.2 * Math.sin(t * 2.3)); gm.color.setScalar(lv); o.lights[0].level = lv * 0.3; }; return o; }

// THE STRIP HEAP: what they were made to leave. Shoes in pairs and not in pairs, packs, coats, a pram on top. No colour brighter than a child's coat.
function heapGeo() { const r = rnd(810), B = [], P = (g) => B.push(g), H = (x, z) => 1.5 * Math.max(0, 1 - (x * x / 9 + z * z / 6.2));
  P(blob(r, 0x3a3630, 2.6, 0, 0, 0, 1.15, 0.58, 0.95, 2, 0.16, 0.35, (c) => { const t = r(); if (t < 0.2) c.set(0x423e48); else if (t < 0.35) c.set(0x48423a); c.multiplyScalar(0.75 + r() * 0.3); }));
  for (let k = 0; k < 70; k++) { const a = r() * TAU, d = Math.sqrt(r()) * 3.1, x = Math.cos(a) * d, z = Math.sin(a) * d * 0.82, y = H(x, z) + 0.03; P(box(r, [0x16120f, 0x241a14, 0x3a2a1e, 0x1d1f26, 0x4a3324][k % 5], 0.1, 0.07, 0.26, x, y + 0.03, z, (r() - 0.5) * 0.8, r() * 6, (r() - 0.5) * 0.8)); } // shoes
  for (let k = 0; k < 16; k++) { const a = r() * TAU, d = Math.sqrt(r()) * 2.5, x = Math.cos(a) * d, z = Math.sin(a) * d * 0.82; P(blob(r, [0x4a4d3a, 0x39455a, 0x5a2f2b, 0x30343c, 0x6b5a3d][k % 5], 0.3 + r() * 0.12, x, H(x, z) + 0.12, z, 1, 0.75, 0.7, 1, 0.22, 0.25, null, r() * 3)); if (k % 3 === 0) P(tub(r, 0x1a1715, [[x, H(x, z) + 0.2, z], [x + 0.3, H(x, z) + 0.35, z + 0.1], [x + 0.5, H(x + 0.5, z) + 0.05, z + 0.2]], 0.015, 3, 5)); } // packs, straps out
  for (let k = 0; k < 26; k++) { const a = r() * TAU, d = Math.sqrt(r()) * 2.9, x = Math.cos(a) * d, z = Math.sin(a) * d * 0.82; P(blob(r, [0x6d6a62, 0x3d4658, 0x5b3a34, 0x7b7466, 0x8a3a3a, 0xb9ad98][k % 6], 0.42, x, H(x, z) + 0.05, z, 1.5, 0.22, 1, 1, 0.3, 0.2, null, r() * 3)); } // coats
  { const U = [], bl = 0x1d1f26; U.push(pt(new THREE.CylinderGeometry(0.34, 0.3, 0.9, 8, 1, false, 0, Math.PI).rotateZ(HP).rotateX(Math.PI).translate(0, 0.62, 0), bl, r, 0.3), pt(new THREE.SphereGeometry(0.36, 7, 5, 0, Math.PI, 0, HP).rotateY(HP).translate(-0.25, 0.64, 0), 0x2a2d38, r, 0.3)); for (const [x, z] of [[-0.3, 0.3], [0.3, 0.3], [-0.3, -0.3], [0.3, -0.3]]) U.push(cyl(r, 0x8a8a86, 0.17, 0.17, 0.03, 8, x, 0.17, z, HP)); U.push(cyl(r, 0x8a8a86, 0.015, 0.015, 0.7, 4, 0.62, 0.8, 0, 0, 0, -0.7)); const g = mergeGeometries(U); for (const u of U) u.dispose(); P(xf(g, 0.4, 1.35, 0.1, 0.5, 0.7, 0.9)); }
  P(box(r, 0xc9c4b4, 0.16, 0.012, 0.11, 2.9, 0.01, 1.4, 0, 0.6)); P(cyl(r, 0xb9a25a, 0.05, 0.05, 0.02, 8, -2.7, 0.02, 1.7)); return bake({ body: B }); }
export function stripHeap() { const o = prop(), g = o.take('heap', heapGeo); o.mesh(g.body, M.body); o.colliders.push(col(0, 0.6, 0, 2.3, 0.7, 1.8)); return o; }

// Small things for a hand or a floor, one mesh each: carried(kind) with kind one of CARRIED. Origin is the grip (or the middle of what lies down).
// The handbell rings: ring() swings it for about a second and calls onStrike(worldPos, loudness) at each stroke.
export const CARRIED = ['handbell', 'loudhailer', 'shell', 'boathook', 'sack', 'bale', 'pack', 'stretcher', 'grate', 'bollard', 'lantern', 'stick'];
function carriedGeo(kind) { const r = rnd(820 + CARRIED.indexOf(kind)), B = [], P = (g) => B.push(g), W = 0x5a4a36;
  if (kind === 'handbell') { P(cyl(r, 0x3d3024, 0.016, 0.02, 0.15, 6, 0, 0.02, 0)); P(lat(r, 0x9a7636, [[0.075, -0.2], [0.07, -0.19], [0.05, -0.12], [0.04, -0.07], [0.02, -0.055], [0, -0.055]], 10)); P(lat(r, 0x4a3a1e, [[0, -0.065], [0.035, -0.08], [0.045, -0.13], [0.065, -0.195], [0.075, -0.2]], 10)); P(pt(new THREE.IcosahedronGeometry(0.015, 0).translate(0.02, -0.17, 0), 0x2a2a2c, r)); }
  else if (kind === 'loudhailer') { P(lat(r, 0x8a8f92, [[0.03, 0], [0.035, 0.02], [0.13, 0.36], [0.135, 0.36], [0.125, 0.36], [0.03, 0.03], [0.02, 0.0], [0.03, 0]], 10, 0, 0, 0, HP)); P(box(r, 0x2a2a2c, 0.03, 0.12, 0.035, 0, -0.07, 0.08)); P(cyl(r, 0x2a2a2c, 0.035, 0.035, 0.05, 8, 0, 0, -0.02, HP)); }
  else if (kind === 'shell') P(pt(lathe([[0, 0], [0.05, 0], [0.05, 0.3], [0.052, 0.31], [0.05, 0.33], [0.035, 0.44], [0.012, 0.5], [0, 0.5]], 9).translate(0, -0.25, 0), 0x9a7636, r, 0.12, (c, x, y) => { if (y > 0.08) c.set(0x4a4f52); else if (y > 0.05) c.set(0xb8742a); }));
  else if (kind === 'boathook') { P(cyl(r, 0x8a7a5a, 0.016, 0.02, 2.6, 6, 0, 0.6, 0)); P(pt(new THREE.ConeGeometry(0.018, 0.12, 5).translate(0, 1.96, 0), 0x4a4f52, r)); P(tub(r, 0x4a4f52, [[0, 1.82, 0], [0.07, 1.86, 0], [0.09, 1.78, 0], [0.05, 1.72, 0]], 0.009, 4, 6)); }
  else if (kind === 'sack') { P(blob(r, 0x8a7f69, 0.32, 0, 0, 0, 0.9, 1.3, 0.7, 1, 0.14, 0.14)); P(pt(new THREE.ConeGeometry(0.09, 0.16, 6).translate(0, 0.45, 0), 0x7d7460, r)); }
  else if (kind === 'bale') { P(pt(jit(new THREE.BoxGeometry(0.8, 0.45, 0.5, 3, 2, 2), r, 0.04), 0x8d8a80, r, 0.1, (c, x) => { if (Math.abs(Math.abs(x) - 0.22) < 0.05) c.set(0x3a2a1e); })); }
  else if (kind === 'pack') { P(blob(r, 0x4a4d3a, 0.24, 0, 0, 0, 0.85, 1.15, 0.6, 1, 0.1, 0.14)); P(box(r, 0x3c3f30, 0.3, 0.1, 0.22, 0, 0.25, 0.02)); for (const sx of [1, -1]) P(tub(r, 0x2a2622, [[sx * 0.12, 0.2, 0.13], [sx * 0.14, 0, 0.19], [sx * 0.12, -0.2, 0.13]], 0.012, 3, 5)); P(pt(new THREE.CylinderGeometry(0.06, 0.06, 0.36, 7).rotateZ(HP).translate(0, 0.34, 0), 0x55604a, r)); }
  else if (kind === 'stretcher') { for (const sx of [1, -1]) P(cyl(r, W, 0.022, 0.022, 2.3, 6, sx * 0.28, 0, 0, HP)); P(pt(new THREE.BoxGeometry(0.56, 0.02, 1.85, 2, 1, 4), 0x8a8468, r, 0.12, (c, x, y, z) => { if (Math.abs(z) < 0.5 && r() < 0.5) c.multiplyScalar(0.8); })); for (const z of [0.85, -0.85]) P(box(r, 0x24272a, 0.6, 0.03, 0.03, 0, -0.03, z)); }
  else if (kind === 'grate') { P(box(r, 0x050505, 0.9, 0.01, 0.6, 0, 0.012, 0)); for (const s of [1, -1]) { P(box(r, 0x2a2c2e, 0.96, 0.03, 0.05, 0, 0.02, s * 0.3)); P(box(r, 0x2a2c2e, 0.05, 0.03, 0.6, s * 0.455, 0.02, 0)); } for (let k = 0; k < 8; k++) P(box(r, 0x2a2c2e, 0.035, 0.03, 0.56, -0.38 + k * 0.108, 0.02, 0, 0, 0, 0, 0.3)); }
  else if (kind === 'bollard') { P(lat(r, 0x1f2224, [[0, 0], [0.24, 0], [0.2, 0.12], [0.15, 0.2], [0.15, 0.55], [0.26, 0.62], [0.26, 0.72], [0.1, 0.8], [0, 0.8]], 10, 0, 0, 0, 0, 0, 0, 0.2, (c) => { if (r() < 0.3) c.lerp(_c2.set(0x6a4a34), 0.5); })); P(tor(r, 0x8a7a5a, 0.19, 0.03, 0, 0.42, 0, HP, 0, 0, 10, 4)); P(tor(r, 0x8a7a5a, 0.19, 0.03, 0, 0.36, 0, HP, 0, 0, 10, 4)); P(tub(r, 0x8a7a5a, [[0.19, 0.38, 0], [0.5, 0.1, 0.3], [1.2, 0.03, 0.5], [1.5, 0.03, 0.2], [1.3, 0.03, -0.1]], 0.03, 4, 10)); }
  else if (kind === 'lantern') { P(cyl(r, 0x2a2a2c, 0.07, 0.08, 0.04, 8, 0, -0.26, 0)); P(cyl(r, 0x2a2a2c, 0.05, 0.07, 0.06, 8, 0, -0.07, 0)); for (let k = 0; k < 4; k++) P(cyl(r, 0x2a2a2c, 0.006, 0.006, 0.16, 3, Math.cos(k * HP) * 0.065, -0.17, Math.sin(k * HP) * 0.065)); P(tor(r, 0x2a2a2c, 0.05, 0.006, 0, 0, 0, 0, 0, 0, 8, 3)); P(pt(new THREE.IcosahedronGeometry(0.045, 0).translate(0, -0.18, 0), 0xffd9a0, r, 0, (c) => c.multiplyScalar(3), 1)); }
  else { P(cyl(r, W, 0.014, 0.018, 0.95, 6, 0, -0.42, 0)); P(tub(r, W, [[0, 0.05, 0], [0, 0.1, 0.03], [0, 0.09, 0.1]], 0.016, 5, 5)); } // a walking stick (Tomas's)
  return bake({ body: B }); }
export function carried(kind = 'handbell') { kind = CARRIED.includes(kind) ? kind : 'handbell'; const o = prop(), g = o.take('carried_' + kind, () => carriedGeo(kind)), m = o.mesh(g.body, kind === 'handbell' || kind === 'shell' ? M.metal : M.body); o.kind = kind;
  if (kind === 'bollard') o.colliders.push(col(0, 0.4, 0, 0.25, 0.4, 0.25)); if (kind === 'lantern') o.lights.push({ p: new THREE.Vector3(0, -0.18, 0), color: 0xffd9a0, level: 0.5 });
  if (kind === 'handbell') { let T = 0, last = 0; o.onStrike = null; o.ring = (secs = 1.1) => { T = Math.max(T, secs); }; o.update = (dt) => { if (T <= 0) { m.rotation.z *= Math.max(0, 1 - dt * 8); return; } T -= dt; const a = Math.sin(T * 21) * 0.5 * Math.min(1, T * 3), s = Math.sign(a); m.rotation.z = a; if (s !== last && s !== 0) { last = s; if (o.onStrike) o.onStrike(m.getWorldPosition(_u), Math.min(1, T * 3)); } }; } return o; }

// ================================================================== for the other engineers
// size: footprint [x, z] and height in metres about the origin; cost: [draw calls, triangles] as measured by test/setprops.js;
// state: what moves; hooks: what the director reads. Colliders are boxes { c, h, yaw } in the prop's space (yaw about +Y, three.js
// sense); a collider with .off set should be skipped; .deck / .rail / .gate say what it is. Every prop also has emitters[] (p, kind,
// on, size; worldOf(e, out)) and lights[] (p, color, level; worldOf) where it has any, and dispose().
export const PROP_INFO = {
  ironclad: { size: [10, 76, 22], origin: 'waterline amidships, bow +Z, port +X', cost: [9, 9500], colliders: '3 hull boxes', state: 'aim(p) fire() setDamage(0..1) ram() setSpeed(0..1) setLights(b)', hooks: 'shot {pos,dir}; emitters: 2 funnel, 5 fire, 1 spray; lights: port, starboard, masthead, fire; mooring[2], gangway; opts name/number/board' },
  battery: { size: [8, 9, 1.7], per: 'gun, 8 m apart on X; muzzle +Z', cost: [4, 3040], colliders: 'gun + limber box each', state: 'aim(p[, i]) fire(i) setWrecked(i[, hot])', hooks: 'crewSlots (4 a gun: layer, loader, no1, ammo; .dead once wrecked), shot {pos,dir}' },
  fieldGun: { size: [3.3, 9.5, 1.7], cost: [4, 3040], colliders: '2', state: 'as battery(1); .gun', hooks: 'crewSlots' },
  cylinder: { size: [70, 95, 16], origin: 'centre of the crater; way in and furrow on +Z', cost: [9, 8000], colliders: '11 rim boxes (gap +Z), 2 hull', state: 'setOpen(0..1) setHeat(0..1); opts pipe -> pipe.setFill(0..1, colour)', hooks: 'onTick(pos, heat); lights[0] the mouth; emitters: shimmer, steam; lid, hull' },
  pitWorks: { size: [58, 58, 12], origin: 'centre; way in on +Z', cost: [6, 7000], colliders: '11 bank boxes, cradle, frame, furnace, ingots', state: 'setStage(0..3) setRunning(b)', hooks: 'emitters: stack smoke (tint green), sparks; lights: furnace mouth, the eye (stage 3); boom' },
  barricade: { size: [10, 5, 2.6], kinds: 'carts | sandbags | bus', cost: [2, 7800], colliders: '1-4', state: 'none', hooks: 'lights (the lamp on the bags)' },
  checkpoint: { size: [12, 4, 3.9], origin: 'middle of the road, road runs along Z, bar across X', cost: [4, 1700], colliders: '9 (barCollider.off when up)', state: 'setOpen(0..1)', hooks: 'crewSlots, lights: lamp, brazier; emitter: brazier; checkpoint(lines)' },
  signalTower: { size: [4, 4, 9], cost: [4, 1100], colliders: '1', state: 'launch(red|green|white[, { height, windX, windZ }])', hooks: 'returns flare { pos (world), level, color }; onBurst(flare); flares[3]; top; crewSlots' },
  refugeeCamp: { size: 'radius o.R (about 6 + n)', origin: 'centre; notice board on +Z edge', cost: [4, 4500], colliders: 'one a shelter + board', state: 'setLivedIn() setAbandoned() setBurnt()', hooks: 'crewSlots (5 a fire sitting, 1 a shelter), emitters/lights one a fire; opts seed, lines, title, state' },
  lighthouse: { size: [16, 12, 26], cost: [5, 2900], colliders: 'tower, cottage, steps', state: 'setLit(b) (two seconds up or down); opts reach, spread, period, lit', hooks: 'beamDir(out), head, door, lampRoom, lights[0]' },
  churchBell: { size: [3, 3, 3.8], cost: [4, 1700], colliders: '1 (none without the frame)', state: 'toll(k) setTolling(b[, amp]) kick(ix)', hooks: 'onStrike(worldPos, loudness); opts frame:false' },
  bellmanBell: { size: [1.9, 1.3, 3.5], origin: 'the point it hangs from; mouth 2.1 m below at scale 1', cost: [3, 1800], colliders: 'none', state: 'kick(ix, iz) on each footfall, toll(k)', hooks: 'onStrike(worldPos, loudness); radius, mouth; opts scale' },
  lifeboats: { size: [2.2, 7.6, 1.2], per: 'boat', cost: [2, 840], colliders: 'none (boats move)', state: 'setBoat(i, x, z, yaw) setRowing(i | -1, strokes/s)', hooks: 'crewSlots (9 a boat: 4 oar, cox, 4 passenger), slotWorld(slot, out) -> yaw; boats[]' },
  pier: { size: [7, 'len', 5], origin: 'shore end at the waterline, runs +Z', cost: [2, 4800], colliders: 'piles, rails (.deck: only matter on the deck), shelter', state: 'none', hooks: 'walk {y,x0,x1,z0,z1}, under {.., headroom}, stair {top, foot}, gaps[] (z of missing boards), head, lights; opts deckY' },
  cellarSet: { size: [6.5, 6, 2.6], origin: 'middle of the room floor; the crack looks out +Z', cost: [9, 9400], colliders: 'one a piece (.piece names it)', state: 'pumpStroke() setHatch(0..1) rustle(k)', hooks: 'pieces { peepWall, beams, pump, coal, shelves, curtain, hatch }.group; peep { eye, dir, slot }; onSqueal(pos)' },
  harvestFrame: { size: [25, 9.5, 8.3], origin: 'centre, long axis X', cost: [5, 16900], colliders: '2 vats, 14 rib feet', state: 'setRunning(b) setColor(hex)', hooks: 'cradles[12] (hang points), lights: vats, spine; emitters: steam at each vat' },
  banner: { size: [4.6, 0.3, 3.7], cost: [2, 250], colliders: 'poles', state: 'setText(s)', hooks: 'styles cloth | black | military | wall' },
  noticeBoard: { size: [2.1, 0.4, 2.6], cost: [2, 100], colliders: '1', state: 'setLines(lines[, title]) strike(i[, on])', hooks: 'opts title, struck[], columns: 2 (the boat list)' },
  blackboard: { size: [0.64, 0.03, 0.48], cost: [2, 30], colliders: 'none (easel: 1)', state: 'setLines(lines) setTally({ souls, rations, count })', hooks: 'opts kind: easel, tally' },
  wallOfNames: { size: [4.2, 0.3, 2.6], cost: [3, 600], colliders: '1', state: 'setNames(names, crossed) setCrossed(i, b) addName(s)', hooks: 'lights (the candles); opts title; 80 names of 22 characters at most' },
  graveRow: { size: ['1.5 n', 2.6, 1.2], cost: [2, 2500], colliders: 'one a marker', state: 'setNames(names)', hooks: 'opts names, seed, open' },
  chalkRings: { size: 'one 0.5 m mark a door', cost: [1, '2 a mark'], colliders: 'none', state: 'setKind(i, ring | struck | double | none)', hooks: 'marks: [{ x, y, z, yaw, kind, size }], up to 400' },
  ashRing: { size: ['2.4 r', '2.4 r', 0.2], cost: [1, 700], colliders: 'none', state: 'none', hooks: 'radius; emitter ash (off)' },
  stillRamp: { size: [7, 14, 3.2], origin: 'foot of the ramp, runs up +Z', cost: [2, 700], colliders: 'side walls', state: 'none', hooks: 'walk { yAt(z) }, top; opts len, width, rise' },
  glassTrough: { size: ['len', 0.6, 0.6], cost: [2, 900], colliders: '1', state: 'setFill(0..1, colour)', hooks: 'pipe' },
  standpipe: { size: [5.5, 11, 1.4], origin: 'the pipe; the rail runs out +Z', cost: [1, 900], colliders: 'pipe, 4 rails (.rail)', state: 'setRunning(b)', hooks: 'queueSlots (opts.queue, to 60), tap, emitter water' },
  chainedGate: { size: [2.7, 0.2, 2.6], cost: [4, 1500], colliders: 'posts + the gate (.off when open)', state: 'setChained(b) setOpen(0..1) shake()', hooks: 'opts width, chained' },
  shellCrates: { size: [2.6, 1.6, 0.8], cost: [3, 600], colliders: '2', state: 'setCount(k)', hooks: 'rounds[] (places), opts count, label, sub' },
  latchWheel: { size: [0.9, 0.6, 1.8], cost: [3, 500], colliders: '1', state: 'turn(0..1)', hooks: 'use (where to stand), wheel, lights' },
  stripHeap: { size: [6, 5, 1.9], cost: [1, 6500], colliders: '1', state: 'none', hooks: '' },
  carried: { size: 'hand-sized (stretcher 2.3 m, boathook 2.6 m)', cost: [1, 300], colliders: 'bollard only', state: 'handbell: ring(secs)', hooks: 'CARRIED lists the kinds; handbell onStrike(pos, loudness)' },
};


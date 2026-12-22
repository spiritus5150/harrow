// Procedural bodies for the two Tripod castes. Original designs:
//  - PYRE (hunter-killer): a hooded war-helm of overlapping plates, a crown of swept spines, twin mandible blades
//    over a three-lens eye, and a pronged heat lance slung under the chin.
//  - GLEANER (collector): a broad hunched carrier with a visor, two rib-cage baskets slung off its back, four
//    grasping tentacles and a probe tentacle with a camera head.
// Both walk on three flexible, armoured, vertebra-chain legs ending in three-taloned feet.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Mats } from '../core/assets.js';

const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

// vertex colours double as cheap ambient occlusion: undersides and inward faces go darker
function shade(g, lo = 0.5) {
  if (!g.attributes.normal) g.computeVertexNormals(); if (g.index) g = g.toNonIndexed(); const n = g.attributes.normal, c = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) { const k = lo + (1 - lo) * (n.getY(i) * 0.5 + 0.5); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k; }
  // box-projected UVs so the hull texture tiles evenly over every part
  const p = g.attributes.position, uv = new Float32Array(n.count * 2); for (let i = 0; i < n.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); if (ay >= ax && ay >= az) { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getZ(i); } else if (ax >= az) { uv[i * 2] = p.getZ(i); uv[i * 2 + 1] = p.getY(i); } else { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getY(i); } }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); return g;
}
function xf(g, px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) { _m.compose(_v.set(px, py, pz), _q.setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz)); g.applyMatrix4(_m); return g; }
// tapered tube through points; rad(t) gives the radius, flat squashes the cross-section
export function tube(pts, rad, sides = 7, segs = 14, flat = 1) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))); const fr = curve.computeFrenetFrames(segs, false); const pos = [], idx = [];
  for (let i = 0; i <= segs; i++) { const t = i / segs, c = curve.getPointAt(t), r = typeof rad === 'function' ? rad(t) : rad, N = fr.normals[i], B = fr.binormals[i];
    for (let j = 0; j < sides; j++) { const a = j / sides * Math.PI * 2, cx = Math.cos(a) * r, cy = Math.sin(a) * r * flat; pos.push(c.x + N.x * cx + B.x * cy, c.y + N.y * cx + B.y * cy, c.z + N.z * cx + B.z * cy); } }
  for (let i = 0; i < segs; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides, c = a + sides, d = b + sides; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
const sphere = (r, w = 16, h = 10, ...a) => new THREE.SphereGeometry(r, w, h, ...a);
// one armour plate of the hood: the top cap of an ellipsoid
const plate = (w, h, l, z, y, pitch, cover = 0.56) => xf(sphere(1, 22, 9, 0, Math.PI * 2, 0, Math.PI * cover), 0, y, z, pitch, 0, 0, w, h, l);
// glowing seam along the rear lip of a plate
const seam = (w, h, z, y, pitch, r = 0.07) => xf(new THREE.TorusGeometry(1, r / w, 5, 26, Math.PI), 0, y, z, pitch, 0, 0, w, h, w);

function bake(parts) { // {matName: [geometries]} -> Group of merged meshes
  const g = new THREE.Group(); for (const k in parts) { if (!parts[k].length) continue; const geo = mergeGeometries(parts[k].map((p) => shade(p, k === 'emit' ? 1 : 0.45))); const m = new THREE.Mesh(geo, k === 'emit' ? null : Mats[k]); m.userData.emit = k === 'emit'; m.castShadow = k !== 'emit'; m.frustumCulled = false; g.add(m); } return g;
}
const mirror = (fn) => { fn(1); fn(-1); };

function hips(P, R, y) { const out = []; for (const a of [Math.PI, 1.047, -1.047]) { /* one leg behind, two in front, either side of the weapon */ const x = Math.sin(a) * R, z = Math.cos(a) * R; out.push(new THREE.Vector3(x, y, z)); P.alien_joint.push(xf(sphere(1.15, 14, 10), x, y, z)); P.alien_hull.push(xf(sphere(1, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), x, y + 0.25, z, 0, a, 0, 1.55, 1.15, 1.55)); P.emit.push(xf(new THREE.TorusGeometry(1.2, 0.06, 5, 20), x, y - 0.05, z, Math.PI / 2, 0, 0)); } return out; }

function eyeGroup(emitMat, big, side) {
  const e = new THREE.Group(); const dark = [], em = [];
  dark.push(xf(new THREE.TorusGeometry(big * 1.22, big * 0.3, 8, 22), 0, 0, -0.1)); em.push(xf(sphere(big, 18, 12), 0, 0, 0, 0, 0, 0, 1, 1, 0.6));
  dark.push(xf(new THREE.CylinderGeometry(big * 1.3, big * 1.6, 1.6, 14, 1, true), 0, 0, -0.9, Math.PI / 2, 0, 0));
  for (const s of side) { em.push(xf(sphere(s[2], 12, 8), s[0], s[1], -0.15, 0, 0, 0, 1, 1, 0.6)); dark.push(xf(new THREE.TorusGeometry(s[2] * 1.3, s[2] * 0.3, 6, 14), s[0], s[1], -0.2)); }
  const a = new THREE.Mesh(mergeGeometries(dark.map((g) => shade(g))), Mats.alien_joint), b = new THREE.Mesh(mergeGeometries(em.map((g) => shade(g, 1))), emitMat); a.castShadow = true; a.frustumCulled = b.frustumCulled = false; e.add(a, b); return e;
}

export function buildPyre(emitMat) {
  const P = { alien_hull: [], alien_joint: [], metal_dark: [], emit: [] };
  // thorax and ribbed underbelly
  P.alien_joint.push(xf(sphere(1, 20, 14), 0, -0.2, 0, 0, 0, 0, 2.7, 2.0, 4.3));
  for (let i = 0; i < 6; i++) { const z = -3 + i * 1.15, w = 2.75 - Math.abs(i - 2.5) * 0.22; P.metal_dark.push(xf(new THREE.TorusGeometry(1, 0.085, 6, 22, Math.PI), 0, -0.3, z, 0, 0, Math.PI, w, 2.05, w)); }
  // the hood: five overlapping plates, each riding over the one behind, the last a long brow
  const pl = [[2.5, 1.5, 2.2, -3.6, 0.55, -0.28], [3.3, 1.95, 2.5, -2.2, 0.85, -0.16], [3.9, 2.3, 2.7, -0.5, 1.0, -0.04], [3.75, 2.2, 2.7, 1.2, 0.9, 0.14], [3.1, 1.7, 3.3, 2.9, 0.55, 0.36]];
  for (const [w, h, l, z, y, p] of pl) { P.alien_hull.push(plate(w, h, l, z, y, p)); P.emit.push(seam(w * 0.99, h * 0.99, z - l * 0.42, y - 0.02, p + 0.5)); }
  // dorsal crest
  { const sh = new THREE.Shape(); sh.moveTo(-3.6, 0); sh.quadraticCurveTo(-2.6, 2.9, 0.2, 1.5); sh.quadraticCurveTo(2.2, 0.9, 3.6, 0); sh.lineTo(-3.6, 0); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.09, bevelSegments: 1, curveSegments: 10 }); P.alien_hull.push(xf(g, 0.11, 2.75, 0, 0, -Math.PI / 2, 0)); }
  // crown of swept spines
  for (const [x, y, z, len, lift, out] of [[0.9, 2.6, -2.4, 7.5, 3.2, 1.6], [1.9, 2.0, -2.9, 6.2, 2.2, 3.0], [2.6, 1.1, -3.2, 5.0, 1.0, 3.8], [0, 2.9, -3.0, 8.5, 4.2, 0]]) mirror((s) => { if (!x && s < 0) return; P.alien_hull.push(tube([[x * s, y, z], [(x + out * 0.35) * s, y + lift * 0.7, z - len * 0.45], [(x + out) * s, y + lift, z - len]], (t) => 0.3 * (1 - t) + 0.03, 6, 10, 0.6)); });
  // mandible blades framing the eye
  mirror((s) => { P.alien_hull.push(tube([[2.3 * s, -0.2, 3.0], [2.5 * s, -1.6, 5.0], [1.5 * s, -2.9, 6.9], [0.75 * s, -3.3, 7.9]], (t) => 0.62 * (1 - t) ** 0.8 + 0.03, 6, 14, 0.42)); P.emit.push(tube([[2.15 * s, -0.5, 3.2], [2.3 * s, -1.7, 5.0], [1.42 * s, -2.8, 6.6]], 0.05, 4, 10)); });
  // throat cables
  mirror((s) => P.metal_dark.push(tube([[1.2 * s, -1.2, 3.4], [1.6 * s, -2.4, 2.2], [1.0 * s, -2.3, 0.6]], 0.16, 5, 8)));
  // belly tendrils
  for (let i = 0; i < 9; i++) { const a = i * 2.4, x = Math.sin(a) * 1.5, z = -2 + i * 0.5, len = 3.5 + (i * 37 % 10) * 0.35; P.metal_dark.push(tube([[x, -1.8, z], [x * 1.2, -1.8 - len * 0.5, z - 0.5], [x * 1.1 + Math.sin(i) * 0.5, -1.8 - len, z - 1.3]], (t) => 0.11 * (1 - t) + 0.02, 5, 8)); }
  const hp = hips(P, 3.3, -1.5);
  const hull = bake(P); for (const m of hull.children) if (m.userData.emit) m.material = emitMat;
  const eye = eyeGroup(emitMat, 0.85, [[-1.45, 0.35, 0.34], [1.45, 0.35, 0.34]]); eye.position.set(0, -0.75, 4.7); hull.add(eye);
  // heat lance
  const emitter = new THREE.Group(); emitter.position.set(0, -2.35, 3.2); { const d = [], e = [];
    d.push(xf(new THREE.CylinderGeometry(0.34, 0.46, 3.0, 10), 0, 0, 1.5, Math.PI / 2, 0, 0)); d.push(xf(sphere(0.7, 12, 8), 0, 0, 0));
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; d.push(tube([[Math.cos(a) * 0.5, Math.sin(a) * 0.5, 1.6], [Math.cos(a) * 0.85, Math.sin(a) * 0.85, 2.9], [Math.cos(a) * 0.3, Math.sin(a) * 0.3, 4.3]], (t) => 0.17 * (1 - t) + 0.03, 5, 8, 0.6)); }
    e.push(xf(sphere(0.3, 10, 8), 0, 0, 3.1)); e.push(xf(new THREE.TorusGeometry(0.42, 0.05, 5, 14), 0, 0, 2.2));
    const a = new THREE.Mesh(mergeGeometries(d.map((g) => shade(g))), Mats.alien_joint), b = new THREE.Mesh(mergeGeometries(e.map((g) => shade(g, 1))), emitMat); a.castShadow = true; a.frustumCulled = b.frustumCulled = false; emitter.add(a, b); }
  const emitTip = new THREE.Object3D(); emitTip.position.z = 3.5; emitter.add(emitTip); hull.add(emitter);
  return { hull, eye, emitter, emitTip, hips: hp, hitR: 4.4, eyeR: 1.5 };
}

// a plain human figure: basket captives, and the rows in the Pens
export function figureGeo() { return mergeGeometries([shade(xf(new THREE.CapsuleGeometry(0.24, 0.75, 3, 8), 0, 0.72, 0)), shade(xf(sphere(0.15, 8, 6), 0, 1.42, 0.06)), shade(xf(new THREE.CapsuleGeometry(0.1, 0.6, 2, 6), 0.3, 0.75, 0.1, 0.3, 0, 0.2)), shade(xf(new THREE.CapsuleGeometry(0.1, 0.6, 2, 6), -0.3, 0.75, 0.1, 0.3, 0, -0.2))]); }
export function buildGleaner(emitMat) {
  const P = { alien_hull: [], alien_joint: [], metal_dark: [], emit: [] };
  P.alien_joint.push(xf(sphere(1, 20, 14), 0, -0.3, 0, 0, 0, 0, 3.3, 2.1, 4.9));
  for (let i = 0; i < 7; i++) { const z = -3.6 + i * 1.15, w = 3.35 - Math.abs(i - 3) * 0.2; P.metal_dark.push(xf(new THREE.TorusGeometry(1, 0.08, 6, 22, Math.PI), 0, -0.4, z, 0, 0, Math.PI, w, 2.2, w)); }
  // low, broad, hunched plates and a flat skull-plate over the visor
  const pl = [[3.4, 2.2, 2.6, -3.4, 0.9, -0.32], [4.5, 2.7, 3.0, -1.2, 1.25, -0.1], [4.6, 2.3, 2.9, 1.0, 0.95, 0.16], [3.9, 1.35, 3.0, 3.3, 0.35, 0.3]];
  for (const [w, h, l, z, y, p] of pl) { P.alien_hull.push(plate(w, h, l, z, y, p, 0.54)); P.emit.push(seam(w * 0.99, h * 0.99, z - l * 0.42, y - 0.02, p + 0.5, 0.06)); }
  // twin shoulder horns
  mirror((s) => P.alien_hull.push(tube([[3.2 * s, 1.6, 0.4], [4.9 * s, 3.0, -0.6], [5.6 * s, 4.9, -2.4]], (t) => 0.42 * (1 - t) + 0.04, 6, 10, 0.6)));
  // visor
  P.emit.push(xf(new THREE.TorusGeometry(3.0, 0.16, 5, 20, 1.5), 0, -0.55, 2.6, Math.PI / 2, 0, Math.PI / 2 - 0.75, 1, 1, 1));
  // cage booms and the two rib-cage baskets
  const cages = [];
  mirror((s) => {
    const cx = 3.9 * s, cy = -0.4, cz = -4.6, R = 1.55, top = 0.9, bot = -3.4;
    P.alien_joint.push(tube([[0.8 * s, 1.6, -2.2], [2.6 * s, 2.8, -3.6], [cx, 2.2, cz], [cx, top + cy + 0.2, cz]], (t) => 0.36 - t * 0.12, 6, 12));
    for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a); P.alien_hull.push(tube([[cx + c * 0.35, cy + top, cz + sn * 0.35], [cx + c * R, cy + top - 0.9, cz + sn * R], [cx + c * R * 1.05, cy + (top + bot) / 2, cz + sn * R * 1.05], [cx + c * R * 0.8, cy + bot + 0.5, cz + sn * R * 0.8], [cx + c * 0.2, cy + bot - 0.2, cz + sn * 0.2]], (t) => 0.1 + 0.05 * Math.sin(t * Math.PI), 4, 12, 0.7)); }
    for (const [y, r] of [[top - 0.95, R], [(top + bot) / 2, R * 1.06], [bot + 0.5, R * 0.82]]) P.metal_dark.push(xf(new THREE.TorusGeometry(r, 0.07, 5, 22), cx, cy + y, cz, Math.PI / 2, 0, 0));
    P.alien_joint.push(xf(sphere(0.55, 10, 8), cx, cy + top + 0.1, cz)); P.emit.push(xf(new THREE.TorusGeometry(0.5, 0.05, 5, 14), cx, cy + top - 0.25, cz, Math.PI / 2, 0, 0));
    const slots = []; for (let i = 0; i < 3; i++) { const a = i * 2.094 + (s > 0 ? 0.4 : 1.3); slots.push(new THREE.Vector3(cx + Math.cos(a) * 0.62, cy + bot + 0.35, cz + Math.sin(a) * 0.62)); } cages.push({ slots, center: new THREE.Vector3(cx, cy - 1.2, cz) });
  });
  // belly maw ring where the tentacles root
  P.alien_joint.push(xf(new THREE.TorusGeometry(1.9, 0.35, 8, 20), 0, -2.2, 1.6, Math.PI / 2, 0, 0)); P.emit.push(xf(new THREE.TorusGeometry(1.5, 0.07, 5, 20), 0, -2.45, 1.6, Math.PI / 2, 0, 0));
  const hp = hips(P, 3.7, -1.6);
  const hull = bake(P); for (const m of hull.children) if (m.userData.emit) m.material = emitMat;
  const eye = eyeGroup(emitMat, 0.7, [[-1.2, 0, 0.42], [1.2, 0, 0.42], [-2.1, 0.1, 0.3], [2.1, 0.1, 0.3]]); eye.position.set(0, -0.75, 5.35); hull.add(eye);
  const emitter = new THREE.Group(); emitter.position.set(0, -2.2, 2.6); const emitTip = new THREE.Object3D(); emitter.add(emitTip); hull.add(emitter);
  // captives: dim figures slumped in the baskets, shown as the baskets fill
  const cap = []; const fg = figureGeo();
  for (const c of cages) for (const sl of c.slots) { const m = new THREE.Mesh(fg, Mats.char_cloth_b); m.position.copy(sl); m.rotation.set(0.25 * Math.sin(sl.x * 9), sl.z * 7, 0.3 * Math.cos(sl.z * 5)); m.castShadow = true; m.frustumCulled = false; m.visible = false; hull.add(m); cap.push(m); }
  const roots = [[1.5, -2.5, 2.9], [-1.5, -2.5, 2.9], [1.9, -2.5, 0.5], [-1.9, -2.5, 0.5]].map((r) => new THREE.Vector3(...r));
  return { hull, eye, emitter, emitTip, hips: hp, hitR: 5.0, eyeR: 1.4, cages, captives: cap, roots, probeRoot: new THREE.Vector3(0, -2.5, 3.9) };
}

// ---------------------------------------------------------------- chains (legs, tentacles)
let _vert = null, _seg = null;
function vertebraGeo() { if (_vert) return _vert; // unit-length (along +Y) armoured vertebra, radius 1
  const parts = [xf(new THREE.CylinderGeometry(0.72, 0.9, 1.04, 9, 1), 0, 0.5, 0), xf(new THREE.TorusGeometry(0.98, 0.16, 5, 10), 0, 0.12, 0, Math.PI / 2, 0, 0, 1, 1, 0.5), xf(new THREE.ConeGeometry(0.5, 1.1, 4), 0, 0.5, 1.05, -0.5, 0, 0, 0.7, 1, 1)];
  return (_vert = mergeGeometries(parts.map((g) => shade(g, 0.5)))); }
function segGeo() { if (_seg) return _seg; return (_seg = mergeGeometries([shade(xf(new THREE.CylinderGeometry(0.8, 1, 1.03, 7, 1), 0, 0.5, 0)), shade(xf(new THREE.TorusGeometry(1.05, 0.14, 4, 8), 0, 0.05, 0, Math.PI / 2, 0, 0, 1, 1, 0.5))])); }

// A chain of instanced segments laid along a smooth curve. Legs and tentacles are both chains.
export class Chain {
  constructor(parent, n, mat, leg) { this.n = n; this.mesh = new THREE.InstancedMesh(leg ? vertebraGeo() : segGeo(), mat, n); this.mesh.castShadow = true; this.mesh.frustumCulled = false; parent.add(this.mesh); this.pts = []; for (let i = 0; i <= n; i++) this.pts.push(new THREE.Vector3()); this.off = 0; }
  // write this chain's points (quadratic Bezier a -> via c -> b) and its instances; r0/r1 radius at each end
  lay(a, c, b, r0, r1, into = this.mesh, off = 0) {
    const n = this.n, P = this.pts; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; P[i].set(u * u * a.x + 2 * u * t * c.x + t * t * b.x, u * u * a.y + 2 * u * t * c.y + t * t * b.y, u * u * a.z + 2 * u * t * c.z + t * t * b.z); }
    this.write(r0, r1, into, off);
  }
  write(r0, r1, into = this.mesh, off = 0) { const n = this.n, P = this.pts; for (let i = 0; i < n; i++) { _v.subVectors(P[i + 1], P[i]); const len = _v.length() || 1e-4; _q.setFromUnitVectors(UP, _v.multiplyScalar(1 / len)); const r = r0 + (r1 - r0) * (i / (n - 1)); _m.compose(P[i], _q, _s.set(r, len, r)); into.setMatrixAt(off + i, _m); } into.instanceMatrix.needsUpdate = true; }
  dispose() { this.mesh.parent && this.mesh.parent.remove(this.mesh); this.mesh.dispose(); }
}

// ---------------------------------------------------------------- raid-boss leg armour and core
// Armour is a set of heavy studded bands riding the leg chains (one instanced mesh for all three legs). They are shot away a
// band at a time, lowest first, so how much plating a leg has left can be read from across the street.
let _band = null;
function bandGeo() { if (_band) return _band; // unit length along +Y, radius 1 = the vertebra it sits on
  const parts = [xf(new THREE.CylinderGeometry(1.36, 1.62, 0.9, 8, 1), 0, 0.5, 0), xf(new THREE.TorusGeometry(1.6, 0.15, 4, 8), 0, 0.1, 0, Math.PI / 2, 0, 0), xf(new THREE.TorusGeometry(1.38, 0.1, 4, 8), 0, 0.94, 0, Math.PI / 2, 0, 0)];
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; parts.push(xf(new THREE.ConeGeometry(0.3, 0.75, 4), Math.sin(a) * 1.62, 0.5, Math.cos(a) * 1.62, Math.PI / 2, a, 0)); }
  return (_band = mergeGeometries(parts.map((g) => shade(g, 0.55)))); }
export const BAND_AT = [1, 3, 5, 8, 10, 12]; // which chain segments carry a band (hip to ankle)
export class LegArmour {
  constructor(parent, mat, legs = 3) { this.per = BAND_AT.length; this.mesh = new THREE.InstancedMesh(bandGeo(), mat, legs * this.per); this.mesh.castShadow = true; this.mesh.frustumCulled = false; parent.add(this.mesh); this.shown = new Array(legs).fill(this.per); }
  // how many bands a leg with this fraction of its armour still wears
  count(frac) { return frac <= 0 ? 0 : Math.max(1, Math.ceil(frac * this.per - 1e-6)); }
  // lay leg i's bands along its chain (call after the chain is laid); minR keeps the ankle bands from shrinking to nothing
  lay(i, chain, r0, r1, frac, minR) {
    const P = chain.pts, n = chain.n, keep = this.count(frac); this.shown[i] = keep;
    for (let j = 0; j < this.per; j++) { const s = BAND_AT[j], o = i * this.per + j; if (j >= keep) { _m.makeScale(0, 0, 0); this.mesh.setMatrixAt(o, _m); continue; }
      _v.subVectors(P[s + 1], P[s]); const len = _v.length() || 1e-4; _q.setFromUnitVectors(UP, _v.multiplyScalar(1 / len)); const r = Math.max(minR, r0 + (r1 - r0) * (s / (n - 1))); _m.compose(P[s], _q, _s.set(r, len * 1.25, r)); this.mesh.setMatrixAt(o, _m); }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.mesh.parent && this.mesh.parent.remove(this.mesh); this.mesh.dispose(); }
}
// the core: shut away inside the hull until the machine is brought to its knees, then hung out under the belly in a cradle of ribs
export function coreMesh(glowMat) { const g = new THREE.Group(); const d = [xf(new THREE.TorusGeometry(1.75, 0.2, 5, 16), 0, 0.5, 0, Math.PI / 2, 0, 0)]; for (let i = 0; i < 5; i++) { const a = i * 1.2566; d.push(tube([[Math.cos(a) * 1.7, 0.6, Math.sin(a) * 1.7], [Math.cos(a) * 2.0, -0.6, Math.sin(a) * 2.0], [Math.cos(a) * 1.2, -1.9, Math.sin(a) * 1.2]], (t) => 0.17 * (1 - t) + 0.04, 5, 8, 0.6)); }
  const m = new THREE.Mesh(mergeGeometries(d.map((x) => shade(x))), Mats.alien_joint), e = new THREE.Mesh(shade(sphere(1.45, 16, 12), 1), glowMat); m.castShadow = true; m.frustumCulled = e.frustumCulled = false; g.add(m, e); return g; }

let _foot = null;
export function footMesh() { if (!_foot) { const parts = [xf(new THREE.CylinderGeometry(0.75, 1.15, 0.9, 9), 0, 0.5, 0), xf(sphere(0.8, 10, 8), 0, 1.0, 0)];
    for (let i = 0; i < 3; i++) { const a = i * 2.094; const c = Math.sin(a), s = Math.cos(a); parts.push(tube([[c * 0.6, 0.75, s * 0.6], [c * 1.9, 0.95, s * 1.9], [c * 2.9, 0.35, s * 2.9], [c * 3.35, 0.02, s * 3.35]], (t) => 0.42 * (1 - t) ** 0.7 + 0.04, 6, 10, 0.7)); }
    _foot = mergeGeometries(parts.map((g) => shade(g, 0.5))); }
  const m = new THREE.Mesh(_foot, Mats.alien_hull); m.castShadow = true; m.frustumCulled = false; return m; }

// grasping claw / probe camera head for a tentacle tip (points along +Z)
export function clawMesh(emitMat) { const g = new THREE.Group(); const d = [xf(sphere(0.34, 10, 8), 0, 0, 0)]; for (let i = 0; i < 3; i++) { const a = i * 2.094; d.push(tube([[Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.1], [Math.cos(a) * 0.75, Math.sin(a) * 0.75, 0.8], [Math.cos(a) * 0.5, Math.sin(a) * 0.5, 1.55], [Math.cos(a) * 0.12, Math.sin(a) * 0.12, 1.9]], (t) => 0.13 * (1 - t) + 0.025, 5, 9, 0.6)); }
  const m = new THREE.Mesh(mergeGeometries(d.map((x) => shade(x))), Mats.alien_joint), e = new THREE.Mesh(shade(xf(sphere(0.16, 8, 6), 0, 0, 0.3), 1), emitMat); m.castShadow = true; m.frustumCulled = e.frustumCulled = false; g.add(m, e); return g; }
export function probeMesh(emitMat) { const g = new THREE.Group(); const d = [xf(sphere(0.42, 12, 9), 0, 0, 0.1, 0, 0, 0, 1, 1, 1.5), xf(new THREE.TorusGeometry(0.33, 0.09, 6, 14), 0, 0, 0.72)]; for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; d.push(tube([[Math.cos(a) * 0.36, Math.sin(a) * 0.36, -0.3], [Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.3], [Math.cos(a) * 0.44, Math.sin(a) * 0.44, 0.95]], 0.05, 4, 6)); }
  const m = new THREE.Mesh(mergeGeometries(d.map((x) => shade(x))), Mats.alien_joint), e = new THREE.Mesh(shade(xf(sphere(0.26, 10, 8), 0, 0, 0.66, 0, 0, 0, 1, 1, 0.5), 1), emitMat); m.castShadow = true; m.frustumCulled = e.frustumCulled = false; g.add(m, e); return g; }

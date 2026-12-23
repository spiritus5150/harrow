// THE HARROW MACHINES — design note. Procedural bodies for every Tripod caste and variant; nothing here is copied from one source.
// What a century of Tripods got right, and what ours takes from each:
//  - Wells, 1898: "boilers on stilts" with a hood that turns like a head, a heat-ray box carried on a jointed arm, steel tentacles
//    hanging under the body, a basket on the back for the taken, green vapour at the joints, a cry that carries for miles.
//    OURS: a ribbed boiler drum slung under a hood, a grate glowing on its underside, exhaust stacks that vent when it is hurt,
//    the ray-box held out on a chin-boom like a lantern on a pole, baskets hung off a yoke.
//  - The first illustrators (Goble's stiff water-towers, Correa's leaning, almost drunken, living things): the machine should
//    read as an animal wearing armour, not a vehicle. OURS: lapped plates like a pangolin's, a sail of back-swept fins, limbs that
//    bend at a real knee with a ram across it.
//  - The 1953 film: a single cobra-necked eye on a stalk that pokes about on its own. OURS: the Gleaner's probe stalk, and one
//    eye, never two, so there is always exactly one thing looking at you.
//  - The 1978 musical album: the horn, and a green eye in the dark. OURS: horn phrases that mean things; the eye is the last light
//    left on when everything else goes dark to listen.
//  - The 2005 film: scale felt from the ground (legs passing a window), the searchlight, the probe in the cellar, people lifted
//    into cages. OURS: all behaviour is built to be seen from the ground and from indoors; see tripod.js "presence".
//  - The 1967 Tripods novels: the plain hemisphere on three legs that owns the horizon. OURS: silhouette first. At 300 m the
//    Pyre is a tall narrow cowl with a sail and a hanging ray-box; the Gleaner is a wide low yoke with a basket at each end.
//  - Games (a strider's gait and the way it crouches to look under things; a stalker that is never on a script): legs that plant
//    and stay planted, a hull that can drop four metres to look in at a window, and nothing it does is random set dressing.
// WHAT MAKES IT OURS: the COWL (a monk's hood of lapped plates over a dark face) and in it ONE SLIT EYE — vertical on the hunting
// caste, horizontal on the collecting caste — that narrows to listen and opens wide when it has you. Castes: PYRE (burns), GLEANER
// (collects). Variants add to a caste's silhouette: COLOSSUS a crown of spines and tusks, STORMWALKER a mast of glowing coils,
// REAPER two scythes, and the story's MATRIARCH a mitre of twin sails and a brood of glowing pods under her belly.
// Everything is a closed solid (domes are shut underneath, tubes are capped and wound outward): seen from the street, from
// straight below, or from inside the ring of legs there is nothing to see through. Budget (measured in test/tripodview.js):
// Pyre <= 16 draw calls / 40k triangles, Gleaner <= 30 / 60k, with legs, knees, rams and feet instanced across all three limbs.
// That is the NEAR model. Past ~70 m a machine is 6 calls / <= 8k, past ~180 m 3 calls / <= 2.5k (see "levels of detail" below,
// measured in test/tripodlod.js); a script holds one level with T.forceLod = 0 | 1 | 2 (null: by distance again).
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Mats } from '../core/assets.js';

const _v = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

// vertex colours double as cheap ambient occlusion: undersides and inward faces go darker
function shade(g, lo = 0.5) {
  if (!g.attributes.normal) g.computeVertexNormals(); if (g.index) g = g.toNonIndexed(); const n = g.attributes.normal, c = new Float32Array(n.count * 3);
  // ...and as weathering: soot in long streaks down the flanks, and a rust-brown bloom where water would sit and run (emissive parts, lo = 1, stay clean)
  const p = g.attributes.position; for (let i = 0; i < n.count; i++) { let k = lo + (1 - lo) * (n.getY(i) * 0.5 + 0.5), r = 0; if (lo < 1) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), st = Math.sin(x * 2.9 + Math.sin(z * 1.7) * 1.3) * Math.sin(z * 3.3 + x * 0.7), bl = Math.sin(x * 0.83 + 1.1) * Math.sin(y * 1.07 + z * 0.61) * Math.sin(z * 0.71 - 0.4); k *= 0.86 + 0.14 * st; r = Math.max(0, bl - 0.25) * 0.9 * (1 - Math.abs(n.getY(i)) * 0.5); } c[i * 3] = k * (1 + 0.55 * r); c[i * 3 + 1] = k * (1 + 0.05 * r); c[i * 3 + 2] = k * (1 - 0.4 * r); }
  // box-projected UVs so the hull texture tiles evenly over every part
  const uv = new Float32Array(n.count * 2); for (let i = 0; i < n.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); if (ay >= ax && ay >= az) { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getZ(i); } else if (ax >= az) { uv[i * 2] = p.getZ(i); uv[i * 2 + 1] = p.getY(i); } else { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getY(i); } }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); return g;
}
function xf(g, px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) { _m.compose(_v.set(px, py, pz), _q.setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz)); g.applyMatrix4(_m); return g; }
// tapered tube through points; rad(t) gives the radius, flat squashes the cross-section
export function tube(pts, rad, sides = 7, segs = 14, flat = 1) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))); const fr = curve.computeFrenetFrames(segs, false); const pos = [], idx = [];
  for (let i = 0; i <= segs; i++) { const t = i / segs, c = curve.getPointAt(t), r = typeof rad === 'function' ? rad(t) : rad, N = fr.normals[i], B = fr.binormals[i];
    for (let j = 0; j < sides; j++) { const a = j / sides * Math.PI * 2, cx = Math.cos(a) * r, cy = Math.sin(a) * r * flat; pos.push(c.x + N.x * cx + B.x * cy, c.y + N.y * cx + B.y * cy, c.z + N.z * cx + B.z * cy); } }
  // wound so the outside faces out (binormal = tangent x normal, so going round with j is clockwise seen from the tip), and shut at both ends
  for (let i = 0; i < segs; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides, c = a + sides, d = b + sides; idx.push(a, b, c, b, d, c); }
  for (const e of [0, segs]) { const c = curve.getPointAt(e / segs), o = pos.length / 3; pos.push(c.x, c.y, c.z); for (let j = 0; j < sides; j++) { const a = e * sides + j, b = e * sides + (j + 1) % sides; if (e) idx.push(o, a, b); else idx.push(o, b, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
// LOD: every generator below can be run again at a lower level of detail (see "levels of detail" at the foot of the file). The primitives all come
// through these wrappers, which thin their segment counts by SEG[LOD]; at LOD 0 each is exactly the call it wraps, so the near model is untouched.
// Parts too small to read from far off are left out with `if (LOD < n)`; hair-thin lit parts are fattened (FAT) so they still catch the bloom.
let LOD = 0; const SEG = [1, 0.55, 0.3], FAT = [1, 1.1, 1.3] /* (glowing strips barely thicken: their light is their area, and bloom makes a fat one a beacon) */, BAR = [1, 1, 1.6], sg = (n, min = 3) => (LOD && n !== undefined ? Math.max(min, Math.round(n * SEG[LOD])) : n);
const atLod = (l, fn) => { const was = LOD; LOD = l; try { return fn(); } finally { LOD = was; } };
const sphere = (r, w = 16, h = 10, ...a) => new THREE.SphereGeometry(r, sg(w, 5), sg(h, 3), ...a);
const torus = (R, r, rs, ts, arc) => new THREE.TorusGeometry(R, r, sg(rs, 3), sg(ts, 6), arc), cyl = (rt, rb, h, rs, hs, open) => new THREE.CylinderGeometry(rt, rb, h, sg(rs, 4), hs, open), cone = (r, h, rs, hs, open) => new THREE.ConeGeometry(r, h, sg(rs, 3), hs, open);
const caps = (r, len, cs, rs) => new THREE.CapsuleGeometry(r, len, sg(cs, 1), sg(rs, 4)), tb = (pts, rad, sides = 7, segs = 14, flat = 1) => tube(pts, rad, sg(sides, 3), sg(segs, 2), flat);
// the top cap of a unit sphere, shut underneath by a disc: every plate and pauldron is one of these, so none is a shell you can look up into
// (lip: a rolled edge round the rim and a keel over the crown, so lapped plates read as separate lames and not one smooth shell)
function dome(w = 22, h = 9, cover = 0.56, lip = false) { w = sg(w, 6); h = sg(h, 3); const th = Math.PI * cover, d = new THREE.CircleGeometry(Math.sin(th), w); d.rotateX(Math.PI / 2); d.translate(0, Math.cos(th), 0); const parts = [new THREE.SphereGeometry(1, w, h, 0, Math.PI * 2, 0, th), d];
  if (lip && !LOD) { const t = torus(Math.sin(th) * 0.99, 0.045, 5, w); t.rotateX(Math.PI / 2); t.translate(0, Math.cos(th) + 0.03, 0); const k = torus(1.0, 0.03, 4, 14, Math.PI * 0.8); k.rotateZ(Math.PI * 0.1); k.rotateY(Math.PI / 2); parts.push(t, k); }
  return mergeGeometries(parts); }
// one armour plate of the hood
const plate = (w, h, l, z, y, pitch, cover = 0.56) => xf(dome(22, 9, cover, true), 0, y, z, pitch, 0, 0, w, h, l);
// a back-swept blade: sail fins, mitres. len along the spine, h tall, raked back by `rake`
function fin(len, h, rake = 0.9, th = 0.2) { const sh = new THREE.Shape(); sh.moveTo(len * 0.5, 0); sh.quadraticCurveTo(len * 0.1, h * 0.7, -len * rake, h); sh.quadraticCurveTo(-len * 0.55, h * 0.3, -len * 0.5, 0); sh.lineTo(len * 0.5, 0); if (LOD) th += 0.14; /* (far off: no bevel, the plain slab as thick as the bevelled one) */ const g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: !LOD, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 1, curveSegments: LOD ? 4 - LOD : 6 }); g.translate(0, 0, -th / 2); g.rotateY(-Math.PI / 2); return g; }
// glowing seam along the rear lip of a plate
const seam = (w, h, z, y, pitch, r = 0.07) => xf(torus(1, r * FAT[LOD] / w, 5, 26, Math.PI), 0, y, z, pitch, 0, 0, w, h, w);

// Geometry is built ONCE per caste|variant (and once each for eye, ray-box, core, claw, probe head, figure) and shared by every machine
// after it: shading and merging 40-60k triangles on each arrival was a visible hitch mid-raid. A spawn now makes Mesh objects only.
// So: nothing may write to these per machine (a tint is a material, size is hull.scale), and nothing disposes them with a machine.
const GEO = {}, geo = (key, make) => GEO[key] || (GEO[key] = make()), cl = (v) => v.clone(), sph = (g) => { g.computeBoundingSphere(); return g; };
function bakeGeo(parts) { const out = {}; for (const k in parts) if (parts[k].length) out[k] = sph(mergeGeometries(parts[k].map((p) => shade(p, k === 'emit' ? 1 : 0.45)))); return out; } // {matName: [geometries]} -> {matName: merged}
function bake(geos) { // {matName: merged geometry} -> Group of meshes (rigid under the hull, so they cull like anything else)
  const g = new THREE.Group(); for (const k in geos) { const m = new THREE.Mesh(geos[k], k === 'emit' ? null : Mats[k]); m.userData.emit = k === 'emit'; m.castShadow = k !== 'emit'; g.add(m); } return g;
}
// Far off, everything dark is drawn with ONE material, the hull's: a part that near to is joint-metal or dark steel is merged into the hull mesh with its
// vertex colours scaled by the ratio of the two materials' colours (HULL_TEX: the mean of the hull's albedo map in linear light, which its colour is
// multiplied by). All three are dark metals, so from seventy metres the difference from the real materials is not seen; it saves two draw calls a machine.
export const TINT_K = 0.72; const HULL_TEX = [0.204, 0.248, 0.297]; // (TINT_K: how far a raid boss's metals are pulled toward its colour, tripod.js)
function facs(tint) { const C = (m) => { const c = Mats[m].color.clone(); return tint == null ? c : c.lerp(new THREE.Color(tint), TINT_K); }, h = C('alien_hull'), f = (c) => [c.r / (h.r * HULL_TEX[0]), c.g / (h.g * HULL_TEX[1]), c.b / (h.b * HULL_TEX[2])];
  return { j: f(C('alien_joint')), m: f(C('metal_dark')), j0: f(Mats.alien_joint.color), a: tint == null ? null : f(new THREE.Color(tint)).map((v) => v * ARM_K) }; } // joint, steel, an untinted joint (claws), leg armour
const ARM_K = 2.1; // (leg armour is the one part that is not a bare metal: it takes diffuse light, which the hull's material has none of, so its colour is pushed to match by eye)
const mul = (g, f) => { const c = g.attributes.color.array; for (let i = 0; i < c.length; i++) c[i] *= f[i % 3]; return g; };
function bakeDark(P, F) { return mergeGeometries([...P.alien_hull.map((p) => shade(p, 0.45)), ...P.alien_joint.map((p) => mul(shade(p, 0.45), F.j)), ...P.metal_dark.map((p) => mul(shade(p, 0.45), F.m))]); }
// a low part as plain arrays, welded: what Soft (below) lays into its buffer
const tplOf = (g) => { g = mergeVertices(g); return { p: g.attributes.position.array, n: g.attributes.normal.array, u: g.attributes.uv.array, c: g.attributes.color.array, i: g.index.array, nv: g.attributes.position.count }; };
const lo = (key, l, make) => geo(key + '~' + l, () => atLod(l, make)); // a cached low version of something
const mirror = (fn) => { fn(1); fn(-1); };

const newParts = () => ({ alien_hull: [], alien_joint: [], metal_dark: [], emit: [] });
// hip sockets: a ball, a pauldron lapped over it, a lit collar, and the lug the thigh ram is pinned to
function hips(P, R, y) { const out = []; for (const a of [Math.PI, 1.047, -1.047]) { /* one leg behind, two in front, either side of the weapon */ const x = Math.sin(a) * R, z = Math.cos(a) * R; out.push(new THREE.Vector3(x, y, z)); P.alien_joint.push(xf(sphere(1.15, 14, 10), x, y, z)); P.alien_hull.push(xf(dome(16, 7, 0.5), x, y + 0.25, z, 0.25, a, 0, 1.6, 1.2, 1.6)); if (LOD < 1) P.metal_dark.push(xf(cyl(0.3, 0.3, 1.5, 7), x * 0.72, y - 0.75, z * 0.72, 0, a, Math.PI / 2)); if (LOD < 2) P.emit.push(xf(torus(1.2, 0.06 * FAT[LOD], 5, 20), x, y - 0.05, z, Math.PI / 2, 0, 0)); } return out; }

// The eye: one lens in a dark socket. The lens is its own mesh (and its own material, so it can stay lit when the hull goes dark):
// tripod.js squeezes it into a slit and lets it open. `horiz` lays the slit on its side (the collecting caste).
const eyeGeo = (r) => {
  const dark = [xf(torus(r * 1.28, r * 0.32, 8, 22), 0, 0, -0.05), xf(sphere(1, 16, 10), 0, 0, -0.6 * r, 0, 0, 0, r * 1.35, r * 1.35, r * 0.72)];
  if (LOD < 1) for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.52; dark.push(xf(cone(r * 0.16, r * 0.7, 4), Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3, 0.22 * r, Math.PI / 2, 0, 0)); } // lash-studs round the socket
  return [sph(mergeGeometries(dark.map((g) => shade(g)))), sph(shade(xf(sphere(1, 18, 12), 0, 0, 0, 0, 0, 0, r, r, r * 0.5), 1))]; }, eyeGroup = (eyeMat, r) => { const [ga, gi] = geo('eye|' + r, () => eyeGeo(r)), e = new THREE.Group();
  const a = new THREE.Mesh(ga, Mats.alien_joint), iris = new THREE.Mesh(gi, eyeMat); e.add(a, iris); return { eye: e, iris, socket: a }; // (the socket casts no shadow of its own: it sits under the brow, inside the cowl's)
};
// add-ons that make a variant's silhouette its own (see the note at the top)
function crown(P) { for (let i = -3; i <= 3; i++) { const a = i * 0.34, sx = Math.sin(a), cx = Math.cos(a); P.alien_hull.push(tb([[sx * 3.0, 1.6 + cx * 1.5, 1.2], [sx * 4.3, 2.8 + cx * 2.6, 0.2], [sx * 5.4, 3.8 + cx * 4.0, -1.6]], (t) => 0.36 * (1 - t) + 0.035, 6, 8, 0.6)); }
  mirror((s) => P.alien_hull.push(tb([[2.2 * s, -1.2, 3.6], [2.7 * s, -2.5, 5.4], [1.7 * s, -3.2, 7.2], [0.9 * s, -3.3, 8.0]], (t) => 0.55 * (1 - t) ** 0.8 + 0.03, 6, 12, 0.45))); }
function coils(P) { P.alien_joint.push(tb([[0, 2.6, -1.2], [0, 5.0, -1.9], [0, 7.4, -2.4]], (t) => 0.3 - t * 0.14, 6, 6)); for (const [y, z, R] of [[4.5, -1.75, 1.7], [5.6, -2.05, 1.3], [6.6, -2.25, 0.9]]) P.emit.push(xf(torus(R, 0.11 * FAT[LOD], 5, 20), 0, y, z, Math.PI / 2 - 0.12, 0, 0)); P.emit.push(xf(sphere(0.3, 8, 6), 0, 7.5, -2.42));
  mirror((s) => { if (LOD < 2) for (const z of [-2.6, -0.6, 1.4]) P.emit.push(xf(sphere(0.2, 8, 6), 2.75 * s, 0.15, z)); }); }
function scythes(P) { mirror((s) => { P.alien_hull.push(tb([[3.3 * s, 1.4, 0.6], [5.4 * s, 2.9, 2.4], [5.3 * s, 1.3, 5.6], [3.9 * s, -1.4, 7.6]], (t) => 0.6 * (1 - t) ** 0.7 + 0.03, 6, 14, 0.3)); if (LOD < 2) P.emit.push(tb([[3.5 * s, 1.2, 0.9], [5.3 * s, 2.6, 2.5], [5.2 * s, 1.2, 5.3]], 0.05 * FAT[LOD], 4, 10)); }); for (const [z, h] of [[-3.2, 1.3], [-1.6, 1.7], [0.1, 1.4]]) P.alien_hull.push(xf(fin(1.5, h), 0, 2.4, z)); }
function mitre(P) { mirror((s) => P.alien_hull.push(xf(fin(3.4, 5.2, 0.7, 0.24), 1.0 * s, 3.2, 0.4, 0, 0, -0.3 * s)));
  const pods = []; for (let i = 0; i < 7; i++) { const a = i * 2.4, x = Math.sin(a) * 1.3, z = -1.9 + i * 0.52, y = -3.0 - (i * 37 % 10) * 0.09; if (LOD < 1) P.metal_dark.push(tb([[x * 0.7, -2.1, z], [x, y + 0.4, z]], 0.09, 4, 2)); P.emit.push(xf(sphere(0.5, 10, 8), x, y, z, 0, 0, 0, 0.85, 1.15, 0.85)); pods.push(new THREE.Vector3(x, y, z)); }
  for (let i = 0; i < 8; i++) { const a = i * 2.1, x = Math.sin(a) * 1.7, z = -3.2 + i * 0.3, len = 5 + (i * 53 % 10) * 0.35; P.metal_dark.push(tb([[x, -1.6, z], [x * 1.3, -1.6 - len * 0.5, z - 0.8], [x * 1.1 + Math.sin(i) * 0.6, -1.6 - len, z - 2.2]], (t) => 0.12 * (1 - t) + 0.02, 5, 8)); } return pods; }

// PYRE, the burning caste (and, with add-ons, the Colossus, the Stormwalker and the Matriarch).
function pyreParts(variant) {
  const P = newParts();
  // the boiler: a ribbed drum slung under the cowl, with a furnace grate glowing on its underside
  P.alien_joint.push(xf(sphere(1, 20, 14), 0, -0.35, -0.3, 0, 0, 0, 2.55, 2.0, 4.0));
  if (LOD < 1) for (let i = 0; i < 6; i++) { const z = -3.1 + i * 1.1, w = 2.62 - Math.abs(i - 2.5) * 0.2; P.metal_dark.push(xf(torus(1, 0.085, 5, 20), 0, -0.35, z, 0, 0, 0, w, 2.08, w)); }
  for (const x of [-0.95, 0, 0.95]) P.emit.push(xf(sphere(1, 10, 6), x, x ? -2.2 : -2.32, -0.5, 0, 0, 0, 0.26, 0.2, 1.25));
  for (let i = 0; i < 5; i++) P.metal_dark.push(xf(new THREE.BoxGeometry(3.1, 0.12, 0.16), 0, -2.42, -1.6 + i * 0.55)); // (kept at every level: seen from the ground the bars hide most of the fire, and without them the grate is a beacon)
  if (LOD < 1) P.metal_dark.push(xf(torus(1, 0.07, 5, 20), 0, -2.4, -0.5, Math.PI / 2, 0, 0, 1.6, 1.35, 1.6));
  // the cowl: five lapped plates rising to a hood, the last a long brow that overhangs the face; cheek plates shut the face in at the sides
  const pl = [[2.3, 1.4, 2.2, -3.7, 0.35, -0.42], [3.0, 1.9, 2.4, -2.4, 0.75, -0.28], [3.5, 2.4, 2.6, -0.9, 1.1, -0.14], [3.7, 2.8, 2.7, 0.7, 1.35, 0.02], [3.3, 2.5, 3.2, 2.5, 1.25, 0.3]];
  for (const [w, h, l, z, y, p] of pl) { P.alien_hull.push(plate(w, h, l, z, y, p)); P.emit.push(seam(w * 0.99, h * 0.99, z - l * 0.42, y - 0.02, p + 0.5)); }
  mirror((s) => { P.alien_hull.push(xf(dome(16, 7, 0.52), 2.25 * s, -0.55, 3.2, 0.2, 0, -1.2 * s, 1.75, 0.95, 2.5)); if (LOD < 2) P.emit.push(tb([[2.95 * s, 0.5, 2.0], [3.1 * s, -0.7, 3.4], [2.6 * s, -1.6, 4.9]], 0.05 * FAT[LOD], 4, 8)); });
  P.alien_joint.push(xf(sphere(1, 14, 10), 0, -0.7, 3.5, 0, 0, 0, 2.0, 1.6, 1.0)); // the dark face the eye sits in
  P.alien_hull.push(tb([[0, 0.95, 4.6], [0, 0.85, 5.6], [0, 0.5, 6.2], [0, 0.05, 6.45]], (t) => 0.5 * (1 - t) ** 0.8 + 0.03, 6, 8, 0.55)); // the peak of the cowl, hooked down over the eye
  // sail of back-swept fins down the spine
  for (const [z, y, h, len] of [[-3.5, 1.45, 1.3, 1.5], [-2.2, 2.3, 1.9, 1.8], [-0.8, 3.15, 2.5, 2.1], [0.8, 3.8, 3.0, 2.3]]) P.alien_hull.push(xf(fin(len, h), 0, y, z));
  // swept spines off the back of the hood
  for (const [x, y, z, len, lift, out] of [[2.5, 2.1, 0.4, 6.8, 2.4, 2.0], [3.1, 0.9, 0.0, 5.4, 0.9, 3.0]]) mirror((s) => P.alien_hull.push(tb([[x * s, y, z], [(x + out * 0.35) * s, y + lift * 0.7, z - len * 0.45], [(x + out) * s, y + lift, z - len]], (t) => 0.3 * (1 - t) + 0.03, 6, 10, 0.6)));
  // exhaust stacks (it vents through these when it is hurt: tripod.js reads `vents`)
  const vents = []; mirror((s) => { P.alien_hull.push(tb([[1.15 * s, 0.9, -3.3], [1.5 * s, 2.5, -4.5], [1.75 * s, 4.4, -5.0]], (t) => 0.4 - t * 0.1, 7, 8)); P.emit.push(xf(sphere(0.24, 8, 6), 1.76 * s, 4.46, -5.02)); if (LOD < 1) P.metal_dark.push(xf(torus(0.34, 0.07, 4, 10), 1.75 * s, 4.38, -5.0, Math.PI / 2 - 0.25, 0, 0)); vents.push(new THREE.Vector3(1.75 * s, 4.5, -5.0)); });
  // the chin-boom the ray-box hangs from, and its two rams
  P.alien_joint.push(xf(sphere(0.62, 10, 8), 0, -1.95, 3.3)); P.alien_joint.push(tb([[0, -1.95, 3.3], [0, -2.9, 4.2], [0, -3.3, 5.2]], (t) => 0.32 - t * 0.1, 6, 6));
  if (LOD < 1) mirror((s) => P.metal_dark.push(tb([[0.5 * s, -1.7, 2.5], [0.42 * s, -3.0, 4.7]], 0.1, 5, 2)));
  // short feeler stubs under the boiler (the two long feelers are live chains: `roots`)
  if (LOD < 2) for (let i = 0; i < 7; i++) { const a = i * 2.4, x = Math.sin(a) * 1.4, z = -2.6 + i * 0.42, len = 2.2 + (i * 37 % 10) * 0.22; P.metal_dark.push(tb([[x, -1.9, z], [x * 1.2, -1.9 - len * 0.5, z - 0.4], [x * 1.1 + Math.sin(i) * 0.4, -1.9 - len, z - 1.1]], (t) => 0.11 * (1 - t) + 0.02, 5, 6)); }
  let pods = null; if (variant === 'colossus') crown(P); else if (variant === 'stormwalker') coils(P); else if (variant === 'matriarch') pods = mitre(P);
  const hp = hips(P, 3.3, -1.5);
  return { P, hips: hp, vents, pods };
}
function rayBoxGeo() { const d = [], e = [];
  d.push(xf(sphere(0.6, 12, 8), 0, 0, 0)); d.push(xf(new THREE.BoxGeometry(1.0, 1.0, 1.2), 0, 0, 0.9)); d.push(xf(cyl(0.42, 0.34, 1.3, 10), 0, 0, 1.9, Math.PI / 2, 0, 0)); d.push(xf(cyl(1.05, 0.44, 0.6, 14), 0, 0, 2.7, Math.PI / 2, 0, 0));
  if (LOD < 1) mirror((s) => d.push(xf(new THREE.BoxGeometry(0.08, 0.7, 1.0), 0.55 * s, 0, 0.9, 0, 0, 0.5 * s)));
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; d.push(tb([[Math.cos(a) * 0.9, Math.sin(a) * 0.9, 2.8], [Math.cos(a) * 1.0, Math.sin(a) * 1.0, 3.7], [Math.cos(a) * 0.3, Math.sin(a) * 0.3, 4.6]], (t) => 0.16 * (1 - t) + 0.03, 5, 8, 0.6)); }
  e.push(xf(sphere(1, 12, 8), 0, 0, 3.02, 0, 0, 0, 0.78, 0.78, 0.1)); e.push(xf(sphere(0.3, 10, 8), 0, 0, 3.35)); if (LOD < 1) e.push(xf(torus(0.5, 0.05, 5, 14), 0, 0, 1.6));
  return [sph(mergeGeometries(d.map((g) => shade(g)))), sph(mergeGeometries(e.map((g) => shade(g, 1))))]; }
const RAY_AT = [0, -3.35, 5.25], RAY_REST = 0.45; // where the ray-box hangs under the hull, and the downward pitch it is drawn at when it is too far off to be worth aiming
const hullGeo = (type, variant) => geo(type + '|' + variant, () => { const D = type === 'gleaner' ? gleanerParts(variant) : pyreParts(variant); D.geo = bakeGeo(D.P); D.P = null; return D; });
// the same body twice more, thinner each time (see "levels of detail"): h1/e1 the dark and the lit mesh of the middle level, t2/e2 the far proxy (a template
// for Soft: at that level hull and legs are one mesh) and its lights. A raid boss's colour is part of the key: the merged vertex colours depend on it.
function lodGeo(type, variant, tint) { return geo('lod|' + type + '|' + variant + '|' + tint, () => { const F = facs(tint), parts = (l) => atLod(l, () => (type === 'gleaner' ? gleanerParts(variant) : pyreParts(variant)).P), P1 = parts(1), P2 = parts(2), em = (P) => P.emit.map((p) => shade(p, 1));
  const e2 = em(P2), d2 = [bakeDark(P2, F)]; if (type !== 'gleaner') { const [ra, rb] = lo('raybox', 2, rayBoxGeo); d2.push(mul(xf(ra.clone(), ...RAY_AT, RAY_REST), F.j)); e2.push(xf(rb.clone(), ...RAY_AT, RAY_REST)); } // (at the far level the ray-box is part of the hull, at rest)
  return { F, h1: sph(bakeDark(P1, F)), e1: sph(mergeGeometries(em(P1))), t2: tplOf(mergeGeometries(d2)), e2: sph(mergeGeometries(e2)) }; }); }
export function buildPyre(emitMat, eyeMat = emitMat, variant = null, tint = null) {
  const D = hullGeo('pyre', variant), hp = D.hips.map(cl), vents = D.vents.map(cl), pods = D.pods && D.pods.map(cl); // (the points are copied: a machine may keep and move its own)
  const hull = bake(D.geo), meshes = hull.children.slice(); for (const m of meshes) if (m.userData.emit) m.material = emitMat;
  const { eye, iris, socket } = eyeGroup(eyeMat, 0.9); eye.position.set(0, -0.7, 4.62); hull.add(eye); lodGeo('pyre', variant, tint); // (the far versions are made now, with the first of its kind, not when one first walks off)
  // the ray-box: Wells's "camera-like box" with a flared mouth, three prongs to hold the ray, and a core that lights when it charges
  const emitter = new THREE.Group(); emitter.position.set(...RAY_AT); const [ga, gb] = geo('raybox', rayBoxGeo), rayA = new THREE.Mesh(ga, Mats.alien_joint), rayB = new THREE.Mesh(gb, emitMat); rayA.castShadow = true; emitter.add(rayA, rayB);
  const emitTip = new THREE.Object3D(); emitTip.position.z = 3.6; emitter.add(emitTip); hull.add(emitter);
  const roots = [[1.3, -2.2, 1.7], [-1.3, -2.2, 1.7]].map((r) => new THREE.Vector3(...r));
  return { hull, eye, iris, slit: 'x', emitter, emitTip, hips: hp, hitR: 4.4, eyeR: 1.5, roots, vents, pods, kind: 'pyre', variant, tint, meshes, socket, rayA, rayB, eyeRad: 0.9 };
}

// a plain human figure: basket captives, and the rows in the Pens (one shared geometry: never dispose it)
export function figureGeo() { return geo('figure', () => sph(mergeGeometries([shade(xf(caps(0.24, 0.75, 3, 8), 0, 0.72, 0)), shade(xf(sphere(0.15, 8, 6), 0, 1.42, 0.06)), shade(xf(caps(0.1, 0.6, 2, 6), 0.3, 0.75, 0.1, 0.3, 0, 0.2)), shade(xf(caps(0.1, 0.6, 2, 6), -0.3, 0.75, 0.1, 0.3, 0, -0.2))]))); }
const figLo = () => lo('figure', 1, () => sph(mergeGeometries([shade(xf(caps(0.26, 0.75, 3, 8), 0, 0.72, 0)), shade(xf(sphere(0.16, 8, 6), 0, 1.42, 0.06))]))); // the same figure from seventy metres: a body and a head
// GLEANER, the collecting caste (and, with scythes, the Reaper): broad and low, a yoke across its back with a basket hung at each end.
function gleanerParts(variant) {
  const P = newParts();
  P.alien_joint.push(xf(sphere(1, 20, 14), 0, -0.3, 0, 0, 0, 0, 3.3, 2.1, 4.9));
  if (LOD < 1) for (let i = 0; i < 7; i++) { const z = -3.6 + i * 1.15, w = 3.35 - Math.abs(i - 3) * 0.2; P.metal_dark.push(xf(torus(1, 0.08, 5, 20), 0, -0.4, z, 0, 0, 0, w, 2.2, w)); }
  // low, broad, hunched plates and a flat skull-plate over the eye
  const pl = [[3.4, 2.2, 2.6, -3.4, 0.9, -0.32], [4.5, 2.7, 3.0, -1.2, 1.25, -0.1], [4.6, 2.3, 2.9, 1.0, 0.95, 0.16], [3.9, 1.35, 3.0, 3.3, 0.35, 0.3]];
  for (const [w, h, l, z, y, p] of pl) { P.alien_hull.push(plate(w, h, l, z, y, p, 0.54)); P.emit.push(seam(w * 0.99, h * 0.99, z - l * 0.42, y - 0.02, p + 0.5, 0.06)); }
  // twin shoulder horns (the Reaper carries scythes instead)
  if (variant === 'reaper') scythes(P); else mirror((s) => P.alien_hull.push(tb([[3.2 * s, 1.6, 0.4], [4.9 * s, 3.0, -0.6], [5.6 * s, 4.9, -2.4]], (t) => 0.42 * (1 - t) + 0.04, 6, 10, 0.6)));
  // a brow-line of small fixed lamps either side of the eye, and the furnace grate
  mirror((s) => { for (const [x, y, z, r] of [[1.5, -0.55, 5.0, 0.26], [2.3, -0.5, 4.5, 0.2], [2.95, -0.45, 3.8, 0.16]]) { P.emit.push(xf(sphere(r, 8, 6), x * s, y, z, 0, 0, 0, 1, 1, 0.6)); if (LOD < 1) P.alien_joint.push(xf(torus(r * 1.3, r * 0.3, 5, 10), x * s, y, z - 0.05, 0, 0.45 * s, 0)); } });
  for (const x of [-1.2, 0, 1.2]) P.emit.push(xf(sphere(1, 10, 6), x, x ? -2.28 : -2.36, -1.8, 0, 0, 0, 0.26, 0.2, 1.1));
  // the yoke: one bowed beam across the back, a basket chained under each end
  P.alien_hull.push(tb([[-5.3, 1.5, -4.5], [-2.8, 2.9, -3.7], [0, 3.3, -3.3], [2.8, 2.9, -3.7], [5.3, 1.5, -4.5]], (t) => 0.3 + 0.22 * Math.sin(t * Math.PI), 7, 16, 0.75));
  mirror((s) => P.alien_hull.push(tb([[5.3 * s, 1.5, -4.5], [5.9 * s, 2.3, -4.9], [6.0 * s, 3.3, -5.6]], (t) => 0.3 * (1 - t) + 0.04, 5, 6))); // upturned yoke ends
  const cages = [];
  mirror((s) => {
    const cx = 4.7 * s, cy = -0.4, cz = -4.6, R = 1.55, top = 0.9, bot = -3.4;
    P.alien_joint.push(tb([[cx, 2.0, cz + 0.2], [cx, top + cy + 0.2, cz]], 0.2, 6, 2)); P.alien_joint.push(tb([[1.2 * s, 1.4, -2.6], [3.0 * s, 0.9, -3.6], [cx - 1.3 * s, 0.4, cz]], (t) => 0.3 - t * 0.1, 6, 8)); // hanger, and the brace back to the hull
    for (let i = 0; i < 11; i++) { if (LOD > 1 && i % 2) continue; /* (from furthest off: every other bar, thicker, so the basket still reads as a cage and not as a lump) */ const a = i / 11 * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a); P.alien_hull.push(tb([[cx + c * 0.35, cy + top, cz + sn * 0.35], [cx + c * R, cy + top - 0.9, cz + sn * R], [cx + c * R * 1.05, cy + (top + bot) / 2, cz + sn * R * 1.05], [cx + c * R * 0.8, cy + bot + 0.5, cz + sn * R * 0.8], [cx + c * 0.2, cy + bot - 0.2, cz + sn * 0.2]], (t) => (0.1 + 0.05 * Math.sin(t * Math.PI)) * BAR[LOD], 4, 12, 0.7)); }
    for (const [y, r] of [[top - 0.95, R], [(top + bot) / 2, R * 1.06], [bot + 0.5, R * 0.82]]) if (LOD < 2 || r > R) P.metal_dark.push(xf(torus(r, 0.07 * BAR[LOD], 5, 22), cx, cy + y, cz, Math.PI / 2, 0, 0));
    P.alien_joint.push(xf(sphere(0.55, 10, 8), cx, cy + top + 0.1, cz)); if (LOD < 2) P.emit.push(xf(torus(0.5, 0.05 * FAT[LOD], 5, 14), cx, cy + top - 0.25, cz, Math.PI / 2, 0, 0));
    const slots = []; for (let i = 0; i < 3; i++) { const a = i * 2.094 + (s > 0 ? 0.4 : 1.3); slots.push(new THREE.Vector3(cx + Math.cos(a) * 0.62, cy + bot + 0.35, cz + Math.sin(a) * 0.62)); } cages.push({ slots, center: new THREE.Vector3(cx, cy - 1.2, cz) });
  });
  // belly maw ring where the tentacles root
  P.alien_joint.push(xf(torus(1.9, 0.35, 8, 20), 0, -2.2, 1.6, Math.PI / 2, 0, 0)); if (LOD < 2) P.emit.push(xf(torus(1.5, 0.07 * FAT[LOD], 5, 20), 0, -2.45, 1.6, Math.PI / 2, 0, 0));
  // a rack of hooks under the tail
  if (LOD < 2) for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.8; P.metal_dark.push(tb([[x, -1.7, -3.6], [x, -3.4 - (i % 2) * 0.5, -3.9], [x, -4.0 - (i % 2) * 0.5, -3.5], [x, -3.6 - (i % 2) * 0.5, -3.1]], (t) => 0.09 * (1 - t) + 0.025, 4, 8)); }
  const hp = hips(P, 3.7, -1.6);
  return { P, hips: hp, cages };
}
export function buildGleaner(emitMat, eyeMat = emitMat, variant = null, tint = null) {
  if (variant !== 'reaper') variant = null; const D = hullGeo('gleaner', variant), hp = D.hips.map(cl), cages = D.cages.map((c) => ({ slots: c.slots.map(cl), center: c.center.clone() }));
  const hull = bake(D.geo), meshes = hull.children.slice(); for (const m of meshes) if (m.userData.emit) m.material = emitMat;
  const { eye, iris, socket } = eyeGroup(eyeMat, 0.85); eye.position.set(0, -0.75, 5.3); hull.add(eye); lodGeo('gleaner', variant, tint);
  const emitter = new THREE.Group(); emitter.position.set(0, -2.2, 2.6); const emitTip = new THREE.Object3D(); emitter.add(emitTip); hull.add(emitter);
  const vents = [new THREE.Vector3(2.2, 2.6, -3.2), new THREE.Vector3(-2.2, 2.6, -3.2)];
  // captives: dim figures slumped in the baskets, shown as the baskets fill
  // (`captives` are places, not meshes: set .visible on one as before and Detail packs those that are shown into ONE instanced mesh, capM)
  const cap = [], capM = new THREE.InstancedMesh(figureGeo(), Mats.char_cloth_b, 6); capM.count = 0; hull.add(capM);
  for (const c of cages) for (const sl of c.slots) { const m = new THREE.Object3D(); m.position.copy(sl); m.rotation.set(0.25 * Math.sin(sl.x * 9), sl.z * 7, 0.3 * Math.cos(sl.z * 5)); m.visible = false; m.updateMatrix(); cap.push(m); }
  const roots = [[1.5, -2.5, 2.9], [-1.5, -2.5, 2.9], [1.9, -2.5, 0.5], [-1.9, -2.5, 0.5]].map((r) => new THREE.Vector3(...r));
  return { hull, eye, iris, slit: 'y', emitter, emitTip, hips: hp, hitR: 5.0, eyeR: 1.4, cages, captives: cap, capM, roots, vents, probeRoot: new THREE.Vector3(0, -2.5, 3.9), kind: 'gleaner', variant, tint, meshes, socket, rayA: null, rayB: null, eyeRad: 0.85 };
}

// ---------------------------------------------------------------- chains (legs, tentacles)
let _vert = null, _seg = null;
function vertebraGeo() { if (_vert) return _vert; // unit-length (along +Y) armoured vertebra, radius 1
  const parts = [xf(cyl(0.72, 0.9, 1.04, 9, 1), 0, 0.5, 0), xf(torus(0.98, 0.16, 5, 10), 0, 0.12, 0, Math.PI / 2, 0, 0, 1, 1, 0.5), xf(cone(0.5, 1.1, 4), 0, 0.5, 1.05, -0.5, 0, 0, 0.7, 1, 1)];
  return (_vert = mergeGeometries(parts.map((g) => shade(g, 0.5)))); }
function segGeo() { if (_seg) return _seg; return (_seg = mergeGeometries([shade(xf(cyl(0.8, 1, 1.03, 7, 1), 0, 0.5, 0)), shade(xf(torus(1.05, 0.14, 4, 8), 0, 0.05, 0, Math.PI / 2, 0, 0, 1, 1, 0.5))])); }

// the same vertebra for the middle distance: the drum (open: its ends are inside its neighbours), a skirt where the ring was, and the spur
const vertLo = () => lo('vert', 1, () => sph(mergeGeometries([xf(cyl(0.72, 0.9, 1.04, 9, 1, true), 0, 0.5, 0), xf(cyl(0.86, 1.14, 0.26, 9, 1, true), 0, 0.15, 0), xf(cone(0.5, 1.1, 4, 1, true), 0, 0.5, 1.05, -0.5, 0, 0, 0.7, 1, 1)].map((g) => shade(g, 0.5)))));
// every arm of one machine is drawn by ONE instanced mesh (a Pyre's two feelers; a Gleaner's four arms and its eye-stalk): each Chain is given its run of it
export function ropeMesh(parent, mat, n) { const m = new THREE.InstancedMesh(segGeo(), mat, n); m.instanceMatrix.array.fill(0); m.castShadow = true; parent.add(m); return m; } // (nothing is drawn of an arm until it is first laid)

// A chain of instanced segments laid along a smooth curve. Legs and tentacles are both chains.
// (into, off: a run of a mesh shared with other chains, ropeMesh, instead of a mesh of its own. lite: far off the arm is drawn another way, Detail, and only the points are wanted)
export class Chain {
  constructor(parent, n, mat, leg, into = null, off = 0) { this.n = n; this.own = !into; this.lite = false; this.r0 = this.r1 = 0; this.off = off; if (into) this.mesh = into; else { this.mesh = new THREE.InstancedMesh(leg ? vertebraGeo() : segGeo(), mat, n); this.mesh.castShadow = true; this.mesh.frustumCulled = false; parent.add(this.mesh); } this.pts = []; for (let i = 0; i <= n; i++) this.pts.push(new THREE.Vector3()); }
  // write this chain's points (quadratic Bezier a -> via c -> b) and its instances; r0/r1 radius at each end
  lay(a, c, b, r0, r1, into = this.mesh, off = this.off) {
    const n = this.n, P = this.pts; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; P[i].set(u * u * a.x + 2 * u * t * c.x + t * t * b.x, u * u * a.y + 2 * u * t * c.y + t * t * b.y, u * u * a.z + 2 * u * t * c.z + t * t * b.z); }
    this.write(r0, r1, into, off);
  }
  write(r0, r1, into = this.mesh, off = this.off) { this.r0 = r0; this.r1 = r1; if (this.lite) return; const n = this.n, P = this.pts; for (let i = 0; i < n; i++) { _v.subVectors(P[i + 1], P[i]); const len = _v.length() || 1e-4; _q.setFromUnitVectors(UP, _v.multiplyScalar(1 / len)); const r = r0 + (r1 - r0) * (i / (n - 1)); _m.compose(P[i], _q, _s.set(r, len, r)); into.setMatrixAt(off + i, _m); } into.instanceMatrix.needsUpdate = true; }
  dispose() { if (!this.own) return; this.mesh.parent && this.mesh.parent.remove(this.mesh); this.mesh.dispose(); }
}

// ---------------------------------------------------------------- raid-boss leg armour and core
// Armour is a set of heavy studded bands riding the leg chains (one instanced mesh for all three legs). They are shot away a
// band at a time, lowest first, so how much plating a leg has left can be read from across the street.
let _band = null;
function bandGeo() { if (_band) return _band; // unit length along +Y, radius 1 = the vertebra it sits on
  const parts = [xf(cyl(1.36, 1.62, 0.9, 8, 1), 0, 0.5, 0), xf(torus(1.6, 0.15, 4, 8), 0, 0.1, 0, Math.PI / 2, 0, 0), xf(torus(1.38, 0.1, 4, 8), 0, 0.94, 0, Math.PI / 2, 0, 0)];
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; parts.push(xf(cone(0.3, 0.75, 4), Math.sin(a) * 1.62, 0.5, Math.cos(a) * 1.62, Math.PI / 2, a, 0)); }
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
// (core, claw and probe head: [dark part, lit part], built once and shared like the hulls)
const pair = (key, make, darkMat, litMat) => { const [ga, gb] = geo(key, () => make().map(sph)), g = new THREE.Group(), m = new THREE.Mesh(ga, darkMat), e = new THREE.Mesh(gb, litMat); m.castShadow = true; g.add(m, e); return g; };
export function coreMesh(glowMat) { return pair('core', () => { const d = [xf(torus(1.75, 0.2, 5, 16), 0, 0.5, 0, Math.PI / 2, 0, 0)]; for (let i = 0; i < 5; i++) { const a = i * 1.2566; d.push(tb([[Math.cos(a) * 1.7, 0.6, Math.sin(a) * 1.7], [Math.cos(a) * 2.0, -0.6, Math.sin(a) * 2.0], [Math.cos(a) * 1.2, -1.9, Math.sin(a) * 1.2]], (t) => 0.17 * (1 - t) + 0.04, 5, 8, 0.6)); }
  return [mergeGeometries(d.map((x) => shade(x))), shade(sphere(1.45, 16, 12), 1)]; }, Mats.alien_joint, glowMat); }

// ---------------------------------------------------------------- the three legs, as one rig
// A leg is two stiff runs of armoured segments, thigh and shin, meeting at a real knee: a ball with a spur, and a ram pinned
// across the inside of the joint that visibly shortens and lengthens as the leg works. A second ram ties the thigh to the hull.
// Segments, knees, rams and feet are each one instanced mesh for all three legs (4 draw calls where there were 6).
let _foot = null, _knee = null, _ram = null;
const footGeo = () => _foot || (_foot = footMake()), kneeGeo = () => _knee || (_knee = kneeMake()), ramGeo = () => _ram || (_ram = ramMake());
function footMake() { const parts = [xf(cyl(0.8, 1.25, 0.9, 9), 0, 0.5, 0), xf(sphere(0.85, 10, 8), 0, 1.0, 0)]; if (LOD < 1) parts.push(xf(torus(0.95, 0.16, 4, 9), 0, 0.95, 0, Math.PI / 2, 0, 0));
  // three splayed toes: one out ahead, two swept back, each with a knuckle and a claw that bites the ground
  for (const a of [0, 2.25, -2.25]) { const c = Math.sin(a), s = Math.cos(a), L = a ? 0.85 : 1.1; parts.push(tb([[c * 0.6, 0.7, s * 0.6], [c * 1.9 * L, 1.0, s * 1.9 * L], [c * 3.1 * L, 0.5, s * 3.1 * L], [c * 3.7 * L, 0.02, s * 3.7 * L]], (t) => 0.46 * (1 - t) ** 0.7 + 0.05, 6, 10, 0.72)); if (LOD < 2) parts.push(xf(sphere(0.5, 8, 6), c * 1.9 * L, 1.0, s * 1.9 * L)); }
  return mergeGeometries(parts.map((g) => shade(g, 0.5))); }
function kneeMake() { const parts = [sphere(1.5, 12, 9), xf(cone(0.8, 2.6, 6), 0, 2.1, 0)]; if (LOD < 1) parts.push(xf(torus(1.5, 0.24, 5, 12), 0, 0, 0, Math.PI / 2, 0, 0), xf(torus(1.2, 0.2, 5, 12), 0, 0.9, 0, Math.PI / 2, 0, 0)); // radius 1 = the leg segment at the knee; +Y points out of the bend
  return mergeGeometries(parts.map((g) => shade(g, 0.5))); }
function ramMake() { return shade(xf(cyl(1, 1, 1, 7, 1, LOD > 0), 0, 0.5, 0), 0.5); }
// low parts for Soft: a band of leg armour as a plain collar, a whole thigh or shin as one tapered drum (the far level: sixteen vertebrae are two of these)
const tBand = (l) => lo('tband', l, () => tplOf(shade(xf(cyl(1.5, 1.78, 0.96, 11, 1, true), 0, 0.5, 0), 0.55))), tRun = () => lo('trun', 2, () => tplOf(mul(shade(xf(cyl(0.8, 1.08, 1, 16, 1, true), 0, 0.5, 0), 0.5), [0.8, 0.8, 0.8]))); // (darker: a smooth drum has none of the shadow between vertebrae)
const tFoot = (l) => lo('tfoot', l, () => tplOf(footMake())), tKnee = (l) => lo('tknee', l, () => tplOf(kneeMake())), tRam = () => lo('tram', 1, () => tplOf(ramMake()));
const inst = (geo, mat, n, parent) => { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = true; m.frustumCulled = false; parent.add(m); return m; };
export class LegRig {
  constructor(parent, legMat, jointMat, k) { this.k = k; this.n = 16; this.seg = inst(vertebraGeo(), legMat, 48, parent); this.knee = inst(kneeGeo(), jointMat, 3, parent); this.ram = inst(ramGeo(), jointMat, 12, parent); this.feet = inst(footGeo(), legMat, 3, parent); this.ram.castShadow = false; // (a ram's shadow is a hairline)
    this.lite = false; this.r0 = this.r1 = 0; this.pin = [0, 1, 2].map(() => new THREE.Vector3()); // lite: at the far level (Detail) segments and rams are not drawn from here, so they are not laid
    this.ch = [0, 1, 2].map(() => ({ n: 16, pts: Array.from({ length: 17 }, () => new THREE.Vector3()) })); }
  // lay leg i: hip -> knee -> ankle (world points); pin is where the thigh ram is anchored on the hull
  lay(i, hip, knee, ankle, r0, r1, pin) {
    const P = this.ch[i].pts, n = 16, h = 8; for (let j = 0; j <= h; j++) P[j].lerpVectors(hip, knee, j / h); for (let j = h + 1; j <= n; j++) P[j].lerpVectors(knee, ankle, (j - h) / (n - h));
    this.r0 = r0; this.r1 = r1; this.pin[i].copy(pin); if (!this.lite) this._segs(i);
    // knee: its spur points out of the bend
    _v.subVectors(knee, hip).normalize(); _b.subVectors(knee, ankle).normalize(); _v.add(_b); if (_v.lengthSq() < 1e-4) _v.set(0, 1, 0); _q.setFromUnitVectors(UP, _v.normalize()); const rk = (r0 + r1) * 0.5; _m.compose(knee, _q, _s.set(rk, rk, rk)); this.knee.setMatrixAt(i, _m);
    this.seg.instanceMatrix.needsUpdate = this.knee.instanceMatrix.needsUpdate = this.ram.instanceMatrix.needsUpdate = true;
  }
  _segs(i) {
    const P = this.ch[i].pts, n = 16, k = this.k, r0 = this.r0, r1 = this.r1, pin = this.pin[i];
    for (let j = 0; j < n; j++) { _v.subVectors(P[j + 1], P[j]); const len = _v.length() || 1e-4; _q.setFromUnitVectors(UP, _v.multiplyScalar(1 / len)); const r = r0 + (r1 - r0) * (j / (n - 1)); _m.compose(P[j], _q, _s.set(r, len, r)); this.seg.setMatrixAt(i * n + j, _m); }
    // rams: sleeve and rod across the inside of the knee, sleeve and rod from the hull down the thigh
    this._ram(i * 4, P[4], P[12], 0.3 * k, 0.5); this._ram(i * 4 + 1, P[4], P[12], 0.17 * k, 1);
    this._ram(i * 4 + 2, pin, P[3], 0.26 * k, 0.55); this._ram(i * 4 + 3, pin, P[3], 0.15 * k, 1);
  }
  full() { for (let i = 0; i < 3; i++) this._segs(i); this.seg.instanceMatrix.needsUpdate = this.ram.instanceMatrix.needsUpdate = true; } // back from the far level: what it skipped, from the points it kept
  _ram(o, a, b, r, f) { _v.subVectors(b, a); const len = _v.length() || 1e-4; _q.setFromUnitVectors(UP, _v.multiplyScalar(1 / len)); _m.compose(a, _q, _s.set(r, len * f, r)); this.ram.setMatrixAt(o, _m); }
  foot(i, pos, yaw) { _q.setFromAxisAngle(UP, yaw); _m.compose(pos, _q, _s.set(this.k, this.k, this.k)); this.feet.setMatrixAt(i, _m); this.feet.instanceMatrix.needsUpdate = true; }
  dispose() { for (const m of [this.seg, this.knee, this.ram, this.feet]) { m.parent && m.parent.remove(m); m.dispose(); } }
}

// grasping claw / probe camera head for a tentacle tip (points along +Z)
function clawMake() { const d = LOD < 1 ? [xf(sphere(0.34, 10, 8), 0, 0, 0)] : []; for (let i = 0; i < 3; i++) { const a = i * 2.094; d.push(tb([[Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.1], [Math.cos(a) * 0.75, Math.sin(a) * 0.75, 0.8], [Math.cos(a) * 0.5, Math.sin(a) * 0.5, 1.55], [Math.cos(a) * 0.12, Math.sin(a) * 0.12, 1.9]], (t) => 0.13 * (1 - t) + 0.025, 5, LOD ? 5 : 9, 0.6)); }
  return [mergeGeometries(d.map((x) => shade(x))), shade(xf(sphere(0.16, 8, 6), 0, 0, 0.3), 1)]; }
// a Gleaner's four claws are two instanced meshes (the dark part and the lit) for all four: Detail lays them from each arm's `head`, which is only a place
export function clawHeads(parent, emitMat, n) { const [ga, gb] = geo('claw', () => clawMake().map(sph)), mk = (g, m) => { const im = new THREE.InstancedMesh(g, m, n); im.instanceMatrix.array.fill(0); parent.add(im); return im; }; return [mk(ga, Mats.alien_joint), mk(gb, emitMat)]; }
const tClaw = () => lo('tclaw', 1, () => tplOf(clawMake()[0])), tProbe = () => lo('tprobe', 1, () => tplOf(probeMake()[0]));
export function probeMesh(emitMat) { const g = pair('probe', probeMake, Mats.alien_joint, emitMat); g.children[0].castShadow = false; return g; }
function probeMake() { const d = [xf(sphere(0.42, 12, 9), 0, 0, 0.1, 0, 0, 0, 1, 1, 1.5)]; if (LOD < 1) d.push(xf(torus(0.33, 0.09, 6, 14), 0, 0, 0.72)); if (LOD < 1) for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; d.push(tb([[Math.cos(a) * 0.36, Math.sin(a) * 0.36, -0.3], [Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.3], [Math.cos(a) * 0.44, Math.sin(a) * 0.44, 0.95]], 0.05, 4, 6)); }
  return [mergeGeometries(d.map((x) => shade(x))), shade(xf(sphere(0.26, 10, 8), 0, 0, 0.66, 0, 0, 0, 1, 1, 0.5), 1)]; }

// ---------------------------------------------------------------- levels of detail
// A machine is drawn at one of three levels, chosen by how big it is ON SCREEN (distance, lens and its own size together: `eff` below is the distance at
// which an ordinary machine through the ordinary lens would look as big), so a telephoto shot of a far machine still gets the near model.
//   0  the full model, everything above. Up to LOD_AT[0] metres.                                Pyre 13 draw calls / 30k triangles, Gleaner 16 / 45k
//   1  hull and lights as two merged low meshes, legs instanced from a low vertebra, and every other moving part (knees, rams, feet, arms and claws,
//      eye socket, ray-box, leg armour) laid on the CPU into one buffer (Soft). Up to LOD_AT[1].  <= 6 draw calls / about 6-9k triangles
//   2  hull, legs and arms as ONE CPU-laid mesh, plus the lights and the eye. Beyond that.         3 draw calls / about 2-3k triangles
// The eye and every glowing part are kept at all levels (they are what is read from far off), and the legs and arms move exactly as they do near to: the
// low parts are laid from the same matrices and points. Switching is a plain swap with hysteresis (HYST either side of a threshold), a dwell before
// stepping down, and never twice in a second; at the threshold the difference is about a pixel. On the low graphics tier the distances are LOW_K as long.
// SCRIPTS: set `T.forceLod` on a Tripod (tripod.js) to 0, 1 or 2 to hold a level whatever the camera does, null to hand it back: 0 for a close-up that
// must not swap mid-shot, 2 for a line of machines on the skyline. A forced level takes effect on the machine's next update.
// A raid boss kneeling with its core out, or fighting within LOD_AT[1], is always level 0: its plating and core are what is being shot at.
export const LOD_AT = [70, 180], LOD_LOW_K = 0.6; const HYST = 0.08, DWELL = 0.4, _run = new Float32Array(16), _u = new THREE.Vector3(), _t = new THREE.Vector3(), _w = new THREE.Vector3();
const eyeLo = (r, l) => lo('eye|' + r, l, () => { const [d, i] = eyeGeo(r); return [tplOf(d), i]; }), rayLo = (l) => lo('raybox', l, rayBoxGeo), tRay = () => lo('tray', 1, () => tplOf(rayLo(1)[0]));

// A mesh laid on the CPU each frame from low parts: `slot` reserves room for one copy of a template (laid by a matrix, exactly as an instance would be),
// `rope` for a tube along a chain's points. One draw call however many kinds of part it holds, where instancing needs one for each kind.
class Soft {
  constructor(mat) { this.mat = mat; this.sl = []; this.rp = []; this.nv = 0; this.ni = 0; }
  slot(t, f = null) { this.sl.push({ t, f, o: this.nv, io: this.ni }); this.nv += t.nv; this.ni += t.i.length; return this.sl.length - 1; }
  rope(rings, sides, f) { this.rp.push({ rings, sides, f, o: this.nv, io: this.ni }); this.nv += rings * sides; this.ni += (rings - 1) * sides * 6; return this.rp.length - 1; }
  build(parent, shadow) {
    const nv = this.nv, U = new Float32Array(nv * 2), C = new Float32Array(nv * 3), I = new Uint16Array(this.ni); this.pos = new Float32Array(nv * 3); this.nrm = new Float32Array(nv * 3);
    for (const s of this.sl) { const t = s.t, f = s.f, n = t.nv * 3; U.set(t.u, s.o * 2); for (let i = 0; i < n; i++) C[s.o * 3 + i] = t.c[i] * (f ? f[i % 3] : 1); for (let i = 0; i < t.i.length; i++) I[s.io + i] = t.i[i] + s.o; }
    for (const r of this.rp) { const { rings, sides, f, o } = r; let w = r.io;
      for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) { const v = o + i * sides + j, sh = 0.62 + 0.3 * Math.sin(j / sides * 6.283); U[v * 2] = j / sides; U[v * 2 + 1] = i; C[v * 3] = f[0] * sh; C[v * 3 + 1] = f[1] * sh; C[v * 3 + 2] = f[2] * sh;
        if (i < rings - 1) { const b = o + i * sides + (j + 1) % sides, c = v + sides, d = b + sides; I[w++] = v; I[w++] = b; I[w++] = c; I[w++] = b; I[w++] = d; I[w++] = c; } } }
    const g = this.geo = new THREE.BufferGeometry(), dyn = (a) => { const b = new THREE.BufferAttribute(a, 3); b.setUsage(THREE.DynamicDrawUsage); return b; };
    g.setAttribute('position', this.pa = dyn(this.pos)); g.setAttribute('normal', this.na = dyn(this.nrm)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.boundingSphere = new THREE.Sphere();
    const m = this.mesh = new THREE.Mesh(g, this.mat); m.castShadow = shadow; m.visible = false; parent.add(m); return this;
  }
  // lay slot i by the matrix at e[o..o+15] (column-major, as Matrix4.elements and an instanced mesh's array are)
  put(i, e, o = 0) {
    const s = this.sl[i], t = s.t, tp = t.p, tn = t.n, P = this.pos, N = this.nrm, n = t.nv * 3; let w = s.o * 3;
    const a = e[o], b = e[o + 1], c = e[o + 2], d = e[o + 4], f = e[o + 5], g = e[o + 6], h = e[o + 8], k = e[o + 9], l = e[o + 10], x0 = e[o + 12], y0 = e[o + 13], z0 = e[o + 14];
    const sx = a * a + b * b + c * c, sy = d * d + f * f + g * g, sz = h * h + k * k + l * l, ix = sx > 1e-12 ? 1 / sx : 0, iy = sy > 1e-12 ? 1 / sy : 0, iz = sz > 1e-12 ? 1 / sz : 0; // (normals go by the inverse scale: parts are stretched along a leg)
    for (let j = 0; j < n; j += 3, w += 3) { const x = tp[j], y = tp[j + 1], z = tp[j + 2], nx = tn[j] * ix, ny = tn[j + 1] * iy, nz = tn[j + 2] * iz, X = a * nx + d * ny + h * nz, Y = b * nx + f * ny + k * nz, Z = c * nx + g * ny + l * nz, q = 1 / (Math.sqrt(X * X + Y * Y + Z * Z) || 1);
      P[w] = a * x + d * y + h * z + x0; P[w + 1] = b * x + f * y + k * z + y0; P[w + 2] = c * x + g * y + l * z + z0; N[w] = X * q; N[w + 1] = Y * q; N[w + 2] = Z * q; }
  }
  // lay rope i along pts[0..n] (a Chain's points), radius r0 at the root to r1 at the tip
  lay(i, pts, n, r0, r1) {
    const r = this.rp[i], { rings, sides } = r, P = this.pos, N = this.nrm; let w = r.o * 3;
    for (let q = 0; q < rings; q++) { const at = Math.round(q / (rings - 1) * n), p = pts[at], rad = r0 + (r1 - r0) * q / (rings - 1); _t.subVectors(pts[Math.min(n, at + 1)], pts[Math.max(0, at - 1)]); if (_t.lengthSq() < 1e-10) _t.set(0, -1, 0); _t.normalize();
      // a frame carried down the rope from ring to ring, so the tube never twists on itself
      if (q === 0) _u.set(Math.abs(_t.x) > 0.9 ? 0 : 1, 0, Math.abs(_t.x) > 0.9 ? 1 : 0); _u.addScaledVector(_t, -_u.dot(_t)); if (_u.lengthSq() < 1e-8) _u.set(_t.y, -_t.x, 0); _u.normalize(); _w.crossVectors(_t, _u);
      for (let j = 0; j < sides; j++, w += 3) { const an = j / sides * 6.283185, cs = Math.cos(an), sn = Math.sin(an), nx = _u.x * cs + _w.x * sn, ny = _u.y * cs + _w.y * sn, nz = _u.z * cs + _w.z * sn; N[w] = nx; N[w + 1] = ny; N[w + 2] = nz; P[w] = p.x + nx * rad; P[w + 1] = p.y + ny * rad; P[w + 2] = p.z + nz * rad; } }
  }
  done(c, rad) { this.pa.needsUpdate = this.na.needsUpdate = true; this.geo.boundingSphere.center.copy(c); this.geo.boundingSphere.radius = rad; }
  dispose() { this.mesh.parent && this.mesh.parent.remove(this.mesh); this.geo.dispose(); }
}

// One machine's levels of detail: which meshes are shown at which level, the far meshes (made when the machine first needs them and thrown away with it),
// and the per-frame laying of whatever the current level draws on the CPU. tripod.js calls frame() at the end of every update, after the pose.
export class Detail {
  constructor(T) {
    const M = T.model, R = T.rig; this.T = T; this.lod = 0; this.since = 9; this.dwell = 0; this.l1 = null; this.l2 = null; this.capMask = -1; this.sph = new THREE.Sphere(); this.reach = new THREE.Sphere(); this.F = lodGeo(M.kind, M.variant, M.tint).F;
    this.arms = T.feel || (T.tents ? [...T.tents, T.probeT] : []); this.claws = T.tents ? clawHeads(T.group, T.emit, T.tents.length) : null;
    // instanced parts are laid in world space, so they are culled by a sphere kept round the machine (they used to be drawn, and drawn again into the
    // shadow map, whether or not the machine was anywhere near the view): `sph` holds the legs, `reach` also the arms out to their tips
    const legs = [R.seg, R.knee, R.ram, R.feet]; if (T.armour) legs.push(T.armour.mesh); for (const m of legs) { m.frustumCulled = true; m.boundingSphere = this.sph; }
    const arms = this.claws ? [T.ropes, ...this.claws] : T.ropes ? [T.ropes] : []; for (const m of arms) { m.frustumCulled = true; m.boundingSphere = this.reach; }
    this.near = [...M.meshes, M.socket, ...legs, ...arms]; if (M.rayA) this.near.push(M.rayA); if (T.probeT) this.near.push(T.probeT.head.children[0], T.probeT.head.children[1]);
    this.irisG = [M.iris.geometry, eyeLo(M.eyeRad, 1)[1], eyeLo(M.eyeRad, 2)[1]]; this.rayG0 = M.rayB && M.rayB.geometry; T.lod = 0; this.frame(0, true);
  }
  // the level this machine should be drawn at now (see the note above)
  _want(cam, q) {
    const T = this.T, f = T.forceLod; if (f === 0 || f === 1 || f === 2) return f; if (T.coreK > 0.03 || T.core > 0) return 0;
    const cur = this.lod, a = LOD_AT[0] * q, b = LOD_AT[1] * q, eff = cam.position.distanceTo(T.pos) * Math.tan(cam.fov * 0.0087266) * 1.6643 / (T.k * (cam.zoom || 1)); this.eff = eff;
    if (T.arm && eff < b && (T.state === 'hunt' || T.state === 'stunned')) return 0;
    if (this.fresh) return eff > b ? 2 : eff > a ? 1 : 0;
    if (cur === 0) return eff > b * (1 + HYST) ? 2 : eff > a * (1 + HYST) ? 1 : 0; if (cur === 1) return eff < a * (1 - HYST) ? 0 : eff > b * (1 + HYST) ? 2 : 1; return eff < a * (1 - HYST) ? 0 : eff < b * (1 - HYST) ? 1 : 2;
  }
  _mk1() {
    const T = this.T, M = T.model, R = T.rig, G = lodGeo(M.kind, M.variant, M.tint), F = G.F, mat = T.tintLeg || Mats.alien_hull, o = this.l1 = {}, S = o.soft = new Soft(mat), n3 = [0, 1, 2];
    o.hull = new THREE.Mesh(G.h1, mat); o.hull.castShadow = true; o.emit = new THREE.Mesh(G.e1, T.emit); T.hull.add(o.hull, o.emit);
    // the legs: the same forty-eight instance matrices as the near legs, a lower vertebra
    o.seg = new THREE.InstancedMesh(vertLo(), R.seg.material, 48); o.seg.instanceMatrix = R.seg.instanceMatrix; o.seg.castShadow = true; o.seg.boundingSphere = this.sph; T.group.add(o.seg);
    o.knee = n3.map(() => S.slot(tKnee(1), F.j)); o.ram = Array.from({ length: 12 }, () => S.slot(tRam(), F.j)); o.feet = n3.map(() => S.slot(tFoot(1))); o.eye = S.slot(eyeLo(M.eyeRad, 1)[0], F.j); o.ray = M.rayA ? S.slot(tRay(), F.j) : -1;
    o.claw = T.tents ? T.tents.map(() => S.slot(tClaw(), F.j0)) : null; o.probe = T.probeT ? S.slot(tProbe(), F.j0) : -1; o.band = T.armour ? Array.from({ length: 18 }, () => S.slot(tBand(1), F.a || F.j)) : null;
    o.rope = this.arms.map(() => S.rope(9, 4, F.j)); S.build(T.group, true); o.rayG = M.rayB ? rayLo(1)[1] : null; o.show = [o.hull, o.emit, o.seg, S.mesh];
  }
  _mk2() {
    const T = this.T, M = T.model, G = lodGeo(M.kind, M.variant, M.tint), F = G.F, mat = T.tintLeg || Mats.alien_hull, o = this.l2 = {}, S = o.soft = new Soft(mat), n3 = [0, 1, 2];
    o.body = S.slot(G.t2); o.run = Array.from({ length: 6 }, () => S.slot(tRun())); o.knee = n3.map(() => S.slot(tKnee(2), F.j)); o.feet = n3.map(() => S.slot(tFoot(2)));
    o.band = T.armour ? Array.from({ length: 18 }, () => S.slot(tBand(2), F.a || F.j)) : null; o.rope = this.arms.map(() => S.rope(5, 3, F.j)); S.build(T.group, false);
    o.emit = new THREE.Mesh(G.e2, T.emit); T.hull.add(o.emit); o.show = [o.emit, S.mesh];
  }
  _set(l) {
    const T = this.T, M = T.model, was = this.lod; this.lod = T.lod = l; this.since = 0; this.dwell = 0; if (l === 1 && !this.l1) this._mk1(); if (l === 2 && !this.l2) this._mk2();
    for (const m of this.near) m.visible = l === 0; if (this.l1) for (const m of this.l1.show) m.visible = l === 1; if (this.l2) for (const m of this.l2.show) m.visible = l === 2;
    M.iris.geometry = this.irisG[l]; if (M.rayB) { M.rayB.visible = l < 2; M.rayB.geometry = l === 1 ? this.l1.rayG : this.rayG0; } if (M.capM) { M.capM.visible = l < 2; M.capM.geometry = l === 1 ? figLo() : figureGeo(); }
    // what the far levels do not draw is not laid while it is there; coming back, it is laid once from the points that were kept
    const R = T.rig; R.lite = l === 2; if (was === 2 && l < 2) R.full(); for (const t of this.arms) { const c = t.chain; c.lite = l > 0; if (l === 0 && was > 0 && c.r0) c.write(c.r0, c.r1); }
  }
  frame(dt, fresh = false) {
    const T = this.T, M = T.model, R = T.rig, k = T.k, gfx = T.raid.gfx, c = this.sph.center.set(T.pos.x, T.pos.y * 0.5, T.pos.z); this.sph.radius = 27 * k; this.since += dt;
    let far = 13 * k; for (const t of this.arms) if (t.init) far = Math.max(far, t.tip.distanceTo(c) + 3 * k, t.rootW.distanceTo(c) + 3 * k); this.reach.center.copy(c); this.reach.radius = far; far = Math.max(far, this.sph.radius);
    // which level: a forced level or a boss at bay at once; otherwise up at once and down after a dwell, and never twice in a second
    this.fresh = fresh; const w = this._want(gfx.camera, gfx.quality === 0 ? LOD_LOW_K : 1), must = fresh || T.forceLod != null || (w === 0 && T.arm);
    if (w === this.lod) this.dwell = 0; else if (must) this._set(w); else { this.dwell += dt; if (this.since >= 1 && (w < this.lod || this.dwell >= DWELL)) this._set(w); }
    const l = this.lod;
    // the baskets: the figures that are shown, packed into the one instanced mesh
    if (M.capM && l < 2) { let mask = 0; const cp = M.captives; for (let i = 0; i < cp.length; i++) if (cp[i].visible) mask |= 1 << i; if (mask !== this.capMask) { this.capMask = mask; let n = 0; for (let i = 0; i < cp.length; i++) if (cp[i].visible) M.capM.setMatrixAt(n++, cp[i].matrix); M.capM.count = n; M.capM.instanceMatrix.needsUpdate = true; M.capM.boundingSphere = null; } }
    if (l === 0) { if (this.claws) { const [a, b] = this.claws, ts = T.tents; for (let i = 0; i < ts.length; i++) { const h = ts[i].head; h.updateMatrix(); a.setMatrixAt(i, h.matrix); b.setMatrixAt(i, h.matrix); } a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = true; } return; }
    if (T.state === 'dead' && T.deadT > 6 && this.laid === l) return; this.laid = l; // a wreck lies still: laid once
    const A = this.arms, bm = T.armour ? T.armour.mesh.instanceMatrix.array : null, km = R.knee.instanceMatrix.array, fm = R.feet.instanceMatrix.array;
    if (l === 1) { const o = this.l1, S = o.soft, rm = R.ram.instanceMatrix.array; for (let i = 0; i < 3; i++) { S.put(o.knee[i], km, i * 16); S.put(o.feet[i], fm, i * 16); } for (let i = 0; i < 12; i++) S.put(o.ram[i], rm, i * 16);
      T.eye.updateWorldMatrix(false, false); S.put(o.eye, T.eye.matrixWorld.elements); if (o.ray >= 0) { T.emitter.updateWorldMatrix(false, false); S.put(o.ray, T.emitter.matrixWorld.elements); }
      if (o.claw) for (let i = 0; i < o.claw.length; i++) { const h = T.tents[i].head; h.updateMatrix(); S.put(o.claw[i], h.matrix.elements); } if (o.probe >= 0) { const h = T.probeT.head; h.updateMatrix(); S.put(o.probe, h.matrix.elements); }
      if (bm) for (let i = 0; i < 18; i++) S.put(o.band[i], bm, i * 16); for (let i = 0; i < A.length; i++) { const ch = A[i].chain; S.lay(o.rope[i], ch.pts, ch.n, ch.r0 * 1.08, ch.r1 * 1.08); } S.done(c, far); return; }
    const o = this.l2, S = o.soft; S.put(o.body, T.hull.matrixWorld.elements);
    for (let i = 0; i < 3; i++) { const P = R.ch[i].pts; S.put(o.knee[i], km, i * 16); S.put(o.feet[i], fm, i * 16);
      for (let h = 0; h < 2; h++) { const a = P[h * 8], b = P[h * 8 + 8]; _v.subVectors(b, a); const len = _v.length() || 1e-4, r = R.r0 + (R.r1 - R.r0) * (h * 8 / 15); _q.setFromUnitVectors(UP, _v.multiplyScalar(1 / len)); _m.compose(a, _q, _s.set(r, len, r)).toArray(_run); S.put(o.run[i * 2 + h], _run); } }
    if (bm) for (let i = 0; i < 18; i++) S.put(o.band[i], bm, i * 16); for (let i = 0; i < A.length; i++) { const ch = A[i].chain; S.lay(o.rope[i], ch.pts, ch.n, ch.r0 * 1.3, ch.r1 * 1.5); } S.done(c, far);
  }
  dispose() { for (const o of [this.l1, this.l2]) if (o) { o.soft.dispose(); if (o.seg) { o.seg.parent && o.seg.parent.remove(o.seg); o.seg.dispose(); } } if (this.claws) for (const m of this.claws) { m.parent && m.parent.remove(m); m.dispose(); } if (this.T.model.capM) this.T.model.capM.dispose(); if (this.T.ropes) { this.T.ropes.parent && this.T.ropes.parent.remove(this.T.ropes); this.T.ropes.dispose(); } }
}

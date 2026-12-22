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
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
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
const sphere = (r, w = 16, h = 10, ...a) => new THREE.SphereGeometry(r, w, h, ...a);
// the top cap of a unit sphere, shut underneath by a disc: every plate and pauldron is one of these, so none is a shell you can look up into
// (lip: a rolled edge round the rim and a keel over the crown, so lapped plates read as separate lames and not one smooth shell)
function dome(w = 22, h = 9, cover = 0.56, lip = false) { const th = Math.PI * cover, d = new THREE.CircleGeometry(Math.sin(th), w); d.rotateX(Math.PI / 2); d.translate(0, Math.cos(th), 0); const parts = [sphere(1, w, h, 0, Math.PI * 2, 0, th), d];
  if (lip) { const t = new THREE.TorusGeometry(Math.sin(th) * 0.99, 0.045, 5, w); t.rotateX(Math.PI / 2); t.translate(0, Math.cos(th) + 0.03, 0); const k = new THREE.TorusGeometry(1.0, 0.03, 4, 14, Math.PI * 0.8); k.rotateZ(Math.PI * 0.1); k.rotateY(Math.PI / 2); parts.push(t, k); }
  return mergeGeometries(parts); }
// one armour plate of the hood
const plate = (w, h, l, z, y, pitch, cover = 0.56) => xf(dome(22, 9, cover, true), 0, y, z, pitch, 0, 0, w, h, l);
// a back-swept blade: sail fins, mitres. len along the spine, h tall, raked back by `rake`
function fin(len, h, rake = 0.9, th = 0.2) { const sh = new THREE.Shape(); sh.moveTo(len * 0.5, 0); sh.quadraticCurveTo(len * 0.1, h * 0.7, -len * rake, h); sh.quadraticCurveTo(-len * 0.55, h * 0.3, -len * 0.5, 0); sh.lineTo(len * 0.5, 0); const g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 1, curveSegments: 6 }); g.translate(0, 0, -th / 2); g.rotateY(-Math.PI / 2); return g; }
// glowing seam along the rear lip of a plate
const seam = (w, h, z, y, pitch, r = 0.07) => xf(new THREE.TorusGeometry(1, r / w, 5, 26, Math.PI), 0, y, z, pitch, 0, 0, w, h, w);

// Geometry is built ONCE per caste|variant (and once each for eye, ray-box, core, claw, probe head, figure) and shared by every machine
// after it: shading and merging 40-60k triangles on each arrival was a visible hitch mid-raid. A spawn now makes Mesh objects only.
// So: nothing may write to these per machine (a tint is a material, size is hull.scale), and nothing disposes them with a machine.
const GEO = {}, geo = (key, make) => GEO[key] || (GEO[key] = make()), cl = (v) => v.clone(), sph = (g) => { g.computeBoundingSphere(); return g; };
function bakeGeo(parts) { const out = {}; for (const k in parts) if (parts[k].length) out[k] = sph(mergeGeometries(parts[k].map((p) => shade(p, k === 'emit' ? 1 : 0.45)))); return out; } // {matName: [geometries]} -> {matName: merged}
function bake(geos) { // {matName: merged geometry} -> Group of meshes (rigid under the hull, so they cull like anything else)
  const g = new THREE.Group(); for (const k in geos) { const m = new THREE.Mesh(geos[k], k === 'emit' ? null : Mats[k]); m.userData.emit = k === 'emit'; m.castShadow = k !== 'emit'; g.add(m); } return g;
}
const mirror = (fn) => { fn(1); fn(-1); };

const newParts = () => ({ alien_hull: [], alien_joint: [], metal_dark: [], emit: [] });
// hip sockets: a ball, a pauldron lapped over it, a lit collar, and the lug the thigh ram is pinned to
function hips(P, R, y) { const out = []; for (const a of [Math.PI, 1.047, -1.047]) { /* one leg behind, two in front, either side of the weapon */ const x = Math.sin(a) * R, z = Math.cos(a) * R; out.push(new THREE.Vector3(x, y, z)); P.alien_joint.push(xf(sphere(1.15, 14, 10), x, y, z)); P.alien_hull.push(xf(dome(16, 7, 0.5), x, y + 0.25, z, 0.25, a, 0, 1.6, 1.2, 1.6)); P.metal_dark.push(xf(new THREE.CylinderGeometry(0.3, 0.3, 1.5, 7), x * 0.72, y - 0.75, z * 0.72, 0, a, Math.PI / 2)); P.emit.push(xf(new THREE.TorusGeometry(1.2, 0.06, 5, 20), x, y - 0.05, z, Math.PI / 2, 0, 0)); } return out; }

// The eye: one lens in a dark socket. The lens is its own mesh (and its own material, so it can stay lit when the hull goes dark):
// tripod.js squeezes it into a slit and lets it open. `horiz` lays the slit on its side (the collecting caste).
const eyeGeo = (r) => {
  const dark = [xf(new THREE.TorusGeometry(r * 1.28, r * 0.32, 8, 22), 0, 0, -0.05), xf(sphere(1, 16, 10), 0, 0, -0.6 * r, 0, 0, 0, r * 1.35, r * 1.35, r * 0.72)];
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.52; dark.push(xf(new THREE.ConeGeometry(r * 0.16, r * 0.7, 4), Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3, 0.22 * r, Math.PI / 2, 0, 0)); } // lash-studs round the socket
  return [sph(mergeGeometries(dark.map((g) => shade(g)))), sph(shade(xf(sphere(1, 18, 12), 0, 0, 0, 0, 0, 0, r, r, r * 0.5), 1))]; }, eyeGroup = (eyeMat, r) => { const [ga, gi] = geo('eye|' + r, () => eyeGeo(r)), e = new THREE.Group();
  const a = new THREE.Mesh(ga, Mats.alien_joint), iris = new THREE.Mesh(gi, eyeMat); a.castShadow = true; e.add(a, iris); return { eye: e, iris };
};
// add-ons that make a variant's silhouette its own (see the note at the top)
function crown(P) { for (let i = -3; i <= 3; i++) { const a = i * 0.34, sx = Math.sin(a), cx = Math.cos(a); P.alien_hull.push(tube([[sx * 3.0, 1.6 + cx * 1.5, 1.2], [sx * 4.3, 2.8 + cx * 2.6, 0.2], [sx * 5.4, 3.8 + cx * 4.0, -1.6]], (t) => 0.36 * (1 - t) + 0.035, 6, 8, 0.6)); }
  mirror((s) => P.alien_hull.push(tube([[2.2 * s, -1.2, 3.6], [2.7 * s, -2.5, 5.4], [1.7 * s, -3.2, 7.2], [0.9 * s, -3.3, 8.0]], (t) => 0.55 * (1 - t) ** 0.8 + 0.03, 6, 12, 0.45))); }
function coils(P) { P.alien_joint.push(tube([[0, 2.6, -1.2], [0, 5.0, -1.9], [0, 7.4, -2.4]], (t) => 0.3 - t * 0.14, 6, 6)); for (const [y, z, R] of [[4.5, -1.75, 1.7], [5.6, -2.05, 1.3], [6.6, -2.25, 0.9]]) P.emit.push(xf(new THREE.TorusGeometry(R, 0.11, 5, 20), 0, y, z, Math.PI / 2 - 0.12, 0, 0)); P.emit.push(xf(sphere(0.3, 8, 6), 0, 7.5, -2.42));
  mirror((s) => { for (const z of [-2.6, -0.6, 1.4]) P.emit.push(xf(sphere(0.2, 8, 6), 2.75 * s, 0.15, z)); }); }
function scythes(P) { mirror((s) => { P.alien_hull.push(tube([[3.3 * s, 1.4, 0.6], [5.4 * s, 2.9, 2.4], [5.3 * s, 1.3, 5.6], [3.9 * s, -1.4, 7.6]], (t) => 0.6 * (1 - t) ** 0.7 + 0.03, 6, 14, 0.3)); P.emit.push(tube([[3.5 * s, 1.2, 0.9], [5.3 * s, 2.6, 2.5], [5.2 * s, 1.2, 5.3]], 0.05, 4, 10)); }); for (const [z, h] of [[-3.2, 1.3], [-1.6, 1.7], [0.1, 1.4]]) P.alien_hull.push(xf(fin(1.5, h), 0, 2.4, z)); }
function mitre(P) { mirror((s) => P.alien_hull.push(xf(fin(3.4, 5.2, 0.7, 0.24), 1.0 * s, 3.2, 0.4, 0, 0, -0.3 * s)));
  const pods = []; for (let i = 0; i < 7; i++) { const a = i * 2.4, x = Math.sin(a) * 1.3, z = -1.9 + i * 0.52, y = -3.0 - (i * 37 % 10) * 0.09; P.metal_dark.push(tube([[x * 0.7, -2.1, z], [x, y + 0.4, z]], 0.09, 4, 2)); P.emit.push(xf(sphere(0.5, 10, 8), x, y, z, 0, 0, 0, 0.85, 1.15, 0.85)); pods.push(new THREE.Vector3(x, y, z)); }
  for (let i = 0; i < 8; i++) { const a = i * 2.1, x = Math.sin(a) * 1.7, z = -3.2 + i * 0.3, len = 5 + (i * 53 % 10) * 0.35; P.metal_dark.push(tube([[x, -1.6, z], [x * 1.3, -1.6 - len * 0.5, z - 0.8], [x * 1.1 + Math.sin(i) * 0.6, -1.6 - len, z - 2.2]], (t) => 0.12 * (1 - t) + 0.02, 5, 8)); } return pods; }

// PYRE, the burning caste (and, with add-ons, the Colossus, the Stormwalker and the Matriarch).
function pyreParts(variant) {
  const P = newParts();
  // the boiler: a ribbed drum slung under the cowl, with a furnace grate glowing on its underside
  P.alien_joint.push(xf(sphere(1, 20, 14), 0, -0.35, -0.3, 0, 0, 0, 2.55, 2.0, 4.0));
  for (let i = 0; i < 6; i++) { const z = -3.1 + i * 1.1, w = 2.62 - Math.abs(i - 2.5) * 0.2; P.metal_dark.push(xf(new THREE.TorusGeometry(1, 0.085, 5, 20), 0, -0.35, z, 0, 0, 0, w, 2.08, w)); }
  for (const x of [-0.95, 0, 0.95]) P.emit.push(xf(sphere(1, 10, 6), x, x ? -2.2 : -2.32, -0.5, 0, 0, 0, 0.26, 0.2, 1.25));
  for (let i = 0; i < 5; i++) P.metal_dark.push(xf(new THREE.BoxGeometry(3.1, 0.12, 0.16), 0, -2.42, -1.6 + i * 0.55));
  P.metal_dark.push(xf(new THREE.TorusGeometry(1, 0.07, 5, 20), 0, -2.4, -0.5, Math.PI / 2, 0, 0, 1.6, 1.35, 1.6));
  // the cowl: five lapped plates rising to a hood, the last a long brow that overhangs the face; cheek plates shut the face in at the sides
  const pl = [[2.3, 1.4, 2.2, -3.7, 0.35, -0.42], [3.0, 1.9, 2.4, -2.4, 0.75, -0.28], [3.5, 2.4, 2.6, -0.9, 1.1, -0.14], [3.7, 2.8, 2.7, 0.7, 1.35, 0.02], [3.3, 2.5, 3.2, 2.5, 1.25, 0.3]];
  for (const [w, h, l, z, y, p] of pl) { P.alien_hull.push(plate(w, h, l, z, y, p)); P.emit.push(seam(w * 0.99, h * 0.99, z - l * 0.42, y - 0.02, p + 0.5)); }
  mirror((s) => { P.alien_hull.push(xf(dome(16, 7, 0.52), 2.25 * s, -0.55, 3.2, 0.2, 0, -1.2 * s, 1.75, 0.95, 2.5)); P.emit.push(tube([[2.95 * s, 0.5, 2.0], [3.1 * s, -0.7, 3.4], [2.6 * s, -1.6, 4.9]], 0.05, 4, 8)); });
  P.alien_joint.push(xf(sphere(1, 14, 10), 0, -0.7, 3.5, 0, 0, 0, 2.0, 1.6, 1.0)); // the dark face the eye sits in
  P.alien_hull.push(tube([[0, 0.95, 4.6], [0, 0.85, 5.6], [0, 0.5, 6.2], [0, 0.05, 6.45]], (t) => 0.5 * (1 - t) ** 0.8 + 0.03, 6, 8, 0.55)); // the peak of the cowl, hooked down over the eye
  // sail of back-swept fins down the spine
  for (const [z, y, h, len] of [[-3.5, 1.45, 1.3, 1.5], [-2.2, 2.3, 1.9, 1.8], [-0.8, 3.15, 2.5, 2.1], [0.8, 3.8, 3.0, 2.3]]) P.alien_hull.push(xf(fin(len, h), 0, y, z));
  // swept spines off the back of the hood
  for (const [x, y, z, len, lift, out] of [[2.5, 2.1, 0.4, 6.8, 2.4, 2.0], [3.1, 0.9, 0.0, 5.4, 0.9, 3.0]]) mirror((s) => P.alien_hull.push(tube([[x * s, y, z], [(x + out * 0.35) * s, y + lift * 0.7, z - len * 0.45], [(x + out) * s, y + lift, z - len]], (t) => 0.3 * (1 - t) + 0.03, 6, 10, 0.6)));
  // exhaust stacks (it vents through these when it is hurt: tripod.js reads `vents`)
  const vents = []; mirror((s) => { P.alien_hull.push(tube([[1.15 * s, 0.9, -3.3], [1.5 * s, 2.5, -4.5], [1.75 * s, 4.4, -5.0]], (t) => 0.4 - t * 0.1, 7, 8)); P.emit.push(xf(sphere(0.24, 8, 6), 1.76 * s, 4.46, -5.02)); P.metal_dark.push(xf(new THREE.TorusGeometry(0.34, 0.07, 4, 10), 1.75 * s, 4.38, -5.0, Math.PI / 2 - 0.25, 0, 0)); vents.push(new THREE.Vector3(1.75 * s, 4.5, -5.0)); });
  // the chin-boom the ray-box hangs from, and its two rams
  P.alien_joint.push(xf(sphere(0.62, 10, 8), 0, -1.95, 3.3)); P.alien_joint.push(tube([[0, -1.95, 3.3], [0, -2.9, 4.2], [0, -3.3, 5.2]], (t) => 0.32 - t * 0.1, 6, 6));
  mirror((s) => P.metal_dark.push(tube([[0.5 * s, -1.7, 2.5], [0.42 * s, -3.0, 4.7]], 0.1, 5, 2)));
  // short feeler stubs under the boiler (the two long feelers are live chains: `roots`)
  for (let i = 0; i < 7; i++) { const a = i * 2.4, x = Math.sin(a) * 1.4, z = -2.6 + i * 0.42, len = 2.2 + (i * 37 % 10) * 0.22; P.metal_dark.push(tube([[x, -1.9, z], [x * 1.2, -1.9 - len * 0.5, z - 0.4], [x * 1.1 + Math.sin(i) * 0.4, -1.9 - len, z - 1.1]], (t) => 0.11 * (1 - t) + 0.02, 5, 6)); }
  let pods = null; if (variant === 'colossus') crown(P); else if (variant === 'stormwalker') coils(P); else if (variant === 'matriarch') pods = mitre(P);
  const hp = hips(P, 3.3, -1.5);
  return { geo: bakeGeo(P), hips: hp, vents, pods };
}
function rayBoxGeo() { const d = [], e = [];
  d.push(xf(sphere(0.6, 12, 8), 0, 0, 0)); d.push(xf(new THREE.BoxGeometry(1.0, 1.0, 1.2), 0, 0, 0.9)); d.push(xf(new THREE.CylinderGeometry(0.42, 0.34, 1.3, 10), 0, 0, 1.9, Math.PI / 2, 0, 0)); d.push(xf(new THREE.CylinderGeometry(1.05, 0.44, 0.6, 14), 0, 0, 2.7, Math.PI / 2, 0, 0));
  mirror((s) => d.push(xf(new THREE.BoxGeometry(0.08, 0.7, 1.0), 0.55 * s, 0, 0.9, 0, 0, 0.5 * s)));
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; d.push(tube([[Math.cos(a) * 0.9, Math.sin(a) * 0.9, 2.8], [Math.cos(a) * 1.0, Math.sin(a) * 1.0, 3.7], [Math.cos(a) * 0.3, Math.sin(a) * 0.3, 4.6]], (t) => 0.16 * (1 - t) + 0.03, 5, 8, 0.6)); }
  e.push(xf(sphere(1, 12, 8), 0, 0, 3.02, 0, 0, 0, 0.78, 0.78, 0.1)); e.push(xf(sphere(0.3, 10, 8), 0, 0, 3.35)); e.push(xf(new THREE.TorusGeometry(0.5, 0.05, 5, 14), 0, 0, 1.6));
  return [sph(mergeGeometries(d.map((g) => shade(g)))), sph(mergeGeometries(e.map((g) => shade(g, 1))))]; }
export function buildPyre(emitMat, eyeMat = emitMat, variant = null) {
  const D = geo('pyre|' + variant, () => pyreParts(variant)), hp = D.hips.map(cl), vents = D.vents.map(cl), pods = D.pods && D.pods.map(cl); // (the points are copied: a machine may keep and move its own)
  const hull = bake(D.geo); for (const m of hull.children) if (m.userData.emit) m.material = emitMat;
  const { eye, iris } = eyeGroup(eyeMat, 0.9); eye.position.set(0, -0.7, 4.62); hull.add(eye);
  // the ray-box: Wells's "camera-like box" with a flared mouth, three prongs to hold the ray, and a core that lights when it charges
  const emitter = new THREE.Group(); emitter.position.set(0, -3.35, 5.25); { const [ga, gb] = geo('raybox', rayBoxGeo);
    const a = new THREE.Mesh(ga, Mats.alien_joint), b = new THREE.Mesh(gb, emitMat); a.castShadow = true; emitter.add(a, b); }
  const emitTip = new THREE.Object3D(); emitTip.position.z = 3.6; emitter.add(emitTip); hull.add(emitter);
  const roots = [[1.3, -2.2, 1.7], [-1.3, -2.2, 1.7]].map((r) => new THREE.Vector3(...r));
  return { hull, eye, iris, slit: 'x', emitter, emitTip, hips: hp, hitR: 4.4, eyeR: 1.5, roots, vents, pods };
}

// a plain human figure: basket captives, and the rows in the Pens (one shared geometry: never dispose it)
export function figureGeo() { return geo('figure', () => sph(mergeGeometries([shade(xf(new THREE.CapsuleGeometry(0.24, 0.75, 3, 8), 0, 0.72, 0)), shade(xf(sphere(0.15, 8, 6), 0, 1.42, 0.06)), shade(xf(new THREE.CapsuleGeometry(0.1, 0.6, 2, 6), 0.3, 0.75, 0.1, 0.3, 0, 0.2)), shade(xf(new THREE.CapsuleGeometry(0.1, 0.6, 2, 6), -0.3, 0.75, 0.1, 0.3, 0, -0.2))]))); }
// GLEANER, the collecting caste (and, with scythes, the Reaper): broad and low, a yoke across its back with a basket hung at each end.
function gleanerParts(variant) {
  const P = newParts();
  P.alien_joint.push(xf(sphere(1, 20, 14), 0, -0.3, 0, 0, 0, 0, 3.3, 2.1, 4.9));
  for (let i = 0; i < 7; i++) { const z = -3.6 + i * 1.15, w = 3.35 - Math.abs(i - 3) * 0.2; P.metal_dark.push(xf(new THREE.TorusGeometry(1, 0.08, 5, 20), 0, -0.4, z, 0, 0, 0, w, 2.2, w)); }
  // low, broad, hunched plates and a flat skull-plate over the eye
  const pl = [[3.4, 2.2, 2.6, -3.4, 0.9, -0.32], [4.5, 2.7, 3.0, -1.2, 1.25, -0.1], [4.6, 2.3, 2.9, 1.0, 0.95, 0.16], [3.9, 1.35, 3.0, 3.3, 0.35, 0.3]];
  for (const [w, h, l, z, y, p] of pl) { P.alien_hull.push(plate(w, h, l, z, y, p, 0.54)); P.emit.push(seam(w * 0.99, h * 0.99, z - l * 0.42, y - 0.02, p + 0.5, 0.06)); }
  // twin shoulder horns (the Reaper carries scythes instead)
  if (variant === 'reaper') scythes(P); else mirror((s) => P.alien_hull.push(tube([[3.2 * s, 1.6, 0.4], [4.9 * s, 3.0, -0.6], [5.6 * s, 4.9, -2.4]], (t) => 0.42 * (1 - t) + 0.04, 6, 10, 0.6)));
  // a brow-line of small fixed lamps either side of the eye, and the furnace grate
  mirror((s) => { for (const [x, y, z, r] of [[1.5, -0.55, 5.0, 0.26], [2.3, -0.5, 4.5, 0.2], [2.95, -0.45, 3.8, 0.16]]) { P.emit.push(xf(sphere(r, 8, 6), x * s, y, z, 0, 0, 0, 1, 1, 0.6)); P.alien_joint.push(xf(new THREE.TorusGeometry(r * 1.3, r * 0.3, 5, 10), x * s, y, z - 0.05, 0, 0.45 * s, 0)); } });
  for (const x of [-1.2, 0, 1.2]) P.emit.push(xf(sphere(1, 10, 6), x, x ? -2.28 : -2.36, -1.8, 0, 0, 0, 0.26, 0.2, 1.1));
  // the yoke: one bowed beam across the back, a basket chained under each end
  P.alien_hull.push(tube([[-5.3, 1.5, -4.5], [-2.8, 2.9, -3.7], [0, 3.3, -3.3], [2.8, 2.9, -3.7], [5.3, 1.5, -4.5]], (t) => 0.3 + 0.22 * Math.sin(t * Math.PI), 7, 16, 0.75));
  mirror((s) => P.alien_hull.push(tube([[5.3 * s, 1.5, -4.5], [5.9 * s, 2.3, -4.9], [6.0 * s, 3.3, -5.6]], (t) => 0.3 * (1 - t) + 0.04, 5, 6))); // upturned yoke ends
  const cages = [];
  mirror((s) => {
    const cx = 4.7 * s, cy = -0.4, cz = -4.6, R = 1.55, top = 0.9, bot = -3.4;
    P.alien_joint.push(tube([[cx, 2.0, cz + 0.2], [cx, top + cy + 0.2, cz]], 0.2, 6, 2)); P.alien_joint.push(tube([[1.2 * s, 1.4, -2.6], [3.0 * s, 0.9, -3.6], [cx - 1.3 * s, 0.4, cz]], (t) => 0.3 - t * 0.1, 6, 8)); // hanger, and the brace back to the hull
    for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a); P.alien_hull.push(tube([[cx + c * 0.35, cy + top, cz + sn * 0.35], [cx + c * R, cy + top - 0.9, cz + sn * R], [cx + c * R * 1.05, cy + (top + bot) / 2, cz + sn * R * 1.05], [cx + c * R * 0.8, cy + bot + 0.5, cz + sn * R * 0.8], [cx + c * 0.2, cy + bot - 0.2, cz + sn * 0.2]], (t) => 0.1 + 0.05 * Math.sin(t * Math.PI), 4, 12, 0.7)); }
    for (const [y, r] of [[top - 0.95, R], [(top + bot) / 2, R * 1.06], [bot + 0.5, R * 0.82]]) P.metal_dark.push(xf(new THREE.TorusGeometry(r, 0.07, 5, 22), cx, cy + y, cz, Math.PI / 2, 0, 0));
    P.alien_joint.push(xf(sphere(0.55, 10, 8), cx, cy + top + 0.1, cz)); P.emit.push(xf(new THREE.TorusGeometry(0.5, 0.05, 5, 14), cx, cy + top - 0.25, cz, Math.PI / 2, 0, 0));
    const slots = []; for (let i = 0; i < 3; i++) { const a = i * 2.094 + (s > 0 ? 0.4 : 1.3); slots.push(new THREE.Vector3(cx + Math.cos(a) * 0.62, cy + bot + 0.35, cz + Math.sin(a) * 0.62)); } cages.push({ slots, center: new THREE.Vector3(cx, cy - 1.2, cz) });
  });
  // belly maw ring where the tentacles root
  P.alien_joint.push(xf(new THREE.TorusGeometry(1.9, 0.35, 8, 20), 0, -2.2, 1.6, Math.PI / 2, 0, 0)); P.emit.push(xf(new THREE.TorusGeometry(1.5, 0.07, 5, 20), 0, -2.45, 1.6, Math.PI / 2, 0, 0));
  // a rack of hooks under the tail
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.8; P.metal_dark.push(tube([[x, -1.7, -3.6], [x, -3.4 - (i % 2) * 0.5, -3.9], [x, -4.0 - (i % 2) * 0.5, -3.5], [x, -3.6 - (i % 2) * 0.5, -3.1]], (t) => 0.09 * (1 - t) + 0.025, 4, 8)); }
  const hp = hips(P, 3.7, -1.6);
  return { geo: bakeGeo(P), hips: hp, cages };
}
export function buildGleaner(emitMat, eyeMat = emitMat, variant = null) {
  const D = geo('gleaner|' + (variant === 'reaper' ? variant : null), () => gleanerParts(variant)), hp = D.hips.map(cl), cages = D.cages.map((c) => ({ slots: c.slots.map(cl), center: c.center.clone() }));
  const hull = bake(D.geo); for (const m of hull.children) if (m.userData.emit) m.material = emitMat;
  const { eye, iris } = eyeGroup(eyeMat, 0.85); eye.position.set(0, -0.75, 5.3); hull.add(eye);
  const emitter = new THREE.Group(); emitter.position.set(0, -2.2, 2.6); const emitTip = new THREE.Object3D(); emitter.add(emitTip); hull.add(emitter);
  const vents = [new THREE.Vector3(2.2, 2.6, -3.2), new THREE.Vector3(-2.2, 2.6, -3.2)];
  // captives: dim figures slumped in the baskets, shown as the baskets fill
  const cap = []; const fg = figureGeo();
  for (const c of cages) for (const sl of c.slots) { const m = new THREE.Mesh(fg, Mats.char_cloth_b); m.position.copy(sl); m.rotation.set(0.25 * Math.sin(sl.x * 9), sl.z * 7, 0.3 * Math.cos(sl.z * 5)); m.castShadow = true; m.visible = false; hull.add(m); cap.push(m); }
  const roots = [[1.5, -2.5, 2.9], [-1.5, -2.5, 2.9], [1.9, -2.5, 0.5], [-1.9, -2.5, 0.5]].map((r) => new THREE.Vector3(...r));
  return { hull, eye, iris, slit: 'y', emitter, emitTip, hips: hp, hitR: 5.0, eyeR: 1.4, cages, captives: cap, roots, vents, probeRoot: new THREE.Vector3(0, -2.5, 3.9) };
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
// (core, claw and probe head: [dark part, lit part], built once and shared like the hulls)
const pair = (key, make, darkMat, litMat) => { const [ga, gb] = geo(key, () => make().map(sph)), g = new THREE.Group(), m = new THREE.Mesh(ga, darkMat), e = new THREE.Mesh(gb, litMat); m.castShadow = true; g.add(m, e); return g; };
export function coreMesh(glowMat) { return pair('core', () => { const d = [xf(new THREE.TorusGeometry(1.75, 0.2, 5, 16), 0, 0.5, 0, Math.PI / 2, 0, 0)]; for (let i = 0; i < 5; i++) { const a = i * 1.2566; d.push(tube([[Math.cos(a) * 1.7, 0.6, Math.sin(a) * 1.7], [Math.cos(a) * 2.0, -0.6, Math.sin(a) * 2.0], [Math.cos(a) * 1.2, -1.9, Math.sin(a) * 1.2]], (t) => 0.17 * (1 - t) + 0.04, 5, 8, 0.6)); }
  return [mergeGeometries(d.map((x) => shade(x))), shade(sphere(1.45, 16, 12), 1)]; }, Mats.alien_joint, glowMat); }

// ---------------------------------------------------------------- the three legs, as one rig
// A leg is two stiff runs of armoured segments, thigh and shin, meeting at a real knee: a ball with a spur, and a ram pinned
// across the inside of the joint that visibly shortens and lengthens as the leg works. A second ram ties the thigh to the hull.
// Segments, knees, rams and feet are each one instanced mesh for all three legs (4 draw calls where there were 6).
let _foot = null, _knee = null, _ram = null;
function footGeo() { if (_foot) return _foot; const parts = [xf(new THREE.CylinderGeometry(0.8, 1.25, 0.9, 9), 0, 0.5, 0), xf(sphere(0.85, 10, 8), 0, 1.0, 0), xf(new THREE.TorusGeometry(0.95, 0.16, 4, 9), 0, 0.95, 0, Math.PI / 2, 0, 0)];
  // three splayed toes: one out ahead, two swept back, each with a knuckle and a claw that bites the ground
  for (const a of [0, 2.25, -2.25]) { const c = Math.sin(a), s = Math.cos(a), L = a ? 0.85 : 1.1; parts.push(tube([[c * 0.6, 0.7, s * 0.6], [c * 1.9 * L, 1.0, s * 1.9 * L], [c * 3.1 * L, 0.5, s * 3.1 * L], [c * 3.7 * L, 0.02, s * 3.7 * L]], (t) => 0.46 * (1 - t) ** 0.7 + 0.05, 6, 10, 0.72)); parts.push(xf(sphere(0.5, 8, 6), c * 1.9 * L, 1.0, s * 1.9 * L)); }
  return (_foot = mergeGeometries(parts.map((g) => shade(g, 0.5)))); }
function kneeGeo() { if (_knee) return _knee; // radius 1 = the leg segment at the knee; +Y points out of the bend
  return (_knee = mergeGeometries([sphere(1.5, 12, 9), xf(new THREE.ConeGeometry(0.8, 2.6, 6), 0, 2.1, 0), xf(new THREE.TorusGeometry(1.5, 0.24, 5, 12), 0, 0, 0, Math.PI / 2, 0, 0), xf(new THREE.TorusGeometry(1.2, 0.2, 5, 12), 0, 0.9, 0, Math.PI / 2, 0, 0)].map((g) => shade(g, 0.5)))); }
function ramGeo() { if (_ram) return _ram; return (_ram = shade(xf(new THREE.CylinderGeometry(1, 1, 1, 7), 0, 0.5, 0), 0.5)); }
const inst = (geo, mat, n, parent) => { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = true; m.frustumCulled = false; parent.add(m); return m; };
export class LegRig {
  constructor(parent, legMat, jointMat, k) { this.k = k; this.n = 16; this.seg = inst(vertebraGeo(), legMat, 48, parent); this.knee = inst(kneeGeo(), jointMat, 3, parent); this.ram = inst(ramGeo(), jointMat, 12, parent); this.feet = inst(footGeo(), legMat, 3, parent);
    this.ch = [0, 1, 2].map(() => ({ n: 16, pts: Array.from({ length: 17 }, () => new THREE.Vector3()) })); }
  // lay leg i: hip -> knee -> ankle (world points); pin is where the thigh ram is anchored on the hull
  lay(i, hip, knee, ankle, r0, r1, pin) {
    const P = this.ch[i].pts, n = 16, h = 8, k = this.k; for (let j = 0; j <= h; j++) P[j].lerpVectors(hip, knee, j / h); for (let j = h + 1; j <= n; j++) P[j].lerpVectors(knee, ankle, (j - h) / (n - h));
    for (let j = 0; j < n; j++) { _v.subVectors(P[j + 1], P[j]); const len = _v.length() || 1e-4; _q.setFromUnitVectors(UP, _v.multiplyScalar(1 / len)); const r = r0 + (r1 - r0) * (j / (n - 1)); _m.compose(P[j], _q, _s.set(r, len, r)); this.seg.setMatrixAt(i * n + j, _m); }
    // knee: its spur points out of the bend
    _v.subVectors(knee, hip).normalize(); _b.subVectors(knee, ankle).normalize(); _v.add(_b); if (_v.lengthSq() < 1e-4) _v.set(0, 1, 0); _q.setFromUnitVectors(UP, _v.normalize()); const rk = (r0 + r1) * 0.5; _m.compose(knee, _q, _s.set(rk, rk, rk)); this.knee.setMatrixAt(i, _m);
    // rams: sleeve and rod across the inside of the knee, sleeve and rod from the hull down the thigh
    this._ram(i * 4, P[4], P[12], 0.3 * k, 0.5); this._ram(i * 4 + 1, P[4], P[12], 0.17 * k, 1);
    this._ram(i * 4 + 2, pin, P[3], 0.26 * k, 0.55); this._ram(i * 4 + 3, pin, P[3], 0.15 * k, 1);
    this.seg.instanceMatrix.needsUpdate = this.knee.instanceMatrix.needsUpdate = this.ram.instanceMatrix.needsUpdate = true;
  }
  _ram(o, a, b, r, f) { _v.subVectors(b, a); const len = _v.length() || 1e-4; _q.setFromUnitVectors(UP, _v.multiplyScalar(1 / len)); _m.compose(a, _q, _s.set(r, len * f, r)); this.ram.setMatrixAt(o, _m); }
  foot(i, pos, yaw) { _q.setFromAxisAngle(UP, yaw); _m.compose(pos, _q, _s.set(this.k, this.k, this.k)); this.feet.setMatrixAt(i, _m); this.feet.instanceMatrix.needsUpdate = true; }
  dispose() { for (const m of [this.seg, this.knee, this.ram, this.feet]) { m.parent && m.parent.remove(m); m.dispose(); } }
}

// grasping claw / probe camera head for a tentacle tip (points along +Z)
export function clawMesh(emitMat) { return pair('claw', () => { const d = [xf(sphere(0.34, 10, 8), 0, 0, 0)]; for (let i = 0; i < 3; i++) { const a = i * 2.094; d.push(tube([[Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.1], [Math.cos(a) * 0.75, Math.sin(a) * 0.75, 0.8], [Math.cos(a) * 0.5, Math.sin(a) * 0.5, 1.55], [Math.cos(a) * 0.12, Math.sin(a) * 0.12, 1.9]], (t) => 0.13 * (1 - t) + 0.025, 5, 9, 0.6)); }
  return [mergeGeometries(d.map((x) => shade(x))), shade(xf(sphere(0.16, 8, 6), 0, 0, 0.3), 1)]; }, Mats.alien_joint, emitMat); }
export function probeMesh(emitMat) { return pair('probe', () => { const d = [xf(sphere(0.42, 12, 9), 0, 0, 0.1, 0, 0, 0, 1, 1, 1.5), xf(new THREE.TorusGeometry(0.33, 0.09, 6, 14), 0, 0, 0.72)]; for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; d.push(tube([[Math.cos(a) * 0.36, Math.sin(a) * 0.36, -0.3], [Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.3], [Math.cos(a) * 0.44, Math.sin(a) * 0.44, 0.95]], 0.05, 4, 6)); }
  return [mergeGeometries(d.map((x) => shade(x))), shade(xf(sphere(0.26, 10, 8), 0, 0, 0.66, 0, 0, 0, 1, 1, 0.5), 1)]; }, Mats.alien_joint, emitMat); }

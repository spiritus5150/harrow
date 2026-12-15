// Models made in code rather than loaded: living conifers, boulders, rock spires and log piles for the forest and
// mountain maps. They register with the asset cache and manifest exactly like a loaded prop, so placement, collision
// and sector batching treat them the same. One vertex-coloured material for all of them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Assets, Mats } from '../core/assets.js';

let done = false;
const rnd = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
function paint(g, fn) { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); const P = g.attributes.position, N = g.attributes.normal, c = new Float32Array(P.count * 3), col = new THREE.Color(); for (let i = 0; i < P.count; i++) { fn(col, P.getX(i), P.getY(i), P.getZ(i), N.getY(i), i); c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
function jitter(g, r, amt) { const P = g.attributes.position, seen = new Map(); for (let i = 0; i < P.count; i++) { const k = Math.round(P.getX(i) * 50) + '_' + Math.round(P.getY(i) * 50) + '_' + Math.round(P.getZ(i) * 50); let d = seen.get(k); if (!d) { d = [(r() - 0.5) * amt, (r() - 0.5) * amt * 0.5, (r() - 0.5) * amt]; seen.set(k, d); } P.setXYZ(i, P.getX(i) + d[0], P.getY(i) + d[1], P.getZ(i) + d[2]); } return g; }
function reg(name, geos, colliders, cover = 'none') {
  const g = mergeGeometries(geos.map((x) => (x.index ? x.toNonIndexed() : x))); g.computeBoundingBox(); const bb = g.boundingBox.clone(), s = bb.getSize(new THREE.Vector3());
  Assets.models['env/' + name] = { name, parts: [{ geometry: g, material: Mats.proc, matName: 'proc' }], bbox: bb, placeholder: false };
  Assets.manifest.env[name] = { tris: g.attributes.position.count / 3, size: [s.x, s.y, s.z], colliders, cover, markers: [], proc: true };
}
function conifer(name, seed, h, rad, snow) {
  const r = rnd(seed), parts = [], th = h * 0.28; const bark = new THREE.Color(0x3b2e24), leaf = new THREE.Color(snow ? 0x2f4238 : 0x2c4a2e), white = new THREE.Color(0xdfe6ea);
  const tr = new THREE.CylinderGeometry(rad * 0.07, rad * 0.11, th + h * 0.25, 7, 1); tr.translate(0, (th + h * 0.25) / 2, 0); parts.push(paint(tr, (c) => c.copy(bark).multiplyScalar(0.8 + r() * 0.4)));
  const tiers = 5; for (let i = 0; i < tiers; i++) { const t = i / (tiers - 1), y0 = th * 0.75 + t * (h - th) * 0.78, rr = rad * (1 - t * 0.72), ch = (h - th) * 0.42; const cg = jitter(new THREE.ConeGeometry(rr, ch, 9, 1, true).toNonIndexed(), r, rr * 0.22); cg.rotateY(r() * 6.28); cg.translate(0, y0 + ch / 2, 0);
    const shade = 0.7 + t * 0.45; parts.push(paint(cg, (c, x, y, z, ny) => { c.copy(leaf).multiplyScalar(shade * (0.82 + r() * 0.36)); if (snow && ny > 0.28 && r() < 0.8) c.lerp(white, 0.75); })); }
  reg(name, parts, [{ c: [0, 1.4, 0], h: [rad * 0.1, 1.4, rad * 0.1], yaw: 0 }]);
}
function rock(name, seed, sx, sy, sz, snow, tall) {
  const r = rnd(seed); const g = jitter(new THREE.IcosahedronGeometry(1, 1), r, 0.42); g.scale(sx, sy, sz); g.translate(0, sy * (tall ? 0.86 : 0.55), 0); const base = new THREE.Color(0x77736c), dark = new THREE.Color(0x4d4a46), white = new THREE.Color(0xe2e8ec), moss = new THREE.Color(0x4f5a3c);
  const pg = paint(g, (c, x, y, z, ny) => { c.copy(base).lerp(dark, r() * 0.7); if (snow && ny > 0.35) c.lerp(white, 0.85); else if (!snow && ny > 0.5 && r() < 0.5) c.lerp(moss, 0.6); });
  reg(name, [pg], [{ c: [0, sy * 0.6, 0], h: [sx * 0.72, sy * (tall ? 0.9 : 0.6), sz * 0.72], yaw: 0 }], tall || sy > 1.2 ? 'full' : 'half');
}
export function registerProc() {
  if (done) return; done = true;
  if (!Mats.proc) Mats.proc = new THREE.MeshStandardMaterial({ name: 'proc', color: 0xffffff, roughness: 0.94, metalness: 0, vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  conifer('pine_a', 11, 11, 2.5, false); conifer('pine_b', 23, 15.5, 2.9, false); conifer('pine_c', 37, 8, 2.1, false);
  conifer('pine_snow_a', 51, 10, 2.4, true); conifer('pine_snow_b', 67, 13.5, 2.6, true);
  rock('boulder_a', 5, 1.3, 1.0, 1.1, false); rock('boulder_b', 9, 2.4, 1.7, 2.0, false); rock('boulder_c', 15, 1.8, 2.4, 1.6, false);
  rock('boulder_snow_a', 5, 1.3, 1.0, 1.1, true); rock('boulder_snow_b', 9, 2.4, 1.7, 2.0, true); rock('boulder_snow_c', 15, 1.8, 2.4, 1.6, true);
  rock('rock_spire', 31, 2.6, 6.5, 2.3, false, true); rock('rock_spire_snow', 31, 2.6, 6.5, 2.3, true, true); rock('crag', 43, 7, 11, 6, true, true);
  { const r = rnd(77), parts = [], wood = new THREE.Color(0x5a4636), end = new THREE.Color(0xb39a72); const rows = [[-0.9, 0.32], [-0.3, 0.32], [0.3, 0.32], [0.9, 0.32], [-0.6, 0.86], [0, 0.86], [0.6, 0.86], [-0.3, 1.4], [0.3, 1.4]];
    for (const [z, y] of rows) { const g = new THREE.CylinderGeometry(0.29, 0.31, 4.2 + r() * 0.5, 8, 1); g.rotateZ(Math.PI / 2); g.translate((r() - 0.5) * 0.3, y, z); parts.push(paint(g, (c, x) => { if (Math.abs(x) > 2.05) c.copy(end); else c.copy(wood).multiplyScalar(0.75 + r() * 0.5); })); }
    reg('log_pile', parts, [{ c: [0, 0.85, 0], h: [2.2, 0.85, 1.25], yaw: 0 }], 'half'); }
  { const r = rnd(91), wood = new THREE.Color(0x4a3a2c), moss = new THREE.Color(0x46572f); const g = new THREE.CylinderGeometry(0.34, 0.42, 6, 8, 3); g.rotateZ(Math.PI / 2); g.translate(0, 0.36, 0); reg('fallen_log', [paint(jitter(g.toNonIndexed(), r, 0.08), (c, x, y, z, ny) => { c.copy(wood).multiplyScalar(0.8 + r() * 0.4); if (ny > 0.4 && r() < 0.6) c.lerp(moss, 0.7); })], [{ c: [0, 0.36, 0], h: [3, 0.36, 0.4], yaw: 0 }], 'low'); }
  { const r = rnd(101), parts = [], leaf = new THREE.Color(0x3a5a30); for (let i = 0; i < 4; i++) { const g = jitter(new THREE.IcosahedronGeometry(0.55 + r() * 0.3, 0), r, 0.3); g.scale(1, 0.6, 1); g.translate((r() - 0.5) * 1.3, 0.35, (r() - 0.5) * 1.3); parts.push(paint(g, (c) => c.copy(leaf).multiplyScalar(0.7 + r() * 0.6))); } reg('shrub', parts, []); }
}

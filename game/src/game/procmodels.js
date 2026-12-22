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
// extra: further parts in other materials, as { proc_glaze: [geometries], proc_glow: [...] } (fused glass, embers)
function reg(name, geos, colliders, cover = 'none', extra = null) {
  const g = mergeGeometries(geos.map((x) => (x.index ? x.toNonIndexed() : x))); g.computeBoundingBox(); const bb = g.boundingBox.clone(), s = bb.getSize(new THREE.Vector3());
  const parts = [{ geometry: g, material: Mats.proc, matName: 'proc' }]; let tris = g.attributes.position.count / 3;
  for (const k in extra || {}) { if (!extra[k].length) continue; const e = mergeGeometries(extra[k].map((x) => (x.index ? x.toNonIndexed() : x))); parts.push({ geometry: e, material: Mats[k], matName: k }); tris += e.attributes.position.count / 3; }
  Assets.models['env/' + name] = { name, parts, bbox: bb, placeholder: false };
  Assets.manifest.env[name] = { tris, size: [s.x, s.y, s.z], colliders, cover, markers: [], proc: true };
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
function procMats() {
  if (!Mats.proc) Mats.proc = new THREE.MeshStandardMaterial({ name: 'proc', color: 0xffffff, roughness: 0.94, metalness: 0, vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  if (!Mats.proc_glaze) Mats.proc_glaze = new THREE.MeshStandardMaterial({ name: 'proc_glaze', color: 0xffffff, roughness: 0.12, metalness: 0.55, vertexColors: true, flatShading: true, side: THREE.DoubleSide }); // sand and brick the heat-ray ran to glass
  if (!Mats.proc_glow) Mats.proc_glow = new THREE.MeshBasicMaterial({ name: 'proc_glow', color: 0xffffff, vertexColors: true, side: THREE.DoubleSide }); // embers, and the light inside an open cylinder
}
export function registerProc() {
  if (done) return; done = true;
  procMats();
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

// ------------------------------------------------------------------ what the invasion left behind
// Set-piece props for every map (placed by bleak.js): the fallen cylinder in its pit, charred pines, a wall the heat-ray
// went through, the things people dropped on the road out, pyres and graves, a ferry that never sailed. Same rules as
// above: one flat-shaded vertex-coloured material, registered like a loaded prop. No random numbers but the seeded ones.
let bleakDone = false;
const C = (h) => new THREE.Color(h);
function bxg(w, h, d, x, y, z, col, r, v = 0.25, ry = 0, rz = 0) { const g = new THREE.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z); const c0 = C(col); return paint(g, (c) => c.copy(c0).multiplyScalar(1 - v / 2 + r() * v)); }
function cyg(r0, r1, h, seg, x, y, z, col, r, v = 0.25, rot = null) { const g = new THREE.CylinderGeometry(r0, r1, h, seg, 1); if (rot) { if (rot[0]) g.rotateX(rot[0]); if (rot[2]) g.rotateZ(rot[2]); if (rot[1]) g.rotateY(rot[1]); } g.translate(x, y, z); const c0 = C(col); return paint(g, (c) => c.copy(c0).multiplyScalar(1 - v / 2 + r() * v)); }
function blob(rad, sx, sy, sz, x, y, z, col, r, v = 0.3, amt = 0.3) { const g = jitter(new THREE.IcosahedronGeometry(rad, 1), r, rad * amt); g.scale(sx, sy, sz); g.translate(x, y, z); const c0 = C(col); return paint(g, (c) => c.copy(c0).multiplyScalar(1 - v / 2 + r() * v)); }
export function registerBleak() {
  if (bleakDone) return; bleakDone = true; procMats();
  { // the cylinder: thirty yards of it would not fit a back garden, so ours is the nose of one, canted in the pit it dug, the lid screwed out and lying where it fell
    const r = rnd(301), P = [], G = [], L = [], tilt = 0.42, hull = 0x4b4640, crust = 0x2a2623;
    const body = new THREE.CylinderGeometry(2.5, 2.5, 13, 18, 4, true); body.rotateZ(Math.PI / 2 - tilt); body.translate(-1.2, 1.1, 0);
    P.push(paint(jitter(body.toNonIndexed(), r, 0.1), (c, x, y) => { c.set(hull).lerp(C(crust), Math.min(1, 0.25 + r() * 0.5 + (y < 1.2 ? 0.4 : 0))); if (r() < 0.08) c.lerp(C(0x7a6a55), 0.6); }));
    const ax = Math.cos(tilt), ay = Math.sin(tilt), mx = -1.2 + ax * 6.5, my = 1.1 + ay * 6.5; // the open end
    for (let k = 0; k < 4; k++) { const t = new THREE.TorusGeometry(2.5 - k * 0.14, 0.09, 5, 20); t.rotateY(Math.PI / 2); t.rotateZ(tilt); t.translate(mx - ax * k * 0.35, my - ay * k * 0.35, 0); P.push(paint(t, (c) => c.set(0x8d8474).multiplyScalar(0.7 + r() * 0.4))); } // the thread the lid turned on
    const mouth = new THREE.CircleGeometry(2.3, 16); mouth.rotateY(Math.PI / 2); mouth.rotateZ(tilt); mouth.translate(mx - ax * 1.6, my - ay * 1.6, 0); P.push(paint(mouth, (c) => c.set(0x050505)));
    const glow = new THREE.RingGeometry(0.5, 1.5, 12); glow.rotateY(Math.PI / 2); glow.rotateZ(tilt); glow.translate(mx - ax * 1.5, my - ay * 1.5, 0); L.push(paint(glow, (c, x, y, z) => c.set(0x1d6b3a).multiplyScalar(0.25 + r() * 0.35)));
    const lid = new THREE.CylinderGeometry(2.45, 2.45, 0.5, 18, 1); lid.rotateZ(0.16); lid.rotateY(0.6); lid.translate(7.8, 0.42, 3.4); P.push(paint(lid, (c, x, y, z, ny) => c.set(ny > 0.5 ? 0x6b6459 : hull).multiplyScalar(0.75 + r() * 0.4)));
    for (let k = 0; k < 13; k++) { const a = k / 13 * 6.283 + r() * 0.3, R = 9.2 + r() * 1.6; if (Math.abs(Math.sin(a)) < 0.3 && Math.cos(a) > 0) continue; P.push(blob(1.5 + r() * 0.9, 1.4, 0.55 + r() * 0.3, 1.1, Math.cos(a) * R, 0.2, Math.sin(a) * R, 0x4a3f33, r, 0.4)); } // the thrown-up rim, open on the side it ploughed in from
    for (let k = 0; k < 7; k++) { const a = r() * 6.283, R = 3.5 + r() * 4.5; G.push(blob(0.9 + r() * 0.8, 1.3, 0.12, 1, Math.cos(a) * R, 0.06, Math.sin(a) * R, 0x1c2420, r, 0.5, 0.2)); } // sand run to green glass
    reg('cyl_pit', P, [{ c: [-0.6, 1.6, 0], h: [5.2, 1.9, 2.3], yaw: 0 }, { c: [7.8, 0.45, 3.4], h: [1.8, 0.45, 1.8], yaw: 0 }], 'full', { proc_glaze: G, proc_glow: L });
  }
  for (const [name, seed, h] of [['char_tree_a', 311, 8.5], ['char_tree_b', 317, 6], ['char_tree_c', 331, 3.2]]) { // what a pine is after the ray: a black spar
    const r = rnd(seed), P = [], blk = 0x15130f; const tr = new THREE.CylinderGeometry(0.06, 0.26, h, 6, 4); tr.translate(0, h / 2, 0); P.push(paint(jitter(tr.toNonIndexed(), r, 0.1), (c, x, y) => { c.set(blk).multiplyScalar(0.7 + r() * 0.9); if (y < 0.9 && r() < 0.5) c.lerp(C(0x6e675c), 0.5); }));
    for (let k = 0, n = 3 + Math.floor(r() * 4); k < n; k++) { const y = h * (0.3 + r() * 0.6), len = 0.6 + r() * 1.6, a = r() * 6.283; P.push(cyg(0.02, 0.07, len, 4, Math.cos(a) * len * 0.42, y + len * 0.2, Math.sin(a) * len * 0.42, blk, r, 0.8, [0, -a, -1.05])); }
    reg(name, P, [{ c: [0, 1.4, 0], h: [0.24, 1.4, 0.24], yaw: 0 }]);
  }
  { // a garden wall the beam drew across: sheared on the slant, the cut edge run to glass
    const r = rnd(347), P = [], G = [], brick = 0x6a4a3c; const s = new THREE.Shape(); s.moveTo(-2.6, 0); s.lineTo(2.6, 0); s.lineTo(2.6, 0.55); s.lineTo(-2.6, 2.9); s.closePath();
    const w = new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: false, steps: 1 }); w.translate(0, 0, -0.17); P.push(paint(w, (c, x, y) => { const cut = 2.9 - (x + 2.6) * (2.35 / 5.2) - y; c.set(brick).multiplyScalar(0.7 + r() * 0.5).lerp(C(0x0d0c0b), Math.max(0, 1 - cut * 1.1)); }));
    const e = new THREE.BoxGeometry(5.72, 0.07, 0.4); e.rotateZ(-Math.atan2(2.35, 5.2)); e.translate(0, 1.76, 0); G.push(paint(e, (c) => c.set(0x24302a).multiplyScalar(0.6 + r() * 0.9)));
    for (let k = 0; k < 5; k++) G.push(blob(0.22 + r() * 0.2, 1.4, 0.25, 1, -2.2 + r() * 4.6, 0.05, 0.35 + r() * 0.5, 0x1b2420, r, 0.6, 0.2)); // drips
    reg('ray_wall', P, [{ c: [-0.6, 0.9, 0], h: [2, 0.9, 0.2], yaw: 0 }], 'half', { proc_glaze: G });
  }
  { // a costermonger's barrow, loaded for the road north and left in it
    const r = rnd(359), P = [], wood = 0x54432f;
    P.push(bxg(1.9, 0.08, 1.0, 0, 0.72, 0, wood, r), bxg(1.9, 0.3, 0.05, 0, 0.9, 0.5, wood, r), bxg(1.9, 0.3, 0.05, 0, 0.9, -0.5, wood, r), bxg(0.05, 0.3, 1.0, -0.95, 0.9, 0, wood, r));
    for (const z of [-0.62, 0.62]) { P.push(cyg(0.48, 0.48, 0.07, 12, 0.1, 0.48, z, 0x2b2622, r, 0.3, [Math.PI / 2, 0, 0])); P.push(cyg(0.03, 0.03, 1.5, 4, 1.6, 0.6, z * 0.8, wood, r, 0.2, [0, 0, 1.38])); }
    P.push(bxg(0.06, 0.5, 0.06, 1.5, 0.25, 0, wood, r), bxg(0.7, 0.4, 0.5, -0.5, 1.0, 0.1, 0x5d5346, r, 0.2, 0.2), bxg(0.5, 0.3, 0.4, 0.3, 0.95, -0.15, 0x3c3a48, r, 0.2, -0.3), blob(0.3, 1.2, 0.8, 1, 0.5, 1.0, 0.25, 0x7a6f5c, r), bxg(0.45, 0.5, 0.3, -0.15, 1.33, 0.0, 0x4a3324, r, 0.2, 0.5));
    reg('handcart', P, [{ c: [0, 0.6, 0], h: [1.0, 0.6, 0.6], yaw: 0 }], 'low');
  }
  { // a perambulator on its side
    const r = rnd(367), P = [], bl = 0x1d1f26; const tub = new THREE.CylinderGeometry(0.34, 0.3, 0.9, 8, 1, false, 0, Math.PI); tub.rotateZ(Math.PI / 2); tub.rotateX(Math.PI); tub.translate(0, 0.62, 0); P.push(paint(tub, (c) => c.set(bl).multiplyScalar(0.7 + r() * 0.7)));
    const hood = new THREE.SphereGeometry(0.36, 7, 5, 0, Math.PI, 0, Math.PI / 2); hood.rotateY(Math.PI / 2); hood.translate(-0.25, 0.64, 0); P.push(paint(hood, (c) => c.set(0x2a2d38).multiplyScalar(0.7 + r() * 0.6)));
    for (const [x, z] of [[-0.3, 0.3], [0.3, 0.3], [-0.3, -0.3], [0.3, -0.3]]) P.push(cyg(0.17, 0.17, 0.03, 8, x, 0.17, z, 0x8a8a86, r, 0.3, [Math.PI / 2, 0, 0]));
    P.push(cyg(0.015, 0.015, 0.7, 4, 0.62, 0.8, 0, 0x8a8a86, r, 0.2, [0, 0, -0.7]), blob(0.16, 1.5, 0.5, 1, 0.9, 0.06, 0.35, 0xb9ad98, r, 0.3)); // and the blanket out of it
    const g = mergeGeometries(P); g.rotateX(1.35); g.translate(0, 0.28, 0); reg('pram', [g], []);
  }
  for (const [name, seed] of [['luggage_a', 373], ['luggage_b', 379]]) { // what was carried, as far as here
    const r = rnd(seed), P = [], cols = [0x4a3324, 0x5d5346, 0x30343c, 0x6b5a3d, 0x3a2a22];
    for (let k = 0, n = 4 + Math.floor(r() * 3); k < n; k++) { const x = (r() - 0.5) * 2.2, z = (r() - 0.5) * 1.6, w = 0.45 + r() * 0.4, h = 0.16 + r() * 0.3, d = 0.3 + r() * 0.2; P.push(bxg(w, h, d, x, h / 2, z, cols[Math.floor(r() * cols.length)], r, 0.25, r() * 3)); if (r() < 0.5) P.push(bxg(w * 0.3, 0.03, 0.04, x, h + 0.02, z, 0x1a1715, r, 0.2, r() * 3)); }
    for (let k = 0; k < 3; k++) P.push(blob(0.22 + r() * 0.16, 1.5, 0.3, 1.1, (r() - 0.5) * 2.4, 0.05, (r() - 0.5) * 2, [0x7b7466, 0x5a2f2b, 0x39455a, 0xa59c88][Math.floor(r() * 4)], r, 0.3)); // coats, a shawl
    P.push(cyg(0.1, 0.1, 0.02, 8, (r() - 0.5) * 2, 0.02, (r() - 0.5) * 2, 0x8d8d86, r, 0.2), bxg(0.11, 0.05, 0.26, (r() - 0.5) * 2, 0.03, (r() - 0.5) * 2, 0x241a14, r, 0.2, r() * 3)); // a plate, one shoe
    reg(name, P, []);
  }
  { // empty clothes, laid out where somebody stood
    const r = rnd(383), P = []; for (const [col, z0] of [[0x6d6a62, 0], [0x3d4658, 1.3], [0x5b3a34, -1.2]]) { const yaw = r() * 6.283, x0 = (r() - 0.5) * 1.5, cs = Math.cos(yaw), sn = Math.sin(yaw); const put = (w, d, lx, lz, c2, ry = 0) => P.push(bxg(w, 0.035, d, x0 + lx * cs + lz * sn, 0.03 + r() * 0.02, z0 - lx * sn + lz * cs, c2, r, 0.3, yaw + ry));
      put(0.5, 0.62, 0, 0.3, col); put(0.16, 0.55, -0.34, 0.42, col, 0.5); put(0.16, 0.55, 0.34, 0.42, col, -0.5); put(0.2, 0.7, -0.13, -0.4, 0x23232a, 0.08); put(0.2, 0.7, 0.13, -0.4, 0x23232a, -0.08); put(0.11, 0.24, -0.16, -0.9, 0x16120f); put(0.11, 0.24, 0.3, -1.0, 0x16120f, 0.9); }
    reg('clothes_empty', P, []);
  }
  { // a pyre that was never finished burning
    const r = rnd(389), P = [], L = []; P.push(blob(1.7, 1.25, 0.42, 1.1, 0, 0.1, 0, 0x1b1815, r, 0.6, 0.25));
    for (let k = 0; k < 11; k++) { const a = r() * 6.283, len = 1.6 + r() * 1.6; P.push(cyg(0.07, 0.11, len, 5, Math.cos(a) * 0.5, 0.55 + r() * 0.5, Math.sin(a) * 0.5, 0x141210, r, 0.9, [0, a, 1.1 + r() * 0.5])); }
    for (let k = 0; k < 6; k++) P.push(blob(0.2 + r() * 0.12, 2.4, 0.7, 0.8, (r() - 0.5) * 2.2, 0.5 + r() * 0.35, (r() - 0.5) * 1.8, 0x24201c, r, 0.5, 0.2)); // what was laid on it: shapes, no more
    for (let k = 0; k < 9; k++) L.push(blob(0.07 + r() * 0.06, 1, 0.6, 1, (r() - 0.5) * 2.4, 0.3 + r() * 0.4, (r() - 0.5) * 2.2, 0xd2551a, r, 0.7, 0.2));
    reg('pyre', P, [{ c: [0, 0.5, 0], h: [1.5, 0.5, 1.4], yaw: 0 }], 'low', { proc_glow: L });
  }
  { // a row of graves dug in a hurry, marked with whatever was to hand
    const r = rnd(397), P = []; for (let k = 0; k < 5; k++) { const x = (k - 2) * 1.5 + (r() - 0.5) * 0.2; P.push(blob(0.55, 0.85, 0.36, 1.9, x, 0.04, 0, 0x4f4234, r, 0.35, 0.22));
      if (k === 3) { P.push(bxg(0.3, 0.42, 0.03, x, 0.5, -1.25, 0x6e675c, r, 0.2)); continue; } P.push(bxg(0.06, 0.95, 0.05, x, 0.48, -1.25, 0x5d4a35, r, 0.3, 0, (r() - 0.5) * 0.25)); if (k !== 1) P.push(bxg(0.5, 0.06, 0.04, x, 0.72, -1.25, 0x5d4a35, r, 0.3, 0, (r() - 0.5) * 0.2)); }
    P.push(bxg(0.05, 1.2, 0.05, 4.2, 0.55, 0.5, 0x5d4a35, r, 0.2, 0, 0.35), bxg(0.24, 0.3, 0.03, 4.02, 0.12, 0.5, 0x6f7276, r, 0.2, 0, 0.35), blob(0.6, 1.4, 0.5, 1.1, 4.4, 0.1, -0.9, 0x4f4234, r, 0.35)); // the spade, and the earth left over for the next
    reg('grave_row', P, []);
  }
  { // the excursion steamer: boarded past her marks, never cast off, down by the stern against the quay
    const r = rnd(401), P = [], hullC = 0x23262b, rust = 0x5a3524; const s = new THREE.Shape(); s.moveTo(-19, -4); s.lineTo(13, -4); s.quadraticCurveTo(20, -3, 23, 0); s.quadraticCurveTo(20, 3, 13, 4); s.lineTo(-19, 4); s.quadraticCurveTo(-21, 0, -19, -4);
    const h = new THREE.ExtrudeGeometry(s, { depth: 6.5, bevelEnabled: false, steps: 2, curveSegments: 5 }); h.rotateX(-Math.PI / 2); h.translate(0, -2.2, 0); P.push(paint(h, (c, x, y) => { c.set(hullC).multiplyScalar(0.7 + r() * 0.5); if (y < 0.6 || r() < 0.12) c.lerp(C(rust), 0.35 + r() * 0.5); if (y > 3.6) c.lerp(C(0x8d8a80), 0.5); }));
    P.push(bxg(20, 2.5, 5.6, -3, 5.6, 0, 0x9a968a, r, 0.3), bxg(8, 2.2, 4.4, -1, 7.9, 0, 0x8a867a, r, 0.3), bxg(3, 1.2, 3.4, 5, 7.5, 0, 0x70695c, r, 0.3));
    for (const x of [-4.5, 0.5]) { P.push(cyg(0.85, 0.95, 5, 10, x, 11.4, 0, 0x3a2a22, r, 0.3)); P.push(cyg(0.9, 0.9, 0.8, 10, x, 13.4, 0, 0x0f0f10, r, 0.3)); }
    for (let x = -17; x < 12; x += 2.4) P.push(bxg(0.07, 1.0, 0.07, x, 4.8, 3.85, 0x777469, r, 0.2), bxg(0.07, 1.0, 0.07, x, 4.8, -3.85, 0x777469, r, 0.2));
    P.push(bxg(30, 0.06, 0.06, -3, 5.3, 3.85, 0x777469, r, 0.2), bxg(30, 0.06, 0.06, -3, 5.3, -3.85, 0x777469, r, 0.2), cyg(0.09, 0.13, 9, 5, 14, 8.8, 0, 0x4a3f33, r, 0.3), cyg(0.09, 0.13, 8, 5, -15, 8.2, 0, 0x4a3f33, r, 0.3));
    const g = mergeGeometries(P); g.rotateZ(-0.07); g.rotateX(0.2); g.translate(0, -0.9, 0); reg('ferry_wreck', [g], []);
  }
}

// ------------------------------------------------------------------ upper storeys
// house_a is modelled with a whole second storey (floor, walls, windows, a doorway in the partition), but its staircase
// ran into an unbroken ceiling and its manifest sealed everything above 3 m as one solid block. What follows gives it
// the storey for real: a stairwell cut through the slab, the flight shortened so it ends on a landing at floor level,
// a banister and a guard rail, and colliders for the upper walls with their window openings. No random numbers.
const bx = (x0, x1, y0, y1, z0, z1, o) => ({ c: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h: [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], yaw: 0, ...o });
const HA = { x0: -0.05, x1: 1, z0: -2.85, z1: 0.6, zs: -0.3, top: 3.2, bot: 0.05 }; // the flight: bottom tread edge at z1, landing from z0 back to the wall
const haY = (z) => HA.bot + (HA.top - HA.bot) * (HA.z1 - z) / (HA.z1 - HA.z0);
const STOREYS = {
  house_a: {
    drop: (b) => (b.c[1] === 4.5 && b.h[0] === 5 && b.h[2] === 4) || (b.c[0] === 0.435 && b.h[0] === 0.485), // the solid upper block and the three solid stair blocks
    // walkable surfaces above the ground, in model space: a slab (with holes) or a ramp running along z from ya (at z0) to yb (at z1)
    floors: [{ y: HA.top, r: [-4.75, 4.75, -3.75, 3.75], holes: [[HA.x0, HA.x1, HA.z0, HA.zs]] }, { r: [HA.x0, HA.x1, HA.z0, HA.z1], ya: HA.top, yb: HA.bot }],
    well: [HA.x0, HA.x1, HA.z0, HA.zs], slab: [2.95, 3.25],
    // how people on foot (rivals.js) get between the storeys, in model space. The walk grid is flat, so the flight is an
    // explicit link: a ground point in front of the first tread (the first of `foot` that is free), the bottom of the
    // ramp, and a chain of upstairs points: landing, beside the landing, round the guard rail, the partition doorway,
    // the far room. `walls` are the upstairs obstacles grown by a body's radius; `area` is where a body can stand.
    nav: {
      top: HA.top, foot: [[0.5, 1.3], [0.5, 1.6], [0.3, 1.5], [0.7, 1.5], [0.5, 2.1], [0, 1.7]], base: [0.5, 0.7],
      ramp: [HA.x0 - 0.05, HA.x1 + 0.05, HA.z0 - 0.05, HA.z1 + 0.04], well: HA.zs,
      chain: [[0.5, -3.3], [-1.1, -3.3], [-0.7, 0.5], [0.3, 1.5], [1.9, 1.5]],
      walls: [[HA.x0 - 0.4, HA.x1 + 0.4, HA.z0, HA.zs + 0.46], [0.6, 1.52, -3.75, 1.35], [0.6, 1.52, 1.65, 3.75]],
      area: [-4.2, 4.2, -3.2, 3.2], rooms: [[-3, -2.2], [-3.2, 1.2], [-2.2, 2.7], [3, -2.2], [3.2, 1.4], [2.6, 2.7]],
    },
    // the flight as built: 16 treads from z 0.6 back to -3.72, topping out under the ceiling at 3.0. Pulled in and stretched so the last riser meets the landing.
    stair: { mats: ['plaster', 'wood_planks'], box: [-0.06, 0.93, 0.04, 3.01, -3.73, 0.88], map: (v) => { if (v[2] < 0.6) v[2] = 0.6 + (v[2] - 0.6) * (0.6 - HA.z0) / 4.32; v[1] = HA.bot + (v[1] - HA.bot) * (HA.top - HA.bot) / 2.95; } },
    cols: [
      // the flight for whoever cannot climb it (rivals, the walk grid): same footprint as before, stepped. Climbers pass through these and stand on the ramp instead.
      bx(-0.05, 0.92, 0, 0.55, 0.2, 0.87, { pass: 1 }), bx(-0.05, 0.92, 0, 0.8, -0.6, 0.2, { pass: 1 }), bx(-0.05, 0.92, 0, 1.5, -1.4, -0.6, { pass: 1 }), bx(-0.05, 0.92, 0, 2.2, -2.1, -1.4, { pass: 1 }), bx(-0.05, 0.92, 0, 2.9, -2.85, -2.1, { pass: 1 }),
      bx(-0.05, 0.92, 0, 3, -3.75, -2.85), // the closed cupboard under the landing
      // banister down the open side of the flight (kept out of the walk grid: it stands inside the footprint above)
      bx(-0.05, 0.01, 0, 1.75, -0.25, 0.6, { f: 2 }), bx(-0.05, 0.01, 0, 2.55, -1.1, -0.25, { f: 2 }), bx(-0.05, 0.01, 0, 3.35, -1.95, -1.1, { f: 2 }), bx(-0.05, 0.01, 0, 4.2, -2.85, -1.95, { f: 2 }),
      // guard rail round the stairwell upstairs
      bx(-0.05, 0.01, 3.2, 4.2, -2.85, HA.zs), bx(-0.05, 1, 3.2, 4.2, HA.zs, HA.zs + 0.06),
      // the upper floor itself, round the stairwell, and a lid under the rafters
      bx(-5, -0.05, 3, 3.2, -4, 4, { pass: 1 }), bx(1, 5, 3, 3.2, -4, 4, { pass: 1 }), bx(-0.05, 1, 3, 3.2, -4, -2.85, { pass: 1 }), bx(-0.05, 1, 3, 3.2, HA.zs, 4, { pass: 1 }), bx(-5, 5, 6, 6.15, -4, 4, { pass: 1 }),
      // upper walls: sill band, lintel band and the piers between the windows
      bx(-5, 5, 3.2, 4.1, 3.75, 4), bx(-5, 5, 5.4, 6, 3.75, 4), bx(-5, -3.65, 4.1, 5.4, 3.75, 4), bx(-2.35, -0.65, 4.1, 5.4, 3.75, 4), bx(0.65, 2.35, 4.1, 5.4, 3.75, 4), bx(3.65, 5, 4.1, 5.4, 3.75, 4),
      bx(-5, 5, 3.2, 4.1, -4, -3.75), bx(-5, 5, 5.4, 6, -4, -3.75), bx(-5, -3.65, 4.1, 5.4, -4, -3.75), bx(-2.35, 1.85, 4.1, 5.4, -4, -3.75), bx(3.15, 5, 4.1, 5.4, -4, -3.75),
      bx(-5, -4.75, 3.2, 4.1, -3.75, 3.75), bx(-5, -4.75, 5.4, 6, -3.75, 3.75), bx(-5, -4.75, 4.1, 5.4, -3.75, -2.9), bx(-5, -4.75, 4.1, 5.4, -1.7, 1.7), bx(-5, -4.75, 4.1, 5.4, 2.9, 3.75),
      bx(4.75, 5, 3.2, 4.1, -3.75, 3.75), bx(4.75, 5, 5.4, 6, -3.75, 3.75), bx(4.75, 5, 4.1, 5.4, -3.75, -2.4), bx(4.75, 5, 4.1, 5.4, -1.2, 1), bx(4.75, 5, 4.1, 5.4, 2.2, 3.75),
      // upper partition with its doorway (z 1..2)
      bx(1, 1.12, 3.2, 5.9, -3.75, 1), bx(1, 1.12, 3.2, 5.9, 2, 3.75), bx(1, 1.12, 5.3, 5.9, 1, 2),
    ],
    // extra geometry, by material: [x0, x1, y0, y1, z0, z1] boxes, and rails as [ax, ay, az, bx, by, bz, thickness]
    add: {
      plaster: { boxes: [[-0.05, -0.01, 0.05, 3, -3.75, -2.85]] },
      wood_dark: {
        boxes: [[-0.08, -0.04, 2.98, 3.22, -2.85, HA.zs], [-0.08, 1, 2.98, 3.22, HA.zs, HA.zs + 0.04], // trim round the cut slab
          ...[0.55, -0.3, -1.15].map((z) => [-0.05, 0.01, haY(z), haY(z) + 0.92, z - 0.03, z + 0.03]), [-0.05, 0.01, haY(-2), 4.12, -2.03, -1.97], [-0.05, 0.01, 3, 4.12, -2.85, -2.79], // banister posts
          [-0.05, 0.01, 3, 4.12, -1.18, -1.12], [-0.05, 0.01, 3, 4.12, HA.zs, HA.zs + 0.06], [0.94, 1, 3, 4.12, HA.zs, HA.zs + 0.06]], // guard posts
        rails: [[-0.02, haY(0.6) + 0.9, 0.6, -0.02, haY(-2.85) + 0.9, -2.85, 0.07], [-0.02, 4.1, -2.85, -0.02, 4.1, HA.zs + 0.03, 0.07], [-0.02, 4.1, HA.zs + 0.03, 1, 4.1, HA.zs + 0.03, 0.07], [-0.02, 3.65, HA.zs + 0.03, 1, 3.65, HA.zs + 0.03, 0.05], [-0.02, 3.65, -1.15, -0.02, 3.65, HA.zs + 0.03, 0.05]],
      },
    },
  },
};
// Colliders and walkable surfaces: patched into the manifest once, before anything is placed.
export function registerStoreys() {
  for (const k in STOREYS) { const m = Assets.manifest.env[k], S = STOREYS[k]; if (!m || m.floors || !m.colliders) continue; m.colliders = m.colliders.filter((b) => !S.drop(b)).concat(S.cols); m.floors = S.floors; m.stair = S.nav; }
}
// Geometry: patched once per loaded model. A vertex here is [x, y, z, nx, ny, nz, u, v, r, g, b].
const cut = (P, ax, lim, less) => { const out = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], ia = less ? a[ax] <= lim : a[ax] >= lim, ib = less ? b[ax] <= lim : b[ax] >= lim; if (ia) out.push(a); if (ia !== ib) { const t = (lim - a[ax]) / (b[ax] - a[ax]); out.push(a.map((v, j) => v + (b[j] - v) * t)); } } return out; };
function pushGeo(out, g, shade) { const s = g.index ? g.toNonIndexed() : g, P = s.attributes.position, N = s.attributes.normal, U = s.attributes.uv; for (let i = 0; i < P.count; i++) out.push([P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i), U.getX(i), U.getY(i), shade, shade, shade]); g.dispose(); if (s !== g) s.dispose(); }
export function storeyMesh(model) {
  const S = model && STOREYS[model.name]; if (!S || model.storeyed || model.placeholder) return; model.storeyed = true;
  const [wx0, wx1, wz0, wz1] = S.well, B = S.stair.box;
  for (const part of model.parts) {
    const g0 = part.geometry, src = g0.index ? g0.toNonIndexed() : g0, A = src.attributes, n = A.position.count, out = [], st = S.stair.mats.includes(part.matName);
    const get = (i) => [A.position.getX(i), A.position.getY(i), A.position.getZ(i), A.normal ? A.normal.getX(i) : 0, A.normal ? A.normal.getY(i) : 1, A.normal ? A.normal.getZ(i) : 0, A.uv ? A.uv.getX(i) : 0, A.uv ? A.uv.getY(i) : 0, A.color ? A.color.getX(i) : 1, A.color ? A.color.getY(i) : 1, A.color ? A.color.getZ(i) : 1];
    for (let t = 0; t + 2 < n; t += 3) {
      const tri = [get(t), get(t + 1), get(t + 2)];
      if (st && tri.every((v) => v[0] > B[0] && v[0] < B[1] && v[1] > B[2] && v[1] < B[3] && v[2] > B[4] && v[2] < B[5])) { for (const v of tri) S.stair.map(v); out.push(...tri); continue; }
      const flat = tri.every((v) => v[1] > S.slab[0] && v[1] < S.slab[1]) && Math.abs(tri[0][1] - tri[1][1]) < 0.01 && Math.abs(tri[0][1] - tri[2][1]) < 0.01;
      if (!flat || Math.max(tri[0][0], tri[1][0], tri[2][0]) <= wx0 || Math.min(tri[0][0], tri[1][0], tri[2][0]) >= wx1 || Math.max(tri[0][2], tri[1][2], tri[2][2]) <= wz0 || Math.min(tri[0][2], tri[1][2], tri[2][2]) >= wz1) { out.push(...tri); continue; }
      // a piece of floor or ceiling over the stairwell: keep what lies outside the opening
      let rest = tri; const keep = [];
      keep.push(cut(rest, 0, wx0, true)); rest = cut(rest, 0, wx0, false); keep.push(cut(rest, 0, wx1, false)); rest = cut(rest, 0, wx1, true);
      keep.push(cut(rest, 2, wz0, true)); rest = cut(rest, 2, wz0, false); keep.push(cut(rest, 2, wz1, false));
      for (const P of keep) for (let i = 1; i + 1 < P.length; i++) { const a = P[0], b = P[i], c = P[i + 1]; if (Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) > 1e-6) out.push(a, b, c); }
    }
    const add = S.add[part.matName];
    if (add) {
      for (const b of add.boxes || []) { const g = new THREE.BoxGeometry(b[1] - b[0], b[3] - b[2], b[5] - b[4]); g.translate((b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2); pushGeo(out, g, 0.85); }
      for (const r of add.rails || []) { const dx = r[3] - r[0], dy = r[4] - r[1], dz = r[5] - r[2], L = Math.hypot(dx, dy, dz), g = new THREE.BoxGeometry(r[6], r[6], L); g.lookAt(new THREE.Vector3(dx, dy, dz)); g.translate((r[0] + r[3]) / 2, (r[1] + r[4]) / 2, (r[2] + r[5]) / 2); pushGeo(out, g, 0.85); }
    }
    const m = out.length, pos = new Float32Array(m * 3), nor = new Float32Array(m * 3), uv = new Float32Array(m * 2), col = new Float32Array(m * 3);
    for (let i = 0; i < m; i++) { const v = out[i]; pos[i * 3] = v[0]; pos[i * 3 + 1] = v[1]; pos[i * 3 + 2] = v[2]; nor[i * 3] = v[3]; nor[i * 3 + 1] = v[4]; nor[i * 3 + 2] = v[5]; uv[i * 2] = v[6]; uv[i * 2 + 1] = v[7]; col[i * 3] = v[8]; col[i * 3 + 1] = v[9]; col[i * 3 + 2] = v[10]; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeBoundingBox(); part.geometry = g; if (src !== g0) src.dispose(); g0.dispose();
  }
}

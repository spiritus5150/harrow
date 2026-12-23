// c08 — what is in them: grey, the size of a bear, with too much of it. One merged mesh hung on the `rider` prop in place of its
// bale, on every device (c08.rider, c08_fx.js). It is never seen closer than fifteen metres, through a crack.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function rng(s) { return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
function paint(g, f) { const p = g.attributes.position, c = new Float32Array(p.count * 3), v = new THREE.Vector3(), C = new THREE.Color(); for (let i = 0; i < p.count; i++) { f(v.fromBufferAttribute(p, i), C); c[i * 3] = C.r; c[i * 3 + 1] = C.g; c[i * 3 + 2] = C.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g; }
// a sack of flesh: folds round it, sagging, flat where it rests (it has no bones to hold it off the sand)
function blob(r, x, y, z, sx, sy, sz, hex, n) {
  const g = new THREE.SphereGeometry(1, n, Math.round(n * 0.7)), p = g.attributes.position, H = new THREE.Color(hex), w = Math.min(sx, sy, sz) > 0.2 ? 1 : 0;
  for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), f = 1 + w * (0.07 * Math.sin(Y * 11 + X * 3 + r) + 0.05 * Math.sin(X * 6 + r * 7) * Math.cos(Z * 5 + r * 3)); p.setXYZ(i, x + X * sx * f * (1 - 0.22 * w * Y), Math.max(0.02, y + Y * sy * f), z + Z * sz * f * (1 - 0.22 * w * Y)); }
  g.computeVertexNormals(); return paint(g, (v, C) => { const k = 0.55 + 0.45 * Math.min(1, v.y / (y + sy)) + 0.12 * w * Math.sin(v.y * 16 + v.x * 3); C.copy(H).multiplyScalar(k); });
}
export function dressRider(D) {
  const E = D.p.by.rider, o = E && E.o; if (!o || o.dressed) return; o.dressed = true; const r = rng(4021), G = [];
  G.push(blob(1, 0, 0.66, 0, 1.15, 0.8, 0.95, 0x63605c, 36), blob(2, 0.78, 0.4, 0.2, 0.7, 0.52, 0.66, 0x585552, 24), blob(3, -0.82, 0.34, -0.12, 0.78, 0.44, 0.72, 0x55524e, 24), blob(4, -0.15, 0.3, 0.72, 0.85, 0.36, 0.5, 0x4c4a47, 24));
  // the arms of it: two bunches, let fall anyhow
  for (let k = 0; k < 16; k++) { const s = k % 2 ? 1 : -1, a = (k / 16) * 1.9 - 0.95 + (r() - 0.5) * 0.3, L = 0.7 + r() * 0.9, w = 0.5 + r() * 0.5, pts = []; for (let q = 0; q <= 6; q++) { const u = q / 6, d = 0.75 + u * L, b = a + Math.sin(u * 5 + k * 1.7) * w * u * 0.6; pts.push(new THREE.Vector3(Math.sin(b) * d + s * 0.35, Math.max(0.05, 0.5 * (1 - u * 2.2)), Math.cos(b) * d)); }
    G.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.055 + r() * 0.02, 6), (v, C) => C.setRGB(0.12, 0.115, 0.11).multiplyScalar(0.7 + v.y))); }
  // its eyes: the only wet thing about it. (Set askew: level and wide apart they made a face of it.)
  for (const s of [-1, 1]) G.push(blob(9, 0.15 + s * 0.27, 0.8 + s * 0.06, 0.8, 0.12, 0.13, 0.09, 0x08080a, 10));
  const geo = mergeGeometries(G); for (const g of G) g.dispose();
  const m = new THREE.Mesh(o.mine(geo), o.mine(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0 }))); m.castShadow = true; // (`mine`: the prop disposes of them with itself)
  m.name = 'c08_rider'; const k = 1 / (E.sc || 1); for (const c of o.group.children) c.visible = false; m.scale.setScalar(k); o.group.add(m);
  // it moves a little. Not much.
  const up = o.update ? o.update.bind(o) : null;
  o.update = (dt, t) => { if (up) up(dt, t); const b = Math.sin(t * 1.5) * 0.5 + Math.sin(t * 0.67) * 0.5; m.scale.set(k * (1 + 0.022 * b), k * (1 - 0.05 * b), k * (1 + 0.03 * b)); m.rotation.y = 0.05 * Math.sin(t * 0.5); };
}

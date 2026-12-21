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

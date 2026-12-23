// c05's own dressing: what Garrick's people have done to the fallen machine. Two ladders against the hull, a tarpaulin on poles
// over the open hood with a lamp hung under it, and the ammunition box Garrick makes his speeches from. Host side (it is a
// `call`): a guest sees the machine, the fires and the people without them. It hangs on the director's prop list, so it goes
// with the raid. Two draw calls.
import * as THREE from 'three';

const WOOD = 0x6b5a40, OLIVE = 0x474a34, LAMP = 0xffdf9e;
export const BOX = [121.5, -97]; // the box he stands on

export const dressing = () => ({ a: 'call', fn: (D, R) => { if (!D.p || D.c05dress) return; const g = new THREE.Group(), y = (x, z) => R.world.floorAt(x, z, 0.5), own = [], bars = [], v = (p) => new THREE.Vector3(...p);
  // a bar from a to b, w thick, h deep
  const bar = (a, b, w, h, c) => { const A = v(a), B = v(b), d = B.clone().sub(A), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); bars.push([new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new THREE.Vector3(w, d.length(), h)), c]); };
  // a ladder: foot and head on the ground plan, s = the half-width as a vector on it
  const ladder = (f, t, s) => { for (const k of [-1, 1]) bar([f[0] + s[0] * k, f[1], f[2] + s[1] * k], [t[0] + s[0] * k, t[1], t[2] + s[1] * k], 0.07, 0.07, WOOD); const n = Math.round(Math.hypot(t[0] - f[0], t[1] - f[1], t[2] - f[2]) / 0.34); for (let i = 1; i < n; i++) { const u = i / n, x = f[0] + (t[0] - f[0]) * u, h = f[1] + (t[1] - f[1]) * u, z = f[2] + (t[2] - f[2]) * u; bar([x - s[0], h, z - s[1]], [x + s[0], h, z + s[1]], 0.045, 0.045, WOOD); } };
  ladder([142.4, 0, -99.4], [145.6, 4.9, -99], [0.02, 0.24]); ladder([152.6, 0, -106.4], [151.2, 4.6, -102.2], [0.24, 0.05]);
  // the awning's poles and its ridge, the lamp under it
  for (const x of [146.4, 151.4]) bar([x, 0, -106.2], [x, 4.1, -106.2], 0.09, 0.09, WOOD); bar([146.2, 4.1, -106.2], [151.6, 4.1, -106.2], 0.08, 0.08, WOOD);
  bar([148.4, 2.6, -103.9], [148.4, 4, -103.9], 0.015, 0.015, 0x15140f); bar([148.4, 2.32, -103.9], [148.4, 2.6, -103.9], 0.15, 0.15, LAMP);
  const by = y(BOX[0], BOX[1]); bar([BOX[0] - 0.42, by + 0.18, BOX[1]], [BOX[0] + 0.42, by + 0.18, BOX[1]], 0.36, 0.5, OLIVE); bar([BOX[0] - 0.44, by + 0.33, BOX[1]], [BOX[0] + 0.44, by + 0.33, BOX[1]], 0.05, 0.54, 0x5a5d44);
  const bg = new THREE.BoxGeometry(1, 1, 1), bm = new THREE.MeshLambertMaterial(), im = new THREE.InstancedMesh(bg, bm, bars.length), C = new THREE.Color(); bars.forEach(([m, c], i) => { im.setMatrixAt(i, m); im.setColorAt(i, c === LAMP ? C.set(LAMP).multiplyScalar(1.5) : C.set(c)); }); im.castShadow = true; im.frustumCulled = false; g.add(im); own.push(bg, bm, im);
  // the tarpaulin: from the top of the hood down to the ridge, sagging between, a torn hem
  const tg = new THREE.PlaneGeometry(5.8, 1, 12, 7), P = tg.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), u = 0.5 - P.getY(i), sag = Math.sin(u * Math.PI) * 0.35 * (1 - 0.3 * Math.cos(x * 1.9)), hem = u > 0.99 ? 0.2 + Math.abs(Math.sin(x * 4.3)) * 0.25 : 0; P.setXYZ(i, 148.9 + x, 4.9 - 0.75 * u - sag - hem, -101.6 - 4.65 * u - hem * 0.2); } tg.computeVertexNormals();
  const tm = new THREE.MeshLambertMaterial({ color: 0x5c5f48, side: THREE.DoubleSide }), tarp = new THREE.Mesh(tg, tm); tarp.castShadow = true; g.add(tarp); own.push(tg, tm);
  const o = { group: g, colliders: [], emitters: [], lights: [{ p: new THREE.Vector3(148.4, 2.2, -104), color: LAMP, level: 0.8 }], update() {}, worldOf: (e, out) => out.copy(e.p), dispose() { if (g.parent) g.parent.remove(g); for (const d of own) d.dispose(); own.length = 0; } };
  R.gfx.scene.add(g); D.p.attach('dressing', o); D.c05dress = o;
  // he stands on his box while he is at it, and on the ground when he walks away
  D.bg.push({ age: 0, max: 1e6, done() { const n = D.actors.garrick && D.actors.garrick.npc; if (!n || n.dead) return true; const on = !n.path && Math.hypot(n.pos.x - BOX[0], n.pos.z - BOX[1]) < 0.45; if (on) { n.air = true; n.pos.y = by + 0.36; } else if (n.air) n.air = false; return false; } });
} });

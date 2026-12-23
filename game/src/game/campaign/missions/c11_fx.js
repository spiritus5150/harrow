// c11's own dressing for Garrick's machine, on EVERY device: the tarpaulin over the hood, the men's ladders against it, and
// the sacking flag on a pole. One private action, `c11.rig { flag, tarp, ladders, drop, down }`: kept, so a late guest has it
// too (a drop that is already old is simply done). Everything hangs in the director's own list, which throws it away.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LEAF } from '../../director/index.js';

const ID = 'garrick_m', LEN = 10.5, LAD = [[0.5, 5.6], [2.3, 6.2], [3.7, 5.8], [5.5, 6.1]]; // ladders: bearing round the hull, how far out the feet stand
const hash = (i) => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
const cloth = (color, rough) => new THREE.MeshStandardMaterial({ color, roughness: rough ?? 0.95, metalness: 0, side: THREE.DoubleSide });
const own = (m, shadow) => { m.userData.own = true; m.castShadow = !!shadow; m.receiveShadow = true; m.frustumCulled = false; return m; };

function ladderGeo() { const L = [], b = (w, h, d, x, y) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, 0); L.push(g); }; b(0.09, LEN, 0.12, -0.28, LEN / 2); b(0.09, LEN, 0.12, 0.28, LEN / 2); for (let i = 1; i < 26; i++) b(0.56, 0.06, 0.06, 0, i * LEN / 26); const g = mergeGeometries(L); for (const q of L) q.dispose(); return g; }
// a sheet thrown over the hood: a cap with folds in it, a ragged hem, and one corner that has already slipped
function tarpGeo() {
  const g = new THREE.SphereGeometry(1, 60, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), P = g.attributes.position; // (over the crown it lies on the plates; below them it hangs in pleats, and the hem is anywhere)
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(x, z), low = Math.max(0, 0.8 - y) / 0.8, f = 1 + low * low * (0.1 * Math.sin(a * 11) + 0.06 * Math.sin(a * 23 + 1.3) + 0.05 * Math.sin(a * 5)), sag = 0.35 * Math.sin(a * 3 + y * 5) * (1 - low), hem = low * low * low * (2.2 + 1.5 * Math.sin(a * 2 + 2) + 0.7 * Math.sin(a * 7)); P.setXYZ(i, x * f * 6.7, Math.pow(y, 0.85) * 6.6 + sag - hem + 0.7, z * f * 7); }
  g.computeVertexNormals(); return g;
}

function rig(D) {
  const S = D.c11rig = { t: 0, tarp: null, flag: null, lad: null, fall: -1, down: -1, last: new THREE.Vector3(), M: new THREE.Matrix4() };
  S.root = new THREE.Group(); S.root.name = 'dir-fx'; D.ev._add(S.root);
  D.bg.push({ age: 0, max: 1e9, done(dt) { if (D.dead) return true; frame(D, S, dt || 0); return false; } });
  return S;
}
function addFlag(S) { // the pole goes in the root and rides on the hull; the sacking waves from it
  const G = S.flag = new THREE.Group(); G.matrixAutoUpdate = false; const wood = cloth(0x4a3a28), pole = own(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 9, 6), wood), true); pole.position.set(0, 9.5, -2.2);
  const g = new THREE.PlaneGeometry(5.2, 3.2, 12, 4); g.translate(2.6, 0, 0); S.fp = Float32Array.from(g.attributes.position.array); const f = S.cloth = own(new THREE.Mesh(g, cloth(0xb09a6c)), true); f.material.emissive.setHex(0x3a3220); f.position.set(0.08, 12.2, -2.2); f.rotation.y = Math.PI * 0.62; G.add(pole, f); S.root.add(G);
}
function addTarp(S) { S.tarp = own(new THREE.Mesh(tarpGeo(), cloth(0x2f3428, 0.75)), true); S.tarp.matrixAutoUpdate = false; S.root.add(S.tarp); }
function addLadders(S) { S.lad = own(new THREE.InstancedMesh(ladderGeo(), cloth(0x8a7146), LAD.length), true); S.root.add(S.lad); }

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _d = new THREE.Vector3();
function frame(D, S, dt) {
  const T = D.tripod(ID); if (!T || !T.hull) { S.root.visible = false; return; } S.root.visible = true; S.t += dt; const H = T.hull.matrixWorld, R = D.raid;
  if (S.flag && S.down < 0) { S.flag.matrix.copy(H); S.flag.matrixWorldNeedsUpdate = true; }
  else if (S.flag) { // shot away: over the back of it and down, turning
    S.down += dt; const u = Math.min(1, S.down / 1.9), y = u * u * 21; _m.makeRotationFromEuler(_e.set(-u * 2.6, u * 1.1, u * 0.7)); S.flag.matrix.copy(S.M).multiply(_m); S.flag.matrix.elements[13] = Math.max(0.4, S.M.elements[13] - y + (1 - u) * 0); S.flag.matrixWorldNeedsUpdate = true; if (u >= 1 && !S.lay) { S.lay = true; S.flag.visible = false; } }
  if (S.flag && S.flag.visible && (S.t * 30 | 0) !== S.tk) { S.tk = S.t * 30 | 0; const A = S.cloth.geometry.attributes.position, a = A.array, b = S.fp, t = S.t; for (let i = 0; i < a.length; i += 3) { const x = b[i], w = x / 5.2; a[i + 2] = Math.sin(x * 1.5 - t * 7) * 0.5 * w + Math.sin(x * 0.7 - t * 3.1 + b[i + 1]) * 0.35 * w; a[i + 1] = b[i + 1] - w * w * 0.8 + Math.sin(t * 5 - x) * 0.12 * w; } A.needsUpdate = true; S.cloth.geometry.computeVertexNormals(); }
  if (S.fall < 0) { S.last.setFromMatrixPosition(H); S.yaw = T.yaw; } else S.fall += dt;
  // the sheet: on the hood; then it slides off the back of it, comes down flat, and lies there
  if (S.tarp) { if (S.fall < 0) S.tarp.matrix.copy(H); else { const u = Math.min(1, S.fall / 2.6), s = u * u * (3 - 2 * u), v = Math.max(0, (u - 0.25) / 0.75); _d.set(Math.sin(S.yaw), 0, Math.cos(S.yaw)); const rise = Math.max(0, T.pos.y - S.last.y) * (1 - v); _p.copy(S.last).addScaledVector(_d, -11 * s); _p.y = Math.max(0.35, (S.last.y + rise) * (1 - v * v) + 0.35 * v); _q.setFromEuler(_e.set(-0.9 * Math.sin(u * Math.PI), S.yaw + 0.3 * s, 0, 'YXZ')); S.tarp.matrix.compose(_p, _q, _s.set(1 + 0.12 * s, 1 - 0.93 * v, 1 + 0.2 * s)); if (u >= 1 && !S.flat) { S.flat = true; if (S.fall < 5) R.fx.dust(_p, 5, 16, 0.4); } } S.tarp.matrixWorldNeedsUpdate = true; }
  // the ladders: feet on the ground, heads against the hood; then each goes over backwards as the thing it leans on gets up
  if (S.lad && !(S.fall > 5 && S.ladS)) { for (let i = 0; i < LAD.length; i++) { const a = S.yaw + LAD[i][0], r = LAD[i][1], lean = Math.asin(Math.min(0.9, (r - 1.6) / LEN)); let k = -lean; if (S.fall >= 0) { const w = Math.max(0, S.fall - 0.5 - i * 0.35), g = Math.min(1, w * w / 2.4); k = -lean + (Math.PI / 2 - 0.02 + lean) * g; if (g >= 1 && !S['l' + i]) { S['l' + i] = true; if (S.fall < 5) { _p.set(S.last.x + Math.sin(a) * (r + 5), 0.2, S.last.z + Math.cos(a) * (r + 5)); R.audio.play('metal_stress', { pos: _p, max: 90, vol: 0.7, rate: 1.5 + hash(i) * 0.4 }); R.fx.dust(_p, 2.5, 6, 0.3); } } } _p.set(S.last.x + Math.sin(a) * r, 0, S.last.z + Math.cos(a) * r); _q.setFromEuler(_e.set(k, a, 0, 'YXZ')); S.lad.setMatrixAt(i, _m.compose(_p, _q, _s.set(1, 1, 1))); } S.lad.instanceMatrix.needsUpdate = true; if (S.fall > 5) S.ladS = true; }
}

// (after the bundle's modules have all run: the director imports the campaign, which imports this)
queueMicrotask(() => {
  LEAF['c11.rig'] = { keep: true, host: false, fn(D, p, inst, age) {
    const S = D.c11rig || rig(D); if (p.flag && !S.flag) addFlag(S); if (p.tarp && !S.tarp) addTarp(S); if (p.ladders && !S.lad) addLadders(S);
    if (p.drop && S.fall < 0) { frame(D, S, 0); S.fall = inst ? 9 : age || 0; }
    if (p.down && S.flag && S.down < 0) { const T = D.tripod(ID); if (T && T.hull) S.M.copy(T.hull.matrixWorld); S.down = inst ? 9 : age || 0; }
  } };
  // { k, sh, hush }: what this picture is spared, on every device. `k`: the yard is drawn only as far as a fog k times thicker would
  // leave it (the pale sky behind the two machines needs thin air, and thin air drew the whole works, 430 m of it: 640 draws and nearly a million
  // triangles that nobody could tell from half of it). It comes on over six seconds, as the air clears, so nothing goes that was there.
  // `sh`: the level's own shadows no further than this many metres (in this rain the sun hardly throws one). `hush`: no DETECTED across
  // the boss's bar: the thing is a hundred feet high and shooting at you.
  LEAF['c11.air'] = { keep: true, host: false, fn(D, p, inst) {
    const R = D.raid, W = R.world, S = D.c11air || (D.c11air = { k: 1, k0: 1, t: 0, sh: 1e9 });
    if (!S.root) { S.root = new THREE.Group(); S.root.name = 'dir-fx'; const c0 = W.cull;
      W.cull = function (cam, dens) { S.at = S.k0 + (S.k - S.k0) * Math.min(1, (R.time - S.t) / 6); c0.call(this, cam, dens * S.at); if (S.sh < 1e8) for (const m of this.shadowMeshes || []) { if (!m.visible) continue; const b = m.geometry.boundingBox; if (Math.hypot(Math.max(b.min.x - cam.x, 0, cam.x - b.max.x), Math.max(b.min.z - cam.z, 0, cam.z - b.max.z)) > S.sh) m.visible = false; } };
      S.root.addEventListener('removed', () => { delete W.cull; if (S.bye) S.bye(); }); D.ev._add(S.root); }
    if (p.k !== undefined) { S.k0 = inst ? p.k : S.at || 1; S.k = p.k; S.t = R.time; } if (p.sh !== undefined) S.sh = p.sh; if (p.hush && !S.bye) { const H = R.hud, b0 = H.banner, own = Object.prototype.hasOwnProperty.call(H, 'banner'); R.warnedHunt = true; /* (and nobody on the wire to explain what being seen is) */ H.banner = function (t, ...x) { if (t !== 'DETECTED') return b0.call(this, t, ...x); }; S.bye = () => { if (own) H.banner = b0; else delete H.banner; }; } // (given after `quiet` is off: that puts back the banner it found)
  } };
  // the `nudge` leaf lets go as soon as the bearing is right, whatever the height; a machine 24 m tall has to be looked UP at.
  // This one holds bearing and height for its whole time (following what moves), and lets go the moment the runner's own hand moves
  // the camera. { to, t, k, up: metres added to the point }
  LEAF['c11.look'] = { keep: false, host: false, fn(D, p, inst) {
    if (inst || D.cine.on) return; const me = D.c11look = { t: +p.t || 3 }, v = new THREE.Vector3(), K = +p.k || 1.6;
    D.bg.push({ age: 0, max: 60, done(dt) {
      const pl = D.raid.player, I = D.raid.input; me.t -= dt; if (D.dead || D.c11look !== me || me.t <= 0 || pl.dead || pl.cine || !I || Math.abs(I.lookX) + Math.abs(I.lookY) > 0.002 || !D.pt(p.to, v)) return true;
      const dx = v.x - pl.pos.x, dz = v.z - pl.pos.z, d = Math.hypot(dx, dz); if (d < 1) return true; let dy = Math.atan2(dx, dz) - pl.camYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const k = Math.min(1, dt * K);
      pl.camYaw += dy * k; pl.camPitch += (Math.max(-0.5, Math.min(0.75, Math.atan2(v.y + (+p.up || 0) - pl.pos.y - 1.6, d))) - pl.camPitch) * k; return false; } });
  } };
});

// The air of the two last walks (c15 the dead city, c15b the north road), on EVERY device. Private to those missions.
//   ENVS.c15_morning   Day 91: a clear morning, a low warm sun out of the east, long shadows, nothing burning on the horizon
//   ENVS.c15b_north    the coast: cold, clear, blue; c15b_late, its last hour of sun; c15b_dusk, when the lamp is lit
//   { a: 'c15.sky', to: 'c15b_dusk', t: 90 }   eases the whole sky, sun and air to another entry (kept: a late guest lands where it has got to)
//   { a: 'c15.city', ... }  the dead city, laid once: the machines' crystals gone grey, crows on every machine, and the red
//                      weed dying in a WAVE ahead of whoever walks: { on: true } starts it from the gate, { all: true } ends it.
//                      The wave is painted on this device's own tufts (bleak.js has one clock for the whole map), round the gate.
//   { a: 'c15.bell' }  the tenor comes off its hook: drops a foot, rings (the script does the sound), goes over and rolls.
import * as THREE from 'three';
import { ENVS } from '../../../core/gfx.js';
import { LEAF } from '../../director/index.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

ENVS.c15_morning = { hdr: 'kloofendal_overcast_puresky', top: 0x2f6296, hor: 0xe8d6b8, fog: 0xc9c4b4, dens: 0.0046, sun: [0.8, 0.34, -0.14], sunCol: 0xffdca8, sunI: 3.6, hemi: 0.8, envI: 0.6, exp: 1.0, cloud: 0.36, stars: 0, tint: [1.02, 1, 0.97], sat: 0.4, ash: 0, rain: 0, green: 0, cols: 0, walk: 0, glow: 0 };
ENVS.c15b_north = { hdr: 'kloofendal_overcast_puresky', top: 0x2a5c90, hor: 0xc6dae6, fog: 0xa9bfcd, dens: 0.0036, sun: [-0.7, 0.36, 0.3], sunCol: 0xfff0d8, sunI: 3.0, hemi: 0.85, envI: 0.6, exp: 0.96, cloud: 0.34, stars: 0, tint: [0.97, 1, 1.04], sat: 0.92, ash: 0, rain: 0, green: 0, cols: 0, walk: 0, glow: 0 };
ENVS.c15b_late = { ...ENVS.c15b_north, top: 0x29507c, hor: 0xe6c498, fog: 0xb3b0aa, sun: [-0.8, 0.2, 0.26], sunCol: 0xffc484, sunI: 2.9, hemi: 0.68, envI: 0.5, tint: [1.02, 1, 1] };
ENVS.c15b_dusk ={ hdr: 'kloofendal_overcast_puresky', top: 0x0b1626, hor: 0xb0705a, fog: 0x3a4658, dens: 0.0042, sun: [-0.8, 0.1, 0.24], sunCol: 0xff9a68, sunI: 1.1, hemi: 0.42, envI: 0.3, exp: 0.95, cloud: 0.4, stars: 0.7, tint: [0.98, 0.99, 1.05], sat: 0.95, ash: 0, rain: 0, green: 0, cols: 0, walk: 0, glow: 0 };

const C = (h) => new THREE.Color(h), NUM = ['dens', 'sunI', 'hemi', 'envI', 'exp', 'cloud', 'stars', 'sat', 'cols', 'walk', 'glow'], COL = ['top', 'hor', 'fog', 'sunCol'];
const snap = (e) => { const o = {}; for (const k of NUM) o[k] = +e[k] || 0; for (const k of COL) o[k] = C(e[k]); o.sun = new THREE.Vector3(...e.sun).normalize(); o.tint = e.tint.slice(); return o; };
function sky(D, p, inst, age) {
  const g = D.raid.gfx, e = ENVS[p.to]; if (!e) return; const A = D.c15sky || snap(ENVS[g.envName] || g.env), B = snap(e), N = D.c15sky = snap(e), dur = Math.max(0, +p.t || 0), id = D.c15skyN = (D.c15skyN || 0) + 1; let t = inst ? dur : age || 0;
  const put = () => { const k = dur > 0 ? Math.min(1, t / dur) : 1, u = g.skyMat.uniforms, E = g.env; for (const q of NUM) N[q] = A[q] + (B[q] - A[q]) * k; for (const q of COL) N[q].copy(A[q]).lerp(B[q], k); N.sun.copy(A.sun).lerp(B.sun, k).normalize(); for (let i = 0; i < 3; i++) N.tint[i] = A.tint[i] + (B.tint[i] - A.tint[i]) * k;
    u.top.value.copy(N.top); u.hor.value.copy(N.fog).lerp(N.hor, 0.55); u.cloud.value = N.cloud; u.stars.value = N.stars; g.sunDir.copy(N.sun); u.sunDir.value.copy(N.sun); u.sunCol.value.copy(N.sunCol); g.sun.color.copy(N.sunCol); g.sun.intensity = N.sunI; g.hemi.color.copy(N.hor); g.fog.color.copy(N.fog); g.fog.density = g.baseFog = N.dens; g.scene.environmentIntensity = N.envI;
    E.hemi = N.hemi; E.exp = N.exp; E.tint = N.tint; E.cols = N.cols; E.walk = N.walk; E.glow = N.glow; g.fu.sat.value = N.sat; return k >= 1; };
  if (put()) return; D.bg.push({ age: 0, max: 1e9, done(dt) { if (D.dead || D.c15skyN !== id) return true; t += dt; return put(); } });
}

// ---------------------------------------------------------------- crows: one drawn thing a machine, sitting where a ray from above says there is iron
let CROW = null; const crowGeo = () => { if (CROW) return CROW; const P = [], add = (g, x, y, z, rx = 0) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.rotateX(rx); g.translate(x, y, z); P.push(g); };
  const b = new THREE.IcosahedronGeometry(0.13, 1); b.scale(0.85, 0.9, 1.75); add(b, 0, 0.2, 0, -0.42); add(new THREE.IcosahedronGeometry(0.075, 1), 0, 0.375, 0.17); const k = new THREE.ConeGeometry(0.028, 0.13, 4); add(k, 0, 0.36, 0.29, Math.PI / 2 + 0.1); const t = new THREE.BoxGeometry(0.1, 0.025, 0.26); add(t, 0, 0.1, -0.27, -0.5); for (const s of [1, -1]) add(new THREE.BoxGeometry(0.016, 0.13, 0.016), 0.045 * s, 0.05, 0.02);
  CROW = mergeGeometries(P); CROW.computeVertexNormals(); return CROW; };
const rnd = (a) => () => { a |= 0; a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const _o = new THREE.Vector3(), _d = new THREE.Vector3(0, -1, 0), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _n = new THREE.Vector3(), rc = new THREE.Raycaster();
// laid when the machine has finished sinking to where it stopped (its hull still for a second), in the hull's own space
function perch(S, D, T, i) {
  const H = T.hull; if (!H) return; H.updateWorldMatrix(true, true); const m = []; H.traverseVisible((o) => { if (o.isMesh && !o.isInstancedMesh && o.geometry && o.material && o.material.opacity > 0.5 && !o.material.isShaderMaterial) m.push(o); }); if (!m.length) return;
  const r = rnd(77 + i * 131), c = H.getWorldPosition(_o).clone(), hit = []; _d.set(0, -1, 0); rc.far = 40;
  for (let k = 0; k < 60 && hit.length < 11; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * 5.2 * T.k; rc.set(_o.set(c.x + Math.cos(a) * d, c.y + 14, c.z + Math.sin(a) * d), _d); const h = rc.intersectObjects(m, false)[0]; if (!h || !h.face) continue; _n.copy(h.face.normal).transformDirection(h.object.matrixWorld); if (_n.y < 0.45 || hit.some((q) => q.distanceTo(h.point) < 0.7)) continue; hit.push(h.point.clone()); }
  if (!hit.length) return; const im = new THREE.InstancedMesh(crowGeo(), S.crow, hit.length); im.name = 'dir-crows'; im.castShadow = false; const inv = _m.copy(H.matrixWorld).invert().clone(), w = new THREE.Matrix4();
  hit.forEach((p, k) => { const s = (1.25 + r() * 0.35); w.compose(p, _q.setFromEuler(_e.set(0, r() * 6.283, 0)), _s.set(s, s, s)); im.setMatrixAt(k, w.premultiply(inv)); }); im.computeBoundingSphere(); H.add(im); D.raid.world.disposables.push(im); S.crows += hit.length; /* (it goes with the hull it sits on) */
}

// ---------------------------------------------------------------- the weed
const RED = [0.3, 0.012, 0.028], WHITE = [0.6, 0.58, 0.5], AHEAD = 34, SPEED = 5.5, FADE = 9; // (metres ahead of the walker; metres a second; metres over which one plant goes)
function wave(S, D, dt) {
  const B = D.raid.world.bleak; if (!B || !B.chunks) return; B.hintW = 1e9; /* (no lesson about hiding in weed today) */ B.forceU = 0.62;
  if (S.on && !S.all) { let far = 0; const P = [D.raid.player, ...(D.raid.coop ? D.raid.coop.list : [])]; for (const q of P) if (q && q.pos) far = Math.max(far, Math.hypot(q.pos.x - S.x, q.pos.z - S.z)); const want = far + AHEAD; if (S.r < want) S.r = Math.min(want, S.r + SPEED * dt * (want - S.r > 40 ? 6 : 1)); }
  if (S.all) S.r = Math.min(900, S.r + 60 * dt); if ((S.wT -= dt) > 0) return; S.wT = 0.12;
  for (const c of B.chunks) { if (Math.abs(c.U - B.U) > 0.0008) { c.c15 = -1; continue; } /* (bleak has not grown this chunk yet: it is about to, and will paint over us) */ if (!c.im.visible || c.c15 === S.r) continue; const d = c.d, M = c.im.instanceMatrix.array, L = c.im.instanceColor.array, n = c.im.count; let k9 = 0;
    for (let i = 0; i < n; i++) { const o = i * 9, k = Math.max(0, Math.min(1, (S.r - Math.hypot(d[o] - S.x, d[o + 2] - S.z) - d[o + 8] * 5) / FADE)), sh = 0.7 + 0.5 * d[o + 8]; L[i * 3] = (RED[0] + (WHITE[0] - RED[0]) * k) * sh; L[i * 3 + 1] = (RED[1] + (WHITE[1] - RED[1]) * k) * sh; L[i * 3 + 2] = (RED[2] + (WHITE[2] - RED[2]) * k) * sh; M[i * 16 + 5] = d[o + 5] * (1 - 0.22 * k); k9 += k; }
    c.c15 = S.r; c.white = n ? k9 / n : 1; c.im.instanceColor.needsUpdate = c.im.instanceMatrix.needsUpdate = true; }
}
function city(D, p, inst) {
  let S = D.c15city; const W = D.raid.world;
  if (!S) { S = D.c15city = { on: false, all: false, r: 0, x: +p.x || 0, z: +p.z || 0, wT: 0, crows: 0, mid: 88, small: 50, still: new Map(), crow: new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 0.55, metalness: 0 }) }; W.disposables.push(S.crow);
    // what grew where they fed: out, grey, like clinker (this world's own copies: the materials are shared with every other mission)
    const swap = new Map(); W.group.traverse((o) => { const m = o.isMesh && o.material; if (!m || Array.isArray(m) || !/^bloom_|^emit_/.test(m.name || '')) return; let g = swap.get(m); if (!g) { g = new THREE.MeshStandardMaterial({ color: { emit_warm: 0x6a6458, emit_red: 0x4a1410, emit_white: 0x8a8c8c, bloom_dead: 0x827e72, bloom_dead_tip: 0x6e695d }[m.name] || 0x4c4b46, roughness: /emit_[wr]/.test(m.name) ? 0.4 : 1, metalness: 0, flatShading: true }); /* (and no lamp or tail-light anywhere is lit) */ g.name = 'c15_clinker'; swap.set(m, g); W.disposables.push(g); } o.material = g; });
    // (clear air would have the whole town drawn: what is small stops at the distance it would in a light haze, and what is a building does not)
    const cull = W.cull; W.cull = function (cam, dens) { cull.call(this, cam, Math.max(dens, 0.0056)); /* (no nearer: the dark of a town's windows is one batch and is always drawn, so a wall taken away leaves them standing in the air) */
      for (const T of D.raid.tripods) { const far = Math.hypot(T.pos.x - cam.x, T.pos.z - cam.z) > 62; if (T.group && T.c15far !== far) { T.c15far = far; T.group.traverse((o) => { if (o.isMesh && (o.castShadow || o.userData.c15cast)) { o.userData.c15cast = true; o.castShadow = !far; } }); } } /* (a standing machine three streets off throws no shadow anybody can see, and it costs as much again as the machine) */ for (const m of this.sectorMeshes || []) { const u = m.userData, b = m.geometry.boundingBox; if (!m.visible || u.big || !b) continue; const d = Math.hypot(Math.max(b.min.x - cam.x, 0, cam.x - b.max.x), Math.max(b.min.z - cam.z, 0, cam.z - b.max.z)); if (d > (u.mid ? S.mid : S.small)) m.visible = false; if (u.cast) m.castShadow = d <= 24 && (m.castShadow || !this.def.lean); } };
    D.bg.push({ age: 0, max: 1e9, done(dt) { if (D.dead) return true;
      for (const T of D.raid.tripods) if (T.dark && T.cone) { T.cone.visible = false; T.spot.visible = false; } /* (dark and standing: the searchlight is out as well. DIRREQ) */
      D.raid.tripods.forEach((T, i) => { if (S.still.get(T) === true || !T.hull) return; const q = S.still.get(T) || { y: 1e9, t: 0 }, y = T.hull.position.y; q.t = Math.abs(y - q.y) < 0.004 ? q.t + dt : 0; q.y = y; S.still.set(T, q); if (q.t > 0.8) { S.still.set(T, true); perch(S, D, T, i); } });
      wave(S, D, dt); return false; } }); }
  if (p.on) S.on = true; if (p.all) { S.all = true; if (inst) S.r = 900; }
}

// ---------------------------------------------------------------- the bell (its group hangs from the origin; the mouth is H below it, R across). It falls away from the machine and rolls down the camber
const H = 3.12, R = 0.93, _t = new THREE.Vector3(), _u = new THREE.Quaternion(), _w = new THREE.Quaternion(), YUP = new THREE.Vector3(0, 1, 0);
function bell(D, p, inst, age) {
  const E = D.p.by[p.id || 'tenor'], o = E && E.o; if (!o) return; const g = o.group, x0 = g.position.x, y0 = g.position.y, z0 = g.position.z, yaw0 = g.rotation.y, dir = (+p.dir || 0) * Math.PI / 180, dx = Math.sin(dir), dz = Math.cos(dir), drop = Math.max(0, y0 - H), tf = Math.sqrt(2 * drop / 9.81), RUN = p.run || 2.1; _t.set(dz, 0, -dx); const tip = _t.clone(); let t = inst ? 99 : age || 0;
  const rope = o.bell && o.bell.children[o.bell.children.length - 1]; if (rope && rope.isGroup) rope.visible = false; // (the length of rope stays on the hook)
  const put = () => { const a = Math.min(1, t / Math.max(0.01, tf)), fall = drop * a * a, u = Math.max(0, Math.min(1, (t - tf - 0.25) / 1.15)), th = Math.PI / 2 * (u * u * u) * (1 - 0.05 * Math.max(0, Math.sin((t - tf - 1.4) * 9)) * Math.exp(-Math.max(0, t - tf - 1.4) * 3) * (u >= 1 ? 1 : 0)), v = Math.max(0, t - tf - 1.3), roll = RUN * (1 - Math.exp(-v * 0.75)) + 0.16 * Math.sin(v * 2.1) * Math.exp(-v * 0.5) * Math.min(1, v);
    _u.setFromAxisAngle(tip, th); _w.setFromAxisAngle(YUP, yaw0 - roll / R); _u.multiply(_w); // over the lip on the far side, then spun about its own axis
    const cx = x0 + dx * R * (1 - Math.cos(th)), cz = z0 + dz * R * (1 - Math.cos(th)), my = y0 - H - fall + R * Math.sin(th); _s.set(0, H, 0).applyQuaternion(_u);
    g.position.set(cx + _s.x + tip.x * roll, my + _s.y, cz + _s.z + tip.z * roll); g.quaternion.copy(_u); return t > tf + 9; };
  if (put()) return; D.bg.push({ age: 0, max: 1e9, done(dt) { if (D.dead || !D.p.by[p.id || 'tenor']) return true; t += dt; return put(); } });
}
// (after the bundle's modules have all run: the director imports the campaign, which imports this)
queueMicrotask(() => { LEAF['c15.sky'] = { keep: true, host: false, fn: sky }; LEAF['c15.city'] = { keep: true, host: false, fn: city }; LEAF['c15.bell'] = { keep: true, host: false, fn: bell };
  LEAF['c15.cottage'] = { keep: true, host: false, fn(D, p) { const W = D.raid.world, P = W.prop && W.prop('lighthouse'); if (P && P.lights && P.lights[1]) P.lights[1].level = p.on ? 0.4 : 0; } }; }); // (c15b: the keeper's cottage window, on every device)

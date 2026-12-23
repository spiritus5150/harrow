// c14's two rooms, on EVERY device (c14_fx.js calls them from `c14.look`): the Still's belly, which the level leaves as an open
// slab at the head of the ramp, and one small warm corner of the Office for CUT 1. Geometry of our own: no assets, a handful of draws.
//   belly(D, 'mouth' | 'in' | 'open' | '')   mouth: standing open over the ramp (part C). in: shut, and we are inside it: cold light at
//                                            the blades, rows going back into the dark. open: the blades fold up and the evening comes in
//   office(D, 'wren' | 'halloran' | '')      the set, one lamp, whoever was saved sitting at it with their face to it
import * as THREE from 'three';

const FL = 4.6, Z0 = 66.2, Z1 = 92, P = 2.6, _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), X =new THREE.Vector3(1, 0, 0), sm = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
// the inside of it: half as wide again as it is comfortable to be, and lower than it should be, closing down toward the back
const half = (z) => 9.1 - 3.2 * sm((z - 78) / 15), high = (z) => 3.75 - 1.3 * sm((z - 72) / 20), roof = (x, z) => high(z) * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(x) / half(z)), P)), 1 / P);
const rnd = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

// vertices with a colour each, one draw
function build() { const p = [], c = []; return { p, c, quad(a, b, d, e, ca, cb = ca) { for (const [v, k] of [[a, ca], [b, ca], [d, cb], [a, ca], [d, cb], [e, cb]]) { p.push(v[0], v[1], v[2]); c.push(k[0], k[1], k[2]); } },
  box(x, y, z, hx, hy, hz, k) { const V = (i) => [x + (i & 1 ? hx : -hx), y + (i & 2 ? hy : -hy), z + (i & 4 ? hz : -hz)]; for (const f of [[0, 2, 3, 1], [4, 5, 7, 6], [0, 4, 6, 2], [1, 3, 7, 5], [2, 6, 7, 3], [0, 1, 5, 4]]) this.quad(V(f[0]), V(f[1]), V(f[2]), V(f[3]), k); },
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g; } }; }
const at = (u, z, inset = 0) => { const a = u * Math.PI, x = half(z) - inset, y = high(z) - inset, cs = Math.cos(a), sn = Math.sin(a); return [Math.sign(cs) * Math.pow(Math.abs(cs), 2 / P) * x, FL + Math.pow(Math.max(0, sn), 2 / P) * y, z]; };

function hull() {
  const B = build(), N = 22, zs = []; for (let z = Z0; z < Z1 - 0.01; z += 1.29) zs.push(z); zs.push(Z1);
  for (let i = 0; i + 1 < zs.length; i++) for (let k = 0; k < N; k++) { const a = zs[i], b = zs[i + 1], t = (0.8 + 0.4 * rnd(i * 31 + k)) * (k % 4 ? 1 : 0.55), q = [0.062 * t, 0.075 * t, 0.08 * t]; B.quad(at(k / N, a), at((k + 1) / N, a), at((k + 1) / N, b), at(k / N, b), q); }
  for (let k = 0; k < N; k++) B.quad([0, FL, Z1], at(k / N, Z1), at((k + 1) / N, Z1), [0, FL, Z1], [0.01, 0.012, 0.013]); /* (the back: nothing to see) */
  // ribs: every one a little nearer the last, so it looks deeper than it is
  for (let i = 0, z = Z0 + 0.1; z < Z1 - 1; i++, z += 2.5 - i * 0.07) { const w = i ? 0.16 : 0.42, d = i ? 0.34 : 0.6, q = i ? [0.13, 0.155, 0.16] : [0.07, 0.085, 0.09], e = [0.2, 0.235, 0.24]; for (let k = 0; k < N; k++) { const u = k / N, v = (k + 1) / N, A = (t, zz, s) => { const r = at(t, z, s); r[2] = zz; return r; };
    B.quad(A(u, z - w, 0), A(v, z - w, 0), A(v, z - w * 0.5, d), A(u, z - w * 0.5, d), q); B.quad(A(u, z - w * 0.5, d), A(v, z - w * 0.5, d), A(v, z + w * 0.5, d), A(u, z + w * 0.5, d), e); B.quad(A(u, z + w * 0.5, d), A(v, z + w * 0.5, d), A(v, z + w, 0), A(u, z + w, 0), q); } }
  // the floor: plates, a drain down the middle
  for (let z = Z0, i = 0; z < Z1; z += 1.29, i++) for (const s of [-1, 1]) { const t = 0.85 + 0.3 * rnd(i * 7 + s), q = [0.085 * t, 0.1 * t, 0.103 * t], y = FL + 0.016, x = half(z + 0.6); s < 0 ? B.quad([-x, y, z + 0.03], [-x, y, z + 1.26], [-0.12, y, z + 1.26], [-0.12, y, z + 0.03], q) : B.quad([0.12, y, z + 0.03], [0.12, y, z + 1.26], [x, y, z + 1.26], [x, y, z + 0.03], q); }
  B.quad([-0.12, FL + 0.012, Z0], [-0.12, FL + 0.012, Z1], [0.12, FL + 0.012, Z1], [0.12, FL + 0.012, Z0], [0.012, 0.014, 0.014]);
  // what runs along the roof
  for (const [x, r] of [[-2.4, 0.13], [2.1, 0.17], [2.6, 0.09]]) for (let z = Z0 + 0.6; z < Z1 - 2; z += 2.5) { const y0 = FL + roof(x, z) - 0.5, y1 = FL + roof(x, z + 2.5) - 0.5; for (let k = 0; k < 6; k++) { const a = k * 1.0472, b = a + 1.0472, K = (t, y, zz) => [x + Math.cos(t) * r, y + Math.sin(t) * r, zz]; B.quad(K(a, y0, z), K(b, y0, z), K(b, y1, z + 2.5), K(a, y1, z + 2.5), [0.05, 0.05, 0.052]); } }
  return B.geo();
}
const SL = [-8, -6, -4, -2, 0, 2, 4, 6, 8]; // the blades that shut it, and the slits between them
function belly(D) {
  const R = D.raid, W = R.world, G = new THREE.Group(), own = [], keep = (o) => { own.push(o); return o; }; G.name = 'dir-c14belly';
  const skin = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.25, side: THREE.DoubleSide })), H = new THREE.Mesh(keep(hull()), skin); H.castShadow = H.receiveShadow = true; H.name = 'c14_belly'; G.add(H);
  const bg = keep(new THREE.BoxGeometry(1.9, 1, 0.16)); bg.translate(0, -0.5, 0); const bm = keep(new THREE.MeshStandardMaterial({ color: 0x232c2f, roughness: 0.5, metalness: 0.3 })), B = new THREE.InstancedMesh(bg, bm, SL.length); B.castShadow = B.receiveShadow = true; B.frustumCulled = false; G.add(B);
  // the light at the slits, and what it does in that air
  const sl = build(), sh = build(); for (let i = 0; i + 1 < SL.length; i++) { const x = SL[i] + 1, h = roof(x, Z0) - 0.15; sl.quad([x - 0.05, FL, Z0 - 0.06], [x + 0.05, FL, Z0 - 0.06], [x + 0.05, FL + h, Z0 - 0.06], [x - 0.05, FL + h, Z0 - 0.06], [1, 1, 1]); const L = 5.5 + 3 * rnd(i), sx = x * 0.1; sh.quad([x, FL + 0.03, Z0], [x, FL + h, Z0], [x + sx, FL + h * 0.45, Z0 + L], [x + sx, FL + 0.03, Z0 + L], [1, 1, 1], [0, 0, 0]); }
  const add = (c) => keep(new THREE.MeshBasicMaterial({ color: c, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })), sM = add(0x9cc8da), hM = add(0x9cc8da), sG = new THREE.Mesh(keep(sl.geo()), sM), hG = new THREE.Mesh(keep(sh.geo()), hM); hG.renderOrder = 4; G.add(sG, hG);
  // the red line in its pipe, down the middle of the roof
  const rl = build(); for (let z = Z0 + 1; z < Z1 - 2; z += 2) { const y = FL + high(z) - 0.62, y1 = FL + high(z + 2) - 0.62; rl.quad([-0.035, y, z], [0.035, y, z], [0.035, y1, z + 2], [-0.035, y1, z + 2], [1, 1, 1]); } const rM = keep(new THREE.MeshBasicMaterial({ color: 0x8a1a12, vertexColors: true, side: THREE.DoubleSide })); G.add(new THREE.Mesh(keep(rl.geo()), rM));
  R.gfx.scene.add(G);
  // what holds you, the camera, and the people at the back (the level's slab ends at 80)
  const deck = { deck: true, razed: false, x: 0, z: 86, y: 0, c: 1, s: 0, sc: 1, hx: 9, hz: 6, r: 11.3, floors: [{ y: FL, r: [-9, 9, -6, 6], holes: null }] }; W.storeys.push(deck);
  const C = (x, z, hx, hz, a, b) => W.addCol(x, z, hx, hz, 0, FL + a, FL + b, 2), cols = [C(0, 75, 9.6, 9, 3.45, 4.4), C(0, 88, 9.6, 4, 2.4, 4.4), ...[-1, 1].flatMap((s) => [C(s * 9.1, 79, 0.7, 13, 0, 4), C(s * 8.6, 72, 1.1, 6, 1.45, 4), C(s * 8.3, 85, 1.4, 7, 1.4, 4)]), /* (inside the ribs at the height a camera is, or it looks at the back of one) */ C(0, 91.5, 9.6, 0.4, 0, 4)], door = C(0, 66, 9.6, 0.15, 0, 4);
  const S = { G, mode: '', k: 1, t: 9, L: null, lamps: [], br: 0, e: 1, door, skin };
  S.free = () => { lampsBack(S); if (S.L) S.L.t = 0; W.removeCols([...cols, door]); const i = W.storeys.indexOf(deck); if (i >= 0) W.storeys.splice(i, 1); if (R.gfx.env) R.gfx.scene.environmentIntensity = R.gfx.env.envI; if (G.parent) G.parent.remove(G); B.dispose(); for (const o of own) o.dispose(); };
  S.lay = (k) => { SL.forEach((x, i) => { const u = sm(k * 1.5 - Math.abs(i - 4) * 0.11), h = Math.max(0.5, roof(Math.abs(x) - (i === 4 ? 0 : 0.35), Z0) + 0.05); _q.setFromAxisAngle(X, u * 2.65); B.setMatrixAt(i, _m.compose(_v.set(x, FL + h, Z0 - 0.1), _q, _s.set(1, h, 1))); }); B.instanceMatrix.needsUpdate = true; };
  S.light = (cold, open) => { sM.color.setRGB(0.6 * cold, 0.86 * cold, cold); sG.visible = cold > 0.01; hM.color.setRGB(0.022 * cold + 0.13 * open, 0.034 * cold + 0.095 * open, 0.042 * cold + 0.055 * open); hG.visible = cold + open > 0.01; };
  return S;
}
// lamps on their poles come through a wall that is only ours: the ones near enough are put out while they matter
function lampsOut(D, S, x, z, r) { lampsBack(S); for (const l of D.raid.world.lamps) if (l.on && Math.hypot(l.x - x, l.z - z) < r) { l.on = false; S.lamps.push(l); } D.raid.fx.fireT = 0; S.fx = D.raid.fx; }
function lampsBack(S) { for (const l of S.lamps) l.on = true; if (S.lamps.length && S.fx) S.fx.fireT = 0; S.lamps.length = 0; }

export function setBelly(D, st, mode, inst) {
  let S = st.belly; if (!mode) { if (S) S.free(); st.belly = null; return; } if (!S) S = st.belly = belly(D); if (S.mode === mode) return; const R = D.raid; S.mode = mode; S.t = inst ? 9 : 0; S.door.dead = mode !== 'in';
  if (mode === 'in') { S.k = 0; S.e = 0.1; lampsOut(D, S, 0, 78, 48); S.L = R.fx.light(_v.set(0, FL + 3, Z0 + 4), 0xa4d2e6, 38, 1e5, 27); /* (one lamp for all of it: the two releases have the other two of the pool. High enough and far enough in to get to the first rows) */ } else if (mode === 'mouth') { S.k = 1; S.e = 1; } else { lampsBack(S); if (S.L) { S.L.t = 0; S.L = null; } S.L = R.fx.light(_v.set(-3.2, FL + 3.6, Z0 - 2.6), 0xffd2a0, 0, 1e5, 30); }
  S.lay(S.k); S.light(mode === 'in' ? 1 : 0, 0); S.skin.color.setScalar(mode === 'mouth' ? 0.3 : 1); /* (from the ramp it is a hole) */
}
export function tickBelly(D, S, dt) {
  const R = D.raid, g = R.gfx; S.t += dt; if (S.mode === 'open') { const k = Math.min(1, S.t / 2.6); if (S.k < 1) { S.k = k; S.lay(k); } const u = sm(S.t / 2.8); S.light(1 - u, u * (0.9 - 0.5 * sm((S.t - 2.6) / 4))); if (S.L) { S.L.t = 1e5; S.L.base = S.L.l.intensity = 230 * u * (1 - 0.45 * sm((S.t - 5) / 8)); } } else if (S.L) S.L.t = 1e5;
  // how much of the sky gets to whoever is looking: none shut in, a third of it under the roof with the mouth open, all of it outside. And no beam comes through the wall
  const q = R.player.pos, inn = q.y > 3 ? sm((q.z - 58) / 9) : 0, e = S.mode === 'in' ? 0.1 : 1 - (S.mode === 'open' ? 0.68 : 0.8) * inn; S.e += (e - S.e) * Math.min(1, dt * 1.2); if (g.env && !D.cs) g.scene.environmentIntensity = g.env.envI * S.e; else if (g.env && S.mode !== 'in') g.scene.environmentIntensity = g.env.envI;
  if (inn > 0.5 && !D.cs && S.mode !== 'mouth') for (const T of R.tripods) T.dimK = Math.min(T.dimK, S.mode === 'in' ? 0 : 0.1);
  // breath: theirs, and yours
  if (S.mode === 'mouth' || S.t < 0) return; S.br -= dt; if (S.br > 0 || (S.mode === 'open' && S.t > 14)) return; S.br = 0.07; const C = D.crowds.larder, puff = (x, y, z, f, k) => R.fx.smoke.spawn(x + Math.sin(f) * 0.3, y, z + Math.cos(f) * 0.3, Math.sin(f) * 0.22, 0.12, Math.cos(f) * 0.22, 0.1, 1.3 + Math.random(), 0.5, 0.58, 0.62, 0.05 * k, 0.5, -0.03, 0.6);
  if (C && C.count().alive) for (let i = 0; i < 2; i++) { const n = Math.floor(Math.random() * C.n); if (C.alive(n)) puff(C.curX[n], C.py[n] + 0.75, C.curZ[n], C.fy[n], 1); }
  if (Math.random() < 0.09) { const p = R.player; if (p.pos.y > 4 && p.pos.z > Z0) puff(p.pos.x, p.pos.y + 1.55, p.pos.z, p.h.yaw, 0.8); } if (Math.random() < 0.12) for (const id of ['garrick', 'seven', 'adeyemi', 'odile', 'wren']) { const A = D.actors[id], n = A && A.npc; if (n && !n.dead && n.pos.y > 4 && Math.random() < 0.4) puff(n.pos.x, n.pos.y + (n.pose === 'stand' ? 1.55 : 0.95), n.pos.z, n.h.yaw, 1); }
}

// ---- the Office, Day 90, dusk. The level's room is a big pale one: put out its lamp, let it go dark, and light one corner of it by the window
const OF = [36.3, 41.24, -121.3];
export function setOffice(D, st, who) {
  let S = st.office; if (S) { S.free(); st.office = null; } if (!who) return; const R = D.raid, g = R.gfx, G = new THREE.Group(), own = [], keep = (o) => { own.push(o); return o; }, [x, y, z] = OF; G.name = 'dir-c14office';
  const B = build(), W = [0.11, 0.07, 0.045], D1 = [0.05, 0.045, 0.04], K = [0.016, 0.017, 0.019];
  B.box(x + 0.92, y + 0.72, z, 0.36, 0.025, 0.85, W); for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(x + 0.92 + sx * 0.31, y + 0.35, z + sz * 0.79, 0.03, 0.35, 0.03, W); B.box(x - 0.12, y + 0.22, z, 0.2, 0.22, 0.2, W); /* table, stool */
  B.box(x + 0.94, y + 0.93, z + 0.52, 0.29, 0.185, 0.16, [0.15, 0.085, 0.045]); B.box(x + 0.94, y + 0.93, z + 0.355, 0.265, 0.16, 0.008, K); for (const dx of [0.76, 0.94, 1.12]) B.box(x + dx, y + 0.83, z + 0.34, 0.024, 0.024, 0.02, [0.24, 0.21, 0.16]); B.box(x + 1.14, y + 1.5, z + 0.6, 0.006, 0.42, 0.006, K); /* the set, turned a little from the window: its knobs, its aerial */
  B.box(x + 0.76, y + 0.752, z - 0.12, 0.13, 0.004, 0.19, [0.34, 0.31, 0.25]); B.box(x + 0.79, y + 0.758, z - 0.1, 0.11, 0.004, 0.16, [0.4, 0.37, 0.3]); B.box(x + 0.9, y + 0.78, z - 0.4, 0.07, 0.035, 0.07, D1); B.box(x + 0.9, y + 0.955, z - 0.4, 0.06, 0.012, 0.06, D1); /* the count, and the lamp's foot and cap */
  const M = new THREE.Mesh(keep(B.geo()), keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }))); M.castShadow = M.receiveShadow = true; G.add(M);
  const L = build(); L.box(x + 0.9, y + 0.875, z - 0.4, 0.02, 0.045, 0.02, [2.4, 1.45, 0.6]); L.box(x + 0.94, y + 0.99, z + 0.344, 0.17, 0.035, 0.004, [1.25, 0.7, 0.24]); const lM = keep(new THREE.MeshBasicMaterial({ vertexColors: true })); G.add(new THREE.Mesh(keep(L.geo()), lM));
  // a blanket somebody hung at the window, tied back: it is what moves when the sound comes in
  const cg = keep(new THREE.PlaneGeometry(0.95, 1.75, 10, 8)), cm = keep(new THREE.MeshStandardMaterial({ color: 0x3a2c24, roughness: 1, side: THREE.DoubleSide })), C = new THREE.Mesh(cg, cm); C.position.set(x - 2.7, y + 1.75, z + 1.45); C.castShadow = true; G.add(C); const base = Float32Array.from(cg.attributes.position.array); g.scene.add(G);
  S = st.office = { who, t: 0, lamps: [], cg, base, lM }; lampsOut(D, S, x, z, 60); S.L = R.fx.light(_v.set(x + 0.72, y + 1.12, z - 0.42), 0xffa85a, 5, 1e5, 7);
  S.free = () => { lampsBack(S); S.L.t = 0; const A = D.actors[who], n = A && A.npc; if (n) n.h.downed = false; if (g.env) g.scene.environmentIntensity = g.env.envI; if (G.parent) G.parent.remove(G); for (const o of own) o.dispose(); };
}
export function tickOffice(D, S, dt) {
  S.t += dt; const g = D.raid.gfx, A = D.actors[S.who], n = A && A.npc, sw = Math.sin(S.t * 1.1) * 0.5 + 0.5; if (n) { n.h.downed = true; n.pos.set(OF[0] - 0.08, OF[1], OF[2]); n.h.yaw = 1.45; n.h.pitch = 0; } g.scene.environmentIntensity = g.env ? g.env.envI * 0.1 : 0.05;
  const p = S.cg.attributes.position, b = S.base, wob = 0.8 + 0.2 * Math.sin(S.t * 17); for (let i = 0; i < p.count; i++) { const v = 0.5 - b[i * 3 + 1] / 1.75, u = b[i * 3] / 0.95 + 0.5; p.array[i * 3] = b[i * 3] * (1 - 0.35 * v); p.array[i * 3 + 2] = Math.sin(u * 13) * 0.06 - v * v * (0.12 + 0.22 * sw) - Math.sin(S.t * 17 + v * 7) * 0.008 * v; } p.needsUpdate = true; S.cg.computeVertexNormals();
  S.L.t = 1e5; S.L.base = S.L.l.intensity = 5 * (0.94 + 0.06 * wob); /* (the flame feels it too) */
}

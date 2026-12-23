// c13's own rule, host side: the eyes of the cordon. The ten of the Choir round St Brannock's are people of the script
// (set dressing: nothing hits them), so what they see is judged here, the way c05 judges the Lamplighter: each has a
// cone (120 degrees), a reach that depends on how you are moving in the dark (standing 16 m, running 22, crouched 9,
// crouched and still 5), and needs a clear line. A second or so in anybody's eyes and the bells go (`c13_alarm`).
// In a white coat (`c13_dress`) nobody looks twice, until the cordon has become a search (`c13_search`): then the coat
// is no help and they see a third further. When the cordon has gone to the crossroads (`c13_empty`) nobody is looking.
import * as THREE from 'three';
import { LEAF } from '../../director/index.js';
import { carriedPerson, dressAs, playerOutfit } from '../../civilian.js';
import { tell, TELL } from './tell.js';

export const SENT =['ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6', 'ch7', 'ch8', 'ch9', 'ch10'];
export const fx = (D) => { let s = D.c13; if (!s) { s = D.c13 = { ex: 0, warnT: 0 }; D.bg.push({ age: 0, max: 1e9, done(dt) { tick(D, s, dt); return D.dead; } }); } return s; };
// everyone with a body in this raid: (pos, crouched, speed, out of it)
function each(D, fn) { const R = D.raid, p = R.player; if (!p.dead) fn(p.pos, !!p.crouch, p.speedNow || 0, !!p.cine || !!p.hidden, p); const c = D.coop; if (c) for (const o of c.list) if (o.net && !o.dead) fn(o.pos, !!o.crouch, (o.h && o.h.speed) || 0, false, o); }
function tick(D, s, dt) {
  const R = D.raid; if (R.over || D.pauseSim || D.cs) return;
  if (D.flag('c13_alarm') || D.flag('c13_empty')) { s.ex = 0; return; }
  const search = !!D.flag('c13_search'); if (D.flag('c13_dress') && !search) { s.ex = Math.max(0, s.ex - dt); return; }
  let worst = 0, who = null;
  for (const id of SENT) { const A = D.actors[id], n = A && A.npc; if (!n || n.dead) continue; const fx0 = Math.sin(n.h.yaw), fz0 = Math.cos(n.h.yaw);
    each(D, (pos, crouch, sp, out, h) => { if (out) return; const dx = pos.x - n.pos.x, dz = pos.z - n.pos.z, d = Math.hypot(dx, dz), reach = (search ? 1.35 : 1) * (crouch ? (sp < 0.4 ? 5 : 9) : sp > 4.5 ? 22 : 16); if (d > reach || Math.abs(pos.y - n.pos.y) > 3) return;
      const front = d < 0.01 || (dx * fx0 + dz * fz0) / d > 0.5; if (!front && (crouch || d > 2.2)) return; /* (behind them you are heard, not seen: only on your feet, only within arm's reach) */
      if (!R.world.los(n.pos.x, n.pos.y + 1.6, n.pos.z, pos.x, pos.y + 1.1, pos.z)) return; const k = 1 / (0.8 + 1.4 * d / reach); if (k > worst) { worst = k; who = h; } }); }
  if (worst > 0) { s.ex += worst * dt; who.detect = Math.max(who.detect || 0, Math.min(1, s.ex)); if ((s.warnT -= dt) <= 0) { s.warnT = 1.6; tell(D, who, TELL[search ? 'THE CHOIR ARE LOOKING FOR YOU' : 'THE CORDON HAS AN EDGE OF YOU. GET DOWN']); } } /* (whichever runner they have is the one who is told) */ else s.ex = Math.max(0, s.ex - dt * 0.6);
  if (s.ex >= 1) { s.ex = 0; D.setFlag('c13_alarm', true, false); }
}
export const eyes = { a: 'call', fn: (D) => { if (D.host) fx(D); } }; // (the host judges; guests are told by the flag)

// ---- St Brannock's inside, on EVERY device (four private actions, all kept for a late guest; test/camp_c13.js reads D.c13ch)
//   { a: 'c13.church' }              what the church model has not got: a candle on every pew end (and the light of them), the
//                                    door on its hinges, Brother Amias's table with the ledger open on it
//   { a: 'c13.door', to: 0..1, t }   the door: 1 open against the porch wall, 0 shut. off: true = lifted off its hinges
//   { a: 'c13.bier', by: [4 ids], path, speed }   they carry him out on it: four of the Choir, the door between them, him lying on it
//   { a: 'c13.coat' }                the runner is in the Choir's white coat from here (and the friend: one coat covers the pair)
const box = (g, mat, w, h, d, x, y, z, own) => { const q = new THREE.BoxGeometry(w, h, d), m = new THREE.Mesh(q, mat); own.push(q); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
const DOOR = { x: 100.2, z: 15, w: 1.78, h: 2.62 };
function leaf(own, M) { const g = new THREE.Group(); for (let i = 0; i < 6; i++) box(g, i % 2 ? M.wood : M.wood2, 0.07, DOOR.h, DOOR.w / 6 - 0.012, 0, DOOR.h / 2, -(i + 0.5) * DOOR.w / 6, own); for (const y of [0.5, 2.0]) box(g, M.iron, 0.09, 0.09, DOOR.w * 0.86, 0, y, -DOOR.w * 0.43, own); box(g, M.iron, 0.14, 0.16, 0.06, 0, 1.15, -DOOR.w + 0.16, own); return g; }
function church(D) {
  if (D.c13ch) return D.c13ch; const W = D.raid.world, own = [], g = new THREE.Group(), std = (color, o) => { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...o }); own.push(m); return m; };
  const M = { wood: std(0x4a3524), wood2: std(0x3f2c1e), iron: std(0x1c1d20, { roughness: 0.5, metalness: 0.6 }), wax: std(0xe6dcc0, { emissive: 0x6a3c12, emissiveIntensity: 0.7 }), page: std(0xd8cfb4) }, flame = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.5, 0.6) }); own.push(flame);
  const S = D.c13ch = { g, door: 1, to: 1, sp: 1, off: false, lamps: [], t: 0, white: new Set(), robed: [...SENT, 'corin', 'amias'], bare: false };
  // candles: one on the end of each pew, both sides of the aisle, and three on the table
  const at = []; for (let i = 0; i < 6; i++) at.push([84.7 + i * 1.14, 0.95, 15.12]); for (const x of [84.7, 85.8, 89.8, 90.9, 92, 93.1]) at.push([x, 0.95, 13.06]); at.push([82.15, 0.78, 10.72], [82.2, 0.78, 10.86]);
  const wg = new THREE.CylinderGeometry(0.022, 0.026, 1, 6), fg = new THREE.SphereGeometry(0.02, 6, 5), wi = new THREE.InstancedMesh(wg, M.wax, at.length), fi = new THREE.InstancedMesh(fg, flame, at.length), m4 = new THREE.Matrix4(); own.push(wg, fg, wi, fi); at.forEach(([x, y, z], i) => { const h = 0.1 + ((i * 37) % 11) * 0.013; wi.setMatrixAt(i, m4.makeScale(1, h, 1).setPosition(x, y + h / 2, z)); fi.setMatrixAt(i, m4.makeScale(1, 2.1, 1).setPosition(x, y + h + 0.045, z)); }); wi.frustumCulled = fi.frustumCulled = false; g.add(wi, fi);
  for (const l of W.lamps) if (Math.hypot(l.x - 81.68, l.z - 14.89) < 1.5) l.y = 3.1; // (the altar candle's light: from over it, not from inside it, where it burnt the table out)
  for (const [x, y, z] of [[86.8, 3.5, 14.6], [91.2, 3.5, 14.1]]) { const l = { x, y, z, on: true }; W.lamps.push(l); S.lamps.push(l); } // (fx gives the nearest two a pooled light: the candles' own)
  // the Cradle is the densest town there is, and it is night: the small pieces of it past a street's width are not drawn, nor their shadows (as c15_air.js does by day)
  const cull = W.cull; W.cull = function (cam, dens) { cull.call(this, cam, dens); for (const m of this.sectorMeshes || []) { const u = m.userData, b = m.geometry.boundingBox; if (!m.visible || !b) continue; const d = Math.hypot(Math.max(b.min.x - cam.x, 0, cam.x - b.max.x), Math.max(b.min.z - cam.z, 0, cam.z - b.max.z)); if (!u.big && d > (u.mid ? 95 : 52)) m.visible = false; if (u.cast) m.castShadow = d <= (u.big ? 38 : 22) && (m.castShadow || !this.def.lean); } };
  // his table, and the ledger of four hundred and six doors
  box(g, M.wood, 0.62, 0.05, 1.3, 82.1, 0.755, 11.3, own); for (const sx of [-0.25, 0.25]) for (const sz of [-0.58, 0.58]) box(g, M.wood2, 0.06, 0.73, 0.06, 82.1 + sx, 0.365, 11.3 + sz, own); for (const s of [-1, 1]) { const p = box(g, M.page, 0.32, 0.03, 0.22, 82.08, 0.8, 11.3 + s * 0.115, own); p.rotation.x = s * 0.1; } W.addCol(82.1, 11.3, 0.31, 0.65, 0, 0, 0.78);
  box(g, M.iron, 1.5, 0.03, 0.03, 81.15, 2.16, 12.3, own); // (the arm his lantern hangs from: on the table it burnt the page and him out)
  // the door, hung at the north side of the way in
  S.leaf = leaf(own, M); S.leaf.position.set(DOOR.x, 0.04, DOOR.z); g.add(S.leaf); S.mats = M; S.own = own; W.group.add(g); W.disposables.push({ dispose() { g.removeFromParent(); for (const o of own) o.dispose(); if (S.man) S.man.dispose(); } });
  D.bg.push({ age: 0, max: 1e9, done(dt) { if (D.dead) return true; S.t += dt;
    if (S.door !== S.to) S.door = S.to > S.door ? Math.min(S.to, S.door + dt * S.sp) : Math.max(S.to, S.door - dt * S.sp); S.leaf.visible = !S.off; const k = S.door * S.door * (3 - 2 * S.door); S.leaf.rotation.y = -k * 1.52; /* (it swings into the porch) */
    whiten(D, S); if (S.bier) walk(D, S, dt);
    return false; } });
  return S;
}
function bier(D, p, inst, age) {
  const S = church(D); S.off = true; const pts = p.path, len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const slab = leaf(S.own, S.mats), g = new THREE.Group(), lie = S.man = carriedPerson({ key: 'amias', kind: 'overcoat', fem: 0, old: 1, bare: true, tint: WHITE }, 'lying'); slab.rotation.z = Math.PI / 2; slab.position.set(DOOR.h / 2, 0, DOOR.w / 2); const turn = new THREE.Group(); turn.add(slab); turn.rotation.y = Math.PI / 2; turn.scale.set(0.78, 1, 0.6); lie.group.position.y = 0.24; lift(lie.group); g.add(turn, lie.group); S.g.add(g);
  S.bier = { g, pts, len, by: p.by, sp: p.speed || 1.1, d: inst ? 1e9 : (age || 0) * (p.speed || 1.1), t: 0 };
}
const SEAT = [[0.62, 0.8], [-0.62, 0.8], [0.62, -0.8], [-0.62, -0.8]];
function walk(D, S, dt) {
  const B = S.bier, end = B.len[B.len.length - 1], go = B.d < end; B.d = Math.min(end, B.d + B.sp * dt); let i = 1; while (i < B.len.length - 1 && B.len[i] < B.d) i++; const a = B.pts[i - 1], b = B.pts[i], f = (B.d - B.len[i - 1]) / ((B.len[i] - B.len[i - 1]) || 1), x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f, want = Math.atan2(b[0] - a[0], b[1] - a[1]);
  if (B.yaw === undefined) B.yaw = want; B.yaw += Math.atan2(Math.sin(want - B.yaw), Math.cos(want - B.yaw)) * Math.min(1, dt * 1.6); const c = Math.cos(B.yaw), s = Math.sin(B.yaw); B.t += dt; B.g.position.set(x, 0.98 + (go ? Math.sin(B.t * 6.6) * 0.012 : 0), z); B.g.rotation.y = B.yaw;
  B.by.forEach((id, k) => { const A = D.actors[id], n = A && A.npc; if (!n || n.dead) return; const [lx, lz] = SEAT[k]; if (!n.c13b) { n.c13b = true; n.path = null; n.follow = null; n.setCarry(null); n.h.hold = true; n.update = function (d, fast) { const h = this.h; if (h.root.visible && !fast) h.update(d); }; } n.pos.set(x + lx * c + lz * s, 0, z - lx * s + lz * c); n.h.yaw = B.yaw; n.h.crouch = false; n.h.speed = go ? B.sp : 0; });
}
// a change of clothes on the same bones (civilian.js dressAs): people who carry a bell in a white coat are not looked at twice
const WHITE = [1, 1, 0.97], change = (h, o) => { const was = h.outfit, now = dressAs(h.model, o); if (!now) return; if (was) was.free(); h.outfit = now; h.size = now.size; h.c13w = false; };
const robe1 = (S, h) => { if (!h || !h.model || S.white.has(h)) return; if (!h.outfit) change(h, playerOutfit({ outfit: 'overcoat' }, 'you', WHITE)); S.white.add(h); };
function robe(D, S) { robe1(S, D.raid.player.h); const c = D.coop; if (c) for (const o of c.list) robe1(S, o.h); } // (looked at every frame once the coat is on: a friend who joins later, or whose figure had not loaded, is in white too)
function dress(D, p) {
  const S = church(D); S.coat = true; robe(D, S);
  if (p.from === 'corin') { S.bare = true; const A = D.actors.corin, h = A && A.npc && A.npc.h; if (h && h.model) { S.white.delete(h); change(h, { kind: 'cardigan', key: 'corin', fem: 0, old: 0, bare: true, tint: [0.42, 0.42, 0.46] }); } } // (it was his: he has nothing over his jersey now)
}
// the cloth is woven dark, and by candle a white coat came out grey: one lifted copy of it, on whoever is in white (kept for the life of the page, as civilian.js keeps its own)
let CLOTH = null; const lift = (root) => root.traverse((q) => { if (!/^civilian/.test(q.name) || !Array.isArray(q.material)) return; if (!CLOTH) { CLOTH = q.material[0].clone(); CLOTH.name = 'c13_white'; CLOTH.color.setRGB(1.9, 1.86, 1.72); } q.material = [CLOTH, ...q.material.slice(1)]; });
// a man sitting is the crouch clip, which looks at the floor: his head comes up off it to whoever is across the table (not while he coughs)
const _ax = new THREE.Vector3(), _hq = new THREE.Quaternion(), _hp = new THREE.Quaternion();
function lookUp(n) { const h = n.h, b = h.bones && h.bones.head, was = h.update; if (!b || h.c13up) return; h.c13up = true; let k = 0; const last = new THREE.Quaternion(9, 0, 0, 0); h.update = function (dt) { was.call(h, dt); k += ((n.pose === 'kneel' ? 0.62 : 0) - k) * Math.min(1, dt * 2.5); if (b.quaternion.equals(last) || k < 0.01) return; b.parent.getWorldQuaternion(_hp); _ax.set(-Math.cos(h.yaw), 0, Math.sin(h.yaw)); b.quaternion.premultiply(_hp).premultiply(_hq.setFromAxisAngle(_ax, k)).premultiply(_hp.invert()); last.copy(b.quaternion); }; }
function whiten(D, S) { if (S.coat) robe(D, S); for (const id of S.robed) { const A = D.actors[id], h = A && A.npc && A.npc.h; if (!h || !h.model || S.white.has(h) || (id === 'corin' && S.bare)) continue; if (id === 'corin') change(h, { kind: 'overcoat', key: 'corin', fem: 0, old: 0, bare: true, tint: WHITE }); if (id === 'amias') { change(h, { kind: 'overcoat', key: 'amias', fem: 0, old: 1, bare: true, tint: WHITE }); lookUp(A.npc); } S.white.add(h); } for (const h of S.white) if (!h.c13w && h.model) { h.c13w = true; lift(h.model); } }
// (after the bundle's modules have all run: the director imports the campaign, which imports this)
queueMicrotask(() => {
  LEAF['c13.church'] = { keep: true, host: false, fn: (D) => { church(D); } };
  LEAF['c13.door'] = { keep: true, host: false, fn(D, p, inst) { const S = church(D); const cap = D.raid.hud && D.raid.hud.$ && D.raid.hud.$.radio; if (p.hush && !inst && cap) cap.classList.remove('on'); /* (his last line does not stand over the shut door) */ if (p.off) { S.off = true; return; } S.to = Math.max(0, Math.min(1, +p.to || 0)); S.sp = 1 / Math.max(0.05, +p.t || 0.05); if (inst || !(+p.t > 0)) S.door = S.to; } };
  LEAF['c13.bier'] = { keep: true, host: false, fn: bier };
  LEAF['c13.coat'] = { keep: true, host: false, fn: dress };
});

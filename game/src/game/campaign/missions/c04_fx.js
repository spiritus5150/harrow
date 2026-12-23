// c04's own set dressing, on EVERY device (private actions, as c14_fx.js does it; all kept, so a late guest has them too):
//   c04.bier { path, speed } the door and the man on it, carried along the path by the four in BEARERS (and `sick` is a mark on it)
//            { down } { ash } set down in the road; what the ray leaves of him
//   c04.coats { ids }        their coats are white, and look it from the window
//   c04.sing { ids }        they are singing as they go up: a plain four-line tune, two soft voices, from where they are
//   c04.room { at, pell }    the staff room: the baby in its drawer, and the boy sitting on the floor with coats over him
//            { off }         they have got their coats: the drawer is empty, the boy is on his feet
import * as THREE from 'three';
import { LEAF } from '../../director/index.js';
import { carriedPerson } from '../../civilian.js';

export const BEARERS = ['bearer1', 'bearer2', 'prue', 'hugh'];
const man = (D, id) => (D.actors[id] && D.actors[id].npc) || null, _v = new THREE.Vector3();
const box = (m, w, h, d, x, y, z) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; return q; };
// a made thing the director's props look after (and throw away with the raid)
function stand(D, group, made = [], mats = []) { group.name = 'dir-c04'; D.raid.gfx.scene.add(group); const o = { group, colliders: [], emitters: [], lights: [], update() {}, dispose() { for (const m of made) m.dispose(); if (group.parent) group.parent.remove(group); group.traverse((q) => { if (q.geometry && q.userData.own) q.geometry.dispose(); }); for (const m of mats) m.dispose(); } }; D.p.attach('carried', o); return o; }
const own = (g) => { g.traverse((q) => { if (q.isMesh) q.userData.own = true; }); return g; };

function bier(D, p, inst) {
  let S = D.c04bier;
  if (p.path) {
    if (S) return; const f = p.path, seg = [0], wood = new THREE.MeshLambertMaterial({ color: 0x3f5148 }), g = own(new THREE.Group()); g.add(box(wood, 0.86, 0.05, 2.02, 0, 0, 0), box(wood, 0.3, 0.03, 0.8, -0.2, -0.03, 0.5), box(wood, 0.3, 0.03, 0.8, 0.2, -0.03, 0.5)); own(g);
    const c = carriedPerson({ key: 'sick', kind: 'cardigan', old: 0, fem: 0 }, 'lying'); c.group.position.y = 0.23; g.add(c.group); S = D.c04bier = { g, c, wood, h: 0.8, down: false, gone: 0 }; S.o = stand(D, g, [c], [wood]);
    for (let i = 1; i < f.length; i++) seg.push(seg[i - 1] + Math.hypot(f[i][0] - f[i - 1][0], f[i][1] - f[i - 1][1])); const len = seg[seg.length - 1], sp = p.speed || 1.5; let s = inst ? len : 0, yaw = Math.atan2(f[1][0] - f[0][0], f[1][1] - f[0][1]); if (inst) yaw = Math.atan2(f[f.length - 1][0] - f[f.length - 2][0], f[f.length - 1][1] - f[f.length - 2][1]);
    const M = D.marks.sick = new THREE.Vector3(), q = [0, 0], at = (d) => { let i = 1; while (i < f.length - 1 && seg[i] < d) i++; const u = Math.max(0, Math.min(1, (d - seg[i - 1]) / (seg[i] - seg[i - 1]))); q[0] = f[i - 1][0] + (f[i][0] - f[i - 1][0]) * u; q[1] = f[i - 1][1] + (f[i][1] - f[i - 1][1]) * u; return Math.atan2(f[i][0] - f[i - 1][0], f[i][1] - f[i - 1][1]); };
    // the four keep to its corners, each a stride ahead of where the corner is, so their feet are walking and not sliding
    const tick = (dt, first) => { if (!S.down) { s = Math.min(len, s + sp * dt); let dy = at(s) - yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); yaw += Math.max(-dt * 0.8, Math.min(dt * 0.8, dy)); const go = s < len, sn = Math.sin(yaw), cs = Math.cos(yaw); g.position.set(q[0], 0.8 + (go ? Math.sin(D.simT * 6.2) * 0.012 : 0), q[1]); g.rotation.y = yaw;
      BEARERS.forEach((id, i) => { const n = man(D, id); if (!n || n.dead) return; const a = (i & 1 ? 1 : -1) * 0.62, b = i < 2 ? 0.8 : -0.8, x = q[0] + cs * a + sn * b, z = q[1] - sn * a + cs * b; n.h.hold = true; n.pose = 'stand'; if (first || !go) { n.path = null; const k = first ? 1 : Math.min(1, dt * 5); n.pos.x += (x - n.pos.x) * k; n.pos.z += (z - n.pos.z) * k; n.h.yaw = yaw; } else { const e = Math.max(0, Math.min(1.6, 1 + ((x - n.pos.x) * sn + (z - n.pos.z) * cs) * 1.5)); n.path = [{ x: x + sn * 1.4, z: z + cs * 1.4 }]; n.pi = 0; n.sp = sp * e; } if (n.net) { n.net.x = n.pos.x; n.net.z = n.pos.z; } }); }
    else { S.h = Math.max(0.05, S.h - dt * 0.62); g.position.y = S.h; } M.copy(g.position); };
    tick(0, true); D.bg.push({ age: 0, max: 1e9, done(dt) { if (D.dead) return true; tick(dt); return false; } });
    return inst ? undefined : { max: len / sp + 3, done() { return s >= len; } };
  }
  if (!S) return; if (p.down) { S.down = true; if (inst) S.h = 0.05; for (const id of BEARERS) { const n = man(D, id); if (n) n.h.hold = false; } }
  if (p.ash) { const ash = new THREE.MeshLambertMaterial({ color: 0x0b0908 }); S.c.group.traverse((q) => { if (q.isMesh) q.material = Array.isArray(q.material) ? q.material.map(() => ash) : ash; }); S.wood.color.setHex(0x100d0b); const d0 = S.o.dispose; S.o.dispose = () => { ash.dispose(); d0(); };
    // (one soft pulse where it lands, and no white screen)
    if (!inst) { _v.copy(S.g.position); _v.y += 1.6; D.raid.fx.light(_v, 0xffb070, 70, 1.5, 30); } }
}

// white has to read as white at thirty metres in the murk: the cloth on these bodies is lifted (as c14_fx.js does for the coat we wear)
let COAT = null;
function coats(D, p) { for (const id of p.ids || []) { const n = man(D, id); if (n && n.h.model) n.h.model.traverse((q) => { if (q.name !== 'civilian' || !Array.isArray(q.material)) return; if (!COAT) { COAT = q.material[0].clone(); COAT.name = 'c04_white'; COAT.color.setRGB(2.9, 2.85, 2.7); } q.material = [COAT, ...q.material.slice(1)]; }); } } // (one, for the life of the page)

const TUNE = [392, 440, 494, 440, 392, 330, 392, 294, 330, 392, 440, 392]; // (nobody's hymn: twelve plain notes)
function sing(D, p, inst) {
  if (inst) return; let t = 0, i = 0; const ids = p.ids || [];
  D.bg.push({ age: 0, max: 14, done(dt) { t -= dt; if (t > 0) return false; t = i % 4 === 3 ? 1.15 : 0.8; ids.forEach((id, k) => { const n = man(D, id); if (!n) return; const f = TUNE[i] * (k ? 1 : 0.75); D.raid.audio.whine(_v.copy(n.pos), { f0: f * 0.985, f1: f, dur: t * 1.1, vol: 0.5, max: 90, type: 'triangle', trem: 5.2 }); }); return ++i >= TUNE.length; } });
}

function room(D, p) {
  let S = D.c04room; if (p.off) { if (S) { S.on = false; S.g.visible = false; const n = man(D, 'pell'); if (n) n.h.downed = false; } return; } if (S || !p.at) return;
  const wood = new THREE.MeshLambertMaterial({ color: 0x6b4f35 }), pale = new THREE.MeshLambertMaterial({ color: 0xcfc6b2 }), coat = new THREE.MeshLambertMaterial({ color: 0x3a3f4a }), coat2 = new THREE.MeshLambertMaterial({ color: 0x5a4636 }), g = new THREE.Group(), dr = new THREE.Group();
  dr.add(box(wood, 0.82, 0.03, 0.46, 0, 0.02, 0), box(wood, 0.82, 0.2, 0.03, 0, 0.12, 0.23), box(wood, 0.82, 0.2, 0.03, 0, 0.12, -0.23), box(wood, 0.03, 0.2, 0.46, 0.41, 0.12, 0), box(wood, 0.03, 0.2, 0.46, -0.41, 0.12, 0), box(pale, 0.74, 0.08, 0.4, 0, 0.07, 0));
  const soft = (m, x, y, z, sx, sy, sz) => { const q = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), m); q.position.set(x, y, z); q.scale.set(sx, sy, sz); q.castShadow = q.receiveShadow = true; return q; }, skin = new THREE.MeshLambertMaterial({ color: 0xc89a80 });
  dr.add(soft(pale, 0.05, 0.17, 0, 0.27, 0.1, 0.13), soft(skin, -0.24, 0.2, 0, 0.085, 0.085, 0.08)); dr.position.set(...p.at); dr.rotation.y = 0.35; g.add(dr);
  const c = p.pell; g.add(soft(coat, c[0], c[1] + 0.1, c[2], 0.5, 0.17, 0.42), soft(coat2, c[0] - 0.22, c[1] + 0.12, c[2] + 0.18, 0.42, 0.13, 0.34), soft(coat, c[0] + 0.4, c[1] + 0.06, c[2] - 0.2, 0.36, 0.1, 0.3));
  own(g); stand(D, g, [], [wood, pale, coat, coat2, skin]); S = D.c04room = { g, on: true };
  if (p.shelf) { const R = D.raid, q = R.world.nearestFree(p.shelf[0], p.shelf[1]) || p.shelf; R._addProp('loot_crate', q[0], q[1], 0, R.world.floorAt(q[0], q[1], p.at[1])); } // (the last cabinet as a thing to look at, on every device; the one that opens is dropped in the same place once she has stepped aside)
  D.bg.push({ age: 0, max: 1e9, done() { if (D.dead || !S.on) return true; const n = man(D, 'pell'); if (n && !n.dead) n.h.downed = true; return false; } }); // (he sits)
}

// (after the bundle's modules have all run: the director imports the campaign, which imports this)
queueMicrotask(() => {
  LEAF['c04.bier'] = { keep: true, host: false, fn: bier }; LEAF['c04.coats'] = { keep: true, host: false, fn: coats }; LEAF['c04.sing'] = { host: false, fn: sing }; LEAF['c04.room'] = { keep: true, host: false, fn: room };});

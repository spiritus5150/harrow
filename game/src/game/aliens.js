// The machines that work beside the Tripods, and what they leave in the world. One registry (TYPES), one list
// (raid.al.list), spawn tables for every mode, and the few things that are not a machine: canisters in flight,
// embankments, and the grip a Mender has on the local player. The host (or a solo player) thinks for them; a co-op
// guest builds puppets from the rows in the host's snapshot (coop.js: w.A) and is told of canisters and banks by message.
import * as THREE from 'three';
import { bagCount, bagRemove } from './inv.js';
import { KINDS, NAMES, r1, ball, xf, shade, merge } from './alienbase.js';
import { Mender, MENDER } from './mender.js';
import { Censer, CENSER } from './censer.js';
import { Vigil } from './vigil.js';
import { Sower, SOWER } from './sower.js';
import { Listener } from './listener.js';

export { KINDS, NAMES };
export const TYPES = { mender: Mender, censer: Censer, vigil: Vigil, sower: Sower, listener: Listener };
export const ALIEN_MAX = 14; // on a map at once (a guest's snapshot rows are bounded by it)
// how many of each walk a Raid: the full 45 minutes, the Quick slice (under a quarter of the ground), and HQ Defense
export const OPEN_ALIENS = { full: { mender: 2, censer: 2, vigil: 1, sower: 1, listener: 3 }, quick: { mender: 1, censer: 1, vigil: 1, sower: 0, listener: 2 }, roam: { mender: 1, censer: 1, vigil: 1, sower: 1, listener: 2 } };
const LOOT = { // what is left in the wreck: [chance, items]
  mender: [0.7, () => [{ id: 'elec', n: 2 + Math.floor(Math.random() * 2) }, { id: 'tools', n: 1 }, ...(Math.random() < 0.5 ? [{ id: 'shard', n: 1 }] : [])], 'Mender wreck'],
  censer: [0.8, () => [{ id: 'chem', n: 2 + Math.floor(Math.random() * 3) }, { id: 'scrap', n: 2 }, { id: 'mask', n: 1 }, ...(Math.random() < 0.4 ? [{ id: 'shard', n: 1 }] : [])], 'Censer wreck'],
  vigil: [1, () => [{ id: 'elec', n: 3 }, { id: 'shard', n: 1 + Math.floor(Math.random() * 2) }, { id: 'battery', n: 1 }], 'Vigil wreck'],
  sower: [1, () => [{ id: 'scrap', n: 3 + Math.floor(Math.random() * 3) }, { id: 'chem', n: 2 }, { id: 'shard', n: 1 + Math.floor(Math.random() * 2) }], 'Sower wreck'],
  listener: [0.5, () => [{ id: 'elec', n: 1 + Math.floor(Math.random() * 2) }, ...(Math.random() < 0.3 ? [{ id: 'shard', n: 1 }] : [])], 'Listener wreckage'],
};
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
const BERM = { hx: 4.6, hz: 1.0, h: 1.55, rise: 5, max: 8 };
let bermGeo = null, bermMat = null, canGeo = null, canMat = null, weedGeo = null, weedMat = null;

export class Aliens {
  constructor(raid) { this.raid = raid; this.list = []; this.berms = []; this.cans = []; this.weeds = []; this.nextId = 0; this.grip = null; this.warned = {}; }
  // ------------------------------------------------------------ spawning
  add(kind, x, z, id, puppet) { if (!Object.hasOwn(TYPES, kind) || this.list.length >= ALIEN_MAX + 6) return null; const a = new TYPES[kind](this.raid, x, z, id === undefined ? this.nextId++ : id); if (id !== undefined) this.nextId = Math.max(this.nextId, id + 1); a.puppet = !!puppet; this.list.push(a); return a; }
  // table: { mender: 1, ... } from the level, the mission or OPEN_ALIENS
  spawn(table, rng = Math.random, clear) {
    const R = this.raid, W = R.world; if (!table || R.tutorial) return; const ps = W.playerSpawn; const far = (q, d) => Math.hypot(q.x - ps.x, q.z - ps.z) > d && (!clear || clear(q));
    for (const kind of KINDS) for (let i = 0; i < Math.min(4, table[kind] | 0); i++) { if (this.list.length >= ALIEN_MAX) return; const s = TYPES[kind].place(R, rng, far) || W.randomSpot(rng); if (s) this.add(kind, s.x, s.z); }
  }
  spawnOpen(rng, quick, roam, clear) { this.spawn(OPEN_ALIENS[roam ? 'roam' : quick ? 'quick' : 'full'], rng, clear ? (q) => clear(q, 70) : null); }
  players() { const R = this.raid, a = this._pl || (this._pl = []); a.length = 0; a.push(R.player); if (R.coop) for (const q of R.coop.list) a.push(q); return a; } // (one array, refilled: asked for every frame)
  count(kind) { let n = 0; for (const a of this.list) if (!a.dead && (!kind || a.kind === kind)) n++; return n; }
  pid(p) { const R = this.raid; if (p === R.player) return 10; if (p && p.remote && R.coop) return 10 + Math.max(0, [R.coop.net.me, ...R.coop.partners.keys()].indexOf(p.peer)); return 0; }
  heldBy(p, not) { for (const a of this.list) if (a !== not && !a.dead && a.kind === 'mender' && a.act === 3 && a.target === p) return true; return false; }

  // ------------------------------------------------------------ the world tells them things
  hear(pos, radius, strength, src) { for (const a of this.list) if (!a.dead && !a.puppet && a.stunT <= 0 && a !== src) a.hear(pos, radius, strength, src); }
  emp(p, visual) { let n = 0; for (const a of this.list) { if (a.dead || Math.hypot(a.pos.x - p.x, a.pos.z - p.z) > 36) continue; n++; if (visual) continue; if (a.kind === 'listener') a.die(); else a.stun(a.kind === 'vigil' ? 14 : 10); } return n; }
  // the player's bullet: nearest machine along the ray
  ray(o, dir, best) { let hit = null; for (const a of this.list) { if (a.dead) continue; const t = a.rayHit(o, dir, hit ? hit.t : best); if (t > 0) hit = { t, a }; } return hit; }
  netHit(id, p, dmg, who) { const a = this.list.find((x) => x.id === id); if (a && !a.dead) a.hit(p, dmg, who); }
  onDeath(a, by) {
    const R = this.raid; if (this.grip === a) this.grip = null; if (R.isGuest) return;
    R.kills[a.kind] = (R.kills[a.kind] || 0) + 1; R.kills.machine = (R.kills.machine || 0) + 1; if (a.kind === 'listener') R.kills.drone = (R.kills.drone || 0) + 1; // (a Listener is a Lantern: it counts for Lantern work too)
    if (R.ow) { const who = by && by.isPlayer ? by : R.nearestPlayer(a.pos); if (a.kind === 'listener') R.ow.credit('drone', who); if (who === R.player) { R.ow.progress('machine', 1); R.ow.award('machine', 1); } else if (who && who.remote) R.ow.net.send('kc', { k: 'machine', n: 1 }, who.peer); if (by && by.isPlayer) R.ow.warAdd('machine'); } // (a support machine a runner broke counts a little toward the week's goal, as a Tripod does: the server caps it)
    const L = LOOT[a.kind]; if (Math.random() < L[0]) R.dropLoot(a.pos.x, a.pos.z, 'alien', L[1](), L[2]); R._checkSteps();
  }
  onGrab(m, p) { const R = this.raid; if (p === R.player) this._seized(m); R.audio.play('hurt_thud', { pos: p.pos, max: 60, vol: 1 }); }
  _seized(m) { const R = this.raid, p = R.player; this.grip = m; R.hud.closePanels(); if (p.hidden) { const s = p.hidden.spot; R.x.leave(); if (s) s.burned = true; R.toast('The Mender tears your hiding place open'); } R.hud.banner('SEIZED', 'A Mender is dragging you out. Shoot it' + (p.knife && p.knife.hp > 0 ? ', or USE to cut loose' : ''), true); R.audio.play('detected_sting', { vol: 0.7 }); R.gfx.addShake(0.5); if (!this.warned.m) { this.warned.m = true; R.stock([['tomas', 'A Mender. It goes where the big ones can\'t and drags out whatever it finds. It can\'t climb. Kill it, cut it, or get up the stairs before it has you.']]); } }
  onHold(v, p) { const R = this.raid; if (p === R.player) { R.audio.play('detected_sting', { vol: 0.6, rate: 0.9 }); if (!this.warned.v) { this.warned.v = true; R.stock([['wren', 'Runner, look up. That\'s a Vigil. While you stand in its light every machine in the district knows where you are. Get a roof over you.']]); } } }

  // ------------------------------------------------------------ canisters and the black smoke
  lob(ax, az, bx, bz, net) {
    const R = this.raid; if (this.cans.length >= 6) return; if (!canGeo) { canGeo = shade(xf(ball(0.24, 8, 6), 0, 0, 0, 0, 0, 0, 1, 1, 1.5)); canMat = new THREE.MeshBasicMaterial({ color: 0x0c0a0a }); }
    const m = new THREE.Mesh(canGeo, canMat); m.position.set(ax, 2, az); R.gfx.scene.add(m); this.cans.push({ m, ax, az, bx, bz, t: 0 });
    R.audio.thud(_a.set(ax, 2, az), { max: 260, rate: 1.6, vol: 0.8 }); R.audio.whine(_a.set(bx, 3, bz), { f0: 1900, f1: 520, dur: CENSER.flight, max: 150, vol: 0.7 }); R.fx.dust(_a.set(ax, 1.6, az), 1.2, 6, 0.2);
    if (!net && R.coop && !R.isGuest) R.coop.send('al', { k: 'c', a: [r1(ax), r1(az)], b: [r1(bx), r1(bz)] });
  }
  _cans(dt) {
    const R = this.raid; for (let i = this.cans.length - 1; i >= 0; i--) { const c = this.cans[i]; c.t += dt; const k = Math.min(1, c.t / CENSER.flight); c.m.position.set(c.ax + (c.bx - c.ax) * k, 2 + (0.3 - 2) * k + Math.sin(k * Math.PI) * 17, c.az + (c.bz - c.az) * k); c.m.rotation.x += dt * 9;
      if (Math.random() < dt * 30) R.fx.smoke.spawn(c.m.position.x, c.m.position.y, c.m.position.z, 0, 0.2, 0, 0.7, 1.4, 0.05, 0.05, 0.05, 0.6, 1.2, 0, 0.4);
      if (k >= 1) { R.gfx.scene.remove(c.m); this.cans.splice(i, 1); R.x.pall({ x: c.bx, z: c.bz }); } }
  }

  // ------------------------------------------------------------ embankments and red weed
  canBerm(x, z, yaw) {
    const R = this.raid, W = R.world; if (this.berms.length >= BERM.max || !W.onRoad(x, z) || !W.navFree(x, z)) return false; const near = (q, d) => !!q && Math.hypot(q.x - x, q.z - z) < d;
    // the whole length of the bank, not only its middle, has to lie in the open: one thrown at a corner went in through the wall of the house beside the road
    if (yaw !== undefined) { const c = Math.cos(yaw), s = Math.sin(yaw); for (const t of [-1, -0.5, 0.5, 1]) { const px = x + c * (BERM.hx + 0.8) * t, pz = z - s * (BERM.hx + 0.8) * t; if (W.isIndoor(px, pz) || W.blocked(px, pz, 0.7)) return false; } }
    if ((W.hqs || []).some((h) => near(h, (h.hs || 20) + 30)) || R.useSites.some((u) => near(u, 16)) || (W.extracts || []).some((e) => near(e, 22)) || (R.steps || []).some((st) => near(st.at, 18)) || near(W.playerSpawn, 30) || W.loot.some((c) => (c.quest || c.mark) && near(c, 8))) return false;
    if (this.berms.some((b) => near(b, SOWER.apart))) return false; for (const p of this.players()) if (near(p.pos, SOWER.clear)) return false; for (const v of R.rivals) if (!v.dead && near(v.pos, 7)) return false;
    return true;
  }
  berm(x, z, yaw, net, done, age = 0) { // (age: seconds it has already stood, for someone who joins late: its weed is that much grown)
    const R = this.raid, W = R.world; if (this.berms.length >= BERM.max + 2) return;
    if (!bermGeo) { // thrown earth: a few rough heaps run together (faceted on purpose), wider at the foot than the collider so nothing shows a gap
      const lump = (sx, sy, sz, ox, oz, k) => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + Math.sin(x * 9.1 + z * 5.3 + k) * 0.13 + Math.sin(y * 13.7 + x * 4.1 + k * 2) * 0.1 + Math.sin(z * 21.3 + k) * 0.05; p.setXYZ(i, ox + x * sx * n, Math.max(-0.12, y) * sy * n * (1 - 0.25 * Math.abs(x)), oz + z * sz * n); } g.computeVertexNormals(); return g; };
      bermGeo = merge([lump(BERM.hx * 0.72, BERM.h * 1.14, BERM.hz * 1.9, 0.3, 0, 1), lump(BERM.hx * 0.5, BERM.h * 0.9, BERM.hz * 2.1, -2.5, 0.2, 2.3), lump(BERM.hx * 0.46, BERM.h * 0.98, BERM.hz * 1.8, 2.7, -0.15, 4.1), lump(1.0, 0.55, 0.9, -1.2, 1.7, 5), lump(0.8, 0.42, 0.8, 1.9, -1.6, 7)], 0.3); bermMat = new THREE.MeshStandardMaterial({ color: 0x40342b, roughness: 1, vertexColors: true, flatShading: true }); }
    const m = new THREE.Mesh(bermGeo, bermMat); m.position.set(x, 0, z); m.rotation.y = yaw; m.castShadow = true; m.receiveShadow = true; m.scale.y = done ? 1 : 0.05; R.gfx.scene.add(m);
    // solid from the first moment (nobody is standing there: canBerm), and closed to the path-finder
    const col = W.addCol(x, z, BERM.hx, BERM.hz, yaw, 0, BERM.h, 0); if (W.nav) { const c = col, N = W.N, off = W.navOff, Rr = 0.38, ex = Math.abs(c.hx * c.c) + Math.abs(c.hz * c.s) + Rr, ez = Math.abs(c.hx * c.s) + Math.abs(c.hz * c.c) + Rr; for (let i = Math.floor(c.x - ex + off); i <= Math.floor(c.x + ex + off); i++) for (let j = Math.floor(c.z - ez + off); j <= Math.floor(c.z + ez + off); j++) { if (i < 0 || j < 0 || i >= N || j >= N) continue; const px = i + 0.5 - off - c.x, pz = j + 0.5 - off - c.z, lx = px * c.c - pz * c.s, lz = px * c.s + pz * c.c; if (Math.abs(lx) < c.hx + Rr && Math.abs(lz) < c.hz + Rr) W.nav[i + j * N] = 1; } }
    this.berms.push({ x, z, yaw, m, e: done ? BERM.rise : 0, t0: R.time - age }); this.weed(x, z, 8, age);
    if (!done) { R.audio.thud(_a.set(x, 1, z), { max: 300, rate: 0.8, vol: 1 }); R.fx.dust(_a.set(x, 0.4, z), 4, 16, 0.35); if (Math.hypot(R.player.pos.x - x, R.player.pos.z - z) < 70) R.toast('A Sower has thrown a bank across the road'); }
    if (!net && R.coop && !R.isGuest) R.coop.send('al', { k: 'b', x: r1(x), z: r1(z), y: Math.round(yaw * 100) / 100 });
  }
  // red weed: the world grows it if it knows how (world.seedWeed); otherwise a stain of it is laid here
  weed(x, z, r, age = 0) {
    const R = this.raid, W = R.world; if (W.seedWeed) { W.seedWeed(x, z, r, age); return; } if (this.weeds.length >= 12) return;
    if (!weedGeo) { weedGeo = new THREE.CircleGeometry(1, 11); weedGeo.rotateX(-Math.PI / 2); const p = weedGeo.attributes.position; for (let i = 1; i < p.count; i++) { const k = 0.7 + Math.abs(Math.sin(i * 2.7)) * 0.45; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } weedMat = new THREE.MeshStandardMaterial({ color: 0x5c1014, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); }
    const m = new THREE.Mesh(weedGeo, weedMat); m.position.set(x, 0.04, z); m.scale.set(r, 1, r * 0.8); m.rotation.y = x * 1.3 + z; m.receiveShadow = true; R.gfx.scene.add(m); this.weeds.push(m);
  }

  // ------------------------------------------------------------ co-op
  rows() { return this.list.slice(0, ALIEN_MAX + 6).map((a) => a.netRow()); }
  net(rows) { for (const s of rows.slice(0, ALIEN_MAX + 6)) { if (!Array.isArray(s) || s.length < 8 || !s.every((v) => typeof v === 'number' && isFinite(v))) continue; let a = this.list.find((x) => x.id === s[0]); if (!a) { if (s[5] === 32 || !KINDS[s[1]] || s[0] < 0 || s[0] > 9999) continue; a = this.add(KINDS[s[1]], s[2], s[3], s[0] | 0, true); if (!a) continue; a.pos.y = s[6]; a.yaw = s[4]; } if (a.puppet) a.netS = s; } }
  // messages: a canister in the air, a bank raised, a guest's knife (host), what already stands when someone joins
  onNet(d, from) {
    const R = this.raid, co = R.coop; if (!d || typeof d !== 'object' || !co) return; const n = (v) => (typeof v === 'number' && isFinite(v) ? Math.max(-9999, Math.min(9999, v)) : 0);
    if (d.k === 'cut') { const who = co.partners.get(from); if (!co.isHost || !who) return; const m = this.list.find((a) => a.id === (d.id | 0)); if (m && m.kind === 'mender' && m.act === 3 && m.target === who) m.cut(); return; }
    if (co.isHost || from !== co.hostPeer) return;
    if (d.k === 'c' && Array.isArray(d.a) && Array.isArray(d.b)) this.lob(n(d.a[0]), n(d.a[1]), n(d.b[0]), n(d.b[1]), true);
    else if (d.k === 'b') { const x = n(d.x), z = n(d.z); if (!this.berms.some((b) => Math.hypot(b.x - x, b.z - z) < 2)) this.berm(x, z, n(d.y), true, !!d.d, d.d ? Math.max(0, Math.min(3600, n(d.a))) : 0); }
    else if (d.k === 'p') { const x = n(d.x), z = n(d.z); if (R.x.clouds.length < 24 && !R.x.clouds.some((c) => c.pall && Math.hypot(c.x - x, c.z - z) < 2)) R.x.pall({ x, z }, Math.max(0, Math.min(60, n(d.e)))); }
  }
  sendInit(to) { const R = this.raid; for (const b of this.berms) to('al', { k: 'b', x: r1(b.x), z: r1(b.z), y: Math.round(b.yaw * 100) / 100, d: 1, a: Math.max(0, Math.round(R.time - b.t0)) }); for (const c of R.x.clouds) if (c.pall) to('al', { k: 'p', x: r1(c.x), z: r1(c.z), e: Math.round(c.e) }); }
  // host change: whoever is left thinks for them now (or stops)
  setPuppet(v) { for (const a of this.list) { a.puppet = v; a.netS = null; if (!v) { a.target = null; a.job = null; a.act = 0; a.aux = 0; a.wind = 0; a.aim = null; a.weak = false; a.dest = null; a.path = null; a.goal = null; } } } // (a puppet only ever copied `act`: whatever that act was in the middle of — a tube wound up, a maw open, a runner held — lived on the old host, so every kind starts its loop again)

  // ------------------------------------------------------------ frame
  update(dt) {
    const R = this.raid, p = R.player; for (const a of this.list) a.update(dt); this._cans(dt);
    for (const b of this.berms) if (b.e < BERM.rise) { b.e += dt; const k = Math.min(1, b.e / BERM.rise); b.m.scale.y = 0.05 + 0.95 * k * (2 - k); if (Math.random() < dt * 12) R.fx.dust(_a.set(b.x + (Math.random() - 0.5) * 6, 0.3, b.z + (Math.random() - 0.5) * 2), 1.5, 3, 0.35); }
    // a Mender's grip on me: leashed to it until it dies, lets go, or I cut loose
    let m = this.grip; this.gripCd = (this.gripCd || 0) - dt; if (!m && this.gripCd <= 0) { for (const a of this.list) if (a.kind === 'mender' && a.puppet && !a.dead && a.act === 3 && a.victim() === p) { this._seized(a); m = a; break; } }
    if (m) {
      if (m.dead || m.act !== 3 || m.victim() !== p || p.dead || p.caged || p.grabbed) { this.grip = null; if (!p.dead && !p.caged && !p.grabbed) R.toast(m.dead ? 'It is dead. You are loose.' : 'It lets go'); return; }
      const dx = p.pos.x - m.pos.x, dz = p.pos.z - m.pos.z, d = Math.hypot(dx, dz) || 1; if (d > MENDER.leash && (!m.puppet || d < 6)) { /* (a puppet still catching up with the host's copy does not yank me across the street) */ const k = MENDER.leash / d; _b.copy(p.pos); p.pos.x = m.pos.x + dx * k; p.pos.z = m.pos.z + dz * k; R.world.collide(p.pos, 0.35, p.pos.y, 1.7); /* (at the height I am at: hauled along a landing, I am not stopped by the wall of the shop below) */ }
      R.input.toggles.sprint = false; R.hud.warn(p.knife && p.knife.hp > 0 ? 'A MENDER HAS YOU — SHOOT IT, OR USE TO CUT LOOSE' : 'A MENDER HAS YOU — SHOOT IT', 0.4, true);
      if (p.knife && p.knife.hp > 0 && (R.input.consume('interact') || R.input.held.interact)) { R.input.held.interact = false; p.knife.hp--; R.audio.play('cloth_move', { vol: 1 }); R.audio.play('impact_alien', { pos: m.pos, max: 40 }); R.toast(p.knife.hp > 0 ? 'You cut yourself loose' : 'You cut yourself loose. The blade is done.'); R.hud.dirty = true; if (m.puppet) { R.coop.send('al', { k: 'cut', id: m.id }, R.coop.hostPeer); this.gripCd = 2; } else m.cut(); this.grip = null; }
    }
  }
  dispose() { const sc = this.raid.gfx.scene; for (const a of this.list) a.dispose(); for (const b of this.berms) sc.remove(b.m); for (const c of this.cans) sc.remove(c.m); for (const w of this.weeds) sc.remove(w); this.list = []; this.berms = []; this.cans = []; this.weeds = []; }
  clear() { this.dispose(); this.grip = null; }
}
// carried for the black smoke: one mask is so many seconds of breath
export function maskUse(p) { if (bagCount(p.bag, 'mask') > 0) { bagRemove(p.bag, 'mask', 1); return true; } return false; }

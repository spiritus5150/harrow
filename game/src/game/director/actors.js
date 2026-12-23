// Scripted actors: a Tripod (any caste or boss) that does only what its script tells it, named people on the survivor
// rig, and support machines walked from place to place. A scripted Tripod is a real one (same model, gait, eye, beam,
// horn and wreck) with its thinking switched off: tripod.js calls `sc.drive` where its AI would have run, and while
// `tame` is set nothing it does can hurt a runner. It is in raid.tripods, so a co-op guest sees it through the ordinary
// snapshot row (place, heading, eye, beam, bow); only the things a row cannot say are sent as director messages.
import * as THREE from 'three';
import { Tripod } from '../tripod.js';
import { Human } from '../character.js';
import { npcOutfit, carriedPerson } from '../civilian.js';
import { carried, CARRIED } from '../setprops.js';
import { openingsOf } from '../probepath.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3();
const CAGE = new THREE.Vector3();

export class TripodCtl {
  constructor(D, T, name) {
    this.D = D; this.T = T; this.name = name; this.look = new THREE.Vector3(T.pos.x, 0, T.pos.z + 20); this.hasLook = false; this.lookRef = null; this.low = false; this.sink = -1; this.lethal = false;
    this.path = null; this.pi = 0; this.spd = 0; this.turn = 0.7; this.face = null; this.fire = null; this.rz = null; this.st = null; this.ord = 0; this.crowd = null; this.arm = false; this.radK0 = T.radK;
    T.sc = this; T.tame = true; T.scSink = -1; T.target = null; T.fix = null; T.heed = null; T.ans = null; T.hasMem = false; T.listenT = 0; T.suspicion = 0;
  }
  // called by Tripod.update in place of perception, state logic and steering
  drive(T, dt) {
    const D = this.D, raid = D.raid, k = T.k; T.tame = !this.lethal; T.scSink = this.sink; T.t = 9; T.suspicion = 0;
    if (this.lookRef !== null && D.pt(this.lookRef, _v)) { this.look.copy(_v); this.hasLook = true; }
    // ---- walking a path, or turning on the spot to face something
    let moveTo = null, speed = this.spd || 2.6 * k;
    if (this.path) { const wp = this.path[this.pi], last = this.pi === this.path.length - 1, d = Math.hypot(wp.x - T.pos.x, wp.z - T.pos.z); if (d < (last ? 1.6 : 4.5 * k)) { if (last) this.path = null; else this.pi++; } else moveTo = wp; }
    if (T.attack === 'charge' || T.attack === 'fire') speed *= 0.25;
    if (this.erratic) { speed *= 0.55 + 0.75 * Math.abs(Math.sin(raid.time * 0.7 + T.id)); T.yaw += Math.sin(raid.time * 1.9 + T.id) * 0.45 * dt; } // (a hand that does not know the levers)
    if (T.dark) { T.emit.emissiveIntensity = 0; T.eyeMat.emissiveIntensity = 0; }
    if (moveTo) { const dx = moveTo.x - T.pos.x, dz = moveTo.z - T.pos.z; let dy = Math.atan2(dx, dz) - T.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); T.yaw += THREE.MathUtils.clamp(dy, -dt * this.turn, dt * this.turn); T.speed += (speed * Math.max(0.15, Math.cos(dy)) - T.speed) * Math.min(1, dt * 1.2); }
    else { T.speed *= 1 - Math.min(1, dt * 1.5); if (this.face !== null && D.pt(this.face, _v)) { let dy = Math.atan2(_v.x - T.pos.x, _v.z - T.pos.z) - T.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); T.yaw += THREE.MathUtils.clamp(dy, -dt * this.turn, dt * this.turn); if (Math.abs(dy) < 0.04 && !this.faceHold) this.face = null; } }
    T.vel.set(Math.sin(T.yaw) * T.speed, 0, Math.cos(T.yaw) * T.speed); T.pos.x += T.vel.x * dt; T.pos.z += T.vel.z * dt;
    // ---- the ray: at a point, a person, a building, or drawn across a crowd
    const F = this.fire;
    if (F) {
      let ok = false; if (F.crowd) ok = F.crowd.sweepPoint(_v); if (!ok) ok = D.pt(F.ref, _v); if (ok) _v.y = 0;
      if (F.mode === 'charge') { F.t -= dt; T.attack = 'charge'; T.attackP = 1 - Math.max(0, F.t) / F.t0; if (ok) T.beamPt.copy(_v); this.look.copy(T.beamPt); this.hasLook = true; if (F.t <= 0) { F.mode = 'fire'; F.t = F.dur; T.attack = 'fire'; raid.gfx.addShake(0.25); this.lethal = !!F.lethal; T.tame = !this.lethal; } }
      else { F.t -= dt; if (ok) { _w.set(_v.x - T.beamPt.x, 0, _v.z - T.beamPt.z); const d = _w.length(), sp = F.sweep * dt; if (d > 0.01) T.beamPt.addScaledVector(_w, Math.min(1, sp / d)); } this.look.copy(T.beamPt); this.hasLook = true; T._beam(dt); if (F.t <= 0) this.ceaseFire(); }
    }
    // ---- bringing a building down (the same two ways the hunting machine has: burn it from where it stands, or tread on it)
    const Z = this.rz;
    if (Z) { const b = Z.b; if (b.razed) { this.ceaseFire(); this.rz = null; }
      else if (Z.mode === 'aim') { Z.t -= dt; T.attack = 'charge'; T.attackP = 1 - Math.max(0, Z.t) / 2.6; T.beamPt.set(b.x, 0, b.z); this.look.set(b.x, b.h * 0.5, b.z); this.hasLook = true; if (Z.t <= 0) { Z.mode = 'burn'; Z.t = 2.4; T.attack = 'fire'; raid.gfx.addShake(0.25); } }
      else if (Z.mode === 'burn') { Z.t -= dt; T.beamPt.set(b.x + Math.sin(raid.time * 3.1) * b.hx * 0.5, 0, b.z + Math.cos(raid.time * 2.3) * b.hz * 0.5); this.look.copy(T.beamPt); T._beam(dt); if (Z.t <= 0) { this.ceaseFire(); this.rz = null; raid.razeBuilding(b, T); } }
      else if (Z.mode === 'walk') { if (Math.hypot(b.x - T.pos.x, b.z - T.pos.z) < 10.5 * k && !this.path) { Z.mode = 'stomp'; this.stompAt(b.x, b.z, true); raid.razeWarn(b, T); raid.audio.play('tripod_charge', { pos: T.pos, max: 300, jitter: 0, rate: 0.8 }); } }
      else if (Z.mode === 'stomp' && !this.st) { this.rz = null; raid.razeBuilding(b, T); } }
    // ---- a foot brought down on a spot
    const S = this.st; if (S) { if (!S.leg) { if (T.legs.every((L) => L.stepT < 0)) { let L = T.legs[0], bd = 1e9; for (const q of T.legs) { const dd = Math.hypot(q.foot.x - S.x, q.foot.z - S.z); if (dd < bd) { bd = dd; L = q; } } L.from.copy(L.foot); L.to.set(S.x, 0, S.z); L.stepT = 0; L.dur = 1.4; L.rz = S.roof; T.lastStep = 0; S.leg = L; } } else if (S.leg.stepT < 0) this.st = null; }
    // ---- a collector's arm goes down for whoever the crowd is giving up
    if (T.tents) { const at = this.crowd && this.crowd.liftAt; if (at) { T.tents[0].speed = 16 * k; T.tents[0].setGoal(at); this.arm = true; } else if (this.arm) { T.tents[0].setGoal(null); this.arm = false; } }
  }
  ceaseFire() { const T = this.T, A = this.D.raid.audio; if (T.attack === 'fire' || T.beam.visible) { T.beam.visible = false; T.beamLight.intensity = 0; A.stopLoop('beam' + T.id, 0.15); A.play('tripod_beam_end', { pos: T.beamPt, max: 200 }); } T.attack = 'idle'; T.attackP = 0; this.fire = null; this.lethal = false; T.tame = true; }
  stompAt(x, z, roof) { const T = this.T, dx = x - T.pos.x, dz = z - T.pos.z, d = Math.hypot(dx, dz), m = 15 * T.k; if (d > m) { x = T.pos.x + dx / d * m; z = T.pos.z + dz / d * m; } this.st = { x, z, roof: !!roof, leg: null }; }
  walk(pts, speed, turn) { this.path = pts; this.pi = 0; this.spd = speed || 0; this.turn = turn || 0.7; this.face = null; return ++this.ord; }
  // put it somewhere at once, standing square (a skip, or a spawn)
  place(x, z, yaw) { const T = this.T; T.pos.x = x; T.pos.z = z; if (yaw !== undefined) T.yaw = yaw; T.speed = 0; T.vel.set(0, 0, 0); for (let i = 0; i < 3; i++) { const L = T.legs[i]; L.stepT = -1; T._ideal(i, L.foot); L.foot.y = 0; } this.path = null; }
  arrive() { const p = this.path; if (!p) return; const e = p[p.length - 1], a = p.length > 1 ? p[p.length - 2] : this.T.pos; this.place(e.x, e.z, Math.hypot(e.x - a.x, e.z - a.z) > 0.5 ? Math.atan2(e.x - a.x, e.z - a.z) : this.T.yaw); }
  // where it should stand and what it should look at to put its eye to a building: the opening nearest `side` (a point, a compass letter, or nothing: nearest to the machine)
  loom(B, side) {
    const D = this.D, W = D.raid.world, T = this.T, ind = W.indoor.find((e) => e.b === B) || B; let sx = T.pos.x, sz = T.pos.z;
    if (typeof side === 'string' && 'nsew'.includes(side) && side.length === 1) { const v = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[side]; sx = B.x + v[0] * 60; sz = B.z + v[1] * 60; } else if (side !== undefined && side !== null && D.pt(side, _v)) { sx = _v.x; sz = _v.z; }
    let ops = []; try { ops = openingsOf(W, ind).ops; } catch (e) { ops = []; } let best = null, bd = 1e9; for (const o of ops) { const d = Math.hypot(o.ox - sx, o.oz - sz); if (d < bd) { bd = d; best = o; } }
    const off = Math.max(15 * T.k, 11 * T.k * (this.radK0 || 1) + 4);
    if (best) return { x: best.x + best.nx * off, z: best.z + best.nz * off, lx: best.x, ly: 1.2, lz: best.z };
    const dx = sx - B.x, dz = sz - B.z, d = Math.hypot(dx, dz) || 1, r = Math.max(B.hx, B.hz); return { x: B.x + dx / d * (r + off), z: B.z + dz / d * (r + off), lx: B.x + dx / d * r, ly: 1.2, lz: B.z + dz / d * r };
  }
  // the fall: where it lies at the end of it, with nothing shown (a skip)
  static fallen(T, raid) { if (T.landed) return; T.deadT = 5; T.pos.addScaledVector(T.fallDir, 7.2); T.pos.y = 2.6 * T.k; T.hull.position.copy(T.pos); T.hull.rotation.set(0.9, T.yaw, 0.45, 'YXZ'); T._legsOnly(); T.emit.emissiveIntensity = 0; T.eyeMat.emissiveIntensity = 0; T.landed = true; raid.world.addCol(T.pos.x, T.pos.z, 3.4 * T.k, 4.2 * T.k, T.yaw, 0, 4.5 * T.k, 0); if (!T.noCore) raid.spawnCore(T); }
  // back to its own mind
  release(hunt) { const T = this.T, R = this.D.raid; if (T.sc !== this) return; this.ceaseFire(); T.sc = null; T.tame = false; T.scSink = -1; T.low = false; if (T.tents && this.arm) T.tents[0].setGoal(null); if (T.state === 'dead') return; T.state = 'patrol'; T.t = 0; T.nextNode = R.world.nearestNode(T.pos.x, T.pos.z); T.node = T.nextNode; T.prevNode = null; T.attackT = 2;
    if (hunt) { const who = R.nearestPlayer(T.pos); T.target = who; T.lastKnown.copy(who.pos); T.suspicion = 1; T.lostT = 0; T.setState('hunt'); } }
}
// make a machine for a script (host or solo), or take one the mission already has
export function spawnTripod(D, name, id, p, x, z, yaw) {
  const R = D.raid, T = new Tripod(R, { x, z, links: [] }, { id, type: p.caste === 'gleaner' ? 'gleaner' : 'pyre', boss: p.boss === true ? true : typeof p.boss === 'string' ? p.boss : undefined }); if (p.boss === true) T.isMatriarch = true;
  if (T.tents) { T.caught = Math.max(0, Math.min(T.model.captives.length, p.caught | 0)); T.probe.t = 1e9; T.grab.cd = 1e9; }
  const C = new TripodCtl(D, T, name); C.place(x, z, yaw); T.state = p.mood && ['patrol', 'investigate', 'search', 'hunt'].includes(p.mood) ? p.mood : 'patrol'; T.hymnT = 1e9; T.noCore = !p.core; R.tripods.push(T); if (R.coop) R.coop.sendLate(T, 't'); return C;
}
export function captureTripod(D, name, T) { if (T.sc || T.state === 'dead') return T.sc || null; if (T._razeEnd) T._razeEnd(5); if (T.tents) { T._release(true); T._probeEnd(0); } const A = D.raid.audio; T.beam.visible = false; T.beamLight.intensity = 0; A.stopLoop('beam' + T.id, 0.15); T.attack = 'idle'; T.state = 'patrol'; return new TripodCtl(D, T, name); }
export function cagePoint(T, out) { if (T.model && T.model.cages && T.model.cages[0]) { out.copy(T.model.cages[0].center).applyMatrix4(T.hull.matrixWorld); return true; } out.copy(T.pos); out.y -= 2; return true; }
export { CAGE };

// ---------------------------------------------------------------- people
// A named person on the survivor rig. Not a combatant: machines and crews do not see them, nothing damages them, and
// they die only when the script says so. Every device simulates its own copy from the same orders (the host sends a
// position once a second to keep them honest).
const TINT = { grey: [0.5, 0.5, 0.56], brown: [0.58, 0.5, 0.46], green: [0.46, 0.52, 0.5], pale: [0.72, 0.76, 0.62], red: [0.62, 0.36, 0.32], blue: [0.38, 0.46, 0.62] };
export class Npc {
  constructor(D, id, p, x, z, yaw) {
    const R = D.raid; this.D = D; this.raid = R; this.id = id; this.name = p.name || ''; this.h = new Human(R.gfx.scene, { tint: Array.isArray(p.tint) ? p.tint : TINT[p.tint] || TINT.grey, weapon: p.weapon || undefined, outfit: npcOutfit(R.mission, id, p) }); this.pos = this.h.pos; this.pos.set(x, R.world.floorAt(x, z, 0), z); this.h.yaw = yaw || 0;
    this.path = null; this.pi = 0; this.sp = 0; this.pose = p.pose || 'stand'; this.dead = false; this.follow = null; this.fT = 0; this.face = null; this.carry = null; this.wave = 0; this.goal = null; this.ord = 0; this.stuck = 0; this.net = null;
    if (p.carry) this.setCarry(p.carry);
  }
  setCarry(kind) { if (this.carry) { this.carry.parent.remove(this.carry); if (this.carryProp) { this.D.p.detach(this.carryProp); this.carryProp = null; } else this.carry.geometry.dispose(); this.carry = null; } this.h.hold = !!kind && !['handbell', 'lantern', 'stick', 'boathook', 'loudhailer'].includes(kind); if (!kind) return;
    if (kind === 'child') { const c = this.carryProp = carriedPerson({ key: this.id + '_child', kind: 'child' }, 'arms', 0.56); this.D.p.attach('carried', c); this.h.root.add(c.group); c.hold('arms', this.h); this.carry = c.group; return; }
    if (CARRIED.includes(kind)) { const c = this.carryProp = carried(kind); this.D.p.attach('carried', c); c.group.position.set(0.24, kind === 'stretcher' ? 0.9 : 1.02, 0.3); this.h.root.add(c.group); this.carry = c.group; return; } /* (the made things of game/setprops.js: handbell, loudhailer, shell, boathook, sack, bale, pack, stretcher, grate, bollard, lantern, stick) */ const g = new THREE.BoxGeometry(0.42, 0.3, 0.3), m = new THREE.Mesh(g, this.D.propMat()); m.castShadow = true; m.position.set(0, 1.05, 0.32); this.h.root.add(m); this.carry = m; }
  // sy given (npc.walk straight: true): no nav at all, a straight line to the very place, the floor under the feet as it goes (a ramp or a slab the grid has no cells on)
  go(x, z, speed, inst, sy) { const W = this.raid.world, st = sy !== undefined, f = (!st && W.nearestFree(x, z)) || [x, z]; this.follow = null; if (inst) { this.pos.set(f[0], W.floorAt(f[0], f[1], st ? sy : 0), f[1]); this.path = null; return ++this.ord; } this.path = (!st && W.findPath(this.pos.x, this.pos.z, f[0], f[1], 6000)) || [{ x: f[0], z: f[1] }]; this.pi = 0; this.sp = speed; this.goal = { x: f[0], z: f[1], y: st ? sy : 0 }; if (this.pose !== 'crouch') this.pose = 'stand'; return ++this.ord; }
  arrive() { if (this.goal && this.path) { const W = this.raid.world; this.pos.set(this.goal.x, W.floorAt(this.goal.x, this.goal.z, this.goal.y || 0), this.goal.z); this.path = null; } }
  // carried by something that moves (npc.ride): fixed to a set prop or another person, sitting or lying (on the back, head behind, middle over the place), on every device; no feet, no corrections from the host
  setRide(p) { const h = this.h; if (!p) { if (!this.ride) return; this.ride = null; h.downed = false; h.root.rotation.x = 0; if (this.net) { this.net.x = this.pos.x; this.net.z = this.pos.z; } return; } this.path = null; this.follow = null; this.ord++; this.ride = p; h.downed = p.pose === 'sit'; h.root.rotation.order = 'YXZ'; h.root.rotation.x = p.pose === 'lie' ? -Math.PI / 2 : 0; }
  _ride(dt, fast) { const Q = this.ride, D = this.D, h = this.h, E = D.p.by[Q.on]; let yaw = 0; if (E) { _v.copy(E.o.group.position); yaw = E.o.group.rotation.y; } else { const A = D.actors[Q.on]; if (!A || A.npc === this || !D.pt(Q.on, _v)) { this.setRide(null); return false; } yaw = D.yawOf(Q.on); }
    const s = Math.sin(yaw), c = Math.cos(yaw); h.yaw = yaw + Q.yaw; const f = Q.pose === 'lie' ? 0.85 : Q.pose === 'sit' ? 0.3 : 0, up = Q.pose === 'lie' ? 0.16 : Q.pose === 'sit' ? -0.42 : 0; /* (y is what they lie or sit ON: the body's axis is a hand above it, a sitter's feet are a seat below it) */ this.pos.set(_v.x + c * Q.dx + s * Q.dz + Math.sin(h.yaw) * f, _v.y + Q.y + up, _v.z - s * Q.dx + c * Q.dz + Math.cos(h.yaw) * f); h.speed = 0; h.sprint = h.crouch = h.aiming = h.alert = false; h.pitch = 0;
    const lp = this.raid.player.pos, cam = this.raid.gfx.camera.position; this.near = Math.hypot(lp.x - this.pos.x, lp.z - this.pos.z); h.root.visible = Math.min(this.near, Math.hypot(cam.x - this.pos.x, cam.z - this.pos.z)) < 170; if (h.root.visible && !fast) h.update(dt); return true; }
  die() { if (this.dead) return; if (this.ride) this.setRide(null); this.dead = true; this.path = null; this.follow = null; this.h.die(); }
  update(dt, fast) {
    const h = this.h, W = this.raid.world, D = this.D, lp = this.raid.player; if (this.dead) { if (!fast) h.update(dt); return; }
    let moved = 0; if (this.ride && this._ride(dt, fast)) return;
    // escort: keep a few paces behind whoever it follows, re-planning now and then; stop short rather than crowd them
    const F = this.follow; if (F && D.pt(F.ref, _v)) { const d = Math.hypot(_v.x - this.pos.x, _v.z - this.pos.z); this.fT -= dt; if (d > F.dist * 1.5 && this.fT <= 0) { this.fT = 0.7; const y = D.yawOf(F.ref), tx = _v.x - Math.sin(y) * F.dist * 0.8 + Math.cos(y) * F.side, tz = _v.z - Math.cos(y) * F.dist * 0.8 - Math.sin(y) * F.side, f = W.nearestFree(tx, tz) || [_v.x, _v.z]; this.path = W.findPath(this.pos.x, this.pos.z, f[0], f[1], 3500) || [{ x: f[0], z: f[1] }]; this.pi = 0; this.sp = d > 9 ? 5.6 : d > 4.5 ? 4.2 : 2.2; } else if (d < F.dist) this.path = null; if (d > 60 && F.snap !== false) { const f = W.nearestFree(_v.x + 1.5, _v.z + 1.5); if (f) { this.pos.set(f[0], 0, f[1]); this.path = null; } } }
    if (this.path) { if (this.pi >= this.path.length) this.path = null; else { const wp = this.path[this.pi], dx = wp.x - this.pos.x, dz = wp.z - this.pos.z, d = Math.hypot(dx, dz); if (d < 0.5) this.pi++; else { const sp = this.pose === 'crouch' ? Math.min(this.sp, 1.7) : this.sp; const ox = this.pos.x, oz = this.pos.z; this.pos.x += dx / d * sp * dt; this.pos.z += dz / d * sp * dt; moved = sp; let dy = Math.atan2(dx, dz) - h.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); h.yaw += dy * Math.min(1, dt * 8); W.collide(this.pos, 0.36, this.pos.y, 1.7);
      // simple avoidance: not through the runner, and if something has it pinned, skip on to the next corner
      const ax = this.pos.x - lp.pos.x, az = this.pos.z - lp.pos.z, ad = Math.hypot(ax, az); if (ad < 0.8 && ad > 1e-3) { this.pos.x += ax / ad * (0.8 - ad); this.pos.z += az / ad * (0.8 - ad); }
      if (Math.hypot(this.pos.x - ox, this.pos.z - oz) < sp * dt * 0.25) { this.stuck += dt; if (this.stuck > 1.2) { this.stuck = 0; this.pi++; } } else this.stuck = 0; } } }
    else if (this.face !== null && D.pt(this.face, _v)) { let dy = Math.atan2(_v.x - this.pos.x, _v.z - this.pos.z) - h.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); h.yaw += dy * Math.min(1, dt * 5); }
    if (this.net) { const k = Math.min(1, dt * 2), dx = this.net.x - this.pos.x, dz = this.net.z - this.pos.z; if (dx * dx + dz * dz > 64) { this.pos.x = this.net.x; this.pos.z = this.net.z; this.path = null; } else if (!this.path) { this.pos.x += dx * k; this.pos.z += dz * k; } }
    const fy = this.air ? this.pos.y : W.floorAt(this.pos.x, this.pos.z, this.pos.y); /* (air: held up by a machine, tripod.lift: no falling between one frame and the next) */ this.pos.y = this.pos.y > fy ? Math.max(fy, this.pos.y - 12 * dt) : fy;
    h.crouch = this.pose === 'crouch' || this.pose === 'kneel' || this.pose === 'cower'; h.speed += (moved - h.speed) * Math.min(1, dt * 10); if (h.speed < 0.05) h.speed = 0; h.sprint = moved > 5; h.alert = false; h.aiming = false;
    // waving: no clip for it, so the chest swings and the body lifts (read at a distance, which is where it is seen from)
    if (this.wave > 0) { this.wave -= dt; h.pitch = -0.5 + Math.sin(this.raid.time * 9) * 0.25; h.aiming = true; } else h.pitch = this.pose === 'cower' ? 0.7 : 0;
    const dp = Math.hypot(lp.pos.x - this.pos.x, lp.pos.z - this.pos.z), cam = this.raid.gfx.camera.position, dc = Math.hypot(cam.x - this.pos.x, cam.z - this.pos.z); this.near = dp; h.root.visible = Math.min(dp, dc) < 170; if (h.root.visible && !fast) h.update(dt);
  }
  dispose() { this.setCarry(null); this.h.dispose(); }
}

// a support machine walked by the script: it goes where it is told and otherwise stands (its own thinking never runs)
export function scriptAlien(a) { a.goTo = null; a.sc = (self, dt) => { const g = self.goTo; if (g) { if (self.walkTo(dt, g.x, g.z, g.sp, 1.4)) self.goTo = null; } else self.speed = 0; }; return a; }

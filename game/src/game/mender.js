// MENDER — the machines' hands. A low five-legged scuttler with a knot of working tentacles under its shell. It puts
// stunned and damaged Tripods back on their feet, picks over their wrecks, and goes where a Tripod cannot: through a
// door, across a ground floor, to whoever is hiding, sleeping or lying hurt inside — and hauls them out by the ankle
// towards the nearest machine. It cannot climb: an upper floor is out of its reach. Shoot it, or cut yourself loose.
import * as THREE from 'three';
import { Mats } from '../core/assets.js';
import { Alien, xf, merge, ball, cyl, limb, geo, mesh } from './alienbase.js';

export const MENDER = { hp: 90, walk: 3.2, chase: 4.7, drag: 2.3, see: 16, smell: 9, downed: 30, grab: 1.7, reach: 3.8, leash: 1.8, hold: 25, shake: 30, mend: 0.012, mendCap: 0.85, wake: 1.5, call: 120 };
const LEGS = [0.62, 1.85, Math.PI, -1.85, -0.62]; // two forward, two amidships, one behind
const body = () => merge([xf(ball(1, 14, 9), 0, 0.82, 0, 0, 0, 0, 0.78, 0.36, 0.95), xf(ball(1, 10, 7), 0, 1.02, -0.3, 0, 0, 0, 0.42, 0.26, 0.5), xf(ball(1, 10, 7), 0, 0.7, 0.72, 0, 0, 0, 0.4, 0.24, 0.34), ...LEGS.map((a) => xf(ball(0.2, 8, 6), Math.sin(a) * 0.62, 0.74, Math.cos(a) * 0.72))]);
const joints = () => merge([xf(cyl(0.3, 0.42, 0.22, 10), 0, 0.5, 0.1), xf(cyl(0.16, 0.16, 0.5, 8), 0, 0.72, 1.0, Math.PI / 2, 0, 0)], 0.4);
const eyes = () => merge([xf(ball(0.09, 8, 6), 0, 0.74, 1.06), xf(ball(0.07, 8, 6), 0.17, 0.72, 1.0), xf(ball(0.07, 8, 6), -0.17, 0.72, 1.0), xf(cyl(0.05, 0.05, 0.9, 6), 0, 1.16, -0.3, 0, 0, Math.PI / 2)], 1);
const leg = () => merge([limb(0, 0, 0, 0.5, 0.42, 0, 0.085), xf(ball(0.12, 8, 6), 0.5, 0.42, 0), limb(0.5, 0.42, 0, 1.02, -0.72, 0, 0.06), xf(cyl(0.03, 0.1, 0.14, 6), 1.02, -0.72, 0)], 0.45);
const arm = () => merge([limb(0, 0, 0, 0, -0.14, 0.42, 0.05), limb(0, -0.14, 0.42, 0, -0.3, 0.86, 0.036), limb(0, -0.3, 0.86, 0, -0.2, 1.18, 0.022)], 0.5);

export class Mender extends Alien {
  constructor(raid, x, z, id) {
    super(raid, 'mender', x, z, id, { hp: MENDER.hp, r: 0.95, cy: 0.75 }); this.rad = 0.5; this.reT = Math.random(); this.target = null; this.job = null; this.holdT = 0; this.coolT = 0; this.taken = 0; this.callT = 0; this.smellT = 0; this.stride = 0;
    const g = this.group; g.add(mesh(geo('m_body', body), Mats.alien_hull), mesh(geo('m_joint', joints), Mats.alien_joint), mesh(geo('m_eye', eyes), this.emit, false));
    this.legs = LEGS.map((a) => { const l = mesh(geo('m_leg', leg), Mats.alien_joint); l.position.set(Math.sin(a) * 0.62, 0.74, Math.cos(a) * 0.72); l.userData.a = a - Math.PI / 2; g.add(l); return l; });
    this.arms = [-0.2, -0.07, 0.07, 0.2].map((x) => { const m = mesh(geo('m_arm', arm), Mats.alien_joint, false); m.position.set(x, 0.52, 0.2); g.add(m); return m; });
  }
  static place(raid, rng, far) { return raid.world.randomSpot(rng, (q) => far(q, 60)); }
  victim() { return this.puppet ? (this.raid.coop ? this.raid.coop.targetFor(this.aux) : null) : this.target; }
  hear(pos, radius, strength) { if (this.act === 0 && strength >= 1 && Math.hypot(pos.x - this.pos.x, pos.z - this.pos.z) < 40) { this.job = { k: 'look', x: pos.x, z: pos.z, t: 10 }; } }
  onHit() { if (this.act === 3 && this.maxHp - this.hp - this.hp0 >= MENDER.shake) this.release(8); } // hurt enough, it lets go
  onStun() { this.release(4); }
  release(cool = 6) { if (this.act === 3 || this.act === 4) { this.act = 0; } this.target = null; this.aux = 0; this.coolT = Math.max(this.coolT, cool); this.job = null; }
  // a knife through the tentacles (host): it lets go and reels
  cut() { if (this.dead) return; this.release(10); this.stun(5); this.hp -= 25; if (this.hp <= 0) this.die(); }
  _pickVictim() {
    const R = this.raid, W = R.world; let best = null, bd = 1e9; if (this.coolT > 0) return null;
    for (const p of R.al.players()) {
      if (p.dead || p.safe || p.caged || p.grabbed || p.pos.y > 1.5 || (p.remote && !p.net) || W.hqAt(p.pos.x, p.pos.z)) continue; /* (nor does it go in over a compound's walls) */ if (R.al.heldBy(p, this)) continue; const d = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
      const hid = p.hidden || (p.remote && p.concealed && !p.inWeed); /* (in a hiding place: weed is not one) */ const lim = p.downed ? MENDER.downed : hid ? MENDER.smell : MENDER.see; if (d > lim) continue;
      if (!p.downed && !hid && (!p.indoor || !W.los(this.pos.x, 0.9, this.pos.z, p.pos.x, p.pos.y + 1, p.pos.z))) { if (d < 12 && this.callT <= 0 && W.los(this.pos.x, 0.9, this.pos.z, p.pos.x, p.pos.y + 1, p.pos.z)) { this.callT = 6; R.audio.whine(this.pos, { f0: 900, f1: 1500, dur: 0.5, type: 'square', trem: 30, max: 90, vol: 0.5 }); R.noise(p.pos, 90, 1, this); } continue; } // in the open you are the Tripods' business: it only tells them
      if (d < bd) { bd = d; best = p; } }
    return best;
  }
  _pickJob() {
    const R = this.raid; let best = null, bd = 160;
    for (const T of R.tripods) { if (T.state === 'dead') continue; if (T._alHp === undefined) T._alHp = T.hp; const hurt = !T.arm && T.hp < T._alHp * 0.7; if (T.state !== 'stunned' && !hurt) continue; const d = Math.hypot(T.pos.x - this.pos.x, T.pos.z - this.pos.z) * (T.state === 'stunned' ? 0.5 : 1); if (d < bd) { bd = d; best = T; } }
    if (best) return { k: 'mend', T: best };
    bd = 120; for (const T of R.tripods) { if (T.state !== 'dead' || T._alStripped) continue; const d = Math.hypot(T.pos.x - this.pos.x, T.pos.z - this.pos.z); if (d < bd) { bd = d; best = T; } }
    if (best) return { k: 'strip', T: best, t: 20 };
    const s = R.world.randomSpot(Math.random, (q) => Math.hypot(q.x - this.pos.x, q.z - this.pos.z) < 90) || R.world.randomSpot(Math.random); return { k: 'look', x: s.x, z: s.z, t: 30 };
  }
  think(dt) {
    const R = this.raid, M = MENDER; this.coolT -= dt; this.callT -= dt; this.reT -= dt;
    if (this.act === 3) { // hauling someone out
      const p = this.target; this.holdT -= dt; const d = p ? Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z) : 0;
      this.highT = p && p.pos.y > 1.5 ? (this.highT || 0) + dt : 0; // it cannot climb: a runner who gets up a stair and stays up a second is out of its arms
      if (!p || p.dead || p.safe || p.caged || p.grabbed || this.holdT <= 0 || d > 9 || (p.remote && !p.net) || this.highT > 1 || R.world.hqAt(p.pos.x, p.pos.z)) { this.highT = 0; this.release(12); return; }
      let T = null, bd = 1e9; for (const t of R.tripods) { if (t.state === 'dead' || t.state === 'stunned') continue; const dd = Math.hypot(t.pos.x - this.pos.x, t.pos.z - this.pos.z) * (t.type === 'gleaner' ? 0.6 : 1); if (dd < bd) { bd = dd; T = t; } }
      if (!this.dragTo || this.reT <= 0) { this.reT = 2; const n = T && bd < 150 && !this.noWay ? T.pos : R.world.nearestNode(this.pos.x, this.pos.z); this.dragTo = { x: n.x, z: n.z }; this.noWay = this.noWay || !!(this.goal && !this.path); } // (no way to the machine: out into the street will do)
      if (T && Math.hypot(T.pos.x - this.pos.x, T.pos.z - this.pos.z) < 14) { T.hear(p.pos, 2); T.lastKnown.copy(p.pos); this.release(15); return; } // delivered: the big one takes it from here
      if (d < M.leash + 0.8) this.walkTo(dt, this.dragTo.x, this.dragTo.z, M.drag, 2); else this.speed = 0;
      if (this.callT <= 0) { this.callT = 3; R.noise(p.pos, M.call, 1, this); R.audio.whine(this.pos, { f0: 700, f1: 1300, dur: 0.4, type: 'square', trem: 24, max: 90, vol: 0.5 }); }
      return;
    }
    if (this.reT <= 0) { this.reT = 0.6; const v = this._pickVictim(); if (v) { if (this.target !== v) R.audio.whine(this.pos, { f0: 1400, f1: 500, dur: 0.35, type: 'sawtooth', max: 70, vol: 0.5 }); this.target = v; this.act = 4; } else if (this.act === 4) { this.act = 0; this.target = null; } else if (!this.job || (this.job.k === 'look' && this.t % 5 < 0.6)) { const j = this._pickJob(); if (j.k !== 'look' || !this.job) this.job = j; } this._people(); }
    if (this.act === 4) { // closing on someone it has found
      const p = this.target; if (!p || p.dead || p.pos.y > 1.5 || R.world.hqAt(p.pos.x, p.pos.z)) { this.act = 0; this.target = null; return; }
      if (this.walkTo(dt, p.pos.x, p.pos.z, M.chase, p.hidden || (p.remote && p.concealed && !p.inWeed) ? M.reach : M.grab)) { /* (its arms go in under a car or into a bin after you) */ this.act = 3; this.holdT = M.hold; this.hp0 = this.maxHp - this.hp; this.callT = 0; this.reT = 0; this.dragTo = null; this.noWay = false; this.goal = null; this.aux = R.al.pid(p); R.al.onGrab(this, p); }
      return;
    }
    const j = this.job; if (!j) { this.speed = 0; return; }
    if (j.k === 'look') { j.t -= dt; if (this.walkTo(dt, j.x, j.z, M.walk, 2) || j.t <= 0) this.job = null; this.act = 0; return; }
    const T = j.T; if ((j.k === 'mend' && T.state === 'dead') || (j.k === 'mend' && T.state !== 'stunned' && (T.arm || T.hp >= T._alHp * M.mendCap))) { this.job = null; this.act = 0; return; }
    if (!this.walkTo(dt, T.pos.x, T.pos.z, M.chase, j.k === 'mend' ? 7 : 5)) { this.act = 1; return; }
    this.act = 2; // at work: sparks, and the thing gets better
    if (j.k === 'mend') { if (T.state === 'stunned') T.t -= dt * M.wake; else T.hp = Math.min(T._alHp * M.mendCap, T.hp + T._alHp * M.mend * dt); }
    else { j.t -= dt; if (j.t <= 0) { T._alStripped = true; this.job = null; this.act = 0; } }
  }
  // AI crews are afraid of it too: they break off, and one that lets it get close is whipped
  _people() { const R = this.raid; for (const v of R.rivals) { if (v.dead || v.caged || v.grabbed || v.pos.y > 1.5) continue; const d = Math.hypot(v.pos.x - this.pos.x, v.pos.z - this.pos.z); if (d < 2) R.damageHuman(v, 14, { type: 'stomp', from: this }); else if (d < 11 && v.state !== 'flee' && v.state !== 'combat' && R.world.los(this.pos.x, 0.9, this.pos.z, v.pos.x, 1.2, v.pos.z)) v.flee(this.pos); } }
  onAct(act) { if (act === 4) this.raid.audio.whine(this.pos, { f0: 1400, f1: 500, dur: 0.35, type: 'sawtooth', max: 70, vol: 0.5 }); }
  pose(dt) {
    const g = this.group, A = this.raid.audio, st = this.stunT > 0, work = this.act === 2, drag = this.act === 3; this.stride += this.speed * dt * 2.6;
    g.position.set(this.pos.x, this.pos.y + (st ? -0.32 : Math.sin(this.stride * 2) * 0.03 + (work ? Math.sin(this.t * 9) * 0.02 : 0)), this.pos.z); g.rotation.set(st ? 0.12 : 0, this.yaw, st ? 0.2 : 0);
    for (let i = 0; i < 5; i++) { const l = this.legs[i], ph = this.stride + i * 2.51, s = Math.sin(ph); l.rotation.set(0, l.userData.a + (st ? 0 : s * 0.3), st ? 0.5 : Math.max(0, Math.cos(ph)) * 0.22 * Math.min(1, this.speed)); }
    for (let i = 0; i < 4; i++) { const m = this.arms[i], k = work || drag ? 1 : 0.25; m.rotation.set(st ? 0.6 : Math.sin(this.t * (work ? 11 : 2.2) + i * 1.7) * 0.35 * k - (drag ? 0.3 : 0), Math.sin(this.t * (work ? 7 : 1.3) + i) * 0.3 * k + (drag ? Math.PI : 0), 0); }
    this.emit.emissive.setHex(st ? 0x10181c : drag || this.act === 4 ? 0xff3a22 : work ? 0xffe9b0 : 0x9a7bff);
    if (st) return; this.tickT = (this.tickT || 0) - dt * (this.speed > 0.3 ? this.speed : 0); if (this.tickT <= 0 && this.speed > 0.3) { this.tickT = 0.55; A.whine(this.pos, { nz: 1, n0: 3800, n1: 2400, nt: 'bandpass', q: 6, dur: 0.045, max: 38, vol: 0.5 }); }
    if (work) { this.wT = (this.wT || 0) - dt; if (this.wT <= 0) { this.wT = 0.5 + Math.random() * 0.6; _p.set(this.pos.x + Math.sin(this.yaw) * 1.1, 0.7, this.pos.z + Math.cos(this.yaw) * 1.1); this.raid.fx.sparks(_p, 6, [0.7, 0.85, 1]); A.whine(_p, { f0: 190, f1: 230, type: 'sawtooth', nz: 0.5, n0: 5200, nt: 'highpass', dur: 0.3, max: 70, vol: 0.45 }); } }
  }
}
const _p = new THREE.Vector3();

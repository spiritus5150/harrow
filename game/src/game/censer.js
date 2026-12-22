// CENSER — the smoke-thrower. A squat carriage on four short legs with a fat launching tube on its back. Where a
// Tripod has lost someone, or where it sees or hears people itself, it lobs a canister that bursts into heavy black
// smoke: it pools in streets and ground floors and chokes whoever breathes it (extras.js: the Pall). The smoke does not
// climb: an upper floor or high ground is clean air. A Tripod walking through blows it away with steam. A cloth mask
// buys seconds. The machine is slow, and its tube must rise and glow before each shot.
import * as THREE from 'three';
import { Mats } from '../core/assets.js';
import { Alien, xf, merge, ball, cap, cyl, limb, geo, mesh } from './alienbase.js';

export const CENSER = { hp: 140, walk: 1.5, see: 45, hear: 90, min: 10, max: 110, wind: 1.7, cool: 16, flight: 2.4, palls: 5 };
const HIPS = [[0.62, 0.75], [-0.62, 0.75], [0.62, -0.75], [-0.62, -0.75]];
const body = () => merge([xf(cap(0.52, 1.1, 8), 0, 0.88, 0, Math.PI / 2, 0, 0, 1.25, 1, 0.8), xf(ball(0.3, 8, 6), 0.42, 1.28, -0.62), xf(ball(0.3, 8, 6), -0.42, 1.28, -0.62), xf(ball(0.3, 8, 6), 0, 1.36, -0.9), ...HIPS.map((h) => xf(ball(0.24, 8, 6), h[0], 0.78, h[1]))]);
const dark = () => merge([xf(cyl(0.3, 0.3, 1.36, 8), 0, 1.02, 0.25, 0, 0, Math.PI / 2), xf(cyl(0.2, 0.34, 0.3, 8), 0, 0.5, 0.2)], 0.4);
const tube = () => merge([xf(cyl(0.3, 0.36, 2.0, 10), 0, 0, 0.8, Math.PI / 2, 0, 0), xf(cyl(0.4, 0.4, 0.16, 10), 0, 0, 1.78, Math.PI / 2, 0, 0), xf(cyl(0.42, 0.42, 0.3, 10), 0, 0, -0.1, Math.PI / 2, 0, 0)], 0.45);
const ring = () => merge([xf(cyl(0.44, 0.44, 0.08, 10), 0, 0, 0.3, Math.PI / 2, 0, 0), xf(cyl(0.38, 0.38, 0.06, 10), 0, 0, 1.1, Math.PI / 2, 0, 0), xf(ball(0.12, 8, 6), 0, 0.18, -0.2)], 1);
const leg = () => merge([limb(0, 0, 0, 0.34, -0.2, 0, 0.11), limb(0.34, -0.2, 0, 0.42, -0.74, 0, 0.09), xf(cyl(0.1, 0.2, 0.1, 7), 0.42, -0.74, 0)], 0.45);

export class Censer extends Alien {
  constructor(raid, x, z, id) {
    super(raid, 'censer', x, z, id, { hp: CENSER.hp, r: 1.2, cy: 1.0 }); this.rad = 0.8; this.cd = 6 + Math.random() * 6; this.wind = 0; this.aim = null; this.heardT = 0; this.heardP = new THREE.Vector3(); this.reT = 0; this.dest = null; this.stride = 0; this.elev = 0.6; this.kick = 0;
    const g = this.group; g.add(mesh(geo('c_body', body), Mats.alien_hull), mesh(geo('c_dark', dark), Mats.alien_joint));
    this.tube = new THREE.Group(); this.tube.position.set(0, 1.5, 0.25); this.tube.add(mesh(geo('c_tube', tube), Mats.alien_joint), mesh(geo('c_ring', ring), this.emit, false)); g.add(this.tube);
    this.legs = HIPS.map((h) => { const l = mesh(geo('c_leg', leg), Mats.alien_joint); l.position.set(h[0], 0.78, h[1]); l.userData.a = h[0] > 0 ? 0 : Math.PI; g.add(l); return l; });
  }
  static place(raid, rng, far) { return raid.world.randomSpot(rng, (q) => q.road && far(q, 90)) || raid.world.randomSpot(rng, (q) => far(q, 90)); }
  hear(pos, radius, strength, src) { if (strength < 1 || (src && src.quiet)) return; const d = Math.hypot(pos.x - this.pos.x, pos.z - this.pos.z); if (d < Math.min(CENSER.hear, radius * 0.7)) { this.heardP.set(pos.x, 0, pos.z); this.heardT = 8; } }
  onStun() { this.wind = 0; this.aim = null; }
  // where to put the next canister, if anywhere
  _target() {
    const R = this.raid, W = R.world, C = CENSER; const ok = (x, z) => { const d = Math.hypot(x - this.pos.x, z - this.pos.z); return d > C.min && d < C.max; };
    for (const p of R.al.players()) { if (p.dead || p.safe || p.caged || p.concealed || (p.remote && !p.net)) continue; const d = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z); if (d < C.see * R.x.sightMul && d > C.min && W.los(this.pos.x, 1.6, this.pos.z, p.pos.x, p.pos.y + 1, p.pos.z) && !R.x.blocks(this.pos.x, 1.6, this.pos.z, p.pos.x, p.pos.y + 1, p.pos.z)) return p.pos; }
    for (const T of R.tripods) { if (T.state !== 'search' && !(T.state === 'hunt' && T.lostT > 1.5)) continue; if (ok(T.lastKnown.x, T.lastKnown.z)) return T.lastKnown; } // someone has gone to ground: smoke them out
    if (this.heardT > 0 && ok(this.heardP.x, this.heardP.z)) return this.heardP;
    return null;
  }
  think(dt) {
    const R = this.raid, C = CENSER; this.cd -= dt; this.heardT -= dt; this.reT -= dt;
    if (this.act === 1) { // the tube is up: everyone nearby can hear what is coming
      this.speed = 0; this.wind -= dt; const a = this.aim; if (!a) { this.act = 0; this.wind = 0; return; } /* (nothing to aim at: stand down rather than fire blind) */ let dy = Math.atan2(a.x - this.pos.x, a.z - this.pos.z) - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += THREE.MathUtils.clamp(dy, -dt * 2.5, dt * 2.5);
      if (this.wind <= 0) { this.act = 0; this.cd = C.cool + Math.random() * 4; this.kick = 1; const sx = this.pos.x + Math.sin(this.yaw) * 1.2, sz = this.pos.z + Math.cos(this.yaw) * 1.2; R.al.lob(sx, sz, a.x + (Math.random() - 0.5) * 3, a.z + (Math.random() - 0.5) * 3); R.noise(this.pos, 120, 1, this); this.heardT = 0; }
      return;
    }
    if (this.cd <= 0 && this.reT <= 0) { this.reT = 0.8; const t = R.x.clouds.filter((c) => c.pall).length < C.palls ? this._target() : null; if (t && !R.x.clouds.some((c) => c.pall && Math.hypot(c.x - t.x, c.z - t.z) < 9)) { this.aim = { x: t.x, z: t.z }; this.act = 1; this.wind = C.wind; R.audio.whine(this.pos, { f0: 120, f1: 520, type: 'sawtooth', nz: 0.3, n0: 400, n1: 1800, dur: C.wind, max: 150, vol: 0.7 }); return; } }
    // otherwise keep near the nearest Tripod, a street behind it
    if (!this.dest || this.reT <= -6 || Math.hypot(this.dest.x - this.pos.x, this.dest.z - this.pos.z) < 3) { this.reT = Math.max(this.reT, 0); let T = null, bd = 400; for (const t of R.tripods) { if (t.state === 'dead') continue; const d = Math.hypot(t.pos.x - this.pos.x, t.pos.z - this.pos.z); if (d < bd) { bd = d; T = t; } }
      if (T && bd > 45) { const n = R.world.nearestNode(T.pos.x - Math.sin(T.yaw) * 30, T.pos.z - Math.cos(T.yaw) * 30); this.dest = { x: n.x, z: n.z }; } else { const n = R.world.nearestNode(this.pos.x, this.pos.z), l = n.links && n.links.length ? n.links[Math.floor(Math.random() * n.links.length)] : null, m = (typeof l === 'number' ? R.world.nodes[l] : l) || n; this.dest = { x: m.x, z: m.z }; } }
    this.walkTo(dt, this.dest.x, this.dest.z, C.walk, 2.5);
  }
  onAct(act) { if (act === 1) this.raid.audio.whine(this.pos, { f0: 120, f1: 520, type: 'sawtooth', nz: 0.3, n0: 400, n1: 1800, dur: CENSER.wind, max: 150, vol: 0.7 }); }
  pose(dt) {
    const g = this.group, st = this.stunT > 0, up = this.act === 1; this.stride += this.speed * dt * 3.2; this.kick = Math.max(0, this.kick - dt * 2.5);
    this.elev += ((st ? 0.1 : up ? 0.95 : 0.5) - this.elev) * Math.min(1, dt * 3); this.tube.rotation.x = -this.elev; this.tube.position.z = 0.25 - this.kick * 0.35;
    g.position.set(this.pos.x, this.pos.y + (st ? -0.2 : Math.abs(Math.sin(this.stride)) * 0.04), this.pos.z); g.rotation.set(-this.kick * 0.12, this.yaw, st ? 0.12 : 0);
    for (let i = 0; i < 4; i++) { const l = this.legs[i], ph = this.stride + (i === 0 || i === 3 ? 0 : Math.PI); l.rotation.set(0, l.userData.a + Math.sin(ph) * 0.35 * (i < 2 ? 1 : -1) * (l.userData.a ? -1 : 1), st ? -0.3 : Math.max(0, Math.cos(ph)) * 0.2 * Math.min(1, this.speed)); }
    this.emit.emissive.setHex(st ? 0x10181c : up ? 0xff5a1e : this.cd < 4 ? 0xb06a2a : 0x5a8c3a); this.emit.emissiveIntensity = up ? 3.2 + Math.sin(this.t * 30) * 1.4 : 1.5;
    if (!st && this.speed > 0.2) { this.tickT = (this.tickT || 0) - dt; if (this.tickT <= 0) { this.tickT = 0.9; this.raid.audio.whine(this.pos, { f0: 70, f1: 45, type: 'sine', nz: 0.5, n0: 300, nt: 'lowpass', dur: 0.16, max: 60, vol: 0.6 }); } }
  }
}

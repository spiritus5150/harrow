// SOWER — the digger. A long segmented crawler that works its way along the roads, stops, opens its maw and throws
// up an embankment of earth across the carriageway, seeding the red weed in the spoil. Each bank it raises is a road
// you came in by that you will not go out by (and a wall to crouch behind). It does not fight; hurt, it calls. Its
// armour is thick except while it digs: the open maw takes double.
import * as THREE from 'three';
import { Mats } from '../core/assets.js';
import { Alien, xf, merge, ball, cyl, limb, geo, mesh } from './alienbase.js';

export const SOWER = { hp: 240, walk: 1.7, first: 14, every: 30, dig: 6, banks: 4, apart: 28, clear: 12, call: 140 };
const SEG = [[0, 1.0, 1.15, 0.95], [0, 0.95, -0.35, 1.05], [0, 0.85, -1.85, 0.85]];
const body = () => merge([...SEG.map((s) => xf(ball(1, 12, 8), s[0], s[1], s[2], 0, 0, 0, s[3], s[3] * 0.72, 0.95)), xf(ball(1, 10, 6), 0, 1.45, -0.35, 0, 0, 0, 0.5, 0.3, 0.7), xf(cyl(0.5, 0.82, 0.9, 10), 0, 0.72, 2.0, Math.PI / 2, 0, 0)]);
const dark = () => merge([xf(cyl(0.6, 0.6, 0.3, 10), 0, 0.95, 0.4, Math.PI / 2, 0, 0), xf(cyl(0.62, 0.62, 0.3, 10), 0, 0.9, -1.1, Math.PI / 2, 0, 0), ...[1, -1].flatMap((s) => [1.15, -0.35, -1.85].map((z) => xf(ball(0.24, 8, 6), s * 0.8, 0.62, z)))], 0.4);
const glow = () => merge([xf(ball(0.3, 8, 6), 0.36, 1.5, 0.1), xf(ball(0.3, 8, 6), -0.36, 1.5, 0.1), xf(ball(0.34, 8, 6), 0, 1.56, -0.7), xf(ball(0.26, 8, 6), 0.3, 1.36, -1.6), xf(ball(0.26, 8, 6), -0.3, 1.36, -1.6), xf(cyl(0.4, 0.4, 0.12, 10), 0, 0.72, 2.42, Math.PI / 2, 0, 0)], 1);
const jaw = () => merge([limb(0, 0, 0, 0, -0.1, 0.9, 0.14), xf(cyl(0.02, 0.16, 0.5, 6), 0, -0.14, 1.2, Math.PI / 2, 0, 0)], 0.45);
const leg = () => merge([limb(0, 0, 0, 0.5, -0.1, 0, 0.13), limb(0.5, -0.1, 0, 0.62, -0.56, 0, 0.1), xf(cyl(0.12, 0.22, 0.1, 7), 0.62, -0.56, 0)], 0.45);

export class Sower extends Alien {
  constructor(raid, x, z, id) {
    super(raid, 'sower', x, z, id, { hp: SOWER.hp, r: 1.7, cy: 1.0 }); this.rad = 1.0; this.sowT = SOWER.first + Math.random() * 8; this.digT = 0; this.dest = null; this.banks = 0; this.callT = 0; this.stride = 0; this.open = 0;
    const g = this.group; g.add(mesh(geo('s_body', body), Mats.alien_hull), mesh(geo('s_dark', dark), Mats.alien_joint), mesh(geo('s_glow', glow), this.emit, false));
    this.jaws = [0, 2.094, -2.094].map((a) => { const j = mesh(geo('s_jaw', jaw), Mats.alien_joint, false); j.position.set(Math.sin(a) * 0.5, 0.72 + Math.cos(a) * 0.5, 2.3); j.userData.a = a; g.add(j); return j; });
    this.legs = [1, -1].flatMap((s) => [1.15, -0.35, -1.85].map((z) => { const l = mesh(geo('s_leg', leg), Mats.alien_joint); l.position.set(s * 0.8, 0.62, z); l.userData.a = s > 0 ? 0 : Math.PI; g.add(l); return l; }));
  }
  static place(raid, rng, far) { return raid.world.randomSpot(rng, (q) => q.road && far(q, 100)) || raid.world.randomSpot(rng, (q) => far(q, 100)); }
  onHit() { if (this.callT <= 0) { this.callT = 8; this.raid.noise(this.pos, SOWER.call, 1, this); this.raid.audio.whine(this.pos, { f0: 90, f1: 60, type: 'sawtooth', trem: 9, dur: 1.4, max: 220, vol: 0.9 }); } }
  onStun() { this.act = 0; this.weak = false; }
  think(dt) {
    const R = this.raid, W = R.world, S = SOWER; this.callT -= dt;
    if (this.act === 1) { // digging: planted, maw open
      this.speed = 0; this.digT -= dt; this.weak = true; if (this.digT <= 0) { this.act = 0; this.weak = false; this.banks++; this.sowT = S.every + Math.random() * 10; R.al.berm(this.pos.x + Math.sin(this.yaw) * 3.4, this.pos.z + Math.cos(this.yaw) * 3.4, this.yaw); }
      return;
    }
    this.sowT -= dt; if (this.sowT <= 0) { this.sowT = 5; const bx = this.pos.x + Math.sin(this.yaw) * 3.4, bz = this.pos.z + Math.cos(this.yaw) * 3.4; if (this.banks < S.banks && this.speed > 0.5 && R.al.canBerm(bx, bz, this.yaw)) { this.act = 1; this.digT = S.dig; R.audio.whine(this.pos, { f0: 55, f1: 38, type: 'sawtooth', nz: 0.8, n0: 500, n1: 180, nt: 'lowpass', dur: S.dig, max: 170, vol: 0.9 }); return; } }
    if (!this.dest || Math.hypot(this.dest.x - this.pos.x, this.dest.z - this.pos.z) < 4) { const n = W.nodes[Math.floor(Math.random() * W.nodes.length)] || W.randomSpot(Math.random); this.dest = { x: n.x, z: n.z }; }
    this.walkTo(dt, this.dest.x, this.dest.z, S.walk, 3);
  }
  onAct(act) { if (act === 1) this.raid.audio.whine(this.pos, { f0: 55, f1: 38, type: 'sawtooth', nz: 0.8, n0: 500, n1: 180, nt: 'lowpass', dur: SOWER.dig, max: 170, vol: 0.9 }); }
  pose(dt) {
    const g = this.group, st = this.stunT > 0, dig = this.act === 1; this.stride += this.speed * dt * 2.4; this.open += ((dig ? 1 : 0) - this.open) * Math.min(1, dt * 3);
    g.position.set(this.pos.x + (dig ? (Math.random() - 0.5) * 0.04 : 0), this.pos.y + (st ? -0.15 : 0), this.pos.z); g.rotation.set(dig ? 0.16 : 0, this.yaw, st ? 0.1 : Math.sin(this.stride) * 0.03);
    for (let i = 0; i < 6; i++) { const l = this.legs[i], ph = this.stride + (i % 3) * 2.1 + (i > 2 ? Math.PI : 0); l.rotation.set(0, l.userData.a + Math.sin(ph) * 0.3 * (l.userData.a ? 1 : -1), st ? -0.25 : Math.max(0, Math.cos(ph)) * 0.18 * Math.min(1, this.speed)); }
    for (const j of this.jaws) { const a = j.userData.a, o = 0.15 + this.open * 0.75 + (dig ? Math.sin(this.t * 14 + a) * 0.08 : 0); j.rotation.set(-Math.cos(a) * o, Math.sin(a) * o, 0); }
    this.emit.emissive.setHex(st ? 0x180808 : 0xff2a18); this.emit.emissiveIntensity = dig ? 2.6 + Math.sin(this.t * 12) * 0.9 : 1.1;
    if (dig && Math.random() < dt * 10) { _p.set(this.pos.x + Math.sin(this.yaw) * 3.2, 0.3, this.pos.z + Math.cos(this.yaw) * 3.2); this.raid.fx.dust(_p, 1.6, 4, 0.3); }
    if (!st && !dig && this.speed > 0.2) { this.tickT = (this.tickT || 0) - dt; if (this.tickT <= 0) { this.tickT = 1.3; this.raid.audio.whine(this.pos, { f0: 48, f1: 40, type: 'sawtooth', nz: 0.5, n0: 260, nt: 'lowpass', dur: 0.5, max: 80, vol: 0.6 }); } }
  }
}
const _p = new THREE.Vector3();

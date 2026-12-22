// LISTENER — a Lantern that hears instead of sees. It hangs on a tether over one spot and has no eye and no light:
// it cannot be hidden from, only kept quiet near. Running, gunfire, a cough in the smoke — each fills it a little;
// when it is full it tolls, and the nearest Tripod walks to the sound. Crouch past it. A Rattler deafens it for as
// long as it rings. It is fragile: one clean burst kills it before it can toll. An EMP burns it out.
import * as THREE from 'three';
import { Mats } from '../core/assets.js';
import { Alien, xf, merge, ball, cyl, geo, mesh } from './alienbase.js';

export const LISTENER = { hp: 40, alt: 5.2, range: 70, shot: 0.8, step: 1.6, loud: 0.7, soft: 0.3, fade: 0.12, deaf: 4, toll: 6, call: 170, reach: 220 };
const body = () => merge([xf(ball(1, 12, 9), 0, 0, 0, 0, 0, 0, 0.42, 0.6, 0.42), ...[0, 2.094, -2.094].map((a) => xf(ball(1, 10, 6), Math.sin(a) * 0.62, -0.12, Math.cos(a) * 0.62, 0.5 * Math.cos(a), 0, -0.5 * Math.sin(a), 0.42, 0.07, 0.42)), xf(cyl(0.05, 0.16, 0.5, 6), 0, 0.75, 0)]);
const dark = () => merge([xf(cyl(0.03, 0.03, 1, 5), 0, -0.5, 0), xf(cyl(0.1, 0.1, 0.16, 6), 0, -0.56, 0)], 0.4); // the tether: a unit length, stretched to the ground
const stake = () => merge([xf(cyl(0.06, 0.26, 0.5, 6), 0, 0.25, 0), xf(ball(0.14, 6, 5), 0, 0.5, 0)], 0.4);
const glow = () => merge([xf(ball(0.2, 8, 6), 0, -0.52, 0), xf(cyl(0.44, 0.44, 0.05, 12), 0, 0.08, 0)], 1);

export class Listener extends Alien {
  constructor(raid, x, z, id) {
    super(raid, 'listener', x, z, id, { hp: LISTENER.hp, r: 0.85, cy: 0, y: LISTENER.alt }); this.sus = 0; this.deafT = 0; this.tollT = 0; this.heardP = new THREE.Vector3(x, 0, z); this.ax = x; this.az = z;
    const g = this.group; g.add(mesh(geo('l_body', body), Mats.alien_hull), mesh(geo('l_glow', glow), this.emit, false));
    this.tether = mesh(geo('l_dark', dark), Mats.alien_joint, false); g.add(this.tether); this.stake = mesh(geo('l_stake', stake), Mats.alien_joint); this.stake.position.set(x, 0, z); raid.gfx.scene.add(this.stake);
  }
  static place(raid, rng, far) { return raid.world.randomSpot(rng, (q) => far(q, 55) && !raid.al.list.some((a) => a.kind === 'listener' && Math.hypot(a.pos.x - q.x, a.pos.z - q.z) < 60)); }
  hear(pos, radius, strength, src) {
    if (this.act === 1 || (src && src.isAlien) || (src && src.id !== undefined && !src.isRival && !src.isPlayer && !src.quiet)) return; const L = LISTENER, d = Math.hypot(pos.x - this.ax, pos.z - this.az); if (d > Math.min(L.range, radius * (strength >= 1 ? L.shot : L.step))) return;
    if (src && src.quiet) { this.deafT = L.deaf; return; } if (this.deafT > 0) return; // a ringing Rattler or a car alarm is all it can hear
    this.sus = Math.min(1.2, this.sus + (strength >= 1 ? L.loud : L.soft)); this.heardP.set(pos.x, 0, pos.z); this.quiet = 1.5;
  }
  think(dt) {
    const R = this.raid, L = LISTENER; this.deafT -= dt; this.quiet = (this.quiet || 0) - dt;
    if (this.act === 1) { this.tollT -= dt; if (this.tollT <= 0) { this.act = 0; this.sus = 0.2; } }
    else { if (this.quiet <= 0) this.sus = Math.max(0, this.sus - dt * L.fade); if (this.sus >= 1) { this.act = 1; this.tollT = L.toll; const h = this.heardP; R.noise(h, L.call, 1, this); let T = null, bd = L.reach; for (const t of R.tripods) { if (t.state !== 'patrol' && t.state !== 'search' && t.state !== 'investigate') continue; const d = Math.hypot(t.pos.x - h.x, t.pos.z - h.z); if (d < bd) { bd = d; T = t; } } if (T) { T.lastKnown.copy(h); T.suspicion = Math.max(T.suspicion, 0.6); T.setState('investigate'); T.t = 18; } R.x.add(5, h); this.onAct(1); } }
    this.aux = Math.round(Math.min(1, this.sus) * 9) + (this.deafT > 0 ? 10 : 0);
  }
  onAct(act) { if (act !== 1) return; const R = this.raid; R.audio.clang(this.pos, { rate: 0.3, dur: 2.6, max: 320, vol: 1 }); R.audio.clang(this.pos, { rate: 0.45, dur: 1.8, max: 320, vol: 0.6 }); if (Math.hypot(R.player.pos.x - this.pos.x, R.player.pos.z - this.pos.z) < 90) { R.toast('A Listener heard that. It is calling a Tripod.'); R.audio.play('detected_sting', { vol: 0.5, rate: 1.15 }); } }
  silence() { if (this.stake) { this.raid.gfx.scene.remove(this.stake); this.stake = null; } }
  pose(dt) {
    const g = this.group, st = this.stunT > 0, toll = this.act === 1, sus = (this.aux % 10) / 9, deaf = this.aux >= 10; const sw = toll ? Math.sin(this.t * 9) * 0.5 : Math.sin(this.t * 0.9 + this.id) * 0.25;
    this.pos.x = this.ax + Math.sin(this.t * 0.6 + this.id) * 0.35 + (toll ? sw * 0.3 : 0); this.pos.z = this.az + Math.cos(this.t * 0.47 + this.id) * 0.35; this.pos.y = LISTENER.alt + Math.sin(this.t * 1.1 + this.id) * 0.2;
    g.position.copy(this.pos); g.rotation.set(sw * 0.3, this.t * 0.2, sw * 0.2);
    // the tether always runs from the bell to the stake
    const dx = this.ax - this.pos.x, dz = this.az - this.pos.z, len = Math.hypot(dx, this.pos.y - 0.5, dz); this.tether.scale.set(1, len, 1); g.updateMatrixWorld(); _q.copy(g.quaternion).invert(); _d.set(dx, 0.5 - this.pos.y, dz).normalize().applyQuaternion(_q); this.tether.quaternion.setFromUnitVectors(_down, _d);
    this.emit.emissive.setHex(st ? 0x10181c : toll ? 0xff3a22 : deaf ? 0x40506a : sus > 0.45 ? 0xffc060 : 0x6ad8c8); this.emit.emissiveIntensity = toll ? 5 + Math.sin(this.t * 18) * 2 : 1.6 + sus * 3 + Math.sin(this.t * (2 + sus * 10)) * (0.4 + sus);
  }
}
const _q = new THREE.Quaternion(), _d = new THREE.Vector3(), _down = new THREE.Vector3(0, -1, 0);

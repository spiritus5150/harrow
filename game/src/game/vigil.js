// VIGIL — the flying-machine. A broad dark ray that drifts high over the district, all but silent, with one cone of
// pale light under it. It does not fight. Whoever stands in the light long enough is held in it, and every Tripod
// within reach is told where they are for as long as it holds them. A roof breaks it. Smoke breaks it. Enough rifle
// fire brings it down; an EMP drops it to the rooftops with its light out.
import * as THREE from 'three';
import { Mats } from '../core/assets.js';
import { makeLightCone } from './fx.js';
import { Alien, xf, merge, ball, cyl, geo, mesh } from './alienbase.js';

export const VIGIL = { hp: 150, alt: 34, low: 13, cruise: 4, track: 6.2, disc: 8, fix: 1.2, fixStill: 0.5, lose: 2.5, tell: 280, linger: 6 };
const body = () => merge([xf(ball(1, 16, 8), 0, 0, 0, 0, 0, 0, 2.3, 0.42, 2.9), xf(ball(1, 12, 6), 2.5, 0.1, -0.5, 0, 0.5, 0.12, 2.3, 0.16, 1.2), xf(ball(1, 12, 6), -2.5, 0.1, -0.5, 0, -0.5, -0.12, 2.3, 0.16, 1.2), xf(ball(1, 10, 6), 0, 0.2, -2.9, 0, 0, 0, 0.5, 0.14, 1.5), xf(ball(1, 10, 6), 0, 0.3, 1.2, 0, 0, 0, 0.9, 0.4, 1.2)]);
const dark = () => merge([xf(cyl(0.9, 0.6, 0.5, 12), 0, -0.4, 0.4), xf(cyl(0.2, 0.3, 0.3, 8), 1.6, -0.2, -0.3), xf(cyl(0.2, 0.3, 0.3, 8), -1.6, -0.2, -0.3)], 0.4);
const eye = () => merge([xf(ball(0.5, 12, 8), 0, -0.62, 0.4, 0, 0, 0, 1, 0.5, 1), xf(ball(0.14, 8, 6), 1.6, -0.36, -0.3), xf(ball(0.14, 8, 6), -1.6, -0.36, -0.3), xf(ball(0.1, 8, 6), 0, -0.02, -4.3)], 1);

export class Vigil extends Alien {
  constructor(raid, x, z, id) {
    super(raid, 'vigil', x, z, id, { hp: VIGIL.hp, r: 2.6, cy: 0, y: VIGIL.alt }); this.gaze = 0; this.lost = 0; this.target = null; this.dest = null; this.tellT = 0; this.linger = 0;
    const g = this.group; g.add(mesh(geo('v_body', body), Mats.alien_hull), mesh(geo('v_dark', dark), Mats.alien_joint), mesh(geo('v_eye', eye), this.emit, false));
    this.cone = makeLightCone(VIGIL.alt + 2, VIGIL.disc + 1, 0xd8e4ff); this.cone.rotation.x = Math.PI / 2; this.cone.position.set(0, -0.6, 0.4); g.add(this.cone);
  }
  static place(raid, rng, far) { return raid.world.randomSpot(rng, (q) => far(q, 100)); }
  victim() { return this.puppet ? (this.raid.coop ? this.raid.coop.targetFor(this.aux) : null) : this.target; }
  onStun() { this.target = null; this.aux = 0; this.gaze = 0; }
  // can the light fall on this person? (out of doors, nothing overhead, no smoke between)
  lit(p) { const R = this.raid; if (p.dead || p.safe || p.caged || p.indoor || p.concealed || (p.remote && !p.net)) return false; if (Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z) > VIGIL.disc) return false; return R.world.los(this.pos.x, this.pos.y - 1, this.pos.z, p.pos.x, p.pos.y + 1.2, p.pos.z) && !R.x.blocks(this.pos.x, this.pos.y - 1, this.pos.z, p.pos.x, p.pos.y + 1.2, p.pos.z); }
  think(dt) {
    const R = this.raid, V = VIGIL; this.pos.y += (V.alt - this.pos.y) * Math.min(1, dt * 0.5);
    if (this.act === 1) { // holding someone in the light
      const p = this.target, see = p && this.lit(p); this.lost = see ? 0 : this.lost + dt; if (!p || p.dead || this.lost > V.lose) { this.act = 0; this.aux = 0; this.gaze = 0.3; this.linger = V.linger; this.dest = p ? { x: p.pos.x, z: p.pos.z } : null; this.target = null; return; }
      this._fly(dt, p.pos.x, p.pos.z, V.track); this.tellT -= dt;
      if (see && this.tellT <= 0) { this.tellT = 1; for (const T of R.tripods) { if (T.state === 'dead' || T.state === 'stunned' || Math.hypot(T.pos.x - this.pos.x, T.pos.z - this.pos.z) > V.tell) continue; T.lastKnown.copy(p.pos); if (T.state === 'patrol' || T.state === 'search' || T.state === 'investigate') { T.suspicion = Math.max(T.suspicion, 0.9); T.setState('investigate'); T.t = 12; } } R.x.add(0.6, p.pos); }
      return;
    }
    let seen = null; for (const p of R.al.players()) if (this.lit(p)) { seen = p; break; }
    if (seen) { this.gaze += dt * ((seen.crouch && (seen.speedNow || 0) < 0.3) ? V.fixStill : V.fix); if (seen === R.player) seen.detect = Math.max(seen.detect, Math.min(1, this.gaze)); this.dest = { x: seen.pos.x, z: seen.pos.z }; if (this.gaze >= 1) { this.act = 1; this.target = seen; this.aux = R.al.pid(seen); this.lost = 0; this.tellT = 0; R.al.onHold(this, seen); } }
    else this.gaze = Math.max(0, this.gaze - dt * 0.4);
    this.linger -= dt; if (!this.dest || (Math.hypot(this.dest.x - this.pos.x, this.dest.z - this.pos.z) < 3 && this.linger <= 0)) { const s = R.world.randomSpot(Math.random); this.dest = { x: s.x, z: s.z }; }
    this._fly(dt, this.dest.x, this.dest.z, V.cruise);
  }
  _fly(dt, x, z, sp) { const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz); if (d < 0.6) { this.speed = 0; return; } let dy = Math.atan2(dx, dz) - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += THREE.MathUtils.clamp(dy, -dt * 1.2, dt * 1.2); const k = Math.min(1, d / 4); this.pos.x += dx / d * sp * k * dt; this.pos.z += dz / d * sp * k * dt; this.speed = sp * k; }
  pose(dt) {
    const g = this.group, st = this.stunT > 0, hold = this.act === 1; if (st && !this.puppet) this.pos.y += (VIGIL.low - this.pos.y) * Math.min(1, dt * 0.9);
    g.position.set(this.pos.x, this.pos.y + Math.sin(this.t * 0.7) * 0.4, this.pos.z); g.rotation.set(Math.sin(this.t * 0.5) * 0.04 + (st ? 0.25 : 0), this.yaw, Math.sin(this.t * 0.37) * 0.06 + (st ? 0.3 : 0));
    this.cone.visible = !st; this.emit.emissive.setHex(st ? 0x10181c : hold ? 0xff3a22 : this.gaze > 0.3 ? 0xffc060 : 0xd8e4ff); this.cone.material.uniforms.col.value.copy(this.emit.emissive); this.cone.material.uniforms.power.value = hold ? 2.2 : 1.3;
    const v = hold ? this.victim() : null; if (v === this.raid.player) { v.detect = 1; this.raid.hud.warn('A VIGIL HOLDS YOU IN ITS LIGHT — GET UNDER A ROOF', 0.4, true); }
    if (!st) { this.humT = (this.humT || 0) - dt; if (this.humT <= 0) { this.humT = 2.6; this.raid.audio.whine(this.pos, { f0: 58, f1: 61, type: 'sine', trem: 5, dur: 2.4, max: 70, vol: hold ? 0.8 : 0.45 }); } }
  }
  dispose() { super.dispose(); this.cone.geometry.dispose(); this.cone.material.dispose(); }
}

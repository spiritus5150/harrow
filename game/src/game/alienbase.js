// What every support machine shares: a body in the scene, a hit sphere, EMP stun, death, and the row a co-op guest
// is fed. The machines themselves are one file each (mender.js, censer.js, vigil.js, sower.js, listener.js); the
// registry and everything they leave in the world (black smoke, embankments, a Mender's grip) live in aliens.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Mats } from '../core/assets.js';

export const KINDS = ['mender', 'censer', 'vigil', 'sower', 'listener'];
export const NAMES = { mender: 'Mender', censer: 'Censer', vigil: 'Vigil', sower: 'Sower', listener: 'Listener' };
const _a = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
export const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;

// ---- geometry helpers (every part is a closed solid: capsules, spheres, capped cylinders; nothing to see through from below)
export function xf(g, px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) { _m.compose(_a.set(px, py, pz), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)); g.applyMatrix4(_m); return g; }
// vertex colours as cheap ambient occlusion, box-projected UVs so the hull texture tiles evenly (same recipe as the Tripods)
export function shade(g, lo = 0.5) {
  if (!g.attributes.normal) g.computeVertexNormals(); if (g.index) g = g.toNonIndexed(); const n = g.attributes.normal, p = g.attributes.position, c = new Float32Array(n.count * 3), uv = new Float32Array(n.count * 2);
  for (let i = 0; i < n.count; i++) { const k = lo + (1 - lo) * (n.getY(i) * 0.5 + 0.5); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k; const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); if (ay >= ax && ay >= az) { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getZ(i); } else if (ax >= az) { uv[i * 2] = p.getZ(i); uv[i * 2 + 1] = p.getY(i); } else { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getY(i); } }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); return g;
}
export const merge = (parts, lo) => mergeGeometries(parts.map((p) => shade(p, lo)));
export const ball = (r, w = 12, h = 8) => new THREE.SphereGeometry(r, w, h);
export const cap = (r, l, s = 6) => new THREE.CapsuleGeometry(r, l, 2, s);
export const cyl = (r0, r1, h, s = 8) => new THREE.CylinderGeometry(r0, r1, h, s);
// a limb between two points (capsule along the segment)
export function limb(ax, ay, az, bx, by, bz, r, s = 6) { const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz) || 0.01; const g = cap(r, l, s); _q.setFromUnitVectors(_a.set(0, 1, 0), _s.set(dx / l, dy / l, dz / l)); _m.compose(_a.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), _q, _s.set(1, 1, 1)); g.applyMatrix4(_m); return g; }
// geometries are built once per kind and shared by every machine of that kind (never disposed with one of them)
const CACHE = {};
export function geo(key, make) { return CACHE[key] || (CACHE[key] = make()); }
export function mesh(g, mat, shadow = true) { const m = new THREE.Mesh(g, mat); m.castShadow = shadow; return m; }

export class Alien {
  constructor(raid, kind, x, z, id, o) {
    this.raid = raid; this.kind = kind; this.K = KINDS.indexOf(kind); this.id = id; this.pos = new THREE.Vector3(x, o.y || 0, z); this.yaw = Math.random() * 6.28; this.hp = this.maxHp = o.hp; this.r = o.r; this.cy = o.cy; this.dead = false; this.act = 0; this.stunT = 0; this.t = Math.random() * 10; this.aux = 0; this.speed = 0;
    this.group = new THREE.Group(); raid.gfx.scene.add(this.group); this.emit = Mats.emit_cyan.clone(); this.path = null; this.pi = 0; this.goal = null; this.pathT = 0; this.isAlien = true;
  }
  get name() { return NAMES[this.kind]; }
  // ---- host side
  stun(t = 10) { if (this.dead || this.puppet) return; this.stunT = Math.max(this.stunT, t); this.act = 0; this.raid.audio.play('tripod_stun', { pos: this.pos, max: 120, rate: 1.7, vol: 0.6 }); this.onStun(); }
  onStun() {}
  hear() {}
  onHit() {}
  rayHit(o, d, maxT) { _a.set(this.pos.x - o.x, this.pos.y + this.cy - o.y, this.pos.z - o.z); const tc = _a.dot(d); if (tc < 0) return -1; const d2 = _a.lengthSq() - tc * tc, r = this.r; if (d2 > r * r) return -1; const t = tc - Math.sqrt(r * r - d2); return t > 0 && t < maxT ? t : -1; }
  hit(point, dmg, from) { if (this.dead || this.puppet) return; this.hp -= dmg * (this.weak ? 2 : 1); this.raid.fx.impact(point, _a.set(0, 1, 0), 'alien'); this.raid.audio.play('impact_alien', { pos: point, max: 80 }); this.onHit(from); if (this.hp <= 0) this.die(from); }
  die(by) { if (this.dead) return; this.dead = true; const R = this.raid; this.silence(); R.audio.play('drone_die', { pos: this.pos, max: 160, rate: this.kind === 'sower' || this.kind === 'censer' ? 0.6 : 0.85 }); R.fx.explosion(_a.set(this.pos.x, this.pos.y + this.cy, this.pos.z).clone(), this.r * 0.9, [0.9, 0.45, 0.2]); R.gfx.scene.remove(this.group); R.al.onDeath(this, by); }
  silence() {}
  // ---- walking the nav grid (ground machines). Returns true on arrival.
  walkTo(dt, x, z, sp, near = 1.2) {
    const W = this.raid.world, R = this.raid; const gd = Math.hypot(x - this.pos.x, z - this.pos.z); if (gd < near) { this.speed = 0; return true; }
    this.pathT -= dt; if (!this.goal || Math.hypot(this.goal.x - x, this.goal.z - z) > 3 || this.pathT <= 0) { if (R.pathBudget > 0 || !this.path) { R.pathBudget--; this.goal = { x, z }; this.pathT = 4 + Math.random() * 2; const f = W.nearestFree(x, z); this.path = f ? W.findPath(this.pos.x, this.pos.z, f[0], f[1], 5000) : null; this.pi = 0; } }
    let tx = x, tz = z; if (this.path && this.pi < this.path.length) { const wp = this.path[this.pi]; if (Math.hypot(wp.x - this.pos.x, wp.z - this.pos.z) < 0.7) this.pi++; else { tx = wp.x; tz = wp.z; } } else if (!this.path && gd > 6) { this.speed = 0; return false; } // no way there: stand and wait for the next look
    const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz) || 1; let dy = Math.atan2(dx, dz) - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += THREE.MathUtils.clamp(dy, -dt * 5, dt * 5);
    const k = Math.abs(dy) > 1.2 ? 0.25 : 1; this.pos.x += dx / d * sp * k * dt; this.pos.z += dz / d * sp * k * dt; W.collide(this.pos, this.rad || 0.5, 0, 1.2); if (R.ow && R.ow.keepOut(this)) this.pathT = Math.min(this.pathT, 0.6); /* (a compound is its squad's: the walking machines stay outside the walls like everybody else; sieges are the Tripods' work) */ this.speed = sp * k; return false;
  }
  // ---- what a guest is told, and how a puppet follows it: [id, kind, x, z, yaw, act (+16 stunned, 32 dead), y, aux, hp]
  // (hp: so a machine somebody has half killed is still half dead if the guest becomes the host. Rows of eight are still read.)
  netRow() { return [this.id, this.K, r1(this.pos.x), r1(this.pos.z), r2(this.yaw), this.dead ? 32 : this.act + (this.stunT > 0 ? 16 : 0), r1(this.pos.y), this.aux, Math.max(0, Math.round(this.hp))]; }
  _net(dt) { const s = this.netS; if (!s) return; if (s[5] === 32) { this.die(); return; } const k = Math.min(1, dt * 6), ox = this.pos.x, oz = this.pos.z; this.pos.x += (s[2] - this.pos.x) * k; this.pos.z += (s[3] - this.pos.z) * k; this.pos.y += (s[6] - this.pos.y) * k; let dy = s[4] - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * k; this.speed = Math.hypot(this.pos.x - ox, this.pos.z - oz) / Math.max(dt, 1e-3); const act = s[5] & 15; if (act !== this.act) this.onAct(act, this.act); this.act = act; this.stunT = s[5] & 16 ? 1 : 0; this.aux = s[7]; if (s.length > 8) this.hp = Math.max(1, Math.min(this.maxHp, s[8])); }
  onAct() {}
  update(dt) {
    if (this.dead) return; this.t += dt;
    if (this.puppet) this._net(dt); else if (this.sc) this.sc(this, dt); /* (under a script's control, director/actors.js: it walks where it is told and does nothing else) */ else if (this.stunT > 0) { this.stunT -= dt; this.speed = 0; } else this.think(dt);
    if (this.dead) return; this.pose(dt);
  }
  think() {}
  pose() {}
  dispose() { this.raid.gfx.scene.remove(this.group); this.silence(); this.emit.dispose(); }
}

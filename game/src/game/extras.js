// Raid-wide systems layered on the core loop: the attention meter, weather, smoke and noise-makers,
// car alarms, hiding places and the people who fall out of a collector's baskets.
import * as THREE from 'three';
import { Human } from './character.js';
import { Tripod, Drone } from './tripod.js';
import { mulberry32 } from './world.js';
import { maskUse } from './aliens.js';

const _v = new THREE.Vector3();
const VEHICLES = new Set(['car_sedan', 'car_hatch', 'car_suv', 'car_pickup', 'van', 'truck', 'bus', 'military_truck', 'car_wreck']);
const ALARMED = new Set(['car_sedan', 'car_hatch', 'car_suv', 'car_pickup', 'van']);
export const TIERS = [25, 50, 75, 100];
// black smoke: metres across at the burst and when spread, seconds to spread and to last, seconds before it bites (arm) and
// of held breath (grace), health a second after that, seconds one mask buys, how high it reaches, how fast steam clears it
export const PALL = { r0: 3, r1: 11, grow: 5, life: 40, arm: 0.8, grace: 1.6, dmg: 11, mask: 9, top: 2.2, steam: 7 };
export const TIER_NAMES =['', 'THE STREET IS STIRRING', 'MACHINES CONVERGING', 'THE DISTRICT IS AWAKE', 'THE SWEEP COMES EARLY'];

// Someone freed from a basket: lands, gets their legs back, runs for the nearest hatch and is gone.
class Civ {
  constructor(raid, x, y, z, name, tint) { this.raid = raid; this.name = name; this.h = new Human(raid.gfx.scene, { tint }); this.pos = this.h.pos; this.pos.set(x, y, z); this.vy = 0; this.state = 'fall'; this.t = 0.6 + Math.random() * 0.8; this.path = null; this.pi = 0; this.gone = false; this.h.yaw = Math.random() * 6.28; }
  update(dt) {
    const h = this.h, W = this.raid.world; if (this.gone) return;
    if (this.state === 'fall') { this.vy -= 22 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= 0) { this.pos.y = 0; this.state = 'wake'; this.raid.fx.dust(this.pos, 0.8, 5, 0.4); this.raid.audio.play('hurt_thud', { pos: this.pos, max: 40, vol: 0.6 }); W.collide(this.pos, 0.4, 0, 1.7); } h.speed = 0; h.crouch = true; h.update(dt); return; }
    if (this.state === 'wake') { this.t -= dt; h.crouch = true; h.speed = 0; if (this.t <= 0) { this.state = 'run'; let best = null, bd = 1e9; for (const e of W.extracts) { const d = Math.hypot(e.x - this.pos.x, e.z - this.pos.z); if (d < bd) { bd = d; best = e; } } this.goal = best; this.path = best ? W.findPath(this.pos.x, this.pos.z, best.x, best.z) : null; this.pi = 0; this.life = this.path ? 70 : 14; if (!this.path && best) this.path = [{ x: best.x, z: best.z }]; } h.update(dt); return; }
    h.crouch = false; this.life -= dt; let moved = 0;
    if (this.path && this.pi < this.path.length) { const wp = this.path[this.pi]; const dx = wp.x - this.pos.x, dz = wp.z - this.pos.z, d = Math.hypot(dx, dz); if (d < 0.6) this.pi++; else { const sp = 5.2; this.pos.x += dx / d * sp * dt; this.pos.z += dz / d * sp * dt; moved = sp; let dy = Math.atan2(dx, dz) - h.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); h.yaw += dy * Math.min(1, dt * 8); } W.collide(this.pos, 0.38, 0, 1.7); }
    h.speed += (moved - h.speed) * Math.min(1, dt * 10); h.sprint = moved > 5;
    const lp = this.raid.player; const dp = Math.hypot(lp.pos.x - this.pos.x, lp.pos.z - this.pos.z); h.root.visible = dp < 150; if (dp < 150) h.update(dt);
    if (!this.path || this.pi >= this.path.length || this.life <= 0 || (this.goal && Math.hypot(this.goal.x - this.pos.x, this.goal.z - this.pos.z) < 2.5)) this.dispose();
  }
  dispose() { if (this.gone) return; this.gone = true; this.h.dispose(); }
}

export class Extras {
  constructor(raid) {
    this.raid = raid; const m = raid.mission; this.attention = m.attention || 0; this.tier = 0; this.fired = {}; this.convergeCd = 0; this.lastLoud = new THREE.Vector3(); this.loudSet = false;
    this.clouds = []; this.ringers = []; this.civs = []; this.spots = []; this.breath = 100; this.exposure = 0; this.gasp = 0; this.barOn = false; this.hideLabel = null; this.air = 1; this.maskT = 0;
    let w = m.weather; if (!w) { if (raid.tutorial) w = 'clear'; else { const r = mulberry32((raid.seed | 0) * 13 + 5)(); w = r < 0.2 ? 'rain' : r < 0.36 ? 'fog' : 'clear'; } }
    this.weather = w; this.noiseMul = 1; this.sightMul = w === 'fog' ? 0.6 : 1;
  }
  // after the environment is set: lay the weather over it (a copy: the shared environment table is not touched)
  applyWeather() {
    const g = this.raid.gfx, e = g.env; const rain = Math.max(e.rain || 0, this.weather === 'rain' ? 0.85 : 0); const k = this.weather === 'fog' ? 1.9 : this.weather === 'rain' ? 1.2 : 1;
    g.env = { ...e, rain }; g.fog.density = e.dens * k; g.baseFog = e.dens * k; this.noiseMul = 1 - 0.4 * Math.min(1, rain); this.raid.fx.setEnv(g.env);
  }
  weatherLine() { return this.weather === 'fog' ? 'Fog: nothing sees far' : this.noiseMul < 0.8 ? 'Rain: your noise carries less' : ''; }
  initSpots() {
    const W = this.raid.world;
    for (const p of W.places) { if (VEHICLES.has(p.model)) this.spots.push({ x: p.x, z: p.z, kind: 'car', r: p.model === 'truck' || p.model === 'bus' || p.model === 'military_truck' ? 4.4 : 3.1, alarm: ALARMED.has(p.model), used: false }); else if (p.model === 'dumpster') this.spots.push({ x: p.x, z: p.z, kind: 'bin', r: 2.4 }); }
    for (const c of W.loot) if (c.kind === 'locker') this.spots.push({ x: c.x, z: c.z, kind: 'locker', r: 2.0 });
  }
  nearSpot(pos, alarmOnly) { let best = null, bd = 1e9; for (const s of this.spots) { if (s.burned || (alarmOnly && (!s.alarm || s.used))) continue; const d = Math.hypot(s.x - pos.x, s.z - pos.z); if (d < s.r && d < bd) { bd = d; best = s; } } return best; }

  // ------------------------------------------------------------ attention
  get tierNow() { let t = 0; for (let i = 0; i < TIERS.length; i++) if (this.attention >= TIERS[i]) t = i + 1; return t; }
  extractTime(base) { return Math.max(2, base + Math.min(3, this.tier) * 1.5 - (this.raid.perk.extractAdd || 0)); }
  // every sound the world hears passes through here (host only)
  heard(pos, radius, strength, src) {
    if (this.raid.tutorial) return; let g = 0;
    if (strength >= 1) g = radius / 70; else if (radius >= 20) g = radius * strength / 110;
    if (src && src.isRival) g *= 0.4; if (src && src.quiet) g *= 0.3; if (src && src.id !== undefined && !src.isRival && !src.isPlayer && !src.quiet) g *= 0.6; // machines calling each other
    if (g > 0) this.add(g, strength >= 1 ? pos : null);
  }
  add(n, pos) { this.attention = Math.min(100, this.attention + n * (this.raid.perk.attnMul || 1)); this.quietT = 7; if (pos) { this.lastLoud.set(pos.x, 0, pos.z); this.loudSet = true; } }
  _attention(dt) {
    const R = this.raid; this.quietT = (this.quietT || 0) - dt; this.convergeCd -= dt;
    if (!R.isGuest) { if (this.quietT <= 0 && !R.sweep) this.attention = Math.max(0, this.attention - dt * 0.45); }
    const t = this.tierNow; if (t > this.tier) { for (let k = this.tier + 1; k <= t; k++) this._escalate(k); this.tier = t; R.hud.dirty = true; } else if (t < this.tier && this.attention < (TIERS[this.tier - 1] || 0) - 12) { this.tier = t; R.hud.dirty = true; }
  }
  _escalate(k) {
    const R = this.raid, W = R.world, host = !R.isGuest; R.hud.warn(TIER_NAMES[k], 3.2); R.audio.play('detected_sting', { vol: 0.45, rate: 0.8 + k * 0.08 });
    if (k === 1 && !this.fired.radio && !R.mission.silent) { this.fired.radio = true; R.stock([['wren', 'Runner, the band is filling up. Every shot, every sprint, they hear it and they talk about it. Keep it quiet or the whole district wakes.']]); }
    if (!host || (R.ow && k >= 3)) return; const at = this.loudSet ? this.lastLoud : R.player.pos; // (the open world brings its own machines and its own clock)
    if (k === 1 && !this.fired[1]) { this.fired[1] = true; let D = null, bd = 1e9; for (const d of R.drones) { if (d.dead || d.state === 'alert') continue; const dd = Math.hypot(d.pos.x - at.x, d.pos.z - at.z); if (dd < bd) { bd = dd; D = d; } }
      if (D) { D.dest = { x: at.x, z: at.z }; D.suspicion = Math.max(D.suspicion, 0.5); } else if (R.drones.filter((d) => !d.dead).length < (R.def.drones || 0) + 2) { const n = this._edgeNode(at); const nd = new Drone(R, n.x, n.z, R.drones.reduce((a, d) => Math.max(a, d.id), -1) + 1); nd.dest = { x: at.x, z: at.z }; R.drones.push(nd); if (R.coop) R.coop.sendLate(nd, 'd'); } }
    if (k === 2 && this.convergeCd <= 0) { this.convergeCd = 50; for (const T of R.tripods) if (T.state === 'patrol' || T.state === 'search' || T.state === 'investigate') { T.lastKnown.copy(at); T.suspicion = Math.max(T.suspicion, 0.5); T.setState('investigate'); T.t = 22; } }
    if (k === 3 && !this.fired[3]) { this.fired[3] = true; const n = this._edgeNode(at); const T = new Tripod(R, n, { id: R.tripods.reduce((a, t) => Math.max(a, t.id), 0) + 1, type: R.tripods.some((t) => t.type === 'gleaner' && t.state !== 'dead') ? 'pyre' : 'gleaner' }); T.lastKnown.copy(at); T.setState('investigate'); T.t = 45; T.nextNode = W.nearestNode(at.x, at.z); R.tripods.push(T); if (R.coop) R.coop.sendLate(T, 't'); R.audio.play('tripod_hymn', { pos: T.pos, max: 700, vol: 0.9 }); }
    if (k === 4 && !this.fired[4]) { this.fired[4] = true; if (R.timeTotal) R.timeLeft = Math.min(R.timeLeft, 120); else for (const T of R.tripods) if (T.state !== 'dead' && T.state !== 'stunned') { T.lastKnown.copy(at); T.setState('investigate'); T.t = 60; } }
  }
  _edgeNode(from) { const W = this.raid.world; let best = W.nodes[0], bs = -1; for (const n of W.nodes) { let d = Math.hypot(n.x - from.x, n.z - from.z); for (const pl of (this.raid.coop ? this.raid.coop.players() : [this.raid.player])) d = Math.min(d, Math.hypot(n.x - pl.pos.x, n.z - pl.pos.z)); if (d > bs) { bs = d; best = n; } } return best; }

  // ------------------------------------------------------------ smoke
  cloud(p) { this.clouds.push({ x: p.x, y: 2.2, z: p.z, r: 7.5, t: 22, e: 0 }); this.raid.audio.play('flare_ignite', { pos: p, max: 60, rate: 0.7 }); }
  // does smoke lie across this sight line?
  blocks(ax, ay, az, bx, by, bz) {
    for (const c of this.clouds) { if (c.t < 1.5 || c.e < 1.2) continue; const dx = bx - ax, dy = by - ay, dz = bz - az; const l2 = dx * dx + dy * dy + dz * dz || 1; let t = ((c.x - ax) * dx + (c.y - ay) * dy + (c.z - az) * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const px = ax + dx * t - c.x, py = ay + dy * t - c.y, pz = az + dz * t - c.z; if (c.pall && py > 1.4) continue; /* (black smoke lies low: a line that stays above it is clear) */ if (px * px + py * py * 0.5 + pz * pz < c.r * c.r * 0.72) return true; }
    return false;
  }
  // ---- the Pall: a Censer's black smoke. Heavier than air: it spreads along the ground, fills ground floors and stays
  // under head height of the first storey. It blocks sight like any smoke, chokes whoever breathes it, and is blown
  // off by a Tripod's steam. (e: seconds already burnt, for someone who joins late)
  pall(p, e = 0) { const P = PALL, W0 = this.raid.world, gy = W0.gY ? W0.gY(p.x, p.z) : 0; this.clouds.push({ x: p.x, y: 1.2 + gy, z: p.z, r: P.r0, t: P.life - e, e, pall: true, gy }); const R = this.raid; _v.set(p.x, 0.5, p.z); if (e > 1) return; R.audio.thud(_v, { max: 200, rate: 1.3, vol: 0.7 }); R.audio.whine(_v, { nz: 1, n0: 2600, n1: 500, nt: 'lowpass', dur: 3.5, max: 130, vol: 0.9 }); R.fx.dust(_v, 3, 10, 0.1); if (Math.hypot(R.player.pos.x - p.x, R.player.pos.z - p.z) < 30 && !R.player.dead && R.player.pos.y <= gy + P.top && !(R.dir && R.dir.m && R.dir.m.pp)) R.hud.warn('BLACK SMOKE — GET UP HIGH', 3); /* (not to someone who is already above it, or watching it through a gap) */ if (!this.fired.pall && !R.mission.silent && Math.hypot(R.player.pos.x - p.x, R.player.pos.z - p.z) < 60) { this.fired.pall = true; R.stock([['tomas', 'Black smoke. Don\'t breathe it — it sits low, so climb. Stairs, a roof, a bank, anything. A wet rag over your face buys you seconds, no more.']]); } }
  inPall(pos) { const W = this.raid.world, g = W.gY ? W.gY(pos.x, pos.z) : 0; /* (it lies on the ground it is on: a cutting, a sunk street) */ for (const c of this.clouds) if (c.up && c.t > 0.3 && Math.abs(pos.y - c.fy) < 2 && Math.hypot(c.x - pos.x, c.z - pos.z) < c.r) return c; /* (up: a scripted puff that lies on one floor, director `pall` with up) */ if (pos.y - g > PALL.top) return null; for (const c of this.clouds) if (c.pall && !c.up && c.e > PALL.arm && c.t > 1 && Math.hypot(c.x - pos.x, c.z - pos.z) < c.r * 0.92) return c; return null; }
  _pall(dt) {
    const R = this.raid, p = R.player, fx = R.fx, P = PALL; let any = false;
    for (const c of this.clouds) { if (!c.pall) continue; any = true; if (c.up) { if (Math.random() < dt * 22) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * c.r; fx.smoke.spawn(c.x + Math.cos(a) * r, c.fy + 0.1 + Math.random() * 1.5, c.z + Math.sin(a) * r, Math.cos(a) * 0.3, 0.12, Math.sin(a) * 0.3, 2.6, 2.4, 0.035, 0.03, 0.04, 0.7, 0.5, -0.01, 0.5); } continue; } c.r = P.r0 + (P.r1 - P.r0) * Math.min(1, c.e / P.grow) * Math.min(1, c.t / 4);
      for (const T of R.tripods) if (T.state !== 'dead' && T.state !== 'stunned' && Math.hypot(T.pos.x - c.x, T.pos.z - c.z) < c.r + 9) { c.t -= dt * P.steam; if (Math.random() < dt * 14) { const a = Math.random() * 6.283, r = Math.random() * c.r; fx.smoke.spawn(c.x + Math.cos(a) * r, 0.5, c.z + Math.sin(a) * r, 0, 2.5 + Math.random() * 2, 0, 2.5, 1.6, 0.85, 0.87, 0.9, 0.35, 2.5, 0, 0.2); } }
      const dp = Math.hypot(p.pos.x - c.x, p.pos.z - c.z); if (dp > 170) continue; const n = dt * (c.t > 6 ? 30 : 9) * (dp > 70 ? 0.4 : 1); for (let k = Math.random() < n % 1 ? Math.ceil(n) : Math.floor(n); k > 0; k--) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * c.r; const W1 = R.world, px = c.x + Math.cos(a) * r, pz = c.z + Math.sin(a) * r; fx.smoke.spawn(px, (W1.gY ? W1.gY(px, pz) : 0) /* (it pours into the low places) */ + 0.2 + Math.random() * Math.random() * 2.3, pz, Math.cos(a) * 0.5, 0.02, Math.sin(a) * 0.5, 4.2 + Math.random() * 2, 3.6, 0.035, 0.03, 0.04, 0.82, 0.5, -0.01, 0.5); } }
    if (!any && this.air >= 1 && !(this.maskT > 0)) return;
    // me: a few breaths of grace, then it hurts. A mask is more breaths.
    const c = !p.dead && !p.safe && !p.caged && !p.downed ? this.inPall(p.pos) : null; // (down, you are under the worst of it and breathing shallow: the smoke does not finish you, and you get up with a breath in you)
    if (c) { if (!(this.maskT > 0) && this.air <= 0.5 && maskUse(p)) { this.maskT = P.mask; R.toast('Mask on. It will not last.'); R.audio.play('cloth_move', { vol: 0.9 }); R.hud.dirty = true; }
      if (this.maskT > 0) { this.maskT -= dt; R.hud.warn('BLACK SMOKE — MASK ' + Math.ceil(this.maskT) + 's', 0.4, true); if (this.maskT <= 0) R.toast('The mask is soaked through'); }
      else { this.air = Math.max(0, this.air - dt / P.grace); R.hud.warn(this.air > 0 ? 'BLACK SMOKE — GET UP HIGH' : 'CHOKING — CLIMB OUT OF IT', 0.4, true); if (this.air <= 0) { p.takeDamage(P.dmg * dt, { type: 'choke' }); this.coughT = (this.coughT || 0) - dt; if (this.coughT <= 0) { this.coughT = 1.3; R.audio.play('hurt_thud', { vol: 0.5, rate: 1.5 }); R.noise(p.pos, 22, 0.25, p); R.gfx.addShake(0.12); } } } }
    else { this.air = Math.min(1, this.air + dt / 3); if (this.maskT > 0 && !any) this.maskT = 0; }
    // everyone else on the ground breathes it too (host): they run, or they drop
    if (!R.isGuest) { this.pallT = (this.pallT || 0) - dt; if (this.pallT <= 0) { this.pallT = 0.5; for (const v of R.rivals) { if (v.dead || v.caged || v.grabbed) continue; const k = this.inPall(v.pos); if (!k) continue; R.damageHuman(v, P.dmg * 0.3, { type: 'choke' }); if (!v.dead && v.state !== 'flee') v.flee(k); } } }
  }
  _clouds(dt) {
    const fx = this.raid.fx; this._pall(dt); for (let i = this.clouds.length - 1; i >= 0; i--) { const c = this.clouds[i]; c.t -= dt; c.e += dt; if (c.t <= 0) { if (c.pall && !c.up) { const W = this.raid.world; if (W.addAsh) W.addAsh(c.x, c.z, Math.max(c.r, (PALL.r0 + (PALL.r1 - PALL.r0) * Math.min(1, c.e / PALL.grow)) * 0.75)); } /* (where black smoke lay, black powder lies: every device settles its own) */ this.clouds.splice(i, 1); continue; } if (c.pall) continue;
      const n = c.t > 3 ? dt * 26 : dt * 6; for (let k = Math.random() < n % 1 ? Math.ceil(n) : Math.floor(n); k > 0; k--) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * c.r * Math.min(1, c.e / 2.5) * 0.85; fx.smoke.spawn(c.x + Math.cos(a) * r, 0.4 + Math.random() * 3.2, c.z + Math.sin(a) * r, (Math.random() - 0.5) * 0.6, 0.15 + Math.random() * 0.3, (Math.random() - 0.5) * 0.6, 3.2 + Math.random() * 1.8, 3.2, 0.62, 0.63, 0.62, 0.55, 0.7, -0.02, 0.3); } }
  }

  // ------------------------------------------------------------ noise-makers: thrown rattlers and rigged car alarms
  ring(p, kind, visual, fuse = 1) { this.ringers.push({ x: p.x, z: p.z, kind, fuse, t: kind === 'alarm' ? 18 : 15, bT: 0, nT: 0, n: 0, visual: !!visual }); }
  rigAlarm(spot, net) { const R = this.raid; if (!spot || spot.used) return; spot.used = true; this.ring(spot, 'alarm', R.isGuest, 6); if (!net) { R.toast('Rigged. Six seconds — be somewhere else.'); R.audio.play('item_equip', { vol: 0.8 }); if (R.coop) R.coop.send('alarm', { x: Math.round(spot.x * 10) / 10, z: Math.round(spot.z * 10) / 10 }); } }
  _ringers(dt) {
    const R = this.raid, A = R.audio; for (let i = this.ringers.length - 1; i >= 0; i--) { const g = this.ringers[i]; if (g.fuse > 0) { g.fuse -= dt; continue; } g.t -= dt; if (g.t <= 0) { this.ringers.splice(i, 1); continue; }
      g.bT -= dt; if (g.bT <= 0) { g.n++; const al = g.kind === 'alarm'; g.bT = al ? 0.32 : 0.11; _v.set(g.x, 1, g.z); if (al) A.beep(g.n % 2 ? 1180 : 890, 0.26, { pos: _v, max: 240, vol: 0.5, type: 'square' }); else A.beep(2100 + (g.n % 3) * 260, 0.07, { pos: _v, max: 130, vol: 0.32, type: 'triangle' }); }
      g.nT -= dt; if (g.nT <= 0 && !g.visual) { const first = g.nT > -50 && !g.rung; g.rung = true; g.nT = 2; const al = g.kind === 'alarm'; _v.set(g.x, 0, g.z); R.noise(_v, al ? 150 : 110, 1, { quiet: true }); if (first) this.add(al ? 4 : 1.5, null);
        for (const T of R.tripods) if ((T.state === 'patrol' || T.state === 'investigate' || T.state === 'search') && Math.hypot(T.pos.x - g.x, T.pos.z - g.z) < (al ? 190 : 150)) { T.lastKnown.copy(_v); T.setState('investigate'); T.t = 14; } } }
  }

  // ------------------------------------------------------------ people out of the baskets
  spill(x, y, z, n, vip) { const tints = [[0.5, 0.5, 0.56], [0.58, 0.5, 0.46], [0.46, 0.52, 0.5]]; if (vip) this.civs.push(new Civ(this.raid, x, y, z, 'Tomas', [0.72, 0.76, 0.62])); for (let i = 0; i < Math.min(3, n); i++) this.civs.push(new Civ(this.raid, x + (Math.random() - 0.5) * 2.4, y + Math.random(), z + (Math.random() - 0.5) * 2.4, '', tints[i % 3])); }

  // ------------------------------------------------------------ hiding
  _hide(dt) {
    const R = this.raid, p = R.player, inp = R.input, hud = R.hud; let label = null;
    if (p.dead || p.downed || p.grabbed || p.caged || R.uiOpen) { if (p.hidden) this.leave(); inp.pressed.hide = false; if (this.hideLabel) { this.hideLabel = null; hud.hideBtn(null); } return; }
    if (!p.hidden) {
      const s = !p.action && p.pos.y < 0.01 ? this.nearSpot(p.pos) : null; label = s ? (s.kind === 'car' ? 'HIDE' : s.kind === 'bin' ? 'HIDE' : 'HIDE') : null;
      if (s && inp.consume('hide')) { const seen = !!p.seenBy || R.tripods.some((T) => T.state === 'hunt' && T.target === p && T.lostT < 1.5); p.hidden = { spot: s, spotted: seen ? 6 : 0 }; this.breath = 100; this.exposure = 0; this.gasp = 0; inp.toggles.sprint = false; R.audio.play('cloth_move', { vol: 0.9 }); R.toast(seen ? 'It watched you go under. Stay very still.' : s.kind === 'car' ? 'Under the vehicle. Hold FIRE to hold your breath when they come close.' : s.kind === 'bin' ? 'In the bin. Hold FIRE to hold your breath when they come close.' : 'In the locker. Hold FIRE to hold your breath when they come close.'); label = 'COME OUT'; }
      else inp.pressed.hide = false;
    } else {
      label = 'COME OUT'; const H = p.hidden; if (H.spotted > 0) H.spotted -= dt;
      if (inp.consume('hide') || Math.hypot(inp.move.x, inp.move.y) > 0.7) { this.leave(); label = null; }
      else {
        let threat = null, probe = false; const px = p.pos.x, pz = p.pos.z;
        for (const T of R.tripods) { if (T.state === 'dead' || T.state === 'stunned') continue; if (Math.hypot(T.pos.x - px, T.pos.z - pz) < 24 || Math.hypot(T.lookPt.x - px, T.lookPt.z - pz) < 8) threat = T; if (T.tents && T.probe.mode !== 'idle' && Math.hypot(T.probeT.tip.x - px, T.probeT.tip.z - pz) < 7) { threat = T; probe = true; } }
        if (!threat) for (const D of R.drones) if (!D.dead && Math.hypot(D.pos.x - px, D.pos.z - pz) < 10) threat = D;
        if (!threat) for (const v of R.rivals) if (!v.dead && !v.truce && !v.caged && Math.hypot(v.pos.x - px, v.pos.z - pz) < 6) threat = v;
        this.gasp -= dt; const holding = (inp.held.fire || inp.held.interact) && this.gasp <= 0;
        if (holding) { this.breath -= dt * 15; this.exposure = Math.max(0, this.exposure - dt * 0.6); if (this.breath <= 0) { this.breath = 0; this.gasp = 2.6; R.toast('You gasp for air'); R.audio.play('hurt_thud', { vol: 0.5, rate: 1.5 }); } }
        else { this.breath = Math.min(100, this.breath + dt * (threat ? 14 : 34)); if (threat) this.exposure += dt * (this.gasp > 0 ? 0.95 : 0.42); else this.exposure = Math.max(0, this.exposure - dt * 0.5); }
        if (threat || this.breath < 99) { this.barOn = true; hud.progress(this.breath / 100, !threat ? 'CATCHING YOUR BREATH' : this.gasp > 0 ? 'GASPING — IT CAN HEAR YOU' : holding ? 'HOLDING YOUR BREATH' : 'HOLD FIRE — HOLD YOUR BREATH'); } else if (this.barOn) { this.barOn = false; hud.progress(null); }
        if (threat) { p.detect = Math.max(p.detect, Math.min(0.95, this.exposure)); }
        if (this.exposure >= 1) { this.exposure = 0.3; H.spotted = 5; R.toast('It heard you breathe'); R.audio.play('detected_sting', { vol: 0.5 }); R.noise(p.pos, 36, 1, p); if (threat.hear && !threat.puppet) { if (threat.tents && probe) threat.probe.sus = Math.min(1.1, threat.probe.sus + 0.6); else if (threat.suspicion !== undefined) threat.suspicion = Math.min(1, threat.suspicion + 0.5); } }
        for (const k of ['fire', 'reload', 'swap', 'heal', 'gadget', 'gsel', 'w1', 'w2']) inp.pressed[k] = false;
      }
    }
    if (label !== this.hideLabel) { this.hideLabel = label; hud.hideBtn(label); }
  }
  leave() { const R = this.raid, p = R.player; if (!p.hidden) return; p.hidden = null; if (this.barOn) { this.barOn = false; R.hud.progress(null); } R.audio.play('cloth_move', { vol: 0.7 }); }

  update(dt) {
    this._attention(dt); this._clouds(dt); this._ringers(dt); this._hide(dt);
    for (let i = this.civs.length - 1; i >= 0; i--) { const c = this.civs[i]; c.update(dt); if (c.gone) this.civs.splice(i, 1); }
  }
  dispose() { for (const c of this.civs) c.dispose(); this.civs = []; this.clouds = []; this.ringers = []; }
}

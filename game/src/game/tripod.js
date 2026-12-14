import * as THREE from 'three';
import { Assets, Mats } from '../core/assets.js';
import { makeLightCone, makeBeam } from './fx.js';

const UP = new THREE.Vector3(0, 1, 0), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _hq = new THREE.Quaternion(), _col = new THREE.Color(), _white = new THREE.Color(0xffffff);
const HIP_DEF = [[0, -1.2, 2.6], [-2.25, -1.2, -1.3], [2.25, -1.2, -1.3]];
const STATE_COL = { patrol: 0x58e6ff, investigate: 0xffc060, search: 0xffc060, hunt: 0xff3a22, stunned: 0x223040, dead: 0x000000 };

function addWhite(g) { g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; }

export class Tripod {
  constructor(raid, node, o = {}) {
    this.raid = raid; this.boss = !!o.boss; const k = this.k = o.boss ? 1.3 : 1;
    this.U = 11 * k; this.L = 13 * k; this.standH = 17.5 * k; this.restR = 8.6 * k;
    this.hp = this.maxHp = o.boss ? 5200 : 2000; this.state = 'patrol'; this.t = 0; this.id = o.id || 0;
    this.pos = new THREE.Vector3(node.x, this.standH, node.z); this.yaw = Math.random() * 6.28; this.vel = new THREE.Vector3();
    this.node = node; this.prevNode = null; this.nextNode = null; this.speed = 0; this.hold = o.hold || null;
    this.eyeYaw = 0; this.eyePitch = -0.6; this.sweepT = Math.random() * 10; this.suspicion = 0; this.target = null; this.lastKnown = new THREE.Vector3(); this.lostT = 0;
    this.attack = 'idle'; this.attackT = 2 + Math.random() * 2; this.beamPt = new THREE.Vector3(); this.chargeDmg = 0; this.hymnT = 8 + Math.random() * 30; this.stunCount = 0; this.sink = 0; this.deadT = 0; this.tilt = new THREE.Vector3();
    this.group = new THREE.Group(); raid.gfx.scene.add(this.group);
    this.emit = Mats.emit_cyan.clone(); this.emit.emissive.setHex(STATE_COL.patrol); this.emitCol = new THREE.Color(STATE_COL.patrol);
    const g = Assets.models['scene:actors/tripod'];
    const prep = (obj) => { obj.traverse((m) => { if (m.isMesh) { if (m.userData.matName === 'emit_cyan') m.material = this.emit; m.castShadow = true; m.frustumCulled = false; } }); return obj; };
    this.legs = [];
    if (g && g.scene.getObjectByName('Hull')) {
      const src = g.scene; const hull = this.hull = prep(src.getObjectByName('Hull').clone(true)); hull.position.set(0, 0, 0); hull.rotation.set(0, 0, 0);
      this.eye = hull.getObjectByName('Eye'); this.emitter = hull.getObjectByName('Emitter'); this.emitTip = hull.getObjectByName('EmitterTip');
      this.hips = ['HipA', 'HipB', 'HipC'].map((n, i) => { const h = hull.getObjectByName(n); return h ? h.position.clone() : new THREE.Vector3(...HIP_DEF[i]); });
      for (let i = 0; i < 3; i++) { const up = prep(src.getObjectByName('LegUpper').clone(true)), lo = prep(src.getObjectByName('LegLower').clone(true)), ft = prep(src.getObjectByName('Foot').clone(true)); for (const p of [up, lo, ft]) { p.position.set(0, 0, 0); p.rotation.set(0, 0, 0); p.scale.setScalar(k); this.group.add(p); } this.legs.push({ up, lo, ft }); }
      hull.scale.setScalar(k);
    } else {
      const hull = this.hull = new THREE.Group(); const body = new THREE.Mesh(addWhite(new THREE.SphereGeometry(3.4, 20, 14)), Mats.alien_hull); body.scale.set(1, 0.62, 1.25); body.castShadow = true; hull.add(body);
      this.eye = new THREE.Group(); this.eye.position.set(0, -0.3, 3.9); const lens = new THREE.Mesh(addWhite(new THREE.SphereGeometry(0.75, 14, 10)), this.emit); this.eye.add(lens); hull.add(this.eye);
      this.emitter = new THREE.Group(); this.emitter.position.set(0, -1.6, 2.6); const bar = new THREE.Mesh(addWhite(new THREE.CylinderGeometry(0.2, 0.3, 2.5, 8)), Mats.alien_joint); bar.rotation.x = Math.PI / 2; bar.position.z = 1.25; this.emitter.add(bar); this.emitTip = new THREE.Object3D(); this.emitTip.position.z = 2.5; this.emitter.add(this.emitTip); hull.add(this.emitter);
      this.hips = HIP_DEF.map((h) => new THREE.Vector3(...h));
      for (let i = 0; i < 3; i++) { const mk = (len, r0, r1) => { const gm = addWhite(new THREE.CylinderGeometry(r1, r0, len, 8)); gm.translate(0, len / 2, 0); const m = new THREE.Mesh(gm, Mats.alien_joint); m.castShadow = true; m.frustumCulled = false; this.group.add(m); return m; }; const up = mk(11, 0.45, 0.32), lo = mk(13, 0.32, 0.18); const ft = new THREE.Mesh(addWhite(new THREE.CylinderGeometry(0.4, 1.2, 0.9, 3)), Mats.alien_hull); ft.geometry.translate(0, 0.45, 0); ft.castShadow = true; this.group.add(ft); for (const p of [up, lo, ft]) p.scale.setScalar(k); this.legs.push({ up, lo, ft }); }
      hull.scale.setScalar(k);
    }
    this.group.add(this.hull);
    for (let i = 0; i < 3; i++) { const L = this.legs[i]; L.rest = new THREE.Vector3(this.hips[i].x, 0, this.hips[i].z).normalize().multiplyScalar(this.restR); L.foot = new THREE.Vector3(); L.from = new THREE.Vector3(); L.to = new THREE.Vector3(); L.stepT = -1; L.out = new THREE.Vector3(this.hips[i].x, 0, this.hips[i].z).normalize(); this._ideal(i, L.foot); }
    this.lastStep = 0; this.stepOrder = 0;
    // searchlight
    this.cone = makeLightCone(70 * k, 12 * k); this.group.add(this.cone);
    this.spot = new THREE.SpotLight(0xcfefff, 3200, 110 * k, 0.19, 0.5, 1.6); this.group.add(this.spot, this.spot.target);
    this.beam = makeBeam(); this.group.add(this.beam);
    this.beamLight = new THREE.PointLight(0xff7a30, 0, 40, 1.6); this.group.add(this.beamLight);
    this.eyeDir = new THREE.Vector3(0, -0.5, 1).normalize(); this.eyeWorld = new THREE.Vector3(); this.lookPt = new THREE.Vector3(node.x, 0, node.z + 20);
    this._pose(0);
  }
  _ideal(i, out) { const L = this.legs[i]; const c = Math.cos(this.yaw), s = Math.sin(this.yaw); out.set(this.pos.x + L.rest.x * c + L.rest.z * s + this.vel.x * 1.1, 0, this.pos.z - L.rest.x * s + L.rest.z * c + this.vel.z * 1.1); return out; }

  hear(pos, strength) {
    if (this.puppet) return;
    if (this.state === 'dead' || this.state === 'stunned' || this.state === 'hunt') return;
    this.suspicion = Math.min(0.95, this.suspicion + strength * 0.35); this.lastKnown.copy(pos);
    if (this.state === 'patrol' || this.state === 'search') { this.setState('investigate'); this.t = 14; }
  }
  setState(s) {
    if (this.state === s) return; const prev = this.state; this.state = s; const A = this.raid.audio;
    if (s === 'hunt') { A.play('tripod_alert', { pos: this.pos, max: 260, vol: 1 }); if (prev !== 'hunt') setTimeout(() => this.state === 'hunt' && A.play('tripod_hymn', { pos: this.pos, max: 420, vol: 1, jitter: 0 }), 900); this.attack = 'idle'; this.attackT = 1.2; this.raid.onTripodAlert(this); }
    if (s === 'investigate' && prev === 'patrol') A.play('tripod_hymn', { pos: this.pos, max: 380, vol: 0.6, rate: 1.06 });
  }
  stun() {
    if (this.state === 'dead' || this.puppet) return; const d = Math.max(5, 12 - this.stunCount * (this.boss ? 2 : 0)); this.stunCount++;
    this.setState('stunned'); this.t = d; this.attack = 'idle'; this.beam.visible = false; this.beamLight.intensity = 0; this.raid.audio.stopLoop('beam' + this.id); this.raid.audio.play('tripod_stun', { pos: this.pos, max: 300 });
  }
  // returns damage applied
  hit(point, dmg, weapon, from) {
    if (this.state === 'dead' || this.puppet) return 0; const mul = weapon ? weapon.tripodMul : 0.05;
    const eyeOpen = this.attack === 'charge' || this.attack === 'fire' || this.state === 'stunned';
    const onEye = point.distanceTo(this.eyeWorld) < 1.7 * this.k;
    let d = dmg * mul * 0.5; if (onEye) d = eyeOpen ? dmg * Math.max(mul, 0.35) * 1.5 : dmg * mul;
    if (this.state === 'stunned') d *= 1.25;
    this.hp -= d; this.raid.fx.impact(point, _a.copy(point).sub(this.pos).normalize(), 'alien'); this.raid.audio.play('impact_alien', { pos: point, max: 120, vol: onEye ? 1 : 0.6 });
    if (this.attack === 'charge' && onEye) { this.chargeDmg += d; if (this.chargeDmg > (this.boss ? 260 : 110)) { this.attack = 'idle'; this.attackT = 3.5; this.raid.audio.play('tripod_stun', { pos: this.pos, max: 240, rate: 1.3 }); this.raid.toast('Staggered — its eye flinched shut'); } }
    if (this.state === 'patrol' || this.state === 'investigate' || this.state === 'search') { const who = from || this.raid.nearestPlayer(this.pos); this.target = who; this.lastKnown.copy(who.pos); this.suspicion = 1; this.setState('hunt'); }
    if (this.hp <= 0) this.die();
    return d;
  }
  die() {
    if (this.state === 'dead') return; this.state = 'dead'; this.deadT = 0; this.beam.visible = false; this.beamLight.intensity = 0; this.cone.visible = false; this.spot.intensity = 0; const A = this.raid.audio; A.stopLoop('beam' + this.id); A.stopLoop('servo' + this.id);
    A.play('tripod_death', { pos: this.pos, max: 600, vol: 1, jitter: 0 }); this.fallDir = new THREE.Vector3(Math.sin(this.yaw + 0.6), 0, Math.cos(this.yaw + 0.6)); this.raid.onTripodDeath(this);
  }

  _targets() { const r = this.raid; const out = [r.player]; if (this.puppet) return out; for (const v of r.rivals) if (!v.dead) out.push(v); return out; }
  _see(tg, dt) {
    // returns visibility 0..1 for a human target
    if (tg.dead || tg.downed) return 0; const ex = this.eyeWorld; const ty = tg.pos.y + (tg.crouch ? 0.7 : 1.3);
    _a.set(tg.pos.x - ex.x, ty - ex.y, tg.pos.z - ex.z); const dist = _a.length(); if (dist > 105 * this.k) return 0; _a.multiplyScalar(1 / dist);
    const ang = Math.acos(THREE.MathUtils.clamp(_a.dot(this.eyeDir), -1, 1)); const hd = Math.hypot(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z);
    let v = 0; if (ang < 0.2) v = 1; else if (ang < 0.3) v = 0.45; else if (hd < 20 && !tg.crouch) v = 0.25; else if (this.state === 'hunt' && ang < 0.8) v = 0.5;
    if (v <= 0) return 0;
    if (tg.indoor) return 0;
    if (!this.raid.world.los(ex.x, ex.y, ex.z, tg.pos.x, ty, tg.pos.z)) return 0;
    const sp = tg.speedNow || 0; v *= tg.crouch ? (sp > 0.3 ? 0.55 : 0.3) : (sp > 5.2 ? 1.6 : sp > 0.3 ? 1 : 0.6);
    v *= 1.35 - dist / (105 * this.k); if (tg.lit) v *= 1.5;
    return Math.max(0, v);
  }

  update(dt) {
    const raid = this.raid, world = raid.world, A = raid.audio; this.t -= dt;
    if (this.state === 'dead') { this._death(dt); return; }
    // ---------- perception
    if (this.puppet) this._net(dt); else {
    let seenAny = 0;
    if (this.state !== 'stunned') {
      let p = raid.player, v = this._see(p, dt); const other = raid.coop && raid.coop.partner; if (other) { const v2 = this._see(other, dt); if (v2 > v) { p = other; v = v2; } } seenAny = v;
      if (v > 0) { this.suspicion = Math.min(1.2, this.suspicion + v * dt * (this.state === 'hunt' ? 2 : 0.85)); if (this.suspicion > 0.5 || this.state === 'hunt') this.lastKnown.copy(p.pos); }
      else this.suspicion = Math.max(0, this.suspicion - dt * (this.state === 'hunt' ? 0.05 : 0.11));
      { const lp = raid.player; lp.detect = Math.max(lp.detect, this.state === 'hunt' && this.target === lp ? 1 : (p === lp || Math.hypot(lp.pos.x - this.pos.x, lp.pos.z - this.pos.z) < 60 ? this.suspicion : 0)); if (v > 0 && p === lp) lp.seenBy = this; }
      if (this.suspicion >= 1 && this.state !== 'hunt') { this.target = p; this.setState('hunt'); }
      else if (this.suspicion > 0.45 && this.state === 'patrol') { this.setState('investigate'); this.t = 10; }
      // rivals
      this.rivalT = (this.rivalT || 0) - dt;
      if (this.rivalT <= 0 && this.state !== 'hunt') { this.rivalT = 0.7; for (const r of raid.rivals) if (!r.dead && this._see(r, 0.7) > 0.5 && Math.random() < 0.5) { this.target = r; this.lastKnown.copy(r.pos); this.setState('hunt'); break; } }
    }
    // ---------- state logic
    let moveTo = null, speed = 2.6 * this.k;
    if (this.state === 'patrol') {
      if (this.hold) { moveTo = Math.hypot(this.hold.x - this.pos.x, this.hold.z - this.pos.z) > this.hold.r ? this.hold : null; this.holdT = (this.holdT || 0) - dt; if (!moveTo && this.holdT <= 0) { this.holdT = 6 + Math.random() * 8; const a = Math.random() * 6.28; this.wander = { x: this.hold.x + Math.cos(a) * this.hold.r * 0.8, z: this.hold.z + Math.sin(a) * this.hold.r * 0.8 }; } if (!moveTo && this.wander && Math.hypot(this.wander.x - this.pos.x, this.wander.z - this.pos.z) > 3) moveTo = this.wander; }
      else { if (!this.nextNode || Math.hypot(this.nextNode.x - this.pos.x, this.nextNode.z - this.pos.z) < 3) { const cur = this.nextNode || this.node; const opts = cur.links.filter((n) => n !== this.prevNode); this.prevNode = cur; this.node = cur; this.nextNode = (opts.length ? opts : cur.links)[Math.floor(Math.random() * (opts.length || cur.links.length))] || cur; this.pause = Math.random() < 0.3 ? 3 + Math.random() * 5 : 0; }
        this.pause -= dt; if (this.pause <= 0) moveTo = this.nextNode; }
      this.hymnT -= dt; if (this.hymnT <= 0) { this.hymnT = 35 + Math.random() * 50; A.play('tripod_hymn', { pos: this.pos, max: 460, vol: 0.55 }); raid.onHymn(this); }
    } else if (this.state === 'investigate' || this.state === 'search') {
      if (Math.hypot(this.lastKnown.x - this.pos.x, this.lastKnown.z - this.pos.z) > 24) moveTo = this.lastKnown; speed = 3.6 * this.k;
      if (this.t <= 0) { this.setState('patrol'); this.nextNode = world.nearestNode(this.pos.x, this.pos.z); }
    } else if (this.state === 'hunt') {
      const tg = this.target; speed = 4.6 * this.k;
      if (!tg || tg.dead || tg.downed) { this.target = null; this.suspicion = 0.4; this.setState('search'); this.t = 10; }
      else {
        const vis = this._see(tg, dt); if (vis > 0) { this.lostT = 0; this.lastKnown.copy(tg.pos); } else this.lostT += dt;
        if (this.lostT > 9 && this.attack === 'idle') { this.setState('search'); this.t = 16; this.suspicion = 0.5; this.target = null; raid.onTripodLost(this); }
        const hd = Math.hypot(this.lastKnown.x - this.pos.x, this.lastKnown.z - this.pos.z); if (hd > 38) moveTo = this.lastKnown; else if (hd < 14 && this.attack === 'idle') { moveTo = { x: this.pos.x * 2 - this.lastKnown.x, z: this.pos.z * 2 - this.lastKnown.z }; speed = 2 * this.k; }
        this._attack(dt, tg, vis);
      }
    } else if (this.state === 'stunned') { if (this.t <= 0) { const who = raid.nearestPlayer(this.pos); this.setState('hunt'); this.target = who; this.lastKnown.copy(who.pos); this.lostT = 0; } }
    // ---------- locomotion
    if (this.attack === 'charge' || this.attack === 'fire') speed *= 0.25;
    if (moveTo && this.state !== 'stunned') {
      const dx = moveTo.x - this.pos.x, dz = moveTo.z - this.pos.z; const d = Math.hypot(dx, dz);
      if (d > 0.5) { const want = Math.atan2(dx, dz); let dy = want - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += THREE.MathUtils.clamp(dy, -dt * 0.7, dt * 0.7); const fwd = Math.max(0.15, Math.cos(dy)); this.speed += (speed * fwd - this.speed) * Math.min(1, dt * 1.2); } else this.speed *= 1 - Math.min(1, dt * 2);
    } else this.speed *= 1 - Math.min(1, dt * 1.5);
    this.vel.set(Math.sin(this.yaw) * this.speed, 0, Math.cos(this.yaw) * this.speed);
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    const H = world.half - 6; this.pos.x = THREE.MathUtils.clamp(this.pos.x, -H, H); this.pos.z = THREE.MathUtils.clamp(this.pos.z, Math.max(-H, world.waterZ + 8), H);
    }
    if (this.state === 'dead') return;
    const sinkT = this.state === 'stunned' ? 7.5 * this.k : 0; this.sink += (sinkT - this.sink) * Math.min(1, dt * 1.4);
    // ---------- gait
    let moving = 0; for (const L of this.legs) if (L.stepT >= 0) moving++;
    this.lastStep += dt;
    if (moving === 0 && this.state !== 'stunned') {
      let worst = -1, wd = 0; for (let i = 0; i < 3; i++) { this._ideal(i, _a); const d = _a.distanceTo(this.legs[i].foot); if (d > wd) { wd = d; worst = i; } }
      if (wd > 4.2 * this.k || (wd > 1.2 && this.lastStep > 2.2)) { const L = this.legs[worst]; L.from.copy(L.foot); this._ideal(worst, L.to); L.to.x += this.vel.x * 0.5; L.to.z += this.vel.z * 0.5; L.stepT = 0; L.dur = THREE.MathUtils.clamp(0.95 - this.speed * 0.06, 0.55, 0.95); this.lastStep = 0; }
    }
    let bob = 0;
    for (const L of this.legs) if (L.stepT >= 0) {
      L.stepT += dt / L.dur; const t = Math.min(1, L.stepT), e = t * t * (3 - 2 * t);
      L.foot.lerpVectors(L.from, L.to, e); L.foot.y = Math.sin(t * Math.PI) * 4.5 * this.k; bob += Math.sin(t * Math.PI);
      if (t >= 1) { L.stepT = -1; L.foot.y = 0; this._footfall(L.foot); }
    }
    this.pos.y = this.standH - this.sink + bob * 0.5 + Math.sin(raid.time * 0.9 + this.id) * 0.25;
    // ---------- eye / searchlight
    this.sweepT += dt;
    let wantPt = _b;
    if (this.state === 'patrol') { const a = this.yaw + Math.sin(this.sweepT * 0.42) * 1.25, r = 34 + Math.sin(this.sweepT * 0.23) * 14; wantPt.set(this.pos.x + Math.sin(a) * r, 0, this.pos.z + Math.cos(a) * r); }
    else if (this.state === 'stunned') wantPt.set(this.pos.x + Math.sin(this.yaw) * 8, 0, this.pos.z + Math.cos(this.yaw) * 8);
    else if (this.state === 'hunt' && this.target && this.lostT < 1.2) wantPt.set(this.target.pos.x, 0.8, this.target.pos.z);
    else { const a = this.sweepT * 1.3, r = 5 + 4 * Math.sin(this.sweepT * 0.7); wantPt.set(this.lastKnown.x + Math.sin(a) * r, 0, this.lastKnown.z + Math.cos(a) * r); }
    if (this.puppet && this.netS) wantPt.set(this.netS[7], this.state === 'hunt' ? 0.8 : 0, this.netS[8]);
    this.lookPt.lerp(wantPt, Math.min(1, dt * (this.puppet ? 6 : this.state === 'hunt' ? 3.2 : 1.5)));
    this._pose(dt);
    // sounds
    A.loop('servo' + this.id, 'tripod_servo_loop', 0.35 + Math.min(0.5, this.speed * 0.12), this.pos, 150, 0.85 + this.speed * 0.05);
    // emissive colour
    const tc = this.state === 'hunt' && this.attack === 'charge' ? 0xffffff : STATE_COL[this.state]; this.emitCol.lerp(_col.setHex(tc), Math.min(1, dt * 4)); this.emit.emissive.copy(this.emitCol);
    this.emit.emissiveIntensity = this.state === 'stunned' ? 0.4 + Math.random() * 1.5 * (Math.random() < 0.2 ? 1 : 0) : (this.attack === 'charge' ? 4 + this.attackP * 14 : 4.5);
    this.cone.material.uniforms.col.value.copy(this.emitCol).lerp(_white, 0.45); this.spot.color.copy(this.cone.material.uniforms.col.value);
    const on = this.state !== 'stunned'; this.cone.material.uniforms.power.value = on ? 1 : 0; this.spot.intensity = on ? 3200 * this.k : 0;
  }

  // Guest side: follow the host's snapshot instead of thinking.
  _net(dt) {
    const s = this.netS, raid = this.raid, A = raid.audio; if (!s) return;
    const st = ['patrol', 'investigate', 'search', 'hunt', 'stunned', 'dead'][s[4]] || 'patrol';
    if (st === 'dead') { this.die(); return; }
    this.target = raid.coop ? raid.coop.targetFor(s[12]) : null;
    if (st !== this.state) { if (st === 'stunned') A.play('tripod_stun', { pos: this.pos, max: 300 }); this.setState(st); if (st === 'patrol' && this.wasHuntMe) raid.onTripodLost(this); }
    this.wasHuntMe = st === 'hunt' && this.target === raid.player;
    const dx = s[1] - this.pos.x, dz = s[2] - this.pos.z; if (dx * dx + dz * dz > 3600) { this.pos.x = s[1]; this.pos.z = s[2]; for (let i = 0; i < 3; i++) this._ideal(i, this.legs[i].foot); } else { const k = Math.min(1, dt * 3); this.pos.x += dx * k; this.pos.z += dz * k; }
    let dy = s[3] - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * Math.min(1, dt * 4); this.speed = s[13]; this.vel.set(Math.sin(this.yaw) * this.speed, 0, Math.cos(this.yaw) * this.speed);
    this.hp = s[6]; this.suspicion = s[11]; this.lostT = 0; this.lastKnown.set(s[7], 0, s[8]);
    const at = ['idle', 'charge', 'fire'][s[5]] || 'idle';
    if (at !== this.attack) {
      if (at === 'charge') { A.play('tripod_charge', { pos: this.pos, max: 300, jitter: 0 }); if (this.target === raid.player) raid.onBeamWarn(this); this.beamPt.set(s[9], 0, s[10]); }
      if (at === 'fire') { this.beamPt.set(s[9], 0, s[10]); raid.gfx.addShake(0.25); }
      if (this.attack === 'fire') { this.beam.visible = false; this.beamLight.intensity = 0; A.stopLoop('beam' + this.id, 0.15); A.play('tripod_beam_end', { pos: this.beamPt, max: 200 }); }
      this.attack = at;
    }
    this.attackP = s[14];
    if (at === 'fire') { const k = Math.min(1, dt * 10); this.beamPt.x += (s[9] - this.beamPt.x) * k; this.beamPt.z += (s[10] - this.beamPt.z) * k; this._beam(dt); }
    const lp = raid.player, d = Math.hypot(lp.pos.x - this.pos.x, lp.pos.z - this.pos.z);
    lp.detect = Math.max(lp.detect, st === 'hunt' && this.target === lp ? 1 : d < 90 ? this.suspicion * (1 - d / 140) : 0);
  }

  _attack(dt, tg, vis) {
    const raid = this.raid, A = raid.audio; this.attackT -= dt; this.attackP = 0;
    if (this.attack === 'idle') { if (this.attackT <= 0 && vis > 0 && Math.hypot(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z) < 95 * this.k) { this.attack = 'charge'; this.attackT = this.boss ? 1.5 : 1.9; this.chargeT = this.attackT; this.chargeDmg = 0; A.play('tripod_charge', { pos: this.pos, max: 300, jitter: 0 }); const a = Math.random() * 6.28; this.beamPt.set(tg.pos.x + Math.cos(a) * 7, 0, tg.pos.z + Math.sin(a) * 7); if (tg === raid.player) raid.onBeamWarn(this); } }
    else if (this.attack === 'charge') { this.attackP = 1 - this.attackT / this.chargeT; if (this.attackT <= 0) { this.attack = 'fire'; this.attackT = this.boss ? 3.6 : 2.8; raid.gfx.addShake(0.25); } }
    else if (this.attack === 'fire') {
      // beam point chases the target along the ground
      const tgt = this.lostT < 0.6 ? tg.pos : this.lastKnown; _a.set(tgt.x - this.beamPt.x, 0, tgt.z - this.beamPt.z); const d = _a.length(); const sp = (this.boss ? 9.2 : 7.6) * dt; if (d > 0.01) this.beamPt.addScaledVector(_a, Math.min(1, sp / d));
      this._beam(dt);
      if (this.attackT <= 0) { this.attack = 'idle'; this.attackT = this.boss ? 2.2 : 3.2; this.beam.visible = false; this.beamLight.intensity = 0; A.stopLoop('beam' + this.id, 0.15); A.play('tripod_beam_end', { pos: this.beamPt, max: 200 }); }
    }
  }
  _beam(dt) {
    const raid = this.raid, world = raid.world; const o = this.emitTip.getWorldPosition(_a); const end = _b.copy(this.beamPt); end.y = 0;
    const ind = world.isIndoor(end.x, end.z); if (ind) end.y = 3.4;
    _c.subVectors(end, o); let len = _c.length(); _c.multiplyScalar(1 / len); const hit = {}; const t = world.raycast(o.x, o.y, o.z, _c.x, _c.y, _c.z, len, hit); const blocked = t < len - 0.2; if (blocked) { len = t; end.copy(o).addScaledVector(_c, t); }
    this.beam.visible = true; this.beam.position.copy(o); this.beam.lookAt(end); const w = (0.22 + Math.random() * 0.06) * this.k; this.beam.scale.set(w, w, len); this.beam.material.uniforms.time.value = raid.time;
    this.beamLight.position.copy(end).y += 0.8; this.beamLight.intensity = 260 + Math.random() * 120;
    raid.audio.loop('beam' + this.id, 'tripod_beam_loop', 1, end, 220);
    const fx = raid.fx; for (let i = 0; i < 3; i++) fx.glow.spawn(end.x, end.y + 0.1, end.z, (Math.random() - 0.5) * 9, 2 + Math.random() * 7, (Math.random() - 0.5) * 9, 0.12, 0.5 + Math.random() * 0.5, 1, 0.6, 0.2, 1, 0, 14, 0.4);
    if (Math.random() < dt * 30) fx.smoke.spawn(end.x, end.y + 0.3, end.z, (Math.random() - 0.5) * 2, 2.5, (Math.random() - 0.5) * 2, 1.4, 2.4, 0.1, 0.09, 0.08, 0.4, 2.2, -0.2, 0.4);
    this.scorchT = (this.scorchT || 0) - dt; if (this.scorchT <= 0 && end.y < 0.5) { this.scorchT = 0.12; fx.scorch(end, 2.6); if (Math.random() < 0.25) raid.addFire(end.x, end.z, 5); }
    // damage
    for (const h of this._targets()) { const d = Math.hypot(h.pos.x - end.x, h.pos.z - end.z); const direct = !blocked || end.y < 2.4;
      if (ind && h.indoor === ind && d < 7) raid.damageHuman(h, 9 * dt, { type: 'heat', from: this });
      else if (direct && d < 2.3 * this.k && Math.abs(h.pos.y - end.y) < 2.5) raid.damageHuman(h, (this.boss ? 95 : 78) * dt * (1.3 - d / (2.3 * this.k) * 0.6), { type: 'beam', from: this });
      else if (direct && d < 5.5 && h === raid.player) raid.heatNear = Math.max(raid.heatNear, 1 - d / 5.5); }
    raid.noise(end, 60, 0.2, this);
  }
  _footfall(p) {
    const raid = this.raid; const dp = Math.hypot(p.x - raid.player.pos.x, p.z - raid.player.pos.z);
    raid.audio.play('tripod_step', { pos: p, max: 240, vol: 1, delayByDist: true }); raid.fx.dust(p, 2.4 * this.k, dp < 90 ? 12 : 0, 0.36);
    if (dp < 70) raid.gfx.addShake(Math.max(0, 0.55 * (1 - dp / 70)) * this.k);
    for (const h of this._targets()) { const d = Math.hypot(h.pos.x - p.x, h.pos.z - p.z); if (d < 2.4 * this.k) raid.damageHuman(h, 70, { type: 'stomp', from: this }); }
  }
  _pose(dt) {
    const k = this.k; this.hull.position.copy(this.pos);
    // lean into motion
    this.hull.rotation.set(this.speed * 0.012, this.yaw, Math.sin(this.raid.time * 0.7 + this.id) * 0.015, 'YXZ');
    this.hull.updateMatrixWorld(true);
    this.eye.getWorldPosition(this.eyeWorld);
    this.eyeDir.subVectors(this.lookPt, this.eyeWorld).normalize();
    // aim eye + emitter (local orientation toward lookPt)
    _m.lookAt(this.lookPt, this.eyeWorld, UP); _q.setFromRotationMatrix(_m); const hq = this.hull.getWorldQuaternion(_hq).invert(); this.eye.quaternion.copy(hq).multiply(_q);
    const tgt = this.attack === 'fire' || this.attack === 'charge' ? this.beamPt : this.lookPt; this.emitter.getWorldPosition(_a); _m.lookAt(tgt, _a, UP); _q.setFromRotationMatrix(_m); this.emitter.quaternion.copy(hq).multiply(_q);
    this.cone.position.copy(this.eyeWorld); this.cone.lookAt(this.lookPt);
    this.spot.position.copy(this.eyeWorld); this.spot.target.position.copy(this.lookPt); this.spot.target.updateMatrixWorld();
    // legs
    for (let i = 0; i < 3; i++) {
      const L = this.legs[i]; const hip = _a.copy(this.hips[i]).multiplyScalar(k).applyMatrix4(_m.makeRotationFromEuler(this.hull.rotation)).add(this.pos);
      const ankle = _b.copy(L.foot); ankle.y += 0.9 * k;
      const dir = _c.subVectors(ankle, hip); let d = dir.length(); const maxD = this.U + this.L - 0.3; if (d > maxD) { d = maxD; } dir.normalize();
      const cosA = THREE.MathUtils.clamp((this.U * this.U + d * d - this.L * this.L) / (2 * this.U * d), -1, 1); const sinA = Math.sqrt(1 - cosA * cosA);
      const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw); const pole = _d.set(L.out.x * cy + L.out.z * sy, 1.15, -L.out.x * sy + L.out.z * cy); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
      const knee = pole.multiplyScalar(this.U * sinA).addScaledVector(dir, this.U * cosA).add(hip);
      L.up.position.copy(hip); L.up.quaternion.setFromUnitVectors(UP, _c.subVectors(knee, hip).normalize());
      L.lo.position.copy(knee); const lowDir = _c.subVectors(ankle, knee); const ll = lowDir.length(); lowDir.normalize(); L.lo.quaternion.setFromUnitVectors(UP, lowDir); L.lo.scale.set(k, k * Math.min(1.08, ll / this.L), k);
      L.ft.position.copy(L.foot); L.ft.rotation.y = this.yaw + Math.atan2(L.out.x, L.out.z);
    }
  }
  _death(dt) {
    this.deadT += dt; const t = this.deadT; const raid = this.raid;
    if (t < 4.5) {
      const f = Math.min(1, t / 3.6); const e = f * f; this.pos.y = this.standH - (this.standH - 2.6 * this.k) * e; this.pos.addScaledVector(this.fallDir, dt * 4 * (1 - f));
      this.hull.position.copy(this.pos); this.hull.rotation.set(e * 0.9, this.yaw, e * 0.45, 'YXZ'); this._legsOnly();
      this.emit.emissiveIntensity = Math.random() < 0.3 ? 3 * (1 - f) : 0;
      if (Math.random() < dt * 14) raid.fx.explosion(_a.copy(this.pos).add(_b.set((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 6)), 0.6, [0.4, 0.9, 1]);
      if (!this.landed && f >= 1) { this.landed = true; raid.gfx.addShake(1.4); raid.fx.dust(this.pos, 8, 40, 0.3); raid.fx.explosion(_a.copy(this.pos), 2.2, [0.5, 0.9, 1]); raid.audio.play('explosion', { pos: this.pos, max: 500 }); raid.world.addCol(this.pos.x, this.pos.z, 3.4 * this.k, 4.2 * this.k, this.yaw, 0, 4.5 * this.k, 0); raid.spawnCore(this); }
    } else if (Math.random() < dt * 1.5) raid.fx.smoke.spawn(this.pos.x, this.pos.y + 1, this.pos.z, 0.4, 1.6, 0.2, 2, 5, 0.07, 0.07, 0.08, 0.4, 1.4, -0.05, 0.1);
  }
  _legsOnly() { const k = this.k; this.hull.updateMatrixWorld(true); for (let i = 0; i < 3; i++) { const L = this.legs[i]; const hip = _a.copy(this.hips[i]).multiplyScalar(k).applyMatrix4(_m.makeRotationFromEuler(this.hull.rotation)).add(this.pos); const ankle = _b.copy(L.foot); ankle.y = 0.9 * k; const dir = _c.subVectors(ankle, hip); let d = Math.min(dir.length(), this.U + this.L - 0.3); dir.normalize(); const cosA = THREE.MathUtils.clamp((this.U * this.U + d * d - this.L * this.L) / (2 * this.U * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA); const pole = _d.set(L.out.x, 0.6, L.out.z); pole.addScaledVector(dir, -pole.dot(dir)).normalize(); const knee = pole.multiplyScalar(this.U * sinA).addScaledVector(dir, this.U * cosA).add(hip); if (knee.y < 0.4) knee.y = 0.4; L.up.position.copy(hip); L.up.quaternion.setFromUnitVectors(UP, _c.subVectors(knee, hip).normalize()); L.lo.position.copy(knee); L.lo.quaternion.setFromUnitVectors(UP, _c.subVectors(ankle, knee).normalize()); } }
  // ray test for bullets: returns t or -1
  rayHit(o, d, maxT) {
    let best = -1; const test = (c, r) => { _a.subVectors(c, o); const tc = _a.dot(d); if (tc < 0) return; const d2 = _a.lengthSq() - tc * tc; if (d2 > r * r) return; const t = tc - Math.sqrt(r * r - d2); if (t > 0 && t < maxT && (best < 0 || t < best)) best = t; };
    test(this.eyeWorld, 1.25 * this.k); test(this.pos, 3.7 * this.k);
    return best;
  }
  dispose() { this.raid.gfx.scene.remove(this.group); this.raid.audio.stopLoop('beam' + this.id); this.raid.audio.stopLoop('servo' + this.id); this.emit.dispose(); }
}

// ---------------------------------------------------------------- Lantern drone
export class Drone {
  constructor(raid, x, z, id) {
    this.raid = raid; this.id = id; this.pos = new THREE.Vector3(x, 7, z); this.hp = 55; this.dead = false; this.state = 'patrol'; this.suspicion = 0; this.t = 0; this.yaw = 0; this.dest = null; this.alertT = 0;
    this.group = new THREE.Group(); raid.gfx.scene.add(this.group); this.emit = Mats.emit_cyan.clone();
    const g = Assets.models['scene:actors/drone'];
    if (g) { const m = g.scene.clone(true); m.traverse((o) => { if (o.isMesh) { if (o.userData.matName === 'emit_cyan') o.material = this.emit; o.castShadow = true; } }); this.group.add(m); }
    else { const b = new THREE.Mesh(addWhite(new THREE.SphereGeometry(0.5, 14, 10)), Mats.alien_hull); const e = new THREE.Mesh(addWhite(new THREE.SphereGeometry(0.22, 10, 8)), this.emit); e.position.z = 0.42; this.group.add(b, e); }
    this.cone = makeLightCone(16, 3.2, 0x9ff0ff); this.group.add(this.cone); this.cone.rotation.x = Math.PI / 2 - 0.35;
  }
  hear(pos) { if (this.puppet) return; if (this.state === 'patrol') { this.dest = { x: pos.x, z: pos.z }; this.suspicion = Math.max(this.suspicion, 0.3); } }
  update(dt) {
    if (this.dead) return; const raid = this.raid; this.t += dt;
    if (this.puppet) { const s = this.netS; if (s) { if (s[4] === 2) { this.die(); return; } const k = Math.min(1, dt * 6); this.pos.x += (s[1] - this.pos.x) * k; this.pos.z += (s[2] - this.pos.z) * k; let dy = s[3] - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * k; const st = s[4] === 1 ? 'alert' : 'patrol'; if (st === 'alert' && this.state !== 'alert') raid.audio.play('drone_alert', { pos: this.pos, max: 120 }); this.state = st; this.suspicion = s[5]; }
      this.pos.y = 6.5 + Math.sin(this.t * 1.7 + this.id) * 0.5 + (this.state === 'alert' ? -1.5 : 0); this.group.position.copy(this.pos); this.group.rotation.set(Math.sin(this.t * 2.1) * 0.06, this.yaw, Math.sin(this.t * 1.3) * 0.08);
      this.emit.emissive.setHex(this.state === 'alert' ? 0xff3a22 : this.suspicion > 0.4 ? 0xffc060 : 0x58e6ff); this.cone.material.uniforms.col.value.copy(this.emit.emissive); raid.audio.loop('drone' + this.id, 'drone_loop', 0.7, this.pos, 45, this.state === 'alert' ? 1.25 : 1); return; }
    const p = raid.nearestPlayer(this.pos);
    const dxp = p.pos.x - this.pos.x, dzp = p.pos.z - this.pos.z, dp = Math.hypot(dxp, dzp);
    let sees = false;
    if (dp < 30 && !p.dead && !p.downed && !p.indoor) { const fwd = Math.sin(this.yaw) * dxp / (dp || 1) + Math.cos(this.yaw) * dzp / (dp || 1); if ((fwd > 0.3 || dp < 9) && raid.world.los(this.pos.x, this.pos.y, this.pos.z, p.pos.x, p.pos.y + 1, p.pos.z)) sees = true; }
    const rate = sees ? (p.crouch ? 0.35 : 0.9) * (1.3 - dp / 30) * ((p.speedNow || 0) > 0.3 ? 1 : 0.6) : -0.25;
    this.suspicion = THREE.MathUtils.clamp(this.suspicion + rate * dt, 0, 1.1); if (p === raid.player) p.detect = Math.max(p.detect, Math.min(1, this.suspicion));
    if (this.suspicion >= 1 && this.state !== 'alert') { this.state = 'alert'; this.alertT = 12; raid.audio.play('drone_alert', { pos: this.pos, max: 120 }); raid.onDroneAlert(this); }
    if (this.state === 'alert') { this.alertT -= dt; this.dest = { x: p.pos.x - dxp / (dp || 1) * 9, z: p.pos.z - dzp / (dp || 1) * 9 }; if (sees) { this.alertT = Math.max(this.alertT, 5); this.callT = (this.callT || 0) - dt; if (this.callT <= 0) { this.callT = 4; raid.noise(p.pos, 160, 1, this); } } if (this.alertT <= 0) { this.state = 'patrol'; this.suspicion = 0.3; } }
    if (!this.dest || Math.hypot(this.dest.x - this.pos.x, this.dest.z - this.pos.z) < 2) { if (this.state === 'patrol') { const s = raid.world.randomSpot(Math.random); this.dest = { x: s.x, z: s.z }; } }
    if (this.dest) { const dx = this.dest.x - this.pos.x, dz = this.dest.z - this.pos.z, d = Math.hypot(dx, dz) || 1; const sp = this.state === 'alert' ? 7 : 3.2; const want = Math.atan2(dx, dz); let dy = want - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += THREE.MathUtils.clamp(dy, -dt * 2, dt * 2); if (d > 1.5) { this.pos.x += Math.sin(this.yaw) * sp * dt; this.pos.z += Math.cos(this.yaw) * sp * dt; } }
    if (this.state === 'alert') { const want = Math.atan2(dxp, dzp); let dy = want - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * Math.min(1, dt * 4); }
    this.pos.y = 6.5 + Math.sin(this.t * 1.7 + this.id) * 0.5 + (this.state === 'alert' ? -1.5 : 0);
    this.group.position.copy(this.pos); this.group.rotation.set(Math.sin(this.t * 2.1) * 0.06, this.yaw, Math.sin(this.t * 1.3) * 0.08);
    this.emit.emissive.setHex(this.state === 'alert' ? 0xff3a22 : this.suspicion > 0.4 ? 0xffc060 : 0x58e6ff); this.cone.material.uniforms.col.value.copy(this.emit.emissive);
    raid.audio.loop('drone' + this.id, 'drone_loop', 0.7, this.pos, 45, this.state === 'alert' ? 1.25 : 1);
  }
  rayHit(o, d, maxT) { _a.subVectors(this.pos, o); const tc = _a.dot(d); if (tc < 0) return -1; const d2 = _a.lengthSq() - tc * tc; const r = 0.75; if (d2 > r * r) return -1; const t = tc - Math.sqrt(r * r - d2); return t > 0 && t < maxT ? t : -1; }
  hit(point, dmg) { if (this.dead || this.puppet) return; this.hp -= dmg; this.raid.fx.impact(point, _a.set(0, 1, 0), 'alien'); this.raid.audio.play('impact_alien', { pos: point, max: 80 }); this.suspicion = 1; if (this.hp <= 0) this.die(); }
  die() { this.dead = true; const raid = this.raid; raid.audio.stopLoop('drone' + this.id); raid.audio.play('drone_die', { pos: this.pos, max: 120 }); raid.fx.explosion(this.pos.clone(), 0.7, [0.4, 0.9, 1]); raid.gfx.scene.remove(this.group); raid.onDroneDeath(this); }
  dispose() { this.raid.gfx.scene.remove(this.group); this.raid.audio.stopLoop('drone' + this.id); this.emit.dispose(); }
}

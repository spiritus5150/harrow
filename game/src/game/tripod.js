import * as THREE from 'three';
import { Assets, Mats } from '../core/assets.js';
import { makeLightCone, makeBeam } from './fx.js';
import { buildPyre, buildGleaner, Chain, footMesh, clawMesh, probeMesh } from './tripodmodel.js';
import { BOSSES } from './opendata.js';

const UP = new THREE.Vector3(0, 1, 0), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _hq = new THREE.Quaternion(), _e = new THREE.Vector3(), _col = new THREE.Color(), _white = new THREE.Color(0xffffff);
const _t = new THREE.Vector3(), _t2 = new THREE.Vector3(), ZF = new THREE.Vector3(0, 0, 1);
const STATE_COL = { patrol: 0x58e6ff, investigate: 0xffc060, search: 0xffc060, hunt: 0xff3a22, stunned: 0x223040, dead: 0x000000 };

function addWhite(g) { g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; }

// A tentacle of the collector: an instanced chain from a root under the hull to a tip that either hangs and sways
// or is driven to a goal. 'claw' tentacles seize people; the 'probe' carries a camera head into buildings.
class Tentacle {
  constructor(T, root, kind) {
    this.T = T; this.root = root; this.kind = kind; this.chain = new Chain(T.group, kind === 'probe' ? 34 : 30, Mats.alien_joint, false);
    this.head = kind === 'probe' ? probeMesh(T.emit) : clawMesh(T.emit); this.head.scale.setScalar(T.k * (kind === 'probe' ? 1.5 : 1.25)); T.group.add(this.head);
    this.tip = new THREE.Vector3(); this.rootW = new THREE.Vector3(); this.goal = null; this.goalV = new THREE.Vector3(); this.speed = 10; this.ph = Math.random() * 6.28; this.init = false; this.look = null;
    if (kind === 'probe') { this.cone = makeLightCone(12, 3, 0xd8c8ff); this.head.add(this.cone); this.cone.visible = false; }
  }
  setGoal(v) { if (v) { this.goal = this.goalV.copy(v); } else this.goal = null; }
  update(dt, time) {
    const T = this.T, k = T.k, r = this.rootW.copy(this.root).applyMatrix4(T.hull.matrixWorld); let g;
    if (this.goal) g = this.goal; else { const len = (this.kind === 'probe' ? 6 : 8.5) * k; g = _t.set(r.x + Math.sin(time * 0.7 + this.ph) * 1.5 - T.vel.x * 0.7, Math.max(1.5, r.y - len + Math.sin(time * 1.1 + this.ph) * 0.6), r.z + Math.cos(time * 0.6 + this.ph * 1.7) * 1.5 - T.vel.z * 0.7); }
    if (!this.init) { this.tip.copy(g); this.init = true; }
    if (this.goal) { _t2.subVectors(g, this.tip); const d = _t2.length(), sp = this.speed * dt; if (d <= sp) this.tip.copy(g); else this.tip.addScaledVector(_t2, sp / d); } else this.tip.lerp(g, Math.min(1, dt * 2.2));
    // the curve leaves the belly downward, then bends to the tip, with a slow writhe
    const len = r.distanceTo(this.tip); const c = _t2.copy(r).lerp(this.tip, 0.42); c.y = Math.min(r.y, this.tip.y) + Math.abs(r.y - this.tip.y) * 0.2 - len * 0.04; c.x += Math.sin(time * 1.3 + this.ph) * len * 0.07 + (r.x - T.pos.x) * 0.9; c.z += Math.cos(time * 0.9 + this.ph) * len * 0.07 + (r.z - T.pos.z) * 0.9;
    const probe = this.kind === 'probe'; this.chain.lay(r, c, this.tip, (probe ? 0.3 : 0.42) * k, (probe ? 0.13 : 0.17) * k);
    const P = this.chain.pts, n = this.chain.n; this.head.position.copy(this.tip);
    if (this.look) _t.set(this.look.x - this.tip.x, (this.look.y || 0) + 1 - this.tip.y, this.look.z - this.tip.z).normalize(); else _t.subVectors(P[n], P[n - 2]).normalize();
    _q.setFromUnitVectors(ZF, _t); this.head.quaternion.slerp(_q, Math.min(1, dt * 6));
  }
  dispose() { this.chain.dispose(); }
}

export class Tripod {
  constructor(raid, node, o = {}) {
    // a raid boss is a variant of one of the castes (opendata BOSSES): bigger, tougher, its own colours, its own drop
    const BV = typeof o.boss === 'string' ? BOSSES[o.boss] : null; this.variant = BV ? o.boss : null; this.bossName = BV ? BV.n : ''; this.radK = (BV && BV.rad) || 1; this.spdK = this.variant === 'reaper' ? 1.25 : 1; this.patrolCol = BV ? BV.eye : 0;
    this.raid = raid; this.boss = !!o.boss; const k = this.k = BV ? BV.k : o.boss ? 1.3 : 1;
    this.U = 11 * k; this.L = 13 * k; this.standH = 17.5 * k; this.restR = 8.6 * k;
    this.hp = this.maxHp = BV ? BV.hp : o.boss ? 5200 : 2000; this.state = 'patrol'; this.t = 0; this.id = o.id || 0;
    this.pos = new THREE.Vector3(node.x, this.standH, node.z); this.yaw = Math.random() * 6.28; this.vel = new THREE.Vector3();
    this.node = node; this.prevNode = null; this.nextNode = null; this.speed = 0; this.hold = o.hold || null;
    this.eyeYaw = 0; this.eyePitch = -0.6; this.sweepT = Math.random() * 10; this.suspicion = 0; this.target = null; this.lastKnown = new THREE.Vector3(); this.lostT = 0;
    this.attack = 'idle'; this.attackT = 2 + Math.random() * 2; this.beamPt = new THREE.Vector3(); this.chargeDmg = 0; this.hymnT = 8 + Math.random() * 30; this.stunCount = 0; this.sink = 0; this.deadT = 0; this.tilt = new THREE.Vector3();
    this.group = new THREE.Group(); raid.gfx.scene.add(this.group);
    this.emit = Mats.emit_cyan.clone(); this.emit.emissive.setHex(STATE_COL.patrol); this.emitCol = new THREE.Color(STATE_COL.patrol);
    // caste: 'pyre' hunts and burns, 'gleaner' collects
    this.type = (BV ? BV.type : o.type) === 'gleaner' ? 'gleaner' : 'pyre'; const M = this.model = this.type === 'gleaner' ? buildGleaner(this.emit) : buildPyre(this.emit);
    this.hull = M.hull; this.eye = M.eye; this.emitter = M.emitter; this.emitTip = M.emitTip; this.hips = M.hips; this.hull.scale.setScalar(k);
    if (BV) { const tm = new Map(); this.hull.traverse((n) => { if (!n.isMesh || n.material === this.emit || n.material === Mats.char_cloth_b || (n.material.emissive && n.material.emissive.getHex() !== 0)) return; let m = tm.get(n.material); if (!m) { m = n.material.clone(); m.onBeforeCompile = n.material.onBeforeCompile; m.customProgramCacheKey = n.material.customProgramCacheKey; m.userData = n.material.userData; m.color.lerp(new THREE.Color(BV.tint), 0.72); tm.set(n.material, m); } n.material = m; }); this.tintMats = [...tm.values()]; this.tintLeg = tm.get(Mats.alien_hull); }
    this.legs = []; for (let i = 0; i < 3; i++) { const ch = new Chain(this.group, 16, this.tintLeg || Mats.alien_hull, true), ft = footMesh(); ft.scale.setScalar(k); this.group.add(ft); this.legs.push({ ch, ft, knee: new THREE.Vector3() }); }
    this.group.add(this.hull);
    for (let i = 0; i < 3; i++) { const L = this.legs[i]; L.rest = new THREE.Vector3(this.hips[i].x, 0, this.hips[i].z).normalize().multiplyScalar(this.restR); L.foot = new THREE.Vector3(); L.from = new THREE.Vector3(); L.to = new THREE.Vector3(); L.stepT = -1; L.out = new THREE.Vector3(this.hips[i].x, 0, this.hips[i].z).normalize(); this._ideal(i, L.foot); }
    this.lastStep = 0; this.stepOrder = 0;
    if (this.type === 'gleaner') {
      this.tents = M.roots.map((r) => new Tentacle(this, r, 'claw')); this.probeT = new Tentacle(this, M.probeRoot, 'probe');
      this.caught = 1 + Math.floor(Math.random() * 3); this.probe = { mode: 'idle', t: 14 + Math.random() * 20, sus: 0, ind: null, blind: 0, wpT: 0, look: null, wp: new THREE.Vector3() };
      this.grab = { mode: 'idle', t: 0, who: null, cd: 4, grip: 0, tent: this.tents[0], n: 0, block: 0 }; this.inCage = []; this.cageHp = 160; this.vip = false;
    }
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
    if (prev === 'hunt' && !this.puppet) { this._razeEnd(5); if (this.attack !== 'idle') { this.attack = 'idle'; this.attackT = 3; this.beam.visible = false; this.beamLight.intensity = 0; A.stopLoop('beam' + this.id, 0.15); } } // never carry a half-fired ray or a half-done demolition out of the hunt
    if (s === 'hunt') { A.play('tripod_alert', { pos: this.pos, max: 260, vol: 1 }); if (prev !== 'hunt') setTimeout(() => this.state === 'hunt' && A.play('tripod_hymn', { pos: this.pos, max: 420, vol: 1, jitter: 0 }), 900); this.attack = 'idle'; this.attackT = 1.2; this.raid.onTripodAlert(this); }
    if (s === 'investigate' && prev === 'patrol') A.play('tripod_hymn', { pos: this.pos, max: 380, vol: 0.6, rate: 1.06 });
  }
  stun() {
    if (this.state === 'dead' || this.puppet) return; const d = Math.max(5, 12 - this.stunCount * (this.boss ? 2 : 0)); this.stunCount++;
    if (this.tents) { this._release(true); this._probeEnd(10); this.openCages(); }
    this._razeEnd(6); this.setState('stunned'); this.t = d; this.attack = 'idle'; this.beam.visible = false; this.beamLight.intensity = 0; this.raid.audio.stopLoop('beam' + this.id); this.raid.audio.play('tripod_stun', { pos: this.pos, max: 300 });
  }
  // returns damage applied
  hit(point, dmg, weapon, from) {
    if (this.state === 'dead' || this.puppet || !Number.isFinite(dmg)) return 0; const mul = weapon && weapon.tripodMul !== undefined ? weapon.tripodMul : 0.05;
    if (this.type === 'gleaner') {
      if (this.grab.mode === 'lift' && this.grab.who && !this.grab.who.isRival) this.grab.grip -= dmg * 1.1; // gunfire loosens its hold
      if (this.caught > 0 || this.inCage.length || this.vip) for (const c of this.model.cages) { _b.copy(c.center).applyMatrix4(this.hull.matrixWorld); if (point.distanceTo(_b) < 1.9 * this.k) { // the basket latch
        this.cageHp -= dmg; this.raid.fx.impact(point, _a.set(0, 1, 0), 'metal'); this.raid.audio.play('impact_alien', { pos: point, max: 140, vol: 1, rate: 1.5 }); if (from && from.isPlayer && from === this.raid.player) this.raid.hud.hitmarker(this.cageHp <= 0);
        if (this.cageHp <= 0) { this.cageHp = 160; this.openCages(); this.lastKnown.copy((from || this.raid.player).pos); if (this.state === 'patrol') { this.setState('investigate'); this.t = 12; } } return dmg * 0.2; } }
      if (this.probe.mode !== 'idle' && point.distanceTo(this.probeT.tip) < 1.6 * this.k) { this.probe.hp = (this.probe.hp ?? 60) - dmg; this.raid.fx.impact(point, _a.set(0, 1, 0), 'alien'); this.raid.audio.play('impact_alien', { pos: point, max: 120, vol: 1 }); if (this.probe.hp <= 0) { this.probe.hp = 60; this._probeEnd(18); this.raid.toast('Its probe recoils — blinded'); this.lastKnown.copy((from || this.raid.player).pos); if (this.state === 'patrol') { this.setState('investigate'); this.t = 12; } } return dmg * 0.2; }
    }
    const eyeOpen = this.attack === 'charge' || this.attack === 'fire' || this.state === 'stunned';
    const onEye = point.distanceTo(this.eyeWorld) < (this.model.eyeR + 0.5) * this.k;
    let d = dmg * mul * 0.5; if (onEye) d = eyeOpen ? dmg * Math.max(mul, 0.35) * 1.5 : dmg * mul;
    if (this.state === 'stunned') d *= 1.25; if (onEye && eyeOpen && from === this.raid.player) d *= this.raid.perk.eyeMul;
    this.hp -= d; this.raid.fx.impact(point, _a.copy(point).sub(this.pos).normalize(), 'alien'); this.raid.audio.play('impact_alien', { pos: point, max: 120, vol: onEye ? 1 : 0.6 });
    if (this.attack === 'charge' && onEye) { this.chargeDmg += d; if (this.chargeDmg > (this.boss ? 260 : 110)) { this.attack = 'idle'; this.attackT = 3.5; this.raid.audio.play('tripod_stun', { pos: this.pos, max: 240, rate: 1.3 }); this.raid.toast('Staggered — its eye flinched shut'); } }
    if (this.state === 'patrol' || this.state === 'investigate' || this.state === 'search') { const who = from || this.raid.nearestPlayer(this.pos); this.target = who; this.lastKnown.copy(who.pos); this.suspicion = 1; this.setState('hunt'); }
    if (this.hp <= 0) this.die();
    return d;
  }
  die(quiet) {
    if (this.state === 'dead') return; if (this.tents && !this.puppet) { this._release(true); this._probeEnd(0); this.openCages(); } this.state = 'dead'; this.deadT = 0; this.beam.visible = false; this.beamLight.intensity = 0; this.cone.visible = false; this.spot.intensity = 0; const A = this.raid.audio; A.stopLoop('beam' + this.id); A.stopLoop('servo' + this.id);
    this.fallDir = new THREE.Vector3(Math.sin(this.yaw + 0.6), 0, Math.cos(this.yaw + 0.6)); if (quiet) return; A.play('tripod_death', { pos: this.pos, max: 600, vol: 1, jitter: 0 }); this.raid.onTripodDeath(this);
  }

  // the baskets come open: everyone inside drops free (host or solo decides; guests are told)
  openCages() {
    if (this.puppet || !this.tents) return; const n = this.caught, vip = this.vip, held = this.inCage; if (!n && !vip && !held.length) return;
    this.caught = 0; this.vip = false; this.inCage = []; const c = this.model.cages[0]; const pos = new THREE.Vector3().copy(c.center).applyMatrix4(this.hull.matrixWorld); pos.x = (pos.x + this.pos.x) / 2; pos.z = (pos.z + this.pos.z) / 2; const raid = this.raid;
    raid.audio.play('tripod_stun', { pos, max: 260, rate: 1.5 }); raid.fx.impact(pos, _a.set(0, -1, 0), 'metal');
    let anon = n; for (const h of held) { anon--; if (h.isRival) { if (h.caged === this) { h.uncage(pos); raid.onRivalFreed(h); } } else if (h === raid.player) { if (h.caged === this) h.uncage(); } else h.caged = null; }
    raid.onCagesOpen(this, Math.max(0, anon), vip, pos, false);
  }
  _targets() { const r = this.raid; const out = [r.player]; if (this.puppet) return out; for (const v of r.rivals) if (!v.dead) out.push(v); return out; }
  _see(tg, dt) {
    // returns visibility 0..1 for a human target
    if (tg.dead || tg.downed || tg.caged || tg.concealed) return 0; const ex = this.eyeWorld, X = this.raid.x; const ty = tg.pos.y + (tg.crouch ? 0.7 : 1.3);
    _a.set(tg.pos.x - ex.x, ty - ex.y, tg.pos.z - ex.z); const dist = _a.length(); if (dist > 105 * this.k * X.sightMul) return 0; _a.multiplyScalar(1 / dist);
    const ang = Math.acos(THREE.MathUtils.clamp(_a.dot(this.eyeDir), -1, 1)); const hd = Math.hypot(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z);
    let v = 0; if (ang < 0.2) v = 1; else if (ang < 0.3) v = 0.45; else if (hd < 20 && !tg.crouch) v = 0.25; else if (this.state === 'hunt' && ang < 0.8) v = 0.5;
    if (v <= 0) return 0;
    if (tg.indoor) return 0;
    if (!this.raid.world.los(ex.x, ex.y, ex.z, tg.pos.x, ty, tg.pos.z)) return 0; if (X.clouds.length && X.blocks(ex.x, ex.y, ex.z, tg.pos.x, ty, tg.pos.z)) return 0;
    const sp = tg.speedNow || 0; v *= tg.crouch ? (sp > 0.3 ? 0.55 : 0.3) : (sp > 5.2 ? 1.6 : sp > 0.3 ? 1 : 0.6);
    v *= 1.35 - dist / (105 * this.k * X.sightMul); if (tg.lit) v *= 1.5;
    return Math.max(0, v);
  }

  update(dt) {
    const raid = this.raid, world = raid.world, A = raid.audio; this.t -= dt;
    if (this.state === 'dead') { this._death(dt); return; }
    // ---------- perception
    if (this.puppet) this._net(dt); else {
    if (this.state !== 'stunned') {
      let p = raid.player, v = this._see(p, dt); if (raid.coop) for (const other of raid.coop.list) { const v2 = this._see(other, dt); if (v2 > v) { p = other; v = v2; } }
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
      const tg = this.target; speed = 4.6 * this.k * this.spdK;
      if (!tg || tg.dead || tg.downed) { this.target = null; this.suspicion = 0.4; this.setState('search'); this.t = 10; }
      else {
        const vis = this._see(tg, dt); if (vis > 0) { this.lostT = 0; this.lastKnown.copy(tg.pos); } else this.lostT += dt;
        if (this.type === 'gleaner' && (this.probe.mode !== 'idle' || this.grab.mode !== 'idle')) this.lostT = Math.min(this.lostT, 6);
        if (this.lostT > 9 && this.attack === 'idle') { this.setState('search'); this.t = 16; this.suspicion = 0.5; this.target = null; raid.onTripodLost(this); }
        const hd = Math.hypot(this.lastKnown.x - this.pos.x, this.lastKnown.z - this.pos.z);
        if (this.type === 'gleaner') { if (hd > 21) moveTo = this.lastKnown; this._gather(dt, tg, vis); }
        else { if (hd > 38) moveTo = this.lastKnown; else if (hd < 14 && this.attack === 'idle') { moveTo = { x: this.pos.x * 2 - this.lastKnown.x, z: this.pos.z * 2 - this.lastKnown.z }; speed = 2 * this.k; }
        this._attack(dt, tg, vis); }
        if (tg && this.state === 'hunt') { const rz = this._raze(dt, tg, vis); if (rz !== undefined) moveTo = rz; }
      }
    } else if (this.state === 'stunned') { if (this.t <= 0) { const who = raid.nearestPlayer(this.pos); this.setState('hunt'); this.target = who; this.lastKnown.copy(who.pos); this.lostT = 0; } }
    if (this.type === 'gleaner') { if (this.state !== 'stunned') this._probe(dt); this._grabUpdate(dt); if (this.probe.mode !== 'idle' || this.grab.mode === 'lift' || this.grab.mode === 'reach') { const pd = this.probe.ind && this.probe.mode !== 'idle' ? Math.hypot(this.probe.ind.x - this.pos.x, this.probe.ind.z - this.pos.z) : 0; moveTo = pd > 30 * this.k ? this.probe.ind : null; } }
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
      if (t >= 1) { L.stepT = -1; L.foot.y = 0; this._footfall(L.foot, L.rz); L.rz = false; }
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
    if (this.tents) { const tm = raid.time; for (const t of this.tents) t.update(dt, tm); this.probeT.update(dt, tm); const pc = this.probeT.cone; pc.visible = this.probe.mode === 'sweep' || this.probe.mode === 'deploy'; if (pc.visible) pc.material.uniforms.col.value.copy(this.emitCol).lerp(_white, 0.5); const cp = this.model.captives; for (let i = 0; i < cp.length; i++) cp[i].visible = i < this.caught; }
    // sounds
    A.loop('servo' + this.id, 'tripod_servo_loop', 0.35 + Math.min(0.5, this.speed * 0.12), this.pos, 150, 0.85 + this.speed * 0.05);
    // emissive colour
    const tc = this.state === 'hunt' && this.attack === 'charge' ? 0xffffff : this.patrolCol && this.state === 'patrol' ? this.patrolCol : this.type === 'gleaner' && this.state === 'patrol' ? 0xb48cff : this.grab && this.grab.mode === 'windup' ? 0xffffff : STATE_COL[this.state]; this.emitCol.lerp(_col.setHex(tc), Math.min(1, dt * 4)); this.emit.emissive.copy(this.emitCol);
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
    if (this.tents) this._netGleaner(dt, s);
    if (at === 'fire') { const k = Math.min(1, dt * 10); this.beamPt.x += (s[9] - this.beamPt.x) * k; this.beamPt.z += (s[10] - this.beamPt.z) * k; this._beam(dt); }
    const lp = raid.player, d = Math.hypot(lp.pos.x - this.pos.x, lp.pos.z - this.pos.z);
    lp.detect = Math.max(lp.detect, st === 'hunt' && this.target === lp ? 1 : d < 90 ? this.suspicion * (1 - d / 140) : 0);
  }

  // Bringing a building down. A machine leaves buildings alone; the one exception is a runner it has chased indoors and
  // cannot reach. It waits, then a Pyre burns the building from where it stands (or treads on it, if it is on top of it)
  // and a Gleaner walks over and treads on it. If the runner comes out first, it stops.
  _razeEnd(cool) { const Z = this.rz; if (!Z || Z.mode === 'idle') return; if (Z.mode === 'aim' || Z.mode === 'burn') { if (this.attack === 'fire' || this.beam.visible) { this.beam.visible = false; this.beamLight.intensity = 0; this.raid.audio.stopLoop('beam' + this.id, 0.15); this.raid.audio.play('tripod_beam_end', { pos: this.beamPt, max: 200 }); } this.attack = 'idle'; this.attackT = 3.2; } Z.mode = 'idle'; Z.b = null; Z.leg = null; Z.cool = cool; }
  _raze(dt, tg, vis) {
    const raid = this.raid, W = raid.world, k = this.k, Z = this.rz || (this.rz = { mode: 'idle', b: null, t: 0, cool: 0, leg: null, tg: null }); Z.cool -= dt;
    if (Z.mode === 'idle') {
      if (Z.cool > 0 || vis > 0 || this.attack !== 'idle' || tg.isRival || this.lostT < (this.type === 'gleaner' ? 7 : 4)) return undefined;
      if (this.tents && (this.probe.mode !== 'idle' || this.grab.mode !== 'idle')) return undefined;
      const b = W.buildingOf(tg.pos.x, tg.pos.z); if (!b || !raid.canRaze(b)) return undefined;
      if (Math.hypot(this.lastKnown.x - b.x, this.lastKnown.z - b.z) > b.r + 9) return undefined; // it has to know which building: the one it watched them go into
      const d = Math.hypot(b.x - this.pos.x, b.z - this.pos.z); if (d > 90 * k) return undefined;
      Z.b = b; Z.tg = tg; raid.razeWarn(b, this);
      if (this.type === 'pyre' && d > 16 * k) { Z.mode = 'aim'; Z.t = Z.t0 = 2.6; this.attack = 'charge'; this.chargeDmg = 0; this.beamPt.set(b.x, 0, b.z); raid.audio.play('tripod_charge', { pos: this.pos, max: 300, jitter: 0 }); }
      else { Z.mode = 'walk'; Z.t = 12 + d / (3 * k); }
    }
    const b = Z.b; this.lostT = Math.min(this.lostT, 8);
    // called off: the runner is out (or seen), the building is gone, or it was staggered out of its charge
    if (!b || b.razed || Z.tg !== tg || vis > 0 || W.buildingOf(tg.pos.x, tg.pos.z) !== b || ((Z.mode === 'aim' || Z.mode === 'burn') && this.attack === 'idle')) { this._razeEnd(5); return undefined; }
    if (Z.mode === 'aim') { Z.t -= dt; this.attackP = 1 - Z.t / Z.t0; this.lookPt.set(b.x, b.h * 0.5, b.z); if (Z.t <= 0) { Z.mode = 'burn'; Z.t = 2.4; this.attack = 'fire'; raid.gfx.addShake(0.25); } return null; }
    if (Z.mode === 'burn') { Z.t -= dt; this.beamPt.set(b.x + Math.sin(raid.time * 3.1) * b.hx * 0.5, 0, b.z + Math.cos(raid.time * 2.3) * b.hz * 0.5); this._beam(dt); if (Z.t <= 0) { this._razeEnd(14); raid.razeBuilding(b, this); } return null; }
    if (Z.mode === 'walk') { Z.t -= dt; if (Z.t <= 0) { this._razeEnd(8); return undefined; } const d = Math.hypot(b.x - this.pos.x, b.z - this.pos.z); if (d > 10.5 * k) return b;
      if (this.legs.every((L) => L.stepT < 0)) { let L = this.legs[0], bd = 1e9; for (const q of this.legs) { const dd = Math.hypot(q.foot.x - b.x, q.foot.z - b.z); if (dd < bd) { bd = dd; L = q; } } L.from.copy(L.foot); L.to.set(b.x, 0, b.z); L.stepT = 0; L.dur = 1.5; L.rz = true; this.lastStep = 0; Z.leg = L; Z.mode = 'stomp'; raid.razeWarn(b, this); raid.audio.play('tripod_charge', { pos: this.pos, max: 300, jitter: 0, rate: 0.8 }); }
      return null; }
    if (Z.mode === 'stomp') { if (Z.leg.stepT < 0) { this._razeEnd(14); raid.razeBuilding(b, this); } return null; }
    return undefined;
  }
  _attack(dt, tg, vis) {
    const raid = this.raid, A = raid.audio; if (this.rz && this.rz.mode !== 'idle') return; this.attackT -= dt; this.attackP = 0;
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
  // extra snapshot fields for a collector: probe (mode, tip, suspicion, who it watches), claw (mode, tip, who it holds, grip), baskets
  netExtra(pid) { const P = this.probe, G = this.grab, pt = this.probeT.tip, ct = G.tent.tip, r = (v) => Math.round(v * 10) / 10; return [['idle', 'deploy', 'sweep'].indexOf(P.mode), r(pt.x), r(pt.y), r(pt.z), Math.round(P.sus * 100) / 100, pid(P.look), ['idle', 'windup', 'reach', 'lift'].indexOf(G.mode), r(ct.x), r(ct.y), r(ct.z), pid(G.who), Math.round(Math.max(0, G.grip)), this.caught, this.tents.indexOf(G.tent)]; }
  _netGleaner(dt, s) {
    const raid = this.raid, lp = raid.player, P = this.probe, G = this.grab, co = raid.coop; if (s.length < 29) return;
    const pm = ['idle', 'deploy', 'sweep'][s[15]] || 'idle'; if (pm !== 'idle' && P.mode === 'idle' && lp.indoor && Math.hypot(s[16] - lp.pos.x, s[18] - lp.pos.z) < 30) raid.onProbe(this);
    P.mode = pm; P.sus = s[19]; const watch = co ? co.targetFor(s[20]) : null; if (pm === 'idle') { this.probeT.setGoal(null); this.probeT.look = null; } else { this.probeT.speed = 14; this.probeT.setGoal(_a.set(s[16], s[17], s[18])); this.probeT.look = watch ? watch.pos : null; if (watch === lp) lp.detect = Math.max(lp.detect, Math.min(1, P.sus)); }
    const gm = ['idle', 'windup', 'reach', 'lift'][s[21]] || 'idle', who = co ? co.targetFor(s[25]) : null, tent = this.tents[s[28]] || this.tents[0];
    if (gm !== G.mode) { if (gm === 'windup') { raid.audio.play('tripod_charge', { pos: this.pos, max: 300, jitter: 0, rate: 1.18 }); if (who === lp) raid.onGrabWarn(this); } if (gm === 'lift' && who) { raid.audio.play('tripod_alert', { pos: this.pos, max: 200, vol: 0.8, rate: 1.3 }); if (who === lp) lp.grabbed = this; raid.onGrabbed(who, this); } if (G.mode === 'lift' && gm !== 'lift' && lp.grabbed === this) { lp.grabbed = null; lp.dropped(); } }
    if (G.tent !== tent) { G.tent.setGoal(null); G.tent = tent; } G.mode = gm; G.who = who; G.grip = s[26]; this.caught = s[27];
    if (gm === 'idle') { tent.setGoal(null); tent.look = null; } else { tent.speed = 22; tent.setGoal(_a.set(s[22], s[23], s[24])); if (gm === 'lift' && who === lp) { lp.pos.set(tent.tip.x, tent.tip.y - 1.1, tent.tip.z); lp.gripSeen = Math.min(lp.gripSeen ?? 100, s[26]); } }
  }
  // ------------------------------------------------------------ collector: probe camera
  _humans() { const r = this.raid; const out = [r.player]; if (r.coop) for (const o of r.coop.list) out.push(o); for (const v of r.rivals) if (!v.dead) out.push(v); return out; }
  _probeStart(ind) { const P = this.probe; if (P.mode !== 'idle' || P.blind > 0 || !ind) return; P.mode = 'deploy'; P.ind = ind; P.sus = 0; P.dug = false; P.wp.set(ind.x, 2.1, ind.z); this.probeT.speed = 12 * this.k; this.probeT.setGoal(P.wp); this.raid.audio.play('tripod_hymn', { pos: this.pos, max: 300, vol: 0.5, rate: 1.22 }); }
  _probeEnd(blind) { const P = this.probe; if (blind) P.blind = blind; if (P.mode === 'idle') return; P.mode = 'idle'; P.t = 24 + Math.random() * 22; P.sus = 0; P.look = null; this.probeT.look = null; this.probeT.setGoal(null); }
  _probe(dt) {
    const P = this.probe, raid = this.raid, W = raid.world, tent = this.probeT, k = this.k; P.blind -= dt;
    if (P.mode === 'idle') {
      P.t -= dt; if (P.blind > 0 || this.grab.mode !== 'idle' || (this.rz && this.rz.mode !== 'idle')) return; let ind = null;
      if (this.state === 'hunt' && this.target && this.target.indoor) ind = this.target.indoor;
      else if (this.state === 'investigate' || this.state === 'search') ind = W.isIndoor(this.lastKnown.x, this.lastKnown.z);
      else if (this.state === 'patrol' && P.t <= 0) { P.t = 26 + Math.random() * 24; let bd = 36 * k; for (const b of W.indoor) { const d = Math.hypot(b.x - this.pos.x, b.z - this.pos.z); if (d < bd) { bd = d; ind = b; } } }
      if (ind && Math.hypot(ind.x - this.pos.x, ind.z - this.pos.z) < 44 * k) this._probeStart(ind);
      return;
    }
    const ind = P.ind, tip = tent.tip;
    if (P.mode === 'deploy') {
      // it digs in: the head punches through the roof in a burst of dust
      if (!P.dug && tip.y < 5 && Math.hypot(tip.x - ind.x, tip.z - ind.z) < Math.max(ind.hx, ind.hz) + 1) { P.dug = true; raid.fx.dust(_a.set(tip.x, 3.2, tip.z), 2.2, 14, 0.4); raid.audio.play('explosion', { pos: tip, max: 110, vol: 0.5, rate: 1.5 }); raid.noise(tip, 30, 0.3, this); const lp = raid.player; if (lp.indoor === ind) { raid.gfx.addShake(0.5); raid.onProbe(this); } }
      if (tip.distanceTo(P.wp) < 0.7) { P.mode = 'sweep'; P.t = 10 + Math.random() * 5; P.wpT = 0; }
      return;
    }
    if (P.mode === 'sweep') {
      P.t -= dt; P.wpT -= dt;
      let best = null, bv = 0;
      for (const h of this._humans()) { if (h.indoor !== ind || h.dead || h.downed || h.grabbed || h.caged || h.concealed) continue; const hy = h.pos.y + (h.crouch ? 0.6 : 1.2), d = Math.hypot(h.pos.x - tip.x, hy - tip.y, h.pos.z - tip.z); if (d > 11) continue; if (d > 1.5 && !W.los(tip.x, tip.y, tip.z, h.pos.x, hy, h.pos.z)) continue;
        const sp = h.speedNow || 0; let v = h.crouch ? (sp > 0.3 ? 0.55 : (d < 1.9 ? 0.5 : 0)) : (sp > 5 ? 2.2 : sp > 0.3 ? 1.3 : 0.75); v *= 1.25 - d / 11; if (v > bv) { bv = v; best = h; } }
      if (best) { P.sus = Math.min(1.2, P.sus + bv * dt * 0.8 * (best === raid.player ? raid.perk.probeMul : 1)); P.look = best; if (P.sus > 0.35) { P.wp.set(best.pos.x + (tip.x - best.pos.x) * 0.5, 1.7, best.pos.z + (tip.z - best.pos.z) * 0.5); P.wpT = 0.6; tent.speed = 2.6; tent.setGoal(P.wp); } if (best === raid.player) { best.detect = Math.max(best.detect, Math.min(1, P.sus)); best.seenBy = this; } }
      else { P.sus = Math.max(0, P.sus - dt * 0.12); P.look = null; }
      tent.look = P.look ? P.look.pos : null;
      if (P.sus >= 1 && best) { this.target = best; this.lastKnown.copy(best.pos); this.suspicion = 1; this.lostT = 0; if (this.state !== 'hunt') this.setState('hunt'); if (this.grab.mode === 'idle' && this.grab.cd <= 0) this._grabStart(best); }
      if (P.wpT <= 0) { P.wpT = 1.3 + Math.random() * 1.2; const lx = (Math.random() * 2 - 1) * Math.max(0.5, ind.hx - 2.3), lz = (Math.random() * 2 - 1) * Math.max(0.5, ind.hz - 2.3); P.wp.set(ind.x + lx * ind.c + lz * ind.s, 1.3 + Math.random() * 0.9, ind.z - lx * ind.s + lz * ind.c); tent.speed = 4.4; tent.setGoal(P.wp); }
      if (P.t <= 0 && this.grab.mode === 'idle' && P.sus < 0.3) this._probeEnd(0);
    }
  }
  // ------------------------------------------------------------ collector: seizing people
  _gather(dt, tg, vis) {
    const G = this.grab; if (G.mode !== 'idle' || G.cd > 0 || !tg || tg.dead || tg.downed || tg.grabbed || tg.caged || tg.concealed) return;
    if (tg.indoor) return; // indoors the probe has to find them first
    if (vis > 0 && Math.hypot(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z) < 34 * this.k) this._grabStart(tg);
  }
  _grabStart(tg) {
    const G = this.grab, raid = this.raid; G.mode = 'windup'; G.t = 1.2; G.who = tg; G.block = 0; G.burst = false; let bd = 1e9; for (const t of this.tents) { const d = t.rootW.distanceToSquared(tg.pos); if (d < bd) { bd = d; G.tent = t; } }
    raid.audio.play('tripod_charge', { pos: this.pos, max: 300, jitter: 0, rate: 1.18 }); if (tg === raid.player) raid.onGrabWarn(this);
  }
  _release(broke) {
    const G = this.grab, raid = this.raid; if (!G || G.mode === 'idle') return; const tg = G.who, held = G.mode === 'lift';
    if (held && tg) { tg.grabbed = null; if (tg === raid.player) tg.dropped(); else if (tg.remote && raid.coop) raid.coop.send('rel', { id: this.id }, tg.peer); else if (tg.isRival) tg.dropped(); }
    if (broke && held) { raid.audio.play('tripod_stun', { pos: this.pos, max: 260, rate: 1.35 }); raid.fx.impact(G.tent.tip, _a.set(0, 1, 0), 'alien'); }
    G.mode = 'idle'; G.who = null; G.cd = broke ? 8 : 4; G.tent.look = null; G.tent.setGoal(null);
  }
  struggle(a) { const G = this.grab; if (G && G.mode === 'lift') G.grip -= a; }
  _grabUpdate(dt) {
    const G = this.grab, raid = this.raid, W = raid.world, tent = G.tent, tg = G.who, k = this.k; G.cd -= dt; if (G.mode === 'idle') return;
    if (!tg || tg.dead || (G.mode !== 'lift' && (tg.downed || tg.grabbed)) || this.state === 'stunned') { this._release(false); return; }
    const ty = tg.pos.y + (tg.crouch ? 0.7 : 1.1);
    if (G.mode === 'windup') { // rears back before it strikes
      G.t -= dt; _a.set(tg.pos.x - tent.rootW.x, 0, tg.pos.z - tent.rootW.z).normalize(); _b.copy(tent.rootW).addScaledVector(_a, 6 * k); _b.y = tent.rootW.y - 2 * k; tent.speed = 14; tent.setGoal(_b); tent.look = tg.pos;
      if (G.t <= 0) { G.mode = 'reach'; G.t = 3; tent.speed = 17 * k; }
    } else if (G.mode === 'reach') {
      G.t -= dt; _b.set(tg.pos.x, ty, tg.pos.z); tent.setGoal(_b); const tip = tent.tip, d = tip.distanceTo(_b);
      const viaProbe = tg.indoor && this.probe.mode === 'sweep' && this.probe.ind === tg.indoor;
      if (d < 1.35) { // seized
        G.mode = 'lift'; G.n++; G.grip = tg.isRival ? 1e9 : 100 + 22 * (G.n - 1); tg.grabbed = this; G.t = 0; raid.audio.play('tripod_alert', { pos: tip, max: 200, vol: 0.8, rate: 1.3 }); raid.onGrabbed(tg, this); tent.speed = 4.6 * k; return; }
      if (!viaProbe && d > 1.5) { _c.subVectors(_b, tip).multiplyScalar(1 / d); if (W.raycast(tip.x, tip.y, tip.z, _c.x, _c.y, _c.z, d) < d - 0.6 && tip.y < 6) G.block += dt; else G.block = Math.max(0, G.block - dt * 2); }
      if (G.block > 0.3 || G.t <= 0 || tent.rootW.distanceTo(_b) > 46 * k || (tg.indoor && !viaProbe)) { if (G.block > 0.3) { raid.fx.dust(tip, 1.4, 8, 0.4); raid.audio.play('impact_alien', { pos: tip, max: 100 }); } if (tg === raid.player) raid.toast('It missed. Keep something solid between you.'); this._release(false); }
    } else if (G.mode === 'lift') {
      // carried up to the baskets; a player can tear loose on the way
      const cage = this.model.cages[tent.root.x > 0 ? 0 : 1]; _b.copy(cage.center).applyMatrix4(this.hull.matrixWorld); _b.y += 1.2 * k; tent.setGoal(_b); tent.look = null;
      if (tg.indoor && !G.burst && tent.tip.y > 3.6) { G.burst = true; raid.fx.dust(_a.set(tent.tip.x, 3.4, tent.tip.z), 2.4, 16, 0.4); raid.audio.play('explosion', { pos: tent.tip, max: 120, vol: 0.55, rate: 1.4 }); }
      if (!tg.remote) tg.pos.set(tent.tip.x, tent.tip.y - 1.1, tent.tip.z); // a remote runner follows the tip from the snapshot
      if (G.grip <= 0) { if (tg === raid.player) raid.toast('You tear loose'); this._release(true); return; }
      if (tent.tip.distanceTo(_b) < 1.2) { // caged
        this.caught = Math.min(6, this.caught + 1); tg.grabbed = null; const crew = raid.coop && raid.coop.players().some((o) => o !== tg && !o.dead && !o.caged);
        // alone, the lid closes and that is that. With a crew still on the street there is a window to be cut out.
        if (tg.isRival) { tg.cage(this); this.inCage.push(tg); }
        else if (!crew) { if (tg === raid.player) tg.taken(this); else if (tg.remote && raid.coop) raid.coop.send('taken', { id: this.id }, tg.peer); }
        else { this.inCage.push(tg); if (tg === raid.player) tg.cage(this); else { tg.caged = this; raid.coop.send('caged', { id: this.id }, tg.peer); } }
        raid.audio.play('tripod_hymn', { pos: this.pos, max: 420, vol: 0.9, rate: 0.9 }); G.mode = 'idle'; G.who = null; G.cd = 7; tent.setGoal(null); this.target = null; this.suspicion = 0.3; if (this.state === 'hunt') { this.setState('search'); this.t = 8; } }
    }
  }
  _footfall(p, roof) { // roof: the foot came down on a building, whose fall does the hurting
    const raid = this.raid; const dp = Math.hypot(p.x - raid.player.pos.x, p.z - raid.player.pos.z);
    raid.audio.play('tripod_step', { pos: p, max: 240, vol: 1, delayByDist: true }); raid.fx.dust(p, 2.4 * this.k, dp < 90 ? 12 : 0, 0.36);
    if (dp < 70) raid.gfx.addShake(Math.max(0, 0.55 * (1 - dp / 70)) * this.k);
    if (!roof) for (const h of this._targets()) { const d = Math.hypot(h.pos.x - p.x, h.pos.z - p.z); if (d < 2.4 * this.k) raid.damageHuman(h, 70, { type: 'stomp', from: this }); }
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
      this._leg(L, hip, knee, ankle);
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
  _legsOnly() { const k = this.k; this.hull.updateMatrixWorld(true); for (let i = 0; i < 3; i++) { const L = this.legs[i]; const hip = _a.copy(this.hips[i]).multiplyScalar(k).applyMatrix4(_m.makeRotationFromEuler(this.hull.rotation)).add(this.pos); const ankle = _b.copy(L.foot); ankle.y = 0.9 * k; const dir = _c.subVectors(ankle, hip); let d = Math.min(dir.length(), this.U + this.L - 0.3); dir.normalize(); const cosA = THREE.MathUtils.clamp((this.U * this.U + d * d - this.L * this.L) / (2 * this.U * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA); const pole = _d.set(L.out.x, 0.6, L.out.z); pole.addScaledVector(dir, -pole.dot(dir)).normalize(); const knee = pole.multiplyScalar(this.U * sinA).addScaledVector(dir, this.U * cosA).add(hip); if (knee.y < 0.4) knee.y = 0.4; this._leg(L, hip, knee, ankle); } }
  // a leg is a flexible armoured chain: a curve from hip to ankle that bows out through the knee
  _leg(L, hip, knee, ankle) { _e.copy(knee).multiplyScalar(2).addScaledVector(hip, -0.5).addScaledVector(ankle, -0.5); L.knee.copy(knee); L.ch.lay(hip, _e, ankle, 0.66 * this.k, 0.34 * this.k); }
  // ray test for bullets: returns t or -1
  rayHit(o, d, maxT) {
    let best = -1; const test = (c, r) => { _a.subVectors(c, o); const tc = _a.dot(d); if (tc < 0) return; const d2 = _a.lengthSq() - tc * tc; if (d2 > r * r) return; const t = tc - Math.sqrt(r * r - d2); if (t > 0 && t < maxT && (best < 0 || t < best)) best = t; };
    test(this.eyeWorld, this.model.eyeR * this.k); test(this.pos, this.model.hitR * this.k);
    if (this.tents) { if (this.probe.mode !== 'idle') test(this.probeT.tip, 0.95 * this.k); if (this.grab.mode !== 'idle') test(this.grab.tent.tip, 0.9 * this.k); if (this.caught > 0 || this.vip || this.inCage.length) for (const c of this.model.cages) { _b.copy(c.center).applyMatrix4(this.hull.matrixWorld); test(_b, 1.5 * this.k); } }
    return best;
  }
  dispose() { this.raid.gfx.scene.remove(this.group); this.raid.audio.stopLoop('beam' + this.id); this.raid.audio.stopLoop('servo' + this.id); this.emit.dispose(); if (this.tintMats) for (const m of this.tintMats) m.dispose(); for (const L of this.legs) L.ch.dispose(); if (this.tents) { for (const t of this.tents) t.dispose(); this.probeT.dispose(); } }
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
    if (dp < 30 * raid.x.sightMul && !p.dead && !p.downed && !p.indoor && !p.caged && !p.concealed && !(raid.x.clouds.length && raid.x.blocks(this.pos.x, this.pos.y, this.pos.z, p.pos.x, p.pos.y + 1, p.pos.z))) { const fwd = Math.sin(this.yaw) * dxp / (dp || 1) + Math.cos(this.yaw) * dzp / (dp || 1); if ((fwd > 0.3 || dp < 9) && raid.world.los(this.pos.x, this.pos.y, this.pos.z, p.pos.x, p.pos.y + 1, p.pos.z)) sees = true; }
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

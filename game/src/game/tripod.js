import * as THREE from 'three';
import { Assets, Mats } from '../core/assets.js';
import { makeLightCone, makeBeam } from './fx.js';
import { buildPyre, buildGleaner, Chain, LegRig, probeMesh, ropeMesh, Detail, TINT_K } from './tripodmodel.js';
import { BOSSES } from './opendata.js';
import { openingsOf, rankOpenings, peersOf } from './probepath.js';
import { bossInit, bossHit, bossHost, bossFrame, bossRays, bossNet, bossNetApply, bossStep, bossDeath, bossFelled, bossDispose } from './bossfight.js';

const UP = new THREE.Vector3(0, 1, 0), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _hq = new THREE.Quaternion(), _e = new THREE.Vector3(), _col = new THREE.Color(), _white = new THREE.Color(0xffffff);
const SPARK = [1, 0.72, 0.3], SAY = { found: 'Two rising notes: a machine has found someone', lost: 'One long falling note: a machine has lost its quarry', calling: 'Three short blasts: it is calling another machine in' };
const _t = new THREE.Vector3(), _t2 = new THREE.Vector3(), ZF = new THREE.Vector3(0, 0, 1), _hit = {}, _nodes = [], _steer = { x: 0, z: 0 };
const STATE_COL = { patrol: 0x58e6ff, investigate: 0xffc060, search: 0xffc060, hunt: 0xff3a22, stunned: 0x223040, dead: 0x000000 };

// Lamps gutter when a machine is near. fx.js lights the two lamps nearest the camera and holds each at `base`; once a frame
// (whichever machine updates first) that base is pulled down in stutters for a lamp inside a machine's field, and put back otherwise.
function lampDread(raid) {
  if (raid._lampF === raid.time) return; raid._lampF = raid.time; const Ls = raid.fx && raid.fx.lights; if (!Ls) return;
  for (let i = 0; i < Ls.length; i++) { const L = Ls[i], e = L.owner; if (!e || e.fire || !e.f) continue; let m = 0;
    for (const T of raid.tripods) { if (T.state === 'dead' || T.state === 'stunned') continue; const R = 46 * T.k * (T.radK > 1 ? 1.8 : 1), d = Math.hypot(T.pos.x - e.f.x, T.pos.z - e.f.z); if (d < R) m = Math.max(m, 1 - d / R); }
    if (m <= 0) { L.base = 45; continue; } const h = Math.abs(Math.sin(Math.floor(raid.time * 13 + i * 5.1) * 12.9898 + i * 78.233) * 43758.5453) % 1; L.base = h < 0.2 + m * 0.6 ? (h < 0.1 + m * 0.25 ? 2 : 18) : 45; }
}

const freeFx = (m) => { if (m) { m.geometry.dispose(); m.material.dispose(); } }; // a light cone or ray is its own geometry and shader (fx.js): the one thing a machine owns outright besides its materials (hull geometry is shared, tripodmodel.js)
function addWhite(g) { g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; }

// A tentacle of the collector: an instanced chain from a root under the hull to a tip that either hangs and sways
// or is driven to a goal. 'claw' tentacles seize people; the 'probe' carries a camera head into buildings.
class Tentacle {
  constructor(T, root, kind) {
    this.T = T; this.root = root; this.kind = kind; const n = kind === 'probe' ? 34 : kind === 'feel' ? 24 : 30; this.chain = new Chain(null, n, null, false, T.ropes, T.ropeN); T.ropeN += n; // (all of a machine's arms are ONE instanced mesh, T.ropes: each takes its run of it)
    // (only the probe's head is a mesh of its own. A claw's head is a place: the four are drawn instanced and, far off, on the CPU, tripodmodel.js Detail. A feeler is a bare whip.)
    this.head = kind === 'probe' ? probeMesh(T.emit) : new THREE.Group(); this.head.scale.setScalar(T.k * (kind === 'probe' ? 1.5 : 1.25)); if (kind === 'probe') T.group.add(this.head); this.roofY = 0; this.roofT = Math.random() * 0.3; this.onRoof = false; // (a feeler is a bare whip: no head to draw)
    this.tip = new THREE.Vector3(); this.rootW = new THREE.Vector3(); this.goal = null; this.goalV = new THREE.Vector3(); this.speed = 10; this.ph = Math.random() * 6.28; this.init = false; this.look = null;
    if (kind === 'probe') { this.cone = makeLightCone(12, 3, 0xd8c8ff); this.head.add(this.cone); this.cone.visible = false; this.vias = []; this.pool = []; this.good = new THREE.Vector3(); this.hasGood = false; this.ropeT = 0; this.solid = false; this.home = true; }
  }
  setGoal(v) { if (v) { this.goal = this.goalV.copy(v); } else this.goal = null; }
  update(dt, time) {
    const T = this.T, k = T.k, r = this.rootW.copy(this.root).applyMatrix4(T.hull.matrixWorld); let g;
    // the eye-stalk is a solid thing: once it has been threaded into a building it remembers the corners it bent round
    // (vias), and when it is let go it draws back out past them one by one instead of swinging home through the walls
    const V = this.vias; let back = false;
    this.onRoof = false;
    if (this.goal) { g = this.goal; if (V) this.home = false; } else { const len = (this.kind === 'probe' ? 6 : this.kind === 'feel' ? 9.5 : 8.5) * k; g = _t.set(r.x + Math.sin(time * 0.7 + this.ph) * 1.5 - T.vel.x * 0.7, Math.max(1.5, r.y - len + Math.sin(time * 1.1 + this.ph) * 0.6), r.z + Math.cos(time * 0.6 + this.ph * 1.7) * 1.5 - T.vel.z * 0.7);
      // a hanging arm does not pass through what is under it: over a roof (a bus, a wall) its tip rests on top and is dragged along as the machine moves.
      // Every fifth of a second: the building under it (roofs are not colliders, so its height stands for the roof), or whatever a ray straight down strikes.
      if (!V) { this.roofT -= dt; if (this.roofT <= 0) { this.roofT = 0.2; const W = T.raid.world, B = W.buildingOf && (W.buildingOf(g.x, g.z) || W.buildingOf(this.tip.x, this.tip.z)), t = W.raycast(g.x, r.y, g.z, 0, -1, 0, r.y); this.roofY = Math.max(B ? B.y + B.h : 0, t < r.y - 0.4 ? r.y - t : 0); } if (this.roofY > 1.2 && g.y < this.roofY + 0.3) { g.y = this.roofY + 0.3; this.onRoof = true; } }
      // a hanging arm leans toward whatever the machine is looking at
      if (T.state !== 'patrol' && T.state !== 'stunned') { const lx = T.lookPt.x - r.x, lz = T.lookPt.z - r.z, ld = Math.hypot(lx, lz); if (ld > 1) { const m = Math.min(3.2 * k, ld * 0.3) / ld; g.x += lx * m; g.z += lz * m; } } }
    if (!this.init) { this.tip.copy(g); this.init = true; if (V) { while (V.length) this.pool.push(V.pop()); this.hasGood = false; this.home = true; } }
    if (V && !this.goal) { // let go: back to each corner exactly, then up toward the root until the place it hangs is in plain view
      if (V.length) { g = V[V.length - 1]; back = true; }
      else if (!this.home) { if (r.distanceToSquared(this.tip) < 6 || T.raid.world.los(this.tip.x, this.tip.y, this.tip.z, g.x, g.y, g.z)) this.home = true; else { g = r; back = true; } } }
    if (this.goal || back) this._step(g, (back ? Math.max(this.speed, 12 * k) : this.speed) * dt, this.solid && !back); else { this.tip.lerp(g, Math.min(1, dt * 2.2)); if (this.onRoof && this.tip.y < g.y) this.tip.y += (g.y - this.tip.y) * Math.min(1, dt * 9); } // (up onto a roof quickly: it is pushed up, it does not drift up)
    if (back && V.length && this.tip.distanceToSquared(g) < 0.0025) this.pool.push(V.pop());
    if (V && (this.goal || V.length)) this._rope(dt, r);
    const probe = this.kind === 'probe', feel = this.kind === 'feel', r0 = (probe || feel ? 0.3 : 0.42) * k, r1 = (probe ? 0.13 : feel ? 0.06 : 0.17) * k;
    // the curve leaves the belly downward, then bends to the tip (or to the first corner), with a slow writhe
    const e0 = V && V.length ? V[0] : this.tip;
    const len = r.distanceTo(e0); const c = _t2.copy(r).lerp(e0, 0.42); c.y = Math.min(r.y, e0.y) + Math.abs(r.y - e0.y) * 0.2 - len * 0.04; c.x += Math.sin(time * 1.3 + this.ph) * len * 0.07 + (r.x - T.pos.x) * 0.9; c.z += Math.cos(time * 0.9 + this.ph) * len * 0.07 + (r.z - T.pos.z) * 0.9;
    if (e0 === this.tip) this.chain.lay(r, c, this.tip, r0, r1); else this._layVia(r, c, r0, r1, len);
    const P = this.chain.pts, n = this.chain.n; this.head.position.copy(this.tip);
    if (this.look) _t.set(this.look.x - this.tip.x, (this.look.y || 0) + 1 - this.tip.y, this.look.z - this.tip.z).normalize(); else _t.subVectors(P[n], P[n - 2]).normalize();
    _q.setFromUnitVectors(ZF, _t); this.head.quaternion.slerp(_q, Math.min(1, dt * 6));
  }
  // move the tip toward g by at most `step`; a solid tip stops short of walls and slides along them
  _step(g, step, solid) {
    const tip = this.tip; _t2.subVectors(g, tip); const d = _t2.length(); if (d < 1e-5) return; if (d <= step) step = d; _t2.multiplyScalar(1 / d);
    if (!solid) { tip.addScaledVector(_t2, step); return; }
    const W = this.T.raid.world, pad = 0.45, t = W.raycast(tip.x, tip.y, tip.z, _t2.x, _t2.y, _t2.z, step + pad, _hit);
    if (t >= step + pad || t < 1e-4) { tip.addScaledVector(_t2, step); return; } // clear (or somehow inside something: let it work its way out)
    const adv = Math.max(0, t - pad); tip.addScaledVector(_t2, adv); const rem = step - adv; if (rem < 1e-4 || !_hit.col) return;
    const dn = _t2.x * _hit.nx + _t2.y * _hit.ny + _t2.z * _hit.nz; _t2.x -= _hit.nx * dn; _t2.y -= _hit.ny * dn; _t2.z -= _hit.nz * dn; const sl = _t2.length(); if (sl < 0.08) return;
    _t2.multiplyScalar(1 / sl); const sd = rem * sl; if (W.raycast(tip.x, tip.y, tip.z, _t2.x, _t2.y, _t2.z, sd + pad) >= sd + pad) tip.addScaledVector(_t2, sd);
  }
  // a taut rope: when the last corner (or the root) loses sight of the tip, the last place it could see becomes a new corner;
  // when the corner before can see the tip again, the last one is let go
  _rope(dt, r) {
    this.ropeT -= dt; if (this.ropeT > 0) return; this.ropeT = 0.08; const W = this.T.raid.world, V = this.vias, tip = this.tip, a = V.length ? V[V.length - 1] : r;
    if (W.los(a.x, a.y, a.z, tip.x, tip.y, tip.z)) { if (V.length) { const p = V.length > 1 ? V[V.length - 2] : r; if (W.los(p.x, p.y, p.z, tip.x, tip.y, tip.z)) this.pool.push(V.pop()); } this.good.copy(tip); this.hasGood = true; }
    else if (this.hasGood && V.length < 6) { V.push((this.pool.pop() || new THREE.Vector3()).copy(this.good)); this.good.copy(tip); }
  }
  // the chain laid root -> (curve) -> first corner -> ... -> tip, its links shared out by length
  _layVia(r, c, r0, r1, len0) {
    const V = this.vias, P = this.chain.pts, n = this.chain.n, m = V.length; let total = len0; for (let i = 0; i < m; i++) total += V[i].distanceTo(i + 1 < m ? V[i + 1] : this.tip);
    let seg = -1, s0 = 0, sl = len0, a = r, b = V[0];
    for (let i = 0; i <= n; i++) { const d = i / n * total; while (d > s0 + sl && seg < m - 1) { seg++; s0 += sl; a = V[seg]; b = seg + 1 < m ? V[seg + 1] : this.tip; sl = a.distanceTo(b) || 1e-4; }
      const t = Math.min(1, (d - s0) / sl); if (seg < 0) { const u = 1 - t; P[i].set(u * u * r.x + 2 * u * t * c.x + t * t * b.x, u * u * r.y + 2 * u * t * c.y + t * t * b.y, u * u * r.z + 2 * u * t * c.z + t * t * b.z); } else P[i].lerpVectors(a, b, t); }
    this.chain.write(r0, r1);
  }
  dispose() { this.chain.dispose(); freeFx(this.cone); }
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
    // the eye is lit by a material of its own: when the hull goes dark to listen, the eye is the one light left on
    this.eyeMat = Mats.emit_cyan.clone(); this.eyeCol = new THREE.Color(STATE_COL.patrol); this.dil = 0.45; const mv = BV ? o.boss : o.boss ? 'matriarch' : null;
    this.type = (BV ? BV.type : o.type) === 'gleaner' ? 'gleaner' : 'pyre'; const M = this.model = this.type === 'gleaner' ? buildGleaner(this.emit, this.eyeMat, mv, BV ? BV.tint : null) : buildPyre(this.emit, this.eyeMat, mv, BV ? BV.tint : null);
    this.hull = M.hull; this.eye = M.eye; this.emitter = M.emitter; this.emitTip = M.emitTip; this.hips = M.hips; this.hull.scale.setScalar(k);
    if (BV) { const tm = new Map(); this.hull.traverse((n) => { if (!n.isMesh || n.material === this.emit || n.material === this.eyeMat || n.material === Mats.char_cloth_b || (n.material.emissive && n.material.emissive.getHex() !== 0)) return; let m = tm.get(n.material); if (!m) { m = n.material.clone(); m.onBeforeCompile = n.material.onBeforeCompile; m.customProgramCacheKey = n.material.customProgramCacheKey; m.userData = n.material.userData; m.color.lerp(new THREE.Color(BV.tint), TINT_K); tm.set(n.material, m); } n.material = m; }); this.tintMats = [...tm.values()]; this.tintLeg = tm.get(Mats.alien_hull); this.tintJoint = tm.get(Mats.alien_joint); }
    this.rig = new LegRig(this.group, this.tintLeg || Mats.alien_hull, this.tintJoint || Mats.alien_joint, k); this.legs = []; for (let i = 0; i < 3; i++) this.legs.push({ ch: this.rig.ch[i], knee: new THREE.Vector3(), i });
    this.group.add(this.hull); this.rage = 0; if (BV) bossInit(this, BV); // a raid boss is fought in stages (bossfight.js): leg armour, a core, and a temper
    for (let i = 0; i < 3; i++) { const L = this.legs[i]; L.rest = new THREE.Vector3(this.hips[i].x, 0, this.hips[i].z).normalize().multiplyScalar(this.restR); L.foot = new THREE.Vector3(); L.from = new THREE.Vector3(); L.to = new THREE.Vector3(); L.stepT = -1; L.out = new THREE.Vector3(this.hips[i].x, 0, this.hips[i].z).normalize(); this._ideal(i, L.foot); }
    this.lastStep = 0; this.stepOrder = 0;
    // presence: listening (stops dead, lights down), where its light dwells, the place it means to come back to, giving way to other machines
    this.listenT = 0; this.dimK = 1; this.gaze = new THREE.Vector3(node.x, 0, node.z); this.gazeT = 0; this.gazeN = 0; this.mem = new THREE.Vector3(); this.hasMem = false; this.backT = 0; this.dbl = false; this.ans = null; this.giveK = 1; this.destTaken = false;
    // more presence (see "dread" below): who it has half-seen and is holding its eye on, the head-tilt while it makes up its mind, how far it bows to look in,
    // pretending to have gone, how long since it heard anything, an arm over its eye, another machine's call it has turned to, a bad leg
    this.fix = null; this.fixT = 0; this.fixLost = 0; this.tiltK = 0; this.peer = 0; this.feint = false; this.quiet = 0; this.stalkT = 4; this.listenCall = false; this.guardT = 0; this.guardCd = 0; this.guardArm = null; this.heed = null; this.callT = 0; this.limp = 0; this.ventT = 0; this.fl = 0; this.pfl = 0; this.dragT = 0; this.dragging = false; this.lameK = 0; this.low = false;
    this.ropes = ropeMesh(this.group, this.tintJoint || Mats.alien_joint, this.type === 'pyre' ? 48 : 154); this.ropeN = 0; // every arm's segments (two feelers of 24; four arms of 30 and a stalk of 34)
    if (this.type === 'pyre') this.feel = M.roots.map((r) => new Tentacle(this, r, 'feel')); // two long feelers under the boiler
    if (this.type === 'gleaner') {
      this.tents = M.roots.map((r) => new Tentacle(this, r, 'claw')); this.probeT = new Tentacle(this, M.probeRoot, 'probe');
      this.caught = 1 + Math.floor(Math.random() * 3); this.probe = { mode: 'idle', t: 14 + Math.random() * 20, sus: 0, ind: null, blind: 0, cd: 0, wpT: 0, look: null, wp: new THREE.Vector3(), op: null, tries: null, out: false, ph: 0, age: 0, pd: 0, pt: 0, pe: null, pi: 0 };
      this.grab = { mode: 'idle', t: 0, who: null, cd: 4, grip: 0, tent: this.tents[0], n: 0, block: 0 }; this.inCage = []; this.cageHp = 160; this.vip = false;
    }
    // searchlight
    this.cone = makeLightCone(70 * k, 12 * k); this.group.add(this.cone);
    this.spot = new THREE.SpotLight(0xcfefff, 3200, 110 * k, 0.19, 0.5, 1.6); this.group.add(this.spot, this.spot.target);
    this.beam = makeBeam(); this.group.add(this.beam);
    this.beamLight = new THREE.PointLight(0xff7a30, 0, 40, 1.6); this.group.add(this.beamLight);
    this.eyeDir = new THREE.Vector3(0, -0.5, 1).normalize(); this.eyeWorld = new THREE.Vector3(); this.lookPt = new THREE.Vector3(node.x, 0, node.z + 20);
    this._pose(0);
    // LEVEL OF DETAIL (tripodmodel.js Detail): `lod` is the level it is drawn at now (0 near, 1 middle, 2 far; read only). It follows the machine's size on
    // screen by itself. A script that needs otherwise sets `forceLod`: 0 for a close-up that must not swap, 2 for a line on the skyline, null to hand it back.
    this.forceLod = o.lod ?? null; this.lod = 0; this.detail = new Detail(this);
  }
  _ideal(i, out) { const L = this.legs[i]; const c = Math.cos(this.yaw), s = Math.sin(this.yaw); out.set(this.pos.x + L.rest.x * c + L.rest.z * s + this.vel.x * 1.1, 0, this.pos.z - L.rest.x * s + L.rest.z * c + this.vel.z * 1.1); return out; }

  hear(pos, strength) {
    if (this.puppet || this.sc) return; // (sc: under a script's control, director/actors.js: it does only what it is told)
    if (this.state === 'dead' || this.state === 'stunned' || this.state === 'hunt') return;
    this.suspicion = Math.min(0.95, this.suspicion + strength * 0.35); this.lastKnown.copy(pos); this.quiet = 0;
    if (this.state === 'patrol' || this.state === 'search') { this.setState('investigate'); this.t = 14; }
  }
  setState(s) {
    if (this.state === s) return; const prev = this.state; this.state = s; const A = this.raid.audio;
    if (prev === 'hunt' && !this.puppet) { this._razeEnd(5); if (this.attack !== 'idle') { this.attack = 'idle'; this.attackT = 3; this.beam.visible = false; this.beamLight.intensity = 0; A.stopLoop('beam' + this.id, 0.15); } } // never carry a half-fired ray or a half-done demolition out of the hunt
    if (s === 'hunt' && prev !== 'stunned') { this._say('found'); if (!this.puppet) { this._heedAll(); this._brood(); } }
    if (s === 'hunt') { A.play('tripod_alert', { pos: this.pos, max: 260, vol: 1 }); if (prev !== 'hunt') setTimeout(() => this.state === 'hunt' && A.play('tripod_hymn', { pos: this.pos, max: 420, vol: 1, jitter: 0 }), 900); this.attack = 'idle'; this.attackT = 1.2; this.raid.onTripodAlert(this); }
    // Something caught its attention: it stops dead, lights down, servos quiet, and listens. Its call comes when it has made up its mind (see update).
    this.listenT = s === 'investigate' && prev === 'patrol' ? (this.boss ? 1.4 : 1.8 + ((this.id * 7) % 5) * 0.12) : 0; this.listenCall = this.listenT > 0; this.stalkT = 4;
    // Patrol straight to search: it was called over by another machine, or it is doubling back on a place it pretended to leave. A low answering horn says so.
    if (s === 'search' && prev === 'patrol') { A.play('tripod_hymn', { pos: this.pos, max: 460, vol: 0.8, rate: 0.82 }); this.raid.onHymn(this); }
    // It has lost its quarry: the long low call that another machine may answer.
    if (s === 'search' && prev === 'hunt' && !this.noCall) { A.play('tripod_hymn', { pos: this.pos, max: 480, vol: 0.9, rate: 0.7 }); this._say('lost', 0.5); }
    this.noCall = false; if (s === 'hunt' || s === 'stunned') { this.hasMem = false; this.ans = null; }
  }
  stun() {
    if (this.state === 'dead' || this.puppet || this.sc || this.core > 0) return; const d = Math.max(5, 12 - this.stunCount * (this.boss ? 2 : 0)); this.stunCount++;
    if (this.tents) { this._release(true); this._probeEnd(10); this.openCages(); }
    this._razeEnd(6); this.setState('stunned'); this.t = d; this.attack = 'idle'; this.beam.visible = false; this.beamLight.intensity = 0; this.raid.audio.stopLoop('beam' + this.id); this.raid.audio.play('tripod_stun', { pos: this.pos, max: 300 });
  }
  // returns damage applied
  hit(point, dmg, weapon, from) {
    if (this.state === 'dead' || this.puppet || this.sc || !Number.isFinite(dmg)) return 0; const mul = weapon && weapon.tripodMul !== undefined ? weapon.tripodMul : 0.05;
    if (this.type === 'gleaner') {
      if (this.grab.mode === 'lift' && this.grab.who && !this.grab.who.isRival) this.grab.grip -= dmg * 1.1; // gunfire loosens its hold
      if (this.caught > 0 || this.inCage.length || this.vip) for (const c of this.model.cages) { _b.copy(c.center).applyMatrix4(this.hull.matrixWorld); if (point.distanceTo(_b) < 1.9 * this.k) { // the basket latch
        this.cageHp -= dmg; this.raid.fx.impact(point, _a.set(0, 1, 0), 'metal'); this.raid.audio.play('impact_alien', { pos: point, max: 140, vol: 1, rate: 1.5 }); if (from && from.isPlayer && from === this.raid.player) this.raid.hud.hitmarker(this.cageHp <= 0);
        if (this.cageHp <= 0) { this.cageHp = 160; this.openCages(); this.lastKnown.copy((from || this.raid.player).pos); if (this.state === 'patrol') { this.setState('investigate'); this.t = 12; } } return dmg * 0.2; } }
      if (this.probe.mode !== 'idle' && point.distanceTo(this.probeT.tip) < 1.6 * this.k) { this.probe.hp = (this.probe.hp ?? 60) - dmg; this.raid.fx.impact(point, _a.set(0, 1, 0), 'alien'); this.raid.audio.play('impact_alien', { pos: point, max: 120, vol: 1 }); if (this.probe.hp <= 0) { this.probe.hp = 60; this._probeEnd(18); this.raid.toast('Its probe recoils — blinded'); this.lastKnown.copy((from || this.raid.player).pos); if (this.state === 'patrol') { this.setState('investigate'); this.t = 12; } } return dmg * 0.2; }
    }
    if (this.arm) { const r = bossHit(this, point, dmg, mul, from); if (r >= 0) return r; } // a raid boss: its legs and its core are their own targets
    const eyeOpen = this.attack === 'charge' || this.attack === 'fire' || this.state === 'stunned';
    const onEye = point.distanceTo(this.eyeWorld) < (this.model.eyeR + 0.5) * this.k;
    let d = dmg * mul * 0.5; if (onEye) d = eyeOpen ? dmg * Math.max(mul, 0.35) * 1.5 : dmg * mul;
    // Shot in the eye while it is shut, it brings an arm up across it for a couple of seconds, and what strikes the arm is halved. The arm has to come down
    // before the ray can charge, so the open eye (the real opening) is exactly as open as it ever was.
    if (onEye && !eyeOpen) { if (this.guardArm && this.guardArm.tip.distanceTo(this.eyeWorld) < 3.4 * this.k) { d *= 0.5; this.raid.audio.clang(point, { rate: 1.4, vol: 0.6 }); } else if (this.guardCd <= 0) { this.guardT = 2.6; this.guardCd = 9; } }
    if (this.state === 'stunned') d *= 1.25; if (onEye && eyeOpen && from === this.raid.player) d *= this.raid.perk.eyeMul;
    const raw = d; if (this.arm) d *= 0.1; // sealed (STAGE.sealed): the hull of a boss shrugs it off, though a hard enough hit on the open eye still makes it flinch
    this.hp -= d; this.raid.fx.impact(point, _a.copy(point).sub(this.pos).normalize(), 'alien'); this.raid.audio.play('impact_alien', { pos: point, max: 120, vol: onEye ? 1 : 0.6 });
    if (this.attack === 'charge' && onEye) { this.chargeDmg += raw; if (this.chargeDmg > (this.boss ? 260 : 110)) { this.attack = 'idle'; this.attackT = 3.5; this.raid.audio.play('tripod_stun', { pos: this.pos, max: 240, rate: 1.3 }); this.raid.toast('Staggered — its eye flinched shut'); } }
    this._provoke(from);
    if (this.hp <= 0) this.die();
    return d;
  }
  // shot at while it was not hunting: now it is, and it knows who
  _provoke(from) { if (this.state === 'patrol' || this.state === 'investigate' || this.state === 'search') { const who = from || this.raid.nearestPlayer(this.pos); this.target = who; this.lastKnown.copy(who.pos); this.suspicion = 1; this.setState('hunt'); } }
  // risen and angrier (a raid boss, bossfight.js): Lanterns drop from under its hull, and at the last stage the nearest machine on its round is called over
  _summon() { const raid = this.raid; for (let i = 0; i < this.phase - 1 && raid.drones.filter((d) => !d.dead).length < (raid.def.drones || 0) + 3; i++) { const a = this.yaw + 2 + i * 2.2, D = new Drone(raid, this.pos.x + Math.sin(a) * 6 * this.k, this.pos.z + Math.cos(a) * 6 * this.k, raid.drones.reduce((m, d) => Math.max(m, d.id), -1) + 1); D.suspicion = 0.6; raid.drones.push(D); if (raid.coop) raid.coop.sendLate(D, 'd'); } if (this.phase >= 3) { raid._callT = 0; this._call(); } }
  static felled(raid, d) { bossFelled(raid, d); } // (open.js: the 'bossdown' event)
  die(quiet) {
    if (this.state === 'dead') return; if (this.nem && !this.nem.mortal && !this.puppet && this.raid.dir) { this.raid.dir.x.nemesisDown(this); return; } // (a story's named machine: beaten, it kneels and leaves; it dies when the script says it may)
    if (this.tents && !this.puppet) { this._release(true); this._probeEnd(0); this.openCages(); } this.state = 'dead'; this.deadT = 0; this.beam.visible = false; this.beamLight.intensity = 0; this.cone.visible = false; this.spot.intensity = 0; const A = this.raid.audio; A.stopLoop('beam' + this.id); A.stopLoop('servo' + this.id);
    this.fallDir = new THREE.Vector3(Math.sin(this.yaw + 0.6), 0, Math.cos(this.yaw + 0.6)); this.fix = null; this.heed = null; this.guardT = 0; this.feint = false; if (this.guardArm) { this.guardArm.setGoal(null); this.guardArm = null; }
    // It comes down about seven metres from where it stood, over three and a half seconds, and what is under it is crushed: people, Lanterns, a house.
    // Whoever stands there is told while there is still time to run; a building a crew or the story needs is spared (canRaze).
    if (!quiet) { const raid = this.raid, lx = this.pos.x + this.fallDir.x * 7.2, lz = this.pos.z + this.fallDir.z * 7.2, lp = raid.player; if (!lp.dead && Math.hypot(lp.pos.x - lx, lp.pos.z - lz) < 8 * this.k) raid.hud.warn('IT IS COMING DOWN — MOVE', 2.4);
      if (!this.puppet && raid.world.buildingOf) { const B = raid.world.buildingOf(lx, lz); if (B && raid.canRaze(B)) { this.crushB = B; raid.razeWarn(B, this); } } } if (this.arm) { this.core = 0; this.coreM.visible = false; } if (quiet) return; if (this.arm) bossDeath(this); A.play('tripod_death', { pos: this.pos, max: 600, vol: 1, jitter: 0 }); this.raid.onTripodDeath(this);
  }

  // the baskets come open: everyone inside drops free (host or solo decides; guests are told)
  openCages() {
    if (this.puppet || !this.tents) return; const n = this.caught, vip = this.vip, held = this.inCage; if (!n && !vip && !held.length) return;
    this.caught = 0; this.vip = false; this.inCage = []; const c = this.model.cages[0]; const pos = new THREE.Vector3().copy(c.center).applyMatrix4(this.hull.matrixWorld); pos.x = (pos.x + this.pos.x) / 2; pos.z = (pos.z + this.pos.z) / 2; const raid = this.raid;
    raid.audio.play('tripod_stun', { pos, max: 260, rate: 1.5 }); raid.fx.impact(pos, _a.set(0, -1, 0), 'metal');
    let anon = n; for (const h of held) { anon--; if (h.isRival) { if (h.caged === this) { h.uncage(pos); raid.onRivalFreed(h); } } else if (h === raid.player) { if (h.caged === this) h.uncage(); } else h.caged = null; }
    raid.onCagesOpen(this, Math.max(0, anon), vip, pos, false);
  }
  _targets() { const r = this.raid; if (this.tame) return this._no || (this._no = []); /* (a scripted machine hurts nobody unless its script says so) */ const out = [r.player]; if (this.puppet) return out; for (const v of r.rivals) if (!v.dead) out.push(v); return out; }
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
    if (this.state === 'dead') { this._death(dt); this.detail.frame(dt); return; }
    // ---------- perception
    if (this.puppet) this._net(dt); else if (this.sc) this.sc.drive(this, dt); else {
    if (this.arm) bossHost(this);
    if (this.state !== 'stunned') {
      let p = raid.player, v = this._see(p, dt); if (raid.coop) for (const other of raid.coop.list) { const v2 = this._see(other, dt); if (v2 > v) { p = other; v = v2; } }
      // Half-suspecting someone, it stops sweeping: the eye snaps to them and HOLDS, the head tips over, and for a beat and a half it only looks.
      // That beat is the player's: it fills slower than the old passing glances did, so going to ground or breaking the line still works. Then it commits.
      // If they slip out of sight it goes on staring at the place for a second and a half before it lets go.
      const hunting = this.state === 'hunt'; if (v > 0 && !hunting && this.suspicion >= 0.5) { if (this.fix !== p) { this.fix = p; this.fixT = 0; } this.fixT += dt; this.fixLost = 0; } else if (this.fix) { this.fixLost += dt; if (hunting || this.fixLost > 1.6 || this.fix.dead) this.fix = null; }
      if (v > 0) { this.quiet = 0; this.suspicion = Math.min(1.2, this.suspicion + v * dt * (hunting ? 2 : this.fix ? (this.fixT < 1.5 ? 0.4 : 0.55) : 0.85)); if (this.suspicion > 0.5 || hunting) this.lastKnown.copy(p.pos); }
      else { this.quiet += dt; this.suspicion = Math.max(0, this.suspicion - dt * (hunting ? 0.05 : 0.11)); }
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
      else { if (!this.nextNode || this.destTaken || Math.hypot(this.nextNode.x - this.pos.x, this.nextNode.z - this.pos.z) < 3) { const cur = this.nextNode || this.node; const nx = this._pickNode(cur); this.prevNode = cur; this.node = cur; this.nextNode = nx; this.pause = !this.destTaken && Math.random() < 0.3 ? 3 + Math.random() * 5 : 0; this.stare = this.pause > 0 && this._gazePick(this.pos.x, this.pos.z, 46 * this.k); }
        this.pause -= dt; if (this.pause <= 0) moveTo = this.nextNode; }
      this.hymnT -= dt; if (this.hymnT <= 0) { this.hymnT = 35 + Math.random() * 50; A.play('tripod_hymn', { pos: this.pos, max: 460, vol: 0.55 }); raid.onHymn(this); }
      // called over by a machine that lost someone, or doubling back on a place it made a show of leaving
      if (this.ans) { this.ans.t -= dt; if (this.ans.t <= 0) { this.lastKnown.set(this.ans.x, 0, this.ans.z); this.ans = null; this.dbl = true; this.suspicion = Math.max(this.suspicion, 0.3); this.setState('search'); this.t = 18; } }
      else if (this.hasMem) { this.backT -= dt; if (this.backT <= 0) { this.hasMem = false; this.dbl = true; this.lastKnown.copy(this.mem); this.suspicion = Math.max(this.suspicion, 0.3); this.setState('search'); this.t = 11; } }
    } else if (this.state === 'investigate' || this.state === 'search') {
      // It closes on the place: to 24 m in the open, and if the place is indoors, right up to it, a leg planted beside the wall and the hull hung just short of
      // where its own radiation would reach whoever is inside (15 m at ordinary size).
      const loom = world.isIndoor(this.lastKnown.x, this.lastKnown.z) ? Math.max(15 * this.k, 11 * this.k * this.radK + 4) : 24; this.looming = loom < 24;
      if (Math.hypot(this.lastKnown.x - this.pos.x, this.lastKnown.z - this.pos.z) > loom) moveTo = this.lastKnown; speed = 3.6 * this.k;
      // Stalking: when it has heard and seen nothing for three seconds it stops dead mid-stride, lights out, and listens, then comes on again. Stop when it stops.
      if (moveTo && this.quiet > 3 && this.listenT <= 0 && !this.fix) { this.stalkT -= dt; if (this.stalkT <= 0) { this.stalkT = 5 + Math.random() * 3; this.listenT = 1.5; this.listenCall = false; } }
      // giving up is sometimes a feint: it walks off, and a little later comes back to the same spot (once; the horn gives it away)
      if (this.t <= 0) { if (!this.dbl && !raid.tut && Math.random() < 0.4) { this.mem.copy(this.lastKnown); this.hasMem = true; this.backT = 7 + Math.random() * 8; } this.dbl = false; this.setState('patrol'); this.nextNode = world.nearestNode(this.pos.x, this.pos.z); }
    } else if (this.state === 'hunt') {
      const tg = this.target; speed = 4.6 * this.k * this.spdK * (1 + 0.15 * this.rage);
      if (!tg || tg.dead || tg.downed) { this.target = null; this.suspicion = 0.4; this.setState('search'); this.t = 10; }
      else {
        const vis = this._see(tg, dt); if (vis > 0) { this.lostT = 0; this.lastKnown.copy(tg.pos); } else this.lostT += dt;
        if (this.type === 'gleaner' && (this.probe.mode !== 'idle' || this.grab.mode !== 'idle')) this.lostT = Math.min(this.lostT, 6);
        if (this.lostT > 9 && this.attack === 'idle') { this.setState('search'); this.t = 16; this.suspicion = 0.5; this.target = null; raid.onTripodLost(this); this._call(); }
        const hd = Math.hypot(this.lastKnown.x - this.pos.x, this.lastKnown.z - this.pos.z);
        if (this.type === 'gleaner') { if (hd > 21) moveTo = this.lastKnown; this._gather(dt, tg, vis); }
        else { if (hd > 38) moveTo = this.lastKnown; else if (hd < 14 && this.attack === 'idle') { moveTo = { x: this.pos.x * 2 - this.lastKnown.x, z: this.pos.z * 2 - this.lastKnown.z }; speed = 2 * this.k; }
        this._attack(dt, tg, vis); }
        if (tg && this.state === 'hunt') { const rz = this._raze(dt, tg, vis); if (rz !== undefined) moveTo = rz; }
      }
    } else if (this.state === 'stunned') { if (this.t <= 0) { const who = raid.nearestPlayer(this.pos); this.setState('hunt'); this.target = who; this.lastKnown.copy(who.pos); this.lostT = 0; } }
    if (this.type === 'gleaner') { if (this.state !== 'stunned') this._probe(dt); this._grabUpdate(dt); if (this.probe.mode !== 'idle' || this.grab.mode === 'lift' || this.grab.mode === 'reach') { const pd = this.probe.ind && this.probe.mode !== 'idle' ? Math.hypot(this.probe.ind.x - this.pos.x, this.probe.ind.z - this.pos.z) : 0; moveTo = pd > 30 * this.k ? this.probe.ind : null; } }
    // ---------- locomotion
    this.destTaken = false; if (this.state !== 'stunned') { moveTo = this._avoid(moveTo, dt); speed *= this.giveK * (1 - 0.18 * this.limp); }
    if (this.listenT > 0) moveTo = null; // listening: it does not take a step
    if (this.fix && this.state !== 'hunt') moveTo = null; // nor while it holds its eye on someone
    // the feint: having made a show of leaving it kills every light, walks until it is forty metres off, and stands there in the dark until it is time to come back
    this.feint = this.state === 'patrol' && this.hasMem && !this.ans; if (this.feint && Math.hypot(this.mem.x - this.pos.x, this.mem.z - this.pos.z) > 40) moveTo = null;
    // another machine called: it stops and turns its head (and slowly its body) toward the sound
    if (this.heed) { this.heed.t -= dt; if (this.heed.t <= 0 || this.state !== 'patrol') this.heed = null; else { moveTo = null; let dy = Math.atan2(this.heed.x - this.pos.x, this.heed.z - this.pos.z) - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += THREE.MathUtils.clamp(dy, -dt * 0.5, dt * 0.5); } }
    this.callT -= dt; this.guardCd -= dt;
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
    // listening (host and guest alike: the state change starts it). When it has listened long enough, it calls and turns.
    if (this.listenT > 0) { this.listenT -= dt; if (this.listenT <= 0 && this.state === 'investigate' && this.listenCall) A.play('tripod_hymn', { pos: this.pos, max: 380, vol: 0.6, rate: 1.06 }); }
    const listen = this.listenT > 0, inv = this.state === 'investigate' || this.state === 'search'; this.dimK += ((listen || this.feint ? 0.1 : 1) - this.dimK) * Math.min(1, dt * (listen ? 7 : 2.5));
    // it settles a little to listen, and when it has stopped over the place it is searching it lowers the whole hull to look under things and in at windows.
    // With its light on a door or a window (_gazePick chose one: gaze.y is the sill) it comes right down, eye level with the upper storey, and bows to put the eye to it.
    if (this.sc && !this.puppet) this.low = this.sc.low; else if (!this.puppet) this.low = !listen && this.gaze.y > 1 && this.speed < 0.6 * this.k && (inv || (this.state === 'patrol' && this.stare && this.pause > 0)); const low = this.low;
    this.peer += ((this.sink > 2 * this.k && this.state !== 'stunned' && !(this.core > 0) ? 1 : 0) - this.peer) * Math.min(1, dt * 1.2); this.tiltK += ((this.fix && this.state !== 'hunt' ? 1 : 0) - this.tiltK) * Math.min(1, dt * 2.2);
    const sinkT = this.scSink >= 0 ? this.scSink * this.k : this.core > 0 ? 10.5 * this.k : this.state === 'stunned' ? 7.5 * this.k : listen ? 1.4 * this.k : inv && this.speed < 0.6 * this.k ? (low ? 8 : 4.4) * this.k : low ? 7 * this.k : this.fix ? 2.2 * this.k : 0; this.sink += (sinkT - this.sink) * Math.min(1, dt * (sinkT > this.sink || this.state === 'stunned' ? 1.4 : 0.8));
    lampDread(raid);
    // ---------- gait
    let moving = 0; for (const L of this.legs) if (L.stepT >= 0) moving++;
    this.lastStep += dt;
    if (moving === 0 && this.state !== 'stunned') {
      let worst = -1, wd = 0; for (let i = 0; i < 3; i++) { this._ideal(i, _a); const d = _a.distanceTo(this.legs[i].foot); if (d > wd) { wd = d; worst = i; } }
      if (wd > 4.2 * this.k || (wd > 1.2 && this.lastStep > 2.2)) { const L = this.legs[worst]; L.from.copy(L.foot); this._ideal(worst, L.to); L.to.x += this.vel.x * 0.5; L.to.z += this.vel.z * 0.5; this._plant(L.to); L.lame = this.limp > 0.5 && worst === this.id % 3; L.stepT = 0; L.dur = THREE.MathUtils.clamp(0.95 - this.speed * 0.06, 0.55, 0.95) * (L.lame ? 1.7 : 1); this.lastStep = 0; } // (a bad leg is slow to come through, and is dragged)
    }
    let bob = 0, lame = 0;
    for (const L of this.legs) if (L.stepT >= 0) {
      L.stepT += dt / L.dur; const t = Math.min(1, L.stepT), e = t * t * (3 - 2 * t);
      L.foot.lerpVectors(L.from, L.to, e); L.foot.y = Math.sin(t * Math.PI) * (L.lame ? 1.8 : 4.5) * this.k; bob += Math.sin(t * Math.PI); if (L.lame) lame = Math.sin(t * Math.PI);
      if (t >= 1) { L.stepT = -1; L.foot.y = 0; this._footfall(L.foot, L.rz); L.rz = false; }
    }
    this.lameK += (lame - this.lameK) * Math.min(1, dt * 6);
    this.pos.y = this.standH - this.sink + bob * 0.5 - this.lameK * 0.9 * this.k + Math.sin(raid.time * 0.9 + this.id) * 0.25;
    // ---------- eye / searchlight
    this.sweepT += dt;
    let wantPt = _b;
    const fixed = this.fix && this.state !== 'hunt' && !this.puppet;
    if (fixed) wantPt.set(this.lastKnown.x, 0.9, this.lastKnown.z); // holding on someone it half-suspects (lastKnown follows them only while it can see them)
    else if (listen) wantPt.copy(this.lookPt); // the light holds still while it listens
    else if (this.heed) wantPt.set(this.heed.x, 9, this.heed.z); // head turned to another machine's call
    else if (this.state === 'patrol' && this.stare && this.pause > 0) wantPt.copy(this.gaze); // paused on its round: it picks a doorway or a window nearby and looks at it
    else if (this.state === 'patrol') { const a = this.yaw + Math.sin(this.sweepT * 0.42) * 1.25, r = 34 + Math.sin(this.sweepT * 0.23) * 14; wantPt.set(this.pos.x + Math.sin(a) * r, 0, this.pos.z + Math.cos(a) * r); }
    else if (inv && !this.puppet) { // searching: slow and deliberate. It keeps coming back to the exact place it last had them, and between times tries the ground around it and the doors and windows near it
      this.gazeT -= dt; if (this.gazeT <= 0 || Math.hypot(this.gaze.x - this.lastKnown.x, this.gaze.z - this.lastKnown.z) > 34) { const n = this.gazeN++ % 3;
        if (n === 0) { this.gaze.set(this.lastKnown.x, 0, this.lastKnown.z); this.gazeT = 2.2 + Math.random() * 1.2; }
        else if (n === 2 && this._gazePick(this.lastKnown.x, this.lastKnown.z, 20)) this.gazeT = 3.2 + Math.random() * 1.5; // long enough to come down and look in
        else { const a = Math.random() * 6.283, r = 6 + Math.random() * 10; this.gaze.set(this.lastKnown.x + Math.sin(a) * r, 0, this.lastKnown.z + Math.cos(a) * r); this.gazeT = 1.3 + Math.random(); } }
      wantPt.copy(this.gaze); }
    else if (this.state === 'stunned') wantPt.set(this.pos.x + Math.sin(this.yaw) * 8, 0, this.pos.z + Math.cos(this.yaw) * 8);
    else if (this.state === 'hunt' && this.target && this.lostT < 1.2) wantPt.set(this.target.pos.x, 0.8, this.target.pos.z);
    else { const a = this.sweepT * 1.3, r = 5 + 4 * Math.sin(this.sweepT * 0.7); wantPt.set(this.lastKnown.x + Math.sin(a) * r, 0, this.lastKnown.z + Math.cos(a) * r); }
    if (this.sc && !this.puppet && this.sc.hasLook) wantPt.copy(this.sc.look);
    if (this.puppet && this.netS) wantPt.set(this.netS[7], this.state === 'hunt' ? 0.8 : 0, this.netS[8]);
    this.lookPt.lerp(wantPt, Math.min(1, dt * (this.puppet ? 6 : fixed ? 9 : this.state === 'hunt' ? 3.2 : 1.5)));
    this._pose(dt); if (this.arm) bossFrame(this, dt);
    if (this.tents) { const tm = raid.time; for (const t of this.tents) t.update(dt, tm); this.probeT.update(dt, tm); const pc = this.probeT.cone; pc.visible = this.probe.mode === 'sweep' || this.probe.mode === 'deploy'; if (pc.visible) pc.material.uniforms.col.value.copy(this.emitCol).lerp(_white, 0.5); const cp = this.model.captives; for (let i = 0; i < cp.length; i++) cp[i].visible = i < this.caught; }
    // sounds
    A.loop('servo' + this.id, 'tripod_servo_loop', (0.35 + Math.min(0.5, this.speed * 0.12)) * this.dimK, this.pos, 150, 0.85 + this.speed * 0.05);
    // emissive colour
    const tc = this.state === 'hunt' && this.attack === 'charge' ? 0xffffff : this.patrolCol && this.state === 'patrol' ? this.patrolCol : this.type === 'gleaner' && this.state === 'patrol' ? 0xb48cff : this.grab && this.grab.mode === 'windup' ? 0xffffff : STATE_COL[this.state]; this.emitCol.lerp(_col.setHex(tc), Math.min(1, dt * 4)); this.emit.emissive.copy(this.emitCol);
    this.emit.emissiveIntensity = this.state === 'stunned' ? 0.4 + Math.random() * 1.5 * (Math.random() < 0.2 ? 1 : 0) : (this.attack === 'charge' ? 4 + this.attackP * 14 : 4.5);
    this.cone.material.uniforms.col.value.copy(this.emitCol).lerp(_white, 0.45); this.spot.color.copy(this.cone.material.uniforms.col.value);
    const on = this.state !== 'stunned'; this.cone.material.uniforms.power.value = on ? this.dimK : 0; this.spot.intensity = on ? 3200 * this.k * this.dimK : 0; if (on) this.emit.emissiveIntensity *= (0.3 + 0.7 * this.dimK) * (listen || this.feint ? 0.2 : 1);
    // The eye. Listening, every light on the hull goes out and the eye alone stays lit, red and steady; feigning to leave, the eye goes out too.
    // The slit is narrow at rest, a hair's width when it listens or is making up its mind about someone, and wide open once it has them.
    this.eyeCol.lerp(listen ? _col.setHex(0xff2a18) : this.emitCol, Math.min(1, dt * (listen ? 9 : 4))); this.eyeMat.emissive.copy(this.eyeCol);
    this.eyeMat.emissiveIntensity = !on ? this.emit.emissiveIntensity : this.feint ? 0.2 : this.attack === 'charge' ? 5 + this.attackP * 14 : listen ? 6 : 5;
    const dw = !on ? 0.12 : this.feint ? 0.1 : listen ? 0.2 : this.fix ? 0.28 : this.attack !== 'idle' ? 1.15 : this.state === 'hunt' ? 1 : inv ? 0.5 + 0.4 * Math.min(1, this.suspicion) : 0.42 + 0.06 * Math.sin(raid.time * 0.8 + this.id);
    this.dil += (dw - this.dil) * Math.min(1, dt * (dw > this.dil ? 7 : 3)); this.model.iris.scale[this.model.slit] = this.dil;
    this._dread(dt); this.detail.frame(dt); // (last: whatever the current level of detail draws on the CPU is laid from this frame's pose and arms)
  }
  // ------------------------------------------------------------ dread
  // Everything here follows from state the simulation already holds (nothing is set dressing), and runs the same on a guest's copy.
  _dread(dt) {
    const raid = this.raid, A = raid.audio, k = this.k, lp = raid.player, dp = Math.hypot(lp.pos.x - this.pos.x, lp.pos.z - this.pos.z), busy = this.grab && this.grab.mode !== 'idle';
    // an arm across the eye (see hit): up for as long as guardT runs, down the moment the ray starts to charge
    if (this.guardT > 0) this.guardT -= dt; const arm = this.feel ? this.feel[0] : this.tents && !busy ? this.tents[0] : null;
    if (this.guardT > 0 && arm && this.attack === 'idle' && this.state !== 'stunned') { this.guardArm = arm; arm.speed = 30 * k; arm.look = null; arm.setGoal(_a.copy(this.eyeWorld).addScaledVector(this.eyeDir, 1.7 * k)); } else if (this.guardArm) { if (!busy || this.grab.tent !== this.guardArm) this.guardArm.setGoal(null); this.guardArm = null; }
    if (this.feel) for (const t of this.feel) t.update(dt, raid.time);
    // an arm trailing over a roof scrapes along it as the machine walks: sparks up there, and the sound of it comes down through the ceiling
    let drag = null; if (this.speed > 0.5 * k) for (const t of this.feel || this.tents) if (t.onRoof && !t.goal) { drag = t; break; }
    this.dragging = !!drag; if (drag && dp < 90) { if (Math.random() < dt * 9) raid.fx.sparks(drag.tip, 2, SPARK); this.dragT -= dt; if (this.dragT <= 0) { this.dragT = 1.5 + Math.random(); if (A.scrape) A.scrape(drag.tip, { vol: 0.8 }); } }
    // Badly hurt (under 35%): it favours one leg (the gait reads limp), is slower for it, and vents green vapour from its stacks with a hiss that carries.
    const hurt = this.hp < this.maxHp * 0.35 && this.state !== 'stunned'; this.limp += ((hurt ? 1 : 0) - this.limp) * Math.min(1, dt * 2);
    if (hurt && dp < 170) { this.ventT -= dt; if (this.ventT <= 0) { this.ventT = 0.09; const V = this.model.vents, v = _a.copy(V[Math.random() < 0.5 ? 0 : 1]).applyMatrix4(this.hull.matrixWorld); raid.fx.smoke.spawn(v.x, v.y, v.z, (Math.random() - 0.5) * 1.5, 3 + Math.random() * 2, (Math.random() - 0.5) * 1.5, 0.9 * k, 2.2, 0.3, 0.5, 0.28, 0.5, 2, -0.3, 0.5); }
      this.hissT = (this.hissT || 0) - dt; if (this.hissT <= 0) { this.hissT = 4 + Math.random() * 4; if (A.hiss) A.hiss(this.pos, { max: 240 }); raid.fx.sparks(this.legs[this.id % 3].knee, 14, SPARK, true); } }
  }
  // Horn phrases with meanings a player can learn (audio.js call; they sit on top of the sampled horn, never replace it): FOUND, two rising notes; LOST, one long
  // falling note; CALLING, three short blasts; ANSWER, the single low note of the machine that heard. The first time each is heard near the player it is named.
  _say(kind, delay = 0) { const raid = this.raid, A = raid.audio, lp = raid.player; if (A.call) A.call(this.pos, kind, { delay, rate: 1 / Math.sqrt(this.k) }); this.said = kind; const S = raid._said || (raid._said = {}); if (SAY[kind] && !S[kind] && !raid.tut && Math.hypot(lp.pos.x - this.pos.x, lp.pos.z - this.pos.z) < 300) { S[kind] = 1; setTimeout(() => raid.toast && !raid.over && raid.toast(SAY[kind]), (delay + 1.6) * 1000); } }
  // it has found someone: every machine on its round within earshot stops and turns its head to the sound (nothing more: they are not called over)
  _heedAll() { for (const o of this.raid.tripods) if (o !== this && !o.puppet && o.state === 'patrol' && !o.heed && !o.ans && Math.hypot(o.pos.x - this.pos.x, o.pos.z - this.pos.z) < 220) o.heed = { x: this.pos.x, z: this.pos.z, t: 2.6 }; }
  // the Matriarch carries her brood under her: the first time she hunts, one pod drops and wakes as a Lantern (once)
  _brood() { const raid = this.raid, pods = this.model.pods; if (!pods || this.brooded || raid.tut) return; this.brooded = true; const p = _a.copy(pods[0]).applyMatrix4(this.hull.matrixWorld), D = new Drone(raid, p.x, p.z, raid.drones.reduce((m, d) => Math.max(m, d.id), -1) + 1); D.suspicion = 0.5; raid.drones.push(D); if (raid.coop) raid.coop.sendLate(D, 'd'); raid.fx.sparks(p, 12, SPARK, true); }
  // A step that would land inside a building is carried on to just outside its nearest wall (up to nine metres further; a bigger building cannot be straddled and
  // the foot lands on it as before). So it steps OVER a house instead of through it, and stands astride the one you are hiding in, a foot outside the window.
  _plant(v) {
    const b = this.raid.world.isIndoor(v.x, v.z); if (!b) return false; const dx = v.x - b.x, dz = v.z - b.z, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c, m = 3 * this.k, px = b.hx + m - Math.abs(lx), pz = b.hz + m - Math.abs(lz);
    if (Math.min(px, pz) > 9 * this.k) return false; let nx = lx, nz = lz; if (px < pz) nx = (lx < 0 ? -1 : 1) * (b.hx + m); else nz = (lz < 0 ? -1 : 1) * (b.hz + m);
    v.x = b.x + nx * b.c + nz * b.s; v.z = b.z - nx * b.s + nz * b.c; return true;
  }
  // the dying fall: what the hull lands on is crushed (each device answers for its own player; the host for the rest)
  _crush() {
    const raid = this.raid, R = 5.5 * this.k; for (const h of this._targets()) { if (h.dead || h.indoor) continue; const d = Math.hypot(h.pos.x - this.pos.x, h.pos.z - this.pos.z); if (d < R) raid.damageHuman(h, 90 * (1 - 0.5 * d / R), { type: 'crush', from: this }); }
    if (this.puppet) return; for (const D of raid.drones) if (!D.dead && Math.hypot(D.pos.x - this.pos.x, D.pos.z - this.pos.z) < R) D.hit(D.pos, 999);
    if (this.crushB && !this.crushB.razed) raid.razeBuilding(this.crushB, this); this.crushB = null;
  }
  // ------------------------------------------------------------ presence
  // Point the light at a way into a building near (x, z): a door or a window it could put its eye through. False if there is none.
  _gazePick(x, z, rad) {
    const W = this.raid.world; let b = W.isIndoor(x, z), bd = rad; if (!b) for (const e of W.indoor) { const d = Math.hypot(e.x - x, e.z - z); if (d < bd) { bd = d; b = e; } } if (!b) return false;
    const ops = openingsOf(W, b).ops; if (!ops.length) return false; const o = ops[Math.floor(Math.random() * ops.length)]; this.gaze.set(o.ox, 1.2, o.oz); return true;
  }
  // It has lost someone and says so. The nearest machine out on its round answers a moment later and comes to search the far side of the same place.
  _call() {
    const raid = this.raid; if (raid.tut || raid.time < (raid._callT || 0)) return; let best = null, bd = 240;
    for (const o of raid.tripods) { if (o === this || o.puppet || o.state !== 'patrol' || o.hold || o.boss || o.ans) continue; const d = Math.hypot(o.pos.x - this.pos.x, o.pos.z - this.pos.z); if (d < bd) { bd = d; best = o; } }
    if (!best) return; raid._callT = raid.time + 45;
    let ax = this.lastKnown.x - this.pos.x, az = this.lastKnown.z - this.pos.z; const al = Math.hypot(ax, az) || 1, sg = Math.random() < 0.5 ? 1 : -1; ax /= al; az /= al; // beyond the spot and off to one side
    // three short blasts; the one that is called stops, turns its head to the sound, answers with one low note, and then comes
    this.callT = 1.5; this._say('calling', 3); best.heed = { x: this.pos.x, z: this.pos.z, t: 6.2 }; best._say('answer', 5);
    best.ans = { t: 4.6 + Math.random() * 1.6, x: this.lastKnown.x + (ax * 0.5 - az * sg * 0.87) * 30, z: this.lastKnown.z + (az * 0.5 + ax * sg * 0.87) * 30 };
  }
  // A patrol's next node: not the one it just came from, and not one another machine stands on, is walking to, or lies wrecked across.
  _pickNode(cur) {
    const L = cur.links, raid = this.raid, k = this.k; if (!L || !L.length) return cur;
    const taken = (n) => { for (const o of raid.tripods) { if (o === this) continue; const d = Math.hypot(o.pos.x - n.x, o.pos.z - n.z); if (o.state === 'dead') { if (d < 4.5 * o.k + 9 * k) return true; continue; } if (o.nextNode === n || d < 10.5 * (k + o.k)) return true; } return false; };
    let n = 0; for (const q of L) if (q !== this.prevNode && !taken(q)) _nodes[n++] = q;
    if (!n) for (const q of L) if (!taken(q)) _nodes[n++] = q; // nothing free ahead: turning back is better than walking into one
    if (!n) for (const q of L) if (q !== this.prevNode) _nodes[n++] = q; if (!n) for (const q of L) _nodes[n++] = q; // boxed in: go anyway, and steer round
    const r = _nodes[Math.floor(Math.random() * n)]; _nodes.length = 0; return r;
  }
  // right of way: a wreck or a staggered machine does not move for anyone; one that is firing, razing or reaching comes next, then a hunter, then a searcher, then a patrol
  _prio() { const s = this.state; return s === 'dead' || s === 'stunned' ? 9 : this.attack !== 'idle' || (this.rz && this.rz.mode !== 'idle') || (this.tents && (this.probe.mode !== 'idle' || this.grab.mode !== 'idle')) ? 5 : s === 'hunt' ? 4 : s === 'patrol' ? 1 : 2; }
  // Machines keep clear of each other and of wrecks. Returns where to head (round whatever is in the way) instead of straight at `to`,
  // or null if the place it wants is taken; sets giveK, the pace to hold while letting another one through. Host only.
  _avoid(to, dt) {
    const raid = this.raid, k = this.k, pos = this.pos, me = this._prio(); this.giveK = 1; let sx = 0, sz = 0, px = 0, pz = 0, dx = 0, dz = 0, dd = 0;
    if (to) { dx = to.x - pos.x; dz = to.z - pos.z; dd = Math.hypot(dx, dz); if (dd < 0.5) to = null; else { dx /= dd; dz /= dd; } }
    for (const o of raid.tripods) {
      if (o === this) continue; const dead = o.state === 'dead', R = dead ? 4.5 * o.k + 9 * k : 10.5 * (k + o.k), look = 22 * k;
      let ox = o.pos.x - pos.x, oz = o.pos.z - pos.z; const d = Math.hypot(ox, oz); if (d > R + look) continue;
      const op = o._prio(), fixed = op >= 9, give = op > me || (op === me && o.id < this.id);
      if (d < 0.05) { ox = Math.sin(this.id * 2.4); oz = Math.cos(this.id * 2.4); } else { ox /= d; oz /= d; }
      // overlapping: ease apart. The one with right of way holds its ground and the other does the moving
      if (d < R) { const w = fixed || op > me ? 1 : op < me ? 0 : give ? 0.75 : 0.25, m = Math.min(R - d, (1 + 3 * (R - d) / R) * 2.4 * k * dt) * w; px -= ox * m; pz -= oz * m; }
      if (!to) continue;
      // where it is going is taken by something that will not be moving off: call it reached rather than circle it
      if ((fixed || give) && Math.hypot(to.x - o.pos.x, to.z - o.pos.z) < R * 0.9 && d < R + 5 * k) this.destTaken = true;
      // in the way ahead: bear off to one side. Both of a pair meeting head-on bear the same way, so they pass instead of mirroring each other
      const ahead = ox * dx + oz * dz; if (ahead <= 0 || d * ahead > dd + R * 0.5) continue; const lat = (ox * dz - oz * dx) * d; if (Math.abs(lat) >= R) continue;
      const near = 1 - Math.max(0, d - R) / look, w = near * (1 - Math.abs(lat) / R) * (fixed || give ? 1.7 : 0.6), side = lat > R * 0.12 ? -1 : 1; sx += dz * side * w; sz -= dx * side * w;
      if (give && !fixed && o.speed > 0.3 * o.k && d < R + 9 * k) this.giveK = Math.min(this.giveK, 0.35 + 0.65 * Math.max(0, d - R) / (9 * k)); // let it cross first
    }
    if (px || pz) { pos.x += px; pos.z += pz; }
    if (!to || this.destTaken) return null; if (!sx && !sz) return to;
    const nx = dx + sx, nz = dz + sz, nl = Math.hypot(nx, nz) || 1, far = Math.max(dd, 14 * k); _steer.x = pos.x + nx / nl * far; _steer.z = pos.z + nz / nl * far; return _steer;
  }

  // Guest side: follow the host's snapshot instead of thinking.
  _net(dt) {
    const s = this.netS, raid = this.raid, A = raid.audio; if (!s) return;
    const st = ['patrol', 'investigate', 'search', 'hunt', 'stunned', 'dead'][s[4]] || 'patrol';
    if (st === 'dead') { this.die(this.qd); return; } // (qd: a script felled it: no fanfare here either)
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
    if (this.tents) this._netGleaner(dt, s); if (this.arm) bossNetApply(this, s, this.tents ? 29 : 15);
    // the last number of the row is netFx: what it is doing with its head, its lights and its arms, for the guest's copy to act out
    { const o = 15 + (this.tents ? 14 : 0) + (this.arm ? 5 : 0), f = s.length > o ? s[o] | 0 : 0, up = f & ~this.pfl; this.pfl = f; this.fix = f & 1 ? raid.player : null; this.guardT = f & 2 ? Math.max(this.guardT, 0.3) : 0; this.feint = !!(f & 4); this.low = !!(f & 64); this.tame = !!(f & 256); this.scSink = f & 512 ? 10.5 : -1; // (256, 512: a scripted machine that is harmless, or kneeling)
      if (up & 8) this._say('answer', 5); if (up & 16) this._say('calling', 3); if (f & 32 && this.listenT < 0.15) { this.listenT = 0.3; this.listenCall = false; }
      // 128: an arm is feeling round an opening before the eye goes in. The guest is not told which opening: the stalk is hanging just above it (s[16..18]), so the arm works a circle under the stalk, facing the machine.
      if (this.tents) { let fe = this.nFeel || null; const used = (t) => t === this.grab.tent || t === this.guardArm; if (fe && (!(f & 128) || used(fe))) { if (!used(fe)) fe.setGoal(null); fe = null; } if (!fe && f & 128) { fe = this.tents.find((t) => !used(t)) || null; this.nFelt = false; } this.nFeel = fe;
        if (fe) { const px = s[16], pz = s[18], py = Math.max(1, s[17] - 3), nx = px - this.pos.x, nz = pz - this.pos.z, nl = Math.hypot(nx, nz) || 1, a = raid.time * 4.4; _a.set(px - nz / nl * Math.cos(a) * 0.8, py + Math.sin(a) * 0.7, pz + nx / nl * Math.cos(a) * 0.8); fe.speed = 14 * this.k; fe.setGoal(_a); fe.look = null;
          if (!this.nFelt && fe.tip.distanceTo(_a) < 1.8) { this.nFelt = true; raid.audio.play('impact_alien', { pos: fe.tip, max: 70, vol: 0.5, rate: 1.7 }); if (raid.audio.scrape) raid.audio.scrape(fe.tip, { vol: 0.6 }); } } } }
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
    if (this.attack === 'idle') { if (this.attackT <= 0 && vis > 0 && Math.hypot(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z) < 95 * this.k) { this.attack = 'charge'; this.attackT = (this.boss ? 1.5 : 1.9) * (1 - 0.15 * this.rage); this.chargeT = this.attackT; this.chargeDmg = 0; A.play('tripod_charge', { pos: this.pos, max: 300, jitter: 0 }); const a = Math.random() * 6.28; this.beamPt.set(tg.pos.x + Math.cos(a) * 7, 0, tg.pos.z + Math.sin(a) * 7); if (tg === raid.player) raid.onBeamWarn(this); } }
    else if (this.attack === 'charge') { this.attackP = 1 - this.attackT / this.chargeT; if (this.attackT <= 0) { this.attack = 'fire'; this.attackT = this.boss ? 3.6 : 2.8; raid.gfx.addShake(0.25); } }
    else if (this.attack === 'fire') {
      // beam point chases the target along the ground
      const tgt = this.lostT < 0.6 ? tg.pos : this.lastKnown; _a.set(tgt.x - this.beamPt.x, 0, tgt.z - this.beamPt.z); const d = _a.length(); const sp = ((this.boss ? 9.2 : 7.6) + 1.2 * this.rage) * dt; if (d > 0.01) this.beamPt.addScaledVector(_a, Math.min(1, sp / d));
      this._beam(dt);
      if (this.attackT <= 0) { this.attack = 'idle'; this.attackT = (this.boss ? 2.2 : 3.2) * (1 - 0.3 * this.rage); this.beam.visible = false; this.beamLight.intensity = 0; A.stopLoop('beam' + this.id, 0.15); A.play('tripod_beam_end', { pos: this.beamPt, max: 200 }); }
    }
  }
  _beam(dt) {
    const raid = this.raid, world = raid.world; const o = this.emitTip.getWorldPosition(_a); const end = _b.copy(this.beamPt); const gy0 = world.gY ? world.gY(end.x, end.z) : 0; end.y = gy0; // (a story level may have ground below the plane: the ray lands on the street it is drawn down)
    const ind = world.isIndoor(end.x, end.z); if (ind) end.y += 3.4;
    _c.subVectors(end, o); let len = _c.length(); _c.multiplyScalar(1 / len); const hit = {}; const t = world.raycast(o.x, o.y, o.z, _c.x, _c.y, _c.z, len, hit); const blocked = t < len - 0.2; if (blocked) { len = t; end.copy(o).addScaledVector(_c, t); }
    this.beam.visible = true; this.beam.position.copy(o); this.beam.lookAt(end); const w = (0.22 + Math.random() * 0.06) * this.k; this.beam.scale.set(w, w, len); this.beam.material.uniforms.time.value = raid.time;
    this.beamLight.position.copy(end).y += 0.8; this.beamLight.intensity = 260 + Math.random() * 120;
    raid.audio.loop('beam' + this.id, 'tripod_beam_loop', 1, end, 220);
    const fx = raid.fx; for (let i = 0; i < 3; i++) fx.glow.spawn(end.x, end.y + 0.1, end.z, (Math.random() - 0.5) * 9, 2 + Math.random() * 7, (Math.random() - 0.5) * 9, 0.12, 0.5 + Math.random() * 0.5, 1, 0.6, 0.2, 1, 0, 14, 0.4);
    if (Math.random() < dt * 30) fx.smoke.spawn(end.x, end.y + 0.3, end.z, (Math.random() - 0.5) * 2, 2.5, (Math.random() - 0.5) * 2, 1.4, 2.4, 0.1, 0.09, 0.08, 0.4, 2.2, -0.2, 0.4);
    this.scorchT = (this.scorchT || 0) - dt; if (this.scorchT <= 0 && end.y - gy0 < 0.5) { this.scorchT = 0.12; fx.scorch(end, 2.6); if (Math.random() < 0.25 && !this.tame) raid.addFire(end.x, end.z, 5); } // (tame: a scripted ray that is only for show leaves no fire to stand in)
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
  _probeStart(ind) { const P = this.probe; if (P.mode !== 'idle' || P.blind > 0 || !ind) return; P.mode = 'deploy'; P.ind = ind; P.sus = 0; P.out = false; P.op = null; P.tries = null; P.ph = 0; P.age = 0; P.pt = 0; this.probeT.solid = true; this.raid.audio.play('tripod_hymn', { pos: this.pos, max: 300, vol: 0.5, rate: 1.22 }); }
  _probeEnd(blind) { const P = this.probe; if (blind) P.blind = blind; if (P.mode === 'idle') return; if (P.feelT > 0 && P.feeler && (this.grab.mode === 'idle' || this.grab.tent !== P.feeler)) P.feeler.setGoal(null); P.feelT = 0; P.feeler = null; P.feltOp = null; P.mode = 'idle'; P.t = 24 + Math.random() * 22; P.sus = 0; P.look = null; P.op = null; P.out = false; this.probeT.look = null; this.probeT.setGoal(null); }
  _probe(dt) {
    const P = this.probe, raid = this.raid, W = raid.world, tent = this.probeT, k = this.k; P.blind -= dt; P.cd -= dt;
    if (P.mode === 'idle') {
      P.t -= dt; if (P.blind > 0 || P.cd > 0 || this.grab.mode !== 'idle' || (this.rz && this.rz.mode !== 'idle')) return; let ind = null;
      if (this.state === 'hunt' && this.target && this.target.indoor) ind = this.target.indoor;
      else if (this.state === 'investigate' || this.state === 'search') ind = W.isIndoor(this.lastKnown.x, this.lastKnown.z);
      else if (this.state === 'patrol' && P.t <= 0) { P.t = 26 + Math.random() * 24; let bd = 36 * k; for (const b of W.indoor) { const d = Math.hypot(b.x - this.pos.x, b.z - this.pos.z); if (d < bd) { bd = d; ind = b; } } }
      if (ind && Math.hypot(ind.x - this.pos.x, ind.z - this.pos.z) < 44 * k) this._probeStart(ind);
      return;
    }
    const ind = P.ind, tip = tent.tip;
    if (P.mode === 'deploy') {
      // The head is solid. It comes down outside a door, a window or a hole in the wall (probepath.js finds them with rays
      // against the same colliders that stop everything else), lines itself up, and threads through.
      P.age += dt; if (!ind.b || ind.b.razed || P.age > 16) { this._probeEnd(0); P.cd = 8; return; }
      if (!P.op) {
        if (tent.vias.length) { tent.setGoal(null); return; } // still drawing back out of wherever it was last
        if (!P.tries) P.tries = rankOpenings(W, ind, tent.rootW, this.state === 'hunt' && this.target && this.target.indoor === ind ? this.target.pos : null);
        P.op = P.tries.shift() || null;
        if (!P.op) { // no way in that it can reach: it hangs outside and looks in instead
          P.pe = peersOf(W, ind, tent.rootW); if (!P.pe.length) { this._probeEnd(0); P.cd = 12; return; }
          P.mode = 'sweep'; P.out = true; P.t = 7 + Math.random() * 3; P.wpT = 0; P.pi = 0; P.ph = 0; P.pt = 0; return; }
        P.ph = 0; P.pd = 1e9; P.pt = 0;
      }
      const o = P.op;
      // Before the eye goes in, an arm goes first: it comes down to the door or window and feels round the frame (you hear it on the wood, or the glass),
      // and only when it has does the stalk follow. A second and a half of warning that was not there before.
      if (P.ph === 0 && P.feltOp !== o) { P.feltOp = o; P.feelT = 1.5; P.feelW = 4.5; P.felt = false; P.feeler = this.tents.find((t) => t !== this.grab.tent && t !== this.guardArm) || null; }
      if (P.feelT > 0) { const f = P.feeler; if (!f || this.grab.mode !== 'idle' || f === this.guardArm) P.feelT = 0; else { const a = raid.time * 4.4; _a.set(o.x + o.nx * 0.5 - o.nz * Math.cos(a) * 0.8, o.y + Math.sin(a) * 0.7, o.z + o.nz * 0.5 + o.nx * Math.cos(a) * 0.8); f.speed = 14 * k; f.setGoal(_a); f.look = null;
          if (f.tip.distanceTo(_a) < 1.8) { P.feelT -= dt; if (!P.felt) { P.felt = true; raid.audio.play(o.door ? 'door_creak' : 'impact_alien', { pos: f.tip, max: 70, vol: 0.5, rate: o.door ? 1.3 : 1.7 }); if (raid.audio.scrape) raid.audio.scrape(f.tip, { vol: 0.6 }); } } if ((P.feelW -= dt) <= 0) P.feelT = 0; } // (an arm that cannot get there in four seconds gives up)
        if (P.feelT <= 0 && f) { if (this.grab.mode === 'idle' || this.grab.tent !== f) f.setGoal(null); P.feeler = null; } }
      if (P.ph === 0) P.wp.set(o.ux, Math.max(o.y, Math.min(tent.rootW.y - 1, o.y + 3.5)), o.uz); else if (P.ph === 1) P.wp.set(o.ox, o.y, o.oz); else P.wp.set(o.ix, o.y, o.iz);
      tent.speed = (P.ph === 0 ? 12 : 6.5) * k; tent.setGoal(P.wp); tent.look = null; const d = tip.distanceTo(P.wp);
      if (P.ph === 0 && P.feelT > 0 && d < 0.6) return; // the stalk hangs above the opening until the arm has done
      if (d < 0.6) { P.ph++; P.pd = 1e9; P.pt = 0;
        if (P.ph === 2) { // at the sill: this is the warning
          raid.audio.play(o.door ? 'door_creak' : 'glass_break', { pos: tip, max: 110, vol: 0.9 }); raid.fx.dust(_a.set(o.x, o.y, o.z), 0.8, 6, 0.4); raid.noise(tip, 30, 0.3, this); const lp = raid.player; if (lp.indoor === ind) { raid.gfx.addShake(0.3); raid.onProbe(this); } }
        if (P.ph === 3) { P.mode = 'sweep'; P.t = 10 + Math.random() * 5; P.wpT = 0; }
        return; }
      // no headway, something solid is in the way: draw back and try the next way in
      if (d < P.pd - 0.25) { P.pd = d; P.pt = 0; } else if ((P.pt += dt) > 1.4) { P.op = null; tent.setGoal(null); }
      return;
    }
    if (P.mode === 'sweep') {
      P.t -= dt; P.wpT -= dt; if (!ind.b || ind.b.razed) { this._probeEnd(0); return; }
      let best = null, bv = 0;
      for (const h of this._humans()) { if (h.indoor !== ind || h.dead || h.downed || h.grabbed || h.caged || h.concealed) continue; const hy = h.pos.y + (h.crouch ? 0.6 : 1.2), d = Math.hypot(h.pos.x - tip.x, hy - tip.y, h.pos.z - tip.z); if (d > 11) continue; if (d > 1.5 && !W.los(tip.x, tip.y, tip.z, h.pos.x, hy, h.pos.z)) continue;
        const sp = h.speedNow || 0; let v = h.crouch ? (sp > 0.3 ? 0.55 : (d < 1.9 ? 0.5 : 0)) : (sp > 5 ? 2.2 : sp > 0.3 ? 1.3 : 0.75); v *= 1.25 - d / 11; if (v > bv) { bv = v; best = h; } }
      if (best) { P.sus = Math.min(1.2, P.sus + bv * dt * 0.8 * (best === raid.player ? raid.perk.probeMul : 1)); P.look = best; if (P.sus > 0.35 && !P.out) { P.wp.set(best.pos.x + (tip.x - best.pos.x) * 0.5, 1.7, best.pos.z + (tip.z - best.pos.z) * 0.5); P.wpT = 0.6; tent.speed = 2.6; tent.setGoal(P.wp); } if (best === raid.player) { best.detect = Math.max(best.detect, Math.min(1, P.sus)); best.seenBy = this; } }
      else { P.sus = Math.max(0, P.sus - dt * 0.12); P.look = null; }
      tent.look = P.look ? P.look.pos : P.out ? ind : null;
      if (P.sus >= 1 && best) { this.target = best; this.lastKnown.copy(best.pos); this.suspicion = 1; this.lostT = 0; if (this.state !== 'hunt') this.setState('hunt'); if (!P.out && this.grab.mode === 'idle' && this.grab.cd <= 0) this._grabStart(best); }
      if (P.wpT <= 0) {
        if (P.out) { // outside the glass: down to one window, a long look, up and over to the next
          const pe = P.pe[P.pi % P.pe.length]; if (P.ph === 0) P.wp.set(pe.ux, Math.max(pe.y, Math.min(tent.rootW.y - 1, pe.y + 3.5)), pe.uz); else P.wp.set(pe.ox - pe.nx * 0.7, pe.y, pe.oz - pe.nz * 0.7);
          tent.speed = 7 * k; tent.setGoal(P.wp); const at = tip.distanceTo(P.wp) < 0.7 || (P.pt += 0.25) > 3; P.wpT = 0.25;
          if (at) { P.pt = 0; if (P.ph === 0) P.ph = 1; else { P.ph = 0; P.pi++; P.wpT = 3 + Math.random() * 1.5; } }
        } else { // inside: only ever to somewhere it can reach in a straight line from where it is, so walls and inner doorways are respected
          P.wpT = 1.3 + Math.random() * 1.2;
          for (let i = 0; i < 6; i++) { const lx = (Math.random() * 2 - 1) * Math.max(0.5, ind.hx - 2.3), lz = (Math.random() * 2 - 1) * Math.max(0.5, ind.hz - 2.3), x = ind.x + lx * ind.c + lz * ind.s, y = 1.3 + Math.random() * 0.9, z = ind.z - lx * ind.s + lz * ind.c;
            if (W.los(tip.x, tip.y, tip.z, x, y, z)) { P.wp.set(x, y, z); tent.speed = 4.4; tent.setGoal(P.wp); break; } }
        }
      }
      // it found nothing. Outside a building it cannot get into, or hunting someone it knows is in there, it stops looking for a while: that is when the building comes down
      if (P.t <= 0 && this.grab.mode === 'idle' && P.sus < 0.3) { const out = P.out; this._probeEnd(0); if (out) P.cd = 14; else if (this.state === 'hunt') P.cd = 9; }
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
    G.mode = 'idle'; G.who = null; G.cd = (broke ? 8 : 4) * (1 - 0.3 * this.rage); G.tent.look = null; G.tent.setGoal(null);
  }
  struggle(a) { const G = this.grab; if (G && G.mode === 'lift') G.grip -= a; }
  _grabUpdate(dt) {
    const G = this.grab, raid = this.raid, W = raid.world, tent = G.tent, tg = G.who, k = this.k; G.cd -= dt; if (G.mode === 'idle') return;
    if (!tg || tg.dead || (G.mode !== 'lift' && (tg.downed || tg.grabbed)) || this.state === 'stunned') { this._release(false); return; }
    const ty = tg.pos.y + (tg.crouch ? 0.7 : 1.1);
    if (G.mode === 'windup') { // rears back before it strikes
      G.t -= dt; _a.set(tg.pos.x - tent.rootW.x, 0, tg.pos.z - tent.rootW.z).normalize(); _b.copy(tent.rootW).addScaledVector(_a, 6 * k); _b.y = tent.rootW.y - 2 * k; tent.speed = 14; tent.setGoal(_b); tent.look = tg.pos;
      if (G.t <= 0) { G.mode = 'reach'; G.t = 3; tent.speed = 17 * k * (1 + 0.15 * this.rage); }
    } else if (G.mode === 'reach') {
      G.t -= dt; _b.set(tg.pos.x, ty, tg.pos.z); tent.setGoal(_b); const tip = tent.tip, d = tip.distanceTo(_b);
      const viaProbe = tg.indoor && this.probe.mode === 'sweep' && !this.probe.out && this.probe.ind === tg.indoor;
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
        raid.audio.play('tripod_hymn', { pos: this.pos, max: 420, vol: 0.9, rate: 0.9 }); G.mode = 'idle'; G.who = null; G.cd = 7; tent.setGoal(null); this.target = null; this.suspicion = 0.3; if (this.state === 'hunt') { this.noCall = true; this.setState('search'); this.t = 8; } }
    }
  }
  _footfall(p, roof) { // roof: the foot came down on a building, whose fall does the hurting
    const raid = this.raid; const dp = Math.hypot(p.x - raid.player.pos.x, p.z - raid.player.pos.z);
    raid.audio.play('tripod_step', { pos: p, max: 240, vol: 1, delayByDist: true }); if (this.bell && raid.dir) raid.dir.x.toll(this); if (this.arm) bossStep(this, p); raid.fx.dust(p, 2.4 * this.k, dp < 90 ? 12 : 0, 0.36);
    // the ground says how close it is: a tremor from far off, a real jolt (and the pad kicking) when a foot lands close, and indoors the ceiling sheds dust and the frame groans
    const near = Math.max(0, 1 - dp / (26 * this.k));
    if (dp < 70) raid.gfx.addShake(Math.max(0, 0.55 * (1 - dp / 70)) * this.k + near * near * 0.6);
    if (near > 0) { const pad = raid.app && raid.app.pad; if (pad) pad.rumble(0.25 + 0.6 * near, 160); }
    const lp = raid.player; if (lp.indoor && dp < 42 * this.k) { const n = dp < 20 * this.k ? 12 : 5, cp = raid.gfx.camera.position; for (let i = 0; i < n; i++) { const x = lp.pos.x + (Math.random() - 0.5) * 5, y = lp.pos.y + 2.6 + Math.random() * 0.2, z = lp.pos.z + (Math.random() - 0.5) * 5; if (Math.hypot(x - cp.x, y - cp.y, z - cp.z) < 1.6) continue; /* (grit off the ceiling of the floor you are ON; one let go against the lens is a white disc) */
      raid.fx.smoke.spawn(x, y, z, (Math.random() - 0.5) * 0.3, -0.7 - Math.random() * 0.6, (Math.random() - 0.5) * 0.3, 0.04 + Math.random() * 0.05, 1.4 + Math.random(), 0.5, 0.48, 0.45, 0.45, 0.05, 0.5, 0.9); }
      if (near > 0.35 && raid.time > (raid._creakT || 0)) { raid._creakT = raid.time + 5; raid.audio.play('metal_stress', { pos: _a.set(lp.pos.x, 3, lp.pos.z), max: 60, vol: 0.45 + 0.4 * near }); } }
    // loose things shake: crockery and glass rattle round the player in proportion, and grit jumps off the ground when it is really close
    if (near > 0.12 && raid.audio.rattle) raid.audio.rattle(lp.pos, near); if (near > 0.45 && !lp.indoor) raid.fx.dust(lp.pos, 0.7, 3, 0.45);
    // a foot that comes down outside a wall does not hurt whoever is behind the wall
    const out = !raid.world.isIndoor(p.x, p.z);
    if (!roof) for (const h of this._targets()) { if (out && h.indoor) continue; const d = Math.hypot(h.pos.x - p.x, h.pos.z - p.z); if (d < 2.4 * this.k) raid.damageHuman(h, 70, { type: 'stomp', from: this }); }
  }
  _pose(dt) {
    const k = this.k; this.hull.position.copy(this.pos);
    // lean into motion
    // ...bow to look in (peer), tip the head over while it considers someone (tiltK), and sag onto a bad leg as it comes down (limp)
    this.hull.rotation.set(this.speed * 0.012 + this.peer * 0.2 + this.tiltK * 0.06, this.yaw, Math.sin(this.raid.time * 0.7 + this.id) * 0.015 + this.tiltK * (this.id % 2 ? 0.2 : -0.2) + this.lameK * 0.07, 'YXZ');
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
      this.rig.foot(i, L.foot, this.yaw + Math.atan2(L.out.x, L.out.z));
    }
  }
  _death(dt) {
    this.deadT += dt; const t = this.deadT; const raid = this.raid;
    if (t < 4.5) {
      const f = Math.min(1, t / 3.6); const e = f * f; this.pos.y = this.standH - (this.standH - 2.6 * this.k) * e; this.pos.addScaledVector(this.fallDir, dt * 4 * (1 - f));
      this.hull.position.copy(this.pos); this.hull.rotation.set(e * 0.9, this.yaw, e * 0.45, 'YXZ'); this._legsOnly();
      this.emit.emissiveIntensity = Math.random() < 0.3 ? 3 * (1 - f) : 0; this.eyeMat.emissiveIntensity = this.emit.emissiveIntensity; this.model.iris.scale[this.model.slit] = 0.1 + 0.5 * (1 - f); if (this.feel) for (const t of this.feel) t.update(dt, raid.time);
      if (Math.random() < dt * 14) raid.fx.explosion(_a.copy(this.pos).add(_b.set((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 6)), 0.6, [0.4, 0.9, 1]);
      if (!this.landed && f >= 1) { this.landed = true; raid.gfx.addShake(1.4); raid.fx.dust(this.pos, 8, 40, 0.3); raid.fx.explosion(_a.copy(this.pos), 2.2, [0.5, 0.9, 1]); raid.audio.play('explosion', { pos: this.pos, max: 500 }); raid.world.addCol(this.pos.x, this.pos.z, 3.4 * this.k, 4.2 * this.k, this.yaw, 0, 4.5 * this.k, 0); if (!this.noCore) raid.spawnCore(this); this._crush(); }
    } else if (Math.random() < dt * 1.5) raid.fx.smoke.spawn(this.pos.x, this.pos.y + 1, this.pos.z, 0.4, 1.6, 0.2, 2, 5, 0.07, 0.07, 0.08, 0.4, 1.4, -0.05, 0.1);
  }
  _legsOnly() { const k = this.k; this.hull.updateMatrixWorld(true); for (let i = 0; i < 3; i++) { const L = this.legs[i]; const hip = _a.copy(this.hips[i]).multiplyScalar(k).applyMatrix4(_m.makeRotationFromEuler(this.hull.rotation)).add(this.pos); const ankle = _b.copy(L.foot); ankle.y = 0.9 * k; const dir = _c.subVectors(ankle, hip); let d = Math.min(dir.length(), this.U + this.L - 0.3); dir.normalize(); const cosA = THREE.MathUtils.clamp((this.U * this.U + d * d - this.L * this.L) / (2 * this.U * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA); const pole = _d.set(L.out.x, 0.6, L.out.z); pole.addScaledVector(dir, -pole.dot(dir)).normalize(); const knee = pole.multiplyScalar(this.U * sinA).addScaledVector(dir, this.U * cosA).add(hip); if (knee.y < 0.4) knee.y = 0.4; this._leg(L, hip, knee, ankle); } }
  // a leg is thigh and shin meeting at a knee (tripodmodel.js LegRig); its thigh ram is pinned to the hull a little inboard of the hip
  _leg(L, hip, knee, ankle) { _e.copy(hip).sub(this.hull.position).multiplyScalar(0.55).add(this.hull.position); _e.y -= 0.7 * this.k; L.knee.copy(knee); this.rig.lay(L.i, hip, knee, ankle, 0.66 * this.k, 0.34 * this.k, _e); if (this.armour) this.armour.lay(L.i, L.ch, 0.66 * this.k, 0.34 * this.k, this.arm[L.i] / this.armMax, 0.5 * this.k); }
  netFx() { return (this.tame ? 256 : 0) | (this.scSink > 9 ? 512 : 0) | (this.fix ? 1 : 0) | (this.guardT > 0 ? 2 : 0) | (this.feint ? 4 : 0) | (this.ans ? 8 : 0) | (this.callT > 0 ? 16 : 0) | (this.listenT > 0 ? 32 : 0) | (this.low ? 64 : 0) | (this.tents && this.probe.feelT > 0 && this.probe.feeler ? 128 : 0); } // one more snapshot field, always last (see _net)
  netBoss() { return bossNet(this); } // five more snapshot fields for a raid boss: armour on each leg, stage, seconds of open core
  // ray test for bullets: returns t or -1
  rayHit(o, d, maxT) {
    let best = -1; const test = (c, r) => { _a.subVectors(c, o); const tc = _a.dot(d); if (tc < 0) return; const d2 = _a.lengthSq() - tc * tc; if (d2 > r * r) return; const t = tc - Math.sqrt(r * r - d2); if (t > 0 && t < maxT && (best < 0 || t < best)) best = t; };
    test(this.eyeWorld, this.model.eyeR * this.k); test(this.pos, this.model.hitR * this.k); if (this.arm && this.state !== 'dead') bossRays(this, test);
    if (this.tents) { if (this.probe.mode !== 'idle') test(this.probeT.tip, 0.95 * this.k); if (this.grab.mode !== 'idle') test(this.grab.tent.tip, 0.9 * this.k); if (this.caught > 0 || this.vip || this.inCage.length) for (const c of this.model.cages) { _b.copy(c.center).applyMatrix4(this.hull.matrixWorld); test(_b, 1.5 * this.k); } }
    return best;
  }
  dispose() { this.detail.dispose(); if (this.arm) bossDispose(this); this.raid.gfx.scene.remove(this.group); this.raid.audio.stopLoop('beam' + this.id); this.raid.audio.stopLoop('servo' + this.id); freeFx(this.cone); freeFx(this.beam); this.emit.dispose(); this.eyeMat.dispose(); if (this.tintMats) for (const m of this.tintMats) m.dispose(); this.rig.dispose(); if (this.feel) for (const t of this.feel) t.dispose(); if (this.tents) { for (const t of this.tents) t.dispose(); this.probeT.dispose(); } }
}

// ---------------------------------------------------------------- Lantern drone
export class Drone {
  constructor(raid, x, z, id) {
    this.raid = raid; this.id = id; this.pos = new THREE.Vector3(x, 7, z); this.hp = 55; this.dead = false; this.state = 'patrol'; this.suspicion = 0; this.t = 0; this.yaw = 0; this.dest = null; this.alertT = 0;
    this.group = new THREE.Group(); raid.gfx.scene.add(this.group); this.emit = Mats.emit_cyan.clone();
    const g = Assets.models['scene:actors/drone'];
    if (g) { const m = g.scene.clone(true); m.traverse((o) => { if (o.isMesh) { if (o.userData.matName === 'emit_cyan') o.material = this.emit; o.castShadow = true; } }); this.group.add(m); }
    else { const b = new THREE.Mesh(addWhite(new THREE.SphereGeometry(0.5, 14, 10)), Mats.alien_hull); const e = new THREE.Mesh(addWhite(new THREE.SphereGeometry(0.22, 10, 8)), this.emit); e.position.z = 0.42; this.group.add(b, e); this.own = [b.geometry, e.geometry]; }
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
  dispose() { this.raid.gfx.scene.remove(this.group); this.raid.audio.stopLoop('drone' + this.id); this.emit.dispose(); freeFx(this.cone); if (this.own) for (const g of this.own) g.dispose(); }
}

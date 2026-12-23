import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { Assets, Mats } from '../core/assets.js';
import { WEAPONS } from './data.js';
import { dressAs } from './civilian.js';

const tintCache = {};
function tinted(base, rgb) {
  const key = base + rgb.join(','); if (tintCache[key]) return tintCache[key];
  const m = Mats[base].clone(); m.color.setRGB(rgb[0] * 0.55, rgb[1] * 0.55, rgb[2] * 0.55); return (tintCache[key] = m);
}
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const LOCO = /walk|run|sprint/;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3(), _E = new THREE.Vector3();
const _S = new THREE.Vector3(), _S2 = new THREE.Vector3(), _C = new THREE.Vector3(), _T = new THREE.Vector3(), _gp = new THREE.Vector3(), _kp = new THREE.Vector3(), _sc = new THREE.Vector3();
const _qF = new THREE.Quaternion(), _qy = new THREE.Quaternion(),_qp = new THREE.Quaternion(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qs = new THREE.Quaternion(), _ql = new THREE.Quaternion();
const _qg = new THREE.Quaternion(), _qh = new THREE.Quaternion(), _qk = new THREE.Quaternion(), _eg = new THREE.Euler(0, 0, 0, 'YXZ'), _bx = new THREE.Box3();
const UP = new THREE.Vector3(0, 1, 0), XA = new THREE.Vector3(1, 0, 0);
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, ease = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Ground covered by one full cycle of each locomotion clip (speed of the planted foot x clip length, measured from the
// clips). The cycle is advanced by distance travelled over this, so the planted foot stays where it was put down.
const STRIDE = { walk: 1.47, run: 5.4, sprint: 5.9, crouch_walk: 1.44 };
const strideOf = (k) => STRIDE[k.replace('rifle_', '')] || 0;

// How a weapon is carried. Positions are [right, up, forward] in metres from the point midway between the shoulders,
// rotations are [muzzle up, muzzle left, roll] in radians. Long guns place the butt of the stock (so every length of
// weapon sits in the shoulder), pistols place the grip. `sup` is the support hand's wrist in the weapon's own space
// (x left, y up, z along the barrel) and `supR` its rotation there; for long guns z is measured from the fore-end.
const POSE = {
  long: { butt: 1, kick: 0.05,
    ready: { p: [0.15, -0.1, 0.05], r: [-0.6, 0.3, 0.15] }, aim: { p: [0.13, -0.05, 0.07], r: [0, 0, 0] }, sprint: { p: [0.22, -0.44, 0.08], r: [0.5, 1.0, 0.3] },
    sup: [0.02, -0.03, -0.08], supR: [0, -0.3, -1.2], mag: [0.02, -0.14, 0.1], blade: -0.3 },
  pistol: { butt: 0, kick: 0.16, oneHandSprint: 1,
    ready: { p: [0.04, -0.12, 0.26], r: [-0.55, 0.1, 0] }, aim: { p: [0.02, 0.13, 0.45], r: [0, 0, 0] }, sprint: { p: [0.26, -0.52, 0.1], r: [-1.1, 0, 0] },
    sup: [0.04, 0.01, -0.06], supR: [0.7, 0, 0], mag: [0.03, -0.12, -0.04], blade: 0 },
  // knife thrust: [drawn back, fully extended] for the knife hand, and where the off hand reaches
  stab: { back: [0.22, -0.3, 0], out: [0.06, -0.12, 0.5], r0: [0.2, 0.25, 1], r1: [0.1, 0, 1], reach: [-0.1, -0.04, 0.52] },
};
const GDIM = {}; // per weapon id: { back: grip to butt, sup: grip to fore-end }
let KNIFE = null;

// Two-bone IK for one arm. A = { u, f, h, l1, l2, d1, d2 }, qP = world rotation of the upper arm's parent, S = shoulder,
// T = wrist target, qH = world rotation wanted for the hand, pole = which way the elbow goes, w / wh = blend weights.
// The arm is swung from wherever the animation left it, so with w < 1 it eases between the clip and the target.
// On return T and qH hold where the hand really ended up.
function solveArm(A, qP, S, T, qH, pole, w, wh, ws) {
  const l1 = A.l1 * ws, l2 = A.l2 * ws; _d.subVectors(T, S); let d = _d.length(); const dm = (l1 + l2) * 0.998, dn = Math.abs(l1 - l2) + 0.02;
  if (d < 1e-4) { _d.set(0, -1, 0); d = 1; } _d.multiplyScalar(1 / d); d = d > dm ? dm : d < dn ? dn : d;
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  _b.copy(pole).addScaledVector(_d, -pole.dot(_d)); if (_b.lengthSq() < 1e-6) _b.set(0, -1, 0); _b.normalize();
  _E.copy(S).addScaledVector(_d, a).addScaledVector(_b, hh); _c.copy(S).addScaledVector(_d, d); // elbow, reachable wrist
  // upper arm
  _qa.copy(qP).multiply(A.u.quaternion); _a.copy(A.d1).applyQuaternion(_qa); _b.subVectors(_E, S).normalize(); _qs.setFromUnitVectors(_a, _b); _qa.premultiply(_qs);
  _ql.copy(qP).invert().multiply(_qa); if (w >= 0.999) A.u.quaternion.copy(_ql); else { A.u.quaternion.slerp(_ql, w); _qa.copy(qP).multiply(A.u.quaternion); }
  _E.copy(A.d1).applyQuaternion(_qa).multiplyScalar(l1).add(S);
  // forearm
  _qb.copy(_qa).multiply(A.f.quaternion); _a.copy(A.d2).applyQuaternion(_qb); _b.subVectors(_c, _E).normalize(); _qs.setFromUnitVectors(_a, _b); _qb.premultiply(_qs);
  _ql.copy(_qa).invert().multiply(_qb); if (w >= 0.999) A.f.quaternion.copy(_ql); else { A.f.quaternion.slerp(_ql, w); _qb.copy(_qa).multiply(A.f.quaternion); }
  T.copy(A.d2).applyQuaternion(_qb).multiplyScalar(l2).add(_E);
  // hand
  if (wh > 0.002) { _ql.copy(_qb).invert().multiply(qH); if (wh >= 0.999) A.h.quaternion.copy(_ql); else A.h.quaternion.slerp(_ql, wh); }
  qH.copy(_qb).multiply(A.h.quaternion);
}

export class Human {
  constructor(scene, o = {}) {
    this.scene = scene; this.root = new THREE.Group(); scene.add(this.root);
    this.pos = this.root.position; this.yaw = 0; this.pitch = 0; this.speed = 0; this.crouch = false; this.sprint = false; this.aiming = false; this.dead = false;
    this.size = 1; this.height = 1.78; this.radius = 0.38; this.weaponId = null; this.anim = null; this.actions = {}; this.fireKick = 0; this.hitFlinch = 0; this.flinchS = 0; this.aimS = 0;
    const g = Assets.models['scene:actors/survivor']; const man = this.man = Assets.manifest.actors.survivor || {};
    if (g) {
      const model = this.model = SkeletonUtils.clone(g.scene); this.root.add(model);
      model.traverse((ob) => { if (ob.isMesh) { ob.castShadow = true; ob.frustumCulled = false; if (o.tint && ob.userData.matName === 'char_cloth_a') ob.material = tinted('char_cloth_a', o.tint); if (o.tint && ob.userData.matName === 'char_cloth_b') ob.material = tinted('char_cloth_b', [o.tint[2] * 0.7 + 0.2, o.tint[1] * 0.6 + 0.2, o.tint[0] * 0.6 + 0.2]); } });
      if (o.outfit) { this.outfit = dressAs(model, o.outfit); if (this.outfit) this.size = this.outfit.size; } // (civilian.js: another body on the same bones)
      this.mixer = new THREE.AnimationMixer(model);
      const clips = man.clips || {}; const byName = {}; for (const c of g.animations) byName[c.name] = c;
      for (const k in clips) { const c = byName[clips[k]] || byName[k]; if (c) { const a = this.mixer.clipAction(c); this.actions[k] = a; if (k === 'death' || k === 'roll' || k === 'hit' || k === 'fire' || k === 'interact') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } } }
      if (!Object.keys(this.actions).length) for (const c of g.animations) this.actions[c.name.toLowerCase()] = this.mixer.clipAction(c);
      const b = man.bones || {}; const find = (n) => (n ? model.getObjectByName(n) || model.getObjectByName(n.replace(/[.:\s]/g, '')) : null);
      this.bones = { rHand: find(b.rightHand), lHand: find(b.leftHand), head: find(b.head), chest: find(b.chest), hips: find(b.hips) };
      // arm chains for the weapon IK, and the lower spine for turning the legs under the body
      const arm = (s, hand) => { const u = find('DEF-upper_arm.' + s), f = find('DEF-forearm.' + s); return u && f && hand && f.parent === u && hand.parent === f && u.parent ? { u, f, h: hand, l1: f.position.length(), l2: hand.position.length(), d1: f.position.clone().normalize(), d2: hand.position.clone().normalize() } : null; };
      this.armR = arm('R', this.bones.rHand); this.armL = arm('L', this.bones.lHand);
      const hp = this.bones.hips, s1 = find('DEF-spine.001'), s2 = find(b.spine || 'DEF-spine.002');
      if (hp && s1 && s2 && s1.parent === hp && s2.parent === s1 && hp.parent) { this.spine = [s1, s2]; this.hipPre = new THREE.Quaternion(); for (let ob = hp.parent.parent; ob && ob !== this.root; ob = ob.parent) this.hipPre.premultiply(ob.quaternion); }
      this.root.updateMatrixWorld(true); this.ws = hp ? hp.getWorldScale(_sc).x : 1;
      // Bones posed by code after the mixer. The mixer only writes a bone when its animated value changes, so each one
      // keeps the last animated value (c) and what was left on it (o): an untouched bone is put back before it is posed again.
      this.posed = []; const A = [this.armR, this.armL]; for (const bn of [hp, s1, s2, this.bones.chest, A[0] && A[0].u, A[0] && A[0].f, A[0] && A[0].h, A[1] && A[1].u, A[1] && A[1].f, A[1] && A[1].h]) if (bn && !this.posed.some((x) => x.b === bn)) this.posed.push({ b: bn, c: bn.quaternion.clone(), o: bn.quaternion.clone() });
      if (this.outfit) { this.calm = 1; this.easeB = []; for (const s of ['L', 'R']) { const c = ['DEF-upper_arm.', 'DEF-forearm.', 'DEF-thigh.', 'DEF-shin.', 'DEF-foot.'].map((n) => find(n + s)); if (c.some((x) => !x)) continue; const g1 = s === 'L' ? 1 : -1; this.easeB.push([c[0], c[1].position.clone().normalize(), new THREE.Vector3(0.13 * g1, -1, 0.02).normalize(), 0.8], [c[1], this.bones[s === 'L' ? 'lHand' : 'rHand'].position.clone().normalize(), new THREE.Vector3(0.02 * g1, -1, 0.2).normalize(), 0.75], [c[2], c[3].position.clone().normalize(), new THREE.Vector3(0.05 * g1, -1, 0.03).normalize(), 0.7], [c[3], c[4].position.clone().normalize(), new THREE.Vector3(0.02 * g1, -1, -0.05).normalize(), 0.7], [c[4], null, null, 0]); for (const bn of c) if (!this.posed.some((x) => x.b === bn)) this.posed.push({ b: bn, c: bn.quaternion.clone(), o: bn.quaternion.clone() }); } }
    } else {
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.0, 4, 10), o.tint ? tinted('char_cloth_a', o.tint) : Mats.char_cloth_a); body.position.y = 0.85; body.castShadow = true;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), Mats.char_gear); head.position.y = 1.62; head.castShadow = true;
      for (const m of [body, head]) m.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(m.geometry.attributes.position.count * 3).fill(1), 3));
      this.fallback = new THREE.Group(); this.fallback.add(body, head); this.root.add(this.fallback); this.bones = {};
      this.gunMount = new THREE.Group(); this.gunMount.position.set(0.25, 1.25, 0.25); this.fallback.add(this.gunMount);
    }
    this.muzzle = new THREE.Object3D();
    this.tw = {}; this.sprW = 0; this.phase = 0; this.accS = 0; this._sp = 0; this.twist = 0; this.leanF = 0; this.leanB = 0; this._yaw = 0; // locomotion
    this.armW = 0; this.aimW = 0; this.rlW = 0; this.rlT = 0; this.reloading = false; this.stabT = -1; this.stabDur = 0.5; this.stabS = 0; this.gback = 0.3; this.gsup = 0.28; // weapon handling
    const at = man.weaponAttach; this.atP = new THREE.Vector3(); this.atQ = new THREE.Quaternion(); if (at) { this.atP.fromArray(at.position); this.atQ.fromArray(at.quaternion).normalize(); } this.atQi = this.atQ.clone().invert();
    this.gp = new THREE.Vector3(); this.gq = new THREE.Quaternion(); this.sup = new THREE.Vector3(); this.supQ = new THREE.Quaternion(); this.poseOk = false;
    if (o.weapon) this.setWeapon(o.weapon);
  }
  has(a) { return !!this.actions[a]; }
  // Blending is done by hand: every clip has a weight that moves toward 1 (current) or 0 (others) and the set is
  // normalised each frame. Rapid changes can then never stack fades, leave a clip half-weighted or pop a limb.
  // Locomotion clips (walk / run / sprint / crouch walk) are not played by the clock: they all read one shared cycle
  // position, `phase`, which update() advances by distance travelled. So any mix of them stays in step.
  _start(name) {
    const a = this.actions[name], W = this.w || (this.w = {}); if (!a) return false; const once = a.loop === THREE.LoopOnce;
    if (!(W[name] > 0.001) || once) { a.reset(); W[name] = W[name] || 0; }
    const loco = !once && LOCO.test(name); if (loco) a.time = this.phase * a.getClip().duration;
    a.enabled = true; a.setEffectiveTimeScale(loco ? 1e-6 : 1); a.setEffectiveWeight(W[name] || 0); a.play(); return true;
  }
  // Play one clip on its own (everything else fades out). ts only applies to clips that are not locomotion cycles.
  play(name, fade = 0.2, ts = 1) {
    if (!this.mixer) return; const a = this.actions[name]; if (!a) return;
    const T = this.tw; for (const k in T) delete T[k]; T[name] = 1; this.fade = Math.max(0.05, fade);
    if (this.anim !== name) { this._start(name); this.anim = name; }
    if (!(LOCO.test(name) && a.loop !== THREE.LoopOnce)) a.setEffectiveTimeScale(ts);
  }
  _blend(dt) {
    const W = this.w, T = this.tw; if (!W) return; const step = dt / (this.fade || 0.2); let sum = 0;
    for (const k in W) { const t = T[k] || 0; W[k] = t > W[k] ? Math.min(t, W[k] + step) : Math.max(t, W[k] - step); sum += W[k]; }
    for (const k in W) { const a = this.actions[k]; if (W[k] <= 0 && !(T[k] > 0)) { if (a.isRunning() || a.paused) a.stop(); delete W[k]; continue; } a.setEffectiveWeight(sum > 0 ? W[k] / sum : (k === this.anim ? 1 : 0)); }
    this.sprW = sum > 0 ? (W.sprint || 0) / sum : 0;
    // two gaits mixed put the planted foot a little lower than either does alone: lift the body by about that much
    let n = 0, sq = 0; if (sum > 0) for (const k in W) if (strideOf(k)) { const x = W[k] / sum; n += x; sq += x * x; } this.lift = 0.06 * Math.max(0, n * n - sq);
  }
  // Pick the clips for the current movement and how much of each, then move the shared cycle on.
  _locomotion(dt) {
    const armed = !!this.weaponId, sp = this.speed, cur = this.anim || '', T = this.tw, has = (k) => !!this.actions[k]; for (const k in T) delete T[k];
    const pist = armed && WEAPONS[this.weaponId] && WEAPONS[this.weaponId].hold === 'pistol';
    const acc = dt > 0 ? clamp((sp - this._sp) / dt, -60, 60) : 0; this._sp = sp; this.accS += (acc - this.accS) * Math.min(1, dt * 10);
    // coming to a halt: stop stepping while there is still a little speed left, rather than running the cycle in slow motion
    const was = LOCO.test(cur), go = was ? sp > (this.accS < -3 ? 1.0 : 0.15) : (sp > 0.3 && this.accS > -1.5);
    let a = null;
    if (this.downed) a = has('sit') ? 'sit' : 'crouch_idle';
    else if (this.crouch) { if (go && has('crouch_walk')) a = armed && has('rifle_crouch_walk') ? 'rifle_crouch_walk' : 'crouch_walk'; else a = armed && has('rifle_crouch_idle') ? 'rifle_crouch_idle' : (has('crouch_idle') ? 'crouch_idle' : 'idle'); }
    else if (go) {
      // one blend from walk through jog to sprint, by speed: a brisk walk is part jog, so neither clip is played far off its own pace
      const wk = armed && has('rifle_walk') ? 'rifle_walk' : 'walk', rn = armed && has('rifle_run') ? 'rifle_run' : 'run';
      // (the jog share is the one at which both clips, kept in step, cover exactly this speed at their own tempo; the
      // sprint clip is far faster than anyone here runs, so it keeps a little jog in it and is slowed the rest of the way.
      // A sliver of a second clip costs a whole clip's evaluation, so under 6% it is dropped.)
      const wr = has(rn) ? clamp((-3.42 + Math.sqrt(11.7 + 5.04 * Math.max(0, sp - 1.1))) / 2.52, 0, 1) : 0, ws = has('sprint') ? (this.sprint ? clamp((sp - 4) / 2, 0.5, 0.8) : 0.8 * ease((sp - 5.3) / 0.8)) : 0;
      const tk = wr > 0.94 ? 0 : (1 - wr) * (1 - ws), tr = wr < 0.06 ? 0 : wr * (1 - ws); if (tk > 0.001) T[wk] = tk; if (tr > 0.001) T[rn] = tr; if (ws > 0.001) T.sprint = ws;
      let best = 0; for (const k in T) if (T[k] > best) { best = T[k]; a = k; } if (T[cur] > best - 0.32) a = cur; // the name reported is the main clip, held until another clearly leads
    } else a = pist && has('pistol_idle') ? 'pistol_idle' : (armed && has('rifle_idle') ? 'rifle_idle' : 'idle');
    if (!T[a]) T[a] = 1;
    // arm style changes a lot into and out of a sprint or a crouch: give those blends longer
    this.fade = a === 'sprint' || cur === 'sprint' || /crouch|sit/.test(a) !== /crouch|sit/.test(cur) ? 0.34 : 0.24;
    const W = this.w || (this.w = {}); let S = 0, n = 0, c = 0; for (const k in W) { const s = strideOf(k); if (s) { S += W[k] * s; n += W[k]; c += W[k] / this.actions[k].getClip().duration; } }
    if (n < 0.001 && LOCO.test(a)) this.phase = 0; // setting off from rest
    for (const k in T) if (!(W[k] > 0.001)) this._start(k);
    this.anim = a;
    // cycles per second = speed / ground covered per cycle, held within sight of the clips' own tempo (c / n) so a crawl
    // is not played in slow motion nor a fast crouch-walk as a blur; no lower limit while fading out to a stop
    if (n > 0.001) { const f = clamp(sp * n / (S * this.size),LOCO.test(a) ? lerp(0.6, 0.85, this.sprW) * c / n : 0, 2 * c / n); this.phase = ((this.phase + (this.reverse ? -f : f) * dt) % 1 + 1) % 1; }
    for (const k in W) if (strideOf(k)) { const ac = this.actions[k]; ac.time = this.phase * ac.getClip().duration; }
  }
  setWeapon(id) {
    if (this.weaponId === id) return; this.weaponId = id;
    if (this.gun) { this.gun.parent.remove(this.gun); this.gun = null; }
    if (!id) return; const w = WEAPONS[id]; const g = Assets.models['scene:actors/' + w.model];
    const holder = new THREE.Group();
    if (g) { const m = g.scene.clone(true); holder.add(m); const mz = m.getObjectByName('Muzzle'); if (mz) mz.add(this.muzzle); else { this.muzzle.position.set(0, 0.05, 0.6); holder.add(this.muzzle); } }
    else { const bx = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, w.hold === 'pistol' ? 0.2 : 0.75), Mats.gun_metal); bx.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(72).fill(1), 3)); bx.position.z = w.hold === 'pistol' ? 0.08 : 0.25; holder.add(bx); this.muzzle.position.set(0, 0.03, w.hold === 'pistol' ? 0.2 : 0.65); holder.add(this.muzzle); }
    // how far back the stock reaches and where the fore-end is, so each long gun is shouldered and held at its own length
    let gd = GDIM[id]; if (!gd) { holder.updateMatrixWorld(true); _bx.setFromObject(holder); gd = GDIM[id] = _bx.isEmpty() ? { back: 0.3, sup: 0.28 } : { back: clamp(-_bx.min.z, 0.05, 0.5), sup: clamp(_bx.max.z * 0.48, 0.16, 0.3) }; }
    this.gback = gd.back; this.gsup = gd.sup;
    const at = this.man.weaponAttach;
    if (this.bones.rHand) { this.bones.rHand.add(holder); if (at) { holder.position.fromArray(at.position); holder.quaternion.fromArray(at.quaternion); if (at.scale) holder.scale.setScalar(at.scale); } }
    else if (this.gunMount) this.gunMount.add(holder); else this.root.add(holder);
    this.gun = holder;
  }
  kick() { this.fireKick = 1; if (this.has('fire') && false) this.play('fire', 0.05); }
  flinch() { this.hitFlinch = 1; }
  die() { if (this.dead) return; this.dead = true; if (this.has('death')) this.play('death', 0.12); else if (this.fallback) this.fallback.rotation.x = -Math.PI / 2, this.fallback.position.y = 0.3; }
  revive() { if (!this.dead) return; this.dead = false; this.downed = false; this.anim = ''; if (this.fallback) { this.fallback.rotation.x = 0; this.fallback.position.y = 0; } }
  update(dt) {
    this.root.rotation.y = this.yaw;
    if (this.mixer) {
      if (!this.dead) this._locomotion(dt);
      this._blend(dt); this.mixer.update(dt);
      const PB = this.posed; for (let i = 0; i < PB.length; i++) { const x = PB[i], q = x.b.quaternion, o = x.o; if (q.x === o.x && q.y === o.y && q.z === o.z && q.w === o.w) q.copy(x.c); else x.c.copy(q); }
      this._body(dt);
      // procedural aim / recoil / flinch on the chest
      const ch = this.bones.chest;
      if (ch && !this.dead) {
        this.fireKick = Math.max(0, this.fireKick - dt * 9); this.hitFlinch = Math.max(0, this.hitFlinch - dt * 4);
        // eased, so a hit or lowering the weapon bends the spine over a few frames instead of snapping it
        this.flinchS += (this.hitFlinch - this.flinchS) * Math.min(1, dt * 16); this.aimS += ((this.aiming || this.alert ? 0.75 : 0.25) - this.aimS) * Math.min(1, dt * 8);
        const long = this.weaponId && WEAPONS[this.weaponId] && WEAPONS[this.weaponId].hold !== 'pistol' ? 1 : 0;
        const p = -this.pitch * this.aimS - this.fireKick * 0.07 + this.flinchS * 0.25 + this.stabS * 0.22;
        // a long gun is shot from a bladed stance: support shoulder forward
        _e.set(p, this.flinchS * 0.2 + POSE.long.blade * this.aimW * long * this.armW - this.stabS * 0.35, 0); _q.setFromEuler(_e); ch.quaternion.multiply(_q);
      }
      this._arms(dt); if (this.easeB) this._ease(dt);
      for (let i = 0; i < PB.length; i++) PB[i].o.copy(PB[i].b.quaternion);
    } else if (this.fallback && !this.dead) { this.fallback.scale.y = this.crouch ? 0.68 : 1; this.gunMount.rotation.x = -this.pitch; }
  }
  // The rig's one standing clip is a fighter's: feet wide, arms ready. Somebody in ordinary clothes with nothing in their
  // hands stands with their arms down and their feet under them: each limb is swung most of the way to hanging straight,
  // the shoes keep the angle they had, and the body comes up by what the straighter legs add.
  _ease(dt) {
    const want = !this.weaponId && !this.dead && !this.downed && !this.crouch && !this.aiming && this.speed < 0.25 ? 1 : 0; this.calm += (want - this.calm) * Math.min(1, dt * 6); const k = this.calm, hw = this.hold && !this.weaponId && !this.dead && !this.downed && !this.aiming ? 1 : 0, hs = this.holdS = (this.holdS || 0) + (hw - (this.holdS || 0)) * Math.min(1, dt * 7); if (k < 0.01 && hs < 0.01) return; let y0 = 9, y1 = 9; // (hold: both arms round something carried in front, walking or not)
    for (let i = 0; i < this.easeB.length; i += 5) { let leg = 0, was = 0;
      for (let j = 0; j < 5; j++) { const [b, d, to, w] = this.easeB[i + j], sd = i ? -1 : 1; if (j === 2) { if (k < 0.01) break; this._rel(this.easeB[i + 4][0], _qF); was = leg = 0; for (let n = 2; n < 4; n++) { this._rel(this.easeB[i + n][0], _qs); was += _E.copy(this.easeB[i + n][1]).applyQuaternion(_qs).y * this.easeB[i + n + 1][0].position.length(); } }
        this._rel(b.parent, _qp); if (!d) { b.quaternion.copy(_qp).invert().multiply(_qF); continue; }
        _qs.copy(_qp).multiply(b.quaternion); _E.copy(d).applyQuaternion(_qs); if (j < 2 && hs > 0.01) { _n.set(j ? -0.42 * sd : 0.16 * sd, j ? 0.12 : -0.86, j ? 0.88 : 0.42).normalize().lerp(to, 1 - hs).normalize(); _qa.setFromUnitVectors(_E, _n); } else _qa.setFromUnitVectors(_E, to); _qb.identity().slerp(_qa, j < 2 ? Math.max(w * k, 0.92 * hs) : w * k); if (j > 1) leg += _E.applyQuaternion(_qb).y * this.easeB[i + j + 1][0].position.length(); _qa.copy(_qp).invert().multiply(_qb).multiply(_qp); b.quaternion.premultiply(_qa); }
      y0 = Math.min(y0, was); y1 = Math.min(y1, leg); }
    if (k >= 0.01) this.model.position.y += (y0 - y1) * this.ws;
  }
  _rel(b, q) { q.copy(b.quaternion); for (let o = b.parent; o && o !== this.model; o = o.parent) q.premultiply(o.quaternion); return q; } // a bone's turn in the model's own space
  // Legs follow the direction of travel (strafing and backing up while the chest keeps facing the aim), and the whole
  // body leans into acceleration, a sprint and a turn.
  _body(dt) {
    const px = this.pos.x, pz = this.pos.z, live = !this.dead && !this.downed; let tw = 0;
    if (dt > 0 && this._px !== undefined && live && (this.aiming || this.alert) && this.speed > 0.3) {
      const vx = (px - this._px) / dt, vz = (pz - this._pz) / dt, vm = Math.hypot(vx, vz);
      if (vm > 0.4 && vm < 14) tw = clamp(wrapPi(Math.atan2(vx, vz) - this.yaw + (this.reverse ? Math.PI : 0)), -1.05, 1.05);
    }
    this._px = px; this._pz = pz; this.twist += (tw - this.twist) * Math.min(1, dt * 9);
    const yr = dt > 0 ? wrapPi(this.yaw - this._yaw) / dt : 0; this._yaw = this.yaw; const spr = this.sprW;
    const lf = live ? clamp(this.accS * 0.012, -0.06, 0.11) + spr * 0.03 : 0, lb = live && !this.aiming ? clamp(-yr * this.speed * 0.006, -0.12, 0.12) : 0;
    this.leanF += (lf - this.leanF) * Math.min(1, dt * 6); this.leanB += (lb - this.leanB) * Math.min(1, dt * 6); this.model.rotation.set(this.leanF, 0, this.leanB); this.model.position.y = this.dead ? 0 : this.lift || 0;
    const hp = this.bones.hips, sp = this.spine; if (!sp || Math.abs(this.twist) < 0.004) return;
    // turn the hips about the vertical, then give the same turn back over the two lower spine joints
    _qp.copy(this.hipPre).multiply(hp.parent.quaternion); _qs.setFromAxisAngle(UP, this.twist);
    _qa.copy(_qp).invert().multiply(_qs).multiply(_qp); hp.quaternion.premultiply(_qa); _qs.setFromAxisAngle(UP, -this.twist * 0.5);
    for (let i = 0; i < 2; i++) { _qp.multiply(i ? sp[0].quaternion : hp.quaternion); _qa.copy(_qp).invert().multiply(_qs).multiply(_qp); sp[i].quaternion.premultiply(_qa); }
  }
  // Hands on the weapon. The clip only supplies a starting arm pose: both arms are then placed by IK so the weapon sits
  // where its kind is carried (pistol close to the chest or pushed out in both hands, long gun in the shoulder).
  _arms(dt) {
    const R = this.armR, L = this.armL; if (!R || !L) return;
    const def = this.weaponId ? WEAPONS[this.weaponId] : null; if (def) this.poseP = def.hold === 'pistol' ? POSE.pistol : POSE.long; const P = this.poseP;
    const live = !this.dead && !this.downed;
    this.armW += ((def && live ? 1 : 0) - this.armW) * Math.min(1, dt * 10); this.aimW += ((this.aiming || this.alert ? 1 : 0) - this.aimW) * Math.min(1, dt * 9);
    this.rlW += ((this.reloading && live ? 1 : 0) - this.rlW) * Math.min(1, dt * 7); if (this.rlW > 0.01) this.rlT += dt; else this.rlT = 0;
    let sb = 0, su = 0;
    if (this.stabT >= 0) { this.stabT += dt; su = this.stabT / this.stabDur; if (su >= 1 || this.dead) this.stabT = -1; else sb = ease(su / 0.18) * ease((1 - su) / 0.3); }
    this.stabS = sb; if (this.knife) this.knife.visible = sb > 0.12; if (this.gun) this.gun.visible = !(sb > 0.12);
    if (!P || this.armW < 0.003) { this.armW = P ? this.armW : 0; this.poseOk = false; if (sb <= 0) return; }
    const armed = !!P && this.armW >= 0.003, ws = this.ws, spr = this.sprW;
    R.u.updateWorldMatrix(true, false); L.u.parent.updateWorldMatrix(false, false); L.u.updateWorldMatrix(false, false);
    _S.setFromMatrixPosition(R.u.matrixWorld); _S2.setFromMatrixPosition(L.u.matrixWorld); _C.addVectors(_S, _S2).multiplyScalar(0.5); _qy.setFromAxisAngle(UP, this.yaw);
    let wR = this.armW, wL = this.armW, wLh = this.armW;
    if (armed) {
      const a = this.aimW * (1 - spr), rl = this.rlW, A = P.ready, B = P.aim, D = P.sprint, mix = (i, f) => lerp(lerp(A[f][i], B[f][i], a), D[f][i], spr);
      const pk = this.pitch * (0.25 + 0.75 * a) * (1 - spr), bob = rl * Math.sin(this.rlT * 7);
      _gp.set(-mix(0, 'p'), mix(1, 'p') + 0.04 * rl, mix(2, 'p') - 0.03 * rl - this.fireKick * 0.025).applyAxisAngle(XA, -pk);
      _qg.setFromEuler(_eg.set(-(mix(0, 'r') + pk + 0.3 * rl * (1 - a * 0.6) + this.fireKick * P.kick), mix(1, 'r'), mix(2, 'r') + 0.45 * rl));
      if (P.butt) { _a.set(0, 0, this.gback).applyQuaternion(_qg); _gp.add(_a); } // from the butt in the shoulder to the grip
      // support hand: on the fore-end or wrapped round the grip; during a reload, down to the pouch and back up to the magazine well
      _a.set(P.sup[0], P.sup[1], P.sup[2] + (P.butt ? this.gsup : 0)); if (rl > 0.01) { _b.set(P.mag[0], P.mag[1] - 0.1 + 0.1 * bob, P.mag[2]); _a.lerp(_b, rl); }
      _qk.setFromEuler(_eg.set(P.supR[0], P.supR[1], P.supR[2])).multiply(this.atQ);
      // eased, so changing weapon or stance moves the hands across rather than snapping them
      const k = this.poseOk ? Math.min(1, dt * 16) : 1; this.gp.lerp(_gp, k); this.gq.slerp(_qg, k); this.sup.lerp(_a, k); this.supQ.slerp(_qk, k); this.poseOk = true;
      _gp.copy(this.gp); _qg.copy(this.gq);
      if (P.oneHandSprint) { wR *= 1 - 0.3 * spr; wL *= 1 - spr; wLh = wL; } // a pistol is carried in one hand at a run
    }
    if (sb > 0) { // knife thrust: drawn back to the ribs, driven out, held, recovered
      const K = POSE.stab, th = ease((su - 0.26) / 0.18) - ease((su - 0.7) / 0.3);
      _kp.set(-lerp(K.back[0], K.out[0], th), lerp(K.back[1], K.out[1], th), lerp(K.back[2], K.out[2], th));
      _qk.setFromEuler(_eg.set(lerp(K.r0[0], K.r1[0], th), lerp(K.r0[1], K.r1[1], th), lerp(K.r0[2], K.r1[2], th)));
      if (armed) { _gp.lerp(_kp, sb); _qg.slerp(_qk, sb); } else { _gp.copy(_kp); _qg.copy(_qk); }
      wR = Math.max(wR, sb);
    }
    _qg.premultiply(_qy); _gp.applyQuaternion(_qy).add(_C);
    // right hand: the weapon hangs off it, so put the hand where that puts the weapon
    _qh.copy(_qg).multiply(this.atQi); _T.copy(this.atP).multiplyScalar(ws).applyQuaternion(_qh); _T.subVectors(_gp, _T);
    _n.set(-0.55, -0.8, -0.2).applyQuaternion(_qy); R.u.parent.matrixWorld.decompose(_a, _qp, _sc);
    solveArm(R, _qp, _S, _T, _qh, _n, wR, wR, ws);
    // left hand goes to the weapon as it really ended up
    _qg.copy(_qh).multiply(this.atQ); _gp.copy(this.atP).multiplyScalar(ws).applyQuaternion(_qh).add(_T);
    if (armed) { _T.copy(this.sup).applyQuaternion(_qg).add(_gp); _qh.copy(_qg).multiply(this.supQ); } else { wL = 0; wLh = 0; }
    if (sb > 0) { const K = POSE.stab; _kp.set(-K.reach[0], K.reach[1], K.reach[2]).applyQuaternion(_qy).add(_C); if (armed) _T.lerp(_kp, sb); else _T.copy(_kp); wLh *= 1 - sb; wL = Math.max(wL, sb * 0.9); }
    if (wL > 0.003) { _n.set(0.5, -0.85, -0.1).applyQuaternion(_qy); L.u.parent.matrixWorld.decompose(_a, _qp, _sc); solveArm(L, _qp, _S2, _T, _qh, _n, wL, wLh, ws); }
  }
  // Knife thrust: a quick right-hand stab forward with the off hand reaching for the target. Purely visual; plays over
  // whatever the body is doing, shows a knife in the hand for its length (the gun is hidden meanwhile). Returns dur.
  stab(dur = 0.5) {
    if (this.dead) return 0; this.stabDur = Math.max(0.15, dur); this.stabT = 0;
    if (!this.knife && this.bones.rHand) {
      if (!KNIFE) { const mk = (x, y, z) => { const g = new THREE.BoxGeometry(x, y, z); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; }; KNIFE = [mk(0.022, 0.03, 0.1), mk(0.004, 0.026, 0.15)]; }
      const k = this.knife = new THREE.Group(), grip = new THREE.Mesh(KNIFE[0], Mats.char_gear || Mats.gun_metal), blade = new THREE.Mesh(KNIFE[1], Mats.gun_metal); blade.position.set(0, 0.004, 0.12); blade.castShadow = true; k.add(grip, blade);
      k.position.copy(this.atP); k.quaternion.copy(this.atQ); k.visible = false; this.bones.rHand.add(k);
    }
    return this.stabDur;
  }
  muzzleWorld(out) { if (this.gun) { this.root.updateMatrixWorld(true); return this.muzzle.getWorldPosition(out); } return out.copy(this.pos).add(_v.set(0, this.crouch ? 1.0 : 1.45, 0)); }
  eyeY() { return this.pos.y + (this.crouch ? 1.05 : 1.6); }
  bodyH() { return this.crouch ? 1.2 : 1.78; }
  dispose() { this.scene.remove(this.root); if (this.mixer) this.mixer.stopAllAction(); if (this.outfit) this.outfit.free(); }
}
Human.POSE = POSE; // the pose table, reachable for tuning (e.g. from a test page)

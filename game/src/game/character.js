import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { Assets, Mats } from '../core/assets.js';
import { WEAPONS } from './data.js';

const tintCache = {};
function tinted(base, rgb) {
  const key = base + rgb.join(','); if (tintCache[key]) return tintCache[key];
  const m = Mats[base].clone(); m.color.setRGB(rgb[0] * 0.55, rgb[1] * 0.55, rgb[2] * 0.55); return (tintCache[key] = m);
}
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const LOCO = /walk|run|sprint/;

export class Human {
  constructor(scene, o = {}) {
    this.scene = scene; this.root = new THREE.Group(); scene.add(this.root);
    this.pos = this.root.position; this.yaw = 0; this.pitch = 0; this.speed = 0; this.crouch = false; this.sprint = false; this.aiming = false; this.dead = false;
    this.height = 1.78; this.radius = 0.38; this.weaponId = null; this.anim = null; this.actions = {}; this.fireKick = 0; this.hitFlinch = 0; this.flinchS = 0; this.aimS = 0;
    const g = Assets.models['scene:actors/survivor']; const man = this.man = Assets.manifest.actors.survivor || {};
    if (g) {
      const model = this.model = SkeletonUtils.clone(g.scene); this.root.add(model);
      model.traverse((ob) => { if (ob.isMesh) { ob.castShadow = true; ob.frustumCulled = false; if (o.tint && ob.userData.matName === 'char_cloth_a') ob.material = tinted('char_cloth_a', o.tint); if (o.tint && ob.userData.matName === 'char_cloth_b') ob.material = tinted('char_cloth_b', [o.tint[2] * 0.7 + 0.2, o.tint[1] * 0.6 + 0.2, o.tint[0] * 0.6 + 0.2]); } });
      this.mixer = new THREE.AnimationMixer(model);
      const clips = man.clips || {}; const byName = {}; for (const c of g.animations) byName[c.name] = c;
      for (const k in clips) { const c = byName[clips[k]] || byName[k]; if (c) { const a = this.mixer.clipAction(c); this.actions[k] = a; if (k === 'death' || k === 'roll' || k === 'hit' || k === 'fire' || k === 'interact') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } } }
      if (!Object.keys(this.actions).length) for (const c of g.animations) this.actions[c.name.toLowerCase()] = this.mixer.clipAction(c);
      const b = man.bones || {}; const find = (n) => (n ? model.getObjectByName(n) || model.getObjectByName(n.replace(/[.:\s]/g, '')) : null);
      this.bones = { rHand: find(b.rightHand), lHand: find(b.leftHand), head: find(b.head), chest: find(b.chest), hips: find(b.hips) };
    } else {
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.0, 4, 10), o.tint ? tinted('char_cloth_a', o.tint) : Mats.char_cloth_a); body.position.y = 0.85; body.castShadow = true;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), Mats.char_gear); head.position.y = 1.62; head.castShadow = true;
      for (const m of [body, head]) m.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(m.geometry.attributes.position.count * 3).fill(1), 3));
      this.fallback = new THREE.Group(); this.fallback.add(body, head); this.root.add(this.fallback); this.bones = {};
      this.gunMount = new THREE.Group(); this.gunMount.position.set(0.25, 1.25, 0.25); this.fallback.add(this.gunMount);
    }
    this.muzzle = new THREE.Object3D();
    if (o.weapon) this.setWeapon(o.weapon);
  }
  has(a) { return !!this.actions[a]; }
  // Blending is done by hand: every clip has a weight that moves toward 1 (current) or 0 (others) and the set is
  // normalised each frame. Rapid changes can then never stack fades, leave a clip half-weighted or pop a limb.
  play(name, fade = 0.2, ts = 1) {
    if (!this.mixer) return; const a = this.actions[name]; if (!a) return;
    a.timeScale = ts; if (this.anim === name) return;
    const prev = this.actions[this.anim], W = this.w || (this.w = {}); const once = a.loop === THREE.LoopOnce;
    if (!(W[name] > 0.001) || once) { a.reset(); // starting cold: line a walk cycle up with the one it replaces so the feet do not jump
      if (!once && prev && LOCO.test(name) && LOCO.test(this.anim)) { const pd = prev.getClip().duration, d = a.getClip().duration; if (pd > 0) a.time = ((prev.time / pd) % 1 + 1) % 1 * d; } W[name] = W[name] || 0; }
    a.enabled = true; a.setEffectiveTimeScale(ts); a.setEffectiveWeight(W[name] || 0); a.play(); this.anim = name; this.fade = Math.max(0.05, fade);
  }
  _blend(dt) {
    const W = this.w; if (!W) return; const step = dt / (this.fade || 0.2); let sum = 0;
    for (const k in W) { const t = k === this.anim ? 1 : 0; W[k] = t > W[k] ? Math.min(t, W[k] + step) : Math.max(t, W[k] - step); sum += W[k]; }
    for (const k in W) { const a = this.actions[k]; if (W[k] <= 0 && k !== this.anim) { if (a.isRunning() || a.paused) a.stop(); delete W[k]; continue; } a.setEffectiveWeight(sum > 0 ? W[k] / sum : 1); }
  }
  setWeapon(id) {
    if (this.weaponId === id) return; this.weaponId = id;
    if (this.gun) { this.gun.parent.remove(this.gun); this.gun = null; }
    if (!id) return; const w = WEAPONS[id]; const g = Assets.models['scene:actors/' + w.model];
    const holder = new THREE.Group();
    if (g) { const m = g.scene.clone(true); holder.add(m); const mz = m.getObjectByName('Muzzle'); if (mz) mz.add(this.muzzle); else { this.muzzle.position.set(0, 0.05, 0.6); holder.add(this.muzzle); } }
    else { const bx = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, w.hold === 'pistol' ? 0.2 : 0.75), Mats.gun_metal); bx.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(72).fill(1), 3)); bx.position.z = w.hold === 'pistol' ? 0.08 : 0.25; holder.add(bx); this.muzzle.position.set(0, 0.03, w.hold === 'pistol' ? 0.2 : 0.65); holder.add(this.muzzle); }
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
      if (!this.dead) {
        const armed = !!this.weaponId, sp = this.speed, cur = this.anim || ''; let a, ts = 1;
        const pist = armed && WEAPONS[this.weaponId] && WEAPONS[this.weaponId].hold === 'pistol';
        if (this.downed) a = this.has('sit') ? 'sit' : 'crouch_idle';
        else if (this.crouch) { if (sp > (/crouch_walk/.test(cur) ? 0.15 : 0.3) && this.has('crouch_walk')) { a = armed && !pist && this.has('rifle_crouch_walk') ? 'rifle_crouch_walk' : 'crouch_walk'; ts = THREE.MathUtils.clamp(sp / 1.6, 0.6, 1.6); } else a = armed && !pist && this.has('rifle_crouch_idle') ? 'rifle_crouch_idle' : (this.has('crouch_idle') ? 'crouch_idle' : 'idle'); }
        else if (sp > (cur === 'sprint' ? 4.9 : 5.5) && this.has('sprint')) { a = 'sprint'; ts = sp / 6.4; }
        else if (sp > (/run|sprint/.test(cur) ? 3.0 : 3.6)) { a = armed && this.has('rifle_run') ? 'rifle_run' : 'run'; ts = sp / 4.6; }
        else if (sp > (/walk|run|sprint/.test(cur) ? 0.15 : 0.3)) { a = armed && this.has('rifle_walk') ? 'rifle_walk' : 'walk'; ts = THREE.MathUtils.clamp(sp / 2.0, 0.6, 1.8); }
        else a = pist && this.has('pistol_idle') ? 'pistol_idle' : (armed && this.has('rifle_idle') ? 'rifle_idle' : 'idle');
        if (this.reverse) ts = -ts;
        // arm style changes a lot into and out of a sprint or a crouch: give those blends longer
        this.play(a, a === 'sprint' || cur === 'sprint' || /crouch|sit/.test(a) !== /crouch|sit/.test(cur) ? 0.34 : 0.24, ts);
      }
      this._blend(dt); this.mixer.update(dt);
      // procedural aim / recoil / flinch on the chest
      const ch = this.bones.chest;
      if (ch && !this.dead) {
        this.fireKick = Math.max(0, this.fireKick - dt * 9); this.hitFlinch = Math.max(0, this.hitFlinch - dt * 4);
        // eased, so a hit or lowering the weapon bends the spine over a few frames instead of snapping it
        this.flinchS += (this.hitFlinch - this.flinchS) * Math.min(1, dt * 16); this.aimS += ((this.aiming || this.alert ? 0.75 : 0.25) - this.aimS) * Math.min(1, dt * 8);
        const p = -this.pitch * this.aimS - this.fireKick * 0.07 + this.flinchS * 0.25;
        _e.set(p, this.flinchS * 0.2, 0); _q.setFromEuler(_e); ch.quaternion.multiply(_q);
      }
    } else if (this.fallback && !this.dead) { this.fallback.scale.y = this.crouch ? 0.68 : 1; this.gunMount.rotation.x = -this.pitch; }
  }
  muzzleWorld(out) { if (this.gun) { this.root.updateMatrixWorld(true); return this.muzzle.getWorldPosition(out); } return out.copy(this.pos).add(_v.set(0, this.crouch ? 1.0 : 1.45, 0)); }
  eyeY() { return this.pos.y + (this.crouch ? 1.05 : 1.6); }
  bodyH() { return this.crouch ? 1.2 : 1.78; }
  dispose() { this.scene.remove(this.root); if (this.mixer) this.mixer.stopAllAction(); }
}

import * as THREE from 'three';
import { Human } from './character.js';
import { WEAPONS, ITEMS } from './data.js';
import { bagCount, bagRemove, bagWeight } from './inv.js';
import { KNIFE, knifeWaitTick } from './knife.js';
import { SELF, FINAL } from './safety.js';

const GADGETS = ['emp', 'flare', 'decoy', 'smoke'];
const _v = new THREE.Vector3(), _f = new THREE.Vector3(), _p = new THREE.Vector3(), _o = new THREE.Vector3();

export class Player {
  constructor(raid, loadout, spawn) {
    this.raid = raid; this.isPlayer = true;
    this.h = new Human(raid.gfx.scene, {}); this.pos = this.h.pos; this.pos.set(spawn.x, 0, spawn.z);
    this.camYaw = spawn.yaw || 0; this.camPitch = -0.08; this.h.yaw = this.camYaw;
    this.maxHp = loadout.maxHp; this.hp = this.maxHp; this.stamina = 100; this.bleed = 0; this.dead = false; this.crouch = false; this.indoor = null;
    this.detect = 0; this.speedNow = 0; this.armor = loadout.armor ? (ITEMS[loadout.armor].armor || 0) : 0; this.slots = loadout.slots; this.bag = loadout.bag; this.secure = loadout.secure;
    this.weapons = loadout.weapons.filter(Boolean).map((id) => ({ id, def: WEAPONS[id], mag: 0 })); this.wi = 0;
    for (const w of this.weapons) { const have = bagCount(this.bag, w.def.ammo); const k = Math.min(w.def.mag, have); w.mag = k; bagRemove(this.bag, w.def.ammo, k); }
    this.h.setWeapon(this.weapons[0] ? this.weapons[0].id : null);
    this.fireCd = 0; this.reloadT = 0; this.bloom = 0; this.aimT = 0; this.combatT = 0; this.stepDist = 0; this.action = null; this.stimT = 0; this.shake = 0; this.noiseT = 0; this.camDist = 2.7; this.hurtT = 0; this.lit = false;
    // the knife everyone carries: not in the pack, good for a few quiet kills (a loadout may say how worn it is)
    this.knife = { hp: loadout.knife === undefined ? KNIFE.uses : Math.max(0, Math.min(KNIFE.uses, loadout.knife | 0)), max: KNIFE.uses };
    this.stats = { shots: 0, kills: 0, looted: 0, dmgTaken: 0, stealth: 0 };
    this.flags = {};
  }
  get concealed() { return !!this.safe || (!!this.hidden && !(this.hidden.spotted > 0)); }
  // which throwable the gadget button uses
  gadgetId() { const have = GADGETS.filter((g) => bagCount(this.bag, g)); if (!have.length) return null; if (!have.includes(this.gsel)) this.gsel = have[0]; return this.gsel; }
  cycleGadget() { const have = GADGETS.filter((g) => bagCount(this.bag, g)); if (have.length < 2) { if (!have.length) this.raid.toast('Nothing to throw'); return; } this.gsel = have[(have.indexOf(this.gadgetId()) + 1) % have.length]; this.raid.toast(ITEMS[this.gsel].n + ' ready'); this.raid.audio.play('item_equip', { vol: 0.6 }); this.raid.hud.dirty = true; }
  get weapon() { return this.weapons[this.wi] || null; }
  get weight() { let w = bagWeight(this.bag); for (const x of this.weapons) w += ITEMS[x.def.item].w; return w; }

  takeDamage(d, info = {}) {
    if (this.dead || this.raid.over || this.safe) return;
    if (this.downed) { if (this.selfDown) this.downHit(d, info); return; } // (a runner waiting on a partner is left alone, as before; one down alone can still be finished)
    { const pad = this.raid.app.pad; if (pad && info.type !== 'rad' && info.type !== 'bleed') pad.rumble(Math.min(1, 0.35 + d / 60), 180); }
    if (info.type === 'bullet') { d *= 1 - this.armor; if (Math.random() < 0.3) this.bleed = Math.min(3, this.bleed + 1); }
    this.hp -= d; this.stats.dmgTaken += d; this.hurtT = Math.min(1, this.hurtT + d / 28);
    if (info.type !== 'heat' && info.type !== 'beam' && info.type !== 'bleed' && info.type !== 'rad') { this.raid.audio.play('hurt_thud', { vol: 0.9 }); this.h.flinch(); this.raid.gfx.addShake(0.35); }
    if (this.action && (info.type === 'bullet' || info.type === 'stomp' || info.type === 'blast') && d >= 8) this.cancelAction();
    if (this.raid.inter && this.raid.inter.type === 'knife' && info.type !== 'bleed' && info.type !== 'rad') this.raid.input.held.interact = false; // being hit spoils the knife hand
    if (this.hp <= 0) {
      const co = this.raid.coop, mates = !!(co && co.anyUp);
      if (mates || this.canSelf(info)) { this.hp = 1; this.bleed = 0; this.downed = true; this.downT = SELF.time; this.cancelAction(); this.raid.hud.closePanels(); if (mates) this.raid.hud.banner('YOU ARE DOWN', 'Another runner can pull you up', true); else this.goSelf(); this.raid.audio.play('hurt_thud', { vol: 1 }); }
      else { this.hp = 0; this.dead = true; this.h.die(); this.raid.onPlayerDeath(info); }
    }
  }
  // Self-revive: once a raid, a runner who would die with nobody to pull them up goes down instead, and after a few seconds
  // can hold USE to get up again: hurt, bleeding and loud. A heat ray, a stomp, a falling building or enough of anything
  // else while down is still the end, and so is the second time.
  canSelf(info = {}) { return !this.selfUsed && !this.raid.tutorial && !this.grabbed && !this.caged && info.type !== 'taken' && !FINAL[info.type] && info.type !== 'rad'; } // (what a machine does to you is the end of you: nobody gets up from a heat ray)
  goSelf() { this.selfDown = true; this.selfUsed = true; this.downT = SELF.time; this.downWait = SELF.wait; this.downBuf = SELF.buf; this.raid.hud.dirty = true; this.raid.hud.banner('YOU ARE DOWN', 'Nobody is coming. Hold USE to get back up — once a raid', true); }
  downHit(d, info = {}) { if (info.type === 'bleed') return; this.downBuf -= d; this.hurtT = 1; if (FINAL[info.type] || this.downBuf <= 0) this.finish(info); }
  finish(info) { if (this.dead) return; this.downed = false; this.selfDown = false; this.h.downed = false; this.hp = 0; this.dead = true; this.h.die(); this.raid.hud.dirty = true; this.raid.onPlayerDeath(info); }
  selfUp() { if (!this.downed || !this.selfDown) return; const R = this.raid; this.downed = false; this.selfDown = false; this.h.downed = false; this.hp = Math.min(this.maxHp, SELF.hp); this.bleed = SELF.bleed; R.noise(this.pos, SELF.noise, 1, this); R.audio.play('medkit', { vol: 0.8 }); R.audio.play('hurt_thud', { vol: 0.7 }); R.toast('On your feet. That was the only time.'); R.hud.dirty = true; }
  // open world: back on your feet inside the walls, with whatever the quartermaster hands out
  respawn(at, kit) {
    this.dead = false; this.downed = false; this.selfDown = false; this.grabbed = null; this.caged = null; this.takenBy = null; this.hidden = null; this.h.revive(); this.h.downed = false; this.hp = this.maxHp; this.bleed = 0; this.stamina = 100; this.hurtT = 0; this.vy = 0; this.pos.set(at.x, 0, at.z); this.camYaw = at.yaw || 0; this.h.yaw = this.camYaw;
    this.weapons = kit.weapons.map((id) => ({ id, def: WEAPONS[id], mag: WEAPONS[id].mag })); this.wi = 0; this.bag.length = 0; for (const s of kit.bag) this.bag.push({ id: s.id, n: s.n }); this.h.setWeapon(this.weapons[0] ? this.weapons[0].id : null); this.cancelAction(); this.reloadT = 0; this.fireCd = 0.5; this.action = null; this.stimT = 0; this.winded = false; this.knife.hp = this.knife.max; this.knifeWait = null; this.raid.hud.dirty = true;
  }
  dropped() { this.grabbed = null; this.gripSeen = undefined; this.vy = 0; }
  // carried off in a collector's basket: no second chance
  taken(T) { if (this.dead) return; this.grabbed = null; this.downed = false; this.selfDown = false; this.h.downed = false; this.hp = 0; this.dead = true; this.h.root.visible = false; this.takenBy = T; this.raid.hud.progress(null); this.raid.onPlayerDeath({ type: 'taken', from: T }); }
  // shut in a basket while the crew is still on the street: they have a little while to cut you out
  cage(T) { this.grabbed = null; this.caged = T; this.cageT = 45; this.cancelAction(); this.downed = false; this.selfDown = false; this.h.downed = false; this.raid.x.leave(); this.raid.hud.closePanels(); this.raid.hud.banner('CAGED', 'Your crew can still cut you out: an EMP, or shoot the basket latch', true); }
  uncage() { const T = this.caged; if (!T) return; this.caged = null; this.vy = 0; this.fallFrom = 6; this.wasGrabbed = true; this.raid.hud.banner('THE BASKET OPENS', 'Run', false); }
  cancelAction() { if (this.action) { this.action = null; this.raid.audio.stopLoop('use'); this.raid.hud.progress(null); } }
  startAction(kind, time, label, done, loopSfx) { this.action = { kind, t: 0, time, label, done }; if (loopSfx) this.raid.audio.play(loopSfx, { vol: 0.8 }); }

  useItem(id) {
    const it = ITEMS[id]; if (!it || !it.use || this.action || this.dead) return false; if (!bagCount(this.bag, id)) return false;
    const R = this.raid;
    if (it.use === 'bandage') this.startAction('heal', 2.5 * R.perk.healMul, 'Bandaging', () => { bagRemove(this.bag, id, 1); this.bleed = 0; this.hp = Math.min(this.maxHp, this.hp + 15); this.flags.healed = true; }, 'bandage');
    else if (it.use === 'medkit') this.startAction('heal', 5 * R.perk.healMul, 'Treating wounds', () => { bagRemove(this.bag, id, 1); this.bleed = 0; this.hp = Math.min(this.maxHp, this.hp + 60); this.flags.healed = true; }, 'medkit');
    else if (it.use === 'stim') this.startAction('heal', 1.2, 'Injecting', () => { bagRemove(this.bag, id, 1); this.stimT = 30; this.stamina = 100; }, 'item_equip');
    else if (it.use === 'eat') this.startAction('heal', 3, 'Eating', () => { bagRemove(this.bag, id, 1); this.stamina = 100; this.hp = Math.min(this.maxHp, this.hp + 5); }, 'eat');
    else if (it.use === 'drink') this.startAction('heal', 2, 'Drinking', () => { bagRemove(this.bag, id, 1); this.stamina = 100; }, 'drink');
    else if (it.use === 'emp') { bagRemove(this.bag, id, 1); R.throwGadget('emp', this); }
    else if (it.use === 'flare') { bagRemove(this.bag, id, 1); R.throwGadget('flare', this); }
    else if (it.use === 'knife') { const k = this.knife; if (k.hp >= k.max) { R.toast('The knife you carry is still good'); return false; } bagRemove(this.bag, id, 1); k.hp = k.max; R.audio.play('item_equip', { vol: 0.8 }); R.toast(ITEMS[id].n + ' on your belt: ' + k.max + ' uses'); R.hud.dirty = true; }
    else if (it.use === 'decoy' || it.use === 'smoke') { bagRemove(this.bag, id, 1); R.throwGadget(it.use, this); }
    return true;
  }
  quickHeal() {
    const order = this.hp < this.maxHp * 0.45 ? ['medkit', 'bandage'] : ['bandage', 'medkit'];
    if (this.action) return false;
    if (!bagCount(this.bag, 'bandage') && !bagCount(this.bag, 'medkit')) { this.raid.toast('No bandages or medkits'); return false; }
    if (this.hp >= this.maxHp && this.bleed <= 0) { this.raid.toast('You are not hurt'); return false; }
    for (const id of order) if (bagCount(this.bag, id) && (this.hp < this.maxHp || this.bleed > 0)) return this.useItem(id);
    this.raid.toast(this.hp >= this.maxHp && !this.bleed ? 'You are not hurt' : 'No medical supplies'); return false;
  }
  swap(i) {
    if (this.weapons.length < 2 && i === undefined) return; const n = i !== undefined ? i : (this.wi + 1) % this.weapons.length; if (!this.weapons[n] || n === this.wi) return;
    this.wi = n; this.reloadT = 0; this.fireCd = 0.45; this.h.setWeapon(this.weapons[n].id); this.raid.audio.play('item_equip', { vol: 0.8 }); this.raid.hud.dirty = true;
  }
  reload() {
    const w = this.weapon; if (!w || this.reloadT > 0 || w.mag >= w.def.mag) return; if (!bagCount(this.bag, w.def.ammo)) { this.raid.toast('No ' + ITEMS[w.def.ammo].n); return; }
    this.reloadT = w.def.reload; this.reloadPhase = 0; this.raid.audio.play(w.def.shellReload ? 'reload_mag_in' : 'reload_mag_out', { vol: 0.8 });
  }

  update(dt, input) {
    const R = this.raid, W = R.world, h = this.h;
    if (this.dead) { h.update(dt); this._camera(dt, input, true); return; }
    if (this.grabbed) { // held by a collector's tentacle: look around and fight the grip
      h.downed = false; h.crouch = false; this.crouch = false; h.speed = 0; this.speedNow = 0; h.aiming = false; h.sprint = false; this.cancelAction(); this.camYaw -= input.lookX; this.camPitch = THREE.MathUtils.clamp(this.camPitch - input.lookY, -1.15, 1.2); h.yaw += dt * 1.4;
      const T = this.grabbed; if (input.pressed.fire || input.pressed.use || input.pressed.reload) { const a = 9; if (T.puppet) { if (R.coop) R.coop.send('esc', { id: T.id, a }, R.coop.hostPeer); this.gripSeen = Math.max(0, (this.gripSeen ?? 100) - a); } else T.struggle(a); h.flinch(); R.gfx.addShake(0.12); }
      const grip = T.puppet ? (this.gripSeen ?? 100) : T.grab.grip, max = T.puppet ? 100 : 100 + 22 * (T.grab.n - 1); R.hud.progress(Math.max(0, grip / max), 'TAP FIRE — TEAR LOOSE'); this.fallFrom = this.pos.y; this.wasGrabbed = true;
      for (const k in input.pressed) input.pressed[k] = false; h.update(dt); this._camera(dt, input, false); return; }
    if (this.caged) { // in the basket: nothing to do but watch and hope
      const T = this.caged, c = T.model.cages[0]; _v.copy(c.center).applyMatrix4(T.hull.matrixWorld); this.pos.set((_v.x + T.pos.x) / 2, _v.y - 0.6, (_v.z + T.pos.z) / 2); h.speed = 0; this.speedNow = 0; h.crouch = true; this.crouch = true; this.camYaw -= input.lookX; this.camPitch = THREE.MathUtils.clamp(this.camPitch - input.lookY, -1.15, 1.2);
      this.cageT -= dt; R.hud.progress(Math.max(0, this.cageT / 45), 'CAGED — THE LID IS CLOSING'); this.wasGrabbed = true; for (const k in input.pressed) input.pressed[k] = false; h.update(dt); this._camera(dt, input, false);
      if (this.cageT <= 0 || T.state === 'dead' && !T.puppet) { this.caged = null; if (T.state === 'dead') this.uncage(); else this.taken(T); } return; }
    if (this.wasGrabbed) { this.wasGrabbed = false; R.hud.progress(null); }
    const fy = W.floorAt(this.pos.x, this.pos.z, this.pos.y); // the ground, or the upper floor of a house
    if (this.pos.y > fy + (this.vy < 0 ? 0.01 : 0.7)) { // dropped: fall
      this.vy = (this.vy || 0) - 24 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= fy) { this.pos.y = fy; this.vy = 0; const hgt = (this.fallFrom || 0) - fy; this.fallFrom = 0; R.audio.play('hurt_thud', { vol: 1 }); R.gfx.addShake(0.6); R.fx.dust(this.pos, 1.2, 8, 0.4); const d = Math.min(48, Math.max(0, (hgt - 2.5) * 3.4)); if (d > 0) this.takeDamage(d, { type: 'fall' }); }
      for (const k in input.pressed) input.pressed[k] = false; h.speed = 0; h.update(dt); this._camera(dt, input, false); return; }
    if (this.pos.y > fy) this.pos.y = Math.max(fy, this.pos.y - 12 * dt); // let go just above the floor: settle, never hover
    if (this.downed && this.selfDown) { this.downWait = Math.max(0, this.downWait - dt); this.downT -= dt; if (!R.inter || !input.held.interact) R.hud.warn(this.downWait > 0 ? 'DOWN — CATCH YOUR BREATH ' + Math.ceil(this.downWait) : 'DOWN — HOLD USE TO GET UP · ' + Math.ceil(this.downT) + 's', 0.3); if (this.downT <= 0) { this.finish({ type: 'bleed' }); return; } }
    if (this.downed) { h.downed = true; h.crouch = true; this.crouch = true; h.speed = 0; this.speedNow = 0; h.aiming = false; this.camYaw -= input.lookX; this.camPitch = THREE.MathUtils.clamp(this.camPitch - input.lookY, -1.15, 1.2); for (const k in input.pressed) input.pressed[k] = false; h.update(dt); this._camera(dt, input, false); return; }
    h.downed = false;
    if (this.hidden) { // tucked out of sight: look, breathe, wait (the breath game lives in extras)
      this.crouch = true; h.crouch = true; h.speed = 0; this.speedNow = 0; h.aiming = false; h.sprint = false; this.cancelAction(); this.camYaw -= input.lookX; this.camPitch = THREE.MathUtils.clamp(this.camPitch - input.lookY, -0.5, 0.6);
      this.stamina = Math.min(100, this.stamina + dt * 14); this.hurtT = Math.max(0, this.hurtT - dt * 0.9); h.update(dt); this._camera(dt, input, false); return; }
    // ----- look
    const aiming = input.aim && !!this.weapon && !this.action; this.aimT += ((aiming ? 1 : 0) - this.aimT) * Math.min(1, dt * 10);
    const zoom = this.weapon && this.weapon.def.zoom ? this.weapon.def.zoom : 1.25; const sensMul = 1 / (1 + this.aimT * (zoom - 1) * 1.2);
    this.camYaw -= input.lookX * sensMul; this.camPitch = THREE.MathUtils.clamp(this.camPitch - input.lookY * sensMul, -1.15, 1.2);
    // ----- move
    const wantCrouch = input.crouch; this.crouch = wantCrouch; h.crouch = this.crouch;
    let mx = input.move.x, my = input.move.y; const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; }
    const fx = Math.sin(this.camYaw), fz = Math.cos(this.camYaw); const rx = -fz, rz = fx;
    let dx = fx * -my + rx * mx, dz = fz * -my + rz * mx; const moving = ml > 0.12;
    const heavy = Math.max(0, this.weight - 22) / 30; const wmul = (this.weapon ? this.weapon.def.move : 1) * (1 - Math.min(0.35, heavy));
    // out of breath: no sprinting until a third of the bar is back (without this, a held sprint flickers on and off at zero)
    if (this.stamina <= 0.5 && !this.winded) { this.winded = true; R.hud.dirty = true; if (input.sprint) R.toast('Out of breath'); } else if (this.winded && this.stamina >= 33) { this.winded = false; R.hud.dirty = true; }
    if (this.winded) input.toggles.sprint = false;
    let sprint = input.sprint && moving && !this.crouch && !aiming && my < -0.3 && !this.winded && !this.action;
    let sp = this.crouch ? 1.7 : sprint ? 6.4 : (ml > 0.75 ? 4.4 : 2.2); if (aiming) sp = Math.min(sp, 2.0); if (this.action) sp = Math.min(sp, 1.4); sp *= wmul * Math.min(1, ml / 0.75 + 0.25);
    if (!moving) sp = 0;
    this.speedNow += (sp - this.speedNow) * Math.min(1, dt * 9);
    if (moving) { const il = 1 / Math.hypot(dx, dz); dx *= il; dz *= il; this.pos.x += dx * this.speedNow * dt; this.pos.z += dz * this.speedNow * dt; }
    W.walk(this.pos, h.radius, this.crouch ? 1.2 : 1.75, dt);
    R.pushFromActors(this);
    this.indoor = W.isIndoor(this.pos.x, this.pos.z);
    // stamina
    if (this.stimT > 0) { this.stimT -= dt; this.stamina = 100; }
    else if (sprint) this.stamina = Math.max(0, this.stamina - dt * (11 + heavy * 10)); else this.stamina = Math.min(100, this.stamina + dt * (moving ? 7 : 14));
    // bleeding
    if (this.bleed > 0) { this.bleedT = (this.bleedT || 0) + dt; if (this.bleedT > 1) { this.bleedT = 0; this.takeDamage(0.9 * this.bleed * R.bleedMul, { type: 'bleed' }); } }
    this.hurtT = Math.max(0, this.hurtT - dt * 0.9);
    // facing
    this.combatT = Math.max(0, this.combatT - dt);
    const faceCam = aiming || this.combatT > 0;
    const wantYaw = faceCam ? this.camYaw : (moving ? Math.atan2(dx, dz) : h.yaw); let dy = wantYaw - h.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); h.yaw += dy * Math.min(1, dt * (faceCam ? 18 : 10));
    h.speed = this.speedNow; h.sprint = sprint; h.reloading = this.reloadT > 0; h.aiming = faceCam; h.pitch = this.camPitch; h.alert = faceCam;
    // moving backwards while facing camera
    h.reverse = faceCam && moving && (dx * Math.sin(h.yaw) + dz * Math.cos(h.yaw)) < -0.3;
    h.update(dt);
    // footsteps + noise
    if (this.speedNow > 0.3) { this.stepDist += this.speedNow * dt; const stride = this.crouch ? 1.0 : sprint ? 2.1 : 1.5; if (this.stepDist > stride) { this.stepDist = 0; const surf = this.indoor ? 'step_wood' : ((W.regs ? !W.wildAt(this.pos.x, this.pos.z) && W.onRoad(this.pos.x, this.pos.z, 3) : W.onRoad(this.pos.x, this.pos.z, 3) || W.def.biome !== 'suburb') ? 'step_concrete' : 'step_dirt'); R.audio.play(surf, { vol: this.crouch ? 0.18 : sprint ? 0.75 : 0.45 }); this.flags.moved = (this.flags.moved || 0) + 1; } }
    this.noiseT -= dt; if (this.noiseT <= 0 && this.speedNow > 0.3) { this.noiseT = 0.5; R.noise(this.pos, this.crouch ? 3 : sprint ? 26 : 10, 0.25, this); }
    if (this.crouch) this.flags.crouched = true;
    if (this.knifeWait) knifeWaitTick(R, this, dt);
    // ----- actions
    if (this.action) { const a = this.action; a.t += dt; R.hud.progress(a.t / a.time, a.label); if (a.t >= a.time) { this.action = null; R.hud.progress(null); a.done(); R.hud.dirty = true; } }
    // ----- weapon
    this.fireCd -= dt; this.bloom = Math.max(0, this.bloom - dt * 5);
    const w = this.weapon;
    if (w) {
      if (this.reloadT > 0) {
        this.reloadT -= dt;
        if (this.reloadT <= 0) {
          const have = bagCount(this.bag, w.def.ammo);
          if (w.def.shellReload) { if (have > 0 && w.mag < w.def.mag) { w.mag++; bagRemove(this.bag, w.def.ammo, 1); R.audio.play('reload_mag_in', { vol: 0.7 }); if (w.mag < w.def.mag && bagCount(this.bag, w.def.ammo) > 0 && !input.held.fire) this.reloadT = w.def.reload; else R.audio.play('shotgun_pump', { vol: 0.8 }); } }
          else { const k = Math.min(w.def.mag - w.mag, have); w.mag += k; bagRemove(this.bag, w.def.ammo, k); R.audio.play(w.def.bolt ? 'reload_bolt' : 'reload_mag_in', { vol: 0.8 }); }
          R.hud.dirty = true;
        }
      } else if ((w.def.auto ? input.held.fire : input.consume('fire')) && this.fireCd <= 0 && !this.action && !R.uiOpen) {
        if (this.safe) { this.fireCd = 0.6; R.toast('Weapons stay cold inside the walls'); } else
        { if (sprint) input.toggles.sprint = false;
        if (w.mag <= 0) { R.audio.play('dry_fire', { vol: 0.7 }); this.fireCd = 0.3; if (bagCount(this.bag, w.def.ammo)) this.reload(); else R.toast('Out of ' + ITEMS[w.def.ammo].n); }
        else this._fire(w); }
      }
      if (!w.def.auto) input.pressed.fire = false;
    } else if (input.consume('fire')) R.toast('No weapon');
    if (input.consume('reload')) this.reload();
    if (input.consume('swap')) this.swap();
    if (input.consume('w1')) this.swap(0); if (input.consume('w2')) this.swap(1);
    if (input.consume('heal')) this.quickHeal();
    if (input.consume('gsel')) this.cycleGadget();
    if (input.consume('gadget')) { const g = this.gadgetId(); if (g) { this.useItem(g); R.hud.dirty = true; } else R.toast('Nothing to throw'); }
    this._camera(dt, input, false);
  }

  _fire(w) {
    const R = this.raid, d = w.def; w.mag--; this.fireCd = 60 / d.rpm; this.combatT = 1.6; this.stats.shots++;
    const cam = R.gfx.camera; cam.getWorldDirection(_f); _o.copy(cam.position);
    const moving = this.speedNow > 0.5; let spread = THREE.MathUtils.lerp(d.spread, d.adsSpread, this.aimT) * (this.crouch ? 0.75 : 1) * (moving ? 1.5 : 1) * (this.stimT > 0 ? 0.6 : 1) + this.bloom;
    const start = this.camDist + 0.4; const mz = this.h.muzzleWorld(_p);
    const n = d.pellets || 1;
    for (let i = 0; i < n; i++) {
      const s = spread * Math.PI / 180; const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * s; cam.getWorldDirection(_v);
      // perturb in camera space
      const right = new THREE.Vector3().crossVectors(_v, cam.up).normalize(), up = new THREE.Vector3().crossVectors(right, _v);
      _v.addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize();
      R.fireShot(this, _o, _v, d, start, mz, i === 0);
    }
    if (R.app.pad) R.app.pad.rumble(0.25, 70);
    this.bloom = Math.min(4, this.bloom + d.recoil * 0.35);
    const rk = d.recoil * (1 - this.aimT * 0.35) * (this.crouch ? 0.8 : 1); this.camPitch += rk * 0.0085; this.camYaw += (Math.random() - 0.5) * rk * 0.006; this.kick = Math.min(1, (this.kick || 0) + rk * 0.25);
    this.h.kick(); R.gfx.addShake(0.06 * d.recoil);
    R.audio.play(d.sfx, { vol: 1 }); if (d.pump) setTimeout(() => R.audio.play('shotgun_pump', { vol: 0.7 }), 260); if (d.bolt) setTimeout(() => R.audio.play('reload_bolt', { vol: 0.6 }), 420);
    setTimeout(() => R.audio.play('shell_casing', { vol: 0.35 }), 380);
    R.noise(this.pos, d.noise, 1, this); this.lit = true; this.litT = 0.25; R.hud.dirty = true;
    if (w.mag === 0 && bagCount(this.bag, d.ammo) && !d.shellReload) setTimeout(() => this.weapon === w && this.reload(), 350);
  }

  _camera(dt, input, dead) {
    const R = this.raid, cam = R.gfx.camera, W = R.world; const a = this.aimT; this.kick = Math.max(0, (this.kick || 0) - dt * 6);
    if (this.litT > 0) { this.litT -= dt; if (this.litT <= 0) this.lit = false; }
    const zoom = this.weapon && this.weapon.def.zoom ? this.weapon.def.zoom : 1.28;
    const port = R.gfx.portrait; const baseFov = port ? 84 : 62; const fov = THREE.MathUtils.lerp(baseFov, baseFov / zoom, a) + this.kick * 1.2 + (this.h.sprint ? 3 : 0);
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 12); cam.updateProjectionMatrix(); }
    const eye = (this.hidden ? 0.5 : this.crouch ? 1.12 : 1.58) + (dead ? -0.6 : 0); this.eyeH = (this.eyeH || eye) + (eye - (this.eyeH || eye)) * Math.min(1, dt * 9);
    const fx = Math.sin(this.camYaw), fz = Math.cos(this.camYaw), cp = Math.cos(this.camPitch), spt = Math.sin(this.camPitch); const rx = -fz, rz = fx;
    const side = THREE.MathUtils.lerp(port ? 0.38 : 0.62, port ? 0.3 : 0.46, a), dist = dead ? 5 : THREE.MathUtils.lerp(port ? 3.3 : 2.75, zoom > 2 ? 0.55 : 1.25, a);
    const py = this.pos.y + this.eyeH + 0.12;
    // pivot must not poke through a wall beside the player
    let sT = side; { const t = W.raycast(this.pos.x, py, this.pos.z, rx, 0, rz, side + 0.25); if (t < side + 0.25) sT = Math.max(0, t - 0.25); }
    if (this.camSide === undefined) this.camSide = sT; this.camSide += (sT - this.camSide) * Math.min(1, dt * (sT < this.camSide ? 16 : 5)); const s2 = Math.min(this.camSide, sT + 0.12);
    // the boom runs from the head, which is always in free space, to the wanted camera spot: it cannot start inside a wall
    const bx = -fx * cp, by = -spt, bz = -fz * cp; let vx = rx * s2 + bx * dist, vy = by * dist, vz = rz * s2 + bz * dist; const len = Math.hypot(vx, vy, vz) || 1; vx /= len; vy /= len; vz /= len;
    const t = W.raycast(this.pos.x, py, this.pos.z, vx, vy, vz, len + 0.3); let d = Math.min(len, t - 0.3); if (d < 0.25) d = 0.25;
    // ground
    if (py + vy * d < 0.25) d = Math.max(0.25, (0.25 - py) / vy);
    const f = d / len; if (this.camF === undefined) this.camF = f; this.camF += (f - this.camF) * Math.min(1, dt * (f < this.camF ? 18 : 5)); this.camDist = len * this.camF;
    cam.position.set(this.pos.x + vx * this.camDist, py + vy * this.camDist, this.pos.z + vz * this.camDist);
    cam.rotation.set(0, 0, 0); cam.lookAt(cam.position.x + fx * cp, cam.position.y + spt, cam.position.z + fz * cp);
    cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); // the HUD projects tags and barks through this the same frame: it must not wait for the next draw (or go stale when a draw is skipped)
    // hide the body when the camera is inside it
    this.bodyVis = dead || this.camDist > (this.bodyVis === false ? 0.95 : 0.7); this.h.root.visible = this.bodyVis && !this.takenBy && !this.hidden && !this.caged;
    R.audio.setListener(cam.position, this.camYaw + Math.PI);
  }
  dispose() { this.h.dispose(); }
}

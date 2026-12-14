import * as THREE from 'three';
import { Human } from './character.js';
import { WEAPONS, FACTIONS, RIVAL_NAMES } from './data.js';
import { rollLoot } from './world.js';
import { bagValue } from './inv.js';

const _v = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3(), _m = new THREE.Vector3();
const pickOf = (a) => a[Math.floor(Math.random() * a.length)];

export class Rival {
  constructor(raid, faction, x, z, squad, idx, weapon) {
    this.raid = raid; this.faction = faction; this.F = FACTIONS[faction]; this.squad = squad; this.isRival = true;
    const tier = raid.tier; const wpool = faction === 'reaver' ? ['smg', 'carbine', 'shotgun', 'carbine'] : faction === 'choir' ? ['pistol', 'shotgun', 'hunting_rifle'] : (tier < 2 ? ['pistol', 'pistol', 'shotgun', 'smg'] : ['pistol', 'smg', 'shotgun', 'carbine', 'hunting_rifle']);
    this.weaponId = weapon || pickOf(wpool); this.wdef = WEAPONS[this.weaponId];
    this.h = new Human(raid.gfx.scene, { tint: this.F.tint, weapon: this.weaponId }); this.pos = this.h.pos; this.pos.set(x, 0, z);
    this.name = RIVAL_NAMES[(idx * 7 + squad.id * 3) % RIVAL_NAMES.length];
    this.hp = 80 + tier * 10; this.dead = false; this.crouch = false; this.indoor = null; this.speedNow = 0; this.state = 'roam'; this.t = Math.random() * 2; this.path = null; this.pi = 0; this.pathT = 0;
    this.skill = this.F.skill + tier * 0.05 + (Math.random() - 0.5) * 0.15; this.mag = this.wdef.mag; this.burst = 0; this.fireCd = 0; this.burstCd = 1; this.percT = Math.random() * 0.3;
    this.enemy = null; this.lastSeen = new THREE.Vector3(); this.seenT = 99; this.hostile = false; this.aimedT = 0; this.barkT = 0; this.goal = null; this.strafeT = 0; this.fleeT = 0; this.lootT = 0; this.react = 0;
    this.truce = raid.mission && raid.mission.truce === faction;
  }
  bark(kind) { if (this.barkT > 0 || this.dead) return; const list = this.F.barks[kind]; if (!list) return; this.barkT = 5 + Math.random() * 4; this.raid.hud.bark(this, pickOf(list)); }
  setGoal(x, z, run) { this.goal = { x, z }; this.run = run; this.path = null; this.pathT = 0; }
  takeDamage(d, info = {}) {
    if (this.dead || this.puppet) return; this.hp -= d; this.h.flinch();
    if (info.from && info.from.isPlayer) { const pl = info.from; this.hostile = true; this.truce = false; this.enemy = pl; this.lastSeen.copy(pl.pos); this.seenT = 0; if (this.state !== 'flee') this.state = 'combat'; for (const m of this.squad.members) if (!m.dead && m !== this) { m.hostile = true; m.truce = false; if (m.state !== 'combat' && m.state !== 'flee') { m.enemy = pl; m.lastSeen.copy(pl.pos); m.state = 'combat'; } } }
    else if (info.from && info.from.isRival && info.from.faction !== this.faction) { this.enemy = info.from; this.lastSeen.copy(info.from.pos); if (this.state !== 'flee') this.state = 'combat'; }
    else if (info.type === 'beam' || info.type === 'heat' || info.type === 'stomp') this.flee(info.from ? info.from.pos : this.pos);
    if (this.hp <= 0) this.die(info);
    else if (this.hp < 28 && this.state === 'combat' && Math.random() < 0.5) this.flee(this.enemy ? this.enemy.pos : this.pos);
  }
  die(info) {
    this.dead = true; this.h.die(); const raid = this.raid; raid.hud.unbark(this);
    const items = rollLoot(Math.random, 'body', 1 + raid.tier * 0.3); items.unshift({ id: this.wdef.item, n: 1 }); items.push({ id: this.wdef.ammo, n: Math.floor(this.wdef.mag * (0.5 + Math.random())) });
    if (this.carry) for (const c of this.carry) items.push(c);
    raid.dropLoot(this.pos.x, this.pos.z, 'body', items, this.name + ' — ' + this.F.n);
    raid.onRivalDeath(this, info);
  }
  dropped() { this.grabbed = null; this.fallFrom = this.pos.y; this.vy = 0; }
  // lifted into a collector's basket: no body, no pack left behind
  taken() { if (this.dead) return; this.grabbed = null; this.dead = true; this.gone = true; this.h.root.visible = false; this.raid.hud.unbark(this); this.raid.onRivalTaken(this); }
  flee(fromPos) { if (this.dead) return; this.state = 'flee'; this.fleeT = 9 + Math.random() * 5; const a = Math.atan2(this.pos.x - fromPos.x, this.pos.z - fromPos.z) + (Math.random() - 0.5); const W = this.raid.world; const x = THREE.MathUtils.clamp(this.pos.x + Math.sin(a) * 55, -W.half + 5, W.half - 5), z = THREE.MathUtils.clamp(this.pos.z + Math.cos(a) * 55, W.waterZ + 5, W.half - 5); this.setGoal(x, z, true); this.bark('flee'); this.crouch = false; }

  canSee(tg, range) {
    if (!tg || tg.dead || tg.downed) return false; const dx = tg.pos.x - this.pos.x, dz = tg.pos.z - this.pos.z; const d = Math.hypot(dx, dz); const r = range * (tg.crouch ? 0.5 : 1) * (this.raid.darkMul); if (d > r) return false;
    if (d > 5) { const f = (Math.sin(this.h.yaw) * dx + Math.cos(this.h.yaw) * dz) / d; if (f < 0.25 && !(tg.lit)) return false; }
    return this.raid.world.los(this.pos.x, this.h.eyeY(), this.pos.z, tg.pos.x, tg.pos.y + (tg.crouch ? 0.8 : 1.4), tg.pos.z);
  }

  update(dt) {
    const raid = this.raid, W = raid.world, p = raid.nearestPlayer(this.pos), h = this.h;
    if (this.puppet) { this._net(dt); return; }
    if (this.dead) { h.update(dt); return; }
    if (this.grabbed) { h.speed = 0; h.crouch = false; h.yaw += dt * 2; this.speedNow = 0; h.update(dt); return; }
    if (this.pos.y > 0.01) { this.vy = (this.vy || 0) - 24 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= 0) { const hh = this.fallFrom || 0; this.pos.y = 0; this.vy = 0; this.takeDamage(Math.max(0, (hh - 2.5) * 5), { type: 'fall' }); if (!this.dead) this.flee(this.pos); } h.update(dt); return; }
    this.t -= dt; this.barkT -= dt; this.fireCd -= dt; this.percT -= dt;
    // ---------- perception (throttled)
    if (this.percT <= 0) {
      this.percT = 0.22 + Math.random() * 0.1; this.indoor = W.isIndoor(this.pos.x, this.pos.z);
      // tripod fear
      let danger = null, dd = 1e9; for (const T of raid.tripods) { if (T.state === 'dead' || T.state === 'stunned') continue; const d = Math.hypot(T.pos.x - this.pos.x, T.pos.z - this.pos.z); if (d < dd) { dd = d; danger = T; } } this.dangerD = dd;
      if (danger) { if ((danger.target === this && danger.state === 'hunt') || (danger.state === 'hunt' && dd < 50)) { if (this.state !== 'flee') this.flee(danger.pos); } else if (dd < 42 && this.state !== 'combat' && this.state !== 'flee' && this.state !== 'hide') { this.prevState = this.state; this.state = 'hide'; this.t = 4; this.path = null; this.goal = null; } }
      // enemies
      const pSeen = this.canSee(p, 46);
      if (pSeen) { this.lastSeenPlayer = raid.time;
        if (!this.hostile && !this.truce) {
          const rich = bagValue(p.bag) > 260 ? this.F.greed * 0.35 : 0; const weak = p.hp < 45 ? 0.25 : 0; const dist = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
          if (this.judged === undefined) { this.judged = Math.random() < this.F.hostile + rich + weak + (raid.rivalAggro || 0); }
          if (this.judged || dist < 6.5 || this.aimedT > 1.6) { this.squad.members.forEach((m) => { m.hostile = true; }); this.bark('hostile'); }
          else if (this.state !== 'wary' && this.state !== 'flee' && this.state !== 'hide') { this.state = 'wary'; this.t = 5 + Math.random() * 4; this.path = null; this.goal = null; this.bark('wary'); }
          // player pointing a gun at them
          if (p.h.aiming) { const ax = Math.sin(p.camYaw || 0), az = Math.cos(p.camYaw); const dx = this.pos.x - p.pos.x, dz = this.pos.z - p.pos.z; if ((ax * dx + az * dz) / (dist || 1) > 0.985 && dist < 30) this.aimedT += 0.3; } else this.aimedT = Math.max(0, this.aimedT - 0.1);
        }
        if (this.hostile && this.state !== 'flee') { this.enemy = p; this.lastSeen.copy(p.pos); this.seenT = 0; if (this.state !== 'combat') { this.state = 'combat'; this.react = 0.5 + (1 - this.skill) * 0.7; this.bark('hostile'); } }
      }
      // other factions
      if (this.state !== 'combat' && this.state !== 'flee') for (const o of raid.rivals) { if (o.dead || o.faction === this.faction) continue; if (!(this.faction === 'reaver' || o.faction === 'reaver')) continue; if (this.canSee(o, 40)) { this.enemy = o; this.lastSeen.copy(o.pos); this.seenT = 0; this.state = 'combat'; this.react = 0.6; break; } }
      if (this.state === 'combat' && this.enemy) { if (this.enemy.dead || this.enemy.downed) { this.enemy = null; this.state = 'roam'; this.t = 1; } else if (this.canSee(this.enemy, 70)) { this.lastSeen.copy(this.enemy.pos); this.seenT = 0; this.vis = true; } else this.vis = false; }
    }
    this.seenT += dt;
    // ---------- behaviour
    let speed = 0, face = null; this.h.alert = false; this.crouch = false;
    switch (this.state) {
      case 'roam': {
        if (!this.goal && this.t <= 0) {
          // late in the raid, some crews stake out the exits
          if (raid.timeLeft < raid.timeTotal * 0.35 && this.squad.id % 2 === 0 && !this.truce && raid.world.extracts.length) { const e = raid.world.extracts[this.squad.id % raid.world.extracts.length]; this.setGoal(e.x + (Math.random() - 0.5) * 14, e.z + (Math.random() - 0.5) * 14, false); this.stake = true; }
          else { const c = raid.pickLootFor(this); if (c) { this.lootTarget = c; this.setGoal(c.x + Math.sin(c.yaw) * 1.1, c.z + Math.cos(c.yaw) * 1.1, false); } else { const s = W.randomSpot(Math.random, (q) => Math.hypot(q.x - this.pos.x, q.z - this.pos.z) < 90); this.setGoal(s.x, s.z, false); } }
        }
        speed = this.run ? 4.2 : 2.1;
        if (this.goal && this._arrived(2.2)) { this.goal = null; if (this.lootTarget && !this.lootTarget.opened && Math.hypot(this.lootTarget.x - this.pos.x, this.lootTarget.z - this.pos.z) < 3.5) { this.state = 'loot'; this.lootT = 3.5 + Math.random() * 2; this.bark('loot'); } else { this.t = 2 + Math.random() * 5; this.lootTarget = null; } }
        break; }
      case 'loot': { this.crouch = true; this.lootT -= dt; if (this.lootTarget) face = this.lootTarget; if (this.lootT <= 0) { const c = this.lootTarget; if (c && !c.opened && !c.quest) { const take = c.items.splice(0, Math.ceil(c.items.length * 0.7)); this.carry = (this.carry || []).concat(take); c.rifled = true; if (raid.coop) raid.coop.sendLoot(c); raid.noise(this.pos, 8, 0.2, this); } this.lootTarget = null; this.state = 'roam'; this.t = 0.5; } break; }
      case 'wary': { face = p; this.h.alert = true; const d = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z); if (d < 12 && !this.goal) { const a = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z); this.setGoal(this.pos.x + Math.sin(a) * 8, this.pos.z + Math.cos(a) * 8, false); } speed = 1.8; if (this.goal && this._arrived(1.5)) this.goal = null; if (this.t <= 0 || raid.time - (this.lastSeenPlayer || 0) > 4) { this.state = 'roam'; this.t = 0.5; this.goal = null; } break; }
      case 'hide': { this.crouch = true; if (this.t <= 0 && this.dangerD < 46) this.t = 1; /* stay down while the machine is still close */ if (this.t <= 0) { this.state = this.prevState === 'loot' ? 'roam' : (this.prevState || 'roam'); if (this.state === 'hide') this.state = 'roam'; this.t = 1; } break; }
      case 'flee': { speed = 5.6; this.fleeT -= dt; if (this._arrived(3) || this.fleeT <= 0) { this.state = 'roam'; this.goal = null; this.t = 2; this.enemy = null; } break; }
      case 'combat': {
        const e = this.enemy; if (!e) { this.state = 'roam'; break; } this.h.alert = true; face = this.seenT < 2.5 ? e : this.lastSeen;
        const d = Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z); const ideal = this.wdef.range < 40 ? 10 : this.wdef.zoom ? 32 : 19;
        this.strafeT -= dt;
        if (!this.vis || this.seenT > 1.2) { if (!this.goal || this.strafeT <= 0) { this.setGoal(this.lastSeen.x + (Math.random() - 0.5) * 6, this.lastSeen.z + (Math.random() - 0.5) * 6, true); this.strafeT = 2.5; } speed = 4.2; if (this.seenT > 14) { this.state = 'roam'; this.enemy = null; this.goal = null; this.t = 1; } }
        else if (this.strafeT <= 0) { this.strafeT = 1.4 + Math.random() * 2.2; const a = Math.atan2(this.pos.x - e.pos.x, this.pos.z - e.pos.z) + (Math.random() < 0.5 ? 1 : -1) * (0.5 + Math.random() * 0.7); const r = THREE.MathUtils.clamp(ideal + (Math.random() - 0.5) * 8, 6, 45); this.setGoal(e.pos.x + Math.sin(a) * r, e.pos.z + Math.cos(a) * r, d > ideal + 10); if (Math.random() < 0.3) this.crouchT = 1.5; }
        speed = this.run ? 4.2 : 2.4; if (this.goal && this._arrived(1.2)) this.goal = null;
        this.crouchT = (this.crouchT || 0) - dt; if (this.crouchT > 0 && !this.goal) this.crouch = true;
        // shooting
        this.react -= dt; this.burstCd -= dt;
        if (this.vis && this.seenT < 0.6 && this.react <= 0 && d < this.wdef.range * 0.9) {
          if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) this.mag = this.wdef.mag; }
          else if (this.burst > 0 && this.fireCd <= 0) this._shoot(e, d);
          else if (this.burst <= 0 && this.burstCd <= 0) { this.burst = this.wdef.auto ? 2 + Math.floor(Math.random() * 4) : 1; this.burstCd = (this.wdef.auto ? 0.7 : 60 / this.wdef.rpm + 0.25) + Math.random() * (1.6 - this.skill); }
        }
        break; }
    }
    // ---------- movement along path
    let moved = 0;
    if (this.goal && speed > 0) {
      if (!this.path) { this.pathT -= dt; if (this.pathT <= 0 && raid.pathBudget > 0) { raid.pathBudget--; this.path = W.findPath(this.pos.x, this.pos.z, this.goal.x, this.goal.z); this.pi = 0; this.pathT = 1.2; if (!this.path) { this.goal = null; this.t = 1; } } }
      if (this.path) {
        let wp = this.path[this.pi]; let dx = wp.x - this.pos.x, dz = wp.z - this.pos.z; let d = Math.hypot(dx, dz);
        // reaching a waypoint carries straight on to the next one: no one-frame halt
        if (d < 0.5) { this.pi++; if (this.pi >= this.path.length) { this.path = null; this.arrivedFlag = true; } else { wp = this.path[this.pi]; dx = wp.x - this.pos.x; dz = wp.z - this.pos.z; d = Math.hypot(dx, dz); } }
        if (this.path && d >= 0.05) { const sp = this.crouch ? 1.5 : speed; this.pos.x += dx / d * sp * dt; this.pos.z += dz / d * sp * dt; moved = sp; if (!face) { const want = Math.atan2(dx, dz); let dy = want - h.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); h.yaw += dy * Math.min(1, dt * 8); } else { const fwd = Math.sin(h.yaw) * dx + Math.cos(h.yaw) * dz; h.reverse = fwd < -0.2 * d; } }
        this.stuckT = (this.stuckT || 0) + dt; if (this.stuckT > 1) { if (this.lastPos && this.lastPos.distanceTo(this.pos) < 0.25 && moved > 0) { this.path = null; this.pathT = 0.2; } this.lastPos = (this.lastPos || new THREE.Vector3()).copy(this.pos); this.stuckT = 0; }
      }
    }
    if (!moved) h.reverse = false;
    W.collide(this.pos, h.radius, 0, 1.7);
    if (face) { const fp = face.pos || face; const want = Math.atan2(fp.x - this.pos.x, fp.z - this.pos.z); let dy = want - h.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); h.yaw += dy * Math.min(1, dt * 7); const dd = Math.hypot(fp.x - this.pos.x, fp.z - this.pos.z); h.pitch = Math.atan2(((fp.y || 0) + 1.2) - 1.4, dd || 1); } else h.pitch = 0;
    this.speedNow = moved; h.speed += (moved - h.speed) * Math.min(1, dt * 10); if (h.speed < 0.05) h.speed = 0; h.crouch = this.crouch; h.aiming = this.h.alert;
    // footsteps the player can hear
    if (moved > 0.3) { this.stepD = (this.stepD || 0) + moved * dt; if (this.stepD > 1.6) { this.stepD = 0; raid.audio.play('step_concrete', { pos: this.pos, max: 26, vol: 0.5 }); } }
    const lp = raid.player; const dp = Math.hypot(lp.pos.x - this.pos.x, lp.pos.z - this.pos.z); h.root.visible = dp < 170;
    if (dp < 170) h.update(dt);
  }
  _net(dt) { // guest side: follow the host
    const s = this.netS, h = this.h, raid = this.raid; if (!s) { h.update(dt); return; }
    if (s[4] & 8) { if (!this.gone) { this.gone = true; this.dead = true; h.root.visible = false; raid.hud.unbark(this); } return; }
    if (s[4] & 4) { if (!this.dead) { this.dead = true; h.die(); raid.hud.unbark(this); } h.update(dt); return; }
    this.pos.y += (((s[4] & 16) ? (s[6] || 0) : 0) - this.pos.y) * Math.min(1, dt * 8);
    const dx = s[1] - this.pos.x, dz = s[2] - this.pos.z; if (dx * dx + dz * dz > 225) { this.pos.x = s[1]; this.pos.z = s[2]; } else { const k = Math.min(1, dt * 8); this.pos.x += dx * k; this.pos.z += dz * k; }
    let dy = s[3] - h.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); h.yaw += dy * Math.min(1, dt * 10);
    this.crouch = !!(s[4] & 1); h.alert = !!(s[4] & 2); h.aiming = h.alert; h.crouch = this.crouch; h.speed += (s[5] - h.speed) * Math.min(1, dt * 10); if (h.speed < 0.05) h.speed = 0; this.speedNow = s[5];
    const lp = raid.player; const dp = Math.hypot(lp.pos.x - this.pos.x, lp.pos.z - this.pos.z); h.root.visible = dp < 170; if (dp < 170) h.update(dt);
    if (s[5] > 0.3 && dp < 26) { this.stepD = (this.stepD || 0) + s[5] * dt; if (this.stepD > 1.6) { this.stepD = 0; raid.audio.play('step_concrete', { pos: this.pos, max: 26, vol: 0.5 }); } }
  }
  _arrived(r) { if (!this.goal) return true; if (this.arrivedFlag) { this.arrivedFlag = false; return true; } return Math.hypot(this.goal.x - this.pos.x, this.goal.z - this.pos.z) < r; }
  _shoot(e, dist) {
    const raid = this.raid, d = this.wdef; this.burst--; this.mag--; this.fireCd = 60 / d.rpm * (d.auto ? 1 : 1); if (this.mag <= 0) { this.reloadT = d.reload; this.burst = 0; }
    const mz = this.h.muzzleWorld(_m); _o.set(this.pos.x, this.h.eyeY() - 0.15, this.pos.z);
    const tgtY = e.pos.y + (e.crouch ? 0.7 : 1.15) + (Math.random() < 0.12 * this.skill ? 0.4 : 0);
    _d.set(e.pos.x - _o.x, tgtY - _o.y, e.pos.z - _o.z).normalize();
    const es = e.speedNow || 0; const spread = ((1 - this.skill) * 7 + d.spread * 0.6 + es * 0.45 + (e.crouch ? 0.8 : 0) + (this.speedNow > 0.5 ? 2 : 0)) * raid.darkMulInv * Math.PI / 180;
    const n = d.pellets || 1;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * spread * (d.pellets ? 1.6 : 1); _v.copy(_d); _v.x += Math.cos(a) * r; _v.y += Math.sin(a) * r * 0.7; _v.z += Math.sin(a + 1.3) * r; _v.normalize(); raid.fireShot(this, _o, _v, d, 0.5, mz, i === 0); }
    this.h.kick(); raid.audio.play(d.sfx, { pos: this.pos, max: 200, vol: 1, delayByDist: true }); raid.noise(this.pos, d.noise, 1, this);
  }
  dispose() { this.h.dispose(); }
}

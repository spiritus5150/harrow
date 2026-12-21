// The knife: the one thing every runner carries. It is for people who are not looking, it makes no sound,
// and the blade wears out. Used through the ordinary USE prompt (raid._interact): get close behind someone
// who has not noticed you, hold USE.
import * as THREE from 'three';
import { bagCount, bagRemove } from './inv.js';

export const KNIFE = {
  uses: 5,        // silent kills in a new blade
  dull: 2,        // what the Burrow hands out when you come home without one
  time: 0.9,      // seconds of holding USE
  range: 1.7,     // metres, on the flat
  back: -0.64,    // cos of the half-arc behind them (about 100 degrees in all)
  noise: 4,       // how far the scuffle carries
  witness: 4,     // one of their own this close knows at once
  seen: 14,       // ...or this close while looking straight at it
  hostRange: 3.5, // co-op: how far the host lets a guest's claim be from what it sees
};
const _p = new THREE.Vector3(), _n = new THREE.Vector3();
const AWAKE = { combat: 1, wary: 1, flee: 1, assist: 1, investigate: 1, search: 1 }; // states in which nobody gets behind them (pausing to listen is not one)

// Is this person paying no attention to that player? The one place to adjust when the AI's awareness changes.
// (rivals.js may give a graded `aware`: 0 unaware, 1 suspicious, 2 investigating, 3 combat — or an unaware() of its own.)
export function unaware(v, pl) {
  if (v.dead || v.enemy === pl) return false;
  if (v.puppet) return !v.h.alert; // a guest only knows what the host sends: weapon up or not
  if (typeof v.unaware === 'function') return !!v.unaware(pl);
  if (typeof v.aware === 'number' && v.aware > 1) return false;
  return !v.h.alert && !AWAKE[v.state];
}

// someone the local player could put the knife in right now
export function knifeTarget(raid, p) {
  const k = p.knife; if (!k || k.hp <= 0 || p.safe || p.hidden || p.grabbed || p.caged || p.knifeWait) return null;
  const W = raid.world; let best = null, bd = KNIFE.range;
  const pfx = Math.sin(p.h.yaw), pfz = Math.cos(p.h.yaw), cfx = Math.sin(p.camYaw), cfz = Math.cos(p.camYaw);
  for (const v of raid.rivals) {
    if (v.dead || v.gone || v.caged || v.grabbed || v.truce || v.ally) continue;
    const dx = v.pos.x - p.pos.x, dz = v.pos.z - p.pos.z, d = Math.hypot(dx, dz); if (d > bd || Math.abs(v.pos.y - p.pos.y) > 0.9) continue;
    const il = 1 / (d || 1);
    if ((Math.sin(v.h.yaw) * -dx + Math.cos(v.h.yaw) * -dz) * il > KNIFE.back) continue; // not behind them
    if (Math.max(pfx * dx + pfz * dz, cfx * dx + cfz * dz) * il < 0.3) continue; // not turned towards them
    if (!unaware(v, p)) continue;
    if (!W.los(p.pos.x, 1.0, p.pos.z, v.pos.x, 1.0, v.pos.z)) continue; // not through a wall
    bd = d; best = v;
  }
  return best;
}

// raid._interact: the knife outranks everything but pulling a partner up
export function knifeInteract(raid, best) {
  const p = raid.player; const was = raid.inter && raid.inter.type === 'knife' ? raid.inter.v : null;
  if (best && best.type === 'revive') return best;
  const v = knifeTarget(raid, p);
  if (was && was !== v && raid.interT > 0.15 && !was.dead && !unaware(was, p)) raid.toast(was.name + ' turns round. Too late for the knife');
  return v ? { type: 'knife', key: v, v, label: 'KNIFE ' + v.name.toUpperCase(), time: KNIFE.time } : best;
}

// the hold is complete (local player)
export function knifeStrike(raid, v) {
  const p = raid.player, k = p.knife; if (!k || k.hp <= 0 || v.dead) return;
  p.h.yaw = Math.atan2(v.pos.x - p.pos.x, v.pos.z - p.pos.z); if (p.h.stab) p.h.stab(0.45);
  raid.audio.play('cloth_move', { vol: 0.7 });
  if (v.puppet) { // the host decides: it knows what they had noticed
    if (raid.coop && raid.coop.reportKnife) raid.coop.reportKnife(v); p.knifeWait = { v, t: 1.5 }; return;
  }
  if (knifeKill(raid, v, p)) knifeSpent(raid, p, v);
}

// the death itself, where the people are simulated (solo, or the co-op host). No shot, no squad-wide alarm:
// only those who are close enough to hear it, or are looking straight at it, turn on whoever did it.
export function knifeKill(raid, v, by) {
  if (v.dead || v.puppet || v.caged) return false;
  if (!v.hostile && !v.squad.wronged) v.squad.wronged = true;
  _p.set(v.pos.x, v.pos.y + 1.25, v.pos.z); _n.set(by.pos.x - v.pos.x, 0.3, by.pos.z - v.pos.z).normalize();
  raid.fx.impact(_p, _n, 'flesh'); raid.audio.play('impact_flesh', { pos: _p, max: 14, vol: 0.8 });
  v.hp = 0; v.die({ type: 'knife', from: by });
  raid.noise(v.pos, KNIFE.noise, 0.3, by);
  for (const m of v.squad.members) {
    if (m === v || m.dead || m.caged || m.grabbed || m.puppet) continue;
    const dx = v.pos.x - m.pos.x, dz = v.pos.z - m.pos.z, d = Math.hypot(dx, dz) || 0.01;
    const knows = d < KNIFE.witness || (d < KNIFE.seen && (Math.sin(m.h.yaw) * dx + Math.cos(m.h.yaw) * dz) / d > 0.6);
    if (!knows || !raid.world.los(m.pos.x, 1.5, m.pos.z, v.pos.x, 1.0, v.pos.z)) continue;
    m.hostile = true; m.truce = false; m.ally = false; m.enemy = by; m.lastSeen.copy(by.pos); m.seenT = 0; m.react = 0.6; if (m.state !== 'flee') m.state = 'combat'; m.bark('hostile');
  }
  return true;
}

// co-op host: a guest says they put a knife in one of ours. Believe it only if it could be true.
export function knifeClaim(raid, v, who) {
  if (!v || !who || v.dead || v.gone || v.caged || v.grabbed || who.dead || who.downed) return false;
  if (Math.hypot(v.pos.x - who.pos.x, v.pos.z - who.pos.z) > KNIFE.hostRange || Math.abs(v.pos.y - who.pos.y) > 1.5) return false;
  if (!unaware(v, who)) return false;
  return knifeKill(raid, v, who);
}

// one use off the blade; a spare from the pack takes over when it snaps
export function knifeSpent(raid, p, v) {
  const k = p.knife; k.hp = Math.max(0, k.hp - 1); p.stats.stealth = (p.stats.stealth || 0) + 1; p.flags.knifed = true;
  const pad = raid.app && raid.app.pad; if (pad) pad.rumble(0.5, 120);
  let sub = v.name + ' never heard you';
  if (k.hp <= 0) {
    if (bagCount(p.bag, 'knife')) { bagRemove(p.bag, 'knife', 1); k.hp = k.max; raid.audio.play('item_equip', { vol: 0.7 }); raid.toast('The blade snapped. You draw the spare'); }
    else raid.toast('The blade snapped. You have no knife');
  } else sub += ' · knife ' + k.hp + '/' + k.max;
  raid.hud.banner('SILENT KILL', sub, false); raid.hud.dirty = true;
}

// co-op guest: waiting to see whether the host let it stand (called from Player.update)
export function knifeWaitTick(raid, p, dt) {
  const w = p.knifeWait; if (!w) return; w.t -= dt;
  if (w.v.dead && !w.v.gone) { p.knifeWait = null; raid.audio.play('impact_flesh', { vol: 0.8 }); p.stats.kills++; raid.hud.hitmarker(true); knifeSpent(raid, p, w.v); }
  else if (w.t <= 0) { p.knifeWait = null; raid.toast(w.v.name + ' twists away from the knife'); }
}

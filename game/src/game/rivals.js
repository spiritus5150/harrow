import * as THREE from 'three';
import { Human } from './character.js';
import { WEAPONS, FACTIONS, RIVAL_NAMES, ITEMS } from './data.js';
import { DACE_LINES } from './people.js';
import { rollLoot } from './world.js';
import { bagValue } from './inv.js';

const _v = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3(), _m = new THREE.Vector3();
const pickOf = (a) => a[Math.floor(Math.random() * a.length)];
const _aid = { pos: new THREE.Vector3(), crouch: false, speedNow: 0 };
const _look = { x: 0, y: 0.2, z: 0 }, _ev = { ind: undefined, B: null, y: 0 };

// ---------------------------------------------------------------- stairs
// The walk grid is flat. A building with an upper storey (world.storeys) carries a small map of its own (B.nav, in
// model space: see STOREYS in procmodels.js) and people use that while they are in it: `sB` is the building a Rival is
// climbing in, `goal.B` the building whose upper floor its goal is on. Everybody else never gets past `if (this.sB)`.
const _l = [0, 0], _g = [0, 0], _t = [0, 0], _w = { x: 0, z: 0 }, _vis = [];
const toL = (B, x, z, o) => { const dx = x - B.x, dz = z - B.z; o[0] = (dx * B.c - dz * B.s) / B.sc; o[1] = (dx * B.s + dz * B.c) / B.sc; return o; };
const toW = (B, lx, lz, o) => { o.x = B.x + (lx * B.c + lz * B.s) * B.sc; o.z = B.z + (-lx * B.s + lz * B.c) * B.sc; return o; };
const inBox = (b, x, z) => x > b[0] && x < b[1] && z > b[2] && z < b[3];
function segHits(b, ax, az, bx, bz) {
  let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az;
  const clip = (p, q) => { if (p === 0) return q > 0; const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } return true; };
  if (!(clip(-dx, ax - b[0]) && clip(dx, b[1] - ax) && clip(-dz, az - b[2]) && clip(dz, b[3] - az) && t0 < t1)) return -1;
  return (t1 - t0) * Math.hypot(dx, dz); // how far of it is inside the box
}
// a straight walk across the upper floor from a to b touches nothing (stepping away from a wall the walker is pressed against does not count)
function clearWalk(n, ax, az, bx, bz) { for (const b of n.walls) { const s = segHits(b, ax, az, bx, bz); if (s < 0 || (s <= 0.3 && inBox(b, ax, az))) continue; return false; } return true; }
// where to walk next, upstairs, to get from p to g: straight there if nothing is in the way, else along the chain
function routeUp(n, px, pz, gx, gz, out) {
  out[0] = gx; out[1] = gz; if (clearWalk(n, px, pz, gx, gz)) return out;
  const C = n.chain; if (!n.clen) { n.clen = [0]; for (let i = 1; i < C.length; i++) n.clen[i] = n.clen[i - 1] + Math.hypot(C[i][0] - C[i - 1][0], C[i][1] - C[i - 1][1]); }
  let any = false; for (let j = 0; j < C.length; j++) { _vis[j] = clearWalk(n, C[j][0], C[j][1], gx, gz); any = any || _vis[j]; } if (!any) return out;
  let bi = -1, bj = -1, bc = 1e9, ni = 0, nd = 1e9;
  for (let i = 0; i < C.length; i++) {
    const di = Math.hypot(C[i][0] - px, C[i][1] - pz); if (di < nd) { nd = di; ni = i; } if (di > 0.3 && !clearWalk(n, px, pz, C[i][0], C[i][1])) continue;
    for (let j = 0; j < C.length; j++) { if (!_vis[j]) continue; const c = di + Math.abs(n.clen[i] - n.clen[j]) + Math.hypot(C[j][0] - gx, C[j][1] - gz); if (c < bc) { bc = c; bi = i; bj = j; } }
  }
  if (bi < 0) { out[0] = C[ni][0]; out[1] = C[ni][1]; return out; } // boxed in: make for the nearest point of the chain
  if (Math.hypot(C[bi][0] - px, C[bi][1] - pz) < 0.3) { if (bi === bj) return out; bi += bj > bi ? 1 : -1; }
  out[0] = C[bi][0]; out[1] = C[bi][1]; return out;
}

// ---------------------------------------------------------------- ears
// People hear much less than the machines do. raid.noise() radii are tuned for Tripods; these are the distances (m)
// at which a person standing in the open, in dry weather, with nothing stomping about nearby, just catches each sound.
export const HEAR = {
  crouch: 1.5, walk: 8, sprint: 22, // footsteps (noise radius 3 / 10 / 26)
  loot: 11, fiddle: 8,              // a container opened; hands busy at a switch, a hatch, a downed friend
  lure: 55,                         // noisemakers, alarms, flares
  horn: 130,                        // a Tripod that has found someone
  wall: 0.6, block: 0.7,            // one of you indoors and the other not; a building in the way outdoors
  mask: 0.6, maskD: 45,             // a machine walking this close drowns the quiet sounds
  busy: 0.75,                       // rummaging or running yourself
  keen: 1.2,                        // already listening for it
  suspect: 0.3, investigate: 0.75,  // how sure they must be (0..1.5) to stop and turn / to go and look
};
const EARS = {
  magpie: { heard: ['Hold up. You hear that?', 'Quiet. Something moved.', 'Shh.'], look: ['Go look. Slow.', 'Over there. Spread out.', 'Somebody\'s about.'], lost: ['Nothing. Rats, maybe.', 'Gone. Keep your eyes open.'], shots: ['Shots! Heads down!', 'That was close.'], decoy: ['A noisemaker. They\'re near — look sharp.'], decoy2: ['Not falling for that twice.'], machine: ['It\'s calling. Get low.', 'Horn! Off the street!'] },
  reaver: { heard: ['Movement.'], look: ['Find it.', 'Fan out.'], lost: ['Cold.'], shots: ['Contact. Push.'], decoy: ['Bait. The runner\'s close.'], decoy2: ['Bait again. Watch the flanks.'], machine: ['Machine. Hold.'] },
  choir: { heard: ['Hush. A footfall.'], look: ['Something walks unsung.', 'Seek it.'], lost: ['Only the wind.'], shots: ['The faithless and their thunder!'], decoy: ['A false bell.'], decoy2: ['The false bell again. We are watched.'], machine: ['The Tall calls. Kneel.'] },
  scav: { heard: ['What was that?', 'Shut up — listen.'], look: ['Go check it.', 'Someone\'s creeping. Find them.'], lost: ['Nothing here.', 'Must have been the wind.'], shots: ['Gunfire! Get down!'], decoy: ['A bloody noisemaker. They\'re close!'], decoy2: ['That trick again. Watch your backs.'], machine: ['Horn! Hide!'] },
};
const IDLE = { roam: 1, loot: 1 }, LISTENING = { suspicious: 1, investigate: 1, search: 1 };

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
    this.truce = raid.truceFaction === faction; this.ally = false; this.allyT = 0; this.leader = false; this.caged = null;
    this.sus = 0; this.lkp = null; this.heardAt = -99; this.earT = 0; this.shotAt = -99; this.lureT = -99; this.callQ = null; this.look = null; this.plan = null; this.searchT = 0; this.dangerD = 1e9; this.sB = null;
    Rival.ears(raid);
  }
  // ---------------------------------------------------------------- awareness (read by the knife, and anything else that sneaks)
  // 0 unaware · 1 suspicious (stopped, listening) · 2 investigating / searching / running away · 3 has seen someone (combat, wary, assist)
  get aware() { if (this.dead) return 0; if (this.puppet) return this.h.alert ? 3 : 0; const s = this.state; return s === 'combat' || s === 'wary' || s === 'assist' ? 3 : s === 'investigate' || s === 'search' || s === 'flee' ? 2 : s === 'suspicious' ? 1 : 0; }
  // is `who` outside the cone this one can see (the same cone canSee uses)?
  behind(who) { const dx = who.pos.x - this.pos.x, dz = who.pos.z - this.pos.z, d = Math.hypot(dx, dz); return d > 0.01 && (Math.sin(this.h.yaw) * dx + Math.cos(this.h.yaw) * dz) / d < 0.25; }
  // not paying attention to `who`: has not seen anybody, and `who` is out of its sight. With no argument: knows nothing at all.
  unaware(who) { if (this.dead || this.caged || this.grabbed || this.aware >= 3 || (who && this.enemy === who)) return false; return who ? this.behind(who) : this.aware === 0; }

  // every sound the world makes reaches people through here (host only). raid.noise is wrapped once per raid.
  static ears(raid) { if (raid._ears || typeof raid.noise !== 'function') return; raid._ears = true; const base = raid.noise; raid.noise = function (pos, radius, strength, src) { Rival.heard(this, pos, radius, strength, src); return base.call(this, pos, radius, strength, src); }; }
  static heard(raid, pos, radius, strength, src) {
    const list = raid.rivals; if (raid.isGuest || !list || !list.length || !pos || !raid.world) return;
    // what kind of sound: callers may say so with src.snd, otherwise it is read off who made it and how loud
    let k = src && src.snd;
    if (!k) {
      if (src && src.isRival) k = strength >= 1 ? 'shot' : 'loot';
      else if (src && src.isPlayer) k = strength >= 1 ? (radius >= 60 ? 'shot' : 'voice') : strength === 0.25 ? 'step' : radius >= 20 ? 'voice' : strength < 0.05 ? 'fiddle' : 'loot';
      else if (src && src.quiet) k = 'lure';
      else if (src) k = strength >= 1 ? 'horn' : 'stomp';
      else k = strength >= 1.4 ? 'lure' : strength >= 1 ? (radius === 160 || radius === 120 ? 'blast' : 'shot') : 'step'; // gadgets, and whatever a guest sent
    }
    if (k === 'stomp') return; // machine footfalls only mask (dangerD)
    const nm = raid.x ? raid.x.noiseMul : 1, W = raid.world; let H, loud = false, ox = pos.x, oz = pos.z;
    if (k === 'shot') { H = radius * (0.55 + 0.45 * nm); loud = true; }
    else if (k === 'blast') { H = radius * 0.7; loud = true; }
    else if (k === 'collapse') { H = radius; loud = true; }
    else if (k === 'horn') { H = HEAR.horn; loud = true; if (src && src.pos) { ox = src.pos.x; oz = src.pos.z; } }
    else if (k === 'lure') H = HEAR.lure;
    else if (k === 'step') H = (radius <= 4.5 ? HEAR.crouch : radius <= 12 ? HEAR.walk : HEAR.sprint) * nm;
    else if (k === 'voice') H = radius * nm;
    else H = (k === 'fiddle' ? HEAR.fiddle : HEAR.loot) * nm;
    if (k !== 'horn' && k !== 'collapse' && W.hqAt && W.hqAt(ox, oz, 1)) return; // nobody hunts into a Burrow
    const H2 = H * H * (loud ? 1 : HEAR.keen * HEAR.keen); _ev.ind = undefined; _ev.B = pos.y > 1.2 && k !== 'horn' ? W.storeyAt(ox, oz, pos.y) : null; _ev.y = _ev.B ? pos.y : 0; // made upstairs: they will know to look up there
    for (const r of list) {
      if (r === src || r.dead || r.puppet || r.caged || r.grabbed || (r.pos.y > 0.01 && !r.sB)) continue;
      const dx = r.pos.x - ox, dz = r.pos.z - oz, d2 = dx * dx + dz * dz; if (d2 >= H2) continue;
      r._hear(k, ox, oz, Math.sqrt(d2), H, loud, src, _ev);
    }
  }
  _hear(k, x, z, d, H, loud, src, ev) {
    const raid = this.raid, W = raid.world, now = raid.time, st = this.state, sq = this.squad;
    if (st === 'assist') return;
    if (k === 'horn') { this._horn(src, d); return; }
    if (k === 'collapse') { if (st === 'flee') return; if (d < 45) { this.barkT = 0; this.bark('machine'); this.flee({ x, z }); } else if (IDLE[st]) this._suspect(x, z, 2, null); return; }
    if (loud) { this._gunfire(k, x, z, d, H, src, ev); return; }
    // ---- quiet sounds: footsteps, hands in a locker, a voice, a noisemaker
    if (now < this.earT || st === 'flee' || st === 'wary' || st === 'hide' || (st === 'combat' && this.vis)) return;
    if (src && src.isRival && (src.faction === this.faction || !(this.faction === 'reaver' || src.faction === 'reaver'))) return; // their own, or nobody they fight
    if (src && src.isPlayer && ((src.scavRun && !sq.wronged) || ((this.truce || this.ally) && !this.hostile))) return; // one of theirs, or someone they let pass
    let m = 1; if (ev.ind === undefined) ev.ind = W.isIndoor(x, z);
    if (ev.ind !== this.indoor) m *= HEAR.wall; else if (!ev.ind && d > 5 && !W.los(this.pos.x, this.pos.y + 1.5, this.pos.z, x, ev.y + 1, z)) m *= HEAR.block;
    if (this.dangerD < HEAR.maskD) m *= HEAR.mask;
    if (st === 'loot' || this.speedNow > 3.5) m *= HEAR.busy;
    if (LISTENING[st] || sq.waryT > now) m *= HEAR.keen;
    const Hm = H * m; if (d >= Hm) return;
    this.earT = now + 0.35; const L = 1 - d / Hm;
    if (k === 'lure') { this._lure(x, z, ev.B); return; }
    let g = k === 'step' ? (H < 3 ? 0.2 + 0.5 * L : 0.25 + 0.6 * L) : k === 'voice' ? 0.6 + 0.4 * L : k === 'fiddle' ? 0.12 + 0.2 * L : 0.35 + 0.4 * L;
    if (this.lkp && now - this.heardAt < 6 && Math.hypot(this.lkp.x - x, this.lkp.z - z) < 12 + this.lkp.err) g *= 1.6; // the same place again: no longer the wind
    this.sus = Math.min(1.5, this.sus + g); this.heardAt = now;
    // where they think it came from: good when it was loud and close, a guess when it was faint
    const err = (1 + d * 0.35) * (1 - 0.8 * L), a = Math.random() * 6.283, q = Math.sqrt(Math.random()) * err;
    if (!this.lkp || err <= this.lkp.err * 1.25 || now - this.lkp.t > 4) this.lkp = { x: x + Math.sin(a) * q, z: z + Math.cos(a) * q, t: now, err, k, B: ev.B };
    if (st === 'combat') { if (src && src === this.enemy) { this.lastSeen.set(this.lkp.x, ev.y, this.lkp.z); this.strafeT = 0; } return; }
    const p = this.lkp;
    if (this.sus >= HEAR.investigate || (LISTENING[st] && this.sus >= 0.5)) { if (IDLE[st]) this._suspect(p.x, p.z, 0.8 + (1 - this.skill) * 0.6, null); /* always the beat first; it goes on to look when the beat is up */ else if (st !== 'investigate' || Math.hypot(this.inv.x - p.x, this.inv.z - p.z) > 4) this._investigate(p.x, p.z, false, true, p.B); }
    else if (this.sus >= HEAR.suspect) { if (IDLE[st]) this._suspect(p.x, p.z, 1.3 + (1 - this.skill) * 1.2, null); else if (st === 'suspicious') { this.look.x = p.x; this.look.z = p.z; this.t = Math.max(this.t, 0.8); } }
  }
  // unaware -> suspicious: stop, turn towards it after a beat, say something, wait
  _suspect(x, z, wait, plan) { this.state = 'suspicious'; this.t = wait; this.t0 = wait; this.look = { x, z }; this.plan = plan; this.barkT = Math.min(this.barkT, 0); this.bark(plan && plan.bark ? plan.bark : 'heard'); this.raid.audio.play('cloth_move', { pos: this.pos, max: 24, vol: 0.8 }); }
  // -> investigating: walk (or run) to where it seemed to come from, weapon up; the first to go calls the others in
  _investigate(x, z, run, call, B) { // B: it came from upstairs in that building
    const was = this.state, W = this.raid.world; if (B && (B.razed || !B.nav)) B = null;
    this.state = 'investigate'; this.inv = { x, z, B }; this.invT = 24 + Math.random() * 8; this.lootTarget = null; this.plan = null;
    if (B && this._mayClimb(B)) this._upGoal(B, x, z, run); else { const f = W.nearestFree(x, z) || [x, z]; this.setGoal(f[0], f[1], run); }
    if (!LISTENING[was] || was === 'suspicious') { this.barkT = Math.min(this.barkT, 0); this.bark('look'); }
    if (call) this._callSquad(x, z, run, B);
  }
  // one of a small crew goes up the stairs, two of a big one; the rest stay below and watch the ground floor
  _mayClimb(B) {
    if (this.sB === B && this.pos.y > 1) return true; let n = 0, alive = 0;
    for (const m of this.squad.members) { if (m.dead || m.caged || m.grabbed) continue; alive++; if (m !== this && (m.sB === B || (m.goal && m.goal.B === B))) n++; }
    return n < (alive >= 4 ? 2 : 1);
  }
  // is one of the crew up in B (or on the way up) after somebody?
  _mateUp(B) { for (const m of this.squad.members) if (m !== this && !m.dead && !m.caged && m.state === 'combat' && (m.sB === B || (m.goal && m.goal.B === B))) return true; return false; }
  // a goal on the upper floor of B, as near (x, z) as a body can stand
  _upGoal(B, x, z, run) {
    const n = B.nav, A = n.area; toL(B, x, z, _g); let lx = Math.max(A[0], Math.min(A[1], _g[0])), lz = Math.max(A[2], Math.min(A[3], _g[1]));
    for (let k = 0; k < 2; k++) for (const b of n.walls) { if (!inBox(b, lx, lz)) continue; const a = lx - b[0], c = b[1] - lx, d = lz - b[2], e = b[3] - lz, m = Math.min(a, c, d, e); if (m === a) lx = b[0] - 0.05; else if (m === c) lx = b[1] + 0.05; else if (m === d) lz = b[2] - 0.05; else lz = b[3] + 0.05; }
    toW(B, lx, lz, _w); this.setGoal(_w.x, _w.z, run, B);
  }
  // the others come at the place from either side of the caller's line, not in a file behind them
  _callSquad(x, z, run, B) {
    let i = 0; for (const m of this.squad.members) { if (m === this || m.dead || m.puppet || m.caged || m.grabbed || m.callQ) continue; if (!(IDLE[m.state] || m.state === 'suspicious' || m.state === 'search')) continue; if (Math.hypot(m.pos.x - this.pos.x, m.pos.z - this.pos.z) > 50) continue;
      m.callQ = { x, z, run, side: (i % 2 ? 1 : -1) * (7 + 3 * (i >> 1)), t: 0.5 + Math.random() * 0.9, fx: this.pos.x, fz: this.pos.z, B }; i++; }
  }
  _flank(x, z, fx, fz, side) { const dx = x - fx, dz = z - fz, d = Math.hypot(dx, dz) || 1; return { x: x - dz / d * side, z: z + dx / d * side }; }
  // -> searching: check the spot, then the rooms and corners round it, and give up after a while
  _search(x, z, T, rad, B) {
    const sq = this.squad, now = this.raid.time; this.state = 'search'; this.sc = { x, z, r: rad, B: B && !B.razed ? B : null }; this.searchT = T; this.goal = null; this.path = null; this.t = 1.2 + Math.random(); this.scan0 = this.h.yaw; this.scanP = 0;
    if (this.lureAt && Math.hypot(this.lureAt.x - x, this.lureAt.z - z) < 8) { this.lureAt = null; if (!(sq.waryT > now + 90)) sq.fooled = (sq.fooled || 0) + 1; sq.waryT = now + 120; this.sc.r = 22; this.searchT = 20; this.barkT = 0; this.bark('decoy'); } // found the noisemaker: whoever threw it is near
  }
  // a noisemaker, an alarm, a flare. It works once on a crew; after that it only tells them somebody is about.
  _lure(x, z, B) { // B: it is making its noise upstairs in that building
    const sq = this.squad, now = this.raid.time, st = this.state; if (now - this.lureT < 15) return; this.lureT = now;
    if (!(sq.fooled > 0)) { if (st === 'investigate' && this.lureAt) return; this.sus = 1; this.heardAt = now; this.lkp = { x, z, t: now, err: 0, k: 'lure', B }; this.lureAt = { x, z }; if (IDLE[st]) this._suspect(x, z, 1 + Math.random() * 0.6, { do: 'inv', x, z, run: false, call: true, B }); else this._investigate(x, z, false, true, B); return; }
    sq.waryT = now + 120; if (IDLE[st]) { this.barkT = 0; this.bark('decoy2'); this.raid.audio.play('cloth_move', { pos: this.pos, max: 24, vol: 0.8 }); this._search(this.pos.x, this.pos.z, 9, 10); }
  }
  // gunfire (or a blast): they know the direction and roughly how far. What they do about it depends on who they are.
  _gunfire(k, x, z, d, H, src, ev) {
    const raid = this.raid, now = raid.time, st = this.state, sq = this.squad, uB = ev ? ev.B : null; if (st === 'flee' || st === 'wary') return;
    if (st === 'combat') { if (!this.vis && src && src === this.enemy) { this.lastSeen.set(x, ev ? ev.y : 0, z); this.strafeT = 0; } return; }
    const idx = Math.max(0, sq.members.indexOf(this)), side = (idx % 2 ? 1 : -1) * (5 + 3 * (idx >> 1));
    if (src && src.isRival && src.faction === this.faction) { // one of their own is shooting: go and help, from the side
      if (st === 'hide' || st === 'investigate' || now - this.shotAt < 3 || d > 90) return; this.shotAt = now; const at = src.enemy ? src.lastSeen : src.pos; const f = this._flank(at.x, at.z, this.pos.x, this.pos.z, side); this.sus = 1; this.lkp = { x: at.x, z: at.z, t: now, err: 6, k }; this._investigate(f.x, f.z, true, false); return; }
    const L = 1 - d / H, a = Math.atan2(x - this.pos.x, z - this.pos.z) + (Math.random() - 0.5) * 0.3 * (1 - L), ed = d * (1 + (Math.random() - 0.5) * 0.5 * (1 - L));
    const ex = this.pos.x + Math.sin(a) * ed, ez = this.pos.z + Math.cos(a) * ed; this.sus = Math.max(this.sus, 1.2); this.heardAt = now; this.lkp = { x: ex, z: ez, t: now, err: d * 0.25 * (1 - L), k, B: uB };
    if (now - this.shotAt < 2.5) { if (st === 'suspicious') { this.look.x = ex; this.look.z = ez; } return; } this.shotAt = now; // one decision per burst
    if (st === 'hide') return;
    const friend = src && src.isPlayer && ((src.scavRun && !sq.wronged) || ((this.truce || this.ally) && !this.hostile));
    let n = 0; for (const m of sq.members) if (!m.dead) n++;
    const close = k === 'shot' && d < H * 0.4, f = this._flank(ex, ez, this.pos.x, this.pos.z, side), fac = this.faction; let plan = null, wait = 1.2 + Math.random() * 0.8;
    if (friend) plan = null;
    else if (fac === 'reaver') { if (d < H * 0.85) { plan = { do: 'inv', x: f.x, z: f.z, run: close, B: uB }; wait = 0.5 + Math.random() * 0.4; } }
    else if (close) { if (n < 2 || this.hp < 45 || (fac === 'choir' && n < 3)) plan = { do: 'flee', x: ex, z: ez }; else { plan = { do: 'inv', x: f.x, z: f.z, run: false, cover: true, B: uB }; wait = (fac === 'choir' ? 3 : 1.4) + Math.random(); } }
    else if (d < H * 0.75 && fac !== 'choir' && n > 1 && Math.random() < this.F.greed * 0.6) plan = { do: 'inv', x: f.x, z: f.z, run: false, B: uB };
    if (plan) plan.bark = 'shots'; else if (!IDLE[st]) return; // far off, or none of their business: a look, no more
    if (st === 'investigate' || st === 'search') { if (plan && plan.do === 'inv') this._investigate(plan.x, plan.z, plan.run, false, plan.B); else if (plan) { this.bark('shots'); this.flee({ x: ex, z: ez }); } return; }
    this._suspect(ex, ez, wait, plan);
  }
  // a Tripod has found somebody. People are prey too: close, they run; further out they get down and keep still.
  _horn(T, d) {
    const st = this.state; if (st === 'flee' || !T || !T.pos) return;
    if (d < 75) { this.barkT = Math.min(this.barkT, 0); this.bark('machine'); this.flee(T.pos); }
    else if (st !== 'hide' && !(st === 'combat' && this.vis)) { this.prevState = 'roam'; this.state = 'hide'; this.t = 4 + Math.random() * 3; this.path = null; this.goal = null; this.enemy = null; this.barkT = Math.min(this.barkT, 0); this.bark('machine'); }
  }
  // Dace: the Magpie who keeps the books. She is tougher than her crew and she remembers.
  makeLeader() { this.leader = true; this.name = 'Dace'; this.hp += 60; this.skill += 0.15; const rep = this.raid.rep; if (rep <= -3) for (const m of this.squad.members) m.judged = true; else if (rep >= 3) { for (const m of this.squad.members) { m.truce = true; m.judged = false; } this.squad.hailed = true; } }
  // the player lowers their weapon and calls out. One chance per crew.
  hailedBy(p) {
    const raid = this.raid, sq = this.squad; if (sq.hailed || this.dead) return; sq.hailed = true; raid.noise(p.pos, 22, 0.3, p);
    let near = false; for (const T of raid.tripods) if (T.state !== 'dead' && Math.hypot(T.pos.x - this.pos.x, T.pos.z - this.pos.z) < 95) near = true;
    let ch = this.faction === 'magpie' ? 0.7 + raid.rep * 0.06 : this.faction === 'choir' ? 0.4 : 0; if (ch > 0 && near) ch += 0.25; if (p.hp < 45 && this.faction !== 'magpie') ch -= 0.15;
    if (Math.random() < ch) { for (const m of sq.members) { m.truce = true; m.hostile = false; m.judged = false; m.aimedT = 0; if (near) { m.ally = true; m.allyT = 75; } if (m.state === 'wary') { m.state = 'roam'; m.t = 1; } } this.barkT = 0; this.bark('truce'); raid.toast(near ? 'The ' + this.F.n + ' lower their guns. While that thing is close, they are with you.' : 'The ' + this.F.n + ' lower their guns. Walk up to trade.'); raid.audio.play('radio_blip', { vol: 0.6 }); }
    else { for (const m of sq.members) { m.hostile = true; m.judged = true; } this.barkT = 0; this.bark('hostile'); raid.toast(this.faction === 'reaver' ? 'Reavers do not talk.' : 'They are not interested in talking.'); }
  }
  makeFriend(bark) { for (const m of this.squad.members) { if (m.dead) continue; m.truce = true; m.hostile = false; m.judged = false; m.enemy = m.enemy && m.enemy.isPlayer ? null : m.enemy; if (m.state === 'combat' && !m.enemy) { m.state = 'roam'; m.t = 1; } } this.squad.hailed = true; this.barkT = 0; this.bark(bark); }
  // what this one will swap, decided the first time someone asks
  offers() { if (this.stock) return this.stock; const pool = this.faction === 'choir' ? ['bandage', 'water', 'food', 'smoke', 'a12', 'medkit'] : ['bandage', 'a9', 'a556', 'a12', 'decoy', 'smoke', 'medkit', 'food', 'water', 'stim', 'emp']; const out = []; const used = new Set(); let guard = 0; while (out.length < 3 && guard++ < 40) { const id = pickOf(pool); if (used.has(id) || !ITEMS[id] || (id === 'emp' && Math.random() < 0.7)) continue; used.add(id); const st = ITEMS[id].stack || 1; out.push({ id, n: st >= 20 ? 12 + Math.floor(Math.random() * 12) : 1 + (st > 1 && Math.random() < 0.4 ? 1 : 0) }); } this.stock = out; return out; }
  cage(T) { this.grabbed = null; this.sB = null; this.caged = T; this.h.root.visible = false; this.pos.y = 400; this.raid.hud.unbark(this); this.enemy = null; this.path = null; this.goal = null; }
  uncage(pos) { this.caged = null; this.sB = null; this.pos.set(pos.x + (Math.random() - 0.5) * 2, Math.max(1, pos.y), pos.z + (Math.random() - 0.5) * 2); this.vy = 0; this.fallFrom = 3; this.h.root.visible = true; this.hostile = false; }
  bark(kind) { if (this.barkT > 0 || this.dead) return; const list = this.F.barks[kind] || (EARS[this.faction] || EARS.scav)[kind]; if (!list || !list.length) return; this.barkT = 5 + Math.random() * 4; this.raid.hud.bark(this, pickOf(list)); }
  setGoal(x, z, run, B) { this.goal = B ? { x, z, B } : { x, z }; this.run = run; this.path = null; this.pathT = 0; } // B: the goal is on the upper floor of that building
  takeDamage(d, info = {}) {
    if (this.dead || this.puppet) return; this.hp -= d; this.h.flinch();
    if (info.from && info.from.isPlayer) { const pl = info.from; if (!this.hostile && !this.squad.wronged) { this.squad.wronged = true; if (this.truce && this.faction === 'magpie') this.raid.repEv.broke++; } this.ally = false; this.hostile = true; this.truce = false; this.enemy = pl; this.lastSeen.copy(pl.pos); this.seenT = 0; if (this.state !== 'flee') this.state = 'combat'; for (const m of this.squad.members) if (!m.dead && m !== this) { m.hostile = true; m.truce = false; m.ally = false; if (m.state !== 'combat' && m.state !== 'flee') { m.enemy = pl; m.lastSeen.copy(pl.pos); m.state = 'combat'; } } }
    else if (info.from && info.from.isRival && info.from.faction !== this.faction) { this.enemy = info.from; this.lastSeen.copy(info.from.pos); if (this.state !== 'flee') this.state = 'combat'; }
    else if (info.type === 'beam' || info.type === 'heat' || info.type === 'stomp') this.flee(info.from ? info.from.pos : this.pos);
    if (this.hp <= 0) this.die(info);
    else if (this.hp < 28 && this.state === 'combat' && Math.random() < 0.5) this.flee(this.enemy ? this.enemy.pos : this.pos);
  }
  die(info) {
    this.dead = true; this.h.die(); const raid = this.raid; raid.hud.unbark(this);
    const items = rollLoot(Math.random, 'body', 1 + raid.tier * 0.3); items.unshift({ id: this.wdef.item, n: 1 }); items.push({ id: this.wdef.ammo, n: Math.floor(this.wdef.mag * (0.5 + Math.random())) });
    if (this.carry) for (const c of this.carry) items.push(c);
    raid.dropLoot(this.pos.x, this.pos.z, 'body', items, this.name + ' — ' + this.F.n, this.sB && this.pos.y > 0.5 ? { y: this.pos.y } : undefined);
    raid.onRivalDeath(this, info);
  }
  dropped() { this.grabbed = null; this.sB = null; this.fallFrom = this.pos.y; this.vy = 0; }
  // lifted into a collector's basket: no body, no pack left behind
  taken() { if (this.dead) return; this.grabbed = null; this.dead = true; this.gone = true; this.h.root.visible = false; this.raid.hud.unbark(this); this.raid.onRivalTaken(this); }
  flee(fromPos) { if (this.dead) return; this.state = 'flee'; this.fleeT = 9 + Math.random() * 5; const a = Math.atan2(this.pos.x - fromPos.x, this.pos.z - fromPos.z) + (Math.random() - 0.5); const W = this.raid.world; const x = THREE.MathUtils.clamp(this.pos.x + Math.sin(a) * 55, -W.half + 5, W.half - 5), z = THREE.MathUtils.clamp(this.pos.z + Math.cos(a) * 55, W.waterZ + 5, W.half - 5); this.setGoal(x, z, true); this.bark('flee'); this.crouch = false; }

  canSee(tg, range) {
    if (!tg || tg.dead || tg.downed || tg.caged || tg.concealed) return false; const X = this.raid.x; range *= X.sightMul; const dx = tg.pos.x - this.pos.x, dz = tg.pos.z - this.pos.z; const d = Math.hypot(dx, dz); const r = range * (tg.crouch ? 0.5 : 1) * (this.raid.darkMul); if (d > r) return false;
    if (d > (tg.crouch && this.enemy !== tg ? 0.9 : 5)) { /* nobody has eyes in the back of their head: someone crouched behind them is for their ears to find */ const f = (Math.sin(this.h.yaw) * dx + Math.cos(this.h.yaw) * dz) / d; if (f < 0.25 && !(tg.lit)) return false; }
    if (X.clouds.length && X.blocks(this.pos.x, this.pos.y + 1.5, this.pos.z, tg.pos.x, tg.pos.y + 1.2, tg.pos.z)) return false;
    return this.raid.world.los(this.pos.x, this.h.eyeY(), this.pos.z, tg.pos.x, tg.pos.y + (tg.crouch ? 0.8 : 1.4), tg.pos.z);
  }

  update(dt) {
    const raid = this.raid, W = raid.world, p = raid.nearestPlayer(this.pos), h = this.h;
    if (this.puppet) { this._net(dt); return; }
    if (this.dead) { h.update(dt); return; }
    if (this.caged) return;
    if (this.grabbed) { this.sB = null; h.speed = 0; h.crouch = false; h.yaw += dt * 2; this.speedNow = 0; h.update(dt); return; }
    if (this.sB && this.sB.razed) this.sB = null; // the house came down under them
    if (this.pos.y > 0.01 && !this.sB) { this.vy = (this.vy || 0) - 24 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= 0) { const hh = this.fallFrom || 0; this.pos.y = 0; this.vy = 0; this.takeDamage(Math.max(0, (hh - 2.5) * 5), { type: 'fall' }); if (!this.dead) this.flee(this.pos); } h.update(dt); return; }
    this.t -= dt; this.barkT -= dt; this.fireCd -= dt; this.percT -= dt;
    // a crewmate called: go, a moment later, to one side of where they are heading
    if (this.callQ) { const c = this.callQ; c.t -= dt; if (c.t <= 0) { this.callQ = null; if (IDLE[this.state] || this.state === 'suspicious' || this.state === 'search') { const f = this._flank(c.x, c.z, c.fx, c.fz, c.side); this.sus = Math.max(this.sus, 0.8); if (!this.lkp || raid.time - this.lkp.t > 2) this.lkp = { x: c.x, z: c.z, t: raid.time, err: 5, k: 'call' }; this._investigate(f.x, f.z, c.run, false, c.B); this.inv.x = c.x; this.inv.z = c.z; } } }
    // ---------- perception (throttled)
    if (this.percT <= 0) {
      this.percT = 0.22 + Math.random() * 0.1; this.indoor = W.isIndoor(this.pos.x, this.pos.z);
      // tripod fear
      let danger = null, dd = 1e9; for (const T of raid.tripods) { if (T.state === 'dead' || T.state === 'stunned') continue; const d = Math.hypot(T.pos.x - this.pos.x, T.pos.z - this.pos.z); if (d < dd) { dd = d; danger = T; } } this.dangerD = dd;
      if (danger) { if ((danger.target === this && danger.state === 'hunt') || (danger.state === 'hunt' && dd < 50)) { if (this.state !== 'flee') this.flee(danger.pos); } else if (dd < 42 && this.state !== 'combat' && this.state !== 'flee' && this.state !== 'hide') { this.prevState = this.state; this.state = 'hide'; this.t = 4; this.path = null; this.goal = null; } }
      // enemies
      const pSeen = this.canSee(p, 46) && !(p.scavRun && !this.squad.wronged); // a runner dressed as one of theirs passes, until they shoot
      if (this.sus > 0 && raid.time - this.heardAt > 1.5) this.sus = Math.max(0, this.sus - 0.03); /* about 0.1 a second: a single faint sound is forgotten in a few */
      if (this.allyT > 0) { this.allyT -= 0.27; if (this.allyT <= 0) this.ally = false; }
      // a crew that has lowered its guns will shoot at a collector that has hold of you
      if ((this.truce || this.ally) && !this.hostile && this.state !== 'flee' && this.state !== 'assist') for (const T of raid.tripods) { if (T.tents && T.state !== 'dead' && T.grab.mode === 'lift' && T.grab.who && T.grab.who.isPlayer && Math.hypot(T.pos.x - this.pos.x, T.pos.z - this.pos.z) < 75) { this.state = 'assist'; this.aidT = T; this.t = 9; this.path = null; this.goal = null; this.react = 0.4; this.barkT = 0; this.bark('aid'); break; } }
      if (pSeen && this.leader && !this.spoke && !raid.tutorial) { this.spoke = true; const L = DACE_LINES[raid.rep >= 3 ? 'good' : raid.rep <= -3 ? 'bad' : 'neutral']; raid.radio([['magpie', pickOf(L)]]); }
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
        if (this.goal && this._arrived(2.2)) { this.goal = null; if (this.lootTarget && (!this.lootTarget.opened || this.lootTarget.pb) && Math.hypot(this.lootTarget.x - this.pos.x, this.lootTarget.z - this.pos.z) < 3.5) { this.state = 'loot'; this.lootT = 3.5 + Math.random() * 2; this.bark('loot'); } else { this.t = 2 + Math.random() * 5; this.lootTarget = null; } }
        break; }
      case 'loot': { this.crouch = true; this.lootT -= dt; if (this.lootTarget) face = this.lootTarget; if (this.lootT <= 0) { const c = this.lootTarget; if (c && (!c.opened || c.pb) && !c.quest) { const take = c.items.splice(0, Math.ceil(c.items.length * 0.7)); this.carry = (this.carry || []).concat(take); c.rifled = true; if (raid.coop) raid.coop.sendLoot(c); raid.noise(this.pos, 8, 0.2, this); } this.lootTarget = null; this.state = 'roam'; this.t = 0.5; } break; }
      case 'suspicious': { // stopped dead; after a beat the head and body come round to the sound
        if (this.t < this.t0 - 0.45) face = this.look; if (this.plan && this.plan.cover) { this.crouch = true; this.h.alert = true; }
        if (this.t <= 0) { const pl = this.plan; this.plan = null;
          if (pl && pl.do === 'flee') this.flee(pl);
          else if (pl && pl.do === 'inv') this._investigate(pl.x, pl.z, pl.run, !!pl.call, pl.B);
          else if (this.sus >= 0.5 && this.lkp && raid.time - this.lkp.t < 8) this._investigate(this.lkp.x, this.lkp.z, false, true, this.lkp.B);
          else { this.state = 'roam'; this.t = 0.4; } }
        break; }
      case 'investigate': { // going to look, weapon up
        this.h.alert = true; this.invT -= dt; speed = this.run ? 4.2 : 2.3;
        if (!this.goal || this.invT <= 0 || this._arrived(2.5)) { this.goal = null; const q = this.lkp && raid.time - this.lkp.t < 3 ? this.lkp : this.inv; this._search(q.x, q.z, 12 + Math.random() * 8, 10, q.B || this.inv.B); }
        break; }
      case 'search': { // at the place: stand and sweep, then try the rooms and corners round it
        this.h.alert = true; this.searchT -= dt; speed = 2.1; const c = this.sc;
        if (this.goal) { if (this._arrived(1.8)) { this.goal = null; this.t = 1.3 + Math.random() * 1.6; this.scan0 = h.yaw; this.scanP = 0; } }
        else { this.scanP += dt; const a = this.scan0 + Math.sin(this.scanP * 1.5) * 1.15; _look.x = this.pos.x + Math.sin(a) * 6; _look.y = this.pos.y + 0.2; _look.z = this.pos.z + Math.cos(a) * 6; face = _look;
          if (this.searchT <= 0) { this.state = 'roam'; this.t = 1 + Math.random() * 2; this.sus = Math.min(this.sus, 0.25); this.lureAt = null; this.barkT = Math.min(this.barkT, 0); this.bark('lost'); }
          else if (this.t <= 0) { let best = null, ib = null; for (let i = 0; i < 3; i++) { const a2 = Math.random() * 6.283, r = 3 + Math.random() * (c.r - 3); const f = W.nearestFree(c.x + Math.sin(a2) * r, c.z + Math.cos(a2) * r); if (!f) continue; best = f; ib = W.isIndoor(f[0], f[1]); if (ib) break; }
            // the rooms upstairs: when that is where it came from, and now and then in any house with a flight of stairs
            let uB = c.B && !c.B.razed ? c.B : null; if (!uB && ib && ib.b && ib.b.nav && !ib.b.razed && Math.random() < 0.3) uB = ib.b;
            if (uB && this._mayClimb(uB)) { const q = pickOf(W.stairsOf(uB).rooms); this._upGoal(uB, q[0] + (Math.random() - 0.5), q[1] + (Math.random() - 0.5), false); } else if (best) this.setGoal(best[0], best[1], false); this.t = 1; } }
        break; }
      case 'wary': { face = p; this.h.alert = true; const d = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z); if (d < 12 && !this.goal) { const a = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z); this.setGoal(this.pos.x + Math.sin(a) * 8, this.pos.z + Math.cos(a) * 8, false); } speed = 1.8; if (this.goal && this._arrived(1.5)) this.goal = null; if (this.t <= 0 || raid.time - (this.lastSeenPlayer || 0) > 4) { this.state = 'roam'; this.t = 0.5; this.goal = null; } break; }
      case 'hide': { this.crouch = true; if (this.t <= 0 && this.dangerD < 46) this.t = 1; /* stay down while the machine is still close */ if (this.t <= 0) { this.state = this.prevState === 'loot' ? 'roam' : (this.prevState || 'roam'); if (this.state === 'hide') this.state = 'roam'; this.t = 1; if (LISTENING[this.state]) { if (this.lkp) this._search(this.lkp.x, this.lkp.z, 8, 10); else this.state = 'roam'; } } break; }
      case 'assist': { const T = this.aidT; if (!T || T.state === 'dead' || T.grab.mode !== 'lift' || this.t <= 0) { this.state = 'roam'; this.t = 1; this.aidT = null; break; } this.h.alert = true; const tip = T.grab.tent.tip; _aid.pos.set(tip.x, tip.y - 1.15, tip.z); face = _aid; this.react -= dt; this.burstCd -= dt;
        if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) this.mag = this.wdef.mag; } else if (this.burst > 0 && this.fireCd <= 0) this._shoot(_aid, 30); else if (this.burst <= 0 && this.burstCd <= 0 && this.react <= 0) { this.burst = this.wdef.auto ? 4 : 1; this.burstCd = 0.5; }
        break; }
      case 'flee': { speed = 5.6; this.fleeT -= dt; if (this._arrived(3) || this.fleeT <= 0) { this.state = 'roam'; this.goal = null; this.t = 2; this.enemy = null; } break; }
      case 'combat': {
        const e = this.enemy; if (!e) { this.state = 'roam'; break; } this.h.alert = true; face = this.seenT < 2.5 ? e : this.lastSeen;
        const d = Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z); const ideal = this.wdef.range < 40 ? 10 : this.wdef.zoom ? 32 : 19;
        this.strafeT -= dt;
        const ls = this.lastSeen, uB = ls.y > 1.2 ? W.storeyAt(ls.x, ls.z, ls.y) : null; // they were last seen upstairs in that house
        let eB = this.vis && e.pos.y > 1.2 && !e.dead ? W.storeyAt(e.pos.x, e.pos.z, e.pos.y) : null; if (eB && (!eB.nav || eB.razed)) eB = null; if (eB && !(this.sB === eB && this.pos.y > 1.2)) this.pushT = (this.pushT || 0) + dt; else if (!uB) this.pushT = 0;
        if (!this.vis || this.seenT > 1.2) { if (!this.goal || this.strafeT <= 0) { this.strafeT = 2.5;
            if (!uB) this.setGoal(ls.x + (Math.random() - 0.5) * 6, ls.z + (Math.random() - 0.5) * 6, true);
            else if (this._mayClimb(uB)) this._upGoal(uB, ls.x + (Math.random() - 0.5) * 3, ls.z + (Math.random() - 0.5) * 3, true); // up after them
            else { const S = W.stairsOf(uB), f = W.nearestFree(S.foot[0] + (Math.random() - 0.5) * 7, S.foot[1] + (Math.random() - 0.5) * 7) || S.foot; this.setGoal(f[0], f[1], Math.hypot(f[0] - this.pos.x, f[1] - this.pos.z) > 8); this.strafeT = 4 + Math.random() * 3; } } // somebody else has the stairs: hold the bottom of them
          speed = 4.2; if (this.seenT > (uB && this._mateUp(uB) ? 50 : 14)) { /* the ones at the bottom of the stairs wait for the one who went up */ this.enemy = null; this.lkp = { x: ls.x, z: ls.z, t: raid.time, err: 6, k: 'seen', B: uB }; this.sus = 0.6; this._search(ls.x, ls.z, 12 + Math.random() * 6, 13, uB); break; } /* lost them: look round where they were last, then stand down */ }
        else if (this.sB && this.pos.y > 1.2) { // upstairs with them in sight: fight from this floor instead of backing off to a range that is out in the street
          if (this.strafeT <= 0) { this.strafeT = 1.4 + Math.random() * 2.2; const B = this.sB; if (!(e.pos.y > 1.2 && W.storeyAt(e.pos.x, e.pos.z, e.pos.y) === B)) this.goal = null; else if (this.pos.y > W.stairsOf(B).y - 0.3) this._upGoal(B, this.pos.x + (Math.random() - 0.5) * 5, this.pos.z + (Math.random() - 0.5) * 5, false); if (Math.random() < 0.3) this.crouchT = 1.5; } }
        else if (eB && this.pushT > 2.5 + (1 - this.skill) * 3 && !this.wdef.zoom && this._mayClimb(eB)) { // they are up at a window and not coming down: the one whose job it is goes in after them, the rest keep the window busy
          if (!this.goal || this.goal.B !== eB || this.strafeT <= 0) { this.strafeT = 2.5; this._upGoal(eB, e.pos.x + (Math.random() - 0.5) * 2, e.pos.z + (Math.random() - 0.5) * 2, true); } }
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
    if (this.goal && this.goal.B && this.goal.B.razed) this.goal = null;
    if (this.sB) moved = this._stairs(dt, speed, face);
    else if (this.goal && speed > 0) {
      // a goal upstairs: the walk grid takes them to the foot of the stairs, and from there it is _stairs()
      const gB = this.goal.B, S = gB ? W.stairsOf(gB) : null, gx = S ? S.foot[0] : this.goal.x, gz = S ? S.foot[1] : this.goal.z;
      if (S && Math.hypot(gx - this.pos.x, gz - this.pos.z) < 0.6) { this.sB = gB; this.path = null; this.lastPos = null; }
      else if (!this.path) { this.pathT -= dt; if (this.pathT <= 0 && raid.pathBudget > 0) { raid.pathBudget--; this.path = W.findPath(this.pos.x, this.pos.z, gx, gz); this.pi = 0; this.pathT = 1.2; if (!this.path) { this.goal = null; this.t = 1; } } }
      if (this.path) {
        let wp = this.path[this.pi]; let dx = wp.x - this.pos.x, dz = wp.z - this.pos.z; let d = Math.hypot(dx, dz);
        // reaching a waypoint carries straight on to the next one: no one-frame halt
        if (d < 0.5) { this.pi++; if (this.pi >= this.path.length) { this.path = null; if (!gB) this.arrivedFlag = true; else if (Math.hypot(gx - this.pos.x, gz - this.pos.z) < 2) { this.sB = gB; this.lastPos = null; } } else { wp = this.path[this.pi]; dx = wp.x - this.pos.x; dz = wp.z - this.pos.z; d = Math.hypot(dx, dz); } }
        if (this.path && d >= 0.05) { const sp = this.crouch ? 1.5 : speed; this.pos.x += dx / d * sp * dt; this.pos.z += dz / d * sp * dt; moved = sp; if (!face) { const want = Math.atan2(dx, dz); let dy = want - h.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); h.yaw += dy * Math.min(1, dt * 8); } else { const fwd = Math.sin(h.yaw) * dx + Math.cos(h.yaw) * dz; h.reverse = fwd < -0.2 * d; } }
        this.stuckT = (this.stuckT || 0) + dt; if (this.stuckT > 1) { if (this.lastPos && this.lastPos.distanceTo(this.pos) < 0.25 && moved > 0) { this.path = null; this.pathT = 0.2; } this.lastPos = (this.lastPos || new THREE.Vector3()).copy(this.pos); this.stuckT = 0; }
      }
    }
    if (!moved) h.reverse = false;
    const cx = this.pos.x, cz = this.pos.z; if (this.sB) W.walk(this.pos, h.radius, 1.7, dt); else W.collide(this.pos, h.radius, 0, 1.7);
    { const ex = this.pos.x - cx, ez = this.pos.z - cz, ed = Math.hypot(ex, ez); if (ed > 0.3) { this.pos.x = cx + ex / ed * 0.3; this.pos.z = cz + ez / ed * 0.3; } } // shouldered out of something over a few frames, never snapped out of it in one
    if (raid.ow) raid.ow.keepOut(this);
    if (face) { const fp = face.pos || face; const want = Math.atan2(fp.x - this.pos.x, fp.z - this.pos.z); let dy = want - h.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); h.yaw += dy * Math.min(1, dt * 7); const dd = Math.hypot(fp.x - this.pos.x, fp.z - this.pos.z); h.pitch = Math.atan2((fp.y === undefined ? 0 : fp.y - this.pos.y) - 0.2, dd || 1); } else h.pitch = 0;
    this.speedNow = moved; h.speed += (moved - h.speed) * Math.min(1, dt * 10); if (h.speed < 0.05) h.speed = 0; h.crouch = this.crouch; h.aiming = this.h.alert;
    // footsteps the player can hear
    if (moved > 0.3) { this.stepD = (this.stepD || 0) + moved * dt; if (this.stepD > 1.6) { this.stepD = 0; raid.audio.play('step_concrete', { pos: this.pos, max: 26, vol: 0.5 }); } }
    const lp = raid.player; const dp = Math.hypot(lp.pos.x - this.pos.x, lp.pos.z - this.pos.z); h.root.visible = dp < 170;
    if (dp < 170) h.update(dt);
  }
  _net(dt) { // guest side: follow the host
    const s = this.netS, h = this.h, raid = this.raid; if (!s) { h.update(dt); return; }
    if (s[4] & 8) { if (!this.gone) { this.gone = true; this.dead = true; h.root.visible = false; raid.hud.unbark(this); } return; }
    if (this.gone) { this.gone = false; this.dead = false; this.pos.set(s[1], 0, s[2]); }
    if (s[4] & 4) { if (!this.dead) { this.dead = true; h.die(); raid.hud.unbark(this); } h.update(dt); return; }
    this.pos.y += ((+s[6] || 0) - this.pos.y) * Math.min(1, dt * 8); // carried, falling, or on an upper floor; a row without it is on the ground
    const dx = s[1] - this.pos.x, dz = s[2] - this.pos.z; if (dx * dx + dz * dz > 225) { this.pos.x = s[1]; this.pos.z = s[2]; } else { const k = Math.min(1, dt * 8); this.pos.x += dx * k; this.pos.z += dz * k; }
    let dy = s[3] - h.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); h.yaw += dy * Math.min(1, dt * 10);
    this.crouch = !!(s[4] & 1); h.alert = !!(s[4] & 2); h.aiming = h.alert; h.crouch = this.crouch; h.speed += (s[5] - h.speed) * Math.min(1, dt * 10); if (h.speed < 0.05) h.speed = 0; this.speedNow = s[5];
    const lp = raid.player; const dp = Math.hypot(lp.pos.x - this.pos.x, lp.pos.z - this.pos.z); h.root.visible = dp < 170; if (dp < 170) h.update(dt);
    if (s[5] > 0.3 && dp < 26) { this.stepD = (this.stepD || 0) + s[5] * dt; if (this.stepD > 1.6) { this.stepD = 0; raid.audio.play('step_concrete', { pos: this.pos, max: 26, vol: 0.5 }); } }
  }
  // what the host tells guests about this one each tick (coop.js): [i, x, z, yaw, flags, speed] and a height when it is off the ground
  netRow(i) {
    const v = this, r1 = (n) => Math.round(n * 10) / 10, r2 = (n) => Math.round(n * 100) / 100;
    if (v.dead) return [i, 0, 0, 0, v.gone ? 12 : 4, 0]; if (v.caged) return [i, r1(v.caged.pos.x), r1(v.caged.pos.z), 0, 8, 0];
    if (v.grabbed) return [i, r1(v.pos.x), r1(v.pos.z), r2(v.h.yaw), 16, 0, r1(v.pos.y)];
    const a = [i, r1(v.pos.x), r1(v.pos.z), r2(v.h.yaw), (v.crouch ? 1 : 0) | (v.h.alert ? 2 : 0), r1(v.speedNow)]; if (v.pos.y > 0.05) a.push(r2(v.pos.y)); return a;
  }
  // Getting about a house with an upper floor (this.sB). On the ground: to the bottom of the ramp and up it. Upstairs:
  // straight for the goal, or along the building's chain of points when a wall or the stairwell is in the way. A goal
  // that is not upstairs here means back to the landing, down the ramp, and out onto the walk grid again.
  _stairs(dt, speed, face) {
    const W = this.raid.world, B = this.sB, n = B.nav, S = W.stairsOf(B), g = this.goal, h = this.h, pos = this.pos;
    toL(B, pos.x, pos.z, _l); const lx = _l[0], lz = _l[1], R = n.ramp, C0 = n.chain[0];
    const onRamp = lx > R[0] && lx < R[1] && lz > R[2] && lz < R[3] && (lz < n.well || pos.y < S.y - 1), up = !onRamp && pos.y > S.y - 0.3;
    if (!g) { if (!onRamp && !up && pos.y < B.y + 0.02) this._offStairs(B); return 0; } // nothing to do on the ground floor: back on the grid
    let tx, tz;
    if (g.B === B) { // going up, or about the upper floor
      if (up) { toL(B, g.x, g.z, _g); routeUp(n, lx, lz, _g[0], _g[1], _t); toW(B, _t[0], _t[1], _w); tx = _w.x; tz = _w.z; }
      else if (onRamp) { tx = S.top[0]; tz = S.top[1]; }
      else { const db = Math.hypot(S.base[0] - pos.x, S.base[1] - pos.z); if (db > 3.5) { this._offStairs(B); return 0; } if (db < 0.25) { tx = S.top[0]; tz = S.top[1]; } else if (db > Math.hypot(S.base[0] - S.foot[0], S.base[1] - S.foot[1]) + 0.25) { tx = S.foot[0]; tz = S.foot[1]; } else { tx = S.base[0]; tz = S.base[1]; } }
    } else if (up) { // down: to the landing, then square on to the flight
      if (lz < R[2] + 0.1 && lx > R[0] && lx < R[1] && Math.abs(lx - C0[0]) < 0.2) { tx = S.base[0]; tz = S.base[1]; } else { routeUp(n, lx, lz, C0[0], C0[1], _t); toW(B, _t[0], _t[1], _w); tx = _w.x; tz = _w.z; }
    } else if (onRamp) { tx = S.base[0]; tz = S.base[1]; }
    else { tx = S.foot[0]; tz = S.foot[1]; if (Math.hypot(tx - pos.x, tz - pos.z) < 0.45 || Math.hypot(S.base[0] - pos.x, S.base[1] - pos.z) > 1.6) { this._offStairs(B); return 0; } }
    if (speed <= 0) return 0;
    const dx = tx - pos.x, dz = tz - pos.z, d = Math.hypot(dx, dz); if (d < 0.04) return 0;
    const sp = this.crouch ? 1.5 : speed, st = Math.min(d, sp * dt); pos.x += dx / d * st; pos.z += dz / d * st;
    if (!face) { const want = Math.atan2(dx, dz); let dy = want - h.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); h.yaw += dy * Math.min(1, dt * 8); } else { const fwd = Math.sin(h.yaw) * dx + Math.cos(h.yaw) * dz; h.reverse = fwd < -0.2 * d; }
    // wedged for a couple of seconds: give the goal up and let whatever they are doing choose another
    this.stuckT = (this.stuckT || 0) + dt; if (this.stuckT > 2) { if (this.lastPos && this.lastPos.distanceTo(pos) < 0.2) { this.goal = null; this.t = Math.max(this.t, 0.5); } this.lastPos = (this.lastPos || new THREE.Vector3()).copy(pos); this.stuckT = 0; }
    return sp;
  }
  _offStairs(B) { if (this.pos.y < B.y + 0.1) this.pos.y = 0; this.sB = null; this.path = null; this.pathT = 0; this.lastPos = null; }
  _arrived(r) { if (!this.goal) return true; if (this.goal.B) { if (this.sB !== this.goal.B || this.pos.y < this.raid.world.stairsOf(this.sB).y - 0.3) return false; r = Math.min(r, 1.6); } else if (this.sB && this.pos.y > 1) return false; /* not on the same floor yet */ if (this.arrivedFlag) { this.arrivedFlag = false; return true; } return Math.hypot(this.goal.x - this.pos.x, this.goal.z - this.pos.z) < r; }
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

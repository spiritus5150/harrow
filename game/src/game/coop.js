// Two-player co-op. The host simulates Tripods, drones, rivals and the clock; the guest renders them as
// puppets from the host's snapshots and reports its own actions. Each player owns their own body, pack and health.
import * as THREE from 'three';
import { Human } from './character.js';
import { playerOutfit } from './civilian.js';
import { Tripod, Drone } from './tripod.js';
import { Rival } from './rivals.js';
import { WEAPONS, ITEMS } from './data.js';
import { BOSSES } from './opendata.js';
import { bagCount } from './inv.js';
import { knifeClaim } from './knife.js';
import { pageShow } from './story.js';

const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
const T_STATES = ['patrol', 'investigate', 'search', 'hunt', 'stunned', 'dead'], T_ATT = ['idle', 'charge', 'fire'];
const lerpAng = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

const MAXP = 16; // most players any raid can hold (story co-op: 4, open world: 16)
const TINTS = [[0.55, 0.62, 0.5], [0.62, 0.52, 0.44], [0.46, 0.54, 0.64], [0.6, 0.58, 0.42]];

// Another player, as seen from this machine.
export class RemotePlayer {
  constructor(raid, peer, n) {
    this.raid = raid; this.peer = peer; this.isPlayer = true; this.remote = true; this.name = 'Runner';
    this.h = new Human(raid.gfx.scene, { tint: raid.ow ? raid.ow.tintOf(peer) : TINTS[n % TINTS.length], outfit: playerOutfit(raid.mission, 'peer' + n, (raid.mission && raid.mission.outfitTint) || TINTS[n % TINTS.length]) }); this.pos = this.h.pos; this.pos.copy(raid.player.pos); this.pos.x += 1.2 + n * 0.8;
    this.net = null; this.crouch = false; this.dead = false; this.downed = false; this.indoor = null; this.speedNow = 0; this.lit = false; this.hp = 100; this.maxHp = 100; this.bag = []; this.camYaw = 0;
    this.detect = 0; this.seenBy = null; this.flags = {}; this.stats = { kills: 0 }; this.q = 0; this.weaponId = null; this.pend = {}; this.pendT = 0; this.first = true; this.miss = 0; this.hostFlag = false; this.deadSeen = false;
  }
  apply(a) { // [x,y,z,yaw,pitch,flags,speed,weapon,hp,maxHp,quest]
    if (!Array.isArray(a) || a.length < 11) return; for (let i = 0; i < 7; i++) if (typeof a[i] !== 'number' || !isFinite(a[i])) return;
    this.net = a; if (this.first) { this.pos.set(a[0], a[1], a[2]); this.h.yaw = a[3]; this.first = false; }
    const f = a[5]; this.crouch = !!(f & 1); this.h.aiming = !!(f & 2); this.downed = !!(f & 4); this.dead = !!(f & 8); this.lit = !!(f & 16); this.safe = !!(f & 256); this.inWeed = !!(f & 512); this.fireHeld = !!(f & 1024); this.concealed = !!(f & 64) || this.inWeed || this.safe; this.cagedNet = !!(f & 128); if (this.dead) this.caged = null; this.indoor = (f & 32) ? this.raid.world.isIndoor(a[0], a[2]) : null;
    this.speedNow = a[6]; this.hp = +a[8] || 0; this.maxHp = +a[9] || 100; this.camYaw = a[3]; { const q = a[11] === undefined || a[11] === this.raid.stepI ? +a[10] || 0 : 0; /* (what they hold for the step I am on: a count of the last step's things is not one of this step's) */ if (q !== this.q) { this.q = q; const st = this.raid.currentStep(); if (st && st.type === 'collect') this.raid._checkSteps(); } }
    const w = typeof a[7] === 'string' && WEAPONS[a[7]] ? a[7] : null; if (w !== this.weaponId) { this.weaponId = w; this.h.setWeapon(w); }
  }
  // Damage decided on the host (rival bullets) is forwarded to the owning player in small batches.
  takeDamage(d, info = {}) { if (!this.raid.coop.isHost || this.dead || this.downed) return; const k = info.type || 'bullet'; const p = this.pend[k] || (this.pend[k] = { d: 0, x: 0, z: 0, n: '' }); p.d += d; if (info.from && info.from.pos) { p.x = info.from.pos.x; p.z = info.from.pos.z; p.n = info.from.isRival ? `${info.from.name} of the ${info.from.F.n}` : ''; } }
  update(dt) {
    const a = this.net, h = this.h; if (!a) return;
    const k = Math.min(1, dt * 12); const dx = a[0] - this.pos.x, dz = a[2] - this.pos.z; if (dx * dx + dz * dz > 400) this.pos.set(a[0], a[1], a[2]); else { this.pos.x += dx * k; this.pos.y += (a[1] - this.pos.y) * k; this.pos.z += dz * k; }
    h.yaw = lerpAng(h.yaw, a[3], k); h.pitch = a[4]; { const sp = this.downed ? 0 : a[6]; h.speed += (sp - h.speed) * Math.min(1, dt * 10); if (h.speed < 0.05) h.speed = 0; } h.crouch = this.crouch || this.downed; h.sprint = a[6] > 5.4; h.downed = this.downed; h.alert = h.aiming;
    if (this.dead && !h.dead) h.die(); else if (!this.dead && h.dead) { h.revive(); this.deadSeen = false; this.pos.set(a[0], a[1], a[2]); }
    const lp = this.raid.player.pos, far = (lp.x - this.pos.x) ** 2 + (lp.z - this.pos.z) ** 2 > 28900; if (!far) h.update(dt); const D = this.raid.dir; h.root.visible = !far && !(a[5] & 192) && !(D && D.cs && D.cs.hidePlayer); /* (a scene that hides the runner hides both) */
    this.pendT -= dt; if (this.pendT <= 0) { this.pendT = 0.1; for (const t in this.pend) { const p = this.pend[t]; if (p.d > 0) this.raid.coop.send('dmg', { d: r1(p.d), ty: t, x: r1(p.x), z: r1(p.z), n: p.n }, this.peer); } this.pend = {}; }
  }
  dispose() { this.h.dispose(); }
}

const TYPES = ['join', 'init', 'ent', 'hit', 'dmg', 'shot', 'loot', 'lootnew', 'gad', 'step', 'use', 'rv', 'noise', 'bye', 'left', 'page', 'esc', 'rel', 'taken', 'late', 'alarm', 'caged', 'free', 'raze', 'razew', 'al', 'dir'];
export class Coop {
  constructor(raid, net, opts) {
    this.raid = raid; this.net = net; this.isHost = opts.role !== 'guest'; this.hostPeer = opts.host || null; this.rid = opts.rid || Math.random().toString(36).slice(2, 10); this.ready = this.isHost;
    this.max = opts.max || 4; this.partners = new Map(); this.list = []; this.nJoined = 0; this.snapP = []; this.gone = false;
    this.pT = 0; this.wT = 0; this.noiseT = 0; this.shotT = 0; this.lootN = 0; this.lastSnap = null; this.lost = false; this.altT = 0; this.adm = new Map();
    const R = raid; const on = (t, fn) => net.on(t, (d, from) => { if (this.raid.disposed || this.gone) return; if (t !== 'join' && from !== this.hostPeer && !this.partners.has(from)) return; fn(d, from); });
    on('raze', (d, from) => { if (this.isHost || from !== this.hostPeer || !d || !Number.isInteger(d.i)) return; const B = R.world.buildings[d.i | 0]; if (B) R.razeBuilding(B, null, true, !!d.q); }); on('razew', (d, from) => { if (this.isHost || from !== this.hostPeer || !d || !Number.isInteger(d.i)) return; const B = R.world.buildings[d.i | 0]; if (B && !B.razed) R.razeWarn(B, null, true); });
    on('join', (d, from) => this._onJoin(d, from)); on('init', (d, from) => this._onInit(d, from)); on('ent', (d, from) => this._onEnt(d, from));
    on('hit', (d, from) => this._onHit(d, from)); on('esc', (d, from) => { if (!this.isHost) return; const T = R.tripods.find((t) => t.id === (d.id | 0)); const rp = this.partners.get(from); if (T && T.grab && rp && T.grab.who === rp) T.struggle(Math.max(0, Math.min(12, +d.a || 0))); }); on('rel', (d, from) => { if (this.isHost || from !== this.hostPeer) return; const pl = R.player; if (pl.grabbed) { pl.grabbed = null; pl.dropped(); R.toast('You tear loose'); } }); on('taken', (d, from) => { if (this.isHost || from !== this.hostPeer) return; R.player.taken(R.tripods.find((t) => t.id === (d.id | 0)) || null); }); on('dmg', (d, from) => this._onDmg(d, from)); on('shot', (d, from) => this._onShot(d, from)); on('loot', (d) => this._onLoot(d)); on('lootnew', (d, from) => this._onLootNew(d, from));
    on('gad', (d) => this._onGadget(d)); on('step', (d) => this._onStep(d)); on('use', (d) => this._onUse(d)); on('rv', () => this._onRevive()); on('noise', (d) => this._onNoise(d));
    on('bye', (d, from) => { this._gone(from, d.why || 'left'); this.adm.delete(from); }); net.on('left', (d, from) => { if (!this.gone) this._gone(from, 'left'); });
    on('late', (d, from) => { if (this.isHost || !this.ready || from !== this.hostPeer) return; this._mkEnt(d); });
    on('alarm', (d) => { const x = +d.x || 0, z = +d.z || 0; let best = null, bd = 9; for (const sp of R.x.spots) { const dd = (sp.x - x) ** 2 + (sp.z - z) ** 2; if (sp.alarm && !sp.used && dd < bd) { bd = dd; best = sp; } } if (best) R.x.rigAlarm(best, true); });
    on('caged', (d, from) => { if (this.isHost || from !== this.hostPeer) return; const T = R.tripods.find((t) => t.id === (d.id | 0)); if (T && T.tents && !R.player.dead) R.player.cage(T); });
    on('free', (d, from) => { if (this.isHost || from !== this.hostPeer) return; const T = R.tripods.find((t) => t.id === (d.id | 0)); if (!T) return; if (R.player.caged === T) R.player.uncage(); const p = Array.isArray(d.p) ? d.p : [T.pos.x, 8, T.pos.z]; R.onCagesOpen(T, Math.max(0, Math.min(6, d.n | 0)), !!d.v, new THREE.Vector3(+p[0] || 0, Math.max(0, Math.min(40, +p[1] || 0)), +p[2] || 0), true); });
    on('al', (d, from) => R.al.onNet(d, from)); on('dir', (d, from) => { if (R.dir) R.dir.onNet(d, from); }); // (mission scripts and cutscenes: the host runs them, guests are told each thing it does)
    on('page', (d) => { if (typeof d.k === 'string' && /^P\d{2}b?$/.test(d.k) && raid.notes.length < 60 && !raid.notes.includes(d.k)) raid.notes.push(d.k); if (d.s === net.me && raid.hud && typeof d.k === 'string') { const S = raid.app.save.data, pg = pageShow(d.k, true, (S.camp && S.camp.flags) || {}); if (pg) { raid.hud.showPage(pg); raid.audio.sting('sting_discover', 0.7); } } }); // (a page id, 'P07': the journal keeps pages by id; s: the runner whose hands turned it up reads it, director `page`)
  }
  // to: one peer; omitted: everyone in this raid (receivers ignore senders that are not in their raid)
  send(t, d, to) { this.net.send(t, d, to || undefined); }
  get partner() { return this.list[0] || null; }
  get anyUp() { const ow = this.raid.ow; for (const p of this.list) if (!p.dead && !p.downed && p.net && (!ow || ow.friend(p))) return true; return false; }
  players() { return [this.raid.player, ...this.list]; }
  _ensure(id) { let rp = this.partners.get(id); if (rp || !id || id === this.net.me || this.partners.size >= this.max - 1) return rp || null; rp = new RemotePlayer(this.raid, id, this.nJoined++); if (this.raid.ow) this.raid.ow.dress(rp); this.partners.set(id, rp); this.list = [...this.partners.values()]; this._pub(); return rp; }
  _pub() { const R = this.raid; if (this.gone || R.over) return; this.net.presence({ g: this.isHost ? { s: 'raid', host: 1, mi: R.mission.id, seed: R.seed, rid: this.rid, full: this.partners.size >= this.max - 1 ? 1 : 0 } : { s: 'raid', host: 0, rid: this.rid } }); }

  // ------------------------------------------------------------ joining
  open() { this._pub(); }
  async joinHost() { // guest: ask for the world's state, wait for it
    this._ensure(this.hostPeer); this._pub();
    for (let i = 0; i < 80 && !this.ready && !this.lost; i++) { if (i % 12 === 0) this.send('join', { v: 2 }, this.hostPeer); await new Promise((r) => setTimeout(r, 250)); }
    return this.ready;
  }
  failJoin() { for (const p of this.list) p.dispose(); this.partners.clear(); this.list = []; this.isHost = true; this.hostPeer = null; this.ready = true; this.rid = Math.random().toString(36).slice(2, 10); }
  _onJoin(d, from, since) { // since: they were here until then (director time): only what came after it is replayed
    const R = this.raid; if (!this.isHost || R.over) return; let rp = this.partners.get(from);
    if (!rp) { rp = this._ensure(from); if (!rp) return; if (!R.ow) { R.toast('Another runner has joined you'); R.audio.play('radio_blip', { vol: 0.8 }); } }
    const to = (t, x) => this.send(t, x, from);
    to('init', { step: R.stepI, uses: R.useSites.map((u) => (u.done ? 1 : 0)), t: r1(R.timeLeft), nT: R.tripods.length, nR: R.rivals.length, nD: R.drones.length, sp: [r1(R.player.pos.x), r1(R.player.pos.z), r1(R.player.pos.y)], n: this.partners.size });
    for (const T of R.tripods) to('ent', { k: 't', id: T.id, x: r1(T.pos.x), z: r1(T.pos.z), boss: T.boss && !T.variant ? 1 : 0, b: T.variant || undefined, hold: T.hold ? 1 : 0, g: T.type === 'gleaner' ? 1 : 0, dead: T.state === 'dead' ? 1 : 0 });
    for (const D of R.drones) to('ent', { k: 'd', id: D.id, x: r1(D.pos.x), z: r1(D.pos.z), dead: D.dead ? 1 : 0 });
    R.rivals.forEach((v, i) => to('ent', { k: 'r', id: i, f: v.faction, w: v.weaponId, x: r1(v.pos.x), z: r1(v.pos.z), sq: v.squad.id, dead: v.dead ? 1 : 0 }));
    R.world.loot.forEach((c) => { if (c.dropped) to('lootnew', this._lootNewMsg(c)); else if (c.dirty) to('loot', this._lootMsg(c)); });
    for (const B of R.world.buildings) if (B.razed) to('raze', { i: B.i, q: 1 }); // what the machines have already brought down
    R.al.sendInit(to); if (R.dir) R.dir.sendInit(from, since); /* (the peer's id, not `to`: a function for an address cannot cross the wire, and the join replay was lost with it) */ // (the support machines themselves come with the snapshot: banks and black smoke do not)
    to('ent', { k: 'end' });
  }
  _onInit(d, from) { if (this.isHost || from !== this.hostPeer) return; const R = this.raid; this.initInfo = d; if (typeof d.t === 'number' && isFinite(d.t)) R.timeLeft = Math.max(0, d.t); this._applyStep(d.step | 0, d.uses); }
  // a machine that arrived after the raid began (reinforcements)
  sendLate(e, k) { if (!this.list.length) return; this.send('late', { k, id: e.id, x: r1(e.pos.x), z: r1(e.pos.z), g: e.type === 'gleaner' ? 1 : 0, b: e.variant || undefined, m: e.isMatriarch && !e.variant && e.sc ? 1 : undefined }); } // (m: a script's `boss: true` machine, director/: dressed as the Matriarch on the guest too, without being the raid's boss)
  _onEnt(d, from) {
    if (this.isHost || from !== this.hostPeer || (this.ready && (d.k === 'end' || d.k === 'r' || d.dead))) return; this._mkEnt(d); /* (already here: only the machines that came while we were out of touch) */
  }
  _mkEnt(d) {
    const R = this.raid, W = R.world;
    if (d.k === 't') { if (R.tripods.some((t) => t.id === (d.id | 0))) return; const T = new Tripod(R, { x: +d.x || 0, z: +d.z || 0, links: [] }, { id: d.id | 0, boss: Object.hasOwn(BOSSES, d.b) ? String(d.b) : !!d.boss || !!d.m, hold: null, type: d.g ? 'gleaner' : 'pyre' }); T.puppet = true; if (d.m) T.isMatriarch = true; if (d.boss) { T.isMatriarch = true; R.boss = T; } if (d.dead) { T.die(true); T.deadT = 30; } R.tripods.push(T); } // (a wreck that fell before we came: no fanfare)
    else if (d.k === 'd') { if (R.drones.some((x) => x.id === (d.id | 0))) return; const D = new Drone(R, +d.x || 0, +d.z || 0, d.id | 0); D.puppet = true; if (d.dead) { D.dead = true; R.gfx.scene.remove(D.group); } R.drones.push(D); }
    else if (d.k === 'r') { if ((d.id | 0) !== R.rivals.length) return; const f = ['magpie', 'reaver', 'choir', 'scav'].includes(d.f) ? d.f : 'magpie'; let sq = R.squads.find((s) => s.id === (d.sq | 0)); if (!sq) { sq = { id: d.sq | 0, faction: f, members: [] }; R.squads.push(sq); } const v = new Rival(R, f, +d.x || 0, +d.z || 0, sq, R.rivals.length, Object.hasOwn(WEAPONS, d.w) ? d.w : 'pistol'); v.puppet = true; if (d.dead) { v.dead = true; v.h.die(); } sq.members.push(v); R.rivals.push(v); }
    else if (d.k === 'end') { const I = this.initInfo; if (!I || R.tripods.length !== (I.nT | 0) || R.rivals.length !== (I.nR | 0) || R.drones.length !== (I.nD | 0)) return; // something was lost on the way: the next join request resends it
      this.ready = true; const s = I.sp; if (s && this.joinNear) { const k = (I.n | 0) || 1; const p = W.nearestFree(s[0] + 1.5 * k, s[1] + 1.5) || [s[0] + 1.5, s[1]]; R.player.pos.set(p[0], 0, p[1]); } }
  }
  // Someone left (extracted, died or disconnected). If it was the host, the remaining player with the lowest id takes over.
  _gone(id, why) {
    const R = this.raid, rp = this.partners.get(id); if (!rp) { if (!this.isHost && !this.ready && id === this.hostPeer) this.lost = true; return; }
    rp.dispose(); this.partners.delete(id); this.list = [...this.partners.values()]; if (this.isHost && why === 'left') this.adm.set(id, R.dir ? R.dir.simT : 0); // (fell silent: let back in if they are heard again, update())
    if (!R.over && !R.ow) R.toast(why === 'extract' ? 'A runner made it underground' : why === 'dead' ? 'A runner is gone' : 'A runner lost the wire');
    if (!this.isHost && id === this.hostPeer) { if (!this.ready) { this.lost = true; return; } if (this.net.sh) { this._pub(); return; } /* (a Raid's server says who takes over: update() acts on its word) */ const ids = [this.net.me, ...this.partners.keys()].sort(); if (ids[0] === this.net.me) this._promote(); else { this.hostPeer = ids[0]; this.lastSnap = null; } }
    this._pub();
  }
  _promote() {
    const R = this.raid; this.isHost = true; this.hostPeer = null;
    for (const T of R.tripods) { T.puppet = false; if (T.nFeel) { T.nFeel.setGoal(null); T.nFeel = null; } if (T.state !== 'dead') { T.nextNode = R.world.nearestNode(T.pos.x, T.pos.z); T.target = null; if (T.state === 'hunt') T.setState('search'), T.t = 8; } } for (const D of R.drones) D.puppet = false; R.al.setPuppet(false); for (const v of R.rivals) { v.puppet = false; v.state = 'roam'; v.t = 1; v.goal = null; v.path = null; }
    if (R.dir) R.dir.promoted(); this._pub();
  }
  _demote(id) { const R = this.raid; this.isHost = false; this.hostPeer = id; this.lastSnap = null; for (const T of R.tripods) T.puppet = true; for (const D of R.drones) D.puppet = true; R.al.setPuppet(true); for (const v of R.rivals) v.puppet = true; this.net.presence({ w: null }); this._pub(); }
  leave(why) { if (this.gone) return; this.send('bye', { why }); this.gone = true; this.net.presence({ g: { s: 'hub' }, p: null, w: null }); for (const t of TYPES) this.net.off(t); this.disposeAll(); }
  disposeAll() { for (const p of this.list) p.dispose(); this.partners.clear(); this.list = []; }

  // ------------------------------------------------------------ per frame
  update(dt) {
    const R = this.raid, pl = R.player, net = this.net; const patch = {};
    this.pT -= dt; this.wT -= dt; this.noiseT -= dt; this.shotT -= dt;
    if (this.pT <= 0) { this.pT = 0.12; const st = R.currentStep(); const f = (pl.crouch ? 1 : 0) | (pl.h.aiming ? 2 : 0) | (pl.downed ? 4 : 0) | (pl.dead ? 8 : 0) | (pl.lit ? 16 : 0) | (pl.indoor ? 32 : 0) | (pl.hidden && pl.concealed && !pl.safe ? 64 : 0) | (pl.caged ? 128 : 0) | (pl.safe || pl.cine ? 256 : 0) | (pl.inWeed && !pl.hidden && !pl.safe ? 512 : 0) | (R.dir && R.input.held.fire ? 1024 : 0); // (1024: a finger on FIRE, for a script that asks everyone for it: a held breath. 64: out of sight in a hiding place, nobody draws me. 512: crouched in red weed, which hides me from machines and crews but not from another runner's eyes)
      patch.p = [r2(pl.pos.x), r2(pl.pos.y), r2(pl.pos.z), r2(pl.h.yaw), r2(pl.h.pitch || 0), f, r1(pl.speedNow || 0), pl.weapon ? pl.weapon.id : 0, Math.round(pl.hp), Math.round(pl.maxHp), st && st.type === 'collect' ? bagCount(pl.bag, st.item) : 0, R.stepI]; }
    if (this.isHost && this.list.length && this.wT <= 0) { this.wT = 0.16; patch.w = this._snapshot(); }
    if (patch.p || patch.w) net.presence(patch);
    // who is in this raid, and what they are doing
    for (const rp of this.list) rp.miss += dt;
    let hostSeen = null;
    for (const peer of net.peers()) { const pr = peer.pres || {}, g = pr.g; if (!g || typeof g !== 'object' || g.s !== 'raid' || g.rid !== this.rid) continue;
      if (g.host && (!hostSeen || peer.id < hostSeen)) hostSeen = peer.id; // (seen even before it is a partner: two who loaded at the same moment must still settle who hosts)
      const rp = this.partners.get(peer.id) || (this.ready && !this.isHost ? this._ensure(peer.id) : null); if (!rp) { const t = this.isHost && !g.host && !net.sh ? this.adm.get(peer.id) : undefined; if (t !== undefined) { this.adm.delete(peer.id); this._onJoin({ v: 2 }, peer.id, t); } continue; } // (a host only admits players who asked to join; one it dropped for being silent, a phone asleep or a slow load, never knows it was dropped: they are let back in and told what they missed, or they stood in a cutscene nobody would end)
      rp.miss = 0; rp.hostFlag = !!g.host;
      if (pr.p && pr.p !== rp.net) rp.apply(pr.p);
      if (!this.isHost && peer.id === this.hostPeer && pr.w && pr.w !== this.lastSnap) { this.lastSnap = pr.w; this._applySnapshot(pr.w); } }
    for (const rp of [...this.list]) if (rp.miss > 6) this._gone(rp.peer, 'left');
    // In a Raid the match server names the host (WsNet.sh): take the job when it names me, follow whoever else it names once they are
    // seen in this raid. Until it has named anyone, say again that I am here (it picks from those it knows to be in the raid).
    // Anywhere else (Story co-op, HQ Defense, an older server) the devices settle it between themselves, as below.
    if (net.sh) { const sh = net.srvHost; this.altT = 0;
      if (!this.ready) { /* still joining */ } else if (!sh) { this.shT = (this.shT || 0) + dt; if (this.shT > 2) { this.shT = 0; this._pub(); } }
      else if (sh === net.me) { this.shT = 0; if (!this.isHost) this._promote(); }
      else if (this.isHost || this.hostPeer !== sh) { const pr = net.peers().find((p) => p.id === sh), g = pr && pr.pres && pr.pres.g; if (g && typeof g === 'object' && g.s === 'raid' && g.rid === this.rid) { if (this.isHost) this._demote(sh); else { this.hostPeer = sh; this.lastSnap = null; } this._ensure(sh); this.send('join', { v: 2 }, sh); } } }
    // two hosts can only happen for a moment after a hand-over: the lower id keeps the job
    else if (hostSeen && this.ready) { const wrong = this.isHost ? hostSeen < net.me : hostSeen !== this.hostPeer; this.altT = wrong ? this.altT + dt : 0; if (this.altT > 2) { this.altT = 0; if (this.isHost) this._demote(hostSeen); else { this.hostPeer = hostSeen; this.lastSnap = null; } this._ensure(hostSeen); this.send('join', { v: 2 }, hostSeen); } } else this.altT = 0;
    for (const rp of this.list) { rp.update(dt); if (rp.dead && !rp.deadSeen) { rp.deadSeen = true; if (!R.ow) R.toast('A runner is dead'); } }
    // downed: bleed out unless revived
    if (pl.downed && !pl.selfDown) { pl.downT -= dt; R.hud.warn('DOWN — ' + Math.ceil(pl.downT) + 's', 0.3); if (pl.downT > 0 && !this.anyUp && pl.canSelf()) pl.goSelf(); /* the last one standing fell too: the one self-revive, if it is still unspent */ else if (pl.downT <= 0 || !this.anyUp) { pl.downed = false; pl.h.downed = false; pl.hp = 0; pl.dead = true; pl.h.die(); R.onPlayerDeath({ type: 'bleed' }); } }
  }
  _snapshot() {
    const R = this.raid; const P = [this.net.me, ...this.partners.keys()]; const pid = (t) => (t === R.player ? 10 : t && t.remote ? 10 + Math.max(0, P.indexOf(t.peer)) : t ? 3 : 0);
    const w = { t: Math.round(R.timeLeft), k: R.kills, sw: R.sweep ? 1 : 0, a: Math.round(R.x.attention), P,
      T: R.tripods.map((T) => [T.id, r1(T.pos.x), r1(T.pos.z), r2(T.yaw), T_STATES.indexOf(T.state), T_ATT.indexOf(T.attack), Math.round(T.hp), r1(T.lookPt.x), r1(T.lookPt.z), r1(T.beamPt.x), r1(T.beamPt.z), r2(T.suspicion), pid(T.target), r1(T.speed), r2(T.attackP || 0), ...(T.tents ? T.netExtra(pid) : []), ...(T.arm ? T.netBoss() : []), T.netFx()]),
      R: R.rivals.map((v, i) => v.netRow(i)), // [i, x, z, yaw, flags, speed] + y when off the ground (carried, or on an upper floor): see Rival.netRow
      D: R.drones.map((D) => [D.id, r1(D.pos.x), r1(D.pos.z), r2(D.yaw), D.dead ? 2 : D.state === 'alert' ? 1 : 0, r2(D.suspicion)]), A: R.al.rows() };
    // a player's shared state is capped at 4 KiB: on a crowded map send rivals and drones in alternating halves
    if (!this.net.wsMode && JSON.stringify(w).length > 3000) { this.alt = this.alt ? 0 : 1; w.R = w.R.filter((x, i) => (i & 1) === this.alt); w.D = w.D.filter((x, i) => (i & 1) === this.alt); w.A = w.A.filter((x, i) => (i & 1) === this.alt); }
    return w;
  }
  _applySnapshot(w) {
    const R = this.raid; if (!w || typeof w !== 'object' || !this.ready) return; const num = (a) => Array.isArray(a) && a.every((v) => typeof v === 'number' && isFinite(v));
    if (Array.isArray(w.P)) this.snapP = w.P.slice(0, MAXP + 2).map((x) => String(x));
    if (typeof w.t === 'number' && isFinite(w.t)) R.timeLeft = Math.max(0, w.t); if (w.k && typeof w.k === 'object') { const k = {}; for (const f of ['tripod', 'matriarch', 'drone', 'magpie', 'reaver', 'choir', 'scav', 'machine', 'mender', 'censer', 'vigil', 'sower', 'listener']) if (typeof w.k[f] === 'number') k[f] = w.k[f]; const ch = JSON.stringify(k) !== JSON.stringify(R.kills); R.kills = k; if (ch) R._checkSteps(); }
    if (typeof w.a === 'number') R.x.attention = Math.max(0, Math.min(100, w.a));
    if (w.sw && !R.sweep) { R.sweep = true; R.hud.warn('THE SWEEP', 5); }
    if (Array.isArray(w.T)) for (const a of w.T) { if (!num(a) || a.length < 15) continue; const T = R.tripods.find((t) => t.id === a[0]); if (T) T.netS = a; }
    if (Array.isArray(w.R)) for (const a of w.R) { if (!num(a) || a.length < 6) continue; const v = R.rivals[a[0]]; if (v) v.netS = a; }
    if (Array.isArray(w.D)) for (const a of w.D) { if (!num(a) || a.length < 6) continue; const D = R.drones.find((d) => d.id === a[0]); if (D) D.netS = a; }
    if (Array.isArray(w.A)) R.al.net(w.A);
  }
  targetFor(code) { if (code < 10) return null; const id = this.snapP[code - 10]; return id === this.net.me ? this.raid.player : this.partners.get(id) || null; } // a host target code, seen from here

  // ------------------------------------------------------------ combat
  // guest → host: my bullet hit one of your entities
  reportHit(kind, target, dmg, point, head, wdef) { const R = this.raid; const id = kind === 'human' ? R.rivals.indexOf(target) : target.id; this.send('hit', { k: kind[0], id, dmg: r1(dmg), p: [r1(point.x), r1(point.y), r1(point.z)], h: head ? 1 : 0, w: Object.keys(WEAPONS).find((k) => WEAPONS[k] === wdef || WEAPONS[k] === wdef.of) || 'pistol' }, this.hostPeer); } // (wdef.of: a special round's adjusted copy of a weapon, wounds.js)
  // guest → host: I put my knife in one of your people (the host checks they had not noticed me, and that I am beside them)
  reportKnife(target) { const p = this.raid.player; this.send('hit', { k: 'k', id: this.raid.rivals.indexOf(target), dmg: 0, p: [r1(p.pos.x), r1(p.pos.y), r1(p.pos.z)] }, this.hostPeer); }
  _onHit(d, from) {
    if (d.k === 'k') { const who = this.partners.get(from); if (this.isHost && who) knifeClaim(this.raid, this.raid.rivals[d.id | 0], who); return; }
    const who = this.partners.get(from); if (!this.isHost || !who) return; const R = this.raid; const dmg = Math.max(0, Math.min(400, +d.dmg || 0)); const p = Array.isArray(d.p) ? new THREE.Vector3(+d.p[0] || 0, +d.p[1] || 0, +d.p[2] || 0) : new THREE.Vector3(); const wd = (Object.hasOwn(WEAPONS, d.w) && WEAPONS[d.w]) || WEAPONS.pistol;
    if (d.k === 'h') { const v = R.rivals[d.id | 0]; if (v && !v.dead) v.takeDamage(dmg, { type: 'bullet', from: who, head: !!d.h }); }
    else if (d.k === 't') { const T = R.tripods.find((t) => t.id === (d.id | 0)); if (T) T.hit(p, dmg, wd, who); }
    else if (d.k === 'd') { const D = R.drones.find((x) => x.id === (d.id | 0)); if (D && !D.dead) D.hit(p, dmg); }
    else if (d.k === 'a') R.al.netHit(d.id | 0, p, dmg, who);
  }
  _onDmg(d, from) { if (this.isHost || from !== this.hostPeer) return; const R = this.raid, pl = R.player; const dmg = Math.max(0, Math.min(200, +d.d || 0)); if (!dmg || pl.dead) return; const src = { pos: new THREE.Vector3(+d.x || 0, 0, +d.z || 0), isRival: !!d.n, name: String(d.n || '').slice(0, 60), F: { n: '' }, netName: true }; pl.takeDamage(dmg, { type: ['bullet', 'stomp', 'beam', 'heat', 'blast'].includes(d.ty) ? d.ty : 'bullet', from: src }); if (d.ty === 'bullet') { R.hud.damageFrom(src.pos); R.combatT = 10; } }
  sendShot(muzzle, end, wdef, npc) { if (!this.list.length) return; if (npc && this.shotT > 0) return; if (npc) this.shotT = 0.12; this.send('shot', { o: [r1(muzzle.x), r1(muzzle.y), r1(muzzle.z)], e: [r1(end.x), r1(end.y), r1(end.z)], s: wdef.sfx, n: npc ? 1 : 0 }); }
  _onShot(d, from) { const R = this.raid; if (!Array.isArray(d.o) || !Array.isArray(d.e)) return; const o = new THREE.Vector3(+d.o[0] || 0, +d.o[1] || 0, +d.o[2] || 0), e = new THREE.Vector3(+d.e[0] || 0, +d.e[1] || 0, +d.e[2] || 0); R.fx.tracer(o, e, 0xffe2b0); const dir = e.clone().sub(o).normalize(); R.fx.muzzleFlash(o, dir, 0.5); const sfx = typeof d.s === 'string' && /^[a-z_]+$/.test(d.s) ? d.s : 'pistol_shot'; R.audio.play(sfx, { pos: o, max: 260, vol: 0.9 }); const who = this.partners.get(from); if (!d.n && who) who.h.kick(); if (R.ow && R.ow.up('watch') >= 2 && Math.hypot(o.x - R.player.pos.x, o.z - R.player.pos.z) < 150) R.hud.ping(o, 'shot'); }
  noise(pos, radius, strength) { if (this.noiseT > 0 && strength < 1) return; this.noiseT = 0.25; this.send('noise', { x: r1(pos.x), z: r1(pos.z), r: Math.round(radius), s: r2(strength) }, this.hostPeer); }
  _onNoise(d) { if (!this.isHost) return; this.raid.noise({ x: +d.x || 0, z: +d.z || 0 }, Math.min(200, +d.r || 0), Math.min(2, +d.s || 0), null); }
  sendGadget(kind, pos, vel) { this.send('gad', { kind, o: [r1(pos.x), r1(pos.y), r1(pos.z)], v: [r1(vel.x), r1(vel.y), r1(vel.z)] }); }
  _onGadget(d) { if (!Array.isArray(d.o) || !Array.isArray(d.v)) return; const kind = ['flare', 'decoy', 'smoke'].includes(d.kind) ? d.kind : 'emp'; this.raid.spawnGadget(kind, new THREE.Vector3(+d.o[0] || 0, +d.o[1] || 0, +d.o[2] || 0), new THREE.Vector3(+d.v[0] || 0, +d.v[1] || 0, +d.v[2] || 0), !this.isHost); }
  revive(rp = this.list.find((x) => x.downed && !x.dead)) { if (rp) this.send('rv', {}, rp.peer); }
  _onRevive() { const pl = this.raid.player; if (!pl.downed) return; pl.downed = false; pl.selfDown = false; pl.h.downed = false; pl.hp = Math.min(pl.maxHp, 30); pl.bleed = 0; this.raid.toast('Back on your feet'); this.raid.audio.play('medkit', { vol: 0.8 }); this.raid.input.setEnabled(true); }

  // ------------------------------------------------------------ shared loot and objectives
  lootKey(c) { if (c.nid === undefined) c.nid = c.dropped ? 'd' + String(this.net.me || '').slice(-5) + '_' + (this.lootN++) + '_' + Math.floor(Math.random() * 1e4) : this.raid.world.loot.indexOf(c); return c.nid; }
  findLoot(id) { const L = this.raid.world.loot; if (typeof id === 'number') return L[id] && !L[id].dropped ? L[id] : null; return L.find((c) => c.nid === id) || null; }
  packItems(items) { return items.slice(0, 40).map((i) => [i.id, i.n]); }
  unpackItems(a) { const out = []; if (Array.isArray(a)) for (const i of a.slice(0, 40)) if (Array.isArray(i) && typeof i[0] === 'string' && Object.hasOwn(ITEMS, i[0]) && i[1] > 0) out.push({ id: i[0], n: Math.min(999, Math.floor(i[1])) }); return out; }
  _lootMsg(c) { return { id: this.lootKey(c), it: this.packItems(c.items), o: c.opened ? 1 : 0, r: c.rifled ? 1 : 0 }; }
  sendLoot(c) { if (c.stash) return; c.dirty = true; if (!this.list.length) return; this.send('loot', this._lootMsg(c)); }
  _onLoot(d) { const c = this.findLoot(d.id); if (!c) return; c.items = this.unpackItems(d.it); c.opened = c.opened || !!d.o; c.rifled = !!d.r; c.dirty = true; const hud = this.raid.hud; if (hud.panel && hud.panel.kind === 'loot' && hud.panel.c === c) hud.renderLoot(); }
  _lootNewMsg(c) { return { id: this.lootKey(c), kind: c.kind, x: r1(c.x), z: r1(c.z), y: c.y ? r1(c.y) : undefined, yaw: r2(c.yaw), it: this.packItems(c.items), label: String(c.label || '').slice(0, 60), mark: c.mark ? 1 : 0, o: c.opened ? 1 : 0, pb: c.pb ? 1 : 0, ml: String(c.markLabel || '').slice(0, 30) }; }
  sendLootNew(c) { this.lootKey(c); if (!this.list.length) return; this.send('lootnew', this._lootNewMsg(c)); }
  _onLootNew(d, from) { if (typeof d.id !== 'string' || !d.id || d.id.length > 40) return; if (this.findLoot(d.id)) return this._onLoot(d); const R = this.raid; const by = this.lootBy || (this.lootBy = {}); if ((by[from] = (by[from] || 0) + 1) > (from === this.hostPeer ? 800 : 200)) return; /* (dropped things are named by a string, and one device only ever puts so many on the ground: the AI's far more than a runner's) */ const kind = ['body', 'core', 'alien', 'weapon', 'crate'].includes(d.kind) ? d.kind : 'body'; const c = R.dropLoot(+d.x || 0, +d.z || 0, kind, this.unpackItems(d.it), String(d.label || '').slice(0, 60), { net: true, yaw: +d.yaw || 0, y: Math.max(-12, Math.min(12, +d.y || 0)) }); /* (below 0: loot on low ground, a sunk street) */ if (!c) return; c.nid = d.id; c.mark = !!d.mark; c.opened = !!d.o; c.pb = !!d.pb; if (d.ml) c.markLabel = String(d.ml).slice(0, 30); }
  sendStep() { const R = this.raid; this.send('step', { i: R.stepI, uses: R.useSites.map((u) => (u.done ? 1 : 0)) }); }
  _onStep(d) { this._applyStep(d.i | 0, d.uses); }
  _applyStep(i, uses) { const R = this.raid; if (Array.isArray(uses)) uses.forEach((u, k) => { if (u && R.useSites[k]) R.useSites[k].done = true; }); if (i > R.stepI) R.advanceTo(i); else R._checkSteps(); }
  _onUse(d) { const u = this.raid.useSites[d.k | 0]; if (u && !u.done) { u.done = true; this.raid.toast('Another runner finished one'); this.raid._checkSteps(); } }
}

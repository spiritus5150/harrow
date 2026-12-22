// Open-world raid rules, layered on a normal raid: squads and their walled HQs, player-vs-player, death and respawn,
// Scavenger squads and Tripod arrivals, map events, contracts, bounties, pings. The match server (server/worker.js) owns
// who is in the raid, the clock, the squad stash and the score; the AI runs on whichever player the co-op layer has as host.
import * as THREE from 'three';
import { ITEMS, WEAPONS, RECIPES, FACTIONS } from './data.js';
import { Tripod, Drone } from './tripod.js';
import { Rival } from './rivals.js';
import { mulberry32 } from './world.js';
import { bagAdd, bagValue } from './inv.js';
import { XP, UNLOCKS, UP_RANK, COSMETIC, RANK_TITLES, FEATS, rankKit, roamContracts } from './roam.js';
import { OPEN_MAPS } from './opendata.js';
import { deathReport } from './report.js';
import { hear } from './social.js';
import { Defence } from './siege.js';
import { genOf, genBonus, roman, premium, tally, listText, RAIDKIT } from './safety.js';
import { HQ_NAMES, SQUAD_TINTS, SQUAD_COL, HQ_UP, ROOM, FREE_KITS, MATCH_TIME, BOSSES, BOSS_KEYS, DISTRICTS, WAR, contractsFor, raidLen, sliceOf, warLine } from './opendata.js';

const r1 = (v) => Math.round(v * 10) / 10;
const _v = new THREE.Vector3(), _d = new THREE.Vector3(), _hit = {};
const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const KC = ['scav', 'drone', 'free', 'machine', 'tripod']; // the kills the AI's device may credit to another runner (anything else in a `kc` is not from this game)
// the contracts as the server's `find` sent them, made safe to show (null: it sent none, or nothing usable)
const conOf = (a) => { if (!Array.isArray(a)) return null; const out = []; for (const c of a.slice(0, 4)) { if (!c || typeof c !== 'object' || typeof c.id !== 'string' || !(+c.n > 0) || !c.reward || typeof c.reward !== 'object') continue; const reward = {}; for (const id in c.reward) if (Object.hasOwn(ITEMS, id) && c.reward[id] > 0) reward[id] = Math.min(999, Math.floor(c.reward[id])); out.push({ id: c.id.slice(0, 12), text: String(c.text || '').slice(0, 80), n: Math.min(9999, Math.floor(+c.n)), reward, pts: Math.max(0, Math.min(9999, c.pts | 0)) }); } return out.length ? out : null; };
const COMPASS = ['north', 'north-west', 'west', 'south-west', 'south', 'south-east', 'east', 'north-east'];
const KIT_PROP = [null, 'tire_stack', 'sandbag_wall', 'cable_spool', 'pallet'];

export class Open {
  constructor(raid, o) {
    this.raid = raid; this.api = o.api; this.net = o.net; this.match = o.match; this.slot = o.match.slot | 0; this.sid = String(o.hi.sid || ''); this.scav = !!o.scav; this.roam = !!o.roam; this.coopIn = o.coop || null; this.names = {}; this.myName = String(o.name || 'Runner').slice(0, 16); this.squad = o.squad || { members: [], stash: {}, up: {}, rooms: {} };
    this.pve = !this.roam && !!o.match.pve; this.quick = !this.roam && !!o.match.quick; this.len = raidLen(this.quick); this.slice = null; // Co-op raid: no runner can hurt another. Quick Raid: fifteen minutes inside a cordon.
    this.endAt = performance.now() + (isFinite(+o.hi.left) ? Math.max(0, +o.hi.left) : 0) * 1000; /* (never a clock that is not a number: every guest's timeLeft is counted down from this) */ this.pk = o.hi.pk && typeof o.hi.pk === 'object' ? o.hi.pk : {};
    this.prog = o.prog || null; this.perk = this.prog ? this.prog.perks : null; this.owed = 0; this.xpGot = 0; this.rank0 = this.prog ? this.prog.rank : 0; this.mapMul = (this.roam && OPEN_MAPS[this.match.map] && OPEN_MAPS[this.match.map].xp) || 1;
    this.contracts = this.scav ? [] : (this.roam ? roamContracts(this.match.seed, this.slot, this.perk ? this.perk.contracts : 2) : conOf(this.match.con) || contractsFor(this.match.seed, this.slot)).map((c) => ({ ...c, have: 0, paid: false })); // (the server's own picks when it sends them: `claim` pays by its list, whatever build this is)
    // generations handed on: the server's count for this account in a Raid, the save's in HQ Defense. A small permanent edge, and a numeral by the name.
    this.gen = genOf(this.roam ? raid.app.save.data.prestige : this.me().gen); this.gb = genBonus(this.gen); this.gens = {}; this.packs = [];
    this.respawnT = 0; this.kept = []; this.lastHit = null; this.combatAt = -99; this.pings = []; this.fired = {}; this.busy = false; this.banked = 0; this.deaths = 0; this.pkills = 0; this.warnT = 0; this.evT = 2; this.healT = 0; this.ended = false;
    // story perks stay in the story: this mode has its own progression (HQ upgrades)
    const pk = { ...raid.perk }; for (const k in pk) if (typeof pk[k] === 'number') pk[k] = /Mul$/.test(k) ? 1 : 0; pk.attnMul = 0.3; raid.perk = pk;
    const N = this.net;
    N.onSys = (k, m) => this.sys(k, m);
    N.on('pvp', (d, from) => this.onPvp(d, from)); N.on('owev', (d, from) => this.onEvent(d, from)); N.on('ctr', (d, from) => { if (this.isMate(from)) this.progress(String(d.k), Math.max(0, Math.min(2000, +d.n || 0)), true); });
    N.on('kc', (d, from) => { if (raid.coop && from === raid.coop.hostPeer) { const k = String(d.k), n = Math.max(1, Math.min(6, d.n | 0)); if (!KC.includes(k)) return; this.progress(k, n); if (k !== 'tripod') this.award(k, n); } });
    N.on('xpb', (d, from) => { if (raid.coop && from === raid.coop.hostPeer) this.award('boss', 1); });
    N.on('xpk', (d, from) => { if (raid.coop && from === raid.coop.hostPeer) this.award('tripod', 1); });
    N.on('nm', (d, from) => { this.names[from] = String((d && d.n) || 'Runner').replace(/[^\w '-]/g, '').slice(0, 16) || 'Runner'; this.stars[from] = Math.max(0, Math.min(99, (d && d.h) | 0)); this.gens[from] = genOf(d && d.g); const rp = raid.coop && raid.coop.partners.get(from); if (rp) this.dress(rp); });
    N.on('ping', (d, from) => { if (this.isMate(from)) this.addPing(+d.x || 0, +d.z || 0, this.nameOf(from)); });
    this.seen = {}; this.dist = null; this.stars = {}; this.def = !this.roam || this.prog ? new Defence(this) : null; // home defence: the crew's own ledger in free roam, the squad's on the server in the open world
    N.on('hail', (d, from) => hear(raid, d, from)); // (the call wheel: social.js)
  }
  // ------------------------------------------------------------ who is who
  who(id) { if (this.roam) return { sid: this.sid, slot: this.slot, sname: 'crew', name: id === this.meId() ? this.myName : this.names[id] || 'Runner' }; return this.net.who(id); }
  meId() { return this.net.me || 'me'; }
  isMate(id) { if (this.roam) { const c = this.raid.coop; return id === this.meId() || (!!c && c.partners.has(id)); } const w = this.who(id); return !!w && w.sid === this.sid; } // (HQ Defense: only those actually in this raid with you)
  mate(rp) { return this.isMate(rp.peer); }
  friend(rp) { return this.isMate(rp.peer) || (this.pve && !!this.who(rp.peer)); } // in a Co-op raid every runner is on your side: no bullets between you, and anyone can pull anyone up
  foe(rp) { return !this.friend(rp); }
  nameOf(id) { const w = this.who(id); return w ? String(w.name || 'Runner').slice(0, 16) : 'Someone'; }
  tintOf(id) { const w = this.who(id); return w && w.scav ? FACTIONS.scav.tint : SQUAD_TINTS[(w ? w.slot : 0) % 4]; }
  me() { return (this.api && this.api.state && this.api.state.me) || {}; } // this account as the server (or the save, in HQ Defense) last described it
  cover() { const i = this.me().ins; return i && i.m === this.match.id ? i.it : {}; } // what is insured for this raid
  genOfPeer(id) { const w = this.roam ? null : this.net.who(id); return genOf(this.roam ? this.gens[id] : w && w.gen); }
  dress(rp) { const w = this.who(rp.peer), g = this.genOfPeer(rp.peer); rp.name = this.nameOf(rp.peer) + (g ? ' ' + roman(g) : '') + (this.stars && this.stars[rp.peer] ? ' ★' + this.stars[rp.peer] : ''); rp.F = { n: w ? String(w.sname || 'crew').slice(0, 20) : 'crew' }; rp.scavRun = !!(w && w.scav); }
  up(k) { return (this.squad.up && this.squad.up[k]) | 0; }
  elapsed() { return (this.roam ? this.raid.timeTotal || MATCH_TIME : this.len) - this.raid.timeLeft; }
  inS(q, pad = 0) { const S = this.slice; return !S || (q.x > S.x0 + pad && q.x < S.x1 - pad && q.z > S.z0 + pad && q.z < S.z1 - pad); } // inside the Quick Raid's cordon (anywhere, when there is none)
  mid() { return this.slice ? { x: this.slice.cx, z: this.slice.cz } : { x: 0, z: 0 }; }
  coopOpts() { if (this.roam) return this.coopIn; let host = null; if (this.net.sh) { const h = this.net.srvHost; return h && h !== this.net.me ? { role: 'guest', host: h, rid: this.match.id, max: 16 } : { role: 'host', rid: this.match.id, max: 16 }; } /* (the server names the host; an older server leaves it to what the others advertise) */ for (const p of this.net.peers()) { const g = p.pres && p.pres.g; if (g && typeof g === 'object' && g.s === 'raid' && g.host && g.rid === this.match.id && (!host || p.id < host)) host = p.id; } return host ? { role: 'guest', host, rid: this.match.id, max: 16 } : { role: 'host', rid: this.match.id, max: 16 }; }

  // ------------------------------------------------------------ setting up
  afterWorld() {
    const R = this.raid, W = R.world; this.hq = W.hqs[this.slot] || W.hqs[0]; if (this.quick) this.cordon();
    if (this.scav) { const s = W.randomSpot(Math.random, (q) => W.hqs.every((h) => Math.hypot(q.x - h.x, q.z - h.z) > (this.quick ? 70 : 110))) || this.mid(); W.playerSpawn = { x: s.x, z: s.z, yaw: Math.random() * 6.28 }; }
    else W.playerSpawn = { ...this.hq.spawn };
    // a flag over every compound, in its squad's colour
    for (const h of W.hqs) { const g = new THREE.Group(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 11, 6), new THREE.MeshLambertMaterial({ color: 0x55585a })); pole.position.y = 5.5; g.add(pole);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.8), new THREE.MeshBasicMaterial({ color: SQUAD_COL[h.i], side: THREE.DoubleSide })); flag.position.set(1.65, 9.9, 0); g.add(flag); g.position.set(h.flag.x, 0, h.flag.z); g.rotation.y = h.i * 0.7; R.gfx.scene.add(g); R.dynamic.push(g); }
    if (!this.scav) this.dressBunks();
    if (this.def) this.def.build();
  }
  // Quick Raid: the map ends at a cordon round one slice of it (the same slice on every device: it comes off the room seed).
  // The world outside is still standing but nothing can be reached: a wall nobody walks or shoots through, no ground to
  // path over, no road for a machine to walk, and no hatch, camp or open ground left on the lists the rest of the game draws from.
  cordon() {
    const R = this.raid, W = R.world, S = this.slice = sliceOf(this.match.seed, W.xs, W.zs, W.roadW), hx = (S.x1 - S.x0) / 2, hz = (S.z1 - S.z0) / 2, T = 1.5, TALL = 60;
    for (const [x, z, a, b] of [[S.cx, S.z0 - T, hx + 2 * T, T], [S.cx, S.z1 + T, hx + 2 * T, T], [S.x0 - T, S.cz, T, hz], [S.x1 + T, S.cz, T, hz]]) { W.addCol(x, z, a, b, 0, 0, TALL, 2);
      const g = new THREE.Group(), across = a > b, len = 2 * (across ? a : b); g.position.set(across ? x : x + (x < S.cx ? T : -T), 0, across ? z + (z < S.cz ? T : -T) : z); if (!across) g.rotation.y = Math.PI / 2;
      const veil = new THREE.Mesh(new THREE.PlaneGeometry(len, 34), new THREE.MeshBasicMaterial({ color: 0xff6a3a, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, fog: false })); veil.position.y = 17; g.add(veil);
      const line = new THREE.Mesh(new THREE.BoxGeometry(len, 0.35, 0.35), new THREE.MeshBasicMaterial({ color: 0xff8a4a, fog: false })); line.position.y = 0.2; g.add(line);
      for (let u = -len / 2; u <= len / 2 + 0.1; u += len / 12) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 9, 0.3), line.material); post.position.set(u, 4.5, 0); g.add(post); }
      R.gfx.scene.add(g); R.dynamic.push(g); }
    if (W.nav) { const N = W.N, off = W.navOff; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = i + 0.5 - off, z = j + 0.5 - off; if (x < S.x0 || x > S.x1 || z < S.z0 || z > S.z1) W.nav[i + j * N] = 1; } }
    const keep = new Set(W.nodes.filter((n) => n.i >= S.i0 && n.i <= S.i1 && n.j >= S.j0 && n.j <= S.j1)); for (const n of keep) { n.links = n.links.filter((m) => keep.has(m)); n.rim = n.i === S.i0 || n.i === S.i1 || n.j === S.j0 || n.j === S.j1; } W.nodes = [...keep];
    W.openSpots = W.openSpots.filter((q) => this.inS(q, 3)); for (const k of Object.keys(W.camps)) if (!this.inS(W.camps[k], 12)) delete W.camps[k];
    W.extracts = W.extracts.filter((e) => this.inS(e, 2)); if (!W.extracts.length) { const n = W.nearestNode(S.cx, S.cz); W.extracts.push({ x: n.x + 3.2, z: n.z - 3.4, name: 'Tunnel hatch', r: 2.6 }); R._addProp('hatch', n.x + 3.2, n.z - 3.4, 0); }
  }
  // each squad member's bunk shows what they picked in the lobby
  dressBunks() {
    const R = this.raid; for (const g of this.bunkG || []) { R.gfx.scene.remove(g); const i = R.dynamic.indexOf(g); if (i >= 0) R.dynamic.splice(i, 1); } this.bunkG = [];
    (this.squad.members || []).slice(0, 4).forEach((m, i) => { const b = this.hq.bunks[i], room = (this.squad.rooms || {})[m.id] || {}; if (!b) return; const g = new THREE.Group(); g.position.set(b.x, 0, b.z);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 5), new THREE.MeshLambertMaterial({ color: 0x4a4038 })); post.position.y = 1.2; g.add(post);
      const ban = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.1), new THREE.MeshBasicMaterial({ color: ROOM.banner[(room.banner | 0) % ROOM.banner.length], side: THREE.DoubleSide })); ban.position.set(0.4, 1.75, 0); g.add(ban);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshBasicMaterial({ color: ROOM.light[(room.light | 0) % ROOM.light.length] })); lamp.position.set(0, 2.5, 0); g.add(lamp);
      R.gfx.scene.add(g); R.dynamic.push(g); this.bunkG.push(g);
      const prop = KIT_PROP[(room.kit | 0) % KIT_PROP.length]; if (prop && !this.propsDone) R._addProp(prop, b.x, b.z + (i % 2 ? 1.5 : -1.5), i); });
    this.propsDone = true;
  }
  afterPlayer() { const p = this.raid.player; p.scavRun = this.scav; p.safe = !this.scav; this.protT = this.scav && !this.pve ? RAIDKIT.prot : 0; /* fresh off the tunnel on a kit: a few seconds no runner can hurt you, gone the moment you fire */ this.owed = this.scav ? 0 : bagValue(p.bag) + p.weapons.reduce((a, w) => a + ((ITEMS[w.def.item] && ITEMS[w.def.item].v) || 0), 0); if (this.prog) { this.prog.stat('outings', 1); this.prog.save.save(); } }
  // Host (or alone): the map's population. Everything here comes off the match seed, so two devices that both
  // believed they were first build the same list and can hand over cleanly.
  spawn() {
    const R = this.raid, W = R.world, rng = mulberry32(this.match.seed * 31 + 5); const clear = (q, d = 90) => W.hqs.every((h) => Math.hypot(q.x - h.x, q.z - h.z) > d);
    const nT = this.makePlan(rng), nS = (this.quick ? 13 : 32) - nT, nD = this.quick ? Math.min(3, R.def.drones || 0) : R.def.drones || 0; // (a Quick Raid's slice is under a quarter of the ground)
    const camps = Object.keys(W.camps).filter((k) => /^scav/.test(k)).map((k) => W.camps[k]); let sid = 0;
    while (R.rivals.length < nS) { const n = Math.min(nS - R.rivals.length, 3 + (rng() < 0.5 ? 1 : 0)); const camp = camps[sid]; const s = camp && clear(camp, 60) ? camp : W.randomSpot(rng, (q) => clear(q, this.quick ? 60 : 90)) || this.mid(); const squad = { id: sid++, faction: 'scav', members: [] };
      for (let k = 0; k < n; k++) { const p = W.nearestFree(s.x + (rng() - 0.5) * 7, s.z + (rng() - 0.5) * 7) || [s.x, s.z]; const wpn = [['pistol', 'pistol', 'smg', 'shotgun', 'carbine', 'hunting_rifle'], ['pistol', 'smg', 'shotgun', 'carbine', 'carbine', 'hunting_rifle'], ['smg', 'shotgun', 'carbine', 'carbine', 'hunting_rifle', 'hunting_rifle']][R.def.danger | 0][Math.floor(rng() * 6)]; const v = new Rival(R, 'scav', p[0], p[1], squad, R.rivals.length, WEAPONS[wpn] ? wpn : 'pistol'); v.t = rng() * 20; squad.members.push(v); R.rivals.push(v); }
      R.squads.push(squad); }
    for (let i = 0; i < nD; i++) { const s = W.randomSpot(rng, (q) => clear(q, 70)) || this.mid(); R.drones.push(new Drone(R, s.x, s.z, i)); }
    R.al.spawnOpen(rng, this.quick, this.roam, (q, d) => clear(q, d) && (!this.quick || this.inS(q, 10))); // the support machines (aliens.js: OPEN_ALIENS)
  }
  // 3 to 5 machines walk in over the first two thirds of the raid, two raid bosses after them, and six drops and
  // caches (minutes 5 to 35). Same on every device (it is all off the seed).
  // A Quick Raid is the same shape in a third of the time: one or two machines (the second about five minutes in), one
  // boss at about seven minutes, and three drops and caches at about two, five and a half and nine and a half minutes.
  makePlan(rng = mulberry32(this.match.seed * 31 + 5)) {
    if (this.quick) { const T = this.len, n = 1 + Math.floor(rng() * 2), b = BOSS_KEYS[Math.floor(rng() * BOSS_KEYS.length)]; this.plan = [];
      for (let i = 0; i < n; i++) this.plan.push({ id: 100 + i, at: i === 0 ? 20 + rng() * 25 : T * 0.3 + rng() * 60, type: i % 2 ? 'gleaner' : 'pyre', node: Math.floor(rng() * 1e6) });
      this.plan.push({ id: 900, at: T * 0.44 + rng() * 45, type: BOSSES[b].type, boss: b, node: Math.floor(rng() * 1e6) });
      this.events = [{ k: 'drop', at: 110 + rng() * 30 }, { k: 'cache', at: 320 + rng() * 40 }, { k: 'drop', at: 560 + rng() * 40 }].map((e, i) => ({ ...e, i, s: Math.floor(rng() * 1e6) })); return n; }
    const nT = Math.min(5, 3 + Math.floor(rng() * 3)); this.plan = [];
    for (let i = 0; i < nT; i++) this.plan.push({ id: 100 + i, at: i === 0 ? 25 + rng() * 40 : (i / nT) * MATCH_TIME * 0.62 + rng() * 120, type: i % 2 ? 'gleaner' : 'pyre', node: Math.floor(rng() * 1e6) });
    // raid bosses: two different ones in a Raid, at about a third and two thirds of the clock; in HQ Defense one every twenty minutes
    const b0 = Math.floor(rng() * BOSS_KEYS.length), bn = this.roam ? 12 : 2;
    for (let j = 0; j < bn; j++) this.plan.push({ id: 900 + j, at: this.roam ? 600 + j * 1200 + rng() * 120 : MATCH_TIME * (0.3 + 0.32 * j) + rng() * 90, type: BOSSES[BOSS_KEYS[(b0 + j) % BOSS_KEYS.length]].type, boss: BOSS_KEYS[(b0 + j) % BOSS_KEYS.length], node: Math.floor(rng() * 1e6) });
    this.events = [{ k: 'drop', at: 300 + rng() * 60 }, { k: 'cache', at: 540 + rng() * 90 }, { k: 'drop', at: 840 + rng() * 90 }].concat(Array.from({ length: this.roam ? 24 : 3 }, (_, j) => ({ k: j % 3 === 1 ? 'cache' : 'drop', at: 1260 + j * 420 + rng() * 120 }))).map((e, i) => ({ ...e, i, s: Math.floor(rng() * 1e6) }));
    return nT;
  }

  // ------------------------------------------------------------ server notices
  sys(k, m) {
    const R = this.raid; if (R.disposed || this.ended) return;
    if (k === 'kills') { if (m.pk && typeof m.pk === 'object') this.pk = m.pk; const of = String(m.of || ''), by = m.by ? String(m.by) : null; if (by === this.net.me) { this.pkills++; R.player.stats.kills++; R.hud.hitmarker(true); R.hud.banner(m.bounty ? 'BOUNTY COLLECTED' : 'RUNNER DOWN', this.nameOf(of) + (m.bounty ? ' had a price on them' : ''), false); }
      else if (of !== this.net.me) R.toast(by ? this.nameOf(by) + ' killed ' + this.nameOf(of) : this.nameOf(of) + ' is dead');
      if (this.pve) this.pk = {}; /* nobody is ever wanted in a Co-op raid */ if ((this.pk[this.net.me] || 0) >= 2 && !this.wantedTold) { this.wantedTold = true; R.hud.warn('THERE IS A PRICE ON YOU', 4); } if (!(this.pk[this.net.me] >= 2)) this.wantedTold = false; }
    else if (k === 'roster') { if (R.coop) for (const rp of R.coop.list) this.dress(rp); }
    else if (k === 'over') this.matchOver();
    else if (k === 'lost') { if (R.over || !R.player) return; if (R.player.safe) this.leave('The wire to the server dropped'); else this.finish({ ok: false, cause: 'Lost the wire to the server. Whatever you carried stayed out there' }); }
  }
  matchOver() { const R = this.raid; if (R.over || this.ended) return; if (!this.scav && R.world.hqAt(R.player.pos.x, R.player.pos.z) === this.hq && !R.player.dead) this.leave('The sweep passed over the walls'); else this.finish({ ok: false, cause: 'The sweep took everything still outside the walls' }); }

  // ------------------------------------------------------------ player versus player
  pvpHit(target, dmg, head, hp) { const p = this.raid.player; if (this.pve) return; this.combatAt = this.raid.time; this.net.send('pvp', { d: r1(dmg), h: head ? 1 : 0, x: r1(p.pos.x), z: r1(p.pos.z) }, target.peer); }
  onPvp(d, from) {
    const R = this.raid, pl = R.player; if (this.pve || R.over || pl.dead || pl.safe || this.protT > 0 || this.isMate(from) || !this.who(from)) return; const dmg = Math.max(0, Math.min(160, +d.d || 0)); if (!dmg) return;
    const src = { pos: new THREE.Vector3(+d.x || 0, 0, +d.z || 0), netName: true, name: this.nameOf(from), peer: from, isPlayer: false }; this.lastHit = { peer: from, t: R.time }; this.combatAt = R.time;
    if (pl.downed && pl.selfDown) { R.hud.damageFrom(src.pos); pl.downHit(dmg, { type: 'bullet', from: src }); return; } // down alone: another runner can finish it
    if (pl.downed) { this.downBuf -= dmg; if (this.downBuf > 0) { R.hud.damageFrom(src.pos); pl.hurtT = 1; return; } pl.downed = false; pl.h.downed = false; pl.hp = 0; pl.dead = true; pl.h.die(); R.onPlayerDeath({ type: 'bullet', from: src }); return; }
    pl.takeDamage(dmg, { type: 'bullet', from: src, head: !!d.h }); R.hud.damageFrom(src.pos); R.combatT = 10;
  }
  // Death here is not the end of the raid: the pack stays where you fell, and you wake inside the walls with the free kit.
  onDeath(info) {
    const R = this.raid, p = R.player; if (this.ended) return true; this.deaths++;
    const by = info.from && info.from.peer ? info.from.peer : this.lastHit && R.time - this.lastHit.t < 14 ? this.lastHit.peer : null; this.net.send('died', { by });
    const cause = info.type === 'taken' ? 'Taken alive by a Gleaner' : info.type === 'fall' ? 'Fell from its grip' : info.type === 'beam' || info.type === 'heat' ? 'Burned by a heat ray' : info.type === 'stomp' ? 'Crushed underfoot' : info.type === 'rad' ? 'Cooked by a machine\'s radiation' : info.type === 'crush' ? 'Buried when a machine brought the building down' : by ? 'Killed by ' + this.nameOf(by) : info.from && info.from.isRival ? `Shot by ${info.from.name} of the ${info.from.F.n}` : info.from && info.from.netName && info.from.name ? 'Shot by ' + info.from.name : info.type === 'bleed' ? 'Bled out' : info.type === 'choke' ? 'Choked in the black smoke' : 'Killed';
    // the secure pouch keeps your most valuable stacks; everything else is on the body for whoever gets there first
    const bag = p.bag.filter((s) => ITEMS[s.id]).sort((a, b) => ITEMS[b.id].v * b.n - ITEMS[a.id].v * a.n); this.kept = this.scav ? [] : bag.slice(0, R.loadout.secure).map((s) => ({ id: s.id, n: s.n })); const lost = bag.slice(this.kept.length).map((s) => ({ id: s.id, n: s.n }));
    for (const w of p.weapons) { lost.push({ id: w.def.item, n: 1 }); if (w.mag > 0) lost.push({ id: w.load || w.def.ammo, n: w.mag }); }
    this.rep = deathReport(R, info, { cause, insured: this.scav ? {} : this.cover(), kept: this.kept, kit: this.scav, sweep: R.timeLeft <= 0 }); // (now, while the pack is still on you)
    p.bag.length = 0; p.weapons = []; R.hud.closePanels(); R.audio.stopLoop('heart'); R.audio.sting('sting_death', 0.7);
    const pack = info.type !== 'taken' && lost.length ? R.dropLoot(p.pos.x, p.pos.z, 'body', lost.slice(0, 40), this.nameOf(this.meId()) + '\'s pack', { mine: true, pb: true, y: p.pos.y }) : null;
    this.claim(lost, pack, info.type === 'taken');
    if (this.scav || R.timeLeft <= 0) { this.finish({ ok: false, cause, rep: this.rep }); return true; }
    this.respawnT = 8; R.input.setEnabled(false); R.hud.banner('YOU DIED', cause + ' · your pack is where you fell', true); R.hud.deathCard(this.rep); this.cause = cause; return true;
  }
  // Insurance. The policy was written down (by the server, or in the save) when it was bought inside the walls; dying turns
  // it into a claim, paid into the stash once this raid is over. All this device may do is say what was NOT lost after all:
  // what stayed in the secure pouch or had already been used, and anything picked back up off the body later. In a Raid the
  // match server also watches the pack itself, and strikes off whatever any runner takes from it.
  claim(lost, pack, taken) {
    const cov = this.cover(), ids = Object.keys(cov); if (!ids.length || this.scav) return; const mid = this.match.id, have = tally(lost), keep = [], left = {};
    for (const id of ids) { const n = taken ? cov[id] : Math.min(cov[id], have[id] || 0); if (cov[id] - n > 0) keep.push([id, cov[id] - n]); if (n > 0) left[id] = n; }
    if (pack && Object.keys(left).length) this.packs.push({ c: pack, it: { ...left } });
    const A = this.api, go = async () => { if (keep.length) await A.call('ins_void', { match: mid, items: keep }); if (this.roam) await A.call('ins_died', { match: mid }); else setTimeout(() => A.call('state'), 2500); }; go(); // (in a Raid the death itself reaches the account through the match server)
    if (Object.keys(left).length) setTimeout(() => { if (!this.raid.disposed) this.raid.toast('Insured: ' + listText(left) + (this.roam ? ' — back in your stash at your next outing' : ' — back in the stash when this raid is over') + ', unless somebody takes it off your body'); }, 3000);
  }
  // an insured thing lifted off your own body (by you or anybody) was not lost. Alone, or in HQ Defense, nobody else will say so.
  packWatch() { for (const pk of this.packs) { const now = tally(pk.c.items), gone = []; for (const id in pk.it) { const d = pk.it[id] - (now[id] || 0); if (d > 0) { gone.push([id, d]); pk.it[id] -= d; } } if (gone.length && (this.roam || !this.raid.coop || !this.raid.coop.list.length)) this.api.call('ins_void', { match: this.match.id, items: gone }); } }
  freeKit() { const k0 = FREE_KITS[Math.min(FREE_KITS.length - 1, this.up('quarters'))], k = this.perk ? rankKit(k0, this.perk) : k0; const bag = k.bag.map(([id, n]) => ({ id, n })); this.owed += bagValue(bag) + k.w.reduce((a, w) => a + ((ITEMS[WEAPONS[w].item] && ITEMS[WEAPONS[w].item].v) || 0), 0); for (const s of this.kept) bagAdd(bag, s.id, s.n, this.raid.player.slots); this.kept = []; return { weapons: k.w.slice(), bag }; }

  // ------------------------------------------------------------ walls
  // nobody but the squad it belongs to gets inside a compound: not other players, not Scavengers
  keepOut(e) { const W = this.raid.world, h = W.hqAt(e.pos.x, e.pos.z, 1.4); if (!h) return false; const dx = e.pos.x - h.x, dz = e.pos.z - h.z, m = h.hs + 1.4; if (Math.abs(dx) > Math.abs(dz)) e.pos.x = h.x + Math.sign(dx || 1) * m; else e.pos.z = h.z + Math.sign(dz || 1) * m; if (e.isRival) { e.goal = null; e.path = null; e.t = Math.min(e.t, 1); if (e.state === 'combat') { e.state = 'roam'; e.enemy = null; } } return true; }

  // ------------------------------------------------------------ per frame
  update(dt) {
    const R = this.raid, p = R.player, W = R.world, now = performance.now(); if (this.ended) return;
    if (!this.roam) { R.timeLeft = Math.max(0, (this.endAt - now) / 1000); if (now - this.endAt > 52000) { this.matchOver(); return; } } // (the server calls time; this is for when its word never arrives)
    if (this.slice) this.hold(dt);
    if (this.protT > 0) { this.protT = p.lit || p.stats.shots > 0 ? 0 : this.protT - dt; if (this.protT <= 0) R.toast(p.stats.shots > 0 ? 'You fired: the tunnel\'s grace is gone' : 'You are on your own now'); else R.hud.warn('FRESH OFF THE TUNNEL · NO RUNNER CAN HURT YOU FOR ' + Math.ceil(this.protT) + 's', 0.4, true); }
    // safe inside your own walls, once the fight has been left behind for a few seconds
    if (!p.downed) this.downBuf = 40; // a downed runner takes a little finishing
    const here = W.hqAt(p.pos.x, p.pos.z); const mine = !!here && here === this.hq && !this.scav; if (p.lit || p.hurtT > 0.3) this.combatAt = Math.max(this.combatAt, R.time - 1);
    const safe = mine && R.time - this.combatAt > 5 && !p.dead && !(this.def && this.def.sg); /* nothing is safe while the walls are under siege */ if (safe !== p.safe) { p.safe = safe; if (safe && R.time > 3) R.toast('Inside the walls. Nothing reaches you here.'); R.hud.dirty = true; }
    if (!mine && !p.dead && this.keepOut(p)) { this.warnT -= dt; if (this.warnT <= 0) { this.warnT = 4; R.toast(this.scav ? 'No Scavenger walks into a crew\'s compound.' : 'Not your walls.'); } }
    if (safe) { this.healT += dt; if (this.healT > 1) { this.healT = 0; if (p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 4 + (this.def ? this.def.heal() : 0)); p.bleed = 0; } }
    // respawn
    if (this.respawnT > 0) { this.respawnT -= dt; R.hud.warn('BACK INSIDE THE WALLS IN ' + Math.ceil(this.respawnT), 0.4); if (this.respawnT <= 0) { if (R.timeLeft <= 0) { this.finish({ ok: false, cause: this.cause || 'Killed', rep: this.rep }); return; } R.hud.deathCard(null); p.respawn(this.hq.spawn, this.freeKit()); p.safe = true; R.input.setEnabled(true); R.hud.banner(HQ_NAMES[this.slot].toUpperCase(), 'The quartermaster hands you what there is', false); R.audio.play('medkit', { vol: 0.6 }); } }
    // pings and hails
    const inp = R.input; if (inp.consume('ping') && !p.dead) this.ping(); if (inp.consume('hail') && !p.dead) R.hud.openWheel();
    for (let i = this.pings.length - 1; i >= 0; i--) { this.pings[i].t -= dt; if (this.pings[i].t <= 0) this.pings.splice(i, 1); }
    // the host runs arrivals and events
    this.evT -= dt; if (this.evT <= 0) { this.evT = 1; this.district(); if (!R.isGuest) this.hostTick(); this.checkContracts(); if (this.roam && R.coop && (this.nmT = (this.nmT || 0) - 1) <= 0) { this.nmT = 8; this.net.send('nm', { n: this.myName, h: this.prog ? this.prog.d.stats.siege | 0 : 0, g: this.gen }); } if (this.def) this.def.tick(); if (this.packs.length) this.packWatch(); }
    if (this.def) this.def.update(dt);
  }
  // Quick Raid: nothing crosses the cordon. Runners and Scavengers are stopped by the wall and the walk grid; this is the
  // net under that, and what turns back a machine or a probe that was chasing somebody along the line.
  hold(dt) {
    const R = this.raid, p = R.player, S = this.slice, fix = (v, m) => { const x = Math.max(S.x0 + m, Math.min(S.x1 - m, v.x)), z = Math.max(S.z0 + m, Math.min(S.z1 - m, v.z)); if (x === v.x && z === v.z) return false; v.x = x; v.z = z; return true; };
    fix(p.pos, 0.35); for (const T of R.tripods) if (T.state !== 'dead') fix(T.pos, 5); for (const D of R.drones) if (!D.dead) fix(D.pos, 2); for (const A of R.al.list) if (!A.dead) fix(A.pos, 2); for (const v of R.rivals) if (!v.dead) fix(v.pos, 0.35);
    this.lineT = (this.lineT || 0) - dt; if (this.lineT <= 0 && !p.dead && !this.inS(p.pos, 2.2)) { this.lineT = 8; R.toast('The cordon. This raid is fought inside the line.'); }
    if (!this.toldQ && R.time > 5) { this.toldQ = true; R.toast('Quick Raid · fifteen minutes · the burning line is the edge of the map'); }
  }
  hostTick() {
    const R = this.raid, W = R.world, el = this.elapsed(); if (!this.plan) { this.makePlan(); for (const e of this.events) if (e.at < el - 15) this.fired[e.i] = true; } // took over as host: what has already walked in is on the map
    for (const pl of this.plan) { if (el < pl.at || R.tripods.some((t) => t.id === pl.id)) continue; const edge = W.nodes.filter((n) => (this.slice ? n.rim : n.i === 0 || n.j === 0 || n.i === W.xs.length - 1 || n.j === W.zs.length - 1) && W.hqs.every((h) => Math.hypot(n.x - h.x, n.z - h.z) > 70)); const n = edge[pl.node % edge.length] || W.nodes[0];
      if (pl.boss && R.tripods.some((t) => t.variant && t.state !== 'dead')) { pl.at = el + 120; continue; } // one boss on the map at a time
      const T = new Tripod(R, n, { id: pl.id, type: pl.type, boss: pl.boss }); R.tripods.push(T); if (R.coop) R.coop.sendLate(T, 't'); this.announce({ k: 'tripod', x: Math.round(n.x), z: Math.round(n.z), g: pl.type === 'gleaner' ? 1 : 0, b: pl.boss }); }
    for (const e of this.events) { if (this.fired[e.i] || el < e.at) continue; this.fired[e.i] = true; const rng = mulberry32(e.s); const s = W.randomSpot(rng, (q) => (this.slice ? this.inS(q, 30) && W.hqs.every((h) => Math.hypot(q.x - h.x, q.z - h.z) > 80) : W.hqs.every((h) => Math.hypot(q.x - h.x, q.z - h.z) > 120) && Math.hypot(q.x, q.z) < W.half * 0.7)) || this.mid();
      const items = e.k === 'cache' ? [{ id: 'strongbox', n: 1 }, { id: 'jewelry', n: 2 }, { id: 'a50', n: 4 }] : [{ id: ['w_carbine', 'w_rifle', 'w_shotgun'][Math.floor(rng() * 3)], n: 1 }, { id: 'a556', n: 60 }, { id: 'medkit', n: 2 }, { id: 'emp', n: 1 }, { id: 'smoke', n: 2 }, { id: 'a308', n: 20 }].filter((it) => ITEMS[it.id]);
      const c = R.dropLoot(s.x, s.z, e.k === 'cache' ? 'crate' : 'weapon', items, e.k === 'cache' ? 'Sealed strongbox' : 'Supply drop', { mark: true, markLabel: e.k === 'cache' ? 'Strongbox' : 'Supply drop' }); if (c) this.announce({ k: e.k, i: e.i, x: Math.round(c.x), z: Math.round(c.z) }); }
  }
  announce(d) { this.net.send('owev', d); this.showEvent(d); }
  onEvent(d, from) { const co = this.raid.coop; if (!co || from !== co.hostPeer) return; if (typeof d.i === 'number') this.fired[d.i | 0] = true; this.showEvent(d); }
  showEvent(d) {
    if (d.k === 'bossdown') return Tripod.felled(this.raid, d); const R = this.raid, p = R.player, x = +d.x || 0, z = +d.z || 0; const dir = COMPASS[Math.round(Math.atan2(x - p.pos.x, z - p.pos.z) / (Math.PI / 4) + 8) % 8]; const far = Math.round(Math.hypot(x - p.pos.x, z - p.pos.z) / 10) * 10;
    if (d.k === 'tripod' && BOSSES[d.b]) { const BV = BOSSES[d.b]; R.hud.banner('RAID BOSS · ' + BV.n.toUpperCase(), BV.line + ' From the ' + dir + ' · ' + far + ' m · marked for every crew', true); R.audio.play('tripod_hymn', { pos: _v.set(x, 20, z), max: 2400, vol: 1, rate: 0.8 }); R.audio.sting('sting_chapter', 0.6); }
    else if (d.k === 'tripod') { R.hud.banner(d.g ? 'A COLLECTOR WALKS IN' : 'A TRIPOD WALKS IN', 'From the ' + dir + ' · ' + far + ' m', true); R.audio.play('tripod_hymn', { pos: _v.set(x, 20, z), max: 900, vol: 0.9 }); }
    else if (d.k === 'drop') { R.hud.banner('SUPPLY DROP', 'Down to the ' + dir + ' · ' + far + ' m' + (this.up('watch') ? ' · marked' : ''), false); R.audio.play('radio_blip', { vol: 0.9 }); R.spawnGadget('flare', new THREE.Vector3(x, 30, z), new THREE.Vector3(0, 0, 0), true); }
    else if (d.k === 'cache') { R.hud.banner('A STRONGBOX HAS BEEN FOUND', 'To the ' + dir + ' · ' + far + ' m' + (this.roam ? ' · the Scavengers heard that too' : ' · every crew heard that'), false); R.audio.play('radio_blip', { vol: 0.9 }); }
  }

  // ------------------------------------------------------------ contracts
  // which district of the Reach the player is standing in: its name on arrival, its air, and a mark towards the 'three districts' feat
  district() { const R = this.raid, W = R.world; if (!W.regs || !R.player) return; const b = W.biomeAt(R.player.pos.x, R.player.pos.z); if (b === this.dist) return; const first = this.dist === null; this.dist = b; this.seen[b] = 1; R.gfx.district({ suburb: 'dusk', forest: 'forest', mountain: 'alpine' }[b]); if (!first) R.hud.banner(DISTRICTS[b].toUpperCase(), { suburb: 'The town · rebar for the ramparts', forest: 'The pines · timber for the bracing', mountain: 'The ridge · quarry steel, and the richest pickings' }[b], false); }
  creditBoss() { this.award('boss', 1); this.net.send('xpb', {}); this.warAdd('boss'); } // a raid boss is the whole crew's kill, like any machine
  warAdd(k, n = 1) { if (!this.roam) this.net.send('war', { k, n }); } // the week's shared goal: the device running the AI tells the match server, which keeps (and caps) the raid's count
  credit(kind, who, n = 1) { if (kind === 'tripod' || kind === 'free') this.warAdd(kind, n); if (!who) return; if (who === this.raid.player) { this.progress(kind, n); if (kind !== 'tripod') this.award(kind, n); } else if (who.remote) this.net.send('kc', { k: kind, n }, who.peer); if (kind === 'tripod') { this.award('tripod', 1); this.net.send('xpk', {}); } } // a Tripod is the whole crew's kill
  // free roam: XP, feats and rank for what was just done
  award(kind, n = 1) {
    const P = this.prog, R = this.raid; if (this.def && !R.disposed) this.def.feat(kind, n); /* (trophies on the compound) */ if (!P || R.disposed) return; const was = P.rank, pk = P.perks, feats = [];
    if (kind === 'bank') { feats.push(...P.dayBank(Object.keys(this.seen)), ...P.stat('bankV', Math.round(n))); if (!this.deaths && this.banked >= 1000) feats.push(...P.stat('clean', 1, true)); } else feats.push(...P.stat(kind, kind === 'contract' ? 1 : n));
    let base = kind === 'bank' ? n / 3 : kind === 'contract' ? n / 2 : (XP[kind] || 0) * n; if (kind === 'tripod') base *= pk.tripodMul;
    const xp = Math.round(base * this.mapMul * pk.xpMul * P.streakMul()); if (xp > 0) { P.gain(xp); R.toast('+' + xp + ' XP'); } this.xpGot += xp + feats.reduce((a, f) => a + f.xp, 0);
    let wait = 0; const later = (fn) => { setTimeout(() => { if (!R.disposed && !this.ended) fn(); }, wait); wait += 3600; };
    for (const f of feats) later(() => { R.hud.banner('FEAT · ' + f.n.toUpperCase(), '+' + f.xp + ' XP · supplies sent to your stash', false); R.audio.sting('sting_discover', 0.6); });
    const now = P.rank; if (now > was) { this.perk = P.perks; R.player.slots = Math.max(R.player.slots, this.perk.slots); const got = UNLOCKS.filter((u) => u[0] > was && u[0] <= now).map((u) => u[1]); later(() => { R.hud.banner('RANK ' + now + ' · ' + RANK_TITLES[now - 1].toUpperCase(), got.join(' · ') || 'Keep going', false); R.audio.sting('sting_chapter', 0.7); }); }
    if (feats.length || now > was) this.setSquad(this.api.view());
    P.save.save(); R.hud.dirty = true;
  }
  progress(kind, n = 1, fromMate) { let hit = false; for (const c of this.contracts) if (c.id === kind && !c.paid) { c.have = Math.min(c.n, c.have + n); hit = true; } if (!hit) return; if (!fromMate) this.net.send('ctr', { k: kind, n }); this.raid.hud.dirty = true; this.raid.audio.play('objective_update', { vol: 0.6 }); }
  checkContracts() { this.contracts.forEach((c, i) => { if (c.paid || c.asked || c.have < c.n) return; c.asked = true; this.api.call('claim', { match: this.match.id, i }).then((r) => { if (!r || (!r.ok && r.err !== 'Already paid.')) { setTimeout(() => { c.asked = false; }, 5000); return; } c.paid = true; this.raid.hud.dirty = true; if (r && r.ok && !this.raid.disposed) { this.setSquad(r.squad); this.award('contract', c.pts); this.raid.hud.banner('CONTRACT PAID', Object.keys(r.paid || {}).map((k) => r.paid[k] + ' ' + (ITEMS[k] ? ITEMS[k].n : k)).join(', ') + (this.roam ? ' — in your stash' : ' — in the squad stash'), false); this.raid.audio.sting('sting_discover', 0.7); } }); }); }
  objective() {
    const p = this.raid.player; const head = this.scav ? 'Scavenger kit — one life, no pouch. Fill your pack and <b>slip away at a hatch</b>' : p.safe ? '<b>' + HQ_NAMES[this.slot] + '</b> — safe inside the walls' : (this.pk[this.net.me] || 0) >= 2 ? '<b>WANTED</b> — every crew can see you' : (this.roam ? 'HQ Defense — loot, survive, <b>bank it at ' : 'Loot, survive, <b>bank it at ') + HQ_NAMES[this.slot] + '</b>';
    return head + this.contracts.map((c) => '<br>' + (c.paid ? '✓ ' : '') + c.text.replace(/[&<>]/g, '') + (c.paid ? '' : ' <b>' + Math.floor(c.have) + '/' + c.n + '</b>')).join('') + (this.def ? this.def.objective() : '');
  }

  // ------------------------------------------------------------ markers
  targets(out) {
    const R = this.raid, p = R.player, W = R.world, co = R.coop;
    if (co) for (const rp of co.list) { if (rp.dead || !rp.net) continue; if (this.friend(rp)) out.push({ x: rp.pos.x, z: rp.pos.z, y: 2.1, label: rp.downed ? rp.name + ' DOWN' : rp.name, c: rp.downed ? 'bad' : 'ex', who: 1 }); else if ((this.pk[rp.peer] || 0) >= 2 && !rp.safe) out.push({ x: rp.pos.x, z: rp.pos.z, y: 2.3, label: 'WANTED · ' + rp.name, c: 'bad', who: 1 }); }
    for (const g of this.pings) out.push({ x: g.x, z: g.z, y: 1, label: g.n, c: 'obj' });
    if (this.up('watch') >= 1 || (this.perk && this.perk.marks)) for (const c of W.loot) if (c.mark && !c.opened) out.push({ x: c.x, z: c.z, y: 1, label: c.markLabel || 'Cache', c: 'obj' });
    for (const T of R.tripods) if (T.variant && T.state !== 'dead') out.push({ x: T.pos.x, z: T.pos.z, y: 22, label: T.bossName, c: 'obj' });
    if (this.def) this.def.targets(out);
    if (!this.scav && W.hqAt(p.pos.x, p.pos.z) !== this.hq) out.push({ x: this.hq.gate.x, z: this.hq.gate.z, y: 2, label: HQ_NAMES[this.slot], c: 'ex' });
    let best = null, bd = 1e9; for (const e of W.extracts) { const d = Math.hypot(e.x - p.pos.x, e.z - p.pos.z); if (d < bd) { bd = d; best = e; } } if (best && (this.scav || bd < 160)) out.push({ x: best.x, z: best.z, y: 1.5, label: this.scav ? 'Way out' : 'Tunnel home', c: 'ex' });
    return out;
  }
  addPing(x, z, n) { this.pings.push({ x, z, n: n || 'Ping', t: 14 }); if (this.pings.length > 5) this.pings.shift(); this.raid.audio.play('radio_blip', { vol: 0.5 }); }
  ping() { const R = this.raid, cam = R.gfx.camera; cam.getWorldDirection(_d); const o = cam.position; let t = R.world.raycast(o.x, o.y, o.z, _d.x, _d.y, _d.z, 220, _hit); if (_d.y < 0) t = Math.min(t, -o.y / _d.y); const x = o.x + _d.x * t, z = o.z + _d.z * t; this.addPing(x, z, 'Your ping'); this.net.send('ping', { x: r1(x), z: r1(z) }); }
  hail() { const R = this.raid; if (R.time - (this.hailAt || -9) < 4) return; this.hailAt = R.time; const i = Math.floor(Math.random() * 3); this.net.send('hail', { i }); R.toast('You call out: you are not here to fight'); R.noise(R.player.pos, 30, 0.4, R.player); }

  // ------------------------------------------------------------ the compound's stations
  interact(best, p) {
    const R = this.raid; if (best && best.type === 'extract') { best.label = this.scav ? 'SLIP AWAY WITH YOUR HAUL' : 'TAKE THE TUNNEL HOME'; best.time = 5; return best; }
    if (this.scav || !this.hq || R.world.hqAt(p.pos.x, p.pos.z) !== this.hq) return best; const h = this.hq; let st = null, bd = 2.5;
    const me = (this.squad.members || []).findIndex((m) => m.id === this.meId());
    const S = [['stash', h.stash, this.roam ? 'OPEN YOUR STASH' : 'OPEN THE SQUAD STASH', 0.3], ['bench', h.bench, 'WORKBENCH — UPGRADES AND CRAFTING', 0.3], ['board', h.board, this.roam ? 'RADIO — CONTRACTS AND CREW' : 'RADIO — CONTRACTS AND STANDINGS', 0.3], ['hatch', h.hatch, this.roam ? 'LEAVE ASHGROVE — bank everything you carry' : 'END YOUR RAID — bank everything you carry', 3], ['bunk', h.bunks[Math.max(0, me)], 'YOUR BUNK', 0.3]]; if (this.def) { S.push(['war', h.flag, 'THE FLAG — DEFENCES, BUILDING, COLOURS', 0.3]); this.def.stations(S); }
    for (const [k, at, label, time] of S) { if (!at) continue; const d = Math.hypot(at.x - p.pos.x, at.z - p.pos.z); if (d < bd) { bd = d; st = { type: 'ow', key: k, st: k, label, time }; } }
    return st || best;
  }
  use(b) { if (b.st === 'stash') this.openStash(); else if (b.st === 'bench') this.openBench(); else if (b.st === 'board') this.openBoard(); else if (b.st === 'bunk') this.openBunk(); else if (b.st === 'hatch') { if (this.def && this.def.sg) { this.raid.toast('Not while the walls are under siege'); this.raid.audio.play('ui_error'); } else this.leave(); } else if (b.st === 'war' && this.def) this.def.open(); else if (this.def) this.def.use(b.st); }
  extract() { // a neutral hatch: Scavenger runners leave the map with what they hold; crews take the tunnel home
    const R = this.raid, p = R.player; R.audio.play('hatch_open');
    if (this.scav) { this.leave('You slipped away down the tunnel'); return; }
    p.pos.set(this.hq.spawn.x, 0, this.hq.spawn.z); p.camYaw = this.hq.spawn.yaw; this.combatAt = -99; R.gfx.flash = 0.5; R.toast('You come up inside your own walls');
  }
  // alien tech built into the HQ (opendata HQ_UP: lance, shroud, harness)
  applyTech() { const p = this.raid.player; if (!p || this.scav) return; p.slots = (this.perk ? this.perk.slots : 12) + 3 * this.up('harness') + this.gb.slots; p.machMul = 1 + 0.2 * this.up('lance'); p.radMul = 1 - 0.35 * this.up('shroud'); }
  setSquad(v) { if (!v || typeof v !== 'object') return; const rooms = JSON.stringify(this.squad.rooms || {}); this.squad = v; if (this.stashC) this.stashC.items = this.stashItems(); if (this.def && this.def.srv) this.def.sync(v); const R = this.raid; if (R.player) { R.loadout.secure = 2 + this.up('lockers') + (this.perk ? this.perk.secure : 0) + this.gb.secure; const mh = 100 + 10 * this.up('infirmary') + (this.perk ? this.perk.hp : 0); if (mh !== R.player.maxHp) { R.player.maxHp = mh; R.player.hp = Math.min(R.player.hp, mh); } this.applyTech(); } if (this.hq && rooms !== JSON.stringify(v.rooms || {})) this.dressBunks(); R.hud.dirty = true; }
  stashItems() { const st = this.squad.stash || {}; return Object.keys(st).filter((id) => ITEMS[id] && st[id] > 0).sort((a, b) => (ITEMS[a].cat < ITEMS[b].cat ? -1 : ITEMS[a].cat > ITEMS[b].cat ? 1 : ITEMS[b].v - ITEMS[a].v)).map((id) => ({ id, n: st[id] })); }
  async stashCall(x, undo) {
    if (this.busy) { this.raid.toast('The quartermaster is still counting'); return null; } this.busy = true; const r = await this.api.call('stash', { ...x, match: this.match.id }); this.busy = false; const R = this.raid; if (R.disposed) return null;
    if (!r || !r.ok) { undo && undo(); R.toast((r && r.err) || 'The stash did not answer'); R.audio.play('ui_error'); R.hud.dirty = true; return null; }
    this.setSquad(r.squad); // only what was found out there counts: taking kit out of the stash and putting it back earns nothing
    let gain = 0; if (r.dv < 0) this.owed += -r.dv; else if (r.dv > 0) { gain = Math.max(0, r.dv - this.owed); this.owed = Math.max(0, this.owed - r.dv); }
    if (gain > 0) { this.banked += gain; this.progress('haul', gain); this.award('bank', gain); } if ((r.kept || []).some((k) => k[0] === 'strongbox')) { this.progress('cache', 1); this.award('cache', 1); }
    R.hud.dirty = true; return r;
  }
  openStash() { this.api.call('state').then((r) => { if (r && r.ok) this.setSquad(r.squad); }); this.stashC = { stash: true, kind: 'crate', label: (this.roam ? 'Your stash · ' : 'Squad stash · ') + HQ_NAMES[this.slot], items: this.stashItems() }; this.raid.hud.openLoot(this.stashC); }
  // take one stack out of the stash (the server decides what was really there)
  async stashTake(c, idx) {
    const R = this.raid, p = R.player, it = c.items[idx]; if (!it) return false; const def = ITEMS[it.id]; const n = Math.min(it.n, def.stack || 1);
    const asWeapon = def.cat === 'weapon' && p.weapons.length < 2; if (!asWeapon) { const t = p.bag.map((s) => ({ ...s })); if (bagAdd(t, it.id, n, p.slots) === n) { R.toast('Pack is full'); R.audio.play('ui_error'); return false; } }
    const r = await this.stashCall({ take: [[it.id, n]] }); if (!r) return false;
    for (const [id, k] of r.got || []) { const d = ITEMS[id]; if (!d) continue; if (d.cat === 'weapon' && p.weapons.length < 2) { const w = { id: d.weapon, def: WEAPONS[d.weapon], mag: 0 }; p.weapons.push(w); if (p.weapons.length === 1) { p.wi = 0; p.h.setWeapon(w.id); } R.audio.play('item_equip'); } else { const left = bagAdd(p.bag, id, k, p.slots); if (left > 0) await this.stashCall({ put: [[id, left]] }); R.audio.play('item_pickup', { vol: 0.8 }); } }
    R.hud.dirty = true; return false;
  }
  async stashPut(idx) { const R = this.raid, p = R.player, s = p.bag[idx]; if (!s || this.busy) return; p.bag.splice(idx, 1); R.audio.play('item_drop'); const r = await this.stashCall({ put: [[s.id, s.n]] }, () => bagAdd(p.bag, s.id, s.n, p.slots + 4)); if (r && !(r.kept || []).length) { bagAdd(p.bag, s.id, s.n, p.slots + 4); R.toast('The vault has no shelf left for that. Upgrade it at the workbench.'); } }
  async stowWeapon(i) { const R = this.raid, p = R.player, w = p.weapons[i]; if (!w || this.busy) return; p.weapons.splice(i, 1); p.wi = 0; p.h.setWeapon(p.weapons[0] ? p.weapons[0].id : null); const put = [[w.def.item, 1]]; if (w.mag > 0) put.push([w.load || w.def.ammo, w.mag]); const r = await this.stashCall({ put }, () => { p.weapons.push(w); if (p.weapons.length === 1) p.h.setWeapon(w.id); }); if (r && !(r.kept || []).some((k) => k[0] === w.def.item)) { p.weapons.push(w); if (p.weapons.length === 1) p.h.setWeapon(w.id); R.toast('The vault has no shelf left for that.'); } }
  async storeAll() { const p = this.raid.player; if (this.busy || !p.bag.length) return; const was = p.bag.map((s) => ({ ...s })); const put = was.map((s) => [s.id, s.n]); p.bag.length = 0; const r = await this.stashCall({ put }, () => { for (const s of was) p.bag.push(s); }); if (r) { const kept = {}; for (const [id, n] of r.kept || []) kept[id] = (kept[id] || 0) + n; for (const s of was) { const k = Math.min(s.n, kept[s.id] || 0); kept[s.id] = (kept[s.id] || 0) - k; if (s.n - k > 0) bagAdd(p.bag, s.id, s.n - k, p.slots + 4); } if (p.bag.length) this.raid.toast('The vault is full: some of it stayed in your pack.'); } }

  panel(title, sub) { const hud = this.raid.hud; hud.closePanels(); const el = mk('div', 'panel glass'); hud.ui.appendChild(el); hud.panel = { el, kind: 'ow' }; this.raid.uiOpen = true; const I = this.raid.input; I.move.x = I.move.y = 0; I.held = {};
    const head = mk('div', 'p-head'); head.appendChild(mk('h2', '', title)); head.appendChild(mk('span', 'sub', sub || '')); const x = mk('button', 'x', 'CLOSE'); x.onclick = () => { this.raid.audio.play('ui_back'); hud.closePanels(); }; head.appendChild(x); el.appendChild(head); const body = mk('div', 'list'); body.style.marginTop = '12px'; el.appendChild(body); return { el, body, open: () => hud.panel && hud.panel.el === el }; }
  costText(cost) { const st = this.squad.stash || {}; return Object.keys(cost).map((k) => cost[k] + ' ' + (ITEMS[k] ? ITEMS[k].n : k) + ' (' + (st[k] || 0) + ')').join(' · '); }
  row(body, title, text, action, can, fn) { const b = mk('button', 'it' + (can ? '' : ' lock')); const n = mk('span', 'n'); n.appendChild(mk('b', '', title)); n.appendChild(mk('span', '', text)); b.appendChild(n); if (action) b.appendChild(mk('span', 'a', action)); b.onclick = () => { if (!can || this.busy) { this.raid.audio.play('ui_error'); return; } fn(); }; body.appendChild(b); return b; }
  openBench() {
    const P = this.panel('WORKBENCH', this.roam ? 'Paid for out of your stash · yours to keep' : 'Paid for out of the squad stash · shared by the squad · wiped with the season'); const A = this.raid.audio;
    const act = async (op, x) => { this.busy = true; const r = await this.api.call(op, x); this.busy = false; if (this.raid.disposed) return; if (r && r.ok) { this.setSquad(r.squad); A.play('item_equip'); } else { this.raid.toast((r && r.err) || 'The server did not answer'); A.play('ui_error'); } if (P.open()) render(); };
    const render = () => { P.body.textContent = ''; const st = this.squad.stash || {};
      const insRows = () => { // insurance: only what this account drew from the stash this raid (the ledger is the server's, or the save's), never the free kit
        const me = this.me(), mid = this.match.id, led = me.out && me.out.m === mid ? me.out.it : {}, cov = this.cover(), carry = this.raid.carried(), bank = this.squad.banked || 0, when = this.roam ? 'at your next outing' : 'when this raid is over'; let any = false;
        for (const id in led) { const n = Math.min(led[id], carry[id] || 0) - (cov[id] || 0), pr = premium(id, n); if (n <= 0 || !pr || !ITEMS[id]) continue; any = true; this.row(P.body, 'Insure ' + (n > 1 ? n + ' × ' : '') + ITEMS[id].n, 'Premium ' + pr + ' of the ' + bank + ' rations banked. Die carrying it and it is back in the stash ' + when + ', unless it is lifted off your body.', 'INSURE', bank >= pr, () => act('insure', { match: mid, items: [[id, n]] })).dataset.ins = id; }
        if (Object.keys(cov).length) this.row(P.body, 'Insured this raid', listText(cov) + '. Put it back on the shelf and the cover ends.', '', true, () => {}); else if (!any) this.row(P.body, 'Insurance', 'Draw kit from the stash and it can be insured here for a fifth of its worth, paid out of the rations banked. The free kit cannot be insured.', '', true, () => {});
        const due = (me.claims || []).reduce((t, c) => { for (const id in c.it) t[id] = (t[id] || 0) + c.it[id]; return t; }, {}); if (Object.keys(due).length) this.row(P.body, 'On its way back', listText(due) + ' · ' + when, '', true, () => {}); };
      for (const k in HQ_UP) { const U = HQ_UP[k], lv = this.up(k), cost = U.cost[lv]; const need = this.prog && cost ? UP_RANK[lv] || 1 : 1, rk = this.prog ? this.prog.rank : 99; const can = !!cost && rk >= need && Object.keys(cost).every((c) => (st[c] || 0) >= cost[c]); this.row(P.body, U.n + ' · level ' + lv + '/' + U.max, (U.d[lv] || '') + (cost ? ' Next: ' + (U.d[lv + 1] || '') + ' — ' + (rk < need ? 'needs rank ' + need + ' · ' : '') + this.costText(cost) : ' Complete.'), cost ? (rk < need ? 'RANK ' + need : 'BUILD') : '', can, () => act('up', { k })); }
      insRows(); // (after the upgrades, before the long list of recipes)
      for (const r of RECIPES) { if (!ITEMS[r.out]) continue; const ok = r.tier <= this.up('workshop'); const can = ok && Object.keys(r.cost).every((c) => (st[c] || 0) >= r.cost[c]); this.row(P.body, 'Make ' + r.n + ' × ' + ITEMS[r.out].n, ok ? this.costText(r.cost) + ' — goes to the stash' : 'Needs workshop level ' + r.tier, ok ? 'MAKE' : '', can, () => act('craft', { r: r.id })); } };
    render();
  }
  openBoard() {
    const P = this.panel('THE RADIO', 'Raid ' + this.match.id.slice(0, 4).toUpperCase() + ' · ' + HQ_NAMES[this.slot]);
    for (const c of this.contracts) this.row(P.body, (c.paid ? 'PAID · ' : 'Contract · ') + c.text, (c.paid ? 'Reward is in the stash.' : Math.floor(c.have) + ' of ' + c.n + ' · pays ' + Object.keys(c.reward).map((k) => c.reward[k] + ' ' + ITEMS[k].n).join(', ')) + ' · ' + c.pts + ' points', '', true, () => {});
    if (this.roam) { const co = this.raid.coop; if (this.prog) { const B = this.prog.bar(); this.row(P.body, 'Rank ' + B.rank + ' · ' + B.title, (B.max ? 'Top rank.' : B.into + ' / ' + B.span + ' XP to rank ' + (B.rank + 1)) + (B.next ? ' · Rank ' + B.next[0] + ' brings: ' + B.next[1] : '') + ' · ' + this.xpGot + ' XP this outing', '', true, () => {}); const dn = FEATS.filter((f) => this.prog.d.feats[f.id]).length; const nx = FEATS.find((f) => !this.prog.d.feats[f.id]); this.row(P.body, 'Feats · ' + dn + ' of ' + FEATS.length, nx ? 'Next: ' + nx.n + ' — ' + nx.d + ' (' + Math.min(nx.need, Math.floor(this.prog.d.stats[nx.stat] || 0)) + '/' + nx.need + ')' : 'All done.', '', true, () => {}); } this.row(P.body, 'Your crew', [this.myName + ' (you)'].concat(co ? co.list.map((rp) => rp.name + (rp.dead ? ' — dead' : rp.downed ? ' — down' : '')) : []).join(', '), '', true, () => {}); this.row(P.body, 'This outing', 'Banked ' + this.banked + ' rations of goods · ' + this.deaths + ' deaths', '', true, () => {}); return; }
    const squads = {}; for (const r of this.net.roster) { const s = squads[r.sid] || (squads[r.sid] = { n: String(r.sname || 'crew').slice(0, 20), slot: r.slot | 0, who: [] }); s.who.push(String(r.name || 'Runner').slice(0, 16) + (r.scav ? ' (scavenging)' : '') + ((this.pk[r.id] || 0) >= 2 ? ' — WANTED' : '')); }
    for (const sid in squads) { const s = squads[sid]; const b = this.row(P.body, s.n + ' · ' + HQ_NAMES[s.slot] + (sid === this.sid ? ' · yours' : ''), s.who.join(', ') + ' · ' + (this.net.kills[sid] || 0) + ' kills this raid', '', true, () => {}); b.style.borderLeft = '3px solid ' + SQUAD_COL[s.slot % 4]; }
    this.row(P.body, 'This raid' + (this.quick ? ' · Quick' : '') + (this.pve ? ' · Co-op' : ''), 'Banked ' + this.banked + ' rations of goods · ' + (this.pve ? 'no runner can hurt another here · ' : this.pkills + ' runners killed · ') + this.deaths + ' deaths · season points ' + (this.squad.pts || 0), '', true, () => {});
    const w = this.api.state && this.api.state.war; if (w) this.row(P.body, 'The war effort · ' + w.week, warLine(w) + ' · a Tripod is worth ' + WAR.tripod + ', a raid boss ' + (WAR.tripod + WAR.boss) + ', a lesser machine ' + WAR.machine + ', a captive ' + WAR.free + ' · this raid\'s count goes on the board when somebody banks', '', true, () => {});
  }
  openBunk() {
    const P = this.panel('YOUR BUNK', this.roam ? 'Yours to keep' : 'Yours across seasons · anyone in your compound sees it'); const room = { banner: 0, light: 0, kit: 0, motto: '', ...((this.squad.rooms || {})[this.meId()] || {}) }; let t = null;
    const save = () => { clearTimeout(t); t = setTimeout(async () => { const r = await this.api.call('room', { room }); if (r && r.ok && !this.raid.disposed) this.setSquad(r.squad); }, 500); };
    const pick = (title, list, key, colour) => { const w = mk('div', 'brief'); w.appendChild(mk('h4', '', title)); const row = mk('div', 'room-row'); list.forEach((v, i) => { const need = this.prog ? (COSMETIC[key][i] || 1) : 1, locked = this.prog && this.prog.rank < need; const b = mk('button', 'x' + (room[key] === i ? ' pri' : '') + (locked ? ' lock' : ''), colour ? (locked ? String(need) : '') : v + (locked ? ' · rank ' + need : '')); if (locked) { if (colour) { b.style.background = v; b.style.minWidth = '44px'; } b.onclick = () => { this.raid.audio.play('ui_error'); this.raid.toast('That one comes at rank ' + need); }; row.appendChild(b); return; } if (colour) { b.style.background = v; b.style.minWidth = '44px'; b.style.outline = room[key] === i ? '2px solid #fff' : 'none'; } b.onclick = () => { room[key] = i; this.raid.audio.play('ui_click', { vol: 0.6 }); save(); render(); }; row.appendChild(b); }); w.appendChild(row); P.body.appendChild(w); };
    const render = () => { P.body.textContent = ''; pick('Banner', ROOM.banner, 'banner', true); pick('Lantern', ROOM.light, 'light', true); pick('Kit laid out by the tent', ROOM.kit, 'kit', false);
      const w = mk('div', 'brief'); w.appendChild(mk('h4', '', 'Words over the door')); const inp = mk('input', 'room-in'); inp.type = 'text'; inp.maxLength = 40; inp.value = room.motto || ''; inp.style.width = '100%'; inp.onkeydown = (e) => e.stopPropagation(); inp.onkeyup = (e) => e.stopPropagation(); inp.oninput = () => { room.motto = inp.value; save(); }; w.appendChild(inp); P.body.appendChild(w); };
    render();
  }

  // ------------------------------------------------------------ leaving
  // through your own hatch (or a Scavenger's way out): everything carried is banked first
  async leave(line) {
    const R = this.raid, p = R.player; if (this.ended || this.leaving) return; this.leaving = true; R.input.setEnabled(false); R.hud.closePanels(); R.hud.warn('BANKING YOUR HAUL', 3);
    const bag = p.bag.map((s) => ({ ...s })); for (const w of p.weapons) { bag.push({ id: w.def.item, n: 1 }); if (w.mag > 0) bag.push({ id: w.load || w.def.ammo, n: w.mag }); }
    let kept = bag, value = bagValue(bag), note = '';
    if (bag.length) { this.busy = false; const r = await this.stashCall({ put: bag.map((s) => [s.id, s.n]) }); if (r) { kept = (r.kept || []).map(([id, n]) => ({ id, n })); value = bagValue(kept); const back = tally(r.kitBack); if (Object.keys(back).length) note = 'The scavenger kit went back to the quartermaster (' + listText(back) + '). What you found is the squad\'s.'; else if (kept.length < bag.length) note = 'The vault was full: what did not fit was left at the gate.'; } else { kept = []; value = 0; note = 'The stash could not be reached. Nothing was banked.'; } }
    this.finish({ ok: true, list: kept, value, line: line || 'You went down your own hatch', note });
  }
  finish(res) { const R = this.raid; if (this.ended) return; this.ended = true; R.over = true; R.x.leave(); if (R.coop) R.coop.leave(res.ok ? 'extract' : 'dead'); this.net.onSys = null; if (!this.roam) this.net.close(); R.input.setEnabled(false); R.hud.closePanels(); R.audio.stopAllLoops(); R.audio.setMusic(null, 1.5); R.audio.sting(res.ok ? 'sting_extracted' : 'sting_death');
    setTimeout(() => R.app.endOpen({ ...res, raid: R, ow: this }), 1600); }
  dispose() { const N = this.net; if (this.def) this.def.dispose(); for (const t of ['pvp', 'owev', 'ctr', 'kc', 'ping', 'hail', 'nm', 'xpb', 'xpk']) N.off(t); N.onSys = null; if (!this.roam) N.close(); }
}

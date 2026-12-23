// THE DIRECTOR: scripted set pieces and cutscenes for the story campaign. The authoring guide is CAMPAIGN_API.md;
// this is the engine behind it.
//
// A mission carries `script`: a list of BEATS, each `{ id, on: <trigger>, if: <condition>, once, do: [actions] }`.
// The host (or a solo player) watches the triggers and, when one fires, runs the beat's actions in order on a THREAD.
// An action is `{ a: 'name', ...params }`; a bare number is a wait in seconds; a nested array is a sub-sequence;
// `{ par: [[...], [...]] }` runs sequences side by side. Actions start things and move on; add `wait: true` to hold
// the thread until the thing is done. Every wait has a ceiling, and every action has an instant form, so that:
//   * a cutscene can be SKIPPED: the rest of it is run instantly and lands on the same end state as watching it;
//   * nothing a script does can hang a mission (watchdog), and everything is torn down with the raid (dispose).
// Co-op: only the host interprets control flow. Each leaf action it performs is sent to guests as a number (the
// action's place in the script, which is the same table on every device) and performed there too, for the parts
// that are local: camera, text, crowds, props, sky. Tripods ride the ordinary snapshot rows.
import * as THREE from 'three';
import { SPEAKERS, pagePick, pageShow, coopText } from '../story.js';
import { Cine } from './cine.js';
import { Crowd } from './crowd.js';
import { Events } from './events.js';
import { TripodCtl, Npc, spawnTripod, captureTripod, cagePoint, scriptAlien } from './actors.js';
import { campOf, campSet, campGet, campChoice, campRoster, freshCamp } from './camp.js';
import { Ext, extLeaves, takeChain, nemesisState, NEMESES } from './ext.js';
import { Props, propLeaves } from './props.js';
import { More, moreLeaves, setLod } from './more.js';
import { HudFit } from './hudfit.js';
import { Use, useLeaves } from './use.js';

export { takeChain, nemesisState, NEMESES };

export const SCENES = {}; // id -> { do: [actions], mission?: 'mission id to deploy for ?scene=' }
export function registerScene(id, def) { SCENES[id] = Array.isArray(def) ? { do: def } : def; }
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3();
const EVK = ['press', 'deliver', 'choice', 'beat', 'nemesis']; // things that happen once and are asked about as { press: 'fire' }, { deliver: 'loadId' }, { choice: 'id=option' }, ...
const DEG = Math.PI / 180, TID0 = 90, AID0 = 200, LOG_MAX = 200;
const warned = {}; const warn = (m) => { if (!warned[m]) { warned[m] = 1; console.warn('[director] ' + m); } };
const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
// a waiter: something a thread can be held on. done(dt) -> true when over; ff() finishes it at once; hold: a skip may not pass it
// what a playable set piece takes away: { slow | walk, noSprint, noWeapons, noCrouch, only: 'fire' (one live button; its press is the event 'press:fire') }
const limOf = (a) => ({ slow: !!a.slow || a.walk === 'slow', walk: !!a.walk, noSprint: !!a.noSprint || !!a.walk || !!a.slow || !!a.only, noWeapons: !!a.noWeapons || !!a.only, noCrouch: !!a.noCrouch, only: typeof a.only === 'string' ? a.only : null, label: typeof a.label === 'string' ? a.label.slice(0, 12).toUpperCase() : null, hold: !!a.hold, noUse: !!a.noUse });
// text a script shows: {tokens} are resolved when the line is shown ({flag}, {flag:w} in words, {solo|co-op}, the co-op word swaps: story coopText),
// against the director's flags over the campaign's. A number that lives only in the host's save is sent ahead of the line, so a guest reads the same figure.
const TOK = /\{([A-Za-z_]\w*)(?::[wW])?\}/g;
function TX(D, s) {
  s = String(s ?? ''); if (s.indexOf('{') < 0) return s; const R = D.raid; let cf = null; if (D.host) { try { cf = campOf(D.book).flags; } catch (e) { cf = null; } }
  if (cf && D.coop) { let m; TOK.lastIndex = 0; while ((m = TOK.exec(s))) { const n = m[1]; if (!Object.hasOwn(D.flags, n) && typeof cf[n] === 'number') D._send({ k: 'f', n, v: cf[n] }); } }
  try { return String(coopText(s, R.app.coopNow ? R.app.coopNow() : !!R.coop, { ...(cf || {}), ...D.flags })); } catch (e) { return s; }
}
const timer = (t, ff) => ({ t, done(dt) { return (this.t -= dt) <= 0; }, ff, rem() { return Math.max(0, this.t); } });

// ------------------------------------------------------------------ threads
class Thread {
  constructor(D, list, st, cs) { this.D = D; this.stack = [{ list, i: 0, rep: 0, end: null }]; this.w = null; this.wT = 0; this.st = st || null; this.cs = cs || null; this.ff = false; this.ffOnce = -1; this.dead = false; this.skipT = 0; this.pc = 0; }
  // a skip jumped over t seconds of this thread: the cosmetic world (crowds, trains, smoke) is moved on by as much, there and then, so what the script orders next is ordered at the right moment
  skip(t) { if (!(t > 0)) return; this.skipT += t; if (!this.kid) this.D._advance(t); }
  push(list, end, rep) { if (Array.isArray(list) && (list.length || end)) this.stack.push({ list, i: 0, rep: rep || 0, end: end || null }); else if (end) end(); }
  holding() { return !!this.w && (!!this.w.hold || !!this.w.held); } // stopped at something a skip may not pass (a choice), itself or a branch of it
  kill() { if (this.dead) return; this.dead = true; if (this.w && this.w.cancel) this.w.cancel(); this.w = null; for (let i = this.stack.length - 1; i >= 0; i--) { const f = this.stack[i]; if (f.end) f.end(true); } this.stack.length = 0; }
  // run until something holds us or the list ends; true when finished
  step(dt) {
    const D = this.D; let guard = 0;
    while (!this.dead) {
      const w = this.w;
      if (w) {
        if (this.ff && !w.hold) { const rem = w.rem ? w.rem() : 0; if (w.ff) w.ff(); if (w.held) { this.ff = false; this.ffOnce = -1; return false; } /* (a branch inside it stands at a choice: the skip ends here, the question is asked) */ this.w = null; this.skip(rem); }
        else { this.wT += dt; if (w.done(dt) || this.wT > w.max) { if (this.wT > w.max && !w.soft) { warn('a wait ran past its ceiling and was let go'); if (w.ff) w.ff(); } this.w = null; dt = 0; } else return false; }
      }
      if (++guard > 4000) { warn('a script ran 4000 actions in one frame: stopped'); this.kill(); return true; }
      const f = this.stack[this.stack.length - 1]; if (!f) return true;
      if (f.i >= f.list.length) { if (f.rep > 1) { f.rep--; f.i = 0; if (!this.ff && guard > 1) { this.w = timer(0); this.w.max = 1; this.wT = 0; return false; } continue; } this.stack.pop(); if (f.end) f.end(false); if (this.ffOnce >= 0 && this.stack.length === 1) { this.ff = false; this.ffOnce = -1; } if (!this.stack.length) return true; continue; }
      const act = f.list[f.i++]; if (this.stack.length === 1) { this.pc = f.i - 1; if (this.st) D._beatNet(this.st, 1); if (this.ffOnce >= 0 && this.pc > this.ffOnce) { this.ff = false; this.ffOnce = -1; } }
      this.wT = 0; const r = D._exec(this, act); if (r) { this.w = r; if (r.max === undefined) r.max = 60; }
    }
    return true;
  }
}

export class Director {
  constructor(raid) {
    this.raid = raid; this.cine = new Cine(this); this.ev = new Events(this); this.x = new Ext(this); this.p = new Props(this); this.m = new More(this); this.u = new Use(this); this.fit = new HudFit(this); this.limU = -1; this.dead = false; this.began = false;
    this.beats = []; this.byId = {}; this.threads = []; this.bg = []; this.cs = null; this.lim = null; this.nudge = null; this.handT = 0; this.freeze = false; this.busy = false; this.holdClock = false;
    this.flags = {}; this.happened = new Set(); this.fresh = new Set(); this.fresh2 = new Set(); this.pollT = 0; this.rt = 0; this.simT = 0; this.ts = 1; this.slow = null; this.pauseSim = false;
    this.actors = {}; this.npcs = []; this.crowds = {}; this.crowdL = []; this.marks = {}; this.names = []; this.uid = new Map(); this.acts = []; this.log = []; this.logN = 0; this.got = new Map(); this.out = undefined; this.in = undefined; this.npcT = 0; this.votes = 0; this.choice = null; this.started = false; this.stats = { leaves: 0, beats: 0, skips: 0, watchdog: 0 };
  }
  get host() { return !this.raid.isGuest; }
  // whose campaign this night is written in: this device's save, or, on somebody else's night, a copy of what the host's campaign said (main.js guestCamp), thrown away with the raid. A guest who has to carry on when the host has gone hosts the night, but it is still not theirs: their own checkpoints and choices were being written over.
  get book() { const R = this.raid, A = R.app; if (!R.campGuest && !A._guestOf) return A.save; if (!this._book) { const g = A.guestCamp ? A.guestCamp() : null, c = freshCamp(); if (g) Object.assign(c.flags, g.flags); this._book = { data: { camp: c }, save() {} }; } return this._book; }
  get coop() { const c = this.raid.coop; return c && c.list.length ? c : null; }

  // ---- set-up: number every action (the same numbers on every device), name the cast, arm the beats
  begin() {
    const R = this.raid, m = R.mission || {}; if (this.began) return; this.began = true;
    const script = Array.isArray(m.script) ? m.script : []; this.script = script; if (m.quiet) { this.quiet(true, typeof m.quiet === 'object' ? m.quiet : {}); const b = this.q && this.q.banners && R.hud && R.hud.$ && R.hud.$.banner; if (b && b.classList) b.classList.remove('on'); /* (and the level's own name banner, put up a moment ago by the raid) */ } /* (quiet: true on the mission: held from the first frame until { a: 'quiet', off: true }) */
    script.forEach((b, i) => { if (!b || typeof b !== 'object') return; const list = typeof b.do === 'string' ? (SCENES[b.do] || {}).do : b.do; const st = { beat: b, i, list: Array.isArray(list) ? list : [], fired: 0, running: false, th: null, lookT: 0, zin: false, firedT: -1, doneT: -1, pc: 0, last: -1e9 }; this.beats.push(st); if (b.id) this.byId[b.id] = st; this._walk(st.list); });
    for (const id of Object.keys(SCENES).sort()) this._walk(SCENES[id].do);
    if (m.cast) for (const k of Object.keys(m.cast)) { const c = m.cast[k]; if (c && typeof c === 'object') SPEAKERS[k] = { n: String(c.n || k).toUpperCase(), role: c.role || '', c: c.c || '#cfcabf' }; }
    // `spawn: [x, z, yawDeg]` on the mission: where the runner starts (the level's own start moves with the raid's seed; a scripted opening wants one place)
    if (Array.isArray(m.spawn) && R.player) { const W = R.world, f = W.nearestFree(+m.spawn[0] || 0, +m.spawn[1] || 0) || m.spawn, yaw = num(m.spawn[2], 0) * DEG, p = R.player, q = this.slot({ x: f[0], y: 0, z: f[1] }, this.host ? 0 : this.rank()); /* (a guest beside the host, not inside them) */ W.playerSpawn = { x: f[0], z: f[1], yaw }; p.pos.set(q[0], W.floorAt(q[0], q[1], 0), q[1]); p.h.yaw = yaw; p.camYaw = yaw; if (R.coop) for (const o of R.coop.list) if (!o.net) o.pos.set(f[0] + 1.5, p.pos.y, f[1] + 1); }
    if (this.host && m.id) { const cp = campGet(this.book, 'cp:' + m.id); this.flags.cp = +cp || 0; } // the checkpoint a script saved on an earlier try at this mission (0: none): beats read it as { flag: 'cp', gte: n }
    const dev = R.app && R.app.devScene; if (dev) { R.app.devScene = null; if (SCENES[dev]) { this.devT = 1.2; this.devId = dev; } else warn('no scene "' + dev + '"'); }
    this.m.begin(); // (a checkpoint taken without the kit starts without it; the level's own set props come under the prop layer)
    if (this.preQ) { const q = this.preQ, j = q.findIndex((e) => e[0].k === 'y'); this.preQ = null; q.forEach((e, i) => { if (!(i < j && e[0].k === 'x' && e[0].n)) this.onNet(e[0], e[1]); }); /* (a kept action heard before the replay is in the replay, in its place: done first, an older one would undo it) */ } // (a guest: the host's word that came while this world was still being built, the join replay above all)
  }
  _walk(list) { if (!Array.isArray(list)) return; for (const a of list) { if (Array.isArray(a)) { this._walk(a); continue; } if (!a || typeof a !== 'object' || this.uid.has(a)) continue; this.uid.set(a, this.acts.length); this.acts.push(a); if (a.a === 'line' && typeof a.id === 'string') for (let i = 0; i < 6; i++) if (!this.names.includes(a.id + '#' + i)) this.names.push(a.id + '#' + i);
    if (a.id && (a.a === 'tripod' || a.a === 'tripod.take' || a.a === 'npc' || a.a === 'alien') && !this.names.includes(a.id)) this.names.push(a.id);
    if (a.do) this._walk(a.do); if (a.then) this._walk(a.then); if (a.else) this._walk(a.else); if (Array.isArray(a.par)) for (const l of a.par) this._walk(Array.isArray(l) ? l : [l]); if (a.a === 'choice' && Array.isArray(a.options)) for (const o of a.options) if (o && o.do) this._walk(o.do); if (a.a === 'run' && SCENES[a.scene]) this._walk(SCENES[a.scene].do); } }

  // ---- references: a point, a heading, a route, a building
  pt(ref, out) {
    const R = this.raid, W = R.world; if (ref === undefined || ref === null) return false;
    if (Array.isArray(ref)) { if (ref.length >= 3) out.set(+ref[0] || 0, +ref[1] || 0, +ref[2] || 0); else out.set(+ref[0] || 0, 0, +ref[1] || 0); return true; }
    if (typeof ref === 'string') {
      if (ref === 'player') { out.copy(R.player.pos); return true; } if (ref === 'cam') { out.copy(R.gfx.camera.position); return true; } if (ref === 'spawn') { out.set(W.playerSpawn.x, 0, W.playerSpawn.z); return true; }
      if (ref === 'host') { const c = R.coop, h = c && !c.isHost ? c.partners.get(c.hostPeer) : null; out.copy((h || R.player).pos); return true; }
      const m = this.marks[ref]; if (m) { out.copy(m); return true; }
      const A = this.actors[ref]; if (A) { if (A.T) { out.copy(A.T.pos); return true; } if (A.npc) { out.copy(A.npc.pos); return true; } if (A.al) { out.copy(A.al.pos); return true; } }
      const ti = this.names.indexOf(ref); if (ti >= 0) { const T = R.tripods.find((t) => t.id === TID0 + ti); if (T) { out.copy(T.pos); return true; } }
      const C = this.crowds[ref]; if (C) { C.centroid(out); return true; } const M = this.ev.movers[ref]; if (M) { out.copy(M.head); return true; } if (!(this.p.by[ref] && this.p.by[ref].level && W.anchor && W.anchor(ref)) /* (a level's own prop with an anchor of the same name: the anchor is the place) */ && this.p.where(ref, out)) return true;
      const an = W.anchor ? W.anchor(ref) : null; if (an) { out.set(an.x, an.y || 0, an.z); return true; } /* (a level's named place: LEVELS_API.md) */
      const k = ref.indexOf(':'); if (k > 0) { const h = ref.slice(0, k), rest = ref.slice(k + 1);
        if (h === 'site') { const q = rest.split(':'), s = (W.sites[q[0]] || [])[+q[1] || 0]; if (s) { out.set(s.x, 0, s.z); return true; } return false; }
        if (h === 'b') { const B = W.buildings[+rest]; if (B) { out.set(B.x, 0, B.z); return true; } return false; }
        if (h === 'extract') { const e = W.extracts[+rest]; if (e) { out.set(e.x, 0, e.z); return true; } return false; }
        if (h === 'lamp') { const l = W.lamps[+rest]; if (l) { out.set(l.x, l.y, l.z); return true; } return false; }
        if (h === 'cage' || h === 'eye') { const T = this.tripod(rest); if (!T) return false; if (h === 'cage') return cagePoint(T, out); out.copy(T.pos); return true; }
        if (h === 'slot') { const q = rest.split(':'); return this.p.slot(q[0], +q[1] || 0, out); }
        if (h === 'stall') { const q = rest.split(':'), s = W.camp && W.camp.stall ? W.camp.stall(+q[0], +q[1], +q[2]) : null; if (s) { out.set(s.x, 0, s.z); return true; } return false; }
        if (h === 'step') { const s = R.steps[+rest]; if (s && s.at) { out.set(s.at.x, 0, s.at.z); return true; } return false; } }
      return false;
    }
    if (typeof ref === 'object') {
      if (ref.of !== undefined) { if (!this.pt(ref.of, out)) return false; if (ref.fwd || ref.right) { const y = this.yawOf(ref.of), s = Math.sin(y), c = Math.cos(y), f = ref.fwd || 0, r = ref.right || 0; out.x += s * f - c * r; out.z += c * f + s * r; } out.x += ref.dx || 0; out.y += (ref.up || 0) + (ref.dy || 0); out.z += ref.dz || 0; return true; }
      if (typeof ref.x === 'number') { out.set(ref.x, ref.y || 0, ref.z || 0); return true; }
    }
    return false;
  }
  yawOf(ref) { const R = this.raid; if (typeof ref !== 'string') return ref && ref.of !== undefined ? this.yawOf(ref.of) : 0; if (ref === 'player') return R.player.h.yaw; if (ref === 'cam') return R.player.camYaw; const A = this.actors[ref]; if (A) return A.T ? A.T.yaw : A.npc ? A.npc.h.yaw : A.al ? A.al.yaw || 0 : 0; const E = this.p.by[ref]; if (E) return E.yaw; const an = !this.marks[ref] && R.world.anchor ? R.world.anchor(ref) : null; if (an) return an.yaw || 0; const T = this.tripod(ref); if (T) return T.yaw; const M = this.ev.movers[ref]; if (M && M.pts.length > 3) return Math.atan2(M.pts[2] - M.pts[0], M.pts[3] - M.pts[1]); return 0; }
  // a route: a list of point refs (or one) -> flat [x, z, x, z, ...]
  path(p) { const out = []; if (p === undefined || p === null) return out; const many = Array.isArray(p) && (Array.isArray(p[0]) || typeof p[0] === 'string' || (p[0] && typeof p[0] === 'object')); for (const q of many ? p : [p]) { const rt = typeof q === 'string' && !this.marks[q] && !this.actors[q] && this.raid.world.route ? this.raid.world.route(q) : null; if (rt) { for (const w of rt) out.push(w.x, w.z); continue; } /* (a level's named route, in order) */ if (this.pt(q, _u)) out.push(_u.x, _u.z); else warn('route point not found: ' + JSON.stringify(q)); } return out; }
  bld(ref) { const W = this.raid.world; if (typeof ref === 'number') return W.buildings[ref] || null; if (ref && typeof ref === 'object' && !Array.isArray(ref) && ref.near !== undefined) ref = ref.near; if (typeof ref === 'string' && ref.startsWith('b:')) return W.buildings[+ref.slice(2)] || null; if (!this.pt(ref, _u)) return null; let B = W.buildingOf(_u.x, _u.z); if (B && !B.razed) return B; let bd = 40 * 40; B = null; for (const b of W.buildings) { if (b.razed) continue; const d = (b.x - _u.x) ** 2 + (b.z - _u.z) ** 2; if (d < bd) { bd = d; B = b; } } return B; }
  tripod(name) { const A = this.actors[name]; if (A && A.T) return A.T; const i = this.names.indexOf(name); if (i >= 0) { const T = this.raid.tripods.find((t) => t.id === TID0 + i); if (T) return T; } if (name === 'boss') return this.raid.boss || null; return null; }
  ctl(name) { const T = this.tripod(name); return T && T.sc && !T.puppet ? T.sc : null; }
  human(ref) { const R = this.raid; if (ref === 'player') return R.player; if (ref === 'host') { const c = R.coop; return (c && !c.isHost && c.partners.get(c.hostPeer)) || R.player; } return null; }
  propMat() { return this._pm || (this._pm = new THREE.MeshLambertMaterial({ color: 0x6b6257 })); }

  // ---- flags (this raid's; `save: true` also writes the campaign save, host or solo only)
  flag(name) { if (Object.hasOwn(this.flags, name)) return this.flags[name]; return this.host ? campGet(this.book, name) : undefined; }
  // which runner of the crew this device's is: the host 0, then everyone else in one order (a guest is not among its own partners)
  rank() { const c = this.raid.coop; if (!c) return 0; const h = c.isHost ? c.net.me : c.hostPeer; return [h, ...[...c.partners.keys(), c.net.me].filter((x, i, a) => x !== h && a.indexOf(x) === i).sort()].indexOf(c.net.me); }
  // where runner number k stands at a mark: a step and a half aside, but on the same floor, under the same roof and not through a wall (a mark in a bedroom put the second runner in the garden). The sides are tried in turn; where there is no room it is the mark itself.
  slot(v, k, exact) { const W = this.raid.world, at = (x, z) => (!exact && W.nearestFree(x, z)) || [x, z], h = at(v.x, v.z), y0 = v.y || 0; if (!(k > 0)) return h; const y = W.floorAt(h[0], h[1], y0), B = W.isIndoor(h[0], h[1]);
    for (const m of [1, 0.6]) for (const s of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const f = at(v.x + 1.4 * k * m * s[0], v.z + 1.1 * m * s[1]); if (Math.abs(W.floorAt(f[0], f[1], y0) - y) < 0.7 && W.isIndoor(f[0], f[1]) === B && Math.hypot(f[0] - h[0], f[1] - h[1]) > 0.5 && (exact || y > 1.2 || W.navLine(h[0], h[1], f[0], f[1]))) return f; } return h; }
  // a guest who came into a raid under way: beside the host, on the host's floor. Not at the mission's start, where the replay leaves them (or where its last `segment` did): in c00 the start is also where the walk home ends, and a guest arriving there ended the ring over the host's head.
  _beside() { const R = this.raid, c = R.coop, s = c && c.joinNear && c.initInfo && c.initInfo.sp, p = R.player; if (!Array.isArray(s) || !isFinite(s[0]) || !isFinite(s[1]) || !p) return; const y = isFinite(s[2]) ? +s[2] : 0; if (Math.hypot(p.pos.x - s[0], p.pos.z - s[1]) < 6 && Math.abs(p.pos.y - y) < 1.2) return; const f = this.slot({ x: s[0], y, z: s[1] }, Math.max(1, this.rank())); p.pos.set(f[0], R.world.floorAt(f[0], f[1], y), f[1]); p.camF = undefined; }
  setFlag(name, v, save) { if (typeof name !== 'string' || !name) return; this.flags[name] = v; if (save && this.host) campSet(this.book, name, v); if (this.host) this._send({ k: 'f', n: name, v: typeof v === 'object' ? null : v }); }

  // ---- triggers and conditions (one evaluator for both). st: the beat's own state, for the ones that need memory
  emit(kind, arg) { const k = arg === undefined ? String(kind) : kind + ':' + arg; this.happened.add(k); this.fresh.add(k); }
  _ev(k, st) { return st && st.beat.once === false ? this.fresh2.has(k) : this.happened.has(k); }
  _who(who, fn) { const R = this.raid, p = R.player, c = this.coop; const ok = (h) => !h.dead && fn(h); if (who === 'me' || !c) return ok(p); if (who === 'all') { if (!ok(p)) return false; for (const o of c.list) if (o.net && !o.dead && !fn(o)) return false; return true; } if (ok(p)) return true; for (const o of c.list) if (o.net && ok(o)) return true; return false; }
  inZone(z, h) { const W = this.raid.world, x = h.pos.x, y = h.pos.z;
    if (Array.isArray(z)) return z.length >= 4 ? x >= Math.min(z[0], z[2]) && x <= Math.max(z[0], z[2]) && y >= Math.min(z[1], z[3]) && y <= Math.max(z[1], z[3]) : (x - z[0]) ** 2 + (y - z[1]) ** 2 < (z[2] || 6) ** 2;
    if (z && typeof z === 'object' && z.b !== undefined) { const B = this.bld(z.b); return !!B && W.buildingOf(x, y) === B; }
    if (z && typeof z === 'object' && z.at !== undefined) { if (!this.pt(z.at, _w)) return false; return (x - _w.x) ** 2 + (y - _w.z) ** 2 < (z.r || 6) ** 2 && (z.h === undefined || Math.abs(h.pos.y - _w.y) < z.h); }
    if (typeof z === 'string') { if (!this.pt(z, _w)) return false; const an = !this.marks[z] && W.anchor ? W.anchor(z) : null, r = an && an.r > 0 ? an.r : 6; return (x - _w.x) ** 2 + (y - _w.z) ** 2 < r * r; } return false; }
  test(c, st) {
    const R = this.raid; if (c === undefined || c === null || c === 'start' || c === true) return true; if (c === false) return false; if (typeof c === 'function') return !!c(this, R); if (typeof c === 'string') return !!this.flag(c);
    if (Array.isArray(c)) { for (const q of c) if (!this.test(q, st)) return false; return true; }
    if (c.all) { for (const q of c.all) if (!this.test(q, st)) return false; return true; } if (c.any) { for (const q of c.any) if (this.test(q, st)) return true; return false; } if (c.not !== undefined) return !this.test(c.not, st);
    if (c.time !== undefined) return R.time >= c.time; if (c.left !== undefined) return R.timeTotal > 0 && R.timeLeft <= c.left;
    if (c.step !== undefined) return this._ev('step:' + c.step, st) || (!(st && st.beat.once === false) && R.stepI > c.step);
    if (c.pick !== undefined) return this._ev('pick:' + c.pick, st); if (c.use !== undefined) return this._ev('use:' + c.use, st); if (c.event !== undefined) return this._ev('event:' + c.event, st);
    for (const k of EVK) if (c[k] !== undefined) return this._ev(k + ':' + c[k], st); if (c.on !== undefined) return this._ev(String(c.on), st);
    if (c.enter !== undefined) return this._who(c.who, (h) => this.inZone(c.enter, h));
    if (c.leave !== undefined) { const inside = this._who(c.who === 'all' ? 'any' : c.who === 'any' || !c.who ? 'all' : c.who, (h) => this.inZone(c.leave, h)); if (!st) return !inside; if (inside) { st.zin = true; return false; } if (st.zin) { st.zin = false; return true; } return false; }
    if (c.lookAway !== undefined) { // some runner (who: 'any', the default; 'all'; 'me' the host) is facing more than `cone` degrees off the bearing to the thing: EYES FRONT for every player (a guest's facing rides its snapshot; yaw only)
      if (!this.pt(c.lookAway, _w)) return false; const cone = (c.cone || 30) * DEG; let by = null; const r = this._who(c.who || 'any', (h) => { if (h.downed) return false; let d = Math.atan2(_w.x - h.pos.x, _w.z - h.pos.z) - (h === R.player ? h.camYaw : h.camYaw ?? h.h.yaw); d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > cone) { by = h; return true; } return false; }); if (r && by) this.flags.look_away_by = by === R.player ? 'host' : 'guest'; return !!r; }
    if (c.look !== undefined) { // the host's own camera has held the thing near the middle of the screen for `t` seconds
      if (!st || !this.pt(c.look, _w)) return false; const cam = R.gfx.camera, p = R.player; _w.y += c.up || 0; _u.subVectors(_w, cam.position); const d = _u.length(); let ok = !p.dead && (!p.cine || !!this.m.pp) && d < (c.within || 120) && d > 0.5; if (ok) { cam.getWorldDirection(_v); ok = _v.dot(_u) / d > Math.cos((c.cone || 14) * DEG); } if (ok && c.los) ok = R.world.los(cam.position.x, cam.position.y, cam.position.z, _w.x, _w.y, _w.z);
      st.lookT = ok ? st.lookT + 0.25 : Math.max(0, st.lookT - 0.5); if (st.lookT >= (c.t ?? 1.5)) { st.lookT = 0; return true; } return false; }
    if (c.tripod !== undefined) { const is = c.is || 'dead', one = (T) => (is === 'dead' ? T.state === 'dead' : is === 'stunned' ? T.state === 'stunned' : is === 'hunting' ? T.state === 'hunt' : is === 'alert' ? T.state === 'hunt' || T.state === 'search' || T.state === 'investigate' : is === 'calm' ? T.state === 'patrol' : is === 'near' ? T.state !== 'dead' && this._who(c.who, (h) => Math.hypot(h.pos.x - T.pos.x, h.pos.z - T.pos.z) < (c.r || 40)) : false);
      if (c.tripod === 'any') return R.tripods.some(one); if (c.tripod === 'all') return R.tripods.length > 0 && R.tripods.every(one); const T = typeof c.tripod === 'number' ? R.tripods[c.tripod] : this.tripod(c.tripod); return !!T && one(T); }
    if (c.flag !== undefined) { const v = this.flag(c.flag); if ('eq' in c) return v === c.eq; if ('ne' in c) return v !== c.ne; if ('gte' in c) return (+v || 0) >= c.gte; if ('lt' in c) return (+v || 0) < c.lt; return !!v; }
    if (c.after !== undefined) { const s = this.byId[c.after]; return !!s && s.doneT >= 0 && this.rt - s.doneT >= (c.t || 0); } if (c.done !== undefined) { const s = this.byId[c.done]; return !!s && s.doneT >= 0; } if (c.fired !== undefined) { const s = this.byId[c.fired]; return !!s && s.fired > 0; }
    if (c.coop !== undefined) return !!this.coop === !!c.coop; if (c.cutscene !== undefined) return !!this.cs === !!c.cutscene;
    if (c.crowd !== undefined) { const C = this.crowds[c.crowd]; if (!C) return false; const n = C.count(); for (const k of ['burnt', 'taken', 'gone', 'alive', 'move', 'kneel', 'cower', 'stand']) { if (c[k] !== undefined && n[k] < c[k]) return false; if (c[k + 'Max'] !== undefined && n[k] > c[k + 'Max']) return false; } return true; }
    if (c.near !== undefined) { if (!this.pt(c.near[0], _w) || !this.pt(c.near[1], _u)) return false; return Math.hypot(_w.x - _u.x, _w.z - _u.z) < (c.r || 6); }
    if (c.arrived !== undefined) { const A = this.actors[c.arrived]; if (!A) return false; return A.npc ? !A.npc.path && !A.npc.dead : A.T && A.T.sc ? !A.T.sc.path : A.al ? !A.al.goTo : true; }
    if (c.alive !== undefined) { const A = this.actors[c.alive]; if (A) return A.npc ? !A.npc.dead : A.T ? A.T.state !== 'dead' : true; const r = campOf(this.book).roster[c.alive]; return r ? r.alive : false; }
    if (c.item !== undefined) return R.player.bag.some((s) => s && s.id === c.item); if (c.indoor !== undefined) return !!R.player.indoor === !!c.indoor; if (c.hidden !== undefined) return !!R.player.hidden === !!c.hidden;
    if (c.peep !== undefined) return this.m.test(c, st); if (c.used !== undefined) return this.u.used(String(c.used)); if (c.using !== undefined) return this.u.using(String(c.using)); if (c.hub !== undefined) return false; warn('unknown condition ' + JSON.stringify(c)); return false;
  }
  _poll() {
    const t = this.fresh2; this.fresh2 = this.fresh; this.fresh = t; t.clear();
    for (const st of this.beats) { const b = st.beat; if (st.running || (b.once !== false && st.fired) || (b.on && b.on.hub !== undefined)) continue; if (b.once === false && this.rt - st.last < (b.cooldown ?? 1)) continue; if (b.mode === 'solo' && this.coop) continue; if (b.mode === 'coop' && !this.coop) continue;
      if (!this.test(b.on === undefined ? 'start' : b.on, st)) continue; if (b.if !== undefined && !this.test(b.if, null)) { if (b.once !== false && b.retry === false) st.fired = 1; continue; } this._fire(st); }
  }
  _fire(st, pc) { st.fired++; st.running = true; st.firedT = this.rt; st.last = this.rt; this.stats.beats++; const th = new Thread(this, st.list, st, null); if (pc > 0) { th.stack[0].i = Math.min(pc, st.list.length); th.ff = true; th.ffOnce = pc; } st.th = th; this.threads.push(th); this._beatNet(st, 1); }
  _beatNet(st, on) { st.pc = st.th ? st.th.pc : 0; if (this.coop && this.host) this._send({ k: 'b', i: st.i, f: st.fired, pc: st.pc, on }); }
  // play a scene (or a list of actions) now. Used by `run`, by the dev tools and by mission code (raid.dir.play('id'))
  play(what) { const def = typeof what === 'string' ? SCENES[what] : null, list = def ? def.do : Array.isArray(what) ? what : null; if (!list) { warn('no scene ' + what); return null; } if (!this.host) return null; this._walk(list); const th = new Thread(this, list, null, null); this.threads.push(th); return th; }
  stop() { for (const th of this.threads) th.kill(); this.threads.length = 0; for (const st of this.beats) { st.running = false; st.th = null; } this._csEnd(true); this.lim = null; this.nudge = null; }

  // ---- running one action on a thread
  _exec(th, act) {
    if (typeof act === 'number') return act > 0 ? (th.ff ? (th.skip(act), null) : timer(act)) : null;
    if (Array.isArray(act)) { th.push(act); return null; }
    if (typeof act === 'function') { try { act(this, this.raid); } catch (e) { warn('call failed: ' + e.message); } return null; }
    if (!act || typeof act !== 'object') return null;
    if (act.if !== undefined && act.a !== 'if' && !this.test(act.if, null)) return null; // any action may carry its own condition
    if (act.par) { const kids = act.par.map((l) => new Thread(this, Array.isArray(l) ? l : [l], null, th.cs)); for (const k of kids) { k.ff = th.ff; k.kid = true; } const w = { soft: true, max: num(act.max, 600), done(dt) { let all = true; for (const k of kids) if (!k.fin && !(k.fin = k.step(dt))) all = false; return all; }, ff() { let m = 0; w.held = false; for (const k of kids) { if (!k.fin) { k.ff = true; k.fin = k.step(0); if (!k.fin) { if (k.holding()) { w.held = true; k.ff = false; } else k.kill(); } } m = Math.max(m, k.skipT); k.skipT = 0; } if (w.held) for (const k of kids) k.ff = false; th.skip(m); }, cancel() { for (const k of kids) k.kill(); } }; if (th.ff) { w.ff(); if (w.held) { th.ff = false; th.ffOnce = -1; return w; } return null; } return w; }
    const a = act.a;
    switch (a) {
      case undefined: warn('action without `a`: ' + JSON.stringify(act).slice(0, 80)); return null;
      case 'wait': { const t = num(act.t, 1); if (th.ff) { th.skip(t); return null; } return timer(t); }
      case 'until': { if (th.ff) return null; const D = this, c = act.until ?? act.if2, st = { beat: {}, lookT: 0, zin: false }; let acc = 0; return { soft: true, max: num(act.max, 120), done(dt) { acc += dt; if (acc < 0.25) return false; acc = 0; return D.test(c, st); } }; }
      case 'if': th.push(this.test(act.if ?? act.cond, null) ? act.then || act.do : act.else); return null;
      case 'repeat': th.push(act.do, null, Math.max(1, Math.min(1000, act.n | 0 || 1))); return null;
      case 'fork': { const k = new Thread(this, act.do || [], null, th.cs); k.ff = th.ff; k.kid = true; if (th.ff) { k.step(0); if (k.holding()) { k.ff = false; this.threads.push(k); } else if (k.stack.length) k.kill(); th.skipT = Math.max(th.skipT, k.skipT); } else this.threads.push(k); return null; }
      case 'run': { const s = SCENES[act.scene]; if (s) th.push(s.do); else warn('no scene ' + act.scene); return null; }
      case 'stop': th.kill(); return null;
      case 'emit': this.emit('event', act.event || act.id); return null;
      case 'flag.set': { let v = act.value === undefined ? true : act.value; if (act.add !== undefined) v = (+this.flag(act.flag) || 0) + act.add; this.setFlag(act.flag, v, !!act.save); return null; }
      case 'roster': if (this.host) campRoster(this.book, act.who, act); return null;
      case 'call': if (typeof act.fn === 'function') { try { act.fn(this, this.raid, th.ff); } catch (e) { warn('call failed: ' + e.message); } } return null;
      case 'cutscene': return this._csBlock(th, act);
      case 'playable': { const D = this; D._lim(act, true); th.push(act.do || [], () => D._lim(act, false)); return null; }
      case 'choice': return this._choice(th, act);
      default: break;
    }
    const r = this.leaf(act, th.ff, 0, true, th.cs);
    if (th.ff) { const rem = r && r.rem && act.wait ? r.rem() : 0; if (r && r.ff) r.ff(); th.skip(rem); return null; }
    if (r && act.wait) { if (act.max !== undefined) r.max = act.max; return r; }
    return null;
  }
  // the kept actions, each with its number: a replay (`y`) and the live word (`x`) can both bring the same one to a guest, who does it once. Guests keep the log too: whoever has to host next can tell a late joiner the whole of it.
  _keep(u, t, v, n) { this.log.push(u, t, v, n); if (this.log.length > LOG_MAX * 4) this.log.splice(0, 4); this.logN = Math.max(this.logN, n); this.got.set(n, u); if (this.got.size > LOG_MAX * 2) this.got.delete(this.got.keys().next().value); }
  // perform a leaf action here; on the host also tell the guests and remember it for late joiners
  leaf(act, inst, age, auth, cs) {
    const L = LEAF[act.a]; if (!L) { warn('unknown action "' + act.a + '"'); return null; } this.stats.leaves++; let r = null; this.out = undefined;
    try { r = L.fn(this, act, !!inst, age || 0, auth); } catch (e) { warn(act.a + ' failed: ' + e.message); r = null; }
    if (typeof r === 'number') r = timer(r);
    if (auth) { const u = this.uid.get(act); if (u !== undefined) { const n = L.keep ? this.logN + 1 : 0; if (this.coop && !L.host) { const m = { k: 'x', u, i: inst ? 1 : 0 }; if (this.out !== undefined) m.d = this.out; if (n) m.n = n; this._send(m); } if (n) this._keep(u, this.simT, this.out, n); } }
    if (auth && this.cs && act.a.startsWith('cam.')) { const c = this.cs.cam || (this.cs.cam = []), u = this.uid.get(act); if (act.a === 'cam.cut' || act.a === 'cam.orbit' || act.a === 'cam.follow') c.length = 0; if (u !== undefined && c.length < 24) c.push(u, this.cs.t); } // (the shot on screen now, for somebody who joins in the middle of it)
    if (r && !inst && (!act.wait || !auth) && r.done) { if (r.max === undefined) r.max = act.wait && act.max !== undefined ? act.max : 90; r.age = 0; this.bg.push(r); } // (a waited action is ticked by the thread that waits for it; a guest has no threads, so there it runs here: a segment's move and a lift's setting-down are inside done)
    if (r && !inst && r.ff && (cs || this.cs)) (cs || this.cs).pend.push(r);
    return r;
  }

  // ---- cutscenes
  _csBlock(th, act) {
    const D = this; const start = () => { const cs = D._csBegin(act, th); th.cs = cs; th.push(act.do || [], () => { const sk = th.skipT; th.cs = null; if (cs.ffing) { th.ff = false; th.skipT = 0; } D._csEnd(false, cs, sk); }); };
    if (this.cs) { return { soft: true, max: 150, done() { if (D.cs) return false; start(); return true; }, ff() { start(); } }; } start(); if (th.ff && th.cs) th.cs.ffing = false; return null;
  }
  _csBegin(act, th) {
    const cs = { id: act.id || '', act, t: 0, max: num(act.max, 120), pend: [], skippable: act.skip !== false, freeze: !!act.freeze, clock: act.clock === true, handback: act.handback, face: act.face, keepLook: !!act.keepLook, hidePlayer: !!act.hidePlayer, keepFade: !!act.keepFade, ffing: false, th, any: act.skip === 'any' };
    this.cs = cs; this.freeze = cs.freeze; this.busy = true; this.holdClock = !cs.clock; this.votes = 0; this.nudge = null; if (this.m.pp) this.m.exit(true); this.cine.begin(cs); if (th && th.ff) cs.quiet = true;
    if (this.host && this.coop) this._send({ k: 'c', on: 1, u: this.uid.get(act) ?? -1 }); return cs;
  }
  _csEnd(cut, cs, skipT) {
    cs = cs || this.cs; if (!cs || this.cs !== cs) return; this.cs = null; this.freeze = false; this.busy = false; this.holdClock = false; const sk = skipT || 0;
    if (cs.ffing || sk > 0) this.cine.settle(); this.cine.end(cs, { cut: !!cut }); if (this.slow && this.slow.cs) { this.slow = null; this.ts = 1; }
    if (this.host && this.coop) this._send({ k: 'c', on: 0, sk: Math.round(sk * 10) / 10 }); this.emit('event', 'cutscene:' + cs.id); this.emit('cutscene', cs.id);
  }
  // move the cosmetic world on by the seconds a skip jumped over, silently
  _advance(t) { if (!(t > 0)) return; t = Math.min(t, 600); this.simT += t; for (const C of this.crowdL) C.update(t, true); this.ev.update(t, true); this.p.update(t, true); if (this.host && this.coop) this._send({ k: 'a', t: Math.round(t * 100) / 100 }); }
  wantSkip() { const cs = this.cs; if (!cs || cs.ffing || !cs.skippable) return; if (this.host) this.skip(); else { this.raid.coop.send('dir', { k: 'v' }, this.raid.coop.hostPeer); this.raid.hud.toast('Asked the host to skip'); } }
  skip() { const cs = this.cs; if (!cs || cs.ffing) return; cs.ffing = true; this.stats.skips++; if (this.coop) this._send({ k: 's' }); this._pendFF(cs); for (const th of this.threads) if (th.cs === cs) th.ff = true; if (!cs.th) this._csEnd(true, cs, 0); }
  _pendFF(cs) { for (const w of cs.pend) { if (w.ff && !w.ffd) { w.ffd = true; try { w.ff(); } catch (e) { warn('ff failed: ' + e.message); } } const i = this.bg.indexOf(w); if (i >= 0) this.bg.splice(i, 1); } cs.pend.length = 0; this.cine.settle(); }
  _unskip(th) { th.ff = false; th.ffOnce = -1; const cs = th.cs || this.cs; if (cs) { cs.ffing = false; cs.quiet = false; for (const t of this.threads) if (t.cs === cs) t.ff = false; if (cs.th) cs.th.ff = false; } this.cine.settle(); }
  _lim(act, on) { this.lim = on ? limOf(act) : null; this.limU = on ? this.uid.get(act) ?? -1 : -1; if (this.host && this.coop) this._send({ k: 'l', u: on ? this.uid.get(act) ?? -1 : -1 }); }

  // ---- a choice: the question stays until someone answers (solo: the world waits; co-op: the host answers, on a clock)
  _choice(th, act) {
    const D = this, R = this.raid, opts = Array.isArray(act.options) ? act.options.filter((o) => o && (o.if === undefined || D.test(o.if, null))) : []; if (!opts.length) return null; const def = { prompt: act.prompt, options: opts, clear: !!(act.clear || act.plain || act.side), side: act.side };
    const done = (i) => { const o = opts[Math.max(0, Math.min(opts.length - 1, i | 0))], v = o.id ?? i; D.choice = null; D.pauseSim = false; D.cine.hideChoice(); D.flags[act.id] = v; if (act.id && act.save !== false && D.host) campChoice(D.book, act.id, v); else if (act.id) D.setFlag(act.id, v, false); if (D.coop) D._send({ k: 'r', n: String(act.id || ''), v: typeof v === 'number' ? v : String(v) }); R.audio.play('ui_confirm', { vol: 0.7 }); D.emit('choice', act.id); D.emit('choice', act.id + '=' + v); st.picked = true; if (o.do) th.push(o.do); };
    const st = { picked: false, t: num(act.t, this.coop ? 25 : 0), el: 0, u: this.uid.get(act) ?? -1 };
    if (th.ff) this._unskip(th); // a skip that reaches a choice stops being a skip: the question is asked, never answered for the player (the rest of the cutscene plays on from here)
    this.choice = st; this.pauseSim = !this.coop && act.pause !== false; this.cine.showChoice(def, done, false, st.t); if (this.coop) this._send({ k: 'h', u: this.uid.get(act) ?? -1 });
    return { hold: true, soft: true, max: 1e9, done(dt) { if (st.picked) return true; if (st.t > 0) { st.el += dt; const C = D.cine.choice; if (C && C.bar) C.bar.style.transform = `scaleX(${Math.max(0, 1 - st.el / st.t).toFixed(3)})`; if (st.el >= st.t) done(num(act.def, 0)); } return st.picked; }, cancel() { D.choice = null; D.pauseSim = false; D.cine.hideChoice(); } };
  }

  // ---- co-op. Everything received is checked: who sent it, and that every number is one we know.
  _send(d, to) { const c = this.raid.coop; if (c && (to || c.list.length)) c.send('dir', d, to); }
  onNet(d, from) {
    const R = this.raid, c = R.coop; if (!c || !d || typeof d !== 'object' || this.dead) return;
    if (c.isHost && d.k !== 'v') { if (c.partners.has(from) && !this.m.fromGuest(d, from) && !this.u.fromGuest(d, from)) this.x.fromGuest(d, from); return; }
    if (d.k === 'v') { if (!c.isHost || !c.partners.has(from)) return; const cs = this.cs; if (!cs || !cs.skippable) return; if (cs.any) this.skip(); else if (!this.votes++) R.hud.toast('A runner asks to skip — hold to skip'); return; }
    if (c.isHost || from !== c.hostPeer) return;
    if (!this.began) { /* (the join replay arrives while the guest's raid is still loading, before the actions are numbered: BEHAVIOUR fix, it was lost and a late guest had no weather, limits or kept props until the next one) */ const q = this.preQ || (this.preQ = []); if (q.length < 400) q.push([d, from]); return; }
    const actOf =(u) => (Number.isInteger(u) && u >= 0 && u < this.acts.length ? this.acts[u] : null);
    switch (d.k) {
      case 'x': { const a = actOf(d.u); if (!a || !LEAF[a.a]) return; const n = Number.isInteger(d.n) && d.n > 0 && d.n < 1e7 ? d.n : 0; if (n && this.got.get(n) === d.u) return; this.in = d.d; this.leaf(a, !!d.i, 0, false, null); this.in = undefined; if (n) this._keep(d.u, this.simT, d.d, n); break; }
      case 'c': if (d.on) { const a = actOf(d.u); if (this.cs) this._csEnd(true); this._csBegin(a && a.a === 'cutscene' ? a : { id: 'net', max: 60 }, null); } else if (this.cs) { const sk = num(d.sk, 0); this.cs.ffing = sk > 0 || this.cs.ffing; this._csEnd(false, this.cs, Math.max(0, Math.min(600, sk))); } break;
      case 'a': this._advance(Math.max(0, Math.min(600, num(d.t, 0)))); break;
      case 's': if (this.cs) { this.cs.ffing = true; this._pendFF(this.cs); } break;
      case 'l': { const a = actOf(d.u); this.lim = a ? limOf(a) : null; break; }
      case 'f': if (typeof d.n === 'string' && d.n.length <= 48 && (d.v === null || ['number', 'string', 'boolean'].includes(typeof d.v))) this.flags[d.n] = typeof d.v === 'string' ? d.v.slice(0, 80) : d.v; break;
      case 'h': { const a = actOf(d.u); if (a && a.a === 'choice' && Array.isArray(a.options)) this.cine.showChoice({ prompt: a.prompt, options: a.options, clear: !!(a.clear || a.plain || a.side), side: a.side }, () => {}, true, 0); break; }
      case 'r': this.cine.hideChoice(); if (typeof d.n === 'string' && d.n && d.n.length <= 48 && ['number', 'string'].includes(typeof d.v)) this.flags[d.n] = typeof d.v === 'string' ? d.v.slice(0, 48) : d.v; break;
      case 'b': { const st = this.beats[d.i | 0]; if (st && Number.isInteger(d.i)) { st.fired = Math.max(0, Math.min(1e6, d.f | 0)); st.pc = Math.max(0, Math.min(st.list.length, d.pc | 0)); st.running = !!d.on; if (!d.on) st.doneT = this.rt; } break; }
      case 'n': if (Array.isArray(d.a) && d.a.length <= 96) for (let i = 0; i + 2 < d.a.length; i += 3) { const n = this.npcs.find((q) => q.nid === d.a[i]); if (n && isFinite(d.a[i + 1]) && isFinite(d.a[i + 2])) { n.net = n.net || { x: 0, z: 0 }; n.net.x = +d.a[i + 1]; n.net.z = +d.a[i + 2]; } } break;
      case 'y': if (d.re && !this.synced) { c.send('join', { v: 2 }, c.hostPeer); break; } /* (only the end of a story we never had the start of: ask for all of it) */
        if (!this.synced || d.re) { const re = this.synced; this.synced = true; if (re && this.cs && actOf(d.cs) !== this.cs.act) this._csEnd(true); if (re) this.cine.hideChoice(); /* (one still being asked comes again, after this) */ const now = num(d.t, 0); this.simT = now;
        if (!re && Array.isArray(d.rq)) { const L = d.rq.slice(0, 12).filter((l) => Array.isArray(l) && typeof l[0] === 'string' && l[0].length <= 24 && typeof l[1] === 'string' && l[1]).map((l) => [l[0], l[1].slice(0, 400)]); if (L.length) this.radioOwn(L, Math.max(0, Math.min(20, num(d.rt, 0)))); } /* (radio lines the host has not said yet: once only, a slow guest asks to join more than once) */
        const lg = d.lg; if (Array.isArray(lg) && lg.length <= LOG_MAX * 4) for (let i = 0; i + 3 < lg.length; i += 4) { const a = actOf(lg[i]), n = lg[i + 3]; if (!a || !LEAF[a.a] || !Number.isInteger(n) || n < 1 || n > 1e7 || this.got.get(n) === lg[i]) continue; const v = lg[i + 2] === null ? undefined : lg[i + 2], t = num(lg[i + 1], now); this.in = v; this.leaf(a, true, Math.max(0, Math.min(3600, now - t)), false, null); this._keep(lg[i], t, v, n); } this.in = undefined;
        if (Array.isArray(d.b)) for (let i = 0; i + 3 < d.b.length && i < 400; i += 4) { const st = this.beats[d.b[i] | 0]; if (st) { st.fired = d.b[i + 1] | 0; st.pc = Math.max(0, d.b[i + 2] | 0); st.running = !!d.b[i + 3]; } }
        if (d.fl && typeof d.fl === 'object') { let n = 0; for (const k of Object.keys(d.fl)) { if (n++ > 60 || k.length > 48) break; const v = d.fl[k]; if (['number', 'string', 'boolean'].includes(typeof v)) this.flags[k] = typeof v === 'string' ? v.slice(0, 80) : v; } }
        const a = actOf(d.cs); if (a && a.a === 'cutscene' && !this.cs) { this._csBegin(a, null); if (Array.isArray(d.cam) && d.cam.length <= 24) for (let i = 0; i + 1 < d.cam.length; i += 2) { const q = actOf(d.cam[i]); if (q && String(q.a).startsWith('cam.')) this.leaf(q, num(d.cam[i + 1], 0) > num(q.t, 0), 0, false, null); } /* (the shot it is on: they had the sky until the next cut) */ } if (d.lim !== undefined) { const l = actOf(d.lim); this.lim = l ? limOf(l) : null; } if (!re) this._beside(); } break; /* (what holds NOW: a playable block's limits are in no log, and limits lifted since must not come back with it) */
      default: if (!this.m.onNet(d) && !this.u.onNet(d)) this.x.onNet(d); break;
    }
  }
  // someone joined mid-mission: the kept actions so far (with how long ago), the beats, the flags, the cutscene on screen
  // (since: they were here until then, coop.js, and `re` says so. They still get the whole log: what they already did they know by its number, and nobody can say which words a sleeping phone heard)
  sendInit(to, since) { const b = []; for (const st of this.beats) if (st.fired || st.running) b.push(st.i, st.fired, st.th ? st.th.pc : st.pc, st.running ? 1 : 0); const fl = {}; let n = 0; for (const k of Object.keys(this.flags)) { if (n++ >= 60) break; const v = this.flags[k]; if (['number', 'string', 'boolean'].includes(typeof v)) fl[k] = v; }
    const lg = this.log.map((v) => (v === undefined ? null : typeof v === 'number' ? Math.round(v * 10) / 10 : v)), rq = since === undefined ? (this.raid.radioQ || []).filter((l) => SAID.has(l)).slice(0, 12).map((l) => [String(l[0]), String(l[1])]) : []; /* (the script's radio lines still waiting their turn: a guest comes a few seconds after the host, and missed every opening) */ this._send({ k: 'y', rq: rq.length ? rq : undefined, rt: rq.length ? Math.round(Math.max(0, this.raid.radioT) * 10) / 10 : undefined, re: since === undefined ? undefined : 1, t: Math.round(this.simT * 10) / 10, lg, b, fl, lim: this.lim ? this.limU : -1, cs: this.cs && this.cs.act ? this.uid.get(this.cs.act) ?? -1 : -1, cam: this.cs && this.cs.cam ? this.cs.cam.map((v, i) => (i % 2 ? Math.round((this.cs.t - v) * 10) / 10 : v)) : undefined }, to); if (this.choice && this.choice.u >= 0) this._send({ k: 'h', u: this.choice.u }, to); /* (the question on screen right now) */ this.x.sendInit(to); this.m.sendInit(to); this.u.sendInit(to); }
  // the host left and this device is the host now: free anyone held in a cutscene, then pick each unfinished beat up where the last word about it said it was
  promoted() { if (this.dead) return; if (this.raid.campGuest) this.cine.notice(this.coop ? 'The host has left. You lead this night now.' : 'Your partner has left. You can finish this night alone.', 9); this.x.promoted(); this.cine.hideChoice(); if (this.cs) this._csEnd(true); this._send({ k: 'c', on: 0, sk: 0 }); this._send({ k: 'r', n: '', v: 0 }); this.lim = null; this._send({ k: 'l', u: -1 });
    for (const n of this.npcs) n.net = null; /* (their places are decided here now: the last ones the old host sent would pull them back from every walk longer than 8 m, and an escort would never arrive) */
    for (const n of Object.keys(this.actors)) { const A = this.actors[n]; if (A.T && A.T.state !== 'dead' && !A.T.sc) { const C = new TripodCtl(this, A.T, n); A.ctl = C; } }
    for (const T of this.raid.tripods) if (T.id >= TID0 && T.id < TID0 + this.names.length && !T.sc && T.state !== 'dead') { const n = this.names[T.id - TID0]; this.actors[n] = { T, ctl: new TripodCtl(this, T, n) }; }
    for (const st of this.beats) if (st.running && !st.th) { st.fired = Math.max(0, st.fired - 1); this._fire(st, st.pc); } }

  // ---- every frame, before anything else in the raid moves. Returns the time the world advances by.
  frame(dt) {
    if (this.dead || !this.began) return dt; const R = this.raid, p = R.player, host = this.host; this.rt += dt;
    if (this.devT > 0 && (this.devT -= dt) <= 0) this.play(this.devId);
    if (this.q) { if (R.over) this.quiet(false, { drop: true }); else { if (!(R._tipCd > 4)) R._tipCd = 4; const B = R.world.bleak; if (B && B.fragT < 10) B.fragT = 10; /* (lessons and the long-wave set are put off, not used up) */ } }
    if ((R.over || p.dead) && (this.cs || this.choice)) this.abort();
    // slow motion (eased in and out on the real clock; a choice in a solo game stops the world altogether)
    const S = this.slow; if (S) { S.t += dt; const u = S.t < S.in ? S.t / S.in : S.t > S.in + S.hold ? 1 - Math.min(1, (S.t - S.in - S.hold) / S.out) : 1, e = u * u * (3 - 2 * u); this.ts = 1 + (S.k - 1) * e; if (S.t >= S.in + S.hold + S.out) { this.slow = null; this.ts = 1; } }
    if (host && !R.over) { this.pollT -= dt; if (this.pollT <= 0) { this.pollT = 0.25; this._poll(); }
      for (let i = 0; i < this.threads.length; i++) { const th = this.threads[i]; if (th.dead || th.step(dt)) { const st = th.st; if (st && st.th === th) { st.running = false; st.th = null; st.doneT = this.rt; this._beatNet(st, 0); if (st.beat.id) this.emit('beat', st.beat.id); } this.threads.splice(i--, 1); } } }
    for (let i = this.bg.length - 1; i >= 0; i--) { const w = this.bg[i]; w.age += dt; if (w.done(dt) || w.age > w.max) this.bg.splice(i, 1); }
    const cs = this.cs; if (cs) { if (!this.choice) cs.t += dt; // the watchdog: no cutscene outlives its ceiling, on the host or on a guest whose host has gone quiet
      if (cs.t > cs.max + (host ? 0 : 6)) { this.stats.watchdog++; warn('cutscene "' + cs.id + '" hit its ceiling (' + cs.max + ' s) and was ended'); if (host && cs.th && !cs.ffing) this.skip(); else this._csEnd(true, cs, 0); } }
    this.cine.update(dt);
    const sdt = this.pauseSim ? 1e-5 : dt * this.ts; this.simT += sdt;
    for (const n of this.npcs) if (!n.ride) n.update(sdt, false); for (const C of this.crowdL) C.update(sdt, false); this.ev.update(sdt, false);
    if (this.busy && R.radioT < 0.6) R.radioT = 0.6; // (the radio room does not talk over a cutscene: its queue waits)
    this.u.update(dt); /* (before the limits: a scripted hold reads the buttons they take away) */ this.x.update(dt, sdt); this.p.update(sdt, false); for (const n of this.npcs) if (n.ride) n.update(sdt, false); /* (after what carries them, or they trail a frame behind it) */ this.m.update(dt); if (!this.cs) this._limits(dt);
    // names over the heads of scripted people the runner is standing with
    let k = 0; for (const n of this.npcs) if (n.name && !n.dead && n.near < 9 && !this.cs && k < 6) this.cine.name(k++, n.name, n.pos.x, n.pos.y + 2.0, n.pos.z); for (let i = k; i < this.cine.names.length; i++) this.cine.name(i, null);
    if (host && this.coop && this.npcs.length && (this.npcT -= dt) <= 0) { this.npcT = 1; const a = []; for (const n of this.npcs) if (!n.dead && a.length < 90) a.push(n.nid, Math.round(n.pos.x * 10) / 10, Math.round(n.pos.z * 10) / 10); this._send({ k: 'n', a }); }
    return sdt;
  }
  // playable set pieces: the player keeps control, within what the scene allows
  _limits(dt) {
    const L = this.lim, I = this.raid.input, p = this.raid.player;
    if (L) { if (L.slow || L.walk) { const m = Math.hypot(I.move.x, I.move.y), cap = L.slow ? 0.45 : 0.74; if (m > cap) { I.move.x *= cap / m; I.move.y *= cap / m; } } if (L.noSprint) { I.toggles.sprint = false; I.kbSprint = false; I.autoSprint = false; if (I.held) I.held.sprint = false; }
      if (L.noWeapons) { I.held.fire = false; I.pressed.fire = false; I.pressed.gadget = false; I.pressed.melee = false; I.toggles.aim = false; I.held.aim = false; } if (L.noCrouch) I.pressed.crouch = false;
      if (L.hold) { I.move.x = I.move.y = 0; I.pressed.jump = false; I.pressed.crouch = false; I.pressed.hide = false; } /* (feet still, eyes free: the row) */ if (L.noUse && !this.u.cur) { const it = this.raid.inter; if (!(it && it.type === 'dir')) { I.pressed.interact = false; I.held.interact = false; } } }
    const N = this.nudge; if (N) { N.t -= dt; if (N.t <= 0 || Math.abs(I.lookX) + Math.abs(I.lookY) > 0.002 || p.dead || !this.pt(N.to, _w)) { this.nudge = null; return; } // the player's own hand on the camera always wins
      const dx = _w.x - p.pos.x, dz = _w.z - p.pos.z, d = Math.hypot(dx, dz); if (d < 1) return; let dy = Math.atan2(dx, dz) - p.camYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const k = Math.min(1, dt * N.k); p.camYaw += dy * k; const wp = THREE.MathUtils.clamp(Math.atan2(_w.y + N.up - (p.pos.y + 1.6), d), -0.5, 0.8); p.camPitch += (wp - p.camPitch) * k; if (!N.follow && Math.abs(dy) < 0.03 && Math.abs(wp - p.camPitch) < 0.03) this.nudge = null; } /* (done when it is there both ways: a machine dead ahead and forty metres up used to end it at once) */
  }
  // hooks from player.js while a cutscene has the camera, and for the hand-back after it
  lockedPlayer(p, dt, input) { if (this.m.pp && !this.cs) this.m.locked(p, dt, input); else this.cine.lockedPlayer(p, dt, input); }
  // raid.js: the raid has just ended (out, dead or abandoned), before anything counts what the runner carries
  ended() { if (!this.dead && this.raid.over) { this.quiet(false, { drop: true }); this.m.ended(); } }
  // QUIET: for a stretch of script the stock voices are held back: stock banners are not shown (banners: false leaves them), stock radio is kept and said on release (drop: true forgets it), lessons and the long-wave
  // set are put off. The director's own banner / objective / radio / say go through. Each device holds its own; it is always let go when the raid ends or is torn down (a retry is a new raid).
  quiet(on, o = {}) { const R = this.raid, H = R.hud, own = (x, k) => Object.prototype.hasOwnProperty.call(x, k); if (!on) { const q = this.q; if (!q) return; this.q = null; if (q.ownR) R.radio = q.radio; else delete R.radio; if (q.banners && H) { if (q.ownB) H.banner = q.banner; else delete H.banner; } if (!o.drop && q.held.length && !R.over && !this.dead) q.radio.call(R, q.held.slice(-4), 2); return; }
    if (this.q || !H) return; const q = this.q = { radio: R.radio, banner: H.banner, ownR: own(R, 'radio'), ownB: own(H, 'banner'), held: [], banners: o.banners !== false }; if (Array.isArray(R.radioQ) && R.radioQ.length) q.held.push(...R.radioQ.splice(0).slice(-8)); /* (what was already waiting to be said was stock too: put `quiet` before your own radio) */
    R.radio = (lines) => { if (Array.isArray(lines)) for (const l of lines) if (q.held.length < 8) q.held.push(l); }; if (q.banners) H.banner = () => {}; }
  banner(t, s, bad) { const H = this.raid.hud; if (H) (this.q ? this.q.banner : H.banner).call(H, t, s, bad); }
  radioOwn(lines, delay) { const R = this.raid; (this.q ? this.q.radio : R.radio).call(R, lines, delay); }
  // raid.js: the machines have just updated (they set their own lamps every frame)
  late() { if (!this.dead) { this.x.late(); this.m.late(); this.u.late(); this.fit.late(this.m.ldt || 1 / 60); } }
  handBack(cam, dt) { this.cine.handBack(cam, dt); }
  // the runner died or the raid ended with a cutscene up: drop everything, give the screen back
  abort() { for (const th of this.threads) if (th.cs || (th.w && th.w.hold)) th.kill(); if (this.cs) this._csEnd(true); this.cine.hideChoice(); this.choice = null; this.pauseSim = false; this.slow = null; this.ts = 1; this.cine.setFade('clear', 0); if (this.m.pp) this.m.exit(true); }

  // ---- actors and crowds kept by name
  addNpc(id, npc) { this.rmActor(id); npc.nid = this.names.indexOf(id); this.actors[id] = { npc }; this.npcs.push(npc); }
  rmActor(id) { const A = this.actors[id], R = this.raid; if (!A) return; delete this.actors[id]; if (A.npc) { const i = this.npcs.indexOf(A.npc); if (i >= 0) this.npcs.splice(i, 1); A.npc.dispose(); } if (A.T && !A.taken) { const i = R.tripods.indexOf(A.T); if (i >= 0) R.tripods.splice(i, 1); A.T.dispose(); } else if (A.T && A.T.sc && !A.T.puppet) A.T.sc.release(false); if (A.al) { const i = R.al.list.indexOf(A.al); if (i >= 0) R.al.list.splice(i, 1); if (A.al.dispose) A.al.dispose(); } }
  addCrowd(id, C) { this.rmCrowd(id); this.crowds[id] = C; this.crowdL.push(C); }
  rmCrowd(id) { const C = this.crowds[id]; if (!C) return; delete this.crowds[id]; const i = this.crowdL.indexOf(C); if (i >= 0) this.crowdL.splice(i, 1); for (const n of Object.keys(this.actors)) { const A = this.actors[n]; if (A.ctl && A.ctl.crowd === C) A.ctl.crowd = null; } C.dispose(); }

  // ---- dev tools (window.__dbg.director)
  pose() { const cam = this.raid.gfx.camera, r = (v) => Math.round(v * 10) / 10; cam.getWorldDirection(_v); const s = `{ a: 'cam.cut', pos: [${r(cam.position.x)}, ${r(cam.position.y)}, ${r(cam.position.z)}], look: [${r(cam.position.x + _v.x * 20)}, ${r(cam.position.y + _v.y * 20)}, ${r(cam.position.z + _v.z * 20)}], fov: ${Math.round(cam.fov)} }`; console.log(s); return s; }
  where() { const p = this.raid.player.pos, B = this.raid.world.buildingOf(p.x, p.z), r = (v) => Math.round(v * 10) / 10; const s = `[${r(p.x)}, ${r(p.z)}]` + (B ? `  // inside building b:${B.i}` : ''); console.log(s); return s; }
  fly(on) { const C = this.cine; if (on === false || (on === undefined && C.fly)) { C.fly = null; if (this.cs && this.cs.id === 'dev-fly') this._csEnd(true); return false; } if (this.cs) return false; this._csBegin({ id: 'dev-fly', max: 1e9, skip: false }, null); const cam = this.raid.gfx.camera; cam.getWorldDirection(_v); C.fly = { yaw: Math.atan2(_v.x, _v.z), pitch: Math.asin(THREE.MathUtils.clamp(_v.y, -1, 1)) }; return true; }

  dispose() {
    if (this.dead) return; this.quiet(false, { drop: true }); this.dead = true; for (const th of this.threads) th.kill(); this.threads.length = 0; this.bg.length = 0; this.cs = null; this.busy = this.freeze = this.holdClock = false; this.handT = 0;
    for (const id of Object.keys(this.crowds)) this.rmCrowd(id); for (const n of this.npcs) n.dispose(); this.npcs.length = 0;
    for (const n of Object.keys(this.actors)) { const A = this.actors[n]; if (A.T && A.T.sc) { A.T.sc = null; A.T.tame = false; } } this.actors = {}; // (the machines themselves are the raid's, in raid.tripods: it disposes them)
    this.fit.dispose(); this.m.dispose(); this.u.dispose(); this.x.dispose(); this.p.dispose(); this.ev.dispose(); this.cine.dispose(); if (this._pm) { this._pm.dispose(); this._pm = null; } const p = this.raid.player; if (p) p.cine = false; this.lim = null; this.nudge = null; this.ts = 1;
  }
}

// ------------------------------------------------------------------ leaf actions
// fn(D, p, inst, age, auth): p the action object; inst: do it instantly (a skip, or a replay for a late joiner);
// age: seconds ago it really happened; auth: this device decides (host or solo), so it may change the world.
// Return nothing, a duration in seconds, or a waiter { done(dt), ff(), rem() }.
// keep: replayed for late joiners. host: not sent to guests (the effect reaches them another way).
export const LEAF = {};
const def = (name, fn, o) => { LEAF[name] = { fn, keep: !!(o && o.keep), host: !!(o && o.host) }; };
const P3 = (D, ref, y) => { const v = new THREE.Vector3(); if (!D.pt(ref, v)) { warn('point not found: ' + JSON.stringify(ref)); return null; } if (y !== undefined && (!Array.isArray(ref) || ref.length < 3) && !(ref && typeof ref === 'object' && !Array.isArray(ref))) v.y += y; return v; };
const pts2 = (flat) => { const o = []; for (let i = 0; i + 1 < flat.length; i += 2) o.push({ x: flat[i], z: flat[i + 1] }); return o; };

// --- camera (cutscenes only: outside one these do nothing)
def('cam.cut', (D, p) => { if (!D.cine.on) return; const a = P3(D, p.pos), b = P3(D, p.look ?? 'player', 1.4); if (a && b) D.cine.cut(a, b, p.fov); });
def('cam.move', (D, p, inst) => { if (!D.cine.on) return; const a = p.pos !== undefined ? P3(D, p.pos) : null, b = p.look !== undefined ? P3(D, p.look, 1.4) : null, t = inst ? 0 : num(p.t, 3); D.cine.move(a, b, p.fov, t, p.ease); return timer(t, () => D.cine.settle()); });
def('cam.orbit', (D, p, inst) => { if (!D.cine.on) return; const t = num(p.t, 6); D.cine.orbit(p.around ?? 'player', num(p.r, 12), num(p.h, 3), num(p.from, 0) * DEG, num(p.to, 90) * DEG, t, p.ease, p.h1); if (inst) D.cine.settle(); return timer(inst ? 0 : t, () => D.cine.settle()); });
def('cam.follow', (D, p) => { if (!D.cine.on) return; const o = p.off || [0, 3, -6]; D.cine.follow(p.of ?? 'player', new THREE.Vector3(o[0], o[1], o[2]), p.local !== false, p.lag); });
def('cam.track', (D, p) => { if (!D.cine.on) return; if (p.at === null || p.off) D.cine.ls = null; else D.cine.track(p.at ?? 'player', p.lag, num(p.up, 0)); });
def('cam.push', (D, p, inst) => { if (!D.cine.on) return; const t = num(p.t, 3); D.cine.push(num(p.by, 3), t, p.ease); if (inst) D.cine.settle(); return timer(inst ? 0 : t, () => D.cine.settle()); });
def('cam.fov', (D, p, inst) => { if (!D.cine.on) return; const t = inst ? 0 : num(p.t, 0); D.cine.move(null, null, num(p.fov, 60), t, p.ease); return timer(t, () => D.cine.settle()); });
def('cam.shake', (D, p, inst) => { if (p.hand !== undefined) D.cine.hh = Math.max(0, Math.min(3, p.hand)); if (p.kick && !inst) { D.cine.trauma = Math.min(1, D.cine.trauma + p.kick); D.raid.gfx.addShake(p.kick); } });
def('cam.roll', (D, p) => { D.cine.roll = num(p.deg, 0) * DEG; });
// --- words and veils
def('caption', (D, p, inst) => { if (inst) { D.cine.setCap(''); return; } const text = TX(D, p.text), t = num(p.t, Math.max(2.5, 1.5 + text.length * 0.055)); D.cine.setCap(text, p.who ? (SPEAKERS[p.who] || { n: String(p.who).toUpperCase() }).n : '', t, p.type); return timer(t, () => D.cine.setCap('')); });
def('card', (D, p, inst) => { if (inst) { D.cine.setCard(null, true); return; } const t = D.cine.setCard(typeof p.title === 'string' || typeof p.sub === 'string' ? { ...p, title: TX(D, p.title), sub: TX(D, p.sub) } : p); return timer(t, () => D.cine.setCard(null, true)); });
def('say', (D, p, inst) => { if (inst) return; const R = D.raid, text = TX(D, p.text); R.hud.radio(p.who || 'sys', text); if (p.blip !== false) R.audio.play('radio_blip', { vol: 0.6 }); return timer(num(p.t, 1.8 + text.length * 0.055)); });
const SAID = new WeakSet(); // (the script's own lines, to tell them from a device's tips and stock chatter in the same queue: sendInit)
def('radio', (D, p, inst) => { if (inst || !Array.isArray(p.lines)) return; const L = p.lines.map((l) => (Array.isArray(l) && typeof l[1] === 'string' && l[1].indexOf('{') >= 0 ? [l[0], TX(D, l[1]), ...l.slice(2)] : l)); if (D.host) for (const l of L) if (Array.isArray(l)) SAID.add(l); D.radioOwn(L, num(p.delay, 0)); let t = 0; for (const l of p.lines) t += 2.2 + String(l[1] || '').length * 0.055; return timer(t); });
def('toast', (D, p, inst) => { if (!inst) D.raid.hud.toast(TX(D, p.text)); });
def('banner', (D, p, inst) => { if (!inst) D.banner(TX(D, p.title), TX(D, p.sub), !!p.bad); });
// { a: 'quiet' } ... { a: 'quiet', off: true } : the stock voices held back for a stretch (see Director.quiet). banners: false leaves stock banners alone; on the `off`, drop: true forgets the stock radio that was held.
def('quiet', (D, p) => { D.quiet(!p.off && p.on !== false, p); }, { keep: true });
def('warn', (D, p, inst) => { if (!inst) D.raid.hud.warn(TX(D, p.text), num(p.t, 3)); });
// the mission is lost, by the script's word and with its line (the result screen shows it where a death would say "Killed"); every device ends its own raid, and a retry starts from the last checkpoint as after any death
// (an action that ends the raid: the host leaves the session inside it, so the word to the guests goes out first; the usual word after it then finds nobody)
const tellFirst = (D, p) => { const u = D.uid.get(p); if (D.host && D.coop && u !== undefined) D._send({ k: 'x', u, i: 0 }); };
def('fail', (D, p, inst) => { const R = D.raid; if (inst || R.over) return; tellFirst(D, p); const line = TX(D, p.cause || p.text || 'The mission is lost').slice(0, 120); if (p.text && p.cause) D.banner(TX(D, p.cause).toUpperCase().slice(0, 60), TX(D, p.text).slice(0, 120), true); R.onPlayerDeath({ type: 'script', cause: p.text ? TX(D, p.text).slice(0, 120) : line }); });
// which runner an action is for: who: 'host' | 'guest' | a net id | '$flag' (a flag holding one of those, set by flag.set so every device reads the same) ; nothing or 'all': everyone
const mineOf = (D, who) => { if (typeof who === 'string' && who[0] === '$') who = D.flag(who.slice(1)); if (who === undefined || who === null || who === 'all' || who === '') return true; if (who === 'host') return D.host; if (who === 'guest') return !D.host; const c = D.raid.coop; return !!(c && c.net && c.net.me === who); };
def('fade', (D, p, inst) => { if (!mineOf(D, p.who)) return; const t = inst ? 0 : num(p.t, 1); D.cine.setFade(p.to || 'black', t); return timer(t, () => D.cine.setFade(p.to || 'black', 0)); }, { keep: true });
def('slowmo', (D, p, inst) => { if (inst) { D.slow = null; D.ts = 1; return; } const s = D.slow = { k: Math.max(0.05, Math.min(1, num(p.k, 0.3))), in: num(p.in, 0.35), hold: num(p.t, 2), out: num(p.out, 0.6), t: 0, cs: !!D.cs }; return timer(s.in + s.hold + s.out, () => { if (D.slow === s) { D.slow = null; D.ts = 1; } }); });
def('shake', (D, p, inst) => { if (inst) return; D.raid.gfx.addShake(num(p.amp, 0.5)); D.cine.trauma = Math.min(1, D.cine.trauma + num(p.amp, 0.5) * 0.6); const pad = D.raid.app.pad; if (pad && p.rumble !== false) pad.rumble(Math.min(1, num(p.amp, 0.5)), 300); });
def('sound', (D, p, inst) => { if (inst) return; const R = D.raid, at = p.at !== undefined ? P3(D, p.at, 1) : null; if (p.name === 'thud') R.audio.thud(at || R.player.pos, { max: num(p.max, 520), vol: num(p.vol, 1), rate: num(p.rate, 1) }); else if (p.name === 'whine') R.audio.whine(at || R.player.pos, { max: num(p.max, 500), vol: num(p.vol, 1) }); else R.audio.play(String(p.name), at ? { pos: at, max: num(p.max, 120), vol: num(p.vol, 1), rate: num(p.rate, 1), delayByDist: !!p.delayByDist } : { vol: num(p.vol, 1), rate: num(p.rate, 1) }); });
def('music', (D, p, inst) => { const A = D.raid.audio; if (p.sting) { if (!inst) A.sting(p.sting, num(p.vol, 1)); } else A.setMusic(p.name || null, num(p.fade, 2.5)); });
def('mark', (D, p, inst, age, auth) => { let v = null; if (auth) { v = P3(D, p.at); if (v) D.out = [Math.round(v.x * 10) / 10, Math.round(v.y * 10) / 10, Math.round(v.z * 10) / 10]; } else if (Array.isArray(D.in) && D.in.length === 3 && D.in.every((n) => isFinite(n))) v = new THREE.Vector3(+D.in[0], +D.in[1], +D.in[2]); if (v && typeof p.id === 'string') D.marks[p.id] = v; }, { keep: true });
// --- the runner
def('player.walk', (D, p, inst) => { if (!D.cine.on) return; const v = P3(D, p.to); if (!v) return; D.cine.walkPlayer(v, num(p.speed, p.run ? 5.6 : 1.8), inst); const C = D.cine, cs = D.cs; return { max: num(p.max, 40), done() { return !C.walk || D.cs !== cs; }, ff() { if (D.cs === cs) C.walkPlayer(v, 0, true); } }; });
def('player.place', (D, p) => { if (!mineOf(D, p.who)) return; /* (who: one runner only, the others stay where they are) */ const v = P3(D, p.at); if (!v) return; const R = D.raid, pl = R.player, f = p.exact ? [v.x, v.z] : D.slot(v, p.who ? 0 : D.rank()); /* (said to everybody: a guest stands a step aside, not inside the host) */ /* (exact: just there, on the floor at that height: a raised slab the nav grid does not know) */ pl.pos.set(f[0], R.world.floorAt(f[0], f[1], v.y), f[1]); if (p.yaw !== undefined) { pl.h.yaw = p.yaw * DEG; pl.camYaw = p.yaw * DEG; } D.cine.walk = null; });
def('player.face', (D, p) => { const v = P3(D, p.at), pl = D.raid.player; if (!v) return; const y = Math.atan2(v.x - pl.pos.x, v.z - pl.pos.z); pl.h.yaw = y; if (!D.cine.on || p.cam) { pl.camYaw = y; } });
def('player.pose', (D, p) => { if (!mineOf(D, p.who)) return; const pl = D.raid.player, I = D.raid.input; if (p.crouch !== undefined) { pl.crouch = !!p.crouch; if (I && I.toggles) { I.toggles.crouch = !!p.crouch; if (p.crouch) I.toggles.sprint = false; } /* (the runner reads the toggle every frame: without it the pose lasted one) */ } });
def('nudge', (D, p, inst) => { if (inst || D.cine.on) return; if (p.fov > 0) D.m.setLens(num(p.fov, 1), num(p.hold, 6)); /* fov: a part of the runner's own lens (0.7), held for `hold` s, let go the moment they look or walk */ if (p.to === undefined) return; D.nudge = { to: p.to, t: num(p.t, 2.5), k: num(p.k, 1.8), up: num(p.up, 0), follow: !!p.follow }; });
def('limits', (D, p) => { D.lim = p.off ? null : limOf(p); D.limU = p.off ? -1 : D.uid.get(p) ?? -1; }, { keep: true });

// --- Tripods
def('tripod', (D, p, inst, age, auth) => { if (typeof p.id !== 'string') return; if (p.wade !== undefined) D.m.setWade(p.id, p.wade, 0, p.water); if (p.bar === false || typeof p.name === 'string') D.x.quietBoss(p.id, p.bar, p.name); if (!auth) { if (p.nemesis) D.x.pend.push(p); if (p.lod !== undefined) D.m.lod.push({ id: p.id, lod: p.lod, n: 0 }); return; } const R = D.raid; if (p.nemesis) { const n = nemesisState(D.book, p.nemesis); if (n && n.dead && !p.force) { D.setFlag(p.nemesis + '_dead', true, false); return; } if (!p.caste && NEMESES[p.nemesis]) p = { ...p, caste: NEMESES[p.nemesis].caste }; }
  const v = P3(D, p.at ?? 'spawn'); if (!v) return; D.rmActor(p.id); const i = D.names.indexOf(p.id); if (i < 0) { warn('tripod "' + p.id + '" is not declared in a script or registered scene'); return; } const old = R.tripods.find((t) => t.id === TID0 + i); if (old) { R.tripods.splice(R.tripods.indexOf(old), 1); old.dispose(); }
  const C = spawnTripod(D, p.id, TID0 + i, p, v.x, v.z, num(p.yaw, 0) * DEG); D.actors[p.id] = { T: C.T, ctl: C }; if (p.bar === false) C.T.hornT = 60; if (p.kneel) C.sink = 10.5; if (p.low) C.low = true; if (p.nemesis) D.x.nemSpawn(C.T, p.nemesis, p); if (p.lod !== undefined) setLod(C.T, p.lod); }, { keep: true });
def('tripod.take', (D, p, inst, age, auth) => { const R = D.raid; let T = null; if (auth) { const w = p.which ?? 'nearest'; if (w === 'boss') T = R.boss; else if (typeof w === 'number') T = R.tripods[w]; else { let bd = 1e9; const o = P3(D, p.near ?? 'player') || R.player.pos; for (const t of R.tripods) { if (t.state === 'dead' || t.sc) continue; const d = Math.hypot(t.pos.x - o.x, t.pos.z - o.z); if (d < bd) { bd = d; T = t; } } } if (!T || T.state === 'dead') return; D.out = T.id; const C = captureTripod(D, p.id, T); D.actors[p.id] = { T, ctl: C, taken: true }; }
  else { T = R.tripods.find((t) => t.id === (D.in | 0)); if (T) D.actors[p.id] = { T, taken: true }; } }, { keep: true });
def('tripod.place', (D, p, inst, age, auth) => { const C = auth && D.ctl(p.id), v = C && P3(D, p.at); if (C && v) C.place(v.x, v.z, p.yaw !== undefined ? p.yaw * DEG : undefined); });
def('tripod.walk', (D, p, inst, age, auth) => { const C = auth && D.ctl(p.id); if (!C) return; const pts = pts2(D.path(p.path ?? p.to)); if (!pts.length) return; const ord = C.walk(pts, num(p.speed, 0), num(p.turn, 0.7)); if (inst) { C.arrive(); return; } return { max: num(p.max, 180), done() { return !C.path || C.ord !== ord; }, ff() { if (C.ord === ord) C.arrive(); } }; });
def('tripod.face', (D, p, inst, age, auth) => { const C = auth && D.ctl(p.id); if (!C) return; C.face = p.at; C.faceHold = !!p.hold; C.turn = num(p.turn, 0.7); const fin = () => { if (D.pt(p.at, _w)) C.T.yaw = Math.atan2(_w.x - C.T.pos.x, _w.z - C.T.pos.z); if (!C.faceHold) C.face = null; }; if (inst) { fin(); return; } return { max: 20, done() { return C.face !== p.at || !D.pt(p.at, _w) || Math.abs(Math.atan2(Math.sin(Math.atan2(_w.x - C.T.pos.x, _w.z - C.T.pos.z) - C.T.yaw), Math.cos(Math.atan2(_w.x - C.T.pos.x, _w.z - C.T.pos.z) - C.T.yaw))) < 0.05; }, ff: fin }; });
def('tripod.eye', (D, p, inst, age, auth) => { const C = auth && D.ctl(p.id); if (!C) return; if (p.at === null || p.off) { C.lookRef = null; C.hasLook = false; return; } C.lookRef = p.at; C.hasLook = true; if (p.t > 0 && !inst) { const ref = p.at; return timer(p.t, () => { if (C.lookRef === ref) { C.lookRef = null; C.hasLook = false; } }); } if (p.t > 0 && inst) { C.lookRef = null; C.hasLook = false; } });
def('tripod.horn', (D, p, inst) => { if (inst) return; const T = D.tripod(p.id), A = D.raid.audio; if (!T) return; const ph = p.phrase || 'horn', rate = 1 / Math.sqrt(T.k); if (ph === 'hymn') { A.play('tripod_hymn', { pos: T.pos, max: 900, vol: 1, jitter: 0 }); return 6; } if (ph === 'alert') { A.play('tripod_alert', { pos: T.pos, max: 700, vol: 1, jitter: 0 }); return 2.5; } if (ph === 'horn' || ph === 'long') { A.horn(T.pos, { dur: ph === 'long' ? 7 : 4.2, rate, fall: !!p.fall, max: 1800 }); return ph === 'long' ? 7 : 4.2; } A.call(T.pos, ph, { rate, max: 900 }); return 2.6; });
def('tripod.fire', (D, p, inst, age, auth) => { const Cr = p.crowd !== undefined ? D.crowds[p.crowd] : null, T = D.tripod(p.id), dur = num(p.t, 4), ch = num(p.charge, 1.6);
  if (Cr && T) Cr.order('burn', { from: p.from ?? [T.pos.x, T.pos.z], dur, delay: inst ? 0 : ch, frac: num(p.frac, 1), sel: p.sel }, inst ? dur + ch + 3 + age : age);
  const C = auth && D.ctl(p.id); if (!C || inst) { if (C) C.ceaseFire(); return; } const at = p.at ?? (Cr ? p.crowd : 'player'); if (D.pt(at, _w)) C.T.beamPt.set(_w.x, 0, _w.z);
  const F = C.fire = { ref: at, crowd: Cr, mode: 'charge', t: ch, t0: Math.max(0.01, ch), dur, lethal: !!p.lethal, sweep: num(p.sweep, Cr ? 30 : 9) }; D.raid.audio.play('tripod_charge', { pos: C.T.pos, max: 400, jitter: 0 }); return { max: ch + dur + 5, done() { return C.fire !== F; }, ff() { if (C.fire === F) C.ceaseFire(); }, rem() { return C.fire === F ? (F.mode === 'charge' ? F.t + F.dur : F.t) : 0; } }; });
def('tripod.cease', (D, p, inst, age, auth) => { const C = auth && D.ctl(p.id); if (C) C.ceaseFire(); });
def('tripod.stomp', (D, p, inst, age, auth) => { const C = auth && D.ctl(p.id), v = C && P3(D, p.at); if (!C || !v || inst) return; C.stompAt(v.x, v.z, false); const S = C.st; return { max: 8, done() { return C.st !== S; } }; });
def('tripod.raze', (D, p, inst, age, auth) => { if (!auth) return; const C = D.ctl(p.id), B = D.bld(p.b), R = D.raid; if (!B || B.razed) return; if (!C || inst) { R.razeBuilding(B, C ? C.T : null, false, !!inst); if (C) C.rz = null; return; } const stomp = p.how === 'stomp'; if (stomp) { const dx = C.T.pos.x - B.x, dz = C.T.pos.z - B.z, d = Math.hypot(dx, dz) || 1, r = 8 * C.T.k; C.walk([{ x: B.x + dx / d * r, z: B.z + dz / d * r }], 0, 0.7); } else R.razeWarn(B, C.T); C.rz = { b: B, mode: stomp ? 'walk' : 'aim', t: 2.6 }; if (!stomp) R.audio.play('tripod_charge', { pos: C.T.pos, max: 400, jitter: 0 });
  return { max: 60, done() { return B.razed || !C.rz; }, ff() { if (!B.razed) { C.ceaseFire(); C.rz = null; if (stomp) C.arrive(); R.razeBuilding(B, C.T, false, true); } }, rem() { return B.razed ? 0 : 5; } }; }, { host: true });
def('tripod.loom', (D, p, inst, age, auth) => { const C = auth && D.ctl(p.id), B = C && D.bld(p.b); if (!C || !B) return; const L = C.loom(B, p.side), hold = num(p.t, 5), ord = C.walk([{ x: L.x, z: L.z }], num(p.speed, 0), 0.7); let st = 0, t = hold; const look = [L.lx, L.ly, L.lz]; const bow = () => { C.face = [L.lx, L.lz]; C.faceHold = true; C.low = true; C.lookRef = look; C.hasLook = true; st = 1; }; if (inst) { C.arrive(); C.T.yaw = Math.atan2(L.lx - L.x, L.lz - L.z); bow(); return; }
  return { max: num(p.max, 120), done(dt) { if (C.ord !== ord) return true; if (st === 0) { if (!C.path) bow(); return false; } return (t -= dt) <= 0; }, ff() { if (C.ord !== ord) return; C.arrive(); C.T.yaw = Math.atan2(L.lx - L.x, L.lz - L.z); bow(); }, rem() { return st ? Math.max(0, t) : hold; } }; });
def('tripod.kneel', (D, p, inst, age, auth) => { const C = auth && D.ctl(p.id); if (!C) return; C.sink = 10.5; return 3; });
def('tripod.rise', (D, p, inst, age, auth) => { const C = auth && D.ctl(p.id); if (!C) return; C.sink = -1; C.low = false; C.lookRef = null; C.hasLook = false; C.face = null; C.faceHold = false; return 3; });
def('tripod.fall', (D, p, inst, age, auth) => { const T = D.tripod(p.id), R = D.raid; if (!T) return; T.noCore = !p.core; T.qd = true; if (!auth) return; if (T.state === 'dead') return; if (T.sc) T.sc.ceaseFire(); T.die(true); const a = p.dir !== undefined ? p.dir * DEG : T.yaw + 0.6; T.fallDir.set(Math.sin(a), 0, Math.cos(a)); R.audio.play('tripod_death', { pos: T.pos, max: 900, vol: 1, jitter: 0 }); if (inst) { TripodCtl.fallen(T, R); return; } return { max: 8, done() { return !!T.landed; }, ff() { TripodCtl.fallen(T, R); }, rem() { return Math.max(0, 3.6 - T.deadT); } }; });
def('tripod.unleash', (D, p, inst, age, auth) => { const C = auth && D.ctl(p.id); if (!C) return; C.release(p.hunt !== false); const A = D.actors[p.id]; if (A) { A.ctl = null; A.taken = true; } });
def('tripod.lift', (D, p, inst, age, auth) => { const T = D.tripod(p.id), R = D.raid; if (!T) return; const C = auth ? D.ctl(p.id) : null;
  if (p.player) { /* the RUNNER is taken: up to the basket over `dur` and held there until `off` or the raid's end (each device its own runner; who: 'host' | 'guest' picks one) */ const mine = mineOf(D, p.who); if (p.off) { D.m.liftMe(null); return; } if (!mine || R.player.dead) return; D.m.liftMe(T, num(p.dur, 6), p.struggle === true); if (inst) D.m.lf.t = D.m.lf.dur; return timer(inst ? 0 : num(p.dur, 6)); }
  if (p.crowd !== undefined) { const Cr = D.crowds[p.crowd]; if (!Cr) return; const n = Math.max(1, Math.min(40, p.n | 0 || 1)), every = num(p.every, 1.5), dur = num(p.dur, 2.6); const m = Cr.order('lift', { to: 'cage:' + p.id, n, every, dur, sel: p.sel }, inst ? n * every + dur + age : age); if (C) { C.crowd = Cr; if (T.tents) { const b = Cr.batches[Cr.batches.length - 1]; b.on = () => { T.caught = Math.min(T.model.captives.length, T.caught + 1); }; if (inst) T.caught = Math.min(T.model.captives.length, T.caught + m); } } return timer(inst ? 0 : m * every + dur, null); }
  const N = D.actors[p.npc] && D.actors[p.npc].npc; if (!N) return;
  if (p.hold !== undefined) { /* lifted, STOPPED in the air for `hold` s, and set down alive at `back` (default: where they stood); the same on every device */ const W = R.world, dur = num(p.dur, 2.8), hold = Math.max(0, num(p.hold, 6)), hgt = num(p.height, 7), x0 = N.pos.x, y0 = N.pos.y, z0 = N.pos.z, b = p.back !== undefined ? P3(D, p.back) : null, bx = b ? b.x : x0, bz = b ? b.z : z0, by = W.floorAt(bx, bz, b && b.y > 0.3 ? b.y : y0), put = () => { N.air = false; N.pos.set(bx, by, bz); if (N.net) { N.net.x = bx; N.net.z = bz; } if (C && T.tents) T.tents[0].setGoal(null); }, sm = (u) => u * u * (3 - 2 * u), o = p.at !== undefined ? P3(D, p.at) : p.over !== undefined ? P3(D, p.over) : null, hx = o ? o.x : x0, hz = o ? o.z : z0, hy = o && p.at !== undefined && o.y > 0.3 ? o.y : y0 + hgt; /* at: [x, y, z] (or over: [x, z] with height): carried to THAT point in the air and held there. Up before across, and down after: clear of what stands between */
    if (inst) { put(); return; } let t = age; N.air = true; N.path = null; N.follow = null; R.audio.play('hurt_thud', { pos: N.pos, max: 60 });
    return { max: dur * 2 + hold + 2, done(dt) { t += dt; if (t >= dur * 2 + hold) { put(); return true; } if (t < dur) { const u = t / dur, e = o ? sm(Math.max(0, u - 0.25) / 0.75) : 0; N.pos.set(x0 + (hx - x0) * e, y0 + (hy - y0) * sm(o ? Math.min(1, u * 1.5) : u), z0 + (hz - z0) * e); } else if (t < dur + hold) N.pos.set(hx, hy + Math.sin(t * 1.3) * 0.06, hz); else { const u = (t - dur - hold) / dur, e = sm(o ? Math.min(1, u / 0.75) : u), f = o ? sm(Math.max(0, u - 0.33) / 0.67) : e; N.pos.set(hx + (bx - hx) * e, hy + (by - hy) * f, hz + (bz - hz) * e); } N.path = null; if (N.net) { N.net.x = N.pos.x; N.net.z = N.pos.z; } if (C && T.tents) { _u.copy(N.pos); _u.y += 1; T.tents[0].setGoal(_u); } return false; }, ff: put, rem() { return Math.max(0, dur * 2 + hold - t); } }; }
  const fin = () => { if (D.actors[p.npc] && D.actors[p.npc].npc === N) D.rmActor(p.npc); if (C && T.tents) T.caught = Math.min(T.model.captives.length, T.caught + 1); if (C && T.tents) T.tents[0].setGoal(null); }; if (inst) { fin(); return; } let t = 0; const dur = num(p.dur, 2.8), x0 = N.pos.x, y0 = N.pos.y, z0 = N.pos.z; N.path = null; N.follow = null; N.lifted = true; R.audio.play('hurt_thud', { pos: N.pos, max: 60 });
  return { max: dur + 2, done(dt) { t += dt; const u = Math.min(1, t / dur), e = u * u * (3 - 2 * u); cagePoint(T, _w); N.pos.set(x0 + (_w.x - x0) * e * e, y0 + (_w.y - 1 - y0) * e, z0 + (_w.z - z0) * e * e); if (C && T.tents) { _u.copy(N.pos); _u.y += 1; T.tents[0].setGoal(_u); } if (u >= 1) { fin(); return true; } return false; }, ff: fin, rem() { return Math.max(0, dur - t); } }; }, { keep: true });
def('despawn', (D, p) => { if (D.crowds[p.id]) D.rmCrowd(p.id); else if (D.ev.movers[p.id]) D.ev.unmover(p.id); else D.rmActor(p.id); }, { keep: true });
// --- support machines
def('alien', (D, p, inst, age, auth) => { const R = D.raid, v = P3(D, p.at), i = D.names.indexOf(p.id); if (!v || i < 0) return; D.rmActor(p.id); const a = R.al.add(p.kind || 'mender', v.x, v.z, AID0 + i, !auth); if (!a) return; if (auth) scriptAlien(a); D.actors[p.id] = { al: a }; if (p.lamp && a.group) { /* a pale carried light (no real light: a bright bead and its halo, so it costs nothing and reads at night) */ const c = Array.isArray(p.lamp) ? p.lamp : [0.86, 0.92, 1], g1 = new THREE.SphereGeometry(0.1, 8, 6), g2 = new THREE.SphereGeometry(0.55, 10, 8), m1 = new THREE.Mesh(g1, new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0], c[1], c[2]), fog: false })), m2 = new THREE.Mesh(g2, new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0], c[1], c[2]), transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m1.add(m2); m1.position.set(0.5, num(p.lampY, 1.5), 0.7); m1.name = 'dir-alamp'; a.group.add(m1); D.x.geos.push(g1, g2, m1.material, m2.material); } }, { keep: true });
// a scripted Censer fires where it is told: the tube comes up and whines for `wind` s (the same tell as a real shot), then the canister goes to exactly `at` (the shot itself is the game's own, so guests see it and get the Pall). A skip lands the smoke at once.
def('alien.fire', (D, p, inst, age, auth) => { const A = D.actors[p.id], a = A && A.al, v = P3(D, p.at), R = D.raid; if (!v) return; const tx = v.x, tz = v.z; if (inst) { if (age < 60) R.x.pall({ x: tx, z: tz }, Math.max(2, age)); return; } if (!a || !auth) return;
  const wind = Math.max(0.2, num(p.wind, 1.7)), flight = 2.4; let t = 0, fired = false; a.goTo = null; a.act = 1; if (a.onAct) a.onAct(1); const shoot = () => { fired = true; a.act = 0; a.kick = 1; if (R.al && R.al.lob) R.al.lob(a.pos.x + Math.sin(a.yaw) * 1.2, a.pos.z + Math.cos(a.yaw) * 1.2, tx, tz); R.noise(a.pos, 120, 1, a); };
  return { max: wind + flight + 2, done(dt) { t += dt; if (!fired) { let dy = Math.atan2(tx - a.pos.x, tz - a.pos.z) - a.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); a.yaw += Math.max(-dt * 2.5, Math.min(dt * 2.5, dy)); if (t >= wind) shoot(); } return fired && t >= wind + flight; }, ff() { if (!fired) shoot(); } }; });
def('alien.walk',(D, p, inst, age, auth) => { const A = D.actors[p.id], a = A && A.al, v = a && P3(D, p.to); if (!a || !v || !auth) return; if (inst) { a.pos.x = v.x; a.pos.z = v.z; a.goTo = null; return; } const g = a.goTo = { x: v.x, z: v.z, sp: num(p.speed, 3) }; return { max: 120, done() { return a.goTo !== g; }, ff() { if (a.goTo === g) { a.pos.x = v.x; a.pos.z = v.z; a.goTo = null; } } }; });
// --- people
def('npc', (D, p) => { if (typeof p.id !== 'string') return; const v = P3(D, p.at ?? 'spawn'); if (!v) return; const up = p.exact || v.y > 0.3, W = D.raid.world, f = (!up && W.nearestFree(v.x, v.z)) || [v.x, v.z], N = new Npc(D, p.id, p, f[0], f[1], num(p.yaw, 0) * DEG); D.addNpc(p.id, N); if (up) N.pos.y = W.floorAt(f[0], f[1], v.y); /* (at: [x, y, z] with y off the ground, or exact: an upper floor, exactly there, on every device) */ }, { keep: true });
const NPC = (D, id) => (D.actors[id] && D.actors[id].npc) || null;
def('npc.walk', (D, p, inst, age) => { const n = NPC(D, p.id), v = n && P3(D, p.to); if (!n || !v || n.dead) return; const ord = n.go(v.x, v.z, num(p.speed, p.run ? 5.6 : 1.6), inst || age > 30, p.straight ? v.y : undefined); if (inst) return; return { max: num(p.max, 120), done() { return !n.path || n.ord !== ord || n.dead; }, ff() { if (n.ord === ord && !n.dead) n.arrive(); } }; }, { keep: true });
def('npc.pose', (D, p) => { const n = NPC(D, p.id); if (n) n.pose = p.pose || 'stand'; }, { keep: true });
def('npc.face', (D, p) => { const n = NPC(D, p.id); if (n) { n.face = p.at ?? null; if (D.pt(p.at, _w) && p.snap) n.h.yaw = Math.atan2(_w.x - n.pos.x, _w.z - n.pos.z); } }, { keep: true });
def('npc.wave', (D, p, inst) => { const n = NPC(D, p.id); if (n && !inst) { n.wave = num(p.t, 2.5); return n.wave; } });
def('npc.carry', (D, p) => { const n = NPC(D, p.id); if (n) n.setCarry(p.what || null); }, { keep: true });
// { a: 'npc.ride', id, on: '<prop or npc id>', y: 0.75, pose: 'sit' | 'lie' | 'stand', dx?, dz?, yaw? } … { a: 'npc.ride', id, off: true, at?: ref } : carried by it, wherever it goes, on every device
def('npc.ride', (D, p) => { const n = NPC(D, p.id); if (!n || n.dead) return; if (p.off || typeof p.on !== 'string') { n.setRide(null); const v = p.at !== undefined ? P3(D, p.at) : null; if (v) n.go(v.x, v.z, 0, true, v.y > 0.3 ? v.y : undefined); return; } if (p.on === p.id || (!D.p.by[p.on] && !D.actors[p.on])) { warn('npc.ride "' + p.id + '": nothing called "' + p.on + '" to ride on'); return; } n.setRide({ on: p.on, y: num(p.y, 0.75), dx: num(p.dx, 0), dz: num(p.dz, 0), yaw: num(p.yaw, 0) * DEG, pose: p.pose === 'lie' || p.pose === 'stand' ? p.pose : 'sit' }); }, { keep: true });
def('npc.follow',(D, p) => { const n = NPC(D, p.id); if (!n) return; if (p.off || p.who === null) { n.follow = null; n.path = null; return; } n.follow = { ref: p.who ?? 'player', dist: num(p.dist, 2.6), side: num(p.side, 0.8), snap: p.snap }; n.ord++; }, { keep: true });
def('npc.stop', (D, p) => { const n = NPC(D, p.id); if (n) { n.path = null; n.follow = null; n.ord++; } }, { keep: true });
def('npc.die', (D, p, inst) => { const n = NPC(D, p.id); if (!n) return; n.die(); if (!inst) D.raid.audio.play('hurt_thud', { pos: n.pos, max: 50 }); if (p.roster && D.host) campRoster(D.book, p.roster === true ? p.id : p.roster, { alive: false }); }, { keep: true });
def('npc.place', (D, p) => { const n = NPC(D, p.id), v = n && P3(D, p.at); if (n && v) { n.go(v.x, v.z, 0, true, p.exact || v.y > 0.3 ? v.y : undefined); if (n.net) { n.net.x = n.pos.x; n.net.z = n.pos.z; } if (p.yaw !== undefined) n.h.yaw = p.yaw * DEG; } }, { keep: true });
// --- crowds
def('crowd', (D, p, inst, age) => { if (typeof p.id !== 'string') return; const C = new Crowd(D, p.id, p); C.t = age; D.addCrowd(p.id, C); }, { keep: true });
for (const k of ['stand', 'walk', 'run', 'flee', 'kneel', 'cower', 'queue', 'burn', 'fall', 'lift', 'vanish']) def('crowd.' + k, (D, p, inst, age) => { const C = D.crowds[p.id]; if (!C) { warn('no crowd "' + p.id + '"'); return; } C.order(k, p, age); if (k === 'burn') return num(p.dur, 4) + 2.8; if (k === 'lift') return (p.n | 0 || 1) * num(p.every, 1.4) + num(p.dur, 2.6); }, { keep: true });
// --- the world
def('collapse', (D, p, inst, age, auth) => { if (!auth) return; const B = D.bld(p.b); if (B && !B.razed) D.raid.razeBuilding(B, null, false, !!inst || !!p.quiet); }, { host: true });
def('burn', (D, p, inst, age) => { const B = D.bld(p.b), R = D.raid; if (!B) return; const t = num(p.t, 90), left = t - age; if (left <= 0) return; const n = Math.max(2, Math.min(8, p.n | 0 || 5)); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + B.i, x = B.x + Math.cos(a) * (B.hx + 0.8), z = B.z + Math.sin(a) * (B.hz + 0.8); R.addFire(x, z, left); } D.ev.smoke(B.x, B.z, left, 1.6, 0); if (!inst) R.fx.fireT = 0; }, { keep: true });
def('fire', (D, p, inst, age) => { const R = D.raid, t = num(p.t, 60) - age; if (t <= 0) return; if (p.path) { const f = D.path(p.path), n = Math.max(2, Math.min(24, p.n | 0 || 8)); let len = 0; for (let i = 0; i + 3 < f.length; i += 2) len += Math.hypot(f[i + 2] - f[i], f[i + 3] - f[i + 1]); for (let k = 0; k < n; k++) { let d = len * k / (n - 1); for (let i = 0; i + 3 < f.length; i += 2) { const L = Math.hypot(f[i + 2] - f[i], f[i + 3] - f[i + 1]); if (d <= L || i + 5 >= f.length) { const u = L ? Math.min(1, d / L) : 0; R.addFire(f[i] + (f[i + 2] - f[i]) * u + Math.sin(k * 7.3) * 1.5, f[i + 1] + (f[i + 3] - f[i + 1]) * u + Math.cos(k * 5.1) * 1.5, t); break; } d -= L; } } }
  else { const v = P3(D, p.at); if (!v) return; const n = Math.max(1, Math.min(16, p.n | 0 || 1)), r = num(p.r, 0); for (let k = 0; k < n; k++) { const a = k * 2.399, q = n > 1 ? r * Math.sqrt((k + 0.5) / n) : 0; R.addFire(v.x + Math.cos(a) * q, v.z + Math.sin(a) * q, t); } } R.fx.fireT = 0; }, { keep: true });
def('lamps', (D, p, inst, age) => { let z = null; if (p.at !== undefined && D.pt(p.at, _w)) z = { x: _w.x, z: _w.z, r: num(p.r, 60) }; return D.ev.lamps(!!p.on, z, num(p.t, 0), age, inst); }, { keep: true });
def('env', (D, p, inst) => D.ev.setEnv(p, num(p.t, 6), inst), { keep: true });
def('cylinder', (D, p, inst, age) => { const v = P3(D, p.at); if (!v) return; const t = D.ev.cylinder(v, p, age, inst); return timer(inst ? 0 : Math.max(0, t - age)); }, { keep: true });
def('pall', (D, p, inst, age) => { const v = P3(D, p.at); if (v && !p.up && (p.r || p.life)) { /* a cloud of the script's own size and time, on the ground it is put on (crowd: true: it takes followers as the full Pall does) */ const gy = D.raid.world.gY && (!Array.isArray(p.at) || p.at.length < 3) ? D.raid.world.gY(v.x, v.z) : v.y, life = Math.max(1, Math.min(60, num(p.life, 15))) - age; if (life > 0.5 && !inst) D.m.cloud({ x: v.x, y: gy, z: v.z }, { r: p.r, life, crowd: p.crowd }); return; } if (v && p.up) { /* a puff on THAT floor for a few seconds (through the boards): same choking and mask, no powder left */ const life = Math.max(1, Math.min(40, num(p.life, 6))) - age; if (life > 0.5 && !inst) D.raid.x.clouds.push({ x: v.x, y: v.y + 1, z: v.z, r: Math.max(1.5, Math.min(12, num(p.r, 5))), t: life, e: 10, pall: true, up: true, fy: v.y }); return; } if (v && age < 60) D.raid.x.pall(v, inst ? Math.max(2, age) : age); });
def('weed', (D, p, inst, age) => { const v = P3(D, p.at); if (v) D.raid.world.seedWeed(v.x, v.z, num(p.r, 4), num(p.age, 0) + age + (inst ? 60 : 0)); }, { keep: true });
def('smoke', (D, p, inst, age) => { const v = P3(D, p.at); if (v) D.ev.smoke(v.x, v.z, num(p.t, 60), num(p.size, 1), age); }, { keep: true });
def('prop', (D, p, inst, age) => { if (typeof p.id !== 'string') return; const f = D.path(p.path); if (f.length < 4) { warn('prop "' + p.id + '" needs a path of two points or more'); return; } const t = D.ev.mover(p.id, p, f, age); return timer(inst ? 0 : Math.max(0, t - age)); }, { keep: true });
def('shell', (D, p, inst, age) => { const v = P3(D, p.at); if (!v) return; if (p.spread) { const a = Math.sin(D.simT * 91.7 + v.x) * 3.1416, r = p.spread * Math.abs(Math.cos(D.simT * 57.3 + v.z)); v.x += Math.cos(a) * r; v.z += Math.sin(a) * r; } return D.ev.shell(v, p, age, inst); });
def('battle', (D, p) => { D.ev.battle(p, p.on !== false && !p.off); }, { keep: true });
def('explode', (D, p, inst) => { const v = P3(D, p.at, 1); if (!v || inst) return; const R = D.raid; R.fx.explosion(v, num(p.size, 1), p.color || [1, 0.6, 0.2]); R.audio.play('explosion', { pos: v, max: 500, delayByDist: true }); R.gfx.addShake(0.5 * num(p.size, 1) * Math.max(0, 1 - v.distanceTo(R.player.pos) / 80)); });
def('noise', (D, p, inst, age, auth) => { const v = P3(D, p.at); if (v && auth && !inst) D.raid.noise(v, num(p.r, 80), num(p.strength, 1), null); }, { host: true });
def('loot', (D, p, inst, age, auth) => { const v = P3(D, p.at); if (v && auth && Array.isArray(p.items)) { const R = D.raid, gy = R.world.gY ? R.world.gY(v.x, v.z) : 0, y = p.y !== undefined ? +p.y || 0 : Math.abs(v.y) > 0.5 ? v.y : gy; /* (a place on low ground: the bag lies on it) */ R.dropLoot(v.x, v.z, p.kind || 'backpack', p.items, typeof p.label === 'string' ? p.label.slice(0, 40) : undefined, { mark: !!p.mark, y: Math.abs(y) > 0.5 ? y : 0, low: true }); } }, { host: true });
// the mission ends here, from the script: complete and out, with no hatch to walk to (quiet: no hatch sound or sting, for an ending on black). Every device ends its own raid.
def('mission.end', (D, p, inst) => { const R = D.raid; if (inst || R.over) return; if (p.ok === false) { warn('mission.end: only a successful end is scripted (a failed one is the runner dying)'); return; } if (p.complete !== false) R.done = true; R.quietEnd = !!p.quiet; tellFirst(D, p); R.extract(false); });
// a page of the mission's own, given now (pinned to a thing rather than lying in a bag): exactly what taking a `note` does
def('page', (D, p, inst, age, auth) => { if (!auth || inst) return; const R = D.raid, S = R.app.save.data, fl = (S.camp && S.camp.flags) || {}, far = R.coop && D.hands && D.rt - D.handsT < 1.5 ? D.hands : ''; /* (a guest worked the point this came from: it opened on the host's screen, and the reader saw nothing) */ if (typeof p.id === 'string') { /* (id: THAT page, pinned to its place; nothing happens if it is already held) */ if (!pageShow(p.id, false, fl)) { warn('page: no page "' + p.id + '"'); return; } if ((Array.isArray(S.pages) && S.pages.includes(p.id)) || R.notes.includes(p.id)) { if (far) R.coop.send('page', { k: p.id, s: far }); return; } } const k = typeof p.id === 'string' ? p.id : pagePick(R.mission, S.pages, R.notes, fl, S.done); if (!k) { if (p.toast !== false) R.toast('A page, too burnt to read'); return; } R.notes.push(k); if (R.coop) R.coop.send('page', far ? { k, s: far } : { k }); D.out = k; if (!far) { R.hud.showPage(pageShow(k, !!R.coop, fl)); R.audio.sting('sting_discover', 0.7); } D.emit('event', 'page:' + k); }, { host: true });
def('objective', (D, p, inst) => { const R = D.raid; if (p.text) { D.banner(TX(D, p.title || 'NEW OBJECTIVE'), TX(D, p.text), false); if (!inst) R.audio.play('objective_update', { vol: 1 }); } });

// ------------------------------------------------------------------ after the raid
// Beats with `on: { hub: true }` play when the runner is back down the hatch (after the result screen): words, title
// cards, a choice, flags. `ctx` is { ok, complete } for conditions like { hub: true, ok: true }.
export function hubBeats(app, mission, ctx, done) {
  if (ctx.complete && mission && mission.id && campGet(app.save, 'cp:' + mission.id) !== undefined) { campSet(app.save, 'cp:' + mission.id, null); campSet(app.save, 'cpk:' + mission.id, null); } // (done: its checkpoint is spent)
  const script = mission && Array.isArray(mission.script) ? mission.script : [], save = app.save, queue = [];
  const flag = (n) => campGet(save, n), test = (c) => { if (c === undefined || c === null) return true; if (typeof c === 'string') return !!flag(c); if (Array.isArray(c)) return c.every(test); if (c.all) return c.all.every(test); if (c.any) return c.any.some(test); if (c.not !== undefined) return !test(c.not); if (c.flag !== undefined) { const v = flag(c.flag); if ('eq' in c) return v === c.eq; if ('ne' in c) return v !== c.ne; if ('gte' in c) return (+v || 0) >= c.gte; if ('lt' in c) return (+v || 0) < c.lt; return !!v; } if (c.alive !== undefined) { const r = campOf(save).roster[c.alive]; return r ? r.alive : false; } return false; };
  for (const b of script) { if (!b || !b.on || b.on.hub === undefined) continue; if (b.on.ok !== undefined && !!b.on.ok !== !!ctx.ok) continue; if (b.on.complete !== undefined && !!b.on.complete !== !!ctx.complete) continue; if (b.if !== undefined && !test(b.if)) continue; const camp = campOf(save); if (b.id && b.once !== false) { if (camp.seen['hub:' + b.id]) continue; camp.seen['hub:' + b.id] = 1; } const list = typeof b.do === 'string' ? (SCENES[b.do] || {}).do : b.do; if (Array.isArray(list)) queue.push(...list); }
  if (!queue.length) return done(); save.save();
  const next = () => {
    const a = queue.shift(); if (a === undefined) { save.save(); return done(); } if (!a || typeof a !== 'object' || Array.isArray(a)) return next(); if (a.if !== undefined && a.a !== 'if' && !test(a.if)) return next();
    if (a.a === 'if') { queue.unshift(...((test(a.if) ? a.then || a.do : a.else) || [])); return next(); }
    if (a.a === 'card') return app.menus.cards([(a.title ? a.title + (a.sub ? '\n\n' : '') : '') + (a.sub || '')], next);
    if (a.a === 'cards' && Array.isArray(a.list)) return app.menus.cards(a.list.map(String), next);
    if (a.a === 'say' || a.a === 'radio') { const lines = a.a === 'say' ? [[a.who || 'sys', String(a.text || '')]] : a.lines || []; while (queue[0] && queue[0].a === 'say' && (queue[0].if === undefined || test(queue[0].if))) { const q = queue.shift(); lines.push([q.who || 'sys', String(q.text || '')]); } return app.menus.dialog(lines, next); }
    if (a.a === 'flag.set') { let v = a.value === undefined ? true : a.value; if (a.add !== undefined) v = (+flag(a.flag) || 0) + a.add; campSet(save, a.flag, v); return next(); }
    if (a.a === 'roster') { campRoster(save, a.who, a); return next(); }
    if (a.a === 'choice' && Array.isArray(a.options)) { const opts = a.options.filter((o) => o && (o.if === undefined || test(o.if))); if (!opts.length) return next(); const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      const el = app.menus.mount('panel hub', `<div class="dlg"><p class="line">${esc(a.prompt || '')}</p><div class="foot" style="flex-direction:column;gap:8px">${opts.map((o) => `<button class="x">${esc(o.text || o.id)}</button>`).join('')}</div></div>`); app.menus.click(el, '.x', (b, i) => { const o = opts[i]; campChoice(save, a.id, o.id ?? i); app.menus.clear(); if (o.do) queue.unshift(...o.do); next(); }, 'ui_confirm'); return undefined; }
    return next(); // (anything that needs a world is not for the hub: skipped)
  };
  next();
}
extLeaves(def, { P3, num, timer, warn }); propLeaves(def, { P3, num, timer, warn, DEG }); moreLeaves(def, { P3, num, timer, warn }); useLeaves(def, { P3, num, timer, warn });
export function directorDebug(app) {
  const D = () => (app.raid && app.raid.dir) || null;
  return { scenes: SCENES, LEAF, list: () => Object.keys(SCENES).sort(), actions: () => Object.keys(LEAF).sort(), play: (what) => { const d = D(); return d ? !!d.play(what) : false; }, stop: () => { const d = D(); if (d) d.stop(); }, skip: () => { const d = D(); if (d) d.skip(); }, pose: () => { const d = D(); return d ? d.pose() : ''; }, where: () => { const d = D(); return d ? d.where() : ''; }, fly: (on) => { const d = D(); return d ? d.fly(on) : false; }, flags: () => { const d = D(); return d ? { raid: { ...d.flags }, camp: campOf(app.save) } : campOf(app.save); }, budget: () => { const d = D(); return d ? d.m.budget(false) : null; }, peeps: () => { const d = D(); return d ? d.m.ids() : []; }, get dir() { return D(); } };
}

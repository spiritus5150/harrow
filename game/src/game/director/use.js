// SCRIPTED USE POINTS: a thing the runner holds a button at (a tap, a latch wheel, a door to knock on, a mouth to cover),
// with the script's own label and time. A point at a place uses the game's own interact prompt and progress bar (raid.js
// asks the director what is in reach); a point with no place ("COVER — hold FIRE") is offered wherever the runner
// stands, and takes FIRE as well as INTERACT. Each device times its own runner's hold and tells the host; the host
// decides (a point is used once, by whoever finishes first) and its script hears `usestart:<id>`, `use:<id>`,
// `usefail:<id>`, and can ask `{ using: id }` / `{ used: id }`.
import * as THREE from 'three';

const _v = new THREE.Vector3();
const clean = (s, n) => String(s ?? '').replace(/[<>]/g, '').slice(0, n);

export class Use {
  constructor(D) { this.D = D; this.raid = D.raid; this.pts = {}; this.list = []; this.cur = null; this.stash = false; this.sawI = false; }
  // ---- declare / change / remove (every device: the action is replicated and kept for a late joiner)
  add(p, at) {
    const id = String(p.id), D = this.D; if (p.off || p.on === false) { this.rm(id); return null; }
    let U = this.pts[id]; if (!U) { U = this.pts[id] = { id, n: 0, done: false, failed: false, ft: 0, by: new Set(), gt: 0, started: false, who: '' }; this.list.push(U); }
    U.at = at ? { x: at.x, y: p.y !== undefined ? +p.y || 0 : at.y, z: at.z } : null; U.ref = p.follow ? p.at : null; U.r = Math.max(0.6, Math.min(12, +p.r || 2.2)); U.label = clean(p.label || 'USE', 48).toUpperCase(); U.time = Math.max(0.15, Math.min(120, +(p.time ?? p.t) || 1.5));
    U.once = p.once !== false && !p.repeat; U.fire = p.input === 'fire' || p.input === 'any' || (!at && p.input !== 'interact'); U.fail = !!p.fail; U.grace = Math.max(0, +p.grace || 0); U.noise = Math.max(0, Math.min(200, +p.noise || 0)); U.keep = !!p.keepProgress; U.done = false; U.failed = false; U.gt = 0; U.started = false; U.ft = 0;
    if (D.host) D.flags['using:' + id] = false; return U;
  }
  rm(id) { const U = this.pts[id]; if (!U) return; delete this.pts[id]; this.list.splice(this.list.indexOf(U), 1); if (this.cur === U) { this.cur = null; this.raid.hud.progress(null); } if (this.D.host) this.D.flags['using:' + id] = false; }
  used(id) { const U = this.pts[id]; return !!U && U.n > 0; }
  using(id) { const U = this.pts[id]; return !!U && U.by.size > 0; }
  _in(U, p) { if (!U.at) return true; const dx = U.at.x - p.pos.x, dz = U.at.z - p.pos.z; return dx * dx + dz * dz < U.r * U.r && Math.abs(U.at.y - p.pos.y) < 2.4; }
  // ---- raid.js asks what is in reach (through Ext.interact): the nearest live point; a point with no place outranks everything
  interact(best, p) {
    if (p.dead || p.downed || this.D.cs) return best; let hit = null, bd = 1e9;
    for (const U of this.list) { if (U.done || U.failed) continue; if (!U.at) { hit = U; bd = -1; break; } if (p.cine || p.hidden || p.load) continue; const d = Math.hypot(U.at.x - p.pos.x, U.at.z - p.pos.z); if (d < U.r && d < bd && Math.abs(U.at.y - p.pos.y) < 2.4) { bd = d; hit = U; } }
    if (!hit || (best && bd >= 0 && (best.type === 'revive' || best.type === 'selfrev'))) return best;
    return { type: 'dir', key: hit, k: 'up', U: hit, label: hit.label, time: hit.time };
  }
  // the hold ran its length on this device (raid.js for INTERACT, update() below for FIRE)
  finish(U) { if (!U || U.done || U.failed) return; U.ft = 0; const D = this.D, R = this.raid; if (this.cur === U) this.cur = null; R.hud.progress(null); if (D.host) this._done(U, ''); else { if (U.once) U.done = true; /* (so the prompt goes at once; the host confirms) */ R.coop.send('dir', { k: 'us', id: U.id, s: 2 }, R.coop.hostPeer); } }
  // ---- host: what the script hears
  _start(U, who) { const D = this.D; if (U.done || U.failed) return; const first = !U.by.size; U.by.add(who); U.started = true; if (first) { D.flags['using:' + U.id] = true; D.emit('event', 'usestart:' + U.id); } }
  _stop(U, who) { const D = this.D; if (!U.by.delete(who)) return; if (!U.by.size) { D.flags['using:' + U.id] = false; D.emit('event', 'usestop:' + U.id); if (U.fail && !U.done) this._fail(U); } }
  _done(U, who) { const D = this.D; if (U.done || U.failed) return; if (!U.by.has(who)) this._start(U, who); U.n++; U.who = who === '' ? 'host' : 'guest'; D.hands = who; D.handsT = D.rt; /* (whose: `page` opens in front of them) */ U.by.clear(); D.flags['using:' + U.id] = false; D.flags['use_by:' + U.id] = U.who; if (U.fail) D.flags['hold:' + U.id] = 'ok'; if (U.once) U.done = true;
    D.emit('use', U.id); D.emit('use', U.id + ':' + U.who); D.emit('event', 'use:' + U.id); if (D.coop) D._send({ k: 'ud', id: U.id, s: U.once ? 1 : 0, n: U.n }); this.raid.audio.play('ui_confirm', { vol: 0.5 }); }
  _fail(U) { const D = this.D; if (U.done || U.failed) return; U.failed = true; U.by.clear(); D.flags['using:' + U.id] = false; D.flags['hold:' + U.id] = 'fail'; D.emit('event', 'usefail:' + U.id); if (D.coop) D._send({ k: 'ud', id: U.id, s: 2, n: U.n }); }
  // ---- per frame, before the limits and before the runner moves
  update(dt) {
    const D = this.D, R = this.raid, p = R.player, I = R.input; if (!this.list.length) { this.cur = null; return; }
    for (const U of this.list) if (U.ref && U.at && D.pt(U.ref, _v)) { U.at.x = _v.x; U.at.z = _v.z; } // (a point that rides on something that moves: `follow: true`)
    // this device's own hold: INTERACT is timed by raid.js (its prompt, its bar); FIRE, and INTERACT while the body is not the runner's own (a peep), are timed here
    let now = null; const it = R.inter, alive = !p.dead && !p.downed && !R.over && !D.cs;
    if (alive && it && it.type === 'dir' && it.k === 'up' && R.interT > 0 && I.held.interact && !it.U.done && !it.U.failed) now = it.U;
    if (alive && !now) for (const U of this.list) { if (U.done || U.failed || !this._in(U, p)) continue; const f = U.fire && !!I.held.fire, i =!U.at && p.cine && I.held.interact; if (!(f || i)) { if (U.ft > 0 && !U.keep) U.ft = 0; continue; }
      now = U; U.ft += dt; R.hud.progress(U.ft / U.time, U.label); if (f) { I.held.fire = false; I.pressed.fire = false; this.stash = true; } /* (the gun does not go off: the hold is put back for the next frame in late()) */ if (U.ft >= U.time) { this.finish(U); now = null; } break; }
    if (now !== this.cur) { const was = this.cur; this.cur = now; if (was && !was.done && !was.failed) { if (was.ft > 0) { if (!was.keep) was.ft = 0; R.hud.progress(null); } this._tell(was, 0); } if (now) this._tell(now, 1); }
    if (!D.host) return;
    for (const U of this.list) { if (U.done || U.failed) continue; if (D.coop) for (const k of U.by) if (k !== '' && !D.coop.partners.has(k)) this._stop(U, k);
      if (U.fail && U.grace > 0 && !U.started && (U.gt += dt) > U.grace) this._fail(U);
      if (U.noise > 0 && U.by.size && U.at) R.noise(_v.set(U.at.x, U.at.y, U.at.z), U.noise, 0.5 * dt, null); }
  }
  // raid.js: after the runner has moved (the trigger finger that was read above is still down: give it back)
  late() { if (this.stash) { this.stash = false; const I = this.raid.input; if (I.enabled !== false) I.held.fire = true; } }
  _tell(U, s) { const D = this.D, R = this.raid; if (D.host) { if (s) this._start(U, ''); else this._stop(U, ''); } else if (R.coop) R.coop.send('dir', { k: 'us', id: U.id, s }, R.coop.hostPeer); }
  // ---- co-op
  fromGuest(d, from) { if (d.k !== 'us') return false; const U = typeof d.id === 'string' && d.id.length <= 40 ? this.pts[d.id] : null; if (!U || U.done || U.failed) return true; if (d.s === 1) this._start(U, from); else if (d.s === 0) this._stop(U, from); else if (d.s === 2) this._done(U, from); return true; }
  onNet(d) { if (d.k !== 'ud') return false; const U = typeof d.id === 'string' ? this.pts[d.id] : null; if (!U) return true; U.n = Math.max(U.n, d.n | 0); if (d.s === 1) U.done = true; else if (d.s === 2) U.failed = true; else { U.done = false; } U.ft = 0; if (this.cur === U && (U.done || U.failed)) { this.cur = null; this.raid.hud.progress(null); } return true; }
  sendInit(to) { const D = this.D; for (const U of this.list) if (U.done || U.failed || U.n) D._send({ k: 'ud', id: U.id, s: U.done ? 1 : U.failed ? 2 : 0, n: U.n }, to); }
  dispose() { this.list.length = 0; this.pts = {}; this.cur = null; this.stash = false; }
}

export function useLeaves(def, H) {
  const { P3, num } = H;
  // { a: 'usepoint', id, at?, y?, r, label, time, once (true), input: 'interact' | 'fire' | 'any', fail, grace, noise, follow, wait } ; { a: 'usepoint', id, off: true }
  const mk = (preset) => (D, p, inst) => { if (typeof p.id !== 'string' && typeof p.id !== 'number') { H.warn('usepoint needs an id'); return; } const q = preset ? { ...preset, ...p } : p, at = q.at !== undefined ? P3(D, q.at) : null; if (q.at !== undefined && !at && !q.off) { H.warn('usepoint "' + p.id + '": no such place'); return; }
    const U = D.u.add(q, at); if (!U || !q.wait || inst) return; return { max: num(q.max, 600), soft: true, done() { return U.done || U.failed || D.u.pts[U.id] !== U; }, ff() { /* a skip does not use it for the player */ } }; };
  for (const k of ['usepoint', 'usable', 'site']) def(k, mk(null), { keep: true });
  // { a: 'hold', id, label, t, grace, input: 'fire' } = a use point with no place that fails if it is not begun in time or is let go
  def('hold', mk({ fail: true, grace: 1.2, input: 'any' }), { keep: true });
}

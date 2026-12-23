// A crowd: up to 320 people, each with a few numbers of state and no AI, drawn by figures.js as jointed people in three levels of detail
// (one instanced mesh a level, so at most three draw calls for a crowd). Everything an agent does is a closed-form function of time since its last order
// (walk this line at this speed from that moment; burn at that second; rise to that point over those seconds), so:
//   * it costs a few multiplies per agent per frame and allocates nothing;
//   * a skipped cutscene, a guest who joined late and a host and guest ten seconds apart all see the same crowd
//     (same seed, same orders, same clock offsets) without one agent being sent over the wire;
//   * agents are cosmetic: machines do not see them, bullets pass through them, and they only nudge the runner aside.
// How a person LOOKS doing it (the stride, how far down they have got) is eased here from frame to frame and is nobody's business but this
// screen's: it is read from where they are and never fed back, so two devices agree on every place and may differ by a footfall.
import * as THREE from 'three';
import { mulberry32 } from '../world.js';
import { Figures } from './figures.js';

export const CROWD_MAX = 320;
const STAND = 0, MOVE = 1, KNEEL = 2, COWER = 3, BURN = 4, LIFT = 5, GONE = 6, DOWN = 7, FOLLOW = 8; export const CROWD_MODES = { stand: STAND, move: MOVE, kneel: KNEEL, cower: COWER, burn: BURN, lift: LIFT, gone: GONE, down: DOWN };
const TINTS = [[0.62, 0.58, 0.5], [0.5, 0.52, 0.58], [0.66, 0.5, 0.42], [0.44, 0.5, 0.44], [0.72, 0.68, 0.6], [0.4, 0.38, 0.42], [0.58, 0.46, 0.5], [0.52, 0.56, 0.48]];
const _v = new THREE.Vector3(), _col = new THREE.Color();
const toward = (a, b, k) => (a < b ? Math.min(b, a + k) : Math.max(b, a - k));

export class Crowd {
  constructor(D, id, p) {
    const R = D.raid, W = R.world, n = this.n = Math.max(1, Math.min(CROWD_MAX, p.n | 0 || 60)), rng = this.rng = mulberry32(((p.seed | 0) || 1) * 2654435761 + n * 97 + 13);
    this.D = D; this.raid = R; this.id = id; this.t = 0; this.burnt = 0; this.taken = 0; this.gone = 0; this.nFollow = 0; this.lead = null; this.trail = new Float32Array(512); this.th = 0; this.tn = 0; this.leadLow = false; this.orders = []; this.batches = []; this.burnQ = []; this.bq = 0; this.liftAt = null; this.cx = 0; this.cz = 0; this.far = false; this.push = p.push !== false; this.noAvoid = p.avoid === false; this.y0 = p.y || 0; this.gnd = !!R.world.gY || !!p.floor; this.fr = 0; /* (gnd: the ground here is not all at 0, a ditch, a tideline, a deck: each figure asks the world where its feet are, an eighth of the crowd a frame) */
    const F = (k = 1) => new Float32Array(n * k);
    this.px = F(); this.pz = F(); this.py = F(); this.tx = F(); this.tz = F(); this.ox = F(); this.oz = F(); this.t0 = F(); this.sp = F(); this.ya = F(); this.fy = F(); this.sd = F(); this.bt = F().fill(Infinity); this.lt = F().fill(Infinity); this.sc = F();
    this.mode = new Uint8Array(n); this.after = new Uint8Array(n); this.rest = new Uint8Array(n); this.ord = new Int16Array(n).fill(-1); this.lb = new Int16Array(n).fill(-1); this.curX = F(); this.curZ = F();
    this.gp = F(); this.gv = F(); this.kn = F(); this.cw = F(); this.lx = F(); this.lz = F(); // the look of it: stride phase, pace, how far down on the knees, how far curled up, and where they were a frame ago
    // the holder: every person's matrix and coat colour by number. It is on no layer, so it is never drawn itself; the three meshes under it are filled from it as the frame is drawn
    const im = this.im = new THREE.InstancedMesh(undefined, undefined, n); im.layers.disableAll(); im.frustumCulled = false; im.name = 'dir-crowd'; im.count = n; im.updateMatrixWorld = (f) => { if (im.visible) this.fig.pack(); THREE.Object3D.prototype.updateMatrixWorld.call(im, f); };
    // where they stand to begin with
    const o = D.pt(p.at, _v) ? { x: _v.x, z: _v.z } : { x: R.player.pos.x, z: R.player.pos.z }, yaw = (p.yaw || 0) * Math.PI / 180, fs = Math.sin(yaw), fc = Math.cos(yaw), form = p.form || 'blob', gap = p.gap || 1.3;
    const cols = Math.max(1, p.cols | 0 || Math.ceil(Math.sqrt(n * 1.6))), rad = p.r || Math.max(3, Math.sqrt(n) * 0.75);
    const tint = p.tint === 'pale' ? [0.86, 0.8, 0.62] : Array.isArray(p.tint) && p.tint.length >= 3 ? p.tint.slice(0, 3).map((v) => Math.max(0, Math.min(1.5, +v || 0))) : null, scl = Math.max(0.6, Math.min(1.4, +p.scale || 1));
    for (let i = 0; i < n; i++) {
      let x = o.x, z = o.z;
      if (form === 'rows') { const r = Math.floor(i / cols), c = (i % cols) - (cols - 1) / 2; x = o.x + (-fs * r * gap * 1.25) + fc * c * gap + (rng() - 0.5) * 0.25; z = o.z + (-fc * r * gap * 1.25) - fs * c * gap + (rng() - 0.5) * 0.25; }
      else if (form === 'line') { const pts = p.path || [[o.x, o.z], [o.x + fs * n * gap * 0.4, o.z + fc * n * gap * 0.4]], u = (i + rng() * 0.6) / n, k = Math.min(pts.length - 2, Math.floor(u * (pts.length - 1))), f = u * (pts.length - 1) - k, w = p.w || 2.4; const ax = pts[k][0], az = pts[k][1], bx = pts[k + 1][0], bz = pts[k + 1][1], dl = Math.hypot(bx - ax, bz - az) || 1, off = (rng() - 0.5) * w; x = ax + (bx - ax) * f - (bz - az) / dl * off; z = az + (bz - az) * f + (bx - ax) / dl * off; }
      else for (let k = 0; k < 6; k++) { const a = rng() * 6.283, r = Math.sqrt(rng()) * rad; x = o.x + Math.cos(a) * r; z = o.z + Math.sin(a) * r; if (p.any || W.navFree(x, z)) break; }
      this.px[i] = x; this.pz[i] = z; this.py[i] = R.world.gY || p.floor ? R.world.floorAt(x, z, p.y || 0) : p.y || 0; this.ya[i] = this.fy[i] = form === 'blob' ? rng() * 6.283 : yaw + (rng() - 0.5) * 0.3; this.sd[i] = rng() * 6.283; this.sc[i] = (0.92 + rng() * 0.16) * scl; this.curX[i] = x; this.curZ[i] = z;
      const c0 = TINTS[Math.floor(rng() * TINTS.length)], c = tint || c0, k = tint ? 0.9 + rng() * 0.2 : 0.75 + rng() * 0.4; /* (tint: one colour for all of them, so a column reads apart from strangers; the dice are thrown the same either way) */ im.setColorAt(i, _col.setRGB(c[0] * k, c[1] * k, c[2] * k));
    }
    this.rest.fill(p.pose === 'kneel' ? KNEEL : p.pose === 'cower' ? COWER : STAND); this.mode.set(this.rest); this.cx = o.x; this.cz = o.z;
    this.lx.set(this.px); this.lz.set(this.pz); for (let i = 0; i < n; i++) this.gp[i] = this.sd[i]; this.fig = new Figures(this, n, p); R.gfx.scene.add(im); this._write(0); im.instanceColor.needsUpdate = true;
  }
  alive(i) { const m = this.mode[i]; return m !== GONE && m !== BURN && m !== LIFT && m !== DOWN && this.bt[i] === Infinity && this.lt[i] === Infinity; }
  // which agents an order is for: all the living, or { frac } (a fixed share, the same agents every time), { near: point, r }, { first: n }
  _sel(s, fn) { const D = this.D; let near = null, r2 = 0; if (s && s.near !== undefined && D.pt(s.near, _v)) { near = { x: _v.x, z: _v.z }; r2 = (s.r || 8) ** 2; } const frac = s && s.frac !== undefined ? s.frac : 1, first = s && s.first ? s.first | 0 : this.n, skip = s && s.skip ? s.skip | 0 : 0; let k = 0, seen = 0;
    for (let i = 0; i < this.n; i++) { if (!this.alive(i)) continue; if (frac < 1 && ((i * 0.6180339887 + (s.salt || 0) * 0.37) % 1) >= frac) continue; if (near && (this.curX[i] - near.x) ** 2 + (this.curZ[i] - near.z) ** 2 > r2) continue; if (seen++ < skip) continue; if (k++ >= first) break; fn(i, k - 1); } return k; }
  // freeze an agent where it is now, as the start of whatever it is told next
  _pin(i, t) { this.px[i] = this.curX[i]; this.pz[i] = this.curZ[i]; this.t0[i] = t; this.ord[i] = -1; }

  // ---- orders (age: seconds ago it was really given, for a guest who joined late; every one may be given `sel`)
  order(kind, p = {}, age = 0) {
    const D = this.D, W = this.raid.world, t = this.t - age, rng = this.rng, sel = p.sel;
    if (kind === 'stand' || kind === 'kneel' || kind === 'cower') { const m = kind === 'kneel' ? KNEEL : kind === 'cower' ? COWER : STAND; let fx = 0, fz = 0, face = false; if (p.face !== undefined && D.pt(p.face, _v)) { fx = _v.x; fz = _v.z; face = true; } return this._sel(sel, (i) => { this._pin(i, t); this.mode[i] = this.rest[i] = m; if (face) this.fy[i] = Math.atan2(fx - this.px[i], fz - this.pz[i]) + (rng() - 0.5) * 0.25; }); }
    if (kind === 'walk' || kind === 'run') { // along a route: each keeps its own place across the width of the column
      const pts = D.path(p.path || p.to), run = kind === 'run', sp = p.speed || (run ? 5.2 : 1.5), w = p.w ?? 3, then = p.then === 'vanish' ? GONE : p.then === 'cower' ? COWER : p.then === 'kneel' ? KNEEL : STAND; if (!pts.length) return 0;
      const k = this.orders.push({ pts, n: pts.length / 2 }) - 1; return this._sel(sel, (i) => { this._pin(i, t + (p.stagger || 0) * rng()); this.ord[i] = k; this.ox[i] = (rng() - 0.5) * w; this.oz[i] = (rng() - 0.5) * w; this.sp[i] = sp * (0.82 + rng() * 0.36); this.mode[i] = MOVE; this.after[i] = then; }); }
    if (kind === 'flee') { // away from a point, as far as the open ground lets them, then down on the ground
      if (!D.pt(p.from, _v)) return 0; const fx = _v.x, fz = _v.z, dist = p.dist || 45, sp = p.speed || 5.6, then = p.then === 'vanish' ? GONE : p.then === 'stand' ? STAND : COWER;
      return this._sel(sel, (i) => { const x = this.curX[i], z = this.curZ[i]; let a = Math.atan2(x - fx, z - fz) + (rng() - 0.5) * (p.spread ?? 0.9); const want = dist * (0.6 + rng() * 0.6); let d = 0, ex = x, ez = z;
        for (let tries = 0; tries < 3 && d < 6; tries++) { const sx = Math.sin(a), sz = Math.cos(a); d = 0; while (d < want && W.navFree(x + sx * (d + 1.5), z + sz * (d + 1.5))) d += 1.5; ex = x + sx * d; ez = z + sz * d; if (d < 6) a += (rng() < 0.5 ? 1 : -1) * 0.9; }
        this._pin(i, t + rng() * (p.stagger ?? 0.7)); this.tx[i] = ex; this.tz[i] = ez; this.sp[i] = sp * (0.8 + rng() * 0.45); this.mode[i] = MOVE; this.after[i] = then; }); }
    if (kind === 'queue') { // rows facing `yaw`, front row at `at` (the pens)
      if (!D.pt(p.at, _v)) return 0; const ox = _v.x, oz = _v.z, yaw = (p.yaw || 0) * Math.PI / 180, fs = Math.sin(yaw), fc = Math.cos(yaw), cols = Math.max(1, p.cols | 0 || 8), gap = p.gap || 1.2, sp = p.speed || 1.4, m = p.pose === 'kneel' ? KNEEL : STAND;
      return this._sel(sel, (i, k) => { const r = Math.floor(k / cols), c = (k % cols) - (cols - 1) / 2; this._pin(i, t); this.tx[i] = ox - fs * r * gap * 1.2 + fc * c * gap; this.tz[i] = oz - fc * r * gap * 1.2 - fs * c * gap; this.sp[i] = sp * (0.85 + rng() * 0.3); this.fy[i] = yaw; this.after[i] = m; if (p.snap) { this.px[i] = this.curX[i] = this.tx[i]; this.pz[i] = this.curZ[i] = this.tz[i]; this.mode[i] = this.rest[i] = m; this.ya[i] = yaw; } else this.mode[i] = MOVE; }); }
    if (kind === 'burn') { // a ray drawn across them: those nearest `from` go first, the last `dur` seconds later
      let fx = this.cx, fz = this.cz; if (p.from !== undefined && D.pt(p.from, _v)) { fx = _v.x; fz = _v.z; } const list = []; this._sel({ ...(sel || {}), frac: p.frac ?? (sel && sel.frac) ?? 1 }, (i) => list.push(i)); list.sort((a, b) => ((this.curX[a] - fx) ** 2 + (this.curZ[a] - fz) ** 2) - ((this.curX[b] - fx) ** 2 + (this.curZ[b] - fz) ** 2));
      const dur = Math.max(0.01, p.dur || 4), t1 = t + (p.delay || 0); list.forEach((i, k) => { this.bt[i] = t1 + dur * (k + 0.5) / list.length; this.burnQ.push(i); }); this.burnQ.sort((a, b) => this.bt[a] - this.bt[b]); return list.length; }
    if (kind === 'fall') return this._sel(sel, (i) => { this._pin(i, t + rng() * (p.stagger || 0)); this.mode[i] = DOWN; }); // dropped where they stand, and they stay there
    if (kind === 'lift') { // taken up, one after another, to a point or a machine's basket
      const b = this.batches.push({ ref: p.to, dur: p.dur || 2.6, n: 0 }) - 1, list = []; let tx = this.cx, tz = this.cz; if (D.pt(p.to, _v)) { tx = _v.x; tz = _v.z; } this._sel(sel, (i) => list.push(i)); list.sort((a, c) => ((this.curX[a] - tx) ** 2 + (this.curZ[a] - tz) ** 2) - ((this.curX[c] - tx) ** 2 + (this.curZ[c] - tz) ** 2));
      const m = Math.min(list.length, p.n | 0 || 1), every = p.every ?? 1.4; for (let k = 0; k < m; k++) { const i = list[k]; this.lt[i] = t + (p.delay || 0) + k * every; this.lb[i] = b; } this.batches[b].n = m; return m; }
    if (kind === 'follow') { // behind whoever leads, two abreast along the way the leader actually came; they stop and get down when the leader does
      this.lead = p.who ?? 'host'; let k = 0; for (let i = 0; i < this.n; i++) if (this.mode[i] === FOLLOW && this.ox[i] >= k) k = this.ox[i] + 1; /* (slots go on from those still following: a column that knelt and got up re-forms at its leader's heels, not ever further back) */ this.fcap = p.speed > 0 ? +p.speed : 0; const n = this._sel(sel, (i) => { if (this.mode[i] === FOLLOW) return; this._pin(i, t); this.mode[i] = FOLLOW; this.ox[i] = k++; this.oz[i] = (rng() - 0.5) * 0.5; this.sp[i] = 0.85 + rng() * 0.3; }); this.nFollow = k; this.fgap = p.gap || 1.15; return n; }
    if (kind === 'vanish') return this._sel(sel, (i) => { this.mode[i] = GONE; this.gone++; });
    return 0;
  }
  // where the ray should be right now: on whoever burns next (false when nobody is waiting to)
  sweepPoint(out) { while (this.bq < this.burnQ.length && this.mode[this.burnQ[this.bq]] !== STAND && this.mode[this.burnQ[this.bq]] !== MOVE && this.mode[this.burnQ[this.bq]] !== KNEEL && this.mode[this.burnQ[this.bq]] !== COWER && this.mode[this.burnQ[this.bq]] !== FOLLOW) this.bq++; if (this.bq >= this.burnQ.length) return false; const i = this.burnQ[this.bq]; out.set(this.curX[i], 0, this.curZ[i]); return true; }
  count() { const c = { total: this.n, alive: 0, burnt: this.burnt, taken: this.taken, gone: this.gone, stand: 0, move: 0, kneel: 0, cower: 0, down: 0, burning: 0, lifting: 0, follow: 0 }; for (let i = 0; i < this.n; i++) { const m = this.mode[i]; if (m === STAND) c.stand++; else if (m === MOVE) c.move++; else if (m === KNEEL) c.kneel++; else if (m === COWER) c.cower++; else if (m === DOWN) c.down++; else if (m === BURN) c.burning++; else if (m === LIFT) c.lifting++; else if (m === FOLLOW) c.follow++; if (m < BURN || m === FOLLOW) c.alive++; } return c; }
  // the living within r of a point; the living nearest a point (for the host's hazards); the last in the column; and the end of some of them, by number
  near(x, z, r) { let n = 0; const r2 = r * r; for (let i = 0; i < this.n; i++) if (this.alive(i) && (this.curX[i] - x) ** 2 + (this.curZ[i] - z) ** 2 < r2) n++; return n; }
  pick(x, z, r, out) { const r2 = r * r; for (let i = 0; i < this.n; i++) if (this.alive(i) && (this.curX[i] - x) ** 2 + (this.curZ[i] - z) ** 2 < r2) { out = out || []; if (out.length < 40 && !out.includes(i)) out.push(i); } return out; }
  rear(n) { const a = []; for (let i = 0; i < this.n; i++) if (this.alive(i)) a.push(i); a.sort((p, q) => (this.mode[q] === FOLLOW ? this.ox[q] : 0) - (this.mode[p] === FOLLOW ? this.ox[p] : 0) || q - p); return a.slice(0, n); }
  kill(list, how) { for (const i of list) { if (i < 0 || i >= this.n || !this.alive(i)) continue; this.px[i] = this.curX[i]; this.pz[i] = this.curZ[i]; this.ord[i] = -1; if (how === 'burn') { if (this.mode[i] === FOLLOW) this.mode[i] = STAND; this.bt[i] = this.t; } else if (how === 'vanish') { this.mode[i] = GONE; this.gone++; } else { this.t0[i] = this.t; this.mode[i] = DOWN; } } }
  centroid(out) { return out.set(this.cx, 1, this.cz); }

  // ---- per frame: dt is the world's (slow motion slows them), fast: a skip or a catch-up, so no sparks and no sound
  update(dt, fast) {
    this.t += dt; const cam = this.raid.gfx.camera.position; this.far = (this.cx - cam.x) ** 2 + (this.cz - cam.z) ** 2 > 260 * 260; this.im.visible = !this.far;
    if (this.far && !fast) { this.skip = ((this.skip | 0) + 1) % 6; if (this.skip) return; } // out of sight: keep the clock, move them now and then
    // the way the leader came: a mark every metre
    if (this.nFollow && this.D.pt(this.lead, _v)) { const T = this.trail, h = this.th, lx = T[h * 2], lz = T[h * 2 + 1]; if (!this.tn || (lx - _v.x) ** 2 + (lz - _v.z) ** 2 >= 1) { const k = this.tn ? (h + 1) % 256 : 0; T[k * 2] = _v.x; T[k * 2 + 1] = _v.z; this.th = k; if (this.tn < 256) this.tn++; this.stillT = 0; } else this.stillT = (this.stillT || 0) + dt; const H = this.D.human(this.lead), A = !H && this.D.actors[this.lead], N = A && A.npc; this.leadLow = (!!(H && H.crouch) || !!(N && !N.dead && (N.pose === 'crouch' || N.pose === 'kneel' || N.pose === 'cower'))) /* (an NPC leader who gets down takes them down too) */ && this.stillT > 0.4; }
    this._write(dt, fast);
  }
  _write(dt, fast) {
    const t = this.t, n = this.n, M = this.im.instanceMatrix.array, R = this.raid, fx = R.fx, pl = R.player, ppos = pl.pos, canPush = this.push && !pl.cine && !pl.dead && !this.far, tk = Math.min(1, dt * 7); let sx = 0, sz = 0, live = 0, pushes = 0; this.liftAt = null;
    const snap = fast || dt <= 0, PO = this.fig.pose, H = this.fig.h; const gnd = this.gnd && !fast, fr = this.fr = (this.fr + 1) & 7, W = R.world, BX = this.D.p.boxList(), nb = this.noAvoid ? 0 : Math.min(BX.length, 48);
    for (let i = 0; i < n; i++) {
      let m = this.mode[i]; const o = i * 16;
      if (gnd && ((i + fr) & 7) === 0 && m !== LIFT) this.py[i] = W.floorAt(this.seen ? this.curX[i] : this.px[i], this.seen ? this.curZ[i] : this.pz[i], this.y0);
      if (m === GONE) { M[o] = M[o + 5] = M[o + 10] = 0; continue; }
      let x = this.px[i], z = this.pz[i], y = this.py[i], sy = 1, sxz = 1, yawT = this.fy[i], kneel = 0, curl = 0, fall = 0, lift = 0, hot = 0; const sd = this.sd[i];
      // moving: along the shared route, or straight to its own spot
      if (m === MOVE) {
        let d = Math.max(0, (t - this.t0[i]) * this.sp[i]), ax = x, az = z, arrived = true; const k = this.ord[i];
        if (k >= 0) { const P = this.orders[k].pts, np = this.orders[k].n; for (let s = 0; s < np; s++) { const bx = P[s * 2] + this.ox[i], bz = P[s * 2 + 1] + this.oz[i], L = Math.hypot(bx - ax, bz - az); if (d < L) { const f = d / (L || 1); x = ax + (bx - ax) * f; z = az + (bz - az) * f; yawT = Math.atan2(bx - ax, bz - az); arrived = false; break; } d -= L; ax = bx; az = bz; } }
        else { const bx = this.tx[i], bz = this.tz[i], L = Math.hypot(bx - ax, bz - az); if (d < L) { const f = d / (L || 1); x = ax + (bx - ax) * f; z = az + (bz - az) * f; yawT = Math.atan2(bx - ax, bz - az); arrived = false; } else { ax = bx; az = bz; } }
        if (arrived) { x = this.px[i] = ax; z = this.pz[i] = az; this.ord[i] = -1; m = this.mode[i] = this.after[i]; if (m === GONE) { this.gone++; M[o] = M[o + 5] = M[o + 10] = 0; continue; } this.rest[i] = m; yawT = this.fy[i]; if (this.after[i] !== STAND && this.after[i] !== KNEEL) this.fy[i] = this.ya[i]; }
      }
      if (m === FOLLOW) { // its place is so many marks back along the leader's trail; walk to it, no faster than a run
        const slot = this.ox[i], back = Math.min(this.tn - 1, 2 + Math.floor(slot / 2) * this.fgap | 0), k = (this.th - back + 512) % 256, T = this.trail, k2 = (k + 1) % 256; let gx = T[k * 2], gz = T[k * 2 + 1]; if (this.tn < 2) { gx = x; gz = z; } else { const dx2 = T[k2 * 2] - gx, dz2 = T[k2 * 2 + 1] - gz, l2 = Math.hypot(dx2, dz2) || 1, side = ((slot & 1) ? 0.55 : -0.55) + this.oz[i]; if (back > 0 && l2 < 3) { gx += -dz2 / l2 * side; gz += dx2 / l2 * side; } }
        const dx = gx - x, dz = gz - z, d = Math.hypot(dx, dz); if (d > 0.25) { const sp = Math.min(this.fcap || 5.8, Math.max(1.1, d * 1.6)) * this.sp[i], s = Math.min(d, sp * dt); x += dx / d * s; z += dz / d * s; yawT = Math.atan2(dx, dz); } else { yawT = this.ya[i]; if (this.leadLow) kneel = 1; }
        this.px[i] = x; this.pz[i] = z; }
      // set props in the way (director/props.js boxList): whoever is walking is eased sideways round the box and back, as a function of where they are, so a skip, a late joiner and the host all see the same detour
      if (nb && (m === MOVE || m === FOLLOW)) { const sy = Math.sin(yawT), cy = Math.cos(yawT); for (let b = 0; b < nb; b++) { const B = BX[b], dx = x - B.x, dz = z - B.z; if (dx * dx + dz * dz > B.r2) continue; let lx = dx * B.c - dz * B.s, lz = dx * B.s + dz * B.c; const tx = sy * B.c - cy * B.s, tz = sy * B.s + cy * B.c, mx = B.hx + 0.4, mz = B.hz + 0.4;
        if (Math.abs(tz) >= Math.abs(tx)) { if (Math.abs(lx) >= mx || Math.abs(lz) >= mz + 1.6) continue; const u = Math.min(1, (mz + 1.6 - Math.abs(lz)) / 1.6), k = u * u * (3 - 2 * u); lx += (lx >= 0 ? 1 : -1) * (mx - Math.abs(lx)) * k; }
        else { if (Math.abs(lz) >= mz || Math.abs(lx) >= mx + 1.6) continue; const u = Math.min(1, (mx + 1.6 - Math.abs(lx)) / 1.6), k = u * u * (3 - 2 * u); lz += (lz >= 0 ? 1 : -1) * (mz - Math.abs(lz)) * k; }
        x = B.x + lx * B.c + lz * B.s; z = B.z - lx * B.s + lz * B.c; } if (m === FOLLOW) { this.px[i] = x; this.pz[i] = z; } }
      this.curX[i] = x; this.curZ[i] = z; this.seen = true;
      // taken up: it rises to the basket (or the point) and is gone
      if (this.lt[i] <= t) {
        const B = this.batches[this.lb[i]], u = Math.min(1, (t - this.lt[i]) / B.dur); if (m !== LIFT) { this.mode[i] = m = LIFT; if (!fast && !this.far && u < 0.5) R.audio.play('hurt_thud', { pos: _v.set(x, 1, z), max: 50, vol: 0.5 }); }
        if (u >= 1) { this.mode[i] = GONE; this.taken++; this.gone++; this.lt[i] = Infinity; if (B.on) B.on(); M[o] = M[o + 5] = M[o + 10] = 0; continue; }
        let tx = x, ty = 14, tz = z; if (this.D.pt(B.ref, _v)) { tx = _v.x; ty = _v.y; tz = _v.z; } const e = u * u * (3 - 2 * u), e2 = e * e; x += (tx - x) * e2; z += (tz - z) * e2; y += (ty - y) * e; lift = Math.min(1, u * 5); sy = sxz = 1 - 0.25 * e2; yawT = this.ya[i] + dt * 2.5; this.ya[i] = yawT; if (!this.liftAt) this.liftAt = this._la || (this._la = new THREE.Vector3()); this.liftAt.set(x, y + 0.9, z);
      } else if (this.bt[i] <= t) {
        // burnt: a start, a fall, and then what is left of them is a mark on the ground
        const u = t - this.bt[i]; if (m !== BURN) { this.mode[i] = m = BURN; this.px[i] = x; this.pz[i] = z; this.ord[i] = -1; /* (the charring is in the shader, by the seconds since) */
          if (!this.far && i % 3 === 0) fx.scorch(_v.set(x, 0, z), 1.3 + (sd % 0.6)); // (the marks stay even when the burning was skipped; one in three, the decal pool is small)
          if (!fast && !this.far && u < 1) { /* (u past a second: this happened while nobody was watching, a skip or a late join: no sparks for it) */ for (let k = 0; k < 5; k++) fx.glow.spawn(x, 0.9 + Math.random() * 0.6, z, (Math.random() - 0.5) * 3, 1.5 + Math.random() * 3, (Math.random() - 0.5) * 3, 0.35, 0.35 + Math.random() * 0.3, 1, 0.55, 0.18, 0.9, -0.5, 4, 0.6); fx.smoke.spawn(x, 1, z, 0, 1.6, 0, 0.9, 2.6, 0.08, 0.07, 0.07, 0.5, 1.4, -0.1, 0.3); if (i % 6 === 0) R.world.addAsh(x, z, 2.2); } }
        if (u > 2.8) { this.mode[i] = GONE; this.burnt++; this.gone++; this.bt[i] = Infinity; M[o] = M[o + 5] = M[o + 10] = 0; continue; }
        const f = Math.min(1, Math.max(0, (u - 0.25) / 0.55)), g = Math.min(1, Math.max(0, (u - 0.9) / 1.9)); hot = u + 1e-3; fall = f; sy = 1 - 0.5 * g; sxz = 1 - 0.55 * g; y = this.py[i]; yawT = this.ya[i];
      } else if (m === KNEEL) kneel = 1;
      else if (m === COWER) { curl = 1; yawT = this.ya[i] + Math.sin(t * 9 + sd) * 0.012; }
      else if (m === DOWN) { fall = Math.min(1, Math.max(0, (t - this.t0[i]) / 0.85)); yawT = this.ya[i]; }
      else if (m === STAND) yawT += Math.sin(t * 0.55 + sd) * 0.07;
      if (m < BURN || m === FOLLOW) { sx += x; sz += z; live++; if (canPush && pushes < 3) { const dx = ppos.x - x, dz = ppos.z - z, d2 = dx * dx + dz * dz; if (d2 < 0.3 && d2 > 1e-4 && Math.abs(ppos.y - y) < 1.5) { const d = Math.sqrt(d2), k = (0.55 - d) / d * 0.5; ppos.x += dx * k; ppos.z += dz * k; pushes++; } } }
      // turn toward where it is going, then write the matrix by hand: T * Ry(yaw) * S
      let dy = yawT - this.ya[i]; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const yaw = this.ya[i] += dy * (m === MOVE || m === FOLLOW ? tk : tk * 0.5), cy = Math.cos(yaw), syw = Math.sin(yaw), s = this.sc[i] * H[i], s0 = s * sxz, s1 = s * sy;
      M[o] = cy * s0; M[o + 1] = 0; M[o + 2] = -syw * s0; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = s1; M[o + 6] = 0; M[o + 7] = 0; M[o + 8] = syw * s0; M[o + 9] = 0; M[o + 10] = cy * s0; M[o + 11] = 0; M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1;
      // the stride goes on by the ground really covered (so a foot stays where it is put, round a corner or a prop as well), and getting down or up takes each of them their own while
      const mx = x - this.lx[i], mz = z - this.lz[i]; this.lx[i] = x; this.lz[i] = z;
      if (snap) { this.kn[i] = kneel; this.cw[i] = curl; if (m !== MOVE && m !== FOLLOW) this.gv[i] = 0; else if (m === MOVE) this.gv[i] = this.sp[i] / s; }
      else { const d = lift ? 0 : Math.sqrt(mx * mx + mz * mz) / s, v = d / dt; if (v < 14) { const w = v < 0.5 ? 0.5 : v; this.gp[i] = (this.gp[i] + d / (0.6 + 0.5 * (w > 5.4 ? 5.4 : w)) * 6.2832) % 6.2832; this.gv[i] += (v - this.gv[i]) * Math.min(1, dt * 7); } const kk = dt * (1.7 + (sd * 7.3) % 1.6); this.kn[i] = toward(this.kn[i], kneel, kk); this.cw[i] = toward(this.cw[i], curl, kk); }
      const k8 = i * 8, ek = this.kn[i], ec = this.cw[i]; PO[k8] = this.gp[i]; PO[k8 + 1] = this.gv[i]; PO[k8 + 2] = ek * ek * (3 - 2 * ek); PO[k8 + 3] = ec * ec * (3 - 2 * ec); PO[k8 + 4] = fall; PO[k8 + 5] = lift; PO[k8 + 6] = hot; PO[k8 + 7] = sd;
    }
    if (live) { this.cx = sx / live; this.cz = sz / live; }
  }
  dispose() { this.raid.gfx.scene.remove(this.im); this.fig.dispose(); this.im.dispose(); this.orders = []; this.batches = []; }
}

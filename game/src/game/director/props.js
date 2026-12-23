// SET PROPS AND STINGS under the director: the big built things of game/setprops.js (the ironclad, the guns, the cylinder,
// the pier, the bell...) placed, moved and worked from a script, and the set-piece sounds of core/stings.js as actions.
// A prop is added to the scene, updated every frame, given its colliders (a collider marked .off is kept but dead), its
// walkable deck or ramp (as a world.storeys deck, while it stands still), and its emitters and lights are fed to the
// raid's own particle pools and (at most two of) its pooled lights. What a prop reports (a bell struck, a plate ticking,
// a flare bursting, a pump squealing, a gun fired) is given its sound here. Everything is torn down with the raid.
import * as THREE from 'three';
import * as SP from '../setprops.js';
import { stings as bindStings } from '../../core/stings.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3();
const NOT = ['dispose', 'update', 'take', 'mesh', 'mine', 'worldOf', 'constructor'];
const KINDS = Object.keys(SP.PROP_INFO).filter((k) => typeof SP[k] === 'function');
const SHIP_DECK = 2.9, SHIP_HOUSE = [[0, 5, 3.2, 15, 5], [0, 27, 1.6, 1.8, 3]]; // the ironclad's weather deck above her waterline, and what stands on it: [x, z, half-width, half-length, height]
const LIGHTS = 2, REACH = 150; // pooled lights the props may hold between them; how far from the camera a prop's smoke is still drawn
export const PROP_KINDS = KINDS;

export class Props {
  constructor(D) { this.D = D; this.raid = D.raid; this.list = []; this.by = {}; this.st = null; this.t = 0; this.lt = 0; this.held = []; this.tok = { prop: true }; this.used = false; this.acc = 0; this.boxes = []; this.dirty = false; }
  get stings() { this.used = true; return this.st || (this.st = bindStings(this.raid.audio)); }
  // ---- make one. p: { id, kind, args | opts, at, yaw, y, scale, collide, walk }
  spawn(p, at, yaw, age) {
    const R = this.raid, id = String(p.id); if (!KINDS.includes(p.kind)) return null; this.remove(id);
    const args = p.args !== undefined ? (Array.isArray(p.args) ? p.args : [p.args]) : p.opts !== undefined ? [p.opts] : []; let o; try { o = SP[p.kind](...args); } catch (e) { console.warn('[director] prop ' + p.kind + ': ' + e.message); return null; } if (!o || !o.group) return null;
    const sc = Math.max(0.1, Math.min(10, +p.scale || 1)), E = { id, kind: p.kind, o, x: at.x, y: at.y + (+p.y || 0), z: at.z, yaw, sc, cols: [], src: [], deck: null, mv: null, attached: false, lightK: 0 };
    o.group.position.set(E.x, E.y, E.z); o.group.rotation.y = yaw; o.group.scale.setScalar(sc); o.group.name = 'dir-prop'; R.gfx.scene.add(o.group); o.group.updateMatrixWorld(true);
    E.wantCol = p.collide !== false; E.wantWalk = p.walk !== false; E.nav = []; E.boxes = []; this.by[id] = E; this.list.push(E); this._settle(E);
    this._wire(E); if (p.moored && o.gangway) this.moor(id, true); if (age > 0) o.update(Math.min(age, 30), this.t); return E;
  }
  // put a standing prop's colliders, deck and footprint into the world where it stands now (at spawn, and again when it comes to rest after a move)
  _settle(E) { const W = this.raid.world, o = E.o, sc = E.sc, yaw = E.yaw; this._unsettle(E); if (E.level) return;
    if (E.wantCol) { const c = Math.cos(yaw), s = Math.sin(yaw), src = E.moor || o.colliders; for (const q of src) { if (!q || !q.c || !q.h) continue; const lx = q.c[0] * sc, lz = q.c[2] * sc, col = W.addCol(E.x + lx * c + lz * s, E.z - lx * s + lz * c, q.h[0] * sc, q.h[2] * sc, yaw + (q.yaw || 0), E.y + (q.c[1] - q.h[1]) * sc, E.y + (q.c[1] + q.h[1]) * sc); col.dead = !!q.off; E.cols.push(col); E.src.push(q); } }
    if (E.wantWalk && sc === 1) { if (E.moor) this._moorDeck(E); else if (o.walk) this._deck(E, o.walk); }
    this._stamp(E); this.dirty = true; }
  _unsettle(E) { if (E.cols.length) { this.raid.world.removeCols(E.cols); E.cols = []; E.src = []; } this._undeck(E); this._unstamp(E); this.dirty = true; }
  // the walk grid: a standing prop's footprint is shut to path-finding (NPCs, the runner's scripted walks, where a crowd may be put or flee to), and opened again when it goes.
  // Only the cells this prop itself shut are remembered, so taking it away never opens a wall that was there before it.
  _stamp(E) { const W = this.raid.world, g = W.nav; if (!g || !E.cols.length) return; const N = W.N, off = W.navOff, R = 0.38;
    for (const c of E.cols) { if (c.dead || c.y1 < 0.5 || c.y0 > 1.5) continue; const ex = Math.abs(c.hx * c.c) + Math.abs(c.hz * c.s) + R, ez = Math.abs(c.hx * c.s) + Math.abs(c.hz * c.c) + R;
      for (let i = Math.floor(c.x - ex + off); i <= Math.floor(c.x + ex + off); i++) for (let j = Math.floor(c.z - ez + off); j <= Math.floor(c.z + ez + off); j++) { if (i < 0 || j < 0 || i >= N || j >= N) continue; const k = i + j * N; if (g[k]) continue; const px = i + 0.5 - off - c.x, pz = j + 0.5 - off - c.z, lx = px * c.c - pz * c.s, lz = px * c.s + pz * c.c; if (Math.abs(lx) < c.hx + R && Math.abs(lz) < c.hz + R) { g[k] = 1; E.nav.push(k); } } } }
  _unstamp(E) { if (!E.nav || !E.nav.length) return; const g = this.raid.world.nav; if (g) for (const k of E.nav) g[k] = 0; E.nav.length = 0; for (const F of this.list) if (F !== E && F.cols.length) this._stamp(F); }
  // every live ground-level box of every standing prop, for the crowds to walk round (crowd.js): rebuilt only when something changed
  boxList() { if (!this.dirty) return this.boxes; this.dirty = false; const B = this.boxes; B.length = 0; for (const E of this.list) for (const c of E.cols) { if (c.dead || c.y1 < 0.4 || c.y0 > 1.5) continue; B.push({ x: c.x, z: c.z, hx: c.hx, hz: c.hz, c: c.c, s: c.s, r2: (Math.hypot(c.hx, c.hz) + 2.4) ** 2 }); } return B; }
  // ---- a ship alongside: her decks can be walked while she is moored (ironclad: the brow goes out to port, +X; lay her port side to the quay)
  moor(id, on) { const E = this.by[id], o = E && E.o; if (!E || !o.gangway || E.level || E.mv) return false; if (!on) { if (!E.moor) return true; E.moor = null; this._settle(E); return true; }
    const d = SHIP_DECK, B = (x, y, z, hx, hy, hz) => ({ c: [x, y, z], h: [hx, hy, hz], yaw: 0 }), m = [], lo = (d - 0.5 - 3) / 2, lh = (d - 0.5 + 3) / 2, ry = d + 0.45, rh = 0.95, gz = o.gangway.z;
    for (const q of o.colliders) m.push(B(q.c[0], lo, q.c[2], q.h[0], lh, q.h[2])); // the hull below the deck: still in the way from the quay and the water
    m.push(B(-4.45, ry, 0, 0.12, rh, 24), B(4.45, ry, (gz + 1.1 + 24) / 2, 0.12, rh, (24 - gz - 1.1) / 2), B(4.45, ry, (gz - 1.1 - 24) / 2, 0.12, rh, (gz - 1.1 + 24) / 2)); // rails, with the gap where the brow comes aboard
    for (const sx of [1, -1]) m.push(B(sx * 2.45, ry, 30, 0.12, rh, 6), B(sx * 3.45, ry, -30, 0.12, rh, 6), B(sx * 3.45, ry, 24, 1, rh, 0.12), B(sx * 3.95, ry, -24, 0.5, rh, 0.12)); m.push(B(0, ry, 36, 2.45, rh, 0.12), B(0, ry, -36, 3.45, rh, 0.12));
    for (const h of SHIP_HOUSE) m.push(B(h[0], d + h[4] / 2, h[1], h[2], h[4] / 2, h[3])); // the deckhouses, funnels and the gun
    E.moor = m; this._settle(E); return true; }
  _moorDeck(E) { const W = this.raid.world, o = E.o, d = SHIP_DECK, c = Math.cos(E.yaw), s = Math.sin(E.yaw), g = o.gangway;
    E.deck = { deck: true, razed: false, x: E.x, z: E.z, y: E.y, c, s, sc: 1, hx: 4.6, hz: 36.5, r: 38, floors: [{ r: [-4.6, 4.6, -36.5, 36.5], y: d }] }; W.storeys.push(E.deck);
    // the brow: a ramp from the ship's side out to the quay, a deck of its own turned a quarter (ramps here run along their own Z)
    const x0 = 4.3, x1 = g.x + 1.2, mx = (x0 + x1) / 2, bx = E.x + mx * c + g.z * s, bz = E.z - mx * s + g.z * c, ex = E.x + x1 * c + g.z * s, ez = E.z - x1 * s + g.z * c, yq = W.floorAt(ex + (ex - E.x) * 0.03, ez + (ez - E.z) * 0.03, E.y + d + 0.5) - E.y, hl = (x1 - x0) / 2, by = E.yaw + Math.PI / 2;
    E.brow = { deck: true, razed: false, x: bx, z: bz, y: E.y, c: Math.cos(by), s: Math.sin(by), sc: 1, hx: 0.9, hz: hl, r: hl + 1.5, floors: [{ r: [-0.9, 0.9, -hl, hl], ya: d, yb: Math.max(-1, Math.min(d, yq)) }] }; W.storeys.push(E.brow); }
  // ---- the props a level stood itself (world.camp.props, LEVELS_API.md): the level places, collides, ticks and disposes them; here they get a name scripts can call, their smoke and sparks, their sounds, and gates that open
  adoptAll() { const C = this.raid.world.camp, P = C && C.props; if (!P) return 0; let n = 0; for (const id of Object.keys(P)) { const o = P[id]; if (!o || !o.group || this.by[id]) continue; if (!o.emitters) o.emitters = []; if (!o.lights) o.lights = []; if (!o.colliders) o.colliders = []; const at = o.at || o.group.position;
      const E = { id, kind: o.gun && o.hull ? 'ironclad' : o.kick && o.radius ? 'bellmanBell' : '', o, level: true, x: at.x, y: at.y, z: at.z, yaw: at.yaw ?? o.group.rotation.y, sc: o.group.scale.x || 1, cols: [], src: [], nav: [], deck: null, mv: null, attached: false, lightK: 0 }; this._wire(E); this.by[id] = E; this.list.push(E); n++; } return n; }
  // a prop that hangs on something else (the Bellman's bell, a bell in a hand): updated and wired, never placed
  attach(kind, o) { const E = { id: '', kind, o, cols: [], src: [], deck: null, mv: null, attached: true, x: 0, y: 0, z: 0, yaw: 0, sc: 1, lightK: 0 }; this._wire(E); this.list.push(E); return E; }
  detach(o) { const i = this.list.findIndex((E) => E.o === o); if (i >= 0) { this.list.splice(i, 1); o.dispose(); } }
  // the deck or ramp it can be walked on: one slab or one slope in the prop's own space, filed with the level's decks
  _deck(E, w) { const W = this.raid.world, flat = typeof w.y === 'number', f = flat ? { r: [w.x0, w.x1, w.z0, w.z1], y: w.y } : typeof w.y0 === 'number' && typeof w.y1 === 'number' ? { r: [w.x0, w.x1, w.z0, w.z1], ya: w.y0, yb: w.y1 } : null; if (!f || !(w.x1 > w.x0) || !(w.z1 > w.z0)) return;
    const hx = Math.max(Math.abs(w.x0), Math.abs(w.x1)), hz = Math.max(Math.abs(w.z0), Math.abs(w.z1)); E.deck = { deck: true, razed: false, x: E.x, z: E.z, y: E.y, c: Math.cos(E.yaw), s: Math.sin(E.yaw), sc: 1, hx, hz, r: Math.hypot(hx, hz) + 1, floors: [f] }; W.storeys.push(E.deck); }
  _undeck(E) { const S = this.raid.world.storeys; for (const k of ['deck', 'brow']) { if (!E[k]) continue; const i = S.indexOf(E[k]); if (i >= 0) S.splice(i, 1); E[k] = null; } }
  _wire(E) { const o = E.o, R = this.raid, P = this; /* (these exist as null on the props that report them) */
    if ('onStrike' in o) o.onStrike = (pos, loud) => { if (R.disposed) return; const v = Math.max(0.15, Math.min(1, +loud || 0.6)), at = { x: pos.x, y: pos.y, z: pos.z }; if (E.kind === 'carried') P.stings.handbell(at, 1, v); else P.stings.bellToll(at, { cracked: E.kind === 'bellmanBell', vol: E.kind === 'bellmanBell' ? v * 0.55 : v }); };
    if ('onTick' in o) o.onTick = (pos, heat) => { if (!R.disposed) R.audio.thud(pos, { max: 70, vol: 0.18 + 0.3 * (+heat || 0), rate: 2.6 }); };
    if ('onBurst' in o) o.onBurst = (f) => { if (!R.disposed && f && f.pos) R.audio.play('explosion', { pos: f.pos, max: 900, vol: 0.35, delayByDist: true }); };
    if ('onSqueal' in o) o.onSqueal = (pos) => { if (!R.disposed) P.stings.pumpSqueal({ x: pos.x, y: pos.y, z: pos.z }, 1); }; }
  remove(id) { const E = this.by[id]; if (!E) return false; if (E.level) return false; /* (the level's own: not ours to take away) */ this._unsettle(E); delete this.by[id]; this.list.splice(this.list.indexOf(E), 1); E.o.dispose(); return true; }
  // ---- work it: a method of the prop by name (aim, fire, setOpen, launch, strike, turn...). `at`: a world point given first
  call(id, method, args, at) {
    const E = this.by[id]; let o = E && E.o; if (o && typeof method === 'string' && method.indexOf('.') > 0) { const k = method.split('.'); if (k.length === 2 && /^[a-z][A-Za-z0-9]{1,24}$/.test(k[0]) && !NOT.includes(k[0]) && Object.hasOwn(o, k[0]) && o[k[0]] && typeof o[k[0]] === 'object') { o = o[k[0]]; method = k[1]; } else return undefined; } // ('pipe.setFill': a part of the prop with methods of its own, one level down)
    if (!o || typeof method !== 'string' || !/^[a-z][A-Za-z0-9]{1,24}$/.test(method) || NOT.includes(method) || typeof o[method] !== 'function') return undefined;
    const a = Array.isArray(args) ? args.slice(0, 6) : args !== undefined ? [args] : []; if (at) a.unshift(at); let r; try { r = o[method](...a); } catch (e) { console.warn('[director] prop.call ' + method + ': ' + e.message); return undefined; }
    if (method === 'fire' && o.shot && o.shot.pos && !this.quiet) { const s = o.shot, fx = this.raid.fx, at2 = { x: s.pos.x, y: s.pos.y, z: s.pos.z }; if (E.kind === 'ironclad') this.stings.fourInch(at2, 1); else this.stings.artillery(at2, 1); /* (smoke, no flash) */ for (let i = 0; i < 10; i++) fx.smoke.spawn(s.pos.x, s.pos.y, s.pos.z, s.dir.x * (4 + i) + (Math.random() - 0.5) * 2, s.dir.y * 4 + Math.random() * 1.5, s.dir.z * (4 + i) + (Math.random() - 0.5) * 2, 1.2, 2.6, 0.8, 0.78, 0.72, 0.5, 2.4, -0.1, 1.2); this.raid.gfx.addShake(0.35 * Math.max(0, 1 - s.pos.distanceTo(this.raid.player.pos) / 120)); }
    return r;
  }
  // ---- move it along a route (bow first). A moving prop has no colliders and no deck: nothing can stand on it or be stopped by it.
  move(id, pts, speed, p, age) {
    const E = this.by[id]; if (!E || pts.length < 2 || E.level) return 0; E.moor = null; /* (cast off) */ this._unsettle(E); const seg = []; let len = 0, px = E.x, pz = E.z; const all = [px, pz, ...pts];
    for (let i = 0; i + 3 < all.length; i += 2) { const L = Math.hypot(all[i + 2] - all[i], all[i + 3] - all[i + 1]); seg.push(L); len += L; } const sp = Math.max(0.1, speed || 4);
    const M = E.mv = { pts: all, seg, len, d: Math.min(len, sp * (age || 0)), sp, turn: p.turn === false ? 0 : (+p.turn || 0.6), loop: false }; this._mv(E, 0); return (len - M.d) / sp; /* (already there, on a guest who joins later: _mv has let go of E.mv) */
  }
  _mv(E, dt) { const M = E.mv, g = E.o.group; M.d = Math.min(M.len, M.d + M.sp * dt); let d = M.d, i = 0; while (i < M.seg.length - 1 && d > M.seg[i]) { d -= M.seg[i]; i++; } const L = M.seg[i] || 1, u = Math.min(1, d / L), ax = M.pts[i * 2], az = M.pts[i * 2 + 1], bx = M.pts[i * 2 + 2], bz = M.pts[i * 2 + 3];
    E.x = ax + (bx - ax) * u; E.z = az + (bz - az) * u; g.position.x = E.x; g.position.z = E.z; if (M.turn > 0 && L > 0.01) { const want = Math.atan2(bx - ax, bz - az); let dy = want - E.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const st = dt > 0 ? Math.min(Math.abs(dy), M.turn * dt) : Math.abs(dy); E.yaw += Math.sign(dy) * st; g.rotation.y = E.yaw; } if (M.d >= M.len) { E.mv = null; g.updateMatrixWorld(true); this._settle(E); } }
  // a prop under way is not in the world's collider hash (that is built for things that stand): instead whoever it runs into is moved out of its boxes, gently, every frame. Nobody is crushed.
  _shove(E, h, r) { const o = E.o, sc = E.sc, c = Math.cos(E.yaw), s = Math.sin(E.yaw), dx = h.pos.x - E.x, dz = h.pos.z - E.z; if (dx * dx + dz * dz > 2500 * sc * sc) return; let lx = dx * c - dz * s, lz = dx * s + dz * c, hit = false;
    for (const q of o.colliders) { if (!q || !q.c || !q.h || q.off) continue; const y0 = E.y + (q.c[1] - q.h[1]) * sc, y1 = E.y + (q.c[1] + q.h[1]) * sc; if (h.pos.y + 1.7 < y0 || h.pos.y > y1 - 0.3) continue; const qc = Math.cos(q.yaw || 0), qs = Math.sin(q.yaw || 0), ox = lx - q.c[0] * sc, oz = lz - q.c[2] * sc; let qx = ox * qc - oz * qs, qz = ox * qs + oz * qc; const mx = q.h[0] * sc + r, mz = q.h[2] * sc + r; if (Math.abs(qx) >= mx || Math.abs(qz) >= mz) continue; const px = mx - Math.abs(qx), pz = mz - Math.abs(qz); if (px < pz) qx += (qx >= 0 ? px : -px); else qz += (qz >= 0 ? pz : -pz); lx = q.c[0] * sc + qx * qc + qz * qs; lz = q.c[2] * sc - qx * qs + qz * qc; hit = true; }
    if (hit) { h.pos.x = E.x + lx * c + lz * s; h.pos.z = E.z - lx * s + lz * c; } return hit; }
  arrive(id) { const E = this.by[id]; if (E && E.mv) { E.mv.turn = E.mv.turn || 0; E.mv.d = E.mv.len; this._mv(E, 0); } }
  // a place on a prop: its own origin, or one of its crew/queue slots, in the world
  where(id, out) { const E = this.by[id]; if (!E) return false; out.set(E.x, E.y, E.z); return true; }
  slot(id, i, out) { const E = this.by[id]; if (!E) return false; const L = E.o.crewSlots || E.o.queueSlots, s = L && L[i | 0]; if (!s) return false; E.o.group.updateWorldMatrix(true, false); E.o.group.localToWorld(out.set(s.x || 0, s.y || 0, s.z || 0)); return true; }
  // ---- per frame
  // ---- a method worked smoothly from one number to another (a lid opening, a pipe filling): every device runs its own, from the same moment
  tween(id, method, from, to, dur, age, rest, ease) { const tw = this.tw || (this.tw = []); for (let i = tw.length - 1; i >= 0; i--) if (tw[i].id === id && tw[i].method === method) tw.splice(i, 1); const q = { id, method, from: +from || 0, to: +to || 0, dur: Math.max(0, dur), t: Math.max(0, age || 0), rest: Array.isArray(rest) ? rest.slice(0, 4) : [], ease: ease !== false }; tw.push(q); this._tween(0, false); return Math.max(0, q.dur - q.t); }
  _tween(dt, fast) { const tw = this.tw; for (let i = tw.length - 1; i >= 0; i--) { const q = tw[i]; q.t += dt; const u = fast || !(q.dur > 0) ? 1 : Math.min(1, q.t / q.dur), e = q.ease ? u * u * (3 - 2 * u) : u; this.quiet = true; this.call(q.id, q.method, [q.from + (q.to - q.from) * e, ...q.rest], null); this.quiet = false; if (u >= 1) tw.splice(i, 1); } }
  update(dt, fast) {
    this.t += dt; if (this.tw && this.tw.length) this._tween(dt, fast); if (!this.list.length) return; const R = this.raid, fx = R.fx, cam = R.gfx.camera.position;
    for (const E of this.list) { if (E.mv) { this._mv(E, dt); if (E.mv && !fast && E.wantCol) { const pl = R.player; if (!pl.dead && !pl.takenBy) this._shove(E, pl, 0.4); for (const n of this.D.npcs) if (!n.dead && !n.lifted) this._shove(E, n, 0.36); } } if (!E.level) E.o.update(dt, this.t); }
    if (fast) return;
    // colliders that open and shut (a gate, a bar), four times a second
    if ((this.acc -= dt) <= 0) { this.acc = 0.25; for (const E of this.list) { if (E.mv) continue; let ch = false; for (let i = 0; i < E.cols.length; i++) { const d = !!E.src[i].off; if (E.cols[i].dead !== d) { E.cols[i].dead = d; ch = true; } } if (ch) { this._unstamp(E); this._stamp(E); this.dirty = true; }
      if (E.level) for (const q of E.o.colliders) if (q && q.col) q.col.dead = !!q.off; } }
    // smoke, steam, fire, sparks, spray: a few particles a frame from each emitter that is on and near enough to be seen
    let budget = 14;
    for (const E of this.list) { const o = E.o; if (!o.emitters.length) continue; if (!E.attached && (E.x - cam.x) ** 2 + (E.z - cam.z) ** 2 > REACH * REACH) continue;
      for (const e of o.emitters) { if (!e.on || budget <= 0) continue; const k = e.kind, rate = k === 'fire' ? 9 : k === 'sparks' ? 7 : k === 'spray' || k === 'water' ? 9 : k === 'ash' ? 2 : k === 'shimmer' || k === 'none' ? 0 : 5; if (!rate) continue; e.acc = (e.acc || 0) + rate * dt; if (e.acc < 1) continue; e.acc -= 1; budget--; o.worldOf(e, _v); const s = (e.size || 1) * E.sc, rx = (Math.random() - 0.5) * s * 0.5, rz = (Math.random() - 0.5) * s * 0.5, g = e.tint === 'green';
        if (k === 'funnel' || k === 'smoke' || k === 'flaresmoke') { const c = k === 'flaresmoke' ? 0.7 : k === 'funnel' ? 0.1 : 0.22; fx.smoke.spawn(_v.x + rx, _v.y, _v.z + rz, 0.6 + rx, 2.2 + Math.random(), rz, s * 0.7, k === 'funnel' ? 5 : 3.5, g ? c * 0.7 : c, g ? c + 0.12 : c, g ? c * 0.7 : c * 0.96, 0.5, s * 0.5, -0.15, 0.3); }
        else if (k === 'steam') fx.smoke.spawn(_v.x + rx, _v.y, _v.z + rz, rx, 1.6 + Math.random(), rz, s * 0.4, 1.8, g ? 0.6 : 0.86, 0.9, g ? 0.66 : 0.88, 0.32, s * 0.6, -0.3, 0.6);
        else if (k === 'fire') { fx.glow.spawn(_v.x + rx, _v.y, _v.z + rz, rx, 2 + Math.random() * 2, rz, s * 0.32, 0.5 + Math.random() * 0.4, 1, 0.55, 0.16, 1, -0.3, -1, 0.5); if (Math.random() < 0.3) fx.smoke.spawn(_v.x + rx, _v.y + s * 0.5, _v.z + rz, rx, 2.5, rz, s * 0.6, 3, 0.1, 0.09, 0.08, 0.45, s * 0.5, -0.15, 0.3); }
        else if (k === 'sparks') fx.glow.spawn(_v.x, _v.y, _v.z, rx * 6, 2 + Math.random() * 3, rz * 6, 0.05, 0.5 + Math.random() * 0.5, g ? 0.5 : 1, g ? 1 : 0.7, 0.3, 1, 0, 9, 0.4);
        else if (k === 'spray' || k === 'water') fx.smoke.spawn(_v.x + rx, _v.y, _v.z + rz, rx * 3, k === 'spray' ? 4 + Math.random() * 3 : -0.5, rz * 3, s * 0.2, k === 'spray' ? 1.4 : 0.6, 0.8, 0.86, 0.9, 0.4, s * 0.25, 6, 0.4);
        else if (k === 'ash') fx.smoke.spawn(_v.x + rx * 3, _v.y + 0.2, _v.z + rz * 3, 0.3, 0.5, 0.1, 0.25, 3, 0.45, 0.45, 0.45, 0.3, 0.3, -0.05, 0.3); } }
    // lights: the nearest two lit ones hold a pooled light each (steady: fx leaves an owned light alone), let go when none is near
    if ((this.lt -= dt) <= 0) { this.lt = 0.3; const P = R.player.pos; const best = this._best || (this._best = [null, null]), bd = this._bd || (this._bd = [0, 0]); best[0] = best[1] = null; bd[0] = bd[1] = 70 * 70; this._bo = this._bo || [null, null];
      for (const E of this.list) { const o = E.o; if (!o.lights.length) continue; for (const l of o.lights) { if (!(l.level > 0.03) || (E.level && !l.at)) continue; /* (a level prop's fixed lamps are street lamps already: world.lamps) */ o.worldOf(l, _w); const d = (_w.x - P.x) ** 2 + (_w.z - P.z) ** 2; if (d < bd[0]) { bd[1] = bd[0]; best[1] = best[0]; this._bo[1] = this._bo[0]; bd[0] = d; best[0] = l; this._bo[0] = o; } else if (d < bd[1]) { bd[1] = d; best[1] = l; this._bo[1] = o; } } }
      for (let i = 0; i < LIGHTS; i++) { const l = best[i]; let L = this.held[i]; if (!l) { if (L) { L.owner = null; L.t = 0; L.l.intensity = 0; this.held[i] = null; } continue; } if (!L) { L = fx.lights[fx.lights.length - 1 - i]; if (!L || (L.owner && L.owner !== this.tok)) continue; this.held[i] = L; } L.owner = this.tok; L.t = 1; L.dur = 1; this._bo[i].worldOf(l, L.l.position); L.l.color.setHex(typeof l.color === 'number' ? l.color : 0xffc890); L.base = 16 * Math.min(1.5, l.level); L.l.intensity = L.base; L.l.distance = 26; } }
  }
  dispose() {
    for (let i = 0; i < this.held.length; i++) { const L = this.held[i]; if (L) { L.owner = null; L.t = 0; L.l.intensity = 0; } } this.held.length = 0;
    let had = 0; for (const E of this.list) { if (E.level) { for (const k of ['onStrike', 'onTick', 'onBurst', 'onSqueal']) if (E.o[k]) E.o[k] = null; continue; } had++; this._unsettle(E); E.o.dispose(); } this.list.length = 0; this.by = {};
    if (this.st) { try { this.st.stopAll(0.25); } catch (e) { /* no audio */ } this.st = null; } if (had) SP.disposeSetprops();
  }
}

// ---- the actions (registered by index.js)
export function propLeaves(def, H) {
  const { P3, num, timer, warn, DEG } = H, pos = (D, ref, up) => { const v = P3(D, ref, up); return v ? { x: v.x, y: v.y, z: v.z } : null; };
  def('prop.spawn', (D, p, inst, age) => { if (typeof p.id !== 'string') return; const v = P3(D, p.at ?? 'spawn'); if (!v) { warn('prop.spawn "' + p.id + '": no such place'); return; } const yaw = p.yaw !== undefined ? p.yaw * DEG : typeof p.at === 'string' ? D.yawOf(p.at) : 0; if (!D.p.spawn(p, v, yaw, age)) warn('prop.spawn: unknown kind "' + p.kind + '" (see PROP_INFO in game/setprops.js)'); }, { keep: true });
  def('prop.call', (D, p, inst) => { const at = p.at !== undefined ? P3(D, p.at, num(p.up, 0)) : null; D.p.quiet = !!inst; const r = D.p.call(String(p.id), p.method, p.args, at ? at.clone() : null); D.p.quiet = false; if (r === undefined && !D.p.by[p.id]) warn('prop.call: no prop "' + p.id + '"'); return num(p.t, 0) || undefined; }, { keep: true });
  def('prop.move', (D, p, inst, age) => { const pts = D.path(p.path ?? p.to); if (pts.length < 2) return; const t = D.p.move(String(p.id), pts, num(p.speed, 4), p, age); if (inst) { D.p.arrive(String(p.id)); return; } return timer(t, () => D.p.arrive(String(p.id))); }, { keep: true });
  def('prop.remove', (D, p) => { D.p.remove(String(p.id)); }, { keep: true });
  def('prop.moor', (D, p) => { if (!D.p.moor(String(p.id), p.on !== false && !p.off)) warn('prop.moor: "' + p.id + '" is not a ship that can lie alongside (ironclad), or is under way'); }, { keep: true });
  def('prop.adopt', (D) => { D.p.adoptAll(); }, { keep: true });
  // the stings. Loops (drone, heartbeat, ticking, the crowd, hammering: level 0 ends one) are kept for a late joiner; one-shots are not replayed.
  const S = (D) => D.p.stings, one = (name, fn) => def('sound.' + name, (D, p, inst) => { if (!inst) fn(S(D), p, p.at !== undefined ? pos(D, p.at, 1.5) : null, D); }), loop = (name, fn) => def('sound.' + name, (D, p) => { fn(S(D), p, p.at !== undefined ? pos(D, p.at, 1.5) : null, D); }, { keep: true });
  loop('drone', (s, p) => s.drone(num(p.level, 0.5))); loop('heartbeat', (s, p) => s.heartbeat(num(p.bpm, 70), num(p.level, 1))); loop('ticking', (s, p) => s.ticking(num(p.rate, 2), num(p.level, 0.6)));
  loop('crowdMurmur', (s, p, at) => s.crowdMurmur(num(p.level, 0.5), at)); loop('crowdPanic', (s, p, at) => s.crowdPanic(num(p.level, 0.5), at)); loop('hammering', (s, p, at) => s.hammering(p.off ? null : at, { ...(p.opts || {}), ...(p.vol !== undefined ? { vol: p.vol } : {}) }));
  one('duck', (s, p) => s.duck(num(p.t, 2), num(p.depth, 0.05))); one('sting', (s, p) => s.sting(p.kind || 'reveal', num(p.vol, 1))); one('hornChorus', (s, p) => s.hornChorus(p.n | 0 || 5, num(p.spread, 6), p.opts || {})); one('unansweredCall', (s, p, at) => s.unansweredCall(at, p.opts || {}));
  one('artillery', (s, p, at) => s.artillery(at, num(p.vol, 1))); one('fourInch', (s, p, at) => s.fourInch(at, num(p.vol, 1))); one('shipSiren', (s, p, at) => s.shipSiren(at, p.opts || {})); one('shipBell', (s, p, at) => s.shipBell(at, p.strokes | 0 || 2, num(p.vol, 1)));
  one('bellToll', (s, p, at) => s.bellToll(at, { cracked: !!p.cracked, vol: num(p.vol, 1), ...(p.opts || {}) })); one('handbell', (s, p, at) => s.handbell(at, p.strokes | 0 || 2, num(p.vol, 1))); one('cough', (s, p, at) => s.cough(p.kind || 'stifled', at, num(p.vol, 1)));
  one('windRise', (s, p) => s.windRise(num(p.t, 6), p.opts || {})); one('pumpSqueal', (s, p, at) => s.pumpSqueal(at, num(p.vol, 1)));
  // the level's own switches (LEVELS_API.md), the same on every device
  def('world', (D, p, inst, age) => { const W = D.raid.world, C = W.camp; { const s = p.sun !== undefined ? p.sun : p.mood && p.mood.sun !== undefined ? p.mood.sun : p.mood === null ? 1 : undefined; if (s !== undefined && Number.isFinite(+s)) D.m.sunTo(+s, p.now || (p.mood && p.mood.now) ? 0 : p.t === undefined ? 4 : +p.t || 0, age || 0); } if (p.day !== undefined && W.setDayPhase) W.setDayPhase(p.day, p.env); if (p.weed !== undefined && W.setWeed) W.setWeed(p.weed); if (p.mood !== undefined && W.setMood) { const g = D.raid.gfx; if (p.mood === null && g && g.mood && g.district && g.envName) { g.district(g.envName); if (p.now && g.mood) g.mood.k = 1; } /* (mood: null: back to the environment's own air, blended; setMood(null) alone only stopped the blend and left the level's colours on. mood: false is that bare stop.) */ else W.setMood(p.mood || null); } if (p.tins !== undefined && C && C.setTins) C.setTins(p.tins); if (p.free !== undefined && C) C.free = !!p.free; }, { keep: true });
  // { a: 'prop.tween', id, method: 'setOpen', from: 0, to: 0.72, t: 6.6, args?: [more, arguments, after, the number], ease?: false } (replicated; a late joiner lands where it has got to; a skip lands on `to`)
  def('prop.tween', (D, p, inst, age) => { if (typeof p.method !== 'string') return; if (!D.p.by[p.id]) { warn('prop.tween: no prop "' + p.id + '"'); return; } const rem = D.p.tween(String(p.id), p.method, p.from, p.to, inst ? 0 : num(p.t, 2), age, p.args, p.ease); return inst ? undefined : timer(rem, () => D.p.tween(String(p.id), p.method, p.to, p.to, 0)); }, { keep: true });
  // small synthesised sounds of an ordinary evening (c00): dogs far off and a car alarm are loops (on / off), a sneeze and windows rattling are one-shots
  for (const k of ['dogs', 'alarm']) def('sound.' + k, (D, p) => { D.m.snd(k, !(p.off || p.on === false), p.at !== undefined ? pos(D, p.at, 1.5) : null, num(p.vol, 1)); }, { keep: true });
  for (const k of ['sneeze', 'rattle']) def('sound.' + k, (D, p, inst) => { if (!inst) D.m.shot(k, p.at !== undefined ? pos(D, p.at, 1.5) : null, num(p.vol, 1)); });
  def('sound.stop', (D, p) => { D.m.snds = null; if (D.p.st) { D.p.st.stopAll(num(p.fade, 0.25)); D.p.st = null; } }, { keep: true });
}

// Things that happen to the world on cue: a cylinder coming down, a train going by, the street lamps dying, the sky
// changing, guns on the ridge, a battle beyond the horizon. Each is driven by the world clock from the moment it was
// ordered (so a skip or a late join lands on the same state), is drawn with instanced or pooled pieces (no new lights:
// a new THREE light recompiles every material), and is taken out of the scene when the raid ends.
import * as THREE from 'three';
import { Assets } from '../../core/assets.js';
import { registerBleak } from '../procmodels.js';
import { mulberry32 } from '../world.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _e = new THREE.Euler();
const LEN = { train_boxcar: 15.5, train_tanker: 15.5, handcart: 5, pram: 3.2, truck: 10, military_truck: 11, boat: 9, ferry_wreck: 44, van: 8, bus: 14, car_sedan: 7, shopping_cart: 2.6 };
export const PROP_MODELS = Object.keys(LEN);

export class Events {
  constructor(D) {
    this.D = D; this.raid = D.raid; this.items = []; this.movers = {}; this.smokes = []; this.env = null; this.lampsOff = []; this.sky = null; this.guns = []; this.objs = [];
    this.w0 = null; // weather as the mission set it (put back on dispose, the materials are shared with the next raid)
  }
  _add(o) { this.raid.gfx.scene.add(o); this.objs.push(o); return o; }
  _drop(o) { const i = this.objs.indexOf(o); if (i >= 0) this.objs.splice(i, 1); this.raid.gfx.scene.remove(o); o.traverse((c) => { if (c.geometry && c.userData.own) c.geometry.dispose(); if (c.material && c.userData.own) c.material.dispose(); if (c.isInstancedMesh) c.dispose(); }); }
  _static(model, x, y, z, yaw, col) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = yaw; g.name = 'dir-prop'; this._add(g); Assets.loadStatic(model, 'env').then((m) => { if (this.dead || !g.parent) return; for (const p of m.parts) { const mesh = new THREE.Mesh(p.geometry, p.material); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); } }); if (col) g.userData.col = this.raid.world.addCol(x, z, col[0], col[1], yaw, 0, col[2], 0); return g; }

  // ---- the cylinder: a green streak down the sky, one swell of light, the ground thrown up, and a pit with the thing in it
  cylinder(at, p, age, fast) {
    registerBleak(); const R = this.raid, fall = p.fall ?? 6.5, yaw = (p.yaw ?? 40) * Math.PI / 180, from = p.from !== undefined ? p.from * Math.PI / 180 : yaw + Math.PI, c = { k: 'cyl', x: at.x, z: at.z, t: age, fall, hit: false, smoke: p.smoke ?? 90, quiet: !!p.quiet, pit: p.pit !== false, sx: Math.sin(from), sz: Math.cos(from), yaw, ring: null, streak: null, sm: 0, glow: null, high: p.high ?? 520, far: p.far ?? 700 };
    // the green falling star (the sky's own, gfx.js, brought down to earth): a steady bright head, a long thin tail that fades to nothing, on a path that bends a little. One ribbon turned to the camera and two soft discs; nothing in it flickers.
    if (age < fall && !fast) { const N = TRAIL, g = new THREE.BufferGeometry(), pos = new Float32Array(N * 6), uv = new Float32Array(N * 4), ix = []; for (let i = 0; i < N; i++) { uv[i * 4] = i / (N - 1); uv[i * 4 + 1] = 0; uv[i * 4 + 2] = i / (N - 1); uv[i * 4 + 3] = 1; if (i < N - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix);
      const m = new THREE.MeshBasicMaterial({ color: 0x66ff96, map: trailTex(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }), s = c.streak = new THREE.Group(), rb = new THREE.Mesh(g, m); rb.userData.own = true; rb.frustumCulled = false; s.add(rb); s.name = 'dir-fx'; c.rb = rb;
      const hm = new THREE.SpriteMaterial({ map: discTex(), color: 0x74ffa2, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), h1 = new THREE.Sprite(hm), cm = new THREE.SpriteMaterial({ map: discTex(), color: 0xeafff0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), h2 = new THREE.Sprite(cm); h1.userData.own = h2.userData.own = true; h1.frustumCulled = h2.frustumCulled = false; s.add(h1, h2); c.h1 = h1; c.h2 = h2; this._add(s); if (!c.quiet) R.audio.whine(_v.set(at.x, 30, at.z), { max: 900, vol: 1 }); }
    else { c.t = Math.max(age, fall + 20); this._impact(c, true); }
    this.items.push(c); return fall;
  }
  _impact(c, fast) {
    const R = this.raid, fx = R.fx, p = _v.set(c.x, 0, c.z); c.hit = true; if (c.streak) { this._drop(c.streak); c.streak = null; c.rb = c.h1 = c.h2 = null; }
    if (c.pit) c.prop = this._static('cyl_pit', c.x, 0, c.z, c.yaw, [6.5, 3.2, 3.5]);
    fx.scorch(p, 9); R.world.addAsh(c.x, c.z, 14);
    if (fast) return;
    const d = Math.hypot(R.player.pos.x - c.x, R.player.pos.z - c.z), near = Math.max(0, 1 - d / 260);
    R.gfx.flash = Math.max(R.gfx.flash, 0.22 + 0.4 * near); /* one swell, decaying over a third of a second (gfx dims it with the calm setting) */
    { const gm = new THREE.SpriteMaterial({ map: discTex(), color: 0x8dffb0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), gl = c.glow = new THREE.Sprite(gm); gl.userData.own = true; gl.position.set(c.x, 7, c.z); gl.scale.set(50, 30, 1); gl.name = 'dir-fx'; this._add(gl); } /* the glow that stays over the pit: up in half a second, down over eight (a swell, never a strobe) */ R.gfx.addShake(0.3 + 1.1 * near); this.D.cine.trauma = Math.min(1, this.D.cine.trauma + 0.3 + 0.6 * near);
    R.audio.play('explosion', { pos: p, max: 1200, vol: 1, delayByDist: true }); R.audio.thud(p, { max: 1200, vol: 1, rate: 0.6 }); const pad = R.app.pad; if (pad && near > 0.2) pad.rumble(near, 600);
    fx.light(_w.set(c.x, 6, c.z), 0x8dffb0, 260, 1.6, 140); fx.dust(p, 9, 26, 0.3); for (let i = 0; i < 24; i++) { const a = Math.random() * 6.283, s = 6 + Math.random() * 16; fx.glow.spawn(c.x, 1, c.z, Math.cos(a) * s, 6 + Math.random() * 18, Math.sin(a) * s, 0.25, 1.2 + Math.random(), 0.6, 1, 0.6, 1, 0, 12, 0.4); }
    // the shockwave: one flat ring running outward along the ground
    const g = new THREE.RingGeometry(0.82, 1, 40); g.rotateX(-Math.PI / 2); const m = new THREE.MeshBasicMaterial({ color: 0xcfd6c8, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }); const r = c.ring = new THREE.Mesh(g, m); r.userData.own = true; r.position.set(c.x, 0.3, c.z); r.name = 'dir-fx'; this._add(r);
    if (!R.isGuest && !c.quiet) R.noise(p, 400, 1, null);
  }
  // where the star is at u (0 far and high .. 1 on the ground): it comes in shallow and steepens, a little faster at the end
  _starAt(c, u, out) { const e = u * (0.72 + 0.28 * u), k = 1 - e; return out.set(c.x + c.sx * c.far * k, 2 + c.high * k + Math.sin(e * Math.PI) * c.high * 0.09, c.z + c.sz * c.far * k); }
  _star(c) { const cam = this.raid.gfx.camera.position, u = Math.min(1, c.t / c.fall), rb = c.rb, P = rb.geometry.attributes.position, A = P.array, N = TRAIL, len = 0.46, show = Math.min(1, c.t / 1.2); // (it does not pop into the sky: it brightens over the first second)
    for (let i = 0; i < N; i++) { const f = i / (N - 1), ui = Math.max(0, u - len * f); this._starAt(c, ui, _v); this._starAt(c, Math.max(0, ui - 0.01), _w); _w.sub(_v); /* tangent, tailward */ _e.set(0, 0, 0); const tx = _w.x, ty = _w.y, tz = _w.z, vx = cam.x - _v.x, vy = cam.y - _v.y, vz = cam.z - _v.z; let sx = ty * vz - tz * vy, sy = tz * vx - tx * vz, sz = tx * vy - ty * vx; const sl = Math.hypot(sx, sy, sz) || 1, d = Math.hypot(vx, vy, vz), w = (0.3 + d * 0.0024) * (1 - f * 0.8) * (ui <= 0 ? 0 : 1); sx *= w / sl; sy *= w / sl; sz *= w / sl;
      A[i * 6] = _v.x + sx; A[i * 6 + 1] = _v.y + sy; A[i * 6 + 2] = _v.z + sz; A[i * 6 + 3] = _v.x - sx; A[i * 6 + 4] = _v.y - sy; A[i * 6 + 5] = _v.z - sz; }
    P.needsUpdate = true; rb.material.opacity = 0.9 * show; this._starAt(c, u, _v); const d = _v.distanceTo(cam), s1 = 12 + d * 0.07, s2 = 2.6 + d * 0.016; c.h1.position.copy(_v); c.h2.position.copy(_v); c.h1.scale.set(s1, s1, 1); c.h2.scale.set(s2, s2, 1); c.h1.material.opacity = 0.55 * show; c.h2.material.opacity = 0.95 * show; }
  // ---- something long moving along a line: a train, a column of carts, a ship. One instanced mesh per model part.
  mover(id, p, pts, age) {
    this.unmover(id); const model = LEN[p.model] ? p.model : 'train_boxcar', n = Math.max(1, Math.min(24, p.n | 0 || 6)), gap = p.gap ?? LEN[model], seg = [], M = { k: 'mv', id, model, n, gap, pts, seg, len: 0, t: age, sp: p.speed || 12, loop: !!p.loop, light: p.light !== false && /train|truck|van|bus|boat|ferry/.test(model), snd: p.sound === undefined ? (/train/.test(model) ? 'train' : null) : p.sound, y: p.y || 0, ims: [], done: false, head: new THREE.Vector3(), keep: !!p.keep, stopAt: p.stopAt, rumT: 0, col: p.color };
    for (let i = 0; i + 3 < pts.length; i += 2) { const L = Math.hypot(pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]); seg.push(L); M.len += L; }
    if (M.stopAt === undefined) M.total = M.len + n * gap + 30; else M.total = Math.min(M.len, M.stopAt);
    this.movers[id] = M; this.items.push(M);
    Assets.loadStatic(model, 'env').then((m) => { if (this.dead || this.movers[id] !== M) return; for (const part of m.parts) { const im = new THREE.InstancedMesh(part.geometry, part.material, n); im.frustumCulled = false; im.castShadow = true; im.name = 'dir-mover'; this._add(im); M.ims.push(im); } this._mv(M, 0); });
    return M.total / M.sp;
  }
  unmover(id) { const M = this.movers[id]; if (!M) return; delete this.movers[id]; for (const im of M.ims) this._drop(im); M.ims = []; M.done = true; if (M.sndOn) this.raid.audio.stopLoop('dmv' + id, 0.6); }
  _along(M, d, out) { const P = M.pts; if (d <= 0) { const L = M.seg[0] || 1, ux = (P[2] - P[0]) / L, uz = (P[3] - P[1]) / L; out.set(P[0] + ux * d, Math.atan2(ux, uz), P[1] + uz * d); return out; } for (let i = 0; i < M.seg.length; i++) { const L = M.seg[i]; if (d <= L || i === M.seg.length - 1) { const ux = (P[i * 2 + 2] - P[i * 2]) / (L || 1), uz = (P[i * 2 + 3] - P[i * 2 + 1]) / (L || 1); out.set(P[i * 2] + ux * d, Math.atan2(ux, uz), P[i * 2 + 1] + uz * d); return out; } d -= L; } return out; }
  _mv(M, dt, fast) {
    M.t += dt; let d = M.t * M.sp; if (M.loop) d %= (M.len + M.n * M.gap + 30); const stopped = d >= M.total; if (stopped) d = M.total; const R = this.raid;
    if (stopped && !M.keep && M.stopAt === undefined) { this.unmover(M.id); return; }
    for (let k = 0; k < M.n; k++) { this._along(M, d - k * M.gap, _v); _e.set(0, _v.y, 0); _q.setFromEuler(_e); _w.set(_v.x, M.y, _v.z); _m.compose(_w, _q, _s); for (const im of M.ims) im.setMatrixAt(k, _m); if (k === 0) M.head.copy(_w); }
    for (const im of M.ims) im.instanceMatrix.needsUpdate = true;
    if (fast || stopped) { if (M.sndOn) { R.audio.stopLoop('dmv' + M.id, 1.5); M.sndOn = false; } return; }
    // the engine's lamp (a pooled light, re-lit a little before it runs out) and the sound of it, placed at the middle of the train
    this._along(M, d - M.n * M.gap * 0.4, _v); _w.set(_v.x, 2, _v.z); const dist = _w.distanceTo(R.player.pos);
    if (M.light && dist < 220) { M.lt = (M.lt || 0) - dt; if (M.lt <= 0 || !M.L || M.L.t <= 0.05) { M.lt = 0.5; M.L = R.fx.light(M.head, 0xffd9a0, 70, 0.9, 46); } if (M.L) { M.L.l.position.set(M.head.x, 3.2, M.head.z); M.L.l.intensity = 70; } }
    if (M.snd === 'train' || M.snd === 'engine' || M.snd === 'ship') { const ok = dist < 420; if (ok) { R.audio.loop('dmv' + M.id, M.snd === 'ship' ? 'tripod_servo_loop' : 'tripod_servo_loop', M.snd === 'train' ? 0.9 : 0.5, _w, 420, M.snd === 'train' ? 0.55 : 0.4); M.sndOn = true; M.rumT -= dt; if (M.snd === 'train' && M.rumT <= 0) { M.rumT = Math.max(0.16, M.gap / M.sp * 0.5); R.audio.thud(_w, { max: 300, vol: 0.5, rate: 1.5 }); if (dist < 40) R.gfx.addShake(0.05 * (1 - dist / 40)); } } else if (M.sndOn) { R.audio.stopLoop('dmv' + M.id, 0.6); M.sndOn = false; } }
    else if (M.snd === 'cart') { M.rumT -= dt; if (M.rumT <= 0 && dist < 60) { M.rumT = 0.5 + Math.random() * 0.4; R.audio.play('step_wood', { pos: _w, max: 60, vol: 0.5, rate: 0.7 }); } }
  }
  // ---- lamps: by zone or all; they go out one after another, not all at once
  lamps(on, zone, stagger, age, fast) {
    const W = this.raid.world, L = W.lamps, list = []; for (let i = 0; i < L.length; i++) { const l = L[i]; if (zone && Math.hypot(l.x - zone.x, l.z - zone.z) > zone.r) continue; if (l.on === on && l.dOn === undefined) continue; list.push(i); }
    if (zone) list.sort((a, b) => Math.hypot(L[a].x - zone.x, L[a].z - zone.z) - Math.hypot(L[b].x - zone.x, L[b].z - zone.z));
    const job = { k: 'lamp', t: age, on, list, i: 0, step: stagger > 0 && list.length ? stagger / list.length : 0, done: false }; for (const i of list) L[i].dOn = on; this.items.push(job); if (fast) job.t = 1e6; return stagger || 0;
  }
  _lamp(job, dt) { const R = this.raid, L = R.world.lamps; job.t += dt; let any = false; while (job.i < job.list.length && job.t >= job.i * job.step) { const l = L[job.list[job.i++]]; if (l.dOn !== job.on) continue; if (l.was === undefined) { l.was = l.on; this.lampsOff.push(l); } l.on = job.on; l.dOn = undefined; any = true; if (job.t < 1e5 && !job.on && Math.hypot(l.x - R.player.pos.x, l.z - R.player.pos.z) < 60) R.audio.play('glass_break', { pos: _v.set(l.x, l.y, l.z), max: 70, vol: 0.25, rate: 1.6 }); } if (any) { R.fx.fireT = 0; if (R.world.lampsChanged) R.world.lampsChanged(); } if (job.i >= job.list.length) job.done = true; }
  // ---- sky, light and weather, eased over a time
  setEnv(p, dur, fast) {
    const R = this.raid, g = R.gfx, fx = R.fx; if (!this.w0) this.w0 = { ash: fx.ashMat.uniforms.amount.value, rain: fx.rainMat.uniforms.amount.value, av: fx.ash.visible, rv: fx.rain.visible, mood: g.mood, moodK: g.moodK, green: g.skyMat.uniforms.green.value, sat: g.fu.sat.value };
    if (p.mood) { const first = g.moodK === undefined; g.district(p.mood); if (g.mood) g.mood.k = fast || !(dur > 0) ? 1 : 0; if (first && g.moodK === undefined) g.moodK = 1; }
    const E = this.env = { t: 0, dur: fast ? 0 : Math.max(0, dur), a: [g.dirExp ?? 1, g.dirDread || 0, fx.ashMat.uniforms.amount.value, fx.rainMat.uniforms.amount.value], b: [p.exposure ?? (g.dirExp ?? 1), p.dread ?? (g.dirDread || 0), p.ash ?? fx.ashMat.uniforms.amount.value, p.rain ?? fx.rainMat.uniforms.amount.value] }; if (typeof p.sat === 'number') { E.s0 = this.sat ?? g.fu.sat.value; E.s1 = Math.max(0, Math.min(1.4, p.sat)); } // (colour in the grade; held against the pipeline's own district setting in _env)
    if (p.green !== undefined) g.skyMat.uniforms.green.value = Math.max(0, Math.min(1, p.green));
    if (E.b[2] > 0) fx.ash.visible = true; if (E.b[3] > 0) fx.rain.visible = true; if (!(E.dur > 0)) this._env(0); return E.dur;
  }
  _env(dt) { const E = this.env, R = this.raid, g = R.gfx, fx = R.fx; if (!E) { if (this.sat !== undefined) g.fu.sat.value = this.sat; return; } E.t += dt; if (E.s1 !== undefined) { const u0 = E.dur > 0 ? Math.min(1, E.t / E.dur) : 1; this.sat = g.fu.sat.value = E.s0 + (E.s1 - E.s0) * u0 * u0 * (3 - 2 * u0); } else if (this.sat !== undefined) g.fu.sat.value = this.sat; const u = E.dur > 0 ? Math.min(1, E.t / E.dur) : 1, e = u * u * (3 - 2 * u), L = (i) => E.a[i] + (E.b[i] - E.a[i]) * e; g.dirExp = L(0); g.dirDread = L(1); fx.ashMat.uniforms.amount.value = L(2); fx.rainMat.uniforms.amount.value = L(3); if (u >= 1) { fx.ash.visible = E.b[2] > 0; fx.rain.visible = E.b[3] > 0; this.env = null; } }
  // ---- a column of smoke that stands for a while (a burning house, the pit)
  smoke(x, z, dur, size, age) { if (age >= dur) return; this.smokes.push({ x, z, t: dur - age, s: size || 1, n: 0 }); }
  // ---- guns: a far report, a shell overhead, earth thrown up where it lands. No flash: dust, sound and the ground moving.
  shell(at, p, age, fast) {
    const R = this.raid; if (fast || age > 4) { R.fx.scorch(_v.set(at.x, 0, at.z), 4); return 0; } const fly = p.fly ?? 2.2; this.guns.push({ x: at.x, z: at.z, t: fly - age, size: p.size || 1, hurt: !!p.hurt });
    if (age < 0.2) { let fx = at.x, fz = at.z - 500; if (p.from !== undefined && this.D.pt(p.from, _w)) { fx = _w.x; fz = _w.z; } R.audio.thud(_v.set(fx, 4, fz), { max: 2400, vol: 0.9, rate: 0.75, floor: 0.12 }); R.audio.whine(_v.set(at.x, 20, at.z), { max: 500, vol: 0.8 }); } return fly;
  }
  _shell(g) { const R = this.raid, p = _v.set(g.x, 0, g.z), s = g.size, d = Math.hypot(R.player.pos.x - g.x, R.player.pos.z - g.z); R.fx.dust(p, 5 * s, 22, 0.26); R.fx.scorch(p, 4 * s); for (let i = 0; i < 14; i++) { const a = Math.random() * 6.283, v = 4 + Math.random() * 9; R.fx.smoke.spawn(g.x, 0.5, g.z, Math.cos(a) * v * 0.4, 6 + Math.random() * 12 * s, Math.sin(a) * v * 0.4, 1.4 * s, 2 + Math.random() * 1.5, 0.2, 0.18, 0.16, 0.5, 2.4, 6, 0.5); }
    R.audio.play('explosion', { pos: p, max: 700, vol: 0.9, delayByDist: true }); R.audio.thud(p, { max: 600, vol: 1 }); if (d < 90) { R.gfx.addShake(0.7 * (1 - d / 90)); this.D.cine.trauma = Math.min(1, this.D.cine.trauma + 0.5 * (1 - d / 90)); }
    if (g.hurt && !R.isGuest) { const pl = R.player; if (d < 7 * s && !pl.dead) pl.takeDamage(70 * (1 - d / (7 * s)), { type: 'blast' }); for (const T of R.tripods) if (T.state !== 'dead' && !T.sc && Math.hypot(T.pos.x - g.x, T.pos.z - g.z) < 12 * s) T.hit(p, 260); } }
  // ---- a battle past the horizon: slow swells of light low in the sky (each rises over half a second and dies over two) and the guns a few seconds behind them
  battle(p, on) {
    if (!on) { if (this.sky) this.sky.stop = true; return; } if (this.sky) { this.sky.stop = false; this.sky.k = p.intensity ?? 1; return; }
    const n = 5, g = new THREE.PlaneGeometry(1, 1), m = new THREE.MeshBasicMaterial({ color: p.color ?? 0xffb070, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, map: glowTex() }), im = new THREE.InstancedMesh(g, m, n); im.userData.own = true; im.frustumCulled = false; im.renderOrder = -1; im.name = 'dir-sky'; this._add(im);
    const S = this.sky = { im, n, dir: (p.dir ?? 0) * Math.PI / 180, arc: (p.arc ?? 50) * Math.PI / 180, k: p.intensity ?? 1, rng: mulberry32(((p.seed | 0) || 7) * 7919), cells: [], stop: false, sound: p.sound !== false, a: 0 };
    for (let i = 0; i < n; i++) S.cells.push({ t: -1, next: S.rng() * 4, a: 0, h: 0, s: 1 }); im.count = n;
  }
  _sky(dt) {
    const S = this.sky, R = this.raid, cam = R.gfx.camera, im = S.im; let peak = 0, live = 0;
    for (let i = 0; i < S.n; i++) { const c = S.cells[i]; if (c.t < 0) { c.next -= dt; if (c.next <= 0 && !S.stop) { c.t = 0; c.a = S.dir + (S.rng() - 0.5) * S.arc; c.h = 6 + S.rng() * 30; c.s = 90 + S.rng() * 160; c.snd = S.sound ? 2.5 + S.rng() * 3 : -1; c.next = (1.5 + S.rng() * 6) / Math.max(0.2, S.k); } }
      let v = 0; if (c.t >= 0) { c.t += dt; v = c.t < 0.5 ? c.t / 0.5 : Math.max(0, 1 - (c.t - 0.5) / 2); v = v * v * (3 - 2 * v); if (c.snd > 0 && c.t >= c.snd) { c.snd = -1; R.audio.thud(_v.set(cam.position.x + Math.sin(c.a) * 300, 5, cam.position.z + Math.cos(c.a) * 300), { max: 900, vol: 0.5 + 0.3 * S.k, rate: 0.6 + S.rng() * 0.3, floor: 0.2 }); } if (c.t > 2.6) c.t = -1; live++; }
      const sc = c.s * (0.6 + 0.4 * v); _w.set(cam.position.x + Math.sin(c.a) * 640, c.h, cam.position.z + Math.cos(c.a) * 640); _e.set(0, c.a + Math.PI, 0); _q.setFromEuler(_e); _s.set(v > 0 ? sc * 1.8 : 0, v > 0 ? sc : 0, 1); _m.compose(_w, _q, _s); _s.set(1, 1, 1); im.setMatrixAt(i, _m); peak = Math.max(peak, v); }
    im.instanceMatrix.needsUpdate = true; S.a += (peak - S.a) * Math.min(1, dt * 4); im.material.opacity = 0.55 * Math.min(1, S.k) * (0.35 + 0.65 * S.a); // (one opacity for all: eased, so no cell can pop)
    if (S.stop && !live) { this._drop(im); this.sky = null; }
  }

  update(dt, fast) {
    const R = this.raid, fx = R.fx;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (it.k === 'cyl') { it.t += dt;
        if (!it.hit) { if (it.t >= it.fall || fast) this._impact(it, fast); else this._star(it); }
        else { const a = it.t - it.fall; if (it.glow) { const v = a < 0.5 ? a / 0.5 : Math.max(0, 1 - (a - 0.5) / 8), e = v * v * (3 - 2 * v); it.glow.material.opacity = 0.5 * e * (R.gfx.calm ? 0.5 : 1); it.glow.scale.set(50 + a * 6, 30 + a * 4, 1); if (a > 8.5 || fast) { this._drop(it.glow); it.glow = null; } } if (it.ring) { const r = 4 + a * 85; it.ring.scale.set(r, 1, r); it.ring.material.opacity = Math.max(0, 0.5 * (1 - a / 2.6)); if (a > 2.6 || fast) { this._drop(it.ring); it.ring = null; } }
          if (a < it.smoke && !fast) { it.sm -= dt; if (it.sm <= 0) { it.sm = 0.22; fx.smoke.spawn(it.x + (Math.random() - 0.5) * 4, 2, it.z + (Math.random() - 0.5) * 4, 0.6, 3 + Math.random() * 2, 0.3, 3.5, 7, 0.1, 0.13, 0.1, 0.4, 2.6, -0.05, 0.1); if (Math.random() < 0.3) fx.glow.spawn(it.x + (Math.random() - 0.5) * 3, 1.6, it.z + (Math.random() - 0.5) * 3, 0, 1.2, 0, 1.4, 1.2, 0.3, 0.9, 0.45, 0.35, -0.4, 0, 0.3); } }
          else if (a >= it.smoke && !it.ring && !it.glow) this.items.splice(i, 1); } }
      else if (it.k === 'mv') { if (it.done) this.items.splice(i, 1); else if (it.ims.length || fast) this._mv(it, dt, fast); else it.t += dt; }
      else if (it.k === 'lamp') { this._lamp(it, dt); if (it.done) this.items.splice(i, 1); }
    }
    if (this.env || this.sat !== undefined) this._env(fast ? 1e3 : dt);
    for (let i = this.smokes.length - 1; i >= 0; i--) { const s = this.smokes[i]; s.t -= dt; if (s.t <= 0) { this.smokes.splice(i, 1); continue; } if (fast) continue; s.n -= dt; if (s.n <= 0) { s.n = 0.3; fx.smoke.spawn(s.x + (Math.random() - 0.5) * 3 * s.s, 2.5, s.z + (Math.random() - 0.5) * 3 * s.s, 0.7, 2.6 + Math.random() * 1.6, 0.3, 3 * s.s, 8, 0.07, 0.07, 0.07, 0.42, 2.4, -0.04, 0.1); } }
    for (let i = this.guns.length - 1; i >= 0; i--) { const g = this.guns[i]; g.t -= dt; if (g.t <= 0 || fast) { this.guns.splice(i, 1); if (fast) fx.scorch(_v.set(g.x, 0, g.z), 4 * g.size); else this._shell(g); } }
    if (this.sky && !fast) this._sky(dt);
  }
  dispose() {
    this.dead = true; const R = this.raid, g = R.gfx, fx = R.fx; for (const id of Object.keys(this.movers)) this.unmover(id); for (const o of this.objs.slice()) this._drop(o); this.objs = []; this.items = []; this.smokes = []; this.guns = []; this.sky = null;
    for (const l of this.lampsOff) { l.on = l.was; l.was = undefined; l.dOn = undefined; } this.lampsOff = [];
    g.dirExp = undefined; g.dirDread = 0; if (this.w0) { const w = this.w0; fx.ashMat.uniforms.amount.value = w.ash; fx.rainMat.uniforms.amount.value = w.rain; fx.ash.visible = w.av; fx.rain.visible = w.rv; g.skyMat.uniforms.green.value = w.green; if (this.sat !== undefined) g.fu.sat.value = w.sat; this.sat = undefined; this.w0 = null; }
  }
}
const TRAIL = 28; let _trail = null, _disc = null;
// the tail: bright and thin at the head (u = 0), gone by the end; a soft edge across
function trailTex() { if (_trail) return _trail; const c = document.createElement('canvas'); c.width = 128; c.height = 16; const x = c.getContext('2d'), im = x.createImageData(128, 16); for (let j = 0; j < 16; j++) for (let i = 0; i < 128; i++) { const u = i / 127, v = (j - 7.5) / 7.5, a = Math.pow(1 - u, 1.7) * Math.exp(-v * v * 3.2) * Math.min(1, u * 14 + 0.4), k = (j * 128 + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 255 * a; im.data[k + 3] = 255; } x.putImageData(im, 0, 0); _trail = new THREE.CanvasTexture(c); return _trail; }
function discTex() { if (_disc) return _disc; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,0.55)'); g.addColorStop(0.5, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = '#000'; x.fillRect(0, 0, 64, 64); x.fillStyle = g; x.fillRect(0, 0, 64, 64); _disc = new THREE.CanvasTexture(c); return _disc; }
let _glow = null;
function glowTex() { if (_glow) return _glow; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 40, 2, 32, 40, 30); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); _glow = new THREE.CanvasTexture(c); return _glow; }

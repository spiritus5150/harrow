// The cutscene's own screen and camera: letterbox bars, captions, title cards, fades, the hold-to-skip prompt, the
// choice panel, and a scripted camera that takes the view from the gameplay camera and hands it back without a cut.
// Everything here is driven by the director's clock (never CSS timers for anything a script waits on), so a test that
// steps the raid by hand, a skip, and a guest that joined late all end on the same picture.
import * as THREE from 'three';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const CSS = `
.dc-bar{position:fixed;left:0;right:0;height:12vh;background:#000;z-index:3;pointer-events:none;transition:transform .55s ease}
.dc-bar.t{top:0;transform:translateY(-101%)}.dc-bar.b{bottom:0;transform:translateY(101%)}
body.dcine .dc-bar{transform:none}
body.dcine #hud>*:not(#radio){visibility:hidden!important}body.dcine #stick{visibility:hidden!important}
body.dcine #radio{top:calc(12vh + 8px)}
#dc-fade{position:fixed;inset:0;z-index:4;pointer-events:none;opacity:0;background:#000}
#dc-cap{position:fixed;left:50%;bottom:calc(12vh + 14px);transform:translateX(-50%);z-index:4;pointer-events:none;max-width:min(78vw,720px);text-align:center;font-family:var(--serif,Georgia,serif);font-size:17px;line-height:1.4;color:#e9e6df;text-shadow:0 1px 3px #000,0 0 12px rgba(0,0,0,.8);opacity:0;transition:opacity .3s;white-space:pre-wrap}
#dc-cap.on{opacity:1}#dc-cap b{display:block;font:600 10px/1.6 sans-serif;letter-spacing:.24em;color:#b9b4a8}
body:not(.dcine) #dc-cap{bottom:19%}
body.big #dc-cap,body.tv #dc-cap{font-size:21px;max-width:min(86vw,820px)}body.big #dc-cap b,body.tv #dc-cap b{font-size:12px}body.big .dc-choice button,body.tv .dc-choice button{font-size:17px}body.big .dc-choice button small,body.tv .dc-choice button small{font-size:13px}body.big #dc-skip,body.tv #dc-skip{font-size:12px}body.big #dc-card .s,body.tv #dc-card .s{font-size:clamp(13px,2.2vw,18px)}
#dc-card{position:fixed;inset:0;z-index:6;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:#000;opacity:0;text-align:center;padding:0 9vw}
#dc-card .t{font-family:var(--serif,Georgia,serif);font-size:clamp(22px,5vw,44px);letter-spacing:.14em;color:#e9e6df}#dc-card .s{font-size:clamp(11px,1.9vw,15px);letter-spacing:.22em;color:#9b968b;white-space:pre-wrap;line-height:1.7}
body.dcine #dc-note{top:calc(env(safe-area-inset-top) + 8px)}
#dc-note{position:fixed;left:50%;top:29%;transform:translateX(-50%);z-index:8;pointer-events:none;width:max-content;max-width:min(66vw,520px);padding:9px 16px;box-sizing:border-box;text-align:center;font:600 14px/1.4 sans-serif;color:#f1ede4;background:rgba(8,10,11,.88);border:1px solid rgba(226,179,107,.6);border-radius:6px;opacity:0;transition:opacity .4s}#dc-note.on{opacity:1}body.big #dc-note,body.tv #dc-note{font-size:18px}
#dc-skip{position:fixed;right:calc(env(safe-area-inset-right) + 14px);bottom:calc(env(safe-area-inset-bottom) + 10px);z-index:7;display:none;align-items:center;gap:8px;padding:8px 12px;border:1px solid rgba(255,255,255,.22);border-radius:99px;background:rgba(0,0,0,.45);color:#cfcabf;font:600 10px/1 sans-serif;letter-spacing:.2em;opacity:.35;transition:opacity .3s;touch-action:none;user-select:none;-webkit-user-select:none}
#dc-skip.on{display:flex}#dc-skip.hot{opacity:1}#dc-skip i{display:block;width:46px;height:3px;background:rgba(255,255,255,.18);border-radius:2px;overflow:hidden}#dc-skip i u{display:block;height:100%;width:100%;background:#e2b36b;transform-origin:left;transform:scaleX(0)}
.dc-choice{align-items:center;justify-content:center;gap:10px;background:rgba(4,6,7,.62)!important;pointer-events:auto}
.dc-choice .q{font-family:var(--serif,Georgia,serif);font-size:clamp(16px,3vw,24px);color:#e9e6df;text-align:center;max-width:min(84vw,640px);line-height:1.4;margin-bottom:6px;white-space:pre-wrap}
.dc-choice .o{display:flex;flex-direction:column;gap:8px;width:min(86vw,520px)}
.dc-choice button{pointer-events:auto;text-align:left;padding:12px 16px;border:1px solid rgba(255,255,255,.22);background:rgba(0,0,0,.5);color:#e9e6df;font-size:14px;line-height:1.35;border-radius:4px}
.dc-choice button small{display:block;color:#9b968b;font-size:11px;margin-top:3px}.dc-choice button:disabled{opacity:.6}
.dc-choice .tm{height:3px;width:min(86vw,520px);background:rgba(255,255,255,.14)}.dc-choice .tm u{display:block;height:100%;background:#e2b36b;transform-origin:left}
.dc-choice .w{font-size:11px;letter-spacing:.2em;color:#9b968b}
.dc-choice.clear{background:linear-gradient(rgba(4,6,7,0) 52%,rgba(4,6,7,.84) 74%)!important;-webkit-backdrop-filter:none;backdrop-filter:none;justify-content:flex-end;gap:7px;padding:0 16px calc(env(safe-area-inset-bottom) + 14px)}.dc-choice.clear .q{font-size:clamp(13px,2.1vw,18px);max-width:min(92vw,760px);margin-bottom:2px;text-shadow:0 1px 3px #000}.dc-choice.clear .o{width:min(92vw,720px)}.dc-choice.clear button{background:rgba(0,0,0,.66)}
@media (orientation:landscape){.dc-choice.clear .o.few{flex-direction:row}.dc-choice.clear .o.few button{flex:1 1 0}
.dc-choice.clear.sdl,.dc-choice.clear.sdr{justify-content:center;align-items:flex-start;background:linear-gradient(90deg,rgba(4,6,7,.8) 10%,rgba(4,6,7,0) 48%)!important;padding:0 calc(env(safe-area-inset-right) + 28px) 0 calc(env(safe-area-inset-left) + 28px)}.dc-choice.clear.sdr{align-items:flex-end;background:linear-gradient(-90deg,rgba(4,6,7,.8) 10%,rgba(4,6,7,0) 48%)!important}
.dc-choice.clear.sdl .q,.dc-choice.clear.sdr .q{text-align:left;width:min(36vw,340px)}.dc-choice.clear.sdl .o,.dc-choice.clear.sdr .o,.dc-choice.clear.sdl .tm,.dc-choice.clear.sdr .tm{width:min(36vw,340px)}.dc-choice.clear.sdl .o.few,.dc-choice.clear.sdr .o.few{flex-direction:column}.dc-choice.clear.sdl .o.few button,.dc-choice.clear.sdr .o.few button{flex:none}}
.dc-name{position:fixed;left:0;top:0;z-index:3;pointer-events:none;font:600 10px/1 sans-serif;letter-spacing:.18em;color:#e2dccb;text-shadow:0 1px 2px #000;white-space:nowrap;will-change:transform}
@media (prefers-reduced-motion:reduce){.dc-bar{transition:none}}`;
const EASE = { lin: (u) => u, in: (u) => u * u, out: (u) => u * (2 - u), io: (u) => u * u * (3 - 2 * u), io2: (u) => u * u * u * (u * (u * 6 - 15) + 10) };
export const ease = (n, u) => (EASE[n] || EASE.io)(u);
const mk = (tag, id, cls, html) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class Cine {
  constructor(D) {
    this.D = D; this.raid = D.raid; this.els = []; this.on = false; this.ui = false;
    // camera: where it is, what it looks at, and what is moving each of them (ps / ls: null when held still)
    this.pos = new THREE.Vector3(); this.look = new THREE.Vector3(); this.fov = 60; this.roll = 0; this.ps = null; this.ls = null; this.fs = null; this.hh = 0; this.hhT = 0; this.trauma = 0; this.has = false;
    this.hbP = new THREE.Vector3(); this.hbQ = new THREE.Quaternion(); this.hbDur = 0.7;
    this.fade = { v: 0, a: 0, b: 0, t: 0, dur: 0, col: '#000' }; this.cap = { text: '', who: '', t: 0, dur: 0, type: 0, n: -1 }; this.card = null; this.skipHeld = 0; this.skipKey = false; this.skipBtn = false; this.skipShow = 0; this.choice = null;
    this.walk = null; this.fly = null; this.names = [];
  }
  // ---- DOM (built the first time anything needs it; removed with the raid)
  _ui() {
    if (this.ui) return; this.ui = true; let st = document.getElementById('dc-css'); if (!st) { st = mk('style', 'dc-css'); st.textContent = CSS; document.head.appendChild(st); }
    const add = (e) => { document.body.appendChild(e); this.els.push(e); return e; };
    add(mk('div', '', 'dc-bar t')); add(mk('div', '', 'dc-bar b')); this.eFade = add(mk('div', 'dc-fade')); this.eCap = add(mk('div', 'dc-cap')); this.eCard = add(mk('div', 'dc-card', '', '<div class="t"></div><div class="s"></div>'));
    const sk = this.eSkip = add(mk('div', 'dc-skip', '', '<span>HOLD TO SKIP</span><i><u></u></i>')); this.eSkipBar = sk.querySelector('u');
    const dn = (e) => { this.skipBtn = true; e.preventDefault(); }, up = () => { this.skipBtn = false; };
    sk.addEventListener('pointerdown', dn); sk.addEventListener('pointerup', up); sk.addEventListener('pointercancel', up); sk.addEventListener('pointerleave', up);
    this._kd = (e) => { if (!this.on) return; if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyX') { this.skipKey = true; e.preventDefault(); } this.skipShow = 4; }; this._ku = (e) => { if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyX') this.skipKey = false; };
    this._pd = () => { if (this.on) this.skipShow = 4; };
    window.addEventListener('keydown', this._kd); window.addEventListener('keyup', this._ku); window.addEventListener('pointerdown', this._pd, true);
  }
  get calm() { const s = this.raid.app.save; return !!(s && s.data.settings.calm) || !!this.raid.gfx.calm; }

  // ---- cutscene mode on and off
  begin(cs) {
    const R = this.raid, p = R.player, cam = R.gfx.camera; this._ui(); this.on = true; this.cs = cs; document.body.classList.add('dcine'); this.eSkip.classList.toggle('on', cs.skippable !== false); this.skipHeld = 0; this.skipKey = this.skipBtn = false; this.skipShow = 3;
    R.hud.closePanels(); if (p.hidden) R.x.leave(); p.cancelAction(); if (p.grabbed) { const T = p.grabbed; if (T._release && !T.puppet) T._release(true); p.grabbed = null; p.dropped(); } if (p.caged) { p.caged = null; p.pos.y = R.world.floorAt(p.pos.x, p.pos.z, 0); }
    p.cine = true; p.speedNow = 0; p.aimT = 0; const I = R.input; I.toggles.aim = I.toggles.sprint = false; I.held = {}; I.move.x = I.move.y = 0;
    // the camera starts exactly where the gameplay camera is, so a script that only pushes in, or one whose first cut comes a beat later, never jumps
    this.pos.copy(cam.position); cam.getWorldDirection(_a); this.look.copy(cam.position).addScaledVector(_a, 12); this.fov = cam.fov; this.roll = 0; this.ps = this.ls = this.fs = null; this.hh = 0; this.has = true; this.walk = null;
    this.keepYaw = p.camYaw; this.keepPitch = p.camPitch; R.handT = 0; this.D.handT = 0;
  }
  end(cs, o = {}) {
    if (!this.on) return; const R = this.raid, p = R.player, cam = R.gfx.camera; this.on = false; this.cs = null; document.body.classList.remove('dcine'); this.eSkip.classList.remove('on', 'hot'); this.skipKey = this.skipBtn = false; this.walk = null;
    p.cine = false; this.setCap(''); this.setCard(null, true);
    if (this.fade.b > 0 && !cs.keepFade) this.setFade('clear', o.cut ? 0 : 0.6);
    // hand the view back: remember the last shot, point the runner's own camera the way the shot was looking (or at what the script names), and let player._camera ease across
    this.hbP.copy(cam.position); this.hbQ.copy(cam.quaternion); const dur = o.cut ? 0 : (cs.handback ?? 0.7); this.hbDur = dur; this.D.handT = this.has ? dur : 0;
    if (cs.face !== undefined && cs.face !== null && this.D.pt(cs.face, _a)) { const dx = _a.x - p.pos.x, dz = _a.z - p.pos.z, d = Math.hypot(dx, dz); if (d > 0.5) { p.camYaw = Math.atan2(dx, dz); p.camPitch = THREE.MathUtils.clamp(Math.atan2(_a.y - (p.pos.y + 1.6), d), -0.6, 0.9); } }
    else if (cs.keepLook) { p.camYaw = this.keepYaw; p.camPitch = this.keepPitch; }
    else { cam.getWorldDirection(_a); if (Math.hypot(_a.x, _a.z) > 0.05) p.camYaw = Math.atan2(_a.x, _a.z); p.camPitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(_a.y, -1, 1)), -0.5, 0.6); }
    p.h.root.visible = true; p.camF = undefined; p.camSide = undefined; R.input.pressed = {}; this.has = false; this.trauma = 0; this.hh = 0;
  }
  // player._camera calls this for a few frames after a cutscene: cam already holds the gameplay pose, blend from the last shot toward it
  handBack(cam, dt) {
    const D = this.D, k = this.hbDur > 0 ? Math.max(0, D.handT / this.hbDur) : 0, e = k * k * (3 - 2 * k); D.handT = Math.max(0, D.handT - dt);
    if (e > 0.0005) { cam.position.lerp(this.hbP, e); cam.quaternion.slerp(this.hbQ, e); this.raid.player.h.root.visible = true; }
  }
  // the body while a cutscene has it: stands (or walks where the script sends it), takes no input but pause
  lockedPlayer(p, dt, input) {
    const R = this.raid, W = R.world, h = p.h; for (const k in input.pressed) if (k !== 'pause') input.pressed[k] = false; input.move.x = input.move.y = 0;
    let sp = 0; const w = this.walk;
    if (w) { const wp = w.path[w.i]; const dx = wp.x - p.pos.x, dz = wp.z - p.pos.z, d = Math.hypot(dx, dz); if (d < 0.35) { if (++w.i >= w.path.length) { this.walk = null; } } else { sp = Math.min(w.sp, d / Math.max(dt, 1e-3)); p.pos.x += dx / d * sp * dt; p.pos.z += dz / d * sp * dt; let dy = Math.atan2(dx, dz) - h.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); h.yaw += dy * Math.min(1, dt * 9); W.collide(p.pos, h.radius, p.pos.y, 1.75); } }
    const fy = W.floorAt(p.pos.x, p.pos.z, p.pos.y); if (p.pos.y > fy) p.pos.y = Math.max(fy, p.pos.y - 12 * dt); else p.pos.y = fy;
    p.speedNow = sp; h.speed += (sp - h.speed) * Math.min(1, dt * 10); if (h.speed < 0.05) h.speed = 0; h.sprint = sp > 5.4; h.aiming = false; h.alert = false; h.reloading = false; h.crouch = p.crouch; h.downed = !!p.downed; h.reverse = false; h.update(dt);
    p.indoor = W.isIndoor(p.pos.x, p.pos.z); p.hurtT = Math.max(0, p.hurtT - dt * 0.9); p.aimT = 0;
    this.camera(dt);
  }
  walkPlayer(to, sp, inst) { const R = this.raid, p = R.player, W = R.world; if (inst) { const f = W.nearestFree(to.x, to.z) || [to.x, to.z]; p.pos.x = f[0]; p.pos.z = f[1]; p.pos.y = W.floorAt(f[0], f[1], 0); this.walk = null; return; } const f = W.nearestFree(to.x, to.z) || [to.x, to.z]; const path = W.findPath(p.pos.x, p.pos.z, f[0], f[1], 6000) || [{ x: f[0], z: f[1] }]; this.walk = { path, i: 0, sp, to: { x: f[0], z: f[1] } }; }

  // ---- the scripted camera
  cut(pos, look, fov) { this.pos.copy(pos); this.look.copy(look); if (fov) { this.fov = fov; this.fs = null; } this.ps = this.ls = null; this.roll = 0; }
  move(pos, look, fov, dur, e) { if (pos) this.ps = dur > 0 ? { k: 'lerp', a: this.pos.clone(), b: pos.clone(), t: 0, dur, ease: e } : (this.pos.copy(pos), null); if (look) this.ls = dur > 0 ? { k: 'lerp', a: this.look.clone(), b: look.clone(), t: 0, dur, ease: e } : (this.look.copy(look), null); if (fov) { if (dur > 0) this.fs = { a: this.fov, b: fov, t: 0, dur, ease: e }; else { this.fov = fov; this.fs = null; } } }
  orbit(ref, r, h, a0, a1, dur, e, h1) { this.ps = { k: 'orbit', c: ref, r, h, h1: h1 ?? h, a0, a1, t: 0, dur: Math.max(0.001, dur), ease: e || 'lin' }; this.ls = { k: 'ref', ref, lag: 0, off: 0 }; }
  follow(ref, off, local, lag) { this.ps = { k: 'follow', ref, off: off.clone(), local: !!local, lag: lag ?? 4, first: true }; }
  track(ref, lag, up) { this.ls = { k: 'ref', ref, lag: lag ?? 0, off: up || 0, first: true }; }
  push(by, dur, e) { _a.subVectors(this.look, this.pos).normalize(); this.ps = { k: 'lerp', a: this.pos.clone(), b: this.pos.clone().addScaledVector(_a, by), t: 0, dur: Math.max(0.001, dur), ease: e || 'out' }; }
  // finish every move in progress (a skip): the camera stands where its moves would have ended
  settle() { const P = this.ps, L = this.ls, F = this.fs; if (P && P.k !== 'follow') { P.t = P.dur; this._pos(0); if (P.k === 'lerp') this.ps = null; } if (L && L.k === 'lerp') { this.look.copy(L.b); this.ls = null; } if (F) { this.fov = F.b; this.fs = null; } }
  _pos(dt) {
    const P = this.ps, D = this.D; if (!P) return; if (P.k === 'follow') { if (!D.pt(P.ref, _c)) return; if (P.local) { const y = D.yawOf(P.ref), s = Math.sin(y), c = Math.cos(y); _b.set(_c.x + P.off.x * c + P.off.z * s, _c.y + P.off.y, _c.z - P.off.x * s + P.off.z * c); } else _b.copy(_c).add(P.off); if (P.first || !(P.lag > 0)) { this.pos.copy(_b); P.first = false; } else this.pos.lerp(_b, 1 - Math.exp(-dt * P.lag)); return; }
    P.t += dt; const u = Math.min(1, P.t / P.dur), e = ease(P.ease, u);
    if (P.k === 'lerp') { this.pos.lerpVectors(P.a, P.b, e); if (u >= 1) this.ps = null; }
    else if (P.k === 'orbit') { if (!D.pt(P.c, _c)) return; const a = P.a0 + (P.a1 - P.a0) * e; this.pos.set(_c.x + Math.sin(a) * P.r, Math.max(0.3, _c.y + P.h + (P.h1 - P.h) * e), _c.z + Math.cos(a) * P.r); }
  }
  camera(dt) {
    const R = this.raid, cam = R.gfx.camera; if (!this.has) return;
    if (this.fly) this._fly(dt); else {
      this._pos(dt);
      const L = this.ls; if (L) { if (L.k === 'lerp') { L.t += dt; const u = Math.min(1, L.t / L.dur); this.look.lerpVectors(L.a, L.b, ease(L.ease, u)); if (u >= 1) this.ls = null; } else if (this.D.pt(L.ref, _c)) { _c.y += L.off; if (L.first || !(L.lag > 0)) { this.look.copy(_c); L.first = false; } else this.look.lerp(_c, 1 - Math.exp(-dt * L.lag)); } }
      const F = this.fs; if (F) { F.t += dt; const u = Math.min(1, F.t / F.dur); this.fov = F.a + (F.b - F.a) * ease(F.ease, u); if (u >= 1) this.fs = null; }
    }
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
    cam.position.copy(this.pos); cam.up.set(0, 1, 0); _a.copy(this.look);
    // handheld: a slow wander of the aim, plus whatever a blast has added (both far smaller with the calm setting; nothing here is faster than a breath)
    this.trauma = Math.max(0, this.trauma - dt * 0.9); const amp = (this.hh + this.trauma * this.trauma * 0.9) * (this.calm ? 0.2 : 1);
    if (amp > 0) { this.hhT += dt; const t = this.hhT, d = Math.max(4, _a.distanceTo(this.pos)) * 0.012 * amp; _a.x += (Math.sin(t * 1.31) + Math.sin(t * 2.9 + 1.7) * 0.5) * d; _a.y += (Math.sin(t * 1.73 + 0.6) + Math.sin(t * 3.3) * 0.5) * d; _a.z += (Math.sin(t * 1.13 + 2.2) + Math.sin(t * 2.6 + 0.4) * 0.5) * d; }
    if (_a.distanceToSquared(this.pos) < 1e-4) _a.z += 0.1;
    cam.rotation.set(0, 0, 0); cam.lookAt(_a); if (this.roll || amp > 0) cam.rotateZ(this.roll + (amp > 0 ? Math.sin(this.hhT * 0.9) * 0.006 * amp : 0));
    cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); // (the same refresh player._camera does: name tags and the HUD project through it this frame)
    cam.getWorldDirection(_b); R.audio.setListener(cam.position, Math.atan2(_b.x, _b.z) + Math.PI);
    const p = R.player; if (!this.fly) p.h.root.visible = !(this.cs && this.cs.hidePlayer) && !p.takenBy && cam.position.distanceToSquared(_c.set(p.pos.x, p.pos.y + 1.2, p.pos.z)) > 0.6;
  }
  // dev: fly the camera to compose a shot (stick or WASD to move, look to turn, crouch/sprint down/up)
  _fly(dt) { const I = this.raid.input, f = this.fly; f.yaw -= I.lookX; f.pitch = THREE.MathUtils.clamp(f.pitch - I.lookY, -1.5, 1.5); const sp = (I.keys.ShiftLeft ? 40 : 12) * dt, fx = Math.sin(f.yaw) * Math.cos(f.pitch), fy = Math.sin(f.pitch), fz = Math.cos(f.yaw) * Math.cos(f.pitch), k = I.keys; const mx = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0), mz = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0), my = (k.KeyE ? 1 : 0) - (k.KeyQ ? 1 : 0);
    this.pos.x += (fx * mz - Math.cos(f.yaw) * mx) * sp; this.pos.y += (fy * mz + my) * sp; this.pos.z += (fz * mz + Math.sin(f.yaw) * mx) * sp; this.look.set(this.pos.x + fx * 20, this.pos.y + fy * 20, this.pos.z + fz * 20); }

  // ---- text and veils
  setCap(text, who, dur, type) { this._ui(); const c = this.cap; c.text = text || ''; c.who = who || ''; c.t = 0; c.dur = dur || 0; c.type = type && text ? Math.max(0.2, Math.min(4, text.length / 38)) : 0; c.n = -1; if (!text) this.eCap.classList.remove('on'); else { this._capDraw(c.type ? 0 : text.length); this.eCap.classList.add('on'); } }
  _capDraw(n) { const c = this.cap; if (n === c.n) return; c.n = n; this.eCap.innerHTML = (c.who ? '<b>' + esc(c.who) + '</b>' : '') + esc(c.text.slice(0, n)); }
  setCard(o, inst) { this._ui(); if (!o) { if (this.card && !inst) { this.card.t = Math.max(this.card.t, this.card.dur - this.card.out); return; } this.card = null; this.eCard.style.opacity = 0; return; } const tin = o.in ?? 0.8, out = o.out ?? 0.8, hold = o.t ?? 3.5; this.card = { t: 0, in: tin, out, dur: tin + hold + out, veil: o.veil !== false }; this.eCard.querySelector('.t').textContent = o.title || ''; this.eCard.querySelector('.s').textContent = o.sub || ''; this.eCard.style.background = o.veil === false ? 'transparent' : '#000'; return this.card.dur; }
  setFade(to, dur) { this._ui(); const f = this.fade; if (to === 'white') f.col = '#e9e6dc'; else if (to === 'black') f.col = '#000'; f.a = f.v; f.b = to === 'clear' ? 0 : to === 'white' && this.calm ? 0.7 : 1; f.t = 0; f.dur = to === 'white' ? Math.max(0.3, dur) : dur; /* (a white-out never arrives faster than a third of a second: a veil, not a flash) */ this.eFade.style.background = f.col; if (!(f.dur > 0)) { f.v = f.b; this.eFade.style.opacity = f.v; } }
  // a word about the game itself, not the story: over everything, in a cutscene too (where the HUD and its toasts are hidden), for as long as it takes to read
  notice(t, dur) { this._ui(); let e = this.eNote; if (!e || !e.isConnected) { e = this.eNote = mk('div', 'dc-note'); document.body.appendChild(e); this.els.push(e); } e.textContent = t; e.classList.add('on'); this.noteT = dur || 8; }
  // ---- the choice panel (a HUD panel, so the pad's menu navigation works on it as on any other)
  showChoice(def, pick, ro, secs) {
    this._ui(); const R = this.raid, hud = R.hud; this.hideChoice(); if (!ro) hud.closePanels();
    const el = mk('div', '', 'panel glass dc-choice' + (def.clear ? ' clear' : '') + (def.clear && def.side ? def.side === 'right' ? ' sdr' : ' sdl' : '')); /* (clear: at the foot of the screen, no veil over the people being chosen about; side: down one side instead, on a screen that is wide) */ el.innerHTML = `<div class="q">${esc(def.prompt || '')}</div><div class="o${def.options.length < 4 ? ' few' : ''}">${def.options.map((o, i) => `<button class="x" data-i="${i}"${ro ? ' disabled' : ''}>${esc(o.text || o.id)}${o.hint ? '<small>' + esc(o.hint) + '</small>' : ''}</button>`).join('')}</div>${secs > 0 ? '<div class="tm"><u></u></div>' : ''}${ro ? '<div class="w">THE HOST IS CHOOSING</div>' : ''}`;
    hud.ui.appendChild(el); const C = this.choice = { el, def, pick, ro, bar: el.querySelector('.tm u') };
    if (!ro) { for (const b of el.querySelectorAll('button')) b.onclick = () => { if (this.choice === C) pick(+b.dataset.i); }; hud.panel = { el, kind: 'choice' }; R.uiOpen = true; const I = R.input; I.move.x = I.move.y = 0; I.held = {}; if (document.pointerLockElement) document.exitPointerLock();
      C.kd = (e) => { const n = e.code && /^(Digit|Numpad)[1-9]$/.test(e.code) ? +e.code.slice(-1) - 1 : -1; if (n >= 0 && n < def.options.length && this.choice === C) pick(n); }; window.addEventListener('keydown', C.kd); }
  }
  hideChoice() { const C = this.choice; if (!C) return; this.choice = null; if (C.kd) window.removeEventListener('keydown', C.kd); const hud = this.raid.hud; if (hud.panel && hud.panel.el === C.el) { hud.panel = null; C.el.remove(); this.raid.uiOpen = false; } else C.el.remove(); }
  // a name over a scripted person's head, only when the runner is close (the director hands over a short list each frame)
  name(i, text, x, y, z) { const cam = this.raid.gfx.camera; let e = this.names[i]; if (!e) { this._ui(); e = this.names[i] = mk('div', '', 'dc-name'); document.body.appendChild(e); this.els.push(e); e._t = ''; } if (text === null) { if (e._on) { e.style.display = 'none'; e._on = false; } return; }
    _a.set(x, y, z).applyMatrix4(cam.matrixWorldInverse); if (_a.z > -0.3) { if (e._on) { e.style.display = 'none'; e._on = false; } return; } _a.applyMatrix4(cam.projectionMatrix); if (e._t !== text) { e.textContent = e._t = text; } { const sx = (_a.x * 0.5 + 0.5) * window.innerWidth, sy = (-_a.y * 0.5 + 0.5) * window.innerHeight, v = this.D.fit && this.D.fit.covers(sx, sy, text.length * 4.6) ? 'hidden' : ''; if (e._v !== v) e.style.visibility = e._v = v; } /* (a name does not lie across a panel) */ if (!e._on) { e.style.display = ''; e._on = true; } const nx = (_a.x * 0.5 + 0.5) * window.innerWidth; let ny = (-_a.y * 0.5 + 0.5) * window.innerHeight; for (let j = 0, tries = 0; j < i && tries < 12; j++) { const q = this.names[j]; if (q._on && q._v !== 'hidden' && Math.abs(q._x - nx) < (q._t.length + text.length) * 4.6 && Math.abs(q._y - ny) < 14) { ny = q._y - 14.5; j = -1; tries++; } } /* (people standing together: their names stack, they do not lie on each other; upwards only, half a pixel clear so that rounding cannot find the same name again, and never more than twelve times) */ e._x = nx; e._y = ny; e.style.transform = `translate(${nx.toFixed(1)}px,${ny.toFixed(1)}px) translate(-50%,-100%)`; }

  // every frame, on the director's (unscaled) clock
  update(dt) {
    if (!this.ui) return;
    const f = this.fade; if (f.dur > 0 && f.t < f.dur) { f.t = Math.min(f.dur, f.t + dt); f.v = f.a + (f.b - f.a) * (f.t / f.dur); this.eFade.style.opacity = f.v.toFixed(3); }
    const c = this.cap; if (c.text) { c.t += dt; if (c.type) this._capDraw(Math.min(c.text.length, Math.ceil(c.text.length * c.t / c.type))); if (c.dur > 0 && c.t > c.dur) this.setCap(''); }
    if (this.noteT > 0 && (this.noteT -= dt) <= 0 && this.eNote) this.eNote.classList.remove('on');
    const k = this.card; if (k) { k.t += dt; const o = k.t < k.in ? k.t / k.in : k.t > k.dur - k.out ? Math.max(0, (k.dur - k.t) / k.out) : 1; this.eCard.style.opacity = o.toFixed(3); if (k.t >= k.dur) { this.card = null; this.eCard.style.opacity = 0; } }
    const C = this.choice; if (C && !C.ro) { const hud = this.raid.hud; if (!hud.panel || hud.panel.el !== C.el) { if (hud.panel) hud.closePanels(); if (!C.el.isConnected) hud.ui.appendChild(C.el); hud.panel = { el: C.el, kind: 'choice' }; this.raid.uiOpen = true; } } // (a pause closed it: put it back, the question still stands)
    if (this.on) { // hold to skip: a key, the on-screen button, or a pad's A / B
      let pad = false; const P = this.raid.app.pad, g = P && P.get && P.get(); if (g) pad = !!((g.buttons[0] && g.buttons[0].pressed) || (g.buttons[1] && g.buttons[1].pressed)); if (pad) this.skipShow = 4;
      const held = (this.skipKey || this.skipBtn || pad) && this.cs && this.cs.skippable !== false && !this.choice; this.skipHeld = held ? this.skipHeld + dt : Math.max(0, this.skipHeld - dt * 3); this.skipShow = Math.max(0, this.skipShow - dt);
      this.eSkip.classList.toggle('hot', this.skipShow > 0 || this.skipHeld > 0); this.eSkipBar.style.transform = `scaleX(${Math.min(1, this.skipHeld / 0.8).toFixed(3)})`;
      if (this.skipHeld >= 0.8) { this.skipHeld = 0; this.skipKey = this.skipBtn = false; this.D.wantSkip(); }
    }
  }
  dispose() {
    if (this.on && this.cs) this.end(this.cs, { cut: true }); this.raid.player.cine = false; this.hideChoice(); document.body.classList.remove('dcine');
    if (this.ui) { window.removeEventListener('keydown', this._kd); window.removeEventListener('keyup', this._ku); window.removeEventListener('pointerdown', this._pd, true); }
    for (const e of this.els) e.remove(); this.els = []; this.names = []; this.ui = false; this.has = false; this.fly = null;
  }
}

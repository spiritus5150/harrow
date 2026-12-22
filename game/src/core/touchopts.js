// Touch and accessibility options: everything in save.data.settings that changes how the glass is played rather than how the
// game looks. The touch layout (moved and resized buttons, a placed stick, left-handed mirror, opacity) and its editor; aim
// assist for the looking thumb; auto-fire; gyro aiming; and the body classes for large HUD text, the colour-blind palette and
// reduced shake and flash. One instance, made after the HUD (it positions the HUD's buttons); app.applySettings() calls apply().
import * as THREE from 'three';
import { assistK, assistSlow } from './gamepad.js';

export const BTN = { 'b-fire': 'FIRE', 'b-fire2': 'FIRE (LEFT)', 'b-aim': 'AIM', 'b-reload': 'RELOAD', 'b-crouch': 'CROUCH', 'b-sprint': 'RUN', 'b-swap': 'SWAP', 'b-heal': 'MED', 'b-gadget': 'THROW', 'b-gsel': 'NEXT', 'b-ping': 'PING', 'b-hail': 'HAIL', 'b-hide': 'HIDE', 'b-interact': 'USE', 'b-bag': 'PACK', 'b-pause': 'PAUSE', stick: 'STICK' };
export const S_MIN = 0.6, S_MAX = 1.8, DWELL = 0.2;
const CB = { ex: '#56b4e9', bad: '#ff6ec7', obj: '#e2b36b', hunt: '#ff6ec7' }; // sky blue, magenta and amber stay apart with red-green colour blindness
const DEG = Math.PI / 180, clamp = (v, a, b) => (b < a ? (a + b) / 2 : Math.max(a, Math.min(b, v)));
const _d = new THREE.Vector3(), _hit = {};

export class TouchOpts {
  constructor(app) {
    this.app = app; this.sig = ''; this.afT = 0; this.afWho = null; this.af = false; this.gx = 0; this.gy = 0; this.gLive = false; this.gOn = false; this.gAsked = false; this.gT = 0; this.ed = null;
    this.probe = document.createElement('div'); this.probe.id = 'safeprobe'; document.body.appendChild(this.probe);
    let rt = 0; const again = () => { clearTimeout(rt); rt = setTimeout(() => { this.sig = ''; this.layout(); if (this.ed) this.ed.redraw(); }, 120); }; window.addEventListener('resize', again); window.addEventListener('orientationchange', () => setTimeout(again, 250));
    // iOS hands out motion data only when asked from inside a touch, once per page load: ask on the first one if gyro aiming is on
    const first = () => { if (this.S.gyro) this.gyroAsk(); }; for (const ev of ['touchend', 'click']) window.addEventListener(ev, first, { passive: true, capture: true });
    this._motion = (e) => this.motion(e);
  }
  get S() { return this.app.save.data.settings; }

  apply() {
    const s = this.S, cl = document.body.classList, I = this.app.input, op = clamp(+s.touchOp || 1, 0.3, 1);
    cl.toggle('big', s.textSize === 1); cl.toggle('cb', !!s.cb); cl.toggle('calm', !!s.calm); cl.toggle('lefty', !!s.lefty); cl.toggle('tbo', op < 0.999); document.body.style.setProperty('--tbo', op);
    this.app.pal = s.cb ? CB : null; this.app.gfx.calm = !!s.calm; I.hold.crouch = !!s.holdCrouch; I.hold.aim = !!s.holdAim; I.lefty = !!s.lefty;
    if (!s.gyro) this.gyroStop();
    this.layout();
  }

  // ---------------------------------------------------------------- layout
  safe() { const r = this.probe.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height, m: Math.max(1, Math.min(r.width, r.height)) }; }
  els() { const o = {}; for (const id in BTN) if (id !== 'stick') { const el = document.getElementById(id); if (el) o[id] = el; } return o; }
  // where the stylesheet puts every button on this screen, measured with nothing of ours applied (and the hidden ones shown for the moment)
  measure() {
    const E = this.els(), cl = document.body.classList, out = {}; for (const id in E) { const st = E[id].style; st.left = st.top = st.right = st.bottom = st.transform = ''; }
    cl.add('lay-m'); for (const id in E) { const r = E[id].getBoundingClientRect(); out[id] = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, h: r.height }; } cl.remove('lay-m');
    const R = this.safe(); out.stick = { cx: R.l + R.w * 0.19, cy: R.t + R.h * 0.66, w: 120, h: 120 }; return out;
  }
  // every control's centre, size and scale in screen pixels for the saved layout: the stylesheet's place unless the player moved it,
  // mirrored for the left-handed, and always wholly inside the safe area
  resolve() {
    const s = this.S, L = s.layout || {}, R = this.safe(), D = this.measure(), out = {};
    for (const id in D) { const d = D[id], it = L[id]; let cx = d.cx, cy = d.cy, sc = 1;
      if (it) { sc = clamp(+it.s || 1, S_MIN, S_MAX); cx = it.ax ? R.r - it.dx * R.m : R.l + it.dx * R.m; cy = it.ay ? R.b - it.dy * R.m : R.t + it.dy * R.m; }
      if (s.lefty) cx = R.l + R.r - cx;
      const hw = d.w * sc / 2, hh = d.h * sc / 2; out[id] = { cx: clamp(cx, R.l + hw, R.r - hw), cy: clamp(cy, R.t + hh, R.b - hh), w: d.w, h: d.h, s: sc, custom: !!it }; }
    return out;
  }
  layout() {
    const s = this.S, I = this.app.input, L = s.layout || {}, sig = JSON.stringify(L) + (s.lefty ? 'L' : '') + window.innerWidth + 'x' + window.innerHeight + document.body.className.replace(/\b(pad|lay-m)\b/g, ''); if (sig === this.sig) return; this.sig = sig;
    const P = this.resolve(), E = this.els(), any = s.lefty || Object.keys(L).length > 0;
    for (const id in E) { const p = P[id], st = E[id].style; if (!any || (!p.custom && !s.lefty)) continue; // (measure() already cleared what was there)
      st.left = (p.cx - p.w / 2).toFixed(1) + 'px'; st.top = (p.cy - p.h / 2).toFixed(1) + 'px'; st.right = st.bottom = 'auto'; st.transform = p.s !== 1 ? `scale(${p.s})` : ''; }
    const k = P.stick, se = I.stickEl.style, ke = I.knobEl.style;
    if (k.custom) { I.stickFix = { x: k.cx, y: k.cy }; I.stickR = 58 * k.s; se.width = se.height = 120 * k.s + 'px'; se.margin = `${-60 * k.s}px 0 0 ${-60 * k.s}px`; ke.width = ke.height = 52 * k.s + 'px'; }
    else { I.stickFix = null; I.stickR = 58; se.width = se.height = se.margin = ke.width = ke.height = ''; }
    I.stickRest();
  }
  // the editor's pixels back to what is saved: only what was moved, measured from the nearer safe edge in short-sides, unmirrored
  store(G) {
    const s = this.S, R = this.safe(), L = {};
    for (const id in G) { const g = G[id]; if (!g.custom) continue; const cx = s.lefty ? R.l + R.r - g.cx : g.cx, ax = cx > (R.l + R.r) / 2 ? 1 : 0, ay = g.cy > (R.t + R.b) / 2 ? 1 : 0;
      L[id] = { ax, ay, dx: +((ax ? R.r - cx : cx - R.l) / R.m).toFixed(4), dy: +((ay ? R.b - g.cy : g.cy - R.t) / R.m).toFixed(4), s: +g.s.toFixed(3) }; }
    s.layout = L; this.app.save.save();
  }

  // ---------------------------------------------------------------- the "edit controls" screen
  edit(back) {
    const app = this.app, s = this.S, M = app.menus; document.body.classList.add('editing');
    const el = M.mount('panel edit', `<div class="ed-bar"><div class="ed-row"><span class="ed-sel"></span><button class="x" data-a="minus">−</button><button class="x" data-a="plus">+</button><button class="x pri" data-a="b">DONE</button></div>
      <div class="ed-row"><span>Opacity</span><input type="range" min="0.3" max="1" step="0.05" value="${clamp(+s.touchOp || 1, 0.3, 1)}" data-k="touchOp"><button class="x" data-a="mirror"></button><button class="x" data-a="reset">RESET TO DEFAULT</button></div></div><div class="ed-field"></div>`);
    const field = el.querySelector('.ed-field'), selEl = el.querySelector('.ed-sel'), mir = el.querySelector('[data-a=mirror]'); let G = {}, sel = null; const pts = new Map(); let drag = null, pinch = null;
    const paint = (id) => { const g = G[id], st = g.el.style, w = g.w * g.s, h = g.h * g.s; st.width = w + 'px'; st.height = h + 'px'; st.left = g.cx - w / 2 + 'px'; st.top = g.cy - h / 2 + 'px'; st.fontSize = Math.round(9 * Math.max(0.8, g.s)) + 'px'; };
    const info = () => { selEl.textContent = sel ? BTN[sel] + ' · ' + Math.round(G[sel].s * 100) + '%' : 'Drag a control to move it. Pinch, or − and +, to resize.'; mir.textContent = 'LEFT-HANDED: ' + (s.lefty ? 'ON' : 'OFF'); for (const id in G) G[id].el.classList.toggle('sel', id === sel); };
    const fit = (g) => { const R = this.safe(), hw = g.w * g.s / 2, hh = g.h * g.s / 2; g.cx = clamp(g.cx, R.l + hw, R.r - hw); g.cy = clamp(g.cy, R.t + hh, R.b - hh); };
    const redraw = () => { this.sig = ''; const P = this.resolve(); field.textContent = ''; G = {}; for (const id in P) { const d = document.createElement('div'); d.className = 'ed-b' + (id === 'stick' ? ' stick' : ''); d.dataset.id = id; d.textContent = id === 'stick' && !P[id].custom ? 'STICK · floats until placed' : BTN[id]; field.appendChild(d); G[id] = { ...P[id], el: d }; paint(id); } if (!G[sel]) sel = null; info(); this.layout(); };
    const size = (id, sc) => { const g = G[id]; g.s = clamp(sc, S_MIN, S_MAX); g.custom = true; fit(g); paint(id); info(); };
    el.addEventListener('pointerdown', (e) => { const b = e.target.closest('.ed-b'); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (b) { e.preventDefault(); sel = b.dataset.id; info(); }
      if (pts.size === 2 && sel) { const [a, c] = [...pts.values()]; pinch = { d: Math.max(20, Math.hypot(a.x - c.x, a.y - c.y)), s: G[sel].s }; drag = null; } else if (b && pts.size === 1) { const g = G[sel]; drag = { id: e.pointerId, ox: g.cx - e.clientX, oy: g.cy - e.clientY }; } });
    el.addEventListener('pointermove', (e) => { const p = pts.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY;
      if (pinch && pts.size >= 2 && sel) { const [a, c] = [...pts.values()]; size(sel, pinch.s * Math.hypot(a.x - c.x, a.y - c.y) / pinch.d); }
      else if (drag && drag.id === e.pointerId && sel) { const g = G[sel]; g.cx = e.clientX + drag.ox; g.cy = e.clientY + drag.oy; g.custom = true; fit(g); paint(sel); if (sel === 'stick') g.el.textContent = BTN.stick; } });
    const up = (e) => { if (!pts.delete(e.pointerId)) return; if (pts.size < 2) pinch = null; if (drag && drag.id === e.pointerId) drag = null; this.store(G); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    const done = () => { this.store(G); this.ed = null; document.body.classList.remove('editing'); this.sig = ''; this.apply(); back(); };
    M.click(el, '[data-a]', (b) => { const a = b.dataset.a;
      if (a === 'b') done(); else if (a === 'minus' || a === 'plus') { if (sel) { size(sel, G[sel].s + (a === 'plus' ? 0.1 : -0.1)); this.store(G); } else app.audio.play('ui_error'); }
      else if (a === 'mirror') { this.store(G); s.lefty = s.lefty ? 0 : 1; app.save.save(); this.apply(); redraw(); }
      else if (a === 'reset') { s.layout = {}; s.lefty = 0; s.touchOp = 1; app.save.save(); el.querySelector('input').value = 1; sel = null; this.apply(); redraw(); } }, 'ui_click');
    const op = el.querySelector('input'); op.oninput = () => { s.touchOp = parseFloat(op.value); this.apply(); }; op.onchange = () => app.save.save();
    this.ed = { el, redraw, get G() { return G; } }; redraw();
  }

  // ---------------------------------------------------------------- gyro
  // Asked from inside a touch (iOS insists). Where there is no sensor, or the answer is no, nothing happens and nothing is said.
  gyroAsk() {
    if (this.gOn || this.gAsked || typeof window.DeviceMotionEvent === 'undefined') return; this.gAsked = true; const on = () => { if (!this.gOn && this.S.gyro) { this.gOn = true; window.addEventListener('devicemotion', this._motion); } };
    try { const rq = window.DeviceMotionEvent.requestPermission; if (typeof rq === 'function') rq.call(window.DeviceMotionEvent).then((r) => { if (r === 'granted') on(); }, () => { this.gAsked = false; }); else on(); } catch (e) { /* no motion here */ } // (refused: stay quiet; asked outside a touch: try again at the next one)
  }
  gyroStop() { if (this.gOn) window.removeEventListener('devicemotion', this._motion); this.gOn = false; this.gAsked = false; this.gx = this.gy = 0; }
  // Turn rates about the device's own axes (alpha x, beta y, gamma z, degrees a second), swung into the screen's frame for
  // whichever way up the phone is held: about screen-up turns the view, about screen-right tips it.
  motion(e) {
    const r = e.rotationRate, t = e.timeStamp || performance.now(), dt = Math.min(0.05, Math.max(0.001, this.gT ? (t - this.gT) / 1000 : 0.016)); this.gT = t; if (!r || !this.gLive) return;
    const wx = r.alpha || 0, wy = r.beta || 0, o = window.screen && window.screen.orientation, a = ((((o && typeof o.angle === 'number' ? o.angle : +window.orientation || 0) % 360) + 360) % 360);
    let yaw = wy, pitch = wx; if (a === 90) { yaw = wx; pitch = -wy; } else if (a === 180) { yaw = -wy; pitch = -wx; } else if (a === 270) { yaw = -wx; pitch = wy; }
    const k = DEG * dt * clamp(+this.S.gyroSens || 1, 0.2, 2.5); if (Math.abs(yaw) > 0.6) this.gx -= yaw * k; if (Math.abs(pitch) > 0.6) this.gy -= pitch * k; // (below that it is the hand's tremor and the sensor's drift)
  }

  // ---------------------------------------------------------------- every frame, before the controller is read and the raid moves
  tick(dt) {
    const app = this.app, I = app.input, s = this.S, R = app.raid, p = R && R.player;
    if (this.ed && !this.ed.el.isConnected) { this.ed = null; document.body.classList.remove('editing'); this.sig = ''; this.apply(); } // (the editor was closed from outside)
    const live = app.mode === 'raid' && !!p && I.enabled && !I.padActive && !R.uiOpen && !R.over && !p.dead;
    // aim assist for the looking thumb: the same slow-down over a target as the controller's, and a lean toward it while aiming or firing
    const ak = live && I.lookTouch ? assistK(s) : 0; if (ak) this.assistTouch(dt, ak);
    this.gLive = live && this.gOn && (s.gyro === 2 || (s.gyro === 1 && (I.aim || !!I.held.fire))); if (this.gLive) { I.lookX += this.gx; I.lookY += this.gy; } this.gx = this.gy = 0;
    // auto-fire: the crosshair has rested on a hostile for a moment
    let on = false; if (live && s.autoFire && I.touch && !Object.keys(I.keys).some((k) => I.keys[k])) { const who = this.aimed(); if (who && who === this.afWho) this.afT += dt; else { this.afWho = who; this.afT = 0; } on = !!who && this.afT >= DWELL; } else { this.afWho = null; this.afT = 0; }
    this.afGap = (this.afGap || 0) - dt; // (a self-loader is squeezed at a steady pace, not as fast as the action cycles)
    if (on) { I.held.fire = true; this.af = true; if (p.weapon.def.auto || this.afGap <= 0) { I.pressed.fire = true; this.afGap = 0.3; } } else if (this.af) { this.af = false; if (!I.fireDown) { I.held.fire = false; I.pressed.fire = false; } }
  }
  assistTouch(dt, ak) { const I = this.app.input, T = this.app.pad && this.app.pad.target(); if (!T) return false; const fr = assistSlow(T.ang, ak); I.lookX *= fr; I.lookY *= fr; if (I.aim || I.held.fire) { const pull = Math.min(1, dt * 5) * Math.min(0.9, 0.4 * ak); I.lookX += T.ax * pull; I.lookY -= T.ay * pull; } return true; }
  // What a shot fired now would strike, if that is a hostile machine or AI person within the weapon's effective range. Players are
  // never looked at, nor anyone at truce or neutral, nor a tripod (a pistol only wakes it); a wall or the ground in the way is no target.
  aimed() {
    const R = this.app.raid, p = R.player, w = p.weapon; if (!w || w.mag <= 0 || p.reloadT > 0 || p.action || p.safe || p.hidden || p.downed || p.grabbed || p.caged) return null;
    const cam = R.gfx.camera, o = cam.position, near = (p.camDist || 0) + 0.4; cam.getWorldDirection(_d); let best = w.def.range, who = null;
    for (const v of R.rivals) { if (v.dead || v.caged || !v.hostile || v.remote || v.isPlayer) continue; const px = v.pos.x - o.x, pz = v.pos.z - o.z, dl = _d.x * _d.x + _d.z * _d.z; if (dl < 1e-6) continue; const t = (px * _d.x + pz * _d.z) / dl; if (t < near || t > best) continue;
      const cx = o.x + _d.x * t - v.pos.x, cz = o.z + _d.z * t - v.pos.z; if (cx * cx + cz * cz > 0.42 * 0.42) continue; const y = o.y + _d.y * t - v.pos.y; if (y < 0 || y > (v.crouch ? 1.25 : 1.8)) continue; best = t; who = v; }
    for (const D of R.drones) { if (D.dead) continue; const t = D.rayHit(o, _d, best); if (t > near) { best = t; who = D; } }
    if (!who) return null; if (_d.y < 0 && -o.y / _d.y < best - 0.2) return null;
    return R.world.raycast(o.x + _d.x * near, o.y + _d.y * near, o.z + _d.z * near, _d.x, _d.y, _d.z, best - near, _hit) < best - near - 0.2 ? null : who;
  }
}

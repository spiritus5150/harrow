// Controller support. A standard-mapping gamepad drives the same actions as touch and keyboard while playing, and
// moves a focus ring around whatever menu or panel is open. "TV mode" (bigger HUD, no touch buttons, screen kept
// awake) follows the controller unless the setting says otherwise.
import * as THREE from 'three';

const B = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
// in play: button -> action (LT and the sticks are handled apart)
// two buttons do one thing on a tap and another when held: [tap, held 0.4 s]. The tap is sent when the button comes up.
const HOLD = { [B.X]: ['reload', 'magcheck'], [B.BACK]: ['wounds', 'map'] }, HOLD_T = 0.4;
const PLAY = { [B.RT]: 'fire', [B.A]: 'interact', [B.B]: 'crouch', [B.Y]: 'swap', [B.LB]: 'gadget', [B.RB]: 'heal', [B.L3]: 'sprint', [B.R3]: 'hail', [B.UP]: 'ping', [B.DOWN]: 'gsel', [B.LEFT]: 'hide', [B.RIGHT]: 'bag', [B.START]: 'pause' };
export const PAD_HELP = 'Controller — left stick move (click to sprint), right stick look, LT aim, RT fire, A use (hold), B crouch, X reload (hold X to check the magazine), Y swap weapon, LB throw, RB medical (it picks the treatment), click the right stick for the call wheel, D-pad: up ping, down next throwable, left hide, right pack. Back (View) opens your wounds; hold it for the map, if you carry one. Start pauses. In menus: D-pad or stick to move, A select, B back, right stick scrolls.';
const _v = new THREE.Vector3(), _d = new THREE.Vector3(), _hit = {};
const dz = (v, d) => (Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d));
// aim assist strength for the setting's four steps (off, low, medium, high); medium is what "on" used to be
export const assistK = (s) => [0, 0.5, 1, 1.5][Math.max(0, Math.min(3, s.assist | 0))];
// how much of the stick's (or thumb's) turn is kept at this angle off the target: least dead on it, all of it at the cone's edge
export const assistSlow = (ang, k) => Math.max(0.25, 1 - 0.55 * (1 - ang / 0.15) * k);

export class Pad {
  constructor(app) {
    this.app = app; this.active = false; this.connected = false; this.prev = []; this.navT = 0; this.navDir = null; this.focus = null; this.lastPt = null; this.lock = null; this.tv = false; this.holdT = {};
    window.addEventListener('gamepadconnected', () => { this.seen = true; }); window.addEventListener('gamepaddisconnected', () => { this.seen = true; });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && this.lock === 'lost') this.lock = null; });
  }
  get() { let l = []; try { l = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) { return null; } let best = null; for (const g of l) { if (!g || g.connected === false || !g.buttons || g.buttons.length < 10) continue; if (g.mapping === 'standard') return g; best = best || g; } return best; }
  // 'auto' (default): TV mode whenever the controller is the thing in use
  applyTv() { const s = this.app.save.data.settings.tv || 0; const tv = s === 1 || (s === 0 && this.active); this.app.gfx.setTv(tv ? this.app.save.data.settings.tvRes | 0 : 0); if (tv !== this.tv) { this.tv = tv; document.body.classList.toggle('tv', tv); if (this.app.hud) this.app.hud.dirty = true; } }
  setActive(v) { if (v === this.active) return; this.active = v; document.body.classList.toggle('pad', v); this.app.input.padActive = v; if (!v) { this.setFocus(null); this.app.input.padAim = false; this.app.input.padMove = null; } this.applyTv(); if (this.app.hud) { this.app.hud._pr = null; this.app.hud.dirty = true; } }
  rumble(strong, ms) { if (!this.active) return; const g = this.get(), a = g && g.vibrationActuator; if (a && a.playEffect) { try { const p = a.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, strong * 0.6) }); if (p && p.catch) p.catch(() => {}); } catch (e) { /* not supported */ } } }
  // a controller means nobody is touching the glass: keep the screen from sleeping while it is in use
  wake() { const want = this.active && (this.app.mode === 'raid' || this.app.mode === 'paused'); if (want && !this.lock && navigator.wakeLock) { this.lock = 'asking'; navigator.wakeLock.request('screen').then((l) => { this.lock = l; l.addEventListener('release', () => { if (this.lock === l) this.lock = 'lost'; }); }, () => { this.lock = 'lost'; }); } else if (!want && this.lock && this.lock.release) { const l = this.lock; this.lock = null; l.release().catch(() => {}); } }

  poll(dt) {
    const app = this.app, I = app.input, g = this.get();
    if (!g) { if (this.connected) { this.connected = false; this.setActive(false); if (app.raid && app.mode === 'raid') app.pause(); } return; }
    if (!this.connected) { this.connected = true; this.prev = []; if (app.raid && app.mode === 'raid') app.raid.toast('Controller connected'); }
    const b = g.buttons.map((x) => !!(x && (x.pressed || x.value > 0.5))), ax = [0, 1, 2, 3].map((i) => g.axes[i] || 0);
    const busy = b.some(Boolean) || ax.some((v) => Math.abs(v) > 0.3);
    if (busy) { this.padAt = performance.now(); if (!this.active) { this.setActive(true); this.prev = b; return; } } // (the press that wakes it is not also an action)
    else if (this.active && I.lastTouch && I.lastTouch > (this.padAt || 0)) this.setActive(false);
    this.wake(); if (!this.active) { this.prev = b; return; }
    const hit = (i) => b[i] && !this.prev[i], rel = (i) => !b[i] && this.prev[i];
    const scope = this.scope();
    if (scope) { if (this.playing) this.release(); this.nav(scope, b, ax, hit, dt); }
    else if (app.mode === 'raid' && I.enabled) { this.setFocus(null); this.play(b, ax, hit, rel, dt); }
    else if (this.playing) this.release();
    this.prev = b;
  }
  release() { const I = this.app.input; this.playing = false; for (const i in HOLD) this.holdT[i] = -1; I.padMove = { x: 0, y: 0 }; I.padAim = false; for (const k in PLAY) I._release(PLAY[k]); }

  // ---------------------------------------------------------------- in play
  play(b, ax, hit, rel, dt) {
    const app = this.app, I = app.input, S = app.save.data.settings; this.playing = true;
    let mx = ax[0], my = ax[1]; const m = Math.hypot(mx, my), k = m < 0.18 ? 0 : Math.min(1, (m - 0.18) / 0.74) / m; I.padMove = { x: mx * k, y: my * k };
    if (m < 0.35 && this.sprinting) { this.sprinting = false; I.toggles.sprint = false; }
    I.padAim = b[B.LT];
    const rx = dz(ax[2], 0.14), ry = dz(ax[3], 0.14), curve = (v) => v * (0.35 + 0.65 * Math.abs(v));
    let fr = 1; const ak = assistK(S), T = ak ? this.target() : null;
    if (T) { fr = assistSlow(T.ang, ak); if (I.padAim && (rx || ry || m > 0.2)) { const pull = Math.min(1, dt * 5) * Math.min(0.9, 0.55 * ak); I.lookX += T.ax * pull; I.lookY -= T.ay * pull; } }
    const s = (I.sens || 1) * fr; I.lookX += curve(rx) * 2.9 * s * dt; I.lookY += curve(ry) * 1.9 * s * dt * (S.invertY ? -1 : 1);
    { const T = this.holdT, now = performance.now(); // (timed by the clock, not by frames: a slow frame must not turn a hold into a tap)
      for (const i in HOLD) { const h = HOLD[i]; if (b[+i]) { if (!this.prev[+i]) T[i] = now; else if (T[i] >= 0 && now - T[i] >= HOLD_T * 1000) { T[i] = -1; I._press(h[1]); I._release(h[1]); } } else if (this.prev[+i] && T[i] >= 0) { T[i] = -1; I._press(h[0]); I._release(h[0]); } } }
    for (const i in PLAY) { const a = PLAY[i]; if (hit(+i)) { I._press(a); if (a === 'sprint') this.sprinting = I.toggles.sprint; } else if (rel(+i)) I._release(a); }
  }
  // nearest hostile close to the crosshair, in view: slows the stick over them and, while aiming, leans toward them.
  // Machines and AI people only, and never one at truce: another player is never something the game helps you hit.
  target() {
    const R = this.app.raid; if (!R || !R.player || R.player.dead) return null; const cam = R.gfx.camera, list = []; let best = null;
    for (const v of R.rivals) if (!v.dead && !v.caged && !v.remote && !v.isPlayer && (v.hostile || (!v.truce && !v.ally))) list.push([v.pos, v.crouch ? 0.9 : 1.25]); for (const D of R.drones) if (!D.dead) list.push([D.pos, 0]);
    for (const [p, h] of list) { _v.set(p.x, p.y + h, p.z).applyMatrix4(cam.matrixWorldInverse); const z = -_v.z; if (z < 2 || z > 85) continue; const axn = Math.atan2(_v.x, z), ayn = Math.atan2(_v.y, z), ang = Math.hypot(axn, ayn); if (ang < 0.15 && (!best || ang < best.ang)) best = { ang, ax: axn, ay: ayn, p, h, z }; }
    if (!best) return null; const o = cam.position; _d.set(best.p.x - o.x, best.p.y + best.h - o.y, best.p.z - o.z); const len = _d.length(); _d.multiplyScalar(1 / len);
    return R.world.raycast(o.x, o.y, o.z, _d.x, _d.y, _d.z, len, _hit) < len - 1.2 ? null : best;
  }

  // ---------------------------------------------------------------- menus and panels
  scope() {
    const app = this.app, room = document.getElementById('room'); if (room && !room.classList.contains('hidden')) return room;
    if (app.mode === 'raid') return app.hud && app.hud.panel ? app.hud.panel.el : null;
    if (app.mode === 'loading' || app.mode === 'boot') return null; { const b = document.getElementById('boot'); if (b && !b.classList.contains('hidden')) return null; } // nothing under the loading screen takes a press
    return app.menus && app.menus.cur ? app.menus.cur : app.lobby && app.lobby.el && app.mode === 'lobby' ? app.lobby.el : null;
  }
  items(scope) { const out = []; const add = (el) => { if (el.disabled || el.closest('.hidden') || !el.getClientRects().length) return; const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return; out.push(el); }; scope.querySelectorAll('button, input, select, [data-pad]').forEach(add); const chip = document.getElementById('coop'); if (chip && scope !== document.getElementById('room') && (this.app.mode === 'title' || this.app.mode === 'hub')) add(chip); return out; }
  setFocus(el) { if (this.focus === el) return; if (this.focus) this.focus.classList.remove('padfocus'); this.focus = el; if (el) { el.classList.add('padfocus'); if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const r = el.getBoundingClientRect(); this.lastPt = [r.left + r.width / 2, r.top + r.height / 2]; } }
  scroller(el, scope) { for (let e = el; e && e !== document.body; e = e.parentElement) { if (e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e; if (e === scope) break; } for (const e of scope.querySelectorAll('*')) if (e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e; return null; }
  nav(scope, b, ax, hit, dt) {
    const app = this.app, list = this.items(scope);
    if (!this.focus || !list.includes(this.focus)) { // keep the ring where it was when a screen redraws itself
      let pick = null; if (this.lastPt && this.lastScope === scope.className) { let bd = 1e9; for (const el of list) { const r = el.getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - this.lastPt[0], r.top + r.height / 2 - this.lastPt[1]); if (d < bd) { bd = d; pick = el; } } }
      this.focus = null; this.setFocus(pick || list.find((el) => el.classList.contains('pri')) || list[0] || null); this.lastScope = scope.className; }
    // direction, with key-repeat
    const sx = Math.abs(ax[0]) > 0.55 ? Math.sign(ax[0]) : 0, sy = Math.abs(ax[1]) > 0.55 ? Math.sign(ax[1]) : 0;
    const dir = b[B.UP] || (sy < 0 && !sx) ? 'u' : b[B.DOWN] || (sy > 0 && !sx) ? 'd' : b[B.LEFT] || sx < 0 ? 'l' : b[B.RIGHT] || sx > 0 ? 'r' : null;
    if (dir !== this.navDir) { this.navDir = dir; this.navT = 0.36; if (dir) this.step(dir, list, scope); } else if (dir) { this.navT -= dt; if (this.navT <= 0) { this.navT = 0.12; this.step(dir, list, scope); } }
    const ry = dz(ax[3], 0.2); if (ry) { const sc = this.scroller(this.focus || scope, scope); if (sc) sc.scrollTop += ry * 700 * dt; }
    if (hit(B.A)) { const el = this.focus; if (!el) scope.click(); else if (el.tagName === 'INPUT' && el.type !== 'range') el.focus(); else el.click(); }
    else if (hit(B.B) || hit(B.START) || ((hit(B.BACK)) && app.mode === 'raid')) this.back(scope, list);
    else if (hit(B.Y)) { const dep = scope.querySelector('#dep'); if (dep) dep.click(); }
  }
  step(dir, list, scope) {
    const f = this.focus; if (!f) return; if (f.tagName === 'INPUT' && f.type === 'range' && (dir === 'l' || dir === 'r')) { const st = parseFloat(f.step) || 1, v = Math.max(parseFloat(f.min), Math.min(parseFloat(f.max), parseFloat(f.value) + (dir === 'r' ? st : -st) * 2)); f.value = v; f.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('change', { bubbles: true })); return; }
    const r0 = f.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2, vx = dir === 'l' ? -1 : dir === 'r' ? 1 : 0, vy = dir === 'u' ? -1 : dir === 'd' ? 1 : 0; let best = null, bs = 1e9;
    for (const el of list) { if (el === f) continue; const r = el.getBoundingClientRect(); // measure to the nearest point of the other control, so wide rows and small buttons both work
      const px = Math.max(r.left, Math.min(cx, r.right)), py = Math.max(r.top, Math.min(cy, r.bottom)); const ex = vx ? (vx > 0 ? r.left - r0.right : r0.left - r.right) : 0, ey = vy ? (vy > 0 ? r.top - r0.bottom : r0.top - r.bottom) : 0; const along = vx ? ex : ey; if (along < -2) continue;
      const across = vx ? Math.abs(py - cy) : Math.abs(px - cx); const s = Math.max(0, along) + across * 2.4; if (s < bs) { bs = s; best = el; } }
    if (!best) { const i = list.indexOf(f), n = list[i + (dir === 'd' || dir === 'r' ? 1 : -1)]; if (n) best = n; } // nothing that way: fall back to reading order, so a row of buttons also answers up and down
    if (best) { this.setFocus(best); this.app.audio.play('ui_click', { vol: 0.35 }); } else { const sc = this.scroller(f, scope); if (sc && vy) sc.scrollTop += vy * 120; }
  }
  back(scope, list) {
    const app = this.app; if (document.activeElement && document.activeElement.tagName === 'INPUT') document.activeElement.blur();
    const b = list.find((el) => /^(back|b|r|n|no|cancel)$/.test(el.dataset.a || '')) || list.find((el) => /^\s*(BACK|CLOSE|RESUME|CANCEL|NO|NOT NOW)\b/i.test(el.textContent || ''));
    if (b) b.click(); else if (app.mode === 'raid' && app.hud.panel) { app.audio.play('ui_back'); app.hud.closePanels(); }
  }
}

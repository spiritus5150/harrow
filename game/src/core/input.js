// Unified touch + keyboard/mouse input.
export class Input {
  constructor(root) {
    this.root = root;
    this.move = { x: 0, y: 0 }; this.lookX = 0; this.lookY = 0;
    this.held = {}; this.pressed = {}; this.toggles = { crouch: false, sprint: false, aim: false };
    this.touch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    this.enabled = false; this.sens = 1; this.locked = false;
    this.stick = null; this.lookId = null; this.lookLast = null; this.btnPointers = new Map();
    this.keys = {};
    this.hold = { crouch: false, aim: false }; // true: the action lasts only while its button is down (settings)
    this.lefty = false; this.stickFix = null; this.stickR = 58; this.lookTouch = false; // (touchopts.js sets the first three from the saved layout)
    this.layer = document.getElementById('touch');
    this.stickEl = document.getElementById('stick'); this.knobEl = document.getElementById('knob');
    this._bindTouch(); this._bindKeys();
  }
  setEnabled(v) {
    if (v && !this.enabled) this.pressed = {}; // a key tapped in a menu must not fire when play resumes
    this.enabled = v;
    if (!v) { this.move.x = this.move.y = 0; this.held = {}; this.stick = null; this.lookId = null; this.btnPointers.clear(); for (const a in this.hold) if (this.hold[a]) this.toggles[a] = false; if (document.pointerLockElement) document.exitPointerLock(); }
    this.stickRest();
  }
  // nobody on the stick: a placed one waits, faint, where the player put it; a floating one is not drawn
  stickRest() { const f = this.stickFix, st = this.stickEl.style; if (this.stick) return; if (f && this.enabled) { st.left = f.x + 'px'; st.top = f.y + 'px'; st.opacity = 0.85; this.knobEl.style.transform = 'translate(-50%,-50%)'; } else st.opacity = 0; }
  consume(name) { const v = this.pressed[name]; this.pressed[name] = false; return !!v; }
  endFrame() { this.lookX = 0; this.lookY = 0; this.lookTouch = false; }
  _release(a) { if (a === 'fire2') a = 'fire'; this.held[a] = false; if (this.hold[a]) this.toggles[a] = false; }
  _press(a) {
    if (a === 'crouch' || a === 'sprint' || a === 'aim') {
      this.toggles[a] = this.hold[a] ? true : !this.toggles[a];
      if (a === 'sprint' && this.toggles.sprint) this.toggles.crouch = false;
      if (a === 'crouch' && this.toggles.crouch) this.toggles.sprint = false;
    }
    if (a === 'fire2') a = 'fire';
    this.pressed[a] = true; this.held[a] = true;
    this.onPress && this.onPress(a);
  }
  _bindTouch() {
    const L = this.layer;
    const opts = { passive: false };
    L.addEventListener('pointerdown', (e) => {
      if (!this.enabled || e.pointerType === 'mouse') return;
      e.preventDefault(); this.lastTouch = performance.now();
      const btn = e.target.closest('[data-act]');
      if (btn) {
        const a = btn.dataset.act; this.btnPointers.set(e.pointerId, { a, x: e.clientX, y: e.clientY, look: a === 'fire' || a === 'fire2' || a === 'aim' });
        btn.classList.add('on'); this._press(a); return;
      }
      if ((this.lefty ? e.clientX > window.innerWidth * 0.58 : e.clientX < window.innerWidth * 0.42) && !this.stick) {
        // a stick the player has placed stays put and is taken by a thumb landing on or near it; anywhere else on that side it floats as before
        const f = this.stickFix, at = f && Math.hypot(e.clientX - f.x, e.clientY - f.y) < this.stickR * 1.8 ? f : { x: e.clientX, y: e.clientY };
        this.stick = { id: e.pointerId, x: at.x, y: at.y };
        this.stickEl.style.left = at.x + 'px'; this.stickEl.style.top = at.y + 'px'; this.stickEl.style.opacity = 1;
        this.knobEl.style.transform = 'translate(-50%,-50%)'; if (at === f) this._stickMove(e);
      } else if (this.lookId === null) { this.lookId = e.pointerId; this.lookLast = { x: e.clientX, y: e.clientY }; }
    }, opts);
    L.addEventListener('pointermove', (e) => {
      if (!this.enabled || e.pointerType === 'mouse') return;
      e.preventDefault();
      if (this.stick && e.pointerId === this.stick.id) this._stickMove(e);
      else if (e.pointerId === this.lookId) {
        this.lookX += (e.clientX - this.lookLast.x) * 0.0052 * this.sens; this.lookY += (e.clientY - this.lookLast.y) * 0.0044 * this.sens; this.lookTouch = true;
        this.lookLast.x = e.clientX; this.lookLast.y = e.clientY;
      } else {
        const b = this.btnPointers.get(e.pointerId);
        if (b && b.look) { this.lookX += (e.clientX - b.x) * 0.0052 * this.sens; this.lookY += (e.clientY - b.y) * 0.0044 * this.sens; this.lookTouch = true; b.x = e.clientX; b.y = e.clientY; }
      }
    }, opts);
    const up = (e) => {
      if (e.pointerType === 'mouse') return;
      this.lastTouch = performance.now();
      if (this.stick && e.pointerId === this.stick.id) { this.stick = null; this.move.x = this.move.y = 0; this.autoSprint = false; this.stickRest(); }
      if (e.pointerId === this.lookId) this.lookId = null;
      const b = this.btnPointers.get(e.pointerId);
      if (b) { this._release(b.a); this.btnPointers.delete(e.pointerId); L.querySelectorAll(`[data-act="${b.a}"]`).forEach((el) => el.classList.remove('on')); }
    };
    L.addEventListener('pointerup', up, opts); L.addEventListener('pointercancel', up, opts);
    L.addEventListener('contextmenu', (e) => e.preventDefault());
    L.addEventListener('touchstart', (e) => { if (this.enabled) e.preventDefault(); }, opts); L.addEventListener('touchend', (e) => { if (this.enabled) e.preventDefault(); }, opts);
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('touchmove', (e) => { if (this.enabled) e.preventDefault(); }, { passive: false });
  }
  _stickMove(e) {
    let dx = e.clientX - this.stick.x, dy = e.clientY - this.stick.y; const R = this.stickR; const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    const dz = 0.14, m = Math.min(1, d / R), k = m < dz ? 0 : (m - dz) / (1 - dz) / (m || 1); this.move.x = dx / R * k; this.move.y = dy / R * k;
    this.knobEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    // push hard up = sprint
    this.autoSprint = d > R * 1.75 && dy < -R * 0.8;
  }
  // is a thumb on a fire button right now? (auto-fire must not let go of a trigger the player is holding)
  get fireDown() { for (const b of this.btnPointers.values()) if (b.a === 'fire' || b.a === 'fire2') return true; return false; }
  _bindKeys() {
    const map = { KeyE: 'interact', KeyR: 'reload', KeyQ: 'heal', KeyC: 'crouch', Tab: 'bag', KeyG: 'gadget', KeyF: 'swap', Digit1: 'w1', Digit2: 'w2', Escape: 'pause', KeyX: 'gsel', KeyV: 'hide', KeyM: 'bag', KeyT: 'ping', KeyH: 'hail' };
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Tab') e.preventDefault();
      if (!this.enabled && e.code !== 'Escape' && e.code !== 'Tab') return;
      if (e.repeat) return;
      this.keys[e.code] = true;
      if (map[e.code]) this._press(map[e.code]);
    });
    window.addEventListener('blur', () => { this.keys = {}; }); // the key-up goes elsewhere when the window loses focus
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; if (map[e.code]) this._release(map[e.code]); });
    const canvas = document.getElementById('view');
    const ghost = () => this.lastTouch && performance.now() - this.lastTouch < 1200;
    this.layer.addEventListener('mousedown', (e) => {
      if (!this.enabled || ghost()) return;
      if (e.target.closest('[data-act]')) { this._press(e.target.closest('[data-act]').dataset.act); return; }
      if (!document.pointerLockElement) { try { const p = this.layer.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (err) { /* refused */ } this.dragLook = true; }
      if (e.button === 0) { this.held.fire = true; this.pressed.fire = true; }
      if (e.button === 2) this.mouseAim = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (ghost()) return;
      if (e.button === 0) { this.held.fire = false; this.dragLook = false; }
      if (e.button === 2) this.mouseAim = false;
      for (const a of ['interact', 'heal', 'reload']) if (!this.keys[{ interact: 'KeyE', heal: 'KeyQ', reload: 'KeyR' }[a]]) this.held[a] = false;
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.enabled || ghost()) return;
      if (document.pointerLockElement || this.dragLook || this.mouseAim) { this.lookX += e.movementX * 0.0024 * this.sens; this.lookY += e.movementY * 0.0022 * this.sens; }
    });
  }
  update() {
    if (!this.touch || Object.keys(this.keys).length) {
      const k = this.keys; let x = 0, y = 0;
      if (k.KeyW || k.ArrowUp) y -= 1; if (k.KeyS || k.ArrowDown) y += 1; if (k.KeyA || k.ArrowLeft) x -= 1; if (k.KeyD || k.ArrowRight) x += 1;
      if (x || y || !this.stick) { const d = Math.hypot(x, y) || 1; if (!this.stick) { this.move.x = x / d; this.move.y = y / d; } }
      this.kbSprint = !!(k.ShiftLeft || k.ShiftRight);
    }
    const pm = this.padMove; if (pm) { if (pm.x || pm.y) { if (!this.stick) { this.move.x = pm.x; this.move.y = pm.y; } this.padWas = true; } else if (this.padWas) { this.padWas = false; if (!this.stick) this.move.x = this.move.y = 0; } }
  }
  get sprint() { return this.toggles.sprint || this.autoSprint || this.kbSprint; }
  get aim() { return this.toggles.aim || this.mouseAim || !!this.padAim; }
  get crouch() { return this.toggles.crouch; }
}

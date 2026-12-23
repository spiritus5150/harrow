// Room on a phone for everything a script says at once. The HUD's panels each have a fixed place in the stylesheet, and on
// a small screen a long line of speech, a three-line objective, two counters, a lesson and a banner want the same place.
// Nothing here is restyled: while two of them would share a corner, the later one in ORDER steps down under the earlier
// one, and goes home when the corner is free. Across the top of a wide screen the speech panel stays where it is, and the
// words beside it (objective, bearing line, compass) keep to their own side of it. A carry prompt (SET DOWN ...) says its
// piece for a few seconds, leaves the middle of the picture while the runner walks, and is back when they stop.
// Story raids only (raid.dir). Positions are read a few times a second, never every frame.
const CSS = `#prompt{width:max-content;max-width:calc(100vw - 24px);box-sizing:border-box;white-space:normal;text-align:center;transition:opacity .35s,transform .35s}#prompt.dq1{opacity:.55;transform:translateX(-50%) scale(.8)}#prompt.dq2{opacity:0}.dqno{visibility:hidden!important}
@media (orientation:portrait){#objective{max-width:calc(100vw - 124px)}body:not(.kb):not(.tv):not(.dcine) #dc-cap{bottom:calc(env(safe-area-inset-bottom) + 246px)}}`; // (held upright: the objective keeps clear of the pause button, a caption stands above the thumb's buttons)
const CARRY = 4, GAP = 5, ORDER = ['radio', 'count', 'warn', 'prompt', 'prog', 'banner', 'tut', 'toast']; // (what matters most first: the last of these is the first to wait when the screen is full)

export class HudFit {
  constructor(D) { this.D = D; this.raid = D.raid; this.t = 0; this.dn = {}; this.no = {}; this.lag = {}; this.was = false; this.back = {}; this.sg = [0, 0, 0, 0, null, null]; this.obT = null; this.pad = { objective: 0, guide: 0, compass: 0, bossbar: 0 }; this.rng = null; this.lv = 0; this.cT = CARRY; this.stT = 0; this.ld = null; this.idle = true; }
  _el(k) { return k === 'count' ? this.D.x.el : k === 'bossbar' ? document.getElementById(k) : this.raid.hud.$[k]; }
  // is it on the screen now?
  up(k) {
    const e = this._el(k); if (!e) return false;
    switch (k) {
      case 'radio': case 'warn': case 'banner': case 'toast': return e.classList.contains('on');
      case 'count': return !!e.firstChild;
      case 'prompt': return !e.classList.contains('hidden') && this.lv < 2;
      case 'detect': case 'attn': return +e.style.opacity > 0;
      case 'compass': return true;
      case 'guide': case 'objective': case 'detectLabel': case 'timer': return !!e.firstChild && e.textContent !== '';
      default: return !e.classList.contains('hidden');
    }
  }
  // where it is: the words themselves for the lines that are as wide as the screen
  box(k) { const e = this._el(k); let r; if (k === 'warn' || k === 'banner' || k === 'objective' || k === 'guide') { const g = this.rng || (this.rng = document.createRange()); g.selectNodeContents(e); r = g.getBoundingClientRect(); if (k === 'banner') { let l = 1e9, q = -1e9; for (const c of e.children) { if (!c.firstChild) continue; g.selectNodeContents(c); const b = g.getBoundingClientRect(); if (b.width) { l = Math.min(l, b.left); q = Math.max(q, b.right); } } if (q > l) return { left: l, right: q, top: r.top, bottom: r.bottom, k }; } } else r = e.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, k }; }
  _set(k, v) { v = Math.round(v); if ((this.dn[k] || 0) === v) return; this.dn[k] = v; const s = this._el(k).style; if (k === 'toast') s.marginBottom = v ? -v + 'px' : ''; else s.marginTop = v ? v + 'px' : ''; }
  _pad(k, v, side) { v = Math.max(0, Math.round(v)); const id = side ? -v : v; if (this.pad[k] === id) return; const e = this._el(k); if (!e) return; this.pad[k] = id; const s = e.style; if (k === 'bossbar') { s.width = `min(340px,100% - ${v}px)`; s.alignSelf = v ? (side ? 'flex-start' : 'flex-end') : ''; return; } /* (the machine's bar moves over, whole) */ if (k === 'compass') s.clipPath = v ? (side ? `inset(0 ${v}px 0 0)` : `inset(0 0 0 ${v}px)`) : ''; else { s.paddingLeft = v && !side ? v + 'px' : ''; s.paddingRight = v && side ? v + 'px' : ''; } }
  _home() { if (this.idle) return; this.idle = true; this.now = null; for (const k of ORDER) { if (this.dn[k] && this._el(k)) this._set(k, 0); this._shut(k, false); } this.dn = {}; for (const k in this.pad) this._pad(k, 0); this.obT = null; this.raid.hud.$.radio.style.width = this.raid.hud.$.radio.style.marginRight = ''; }
  // the first place at or under y where a box this wide and hh tall touches nothing in ob
  _free(ob, b, y, hh) { for (let n = 0, hit = true; hit && n < 20; n++) { hit = false; for (const q of ob) if (q.left < b.right + GAP && q.right > b.left - GAP && q.top < y + hh + 2 && q.bottom > y - 2) { y = q.bottom + GAP; hit = true; } } return y; }
  _shut(k, on) { if (!!this.no[k] === on) return; this.no[k] = on; const e = this._el(k); if (e) e.classList.toggle('dqno', on); }
  fit() {
    const H = this.raid.hud, W = window.innerWidth, h = window.innerHeight, ob = []; this.idle = false;
    for (const e of H.el.querySelectorAll('.tb')) { const r = e.getBoundingClientRect(); if (r.width > 0 && !e.classList.contains('hidden')) ob.push(r); }
    // beside the speech panel, or under it: a panel that leaves the words less than half their line has the row to itself
    const talk = this.up('radio'), top = H.el.querySelector('.h-top').getBoundingClientRect(); let row = false, inx = 0, side = false;
    if (talk) { const s = H.$.radio.style; if (this.fresh) { s.width = ''; this.obT = null; } let r = this.box('radio'); if (this.fresh && W > h) for (const b of ob) if (b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top) { s.width = 'min(46vw, 420px)'; r = this.box('radio'); break; } /* (long words in big letters would come down over the thumb's own buttons: a wider panel is a shorter one) */ if (this.fresh && W > h && r.left > W / 2 - 60) { s.marginRight = ''; r = this.box('radio'); let m = 0; for (const b of ob) if (b.left < r.right && b.right > r.right - 90 && b.top < r.bottom && b.bottom > r.top) m = Math.max(m, r.right - b.left + 8); if (m) { s.marginRight = Math.round(m) + 'px'; r = this.box('radio'); } } /* (left-handed, the panel is in the corner of the pause and pack buttons: it stands beside them) */
      side = (r.left + r.right) / 2 > W / 2; inx = side ? top.right - r.left + 8 : r.right + 8 - top.left; row = W > h && inx < top.width * 0.6; }
    this.fresh = false;
    if (row && inx > 0) {
      this._pad('compass', inx, side); this._pad('bossbar', inx, side); { const g = this.box('guide'), w = g.right - g.left, c = (top.left + top.right) / 2; this._pad('guide', w && c - w / 2 < top.left + inx ? inx : 0, side); }
      const o = H.$.objective.textContent; if (o !== this.obT) { this.obT = o; this._pad('objective', 0); const q = this.box('objective'), r = this.box('radio'); this._pad('objective', q.top < r.bottom + 4 && (side ? q.right > r.left - 8 : q.left < r.right + 8) ? inx : 0, side); }
    } else { this.obT = null; for (const k in this.pad) this._pad(k, 0); }
    if (this.up('timer')) ob.push(this.box('timer')); for (const k of ['compass', 'guide', 'objective', 'detectLabel', 'detect', 'attn']) if (this.up(k)) { const b = this.box(k); if (k === 'compass' && row && inx > 0) { if (side) b.right -= inx; else b.left += inx; } ob.push(b); }
    const cap = this.D.cine && this.D.cine.eCap; let cb = null; if (cap && cap.classList.contains('on')) { cb = cap.getBoundingClientRect(); ob.push(cb); } // (a caption stands where it is: the prompt goes above it, not down onto the weapon)
    for (const k of ORDER) {
      if (!this.up(k)) { if (this.dn[k]) { if ((this.lag[k] = (this.lag[k] || 0) + 1) > 4) this._set(k, 0); } else this._shut(k, false); continue; } this.lag[k] = 0; /* (fading out it stays where it was) */ const b = this.box(k), was = this.dn[k] || 0, hh = b.bottom - b.top; let y = b.top - was; if (!(hh > 0)) continue; const y0 = y;
      if (cb && (k === 'prompt' || k === 'prog') && y < cb.bottom && y + hh > cb.top - GAP) y = cb.top - GAP - 2 - hh;
      if (!(k === 'radio' && row)) { y = this._free(ob, b, y, hh); if (y + hh > h - 4) { /* no room below: the first gap from the top down; and if the screen is full, the lesser thing is not shown until there is one */ const y2 = this._free(ob, b, 4, hh), no = y2 + hh > h - 4; if (!no) y = y2; else if (k === 'radio' || k === 'prompt') y = Math.min(y0, h - 4 - hh); this._shut(k, no && k !== 'radio' && k !== 'prompt'); if (no && k !== 'radio' && k !== 'prompt') continue; } else this._shut(k, false); }
      let v = y - y0; if (v < was && k === 'count') { if ((this.back[k] = (this.back[k] || 0) + 1) < 6) v = was; else this.back[k] = 0; } else this.back[k] = 0; /* (an eye that comes and goes does not make the counters hop) */
      this._set(k, v); b.top = y0 + v; b.bottom = b.top + hh; ob.push(b);
    }
    this.now = ob;
  }
  // is a name over somebody's head (its foot at x, y; half as wide as w) on any of what was there at the last look?
  covers(x, y, w) { if (this.now) for (const q of this.now) if (q.left < x + w && q.right > x - w && q.top < y + 2 && q.bottom > y - 12) return true; return false; }
  // what still lies on what (test/director.js asks; nothing in the game does)
  overlaps() { const L = []; for (const k of ['guide', 'objective', 'detectLabel', 'timer', ...ORDER]) if (this.up(k) && !this.no[k]) L.push(this.box(k)); const out = []; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1) out.push(a.k + '/' + b.k); } for (const id of ['b-pause', 'b-bag']) { const e = document.getElementById(id), b = e && e.getBoundingClientRect(); if (b && b.width && this.up('objective')) { const a = this.box('objective'); if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) out.push('objective/' + id); } } return out; }
  // after the runner has moved (director late): the carry prompt every frame, the rest five times a second or when something new is said
  late(dt) {
    const R = this.raid, H = R.hud, D = this.D; if (!H || !H.$) return; if (!this.css) { this.css = true; if (!document.getElementById('dc-css5')) { const st = document.createElement('style'); st.id = 'dc-css5'; st.textContent = CSS; document.head.appendChild(st); } }
    const it = R.inter, ld = it && it.k === 'drop' ? it.L : null; let lv = 0;
    if (R.player.load !== this.ld) { this.ld = R.player.load; this.cT = CARRY; this.stT = 0; } if (!!ld !== this.was) { this.was = !!ld; if (ld) H.$.interact.textContent = 'SET DOWN'; } /* (walking past a door or a crate does not start the reminder again) */
    if (ld && !(R.interT > 0)) { lv = this.lv; if (R.player.speedNow > 0.6) { this.stT = 0; this.cT -= dt; if (this.cT <= 0) lv = 2; } else { this.stT += dt; if (lv === 2) { if (this.stT > 0.35) { lv = 0; this.cT = CARRY; } } else if ((this.cT -= dt) <= 0) lv = 1; } } else if (ld) this.cT = CARRY;
    if (lv !== this.lv) { this.lv = lv; const c = H.$.prompt.classList; c.toggle('dq1', lv === 1); c.toggle('dq2', lv === 2); }
    if (D.cs || R.over) { this._home(); return; } // (a cutscene hides the HUD; its captions and speech have the letterbox to themselves)
    const g = this.sg; if (g[0] !== H._rt) { g[0] = H._rt; this.fresh = true; this.t = 0; } if (g[1] !== H._bt || g[2] !== H._wt || g[3] !== H._tt || g[4] !== H._pr || g[5] !== H._tut || g[6] !== D.cine.cap.text) { g[6] = D.cine.cap.text; g[1] = H._bt; g[2] = H._wt; g[3] = H._tt; g[4] = H._pr; g[5] = H._tut; this.t = 0; }
    if ((this.t -= dt) > 0) return; this.t = 0.2; if (this.vw !== window.innerWidth) { this.vw = window.innerWidth; this.fresh = true; } this.fit();
  }
  dispose() { const H = this.raid.hud; if (!H || !H.$) return; this._home(); H.$.prompt.classList.remove('dq1', 'dq2'); }
}

import * as THREE from 'three';
import { ITEMS, LOOT_NAMES } from '../game/data.js';
import { SPEAKERS } from '../game/story.js';
import { bagCount, bagAdd, bagRemove } from '../game/inv.js';
import { BODY_HTML, vitals, ammoHtml, openWounds, openWheel, openMap, deathCard, bindKeys } from './hudx.js';
import { attachSay } from '../game/social.js';
import { tipTick } from '../game/tips.js';
const GSHORT = { emp: 'EMP', flare: 'FLARE', decoy: 'RATTLE', smoke: 'SMOKE' };

const _v = new THREE.Vector3();
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
export function itemRow(s, action, extra = '') {
  const d = ITEMS[s.id] || { n: s.id, cat: 'mat' };
  return `<button class="it ${d.cat === 'quest' ? 'quest' : d.cat === 'alien' ? 'alien' : ''} ${extra}"><i class="cat ${d.cat}"></i><span class="n"><b>${esc(d.n)}</b><span>${esc(d.d || (d.weapon ? 'Weapon' : ''))}</span></span>${s.n > 1 ? `<span class="q">×${s.n}</span>` : ''}${action ? `<span class="a">${action}</span>` : ''}</button>`;
}

export class Hud {
  constructor(app) {
    this.app = app; this.el = document.getElementById('hud'); this.ui = document.getElementById('ui'); this.dirty = true; this.marks = []; this.barks = new Map(); this.pings = []; this.panel = null;
    this.el.innerHTML = `
      <div class="h-top"><canvas id="compass" width="1040" height="52"></canvas><div id="guide"></div><div id="objective"></div><div id="detectlabel"></div><div id="detect"><i></i></div><div id="attn"><span>ATTENTION</span><div class="track"><i></i><b></b><b></b><b></b></div></div></div>
      <div id="timer"></div><div id="radio"><div class="who"></div><div class="txt"></div></div><div id="tut" class="hidden"></div>
      <div class="h-vitals"><div id="pip" class="hidden"></div><div id="status"></div>${BODY_HTML}<div class="bar" id="hp"><i></i></div><div class="bar sm" id="st"><i></i></div></div>
      <div class="h-weapon"><div id="wname"></div><div id="ammo" data-act="magcheck"></div><div id="knife" style="font-size:10px;letter-spacing:.2em;color:var(--dim)"></div></div>
      <div id="cross"><i class="d"></i><i class="l"></i><i class="r"></i><i class="u"></i><i class="b"></i></div><div id="hitm"></div><div id="dmgdir"><i></i></div>
      <div id="prompt" class="hidden"></div><div id="prog" class="hidden"><span></span><div class="bar"><i></i></div></div>
      <div id="toast"></div><div id="banner"><div class="t"></div><div class="s"></div></div><div id="warn"></div><div id="marks"></div>
      <button class="tb" id="b-fire" data-act="fire">FIRE</button><button class="tb" id="b-fire2" data-act="fire2">FIRE</button><button class="tb" id="b-aim" data-act="aim">AIM</button><button class="tb" id="b-reload" data-act="reload">RLD</button>
      <button class="tb" id="b-crouch" data-act="crouch">CROUCH</button><button class="tb" id="b-sprint" data-act="sprint">RUN</button><button class="tb" id="b-swap" data-act="swap">SWAP</button>
      <button class="tb" id="b-heal" data-act="heal">MED<small id="medn"></small></button><button class="tb" id="b-gadget" data-act="gadget">EMP<small id="gadn"></small></button>
      <button class="tb" id="b-gsel" data-act="gsel">NEXT</button><button class="tb hidden" id="b-ping" data-act="ping">PING</button><button class="tb hidden" id="b-hail" data-act="hail">HAIL</button><button class="tb hidden" id="b-hide" data-act="hide">HIDE</button><div id="hidehint" class="hidden"></div>
      <button class="tb" id="b-bag" data-act="bag">PACK</button><button class="tb" id="b-pause" data-act="pause">II</button><button class="tb hidden" id="b-interact" data-act="interact">USE</button>`;
    const $ = (id) => this.el.querySelector('#' + id);
    this.$ = { compass: $('compass'), guide: $('guide'), objective: $('objective'), detect: $('detect'), detectLabel: $('detectlabel'), timer: $('timer'), radio: $('radio'), tut: $('tut'), status: $('status'), body: $('hbody'), bHail: $('b-hail'), pip: $('pip'), hp: $('hp'), st: $('st'), wname: $('wname'), ammo: $('ammo'), knife: $('knife'), cross: $('cross'), hitm: $('hitm'), dmg: $('dmgdir'), prompt: $('prompt'), prog: $('prog'), toast: $('toast'), banner: $('banner'), warn: $('warn'), marks: $('marks'), interact: $('b-interact'), medn: $('medn'), gadn: $('gadn'), bCrouch: $('b-crouch'), bSprint: $('b-sprint'), bAim: $('b-aim'), bGadget: $('b-gadget'), bGsel: $('b-gsel'), bHide: $('b-hide'), hideHint: $('hidehint'), attn: $('attn') };
    this.ctx = this.$.compass.getContext('2d');
    for (let i = 0; i < 10; i++) { const d = document.createElement('div'); d.className = 'mk hidden'; d.innerHTML = '<i></i><span></span>'; this.$.marks.appendChild(d); this.marks.push(d); }
    document.body.classList.toggle('kb', !app.input.touch); bindKeys(app);
  }
  openWounds() { openWounds(this); } openWheel() { openWheel(this); } openMap() { openMap(this); } deathCard(rep) { deathCard(this, rep); } // (hudx.js)
  begin(raid) { this.raid = raid; this.el.classList.remove('hidden'); this.dirty = true; this.$.tut.classList.add('hidden'); this.$.radio.classList.remove('on'); this.$.prog.classList.add('hidden'); this.$.prompt.classList.add('hidden'); this.pings.length = 0; this.tgT = 0; this.hideBtn(null); this._at = -1; this._pip = -1; this.el.querySelector('#b-ping').classList.toggle('hidden', !raid.ow); this.$.bHail.classList.toggle('hidden', !raid.ow); this._hl = !!raid.ow; this.el.classList.toggle('ow', !!raid.ow); this._vk = -1; this.deathCard(null); attachSay(raid); }
  end() { this.el.classList.add('hidden'); this.closePanels(); if (this.pageEl) { this.pageEl.remove(); this.pageEl = null; } for (const [, el] of this.barks) el.remove(); this.barks.clear(); this.deathCard(null); this.raid = null; }

  toast(m) { const t = this.$.toast; t.textContent = m; t.classList.add('on'); clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('on'), 2600); }
  banner(t, s, bad) { const b = this.$.banner; b.querySelector('.t').textContent = t; b.querySelector('.s').textContent = s || ''; b.classList.toggle('bad', !!bad); b.classList.add('on'); clearTimeout(this._bt); this._bt = setTimeout(() => b.classList.remove('on'), bad ? 2200 : 3600); }
  warn(t, dur, low) { const now = performance.now(); if (low && (now < (this._wu || 0) || now < (this._wl || 0))) return; if (low) this._wl = now + 250; else this._wu = now + dur * 1000; const w = this.$.warn; w.textContent = t; w.classList.add('on'); clearTimeout(this._wt); this._wt = setTimeout(() => w.classList.remove('on'), dur * 1000); }
  radio(who, text) { const sp = SPEAKERS[who] || SPEAKERS.sys; const r = this.$.radio; r.querySelector('.who').textContent = sp.n + (sp.role ? ' · ' + sp.role : ''); r.querySelector('.who').style.color = sp.c; r.style.borderLeftColor = sp.c; r.querySelector('.txt').textContent = text; r.classList.add('on'); clearTimeout(this._rt); this._rt = setTimeout(() => r.classList.remove('on'), 2200 + text.length * 55 + 1500); }
  hideBtn(label) { const b = this.$.bHide, h = this.$.hideHint; b.classList.toggle('hidden', !label); h.classList.toggle('hidden', !label); if (label) { b.textContent = label === 'COME OUT' ? 'OUT' : label; h.textContent = '[V] ' + label; } }
  tutorial(text) { if (this._tut === text) return; this._tut = text; this.$.tut.textContent = text; this.$.tut.classList.remove('hidden'); }
  progress(f, label) { const p = this.$.prog; if (f === null || f === undefined) { p.classList.add('hidden'); return; } p.classList.remove('hidden'); p.querySelector('span').textContent = label || ''; p.querySelector('i').style.transform = `scaleX(${Math.min(1, f)})`; }
  prompt(t) { if (t === this._pr) return; this._pr = t; this.$.prompt.classList.toggle('hidden', !t); this.$.interact.classList.toggle('hidden', !t); if (t) { this.$.prompt.textContent = (this.app.input.padActive ? 'HOLD Ⓐ · ' : this.app.input.touch ? 'HOLD · ' : 'HOLD [E] · ') + t; this.$.interact.textContent = /EXTRACT/.test(t) ? 'EXTRACT' : /SEARCH|OPEN/.test(t) ? 'SEARCH' : 'USE'; } }
  hitmarker(kill, head) { const h = this.$.hitm; h.classList.toggle('kill', !!kill || !!head); h.style.transition = 'none'; h.style.opacity = 1; h.style.transform = `scale(${kill ? 1.5 : 1})`; requestAnimationFrame(() => { h.style.transition = 'opacity .35s'; h.style.opacity = 0; }); }
  damageFrom(pos, soft) { const p = this.raid.player; const a = Math.atan2(pos.x - p.pos.x, pos.z - p.pos.z) - p.camYaw; const d = this.$.dmg; d.style.transform = `rotate(${-a}rad)`; d.style.opacity = soft ? 0.45 : 1; clearTimeout(this._dt); this._dt = setTimeout(() => { d.style.opacity = 0; }, 900); }
  ping(pos, type) { this.pings.push({ x: pos.x, z: pos.z, t: 9, type }); }
  bark(r, text) { for (const [o, e] of this.barks) if (o !== r && e.dataset.s === text && +e.dataset.t > 0.8 && !o.dead && Math.hypot(o.pos.x - r.pos.x, o.pos.z - r.pos.z) < 14) return; /* (somebody beside them has just said it) */ let el = this.barks.get(r); if (!el) { el = document.createElement('div'); el.className = 'bark'; this.$.marks.appendChild(el); this.barks.set(r, el); } el.innerHTML = `<b>${esc(r.name)} · ${esc(r.F.n)}</b>${esc(text)}`; el.dataset.t = 3.6; el.dataset.s = text; el.classList.remove('hidden'); }
  unbark(r) { const el = this.barks.get(r); if (el) { el.remove(); this.barks.delete(r); } }

  update(raid, dt) {
    const p = raid.player, $ = this.$, cam = raid.gfx.camera, W = window.innerWidth, H = window.innerHeight;
    $.hp.firstChild.style.transform = `scaleX(${Math.max(0, p.hp / p.maxHp)})`; $.hp.classList.toggle('low', p.hp < p.maxHp * 0.35); $.st.firstChild.style.transform = `scaleX(${p.stamina / 100})`; $.st.classList.toggle('low', !!p.winded);
    vitals(this, raid, p); // (status line, the small body, the weight word: hudx.js)
    tipTick(raid, dt); // (what a new runner is told once, when it first matters: tips.js)
    { const inp = this.app.input; if (inp.consume('wounds') && !p.dead) this.openWounds(); if (inp.consume('map') && !p.dead) this.openMap(); if (!raid.ow && inp.consume('hail') && !p.dead) this.openWheel(); const hl = !!raid.ow || !!(raid.coop && raid.coop.partners.size); if (hl !== this._hl) { this._hl = hl; $.bHail.classList.toggle('hidden', !hl); } } // (the call button only when there is somebody to call to)
    { const k = raid.tutorial ? 0 : p.selfUsed ? 1 : 2; if (k !== this._pip) { this._pip = k; $.pip.className = k === 2 ? 'on' : k ? 'used' : 'hidden'; $.pip.textContent = k === 2 ? '● SELF-REVIVE' : '○ SELF-REVIVE USED'; } } // one pip: the self-revive, unspent or spent
    // detection meter
    const det = Math.min(1, p.detect); $.detect.style.opacity = det > 0.03 ? 1 : 0; $.detect.firstChild.style.width = (det * 100) + '%'; $.detect.classList.toggle('hot', det >= 1); const dl = det >= 1 ? 'HUNTED' : det > 0.45 ? 'IT IS LOOKING' : det > 0.03 ? 'EXPOSED' : ''; if (dl !== this._dl) { this._dl = dl; $.detectLabel.textContent = dl; $.detectLabel.style.color = det >= 1 ? 'var(--red)' : 'var(--amber)'; }
    // attention: how awake the district is
    { const X = raid.x, a = Math.round(X.attention), k = a * 10 + X.tier; if (k !== this._at) { this._at = k; const el = $.attn; el.style.opacity = a > 1 ? 1 : 0; el.querySelector('i').style.width = a + '%'; el.className = 't' + X.tier; } }
    // crosshair spread
    const w = p.weapon; const sp = w ? (THREE.MathUtils.lerp(w.def.spread, w.def.adsSpread, p.aimT) * (p.speedNow > 0.5 ? 1.5 : 1) + p.bloom) : 2; const px = 4 + sp * (H / cam.fov) * 0.9; const c = $.cross.children; c[1].style.left = (-px - 7) + 'px'; c[2].style.left = px + 'px'; c[3].style.top = (-px - 7) + 'px'; c[4].style.top = px + 'px'; $.cross.style.opacity = raid.uiOpen || p.dead ? 0 : (p.h.sprint ? 0.25 : 0.9);
    // timer
    if (raid.timeTotal && !raid.mission.roam) { const t = Math.ceil(raid.timeLeft); const s = raid.sweep ? 'SWEEP' : `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; if (s !== this._tm) { this._tm = s; $.timer.textContent = s; $.timer.classList.toggle('low', t < 180); } } else if (this._tm !== '') { this._tm = ''; $.timer.textContent = ''; }
    // toggles
    const inp = this.app.input; $.bCrouch.classList.toggle('act', inp.toggles.crouch); $.bSprint.classList.toggle('act', inp.toggles.sprint); $.bAim.classList.toggle('act', inp.toggles.aim);
    if (this.dirty) {
      this.dirty = false;
      if (w) { $.wname.textContent = ITEMS[w.def.item].n; $.ammo.innerHTML = ammoHtml(this, p, w); } else { $.wname.textContent = 'Unarmed'; $.ammo.textContent = '—'; }
      { const k = p.knife, kt = !k ? '' : k.hp > 0 ? 'KNIFE ' + k.hp + '/' + k.max : 'NO KNIFE'; if (kt !== this._kn) { this._kn = kt; $.knife.textContent = kt; $.knife.style.color = k && k.hp > 1 ? 'var(--dim)' : 'var(--red)'; } }
      $.medn.textContent = bagCount(p.bag, 'bandage') + bagCount(p.bag, 'medkit') + bagCount(p.bag, 'tourniquet') + bagCount(p.bag, 'splint') + bagCount(p.bag, 'pills') || ''; /* (everything the button can reach for: player.quickHeal) */ const gid = p.gadgetId(), gn = gid ? bagCount(p.bag, gid) : 0; $.bGadget.firstChild.textContent = GSHORT[gid] || 'THROW'; $.gadn.textContent = gn || ''; $.bGadget.style.opacity = gn ? 1 : 0.35; $.bGsel.style.opacity = ['emp', 'flare', 'decoy', 'smoke'].filter((g) => bagCount(p.bag, g)).length > 1 ? 1 : 0.25;
      const st = raid.currentStep(); let o = ''; if (raid.ow) o = raid.ow.objective(); else if (raid.tut) o = ''; else if (st) o = `${esc(st.text)}${(st.n || 1) > 1 ? ` <b>${st.count}/${st.n}</b>` : ''}`; else o = raid.mission.pen ? 'Get out of the Pens — <b>reach a hatch</b>. Your kit is on the spoil heap.' : raid.steps.length ? '<b>Extract</b> — reach a marked hatch' : 'Free raid — loot and <b>extract</b>'; $.objective.innerHTML = o;
      if (this.panel && this.panel.kind === 'loot') this.renderLoot();
    }
    // markers
    this.tgT -= dt; if (this.tgT <= 0) { this.tgT = 0.5; this.targets = raid.questTargets(); this.people = this.targets.filter((t) => t.who); }
    const tg = this.targets || [];
    for (let i = 0; i < this.marks.length; i++) {
      const el = this.marks[i], t = this.people ? this.people[i] : null; /* (by person, not by place in the whole list: a long list of objectives must not use the tags up) */ if (!t || raid.uiOpen) { el.classList.add('hidden'); continue; } // (people only: places and things are on the compass, which cannot point the wrong way)
      _v.set(t.x, t.y, t.z).project(cam); const d = Math.hypot(t.x - p.pos.x, t.z - p.pos.z);
      if (_v.z > 1 || Math.abs(_v.x) > 0.96 || Math.abs(_v.y) > 0.92 || d < 2.5) { el.classList.add('hidden'); continue; }
      el.className = 'mk ' + t.c; el.style.transform = `translate(${((_v.x + 1) / 2 * W) | 0}px, ${((1 - _v.y) / 2 * H) | 0}px) translate(-50%,-50%)`; el.lastChild.textContent = (t.label ? t.label + ' · ' : '') + Math.round(d) + 'm';
    }
    const said = []; for (const [r, el] of this.barks) { const tt = (parseFloat(el.dataset.t) || 0) - dt; el.dataset.t = tt; if (tt <= 0 || r.dead) { el.classList.add('hidden'); continue; } _v.set(r.pos.x, r.pos.y + 2.1, r.pos.z).project(cam); if (_v.z > 1 || Math.abs(_v.x) > 1 || Math.abs(_v.y) > 1) { el.classList.add('hidden'); continue; } el.classList.remove('hidden'); const bx = ((_v.x + 1) / 2 * W) | 0; let by = ((1 - _v.y) / 2 * H) | 0; for (let k = 0, tries = 0; k < said.length && tries < 12; k++) if (Math.abs(said[k][0] - bx) < 120 && Math.abs(said[k][1] - by) < 38) { by = said[k][1] - 39; k = -1; tries++; } /* (two voices in one place: one line above the other) */ said.push([bx, by]); el.style.transform = `translate(${bx}px, ${by}px) translate(-50%,-100%)`; }
    this._compass(raid, tg, dt); this._guide(raid, tg, dt);
  }
  // The line under the compass: what the mark you are facing is and how far, or which way to turn for the nearest objective.
  _guide(raid, tg, dt) {
    this.gdT = (this.gdT || 0) - dt; if (this.gdT > 0) return; this.gdT = 0.15; const p = raid.player, el = this.$.guide; let txt = '', col = '';
    if (!raid.uiOpen && tg.length) { const norm = (a) => Math.atan2(Math.sin(a), Math.cos(a)); let face = null, fa = 0.16, near = null, nd = 1e9;
      for (const t of tg) { const d = Math.hypot(t.x - p.pos.x, t.z - p.pos.z), rel = norm(Math.atan2(t.x - p.pos.x, t.z - p.pos.z) - p.camYaw); t._d = d; t._rel = rel; if (Math.abs(rel) < fa) { fa = Math.abs(rel); face = t; } const w = d * (t.c === 'obj' ? 1 : t.c === 'bad' ? 1.5 : 4); if (!t.who && w < nd) { nd = w; near = t; } }
      const t = face || near; if (t && t._d > 2.5) { const ahead = Math.abs(t._rel) < 0.16, back = Math.abs(t._rel) > 2.4; txt = (ahead ? '▲ ' : back ? '▼ ' : t._rel > 0 ? '◀ ' : '') + (t.label || 'Target') + ' · ' + Math.round(t._d) + ' m' + (!ahead && !back && t._rel < 0 ? ' ▶' : ''); col = t.c === 'ex' ? 'ex' : t.c === 'bad' ? 'bad' : 'obj'; } }
    if (txt !== this._gdTxt) { this._gdTxt = txt; el.textContent = txt; el.className = col; }
  }
  _compass(raid, tg, dt) {
    const c = this.ctx, Wc = 1040, Hc = 52, p = raid.player; c.clearRect(0, 0, Wc, Hc); const span = 2.2; // radians shown
    const X = (rel) => Wc / 2 - rel / span * Wc; const norm = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    c.lineWidth = 2; c.textAlign = 'center'; c.font = '600 20px -apple-system, Helvetica, Arial'; c.shadowColor = '#000'; c.shadowBlur = 4;
    for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; const rel = norm(a - p.camYaw); if (Math.abs(rel) > span / 2) continue; const x = X(rel); const major = i % 6 === 0; c.strokeStyle = `rgba(233,230,223,${major ? 0.9 : 0.4})`; c.beginPath(); c.moveTo(x, major ? 26 : 32); c.lineTo(x, 40); c.stroke(); if (major) { c.fillStyle = 'rgba(233,230,223,.9)'; c.fillText(['N', 'W', 'S', 'E'][i / 6], x, 20); } }
    c.strokeStyle = 'rgba(233,230,223,.35)'; c.beginPath(); c.moveTo(0, 41); c.lineTo(Wc, 41); c.stroke();
    const mark = (x, z, col, shape) => { const rel = norm(Math.atan2(x - p.pos.x, z - p.pos.z) - p.camYaw); const cx = Math.max(10, Math.min(Wc - 10, X(Math.max(-span / 2, Math.min(span / 2, rel))))); c.fillStyle = col; c.beginPath(); if (shape === 'dia') { c.moveTo(cx, 42); c.lineTo(cx + 7, 49); c.lineTo(cx, 52); c.lineTo(cx - 7, 49); } else c.arc(cx, 47, 5, 0, 6.3); c.fill(); };
    const P = this.app.pal || { ex: '#9fc08a', bad: '#e0503c', obj: '#e2b36b', hunt: '#ff3a22' }; // (the colour-blind setting swaps these)
    for (const t of tg) mark(t.x, t.z, t.c === 'ex' ? P.ex : t.c === 'bad' ? P.bad : P.obj, t.c === 'ex' ? 'dot' : 'dia');
    const radioLv = raid.ow ? (raid.ow.up('watch') >= 2 ? 2 : 0) : this.app.save.data.upgrades.radio;
    for (let i = this.pings.length - 1; i >= 0; i--) { const g = this.pings[i]; g.t -= dt; if (g.t <= 0) { this.pings.splice(i, 1); continue; } if (radioLv >= 2) { c.globalAlpha = Math.min(1, g.t / 3); mark(g.x, g.z, '#7fd6e0', 'dot'); c.globalAlpha = 1; } }
    for (const T of raid.tripods) if (T.state === 'hunt' && T.target === p) mark(T.pos.x, T.pos.z, P.hunt, 'dot');
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(Wc / 2, 44); c.lineTo(Wc / 2 - 5, 52); c.lineTo(Wc / 2 + 5, 52); c.fill();
  }

  // ---------------------------------------------------------- panels
  closePanels() { if (this.panel) { this.panel.el.remove(); this.panel = null; } if (this.raid) { this.raid.uiOpen = false; if (!this.raid.over) this.app.input.setEnabled(true); } }
  openLoot(c) {
    this.closePanels(); const el = document.createElement('div'); el.className = 'panel glass'; this.ui.appendChild(el); this.panel = { el, kind: 'loot', c }; this.raid.uiOpen = true; this.app.input.move.x = this.app.input.move.y = 0; this.app.input.held = {};
    this.renderLoot();
  }
  renderLoot() {
    const { el, c } = this.panel; const raid = this.raid, p = raid.player; const used = p.bag.length;
    const left = c ? `<div class="col"><h3><span>${esc((c.label || LOOT_NAMES[c.kind] || 'Container').toUpperCase())}</span><span>${c.items.length} ITEMS</span></h3><div class="list" id="lc">${c.items.length ? c.items.map((s) => itemRow(s, 'TAKE')).join('') : `<div class="empty">${c.rifled ? 'Someone got here first.' : 'Empty.'}</div>`}</div></div>` : '';
    const wp = p.weapons.map((w, i) => `<button class="slot full" data-w="${i}"><small>${i === p.wi ? 'IN HAND' : 'SLUNG'}</small>${esc(ITEMS[w.def.item].n)} · ${w.mag}/${w.def.mag}</button>`).join('') + (p.weapons.length < 2 ? '<div class="slot"><small>WEAPON SLOT</small>empty</div>' : '');
    el.innerHTML = `<div class="p-head"><h2>${c && c.stash ? 'STASH' : c ? 'SEARCH' : 'PACK'}</h2><span class="sub">The world does not pause</span><button class="x" id="cl">CLOSE</button></div>
      <div class="cols">${left}<div class="col"><h3><span>YOUR PACK</span><span>${used}/${p.slots} SLOTS · ${p.weight.toFixed(1)} KG</span></h3><div class="slots">${wp}</div><div class="list" id="lb">${p.bag.length ? p.bag.map((s) => itemRow(s, ITEMS[s.id].use && !(c && c.stash) ? 'USE' : (c ? (c.stash ? 'STORE' : 'PUT') : 'DROP'))).join('') : '<div class="empty">Nothing but lint.</div>'}</div></div></div>
      <div class="foot"><span class="info">${c && c.stash ? (raid.ow.roam ? 'Yours, kept between outings. Tap' : 'Shared with your squad. Tap') + ' to take a stack; tap a weapon slot to stow it. ' + c.items.length + '/' + raid.ow.squad.cap + ' shelves.' : c ? 'Tap an item to take it.' : 'Tap to use. Weapons: tap to swap, hold nothing — they stay with you.'}</span>${c && c.stash ? (p.bag.length ? '<button class="x pri" id="dep">STORE EVERYTHING</button>' : '') : c && c.items.length ? '<button class="x pri" id="all">TAKE ALL</button>' : ''}</div>`;
    const A = this.app.audio; el.querySelector('#cl').onclick = () => { A.play('ui_back'); this.closePanels(); };
    const all = el.querySelector('#all'); if (all) all.onclick = () => { for (let i = 0, g = 0; i < c.items.length && g < 40; g++) { if (!raid.takeItem(c, i)) i++; }
      // everything came out: straight back to the world (it never paused). A page found inside stays up until it is kept.
      if (this.panel && this.panel.c === c && !c.items.length) { this.closePanels(); return; }
      if (!this.panel || this.panel.c !== c) return; this.renderLoot(); const n = c.items.reduce((a, s) => a + s.n, 0), info = this.panel.el.querySelector('.foot .info'); if (info && n) { info.textContent = `PACK FULL — ${n} item${n > 1 ? 's' : ''} left behind. Drop something or leave it.`; info.style.color = 'var(--amber)'; } };
    el.querySelectorAll('#lc .it').forEach((b, i) => { b.onclick = () => { raid.takeItem(c, i); if (this.panel) this.renderLoot(); }; });
    el.querySelectorAll('#lb .it').forEach((b, i) => { b.onclick = () => { const s = p.bag[i]; if (!s) return; if (ITEMS[s.id].use && !(c && c.stash)) { this.closePanels(); p.useItem(s.id); } else { raid.dropItem(i, c); this.renderLoot(); } }; });
    el.querySelectorAll('[data-w]').forEach((b) => { b.onclick = () => { if (c && c.stash) raid.ow.stowWeapon(+b.dataset.w); else p.swap(+b.dataset.w); this.renderLoot(); }; });
    const dep = el.querySelector('#dep'); if (dep) dep.onclick = () => { raid.ow.storeAll(); this.renderLoot(); };
  }
  // barter with someone who has lowered their gun: one of yours for one of theirs
  openTrade(v) {
    this.closePanels(); const el = document.createElement('div'); el.className = 'panel glass'; this.ui.appendChild(el); this.panel = { el, kind: 'trade', v }; this.raid.uiOpen = true; this.app.input.move.x = this.app.input.move.y = 0; this.app.input.held = {};
    const raid = this.raid, p = raid.player, A = this.app.audio; const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
    const render = () => {
      el.textContent = ''; const head = mk('div', 'p-head'); head.appendChild(mk('h2', '', 'TRADE')); head.appendChild(mk('span', 'sub', v.name + ' · ' + v.F.n)); const cl = mk('button', 'x', 'CLOSE'); cl.onclick = () => { A.play('ui_back'); this.closePanels(); }; head.appendChild(cl); el.appendChild(head);
      const list = mk('div', 'list'); list.style.marginTop = '12px'; el.appendChild(list); const stock = v.offers(); if (!stock.length) list.appendChild(mk('div', 'empty', 'They have nothing left to swap.'));
      stock.forEach((o, i) => { const want = o.n * ITEMS[o.id].v * 1.1; let pay = null; for (const s of [...p.bag].sort((a, b) => (ITEMS[a.id].v || 0) - (ITEMS[b.id].v || 0))) { const d = ITEMS[s.id]; if (!d || d.cat === 'quest' || s.id === o.id || !(d.v > 0)) continue; const n = Math.ceil(want / d.v); if (n <= bagCount(p.bag, s.id) && (!pay || n * d.v < pay.n * ITEMS[pay.id].v)) pay = { id: s.id, n }; }
        const row = mk('button', 'it' + (pay ? '' : ' lock')); const nm = mk('span', 'n'); nm.appendChild(mk('b', '', ITEMS[o.id].n + (o.n > 1 ? ' ×' + o.n : ''))); nm.appendChild(mk('span', '', pay ? 'for your ' + pay.n + ' × ' + ITEMS[pay.id].n : 'You carry nothing they would take for it')); row.appendChild(nm); if (pay) row.appendChild(mk('span', 'a', 'SWAP'));
        row.onclick = () => { if (!pay) { A.play('ui_error'); return; } bagRemove(p.bag, pay.id, pay.n); const left = bagAdd(p.bag, o.id, o.n, p.slots); if (left === o.n) { bagAdd(p.bag, pay.id, pay.n, p.slots + 1); this.toast('No room in your pack'); A.play('ui_error'); return; } v.carry = (v.carry || []).concat([{ id: pay.id, n: pay.n }]); if (left > 0) o.n = left; else stock.splice(i, 1); A.play('item_pickup'); if (v.faction === 'magpie') raid.repEv.trade++; v.barkT = 0; v.bark('thanks'); this.dirty = true; render(); }; list.appendChild(row); });
      const foot = mk('div', 'foot'); foot.appendChild(mk('span', 'info', 'A fair swap is remembered. So is a bullet.')); el.appendChild(foot);
    };
    render();
  }
  showPage(pg) {
    const prev = this.panel; if (prev) prev.el.classList.add('hidden');
    const el = document.createElement('div'); el.className = 'panel glass'; el.innerHTML = `<div class="page"><h5>${esc(pg[0])}</h5><p>${esc(pg[1])}</p><div class="foot"><button class="x pri">KEEP IT</button></div></div>`; this.ui.appendChild(el); if (this.pageEl) this.pageEl.remove(); this.pageEl = el;
    el.querySelector('button').onclick = () => { el.remove(); if (this.pageEl === el) this.pageEl = null; if (prev && this.panel === prev) { prev.el.classList.remove('hidden'); if (prev.kind === 'loot') this.renderLoot(); } };
  }
}

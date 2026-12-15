// Home defence inside a free-roam outing: the flag station where the crew gives materials, what the compound's
// defences look like, the scouting run, and the siege itself (a drill on any day, the real thing on Sunday).
// The siege runs on whichever device hosts the outing's AI; everyone else is told the score once a second.
import * as THREE from 'three';
import { ITEMS } from './data.js';
import { Tripod } from './tripod.js';
import { bagCount, bagRemove } from './inv.js';
import { Home, DEFS, DEF_KEYS, LEVELS, DEF_CAP, siegeTitle, threat } from './home.js';

const SIEGE_TIME = 180, REACH = 58, _a = new THREE.Vector3(), _b = new THREE.Vector3();
const hashN = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const rngOf = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

export class Defence {
  constructor(ow) {
    this.ow = ow; const R = this.raid = ow.raid, N = ow.net; this.home = new Home(ow.prog.save); this.sg = null; this.sgN = 0; this.shareT = 3; this.scoutT = 0; this.src = 'pack'; this.drilled = false; this.g = null; this.turretAt = null;
    const host = (from) => !!R.coop && from === R.coop.hostPeer;
    N.on('hm', (d) => { if (R.disposed) return; if (this.home.merge(d)) this.changed(); });
    N.on('sgq', (d) => { if (R.isGuest || R.over || this.sg) return; this.begin(!!(d && d.drill)); });
    N.on('sg', (d, from) => { if (host(from)) this.started(d); });
    N.on('sgs', (d, from) => { if (host(from) && this.sg && d && typeof d === 'object') { const s = this.sg; s.hp = Math.max(0, Math.min(1000, +d.hp || 0)); s.left = Math.max(0, Math.min(600, +d.left || 0)); s.mines = Math.max(0, Math.min(3, d.mines | 0)); if (typeof d.tu === 'number') this.turretFx(d.tu | 0); R.hud.dirty = true; } });
    N.on('sge', (d, from) => { if (host(from) && this.sg) this.ended(!!(d && d.win)); });
  }
  dispose() { for (const t of ['hm', 'sgq', 'sg', 'sgs', 'sge']) this.ow.net.off(t); }
  share() { this.ow.net.send('hm', this.home.share()); }
  changed() { this.needScout = !this.home.state().scouted; this.dress(); this.raid.hud.dirty = true; if (this.render && this.P && this.P.open()) this.render(); }

  // ------------------------------------------------------------ the compound, dressed to its defence levels
  build() {
    const R = this.raid, W = R.world, h = this.ow.hq; const r = rngOf(hashN(this.home.week() + this.ow.match.map));
    const far = (q, d) => Math.hypot(q.x - h.x, q.z - h.z) > d && Math.abs(q.x) < W.half * 0.8 && Math.abs(q.z) < W.half * 0.8;
    this.spot = W.randomSpot(r, (q) => far(q, 190)) || W.randomSpot(r, (q) => far(q, 120)) || { x: 0, z: 0 };
    const out = this.home.settle(this.ow.prog); this.needScout = !this.home.state().scouted; this.dress(); if (out.length) setTimeout(() => { if (!R.disposed) this.tell(out); }, 5000);
  }
  dress() {
    const R = this.raid, h = this.ow.hq; if (!h || R.disposed) return; const S = this.home.state(), lv = S.lv, key = DEF_KEYS.map((k) => lv[k]).join(''); if (key === this.dressed) return; this.dressed = key;
    if (this.g) { R.gfx.scene.remove(this.g); const i = R.dynamic.indexOf(this.g); if (i >= 0) R.dynamic.splice(i, 1); this.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    const g = this.g = new THREE.Group(); g.position.set(h.x, 0, h.z); const hs = h.hs, sx = h.sx, sz = h.sz; // local x points away from the middle of the map on the far wall
    const M = (c) => new THREE.MeshLambertMaterial({ color: c }), box = (w, hh, d, mat, x, y, z, ry = 0, rz = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), mat); m.position.set(x, y, z); m.rotation.set(0, ry, rz); m.castShadow = true; g.add(m); return m; };
    if (lv.wall) { const steel = M(0x4d5357), hh = 0.45 * lv.wall, y = 2.25 + hh / 2; box(hs * 2 + 1, hh, 0.45, steel, 0, y, hs); box(hs * 2 + 1, hh, 0.45, steel, 0, y, -hs); box(0.45, hh, hs * 2 + 1, steel, hs, y, 0); box(0.45, hh, hs * 2 + 1, steel, -hs, y, 0); for (let i = -3; i <= 3; i++) for (const s of [1, -1]) box(0.3, 2.3 + hh, 0.5, steel, i * 4.1 + 2.05, (2.3 + hh) / 2, s * (hs + 0.35)); }
    if (lv.brace) { const wood = M(0x54432f); for (let i = 0; i < lv.brace * 3; i++) { const o = -hs + 3 + i * ((hs * 2 - 6) / Math.max(1, lv.brace * 3 - 1)); box(0.22, 4.2, 0.22, wood, sx * (hs - 1.3), 1.7, o, 0, sx * 0.55); } }
    this.turretAt = null;
    if (lv.turret) { const tx = sx * (hs - 2), tz = sz * (hs - 2), th = 5 + lv.turret; const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, th, 8), M(0x3c4146)); mast.position.set(tx, th / 2, tz); g.add(mast);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.45 + 0.1 * lv.turret, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff7a3a })); head.position.set(tx, th + 0.3, tz); g.add(head); box(1.5, 0.25, 0.25, M(0x2a2d30), tx - sx * 0.7, th + 0.3, tz); this.turretAt = new THREE.Vector3(h.x + tx, th + 0.3, h.z + tz); }
    if (lv.lights) { const pole = M(0x55585a), lamp = new THREE.MeshBasicMaterial({ color: 0xfff2c8 }); const at = [[1, 1], [-1, -1], [1, -1]].slice(0, lv.lights); for (const [cx, cz] of at) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 8, 6), pole); p.position.set(cx * (hs - 0.8), 4, cz * (hs - 0.8)); g.add(p); const l = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 0.3), lamp); l.position.set(cx * (hs - 0.8), 8, cz * (hs - 0.8)); l.rotation.y = Math.atan2(cx, cz); g.add(l); } }
    if (lv.mines) { const cap = new THREE.MeshBasicMaterial({ color: 0x58e6ff }), body = M(0x2f3336); for (let i = 0; i < lv.mines * 2; i++) { const d = hs + 14 + (i >> 1) * 7, o = (i % 2 ? 1 : -1) * (4 + (i >> 1) * 2); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.14, 10), body); m.position.set(-sx * d, 0.08, o); g.add(m); const c = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), cap); c.position.set(-sx * d, 0.2, o); g.add(c); } }
    R.gfx.scene.add(g); R.dynamic.push(g);
  }

  // ------------------------------------------------------------ the flag station
  open() {
    const ow = this.ow, R = this.raid, H = this.home, A = R.audio; const P = this.P = ow.panel('HOME DEFENCE', 'The whole crew builds these walls · they are tested every Sunday'); const p = R.player; P.el.classList.add('wrap');
    const have = (id) => (this.src === 'pack' ? bagCount(p.bag, id) : (ow.squad.stash || {})[id] || 0);
    const pick = (k) => { const take = DEFS[k].take; for (const id in take) { const n = Math.min(have(id), (ITEMS[id] && ITEMS[id].stack) || 1); if (n > 0) return { id, n, pts: take[id] * n }; } return null; };
    const give = (k, x) => { const was = H.state().lv[k]; if (this.src === 'pack') { if (!bagRemove(p.bag, x.id, x.n)) return; } else { const st = R.app.save.data.roam.stash; if ((st[x.id] || 0) < x.n) return; st[x.id] -= x.n; if (!st[x.id]) delete st[x.id]; ow.setSquad(ow.api.view()); }
      H.give(k, x.pts, ow.myName); ow.award('give', x.pts); A.play('item_drop'); const now = H.state().lv[k]; if (now > was) { R.hud.banner(DEFS[k].n.toUpperCase() + ' · LEVEL ' + now, DEFS[k].eff[now], false); A.sting('sting_discover', 0.6); } this.share(); this.changed(); };
    const render = this.render = () => { P.body.textContent = ''; const S = H.state(), wk = H.week(), settled = !!H.d.r[wk];
      ow.row(P.body, settled ? 'Next Sunday\'s walls' : H.siegeDay() ? 'They come today' : 'Sunday: the machines come', H.when() + ' ' + H.forecast(S) + (S.scouted ? '' : ' Walk to the marked overlook to count them.'), '', true, () => {});
      for (const k of DEF_KEYS) { const D = DEFS[k], lv = S.lv[k], x = S.tot[k] < DEF_CAP ? pick(k) : null; const need = lv < 3 ? LEVELS[lv] : DEF_CAP; const takes = Object.keys(D.take).map((id) => ITEMS[id].n + ' ' + D.take[id]).join(', ');
        ow.row(P.body, D.n + ' · level ' + lv + '/3 · ' + S.tot[k] + '/' + need, D.d + ' Now: ' + D.eff[lv] + (lv < 3 ? '. Next: ' + D.eff[lv + 1] : '') + '. Points each — ' + takes + '.', x ? 'GIVE ' + x.n + ' ' + ITEMS[x.id].n.toUpperCase() + ' +' + x.pts : S.tot[k] >= DEF_CAP ? 'FULL' : '', !!x, () => give(k, x)); }
      ow.row(P.body, 'Giving from: ' + (this.src === 'pack' ? 'YOUR PACK' : 'YOUR STASH'), 'Each press gives one stack of the best thing you have for that defence.', 'SWITCH', true, () => { this.src = this.src === 'pack' ? 'stash' : 'pack'; A.play('ui_click', { vol: 0.6 }); render(); });
      const sab = H.sabText(S); if (sab) ow.row(P.body, 'Sabotage this week', sab + '. Give more to make it good.', '', true, () => {});
      const L = H.ledger(S.week); ow.row(P.body, 'This week\'s ledger', L.length ? L.map((e) => e.n + (e.me ? ' (you)' : '') + ' ' + e.pts + (e.s ? ' · scouted' : '')).join(' · ') + '. Ledgers merge whenever crew share an outing.' : 'Nobody has given anything yet.', '', true, () => {});
      const holds = (ow.prog.d.stats.siege | 0); ow.row(P.body, 'Siege record', (holds ? siegeTitle(holds) + ' · ' + holds + ' week' + (holds === 1 ? '' : 's') + ' held · ' : 'No week held yet · ') + S.streak + ' in a row. Held: +XP, supplies, a harder week next. Fallen: defences keep two fifths, and everyone who helped loses a tenth of their stash.', '', true, () => {});
      const real = H.siegeDay() && !settled;
      if (this.sg) ow.row(P.body, 'The alarm is ringing', 'Get to the walls.', '', true, () => {});
      else if (real) ow.row(P.body, 'SOUND THE ALARM', 'This is the real one. It counts for the whole crew, whoever is here. ' + SIEGE_TIME / 60 + ' minutes: keep the walls standing.', 'RING IT', true, () => this.start(false));
      else ow.row(P.body, 'Run a drill', this.drilled ? 'One drill an outing.' : 'One machine walks on the walls for ' + SIEGE_TIME / 60 + ' minutes. Nothing is at stake, and it pays XP if the walls stand.', this.drilled ? '' : 'DRILL', !this.drilled, () => this.start(true)); };
    render();
  }
  tell(out) { const R = this.raid, ow = this.ow; let wait = 0; for (const e of out) { setTimeout(() => { if (R.disposed) return; if (e.held) { R.hud.banner('THE WALLS HELD', '+' + e.xp + ' XP · supplies in your stash · ' + siegeTitle(e.holds || 1) + ' ★' + (e.streak || 1), false); R.audio.sting('sting_chapter', 0.7); } else { R.hud.banner('THE COMPOUND FELL', 'The defences are in ruins · ' + e.lost + ' things gone from your stash', true); R.audio.sting('sting_death', 0.6); } }, wait); wait += 4200; ow.xpGot += e.xp + e.feats.reduce((a, f) => a + f.xp, 0); }
    ow.perk = ow.prog.perks; ow.setSquad(ow.api.view()); this.dressed = null; this.changed(); }

  // ------------------------------------------------------------ the siege
  start(drill) { const R = this.raid; if (this.sg || R.over) return; R.hud.closePanels(); if (R.isGuest) { this.ow.net.send('sgq', { drill: drill ? 1 : 0 }, R.coop.hostPeer); R.toast('You reach for the alarm'); } else this.begin(drill); }
  // host: decide what walks in, and tell everyone
  begin(drill) {
    const R = this.raid, W = R.world, H = this.home, h = this.ow.hq; const wk = H.week(); if (!drill && (!H.siegeDay() || H.d.r[wk])) drill = true; if (drill && this.drilled) return;
    const S = H.state(drill ? undefined : wk), T = drill ? { n: 1, types: ['pyre'], weak: null } : S.threat, lv = { ...S.lv }; if (T.weak) lv[T.weak] = Math.min(4, lv[T.weak] + 1);
    const ids = [], base = 200 + (this.sgN++) * 8, r = rngOf(hashN(wk) + base); const ring = W.nodes.filter((n) => { const d = Math.hypot(n.x - h.x, n.z - h.z); return d > 95 && d < 175; });
    for (let i = 0; i < T.n; i++) { const n = ring.length ? ring[Math.floor(r() * ring.length)] : W.nearestNode(-h.x * 0.3, -h.z * 0.3); const t = new Tripod(R, n, { id: base + i, type: T.types[i] === 'gleaner' ? 'gleaner' : 'pyre', hold: { x: h.x - h.sx * (30 + (i >> 1) * 8), z: h.z + (i % 2 ? 9 : -9) * (1 + (i >> 1)) * 0.6, r: 12 } }); R.tripods.push(t); if (R.coop) R.coop.sendLate(t, 't'); ids.push(t.id); }
    const max = 100 + 60 * Math.min(3, lv.wall); const d = { drill: drill ? 1 : 0, wk, ids, hp: max, max, left: SIEGE_TIME, mines: Math.min(3, lv.mines), lv: [lv.brace, lv.turret, lv.lights] };
    this.ow.net.send('sg', d); this.started(d); this.sg.tuT = 4;
  }
  started(d) {
    const R = this.raid; if (!d || typeof d !== 'object' || R.over) return; const n = (v, lo, hi) => Math.max(lo, Math.min(hi, +v || 0)); const L = Array.isArray(d.lv) ? d.lv : [];
    this.sg = { drill: !!d.drill, wk: String(d.wk || '').slice(0, 10), ids: (Array.isArray(d.ids) ? d.ids : []).slice(0, 6).map((x) => x | 0), hp: n(d.hp, 0, 1000), max: n(d.max, 1, 1000), left: n(d.left, 0, 600), mines: n(d.mines, 0, 3) | 0, brace: n(L[0], 0, 4) | 0, turret: n(L[1], 0, 4) | 0, lights: n(L[2], 0, 4) | 0, tuT: 4, mineT: 0, fxT: 0 };
    if (this.sg.drill) this.drilled = true; R.hud.closePanels(); R.hud.banner(this.sg.drill ? 'DRILL · A MACHINE WALKS ON THE WALLS' : 'THE ALARM IS RUNG', (this.sg.drill ? '' : this.sg.ids.length + ' machines are coming for the compound · ') + 'keep the walls standing for ' + mmss(this.sg.left), true);
    R.audio.play('tripod_hymn', { pos: _a.set(this.ow.hq.x, 20, this.ow.hq.z), max: 900, vol: 1 }); R.audio.sting('sting_chapter', 0.6); this.ow.combatAt = R.time; R.hud.dirty = true;
  }
  machines() { const s = this.sg; return s ? this.raid.tripods.filter((t) => s.ids.includes(t.id) && t.state !== 'dead') : []; }
  attackers() { const h = this.ow.hq; return this.machines().filter((t) => t.state !== 'stunned' && Math.hypot(t.pos.x - h.x, t.pos.z - h.z) < REACH); }
  // once a second, on the device that runs the machines
  hostTick() {
    const R = this.raid, s = this.sg, h = this.ow.hq; s.left -= 1; const alive = this.machines(), hitting = this.attackers(); const msg = {};
    for (const t of hitting) s.hp -= (t.type === 'gleaner' ? 0.8 : 1.2) * (1 - 0.12 * Math.min(3, s.lights));
    if (s.hp > 0) s.hp = Math.min(s.max, s.hp + 0.4 * Math.min(3, s.brace));
    s.mineT -= 1; if (s.mines > 0 && s.mineT <= 0) { const t = alive.find((x) => x.state !== 'stunned' && !x.mined && Math.hypot(x.pos.x - h.x, x.pos.z - h.z) < REACH + 12); if (t) { t.mined = true; s.mines--; s.mineT = 8; t.stun(); R.fx.explosion(_a.set(t.pos.x, 0.5, t.pos.z), 1.6, [0.4, 0.9, 1]); R.toast('A pulse mine catches one'); } }
    s.tuT -= 1; if (s.turret > 0 && s.tuT <= 0 && this.turretAt) { let best = null, bd = 110; for (const t of alive) { const d = Math.hypot(t.pos.x - h.x, t.pos.z - h.z); if (d < bd) { bd = d; best = t; } } if (best) { s.tuT = 5; best.hp -= [0, 40, 70, 100, 130][Math.min(4, s.turret)]; msg.tu = best.id; this.turretFx(best.id); if (best.hp <= 0) best.die(); } }
    msg.hp = Math.round(s.hp * 10) / 10; msg.left = s.left; msg.mines = s.mines; this.ow.net.send('sgs', msg); R.hud.dirty = true;
    if (s.hp <= 0) this.finish(false); else if (s.left <= 0 || !this.machines().length) this.finish(true);
  }
  finish(win) { const h = this.ow.hq; for (const t of this.machines()) t.hold = { x: -h.x * 0.45, z: -h.z * 0.45, r: 45 }; this.ow.net.send('sge', { win: win ? 1 : 0 }); this.ended(win); } // what is left of them stands off toward the middle of the map
  ended(win) {
    const R = this.raid, ow = this.ow, s = this.sg, h = ow.hq; if (!s) return; this.sg = null; R.hud.dirty = true; ow.combatAt = R.time;
    if (!win) { R.fx.explosion(_a.set(h.x, 2, h.z), 3); R.gfx.addShake(0.8); }
    if (s.drill) { R.hud.banner(win ? 'DRILL OVER · THE WALLS STOOD' : 'DRILL OVER · THE WALLS WOULD HAVE FALLEN', win ? 'Sunday will be harder' : 'Build them up before Sunday', !win); R.audio.sting(win ? 'sting_discover' : 'sting_death', 0.6); if (win) ow.award('drill', 1); return; }
    if (s.wk !== this.home.week()) return; this.home.resolve(s.wk, win, ow.myName); this.share(); this.tell(this.home.settle(ow.prog));
  }
  turretFx(id) { const R = this.raid, t = R.tripods.find((x) => x.id === id); if (!t || !this.turretAt) return; _b.set(t.pos.x, t.pos.y - 1, t.pos.z); R.fx.tracer(this.turretAt, _b, 0xff7a3a); R.fx.impact(_b, _a.set(0, 1, 0), 'alien'); R.audio.play('impact_alien', { pos: _b, max: 200, vol: 0.9 }); }

  // ------------------------------------------------------------ per second, per frame
  tick() {
    const R = this.raid; if (R.over) return;
    if (R.coop && R.coop.list.length && (this.shareT -= 1) <= 0) { this.shareT = 15; this.share(); }
    if (this.sg) { if (!R.isGuest) this.hostTick(); else { this.sg.left = Math.max(0, this.sg.left - 1); R.hud.dirty = true; } }
    if (this.sg) { const h = this.ow.hq; for (const t of this.attackers()) if (Math.random() < 0.4) { const a = Math.atan2(t.pos.x - h.x, t.pos.z - h.z) + (Math.random() - 0.5) * 0.9; _b.set(h.x + Math.max(-h.hs, Math.min(h.hs, Math.sin(a) * h.hs * 1.5)), 1 + Math.random() * 3, h.z + Math.max(-h.hs, Math.min(h.hs, Math.cos(a) * h.hs * 1.5))); _a.set(t.pos.x, t.pos.y - 1.5, t.pos.z); R.fx.tracer(_a, _b, 0xff5a2a); R.fx.explosion(_b.clone(), 0.7); R.audio.play('impact_alien', { pos: _b, max: 160, vol: 0.8 }); if (Math.hypot(R.player.pos.x - _b.x, R.player.pos.z - _b.z) < 14) R.gfx.addShake(0.25); } }
  }
  update(dt) {
    const R = this.raid, p = R.player, H = this.home; if (R.over || p.dead || !this.spot) return;
    if (this.needScout && Math.hypot(p.pos.x - this.spot.x, p.pos.z - this.spot.z) < 14) { this.scoutT += dt; R.hud.warn('COUNTING THE MACHINES · ' + Math.max(1, Math.ceil(10 - this.scoutT)), 0.4);
      if (this.scoutT >= 10) { H.scout(this.ow.myName); this.ow.award('scout', 1); const S = H.state(); R.hud.banner('SCOUTED', H.forecast(S).split('. ').slice(0, 2).join('. '), false); R.audio.sting('sting_discover', 0.6); this.share(); this.changed(); } }
  }
  targets(out) { if (this.needScout && this.spot) out.push({ x: this.spot.x, z: this.spot.z, y: 1.5, label: 'Scout the approach', c: 'obj' }); if (this.sg) for (const t of this.machines()) out.push({ x: t.pos.x, z: t.pos.z, y: 6, label: 'Siege machine', c: 'bad' }); }
  objective() { const s = this.sg; if (!s) return ''; return '<br><b>' + (s.drill ? 'DRILL' : 'HOLD THE WALLS') + '</b> · walls ' + Math.max(0, Math.round(s.hp / s.max * 100)) + '% · ' + mmss(s.left) + ' · machines ' + this.machines().length + (s.mines ? ' · mines ' + s.mines : ''); }
}

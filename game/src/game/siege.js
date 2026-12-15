// Home defence inside a free-roam outing or an open-world raid: the flag station where the crew gives materials, what the compound's
// defences look like, the scouting run, and the siege itself (a drill on any day, the real thing on Sunday).
// The siege runs on whichever device hosts the outing's AI; everyone else is told the score once a second.
// Free roam keeps the crew's ledger on the phones (home.js); in the open world the squad's ledger is on the game server.
import * as THREE from 'three';
import { ITEMS } from './data.js';
import { Tripod } from './tripod.js';
import { bagCount, bagRemove } from './inv.js';
import { Home, DEFS, DEF_KEYS, LEVELS, DEF_CAP, siegeTitle } from './home.js';
import { HQ_NAMES } from './opendata.js';

const SIEGE_TIME = 180, REACH = 58, _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const hashN = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const rngOf = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

export class Defence {
  constructor(ow) {
    this.ow = ow; const R = this.raid = ow.raid, N = ow.net; this.srv = !ow.roam; this.idle = !!ow.scav; // open world: the squad's ledger is the game server's; a Scavenger runner has no walls but may be the device that runs a siege
    this.home = this.srv ? new Home(null, { pid: ow.meId() }) : new Home(ow.prog.save); this.holds = 0; this.last = null; if (this.srv) this.sync(ow.squad);
    this.sieges = new Map(); this.sgN = 0; this.shareT = 3; this.scoutT = 0; this.src = 'pack'; this.drilled = false; this.g = null; this.turretAt = null; this.busy = false; this.pulling = false;
    const host = (from) => !!R.coop && from === R.coop.hostPeer;
    N.on('hm', (d, from) => { if (R.disposed || (ow.roam && !ow.isMate(from))) return; if (this.srv) { if (!this.idle && ow.isMate(from)) this.pull(); return; } if (this.home.merge(d)) this.changed(); });
    N.on('sgq', (d, from) => { if (R.isGuest || R.over || (ow.roam && !ow.isMate(from))) return; this.begin(d, from); });
    N.on('sg', (d, from) => { if (host(from)) this.started(d); });
    N.on('sgs', (d, from) => { if (!host(from) || !d || typeof d !== 'object') return; const sl = d.sl | 0; let s = this.sieges.get(sl); if (!s && d.f && typeof d.f === 'object') { this.started({ ...d.f, sl, hp: d.hp, left: d.left, mines: d.mines }, true); s = this.sieges.get(sl); } if (!s) return; // (d.f: the whole siege, for whoever walked in late)
      s.hp = Math.max(0, Math.min(1000, +d.hp || 0)); s.left = Math.max(0, Math.min(600, +d.left || 0)); s.mines = Math.max(0, Math.min(3, d.mines | 0)); if (typeof d.tu === 'number') this.turretFx(s, d.tu | 0); R.hud.dirty = true; });
    N.on('sge', (d, from) => { if (host(from) && d) this.ended(d.sl | 0, !!d.win); });
  }
  get sg() { return this.idle ? null : this.sieges.get(this.ow.slot) || null; } // the siege on our own walls, if there is one
  dispose() { for (const t of ['hm', 'sgq', 'sg', 'sgs', 'sge']) this.ow.net.off(t); }
  share() { this.ow.net.send('hm', this.srv ? {} : this.home.share()); } // (open world: only a nudge to squadmates to read the board again)
  changed() { if (this.idle) return; this.needScout = !this.scouting && !this.home.state().scouted; this.dress(); this.raid.hud.dirty = true; if (this.render && this.P && this.P.open()) this.render(); }
  // ---- open world: the ledger comes from the server with the squad
  sync(sq) { const h = sq && sq.home; if (!h || typeof h !== 'object') return; const d = this.home.d, o = (x) => (x && typeof x === 'object' ? x : {}); d.c = o(h.c); d.r = o(h.r); this.holds = h.holds | 0; this.last = h.last && typeof h.last === 'object' ? h.last : null; if (this.sieges) this.changed(); }
  pull() { const R = this.raid, ow = this.ow; if (this.pulling) return; this.pulling = true; setTimeout(() => { this.pulling = false; if (R.disposed) return; ow.api.call('state').then((r) => { if (r && r.ok && !R.disposed) ow.setSquad(r.squad); }); }, 700); }
  call(a, x, done) { const R = this.raid, ow = this.ow; this.busy = true; ow.api.call('home', { a, ...x }).then((r) => { this.busy = false; if (R.disposed) return; if (r && r.ok) { ow.setSquad(r.squad); if (done) done(r); this.share(); } else { R.toast((r && r.err) || 'The board did not answer.'); R.audio.play('ui_error'); } this.changed(); }); }
  // the server's last settlement, told once on each device to those who had a hand in that week
  news() { const L = this.last, S = this.raid.app.save.data.open; if (!L || S.hseen === L.week || !this.home.mine(L.week)) return []; S.hseen = L.week; this.raid.app.save.save(); return [L]; }

  // ------------------------------------------------------------ the compound, dressed to its defence levels
  build() {
    const R = this.raid, W = R.world, h = this.ow.hq; if (this.idle) return; const r = rngOf(hashN(this.home.week() + this.ow.match.map));
    const far = (q, d) => Math.hypot(q.x - h.x, q.z - h.z) > d && Math.abs(q.x) < W.half * 0.8 && Math.abs(q.z) < W.half * 0.8;
    this.spot = W.randomSpot(r, (q) => far(q, 190)) || W.randomSpot(r, (q) => far(q, 120)) || { x: 0, z: 0 };
    const out = this.srv ? this.news() : this.home.settle(this.ow.prog); this.needScout = !this.home.state().scouted; this.dress(); if (out.length) setTimeout(() => { if (!R.disposed) this.tell(out); }, 5000);
  }
  dress() {
    const R = this.raid, h = this.ow.hq; if (!h || R.disposed || this.idle) return; const S = this.home.state(), lv = S.lv, key = DEF_KEYS.map((k) => lv[k]).join(''); if (key === this.dressed) return; this.dressed = key;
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
    const ow = this.ow, R = this.raid, H = this.home, A = R.audio; const P = this.P = ow.panel('HOME DEFENCE', 'The whole ' + (this.srv ? 'squad' : 'crew') + ' builds these walls · they are tested every Sunday'); const p = R.player; P.el.classList.add('wrap');
    const have = (id) => (this.src === 'pack' ? bagCount(p.bag, id) : (ow.squad.stash || {})[id] || 0);
    const pick = (k) => { const take = DEFS[k].take; for (const id in take) { const n = Math.min(have(id), (ITEMS[id] && ITEMS[id].stack) || 1); if (n > 0) return { id, n, pts: take[id] * n }; } return null; };
    const levelled = (k, was) => { A.play('item_drop'); const now = H.state().lv[k]; if (now > was) { R.hud.banner(DEFS[k].n.toUpperCase() + ' · LEVEL ' + now, DEFS[k].eff[now], false); A.sting('sting_discover', 0.6); } };
    const give = (k, x) => { if (this.busy) return; const was = H.state().lv[k];
      if (this.srv) { const src = this.src; if (src === 'pack' && bagCount(p.bag, x.id) < x.n) return; this.call('give', { k, it: x.id, n: x.n, src }, () => { if (src === 'pack') bagRemove(p.bag, x.id, x.n); levelled(k, was); }); render(); return; }
      if (this.src === 'pack') { if (!bagRemove(p.bag, x.id, x.n)) return; } else { const st = R.app.save.data.roam.stash; if ((st[x.id] || 0) < x.n) return; st[x.id] -= x.n; if (!st[x.id]) delete st[x.id]; ow.setSquad(ow.api.view()); }
      H.give(k, x.pts, ow.myName); ow.award('give', x.pts); levelled(k, was); this.share(); this.changed(); };
    const render = this.render = () => { P.body.textContent = ''; const S = H.state(), wk = H.week(), settled = !!H.d.r[wk];
      ow.row(P.body, settled ? 'Next Sunday\'s walls' : H.siegeDay() ? 'They come today' : 'Sunday: the machines come', H.when() + ' ' + H.forecast(S) + (S.scouted ? '' : ' Walk to the marked overlook to count them.'), '', true, () => {});
      for (const k of DEF_KEYS) { const D = DEFS[k], lv = S.lv[k], x = S.tot[k] < DEF_CAP ? pick(k) : null; const need = lv < 3 ? LEVELS[lv] : DEF_CAP; const takes = Object.keys(D.take).map((id) => ITEMS[id].n + ' ' + D.take[id]).join(', ');
        ow.row(P.body, D.n + ' · level ' + lv + '/3 · ' + S.tot[k] + '/' + need, D.d + ' Now: ' + D.eff[lv] + (lv < 3 ? '. Next: ' + D.eff[lv + 1] : '') + '. Points each — ' + takes + '.', x ? 'GIVE ' + x.n + ' ' + ITEMS[x.id].n.toUpperCase() + ' +' + x.pts : S.tot[k] >= DEF_CAP ? 'FULL' : '', !!x && !this.busy, () => give(k, x)); }
      ow.row(P.body, 'Giving from: ' + (this.src === 'pack' ? 'YOUR PACK' : this.srv ? 'THE SQUAD STASH' : 'YOUR STASH'), 'Each press gives one stack of the best thing you have for that defence.', 'SWITCH', true, () => { this.src = this.src === 'pack' ? 'stash' : 'pack'; A.play('ui_click', { vol: 0.6 }); render(); });
      const sab = H.sabText(S); if (sab) ow.row(P.body, 'Sabotage this week', sab + '. Give more to make it good.', '', true, () => {});
      const L = H.ledger(S.week); ow.row(P.body, 'This week\'s ledger', L.length ? L.map((e) => e.n + (e.me ? ' (you)' : '') + ' ' + e.pts + (e.s ? ' · scouted' : '')).join(' · ') + (this.srv ? '. Kept on the squad\'s board.' : '. Ledgers merge whenever crew share an outing.') : 'Nobody has given anything yet.', '', true, () => {});
      const holds = this.srv ? this.holds : (ow.prog.d.stats.siege | 0); ow.row(P.body, 'Siege record', (holds ? siegeTitle(holds) + ' · ' + holds + ' week' + (holds === 1 ? '' : 's') + ' held · ' : 'No week held yet · ') + S.streak + (this.srv ? ' in a row. Held: season points, supplies, a harder week next. Fallen: defences keep two fifths, and the squad stash loses a tenth.' : ' in a row. Held: +XP, supplies, a harder week next. Fallen: defences keep two fifths, and everyone who helped loses a tenth of their stash.'), '', true, () => {});
      const real = H.siegeDay() && !settled;
      if (this.sg) ow.row(P.body, 'The alarm is ringing', 'Get to the walls.', '', true, () => {});
      else if (real) ow.row(P.body, 'SOUND THE ALARM', 'This is the real one. It counts for the whole ' + (this.srv ? 'squad' : 'crew') + ', whoever is here. ' + SIEGE_TIME / 60 + ' minutes: keep the walls standing.', 'RING IT', true, () => this.start(false));
      else ow.row(P.body, 'Run a drill', this.drilled ? (this.srv ? 'One drill a raid.' : 'One drill an outing.') : 'One machine walks on the walls for ' + SIEGE_TIME / 60 + (this.srv ? ' minutes. Nothing is at stake.' : ' minutes. Nothing is at stake, and it pays XP if the walls stand.'), this.drilled ? '' : 'DRILL', !this.drilled, () => this.start(true)); };
    render();
  }
  tell(out) { const R = this.raid, ow = this.ow; let wait = 0; for (const e of out) { setTimeout(() => { if (R.disposed) return; if (e.held) { R.hud.banner('THE WALLS HELD', (this.srv ? '+' + (e.pts | 0) + ' season points · supplies in the squad stash · ' : '+' + e.xp + ' XP · supplies in your stash · ') + siegeTitle(e.holds || 1) + ' ★' + (e.streak || 1), false); R.audio.sting('sting_chapter', 0.7); } else { R.hud.banner('THE COMPOUND FELL', 'The defences are in ruins · ' + (e.lost | 0) + ' things gone from ' + (this.srv ? 'the squad stash' : 'your stash'), true); R.audio.sting('sting_death', 0.6); } }, wait); wait += 4200; if (!this.srv) ow.xpGot += e.xp + e.feats.reduce((a, f) => a + f.xp, 0); }
    if (!this.srv) { ow.perk = ow.prog.perks; ow.setSquad(ow.api.view()); } this.dressed = null; this.changed(); }

  // ------------------------------------------------------------ the siege
  // Whoever reaches for the alarm says what their walls are and what is coming; the device that runs the machines
  // (in the open world it may belong to another crew) runs the siege on that compound and tells everyone the score.
  spec(drill) { const H = this.home, wk = H.week(); if (!drill && (!H.siegeDay() || H.d.r[wk])) drill = true; if (drill && this.drilled) return null;
    const S = H.state(drill ? undefined : wk), T = drill ? { types: ['pyre'], weak: null } : S.threat, lv = { ...S.lv }; if (T.weak) lv[T.weak] = Math.min(4, lv[T.weak] + 1);
    return { drill: drill ? 1 : 0, wk, ty: T.types.map((t) => (t === 'gleaner' ? 1 : 0)), lv: [lv.wall, lv.brace, lv.turret, lv.lights, lv.mines] }; }
  start(drill) { const R = this.raid; if (this.idle || this.sg || R.over) return; if (this.srv && R.timeLeft < SIEGE_TIME + 30) { R.toast('The sweep is too close to stand a siege now'); R.audio.play('ui_error'); return; } const q = this.spec(drill); if (!q) return; R.hud.closePanels(); if (R.isGuest) { this.ow.net.send('sgq', q, R.coop.hostPeer); R.toast('You reach for the alarm'); } else this.begin(q, null); }
  // host: put the machines on the map, and tell everyone
  begin(q, from) {
    const R = this.raid, W = R.world, ow = this.ow; if (!q || typeof q !== 'object' || R.over) return; const w = from ? ow.who(from) : null; if (from && (!w || w.scav)) return; if (!from && this.idle) return;
    const sl = from ? w.slot | 0 : ow.slot, h = W.hqs[sl]; if (!h || this.sieges.has(sl)) return;
    const n = (v, hi) => Math.max(0, Math.min(hi, v | 0)), L = Array.isArray(q.lv) ? q.lv : [], lv = { wall: n(L[0], 4), brace: n(L[1], 4), turret: n(L[2], 4), lights: n(L[3], 4), mines: n(L[4], 4) };
    const drill = !!q.drill, types = drill ? [0] : (Array.isArray(q.ty) ? q.ty : []).slice(0, 5); if (!types.length) types.push(0); const wk = String(q.wk || '').slice(0, 10);
    const ids = [], base = 200 + sl * 100 + ((this.sgN++) % 12) * 8, r = rngOf(hashN(wk) + base); const ring = W.nodes.filter((nd) => { const d = Math.hypot(nd.x - h.x, nd.z - h.z); return d > 95 && d < 175; });
    for (let i = 0; i < types.length; i++) { const nd = ring.length ? ring[Math.floor(r() * ring.length)] : W.nearestNode(-h.x * 0.3, -h.z * 0.3); const t = new Tripod(R, nd, { id: base + i, type: types[i] ? 'gleaner' : 'pyre', hold: { x: h.x - h.sx * (30 + (i >> 1) * 8), z: h.z + (i % 2 ? 9 : -9) * (1 + (i >> 1)) * 0.6, r: 12 } }); R.tripods.push(t); if (R.coop) R.coop.sendLate(t, 't'); ids.push(t.id); }
    const max = 100 + 60 * Math.min(3, lv.wall); const d = { sl, drill: drill ? 1 : 0, wk, ids, hp: max, max, left: SIEGE_TIME, mines: Math.min(3, lv.mines), lv: [lv.brace, lv.turret, lv.lights] };
    ow.net.send('sg', d); this.started(d);
  }
  started(d, late) {
    const R = this.raid, ow = this.ow; if (!d || typeof d !== 'object' || R.over) return; const n = (v, lo, hi) => Math.max(lo, Math.min(hi, +v || 0)); const L = Array.isArray(d.lv) ? d.lv : []; const sl = d.sl | 0, h = R.world.hqs[sl]; if (!h || this.sieges.has(sl)) return;
    const s = { sl, drill: !!d.drill, wk: String(d.wk || '').slice(0, 10), ids: (Array.isArray(d.ids) ? d.ids : []).slice(0, 6).map((x) => x | 0), hp: n(d.hp, 0, 1000), max: n(d.max, 1, 1000), left: n(d.left, 0, 600), mines: n(d.mines, 0, 3) | 0, brace: n(L[0], 0, 4) | 0, turret: n(L[1], 0, 4) | 0, lights: n(L[2], 0, 4) | 0, tuT: 4, mineT: 0, fxT: 0 };
    this.sieges.set(sl, s); R.hud.dirty = true; if (!late) R.audio.play('tripod_hymn', { pos: _a.set(h.x, 20, h.z), max: 900, vol: 1 });
    if (this.idle || sl !== ow.slot) { if (!s.drill && !late) R.toast('The machines are walking on ' + HQ_NAMES[sl]); return; }
    if (s.drill) this.drilled = true; R.hud.closePanels(); R.hud.banner(s.drill ? 'DRILL · A MACHINE WALKS ON THE WALLS' : 'THE ALARM IS RUNG', (s.drill ? '' : s.ids.length + ' machines are coming for the compound · ') + 'keep the walls standing for ' + mmss(s.left), true);
    R.audio.sting('sting_chapter', 0.6); ow.combatAt = R.time;
  }
  machines(s = this.sg) { return s ? this.raid.tripods.filter((t) => s.ids.includes(t.id) && t.state !== 'dead') : []; }
  attackers(s = this.sg) { if (!s) return []; const h = this.raid.world.hqs[s.sl]; return this.machines(s).filter((t) => t.state !== 'stunned' && Math.hypot(t.pos.x - h.x, t.pos.z - h.z) < REACH); }
  // once a second, on the device that runs the machines: every siege on the map
  hostTick() { for (const s of [...this.sieges.values()]) this.hostSiege(s); }
  hostSiege(s) {
    const R = this.raid, h = R.world.hqs[s.sl], ours = !this.idle && s.sl === this.ow.slot; s.left -= 1; const alive = this.machines(s), hitting = this.attackers(s); const msg = { sl: s.sl };
    for (const t of hitting) s.hp -= (t.type === 'gleaner' ? 0.8 : 1.2) * (1 - 0.12 * Math.min(3, s.lights));
    if (s.hp > 0) s.hp = Math.min(s.max, s.hp + 0.4 * Math.min(3, s.brace));
    s.mineT -= 1; if (s.mines > 0 && s.mineT <= 0) { const t = alive.find((x) => x.state !== 'stunned' && !x.mined && Math.hypot(x.pos.x - h.x, x.pos.z - h.z) < REACH + 12); if (t) { t.mined = true; s.mines--; s.mineT = 8; t.stun(); R.fx.explosion(_a.set(t.pos.x, 0.5, t.pos.z), 1.6, [0.4, 0.9, 1]); if (ours) R.toast('A pulse mine catches one'); } }
    s.tuT -= 1; if (s.turret > 0 && s.tuT <= 0) { let best = null, bd = 110; for (const t of alive) { const d = Math.hypot(t.pos.x - h.x, t.pos.z - h.z); if (d < bd) { bd = d; best = t; } } if (best) { s.tuT = 5; best.hp -= [0, 40, 70, 100, 130][Math.min(4, s.turret)]; msg.tu = best.id; this.turretFx(s, best.id); if (best.hp <= 0) best.die(); } }
    msg.hp = Math.round(s.hp * 10) / 10; msg.left = s.left; msg.mines = s.mines; if (s.left % 5 === 0) msg.f = { drill: s.drill ? 1 : 0, wk: s.wk, ids: s.ids, max: s.max, lv: [s.brace, s.turret, s.lights] }; this.ow.net.send('sgs', msg); R.hud.dirty = true;
    if (s.hp <= 0) this.finish(s, false); else if (s.left <= 0 || !this.machines(s).length) this.finish(s, true);
  }
  finish(s, win) { const h = this.raid.world.hqs[s.sl]; for (const t of this.machines(s)) t.hold = { x: -h.x * 0.45, z: -h.z * 0.45, r: 45 }; this.ow.net.send('sge', { sl: s.sl, win: win ? 1 : 0 }); this.ended(s.sl, win); } // what is left of them stands off toward the middle of the map
  ended(sl, win) {
    const R = this.raid, ow = this.ow, s = this.sieges.get(sl); if (!s) return; this.sieges.delete(sl); R.hud.dirty = true; const h = R.world.hqs[sl], ours = !this.idle && sl === ow.slot;
    if (!win) { R.fx.explosion(_a.set(h.x, 2, h.z), 3); if (ours || Math.hypot(R.player.pos.x - h.x, R.player.pos.z - h.z) < 60) R.gfx.addShake(0.8); }
    if (!ours) { if (!s.drill) R.toast(HQ_NAMES[sl] + (win ? ' held its walls' : ' has fallen')); return; } ow.combatAt = R.time;
    if (s.drill) { R.hud.banner(win ? 'DRILL OVER · THE WALLS STOOD' : 'DRILL OVER · THE WALLS WOULD HAVE FALLEN', win ? 'Sunday will be harder' : 'Build them up before Sunday', !win); R.audio.sting(win ? 'sting_discover' : 'sting_death', 0.6); if (win) ow.award('drill', 1); return; }
    if (s.wk !== this.home.week()) return;
    if (this.srv) { this.call('resolve', { held: win ? 1 : 0 }, () => this.tell(this.news())); return; }
    this.home.resolve(s.wk, win, ow.myName); this.share(); this.tell(this.home.settle(ow.prog));
  }
  turretAtOf(s) { const h = this.raid.world.hqs[s.sl]; return _c.set(h.x + h.sx * (h.hs - 2), 5.3 + Math.min(3, s.turret), h.z + h.sz * (h.hs - 2)); }
  turretFx(s, id) { const R = this.raid, t = R.tripods.find((x) => x.id === id); if (!t || !s.turret) return; _b.set(t.pos.x, t.pos.y - 1, t.pos.z); R.fx.tracer(this.turretAtOf(s), _b, 0xff7a3a); R.fx.impact(_b, _a.set(0, 1, 0), 'alien'); R.audio.play('impact_alien', { pos: _b, max: 200, vol: 0.9 }); }

  // ------------------------------------------------------------ per second, per frame
  tick() {
    const R = this.raid; if (R.over) return;
    if (!this.srv && R.coop && R.coop.list.length && (this.shareT -= 1) <= 0) { this.shareT = 15; this.share(); }
    if (this.sieges.size) { if (!R.isGuest) this.hostTick(); else for (const s of this.sieges.values()) s.left = Math.max(0, s.left - 1); R.hud.dirty = true; }
    for (const s of this.sieges.values()) { const h = R.world.hqs[s.sl]; for (const t of this.attackers(s)) if (Math.random() < 0.4) { const a = Math.atan2(t.pos.x - h.x, t.pos.z - h.z) + (Math.random() - 0.5) * 0.9; _b.set(h.x + Math.max(-h.hs, Math.min(h.hs, Math.sin(a) * h.hs * 1.5)), 1 + Math.random() * 3, h.z + Math.max(-h.hs, Math.min(h.hs, Math.cos(a) * h.hs * 1.5))); _a.set(t.pos.x, t.pos.y - 1.5, t.pos.z); R.fx.tracer(_a, _b, 0xff5a2a); R.fx.explosion(_b.clone(), 0.7); R.audio.play('impact_alien', { pos: _b, max: 160, vol: 0.8 }); if (Math.hypot(R.player.pos.x - _b.x, R.player.pos.z - _b.z) < 14) R.gfx.addShake(0.25); } }
  }
  update(dt) {
    const R = this.raid, p = R.player, H = this.home; if (this.idle || R.over || p.dead || !this.spot) return;
    if (this.needScout && Math.hypot(p.pos.x - this.spot.x, p.pos.z - this.spot.z) < 14) { this.scoutT += dt; R.hud.warn('COUNTING THE MACHINES · ' + Math.max(1, Math.ceil(10 - this.scoutT)), 0.4);
      if (this.scoutT >= 10) { const done = () => { this.scouting = false; this.ow.award('scout', 1); const S = H.state(); R.hud.banner('SCOUTED', H.forecast(S).split('. ').slice(0, 2).join('. '), false); R.audio.sting('sting_discover', 0.6); };
        if (this.srv) { this.scouting = true; this.needScout = false; this.scoutT = 0; this.call('scout', {}, done); } else { H.scout(this.ow.myName); done(); this.share(); this.changed(); } } }
  }
  targets(out) { if (this.idle) return; if (this.needScout && this.spot) out.push({ x: this.spot.x, z: this.spot.z, y: 1.5, label: 'Scout the approach', c: 'obj' }); const s = this.sg; if (s) for (const t of this.machines(s)) out.push({ x: t.pos.x, z: t.pos.z, y: 6, label: 'Siege machine', c: 'bad' }); }
  objective() { const s = this.sg; if (!s) return ''; return '<br><b>' + (s.drill ? 'DRILL' : 'HOLD THE WALLS') + '</b> · walls ' + Math.max(0, Math.round(s.hp / s.max * 100)) + '% · ' + mmss(s.left) + ' · machines ' + this.machines(s).length + (s.mines ? ' · mines ' + s.mines : ''); }
}

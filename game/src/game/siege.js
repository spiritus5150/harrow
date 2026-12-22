// Home defence inside a free-roam outing or an open-world raid: the flag station where the crew gives materials, what the compound's
// defences look like, the scouting run, and the siege itself (a drill on any day, the real thing on Sunday).
// The siege runs on whichever device hosts the outing's AI; everyone else is told the score once a second.
// Free roam keeps the crew's ledger on the phones (home.js); in the open world the squad's ledger is on the game server.
import * as THREE from 'three';
import { ITEMS } from './data.js';
import { Tripod } from './tripod.js';
import { bagCount, bagRemove } from './inv.js';
import { Home, DEFS, DEF_KEYS, LEVELS, DEF_CAP, siegeTitle } from './home.js';
import { HQ_NAMES, HQ_UP, ROOM } from './opendata.js';
import { MODS, MOD_KEYS, MUFFLE, YARD, GRID, WALL_TIERS, PAINTS, TRIMS, EMBLEMS, FLAGS, DECOR, SIGN_MAX, cellAt, cleanBase, cleanLv, cleanSign, defaultPlan, unlocked, hqSpec, specKey, seedOf, dmgOf } from './hqbuild.js';
import * as HQB from './hqbuild.js';
import { HQView, disposeHqTex } from './hqview.js';

const SIEGE_TIME = 180, REACH = 58, MEND = 25, MEND_WITH = ['timber', 'rebar', 'scrap'], _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const hashN = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const rngOf = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const needText = (M) => (M.need ? ((DEFS[M.need[0]] || HQ_UP[M.need[0]] || {}).n || M.need[0]) + ' level ' + M.need[1] : '');
// the rules (hqbuild.js, also the server's) name what is missing by its key: "watch level 1". Shown, it gets the name the BUILD list uses.
const errText = (s) => String(s).replace(/^That needs (\w+) level/, (m, k) => 'That needs ' + ((DEFS[k] || HQ_UP[k] || {}).n || k) + ' level');
// How broken a besieged wall is drawn (0-3). It breaks the moment the walls' health crosses a line, but is only drawn whole again once they
// are DMG_BACK of their strength clear of it: bracing and a machine's fire trade blows round a line every second, and each change of tier
// rebuilds the compound.
const DMG_BACK = 0.08, tierOf = (s) => { if (!s) return 0; const d = dmgOf(s.hp, s.max), was = s.dt | 0; if (d > was) s.dt = d; else if (d < was) s.dt = Math.min(was, dmgOf(s.hp - DMG_BACK * s.max, s.max)); return s.dt | 0; };
const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

export class Defence {
  static hq = HQB; // (tests reach the generator and its rules through here)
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
    // every crew's base as built: each phone says what its own squad's compound is (levels, plan, paint), and every other phone
    // builds that. Never trusted: it is cleaned to known ids and small numbers, and only ever dresses the sender's own compound.
    this.bases = new Map(); this.views = []; this.tab = 'def'; this.sel = -1; this.pickM = ''; this.rot = 0; this.moving = -1; this.hbT = 2; this.genT = 6; this.mendAt = {}; this.troT = 0;
    N.on('hb', (d, from) => { if (R.disposed || !d || typeof d !== 'object') return; const w = ow.who(from); if (!w || w.scav) return; if (ow.roam ? !host(from) : (w.slot | 0) === ow.slot && !this.idle) return; // (our own comes from the squad's record; in HQ Defense the crew stands in the host's compound)
      this.bases.set(ow.roam ? ow.slot : w.slot | 0, { L: cleanLv(d.L), base: cleanBase(d.b), seed: (+d.s || 0) >>> 0, guns: Math.max(0, Math.min(6, d.g | 0)) }); this.dress(); });
    N.on('sgr', (d, from) => { if (R.isGuest || !d) return; const w = ow.who(from), s = this.sieges.get(d.sl | 0); if (!w || !s || (w.slot | 0) !== s.sl || R.time - (this.mendAt[from] || -9) < 2) return; this.mendAt[from] = R.time; s.hp = Math.min(s.max, s.hp + MEND); });
  }
  get sg() { return this.idle ? null : this.sieges.get(this.ow.slot) || null; } // the siege on our own walls, if there is one
  dispose() { for (const t of ['hm', 'sgq', 'sg', 'sgs', 'sge', 'hb', 'sgr']) this.ow.net.off(t); for (const v of this.views) v.dispose(); this.views = []; disposeHqTex(); }
  share() { this.ow.net.send('hm', this.srv ? {} : this.home.share()); this.hbT = Math.min(this.hbT, 1); } // (open world: only a nudge to squadmates to read the board again)
  changed() { if (this.idle) { this.dress(); return; } this.needScout = !this.scouting && !this.home.state().scouted; this.dress(); this.raid.hud.dirty = true; const ae = document.activeElement; if (this.render && this.P && this.P.open() && !(ae && ae.tagName === 'INPUT')) this.render(); } // (never redraw the panel under somebody typing the gate's name)
  // ---- open world: the ledger comes from the server with the squad
  sync(sq) { const h = sq && sq.home; if (!h || typeof h !== 'object') { if (this.sieges) this.dress(); return; } const d = this.home.d, o = (x) => (x && typeof x === 'object' ? x : {}); d.c = o(h.c); d.r = o(h.r); this.holds = h.holds | 0; this.last = h.last && typeof h.last === 'object' ? h.last : null; if (this.sieges) this.changed(); }
  pull() { const R = this.raid, ow = this.ow; if (this.pulling) return; this.pulling = true; setTimeout(() => { this.pulling = false; if (R.disposed) return; ow.api.call('state').then((r) => { if (r && r.ok && !R.disposed) ow.setSquad(r.squad); }); }, 700); }
  call(a, x, done) { const R = this.raid, ow = this.ow; this.busy = true; ow.api.call('home', { a, ...x }).then((r) => { this.busy = false; if (R.disposed) return; if (r && r.ok) { ow.setSquad(r.squad); if (done) done(r); this.share(); } else { R.toast((r && r.err) || 'The board did not answer.'); R.audio.play('ui_error'); } this.changed(); }); }
  // the server's last settlement, told once on each device to those who had a hand in that week
  news() { const L = this.last, S = this.raid.app.save.data.open; if (!L || S.hseen === L.week || !this.home.mine(L.week)) return []; S.hseen = L.week; this.raid.app.save.save(); return [L]; }

  // ------------------------------------------------------------ the compound, dressed to its defence levels
  build() {
    const R = this.raid, W = R.world, h = this.ow.hq, ow = this.ow; this.views = W.hqs.map((q) => new HQView(R, q, ow.slice ? (x, z) => x > ow.slice.x0 && x < ow.slice.x1 && z > ow.slice.z0 && z < ow.slice.z1 : null)); // every compound on the map is a building, ours or not
    if (this.idle) { this.dress(); return; } const r = rngOf(hashN(this.home.week() + this.ow.match.map));
    const far = (q, d) => Math.hypot(q.x - h.x, q.z - h.z) > d && Math.abs(q.x) < W.half * 0.8 && Math.abs(q.z) < W.half * 0.8;
    this.spot = W.randomSpot(r, (q) => far(q, 190)) || W.randomSpot(r, (q) => far(q, 120)) || { x: 0, z: 0 };
    const out = this.srv ? this.news() : this.home.settle(this.ow.prog); this.needScout = !this.home.state().scouted; this.dress(); if (out.length) setTimeout(() => { if (!R.disposed) this.tell(out); }, 5000);
  }
  dress() {
    const R = this.raid, ow = this.ow, W = R.world; if (R.disposed || !this.views.length) return;
    for (const v of this.views) { const h = v.h, own = !this.idle && h.i === ow.slot, D = this.dataOf(h.i), s = this.sieges.get(h.i), o = { seed: D.seed, dmg: tierOf(s), dseed: s ? hashN(s.wk) + s.sl : 0, guns: D.guns }, key = specKey(D.L, D.base, o); if (key === v.key) continue; v.key = key; v.dmg = o.dmg;
      v.apply(hqSpec(h, D.L, D.base, o)); if (own) { this.g = v.g; this.me = v; const p = R.player; if (p && !p.dead && W.hqAt(p.pos.x, p.pos.z) === h && p.pos.y < 0.5 && W.blocked(p.pos.x, p.pos.z, 0.3)) { const q = W.nearestFree(p.pos.x, p.pos.z) || [h.spawn.x, h.spawn.z]; p.pos.x = q[0]; p.pos.z = q[1]; } } } // (nobody is ever built into a wall)
  }
  // ---- what each compound is built from. Ours: the ledger's defence levels, the squad's upgrades and its plan. Another crew's: what its phones said.
  levels() { return { ...(this.ow.squad.up || {}), ...this.home.state().lv }; }
  seed() { return seedOf(this.srv ? this.ow.squad.id || this.ow.sid : this.home.d.pid); }
  guns() { const st = this.ow.squad.stash || {}; let n = 0; for (const id in st) if (ITEMS[id] && ITEMS[id].cat === 'weapon') n += st[id]; return Math.min(6, n); }
  // trophies come from what was really done: the save's feats in HQ Defense; in a Raid what this phone has counted, kept (largest wins) on the squad's record
  tro() { const R = this.raid, S = R.app.save.data; if (!this.srv) { const st = (this.ow.prog && this.ow.prog.d.stats) || {}; return { boss: st.boss | 0, tripod: st.tripod | 0, free: st.free | 0, gen: S.prestige | 0, holds: st.siege | 0 }; } const t = (S.open && S.open.tro) || {}; return { boss: t.boss | 0, tripod: t.tripod | 0, free: t.free | 0, gen: this.ow.gen | 0, holds: this.holds | 0 }; }
  mine() { const b = cleanBase(this.ow.squad.base); if (!this.srv) b.tro = this.tro(); return b; }
  guest() { return !this.srv && this.raid.isGuest && this.bases.has(this.ow.slot); } // HQ Defense with a crew: everybody stands in the host's compound
  dataOf(sl) { if (!this.idle && sl === this.ow.slot && !this.guest()) return { L: this.levels(), base: this.mine(), seed: this.seed(), guns: this.guns() }; return this.bases.get(sl) || { L: {}, base: cleanBase(null), seed: 7919 * (sl + 1), guns: 0 }; }
  hello() { if (this.idle || this.guest()) return; const D = this.dataOf(this.ow.slot); this.ow.net.send('hb', { L: cleanLv(D.L), b: D.base, s: D.seed, g: D.guns }); }
  get spec3() { return this.me ? this.me.spec : null; } // our own compound as it stands
  heal() { const S = this.spec3; return S ? 2 * S.ward : 0; } // infirmary bunks: health a second on top of the walls' own
  // a kill that leaves a mark on the base (open.js award). In a Raid this phone keeps the count and tells the squad's record.
  feat(kind, n = 1) { if (this.idle || !['boss', 'tripod', 'free'].includes(kind)) return; if (this.srv) { const S = this.raid.app.save, o = S.data.open, t = o.tro || (o.tro = {}); t[kind] = Math.min(999, (t[kind] | 0) + Math.max(1, n | 0)); S.save(); this.troT = 4; } else queueMicrotask(() => { if (!this.raid.disposed) this.dress(); }); } // (free roam counts it in the save a line after telling us)
  baseCall(e, done) { const R = this.raid, ow = this.ow; if (this.busy) return; this.busy = true; ow.api.call('base', e).then((r) => { this.busy = false; if (R.disposed) return; if (r && r.ok) { ow.setSquad(r.squad); if (done) done(r); this.share(); } else { R.toast((r && r.err && errText(r.err)) || 'The board did not answer.'); R.audio.play('ui_error'); } this.changed(); }); }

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
    const render = this.render = () => { P.body.textContent = ''; if (this.tabs(P)) return; const S = H.state(), wk = H.week(), settled = !!H.d.r[wk];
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
  // ------------------------------------------------------------ the plan table: build mode and paint
  // Three tabs on the flag's panel. BUILD is a plan of the yard: pick a square, pick what goes there (it stands in the yard
  // as a ghost while you decide), turn it, build it. Everything is buttons, so touch, a mouse and a gamepad's focus ring all work.
  tabs(P) {
    const R = this.raid, A = R.audio, bar = el('div', 'hq-tabs'); for (const [k, n] of [['def', 'DEFENCES'], ['build', 'BUILD'], ['look', 'COLOURS']]) { const b = el('button', 'x' + (this.tab === k ? ' pri' : ''), n); b.onclick = () => { this.tab = k; this.moving = -1; A.play('ui_click', { vol: 0.6 }); this.render(); }; bar.appendChild(b); }
    P.body.appendChild(bar); P.el.classList.toggle('hqb', this.tab === 'build'); if (this.tab === 'def') { this.showGhost(); return false; }
    if (this.guest()) { this.ow.row(P.body, 'This is the host\'s compound', 'A crew in HQ Defense stands in the compound of whoever hosts the outing. Build and paint your own when you host, or go out alone.', '', true, () => {}); this.showGhost(); return true; }
    if (this.tab === 'build') this.buildTab(P); else this.lookTab(P); return true;
  }
  showGhost() { const v = this.me; if (!v) return; const on = this.tab === 'build' && this.sel >= 0 && this.pickM && this.P && this.P.open(); if (!on) { if (this.ghostKey) { this.ghostKey = ''; v.ghost(null); } return; }
    const key = this.pickM + this.sel + this.rot; if (key === this.ghostKey) return; this.ghostKey = key; const L = { ...this.levels() }, M = MODS[this.pickM]; if (M.need) L[M.need[0]] = Math.max(L[M.need[0]] | 0, M.need[1]);
    const S = hqSpec(v.h, L, { plan: [{ m: this.pickM, c: this.sel, r: this.rot }], cos: this.mine().cos }, { seed: this.seed() }); v.ghost(S.boxes.slice(S.m0).concat(S.glow.slice(S.g0)), unlocked(this.pickM, this.levels()));
    const p = this.raid.player, c = cellAt(this.sel); if (p) p.camYaw = Math.atan2(v.h.x - v.h.sx * c[0] - p.pos.x, v.h.z - v.h.sz * c[1] - p.pos.z); } // (turn to look at the square being built on)
  buildTab(P) {
    const ow = this.ow, R = this.raid, A = R.audio, B = P.body, L = this.levels(), base = this.mine(), seed = this.seed(), raw = base.plan || defaultPlan(L, seed), st = ow.squad.stash || {}; if (this.moving >= 0 && !raw[this.moving]) this.moving = -1; // (the plan can shrink under a pending move: a squadmate took the thing down)
    const go = (e, done) => { if (this.busy) return; this.baseCall(e, (r) => { A.play('item_drop'); if (done) done(r); }); this.render(); }, have = (cost) => Object.keys(cost).every((k) => (st[k] || 0) >= cost[k]), cost = (c) => Object.keys(c).map((k) => c[k] + ' ' + ITEMS[k].n + ' (' + (st[k] || 0) + ')').join(' · ');
    const T = WALL_TIERS[L.wall], N = WALL_TIERS[L.wall + 1]; ow.row(B, 'Walls · ' + T.n + ' · Ramparts ' + L.wall + '/3', T.d + ' ' + T.tac + (N ? ' NEXT — ' + N.n + ': ' + N.d + ' ' + N.tac + ' Give rebar under DEFENCES.' : ''), '', true, () => {});
    // the plan: gate on the right. Yard squares are buttons; the rest shows what already stands there.
    const FIX = { 6: 'tent', 12: 'tent', 18: 'tent', 24: 'tent', 2: 'stash', 32: 'bench', 15: 'fire', 21: 'fire', 4: 'radio', 34: 'hatch', 17: 'GATE ▸', 23: 'GATE ▸' }, g = el('div', 'hq-plan');
    for (let c = 0; c < GRID * GRID; c++) { const i = raw.findIndex((e) => e.c === c), e = raw[i]; if (!YARD.includes(c)) { g.appendChild(el('span', 'c', FIX[c] || '')); continue; }
      const b = el('button', 'c y' + (this.sel === c ? ' on' : '') + (e ? ' m' : '') + (e && !unlocked(e.m, L) ? ' off' : ''), e ? MODS[e.m].g + ' ' + '▲▶▼◀'[e.r & 3] : this.moving >= 0 ? '◌' : '+');
      b.onclick = () => { A.play('ui_click', { vol: 0.6 }); if (this.moving >= 0 && !e) { const i2 = this.moving; this.moving = -1; this.sel = c; go({ a: 'move', i: i2, c, r: raw[i2] ? raw[i2].r : 0 }); return; } this.moving = -1; this.sel = c; this.pickM = ''; this.render(); }; g.appendChild(b); }
    B.appendChild(g);
    const i = raw.findIndex((e) => e.c === this.sel), e = raw[i];
    if (this.moving >= 0) ow.row(B, 'Moving the ' + MODS[raw[this.moving].m].n, 'Pick a free yard square (◌). Moving costs nothing.', 'CANCEL', true, () => { this.moving = -1; this.render(); });
    else if (e) { const M = MODS[e.m], C = M.cost, back = e.f ? '' : Object.keys(C).filter((k) => C[k] >= 2).map((k) => Math.floor(C[k] / 2) + ' ' + ITEMS[k].n).join(', ');
      ow.row(B, M.n + (unlocked(e.m, L) ? '' : ' · in crates'), M.d + ' ' + M.tac + (unlocked(e.m, L) ? '' : ' Its upgrade was wiped with the season: it stands again when ' + needText(M) + ' is back.'), '', true, () => {});
      ow.row(B, 'Turn it', 'A quarter turn. Free.', 'TURN', true, () => go({ a: 'move', i, c: e.c, r: (e.r + 1) & 3 })); ow.row(B, 'Move it', 'To another yard square. Free.', 'MOVE', true, () => { this.moving = i; this.render(); });
      if (e.m === 'gen' && !e.x) ow.row(B, 'Muffle it', 'Sandbags and blankets round the engine: it stops drawing attention. ' + cost(MUFFLE), 'MUFFLE', have(MUFFLE), () => go({ a: 'muffle', i }));
      ow.row(B, 'Take it down', back ? 'Half the materials come back: ' + back + '.' : 'It came with the upgrade: nothing comes back.', 'REMOVE', true, () => go({ a: 'remove', i }, () => { this.sel = -1; })); }
    else if (this.sel >= 0) { const left = MOD_KEYS.filter((m) => !raw.some((x) => x.m === m)); if (!left.length) ow.row(B, 'Everything is built', 'Move or take down what stands to change the yard.', '', true, () => {});
      if (this.pickM) { const M = MODS[this.pickM], ok = unlocked(this.pickM, L); ow.row(B, 'BUILD THE ' + M.n.toUpperCase() + ' HERE', (ok ? cost(M.cost) : 'Needs ' + needText(M) + ' first') + ' · facing ' + ['north', 'east', 'south', 'west'][this.rot], 'BUILD', ok && have(M.cost), () => go({ a: 'place', m: this.pickM, c: this.sel, r: this.rot }, () => { this.pickM = ''; })).classList.add('pri'); ow.row(B, 'Turn it', 'The stair, the open side or the barrel swings a quarter turn. Watch the ghost in the yard.', 'TURN', true, () => { this.rot = (this.rot + 1) & 3; A.play('ui_click', { vol: 0.6 }); this.render(); }); }
      for (const m of left) { const M = MODS[m], ok = unlocked(m, L); ow.row(B, M.n + (ok ? '' : ' · needs ' + needText(M)), M.d + ' ' + M.tac + ' — ' + cost(M.cost), this.pickM === m ? '◉' : 'PICK', true, () => { this.pickM = m; A.play('ui_click', { vol: 0.6 }); this.render(); }).classList.toggle('lock', !ok); } }
    else { ow.row(B, 'Pick a square', 'Seven yard squares, nine things to build: no two compounds come out alike. Placing costs materials from the ' + (this.srv ? 'squad stash' : 'stash') + '; moving and turning are free; taking down gives half back.', '', true, () => {});
      for (const m of MOD_KEYS) { const M = MODS[m], on = raw.some((x) => x.m === m), ok = unlocked(m, L); ow.row(B, M.n + (on ? ' · built' : ok ? ' · ready to build' : ' · needs ' + needText(M)), M.d + ' ' + M.tac + (on ? '' : ' — ' + cost(M.cost)), '', true, () => {}).classList.toggle('lock', !ok && !on); } }
    this.showGhost();
  }
  lookTab(P) {
    const ow = this.ow, R = this.raid, A = R.audio, B = P.body, base = this.mine(), cos = this.cosEdit || (this.cosEdit = { ...base.cos }), hex = (c) => '#' + c.toString(16).padStart(6, '0');
    const save = () => { clearTimeout(this.cosT); this.cosT = setTimeout(() => { if (!R.disposed) this.baseCall({ a: 'cos', cos }, () => { this.cosEdit = null; }); }, 600); };
    const pick = (title, key, list, colour) => { const w = el('div', 'brief'); w.appendChild(el('h4', '', title)); const row = el('div', 'room-row'); list.forEach((v, i) => { const b = el('button', 'x' + (cos[key] === i ? ' pri' : ''), colour ? '' : v); if (colour) { b.style.background = v; b.style.minWidth = '44px'; b.style.minHeight = '30px'; b.style.outline = cos[key] === i ? '2px solid #fff' : 'none'; } b.onclick = () => { cos[key] = i; A.play('ui_click', { vol: 0.6 }); save(); this.render(); }; row.appendChild(b); }); w.appendChild(row); B.appendChild(w); };
    ow.row(B, 'Yours to paint', 'Nothing here costs anything or changes a fight. Every crew on the map sees your compound as you leave it' + (this.srv ? ', and so does the squad.' : '.'), '', true, () => {});
    { const w = el('div', 'brief'); w.appendChild(el('h4', '', 'Name over the gate')); const inp = el('input', 'room-in'); inp.type = 'text'; inp.maxLength = SIGN_MAX; inp.value = cos.sign || ''; inp.style.width = '100%'; inp.style.letterSpacing = '.12em'; inp.onkeydown = (e) => e.stopPropagation(); inp.onkeyup = (e) => e.stopPropagation(); inp.oninput = () => { cos.sign = inp.value; save(); }; inp.onchange = () => { cos.sign = cleanSign(inp.value); inp.value = cos.sign; }; w.appendChild(inp); w.appendChild(el('div', 'meta', 'Letters, numbers and a little punctuation · ' + SIGN_MAX + ' at most · rude names come back blank')); B.appendChild(w); }
    pick('Wall paint', 'paint', PAINTS.map((p) => hex(p[1])), true); pick('Trim', 'trim', TRIMS.map((p) => hex(p[1])), true); pick('Stencil on the gate wall', 'emblem', EMBLEMS, false); pick('Gate banners', 'flag', FLAGS, false); pick('Banner colour', 'banner', ROOM.banner, true); pick('String lamps', 'lamps', ['#333'].concat(ROOM.light), true); pick('Yard', 'decor', DECOR, false);
    const t = base.tro, have = [t.boss ? 'a raid boss\'s core over the gate (' + t.boss + ')' : '', t.tripod >= 5 ? 'Tripod hull for roofing (' + t.tripod + ' felled)' : '', t.free ? t.free + ' tally marks by the gate for captives freed' : '', t.holds ? t.holds + ' pennant' + (t.holds === 1 ? '' : 's') + ' for Sundays held' : '', t.gen ? 'the numeral of generation ' + t.gen : ''].filter(Boolean);
    ow.row(B, 'Trophies', (have.length ? 'Earned: ' + have.join(' · ') + '. ' : 'None yet. ') + 'They cannot be bought: bring down a raid boss for its core, fell 5 Tripods for hull roofing (' + Math.min(5, t.tripod) + '/5), free captives for tally marks, hold a Sunday for a pennant, hand the place on for a numeral.', '', true, () => {});
    this.showGhost();
  }
  tell(out) { const R = this.raid, ow = this.ow; let wait = 0; for (const e of out) { setTimeout(() => { if (R.disposed) return; if (e.held) { R.hud.banner('THE WALLS HELD', (this.srv ? '+' + (e.pts | 0) + ' season points · supplies in the squad stash · ' : '+' + e.xp + ' XP · supplies in your stash · ') + siegeTitle(e.holds || 1) + ' ★' + (e.streak || 1), false); R.audio.sting('sting_chapter', 0.7); } else { R.hud.banner('THE COMPOUND FELL', 'The defences are in ruins · ' + (e.lost | 0) + ' things gone from ' + (this.srv ? 'the squad stash' : 'your stash'), true); R.audio.sting('sting_death', 0.6); } }, wait); wait += 4200; if (!this.srv) ow.xpGot += e.xp + e.feats.reduce((a, f) => a + f.xp, 0); }
    if (!this.srv) { ow.perk = ow.prog.perks; ow.setSquad(ow.api.view()); } this.dressed = null; this.changed(); }

  // ------------------------------------------------------------ the siege
  // Whoever reaches for the alarm says what their walls are and what is coming; the device that runs the machines
  // (in the open world it may belong to another crew) runs the siege on that compound and tells everyone the score.
  spec(drill) { const H = this.home, wk = H.week(); if (!drill && (!H.siegeDay() || H.d.r[wk])) drill = true; if (drill && this.drilled) return null;
    const S = H.state(drill ? undefined : wk), T = drill ? { types: ['pyre'], weak: null } : S.threat, lv = { ...S.lv }; if (T.weak) lv[T.weak] = Math.min(4, lv[T.weak] + 1);
    return { drill: drill ? 1 : 0, wk, ty: T.types.map((t) => (t === 'gleaner' ? 1 : 0)), lv: [lv.wall, lv.brace, lv.turret, lv.lights, lv.mines], g: this.spec3 && this.spec3.gen ? 1 : 0 }; } // (g: a generator stands in the yard and runs the lens hot)
  start(drill) { const R = this.raid; if (this.idle || this.sg || R.over) return; if (this.srv && R.timeLeft < SIEGE_TIME + 30) { R.toast('The sweep is too close to stand a siege now'); R.audio.play('ui_error'); return; } const q = this.spec(drill); if (!q) return; R.hud.closePanels(); if (R.isGuest) { this.ow.net.send('sgq', q, R.coop.hostPeer); R.toast('You reach for the alarm'); } else this.begin(q, null); }
  // host: put the machines on the map, and tell everyone
  begin(q, from) {
    const R = this.raid, W = R.world, ow = this.ow; if (!q || typeof q !== 'object' || R.over) return; const w = from ? ow.who(from) : null; if (from && (!w || w.scav)) return; if (!from && this.idle) return;
    const sl = from ? w.slot | 0 : ow.slot, h = W.hqs[sl]; if (!h || this.sieges.has(sl)) return;
    const n = (v, hi) => Math.max(0, Math.min(hi, v | 0)), L = Array.isArray(q.lv) ? q.lv : [], lv = { wall: n(L[0], 4), brace: n(L[1], 4), turret: n(L[2], 4), lights: n(L[3], 4), mines: n(L[4], 4) };
    const drill = !!q.drill, types = drill ? [0] : (Array.isArray(q.ty) ? q.ty : []).slice(0, 5); if (!types.length) types.push(0); const wk = String(q.wk || '').slice(0, 10);
    const ids = [], base = 200 + sl * 100 + ((this.sgN++) % 12) * 8, r = rngOf(hashN(wk) + base); const ring = W.nodes.filter((nd) => { const d = Math.hypot(nd.x - h.x, nd.z - h.z); return d > 95 && d < 175; });
    for (let i = 0; i < types.length; i++) { const nd = ring.length ? ring[Math.floor(r() * ring.length)] : W.nearestNode(-h.x * 0.3, -h.z * 0.3); const t = new Tripod(R, nd, { id: base + i, type: types[i] ? 'gleaner' : 'pyre', hold: { x: h.x - h.sx * (30 + (i >> 1) * 8), z: h.z + (i % 2 ? 9 : -9) * (1 + (i >> 1)) * 0.6, r: 12 } }); R.tripods.push(t); if (R.coop) R.coop.sendLate(t, 't'); ids.push(t.id); }
    const max = 100 + 60 * Math.min(3, lv.wall); const d = { sl, drill: drill ? 1 : 0, wk, ids, hp: max, max, left: SIEGE_TIME, mines: Math.min(3, lv.mines), lv: [lv.brace, lv.turret, lv.lights, q.g ? 1 : 0] };
    ow.net.send('sg', d); this.started(d);
  }
  started(d, late) {
    const R = this.raid, ow = this.ow; if (!d || typeof d !== 'object' || R.over) return; const n = (v, lo, hi) => Math.max(lo, Math.min(hi, +v || 0)); const L = Array.isArray(d.lv) ? d.lv : []; const sl = d.sl | 0, h = R.world.hqs[sl]; if (!h || this.sieges.has(sl)) return;
    const s = { sl, drill: !!d.drill, wk: String(d.wk || '').slice(0, 10), ids: (Array.isArray(d.ids) ? d.ids : []).slice(0, 6).map((x) => x | 0), hp: n(d.hp, 0, 1000), max: n(d.max, 1, 1000), left: n(d.left, 0, 600), mines: n(d.mines, 0, 3) | 0, brace: n(L[0], 0, 4) | 0, turret: n(L[1], 0, 4) | 0, lights: n(L[2], 0, 4) | 0, gen: L[3] ? 1 : 0, tuT: 4, mineT: 0, fxT: 0 };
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
    s.tuT -= 1; if (s.turret > 0 && s.tuT <= 0) { let best = null, bd = 110; for (const t of alive) { const d = Math.hypot(t.pos.x - h.x, t.pos.z - h.z); if (d < bd) { bd = d; best = t; } } if (best) { s.tuT = s.gen ? 4 : 5; best.hp -= [0, 40, 70, 100, 130][Math.min(4, s.turret)]; msg.tu = best.id; this.turretFx(s, best.id); if (best.hp <= 0) best.die(); } }
    msg.hp = Math.round(s.hp * 10) / 10; msg.left = s.left; msg.mines = s.mines; if (s.left % 5 === 0) msg.f = { drill: s.drill ? 1 : 0, wk: s.wk, ids: s.ids, max: s.max, lv: [s.brace, s.turret, s.lights, s.gen] }; this.ow.net.send('sgs', msg); R.hud.dirty = true;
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
  turretAtOf(s) { const h = this.raid.world.hqs[s.sl], v = this.views[s.sl], t = v && v.spec && v.spec.turret; return t ? _c.set(h.x + t.x, t.y, h.z + t.z) : _c.set(h.x + h.sx * (h.hs - 2), 5.3 + Math.min(3, s.turret), h.z + h.sz * (h.hs - 2)); } // from the emplacement, wherever that squad stood it
  turretFx(s, id) { const R = this.raid, t = R.tripods.find((x) => x.id === id); if (!t || !s.turret) return; _b.set(t.pos.x, t.pos.y - 1, t.pos.z); R.fx.tracer(this.turretAtOf(s), _b, 0xff7a3a); R.fx.impact(_b, _a.set(0, 1, 0), 'alien'); R.audio.play('impact_alien', { pos: _b, max: 200, vol: 0.9 }); }

  // ------------------------------------------------------------ per second, per frame
  tick() {
    const R = this.raid; if (R.over) return;
    if (!this.srv && R.coop && R.coop.list.length && (this.shareT -= 1) <= 0) { this.shareT = 15; this.share(); }
    if ((this.hbT -= 1) <= 0) { this.hbT = 20; this.hello(); } // (again every twenty seconds, for whoever walked in late)
    if (this.troT > 0 && (this.troT -= 1) <= 0 && this.srv && !this.idle) this.baseCall({ a: 'tro', tro: this.tro() });
    for (const v of this.views) { const s = this.sieges.get(v.h.i); if (tierOf(s) !== (v.dmg | 0)) { this.dress(); break; } } // a wall opens, or is shored up again
    // a generator that is not muffled can be heard a long way off
    const G = this.spec3 && this.spec3.gen; if (G && !G.quiet && !R.isGuest && (this.genT -= 1) <= 0) { this.genT = 12; R.noise(_a.set(this.me.h.x + G.x, 1, this.me.h.z + G.z), 70, 0.6, null); }
    if (this.sieges.size) { if (!R.isGuest) this.hostTick(); else for (const s of this.sieges.values()) s.left = Math.max(0, s.left - 1); R.hud.dirty = true; }
    for (const s of this.sieges.values()) { const h = R.world.hqs[s.sl]; for (const t of this.attackers(s)) if (Math.random() < 0.4) { const a = Math.atan2(t.pos.x - h.x, t.pos.z - h.z) + (Math.random() - 0.5) * 0.9; _b.set(h.x + Math.max(-h.hs, Math.min(h.hs, Math.sin(a) * h.hs * 1.5)), 1 + Math.random() * 3, h.z + Math.max(-h.hs, Math.min(h.hs, Math.cos(a) * h.hs * 1.5))); _a.set(t.pos.x, t.pos.y - 1.5, t.pos.z); R.fx.tracer(_a, _b, 0xff5a2a); R.fx.explosion(_b.clone(), 0.7); R.audio.play('impact_alien', { pos: _b, max: 160, vol: 0.8 }); if (Math.hypot(R.player.pos.x - _b.x, R.player.pos.z - _b.z) < 14) R.gfx.addShake(0.25); } }
  }
  update(dt) {
    const R = this.raid, p = R.player, H = this.home, ow = this.ow; if (R.over) return;
    // gates open for their own squad and nobody else; floodlights hold on a machine at the walls
    for (const v of this.views) { const h = v.h; if (!v.spec || (!v.gate && !v.beams.length)) continue; let near = false; if (v.gate) { const at = (q) => Math.hypot(q.x - h.gate.x, q.z - h.gate.z) < 7; near = !this.idle && h.i === ow.slot && !p.dead && at(p.pos); if (!near && R.coop) for (const rp of R.coop.list) { if (rp.dead || !at(rp.pos)) continue; const w = ow.who(rp.peer); if (w && !w.scav && (w.slot | 0) === h.i) { near = true; break; } } }
      let aim = null; if (v.beams.length) { const s = this.sieges.get(h.i); if (s) { const m = this.attackers(s)[0]; if (m) aim = m.pos; } } v.update(dt, near, aim); }
    if (this.ghostKey && !(this.P && this.P.open())) this.showGhost();
    if (this.idle || p.dead || !this.spot) return;
    if (this.needScout && Math.hypot(p.pos.x - this.spot.x, p.pos.z - this.spot.z) < 14) { this.scoutT += dt; R.hud.warn('COUNTING THE MACHINES · ' + Math.max(1, Math.ceil(10 - this.scoutT)), 0.4);
      if (this.scoutT >= 10) { const done = () => { this.scouting = false; this.ow.award('scout', 1); const S = H.state(); R.hud.banner('SCOUTED', H.forecast(S).split('. ').slice(0, 2).join('. '), false); R.audio.sting('sting_discover', 0.6); };
        if (this.srv) { this.scouting = true; this.needScout = false; this.scoutT = 0; this.call('scout', {}, done); } else { H.scout(this.ow.myName); done(); this.share(); this.changed(); } } }
  }
  // ------------------------------------------------------------ things to use in the yard (open.js interact / use)
  stations(S) { const v = this.me; if (!v || !v.spec || this.guest()) return; for (const st of v.spec.stations) { if (st.k === 'mend' && !this.sg) continue; S.push([st.k, { x: v.h.x + st.x, z: v.h.z + st.z }, st.k === 'mend' ? st.label + ' (1 ' + (this.mendItem() ? ITEMS[this.mendItem()].n : 'timber, rebar or scrap') + ')' : st.label, st.time]); } }
  mendItem() { const bag = this.raid.player.bag; return MEND_WITH.find((id) => bagCount(bag, id) > 0) || null; }
  use(k) {
    const R = this.raid, ow = this.ow, A = R.audio, v = this.me; if (!v || !v.spec) return;
    if (k === 'bell') { const b = v.spec.bell; if (b && A.clang) for (let i = 0; i < 3; i++) setTimeout(() => { if (!R.disposed) A.clang(_a.set(v.h.x + b.x, 2, v.h.z + b.z), { rate: 0.55, dur: 1.8, max: 320, vol: 1 }); }, i * 650); R.noise(R.player.pos, 120, 1, R.player); // everything in earshot hears a bell
      if (this.sg) return; const real = this.home.siegeDay() && !this.home.d.r[this.home.week()]; if (!real && this.drilled) { R.toast(this.srv ? 'One drill a raid.' : 'One drill an outing.'); return; } this.start(!real); }
    else if (k === 'garden') this.baseCall({ a: 'harvest' }, (r) => { R.toast('The beds give ' + (r.got | 0) + ' rations for the bank. Tomorrow there will be more.'); A.play('item_pickup'); });
    else if (k === 'mend') { const s = this.sg, id = this.mendItem(); if (!s) return; if (!id) { R.toast('Nothing to shore it up with: bring timber, rebar or scrap.'); A.play('ui_error'); return; } bagRemove(R.player.bag, id, 1); A.play('item_drop'); R.toast('Shored up · walls +' + MEND);
      if (R.isGuest) ow.net.send('sgr', { sl: s.sl }, R.coop.hostPeer); else s.hp = Math.min(s.max, s.hp + MEND); R.hud.dirty = true; }
  }
  targets(out) { if (this.idle) return; if (this.spec3 && this.spec3.radio) for (const T of this.raid.tripods) { if (T.state === 'dead' || T.variant) continue; const h = this.me.h, d = Math.hypot(T.pos.x - h.x, T.pos.z - h.z); if (d < 260) out.push({ x: T.pos.x, z: T.pos.z, y: 18, label: 'Machine · ' + Math.round(d) + ' m from the mast', c: 'bad' }); } /* (the radio mast hears them coming) */ if (this.needScout && this.spot) out.push({ x: this.spot.x, z: this.spot.z, y: 1.5, label: 'Scout the approach', c: 'obj' }); const s = this.sg; if (s) for (const t of this.machines(s)) out.push({ x: t.pos.x, z: t.pos.z, y: 6, label: 'Siege machine', c: 'bad' }); }
  objective() { const s = this.sg; if (!s) return ''; return '<br><b>' + (s.drill ? 'DRILL' : 'HOLD THE WALLS') + '</b> · walls ' + Math.max(0, Math.round(s.hp / s.max * 100)) + '% · ' + mmss(s.left) + ' · machines ' + this.machines(s).length + (s.mines ? ' · mines ' + s.mines : ''); }
}

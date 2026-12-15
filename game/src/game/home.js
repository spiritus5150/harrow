// Home defence: the crew builds up its compound through the Pacific week, and on Sunday the machines come for it.
// There is no server. Every phone keeps the crew's ledger (who gave what, to which defence, in which week) and two
// phones that share a free-roam room merge theirs: each number only ever grows, so merging is "take the larger" and
// every phone that has met ends up with the same compound. Everything else here is worked out from that ledger.
import { ptDay } from './opendata.js';

export const clock = { off: 0 }; // (tests move the calendar with this)
export const now = () => Date.now() + clock.off;
export const DEFS = {
  wall: { n: 'Ramparts', d: 'How much the walls can take.', eff: ['100 integrity', '160 integrity', '220 integrity', '280 integrity'], take: { rebar: 6, scrap: 1, tools: 8, timber: 2, alloy: 2, heart: 70 } },
  brace: { n: 'Bracing crews', d: 'Hands that shore the walls up under fire.', eff: ['no repairs under fire', 'repairs 0.4 a second', 'repairs 0.8 a second', 'repairs 1.2 a second'], take: { timber: 6, cloth: 1, tools: 8, water: 2, rebar: 2, coil: 70 } },
  turret: { n: 'Heat-ray turret', d: 'A salvaged lens on a mast. It shoots back.', eff: ['no turret', 'burns a machine every 5 s', 'burns harder', 'burns hardest'], take: { alloy: 6, core: 60, lens: 110, shard: 12, battery: 8, elec: 3 } },
  lights: { n: 'Floodlights', d: 'Glare in their lenses: every machine hits the walls less hard.', eff: ['dark', 'machines do 12% less', '24% less', '36% less'], take: { battery: 10, fuel: 6, elec: 3, alloy: 2, heart: 70 } },
  mines: { n: 'Pulse mines', d: 'Buried on the approach. Each one stops a machine dead for twelve seconds.', eff: ['none laid', '1 mine', '2 mines', '3 mines'], take: { emp: 30, coil: 110, fuel: 4, chem: 3, elec: 2 } },
};
export const DEF_KEYS = Object.keys(DEFS);
export const LEVELS = [30, 90, 200], DEF_CAP = 260; // points for level 1, 2, 3; a little can be banked past the top against sabotage
export const MAP_MAT = { suburb: 'rebar', forest: 'timber', mountain: 'alloy' }; // what each map is the place to find
export const SIEGE_DAY = 6; // Sunday (Monday is 0)
export const levelOf = (pts) => (pts >= LEVELS[2] ? 3 : pts >= LEVELS[1] ? 2 : pts >= LEVELS[0] ? 1 : 0);
const SIEGE_TITLES = [[8, 'Unbroken'], [4, 'Bulwark'], [2, 'Holdfast'], [1, 'Wall-warden']];
export const siegeTitle = (holds) => { for (const [n, t] of SIEGE_TITLES) if (holds >= n) return t; return ''; };

export const addDays = (day, n) => { const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dow = (day) => (new Date(day + 'T12:00:00Z').getUTCDay() + 6) % 7; // Monday 0 … Sunday 6
export const weekOf = (day) => addDays(day, -dow(day));
function ptHour(t) { try { const p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(new Date(t)); const g = (k) => +p.find((x) => x.type === k).value || 0; return (g('hour') % 24) + g('minute') / 60; } catch (e) { return 12; } }
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const rngOf = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const WEEK_RE = /^\d{4}-\d{2}-\d{2}$/, PID_RE = /^[a-z0-9]{6,12}$/;
const cleanName = (n) => String(n || 'Runner').replace(/[^\w '-]/g, '').slice(0, 16) || 'Runner';
const SAB_TEXT = { wall: 'pried plates off the ramparts', brace: 'burned the timber store', turret: 'stripped parts from the turret', lights: 'cut the floodlight cables', mines: 'dug up a pulse mine' };

// what is coming for the walls in a given week (the same on every phone: it is all off the date)
export function threat(week, streak) {
  const r = rngOf(hash(week) + 7), n = Math.min(5, 2 + Math.min(3, streak)); const types = []; for (let i = 0; i < n; i++) types.push(i > 0 && r() < 0.4 ? 'gleaner' : 'pyre');
  return { n, types, weak: DEF_KEYS[Math.floor(r() * DEF_KEYS.length)], need: Math.min(13, 5 + 2 * streak) };
}
// Scavengers get at one defence on Wednesday and one on Friday
export function sabotage(week, streak) { const r = rngOf(hash(week) + 91); return [2, 4].map((day) => ({ day, k: DEF_KEYS[Math.floor(r() * DEF_KEYS.length)], pts: 10 + 4 * streak })); }
export const ptsFor = (k, id, n = 1) => ((DEFS[k] && DEFS[k].take[id]) || 0) * n;

export class Home {
  // free roam: `save` is the device's save and the ledger lives in it. Open world: `data` is the squad's ledger from the game server.
  constructor(save, data) {
    if (data) { const o = (x) => (x && typeof x === 'object' ? x : {}); this.save = save || { save() {} }; data.c = o(data.c); data.r = o(data.r); data.ack = o(data.ack); data.pid = String(data.pid || 'nobody00'); this._d = data; this.prune(); return; }
    this.save = save; const r = save.data.roam; const h = r.home && typeof r.home === 'object' ? r.home : {};
    r.home = { pid: PID_RE.test(h.pid) ? h.pid : Math.random().toString(36).slice(2, 10).padEnd(8, '0'), c: h.c && typeof h.c === 'object' ? h.c : {}, r: h.r && typeof h.r === 'object' ? h.r : {}, ack: h.ack && typeof h.ack === 'object' ? h.ack : {} };
    this.prune();
  }
  get d() { return this._d || this.save.data.roam.home; }
  day() { return ptDay(now()); }
  week() { return weekOf(this.day()); }
  dayIndex() { return dow(this.day()); }
  siegeDay() { return this.dayIndex() === SIEGE_DAY; }
  // once this week's siege is settled, what the crew gives goes toward next week's walls
  buildWeek() { const w = this.week(); return this.d.r[w] ? addDays(w, 7) : w; }
  hoursLeft() { return Math.max(0, (SIEGE_DAY - this.dayIndex()) * 24 - ptHour(now())); }
  prune() { const d = this.d, lo = addDays(this.week(), -42); for (const m of [d.c, d.r, d.ack]) for (const w in m) if (!WEEK_RE.test(w) || w < lo) delete m[w]; }
  rec(week, name) { const c = this.d.c; const W = c[week] || (c[week] = {}); const r = W[this.d.pid] || (W[this.d.pid] = { n: 'Runner', d: {}, s: 0, f: 0 }); if (name) r.n = cleanName(name); return r; }
  mine(week) { const W = this.d.c[week]; return (W && W[this.d.pid]) || null; }
  give(k, pts, name) { if (!DEFS[k] || !(pts > 0)) return; const r = this.rec(this.buildWeek(), name); r.d[k] = Math.min(5000, (r.d[k] || 0) + Math.round(pts)); this.save.save(); }
  scout(name) { this.rec(this.buildWeek(), name).s = 1; this.save.save(); }
  scouted(week) { const W = this.d.c[week] || {}; for (const p in W) if (W[p].s) return true; return false; }
  given(week) { const out = {}; for (const k of DEF_KEYS) out[k] = 0; const W = this.d.c[week] || {}; for (const p in W) for (const k of DEF_KEYS) out[k] += (W[p].d && W[p].d[k]) || 0; return out; }
  ledger(week) { const W = this.d.c[week] || {}; return Object.keys(W).map((p) => ({ n: W[p].n, me: p === this.d.pid, pts: DEF_KEYS.reduce((a, k) => a + ((W[p].d && W[p].d[k]) || 0), 0), s: !!W[p].s, f: !!W[p].f })).sort((a, b) => b.pts - a.pts); }
  // The compound as it stands for `target` week: last week's work carried over (most of it if the walls held, less if
  // they fell), plus what has been given, less what the Scavengers got at. Weeks that ended with nobody there are settled here.
  state(target = this.buildWeek()) {
    const d = this.d, cur = this.week(), di = this.dayIndex(); let carry = {}, streak = 0, out = null; for (const k of DEF_KEYS) carry[k] = 0;
    for (let w = addDays(target, -35); w <= target; w = addDays(w, 7)) {
      const g = this.given(w), sab = sabotage(w, streak).filter((s) => w < cur || (w === cur && di >= s.day)), tot = {}, lv = {}; let any = 0;
      for (const k of DEF_KEYS) { tot[k] = Math.max(0, Math.min(DEF_CAP, Math.round(carry[k] + g[k] - sab.filter((s) => s.k === k).reduce((a, s) => a + s.pts, 0)))); lv[k] = levelOf(tot[k]); any += tot[k] + g[k]; }
      const T = threat(w, streak), score = DEF_KEYS.reduce((a, k) => a + lv[k], 0) + lv[T.weak];
      if (w === target) { out = { week: w, tot, lv, streak, sab, threat: T, score, scouted: this.scouted(w), res: d.r[w] | 0 }; break; }
      let res = d.r[w] | 0; if (!res && w < cur && any > 0) { res = score >= T.need ? 2 : 1; d.r[w] = res; this.dirty = true; } // nobody sounded the alarm: the walls answered for themselves
      const keep = res === 1 ? 0.4 : 0.75; if (res === 2) streak++; else if (res === 1) streak = 0; for (const k of DEF_KEYS) carry[k] = tot[k] * keep;
    }
    if (this.dirty) { this.dirty = false; this.save.save(); }
    return out;
  }
  // record how this week's siege went (fought in person); a held result is never overwritten by a fall
  resolve(week, held, name) { const d = this.d; d.r[week] = Math.max(d.r[week] | 0, held ? 2 : 1); this.rec(week, name).f = 1; this.save.save(); }
  // Pay out, once, every settled week this player had a hand in. Returns what happened, newest last.
  settle(prog) {
    this.state(); const d = this.d, cur = this.week(), out = []; const st = this.save.data.roam.stash || (this.save.data.roam.stash = {});
    for (const w of Object.keys(d.r).sort()) { if (d.ack[w] || w > cur) continue; d.ack[w] = 1; if (!this.mine(w)) continue; const held = d.r[w] === 2, e = { week: w, held, xp: 0, lost: 0, feats: [] };
      if (held) { const S = this.state(addDays(w, 7)); e.streak = S ? S.streak : 1; e.xp = 500 + 100 * Math.min(5, e.streak); const gift = { a50: 6, medkit: 2, emp: 1 }; for (const id in gift) st[id] = (st[id] || 0) + gift[id]; if (prog) { prog.gain(e.xp); e.feats = prog.stat('siege', 1); e.holds = prog.d.stats.siege | 0; } }
      else { for (const id in st) { const k = Math.floor(st[id] * 0.1); if (k > 0) { st[id] -= k; e.lost += k; } } if (prog) prog.stat('fall', 1); }
      out.push(e); }
    this.save.save(); return out;
  }
  // ---- sharing with the crew
  share() { const d = this.d, lo = addDays(this.week(), -35), c = {}, r = {}; for (const w in d.c) if (w >= lo) c[w] = d.c[w]; for (const w in d.r) if (w >= lo) r[w] = d.r[w]; return { c, r }; }
  // take in a crewmate's ledger (never trusted: every key and number is checked). Returns true if anything was new.
  merge(o) {
    if (!o || typeof o !== 'object') return false; const d = this.d, cur = this.week(), lo = addDays(cur, -35), hi = addDays(cur, 7); let ch = false;
    const C = o.c && typeof o.c === 'object' ? o.c : {}, R = o.r && typeof o.r === 'object' ? o.r : {};
    for (const w of Object.keys(C).slice(0, 8)) { if (!WEEK_RE.test(w) || w < lo || w > hi || weekOf(w) !== w || !C[w] || typeof C[w] !== 'object') continue; const mine = d.c[w] || (d.c[w] = {});
      for (const p of Object.keys(C[w]).slice(0, 16)) { const x = C[w][p]; if (!PID_RE.test(p) || p === d.pid || !x || typeof x !== 'object') continue; if (!mine[p] && Object.keys(mine).length >= 16) continue;
        const m = mine[p] || (mine[p] = { n: 'Runner', d: {}, s: 0, f: 0 }); const n = cleanName(x.n); if (m.n !== n && n !== 'Runner') { m.n = n; }
        for (const k of DEF_KEYS) { const v = Math.max(0, Math.min(5000, Math.floor(+(x.d && x.d[k]) || 0))); if (v > (m.d[k] || 0)) { m.d[k] = v; ch = true; } }
        if (x.s && !m.s) { m.s = 1; ch = true; } if (x.f && !m.f) { m.f = 1; ch = true; } } }
    for (const w of Object.keys(R).slice(0, 8)) { if (!WEEK_RE.test(w) || w < lo || w > cur || weekOf(w) !== w) continue; const v = R[w] === 2 ? 2 : R[w] === 1 ? 1 : 0; if (v > (d.r[w] | 0)) { d.r[w] = v; ch = true; } }
    if (ch) this.save.save(); return ch;
  }
  // ---- words for the menus
  when() { const w = this.week(); if (this.d.r[w]) return 'This week is settled. What you give now goes toward next Sunday.'; if (this.siegeDay()) return 'They come TODAY. Sound the alarm at the flag — or the walls answer alone at midnight Pacific.'; const h = this.hoursLeft(), dd = Math.floor(h / 24); return 'The machines come on Sunday: ' + (dd > 0 ? dd + ' day' + (dd === 1 ? '' : 's') + ' ' : '') + Math.floor(h % 24) + ' h left to build.'; }
  forecast(S = this.state()) { const T = S.threat; if (!S.scouted) return 'Nobody has scouted them yet: the number and the kind are unknown. Holding without anyone home takes a defence score of ' + T.need + ' (you have ' + S.score + ').'; const g = T.types.filter((t) => t === 'gleaner').length; return T.n + ' machines: ' + (T.n - g) + ' Pyre' + (g ? ', ' + g + ' collector' + (g === 1 ? '' : 's') : '') + '. ' + DEFS[T.weak].n + ' count double against this lot. Holding without anyone home takes a defence score of ' + T.need + ' (you have ' + S.score + ').'; }
  sabText(S = this.state()) { return S.sab.map((s) => ['Mon', 'Tue', 'Wednesday', 'Thu', 'Friday'][s.day] + ': Scavengers ' + SAB_TEXT[s.k] + ' (−' + s.pts + ')').join(' · '); }
}

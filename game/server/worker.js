// HARROW open-world server. One Worker, two Durable Object classes:
//   Hub   - accounts, squads, the shared HQ stash and upgrades, daily HQ rotation, matchmaking, leaderboard (HTTP JSON)
//   Match - one raid: admits players, relays their state and events over WebSockets, arbitrates player-vs-player damage
// The AI (Scavengers, Tripods) is simulated on one connected player's device, chosen by the match; see README.
import { DurableObject } from 'cloudflare:workers';
import { ITEMS, RECIPES } from '../src/game/data.js';
import { Home, DEFS, DEF_CAP, ptsFor, addDays, clock as homeClock, now as homeNow } from '../src/game/home.js';
import { editBase, harvest, cleanCos, seedOf } from '../src/game/hqbuild.js';
import { PRESTIGE, SCAV_KIT, RAIDKIT, kitOwed, genOf, genBonus, tally, outNote, insure, insDied, insVoid, insPay } from '../src/game/safety.js';
import { OPEN_MAPS, MAP0, SQUAD_MAX, MATCH_SQUADS, JOIN_CUTOFF, QUICK_CUTOFF, PVE_PTS, WAR, HQ_UP, ROOM, contractsFor, ptDay, seasonOf, raidLen, warPts, isoWeek, weekEnd } from '../src/game/opendata.js';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Max-Age': '86400' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', ...CORS } });
const ID = /^[a-z0-9]{8,24}$/, CODE = /^[A-HJ-NP-Z]{4}$/, ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const clean = (s, n) => String(s || '').replace(/[^\p{L}\p{N} _.'-]/gu, '').trim().slice(0, n);
const rid = (n) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map((b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join(''); };
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const value = (id, n) => (ITEMS[id] ? (ITEMS[id].v || 0) * n : 0);
// a squad's shelves: the vault's, plus two for each generation its most-travelled member has handed on
const capOf = (s) => HQ_UP.vault.cap[(s.up && s.up.vault) || 0] + genBonus(Math.max(0, ...s.members.map((m) => m.gen | 0))).vault;
// what stands in the yard when the shelves are emptied (a new season, a hand-over) was paid for out of the old stash: pulling it down gives nothing back
const paidUp = (s) => { if (s.base && Array.isArray(s.base.plan)) for (const e of s.base.plan) if (e && typeof e === 'object') e.f = 1; };
// no more than `max` of one sort of call in `win` ms from one account (counted on the account, like the plan table's): true when it is over
const over = (P, k, max, win = 60000) => { const t = Date.now(), q = P[k] && t - P[k][0] < win ? P[k] : [t, 0]; if (q[1] >= max) return true; q[1]++; P[k] = q; return false; };
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}); // an event's data, whatever was sent in its place
const LIM = { find: 30, join: 8, rooms: 600 }; // finds + new squads a minute, wrong squad codes a minute (24^4 codes: no guessing them), raids open at once
const pairs = (a) => { const out = []; if (Array.isArray(a)) for (const x of a.slice(0, 60)) { if (!Array.isArray(x)) continue; const id = String(x[0]), n = Math.floor(+x[1]); if (Object.hasOwn(ITEMS, id) && ITEMS[id].cat !== 'quest' && n > 0 && n <= 999) out.push([id, n]); } return out; };

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (url.pathname === '/') return json({ ok: true, name: 'harrow', day: ptDay() });
    if (url.pathname === '/api' && req.method === 'POST') return env.HUB.get(env.HUB.idFromName('hub')).fetch(req);
    const m = /^\/match\/([a-z0-9]{6,20})$/.exec(url.pathname);
    if (m) { if (req.headers.get('Upgrade') !== 'websocket') return json({ err: 'websocket' }, 426); return env.MATCH.get(env.MATCH.idFromName(m[1])).fetch(req); }
    return json({ err: 'not found' }, 404);
  },
};

// ---------------------------------------------------------------------------------------------- Hub
export class Hub extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.S = ctx.storage; this.matches = null; }
  async player(id) { return (await this.S.get('p:' + id)) || null; }
  async squad(id) { if (!id) return null; const s = await this.S.get('s:' + id); if (!s) return null; const sea = seasonOf(ptDay()); if (s.season !== sea) { s.season = sea; s.stash = {}; s.up = {}; s.pts = 0; s.ptsE = 0; s.kills = 0; s.banked = 0; s.peak = 0; s.claimed = {}; paidUp(s); await this.S.put('s:' + id, s); } return s; }
  async save(s) { await this.S.put('s:' + s.id, s); }
  // ---- home defence: the squad's ledger (who gave what to which defence, week by week) and how each Sunday went
  home(s, P) { const h = s.home && typeof s.home === 'object' ? s.home : (s.home = { c: {}, r: {}, ack: {}, holds: 0, last: null }); h.pid = P ? P.id : 'nobody00'; return new Home(null, h); }
  // settle and pay, once, every week that is over (fought in person, or left to the walls). True if anything changed.
  settleHome(s) {
    const H = this.home(s), d = s.home, was = JSON.stringify([d.r, d.ack]); H.state(); const cur = H.week();
    for (const w of Object.keys(d.r).sort()) { if (d.ack[w] || w > cur) continue; d.ack[w] = 1; const held = d.r[w] === 2, e = { week: w, held, streak: 0, pts: 0, lost: 0 };
      if (held) { const S = H.state(addDays(w, 7)); e.streak = S ? S.streak : 1; e.pts = 300 + 60 * Math.min(5, e.streak); s.pts = (s.pts || 0) + e.pts; d.holds = (d.holds | 0) + 1; const gift = { a50: 6, medkit: 2, emp: 1 }; for (const id in gift) if (ITEMS[id]) s.stash[id] = (s.stash[id] || 0) + gift[id]; }
      else for (const id in s.stash) { const k = Math.floor(s.stash[id] * 0.1); if (k > 0) { s.stash[id] -= k; e.lost += k; } }
      e.holds = d.holds | 0; d.last = e; }
    return was !== JSON.stringify([d.r, d.ack]);
  }
  // today's HQ for a squad: fixed until midnight Pacific, never the same one two days running, spread evenly over the four
  async hqFor(s) {
    const day = ptDay(); if (s.hq && s.hq.day === day) return s.hq.slot;
    const use = (await this.S.get('hq:' + day)) || [0, 0, 0, 0]; const prev = s.hq ? s.hq.slot : -1; let best = -1;
    for (let k = 0; k < 4; k++) { const i = (k + hash(s.id + day)) % 4; if (i === prev) continue; if (best < 0 || use[i] < use[best]) best = i; }
    use[best]++; await this.S.put('hq:' + day, use); s.hq = { day, slot: best }; await this.save(s); return best;
  }
  view(s, P) { if (!s) return null; return { id: s.id, code: s.code, name: s.name, members: s.members, stash: s.stash, up: s.up, pts: s.pts || 0, kills: s.kills || 0, banked: s.banked || 0, hq: s.hq || null, rooms: s.rooms || {}, base: s.base ? { plan: s.base.plan || null, cos: s.base.cos, tro: s.base.tro } : null, home: s.home ? { c: s.home.c, r: s.home.r, holds: s.home.holds | 0, last: s.home.last || null } : null, cap: capOf(s), season: s.season, leader: s.members[0] && s.members[0].id === P.id }; }
  async newSquad(P, name) { let code; for (let i = 0; i < 30; i++) { code = Array.from({ length: 4 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join(''); if (!(await this.S.get('code:' + code))) break; }
    const s = { id: rid(10), code, name: clean(name, 20) || P.name + '\'s crew', members: [{ id: P.id, name: P.name, gen: genOf(P.gen) }], stash: {}, up: {}, pts: 0, kills: 0, banked: 0, claimed: {}, rooms: {}, season: seasonOf(ptDay()), made: Date.now() };
    await this.S.put('code:' + code, s.id); await this.save(s); P.squad = s.id; await this.S.put('p:' + P.id, P); return s; }
  async leave(P) { const s = await this.squad(P.squad); P.squad = null; await this.S.put('p:' + P.id, P); if (!s) return; s.members = s.members.filter((m) => m.id !== P.id); if (s.rooms) delete s.rooms[P.id]; if (!s.members.length) { await this.S.delete('s:' + s.id); await this.S.delete('code:' + s.code); /* and its place in any raid is free again (a room nobody holds a place in is closed) */ const ms = await this.loadMatches(); let ch = 0; for (let i = ms.length - 1; i >= 0; i--) { const m = ms[i]; for (const k of Object.keys(m.slots)) if (m.slots[k] === s.id) { delete m.slots[k]; if (m.solo) delete m.solo[k]; ch = 1; } if (!Object.keys(m.slots).length) ms.splice(i, 1); } if (ch) await this.S.put('matches', ms); } else await this.save(s); }
  // (a raid stays on the list for two minutes after its sweep, so what is banked as the clock runs out is still counted)
  async loadMatches() { if (!this.matches) this.matches = (await this.S.get('matches')) || []; const now = Date.now(); const n = this.matches.length; this.matches = this.matches.filter((m) => m.ends + 120000 > now); if (this.matches.length !== n) await this.S.put('matches', this.matches); return this.matches; }
  // the raid a squad's call belongs to: the one it names if the squad is in it, else the newest one the squad is in
  matchOf(ms, s, id) { const mine = ms.filter((x) => Object.values(x.slots).includes(s.id)); return mine.find((x) => x.id === id) || mine.sort((a, c) => c.made - a.made)[0] || null; }
  // ---- the war effort: one tally a week for everybody (ISO week, UTC), fed by raids, paid out the week after
  // A raid's tally is kept by its Match (only the device running the AI reports, capped) and is added here once somebody
  // from that raid has banked a haul or been paid a contract.
  async warCommit(m, ms) {
    const W = m.war, I = m.warIn || { t: 0, b: 0, f: 0 }; if (!W) return; const d = { t: Math.max(0, W.t - I.t), b: Math.max(0, W.b - I.b), f: Math.max(0, W.f - I.f), m: Math.max(0, (W.m | 0) - (I.m | 0)) }; if (!d.t && !d.b && !d.f && !d.m) return;
    const key = 'war:' + isoWeek(homeNow()), w = (await this.S.get(key)) || { t: 0, b: 0, f: 0, pts: 0 }; w.t += d.t; w.b += d.b; w.f += d.f; w.m = (w.m | 0) + d.m; w.pts += warPts(d); await this.S.put(key, w); m.warIn = { t: W.t, b: W.b, f: W.f, m: W.m | 0 }; await this.S.put('matches', ms);
  }
  // may this account draw a scavenger kit now? null if so; else why not, and how long (tests may shorten the wait)
  kitWait(P, b, now) { const cool = this.env.TEST && b.kcool !== undefined ? Math.max(0, +b.kcool || 0) : RAIDKIT.cool, since = now - (P.scavAt || 0); if (since < cool) return { err: 'The quartermaster has no scavenger kit to spare yet: ' + Math.ceil((cool - since) / 60000) + ' min.', wait: cool - since };
    if (P.kitDay && P.kitDay.d === ptDay() && (P.kitDay.n | 0) >= RAIDKIT.day) return { err: 'No more scavenger kits today: ' + RAIDKIT.day + ' is all there are. Draw your own from the stash.', wait: -1 }; return null; }
  async warView(goal) { const t = homeNow(), week = isoWeek(t), w = (await this.S.get('war:' + week)) || { t: 0, f: 0, pts: 0 }, lw = isoWeek(t - 7 * 86400000), l = await this.S.get('war:' + lw); return { week, pts: w.pts, goal, t: w.t, f: w.f, m: w.m | 0, left: weekEnd(t) - t, last: l ? { week: lw, pts: l.pts, done: l.pts >= goal } : null }; }
  // last week's goal was met: supplies into the squad stash, once per account (and only for accounts that existed that week)
  async warPay(P, s, goal) {
    const t = homeNow(), prev = isoWeek(t - 7 * 86400000); if (!s || (P.warPaid || '') >= prev || (P.made || 0) >= weekEnd(t) - 7 * 86400000) return null; const w = await this.S.get('war:' + prev); if (!w || w.pts < goal) return null;
    const cap = capOf(s), items = {}; for (const id in WAR.reward) { if (!ITEMS[id] || (!Object.hasOwn(s.stash, id) && Object.keys(s.stash).length >= cap)) continue; s.stash[id] = Math.min(9999, (s.stash[id] || 0) + WAR.reward[id]); items[id] = WAR.reward[id]; }
    P.warPaid = prev; await this.S.put('p:' + P.id, P); await this.save(s); return { week: prev, items };
  }

  async fetch(req) {
    let b; try { b = await req.json(); } catch (e) { return json({ err: 'bad json' }, 400); } if (!b || typeof b !== 'object' || Array.isArray(b)) return json({ err: 'bad json' }, 400);
    const op = String(b.op || ''); homeClock.off = this.env.TEST ? +b.clk || 0 : 0; // (tests move the calendar)
    // match -> hub (internal calls carry the shared secret the hub handed that match)
    if (op === 'm_stat') { const ms = await this.loadMatches(); const m = ms.find((x) => x.id === b.match && x.secret === b.secret); if (!m) return json({ err: 'match' }, 403);
      if (b.war && typeof b.war === 'object') { const w = m.war || { t: 0, b: 0, f: 0 }, n = (k, cap) => Math.max(w[k] | 0, Math.min(cap, b.war[k] | 0)); m.war = { t: n('t', WAR.capT), b: n('b', WAR.capB), f: n('f', WAR.capF), m: n('m', WAR.capM) }; await this.S.put('matches', ms); }
      if (b.kill && !m.pve) { const s = await this.squad(b.kill.sid); if (s) { s.kills = (s.kills || 0) + 1; s.pts = (s.pts || 0) + (b.kill.bounty ? 180 : 60); await this.save(s); } const p = await this.player(b.kill.pid); if (p) { p.kills = (p.kills || 0) + 1; await this.S.put('p:' + p.id, p); } }
      if (b.left) { m.live = Math.max(0, b.live | 0); await this.S.put('matches', ms); }
      // insurance: a death turns that account's policy for this raid into a claim, held until the raid's clock runs out; whatever
      // was then seen being lifted off the body (by anyone: it was not lost) is struck off it
      if (b.kitDead && ID.test(String(b.kitDead.pid || ''))) { const p = await this.player(b.kitDead.pid); if (p && p.kit === m.id && p.kitDead !== m.id) { p.kitDead = m.id; await this.S.put('p:' + p.id, p); } } // a kit run is one life: nothing it found is banked after this
      if (b.died && ID.test(String(b.died.pid || ''))) { const p = await this.player(b.died.pid); if (p && insDied(p, m.id, m.ends)) await this.S.put('p:' + p.id, p); }
      if (b.looted && ID.test(String(b.looted.pid || ''))) { const p = await this.player(b.looted.pid); if (p && insVoid(p, m.id, pairs(b.looted.it))) await this.S.put('p:' + p.id, p); }
      return json({ ok: true }); }
    if (!ID.test(String(b.id || '')) || !ID.test(String(b.key || ''))) return json({ err: 'id' }, 400);
    let P = await this.player(b.id);
    if (op === 'hello') { if (!P) { P = { id: b.id, key: b.key, name: clean(b.name, 16) || 'Runner', squad: null, kills: 0, made: Date.now() }; } else if (P.key !== b.key) return json({ err: 'key' }, 403); if (b.name) P.name = clean(b.name, 16) || P.name; await this.S.put('p:' + P.id, P); }
    if (!P || P.key !== b.key) return json({ err: 'key' }, 403);
    let s = await this.squad(P.squad); if (P.squad && !s) { P.squad = null; await this.S.put('p:' + P.id, P); }
    if (s) { const me = s.members.find((m) => m.id === P.id); if (!me) { s = null; P.squad = null; await this.S.put('p:' + P.id, P); } else if (me.name !== P.name || (me.gen | 0) !== genOf(P.gen)) { me.name = P.name; me.gen = genOf(P.gen); await this.save(s); } }
    if (s && this.settleHome(s)) await this.save(s);
    const goal = this.env.TEST && +b.goal > 0 ? +b.goal : WAR.goal; /* (tests set their own goal) */ const paid = await this.warPay(P, s, goal);
    // insured kit whose raid is over goes back on the squad's shelves (tests may say what time it is)
    const at = this.env.TEST && +b.at > 0 ? +b.at : Date.now(), insPaid = s && P.claims && P.claims.length ? insPay(P, s.stash, capOf(s), (c) => (c.due || 0) <= at) : null; if (insPaid) { await this.S.put('p:' + P.id, P); await this.save(s); }
    const gneed = this.env.TEST && +b.need > 0 ? +b.need : PRESTIGE.pts; // (and how many points a hand-over takes)
    const out = async (x = {}) => json({ ok: true, me: { id: P.id, name: P.name, kills: P.kills || 0, room: P.room || null, scavAt: P.scavAt || 0, kitLeft: Math.max(0, RAIDKIT.day - (P.kitDay && P.kitDay.d === ptDay() ? P.kitDay.n | 0 : 0)), gen: genOf(P.gen), life: Math.max(0, (P.life || 0) - (P.lifeAt || 0)), need: gneed, ins: P.ins || null, out: P.out || null, claims: P.claims || [] }, squad: this.view(s, P), day: ptDay(), now: Date.now(), war: await this.warView(goal), ...(paid ? { warPaid: paid } : {}), ...(insPaid ? { insPaid } : {}), ...x });
    const need = () => { if (!s) throw new Error('no squad'); };
    try {
      switch (op) {
        case 'hello': case 'state': return out();
        case 'squad_new': if (over(P, 'fq', LIM.find)) return json({ err: 'Slow down: the wire is busy. Try again in a minute.' }); if (s) await this.leave(P); s = await this.newSquad(P, b.name); return out();
        case 'squad_join': { const code = String(b.code || '').toUpperCase(), miss = async (err) => { over(P, 'jq', LIM.join); await this.S.put('p:' + P.id, P); return json({ err }); }; // (a wrong code is counted: nobody tries them all)
          if (P.jq && Date.now() - P.jq[0] < 60000 && P.jq[1] >= LIM.join) return json({ err: 'Too many wrong codes. Ask your squad for it again, and wait a minute.' });
          if (!CODE.test(code)) return miss('A squad code is four letters.'); const sid = await this.S.get('code:' + code); const t = await this.squad(sid); if (!t) return miss('No squad with that code.'); if (t.id === P.squad) return out(); if (t.members.length >= SQUAD_MAX) return json({ err: 'That squad is full.' });
          if (s) await this.leave(P); t.members.push({ id: P.id, name: P.name, gen: genOf(P.gen) }); await this.save(t); P.squad = t.id; await this.S.put('p:' + P.id, P); s = t; return out(); }
        case 'squad_leave': if (s) await this.leave(P); s = null; return out();
        case 'squad_name': need(); s.name = clean(b.name, 20) || s.name; await this.save(s); return out();
        case 'room': { const r = b.room || {}; P.room = { banner: Math.max(0, Math.min(ROOM.banner.length - 1, r.banner | 0)), light: Math.max(0, Math.min(ROOM.light.length - 1, r.light | 0)), kit: Math.max(0, Math.min(ROOM.kit.length - 1, r.kit | 0)), motto: clean(r.motto, 40) }; await this.S.put('p:' + P.id, P); if (s) { s.rooms = s.rooms || {}; s.rooms[P.id] = P.room; await this.save(s); } return out(); }
        // the shared stash: put things in, take things out. Net value banked is the squad's score.
        case 'stash': { need(); const put = pairs(b.put), take = pairs(b.take); const st = s.stash; const ms = await this.loadMatches(), m = this.matchOf(ms, s, b.match), co = !!(m && m.pve); const cap = capOf(s); let dv = 0; const got = [], kept = [], back = [];
          // a scavenger kit run: nothing comes out of the vault for it, nothing it found is banked once it has died, and the kit's own things are handed back, not banked
          const kr = !!P.kit && ms.some((x) => x.id === P.kit), om = P.kitOwe && P.kitOwe.m, owe = om && (kr ? om === P.kit : !!m && m.id === om) ? P.kitOwe.it : null; /* (the kit stays owed in the raid it was drawn for, even to an account that has since walked back in the ordinary way) */ if (kr && take.length) return json({ err: 'A scavenger kit run draws nothing from the vault.' }); if (kr && P.kitDead === P.kit && put.length) return json({ err: 'Nothing came back from that run.' });
          if (owe) for (const x of put) { const k = Math.min(x[1], owe[x[0]] || 0); if (k > 0) { owe[x[0]] -= k; x[1] -= k; back.push([x[0], k]); } }
          if (kr && put.length) P.kitDone = P.kit; // (a kit runner banks once, on the way out: after that the kit is back on the shelf)
          for (const [id, n] of take) { const k = Math.min(n, st[id] || 0); if (k > 0) { st[id] -= k; if (!st[id]) delete st[id]; dv -= value(id, k); got.push([id, k]); } }
          for (const [id, n] of put) { if (!(n > 0) || (!Object.hasOwn(st, id) && Object.keys(st).length >= cap)) continue; const was = st[id] || 0; st[id] = Math.min(9999, was + n); dv += value(id, st[id] - was); kept.push([id, n]); }
          // points are paid on a new high-water mark only, so moving one thing in and out earns nothing
          s.peak = Math.max(s.peak || 0, s.banked || 0); s.banked = Math.max(0, (s.banked || 0) + dv); if (s.banked > s.peak) { const add = Math.round((s.banked - s.peak) / 4 * (co ? PVE_PTS : kr ? RAIDKIT.pts : 1)); s.pts = (s.pts || 0) + add; if (co) s.ptsE = (s.ptsE || 0) + add; s.peak = s.banked; P.life = (P.life || 0) + add; } await this.save(s);
          if (m && m.ends > Date.now()) outNote(P, m.id, got, kept); /* what this account has drawn this raid: all that can be insured */ await this.S.put('p:' + P.id, P); if (m && kept.length) await this.warCommit(m, ms); return out({ got, kept, dv, ...(back.length ? { kitBack: back } : {}) }); }
        // insurance: a fifth of its worth out of the rations banked, written down now against what the ledger says was drawn. Never the free kit, never a Scavenger run.
        case 'insure': { need(); const ms = await this.loadMatches(), m = this.matchOf(ms, s, b.match); if (!m || m.ends <= Date.now()) return json({ err: 'Insurance is bought inside the walls, during a raid.' }); if (P.kit === m.id) return json({ err: 'A Scavenger run cannot be insured: none of it is yours.' });
          const r = insure(P, s, m.id, pairs(b.items)); if (r.err) return json({ err: r.err }); await this.S.put('p:' + P.id, P); await this.save(s); return out({ cost: r.cost }); }
        // the insured runner's own device saying what was NOT lost (kept in the pouch, picked back up): it can only ever shrink the claim
        case 'ins_void': if (insVoid(P, String(b.match || ''), pairs(b.items))) await this.S.put('p:' + P.id, P); return out();
        // Leave it to the next generation. No wipe is ever forced; this is the voluntary one. Needs points earned for a squad since
        // the last time, a squad that is yours alone (its stash is what is given up), and the word, which the client sends only
        // after asking twice. Kept: the account, its bunk, kills, the squad's season points and its place on the board.
        case 'prestige': { const g = genOf(P.gen), have = Math.max(0, (P.life || 0) - (P.lifeAt || 0)); if (g >= PRESTIGE.max) return json({ err: 'Five generations have held this place. There is nothing further to hand on.' });
          if (have < gneed) return json({ err: 'Not yet: ' + have + ' of ' + gneed + ' points earned for a squad since the last hand-over.' }); if (s && s.members.length > 1) return json({ err: 'The stash is not yours alone to give away. Leave your squad first.' });
          if (b.word !== PRESTIGE.word) return json({ err: 'confirm', confirm: 1 });
          if (s) { s.stash = {}; s.up = {}; s.banked = 0; s.peak = 0; paidUp(s); s.members[0].gen = g + 1; await this.save(s); } P.gen = g + 1; P.lifeAt = P.life || 0; P.ins = null; P.out = null; P.claims = []; await this.S.put('p:' + P.id, P); return out({ gen: P.gen }); }
        case 'up': { need(); const k = String(b.k); const U = Object.hasOwn(HQ_UP, k) ? HQ_UP[k] : null; if (!U) return json({ err: 'upgrade' }); const lv = s.up[k] || 0; const cost = U.cost[lv]; if (!cost) return json({ err: 'Already complete.' }); for (const c in cost) if ((s.stash[c] || 0) < cost[c]) return json({ err: 'The stash is short of materials.' });
          for (const c in cost) { s.stash[c] -= cost[c]; if (!s.stash[c]) delete s.stash[c]; } s.up[k] = lv + 1; await this.save(s); return out(); }
        case 'craft': { need(); const r = RECIPES.find((x) => x.id === b.r); if (!r || r.tier > (s.up.workshop || 0)) return json({ err: 'The workshop cannot make that yet.' }); for (const c in r.cost) if ((s.stash[c] || 0) < r.cost[c]) return json({ err: 'The stash is short of materials.' });
          if (!Object.hasOwn(s.stash, r.out) && Object.keys(s.stash).filter((c) => !(s.stash[c] <= (r.cost[c] || 0))).length >= capOf(s)) return json({ err: 'The vault has no shelf free for that.' }); if ((s.stash[r.out] || 0) + r.n > 9999) return json({ err: 'The shelf for that is full.' }); // (the shelves it would use up are free again by then)
          for (const c in r.cost) { s.stash[c] -= r.cost[c]; if (!s.stash[c]) delete s.stash[c]; } s.stash[r.out] = (s.stash[r.out] || 0) + r.n; await this.save(s); return out(); }
        // home defence: give materials (from the pack, or out of the squad stash), report the scouting, report how the siege went
        case 'home': { need(); const H = this.home(s, P), a = String(b.a), wk = H.week();
          if (a === 'give') { const k = String(b.k), id = String(b.it), n = Math.max(1, Math.min(999, b.n | 0)), per = Object.hasOwn(ITEMS, id) && Object.hasOwn(DEFS, k) && Object.hasOwn(DEFS[k].take, id) ? ptsFor(k, id, 1) : 0; if (!per) return json({ err: 'That is no use to the walls.' }); if (H.state().tot[k] >= DEF_CAP) return json({ err: 'That defence is as strong as it gets.' });
            if (b.src === 'stash') { if ((s.stash[id] || 0) < n) return json({ err: 'The stash is short of that.' }); s.stash[id] -= n; if (!s.stash[id]) delete s.stash[id]; } H.give(k, per * n, P.name); }
          else if (a === 'scout') H.scout(P.name);
          else if (a === 'resolve') { if (H.siegeDay() && !s.home.r[wk]) H.resolve(wk, !!b.held, P.name); }
          else return json({ err: 'op' });
          this.settleHome(s); await this.save(s); return out(); }
        // the compound as a building (hqbuild.js): where the squad's modules stand, its paint and its name. Members only (this
        // is their squad's own record), every id and number checked there, materials charged from the squad stash, and no more
        // than thirty edits a minute from one account. Trophies only grow; the garden pays once a Pacific day, into the bank only.
        case 'base': { need(); const t = Date.now(), q = P.bq && t - P.bq[0] < 60000 ? P.bq : [t, 0]; if (q[1] >= 30) return json({ err: 'Slow down: the plan table is still being read.' }); q[1]++; P.bq = q; await this.S.put('p:' + P.id, P);
          const H = this.home(s, P), L = { ...s.up, ...H.state().lv }, seed = seedOf(s.id), B = s.base && typeof s.base === 'object' ? s.base : (s.base = { plan: null, cos: cleanCos(null) });
          if (b.a === 'harvest') { const r = harvest(B, L, seed, ptDay(homeNow())); if (r.err) return json({ err: r.err }); s.banked = (s.banked || 0) + r.got; s.peak = Math.max(s.peak || 0, s.banked); await this.save(s); return out({ got: r.got }); }
          const r = editBase(B, L, s.stash, b, seed, capOf(s)); if (r.err) return json({ err: r.err }); await this.save(s); return out({ back: r.back || null }); }
        case 'claim': { need(); const ms = await this.loadMatches(); const m = ms.find((x) => x.id === b.match); const slot = m ? Object.keys(m.slots).find((k) => m.slots[k] === s.id) : undefined; if (!m || slot === undefined) return json({ err: 'match' }); const i = b.i | 0; const c = contractsFor(m.seed, +slot)[i]; const key = m.id + ':' + i; if (P.kit === m.id) return json({ err: 'A scavenger kit run carries no contracts.' }); if (!c || s.claimed[key]) return json({ err: 'Already paid.' });
          s.claimed[key] = 1; const ks = Object.keys(s.claimed); if (ks.length > 40) for (const k of ks.slice(0, ks.length - 40)) delete s.claimed[k]; const cap = capOf(s), gave = {}; for (const id in c.reward) { if (!Object.hasOwn(s.stash, id) && Object.keys(s.stash).length >= cap) continue; /* (no shelf for it: the points are paid all the same) */ s.stash[id] = Math.min(9999, (s.stash[id] || 0) + c.reward[id]); gave[id] = c.reward[id]; } const pts = Math.round(c.pts * (m.pve ? PVE_PTS : 1)); s.pts = (s.pts || 0) + pts; if (m.pve) s.ptsE = (s.ptsE || 0) + pts; P.life = (P.life || 0) + pts; await this.S.put('p:' + P.id, P); await this.save(s); await this.warCommit(m, ms); return out({ paid: gave, pts }); }
        case 'scav': { const w = this.kitWait(P, b, Date.now()); return w ? json(w) : out(); } // (only asks: `find` is what hands a kit out and starts the wait)
        case 'lb': { const list = await this.S.list({ prefix: 's:', limit: 500 }); const sea = seasonOf(ptDay()); const rows = []; for (const [, q] of list) if (q.season === sea && (q.pts || 0) > 0) rows.push({ name: q.name, pts: q.pts || 0, pve: q.ptsE || 0, kills: q.kills || 0, banked: q.banked || 0, n: q.members.length, gen: Math.max(0, ...q.members.map((x) => x.gen | 0)), mine: !!s && q.id === s.id }); rows.sort((a, c) => c.pts - a.pts); return out({ season: sea, top: rows.slice(0, 20) }); }
        // find a raid: a match has one squad per HQ; yours is fixed for the day. Co-op and Quick raids are rooms of their own kind.
        case 'find': { if ((b.v | 0) < 2) return json({ err: 'A new version is out. Reload the page to raid.' }); /* (an older build does not take the host from this server: it stays out of the raids) */ if (over(P, 'fq', LIM.find)) return json({ err: 'Slow down: the wire is busy. Try again in a minute.' }); await this.S.put('p:' + P.id, P); if (!s) s = await this.newSquad(P, ''); const map = OPEN_MAPS[b.map] && OPEN_MAPS[b.map].live ? b.map : MAP0; const slot = await this.hqFor(s); const ms = await this.loadMatches(); const now = Date.now();
          const pve = b.pve ? 1 : 0, quick = b.quick ? 1 : 0, len = raidLen(quick), tag = this.env.TEST && typeof b.tag === 'string' ? b.tag.slice(0, 8) : '' /* (tests keep rooms of their own) */, kind = (x) => x.map === map && (x.pve | 0) === pve && (x.quick | 0) === quick && (x.tag || '') === tag;
          // a lone runner is put in with other lone runners first, and a crew with crews, where there is a room of that sort to be had (the oldest such room, as before)
          const solo = s.members.length < 2 ? 1 : 0, like = (x) => { const v = Object.values(x.solo || {}); return v.length ? v.filter((q) => q === solo).length / v.length : 0.5; };
          let m = ms.find((x) => kind(x) && x.slots[slot] === s.id && x.ends - now > 60000);
          // The scavenger kit (the old Scavenger run): the server hands it out, so the server keeps the wait between runs and the day's
          // count, here and nowhere else. Coming back to the same raid on the same kit costs nothing, unless that run has already died:
          // while that kit is out, walking back in IS the kit run whatever the client now says, and it is handed nothing new.
          const live = !!m && P.kit === m.id && P.kitDone !== m.id && P.kitDead !== m.id, scav = !!(b.scav || live), charge = scav && !live;
          if (b.scav && m && P.kitDead === m.id) return json({ err: 'A scavenger kit run is one life, and that one is spent.' });
          if (charge) { /* (a kit that has banked and left is finished: the next one is a new kit, and waits its turn) */ const w = this.kitWait(P, b, now); if (w) return json(w); }
          if (!m) m = ms.filter((x) => kind(x) && x.slots[slot] === undefined && x.ends - now > (quick ? QUICK_CUTOFF : JOIN_CUTOFF) * 1000 && Object.keys(x.slots).length < MATCH_SQUADS).sort((a, c) => like(c) - like(a) || a.made - c.made)[0];
          if (!m) { if (ms.length >= LIM.rooms) return json({ err: 'Every raid is full. Try again in a minute.' }); m = { id: rid(10), secret: rid(16), map, seed: Math.floor(Math.random() * 1e6), made: now, ends: now + len * 1000, slots: {}, live: 0, pve, quick, ...(tag ? { tag } : {}) }; ms.push(m); }
          m.slots[slot] = s.id; (m.solo || (m.solo = {}))[slot] = solo; await this.S.put('matches', ms);
          const ticket = rid(16); const r = await this.env.MATCH.get(this.env.MATCH.idFromName(m.id)).fetch('https://match/admit', { method: 'POST', body: JSON.stringify({ match: m.id, secret: m.secret, map, seed: m.seed, ends: m.ends, pve, quick, len, pid: P.id, name: P.name, sid: s.id, sname: s.name, slot, ticket, scav: scav ? 1 : 0, gen: genOf(P.gen) }) });
          if (!r.ok) return json({ err: 'The raid would not take you. Try again.' }); // (nothing has been charged yet: a kit is only spent on a raid that took its runner)
          // marked on the account for this raid: nothing in it can be insured, and what the kit is made of is owed back out of whatever it banks.
          // A new kit starts a new record (wait, day's count, what is owed, its one life); the same kit walked back in is owed once more, so
          // a device that issued itself another all the same banks none of it; an ordinary run leaves a kit still owed in this raid owed.
          if (charge) { const day = ptDay(); P.scavAt = now; P.kitDay = { d: day, n: (P.kitDay && P.kitDay.d === day ? P.kitDay.n | 0 : 0) + 1 }; P.kit = m.id; P.kitOwe = { m: m.id, it: kitOwed() }; delete P.kitDone; delete P.kitDead; delete P.kitRe; }
          else if (live) { P.kitRe = Math.min(9, (P.kitRe | 0) + 1); const k = kitOwed(), o = P.kitOwe && P.kitOwe.m === m.id ? P.kitOwe.it : (P.kitOwe = { m: m.id, it: {} }).it; for (const id in k) o[id] = Math.min(2 * k[id], (o[id] || 0) + k[id]); }
          else { delete P.kit; if (P.kitOwe && P.kitOwe.m !== m.id && !ms.some((x) => x.id === P.kitOwe.m)) delete P.kitOwe; } /* (a kit still out in a raid that is still running stays owed there) */ await this.S.put('p:' + P.id, P);
          // (the contracts are sent as this server picks them, so a device on another build shows the ones `claim` will pay)
          return out({ match: { id: m.id, map, seed: m.seed, ends: m.ends, slot, ticket, squads: Object.keys(m.slots).length, pve, quick, len, ...(scav ? { kit: SCAV_KIT, scav: 1 } : { con: contractsFor(m.seed, slot) }), ...(live ? { rejoin: P.kitRe | 0 || 1 } : {}) } }); }
      }
    } catch (e) { return json({ err: e.message || 'failed' }); }
    return json({ err: 'op' }, 400);
  }
}

// ---------------------------------------------------------------------------------------------- Match
export class Match extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.info = null; this.adm = new Map(); this.socks = new Map(); this.pres = new Map(); this.kills = {}; this.pk = {}; this.joinN = 0; this.war = { t: 0, b: 0, f: 0, m: 0 }; this.warT = 0; this.warM = 0; this.packs = new Map(); this.hostId = null; }
  async meta() { if (!this.info) this.info = (await this.ctx.storage.get('info')) || null; return this.info; }
  hub(body) { const I = this.info; return this.env.HUB.get(this.env.HUB.idFromName('hub')).fetch('https://hub/api', { method: 'POST', body: JSON.stringify({ ...body, match: I.id, secret: I.secret }) }).catch(() => {}); }
  tx(ws, m) { try { ws.send(JSON.stringify(m)); } catch (e) { /* closing */ } }
  all(m, except) { const s = JSON.stringify(m); for (const [id, c] of this.socks) if (id !== except) { try { c.ws.send(s); } catch (e) { /* closing */ } } }
  roster() { return [...this.socks.values()].map((c) => ({ id: c.id, name: c.name, sid: c.sid, slot: c.slot, sname: c.sname, scav: c.scav, gen: c.gen | 0 })); }
  // A dead runner's pack, as its owner's device first described it, and what has been lifted out of it since. The relay sees
  // every change to a container go past, so it can tell the hub what was taken off a body (and so is not owed by insurance).
  watchPack(c, d) {
    const x = obj(d.d), id = typeof x.id === 'string' ? x.id.slice(0, 40) : ''; if (!id) return;
    // (one runner's packs never push another's off the list: four each, the oldest of their own goes first)
    if (d.t === 'lootnew') { if (x.pb && !this.packs.has(id)) { const mine = [...this.packs].filter(([, p]) => p.own === c.id); if (mine.length >= 4) this.packs.delete(mine[0][0]); if (this.packs.size >= 64) this.packs.delete(this.packs.keys().next().value); this.packs.set(id, { own: c.id, it: tally(x.it) }); } return; }
    const pk = this.packs.get(id); if (!pk) return; const now = tally(x.it), took = []; for (const k in pk.it) { const n = pk.it[k] - (now[k] || 0); if (n > 0) took.push([k, n]); }
    if (!took.length || !this.spend(c, 'hb', 1, 30, 2)) return; /* (the hub is told at a rate one pair of hands can loot at; what was not told now is told with the next thing lifted) */ for (const [k, n] of took) pk.it[k] -= n;
    this.hub({ op: 'm_stat', looted: { pid: pk.own, it: took, by: c.id } });
  }
  // a token bucket on a socket: `cap` in hand at most, `per` a second coming back. False when there is not `n` left.
  spend(c, k, n, cap, per) { const now = Date.now(), b = c[k] || (c[k] = { v: cap, t: now }); b.v = Math.min(cap, b.v + (now - b.t) / 1000 * per); b.t = now; if (b.v < n) return false; b.v -= n; return true; }
  // Who runs the AI is this relay's call, never a client's: the runner who has been in the raid longest holds it until they go
  // (their socket closes, or they say they have left the raid), then the next in order of arrival. Everyone is told, on joining and at each change.
  inRaid(c) { const g = (this.pres.get(c.id) || {}).g; return !!g && typeof g === 'object' && g.s === 'raid' && !!this.info && g.rid === this.info.id; } // (rid: a device that gave up joining and plays on alone says so with a room of its own)
  host() { return (this.hostId && this.socks.get(this.hostId)) || null; }
  elect() {
    const fit = (x) => this.inRaid(x) && Date.now() - (x.lT || Date.now()) < 45000; /* (in the raid and heard from lately — every device sends a heartbeat each 20 s — so a frozen tab does not keep the job) */ const was = this.hostId; let h = this.host(); if (h && !fit(h)) h = null; if (!h) for (const c of this.socks.values()) if (fit(c) && (!h || c.n < h.n)) h = c;
    this.hostId = h ? h.id : null; if (this.hostId === was) return; if (h) { const pr = this.pres.get(h.id); pr.g = { ...pr.g, host: 1 }; } this.all({ k: 'host', host: this.hostId });
  }

  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/admit') { const b = await req.json(); let I = await this.meta(); if (!I) { I = this.info = { id: b.match, secret: b.secret, map: b.map, seed: b.seed, ends: b.ends, pve: b.pve ? 1 : 0, quick: b.quick ? 1 : 0, len: +b.len || 0 }; await this.ctx.storage.put('info', I); await this.ctx.storage.setAlarm(b.ends + 45000); } if (I.secret !== b.secret) return json({ err: 'secret' }, 403);
      for (const [k, a] of this.adm) if (Date.now() - a.at > 120000) this.adm.delete(k); // a ticket nobody came for does not hold a place
      if (this.socks.size + this.adm.size >= 16 && !this.adm.has(b.pid) && !this.socks.has(b.pid)) return json({ err: 'full' }, 409);
      this.adm.set(b.pid, { id: b.pid, name: b.name, sid: b.sid, sname: b.sname, slot: b.slot, ticket: b.ticket, scav: b.scav ? 1 : 0, gen: b.gen | 0, at: Date.now() }); return json({ ok: true }); }
    const I = await this.meta(); const pid = url.searchParams.get('id'), ticket = url.searchParams.get('t'); const a = this.adm.get(pid);
    if (!I || !a || a.ticket !== ticket || Date.now() > I.ends) return json({ err: 'not admitted' }, 403);
    const pair = new WebSocketPair(); const ws = pair[1]; ws.accept(); this.adm.delete(pid);
    const old = this.socks.get(pid); if (old) { try { old.ws.close(4000, 'replaced'); } catch (e) { /* gone */ } }
    const c = { ...a, ws, n: this.joinN++, pvpT: 0, pvpN: 0 }; this.socks.set(pid, c); this.pres.set(pid, {});
    this.elect(); // (a host who came back on a new socket is not in the raid yet: the job moves on)
    this.tx(ws, { k: 'hi', me: pid, host: this.hostId, sh: 1, left: Math.max(0, Math.round((I.ends - Date.now()) / 1000)), seed: I.seed, map: I.map, match: I.id, pve: I.pve | 0, quick: I.quick | 0, slot: c.slot, sid: c.sid, roster: this.roster(), kills: this.kills, pk: this.pk });
    for (const [id, pres] of this.pres) if (id !== pid && this.socks.has(id)) this.tx(ws, { k: 'p', from: id, patch: pres });
    this.all({ k: 'roster', roster: this.roster() }, pid);
    ws.addEventListener('message', (ev) => this.onMsg(c, ev.data));
    const gone = () => { if (this.socks.get(pid) !== c) return; this.socks.delete(pid); this.pres.delete(pid); this.elect(); this.all({ k: 'bye', from: pid }); this.all({ k: 'roster', roster: this.roster() }); this.hub({ op: 'm_stat', left: 1, live: this.socks.size }); };
    ws.addEventListener('close', gone); ws.addEventListener('error', gone);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  onMsg(c, raw) { try { this.msg(c, raw); } catch (e) { /* a message this relay could not read is one it does not carry */ } }
  msg(c, raw) {
    if (typeof raw !== 'string' || raw.length > 20000) return; let m; try { m = JSON.parse(raw); } catch (e) { return; } if (!m || typeof m !== 'object') return; c.lT = Date.now();
    // Far more than a firefight sends (state 8 times a second, a shot and a hit per bullet): past that nothing is relayed. What is sent to
    // one runner only is counted apart and allowed far more: the AI's device describes the whole raid, thing by thing, to each who joins.
    if (m.k !== 'h') { const one = m.k === 'e' && !!m.data && typeof m.data.to === 'string'; if (!this.spend(c, one ? 'td' : 'tb', 1, one ? 6000 : 600, one ? 600 : 150)) return; }
    if (m.k === 'p' && m.patch && typeof m.patch === 'object') { const pres = this.pres.get(c.id) || {}; const out = {}; for (const k of ['g', 'p', 'w']) if (k in m.patch) { out[k] = m.patch[k]; if (m.patch[k] === null) delete pres[k]; else pres[k] = m.patch[k]; } this.pres.set(c.id, pres);
      if ('g' in out) { this.elect(); const g = pres.g; if (g && typeof g === 'object' && g.host && c.id !== this.hostId) pres.g = out.g = { ...g, host: 0 }; } // (nobody is the host by saying so)
      this.all({ k: 'p', from: c.id, patch: out }, c.id); }
    else if (m.k === 'e' && m.data && typeof m.data === 'object') { const d = m.data, to = typeof d.to === 'string' ? d.to : null;
      if (d.t === 'war') { // the war effort: only the device running the AI reports machines felled and captives freed, at a believable rate, capped per raid
        const I = this.info, h = this.host(), W = this.war, x = obj(d.d), now = Date.now(), slow = this.env.TEST ? 0.02 : 1; /* (tests do not wait) */ if (!I || !h || h.id !== c.id || now < I.ends - (I.len || 2700) * 1000 + 45000 * slow) return;
        if (x.k === 'tripod') { if (W.t >= WAR.capT || now - this.warT < 15000 * slow) return; this.warT = now; W.t++; } else if (x.k === 'boss') { if (W.b >= WAR.capB || W.b >= W.t) return; W.b++; } else if (x.k === 'free') { const n = Math.min(WAR.capF - W.f, Math.max(1, Math.min(6, x.n | 0))); if (n <= 0) return; W.f += n; } else if (x.k === 'machine') { if (W.m >= WAR.capM || now - this.warM < 4000 * slow) return; this.warM = now; W.m++; } /* (a support machine: one a report, a few a raid) */ else return;
        this.hub({ op: 'm_stat', war: W }); return; }
      if (d.t === 'pvp') { // one player's bullet on another: only across squads, only in a raid that allows it, and only at a believable rate
        const v = to && this.socks.get(to); if (!v || v.sid === c.sid || (this.info && this.info.pve)) return; const now = Date.now(); if (now - c.pvpT > 1000) { c.pvpT = now; c.pvpN = 0; } if (++c.pvpN > 40) return; const x = obj(d.d); x.d = Math.max(0, Math.min(160, +x.d || 0)); v.hitBy = c.id; v.hitAt = now; this.tx(v.ws, { k: 'e', from: c.id, data: { t: 'pvp', d: x } }); return; }
      if (d.t === 'died') { const now = Date.now(); const by = d.d && typeof d.d.by === 'string' && d.d.by === c.hitBy && now - (c.hitAt || 0) < 30000 ? this.socks.get(d.d.by) : null; c.hitBy = null; // a kill counts only for someone whose shots this relay carried (so never in a Co-op raid)
        if (now - (c.diedT || 0) < 4000) return; c.diedT = now; // one death at a time
        if (c.scav) this.hub({ op: 'm_stat', kitDead: { pid: c.id } }); else this.hub({ op: 'm_stat', died: { pid: c.id } }); // (the account's insurance, if it bought any for this raid, becomes a claim)
        if (by && by.sid !== c.sid && !(this.info && this.info.pve)) { const bounty = (this.pk[c.id] || 0) >= 2 ? 1 : 0; this.kills[by.sid] = (this.kills[by.sid] || 0) + 1; this.pk[by.id] = (this.pk[by.id] || 0) + 1; this.hub({ op: 'm_stat', kill: { sid: by.sid, pid: by.id, bounty } }); this.pk[c.id] = 0; this.all({ k: 'kills', kills: this.kills, pk: this.pk, by: by.id, of: c.id, bounty }); } else { this.pk[c.id] = 0; this.all({ k: 'kills', kills: this.kills, pk: this.pk, by: null, of: c.id }); } return; }
      if (d.t === 'loot' || d.t === 'lootnew') this.watchPack(c, d);
      if (to) { const v = this.socks.get(to); if (v) this.tx(v.ws, { k: 'e', from: c.id, data: d }); } else this.all({ k: 'e', from: c.id, data: d }, c.id); }
    else if (m.k === 'h') { this.elect(); this.tx(c.ws, { k: 'h', left: this.info ? Math.max(0, Math.round((this.info.ends - Date.now()) / 1000)) : 0 }); }
  }
  async alarm() { this.all({ k: 'over' }); for (const c of this.socks.values()) { try { c.ws.close(1000, 'over'); } catch (e) { /* gone */ } } this.socks.clear(); await this.ctx.storage.deleteAll(); }
}

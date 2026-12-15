// Free roam: the open map for one crew of up to four, with no game server. The crew rides the ordinary co-op room;
// each player's stash, HQ upgrades and bunk live in their own save. This stands in for the server's account calls.
import { ITEMS, RECIPES } from './data.js';
import { OPEN_MAPS, HQ_UP, ROOM, contractsFor, ptDay } from './opendata.js';

export const ROAM_TIME = 86400; // no sweep: the clock only orders arrivals and events
export const ROAM_MISSION = { id: 'roam', name: OPEN_MAPS.suburb.n, level: OPEN_MAPS.suburb.level, chapter: 3, time: ROAM_TIME, steps: [], free: true, open: true, noTomas: true, roam: true };
// everyone gets the same compound on the same Pacific day, and a different one tomorrow
export function roamSlot() { const d = String(ptDay()); let h = 0; for (let i = 0; i < d.length; i++) h = (h * 31 + d.charCodeAt(i)) >>> 0; const n = Number(d.replace(/\D/g, '')) || h; return ((n % 4) + 4) % 4; }
const value = (id, n) => (ITEMS[id] ? ITEMS[id].v * n : 0);
const pairs = (a) => (Array.isArray(a) ? a : []).filter((p) => Array.isArray(p) && ITEMS[p[0]] && p[1] > 0).map((p) => [p[0], Math.floor(p[1])]);
const cl = (v, n) => Math.max(0, Math.min(n - 1, v | 0));

export class LocalApi {
  constructor(save, me) { this.save = save; this.me = me; this.match = null; const S = save.data; const r = S.roam && typeof S.roam === 'object' ? S.roam : {}; S.roam = { stash: r.stash || {}, up: r.up || {}, room: r.room || {}, claimed: r.claimed || {}, banked: r.banked || 0 }; this.state = null; }
  get ok() { return true; }
  view() { const s = this.save.data.roam, id = this.me(); return { members: [{ id }], stash: s.stash, up: s.up, rooms: { [id]: s.room }, pts: 0, banked: s.banked, cap: HQ_UP.vault.cap[s.up.vault || 0] }; }
  async call(op, b = {}) {
    const s = this.save.data.roam, st = s.stash; const out = (x = {}) => { this.save.save(); return (this.state = { ok: true, squad: this.view(), ...x }); };
    switch (op) {
      case 'state': return out();
      case 'room': { const r = b.room || {}; s.room = { banner: cl(r.banner, ROOM.banner.length), light: cl(r.light, ROOM.light.length), kit: cl(r.kit, ROOM.kit.length), motto: String(r.motto || '').slice(0, 40) }; return out(); }
      case 'stash': { const put = pairs(b.put), take = pairs(b.take); const cap = HQ_UP.vault.cap[s.up.vault || 0]; let dv = 0; const got = [], kept = [];
        for (const [id, n] of take) { const k = Math.min(n, st[id] || 0); if (k > 0) { st[id] -= k; if (!st[id]) delete st[id]; dv -= value(id, k); got.push([id, k]); } }
        for (const [id, n] of put) { if (!(id in st) && Object.keys(st).length >= cap) continue; st[id] = Math.min(9999, (st[id] || 0) + n); dv += value(id, n); kept.push([id, n]); }
        s.banked = Math.max(0, (s.banked || 0) + dv); return out({ got, kept, dv }); }
      case 'up': { const U = HQ_UP[String(b.k)]; if (!U) return { err: 'upgrade' }; const lv = s.up[b.k] || 0, cost = U.cost[lv]; if (!cost) return { err: 'Already complete.' }; for (const c in cost) if ((st[c] || 0) < cost[c]) return { err: 'The stash is short of materials.' };
        for (const c in cost) { st[c] -= cost[c]; if (!st[c]) delete st[c]; } s.up[b.k] = lv + 1; return out(); }
      case 'craft': { const r = RECIPES.find((x) => x.id === b.r); if (!r || r.tier > (s.up.workshop || 0)) return { err: 'The workshop cannot make that yet.' }; for (const c in r.cost) if ((st[c] || 0) < r.cost[c]) return { err: 'The stash is short of materials.' };
        for (const c in r.cost) { st[c] -= r.cost[c]; if (!st[c]) delete st[c]; } st[r.out] = (st[r.out] || 0) + r.n; return out(); }
      case 'claim': { const m = this.match; if (!m || b.match !== m.id) return { err: 'match' }; const i = b.i | 0, c = contractsFor(m.seed, m.slot)[i], key = m.id + ':' + i; if (!c || s.claimed[key]) return { err: 'Already paid.' };
        s.claimed[key] = 1; const ks = Object.keys(s.claimed); if (ks.length > 40) for (const k of ks.slice(0, ks.length - 40)) delete s.claimed[k]; for (const id in c.reward) st[id] = (st[id] || 0) + c.reward[id]; return out({ paid: c.reward, pts: c.pts }); }
    }
    return { err: 'Not in free roam.' };
  }
}

// Free roam: the open map for one crew of up to four, with no game server. The crew rides the ordinary co-op room;
// each player's stash, HQ upgrades and bunk live in their own save. This stands in for the server's account calls.
import { ITEMS, RECIPES } from './data.js';
import { OPEN_MAPS, MAP0, DISTRICTS, HQ_UP, ROOM, contractsFor, ptDay } from './opendata.js';
import { genOf, genBonus, outNote, insure, insDied, insVoid, insPay } from './safety.js';
import { Home, now } from './home.js';
import { editBase, harvest, cleanCos, seedOf } from './hqbuild.js';

export const ROAM_TIME = 86400; // no sweep: the clock only orders arrivals and events
const MISSIONS = {};
export function roamMission(key) { const k = OPEN_MAPS[key] ? key : MAP0, M = OPEN_MAPS[k]; return MISSIONS[k] || (MISSIONS[k] = { id: 'roam_' + k, map: k, name: M.n, level: M.level, chapter: 3, time: ROAM_TIME, steps: [], free: true, open: true, noTomas: true, roam: true }); }
// everyone gets the same compound on the same Pacific day, and a different one tomorrow
export function roamSlot() { const d = String(ptDay()); let h = 0; for (let i = 0; i < d.length; i++) h = (h * 31 + d.charCodeAt(i)) >>> 0; const n = Number(d.replace(/\D/g, '')) || h; return ((n % 4) + 4) % 4; }
const value = (id, n) => (ITEMS[id] ? ITEMS[id].v * n : 0);
const pairs = (a) => (Array.isArray(a) ? a : []).filter((p) => Array.isArray(p) && ITEMS[p[0]] && p[1] > 0).map((p) => [p[0], Math.floor(p[1])]);
const cl = (v, n) => Math.max(0, Math.min(n - 1, v | 0));

export class LocalApi {
  constructor(save, me) { this.save = save; this.me = me; this.match = null; const S = save.data; const r = S.roam && typeof S.roam === 'object' ? S.roam : {}; S.roam = { ...r, stash: r.stash || {}, up: r.up || {}, room: r.room || {}, claimed: r.claimed || {}, banked: r.banked || 0 }; this.state = null; }
  get ok() { return true; }
  cap() { const s = this.save.data.roam; return HQ_UP.vault.cap[s.up.vault || 0] + genBonus(this.save.data.prestige).vault; }
  view() { const s = this.save.data.roam, id = this.me(); return { members: [{ id }], stash: s.stash, up: s.up, rooms: { [id]: s.room }, base: s.base || null, pts: 0, banked: s.banked, cap: this.cap() }; }
  async call(op, b = {}) {
    const s = this.save.data.roam, st = s.stash, mid = this.match ? this.match.id : ''; const out = (x = {}) => { this.save.save(); return (this.state = { ok: true, squad: this.view(), me: { gen: genOf(this.save.data.prestige), ins: s.ins || null, out: s.out || null, claims: s.claims || [] }, ...x }); };
    switch (op) {
      // insured kit lost on an earlier outing is back on the shelf when the next one starts (no clock here to wait on)
      case 'state': { const paid = insPay(s, st, this.cap(), (c) => c.m !== mid); return out(paid ? { insPaid: paid } : {}); }
      // insurance: the same book the game server keeps (safety.js), written in this save
      case 'insure': { const r = insure(s, s, String(b.match || ''), pairs(b.items)); return r.err ? r : out({ cost: r.cost }); }
      case 'ins_died': insDied(s, String(b.match || ''), 0); return out();
      case 'ins_void': insVoid(s, String(b.match || ''), pairs(b.items)); return out();
      // the compound as a building (hqbuild.js): where the modules stand and how the place is painted. The same rules, costs
      // and refunds as the game server's, paid from this save's stash.
      case 'base': { const H = new Home(this.save), L = { ...s.up, ...H.state().lv }, seed = seedOf(H.d.pid), B = s.base && typeof s.base === 'object' ? s.base : (s.base = { plan: null, cos: cleanCos(null) });
        if (b.a === 'harvest') { const r = harvest(B, L, seed, ptDay(now())); if (r.err) return r; s.banked = (s.banked || 0) + r.got; return out({ got: r.got }); }
        const r = editBase(B, L, st, b, seed, this.cap()); return r.err ? r : out({ back: r.back || null }); }
      case 'room': { const r = b.room || {}; const rk = rankOf(s.xp | 0), ok = (k, v) => (rk >= (COSMETIC[k][v] || 1) ? v : 0); s.room = { banner: ok('banner', cl(r.banner, ROOM.banner.length)), light: ok('light', cl(r.light, ROOM.light.length)), kit: ok('kit', cl(r.kit, ROOM.kit.length)), motto: String(r.motto || '').slice(0, 40) }; return out(); }
      case 'stash': { const put = pairs(b.put), take = pairs(b.take); const cap = this.cap(); let dv = 0; const got = [], kept = [];
        for (const [id, n] of take) { const k = Math.min(n, st[id] || 0); if (k > 0) { st[id] -= k; if (!st[id]) delete st[id]; dv -= value(id, k); got.push([id, k]); } }
        for (const [id, n] of put) { if (!(id in st) && Object.keys(st).length >= cap) continue; st[id] = Math.min(9999, (st[id] || 0) + n); dv += value(id, n); kept.push([id, n]); }
        s.banked = Math.max(0, (s.banked || 0) + dv); if (mid) outNote(s, mid, got, kept); return out({ got, kept, dv }); }
      case 'up': { const U = HQ_UP[String(b.k)]; if (!U) return { err: 'upgrade' }; const lv = s.up[b.k] || 0, cost = U.cost[lv]; if (!cost) return { err: 'Already complete.' }; if (rankOf(s.xp | 0) < UP_RANK[lv]) return { err: 'That needs rank ' + UP_RANK[lv] + '.' }; for (const c in cost) if ((st[c] || 0) < cost[c]) return { err: 'The stash is short of materials.' };
        for (const c in cost) { st[c] -= cost[c]; if (!st[c]) delete st[c]; } s.up[b.k] = lv + 1; return out(); }
      case 'craft': { const r = RECIPES.find((x) => x.id === b.r); if (!r || r.tier > (s.up.workshop || 0)) return { err: 'The workshop cannot make that yet.' }; for (const c in r.cost) if ((st[c] || 0) < r.cost[c]) return { err: 'The stash is short of materials.' };
        for (const c in r.cost) { st[c] -= r.cost[c]; if (!st[c]) delete st[c]; } st[r.out] = (st[r.out] || 0) + r.n; return out(); }
      case 'claim': { const m = this.match; if (!m || b.match !== m.id) return { err: 'match' }; const i = b.i | 0, c = roamContracts(m.seed, m.slot, 3)[i], key = m.id + ':' + i; if (!c || s.claimed[key]) return { err: 'Already paid.' };
        s.claimed[key] = 1; const ks = Object.keys(s.claimed); if (ks.length > 40) for (const k of ks.slice(0, ks.length - 40)) delete s.claimed[k]; for (const id in c.reward) st[id] = (st[id] || 0) + c.reward[id]; return out({ paid: c.reward, pts: c.pts }); }
    }
    return { err: 'Not in HQ Defense.' };
  }
}

// ------------------------------------------------------------------ progression
// Rank comes from XP; XP comes from banking loot, kills, rescues and contracts. Ranks open maps, HQ upgrade tiers,
// a third contract, pack and kit perks and bunk cosmetics. Feats are one-off goals that pay XP and supplies.
export const MAX_RANK = 20;
export const xpFor = (rank) => { const r = Math.max(1, Math.min(MAX_RANK, rank)) - 1; return r * 300 + 100 * r * (r - 1); }; // total XP to hold `rank`
export function rankOf(xp) { let r = 1; while (r < MAX_RANK && xp >= xpFor(r + 1)) r++; return r; }
export const RANK_TITLES = ['Stray', 'Runner', 'Pathfinder', 'Scrounger', 'Forager', 'Ridge-walker', 'Packmule', 'Quartermaster', 'Old hand', 'Veteran', 'Night-eyes', 'Hauler', 'Tripod-hunter', 'Lamplighter', 'Vault-keeper', 'Gardener', 'Ironside', 'Watcher', 'Warden', 'Harrower'];
export const XP = { scav: 15, drone: 25, tripod: 250, boss: 600, free: 40, cache: 80, give: 0.5, scout: 120, drill: 100, machine: 40 }; // bank: 1 per 3 rations of value; contract: half its points
export const UNLOCKS = [
  [2, 'Bunk: the white banner'], [3, 'Pack: +1 slot'], [4, 'HQ upgrades can reach level 2'], [5, 'A third contract every outing'],
  [6, '+5 max health'], [7, 'Pack: +2 slots · bunk: the green lantern'], [8, 'HQ upgrades can reach level 3'], [9, 'Free kit: a spare bandage and half again the ammunition · bunk: Tinkerer kit'],
  [10, 'Free kit: a medkit'], [11, 'Bunk: the black banner'], [12, 'Pack: +2 more slots'], [13, 'Tripod kills pay half again the XP'], [14, 'Bunk: the violet lantern'], [15, 'Secure pouch: +1 stack'],
  [16, 'Bunk: Gardener kit'], [17, '+10 max health'], [18, 'Drops and caches are marked without a Watchtower'], [19, '+10% XP from everything'], [20, 'Bunk: the ember banner · the name Harrower'],
];
export const UP_RANK = [1, 4, 8]; // rank needed to build an upgrade's level 1, 2, 3
export const COSMETIC = { banner: [1, 1, 1, 1, 1, 2, 11, 20], light: [1, 1, 1, 7, 14], kit: [1, 1, 1, 9, 16] };
export function perksFor(rank) { return { rank, slots: 12 + (rank >= 3 ? 1 : 0) + (rank >= 7 ? 2 : 0) + (rank >= 12 ? 2 : 0), secure: rank >= 15 ? 1 : 0, hp: (rank >= 6 ? 5 : 0) + (rank >= 17 ? 10 : 0), contracts: rank >= 5 ? 3 : 2, upCap: rank >= 8 ? 3 : rank >= 4 ? 2 : 1, kitAmmo: rank >= 9 ? 1.5 : 1, kitBandage: rank >= 9 ? 1 : 0, kitMed: rank >= 10 ? 1 : 0, tripodMul: rank >= 13 ? 1.5 : 1, marks: rank >= 18, xpMul: rank >= 19 ? 1.1 : 1 }; }
export function rankKit(kit, pk) { const bag = kit.bag.map(([id, n]) => [id, ITEMS[id] && ITEMS[id].cat === 'ammo' ? Math.round(n * pk.kitAmmo) : n]); if (pk.kitBandage) bag.push(['bandage', pk.kitBandage]); if (pk.kitMed) bag.push(['medkit', pk.kitMed]); return { w: kit.w.slice(), bag }; }
export function roamContracts(seed, slot, n = 2) { const a = contractsFor(seed, slot); if (n > 2) { const b = contractsFor((seed ^ 0x9e3779) >>> 0, slot + 7); const c = b.find((x) => !a.some((y) => y.id === x.id)); if (c) a.push(c); } return a; }
export const FEATS = [
  { id: 'bank1', n: 'First haul', d: 'Bank anything at your HQ', stat: 'bankV', need: 1, xp: 50, reward: { bandage: 2 } },
  { id: 'bank2k', n: 'Provider', d: 'Bank 2,000 rations of goods in all', stat: 'bankV', need: 2000, xp: 150, reward: { a9: 60 } },
  { id: 'bank10k', n: 'Storehouse', d: 'Bank 10,000 rations of goods in all', stat: 'bankV', need: 10000, xp: 500, reward: { medkit: 2, a556: 60 } },
  { id: 'bank50k', n: 'Granary of the dead city', d: 'Bank 50,000 rations of goods in all', stat: 'bankV', need: 50000, xp: 1500, reward: { stim: 3, a50: 8 } },
  { id: 'scav10', n: 'They shot first', d: 'Put down 10 Scavengers', stat: 'scav', need: 10, xp: 100, reward: { a9: 40 } },
  { id: 'scav50', n: 'Known to them', d: 'Put down 50 Scavengers', stat: 'scav', need: 50, xp: 300, reward: { a556: 90 } },
  { id: 'scav200', n: 'A name they whisper', d: 'Put down 200 Scavengers', stat: 'scav', need: 200, xp: 800, reward: { a308: 40, medkit: 2 } },
  { id: 'drone10', n: 'Lights out', d: 'Shoot down 10 Lantern probes', stat: 'drone', need: 10, xp: 150, reward: { elec: 10 } },
  { id: 'tripod1', n: 'It can fall', d: 'Be there when a Tripod comes down', stat: 'tripod', need: 1, xp: 200, reward: { emp: 1 } },
  { id: 'tripod5', n: 'Feller', d: 'Bring down 5 Tripods', stat: 'tripod', need: 5, xp: 600, reward: { a50: 8, emp: 2 } },
  { id: 'boss1', n: 'Giant-killer', d: 'Be there when a raid boss comes down', stat: 'boss', need: 1, xp: 500, reward: { a50: 8, medkit: 2 } },
  { id: 'boss5', n: 'Harvest of iron', d: 'Bring down 5 raid bosses', stat: 'boss', need: 5, xp: 1500, reward: { a50: 20, emp: 3, stim: 2 } },
  { id: 'tripod20', n: 'Harrow them', d: 'Bring down 20 Tripods', stat: 'tripod', need: 20, xp: 1500, reward: { a50: 16, emp: 3, stim: 2 } },
  { id: 'free5', n: 'Out of the baskets', d: 'Free 5 people from a collector', stat: 'free', need: 5, xp: 150, reward: { medkit: 1 } },
  { id: 'free25', n: 'Nobody left behind', d: 'Free 25 people from collectors', stat: 'free', need: 25, xp: 500, reward: { medkit: 3, smoke: 3 } },
  { id: 'ctr5', n: 'Reliable', d: 'Complete 5 contracts', stat: 'contract', need: 5, xp: 200, reward: { decoy: 3 } },
  { id: 'ctr25', n: 'The radio asks for you', d: 'Complete 25 contracts', stat: 'contract', need: 25, xp: 700, reward: { emp: 2, stim: 2 } },
  { id: 'cache3', n: 'Strongbox runner', d: 'Carry 3 strongboxes home', stat: 'cache', need: 3, xp: 200, reward: { jewelry: 3 } },
  { id: 'maps3', n: 'Three horizons', d: 'Bank a haul after walking all three districts: Ashgrove, Hollow Pines and Kestrel Ridge', stat: 'maps', need: 3, xp: 400, reward: { a308: 30, medkit: 1 } },
  { id: 'streak3', n: 'Back again', d: 'Bank a haul three Pacific days running', stat: 'streak', need: 3, xp: 200, reward: { bandage: 4 } },
  { id: 'streak7', n: 'Every single day', d: 'Bank a haul seven Pacific days running', stat: 'streak', need: 7, xp: 600, reward: { stim: 2, emp: 1 } },
  { id: 'give100', n: 'Mason', d: 'Give 100 points of materials to the home defences', stat: 'give', need: 100, xp: 150, reward: { bandage: 3 } },
  { id: 'give1000', n: 'Master builder', d: 'Give 1,000 points of materials to the home defences', stat: 'give', need: 1000, xp: 800, reward: { a50: 8, emp: 1 } },
  { id: 'scout3', n: 'Eyes on the ridge', d: 'Scout the coming machines three times', stat: 'scout', need: 3, xp: 250, reward: { smoke: 3 } },
  { id: 'hold1', n: 'The walls held', d: 'Have a hand in a week the compound survives', stat: 'siege', need: 1, xp: 300, reward: { medkit: 2 } },
  { id: 'hold4', n: 'Bulwark', d: 'Have a hand in four weeks the compound survives', stat: 'siege', need: 4, xp: 1200, reward: { a50: 12, emp: 2, stim: 2 } },
  { id: 'clean', n: 'Not a scratch on the ledger', d: 'Bank 1,000 rations in one outing without dying', stat: 'clean', need: 1, xp: 300, reward: { smoke: 2, decoy: 2 } },
];
const dayBefore = (day) => { const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); };

export class Progress {
  constructor(save) { this.save = save; const r = save.data.roam; r.xp = Math.max(0, r.xp | 0); r.stats = r.stats || {}; r.feats = r.feats || {}; r.maps = r.maps || {}; r.streak = r.streak | 0; r.lastDay = r.lastDay || ''; }
  get d() { return this.save.data.roam; }
  get rank() { return rankOf(this.d.xp); }
  get perks() { return perksFor(this.rank); }
  get title() { return RANK_TITLES[this.rank - 1]; }
  streakNow() { const d = this.d, t = ptDay(); return d.lastDay === t || d.lastDay === dayBefore(t) ? d.streak : 0; }
  streakMul(streak = this.streakNow()) { return 1 + Math.min(5, Math.max(0, streak - 1)) * 0.05; }
  bar() { const r = this.rank, lo = xpFor(r), hi = r >= MAX_RANK ? lo : xpFor(r + 1); return { rank: r, title: this.title, xp: this.d.xp, into: this.d.xp - lo, span: hi - lo, max: r >= MAX_RANK, next: UNLOCKS.find((u) => u[0] > r) || null }; }
  // add XP (already multiplied); returns the new rank if it went up
  gain(n) { const d = this.d, was = this.rank; d.xp += Math.max(0, Math.round(n)); const now = this.rank; return now > was ? now : 0; }
  // count something; returns feats completed by it (their XP and supplies are paid here)
  stat(k, n = 1, set = false) { const d = this.d; d.stats[k] = set ? Math.max(d.stats[k] || 0, n) : (d.stats[k] || 0) + n; const out = []; for (const f of FEATS) if (f.stat === k && !d.feats[f.id] && d.stats[k] >= f.need) { d.feats[f.id] = 1; d.xp += f.xp; for (const id in f.reward) if (ITEMS[id]) d.stash[id] = (d.stash[id] || 0) + f.reward[id]; out.push(f); } return out; }
  // first banked haul of a Pacific day keeps the streak going
  dayBank(seen) { const d = this.d, t = ptDay(); const out = []; let nw = false; for (const k of seen || []) if (DISTRICTS[k] && !d.maps[k]) { d.maps[k] = 1; nw = true; } if (nw) out.push(...this.stat('maps', Object.keys(d.maps).filter((k) => DISTRICTS[k]).length, true)); if (d.lastDay !== t) { d.streak = d.lastDay === dayBefore(t) ? d.streak + 1 : 1; d.lastDay = t; out.push(...this.stat('streak', d.streak, true)); } return out; }
  mapOpen(key) { return this.rank >= ((OPEN_MAPS[key] && OPEN_MAPS[key].rank) || 1); }
}

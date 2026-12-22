// The compound as a building. Plain data and arithmetic only (no rendering imports): the game server validates and
// charges for layout edits with the same code the phones draw the base from.
//   levels  L: the weekly defences (home.js: wall brace turret lights mines, 0-3) and the HQ upgrades (opendata HQ_UP)
//   base    { plan, cos, tro }: where the squad put its modules on the yard's 6 x 6 plan, how it painted the place,
//           and what it has done (trophies). plan === null means "never touched": a default is laid out from the levels.
//   hqSpec  turns all of that into boxes, colliders, walkable floors and stations, in metres from the middle of the
//           compound, world axes. Seeded per squad, no clock, no Math.random: every device builds the same base.
// Plan space: lx runs toward the gate (the gate is the gap at lx = +14), lz the other way toward the middle of the map.
import { ROOM } from './opendata.js';

export const GRID = 6, CELL = 4, YARD = [8, 9, 10, 14, 26, 27, 28]; // the plan cells a module may stand on (the rest hold tents, stores, the fire, the lane to the gate, the hatch)
export const cellAt = (c) => [-10 + CELL * (c % GRID), -10 + CELL * Math.floor(c / GRID)];
// need: [level key, at least]; max: how many; cost: paid on placing, half back on removal; r: half footprint
export const MODS = {
  tower: { n: 'Watchtower', g: 'TWR', need: ['watch', 1], cost: { timber: 4, scrap: 4 }, r: 1.8, d: 'A timber tower with a stair. Stand on it and you see, and shoot, over your own wall.', tac: 'Eye line 4.6 m: clears every wall tier. Level 2 roofs it against probes.' },
  turret: { n: 'Turret emplacement', g: 'TUR', need: ['turret', 1], cost: { alloy: 2, scrap: 4 }, r: 1.2, d: 'Sandbags and a mast for the heat-ray lens. It fires from wherever you stand it.', tac: 'Put it where its beam is not masked by your own tower.' },
  bell: { n: 'Alarm bell', g: 'BEL', need: ['wall', 1], cost: { scrap: 3 }, r: 0.9, d: 'A shell casing on a gallows frame. Ring it to stand a drill, or the real thing on Sunday.', tac: 'A second place to sound the alarm, away from the flag.' },
  shop: { n: 'Workshop shed', g: 'WRK', need: ['workshop', 1], cost: { timber: 2, scrap: 4 }, r: 1.3, d: 'A lean-to over the vice and the lathe.', tac: 'Its back wall is cover inside the yard.' },
  ward: { n: 'Infirmary bunks', g: 'INF', need: ['infirmary', 1], cost: { timber: 2, cloth: 4 }, r: 1.3, d: 'Two cots under canvas.', tac: 'Inside the walls you mend 2 health a second faster for each Infirmary level.' },
  garden: { n: 'Garden and water still', g: 'GDN', need: null, cost: { timber: 2, cloth: 2 }, r: 1.3, d: 'Raised beds and a tarp that catches the rain.', tac: 'Harvest once a Pacific day: 40 rations for the bank.' },
  mast: { n: 'Radio mast', g: 'RAD', need: ['watch', 1], cost: { alloy: 2, elec: 2 }, r: 0.6, d: 'Nine metres of lattice. The whole district can see whose base this is.', tac: 'Marks every machine within 260 m on your compass.' },
  racks: { n: 'Armoury racks', g: 'ARM', need: ['lockers', 1], cost: { timber: 2, scrap: 2 }, r: 1.2, d: 'The guns in the stash, hung where everyone can count them.', tac: 'Shows what the squad really has put by.' },
  gen: { n: 'Generator', g: 'GEN', need: null, cost: { scrap: 5, elec: 2 }, r: 1.1, d: 'It runs the lens and the lamps hot.', tac: 'Turret fires every 4 s, not 5. Loud: it draws attention every 12 s unless you muffle it.' },
};
export const MOD_KEYS = Object.keys(MODS), MUFFLE = { cloth: 4, scrap: 2 }, AUTO = ['tower', 'turret', 'shop', 'ward', 'racks', 'mast'];
export const WALL_TIERS = [
  { n: 'Scrap fence', d: 'Sheet and wire on the old slabs.', tac: 'Nothing to stand on. Nobody sees over it either way.' },
  { n: 'Timber palisade', d: 'Sharpened pine to 3.5 m, a gatehouse, and a gate that shuts behind you.', tac: 'The gate blocks shots when shut. It opens for the squad only.' },
  { n: 'Plated wall', d: 'Steel over the timber, and a fighting step along the gate wall with a stair up to it.', tac: 'Stand on the step to fire over the parapet; crouch behind the merlons.' },
  { n: 'Rampart', d: 'Plate to the ground, the fighting step on all four walls, roofed corner bastions.', tac: 'Fire from any wall. The whole circuit is one covered walk.' },
];
export const PAINTS = [['Bare steel', 0x4d5357], ['Rust red', 0x6e3b2c], ['Olive drab', 0x4a5236], ['Ash white', 0x8d8c84], ['Night blue', 0x2e3d52], ['Soot', 0x26282a], ['Ochre', 0x8a6a2c], ['Moss', 0x3c5a44]];
export const TRIMS = [['Brass', 0xc9a24a], ['Signal red', 0xb8433a], ['Blue', 0x3f6fb0], ['Green', 0x4f9a57], ['Bone', 0xd8d8d8], ['Ember', 0xd06a2c], ['Violet', 0x7d5ab5], ['Black', 0x2b2b2b]];
export const EMBLEMS = ['None', 'Broken tripod', 'Open hand', 'Risen sun', 'Wheat sheaf', 'Anvil', 'Watching eye', 'Crow', 'Lantern', 'Three stars', 'Harrow teeth'];
export const FLAGS = ['Plain', 'Halved', 'Cross', 'Chevron', 'Barred', 'Quartered'];
export const DECOR = ['Bare yard', 'Scavenger', 'Soldier', 'Homestead', 'Shrine'];
export const COS_KEYS = { paint: PAINTS.length, trim: TRIMS.length, emblem: EMBLEMS.length, flag: FLAGS.length, banner: ROOM.banner.length, lamps: ROOM.light.length + 1, decor: DECOR.length };
export const SIGN_MAX = 18;
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
export const seedOf = (id) => hash(String(id || 'nobody'));
const rngOf = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const int = (v, hi) => Math.max(0, Math.min(hi, Math.floor(+v) || 0));

// ------------------------------------------------------------------ the words over the gate
// Letters, digits, spaces and a little punctuation only; drawn on a canvas, never put in a page as markup. Anything with
// one of these in it (after undoing the usual digit-for-letter swaps) comes back empty.
const BLOCK = ['fuck', 'shit', 'cunt', 'nigg', 'fag', 'rape', 'nazi', 'hitler', 'bitch', 'whore', 'slut', 'cock', 'dick', 'penis', 'vagina', 'porn', 'kike', 'spic', 'chink', 'retard', 'tranny', 'kys'];
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '!': 'i', '&': 'a' };
export function cleanSign(s) {
  const t = String(s == null ? '' : s).replace(/[^A-Za-z0-9 '.!&-]/g, '').replace(/\s+/g, ' ').trim().slice(0, SIGN_MAX).trim(); if (!t) return '';
  const flat = t.toLowerCase().replace(/[0134578!&]/g, (c) => LEET[c]).replace(/[^a-z]/g, ''), sq = flat.replace(/(.)\1+/g, '$1'); for (const b of BLOCK) if (flat.includes(b) || sq.includes(b)) return '';
  return t;
}
export function cleanCos(c) { const o = c && typeof c === 'object' ? c : {}, out = {}; for (const k in COS_KEYS) out[k] = int(o[k], COS_KEYS[k] - 1); out.sign = cleanSign(o.sign); return out; }
export const TRO_MAX = { boss: 99, tripod: 999, free: 999, gen: 5, holds: 99 };
export function cleanTro(t) { const o = t && typeof t === 'object' ? t : {}, out = {}; for (const k in TRO_MAX) out[k] = int(o[k], TRO_MAX[k]); return out; }
export function cleanPlan(p) {
  if (!Array.isArray(p)) return null; const out = [], used = {}, n = {};
  for (const e of p.slice(0, 12)) { if (!e || typeof e !== 'object') continue; const m = String(e.m), c = int(e.c, 35); if (!Object.hasOwn(MODS, m) || !YARD.includes(c) || used[c] || n[m]) continue; used[c] = 1; n[m] = 1; const q = { m, c, r: int(e.r, 3) }; if (e.x && m === 'gen') q.x = 1; if (e.f) q.f = 1; out.push(q); }
  return out;
}
// anything from a save, the server or another crew's phone, made safe to build from
export function cleanBase(b) { const o = b && typeof b === 'object' ? b : {}; return { plan: cleanPlan(o.plan), cos: cleanCos(o.cos), tro: cleanTro(o.tro) }; }
export function cleanLv(L) { const o = L && typeof L === 'object' ? L : {}, out = {}; for (const k of ['wall', 'brace', 'turret', 'lights', 'mines', 'vault', 'lockers', 'infirmary', 'workshop', 'watch', 'quarters']) out[k] = int(o[k], 3); return out; }
export const unlocked = (m, L) => { const M = MODS[m]; return !!M && (!M.need || (L[M.need[0]] | 0) >= M.need[1]); };
// A squad that has never touched its plan (every squad, the day this shipped) gets one laid out from what it owns:
// nothing bought is lost, nothing is charged, and no two squads get the same yard.
export function defaultPlan(L, seed) {
  const r = rngOf((seed >>> 0) + 4177), cells = YARD.slice(), out = []; for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = cells[i]; cells[i] = cells[j]; cells[j] = t; }
  for (const m of AUTO) { const rot = Math.floor(r() * 4); if (unlocked(m, L) && cells.length) out.push({ m, c: cells.pop(), r: rot, f: 1 }); }
  return out;
}
export const planOf = (base, L, seed) => (base.plan || defaultPlan(L, seed)).filter((e) => unlocked(e.m, L)); // (a module whose upgrade was wiped with the season stays on the plan, unbuilt, until the upgrade is back)
export const has = (base, L, seed, m) => planOf(base, L, seed).find((e) => e.m === m) || null;
// One edit to a base, checked and charged. `stash` is where materials come from and go back to; `cap` how many kinds
// of thing it may hold. Returns { ok } or { err }. The server and the offline stand-in both run exactly this.
export function editBase(base, L, stash, e, seed, cap = 999) {
  if (!e || typeof e !== 'object') return { err: 'op' }; const a = String(e.a);
  const pay = (cost) => { for (const k in cost) if ((stash[k] || 0) < cost[k]) return false; for (const k in cost) { stash[k] -= cost[k]; if (!stash[k]) delete stash[k]; } return true; };
  if (a === 'cos') { base.cos = cleanCos(e.cos); return { ok: 1 }; }
  if (a === 'tro') { const t = cleanTro(e.tro), was = cleanTro(base.tro); for (const k in t) t[k] = Math.max(t[k], was[k]); base.tro = t; return { ok: 1 }; } // (trophies only ever grow)
  if (!base.plan) base.plan = defaultPlan(L, seed); const P = base.plan, free = (c, but) => YARD.includes(c) && !P.some((x, i) => i !== but && x.c === c);
  if (a === 'place') { const m = String(e.m), c = int(e.c, 35); if (!Object.hasOwn(MODS, m)) return { err: 'No such thing to build.' }; if (!unlocked(m, L)) return { err: 'That needs ' + MODS[m].need[0] + ' level ' + MODS[m].need[1] + ' first.' }; if (P.some((x) => x.m === m)) return { err: 'There is one already. Move it instead.' };
    if (!free(c, -1)) return { err: 'Something stands there already.' }; if (!pay(MODS[m].cost)) return { err: 'The stash is short of materials.' }; P.push({ m, c, r: int(e.r, 3) }); return { ok: 1 }; }
  const i = int(e.i, 99), x = P[i]; if (!x) return { err: 'Nothing there.' };
  if (a === 'move') { const c = int(e.c, 35); if (!free(c, i)) return { err: 'Something stands there already.' }; x.c = c; x.r = int(e.r, 3); return { ok: 1 }; }
  if (a === 'remove') { const back = {}; if (!x.f) { const C = MODS[x.m].cost; for (const k in C) { const n = Math.floor(C[k] / 2) + (x.x && MUFFLE[k] ? Math.floor(MUFFLE[k] / 2) : 0); if (n > 0 && (Object.hasOwn(stash, k) || Object.keys(stash).length < cap)) { stash[k] = Math.min(9999, (stash[k] || 0) + n); back[k] = n; } } } P.splice(i, 1); return { ok: 1, back }; }
  if (a === 'muffle') { if (x.m !== 'gen' || x.x) return { err: 'Nothing to muffle.' }; if (!pay(MUFFLE)) return { err: 'The stash is short of materials.' }; x.x = 1; return { ok: 1 }; }
  return { err: 'op' };
}
// the garden: once a Pacific day, rations for the bank (never points: the caller moves the high-water mark with it)
export const HARVEST = 40;
export function harvest(base, L, seed, day) { if (!has(base, L, seed, 'garden')) return { err: 'There is no garden to harvest.' }; if (base.gd === day) return { err: 'The beds were picked today. Tomorrow there will be more.' }; base.gd = day; return { ok: 1, got: HARVEST }; }
export const costOf = (cost, names) => Object.keys(cost).map((k) => cost[k] + ' ' + ((names && names[k] && names[k].n) || k)).join(', ');

// ------------------------------------------------------------------ the building
const shade = (c, k) => { const r = Math.min(255, ((c >> 16) & 255) * k), g = Math.min(255, ((c >> 8) & 255) * k), b = Math.min(255, (c & 255) * k); return (r << 16) | (g << 8) | b; };
const mix = (a, b, t) => { const f = (s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t); return (f(16) << 16) | (f(8) << 8) | f(0); };
const WOOD = 0x5a4630, RUST = 0x6b4a35, STEEL = 0x4d5357, DARK = 0x2a2d30, CANVAS = 0x8a8467, SAND = 0x8c7d5c, HULL = 0x3a2f55;
export const WALK_Y = 2.6, TOWER_Y = 3;
export const dmgOf = (hp, max) => { const f = max > 0 ? hp / max : 1; return f > 0.75 ? 0 : f > 0.5 ? 1 : f > 0.25 ? 2 : 3; };
// h: { hs, sx, sz, i } (world.js hqs); o: { seed, dmg 0-3, dseed, guns: how many weapons the stash holds, col: squad colour }
export function hqSpec(h, L0, base0, o = {}) {
  const L = cleanLv(L0), base = cleanBase(base0), seed = o.seed >>> 0, cos = base.cos, tro = base.tro, plan = planOf(base, L, seed), hs = h.hs, sx = h.sx, sz = h.sz, dmg = int(o.dmg, 3), tier = L.wall;
  const S = { boxes: [], glow: [], cols: [], floors: [], towers: [], stations: [], decals: [], beams: [], turret: null, gate: null, capY: 7, tier, plan, key: '' };
  const X = (lx) => -sx * lx, Z = (lz) => -sz * lz, paint = PAINTS[cos.paint][1], trim = TRIMS[cos.trim][1], plate = mix(STEEL, paint, 0.8), wood = mix(WOOD, paint, 0.18), roof = tro.tripod >= 5 ? HULL : shade(plate, 0.8);
  const box = (lx, y, lz, w, hh, d, c, ry) => { S.boxes.push(ry ? [X(lx), y, Z(lz), w, hh, d, c, ry] : [X(lx), y, Z(lz), w, hh, d, c]); }, glow = (lx, y, lz, w, hh, d, c) => { S.glow.push([X(lx), y, Z(lz), w, hh, d, c]); };
  const col = (lx, lz, hx, hz, y0, y1, flag, tag) => { S.cols.push({ x: X(lx), z: Z(lz), hx, hz, y0, y1, flag, tag: tag || '' }); };
  // a rectangle of floor in plan space; ramps climb along lz from (lzA, yA) to (lzB, yB)
  const slab = (x0, x1, z0, z1, y, holes) => { const f = { y, r: [Math.min(X(x0), X(x1)), Math.max(X(x0), X(x1)), Math.min(Z(z0), Z(z1)), Math.max(Z(z0), Z(z1))] }; if (holes) f.holes = holes; S.floors.push(f); };
  const ramp = (x0, x1, zA, yA, zB, yB) => { const a = Z(zA), b = Z(zB); S.floors.push({ r: [Math.min(X(x0), X(x1)), Math.max(X(x0), X(x1)), Math.min(a, b), Math.max(a, b)], ya: a < b ? yA : yB, yb: a < b ? yB : yA }); };
  // walls: side 0 is the gate wall (lx = +hs), 1 the back wall, 2 and 3 the two flanks. t runs along the wall, p out from the middle.
  const at = (s, t, p) => (s === 0 ? [p, t] : s === 1 ? [-p, t] : s === 2 ? [t, -p] : [t, p]);
  const wb = (s, t, p, a, b, y, hh, c, lit) => { const q = at(s, t, p); (lit ? glow : box)(q[0], y, q[1], s < 2 ? b : a, hh, s < 2 ? a : b, c); };
  const wc = (s, t, p, a, b, y0, y1, flag, tag) => { const q = at(s, t, p); col(q[0], q[1], s < 2 ? b : a, s < 2 ? a : b, y0, y1, flag, tag); };
  // where the machines have opened the wall: a 4 m span on the gate wall at half strength, another on a flank at a quarter
  const dr = rngOf((o.dseed >>> 0) + 977 + h.i), breaches = []; { const a = [-10, -6, 6, 10][Math.floor(dr() * 4)], b = [-10, -5, 0, 5, 10][Math.floor(dr() * 5)], s2 = 2 + Math.floor(dr() * 2); if (dmg >= 2) breaches.push({ s: 0, t: a }); if (dmg >= 3) breaches.push({ s: s2, t: b }); }
  const broke = (s, t) => breaches.some((b) => b.s === s && Math.abs(t - b.t) < 2.05);
  const walked = (s) => tier >= 3 || (tier === 2 && s === 0), capY = S.capY = tier >= 3 ? 3.95 : tier === 2 ? 3.75 : tier === 1 ? 3.6 : plan.some((e) => e.m === 'tower') ? 3.1 : 7;
  for (let s = 0; s < 4; s++) {
    const r = rngOf(seed + 31 * s + 7);
    for (let t = -hs + 1; t < hs; t += 2) { // two-metre bays
      const gap = s === 0 && Math.abs(t) < 2.05, hole = broke(s, t), k = 0.82 + r() * 0.32, burnt = dmg >= 1 && (s === 0 || dmg >= 3) && r() < 0.3 ? 0.45 : 1;
      if (hole) { for (let q = 0; q < 3; q++) { const g = at(s, t + (r() - 0.5) * 1.6, hs + (r() - 0.5) * 2.4); box(g[0], 0.15 + r() * 0.2, g[1], 0.6 + r() * 0.9, 0.3 + r() * 0.4, 0.5 + r() * 0.8, shade(tier >= 2 ? plate : tier ? wood : RUST, 0.4), r() * 3); } wb(s, t, hs, 2, 0.5, 2.36, 0.12, 0x191512); continue; }
      if (tier === 0) { if (!gap && r() < 0.74) { const hh = 0.35 + r() * 0.8; wb(s, t + (r() - 0.5) * 0.3, hs, 1.5 + r() * 0.5, 0.07, 2.3 + hh / 2, hh, shade(r() < 0.3 ? mix(RUST, paint, 0.6) : RUST, k * burnt)); if (r() < 0.4) wb(s, t + 0.9, hs + 0.1, 0.09, 0.09, 1.7, 3.4 + r() * 0.5, shade(DARK, k)); } }
      else if (tier === 1 || (tier === 2 && !gap)) { for (const u of [-0.5, 0.5]) { if (gap || (burnt < 1 && r() < 0.35)) continue; const top = 3.25 + r() * 0.45; wb(s, t + u, hs + 0.42, 0.86, 0.34, top / 2, top, shade(wood, k * burnt * (0.9 + r() * 0.2))); wb(s, t + u, hs + 0.42, 0.42, 0.3, top + 0.16, 0.32, shade(wood, 0.7 * burnt)); } if (!gap) wb(s, t, hs + 0.61, 2, 0.05, 2.9, 0.16, shade(trim, 0.85 * burnt)); }
      if (tier >= 2 && !gap) { const lo = tier >= 3 ? 0.15 : 2.15, top = capY - 0.05; wb(s, t, hs + (tier >= 3 ? 0.36 : 0.64), 1.94, 0.1, (lo + top) / 2, top - lo, shade(plate, k * burnt)); wb(s, t, hs + (tier >= 3 ? 0.42 : 0.7), 2, 0.06, top - 0.5, 0.14, shade(trim, 0.9 * burnt)); if (tier >= 3 && ((t + hs - 1) / 2) % 3 === 0) wb(s, t + 1, hs + 0.44, 0.16, 0.14, top / 2, top, shade(DARK, 1.1)); }
      if (walked(s)) { wb(s, t, hs - 0.31, 2, 0.12, (WALK_Y + capY) / 2, capY - WALK_Y, shade(plate, 0.9 * k * burnt)); if (((t + hs - 1) / 2) % 2 === 0) { wb(s, t, hs - 0.2, 1, 0.34, capY + 0.28, 0.56, shade(plate, k * burnt)); wc(s, t, hs - 0.2, 0.5, 0.17, capY, capY + 0.56, 2, 'merlon'); } } // every other bay has a merlon to crouch behind
    }
    // what stops a body and a bullet above the slabs: one piece per unbroken run (the slabs themselves are the world's)
    const cuts = breaches.filter((b) => b.s === s).map((b) => b.t).concat(s === 0 ? [0] : []).sort((a, b) => a - b); let a0 = -hs - 1; for (const c of cuts.concat([99])) { const a1 = c === 99 ? hs + 1 : c - (c === 0 && s === 0 ? 2.4 : 2); if (a1 - a0 > 0.2) wc(s, (a0 + a1) / 2, hs, (a1 - a0) / 2, 0.5, 0, capY, 2, 'cap'); a0 = c + (c === 0 && s === 0 ? 2.4 : 2); }
    // bracing crews: timber frames against the inside of the flanks and the back wall
    if (s > 0 && L.brace) for (let i = 0; i < L.brace + 1; i++) { const t = -hs + 3.2 + (i + 0.5) * ((2 * hs - 6.4) / (L.brace + 1)) + (r() - 0.5); wb(s, t, hs - 1.25, 0.2, 0.2, 1.05, 2.1, shade(WOOD, 0.9)); wb(s, t, hs - 0.75, 0.18, 1.1, 2.05, 0.18, shade(WOOD, 0.8)); wb(s, t, hs - 0.95, 0.16, 0.16, 1.3, 0.9, shade(WOOD, 0.7), 0); }
    if (walked(s)) { const a = s < 2 ? [hs - 2.2, hs - 0.5, -hs + 0.5, hs - 0.5] : [-hs + 0.5, hs - 0.5, hs - 2.2, hs - 0.5]; // the fighting step: 1.7 m of planking 2.6 m up
      if (s === 0) slab(a[0], a[1], a[2], a[3], WALK_Y); else if (s === 1) slab(-a[1], -a[0], a[2], a[3], WALK_Y); else if (s === 2) slab(a[0], a[1], -a[3], -a[2], WALK_Y); else slab(a[0], a[1], a[2], a[3], WALK_Y);
      wb(s, 0, hs - 1.35, 2 * hs - 1, 1.7, WALK_Y - 0.07, 0.14, shade(WOOD, 0.95));
      for (let t = -hs + 2; t <= hs - 2; t += 4) { if (s === 0 && Math.abs(t) < 3) continue; wb(s, t, hs - 2.1, 0.16, 0.16, (WALK_Y - 0.14) / 2, WALK_Y - 0.14, shade(WOOD, 0.75)); }
      // a rail along the inner edge (not where the stair lands on the gate wall's step, nor where two steps meet at a corner)
      for (const [t0, t1] of s === 0 ? [[-hs + 2.2, -10.6], [-9.2, hs - 2.2]] : [[-hs + 2.2, hs - 2.2]]) { wb(s, (t0 + t1) / 2, hs - 2.2, t1 - t0, 0.06, WALK_Y + 0.95, 0.08, shade(WOOD, 0.8)); wc(s, (t0 + t1) / 2, hs - 2.2, (t1 - t0) / 2, 0.05, WALK_Y + 0.1, WALK_Y + 1, 2, 'rail'); }
    }
  }
  if (tier === 2) for (const e of [-1, 1]) { wb(0, e * (hs - 0.5), hs - 1.35, 0.06, 1.7, WALK_Y + 0.5, 1, shade(WOOD, 0.8)); wc(0, e * (hs - 0.45), hs - 1.35, 0.05, 0.85, WALK_Y + 0.1, WALK_Y + 1, 2, 'rail'); } // the step ends at the corners until the rampart carries it round
  if (tier >= 2) { // the stair up to the gate wall's step: beside the radio, clear of the lane
    ramp(10.4, 11.8, -6, 0, -9.2, WALK_Y); slab(10.4, 11.8, -9.2, -10.6, WALK_Y); for (let i = 0; i < 9; i++) box(11.1, (i + 0.5) * WALK_Y / 9 - 0.1, -6 - (i + 0.5) * 3.2 / 9, 1.4, 0.2, 0.38, shade(WOOD, 0.85 + (i % 2) * 0.1));
    box(11.1, WALK_Y - 0.07, -9.9, 1.4, 0.14, 1.4, shade(WOOD, 0.95)); for (let i = 0; i < 4; i++) { const y = WALK_Y * i / 3; box(10.4, (y + 1) / 2, -6 - i * 3.2 / 3, 0.1, y + 1, 0.1, shade(WOOD, 0.7)); if (i < 3) box(10.4, y + 0.95 + WALK_Y / 6, -6 - (i + 0.5) * 3.2 / 3, 0.06, WALK_Y / 3 + 0.1, 1.07, shade(WOOD, 0.8)); } box(10.4, WALK_Y + 0.95, -9.9, 0.06, 0.1, 1.4, shade(WOOD, 0.8)); /* (a stepped handrail) */ col(10.37, -8.3, 0.05, 2.3, 0, WALK_Y + 1, 1, 'rail'); col(11.83, -7.6, 0.05, 1.6, 0, WALK_Y - 0.15, 1, 'rail');
    box(11.1, WALK_Y + 0.5, -10.62, 1.4, 1, 0.06, shade(WOOD, 0.8)); col(11.1, -10.65, 0.75, 0.05, WALK_Y + 0.1, WALK_Y + 1, 2, 'rail'); }
  if (tier >= 3) for (const [cx, cz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const bx = cx * (hs - 1.3), bz = cz * (hs - 1.3); for (const [px, pz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) box(bx + px * 1.1, WALK_Y + 1.3, bz + pz * 1.1, 0.16, 2.6, 0.16, shade(WOOD, 0.8)); box(bx, WALK_Y + 2.68, bz, 3.2, 0.16, 3.2, roof); box(bx, WALK_Y + 2.84, bz, 2.2, 0.16, 2.2, shade(roof, 0.85)); } // corner bastions
  // the gate: posts and a lintel at every tier; from the palisade up, a leaf that slides shut
  { const gh = tier ? 4.5 : 3.6, pc = tier >= 2 ? shade(plate, 0.9) : tier ? shade(wood, 0.85) : shade(RUST, 0.8); for (const e of [-1, 1]) { box(hs + 0.1, gh / 2, e * 2.45, 0.5, gh, 0.5, pc); if (tier) box(hs + 0.1, gh + 0.2, e * 2.45, 0.62, 0.4, 0.62, shade(trim, 0.9)); }
    box(hs + 0.1, gh - 0.55, 0, 0.4, 0.5, 5.2, pc); if (tier >= 2) { box(hs - 0.9, WALK_Y + 2.5, 0, 2.6, 0.16, 6, roof); for (const e of [-1, 1]) box(hs - 1.9, WALK_Y + 1.25, e * 2.8, 0.14, 2.5, 0.14, shade(WOOD, 0.8)); }
    if (tier) S.gate = { x: X(hs + 0.1), z: 0, slide: sz * 4.3, w: 0.16, h: 2.75, d: 4.3, c: tier >= 2 ? shade(plate, 1.05) : shade(wood, 1.05), c2: trim };
    if (cos.sign) S.decals.push({ k: 'sign', text: cos.sign, x: X(hs + 0.36), y: gh - 0.55, z: 0, w: 4.6, h: 0.62, ry: sx > 0 ? -Math.PI / 2 : Math.PI / 2, c: trim, bg: shade(pc, 0.55) });
    if (tro.gen) S.decals.push({ k: 'sign', text: ['I', 'II', 'III', 'IV', 'V'][tro.gen - 1], x: X(hs + 0.37), y: gh - 1.25, z: 0, w: 1.1, h: 0.6, ry: sx > 0 ? -Math.PI / 2 : Math.PI / 2, c: 0xe8d9a8, bg: 0 });
    if (tro.boss) { glow(hs + 0.1, gh + 0.75, 0, 0.5, 0.5, 0.5, [0xff5a2a, 0xb48cff, 0x58ffb0][(tro.boss - 1) % 3]); box(hs + 0.1, gh + 0.2, 0, 0.14, 0.7, 0.14, DARK); box(hs + 0.1, gh + 0.75, 0, 0.7, 0.08, 0.7, shade(HULL, 1.2), 0.785); } // a raid boss's core over the gate
    for (let i = 0; i < Math.min(8, tro.holds); i++) box(hs + 0.1, gh - 0.12, -1.75 + i * 0.5, 0.05, 0.36, 0.26, i % 2 ? trim : ROOM_C(cos.banner)); // a pennant for every Sunday held
    for (const e of [-1, 1]) S.decals.push({ k: 'flag', pat: cos.flag, a: ROOM_C(cos.banner), b: trim, x: X(hs + 0.42), y: gh - 1.5, z: Z(e * 2.45), w: 0.9, h: 1.9, ry: sx > 0 ? -Math.PI / 2 : Math.PI / 2 });
    if (cos.emblem) for (const e of [-1, 1]) S.decals.push({ k: 'emblem', n: cos.emblem, c: trim, x: X(hs + [0.32, 0.68, 0.76, 0.5][tier]), y: 1.45, z: Z(e * 6.2), w: 2.3, h: 2.3, ry: sx > 0 ? -Math.PI / 2 : Math.PI / 2 }); }
  // captives brought out of the baskets: tally marks on the inside of the gate wall
  for (let i = 0, n = Math.min(30, tro.free); i < n; i++) { const g = Math.floor(i / 5), k = i % 5; if (k < 4) box(hs - 0.28, 1.5, 4.6 + g * 0.5 + k * 0.08, 0.03, 0.34, 0.03, 0xd8d2c0); else box(hs - 0.28, 1.5, 4.6 + g * 0.5 + 0.12, 0.03, 0.05, 0.4, 0xd8d2c0); }
  // floodlights on the corners, mines on the approach
  { const pl = [[1, 1], [-1, -1], [1, -1]].slice(0, Math.min(3, L.lights)); for (const [cx, cz] of pl) { const lx = cx * (hs - 0.9), lz = cz * (hs - 0.9); box(lx, 4, lz, 0.14, 8, 0.14, 0x55585a); glow(lx, 8.1, lz, 0.9, 0.5, 0.9, 0xfff2c8); S.beams.push({ x: X(lx), y: 8, z: Z(lz) }); }
    for (let i = 0; i < Math.min(3, L.mines) * 2; i++) { const d = hs + 14 + (i >> 1) * 7, q = (i % 2 ? 1 : -1) * (4 + (i >> 1) * 2); box(d, 0.08, q, 0.8, 0.14, 0.8, 0x2f3336); glow(d, 0.2, q, 0.16, 0.14, 0.16, 0x58e6ff); } }
  // coloured lamps strung from the gate to the back corners
  if (cos.lamps) { const lc = parseInt(ROOM.light[cos.lamps - 1].slice(1), 16); for (const e of [-1, 1]) { box(-hs + 1.6, 2.3, e * 5, 0.1, 4.6, 0.1, shade(WOOD, 0.7)); for (let i = 1; i < 12; i++) { const u = i / 12; glow(hs - 2 + (-2 * hs + 3.6) * u, 4.5 - Math.sin(u * Math.PI) * 0.9 + (tier ? 0 : -0.9), e * (2.45 + 2.55 * u), 0.13, 0.13, 0.13, i % 3 ? lc : shade(lc, 0.75)); } } }
  // yard dressing (never in the way: no colliders)
  { const d = cos.decor, r = rngOf(seed + 19); if (d === 1) { for (let i = 0; i < 3; i++) box(-0.8 + i * 0.1, 0.25 + i * 0.5, 2.6, 0.9, 0.5, 0.9, shade(DARK, 0.9 + r() * 0.3), r()); box(3, 0.45, -2.6, 0.6, 0.9, 0.6, shade(RUST, 1.1)); box(3.7, 0.45, -2.9, 0.6, 0.9, 0.6, shade(0x35506b, 1)); }
    else if (d === 2) { for (let i = 0; i < 4; i++) box(2.2 + i * 0.6, 0.2, 2.7, 0.56, 0.4, 0.34, shade(SAND, 0.85 + r() * 0.3)); for (let i = 0; i < 3; i++) box(2.5 + i * 0.6, 0.58, 2.7, 0.56, 0.36, 0.34, shade(SAND, 0.85 + r() * 0.3)); box(-0.9, 0.2, -2.5, 0.8, 0.4, 0.5, 0x3f4a2e); box(-0.9, 0.55, -2.5, 0.7, 0.3, 0.45, 0x364027); }
    else if (d === 3) { box(1, 0.25, 2.5, 2, 0.14, 0.4, shade(WOOD, 1.1)); box(0.2, 0.12, 2.5, 0.14, 0.24, 0.36, WOOD); box(1.8, 0.12, 2.5, 0.14, 0.24, 0.36, WOOD); box(-1.2, 1.1, -2.6, 0.08, 2.2, 0.08, WOOD); box(3.2, 1.1, -2.6, 0.08, 2.2, 0.08, WOOD); box(1, 2.1, -2.6, 4.4, 0.03, 0.03, 0xcfc8b0); for (let i = 0; i < 4; i++) box(-0.4 + i * 0.95, 1.75, -2.6, 0.6, 0.7, 0.03, [0xb8b2a0, 0x7a8aa0, 0xa86a5a, 0x9a9a6a][i]); }
    else if (d === 4) { box(-0.8, 0.5, 0, 0.5, 1, 1.4, shade(SAND, 0.7)); box(-0.8, 1.05, 0, 0.6, 0.1, 1.6, shade(WOOD, 0.9)); for (let i = 0; i < 5; i++) { box(-0.8, 1.2, -0.6 + i * 0.3, 0.06, 0.2, 0.06, 0xe6dfc8); glow(-0.8, 1.34, -0.6 + i * 0.3, 0.05, 0.07, 0.05, 0xffc46a); } box(-1.02, 1.6, 0, 0.04, 0.6, 1.2, 0x2c2a27); for (let i = 0; i < 6; i++) box(-0.99, 1.45 + (i % 2) * 0.3, -0.45 + (i >> 1) * 0.45, 0.02, 0.22, 0.18, 0xd9d2bd); } }
  // ---- the modules on the plan (model space: +z is the module's front; k quarter turns)
  S.m0 = S.boxes.length; S.g0 = S.glow.length; // (build mode draws a module on its own from here on)
  for (const e of plan) {
    const [cx, cz] = cellAt(e.c), k = e.r & 3, c = [1, 0, -1, 0][k], s = [0, 1, 0, -1][k], ox = X(cx), oz = Z(cz), odd = k & 1, r = rngOf(seed + e.c * 13);
    const mb = (mx, y, mz, w, hh, d, cc, lit) => { (lit ? S.glow : S.boxes).push([ox + mx * c + mz * s, y, oz - mx * s + mz * c, odd ? d : w, hh, odd ? w : d, cc]); };
    const mc = (mx, mz, hx, hz, y0, y1, flag, tag) => { S.cols.push({ x: ox + mx * c + mz * s, z: oz - mx * s + mz * c, hx: odd ? hz : hx, hz: odd ? hx : hz, y0, y1, flag, tag: tag || e.m }); }, pt = (mx, mz) => ({ x: ox + mx * c + mz * s, z: oz - mx * s + mz * c });
    if (e.m === 'tower') { const T = TOWER_Y, tall = L.watch >= 2;
      for (const [px, pz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { mb(px * 1.68, (T + 2.3) / 2, pz * 1.68, 0.22, T + 2.3, 0.22, shade(WOOD, 0.8)); if (px > 0 || pz < 0) mc(px * 1.68, pz * 1.68, 0.14, 0.14, 0, T, 1); }
      mb(0.5, T - 0.08, 0, 2.6, 0.16, 3.6, shade(WOOD, 1)); mb(-1.3, T - 0.08, -1.4, 1, 0.16, 0.8, shade(WOOD, 1)); for (let i = 0; i < 9; i++) mb(-1.3, (i + 0.5) * T / 9 - 0.1, 1.5 - (i + 0.5) * 2.5 / 9, 0.9, 0.2, 0.3, shade(WOOD, 0.85 + (i % 2) * 0.1));
      for (const [mx, mz, w, d] of [[0, -1.78, 3.6, 0.08], [0, 1.78, 3.6, 0.08], [1.78, 0, 0.08, 3.6], [-1.78, 0, 0.08, 3.6]]) { mb(mx, T + 0.55, mz, w, 0.9, d, shade(mix(WOOD, paint, 0.5), 0.9)); mb(mx, T + 1.02, mz, w + 0.04, 0.08, d + 0.04, shade(trim, 0.9)); mc(mx, mz, w / 2, d / 2, mx < -1 ? 0 : T + 0.1, T + 1.05, mx < -1 ? 1 : 2); }
      mb(-0.8, T / 2, 0.25, 0.06, T, 2.5, shade(WOOD, 0.7)); mb(-0.8, T + 0.5, 0.4, 0.06, 1, 2.8, shade(WOOD, 0.75)); mc(-0.8, 0.4, 0.05, 1.4, 0, T + 1.05, 1); mb(-1.3, 0.4, -1.75, 1, 0.8, 0.06, shade(WOOD, 0.7)); mc(-1.3, -1.02, 0.5, 0.05, 0, T - 0.5, 1); // the stair's sides, the guard round the well, and the back of the flight
      mb(0, T + 2.38, 0, tall ? 4.4 : 3.9, 0.14, tall ? 4.4 : 3.9, roof); if (tall) { mb(0, T + 2.52, 0, 3, 0.14, 3, shade(roof, 0.85)); mb(1.2, T + 3.6, 1.2, 0.08, 2.2, 0.08, DARK); mb(1.2, T + 4.75, 1.2, 0.3, 0.2, 0.3, 0xff8f6b, 1); } else for (let i = 0; i < 3; i++) mb(-1.2 + i * 1.2, T + 2.47, (r() - 0.5), 1 + r() * 0.3, 0.05, 3.2, shade(RUST, 0.8 + r() * 0.4));
      if (cos.emblem) S.decals.push({ k: 'emblem', n: cos.emblem, c: trim, x: pt(0, 1.84).x, y: T + 0.55, z: pt(0, 1.84).z, w: 0.8, h: 0.8, ry: Math.atan2(pt(0, 1).x - pt(0, 0).x, pt(0, 1).z - pt(0, 0).z) });
      S.towers.push({ x: ox, z: oz, c, s, top: T, floors: [{ y: T, r: [-1.8, 1.8, -1.8, 1.8], holes: [[-1.8, -0.8, -1, 1.8]] }, { r: [-1.75, -0.85, -1, 1.5], ya: T, yb: 0 }], foot: pt(-1.3, 2.1) }); }
    else if (e.m === 'turret') { const th = 5 + L.turret; for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; mb(Math.cos(a) * 1.05, 0.22 + (i % 2) * 0.02, Math.sin(a) * 1.05, 0.62, 0.42, 0.62, shade(SAND, 0.8 + r() * 0.35)); if (i % 2) mb(Math.cos(a + 0.3) * 1.05, 0.62, Math.sin(a + 0.3) * 1.05, 0.58, 0.38, 0.58, shade(SAND, 0.8 + r() * 0.35)); }
      mb(0, th / 2, 0, 0.3, th, 0.3, 0x3c4146); mb(0, 0.3, 0, 0.9, 0.6, 0.9, DARK); mb(0, th + 0.3, 0, 0.8 + 0.1 * L.turret, 0.7, 0.8 + 0.1 * L.turret, 0xff7a3a, 1); mb(0, th + 0.3, 0.75, 0.24, 0.24, 1.3, DARK); mb(0, th - 0.4, 0, 1.3, 0.1, 1.3, shade(plate, 0.9)); mc(0, 0, 1.2, 1.2, 0, 0.85, 1); S.turret = { x: ox, y: th + 0.3, z: oz }; }
    else if (e.m === 'bell') { for (const px of [-0.7, 0.7]) mb(px, 1.4, 0, 0.16, 2.8, 0.16, shade(WOOD, 0.8)); mb(0, 2.85, 0, 1.9, 0.18, 0.2, shade(WOOD, 0.9)); mb(0, 2.45, 0, 0.05, 0.6, 0.05, DARK); mb(0, 1.95, 0, 0.46, 0.6, 0.46, 0xb08d3a); mb(0, 1.62, 0, 0.54, 0.08, 0.54, shade(0xb08d3a, 0.8)); mb(0, 1.2, 0, 0.03, 0.8, 0.03, 0xcfc8b0); mc(-0.7, 0, 0.1, 0.1, 0, 2.8, 1); mc(0.7, 0, 0.1, 0.1, 0, 2.8, 1); const q = pt(0, 0.9); S.stations.push({ k: 'bell', x: q.x, z: q.z, label: 'RING THE BELL', time: 0.6 }); S.bell = pt(0, 0); }
    else if (e.m === 'shop') { mb(0, 1.2, -1.2, 2.6, 2.4, 0.1, shade(mix(RUST, paint, 0.4), 0.9)); for (const px of [-1.25, 1.25]) { mb(px, 1.2, -0.55, 0.1, 2.4, 1.3, shade(mix(RUST, paint, 0.4), 0.8)); mb(px, 1.15, 1.1, 0.12, 2.3, 0.12, shade(WOOD, 0.8)); } mb(0, 2.5, -0.1, 2.9, 0.1, 2.7, roof); mb(0, 0.85, -0.8, 2.2, 0.1, 0.6, shade(WOOD, 1.1)); mb(-0.9, 0.42, -0.8, 0.1, 0.84, 0.5, WOOD); mb(0.9, 0.42, -0.8, 0.1, 0.84, 0.5, WOOD); mb(0.6, 1.02, -0.8, 0.3, 0.24, 0.2, DARK); mb(-0.5, 1.6, -1.12, 0.9, 0.5, 0.04, 0x33373a); mc(0, -1, 1.3, 0.4, 0, 2.4, 1); }
    else if (e.m === 'ward') { for (const [px, pz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) mb(px * 1.2, 1.05, pz * 1.15, 0.1, 2.1, 0.1, shade(WOOD, 0.8)); mb(0, 2.15, 0, 2.7, 0.08, 2.6, 0xb9b39c); mb(0, 1.5, -1.17, 2.5, 1.2, 0.04, 0xa9a38c); for (const px of [-0.65, 0.65]) { mb(px, 0.4, -0.1, 0.8, 0.12, 1.9, 0x6f6a58); mb(px, 0.5, -0.1, 0.74, 0.1, 1.8, 0xcfc9b6); mb(px, 0.58, -0.85, 0.5, 0.1, 0.3, 0xe8e2d0); mb(px, 0.2, 0.75, 0.7, 0.4, 0.06, 0x5a5648); mc(px, -0.1, 0.4, 0.95, 0, 0.6, 1); } mb(0, 1.75, -1.14, 0.5, 0.16, 0.03, 0xb8433a); mb(0, 1.75, -1.14, 0.16, 0.5, 0.03, 0xb8433a); }
    else if (e.m === 'garden') { for (const pz of [-0.75, 0.55]) { mb(-0.2, 0.22, pz, 2, 0.44, 0.9, shade(WOOD, 0.9)); mb(-0.2, 0.46, pz, 1.84, 0.06, 0.74, 0x2e2418); for (let i = 0; i < 6; i++) mb(-1 + i * 0.32 + r() * 0.1, 0.6 + r() * 0.12, pz + (r() - 0.5) * 0.4, 0.16, 0.26 + r() * 0.2, 0.16, shade(0x4f8a3a, 0.7 + r() * 0.6)); mc(-0.2, pz, 1, 0.45, 0, 0.5, 1); } mb(1.05, 0.45, 1, 0.5, 0.9, 0.5, 0x35506b); mb(1.05, 1.5, 0.4, 0.9, 0.04, 1.6, 0x6a7f8a); for (const pz of [-0.35, 1.15]) mb(1.45, 0.85, pz, 0.06, 1.7, 0.06, WOOD); const q = pt(0, 1.45); S.stations.push({ k: 'garden', x: q.x, z: q.z, label: 'HARVEST THE GARDEN', time: 1.5 }); }
    else if (e.m === 'mast') { for (const [px, pz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (let i = 0; i < 3; i++) mb(px * (0.42 - i * 0.13), 1.5 + i * 3, pz * (0.42 - i * 0.13), 0.08, 3, 0.08, 0x4a4f54); for (let i = 0; i < 5; i++) { const w = 0.95 - i * 0.16; mb(0, 0.9 + i * 1.9, 0, w, 0.06, w, 0x4a4f54); } mb(0, 9.6, 0, 0.05, 1.4, 0.05, DARK); mb(0, 9, 0, 0.7, 0.05, 0.05, DARK); mb(0, 10.35, 0, 0.16, 0.16, 0.16, 0xff3a2a, 1); mb(0.25, 7.6, 0.05, 0.5, 0.7, 0.03, ROOM_C(cos.banner)); mc(0, 0, 0.45, 0.45, 0, 3, 1); S.mast = pt(0, 0); }
    else if (e.m === 'racks') { for (const px of [-1, 1]) { mb(px, 0.95, -0.3, 0.1, 1.9, 0.1, shade(WOOD, 0.8)); mb(px, 0.8, 0.5, 0.1, 1.6, 0.1, shade(WOOD, 0.8)); } mb(0, 1.95, 0.1, 2.4, 0.07, 1.3, roof); mb(0, 0.5, -0.3, 2, 0.06, 0.1, WOOD); mb(0, 1.3, -0.3, 2, 0.06, 0.1, WOOD); for (let i = 0, n = Math.min(6, o.guns | 0); i < n; i++) { mb(-0.8 + i * 0.32, 0.95, -0.22, 0.07, 1 + (i % 3) * 0.12, 0.1, i % 2 ? 0x2b2e31 : 0x3a332a); mb(-0.8 + i * 0.32, 0.55, -0.2, 0.09, 0.3, 0.16, 0x4a3a2a); } mb(0.6, 0.2, 0.45, 0.7, 0.4, 0.45, 0x3f4a2e); mc(0, -0.3, 1.05, 0.2, 0, 1.4, 1); }
    else if (e.m === 'gen') { mb(0, 0.55, 0, 1.4, 0.8, 0.8, 0x8a7a2e); mb(0, 0.1, 0, 1.5, 0.2, 0.9, DARK); mb(0.5, 1.2, -0.2, 0.1, 0.6, 0.1, DARK); mb(-0.45, 0.98, 0, 0.3, 0.08, 0.5, 0x33373a); mb(-1.05, 0.45, 0.5, 0.5, 0.9, 0.5, 0x6e3b2c); mb(0.71, 0.7, 0.2, 0.02, 0.1, 0.1, e.x ? 0x58ff8a : 0xffb03a, 1);
      if (e.x) { for (const [mx, mz, w, d] of [[0, -0.7, 2, 0.4], [0.95, 0, 0.4, 1.4], [0, 0.7, 2, 0.4]]) { mb(mx, 0.3, mz, w, 0.6, d, shade(SAND, 0.9)); mb(mx, 0.85, mz, w * 0.9, 0.5, d, shade(SAND, 0.75)); } mb(0, 1.2, 0, 1.8, 0.06, 1.2, CANVAS); } mc(0, 0, 1, 0.75, 0, 1.1, 1); S.gen = { ...pt(0, 0), quiet: !!e.x }; }
  }
  // a turret bought but not stood anywhere keeps its old mast in the back corner
  if (L.turret && !S.turret) { const th = 5 + L.turret; box(-(hs - 2), th / 2, -(hs - 2), 0.3, th, 0.3, 0x3c4146); glow(-(hs - 2), th + 0.3, -(hs - 2), 0.9, 0.7, 0.9, 0xff7a3a); S.turret = { x: X(-(hs - 2)), y: th + 0.3, z: Z(-(hs - 2)) }; }
  for (const b of breaches) { const q = at(b.s, b.t, hs - 1.6); S.stations.push({ k: 'mend', x: X(q[0]), z: Z(q[1]), label: 'SHORE UP THE BREACH', time: 2.5 }); }
  S.breaches = breaches.length; S.ward = plan.some((e) => e.m === 'ward') ? L.infirmary : 0; S.radio = !!S.mast;
  return S;
}
function ROOM_C(i) { return parseInt(ROOM.banner[i % ROOM.banner.length].slice(1), 16); }
// everything a base is built from, as one string: build again only when this changes
export const specKey = (L, base, o) => JSON.stringify([cleanLv(L), base.plan, base.cos, base.tro, o.seed, o.dmg | 0, o.dseed, o.guns | 0]);

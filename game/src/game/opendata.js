// Open-world mode: plain data shared by the client and the game server (no rendering imports here).
// One map: the town in the middle, the pines to the west, the ridge to the east. (The table stays a table so the
// lobby, the server and old saves all keep working off a map key.)
export const MAP0 = 'reach';
export const OPEN_MAPS = {
  reach: { n: 'The Harrow Reach', sub: 'Ashgrove town · Hollow Pines to the west · Kestrel Ridge to the east', level: 'ow_reach', live: true, rank: 1, xp: 1 },
};
export const DISTRICTS = { suburb: 'Ashgrove', forest: 'Hollow Pines', mountain: 'Kestrel Ridge' };
export const HQ_NAMES = ['North Gate', 'East Yard', 'South Works', 'West Depot'];
export const SQUAD_MAX = 4, MATCH_SQUADS = 4, MATCH_TIME = 45 * 60, JOIN_CUTOFF = 12 * 60;
// Kinds of raid. Two switches set in the lobby; the server keeps each combination in rooms of its own.
//   Co-op (pve): no runner can hurt another. Points banked there count for a little less, and the board says how many.
//   Quick: fifteen minutes on one 4 x 4 block slice of the Reach, with the four compounds moved to its corners.
export const QUICK_TIME = 15 * 60, QUICK_CUTOFF = 6 * 60, PVE_PTS = 0.75;
export const raidLen = (quick) => (quick ? QUICK_TIME : MATCH_TIME);
// which slice a Quick Raid is played on: one of nine (three positions each way), off the room seed so every device agrees
export function quickSlice(seed, nx, nz) { const w = Math.min(4, nx), d = Math.min(4, nz), k = (Math.imul((seed | 0) + 7, 0x9e3779b1) >>> 16) % 9, i0 = [0, (nx - w) >> 1, nx - w][k % 3], j0 = [0, (nz - d) >> 1, nz - d][Math.floor(k / 3)]; return { k, i0, i1: i0 + w, j0, j1: j0 + d }; }
// the slice in metres, from the map's road lines (xs, zs) and road width: it ends just outside its boundary roads
export function sliceOf(seed, xs, zs, rw) { const q = quickSlice(seed, xs.length - 1, zs.length - 1), m = rw / 2 + 2, x0 = xs[q.i0] - m, x1 = xs[q.i1] + m, z0 = zs[q.j0] - m, z1 = zs[q.j1] + m; return { ...q, x0, x1, z0, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 }; }
// its four compounds (slot order NW, NE, SE, SW): in the corner blocks, each gate opening on the first road in
export function sliceHQs(S, xs, zs) { const a = xs[S.i0 + 1] - 23.5, b = xs[S.i1 - 1] + 23.5, lo = zs[S.j0] + 23.5, hi = zs[S.j1] - 23.5; return [[a, hi], [b, hi], [b, lo], [a, lo]].map(([x, z]) => [x, z, S.cx, S.cz]); }
export const quickDef = (seed) => ({ hqC: (W) => sliceHQs(sliceOf(seed, W.xs, W.zs, W.roadW), W.xs, W.zs) }); // (laid over the level's own definition)
// The war effort: one goal a week for everybody. Kept by the server; a raid's tally counts once somebody from it banks or is paid a contract.
export const WAR = { goal: 250, tripod: 5, boss: 10, free: 1, machine: 1, capT: 8, capB: 2, capF: 24, capM: 10, reward: { a556: 30, bandage: 2, medkit: 1 } }; // (a support machine is worth a fifth of a Tripod, ten a raid at most: a help, never the way to the goal)
export const warPts = (w) => (w ? (w.t | 0) * WAR.tripod + (w.b | 0) * WAR.boss + (w.f | 0) * WAR.free + (w.m | 0) * WAR.machine : 0);
// the week's goal in a line (the lobby and the radio board both show it); w is what the server sends as `war`
export function warLine(w) { const h = Math.max(0, Math.floor((w.left || 0) / 3600000)); return Math.min(w.pts, w.goal) + ' of ' + w.goal + (w.pts >= w.goal ? ' — goal met' : '') + ' · ' + (w.t | 0) + ' Tripods felled · ' + ((w.m | 0) ? (w.m | 0) + ' lesser machines broken · ' : '') + (w.f | 0) + ' captives freed · ' + (h >= 24 ? Math.floor(h / 24) + 'd ' + (h % 24) + 'h' : h + 'h') + ' left'; }
const DAY = 86400000;
export function isoWeek(t = Date.now()) { const d0 = Math.floor(t / DAY) * DAY, th = d0 + (3 - (new Date(d0).getUTCDay() + 6) % 7) * DAY, y = new Date(th).getUTCFullYear(), j4 = Date.UTC(y, 0, 4), mon1 = j4 - ((new Date(j4).getUTCDay() + 6) % 7) * DAY; return y + '-W' + String(1 + Math.floor((th - mon1) / (7 * DAY))).padStart(2, '0'); }
export const weekEnd = (t = Date.now()) => { const d0 = Math.floor(t / DAY) * DAY; return d0 + (7 - (new Date(d0).getUTCDay() + 6) % 7) * DAY; }; // the Monday (UTC) that closes this ISO week
export const SQUAD_TINTS = [[0.42, 0.6, 0.78], [0.8, 0.56, 0.3], [0.5, 0.72, 0.42], [0.74, 0.44, 0.62]];
export const SQUAD_COL = ['#6fa8dc', '#e6a15a', '#8fca72', '#d07fb0'];
// HQ upgrades: bought with materials out of the squad stash, shared by the squad, wiped with the season.
export const HQ_UP = {
  vault: { n: 'Vault', max: 3, d: ['Shelves for 24 kinds of thing.', '36 kinds.', '50 kinds.', '70 kinds.'], cap: [24, 36, 50, 70], cost: [{ scrap: 8, cloth: 4 }, { scrap: 16, elec: 6 }, { scrap: 30, elec: 12, chem: 6 }] },
  lockers: { n: 'Lockers', max: 3, d: ['Secure pouch: 2 stacks survive your death.', '3 stacks.', '4 stacks.', '5 stacks.'], cost: [{ cloth: 8, scrap: 4 }, { cloth: 14, elec: 4 }, { cloth: 20, elec: 10 }] },
  infirmary: { n: 'Infirmary', max: 3, d: ['A cot.', '+10 max health.', '+20 max health.', '+30 max health.'], cost: [{ cloth: 6, chem: 3 }, { cloth: 10, chem: 8 }, { chem: 16, elec: 6 }] },
  workshop: { n: 'Workshop', max: 3, d: ['A vice and a file: basic recipes.', 'Tier 1 recipes.', 'Tier 2 recipes.', 'Tier 3 recipes.'], cost: [{ scrap: 10 }, { scrap: 18, elec: 8 }, { scrap: 28, elec: 14, chem: 8 }] },
  watch: { n: 'Watchtower', max: 2, d: ['Nobody is watching.', 'Events and the high-value cache are marked on your compass.', 'Gunfire within 150 m is marked on your compass.'], cost: [{ elec: 8, scrap: 6 }, { elec: 18, scrap: 12 }] },
  quarters: { n: 'Quartermaster', max: 2, d: ['Free kit: a pistol and two magazines.', 'Free kit adds bandages and a Rattler.', 'Free kit is an SMG, bandages, a Rattler and a smoke canister.'], cost: [{ cloth: 8, scrap: 8 }, { cloth: 16, scrap: 16, elec: 8 }] },
  // alien tech: built from what the raid bosses drop
  lance: { n: 'Heat Lance', alien: true, max: 2, d: ['Lead and luck.', 'Rounds tipped with lens glass: +20% damage to machines.', '+40% damage to machines.'], cost: [{ lens: 1, elec: 8 }, { lens: 2, shard: 6, elec: 14 }] },
  shroud: { n: 'Lattice Shroud', alien: true, max: 2, d: ['Nothing between you and the glow.', 'Woven into every coat: machine radiation does 35% less.', '70% less.'], cost: [{ heart: 1, cloth: 10 }, { heart: 2, shard: 6, cloth: 18 }] },
  harness: { n: 'Grav Harness', alien: true, max: 2, d: ['Your own two legs.', 'A coil on the pack frame: +3 pack slots.', '+6 pack slots.'], cost: [{ coil: 1, scrap: 12 }, { coil: 2, shard: 6, scrap: 24 }] },
};
// Personal bunk: cosmetic, kept across seasons, seen by anyone standing in your HQ.
export const ROOM = {
  banner: ['#b8433a', '#3f6fb0', '#4f9a57', '#c9a24a', '#7d5ab5', '#d8d8d8', '#2b2b2b', '#d06a2c'],
  light: ['#ffd9a0', '#9fd8ff', '#ff8f6b', '#b9ff9f', '#e0b3ff'],
  kit: ['Bare', 'Scavenger', 'Soldier', 'Tinkerer', 'Gardener'],
};
// Raid contracts: two per squad per raid, picked from the match seed.
export const CONTRACTS = [
  { id: 'haul', text: 'Bank goods worth {n} rations at your HQ', n: [300, 450, 600], reward: { a556: 30, bandage: 2 }, pts: 150 },
  { id: 'scav', text: 'Put down {n} Scavengers', n: [3, 5, 7], reward: { a9: 40, medkit: 1 }, pts: 120 },
  { id: 'free', text: 'Free {n} people from a collector\'s baskets', n: [2, 3, 4], reward: { emp: 1, smoke: 2 }, pts: 200 },
  { id: 'drone', text: 'Shoot down {n} Lantern probes', n: [2, 3, 3], reward: { elec: 6, decoy: 2 }, pts: 100 },
  { id: 'cache', text: 'Carry the marked cache back to your HQ', n: [1, 1, 1], reward: { a308: 12, stim: 1 }, pts: 260 },
  { id: 'tripod', text: 'Bring down a Tripod', n: [1, 1, 1], reward: { a50: 4, emp: 1, medkit: 1 }, pts: 400 },
  { id: 'machine', text: 'Destroy {n} of the Tripods\' helper machines', n: [2, 2, 3], reward: { mask: 2, elec: 6, a556: 30 }, pts: 180 },
];
export function contractsFor(seed, slot) { let s = (seed * 2654435761 + slot * 40503 + 17) >>> 0; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); const a = Math.floor(r() * CONTRACTS.length); let b = Math.floor(r() * (CONTRACTS.length - 1)); if (b >= a) b++; return [a, b].map((i) => { const c = CONTRACTS[i]; const n = c.n[Math.floor(r() * c.n.length)]; return { ...c, n, text: c.text.replace('{n}', n) }; }); }
export const FREE_KITS = [
  { w: ['pistol'], bag: [['a9', 24]] },
  { w: ['pistol'], bag: [['a9', 24], ['bandage', 2], ['decoy', 1]] },
  { w: ['smg'], bag: [['a9', 60], ['bandage', 2], ['decoy', 1], ['smoke', 1]] },
];
// Pacific-time day and season keys (the HQ rotation turns over at midnight PT)
export function ptDay(now = Date.now()) { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now)); } catch (e) { return new Date(now - 8 * 3600000).toISOString().slice(0, 10); } }
export const seasonOf = (day) => day.slice(0, 7);

// Raid bosses: Tripod variants that walk in late, are marked for everyone, and drop alien tech for the HQ.
export const BOSSES = {
  colossus: { n: 'The Colossus', type: 'pyre', k: 1.5, hp: 7000, drop: 'lens', tint: 0x9a3a22, eye: 0xff5a2a, line: 'A Pyre half again the size. Its ray burns wider and longer.' },
  reaper: { n: 'The Reaper', type: 'gleaner', k: 1.3, hp: 5600, drop: 'coil', tint: 0x3d2a66, eye: 0xb48cff, line: 'A collector that does not tire. It reaches further and grips harder.' },
  stormwalker: { n: 'The Stormwalker', type: 'pyre', k: 1.25, hp: 6000, drop: 'heart', tint: 0x1f5a4a, eye: 0x58ffb0, rad: 2.4, line: 'It glows. The ground is poison for thirty metres around it.' },
};
export const BOSS_KEYS = Object.keys(BOSSES);

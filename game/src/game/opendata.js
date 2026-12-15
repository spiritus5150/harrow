// Open-world mode: plain data shared by the client and the game server (no rendering imports here).
export const OPEN_MAPS = {
  suburb: { n: 'Ashgrove', sub: 'Suburb · half a kilometre of dead streets', level: 'ow_suburb', live: true, rank: 1, xp: 1 },
  forest: { n: 'Hollow Pines', sub: 'Forest · logging roads under the trees', level: 'ow_forest', live: true, rank: 3, xp: 1.25 },
  mountain: { n: 'Kestrel Ridge', sub: 'Mountain · a quarry town above the snow line', level: 'ow_mountain', live: true, rank: 6, xp: 1.5 },
};
export const HQ_NAMES = ['North Gate', 'East Yard', 'South Works', 'West Depot'];
export const SQUAD_MAX = 4, MATCH_SQUADS = 4, MATCH_TIME = 25 * 60, JOIN_CUTOFF = 7 * 60;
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

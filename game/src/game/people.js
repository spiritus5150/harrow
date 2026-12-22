// The people of the Burrow: survivors freed from collector baskets, what they bring, what they ask for,
// the standing of the Magpies, and the day's contract.
import { LEVELS, MISSIONS } from './story.js';

const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// Residents arrive in this order as the count of people you have freed grows.
export const RESIDENTS = [
  { id: 'ines', n: 'Ines Varga', role: 'District nurse', at: 1, perk: { healMul: 0.75 }, text: 'Bandaging and treating wounds is a quarter faster.', side: 's_pharma',
    voice: ['Ines Varga — the first night down', 'It did not hurt. That is what I cannot forgive. The arm closed and I thought: oh. And then I was standing in a row and I was happy to stand. I counted the heads in front of me to stay myself. Forty-one. I counted them all night.'] },
  { id: 'bram', n: 'Bram Holt', role: 'Motor mechanic', at: 2, perk: { freeDecoy: 1 }, text: 'He winds you a Rattler before every climb.',
    voice: ['Bram Holt — at the bench', 'Three in my basket. Me, a lad, an old woman. The lad kept saying his own name. Over and over, like winding a watch. I asked him why and he said: because it is getting quieter in here. He pointed at his head.'] },
  { id: 'adeyemi', n: 'Mrs Adeyemi', role: 'Allotment keeper', at: 3, perk: { foodLess: 1 }, text: 'Her beds feed the Burrow: one less ration eaten each day.', side: 's_seed',
    voice: ['Mrs Adeyemi — among the mushroom beds', 'It showed me my garden. Every bed, every season, back to the year we moved in. It went through me like someone turning the pages of an album. And each page it turned, I had a little less of. I can\'t remember what I grew in 1998 now. It can.'] },
  { id: 'pell', n: 'Pell', role: 'Lookout, eleven years old', at: 4, perk: { attnMul: 0.85 }, text: 'He watches the stairwell and whistles the all-clear: the street wakes 15% slower.',
    voice: ['Pell — on the stairs', 'They don\'t look at you like you look at a rabbit. They look at you like you look at a book you\'re going to read later.'] },
  { id: 'maud', n: 'Sister Maud', role: 'Left the Choir', at: 6, perk: { probeMul: 0.8 }, text: 'She taught you the stillness the Choir practise: probe cameras find you 20% slower.',
    voice: ['Sister Maud — a confession', 'We told the people it was heaven. I believed it until I was in the row myself. It is not heaven and it is not slaughter. It is a library. They are copying us out, one life at a time, and the copy is what they keep. What is left standing in the pens afterwards is the binding.'] },
  { id: 'aubrey', n: 'Corporal Aubrey', role: '3rd Rifles, what is left', at: 8, perk: { eyeMul: 1.15 }, text: 'He drilled you on the lens: 15% more damage to an open eye.', side: 's_cache',
    voice: ['Cpl Aubrey — debrief', 'My lieutenant worked out the eye. I worked out the baskets: the latch is the weak point, the hinge side, where the ribs meet. Thirty rounds of anything and it lets go. We never used it. By the time we knew, there were four of us.'] },
  { id: 'yan', n: 'Yan', role: 'Locksmith', at: 10, perk: { searchMul: 0.7 }, text: 'Searching containers is 30% faster.',
    voice: ['Yan — over tea', 'People who were in the pens a week know their names. A month, and they know a song. I met a man there who had been standing since Day 5. He was polite. He had no idea who he was. He hummed.'] },
  { id: 'halloran', n: 'Dr Halloran', role: 'Surgeon', at: 13, perk: { hpAdd: 10 }, text: '+10 maximum health.',
    voice: ['Dr Halloran — clinical notes', 'No trauma, no malnutrition: the pens feed them, somehow. The damage is retrograde memory loss, progressive, oldest memories last. It is consistent with being read. They take the record and the original wears thin. I don\'t think they know it harms us. I don\'t think they know we are the kind of thing that can be harmed.'] },
  { id: 'tess', n: 'Tess Arkwright', role: 'Signaller', at: 16, perk: { extractAdd: 1.5 }, text: 'She has the hatches rigged with a bell-pull: extraction is 1.5 seconds faster.',
    voice: ['Tess Arkwright — radio room', 'Wren and I slowed a core recording two thousand times. It is voices. Thousands, layered. Every person that machine ever carried, still talking. They aren\'t killing a world. They\'re saving one. I just don\'t think they understand that we were still using it.'] },
  { id: 'marek', n: 'Old Marek', role: 'Trawlerman', at: 20, perk: { waterFree: 1 }, text: 'His condenser keeps the cistern full: the Burrow no longer drinks from your stash.',
    voice: ['Old Marek — to nobody in particular', 'You net a shoal before the storm takes it. That is not cruelty. That is what you do when you love the sea and know the weather. I keep wondering what weather they saw coming.'] },
];
export function residents(S) { const n = S.rescued || 0; return RESIDENTS.filter((r) => n >= r.at); }
export function nextResident(S) { const n = S.rescued || 0; return RESIDENTS.find((r) => n < r.at) || null; }
// everything the residents add up to
export function perks(S) { const p = { healMul: 1, searchMul: 1, attnMul: 1, probeMul: 1, eyeMul: 1, hpAdd: 0, extractAdd: 0, foodLess: 0, freeDecoy: 0, waterFree: 0 }; for (const r of residents(S)) for (const k in r.perk) { if (k.endsWith('Mul')) p[k] *= r.perk[k]; else p[k] += r.perk[k]; } return p; }

// Requests: side missions residents ask for. Same shape as story missions.
export const SIDE = [
  { id: 's_pharma', side: 'ines', chapter: 1, level: 'marlow', name: 'Ines\'s Round', time: 780, gleaners: 1,
    brief: 'Ines kept a locked dispensary cupboard at each end of her round. Three of them should still be sealed.\n\nShe has drawn you a map on the back of a prescription pad. Her hands shook a little, drawing it.',
    steps: [{ type: 'collect', item: 'q_pharma', n: 3, kind: 'medical', text: 'Empty Ines\'s dispensary cupboards' }],
    radio: { start: [['odile', 'White cabinets, red cross. Ines says the bottom shelf, behind the dressings.']], step: [[['odile', 'That\'s her whole round. Come home.']]] },
    reward: { medkit: 2, meds_rx: 2, bandage: 4 }, money: 180, outro: [['odile', 'She\'s already sorting it. First time I\'ve seen her smile.']] },
  { id: 's_seed', side: 'adeyemi', chapter: 1, level: 'marlow', name: 'Next Year', time: 780, gleaners: 1,
    brief: 'Mrs Adeyemi left three tins of seed in garden sheds and garages along the Heights: beans, squash, potatoes for chitting.\n\n"Everything you bring me now is something you do not have to carry down later," she says.',
    steps: [{ type: 'collect', item: 'q_seed', n: 3, kind: 'tool', text: 'Find Mrs Adeyemi\'s seed tins in tool chests' }],
    radio: { start: [['odile', 'Tool chests. Sheds and garages. Do not eat the beans.']], step: [[['odile', 'All three. She will have them in the dark by tonight.']]] },
    reward: { food: 8, water: 4 }, money: 160, outro: [['odile', 'Next year. Listen to us. Planning for next year.']] },
  { id: 's_cache', side: 'aubrey', chapter: 2, level: 'kessler', name: 'Aubrey\'s Cache', time: 900, gleaners: 1,
    brief: 'Before his section was overrun, Aubrey soldered two ammunition tins shut and left them in military cases at Kessler Yard.\n\nHeavy-calibre, armour piercing. The only bullet a Tripod notices.',
    steps: [{ type: 'collect', item: 'q_cache', n: 2, kind: 'weapon', text: 'Recover Aubrey\'s ammunition tins from military cases' }],
    radio: { start: [['wren', 'He says green cases with a white stripe. He says he is sorry he cannot carry them himself.']], step: [[['wren', 'Both tins. He is standing at the hatch like a dog at a window.']]] },
    reward: { a50: 6, a308: 20, emp: 1 }, money: 320, outro: [['wren', 'He cut the solder with his teeth, I swear. They are yours, he says. He says: for the eye.']] },
];

// ---------------------------------------------------------------- Dace and the Magpies
export const REP_MIN = -5, REP_MAX = 5;
export function rep(S) { return Math.max(REP_MIN, Math.min(REP_MAX, (S.rep && S.rep.magpie) || 0)); }
export function repWord(r) { return r >= 3 ? 'Owed a debt' : r >= 1 ? 'On nodding terms' : r <= -3 ? 'Blood between you' : r <= -1 ? 'Watched' : 'Strangers'; }
export const DACE_LINES = {
  good: ['Mole. You\'re square with us.', 'That\'s the one who opened the basket. Guns down.', 'Burrow. Walk easy.'],
  neutral: ['I know your face, mole.', 'The Burrow\'s runner. Keep walking.'],
  bad: ['That\'s the one. I counted who didn\'t come home.', 'You\'ve got a short memory, mole. We don\'t.'],
};

// ---------------------------------------------------------------- the day's contract
const MODS = {
  night: { n: 'Blackout', d: 'No moon. You see less — so do the crews.', def: { env: 'night' } },
  double: { n: 'Two Baskets', d: 'A second Gleaner is working the district.', gleaners: 2 },
  silent: { n: 'Dead Wire', d: 'The radio room is dark: no voices, and no hatches marked until the sweep is close.', silent: true },
  fog: { n: 'Fog Bank', d: 'Thick fog. Nothing sees far, in either direction.', weather: 'fog' },
  rain: { n: 'Downpour', d: 'Hard rain. Your noise carries half as far.', weather: 'rain' },
  short: { n: 'Short Fuse', d: 'The sweep comes in eight minutes.', time: 480 },
  awake: { n: 'Restless', d: 'The street is already stirring when you climb.', attention: 45 },
  crews: { n: 'Crowded', d: 'Every crew in the city had the same idea.', rivalBoost: 2 },
};
const DAILY_LEVELS = ['marlow', 'kessler', 'saltmarsh', 'cradle'];
export function dayNumber(now = Date.now()) { return Math.floor(now / 86400000); }
export function dailyLevels(S) { const out = []; if (S.done.m2) out.push('marlow'); if (S.done.m3) out.push('kessler'); if (S.done.m6) out.push('saltmarsh'); if (S.done.m9) out.push('cradle'); return out; }
// deterministic for a given day and district, so a co-op partner can rebuild the same contract from its id
export function dailyFor(day, level) {
  if (!DAILY_LEVELS.includes(level) || !(day > 0)) return null; const lv = LEVELS[level]; const r = mulberry(day * 7919 + DAILY_LEVELS.indexOf(level) * 131);
  const tier = DAILY_LEVELS.indexOf(level); const keys = Object.keys(MODS); const mk = keys[Math.floor(r() * keys.length)], mod = MODS[mk];
  const kinds = ['haul', 'drone', 'free', 'listener', 'censer']; const kind = kinds[Math.floor(r() * kinds.length)]; let step, what;
  if (kind === 'haul') { const v = 260 + tier * 140 + Math.floor(r() * 4) * 40; step = { type: 'haul', value: v, text: `Carry out goods worth ${v} rations` }; what = `Odile needs trade goods. Fill your pack with ${v} rations' worth of anything and bring it home.`; }
  else if (kind === 'drone') { const n = 2 + (tier > 1 ? 1 : 0); step = { type: 'kill', what: 'drone', n, text: 'Shoot down Lantern probes' }; what = `Wren wants the Lanterns thinned out before the next supply run. Bring down ${n}.`; }
  else if (kind === 'listener') { step = { type: 'kill', what: 'listener', n: 2, text: 'Silence the Listeners' }; what = 'Wren says the machines have hung Listeners over the district: tethered things with no eye that hear every footfall. Crouch in close, or throw a Rattler to deafen them, and bring down two.'; }
  else if (kind === 'censer') { step = { type: 'kill', what: 'censer', n: 1, text: 'Destroy the Censer' }; what = 'A Censer is working the district: the carriage that throws the black smoke. Find it and break it. If the smoke comes down, climb. Take a mask.'; }
  else { step = { type: 'free', n: 2, text: 'Free people from a Gleaner\'s baskets' }; what = 'A Gleaner was seen walking the district with full baskets. Blind it with an EMP or break the cage latch with gunfire. Two people, at least.'; }
  const pool = [['a9', 30], ['a556', 30], ['bandage', 3], ['medkit', 1], ['decoy', 2], ['smoke', 2], ['flare', 2], ['food', 4], ['stim', 1], ['elec', 4], ['a308', 10]]; const rw = {}; for (let i = 0; i < 2; i++) { const [k, n] = pool[Math.floor(r() * pool.length)]; rw[k] = (rw[k] || 0) + n; }
  const m = { id: `daily_${day}_${level}`, daily: true, mod: mk, chapter: tier < 1 ? 1 : tier < 2 ? 2 : tier < 3 ? 3 : 4, level, name: 'Contract — ' + mod.n, time: mod.time || 840,
    brief: `${what}\n\nTODAY'S CONDITION — ${mod.n.toUpperCase()}: ${mod.d}\n\nOne contract a day. It pays once.`, steps: [step], reward: rw, money: 140 + tier * 90, outro: [],
    gleaners: Math.max(mod.gleaners || 1, kind === 'free' ? 1 : 0), minCaught: kind === 'free' ? 3 : 0, weather: mod.weather, silent: !!mod.silent, attention: mod.attention || 0, rivalBoost: mod.rivalBoost || 0,
    def: { ...(mod.def || {}), ...(kind === 'drone' ? { drones: Math.max(lv.drones, step.n + 1) } : {}) }, aliens: kind === 'listener' ? { listener: 3 } : kind === 'censer' ? { censer: 1 } : undefined,
    radio: mod.silent ? null : { start: [['odile', 'Contract work. Do the job, come home, get paid. Nothing clever.']] } };
  return m;
}
export function dailyMission(S, now = Date.now()) { const lv = dailyLevels(S); if (!lv.length) return null; const day = dayNumber(now); const r = mulberry(day * 31 + 7); return dailyFor(day, lv[Math.floor(r() * lv.length)]); }
export function dailyDone(S, m) { return !!(S.daily && S.daily.id === m.id && S.daily.done); }

// any mission a partner might be running, from its id
export function findMission(id) {
  id = String(id || ''); let m = MISSIONS.find((x) => x.id === id && !x.tutorial) || SIDE.find((x) => x.id === id); if (m) return m;
  if (id.startsWith('free_')) { const base = MISSIONS.find((x) => 'free_' + x.level === id); if (base) return { id, chapter: base.chapter, level: base.level, name: 'Free Raid', free: true, time: 900, steps: [], brief: '', reward: {} }; }
  const d = /^daily_(\d{4,6})_([a-z]+)$/.exec(id); if (d) return dailyFor(+d[1], d[2]);
  return null;
}

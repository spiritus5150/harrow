// THE SMALLEST THINGS — the campaign's global text and book-keeping, transcribed from the story bible. Data and tiny pure
// functions only: nothing here imports a game system, so the server, the tests and story.js can all read it.
// Every string may carry co-op tokens ({the runner}, {solo|co-op}) and save numbers ({boarded}, {souls:w}): pass it through
// coopText(str, coop, flags) from ./coop.js on its way to the screen. Mission scripts (campaign/c00.js …) hold their own lines.
import { coopText } from './coop.js';

export const TITLE = 'HARROW';
export const CAMPAIGN = { id: 'smallest', title: 'THE SMALLEST THINGS', tagline: 'They do not hate us. They are clearing a field.' };
export const TAGLINE = CAMPAIGN.tagline;

// ---------------------------------------------------------------- opening cards
// Cards 1–2 play before c00 (the mission begins from them); cards 3–5 after it, then the title: HARROW.
export const INTRO_CARDS = [
  'For ten nights a green star fell, one a night, slow, and on the minute.\n\nThe papers said meteors. The Observatory stopped using the word.',
  'The tenth came down on Marlow Common, half a mile from your door.\n\nYou read gas meters. You knew every cellar on the north side, and nothing else worth knowing.\n\nYou walked out with the neighbours to look at the hole.',
  'Day 12.\n\nEleven of you lived in the cellar of No. 9. Somebody had a cold, and then everybody did.\n\nYou went out for water. When you came back, Alder Close was alight, one house at a time, like lamps being lit.',
  'Day 27.\n\nThe school hall at St Brannock\'s took you in. Ninety people, a soup rota, a cough going round.\n\nYou were out looking for tins the evening it burned.',
  'Day 41.\n\nYou have stopped looking for people. Nobody near you has died in a fortnight. You have not asked yourself why.\n\nYou are down to one tin.',
];
export const INTRO = { before: [0, 1], after: [2, 3, 4], title: TITLE }; // indices into INTRO_CARDS, either side of c00

// ---------------------------------------------------------------- chapters (acts)
// Same shape as story.js CHAPTERS ({ n, t, d }: MISSIONS[i].chapter is an index into this), plus the missions of each act.
// c15 (Epilogue) and c15b (the alternate) have no chapter card of their own in the bible: they sit under Act V.
export const CHAPTERS = [
  { n: 'Prologue', t: 'PUNCTUAL', d: 'They kept better time than we did.', missions: ['c00'] },
  { n: 'Act I', t: 'SCRAPS', d: 'Sixty-one people. One staircase to the sky.', missions: ['c01', 'c02', 'c03'] },
  { n: 'Act II', t: 'THE CHOOSING', d: 'The fire for some. The basket for others. Nobody could say why.', missions: ['c04', 'c05', 'c06'] },
  { n: 'Act III', t: 'THE HOUSE BY THE PIT', d: 'Somebody has to have watched.', missions: ['c07', 'c08', 'c09', 'c10'] },
  { n: 'Act IV', t: 'THE HARROW', d: 'He does not hate the field.', missions: ['c11', 'c12'] },
  { n: 'Act V', t: 'THE SMALLEST THINGS', d: 'No fever. No cough. It was true.', missions: ['c13', 'c14', 'c15', 'c15b'] },
];

// ---------------------------------------------------------------- missions, in order
// id, title, chapter (index into CHAPTERS), day shown, the last day it covers, days that pass, a target length in minutes,
// the bible's place and a hint at the LEVELS id (the levels engineer owns the real one), whether the shelter is entered
// afterwards, and the gate: `needs` = a flag a hub scene must have set before DEPART opens; `when` = offered at all.
const NOT_NORTH = { flag: 'path', ne: 'north' }, NORTH = { flag: 'path', eq: 'north' };
export const MISSION_ORDER = [
  { id: 'c00', title: 'Punctual', chapter: 0, day: 0, dayEnd: 1, days: 1, min: 9, place: 'Alder Close', level: 'heath', hub: false },
  { id: 'c01', title: 'Tins', chapter: 1, day: 41, dayEnd: 41, days: 2, min: 11, place: 'Marlow Heights', level: 'marlow', hub: true },
  { id: 'c02', title: 'The List', chapter: 1, day: 43, dayEnd: 43, days: 3, min: 11, place: 'Marlow Heights', level: 'marlow', hub: true },
  { id: 'c03', title: 'Low Ground', chapter: 1, day: 46, dayEnd: 46, days: 3, min: 10, place: 'Kessler Yard', level: 'kessler', hub: true },
  { id: 'c04', title: 'Pest House', chapter: 2, day: 49, dayEnd: 49, days: 3, min: 12, place: 'Marlow Heights', level: 'marlow', hub: true },
  { id: 'c05', title: 'Six Rounds', chapter: 2, day: 52, dayEnd: 52, days: 3, min: 12, place: 'Kessler Yard', level: 'kessler', hub: true },
  { id: 'c06', title: 'The Last Boats', chapter: 2, day: 55, dayEnd: 55, days: 3, min: 12, place: 'Saltmarsh', level: 'harbour', hub: true, needs: 'boats' },
  { id: 'c07', title: 'White Weed', chapter: 3, day: 58, dayEnd: 58, days: 0, min: 11, place: 'Hollin Weir', level: 'weir', hub: false },
  { id: 'c08', title: 'The House by the Pit', chapter: 3, day: 58, dayEnd: 66, days: 8, min: 13, place: 'Mill Row', level: 'ruinhouse', hub: false },
  { id: 'c09', title: 'Quarantine', chapter: 3, day: 66, dayEnd: 72, days: 7, min: 11, place: 'The Pens', level: 'pensworks', hub: false },
  { id: 'c10', title: 'What Follows You', chapter: 3, day: 73, dayEnd: 73, days: 2, min: 12, place: 'Marlow Heights', level: 'marlow_burning', hub: true },
  { id: 'c11', title: 'A Race of Hard Men', chapter: 4, day: 75, dayEnd: 75, days: 2, min: 13, place: 'Kessler Yard', level: 'kessler', hub: true, needs: 'told' },
  { id: 'c12', title: 'The Harrow', chapter: 4, day: 77, dayEnd: 77, days: 2, min: 13, place: 'Long Acre', level: 'longacre', hub: true },
  { id: 'c13', title: 'Clean Hands', chapter: 5, day: 79, dayEnd: 79, days: 1, min: 13, place: 'The Cradle', level: 'cradle', hub: true },
  { id: 'c14', title: 'Bring Out Your Dead', chapter: 5, day: 80, dayEnd: 90, days: 10, min: 14, place: 'The Cradle', level: 'cradle', hub: false, needs: 'path', when: NOT_NORTH },
  { id: 'c15', title: 'Dead City', chapter: 5, day: 91, dayEnd: 91, days: 1, min: 5, place: 'The Cradle', level: 'cradle_after', hub: false, when: NOT_NORTH, finale: true, epilogue: true },
  { id: 'c15b', title: 'North', chapter: 5, day: 80, dayEnd: 91, days: 11, min: 7, place: 'The coast, north', level: 'northcoast', hub: false, needs: 'path', when: NORTH, finale: true, ending: 'north', alt: true },
];
// THE c15b RULE: on THE LONG ROAD (path = 'north', chosen in the hub after c13) c15b REPLACES both c14 and c15.
export const ALT_RULE = { flag: 'path', eq: 'north', replaces: ['c14', 'c15'], with: 'c15b' };
/** The mission ids this save will play, in order: …c13 then c14, c15 — or, on the long road, …c13 then c15b. Before the choice (path unset) the main line is shown. */
export function missionOrder(flags) { const north = !!flags && flags.path === 'north'; return MISSION_ORDER.filter((m) => (north ? !ALT_RULE.replaces.includes(m.id) : m.id !== ALT_RULE.with)).map((m) => m.id); }
/** The mission after `id` for this save, or null at the end. */
export function nextMission(id, flags) { const o = missionOrder(flags), i = o.indexOf(id); return i >= 0 && i + 1 < o.length ? o[i + 1] : null; }
export const missionById = (id) => MISSION_ORDER.find((m) => m.id === id) || null;

// ---------------------------------------------------------------- speakers
// Every speaker id the bible uses, in story.js's shape ({ n, role, c }). The first seven keep the colours story.js already
// gives them. Unnamed voices have ids too, so a mission script never needs an ad-hoc name.
export const SPEAKERS = {
  odile: { n: 'ODILE', role: 'Quartermaster', c: '#e2b36b' },
  wren: { n: 'WREN', role: 'Radio room', c: '#7fd6e0' },
  tomas: { n: 'TOMAS', role: 'Runner, retired', c: '#b8c4a0' },
  you: { n: 'YOU', role: '', c: '#d8d8d8' },
  magpie: { n: 'DACE', role: 'The Magpies', c: '#c9a24a' },
  sys: { n: '', role: '', c: '#9aa3ad' },
  band: { n: 'LONG-WAVE', role: 'a voice, far off', c: '#8f9a86' },
  // the cast
  dace: { n: 'DACE', role: 'The Magpies', c: '#c9a24a' }, // same voice as `magpie` (the CAST id is dace; lines are spoken as magpie)
  garrick: { n: 'GARRICK', role: 'Sergeant-Major, the Battery', c: '#d08a5c' },
  aubrey: { n: 'CPL AUBREY', role: 'The Battery', c: '#a9b8cc' },
  amias: { n: 'BROTHER AMIAS', role: 'The Choir', c: '#e9e4d4' },
  corin: { n: 'CORIN', role: 'A ringer of the Choir', c: '#cfc6a8' },
  halloran: { n: 'DR HALLORAN', role: 'Surgeon', c: '#8fc9a6' },
  ines: { n: 'INES VARGA', role: 'District nurse', c: '#e3a7a0' },
  pell: { n: 'PELL', role: 'Eleven years old', c: '#f0d27e' },
  linnet: { n: 'HMS LINNET', role: 'Mrs Lascelles, Chair of the Friends', c: '#9fb6da' },
  adeyemi: { n: 'MRS ADEYEMI', role: 'The mushroom beds', c: '#b9a6c9' },
  // the same people before they have a name
  stranger: { n: 'A MAN WITH A RIFLE', role: '', c: '#b8c4a0' }, // Tomas on the roof, c01
  voice: { n: 'A VOICE AT THE CROSSROADS', role: '', c: '#e9e4d4' }, // Amias on the loudhailer, c04
  behind: { n: 'THE MAN BEHIND YOU', role: '', c: '#8fc9a6' }, // Halloran in the row, c09
  // neighbours, crowds, strangers
  henderson: { n: 'MR HENDERSON', role: 'No. 5, Alder Close', c: '#b5ab9a' },
  mrs_henderson: { n: 'MRS HENDERSON', role: 'No. 5, Alder Close', c: '#c4b3ad' },
  child: { n: 'A CHILD', role: '', c: '#d9cfa3' },
  vendor: { n: 'A MAN WITH A TRAY', role: '', c: '#a9a595' },
  neighbour: { n: 'A VOICE', role: '', c: '#a9a595' }, // "Bless you." in the cellar of No. 9
  queue_woman: { n: 'A WOMAN IN THE QUEUE', role: '', c: '#b3aaa0' },
  old_man: { n: 'AN OLD MAN', role: '', c: '#a8a39a' },
  crowd: { n: '', role: '', c: '#a39f96' }, // the exodus road, c06: shouted lines with no name
  woman: { n: 'THE WOMAN ON YOUR RIGHT', role: '', c: '#b3aaa0' }, // Pen Nine, c09
  reaver: { n: 'A REAVER', role: '', c: '#b0685a' },
  offering: { n: 'AN OFFERING', role: '', c: '#d6d2c6' },
};
/** WIRE, in the bible's scripts, is whoever was carried out of the Pens in c09: their speaker id. */
export function wireSpeaker(flags) { return flags && flags.saved === 'halloran' ? 'halloran' : 'wren'; }

// What survivors call the machines: used on the radio, on the HUD marker when one is close, and in pages. kind = the caste.
export const MACHINES = {
  bellman: { n: 'THE BELLMAN', kind: 'gleaner', dies: 'c14' },
  lamplighter: { n: 'THE LAMPLIGHTER', kind: 'pyre', dies: 'c11' },
  orphan: { n: 'THE ORPHAN', kind: 'pyre', dies: 'c08' },
  thresher: { n: 'THE THRESHER', kind: 'colossus', dies: 'c11' }, // or walks in the line in c12 (thresher = 'alive'), and dies with the rest in c14
  salter: { n: 'THE SALTER', kind: 'stormwalker', dies: 'c14' },
  almoner: { n: 'THE ALMONER', kind: 'reaper', dies: 'c14' },
  still: { n: 'THE STILL', kind: 'matriarch', dies: 'c14' },
  harrow: { n: 'THE HARROW', kind: 'line', dies: 'c14' }, // not a machine: five of them walking abreast with the rays down
};

// ---------------------------------------------------------------- loading lines
// story.js's fourteen (each still true in the new fiction) and the bible's four. The game's own voice: tone rule 9 applies
// (no line blames a person for a cough, tells the player to hide one, or reads as health advice).
export const LOADING_NEW = [
  'The cough is only a cold. It is the machines that make it a death sentence.',
  'Bell, then fire. Nobody knows why it is always that way round.',
  'Nobody chooses to cough. Remember that when you see chalk.',
  'Chalk on a door is not a Magpie mark, whatever you have been told.',
];
export const LOADING = [
  'When the birds go up, something tall is walking. Look where they came from.',
  'A dog barking at nothing is barking at something. It hears them first.',
  'The red weed hides you if you crouch in it. It also slows you, and it tells on you when you stand.',
  'White weed is dead weed. It breaks like glass and they hear it three streets off.',
  'Black powder keeps your footprints. Crews read them. Walk round it or be followed.',
  'Smoke lies in the low places. Go up, not down.',
  'They do not hurry. You must.',
  'The far-off cry is not for you. The near one is.',
  'When the sky goes dark early, that is the sweep. Be underground before it.',
  'A bell with nobody to ring it is only the wind. Probably.',
  'Do not look up. If you must look up, do it from a doorway.',
  'Take from the dead first. They would have wanted the Burrow fed.',
  'Every fire you see was not burning an hour ago. Things get worse while you are up there.',
  'Nobody who stayed to watch one of them work has come back to describe it.',
  ...LOADING_NEW,
];

// ---------------------------------------------------------------- long-wave fragments
// Replace story.js FRAGMENTS. Played in order, one every few minutes on the surface (bleak.js keeps the place in the save).
// The tenth is heard only after c15.
export const FRAGMENTS = [
  '…a green star again last night, the ninth. The Observatory will say only that they are not meteors, and that they are punctual.',
  '…the public are asked, most earnestly, to keep back from the edge of the pit, and to refrain from selling refreshments.',
  '…every clock in this building has stopped at twelve past four. If you can hear this, you are hearing it by hand.',
  '…do not go to the stations. Do not go to the river. If you have a cellar — no. Strike that. If you have an attic.',
  '…Bristol reports the same. Where a district has sickness, it is burned. We cannot tell you to hide it. We cannot tell you to report it. We have no advice.',
  '…they are taking people alive. Not all. They choose. We do not yet know what the choosing is for.',
  '…a woman in Oslo, reading names. She has been reading for six days. She says she will stop when she reaches her own.',
  '…Marlow calling. We are sixty-one, we are under the line, and we answer at dusk. If the weed where you are has begun to go white, tell us. Tell everyone.',
  '…one of them has been calling since Tuesday and nothing answers. If anyone knows what that means — no. If anyone knows what we should hope it means.',
];
export const FRAGMENT_LAST = { after: 'c15', t: '…to any station. The machines at Marlow are down. I am going to tell you how. It will take a while. There are a lot of names.' };
/** The fragments this save can hear: the nine, and the tenth once c15 is done. `done` is save.data.done. */
export function fragments(done) { return done && done[FRAGMENT_LAST.after] ? FRAGMENTS.concat(FRAGMENT_LAST.t) : FRAGMENTS.slice(); }
// In the campaign each is heard once, in this order, and not before the night it belongs to: [fragment, first mission].
// (Played round and round they would have the pit still selling refreshments on Day 70.)
export const FRAGMENT_NIGHTS = [[0, 'c01'], [1, 'c01'], [2, 'c02'], [7, 'c02'], [3, 'c03'], [4, 'c04'], [5, 'c04'], [6, 'c05'], [8, 'c11']];
/** The next long-wave line on campaign mission `id` after `n` have been heard, or null if the next one is not due yet. */
export function campaignFragment(id, n) { const e = FRAGMENT_NIGHTS[n | 0]; return e && String(id).slice(0, 3) >= e[1] ? FRAGMENTS[e[0]] : null; }

// ---------------------------------------------------------------- existing text the new fiction replaces
// people.js RESIDENTS[i].voice[1] by resident id (the old voices describe the "copying" fiction). The headings (voice[0])
// and the perks stay. Old Marek has no new voice in the bible: his old one does not mention the copying and is kept.
export const RESIDENT_VOICES = {
  ines: 'It\'s a cold. I\'ve nursed two hundred. They get up on the seventh day. I don\'t understand why it\'s worth a street.',
  bram: 'Three in my basket. It looked in all our mouths. I\'ve had dentists with a worse manner.',
  adeyemi: 'Ten days stood in a row. I thought about my beds. I planted the whole allotment in my head, twice.',
  pell: 'They don\'t look at you like you look at a rabbit. They look at you like Mum looks at a thermometer.',
  maud: 'We told people it was heaven. It\'s a waiting room. I\'ve worked in waiting rooms. I know one.',
  aubrey: 'The latch is the weak point, the hinge side. Thirty rounds of anything. By the time we knew, there were four of us.',
  yan: 'A man in my row coughed on the ninth day. The ninth. He nearly had it done.',
  halloran: 'No trauma. No malnutrition. They feed their stock well. That ought to have told us what we were.',
  tess: 'I counted the flyer\'s round. Fifty-five seconds. You can do a great deal in fifty-five seconds if you\'ve nothing to carry.',
};
// story.js PEN.radio.start: the three thoughts on waking in the free-play Pens (taken alive in any mission but c09).
export const PEN_START = [
  ['you', 'Standing. I\'m standing in a row. The air is sweet.'],
  ['you', 'Hundreds. Eyes open. Nobody hurt. Somebody down the row is trying not to cough.'],
  ['you', 'My pack\'s in a heap past the rows. Find a drain before the flyer comes back round.'],
];
// tips.js: lessons are spoken by Tomas until c06 is done, then by Wren (the existing `noTomas` switch on a mission def).
export const TIPS_VOICE = { until: 'c06', before: 'tomas', after: 'wren' };
/** tips.js MANUAL, the row 'The Burrow': "…feeds sixty-one people" stays true until it isn't, so it reads SOULS. */
export function manualBurrow(souls) { const n = typeof souls === 'number' && isFinite(souls) ? Math.max(0, Math.round(souls)) : 61; return 'Story. What you bring down feeds ' + coopText('{n:w}', false, { n }) + ' people. The Workshop makes kit, the Infirmary makes you harder to kill, the Mushroom Beds feed the Burrow, the Radio Room marks hatches and machines on your compass. Odile insures what you carry up, for a share of its worth.'; }

// ---------------------------------------------------------------- save flags
/**
 * Every campaign flag (camp.flags.<name>; the bible writes save.<name>).
 * @typedef {object} FlagDef
 * @property {'bool'|'number'|'enum'} type
 * @property {*} def  value before it is set (null = not decided yet: conditions must treat it as "no")
 * @property {string[]} [values]  for enums
 * @property {number[]} [range]  for numbers: [min, max] once set
 * @property {string} set  where it is written
 * @property {string} read  where it is read
 * @property {boolean} [live]  not stored: derived each time it is read
 * @property {number} [fallback]  what text uses if a card needs the number and the save does not have it
 */
/** @type {Object<string, FlagDef>} */
export const FLAGS = {
  tookStencil: { type: 'bool', def: false, set: 'c01: taking a tin from the crate stencilled MARLOW LINE · 14', read: 'c06 quay gate (which of Tomas\'s two lines)' },
  bale: { type: 'bool', def: false, set: 'c03: the bale of respirator cloth reached the hatch', read: 'c03 reward (masks ×6 not ×3) and debrief; hub: the mask recipe is free' },
  vargas: { type: 'bool', def: null, set: 'c04 CHOICE 1 (true: "Get your coats. Stay behind me." / false: "The Burrow is full.")', read: 'fever deaths after c04 (3 not 5); hub (Ines, Pell); c08 Day 8 line; c10 (+3 from the stair, the gate line); c12 stretcher name; P14; trust; ending card 5' },
  boats: { type: 'enum', def: null, values: ['children', 'sick', 'strong'], set: 'hub after c05: THE BOAT LIST (CHOICE 2)', read: 'c06 column; c10 numbers and pace; trust; ending card 4' },
  boarded: { type: 'number', def: null, range: [14, 20], fallback: 14, set: 'c06: how many of the twenty reached the gangway', read: 'c06 outro; P21; SOULS; ending card 4' },
  saved: { type: 'enum', def: null, values: ['wren', 'halloran'], set: 'c09 CHOICE 3: the one carried to the grate', read: 'WIRE voice c10–c13; the map; c13 Corin; c14 Part D; P35 given or found; P48; c15 radio; ending card 6' },
  souls: { type: 'number', def: 62, range: [0, 99], set: 'the board (hub helpers); c10, c12, c13 write the survivors', read: 'board; column size; c12 column' },
  rations: { type: 'number', def: 9, range: [0, 999], set: 'every extraction; c12 sacks (+1.5 days each); c13 cases (+2.5 days each)', read: 'board' },
  count: { type: 'number', def: null, range: [0, 9408], set: 'after each mission from c02 (NUMBERS); c09 and c14 show it on the HUD', read: 'board (null = "Wren is working on it")' },
  told: { type: 'bool', def: null, set: 'hub after c10: THE MAP (CHOICE 4)', read: 'hub (six gone: SOULS −6); c11 Garrick\'s line; the Battery\'s three deaths if false; c12 and c13 hub scenes; unlocks "Together"' },
  battery: { type: 'number', def: null, range: [0, 10], set: 'c11: riflemen alive after the Thresher; −3 by c13 if told is false', read: 'c12 bridge fight; the board\'s second line THE BATTERY' },
  thresher: { type: 'enum', def: null, values: ['dead', 'alive'], set: 'c11: \'alive\' if the player retreats to the culvert, \'dead\' if it falls', read: 'c12 skyline (the Thresher is one of the five if alive)' },
  c12pct: { type: 'number', def: null, range: [60, 100], set: 'c12: per cent of the column through the foot tunnel', read: 'trust (≥ 85)' },
  crypt: { type: 'number', def: 0, range: [0, 9], set: 'c13: strangers freed from the crypt of St Brannock\'s', read: 'SOULS (+1 each); trust (≥ 3); c13 debrief' },
  amias: { type: 'enum', def: null, values: ['exposed', 'spared', 'killed'], set: 'c13, the vestry (ring the bell / leave him to it / the knife)', read: 'c13 cordon; c14 kerbs; ending card 8' },
  choirKilled: { type: 'bool', def: false, set: 'c13: a coat taken by the knife at the door', read: 'c13: the cordon turns to a search after three minutes' },
  path: { type: 'enum', def: null, values: ['alone', 'column', 'north'], set: 'hub after c13: THE LAST ROAD (CHOICE 5)', read: 'c14 variant or c15b (MISSION_ORDER); endings' },
  column: { type: 'number', def: 0, range: [0, 99], fallback: 12, set: 'hub after c13: columnSize(flags) when path = \'column\'; 0 alone', read: 'c14; ending II card 11' },
  freed: { type: 'number', def: null, range: [60, 450], fallback: 60, set: 'c14 Part D: pens opened × 130 + 60 (the larder)', read: 'ending card 3' },
  truce: { type: 'bool', def: false, live: true, set: 'not stored: Magpie standing ≥ 0, mirrored into camp.flags.truce whenever it is read', read: 'c07 parley; c09 grate; c10 kit; c14 Part D (Pen Six); hub (Dace at the Culvert); trust; ending card 7' },
};
export const FLAG_NAMES = Object.keys(FLAGS);
/** Flags as they stand before anything is decided: { tookStencil: false, vargas: null, souls: 62, … }. */
export function flagDefaults() { const o = {}; for (const k of FLAG_NAMES) o[k] = FLAGS[k].def; return o; }

/** trust (derived, 0–5) = vargas + boats='children' + truce + crypt ≥ 3 + c12pct ≥ 85. (`told` is required separately.) */
export function trust(flags) { const f = flags || {}; return (f.vargas === true ? 1 : 0) + (f.boats === 'children' ? 1 : 0) + (f.truce ? 1 : 0) + ((+f.crypt || 0) >= 3 ? 1 : 0) + ((+f.c12pct || 0) >= 85 ? 1 : 0); }
export const TRUST_NEEDED = 3;
/**
 * How many walk with you if "Together." is chosen (save.column). Told and trust ≥ 3: every adult who has had the cough
 * (souls minus the c13 strangers, minus the children: about three-quarters). Otherwise twelve ("Eleven. And me."), or all
 * the adults if there are fewer. No child walks. Not told: nobody was asked.
 */
export function columnSize(flags) { const f = flags || {}; if (!f.told) return 0; const adults = Math.max(0, Math.round(((+f.souls || 0) - (+f.crypt || 0)) * 0.75)); return trust(f) >= TRUST_NEEDED ? adults : Math.min(12, adults); }

// ---------------------------------------------------------------- canonical numbers
// SOULS · RATIONS (days) · THE COUNT on the board after each mission. 'hauled' = whatever was carried down, converted.
// c07–c09 have no board (no return to the hub): the stores end on Day 64 while you are away.
export const NUMBERS = {
  start: { day: 41, souls: 62, rations: 9, count: null }, // the board when the hub first opens, after c01
  after: {
    c01: { souls: 62, rations: 9, count: null, note: 'THE COUNT is blank: "Wren is working on it".' },
    c02: { souls: 62, rations: 'hauled', count: 9384, heard: 9408, note: '9,408 is said in the mission; it has dropped twice by the outro.' },
    c03: { souls: 62, rations: 'hauled', count: 9108 },
    c04: { souls: { vargas: 63, refused: 57 }, rations: 'hauled', count: 8652, note: 'Taken in: 66, then the fever takes three (Ines is nursing). Refused: 62, then the fever takes five.' },
    c05: { souls: 'unchanged', rations: 'hauled', count: 7980 },
    c06: { souls: { vargas: 42, refused: 36 }, rations: 'hauled', count: 7104, note: 'Minus the twenty boat places (the boarded are AT SEA; the lost are named) and Tomas.' },
    c07: { souls: null, rations: null, count: null, note: 'No board.' },
    c08: { souls: null, rations: null, count: null, note: 'No board. The Burrow eats the last of the stores on Day 64.' },
    c09: { souls: null, rations: null, count: 2004, seen: [2016, 2004], note: 'No board. The count is seen on the HUD from the gallery: 2,016, then 2,004 as a row of twelve crosses the lip.' },
    c10: { souls: [14, 35], rations: 'the Battery\'s stores', count: 1932, note: 'Out of the stair (28 children / 30 sick / 22 strong, +3 with the Vargas), minus escort losses, plus you and the one you carried. Told: −6 at the next visit.' },
    c11: { souls: 'unchanged', rations: 'hauled', count: 1704, battery: [0, 10], note: 'THE BATTERY joins the board as a second line.' },
    c12: { souls: 'at least 60% of the Burrow and of the Battery', rations: '+1.5 days for each sack carried', count: 900 },
    c13: { souls: '+ crypt (0–9)', rations: '2.5 days a case (4 cases = 10)', count: 408, note: 'Not told: THE BATTERY −3.' },
    c14: { souls: null, rations: null, count: 0, seen: [12, 0], note: '12, then one off for each person over the lip: 0 on Day 90.' },
  },
  // every value the count ever shows, in order (all multiples of twelve)
  countSeq: [9408, 9384, 9108, 8652, 7980, 7104, 2016, 2004, 1932, 1704, 900, 408, 12, 0],
  // THE ONE RULE FOR THE COUNT (do not break it)
  countRule: 'The count falls only when a row of twelve goes up a ramp into the Still. It never moves for the fire, and it does not move when a Gleaner takes someone (they still have ten days to stand). So it always falls in twelves, and every value on the board is a multiple of twelve. The single exception is seen, not boarded: on a ramp it ticks down one for each person who crosses the lip (c09: 2,016 to 2,004; c14: 12 to 0).',
  c10: { stair: { children: 28, sick: 30, strong: 22 }, vargas: 3, before: { vargas: 40, refused: 34 }, escortMin: { children: 18, sick: 18, strong: 12 }, pace: { children: 0.7, sick: 1, strong: 0.6 }, scatter: { children: false, sick: true, strong: true }, plus: 2, toldLeave: 6 },
  c12: { passPct: 60, trustPct: 85, sackDays: 1.5, sacks: 6, stretchers: 3, columnPace: 0.75, pacePerStretcher: 0.08 },
  c13: { caseDays: 2.5, cases: 4, cryptMax: 9, batteryUntold: -3 },
  c14: { perPen: 130, larder: 60, pens: 3 },
  fever: { vargas: 3, refused: 5 },
  rationsZero: 'At zero: two people leave or die before each mission until it is above zero, and Odile says which.',
};
/** THE COUNT on the board once mission `id` is done (null: blank or no board). */
export function countAfter(id) { const a = NUMBERS.after[id]; return a && typeof a.count === 'number' ? a.count : null; }
/** Is n a legal value for the board's count? */
export const countValid = (n) => Number.isInteger(n) && n >= 0 && n % 12 === 0;
/** SOULS after c04 and c06, which the story fixes exactly: { c04, c06 } for this save's Vargas choice. */
export function soulsFixed(flags) { const v = !!flags && flags.vargas === true; return { c04: v ? 63 : 57, c06: v ? 42 : 36 }; }
/** c10: how many come out of the east stair before escort losses. */
export function c10Stair(flags) { const f = flags || {}, n = NUMBERS.c10; return (n.stair[f.boats] || n.stair.sick) + (f.vargas === true ? n.vargas : 0); }
/** c10: SOULS afterwards = those who reached the car park roof, plus you and the one you carried out of the Pens. */
export function c10Souls(arrived) { return Math.max(0, Math.round(+arrived || 0)) + NUMBERS.c10.plus; }
/** c10: how many names Odile has to read: the Burrow as it stood before the smoke, less those who came out. */
export function c10Dead(flags) { const f = flags || {}, n = NUMBERS.c10; return Math.max(0, (f.vargas === true ? n.before.vargas : n.before.refused) - Math.max(0, (+f.souls || 0) - n.plus)); }
/** c14: people who walk out of the Pens (save.freed) for a number of pens opened (0–3). */
export function freedFor(pensOpened) { const n = NUMBERS.c14; return Math.max(0, Math.min(n.pens, Math.round(+pensOpened || 0))) * n.perPen + n.larder; }

// ---------------------------------------------------------------- endings
const flagsOf = (camp) => (camp && typeof camp === 'object' ? (camp.flags && typeof camp.flags === 'object' ? camp.flags : camp) : {});
const numOr = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
const E_BOATS = {
  children: '{boarded} of the Burrow\'s children and their minders reached the Reach in a paddle ferry that had never left the estuary. They are taller now. They are told about a quay.',
  sick: 'The ferry landed {boarded} coughing people on a shingle beach in the Reach. All but two got up on the seventh day. Nothing came to burn them.',
  strong: 'The {boarded} who sailed built walls in the Reach, and kept guns on them. They never sent for the rest. They say they meant to.',
};
const E_VARGAS = {
  taken: 'Pell Varga keeps the watch on the Marlow steps. He has a dog.',
  refused: 'A door on Marlow Heights has two rings of chalk on it and a drawer inside, pulled open. Nobody has painted over the rings.',
};
const E_SAVED = {
  wren: 'Wren read out how it was done, every night, on every band, for a year. Shelters as far as Oslo wrote it down. She began each night with the same name.',
  halloran: 'Dr Halloran\'s method was copied by hand in eleven languages. Wren sat by the set while he read it. She did not speak on the air again. She could tell you the count on any day you named.',
};
const E_TRUCE = {
  friendly: 'The Magpies took the north bank. On the first of each month there is a tin on the Marlow steps. Nobody has ever seen who brings it.',
  hostile: 'The Magpies were not at the Pens. They are still north of the river. They do not trade with Marlow, and they do not forget.',
};
const E_AMIAS = {
  exposed: 'Brother Amias was carried out on his own church door. The Choir did not ring a bell again.',
  spared: 'Brother Amias rang the evening bell at six on the ninetieth day. Nothing came. He rang it for an hour.',
  killed: 'Nobody rang the evening bell at St Brannock\'s. Nobody asked why.',
};
const E_CORIN = 'Corin washed the chalk off four hundred and six doors. It took him the winter.';
const E_CORIN_WREN = { // (the two of them, said after the doors: whichever way Wren lived)
  wren: 'In the spring he knocked at the set-room, with chalk still in the cracks of his hands. Wren let him in.',
  halloran: 'He sits with his sister most evenings. She tells him the number, and he does not ask of what.',
};
const E_BATTERY = 'Garrick walked out of the Pens without his boots, and told the Battery where he had really been on Day 9. Aubrey kept the command. Nobody asked him to give it back.';
const E_REACH = 'North of the river, in the Harrow Reach, some of them still walk. They had been dosed weeks before, from a clean batch.\n\nThat is another story, with guns in it.';
const E_NORTH_ALWAYS = 'North of the river they tell it differently. They say somebody kept a light on the point, and that nobody ever caught cold from a light.';
// the raw text of every ending card, tokens in, for tests and tools (cards() below picks and resolves them)
export const ENDING_TEXT = {
  alone: {
    c1: 'On the ninetieth day every machine in the district came to the Cradle and was dosed from the same draught.\n\nBy dark they were calling to each other, and none of them could answer.',
    c2: 'They died standing, mostly. The weed went white in a week. Crows nested in the hoods that spring.',
    c3: '{freed} people walked out of the Pens. Four from your pen did not. They stood near you, and coughed, and were taken to the ring.\n\nYou did not choose that. You remember where each of them stood.',
    boats: E_BOATS, vargas: E_VARGAS, saved: E_SAVED, truce: E_TRUCE, amias: E_AMIAS, corin: E_CORIN, corinWren: E_CORIN_WREN, battery: E_BATTERY, reach: E_REACH,
    c11: 'Nobody learned {your name}. Wren called you {a runner|the runners}. Odile wrote {the runner}, and then the date.\n\nYou live at the edge of things,{| the two of you,} by your own choice, where you can do no harm. There is a tin on your step most mornings. Some mornings there are two.',
    c12: 'HARROW\n\nThe smallest things did it.\nSomebody had to carry them in.',
  },
  column: {
    c3: '{freed} people walked out of the Pens. In Pen Eleven, row four, nobody coughed for ten days.\n\nEveryone in that row had already had it. They had it from you. It was the only crowd on earth you could not hurt.',
    c11: 'Odile counted {column} into the baskets and {column} out of the belly of the thing, and checked it twice, and wrote it on the back of a door.\n\nIt is the only page of the day-book where the number did not go down.',
    c12: 'You still cannot sleep under a roof with strangers. So the Burrow built you a room of your own, at the end of the platform, with a door.\n\nThey leave it open. People who have had your cough come and sit.',
    c13: 'HARROW\n\nThe smallest things did it.\nThey were carried in together.',
  },
  north: {
    c1: 'On the ninetieth day the count reached nought. Every machine in the district was dosed from a clean draught.\n\nAfter that, a cough was nothing to them.',
    c2: 'They stopped burning the sick. They stopped looking in mouths. The Harrow came through once more, slowly, and did not bother with the rays.',
    c3: 'Odile\'s day-book ends on Day 96. The last entry is a number, and under it: Rations as yesterday.',
    c4: 'People live in the drains now, and under the lines. Quiet people. Dace\'s kind of people. They are not hunted any more. They are not looked at, either.',
    always: E_NORTH_ALWAYS,
    c6: '{You|The two of you} harmed nobody after Day 79. That was the whole of what you set out to do, and you did it.\n\nThere is a lamp on the point at dusk. A farm along the coast road puts a tin on its step.',
    c7: 'HARROW\n\nThe smallest things stayed where they were.\nYou kept them from everyone you could.',
  },
};
// cards 4–10 of endings I and II: boats, the Vargas, Wren or Halloran, the Magpies, the Choir (+ Corin, always), the Battery, the Reach.
// A card whose flag was never set (a save that skipped the choice) is left out rather than guessed.
function sharedCards(f, truce) {
  const out = [];
  if (E_BOATS[f.boats]) out.push(E_BOATS[f.boats]);
  if (f.vargas === true || f.vargas === false) out.push(f.vargas ? E_VARGAS.taken : E_VARGAS.refused);
  if (E_SAVED[f.saved]) out.push(E_SAVED[f.saved]);
  out.push(truce ? E_TRUCE.friendly : E_TRUCE.hostile);
  out.push((E_AMIAS[f.amias] ? E_AMIAS[f.amias] + '\n\n' : '') + E_CORIN + (E_CORIN_WREN[f.saved] ? ' ' + E_CORIN_WREN[f.saved] : ''));
  out.push(E_BATTERY, E_REACH);
  return out;
}
function endingCards(id, camp, coop) {
  const f = flagsOf(camp), T = ENDING_TEXT, truce = !!(f.truce !== undefined && f.truce !== null ? f.truce : camp && camp.truce);
  const co = coop === undefined ? !!((camp && camp.coop) || f.coop) : !!coop;
  const vars = { boarded: numOr(f.boarded, FLAGS.boarded.fallback), freed: numOr(f.freed, FLAGS.freed.fallback), column: numOr(f.column, 0) || FLAGS.column.fallback };
  let c;
  if (id === 'north') c = [T.north.c1, T.north.c2, T.north.c3, T.north.c4, (E_BOATS[f.boats] ? E_BOATS[f.boats] + '\n\n' : '') + T.north.always, T.north.c6, T.north.c7];
  else if (id === 'column') c = [T.alone.c1, T.alone.c2, T.column.c3, ...sharedCards(f, truce), T.column.c11, T.column.c12, T.column.c13];
  else c = [T.alone.c1, T.alone.c2, T.alone.c3, ...sharedCards(f, truce), T.alone.c11, T.alone.c12];
  return c.map((s) => coopText(s, co, vars));
}
// The gallery reads this as story.js ENDINGS ([{ id, n, d, cards }], id = camp.flags.path at the finale). `key` is the
// campaign's own name for each; cards(camp, coop) takes camp(save) (or bare flags) and returns the finished cards.
export const ENDINGS = [
  { id: 'alone', key: 'smallest', n: 'The Smallest Things', title: 'THE SMALLEST THINGS', d: 'Alone.', cards: (camp, coop) => endingCards('alone', camp, coop) },
  { id: 'column', key: 'column', n: 'The Column', title: 'THE COLUMN', d: 'Together.', cards: (camp, coop) => endingCards('column', camp, coop) },
  { id: 'north', key: 'road', n: 'The Long Road', title: 'THE LONG ROAD', d: 'North.', cards: (camp, coop) => endingCards('north', camp, coop) },
];
/** The same three by the campaign's keys: ENDING.smallest / ENDING.column / ENDING.road → { id, title, cards(camp, coop) }. */
export const ENDING = { smallest: ENDINGS[0], column: ENDINGS[1], road: ENDINGS[2] };
/** The ending a finished save earned: by flags.path ('alone' | 'column' | 'north'); anything else reads as 'alone'. */
export function endingFor(flags) { const p = flags && flags.path; return ENDINGS.find((e) => e.id === p) || ENDINGS[0]; }

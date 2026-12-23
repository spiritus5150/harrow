// THE SHELTER BETWEEN MISSIONS — every line said, chalked or chosen in the hub of "The Smallest Things" (bible section 6
// and the HUB SCENE blocks of section 5). Data in the shapes src/ui/camphub.js reads (HUB_API.md): story.js can re-export
// these as they stand, or the integrator can call hubData(hubFor(coop, flags)) to lay a session's resolved copy over it.
//
// Conditions use the hub's own grammar: 'flag', '!flag', 'done:c04', 'place:culvert', { flag, eq | ne | gte | lt },
// { all }, { any }, { not }, a function of camp(save); `after` / `until` are mission ids. Two things here go beyond it:
//   'coop' / '!coop' as a line's third element: said only with (or without) a second player. hubFor() settles these; read
//                  raw, 'coop' is an unset flag and the line is simply not said.
//   a function condition carries `.flags = [names]` so tools can see which flags it reads.
// Text carries the tokens of ./coop.js ({the runner}, {solo|co-op}, {souls:w}).
//
// Marked (composed): wording the bible does not give word for word, written from its facts to fill a slot the shell has.
import { coopText } from './coop.js';
import { trust, TRUST_NEEDED, c10Dead, FLAGS, MISSION_ORDER } from './lore.js';

const cf = (f, flags) => { f.flags = flags; return f; };
const TRUSTED = cf((c) => trust(c && c.flags) >= TRUST_NEEDED, ['vargas', 'boats', 'truce', 'crypt', 'c12pct']);
const NOT_TRUSTED = cf((c) => trust(c && c.flags) < TRUST_NEEDED, ['vargas', 'boats', 'truce', 'crypt', 'c12pct']);
const IS_WREN = { flag: 'saved', eq: 'wren' }, IS_HAL = { flag: 'saved', eq: 'halloran' };
// WIRE in the bible = whoever was carried out of the Pens: the same words from either mouth
const WIRE = (t) => [['wren', t, { flag: 'saved', ne: 'halloran' }], ['halloran', t, IS_HAL]];

// ---------------------------------------------------------------- the board
export const BOARD = {
  souls: 'SOULS', rations: 'RATIONS', count: 'THE COUNT', countBlank: 'Wren is working on it', battery: 'THE BATTERY', atSea: 'AT SEA',
  runners: '{THE RUNNER|THE RUNNERS}', // co-op: Odile enters the pair as one line; the numbers are the same
  legend: 'Three ledgers on one board: who we are keeping, what we can keep them on, and how many of us somebody else still needs.',
  weighed: 'Counted and shelved.', // Odile at her counter: every item brought down is read out and shelved
};
/** What a haul means, converted in front of you: "11 kg of food. The Burrow eats for 1.8 more days." */
export function haulLine(kg, days) { const r = (v) => String(Math.round((+v || 0) * 10) / 10); return r(kg) + ' kg of food. The Burrow eats for ' + r(days) + ' more days.'; }

// ---------------------------------------------------------------- three places
// The shelter moves twice and loses facilities when it does. camphub: the LAST entry whose condition holds is where it is.
// off: STORES tabs removed there ('bench' Workbench, 'burrow' upgrades). eat: days of RATIONS a day costs.
export const HUB_PLACES = [
  { id: 'burrow', n: 'THE BURROW', sub: 'Marlow Line', span: 'after c01, to c09',
    line: 'Marlow subway. Everything works.',
    lines: [{ after: 'c03', t: 'Marlow subway. Everything works. The generator is humming.' }, { after: 'c02', t: 'Marlow subway. Everything works. The lower platform is lit.' }], // (composed from: "Lit a little better after c02; humming after c03.")
    has: ['Workshop', 'Infirmary', 'Mushroom Beds', 'Radio Room', 'Odile\'s counter'] },
  { id: 'culvert', n: 'THE CULVERT', sub: 'Under the Battery', after: 'c10', eat: 2, off: ['burrow'], span: 'after c10, to c11',
    line: 'A storm drain under the Battery\'s guns. The board has a scorched corner.',
    lost: 'Workshop at tier 0 only. No beds, so no Infirmary perks. No mushroom beds: RATIONS fall a day faster.',
    has: ['Workshop (tier 0)', 'Odile\'s counter'] },
  { id: 'office', n: 'THE OFFICE', sub: 'Over the Pens', after: 'c12', wall: 'The back of a door', off: ['bench', 'burrow'], span: 'after c12',
    line: 'Eighth floor of an office ruin above the Pens. One window. From it you can see the rows.',
    lost: 'No Workshop. No beds. Odile\'s counter is a filing cabinet.',
    wallLine: 'The wall is the back of a door. Odile has copied every name onto it from memory.',
    has: ['Odile\'s counter (a filing cabinet)', 'The board', 'A window', 'Wren\'s set or Halloran\'s notes'] },
];
// story.js HUB: the board when the hub first opens (after c01). `ration` is left to camphub's built-in lines: the bible
// gives the rule (NUMBERS.rationsZero in lore.js), not the wording. roll = the Burrow people the bible names without a part.
export const HUB = {
  day: 41, rations: 9, souls: 62, count: null, tinsPerDay: 2.5, // (2.5: tuned by simulation, see ui/camphub.js DECISIONS 4. An average runner who loses two nights ends Act II with about 2.5 days in the stores; one who loses none, about 4.5)
  countLabel: BOARD.count, countBlank: BOARD.countBlank,
  roll: ['Mr Dunmore', 'Mrs Achterberg', 'Old Mr Achterberg', 'Mr Leary', 'Mrs Okonjo', 'Mr Okonjo', 'Mrs Leary'],
  places: HUB_PLACES,
  lines: [{ label: BOARD.battery, flag: 'battery', after: 'c11' }],
};

// ---------------------------------------------------------------- the cast
// id (matches SPEAKERS, except dace, who speaks as `magpie`), n, role, speaker, bio (the bible's own first words about
// them: nothing a player has not been shown), fates by ending (I alone · II column · III north), and where they are:
// from/until = mission ids, when = condition, hub: false = never met in the shelter (journal only). idle: said when there
// is nothing new (odile, wren, adeyemi: the shell's existing lines; the rest composed from the bible's stage directions).
export const CAST = [
  { id: 'you', n: 'You', role: '{The runner|The two from Alder Close}', speaker: 'you', hub: false,
    bio: 'A gas-meter reader. Knew every cellar on the north side.',
    fates: { alone: 'Alive. Lives apart, by choice.', column: 'Alive. A room with an open door.', north: 'Alive. A lamp on the point.' } },
  { id: 'odile', n: 'Odile', role: 'Quartermaster', speaker: 'odile', idle: 'She is counting. She does not look up.',
    bio: 'Sixties, former depot clerk, runs the board.',
    fates: { alone: 'Alive. She watches from the Office.', column: 'She kneels beside you, and counts everyone out again.', north: 'Her day-book stops on Day 96.' } },
  { id: 'tomas', n: 'Tomas', role: 'Runner, retired', speaker: 'tomas', until: 'c06', idle: 'He taps the wall map with his stick, and says nothing.',
    bio: 'Fifties, bad knee, six weeks on the surface before it went.',
    fates: { all: 'Burned on Saltmarsh quay, Day 55, for a cough. His daughter Nell\'s answer is on the north signpost.' } },
  { id: 'wren', n: 'Wren', role: 'Radio room', speaker: 'wren', when: { any: [{ not: { done: 'c09' } }, IS_WREN] }, idle: 'She holds up one finger. She is listening.',
    bio: 'Seventeen. Built a long-wave set from a biscuit tin.',
    fates: { all: [{ when: IS_WREN, t: 'Carried out of the Pens. The voice on the air.' }, { when: IS_HAL, t: 'Left in the row. Kept in the Still; walks out of it on Day 90, silent.' }] } },
  { id: 'adeyemi', n: 'Mrs Adeyemi', role: 'The mushroom beds', speaker: 'adeyemi', idle: 'She is turning the beds. She nods at the stairs: go on, then.',
    bio: 'Grows the Burrow\'s food on a dark platform.',
    fates: { all: 'Alive in every branch. She took her own name off all three boat lists.' } },
  { id: 'ines', n: 'Ines Varga', role: 'District nurse', speaker: 'ines', from: 'c04', when: 'vargas',
    bio: 'District nurse. Was hiding above the Marlow clinic with a baby, her son and her father.',
    fates: { all: [{ when: 'vargas', t: 'Taken in. Alive.' }, { when: '!vargas', t: 'A door with two rings.' }] } },
  { id: 'pell', n: 'Pell', role: 'Stairwell lookout', speaker: 'pell', from: 'c04', when: 'vargas',
    bio: 'Her son, eleven.',
    fates: { all: [{ when: 'vargas', t: 'Keeps the watch on the Marlow steps. He has a dog.' }, { when: '!vargas', t: 'A door with two rings.' }] } },
  { id: 'dace', n: 'Dace', role: 'The Magpies', speaker: 'magpie', when: { all: ['place:culvert', 'truce'] },
    bio: 'Thirties. Leads eleven thieves who live in the drains and steal from everybody.',
    fates: { all: [{ when: 'truce', t: 'Opens Pen Six from underneath. The Magpies take the north bank.' }, { when: '!truce', t: 'Not at the Pens. Still north of the river.' }] } },
  { id: 'garrick', n: 'Sergeant-Major Garrick', role: 'The Battery', speaker: 'garrick', from: 'c10', until: 'c11',
    bio: 'Forties, magnificent, organised. Holds the Kessler sidings with thirty hard men and the only machine anyone ever killed.',
    fates: { alone: 'Taken on Day 75. In your row. Walks out.', column: 'Taken on Day 75. In your row. Walks out.', north: 'Taken on Day 75. Goes up the ramp unseen.' } },
  { id: 'aubrey', n: 'Corporal Aubrey', role: 'The Battery', speaker: 'aubrey', from: 'c10',
    bio: 'Twenties, what is left of the 3rd Rifles.',
    fates: { all: 'Alive. Keeps the Battery.' } },
  { id: 'halloran', n: 'Dr Halloran', role: 'Surgeon', speaker: 'halloran', from: 'c10', when: IS_HAL,
    bio: 'Surgeon. Sixties. Taken on Day 30.',
    fates: { all: [{ when: IS_HAL, t: 'Carried out of the Pens. Lives, and reads out the method.' }, { when: IS_WREN, t: 'Left in the row. The ring, on Day 79.' }] } },
  { id: 'amias', n: 'Brother Amias', role: 'The Choir', speaker: 'amias', hub: false, from: 'c04',
    bio: 'A former hospital porter.',
    fates: { all: [{ when: { flag: 'amias', eq: 'exposed' }, t: 'Carried out on his own church door.' }, { when: { flag: 'amias', eq: 'spared' }, t: 'Rings the evening bell to nothing.' }, { when: { flag: 'amias', eq: 'killed' }, t: 'Nobody rang the evening bell.' }] } },
  { id: 'corin', n: 'Corin', role: 'A ringer of the Choir', speaker: 'corin', hub: false, from: 'c10',
    bio: 'Nineteen. Wren\'s brother. Chalks doors.',
    fates: { all: 'Alive. Washes the chalk off the doors.' } },
  { id: 'lascelles', n: 'Mrs Lascelles', role: 'Chair of the Friends of HMS Linnet', speaker: 'linnet', hub: false, from: 'c05',
    bio: 'Seventy-one. The Linnet is a small old destroyer tied up at Saltmarsh quay as a museum, open Sundays.',
    fates: { all: 'Lost with the Linnet in the harbour mouth, Day 55.' } },
];

// ---------------------------------------------------------------- one-line states (composed from the bible's stage directions)
// The line on a person's card: the first row whose `when` holds.
export const HUB_STATES = {
  odile: [{ when: 'place:office', t: 'her counter is a filing cabinet' }, { when: 'place:culvert', t: 'the board under her arm has a scorched corner' }, { when: 'done:c06', t: 'changing the board, in chalk' }, { t: 'at her counter, weighing' }],
  tomas: [{ when: 'done:c05', t: 'back on the wire, with half a voice' }, { when: 'done:c04', t: 'propped up, hoarse' }, { when: 'done:c03', t: 'says it is dust off the ballast' }, { t: 'on the wire, resting a bad knee' }],
  wren: [{ when: 'place:office', t: 'at the set, reading the count down' }, { when: 'place:culvert', t: 'listening to the count' }, { when: 'done:c06', t: 'the only voice on the wire now' }, { when: 'done:c04', t: 'wearing Tomas\'s headphones' }, { when: 'done:c02', t: 'three new valves in the set' }, { t: 'building a long-wave set in a biscuit tin' }],
  adeyemi: [{ when: 'place:office', t: 'humming, away from the window' }, { when: 'place:culvert', t: 'no beds to mind; humming' }, { when: 'done:c04', t: 'first to shake off the cough; back at the beds' }, { t: 'minding the mushroom beds; humming' }],
  ines: [{ when: 'place:office', t: 'minding the children at the window' }, { when: 'place:culvert', t: 'has everyone masked and in order' }, { t: 'sitting up with the lower platform' }],
  pell: [{ when: 'place:office', t: 'holding the binoculars' }, { when: 'place:culvert', t: 'watching a soldier strip a rifle' }, { t: 'on the stairs, keeping watch' }],
  dace: [{ t: 'at the drain mouth; writing down the rent' }],
  garrick: [{ t: 'on an ammunition box, in a greatcoat' }],
  aubrey: [{ when: 'done:c11', t: 'has the command; Garrick\'s greatcoat is on a nail' }, { t: 'at Garrick\'s elbow' }],
  halloran: [{ when: 'place:office', t: 'with his notes, and a watch' }, { t: 'off his bad ankle; wants a cup of tea' }],
};

// ---------------------------------------------------------------- what you hear walking through
// One per visit, cycling through those that hold, in order of chapter.
export const HUB_AMBIENT = [
  // Act I
  { t: 'Somebody is teaching the children long division on the platform edge.', until: 'c04' },
  { t: 'Mrs Adeyemi says the mushrooms like the dark better than we do.', until: 'c04' },
  { t: 'Three people are coughing on the lower platform. Somebody says it\'s the damp.', after: 'c03', until: 'c04' },
  // Act II
  { t: 'Twelve cots. A bucket of vinegar. Nobody says the word fever above a whisper.', after: 'c04', until: 'c06' },
  { t: 'The boat list is pinned by the stairs. People read it and walk away without speaking.', after: 'c05', until: 'c06', when: 'boats' },
  { t: 'The platform is quieter. Tomas\'s stick is across his chair. Nobody has moved it.', after: 'c06', until: 'c10' },
  // the Culvert
  { t: 'Thirty-odd people asleep in a pipe. A soldier is showing a child how to strip a rifle.', when: 'place:culvert' },
  { t: 'A space has been left round your blanket. There is a tin on it.', when: { all: ['place:culvert', 'told'] } },
  { t: 'Your blanket is at the far end of the pipe, apart.', when: { all: ['place:culvert', { flag: 'told', eq: false }] } }, // (composed from: "from c10, your blanket is drawn at the far end of the hub, apart")
  // the Office
  { t: 'Nobody stands near the window. Everybody knows where it is.', when: 'place:office' },
  { t: 'Somebody has moved a second blanket next to yours. Nobody says whose.', when: { all: ['place:office', 'told'] } }, // (the bible's sentence, turned to the second person)
];

// ---------------------------------------------------------------- conversations (TALK)
// One new exchange per person per mission; one plays per visit to that person, in array order.
export const HUB_TALKS = [
  // Odile
  { id: 'odile_c01', who: 'odile', after: 'c01', once: true, lines: [['odile', 'I shut the gate on Day 3 at sixty-one. I can tell you who was sixty-two. I\'m not going to.']] },
  { id: 'odile_c03', who: 'odile', after: 'c03', until: 'c06', once: true, lines: [['odile', 'Three coughing. It came in with the damp, or the dust, or somebody. I don\'t write down guesses.']] },
  { id: 'odile_c06', who: 'odile', after: 'c06', once: true, lines: [['odile', 'He asked to go. I want that understood. If I\'d had twenty-two places I\'d have put you both on that boat.']] },
  { id: 'odile_c11', who: 'odile', after: 'c11', once: true, lines: [['odile', 'Dace was my first runner. Her sister was eight back in the queue when I shut the gate. That\'s what she\'s angry about. She\'s right.']] },
  { id: 'odile_c13', who: 'odile', after: 'c13', once: true, lines: [['odile', 'If this works I shall have nothing to count. I find I can\'t picture it.']] },
  // Tomas (to c05)
  { id: 'tomas_c01', who: 'tomas', after: 'c01', until: 'c06', once: true, lines: [['tomas', 'Rule one: they do not hurry, you must. Rule two: take from the dead first. Rule three I\'m keeping till you\'ve earned it.']] },
  { id: 'tomas_c02', who: 'tomas', after: 'c02', until: 'c06', once: true, lines: [['tomas', 'I left a note on a lamp post for my girl. Cooper\'s Lane. I go and look at it. It\'s still just my note.']] },
  { id: 'tomas_c05', who: 'tomas', after: 'c05', until: 'c06', once: true, lines: [['tomas', 'Rule three. When it looks at you, it\'s working. It isn\'t angry. Don\'t make it personal and you\'ll move quicker.']] },
  // Wren
  { id: 'wren_c02', who: 'wren', after: 'c02', until: 'c07', once: true, lines: [['wren', 'It\'s a tally. Under the tune. I thought it was counting us. It\'s too small to be counting us.']] },
  { id: 'wren_c04', who: 'wren', after: 'c04', until: 'c07', once: true, lines: [['wren', 'My brother rings a bell for those people. Corin. He used to be scared of the dark.']] },
  { id: 'wren_c06', who: 'wren', after: 'c06', until: 'c07', once: true, lines: [['wren', 'I keep a log. Who coughs, what day. It\'s just something to do with my hands.']] },
  { id: 'wren_c10', who: 'wren', after: 'c10', when: IS_WREN, once: true, lines: [['wren', 'I tore the corner off so I wouldn\'t have to know. You can\'t un-know a thing by tearing it. I\'m a wireless operator. I should have known that.']] },
  // Dace (at the Culvert's drain mouth, if truce)
  { id: 'dace_tin', who: 'dace', after: 'c10', when: { all: ['place:culvert', 'truce'] }, once: true, lines: [['magpie', 'Tomas caught me in his cache and gave me a tin. Every thief I\'ve got would die for that man and he never knew their names.']] },
  { id: 'dace_jo', who: 'dace', after: 'c10', when: { all: ['place:culvert', 'truce'] }, once: true, lines: [['magpie', 'Odile counted sixty-one and Jo was sixty-nine. I\'ve done that sum every night. It doesn\'t come out different.']] },
  // Ines (if taken in)
  { id: 'ines_c04', who: 'ines', after: 'c04', when: 'vargas', once: true, lines: [['ines', 'It\'s a cold. I\'ve nursed two hundred. It kills the very old and the very tired. The rest get up on the seventh day. I don\'t understand why it\'s worth a street.']] },
  // Pell (if taken in and told): once. No answer is offered. The conversation closes. It cannot be reopened.
  { id: 'pell_question', who: 'pell', after: 'c10', when: { all: ['vargas', 'told'] }, once: true, closes: true,
    lines: [['pell', 'Did you know? When you carried me down from the clinic?'], ['you', 'No.'], ['pell', 'Would you have, still? If you\'d known?']] },
  // Halloran (if saved)
  { id: 'halloran_c10', who: 'halloran', after: 'c10', when: IS_HAL, once: true, lines: [['halloran', 'You are a perfectly healthy individual. I want to be very clear that there is nothing wrong with you, and nothing you did. That\'s the diagnosis.']] },
  // Mrs Adeyemi (if told)
  { id: 'adeyemi_c10', who: 'adeyemi', after: 'c10', when: 'told', once: true, lines: [['adeyemi', 'I had your cough in the first week and I was up by the second. I\'d have you at my table tomorrow. I\'ve no table. I\'d have you at my pallet.']] },
  // Aubrey
  { id: 'aubrey_c11', who: 'aubrey', after: 'c11', once: true, lines: [['aubrey', 'I\'d follow an order now from anyone who sounded sure. That\'s how he got us. I\'m telling you so you know not to sound sure unless you are.']] },
];

// ---------------------------------------------------------------- the wall of names
// Chalk on tunnel tile. A name is added when Odile reads it. One entry per name the bible gives; mission hub beats (or the
// scenes below, through `wall`) call campLose(save, id || n, epi, { where, count }) for each whose `when` holds.
// The dead get their names said once, by Odile, with the number. No child's name goes on this wall for the fever.
export const EPITAPHS = [
  { id: 'dunmore', n: 'Mr Dunmore', after: 'c04', epi: 'The fever.' },
  { id: 'achterberg', n: 'Mrs Achterberg', after: 'c04', epi: 'The fever.' },
  { id: 'achterberg_sr', n: 'Old Mr Achterberg', after: 'c04', epi: 'The fever. Her father-in-law.' },
  { id: 'leary', n: 'Mr Leary', after: 'c04', when: '!vargas', epi: 'The fever.' },
  { id: 'okonjo', n: 'Mrs Okonjo', after: 'c04', when: '!vargas', epi: 'The fever.' },
  { id: 'tomas', n: 'Tomas', cast: 'tomas', after: 'c06', epi: 'He never gave me one for the book.' }, // no surname on the wall
  { id: 'wren', n: 'Wren', cast: 'wren', after: 'c09', when: IS_HAL, where: 'pens', count: false, epi: '' }, // not dead: left in the row (the bible lists no wall line for her)
  { id: 'garrick', n: 'Sergeant-Major Garrick', cast: 'garrick', after: 'c11', where: 'pens', count: false, epi: 'Taken, not dead. I\'ve put him in a different colour.' },
];
// People the wall takes without a name the bible gives: campSouls(save, -n, why). n is a number, or how to work it out.
export const WALL_UNNAMED = [
  { id: 'boarded', after: 'c06', n: 'boarded', where: 'sea', why: 'at sea' },
  { id: 'gangway', after: 'c06', n: '20 - boarded', why: 'did not reach the gangway' }, // "each of the column who did not reach the gangway" is read by name; the bible gives no names
  { id: 'smoke', after: 'c10', n: 'c10Dead(flags)', why: 'the smoke', read: 'A number first, then: "I\'ll read them at breakfast."' },
  { id: 'gone', after: 'c10', when: 'told', n: 6, where: 'gone', why: 'gone in the night', read: 'Not read and not chalked: "Gone isn\'t dead. I keep a different column for gone."' },
  { id: 'harrow', after: 'c12', n: 'set out - arrived', why: 'the Harrow', read: 'The difference, read at supper.' },
  { id: 'battery3', after: 'c13', when: { flag: 'told', eq: false }, n: 3, flag: 'battery', why: 'the fever, in the Battery\'s wounded', read: 'Aubrey reads three Battery names. Odile chalks them herself.' },
];

// ---------------------------------------------------------------- scripted scenes
// The first unseen one whose condition holds plays by itself when the shelter is entered, before the board; then the next.
// Beyond HUB_API.md (see the report): must (no LATER button: cannot be left before its choice), later (not on the same
// visit as the scene before it), gates (the mission whose `needs` it answers), wall ([EPITAPHS ids] to chalk when it has
// been heard), fx ({ souls | battery: delta, why }), page (a PAGES id granted when it has been heard).
export const HUB_SCENES = [
  { id: 'names_c04', after: 'c04', title: 'THE WALL OF NAMES', sub: 'Two days on. Odile reads them once.', wall: ['dunmore', 'achterberg', 'achterberg_sr', 'leary', 'okonjo'],
    lines: [
      ['odile', 'Mr Dunmore. Mrs Achterberg. Old Mr Achterberg, her father-in-law. Mr Leary. Mrs Okonjo.', '!vargas'],
      ['odile', 'Mr Dunmore. Mrs Achterberg. Old Mr Achterberg, her father-in-law.', 'vargas'],
      ['odile', 'It would have been five. The nurse sat up with the other two.', 'vargas'],
    ] },
  { id: 'boat_list', after: 'c05', title: 'THE BOAT LIST', sub: 'Odile\'s day room', gates: 'c06',
    lines: [
      ['odile', 'Twenty places. I have written three lists and I can defend every one of them and I can\'t choose.'],
      ['odile', 'One. The youngest, and whoever they\'ll scream without. Nineteen and a baby.'],
      ['odile', 'Two. The sick. Twenty who are coughing now. Get the cough out of this tunnel before somebody rings our door.'],
      ['odile', 'Three. The strong. Twenty who can dig, carry and shoot. They build something north of the river and they send for the rest.'],
      ['odile', 'Tomas says children. Wren won\'t say. I\'ve counted it eleven ways. You go up the steps every day and see what it\'s like. You pick.'],
    ],
    choice: { id: 'boats', prompt: '',
      options: [
        { id: 'children', t: 'The children.', note: 'Leaves us the sick, and few hands.', log: 'You put the children on the boats.' },
        { id: 'sick', t: 'The sick.', note: 'Leaves us the children, and a clean tunnel. If it stays clean.', log: 'You put the sick on the boats.' },
        { id: 'strong', t: 'The strong.', note: 'Leaves us the children, the old and the sick. And you.', log: 'You put the strong on the boats.' },
      ],
      after: [['odile', 'Then that\'s the list. I\'ll read it at supper. Don\'t be there.']] } },
  { id: 'names_c06', after: 'c06', title: 'THE WALL OF NAMES', sub: 'The Burrow', wall: ['tomas'],
    lines: [
      ['odile', 'Tomas.'],
      ['odile', 'He never gave me one for the book.'],
      ['sys', 'Then each of the column who did not reach the gangway.', { flag: 'boarded', lt: 20 }],
    ] },
  // REVERSAL 2 and CHOICE 4. Plays by itself the first time the Culvert is entered; cannot be left before the choice; c11
  // stays shut until it has played. Each line names its own place and day, so any one read alone still carries the pattern.
  { id: 'the_map', after: 'c10', title: 'THE MAP', sub: 'The Culvert. Night.', must: true, gates: 'c11', page: 'P37',
    lines: [
      ['sys', 'Odile has pinned a survey sheet to a pallet and drawn on it in chalk.'],
      ['odile', 'Sit. I\'ve had the day-book open since the fifty-first and I didn\'t like what it said, so I shut it. Tonight I\'ve opened it again.'],
      ['odile', 'Alder Close. Eleven in a cellar with you. All coughing inside the week. Burned on the twelfth. You were out for water.'],
      ['odile', 'St Brannock\'s school hall. Ninety. You came on the fourteenth. Coughing by the twentieth. Burned on the twenty-seventh. You were out.'],
      ['odile', 'Then a fortnight on your own. Nobody died near you. Nobody was near you.'],
      ['odile', 'Then us. You came down my steps on Day 41. First cough on the forty-sixth. Smoke on the seventy-third.'],
      ['you', 'Tomas.'],
      ['odile', 'I asked you on the steps. Any fever, any cough. You said no. It was true. That is the whole trouble. It has always been true.'],
      ['odile', 'You carry the cough. You give it to everyone you sleep near, and you never show it. And where people cough, the machines come and burn.'],
      ['odile', 'You didn\'t do it. You carried it, and you never knew. I\'m writing that down as well, in ink.'],
      ['halloran', 'A carrier. One in some thousands. No fault, no symptom. Pen Four was your Alder Close neighbours. Ten days in a pen can never catch it.', IS_HAL],
      ['wren', 'I had it in my log. The day you came, the day Tomas coughed. I tore the corner off at the Weir. I didn\'t want it to be you. It was still you.', IS_WREN],
      ['odile', 'One of you or both. I can\'t tell which, and nor can the machines. So it\'s the pair of you on my map.', 'coop'],
      ['odile', 'And I knew by the fifty-first. You were bringing down more than my other four runners together. I did that sum and I kept you. So put me on your map.'],
      ['odile', 'The people asleep through that curtain have all had it now. You can\'t hurt them twice. What do I tell them?'],
    ],
    choice: { id: 'told', prompt: '',
      options: [
        { id: 'tell', t: 'They should hear it from me.', set: { told: true }, log: 'You told the Burrow what you carry.', reply: [['odile', 'Then at breakfast. I\'ll stand next to you. I can do that much.']] },
        { id: 'keep', t: 'Nobody else needs to carry this.', set: { told: false }, log: 'You let Odile keep it.', reply: [['odile', 'Then it\'s yours and mine. You\'ll sleep at the far end. I\'ll say it\'s the snoring.']] },
      ] },
    // the one card in the campaign that states the second reversal outright
    cards: ['No fever. No cough.\n\nYou did not know. Now you do.'] },
  { id: 'names_c10', after: 'c10', title: 'THE WALL OF NAMES', sub: 'The Culvert', when: { any: ['told', { flag: 'told', eq: false }] },
    lines: [
      ['odile', '{lost10:W}.'],
      ['odile', 'I\'ll read them at breakfast. All of them. It\'ll take as long as it takes.'],
    ] },
  { id: 'gone_c10', after: 'c10', title: 'THE CULVERT', sub: 'Morning', when: 'told', later: true, fx: { souls: -6, why: 'gone in the night' },
    lines: [
      ['sys', 'Six people have gone in the night.'],
      ['odile', 'Gone isn\'t dead. I keep a different column for gone.'],
      ['sys', 'Somebody has left a tin on your blanket.'],
    ] },
  { id: 'names_c11', after: 'c11', title: 'THE WALL OF NAMES', sub: 'The Culvert', wall: ['garrick'],
    lines: [
      ['odile', 'Sergeant-Major Garrick — taken, not dead. I\'ve put him in a different colour.'],
      ['sys', 'Garrick\'s greatcoat hangs on a nail.'],
    ] },
  { id: 'names_c12', after: 'c12', title: 'THE WALL OF NAMES', sub: 'The Office. The back of a door.',
    lines: [
      ['sys', 'At supper Odile reads the difference.'],
      ['sys', 'The wall is the back of a door now. Odile has copied every name onto it from memory.'],
    ] },
  { id: 'last_pen', after: 'c12', title: 'THE LAST PEN', sub: 'The Office',
    lines: [
      ['odile', 'Say it again, slowly, for someone who kept a ledger.'],
      ...WIRE('Pen Eleven is the last. Ten days clean, then into the big one. It makes one draught out of them. Every machine in the district is dosed from that draught.'),
      ...WIRE('Anything in that pen that\'s shedding, they\'ll find in ten days and burn. Unless it never shows.'),
      ['odile', '…One in some thousands.'],
      ['odile', 'They all know what you carry. Half of them haven\'t looked at you since. I want you to know the other half asked me what you needed.', 'told'],
      ['odile', 'Nobody through that curtain knows. So this is you and me and a window.', '!told'],
      ['odile', 'The Bellman fills Pen Eleven. It takes what the white coats bring it, no questions, straight in. So you\'d need a white coat, and a handbell.'],
      ['odile', 'And whoever waits up here needs ten days of food to wait on.'],
      ['odile', 'I\'m not asking you to walk into a pen. I\'m reading out what\'s on the board. There\'s a north road as well, and I\'ll read that out too when it\'s time.'],
    ] },
  { id: 'battery_c13', after: 'c13', title: 'THE WALL OF NAMES', sub: 'The Office. The back of a door.', when: { flag: 'told', eq: false }, fx: { battery: -3, why: 'the fever, in the Battery\'s wounded' },
    lines: [
      ['sys', 'Aubrey reads three Battery names. Odile chalks them herself.'],
    ] },
  // CHOICE 5. The three choices are drawn the same size, in this order, with no colour or icon to mark one as right.
  { id: 'last_road', after: 'c13', title: 'THE LAST ROAD', sub: 'The Office. Night.', gates: 'c14',
    lines: [
      ['sys', 'The coat on a chair. The Pens below, lit pale.'],
      ['odile', 'They carried their own man out. I watched it from this window. I thought I\'d feel something.', { flag: 'amias', eq: 'exposed' }],
      ['odile', 'Their bell\'s still going. So you let him keep it. I wouldn\'t have. …I don\'t know. I might.', { flag: 'amias', eq: 'spared' }],
      ['odile', 'There\'s no bell tonight. I\'ll not ask you.', { flag: 'amias', eq: 'killed' }],
      ['odile', 'First light. Cattle Market Street, a hundred and eighty yards, and it\'ll come to the bell.'],
      ['odile', 'Nobody is asking you to die. That machine keeps its stock alive; I\'ve watched its belly from this window. I can\'t promise you more than that.'],
      ['odile', 'Walk into that pen alone and the strangers stood next to you will cough by the fifth day. They\'ll burn for it. That\'s the price, and others pay it with you.'],
      ['odile', 'Unless the people stood next to you have already had it. And every soul through that curtain has had it. They had it from you.', 'told'],
      ['odile', 'I put it to them at supper. I didn\'t dress it.', 'told'],
      ['odile', 'All of them. Mrs Adeyemi said she\'d stood in worse queues.', ['told', TRUSTED]],
      ['odile', 'Eleven. And me. The rest couldn\'t, and I\'ll not have them blamed.', ['told', NOT_TRUSTED]],
      ['odile', 'Or there\'s the north road. Nobody\'s on it. You\'d hurt no one, ever again. That isn\'t running. I\'d write it in the book as a decent thing, and mean it.'],
    ],
    choice: { id: 'path', prompt: '',
      options: [
        { id: 'alone', t: '{Alone.|The two of us.}', log: '{You chose to walk into the last pen alone.|The two of you chose to walk into the last pen.}', reply: [['odile', 'Then I\'ll walk you to the corner. I can count {one|two}.']] },
        { id: 'column', t: 'Together.', when: 'told', log: 'You chose to walk into the last pen with the Burrow.', reply: [['odile', 'I counted sixty-one down the Marlow steps. I\'ll count these into a basket. Somebody should do it properly.'], ['odile', 'No children. I\'ll not put a child in a row. That\'s not a sum.']] },
        { id: 'north', t: 'North.', log: 'You chose the north road.', reply: [['odile', 'Take the rifle. Take two days\' food. You brought down more than any four of us. Go on, before I do a sum.']] },
      ] } },
];

// ---------------------------------------------------------------- the debrief
// camphub HUB_LINES: the one spoken line on the debrief when a mission gives none of its own. haul is the bible's; the
// rest are (composed), and all Odile's, because Tomas and Wren are not always there to speak.
export const HUB_LINES = {
  haul: [['odile', 'Counted and shelved.']],
  empty: [['odile', 'Nothing to weigh. The board stays as it is, less a day.']],
  lost: [['odile', 'I\'ll chalk the name myself. Go and wash.']],
  saved: [['odile', 'Another mouth. Good. Find them a blanket before you find them a job.']],
  fail: [['odile', 'You came back. The rest can be fetched again.']],
  taken: [['odile', 'Your blanket is where you left it. I have not counted you off.']],
};
// The single cast line after each mission, by outcome. ok: rows of [speaker, text, condition?], the first that holds
// (take it with debriefLine()); fail: falls back to HUB_LINES.fail. null = no debrief (no return to the shelter).
// Every ok line is the bible's own, from that mission's outro or last exchange.
export const DEBRIEF_LINES = {
  c00: null,
  c01: { ok: [['odile', 'Sixty-one. If I let you down these steps you make sixty-two{| between you: one line on my board}, and you eat what you bring.']] },
  c02: { ok: [['odile', 'Two oil. Three valves. And food. The lower platform can see its own hands tonight.']] },
  c03: { ok: [['odile', 'Three parts. And the bale. Good. I\'m having every hand cut masks tonight.', 'bale'], ['odile', 'Three parts. No bale. Then we tear sheets.']] },
  c04: { ok: [['odile', 'Three cases. And four mouths. A nurse, a boy, an old man and one that can\'t hold a spoon. Sixty-six. …All right. All right.', 'vargas'],
    ['odile', 'Three cases. Good. …You\'ve a look. Whatever it was, it\'s done, and there are twelve people down here who\'ll be cooler tonight for it.']] },
  c05: { ok: [['odile', 'Twenty places. For sixty— for all of us who are left. I\'ll want you in the day room. Bring nobody.']] },
  c06: { ok: [['wren', 'The count didn\'t move for Tomas. It never moves for the fire. Twelve at a time, for something we can\'t see.']] },
  c07: null, c08: null, c09: null,
  c10: { ok: [['odile', 'It got bad a week after the boats. Then the white coats found the hatches. All of them. In one night.']] },
  c11: { ok: [['aubrey', 'He drove one, though. Put that in your quartermaster\'s book. Ninety seconds. He drove one and he killed the Lamplighter.']] },
  c12: { ok: [['aubrey', 'There\'s an office block over the Pens with eight floors left. Nothing of theirs comes up stairs. It\'s the safest place in the district, for the worst reason.']] },
  c13: { ok: [['odile', 'Four cases. One coat. One bell. And {crypt:w} strangers who were told six o\'clock. Sit them by the window.', { flag: 'crypt', gte: 2 }],
    ['odile', 'Four cases. One coat. One bell. And one stranger who was told six o\'clock. Sit them by the window.', { flag: 'crypt', gte: 1 }],
    ['odile', 'Four cases. One coat. One bell.']] },
  c14: null, c15: null, c15b: null,
};

// DECISIONS: in-world wording for the journal's DECISIONS page, for choices made inside missions (composed; the hub
// scenes' own options carry `log`). Keys are the choice id (= the flag) then the value as a string.
export const DECISIONS = {
  vargas: { taken: 'You brought the Vargas down the Marlow steps.', refused: 'You left a door on Marlow Heights.', true: 'You brought the Vargas down the Marlow steps.', false: 'You left a door on Marlow Heights.' }, // (by c04's option ids; true / false are the flag's own values, for a save that was written without the choice)
  saved: { wren: 'You carried Wren out of the Pens.', halloran: 'You carried Dr Halloran out of the Pens.' },
  amias: { exposed: 'You rang the bell on Brother Amias.', spared: 'You left Brother Amias to it.', killed: 'You used the knife in St Brannock\'s.' },
};

// ---------------------------------------------------------------- previously…
// One card per mission: what happened in it (MISSIONS[i].recap: the PREVIOUSLY cards on CONTINUE, and the chapter-select
// blurb). (composed) from the bible's own sentences; worded so they hold whichever way a choice went.
export const RECAPS = {
  c00: 'Day 0. The tenth green star came down on Marlow Common.\n\nThe ray went round the crowd at the pit without a sound. A Tripod stepped over your house with you upstairs in it.\n\n{Eleven|Twelve} of you went down into the cellar of No. 9. Mrs Henderson had a cold.',
  c01: 'Day 41. Four tins from Marlow Heights, and a man with a bad knee called Tomas.\n\nThe Bellman bowed to the window you hid behind. It took three people, and put back the one who coughed.\n\nOdile let you down the steps. Sixty-two.',
  c02: 'Day 43. Lamp oil, valves for Wren\'s set, and food.\n\nA machine stands dead on the bowling green with nothing wrong with it. Under the Hymn, Wren has found a count. It is going down.\n\nDace says the chalk rings are not Magpie marks.',
  c03: 'Day 46. Kessler. The first black smoke came down Tanner Row over a standpipe queue of forty. One floor up was air.\n\nThe count did not move for them.\n\nTomas says his cough is dust off the ballast.',
  c04: 'Day 49. The Choir carried a coughing man out on a door, and the Lamplighter did the rest.\n\nAbove the clinic a nurse asked you to take her family down. You gave your answer.\n\nTomas told you the truth: the rings are fever marks. He drew one.',
  c05: 'Day 52. Four shells, sixteen kilos each, carried under the Vigil for a museum ship\'s gun. The price of twenty places on the boats.\n\nGarrick is not sailing. He means to stand the fallen machine up and drive it.\n\nOdile has written three lists.',
  c06: 'Day 55. Saltmarsh quay. You walked the Burrow\'s twenty to the gangway.\n\nHMS Linnet, a museum ship with six shells, rammed the Thresher in the harbour mouth. Five boats got out.\n\nTomas coughed. In three hundred people, the Lamplighter found him.',
  c07: 'Day 58. Hollin Weir. Seed potatoes, a filter, and Wren walking behind you.\n\nThe weed is dying white wherever people lived. A sick machine stands in the mill pool calling, and nothing answers.\n\nWren has begun to cough. A late green star came down on Mill Row.',
  c08: 'Nine days in a ruined house on the lip of the pit. Three tins.\n\nThrough a crack in the wall you watched the machines burn one of their own. They burn the sick and gather the well. They are afraid of a cold.\n\nWren\'s fever broke. The Bellman was waiting in the garden.',
  c09: 'The Pens. Ten days standing in a row. Cough, and it is the ash ring. Ten days clean, and it is the ramp.\n\nTwelve up the ramp. Twelve off the count.\n\nThere was one pair of arms. One person was carried to the drain.',
  c10: 'Day 73. The Choir chalked every hatch and chained the east stair. The machines poured smoke down the Marlow steps.\n\nYou took the Burrow up, above it.\n\nIn the Culvert, Odile drew a map. Three shelters took you in. All three coughed, and all three burned.',
  c11: 'Day 75. You carried a heart across Kessler yard. Garrick\'s machine stood up, and killed the Lamplighter.\n\nNinety seconds. Then the Hymn, and its hood opened by itself, and the Bellman took him alive.\n\nFive machines are walking down the north road, side by side.',
  c12: 'Day 77. The Harrow: five abreast with the rays down, and the city coming down in front of them.\n\nYou ran the column south, over the canal and the allotments, to the foot tunnel.\n\nThe Office is eight floors over the Pens. One pen is still filling.',
  c13: 'Day 79. Four cases of food from the Cradle: ten days, thin.\n\nIn St Brannock\'s, Corin gave you his white coat and his bell. Brother Amias has the cough.\n\nOdile read out the roads.',
  c14: 'Day 80. You rang a bell down the middle of Cattle Market Street, and the Bellman came.\n\nTen days in Pen Eleven. Up the ramp. The count reached nought.\n\nThat night every machine in the district was dosed from the same draught.',
  c15: 'Day 91. Every machine in the district stands or lies dead. The weed is going white.\n\nThe bell was St Brannock\'s tenor. Somebody will want it back.',
  c15b: 'Day 80, and after. You left in the night. The coast road, north.\n\nA farm with a lit window. A lighthouse on the point.',
};

// ---------------------------------------------------------------- what each mission does to the board
// For the mission engineers' hub beats (HUB_API.md §5): the helper calls a finished mission owes, in order. `when` in the
// hub's grammar; n may be a number or the name of the figure to use. Text here is not shown; EPITAPHS holds what is.
export const HUB_CHANGES = {
  c00: [], // no hub yet
  c01: [{ do: 'day', n: 41 }, { do: 'board', souls: 62, rations: 9, count: null }, { do: 'note', t: 'The hub opens. THE COUNT is blank: "Wren is working on it".' }],
  c02: [{ do: 'count', n: 9384 }, { do: 'note', t: 'Lower platform lit (hub art brighter); the Radio Room opens.' }],
  c03: [{ do: 'count', n: 9108 }, { do: 'note', t: 'Generator hum; Workshop tier available; the mask recipe is free if bale.' }],
  c04: [{ do: 'save', who: 'ines', when: 'vargas' }, { do: 'save', who: 'pell', when: 'vargas' }, { do: 'save', who: 'Mr Varga', when: 'vargas' }, { do: 'souls', n: 1, why: 'the baby', when: 'vargas' },
    { do: 'count', n: 8652 }, { do: 'note', t: 'SOULS 66 or 62; then the scene names_c04 takes three (vargas) or five: 63 or 57.' }],
  c05: [{ do: 'count', n: 7980 }, { do: 'note', t: 'c06 stays shut until the scene boat_list is answered (needs: boats).' }],
  c06: [{ do: 'lose', who: 'tomas', epi: 'He never gave me one for the book.' }, { do: 'souls', n: '-boarded', why: 'at sea' }, { do: 'souls', n: '-(20 - boarded)', why: 'did not reach the gangway' },
    { do: 'count', n: 7104 }, { do: 'note', t: 'SOULS 42 or 36. Tomas\'s stick is across his chair in the Radio Room. Wren is the only voice on the wire.' }],
  c07: [], c08: [],
  c09: [{ do: 'lose', who: 'wren', epi: '', where: 'pens', count: false, when: IS_HAL }, { do: 'save', who: 'halloran', when: IS_HAL, count: false }],
  c10: [{ do: 'board', souls: 'c10Souls(arrived)', rations: 'the Battery\'s stores' }, { do: 'count', n: 1932 }, { do: 'note', t: 'New hub: the Culvert. The scene the_map plays by itself and gates c11 (needs: told). Told: −6 SOULS at the next visit (scene gone_c10).' }],
  c11: [{ do: 'lose', who: 'garrick', epi: 'Taken, not dead. I\'ve put him in a different colour.', where: 'pens', count: false }, { do: 'flag', flag: 'battery', n: 'riflemen alive (0–10)' }, { do: 'count', n: 1704 },
    { do: 'note', t: 'THE BATTERY joins the board as a second line. Aubrey replaces Garrick in conversations.' }],
  c12: [{ do: 'board', souls: 'Burrow survivors', rations: '+1.5 a sack' }, { do: 'flag', flag: 'battery', n: 'Battery survivors' }, { do: 'flag', flag: 'c12pct', n: 'per cent through the tunnel' }, { do: 'count', n: 900 },
    { do: 'note', t: 'Third hub: the Office. No workshop, no beds.' }],
  c13: [{ do: 'souls', n: 'crypt', why: 'strangers who were told six o\'clock' }, { do: 'rations', n: '2.5 a case' }, { do: 'count', n: 408 },
    { do: 'note', t: 'RATIONS shown as days of waiting. Not told: THE BATTERY −3 (scene battery_c13). Then the scene last_road; set column = columnSize(flags) when path = column.' }],
  c14: [{ do: 'count', n: 0 }, { do: 'flag', flag: 'freed', n: 'pens opened × 130 + 60' }],
  c15: [], c15b: [],
};

// ---------------------------------------------------------------- helpers
const vget = (flags) => { const f = flags && typeof flags === 'object' ? flags : {}, v = { souls: FLAGS.souls.def, boarded: FLAGS.boarded.fallback, crypt: 0 }; for (const k of Object.keys(f)) if (typeof f[k] === 'number') v[k] = f[k]; v.lost10 = c10Dead(f); return v; };
// a tiny reading of the hub's condition grammar over bare flags, for picking a debrief line outside the shell
function holds(c, flags) {
  const f = flags || {};
  if (c === undefined || c === null) return true; if (typeof c === 'function') { try { return !!c({ flags: f }); } catch (e) { return false; } } if (typeof c === 'boolean') return c;
  if (Array.isArray(c)) return c.every((x) => holds(x, f)); if (typeof c === 'string') return c[0] === '!' ? !holds(c.slice(1), f) : c.indexOf(':') < 0 && !!f[c];
  if (c.all) return c.all.every((x) => holds(x, f)); if (c.any) return c.any.some((x) => holds(x, f)); if (c.not !== undefined) return !holds(c.not, f);
  if (c.flag !== undefined) { const v = f[c.flag]; if ('eq' in c) return v === c.eq; if ('ne' in c) return v !== c.ne; if ('gte' in c) return (+v || 0) >= c.gte; if ('lt' in c) return (+v || 0) < c.lt; return !!v; }
  return false;
}
/** The debrief's cast line for a finished mission: [speaker, text] resolved, or null (no line: use HUB_LINES). */
export function debriefLine(id, ok, flags, coop) {
  const d = DEBRIEF_LINES[id]; if (!d) return null; const rows = ok ? d.ok : d.fail; if (!Array.isArray(rows)) return null;
  const r = rows.find((x) => holds(x[2], flags)); return r ? [r[0], coopText(r[1], !!coop, vget(flags))] : null;
}
/** A mission's PREVIOUSLY card, resolved. */
export function recap(id, coop) { return typeof RECAPS[id] === 'string' ? coopText(RECAPS[id], !!coop) : ''; }

// ---------------------------------------------------------------- mission fields the shell reads (HUB_API.md §4)
// Spread into a mission object: { id: 'c06', …MISSION_META.c06, steps: […] }. day, days, needs, when, recap, debrief,
// finale, ending. `rations` (days added on first completion) is absent on purpose: in this campaign RATIONS only ever
// come from what was hauled or carried. Text is the solo wording; missionMeta(id, flags, coop) gives a session's own
// (co-op wording, and the debrief row this save's flags select).
/** One mission's shell fields, resolved for a session. */
export function missionMeta(id, flags, coop) {
  const m = MISSION_ORDER.find((x) => x.id === id); if (!m) return null;
  const o = { day: m.day, days: m.days }; if (m.needs) o.needs = m.needs; if (m.when) o.when = m.when;
  const r = recap(id, coop); if (r) o.recap = r; const d = debriefLine(id, true, flags, coop); if (d) o.debrief = d;
  if (m.finale) o.finale = true; if (m.ending) o.ending = m.ending;
  // result: false = no results screen when the night ends (main.js endRaid). Every night with no shelter to come down to
  // (DEBRIEF_LINES null: the cellar on Day 2; the black after the shell; the basket; the drain; the last walk; both
  // endings): a count of what was carried, a quartermaster's line and a GO BELOW button would stand on top of its last
  // image. What it banks is banked silently. A mission file can still say `result: true` after the spread to have one.
  if (DEBRIEF_LINES[id] === null) o.result = false;
  return o;
}
export const MISSION_META = Object.fromEntries(MISSION_ORDER.map((m) => [m.id, missionMeta(m.id, {}, false)]));

// lines: settle the 'coop' / '!coop' markers, then resolve tokens. Conditions (third element) are kept as they are.
function lines(list, coop, vars) {
  const out = [];
  for (const l of Array.isArray(list) ? list : []) { if (!Array.isArray(l)) continue; if (l[2] === 'coop' || l[2] === '!coop') { if ((l[2] === 'coop') === !!coop) out.push([l[0], coopText(l[1], coop, vars)]); continue; }
    out.push(l.length > 2 ? [l[0], coopText(l[1], coop, vars), l[2]] : [l[0], coopText(l[1], coop, vars)]); }
  return out;
}
const T = (s, coop, vars) => coopText(s, coop, vars);
function choice(ch, coop, vars) { return ch ? { ...ch, prompt: T(ch.prompt, coop, vars), after: ch.after ? lines(ch.after, coop, vars) : undefined, options: ch.options.map((o) => ({ ...o, t: T(o.t, coop, vars), note: T(o.note, coop, vars), log: T(o.log, coop, vars), reply: o.reply ? lines(o.reply, coop, vars) : undefined })) } : undefined; }
/**
 * Everything the shell reads from this file, with every token resolved for one session: pass the result to camphub's
 * hubData(), or spread it into story.js's exports. Call it again when the session's co-op state changes; number tokens
 * ({lost10:W}) are read from `flags` at the time of the call.
 * @param {boolean} coop
 * @param {object} [flags]  camp.flags
 */
export function hubFor(coop, flags) {
  coop = !!coop; const vars = vget(flags);
  return {
    HUB: { ...HUB, places: HUB_PLACES.map((p) => ({ ...p, line: T(p.line, coop, vars) })) },
    CAST: CAST.map((c) => ({ ...c, role: T(c.role, coop, vars), bio: T(c.bio, coop, vars) })),
    HUB_STATES,
    HUB_AMBIENT: HUB_AMBIENT.map((a) => ({ ...a, t: T(a.t, coop, vars) })),
    HUB_TALKS: HUB_TALKS.map((t) => ({ ...t, lines: lines(t.lines, coop, vars), choice: choice(t.choice, coop, vars) })),
    HUB_SCENES: HUB_SCENES.map((s) => ({ ...s, lines: lines(s.lines, coop, vars), choice: choice(s.choice, coop, vars), cards: s.cards ? s.cards.map((c) => T(c, coop, vars)) : undefined })),
    HUB_LINES: Object.fromEntries(Object.keys(HUB_LINES).map((k) => [k, lines(HUB_LINES[k], coop, vars)])),
    DECISIONS,
  };
}

// Narrative, chapters, missions and level definitions. All story is text.

export const TITLE = 'HARROW';
export const TAGLINE = 'They do not hate us. They are gathering.';

export const INTRO_CARDS = [
  'For twelve nights the green stars fell, one a night, slow and punctual, into the heath and into the sea.\n\nWe walked out to look at the pits. We took the children.',
  'Day 0.\n\nAt 4:12 in the afternoon every engine, every clock, every light on Earth stopped at once.\n\nWe called it the Quiet. We thought it was the worst thing that could happen.\n\nIt was only them clearing their throats.',
  'Day 3.\n\nThey walked up out of the pits and out of the sea in the fog.\n\nThree legs. Taller than the church. What they looked at, burned — and when the roads north were full, they stopped burning, and began to gather.',
  'They sing while they gather. Three notes, falling.\n\nPeople kneel when they hear it. Some walk toward it.\n\nWe call it the Hymn.',
  'Day 49.\n\nSixty-one of us live in the old Marlow subway. We call it the Burrow.\n\nSomebody has to go up for food, for medicine, for news.\n\nTonight it is you.',
];

export const SPEAKERS = {
  odile: { n: 'ODILE', role: 'Quartermaster', c: '#e2b36b' },
  wren: { n: 'WREN', role: 'Radio room', c: '#7fd6e0' },
  tomas: { n: 'TOMAS', role: 'Runner, retired', c: '#b8c4a0' },
  you: { n: 'YOU', role: '', c: '#d8d8d8' },
  magpie: { n: 'DACE', role: 'Magpie crew', c: '#c9a24a' },
  sys: { n: '', role: '', c: '#9aa3ad' },
  band: { n: 'LONG-WAVE', role: 'a voice, far off', c: '#8f9a86' },
};

// One of these is shown while the street is built: what the Burrow tells a runner on the steps. Each is true of the game.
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
];

// What the long-wave set picks up while you are on the surface: other people, elsewhere, telling the same six weeks.
// Played one per few minutes, in order, across raids (bleak.js keeps the place in the save), so the invasion is told
// from the first green star to the Burrow. Our own words; no real persons.
export const FRAGMENTS = [
  '…a green star over the heath again last night. That is the ninth. The Observatory will say only that they are not meteors, and that they are punctual.',
  '…repeat, the object on the common is a cylinder, some thirty yards across. The lid has come away. The public are asked, are asked most earnestly, to keep back from the edge of…',
  '…no flame and no report. The deputation was there, and then it was not. We are advised the War Office regards the matter as — one moment. One moment, please.',
  '…this is the last we shall send from this address. Every clock in the building has stopped at twelve past four. If you can hear this, you are hearing it by hand.',
  '…all roads north closed by weight of traffic. Do not go to the stations. Do not go to the river. If you have a cellar — no. Strike that. If you have an attic.',
  '…counted five of them wading in the estuary at first light. They are not hurrying. I say again, they do not hurry. Why would they?',
  '…battery at the Kessler sidings reports one machine brought down. One. They ask that it be recorded. There is no further signal from the battery.',
  '…the smoke is heavier than air. It will find the low ground and it will find you in it. Climb. When it is done it leaves a black dust: do not walk in the dust, it keeps your road for anyone to read…',
  '…ringing the bells so the next parish would know. I think now it only told the machines where the parishes were.',
  '…the weed has reached the weir. It was at the bridge on Tuesday. If you are drawing water, draw it now and boil it twice. Red water is not water…',
  '…to any station. To any station. We are forty in the crypt and the singing has stopped outside and I do not know which is worse. To any station…',
  '…they are taking people alive. Not all. They choose. We do not yet know what the choosing is for and I find I am not eager to.',
  '…there is a man going round the shelters saying the future is underground. Drains, he says, and the railway. They laughed at him in the crypt. I did not laugh. I am sending this from a tunnel.',
  '…Marlow calling. Marlow calling. We are sixty-one, we are under the line, and we answer at dusk. If the weed where you are has begun to go white — tell us. Tell everyone. Marlow, listening.',
];

// ---------------------------------------------------------------- levels
export const LEVELS = {
  // The Harrow Reach: Raid and HQ Defense are both played here. Ashgrove town in the middle, Hollow Pines to the east,
  // Kestrel Ridge to the west; each district keeps its own buildings, loot and the defence material it is the place to find.
  ow_reach: {
    name: 'The Harrow Reach', sub: 'One great map · town, pines and ridge', biome: 'suburb', size: 840, seed: 77031, env: 'dusk',
    roads: { step: [96, 90], width: 9 }, music: 'raid_dusk', amb: 'amb_wind_loop',
    regions: {
      suburb: { n: 'Ashgrove', buildings: { house_a: 6, house_b: 6, house_ruin: 3, shed: 3, shop_row: 1.3, church: 0.4, gas_station: 0.6, apartment_a: 0.9, warehouse: 0.35 }, landmarks: ['church', 'gas_station', 'shop_row', 'water_tower', 'radio_tower', 'tripod_wreck', 'gas_station', 'church'], density: 0.8, lootMul: 1.15, bloom: 0.08, siegeMat: 'rebar' },
      forest: { n: 'Hollow Pines', buildings: { shed: 5, house_ruin: 2.5, house_b: 1.2, warehouse: 0.5, water_tower: 0.3 }, landmarks: ['warehouse', 'radio_tower', 'tripod_wreck', 'water_tower', 'gas_station', 'church'], density: 0.32, lootMul: 1.35, bloom: 0.2, siegeMat: 'timber' },
      mountain: { n: 'Kestrel Ridge', buildings: { shed: 3, warehouse: 2, silo_tank: 1.2, house_ruin: 2, factory: 0.5, house_a: 1 }, landmarks: ['factory', 'radio_tower', 'radio_tower', 'tripod_wreck', 'crane', 'water_tower', 'warehouse'], density: 0.36, lootMul: 1.65, bloom: 0.45, siegeMat: 'alloy' },
    },
    tripods: 0, drones: 9, rivals: [], campList: ['scav_a', 'scav_b', 'scav_c', 'scav_d', 'scav_e', 'scav_f', 'scav_g', 'scav_h'], lootMul: 1.35, bloom: 0.2, extracts: 4, hqs: true, danger: 1,
  },
  alder: {
    name: 'Alder Close', sub: 'Marlow, north side', biome: 'suburb', size: 150, seed: 11, env: 'night',
    roads: { step: [70, 70], width: 9 }, music: 'raid_dusk', amb: 'amb_wind_loop',
    buildings: { house_a: 4, house_b: 4, house_ruin: 2, shed: 2 }, density: 0.9,
    tripods: 0, drones: 0, rivals: [], lootMul: 0.6, bloom: 0, extracts: 1, tutorial: true,
  },
  marlow: {
    name: 'Marlow Heights', sub: 'Suburb · 2 km from the Burrow', biome: 'suburb', size: 300, seed: 4207, env: 'dusk',
    roads: { step: [74, 66], width: 10 }, music: 'raid_dusk', amb: 'amb_city_dead_loop',
    buildings: { house_a: 6, house_b: 6, house_ruin: 3, shed: 3, shop_row: 1.4, church: 0.5, gas_station: 0.7, apartment_a: 0.8 },
    landmarks: ['church', 'gas_station', 'shop_row', 'subway_entrance'], density: 0.85,
    tripods: 1, drones: 1, aliens: { listener: 1 }, rivals: ['magpie'], lootMul: 1, bloom: 0, extracts: 2,
  },
  kessler: {
    name: 'Kessler Yard', sub: 'Rail freight & works · east bank', biome: 'industrial', size: 340, seed: 9131, env: 'night',
    roads: { step: [92, 84], width: 12 }, music: 'raid_night', amb: 'amb_city_dead_loop',
    buildings: { warehouse: 5, factory: 2, silo_tank: 2, apartment_a: 1, apartment_b: 1, parking_deck: 1, office_ruin: 0.6, water_tower: 1, shop_row: 0.6 },
    landmarks: ['radio_tower', 'factory', 'warehouse', 'tripod_wreck', 'subway_entrance'], density: 0.8, rail: true,
    tripods: 2, drones: 2, aliens: { listener: 1, mender: 1 }, rivals: ['magpie', 'reaver'], lootMul: 1.25, bloom: 0.15, extracts: 2,
  },
  saltmarsh: {
    name: 'Saltmarsh Harbour', sub: 'Container port · the tideline', biome: 'harbour', size: 340, seed: 617, env: 'dawn',
    roads: { step: [88, 96], width: 12 }, music: 'raid_night', amb: 'amb_harbour_loop',
    buildings: { warehouse: 4, crane: 2, silo_tank: 1.5, apartment_b: 1, shop_row: 0.8, house_ruin: 1, pier: 0 },
    landmarks: ['crane', 'warehouse', 'tripod_wreck', 'church', 'subway_entrance'], density: 0.75, water: true, containers: true,
    tripods: 2, drones: 3, aliens: { listener: 2, mender: 1, censer: 1 }, rivals: ['magpie', 'reaver', 'choir'], lootMul: 1.5, bloom: 0.6, extracts: 2,
  },
  cradle: {
    name: 'The Cradle', sub: 'City centre · where they first stood', biome: 'urban', size: 320, seed: 3, env: 'storm',
    roads: { step: [80, 80], width: 14 }, music: 'raid_night', amb: 'amb_city_dead_loop',
    buildings: { apartment_a: 4, apartment_b: 4, office_ruin: 3, parking_deck: 1.2, shop_row: 2, church: 0.5, overpass: 0.7 },
    landmarks: ['office_ruin', 'church', 'tripod_wreck', 'subway_entrance'], density: 0.95, crater: true,
    tripods: 3, drones: 3, aliens: { listener: 2, mender: 1, censer: 1, vigil: 1, sower: 1 }, rivals: ['reaver', 'choir'], lootMul: 1.9, bloom: 1, extracts: 2,
  },
  // where the baskets are emptied: you only come here in one
  pens: {
    name: 'The Pens', sub: 'A harvest yard · you do not know where', biome: 'industrial', size: 230, seed: 7741, env: 'night',
    roads: { step: [80, 74], width: 11 }, music: 'raid_night', amb: 'amb_city_dead_loop',
    buildings: { warehouse: 3, silo_tank: 2, factory: 1, office_ruin: 0.6, water_tower: 0.6 },
    landmarks: ['warehouse', 'subway_entrance'], density: 0.7,
    tripods: 1, drones: 2, aliens: { mender: 1, vigil: 1 }, rivals: ['choir'], lootMul: 0.5, bloom: 0.8, extracts: 2, pens: true,
  },
};

// Captivity: what happens when a basket closes on you. Not on the mission list.
export const PEN = {
  id: 'pen', pen: true, chapter: 2, level: 'pens', name: 'The Pens', time: 600, gleaners: 1, weather: 'fog', steps: [],
  brief: '', reward: {}, outro: [],
  radio: { start: [['you', 'Standing. I\'m standing in a row. How long have I been standing?'], ['you', 'Hundreds of them. Eyes open. Breathing in time with the Hymn. Nobody is hurt. Nobody is here.'], ['you', 'It took my pack and my guns — there is a heap of what they strip off people, past the rows. No wire. No Tomas. Find a hatch before it comes back to read me.']] },
};

// ---------------------------------------------------------------- missions
// step types: collect {item,n,kind}, use {site,prop,time,n}, reach {site}, kill {what,n}, survive {t}
export const MISSIONS = [
  {
    id: 'm0', chapter: 0, level: 'alder', name: 'The First Climb', tutorial: true, time: 0,
    brief: 'Your first night as a runner. Tomas will talk you through it on the wire.\n\nClimb out. Learn the street. Bring back whatever you can carry. Come home.',
    steps: [], reward: { food: 2, bandage: 1 },
    outro: [['tomas', 'You came back. Most don\'t, the first time. Sleep. Tomorrow Odile will have a list.']],
  },
  {
    id: 'm1', chapter: 1, level: 'marlow', name: 'First Light', time: 780,
    brief: 'Tomas ran the surface for six weeks. Now his insulin is gone and he cannot stand.\n\nThe clinic on Marlow Heights was abandoned on Day 3. Medical cabinets may still be sealed. Bring back two coolers.\n\nOne Tripod walks the Heights. Stay out of its light.',
    steps: [
      { type: 'collect', item: 'q_medicine', n: 2, kind: 'medical', text: 'Find insulin coolers in medical cabinets' },
    ],
    radio: { start: [['odile', 'Two coolers, runner. The cabinets are white with a red cross. Don\'t loot what you can\'t carry home.'], ['tomas', 'When the light sweeps toward you — stop running. It sees movement first. Get low. Get behind something that is not you.']],
      step: [[['wren', 'That\'s both. Hatches are marked on your compass. Don\'t be clever. Just come back.']]] },
    reward: { food: 3, a9: 24, bandage: 2 }, money: 120,
    outro: [['odile', 'He\'s sleeping. Colour\'s back in him.'], ['tomas', 'You bought me a month. I\'ll spend it teaching you not to die.']],
  },
  {
    id: 'm2', gleaners: 1, chapter: 1, level: 'marlow', name: 'Dead Air', time: 840,
    brief: 'Wren has a long-wave set that survived the Quiet in a biscuit tin. It needs valves and crystals.\n\nElectronics shops, tool chests, garages. Four components.\n\nWren says the Hymn is not a sound. It is a transmission. She wants to listen properly.',
    steps: [
      { type: 'collect', item: 'q_radio', n: 4, kind: 'tool', text: 'Scavenge radio components from tool chests' },
    ],
    radio: { start: [['wren', 'I can hear something under the Hymn. Like counting. Get me those parts and I\'ll tell you what it\'s counting.'], ['tomas', 'Word from the last runners: there\'s a second kind walking the Heights. Broad back, baskets slung off it. It doesn\'t burn houses. It reaches into them. They\'re calling it a Gleaner.'], ['odile', 'Magpies have been working the Heights. They steal, mostly. Mostly.']],
      step: [[['wren', 'Four. That\'s the whole set. Bring them down, carefully — they\'re older than both of us.']]] },
    reward: { elec: 4, a9: 20, flare: 2 }, money: 160,
    outro: [['wren', 'It works. I can hear other shelters. Faint. Brighton. Calais. A woman in Oslo reading names.'], ['wren', 'And I can hear them. The machines. They aren\'t singing to us. They\'re singing to each other. Reporting.']],
  },
  {
    id: 'm3', gleaners: 1, chapter: 1, level: 'marlow', name: 'Magpies', time: 840, def: { env: 'ember' }, // (the towns to the south are burning)
    brief: 'Three crates of Burrow supplies went missing from the north cache. Stencilled, numbered, ours.\n\nA Magpie crew has made camp on the Heights. Take the crates back.\n\nOdile says: shoot if you must. Tomas says: every shot is a dinner bell for the Tall Ones.',
    steps: [
      { type: 'collect', item: 'q_supplies', n: 3, kind: 'crate', camp: 'magpie', text: 'Recover Burrow supply crates from the Magpie camp' },
    ],
    radio: { start: [['odile', 'Their camp will have a fire. Idiots. You\'ll see it before they see you.'], ['tomas', 'They\'re not evil, runner. They\'re hungry. So are we. That\'s the whole war, down here.']],
      step: [[['odile', 'All three. Good. Now walk, don\'t run — you\'re carrying sixty people\'s breakfast.']]] },
    reward: { food: 6, water: 4, w_shotgun: 1, a12: 10 }, money: 220, rivalBoost: 1,
    outro: [['odile', 'Counted and shelved. The Magpies sent a boy to the east gate with a white rag. They want to talk.'], ['tomas', 'So talk. People who steal can also trade. People who trade can also warn you.']],
  },
  {
    id: 'm4', gleaners: 1, chapter: 2, level: 'kessler', name: 'Cold Iron', time: 900,
    brief: 'The generator is dying, and the Burrow with it: pumps, air, Wren\'s radio.\n\nKessler Yard had a works depot. Tool chests and military cases there should hold an injector, a regulator and a belt.\n\nTwo Tripods walk the Yard. And Reavers — they do not steal. They take everything, including you.',
    steps: [
      { type: 'collect', item: 'q_generator', n: 3, kind: 'tool', text: 'Find generator parts in the works depot' },
    ],
    radio: { start: [['wren', 'Kessler\'s open ground. Long sight lines. Use the wagons.'], ['odile', 'If you see red armbands, do not wave.']],
      step: [[['wren', 'That\'s the set. I\'ll have the lights back by morning. Our kind of morning.']]] },
    reward: { fuel: 2, a556: 30, medkit: 1 }, money: 300,
    outro: [['odile', 'Hear that? That hum is every child down here breathing easier.'], ['wren', 'Power means I can run the big antenna. I need recordings — close. Closer than anyone sane would get.']],
  },
  {
    id: 'm5', gleaners: 1, chapter: 2, level: 'kessler', name: 'What They Leave', time: 900, def: { env: 'murk' }, // (the day after the black smoke)
    brief: 'The army killed one. One. It lies across the Kessler sidings where it fell on Day 9.\n\nWren wants what is inside it: a core, if the cradle is intact. Nobody has brought one back.\n\nThe others come to stand over it sometimes. Nobody knows why.',
    steps: [
      { type: 'reach', site: 'tripod_wreck', text: 'Reach the fallen Tripod on the sidings' },
      { type: 'collect', item: 'core', n: 1, kind: 'core', site: 'tripod_wreck', text: 'Take the core from its cradle' },
    ],
    radio: { start: [['wren', 'The core will be warm. It will be heavy. It will feel like carrying someone asleep. Don\'t think about it.']],
      step: [[['tomas', 'God. Look at the size of it. And they got it with artillery and forty men. You\'ve got a rucksack.']], [['wren', 'You have it? It\'s — I can hear it from here. Run. They know. They ALL know.']]] },
    onStep: { 1: { alertAll: true } },
    reward: { shard: 3, a308: 10, w_rifle: 1 }, money: 420,
    outro: [['wren', 'It isn\'t a battery. It\'s a memory. It\'s full of places — every place it walked, every person it gathered.'], ['wren', 'They\'re not killing us. They\'re taking us somewhere. And this thing remembers where.']],
  },
  {
    id: 'm6', gleaners: 1, chapter: 2, level: 'kessler', name: 'Listening Post', time: 960,
    brief: 'Wren has built three recorders out of dictaphones and prayer. They must be planted where the Hymn is loudest: the radio mast, the works, the wreck.\n\nStand still and let them turn while the machines sing overhead.\n\nThis is the stupidest thing we have ever asked of you.',
    steps: [
      { type: 'use', sites: ['radio_tower', 'factory', 'tripod_wreck'], prop: 'radio_set', time: 9, n: 3, item: 'q_recorder', text: 'Record the Hymn at three sites' },
    ],
    radio: { start: [['wren', 'Nine seconds each. Don\'t breathe on the microphone.']],
      step: [[['wren', 'That\'s three. Three notes, three machines, three recordings. Come home and I\'ll show you what they add up to.']]] },
    reward: { elec: 6, emp: 1, a556: 30 }, money: 480,
    outro: [['wren', 'Played backwards, slowed forty times, the Hymn is a map. A route. It ends in the middle of the city — the place they first stood up.'], ['wren', 'We\'re calling it the Cradle. Everyone they\'ve gathered is there. Alive. I think they\'re alive.'], ['odile', 'Then we need more hands than we have. The harbour runners went quiet a week ago. Find them.'], ['tomas', 'Three of those runners I trained myself. I\'ll walk the Heights tonight and pick up their trail. Don\'t argue with me — you bought me a month, and I mean to spend it.']],
  },
  {
    id: 'mt', gleaners: 1, chapter: 3, level: 'marlow', name: 'The Empty Chair', time: 900, noTomas: true, rescue: 'tomas', def: { env: 'night' },
    brief: 'Tomas went up alone to find the harbour runners\' trail. At ten past three his wire cut out in the middle of a word.\n\nWren heard the Hymn, and then the falling note a Gleaner makes when a basket closes.\n\nIt is still walking Marlow Heights, and he is in the cage on its back. An EMP charge will buckle it and spill the baskets. So will gunfire on the cage latch — thirty rounds of anything.\n\nGet under it. Bring him home.',
    steps: [
      { type: 'rescue', n: 1, text: 'Free Tomas from the Gleaner\'s baskets' },
    ],
    radio: { start: [['wren', 'His chair is empty and his tea is still warm. I can\'t — just go. Please.'], ['odile', 'Odile here. The one carrying him has full baskets: you\'ll see them lit. EMP it, or shoot the latch where the ribs meet. Don\'t let it take you too.']],
      step: [[['wren', 'He\'s out? He\'s OUT — I can hear him swearing on the open channel. He\'s making for the hatch. Go with him.']]] },
    reward: { emp: 1, medkit: 2, a556: 40 }, money: 500,
    outro: [['tomas', 'I was in the row eleven hours. Wren says eleven. It felt like a Sunday afternoon.'], ['tomas', 'It went through me a year at a time. Every street I ever ran. And I watched it take them — not steal them. Copy them. Careful as a clerk.'], ['tomas', 'I can\'t remember my daughter\'s middle name. I knew it yesterday. It knows it now.'], ['odile', 'Then we get it back. All of it. From all of them.']],
  },
  {
    id: 'm7', gleaners: 1, chapter: 3, level: 'saltmarsh', name: 'Tideline', time: 960, def: { env: 'silent' }, // (the hour before dawn)
    brief: 'Four of our runners went to Saltmarsh for fishing gear eight days ago. None came back.\n\nSomething is growing down there. Glass, almost. It spreads from where the machines stand at night.\n\nFind the runners. If you cannot bring them home, bring their tags.',
    steps: [
      { type: 'collect', item: 'q_tags', n: 4, kind: 'body', scatter: true, text: 'Find the lost runners\' packs' },
    ],
    radio: { start: [['odile', 'Mira. Anselm. The Okafor twins. Say their names when you find them. Someone should.'], ['tomas', 'The grey ones in the white coats — the Choir. They think the Hymn is God. They\'ll hold you down and wait for the light.']],
      step: [[['odile', '...All four. Bring the tags. I\'ll put them on the wall with the others.']]] },
    reward: { medkit: 2, a308: 12, pk_ruck: 1 }, money: 520,
    outro: [['odile', 'Four more names. The wall is nearly full.'], ['wren', 'Anselm\'s pack had a notebook. He was sketching the growth. He says it grows toward the Cradle. Like it\'s pointing.']],
  },
  {
    id: 'm8', gleaners: 1, chapter: 3, level: 'saltmarsh', name: 'Lattice', time: 960, def: { env: 'squall' }, // (hard rain and thunder)
    brief: 'Wren calls the growth the Bloom. It carries the Hymn the way wire carries current.\n\nIf we can make it carry something else — the Hymn turned inside out — the machines near it may simply stop.\n\nShe needs four living samples, cut from the largest stands. The machines tend those stands like gardeners.',
    steps: [
      { type: 'collect', item: 'q_sample', n: 4, kind: 'alien', text: 'Cut samples from the Bloom' },
    ],
    radio: { start: [['wren', 'Cut near the bright veins. Don\'t touch it with bare hands. Anselm did. Read his notebook.']],
      step: [[['wren', 'Four jars. Keep them upright. Keep them in the dark. If they start singing, sing louder.']]] },
    reward: { shard: 4, emp: 1, stim: 2 }, money: 600,
    outro: [['wren', 'It works. I played the inverted Hymn into a jar and the Bloom went grey and brittle. Dead.'], ['wren', 'A big enough pulse, in the right place, and every machine in the Cradle goes blind. Twelve seconds. Maybe more.'], ['tomas', 'Twelve seconds to free how many thousand people? ...Then we\'ll need the Magpies after all.']],
  },
  {
    id: 'm9', gleaners: 1, chapter: 3, level: 'saltmarsh', name: 'Thieves\' Truce', time: 900,
    brief: 'Dace, who leads the Magpies, will bring her crews to the Cradle — for a price. Reavers have taken the Magpies\' cache on the container quay.\n\nBreak the Reavers there. Dace\'s people will not shoot you today. Probably.\n\nGunfire brings the Tall Ones. Let it. Let them do some of the work.',
    steps: [
      { type: 'kill', what: 'reaver', n: 5, text: 'Break the Reaver crew on the quay' },
    ],
    truce: 'magpie', rivalBoost: 2,
    radio: { start: [['magpie', 'Runner. We shoot the red armbands, you shoot the red armbands, nobody shoots each other. Simple enough even for mole people.'], ['odile', 'I don\'t trust her. Trust her anyway.']],
      step: [[['magpie', 'That\'s the last of them. Huh. You\'re worth more alive. Tell the old woman we\'ll be at the Cradle.']]] },
    reward: { a556: 60, w_carbine: 1, ar_vest: 1 }, money: 700,
    outro: [['odile', 'Forty Magpies, twenty of ours, and a machine built from dictaphones.'], ['tomas', 'I\'ve gone to war with less. Not much less.']],
  },
  {
    id: 'm10', gleaners: 1, chapter: 4, level: 'cradle', name: 'Blackout', time: 1020,
    brief: 'The Cradle: the crater where they first stood up, ringed with Bloom, three machines walking the rim.\n\nPlant Wren\'s three pulse beacons where the Bloom is thickest. When all three are live, the Bloom will carry the inverted Hymn into every machine that touches it.\n\nNobody has walked into the Cradle and walked out. Be the first.',
    steps: [
      { type: 'use', sites: ['office_ruin', 'church', 'tripod_wreck'], prop: 'beacon', time: 8, n: 3, item: 'q_beacon', text: 'Plant three pulse beacons around the Cradle' },
    ],
    radio: { start: [['wren', 'They\'ll hear the beacons warming up. Each one you plant, the rim gets angrier.'], ['tomas', 'Head down. Count your steps between cover. You know how to do this now.']],
      step: [[['wren', 'Three live. I can see it on the scope — the whole Bloom is ringing. Get out. Tomorrow we finish it.']]] },
    onStep: { 0: { alertAll: true } },
    reward: { emp: 2, a50: 6, medkit: 2 }, money: 900,
    outro: [['wren', 'The beacons are holding. One machine at the centre isn\'t affected. Bigger than the others. The rest report to it.'], ['odile', 'Then that\'s the one.']],
  },
  {
    id: 'm11', gleaners: 1, chapter: 4, level: 'cradle', name: 'Harrow', time: 1200, finale: true,
    brief: 'The Matriarch stands over the pens at the centre of the Cradle. While it stands, the others will wake.\n\nPulse it. Break its eye while it is blind. An EMP charge buys twelve seconds; the Longbow does the rest. Small arms will only work on the open eye.\n\nSixty-one people are waiting underground. Thousands more are waiting in the pens.\n\nBring it down.',
    steps: [
      { type: 'kill', what: 'matriarch', n: 1, text: 'Bring down the Matriarch' },
    ],
    boss: true, truce: 'magpie', rivalBoost: 1,
    radio: { start: [['wren', 'EMP, then the eye. EMP, then the eye. It will learn. Be faster than it learns.'], ['magpie', 'We\'ll keep the Reavers off your back, mole. Don\'t make us regret the walk.'], ['tomas', 'Whatever happens — you were the best of us. Go.']],
      step: [[['wren', 'It\'s down. It\'s DOWN. The pens are opening — I can hear them on every band — people. People.']]] },
    reward: { core: 1 }, money: 2000,
    outro: [],
  },
];

export const CHAPTERS = [
  { n: 'Prologue', t: 'The Quiet', d: 'Day 49. Your first climb.' },
  { n: 'Chapter I', t: 'Below', d: 'Sixty-one people. One staircase to the sky.' },
  { n: 'Chapter II', t: 'The Hymn', d: 'They are not singing to us.' },
  { n: 'Chapter III', t: 'Bloom', d: 'It grows toward the place they first stood.' },
  { n: 'Chapter IV', t: 'Last Light', d: 'Twelve seconds of silence.' },
];

export const ENDING_CARDS = [
  'The Matriarch fell across the pens at 5:40 in the morning.\n\nThe others stopped where they stood, all across the city, lenses dark, like trees.',
  'Eleven thousand people walked out of the Cradle that day. They did not remember the weeks. They remembered a song.',
  'Wren says the machines in Calais are still walking. And Oslo. And everywhere the long-wave reaches.\n\nBut she is on the radio now, every night, reading out how it was done.',
  'Sixty-one people climbed the staircase at Marlow and stood in the open air.\n\nIt was raining. Nobody went back down.',
  'HARROW\n\nThank you for playing.',
];

// Collectible pages found in raids (lore).
export const PAGES = [
  ['Day 3 — a child\'s exercise book', 'It stepped over our house. It did not look down. Dad said do not look up so I did not look up. Its foot was on the Hendersons\' car and the car was flat like paper.'],
  ['Day 5 — army field notebook', 'Small arms ineffective. 30mm ineffective. Lt. Aubrey reports the lens assembly opens before it fires — a second, perhaps two. Hit recorded on open lens: machine staggered. Recommend all fire be held for the eye.'],
  ['Day 8 — receipt roll, pharmacy', 'If you are reading this I have gone to the light. I know how that sounds. But you have not heard it up close. It knows my name. It knows everybody\'s name.'],
  ['Day 12 — Magpie slate', 'RULES. 1 Take from the dead first. 2 Take from the Burrow second, they have plenty. 3 Never take a fire to a roof. 4 If the Tall sings, drop it all and RUN. Loot is loot. Legs are legs.'],
  ['Day 19 — taped to a lamp post', 'ELLIE — WE WAITED UNTIL THE 14TH. GONE TO GRAN\'S BY THE RAILWAY. THE BACK DOOR KEY IS WHERE IT ALWAYS IS. WE LOVE YOU. WE LOVE YOU. WE LOVE YOU.'],
  ['Day 23 — engineer\'s log, Kessler', 'The fallen one is not dead. Not as we mean it. At night the core lights and the others come and stand around it for an hour. I think it is telling them what it saw.'],
  ['Day 30 — hymn sheet, reverse', 'Brother Amias says the Tall Ones are angels with the gentleness burnt off. I held a woman down for them yesterday. She thanked me as it lifted her. She THANKED me.'],
  ['Day 33 — Anselm\'s notebook', 'The Bloom is warm at the veins. Cut it and it goes on ringing for an hour. Touched it bare-handed — heard my mother calling me in for tea. She has been dead nine years.'],
  ['Day 41 — Reaver wall scrawl', 'NO BURROWS. NO GODS. NO TOMORROW. EAT TODAY.'],
  ['Day 44 — Wren\'s working', '3 notes. Period 7.2 s. Sub-carrier 41 Hz. It isn\'t language. It\'s inventory. Every Hymn is a list of what was gathered and where it was taken. They\'re keeping us. Why are they KEEPING us?'],
  ['Day 47 — Tomas, to whoever runs next', 'You will want to help people you meet up there. Sometimes you can. Mostly, the kindest thing you can do is make it home with the bag full. Forgive yourself in advance.'],
  ['Day 48 — unsigned', 'I saw the pens from the multi-storey. Thousands. Standing in rows, swaying, eyes open. Not one of them hurt. A machine walks the rows all night like a nurse.'],
  // found only inside the Pens
  ['The Pens — scratched on a fence post', 'ROW 14. IF YOU CAN READ THIS YOU ARE STILL YOU. SAY YOUR NAME. SAY YOUR STREET. SAY WHAT YOU ATE ON YOUR BIRTHDAY. KEEP SAYING IT.', 'pen'],
  ['The Pens — a tally on cardboard', 'It comes down the row once a night. It stops at each of us for as long as a song. When it moves on, something I knew is gone and I cannot tell what. Eleven nights. I have stopped being afraid, and that frightens me more than anything.', 'pen'],
  ['The Pens — in a child\'s hand', 'the big one in the middle has all of us in it. mum is in there and she is still talking. I heard her. she is not in mum anymore she is in there', 'pen'],
  // (new pages are only ever added below this line: saves keep the pages a runner has found by their place in this list)
  // The six weeks, in order: the falling stars, the first pit, the ray, the roads, the smoke, the weed, the Burrow.
  ['Twelve nights before — an almanac, margin', 'Green again, a little after midnight, and slow. Not like a shooting star at all. More like something being lowered. That is the fourth. Father says the papers would have told us if it mattered.'],
  ['Nine nights before — observatory log sheet', '00:14. Seventh object. Same bearing, same hour, same colour. Whatever is sending them keeps better time than we do. I have stopped writing "meteor". I have not yet found the word to put in its place.'],
  ['Six nights before — picture postcard, unsent', 'We all walked out to the common to see where it came down. There is a great hole and a thing like a boiler lying in it, too hot to go near. A man was selling ginger beer. The children were so good. Wish you were here.'],
  ['Five nights before — constable\'s pocket book', 'Crowd of perhaps three hundred at the pit. Requested they keep back. At 19:40 the end of the cylinder was observed to be turning. It is being unscrewed. It is being unscrewed from the inside.'],
  ['Four nights before — on the back of a hymn number card', 'They sent three men down with a white flag on a pole, to show we knew what manners were. There was a light, I think. No noise at all. Then there were three shapes on the sand and the pole was still falling.'],
  ['Four nights before — scorched page, heath side', 'The pines went all at once, the whole wood, like a struck match. I saw a man run with his coat alight and then I saw his coat go on a little way without him. It makes no sound. Nobody tells you it makes no sound.'],
  ['Three nights before — territorial\'s letter home', 'We have the guns dug in along the ridge and the major says the thing cannot climb out of its hole, it is too heavy for our air. So do not worry, Mam. We can hear them hammering down there all night. They are building something.'],
  ['Day 0 — station master\'s board, chalk', '4:12 — ALL SIGNALS DARK. 4:12 — TELEGRAPH DEAD. 4:12 — MY WATCH. Every clock in the station has stopped on the same minute. I have sixty people on platform two asking me when the next train is. There is no next train.'],
  ['Day 1 — luggage label, tied to a pram', 'IF FOUND: this is Alma Reyes-Whitlow, aged two. Her mother went back for the baby\'s things at the corner of Tanner Row and I could not hold the crowd. Take her NORTH. Do not wait for me as I did not wait.'],
  ['Day 2 — a carter\'s tally book', 'Six miles since dawn. Road solid, hedge to hedge. A gentleman offered me forty pounds for the cart, then a gold watch, then he tried to take it. Left the piano at the crossroads. Left the old lady\'s trunk at the bridge. God forgive me, nearly left the old lady.'],
  ['Day 3 — ferry ticket, pencilled over', 'They would not let the gangway up, so many were on it. Then the fog came apart and there it stood in the river to its knees, taller than the cranes, and everyone went quiet together as you do in church. The steamer is still there. I am not sure why I am.'],
  ['Day 9 — gunner\'s notebook, Kessler sidings', 'We got one. Put that down first so it is written somewhere: number three gun put a shell through the hood and it came down across the sidings like a tree. The other two did not hurry. They stooped over it a while. Then they turned the ray along our line like a man watering a border.'], // (the one machine the army killed: the same that lies across the Kessler sidings in Chapter II. It keeps its place in this list; saves go by place)
  ['Day 6 — curate\'s sermon notes, struck through', 'I had meant to speak on the patience of Job. I find I cannot. I rang the bell this morning from habit and nine people came, and all through the prayer I could hear it answering from the river, the three notes, coming down. I shall not ring it again. It is cracked now in any case.'],
  ['Day 9 — chalked on a cellar door, copied', 'BLACK SMOKE CAME DOWN THE HILL ON THE 9TH. IT LIES LIKE WATER — GO UP, NOT DOWN. ATTICS LIVED. CELLARS DID NOT. DO NOT OPEN THIS DOOR. THERE ARE ELEVEN OF US INSIDE AND WE DO NOT NEED TO BE LOOKED AT.'],
  ['Day 11 — district nurse\'s case book', 'The powder it leaves is fine as soot and it takes a print like snow. I followed a child\'s feet through it for two streets this morning. They went to the end of Cooper\'s Lane. They did not come back and they did not go on.'],
  ['Day 15 — angler\'s diary', 'The brook is red. Not stained: grown. A weed like nothing in the books, fat and wet, with pods on it, and it has choked the mill race in four days. It likes water. It is in the gutters now. Pulled some. It bleeds, and the smell stays on your hands.'],
  ['Day 21 — artilleryman, to no one', 'We\'re beat, and the sooner that\'s said the sooner we can start. Not on top — that\'s theirs now. Under. Drains, tunnels, the railway. Men who can keep quiet and keep fit. Not the ones who\'ll want rescuing. I\'ve seen the Marlow line. It\'s dry and it\'s deep.'],
  ['Day 26 — the same hand, a different pencil', 'Sixty-one, and I did not pick one of them. They just came down the steps and Odile started a list. So much for my race of hard men. We have a schoolmistress, two cooks, a man who tunes pianos. He says the rails carry sound. He may be the most use of all of us.'],
  ['Day 38 — pressed in a field guide', 'The first of the weed is dying. It goes white from the root and stands there like coral, and it breaks if you look at it — I put my boot through a bank of it and they heard me three streets off. Something of ours is eating it. Something small. I could have wept.'],
  ['Day 46 — Burrow day-book, Odile', 'Wren heard one of them cry out last night, alone, far to the east, and nothing answered it. She says it went on for an hour. She says she has never heard one unanswered before. I am not writing down what I hope that means. Rations as yesterday.'],
  ['Day 34 — Anselm\'s notebook, the next leaf', 'Wren will have her name for it, and so in the day-book it is the Bloom. But it is the red weed and nothing else: the same that choked the mill race and reddened the brook, only here, near the place they first stood, it stands thick as a hedge, and it rings.'],
];

// the last card depends on how you left things with the Magpies
export function endingCards(magpieRep) {
  const c = ENDING_CARDS.slice(0, -1);
  if (magpieRep >= 3) c.push('Dace walked out of the Cradle beside Odile, arguing about who owed whom.\n\nThe Magpies took the north bank. They leave a tin of something on the Marlow steps on the first of every month. Nobody has ever seen who brings it.');
  else if (magpieRep <= -3) c.push('The Magpies did not come to the Cradle.\n\nThey are still out there, north of the river. They do not trade with the Burrow, and they do not forget.');
  c.push(ENDING_CARDS[ENDING_CARDS.length - 1]); return c;
}

export const TUTORIAL = [
  { id: 'move', text: 'LEFT THUMB: move.  RIGHT THUMB: look around.', kb: 'WASD to move. Mouse to look.', check: 'moved' },
  { id: 'crouch', text: 'Tap CROUCH. Crouched, you are quiet and hard to see.', kb: 'Press C to crouch.', check: 'crouched' },
  { id: 'loot', text: 'A supply crate is marked ahead. Walk to it and hold SEARCH.', kb: 'Walk to the crate and hold E.', check: 'looted' },
  { id: 'take', text: 'Tap items to take them. TAKE ALL grabs everything that fits.', kb: 'Click items to take them.', check: 'tookItem' },
  { id: 'hide', text: 'A TRIPOD. Stay crouched. Stay out of the searchlight. Put a wall between you and it.', kb: 'A TRIPOD. Crouch. Stay out of the light.', check: 'tripodPassed' },
  { id: 'shoot', text: 'A Lantern probe is scouting for it. Hold AIM, then FIRE. Bring it down before it calls.', kb: 'Hold right mouse to aim, left to fire. R reloads.', check: 'droneKilled' },
  { id: 'heal', text: 'You are bleeding. Tap the medical button to bandage.', kb: 'Press Q to bandage.', check: 'healed' },
  { id: 'extract', text: 'Get to the hatch marked on your compass. Hold EXTRACT. Whatever you carry out is yours. Die, and it stays here.', kb: 'Reach the hatch. Hold E to extract.', check: 'extracted' },
];

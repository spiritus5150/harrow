// Narrative, chapters, missions and level definitions. All story is text.

// The campaign is THE SMALLEST THINGS. Its words live in ./campaign/*.js (lore: cards, chapters, speakers, endings;
// pages: the fifty found pages; hub: the shelter, its people, scenes and board; coop: the {tokens}) and its missions in
// ./campaign/missions/cNN.js, one file each. This file is what the rest of the game imports: it passes those on, and
// keeps the level table, the Pens and the training yard. The old campaign (m0–m11) is ./campaign/legacy.js.
// (No local declaration may share a name with a re-export below: a local one silently wins.)
import { PEN_START } from './campaign/lore.js';
import { PAGES, pagesIn, pageText, pageById } from './campaign/pages.js';
import { CAMPAIGN_MISSIONS, flagTest } from './campaign/missions/index.js';
import { LEGACY_MISSIONS } from './campaign/legacy.js';

export * from './campaign/hub.js';
export { TITLE, ENDINGS, ENDING, endingFor, CAMPAIGN, FLAGS, MISSION_ORDER, missionOrder, nextMission, NUMBERS, trust, columnSize, wireSpeaker, fragments, PEN_START, RESIDENT_VOICES, LOADING_NEW, MACHINES, TAGLINE, INTRO_CARDS, INTRO, SPEAKERS, LOADING, FRAGMENTS, CHAPTERS, TIPS_VOICE, manualBurrow, freedFor, c10Souls, c10Stair, c10Dead } from './campaign/lore.js';
export { PAGES, PAGE_COUNT, pageById, pagesIn, pageText, pagesFor, migratePages, pagesFound } from './campaign/pages.js';
export { coopText, coopAll, coopVariant, COOP_VARIANTS } from './campaign/coop.js';
export { CAMPAIGN_MISSIONS, campaignMission, isCampaign, missionFor, missionLines, flagTest } from './campaign/missions/index.js';
export { LEGACY_MISSIONS, legacyEnding } from './campaign/legacy.js';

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
  // ---- the story campaign's own places (camplevels.js lays each out by hand from the seed; anchors and routes are listed in LEVELS_API.md).
  // Nothing walks in them unless the mission says so: tripods, drones, aliens and rivals are the script's to add.
  heath: { camp: 'heath', noSkyline: true, civil: true, whole: true, name: 'Alder Close', sub: 'Marlow, north side · the common', biome: 'suburb', size: 300, seed: 1898, env: 'night', roads: { width: 7 }, music: 'raid_dusk', amb: 'amb_wind_loop', tripods: 0, drones: 0, rivals: [], lootMul: 0.5, bloom: 0, bleakOff: true, weedMul: 0 },
  harbour: { camp: 'harbour', haze: 0.7, name: 'Saltmarsh Quay', sub: 'The old harbour · the last boats', biome: 'harbour', size: 420, seed: 6170, env: 'dawn', roads: { width: 9 }, music: 'raid_night', amb: 'amb_harbour_loop', tripods: 0, drones: 0, rivals: [], lootMul: 0.9, bloom: 0, weed: 'young' },
  weir: { camp: 'weir', name: 'Hollin Weir', sub: 'Four miles upriver', biome: 'forest', size: 320, seed: 5807, env: 'forest', roads: { width: 5 }, music: 'raid_dusk', amb: 'amb_wind_loop', tripods: 0, drones: 0, rivals: [], lootMul: 0.8, bloom: 0.3, weed: 'dying', noDogs: true },
  drowned: { camp: 'weir', flood: 1, name: 'The Drowned Meadows', sub: 'The river, below the weir', biome: 'forest', size: 320, seed: 5843, env: 'murk', roads: { width: 5 }, music: 'raid_night', amb: 'amb_wind_loop', tripods: 0, drones: 0, rivals: [], lootMul: 0.9, bloom: 0.4, weed: 'grown', noDogs: true },
  ruinhouse: { camp: 'ruinhouse', noSkyline: true, name: 'No. 3 Mill Row', sub: 'On the lip of the pit', biome: 'forest', size: 120, seed: 5866, env: 'dusk', roads: { width: 4 }, music: 'raid_night', amb: 'amb_wind_loop', tripods: 0, drones: 0, rivals: [], lootMul: 0, bloom: 0, weed: 'young', noDogs: true, noBirds: true },
  pensworks: { camp: 'pensworks', name: 'The Pens', sub: 'Inside the wire', biome: 'industrial', size: 300, seed: 7766, env: 'night', roads: { width: 8 }, music: 'raid_night', amb: 'amb_city_dead_loop', tripods: 0, drones: 0, rivals: [], lootMul: 0.3, bloom: 0, pens: true, weed: 'grown', mood: { fog: 0x0b1a18, top: 0x030706, hor: 0x143428, hemi: 0x6a9484, dens: 0.8 } },
  // the Pens with Cattle Market Street outside the gate (c14: the bell walk and the Pens are one raid). Dawn under the same green mood: clear the mood for the street.
  pens_street: { camp: 'pensworks', street: true, sector: 128, lean: true, name: 'Cattle Market Street', sub: 'The way to the Pens', biome: 'industrial', size: 660, seed: 7766, env: 'dawn', roads: { width: 13 }, music: 'raid_night', amb: 'amb_city_dead_loop', tripods: 0, drones: 0, rivals: [], lootMul: 0.3, bloom: 0, pens: true, weed: 'grown', mood: { fog: 0x0b1a18, top: 0x030706, hor: 0x143428, hemi: 0x6a9484, dens: 0.8 } },
  longacre: { camp: 'longacre', sector: 128, lean: true, noSkyline: true, name: 'Long Acre', sub: 'The north road · the line behind you', biome: 'suburb', size: 540, seed: 7712, env: 'ember', roads: { width: 9 }, music: 'raid_night', amb: 'amb_city_dead_loop', tripods: 0, drones: 0, rivals: [], lootMul: 0.6, bloom: 0, weed: 'grown' },
  exodus: { camp: 'exodus', name: 'The Coast Road', sub: 'Everybody had the same idea', biome: 'suburb', size: 900, seed: 5501, env: 'dawn', roads: { width: 10 }, music: 'raid_dusk', amb: 'amb_wind_loop', tripods: 0, drones: 0, rivals: [], lootMul: 1.1, bloom: 0, weed: 'young' },
  northcoast: { camp: 'northcoast', noSkyline: true, name: 'The North Shore', sub: 'Past the Reach', biome: 'mountain', size: 440, seed: 9080, env: 'alpine', roads: { width: 6 }, music: 'raid_dusk', amb: 'amb_harbour_loop', tripods: 0, drones: 0, rivals: [], lootMul: 0.4, bloom: 0, bleakOff: true, weedMul: 0 },
  // ---- the towns as the campaign finds them at other hours (def.variant; a mission may also put { variant } in its own def over any town)
  marlow_before: { variant: 'first_night', lean: true, noSkyline: true, whole: true, name: 'Marlow Heights', sub: 'The night before', biome: 'suburb', size: 300, seed: 4207, env: 'night', roads: { step: [74, 66], width: 10 }, music: 'raid_dusk', amb: 'amb_wind_loop', buildings: { house_a: 6, house_b: 6, house_ruin: 3, shed: 3, shop_row: 1.4, church: 0.5, gas_station: 0.7, apartment_a: 0.8 }, landmarks: ['church', 'gas_station', 'shop_row', 'subway_entrance'], density: 0.85, tripods: 0, drones: 0, rivals: [], lootMul: 0.4, bloom: 0, extracts: 2 },
  marlow_burning: { variant: 'burning', lean: true, name: 'Marlow Heights', sub: 'Every ringed house alight', biome: 'suburb', size: 300, seed: 4207, env: 'ember', roads: { step: [74, 66], width: 10 }, music: 'raid_night', amb: 'amb_city_dead_loop', buildings: { house_a: 6, house_b: 6, house_ruin: 3, shed: 3, shop_row: 1.4, church: 0.5, gas_station: 0.7, apartment_a: 0.8 }, landmarks: ['church', 'gas_station', 'shop_row', 'subway_entrance'], density: 0.85, tripods: 0, drones: 0, rivals: [], lootMul: 0.8, bloom: 0, extracts: 2 },
  marlow_occupied: { variant: 'occupied', lean: true, name: 'Marlow Heights', sub: 'Theirs now', biome: 'suburb', size: 300, seed: 4207, env: 'dusk', roads: { step: [74, 66], width: 10 }, music: 'raid_night', amb: 'amb_city_dead_loop', buildings: { house_a: 6, house_b: 6, house_ruin: 3, shed: 3, shop_row: 1.4, church: 0.5, gas_station: 0.7, apartment_a: 0.8 }, landmarks: ['church', 'gas_station', 'shop_row', 'subway_entrance'], density: 0.85, tripods: 0, drones: 0, rivals: [], lootMul: 0.9, bloom: 0.5, extracts: 2 },
  // (Marlow as the base entry lays it out, to the centimetre and the anchor, drawn the campaign's way: crumbs merged, cull to the sector's box. For c01, c02 and any mission staged on plain `marlow`)
  marlow_story: { lean: true, name: 'Marlow Heights', sub: 'Suburb · 2 km from the Burrow', biome: 'suburb', size: 300, seed: 4207, env: 'dusk', roads: { step: [74, 66], width: 10 }, music: 'raid_dusk', amb: 'amb_city_dead_loop', buildings: { house_a: 6, house_b: 6, house_ruin: 3, shed: 3, shop_row: 1.4, church: 0.5, gas_station: 0.7, apartment_a: 0.8 }, landmarks: ['church', 'gas_station', 'shop_row', 'subway_entrance'], density: 0.85, tripods: 1, drones: 1, aliens: { listener: 1 }, rivals: ['magpie'], lootMul: 1, bloom: 0, extracts: 2 },
  marlow_smoke: { variant: 'smoke', lean: true, name: 'Marlow Heights', sub: 'Under the black smoke', biome: 'suburb', size: 300, seed: 4207, env: 'murk', roads: { step: [74, 66], width: 10 }, music: 'raid_night', amb: 'amb_city_dead_loop', buildings: { house_a: 6, house_b: 6, house_ruin: 3, shed: 3, shop_row: 1.4, church: 0.5, gas_station: 0.7, apartment_a: 0.8 }, landmarks: ['church', 'gas_station', 'shop_row', 'subway_entrance'], density: 0.85, tripods: 0, drones: 0, rivals: [], lootMul: 1, bloom: 0, extracts: 2 },
  cradle_after: { variant: 'after', lean: true, name: 'The Cradle', sub: 'Day 91', biome: 'urban', size: 320, seed: 3, env: 'dawn', roads: { step: [80, 80], width: 14 }, music: 'raid_dusk', amb: 'amb_wind_loop', buildings: { apartment_a: 4, apartment_b: 4, office_ruin: 3, parking_deck: 1.2, shop_row: 2, church: 0.5, overpass: 0.7 }, landmarks: ['office_ruin', 'church', 'tripod_wreck', 'subway_entrance'], density: 0.95, crater: true, tripods: 0, drones: 0, rivals: [], lootMul: 0.6, bloom: 0, extracts: 2 },
};

// Captivity: what happens when a basket closes on you. Not on the mission list.
export const PEN = {
  id: 'pen', pen: true, chapter: 2, level: 'pens', name: 'The Pens', time: 600, gleaners: 1, weather: 'fog', steps: [],
  brief: '', reward: {}, outro: [],
  radio: { start: PEN_START },
};

// ---------------------------------------------------------------- missions
// The campaign, in the order it is played (each mission's `when` and `needs` decide what a save is offered next).
// Mission fields and step types: MISSION_GUIDE.md and ./campaign/missions/*.js. The old m0–m11: LEGACY_MISSIONS.
export const MISSIONS = CAMPAIGN_MISSIONS;
// The training yard: the old first climb, with nothing at stake. Reached from the title screen; never on the board.
export const TRAINING = { ...LEGACY_MISSIONS[0], id: 'training', name: 'Training', training: true, reward: {}, outro: [], brief: 'The yard behind Alder Close. Move, crouch, search, hide, shoot, bandage, and get to the hatch.\n\nNothing here is kept and nothing here is lost.' };

// ---------------------------------------------------------------- found pages
// A 'Found Page' picked up on the surface is the next page of THIS mission that the save has not got: pages are placed by
// mission (pages.js `m`), kept by id, and a page whose `when` fails for this save, or which is `given` by a scene, is never
// lying about. Outside the campaign (free raids, the Pens, contracts) a page is one from a mission already finished that was
// missed there, so the journal can be completed without replaying; with none to give, the paper is too burnt to read.
// have: save.data.pages; taken: ids picked up this raid by anyone (raid.notes). Returns a page id or null.
// (Whose campaign? In co-op it is the host's: main.js registers campSource() -> { flags, done }, and both functions below
// read their flags from it when it is there, whatever the caller passed: a guest's pages are chosen and worded by the host's story.)
let _src = null; export function campSource(fn) { _src = typeof fn === 'function' ? fn : null; }
const srcNow = () => { try { return _src ? _src() : null; } catch (e) { return null; } };
export function pagePick(mission, have, taken, flags, done) {
  { const s = srcNow(); if (s) { flags = s.flags || flags; done = s.done || done; } }
  const got = (id) => (Array.isArray(have) && have.includes(id)) || (Array.isArray(taken) && taken.includes(id)), mid = mission && mission.id;
  const free = (p) => !p.given && !got(p.id) && !(p.id === 'P14' && got('P14b')) && !(p.id === 'P14b' && got('P14')) && (p.when === undefined || flagTest(p.when, flags, false));
  const own = pagesIn(mid).map(pageById).filter((p) => p && free(p));
  // Which of the night's pages a paper is. By default they come in id order. A mission can say otherwise:
  //   pageOrder: ['P10', 'P11', 'P08', 'P09']   the order the route meets them (pages not listed follow, in id order)
  //   pageNext: 'P10'                            set on raid.mission by a script as the runner nears a place (a `call`:
  //                                              (raid) => { raid.mission.pageNext = 'P10'; }): the next paper picked up
  //                                              is that page if it is still to be found, whatever the order says
  if (own.length && mission) { const nx = typeof mission.pageNext === 'string' ? own.find((p) => p.id === mission.pageNext) : null; if (nx) return nx.id;
    if (Array.isArray(mission.pageOrder)) { const at = (p) => { const i = mission.pageOrder.indexOf(p.id); return i < 0 ? 1e6 : i; }; own.sort((a, b) => at(a) - at(b) || 0); } }
  if (own.length) return own[0].id; if (CAMPAIGN_MISSIONS.some((m) => m.id === mid)) return null;
  const old = PAGES.filter((p) => done && done[p.m] && free(p)); return old.length ? old[0].id : null;
}
// what the HUD's page reader is handed: [title, text] for a page id (null for an id nobody knows)
export function pageShow(id, coop, flags) { const s = srcNow(); if (s && s.flags) flags = s.flags; const p = pageById(id); return p ? [p.t, pageText(p, coop, flags)] : null; }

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

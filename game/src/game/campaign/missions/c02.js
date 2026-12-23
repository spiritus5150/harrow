// c02 — THE LIST (Act I, Day 43). Bible: BIBLE.md lines 503–550.
// Who walks: 1 Pyre on a long round (not the Lamplighter), 1 Lantern, 1 Listener staked by the shops, the Magpie crew
// (Dace's: under truce, wary not hostile). On the bowling green: a Pyre standing dead (scripted, dark), a pale ring
// round its feet.  Pages: P04 (field guide, the green), P05 (Halloran 1, shop row), P06 (Magpie slate), P07 (the Pryces').
//
// The ground: out of the hatch in the north-east; oil and valves are wherever this raid's tool chests are (the game's
// own quest loot); the bowling green is the open square at [-31, -31], one street north of the shop row [-45, -78] where
// the Listener hangs. The same chalk as c01 is on the same doors (the two the Lamplighter fired are black now).
// The morning: oil -> Wren says hello -> valves -> "what is standing on the bowling green" -> the dead machine, nine
// seconds with the recorder against its leg -> THE COUNT (9,408) -> a horn calling "found" that nothing answers ->
// Dace in the mouth of the alley by the hatch -> and food.  Checkpoints: 1 the oil, 2 the valves, 3 the recording.
import { MISSION_META } from '../hub.js';
import { drop, npcOf } from './c01_fx.js';
import { bagAdd, bagCount } from '../../inv.js';

const GREEN = [-31, -31], FEET = [[-27.4, -23.2], [-39.6, -31.8], [-26.1, -38]], LEG = FEET[0], /* (where a Pyre standing at GREEN with yaw 205 has its three feet; the recorder goes to the first, the one nearest the hatch: whoever comes from there has the sun behind them and the whole green in front) */ SHOPS = [-40, -71], ALLEY = [91.5, 80.5]; // (the alley mouth is 24 m short of the hatch [107.5, 97.8])
const ROOST = [GREEN[0], 19.5, GREEN[1]]; // the crown of the dead machine's hood (its plating tops out at 22 m), where the crows sit: they wheel 7 to 15 m over this
const RINGS = [[-1.5, 30.4], [47.5, 29.7], [40.3, 5.4], [80.2, 1.4], [108.3, 33.6]]; // the chalked doors (c01's): ring, ring, ring, struck, struck
const hum = (R) => (R.coop ? [R.player, ...R.coop.list] : [R.player]);
const within = (R, x, z, r) => hum(R).some((h) => !h.dead && Math.hypot(h.pos.x - x, h.pos.z - z) < r);
const mags = (R) => (R.rivals || []).filter((v) => v.faction === 'magpie' && !v.dead);
const give = (R, id, n) => { const p = R.player, k = n - bagCount(p.bag, id); if (k > 0) bagAdd(p.bag, id, k, 99); R.hud.dirty = true; R._checkSteps(); };
const cp = (n) => ({ flag: 'cp', gte: n }), before = (n) => ({ flag: 'cp', lt: n });
const W = (text, o) => ({ a: 'say', who: 'wren', text, wait: true, ...o }), TM = (text, o) => ({ a: 'say', who: 'tomas', text, wait: true, ...o }), DACE = (text, o) => ({ a: 'say', who: 'magpie', text, wait: true, ...o });

export default {
  id: 'c02', chapter: 1, name: 'The List', level: 'marlow_story', outfit: 'cardigan', time: 900, def: { env: 'dawn', tripods: 1, drones: 1, rivals: ['magpie'], deadWeed: [[GREEN[0], GREEN[1], 6], ...FEET.map((f) => [f[0], f[1], 2.8])] }, aliens: { listener: 1 }, truce: 'magpie', weather: 'rain', gleaners: 0, ...MISSION_META.c02,
  seed: 4, // (the same town as c01: the hatch in the north-east at [107.5, 97.8]; oil at [-62, 47] and [46, -32], valves at [111, 35], [48, -67] and [3, -135])
  spawn: [103, 93, -135],
  brief: 'Odile\'s list, in order of who dies without it.\n\nLamp oil, two cans: the lower platform has been dark for three nights. Valves, three, for Wren\'s set. And food. It is always and food.\n\nMagpies are working the Heights. They steal. They also talk.',
  steps: [
    { type: 'collect', item: 'q_oil', n: 2, kind: 'tool', text: 'Find lamp oil in garages and sheds' },
    { type: 'collect', item: 'q_radio', n: 3, kind: 'tool', text: 'Find three valves for Wren\'s set' },
    { type: 'script', flag: 'c02_green', at: 'c02_green', label: 'The bowling green', text: 'Go and see what is standing on the bowling green' },
    { type: 'script', flag: 'c02_rec', at: 'c02_leg', label: 'The dead machine', text: 'Hold the recorder to it' },
    { type: 'haul', value: 60, text: 'And food. Fill your pack' },
  ],
  radio: {
    start: [['odile', 'Two oil, three valves, and food. Don\'t loot what you can\'t carry home.'], ['tomas', 'There\'s a Listener hung up by the shops. No eye. It hears. Walk past it like you\'re in church.']],
    step: [], // (every later line is a beat below: they have to wait for each other)
  },
  reward: { food: 3, a9: 20, flare: 2 }, money: 140,
  outro: [
    ['odile', 'Two oil. Three valves. And food. The lower platform can see its own hands tonight.'],
    ['wren', 'Brighton. Calais. A woman in Oslo reading names. And the count: nine thousand three hundred and eighty-four. It dropped twice while you were on the stairs.'],
    ['tomas', 'Don\'t mind Dace. She\'s been angry at this place since the day it opened.'],
  ],
  script: [
    // ------------------------------------------------------------ the Heights this morning (every attempt)
    { id: 'c02_set', on: 'start', do: [
      { a: 'mark', id: 'c02_green', at: [GREEN[0], 1, GREEN[1]] }, { a: 'mark', id: 'c02_leg', at: [LEG[0], 1.2, LEG[1]] }, { a: 'mark', id: 'c02_hood', at: [GREEN[0], 24, GREEN[1]] },
      // the one that stopped: a Pyre, standing, hood shut, no lamp. It is scenery with feet: nothing in it runs.
      { a: 'tripod', id: 'c02_dead', caste: 'pyre', at: GREEN, yaw: 205, lod: 'auto' }, { a: 'tripod.pose', id: 'c02_dead', pose: 'stand', dark: true },
      // (the weed round its feet, died back white, is the level's own dead weed: `def.deadWeed` above. White, brittle, loud underfoot.)
      { a: 'birds', at: ROOST, id: 'c02_crows', n: 14, t: 4, r: 10, settle: true }, // crows on it (they are down again before anybody is in sight of the green)
      { a: 'prop.spawn', id: 'c02_chalk', kind: 'chalkRings', at: [0, 0], collide: false, walk: false, args: [[
        { x: -1.5, y: 1.55, z: 30.38, yaw: Math.PI, kind: 'ring', size: 0.5 }, { x: 47.5, y: 1.55, z: 29.72, yaw: Math.PI, kind: 'ring', size: 0.5 }, { x: 40.3, y: 1.55, z: 5.42, yaw: 0, kind: 'ring', size: 0.5 },
        { x: 80.2, y: 1.55, z: 1.4, yaw: 0, kind: 'struck', size: 0.55 }, { x: 108.3, y: 1.55, z: 33.6, yaw: -Math.PI / 2, kind: 'struck', size: 0.55 }]] },
      { a: 'weed', at: [-41, -44], r: 3, age: 90 }, { a: 'weed', at: [-39.5, -18], r: 3, age: 90 }, { a: 'weed', at: [30, -48], r: 3, age: 90 }, // thin red weed in the gutters
      { a: 'call', fn: (D, R) => {
        // the Listener is staked by the shops (the raid hangs its one wherever the seed says) /* LEVELREQ marlow anchor for it */
        const L = R.al && R.al.list.find((q) => q.kind === 'listener'); if (L) { L.ax = SHOPS[0]; L.az = SHOPS[1]; L.pos.x = SHOPS[0]; L.pos.z = SHOPS[1]; L.heardP.set(SHOPS[0], 0, SHOPS[1]); if (L.stake) L.stake.position.set(SHOPS[0], 0, SHOPS[1]); }
        // the four pages: the green, the shop row, the Magpies' side, the Pryces' kitchen (a ringed house, burnt since)
        drop(R, GREEN[0] + 6.5, GREEN[1] + 5, 'body', [{ id: 'note', n: 1 }], 'a field guide'); drop(R, -44, -72.5, 'medical', [{ id: 'note', n: 1 }, { id: 'bandage', n: 1 }], 'a clinic satchel');
        drop(R, -77, -96, 'tool', [{ id: 'note', n: 1 }], 'a slate'); drop(R, 43.5, 1.2, 'food', [{ id: 'note', n: 1 }, { id: 'food', n: 1 }], 'the Pryces\' kitchen'); } },
    ] },
    // [T: first ringed door passed with radio on] (This is a lie. He says it easily.)
    { id: 'c02_chalk', on: (D, R) => RINGS.some((q) => within(R, q[0], q[1], 11)), do: [TM('The chalk? Magpie marks. Ring means it\'s been done. Stroke through means don\'t bother.')] },

    // ------------------------------------------------------------ the list
    { id: 'c02_cp1', on: 'start', if: cp(1), retry: false, do: [{ a: 'call', fn: (D, R) => { give(R, 'q_oil', 2); if (D.flag('cp') >= 2) give(R, 'q_radio', 3); } }] },
    { id: 'c02_oil', on: { step: 0 }, if: before(1), retry: false, do: [
      { a: 'checkpoint', n: 1 },
      W('Wren, radio room. Hello. You\'re the new one. I can hear your boots, that\'s how good this set nearly is.'),
      W('Three valves and I can hear past the river. Tool chests. They\'re the ones shaped like small glass onions.'),
    ] },
    { id: 'c02_valves', on: { step: 1 }, if: before(3), do: [
      { a: 'checkpoint', n: 2, if: before(2) },
      W('That\'s the set. Before you come down — there\'s one of them on the bowling green that hasn\'t moved in four days. I want to know what it sounds like.'),
      TM('She wants you to walk up to a Tripod and listen to it. I\'ve told her no. Go on, then.'),
    ] },
    // [T: Magpies within 20 m, first time] Dace, across a garden wall
    { id: 'c02_dace1', on: (D, R) => mags(R).some((v) => within(R, v.pos.x, v.pos.z, 20)), do: [
      DACE('Mole. New mole. We saw this street first, so you take the left side and we don\'t have a problem.'), { a: 'flag.set', flag: 'c02_met' },
    ] },
    // the player signs FRIENDLY (the HAIL prompt): rep +1
    { id: 'c02_manners', on: { all: ['c02_met', (D, R) => (R.rivals || []).some((v) => v.faction === 'magpie' && v.squad && v.squad.hailed && !v.squad.wronged)] }, do: [
      1.2, DACE('Manners. Odile\'s finally hired someone with manners.'), { a: 'call', fn: (D, R) => { R.repEv.trade = Math.max(1, R.repEv.trade); } },
    ] },

    // ------------------------------------------------------------ the bowling green
    { id: 'c02_cp3', on: 'start', if: cp(3), retry: false, do: [{ a: 'player.place', at: [GREEN[0] + 9, GREEN[1] + 8], yaw: -130 }, { a: 'flag.set', flag: 'c02_green' }, { a: 'flag.set', flag: 'c02_rec' }] },
    { id: 'c02_green', on: { all: [{ step: 1 }, (D, R) => within(R, GREEN[0], GREEN[1], 24)] }, if: before(3), do: [
      { a: 'flag.set', flag: 'c02_green' }, { a: 'sound.duck', t: 5, depth: 0.6 }, { a: 'nudge', to: 'c02_hood', t: 3, k: 1.1 },
      { a: 'birds', at: ROOST, id: 'c02_crows', n: 14, t: 11, r: 10, settle: true }, // Crows lift and settle.
      { a: 'usepoint', id: 'rec', at: LEG, r: 3.2, label: 'HOLD THE RECORDER TO IT', time: 9, noise: 10 },
      2.5, TM('No shell holes. Nothing\'s hit it. It just stopped.'),
    ] },
    // Step 4: nine seconds. The dead weed underfoot is loud: the Listener by the shops fills a little.
    // (told to the Listener directly: a `noise` loud enough to reach the shops also walks the morning's Pyre onto the green)
    { id: 'c02_hold', on: { event: 'usestart:rec' }, do: [{ a: 'sound.duck', t: 9, depth: 0.75 }, 2.5, { a: 'call', fn: (D, R) => { const L = R.al && R.al.list.find((q) => q.kind === 'listener' && !q.dead); if (L) L.sus = Math.max(L.sus, 0.3); } }] },
    { id: 'c02_rec', on: { use: 'rec' }, do: [
      { a: 'flag.set', flag: 'c02_rec' }, { a: 'usepoint', id: 'rec', off: true }, { a: 'checkpoint', n: 3 },
    ] },
    { id: 'c02_count', on: 'c02_rec', do: [ // (its own beat: a runner who dies on the way home hears the number again, it is the thing the morning was for)
      1.5, W('Nothing. Not off like a wireless is off. Off like — nobody home.'),
      W('The live ones have a count under their Hymn. I\'ve got it clean now. Nine thousand four hundred and eight. It\'s going down.'),
      TM('Counting what?'),
      W('I don\'t know. I\'ll put it on the board.'),
      { a: 'flag.set', flag: 'c02_count' },
    ] },
    // [T: 20 s later] Far to the east: two rising notes — FOUND — and no answer. It comes again. Again no answer.
    { id: 'c02_call', on: 'c02_count', do: [
      20, { a: 'sound.duck', t: 14, depth: 0.7 }, { a: 'sound.unansweredCall', at: [240, -40] },
      13, W('Did you hear — that\'s \'found\'. But nothing\'s answering it. They always answer. …It\'s just calling.'),
      { a: 'flag.set', flag: 'c02_heard' },
    ] },

    // ------------------------------------------------------------ [T: on the way to the hatch] Dace steps out of an alley
    { id: 'c02_dace2', on: { all: ['c02_rec', (D, R) => within(R, ALLEY[0], ALLEY[1], 26)] }, do: [
      { a: 'npc', id: 'dace', at: [86, 73.5], yaw: 40, name: 'DACE', tint: [0.62, 0.52, 0.34], weapon: 'shotgun' },
      { a: 'npc.walk', id: 'dace', to: ALLEY, speed: 1.6, wait: true, max: 12 }, { a: 'npc.face', id: 'dace', at: 'host' },
      DACE('One thing, mole, free. Those rings on the doors. Your old man tell you they\'re ours?'),
      DACE('We don\'t chalk. Chalk\'s a thing people do who think they\'ll be coming back. Ask your quartermaster who draws rings.'),
      1.5, { a: 'npc.walk', id: 'dace', to: [84, 66], speed: 1.5, wait: true, max: 30 }, { a: 'call', fn: (D) => { const n = npcOf(D, 'dace'); if (n) n.h.root.visible = false; } }, { a: 'despawn', id: 'dace' },
    ] },
  ],
};

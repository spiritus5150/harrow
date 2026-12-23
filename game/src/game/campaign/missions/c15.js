// c15 — DEAD CITY (Epilogue, Day 91). Bible: BIBLE.md lines 1400–1421. Entered straight from c14. finale: on completion the
// ending lore.endingFor(flags) plays (I the smallest things, or II the column) and is recorded in the gallery.
// Level `cradle_after` (the Cradle, Day 91: nothing burns and nothing is lit; white drifts of dead weed at statue_1..6).
// A clear morning with a low sun out of the east (c15_air.js: ENVS.c15_morning), and colour let back into the grade a step
// at a time as you walk: the first full colour in the game. No enemies: every machine stands or kneels dead, lamps out,
// with crows on it. The weed is red at the gate and goes white in a wave that runs about thirty metres ahead of you.
// People come out of doors, cellars and drains in ones and twos, and look up. 5 minutes. No brief. Nothing can hurt you.
// The walk is the level's long street x = -31 (its own `pens_gate` prop and `signpost` board), north (+z) from the gate at
// the south crossroads (the Bellman kneels just outside it where it fell, the bell in its ribs) past the crater and the one
// machine dead on its feet astride the street (statue_4, 60 to 72 m: the last call, east), St Brannock's (120 m: the
// handset), to the signpost at 200 m. The bell may be unhooked before or after; whichever of the two is done last ends the day.
// Flags read: path (alone: COOP_VARIANTS.c15_alone / column: the Burrow along the kerb), saved (who reads on the handset).
// Pages: P49 (Nell's answer, pinned under glass at the north signpost).
// Co-op: both walk; either may unhook the bell. (alone) reads "The two of you are by yourselves."
// Not in the bible's picture: the Bellman's hood does not open (pose only: API section 8).
import { MISSION_META } from '../hub.js';
import { duo } from './c13_kit.js';
import './c15_air.js';

const X = -31, Z0 = -102.5, BELLMAN = [X, -123.5], BELL = [X + 0.6, -119.1], POST = [-22.6, 119.4] /* (the level's `signpost` anchor) */;
const at = (m) => Z0 + m; // metres walked north from the gate
const STAT = [['m2', 'statue_2', 'pyre', 'stand'], ['m3', 'statue_3', 'pyre', 'dead'], ['m4', 'statue_4', 'pyre', 'stand'], ['m5', 'statue_5', 'pyre', 'dead'], ['m6', 'statue_6', 'pyre', 'stand']];
// how far the colour has come back, by how far you have walked
const COLOUR = [[8, 0.48], [24, 0.58], [40, 0.68], [56, 0.78], [72, 0.88], [90, 0.98], [106, 1.06], [122, 1.12]];
// banks of weed along both kerbs and at the feet of the machines ([x, z, r]): laid full-grown, and c15_air.js says when each goes white
const WEED = [[X - 8, at(6), 4], [X + 8.5, at(-2), 3.5], [X - 9, at(20), 5], [X + 9, at(46), 4.5], [X - 8, at(38), 4], [X - 9, at(56), 5], [X + 9, at(60), 4], [X - 6, at(72), 4], [X + 8, at(80), 5], [X - 9, at(88), 5], [X + 9, at(98), 5], [X - 8.5, at(108), 4.5], [X + 8.5, at(118), 5], [X - 9, at(126), 5], [X + 9, at(138), 5], [X - 8.5, at(146), 5], [X + 8.5, at(158), 4.5], [X - 9, at(166), 5], [X + 9, at(178), 5], [X - 8.5, at(186), 5], [X - 8, at(204), 5], [X + 9.5, at(210), 5], [X - 7, -120, 4], [X + 8, -121, 4.5]];
// people coming out: [id, n, from, to, the walk's metre that brings them, seed]
const FOLK = [['f1', 2, [X - 11, at(26)], [X - 6.5, at(30)], 10, 3], ['f2', 1, [X + 12, at(48)], [X + 7.2, at(50)], 28, 5], ['f3', 3, [X - 12, at(74)], [X - 6, at(78)], 48, 7], ['f4', 2, [X + 13, at(96)], [X + 6.6, at(99)], 70, 9], ['f5', 2, [X - 11, at(128)], [X - 4.6, at(134)], 98, 11], ['f6', 4, [X + 14, at(150)], [X + 5, at(149)], 118, 13], ['f7', 2, [X - 10, at(176)], [X - 5.8, at(180)], 146, 15], ['f8', 3, [X + 12, at(196)], [X + 7.5, at(192)], 164, 17]];
const north = (m) => ({ enter: [-400, at(m), 400, 400] });

export default {
  id: 'c15', chapter: 5, name: 'Dead City', level: 'cradle_after', time: 0, def: { env: 'c15_morning', haze: 0.2, lootMul: 0 /* (no cases stood about in the road: one of them stood in front of the bell, another night another) */, noSkyline: true, deadWeed: WEED, sector: 96 /* (fewer draw calls, in air this clear) */ }, weather: 'clear', gleaners: 0, ...MISSION_META.c15,
  bare: true, silent: true, noTomas: true, quiet: true, hud: 'plain', outfit: 'overcoat',
  seed: 917675, spawn: [X, Z0, 180], /* (the town is fixed, as c13's is: on some nights a truck stood in front of the people on the kerb in the last picture) */
  brief: '',
  steps: [
    { type: 'script', flag: 'c15_post', at: POST, label: 'The signpost', text: 'Walk to the north signpost' },
    { type: 'script', flag: 'c15_bell', at: BELL, label: 'The bell', text: 'Unhook the bell' },
  ],
  radio: { start: [], step: [] },
  reward: {},
  outro: [],
  script: [
    // ---- the city as the morning finds it
    { id: 'set', on: 'start', do: [
      { a: 'fade', to: 'black', t: 0 }, { a: 'budget', machines: 8 },
      { a: 'env', rain: 0, ash: 0, exposure: 1, sat: 0.4, t: 0 }, { a: 'c15.city', x: X, z: Z0 },
      { a: 'lamps', on: false },
      // the Bellman: knelt where it fell, bowed, dark; the bell in its ribs at head height, its mouth a foot off the road
      { a: 'tripod', id: 'bellman', caste: 'gleaner', at: BELLMAN, yaw: 0, lod: 'auto' }, { a: 'tripod.pose', id: 'bellman', pose: 'dead' },
      { a: 'prop.spawn', id: 'tenor', kind: 'bellmanBell', opts: { scale: 1.5 }, at: BELL, y: 3.45, yaw: 20 },
      // the others, where they stopped: three on their feet, two down; and one astride the street you walk
      ...STAT.map(([id, where, caste]) => ({ a: 'tripod', id, caste, at: where, lod: 2 })),
      ...STAT.map(([id, , , pose]) => ({ a: 'tripod.pose', id, pose, dark: true })),
      { a: 'mark', id: 'c15_east', at: [X + 420, at(60)] },
      { a: 'if', if: { flag: 'path', eq: 'column' }, then: [
        { a: 'crowd', id: 'burrow', n: 34, at: [X + 6.9, at(16)], form: 'line', path: [[X + 6.9, at(16)], [X + 6.9, at(46)]], w: 1.3, pose: 'kneel', yaw: -90, seed: 91, push: false, tint: [0.66, 0.55, 0.38] }, /* (in sacking, like a works outing) */
        { a: 'npc', id: 'odile', name: 'ODILE', tint: 'grey', at: [X + 5.6, at(10)], yaw: -90 },
        // the ones you know, nearest: Mrs Adeyemi beside her; and, if they were taken in, Ines on the kerb and Pell out in the road looking up at the one that is standing there
        { a: 'npc', id: 'adeyemi', name: 'MRS ADEYEMI', tint: 'green', at: [X + 5.3, at(11.7)], yaw: -110 },
        { a: 'npc', id: 'ines', name: 'INES', tint: 'blue', at: [X + 4.5, at(14.6)], yaw: -80, if: { flag: 'vargas', eq: true } },
        { a: 'npc', id: 'pell', name: 'PELL', tint: 'red', at: [X + 3.2, at(15.2)], yaw: -10, if: { flag: 'vargas', eq: true } },
      ] },
      { a: 'cutscene', id: 'open', max: 44, hidePlayer: true /* (they stand at the foot of the gate's picture: two heads along the bottom of it) */, do: [
        // the bell, close, from the sunny side; then from the open gate, going back until all of what it hangs in is in the picture
        { a: 'cam.cut', pos: [BELL[0] - 0.3, 1.1, BELL[1] + 5.4], look: [BELL[0], 1.45, BELL[1]], fov: 38 }, /* (from the gate's own gap: its two walls stand at z −114 either side of it) */
        2.4, { a: 'fade', to: 'clear', t: 3.2 }, { a: 'cam.move', pos: [BELL[0] - 0.1, 1.3, BELL[1] + 6.4], look: [BELL[0], 2.0, BELL[1]], fov: 42, t: 7, ease: 'io' },
        6,
        { a: 'cam.cut', pos: [X + 0.3, 1.6, -109.5], look: [X, 5.4, BELLMAN[1]], fov: 54 }, { a: 'cam.move', pos: [X + 0.4, 1.8, -98], look: [X, 6.4, BELLMAN[1]], fov: 46, t: 9, ease: 'io' },
        1.5, { a: 'birds', id: 'gate', at: [X + 1, 0.3, -114], n: 12, t: 9, r: 16, settle: false },
        7,
        // and the other way: the street, the morning, and one of them standing in it like a tree
        { a: 'cam.cut', pos: [X - 2.6, 1.9, Z0 - 3], look: [X + 1, 9, at(72)], fov: 46 },
        { a: 'cam.move', pos: [X - 2.6, 2.3, Z0 + 3], look: [X + 1, 11, at(72)], fov: 42, t: 7, ease: 'io' },
        6.6,
        // (column) and along the kerb, a face at a time
        { a: 'if', if: { flag: 'path', eq: 'column' }, then: [{ a: 'cam.cut', pos: [X + 1.9, 1.45, at(7)], look: [X + 5.6, 1.25, at(11.4)], fov: 40 }, { a: 'cam.move', pos: [X + 0.6, 1.5, at(11)], look: [X + 5.8, 1.1, at(17)], fov: 44, t: 8, ease: 'io' }, 7] },
      ] },
      { a: 'fade', to: 'clear', t: 0.6 }, { a: 'c15.city', on: true },
      { a: 'usable', id: 'bell', at: BELL, label: 'UNHOOK THE BELL', time: 6, r: 3.2 },
      { a: 'if', if: { not: { flag: 'path', eq: 'column' } }, then: [
        { a: 'crowd', id: 'pass', n: 3, at: [X + 3.5, at(16)], r: 1.4, seed: 2 }, { a: 'crowd.walk', id: 'pass', to: [X + 4.5, -150], w: 1.6, speed: 1.1, then: 'vanish' },
        1.5,
        ...duo((t) => ({ a: 'caption', text: t + ' People pass. Nobody knows you.', t: 7 }), 'You are by yourself.', 'The two of you are by yourselves.'), { a: 'flag.set', flag: 'c15_two', if: { coop: true } },
      ] },
    ] },
    // (alone) a second runner who comes up after the morning has begun: the line is said again, for two (before the signpost only)
    { id: 'two', on: { all: [{ coop: true }, { after: 'set', t: 4 }] }, if: { all: [{ not: { flag: 'path', eq: 'column' } }, { not: 'c15_post' }, { not: 'c15_rung' }, { not: 'c15_two' } /* (said for two already) */] }, do: [1.5, { a: 'caption', text: 'The two of you are by yourselves. People pass. Nobody knows you.', t: 7 }] },
    // (column) The Burrow is sitting along the kerb in the sun, in sacking, like a works outing
    { id: 'odile', on: { enter: { at: [X + 5.6, at(10)], r: 9 } }, if: { flag: 'path', eq: 'column' }, do: [
      { a: 'npc.face', id: 'odile', at: 'host' },
      { a: 'say', who: 'odile', text: 'I\'ve a number. I\'m not going to say it till I\'ve checked it twice.', wait: true },
    ] },

    // ---- the colour coming back (the weed's wave runs by itself: c15_air.js), and crows going up off the one astride the street
    ...COLOUR.map(([m, s], i) => ({ id: 'wave' + i, on: north(m), do: [{ a: 'env', sat: s, exposure: 1 + i * 0.01, t: 6 }] })),
    { id: 'crows', on: north(44), do: [{ a: 'birds', id: 'up', at: [X, 17, at(72)], n: 18, t: 16, r: 26, settle: false }] },
    { id: 'crows2', on: north(150), do: [{ a: 'birds', id: 'post', at: [X + 9, 0.3, at(206)], n: 9, t: 12, r: 18, settle: false }] },
    // ---- people, in ones and twos, looking up
    ...FOLK.map(([id, n, from, to, m, seed]) => ({ id, on: north(m), do: [{ a: 'crowd', id, n, at: from, r: 1.2, seed }, { a: 'crowd.walk', id, to, w: 1.4, speed: 0.8, then: 'stand' }] })),

    // ---- 60 m. Far off, east: FOUND. Two rising notes. No answer. Again. And then, halfway through the third call, it stops
    { id: 'last', on: north(60), do: [
      { a: 'sound.unansweredCall', at: 'c15_east', opts: { vol: 0.9 } }, 7.5,
      { a: 'sound.unansweredCall', at: 'c15_east', opts: { vol: 0.9 } }, 7.5,
      { a: 'sound.unansweredCall', at: 'c15_east', opts: { vol: 0.9 } }, 0.85, { a: 'sound.stop', fade: 0.04 },
      2.6,
      { a: 'caption', text: 'That was the last of them, in this district. It did not finish.', t: 7.5 },
    ] },
    // ---- 120 m. In your pocket, Tomas's handset crackles. It has not worked since Day 55
    { id: 'handset', on: north(120), do: [
      { a: 'sound.sting', kind: 'hope', vol: 0.45 },
      // (the handset is a `say`, not the radio room: this morning the room is silent)
      { a: 'if', if: { flag: 'saved', eq: 'halloran' }, then: [
        { a: 'say', who: 'halloran', text: '…is this on? To any station. Halloran, a surgeon, at Marlow. The machines in this district are dead. I shall describe the method. Please write it down.', wait: true },
        { a: 'say', who: 'halloran', text: 'The girl who built this set is sitting beside me. She should be the one reading. She is listening instead. She\'s very good at it.', wait: true },
      ], else: [
        { a: 'say', who: 'wren', text: '…to any station. To any station. This is Marlow, in the Cradle, on every band I\'ve got. They\'re down. All of them here are down.', wait: true },
        { a: 'say', who: 'wren', text: 'I\'m going to read out how it was done. It will take a while. There\'s a lot of names. I\'m going to start with a man called Tomas.', wait: true },
      ] },
    ] },

    // ---- the signpost: NORTH ROAD · THE REACH 9. A note, pinned under glass from a picture frame
    { id: 'post', on: { enter: { at: POST, r: 7 } }, do: [
      { a: 'flag.set', flag: 'c15_post' }, { a: 'call', fn: (D, R) => { const s = R.steps[1]; if (D.flag('c15_rung') && s) { s.text = 'Read the note'; s.label = 'The note'; s.at = R.steps[0].at; R.hud.dirty = true; } } }, /* (the bell has been unhooked already) */ { a: 'nudge', to: [POST[0], 1.7, POST[1] + 1.6], t: 2, k: 1.4 },
      { a: 'usable', id: 'note', at: POST, label: 'READ THE NOTE UNDER THE GLASS', time: 0.8, r: 3 },
    ] },
    { id: 'note', on: { event: 'use:note' }, do: [{ a: 'page', id: 'P49' }] },

    // ---- the bell. Six seconds: you unhook it from the ribs. It drops a foot onto the road and rings once, cracked, and rolls
    { id: 'bell', on: { event: 'use:bell' }, do: [
      { a: 'cutscene', id: 'bell', max: 30, do: [
        // between the leaves of the gate; whoever unhooked it stands beyond it, and it goes over the other way and comes a little up the road
        { a: 'player.place', who: 'host', at: [BELL[0] + 1.5, BELL[1] - 0.4], yaw: -75, exact: true },
        { a: 'cam.cut', pos: [BELL[0] - 0.9, 1.0, BELL[1] + 5.4], look: [BELL[0] - 0.4, 1.15, BELL[1] + 0.4], fov: 42 },
        0.9,
        { a: 'c15.bell', id: 'tenor', dir: -90, run: 1.4 }, 0.24, { a: 'sound.bellToll', at: BELL, cracked: true, vol: 1 }, { a: 'shake', amp: 0.18 },
        { a: 'cam.move', pos: [BELL[0] - 0.8, 1.15, BELL[1] + 6.9], look: [BELL[0] - 0.7, 0.95, BELL[1] + 0.8], fov: 40, t: 7, ease: 'io' },
        1.25, { a: 'sound', name: 'thud', at: BELL, vol: 0.5 }, 2.6,
        { a: 'caption', text: 'It was St Brannock\'s tenor. Somebody will want it back.', t: 7 },
        7,
      ] },
      { a: 'flag.set', flag: 'c15_rung' },
    ] },

    // ---- whichever is done last ends the day (the note, if it is the last thing, is read first)
    { id: 'end', on: { all: ['c15_rung', 'c15_post', (D, R) => { const p = D.byId.post, b = D.byId.bell, n = D.byId.note; return !R.hud.pageEl && (p.firedT < b.firedT || (n.fired > 0 && D.rt - n.firedT > (D.flags['use_by:note'] === 'guest' ? 22 : 0.8) /* (a guest reads it on their own screen: they are given the time) */) || D.rt - p.firedT > 45); }] }, do: [
      1.5,
      { a: 'cutscene', id: 'last', max: 40, keepFade: true, do: [
        // from the open gate and up over it: the street, the weed white to the far end of it, the machines standing in the sun like trees, people out of doors
        { a: 'c15.city', all: true }, { a: 'env', sat: 1.16, exposure: 1.05, t: 3 },
        { a: 'crowd', id: 'out', n: 26, at: [X, at(30)], r: 16, seed: 41 }, { a: 'crowd.walk', id: 'out', path: [[X, at(120)]], w: 9, speed: 0.7, then: 'stand' },
        { a: 'birds', id: 'last', at: [X, 17, at(72)], n: 24, t: 20, r: 34, settle: false },
        { a: 'cam.cut', pos: [X - 0.4, 1.5, -108], look: [X + 0.6, 6, at(72)], fov: 46 },
        { a: 'cam.move', pos: [X - 1.2, 6.4, -113], look: [X + 1, 8.5, at(72)], fov: 46, t: 15, ease: 'io' },
        12.5,
        { a: 'fade', to: 'black', t: 4, wait: true },
        1,
      ] },
      { a: 'flag.set', flag: 'c15_bell' },
    ] },
  ],
};

// c15b — NORTH (the alternate last mission; Day 80 and after). Bible: BIBLE.md lines 1423–1441. Offered only when
// flags.path = 'north' (needs: 'path'), where it REPLACES c14 and c15 (lore.ALT_RULE). finale, ending: 'north'.
// Level `northcoast`: the coast road east along z = −30 from the start (−206) past the burnt checkpoint (−120), the farm
// lane (x = 10; the house is 45 m south of the road: `farm_door`, `farm_step`, `farm_window`), the jetty and the boat
// (x ≈ 95, on the shingle north of the road), to the point (the light at (186, 84), its door at (186, 76)). Cold, clear,
// wind (c15_air.js: ENVS.c15b_north); the sun goes down the whole way, so that the lamp is lit at dusk. 7 minutes. No radio.
// Nothing here can hurt you.
// Who walks: one Pyre, far off along the foot of the hills (185 m south of the road), crossing; it never comes nearer. When
// the second tin is in the pack it stops, turns its hood to the farm, looks at the lit window for ten seconds, and walks on
// (a cutscene, seen from the lane with the window in the same picture: at that range the look could not be seen from the boat).
// The farm is the mission: the prompt says KNOCK and holding it does not knock. The tin on the step is an ordinary
// container, so the pack screen itself offers to put something back in its place, and nothing records whether you did.
// Kit: the rifle, two days of food (so the two tins of step 2 are counted out of their own containers, not out of the pack).
// Pages: P50 (the keeper's log, by the cottage door at the light).
// Co-op: the two of you walk north together; either may hold KNOCK, and neither knocks; either lights the lamp. (The
// prompts are the director's `usable` points, so they are each player's own.) Cards read the same.
import { MISSION_META } from '../hub.js';
import { cache, taken, left } from './c13_kit.js';
import './c15_air.js';

const ROAD = -30, HILL = -214 /* (the foot of the hills, where the heath ends: 185 m south of the road) */, DOOR = 'farm_door', STEP = 'farm_step', WIN = 'farm_window', LIGHT = 'lighthouse', LDOOR = [186, 76.6], LOG = [190.5, 80.2], BOAT = [93.6, 35] /* (the level's `boat` anchor) */, HEAD = [186, 21.75, 84];
const tins = (D) => taken(D, 'c15b_t', 'food');
const cottage = (on) => ({ a: 'c15.cottage', on }); // (the keeper's cottage is dark until the lamp is: "Dry. Empty.")

export default {
  id: 'c15b', chapter: 5, name: 'North', level: 'northcoast', time: 0, def: { env: 'c15b_north', haze: 0.1 }, weather: 'clear', ...MISSION_META.c15b,
  silent: true, noTomas: true, quiet: true, outfit: 'overcoat',
  kit: { w: ['hunting_rifle'], bag: [['a308', 10], ['food', 2]], knife: 2 },
  spawn: [-206, ROAD + 1, 90],
  brief: 'You left in the night. Odile was awake. She had put two days of food by the door, and a note: Counted and shelved.',
  steps: [
    { type: 'script', flag: 'c15b_farm', at: 'farm', label: 'The farm', text: 'Walk to the farm' },
    { type: 'script', flag: 'c15b_tins', n: 2, at: 'c15b_tin', label: 'A tin', text: 'Find two tins: the checkpoint, the boat' },
    { type: 'script', flag: 'c15b_point', at: LIGHT, label: 'The light', text: 'Go to the lighthouse' },
    { type: 'script', flag: 'c15b_lamp', at: LIGHT, label: 'The lamp', text: 'Light the lamp' },
  ],
  radio: { start: [], step: [] },
  reward: {},
  outro: [],
  script: [
    // ---- the road as you find it: the light on the point is out, the farm's window is not; one machine on the hills
    { id: 'set', on: 'start', do: [
      { a: 'fade', to: 'black', t: 0 },
      { a: 'prop.call', id: 'lighthouse', method: 'setLit', args: [false] }, cottage(false),
      { a: 'lamps', on: true, at: WIN, r: 8 },
      cache('c15b_t1', { at: [-116.5, -26.4], kind: 'crate', items: [{ id: 'food', n: 1 }], label: 'the checkpoint\'s stores' }),
      cache('c15b_t2', { at: BOAT, kind: 'backpack', items: [{ id: 'food', n: 1 }], label: 'a locker in the boat' }),
      cache('c15b_step', { at: STEP, kind: 'backpack', items: [{ id: 'food', n: 1 }], label: 'a tin, put out on the step' }),
      { a: 'mark', id: 'c15b_tin', at: [-116.5, -26.4] },
      { a: 'tripod', id: 'far', at: [-170, HILL], yaw: 90, lod: 1 },
      { a: 'tripod.walk', id: 'far', to: [330, HILL], speed: 0.9 },
      { a: 'card', title: '', sub: 'You left in the night. Odile was awake.\nShe had put two days of food by the door, and a note:\n\nCounted and shelved.', t: 7, in: 1.2, out: 1.4, wait: true },
      { a: 'fade', to: 'clear', t: 2.5 }, { a: 'sound.windRise', t: 9 },
      { a: 'c15.sky', to: 'c15b_late', t: 200 },
    ] },
    // the marker of step 2 stands on whichever tin is still there (the checkpoint first: it is the one behind you)
    { id: 'tin', on: (D) => tins(D) > (+D.flag('c15b_tins') || 0), once: false, cooldown: 0.2, do: [
      { a: 'flag.set', flag: 'c15b_tins', add: 1 },
      { a: 'if', if: (D) => !left(D, 'c15b_t1', 'food'), then: [{ a: 'mark', id: 'c15b_tin', at: BOAT }] },
    ] },

    // ---- the farm. A lit window. Children's voices. Somebody laughing. A door with a knocker
    { id: 'near', on: { enter: { at: 'farm', r: 38 } }, do: [{ a: 'sound.crowdMurmur', level: 0.16, at: WIN }, { a: 'nudge', to: WIN, t: 2.5, k: 1.2 }] },
    { id: 'farm', on: { enter: { at: 'farm', r: 9 } }, do: [
      { a: 'flag.set', flag: 'c15b_farm' }, { a: 'sound.crowdMurmur', level: 0.3, at: WIN },
      { a: 'usable', id: 'knock', at: DOOR, label: 'KNOCK', time: 3.4, r: 2.3 },
    ] },
    // holding it: your hand comes up. It stays there
    { id: 'hand', on: { using: 'knock' }, do: [{ a: 'sound.duck', t: 5, depth: 0.5 }, { a: 'sound.heartbeat', bpm: 62, level: 0.5 }] },
    { id: 'knock', on: { event: 'use:knock' }, do: [
      { a: 'sound.heartbeat', bpm: 0, level: 0 },
      // somebody at a lit house with one hand up, from along the wall. Nothing else on the screen but the line
      { a: 'cutscene', id: 'noknock', max: 14, do: [
        { a: 'cam.cut', pos: [13.2, 1.5, -66.6], look: [6.6, 1.5, -72.4], fov: 40 }, { a: 'cam.move', pos: [14.6, 1.6, -64.6], look: [6.8, 1.6, -72.4], fov: 40, t: 9, ease: 'io' },
        { a: 'sound.crowdMurmur', level: 0.36, at: WIN }, 1.2,
        { a: 'caption', text: 'You do not knock. That is the whole of what you can give them.', t: 6.5 }, 7,
      ] },
      { a: 'sound.crowdMurmur', level: 0.3, at: WIN },
    ] },
    { id: 'unhand', on: { all: [{ fired: 'hand' }, { not: { using: 'knock' } }, { not: { fired: 'knock' } }] }, once: false, cooldown: 1, do: [{ a: 'sound.heartbeat', bpm: 0, level: 0 }] },
    { id: 'away', on: { all: [{ fired: 'farm' }, { not: { enter: { at: 'farm', r: 46 } } }] }, do: [{ a: 'sound.crowdMurmur', level: 0 }, { a: 'usable', id: 'knock', off: true }] },

    // ---- step 2 done: on the hills the Pyre stops, turns its hood toward the farm, and looks at the lit window. Ten seconds. It walks on
    { id: 'look', on: { flag: 'c15b_tins', gte: 2 }, if: 'c15b_farm', do: [
      1.5,
      { a: 'tripod.walk', id: 'far', to: 'far', speed: 0.9 },
      { a: 'sound.sting', kind: 'dread', vol: 0.7 },
      { a: 'cutscene', id: 'look', max: 44, do: [
        // from the road, a long lens: the farm with its one window lit, and past the gable, on the hills, the machine. It has stopped (put where the picture wants it on its own line: no nearer)
        { a: 'tripod.place', id: 'far', at: [63, HILL], yaw: 90 },
        { a: 'cam.cut', pos: [8, 2.2, -24], look: [16, 6, -120], fov: 21 },
        { a: 'sound.duck', t: 16, depth: 0.6 }, { a: 'sound.heartbeat', bpm: 74, level: 0.7 },
        { a: 'cam.move', pos: [8, 2.2, -27], look: [16.5, 6.4, -120], fov: 19, t: 8, ease: 'io' },
        2.2,
        { a: 'tripod.face', id: 'far', at: WIN, hold: true, turn: 0.35 }, { a: 'tripod.eye', id: 'far', at: WIN },
        5.8,
        // and from up behind it: the whole coast, and one window lit, very small. Ten seconds
        { a: 'cam.cut', pos: { of: 'far', fwd: -52, right: 17, up: 9 }, look: [27, 6, -110], fov: 34 },
        { a: 'cam.move', pos: { of: 'far', fwd: -44, right: 15, up: 8 }, look: [15, 4, -90], fov: 28, t: 10, ease: 'io' },
        10,
        { a: 'tripod.eye', id: 'far', off: true }, { a: 'tripod.face', id: 'far', at: [330, HILL], turn: 0.35 },
        { a: 'tripod.walk', id: 'far', to: [330, HILL], speed: 1.5 },
        { a: 'cam.cut', pos: [8, 2.2, -27], look: [16.5, 6.4, -120], fov: 19 },
        { a: 'sound.heartbeat', bpm: 0, level: 0 },
        2.5,
        { a: 'caption', text: 'Day 91. It did not burn the farm. It no longer needed to.', t: 7 },
        7.5,
      ] },
      { a: 'tripod.eye', id: 'far', off: true }, { a: 'sound.heartbeat', bpm: 0, level: 0 },
      { a: 'c15.sky', to: 'c15b_dusk', t: 190 },
    ] },

    // ---- the point. Dry. Empty. A keeper's log
    { id: 'point', on: { enter: { at: LIGHT, r: 16 } }, do: [
      { a: 'flag.set', flag: 'c15b_point' }, { a: 'c15.sky', to: 'c15b_dusk', t: 50 },
      { a: 'usable', id: 'log', at: LOG, label: 'READ THE KEEPER\'S LOG', time: 1, r: 2.2 },
    ] },
    { id: 'log', on: { event: 'use:log' }, do: [{ a: 'page', id: 'P50' }] },
    { id: 'lampable', on: { step: 2 }, do: [{ a: 'usable', id: 'lamp', at: LDOOR, label: 'LIGHT THE LAMP', time: 5, r: 2.6 }] },
    { id: 'lamp', on: { event: 'use:lamp' }, do: [
      { a: 'cutscene', id: 'lamp', max: 34, keepFade: true, do: [
        { a: 'fade', to: 'black', t: 1.2, wait: true },
        { a: 'prop.call', id: 'lighthouse', method: 'setLit', args: [true] }, cottage(true),
        { a: 'c15.sky', to: 'c15b_dusk', t: 0 },
        { a: 'cam.cut', pos: [171, 2.4, 60], look: HEAD, fov: 42 },
        1.6,
        { a: 'fade', to: 'clear', t: 2.4 }, { a: 'sound.sting', kind: 'hope', vol: 0.6 },
        { a: 'cam.move', pos: [158, 5, 38], look: HEAD, fov: 46, t: 9, ease: 'io' },
        3.2,
        { a: 'caption', text: 'Lamp lit at dusk. No vessels.', t: 6 },
        6,
        // the last picture: from out over the water where a vessel would be, the light going round
        { a: 'cam.cut', pos: [232, 3.5, 132], look: [186, 15, 84], fov: 40 },
        { a: 'cam.move', pos: [268, 7, 166], look: [186, 13, 84], fov: 34, t: 14, ease: 'lin' },
        6.5,
        { a: 'fade', to: 'black', t: 2.5, wait: true }, { a: 'flag.set', flag: 'c15b_lamp' }, /* (it ends the night: not before the last picture has been seen) */
        6,
      ] },
    ] },
  ],
};

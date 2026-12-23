// c01 — TINS (Act I, Day 41). Bible: BIBLE.md lines 437–501.
// Who walks: 1 Lantern from the start; the Bellman (scripted: it is the mission's Gleaner, and it is real again the
// moment it finds somebody); the Lamplighter (scripted, the last stretch to the hatch). No rivals, no free Tripod.
// Flags: tookStencil (a tin taken from the crate stencilled MARLOW LINE · 14; read at the quay gate in c06).
// Pages: P02 (the lamp post by the garage, Cooper's Lane), P03 (a child's exercise book, upstairs in the corner house).
//
// The ground (Marlow is fixed by its seed). Glebe Road / Cooper's Lane is the east-west road z = 16. The runner comes in
// from the west at [0, 18]. North side, west to east: the ruin b:43 (first tin), the corner house b:62 (door [46.2, 30]
// facing the lane; upstairs a front bedroom on the west side, window at x = 43.3, its door in the partition at
// [45, 32.3]; the stair comes up in the other room), the garage b:63 (the stencilled crate), the church b:0 behind them.
// South side: No. 12 = the ruin b:54 (north wall z = 5), b:58 (Tomas's roof). The hatch is 105 m off to the north-east.
// The night: tins west to east -> the crate, Tomas, the handset -> the standpipe [44, 22.5] -> the bell -> upstairs ->
// THE BELLMAN AT THE WINDOW (playable, ~85 s) -> out by the back, the cut, the bandage -> Tomas's pack -> the Lamplighter
// lights the lane behind you -> the steps.  Checkpoints: 1 the standpipe, 2 the back door after the window.
import { MISSION_META } from '../hub.js';
import { drop, stripFood, giveTins, hasFood, npcOf, upstairs, allUp, droneNear, hideTick, seize, cut } from './c01_fx.js';
import { tellBeat } from './tell.js';

const HOUSE = 'b:62', HI = 62, NO12 = 'b:54', GARAGE = 'b:63';
const TAP = [44, 22.5], CRATE = [65.3, 31.4], LAMP = [58.7, 23.3], HATCH = [108, 98];
const BED = [43.3, 3.25, 33.2], SILL = [43.3, 4.35, 30.3], DOOR = [46.25, 1.35, 29.2]; // the bedroom floor mark, the window the hood fills, the street door
const STAND = [43.8, 17.6]; // where the Bellman stands to bow: twelve metres off the glass, No. 12 behind it (its walk ends a metre and a half short, to the west)
const MEN = [[40.4, 2.6], [42.1, 3.1], [43.7, 2.2]], PAVE = [41.6, 8.4]; // the three in No. 12, and the pavement he is put back on
const TOMAS_UP = [44, 3.25, 30.95], BOOT = [43.95, 3.35, 31.4], CROWS = [75, 13, 66]; // where Tomas crouches in the bedroom (under the window, by the door: from the marker the hood, the doorway and his boot are all in one view, and he is never between the camera and any of them); the church roof (b:0, 19 m to the top of it)
const PEEP = 'sill_62'; // the level's own peep: an eye over the sill of the front bedroom (both players)
const STALK = [0.74, 0.68, 0.95]; // the colour of the little lamp in the stalk's head
const PICK = [56, 13]; // where it stands while its claws are in No. 12: off to the right of the window's view, so the lane between the glass and the ruin is clear
const M3 = { UP: 3.2, HOLD: 7.4, AT: [41.3, 5.7, 17] }; // the third man: seconds up (and down), seconds held, and where the claw stops with him: out over the lane, twelve metres from the glass, in the middle upper pane against the sky
// the Bellman's stalk and its bow (host drives; the stalk and the dip ride the machine's snapshot to a guest)
const PROBE = (to, speed, look) => ({ a: 'tripod.probe', id: 'bellman', to, speed, ...(look ? { look } : {}) }), HOME = { a: 'tripod.probe', id: 'bellman', home: true }, BOW = (on) => ({ a: 'tripod.low', id: 'bellman', on });
const crate = (R) => R.world.loot.find((c) => c.dropped && c.label === 'MARLOW LINE · 14');
// (raid.radio drops Tomas's lines on a `noTomas` night, and this one starts as one: his lines are `say`, one at a time)
const T = (text, o) => ({ a: 'say', who: 'tomas', text, wait: true, ...o }), ST = (text) => ({ a: 'radio', lines: [['stranger', text]] });
const cp = (n) => ({ flag: 'cp', eq: n }), fresh = { flag: 'cp', lt: 1 };

// Tomas, as he is after the handset: at your shoulder. (He cannot climb a stair by himself, so he is put upstairs while your back is turned at the tap.)
const TOMAS = (at) => [{ a: 'npc', id: 'tomas', at, name: 'TOMAS', tint: 'green', weapon: 'hunting_rifle', carry: 'pack' }, { a: 'npc.follow', id: 'tomas', who: 'host', dist: 3.4, side: 1.1 }];
const TAPUSE = { a: 'usepoint', id: 'tap', at: TAP, r: 2.6, label: 'FILL YOUR BOTTLE', time: 6 };

export default {
  id: 'c01', chapter: 1, name: 'Tins', level: 'marlow_story', time: 900, hud: 'plain', weather: 'clear', def: { env: 'dusk', tripods: 0, drones: 1, rivals: [] }, gleaners: 0, aliens: { listener: 0, vigil: 0 }, ...MISSION_META.c01,
  seed: 4, // (the town's houses are the level's; the RAID's seed says which corner the hatch is in. 4 and 6 put the Marlow stair in the north-east at [107.5, 97.8], where every distance below was paced from. c02 uses the same.)
  spawn: [-5, 19, -90],
  // the bible's kit is one tin, a kitchen knife, cloth x2. The tin is left out (a `collect` step counts what is in the pack: it would read 1/4 before a cupboard is opened), and one bandage is put in: "Bandage it" needs something to bandage with.
  outfit: 'cardigan', // the same clothes as Alder Close, forty-one days on
  kit: { w: [], bag: [['cloth', 2], ['bandage', 1]], knife: 2 },
  noTomas: true, // nobody is on the wire until Tomas hands over a handset
  noTips: ['body'], // (Tomas's "that figure by your health is you" IS the lesson about the wound figure)
  cast: { tomas: { name: 'TOMAS', tint: 'green' } },
  brief: 'Day 41.\n\nOne tin left. Marlow Heights has not been picked clean: too close to the church, and the thing that lives near the church.\n\nFour tins is another week. Go in at dusk. Come out before dark.',
  steps: [
    { type: 'collect', item: 'food', n: 4, kind: 'food', text: 'Find four tins. Kitchens, larders, the dead' },
    { type: 'script', flag: 'c01_tap', at: 'c01_tap', label: 'Standpipe', text: 'Fill your bottle' },
    { type: 'script', flag: 'c01_hide', at: 'c01_bed', label: 'Upstairs', text: 'Do not be found' },
    { type: 'deliver', load: 'pack', to: 'burrow_steps', r: 6, label: 'The steps', text: 'Carry his pack. Get him to the steps' },
    { type: 'script', flag: 'c01_home', at: 'c01_hatch', label: 'The Marlow hatch', text: 'Reach the Marlow hatch' },
  ],
  radio: { start: [], step: [] }, // no radio until the handset; every line after it is a beat below
  reward: { bandage: 2, mask: 1, w_pistol: 1, a9: 12 }, money: 80, // "Signed for. Bring it back."
  outro: [
    ['odile', 'Sixty-one. If I let you down these steps you make sixty-two{| between you: one line on my board}, and you eat what you bring.'],
    ['odile', 'Any fever? Any cough?'],
    ['you', 'No.'],
    ['odile', 'Then you\'re {the healthiest thing} I\'ve seen in a month. Welcome to the Burrow.'],
    ['tomas', 'They carried my pack. Put that on your board.'],
  ],
  script: [
    // ------------------------------------------------------------ the street as it is tonight (every attempt)
    tellBeat, { id: 'c01_set', on: 'start', do: [
      { a: 'c01.breath' }, // (a guest's own breath bar)
      { a: 'peep.enable', id: PEEP, on: false }, // (nobody puts an eye over the sill while the eye is in the window: it opens when the hood turns away)
      { a: 'mark', id: 'c01_hatch', at: [HATCH[0], 0.5, HATCH[1]] }, { a: 'mark', id: 'c01_tap', at: [TAP[0], 0.2, TAP[1]] }, { a: 'mark', id: 'c01_bed', at: BED }, { a: 'mark', id: 'c01_no12', at: [42, 4, 3] }, { a: 'mark', id: 'c01_m3', at: [PAVE[0], 1, PAVE[1]] },
      { a: 'prop.spawn', id: 'c01_pipe', kind: 'standpipe', at: TAP, yaw: -90, args: [{ queue: 0 }] }, { a: 'prop.call', id: 'c01_pipe', method: 'setRunning', args: [true] },
      // chalk: a ring by the door of the first ruin, the corner house and No. 12; struck through on the burnt ones by the church
      { a: 'prop.spawn', id: 'c01_chalk', kind: 'chalkRings', at: [0, 0], collide: false, walk: false, args: [[
        { x: -1.5, y: 1.55, z: 30.38, yaw: Math.PI, kind: 'ring', size: 0.5 }, { x: 47.5, y: 1.55, z: 29.72, yaw: Math.PI, kind: 'ring', size: 0.5 }, { x: 40.3, y: 1.55, z: 5.42, yaw: 0, kind: 'ring', size: 0.5 },
        { x: 80.2, y: 1.55, z: 1.4, yaw: 0, kind: 'struck', size: 0.55 }, { x: 108.3, y: 1.55, z: 33.6, yaw: -Math.PI / 2, kind: 'struck', size: 0.55 }]] },
      { a: 'call', fn: (D, R) => { stripFood(R);
        drop(R, -3.2, 34.6, 'food', [{ id: 'food', n: 1 }], 'a larder'); drop(R, 30, 21.4, 'body', [{ id: 'food', n: 1 }, { id: 'cloth', n: 1 }], 'a dropped pack');
        drop(R, CRATE[0], CRATE[1], 'crate', [{ id: 'food', n: 1 }], 'MARLOW LINE · 14');
        drop(R, LAMP[0], LAMP[1], 'body', [{ id: 'note', n: 1 }], 'the lamp post'); drop(R, 42.5, 35.6, 'tool', [{ id: 'note', n: 1 }], 'a child\'s exercise book', 3.3); } },
    ] },
    { id: 'c01_open', on: 'start', if: fresh, do: [3, { a: 'caption', text: 'The rings on the doors are chalk. You do not know whose.', t: 5.5 }] },
    { id: 'c01_scout', on: (D, R) => droneNear(R, 40), if: { not: 'c01_belled' }, do: [{ a: 'caption', text: 'A scout. If its lamp finds you it calls something taller. Put a wall between you.', t: 6.5 }] },
    { id: 'c01_pears', on: { pick: 'food' }, if: fresh, do: [{ a: 'toast', text: 'TIN OF PEARS. Three more is a week.' }] },

    // ------------------------------------------------------------ the garage on Glebe Road: MARLOW LINE · 14
    { id: 'c01_crate', on: (D, R) => { const c = crate(R); return !!c && c.opened; }, if: fresh, do: [
      ST('That one\'s stencilled. Read it. Then put the lid back and I won\'t have to do anything.'),
      { a: 'until', until: (D, R) => !hasFood(crate(R)), max: 9 },
      3,
      ST('I\'m coming down. I\'ve a bad knee, so you\'ve a minute to decide if you\'re robbing me.'),
      { a: 'npc', id: 'tomas', at: [72.5, 3], yaw: -60, tint: 'green', weapon: 'hunting_rifle', carry: 'pack' },
      { a: 'npc.walk', id: 'tomas', to: [64.6, 25.6], speed: 1.9, wait: true, max: 30 },
      { a: 'npc.face', id: 'tomas', at: 'host' },
      { a: 'until', until: { near: ['host', 'tomas'], r: 7 }, max: 40 },
      { a: 'call', fn: (D) => { const n = npcOf(D, 'tomas'); if (n) n.name = 'TOMAS'; } },
      { a: 'sound', name: 'radio_blip', vol: 0.9 }, { a: 'toast', text: 'A handset. MARLOW LINE on a strip of tape.' },
      { a: 'flag.set', flag: 'c01_met' },
      { a: 'call', fn: (D, R) => { R.mission.noTomas = false; } }, // (the tips are his from here)
      { a: 'npc.follow', id: 'tomas', who: 'host', dist: 3.4, side: 1.1 },
      // the rest of the week is further down the lane: a larder across the road, and one of the dead
      { a: 'call', fn: (D, R) => { drop(R, 60.4, -0.6, 'food', [{ id: 'food', n: 1 }], 'a larder'); drop(R, 77.5, 21.6, 'body', [{ id: 'food', n: 1 }], 'a dropped pack'); } },
      T('Tomas. Marlow line. That handset\'s worth more than you are, so don\'t drop it.'), T('You\'re thin, you\'re quiet and you\'re alive on Day 41. I can use that. Finish your shopping.'),
    ] },
    // he remembers (c06, the quay gate)
    { id: 'c01_took', on: (D, R) => { const c = crate(R); return !!c && c.opened && !hasFood(c); }, if: fresh, do: [
      { a: 'flag.set', flag: 'tookStencil', value: true, save: true },
      ST('…Or take a tin. One. You look like you need it worse than the stencil does.'),
    ] },

    // ------------------------------------------------------------ step 1 done: the standpipe (checkpoint 1)
    { id: 'c01_cp1', on: 'start', if: cp(1), retry: false, do: [{ a: 'call', fn: (D, R) => { R.mission.noTomas = false; } }, { a: 'player.place', at: [38.5, 20.5], yaw: 80 }, { a: 'call', fn: (D, R) => giveTins(R, 4) }, { a: 'flag.set', flag: 'c01_met' }, ...TOMAS([36.5, 19])] },
    { id: 'c01_water', on: { step: 0 }, if: { all: ['c01_met', { flag: 'cp', lt: 2 }] }, do: [
      { a: 'checkpoint', n: 1, if: fresh }, TAPUSE,
      T('Standpipe on Cooper\'s Lane still runs. Fill up. Red water isn\'t water — look before you drink.'),
    ] },
    // [T: step 2 started] A bell. One cracked note, then a gap, then two.
    { id: 'c01_bell', on: { event: 'usestart:tap' }, do: [
      { a: 'quiet' }, { a: 'flag.set', flag: 'c01_belled' }, // from here to his pack on your shoulders nothing of the game's own is said or shown: no lesson, no long-wave voice, no banner
      { a: 'sound.duck', t: 5, depth: 0.5 }, { a: 'sound.bellToll', at: [99, 118], cracked: true, vol: 1 },
      { a: 'birds', at: CROWS, id: 'c01_crows', n: 26, t: 15, r: 20, settle: false }, // Birds go up over the church. (They do not come back down to it.)
      // (Tomas goes ahead while your hands are on the tap: by the time he says "upstairs" he is up there)
      { a: 'npc.walk', id: 'tomas', to: [46.3, 31.6], run: true },
      3.1, { a: 'sound.bellToll', at: [99, 116], cracked: true, vol: 1 }, 0.85, { a: 'sound.bellToll', at: [99, 115], cracked: true, vol: 1 },
      { a: 'tripod', id: 'bellman', nemesis: 'bellman', name: false, lamp: [0.24, 0.21, 0.31], at: [99, 132], yaw: 180 }, // (lamp: a quarter of its brightness. At twelve metres the full searchlight turns the bedroom white and hides everything in it.) (name: false: no banner ever names it. The name is Tomas's to say, afterwards)
      { a: 'tripod.walk', id: 'bellman', path: [[99, 92], [99, 36]], speed: 3.3 },
      1.4, { a: 'npc', id: 'tomas', at: TOMAS_UP, yaw: -20, tint: 'green', weapon: 'hunting_rifle', carry: 'pack', pose: 'crouch' }, /* (no name over his head in here: he is furniture) */ { a: 'npc.face', id: 'tomas', at: [43.2, 32.6] },
      1.2, { a: 'flag.set', flag: 'c01_tap', if: { not: 'c01_tap' } }, // (the bell stops the tap whether the bottle is full or not)
    ] },
    { id: 'c01_inside', on: 'c01_tap', if: { flag: 'cp', lt: 2 }, do: [
      { a: 'usepoint', id: 'tap', off: true }, { a: 'prop.call', id: 'c01_pipe', method: 'setRunning', args: [false] },
      { a: 'nudge', to: [46.25, 2.5, 30], t: 2.5 },
      T('Stop the tap. Hear that? That\'s a church bell with no church. Inside. Upstairs. Now.'),
    ] },

    // ------------------------------------------------------------ SET PIECE: the Bellman at the window
    // It waits at the corner by the church, tolling, for as long as it takes you to climb the stairs. From the moment
    // somebody is in the bedroom it is the bible's clock: 0 the whisper, ~11 it stops in the lane and bows, 20 the
    // pale light walks the room, 30 the stalk comes in by the street door and up the stair, 45 Tomas's boot, 50 No. 12,
    // 60 the cough. Nothing here takes the stick: the rule is the rule of the room (c01_watch).
    { id: 'c01_window', on: (D, R) => !!D.flag('c01_tap') && upstairs(R, HI), if: { flag: 'cp', lt: 2 }, do: [
      { a: 'sound.bellToll', at: 'bellman', cracked: true, vol: 1 }, { a: 'lamps', on: false, at: TAP, r: 46, t: 2.5 }, { a: 'env', exposure: 0.66, t: 9 }, // the landing lamp gutters: the lane's lamps go with it
      { a: 'say', who: 'tomas', text: 'Below the sill. Whatever comes through that window, you are furniture.', t: 5 },
      { a: 'sound.heartbeat', bpm: 62, level: 0.35 },
      { a: 'tripod.walk', id: 'bellman', path: [[98, 24], [90, 16.5], STAND], speed: 7.2, turn: 1, wait: true, max: 30 },
      { a: 'tripod.face', id: 'bellman', at: [SILL[0], SILL[2]], hold: true, turn: 0.9, wait: true },
      { a: 'tripod.eye', id: 'bellman', at: SILL }, BOW(true), // it BOWS: the hood comes down level with the upstairs window
      { a: 'sound.sting', kind: 'dread', vol: 0.8 }, { a: 'sound.duck', t: 6, depth: 0.6 }, { a: 'shake', amp: 0.15, rumble: 0.3 },
      { a: 'nudge', to: SILL, t: 2.2, k: 1.2 },
      2.6,
      // 20 s: the pale light, along the far wall, the bed, the door
      { a: 'flag.set', flag: 'c01_ph', value: 1 }, { a: 'caption', text: 'Hold FIRE to hold your breath.', t: 5 },
      { a: 'tripod.eye', id: 'bellman', at: [42.6, 4.5, 37.2] }, 3, { a: 'tripod.eye', id: 'bellman', at: [42.2, 3.5, 34.6] }, 3, { a: 'tripod.eye', id: 'bellman', at: [44.9, 4.1, 32.3] }, 2.8,
      // 30 s: the eye-stalk, in by the DOWNSTAIRS door. You hear it on the stairs.
      { a: 'tripod.eye', id: 'bellman', at: [43.6, 0.2, 25] }, { a: 'flag.set', flag: 'c01_ph', value: 2 }, { a: 'sound.heartbeat', bpm: 84, level: 0.5 }, // (the great light goes down to the lane: the room is dark, and the next light in it is the stalk's)
      { ...PROBE([DOOR[0], 2.2, 27.4], 10), light: STALK }, 2.0, // (from here to HOME the machine's one lamp is the stalk's)
      PROBE(DOOR, 4), 1.1, { a: 'sound', name: 'door_creak', at: [46.25, 1.3, 30], vol: 1, max: 60 },
      PROBE([46.2, 1.4, 31.9], 1.7, [45.7, 2.6, 35]), 1.6,
      PROBE([45.75, 1.9, 33.3], 1.4, [45.75, 4.4, 37]), 1.2, { a: 'sound', name: 'footstep_wood', at: [45.7, 2, 34], vol: 0.7, max: 40 },
      PROBE([45.75, 4.75, 36.6], 1.8, [46.8, 4.4, 34]), 2.8, // its light climbs the stairwell
      PROBE([46.75, 4.5, 34.2], 1.3, [46.4, 4.2, 32.3]), 2.2,
      PROBE([46.2, 4.5, 32], 1, [44.2, 4.1, 32.4]), 2.2,
      // round the bedroom door a hand's width at a time (it stays in the doorway: any further in and it stands between the runner and Tomas)
      PROBE([45.5, 4.5, 31.95], 0.28, [43.2, 3.3, 33.6]), 2.6,
      PROBE([45.42, 4.45, 31.8], 0.12, [42.9, 3.2, 32.4]), 2.2,
      // 45 s: the light rests on Tomas's boot. It stays there.
      { a: 'sound.duck', t: 5, depth: 0.8 }, PROBE([45.4, 4.35, 31.75], 0.08, BOOT), 4.4,
      // It moves on. It withdraws.
      PROBE([45.45, 4.5, 31.9], 0.15, [42.4, 3.6, 31.6]), 1.6,
      // (the three in No. 12 are stood there only now: nobody on the bedroom floor could see into it, and they are draw calls. The sill opens in the same frame.)
      { a: 'npc', id: 'm1', at: MEN[0], pose: 'cower', tint: 'brown' }, { a: 'npc', id: 'm2', at: MEN[1], pose: 'cower', tint: 'grey' }, { a: 'npc', id: 'm3', at: MEN[2], pose: 'cower', tint: 'pale' },
      HOME, { a: 'tripod.eye', id: 'bellman', at: [43.6, 0.2, 25] }, 1.4, { a: 'flag.set', flag: 'c01_ph', value: 3 }, { a: 'sound.heartbeat', level: 0 }, { a: 'peep.enable', id: PEEP, on: true }, { a: 'env', exposure: 0.9, t: 5 },
      1.2, BOW(false), { a: 'tripod.eye', id: 'bellman', off: true },
      // 50 s: across the lane. It goes round to the end of No. 12, bows over it, and the claws go in through the top of the house and bring out three people, one at a time. No sound from them at all.
      { a: 'nudge', to: 'c01_no12', t: 3, k: 1.3 },
      { a: 'tripod.walk', id: 'bellman', path: [PICK], speed: 5, turn: 1, wait: true, max: 14 },
      { a: 'tripod.face', id: 'bellman', at: [42, 5], hold: true, turn: 0.9, wait: true }, BOW(true), { a: 'tripod.eye', id: 'bellman', at: 'c01_no12' },
      // whoever has not put an eye over the sill by now has one put there, in the time of a blink (a step back is theirs at any moment). This is the one thing in the night that must not be missed.
      { a: 'if', if: { all: [{ peep: false }, (D, R) => allUp(R, HI)] }, then: [{ a: 'fade', to: 'black', t: 0.3, wait: true }, { a: 'peep', id: PEEP }, { a: 'fade', to: 'clear', t: 0.6 }] },
      { a: 'peep.zoom', fov: 34, at: [45.5, 2.2, 4], t: 3 }, // (the eye narrows: on No. 12 and the way the claw goes home, then on the one man. The stick still moves it.)
      1.6, { a: 'npc.pose', id: 'm1', pose: 'stand' }, { a: 'tripod.lift', id: 'bellman', npc: 'm1', dur: 5, wait: true }, 0.8, { a: 'npc.pose', id: 'm2', pose: 'stand' }, { a: 'tripod.lift', id: 'bellman', npc: 'm2', dur: 4.6, wait: true }, 0.8,
      // 60 s: the third one coughs. The claw stops in the air.
      { a: 'flag.set', flag: 'c01_m3t', value: 1 }, { a: 'npc.pose', id: 'm3', pose: 'stand' }, { a: 'tripod.lift', id: 'bellman', npc: 'm3', dur: M3.UP, hold: M3.HOLD, at: M3.AT, back: PAVE }, // (not waited on: the cough and the stalk happen while he hangs there)
      { a: 'peep.zoom', fov: 26, at: [M3.AT[0] + 3.1, M3.AT[1] - 0.4, M3.AT[2]], t: 4 }, // (he and the stalk that looks at him are both in the upper left pane: the crossbar runs under his feet, the upright is to the right of them, the objective's line of text too)
      M3.UP - 0.25, { a: 'sound.duck', t: 6.5, depth: 0.85 }, { a: 'sound.cough', kind: 'chesty', at: 'm3', vol: 1 }, { a: 'tripod.eye', id: 'bellman', at: 'm3' },
      0.9, { ...PROBE([M3.AT[0] + 1.75, M3.AT[1] + 1.1, M3.AT[2] + 1.1], 5, [M3.AT[0], M3.AT[1] + 0.9, M3.AT[2]]), light: STALK }, // the stalk comes round and looks at him for a long moment
      2.6, { a: 'sound.cough', kind: 'stifled', at: 'm3', vol: 0.8 },
      M3.HOLD - 3.25, // — then the claw puts him back on the pavement, gently
      { a: 'peep.zoom', fov: 25, at: [PAVE[0] + 2.2, 2.6, PAVE[1]], t: M3.UP }, M3.UP + 0.2, { a: 'flag.set', flag: 'c01_m3' }, { a: 'npc.pose', id: 'm3', pose: 'cower' },
      HOME, { a: 'tripod.eye', id: 'bellman', off: true },
      1.6, { a: 'tripod.horn', id: 'bellman', phrase: 'calling' }, 2.6, // three short blasts on the horn
      { a: 'flag.set', flag: 'c01_saw' }, { a: 'flag.set', flag: 'c01_ph', value: 4 },
      // It straightens and walks on toward the church, tolling.
      BOW(false), { a: 'peep.zoom', off: true, t: 5 }, { a: 'env', exposure: 1, t: 8 }, { a: 'tripod.walk', id: 'bellman', path: [[88, 16.5], [99, 30], [99, 92], [99, 136]], speed: 4.6, turn: 0.7 },
      4.5, { a: 'flag.set', flag: 'c01_hide' },
    ] },
    // the rule of the room, four times a second; and what happens to whoever breaks it
    { id: 'c01_watch', on: (D, R) => hideTick(D, R, HI), do: [
      { a: 'flag.set', flag: 'c01_caught' }, { a: 'env', exposure: 1, t: 3 }, { ...PROBE([45.6, 4.5, 32], 3), light: false, if: { flag: 'c01_ph', eq: 2 } }, { a: 'sound.heartbeat', level: 0 }, { a: 'sound.sting', kind: 'impact', vol: 0.9 }, // (the lamp goes back from the stalk to the hood; the stalk itself stays in the room: seize)
      { a: 'call', fn: (D, R) => { const st = D.byId.c01_window; if (st && st.th) { st.th.kill(); st.th = null; st.running = false; } seize(D, R); } },
      { a: 'quiet', off: true, drop: true }, { a: 'warn', text: 'IT HAS YOU — TAP FIRE', t: 3 }, // (a fight now: the game may speak again)
      // if they tear loose and it loses them, the night goes on without the three in No. 12 ever having been seen
      30, { a: 'until', until: { tripod: 'bellman', is: 'calm' }, max: 240 },
      { a: 'tripod.take', id: 'bellman', which: 'nearest', near: STAND }, { a: 'tripod.horn', id: 'bellman', phrase: 'calling' }, 2.6,
      { a: 'tripod.walk', id: 'bellman', path: [[99, 30], [99, 136]], speed: 4.6 }, { a: 'flag.set', flag: 'c01_ph', value: 4 }, 6, { a: 'flag.set', flag: 'c01_hide' },
    ] },

    // ------------------------------------------------------------ [T: hide done] (checkpoint 2: the back door)
    { id: 'c01_cp2', on: 'start', if: cp(2), retry: false, do: [
      { a: 'call', fn: (D, R) => { R.mission.noTomas = false; } },
      { a: 'player.place', at: [48.6, 36.2], yaw: 0 }, { a: 'call', fn: (D, R) => giveTins(R, 4) }, { a: 'flag.set', flag: 'c01_met' }, { a: 'flag.set', flag: 'c01_tap' }, { a: 'flag.set', flag: 'c01_ph', value: 4 }, { a: 'flag.set', flag: 'c01_saw' },
      ...TOMAS([47.2, 35.2]), { a: 'npc', id: 'm3', at: [42.4, 2.4], pose: 'cower', tint: 'pale' }, { a: 'lamps', on: false, at: TAP, r: 46, t: 0 }, 0.6, { a: 'flag.set', flag: 'c01_hide' },
    ] },
    { id: 'c01_after', on: 'c01_hide', do: [
      { a: 'quiet' }, // (still on from the bell, unless this night began at the back door or it had somebody)
      { a: 'checkpoint', n: 2, if: { flag: 'cp', lt: 2 } },
      ...TOMAS([47.4, 35.4]), // (down the stair while you get off the floor: he cannot walk it)
      T('It put one back. Six weeks I\'ve watched that thing and I\'ve never seen it put one back.', { if: 'c01_saw' }),
      T('They call it the Bellman. And those three blasts mean the other one\'s coming. Bell, then fire. Always. Move.'), { a: 'flag.set', flag: 'c01_told' },
      // the one it put back goes in again, to where the other two were
      { a: 'npc.pose', id: 'm3', pose: 'stand' }, { a: 'npc.walk', id: 'm3', to: [42.4, 2.4], speed: 1.3, wait: true, max: 30 }, { a: 'npc.pose', id: 'm3', pose: 'cower' },
    ] },
    // Leaving by the back: the kitchen window is broken. Climbing out, a light bleed on one arm.
    { id: 'c01_cut', on: { all: ['c01_told', (D, R) => !R.player.indoor && !R.player.dead] }, do: [
      { a: 'call', fn: (D, R, skip) => { cut(R); if (!skip) R.hud.warn('GLASS — YOU ARE CUT. BANDAGE IT', 2.6); } }, // (the host alone is cut, so the host alone is told)
      T('You\'re cut. Get behind the wall and bind it. Quietly. They can hear cloth tear.'),
      // [T: bandaged] Tomas takes two steps and his knee goes.
      { a: 'until', until: (D, R) => R.player.bleed <= 0, max: 50 }, 3.4,
      { a: 'npc.follow', id: 'tomas', off: true }, { a: 'npc.pose', id: 'tomas', pose: 'kneel' }, { a: 'npc.carry', id: 'tomas', what: null },
      { a: 'load', id: 'pack', kind: 'pack', at: { of: 'tomas', fwd: 0.9 }, w: 14, label: 'Tomas\'s pack' },
      T('Knee. Take my pack. It\'s fourteen kilos and it\'s sixty people\'s Tuesday, so if you run with it I\'ll shoot you.', { wait: false }),
      { a: 'until', until: (D, R) => !!R.player.load || (R.coop && R.coop.list.some((q) => q.load)), max: 600 },
      { a: 'npc.pose', id: 'tomas', pose: 'stand' }, { a: 'npc.follow', id: 'tomas', who: 'host', dist: 2.2, side: 1.3 }, { a: 'flag.set', flag: 'c01_pack' }, { a: 'quiet', off: true, drop: true },
    ] },
    { id: 'c01_home', on: { all: [{ step: 3 }, { enter: [HATCH[0], HATCH[1], 9] }] }, do: [{ a: 'flag.set', flag: 'c01_home' }] },
    // [T: 60 m from the hatch] Behind you the Lamplighter comes into Cooper's Lane. One at a time. Unhurried.
    { id: 'c01_lamp', on: { all: ['c01_pack', { enter: [HATCH[0], HATCH[1], 62] }] }, do: [
      { a: 'despawn', id: 'bellman' },
      { a: 'tripod', id: 'lamplighter', nemesis: 'lamplighter', name: false, at: [-34, 16], yaw: 90 },
      { a: 'tripod.walk', id: 'lamplighter', path: [[22, 16]], speed: 4.2, wait: true, max: 40 },
      { a: 'tripod.fire', id: 'lamplighter', at: NO12, t: 3.6, charge: 2, wait: true }, { a: 'burn', b: NO12, t: 400, n: 6 }, { a: 'npc.die', id: 'm3' },
      T('Don\'t watch. …Everyone watches the first time. That one\'s the Lamplighter. You\'ll see why.', { wait: false }),
      2.2, { a: 'tripod.fire', id: 'lamplighter', at: HOUSE, t: 3.6, charge: 2, wait: true }, { a: 'burn', b: HOUSE, t: 400, n: 6 },
      2.6, { a: 'tripod.walk', id: 'lamplighter', path: [[40, 16]], speed: 2.6, wait: true, max: 20 },
      { a: 'tripod.fire', id: 'lamplighter', at: GARAGE, t: 3.2, charge: 2, wait: true }, { a: 'burn', b: GARAGE, t: 400, n: 4 },
      3, { a: 'tripod.walk', id: 'lamplighter', path: [[58, 16]], speed: 2.2 },
    ] },
  ],
};

// c08 — THE HOUSE BY THE PIT (Act III, Days 58–66). Bible: BIBLE.md lines 854–966. Entered straight from c07; c09 follows.
// Level `ruinhouse` (No. 3 Mill Row). The house is at the origin: kitchen north (the CRACK in its front wall looks at the
// pit), scullery south (the pump), the party wall down for two metres between them (the GAP), the coal cellar under the
// scullery (steps under the trap, west end), a hole in the east wall (the breach). The pit is 37 m north-east.
// No brief. No radio: Wren is beside you (SAY lines). Kit: what you carried in c07 (`carry`, and no kit of its own).
// Seven days, each a `segment` with its card, its sky and its checkpoint (cp 1 Day 1 … 5 Day 6, 6 the Orphan at the pit's
// lip, 7 Day 8, 8 Day 9). HUD: TINS · WATER (director `counter`). Each day has one thing to do, to see and to fear, and the
// first two are where the house is learned: its four rooms, its hole, its noise. After them the days get shorter, but for Day 6.
//   Day 1  three tins, one in each corner of the house; a sack over the hole in the wall; then the crack, 8 s: the cylinder
//          cooling, its lid starting to turn.
//   Day 2  the pump, three strokes under the hammering (8 s on, 6 off); a Pyre's head comes round in every silence. Then one
//          tin, fetched from the pantry, between two: all of it to her, or halves (it is felt until the end: `c08_fed`).
//   Day 4  the Bellman passes the wall and sets eighteen people down. Look 12 s: the row, the one who coughs, the pipe.
//   Day 5  the coal cellar, 45 s, a Mender overhead; COVER Wren's cough three times (co-op: the other holds the trap).
//   Day 6  THE REVERSAL. The Orphan comes home; ten seconds of silence with one COVER in it; they burn it and what was
//          in it, and fumigate their own pit. Wren works it out. The held caption says it for whoever missed her.
//   Day 8  the pump once, between a ten-second head turn, and it is slower work than it was. The handle comes off.
//   Day 9  out by the back door. The Bellman has been folded in the garden since yesterday noon. Taken (`takenTo: 'story'`).
// SEEN (any day but the last): outside the walls, a shot, the pump or a step in the gap while the machine is listening,
// in the kitchen when the Mender comes in, a cough not covered. The guard's lamp comes round, white, and the day begins again.
// Pages (three `note` pickups in the house, any day, in id order): P29 the rent book, P30 a child's drawing, P31 Wren's log.
// Taste note (bible 963): Wren is seventeen. She is lifted, not hurt. Nothing in the house is played for disgust.
// Fallbacks the bible allows, taken: the hood does not open (it bows; the Menders bring out what was in it).
// Everything that is in the picture and not the director's (the light, the eye, hunger, the sacking, her place, the lift) is in
// c08_fx.js as private actions, so that a guest has the same nine days: a `call` here is only for what the host decides.
import { MISSION_META } from '../hub.js';
import { COOP_VARIANTS } from '../coop.js';
import './c08_fx.js';

// Everything the crack has to show is staged for the eye at it (CRACK: 24 degrees east of north, 40 either side): the guards left and
// behind, the row across the middle, the ash and the Orphan to the right.
const KIT = [-1.5, 0, 3.6], PIT = [19, 36], CYL = [50, 70], G1 = [46, 44], G2 = [10, 62], OST = [-3, 35], ASH = [-3.4, 25.6], RIDER = [1.6, 20.5], PUMP = [0.1, 0, -2.3];
const ROW = [[0.8, 19.85], [4.6, 17.8], [8.1, 15.9]], RYAW = -152, SET = [1.4, 26], MAN = [10.05, 14.85], RC = [4.6, 1.2, 17.8]; // the row on the pit's lip, in thirds, facing the house; where the baskets come down behind it; the man at its end
const WREN_K = [0.3, 0, 0.8], WREN_C = [-0.6, 0, 4.2], HOUSE = [-6.6, -5.7, 2.5, 5.6]; // her place by the party wall; beside the crack; the walls (x0, z0, x1, z1)
const RED = 0x8a1410, GLASS = [11.5, 0.1, 27.5]; // the pipe on the cylinder's flank is eighty metres off; this length of it, along the pit's near lip, is the one an eye at the crack can read
// the eye at the crack is drawn to what matters (the player's own look wins); `rest` lets it go again
const gaze = (at, fov, t, up) => ({ a: 'peep.look', at, up: up ?? 1.2, fov, t: t || 2.5 }), rest = { a: 'fork', do: [{ a: 'peep.look', at: [10, 3.1, 32], fov: 44, t: 2.5 }, 3, { a: 'peep.look', at: null }] };
const SILL = [5, 1.5]; // outside the breach, clear of the rubble (Day 5: where it stops before it comes in)
const PROPS = ['glass', 'rider', 'sack1', 'sack2'], ACTORS = ['arm', 'g1', 'g2', 'm1', 'm2', 'm3', 'bell', 'orphan', 'censer', 'man', 'rowA', 'rowB', 'rowC'];
const say = (text, o) => ({ a: 'say', who: 'wren_by', text, wait: true, ...(o || {}) }); // (she is beside you: not "Radio room")
const quit = (day) => ({ a: 'stop', if: { flag: 'c08_day', ne: day } }); // a day's own loops end with the day
const runners = (R) => { const a = [R.player]; if (R.coop) for (const pt of R.coop.list) if (!pt.dead) a.push(pt); return a; };
const live = (D, R) => { const d = D.flags.c08_day | 0; return d > 0 && d < 9 && !D.flags.c08_lost && !D.cs && !R.over; };

// ---- what gets you seen
function outside(D, R) { const o = live(D, R) && isOut(R); if (!o) { D.c08o = 0; return false; } if (!D.c08o) { D.c08o = D.simT; D.play([{ a: 'warn', text: 'GET BACK INSIDE', t: 2 }]); } return D.simT - D.c08o > 2.2; } // (a warning, and time to step back in)
function isOut(R) { for (const p of runners(R)) if (p.pos.x < HOUSE[0] || p.pos.x > HOUSE[2] || p.pos.z < HOUSE[1] || p.pos.z > HOUSE[3]) return true; return false; }
function fired(D, R) { const s = R.player.stats.shots | 0, was = D.flags.c08_s; D.flags.c08_s = s; return was !== undefined && s > was && live(D, R); }
// somebody moving in the gap while the machine listens (the silences of Day 2, the head turned on Day 8)
function gapMove(D, R) {
  if (!D.flags.c08_watch || !live(D, R)) { D.c08g = null; return false; } const M = D.c08g || (D.c08g = new Map()); let hit = false;
  for (const p of runners(R)) { const q = M.get(p), x = p.pos.x, z = p.pos.z; if (q && D.simT > q.t && Math.hypot(x - q.x, z - q.z) / (D.simT - q.t) > 0.5 && x > -3.4 && x < -0.8 && Math.abs(z) < 1 && p.pos.y > -1) hit = true; M.set(p, { x, z, t: D.simT }); } return hit;
}
const upstairs = (D, R) => live(D, R) && runners(R).some((p) => p.pos.y > -0.9); // Day 5: not in the coal when it comes in (well up the steps: the one with their hands on the trap stands on them, and a friend's height comes rounded)
const below = (D, R) => runners(R).every((p) => p.pos.y < -1.3);
const SEEN = [
  { a: 'flag.set', flag: 'c08_lost' }, { a: 'peep.exit' }, { a: 'usepoint', id: 'pump', off: true },
  { a: 'tripod.eye', id: 'g1', at: 'host', t: 6, if: { flag: 'c08_day', gte: 2 } }, { a: 'sound', name: 'detected_sting', vol: 0.9 }, 0.7,
  { a: 'fade', to: 'black', t: 0.6 }, 1, { a: 'fail', cause: 'Seen' }, // (never a white screen: photosensitivity)
];
const seenBeat = (id, on) => ({ id, on, if: { not: { flag: 'c08_lost' } }, retry: false, do: SEEN });

// ---- the house, and the things in it that are not the director's
function house(D, R) {
  for (const c of R.world.loot) c.items = c.items.filter((i) => i.id !== 'note'); // (the level's own crates are out on the lane: no page out there)
  R.dropLoot(-3.3, 1.3, 'body', [{ id: 'note', n: 1 }], 'The dresser drawer'); R.dropLoot(0.7, -3.9, 'body', [{ id: 'note', n: 1 }], 'Pinned by the pump'); R.dropLoot(0.6, 2.3, 'body', [{ id: 'note', n: 1 }], 'Wren\'s coat');
}
const pipe = (f) => ({ a: 'prop.call', id: 'cylinder', method: 'pipe.setFill', args: [f, RED] }); // the glass pipe along the cylinder's flank
const dust = (x, z, n) => ({ a: 'dust', at: [x, 2.7, z], r: 2.8, t: 3.2, n: n * 12 }); // (motes off the joists, on every device, and never past the lens: they were grey discs a metre wide)
const wrenAt = (x, y, z, sit) => ({ a: 'c08.wren', at: [x, y, z], sit: !!sit });
// the three places in the house that have a tin in them: one a room, so that by the third the rooms are known
const FIND = [['dresser', [-3.45, 0, 3.8], 'SEARCH THE DRESSER'], ['pantry', [-5.9, 0, 2.3], 'SEARCH THE PANTRY'], ['stairs', [-5.4, 0, -3.3], 'SEARCH UNDER THE STAIRS']];
const HUNGER = { 1: 0, 2: 0.1, 4: 0.3, 5: 0.48, 6: 0.6, 8: 0.82, 9: 0.95 };

// ---- every day starts from nothing: the last day's machines are cleared and this day's are stood (so a retry and a first play are the same day)
// a retry from a later day: the days before it are behind you
const STEP_OF = { 1: 0, 2: 3, 4: 5, 5: 6, 6: 7, 8: 8, 9: 9 }, S_CYL = 2, S_ROW = 5, S_ORPHAN = 7;
const prior = (k) => ({ a: 'call', fn: (D, R) => { if (R.stepI >= k) return; for (let i = R.stepI; i < k; i++) { const st = R.steps[i]; if (st.type === 'look') D.x.stepDone[i] = 1; else if (st.flag) D.flags[st.flag] = st.n || true; } R._checkSteps(); } });
const day = (n, o) => [
  { a: 'flag.set', flag: 'c08_day', value: n }, { a: 'flag.set', flag: 'c08_watch', value: false }, { a: 'flag.set', flag: 'c08_ham', value: false },
  { a: 'sound.hammering', off: true }, { a: 'sound.ticking', level: 0 }, { a: 'usepoint', id: 'pump', off: true },
  ...ACTORS.map((id) => ({ a: 'despawn', id })), ...PROPS.map((id) => ({ a: 'prop.remove', id })),
  { a: 'counter', id: 'tins', label: 'TINS', value: o.tins, low: 0 }, { a: 'counter', id: 'water', label: 'WATER', value: o.water, low: 0 },
  ...FIND.map((f) => ({ a: 'usepoint', id: f[0], off: true })), { a: 'usepoint', id: 'tin', off: true }, { a: 'usepoint', id: 'sack', off: true }, { a: 'usepoint', id: 'feed', off: true }, { a: 'usepoint', id: 'share', off: true },
  { a: 'world', day: n, env: o.env }, { a: 'world', tins: o.tins }, prior(STEP_OF[n]),
  { a: 'c08.day', n, exp: EXP[n], in: n === 1 ? 2.3 : IN, water: o.thirst, hunger: HUNGER[n], sack: n === 1 ? 'off' : n < 6 ? 'up' : 'torn' }, ...(n > 2 ? [{ a: 'c08.body', add: 0.14, if: { flag: 'c08_fed' } }] : []), // (she had your half)
  { a: 'prop.call', id: 'pit_works', method: 'setStage', args: [o.stage] }, { a: 'prop.call', id: 'pit_works', method: 'setRunning', args: [!!o.run] },
  { a: 'prop.call', id: 'cylinder', method: 'setOpen', args: [o.open ?? 1] }, { a: 'prop.call', id: 'cylinder', method: 'setHeat', args: [o.heat ?? 0] }, pipe(o.pipe ?? 0),
  ...(o.stage >= 2 ? [{ a: 'prop.spawn', id: 'glass', kind: 'glassTrough', args: [24, { radius: 0.62 }], at: GLASS, yaw: 24, collide: false, walk: false }, { a: 'prop.call', id: 'glass', method: 'setFill', args: [o.pipe ?? 0, RED] }] : []),
  { a: 'npc', id: 'wren', name: 'WREN', at: WREN_K, yaw: 0, tint: 'pale', pose: 'cower' }, // (every day anew, in the dark between: a friend who joins late has her too)
  { a: 'npc.stop', id: 'wren' }, { a: 'npc.pose', id: 'wren', pose: o.pose || 'cower' }, { a: 'npc.face', id: 'wren', at: [-1.7, 5], snap: true }, wrenAt(...(o.wren || WREN_K), o.sit),
  ...(o.g1 ? [{ a: 'tripod', id: 'g1', at: G1, yaw: -76, lod: 'auto' }, { a: 'tripod.eye', id: 'g1', at: PIT }] : []),
  ...(o.g2 ? [{ a: 'tripod', id: 'g2', at: G2, yaw: 140, lod: 'auto' }, { a: 'tripod.eye', id: 'g2', at: PIT }] : []),
  ...(o.menders ? [{ a: 'alien', id: 'm1', kind: 'mender', at: [7, 23] }, { a: 'alien', id: 'm2', kind: 'mender', at: [-2, 27] }, { a: 'alien', id: 'm3', kind: 'mender', at: [12, 19] }] : []),
  ...(o.dead ? [{ a: 'tripod', id: 'orphan', at: [-4, 38], yaw: 60, lod: 'auto' }, { a: 'tripod.pose', id: 'orphan', pose: 'dead' }] : []),
];
// The light of each day, outside; indoors the eye opens to the dark of the house (IN) and closes again at the crack. No rain on any of them: she says it is so bright.
// (each device's own eye: c08_fx.js. The first night is black outside and only dark within: 1 there, whatever EXP says)
const EXP = { 1: 0.27, 2: 1.05, 4: 0.95, 5: 0.95, 6: 1.2, 8: 0.8, 9: 1.3 }, IN = 1.75;
const SEG = (n, cp, title, sub, mood) => [{ a: 'peep.exit' }, { a: 'segment', at: KIT, yaw: 0, title, sub, t: 3, env: { mood, green: n === 1 ? 1 : 0, rain: 0 }, cp, wait: true }];
// the Menders about their work on the pit's lip, until the day ends
const mendWork = (d) => ({ a: 'fork', do: [{ a: 'repeat', n: 30, do: [quit(d), { a: 'alien.walk', id: 'm1', to: [-2, 27], speed: 1.3 }, { a: 'alien.walk', id: 'm2', to: [-7, 28], speed: 1.1 }, { a: 'alien.walk', id: 'm3', to: [7, 23], speed: 1.2, wait: true }, 2.5, quit(d), { a: 'alien.walk', id: 'm1', to: [7, 23], speed: 1.2 }, { a: 'alien.walk', id: 'm2', to: [-2, 27], speed: 1.3 }, { a: 'alien.walk', id: 'm3', to: [12, 19], speed: 1.1, wait: true }, 3] }] });
// one cough that has to be covered: missed, or let go early, and you are found
const cover = (id, o) => [
  { a: 'sound.cough', kind: 'stifled', at: 'wren', vol: 0.5 }, { a: 'npc.pose', id: 'wren', pose: 'cower' },
  { a: 'hold', id, label: 'COVER — hold FIRE', time: 4, grace: 2.4, ...(o || {}), wait: true, max: 12, if: { not: { flag: 'c08_fed' } } }, { a: 'hold', id, label: 'COVER — hold FIRE', time: 3.2, grace: 3.4, wait: true, max: 12, if: { flag: 'c08_fed' } }, // (she had the whole tin: she can fight it a little longer)
  { a: 'if', if: { flag: 'hold:' + id, eq: 'fail' }, then: [{ a: 'sound.cough', kind: 'chesty', at: 'wren', vol: 1 }, { a: 'if', if: { not: { flag: 'c08_lost' } }, then: SEEN }, { a: 'stop' }] },
];
const stepDone = (i) => ({ a: 'call', fn: (D, R) => { if (R.stepI === i) { D.x.stepDone[i] = 1; R._checkSteps(); } } }); // a look that was not held: the day does not wait for ever
// where an eye is at a hole: the look steps count from there and from nowhere else
const EYES = { crack: 'peep_kitchen', breach: 'breach', gap: 'peep_scullery' };
const eyeBeats = Object.keys(EYES).flatMap((id) => [
  { id: 'eye_' + id, on: { event: 'peep:' + id }, once: false, cooldown: 0, retry: false, do: [{ a: 'mark', id: 'c08_eye', at: EYES[id] }, { a: 'mark', id: 'c08_eye6', at: EYES[id], if: { flag: 'c08_fell' } }] },
  { id: 'uneye_' + id, on: { event: 'unpeep:' + id }, once: false, cooldown: 0, retry: false, do: [{ a: 'if', if: { not: { peep: true } }, then: [{ a: 'mark', id: 'c08_eye', at: [900, 900] }, { a: 'mark', id: 'c08_eye6', at: [900, 900] }] }] }, // (one of two stepping back does not blind the other)
]);
const FROM = { at: 'c08_eye', r: 2.2 };

// ---- Day 2 and Day 8: the pump, and the thing that listens
const LOOKS = [-4, 13, -4]; // it looks at the house: over the roof, so that the crack sees the lamp turn and stare (at the wall itself, its light lay on the sand under the crack and whited out half the view, every fourteen seconds)
const hammer = { a: 'fork', do: [{ a: 'repeat', n: 60, do: [
  quit(2), { a: 'flag.set', flag: 'c08_watch', value: false }, { a: 'flag.set', flag: 'c08_ham', value: true }, { a: 'sound.hammering', at: [PIT[0], 0, PIT[1]], opts: { on: 8, off: 9999 } }, { a: 'prop.call', id: 'pit_works', method: 'setRunning', args: [true] }, { a: 'tripod.eye', id: 'g1', at: PIT }, 8,
  quit(2), { a: 'sound.hammering', off: true }, { a: 'flag.set', flag: 'c08_ham', value: false }, { a: 'prop.call', id: 'pit_works', method: 'setRunning', args: [false] }, { a: 'tripod.eye', id: 'g1', at: LOOKS }, 0.7,
  quit(2), { a: 'flag.set', flag: 'c08_watch', value: true }, { a: 'caption', text: 'When it stops, you stop.', t: 4.6, if: { not: { flag: 'c08_told' } } }, { a: 'flag.set', flag: 'c08_told' }, 5.3,
] }, { a: 'flag.set', flag: 'c08_watch', value: false }] };
const headTurn = { a: 'fork', do: [{ a: 'repeat', n: 60, do: [
  quit(8), { a: 'flag.set', flag: 'c08_watch', value: false }, { a: 'tripod.eye', id: 'g1', at: PIT }, 6,
  quit(8), { a: 'tripod.eye', id: 'g1', at: LOOKS }, { a: 'sound', name: 'metal_stress', at: G1, vol: 0.5, max: 300 }, 0.7, quit(8), { a: 'flag.set', flag: 'c08_watch', value: true }, 3.3,
] }, { a: 'flag.set', flag: 'c08_watch', value: false }] };
const squeal = { a: 'repeat', n: 3, do: [{ a: 'prop.call', id: 'cellar', method: 'pumpStroke', if: { using: 'pump' } }, 1] };

// ---- Day 4: the row
// a basketful: they are put down in the machine's own shadow behind the row, and walk to their places in it without being told
const basket = (id, k, n) => [{ a: 'sound', name: 'metal_stress', at: SET, vol: 0.5, max: 200 }, { a: 'crowd', id, n, at: SET, r: 1.7, any: true, seed: 31 + k, push: false }, { a: 'crowd.queue', id, at: ROW[k], yaw: RYAW, cols: 6, gap: 0.72, speed: 1.7 }, 2.6];
const d4 = [
  { a: 'sound.bellToll', at: [-40, 0, -40], cracked: true, vol: 0.7 }, 2,
  { a: 'tripod', id: 'bell', nemesis: 'bellman', name: false, at: [-21, -37], yaw: 60, caught: 3 }, { a: 'tripod.walk', id: 'bell', path: [[-12, -32], [-9, -14]], speed: 4.8, wait: true, max: 40 },
  { a: 'shake', amp: 0.7 }, dust(-1.5, 2.5, 6), { a: 'sound', name: 'thud', at: [-9, 0, -14], vol: 1 }, // its foot lands in the garden
  { a: 'tripod.walk', id: 'bell', path: [[-9, 8], [-6, 20], SET], speed: 3.8, wait: true, max: 40 }, { a: 'tripod.face', id: 'bell', at: RC, hold: true }, { a: 'tripod.eye', id: 'bell', at: RC },
  // it gets down behind the place where they will stand, and lowers them to the sand, one basket at a time. Nobody runs.
  gaze(ROW[1], 38, 3, 3.5), { a: 'tripod.kneel', id: 'bell', wait: true }, basket('rowB', 1, 6), basket('rowA', 0, 6), { a: 'npc', id: 'man', at: SET, yaw: 120, tint: 'brown' }, { a: 'npc.walk', id: 'man', to: MAN, speed: 1.7 }, basket('rowC', 2, 5), 1.5,
  { a: 'tripod.rise', id: 'bell' }, { a: 'tripod.eye', id: 'bell', at: RC }, { a: 'mark', id: 'c08_row', at: ROW[1] }, // (rising lets its eye go: put it back on the row, or its light lies across the crack; the look counts from here)
  // the Menders go along the row, each with its lamp: a face, a mouth, the next
  { a: 'alien.walk', id: 'm1', to: [-1.4, 19], speed: 3 }, gaze(ROW[1], 28, 3), { a: 'alien.walk', id: 'm2', to: [4, 15.4], speed: 3, wait: true, max: 9 }, { a: 'npc.stop', id: 'man' }, { a: 'npc.place', id: 'man', at: MAN }, { a: 'npc.face', id: 'man', at: [-1.7, 5] },
  { a: 'alien.walk', id: 'm1', to: [3.4, 15.8], speed: 0.8 }, { a: 'alien.walk', id: 'm2', to: [8.6, 12.7], speed: 0.8 },
  say('Don\'t watch.'), 1.2, say('No — watch. Somebody has to have watched. I\'ll do the next one.'), 1,
  // one man coughs. The lamps stop.
  { a: 'sound.cough', kind: 'chesty', at: 'man', vol: 1 }, { a: 'npc.pose', id: 'man', pose: 'cower' }, gaze('man', 24, 1.6), { a: 'alien.walk', id: 'm1', to: [7.4, 12.6], speed: 2 }, { a: 'tripod.eye', id: 'bell', at: MAN }, 2.6, { a: 'npc.pose', id: 'man', pose: 'stand' }, 0.6,
  // walked, quite gently, the length of the row and past it: between the row and the house, so close you could call to him
  { a: 'npc.walk', id: 'man', to: [4, 13.6], speed: 1.7 }, { a: 'alien.walk', id: 'm1', to: [2, 13], speed: 1.7 }, { a: 'alien.walk', id: 'm2', to: [6.2, 14.4], speed: 1.6 },
  say('They looked in every mouth. Why would you look in the mouth of something you were going to — why are they so careful?', { wait: false }),
  { a: 'until', until: { near: ['man', [4, 13.6]], r: 1.4 }, max: 8 }, { a: 'npc.walk', id: 'man', to: ASH, speed: 1.7 }, { a: 'alien.walk', id: 'm1', to: [ASH[0] - 2.6, ASH[1] - 2.4], speed: 1.8 }, { a: 'alien.walk', id: 'm2', to: [ASH[0] + 2.8, ASH[1] - 1.8], speed: 1.7 },
  { a: 'until', until: { near: ['man', ASH], r: 1.6 }, max: 14 }, { a: 'npc.stop', id: 'man' }, { a: 'npc.place', id: 'man', at: ASH }, { a: 'npc.face', id: 'man', at: G2 },
  gaze(ASH, 34, 2, 3), { a: 'tripod.pose', id: 'g2', pose: 'hood' }, { a: 'tripod.face', id: 'g2', at: ASH, hold: true }, { a: 'tripod.eye', id: 'g2', at: ASH }, 0.8, { a: 'alien.walk', id: 'm1', to: [ASH[0] - 7, ASH[1] - 3], speed: 2.6 }, { a: 'alien.walk', id: 'm2', to: [ASH[0] + 7, ASH[1] - 3], speed: 2.6 }, 1.8,
  { a: 'tripod.fire', id: 'g2', at: ASH, t: 1.2, charge: 1.5 }, 1.8, { a: 'despawn', id: 'man' }, { a: 'smoke', at: ASH, t: 30, size: 0.4 }, 1.6, { a: 'tripod.pose', id: 'g2', pose: 'stand' }, { a: 'tripod.eye', id: 'g2', at: PIT },
  say('One coughed. They took him out of the line first. Like picking a bad one out of a punnet.', { wait: false }), 1.5,
  // the other seventeen, down into the pit and in
  { a: 'tripod.eye', id: 'bell', at: [12, 24] }, gaze(GLASS, 34, 3), { a: 'crowd.walk', id: 'rowC', path: [[10, 20.5], [14, 28], [17, 33]], w: 1.4, speed: 1.5, then: 'vanish' }, 1.8, { a: 'crowd.walk', id: 'rowB', path: [[10, 20.5], [14, 28], [17, 33]], w: 1.4, speed: 1.5, then: 'vanish' }, 1.8, { a: 'crowd.walk', id: 'rowA', path: [[10, 20.5], [14, 28], [17, 33]], w: 1.4, speed: 1.5, then: 'vanish' },
  6.5, { a: 'prop.call', id: 'pit_works', method: 'setRunning', args: [true] }, 1,
  { a: 'prop.tween', id: 'glass', method: 'setFill', from: 0, to: 1, t: 9, args: [RED] }, pipe(1), 7.5, // it fills, slowly, along the whole flank, with red
  rest, { a: 'tripod.eye', id: 'bell', off: true }, { a: 'tripod.face', id: 'bell', at: null }, { a: 'fork', do: [{ a: 'tripod.walk', id: 'bell', path: [[-6, 20], [-9, 8], [-9, -14], [-12, -38], [-44, -40]], speed: 3.8, wait: true, max: 60 }, { a: 'despawn', id: 'bell', if: { flag: 'c08_day', eq: 4 } }] }, 1.5,
  { a: 'until', until: { step: S_ROW }, max: 12 }, stepDone(S_ROW), 3,
];

// ---- Day 6: the one that calls comes home
const d6arrive = [ // (from the checkpoint as from the walk: the Orphan at the lip, everything stopped)
  { a: 'flag.set', flag: 'c08_fell', value: false },
  { a: 'prop.call', id: 'pit_works', method: 'setRunning', args: [false] }, { a: 'tripod.walk', id: 'orphan', to: OST, speed: 2, wait: true, max: 4 }, { a: 'tripod.face', id: 'orphan', at: PIT },
  { a: 'alien.walk', id: 'm1', to: [0, 27], speed: 0.01 }, { a: 'alien.walk', id: 'm2', to: [-2, 27], speed: 0.01 }, { a: 'alien.walk', id: 'm3', to: [7, 23], speed: 0.01 },
  { a: 'tripod.face', id: 'g1', at: 'orphan', hold: true }, { a: 'tripod.face', id: 'g2', at: 'orphan', hold: true }, { a: 'tripod.eye', id: 'g1', at: 'orphan' }, { a: 'tripod.eye', id: 'g2', at: 'orphan' },
  gaze([1, 5, 36], 46, 4), 0.8, { a: 'sound.unansweredCall', at: 'orphan' }, 4,
  // ten seconds in which nothing moves at all
  { a: 'sound.duck', t: 10, depth: 0.04 }, 3.2, cover('cov6', { grace: 2.6 }), 2.4,
  // it kneels; the hood comes down to the sand
  { a: 'tripod.pose', id: 'orphan', pose: 'hood' }, gaze([1, 3, 35], 36, 4), 3,
  { a: 'alien.walk', id: 'm1', to: [-1.5, 33], speed: 1.9 }, { a: 'alien.walk', id: 'm2', to: [-0.5, 35.5], speed: 1.9, wait: true, max: 12 }, 0.8,
  { a: 'prop.spawn', id: 'rider', kind: 'carried', args: ['bale'], at: [-1, 0, 34.2], yaw: 190, scale: 2.2, collide: false, walk: false }, { a: 'c08.rider' },
  gaze('rider', 19, 4, 1), { a: 'prop.move', id: 'rider', to: RIDER, speed: 1.9, turn: false }, { a: 'alien.walk', id: 'm1', to: [RIDER[0] - 2.6, RIDER[1] + 0.6], speed: 1.9 }, { a: 'alien.walk', id: 'm2', to: [RIDER[0] + 2.8, RIDER[1] + 0.8], speed: 1.9 }, 7.6, // (one at each side of it, so the crack sees between them)
  say('That\'s one. That\'s what\'s in them. Oh. Oh, look at it. It can hardly—'),
  { a: 'alien.walk', id: 'm1', to: [-7, 27.5], speed: 2.6 }, { a: 'alien.walk', id: 'm2', to: [9, 23], speed: 2.6 }, 1, { a: 'c08.eye', exp: EXP[6] * 0.42, t: 2.2 }, // (the eye narrows before it: a hard light held for three seconds, not a white screen)
  // the guards lower their hoods together: three full seconds on the thing on the sand, then inside the open hood until the metal runs
  gaze([RIDER[0] + 2, 3, RIDER[1] + 4], 40, 3), { a: 'tripod.pose', id: 'g1', pose: 'hood' }, { a: 'tripod.pose', id: 'g2', pose: 'hood' }, 2.4,
  { a: 'tripod.fire', id: 'g1', at: [RIDER[0], 0.6, RIDER[1]], t: 3, charge: 1.6 }, 4.9, // (one ray does it: two on the same place were a white screen)
  { a: 'prop.remove', id: 'rider' }, { a: 'smoke', at: RIDER, t: 40, size: 0.5 }, 0.6,
  { a: 'tripod.fire', id: 'g1', at: { of: 'orphan', up: 0 }, t: 3.4, charge: 1.2 }, { a: 'tripod.fire', id: 'g2', at: { of: 'orphan', up: 0 }, t: 3.4, charge: 1.2 }, 4.8, // (its hull is the origin: into the bowed hood, not over it)
  // its legs go
  { a: 'c08.eye', exp: EXP[6], t: 3 }, { a: 'tripod.fall', id: 'orphan', dir: 20 }, { a: 'flag.set', flag: 'c08_fell' }, { a: 'mark', id: 'c08_eye6', at: EYES.crack, if: { peep: true } }, 2.6, { a: 'shake', amp: 0.9 }, dust(-1.5, 2.5, 9), { a: 'sound', name: 'thud', at: OST, vol: 1 }, 2.2,
  { a: 'tripod.pose', id: 'g1', pose: 'stand' }, { a: 'tripod.pose', id: 'g2', pose: 'stand' }, { a: 'tripod.eye', id: 'g1', at: PIT }, { a: 'tripod.eye', id: 'g2', at: PIT }, { a: 'tripod.face', id: 'g1', at: null }, { a: 'tripod.face', id: 'g2', at: null },
  say('They burned it. It came home and they burned it.'),
  // a Censer, up out of the pit: three canisters into their own pit
  { a: 'alien', id: 'censer', kind: 'censer', at: [8.5, 25] }, gaze([9, 2.5, 30], 36, 3), 0.6,
  { a: 'fork', do: [{ a: 'alien.fire', id: 'censer', at: [22, 40] }, 2.6, { a: 'pall', at: [22, 40] }, 1.4, { a: 'alien.fire', id: 'censer', at: [15, 31] }, 2.6, { a: 'pall', at: [15, 31] }, 1.4, { a: 'alien.fire', id: 'censer', at: [9.5, 36] }, 2.6, { a: 'pall', at: [9.5, 36] }] }, 1.6,
  say('It was sick. It\'s been asking for help for three weeks and that\'s — that\'s the help.'), 2.2, // (the second canister goes up in her silence)
  say('And now the smoke. On themselves. That\'s what it\'s for. It was never a weapon. It\'s carbolic. It\'s what you do to a ward.'),
  { a: 'until', until: { step: S_ORPHAN }, max: 6 }, 0.6, stepDone(S_ORPHAN), { a: 'peep.exit' }, // (whoever stayed at the crack has had their sixteen seconds; it runs to its end for the rest)
  // she is sitting up, fever-bright, counting on her fingers
  { a: 'npc.pose', id: 'wren', pose: 'stand' }, { a: 'c08.wren', sit: true }, { a: 'npc.face', id: 'wren', at: [-2.3, 2.7] },
  // the one conversation in the house that is looked at: her, by the crack, with the smoke's light on her, over your shoulder; and closer when she gets to it
  { a: 'cutscene', id: 'cold', max: 60, do: [
  { a: 'player.place', at: [-1.95, 0, 3.75] }, { a: 'player.place', at: [-3.2, 0, 1.4], who: 'guest' } /* (behind the camera: a step aside from the host is a back in front of her face, and any nearer to her is a rifle in it) */, { a: 'player.face', at: 'wren', cam: true }, { a: 'cam.cut', pos: [-2.75, 1.5, 2.15], look: [-0.75, 1.1, 4.2], fov: 46 }, { a: 'cam.shake', hand: 0.4 }, { a: 'cam.move', pos: [-2.6, 1.45, 2.3], look: [-0.7, 1.1, 4.2], fov: 41, t: 17, ease: 'inout' }, 1,
  say('The ray\'s for burning what\'s sick. The smoke\'s for after. The man they took out of the line. The queue on Tanner Row, coughing. Tomas.'),
  say('They\'re not killing us. They\'re cleaning. They\'ve caught something and they can\'t shake it and they think they get it from—'), 0.8, { a: 'cam.cut', pos: [-1.35, 1.2, 2.75], look: [-0.6, 1.08, 4.2], fov: 36 }, { a: 'cam.move', pos: [-1.25, 1.2, 2.95], look: [-0.6, 1.1, 4.2], fov: 32, t: 14, ease: 'inout' }, 0.6,
  say('…from us. They get it from us. It\'s a cold. They\'re dying of my cold.'), 1.2,
  say('The chalk. Oh God. The chalk\'s the only part of it that\'s people.'), 1.5,
  { a: 'caption', text: 'They burn the sick and gather the well. They are afraid of a cold.', t: 5.4 }, 4.4,
  ] }, { a: 'flag.set', flag: 'c08_cold', save: true },
];

export default {
  id: 'c08', chapter: 3, name: 'The House by the Pit', level: 'ruinhouse', time: 0, def: { env: 'dusk', noSkyline: true }, weather: 'clear', aliens: { listener: 0, vigil: 0 }, gleaners: 0, ...MISSION_META.c08, // (one base light for all nine days, its mood and exposure eased by the day: under `night` the mornings were nights, and the `dawn` sun stands low behind the pit and burns out half of what the crack shows. This one is behind the house: it falls on their faces)
  cast: { wren_by: { n: 'Wren', role: '', c: '#7fd6e0' } },
  carry: true, silent: true, quiet: true, next: 'c09', takenTo: 'story', spawn: [-1.5, 3.6, 0],
  brief: '',
  steps: [
    { type: 'script', flag: 'c08_tins', n: 3, label: '', text: 'Find what there is to eat' },
    { type: 'script', flag: 'c08_sacked', at: [1.5, 0, 0], label: 'The hole', text: 'Cover the hole in the wall' },
    { type: 'look', at: CYL, up: 3, t: 8, cone: 13, within: 140, from: FROM, label: 'THE CYLINDER', text: 'There is a crack in the kitchen wall. Look' },
    { type: 'script', flag: 'c08_pump', n: 3, at: PUMP, label: 'The pump', text: 'Work the pump while they hammer' },
    { type: 'script', flag: 'c08_ate', label: '', text: 'One tin. Say who eats' },
    { type: 'look', at: 'rowB', up: 1.2, t: 12, cone: 15, within: 60, from: FROM, label: 'THE ROW', text: 'Look at the row' },
    { type: 'script', flag: 'c08_hid', at: [-2.4, 0, -1.5], label: 'The trap', text: 'Hide in the coal cellar. Do not be found' },
    { type: 'look', at: 'orphan', up: -4, t: 16, cone: 30, within: 90, from: { at: 'c08_eye6', r: 2.2 }, label: 'THE ONE THAT CALLS', text: 'Look out at the one that calls' }, // (counted from its fall, through the smoke: a step that closed sooner put "The pump" over the burning. `up` is from its hull)
    { type: 'script', flag: 'c08_pump8', at: PUMP, label: 'The pump', text: 'Work the pump once' },
    { type: 'script', flag: 'c08_lane', at: 'lane', label: 'The lane', text: 'Reach the lane' },
  ],
  radio: { start: [], step: [] },
  reward: {},
  outro: [],
  script: [
    { id: 'open', on: 'start', do: [
      { a: 'budget', machines: 3 }, { a: 'call', fn: house }, { a: 'mark', id: 'c08_eye', at: [900, 900] }, { a: 'mark', id: 'c08_eye6', at: [900, 900] },
    ] },
    ...eyeBeats,
    seenBeat('seen_out', outside), seenBeat('seen_shot', fired),
    seenBeat('seen_pump', { all: [{ flag: 'c08_watch' }, { using: 'pump' }] }), seenBeat('seen_gap', gapMove),
    seenBeat('seen_up', { all: [{ flag: 'c08_min' }, { not: { flag: 'c08_mout' } }, { flag: 'c08_day', eq: 5 }, upstairs] }),
    seenBeat('seen_trap', { event: 'usefail:trap' }),
    // the pump, whichever day: each stroke squeals for its whole length, and is counted
    { id: 'squeal', on: { event: 'usestart:pump' }, once: false, cooldown: 0, retry: false, do: [squeal] },
    { id: 'stroke', on: { use: 'pump' }, once: false, cooldown: 0, retry: false, do: [
      { a: 'if', if: { flag: 'c08_day', eq: 2 }, then: [{ a: 'flag.set', flag: 'c08_pump', add: 1 }, { a: 'counter', id: 'water', label: 'WATER', add: 1, low: 0 }, { a: 'toast', text: 'WATER 3.', if: { flag: 'c08_pump', gte: 3 } }, { a: 'usepoint', id: 'pump', off: true, if: { flag: 'c08_pump', gte: 3 } }],
        else: [{ a: 'counter', id: 'water', label: 'WATER', value: 1, low: 0 }, { a: 'toast', text: 'WATER 1.' }, { a: 'flag.set', flag: 'c08_pump8' }] },
    ] },

    // ------------------------------------------------------------------ Day 1
    { id: 'd1', on: 'start', if: { flag: 'cp', lt: 2 }, retry: false, do: [
      SEG(1, 1, 'Day 58.', 'Night.', 'night'), day(1, { tins: 0, water: 1, thirst: 72, env: 'night', stage: 0, open: 0.08, heat: 1 }), { a: 'flag.set', flag: 'c08_tins', value: 0 },
      { a: 'fork', do: [{ a: 'repeat', n: 7, do: [{ a: 'sound', name: 'hurt_thud', vol: 0.4, rate: 0.6 }, 0.4, { a: 'sound', name: 'step_wood', vol: 0.3, rate: 0.8 }, 0.9, { a: 'sound', name: 'step_wood', vol: 0.2, rate: 1.1 }, 1.6] }] }, dust(-1.5, 2.5, 5), // earth still pattering
      2.2, say('Is that the door? Where the door was?'), say('We\'re on the edge of it. We\'re on the actual edge. Don\'t stand up.'),
      { a: 'sound.ticking', rate: 1.4, level: 0.5 }, FIND.map(([id, at, label]) => ({ a: 'usepoint', id, at, r: 1.45, label, time: 1.5, input: 'interact' })),
      // she is up before you have done, and has the sack in her hands by the time you come: the green comes in on her
      { a: 'until', until: { flag: 'c08_tins', gte: 2 }, max: 3600 }, { a: 'sound', name: 'metal_stress', at: [CYL[0], 2, CYL[1]], vol: 0.8, max: 400, rate: 0.7 }, { a: 'npc.pose', id: 'wren', pose: 'stand' }, { a: 'npc.walk', id: 'wren', to: [0.75, 0.85], speed: 1.2 },
      { a: 'until', until: { flag: 'c08_tins', gte: 3 }, max: 3600 }, { a: 'npc.face', id: 'wren', at: [1.5, 0] },
      { a: 'usepoint', id: 'sack', at: [1.15, 0, 0], r: 1.6, label: 'HANG A SACK OVER THE HOLE', time: 2.2, input: 'interact' }, { a: 'until', until: { flag: 'c08_sacked' }, max: 3600 }, 1.4, { a: 'npc.walk', id: 'wren', to: [-2.7, 3.9], speed: 1.2 },
      { a: 'caption', text: 'There is a crack in the kitchen wall. Look.', t: 5 },
      { a: 'until', until: { peep: true, t: 2 }, max: 3600 }, 1,
      gaze([CYL[0], 4, CYL[1]], 24, 3.5, 0), 1.5, { a: 'prop.call', id: 'cylinder', method: 'setOpen', args: [0.22] }, { a: 'sound', name: 'metal_stress', at: [CYL[0], 2, CYL[1]], vol: 1, max: 400, rate: 0.6 }, // its lid begins to turn
      { a: 'until', until: { step: S_CYL }, max: 3600 }, 0.8,
      say('How long did the first one take to open? A day? Then we\'ve a day. …We haven\'t a day. We can\'t cross that sand in a day.'),
      { a: 'prop.call', id: 'cylinder', method: 'setOpen', args: [0.45] }, { a: 'sound', name: 'metal_stress', at: [CYL[0], 2, CYL[1]], vol: 1, max: 400, rate: 0.5 }, 3,
    ] },
    ...FIND.map(([id]) => ({ id: 'tin_' + id, on: { use: id }, once: false, cooldown: 0, retry: false, do: [
      { a: 'flag.set', flag: 'c08_tins', add: 1 }, { a: 'counter', id: 'tins', label: 'TINS', add: 1, low: 0 }, { a: 'sound', name: 'item_equip', vol: 0.8, rate: 0.8 },
      ...[1, 2, 3].flatMap((n) => [{ a: 'world', tins: n, if: { flag: 'c08_tins', eq: n } }, { a: 'toast', text: 'TINS ' + n + '.', if: { flag: 'c08_tins', eq: n } }]),
    ] })),
    { id: 'sacked', on: { use: 'sack' }, once: false, cooldown: 0, retry: false, do: [{ a: 'c08.sack', to: 'up', t: 1.1 }, { a: 'sound', name: 'hurt_thud', vol: 0.3, rate: 0.7 }, { a: 'flag.set', flag: 'c08_sacked' }] },

    // ------------------------------------------------------------------ Day 2
    { id: 'd2', on: { any: [{ done: 'd1' }, { flag: 'cp', eq: 2 }] }, do: [
      SEG(2, 2, 'Day 59.', 'Morning. Three tins.', 'dawn'), day(2, { tins: 3, water: 0, thirst: 48, env: 'dawn', stage: 1, run: true, heat: 0.3, g1: true, menders: true }), mendWork(2), hammer,
      2, say('I\'m hot. It\'s only that it\'s close in here.'), { a: 'sound.cough', kind: 'chesty', at: 'wren', vol: 0.8 }, 1.6,
      say('There\'s a pump in the scullery. It\'ll squeal. Do it under the hammering.'),
      { a: 'usepoint', id: 'pump', at: PUMP, r: 1.5, label: 'WORK THE PUMP', time: 3, repeat: true, input: 'interact' },
      { a: 'until', until: { flag: 'c08_pump', gte: 3 }, max: 3600 }, { a: 'c08.body', water: 86 }, 1,
      say('Share it out by days. Tomas would say by days.', { wait: false }), 1.5,
      // one tin between two, out of the pantry (across the gap again, under the hammering), and it is yours to say whose
      { a: 'usepoint', id: 'tin', at: FIND[1][1], r: 1.45, label: 'TAKE A TIN', time: 1.2, input: 'interact' }, { a: 'until', until: { flag: 'c08_took' }, max: 3600 },
      { a: 'usepoint', id: 'feed', at: [WREN_K[0], 0, WREN_K[2]], r: 1.4, label: 'GIVE HER THE TIN', time: 1.6, input: 'interact' }, { a: 'usepoint', id: 'share', at: [-1.5, 0, 2.1], r: 1.5, label: 'SHARE THE TIN', time: 1.6, input: 'interact' },
      { a: 'until', until: { flag: 'c08_ate' }, max: 3600 }, 3.2,
    ] },
    { id: 'took', on: { use: 'tin' }, once: false, cooldown: 0, retry: false, do: [{ a: 'flag.set', flag: 'c08_took' }, { a: 'usepoint', id: 'tin', off: true }, { a: 'sound', name: 'reload_mag_out', vol: 0.5, rate: 0.7 }, { a: 'world', tins: 2 }] },
    { id: 'fed', on: { any: [{ use: 'feed' }, { use: 'share' }] }, once: false, cooldown: 0, retry: false, do: [
      { a: 'if', if: { not: { flag: 'c08_ate' } }, then: [
        { a: 'flag.set', flag: 'c08_fed', value: false, save: true }, { a: 'flag.set', flag: 'c08_fed', save: true, if: { used: 'feed' } }, { a: 'flag.set', flag: 'c08_ate' }, { a: 'usepoint', id: 'feed', off: true }, { a: 'usepoint', id: 'share', off: true },
        { a: 'sound', name: 'reload_mag_out', vol: 0.5, rate: 0.7 }, { a: 'counter', id: 'tins', label: 'TINS', value: 2, low: 0 }, { a: 'toast', text: 'TINS 2.' }, { a: 'npc.pose', id: 'wren', pose: 'stand' }, { a: 'npc.face', id: 'wren', at: 'host' }, { a: 'c08.wren', sit: true }, { a: 'c08.body', hunger: 0.24, if: { flag: 'c08_fed' } }, { a: 'c08.body', hunger: 0, if: { not: { flag: 'c08_fed' } } }, // (hers: she sits up to it. Yours: the edges come in)
      ] },
    ] },

    // ------------------------------------------------------------------ Day 4
    { id: 'd4', on: { any: [{ done: 'd2' }, { flag: 'cp', eq: 3 }] }, do: [
      SEG(4, 3, 'Day 61.', 'Two tins. She is worse.', 'dusk'), day(4, { tins: 2, water: 2, thirst: 60, env: 'dusk', stage: 2, g1: true, g2: true, menders: true, pose: 'stand', sit: true }), d4,
    ] },

    // ------------------------------------------------------------------ Day 5
    // down in the coal there is one thing to look at: the slats of the chute. You are held at them until it has gone. (Of two, the one
    // nearer the steps is left on their feet: somebody has to hold the trap. When it is held long enough they come to the slats too.)
    { id: 'd5_slats', on: { all: [{ flag: 'c08_day', eq: 5 }, { not: { flag: 'c08_mout' } }, below] }, do: [
      { a: 'c08.slats', on: true }, { a: 'until', until: { any: [{ flag: 'c08_mout' }, { flag: 'c08_lost' }] }, max: 110 }, { a: 'c08.slats', on: false }, { a: 'peep.exit' },
    ] },
    { id: 'd5', on: { any: [{ done: 'd4' }, { flag: 'cp', eq: 4 }] }, do: [
      SEG(5, 4, 'Day 62.', 'One tin. Then none.', 'murk'), day(5, { tins: 1, water: 1, thirst: 46, env: 'murk', stage: 2, run: true, pipe: 1, g1: true, g2: true, menders: true, pose: 'stand', sit: true }),
      { a: 'flag.set', flag: 'c08_min', value: false }, { a: 'flag.set', flag: 'c08_mout', value: false },
      { a: 'alien', id: 'm3', kind: 'mender', at: [10, 14.5] }, // (already on this side of the works: from its bench by the cylinder it walked into their legs, and stood there half a minute)
      1, { a: 'alien.walk', id: 'm3', to: SILL, speed: 1.3 }, 0.6,
      say('It\'s coming here. The cellar. The coal cellar.'), { a: 'npc.pose', id: 'wren', pose: 'crouch' }, { a: 'npc.walk', id: 'wren', to: [-2.4, -1.3], speed: 2.2 }, { a: 'tripod', id: 'arm', caste: 'gleaner', at: [33, 12], yaw: -100, lod: 'auto' }, { a: 'tripod.walk', id: 'arm', path: [[24, 5], [13.5, 2.5]], speed: 3 }, // and something tall comes with it, as far as the wall
      { a: 'until', until: { any: [below, { near: ['m3', SILL], r: 1.6 }] }, max: 24 }, wrenAt(0.8, -2.3, -0.8), { a: 'npc.pose', id: 'wren', pose: 'cower' },
      { a: 'until', until: { near: ['m3', SILL], r: 1.6 }, max: 24 },
      // it comes in over the rubble, by the breach, and walks the two rooms overhead
      { a: 'alien.walk', id: 'm3', to: [3, 0.4], speed: 1.2, wait: true, max: 12 }, { a: 'flag.set', flag: 'c08_min' }, { a: 'c08.sack', to: 'torn', t: 0.8 }, // (your sack was no more to it than that)
      { a: 'usepoint', id: 'trap', at: [-2.2, -1.9, -4], r: 2.4, label: 'HOLD THE TRAPDOOR SHUT', time: 33, input: 'interact', fail: true, grace: 10, if: { coop: true } },
      { a: 'fork', do: [
        { a: 'alien.walk', id: 'm3', to: [0.2, -0.2], speed: 0.9, wait: true, max: 22 }, // (round by the back door: past the slats)
        { a: 'alien.walk', id: 'm3', to: [-1.6, -1.6], speed: 0.7, wait: true, max: 12 }, 2.5, quit(5),
        { a: 'alien.walk', id: 'm3', to: [-1.5, 1.05], speed: 0.8, wait: true, max: 12 }, // it stops; and stands aside (no further in: the kitchen's own litter blocks it)
      ] },
      // the machine outside puts its eye in: over the sill of the breach, along the gap, across the boards to the trap, and there it waits
      { a: 'fork', do: [9, quit(5), { a: 'tripod.probe', id: 'arm', to: [4.2, 3, 0.4], speed: 6 }, 3, { a: 'sound', name: 'metal_stress', at: [1.5, 1, 0], vol: 0.8, rate: 1.7 }, { a: 'tripod.probe', id: 'arm', to: [1.4, 1.3, 0.1], speed: 1.8 }, 2.4,
        { a: 'tripod.probe', id: 'arm', to: [-0.6, 1, -0.5], speed: 0.9, look: [-1.5, 0, 2.6] }, 4, quit(5), { a: 'tripod.probe', id: 'arm', to: [0.3, 0.75, -2.2], speed: 0.8, look: [0.6, 0, -4] }, 4.5, quit(5),
        { a: 'tripod.probe', id: 'arm', to: [-1.5, 0.7, -1.7], speed: 0.6, look: [-2.4, -1, -3.2] }, 12, { a: 'tripod.probe', id: 'arm', to: [-0.6, 1.1, -0.4], speed: 1.6 } ] },
      { a: 'fork', do: [{ a: 'repeat', n: 22, do: [{ a: 'stop', if: { flag: 'c08_mout' } }, quit(5), { a: 'sound', name: 'step_wood', at: 'm3', vol: 0.8, rate: 0.7 }, 0.9, { a: 'sound', name: 'step_wood', at: 'm3', vol: 0.6, rate: 0.62 }, 1.1] }] },
      6, cover('cov1'), 7.5, cover('cov2'), 2.6,
      say('sorry sorry sorry'), 3, cover('cov3'), 4,
      // after 45 s it goes. It takes the kettle with it.
      { a: 'flag.set', flag: 'c08_mout' }, { a: 'usepoint', id: 'trap', off: true }, { a: 'sound', name: 'metal_stress', at: [-1.5, 1, 2.6], vol: 0.6, rate: 1.4 }, { a: 'tripod.probe', id: 'arm', home: true }, { a: 'tripod.walk', id: 'arm', path: [[24, 5], [40, 14]], speed: 3 },
      { a: 'alien.walk', id: 'm3', to: [-1.6, -0.6], speed: 1.6, wait: true, max: 4 }, { a: 'alien.walk', id: 'm3', to: [0.2, -0.2], speed: 1.6, wait: true, max: 3 }, { a: 'fork', do: [{ a: 'alien.walk', id: 'm3', to: [3, 0.4], speed: 1.6, wait: true, max: 4 }, quit(5), { a: 'alien.walk', id: 'm3', to: [9, 9], speed: 1.6 }] }, 1.2,
      say('…I bit you. I\'m sorry. I think I bit your hand.'), 1,
      // the last tin, on the scullery floor: up out of the coal, into what light there is (down there the eye has nowhere to stand)
      { a: 'fade', to: 'black', t: 0.7 }, 1, { a: 'player.place', at: [-3.7, 0, -1.7], yaw: 112 }, { a: 'npc.pose', id: 'wren', pose: 'stand' }, wrenAt(-1.3, 0, -2.6, true), { a: 'npc.face', id: 'wren', at: 'host', snap: true },
      { a: 'prop.spawn', id: 'sack1', kind: 'carried', args: ['sack'], at: [-1.9, 0, -3.4], yaw: 30, collide: false, walk: false }, { a: 'prop.spawn', id: 'sack2', kind: 'carried', args: ['sack'], at: [-1.5, 0, -3.9], yaw: 110, collide: false, walk: false },
      0.4, { a: 'fade', to: 'clear', t: 1 }, 1.2,
      { a: 'counter', id: 'tins', label: 'TINS', value: 0, low: 0 }, { a: 'world', tins: 0 }, { a: 'toast', text: 'TINS 0.' }, 1.8,
      say('There\'s the potatoes.'), say('They\'re seed. They\'re Mrs Adeyemi\'s forty people in ten weeks.'), 1, say('…They\'re us on Thursday. Give me the knife.'),
      { a: 'c08.spuds' }, { a: 'flag.set', flag: 'c08_hid' }, { a: 'toast', text: 'SEED POTATOES: 2 sacks.' }, 2.5,
    ] },

    // ------------------------------------------------------------------ Day 6
    { id: 'd6', on: { any: [{ done: 'd5' }, { flag: 'cp', eq: 5 }] }, do: [
      SEG(6, 5, 'Day 63.', 'The one that calls.', 'dawn'), day(6, { tins: 0, water: 1, thirst: 34, env: 'dawn', stage: 3, run: true, pipe: 1, g1: true, g2: true, menders: true, wren: WREN_C, pose: 'crouch' }), mendWork(6),
      1, { a: 'sound.unansweredCall', at: [-120, 0, -60], opts: { vol: 0.5 } }, 4.2,
      { a: 'tripod', id: 'orphan', at: [-24, -39], yaw: 60 }, { a: 'tripod.pose', id: 'orphan', pose: 'stand', erratic: true }, { a: 'sound.unansweredCall', at: 'orphan' },
      { a: 'fork', do: [{ a: 'repeat', n: 5, do: [{ a: 'smoke', at: 'orphan', t: 9, size: 0.6 }, 5, quit(6)] }] }, // (vapour from both stacks)
      { a: 'fork', do: [2.4, say('That\'s ours. The one from the pool. It\'s coming here.')] }, { a: 'tripod.walk', id: 'orphan', path: [[-14, -34], [-11, -8]], speed: 4.8, wait: true, max: 40 },
      { a: 'shake', amp: 0.6 }, dust(-2, 1.5, 8), { a: 'sound', name: 'metal_stress', at: [-3, 3, 1], vol: 1, rate: 0.7 }, // a tentacle drags across what is left of the roof
      { a: 'tripod.walk', id: 'orphan', path: [[-9, 14], [-6, 29]], speed: 4.6, wait: true, max: 40 },
      { a: 'checkpoint', n: 6, toast: false },
    ] },
    { id: 'd6b', on: { any: [{ done: 'd6' }, { flag: 'cp', eq: 6 }] }, do: [
      { a: 'if', if: { not: { fired: 'd6' } }, then: [ // a retry: the day as it stood when it reached the lip
        { a: 'segment', at: KIT, yaw: 0, t: 0.6, env: { mood: 'dawn', green: 0, rain: 0 }, cp: 6, wait: true }, day(6, { tins: 0, water: 1, thirst: 34, env: 'dawn', stage: 3, pipe: 1, g1: true, g2: true, menders: true, wren: WREN_C, pose: 'crouch' }),
        { a: 'tripod', id: 'orphan', at: [-6, 29], yaw: 0 }, { a: 'tripod.pose', id: 'orphan', pose: 'stand', erratic: true },
      ] },
      d6arrive,
    ] },

    // ------------------------------------------------------------------ Day 8
    { id: 'd8', on: { any: [{ done: 'd6b' }, { flag: 'cp', eq: 7 }] }, do: [
      SEG(8, 7, 'Day 65.', 'Her fever broke in the night.', 'silent'), day(8, { tins: 0, water: 0, thirst: 22, env: 'silent', stage: 3, pipe: 1, g1: true, dead: true, pose: 'stand' }), headTurn,
      2.2, say('I\'ve stopped. Listen. …Nothing. Ines said a week. Like anyone\'s cold.', { if: 'vargas' }), say('I\'ve stopped. Listen. …Nothing. A week, about. Like anyone\'s cold.', { if: { not: 'vargas' } }),
      say(COOP_VARIANTS.c08_wren_day8, { wait: false }), { a: 'npc.walk', id: 'wren', to: [WREN_C[0], WREN_C[2]], speed: 1.3 }, 2.4, // (well again, and she goes to the crack for you)
      { a: 'usepoint', id: 'pump', at: PUMP, r: 1.5, label: 'WORK THE PUMP', time: 3.9, input: 'interact' }, // (it took three seconds a week ago)
      { a: 'until', until: { flag: 'c08_pump8' }, max: 3600 }, { a: 'c08.body', water: 34 },
      { a: 'sound', name: 'metal_stress', at: PUMP, vol: 0.8, rate: 1.5 }, { a: 'sound', name: 'item_drop', at: PUMP, vol: 0.9 }, 1.4, // the handle comes off in your hand
      say('That\'s that, then.'), 2.2,
    ] },

    // ------------------------------------------------------------------ Day 9
    { id: 'd9', on: { any: [{ done: 'd8' }, { flag: 'cp', eq: 8 }] }, do: [
      SEG(9, 8, 'Day 66.', 'No water. No sound from the pit since yesterday noon.', 'dawn'), day(9, { tins: 0, water: 0, thirst: 4, env: 'dawn', stage: 3, pipe: 1, dead: true, pose: 'stand' }),
      { a: 'tripod', id: 'bell', caste: 'gleaner', at: [11, -8.5], yaw: -110 }, { a: 'tripod.pose', id: 'bell', pose: 'folded' }, { a: 'c08.bell', id: 'bell' }, { a: 'sound.heartbeat', bpm: 50, level: 0.3 },
      2.4, say('They\'ve gone. They\'ve finished here. …We can\'t stay anyway.'),
      { a: 'npc.walk', id: 'wren', to: [0.55, -4.2], speed: 1.1 }, { a: 'until', until: { near: ['wren', [0.55, -4.2]], r: 1.2 }, max: 14 }, { a: 'npc.walk', id: 'wren', to: [0.6, -6.6], speed: 0.9 },
      { a: 'until', until: (D, R) => runners(R).some((p) => p.pos.z < -5.6 || p.pos.x > 3 || p.pos.x < -7 || p.pos.z > 5.6), max: 3600 }, // (by the back door, or out through the breach: either is out)
      { a: 'c08.eye', exp: EXP[9] * 0.8, in: 1, t: 6 }, // the eye gets used to it
      { a: 'until', until: { near: ['wren', [0.6, -6.6]], r: 1 }, max: 12 }, { a: 'npc.walk', id: 'wren', to: [-4.5, -17.5], speed: 1.5 }, say('It\'s so bright. I can smell grass.'),
      { a: 'until', until: (D, R) => runners(R).some((p) => p.pos.z < -14.5 || Math.hypot(p.pos.x, p.pos.z) > 17), max: 3600 },
      { a: 'until', until: { near: ['wren', [-4.5, -17.5]], r: 3.5 }, max: 14 }, // (she is out in the sun with you before it speaks)
      // one cracked note. Directly behind you.
      { a: 'playable', walk: true, noWeapons: true, do: [
        { a: 'sound.duck', t: 1.2, depth: 0.2 }, { a: 'sound.bellToll', at: 'bell', cracked: true, vol: 1 }, { a: 'npc.stop', id: 'wren' }, { a: 'npc.face', id: 'wren', at: 'bell' }, 1.1,
        { a: 'nudge', to: { of: 'bell', up: -4 }, t: 3, k: 1.6 }, { a: 'tripod.rise', id: 'bell' }, { a: 'tripod.pose', id: 'bell', pose: 'stand' }, { a: 'shake', amp: 0.5 }, 3.6,
        // it comes as far as the end of the house and bows over her from there (nearer, its own arms stood between you and her).
        // The nudges stay near the level (a hull is the origin of `bell`): an eye tipped right up is on the ground behind the runner, full of coat
        { a: 'hud', profile: 'bare', t: 60 }, // (no compass, no counters, no gun in the corner of this)
        { a: 'c08.eye', exp: EXP[9] * 0.55, t: 5 }, { a: 'nudge', to: { of: 'bell', up: -8 }, t: 6, k: 1.2 }, { a: 'tripod.walk', id: 'bell', to: { of: 'wren', dx: 9, dz: 1.5 }, speed: 2.2, wait: true, max: 16 }, { a: 'tripod.face', id: 'bell', at: 'wren', hold: true }, { a: 'tripod.pose', id: 'bell', pose: 'hood' },
        { a: 'nudge', to: 'wren', t: 5, k: 1.4 }, { a: 'npc.face', id: 'wren', at: 'bell' }, { a: 'npc.pose', id: 'wren', pose: 'stand' }, 2.4, { a: 'tripod.probe', id: 'bell', to: { of: 'wren', dx: 2.3, dz: 1.5, up: 1.9 }, speed: 3, look: { of: 'wren', up: 1.55 }, light: [0.12, 0.115, 0.15] }, 6.5, // the pale light. It looks in her mouth. It takes a long time.
        { a: 'say', who: 'wren_by', text: 'It\'s all right. I\'m clean. I\'ve had it. Listen — I\'ve HAD it — that\'s what they want — don\'t—' }, 1.2, { a: 'tripod.probe', id: 'bell', home: true }, 1,
        { a: 'nudge', to: 'wren', t: 5, k: 1.6 }, { a: 'c08.arm', id: 'bell', who: 'wren' }, { a: 'tripod.lift', id: 'bell', npc: 'wren', dur: 5.6, wait: true }, 1.4,
        // the stalk comes round to you. It takes a long time over you, too.
        { a: 'tripod.face', id: 'bell', at: 'host', hold: true }, { a: 'nudge', to: { of: 'bell', up: -3.5 }, t: 7, k: 1.4 }, 1.2, { a: 'tripod.probe', id: 'bell', to: { of: 'host', dx: -3.4, dz: -3, up: 2.3 }, speed: 4, look: { of: 'host', up: 1.6 }, light: [0.34, 0.32, 0.42] }, 6.3, { a: 'tripod.probe', id: 'bell', home: true }, 0.6,
      ] },
      // then the claw: a struggle that is offered and cannot succeed: you have nothing left to do it with, and each pull is less than the last until the hands stop (c08_fx.js).
      // It has seen what it wanted, and puts its lamps out: the arm, the house and the pit are seen by the sun
      { a: 'tripod.pose', id: 'bell', pose: 'hood', dark: true }, { a: 'shake', amp: 0.6 }, { a: 'c08.take', id: 'bell', dur: 15.5, hold: 5, h: 13 }, { a: 'c08.eye', exp: EXP[9] * 0.85, t: 6 },
      6,
      { a: 'cutscene', id: 'taken', max: 36, keepFade: true, do: [
        // the lift, from low in the lane: one small person in one arm, clear of the machine, against the sky over the house
        { a: 'cam.cut', pos: [-0.8, 0.8, -26.5], look: { of: 'host', up: 0.7 }, fov: 40 }, { a: 'cam.track', at: 'host', up: 0.5, lag: 2.5 }, { a: 'cam.shake', hand: 0.4 }, { a: 'caption', text: 'Nine days. Three tins.', t: 3.8 }, 4.2,
        // and from over their shoulder, going up with them: the house falls away below, four rooms and no roof; the pit beyond it, and the dead one lying at its lip
        { a: 'cam.cut', pos: { of: 'host', dx: 3, up: 3, dz: -5 }, look: { of: 'host', dz: 1.5, up: 0.2 }, fov: 58 }, { a: 'cam.follow', of: 'host', off: [3, 3, -5], local: false, lag: 9 }, { a: 'cam.track', at: { of: 'host', dx: 0.6, dz: 1.5 }, up: 0.2, lag: 9 }, { a: 'cam.shake', hand: 0.5 }, 6.4,
        // the basket closes
        { a: 'sound', name: 'hatch_open', vol: 0.7, rate: 0.6 }, { a: 'fade', to: 'black', t: 0.5 }, 1.6,
        { a: 'card', sub: 'The seed potatoes went up with you. Nobody planted them.', t: 5, wait: true },
      ] },
      { a: 'fade', to: 'black', t: 0 }, { a: 'flag.set', flag: 'c08_lane' }, { a: 'c08.taken', id: 'bell' },
    ] },
  ],
};

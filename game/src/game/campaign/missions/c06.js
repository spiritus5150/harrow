// c06 — THE LAST BOATS (Act II, Day 55). Bible: BIBLE.md lines 730–804. Opens only once the hub scene `boat_list` has set
// flags.boats (needs: 'boats').
// Level `harbour` (Saltmarsh Quay; anchors in LEVELS_API.md). Sky dawn and rain, scripted to ember over the quay at the end.
// Who walks (every machine is under script; nothing free hunts on this map): a Sower on Fish Street (introduced); the
// Bellman behind the column from the third minute; the Thresher (a Colossus, the only machine drawn in full) and the
// Lamplighter wading in the harbour mouth. Crowds: 150 on the road in; then, as you come out of the market, the people of the
// quay (the crush at the gate, the ones by the ship, the line on the pier and those still streaming out along it to the boats);
// and the Burrow's twenty, with Tomas on his stick. WHO the twenty are is the boat list: children, the old and sick, or the
// strong (one crowd id, three seeds: the seed is what dresses a crowd). HMS LINNET at `ship_berth`; five boats along the
// pier's west face and the Burrow's ferry at the landing stage.
//
// The night:
//   coast road (196 m east) -> the corner -> Fish Street north -> the Sower's bank at z -101 -> right through the fish market
//   (route `detour_market`) -> back onto Fish Street at z -24 -> the parade -> the quay gate (0, 37.5)        [escort, min 14]
//   bow line at `bollard_e` (0, 57.5): the fog comes apart; then the length of the ship through the crush, with the two of them
//   standing in the harbour mouth, to the stern line at `bollard_w` (-80, 57.5): hold 6 s each                 [cast her off]
//   CUT 1 "The Friends of HMS Linnet" (80 s) -> Tomas, the cough -> the pier steps (35.6, 51) -> 70 s under the planks
//   -> the culvert on the tideline (126, 58) is the way home.
// Checkpoints: 1 the market sheds, 2 the quay gate (the count is kept), 3 the pier stairs.
// Flags: boats (read: who is in the column; the board), tookStencil (read: Tomas at the gangway), boarded 14–20 (SET with
// save: how many of the twenty reached the gangway; the board, P21 and an ending card read it. It stands at 20 from the
// first frame, so a night that is somehow ended early still has a number; the gate writes the true one).
// Pages: P20 at the quay gate, P21 against a pile under the pier (with a boat hook), P22 by the Linnet's berth, P23 on a
// pram and P24 on a cart on the coast road.
// Originality note (bible line 801): the ship is Wells's; the museum, the committee and the tea ladies are ours.
import { MISSION_META } from '../hub.js';
import { stickFall } from './c06_fx.js';

// ---- places
const GATE = [0, 42], TOM = [21.4, 57.2], BESIDE = [24.4, 58.5], STEPS = [35.6, 51], MARKET = [22, -100];
const BANK = [0, -101]; // the Sower's bank across Fish Street, just past where the market way leaves it
const TH = [-28, 180], TH_LIES = [-28, 173], LA = [30, 200], LA_BACK = [38, 214]; // where the Thresher and the Lamplighter stand in the harbour mouth; where the one comes down across the ship and the other staggers to
const SLIP = [-64, 80], QUAY_W = [-50, 58]; // where the Lamplighter wades in (the Linnet's empty berth), and where it comes up out of the water onto the far end of the quay
const HIT = [-22.3, 143.5, -9], AGROUND = [-24, 153, -10]; // the Linnet (x, z, heading) with her stem in the thing's legs, and with it on her deck and her stem in the west arm of the breakwater
const WET = -1.3; // the harbour's water
const BOATS = [['b1', 134], ['b2', 120], ['b3', 106], ['b4', 92], ['b5', 78]]; // along the pier's west face, the outermost first
const LINE = [[24.6, 70], [19.4, 80], [16, 92], [14.6, 104], [9, 126], [9, 150], [10, 196], [14, 262], [22, 350]]; // the way the boats go out, one behind another: from the landing stage, up the harbour behind the Linnet, and out through the mouth past the wreck
const LOST = [16, 157]; // where the leading launch is when the ray finds her
const RAD = Math.PI / 180;

// ---- small things the host works out (host only: function conditions and `call`s)
const hum = (R) => (R.coop ? [R.player, ...R.coop.list] : [R.player]);
const col = (D) => D.crowds.column;
const aliveCol = (D) => (col(D) ? col(D).count().alive : 20);
// the last of the column still walking, and how far they are from the nearest runner
const tailGap = (D, R) => { const C = col(D); if (!C) return 0; const a = C.rear(1); if (!a || !a.length) return 0; const i = a[0], x = C.curX[i], z = C.curZ[i]; let d = 1e9; for (const h of hum(R)) if (!h.dead) d = Math.min(d, Math.hypot(h.pos.x - x, h.pos.z - z)); return d; };
// the column strings out: 25 m behind the nearest runner for five seconds and the tail is lost, one at a time (bible 746)
const straggle = (D, R) => { const S = D.c06 || (D.c06 = {}); if (!D.flags.c06_bank || D.flags.c06_quay || !col(D) || tailGap(D, R) < 25) { S.lag = 0; return false; } S.lag = (S.lag || 0) + 0.25; if (S.lag < 5) return false; S.lag = 0; return true; };
const underPier = (h) => h.pos.y < -1 && Math.abs(h.pos.x - 40) < 3.7 && h.pos.z > 61 && h.pos.z < 141;
const anyUnder = (D, R) => hum(R).some((h) => !h.dead && underPier(h));
// seventy seconds under the planks, four times a second: a bar of the ray burns whoever stands in it; anyone who leaves
// the pier's shadow is in the open in front of two machines; and while the stalk is down, whoever moves is seen
const pierTick = (D, R) => {
  if (!D.flags.c06_under || D.flags.c06_survived || D.cs || R.over) return false; const S = D.c06 || (D.c06 = {}), T = D.tripod('lamplighter'), M = S.m || (S.m = new Map());
  for (const h of hum(R)) { if (h.dead || h.downed) continue; let q = M.get(h); if (!q) M.set(h, q = { x: h.pos.x, z: h.pos.z, out: 0, mv: 0 }); const moved = Math.hypot(h.pos.x - q.x, h.pos.z - q.z); q.x = h.pos.x; q.z = h.pos.z;
    if (T && T.attack === 'fire') { const d = Math.hypot(h.pos.x - T.beamPt.x, h.pos.z - T.beamPt.z); if (d < 1.7) R.damageHuman(h, 11, { type: 'beam', from: T }); else if (d < 5 && h === R.player) R.heatNear = Math.max(R.heatNear || 0, 1 - d / 5); }
    if (!underPier(h)) { q.out += 0.25; if (q.out > 1 && h === R.player) R.hud.warn('GET BACK UNDER THE PIER', 1); if (q.out > 3 && T) R.damageHuman(h, 22, { type: 'beam', from: T }); } else q.out = 0;
    if (D.flags.c06_stalk) { q.mv = moved > 0.14 ? q.mv + 0.25 : Math.max(0, q.mv - 0.125); if (q.mv >= 0.75 && !D.flags.c06_seen) D.setFlag('c06_seen', true, false); } else q.mv = 0; }
  return false; };
const note = (x, z, label, y) => ({ a: 'call', fn: (D, R) => { R.dropLoot(x, z, 'backpack', [{ id: 'note', n: 1 }], label, y ? { y } : {}); } });
// a boat lying where she is moored (a mover that has already arrived), and the same boat putting to sea
const moor = (id, x, z, east) => ({ a: 'prop', id, model: 'boat', n: 1, path: east ? [[x - 1, z], [x, z]] : [[x, z - 1], [x, z]], speed: 1, stopAt: 1, keep: true, y: WET, sound: null, light: false }); // (light: false: a mover's lamp is a road vehicle's, and on wet water it is a white disc under every boat)
// a boat already `s` metres along the line out, going on from there
const under = (id, s, speed) => { let k = 0, d = s; const L = (i) => Math.hypot(LINE[i + 1][0] - LINE[i][0], LINE[i + 1][1] - LINE[i][1]); while (k < LINE.length - 2 && d > L(k)) d -= L(k++); const u = d / L(k), a = LINE[k], b = LINE[k + 1]; return { a: 'prop', id, model: 'boat', n: 1, path: [[a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], ...LINE.slice(k + 1)], speed: speed || 3.4, y: WET, sound: null, light: false }; };
// the Linnet for one shot: she is set down where the shot wants her, in the state she is in by then (made again on the spot, so nothing of the last shot's course is left), and then runs. The cuts hide the miles between: she goes at the pace a ship goes, and the harbour is only two hundred metres
const ship = (x, z, yaw, dmg, sp, rammed) => [{ a: 'prop.spawn', id: 'linnet', kind: 'ironclad', at: [x, z], yaw, y: WET, walk: false }, { a: 'prop.call', id: 'linnet', method: 'setSpeed', args: [sp] }, { a: 'prop.call', id: 'linnet', method: 'setDamage', args: [dmg] }, ...(rammed ? [{ a: 'prop.call', id: 'linnet', method: 'ram' }] : [])];
const run = (x, z, yaw, len, speed) => ({ a: 'prop.move', id: 'linnet', path: [[x + Math.sin(yaw * RAD) * len, z + Math.cos(yaw * RAD) * len]], speed, turn: 1 });
const hurt = (k) => ({ a: 'prop.call', id: 'linnet', method: 'setDamage', args: [k] });
// the air: thick as wool until the first line is off; then it comes apart (thin enough to see a machine at 140 m), and it stays apart
const CLEAR = { fog: '#7d878c', top: '#333e46', hor: '#a3a9a4', hemi: '#a8aba6', dens: 0.3 };

// the Thresher: scenery the size of a church. No boss bar and no announcement; its name is for the record, not for the screen
const thresher = (at, yaw, more) => [{ a: 'tripod', id: 'thresher', boss: 'colossus', bar: false, name: 'The Thresher', at, yaw, lod: 0, wade: 4.4, water: WET, ...more }];

// ---- the harbour after the Linnet (the end of CUT 1, however it was left; and what a retry from the pier stairs wakes to)
const AFTER = [
  ...['b1', 'b2', 'b3', 'b4', 'b5', 'ferry', 'lascelles', 'stream', 'queue', 'crush'].map((id) => ({ a: 'despawn', id })),
  { a: 'fire', at: LOST, t: 240, n: 1 }, { a: 'smoke', at: LOST, t: 240, size: 0.8 },
  ...ship(AGROUND[0], AGROUND[1], AGROUND[2], 0.55, 0, true), { a: 'smoke', at: [-27, 166], t: 400, size: 2.2 },
  ...thresher(TH_LIES, 160), { a: 'tripod.eye', id: 'thresher', at: [-40, 60] },
  { a: 'tripod.place', id: 'lamplighter', at: SLIP, yaw: 120 }, { a: 'tripod.wade', id: 'lamplighter', depth: 4.4, t: 0, water: WET }, { a: 'tripod.lod', id: 'lamplighter', lod: 0 },
  { a: 'tripod.place', id: 'bellman', at: [0, -56], yaw: 0 }, // (up Fish Street, out of the picture: there is one machine in Tomas's minute, not two)
  { a: 'crowd.stand', id: 'quay', face: [-60, 90] }, { a: 'crowd.stand', id: 'east', face: [-60, 90] },
];
// the two machines, standing in the harbour mouth (they are made here and walked in from the fog; a retry makes them where they end). Neither is announced: Wren has the only word there is for it
const MACHINES = (at1, at2) => [...thresher(at1, 180), { a: 'tripod', id: 'lamplighter', nemesis: 'lamplighter', name: false, at: at2, yaw: 180, lod: 2, wade: 4.4, water: WET }];
// who has the twenty places. One crowd, dressed by its seed (figures.js throws a person's age and coat from it): nine of twenty are children; ten are old, bent and grey; nobody is either
const TWENTY = (at, yaw) => [['children', 14106], ['sick', 25552], ['strong', 435]].map(([list, seed]) => ({ a: 'if', if: { flag: 'boats', eq: list }, then: [{ a: 'crowd', id: 'column', n: 20, at, form: 'rows', cols: 2, gap: 1.2, yaw, seed }] }));
// they fall in behind the runner, and are counted
const FALL_IN = [{ a: 'crowd.follow', id: 'column', who: 'host', speed: 4.6 }, { a: 'counter', id: 'col', label: 'With you', value: 20, max: 20 }];
// a stranger on the ground, for a second, in the shape the ray leaves: what is left of Tomas (a crowd already burnt: the one figure in the game that has that shape). Two of them, and the first is eighty metres inland behind the houses: a crowd's first figure leaves an ash pool five metres across, and this mark is one man's
const SHAPE = [{ a: 'crowd', id: 'shape', n: 2, at: [TOM[0], TOM[1] - 40], r: 0.1, any: true, form: 'rows', cols: 2, gap: 80, yaw: -90, seed: 2 }, { a: 'crowd.burn', id: 'shape', dur: 0.01 }];
const STICK = [{ a: 'prop.spawn', id: 'stick', kind: 'carried', args: ['stick'], at: [TOM[0] + 1.05, TOM[1] + 0.2], y: 0.05, yaw: 0, collide: false, walk: false }, { a: 'prop.call', id: 'stick', method: 'group.rotateZ', args: [-1.52] }]; // his stick, lying where it fell (a thing to look at, not a thing to pick up: nothing is asked of you over him)
// Odile's sacking armbands, on the water under the pier: one for each of the twenty who did not reach the gate (six at most: fewer than fourteen is a night that failed). They come down past the runner from the land, slowly
const BANDS = [[39.3, 72, 0], [41.2, 77, 40], [40.1, 83, 110], [38.9, 89, 75], [41.4, 95, 160], [40.4, 101, 20]].map(([x, z, yaw], k) => ({ a: 'if', if: { flag: 'boarded', lt: 20 - k }, then: [{ a: 'prop.spawn', id: 'band' + k, kind: 'carried', args: ['sack'], at: [x, z], y: WET - 0.02, yaw, scale: 0.34, collide: false, walk: false }, { a: 'prop.call', id: 'band' + k, method: 'group.rotateX', args: [1.5] }, { a: 'prop.move', id: 'band' + k, path: [[x + 0.3, z + 16], [x - 0.2, z + 30]], speed: 0.32, turn: 0.1 }] }));
// the Bellman's eye, let down between two piles from the quay: it looks along the water, one way and then the other, and goes home
const STALK = [
  { a: 'tripod.eye', id: 'lamplighter', at: [12, 0, 58] }, /* (and the other one's lamp goes back to the quay: it was shining straight in under the planks) */ { a: 'tripod.face', id: 'bellman', at: [40, 84], hold: true }, { a: 'tripod.eye', id: 'bellman', at: [78, 0, 40] }, { a: 'warn', text: 'THE BELLMAN. HOLD YOUR BREATH. BE STILL.', t: 3.4 }, { a: 'sound.bellToll', at: 'bellman', cracked: true }, { a: 'tripod.kneel', id: 'bellman' }, { a: 'nudge', to: [41.6, 0.2, 71], t: 2.4, k: 1.3 }, { a: 'tripod.probe', id: 'bellman', to: [42.9, 0.1, 71], speed: 7, look: [44.2, -3, 73.4], light: true }, 2.6, // (it looks down at the water by the pile first: a lamp turned straight on the lens is a white screen)
  { a: 'flag.set', flag: 'c06_stalk' }, { a: 'tripod.probe', id: 'bellman', to: [40.6, -0.1, 73.5], speed: 1.1, look: [38.8, -3.2, 76.5] }, 3, { a: 'tripod.probe', id: 'bellman', to: [39.6, -0.1, 76], speed: 0.9, look: [41.4, -3.2, 79] }, 3, // (always down at the water, never along the pier: whoever hides further out would have the whole cone in the face)
  { a: 'flag.set', flag: 'c06_stalk', value: false }, { a: 'tripod.probe', id: 'bellman', home: true }, { a: 'tripod.rise', id: 'bellman' }, { a: 'tripod.eye', id: 'lamplighter', off: true },
];
const WING = [-17.9, 6.5, 109.8]; // where somebody stands on the Linnet's bridge wing, with the ship as shot 1.2 has her

export default {
  id: 'c06', chapter: 2, name: 'The Last Boats', level: 'harbour', levelWanted: 'saltmarsh (the bible\'s name for the same quay)', time: 0, def: { env: 'dawn', tripods: 0, drones: 0, rivals: [] }, gleaners: 0, aliens: { vigil: 0, listener: 0, mender: 0, sower: 0 }, weather: 'rain', ...MISSION_META.c06,
  noTips: ['ammo', 'body', 'med', 'noise', 'pain', 'thirst', 'weight', 'rounds', 'wheel', 'map', 'mask', 'censer', 'listener', 'weed'], noTomas: true, // (of the stock lessons only the Sower's, as the bible asks; and Wren says it: Tomas is at your shoulder, not on the wire, and after the quay there is nobody to speak for him)
  cast: { tomas: { name: 'TOMAS', tint: 'green' } },
  brief: 'The list is read. Twenty, and Tomas to see them aboard, because he asked and because his knee can do one more mile.\n\nSaltmarsh quay by first light. The road will be everyone who ever heard a rumour.\n\nGet them to the gangway. Count them on. Then come home, because we are still here.',
  steps: [
    // (not the `escort` step type: that counts only those within its radius of the place at that instant, and a column of
    // twenty is twelve metres long. Here the count is everyone still walking behind you when you come through the gate.)
    { type: 'script', flag: 'c06_quay', at: GATE, label: 'The quay gate', text: 'Get the Burrow\'s twenty to the quay' },
    { type: 'script', flag: 'c06_bow', at: 'bollard_e', label: 'Bow line', text: 'Cast off the bow line' },
    { type: 'script', flag: 'c06_stern', at: 'bollard_w', label: 'Stern line', text: 'Cast off the stern line' },
    { type: 'script', flag: 'c06_dead', text: '' }, // (the ship, and the minute after her: there is nothing to do but stand by him, and the screen does not say so)
    { type: 'script', flag: 'c06_under', at: [35.6, 56], label: 'The pier steps', text: 'GET UNDER THE PIER' },
    { type: 'script', flag: 'c06_survived', text: 'Stay under the pier' },
  ], // then: the culvert hatch (`tideline_culvert` is an extract: extracting ends the mission)
  radio: {
    start: [['odile', 'Twenty. I\'ve tied sacking on their arms so you can count. Bring me back the number that got on.']],
    step: [],
  },
  reward: { medkit: 2, a308: 12, pk_ruck: 1, k_handset: 1 }, money: 420,
  outro: [
    ['odile', 'How many got on.'],
    ['you', '{boarded:W}.'],
    ['odile', '{boarded:W}. And Tomas.'],
    ['you', 'He coughed.'],
    ['odile', '…In all that crowd.'],
    ['wren', 'The count didn\'t move for Tomas. It never moves for the fire. Twelve at a time, for something we can\'t see.'],
  ],
  script: [
    // ================================================================== the harbour, every time
    { id: 'set', on: 'start', do: [
      { a: 'budget', crowd: 330, machines: 3, props: 16 },
      { a: 'if', if: { flag: 'cp', lt: 2 }, then: [{ a: 'flag.set', flag: 'boarded', value: 20, save: true }] },
      { a: 'c06.burn' }, { a: 'prop.spawn', id: 'linnet', kind: 'ironclad', at: 'ship_berth', moored: true },
      { a: 'prop.spawn', id: 'stage', kind: 'pier', at: [22.4, 60], yaw: 0, y: WET, args: [16, { deckY: 1.3 }] }, // the ferry's landing stage: twenty people walk out along it and are not on the quay any more
      { a: 'sound.crowdMurmur', level: 0.5, at: [-20, 48] },
      note(3.4, 35.4, 'Trodden into the gate'), note(-47, 55.6, 'Pinned up by the berth'), note(-150, -146.6, 'Tied to a pram'), note(-72, -153.4, 'On the seat of a cart'),
      { a: 'prop', id: 'pram', model: 'pram', n: 1, path: [[-151.5, -146.4], [-150.8, -146.2]], speed: 1, stopAt: 0.5, keep: true, sound: null }, { a: 'prop', id: 'cart', model: 'handcart', n: 1, path: [[-74, -153.8], [-73, -153.6]], speed: 1, stopAt: 0.5, keep: true, sound: null },
    ] },
    // the boats are there until the Linnet has gone
    // every machine here is under script and every ray is the script's: the district's own attention meter is kept out of it
    { id: 'hush', on: (D, R) => { if (R.x && R.x.attention > 0) R.x.attention = 0; return false; }, once: false, cooldown: 0, do: [] },
    { id: 'boats', on: 'start', if: { flag: 'cp', lt: 3 }, retry: false, do: [...BOATS.map(([id, z]) => moor(id, 34, z)), moor('ferry', 26.4, 68.5)] },
    // the people of the quay. They are made as the runner comes out of the market (the road's own people are behind them by then, and some of those are let go): the crush at the gate, the ones by the ship, the ones about the landing stage (the way along the wall is left open), the line on the pier, and those still going out along it to the boats
    { id: 'people', on: { any: [{ enter: [28, -72, 13] }, { all: ['c06_bell', { enter: [10, -24, 14] }] }, { flag: 'cp', gte: 2 }] }, do: [
      { a: 'despawn', id: 'verge' },
      { a: 'crowd', id: 'quay', n: 92, at: [-38, 49], r: 27, form: 'blob', seed: 3 }, { a: 'crowd', id: 'east', n: 38, at: [12, 48], r: 9.5, form: 'blob', seed: 5 },
      { a: 'crowd', id: 'crush', n: 32, form: 'line', at: [-17, 34.6], path: [[-17, 34.8], [-11, 35.2], [-4.6, 35.6], [4.6, 35.6], [10.5, 34.4], [15, 33.4]], w: 3, yaw: 0, seed: 21 },
      { a: 'if', if: { flag: 'cp', lt: 3 }, then: [
        { a: 'crowd', id: 'queue', n: 26, form: 'line', at: [40, 72], path: [[40, 72], [40, 126]], w: 2.4, yaw: 0, floor: true, y: 0.9, any: true, seed: 23 },
        { a: 'crowd', id: 'stream', n: 30, form: 'blob', at: [6, 46], r: 6, floor: true, y: 0.9, seed: 25 }, { a: 'crowd.walk', id: 'stream', path: [[16, 47.5], [31, 48.5], [39.6, 56], [40, 64], [40, 128]], w: 1.6, speed: 1.3, then: 'vanish', stagger: 110 },
      ] },
    ] },

    // ================================================================== the road (a first try)
    { id: 'road', on: 'start', if: { flag: 'cp', lt: 1 }, retry: false, do: [
      { a: 'world', sun: 0.3, t: 0 }, // (the low sun on a wet road is a white patch a fifth of the screen wide)
      { a: 'quiet' }, // (the long wave is still reading out the first week's notices: not on this road. The Sower's own lesson is let through below)
      ...TWENTY([-204, -149.4], 90), ...FALL_IN,
      { a: 'npc', id: 'tomas', at: [-193.5, -147.6], yaw: 90, carry: 'stick' }, { a: 'npc.follow', id: 'tomas', who: 'host', dist: 2.4, side: 1.2 },
      // the exodus: on both verges and in among the cars, all the way, at the pace of people who have been walking since yesterday
      { a: 'crowd', id: 'exodus', n: 64, at: [-186, -155.4], form: 'line', path: [[-194, -155.4], [-76, -155.4]], w: 3, yaw: 90, seed: 7 }, { a: 'crowd.walk', id: 'exodus', path: [[-12, -155.4], [-6.4, -146], [-6.4, -108]], w: 2.6, speed: 0.9, then: 'stand' },
      { a: 'crowd', id: 'verge', n: 50, at: [-190, -144.6], form: 'line', path: [[-188, -144.6], [-64, -144.6]], w: 2.4, yaw: 90, seed: 31 }, { a: 'crowd.walk', id: 'verge', path: [[-14, -144.6], [-2, -138], [0, -109]], w: 3, speed: 0.8, then: 'stand' },
      { a: 'crowd', id: 'street', n: 32, at: [6.2, -140], form: 'line', path: [[6.2, -140], [6.2, -108]], w: 2.6, yaw: 0, seed: 9 }, { a: 'crowd.walk', id: 'street', path: [[5.6, -106]], w: 3, speed: 0.7, then: 'stand' },
      3.5, { a: 'say', who: 'tomas', text: 'Stay in the middle of the road. The edges are where it takes them from.', wait: true }, { a: 'cough', who: 'tomas', kind: 'chesty', quiet: true, r: 12 }, 1.6,
      { a: 'say', who: 'tomas', text: '—Don\'t look at me. Look at the road.' },
    ] },
    // the crowd, once each as passed
    { id: 'amb1', on: { enter: [-150, -150, 12] }, if: { flag: 'cp', lt: 1 }, do: [{ a: 'caption', text: '“Forty pounds for the cart! Fifty!”', t: 4 }] },
    { id: 'amb2', on: { enter: [-92, -150, 12] }, if: { flag: 'cp', lt: 1 }, do: [{ a: 'caption', text: '“Has anyone seen a girl in a green coat? Alma? She\'s two.”', t: 5 }] },
    { id: 'amb3', on: { enter: [-40, -150, 12] }, if: { flag: 'cp', lt: 1 }, do: [{ a: 'caption', text: '“They said Tuesday. Then they said there wasn\'t a ship.”', t: 5 }] },
    { id: 'amb4', on: { enter: [28, -72, 13] }, if: { flag: 'cp', lt: 2 }, do: [{ a: 'caption', text: '“Leave the piano, Arthur. Arthur. Leave it.”', t: 5 }] },
    // the Sower: it crosses ahead and throws a bank across Fish Street
    { id: 'sower', on: { enter: [0, -142, 13] }, if: { flag: 'cp', lt: 1 }, do: [
      { a: 'quiet', off: true, drop: true }, { a: 'alien', id: 'sower', kind: 'sower', at: [-17, -103] }, { a: 'nudge', to: [0, 2, -101], t: 2.4 }, { a: 'alien.walk', id: 'sower', to: [-4.5, -101.5], speed: 2.6, wait: true, max: 9 },
      { a: 'call', fn: (D, R) => { R.al.berm(BANK[0], BANK[1], 0); } }, { a: 'sound.sting', kind: 'dread', vol: 0.5 }, 2.2,
      { a: 'flag.set', flag: 'c06_bank' }, { a: 'quiet' }, { a: 'radio', lines: [['wren', 'Road\'s gone. That long thing does it on purpose. Left — the fish market — through the sheds.']] }, // (the stock lesson about it, which the bible wants, was let through as it crossed; `quiet` goes before Wren's line, or it would hold that back too while it waits its turn)
      { a: 'alien.walk', id: 'sower', to: [-44, -70], speed: 1.8 }, { a: 'crowd.walk', id: 'street', path: [[4.4, -105]], w: 6, speed: 1.4, then: 'stand' },
    ] },
    { id: 'market', on: { all: ['c06_bank', { enter: [MARKET[0], MARKET[1], 9] }] }, if: { flag: 'cp', lt: 1 }, do: [{ a: 'checkpoint', n: 1 }] },
    // a retry from the market sheds: the bank is thrown, the twenty are with you again, the bell is not far off
    { id: 'road1', on: 'start', if: [{ flag: 'cp', gte: 1 }, { flag: 'cp', lt: 2 }], retry: false, do: [
      { a: 'flag.set', flag: 'c06_again' },
      { a: 'segment', at: [MARKET[0] - 3, MARKET[1] + 1], yaw: 60 }, { a: 'call', fn: (D, R) => { R.al.berm(BANK[0], BANK[1], 0); } }, 0.7, // (the wait: the column's trail must begin where the runner now stands, not where the level first put him)
      ...TWENTY([MARKET[0] - 9, MARKET[1] - 2], 60), ...FALL_IN, { a: 'flag.set', flag: 'c06_bank' },
      { a: 'npc', id: 'tomas', at: [MARKET[0] - 1.5, MARKET[1] + 2.4], yaw: 60, carry: 'stick' }, { a: 'npc.follow', id: 'tomas', who: 'host', dist: 2.4, side: 1.2 },
      { a: 'crowd', id: 'street', n: 32, at: [4.4, -107], r: 5, form: 'blob', seed: 9 }, { a: 'crowd', id: 'exodus', n: 64, at: [-6.4, -146], form: 'line', path: [[-6.4, -146], [-6.4, -108]], w: 2.6, yaw: 0, seed: 7 }, { a: 'flag.set', flag: 'c06_ready' },
    ] },
    // the tail
    { id: 'strag', on: straggle, once: false, cooldown: 2, do: [
      { a: 'if', if: 'c06_bell', then: [{ a: 'crowd.lose', id: 'column', n: 1, how: 'vanish' }, { a: 'sound.bellToll', at: 'bellman', cracked: true, vol: 0.8 }], else: [{ a: 'crowd.lose', id: 'column', n: 1, how: 'fall' }] },
      { a: 'warn', text: 'ONE OF THE TWENTY IS GONE FROM THE TAIL. WALK.', t: 4 },
    ] },
    { id: 'few', on: (D) => !D.flags.c06_quay && !!col(D) && aliveCol(D) < 14, if: { flag: 'cp', lt: 2 }, do: [{ a: 'fail', text: 'Fewer than fourteen of the twenty reached the quay.' }] },
    // the bell, behind
    { id: 'bell', on: { any: [{ time: 180 }, { all: ['c06_ready', { time: 30 }] }, { enter: [26, -38, 10] }] }, if: { flag: 'cp', lt: 2 }, do: [
      { a: 'tripod', id: 'bellman', nemesis: 'bellman', name: false, at: [-34, -150], yaw: 90, lod: 'auto' }, { a: 'flag.set', flag: 'c06_bell' }, { a: 'sound.bellToll', at: 'bellman', cracked: true }, { a: 'sound.crowdPanic', level: 0.5 },
      { a: 'crowd.run', id: 'street', path: [[7, -104], [24, -98], [30, -70], [26, -38], [8, -22], [7, 26], [14, 46]], w: 3, then: 'cower' },
      { a: 'fork', do: [
        { a: 'tripod.walk', id: 'bellman', path: [[-8, -150], [-1, -138]], speed: 3.4, wait: true, max: 40 }, { a: 'tripod.lift', id: 'bellman', crowd: 'exodus', n: 4, every: 2.2 },
        { a: 'crowd.run', id: 'exodus', path: [[-6.4, -108], [-8, -40], [-14, 30]], w: 4, then: 'cower' },
        { a: 'tripod.walk', id: 'bellman', path: [[0, -112], [14, -100], [26, -60], [10, -22], [0, 4]], speed: 2.3, wait: true, max: 160 },
      ] },
      1.5, { a: 'say', who: 'tomas', text: 'Don\'t run. If we run, they run, and it takes the slow. Walk. Walk like you own it.' },
    ] },
    { id: 'count', on: (D) => !!col(D) && !D.flags.c06_quay && D.flags['n:col'] !== undefined && aliveCol(D) < D.flags['n:col'], once: false, cooldown: 0.4, do: [{ a: 'counter', id: 'col', add: -1, max: 20 }] },
    // through the gate: the count is everyone still walking behind you
    { id: 'arrive', on: (D, R) => !!col(D) && hum(R).some((h) => !h.dead && Math.hypot(h.pos.x - GATE[0], h.pos.z - (GATE[1] - 1)) < 6.5), if: { flag: 'cp', lt: 2 }, do: [
      { a: 'call', fn: (D) => { D.setFlag('boarded', Math.max(0, Math.min(20, aliveCol(D))), true); } }, { a: 'flag.set', flag: 'c06_quay' }, { a: 'counter', id: 'col', off: true },
    ] },

    // ================================================================== the quay gate
    // (a retry from the quay or from the pier: the count that was kept is standing at the gate, and so are you)
    { id: 'gate2', on: 'start', if: { flag: 'cp', gte: 2 }, retry: false, do: [
      { a: 'segment', at: [GATE[0], GATE[1] - 1], yaw: 0 }, { a: 'tripod', id: 'bellman', nemesis: 'bellman', name: false, at: [0, -6], yaw: 0, lod: 'auto' }, { a: 'flag.set', flag: 'c06_bell' },
      { a: 'if', if: { flag: 'cp', lt: 3 }, then: [{ a: 'npc', id: 'tomas', at: [GATE[0] + 2, GATE[1] + 1], yaw: 0, carry: 'stick' }] }, 0.4, { a: 'flag.set', flag: 'c06_quay' },
    ] },
    { id: 'gate', on: { step: 0 }, do: [
      { a: 'quiet' }, // (from here to the end of the pier nothing speaks that this night did not write)
      { a: 'if', if: (D) => !!col(D), then: [{ a: 'crowd.walk', id: 'column', path: [[6, 50], [19, 55.6], [22.4, 60], [22.4, 70.6]], w: 1.2, speed: 1.7, then: 'vanish' }] },
      { a: 'if', if: { flag: 'cp', lt: 3 }, then: [
        { a: 'toast', text: '{boarded} OF 20 AT THE QUAY.' }, { a: 'checkpoint', n: 2, toast: false }, { a: 'sound.crowdPanic', level: 0.2 },
        { a: 'npc.follow', id: 'tomas', off: true }, { a: 'npc.walk', id: 'tomas', to: TOM, speed: 1.9, wait: true, max: 28 }, { a: 'npc.face', id: 'tomas', at: [20, 50] },
        { a: 'until', until: { any: [{ enter: [TOM[0], TOM[1], 9] }, { enter: [0, 57.5, 7] }] } /* (or straight to the bollard, where the marker is) */, max: 40 }, { a: 'npc.face', id: 'tomas', at: 'host' },
        // a quiet half-minute: nothing is burning yet
        { a: 'nudge', to: [TOM[0], 1.5, TOM[1]], t: 2.6, k: 1.1 },
        { a: 'say', who: 'tomas', text: '{boarded:W}. You walked them like I\'d have walked them. Better. I\'d have shouted.', wait: true }, 0.8,
        { a: 'if', if: { flag: 'tookStencil' }, then: [{ a: 'say', who: 'tomas', text: 'You took a tin off me the day we met. Best tin I ever lost.', wait: true }], else: [{ a: 'say', who: 'tomas', text: 'You put the lid back on my crate, the day we met. I\'ve not forgotten it.', wait: true }] }, 0.8,
        { a: 'say', who: 'tomas', text: 'My Nell would\'ve liked you. Rule four, and it\'s the last: get home. Somebody has to be the one who gets home.', wait: true }, 1.4,
        { a: 'prop.call', id: 'linnet', method: 'setSpeed', args: [0.15] }, { a: 'sound.shipSiren', at: 'linnet' },
        { a: 'radio', lines: [['linnet', 'Linnet to the gentleman with the list: we cannot let go our own lines, we are eleven and four of us are in the boiler room. Would somebody be so kind.']] },
        { a: 'npc.face', id: 'tomas', at: [20, 50] },
      ] },
      { a: 'if', if: { flag: 'cp', lt: 3 }, then: [{ a: 'usepoint', id: 'bow', at: 'bollard_e', r: 2.6, label: 'CAST OFF THE BOW LINE', time: 6 }] },
    ] },
    // the first line off: out past the breakwater the fog comes apart, and they are simply standing there
    { id: 'bow', on: { use: 'bow' }, do: [
      { a: 'flag.set', flag: 'c06_bow' }, { a: 'sound', name: 'objective_update', vol: 0.6 }, { a: 'usepoint', id: 'stern', at: 'bollard_w', r: 2.6, label: 'CAST OFF THE STERN LINE', time: 6 },
      ...MACHINES([-22, 232], [34, 244]), { a: 'world', mood: { ...CLEAR, dens: 0.1 } }, /* (thinner than the cutscene's: from the quay they are a hundred and thirty metres off, and this is the first sight of them) */ { a: 'quiet' },
      { a: 'fork', do: [{ a: 'tripod.walk', id: 'thresher', path: [TH], speed: 6.5, wait: true, max: 30 }, { a: 'tripod.face', id: 'thresher', at: [-40, 60], hold: true }] },
      { a: 'fork', do: [{ a: 'tripod.walk', id: 'lamplighter', path: [LA], speed: 6, wait: true, max: 30 }, { a: 'tripod.face', id: 'lamplighter', at: [0, 60], hold: true }] },
      { a: 'env', exposure: 1.08, dread: 0.5, t: 7 }, 3.4,
      // everybody on the quay goes quiet together
      ...['quay', 'east', 'crush', 'queue'].map((id) => ({ a: 'crowd.stand', id, face: [0, 180] })), { a: 'sound.crowdMurmur', level: 0 }, { a: 'sound.crowdPanic', level: 0 }, { a: 'sound.duck', t: 3.6, depth: 0.12 }, { a: 'nudge', to: [-14, 10, 182], t: 3.6, k: 1.4 }, 3.8,
      { a: 'tripod.horn', id: 'thresher', phrase: 'long' }, { a: 'sound.sting', kind: 'reveal' }, 2.8,
      { a: 'radio', lines: [['wren', 'Two. In the water. The big one\'s new. Runner, I think that\'s the biggest thing I\'ve ever—']] }, 6.4, { a: 'sound', name: 'radio_blip', vol: 0.7, rate: 0.6 }, // (static)
      { a: 'sound.crowdPanic', level: 0.35 }, { a: 'crowd.run', id: 'crush', path: [[0, 44], [16, 47], [31, 48.5], [39.6, 57], [40, 80]], w: 2, stagger: 9, then: 'vanish' }, // (the gate gives: they go for the pier)
      { a: 'flag.set', flag: 'c06_sighted' },
    ] },

    // ================================================================== CUT 1 — "The Friends of HMS Linnet" (80 s)
    { id: 'linnet', on: { use: 'stern' }, do: [
      { a: 'flag.set', flag: 'c06_stern' }, { a: 'sound', name: 'objective_update', vol: 0.6 }, 0.8,
      { a: 'until', until: 'c06_sighted', max: 18 }, // (two runners, one at each line, can have her loose before Wren has finished a sentence; one runner has eighty metres to walk and never waits here)
      { a: 'cutscene', id: 'linnet', max: 100, freeze: true, handback: 0, do: [ // (handback 0: a cut to control, as the bible has it: the view must not fly home across the harbour)
        { a: 'world', mood: { ...CLEAR, now: true } }, { a: 'tripod.place', id: 'thresher', at: TH, yaw: 180 }, { a: 'tripod.place', id: 'lamplighter', at: LA, yaw: 190 }, { a: 'sound.crowdPanic', level: 0 }, { a: 'sound.crowdMurmur', level: 0 },
        ...BOATS.map(([id]) => ({ a: 'despawn', id })), { a: 'despawn', id: 'ferry' }, { a: 'despawn', id: 'stream' }, { a: 'despawn', id: 'crush' },
        // 1.1 (8 s) she moves off the wall: low from the quay edge, the striped awning, the board
        { a: 'cam.cut', pos: [-73, 1.1, 56.4], look: [-65, 4.2, 66], fov: 52 }, { a: 'cam.shake', hand: 0.5 }, { a: 'cam.move', pos: [-68, 1.3, 57.4], look: [-55, 5.4, 69], t: 8, ease: 'io' }, { a: 'sound.shipBell', at: 'linnet', strokes: 2 },
        { a: 'prop.call', id: 'linnet', method: 'setSpeed', args: [0.4] }, { a: 'prop.move', id: 'linnet', path: [[-36, 71], [-22, 84]], speed: 1.3 }, 1.2,
        { a: 'caption', text: 'Built 1954. A museum since 1979. Eleven aboard, average age sixty-eight.', t: 5.6 }, 6.8,
        // 1.2 (8 s) her bridge wing: Mrs Lascelles in her cardigan, the town going away behind her
        ...ship(-20, 95, -6, 0, 0.6), { a: 'npc', id: 'lascelles', at: [WING[0], WING[2]], exact: true, outfit: 'cardigan', yaw: 24 }, { a: 'tripod.lift', id: 'lamplighter', npc: 'lascelles', at: WING, hold: 30, dur: 0.02 }, { a: 'prop.call', id: 'linnet', method: 'setLights', args: [false] }, // (her port lamp hangs exactly over the L of her name from here)
        { a: 'cam.cut', pos: [-11.5, 8.1, 118], look: [-16, 6.5, 110], fov: 36 }, { a: 'cam.move', pos: [-12.3, 8, 116.8], look: [-16.4, 6.4, 110], fov: 33, t: 8, ease: 'io' }, 1.4,
        { a: 'caption', who: 'linnet', text: 'All boats, follow me out and then do not follow me. Linnet is going to have a word.', t: 5.9 }, 6.6, { a: 'despawn', id: 'lascelles' }, { a: 'prop.call', id: 'linnet', method: 'setLights', args: [true] },
        // 1.3 (10 s) wide across the harbour: the boats in a line behind her, the two machines ahead. The leading launch goes
        ...ship(-17, 118, -7, 0, 1), run(-17, 118, -7, 34, 3.2),
        { a: 'prop', id: 'b1', model: 'boat', n: 1, path: [[7, 136], LOST], speed: 3.4, stopAt: 1, y: WET, keep: true, sound: null, light: false }, under('b2', 58), under('b3', 44), under('b4', 30), under('b5', 16), under('ferry', 1),
        { a: 'cam.cut', pos: [41, 11, 54], look: [2, 5, 176], fov: 46 }, { a: 'cam.move', pos: [39, 12.5, 58], look: [2, 6, 178], fov: 42, t: 10, ease: 'lin' },
        1.6, { a: 'tripod.fire', id: 'lamplighter', at: LOST, t: 3.4, charge: 2.4 }, { a: 'caption', text: 'They do not hurry.', t: 4.6 }, 3.2,
        { a: 'explode', at: [LOST[0], 1, LOST[1]], size: 1.5 }, { a: 'fire', at: LOST, t: 240, n: 3 }, { a: 'smoke', at: LOST, t: 240, size: 0.8 }, { a: 'sound.sting', kind: 'loss', vol: 0.6 }, 5.2,
        // 1.4 (8 s) the forward gun. A column of water. The second takes the Lamplighter on the hood
        ...ship(-18, 112, 6, 0, 1), { a: 'prop.call', id: 'linnet', method: 'aim', at: [26, 214], up: 4 },
        { a: 'cam.cut', pos: [-7.5, 5.4, 128.5], look: [-14, 4.6, 137], fov: 44 }, 1.7, { a: 'prop.call', id: 'linnet', method: 'fire' }, { a: 'sound.fourInch', at: 'linnet' }, { a: 'shake', amp: 0.35 }, 0.8,
        ...BOATS.map(([id]) => ({ a: 'despawn', id })), { a: 'despawn', id: 'ferry' }, { a: 'tripod.eye', id: 'lamplighter', at: [90, 0, 150] }, // (its lamp is turned off the lens: a searchlight in the eye is a white screen)
        { a: 'cam.cut', pos: [4, 4, 146], look: [31, 11, 202], fov: 40 }, ...[1, 5, 9, 12].flatMap((y, k) => [{ a: 'explode', at: [20, y, 192], size: 1 - k * 0.14, color: [0.42, 0.46, 0.5] }, 0.07]), { a: 'smoke', at: [20, 192], t: 1.4, size: 0.5 }, 1.45,
        { a: 'prop.call', id: 'linnet', method: 'fire' }, { a: 'sound.fourInch', at: 'linnet' }, 0.35,
        { a: 'explode', at: [LA[0], 15, LA[1] - 3], size: 1.3, color: [1, 0.5, 0.16] }, { a: 'smoke', at: [LA[0], LA[1]], t: 9, size: 0.7 }, { a: 'shake', amp: 0.5 }, { a: 'tripod.walk', id: 'lamplighter', to: LA_BACK, speed: 7, turn: false }, { a: 'tripod.wade', id: 'lamplighter', depth: 6.4, t: 2, water: WET }, 0.9,
        { a: 'caption', who: 'linnet', text: 'That was Doreen.', t: 2.4 }, 2.6,
        // 1.5 (12 s) with the ship, the Thresher filling the frame. It lowers its ray. The awning burns; the bridge burns. She does not turn
        ...ship(-14.5, 94, -9, 0, 1), run(-14.5, 94, -9, 60, 5), { a: 'tripod.fire', id: 'thresher', at: { of: 'linnet', fwd: 26 }, t: 5, charge: 1.6, sweep: 14 },
        { a: 'cam.follow', of: 'linnet', off: [15, 5.4, -46], local: true, lag: 0 }, { a: 'cam.track', at: { of: 'thresher', up: -4 } }, { a: 'cam.fov', fov: 46 }, 2, hurt(0.17), { a: 'sound', name: 'explosion', at: 'linnet', vol: 0.5 }, 2,
        ...ship(-17.4, 112, -9, 0.2, 1), run(-17.4, 112, -9, 60, 5), { a: 'tripod.fire', id: 'thresher', at: { of: 'linnet', fwd: 9 }, t: 4, charge: 0.4, sweep: 14 },
        { a: 'cam.follow', of: 'linnet', off: [4, 9.3, 16.4], local: true, lag: 0 }, { a: 'cam.track', at: { of: 'thresher', up: -3 } }, { a: 'cam.fov', fov: 58 }, { a: 'caption', text: 'It was moved, seconded and carried.', t: 5 }, 1.6, hurt(0.32), { a: 'shake', amp: 0.4 }, 2.2,
        ...ship(-19.8, 128, -9, 0.36, 1), run(-19.8, 128, -9, 40, 7), { a: 'cam.track', off: true }, { a: 'cam.cut', pos: [-33.4, 1, 183], look: [-26, 7, 158], fov: 42 }, { a: 'slowmo', k: 0.5, in: 0.05, t: 1.9, out: 0.05 }, 2,
        // 1.6 (10 s) from the pier, over the heads of the people who did not get a boat: she goes into its legs
        ...ship(HIT[0] + 20 * Math.sin(9 * RAD), HIT[1] - 20 * Math.cos(9 * RAD), HIT[2], 0.36, 1), run(HIT[0] + 20 * Math.sin(9 * RAD), HIT[1] - 20 * Math.cos(9 * RAD), HIT[2], 20, 9.5), { a: 'tripod.cease', id: 'thresher' }, { a: 'sound.duck', t: 2.05, depth: 0.05 },
        { a: 'cam.cut', pos: [42.2, 3.1, 106.5], look: [-26, 10, 162], fov: 42 }, { a: 'cam.shake', hand: 0.7 }, 2.1,
        { a: 'prop.call', id: 'linnet', method: 'ram' }, { a: 'shake', amp: 1 }, { a: 'sound.sting', kind: 'impact' }, { a: 'explode', at: [TH[0], 3, TH[1] - 1], size: 1.7, color: [0.9, 0.95, 1] }, { a: 'tripod.horn', id: 'thresher', phrase: 'lost' }, 0.12,
        // it comes down across her like a dropped crane. Steam. The horn, cut off. Then nothing
        { a: 'cam.cut', pos: [9, 1.6, 139], look: [-26, 11, 172], fov: 56 }, { a: 'explode', at: [-27, 2, 178], size: 1.2, color: [0.6, 0.64, 0.68] }, { a: 'tripod.fall', id: 'thresher', dir: 184 }, run(HIT[0], HIT[1], HIT[2], 5, 1.6), hurt(0.42), 2.5,
        { a: 'sound.duck', t: 5, depth: 0.03 }, 1, hurt(0.5), { a: 'shake', amp: 1 }, { a: 'smoke', at: [-27, 164], t: 400, size: 2.2 }, { a: 'explode', at: [-26, 2, 166], size: 1.2, color: [0.92, 0.95, 1] }, { a: 'cam.move', look: [-26, 6, 166], fov: 48, t: 4, ease: 'out' }, 4.2,
        // 1.7 (10 s) the boats, small, passing the wreck and out through the mouth into the fog. Five of the six
        { a: 'tripod.place', id: 'lamplighter', at: [-190, 230], yaw: 120 }, under('b2', 142, 4), under('b3', 126, 4), under('b4', 110, 4), under('b5', 94, 4), under('ferry', 78, 4),
        { a: 'cam.cut', pos: [62, 13, 204], look: [-6, 1, 168], fov: 44 }, { a: 'cam.move', pos: [60, 11, 208], look: [-4, 1, 176], t: 10, ease: 'lin' }, { a: 'sound.shipSiren', at: [12, 0, 200] }, 10,
        // 1.8 (14 s) push in on the wreck. On fire from end to end and still under way. She hits it. Hold. A leg moves
        ...ship(-23, 148.4, -9.6, 0.5, 0.5, true), run(-23, 148.4, -9.6, 4.7, 0.9),
        { a: 'cam.cut', pos: [6, 3.2, 136], look: [-28, 6, 172], fov: 46 }, { a: 'cam.move', pos: [-3, 3.4, 145], look: [-29, 6, 174], fov: 40, t: 8, ease: 'io' }, 5.2,
        { a: 'prop.call', id: 'linnet', method: 'ram' }, { a: 'prop.call', id: 'linnet', method: 'setSpeed', args: [0] }, hurt(0.55), { a: 'shake', amp: 0.7 }, { a: 'explode', at: [-31, 2, 188], size: 1.1, color: [0.8, 0.75, 0.7] }, { a: 'sound.duck', t: 3.4, depth: 0.08 }, 3.2,
        ...thresher(TH_LIES, 184), { a: 'tripod.pose', id: 'thresher', pose: 'folded' }, { a: 'tripod.wade', id: 'thresher', depth: 5.4, t: 0, water: WET },
        { a: 'cam.cut', pos: [-7, 1.2, 158], look: [-26, 9, 174], fov: 50 }, 1.6,
        { a: 'sound.sting', kind: 'dread' }, { a: 'tripod.stomp', id: 'thresher', at: [-16, 170] }, 1.2, { a: 'tripod.pose', id: 'thresher', pose: 'stand' }, { a: 'tripod.rise', id: 'thresher' }, { a: 'tripod.wade', id: 'thresher', depth: 4.4, t: 2, water: WET }, 2.8,
        // cut to control: beside Tomas at the gangway foot
        { a: 'player.place', at: BESIDE, yaw: -100 }, { a: 'npc.place', id: 'tomas', at: TOM, yaw: 70 },
      ] },
      ...AFTER,
      { a: 'flag.set', flag: 'c06_cut' },
    ] },
    // a retry from the pier stairs: the lines are off, the boats are gone, she burns on the breakwater, the Thresher is up
    { id: 'pier3', on: { step: 0 }, if: { flag: 'cp', gte: 3 }, retry: false, do: [
      { a: 'flag.set', flag: 'c06_bow' }, { a: 'flag.set', flag: 'c06_stern' }, ...MACHINES(TH, SLIP), { a: 'world', mood: { ...CLEAR, now: true } }, { a: 'quiet' },
      { a: 'segment', at: BESIDE, yaw: -100 }, ...AFTER, { a: 'tripod.place', id: 'lamplighter', at: QUAY_W, yaw: 90 }, { a: 'tripod.wade', id: 'lamplighter', depth: 0, t: 0, water: WET },
      ...SHAPE, ...STICK, { a: 'flag.set', flag: 'c06_dead' },
    ] },

    // ================================================================== the quay: three hundred people who did not get on
    { id: 'cough', on: 'c06_cut', do: [
      // it walks up out of the water at the far end and lowers the ray along the quay
      { a: 'quiet' }, { a: 'kit.strip', keep: ['bag', 'armor'] }, { a: 'hud', profile: 'plain' }, { a: 'limits', walk: true, noWeapons: true }, /* (hands empty and no gun on the screen until it is over: every device) */ { a: 'env', dread: 0.8, t: 4 }, { a: 'sound.crowdPanic', level: 0.7 }, { a: 'npc.face', id: 'tomas', at: 'host' },
      { a: 'tripod.walk', id: 'lamplighter', path: [QUAY_W], speed: 7 }, { a: 'tripod.wade', id: 'lamplighter', depth: 0, t: 3.4, water: WET }, { a: 'nudge', to: [-46, 9, 58], t: 3, k: 1.1 },
      { a: 'crowd.flee', id: 'quay', from: [-66, 60], dist: 26, speed: 4.4, then: 'cower' }, 3.2,
      { a: 'tripod.fire', id: 'lamplighter', crowd: 'quay', frac: 0.4, t: 6, charge: 1.2, from: [-66, 56] }, 2.6,
      { a: 'say', who: 'tomas', text: '{boarded:W}. Tell Odile {boarded:w}. Now get under the—', wait: true },
      // he coughs. A deep one, bent over
      { a: 'npc.pose', id: 'tomas', pose: 'kneel' }, { a: 'cough', who: 'tomas', kind: 'chesty', quiet: true }, 0.7,
      // the hood, which was traversing the crowd, stops. It comes back. It finds him. Everything else in the world has gone quiet
      { a: 'hud', profile: 'bare', t: 16 }, { a: 'tripod.cease', id: 'lamplighter' }, { a: 'sound.crowdPanic', level: 0 }, { a: 'sound.duck', t: 7.2, depth: 0.04 }, { a: 'sound.heartbeat', bpm: 58, level: 0.7 }, ...['quay', 'east'].map((id) => ({ a: 'crowd.stand', id, face: TOM, sel: { frac: 0.5 } })), 0.9,
      { a: 'tripod.face', id: 'lamplighter', at: TOM, hold: true }, { a: 'tripod.eye', id: 'lamplighter', at: 'tomas' }, { a: 'nudge', to: [-22, 6, 57.6], t: 4.4, k: 1.6 }, 1.7,
      { a: 'npc.pose', id: 'tomas', pose: 'stand' }, { a: 'npc.face', id: 'tomas', at: 'lamplighter' }, 1.3,
      { a: 'say', who: 'tomas', text: '…Oh. I see. It\'s the—' }, 1.1, { a: 'tripod.fire', id: 'lamplighter', at: TOM, t: 0.45, charge: 0.9, sweep: 60 }, 1.05,
      // (no white screen: a line of light the width of a door, and he is a shape in it)
      { a: 'sound.heartbeat', bpm: 0 }, { a: 'shake', amp: 0.5 }, ...SHAPE, { a: 'npc.die', id: 'tomas' }, { a: 'despawn', id: 'tomas' }, stickFall([TOM[0] + 0.55, TOM[1] + 0.2]), 0.95, ...STICK, { a: 'smoke', at: TOM, t: 20, size: 0.14 }, 1.9,
      // the ray moves on along the quay as if it had ticked something
      { a: 'tripod.eye', id: 'lamplighter', off: true }, { a: 'tripod.fire', id: 'lamplighter', crowd: 'east', frac: 0.5, t: 7, charge: 1.2 }, { a: 'crowd.flee', id: 'east', from: TOM, dist: 26, then: 'cower' }, { a: 'sound.crowdPanic', level: 0.8 }, { a: 'limits', off: true }, { a: 'kit.restore', toast: false }, { a: 'hud', profile: 'full' },
      { a: 'flag.set', flag: 'c06_dead' }, { a: 'checkpoint', n: 3, toast: false },
    ] },
    { id: 'under', on: 'c06_dead', do: [
      { a: 'caption', text: 'GET UNDER THE PIER.', t: 4 }, { a: 'nudge', to: [STEPS[0], 0, STEPS[1] + 4], t: 1.6 },
      { a: 'tripod.walk', id: 'bellman', path: [[0, 20], [4, 44]], speed: 6 },
      // nine seconds to be off the quay; after that the ray comes along it for whoever is still standing there
      { a: 'until', until: anyUnder, max: 11 },
      { a: 'if', if: { not: anyUnder }, then: [{ a: 'tripod.fire', id: 'lamplighter', at: 'host', t: 30, charge: 1.6, sweep: 5.2, lethal: true }, { a: 'until', until: anyUnder, max: 30 }] }, // (no cease: the pier beat's own ray takes the machine over the moment somebody is under)
      { a: 'flag.set', flag: 'c06_under' },
    ] },

    // ================================================================== seventy seconds under the planks
    { id: 'pierTick', on: pierTick, once: false, cooldown: 0, do: [] },
    { id: 'pier', on: 'c06_under', do: [
      { a: 'counter', id: 'pier', label: 'Under the pier', value: 70, max: 70 }, { a: 'fork', do: [{ a: 'repeat', n: 70, do: [1, { a: 'counter', id: 'pier', add: -1, max: 70 }] }] },
      ...BANDS, { a: 'tripod.walk', id: 'lamplighter', path: [[-22, 70], [-4, 84]], speed: 5 }, { a: 'tripod.wade', id: 'lamplighter', depth: 4.4, t: 6, water: WET }, { a: 'env', dread: 1, exposure: 0.92, t: 5 }, { a: 'tripod.walk', id: 'bellman', path: [[4, 30], [30, 49], [46.5, 54]], speed: 5.5 },
      // the ray works the planking: one row of planks at a time, landward to seaward and back (stand under the other row)
      { a: 'mark', id: 'c06_ray', at: [38.6, 64] }, { a: 'tripod.fire', id: 'lamplighter', at: 'c06_ray', t: 21, charge: 2.4, sweep: 2.4 }, 3, { a: 'mark', id: 'c06_ray', at: [38.6, 98] },
      { a: 'fire', at: [38, 62.5], t: 120, n: 1 }, 9, { a: 'fire', at: [42.2, 64], t: 120, n: 1 }, 3.6, { a: 'mark', id: 'c06_ray', at: [41.4, 98] }, 2.2, { a: 'mark', id: 'c06_ray', at: [41.4, 134] }, 3.2,
      // the Bellman walks the quay above. Its eye comes down between two piles and looks along the water.
      ...STALK,
      { a: 'tripod.lift', id: 'bellman', crowd: 'east', n: 5, every: 2 },
      // the ray again, the other row, seaward to landward; the piles on the landward side catch one by one
      { a: 'mark', id: 'c06_ray', at: [41.4, 124] }, { a: 'tripod.fire', id: 'lamplighter', at: 'c06_ray', t: 17, charge: 2.2, sweep: 2.4 }, 2.6, { a: 'mark', id: 'c06_ray', at: [41.4, 84] },
      { a: 'fire', at: [38, 67.5], t: 120, n: 1 }, 8, { a: 'fire', at: [42.2, 70], t: 120, n: 1 }, 6.6, { a: 'mark', id: 'c06_ray', at: [38.6, 84] }, 2,
      // the stalk, a second time
      ...STALK.map((s) => (typeof s === 'number' ? s : { ...s })),
      // and once more along the near row, to the land
      { a: 'mark', id: 'c06_ray', at: [38.6, 112] }, { a: 'tripod.fire', id: 'lamplighter', at: 'c06_ray', t: 14, charge: 2, sweep: 2.4 }, 2.4, { a: 'mark', id: 'c06_ray', at: [38.6, 84] }, { a: 'fire', at: [38, 73], t: 120, n: 1 },
      { a: 'until', until: { flag: 'n:pier', lt: 1 }, max: 24 }, { a: 'tripod.cease', id: 'lamplighter' },
      // the machines move inland along the exodus road. Sky to ember.
      { a: 'flag.set', flag: 'c06_survived' }, { a: 'counter', id: 'pier', off: true }, { a: 'env', mood: 'ember', dread: 0.35, exposure: 1, t: 14 },
      { a: 'tripod.wade', id: 'lamplighter', depth: 0, t: 6, water: WET }, { a: 'tripod.walk', id: 'lamplighter', path: [[-60, 66], [-100, 40], [-60, -60], [-150, -150]], speed: 4 }, { a: 'tripod.walk', id: 'thresher', path: [[-70, 140], [-120, 76], [-140, 30], [-150, -150]], speed: 6 }, { a: 'fork', do: [9, { a: 'tripod.wade', id: 'thresher', depth: 0, t: 6, water: WET }] }, // (and it stays quiet: nobody on the long wave has anything to say to this walk home)
      { a: 'tripod.walk', id: 'bellman', path: [[4, 30], [0, -60], [0, -150], [-180, -150]], speed: 3 }, { a: 'sound.crowdPanic', level: 0 },
      note(41.2, 106, 'Against a pile, with a boat hook', WET), { a: 'load', id: 'hook', kind: 'boathook', at: [41.7, 107.2], label: 'Boat hook' },
      6, { a: 'radio', lines: [['wren', 'Runner. Runner, are you — say something. I heard the Lamplighter and then I lost Tomas\'s handset.']] }, 9,
      { a: 'radio', lines: [['wren', '…I lost Tomas\'s handset.']] }, 5,
      { a: 'objective', title: 'GO HOME', text: 'The culvert on the tideline, east along the quay wall.' },
    ] },
    { id: 'seen', on: 'c06_seen', do: [{ a: 'tripod.horn', id: 'bellman', phrase: 'alert' }, 0.8, { a: 'fail', text: 'The Bellman\'s eye came down between the piles, and you moved.' }] },
  ],
};

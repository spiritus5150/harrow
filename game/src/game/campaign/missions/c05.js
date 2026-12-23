// c05 — SIX ROUNDS (Act II, Day 52). Bible: BIBLE.md lines 672–728 (spec; 716–726 is the hub scene THE BOAT LIST, which
// lives in ../hub.js as HUB_SCENES `boat_list` and gates c06).
// The whole mission is weight, noise and a light on a timer: four naval shells, one at a time, 140 m from the far wagon of
// the wrecked ammunition train (north, on the rails) to the Battery's handcart beside the fallen machine (south-east).
// The runner comes up at the north end of the x = 88 road and goes home by the Marlow Line stairwell behind the Battery
// (`seed: 5` fixes the yard's two ways out at (97, -116) and (-115, -127)).
// Who walks: 1 Vigil (steered by the script round a 25 m ring over the crossroads half way: forty seconds a lap), 1 Pyre on
// its own rounds, the Lamplighter (scripted: the north road, then a step nearer with every shell, and down between train
// and cart for the last trip; after the dream it leaves its round for the harbour road), 1 Listener, 2 Lanterns, the Reavers at the west end of the train.
// Kessler's layout is fixed by its seed: rails z = 6..17, the fallen machine at (149, −98), roads x = 88 and z = −34.
// Pages: P16, P17 (the Battery, by the cart), P18 (the train), P19 (the fallen machine).
import { MISSION_META } from '../hub.js';
import { dressing } from './c05_fx.js';

const CART = [118, -90], WRECK = [149, -98], FAR = [47.5, 9], NEAR = [71, 9.2], RING = [88, -38, 25], GAR = [121.5, -97], AUB = [123.6, -96.2];
const SHELLS = ['c05_s1', 'c05_s2', 'c05_s3', 'c05_s4'], RIFLES = [[127, -80, 10], [132.5, -82, -20], [113, -84, 40], [115.5, -99, 200], [128, -101, 150], [110, -93, 280]];
const vigil = (R) => R.al.list.find((a) => a.kind === 'vigil' && !a.dead);
const lifted = (D) => D.x.loadL.filter((L) => L.done || L.by !== null).length;
const carrying = (D, R) => !!R.player.load || D.x.loadL.some((L) => L.by !== null && !L.done);
const POST = [91, -61], WAGON = [112, 10.5], WATCH = [-16, 57], fresh = (n) => (D) => (D.c05cp || 0) < n + 1; // (is this shell being delivered now, or was it on the cart when the retry began?)
// one line, two wordings (the bible's co-op swap table): script text is not token-resolved, so the same action is written twice with a condition (static, and the same on host and guest)
const duo = (f, solo, coop) => [{ ...f(solo), if: { not: { coop: true } } }, { ...f(coop), if: { coop: true } }];
const note = (x, z, label) => ({ a: 'call', fn: (D, R) => { R.dropLoot(x, z, 'backpack', [{ id: 'note', n: 1 }], label); } }); /* DIRREQ: the `loot` action passes its arguments to dropLoot in the wrong order */
// the Vigil is the level's own machine (it sees, holds and tells as ever): the script only gives it somewhere to be going, a point a little further round the ring, whenever it has nobody in its light
const steerVigil = (D, R) => { const v = vigil(R); if (!v || v.puppet || v.act === 1 || v.gaze > 0.05 || v.stunT > 0) return; const a = Math.atan2(v.pos.z - RING[1], v.pos.x - RING[0]) + 0.45; v.dest = { x: RING[0] + Math.cos(a) * RING[2], z: RING[1] + Math.sin(a) * RING[2] }; v.linger = 0; };
// the Lamplighter on the last trip is under script (it walks its line and looks at nothing) but it is not blind: stand up or walk in the open within its reach for a second and a half and it is a hunting machine again
const lampSees = (D, R) => { const T = D.tripod('lamplighter'), p = R.player, S = D.c05 || (D.c05 = { t: 0 }); if (!T || !T.sc || T.state === 'dead' || p.dead || p.cine || p.indoor || p.concealed) { S.t = 0; return false; } const d = Math.hypot(T.pos.x - p.pos.x, T.pos.z - p.pos.z), still = p.crouch && (p.speedNow || 0) < 0.4, reach = still ? 13 : p.crouch ? 26 : 44;
  if (d < reach && R.world.los(T.pos.x, 16, T.pos.z, p.pos.x, p.pos.y + 1.1, p.pos.z)) { S.t += 0.25; p.detect = Math.max(p.detect || 0, Math.min(1, S.t / 1.5)); } else S.t = Math.max(0, S.t - 0.25); return S.t >= 1.5; };
// a retry from a checkpoint: the shells that were on the cart are on the cart (the deliver step counts loads set down while it is the step, so they are set down for it)
const onCart = (D) => D.x.loadL.filter((L) => L.done).length;
const restore = (D, R) => { const n = Math.max(0, Math.min(4, (+D.flag('cp') || 0) - 1)); for (let i = 0; i < n; i++) { const L = D.x.loads[SHELLS[i]]; if (L && !L.done) { L.by = ''; D.x._load(L, 2, CART[0] + 1.1 + (i % 2) * 0.5, CART[1] - 0.6 + i * 0.35, '', true); } } };

export default {
  id: 'c05', chapter: 2, name: 'Six Rounds', level: 'kessler', seed: 5, time: 900, def: { env: 'night', lean: true, tripods: 1, drones: 2, rivals: ['reaver'] }, rivalBoost: 1, gleaners: 0, aliens: { vigil: 1, listener: 1, mender: 0 }, ...MISSION_META.c05,
  quiet: true, noTips: ['ammo', 'body', 'med', 'noise', 'pain', 'thirst', 'weight', 'rounds', 'wheel', 'map', 'mask', 'censer', 'sower', 'weed'], // (Aubrey teaches the Vigil and Garrick the weight; and Tomas has no voice until the first shell is off the ground, so no stock line may be his before it)
  spawn: [91, 118, 180],
  brief: 'A man called Garrick holds the Kessler sidings with soldiers. He says there is a ship at Saltmarsh quay, a real one, sailing in three days with every boat that floats. The Burrow can have twenty places.\n\nHis price: shells from the wrecked ammunition train, for the ship\'s gun. Sixteen kilos each.\n\nI asked who is on the train. He said: nobody you\'d miss.',
  steps: [
    { type: 'script', flag: 'c05_met', at: GAR, label: 'Garrick', text: 'Reach the Battery. Meet Garrick' },
    { type: 'deliver', load: 'shell', to: CART, r: 4.5, n: 4, label: 'The cart', text: 'Carry four shells to the cart' },
    { type: 'script', flag: 'c05_dream', at: [136, -96], label: 'Garrick', text: 'Meet Garrick at the fallen machine' },
  ],
  radio: {
    start: [['wren', 'There\'s something over the yard. High. I can hear it on the set like a fingernail on glass. If a pale light comes along the ground, be under a roof.']],
    step: [],
  },
  reward: { a556: 30, w_carbine: 1, a556ap: 12 }, money: 300,
  outro: [['odile', 'Twenty places. For sixty— for all of us who are left. I\'ll want you in the day room. Bring nobody.']],
  script: [
    // ---- the yard as the night finds it: the Battery dug in west of the fallen machine, the shells in the lee of the far wagon, the Reavers at the west end of the train
    { id: 'set', on: 'start', do: [
      { a: 'prop.spawn', id: 'guns', kind: 'battery', args: [2], at: [127, -79.5], yaw: -25 },
      { a: 'prop.spawn', id: 'crates', kind: 'shellCrates', at: [120.4, -98.6], yaw: 20, opts: { count: 3 } },
      { a: 'prop.spawn', id: 'mast', kind: 'signalTower', at: [109.5, -99.5], yaw: 0 },
      { a: 'prop', id: 'cart', model: 'handcart', n: 1, path: [[CART[0] - 0.2, CART[1]], CART], speed: 1, keep: true, light: false },
      { a: 'npc', id: 'garrick', name: 'GARRICK', at: GAR, yaw: -110, outfit: 'overcoat', tint: [0.5, 0.46, 0.34] },
      { a: 'npc', id: 'aubrey', name: 'CPL AUBREY', at: AUB, yaw: -120, outfit: 'overcoat', tint: [0.34, 0.4, 0.3], weapon: 'carbine' },
      dressing(), { a: 'fire', at: [122.8, -93.2], t: 3000, n: 1 }, { a: 'fire', at: [142, -88.6], t: 3000, n: 1 }, // (the Battery's two fires: one where he talks, one by the machine. It is the only warm light in the yard)
      ...RIFLES.map(([x, z, yaw], i) => ({ a: 'npc', id: 'rifle' + (i + 1), at: [x, z], yaw, tint: 'green', weapon: i % 3 === 2 ? 'hunting_rifle' : 'carbine', pose: i === 0 || i === 1 || i === 5 ? 'crouch' : 'stand' })),
      ...SHELLS.map((id, i) => ({ a: 'load', id, kind: 'shell', w: 16, label: 'Shell', at: [FAR[0] - 1.6 + i * 1.15, FAR[1] + (i % 2) * 0.5] })),
      { a: 'tripod', id: 'lamplighter', nemesis: 'lamplighter', name: false, at: [-112, 129], yaw: 90 },
      { a: 'mark', id: 'c05_far', at: FAR },
      { a: 'call', fn: (D, R) => { // (the Reavers camp by the west end of the train, a wagon's length from the shells: two by the fire, one on the wagons, the rest wherever the night has them; the Vigil starts on its ring)
        const spots = [[17, 14.5], [19.5, 9], [4, 9.6], [33, 14.6], [25, 9.4], [9, 14.4]]; R.rivals.forEach((r, i) => { if (r.faction !== 'reaver' || r.dead) return; const s = spots[i % spots.length], f = R.world.nearestFree(s[0], s[1]) || s; r.pos.set(f[0], 0, f[1]); r.path = null; r.goal = null; r.t = i === 3 ? 4 : 500 + i * 40; });
        const v = vigil(R); if (v && !v.puppet) { v.pos.x = RING[0] - RING[2]; v.pos.z = RING[1]; v.dest = null; } for (const T of R.tripods) if (!T.sc && Math.hypot(T.pos.x - CART[0], T.pos.z - CART[1]) < 120) { const n = R.world.nearestNode(-16, 57); if (n) { T.pos.x = n.x; T.pos.z = n.z; T.node = T.nextNode = n; T.prevNode = null; } } } },
      note(122.8, -99.4, 'An ammunition box'), note(116.2, -91.6, 'A tin under the handcart'), note(52.5, 9.6, 'Chalked on the wagon door'), note(140.5, -92.5, 'An oilskin log, wedged in the hull'),
      { a: 'if', if: { flag: 'cp', gte: 1 }, then: [{ a: 'flag.set', flag: 'c05_met' }, { a: 'flag.set', flag: 'c05_briefed' }] },
      { a: 'fork', do: [{ a: 'repeat', n: 60, do: [{ a: 'if', if: { not: 'c05_one' }, then: [{ a: 'tripod.walk', id: 'lamplighter', to: [-20, 129], speed: 4.2, wait: true }, 6, { a: 'if', if: { not: 'c05_one' }, then: [{ a: 'tripod.walk', id: 'lamplighter', to: [-112, 129], speed: 4.2, wait: true }, 6] }] }] }] },
    ] },
    { id: 'vigil', on: 'start', once: false, cooldown: 0.5, do: [{ a: 'call', fn: steerVigil }] },
    { id: 'restore', on: { step: 0 }, if: { flag: 'cp', gte: 1 }, retry: false, do: [0.3, { a: 'if', if: { flag: 'cp', gte: 2 }, then: [{ a: 'call', fn: restore }] }, { a: 'counter', id: 'shells', label: 'On the cart', value: 0, max: 6 }, ...[2, 3, 4, 5].map((n) => ({ a: 'if', if: { flag: 'cp', gte: n }, then: [{ a: 'counter', id: 'shells', add: 1, max: 6 }] }))] },

    // ---- the Battery. Garrick's three points
    { id: 'meet', on: { enter: [GAR[0], GAR[1], 13] }, if: { flag: 'cp', lt: 1 }, do: [
      { a: 'npc.face', id: 'garrick', at: 'host' }, { a: 'npc.face', id: 'aubrey', at: 'host' }, { a: 'nudge', to: 'garrick', t: 2 },
      ...duo((r) => ({ a: 'say', who: 'garrick', text: 'Burrow\'s ' + r + '. Good. I hear you carried a man\'s pack two hundred yards under the Lamplighter. That\'s the whole of soldiering, that is. The rest is hats.', wait: true }), 'runner', 'runners'),
      { a: 'say', who: 'garrick', text: 'Point one: six rounds. You bring four, from the far wagon. Point two: a rabble in the train who think it\'s theirs. Point three: the eye in the sky. Aubrey.', wait: true },
      { a: 'npc.face', id: 'aubrey', at: 'c05_ring' },
      { a: 'say', who: 'aubrey', text: 'Vigil. One cone, forty seconds round. A second in it standing, two crouched and still. Then every machine in the yard knows. Wagon roofs break it. Sorry.', wait: true },
      { a: 'say', who: 'garrick', text: 'Two shells a trip if you want to rattle like a tinker\'s cart. One if you want to live. I\'d take the long way round the signal box.', wait: true },
      { a: 'flag.set', flag: 'c05_met' }, { a: 'flag.set', flag: 'c05_briefed' }, { a: 'checkpoint', n: 1 },
      { a: 'counter', id: 'shells', label: 'On the cart', value: 0, max: 6 }, { a: 'npc.face', id: 'aubrey', at: 'host' },
    ] },
    { id: 'ringmark', on: 'start', do: [{ a: 'mark', id: 'c05_ring', at: [RING[0], RING[1]] }] },

    // ---- the carries
    { id: 'lift1', on: (D) => lifted(D) >= 1, if: { flag: 'cp', lt: 2 }, do: [1.2, { a: 'radio', lines: [['tomas', 'Half a voice, but I\'m back. Lift with your legs. …It\'s good to hear your boots again.']] }] },
    { id: 'lift2', on: (D) => lifted(D) >= 2, if: { flag: 'cp', lt: 3 }, do: [1.5, { a: 'radio', lines: [['wren', 'The count\'s eight thousand and something and you\'re carrying a naval shell through a railway yard. I just wanted to say it out loud.']] }] },
    { id: 'cone', on: (D, R) => { const v = vigil(R); return !!v && v.gaze >= 0.5; }, do: [{ a: 'say', who: 'wren', text: 'The flyer\'s light has an edge of you. ROOF.' }] }, // (`say`, not `radio`: it must not wait its turn behind a longer line)
    { id: 'd1', on: { deliver: 'c05_s1' }, once: true, do: [{ a: 'emit', event: 'c05_del' }] }, { id: 'd2', on: { deliver: 'c05_s2' }, do: [{ a: 'emit', event: 'c05_del' }] }, { id: 'd3', on: { deliver: 'c05_s3' }, do: [{ a: 'emit', event: 'c05_del' }] }, { id: 'd4', on: { deliver: 'c05_s4' }, do: [{ a: 'emit', event: 'c05_del' }] },
    { id: 'del', on: { event: 'c05_del' }, once: false, cooldown: 0, do: [{ a: 'counter', id: 'shells', add: 1, max: 6 }, ...[1, 2, 3, 4].map((n) => ({ a: 'if', if: (D) => onCart(D) === n, then: [{ a: 'checkpoint', n: n + 1, toast: false }, ...(n === 4 ? [{ a: 'toast', text: 'FOUR. AND THE BATTERY\'S TWO.' }] : []) /* (the counter says the rest) */, ...(n >= 3 ? [{ a: 'flag.set', flag: 'c05_three' }] : []), ...(n >= 4 ? [{ a: 'flag.set', flag: 'c05_four' }] : [])] }))] },
    // what each shell buys (story editor's note; the bible has nothing between the carries): one true thing about Garrick from the corporal who was there, building to P16, P39 and what Aubrey says after c11, and the night a step nearer each time.
    // One: fires on the sky, the Lamplighter comes down to the rails, two men go out to watch the road. Two: its ray reaches in over the train and their post is a fire. Three: a wagon goes up, and it comes on to the wagons. A retry finds the yard as it was left, with nothing said twice
    { id: 'field', on: 'start', do: [
      { a: 'call', fn: (D) => { D.c05cp = +D.flag('cp') || 0; } },
      { a: 'until', until: (D) => onCart(D) >= 1, max: 9000 }, { a: 'battle', dir: -8, arc: 80, intensity: 0.5, color: 0xffa060 }, { a: 'flag.set', flag: 'c05_one' },
      { a: 'if', if: fresh(1), then: [{ a: 'tripod.walk', id: 'lamplighter', path: [[-16, 129], WATCH], speed: 5 }, 1.6, { a: 'say', who: 'aubrey', text: 'Twice a night he calls the roll. We\'re all in one hole, he can see us. He\'s put you on the end of it.', wait: true },
        { a: 'npc.pose', id: 'rifle1', pose: 'stand' }, { a: 'npc.walk', id: 'rifle1', to: POST, speed: 2.4 }, 0.9, { a: 'npc.pose', id: 'rifle2', pose: 'stand' }, { a: 'npc.walk', id: 'rifle2', to: [POST[0] + 1.6, POST[1] - 1.2], speed: 2.4, wait: true, max: 40 }, { a: 'npc.pose', id: 'rifle1', pose: 'crouch' }, { a: 'npc.pose', id: 'rifle2', pose: 'crouch' }, { a: 'npc.face', id: 'rifle1', at: [62, 57] }, { a: 'npc.face', id: 'rifle2', at: 'c05_ring' }],
      else: [{ a: 'tripod.place', id: 'lamplighter', at: WATCH, yaw: 120 }, { a: 'npc.place', id: 'rifle1', at: POST, yaw: -15 }, { a: 'npc.place', id: 'rifle2', at: [POST[0] + 1.6, POST[1] - 1.2], yaw: 0 }] },
      { a: 'until', until: (D) => onCart(D) >= 2, max: 9000 }, { a: 'battle', intensity: 1 },
      { a: 'if', if: fresh(2), then: [1.6, { a: 'say', who: 'aubrey', text: 'There\'s a letter home in that box. Same one as when I met him. He\'s never got past the hammering.', wait: true }, 0.8,
        { a: 'tripod.horn', id: 'lamplighter', phrase: 'alert' }, { a: 'tripod.fire', id: 'lamplighter', at: POST, charge: 2.2, t: 2.2, sweep: 3 }, 2.9, { a: 'dust', at: POST, r: 4, t: 1.6, n: 40 }, { a: 'shake', amp: 0.35 }, { a: 'sound', name: 'thunder', vol: 0.7 }, 0.5] },
      { a: 'despawn', id: 'rifle1' }, { a: 'despawn', id: 'rifle2' }, { a: 'fire', at: POST, t: 3000, n: 1 },
      { a: 'until', until: (D) => onCart(D) >= 3, max: 9000 }, { a: 'battle', intensity: 1.7 },
      { a: 'if', if: fresh(3), then: [2.4, { a: 'explode', at: [WAGON[0], 2, WAGON[1]], size: 1.6 }, { a: 'shake', amp: 0.4 }, { a: 'dust', at: WAGON, r: 6, t: 2, n: 50 }] },
      { a: 'fire', path: [[WAGON[0] - 6, WAGON[1]], [WAGON[0] + 6, WAGON[1]]], n: 5, t: 3000 }, { a: 'smoke', at: WAGON, t: 3000, size: 1.4 }, { a: 'npc.pose', id: 'rifle5', pose: 'crouch' }, { a: 'npc.walk', id: 'rifle5', to: [RIFLES[0][0], RIFLES[0][1]], run: true }, // (one man where there were two)
      { a: 'if', if: fresh(3), then: [7.2, { a: 'say', who: 'aubrey', text: 'He\'ll tell you how Number Three gun got that one. He tells it better than I do. I was only on it.', wait: true }] },
    ] },
    { id: 'threeCp', on: 'start', if: { flag: 'cp', gte: 4 }, retry: false, do: [{ a: 'flag.set', flag: 'c05_three' }] },
    // three on the cart: two men go for the near wagon's pair, and the Lamplighter's round comes down between the train and the cart
    { id: 'three', on: 'c05_three', do: [
      { a: 'if', if: { flag: 'cp', lt: 5 }, then: duo((r) => ({ a: 'say', who: 'garrick', text: 'Three. That\'s a broadside, on the right day. Aubrey — two men to the near wagon. The ' + r + ' drawn the eye off it.', wait: true }), 'runner\'s', 'runners have') },
      { a: 'fork', do: [{ a: 'npc.pose', id: 'rifle3', pose: 'stand' }, { a: 'npc.walk', id: 'rifle3', to: [NEAR[0] - 0.8, NEAR[1]], run: true }, 0.8, { a: 'npc.walk', id: 'rifle4', to: [NEAR[0] + 0.9, NEAR[1] + 0.3], run: true, wait: true, max: 90 }, 3, { a: 'npc.carry', id: 'rifle3', what: 'shell' }, { a: 'npc.carry', id: 'rifle4', what: 'shell' },
        { a: 'npc.walk', id: 'rifle3', to: [CART[0] - 1.6, CART[1] + 1.2], speed: 2.6 }, 1, { a: 'npc.walk', id: 'rifle4', to: [CART[0] - 1.9, CART[1] - 0.8], speed: 2.6, wait: true, max: 120 }, 1, { a: 'npc.carry', id: 'rifle3', what: null }, { a: 'npc.carry', id: 'rifle4', what: null }, { a: 'counter', id: 'shells', add: 2, max: 6 }, { a: 'flag.set', flag: 'c05_pair' }] },
      { a: 'prop.call', id: 'guns', method: 'aim', at: [88, -34], up: 14 },
      // it comes down the north road and stands over the rails, forty metres from the wagon; when the last shell is off the ground (or it has waited long enough) it walks its new round: over the rails, down to the crossroads, along the road between train and cart, and back
      { a: 'tripod.walk', id: 'lamplighter', path: [WATCH, [62, 57]], speed: 5, wait: true, max: 80 }, { a: 'tripod.eye', id: 'lamplighter', at: [88, -34] },
      { a: 'until', until: (D) => lifted(D) >= 4, max: 75 }, 6,
      { a: 'tripod.walk', id: 'lamplighter', path: [[88, 40], [88, -34], [40, -34]], speed: 3.6, wait: true, max: 120 }, 4,
      { a: 'if', if: { not: 'c05_dream' }, then: [{ a: 'tripod.walk', id: 'lamplighter', path: [[134, -34]], speed: 3.6, wait: true, max: 90 }, 4] },
      { a: 'if', if: { not: 'c05_dream' }, then: [{ a: 'tripod.walk', id: 'lamplighter', path: [[88, -34], [88, 57]], speed: 3.6, wait: true, max: 90 }] },
      { a: 'if', if: { not: 'c05_dream' }, then: [{ a: 'tripod.eye', id: 'lamplighter', off: true }, { a: 'tripod.walk', id: 'lamplighter', path: [[-16, 57], [-16, 129], [-112, 129]], speed: 4.2 }] }, // (after the dream it has somewhere else to be)
      { a: 'flag.set', flag: 'c05_passed' },
    ] },
    { id: 'tomasLamp', on: (D, R) => { const T = D.tripod('lamplighter'); return !!D.flags.c05_three && !D.flags.c05_four && !!T && Math.hypot(T.pos.x - R.player.pos.x, T.pos.z - R.player.pos.z) < 62 && carrying(D, R); }, do: [{ a: 'radio', lines: [['tomas', 'That\'s the Lamplighter over you. It isn\'t looking for you. Count its steps. I always count its steps.']] }] },
    { id: 'lampSees', on: (D, R) => !!D.flags.c05_three && !D.flags.c05_passed && lampSees(D, R), do: [{ a: 'warn', text: 'THE LAMPLIGHTER HAS SEEN YOU', t: 3 }, { a: 'tripod.horn', id: 'lamplighter', phrase: 'alert' }, { a: 'tripod.unleash', id: 'lamplighter', hunt: true }, { a: 'flag.set', flag: 'c05_passed' }] },

    // ---- six on the cart
    { id: 'six', on: { step: 1 }, do: [
      { a: 'until', until: 'c05_pair', max: 75 }, { a: 'counter', id: 'shells', value: 6, max: 6 },
      { a: 'npc.face', id: 'aubrey', at: 'host' }, { a: 'say', who: 'aubrey', text: 'He sleeps in his boots. I asked was he going somewhere. He said no, Corporal, that\'s what they\'re for.', wait: true }, 1.7,
      { a: 'npc.face', id: 'garrick', at: 'host' },
      { a: 'say', who: 'garrick', text: 'Six. Aubrey, signal the Linnet: she has teeth.', wait: true },
      { a: 'prop.call', id: 'mast', method: 'launch', args: ['green'] }, { a: 'sound.sting', kind: 'hope', vol: 0.7 }, { a: 'env', exposure: 1.12, t: 1.5 }, 3, { a: 'env', exposure: 1, t: 5 },
      { a: 'radio', lines: [['linnet', 'HMS Linnet to the Kessler battery. Received with thanks. The Friends have voted to name them after the tea ladies. Out.']], wait: true },
      { a: 'say', who: 'garrick', text: 'A museum ship. Seventy years old, crewed by the committee that polished her. And she\'s the only navy on this coast.', wait: true },
      { a: 'say', who: 'garrick', text: 'Come over here. I want to show you why I\'m not getting on that ship.', wait: true }, 2, /* (long enough for his panel to be off the screen before the picture has a line of its own) */
      { a: 'counter', id: 'shells', off: true },
      { a: 'npc.walk', id: 'garrick', to: [137.5, -94.5], speed: 1.7 }, 1.5, { a: 'npc.walk', id: 'aubrey', to: [134, -99.5], speed: 1.6 },
      { a: 'flag.set', flag: 'c05_show' },
    ] },
    // CUT 1 — "The dream" (35 s)
    { id: 'dream', on: { all: ['c05_show', { enter: [136, -96, 9] }] }, do: [
      { a: 'cutscene', id: 'dream', max: 44, freeze: true, hidePlayer: true, face: WRECK, do: [
        { a: 'npc.place', id: 'garrick', at: [143.2, -97], yaw: 90 }, { a: 'npc.place', id: 'aubrey', at: [137.6, -94.6], yaw: 60 }, { a: 'npc.pose', id: 'aubrey', pose: 'stand' },
        { a: 'npc.place', id: 'rifle5', at: [143.6, -105.4], yaw: 60 }, { a: 'npc.place', id: 'rifle6', at: [153.4, -108], yaw: 330 }, { a: 'npc.pose', id: 'rifle6', pose: 'stand' },
        // two on the ladders (they are held where they stand by the same hand that lifts people into baskets; the shot does not show it)
        { a: 'npc', id: 'ladder1', at: [143.8, -99.3], exact: true, weapon: 'carbine', yaw: 85, tint: 'green' }, { a: 'npc', id: 'ladder2', at: [151.6, -105.2], exact: true, weapon: 'carbine', yaw: 200, tint: 'green' },
        { a: 'tripod.lift', id: 'lamplighter', npc: 'ladder1', at: [143.3, 1.5, -99.35], hold: 60, dur: 0.02 }, { a: 'tripod.lift', id: 'lamplighter', npc: 'ladder2', at: [151.9, 1.7, -105.1], hold: 60, dur: 0.02 },
        { a: 'sound.duck', t: 30, depth: 0.5 }, { a: 'env', exposure: 1.35, t: 0.1 },
        // 1.1 (8 s) low, tracking along the fallen leg to the hood
        { a: 'cam.cut', pos: [139, 0.8, -114], look: [148, 1.8, -103], fov: 44 }, { a: 'cam.shake', hand: 0.4 },
        { a: 'cam.move', pos: [144.6, 1.2, -112.6], look: [149, 2.4, -102.4], fov: 46, t: 8, ease: 'io' }, 1.2,
        { a: 'caption', text: 'The only one anybody ever killed.', t: 5.2 }, 6.8,
        // 1.2 (10 s) Garrick, small against it, one hand flat on the hull
        { a: 'cam.cut', pos: [134.4, 1.3, -90.6], look: [146, 2.9, -97.6], fov: 38 }, { a: 'npc.face', id: 'garrick', at: WRECK },
        { a: 'cam.move', pos: [136, 1.4, -91.8], t: 10, ease: 'lin' }, 0.8,
        { a: 'sound.artillery', at: [-300, 400], vol: 0.35 }, 1.4,
        { a: 'caption', who: 'garrick', text: 'We\'re beat. Say it. The sooner it\'s said the sooner we can start.', t: 6.4 }, 7.8,
        // 1.3 (9 s) orbit: men at the hull, a lamp inside the hood
        { a: 'cam.cut', pos: [152.6, 1.6, -112.5], look: [149, 2.4, -102], fov: 48 }, { a: 'cam.orbit', around: [149.2, 2.7, -102], r: 11, h: -1.1, h1: -1.5, from: 162, to: 206, t: 9, ease: 'io' }, 0.6,
        { a: 'caption', who: 'garrick', text: 'There\'s a seat in there. Not shaped for us. But a seat\'s a seat. And a thing that\'s driven can be driven.', t: 7.6 }, 8.4,
        // 1.4 (8 s) close on Aubrey, who is looking at the ground
        { a: 'cam.cut', pos: [135.4, 1.5, -92.9], look: [137.9, 1.5, -94.8], fov: 34 }, { a: 'npc.face', id: 'aubrey', at: [137.4, -92] }, { a: 'cam.push', by: 0.5, t: 8, ease: 'lin' }, 0.7,
        { a: 'caption', who: 'garrick', text: 'Boats are for people who mean to be somewhere else. I mean to be forty feet tall.', t: 6.6 }, 7.3,
        { a: 'despawn', id: 'ladder1' }, { a: 'despawn', id: 'ladder2' }, { a: 'env', exposure: 1, t: 2 },
        { a: 'tripod.place', id: 'lamplighter', at: [40, -34], yaw: 90 },
      ] },
      { a: 'flag.set', flag: 'c05_dream' }, { a: 'flag.set', flag: 'c05_passed' }, { a: 'checkpoint', n: 6, toast: false }, { a: 'npc.face', id: 'aubrey', at: 'host' },
      // the way out (story editor's note): the flare was seen. It walks off its round, past the Battery without a look, the way the green light went
      { a: 'tripod.eye', id: 'lamplighter', at: [230, -60] }, { a: 'fork', do: [{ a: 'tripod.walk', id: 'lamplighter', path: [[88, -34], [150, -34]], speed: 5 }] }, 1.2,
      { a: 'say', who: 'aubrey', text: 'He\'s missing one part. He calls it the heart. We\'ve no idea where you get one. …Twenty places. Tell your quartermaster it\'s dawn, the fifty-fifth.', wait: true },
      { a: 'objective', title: 'GO HOME', text: 'The Marlow Line stairwell, behind the Battery.' }, 0.6,
      { a: 'nudge', to: 'lamplighter', t: 2 }, { a: 'say', who: 'tomas', text: 'Listen to it walk. That isn\'t its round. …That\'s the harbour road.', wait: true },
    ] },
    // a retry after the six were on the cart: straight to the fallen machine
    { id: 'showCp', on: { step: 1 }, if: { flag: 'cp', gte: 5 }, retry: false, do: [{ a: 'flag.set', flag: 'c05_pair' }] },
  ],
};

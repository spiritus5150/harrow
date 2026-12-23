// c12 — THE HARROW (Act IV, Day 77). Bible: BIBLE.md lines 1183–1242 (spec; 1231–1240 is the hub scene THE LAST PEN, in
// ../hub.js as HUB_SCENES `last_pen`). The shelter afterwards is the Office.
// Level `longacre` (north to south: suburb, the canal with one bridge and a lock gate, 80 m of open allotments, the
// embankment and its foot tunnel). Sky ember, turning to storm at the canal.
// THE RUN. Five machines abreast (director `line`, 0.8 m/s, never stopping) from 120 m north of the start to forty metres
// short of the embankment: that is the mission's clock, and it is in view behind you the whole way. The column (the
// Burrow and the Battery, as many as the save has) walks behind Odile at a pace set by what is on its back: 75 % with all
// three stretcher cases, 8 % back for each one a runner takes. The rays reach its tail first. The runner has one back:
// a person (40 kg) or a sack (12 kg, +1.5 days at the other end), set down and gone back for as often as the line allows.
// WHO DECIDES WHAT: c12_sim.js (host only, four times a second) keeps the book and emits `c12_*` events; every beat below
// that is `on: { event }` is one of those, and everything a guest must see is an ordinary action here.
// Checkpoints: 1 at control, 2 when the head passes the second side street, 3 at the rise, 4 across the canal (each
// remembers who is left, what is carried, which way was taken and where the line had got to).
// Flags read: thresher (NOTE: the line is five Pyres; see DIRREQ), vargas (which stretcher case), souls, battery, saved.
// Flags set (at the count in the tunnel, once): souls, battery, c12pct, rations (+1.5 a sack), c12_out / c12_in (Odile's
// two numbers). Pages: P42 on the handcart at the rise, P43 behind the sandbags, P44 in the lee of an allotment shed.
// Co-op (bible line 1228): two backs; on the open ground the column goes only when BOTH are in front of it.
import { MISSION_META } from '../hub.js';
import { G, WPS, CPS, STRETCHERS, SACKS, REAVERS, VIGIL_PTS, BELL_E, BELL_W, begin } from './c12_sim.js';
import './c12_fx.js'; // the city that comes down (`c12.city`, `c12.spire`, `c12.bar`, `c12.mask`)

const ev = (name) => ({ event: 'c12_' + name });
const on = (name, acts, more) => ({ id: 'c12_' + name, on: ev(name), once: false, cooldown: 0, do: acts, ...(more || {}) });
const once = (name, acts) => ({ id: 'c12_' + name, on: ev(name), do: acts });
const PACE = [0.75, 0.83, 0.91, 0.99].map((k) => Math.round(k * G.VF * 1000) / 1000), LINE_TO = [0, G.LINE_Z1], H = ['harrow#0', 'harrow#1', 'harrow#2', 'harrow#3', 'harrow#4'], HX = [-100, -50, 0, 50, 100];
const WIRE = (text) => [{ a: 'say', who: 'wren', text, if: { flag: 'saved', ne: 'halloran' } }, { a: 'say', who: 'halloran', text, if: { flag: 'saved', eq: 'halloran' } }];
const NAMES = { st1: 'Mr Okonjo', st2v: 'Mr Varga', st2l: 'Mrs Leary', st3: 'Rifleman Tate' }, TAGS = { st1: 'MR OKONJO, PIANO TUNER', st2v: 'MR VARGA', st2l: 'MRS LEARY, HIP', st3: 'RIFLEMAN TATE, BURNT LEGS' };
const BEAR = { st1: 'bear1', st2: 'bear2', st3: 'bear3' }, MUSTER = { st1: [-1.6, 240.5], st2: [0.6, 239], st3: [2.8, 240.5] }, SACK_AT = [[-3.4, 243], [-2.6, 243.9], [-3.9, 244.2], [-2.9, 245], [-4.1, 245.4], [-3.3, 246]];
// one stretcher case on the ground, named (the second is a Varga if the Vargas were taken in)
const stLoad = (id, at, on) => (id === 'st2' ? [{ a: 'load', id, kind: 'person', w: 40, at, on, label: TAGS.st2v, if: 'vargas' }, { a: 'load', id, kind: 'person', w: 40, at, on, label: TAGS.st2l, if: { not: 'vargas' } }] : [{ a: 'load', id, kind: 'person', w: 40, at, on, label: TAGS[id] }]);
const stToast = (id, a, b) => (id === 'st2' ? [{ a: 'toast', text: a + NAMES.st2v + b, if: 'vargas' }, { a: 'toast', text: a + NAMES.st2l + b, if: { not: 'vargas' } }] : [{ a: 'toast', text: a + NAMES[id] + b }]);
const gone = (D, id) => !!D.c12 && D.c12.st[id] === 'lost'; // (left in the road: c12_sim's own book of them, which a checkpoint keeps)
// the line's rays: down, on the ground forty metres in front of each machine, for as long as it walks
const RAYS = H.map((id) => ({ a: 'tripod.fire', id, at: { of: id, dz: -G.KILL + 4 }, t: 900, charge: 2.5, sweep: 30 }));
const LODS = [2, 1, 'auto', 1, 2].map((lod, i) => ({ a: 'tripod.lod', id: H[i], lod }));
// the line itself: Pyres, the Salter in the centre (the glowing one: its own shape, a quarter taller), and the Thresher on the west flank if c11 left it alive
const HARROW = (alive) => ({ a: 'line', id: 'harrow', n: 5, from: 'c12_lf', to: LINE_TO, gap: 50, speed: G.SPEED, kill: G.KILL, raze: true, caste: 'pyre', bosses: [alive ? 'colossus' : true, true, 'stormwalker', true, true], /* (`true`: a Pyre a third again the size. They are looked at from a hundred metres off: at the common size they were toys between the houses) */ margin: 30, dps: 50, if: alive ? { flag: 'thresher', eq: 'alive' } : { flag: 'thresher', ne: 'alive' } });
const LINE = [{ a: 'c12.city' }, HARROW(true), HARROW(false), ...LODS, ...RAYS];

// ---------------------------------------------------------------- everything that stands in the road when a try begins
// (the same list for a first try and for a checkpoint: `c12_n`, `c12_stN`, `c12_loose`, the mark `c12_at` say what is left)
const CROWDS = []; for (let n = 1; n <= 80; n++) CROWDS.push({ a: 'crowd', id: 'col', n, at: 'c12_at', form: 'rows', cols: 3, gap: 1.05, yaw: 180, seed: 77, if: { flag: 'c12_n', eq: n } });
const SETUP = [
  { a: 'mark', id: 'c12_lf', at: 'c12_tmp' },
  ...[1, 2, 3, 4].map((k) => ({ a: 'mark', id: 'c12_at', at: CPS[k].at, if: k === 1 ? { flag: 'cp', lt: 2 } : { flag: 'cp', eq: k } })),
  ...CROWDS,
  { a: 'npc', id: 'odile', name: 'ODILE', tint: 'grey', at: { of: 'c12_at', dz: -2.5 }, yaw: 180 },
  { a: 'npc', id: 'aubrey', name: 'CPL AUBREY', tint: 'green', weapon: 'hunting_rifle', at: [-5, G.MOUTH + 3], yaw: 0, if: { flag: 'cp', gte: 2 } }, { a: 'npc', id: 'aubrey', name: 'CPL AUBREY', tint: 'green', weapon: 'hunting_rifle', at: [4.2, 236], yaw: 180, if: { flag: 'cp', lt: 2 } },
  ...[1, 2, 3].map((i) => ({ a: 'npc', id: 'bear' + i, tint: i === 3 ? 'green' : 'brown', at: { of: 'c12_at', dx: (i - 2) * 1.6, dz: -5 - i * 0.4 }, yaw: 180 })),
  ...[1, 2, 3].map((i) => ({ a: 'npc.follow', id: 'bear' + i, who: 'odile', dist: 3 + i * 1.2, side: (i - 2) * 1.3 })),
  { a: 'crowd.follow', id: 'col', who: 'odile', gap: 0.85 }, /* (close up: a long tail kept the line a hundred metres from whoever led) */
  // the loads: on a first try all nine lie at the muster; from a checkpoint the stretchers are on the column's back and whatever sacks were loose are beside you
  ...STRETCHERS.flatMap((id) => stLoad(id, MUSTER[id]).map((a) => ({ ...a, if: a.if ? [{ flag: 'cp', lt: 2 }, a.if] : { flag: 'cp', lt: 2 } }))),
  ...STRETCHERS.flatMap((id) => [...stLoad(id, BEAR[id], BEAR[id]), { a: 'npc.carry', id: BEAR[id], what: 'stretcher' }].map((a) => ({ ...a, if: a.if ? [{ flag: 'c12_' + id, eq: 'col' }, a.if] : { flag: 'c12_' + id, eq: 'col' } }))),
  ...SACKS.map((id, i) => ({ a: 'load', id, kind: 'sack', w: 12, label: 'Sack of food', at: SACK_AT[i], if: { flag: 'cp', lt: 2 } })),
  ...SACKS.slice(0, 4).map((id, i) => ({ a: 'load', id, kind: 'sack', w: 12, label: 'Sack of food', at: { of: 'c12_at', dx: 2.4 + (i % 2) * 0.8, dz: -3 - i * 0.7 }, if: [{ flag: 'cp', gte: 2 }, { flag: 'c12_loose', gte: i + 1 }] })),
  // the Reavers on the bridge (gone once the canal is behind you)
  ...[[0, 52.2], [-3.3, 52.1], [3.3, 52.1], [-5.2, 49.5], [5.2, 49.5], [0.8, 46.5]].map(([x, z], i) => ({ a: 'npc', id: REAVERS[i], tint: 'red', weapon: i % 2 ? 'shotgun' : 'hunting_rifle', at: [x, z], yaw: 0, if: { flag: 'cp', lt: 4 } })),
  { a: 'c12.bar', open: 0, if: { flag: 'cp', lt: 4 } },
  // the pages
  { a: 'loot', at: [4.4, 70.4], kind: 'body', items: [{ id: 'note', n: 1 }] }, { a: 'loot', at: [-4.6, 51.2], kind: 'body', items: [{ id: 'note', n: 1 }] }, { a: 'loot', at: [-26.4, -17.6], kind: 'body', items: [{ id: 'note', n: 1 }] },
  { a: 'prop.spawn', id: 'rockets', kind: 'signalTower', at: [7.5, G.MOUTH + 5.5], yaw: 0, collide: false },
  { a: 'budget', machines: 3, crowd: 120 },
  { a: 'counter', id: 'col', label: 'The column', value: 0 }, { a: 'counter', id: 'sk', label: 'Sacks', value: 0, max: 6 },
];
const HUD = [{ a: 'call', fn: (D) => { const S = D.c12, c = D.x.counters.col; if (S && c) c.v = S.alive ?? S.n0; } }, { a: 'counter', id: 'col', add: 0 }]; // (the host puts the number in; the counter action carries it to a guest)

// ---------------------------------------------------------------- CUT 1 — "From in front" (30 s)
const CUT1 = { a: 'cutscene', id: 'c12_front', max: 36, face: [0, 200], do: [
  { a: 'fade', to: 'black', t: 0 }, { a: 'env', mood: 'ember', dread: 0.5, t: 0 },
  ...LINE,
  { a: 'crowd', id: 'out', n: 14, at: [15, 251], r: 1.6, seed: 5 }, { a: 'crowd.walk', id: 'out', path: [[14, 245], [5, 241]], w: 2.2, speed: 1.2, stagger: 5, then: 'vanish' },
  // 1.1 (8 s) the culvert mouth; people coming out into red light with bundles
  { a: 'cam.cut', pos: [7.5, 1.5, 238.5], look: [14.6, 1.3, 248], fov: 40 }, { a: 'cam.shake', hand: 0.5 }, { a: 'fade', to: 'clear', t: 1.4 }, { a: 'sound.sting', kind: 'dread', vol: 0.7 },
  { a: 'caption', text: 'Day 77. The north road.', type: true, t: 4.5 }, { a: 'cam.move', pos: [6.2, 1.9, 236.5], look: [14, 1.5, 248], t: 8, ease: 'io', wait: true },
  // 1.2 (12 s) slow crane up over the culvert bank to the skyline: the roofs of the city, street behind street, and over them five of them
  { a: 'cam.cut', pos: [-5, 2.4, 241], look: [-3, 8, 300], fov: 46 }, { a: 'cam.shake', hand: 0.25 }, { a: 'sound.hornChorus', n: 5, spread: 2.5 },
  { a: 'caption', text: 'Not hunting. Not looking. Drawn across the country like a rake.', t: 7 },
  { a: 'cam.move', pos: [-5, 20, 247], look: [0, 12, 372], fov: 50, t: 12, ease: 'io', wait: true }, 2.5, /* (and it holds there) */
  // 1.3 (10 s) long lens: the spire in front of the centre machine leans, and goes. The machine does not break step
  { a: 'cam.cut', pos: [-3, 19, 236], look: [1, 21, 322], fov: 25 }, { a: 'cam.move', pos: [-3, 20, 236], look: [0, 19, 322], fov: 23, t: 10, ease: 'io' }, { a: 'cam.shake', hand: 0.15 },
  1.2, { a: 'c12.spire' }, 2, { a: 'caption', text: 'They do not hurry.', t: 5 }, 6.8,
] };

// ---------------------------------------------------------------- beats
const script = [
  // the campaign flags this mission owns have a value from the first second (a walk-through that ends the raid by force reads them)
  { id: 'c12_defaults', on: 'start', do: [{ a: 'flag.set', flag: 'c12pct', value: 100, save: true, if: { not: 'c12pct' } }] },
  { id: 'c12_open', on: 'start', do: [
    { a: 'fade', to: 'black', t: 0 }, { a: 'call', fn: (D, R) => begin(D, R) }, ...SETUP, { a: 'flag.set', flag: 'c12_fresh', if: { flag: 'cp', lt: 2 } },
    { a: 'if', if: { flag: 'cp', lt: 1 }, then: [CUT1,
      { a: 'call', fn: (D) => { for (let i = 0; i < 5; i++) { const T = D.tripod('harrow#' + i); if (T && T.pos.z > G.LINE_Z0 - 25.5) T.pos.z = G.LINE_Z0 - 26; } } }, /* (a skipped cutscene ends where a watched one does) */
      { a: 'checkpoint', n: 1, toast: false }], else: [
      ...LINE,
      { a: 'call', fn: (D, R) => { if (!D.c12) return; /* (a guest: the host sends it every house that is down) */ const W = R.world, fz = D.c12.fz; for (const B of W.buildings) if (!B.razed && B.z > fz + 4 && Math.abs(B.x) < 130 && R.canRaze(B)) R.razeBuilding(B, null, false, true); } }, /* (what the line had already passed is down) */
      { a: 'segment', at: { of: 'c12_at', dx: 2.2, dz: -1 }, yaw: 180, title: 'THE HARROW', sub: 'Day 77. The north road.', t: 2.2, wait: true },
      { a: 'env', mood: 'storm', rain: 0.5, t: 0, if: { flag: 'cp', gte: 4 } }, { a: 'flag.set', flag: 'c12_toll', value: 'done', if: { flag: 'cp', gte: 4 } },
    ] },
    ...HUD, { a: 'flag.set', flag: 'c12_go' },
    { a: 'objective', title: 'THE HARROW', text: 'South. Keep them in the road.', if: 'c12_fresh' },
    { a: 'nudge', to: 'st2', t: 2.2, if: 'c12_fresh' }, { a: 'sound.drone', level: 0.35, if: { flag: 'cp', lt: 4 } }, { a: 'sound.drone', level: 0.7, if: { flag: 'cp', gte: 4 } },
  ] },
  // (these belong to the first try: a retry has heard them. One at a time: the two voices, then the rule, before the column goes)
  { id: 'c12_said', on: 'c12_go', if: 'c12_fresh', do: [
    3.4, { a: 'warn', text: 'TAKE A STRETCHER: THEY WALK FASTER. OR A SACK: MORE FOOD', t: 6 }, 1.5, /* (after the title has gone) */
    { a: 'say', who: 'aubrey', text: 'South. Keep them in the road. I\'ll put a rocket up at the tunnel when it\'s clear. Sorry about the weight.', wait: true },
    { a: 'say', who: 'odile', text: 'Six in ten of us through that tunnel and we\'re still a shelter. I\'d like better.' },
  ] },
  on('near1', [{ a: 'sound.drone', level: 0.5 }]), on('near2', [{ a: 'sound.drone', level: 0.7 }]), on('near3', [{ a: 'sound.drone', level: 0.95 }]), /* (one continuous sound, and it only ever gets louder) */
  once('depart', [{ a: 'npc.walk', id: 'aubrey', to: [-5, G.MOUTH + 3], run: true, max: 400 }, { a: 'toast', text: 'What is left in the road stays in the road.' }]),
  { id: 'c12_street1', on: { flag: 'harrow_front', gte: 0.095 }, do: [{ a: 'sound.sting', kind: 'impact', vol: 0.8 }, { a: 'shake', amp: 0.3, rumble: 1.5 }, { a: 'nudge', to: 'harrow#2', t: 2.5, k: 1.4 }] }, /* [T: 100 m] behind: the first street comes down, house by house */
  // ---- the pace, the counters, the warnings
  // (what is said about the pace: once for each, the name of the one who has been taken off the column, and that it is slow again if it gets all three back. The rest is in how they walk. The first pace of a try is not news)
  on('pace0', [{ a: 'toast', text: 'All three are on their backs again. They slow.', if: 'c12_go2' }]), ...[0, 1, 2, 3].map((k) => on('pace' + k, [{ a: 'flag.set', flag: 'c12_go2' }], { id: 'c12_pg' + k })),
  ...STRETCHERS.map((id) => ({ id: 'c12_name_' + id, on: { event: 'lift:' + id }, do: stToast(id, '', ' is off their backs. They walk faster.') })),
  on('count', HUD), ...[0, 1, 2, 3, 4, 5, 6].map((k) => on('sk' + k, [{ a: 'counter', id: 'sk', value: k, max: 6 }])),
  on('tail_near', [{ a: 'warn', text: 'THE RAYS ARE NEARLY ON THE LAST OF THEM', t: 3 }]), on('tail_in', [{ a: 'warn', text: 'THE RAYS ARE IN THE COLUMN', t: 3 }, { a: 'sound.sting', kind: 'loss', vol: 0.5 }]),
  on('thin', [{ a: 'warn', text: '{c12_alive_now} LEFT. FEWER THAN {c12_need} AND IT IS OVER', t: 5 }]),
  once('first', [{ a: 'sound.crowdPanic', level: 0.5, at: 'col' }, 6, { a: 'sound.crowdPanic', level: 0 }]),
  // ---- the leader's orders: one beat for each waypoint at each pace, and the two ways of stopping
  ...WPS.flatMap((w) => PACE.map((sp, k) => on('go_' + w.id + '_' + k, [{ a: 'npc.pose', id: 'odile', pose: 'stand' }, { a: 'npc.walk', id: 'odile', to: w.at, speed: sp * (w.fast || 1), max: 900 }]))),
  on('stop', [{ a: 'npc.stop', id: 'odile' }]), on('down', [{ a: 'npc.stop', id: 'odile' }, { a: 'npc.pose', id: 'odile', pose: 'crouch' }]),
  // ---- stretchers and sacks changing hands
  ...STRETCHERS.flatMap((id) => [
    on('take_' + id, [...stLoad(id, BEAR[id], BEAR[id]), { a: 'npc.carry', id: BEAR[id], what: 'stretcher' }]), /* (onto a bearer's shoulders; a runner lifts it straight off them: "CARRY THEM" follows the bearer) */
    once('lost_' + id, [{ a: 'load.remove', id }, ...stToast(id, '', ' was left in the road.'), { a: 'sound.sting', kind: 'loss', vol: 0.8 }]),
    once('thru_' + id, [{ a: 'load.remove', id }, ...stToast(id, '', ' is through.'), { a: 'sound.sting', kind: 'hope', vol: 0.5 }]),
  ]),
  ...SACKS.flatMap((id) => [once('col_' + id, [{ a: 'load.remove', id }]), once('lost_' + id, [{ a: 'load.remove', id }]), once('thru_' + id, [{ a: 'load.remove', id }, { a: 'toast', text: 'A sack is through. A day and a half.', if: { not: 'c12_sk1' } }, { a: 'flag.set', flag: 'c12_sk1' }])]), /* (what a sack is worth is said for the first; the counter has the rest) */
  // ---- checkpoints
  ...[2, 3, 4].map((n) => once('cp' + n, [{ a: 'checkpoint', n }])),
  // ---- [T: the rise before the canal] look back, once
  { id: 'c12_rise', on: ev('rise'), if: { flag: 'cp', lt: 4 }, do: [ /* (c12_sim says it when the first runner tops the rise, thirty metres before the barricade can speak) */
    { a: 'caption', text: 'Look back, once.', t: 4 }, { a: 'flag.set', flag: 'c12_risen' },
  ] },
  { id: 'c12_look', on: ['c12_risen', { look: 'harrow#2', up: 12, t: 1.6, cone: 24, within: 600 }], do: [ /* (held near the middle of the screen for a moment and a half: the whole line, and what is left of the street) */
    { a: 'if', if: { flag: 'cp', lt: 4 }, then: [{ a: 'flag.set', flag: 'c12_looked' },{ a: 'sound.duck', t: 4, depth: 0.7 }, { a: 'sound.sting', kind: 'reveal', vol: 0.9 }, { a: 'env', mood: 'storm', dread: 0.8, t: 7 }, { a: 'battle', dir: 0, arc: 150, intensity: 0.9, color: [1, 0.5, 0.2] },
      // and what the looking finds: the road they were on three minutes ago, from the ground, as it gets there. (A column that is well led never has the line nearer than a hundred and forty metres, and it stayed a row of toys: this is how big they are. Five seconds; the line walks four metres of them, the book is shut while it lasts)
      { a: 'cutscene', id: 'c12_behind', max: 8, do: [
        { a: 'cam.cut', pos: { of: 'harrow#2', dx: -3, dy: -20.6, dz: -60 }, look: { of: 'harrow#2', dy: -13 }, fov: 42 }, { a: 'cam.shake', hand: 1.2, kick: 0.3 }, { a: 'cam.move', look: { of: 'harrow#2', dy: -6 }, fov: 38, t: 3.4, ease: 'io' }, 1.5, { a: 'cam.shake', kick: 0.35 }, { a: 'tripod.horn', id: 'harrow#2', phrase: 'horn' }, 1.5, { a: 'cam.shake', kick: 0.35 }, 2.2,
      ] }] },
  ] },
  // ---- [T: the canal bridge] the barricade. Six Reavers, rifles on the parapet
  once('toll', [
    { a: 'say', who: 'reaver', text: 'Toll. The sacks. All of them. Or swim, and the weed\'s hungry.' },
    { a: 'choice', id: 'c12_toll', save: false, def: 2, prompt: 'The canal bridge. Six Reavers behind the sandbags.\nThe line does not wait.', options: [
      { id: 'pay', text: 'Pay them: two sacks', hint: 'Three days of food.', if: 'c12_canpay' },
      { id: 'fight', text: 'Fight for the bridge', hint: 'The Battery will fire with you.' },
      { id: 'lock', text: 'The lock gate, sixty metres east', hint: 'Single file. The line gains.' } ] },
  ]),
  once('paid', [{ a: 'say', who: 'reaver', text: 'Two\'ll do. Go on. …Go ON, it\'s COMING.' }, { a: 'c12.bar', open: 1 }, { a: 'npc.walk', id: 'rv1', to: [-4.4, 50.6], speed: 2.4 }, { a: 'npc.wave', id: 'rv3', t: 4 }]),
  once('lockway', [{ a: 'toast', text: 'The lock gate: east along the bank. One at a time.' }]),
  once('fight', [{ a: 'banner', title: 'THE BRIDGE', sub: 'Three down and they will break', bad: true }, { a: 'noise', at: 'barricade', r: 160, strength: 1 }, ...REAVERS.map((id) => ({ a: 'npc.pose', id, pose: 'crouch' })), { a: 'alien.walk', id: 'vigil', to: [6, 58], speed: 7 }]),
  once('fwarn', [{ a: 'warn', text: 'THEY ARE SHOOTING DOWN THE ROAD — GET DOWN OR GET OUT OF IT', t: 3.5 }]),
  on('shot_a', [{ a: 'sound', name: 'rifle_shot', at: 'barricade', max: 260, vol: 0.9 }, 0.35, { a: 'sound', name: 'rifle_shot', at: 'odile', max: 260, vol: 0.8, rate: 0.92 }]),
  on('shot_b', [{ a: 'sound', name: 'shotgun_shot', at: 'barricade', max: 240, vol: 0.9 }, 0.5, { a: 'sound', name: 'rifle_shot', at: 'odile', max: 260, vol: 0.8, rate: 1.05 }]),
  ...REAVERS.map((id) => once('rvdie_' + id, [{ a: 'npc.die', id }])),
  once('break', [{ a: 'toast', text: 'The Reavers break.' }, { a: 'c12.bar', open: 1 },...REAVERS.map((id) => ({ a: 'npc.walk', id, to: [-66, 30], run: true })), 9, ...REAVERS.map((id) => ({ a: 'despawn', id }))]),
  once('rvflee', [{ a: 'c12.bar', open: 1 }, ...REAVERS.map((id) => ({ a: 'npc.walk', id, to: [-70, 20], run: true })), 10, ...REAVERS.map((id) => ({ a: 'despawn', id }))]),
  // ---- [T: across] rain. The allotments. The bell, ahead, in the smoke
  once('across', [
    { a: 'env', mood: 'storm', rain: 0.6, dread: 0.85, t: 8 },
    { a: 'tripod', id: 'bellman', nemesis: 'bellman', at: BELL_E, yaw: -90, force: true }, { a: 'alien', id: 'vigil', kind: 'vigil', at: VIGIL_PTS[0], if: (D) => !D.actors.vigil },
    { a: 'warn', text: 'LEAD FROM THE FRONT. CROUCH, AND THEY GET DOWN', t: 5 }, { a: 'c12.mask' },
    ...WIRE('The gatherers work in front of the line. It drives. They pick up what runs. That\'s why it\'s slow. It\'s beaters, for grouse.').map((q) => ({ ...q, wait: true })),
    { a: 'say', who: 'aubrey', text: 'Smoke\'s your friend here, God help us. The flyer can\'t see through it. Masks on, and keep to the edge of it.' },
  ]),
  once('bridgedown', [{ a: 'explode', at: [0, 3, 44], size: 2.6 }, { a: 'smoke', at: [0, 44], t: 90, size: 2 }, { a: 'shake', amp: 0.4, rumble: 1.2 }, 0.5, { a: 'explode', at: [-4, 1, 40], size: 1.8 }, { a: 'fire', at: [0, 41], t: 120 }]), /* the canal bridge goes, behind them */
  once('holdhint', [{ a: 'toast', text: 'They are waiting for you to lead.' }]),
  on('bell_w', [{ a: 'tripod.walk', id: 'bellman', to: BELL_W, speed: 4.6, turn: 1.2 }]), on('bell_e', [{ a: 'tripod.walk', id: 'bellman', to: BELL_E, speed: 4.6, turn: 1.2 }]),
  on('bell_warn', [{ a: 'warn', text: 'THE BELLMAN IS CROSSING — DOWN', t: 3 }]),
  on('bell_take', [{ a: 'tripod.lift', id: 'bellman', crowd: 'col', n: 2, every: 1.3, dur: 2.4, sel: { near: 'bellman', r: 18 } }, { a: 'sound.sting', kind: 'loss', vol: 0.7 }]),
  ...VIGIL_PTS.map((pt, i) => on('vig_' + i, [{ a: 'alien.walk', id: 'vigil', to: pt, speed: 5.5 }])),
  on('vig_warn', [{ a: 'warn', text: 'THE FLYER\'S LIGHT IS ON THEM — DOWN, OR INTO THE SMOKE', t: 3 }, { a: 'sound', name: 'whine', at: 'vigil', max: 260, vol: 0.9 }]),
  on('strike', [{ a: 'mark', id: 'c12_hit', at: 'c12_tmp' }, { a: 'tripod.cease', id: 'harrow#2' }, { a: 'tripod.fire', id: 'harrow#2', at: 'c12_hit', charge: 0.8, t: 1.8, sweep: 5 }, { a: 'sound.sting', kind: 'loss', vol: 0.6 }]), /* (the ray is the picture; c12_sim takes the three it found, and hurts a runner standing with them) */
  on('canister', [{ a: 'mark', id: 'c12_can', at: 'c12_tmp2' }, { a: 'sound', name: 'whine', at: 'c12_can', max: 200, vol: 0.7 }, 1.6, { a: 'pall', at: 'c12_can' }]),
  // ---- [T: 20 m from the embankment] a signal rocket goes up from the embankment: white
  once('rocket', [{ a: 'prop.call', id: 'rockets', method: 'launch', args: ['white'] }, { a: 'env', exposure: 1.12, t: 1.5 }, { a: 'say', who: 'aubrey', text: 'Tunnel\'s clear. Run them in.' }, 4, { a: 'env', exposure: 1, t: 5 }]),
  once('in', [{ a: 'npc.walk', id: 'odile', to: [3.9, G.MOUTH + 1.6], speed: 2.2 }, { a: 'npc.face', id: 'odile', at: [0, G.MOUTH + 6] }, ...[1, 2, 3].map((i) => ({ a: 'npc.walk', id: 'bear' + i, to: [(i - 2) * 1.2, -96 - i], speed: 2.4, max: 200 })),
    { a: 'crowd.run', id: 'col', path: [[0, G.MOUTH + 1.5], [0, -84]], w: 1.7, speed: 2.9, then: 'stand' }, { a: 'sound.crowdMurmur', level: 0.4, at: 'tunnel' }]),
  on('queue', [{ a: 'crowd.queue', id: 'col', at: [0, -88], yaw: 0, cols: 7, gap: 1.05, speed: 1.6, sel: { near: [0, -84], r: 2.6 } }]),
  // ---- the count
  once('coldone', [{ a: 'sound.crowdMurmur', level: 0 }, ...HUD, { a: 'flag.set', flag: 'c12_run' }, { a: 'npc.walk', id: 'aubrey', to: [-2.6, -92], speed: 2.4, max: 200 }]),
  ...RAYS.map((r, i) => on('ray' + i, [r])),
  // [T: the foot tunnel] the player goes last. At the embankment the line stops. All five. They do not cross
  { id: 'c12_halt', on: ev('halt'), do: [
    { a: 'sound.duck', t: 9, depth: 0.8 }, { a: 'tripod.horn', id: 'harrow#2', phrase: 'long', fall: true }, { a: 'nudge', to: 'harrow#2', t: 3, k: 1.5 },
    10, ...H.map((id) => ({ a: 'tripod.cease', id })), ...H.map((id, i) => ({ a: 'tripod.walk', id, to: [HX[i] + 330, G.LINE_Z1 + 2], speed: 3.2, turn: 0.45 })), { a: 'sound.hornChorus', n: 5, spread: 1.2 }, 5,
    { a: 'flag.set', flag: 'c12_turned' },
  ] },
  { id: 'c12_tally', on: 'c12_last', do: [
    { a: 'npc.walk', id: 'odile', to: [1.4, -60], speed: 1.6 }, { a: 'until', until: 'c12_turned', max: 150 }, 1.5,
    // the names before the numbers: whoever was left in the road, one at a time; or that nobody on a stretcher was
    { a: 'say', who: 'odile', text: 'All three stretchers. I\'d written them off. I\'ll have to rub it out.', if: (D) => !STRETCHERS.some((id) => gone(D, id)), wait: true },
    { a: 'say', who: 'odile', text: 'Names first. Then the number.', if: (D) => STRETCHERS.some((id) => gone(D, id)), wait: true },
    { a: 'say', who: 'odile', text: NAMES.st1 + '.', if: (D) => gone(D, 'st1'), wait: true },
    { a: 'say', who: 'odile', text: NAMES.st2v + '.', if: ['vargas', (D) => gone(D, 'st2')], wait: true }, { a: 'say', who: 'odile', text: NAMES.st2l + '.', if: [{ not: 'vargas' }, (D) => gone(D, 'st2')], wait: true },
    { a: 'say', who: 'odile', text: NAMES.st3 + '.', if: (D) => gone(D, 'st3'), wait: true },
    { a: 'say', who: 'odile', text: '…and one. That\'s {c12_rs:w}, and the Battery\'s {c12_rb:w}.', wait: true },
    { a: 'say', who: 'odile', text: 'And one sack.', if: { flag: 'c12_rk', eq: 1 }, wait: true }, { a: 'say', who: 'odile', text: 'And {c12_rk:w} sacks.', if: { flag: 'c12_rk', gte: 2 }, wait: true }, { a: 'say', who: 'odile', text: 'And no sacks.', if: { flag: 'c12_rk', lt: 1 }, wait: true },
    1.6, { a: 'flag.set', flag: 'c12_end' }, { a: 'sound.drone', level: 0 },
    2.4, { a: 'until', until: { enter: { at: 'tunnel_out', r: 5 } }, max: 600 }, { a: 'fade', to: 'black', t: 1.8, wait: true }, { a: 'mission.end', quiet: true }, /* [T: extract] they walk out with the column, and it ends on black: no hatch, no banner (and the last step is never ticked off: that plays the game's own "complete") */
  ] },
  // ---- under sixty per cent: the try is over (back to the last checkpoint)
  once('fail', [{ a: 'sound.sting', kind: 'loss' }, { a: 'warn', text: 'FEWER THAN SIX IN TEN CAN REACH THE TUNNEL NOW', t: 3 }, 2.2, { a: 'fail', cause: 'The column is lost', text: 'The line caught the tail. Every stretcher you carry makes the column faster.', if: { flag: 'c12_pace', lt: 1 } }, { a: 'fail', cause: 'The column is lost', text: 'The line caught the tail: they stood too long. Keep in front, keep them moving.' }]), /* (one line, and it says what to do about it) */
];

export default {
  id: 'c12', chapter: 4, name: 'The Harrow', level: 'longacre', time: 0, def: { env: 'ember', noSkyline: true, noNextStreet: true }, /* (the level's own next street over cannot fall, and the two outer machines waded through it: c12_fx stands one there that comes down before they reach it) */ quiet: true, noTips: true, /* (no stock voice, lesson or long-wave talks over the run) */ ...MISSION_META.c12,
  noTomas: true, spawn: [2.4, 238, 180],
  cast: { reaver: { n: 'A Reaver', role: 'The canal bridge', c: '#d9826a' } },
  brief: 'They call it the Harrow for how it looks from in front. Aubrey gives it a quarter of an hour to reach us.\n\nSouth: the canal, the allotments, the embankment. The one place the Harrow will not burn is the Cradle, where the Bellman lives.\n\nSix sacks is all our food. Three of us cannot walk. You have {one back}. I will not tell you what to put on it.',
  steps: [
    { type: 'script', flag: 'c12_run', at: 'tunnel', label: 'The foot tunnel', text: 'Keep them in the road. Six in ten must get there' },
    { type: 'script', flag: 'c12_last', at: 'tunnel_mid', label: 'Go in last', text: 'Be the last into the foot tunnel' },
    { type: 'script', flag: 'c12_end', text: 'Stay with them' },
    { type: 'script', flag: 'c12_out_s', at: 'tunnel_out', label: 'South', text: 'Go south with the rest of them' }, /* (its own last line: a mission that runs out of steps says EXTRACT in the game's voice, over Odile's count) */
  ],
  radio: { start: [], step: [] }, // (all of it is in the script: a retry does not hear the start again)
  reward: {}, // none but what was carried
  outro: [
    ['odile', 'We set out {c12_out:w}. We have {c12_in:w}. I\'ll read the difference at supper.'],
    ['aubrey', 'There\'s an office block over the Pens with eight floors left. Nothing of theirs comes up stairs. It\'s the safest place in the district, for the worst reason.'],
    ['wren', 'The count\'s nine hundred. Every pen is full but one, Pen Eleven, and that\'s still filling. Ten days\' keeping for the last row in. Then the ramp. Then nought.', { flag: 'saved', ne: 'halloran' }],
    ['halloran', 'Nine hundred to go. One pen still filling: Pen Eleven. Ten days\' quarantine for its last row and their course is complete. Then a cough is nothing to them.', { flag: 'saved', eq: 'halloran' }],
  ],
  script,
};

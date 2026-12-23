// c07 — WHITE WEED (Act III, Day 58). Bible: BIBLE.md lines 806–852. No return to the shelter: c08 follows directly.
// Level `weir` (Hollin Weir). Still, overcast, birdsong. Weed `dying`: hedge-high stands, whole banks gone white.
// The lane runs along the south (z −104); the waterworks is the first thing on the left (north), Mill Row and the mill are
// along the spur (z −60), the allotments are at the far east end, the river and the mill pool lie north of all of it.
// Who walks: nothing that hunts. The Orphan (a scripted Pyre) limps round the mill pool and calls every forty seconds from
// the first minute: you hear it long before Wren asks to see it. The Salter (Stormwalker) rolls the far meadow at 4 and
// 9 min and the grass stays grey behind it. 2 Listeners in the weed. Dace + 3 at the allotments (parley if flags.truce,
// else they walk off). Wren walks with you (follows at 3 m, crouches when you do).
// Checkpoints: 1 the potatoes, 2 the filter, 3 the Orphan seen. A retry starts there with the sacks already on your back.
// Pages: four `note` pickups, in id order whichever is opened first (MISSION_GUIDE 6): P25 the mill race, P26 the
// waterworks noticeboard, P27 an allotment shed, P28 the waterworks roof.
// Reward: none. The seed and the filter are spoken for: c08 tells what became of them.
// Private to this file: the loot is dealt by hand at the start (a `call`: the potatoes into three of the five shed
// crates, the filter into the waterworks stores) because the level's containers are rolled from the seed.
// And two actions of its own, on every device: c07.dark (nobody is home in any of these houses: no lamp is lit) and
// c07.air { k, t } (the haze of the place thins to k: from the roof the far side of the river is what you climbed for).
import * as THREE from 'three';
import { MISSION_META } from '../hub.js';
import { bagAdd, bagCount } from '../../inv.js';
import { LEAF } from '../../director/index.js';

const IMP = [-36, -22], ROW = [-60, -58], ROOF = [-109.8, 9, -48.1]; // where the late star lands (the bank behind No. 4); the row; the roof
const SHEDS = [[67, -88], [97, -88], [127, -88]], STORES = [-114, -61.5], BOARD = [-121.5, -61];
const V = new THREE.Vector3();
const POOL2 = [-72, -4], M = [-63.5, -60.6]; // the river under the waterworks, sixty metres from the roof and between two of its trees; where the two of you stand for the late star, in the gap between No. 2 and the ruin
queueMicrotask(() => { // (after the bundle's modules have all run: the director imports the campaign, which imports this)
  LEAF['c07.dark'] = { keep: true, host: false, fn(D) { for (const l of D.raid.world.lamps) l.on = false; } };
  LEAF['c07.air'] = { keep: true, host: false, fn(D, p, inst) { const W = D.raid.world, g = D.raid.gfx; if (!g.mood) { W.def.haze = p.k; W.haze(); } if (!g.mood) return; const a = g.mood.dens, T = Math.max(0.1, p.t || 6); if (inst) { g.mood.dens = p.k; return; } let t = 0; D.bg.push({ age: 0, max: T + 5, done(dt) { t += dt; const u = Math.min(1, t / T); if (g.mood) g.mood.dens = a + (p.k - a) * u * u * (3 - 2 * u); return u >= 1; } }); } };
});
const say = (who, text, o) => ({ a: 'say', who: who === 'wren' ? 'wren_by' : who /* (she is beside you: not "Radio room") */, text, wait: true, ...(o || {}) });

// the level's containers as the story wants them: no page lying about by chance, the three sacks in the sheds, the candle at the works
function deal(D, R) {
  const W = R.world, L = W.loot, cp = +D.flags.cp || 0, p = R.player, send = (c) => { if (R.coop && R.coop.sendLoot) R.coop.sendLoot(c); };
  for (const c of L) { const n = c.items.length; c.items = c.items.filter((i) => i.id !== 'note' && i.id !== 'q_spuds' && i.id !== 'q_filter'); c.quest = null; if (c.items.length !== n) send(c); }
  const near = (x, z, kind) => { let b = null, bd = 9; for (const c of L) { if (c.kind !== kind) continue; const d = Math.hypot(c.x - x, c.z - z); if (d < bd) { bd = d; b = c; } } return b; };
  if (cp < 1) for (const [x, z] of SHEDS) { const c = near(x, z, 'crate') || R.dropLoot(x, z + 3, 'crate', [], 'Shed'); if (c) { c.items.unshift({ id: 'q_spuds', n: 1 }); c.quest = 'q_spuds'; send(c); } }
  else if (bagCount(p.bag, 'q_spuds') < 3) bagAdd(p.bag, 'q_spuds', 3 - bagCount(p.bag, 'q_spuds'), 99);
  if (cp < 2) { const c = R.dropLoot(STORES[0], STORES[1], 'tool', [{ id: 'q_filter', n: 1 }, { id: 'scrap', n: 2 }], 'Waterworks stores'); if (c) c.quest = 'q_filter'; } else if (!bagCount(p.bag, 'q_filter')) bagAdd(p.bag, 'q_filter', 1, 99);
  if (cp >= 3) D.x.stepDone[2] = 1;
  // the pages, each where the bible leaves it
  R.dropLoot(24, -32, 'body', [{ id: 'note', n: 1 }], 'An angler\'s bag'); R.dropLoot(BOARD[0] + 1.2, BOARD[1] - 0.8, 'body', [{ id: 'note', n: 1 }], 'Pinned to the noticeboard');
  const tin = near(82, -80, 'crate'); if (tin) { tin.items.push({ id: 'note', n: 1 }); send(tin); } else R.dropLoot(82, -77, 'body', [{ id: 'note', n: 1 }], 'A tobacco tin');
  R.dropLoot(ROOF[0] + 2, ROOF[2] + 1, 'body', [{ id: 'note', n: 1 }], 'An observer\'s satchel', { y: ROOF[1] });
  R.hud.dirty = true; R._checkSteps();
}
// a shot let off with the sights anywhere near the Orphan
function shotAtOrphan(D, R) { const s = R.player.stats.shots | 0; if (D.flags.c07_s === undefined) { D.flags.c07_s = s; return false; } if (s <= D.flags.c07_s) return false; D.flags.c07_s = s; const T = D.tripod('orphan'); if (!T || T.state === 'dead') return false; const c = R.gfx.camera, dx = T.pos.x - c.position.x, dz = T.pos.z - c.position.z, d = Math.hypot(dx, dz) || 1, e = c.matrixWorld.elements, f = Math.hypot(e[8], e[10]) || 1; return d < 240 && -(e[8] * dx + e[10] * dz) / (d * f) > 0.97; } // (its bearing, not its height: a shot at the legs is a shot at it)
function nearWhite(D, R) { const W = R.world, p = R.player.pos; if (!W.weedDeadAt) return false; for (let k = 0; k < 8; k++) { const a = k * 0.785; for (const r of [4, 9]) if (W.weedDeadAt(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r)) return true; } return false; }
function wrenGot(D, R) { const w = D.actors.wren && D.actors.wren.npc; if (!w || D.cs || R.over) return false; const near = (o, r) => Math.hypot(o.pos.x - w.pos.x, o.pos.z - w.pos.z) < r; for (const T of R.tripods) if (T.state === 'hunt' && near(T, 7)) return true; return false; } // (a Listener never walks: it calls a Tripod, and that is what comes)
// the ground the Salter has walked on stays grey (the level keeps sixteen such patches: the last 170 m of its line)
function grey(D, R) { const T = D.tripod('salter'); if (T && T.state !== 'dead' && R.world.addAsh) R.world.addAsh(T.pos.x, T.pos.z, 15); }
const salter = (id, path) => [
  { a: 'tripod', id: 'salter', boss: 'stormwalker', bar: false, at: path[0], yaw: path[0][0] < 0 ? 90 : -90 },
  { a: 'fork', do: [{ a: 'repeat', n: 44, do: [{ a: 'call', fn: grey }, 2] }] },
  { a: 'tripod.walk', id: 'salter', path, speed: 5.2, wait: true, max: 120 },
  { a: 'despawn', id: 'salter' },
];
// the Orphan's round: a leg of the pool, a stop, the hood up, the two rising notes, and nothing
const LEGS = [[6, -17], [20, -16], [6, -17], [-5, -13]]; // (in the pool, to its knees; the south side, which the roof looks at)
// green vapour from one stack, thin, going straight up in the still air (the host's to see; it is dressing)
function vent(D, R) { const T = D.tripod('orphan'); if (!T || T.state === 'dead' || !D.pt({ of: 'orphan', up: 3 }, V)) return; const c = Math.cos(T.yaw) * 1.8, s = Math.sin(T.yaw) * 1.8; for (let i = 0; i < 2; i++) R.fx.smoke.spawn(V.x + c + (Math.random() - 0.5), V.y + Math.random(), V.z - s + (Math.random() - 0.5), 0.25, 1.5 + Math.random() * 0.6, 0.1, 1.2, 5, 0.2, 0.46, 0.27, 0.34, 0.9, 0, 0.12); }
const orphanRound = LEGS.map((to) => [
  { a: 'stop', if: { all: [{ flag: 'c07_near' }, { not: { flag: 'c07_gone' } }] } }, { a: 'tripod.walk', id: 'orphan', to, speed: 1.7, turn: 0.4, wait: true, max: 30 }, 1.5,
  { a: 'tripod.eye', id: 'orphan', at: { of: 'orphan', up: 60, dz: 30 }, t: 6 },
  { a: 'sound.unansweredCall', at: 'orphan' }, 22,
]);
// once Wren has asked to see it: down the river, to where the roof looks straight at it; it shifts about there and calls
const orphanNear = [[-67, -5], [-75, -4]].map((to) => [{ a: 'stop', if: { flag: 'c07_gone' } }, { a: 'until', until: { not: { flag: 'c07_hush' } }, max: 60 }, { a: 'tripod.walk', id: 'orphan', to, speed: 1.4, turn: 0.4, wait: true, max: 20, if: { not: { flag: 'c07_hush' } } }, 1.5, { a: 'if', if: { not: { flag: 'c07_hush' } }, then: [{ a: 'tripod.eye', id: 'orphan', at: { of: 'orphan', up: 60, dz: 30 }, t: 6 }, { a: 'sound.unansweredCall', at: 'orphan' }] }, 19]);

export default {
  id: 'c07', chapter: 3, name: 'White Weed', level: 'weir', time: 0, def: { env: 'forest', weed: 'dying', noSkyline: true, haze: 0.5 }, aliens: { listener: 2, vigil: 0 }, gleaners: 0, ...MISSION_META.c07,
  weather: 'clear', silent: true, quiet: true, // still and overcast, birds and nothing else: no stock radio, no long-wave set, no banners
  noTomas: true, truce: 'magpie', next: 'c08', keep: ['q_spuds', 'q_filter'], spawn: [-148, -103.5, 90],
  cast: { wren_by: { n: 'Wren', role: '', c: '#7fd6e0' }, dace: { n: 'Dace', role: 'Magpie', c: '#c9a06a' } },
  brief: 'Rations: you can read the board. We eat the last of the stores on the sixty-fourth.\n\nHollin Weir had allotments, and the waterworks had filter candles by the crate. Seed potatoes, three sacks. A filter. Mrs Adeyemi says with those she can feed forty people off a platform.\n\nWren is going with you. I said no. She has Tomas\'s headphones on and she is not hearing no.',
  steps: [
    { type: 'collect', item: 'q_spuds', n: 3, kind: 'crate', text: 'Find seed potatoes in the allotment sheds' }, // 6 kg each
    { type: 'collect', item: 'q_filter', n: 1, kind: 'tool', text: 'Find a filter candle in the waterworks' },
    { type: 'look', at: 'orphan', t: 8, cone: 16, within: 190, los: true, label: 'THE ONE THAT CALLS', text: 'Get a clear look at the one that calls' },
    { type: 'script', flag: 'c07_row', at: 'no3', label: 'Mill Row', text: 'Reach Mill Row' },
  ],
  radio: { start: [], step: [] }, // (Wren is beside you: her lines are SAY lines, from the script)
  reward: {},
  outro: [],
  script: [
    { id: 'open', on: 'start', do: [
      { a: 'env', rain: 0, t: 0 }, { a: 'c07.dark' }, { a: 'call', fn: deal },
      { a: 'prop.spawn', id: 'board', kind: 'noticeBoard', at: BOARD, yaw: 180 },
      { a: 'npc', id: 'wren', name: 'WREN', at: [-146, -106], yaw: 90, tint: 'pale' }, { a: 'npc.follow', id: 'wren', who: 'host', dist: 3, side: 1 },
      { a: 'npc', id: 'dace', name: 'DACE', at: [84, -70], yaw: -100, tint: 'brown' }, { a: 'npc', id: 'mag1', at: [86.5, -73.5], yaw: -60, tint: 'green', pose: 'crouch' }, { a: 'npc', id: 'mag2', at: [81, -74.5], yaw: 30, tint: 'grey', pose: 'crouch' }, { a: 'npc', id: 'mag3', at: [90, -69], yaw: -90, tint: 'brown', carry: 'sack' },
      { a: 'tripod', id: 'orphan', at: [-4, -14], yaw: 100, lod: 'auto', wade: 3, water: -0.9 }, { a: 'tripod.pose', id: 'orphan', pose: 'stand', erratic: true },
      { a: 'fork', do: [{ a: 'repeat', n: 4000, do: [{ a: 'call', fn: vent }, 0.35] }] },
    ] },
    // the first deep stand you get down in (the game's own lesson, in her mouth)
    { id: 'weed', on: (D, R) => !!R.player.inWeed && !D.cs, retry: false, do: [say('wren', 'The weed hides you while you crouch in it. Not standing. And not from a Tripod within twelve metres: that close, it sees you all the same.')] },
    // she cannot die here: a machine that is hunting and gets to her ends the walk, and it starts again from the checkpoint
    { id: 'wren_got', on: wrenGot, retry: false, do: [{ a: 'fail', cause: 'They found Wren' }] },
    { id: 'resume1', on: 'start', if: { flag: 'cp', eq: 1 }, do: [{ a: 'player.place', at: [100, -97], yaw: 0 }, { a: 'npc.place', id: 'wren', at: [98, -99] }, { a: 'npc.follow', id: 'wren', who: 'host', dist: 3, side: 1 }] },
    { id: 'resume2', on: 'start', if: { flag: 'cp', gte: 2 }, do: [{ a: 'player.place', at: [-116, -66], yaw: 0 }, { a: 'npc.place', id: 'wren', at: [-118, -68] }, { a: 'npc.follow', id: 'wren', who: 'host', dist: 3, side: 1 }] },
    { id: 'hello', on: { time: 2.5 }, if: { flag: 'cp', lt: 1 }, do: [
      say('wren', 'It\'s so quiet. There\'s birds. I\'d forgotten they were a noise.'), 1,
      say('wren', 'I can walk, I can crouch and I can shut up. Tomas taught me the first two.'), { a: 'sound.cough', kind: 'stifled', at: 'wren', vol: 0.35 }, 1.2, say('wren', 'The third\'s my own.'),
    ] },
    // she does what you do
    { id: 'wren_down', on: (D, R) => !!R.player.crouch && !D.flags.c07_wc, once: false, cooldown: 0.3, do: [{ a: 'flag.set', flag: 'c07_wc', value: true }, { a: 'npc.pose', id: 'wren', pose: 'crouch' }] },
    { id: 'wren_up', on: (D, R) => !R.player.crouch && !!D.flags.c07_wc, once: false, cooldown: 0.3, do: [{ a: 'flag.set', flag: 'c07_wc', value: false }, { a: 'npc.pose', id: 'wren', pose: 'stand' }] },
    // the one that calls: there from the first minute, and all day
    { id: 'orphan', on: { time: 38 }, do: [{ a: 'sound.unansweredCall', at: 'orphan' }, 24, { a: 'repeat', n: 40, do: orphanRound }] },
    { id: 'white', on: { any: [nearWhite, { enter: { at: ROOF, r: 9, h: 3 } }] }, do: [say('wren', 'That\'s dead. See, from the root up. Something\'s killing it. Something of ours. …Don\'t walk on it, it rings like a tray of glasses.')] },
    // the allotments: Dace
    { id: 'parley', on: { enter: [86, -72, 17] }, if: 'truce', retry: false, do: [
      { a: 'npc.face', id: 'dace', at: 'host' }, { a: 'npc.pose', id: 'mag1', pose: 'stand' }, { a: 'npc.face', id: 'mag1', at: 'host' }, { a: 'npc.face', id: 'mag2', at: 'host' },
      say('magpie', 'Mole. And a small mole. You\'ve come for the spuds. So did we. There\'s five sacks; we\'ll take two and call it rent.'),
      say('magpie', 'Heard about your quay. Heard about the old man. He caught me in his cache once and gave me a tin. Don\'t tell Odile.'),
      say('wren', 'You get into the Pens. Everyone says the Magpies get into the Pens.'),
      say('magpie', 'Under them. Drains. We take what they strip off people. We don\'t go up. …I\'ll tell you one for nothing. Pen Four.'),
      say('magpie', 'Day twelve they penned a lot from Alder Close way. A week on, the tall ones burned Pen Four. All of it. A hundred and thirty, well and coughing alike.'),
      say('magpie', 'Never seen them waste a whole pen before or since. Something came in with that Alder Close lot that frightened them. Chew on that.'),
      { a: 'npc.face', id: 'dace', at: null }, { a: 'flag.set', flag: 'c07_parley' },
    ] },
    { id: 'withdraw', on: { enter: [86, -72, 34] }, if: { not: 'truce' }, retry: false, do: [ // (no truce: they will not be spoken to; the Pen Four clue is P26's and P35's alone)
      { a: 'npc.pose', id: 'mag1', pose: 'stand' }, { a: 'npc.pose', id: 'mag2', pose: 'stand' },
      { a: 'npc.walk', id: 'dace', to: [146, -60], run: true }, { a: 'npc.walk', id: 'mag1', to: [148, -66], run: true }, 0.6, { a: 'npc.walk', id: 'mag2', to: [146, -72], run: true }, { a: 'npc.walk', id: 'mag3', to: [150, -62], speed: 3.4, wait: true, max: 40 },
      { a: 'despawn', id: 'dace' }, { a: 'despawn', id: 'mag1' }, { a: 'despawn', id: 'mag2' }, { a: 'despawn', id: 'mag3' },
    ] },
    { id: 'seed', on: { step: 0 }, do: [{ a: 'toast', text: '18 KG OF SEED POTATOES. Forty people, in ten weeks, if.' }, { a: 'checkpoint', n: 1, if: { flag: 'cp', lt: 1 }, toast: false }] },
    // the Salter, twice, rolling the far meadow like a pitch
    { id: 'salter1', on: { time: 240 }, do: [
      { par: [salter('salter', [[-198, 96], [-60, 88], [40, 92], [198, 84]]), [9, { a: 'nudge', to: 'salter', t: 2.5, k: 1.4, if: { not: { cutscene: true } } }, say('wren', 'It\'s not hunting. It\'s — look at the ground behind it. It\'s just walking up and down. Like rolling a pitch.')]] },
    ] },
    { id: 'salter2', on: { time: 540 }, if: { not: { fired: 'late' } }, retry: false, do: salter('salter', [[198, 84], [40, 92], [-60, 88], [-198, 96]]) },
    { id: 'salter_close', on: { tripod: 'salter', is: 'near', r: 30 }, once: false, cooldown: 6, do: [{ a: 'warn', text: 'TOO CLOSE — THE GROUND IS DYING UNDER YOU', t: 3 }, { a: 'tripod.eye', id: 'salter', at: 'host', t: 4 }, 2.2, { a: 'tripod.fire', id: 'salter', at: 'host', t: 2.5, charge: 1.4, lethal: true, if: { tripod: 'salter', is: 'near', r: 34 } } /* (whoever ran from the warning has got away) */] },
    // the filter; then the roof, and what stands in the pool
    { id: 'filter', on: { step: 1 }, if: { flag: 'cp', lt: 3 }, do: [
      { a: 'checkpoint', n: 2, if: { flag: 'cp', lt: 2 }, toast: false }, 1.2,
      { a: 'sound.unansweredCall', at: 'orphan' }, 3.2,
      { a: 'flag.set', flag: 'c07_near' }, { a: 'fork', do: [{ a: 'tripod.walk', id: 'orphan', path: [[-14, -9], [-40, -5], POOL2], speed: 3.6, wait: true, max: 50 }, { a: 'repeat', n: 40, do: orphanNear }] }, // (over the weir and down the river: a hundred and ten metres off, it was a smudge)
      say('wren', 'That\'s it. That\'s the one from the bowling-green morning. It\'s been calling for fifteen days. I want to see it. Please.'),
    ] },
    { id: 'air', on: { all: [{ step: 1 }, { enter: { at: ROOF, r: 14, h: 6 } }] }, do: [{ a: 'c07.air', k: 0.16, t: 5 }] },
    { id: 'roof', on: { all: [{ step: 1 }, { enter: { at: ROOF, r: 7, h: 3 } }] }, if: { flag: 'cp', lt: 3 }, retry: false, do: [{ a: 'nudge', to: 'orphan', t: 3, k: 1.3 }] }, // (up there the whole pool is in front of you: turn to it)
    { id: 'seen', on: { step: 2 }, if: { flag: 'cp', lt: 3 }, do: [ // (a retry from here has heard it)
      { a: 'checkpoint', n: 3, toast: false },
      // it stops, and puts up its hood, and calls. Then what it is listening for: nothing. The birds have gone out of it too
      { a: 'flag.set', flag: 'c07_hush' }, { a: 'tripod.walk', id: 'orphan', to: { of: 'orphan', dz: 0.5 }, speed: 0.4 }, { a: 'tripod.eye', id: 'orphan', at: { of: 'orphan', up: 60, dz: 30 }, t: 12 }, { a: 'sound.duck', t: 13.5, depth: 0.04 }, 1.6, { a: 'sound.unansweredCall', at: 'orphan' }, 11.5, { a: 'flag.set', flag: 'c07_hush', value: false },
      say('wren', 'It\'s limping. Nothing\'s hit it. …It\'s calling \'found\' and it hasn\'t found anything. I think it just wants one of them to say something back.'),
      say('wren', 'I know that one. I do that every night at dusk.'),
      { a: 'npc.face', id: 'wren', at: 'host' }, { a: 'sound.cough', kind: 'chesty', at: 'wren', vol: 0.8 }, 1.3, { a: 'sound.cough', kind: 'chesty', at: 'wren', vol: 0.7 }, 1.8,
      say('wren', 'It\'s nothing. It\'s the damp. Don\'t put it on the board.'), { a: 'npc.face', id: 'wren', at: null },
      { a: 'flag.set', flag: 'c07_gone' }, { a: 'tripod.walk', id: 'orphan', path: [[-40, -5], [-14, -9], [6, -17]], speed: 2.8, wait: true, max: 60 }, { a: 'repeat', n: 40, do: orphanRound }, // (nobody came: it goes back to its pool)
    ] },
    { id: 'dusk', on: { step: 2 }, do: [{ a: 'env', mood: 'dusk', exposure: 0.78, green: 1, t: 30 }, 0.2, { a: 'c07.air', k: 0.32, t: 10 }] },
    { id: 'dont', on: shotAtOrphan, do: [say('wren', 'Don\'t. Please don\'t. It\'s ill.'), { a: 'call', fn: (D) => { const T = D.tripod('orphan'); if (T) { T.maxHp *= 0.35; T.hp = T.maxHp; } } }, { a: 'tripod.unleash', id: 'orphan', hunt: true }] }, // (35 % of a Pyre, and it comes for you)
    { id: 'orphan_dead', on: { tripod: 'orphan', is: 'dead' }, if: (D, R) => R.stepI <= 2, retry: false, do: [2.5, { a: 'fail', cause: 'You killed the one that was calling' }] }, // (there is nothing left to look at, and its wreck hides itself from the look)
    // the lane to Mill Row: the late star
    { id: 'late', on: { all: [{ step: 2 }, { enter: [ROW[0], ROW[1], 22] }] }, do: [
      say('wren', 'Green. Look. That\'s the first in — they stopped falling weeks ago. And it\'s not slow. That one\'s in a hurry.'),
      2.2, { a: 'mark', id: 'c07_m', at: M }, // (her line is off the screen before the sky is on it)
      { a: 'cutscene', id: 'late', max: 26, keepFade: true, do: [
        // 1.1 the two of you, from the grass at your backs, and the sky you are looking up at: a green star, fast and steep, out of the north-east (the sun stands south of east: it was a white blot in the first of these skies)
        { a: 'player.place', at: 'c07_m', yaw: 45 }, { a: 'npc.stop', id: 'wren' }, { a: 'npc.place', id: 'wren', at: { of: 'c07_m', dx: -0.85, dz: 0.85 } }, { a: 'npc.pose', id: 'wren', pose: 'stand' }, { a: 'npc.face', id: 'wren', at: [IMP[0] + 220, IMP[1] + 200], snap: true }, { a: 'player.face', at: [IMP[0] + 220, IMP[1] + 200] },
        { a: 'cam.cut', pos: { of: 'c07_m', dx: -2, up: 0.4, dz: -1.05 }, look: { of: 'c07_m', dx: 4, dz: 4.7, up: 6.4 }, fov: 60 },
        { a: 'env', green: 0, ash: 0, t: 0.1 }, { a: 'cylinder', at: IMP, fall: 8.4, from: 45, high: 640, far: 560, yaw: 250, smoke: 240 },
        { a: 'cam.move', look: { of: 'c07_m', dx: 4, dz: 4.7, up: 6 }, fov: 55, t: 6, ease: 'lin' },
        { a: 'caption', text: 'The others came one a night, on the minute. This one was not punctual.', t: 5.4 }, 6,
        // 1.2 further back, the Row across the frame: it comes straight down behind it
        { a: 'cam.cut', pos: { of: 'c07_m', dx: -4.6, up: 0.9, dz: -5.6 }, look: { of: 'c07_m', dx: 10, dz: 13.5, up: 12.5 }, fov: 62 },
        { a: 'slowmo', k: 0.4, in: 0.4, t: 4.2, out: 0.4 }, { a: 'cam.move', look: { of: 'c07_m', dx: 10, dz: 13.5, up: 6.5 }, fov: 58, t: 5, ease: 'in' }, { a: 'cam.shake', hand: 0.8 }, 5,
        // 1.3 the bank behind the Row
        { a: 'cam.cut', pos: { of: 'c07_m', dx: -6.6, up: 2.2, dz: -8.4 }, look: [IMP[0], 7, IMP[1]], fov: 50 }, { a: 'sound.duck', t: 0.5, depth: 0.1 }, 0.35,
        // (the light of it is where it lands, once: never a white screen. Then the bank comes up over everything)
        { a: 'cam.shake', kick: 0.9 }, { a: 'shake', amp: 1 }, { a: 'sound', name: 'thunder', vol: 1, rate: 0.6 }, 2.9,
        // 1.4 black, and the earth coming down
        { a: 'fade', to: 'black', t: 0.7 }, { a: 'player.place', at: 'no3' }, { a: 'caption', text: 'Mill Row. Number three. You got her through the door.', t: 4.6 },
        { a: 'repeat', n: 3, do: [{ a: 'sound', name: 'hurt_thud', vol: 0.5, rate: 0.6 }, 0.22, { a: 'sound', name: 'step_wood', vol: 0.4, rate: 0.7 }, 0.31, { a: 'sound', name: 'hurt_thud', vol: 0.3, rate: 0.8 }, 0.18, { a: 'sound', name: 'step_wood', vol: 0.3, rate: 1.1 }, 0.4, { a: 'sound', name: 'step_wood', vol: 0.2, rate: 0.9 }, 0.5] },
      ] },
      { a: 'fade', to: 'black', t: 0 }, { a: 'flag.set', flag: 'c07_row' }, 0.4,
      { a: 'mission.end', quiet: true }, // the mission ends on black, and c08 follows
    ] },
  ],
};

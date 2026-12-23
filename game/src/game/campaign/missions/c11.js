// c11 — A RACE OF HARD MEN (Act IV, Day 75). Bible: BIBLE.md lines 1116–1181. Opens only once the hub scene `the_map` has
// set flags.told (needs: 'told').
// Level `kessler` (seed 9131: the Battery's sidings are the open strip along the south wall, z −124…−140; the goods yard
// is the north end, 270 m up the line). Sky storm.
// THE SHAPE. Out of the Culvert, north through a yard that is not yet awake; the heart out of a machine that died on its
// feet (a 12 kg load: no sprinting); back down the line with everything awake; ninety seconds holding the sidings while
// they fit it; then NINETY SECONDS (control kept throughout, the runner on the ground between the machines): Garrick's
// machine stands, walks like a foal, and kills the Lamplighter. Twenty seconds of the best thing in seventy-five days.
// Then the Hymn, and it kneels, and opens, and the Bellman takes him out of it. Then the Thresher.
// Who walks: 2 Lanterns, 1 Mender, 1 Listener (the level's own); by script: the Lamplighter (nemesis, dies here), the
// Bellman (invulnerable here), the Thresher (a Colossus, one leg's plating already gone, two kneelings to kill).
// Flags read: told (Garrick's first line, Aubrey's last). Flags set: battery (riflemen alive, 0–10), thresher ('dead' if
// it falls, 'alive' if the runner retires to the culvert, which opens four minutes in).
// Checkpoints: 1 the heart taken · 2 the set piece · 3 the Thresher.
// Pages: P39 in Garrick's ammunition box, P40 on the gun line, P41 among the riflemen's kit.
// Fallbacks taken from the bible's own list: the heart is a carried load; Garrick's machine starts kneeling under its
// tarpaulin (no lying pose can stand); the hood "opening" is the `hood` pose with the lamp out.
import { MISSION_META } from '../hub.js';
import { Drone } from '../../tripod.js';
import { bossHit } from '../../bossfight.js';
import './c11_fx.js';

// WHERE IT IS SEEN FROM. The sidings are a strip 30 m wide between the wall and the blocks (one of them stands at x −4..20 and
// hides everything from the north), so "stand well back" has a place: VIEW, the west end, looking up the line. From there the
// kneeling machine is 29 m off, walks away east to 46, and the Lamplighter stops beyond it, twenty degrees to its left; then it
// comes back to its men, and kneels 40 m from you.
const GM0 = [-22, -131], GM1 = [-3, -132], GM2 = [-4, -130], GMX = [-34, -130], VIEW = [-46, -115], LAMP0 = [160, -121], LAMP1 = [72, -117], COAL = [44, -149], DEAD = [-12, 126], HEART = [-10.5, 122.6];
const BELL0 = [60, -196], BELL2 = [70, -250], THR0 = [-156, -128], CULVERT = 'culvert_mouth', HOLD = 90, RETREAT = 240, RIFLES = 10;
const ev = (name) => ({ event: 'c11_' + name });
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i)).flat();
const GUNS = (text) => ({ a: 'toast', text });

// ---------------------------------------------------------------- the host's book: who has the heart, the open eye, the guns, the riflemen
function begin(D, R) {
  const S = D.c11 = { acc: 0, t: 0, cp: +D.flag('cp') || 0, shots: R.player.stats ? R.player.stats.shots | 0 : 0, eye: 0, gunT: 12, rifT: 60, bossT: 0, boss: false, down: false, left: false, deliv: false, woke: false, calm: false, foot: false, back: false, up: [false, false, false] };
  D.bg.push({ age: 0, max: 1e9, done(dt) { if (D.dead || R.over) return true; S.acc += dt; if (S.acc < 0.2) return false; const d = S.acc; S.acc = 0; try { tick(D, R, S, d); } catch (e) { if (!S.err) { S.err = 1; console.warn('[director] c11 tick: ' + (e.stack || e.message)); } } return false; } });
}
const say = (D, n) => D.emit('event', 'c11_' + n);
function tick(D, R, S, dt) {
  const p = R.player, X = D.x, L = X.loads.heart; S.t += dt;
  if (R.x) R.x.attention = S.deliv || S.cp >= 2 ? 0 : Math.min(R.x.attention, 70); // (the yard wakes, but nothing more is called in from outside it: what comes next comes by the script; and once the Battery is firing nobody is listening for one runner)
  // the heart: carried to the foot of Garrick's machine, by anyone
  if (L && !S.deliv && L.by !== null) { const c = L.by === '' ? p : R.coop && R.coop.partners.get(L.by); if (c && Math.hypot(c.pos.x - GM0[0], c.pos.z - GM0[1]) < 7.5) { S.deliv = true; say(D, 'delivered'); } }
  // the open eye: a shot fired while the runner's aim is on the Lamplighter's eye
  const shots = p.stats ? p.stats.shots | 0 : 0; if (S.eye > 0) { S.eye -= dt; const T = D.tripod('lamplighter'); if (T && shots > S.shots) { const cam = R.gfx.camera, e = cam.matrixWorld.elements, E = T.eyeWorld, dx = E.x - cam.position.x, dy = E.y - cam.position.y, dz = E.z - cam.position.z, d = Math.hypot(dx, dy, dz) || 1; if ((dx * -e[8] + dy * -e[9] + dz * -e[10]) / d > 0.9985) { S.eye = 0; D.setFlag('c11_eye', true, false); say(D, 'eye'); } } } S.shots = shots; // (within about three degrees: it is a lamp the size of a cartwheel at a hundred metres)
  // while it stands: nobody hunts the runner. Whatever was in the sidings has turned to look at it, or gone
  if (S.calm) { calm(D, R, S); if (!S.back) for (const q of (R.coop ? R.coop.players() : [p])) if (!q.dead && Math.hypot(q.pos.x - VIEW[0], q.pos.z - VIEW[1]) < 9) { S.back = true; D.setFlag('c11_back', true, false); } }
  // the feet of a scripted machine hurt nobody (it is ours): these do. A warning goes before
  const G = S.foot && D.tripod('garrick_m'); if (G && G.legs) for (let i = 0; i < 3; i++) { const L = G.legs[i], up = L.stepT >= 0; if (!up && S.up[i]) for (const q of (R.coop ? R.coop.players() : [p])) if (!q.dead && Math.hypot(q.pos.x - L.foot.x, q.pos.z - L.foot.z) < 2.4) R.damageHuman(q, 70, { type: 'stomp', from: G }); S.up[i] = up; }
  // the Thresher
  if (!S.boss || S.down || S.left) return; const T = D.tripod('thresher'), C = D.crowds.bat; if (!T) return; S.bossT += dt;
  const left = () => (C ? C.count().alive : 0);
  if (T.state === 'dead') { S.down = true; D.setFlag('battery', left(), true); D.setFlag('thresher', 'dead', true); say(D, 'down'); return; }
  // the field guns: every twenty seconds, at the leg the runner has been working on (the one with the least plating left); three hits strip a band
  if ((S.gunT -= dt) <= 0 && T.arm && T.core <= 0) { let li = -1, lv = 1e9; for (let i = 0; i < 3; i++) if (T.arm[i] > 0 && T.arm[i] < lv) { lv = T.arm[i]; li = i; } if (li >= 0) { S.gunT = 20; S.gunLeg = li; S.gunHit = 1.1; say(D, 'gun'); } }
  if (S.gunHit > 0 && (S.gunHit -= dt) <= 0 && T.arm && T.legs && T.legs[S.gunLeg]) { const P = T.legs[S.gunLeg].ch.pts, pt = P[Math.min(3, P.length - 1)]; R.fx.explosion(pt.clone(), 0.8, [1, 0.7, 0.3]); bossHit(T, pt, T.armMax / 3 + 1, 1, { name: 'the Battery', pos: p.pos, remote: false }); }
  // the riflemen: a minute's grace, then one every twenty-two seconds the Thresher is still on its feet (twice as fast while its ray is on the sidings)
  const hot = T.attack === 'fire' && C && Math.hypot(T.beamPt.x - C.cx, T.beamPt.z - C.cz) < 22; S.rifT -= dt * (hot ? 2.2 : 1);
  if (S.rifT <= 0 && left() > 0) { S.rifT = 22; let k = -1, bd = 1e9; for (let i = 0; i < C.n; i++) if (C.alive(i)) { const d = Math.hypot(C.curX[i] - T.pos.x, C.curZ[i] - T.pos.z); if (d < bd) { bd = d; k = i; } } if (k >= 0) { C.kill([k], 'burn'); D._send({ k: 'ck', id: C.id, how: 'burn', a: [k] }); D.setFlag('c11_rif', left(), false); say(D, 'rifle'); } }
  // four minutes: the culvert is open
  if (!S.open && S.bossT > RETREAT) { S.open = true; say(D, 'open'); }
  if (S.open) { const a = R.world.anchor(CULVERT); for (const q of (R.coop ? R.coop.players() : [p])) if (a && !q.dead && Math.hypot(q.pos.x - a.x, q.pos.z - a.z) < 5) { S.left = true; D.setFlag('battery', left(), true); D.setFlag('thresher', 'alive', true); say(D, 'left'); break; } }
}
// the yard wakes: every Lantern on the map comes to where the heart is, and the Mender with them
function wake(D, R) { for (const d of R.drones) { if (d.dead) continue; d.dest = { x: R.player.pos.x, z: R.player.pos.z }; d.suspicion = Math.max(d.suspicion || 0, 0.6); } for (const T of R.tripods) { if (T.state === 'dead' || T.sc) continue; T.lastKnown.copy(R.player.pos); T.suspicion = 0.8; T.setState('investigate'); T.t = 40; } }
// and goes quiet: the Lanterns drift off north, the Mender leaves the wreck, and no eye is on the runner
function calm(D, R, S) {
  for (const d of R.drones) { if (d.dead) continue; d.suspicion = 0; d.state = 'patrol'; if (!S.sent) d.dest = { x: d.pos.x < 0 ? -120 : 120, z: 60 }; }
  S.sent = true; R.combatT = 0;
}
// two more Lanterns for the sidings, from the north (as the game itself calls one in)
function lanterns(D, R) { for (let i = 0; i < 2; i++) { const d = new Drone(R, -60 + i * 120, -40, R.drones.reduce((a, q) => Math.max(a, q.id), -1) + 1); d.dest = { x: GM0[0], z: GM0[1] }; d.suspicion = 0.6; R.drones.push(d); if (R.coop) R.coop.sendLate(d, 'd'); } }
// the Thresher as the Linnet left it: one leg bare, and two kneelings in it, not three
function limp(D) { const T = D.tripod('thresher'); if (!T || !T.arm) return; T.arm[0] = 0; T.coreCap = T.maxHp * 0.55; T.limp = Math.max(T.limp || 0, 0.6); D.c11.boss = true; }

// ---------------------------------------------------------------- what stands on the sidings whatever the checkpoint
const SETUP = [
  { a: 'prop.spawn', id: 'guns', kind: 'battery', at: [14, -137], yaw: 90, args: [2] },
  { a: 'crowd', id: 'bat', n: RIFLES, at: [-4, -116], r: 5, seed: 11, tint: [0.3, 0.36, 0.26] }, /* (north of the track: what stands up walks over the track, and what comes back comes back to them) */
  { a: 'npc', id: 'aubrey', name: 'CPL AUBREY', tint: 'green', weapon: 'hunting_rifle', at: [-15, -115], yaw: 200 },
  { a: 'loot', at: [-27, -135.5], kind: 'crate', label: 'Garrick\'s ammunition box', items: [{ id: 'note', n: 1 }, { id: 'a50', n: 2 }] },
  { a: 'loot', at: [17.5, -140.4], kind: 'body', label: 'A field notebook', items: [{ id: 'note', n: 1 }] },
  { a: 'loot', at: [-3.5, -139.6], kind: 'body', label: 'A rifleman\'s kit', items: [{ id: 'note', n: 1 }, { id: 'bandage', n: 1 }] },
  { a: 'env', mood: 'storm', rain: 0.8, t: 0 },
];
const GM_START = [{ a: 'tripod', id: 'garrick_m', caste: 'pyre', at: GM0, yaw: 90, kneel: true, lod: 0 }, { a: 'call', fn: (D) => { const T = D.tripod('garrick_m'); if (T) { T.dark = true; T.patrolCol = 0xfff0d0; } } }, { a: 'c11.rig', flag: true, tarp: true, ladders: true }];
const CLEARED = { fog: 0x59666a, top: 0x1b2227, hor: 0x9aa69e, hemi: 0x76827f, dens: 0.36 }; // (thinner fog also draws more of the yard: 0.24 cost a hundred draws more and showed no more machine)

// ---------------------------------------------------------------- NINETY SECONDS
const SET_PIECE = [
  { a: 'quiet' }, { a: 'checkpoint', n: 2 }, { a: 'budget', machines: 3 }, { a: 'despawn', id: 'dead1' }, { a: 'despawn', id: 'garrick' }, { a: 'despawn', id: 'c11_mender' }, { a: 'counter', id: 'fit', off: true },
  // the men are off it and running; the runner is given the time to stand well back (VIEW), and to be looking
  { a: 'call', fn: (D) => { D.c11.calm = true; } }, { a: 'crowd.flee', id: 'fit', from: 'garrick_m', dist: 16, then: 'stand' }, { a: 'sound.drone', level: 0.5 }, { a: 'env', dread: 0.4, t: 4 },
  { a: 'c11.air', k: 1.6, sh: 30 }, { a: 'world', mood: CLEARED }, /* (the rain thins and the low sky pales behind them: two machines at a hundred metres have to be two shapes) */
  { a: 'until', until: 'c11_back', max: 13 }, { a: 'c11.look', to: 'garrick_m', t: 4, k: 2.4 }, 1.4,
  // 0 s: it stands: up, down on its knees again, and up. The ladders go over; the sheet slides off it; every man in the Battery looks up
  { a: 'call', fn: (D) => { const T = D.tripod('garrick_m'); if (T) T.dark = false; } }, { a: 'tripod.pose', id: 'garrick_m', pose: 'stand', erratic: true }, { a: 'c11.rig', drop: true }, { a: 'shake', amp: 0.5 }, { a: 'dust', at: GM0, r: 8, t: 3, n: 60 },
  { a: 'battle', dir: 90, arc: 70, intensity: 1.6, color: [0.8, 0.85, 1] }, { a: 'sound', name: 'thunder', vol: 1 }, { a: 'crowd.stand', id: 'bat', face: 'garrick_m' }, { a: 'crowd.stand', id: 'fit', face: 'garrick_m' },
  2.2, { a: 'tripod.pose', id: 'garrick_m', pose: 'kneel' }, 1.3, { a: 'shake', amp: 0.6 }, { a: 'dust', at: GM0, r: 9, t: 1.5, n: 40 }, { a: 'tripod.pose', id: 'garrick_m', pose: 'stand', erratic: true }, { a: 'c11.look', to: 'garrick_m', t: 4, k: 1.6 },
  2.6, { a: 'say', who: 'garrick', text: 'POINT ONE: IT STANDS.' }, { a: 'tripod.horn', id: 'garrick_m', phrase: 'horn' }, { a: 'npc.wave', id: 'aubrey', t: 5 },
  // 10 s: it takes a step. Another. It is walking like a foal
  4, { a: 'warn', text: 'DO NOT BE UNDER A FOOT', t: 3 }, { a: 'call', fn: (D) => { D.c11.foot = true; } }, { a: 'tripod.walk', id: 'garrick_m', to: GM1, speed: 3.6, turn: 0.5 },
  // 20 s: the Lamplighter, at the east end. It stops. It looks. It does not fire
  7, { a: 'tripod', id: 'lamplighter', nemesis: 'lamplighter', name: false, at: LAMP0, yaw: -90, force: true }, { a: 'tripod.walk', id: 'lamplighter', to: LAMP1, speed: 10, turn: 0.8 }, { a: 'sound.sting', kind: 'dread', vol: 0.8 }, { a: 'tripod.horn', id: 'lamplighter', phrase: 'horn' }, { a: 'fire', at: [118, -124], t: 100, r: 9 }, { a: 'fire', at: [124, -108], t: 100, r: 7 }, /* (what it has lit on its way: it stands up black against it) */
  3,{ a: 'c11.look', to: 'lamplighter', t: 4, k: 1.6 }, { a: 'tripod.face', id: 'garrick_m', at: 'lamplighter', hold: true, turn: 0.5 }, { a: 'tripod.eye', id: 'lamplighter', at: 'garrick_m' }, { a: 'crowd.stand', id: 'bat', face: 'lamplighter' },
  { a: 'until', until: { arrived: 'lamplighter' }, max: 9 }, { a: 'sound.duck', t: 5, depth: 0.6 },
  3, { a: 'say', who: 'garrick', text: 'POINT TWO.' },
  // 26 s: Garrick's ray. It goes wide: the coal stage goes up. The Lamplighter opens its eye to answer
  2, { a: 'tripod.raze', id: 'garrick_m', b: COAL, how: 'ray' }, { a: 'c11.look', to: { of: 'garrick_m', dx: 6, dy: 2 }, t: 2, k: 1.6 }, { a: 'fire', at: COAL, t: 90, r: 9 },
  2.4, { a: 'tripod.fire', id: 'lamplighter', at: 'garrick_m', charge: 8.5, t: 3.2 }, { a: 'call', fn: (D) => { D.c11.eye = 8; } }, { a: 'c11.look', to: 'lamplighter', t: 2.5, k: 2.2 },
  { a: 'caption', text: 'Its eye is open. Hit it.', t: 5 },
  { a: 'until', until: 'c11_eye', max: 8 },
  { a: 'if', if: 'c11_eye', then: [
    // landed: it flinches, and Garrick's second ray takes it cleanly in the hood
    { a: 'tripod.cease', id: 'lamplighter' }, { a: 'explode', at: { of: 'lamplighter', dy: 17 }, size: 0.8, color: [1, 0.75, 0.3] }, { a: 'sound.sting', kind: 'hope', vol: 0.6 },
    { a: 'tripod.cease', id: 'garrick_m' }, { a: 'tripod.fire', id: 'garrick_m', at: { of: 'lamplighter', dy: 16 }, charge: 1.2, t: 2.2, sweep: 40 }, 3.2,
  ], else: [
    // not landed: the Lamplighter fires first. The flag goes, and a stack; and the second ray lands anyway, later, uglier
    { a: 'call', fn: (D) => { D.c11.eye = 0; } }, 0.8, { a: 'explode', at: { of: 'garrick_m', dy: 15 }, size: 1.2 }, { a: 'shake', amp: 0.6 }, { a: 'sound.sting', kind: 'loss', vol: 0.6 }, { a: 'c11.rig', down: true }, { a: 'c11.look', to: 'garrick_m', t: 1.6, k: 2.4 }, { a: 'fire', at: { of: 'garrick_m', dx: 6 }, t: 40, r: 4 },
    1.8, { a: 'c11.look', to: 'lamplighter', t: 3, k: 1.8 }, 1.2, { a: 'tripod.cease', id: 'garrick_m' }, { a: 'tripod.fire', id: 'garrick_m', at: { of: 'lamplighter', dy: 12 }, charge: 2.2, t: 3.4, sweep: 12 }, 5.2,
  ] },
  // 40 s: the Lamplighter comes down across the signal box. The amber lamp goes out
  { a: 'tripod.cease', id: 'lamplighter' }, { a: 'tripod.mortal', id: 'lamplighter' }, { a: 'explode', at: { of: 'lamplighter', dy: 16 }, size: 1.6, color: [1, 0.7, 0.25] },
  { a: 'c11.look', to: 'lamplighter', t: 3, k: 2 }, { a: 'tripod.fall', id: 'lamplighter', dir: 58, wait: true }, { a: 'tripod.cease', id: 'garrick_m' },
  { a: 'call', fn: (D, R) => { const T = D.tripod('lamplighter'); if (!T) return; let b = null, bd = 34; for (const q of R.world.buildings) { const d = Math.hypot(q.x - T.pos.x, q.z - T.pos.z + 12); if (!q.razed && d < bd && R.canRaze(q)) { bd = d; b = q; } } if (b) R.razeBuilding(b, T); } }, /* (the signal box: whatever stood where it came down) */
  { a: 'shake', amp: 0.9 }, { a: 'flag.set', flag: 'c11_lamp' },
  { a: 'say', who: 'garrick', text: 'THAT\'S FOR THE RIDGE. THAT\'S FOR NUMBER THREE GUN. THAT\'S — Aubrey, did you SEE—' },
  // the Battery is cheering. For twenty seconds it is the best thing that has happened in seventy-five days
  { a: 'sound.sting', kind: 'hope', vol: 1 }, { a: 'crowd.run', id: 'bat', to: [4, -119], w: 9, then: 'stand', stagger: 1.5 }, { a: 'npc.wave', id: 'aubrey', t: 6 }, { a: 'env', exposure: 1.1, dread: 0, t: 6 }, { a: 'sound.drone', level: 0 },
  { a: 'c11.look', to: 'garrick_m', t: 3, k: 1.4 }, { a: 'tripod.horn', id: 'garrick_m', phrase: 'horn' }, { a: 'sound.crowdMurmur', level: 0.8, at: 'bat' }, { a: 'crowd.run', id: 'fit', to: [-6, -118], w: 8, then: 'stand' },
  // a few steps up the line, to stand over what it killed; then about, and back down to its men
  3, { a: 'tripod.walk', id: 'garrick_m', to: [30, -128], speed: 3.4, turn: 0.6 }, 2.6, { a: 'say', who: 'aubrey', text: 'Saw it, sir.' }, 4, { a: 'tripod.horn', id: 'garrick_m', phrase: 'horn' }, { a: 'prop.call', id: 'guns', method: 'fire', args: [0] }, 1.2, { a: 'prop.call', id: 'guns', method: 'fire', args: [1] }, 3,
  { a: 'tripod.walk', id: 'garrick_m', to: GMX, speed: 3, turn: 0.7 }, { a: 'c11.look', to: 'garrick_m', t: 3, k: 1.4 }, 3, { a: 'npc.wave', id: 'aubrey', t: 5 }, 6.4,
  // 62 s: the Hymn. Three falling notes, from the north. Then from the east. Then from the river. Not loud
  { a: 'sound.duck', t: 16, depth: 0.85 }, { a: 'sound.crowdMurmur', level: 0 }, { a: 'env', exposure: 1, dread: 0.9, t: 5 },
  { a: 'sound', name: 'tripod_hymn', at: [0, 420], max: 2400, vol: 0.6 }, 2.2, { a: 'sound', name: 'tripod_hymn', at: [460, -60], max: 2400, vol: 0.6 }, 2.2, { a: 'sound', name: 'tripod_hymn', at: [-440, -120], max: 2400, vol: 0.6 }, 1.6,
  // 68 s: it stops in mid-stride. One foot in the air. It sets the foot down. It kneels
  { a: 'c11.look', to: 'garrick_m', t: 4, k: 1.6 }, { a: 'call', fn: (D) => { D.c11.foot = false; } }, { a: 'crowd.stand', id: 'bat', face: 'garrick_m' }, { a: 'tripod.walk', id: 'garrick_m', to: { of: 'garrick_m', dx: 0.1 }, speed: 1 }, { a: 'tripod.pose', id: 'garrick_m', pose: 'stand', erratic: false }, 1.6, { a: 'tripod.pose', id: 'garrick_m', pose: 'kneel' },
  { a: 'say', who: 'garrick', text: 'Why\'s it — I haven\'t touched — it\'s not answering. Aubrey. It\'s not ANSWERING me.' },
  // 75 s: the hood opens, by itself, like a hand
  5.4, { a: 'c11.look', to: 'garrick_m', t: 3, k: 1.6 }, { a: 'tripod.pose', id: 'garrick_m', pose: 'hood' }, { a: 'call', fn: (D) => { const T = D.tripod('garrick_m'); if (T) T.dark = true; } },
  // 78 s: a cracked bell. The Bellman comes out of the rain from the south, unhurried
  3, { a: 'sound.bellToll', at: BELL0, cracked: true, vol: 1 }, { a: 'tripod', id: 'bellman', nemesis: 'bellman', name: false, at: BELL0, yaw: 0, force: true }, { a: 'tripod.walk', id: 'bellman', to: { of: 'garrick_m', dx: 6, dz: -9 }, speed: 9, turn: 0.8 }, { a: 'crowd.cower', id: 'bat' }, { a: 'crowd.cower', id: 'fit' }, { a: 'c11.look', to: 'bellman', t: 4, k: 1.4 },
  { a: 'npc', id: 'garrick', name: 'SGT-MAJ GARRICK', tint: 'green', at: { of: 'garrick_m', dz: -4.5 }, pose: 'cower' }, { a: 'until', until: { arrived: 'bellman' }, max: 11 },
  { a: 'c11.look', to: 'bellman', t: 3, k: 1.6 }, { a: 'tripod.lift', id: 'bellman', npc: 'garrick', dur: 4 },
  { a: 'say', who: 'garrick', text: 'Battery will RETIRE BY SECTIONS — Corporal, you have the — put me DOWN, I am a WARRANT OFFICER—' },
  4.5, { a: 'sound.bellToll', at: 'bellman', cracked: true, vol: 0.9 }, { a: 'tripod.walk', id: 'bellman', to: BELL2, speed: 7, turn: 0.6 },
  3, { a: 'say', who: 'aubrey', text: '…It was never his. They let it stand up to see who was in it.' },
  5, { a: 'despawn', id: 'bellman' }, { a: 'despawn', id: 'fit' }, { a: 'world', mood: null }, { a: 'call', fn: (D) => { D.c11.calm = false; } }, { a: 'flag.set', flag: 'c11_set' },
];
// 90 s: from the harbour road, a horn like a ship's. The Thresher, limping
const BOSS = [
  { a: 'checkpoint', n: 3 }, { a: 'sound.shipSiren', at: THR0 }, { a: 'tripod', id: 'thresher', boss: 'colossus', caste: 'pyre', name: 'The Thresher', at: THR0, yaw: 90, core: true }, { a: 'call', fn: (D) => { const T = D.tripod('thresher'); if (T) T.bossName = 'The Thresher'; } }, { a: 'tripod.walk', id: 'thresher', to: [-104, -128], speed: 6, turn: 0.6 },
  { a: 'crowd.stand', id: 'bat', face: 'thresher' }, { a: 'c11.look', to: 'thresher', t: 4, k: 1.4 }, { a: 'banner', title: 'THE THRESHER', sub: 'The ship took a band off its near leg', bad: true },
  { a: 'say', who: 'aubrey', text: 'Battery! To me! Guns on the near leg. Runner — the ship took a band off that leg. It\'s two to strip, not three. That\'s all I\'ve got. Sorry.' },
  { a: 'prop.call', id: 'guns', method: 'aim', at: 'thresher', up: 8 },
  4, { a: 'quiet', off: true, drop: true }, { a: 'c11.air', sh: 30, hush: true }, { a: 'call', fn: (D) => limp(D) }, { a: 'tripod.unleash', id: 'thresher', hunt: true }, { a: 'counter', id: 'bat', label: 'The Battery', value: RIFLES, max: RIFLES }, { a: 'flag.set', flag: 'c11_fight' },
];

const script = [
  { id: 'c11_defaults', on: 'start', do: [{ a: 'flag.set', flag: 'battery', value: RIFLES, save: true, if: (D) => D.flag('battery') === undefined || D.flag('battery') === null }, { a: 'flag.set', flag: 'thresher', value: 'dead', save: true, if: { not: 'thresher' } }] }, /* (what a clean run earns, from the first second: the board reads them whenever the raid ends) */
  { id: 'c11_open', on: 'start', do: [
    { a: 'call', fn: (D, R) => begin(D, R) }, ...SETUP,
    { a: 'if', if: { flag: 'cp', lt: 3 }, then: GM_START },
    { a: 'if', if: { flag: 'cp', lt: 2 }, then: [
      { a: 'tripod', id: 'dead1', caste: 'pyre', at: DEAD, yaw: 200, lod: 0 }, { a: 'call', fn: (D) => { const T = D.tripod('dead1'); if (T) T.dark = true; } },
      { a: 'npc', id: 'garrick', name: 'SGT-MAJ GARRICK', tint: 'green', at: [-17, -134], yaw: 90 }, { a: 'crowd', id: 'fit', n: 6, at: [-19, -136], r: 3, seed: 3, tint: [0.3, 0.36, 0.26] }] },
    // from a checkpoint: where you stood, with what you had
    { a: 'if', if: { flag: 'cp', eq: 1 }, then: [{ a: 'segment', at: [-8, 119], yaw: 180, title: 'A RACE OF HARD MEN', sub: 'The heart is yours. Run.', t: 2, wait: true }, { a: 'load', id: 'heart', kind: 'crate', w: 12, label: 'The heart', give: 'host' }, { a: 'flag.set', flag: 'c11_at' }, { a: 'flag.set', flag: 'c11_core' }, { a: 'call', fn: (D, R) => wake(D, R) }] },
    { a: 'if', if: { flag: 'cp', eq: 2 }, then: [{ a: 'crowd', id: 'fit', n: 6, at: [-22, -122], r: 3, seed: 3, tint: [0.3, 0.36, 0.26] }, { a: 'segment', at: VIEW, yaw: 128, title: 'A RACE OF HARD MEN', sub: 'The sidings', t: 2, wait: true }, 1.2, { a: 'flag.set', flag: 'c11_at' }, { a: 'flag.set', flag: 'c11_core' }, { a: 'flag.set', flag: 'c11_heart' }, { a: 'flag.set', flag: 'c11_hold' }] },
    { a: 'if', if: { flag: 'cp', gte: 3 }, then: [{ a: 'tripod', id: 'garrick_m', caste: 'pyre', at: GM2, yaw: -90, kneel: true }, { a: 'c11.rig', flag: true }, { a: 'tripod.pose', id: 'garrick_m', pose: 'hood' }, { a: 'call', fn: (D) => { const T = D.tripod('garrick_m'); if (T) T.dark = true; } },
      { a: 'segment', at: [-18, -120], yaw: 265, title: 'A RACE OF HARD MEN', sub: 'The Thresher', t: 2, wait: true }, ...['c11_at', 'c11_core', 'c11_heart', 'c11_hold', 'c11_set'].map((flag) => ({ a: 'flag.set', flag }))] },
    { a: 'if', if: { flag: 'cp', lt: 1 }, then: [{ a: 'load', id: 'heart', kind: 'crate', w: 12, label: 'The heart', at: HEART }, { a: 'weed', at: DEAD, r: 8, age: 90 }] },
  ] },
  // (said here and not in `radio.start`, which is said again on every retry, over whatever the checkpoint begins with)
  { id: 'c11_said', on: 'start', if: { flag: 'cp', lt: 1 }, do: [1.5,
    { a: 'say', who: 'aubrey', text: 'Battery to runner. The dead machine\'s by the coal stage. Nothing\'s hit it. They\'re dropping more often now: four standing dead in the district.' }, 8,
    { a: 'if', if: 'told', then: [{ a: 'say', who: 'garrick', text: 'Odile told me what you carry. The one thing they\'re afraid of, and it walks about in a coat. I\'ve thirty rifles can\'t do that. After today, we talk.' }],
      else: [{ a: 'say', who: 'garrick', text: 'Runner. You\'ve the look of someone who\'s had news. Keep it till after. Today is a good day and I\'ll not have it spoiled.' }] },
  ] },
  // [T: reach] the dead machine in the rain, white weed at its feet
  { id: 'c11_reach', on: { enter: { at: DEAD, r: 17 } }, if: { flag: 'cp', lt: 1 }, do: [{ a: 'flag.set', flag: 'c11_at' }, { a: 'c11.look', to: 'dead1', t: 2.5, k: 1.2 }, { a: 'sound.sting', kind: 'reveal', vol: 0.5 }] },
  // [T: core taken] they know you have it. All of them
  { id: 'c11_taken', on: { event: 'lift:heart' }, if: { flag: 'cp', lt: 1 }, do: [{ a: 'flag.set', flag: 'c11_at' }, { a: 'flag.set', flag: 'c11_core' }, { a: 'checkpoint', n: 1 }, { a: 'warn', text: 'THEY KNOW', t: 3 }, { a: 'sound.sting', kind: 'dread', vol: 0.8 }, { a: 'call', fn: (D, R) => wake(D, R) }, { a: 'noise', at: DEAD, r: 200, strength: 1 },
    0.8, { a: 'say', who: 'aubrey', text: 'It\'ll be warm. It\'ll be heavy. They say it\'s like carrying someone asleep. They\'ll know you have it. All of them. Run.' }] },
  { id: 'c11_dropped', on: { event: 'drop:heart' }, once: false, cooldown: 20, if: { not: 'c11_heart' }, do: [{ a: 'toast', text: 'The heart is on the ground. It is still warm.' }] },
  // [T: delivered] men swarm the ladders. Hold the sidings while they fit it
  { id: 'c11_delivered', on: ev('delivered'), do: [
    { a: 'load.remove', id: 'heart' }, { a: 'flag.set', flag: 'c11_heart' }, { a: 'sound.sting', kind: 'hope', vol: 0.5 }, { a: 'crowd.walk', id: 'fit', to: GM0, w: 3.5, speed: 2.6 }, { a: 'npc.walk', id: 'garrick', to: [-20, -128], run: true }, { a: 'sound.hammering', at: GM0 },
    { a: 'counter', id: 'fit', label: 'Fitting the heart', value: HOLD, max: HOLD }, { a: 'call', fn: (D, R) => lanterns(D, R) }, { a: 'alien', id: 'c11_mender', kind: 'mender', at: [-70, -92] }, { a: 'call', fn: (D) => { const A = D.actors.c11_mender; if (A && A.al) A.al.sc = null; } }, /* (a real one: it comes for the wreck, and for you) */
    ...seq(HOLD, (i) => [1, { a: 'counter', id: 'fit', add: -1 },
      ...(i % 4 === 1 ? [{ a: 'sound', name: 'rifle_shot', at: 'bat', max: 260, vol: 0.8, rate: 0.9 + (i % 3) * 0.08 }] : []),
      ...(i === 29 ? [{ a: 'despawn', id: 'garrick' }, { a: 'say', who: 'garrick', text: 'It fits! Aubrey, it FITS — it\'s warm in here — there\'s a place for your hands—' }] : []),
      ...(i === 59 ? [{ a: 'say', who: 'aubrey', text: 'Lamplighter. East. It\'s coming up the main line. It\'s coming because we lit a fire, sir. Sorry.' }, { a: 'battle', dir: 90, arc: 40, intensity: 0.5, color: [1, 0.7, 0.2] }] : [])]),
    { a: 'sound.hammering', off: true }, { a: 'flag.set', flag: 'c11_hold' }, /* [T: 90 s] the fallen leg moves */
  ] },
  { id: 'c11_stand', on: 'c11_hold', if: { flag: 'cp', lt: 3 }, do: SET_PIECE },
  { id: 'c11_thresher', on: 'c11_set', do: BOSS },
  // the eye: the sim says the shot landed
  { id: 'c11_eye_hit', on: ev('eye'), do: [{ a: 'toast', text: 'Its eye is hit.' }] },
  // ---- the fight
  { id: 'c11_gun', on: ev('gun'), once: false, cooldown: 0, do: [{ a: 'prop.call', id: 'guns', method: 'aim', at: 'thresher', up: 8 }, { a: 'prop.call', id: 'guns', method: 'fire', args: [0] }, 0.5, { a: 'prop.call', id: 'guns', method: 'fire', args: [1] }, GUNS('The guns have its leg.')] },
  { id: 'c11_rifle', on: ev('rifle'), once: false, cooldown: 0, do: [{ a: 'call', fn: (D) => { const c = D.x.counters.bat; if (c) c.v = +D.flag('c11_rif') || 0; } }, { a: 'counter', id: 'bat', add: 0, max: RIFLES }, { a: 'warn', text: 'THE BATTERY IS UNDER THE RAY', t: 2.5 }, { a: 'sound.sting', kind: 'loss', vol: 0.5 }] },
  { id: 'c11_open_culvert', on: ev('open'), do: [{ a: 'toast', text: 'The culvert is open. Leave by it, and the Thresher keeps the field.' }, { a: 'mark', id: 'c11_retire', at: CULVERT }, { a: 'objective', text: 'Bring down the Thresher, or retire to the culvert' }] },
  { id: 'c11_left', on: ev('left'), do: [{ a: 'flag.set', flag: 'c11_boss' }, { a: 'fade', to: 'black', t: 1.4, wait: true }, { a: 'mission.end', quiet: true }] },
  // [T: Thresher down]
  { id: 'c11_down', on: ev('down'), do: [{ a: 'flag.set', flag: 'c11_boss' }, { a: 'counter', id: 'bat', off: true }, { a: 'sound.sting', kind: 'hope', vol: 0.7 }, 2, { a: 'say', who: 'aubrey', text: 'It\'s down. Cease fire. Cease — cease fire. Count off.' }] },
];

export default {
  id: 'c11', chapter: 4, name: 'A Race of Hard Men', level: 'kessler', time: 0, noTips: true, def: { env: 'storm', noSkyline: true, lean: true, tripods: 0, drones: 2, rivals: [] }, aliens: { mender: 1, listener: 1 }, gleaners: 0, ...MISSION_META.c11,
  noTomas: true, spawn: [31, -95, 0],
  brief: 'From: Sgt-Maj. Garrick, the Battery. To: the Burrow\'s runner.\n\nPoint one. My machine wants a heart. Point two. There is a dead one standing in the goods yard with a heart in it. Point three. You have carried worse.\n\nBring it to the sidings. Then stand well back. I mean to be forty feet tall by supper.',
  steps: [
    { type: 'script', flag: 'c11_at', at: DEAD, label: 'The dead machine', text: 'Reach the standing-dead machine' },
    { type: 'script', flag: 'c11_core', at: HEART, label: 'The heart', text: 'Take the heart from its cradle' },
    { type: 'script', flag: 'c11_heart', at: GM0, label: 'Garrick\'s machine', text: 'Carry the heart to Garrick\'s machine' },
    { type: 'script', flag: 'c11_hold', at: GM0, label: 'The sidings', text: 'Hold the sidings while they fit it' },
    { type: 'script', flag: 'c11_set', at: VIEW, label: 'Well back', text: 'Stand well back' },
    { type: 'script', flag: 'c11_boss', text: 'Bring down the Thresher' },
  ],
  radio: {
    start: [], // (c11_said)
    step: [],
  },
  reward: { a50: 6, emp: 2, ar_vest: 1 }, money: 900, // (if the Thresher fell there is a core too: it is in the wreck, as with any boss)
  outro: [
    ['aubrey', 'He wasn\'t at Number Three gun. I was. He was in a culvert up the line. I let him say it, because thirty men stood straighter for hearing it.'],
    ['aubrey', 'He drove one, though. Put that in your quartermaster\'s book. Ninety seconds. He drove one and he killed the Lamplighter.'],
    ['odile', 'I\'ve put it down. And I\'ve put down that it took him alive. It takes the well ones alive. He\'ll be standing in a row by morning.'],
    ['wren', 'The count stopped, for a whole minute, when Garrick\'s machine stood up. They were listening to it. Then on it went. Seventeen hundred and four.', { flag: 'saved', ne: 'halloran' }],
    ['halloran', 'Their count stopped for a full minute when his machine stood. Then it went on. One thousand seven hundred and four. They were not alarmed. I was.', { flag: 'saved', eq: 'halloran' }],
    ['aubrey', 'Half the Battery\'s coughing. Two days you\'ve been in our culvert. We know why. Nobody\'s said a word against you. Sorry.', 'told'],
    ['aubrey', 'Half the Battery\'s coughing. Two days you\'ve been in our culvert. Damp, I suppose. Sorry.', '!told'],
    ['odile', 'And there\'s a thing on the north road. Aubrey\'s scouts say five of them, side by side, with the rays down. Walking this way. Burning as they come.'],
  ],
  script,
};

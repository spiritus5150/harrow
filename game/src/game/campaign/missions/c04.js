// c04 — PEST HOUSE (Act II, Day 49). Bible: BIBLE.md lines 608–670.
// Who walks: the Lamplighter and the Bellman (both the script's for the crossroads, then on rounds), 1 Mender (put in the
// clinic's ground floor), 2 Lanterns, 1 Listener. The Choir: six white coats at the crossroads; they do not look round.
// Above the clinic: Ines Varga, Pell (11, feverish), her father Mr Varga, a baby.
// Flags: vargas (CHOICE 1, asked in the staff room: true "Get your coats. Stay behind me." / false "The Burrow is full.").
// Checkpoints: 1 the look is done; 2 the clinic door, after the choice (the bible's escort fail restarts here).
// Pages: P12 (clinic day-book, the dispensary), P13 (hymn sheet, the kerb at the crossroads), P14 (Ines's note, upstairs,
// once they have left with you), P15 (the case book, upstairs).
// Taste note (bible line 667): if the Vargas are refused, nothing happens to them on screen, in this mission or any other.
// The second ring and the pages carry it. Nothing in this file touches them after the refusal but the chalk.
// The rota is watched, not cut to: an eye at `shop_window` (peep), the town going on outside it in its own time. Held for ten
// seconds (the bible's look), then the runner may step back, leave, come again. The coordinates are the level's fixed seed
// (its anchors `crossroads`, `shop_window`, `ringed_*`, `clinic_*`, `staff_room` name the same places).
import { MISSION_META } from '../hub.js';
import './c04_fx.js';

const XR = [26, -52], VANT = [46.2, -68.6], VWIN = 'shop_window'; // the junction; the corner house; the window over it
const RINGED = [47.3, -34], DOORWAY = [[45.5, -41.8], [41.6, -51], [39, -52.4], [30.4, -52.4]]; // the ringed house north of the junction, and the way the door is carried from it (this side of the car that was left there)
const CLINIC = [-23.2, 39], CDOOR = [-32.2, 39], STAIR = [-24.5, 39.5], UP = 3.2; // the clinic, outside its door, the foot of its stair, the height of its upper floor
const DISP = [[-25.6, 36.4], [-21.4, 42.2]], MEND = [-25.4, 41.8], SHELF = [-20.5, 41.2]; // the two dispensary cabinets, where the Mender is, the last cabinet (upstairs, in the staff room)
const ROOM = { ines: [-21.4, UP, 41.4], mrvarga: [-20.2, UP, 42.9], pell: [-22.2, UP, 43.3], aside: [-20.5, UP, 42.1] }; // the four of them in the staff room, and where she steps to
const COUGH = 75, LAMP_WAIT = [-43, -114]; // how far from the clinic door Pell coughs; where the Lamplighter has got to on its round by then
const FAMILY = ['ines', 'mrvarga', 'pell'], WHITE = { outfit: 'overcoat', tint: [1, 1, 0.97], name: '' };
const cp = (n) => ({ flag: 'cp', eq: n }), fresh = (n) => ({ flag: 'cp', lt: n });
const folk = (R) => { const a = [R.player]; if (R.coop) for (const o of R.coop.list) if (o.net && !o.dead) a.push(o); return a; };
const above = (h, c, r) => h.pos.y > 2 && Math.abs(h.pos.x - c[0]) < r && Math.abs(h.pos.z - c[1]) < r, over = (c, r = 5.4) => (D, R) => folk(R).some((h) => above(h, c, r)), allOver = (c, r = 5.4) => (D, R) => folk(R).every((h) => above(h, c, r)); // a runner is (every runner is) on that house's upper floor
const npc = (D, id) => (D.actors[id] && D.actors[id].npc) || null, alive = (D) => FAMILY.filter((id) => { const n = npc(D, id); return n && !n.dead; });
// ---- host: the powders are in the clinic and nowhere else; the Mender is in the dispensary; the notes lie where the pages say
function stock(D, R) {
  const W = R.world; for (const c of W.loot) if (c.quest === 'q_fever') { c.items = c.items.filter((i) => i.id !== 'q_fever'); c.quest = null; if (R.coop) R.coop.sendLoot(c); }
  if (D.flag('cp') >= 2) return; // (a retry from the clinic door has the three cases on the runner's back)
  const cab = W.loot.filter((c) => c.site === 'clinic'); // (the level's own dispensary cabinets, there on every seed; without them, two chests on the floor)
  if (cab.length >= 2) { cab[0].items.push({ id: 'q_fever', n: 1 }); cab[1].items.push({ id: 'q_fever', n: 1 }, { id: 'note', n: 1 }); for (const c of cab.slice(0, 2)) { c.quest = 'q_fever'; c.label = 'Dispensary cabinet'; if (R.coop) R.coop.sendLoot(c); } }
  else { R.dropLoot(DISP[0][0], DISP[0][1], 'crate', [{ id: 'q_fever', n: 1 }, { id: 'bandage', n: 1 }], 'Dispensary cabinet'); R.dropLoot(DISP[1][0], DISP[1][1], 'crate', [{ id: 'q_fever', n: 1 }, { id: 'note', n: 1 }], 'Dispensary cabinet'); }
  R.dropLoot(XR[0] + 6.5, XR[1] + 7.6, 'backpack', [{ id: 'note', n: 1 }], 'A hymn sheet, trodden'); R.dropLoot(-20.8, 36, 'backpack', [{ id: 'note', n: 1 }], 'A nurse\'s bag', { y: UP });
}
// ---- host: the last cabinet. It stands behind her from the first (c04.room draws it, on every device) and can be opened only once she has
// stepped aside and been answered: it is dropped then, full, so a guest is sent the same one. Refused, it is all of that shelf.
const shelf = (all) => (D, R) => { if (D.c04shelf) return; const c = R.dropLoot(SHELF[0], SHELF[1], 'crate', [{ id: 'q_fever', n: 1 }, ...(all ? [{ id: 'medkit', n: 2 }, { id: 'bandage', n: 4 }, { id: 'pills', n: 2 }] : [])], 'The last cabinet', { y: UP, yaw: 0 }); if (c) { c.kind = 'medical'; /* (what its marker calls it) */ D.c04shelf = c; } };
const leftNote = (D, R) => { R.dropLoot(-23.4, 39, 'backpack', [{ id: 'note', n: 1 }], 'Pinned to the door frame', { y: UP }); };
function regive(D, R) { const b = R.player.bag, have = b.reduce((n, s) => n + (s.id === 'q_fever' ? s.n : 0), 0); if (have < 3) b.push({ id: 'q_fever', n: 3 - have }); R.hud.dirty = true; R._checkSteps(); }
// ---- the escort: who is still by the place Pell coughed when the ray comes down, and whether enough of them reached the stair
const byCough = (D) => { const n = npc(D, 'pell'); return !!n && !n.dead && Math.hypot(n.pos.x - CDOOR[0], n.pos.z - CDOOR[1]) > COUGH; }; // (wherever the runner leads them: seventy-five metres out)
const COUGH_AT = { x: 0, z: 0 }, coughAt = (D) => { const n = npc(D, 'pell'); if (n) { COUGH_AT.x = n.pos.x; COUGH_AT.z = n.pos.z; } };
// ---- host: no Lantern strays across the window while the rota is on
function hush(D, R) {
  const H = (R.world.half || 150) - 12, c = (v) => Math.max(-H, Math.min(H, v)), X = 34, Z = -52;
  D.bg.push({ age: 0, max: 300, done() { if (D.flag('c04_rota')) return true; for (const d of R.drones || []) { if (d.dead || d.puppet) continue; const dx = d.pos.x - X, dz = d.pos.z - Z, l = Math.hypot(dx, dz) || 1; if (l > 75) continue; if (l < 45 && this.age < 0.5) { d.pos.x = c(X - 95); d.pos.z = c(Z + 40); continue; } d.state = 'patrol'; d.suspicion = 0; d.dest = { x: c(X + dx / l * 95), z: c(Z + dz / l * 95) }; } return false; } });
}
// ---- host: a Lantern hears him. It comes to the cough from forty metres off with its lamp on; after two seconds it looks. Whoever it can see then is found
function lantern(D, R) {
  const W = R.world, live = (R.drones || []).filter((d) => !d.dead && !d.puppet), x = COUGH_AT.x, z = COUGH_AT.z; if (!live.length) { D.setFlag('c04_missed', true, false); return; }
  const d = live.sort((a, b) => Math.hypot(a.pos.x - x, a.pos.z - z) - Math.hypot(b.pos.x - x, b.pos.z - z))[0]; let far = Math.hypot(d.pos.x - x, d.pos.z - z);
  if (far > 48 || far < 30) { let best = null; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, px = x + Math.sin(a) * 40, pz = z + Math.cos(a) * 40, open = W.los(px, 6.5, pz, x, 1.2, z) ? 1 : 0, s = open + (Math.hypot(px - CDOOR[0], pz - CDOOR[1]) < COUGH + 10 ? 0.5 : 0); if (!best || s > best[0]) best = [s, px, pz]; } d.pos.x = best[1]; d.pos.z = best[2]; } // (up the street they have come down, not across the hatch)
  // (it stops fourteen metres short of the place and looks from there: a wall that hides you when it comes still hides you when it stands)
  const bx = d.pos.x - x, bz = d.pos.z - z, bl = Math.hypot(bx, bz) || 1, S = { x: x + bx / bl * 14, z: z + bz / bl * 14 }; let held = 0, P = null; d.state = 'patrol'; d.suspicion = 0; d.yaw = Math.atan2(-bx, -bz);
  const gone = () => { D.setFlag('c04_missed', true, false); if (d.state === 'patrol') d.dest = { x: x + bx / bl * 80, z: z + bz / bl * 80 }; return true; };
  D.bg.push({ age: 0, max: 24, done(dt) {
    if (d.dead || this.age > 22) return gone(); if (d.state === 'patrol') { d.dest = S; if (P || Math.hypot(d.pos.x - S.x, d.pos.z - S.z) < 3) { P = P || { x: d.pos.x, z: d.pos.z }; const k = Math.min(1, dt * 2); P.x += (S.x - P.x) * k; P.z += (S.z - P.z) * k; d.pos.x = P.x; d.pos.z = P.z; d.yaw = Math.atan2(-bx, -bz) + Math.sin(held * 1.4) * 0.3; held += dt; d.dest = { x: P.x + Math.sin(d.yaw) * 2.2, z: P.z + Math.cos(d.yaw) * 2.2 }; /* (pinned: a drone with its goal under two metres off picks another at random and drifts round the wall) */ } } if (this.age < 2) { d.suspicion = 0; return false; }
    for (const h of [...folk(R).filter((q) => !q.indoor && !q.concealed), ...alive(D).map((id) => npc(D, id))]) { const e = Math.hypot(h.pos.x - d.pos.x, h.pos.z - d.pos.z); if (e < 23 && W.los(d.pos.x, 5.4, d.pos.z, h.pos.x, h.pos.y + 1, h.pos.z)) { D.setFlag('c04_found', true, false); return true; } }
    return held > 3 ? gone() : false; } });
}
const byRay = (id) => (D) => { const n = npc(D, id); return !!n && !n.dead && Math.hypot(n.pos.x - COUGH_AT.x, n.pos.z - COUGH_AT.z) < 6.5; };
const home = (D, R) => { const e = R.world.anchor('burrow_steps'); if (!e) return false; const near = (p) => Math.hypot(p.x - e.x, p.z - e.z) < 13; return folk(R).some((h) => near(h.pos)) && alive(D).filter((id) => near(npc(D, id).pos)).length === FAMILY.length; };
// (all of them: Odile counts four mouths, and every one of the four is met again. Nothing but the ray on the cough can kill them)
const lost = (D) => D.flag('vargas') === true && !!D.flag('c04_out') && alive(D).length < FAMILY.length;
// (one of them pinned behind something must not hold up the hatch: whoever is still out after a quarter of a minute is brought in)
const gather = (D, R) => { const e = R.world.anchor('burrow_steps'); if (!e || D.flag('c04_with')) return; alive(D).forEach((id, i) => { const n = npc(D, id); if (Math.hypot(n.pos.x - e.x, n.pos.z - e.z) < 11) return; const f = R.world.nearestFree(e.x + 2 + i, e.z + 2); if (f) { n.pos.set(f[0], R.world.floorAt(f[0], f[1], 0), f[1]); n.path = null; } }); };
// the escort as it walks, and as it runs: strung out behind you the old man would still be under the ray when you were clear of it
const heel = (run) => [['ines', 2.4, 0.9], ['pell', 3.4, -0.9], ['mrvarga', 4.8, 0.3]].map(([id, d, side], i) => ({ a: 'npc.follow', id, who: 'host', dist: run ? 1.5 + i * 0.3 : d, side }));
const under = (D) => alive(D).some((id) => { const n = npc(D, id); return Math.hypot(n.pos.x - COUGH_AT.x, n.pos.z - COUGH_AT.z) < 9; });
const running = (D) => !!D.flag('c04_found') && !D.flag('c04_rayed'); // (nobody creeps while it is coming, whatever the runner does)
const crouched = (want) => (D, R) => !!D.flag('c04_out') && (!!R.player.crouch && !running(D)) === want && alive(D).some((id) => (npc(D, id).pose === 'crouch') !== want);
const poseAll = (pose) => FAMILY.map((id) => ({ a: 'npc.pose', id, pose, if: (D) => { const n = npc(D, id); return !!n && !n.dead; } }));
const family = (at) => [
  { a: 'npc', id: 'ines', at: at.ines, tint: [0.5, 0.56, 0.62], name: 'INES VARGA', yaw: 270 }, { a: 'npc', id: 'mrvarga', at: at.mrvarga, tint: 'brown', name: 'MR VARGA', yaw: 270 }, { a: 'npc', id: 'pell', at: at.pell, tint: 'green', name: 'PELL', yaw: 270 }];
const out = [ // down the stair and out at the door, the baby on her arm
  { a: 'fade', to: 'black', t: 0.8 }, 1.2, { a: 'c04.room', off: true },{ a: 'npc.place', id: 'ines', at: CDOOR, yaw: 90 }, { a: 'npc.place', id: 'mrvarga', at: [CDOOR[0] + 1.2, CDOOR[1] + 1.4], yaw: 90 }, { a: 'npc.place', id: 'pell', at: [CDOOR[0] + 1.3, CDOOR[1] - 1.2], yaw: 90 },
  { a: 'npc.pose', id: 'pell', pose: 'stand' }, { a: 'npc.carry', id: 'ines', what: 'child' },
  { a: 'flag.set', flag: 'c04_out' }, { a: 'fade', to: 'clear', t: 0.9 }]; // (they wait on the pavement: beat `heel` puts them behind the runner once the runner is out of the door too)
const COATS = ['bearer1', 'prue', 'hugh', 'bearer2', 'sixth'], ROW = [[21.6, -46.4], [23.5, -46.4], [25.4, -46.4], [27.3, -46.4], [29.2, -46.4]]; // the far kerb they kneel along, hands open, facing the road (and the window)
const look = (at, fov, t, up = 0) => ({ a: 'peep.look', at, up, fov, t, pan: 1.2, tilt: 0.5 }), still = (id) => (D) => { const C = D.ctl(id); return !C || !C.path; }, atWin = (D) => !!D.m.pp;

export default {
  id: 'c04', chapter: 2, name: 'Pest House', level: 'marlow_story', time: 900, def: { env: 'murk', tripods: 0, drones: 2, rivals: [] }, aliens: { mender: 0, listener: 1, censer: 0, vigil: 0, sower: 0 }, gleaners: 0, ...MISSION_META.c04,
  noTomas: true, // Tomas can't talk: Wren has his headphones
  pageOrder: ['P13', 'P12', 'P15', 'P14'], // (as the road meets them: the kerb, the dispensary, upstairs, and the door once they have gone)
  seed: 1, // (the runner comes in at the east end and the Burrow's stair is in the far south-west: the long way home from the clinic)
  brief: 'Twelve down with fever on the lower platform. Tomas was first and is the worst. It is a cold. It is only a cold. Two of the old ones will not see Friday without something to bring the heat down.\n\nMarlow clinic. Fever powders. Three cases.\n\nThe white coats are out on the Heights. Do not let them hear you cough. You don\'t cough. Good.',
  steps: [
    { type: 'script', flag: 'c04_look', at: VWIN, label: 'UPSTAIRS WINDOW', text: 'Go upstairs. See what the Choir are doing' },
    { type: 'collect', item: 'q_fever', n: 3, kind: 'medical', at: CLINIC, label: 'Marlow clinic', text: 'Take fever powders from the clinic' },
    { type: 'script', flag: 'c04_with', at: 'burrow_steps', label: 'West hatch', text: 'Get all four of them to the west hatch' },
    { type: 'reach', site: 'subway_entrance', text: 'Reach the west hatch' },
  ],
  radio: { start: [], step: [] }, // (every line is a beat below: a retry from a checkpoint does not hear the morning again)
  reward: { medkit: 1, bandage: 3, a9: 20 }, money: 240,
  outro: [
    ['odile', 'Three cases. And four mouths. A nurse, a boy, an old man and one that can\'t hold a spoon. Sixty-six. …All right. All right.', 'vargas'],
    ['odile', 'Three cases. Good. …You\'ve a look. Whatever it was, it\'s done, and there are twelve people down here who\'ll be cooler tonight for it.', '!vargas'],
    ['tomas', 'Sit down. I told you a lie your second time out and I\'m too hot to carry it.'],
    ['tomas', 'The rings aren\'t Magpie. They\'re fever marks. The Choir chalk a house that coughs, and the Lamplighter does the rest. I\'ve known since the first week.'],
    ['tomas', 'I drew one. The Pryces, next door. They coughed through the wall and my Nell\'s bed was the other side of it. I told myself the fire would\'ve come anyway.'],
    ['tomas', 'It burns what\'s sick. It takes what\'s well. I don\'t know why. But there are twelve of us coughing in a tunnel with two ways out, so now you know what I know.'],
  ],
  script: [
    // ---------------------------------------------------------------- the morning: who is where
    { id: 'sys', on: 'start', do: [{ a: 'call', fn: stock }, { a: 'alien', id: 'mender', kind: 'mender', at: MEND }, // (the script's: it keeps to the dispensary. One left to itself walks off across the town)
      { a: 'prop.spawn', id: 'rings', kind: 'chalkRings', at: [0, 0], yaw: 0, args: [[{ x: -27.26, y: 1.5, z: 40.23, yaw: -Math.PI / 2, size: 0.62, kind: 'ring' }, { x: 45.85, y: 1.5, z: -38.03, yaw: Math.PI, size: 0.62, kind: 'ring' }]] }, // (the level's `clinic_mark` and `ringed_mark`: on the brick beside each door)
      { a: 'prop.call', id: 'staff_door', method: 'setOpen', args: [0], if: fresh(2) }, // the staff room is shut from inside until she knows the stencil
      { a: 'tripod', id: 'lamplighter', nemesis: 'lamplighter', name: false, at: [-109, -52], yaw: 90 }, { a: 'tripod', id: 'bellman', nemesis: 'bellman', name: false, at: [99, -114], yaw: 0 }] },
    { id: 'open', on: 'start', if: fresh(1), retry: false, do: [{ a: 'radio', lines: [['odile', 'Three cases. And don\'t breathe near anyone on the way back, if it comes to that. I\'m told that\'s how it\'s done.'], ['wren', 'Tomas can\'t talk. I\'ve got his headphones. I\'m not as good at this as he is. Sorry.']] }] },
    // the Choir at the crossroads: four at the ringed house's step, one with the bell, the sixth with the loudhailer
    { id: 'choir', on: 'start', if: fresh(1), retry: false, do: [
      ...['bearer1', 'bearer2', 'prue', 'hugh'].map((id, i) => ({ a: 'npc', id, at: [DOORWAY[0][0] + (i & 1 ? 0.7 : -0.7), DOORWAY[0][1] + (i > 1 ? 1.1 : -0.6)], yaw: 205, ...WHITE })), { a: 'npc', id: 'sixth', at: ROW[4], yaw: 180, carry: 'loudhailer', ...WHITE },
      { a: 'npc', id: 'ringer', at: [XR[0] + 7.5, XR[1] + 6.4], yaw: 215, carry: 'handbell', ...WHITE }, { a: 'c04.coats', ids: [...COATS, 'ringer'] }, { a: 'flag.set', flag: 'c04_bell' }] },
    { id: 'ring', on: 'c04_bell', once: false, cooldown: 2.2, do: [{ a: 'sound.handbell', at: 'ringer', strokes: 2, vol: 0.9 }] },
    { id: 'hail', on: { enter: { at: XR, r: 80 } }, if: fresh(1), do: [{ a: 'radio', lines: [['voice', 'The fire for the fevered. The basket for the clean. Nobody is left out. Nobody is left out.']] }] },

    // ---------------------------------------------------------------- SET PIECE: the rota, from the window over the corner
    // (in its own time outside: nothing is cut and nobody is held past ten seconds. `sick` is a mark that c04.bier keeps on the man)
    { id: 'rota', on: allOver(VANT), if: fresh(1), do: [{ a: 'quiet' }, { a: 'call', fn: hush }, { a: 'sound.drone', level: 0.35 }, look([44.5, 1.2, -42.5], 40, 0.6), { a: 'peep', id: VWIN, hold: true, t: 150 }, 0.8,
      // four white coats carry a man out of a ringed house on a door, set him down in the middle of the crossroads, and step back
      { a: 'fork', do: [10, { a: 'peep.look', free: true }, { a: 'until', until: (D) => !atWin(D), max: 200 }, { a: 'flag.set', flag: 'c04_look' }] }, // (ten seconds of looking: from here it is theirs to leave)
      { a: 'fork', do: [2.5, { a: 'sound.cough', kind: 'chesty', at: 'sick' }, 5, { a: 'sound.cough', kind: 'chesty', at: 'sick' }] }, { a: 'fork', do: [1.6, look('sick', 27, 2.5, 1.5)] }, /* (a little over him: the window's crossbar is in the middle of the picture) */
      { a: 'fork', do: [7, { a: 'tripod.walk', id: 'lamplighter', path: [[-43, -52], [4, -52]], speed: 9.5, turn: 0.8 }] },
      { a: 'c04.bier', path: DOORWAY, speed: 1.5, wait: true }, 0.5, { a: 'c04.bier', down: true }, 1.4, { a: 'sound.cough', kind: 'chesty', at: 'sick' },
      ...['bearer1', 'prue', 'hugh', 'bearer2'].map((id, i) => ({ a: 'npc.walk', id, to: [ROW[i][0], 0, ROW[i][1]], speed: 1.5, straight: true })), 2.2, look([14, 8, -52], 56, 3.5), 2,
      // the Lamplighter comes up Church Street. The Choir kneel in a row along the kerb, hands open
      ...COATS.map((id, i) => ({ a: 'npc.face', id, at: [ROW[i][0], XR[1] - 6] })), 1, ...COATS.flatMap((id, i) => [{ a: 'npc.pose', id, pose: 'kneel' }, i < 4 ? 0.25 : 0]), { a: 'sound.cough', kind: 'stifled', at: 'sick' },
      { a: 'until', until: still('lamplighter'), max: 9 },
      // it looks at the man on the door. Flash. A shape on the road
      { a: 'tripod.face', id: 'lamplighter', at: 'sick', turn: 0.9 }, { a: 'tripod.eye', id: 'lamplighter', at: 'sick' }, look([22, 5.5, -51], 58, 2.5), 2.6, { a: 'sound.cough', kind: 'chesty', at: 'sick' }, 0.8, { a: 'sound.duck', t: 2.4, depth: 0.2 }, { a: 'tripod.fire', id: 'lamplighter', at: 'sick', charge: 1.5, t: 0.7, sweep: 2 }, 1.65,
      { a: 'c04.bier', ash: true }, { a: 'fire', at: 'sick', n: 1, t: 26, r: 0.4 }, 1.2, look('sick', 30, 2, 1.7), 3,
      // it turns and lights the ringed house behind him, and walks on
      { a: 'tripod.eye', id: 'lamplighter', at: null }, { a: 'tripod.fire', id: 'lamplighter', at: RINGED, charge: 1.6, t: 3.2, sweep: 8 }, look([RINGED[0] - 9, 6, RINGED[1] - 6], 60, 1.6), 1.8, { a: 'burn', b: RINGED, t: 240, n: 6 }, 3.6,
      { a: 'tripod.walk', id: 'lamplighter', path: [[26, -52.5], [26, -114], LAMP_WAIT], speed: 6, turn: 0.7 }, look([22, 8, -52], 58, 3), 5,
      // the bell does not stop. The Bellman comes, tolling out of time against it
      { a: 'tripod.place', id: 'bellman', at: [26, 62], yaw: 180 }, { a: 'tripod.walk', id: 'bellman', to: [26, -33.5], speed: 6.2, turn: 0.6 }, look([26, 1.2, -48], 38, 5), { a: 'fork', do: [0, 1, 2, 3].flatMap((i) => [{ a: 'sound.bellToll', at: 'bellman', cracked: true, vol: 0.55 + i * 0.12 }, 3.1]) }, 7, look([26, 9, -42], 56, 5),
      { a: 'until', until: still('bellman'), max: 14 },
      // it bows over the kneeling row. The pale light goes along their faces. It takes two. They are singing as they go up
      { a: 'tripod.pose', id: 'bellman', pose: 'hood' }, { a: 'tripod.eye', id: 'bellman', at: ROW[4] }, look([25.6, 3.9, -46.4], 30, 3.4), 2.8, ...[3, 2, 1, 0].flatMap((i) => [{ a: 'tripod.eye', id: 'bellman', at: ROW[i] }, 1.1]), { a: 'tripod.eye', id: 'bellman', at: 'prue' }, 0.8,
      { a: 'c04.sing', ids: ['prue', 'hugh'] }, { a: 'tripod.lift', id: 'bellman', npc: 'prue', dur: 5.5 }, look([24.6, 4.6, -45], 31, 1.6), 4.6, look([25, 4.4, -45], 29, 3), 1, { a: 'tripod.lift', id: 'bellman', npc: 'hugh', dur: 5.5 }, 2.6,
      { a: 'say', who: 'voice', text: 'Sister Prue. Brother Hugh. Gathered clean. Be glad for them.', t: 4.5, wait: true }, look([26, 5, -42], 46, 3),
      { a: 'say', who: 'wren', text: 'They gave him to it. And then they — it\'s a rota. Oh, God, it\'s a rota.', t: 5, wait: true },
      { a: 'tripod.rise', id: 'bellman' }, 1.5, { a: 'tripod.walk', id: 'bellman', path: [[26, -20], [26, 16], [99, 16]], speed: 5.5, turn: 0.6 }, look([26, 7, -36], 54, 3), 3.5, { a: 'sound.drone', level: 0 }, { a: 'flag.set', flag: 'c04_look' }, { a: 'peep.exit' },
      { a: 'radio', lines: [['wren', 'The count never moved. Not for the man on the door, not for those two. When it drops, it drops by twelve. Always twelve.']] }, 8, { a: 'quiet', off: true, drop: true }, { a: 'flag.set', flag: 'c04_rota' },
      // ...and both go on their rounds: the Bellman off to the east and its own again; the Lamplighter round by the south, still the script's (Pell has not coughed yet)
      { a: 'until', until: still('bellman'), max: 90 }, { a: 'tripod.unleash', id: 'bellman', hunt: false }] },
    { id: 'looked', on: 'c04_look', if: fresh(1), do: [{ a: 'checkpoint', n: 1 }] },
    { id: 'cp1', on: 'start', if: { flag: 'cp', gte: 1 }, retry: false, do: [{ a: 'flag.set', flag: 'c04_look' }, { a: 'flag.set', flag: 'c04_bell' }, { a: 'npc', id: 'ringer', at: [XR[0] + 7.5, XR[1] + 6.4], yaw: 215, carry: 'handbell', ...WHITE },
      ...['bearer1', 'bearer2', 'sixth'].map((id, i) => ({ a: 'npc', id, at: ROW[[0, 3, 4][i]], yaw: 180, pose: 'kneel', ...WHITE })), { a: 'c04.coats', ids: [...COATS, 'ringer'] }, { a: 'burn', b: RINGED, t: 200, n: 6 },
      { a: 'tripod.place', id: 'lamplighter', at: LAMP_WAIT, yaw: 200 }, { a: 'tripod.place', id: 'bellman', at: [99, 16], yaw: 0 }, { a: 'tripod.unleash', id: 'bellman', hunt: false }] },
    { id: 'cp1b', on: 'start', if: cp(1), retry: false, do: [{ a: 'segment', at: [VANT[0] - 7, VANT[1]], yaw: 0, title: 'PEST HOUSE', sub: 'Marlow. Day 49.', t: 2.2, wait: true }] },

    // ---------------------------------------------------------------- the clinic
    { id: 'mender', on: { enter: { at: CLINIC, r: 10 } }, if: fresh(2), do: [{ a: 'sound.sting', kind: 'dread', vol: 0.5 },
      { a: 'radio', lines: [['wren', 'Something\'s in there with you. Low. Lots of legs. I\'ve only got a name for it — Mender. It can\'t climb. Tomas wrote that down and underlined it.']] }] },
    { id: 'fam', on: 'start', if: fresh(2), retry: false, do: [...family(ROOM), { a: 'c04.room', at: [-21.4, UP + 0.02, 42.35], pell: ROOM.pell, shelf: SHELF },
      { a: 'prop.spawn', id: 'staff_lamp', kind: 'carried', args: ['lantern'], at: [SHELF[0], UP + 0.95, SHELF[1]], collide: false }] }, // (the light they are sitting round: on the last cabinet)
    { id: 'door', on: { enter: { at: STAIR, r: 2.6 } }, if: [fresh(2), 'c04_look'], do: [
      { a: 'say', who: 'ines', text: 'We\'ve nothing. There\'s a baby. Whatever you want, we\'ve nothing.', t: 4.5, wait: true }, 0.8,
      { a: 'say', who: 'ines', text: '…You\'re Burrow. That\'s Odile\'s stencil on your strap. I\'m a nurse. Ines Varga. Open it, Dad.', t: 6, wait: true }, { a: 'prop.call', id: 'staff_door', method: 'setOpen', args: [1] }, { a: 'flag.set', flag: 'c04_open' }] },
    // inside: Ines, the old man, a baby in a drawer, and a boy on the floor under coats, flushed, awake
    { id: 'staff', on: { all: ['c04_open', over(CLINIC)] }, if: fresh(2), do: [
      { a: 'quiet' }, { a: 'playable', slow: true, noWeapons: true, do: [
        ...FAMILY.map((id) => ({ a: 'npc.face', id, at: 'host' })), { a: 'nudge', to: { of: 'pell', up: 0.6 }, t: 3 },
        { a: 'say', who: 'pell', text: 'I\'m not coughing. I\'ve stopped. Tell them I\'ve stopped.', t: 4.5, wait: true }, 0.5,
        { a: 'say', who: 'ines', text: 'He\'s got what everyone\'s got. He\'ll be over it by Sunday. But they chalked our door this morning. You know what the ring is?', t: 7, wait: true }, 0.5] },
      // the four of them, from where we stand, while she asks; and the question under them (they are looked at the whole time it is put)
      { a: 'cutscene', id: 'c04_four', skip: false, max: 9999, hidePlayer: true, do: [{ a: 'cam.cut', pos: [-25.3, UP + 1.75, 42.2], look: [-20.8, UP + 0.4, 42.3], fov: 58 }, { a: 'cam.move', pos: [-25, UP + 1.8, 42.2], look: [-20.8, UP + 0.36, 42.35], t: 12, ease: 'io' },
        { a: 'say', who: 'ines', text: 'The ring means tonight. Take us down. I\'m a nurse. I\'ve sat up with two hundred fevers, and I\'d bet your Burrow has nobody who has.', t: 7.5, wait: true },
        // the last cabinet is behind her. She steps aside from it without being asked
        { a: 'npc.walk', id: 'ines', to: ROOM.aside, speed: 0.8, straight: true, wait: true, max: 4 }, { a: 'npc.face', id: 'ines', at: [-24.6, 42.2] }, 1.8,
        { a: 'choice', id: 'vargas', clear: true, prompt: 'Above the clinic: a nurse, a boy with a fever, an old man, a baby in a drawer. The ring on their door means tonight.', options: [
          { id: 'taken', text: 'Get your coats. Stay behind me.', do: [{ a: 'flag.set', flag: 'vargas', value: true, save: true }] },
          { id: 'refused', text: 'The Burrow is full.', do: [{ a: 'flag.set', flag: 'vargas', value: false, save: true }] }] }, 0.6] },
      { a: 'flag.set', flag: 'c04_chosen' }] },
    // ---- taken: four people to the west hatch, round the crossroads
    { id: 'taken', on: 'c04_chosen', if: [{ flag: 'vargas', eq: true }, fresh(2)], retry: false, do: [{ a: 'quiet', off: true, drop: true }, { a: 'call', fn: shelf(false) }, { a: 'call', fn: leftNote },
      { a: 'until', until: (D, R) => R.stepI >= 2, max: 60 }, ...out, { a: 'checkpoint', n: 2 }] },
    // ---- refused
    { id: 'refused', on: 'c04_chosen', if: [{ flag: 'vargas', eq: false }, fresh(2)], retry: false, do: [{ a: 'flag.set', flag: 'c04_with' }, { a: 'nudge', to: { of: 'ines', up: 1.4 }, t: 3 },
      { a: 'say', who: 'ines', text: '…No. Of course it is.', t: 4, wait: true }, 0.8, { a: 'call', fn: shelf(true) }, { a: 'npc.face', id: 'ines', at: SHELF },
      { a: 'say', who: 'ines', text: 'Then take the powders. All of that shelf. Go on. We shan\'t need what we shan\'t need.', t: 6.5, wait: true }, 1.2, { a: 'npc.face', id: 'pell', at: 'ines' }, { a: 'npc.face', id: 'ines', at: 'pell' }, { a: 'nudge', to: { of: 'pell', up: 0.6 }, t: 3 },
      { a: 'say', who: 'pell', text: 'Mum. Mum, I\'ve stopped.', t: 4, wait: true }, 2, { a: 'quiet', off: true, drop: true }, { a: 'checkpoint', n: 2 }, { a: 'flag.set', flag: 'c04_left' }, { a: 'tripod.unleash', id: 'lamplighter', hunt: false }] },
    // as the runner leaves the clinic yard a white coat is drawing a second ring on its door, inside the first. He does not look round
    // (he is there before the runner is down the stair, between the door and his work: he is passed at arm's length)
    { id: 'chalk', on: 'c04_with', if: { flag: 'vargas', eq: false }, do: [{ a: 'npc', id: 'chalker', at: [-27.85, 0, 39.65], yaw: 40, exact: true, ...WHITE }, { a: 'c04.coats', ids: ['chalker'] }, { a: 'npc.face', id: 'chalker', at: [-27.2, 40.25] },
      { a: 'prop.call', id: 'rings', method: 'setKind', args: [0, 'double'] }] },
    { id: 'ring2', on: { all: ['c04_left', { leave: { at: CLINIC, r: 13 } }] }, do: [{ a: 'sound.sting', kind: 'loss', vol: 0.55 }] },
    // ---- a retry from the clinic door
    { id: 'cp2', on: 'start', if: cp(2), retry: false, do: [{ a: 'segment', at: [CDOOR[0] - 2.5, CDOOR[1]], yaw: 270, title: 'THE CLINIC DOOR', sub: 'Marlow. Day 49.', t: 2.2, wait: true }, { a: 'call', fn: regive }, { a: 'flag.set', flag: 'c04_chosen' },
      { a: 'if', if: { flag: 'vargas', eq: true }, then: [...family({ ines: CDOOR, mrvarga: CDOOR, pell: CDOOR }), ...out.slice(2, -1)], else: [{ a: 'flag.set', flag: 'c04_with' }, { a: 'flag.set', flag: 'c04_left' }] }] },

    // ---------------------------------------------------------------- the escort
    // (not before: told to follow a runner who is still upstairs they walk back in, and the counter holds them)
    { id: 'heel', on: { all: ['c04_out', { enter: { at: CDOOR, r: 3.2 } }] }, do: [...heel(false), { a: 'flag.set', flag: 'c04_heel' }] },
    { id: 'down', on: crouched(true), once: false, cooldown: 0.3, do: poseAll('crouch') }, { id: 'upagain', on: crouched(false), once: false, cooldown: 0.3, do: poseAll('stand') },
    // Pell coughs once. A Lantern turns to it: two seconds to have a wall between it and all of you. Seen by nobody it looks, and goes on
    { id: 'cough', on: { all: ['c04_out', byCough] }, do: [
      { a: 'call', fn: coughAt }, { a: 'mark', id: 'cough', at: 'pell' }, { a: 'quiet' }, { a: 'cough', who: 'pell', kind: 'child', quiet: true }, { a: 'warn', text: 'PELL COUGHED. GET BEHIND A WALL', t: 4 }, { a: 'call', fn: lantern }] },
    // ...found: its lamp calls the Lamplighter, whose ray comes down where the cough was. The escort is a run now
    // (six and a half seconds from the word to the ray, all of them close behind you; and a second word while there is still time, if one of them is too near)
    { id: 'found', on: 'c04_found', do: [{ a: 'warn', text: 'IT IS COMING TO LOOK. RUN', t: 3.5 }, ...heel(true),
      { a: 'tripod.take', id: 'lamplighter', which: 'nearest', near: 'lamplighter', if: (D) => !D.ctl('lamplighter') },
      { a: 'tripod.face', id: 'lamplighter', at: 'cough', turn: 1.4 }, { a: 'tripod.horn', id: 'lamplighter', phrase: 'horn' }, 3,
      { a: 'tripod.fire', id: 'lamplighter', at: 'cough', charge: 3.4, t: 2.2, sweep: 9, lethal: true }, 0.6, { a: 'warn', text: 'THEY ARE STILL UNDER IT. KEEP RUNNING', t: 2.6, if: under }, 2.9,
      ...FAMILY.map((id) => ({ a: 'npc.die', id, if: byRay(id) })), { a: 'flag.set', flag: 'c04_rayed' }, ...heel(false), { a: 'fire', at: 'cough', n: 3, t: 14, r: 3 }, 2.8,
      // ...and it walks to where that was, and on
      { a: 'tripod.walk', id: 'lamplighter', path: ['cough', [-43, 16], [26, 16]], speed: 6.5, turn: 0.7 }, 6, { a: 'quiet', off: true, drop: true },
      { a: 'until', until: still('lamplighter'), max: 80 }, { a: 'tripod.unleash', id: 'lamplighter', hunt: false }] },
    { id: 'missed', on: 'c04_missed', if: { not: 'c04_found' }, do: [{ a: 'quiet', off: true, drop: true }, { a: 'tripod.unleash',id: 'lamplighter', hunt: false }] },
    { id: 'lost', on: lost, do: [1.2, { a: 'fail', cause: 'Not all of them got away', text: 'All four of the Vargas had to reach the hatch.' }] },
    { id: 'late', on: { all: ['c04_out', { enter: { at: 'burrow_steps', r: 8 } }] }, if: { flag: 'vargas', eq: true }, do: [15, { a: 'call', fn: gather }] },
    { id: 'hatch', on: { all: ['c04_out', home] }, do: [{ a: 'flag.set', flag: 'c04_with' }, ...FAMILY.map((id) => ({ a: 'npc.follow', id, off: true })),
      { a: 'say', who: 'pell', text: 'Is it true there\'s sixty people down there? Do any of them have a dog?', t: 6, if: (D) => { const n = npc(D, 'pell'); return !!n && !n.dead; } },
      ...FAMILY.map((id) => ({ a: 'npc.walk', id, to: 'burrow_steps', speed: 1.4 }))] },
  ],
};

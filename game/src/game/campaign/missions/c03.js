// c03 — LOW GROUND (Act I, Day 46). Bible: BIBLE.md lines 552–606.
// Who walks: the Lamplighter (its own mind on the far side of the yard until the tube goes up, then the script's), 1 Censer
// (stood behind the engine sheds by the script: it fires only where it is told), 2 Lanterns, 1 Listener. A standpipe queue
// of 40 on Tanner Row; one white coat with a handbell. Sky: dusk, scripted down to murk at the set piece. Still air.
// Flags: bale (the bale of respirator cloth went down the hatch: Odile's line, masks ×6 not ×3). Checkpoint 1: the head of the Row.
// Pages: P08 (the standpipe), P09 (the gutter, with the bell), P10 (the works depot's yard), P11 (the civil defence store).
// The places are the level's (LEVELS_API: tanner_*, standpipe, routes tanner_row / smoke_route_tanner); nothing here is a
// bare coordinate except the depot and the store, which are Kessler's own factory and warehouse (fixed by the level seed).
// What the host does by hand in `call`s: the parts and the notes are put where the story has them; the Lamplighter's
// road to the head of the Row (worked out from wherever it has wandered to); who the ray finds on the ground.
import { MISSION_META } from '../hub.js';
import { LEAF } from '../../director/index.js';
import { tell, tellBeat, TELL } from './tell.js';

const DEPOT = [[47, 64.5], [63, 64], [74, 70]], STORE = [9, 96], YARD = [84, 76]; // the works depot's dock (three chests), inside the civil defence store, the sidings side of the depot
const T = (W) => W.tanner || { x0: -109, zc: 80, L: 83, D: 5 }, gy = (W, x, z) => (W.gY ? W.gY(x, z) : 0);
const folk = (R) => { const a = [R.player]; if (R.coop) for (const o of R.coop.list) if (o.net && !o.dead) a.push(o); return a; };
// one floor up over the Row (the north terrace's knocked-through first floors), and down in it (the street, the square, the steps, the ground floors)
const upstairs = (W, h) => { const t = T(W), v = h.pos.z - t.zc; return h.pos.x > t.x0 && h.pos.x < t.x0 + t.L && v > 4 && v < 12.6 && h.pos.y - gy(W, h.pos.x, h.pos.z) > 2; };
const inRow = (W, h) => { const t = T(W); return h.pos.x > t.x0 - 2 && h.pos.x < t.x0 + t.L + 6 && Math.abs(h.pos.z - t.zc) < 13 && h.pos.y - gy(W, h.pos.x, h.pos.z) < 1.8; };
const anyUp = (D, R) => folk(R).some((h) => upstairs(R.world, h)), allUp = (D, R) => folk(R).every((h) => upstairs(R.world, h));
const baleHeld = (D) => { const L = D.x.loads.bale; return !!L && L.by !== null && !L.done; };
// the bale is in somebody's arms at the head of the hatch stair
const baleHome = (D, R) => { const L = D.x.loads.bale, e = R.world.anchor('extract_1'); if (!L || L.by === null || !e) return false; const c = R.coop, h = L.by === '' ? (D.host ? R.player : c && c.partners.get(c.hostPeer)) : c && c.partners.get(L.by); return !!h && Math.hypot(h.pos.x - e.x, h.pos.z - e.z) < 13; };

// ---- host: the engine's own first-Pall lesson is not given tonight (Tomas has only heard it described: his lines say so after)
function lowGround(D, R) { R.x.fired.pall = true; }
// ---- host: the parts are in the works depot and nowhere else; the notes lie where the pages say they were found
function stock(D, R) {
  const W = R.world; for (const c of W.loot) if (c.quest === 'q_generator') { c.items = c.items.filter((i) => i.id !== 'q_generator'); c.quest = null; if (R.coop) R.coop.sendLoot(c); }
  const lay = (p, kind, items, label, y) => R.dropLoot(p[0], p[1], kind, items, label, y ? { y } : {});
  lay(DEPOT[0], 'crate', [{ id: 'q_generator', n: 1 }, { id: 'scrap', n: 2 }], 'Works depot stores'); lay(DEPOT[1], 'crate', [{ id: 'q_generator', n: 1 }, { id: 'fuel', n: 1 }], 'Works depot stores'); lay(DEPOT[2], 'crate', [{ id: 'q_generator', n: 1 }, { id: 'scrap', n: 1 }], 'Works depot stores');
  lay(YARD, 'backpack', [{ id: 'note', n: 1 }, { id: 'a9', n: 6 }], 'A gunner\'s haversack'); lay([STORE[0] + 2.5, STORE[1] + 1], 'crate', [{ id: 'note', n: 1 }, { id: 'mask', n: 2 }, { id: 'cloth', n: 2 }], 'Civil defence issue');
  const sp = W.anchor('standpipe'); if (sp) lay([sp.x + 1.6, sp.z + 2.4], 'backpack', [{ id: 'note', n: 1 }], 'Pinned to the standpipe', sp.y || 0); if (sp) lay([sp.x + 6.6, sp.z + 0.4], 'backpack', [{ id: 'note', n: 1 }], 'In the gutter', sp.y || 0);
}
// ---- host: a retry from the head of the Row starts with what was carried there
function regive(D, R) { const b = R.player.bag, have = b.reduce((n, s) => n + (s.id === 'q_generator' ? s.n : 0), 0); if (have < 3) b.push({ id: 'q_generator', n: 3 - have }); R.hud.dirty = true; R._checkSteps(); }
// ---- host: the street is left to itself. No Lantern probe comes over it with its cone and its toast while the queue is standing there (they go round), until the script says so
function hush(D, R) {
  const W = R.world, m = W.anchor('tanner_mid'), H = (W.half || 150) - 12, c = (v) => Math.max(-H, Math.min(H, v)); if (!m) return; D.setFlag('c03_hush', true, false);
  D.bg.push({ age: 0, max: 400, done() { if (!D.flag('c03_hush')) return true; for (const d of R.drones) { if (d.dead || d.puppet) continue; const dx = d.pos.x - m.x, dz = d.pos.z - m.z, l = Math.hypot(dx, dz) || 1; if (l > 82) continue; d.state = 'patrol'; d.suspicion = 0; d.dest = { x: c(m.x + dx / l * 100), z: c(m.z + dz / l * 100) }; } return false; } });
}
// ---- every device, its own runner: one cloth mask off the top of the bale: the boards beat puts it on by itself (without one those six
// seconds are half a life, and a guest stands at the same window)
queueMicrotask(() => { LEAF['c03.mask'] = { keep: true, host: false, fn: (D) => mask(D, D.raid) }; });
function mask(D, R) { const p = R.player; if (p.bag.some((s) => s.id === 'mask')) return; p.bag.push({ id: 'mask', n: 1 }); R.hud.dirty = true; R.hud.toast('Cloth Mask ×1'); }
// ---- host: no GET UP HIGH in red across the glass from the smoke in the street: they ARE up (COREREQ: `warn` on a canister looks at the distance, not the height)
function still(D, R) { D.bg.push({ age: 0, max: 60, done() { const w = R.hud.$.warn; if (D.m.pp && w) w.classList.remove('on'); return !!D.flag('c03_boards'); } }); }
// ---- host: they are up: GO UP has nothing left to say
function isUp(D, R) { const s = R.steps[3]; if (s && s.flag === 'c03_up') { s.text = ''; s.label = ''; s.at = undefined; R.hud.dirty = true; } }
// ---- host: the bale can be let go of on the run for the stairs, and only then (a SET DOWN prompt over the whole night hides the night)
const fixBale = (on) => (D) => { const L = D.x.loads.bale; if (L) L.fixed = on; };
// ---- host: the Lamplighter is called. Along the roads to the head of the Row, at whatever pace brings it there as the minute turns.
function summon(D, R) {
  const C = D.ctl('lamplighter'), W = R.world, t = W.anchor('tanner_top'); if (!C || !t) return; const P = C.T.pos, n = W.nearestNode(P.x, P.z), r = W.nearestNode(t.x + 11, t.z), pts = [];
  if (n && r) { if (Math.hypot(n.x - P.x, n.z - P.z) > 6) pts.push({ x: n.x, z: n.z }); if (Math.abs(n.x - r.x) > 4) pts.push({ x: r.x, z: n.z }); pts.push({ x: r.x, z: t.z }); } else pts.push({ x: t.x + 11, z: t.z });
  pts.push({ x: t.x + 5, z: t.z - 3.5 }); // (astride the way in, a little to the far side: from the windows the near wall hides whatever stands square to the street)
  let len = 0, x = P.x, z = P.z; for (const q of pts) { len += Math.hypot(q.x - x, q.z - z); x = q.x; z = q.z; } C.walk(pts, Math.max(4.5, Math.min(12, len / 30)), 0.7); D.setFlag('c03_called', true, false);
}
// ...and when it has drawn its two lines it walks on, west along the road behind the south terrace, and is its own again
function walkOn(D, R) { const C = D.ctl('lamplighter'), W = R.world, t = T(W); if (!C) return; const a = W.nearestNode(t.x0 + t.L + 12, t.zc - 23), b = W.nearestNode(t.x0 - 10, t.zc - 23), c = W.nearestNode(t.x0 - 10, t.zc - 114), pts = []; for (const n of [a, b, c]) if (n && !pts.some((q) => q.x === n.x && q.z === n.z)) pts.push({ x: n.x, z: n.z }); if (pts.length) C.walk(pts, 6.5, 0.7); }
const atHead = (D, R) => { const C = D.ctl('lamplighter'); return !C || C.T.state === 'dead' || !C.path || (!D.flag('c03_rayed') && standing(R, C.T.pos)); };
const standing = (R, p) => { const t = R.world.anchor('tanner_top'); return Math.hypot(p.x - t.x - 5, p.z - t.z + 3.5) < 4.5; }; // (it cannot put its middle exactly there: its feet are either side of the terrace)
// ---- host: while the ray is drawn down the Row it takes whoever is still on the ground in it; and as it passes under a runner one floor up, the boards let the smoke through (beat `boards`)
function rayRule(D, R) {
  const W = R.world, said = new Set();
  D.bg.push({ age: 0, max: 40, done(dt) { const Tp = D.tripod('lamplighter'); if (!Tp || Tp.state === 'dead' || D.flag('c03_rayed')) return true; if (Tp.attack !== 'fire') return false; const bx = Tp.beamPt.x;
    for (const h of folk(R)) { if (h.dead) continue; if (inRow(W, h) && Math.abs(h.pos.x - bx) < 3.4) { if (!said.has(h)) { said.add(h); tell(D, h, TELL['THE RAY IS ON THE GROUND FLOORS']); } R.damageHuman(h, 400 * dt + 60, { type: 'beam', from: Tp }); }
      else if (h === R.player && !D.flag('c03_boards') && upstairs(W, h) && Math.abs(h.pos.x - bx) < 5) D.setFlag('c03_boards', true, false); }
    return false; } });
}

const HEAD = { of: 'tanner_top', dx: -6 }, MIDQ = { of: 'tanner_mid', dx: -9, dz: -0.8 }, ROOF = { of: 'tanner_window', dx: 6, dz: -13.5 }; // where the three canisters come down: the head of the street, the middle of the queue, the roof opposite the window
const QUEUE = { of: 'standpipe', dx: 4.8, dz: 0.6 }, BELLEND = { of: 'standpipe', dx: 5.4, dz: 2.1 }, ALLEY = { of: 'tanner_alley', dz: 1.4 }; // the head of the queue at the tap (it stands up the middle of the street: along the north wall it was hidden from the windows by the wall itself), where the white coat stops, the mouth of the alley he runs up
const gaze = (dx, dz, up, fov, t) => ({ a: 'peep.look', at: { of: 'tanner_window', dx, dz, up }, fov, t }); // where to turn at the window: x up the street, z out over it, from the sill
const DOORS = { of: 'tanner_mid', dx: -13, dz: -3.3 }; // a street door on the south side, shut (some of them will try it)
const coatDone = (D) => { const n = D.actors.coat && D.actors.coat.npc; return !n || !n.path; }; // he has rung at the last of them
const near = (dx, r) => ({ near: { of: 'tanner_mid', dx }, r });

export default {
  id: 'c03', chapter: 1, name: 'Low Ground', level: 'kessler', time: 900, def: { env: 'dusk', lean: true, tripods: 0, drones: 2, rivals: [] }, aliens: { listener: 1, mender: 0, censer: 0, vigil: 0, sower: 0 }, gleaners: 0, ...MISSION_META.c03,
  seed: 6, spawn: [108, -31.5, -20], // (in at the south-east; the Burrow's stair is in the north-west, past the foot of Tanner Row)
  brief: 'The generator is failing, and with it the pumps and the air.\n\nKessler works depot: an injector, a regulator, a belt. And the civil defence store beside it had respirator cloth by the bale. Bring a bale. Tomas says we will want it.\n\nKessler is low ground. He says that matters.',
  steps: [
    { type: 'collect', item: 'q_generator', n: 3, kind: 'tool', text: 'Find generator parts in the works depot' },
    { type: 'script', flag: 'c03_bale', at: STORE, label: 'Civil defence store', text: 'Take a bale of respirator cloth' },
    { type: 'script', flag: 'c03_row', at: 'tanner_low', label: 'Tanner Row', text: 'Go down Tanner Row to the east hatch' },
    { type: 'script', flag: 'c03_up', at: 'updoor', label: 'UP', text: 'GO UP' },
    { type: 'reach', site: 'subway_entrance', text: 'Reach the east hatch' },
  ],
  radio: { start: [], step: [] }, // (every line is a beat below: a retry from the checkpoint must not hear the evening over again)
  reward: { fuel: 2, mask: 3, a9: 24 }, rewardIf: [['bale', { mask: 3 }]], money: 200, // (six masks if the bale came down the hatch)
  pageOrder: ['P10', 'P11', 'P08', 'P09'], // the order the road meets them: the depot yard, the store, the standpipe, the gutter
  outro: [
    ['odile', 'Three parts. And the bale. Good. I\'m having every hand cut masks tonight.', 'bale'],
    ['odile', 'Three parts. No bale. Then we tear sheets.', '!bale'],
    ['wren', 'Lights. Hear the pumps? I\'ve put the count up. Nine thousand one hundred and eight.'],
    ['tomas', 'I\'ve been up there forty-odd nights and I\'ve— dust. Off the ballast. It\'s nothing.'],
    ['odile', '…Sixty-two.'],
  ],
  script: [
    // ---------------------------------------------------------------- the evening: who is where
    tellBeat, { id: 'sys', on: 'start', do: [{ a: 'call', fn: lowGround }, { a: 'flag.set', flag: 'bale', value: false, save: true }, { a: 'mark', id: 'updoor', at: 'tanner_door_2' }, ...[1, 2].map((n) => ({ a: 'prop.spawn', id: 'door_lamp' + n, kind: 'carried', args: ['lantern'], at: { of: 'tanner_door_' + n, dx: 1.1, up: 0.32 }, collide: false })), /* (two doors are marked: a lamp on each step, and the compass on the nearer) */
      { a: 'tripod', id: 'lamplighter', nemesis: 'lamplighter', name: false, at: 'extract_2', yaw: 0 }, { a: 'tripod.unleash', id: 'lamplighter', hunt: false },
      // the queue: forty, single file up the hill from the tap, and the one in the white coat who never draws a drop
      { a: 'crowd', id: 'queue', n: 40, at: 'standpipe_queue', r: 4, seed: 46 }, { a: 'crowd.queue', id: 'queue', at: QUEUE, yaw: -90, cols: 1, gap: 0.92, snap: true },
      { a: 'prop.call', id: 'standpipe', method: 'setRunning', args: [true] }, { a: 'sound.crowdMurmur', level: 0.35, at: 'tanner_mid' },
      { a: 'npc', id: 'coat', at: { of: 'tanner_mid', dx: 2, dz: 0.5 }, yaw: -90, tint: [0.92, 0.92, 0.88], carry: 'handbell' }, { a: 'flag.set', flag: 'c03_ring' }] },
    { id: 'open', on: 'start', if: { flag: 'cp', lt: 1 }, retry: false, do: [{ a: 'call', fn: stock }, { a: 'load', id: 'bale', kind: 'bale', at: STORE, w: 12, label: 'BALE OF CLOTH', fixed: true },
      { a: 'radio', lines: [['tomas', 'No wind tonight. I don\'t like Kessler with no wind.'], ['odile', 'Three parts and a bale. The bale is eight kilos. You\'ll feel it.']] }, 1.2, { a: 'sound.cough', kind: 'stifled', vol: 0.5 }] }, // (he clears his throat)
    { id: 'retry', on: 'start', if: { flag: 'cp', gte: 1 }, retry: false, do: [{ a: 'segment', at: { of: 'tanner_top', dx: 13 }, yaw: -90, title: 'TANNER ROW', sub: 'Kessler. Day 46. No wind.', t: 2.4, wait: true }, { a: 'call', fn: regive }, { a: 'c03.mask' }, { a: 'load', id: 'bale', kind: 'bale', give: 'host', w: 12, label: 'BALE OF CLOTH', fixed: true }, { a: 'flag.set', flag: 'c03_bale' }] },
    { id: 'parts', on: { step: 0 }, if: { flag: 'cp', lt: 1 }, do: [{ a: 'radio', lines: [['wren', 'That\'s the set. Lights by morning. Our kind of morning.']] }] },
    { id: 'lift', on: baleHeld, if: { flag: 'cp', lt: 1 }, do: [{ a: 'flag.set', flag: 'c03_bale' }, { a: 'c03.mask' }, { a: 'radio', lines: [['tomas', 'East hatch. Down Tanner Row, there\'s a standpipe queue there most evenings. Don\'t stop to talk.']] }] },
    // the bell: steady, small, at every face in the line
    { id: 'ring', on: 'c03_ring', once: false, cooldown: 2.4, do: [{ a: 'sound.handbell', at: 'coat', strokes: 2, vol: 0.85 }] },
    { id: 'hem', on: { all: ['c03_ring', { enter: { at: 'tanner_mid', r: 40 } }] }, once: false, cooldown: 6.5, do: [{ a: 'sound.cough', kind: 'stifled', at: { of: 'tanner_mid', dx: -6, dz: 1.8 }, vol: 0.55 }] }, // (the way people cough in a waiting room)

    // ---------------------------------------------------------------- Tanner Row
    { id: 'row', on: { any: [{ enter: 'tanner_row' }, { enter: { at: 'tanner_mid', r: 14 } }, { enter: { at: 'tanner_low', r: 12 } }] }, if: 'c03_bale', do: [ // (from the head, or by the steps at the foot)
      { a: 'checkpoint', n: 1 }, { a: 'quiet' }, { a: 'call', fn: hush }, // (from here the street has the evening to itself: no stock voices, no banner, no probe)
      { a: 'alien', id: 'censer', kind: 'censer', at: 'tanner_uphill' }, // (not before: the depot yard is beside those sheds, and nobody has seen one yet)
      { a: 'npc.walk', id: 'coat', to: BELLEND, speed: 1.15 },
      { a: 'until', until: { enter: { at: { of: 'tanner_mid', dx: 4 }, r: 9 } }, max: 12 },
      { a: 'say', who: 'queue_woman', text: 'Hour and ten for a bucket. And him with his bell, every night, never draws a drop.', t: 5 },
      { a: 'until', until: { enter: { at: { of: 'tanner_mid', dx: -10 }, r: 8 } }, max: 6 }, 1.5,
      { a: 'say', who: 'old_man', text: 'It\'s this chest. It\'s only the damp.', t: 4 }, 1.6, { a: 'sound.cough', kind: 'chesty', at: { of: 'tanner_mid', dx: -10, dz: 1.8 } },
      { a: 'until', until: { any: [coatDone, { enter: { at: 'tanner_low', r: 12 } }] }, max: 30 },
      // he reaches the end of them, turns up the alley, and is gone at a run
      { a: 'flag.set', flag: 'c03_ring', value: false }, { a: 'npc.carry', id: 'coat', what: null }, { a: 'load', id: 'bell', kind: 'handbell', at: 'coat' }, { a: 'fork', do: [{ a: 'npc.walk', id: 'coat', to: ALLEY, run: true, wait: true, max: 9 }, { a: 'despawn', id: 'coat' }] },
      { a: 'radio', lines: [['tomas', 'White coat. Choir. Keep walking. …Why\'s he running?']] },
      8,
      // behind the engine sheds something raises a tube. It glows.
      { a: 'alien.fire', id: 'censer', at: HEAD, wind: 3.2 }, { a: 'battle', dir: 90, arc: 8, intensity: 0.5, color: 0xff6a2a, sound: false }, { a: 'sound.sting', kind: 'dread', vol: 0.7 },
      { a: 'env', exposure: 0.74, dread: 0.6, ash: 0.55, t: 20 },
      { a: 'tripod.take', id: 'lamplighter', which: 'nearest', near: 'lamplighter' }, { a: 'call', fn: summon },
      { a: 'mark', id: 'updoor', at: 'tanner_door_1', if: (D, R) => { const m = R.world.anchor('tanner_mid'); return !!m && R.player.pos.x > m.x + 6; } },
      { a: 'radio', lines: [['tomas', 'Runner. Look uphill. That glow. That\'s — get off the street. Get OFF the street. UP. Stairs. Go UP.']] },
      { a: 'nudge', to: { of: 'tanner_top', up: 10 }, t: 2.4 }, { a: 'flag.set', flag: 'c03_row' }, { a: 'call', fn: fixBale(false) }, { a: 'prop.spawn', id: 'left_lamp', kind: 'carried', args: ['lantern'], at: { of: 'tanner_window', dx: 2.6, dz: 2.2, up: 0.32 }, collide: false }, /* (somebody's lamp, still lit, on the boards behind the window: the room the player climbs to can be seen) */ { a: 'sound.crowdMurmur', level: 0.12, at: 'tanner_mid' },
      3.2, 2.4, // (the tube glows for three seconds; the canister is two and a half in the air)
      { a: 'flag.set', flag: 'c03_smoke' },
    ] },

    // ---------------------------------------------------------------- SET PIECE: the first black smoke. Sixty seconds, one floor up.
    // The first canister opens at the head of the street and waits there, pooling, while the runner climbs (never more than
    // twelve seconds): the rest is timed from the window, so that nobody goes under it before there is somebody to see.
    { id: 'smoke', on: 'c03_smoke', do: [
      0.8, { a: 'sound.crowdMurmur', level: 0 }, { a: 'crowd.stand', id: 'queue', face: HEAD, sel: { near: { of: 'tanner_mid', dx: 4 }, r: 11 } }, // the tail of the line sees it first
      1.6, { a: 'pall', at: { of: 'tanner_top', dx: -10 } }, { a: 'crowd.stand', id: 'queue', face: HEAD, sel: { frac: 0.7, salt: 4 } },
      { a: 'until', until: 'c03_watch', max: 9.5 }, { a: 'flag.set', flag: 'c03_run' },
      { par: [
        // it does not explode. It opens. And it runs downhill between the terraces like water in a gutter, at a fast walk
        [0.4, { a: 'pall.flow', path: [{ of: 'tanner_mid', dx: 13 }, 'tanner_mid', { of: 'tanner_low', dz: -0.6 }, { of: 'tanner_low', dx: -11, dz: -0.6 }], every: 1.9, step: 5 }],
        [3.4, { a: 'alien.fire', id: 'censer', at: MIDQ, wind: 1.2 }, 8.5, { a: 'alien.fire', id: 'censer', at: ROOF, wind: 1.4 }, 3.8, { a: 'battle', off: true },
          // a canister through the roof of the terrace opposite: it comes down their stairwell from above
          { a: 'explode', at: { of: ROOF, up: 4 }, size: 0.5, color: [0.12, 0.11, 0.1] }, { a: 'smoke', at: ROOF, t: 26, size: 1.3 }, 1.5, { a: 'sound.cough', kind: 'chesty', at: ROOF }, 2.2, { a: 'sound.cough', kind: 'stifled', at: ROOF, vol: 0.7 }],
        // the queue goes under it section by section. Some run, and all the ways there are are wrong: down, where it is going;
        // at shut doors; and a few straight up the hill into it. There is coughing, and then there is not.
        [0.6, gaze(26, -11.5, -3.6, 50, 4), { a: 'sound.crowdPanic', level: 0.42, at: 'tanner_mid' }, { a: 'crowd.run', id: 'queue', to: { of: 'tanner_top', dx: -9 }, w: 3, speed: 3.6, stagger: 1.4, then: 'cower', sel: { frac: 0.1, salt: 5 } },
          0.9, { a: 'crowd.run', id: 'queue', to: { of: 'tanner_low', dx: -4 }, w: 5.5, speed: 4.2, stagger: 3, then: 'cower', sel: { frac: 0.3, salt: 3 } },
          0.7, { a: 'crowd.run', id: 'queue', to: DOORS, w: 1.2, speed: 3.4, stagger: 1.2, then: 'stand', sel: { near: { of: 'tanner_mid', dx: -8 }, r: 5, first: 4 } }, { a: 'crowd.cower', id: 'queue', sel: { frac: 0.16, salt: 9 } },
          1.4, { a: 'sound.cough', kind: 'chesty', at: { of: 'tanner_mid', dx: 6, dz: 1.8 } }, { a: 'crowd.fall', id: 'queue', sel: near(15, 9), stagger: 1.6 },
          1.8, { a: 'crowd.fall', id: 'queue', sel: near(7, 5.5), stagger: 1.8 }, { a: 'sound.cough', kind: 'child', at: { of: 'tanner_mid', dx: 2, dz: 1.8 }, vol: 0.8 }, gaze(18, -9.5, -3.4, 52, 6),
          1.8, { a: 'crowd.fall', id: 'queue', sel: near(0, 5), stagger: 1.8 }, { a: 'sound.cough', kind: 'stifled', at: MIDQ },
          1.8, { a: 'crowd.fall', id: 'queue', sel: near(-7, 5), stagger: 1.8 }, { a: 'sound.cough', kind: 'chesty', at: { of: 'tanner_mid', dx: -14, dz: 1.8 } }, { a: 'sound.crowdPanic', level: 0.25, at: 'tanner_low' },
          2, { a: 'crowd.fall', id: 'queue', sel: near(-14, 5), stagger: 2 }, { a: 'sound.cough', kind: 'stifled', at: { of: 'tanner_mid', dx: -20, dz: 1.8 } }, gaze(12, -8, -3.2, 54, 7),
          2.4, { a: 'crowd.fall', id: 'queue', sel: near(-21, 5), stagger: 2 }, { a: 'sound.cough', kind: 'chesty', at: 'tanner_low', vol: 0.8 },
          2.8, { a: 'crowd.fall', id: 'queue', sel: { near: { of: 'tanner_low', dx: 1 }, r: 6 }, stagger: 2.4 }, { a: 'sound.crowdPanic', level: 0.1, at: 'tanner_low' },
          2.8, { a: 'crowd.fall', id: 'queue', stagger: 1.6 }, { a: 'sound.cough', kind: 'stifled', at: 'tanner_low', vol: 0.5 },
          1.8, { a: 'sound.crowdPanic', level: 0 }, { a: 'sound.duck', t: 5, depth: 0.12 }, { a: 'flag.set', flag: 'c03_still' }, { a: 'peep.look', free: true }, 2.5, gaze(40, -13, 3.5, 54, 5)],
      // the Lamplighter comes to the head of the Row through the smoke, which blows off its legs in sheets
      [26, { a: 'until', until: atHead, max: 30 }, { a: 'tripod.face', id: 'lamplighter', at: 'tanner_low', turn: 0.9 }, { a: 'flag.set', flag: 'c03_horn' }, { a: 'tripod.horn', id: 'lamplighter', phrase: 'horn' }, { a: 'sound.heartbeat', bpm: 96, level: 0.5 }, 3,
        // it lowers the ray to the ground floors and draws one straight line the length of the street. Then the other side.
        { a: 'call', fn: rayRule },
        { a: 'mark', id: 'ray', at: { of: 'tanner_top', dx: -6, dz: 2.6 } }, { a: 'tripod.fire', id: 'lamplighter', at: 'ray', charge: 1.6, t: 8.4, sweep: 8.6 }, 1.7, { a: 'mark', id: 'ray', at: { of: 'tanner_low', dx: -10, dz: 2.0 } }, 8.3,
        { a: 'tripod.cease', id: 'lamplighter' }, 0.9,
        { a: 'mark', id: 'ray', at: { of: 'tanner_top', dx: -6, dz: -2.6 } }, { a: 'tripod.fire', id: 'lamplighter', at: 'ray', charge: 1.2, t: 8.4, sweep: 8.6 }, 1.3, { a: 'mark', id: 'ray', at: { of: 'tanner_low', dx: -10, dz: -3.2 } }, 8.3,
        { a: 'tripod.cease', id: 'lamplighter' }, { a: 'flag.set', flag: 'c03_rayed' }, { a: 'sound.heartbeat', level: 0 }, 1.2,
        // it walks on. The smoke lies in the Row, settling.
        { a: 'call', fn: walkOn }, { a: 'flag.set', flag: 'c03_up' },
        { a: 'fork', do: [2, { a: 'until', until: atHead, max: 110 }, { a: 'tripod.unleash', id: 'lamplighter', hunt: false }] }],
    ] }] },
    // Everybody one floor up with the smoke in the street: to the window. The look is the player's own; the feet are not, until
    // nothing moves down there (then the window may be stepped back from; the ray under the floor ends it if nobody has).
    { id: 'air', on: { all: ['c03_smoke', allUp] }, if: { not: 'c03_horn' }, retry: false, do: [{ a: 'call', fn: fixBale(true) }, { a: 'call', fn: isUp }, { a: 'call', fn: still }, { a: 'player.face', at: { of: 'tanner_window', dx: 3, dz: -6 }, cam: true }, gaze(30, -13, -3.4, 48, 1.5), { a: 'peep', id: 'tanner_window', hold: true, t: 55 }, { a: 'peep.mask', kind: 'window', w: 0.97, h: 0.95 }, { a: 'flag.set', flag: 'c03_watch' },
      { a: 'caption', text: 'It lies low. One floor up is air.', t: 6 }] },
    // six seconds of it up through the floor where the runner stands: the cloth mask goes on by itself, and one is spent
    { id: 'boards', on: 'c03_boards', do: [{ a: 'peep.exit' }, { a: 'player.face', at: { of: 'tanner_window', dx: 3, dz: -6 }, cam: true }, { a: 'pall', at: 'host', up: true, r: 5, life: 6 }, { a: 'shake', amp: 0.35 }] }, // (the host's floor: a guest in another room keeps clear air)
    { id: 'air2', on: { all: ['c03_horn', anyUp] }, if: { not: { fired: 'air' } }, do: [{ a: 'caption', text: 'It lies low. One floor up is air.', t: 5 }] },
    { id: 'left', on: { event: 'drop:bale' }, if: { all: ['c03_row', { not: 'c03_up' }] }, once: false, do: [{ a: 'toast', text: 'LEFT: respirator cloth' }] },
    { id: 'after', on: 'c03_up', do: [{ a: 'peep.exit' }, { a: 'fork', do: [24, { a: 'quiet', off: true, drop: true }, { a: 'flag.set', flag: 'c03_hush', value: false }] }, 2.5,{ a: 'env', exposure: 0.84, dread: 0.35, ash: 0.7, t: 14 },
      { a: 'radio', lines: [['tomas', '…Still there?'], ['tomas', 'That\'s the black smoke. I\'ve heard it described. Heavier than air, he said. Finds the low ground. Finds you in it.'],
        ['wren', 'I thought the count would drop. It didn\'t. Forty people in that queue and the count didn\'t move at all.'],
        ['tomas', 'Across the upper floors to the end house, then down. It\'ll have left powder. Powder keeps your feet. Walk round it if you can.']] }] },
    // in the powder, passing the last of the queue: shapes, and one handbell lying in the gutter
    { id: 'bell', on: { all: ['c03_up', { enter: { at: BELLEND, r: 7 } }] }, do: [{ a: 'caption', text: 'He rang it at every one of them. Then he ran.', t: 6 }, { a: 'sound.sting', kind: 'loss', vol: 0.6 }] },
    // ---------------------------------------------------------------- the hatch: did the bale come down?
    { id: 'home', on: baleHome, do: [{ a: 'flag.set', flag: 'bale', value: true, save: true }, { a: 'load.remove', id: 'bale' }, { a: 'toast', text: 'The bale goes down the hatch' }] },
  ],
};

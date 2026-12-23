// c09 — QUARANTINE (Act III, Days 66–72). Bible: BIBLE.md lines 968–1044 (1042: the free-play Pens' new start lines,
// which are lore.PEN_START). Entered straight from c08; c10 follows directly.
// Level `pensworks` (the Pens, inside). Night, fog, green mood. No brief. Kit: nothing. You wake standing in Pen Nine.
// PART A (the row; about three minutes; three day cards): feet held (`hold` limit), eyes free. Once a card a Mender walks
// the row: EYES FRONT, five seconds inside about twenty degrees of straight ahead, or it stops at your place, the day goes
// dark and the card begins again. Day 67: the woman beside you coughs and is walked away down the row (`look`, 6 s), then a
// cutscene at the ash ring, which ends on the faces of the rows.
// PART B (the lull): the flyer comes round every 55 s for 12 s; anyone not standing still in a row when its light is on
// them is held. The strip heap, the pack, the grate (Dace, or a thieves' rope); the gallery, and a cutscene: twelve up the
// ramp, twelve off THE COUNT (2,016 → 2,004). Then a Gleaner brings baskets to Pen Eleven, the Menders go to it, and there are three
// minutes: lift Wren or Halloran (CHOICE 3: lifting IS the choice, `saved`), carry them to the grate by the heap.
// Soft fails (dark, one line, back to where the part began): looked round in a pass; held by the flyer; a Mender's
// reach; the grate's clock. Checkpoints: 2 the lull, 3 the gallery (the choice may be remade).
// Who walks: 3 Menders (scripted), the flyer (a Vigil, steered by this file), the Still (a kneeling machine over the ramp,
// scripted), a Pyre at the ring (once), a Gleaner at Pen Eleven (once).
// Flags: saved ('wren' | 'halloran'), truce (read). Pages: P32 (a stall post, Pen Nine), P33 (the strip heap), P34 (Pen
// Six), P35 (given in the drain: `pages`).
// Co-op: both wake in the row; the Mender reads everyone's eyes, the flyer holds the host's runner; either may lift, and
// from then the other has to get to the grate and hold it (`usepoint 'hold'`; a minute in all without anyone on it shuts it).
import { MISSION_META } from '../hub.js';
import { campChoice } from '../../director/camp.js';
import './c09_fx.js';

// the level's own arithmetic (camplevels pensworks: pens 1–6 south band, 7–12 north, eleven rows of twelve, facing north)
const PX = (p) => -75 + ((p - 1) % 6) * 30, PZ = (p) => (p <= 6 ? -85 : -29), ST = (p, r, k) => [PX(p) + (k - 6.5) * 1.1, PZ(p) + (r - 1) * 2.2 + 0.95];
const ME = ST(9, 9, 6), WREN = ST(9, 9, 8), HAL = ST(9, 8, 4.4), WOMAN = ST(9, 9, 5), AISLE = ME[1] + 1.15, LANE = ME[1] + 0.72, RING = [PX(9), PZ(9) + 28.2];
const GAL = [104.5, -24], PACK = [89.5, -66.5], GRATE = 'grate_heap';
// ---- the rows: one crowd a pen, one `queue` order a row (snapped), with places left empty for the people who are actors
const rowsOf = (id, p, rows, gaps = {}) => { const out = []; let skip = 0; for (const r of rows) { const g = gaps[r] || []; let a = 1; for (let k = 1; k <= 13; k++) { if (k === 13 || g.includes(k)) { const n = k - a; if (n > 0) { out.push({ a: 'crowd.queue', id, at: [PX(p) + ((a + k - 1) / 2 - 6.5) * 1.1, ST(p, r, 1)[1]], yaw: 0, cols: n, gap: 1.1, snap: true, sel: { skip, first: n } }); skip += n; } a = k + 1; } } } return { n: skip, do: out }; };
const P9 = rowsOf('p9', 9, [1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 9], { 7: [6], 8: [4, 5, 6], 9: [5, 6, 8], 10: [6], 11: [6] }); // (nobody straight in front of you: the ash ring is at the end of that line; the two places straight behind you are empty: that is where the camera stands; and Halloran, who says place five and is as good as in it, stands half a place out so that his head is not a third of your picture) (facing north, your right hand is −x: the woman is at place 5, Wren two to your left at 8. Row nine is ordered last, so its places 1–4 are figures n−9 … n−6 and can be told to close up by `skip`/`first`)
const SHIFT = { a: 'crowd.queue', id: 'p9', at: [PX(9) - 3.3, ME[1]], yaw: 0, cols: 4, gap: 1.1, sel: { skip: P9.n - 9, first: 4 } };
const PENS = [['p8', 8, [5, 6, 7, 8, 9, 10, 11]], ['p10', 10, [5, 6, 7, 8, 9, 10, 11]], ['p11', 11, [8, 9, 10, 11]], ['p12', 12, [9, 10, 11]], ['p5', 5, [9, 10, 11]], ['p6', 6, [8, 9, 10, 11]]].map(([id, p, rows]) => ({ id, p, ...rowsOf(id, p, rows) }));
const crowds = [{ a: 'crowd', id: 'p9', n: P9.n, at: [PX(9), PZ(9) + 12], r: 4, seed: 9, push: true }, ...P9.do, ...PENS.flatMap((q) => [{ a: 'crowd', id: q.id, n: q.n, at: [PX(q.p), PZ(q.p) + 12], r: 4, seed: q.p }, ...q.do])];
const inRows = (x, z) => { const bx = ((x + 90) % 30 + 30) % 30 - 15; return Math.abs(bx) < 7.2 && Math.abs(x) < 97 && ((z > -86 && z < -59.5) || (z > -30 && z < -3.5)); };

// ---- what the host keeps in its head (one waiter, every frame): the Mender's reading of your eyes, the flyer, the grate's clock
const S9 = (D) => D.c09 || (D.c09 = { eyes: null, phase: '', vt: 0, pass: false, soon: false, held: 0, fail: '', timer: 0, chase: false, cT: 0, un: 0 });
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function tick(D, R, dt) {
  const S = S9(D), p = R.player; if (R.over || p.dead) return; const busy = !!D.cs || !!D.choice || p.cine;
  if (S.eyes && !busy) { const off = Math.abs(p.camPitch - 0.1) > 0.5 || !!D._who('any', (h) => !h.downed && Math.abs(wrap(h === p ? h.camYaw : h.camYaw ?? h.h.yaw)) > 0.36); /* (everyone in the row: a guest's facing rides its snapshot) */ S.eyes.bad = off ? S.eyes.bad + dt : Math.max(0, S.eyes.bad - dt * 2); if (S.eyes.bad > 0.3) S.eyes.fail = true; }
  const lull = S.phase === 'lull' || S.phase === 'carry', V = D.actors.flyer && D.actors.flyer.al;
  if (lull && !busy && !S.fail) { // the flyer: forty-three seconds round the far side, twelve over you
    const high = p.pos.y > 3; if (!high) S.vt += dt; const c = S.vt % 55; S.soon = c >= 35 && c < 43 && !high; S.pass = c >= 43 && !high;
    if (V) { const a = S.vt * 0.045 + 2.2, d = c < 20 ? 125 : c < 43 ? 125 - (c - 20) / 23 * 85 : Math.abs(c - 49) / 6 * 40, tx = Math.max(-108, Math.min(108, p.pos.x + Math.sin(a) * d)), tz = Math.max(-104, Math.min(112, p.pos.z + Math.cos(a) * d)), dx = tx - V.pos.x, dz = tz - V.pos.z, L = Math.hypot(dx, dz), sp = Math.min(24, L * 1.2); if (L > 0.5) { V.pos.x += dx / L * sp * dt; V.pos.z += dz / L * sp * dt; V.yaw = Math.atan2(dx, dz); } V.speed = sp; }
    if (S.pass) { const safe = high || (inRows(p.pos.x, p.pos.z) && (p.speedNow || 0) < 0.45) || (V && Math.hypot(V.pos.x - p.pos.x, V.pos.z - p.pos.z) > 60); S.held = safe ? Math.max(0, S.held - dt * 0.6) : S.held + dt; p.detect = Math.max(p.detect || 0, Math.min(1, S.held / 2.4)); if (S.held > 2.4) S.fail = 'vigil'; } else S.held = Math.max(0, S.held - dt);
  }
  if (S.phase === 'carry' && !busy && !S.fail) { // the grate's three minutes; then ten seconds more while a Mender walks to shut it
    S.timer -= dt; if (S.timer < -10) S.fail = 'timer';
    if (S.chase && D.coop) { S.un = D.u.using('hold') ? Math.max(0, S.un - dt * 2) : S.un + dt; if (S.un > 60) S.fail = 'timer'; } // (two of you: one lifts, and the other has a minute in all to get to the grate and keep it open)
    if (S.chase && (S.cT -= dt) <= 0) { S.cT = 0.4; for (const id of ['m2', 'm3']) { const A = D.actors[id], m = A && A.al; if (!m) continue; const d = Math.hypot(m.pos.x - p.pos.x, m.pos.z - p.pos.z); if (d < 1.5) S.fail = 'mender'; else if (d < 15) m.goTo = { x: p.pos.x, z: p.pos.z, sp: 2.05 }; } }
  }
}
const brain = (D, R) => { const S = S9(D); if (S.on) return; S.on = true; D.bg.push({ age: 0, max: 1e9, done(dt) { tick(D, R, dt); return false; } }); const V = D.actors.flyer && D.actors.flyer.al; if (V) V.sc = (self) => { self.speed = self.speed || 0; }; };
// a retry from a checkpoint: what the first parts did is done (the look steps are the director's own: their record is set by hand)
const skipTo = (n) => (D, R) => { D.setFlag('c09_e1', true); D.setFlag('c09_look', true); D.setFlag('c09_eyes', 3); D.setFlag('c09_ring', true); D.x.stepDone[1] = true; if (n >= 3) { for (const f of ['c09_heap', 'c09_pack', 'c09_gal', 'c09_grate']) D.setFlag(f, true); D.x.stepDone[6] = true; if (!R.player.bag.some((i) => i.id === 'q_pack')) R.player.bag.push({ id: 'q_pack', n: 1 }); } };
const choose = (who) => (D, R) => { campChoice(D.book, 'saved', who); D.setFlag('saved', who, false); D.emit('choice', 'saved'); const S = S9(D); S.chase = true; }; /* (CHOICE 3 has no panel: the bible makes the lift the choice. It is written the way a `choice` writes it: camp.choices and the flag) */
const note = (x, z, mark, items, label = 'the page') => ({ a: 'call', fn: (D, R) => { R.dropLoot(x, z, 'body', (items || [{ id: 'note', n: 1 }]).map((i) => ({ ...i })), label, { mark: true, markLabel: mark }); } }); /* (not the `loot` action: the marker is to say what it is. A fresh list each time: the pack is emptied by being taken, and a second go at the night has to find it full) */

const AIR = { fog: 0x14262a, top: 0x05090c, hor: 0x23403f, hemi: 0x4f7371, dens: 0.42 }; // (the lull: the same dark, thinner. All four colours, always: a mood without one turns it white)
const RED = 0xa01414, TEA = 0xc9a86a, glass = (v, c) => ({ par: ['trough_w', 'trough_e'].map((id) => [{ a: 'prop.call', id, method: 'setFill', args: [v, c] }]) }); // (the Still's two glasses, along the head of the ramp)

// ---- words
const L = (who, text, t) => ({ a: 'say', who, text, t, wait: true });
const HALL = 'halloran', BEHIND = 'behind', WOM = 'woman'; // (lore SPEAKERS: "THE MAN BEHIND YOU", "THE WOMAN ON YOUR RIGHT")
// ---- EYES FRONT: one pass of the row by Mender `m`, west to east along the aisle a metre in front of your face. Sets c09_ok on a clean pass.
const pass = (m) => [
  { a: 'flag.set', flag: 'c09_ok', value: false }, { a: 'alien', id: m, kind: 'mender', at: [ME[0] - 9.5, AISLE] }, { a: 'prop.spawn', id: 'lamp', kind: 'carried', args: ['lantern'], at: [ME[0] - 9.5, AISLE], y: 1.75, collide: false, walk: false }, { a: 'c09_pale', id: 'lamp' }, 0.6,
  { a: 'warn', text: 'EYES FRONT — look straight ahead.', t: 7.5 }, { a: 'nudge', to: [ME[0], ME[1] + 30], t: 1.6, k: 2.4 }, 2.2,
  { a: 'call', fn: (D) => { S9(D).eyes = { bad: 0, fail: false }; } }, { a: 'alien.walk', id: m, to: [ME[0] + 8.5, AISLE], speed: 3.4 }, { a: 'prop.move', id: 'lamp', to: [ME[0] + 8.5, AISLE], speed: 3.4, turn: false },
  { a: 'until', until: (D) => S9(D).eyes && S9(D).eyes.fail, max: 5 }, { a: 'prop.remove', id: 'lamp' },
  { a: 'if', if: (D) => S9(D).eyes && S9(D).eyes.fail, then: [
    { a: 'call', fn: (D) => { S9(D).eyes = null; } }, { a: 'alien.walk', id: m, to: [ME[0] + 0.2, AISLE], speed: 6 }, { a: 'sound.sting', kind: 'dread', vol: 0.7 }, 0.7, { a: 'fade', to: 'black', t: 0.9 }, 1.1, /* (the bible's "the lamp whites the screen": the house rule is no full-screen white, so it stops at your place, close, and the day goes out) */
    { a: 'toast', text: 'You looked. It stopped at your place. The day begins again.' }, 1.2,
  ], else: [{ a: 'call', fn: (D) => { S9(D).eyes = null; } }, { a: 'flag.set', flag: 'c09_ok' }, 1.2] },
];
// a day card, played until its pass is clean (`done` is the flag that ends it; six tries, then the Mender lets it go)
const day = (done, title, body) => ({ a: 'repeat', n: 6, do: [{ a: 'if', if: { not: { flag: done } }, then: [{ a: 'segment', at: ME, yaw: 0, title, t: 2.8, wait: true }, { a: 'limits', hold: true, noCrouch: true, noWeapons: true, noUse: true }, ...body] }] });

export default {
  id: 'c09', chapter: 3, name: 'Quarantine', level: 'pensworks', time: 0, def: { env: 'night' }, weather: 'fog', ...MISSION_META.c09,
  bare: true, silent: true, quiet: true, noTips: true, hud: 'plain', outfit: 'cardigan', noTomas: true, truce: 'magpie', // (they took everything: no sights, no weapon, no helmet)
  pages: ['P35'], // handed over in the drain as the mission ends (pages.js `given`): granted on completion, not picked up
  spawn: [ME[0], ME[1], 0],
  cast: { wren_by: { n: 'Wren', role: '', c: '#7fd6e0' } /* (she is beside you: not "Radio room") */, n_wren: { tint: [0.5, 0.62, 0.66] }, n_hal: { tint: [0.62, 0.66, 0.58] }, woman: { tint: 'brown' } },
  brief: '',
  steps: [
    { type: 'script', flag: 'c09_look', text: 'EYES FRONT. Look straight ahead' },
    { type: 'look', at: RING, t: 6, cone: 20, within: 60, label: 'The ash ring', text: 'Look at the ash ring, at the end of the pen' },
    { type: 'script', flag: 'c09_eyes', n: 3, text: 'EYES FRONT. Look straight ahead' },
    { type: 'script', flag: 'c09_heap', at: 'heap', label: 'The strip heap', text: 'Reach the strip heap, past Pen Six' },
    { type: 'script', flag: 'c09_pack', at: PACK, label: 'Your pack', text: 'Take your pack from the heap' },
    { type: 'script', flag: 'c09_gal', at: GAL, label: 'The gallery', text: 'Climb to the gallery: a stair at the warehouse wall' },
    { type: 'look', at: 'ramp', up: 3, t: 10, cone: 22, within: 200, label: 'The ramp', text: 'From the gallery, watch the ramp' },
    { type: 'deliver', load: 'person', to: GRATE, r: 4.5, n: 1, label: 'The grate', text: 'Carry one to the grate. You have not the legs for two' },
    { type: 'script', flag: 'c09_end', text: 'Down, after them' }, // (never ticked: with every step done the game's own line is "Extract: reach a marked hatch", and there is no hatch. `mission.end` ends the night)
  ],
  radio: { start: [], step: [] }, // (`silent`: nothing comes over a wire in here. The runner's two thoughts are said by the script)
  reward: {},
  outro: [ // (in the drain; text scene)
    ['wren', 'I counted. In there. I couldn\'t stop. Two thousand and four. It was nine thousand when I started listening.', { flag: 'saved', eq: 'wren' }],
    ['wren', 'Row eight. The doctor. Did he — no. No. You had one pair of arms.', { flag: 'saved', eq: 'wren' }],
    ['wren', 'He pushed this into my hand as you lifted me. His wrist-tag. He\'s written on the back.', { flag: 'saved', eq: 'wren' }],
    ['halloran', 'Four days and she goes up. I\'m sorry. I\'d have had you take her.', { flag: 'saved', eq: 'halloran' }],
    ['halloran', 'One more thing, and I\'d rather be wrong. Pen Four. Cough after cough in that pen, and never a first case.', { flag: 'saved', eq: 'halloran' }],
    ['halloran', 'The people in Pen Four had been near a carrier. Someone who gives the cold to everyone and never once shows it. Ten days cannot catch that.', { flag: 'saved', eq: 'halloran' }],
    ['magpie', 'Marlow\'s that way. There\'s a red sky over it. There\'s been a red sky over it since yesterday.', 'truce'],
    ['wire', 'Marlow\'s that way. There\'s a red sky over it. There\'s been a red sky over it since yesterday.', '!truce'],
  ],
  script: [
    // ---- the Pens as the night finds them
    { id: 'set', on: 'start', do: [
      { a: 'budget', crowd: 520, machines: 3 }, { a: 'c09_ring', to: 'off' }, { a: 'c09_shoes' }, { a: 'kit.strip' }, ...crowds,
      { a: 'npc', id: 'n_wren', at: WREN, yaw: 0 }, { a: 'npc', id: 'n_hal', at: HAL, yaw: 0 }, { a: 'npc', id: 'woman', at: WOMAN, yaw: 0, if: { flag: 'cp', lt: 2 } },
      { ...SHIFT, snap: true, if: { flag: 'cp', gte: 2 } }, /* (after Day 67 the far end of the row stands one place nearer) */
      { a: 'alien', id: 'm1', kind: 'mender', at: [PX(9) - 11, PZ(9) + 26.5] }, { a: 'alien', id: 'm2', kind: 'mender', at: [PX(9) + 11, PZ(9) + 26.5] }, { a: 'alien', id: 'm3', kind: 'mender', at: [PX(10), PZ(10) + 26.5] },
      { a: 'alien', id: 'flyer', kind: 'vigil', at: [70, 100] },
      { a: 'tripod', id: 'still', at: 'still', yaw: 180, boss: true, kneel: true }, { a: 'tripod.pose', id: 'still', pose: 'hood' },
      { a: 'prop.call', id: 'frame_w', method: 'setRunning', args: [true] }, { a: 'prop.call', id: 'frame_e', method: 'setRunning', args: [true] },
      { a: 'prop.call', id: 'trough_w', method: 'setFill', args: [0.12, 0xc9a86a] }, { a: 'prop.call', id: 'trough_e', method: 'setFill', args: [0.12, 0xc9a86a] },
      { a: 'sound.drone', level: 0.35 }, { a: 'call', fn: brain },
    ] },
    // ---- PART A: the row
    { id: 'row', on: 'start', if: { flag: 'cp', lt: 2 }, retry: false, do: [
      { a: 'fade', to: 'black', t: 0 }, { a: 'limits', hold: true, noCrouch: true, noWeapons: true, noUse: true }, { a: 'sound.heartbeat', bpm: 52, level: 0.5 }, 2.4,
      day('c09_e1', 'Day 66.', [
        { a: 'sound.heartbeat', level: 0 }, 1.5,
        L('you', 'Standing. In a row. I can\'t feel my feet. I don\'t mind, and I should.', 5.5),
        L(BEHIND, 'Don\'t turn your head. They dislike it. Speak forwards.', 5),
        L(HALL, 'Halloran. Surgeon. Row eight, place five. I\'ve been here thirty-six days, so you may take it I know the regulations.', 7.5),
        L(HALL, 'There\'s a sweetness in the air. It keeps you standing and stops you minding. It thins after dark, when the flyer is round the far side. I call that the lull.', 9),
        L(HALL, 'You\'ll be here ten days. They\'re very strict about the ten days.', 5),
        ...pass('m1'), { a: 'flag.set', flag: 'c09_e1', if: 'c09_ok' }, { a: 'flag.set', flag: 'c09_eyes', value: 1, if: 'c09_ok' },
      ]),
      { a: 'flag.set', flag: 'c09_e1' },
      day('c09_e2', 'Day 67.', [
        { a: 'if', if: { not: { flag: 'c09_ring' } }, then: [
          1, { a: 'sound.cough', kind: 'stifled', at: WOMAN, vol: 0.8 }, 1.6,
          L(WOM, 'It\'s nothing. It\'s the fog. I\'m not — tell them I\'m not.', 5), { a: 'sound.cough', kind: 'stifled', at: WOMAN, vol: 0.9 },
          // two Menders come down the row; a foot at each elbow, to the grey circle at the end of the pen
          { a: 'alien', id: 'm2', kind: 'mender', at: [WOMAN[0] + 7, AISLE] }, { a: 'alien', id: 'm3', kind: 'mender', at: [WOMAN[0] - 6.4, AISLE] },
          { a: 'alien.walk', id: 'm3', to: [WOMAN[0] - 1.7, AISLE], speed: 1.8 }, { a: 'alien.walk', id: 'm2', to: [WOMAN[0] + 0.9, AISLE], speed: 2.4, wait: true }, 0.8, /* (one from each end) */
          { a: 'tripod', id: 'ringpyre', at: [RING[0] + 3, RING[1] + 30], yaw: 185, caste: 'pyre' }, { a: 'tripod.walk', id: 'ringpyre', to: [RING[0] + 1.5, RING[1] + 11], speed: 2.6 },
          // out of her stall and away down the row in front of the others, one before her and one behind; then the grey circle, which from your place is a gap between heads (straight: the route-finder would take her right round the pen)
          { a: 'flag.set', flag: 'c09_look' }, { a: 'npc.walk', id: 'woman', to: [WOMAN[0] - 0.2, LANE], speed: 0.8, straight: true, wait: true, max: 3 }, { par: [[{ a: 'npc.walk', id: 'woman', to: [WOMAN[0] - 6.2, LANE], speed: 0.9, straight: true, wait: true }], [{ a: 'alien.walk', id: 'm3', to: [WOMAN[0] - 8.6, AISLE], speed: 1.05 }], [1.2, { a: 'alien.walk', id: 'm2', to: [WOMAN[0] - 4.6, AISLE], speed: 0.95 }]], max: 9 },
          { a: 'until', until: { step: 1 }, max: 3 },
          { a: 'cutscene', id: 'ring', max: 34, face: [ME[0], 4.5, ME[1] + 30], do: [ { a: 'c09_calm', k: 'dust', t: 11 },
            { a: 'npc.place', id: 'woman', at: [RING[0] - 5.2, RING[1] - 1.6] }, { a: 'alien', id: 'm2', kind: 'mender', at: [RING[0] - 6.6, RING[1] - 0.6] }, { a: 'alien', id: 'm3', kind: 'mender', at: [RING[0] - 5.4, RING[1] - 3.2] },
            { a: 'tripod.place', id: 'ringpyre', at: [RING[0] + 1, RING[1] + 12] }, { a: 'tripod.face', id: 'ringpyre', at: RING }, { a: 'tripod.eye', id: 'ringpyre', at: [RING[0] - 40, RING[1] + 6] }, /* (its lamp is held along the ring: left to itself it finds the rows, and at ten metres that is a white picture) */
            // over the last row's shoulders: she is walked on to it
            { a: 'cam.cut', pos: [RING[0] + 2.2, 1.95, RING[1] - 8.2], look: [RING[0] - 1.4, 1.2, RING[1]], fov: 44 }, { a: 'cam.shake', hand: 0.6 }, { a: 'cam.move', look: [RING[0] - 0.2, 1.7, RING[1]], t: 5.5, ease: 'io' },
            { a: 'npc.walk', id: 'woman', to: RING, speed: 1.05 }, { a: 'alien.walk', id: 'm2', to: [RING[0] - 1.7, RING[1] + 0.6], speed: 1 }, { a: 'alien.walk', id: 'm3', to: [RING[0] - 1.6, RING[1] - 1.4], speed: 0.9 }, 5.6,
            // a hood comes down to look at her
            { a: 'npc.face', id: 'woman', at: [RING[0] + 1, RING[1] + 12] }, { a: 'alien.walk', id: 'm2', to: [RING[0] - 5.5, RING[1] - 1.5], speed: 2.2 }, { a: 'alien.walk', id: 'm3', to: [RING[0] - 5, RING[1] - 3.6], speed: 2.2 },
            { a: 'cam.cut', pos: [RING[0] - 1.5, 1.3, RING[1] - 3.6], look: [RING[0] - 0.1, 4.4, RING[1] + 6], fov: 62 }, { a: 'tripod.pose', id: 'ringpyre', pose: 'hood' }, { a: 'cam.move', look: [RING[0], 2.7, RING[1] + 6], t: 5, ease: 'io' }, 4.2, { a: 'sound.cough', kind: 'stifled', at: RING, vol: 0.9 }, 1.4,
            // and the rows, who do not look. What happens is on their faces, once, and on nobody's face
            { a: 'cam.cut', pos: [RING[0] - 3.4, 1.55, RING[1] - 2.7], look: [RING[0] - 0.6, 1.35, RING[1] - 6.4], fov: 46 }, { a: 'cam.move', pos: [RING[0] - 2.9, 1.55, RING[1] - 3], t: 6, ease: 'linear' }, 1.2,
            { a: 'sound', name: 'tripod_charge', at: RING, vol: 0.8 }, 1.5, { a: 'despawn', id: 'woman' }, { a: 'fire', at: RING, t: 6 }, { a: 'sound', name: 'flare_ignite', at: RING, vol: 1 }, { a: 'sound', name: 'thud', at: RING, vol: 0.7, rate: 0.8 }, { a: 'smoke', at: RING, t: 14, size: 0.7 }, 3.6, // (not the machine's own beam: at eight metres that is a white screen, and the house rule is none)
          ] }, { a: 'despawn', id: 'woman' },
          { a: 'call', fn: (D, R) => { D.x.stepDone[1] = true; R._checkSteps(); } }, 0.8, { a: 'tripod.pose', id: 'ringpyre', pose: 'stand' }, { a: 'tripod.eye', id: 'ringpyre', at: [RING[0] + 6, RING[1] + 90] }, { a: 'tripod.walk', id: 'ringpyre', to: [RING[0] + 6, RING[1] + 60], speed: 2.8 }, /* (and it looks where it is going) */
          // the Menders come back and close the gap: everyone one place along
          { a: 'alien.walk', id: 'm2', to: [WOMAN[0] + 6, AISLE], speed: 2.6 }, { a: 'alien.walk', id: 'm3', to: [WOMAN[0] + 4, AISLE], speed: 2.6, wait: true },
          { ...SHIFT, speed: 0.7 }, 2.6,
          L(HALL, 'Yes. That\'s the regulation. Cough inside the ten days and it\'s the ring.', 5.5),
          L(HALL, 'Ten days clean and you go up the ramp. They aren\'t cruel. They\'re scrupulous. I have worked in worse-run hospitals.', 8),
          { a: 'despawn', id: 'ringpyre' }, { a: 'flag.set', flag: 'c09_ring' },
        ] },
        ...pass('m2'), { a: 'flag.set', flag: 'c09_e2', if: 'c09_ok' }, { a: 'flag.set', flag: 'c09_eyes', value: 2, if: 'c09_ok' },
      ]),
      { a: 'flag.set', flag: 'c09_look' }, { a: 'flag.set', flag: 'c09_ring' }, { a: 'call', fn: (D, R) => { D.x.stepDone[1] = true; R._checkSteps(); } },
      day('c09_e3', 'Day 72. Dusk.', [
        1, ...pass('m1'),
        { a: 'if', if: 'c09_ok', then: [
          L(HALL, 'I\'ve been up that ramp. They turned me back at the top: eczema on my wrists, and they didn\'t care for it. So I\'ve had the tour.', 8),
          L(HALL, 'They feed on us, and they\'re afraid of the food. Our common cold kills them. So they burn whoever coughs and keep the rest ten days, to be sure.', 9),
          L(HALL, 'The big machine on the ramp counts rows in. When it has enough clean blood, no cough can hurt them. After that, I imagine, they stop being careful with us.', 9.5),
          L(HALL, 'Your friend has had the cold and thrown it off, by the look of her. That\'s the blood they prize. Row nine goes up on its tenth day. Four days from now.', 9.5),
          L(HALL, 'Tonight the fog\'s thick. If you can move in the lull — I can\'t. My ankle went in the basket. But you might.', 7),
          { a: 'flag.set', flag: 'c09_e3' },
        ] },
      ]),
      { a: 'flag.set', flag: 'c09_e3' }, { a: 'flag.set', flag: 'c09_eyes', value: 3 },
    ] },
    // ---- PART B: the lull
    { id: 'lull', on: { any: [{ done: 'row' }, { flag: 'cp', eq: 2 }] }, if: { flag: 'cp', lt: 3 }, retry: false, do: [
      { a: 'call', fn: skipTo(2) },
      { a: 'alien', id: 'm1', kind: 'mender', at: [PX(8) - 9, PZ(8) + 26.5] }, { a: 'alien', id: 'm2', kind: 'mender', at: [PX(7), PZ(7) + 27] }, { a: 'alien', id: 'm3', kind: 'mender', at: [PX(8) + 9, PZ(8) + 27] },
      { a: 'segment', at: ME, yaw: 0, title: 'Day 72. The lull.', t: 3, cp: 2, wait: true }, { a: 'limits', off: true },
      { a: 'call', fn: (D) => { const S = S9(D); S.phase = 'lull'; S.vt = 6; S.held = 0; S.fail = ''; } }, { a: 'emit', event: 'c09_vigil' },
      note(ST(9, 9, 1)[0] - 1.6, ME[1] - 0.2, 'Scratched on a stall post'), note(PACK[0], PACK[1], 'Your pack', [{ id: 'q_pack', n: 1 }, { id: 'note', n: 1 }], 'your pack'), note(PX(6) + 8.5, PZ(6) + 25.5, 'In a child\'s hand'),
      1.2, L(HALL, 'The heap is past Pen Six, where they strip people. Your things will be there if the thieves haven\'t had them.', 7),
    ] },
    { id: 'heap', on: { enter: { at: 'heap', r: 20 } }, if: (D) => S9(D).phase === 'lull', do: [{ a: 'flag.set', flag: 'c09_heap' }, { a: 'caption', text: 'Shoes. In thousands.', t: 4 }] },
    { id: 'pack', on: { pick: 'q_pack' }, do: [
      { a: 'flag.set', flag: 'c09_heap' }, { a: 'flag.set', flag: 'c09_pack' }, { a: 'kit.set', weapons: [], bag: [['mask', 1]], knife: true, keep: ['q_pack', 'note'] }, { a: 'toast', text: 'Your pack: the knife, one mask, the dead handset, Wren\'s dictaphone. No guns.' }, 2.5,
      { a: 'if', if: 'truce', then: [
        L('magpie', 'Mole. You\'re on the wrong side of the floor. …Christ. They got you. How long?', 6),
        L('magpie', 'This grate, three minutes from when the tall one next brings baskets, then I\'m gone. Bring whoever you can carry. One. You\'ve not the legs for two.', 9),
      ], else: [{ a: 'caption', text: 'A thieves\' rope. Somebody comes and goes by this drain.', t: 6, wait: true }] },
      { a: 'flag.set', flag: 'c09_grate' },
    ] },
    // ---- the gallery: twelve up the ramp, twelve off the count
    { id: 'gal', on: (D, R) => S9(D).phase === 'lull' && R.player.pos.y > 3.4 && R.player.pos.x > 100, if: 'c09_pack', do: [
      { a: 'flag.set', flag: 'c09_gal' }, { a: 'world', mood: AIR }, { a: 'counter', id: 'count', label: 'The count', value: 2016 }, { a: 'sound.ticking', rate: 2, level: 0.5 }, { a: 'tripod.horn', id: 'still', phrase: 'hymn' }, glass(0.12, TEA),
      { a: 'crowd', id: 'row2', n: 12, at: [0, 43], y: 6, form: 'rows', cols: 2, gap: 1.25, yaw: 0, seed: 2, floor: true, push: false, avoid: false }, /* (y 6: a figure is stood on the highest floor under that, which is the ramp; asked from nought they waded up inside it) */
      { a: 'alien', id: 'm1', kind: 'mender', at: [4, 41] }, { a: 'alien', id: 'm2', kind: 'mender', at: [-4, 34] },
      { a: 'nudge', to: 'ramp', t: 2 }, 1.6,
      // (a hundred metres off in fog it was a smudge behind the runner's own head. The bible allows a locked ten seconds; it is worth forty)
      { a: 'cutscene', id: 'ramp', max: 60, face: 'ramp', do: [
        { a: 'c09_see', on: true }, { a: 'cam.cut', pos: [18, 2.2, 27], look: [0, 5, 62], fov: 44 }, { a: 'cam.shake', hand: 0.6 }, { a: 'cam.move', pos: [15, 2.2, 30], look: [0, 5.4, 64], fov: 40, t: 7, ease: 'io' },
        { a: 'crowd.walk', id: 'row2', path: [[0, 48], [0, 66], [0, 77]], w: 1.5, speed: 1.3, then: 'vanish' }, { a: 'alien.walk', id: 'm1', to: [4, 64], speed: 1.25 }, { a: 'alien.walk', id: 'm2', to: [-4, 58], speed: 1.25 }, 6.5,
        // from behind the last of them
        { a: 'cam.cut', pos: [1.9, 2.1, 40], look: [0, 6.6, 74], fov: 46 }, { a: 'cam.move', pos: [1.9, 3.2, 47], look: [0, 6.8, 76], t: 8, ease: 'linear' }, 7,
        // from in front: their faces, and every pen behind them
        { a: 'cam.cut', pos: [2, 6.7, 70.5], look: [0, 4.6, 58], fov: 50 }, { a: 'cam.move', pos: [2, 6.9, 71.5], look: [0, 4.9, 60], t: 7, ease: 'linear' }, 6,
        // the lip. One off the count for each
        { a: 'cam.cut', pos: [-7.4, 6.5, 69], look: [0, 5.7, 75.5], fov: 54 },
        ...Array.from({ length: 12 }, (_, k) => [{ a: 'until', until: { crowd: 'row2', gone: k + 1 }, max: k ? 3 : 14 }, { a: 'counter', id: 'count', add: -1 }, { a: 'sound', name: 'thud', at: 'ramp_top', vol: 0.5, rate: 1.7 }, ...(k === 5 ? [glass(0.4, RED)] : k === 9 ? [glass(0.7, RED)] : [])]).flat(), 0.6,
        // the glass
        { a: 'cam.cut', pos: [-13, 7.4, 64], look: [-6.5, 6.2, 75], fov: 46 }, { a: 'cam.move', pos: [-12.4, 7.2, 66], fov: 42, t: 7, ease: 'linear' }, glass(1, RED), { a: 'tripod.horn', id: 'still', phrase: 'long' }, 3.6, glass(1, TEA), 3.2,
        { a: 'cam.cut', pos: [0, 2, 36], look: [0, 7, 76], fov: 40 }, { a: 'cam.move', fov: 37, t: 5, ease: 'linear' }, 0.8, { a: 'caption', text: 'Nobody comes down the other side.', t: 4.4, wait: true },
      ] }, { a: 'c09_see', on: false }, { a: 'call', fn: (D, R) => { D.x.stepDone[6] = true; R._checkSteps(); } }, { a: 'counter', id: 'count', value: 2004 }, { a: 'despawn', id: 'row2' }, 0.8,
      L('you', 'Twelve up the ramp. Twelve off the count. That\'s what it has been counting.', 6.5),
      glass(0.15, TEA), { a: 'sound.ticking', rate: 1, level: 0.25 },
      { a: 'checkpoint', n: 3 }, { a: 'emit', event: 'c09_carry' },
    ] },
    // ---- three minutes: the Gleaner at Pen Eleven, the Menders gone to it, one pair of arms (also where a retry and a soft fail begin again)
    { id: 'carry_cp', on: 'start', if: { flag: 'cp', eq: 3 }, retry: false, do: [{ a: 'call', fn: skipTo(3) }, { a: 'kit.set', weapons: [], bag: [['mask', 1]], knife: true, keep: ['q_pack', 'note'] }, { a: 'counter', id: 'count', label: 'The count', value: 2004 }, { a: 'sound.ticking', rate: 1, level: 0.25 }, 0.3, { a: 'emit', event: 'c09_carry' }] },
    { id: 'carry', on: { event: 'c09_carry' }, once: false, cooldown: 0.5, do: [
      { a: 'if', if: (D) => S9(D).phase !== 'lull', then: [{ a: 'segment', at: GAL, yaw: 270, title: 'Day 72. The lull.', sub: 'The gallery', t: 2.4, wait: true }, { a: 'limits', off: true }, { a: 'emit', event: 'c09_vigil' }] },
      { a: 'world', mood: AIR }, { a: 'load.remove', id: 'l_wren' }, { a: 'load.remove', id: 'l_hal' },
      { a: 'npc', id: 'n_wren', at: WREN, yaw: 0, name: 'WREN' }, { a: 'npc', id: 'n_hal', at: HAL, yaw: 0, name: 'DR HALLORAN' },
      { a: 'load', id: 'l_wren', kind: 'person', on: 'n_wren', at: WREN, label: 'Wren', w: 32 }, { a: 'load', id: 'l_hal', kind: 'person', on: 'n_hal', at: HAL, label: 'Dr Halloran', w: 32 },
      { a: 'tripod', id: 'reap', caste: 'gleaner', at: [PX(11) + 4, 64], yaw: 180, caught: 3 }, { a: 'tripod.walk', id: 'reap', to: [PX(11) + 2, PZ(11) + 36], speed: 3 },
      { a: 'alien', id: 'm1', kind: 'mender', at: [PX(10) + 12, PZ(10) + 27] }, { a: 'alien', id: 'm2', kind: 'mender', at: [PX(10), PZ(10) + 27.5] }, { a: 'alien', id: 'm3', kind: 'mender', at: [PX(10) - 9, PZ(10) + 27] },
      { a: 'alien.walk', id: 'm1', to: [PX(11) + 4, PZ(11) + 30], speed: 2.6 }, { a: 'alien.walk', id: 'm2', to: [PX(11), PZ(11) + 30.5], speed: 2.6 }, { a: 'alien.walk', id: 'm3', to: [PX(11) - 4, PZ(11) + 30], speed: 2.6 },
      { a: 'call', fn: (D) => { const S = S9(D); S.phase = 'carry'; S.timer = 180; S.fail = ''; S.held = 0; S.chase = false; S.un = 0; if (S.vt % 55 > 20) S.vt = 8; } }, /* (a fresh three minutes never begins under the light) */
      { a: 'c09_ring', to: 'far' }, { a: 'c09_clock', s: 180 }, { a: 'usepoint', id: 'hold', off: true }, { a: 'toast', text: 'THE GRATE: 3:00' }, { a: 'tripod.horn', id: 'reap', phrase: 'horn' },
      { a: 'objective', title: 'ONE PAIR OF ARMS', text: 'Wren, row nine. Dr Halloran, row eight. Carry one to the grate by the heap.' },
    ] },
    { id: 'lift_w', on: { event: 'lift:l_wren' }, once: false, cooldown: 0.2, do: [
      { a: 'despawn', id: 'n_wren' }, { a: 'call', fn: choose('wren') }, { a: 'emit', event: 'c09_back' },
      { a: 'if', if: { not: { flag: 'c09_sw' } }, then: [{ a: 'flag.set', flag: 'c09_sw' }, L('wren_by', '…two thousand and four. Two thousand and four. It\'s nearly…', 5.5), L(HALL, 'Quite right. She\'s the one they want. Don\'t let them have her. Go on. …Well, go ON.', 6.5)] },
    ] },
    { id: 'lift_h', on: { event: 'lift:l_hal' }, once: false, cooldown: 0.2, do: [
      { a: 'despawn', id: 'n_hal' }, { a: 'call', fn: choose('halloran') }, { a: 'emit', event: 'c09_back' },
      { a: 'if', if: { not: { flag: 'c09_sh' } }, then: [{ a: 'flag.set', flag: 'c09_sh' }, L(HALL, 'Me? You\'re a fool. She\'s worth— no. I\'m not going to argue. Left foot\'s the bad one.', 7), 1.5, L('wren_by', '…two thousand and four…', 4)] },
    ] },
    // lifting either turns the Menders back
    { id: 'back', on: { event: 'c09_back' }, once: false, cooldown: 0.2, do: [{ a: 'c09_calm', k: 'names', t: 4.6 }, { a: 'warn', text: 'THE MENDERS HAVE TURNED BACK', t: 4 }, { a: 'alien.walk', id: 'm2', to: [ME[0] + 3, PZ(9) + 26.5], speed: 2.3 }, { a: 'alien.walk', id: 'm3', to: [HAL[0], PZ(9) - 2.5], speed: 2.3 },
      { a: 'if', if: { coop: true }, then: [{ a: 'usepoint', id: 'hold', at: GRATE, r: 3, label: 'Hold the grate', time: 600, noise: 0 }, 2, { a: 'objective', title: 'HOLD THE GRATE', text: 'One carries. The other keeps it open.' }] }] }, /* (co-op: a Mender comes to shut it if nobody has it for a minute in all) */
    // the clock runs out: a Mender walks to the grate; ten seconds
    { id: 'shut', on: (D) => S9(D).phase === 'carry' && S9(D).timer <= 0 && !S9(D).fail, once: false, cooldown: 30, do: [{ a: 'warn', text: 'THE GRATE — a Mender is coming to shut it', t: 6 }, { a: 'alien', id: 'm1', kind: 'mender', at: [PX(6) + 16, PZ(6) + 31] }, { a: 'alien.walk', id: 'm1', to: GRATE, speed: 3.4 }] },
    { id: 'out', on: { deliver: 'l_wren' }, do: [{ a: 'call', fn: (D, R) => { campChoice(D.book, 'saved', 'wren'); D.setFlag('saved', 'wren', false); S9(D).phase = 'out'; } }, { a: 'emit', event: 'c09_out' }] },
    { id: 'out_h', on: { deliver: 'l_hal' }, do: [{ a: 'call', fn: (D, R) => { campChoice(D.book, 'saved', 'halloran'); D.setFlag('saved', 'halloran', false); S9(D).phase = 'out'; } }, { a: 'emit', event: 'c09_out' }] },
    { id: 'down', on: { event: 'c09_out' }, do: [{ a: 'c09_clock', off: true }, { a: 'c09_ring', to: 'off' }, { a: 'usepoint', id: 'hold', off: true }, { a: 'limits', off: true }, { a: 'counter', id: 'count', off: true },
      { a: 'cutscene', id: 'drain', max: 20, handback: false, do: [ // (whoever you carried has gone down first; then you)
        { a: 'load.remove', id: 'l_wren' }, { a: 'load.remove', id: 'l_hal' }, { a: 'player.place', at: [105.3, -61.3], yaw: 315 }, { a: 'cam.cut', pos: [100.6, 2.3, -56.2], look: [104, 0.5, -60], fov: 46 }, { a: 'cam.move', pos: [103, 2.1, -58.6], look: [104, -0.4, -60.1], t: 7, ease: 'in' },
        0.6, { a: 'caption', text: 'Down.', t: 3 }, { a: 'sound.sting', kind: 'hope', vol: 0.5 }, { a: 'say', who: 'magpie', text: 'One. I said one and you brought one. First time a mole\'s ever done what I said.', t: 6.4, wait: true, if: 'truce' }, { a: 'if', if: { not: 'truce' }, then: [3.6] }, { a: 'fade', to: 'black', t: 1.2, wait: true },
      ] }, { a: 'fade', to: 'black', t: 0 }, { a: 'mission.end', quiet: true }] }, /* (down the drain is the end of it: nobody is asked to find the grate a second time) */
    // ---- the flyer's round, as the players are told of it (the rule itself is `tick`)
    { id: 'vigil', on: { event: 'c09_vigil' }, do: [{ a: 'repeat', n: 80, do: [
      { a: 'c09_ring', to: 'far' }, { a: 'until', until: (D) => S9(D).soon || S9(D).pass || S9(D).phase === 'out', max: 70 }, { a: 'if', if: (D) => S9(D).phase === 'out', then: [{ a: 'stop' }] }, { a: 'c09_ring', to: 'near' }, { a: 'warn', text: 'THE FLYER — get into a row', t: 6 },
      { a: 'until', until: (D) => S9(D).pass || !S9(D).soon, max: 12 },
      { a: 'if', if: (D) => S9(D).pass, then: [{ a: 'c09_ring', to: 'over' }, { a: 'limits', slow: true, noSprint: true }, { a: 'warn', text: 'STAND IN THE ROW. STAND STILL.', t: 11 }, { a: 'until', until: (D) => !S9(D).pass, max: 14 }, { a: 'limits', off: true }] }, 2,
    ] }] },
    // ---- soft fails: it goes dark, one line, back to where this part began
    { id: 'fail', on: (D) => !!S9(D).fail, once: false, cooldown: 1.5, do: [
      { a: 'sound.sting', kind: 'loss', vol: 0.6 }, { a: 'fade', to: 'black', t: 0.7 }, 0.9,
      { a: 'toast', text: 'The light held you in the open. They walked you back to your row.', if: (D) => S9(D).fail === 'vigil' },
      { a: 'toast', text: 'A Mender had you by the elbow.', if: (D) => S9(D).fail === 'mender' },
      { a: 'toast', text: 'The grate is shut. The rope is gone.', if: (D) => S9(D).fail === 'timer' },
      { a: 'limits', off: true },
      { a: 'if', if: (D) => S9(D).phase === 'carry', then: [{ a: 'call', fn: (D) => { const S = S9(D); S.phase = 'again'; S.fail = ''; S.held = 0; } }, { a: 'fade', to: 'black', t: 0.4 }, 0.5, { a: 'emit', event: 'c09_carry' }],
        else: [{ a: 'player.place', at: ME, yaw: 0 }, { a: 'call', fn: (D) => { const S = S9(D); S.fail = ''; S.held = 0; S.vt = 4; } }, 0.6, { a: 'fade', to: 'clear', t: 1.4 }] },
    ] },
    // (saved = wren) the card in Halloran's hand: his wrist-tag, read in the drain
    { id: 'tag', on: { hub: true, ok: true, complete: true }, if: { flag: 'saved', eq: 'wren' }, do: [{ a: 'cards', list: ['Pen Four burned whole. Cough after cough, and never a first case.\n\nThose people had been near a carrier: someone who gives it to everyone and never shows it.\n\nTen days cannot catch that.'] }] },
  ],
};

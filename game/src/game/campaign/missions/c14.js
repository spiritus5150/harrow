// c14 — BRING OUT YOUR DEAD (Act V, Days 80–90). Bible: BIBLE.md lines 1318–1398. Offered only when flags.path is 'alone'
// or 'column' (needs: 'path'; on the long road c15b replaces c14 and c15). c15 follows directly (MISSION_META).
// Four parts, about 13 minutes (A 4 · B 3 · C 1½ · cutscene 1 · D 3½), a checkpoint at each:
//   A  The walk   cp 1 at the first ring. Forced slow walk up the middle of Cattle Market Street to the Pens gate with
//                 ONE live button: FIRE rings the bell. Three rules, each taught by its caption the first time it is
//                 broken: ring at least every five seconds, do not stop, do not kneel until it bows. Break one and the
//                 nearest Pyre's lamp comes round; three seconds more and it fires: black, and you are at the corner
//                 again (no death screen, no reload). Look back, and whoever is behind you lifts a hand. Then the Bellman
//                 comes round the gate, bows, and the live button is CROUCH: it waits as long as you do. The basket.
//   B  The row    cp 2. Pen Eleven, row four, place six: feet held, eyes free. Seven day cards, THE COUNT falling in
//                 twelves. On every card but the last a Mender walks the aisle and your eyes are your own until it is
//                 near: from four metres short of your place to four metres past it, EYES FRONT, or it comes to you, the
//                 row gets down, and the card starts again (the third try at a card is forgiven). The ticking says how
//                 near it is. On two cards it stops in front of you. The starred cards put the thing you want to look at
//                 beside you (Day 84) and behind you (Day 86).
//                 One small choice (ours, not the bible's; no words in it): on one day the person at place seven sways.
//                 Hold USE and you have their hand; let go before the Mender is there. Held (c14_hand), they stand: they
//                 are the last ahead of you on the ramp and turn round to you at the lip, they take one belly release in
//                 the Still, and Day 89 sways half as much. Alone and not held, the place is empty the next morning. On
//                 the column road it is Mrs Adeyemi ("I can't feel my feet"), and Garrick holds her if you do not.
//   C  The ramp   cp 3. In file, Garrick first, you last: the file moves when you move. Stop and it stops, and the
//                 Menders come up behind; nothing fails. THE COUNT 12 → 1 as each one crosses the lip. Then it is quiet
//                 and the last step is yours to take.
//   CUT 1 "The draught" (60 s): fourteen machines in a ring, the Hymn, FOUND unanswered, the first one kneels.
//   D  The fall   cp 4. On the Still's floor at 30 % health, unarmed: two belly releases (5 s each), the latch wheels of
//                 Pens Nine, Six and Two (6 s each), marked shadows where the canopy comes down, the Still falls along
//                 its ramp 150 s after waking, the Bellman's last bow at the gate.
// ONE LEVEL (`pens_street`): Cattle Market Street and the Pens. The walk is the bible's own 180 m, corner to gate, due
// north on x = 0; m is metres from the corner, at(m, off) the point (off to the walker's right). The cross street is at m 70.
// The engine's limits the staging works round: the basket is a camera rise; NPCs do not path up the Still's ramp unless
// told `straight: true` (Garrick is; Wren, who follows, is placed at its foot).
// The white coat, the bell in the hand and the open hands are c14_fx.js (`c14.look`, on every device); the
// Still's belly and the corner of the Office are built in c14_sets.js.
// Variants: path (alone | column: Odile, Mrs Adeyemi and the column walk behind, stand in the row, take Pen Two), amias
// (spared: the Choir kneel along both kerbs), saved (halloran: Wren is in the Still; wren: P48 lies in the ash ring of
// Pen Nine), truce (the Magpies open Pen Six from below), column ({column} in Odile's count).
// Flags set (saved): freed = 60 when the mission starts, + 130 for each pen opened (lore.freedFor): ending card 3.
// Co-op: both walk and ring (a bell each); both kneel; side by side in the row; either can turn any release or wheel.
// The script is the host's: the pace cap, the stop rule and the early-kneel rule read the HOST's runner (a guest is held
// by the same limits but is not judged); EYES FRONT judges both; both wake at 30 % health.
// Taste (bible 1395): a walk into danger, not a death scene. The runner is alive at the end of every version.
import { MISSION_META } from '../hub.js';
import { COOP_VARIANTS } from '../coop.js';
import { freedFor } from '../lore.js';
import './c14_fx.js';

// ---- the walk's line: Cattle Market Street, from the corner due north. m = metres from the corner; at(m, off) = the point, off metres to the walker's right (−x).
const GZ = -106, Z0 = -282, PACE = 1.3, STOP = 142, zAt = (m) => Z0 + m, at = (m, off = 0) => [-off, Z0 + m];
// ---- Pen Eleven: place k of row r (camplevels stall()); the aisle the Mender walks is in front of row four (row five is left empty)
const PX = (k) => +(45 + (k - 6.5) * 1.1).toFixed(2), RZ = (r) => +(-29 + (r - 1) * 2.2 + 0.95).toFixed(2), AZ = -19.5, ME = [54.5, AZ], MW = [35.5, AZ], MY = [PX(6), AZ + 0.1];
const COL = { flag: 'path', eq: 'column' }, ALONE = { flag: 'path', ne: 'column' }, BIG = { flag: 'column', gte: 13 }, FAIL = 'c14_failA';
const STILL = [0, 92], RING = Array.from({ length: 13 }, (_, i) => { const a = (i / 13) * Math.PI * 2 + 0.25; return { id: 'm' + (i + 1), at: [Math.round(STILL[0] + Math.sin(a) * 58), Math.round(STILL[1] + Math.cos(a) * 58)], yaw: Math.round((a * 180) / Math.PI + 180) }; }), WALKIN = [[5, 2, 5], [6, 1.9, 4.4], [7, 2.1, 5.6], [4, 1.8, 4.2], [8, 1.7, 4]]; /* (which of the ring are seen walking in: index, from how far out as a multiple, speed) */
const PENS = { 9: [-15, -29], 6: [75, -85], 2: [-45, -85] }, HERD = [[-51, -39], [-34, -39], [-17, -39], [17, -39], [34, -39], [51, -39]]; /* (HERD: the lane between the pens, where the basket can see who is down there; clear of the road the Bellman takes) */
const cap = (text, t) => ({ a: 'caption', text, t }), say = (who, text, t) => ({ a: 'say', who, text, t });
const knee = (v) => ({ a: 'player.pose', crouch: v }), hands = (v) => ({ a: 'c14.look', hands: v });
const bail = () => ({ a: 'stop', if: FAIL }), upTo = (m) => [{ a: 'until', until: { any: [{ flag: 'c14_m', gte: m }, FAIL] }, max: 900 }, bail()];

// ---- the host's hand on it, once a frame (see the fork in `start`). Everything it DOES is a declared action sent through D.leaf, a flag or an event, so a guest sees the same.
const RING1 = { a: 'load.ring', id: 'bell1', t: 1.1 }, RING2 = { a: 'load.ring', id: 'bell2', t: 1.1 }, LAMP = { pyreA: { a: 'tripod.eye', id: 'pyreA', at: 'host' }, pyreB: { a: 'tripod.eye', id: 'pyreB', at: 'host' } }, LAMP_OFF = [{ a: 'tripod.eye', id: 'pyreA', off: true }, { a: 'tripod.eye', id: 'pyreB', off: true }];
const NEAR = 4.2, LIP = 66.6, FILE = ['garrick', 'odile', 'adeyemi', 'seven'], npcZ = (D, id) => { const A = D.actors[id]; return A && A.npc && !A.npc.dead ? A.npc.pos.z : 1e9; };
const TICK = [{ a: 'sound.ticking', rate: 2, level: 0.3 }, { a: 'sound.ticking', rate: 4, level: 0.55 }, { a: 'sound.ticking', rate: 8, level: 0.8 }], FRONT = { a: 'warn', text: 'EYES FRONT', t: 2 }; /* (the Mender's ticking, by how near your place it is) */
const FILE_GO = [{ a: 'crowd.walk', id: 'file', path: [[0, 69.8]], w: 0.5, speed: 0.8, then: 'vanish' }, ...FILE.map((id) => ({ a: 'npc.walk', id, to: [0, 4.6, id === 'odile' ? 72 : 65], speed: 0.8, straight: true }))], FILE_STOP = { a: 'crowd.stand', id: 'file' }; /* (Garrick, and whoever is last ahead of you, stop at the lip: each does one thing there) */
const COUNT_AT = Array.from({ length: 13 }, (_, n) => ({ a: 'counter', id: 'count', label: 'THE COUNT', value: n, low: 12 }));
const HEART = { a: 'sound.heartbeat', bpm: 96, level: 0.7 }, HEART_OFF = { a: 'sound.heartbeat', level: 0 }, DEC = { a: 'counter', id: 'count', label: 'THE COUNT', add: -12, low: 12 };
const TEACH = { ring: cap('Ring. Steady. One a second.', 3), walk: cap('Walk.', 2.4), kneel: cap('Not yet.', 2.4) }, CLOSE = [{ a: 'alien.walk', id: 'mC1', to: { of: 'host', dz: -2.2, dx: -1.1 }, speed: 2.4 }, { a: 'alien.walk', id: 'mC2', to: { of: 'host', dz: -2.2, dx: 1.1 }, speed: 2.4 }];
const BELL2 = { a: 'load', id: 'bell2', kind: 'handbell', at: [1.2, Z0], give: 'guest', fixed: true, label: 'Handbell', if: { coop: true } };
const ENV0 = { a: 'env', rain: 0, ash: 0, t: 0 };
/* clear: the first clear morning of the campaign (bible). Thin air, a pale sky, so the gate and the thing standing over the Pens can be seen from the corner */
const MOODS = { clear: { a: 'world', mood: { fog: 0xb4b8ae, top: 0x5f7886, hor: 0xd8d0b8, hemi: 0xd8d8cc, dens: 0.3, now: true } }, up: { a: 'world', mood: { fog: 0xa9aea6, top: 0x4a5a66, hor: 0xc9c6b4, hemi: 0xcfd6d2, dens: 0.0011 } }, dusk: { a: 'world', mood: { fog: 0x6d665f, top: 0x1c2733, hor: 0x8c7a6a, hemi: 0.6, dens: 0.0042 } }, fall: { a: 'world', mood: { fog: 0x5a554f, top: 0x1c2733, hor: 0x8c7a6a, hemi: 0.6, dens: 0.0075 }, sun: 1, t: 1.6 },
  basket: { a: 'world', mood: { fog: 0x767d78, top: 0x34485a, hor: 0xd9bf94, hemi: 0x4c5659, dens: 0.16, sun: 0.4 } }, /* (up over it with the sun just clear of the wall: the ground still dark) */
  belly: { a: 'world', mood: { fog: 0x05080a, top: 0x0a1014, hor: 0x0a1014, hemi: 0x18242a, dens: 1.7, sun: 0, now: true } }, office: { a: 'world', mood: { fog: 0x4a4640, top: 0x141c28, hor: 0xb0774c, hemi: 0x0d1014, dens: 0.004, sun: 0, now: true } }, duskNow: { a: 'world', mood: { fog: 0x6d665f, top: 0x1c2733, hor: 0x8c7a6a, hemi: 0.6, dens: 0.0042, sun: 1, now: true } } }; /* (the air of each part. dusk/fall: hemi and dens are as they were tuned by eye; world.setMood reads hemi as a colour and dens as a multiple of the environment's) */
const mood = (k) => [MOODS[k]];
const HELD = [...Object.values(MOODS), RING1, RING2, ...Object.values(LAMP), ...LAMP_OFF, HEART, HEART_OFF, DEC, TEACH.ring, TEACH.walk, TEACH.kneel, ...CLOSE, ...TICK, FRONT, ...FILE_GO, FILE_STOP, ...COUNT_AT]; /* (declared in a beat that never fires, so they have numbers on both devices) */
const st = (D) => D.c14 || (D.c14 = { part: '', t0: -1, ringT: 0, z0: null, wZ: 0, wT: 0, br: '', brT: 0, knT: -9, lamp: false, pass: false, off: 0, goT: 0, fails: {}, card: 0, counting: false, cT: 0, floor: 12, stillT: 0 });
const act = (D, a) => D.leaf(a, false, 0, true);
const rang = (D, S) => { S.ringT = D.simT; if (!D.flags.c14_rang) D.setFlag('c14_rang', true); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const PART = {
  // A: the pace, the line, and the three rules
  A(D, R, S, dt, t) {
    const pl = R.player, I = R.input, p = pl.pos; if (pl.cine || D.cs) { S.x0 = null; return; }
    if (S.x0 !== null) { const dx = p.x - S.x0, dz = p.z - S.z0, d = Math.hypot(dx, dz), lim = D.flags.c14_bow ? 0 : PACE * dt; if (d > lim) { p.x = S.x0 + (dx / d) * lim; p.z = S.z0 + (dz / d) * lim; } } /* (it has bowed: nobody takes another step) */
    p.x = Math.max(-3.5, Math.min(3.5, p.x)); p.z = Math.max(Z0 - 1, Math.min(zAt(STOP), p.z)); S.x0 = p.x; S.z0 = p.z; /* (the middle of the road, and never past where it stops) */
    const s = p.z - Z0, m = Math.max(0, Math.floor(s)); if (m !== D.flags.c14_m) D.setFlag('c14_m', m);
    if (I.pressed.fire && !D.flags.c14_bow) { act(D, RING1); rang(D, S); }
    if (!D.flags.c14_rules) { S.wS = s; S.wT = t; S.ringT = Math.max(S.ringT, t - 2); return; }
    if (t - S.wT >= 1) { S.adv = s - S.wS; S.wS = s; S.wT = t; }
    if (I.pressed.crouch && !D.flags.c14_bow) { if (t - S.knT < 3 && S.lamp) S.brT = 9; S.knT = t; }
    const kind = t - S.knT < 2.6 ? 'kneel' : t - S.ringT > 5 ? 'ring' : S.adv < PACE * 0.3 && m < STOP - 3 && !D.flags.c14_near ? 'walk' : '';
    if (!kind) { if (S.lamp) { S.lamp = false; for (const a of LAMP_OFF) act(D, a); act(D, HEART_OFF); } S.brT = 0; return; }
    if (!S.lamp) { S.lamp = true; S.br = kind; const far = (id) => { const T = D.tripod(id); return T ? Math.hypot(T.pos.x - p.x, T.pos.z - p.z) : 1e9; }, by = far('pyreA') < far('pyreB') ? 'pyreA' : 'pyreB'; D.setFlag('c14_by', by); act(D, LAMP[by]); act(D, HEART); act(D, TEACH[kind]); } /* (the nearer of the two) */
    S.brT += dt; if (S.brT >= 3) { S.lamp = false; S.brT = 0; S.knT = -9; D.setFlag('c14_rules', false); D.setFlag('c14_why', S.br); D.setFlag(FAIL, true); D.setFlag('c14_lampF', true); }
  },
  // B: THE COUNT falls in twelves to the card's floor; while a Mender is at your place everybody's eyes are judged (and their hands)
  B(D, R, S, dt, t) {
    const pl = R.player, X = D.x.counters.count; if (S.counting && X && X.v > S.floor && t - S.cT > (X.v - S.floor > 48 ? 1.3 : 3)) { S.cT = t; act(D, DEC); } /* (a row of twelve at a time; faster when a night without counting has to be made up) */
    if (S.card === 5 && S.pass && !D.cs) pl.camYaw += Math.sin((t - S.pT) * 0.8) * 0.32 * dt * (D.flag('c14_hand') ? 0.45 : 1); /* (Day 89: ten days without food. The head goes round by itself, and has to be brought back; less if somebody has your hand) */
    if (!S.pass || D.cs) return; const M =D.actors.mB1 && D.actors.mB1.al; if (!M) return; const dx = (M.pos.x - PX(6)) * S.dir, ad = Math.abs(dx), k = ad > 7 ? 0 : ad > NEAR ? 1 : 2; /* (dx < 0: it is coming; > 0: it has gone by) */
    if (k !== S.tk) { S.tk = k; act(D, TICK[k]); if (k === 2) act(D, FRONT); }
    if (dx > NEAR) { S.pass = false; D.setFlag('c14_passed', true); return; } if (k < 2) { S.off = 0; return; }
    let off = (!pl.dead && (Math.abs(wrap(pl.camYaw)) > 0.52 || Math.abs(pl.camPitch || 0) > 0.6)) || D.u.using('hand'); if (R.coop) for (const o of R.coop.list) if (o.net && !o.dead && Math.abs(wrap(o.camYaw ?? o.h.yaw)) > 0.6) off = true;
    if (off && (S.fails[S.card] | 0) < 2) { S.off += dt; if (S.off > 0.6) { S.pass = false; S.fails[S.card] = (S.fails[S.card] | 0) + 1; D.setFlag('c14_looked', true); } } else if (!off) S.off = 0;
  },
  // C: in file. The file goes when you go. The count is who has not yet crossed the lip; stand still and the Menders come up behind
  C(D, R, S, dt) {
    const pl = R.player, p = pl.pos, F = D.crowds.file, X = D.x.counters.count, co = R.coop && R.coop.partners ? R.coop.partners.size : 0; if (D.cs) return; if (Math.abs(p.x) > 1.6) p.x = 1.6 * Math.sign(p.x); if (p.z < 24) p.z = 24;
    let n = 0, back = 1e9; for (const id of FILE) { const z = npcZ(D, id); if (z < LIP) { n++; back = Math.min(back, z); } } if (F) for (let i = 0; i < F.n; i++) if (F.alive(i) && F.curZ[i] < LIP) { n++; back = Math.min(back, F.curZ[i]); }
    if (p.z > back - 1.7) p.z = Math.max(24, back - 1.7); /* (nobody goes ahead of the one in front) */
    n += (co ? 2 : 1) - (D.flags.c14_over | 0); if (X && n < X.v && n > 0) { act(D, COUNT_AT[n]); D.setFlag('c14_n', n); }
    const go = Math.hypot(R.input.move.x, R.input.move.y) > 0.12; S.stillT = go ? 0 : S.stillT + dt;
    if (go && S.halt) { S.halt = false; for (const a of FILE_GO) if (a.a !== 'npc.walk' || npcZ(D, a.id) < 64) act(D, a); if (S.closed) { S.closed = false; act(D, HEART_OFF); } }
    if (go && (S.goT += dt) > 1) { S.goT = 0; for (const a of FILE_GO) if (a.a === 'npc.walk') { const G = D.actors[a.id] && D.actors[a.id].npc; if (G && !G.path && G.pos.z < 64) act(D, a); } } /* (nobody gets left standing by a kerb or an elbow) */
    if (!go && !S.halt && S.stillT > 0.5) { S.halt = true; act(D, FILE_STOP); for (const id of FILE) { const G = D.actors[id] && D.actors[id].npc; if (G && G.pos.z < 64) G.path = null; } }
    if (S.stillT > 2.5 && !S.closed) { S.closed = true; act(D, CLOSE[0]); act(D, CLOSE[1]); act(D, HEART); }
  },
};
const tick = (D, R) => { const S = st(D), t = D.simT, dt = S.t0 < 0 ? 0 : Math.min(0.1, t - S.t0); S.t0 = t; if (dt <= 0 || R.over) return;
  const f = PART[S.part]; if (f) f(D, R, S, dt, t); };
const part = (k) => ({ a: 'call', fn: (D, R) => { const S = st(D); S.part = k; S.x0 = null; S.lamp = false; S.brT = 0; S.knT = -9; S.pass = false; S.ringT = D.simT; S.wT = D.simT; S.wS = R.player.pos.z - Z0; S.adv = 9; S.stillT = 0; S.closed = false; S.halt = true; } });
const passOn = (i) => ({ a: 'call', fn: (D) => { const S = st(D); S.card = i; S.pass = true; S.dir = i % 2 ? 1 : -1; S.tk = -1; S.off = 0; S.pT = D.simT; D.setFlag('c14_passed', false); D.setFlag('c14_looked', false); } });
const count = (on, floor) => ({ a: 'call', fn: (D) => { const S = st(D); S.counting = on; if (floor !== undefined) S.floor = floor; S.cT = D.simT; } });
const opened = { a: 'call', fn: (D) => { const n = Math.min(3, (D.flags.c14_pens | 0) + 1); D.setFlag('c14_pens', n); D.setFlag('freed', freedFor(n), true); } };

// ---- Part B's cards. One card = its title, its scene, then the Mender's pass. A card whose pass is failed is played again by the loop it sits in.
const floorOf = (i) => 12 + 12 * Math.round((33 * (6 - i)) / 7);
const SPEED = [1.7, 1.9, 1.35, 2.1, 1.45, 1.8], HALT = [1, 5]; /* (it does not always come at the same pace, and on two of the days it stops in front of you) */
const pass = (i, after = []) => { const [from, to] = i % 2 ? [MW, ME] : [ME, MW], halt = HALT.includes(i); return [
  { a: 'alien', id: 'mB1', kind: 'mender', at: from }, passOn(i), { a: 'alien.walk', id: 'mB1', to: halt ? MY : to, speed: SPEED[i] },
  ...(halt ? [{ a: 'until', until: { any: [{ near: ['mB1', MY], r: 1.5 }, 'c14_looked'] }, max: 12 }, { a: 'if', if: { not: 'c14_looked' }, then: [2.6, { a: 'alien.walk', id: 'mB1', to, speed: SPEED[i], if: { not: 'c14_looked' } }] }] : []),
  { a: 'until', until: { any: ['c14_passed', 'c14_looked'] }, max: 15 }, { a: 'sound.ticking', level: 0 },
  { a: 'if', if: 'c14_looked', then: [ /* it saw you look. It comes to your place; the row gets down; nothing is said; the day begins again */
    { a: 'alien.walk', id: 'mB1', to: MY, speed: 3.2 }, HEART_B(), { a: 'crowd.cower', id: 'r4a', stagger: 0.4 }, { a: 'crowd.cower', id: 'r4b', stagger: 0.4 }, { a: 'npc.pose', id: 'garrick', pose: 'kneel' }, { a: 'warn', text: 'EYES FRONT', t: 3 }, 4.2,
    { a: 'crowd.stand', id: 'r4a', stagger: 1 }, { a: 'crowd.stand', id: 'r4b', stagger: 1 }, { a: 'npc.pose', id: 'garrick', pose: 'stand' }, { a: 'sound.heartbeat', level: 0 }, { a: 'fade', to: 'black', t: 0.8 }, 0.9, { a: 'fade', to: 'clear', t: 0.2 },
  ], else: [...after, { a: 'flag.set', flag: 'c14_card', value: i + 1 }] }]; };
function HEART_B() { return { a: 'sound.heartbeat', bpm: 104, level: 0.8 }; }
const card = (i, title, body, noPass, after) => ({ a: 'if', if: { flag: 'c14_card', eq: i }, then: [{ a: 'card', title, t: 2.8, wait: true }, count(true, floorOf(i)), ...body, ...(noPass ? [{ a: 'flag.set', flag: 'c14_card', value: i + 1 }] : pass(i, after))] });
/* a segment that also moves a guest: no `wait: true` (a guest's device never finishes a waited action: DIRECTOR_REQUESTS), the seconds are counted here instead, and the guest is put at `g` while it is black */
const seg = (o, g) => ({ a: 'if', if: o.if === undefined ? true : o.if, then: [{ a: 'segment', yaw: 0, t: 0.2, ...o, if: undefined }, 1, { a: 'player.place', who: 'guest', at: g, yaw: o.yaw || 0, exact: true }, o.title ? o.t + 1.45 : 0.3] });
const once = (flag, list) => ({ a: 'if', if: { not: flag }, then: [...list, { a: 'flag.set', flag }] }); /* (what a starred card shows is shown once: a second try at the card is the pass alone) */
// The hand: whoever stands beside you (alone: a woman nobody names, on your right; column: Mrs Adeyemi, on your left) begins to go down as the Mender comes. There is just time before it is
// near; or you let it pass, and hold after. The Mender goes back for whoever is still going down when it has passed; Mrs Adeyemi has Garrick on her other side.
const sway = (id, k) => once('c14_sway', [{ a: 'npc.pose', id, pose: 'kneel' }, { a: 'sound.cough', kind: 'stifled', at: [PX(k), RZ(4)], vol: 0.35 }, { a: 'usepoint', id: 'hand', at: [PX(k), RZ(4)], r: 2.4, label: 'TAKE THEIR HAND', time: 2.4 }]);
const caught = (then) => [{ a: 'until', until: 'c14_hand', max: 5 }, { a: 'usepoint', id: 'hand', off: true }, { a: 'if', if: { not: 'c14_hand' }, then }];
const CARDS = [
  card(0, 'Day 80. Pen Eleven. Row four.', [2.5]),
  card(1, 'Day 81.', [once('c14_g', [{ a: 'npc', id: 'garrick', at: [PX(8), RZ(4)], yaw: 0 }]), 1.5, say('garrick', 'Runner? …They took my boots. I told them I was a warrant officer.', 6), 5]),
  card(2, 'Day 82.', [{ a: 'env', exposure: 0.8, t: 3 }, 1.5, say('garrick', 'I wasn\'t at Number Three gun. I\'ve told everyone in this row. Nobody minded. That\'s been the hard part.', 8), 6.5, { a: 'if', if: ALONE, then: [sway('seven', 5)] }], false, [
    { a: 'if', if: ALONE, then: caught([{ a: 'npc.pose', id: 'seven', pose: 'cower' }, { a: 'alien.walk', id: 'mB1', to: [PX(5), AZ], speed: 2.6 }, 3.4, { a: 'fade', to: 'black', t: 0.9 }, 1, { a: 'despawn', id: 'seven' }, { a: 'flag.set', flag: 'c14_lost', value: true, save: true }, { a: 'fade', to: 'clear', t: 0.2 }]) }]),
  card(3, 'Day 84.', [{ a: 'env', exposure: 1, t: 3 }, 2,
    { a: 'if', if: COL, then: [say('odile', 'Listen. Four days and not a cough in this pen. That\'s us. That\'s what we\'re for.', 7), 6], else: [once('c14_s84', [
      { a: 'sound.cough', kind: 'chesty', at: [PX(7), RZ(4)], vol: 1 }, 1.6, { a: 'sound.cough', kind: 'chesty', at: [PX(7), RZ(4)], vol: 1 }, { a: 'alien', id: 'mB2', kind: 'mender', at: MW }, { a: 'alien.walk', id: 'mB2', to: [PX(7), AZ], speed: 2.9 }, 3.4,
      { a: 'crowd.walk', id: 'lefty', path: [[PX(7), AZ], [36.5, AZ], [36.5, -3], [44, -0.8]], w: 0.4, speed: 2.6, then: 'stand' }, { a: 'alien.walk', id: 'mB2', to: [38, -3], speed: 2.4 },
      { a: 'fork', do: [13.5, /* (34 m at 2.6: he is at the ring. It fires four seconds into the Mender's pass: the thing you want to look at) */ { a: 'crowd.burn', id: 'lefty', from: [45, -0.8], dur: 1.2 }, { a: 'env', exposure: 1.3, t: 0.5 }, { a: 'sound.sting', kind: 'loss', vol: 0.7 }, 0.7, { a: 'env', exposure: 1, t: 1.6 }, 2, /* (one soft pulse of light on the row, never a white screen) */ { a: 'npc.walk', id: 'garrick', to: [PX(7), 0, RZ(4)], speed: 0.8, straight: true }, { a: 'npc.face', id: 'garrick', at: [PX(7), 60] }, { a: 'despawn', id: 'mB2' }] }, 9])] }]), /* (the row closes up: he is beside you now) */
  card(4, 'Day 86.', [{ a: 'env', exposure: 0.55, t: 3 }, 1.5,
    { a: 'if', if: COL, then: [once('c14_s86', [say('adeyemi', 'I can\'t feel my feet.', 3.5), 2.4, sway('adeyemi', 7), 1.1, say('odile', 'Count something. I do the board.', 4), 1])], else: [once('c14_s86', [
      { a: 'sound.cough', kind: 'stifled', at: [PX(7), RZ(6)], vol: 1 }, 2.4, { a: 'sound.cough', kind: 'stifled', at: [PX(4), RZ(6)], vol: 1 }, 0.9, { a: 'sound.cough', kind: 'chesty', at: [PX(9), RZ(6)], vol: 1 }, 1,
      { a: 'tripod.walk', id: 'pyreN', to: [45, -40], speed: 5.5 }, count(false), 5, { a: 'tripod.eye', id: 'pyreN', at: [45, -18] }, cap('Four coughs burned Pen Four. Tonight they need this pen more than they fear it.', 6), 6])] }], false, [{ a: 'if', if: COL, then: caught([{ a: 'npc.face', id: 'garrick', at: 'adeyemi' }, 0.6, { a: 'npc.pose', id: 'adeyemi', pose: 'stand' }, 1.6, { a: 'npc.face', id: 'garrick', at: [PX(8), 60] }]) }]),
  { a: 'if', if: { all: [ALONE, { flag: 'c14_card', eq: 5 }, { not: 'c14_dawn86' }] }, then: [{ a: 'flag.set', flag: 'c14_dawn86' }, { a: 'env', exposure: 1, t: 4 }, { a: 'tripod.eye', id: 'pyreN', off: true }, { a: 'tripod.walk', id: 'pyreN', to: [45, -150], speed: 5 }, 2, cap('They caught it standing near you. Nobody chose that. It is why you came.', 6), 6.5] },
  card(5, 'Day 89.', [{ a: 'env', exposure: 1.35, dread: 0.5, t: 5 }, 2, cap('You say your name. You say your street. You say: I read the meters.', 6), 6.5, say('garrick', 'When they walk us up, I go first. Don\'t argue. I want to do one thing first.', 7), 5.5]),
  card(6, 'Day 90. Ten days clean.', [{ a: 'env', exposure: 1, dread: 0, t: 3 }, { a: 'alien', id: 'mB1', kind: 'mender', at: ME }, { a: 'alien', id: 'mB2', kind: 'mender', at: MW }, { a: 'alien.walk', id: 'mB1', to: [PX(9), AZ], speed: 1.4 }, { a: 'alien.walk', id: 'mB2', to: [PX(3), AZ], speed: 1.4 }, 7], true),
];

// ---- Part D's pens: the people in one, and what opening it does
const penCrowd = (p) => ({ a: 'crowd', id: 'p' + p, n: 36, at: [PENS[p][0], PENS[p][1] + 3.2], form: 'rows', cols: 12, gap: 1.1, yaw: 0, seed: 20 + p, push: false });
const openPen = (p) => [{ a: 'prop.call', id: 'latch_' + p, method: 'turn', args: [1] }, { a: 'site', id: 'latch' + p, off: true }, { a: 'sound', name: 'thud', at: [PENS[p][0], PENS[p][1]], vol: 0.8 }, { a: 'crowd.run', id: 'p' + p, path: [[PENS[p][0], PENS[p][1] - 5], [0, PENS[p][1] - 5 < -90 ? -96 : -60], [0, -104], [0, -128]], w: 3, then: 'vanish' }, opened];
const shadow = (id, at) => [{ a: 'prop.spawn', id, kind: 'ashRing', args: [6.5], at, collide: false, walk: false }, { a: 'shake', amp: 0.25, rumble: true }, { a: 'sound', name: 'whine', at: STILL, vol: 0.7 }, 6, { a: 'shell', at, fly: 0.9, size: 1.5, hurt: 70 }, { a: 'shake', amp: 0.6 }, 2, { a: 'prop.remove', id }];

export default {
  id: 'c14', chapter: 5, name: 'Bring Out Your Dead', level: 'pens_street', time: 0, def: { env: 'dawn', tripods: 0, drones: 0 }, gleaners: 0, ...MISSION_META.c14,
  bare: true, silent: true, noTomas: true, quiet: true, hud: 'plain', truce: 'magpie', outfit: 'overcoat', outfitTint: [1, 1, 0.97], /* the Choir's white */
  spawn: [0, Z0, 0],
  cast: { odile: { name: 'ODILE', tint: 'brown' }, adeyemi: { name: 'MRS ADEYEMI', tint: [0.5, 0.42, 0.55] }, garrick: { name: 'GARRICK', tint: [0.36, 0.34, 0.27], outfit: 'cardigan' }, wren: { name: 'WREN', tint: 'blue' }, halloran: { name: 'HALLORAN', tint: 'grey' }, seven: { outfit: 'dress', tint: [0.42, 0.34, 0.36] } },
  brief: '',
  steps: [
    { type: 'script', flag: 'c14_walk', at: [0, GZ + 4], label: 'The Pens', text: 'Ring. Walk. Do not kneel until it bows' },
    { type: 'script', flag: 'c14_row', text: 'Stand in Pen Eleven, row four. EYES FRONT' },
    { type: 'script', flag: 'c14_ramp', at: [0, 68], label: 'The ramp', text: 'Walk up the ramp' },
    { type: 'script', flag: 'c14_fall', text: 'Turn both belly releases. Then open Pens Nine, Six, Two' },
  ],
  radio: { start: [], step: [] },
  reward: {},
  outro: [],
  script: [
    { id: 'held', on: { event: 'c14_never' }, do: HELD },
    // ---- every attempt: the kit (a coat and a bell), the clear sky, the larder's sixty already counted, and where this attempt begins
    { id: 'start', on: 'start', do: [
      { a: 'kit.set', weapons: [], bag: [], knife: false, armor: 0 }, { a: 'c14.look', on: true }, ...mood('clear'), { a: 'world', free: true }, ENV0, { a: 'budget', machines: 4, crowd: 400, props: 20 },
      { a: 'flag.set', flag: 'freed', value: freedFor(0), save: true }, { a: 'flag.set', flag: 'c14_pens', value: 0 },
      { a: 'fork', do: [{ a: 'repeat', n: 1000, do: [{ a: 'repeat', n: 1000, do: [{ a: 'call', fn: tick }] }] }] },
      { a: 'if', if: { flag: 'cp', gte: 2 }, then: [{ a: 'fade', to: 'black', t: 0 }, { a: 'flag.set', flag: 'c14_walk' }] }, { a: 'flag.set', flag: 'c14_row', if: { flag: 'cp', gte: 3 } }, { a: 'flag.set', flag: 'c14_ramp', if: { flag: 'cp', gte: 4 } },
      { a: 'flag.set', flag: 'c14_goA', if: { flag: 'cp', lt: 2 } }, { a: 'emit', event: 'c14_goB', if: { flag: 'cp', eq: 2 } }, { a: 'emit', event: 'c14_goC', if: { flag: 'cp', eq: 3 } }, { a: 'emit', event: 'c14_goD', if: { flag: 'cp', gte: 4 } },
    ] },

    // =========================================================== A  THE WALK
    { id: 'walkA', on: 'c14_goA', once: false, cooldown: 0, do: [ /* (a flag, not an event: the attempt before this one may still be dying when the lamp asks for the next) */
      knee(false), { a: 'flag.set', flag: 'c14_goA', value: false },{ a: 'flag.set', flag: FAIL, value: false }, { a: 'flag.set', flag: 'c14_rules', value: false }, { a: 'flag.set', flag: 'c14_rang', value: false }, { a: 'flag.set', flag: 'c14_bow', value: false }, { a: 'flag.set', flag: 'c14_near', value: false }, { a: 'flag.set', flag: 'c14_knelt', value: false }, { a: 'flag.set', flag: 'c14_m', value: 0 },
      { a: 'limits', hold: true, noWeapons: true }, part(''),
      ...[[{ not: 'c14_why' }, undefined, 3.2], [{ flag: 'c14_why', eq: 'ring' }, 'Ring. Steady. One a second.', 2.6], [{ flag: 'c14_why', eq: 'walk' }, 'Walk.', 2.6], [{ flag: 'c14_why', eq: 'kneel' }, 'Not yet.', 2.6]]
        .map(([c, sub, t]) => seg({ at: [0, Z0], title: 'Day 80. First light.', sub, t, if: c }, [1.5, Z0 + 0.2])),
      ...mood('clear'), ENV0, /* (said again once the title is over: a partner who joined during the load comes in with the level's own rain and night) */
      // who walks: two Pyres (one standing in the street, far up it, before the gate; one in the cross street, its hood over the roofs), a Mender in a doorway, a Listener, a Vigil on the pavement; the Bellman is not here yet
      { a: 'tripod', id: 'pyreA', at: [2, -168], yaw: 180, caste: 'pyre' }, { a: 'tripod', id: 'pyreB', at: [27, -212], yaw: -90, caste: 'pyre' }, { a: 'despawn', id: 'bellman' },
      { a: 'alien', id: 'mendA', kind: 'mender', at: at(42, -7.6) }, { a: 'alien', id: 'lisA', kind: 'listener', at: at(48, 5) }, { a: 'alien', id: 'vigA', kind: 'vigil', at: at(92, 7.4) },
      { a: 'if', if: { flag: 'amias', eq: 'killed' }, then: [{ a: 'alien', id: 'vigB', kind: 'vigil', at: at(112, -7.4) }] }, /* (the Choir are absent and there is a second light on the street) */
      { a: 'prop.spawn', id: 'rocket', kind: 'signalTower', at: 'rocket', collide: false, walk: false }, { a: 'despawn', id: 'still' }, { a: 'tripod', id: 'still', at: STILL, yaw: 180, boss: true, bar: false }, /* (over the end of the street from the first step: what the bell is walking to) */
      { a: 'load', id: 'bell1', kind: 'handbell', at: [0, Z0], give: 'host', fixed: true, label: 'Handbell' }, BELL2, hands(false), { a: 'birds', id: 'b1', at: at(16, 2), n: 12, t: 26, r: 9, settle: false },
      { a: 'if', if: { flag: 'amias', eq: 'spared' }, then: [ /* the Choir kneel along both kerbs, in their white coats */
        { a: 'crowd', id: 'kerbE', n: 26, at: at(8, -5.6), form: 'line', path: [at(8, -5.6), at(136, -5.6)], w: 0.8, pose: 'kneel', yaw: -90, seed: 4, push: false, tint: [1.15, 1.13, 1.05] }, { a: 'crowd', id: 'kerbW', n: 26, at: at(10, 5.6), form: 'line', path: [at(10, 5.6), at(138, 5.6)], w: 0.8, pose: 'kneel', yaw: 90, seed: 9, push: false, tint: [1.15, 1.13, 1.05] }] },
      { a: 'if', if: COL, then: [ /* the column, in sacking, adults only; Odile at your shoulder, Mrs Adeyemi behind her */
        { a: 'crowd', id: 'col', n: 12, at: at(-5.5), form: 'rows', cols: 2, gap: 1.2, yaw: 0, seed: 31, tint: 'pale', if: { not: BIG } }, { a: 'crowd', id: 'col', n: 24, at: at(-5.5), form: 'rows', cols: 3, gap: 1.15, yaw: 0, seed: 31, tint: 'pale', if: { all: [BIG, { flag: 'column', lt: 33 }] } }, { a: 'crowd', id: 'col', n: 42, at: at(-5.5), form: 'rows', cols: 3, gap: 1.15, yaw: 0, seed: 31, tint: 'pale', if: { flag: 'column', gte: 33 } }, /* (about as many as Odile counts) */
        { a: 'npc', id: 'odile', at: at(-1.4, 1.3), yaw: 0 }, { a: 'npc', id: 'adeyemi', at: at(-4, 1.5), yaw: 0 },
      ], else: [{ a: 'npc', id: 'odile', at: at(0.3, 1.7), yaw: 60 }] },
      // the quiet half-minute at the corner (the first time only: feet held, the bell not yet yours to ring), and what Odile has to say
      { a: 'if', if: { not: 'c14_why' }, then: [9, { a: 'nudge', to: [2, 9, -168], t: 3, k: 1.2 }, 7,
        { a: 'if', if: COL, then: [say('odile', 'By the left. Nobody run. Nobody sing. Mrs Adeyemi, that includes humming.', 7), 6],
          else: [say('odile', COOP_VARIANTS.c14_odile_corner, 2.6), 3.2, say('odile', 'You don\'t owe this. I want that said out loud before you ring. …Go on, then.', 7), 5.6] }] },
      { a: 'limits', slow: true, only: 'fire' }, part('A'), { a: 'c14.look', walk: 'A' }, 2.2, { a: 'warn', text: 'FIRE · RING', t: 4, if: { not: 'c14_rang' } }, /* (small, and after Odile has done speaking) */
      { a: 'until', until: 'c14_rang', max: 900 },
      // [first ring] a white rocket east; the near Pyre turns its hood and walks off toward it
      { a: 'checkpoint', n: 1, toast: false }, { a: 'prop.call', id: 'rocket', method: 'launch', args: ['white'] }, { a: 'battle', dir: 55, intensity: 0.5, color: 0xffffff },
      { a: 'if', if: COL, then: [{ a: 'crowd.follow', id: 'col', who: 'host' }, { a: 'npc.follow', id: 'odile', who: 'host', dist: 1.6, side: -1 }, { a: 'npc.follow', id: 'adeyemi', who: 'odile', dist: 1.5 }] },
      1.2, { a: 'tripod.face', id: 'pyreA', at: 'rocket' }, 2.2, { a: 'tripod.walk', id: 'pyreA', path: [[8, -149], [30, -148], [66, -152], [118, -190]], speed: 5 }, cap('Aubrey. One a minute.', 3.5), 3.8, bail(), /* (off the street by the open ground before the gate, and away behind the roofs) */
      cap('Ring. Steady. One a second.', 3.2), { a: 'flag.set', flag: 'c14_rules' }, { a: 'battle', off: true },
      ...upTo(32), { a: 'tripod.lod', id: 'pyreA', lod: 2 }, { a: 'alien.walk', id: 'mendA', to: at(44, -2.4), speed: 1.2 }, /* a Mender comes out of a doorway, waits in the road, and walks beside you for twenty metres; it looks in no mouths */
      ...upTo(42), { a: 'alien.walk', id: 'mendA', to: at(62, -2), speed: PACE },
      { ...cap('The Choir, on both kerbs, on their knees. No bell but yours.', 4), if: { flag: 'amias', eq: 'spared' } }, { ...cap('No white coats on the kerbs. No bell but yours.', 4), if: { flag: 'amias', eq: 'exposed' } }, { ...cap('No white coats on the kerbs. A second light up ahead, looking for them.', 4.5), if: { flag: 'amias', eq: 'killed' } }, /* (what was done with Brother Amias, as it looks from the middle of the road) */
      ...upTo(57), /* the second Pyre crosses directly in front, left to right, a foot coming down eight metres ahead: nothing left in the world but the bell. (While it crosses, the stop rule sleeps: a leg may be in your way. The bell rule does not.) */
      { a: 'flag.set', flag: 'c14_near' }, { a: 'sound.duck', t: 11, depth: 0.85 }, { a: 'sound.heartbeat', bpm: 84, level: 0.6 }, { a: 'tripod.walk', id: 'pyreB', to: [-52, -212], speed: 5 }, { a: 'until', until: { any: [(D) => { const T = D.tripod('pyreB'); return !T || T.pos.x < -14; }, FAIL] }, max: 16 }, { a: 'sound.heartbeat', level: 0 }, bail(),
      1.5, { a: 'flag.set', flag: 'c14_near', value: false },
      ...upTo(90), { a: 'prop.call', id: 'rocket', method: 'launch', args: ['white'] }, 2.6, bail(), { a: 'prop.call', id: 'rocket', method: 'launch', args: ['white'] },
      ...upTo(104), { a: 'tripod', id: 'bellman', nemesis: 'bellman', at: [34, GZ - 5], yaw: -90, force: true }, /* (behind the last roofs of the street: it cannot be seen until you are past them, and is not heard before it answers) */
      ...upTo(110), /* the bell is answered: one cracked note, a gap, two */
      { a: 'sound.bellToll', at: 'bellman', cracked: true, vol: 0.9 }, 3.2, bail(), { a: 'sound.bellToll', at: 'bellman', cracked: true, vol: 0.9 }, 1.5, { a: 'sound.bellToll', at: 'bellman', cracked: true, vol: 0.9 },
      { a: 'tripod.walk', id: 'bellman', path: [[12, GZ - 6], [1, GZ - 9], [0, zAt(STOP) + 11.5]], speed: 1.9 }, /* round the Pens gate and up the street toward you, tolling; it stops ten metres off */
      { a: 'if', if: COL, then: [1.5, say('adeyemi', 'Is that the one? …It\'s got a bell as well. Fancy.', 4.5), 4.6, bail(), say('odile', 'It has. Chin up.', 3)] },
      ...upTo(126), { a: 'sound.sting', kind: 'dread', vol: 0.7 }, { a: 'nudge', to: 'bellman', t: 3, k: 1 },
      ...upTo(138), { a: 'flag.set', flag: 'c14_near' }, { a: 'until', until: { any: [{ arrived: 'bellman' }, FAIL] }, max: 40 }, bail(), { a: 'tripod.face', id: 'bellman', at: 'host' }, 2.2, bail(),
      // it bows. The live button is CROUCH now; the bell is done
      { a: 'tripod.pose', id: 'bellman', pose: 'hood' }, 2.4, bail(), { a: 'flag.set', flag: 'c14_bow' }, { a: 'flag.set', flag: 'c14_rules', value: false }, { a: 'limits', slow: true, only: 'crouch' },
      { a: 'if', if: COL, then: [['odile', 0.5, 2.1], ['adeyemi', 0.2, -2]].flatMap(([id, m, off]) => [{ a: 'npc.follow', id, off: true }, { a: 'npc.walk', id, to: at(STOP + m, off), speed: 1.3 }]) }, /* (they come up level with you, one each side) */
      cap('Kneel. Hands open.', 5), { a: 'until', until: 'c14_knelt', max: 5.5 }, { a: 'warn', text: 'CROUCH · KNEEL', t: 4, if: { not: 'c14_knelt' } }, { a: 'until', until: 'c14_knelt', max: 12 }, { a: 'if', if: { not: 'c14_knelt' }, then: [cap('Kneel. Hands open.', 6), { a: 'until', until: 'c14_knelt', max: 1800 }] }, /* (it waits. So does everybody) */
      part(''), knee(true), hands(true), { a: 'limits', hold: true, noWeapons: true }, { a: 'crowd.kneel', id: 'col', stagger: 2.5, if: COL }, { a: 'npc.pose', id: 'odile', pose: 'kneel', if: COL }, { a: 'npc.pose', id: 'adeyemi', pose: 'kneel', if: COL },
      // the eye-stalk looks for a long time
      { a: 'c14.look', dim: 0.09, walk: '' }, { a: 'tripod.eye', id: 'bellman', at: 'host', t: 11 }, { a: 'sound.heartbeat', bpm: 70, level: 0.7 }, 6.5, cap('No fever. No cough. It was true. It has always been true.', 5.5), 6, { a: 'sound.heartbeat', level: 0 },
      // the claw, gently. From the basket: the whole Cradle in the morning light, the Pens, the Still with the sun on its glass
      { a: 'cutscene', id: 'basket', max: 46, hidePlayer: true, keepFade: true, handback: 'cut', do: [
        { a: 'cam.cut', pos: [1.6, 1.3, zAt(STOP) - 3], look: [0, 9, zAt(STOP) + 11], fov: 62 }, { a: 'cam.shake', hand: 1.2 }, ...mood('up'), /* (from where you knelt; the morning clears as you go up) */
        { a: 'if', if: COL, then: [{ a: 'tripod.eye', id: 'bellman', at: 'col', t: 5 }, { a: 'tripod.lift', id: 'bellman', crowd: 'col', n: 12, every: 0.9, dur: 2.6 }] },
        ...HERD.map(([x, z], i) => ({ a: 'crowd', id: 'h' + (i + 1), n: 40, at: [x, z], form: 'rows', cols: 8, gap: 1.8, yaw: 180, seed: 80 + i, push: false })), /* (rows, all facing what is coming) */
        1.2, ...mood('basket'), { a: 'c14.look', amb: 0.55 }, { a: 'cam.move', pos: [-6, 21, zAt(STOP) + 4], look: [0, 12, GZ + 90], t: 7, ease: 'io', wait: true }, { a: 'c14.look', dim: 1 },
        { a: 'tripod.walk', id: 'bellman', path: [[0, GZ + 6], [0, GZ + 62]], speed: 4.6, turn: 0.5 }, { a: 'cam.follow', of: 'bellman', off: [1.4, 17, 3], local: true, lag: 0.5 }, { a: 'cam.track', at: [0, 16, 92], lag: 0.6 },
        { a: 'env', exposure: 0.92, t: 4 }, 9, { a: 'if', if: COL, then: [{ a: 'caption', who: 'odile', text: '…and {column:w}. All present.', t: 5 }, 5.2] }, 3,
        { a: 'fade', to: 'black', t: 2.2 }, 2.4, { a: 'cam.track', off: true },
      ] }, { a: 'c14.look', amb: 1 }, { a: 'world', sun: 1, t: 0.5 },...HERD.map((_, i) => ({ a: 'despawn', id: 'h' + (i + 1) })),
      { a: 'flag.set', flag: 'c14_walk' }, { a: 'emit', event: 'c14_goB' },
    ] },
    // a guest's bell is the guest's own; every ring, anyone's, keeps the lamp off you
    { id: 'ring2', on: { press: 'fire:guest' }, once: false, cooldown: 0, do: [RING2, { a: 'call', fn: (D) => rang(D, st(D)) }] },
    { id: 'kneel', on: { press: 'crouch' }, once: false, cooldown: 0, if: 'c14_bow', do: [{ a: 'flag.set', flag: 'c14_knelt' }] },
    // look back from further up the street (alone): she is still at the corner. She lifts a hand
    { id: 'back', on: { look: 'odile', t: 1.1, cone: 16, within: 220 }, if: { all: [ALONE, { flag: 'c14_m', gte: 18 }, { not: FAIL }] }, do: [{ a: 'npc.face', id: 'odile', at: 'host' }, { a: 'npc.wave', id: 'odile', t: 3.5 }] },
    { id: 'backC', on: { look: 'col', t: 0.9, cone: 24, within: 40 }, if: { all: [COL, { flag: 'c14_m', gte: 8 }, { not: FAIL }, { not: 'c14_bow' }] }, do: [{ a: 'npc.wave', id: 'adeyemi', t: 2.5 }] }, /* (column: they are all still there. Mrs Adeyemi gives you a small one) */
    // the lamp: it fires; black; the corner
    { id: 'lamp', on: 'c14_lampF', once: false, cooldown: 0, do: [{ a: 'flag.set', flag: 'c14_lampF', value: false }, part(''), { a: 'limits', hold: true, noWeapons: true }, { a: 'tripod.fire', id: 'pyreA', at: 'host', t: 1.1, charge: 1.3, if: { flag: 'c14_by', eq: 'pyreA' } }, { a: 'tripod.fire', id: 'pyreB', at: 'host', t: 1.1, charge: 1.3, if: { flag: 'c14_by', ne: 'pyreA' } }, 1.6, { a: 'fade', to: 'black', t: 0.35 }, 0.6, { a: 'sound.heartbeat', level: 0 }, { a: 'tripod.cease', id: 'pyreA' }, { a: 'tripod.cease', id: 'pyreB' }, { a: 'fade', to: 'black', t: 0.4 }, 0.8, { a: 'flag.set', flag: 'c14_goA' }] },

    // =========================================================== B  THE ROW
    { id: 'rowB', on: { event: 'c14_goB' }, do: [
      part(''), { a: 'fade', to: 'black', t: 0 }, { a: 'limits', hold: true, noWeapons: true }, knee(false),
      ...['pyreA', 'pyreB', 'mendA', 'lisA', 'vigA', 'vigB', 'kerbW', 'kerbE', 'col', 'odile', 'adeyemi', 'rocket', 'still', 'bellman'].map((id) => ({ a: 'despawn', id })), { a: 'load.remove', id: 'bell1' }, { a: 'load.remove', id: 'bell2' }, hands(false),
      { a: 'flag.set', flag: 'c14_hand', value: false, save: true }, { a: 'flag.set', flag: 'c14_lost', value: false, save: true }, { a: 'tripod', id: 'still', at: STILL, yaw: 180, boss: true, bar: false },
      { a: 'tripod', id: 'bellman', nemesis: 'bellman', at: [-70, GZ + 150], yaw: 90, force: true, lod: 2 }, { a: 'tripod', id: 'pyreN', at: [45, -150], yaw: 0, caste: 'pyre' },
      ...mood('up'), ENV0, /* (the air the basket left: said again so a retry from this checkpoint has it too) */ ...[1, 2, 6, 7, 8].map((r) => ({ a: 'crowd', id: 'r' + r, n: 12, at: [45, RZ(r)], form: 'rows', cols: 12, gap: 1.1, yaw: 0, seed: 40 + r, push: false })),
      ...[4, 1].map((n) => ({ a: 'crowd', id: 'r3', n, at: [PX(n / 2 + 0.5), RZ(3)], form: 'rows', cols: n, gap: 1.1, yaw: 0, seed: 43, push: false, if: n === 1 ? { coop: true } : { not: { coop: true } } })), { a: 'crowd', id: 'r3b', n: 4, at: [PX(10.5), RZ(3)], form: 'rows', cols: 4, gap: 1.1, yaw: 0, seed: 44, push: false }, /* (nobody stands right behind you: that is where the camera is) */
      ...[4, 3].map((n) => ({ a: 'crowd', id: 'r4a', n, at: [PX(n / 2 + 0.5), RZ(4)], form: 'rows', cols: n, gap: 1.1, yaw: 0, seed: 51, push: false, if: n === 3 ? { coop: true } : { not: { coop: true } } })), { a: 'crowd', id: 'r4b', n: 4, at: [PX(10.5), RZ(4)], form: 'rows', cols: 4, gap: 1.1, yaw: 0, seed: 52, push: false },
      { a: 'crowd', id: 'q10', n: 24, at: [15, RZ(5)], form: 'rows', cols: 12, gap: 1.1, yaw: 0, seed: 53, push: false },
      /* place seven, on your left: alone, a man who will cough; column, Mrs Adeyemi. Place five, on your right: alone, a woman; column, Odile. Garrick comes to place eight on Day 81 */
      { a: 'if', if: COL, then: [{ a: 'npc', id: 'odile', at: [PX(5), RZ(4)], yaw: 0 }, { a: 'npc', id: 'adeyemi', at: [PX(7), RZ(4)], yaw: 0 }], else: [{ a: 'npc', id: 'seven', at: [PX(5), RZ(4)], yaw: 0 }, { a: 'crowd', id: 'lefty', n: 1, at: [PX(7), RZ(4)], form: 'rows', cols: 1, gap: 1, yaw: 0, seed: 57, push: false }] },
      { a: 'counter', id: 'count', label: 'THE COUNT', value: 408, low: 12 }, { a: 'flag.set', flag: 'c14_card', value: 0 },
      seg({ at: [PX(6), RZ(4)], cp: 2 }, [PX(4), RZ(4)]), /* (co-op: place four; whoever is at five stands between the two of you) */ { a: 'fade', to: 'clear', t: 0 }, part('B'),
      { a: 'repeat', n: 30, do: CARDS },
      { a: 'flag.set', flag: 'c14_row' }, { a: 'emit', event: 'c14_goC' },
    ] },

    { id: 'handOn', on: { event: 'usestart:hand' }, once: false, cooldown: 0, do: [{ a: 'npc.pose', id: 'seven', pose: 'stand' }, { a: 'npc.pose', id: 'adeyemi', pose: 'stand' }] },
    { id: 'handOk', on: { event: 'use:hand' }, do: [{ a: 'flag.set', flag: 'c14_hand', value: true, save: true }] },

    // =========================================================== C  THE RAMP
    { id: 'rampC', on: { event: 'c14_goC' }, do: [
      part(''), { a: 'fade', to: 'black', t: 0.8 }, 0.9, ...mood('up'), ...['r1', 'r2', 'r3', 'r3b', 'r6', 'r7', 'r8', 'r4a', 'r4b', 'q10', 'lefty', 'mB1', 'mB2', 'garrick', 'odile', 'adeyemi', 'seven', 'pyreN', 'still'].map((id) => ({ a: 'despawn', id })), knee(false), hands(false),
      { a: 'tripod', id: 'still', at: STILL, yaw: 180, boss: true, bar: false }, { a: 'c14.look', belly: 'mouth' }, { a: 'tripod', id: 'bellman', nemesis: 'bellman', at: [-70, GZ + 150], yaw: 90, force: true, lod: 2 },
      // twelve, in file: Garrick first; the row; whoever stood beside you, if they still do; you (co-op: the two of you) last
      ...[0, 1].flatMap((co) => [[COL, 8], [{ all: [ALONE, { not: 'c14_lost' }] }, 9], [{ all: [ALONE, 'c14_lost'] }, 10]].map(([c, n]) => ({ a: 'crowd', id: 'file', n: n - co, at: [0, 34], form: 'line', path: [[0, 32.5], [0, 54.5]], w: 0.5, yaw: 0, seed: 61, push: false, y: 5, floor: true, if: { all: [c, co ? { coop: true } : { not: { coop: true } }] } }))), /* (y 5 + floor: each takes the highest floor under five metres, so the file climbs the ramp) */
      { a: 'npc', id: 'garrick', at: [0, 2.9, 56.8], yaw: 0 }, { a: 'npc', id: 'odile', at: [0.2, 0, 31.6], yaw: 0, exact: true, if: COL }, { a: 'npc', id: 'adeyemi', at: [0, 0, 29.6], yaw: 0, exact: true, if: COL }, { a: 'npc', id: 'seven', at: [0, 0, 30.2], yaw: 0, exact: true, if: { all: [ALONE, { not: 'c14_lost' }] } },
      { a: 'alien', id: 'mC1', kind: 'mender', at: [-2.6, 18] }, { a: 'alien', id: 'mC2', kind: 'mender', at: [2.6, 18] },
      { a: 'counter', id: 'count', label: 'THE COUNT', value: 12, low: 12 }, { a: 'flag.set', flag: 'c14_over', value: 0 }, { a: 'env', exposure: 0.8, dread: 0.4, t: 0 },
      { a: 'limits', slow: true, noWeapons: true, noCrouch: true }, seg({ at: [0, 26.2], cp: 3 }, [0.9, 25.8]), { a: 'fade', to: 'clear', t: 1.5 }, part('C'), { a: 'c14.look', walk: 'C' },
      { a: 'sound.ticking', rate: 1, level: 0.5 }, { a: 'tripod.horn', id: 'still', phrase: 'hymn' },
      // (the file is walked from PART.C, by your feet.) Garrick at the lip: he goes first, not turning round
      { a: 'until', until: (D) => npcZ(D, 'garrick') > 64.2, max: 1800 }, 1.2, say('garrick', 'Point one.', 3), 2.6, { a: 'npc.walk', id: 'garrick', to: [0, 4.6, 72], speed: 0.9, straight: true },
      // the one in front of you turns round at the lip, once, and goes in
      ...['seven', 'adeyemi'].map((id) => ({ a: 'if', if: (D) => npcZ(D, id) < 1e8, then: [{ a: 'until', until: (D) => npcZ(D, id) > 64.2, max: 1800 }, { a: 'npc.face', id, at: 'host' }, 3, { a: 'npc.face', id, at: [0, 90] }, 0.8, { a: 'npc.walk', id, to: [0, 4.6, 72], speed: 0.8, straight: true }] })),
      { a: 'until', until: { any: [{ flag: 'c14_n', lt: 2 }, { all: [{ coop: true }, { flag: 'c14_n', lt: 3 }] }] }, max: 1800 }, cap(COOP_VARIANTS.c14_ramp_last, 4), { a: 'sound.stop', fade: 2.5 }, { a: 'sound.heartbeat', bpm: 62, level: 0.55 }, /* (everything above goes quiet. Nobody pushes. The step is yours) */
      { a: 'until', until: { enter: [-9, 66.8, 9, 80], who: 'any' }, max: 3600 }, { a: 'flag.set', flag: 'c14_over', value: 1 }, { a: 'until', until: { enter: [-9, 66.8, 9, 80], who: 'all' }, max: 20, if: { coop: true } },
      // over the lip: THE COUNT: 0. The ticking under the Hymn stops
      part(''), { a: 'c14.look', walk: '' }, { a: 'counter', id: 'count', label: 'THE COUNT', value: 0, low: 12 }, { a: 'sound.ticking', level: 0 }, { a: 'sound.heartbeat', level: 0 }, { a: 'limits', hold: true, noWeapons: true }, 1.6, { a: 'fade', to: 'black', t: 0.5 }, 1.2,
      { a: 'counter', id: 'count', off: true }, ...['garrick', 'odile', 'adeyemi', 'seven', 'mC1', 'mC2', 'file'].map((id) => ({ a: 'despawn', id })),
      { a: 'card', title: 'A red line in a glass pipe.', sub: 'Then pale, like weak tea.  Then up.', t: 6.5, wait: true }, { a: 'flag.set', flag: 'c14_ramp' },
      // ---- CUT 1 "The draught": Day 90, dusk. They came in from all over the district
      { a: 'env', mood: 'dusk', exposure: 1, dread: 0.2, t: 0 }, ...mood('dusk'), { a: 'budget', machines: 16 },
      ...RING.map((m) => ({ a: 'tripod', id: m.id, at: m.at, yaw: m.yaw, lod: 2, low: true })), { a: 'prop.call', id: 'trough_w', method: 'setFill', args: [1, 0xb8a06a] }, { a: 'prop.call', id: 'trough_e', method: 'setFill', args: [1, 0xb8a06a] },
      { a: 'cutscene', id: 'draught', max: 72, hidePlayer: true, keepFade: true, handback: 'cut', do: [
        // 1.1: from the Office window, over the shoulders of whoever is left to watch; then lower, over the pens, as they walk in
        { a: 'npc', id: 'off1', at: [35.4, 41.24, -120.3], yaw: 0, exact: true, outfit: 'overcoat', tint: 'grey' }, { a: 'npc', id: 'off2', at: [37.1, 41.24, -120.1], yaw: -12, exact: true, outfit: 'dress', tint: 'brown' }, ...['wren', 'halloran'].map((who) => ({ a: 'npc', id: who, at: [34.8, 41.24, -124.9], yaw: 180, exact: true, if: { flag: 'saved', eq: who } })),
        ...WALKIN.map(([i, k]) => ({ a: 'tripod.place', id: RING[i].id, at: [RING[i].at[0] * k, STILL[1] + (RING[i].at[1] - STILL[1]) * k], yaw: RING[i].yaw })), ...WALKIN.map(([i, , v]) => ({ a: 'tripod.walk', id: RING[i].id, path: [RING[i].at], speed: v })),
        { a: 'cam.cut', pos: [36.3, 42.95, -122.6], look: [6, 20, 60], fov: 34 }, { a: 'fade', to: 'clear', t: 1.6 }, { a: 'cam.push', by: 0.5, t: 6 }, { a: 'caption', text: 'Day 90. Dusk. They came in from all over the district to be dosed.', t: 6 }, 5.5,
        { a: 'cam.cut', pos: [22, 13, -34], look: [0, 12, 92], fov: 42 }, { a: 'cam.move', pos: [15, 15, -14], look: [0, 14, 92], t: 7, ease: 'io' }, 5, ...WALKIN.map(([i]) => ({ a: 'tripod.place', id: RING[i].id, at: RING[i].at, yaw: RING[i].yaw })),
        { a: 'cam.cut', pos: [70, 30, 20], look: [0, 10, 92], fov: 50 }, { a: 'cam.orbit', around: [0, 92], r: 100, h: 30, h1: 20, from: 135, to: 100, t: 12 }, 12, /* 1.2: fourteen machines in a ring round the Still, hoods lowered */
        { a: 'cam.cut', pos: [10, 2.2, 22], look: [0, 17, 92], fov: 58 }, { a: 'cam.move', pos: [6, 2.6, 30], t: 8 }, { a: 'sound.hornChorus', n: 14, spread: 0.6 }, { a: 'tripod.horn', id: 'still', phrase: 'hymn' }, { a: 'tripod.horn', id: 'm4', phrase: 'hymn' }, { a: 'tripod.horn', id: 'm10', phrase: 'hymn' }, 8, /* 1.3: the Hymn, by all of them */
        { a: 'prop.call', id: 'office_tally', method: 'setTally', args: [{ count: 0 }] }, ...mood('office'), ...['wren', 'halloran'].map((who) => ({ a: 'c14.look', office: who, if: { flag: 'saved', eq: who } })), { a: 'despawn', id: 'off2' }, { a: 'npc', id: 'off1', at: [35.4, 41.24, -120.05], yaw: 35, exact: true, outfit: 'overcoat', tint: 'grey' },
        { a: 'cam.cut', pos: [38.35, 42.72, -122.95], look: [36.25, 42.3, -121.05], fov: 42 }, { a: 'cam.push', by: 0.06, t: 8 }, { a: 'caption', text: 'It was the first time anyone had heard them all at once.', t: 6 }, 8, ...['off1', 'wren', 'halloran'].map((id) => ({ a: 'despawn', id })), { a: 'c14.look', office: '' }, ...mood('duskNow'), /* 1.4: a corner of the Office, one lamp: whichever of the two you saved, at the set, their face to the sound; somebody on their way across the room who has stopped (c14_sets.js) */
        { a: 'cam.cut', pos: [-64, 12, 40], look: 'm11', fov: 40 }, { a: 'sound.stop', fade: 1.5 }, 3, { a: 'tripod.horn', id: 'm11', phrase: 'alert' }, { a: 'sound.unansweredCall', at: 'm11' }, 3.2, { a: 'sound.unansweredCall', at: 'm3' }, { a: 'tripod.horn', id: 'm3', phrase: 'alert' }, 1.6, /* 1.5: FOUND. Nothing answers. Another. All of them, each alone */
        { a: 'sound.unansweredCall', at: 'm7' }, 0.8, { a: 'sound.unansweredCall', at: 'still' }, { a: 'tripod.horn', id: 'm9', phrase: 'alert' }, 1.4,
        { a: 'cam.cut', pos: [-46, 3, 14], look: 'm10', fov: 44 }, { a: 'cam.move', pos: [-43, 2.2, 22], t: 12 }, { a: 'tripod.horn', id: 'm6', phrase: 'lost' }, 2.5, { a: 'sound.stop', fade: 3 }, 2, { a: 'tripod.kneel', id: 'm10' }, 2.5, { a: 'caption', text: 'You were in that draught. It was a cold. It was only ever a cold.', t: 6 }, 5.5, /* 1.6: the horns cut off one at a time; a machine at the edge kneels */
        { a: 'fade', to: 'black', t: 1.6 }, 1.8,
      ] },
      { a: 'emit', event: 'c14_goD' },
    ] },

    // =========================================================== D  THE FALL
    { id: 'fallD', on: { event: 'c14_goD' }, do: [
      part(''), { a: 'fade', to: 'black', t: 0 }, { a: 'counter', id: 'count', off: true }, { a: 'env', mood: 'dusk', exposure: 1, dread: 0.3, t: 0 }, { a: 'c14.look', belly: 'in' }, ...mood('belly'), { a: 'budget', machines: 16 },
      { a: 'tripod', id: 'still', at: STILL, yaw: 180, boss: true }, { a: 'tripod', id: 'bellman', nemesis: 'bellman', at: [-34, -44], yaw: 160, force: true },
      ...RING.map((m, i) => ({ a: 'tripod', id: m.id, at: i === 0 ? [47, -62] : i === 1 ? [-74, 6] : i === 2 ? [92, 2] : m.at, yaw: i === 0 ? 0 : m.yaw, lod: i < 3 ? 'auto' : 2, low: true })), { a: 'tripod.pose', id: 'm10', pose: 'dead' }, { a: 'tripod.pose', id: 'm6', pose: 'dead' }, { a: 'tripod.pose', id: 'm12', pose: 'dead' },
      { a: 'crowd', id: 'larder', n: 48, at: [0, 77.2], form: 'rows', cols: 8, gap: 1.6, yaw: 180, pose: 'cower', seed: 71, push: false, y: 4.6, floor: true, tint: [1.25, 1.2, 1.08] }, /* (pale, or the rows are not there in that light) */
      penCrowd(9), penCrowd(6), penCrowd(2),
      { a: 'prop.spawn', id: 'rel_w', kind: 'latchWheel', at: [-7.6, 70.5], y: 4.6, yaw: 90 }, { a: 'prop.spawn', id: 'rel_e', kind: 'latchWheel', at: [7.6, 70.5], y: 4.6, yaw: -90 },
      { a: 'npc', id: 'garrick', at: [3.2, 4.6, 71.2], yaw: 200, pose: 'kneel' }, { a: 'npc', id: 'wren', at: [-3.4, 4.6, 75.6], yaw: 180, pose: 'cower', if: { flag: 'saved', eq: 'halloran' } },
      { a: 'loot', at: [-15, -0.8], items: [{ id: 'note', n: 1 }], label: 'A wrist-tag', if: { flag: 'saved', eq: 'wren' } },
      { a: 'npc', id: 'seven', at: [-1.9, 4.6, 75.2], yaw: 180, pose: 'kneel', if: { all: [ALONE, 'c14_hand'] } }, { a: 'npc', id: 'adeyemi', at: [-1.9, 4.6, 75.2], yaw: 180, pose: 'kneel', if: COL }, { a: 'npc', id: 'odile', at: [2, 4.6, 75.4], yaw: 180, pose: 'kneel', if: COL },
      seg({ at: [0, 4.6, 72.4], exact: true, cp: 4 }, [1.4, 4.6, 72.8]), /* (the first thing you see is them) */ { a: 'limits', noWeapons: true }, knee(false), hands(false),
      { a: 'c14.look', hp: 0.3, walk: 'D' }, /* (each device its own runner; 'D': nobody walks out of the belly until it opens) */
      { a: 'fade', to: 'clear', t: 3.5 }, { a: 'shake', amp: 0.3, rumble: true }, { a: 'sound.drone', level: 0.5 },
      { a: 'site', id: 'rel1', at: [-6.6, 70.5], y: 4.6, r: 2.2, label: 'BELLY RELEASE', time: 5 }, { a: 'site', id: 'rel2', at: [6.6, 70.5], y: 4.6, r: 2.2, label: 'BELLY RELEASE', time: 5 },
      // the releases (and the wheels) are their own beats below. This thread is the clock: 150 s from waking to the fall
      2.5, cap('It is a larder. It keeps what it means to use. You would have lasted it a week.', 6.5), 7, { a: 'npc.pose', id: 'garrick', pose: 'stand' }, { a: 'npc.face', id: 'garrick', at: 'host' }, { a: 'nudge', to: 'garrick', t: 2.5, k: 1.4 }, say('garrick', 'It\'s listing. Feel that? Nothing that lists is in charge of itself. Get the doors.', 7), 6.5,
      { a: 'if', if: { flag: 'saved', eq: 'halloran' }, then: [say('wren', '…nought. It\'s nought. It stopped.', 5)] }, 4,
      { a: 'tripod.pose', id: 'm5', pose: 'dead' }, { a: 'tripod.pose', id: 'm2', pose: 'stand', erratic: true }, { a: 'tripod.walk', id: 'm2', path: [[-60, 30], [-40, 10], [-60, -12], [-82, 8], [-60, 30], [-40, 10], [-60, -12], [-82, 8], [-74, 6]], speed: 3 },
      { a: 'fork', do: [{ a: 'repeat', n: 9, do: [{ a: 'tripod.horn', id: 'm3', phrase: 'alert' }, { a: 'sound.unansweredCall', at: 'm3' }, 11] }, { a: 'tripod.pose', id: 'm3', pose: 'dead' }] },
      16, ...shadow('sh1', [1, 22]), { a: 'tripod.pose', id: 'm8', pose: 'dead' }, { a: 'emit', event: 'c14_open', if: { not: 'c14_out' } }, /* (41 s: a belly nobody has opened by now opens as she lists: nobody is left under her for want of a wheel) */
      6, { a: 'tripod.fall', id: 'm1', dir: 0 }, { a: 'shake', amp: 0.5 }, 8, { a: 'tripod.pose', id: 'm13', pose: 'dead' }, 12, ...shadow('sh2', [-5, -14]), { a: 'tripod.pose', id: 'm4', pose: 'dead' }, { a: 'tripod.pose', id: 'm9', pose: 'dead' },
      18, ...shadow('sh3', [26, -62]), { a: 'tripod.pose', id: 'm7', pose: 'dead' }, { a: 'tripod.pose', id: 'm11', pose: 'dead' }, { a: 'tripod.pose', id: 'm2', pose: 'dead' }, 14,
      // [150 s] the Still falls along its own ramp
      { a: 'prop.spawn', id: 'sh4', kind: 'ashRing', args: [8], at: [0, 44], collide: false, walk: false }, { a: 'prop.spawn', id: 'sh5', kind: 'ashRing', args: [8], at: [0, 60], collide: false, walk: false }, { a: 'shake', amp: 0.5, rumble: true }, { a: 'sound', name: 'whine', at: STILL, vol: 1 }, { a: 'tripod.horn', id: 'still', phrase: 'lost' }, 7,
      { a: 'tripod.fall', id: 'still', dir: 180 }, 2.2, { a: 'shell', at: [0, 60], fly: 0.5, size: 2, hurt: 200 }, { a: 'shell', at: [0, 44], fly: 0.9, size: 2, hurt: 200 }, { a: 'shell', at: [0, 73], fly: 0.6, size: 2, hurt: 200 }, { a: 'shake', amp: 1 }, { a: 'sound.drone', level: 0 }, 0.9, { a: 'c14.look', belly: '' }, /* (crushed under her, in the dust) */ 2.1, { a: 'prop.remove', id: 'sh4' }, { a: 'prop.remove', id: 'sh5' }, 4,
      // then the Bellman: to the Pens gate, into a bow; the pale light rests on you, shakes, goes out; the bell slows; stops
      { a: 'site', id: 'latch9', off: true }, { a: 'site', id: 'latch6', off: true }, { a: 'site', id: 'latch2', off: true }, { a: 'tripod.mortal', id: 'bellman' },
      { a: 'cutscene', id: 'bow', max: 52, keepFade: true, handback: 'cut', do: [
        { a: 'call', fn: (D, R) => { try { R.radioQ.length = 0; R.hud.$.radio.classList.remove('on'); } catch (e) { /* no panel */ } } }, // (nobody is still talking: the last pen may have been opened a second ago)
        // down Cattle Market Street, the way you came with the bell. You are standing inside the gate; it comes to the other side of it
        { a: 'player.place', at: [0, -96], yaw: 180, exact: true, who: 'host' }, { a: 'player.place', at: [1.3, -95.4], yaw: 180, exact: true, who: 'guest' }, { a: 'player.pose', crouch: false },
        { a: 'tripod.place', id: 'bellman', at: [1, -178], yaw: 0 }, { a: 'tripod.pose', id: 'bellman', pose: 'stand', erratic: true }, ...mood('up'), { a: 'env', exposure: 1.05, dread: 0.1, t: 3 }, { a: 'cam.cut', pos: [2.6, 1.9, -89.5], look: [0, 9, -122], fov: 52 }, { a: 'cam.shake', hand: 0.8 }, { a: 'cam.move', pos: [2.1, 1.8, -90.6], t: 16 }, { a: 'fade', to: 'clear', t: 1.5 },
        { a: 'tripod.walk', id: 'bellman', path: [[-2.5, -152], [1.5, -134], [0, -117.5]], speed: 4.2, wait: true }, { a: 'tripod.face', id: 'bellman', at: 'host' }, 1.6, { a: 'tripod.pose', id: 'bellman', pose: 'hood' }, { a: 'shake', amp: 0.4 }, { a: 'cam.move', pos: [1.7, 1.6, -92], look: [0, 4.5, -112], t: 4, ease: 'io' }, 3.5,
        { a: 'c14.look', dim: 0.12 }, { a: 'tripod.eye', id: 'bellman', at: 'host' }, 5, { a: 'cam.shake', hand: 2.4 }, 2.4, { a: 'cam.shake', hand: 0.4 }, { a: 'tripod.eye', id: 'bellman', off: true }, { a: 'tripod.pose', id: 'bellman', pose: 'dead' },
        { a: 'sound.stop', fade: 2 }, 1.4, { a: 'sound.bellToll', at: 'bellman', cracked: true, vol: 0.9 }, 1.9, { a: 'sound.bellToll', at: 'bellman', cracked: true, vol: 0.7 }, 3.1, { a: 'sound.bellToll', at: 'bellman', cracked: true, vol: 0.5 }, 4.5,
        { a: 'birds', id: 'b2', at: [-2, 14, GZ - 14], n: 22, t: 16, r: 16, settle: false }, { a: 'cam.move', pos: [1.9, 2, -90.5], look: [0, 13, GZ - 30], t: 8, ease: 'io' }, { a: 'env', exposure: 1.25, dread: 0, t: 7 }, 6.5, { a: 'fade', to: 'black', t: 3 }, 3.4, /* (birds) */
      ] },
      { a: 'machines.die', how: 'fold', stagger: 0 }, { a: 'flag.set', flag: 'c14_done' }, { a: 'mission.end', ok: true, quiet: true },
    ] },
    // both releases (or the list of her): the belly opens, the ramp is the way down, the gallery empties
    { id: 'rels', on: { all: [{ used: 'rel1' }, { used: 'rel2' }] }, do: [{ a: 'emit', event: 'c14_open', if: { not: 'c14_out' } }] },
    { id: 'rel1', on: { used: 'rel1' }, do: [{ a: 'prop.call', id: 'rel_w', method: 'turn', args: [1] }, { a: 'shake', amp: 0.3 }] }, { id: 'rel2', on: { used: 'rel2' }, do: [{ a: 'prop.call', id: 'rel_e', method: 'turn', args: [1] }, { a: 'shake', amp: 0.3 }] },
    { id: 'open', on: { event: 'c14_open' }, do: [
      { a: 'flag.set', flag: 'c14_out' }, { a: 'site', id: 'rel1', off: true }, { a: 'site', id: 'rel2', off: true }, { a: 'shake', amp: 0.7, rumble: true }, { a: 'sound', name: 'thud', at: [0, 70], vol: 1 }, { a: 'c14.look', belly: 'open' }, ...mood('fall'), { a: 'env', exposure: 1.2, dread: 0.3, t: 2.4 }, /* (the evening comes in: the first daylight in there) */
      { a: 'crowd.stand', id: 'larder', stagger: 1.2 }, 1.4, { a: 'crowd.run', id: 'larder', path: [[0, 67], [0, 37], [0, -60], [0, -104], [0, -128]], w: 3, then: 'vanish' }, { a: 'npc.pose', id: 'garrick', pose: 'stand' }, { a: 'npc.walk', id: 'garrick', to: [2, 0, 22], run: true, straight: true }, /* (he goes down with them) */
      { a: 'site', id: 'latch9', at: [PENS[9][0] + 7.8, PENS[9][1] - 3.4], r: 3.2, label: 'LATCH WHEEL · PEN NINE', time: 6 }, { a: 'site', id: 'latch6', at: [PENS[6][0] + 7.8, PENS[6][1] - 3.4], r: 3.2, label: 'LATCH WHEEL · PEN SIX', time: 6 }, { a: 'site', id: 'latch2', at: [PENS[2][0] + 7.8, PENS[2][1] - 3.4], r: 3.2, label: 'LATCH WHEEL · PEN TWO', time: 6 },
      { a: 'mark', id: 'c14_w9', at: [PENS[9][0] + 7.8, PENS[9][1] - 3.4] },
      ...['seven', 'adeyemi', 'odile'].flatMap((id, i) => [{ a: 'npc.pose', id, pose: 'stand' }, { a: 'npc.walk', id, to: [i - 2, 0, 30], run: true, straight: true }]),
      { a: 'if', if: COL, then: [10, { a: 'npc.walk', id: 'odile', to: [PENS[2][0] + 8, PENS[2][1] - 5], run: true }, { a: 'npc.walk', id: 'adeyemi', to: [PENS[2][0] + 10, PENS[2][1] - 6], speed: 4.4 }, { a: 'until', until: { any: [{ arrived: 'odile' }, { used: 'latch2' }] }, max: 34 }, { a: 'if', if: { not: { used: 'latch2' } }, then: openPen(2) }] }, /* Odile and the column take Pen Two between them */
      12, { a: 'despawn', id: 'garrick' }, { a: 'despawn', id: 'seven' },
    ] },
    // whoever's hand you had has yours: you take one wheel, they get up and take the other
    ...[['rel1', 'rel2', 5.2, 'rel_e'], ['rel2', 'rel1', -5.2, 'rel_w']].map(([a, b, x, w]) => ({ id: 'help_' + a, on: { used: a }, if: { all: ['c14_hand', { not: 'c14_out' }, { not: { used: b } }] }, do: [
      ...['seven', 'adeyemi'].map((id) => ({ a: 'npc.walk', id, to: [x, 4.6, 70.8], speed: 2.4, straight: true })), 3.6, { a: 'if', if: { all: [{ not: 'c14_out' }, { not: { used: b } }] }, then: [{ a: 'prop.call', id: w, method: 'turn', args: [1] }, { a: 'emit', event: 'c14_open' }] }] })),
    { id: 'wrenUp', on: { near: ['host', 'wren'], r: 3.2 }, if: { all: ['c14_out', { flag: 'saved', eq: 'halloran' }] }, do: [{ a: 'npc.pose', id: 'wren', pose: 'stand' }, { a: 'npc.follow', id: 'wren', who: 'host', dist: 2 }, { a: 'flag.set', flag: 'c14_wren' }] },
    { id: 'wrenDown', on: { enter: [0, 31, 5] }, if: 'c14_wren', do: [{ a: 'npc.place', id: 'wren', at: [1.6, 35.5], yaw: 180 }, { a: 'npc.follow', id: 'wren', who: 'host', dist: 2 }] }, /* (NPCs do not path down the ramp: she is at its foot as you leave it) */
    ...[9, 6, 2].map((p) => ({ id: 'w' + p, on: { used: 'latch' + p }, do: openPen(p) })),
    // the truce: Pen Six opens itself as you reach Nine
    { id: 'dace', on: { any: [{ used: 'latch9' }, { enter: [PENS[9][0] + 7.8, PENS[9][1] - 3.4, 12] }] }, if: { all: ['c14_out', 'truce', { not: { used: 'latch6' } }] }, do: [...openPen(6), say('magpie', 'Mole! You look like death. Which wheel? …Never mind, we\'ve done that one. MOVE.', 7)] },
  ],
};
